'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { createChannel } = require('../live/channel.cjs')
const tick = () => new Promise(resolve => setImmediate(resolve))
const phone = '5511999990000', jid = phone + '@s.whatsapp.net'
const msg = (id, remoteJid = jid, message = { conversation: 'oi' }) =>
  ({ key: { id, remoteJid }, messageTimestamp: 100, message })

async function setup(t, options = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'notare-test-'))
  const messages = [], states = [], receipts = [], sockets = [], downloads = []
  const lib = {
    Browsers:{windows:name=>['Windows',name,'test']},
    useMultiFileAuthState: async () => ({ state: options.authState || {}, saveCreds: () => fs.writeFile(path.join(dir,'test'), 'mock') }),
    default(config) {
      const sock = {
        config, ev: new EventEmitter(), user:{id:'5511999990099:3@s.whatsapp.net'},
        sendMessage: async (to, payload) => {
          assert.equal(to, jid)
          assert.equal(payload.text,'oi')
          return { key: { id: 'sent' } }
        },
        signalRepository: { lidMapping: { getPNForLID: async id => id === '1@lid' ? jid : undefined } },
        logout: async () => { sock.loggedOut = true },
        end: async () => { sock.ended = true }
      }
      sockets.push(sock)
      return sock
    },
    async *downloadContentFromMessage(item) { downloads.push(item); yield options.bytes ? options.bytes(item) : item.bytes }
  }
  const channel = createChannel({ dir, ...options, onMessage: options.onMessage || (m => messages.push(m)),
    onStatus: s => states.push(s), onReceipt: r => receipts.push(r) }, async () => lib)
  t.after(async () => { await channel.close(); await fs.rm(dir, { recursive:true, force:true }) })
  await channel.connect()
  const ev = sockets[0].ev
  const receive = (...messages) => ev.emit('messages.upsert', { type: 'notify', messages })
  return { channel, dir, ev, states, messages, receipts, sockets, downloads, receive }
}

test('retomada solicita somente atualizações de agenda uma vez e preserva o nome salvo',async t=>{
  const rows=[],requests=[]
  const {ev,sockets}=await setup(t,{authState:{creds:{me:{id:'5511999990099:3@s.whatsapp.net'}}},
    onHistory:batch=>rows.push(...batch)})
  sockets[0].resyncAppState=async(...args)=>{
    requests.push(args)
    ev.emit('contacts.upsert',[{id:jid,name:'Ana Agenda',notify:'Ana Perfil'}])
  }
  ev.emit('connection.update',{connection:'open'})
  ev.emit('connection.update',{connection:'open'})
  await tick()
  assert.deepEqual(requests,[[['critical_unblock_low'],false]])
  assert.equal(rows[0].savedName,'Ana Agenda')
  assert.equal(rows[0].profileName,'Ana Perfil')
})

test('recebe citações por telefone e LID e ignora IDs inválidos', async t => {
  const { receive, sockets, messages, ev } = await setup(t)
  sockets[0].user = { id:'5511999990001:2@s.whatsapp.net', lid:'123:2@lid' }
  ev.emit('connection.update',{connection:'open'})
  const reply = (id, stanzaId, participant, quotedMessage) => msg(id, jid, {
    extendedTextMessage:{ text:'oi', contextInfo:{ stanzaId, participant, quotedMessage } }
  })
  receive(reply('a','1','5511999990001@s.whatsapp.net',{ conversation:'olá' }),
    reply('b','2','123@lid',{ ephemeralMessage:{ message:{ documentWithCaptionMessage:{
      message:{ documentMessage:{ fileName:'nota.pdf' } } } } } }),
    reply('c','3',undefined,{ imageMessage:{} }), reply('d',' '.repeat(2)), reply('e','x'.repeat(513)))
  await tick()
  assert.deepEqual(messages.slice(0,3).map(m => m.quoted), [
    { external:'1', text:'olá', fromMe:true },
    { external:'2', text:'nota.pdf', fromMe:true },
    { external:'3', text:'[Imagem]', fromMe:false }
  ])
  assert.deepEqual(messages.slice(3).map(m => 'quoted' in m), [false,false])
})

