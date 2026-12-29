'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {createServer}=require('../live/server.cjs')
const {DatabaseSync}=require('node:sqlite')
const {createFlow}=require('../live/flow.cjs')

test('Ciclos, permissões, autoria e pesquisa com canal simulado',async t=>{
  const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-flow-'))
  const password='Teste12345',phone='5511999999999',sent=[]
  let server,hooks,url,history,photo=()=>({mime:'image/jpeg',data:Buffer.from('foto')})
  async function boot(){
    server=createServer({home,origin:'',adminPassword:password,createChannel(h){
      hooks=h
      return {close(){},send(p,text){sent.push(text);return 'out'+sent.length},
        requestHistory(p,anchor){history=anchor},profilePhoto(){return photo()}}
    }})
    await new Promise(r=>server.listen(0,'127.0.0.1',r))
    url='http://127.0.0.1:'+server.address().port+'/api/'
    hooks.onStatus({status:'online'})
  }
  t.after(async()=>{if(server.listening)await server.shutdown();fs.rmSync(home,{recursive:true,force:true})})
  await boot()
  function client(){
    let cookie=''
    const get=p=>fetch(url+p,{headers:{cookie}})
    async function post(action,data={},status=200){
      const res=await fetch(url+'action',{method:'POST',headers:{cookie,origin:new URL(url).origin,'content-type':'application/json'},body:JSON.stringify({action,...data})})
      const result=await res.json()
      assert.equal(res.status,status,result.error||action)
      if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
      return result
    }
    return {get,post,login:login=>post('login',{login,password}),state:async()=> (await get('state')).json()}
  }
  const admin=client(),ana=client()
  assert.equal((await admin.login('admin')).settings.flowEnabled,false)
  const user={login:'ana',name:'Ana Silva',role:'notas',password,active:true}
  await admin.post('user',user)
  const account=await ana.login('ana'),id=account.me.id
  assert.ok(!('ranking' in account))
  await ana.post('settings',{settings:{}},403)
  await admin.post('settings',{settings:{services:[{label:'A',sector:'erro'}]}},400)
  const services=[{label:'Certidões',sector:'notas'},{label:'Protesto',sector:'protesto'}]
  const hour=new Date().toLocaleString('pt-BR',{timeZone:'America/Bahia',hour:'2-digit',hourCycle:'h23'})
  const start=hour==='08'?'09:00':'08:00'
  await admin.post('settings',{settings:{flowEnabled:true,services,awayEnabled:true,start,end:start.slice(0,3)+'01',awayText:'Ausente'}})
  const incoming=(id,text,more={})=>hooks.onMessage({phone,id,text,...more})
  await incoming('old','oi',{phone:'5511000000000',at:Date.now()-400000})
  await incoming('echo','oi',{fromMe:true})
  assert.equal(sent.length,0)
  await incoming('1','oi');await incoming('1','oi')
  const current=async()=> (await admin.state()).chats.find(c=>c.phone===phone)
  const c=await current(),ref={chatId:c.id}
  assert.equal(sent.length,1)
  assert.match(sent[0],/^Atendimento automático\nAusente[\s\S]*1\. Certidões[\s\S]*0\./)
  assert.ok(sent[0].includes(c.protocol))
  await incoming('2','certidoes')
  await incoming('3','2')
  assert.equal(sent.length,2)
  assert.equal((await current()).service,'Certidões')
  const events=await ana.get('events'),second=await ana.get('events')
  await ana.post('claim',ref)
  assert.match(sent.at(-1),/^Atendimento automático\n.*Ana Silva/)
  await ana.post('claim',ref,409)
  await ana.post('edit',{...ref,name:'Contato',cpf:'',protocol:'MUDAR',tags:[]})
  await ana.post('send',{...ref,text:'Ana Silva\nOlá'})
  await ana.post('note',{...ref,text:'Interna'})
  assert.equal(sent.at(-1),'Ana Silva\nOlá')
  assert.equal((await current()).protocol,c.protocol)
  const route=p=>p+'?chatId='+c.id
  hooks.onHistory([{phone,id:'arch',at:1,text:'antiga',direction:'in'}])
  assert.equal((await (await ana.get(route('history'))).json()).messages.length,1)
  await ana.post('history',ref)
  assert.equal(history.external,'arch')
  assert.equal(await (await ana.get(route('photo'))).text(),'foto')
  photo=()=>null
  assert.equal((await ana.get(route('photo'))).status,204)
  await events.body.cancel();await second.body.cancel()
  await admin.post('user',{...user,id,name:'Ana Souza',password:''})
  await ana.login('ana')
  let resolvePhoto,started
  const waiting=new Promise(r=>{started=r})
  photo=()=>new Promise(r=>{resolvePhoto=r;started()})
  const pendingPhoto=ana.get(route('photo'))
  await waiting
  await admin.post('transfer',{...ref,sector:'protesto'})
  resolvePhoto({mime:'image/jpeg',data:Buffer.from('foto')})
  assert.equal((await pendingPhoto).status,403)
  await admin.post('transfer',{...ref,sector:'notas',ownerId:id})
  await admin.post('close',ref)
  assert.ok(sent.at(-1).includes(c.protocol))
  assert.match(sent.at(-1),/1 a 5/)
  await server.shutdown();await boot()
  await admin.login('admin');await ana.login('ana')
  await incoming('4','5');await incoming('5','2')
  assert.equal((await current()).status,'closed')
  const row=(await admin.state()).ranking.find(r=>r.userId===id)
  assert.deepEqual([row.finished,row.ratingCount,row.ratingAvg],[1,1,5])
  assert.ok(row.loggedMs>0)
  await incoming('6','novo');await incoming('7','2')
  const next=await current()
  assert.notEqual(next.protocol,c.protocol)
  assert.equal(next.protocols[0].ownerId,id)
  assert.equal(next.sector,'protesto')
  assert.equal(next.messages.find(m=>m.text==='Olá').authorName,'Ana Silva')
  assert.ok(next.messages.filter(m=>m.direction==='out'&&!m.userId).every(m=>m.authorName==='Atendimento automático'))
  assert.ok(!next.messages.some(m=>m.text==='5'))
  hooks.onHistory([{phone,id:'4',at:2,text:'5',direction:'in'}])
  assert.equal((await (await admin.get(route('history'))).json()).messages.length,1)
  assert.equal((await ana.state()).chats.length,0)
  for(const p of ['history','photo'])assert.equal((await ana.get(route(p))).status,403)
  await ana.post('history',ref,403)
  assert.equal((await (await admin.get('state?q='+c.protocol)).json()).chats.length,1)
  await admin.post('claim',ref)
  await admin.post('send',{...ref,text:'Continuação'})
  assert.equal(sent.at(-1),'Administrador\nContinuação')
  await admin.post('transfer',{...ref,sector:'notas',ownerId:id})
  assert.equal((await current()).protocol,next.protocol)
  await ana.post('close',ref)
  await incoming('8','novo');await incoming('9','0')
  assert.equal((await current()).sector,'triagem')
  await admin.post('close',ref)
  await admin.post('reopen',ref)
  assert.equal((await current()).protocols.length,4)
  assert.equal((await admin.state()).ranking.find(r=>r.userId===id).finished,2)
  await incoming('10','oi',{phone:'5511000000001'})
  await incoming('11','???',{phone:'5511000000001'})
  assert.match(sent.at(-1),/triagem/)
})

