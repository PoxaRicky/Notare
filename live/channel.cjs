'use strict'
const fs = require('node:fs/promises')
const path = require('node:path')
const { createHash } = require('node:crypto')
const QR = require('qrcode')
const logger = require('pino')({ level: 'silent' })

const MAX = 10 * 1024 * 1024
const formats = new Map([
  ['application/pdf', ['pdf', b => b.subarray(0,5).equals(Buffer.from('%PDF-')) && b.subarray(-1024).includes('%%EOF')]],
  ['image/jpeg', ['jpg', b => b.readUIntBE(0,3) === 0xffd8ff && b.readUInt16BE(b.length-2) === 0xffd9]],
  ['image/png', ['png', b => b.subarray(0,8).toString('hex') === '89504e470d0a1a0a' && b.subarray(-12).includes('IEND')]],
  ['image/webp', ['webp', b => b.toString('latin1',0,4) === 'RIFF' && b.toString('latin1',8,12) === 'WEBP']],
  ['audio/ogg', ['ogg', b => b.toString('latin1',0,4) === 'OggS' && /OpusHead|vorbis/.test(b.toString('latin1',0,128))]],
  ['audio/mpeg', ['mp3', b => b.toString('latin1',0,3) === 'ID3' || (b.readUInt16BE() & 0xffe0) === 0xffe0]],
  ['audio/mp4', ['m4a', b => b.toString('latin1',4,8) === 'ftyp' && /^(M4A |isom|mp42)/.test(b.toString('latin1',8,12))]]
])

async function attachment(lib, kind, item, signal) {
  const mime = item.mimetype?.split(';')[0].trim().toLowerCase()
  const format = formats.get(mime)
  const size = Number(item.fileLength)
  if (!format || (kind !== 'document' && !mime.startsWith(kind + '/')) ||
      !Number.isSafeInteger(size) || size < 1 || size > MAX) return null
  const abort = AbortSignal.any([signal, AbortSignal.timeout(30000)])
  const stream = await lib.downloadContentFromMessage(item, kind, { options: { signal: abort } })
  const chunks = []
  let total = 0
  for await (const chunk of stream) {
    abort.throwIfAborted()
    total += chunk.length
    if (total > size) return null
    chunks.push(chunk)
  }
  if (total !== size) return null
  const data = Buffer.concat(chunks)
  if (!format[1](data)) return null
  if (item.fileSha256?.length && !createHash('sha256').update(data).digest().equals(Buffer.from(item.fileSha256))) return null
  const base = String(item.fileName || 'anexo').split(/[\\/]/).pop().replace(/\.[^.]*$/, '')
    .replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0,80)
  return { name: (base || 'anexo') + '.' + format[0], mime, data }
}

const pn = jid => /^([1-9]\d{6,14})(?::\d+)?@s\.whatsapp\.net$/.exec(jid)?.[1]
async function identify(sock, jid, alt) {
  if (pn(jid)) return pn(jid)
  if (!/^\d+(?::\d+)?@lid$/.test(jid)) return
  const mapped = await sock.signalRepository?.lidMapping?.getPNForLID(jid)
  if (mapped && (!pn(mapped) || (alt && pn(mapped) !== pn(alt)))) return
  return pn(mapped || alt)
}

async function subscribe(sock, jid) {
  try { await sock.presenceSubscribe?.(jid) } catch { /* presença é opcional */ }
}

async function limited(operation, ms) {
  let timer
  try {
    return await Promise.race([operation, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Tempo esgotado')), ms)
    })])
  } finally { clearTimeout(timer) }
}