test('envia texto e mídia com terceiro argumento apenas para citações válidas', async t => {
  const { channel, sockets, ev } = await setup(t)
  const calls = []
  sockets[0].sendMessage = async (...args) => {
    calls.push(args)
    return { key:{ id:String(calls.length) } }
  }
  ev.emit('connection.update',{ connection:'open' })
  const quoted = { external:' abc ', text:'x'.repeat(501), fromMe:true }
  const options = { quoted:{ key:{ remoteJid:jid, id:'abc', fromMe:true },
    message:{ conversation:'x'.repeat(500) } } }
  const data = Buffer.from('foto')
  await channel.send(phone,'oi',{ quoted })
  await channel.sendMedia(phone,{ data, mime:'image/jpeg', quoted })
  await channel.send(phone,'oi')
  await channel.sendMedia(phone,{ data, mime:'image/jpeg', quoted:{ external:' ' } })
  const text = { text:'oi', linkPreview:null }, image = { image:data, mimetype:'image/jpeg' }
  assert.deepEqual(calls, [[jid,text,options], [jid,image,options], [jid,text], [jid,image]])
})

test('QR, presença, envio e confirmações em ordem', async t => {
  const { channel, ev, states, receipts } = await setup(t)
  await assert.rejects(channel.send(phone,'oi'))
  ev.emit('connection.update',{ qr:'teste' })
  await channel.connect()
  assert.match(states.at(-1).qr,/^data:image\/png;base64,/)
  ev.emit('connection.update',{ connection:'open' })
  assert.equal(states.at(-1).qr,null)
  ev.emit('presence.update',{ id:jid, presences:{ [jid]:{ lastKnownPresence:'composing' } } })
  await tick()
  assert.deepEqual(states.at(-1).typing,[phone])
  await assert.rejects(channel.send('123@lid','oi'))
  assert.equal(await channel.send(phone,'oi'),'sent')
  ev.emit('messages.update',[3,4,3].map(status => ({ key:{ remoteJid:jid, id:'sent', fromMe:true }, update:{ status } })))
  await tick()
  assert.deepEqual(receipts.map(r => r.status),['delivered','read'])
})

test('filtra histórico, grupos, eco, duplicatas e LID sem identidade ou conflitante', async t => {
  const { receive, ev, messages } = await setup(t)
  ev.emit('connection.update',{connection:'open'})
  const echo = msg('echo'), conflict = msg('bad','1@lid'), alt = msg('alt','2@lid')
  echo.key.fromMe = true
  conflict.key.remoteJidAlt = alt.key.remoteJidAlt = '5511999990001@s.whatsapp.net'
  ev.emit('messages.upsert',{ type:'append', messages:[msg('old')] })
  receive(echo, conflict, msg('g','1@g.us'), msg('x','5511999990000@lid'), msg('a','1@lid'), msg('a'), alt)
  await tick()
  assert.deepEqual(messages.map(m => [m.id,m.phone,m.at]),[['a',phone,100000],['alt','5511999990001',100000]])
})

test('valida assinatura, tamanho declarado e fluxo, neutraliza caminho e aceita documentos/mídias grandes', async t => {
  const { receive, messages, downloads, ev } = await setup(t)
  ev.emit('connection.update',{connection:'open'})
  const bytes = Buffer.from('%PDF-1.7\n%%EOF')
  const docxBytes = Buffer.from('PK\x03\x04conteudo-docx')
  const bigBytes = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(11 * 1024 * 1024, 0x20), Buffer.from('\n%%EOF')])
  const stickerBytes = Buffer.from('RIFF0000WEBPxxxx')
  const doc = (id, fileLength, data = bytes, extra = {}) => msg(id,jid,{ documentMessage:{
    bytes:data, fileName:'../../teste.exe', fileLength, mimetype:'application/pdf', ...extra } })
  receive(
    doc('1',bytes.length),
    doc('2',bigBytes.length,bigBytes,{fileName:'escritura-grande.pdf'}),
    doc('3',4),
    doc('4',5,Buffer.from('falso')),
    doc('5',docxBytes.length,docxBytes,{fileName:'minuta.docx',mimetype:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}),
    msg('6',jid,{ stickerMessage:{ bytes:stickerBytes, fileLength:stickerBytes.length, mimetype:'image/webp' } })
  )
  await tick()
  assert.equal(downloads.length,6)
  assert.deepEqual(messages[0].media,{ name:'teste.pdf', mime:'application/pdf', data:bytes })
  assert.equal(messages[1].media.name,'escritura-grande.pdf')
  assert.equal(messages[1].media.data.length,bigBytes.length)
  assert.ok(!messages[2].media && messages[2].text.includes('indisponível'))
  assert.ok(!messages[3].media && messages[3].text.includes('indisponível'))
  assert.deepEqual(messages[4].media,{ name:'minuta.docx', mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document', data:docxBytes })
  assert.deepEqual(messages[5].media,{ name:'anexo.webp', mime:'image/webp', data:stickerBytes })
})