test('Migração e relógio único por usuário, expiração e queda',t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(`CREATE TABLE chats(id,createdAt,updatedAt,status,ownerId,protocol);
    INSERT INTO chats VALUES('c',1,2,'open',NULL,'manual');
    CREATE TABLE users(id,name);INSERT INTO users VALUES('u','Ana')`)
  const flow=createFlow({db,...Object.fromEntries(['get','all','run'].map(k=>[k,(sql,...args)=>db.prepare(sql)[k](...args)]))})
  const c=db.prepare('SELECT * FROM chats').get()
  flow.describe(c)
  assert.equal(c.legacyProtocol,'manual')
  assert.notEqual(c.protocol,'manual')
  let now=100
  t.mock.method(Date,'now',()=>now)
  const sessions=new Map([['a',{id:'u',until:250}],['b',{id:'u',until:300}]])
  const streams=new Map([[1,'a'],[2,'a'],[3,'b']])
  const tick=()=>flow.sync(streams,sessions)
  tick();now=200;sessions.delete('b');tick();now=500;tick()
  assert.equal(flow.ranking()[0].loggedMs,150)
  assert.equal(flow.ranking()[0].ratingAvg,null)
  sessions.set('a',{id:'u',until:999999});tick()
  now+=100000;streams.clear();tick()
  assert.equal(flow.ranking()[0].loggedMs,50150)
})
