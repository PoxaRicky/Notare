'use strict'
const {simulatedChannel}=require('./simulated-channel.cjs')
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {createServer}=require('../live/server.cjs')
test('API local, concorrência, mídia e reinício',async t=>{
  const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-api-'))
  let hooks,server,url
  const sent=[]
  const password='Teste12345'
  async function boot(adminPassword){
    server=createServer({home,adminPassword,origin:'',createChannel(h){
      hooks=simulatedChannel(h)
      return {close(){},connect(){hooks.online({qr:'data:qr'})},
        send(phone,text){sent.push(text);return 'id'+sent.length}}
    }})
    await new Promise(r=>server.listen(0,'127.0.0.1',r))
    url='http://127.0.0.1:'+server.address().port
  }
  t.after(async()=>{await server.shutdown();fs.rmSync(home,{recursive:true,force:true})})
  await boot(password)
  function client(){
    let cookie=''
    const get=(p='/state')=>fetch(url+'/api'+p,{headers:{cookie}})
    async function post(action,data={},status=200,origin=url){
      const res=await fetch(url+'/api/action',{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify({action,...data})})
      const result=await res.json()
      if(status)assert.equal(res.status,status,result.error)
      if(res.headers.has('set-cookie')){
        assert.match(res.headers.get('set-cookie'),/HttpOnly/)
        cookie=res.headers.get('set-cookie').split(';')[0]
      }
      return status?result:res.status
    }
    return {get,post,login:login=>post('login',{login,password})}
  }
  const admin=client(),a=client(),b=client()
  assert.equal((await a.get()).status,401)
  await admin.post('login',{login:'admin',password},403,'https://invalid.test')
  await admin.login('admin')
  await admin.post('connect')
  for(const login of ['ana','bia'])await admin.post('user',{login,name:login,role:'triagem',active:true,password})
  await a.login('ana');await b.login('bia')
  await a.post('connect',{},403)
  const events=await a.get('/events')
  const reader=events.body.getReader()
  await reader.read()
  const msg={phone:'5511999999999',id:'in1',text:'olá',media:{name:'doc.pdf',mime:'application/pdf',data:Buffer.from('fake')}}
  await hooks.onMessage(msg);await hooks.onMessage(msg)
  assert.match(Buffer.from((await reader.read()).value).toString(),/data:/)
  await reader.cancel()
  assert.equal(sent.length,0)
  const state=await (await a.get('/state?q=ola')).json()
  assert.equal(state.wa.qr,null)
  const c=state.chats[0],chatId=c.id
  assert.equal(c.messages.length,1)
  const file='/media/'+c.messages[0].media.id
  assert.equal(await (await a.get(file)).text(),'fake')
  const codes=await Promise.all([a,b].map(x=>x.post('claim',{chatId},0)))
  assert.deepEqual([...codes].sort(),[200,409])
  const [winner,loser]=codes[0]===200?[a,b]:[b,a]
  await loser.post('send',{chatId,text:'não'},403)
  await winner.post('record',{chatId,record:{type:'pedido',title:'Novo'}})
  await winner.post('send',{chatId,text:'sim'})
  hooks.onReceipt({id:'id2',status:'read'})
  await winner.post('transfer',{chatId,sector:'notas',ownerId:null})
  assert.equal((await winner.get(file)).status,403)
  const h=new Date().toLocaleString('pt-BR',{timeZone:'America/Bahia',hour:'2-digit',hourCycle:'h23'})
  const start=Number(h)===0?'12:00':'00:00'
  await admin.post('settings',{settings:{awayEnabled:true,start,end:start.slice(0,3)+'01',awayText:'ausente'}})
  for(const id of ['in2','in3'])await hooks.onMessage({...msg,id,media:null})
  const name=winner===a?'ana':'bia'
  assert.deepEqual(sent,['*Atendimento automático:*\nOlá! Sou '+name+' e vou dar continuidade ao seu atendimento.',
    '*'+name+':*\nsim','*Atendimento automático:*\ntransferindo seu chamado para o setor responsável, aguarde um momento!',
    '*Atendimento automático:*\nausente'])
  await admin.post('claim',{chatId})
  const closedAt=(await admin.post('close',{chatId})).chats[0].closedAt
  assert.ok(Number.isSafeInteger(closedAt)&&closedAt>0)
  await server.shutdown()
  await boot('alterada')
  const offline=await admin.login('admin')
  assert.deepEqual(offline.chats,[])
  await admin.post('connect')
  const restored=await (await admin.get()).json()
  assert.equal(restored.chats[0].records[0].title,'Novo')
  assert.equal(restored.chats[0].messages[2].status,'read')
  assert.ok(restored.audit.some(e=>e.action==='transfer'))
  assert.equal(await (await admin.get(file)).text(),'fake')
  assert.equal(restored.chats[0].closedAt,closedAt)
  assert.equal((await admin.post('reopen',{chatId})).chats[0].closedAt,null)
  await admin.post('close',{chatId})
  await hooks.onMessage({...msg,id:'in4'})
  assert.equal((await (await admin.get()).json()).chats[0].closedAt,null)
  await admin.post('logout')
  assert.equal((await admin.get()).status,401)
})