test('reconecta uma vez, ignora socket antigo e limpa sessão revogada', async t => {
  t.mock.timers.enable({ apis:['setTimeout'] })
  const { sockets, states, channel, dir, ev } = await setup(t)
  const close = statusCode => ({ connection:'close', lastDisconnect:{ error:{ output:{ statusCode } } } })
  ev.emit('connection.update',close(515))
  await tick()
  t.mock.timers.tick(1000)
  await channel.connect()
  assert.equal(sockets.length,2)
  ev.emit('connection.update',{ connection:'open' })
  assert.equal(states.at(-1).status,'connecting')
  sockets[1].ev.emit('connection.update',close(401))
  await channel.connect()
  await assert.rejects(fs.stat(dir),{ code:'ENOENT' })
  assert.equal(states.at(-1).status,'offline')
})

test('close preserva credenciais e disconnect desvincula', async t => {
  const { channel, dir, sockets, ev } = await setup(t)
  ev.emit('creds.update',{})
  await channel.close()
  assert.ok(sockets[0].ended && !sockets[0].loggedOut)
  await fs.stat(path.join(dir,'test'))
  await channel.connect()
  await channel.disconnect()
  assert.ok(sockets[1].loggedOut)
  await assert.rejects(fs.stat(dir),{ code:'ENOENT' })
})

test('novo vínculo não espera a limpeza nem perde os arquivos da nova sessão',async t=>{
  const {channel,dir,sockets}=await setup(t)
  await Promise.all(Array.from({length:140},(_,i)=>fs.writeFile(path.join(dir,'old-'+i),'old')))
  await channel.disconnect()
  await channel.connect()
  assert.equal(sockets.length,2)
  await fs.writeFile(path.join(dir,'old-1'),'new')
  await channel.close()
  assert.equal(await fs.readFile(path.join(dir,'old-1'),'utf8'),'new')
  await assert.rejects(fs.stat(path.join(dir,'old-2')),{code:'ENOENT'})
})

test('desconexão manual cancela reconexão pendente', async t => {
  t.mock.timers.enable({ apis:['setTimeout'] })
  const { channel, sockets, ev, states } = await setup(t)
  ev.emit('connection.update',{ connection:'close' })
  await tick()
  await channel.disconnect()
  t.mock.timers.tick(60000)
  await tick()
  assert.equal(sockets.length,1)
  assert.equal(states.at(-1).status,'offline')
})

test('histórico, append e eco não geram atendimento nem download', async t => {
  const batches = []
  const { ev, sockets, channel, messages, downloads, receipts, receive } = await setup(t,{onHistory:b=>batches.push(b)})
  const sock = sockets[0]
  assert.ok(sock.config.syncFullHistory && sock.config.shouldSyncHistoryMessage())
  ev.emit('connection.update',{connection:'open'})
  const own = msg('me')
  own.key.fromMe = true
  own.messageTimestamp = 1700000000123
  const doc = msg('doc','1@lid',{documentMessage:{caption:'abc',fileName:'doc.pdf'}})
  const conflict = msg('bad','1@lid')
  conflict.key.remoteJidAlt = '5511999990001@s.whatsapp.net'
  ev.emit('messaging-history.set',{messages:[doc,doc,conflict,msg('x','2@lid'),msg('g','1@g.us'),
    msg('s','status@broadcast'),msg('p',jid,{protocolMessage:{}})]})
  ev.emit('messages.upsert',{type:'append',messages:[msg('append')]})
  receive(own)
  await tick()
  assert.deepEqual([messages,downloads,receipts],[[],[],[]])
  const rows = batches.flat()
  assert.deepEqual(rows.map(r=>r.external),['doc','append','me'])
  assert.match(rows[0].text,/indisponível.*\ndoc.pdf\nabc/)
  assert.equal(rows[2].direction,'out')
  assert.equal(rows[2].at,1700000000123)
  let args
  sock.fetchMessageHistory = async (...a)=>{args=a}
  await assert.rejects(channel.requestHistory('5511999990001',rows[0]))
  await channel.requestHistory(phone)
  assert.deepEqual(args,[50,{remoteJid:'1@lid',id:'doc',fromMe:false},100000])
  await assert.rejects(channel.requestHistory(phone))
  ev.emit('messaging-history.set',{messages:Array.from({length:251},(_,i)=>msg(String(i)))})
  await tick(); await tick()
  assert.deepEqual(batches.slice(-2).map(b=>b.length),[250,1])
})

