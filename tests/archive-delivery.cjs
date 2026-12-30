'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const fs=require('node:fs')
const path=require('node:path')
const {createServer}=require('../live/server.cjs')
const {createChannel}=require('../live/channel.cjs')

test('Contato importado via LID fora da fila envia uma vez por ação, com e sem assinatura',async t=>{
  const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-wire-'))
  const phone='5511999900001',pn=phone+'@s.whatsapp.net',lid='12345678901234@lid'
  const ev=new EventEmitter(),calls=[],password='SyntheticTest123'
  const socket={
    ev,user:{id:'5511999900002:1@s.whatsapp.net'},end(){},
    signalRepository:{lidMapping:{getPNForLID:async id=>id===lid?pn:undefined}},
    async sendMessage(to,payload){
      calls.push({to,text:payload.text})
      return {key:{id:'wire-'+calls.length,remoteJid:to,fromMe:true}}
    }
  }
  let channel,cookie=''
  const server=createServer({home,origin:'',adminPassword:password,createChannel(hooks){
    channel=createChannel(hooks,async()=>({
      useMultiFileAuthState:async()=>({state:{},saveCreds:async()=>{}}),default:()=>socket
    }))
    return channel
  }})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(async()=>{await server.shutdown();fs.rmSync(home,{recursive:true,force:true})})
  const origin='http://127.0.0.1:'+server.address().port
  async function api(route,body){
    const r=await fetch(origin+'/api/'+route,{method:body?'POST':'GET',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(body)})
    if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
    const data=await r.json()
    assert.equal(r.status,200,data.error)
    return data
  }
  await api('action',{action:'login',login:'admin',password})
  await channel.connect()
  ev.emit('connection.update',{connection:'open'})
  ev.emit('messaging-history.set',{messages:[{key:{remoteJid:lid,remoteJidAlt:pn,id:'original',fromMe:false},
    messageTimestamp:Math.floor(Date.now()/1000),message:{conversation:'teste'}}]})
  const {contacts}=await api('whatsapp')
  assert.equal(contacts[0].phone,phone)
  assert.equal(contacts[0].chatId,null)
  await api('action',{action:'archiveSend',phone,text:'sem assinatura',unsigned:true})
  const [chat]=(await api('state')).chats
  assert.equal(chat.ownerId,null)
  await api('action',{action:'send',chatId:chat.id,text:'com assinatura'})
  assert.deepEqual(calls.map(c=>c.to),[lid,lid])
  assert.equal(calls[0].text,'sem assinatura')
  assert.match(calls[1].text,/^\*.+\*\ncom assinatura$/)
  const messages=(await api('state')).chats[0].messages.filter(m=>m.direction==='out')
  assert.deepEqual(messages.map(m=>m.status),['sent','sent'])
})
