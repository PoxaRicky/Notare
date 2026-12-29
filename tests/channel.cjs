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
    useMultiFileAuthState: async () => ({ state: {}, saveCreds: () => fs.writeFile(path.join(dir,'test'), 'mock') }),
    default(config) {
      const sock = {
        config, ev: new EventEmitter(),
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
    async *downloadContentFromMessage(item) { downloads.push(item); yield item.bytes }
  }
  const channel = createChannel({ dir, ...options, onMessage: m => messages.push(m),
    onStatus: s => states.push(s), onReceipt: r => receipts.push(r) }, async () => lib)
  t.after(async () => { await channel.close(); await fs.rm(dir, { recursive:true, force:true }) })
  await channel.connect()
  const ev = sockets[0].ev
  const receive = (...messages) => ev.emit('messages.upsert', { type: 'notify', messages })
  return { channel, dir, ev, states, messages, receipts, sockets, downloads, receive }
}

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
  const echo = msg('echo'), conflict = msg('bad','1@lid'), alt = msg('alt','2@lid')
  echo.key.fromMe = true
  conflict.key.remoteJidAlt = alt.key.remoteJidAlt = '5511999990001@s.whatsapp.net'
  ev.emit('messages.upsert',{ type:'append', messages:[msg('old')] })
  receive(echo, conflict, msg('g','1@g.us'), msg('x','5511999990000@lid'), msg('a','1@lid'), msg('a'), alt)
  await tick()
  assert.deepEqual(messages.map(m => [m.id,m.phone,m.at]),[['a',phone,100000],['alt','5511999990001',100000]])
})

test('valida assinatura, tamanho declarado e fluxo, neutraliza caminho', async t => {
  const { receive, messages, downloads } = await setup(t)
  const bytes = Buffer.from('%PDF-1.7\n%%EOF')
  const doc = (id, fileLength, data = bytes) => msg(id,jid,{ documentMessage:{
    bytes:data, fileName:'../../teste.exe', fileLength, mimetype:'application/pdf' } })
  receive(doc('1',bytes.length),doc('2',10485761),doc('3',4),doc('4',5,Buffer.from('falso')))
  await tick()
  assert.equal(downloads.length,3)
  assert.deepEqual(messages[0].media,{ name:'teste.pdf', mime:'application/pdf', data:bytes })
  assert.equal(messages.length,4)
  assert.ok(messages.slice(1).every(m => !m.media && m.text.includes('indisponível')))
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
  assert.deepEqual(args,[50,{remoteJid:jid,id:'doc',fromMe:false},100000])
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