test('preview valida origem, tamanho e assinatura, limita concorrência e limpa cache', async t => {
  let calls=0, requests=0
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')
  const {channel,sockets,ev}=await setup(t,{fetchPhoto:async(url,opt)=>{
    requests++
    assert.equal(opt.redirect,'error')
    return new Response(url.pathname==='/big'?Buffer.alloc(524289):url.pathname==='/bad'?Buffer.alloc(32):png,
      {headers:{'content-type':'image/png'}})
  }})
  ev.emit('connection.update',{connection:'open'})
  sockets[0].profilePictureUrl=async(to,type)=>{
    calls++
    assert.equal(type,'preview')
    return ['https://pps.whatsapp.net/a','https://pps.whatsapp.net.example.org/a',
      'https://pps.whatsapp.net/big','https://pps.whatsapp.net/bad'][Number(to[12])]
  }
  const photo=i=>channel.profilePhoto(phone.slice(0,-1)+i)
  const results=await Promise.all([0,0,1,2,3,4].map(photo))
  assert.deepEqual(results[0],{data:png,mime:'image/png'})
  assert.deepEqual(results.slice(2),[null,null,null,null])
  await photo(1); await photo(0)
  assert.equal(calls,4)
  assert.equal(requests,3)
  await channel.close()
  await channel.connect()
  sockets[1].ev.emit('connection.update',{connection:'open'})
  assert.equal(await photo(0),null)
})

test('edição e revogação conferem o destino e propagam falhas',async t=>{
  const {channel,sockets,ev}=await setup(t)
  await assert.rejects(channel.deleteMessage(phone,'a'))
  ev.emit('connection.update',{connection:'open'})
  const sent=[]
  sockets[0].sendMessage=async(to,body)=>{sent.push([to,body]);return {key:{id:'ok'}}}
  await channel.editMessage(phone,'a','novo')
  await channel.deleteMessage(phone,'a')
  const key={remoteJid:jid,id:'a',fromMe:true}
  assert.deepEqual(sent,[[jid,{text:'novo',edit:key,linkPreview:null}],[jid,{delete:key}]])
  sockets[0].sendMessage=async()=>{throw Error('mock')}
  await assert.rejects(channel.editMessage(phone,'a','novo'),/mock/)
  await assert.rejects(channel.deleteMessage(phone,'a'),/mock/)
})

test('nova sincronização recupera referência privada, renova e persiste sem duplicar',async t=>{
  const db=new (require('node:sqlite').DatabaseSync)(':memory:')
  t.after(()=>db.close())
  const archive=require('../live/archive.cjs').createArchive(db)
  const pdf=Buffer.from('%PDF-1.7\n%%EOF')
  const {channel,ev,sockets,downloads}=await setup(t,{onHistory:archive.ingest,bytes(item){
    if(item.directPath==='/old') throw Error('expired')
    return pdf
  }})
  ev.emit('connection.update',{connection:'open'})
  const doc={mimetype:'application/pdf',fileName:'foto.pdf',fileLength:pdf.length}
  const emit=()=>ev.emit('messaging-history.set',{messages:[msg('doc',jid,{documentMessage:doc})],
    contacts:[{id:jid,name:'Ana'}]})
  emit(); await tick()
  const read=()=>archive.page(phone).messages[0]
  const id=read().id
  assert.equal(read().recoverable,false)
  Object.assign(doc,{mediaKey:Buffer.alloc(32),directPath:'/old',
    fileSha256:require('node:crypto').createHash('sha256').update(pdf).digest()})
  emit(); await tick()
  assert.equal(read().recoverable,true)
  assert.equal(Buffer.from(db.prepare('SELECT ref FROM wa_files').get().ref).includes('/old'),false)
  assert.equal(archive.list('').contacts[0].name,'Ana')
  assert.equal(JSON.stringify(read()).includes('mediaKey'),false)
  assert.equal(await archive.recover('5511999990001',id,channel),false)
  sockets[0].updateMediaMessage=async m=>{m.message.documentMessage.directPath='/new';return m}
  assert.deepEqual(await Promise.all([1,2].map(()=>archive.recover(phone,id,channel))),[true,true])
  assert.equal(read().media.url,'/api/archive-media/'+id)
  assert.deepEqual(archive.media(id).data,pdf)
  assert.equal(read().recoverable,false)
  emit(); await tick()
  assert.equal(downloads.length,3)
  assert.equal(archive.page(phone).messages.length,1)
})

