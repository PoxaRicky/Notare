'use strict'
const {simulatedChannel}=require('./simulated-channel.cjs')
// Henrique (@PoxaRicky) · MIT
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {createServer}=require('../live/server.cjs')

test('Sincronização, fila privada e assinaturas',async t=>{
  const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-sync-'))
  const password='teste-privado',phone='5511900000021',wire=[],media=[]
  let hooks
  const server=createServer({home,origin:'',adminPassword:password,createChannel(api){
    hooks=simulatedChannel(api)
    return {close(){},send(p,text){return 's'+wire.push(text)},
      sendMedia(p,item){return 'm'+media.push(item)},
      editMessage(p,id,text){wire.push(text)},
      requestHistory(){throw Error('private channel detail')},
      downloadArchive(){return {data:Buffer.from('pdf'),mime:'application/pdf',name:'teste.pdf'}}}
  }})
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  t.after(async()=>{await server.shutdown();fs.rmSync(home,{recursive:true,force:true})})
  const origin='http://127.0.0.1:'+server.address().port
  async function client(login){
    const headers={origin}
    async function request(route,body,status=200,extra={}){
      const res=await fetch(origin+'/api/'+route,{headers:{...headers,'content-type':'application/json',...extra},
        method:body?'POST':'GET',body:Buffer.isBuffer(body)?body:JSON.stringify(body)})
      if(res.headers.has('set-cookie'))headers.cookie=res.headers.get('set-cookie').split(';')[0]
      assert.equal(res.status,status,route+' '+(body?.action||'')+' '+res.status)
      return res.json()
    }
    const post=(action,args={},code)=>request('action',{action,...args},code)
    await post('login',{login,password})
    return {headers,post,get:(route,code)=>request(route,undefined,code),
      upload:(id,mime)=>request('send-media?chatId='+id,Buffer.from('teste'),200,
        {'content-type':mime,'x-unsigned':'1','x-caption':'arquivo'})}
  }
  const admin=await client('admin')
  for(const name of ['Ana','Bia'])await admin.post('user',{name,login:name.toLowerCase(),password,
    active:true,role:'triagem',signature:'Equipe'})
  const ana=await client('ana'),bia=await client('bia')
  const progress={syncing:true,syncedChats:1,syncedMessages:2,lastSyncAt:123}
  hooks.online(progress)
  hooks.online({...progress,typing:[]})
  const {wa}=await ana.get('state')
  for(const key in progress)assert.equal(wa[key],progress[key])
  const stream=await fetch(origin+'/api/events',{headers:ana.headers,signal:AbortSignal.timeout(6000)})
  const reader=stream.body.getReader()
  await reader.read()
  hooks.onHistory([{phone,name:'Contato',contact:true},{phone,external:'doc',direction:'in',
    kind:'document',text:'pdf',at:123,reference:Buffer.from('ref')}])
  assert.match(Buffer.from((await reader.read()).value).toString(),/data: 1/)
  await reader.cancel()
  assert.equal((await admin.get('whatsapp')).syncing,true)
  const initial=await ana.post('openWhatsapp',{phone,name:'Outro'})
  const [chat]=initial.chats,chatId=chat.id
  assert.equal(chat.name,'Contato')
  assert.equal(chat.ownerId,null)
  assert.equal(chat.sector,'triagem')
  assert.equal(wire.length,0)
  assert.equal((await bia.get('state')).chats.length,1)
  const page=async()=> (await ana.get('history?phone='+phone)).messages[0]
  await ana.post('recoverMedia',{phone,messageId:(await page()).id})
  const archiveUrl=(await page()).media.url.slice(5)
  await ana.post('claim',{chatId})
  const other=await bia.get('state'),item=other.allActive[0]
  assert.equal(other.chats.length,0)
  assert.equal(item.ownerName,'Ana')
  assert.equal(item.privateToOther,true)
  assert.equal(item.canOpen,false)
  for(const key of ['messages','records','cpf','tags','transferNote'])assert.ok(!(key in item))
  assert.equal((await bia.get('whatsapp')).contacts.length,0)
  const view=await admin.post('openWhatsapp',{phone})
  assert.equal(view.allActive[0].canOpen,true)
  assert.equal(view.chats[0].privateToOther,true)
  assert.equal(view.chats[0].ownerId,initial.me.id)
  for(const route of ['history?chatId='+chatId,'photo?chatId='+chatId,'history?phone='+phone,archiveUrl])
    await bia.get(route,403)
  for(const action of ['send','edit','priority','service','history','archiveSend','openWhatsapp'])
    await bia.post(action,action==='history'?{chatId}:{chatId,phone,text:'oi'},403)
  assert.equal((await ana.post('history',{chatId},502)).error,'Falha ao solicitar hist\u00f3rico ao WhatsApp')
  const before=wire.length
  const sent={phone,id:'device',fromMe:true,fromPhone:true,text:'do aparelho'}
  await hooks.onMessage({...sent,phone:'5511900000022'})
  await hooks.onMessage(sent)
  await hooks.onMessage(sent)
  const state=await ana.get('state')
  assert.equal(state.chats.length,1)
  assert.equal(state.chats[0].ownerId,initial.me.id)
  const device=state.chats[0].messages.filter(m=>m.external==='device')
  assert.equal(device.length,1)
  assert.equal(device[0].authorName,'WhatsApp (Aparelho)')
  assert.equal(device[0].userId,null)
  assert.equal(device[0].unsigned,true)
  assert.equal(wire.length,before)
  const send=async(text,unsigned=false)=>(await ana.post('send',{chatId,text,unsigned})).chats[0].messages.at(-1)
  await send('oi')
  assert.equal(wire.at(-1),'*Equipe:*\noi')
  const profile=(signature,code)=>ana.post('profile',{name:'Ana',jobTitle:'Atendente',signature},code)
  for(const bad of ['*','\n','a'.repeat(161),123])await profile(bad,400)
  assert.equal((await profile('Triagem')).me.signature,'Triagem')
  const signed=await send('teste')
  assert.equal(wire.at(-1),'*Triagem:*\nteste')
  await profile('')
  await send('padrão')
  assert.equal(wire.at(-1),'*Ana - Atendente:*\npadrão')
  const edit=messageId=>ana.post('editMessage',{chatId,messageId,text:'novo'})
  await edit(signed.id)
  assert.equal(wire.at(-1),'*Triagem:*\nnovo')
  const ghost=await send('livre',true)
  assert.equal(wire.at(-1),'livre')
  assert.equal(ghost.unsigned,true)
  assert.equal(ghost.userId,initial.me.id)
  assert.equal(ghost.authorName,'Ana')
  await edit(ghost.id)
  assert.equal(wire.at(-1),'novo')
  await ana.post('archiveSend',{phone,text:'acervo',unsigned:true})
  assert.equal(wire.at(-1),'acervo')
  const file=(await ana.upload(chatId,'application/pdf')).chats[0].messages.at(-1)
  assert.equal(media.at(-1).caption,'arquivo')
  assert.equal(file.unsigned,true)
  await bia.get('media/'+file.media.id,403)
  const count=wire.length
  await ana.upload(chatId,'audio/ogg')
  assert.equal(media.length,2)
  assert.equal(wire.length,count)
})
