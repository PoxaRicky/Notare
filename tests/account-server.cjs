'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {createServer}=require('../live/server.cjs')

test('Contas isoladas, sem acesso offline, com callbacks e respostas atrasadas',async t=>{
  const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-account-'))
  const file=path.join(home,'notare.sqlite')
  const db=new DatabaseSync(file)
  db.exec(`CREATE TABLE chats(id TEXT PRIMARY KEY,phone TEXT UNIQUE);
    INSERT INTO chats VALUES('old','5511999999999');
    CREATE TABLE survey_inputs(external TEXT PRIMARY KEY);
    INSERT INTO survey_inputs VALUES('same');`)
  db.close()
  let hooks,server,url,cookie=''
  const password='Synthetic123',phone='5511999999999'
  const A={accountPhone:'5511111111111',sessionId:'a'}
  const B={accountPhone:'5522222222222',sessionId:'b'}
  const sending=Promise.withResolvers(),sent=Promise.withResolvers()
  const started=Promise.withResolvers(),photo=Promise.withResolvers()
  const request=(p,b)=>fetch(url+'/api/'+p,{headers:{origin:url,cookie,'content-type':'application/json'},
    method:b?'POST':'GET',body:b?JSON.stringify(b):undefined})
  const act=(action,data={})=>request('action',{action,...data})
  const state=async()=> (await request('state')).json()
  async function boot(){
    server=createServer({home,origin:'',adminPassword:password,createChannel(h){
      hooks=h
      return {
        close(){},
        send(p,text){
          if(text.includes('delayed')){sending.resolve();return sent.promise}
          return text.includes('private')?'same-out':text
        },
        profilePhoto(){started.resolve();return photo.promise}
      }
    }})
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    url='http://127.0.0.1:'+server.address().port
    const login=await act('login',{login:'admin',password})
    cookie=login.headers.get('set-cookie').split(';')[0]
  }
  t.after(async()=>{
    sent.resolve(null)
    photo.resolve(null)
    if(server?.listening)await server.shutdown()
    fs.rmSync(home,{recursive:true,force:true})
  })
  await boot()
  const online=ctx=>hooks.onStatus({status:'online',...ctx})
  const ingest=async(ctx,label)=>{
    hooks.onHistory([{phone,name:label,external:'same',direction:'in',text:'archive '+label,at:100}],ctx)
    await hooks.onMessage({phone,name:label,id:'same',text:'local '+label,at:100,
      media:{name:'sample',mime:'image/png',data:Buffer.from(label)}},ctx)
  }
  online(A)
  hooks.onHistory([{phone,contact:true,savedName:'Alice Agenda',name:'Alice Agenda',username:'aliceuser'}],A)
  await ingest(A,'Alice')
  await hooks.onMessage({phone,id:'same',profileName:'Alice Perfil',name:'Alice Perfil',at:100,text:'local Alice'},A)
  const first=(await state()).chats[0]
  assert.equal(first.ownerId,null)
  assert.equal(first.name,'Alice Agenda')
  const search='whatsapp?q=Alice&offset=0&search=1'
  const results=await (await request(search)).json()
  assert.equal(results.syncing,false)
  assert.equal(results.more,false)
  assert.equal(results.messages.length,1)
  assert.equal(results.contacts.length,1)
  for(const row of [first,results.contacts[0],results.messages[0]]){
    assert.equal(row.savedName,'Alice Agenda')
    assert.equal(row.profileName,'Alice Perfil')
    assert.equal(row.username,'aliceuser')
  }
  for(const row of [results.contacts[0],results.messages[0]])assert.equal(row.chatId,first.id)
  const hit=results.messages[0]
  assert.deepEqual(Object.keys(hit).sort(),['id','phone','name','at','text','direction','chatId','savedName','profileName','username'].sort())
  const around='history?phone='+phone+'&around='+hit.id
  assert.equal((await (await request(around)).json()).messages[0].id,hit.id)
  assert.equal((await request(around+'x')).status,400)
  const chatId=first.id,media='media/'+first.messages[0].media.id
  assert.equal((await act('claim',{chatId})).status,200)
  assert.equal((await act('send',{chatId,text:'private A'})).status,200)
  assert.equal((await act('user',{name:'Staff',login:'staff',password,active:true,role:'triagem'})).status,200)
  const adminCookie=cookie
  cookie=''
  cookie=(await act('login',{login:'staff',password})).headers.get('set-cookie').split(';')[0]
  const staff=await state()
  assert.equal(staff.chats.length,0)
  assert.equal(staff.allActive[0].canOpen,false)
  assert.equal(staff.allActive[0].messages,undefined)
  assert.equal((await request('history?phone='+phone)).status,403)
  assert.equal((await request(around)).status,403)
  assert.deepEqual(await (await request(search)).json(),{contacts:[],messages:[],more:false,syncing:false})
  assert.deepEqual((await (await request('whatsapp')).json()).contacts,[])
  cookie=adminCookie
  const outgoing=act('send',{chatId,text:'delayed'})
  await Promise.race([sending.promise,outgoing.then(r=>assert.fail('Send returned early '+r.status))])
  const pending=request('photo?chatId='+chatId)
  await Promise.race([started.promise,pending.then(r=>assert.fail('Photo returned early '+r.status))])
  for(const update of [{status:'offline',...A},{status:'online',accountPhone:A.accountPhone},{status:'online',sessionId:'a'}]){
    hooks.onStatus(update)
    const s=await state()
    assert.equal(s.wa.accountPhone,'')
    assert.equal(s.wa.sessionId,'')
    assert.deepEqual([s.chats,s.allActive,s.audit],[[],[],[]])
    assert.equal(s.me.openChats,0)
    for(const p of [media,'whatsapp','history?phone='+phone,'history?chatId='+chatId,'photo?chatId='+chatId,'archive-media/id'])
      assert.equal((await request(p)).status,503)
    assert.equal((await act('start',{phone})).status,503)
  }
  online(B)
  sent.resolve('delayed-result')
  assert.equal((await outgoing).status,503)
  photo.resolve({mime:'image/jpeg',data:Buffer.from('secret')})
  assert.equal((await pending).status,503)
  await ingest(A,'stale')
  await ingest(undefined,'missing')
  assert.deepEqual((await state()).chats,[])
  await ingest(B,'Bob')
  const second=(await state()).chats[0]
  assert.notEqual(second.id,chatId)
  assert.equal(second.messages[0].text,'local Bob')
  assert.equal((await request(media)).status,404)
  assert.equal((await act('claim',{chatId})).status,404)
  assert.equal((await act('claim',{chatId:second.id})).status,200)
  assert.equal((await act('send',{chatId:second.id,text:'private B'})).status,200)
  hooks.onReceipt({id:'same-out',status:'read'},A)
  assert.equal((await state()).chats[0].messages.at(-1).status,'sent')
  hooks.onReceipt({id:'same-out',status:'read'},B)
  assert.equal((await state()).chats[0].messages.at(-1).status,'read')
  assert.equal((await (await request('whatsapp')).json()).contacts[0].name,'Bob')
  for(const p of ['history?phone='+phone,'history?chatId='+second.id])
    assert.deepEqual((await (await request(p)).json()).messages.map(m=>m.text),['archive Bob'])
  assert.equal((await act('settings',{settings:{flowEnabled:true}})).status,200)
  assert.equal((await act('close',{chatId:second.id})).status,200)
  hooks.onHistory([{phone,external:'survey',at:300,direction:'in',text:'5'}],B)
  await hooks.onMessage({phone,id:'survey',text:'5'},B)
  assert.deepEqual((await (await request('whatsapp?search=1&q=5')).json()).messages,[])
  assert.equal((await (await request('whatsapp')).json()).contacts[0].preview,'')
  assert.equal((await request(around)).status,400)
  assert.equal((await state()).ranking.find(r=>r.userId===staff.allActive[0].ownerId).ratingAvg,5)
  await server.shutdown()
  await boot()
  online({...A,sessionId:'new'})
  await ingest(A,'obsolete')
  const restored=await state()
  assert.equal(restored.chats[0].id,chatId)
  assert.equal(restored.wa.accountPhone,A.accountPhone)
  assert.equal(restored.wa.sessionId,'new')
  assert.equal(restored.chats[0].messages.find(m=>m.external==='same-out').status,'sent')
  assert.ok(!restored.chats[0].messages.some(m=>m.external==='delayed-result'))
  assert.equal((await request(media)).status,200)
  assert.equal((await (await request('whatsapp')).json()).contacts[0].name,'Alice Agenda')
  assert.ok(restored.ranking.every(r=>r.finished===0&&r.ratingCount===0))
  await hooks.onMessage({phone,id:'survey',text:'ordinary',at:200},{...A,sessionId:'new'})
  assert.ok((await state()).chats[0].messages.some(m=>m.text==='ordinary'))
  const verify=new DatabaseSync(file,{readOnly:true})
  try{assert.equal(verify.prepare('SELECT id FROM unassigned_chats').get().id,'old')}
  finally{verify.close()}
})