test('mídia histórica valida assinatura e hash sem limitar tamanho e aceita docx/sticker',async t=>{
  const db=new (require('node:sqlite').DatabaseSync)(':memory:')
  t.after(()=>db.close())
  const archive=require('../live/archive.cjs').createArchive(db)
  const bigVideo=Buffer.concat([Buffer.from('0000ftypisom0000mdat'),Buffer.alloc(11*1024*1024,0)])
  const samples=[
    ['audio','audio/ogg',Buffer.from('OggS----OpusHead')],
    ['video','video/mp4',Buffer.from('0000ftypisom0000mdat')],
    ['image','image/jpeg',Buffer.from('ffd8ff001122ffd9','hex')],
    ['image','image/jpeg',Buffer.from('arquivo inválido')],
    ['image','image/jpeg',Buffer.from('ffd8ff001122ffd9','hex')],
    ['video','video/mp4',bigVideo],
    ['document','application/vnd.openxmlformats-officedocument.wordprocessingml.document',Buffer.from('PK\x03\x04docx')],
    ['sticker','image/webp',Buffer.from('RIFF0000WEBPxxxx')]
  ]
  const {ev,downloads}=await setup(t,{onHistory:archive.ingest,bytes:item=>samples[+item.directPath.slice(1)][2]})
  ev.emit('connection.update',{connection:'open'})
  ev.emit('messaging-history.set',{messages:samples.map(([kind,mimetype,bytes],i)=>
    msg(String(i),jid,{[kind+'Message']:{mimetype,fileName:i===6?'contrato.docx':undefined,mediaKey:Buffer.alloc(32),directPath:'/'+i,
      fileLength:bytes.length,
      fileSha256:i===4?Buffer.alloc(32):require('node:crypto').createHash('sha256').update(bytes).digest()}}))})
  await tick()
  const rows=archive.page(phone).messages
  assert.deepEqual(rows.filter(r=>r.media).map(r=>r.external).sort(),['0','1','2','5','6','7'])
  assert.equal(rows.find(r=>r.external==='5').media.size,bigVideo.length)
  assert.equal(rows.find(r=>r.external==='6').media.name,'contrato.docx')
  assert.equal(rows.find(r=>r.external==='7').media.mime,'image/webp')
  assert.equal(downloads.length,8)
})

test('histórico tenta LID após telefone e só limita após sucesso',async t=>{
  const {channel,ev,sockets}=await setup(t,{onHistory:()=>{}})
  ev.emit('connection.update',{connection:'open'})
  const calls=[], sock=sockets[0]
  sock.signalRepository.lidMapping.getLIDForPN=async id=>id===jid?'1@lid':undefined
  sock.fetchMessageHistory=async (_,key)=>{
    calls.push(key.remoteJid)
    if(calls.length<4) throw Error('mock')
  }
  const row={phone,external:'a',direction:'out',at:100000}
  await assert.rejects(channel.requestHistory(phone,row),/não retornou/)
  await channel.requestHistory(phone,row)
  await assert.rejects(channel.requestHistory(phone,row),/Aguarde um minuto/)
  assert.deepEqual(calls,[jid,'1@lid',jid,'1@lid'])
})

test('histórico tenta telefone após LID de chat sem nome',async t=>{
  const {channel,ev,sockets}=await setup(t,{onHistory:()=>{}})
  ev.emit('connection.update',{connection:'open'})
  ev.emit('chats.update',[{id:'1@lid'}])
  await tick()
  const calls=[]
  sockets[0].fetchMessageHistory=async (_,key)=>{
    calls.push(key.remoteJid)
    if(key.remoteJid!==jid) throw Error('mock')
  }
  await channel.requestHistory(phone,{phone,external:'a',direction:'in',at:100000})
  assert.deepEqual(calls,['1@lid',jid])
})

test('publica progresso até concluir a fila de importação',async t=>{
  let release
  const wait=new Promise(resolve=>{release=resolve}), rows=[]
  const {ev,states}=await setup(t,{onHistory:async batch=>{
    rows.push(...batch)
    if(batch[0].external) await wait
  }})
  ev.emit('connection.update',{connection:'open'})
  ev.emit('chats.upsert',[{id:jid,name:'Ana'}])
  await tick()
  assert.equal(rows[0].name,'Ana')
  assert.equal(states.at(-1).syncedChats,1)
  ev.emit('messaging-history.set',{chats:[{id:'5511999990001@s.whatsapp.net'}],messages:[msg('a'),msg('a')]})
  await tick()
  assert.equal(states.at(-1).syncing,true)
  assert.equal(states.at(-1).lastSyncAt,null)
  release()
  await tick()
  const state=states.at(-1)
  assert.equal(state.syncing,false)
  assert.equal(state.syncedChats,2)
  assert.equal(state.syncedMessages,1)
  assert.ok(state.lastSyncAt>0)
})