function createChannel({ dir, onMessage, onStatus, onReceipt }, load = () => import('@whiskeysockets/baileys')) {
  if (!path.isAbsolute(dir) || path.resolve(dir) === path.parse(dir).root) throw new Error('Diretório de sessão inválido')
  let socket, controller, retry, attempt = 0, wanted = false, generation = 0
  let lifecycle = Promise.resolve(), inbox = Promise.resolve()
  let wa = { status: 'offline', qr: null, error: null }
  const typing = new Map(), seen = new Set(), receipts = new Map()
  const schedule = fn => {
    const task = lifecycle.then(fn)
    lifecycle = task.catch(() => publish('offline', 'Erro ao atualizar sessão'))
    return task
  }
  function publish(status, error = null, qr = null) {
    if (status !== 'online') {
      for (const timer of typing.values()) clearTimeout(timer)
      typing.clear()
    }
    wa = { status, error, qr }
    onStatus({ ...wa, typing: [...typing.keys()] })
  }
  function warn() { publish(wa.status, 'Falha ao processar evento do WhatsApp', wa.qr) }
  function reconnect(code) {
    if (!wanted) return
    if ([401,403,411,440,500].includes(code)) {
      wanted = false
      publish('offline', code === 401 ? 'Sessão encerrada. Conecte novamente.' : 'Conexão recusada. Verifique os aparelhos conectados.')
      if (code === 401) return erase()
      return
    }
    publish('connecting', code === 515 ? null : 'Conexão perdida. Tentando novamente.')
    const delay = Math.min(60000, 1000 * 2 ** Math.min(attempt++, 6))
    retry = setTimeout(() => schedule(start), delay)
  }
  async function erase() {
    seen.clear(); receipts.clear()
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 3 })
  }
  async function start() {
    if (!wanted || socket) return
    const token = ++generation
    publish('connecting')
    try {
      const lib = await load()
      await fs.mkdir(dir, { recursive: true, mode: 0o700 })
      const { state, saveCreds } = await lib.useMultiFileAuthState(dir)
      if (!wanted || token !== generation) return
      const sock = lib.default({ auth: state, logger, markOnlineOnConnect: false,
        syncFullHistory: false, shouldSyncHistoryMessage: () => false,
        shouldIgnoreJid: jid => /@(g\.us|broadcast|newsletter)$/.test(jid) })
      socket = sock
      const active = () => socket === sock && generation === token
      controller = new AbortController()
      sock.ev.on('creds.update', () => {
        if (active()) schedule(async () => {
          try { await saveCreds() }
          catch { publish(wa.status, 'Falha ao salvar sessão', wa.qr) }
        })
      })
      sock.ev.on('connection.update', update => {
        if (!active()) return
        if (update.connection === 'close') {
          socket = null
          controller.abort()
          schedule(() => token === generation && reconnect(update.lastDisconnect?.error?.output?.statusCode))
        } else if (update.connection === 'open') {
          attempt = 0
          publish('online')
        } else if (update.qr) {
          schedule(async () => {
            const qr = await QR.toDataURL(update.qr)
            if (active() && wa.status === 'connecting') publish('connecting', null, qr)
          })
        }
      })
      sock.ev.on('messages.upsert', ({ type, messages }) => {
        if (!active() || type !== 'notify') return
        for (const msg of messages) {
          inbox = inbox.then(async () => {
            const { key, message } = msg
            if (!active() || !key?.id || key.fromMe || !message || msg.messageStubType) return
            const phone = await identify(sock, key.remoteJid, key.remoteJidAlt)
            const unique = phone + ':' + key.id
            if (!phone || phone === pn(sock.user?.id) || seen.has(unique)) return
            const body = message.ephemeralMessage?.message || message
            const content = body.documentWithCaptionMessage?.message || body
            const kind = ['image','audio','document'].find(k => content[k + 'Message'])
            let media = null, text = content.conversation || content.extendedTextMessage?.text || ''
            if (kind) {
              const item = content[kind + 'Message']
              media = await attachment(lib, kind, item, controller.signal).catch(() => null)
              text = [item.caption, !media && '[Anexo indisponível, inválido ou acima de 10 MiB]'].filter(Boolean).join('\n')
            }
            if (!active() || (!media && !text.trim())) return
            await onMessage({ id: key.id, phone, name: msg.pushName || '', text,
              at: Number(msg.messageTimestamp) * 1000 || Date.now(), media })
            seen.add(unique)
            if (seen.size > 10000) seen.delete(seen.values().next().value)
            if (active()) subscribe(sock, phone + '@s.whatsapp.net')
          }).catch(warn)
        }
      })
      sock.ev.on('presence.update', ({ id, presences }) => {
        if (!active() || wa.status !== 'online') return
        identify(sock, id).then(phone => {
          if (!active() || !phone || !presences[id]) return
          clearTimeout(typing.get(phone))
          typing.delete(phone)
          if (['composing','recording'].includes(presences[id].lastKnownPresence)) {
            typing.set(phone, setTimeout(() => {
              typing.delete(phone)
              publish(wa.status, wa.error, wa.qr)
            }, 10000))
          }
          publish(wa.status, wa.error, wa.qr)
        }).catch(warn)
      })
      sock.ev.on('messages.update', updates => {
        for (const { key, update } of updates) {
          const status = ['failed', null, 'sent', 'delivered', 'read', 'read'][update.status]
          if (active() && key.fromMe && key.id && status && (pn(key.remoteJid) || /^\d+@lid$/.test(key.remoteJid))) {
            const previous = receipts.get(key.id)
            if (previous >= update.status && (update.status !== 0 || previous >= 3 || previous === 0)) continue
            receipts.set(key.id, update.status)
            if (receipts.size > 10000) receipts.delete(receipts.keys().next().value)
            Promise.resolve().then(() => onReceipt({ id: key.id, status })).catch(warn)
          }
        }
      })

    } catch {
      if (wanted && token === generation) reconnect()
    }
  }

  function stop(logout) {
    wanted = false
    generation++
    clearTimeout(retry)
    controller?.abort()
    const old = socket
    socket = null
    publish('offline')
    return schedule(async () => {
      let failed = false
      if (old && logout) {
        try { await limited(old.logout(), 8000) } catch { failed = true }
      }
      try { await old?.end() } finally { if (logout) await erase() }
      if (failed) publish('offline', 'Sessão local removida. Confirme a desconexão no celular.')
    })
  }
  return {
    connect() {
      if (wanted) return lifecycle
      wanted = true
      attempt = 0
      return schedule(start)
    },
    disconnect: () => stop(true),
    close: () => stop(false),
    async send(phone, text) {
      if (!socket || wa.status !== 'online') throw new Error('WhatsApp desconectado')
      if (typeof phone !== 'string' || !/^[1-9]\d{6,14}$/.test(phone) || !text?.trim()) throw new Error('Destino ou texto inválido')
      const jid = phone + '@s.whatsapp.net'
      try {
        const old = socket
        const result = await limited(old.sendMessage(jid, { text, linkPreview: null }), 30000)
        if (!result?.key?.id) throw new Error()
        if (old === socket) subscribe(old, jid)
        return result.key.id
      } catch { throw new Error('Envio incerto. Confira no celular antes de repetir.') }
    }
  }
}

module.exports = { createChannel }
