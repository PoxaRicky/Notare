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

async function setup(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'notare-test-'))
  const messages = [], states = [], receipts = [], sockets = [], downloads = []
  const lib = {
    useMultiFileAuthState: async () => ({ state: {}, saveCreds: () => fs.writeFile(path.join(dir,'test'), 'mock') }),
    default() {
      const sock = {
        ev: new EventEmitter(),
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
  const channel = createChannel({ dir, onMessage: m => messages.push(m),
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