test('encaminha mensagem do celular uma vez e arquiva também ecos de texto e mídia',async t=>{
  const rows=[]
  const {ev,channel,sockets,receive,messages}=await setup(t,{onHistory:b=>rows.push(...b)})
  ev.emit('connection.update',{connection:'open'})
  await channel.send(phone,'oi')
  sockets[0].sendMessage=async()=>({key:{id:'media'}})
  await channel.sendMedia(phone,{data:Buffer.from('foto'),mime:'image/jpeg'})
  const at=Date.now()
  receive(...['sent','media','mobile','mobile'].map(id=>{
    const m=msg(id)
    m.key.fromMe=true
    m.messageTimestamp=at
    m.pushName='Eu'
    return m
  }))
  await tick()
  assert.deepEqual(messages,[{id:'mobile',phone,name:'',text:'oi',at,media:null,fromMe:true,fromPhone:true}])
  assert.deepEqual(rows.map(r=>r.external),['sent','media','mobile'])
})

test('aguarda JID autenticado, sincroniza contatos e mensagens com a mesma identidade', async t => {
  const history = [], live = []
  const {ev,sockets,states,receive,channel} = await setup(t,{
    onHistory:(batch,ctx)=>history.push({batch,ctx}),
    onMessage:(message,ctx)=>live.push({message,ctx})
  })
  const sock = sockets[0]
  sock.user = {id:'5511999990088:1@lid'}
  const sent = msg('out')
  sent.key.fromMe = true
  ev.emit('messaging-history.set',{contacts:[{id:jid,name:'Ana'}],messages:[sent]})
  ev.emit('connection.update',{connection:'open'})
  receive(msg('in'))
  await tick()
  assert.equal(states.at(-1).accountPhone,'')
  assert.equal(states.at(-1).sessionId,'')
  assert.deepEqual([history,live],[[],[]])
  await assert.rejects(channel.send(phone,'oi'))
  sock.config.auth.creds = {me:{id:'5511999990077:42@s.whatsapp.net'}}
  ev.emit('creds.update',{})
  const {accountPhone,sessionId} = states.at(-1)
  assert.equal(accountPhone,'5511999990077')
  assert.ok(sessionId)
  ev.emit('connection.update',{connection:'open'})
  receive(msg('self',sock.config.auth.creds.me.id))
  await tick()
  assert.deepEqual(live.map(r=>r.message.id),['in'])
  assert.deepEqual(history.flatMap(r=>r.batch.map(m=>m.direction || m.name)),['Ana','out'])
  for (const {ctx} of [...history,...live]) assert.deepEqual(ctx,{accountPhone,sessionId})
  ev.emit('connection.update',{connection:'close'})
  assert.equal(states.at(-1).accountPhone,'')
  assert.equal(states.at(-1).sessionId,'')
})

test('isola filas, caches, arquivos e eventos antigos ao trocar de conta', async t => {
  const rows = [], calls = []
  let release
  const wait = new Promise(resolve=>{release=resolve})
  const {sockets,states,channel,ev,receive,downloads} = await setup(t,{
    onHistory:batch=>rows.push(...batch),
    async onMessage(m,ctx) {
      calls.push([m.id,ctx.accountPhone])
      if (calls.length === 1) await wait
    }
  })
  const open = sock=>sock.ev.emit('connection.update',{connection:'open'})
  open(sockets[0])
  const first = states.at(-1)
  ev.emit('messaging-history.set',{messages:[msg('doc',jid,{documentMessage:{
    mimetype:'application/pdf',fileLength:100,mediaKey:Buffer.alloc(32),
    fileSha256:Buffer.alloc(32),directPath:'/private'
  }})]})
  receive(msg('same'),msg('queued'))
  await tick()
  assert.ok(rows[0].reference)
  await channel.close()
  await channel.connect()
  sockets[1].user = {id:'5511999990088:5@s.whatsapp.net'}
  open(sockets[1])
  const second = states.at(-1)
  assert.notEqual(first.sessionId,second.sessionId)
  assert.equal(second.syncedMessages,0)
  assert.equal(second.lastSyncAt,null)
  assert.equal(await channel.downloadArchive(rows[0]),null)
  assert.deepEqual(downloads,[])
  ev.emit('contacts.upsert',[{id:jid,name:'old'}])
  receive(msg('stale'))
  sockets[1].ev.emit('messages.upsert',{type:'notify',messages:[msg('same')]})
  await tick()
  assert.deepEqual(calls,[['same','5511999990099'],['same','5511999990088']])
  release()
  await tick()
  assert.equal(calls.length,2)
  assert.equal(rows.length,1)
  await channel.close()
  await channel.connect()
  sockets[2].user = sockets[1].user
  open(sockets[2])
  assert.notEqual(states.at(-1).sessionId,second.sessionId)
})

