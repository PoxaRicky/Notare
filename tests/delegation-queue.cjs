'use strict'
const {simulatedChannel}=require('./simulated-channel.cjs')
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {createServer}=require('../live/server.cjs')
test('Fila manual, setores, presença, transferência e citações',async t=>{
  const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-api-'))
  let hooks,server,url
  const sent=[]
  const password='Teste12345'
  async function boot(adminPassword){
    server=createServer({home,adminPassword,origin:'',createChannel(h){
      hooks=simulatedChannel(h)
      return {close(){},connect(){hooks.online({qr:'data:qr'})},
        sendMedia(...args){sent.push(args);return "media"+sent.length},send(...args){sent.push(args);return 'id'+sent.length}}
    }})
    await new Promise(r=>server.listen(0,'127.0.0.1',r))
    url='http://127.0.0.1:'+server.address().port
  }
  t.after(async()=>{db.close();await server.shutdown();fs.rmSync(home,{recursive:true,force:true})})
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
    return {headers:()=>({cookie,origin:url}),get,post,login:login=>post('login',{login,password})}
  }
  const admin=client(),a=client(),b=client()
  assert.equal((await a.get()).status,401)
  await admin.post('login',{login:'admin',password},403,'https://invalid.test')
  await admin.login('admin')
  await admin.post('connect')
  const state=async (who=admin)=> (await who.get()).json()
  const del=(id,status)=>admin.post('deleteSector',{id},status)
  const db=new (require('node:sqlite').DatabaseSync)(path.join(home,'notare.sqlite'))

  const sector='registro-civil'
  await del('triagem',400)
  await admin.post('sector',{label:'a\nb'},400)
  assert.equal((await admin.post('sector',{label:'Registro Cívil'})).sectors.at(-1).id,sector)
  assert.equal((await admin.post('sector',{id:sector,label:'Civil'})).sectors.at(-1).label,'Civil')
  const staff={name:'Ana',login:'ana',role:sector,active:true}
  const uid=(await admin.post('user',{...staff,password})).users.find(u=>u.login==='ana').id
  await del(sector,409)
  await admin.post('user',{...staff,id:uid,sectors:[sector,'notas','notas']})
  await a.login('ana')
  await a.post('sector',{label:'Outro'},403)
  const person=s=>s.users.find(u=>u.id===uid)
  assert.deepEqual(person(await state()).sectors,[sector,'notas'])
  assert.equal(person(await state()).online,false)
  const events=await a.get('/events')
  try{
    const clock=async()=> (await state()).ranking.find(u=>u.userId===uid).loggedMs
    const wait=()=>new Promise(resolve=>setTimeout(resolve,25))
    assert.equal(person(await state()).online,true)
    await wait()
    for(const status of ['pause','lunch']){
      assert.equal(person(await a.post('availability',{status})).availability,status)
      const before=await clock()
      await wait()
      assert.equal(await clock(),before)
    }
    await a.post('availability',{status:'available'})
    const start=await clock()
    await wait()
    assert.ok(await clock()>start)
  }finally{await events.body.cancel()}
  const phone='5511999999901',at=Date.now()-1000
  await hooks.onMessage({phone,id:'first',text:'Olá',at})
  await hooks.onMessage({phone,id:'second',text:'Oi',at:at+2})
  const chatId=(await state()).chats[0].id
  const chat=s=>s.chats.find(c=>c.id===chatId)
  const job=(action,data={},status)=>admin.post(action,{chatId,...data},status)
  const act=(action,data={},status)=>a.post(action,{chatId,...data},status)
  assert.equal(chat(await state()).waitingSince,at)
  assert.equal(chat(await state()).awaitingReply,true)
  await admin.post('archiveSend',{phone,text:'oi'},409)
  await job('priority',{priority:'legal'})
  await job('service',{service:'Pedido'})
  await job('claim')
  await job('edit',{name:'Cliente',cpf:'',tags:[],service:'Alterado',priority:'normal'})
  await job('transfer',{sector,ownerId:uid,note:'Conferir',service:'Cópia',priority:'urgent'})
  await del(sector,409)
  let s=await state(a)
  assert.equal(chat(s).ownerId,null)
  assert.equal(chat(s).priority,'urgent')
  assert.equal(chat(s).service,'Cópia')
  assert.equal(chat(s).transferFromSector,'triagem')
  assert.equal(person(s).pendingTransfers,1)
  await job('claim',{},403)
  s=await act('claim')
  assert.equal(chat(s).transferNote,'Conferir')
  assert.equal(person(s).openChats,1)
  assert.equal(person(s).pendingTransfers,0)
  assert.equal(chat(s).waitingSince,null)
  assert.equal(chat(s).awaitingReply,false)
  const first=chat(s).messages[0]
  await act('send',{text:'Sim',replyToId:chat(s).messages.find(m=>m.direction==='note').id},400)
  s=await act('send',{text:'Sim',replyToId:first.id})
  const answer=chat(s).messages.at(-1)
  assert.equal(answer.replyTo.id,first.id)
  assert.deepEqual(sent.at(-1)[2].quoted,{external:'first',fromMe:false,text:'Olá'})
  const media=await fetch(url+'/api/send-media?chatId='+chatId,{method:'POST',headers:{...a.headers(),'x-reply-to':answer.id},body:'abc'})
  assert.equal(media.status,200)
  assert.equal(chat(await media.json()).messages.at(-1).replyTo.id,answer.id)
  assert.equal(sent.at(-1)[1].quoted.fromMe,true)
  await hooks.onMessage({phone,id:'third',text:'Certo',quoted:{external:answer.external,fromMe:true}})
  await hooks.onMessage({phone,id:'fourth',text:'?',quoted:{external:'unknown',text:'x'.repeat(250)}})
  const messages=chat(await state()).messages
  assert.equal(messages.at(-2).replyTo.id,answer.id)
  assert.equal(messages.at(-1).replyTo.text.length,240)
  assert.equal(messages.at(-1).replyTo.id,null)
  const count=sent.length
  assert.equal(chat(await act('release',{note:'Fila'})).ownerId,null)
  await act('reassign',{},403)
  await job('reassign',{sector:'notas',ownerId:uid})
  s=await act('declineTransfer',{reason:'Rever'})
  assert.equal(chat(s).sector,sector)
  assert.match(chat(s).transferNote,/Rever/)
  await job('reassign',{sector:'notas',ownerId:uid,note:'Retorno'})
  s=await act('declineTransfer',{mode:'queue'})
  assert.equal(chat(s).sector,'notas')
  assert.equal(chat(s).transferNote,'Retorno')
  assert.equal(chat(s).transferPending,false)
  await admin.post('settings',{settings:{transferTimeoutMin:121}},400)
  await admin.post('settings',{settings:{transferTimeoutMin:1,services:[{label:'Registro',sector}]}})
  await admin.post('shortcut',{shortcut:{key:'rc',sector,text:'Civil'}})
  await job('reassign',{sector,ownerId:uid})
  db.prepare('UPDATE chats SET transferAt=? WHERE id=?').run(Date.now()-61000,chatId)
  s=await state()
  assert.equal(chat(s).transferPending,true)
  assert.equal(chat(s).pendingOwnerId,null)
  assert.equal(chat(s).ownerId,null)
  assert.equal(chat(s).transferNote,'Retorno')
  assert.equal(s.audit[0].action,'transferTimeout')
  assert.match(chat(s).messages.at(-1).text,/Tempo limite/)
  assert.equal(sent.length,count)
  await job('reassign')
  for(const [i,dest] of ['notas','protesto'].entries()){
    const other='551199999990'+(i+2)
    await hooks.onMessage({phone:other,id:'other'+i,text:'Outro'})
    const id=(await state()).chats.find(c=>c.phone===other).id
    await admin.post('reassign',{chatId:id,sector:dest})
  }
  assert.equal((await state(a)).chats.length,2)
  assert.deepEqual((await (await a.get('/whatsapp')).json()).contacts,[])
  hooks.onHistory([phone,'5511999999902','5511999999903'].map(phone=>({phone,direction:'in',external:'sync-'+phone,text:'Outro',at:100})))
  const contacts=(await (await a.get('/whatsapp')).json()).contacts
  assert.deepEqual(contacts.map(c=>c.phone).sort(),[phone,'5511999999902'])
  await act('claim')
  await act('close')
  s=await del(sector)
  assert.equal(chat(s).sector,'triagem')
  assert.equal(chat(s).transferNote,'')
  assert.equal(person(s).role,'notas')
  assert.deepEqual(person(s).sectors,['notas'])
  assert.equal(s.settings.services[0].sector,'triagem')
  assert.equal(s.shortcuts.length,0)
  assert.equal(chat(await job('reopen')).transferBy,null)
})