test('Foto do acervo revalida acesso e recibos antecipados respeitam ID e ordem',async t=>{
  const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-receipts-'))
  const password='Synthetic123',phone='5511999999999'
  const ctx={accountPhone:'5511111111111',sessionId:'current'}
  const requested=Promise.withResolvers(),photo=Promise.withResolvers()
  let hooks,calls=0,cookie=''
  const receipt=(id,status)=>hooks.onReceipt({id,status},ctx)
  const image={mime:'image/jpeg',data:Buffer.from('sample')}
  const server=createServer({home,origin:'',adminPassword:password,createChannel(h){
    hooks=h
    return {
      close(){},
      profilePhoto(p){
        calls++
        if(calls===1)return image
        requested.resolve(p)
        return photo.promise
      },
      send(p,text){
        if(text.includes('early')){
          receipt('text','delivered')
          receipt('text','sent')
          receipt('unrelated','read')
          return 'text'
        }
        if(text.includes('no-ack'))return 'unrelated'
        return 'greeting'
      },
      sendMedia(){
        receipt('media','read')
        receipt('media','delivered')
        return 'media'
      }
    }
  }})
  t.after(async()=>{
    photo.resolve(null)
    await server.shutdown()
    fs.rmSync(home,{recursive:true,force:true})
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const origin='http://127.0.0.1:'+server.address().port
  const request=(p,body)=>fetch(origin+'/api/'+p,{headers:{origin,cookie,
    'content-type':Buffer.isBuffer(body)?'image/png':'application/json'},method:body?'POST':'GET',body})
  const act=(action,data={})=>request('action',JSON.stringify({action,...data}))
  const login=async login=>{
    cookie=''
    cookie=(await act('login',{login,password})).headers.get('set-cookie').split(';')[0]
    return cookie
  }
  const admin=await login('admin')
  hooks.onStatus({status:'online',...ctx})
  const pathPhoto='photo?phone='+phone
  assert.equal((await request(pathPhoto)).status,404)
  assert.equal((await request('photo?phone=invalid')).status,400)
  assert.equal(calls,0)
  hooks.onHistory([{phone,external:'in',direction:'in',at:10,text:'sync'}],ctx)
  assert.equal(await (await request(pathPhoto)).text(),'sample')
  assert.equal((await act('user',{name:'Staff',login:'staff',password,active:true,role:'triagem'})).status,200)
  const staff=await login('staff')
  assert.equal((await request(pathPhoto)).status,403)
  assert.equal(calls,1)
  await hooks.onMessage({phone,id:'in',at:10,text:'sync'},ctx)
  const chatId=(await (await request('state')).json()).chats[0].id
  const pending=request(pathPhoto)
  assert.equal(await Promise.race([requested.promise,pending.then(r=>r.status)]),phone)
  cookie=admin
  assert.equal((await act('claim',{chatId})).status,200)
  photo.resolve(image)
  assert.equal((await pending).status,403)
  cookie=staff
  assert.equal((await request(pathPhoto)).status,403)
  cookie=admin
  assert.equal((await act('send',{chatId,text:'early'})).status,200)
  assert.equal((await act('send',{chatId,text:'no-ack'})).status,200)
  assert.equal((await request('send-media?chatId='+chatId,Buffer.from('sample'))).status,200)
  const statuses=async()=>Object.fromEntries((await (await request('state')).json()).chats[0].messages
    .filter(m=>m.direction==='out').map(m=>[m.external,m.status]))
  assert.deepEqual(await statuses(),{greeting:'sent',text:'delivered',unrelated:'sent',media:'read'})
  receipt('text','read')
  receipt('unrelated','failed')
  for(const id of ['text','media'])for(const status of ['failed','sent','delivered','unknown'])receipt(id,status)
  assert.deepEqual(await statuses(),{greeting:'sent',text:'read',unrelated:'failed',media:'read'})
  hooks.onStatus({status:'offline'})
  assert.equal((await request(pathPhoto)).status,503)
  hooks.onStatus({status:'online',accountPhone:'5522222222222',sessionId:'other'})
  assert.equal((await request(pathPhoto)).status,404)
  assert.equal(calls,2)
})