test('chat LID sem nome, mensagens aninhadas e duplicadas antes de abrir', async t => {
  const rows=[]
  const {ev,sockets,messages}=await setup(t,{onHistory:b=>rows.push(...b)})
  assert.equal(sockets[0].config.browser[1],'Desktop')
  const m=msg('out','1@lid')
  m.key.fromMe=true
  ev.emit('messaging-history.set',{messages:[m],chats:[
    {id:'1@lid',conversationTimestamp:101,messages:[{message:m},{message:msg('in','1@lid')}]},
    {id:'5511999990001@s.whatsapp.net',lastMessageRecvTimestamp:99},
    {id:'1@g.us',messages:[{message:msg('group')}]}
  ]})
  await tick()
  assert.deepEqual(rows,[])
  ev.emit('connection.update',{connection:'open'})
  await tick()
  assert.deepEqual(rows.slice(0,2),[
    {phone,name:'',contact:true,chat:true,at:101000},
    {phone:'5511999990001',name:'',contact:true,chat:true,at:99000}
  ])
  assert.deepEqual(rows.slice(2).map(r=>r.external),['out','in'])
  assert.deepEqual(messages,[])
})

test('após reinício usa mapeamento local bidirecional antes do primeiro evento da conversa',async t=>{
  const {channel,sockets,ev}=await setup(t,{onHistory:()=>{}})
  const sock=sockets[0], calls=[]
  ev.emit('connection.update',{connection:'open'})
  sock.signalRepository.lidMapping.getLIDForPN=async (id,opts)=>{
    assert.equal(id,jid)
    assert.equal(opts.useUSync,false)
    return '1@lid'
  }
  sock.sendMessage=async to=>{calls.push(to);return {key:{id:'cold',remoteJid:to}}}
  assert.equal(await channel.send(phone,'oi'),'cold')
  sock.signalRepository.lidMapping.getPNForLID=async()=>undefined
  await assert.rejects(channel.send(phone,'oi'))
  assert.deepEqual(calls,['1@lid'])
})

test('destino LID validado em envio, foto e edicao, sem repetir em erro',async t=>{
  const {channel,sockets,ev,receipts,messages}=await setup(t,{onHistory:()=>{}})
  const sock=sockets[0], calls=[]
  ev.emit('connection.update',{connection:'open'})
  ev.emit('chats.upsert',[{id:'1@lid'}])
  ev.emit('contacts.update',[{id:jid,name:'Ana'}])
  await tick()
  const receipt=(id,remoteJid,status)=>ev.emit('messages.update',[{key:{id,remoteJid,fromMe:true},update:{status}}])
  sock.sendMessage=async(to,body)=>{
    calls.push(to)
    if(body.text==='erro') throw Error()
    const id=String(calls.length)
    receipt(id,'5511999990001@s.whatsapp.net',4)
    receipt(id,to,3)
    const echo=msg(id,to)
    echo.key.fromMe=true
    echo.messageTimestamp=Date.now()
    if (!body.edit && !body.delete) sock.ev.emit('messages.upsert',{type:'notify',messages:[echo]})
    await tick()
    return {key:{id,remoteJid:to}}
  }
  sock.profilePictureUrl=async to=>{calls.push(to);throw Error()}
  await channel.send(phone,'oi')
  receipt('1',jid,4)
  receipt('unknown',jid,4)
  await tick()
  assert.deepEqual(receipts,[{id:'1',status:'delivered',phone},{id:'1',status:'read',phone}])
  await channel.sendMedia(phone,{data:Buffer.from('x'),mime:'image/jpeg'})
  await channel.editMessage(phone,'1','edit')
  await channel.deleteMessage(phone,'1')
  await channel.profilePhoto(phone)
  await assert.rejects(channel.send(phone,'erro'))
  sock.signalRepository.lidMapping.getPNForLID=async()=> '5511999990001@s.whatsapp.net'
  await assert.rejects(channel.send(phone,'oi'))
  assert.deepEqual(messages,[])
  assert.deepEqual(calls,Array(6).fill('1@lid'))
})

test('separa agenda, perfil e username sem atribuir o remetente local ao cliente',async t=>{
  const rows=[]
  const {ev}=await setup(t,{onHistory:b=>rows.push(...b)})
  ev.emit('connection.update',{connection:'open'})
  const incoming={...msg('in'),pushName:'Cliente',verifiedBizName:'Loja'}
  incoming.key.remoteJidUsername='cliente1'
  const outgoing={...msg('out'),pushName:'Atendente',username:'eu'}
  outgoing.key.fromMe=true
  ev.emit('messaging-history.set',{
    chats:[{id:jid,name:'Agenda',displayName:'Perfil',username:'cliente1'}],
    contacts:[{id:jid,name:'Perfil',username:'cliente1'},
      {id:jid,name:'+55 (11) 9****-0000',notify:'5511999990000',verifiedName:'Empresa'},
      {id:jid,name:'usuario',username:'usuario'},
      {id:jid,name:'(11) 9xxxx-0000'}],
    messages:[incoming,outgoing]})
  await tick()
  assert.equal(rows.length,6)
  assert.deepEqual(rows.slice(0,2).map(r=>[r.name,r.savedName,r.profileName,r.username]),[
    ['Agenda','Agenda','Perfil','cliente1'],['Agenda','Agenda','Perfil','cliente1']])
  assert.equal(rows[2].profileName,'Empresa')
  assert.equal(rows[2].savedName,undefined)
  assert.equal(rows[3].savedName,undefined)
  assert.equal(rows[3].username,'usuario')
  assert.equal(rows[4].profileName,'Cliente')
  assert.equal(rows[4].username,'cliente1')
  assert.equal(rows[5].name,'')
  assert.equal(rows[5].profileName,undefined)
  assert.equal(rows[5].username,undefined)
})

test('recupera LID tardio sem reaproveitar outro socket e preserva lotes com anexo sem MIME',async t=>{
  const rows=[]
  const {ev,sockets,channel}=await setup(t,{onHistory:b=>rows.push(...b)})
  ev.emit('connection.update',{connection:'open'})
  ev.emit('messaging-history.set',{contacts:[{id:'8@lid',notify:'Ana'}],
    messages:[msg('late','8@lid'),msg('old','9@lid')]})
  await tick()
  assert.equal(rows.length,0)
  ev.emit('lid-mapping.update',{lid:'8@lid',pn:jid})
  await tick()
  assert.deepEqual(rows.map(r=>r.profileName || r.external),['Ana','late'])
  await channel.close()
  await channel.connect()
  const next=sockets[1]
  next.user={id:'5511999990002@s.whatsapp.net'}
  next.ev.emit('connection.update',{connection:'open'})
  next.ev.emit('messaging-history.set',{lidPnMappings:[{lid:'9@lid',pn:jid}],
    messages:[msg('unmapped','8@lid'),msg('photo','9@lid',{imageMessage:{}}),msg('after','9@lid')]})
  await tick()
  assert.deepEqual(rows.slice(2).map(r=>r.external),['photo','after'])
  assert.equal(rows[2].reference,undefined)
})

test('falha em lote nao cancela os seguintes nem infla contagem de mensagens',async t=>{
  const batches=[]
  const {ev,states}=await setup(t,{onHistory:b=>{
    batches.push(b.length)
    if(batches.length===1) throw Error('mock')
  }})
  ev.emit('connection.update',{connection:'open'})
  ev.emit('messaging-history.set',{messages:Array.from({length:501},(_,i)=>msg(String(i)))})
  await tick();await tick();await tick()
  assert.deepEqual(batches,[250,250,1])
  assert.equal(states.at(-1).syncedMessages,251)
  assert.ok(states.at(-1).error)
})

test('647 contatos, 345 chats e 267 conversas com mensagens atravessam lotes',async t=>{
  const batches=[]
  const {ev,states}=await setup(t,{onHistory:b=>batches.push(b)})
  const contacts=Array.from({length:647},(_,i)=>({id:String(5511980000000+i)+'@s.whatsapp.net',name:'Cliente '+i}))
  const chats=contacts.slice(0,345).map(({id})=>({id}))
  const messages=chats.slice(0,267).map(({id},i)=>msg(String(i),id))
  ev.emit('connection.update',{connection:'open'})
  ev.emit('messaging-history.set',{contacts,chats,messages})
  for(let i=0;i<12 && states.at(-1).syncing;i++) await tick()
  assert.equal(states.at(-1).syncing,false)
  assert.deepEqual(batches.map(b=>b.length),[250,95,250,250,147,250,17])
  const rows=batches.flat()
  assert.equal(rows.filter(r=>r.savedName).length,647)
  assert.equal(rows.filter(r=>r.chat).length,345)
  assert.equal(new Set(rows.filter(r=>r.external).map(r=>r.phone)).size,267)
})
