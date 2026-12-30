'use strict'
const fs = require('node:fs/promises')
const path = require('node:path')
const { createHash, createHmac, randomUUID, randomBytes, createCipheriv, createDecipheriv } = require('node:crypto')
const QR = require('qrcode')
const logger = require('pino')({ level: 'silent' })

const mimeExtensions = new Map([
  ['application/pdf', 'pdf'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx'],
  ['application/msword', 'doc'],
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'xlsx'],
  ['application/vnd.ms-excel', 'xls'],
  ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'pptx'],
  ['application/vnd.ms-powerpoint', 'ppt'],
  ['application/vnd.oasis.opendocument.text', 'odt'],
  ['application/vnd.oasis.opendocument.spreadsheet', 'ods'],
  ['application/vnd.oasis.opendocument.presentation', 'odp'],
  ['application/rtf', 'rtf'],
  ['text/rtf', 'rtf'],
  ['text/plain', 'txt'],
  ['text/csv', 'csv'],
  ['application/xml', 'xml'],
  ['text/xml', 'xml'],
  ['application/json', 'json'],
  ['application/pkcs7-signature', 'p7s'],
  ['application/pkcs7-mime', 'p7m'],
  ['application/zip', 'zip'],
  ['application/x-zip-compressed', 'zip'],
  ['application/vnd.rar', 'rar'],
  ['application/x-rar-compressed', 'rar'],
  ['application/x-7z-compressed', '7z'],
  ['text/vcard', 'vcf'],
  ['text/x-vcard', 'vcf'],
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
  ['image/heic', 'heic'],
  ['image/heif', 'heif'],
  ['image/bmp', 'bmp'],
  ['image/tiff', 'tiff'],
  ['video/mp4', 'mp4'],
  ['video/quicktime', 'mov'],
  ['video/webm', 'webm'],
  ['video/3gpp', '3gp'],
  ['video/x-matroska', 'mkv'],
  ['audio/ogg', 'ogg'],
  ['audio/mpeg', 'mp3'],
  ['audio/mp4', 'm4a'],
  ['audio/wav', 'wav'],
  ['audio/x-wav', 'wav'],
  ['audio/aac', 'aac'],
  ['audio/amr', 'amr'],
  ['audio/webm', 'webm'],
  ['audio/flac', 'flac']
])
const blockedExts = new Set(['exe','bat','cmd','com','msi','scr','vbs','vbe','js','jse','wsf','wsh','ps1','hta','pif','cpl','reg','lnk','dll','sys','sh','apk'])
const formats = new Map([
  ['application/pdf', ['pdf', b => b.length >= 5 && b.subarray(0, 1024).includes('%PDF-')]],
  ['image/jpeg', ['jpg', b => b.length >= 4 && b.readUIntBE(0, 3) === 0xffd8ff]],
  ['image/jpg', ['jpg', b => b.length >= 4 && b.readUIntBE(0, 3) === 0xffd8ff]],
  ['image/png', ['png', b => b.length >= 8 && b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a']],
  ['image/webp', ['webp', b => b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP']],
  ['image/gif', ['gif', b => b.length >= 6 && /^GIF8[79]a/.test(b.toString('latin1', 0, 6))]],
  ['video/mp4', ['mp4', b => b.length >= 12 && b.toString('latin1', 4, 8) === 'ftyp']],
  ['video/quicktime', ['mov', b => b.length >= 12 && b.toString('latin1', 4, 8) === 'ftyp']],
  ['video/webm', ['webm', b => b.length >= 4 && b.readUInt32BE(0) === 0x1a45dfa3]],
  ['audio/ogg', ['ogg', b => b.length >= 4 && b.toString('latin1', 0, 4) === 'OggS']],
  ['audio/mpeg', ['mp3', b => b.length >= 3 && (b.toString('latin1', 0, 3) === 'ID3' || (b.readUInt16BE(0) & 0xffe0) === 0xffe0)]],
  ['audio/mp4', ['m4a', b => b.length >= 12 && b.toString('latin1', 4, 8) === 'ftyp']],
  ['audio/wav', ['wav', b => b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE']],
  ['audio/x-wav', ['wav', b => b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE']]
])

function declaredSize(raw) {
  if (raw === undefined || raw === null || raw === '') return 0
  const n = typeof raw === 'object' && typeof raw.toNumber === 'function' ? raw.toNumber() : Number(raw)
  return Number.isSafeInteger(n) && n > 0 ? n : -1
}

function safeExtension(mime, fileName, kind) {
  const known = mimeExtensions.get(mime)
  if (known) return known
  const raw = String(fileName || '').split(/[\\/]/).pop()
  const match = /\.([a-z0-9]{1,10})$/i.exec(raw)
  const ext = match ? match[1].toLowerCase() : ''
  if (ext && !blockedExts.has(ext)) return ext
  return { image:'jpg', audio:'ogg', video:'mp4', sticker:'webp', document:'bin' }[kind] || 'bin'
}

function defaultMime(kind) {
  return { image:'image/jpeg', audio:'audio/ogg', video:'video/mp4', sticker:'image/webp', document:'application/octet-stream' }[kind] || 'application/octet-stream'
}

async function attachment(lib, kind, item, signal) {
  const rawMime = typeof item?.mimetype === 'string' ? item.mimetype.split(';')[0].trim().toLowerCase() : ''
  const mime = rawMime || defaultMime(kind)
  const kindOk = kind === 'document' || (kind === 'sticker' && mime.startsWith('image/')) || mime.startsWith(kind + '/') || mime === 'application/octet-stream'
  const size = declaredSize(item?.fileLength)
  if (!kindOk || size < 0) return null
  const abort = AbortSignal.any([signal, AbortSignal.timeout(300000)])
  const stream = await lib.downloadContentFromMessage(item, kind, { options: { signal: abort } })
  const chunks = []
  let total = 0
  for await (const chunk of stream) {
    abort.throwIfAborted()
    total += chunk.length
    if (size > 0 && total > size) return null
    chunks.push(chunk)
  }
  if (!total || (size > 0 && total !== size)) return null
  const data = Buffer.concat(chunks)
  const format = formats.get(mime)
  if (format && !format[1](data)) return null
  if (item.fileSha256?.length && !createHash('sha256').update(data).digest().equals(Buffer.from(item.fileSha256))) return null
  const base = String(item.fileName || 'anexo').split(/[\\/]/).pop().replace(/\.[^.]*$/, '')
    .replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 80)
  const ext = safeExtension(mime, item.fileName, kind)
  return { name: (base || 'anexo') + '.' + ext, mime, data }
}

const pn = jid => /^([1-9]\d{6,14})(?::\d+)?@s\.whatsapp\.net$/.exec(jid)?.[1]
function ownPhone(sock, state) {
  const phones = new Set()
  for (const me of [sock.user, state.creds?.me]) {
    for (const jid of [me?.id, me?.phoneNumber]) {
      if (typeof jid === 'string' && pn(jid)) phones.add(pn(jid))
    }
  }
  return phones.size === 1 ? phones.values().next().value : ''
}

async function identify(sock, jid, alt) {
  if (typeof jid !== 'string') return
  if (pn(jid)) return pn(alt) && pn(alt) !== pn(jid) ? undefined : pn(jid)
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

function timestamp(value) {
  const n = Number(value)
  const at = n < 1e11 ? n * 1000 : n
  return Number.isSafeInteger(at) && at > 0 && at <= Date.now() + 86400000 ? at : 0
}

async function archiveKey(dir) {
  const file = path.join(dir,'archive-media.key')
  try { await fs.writeFile(file,randomBytes(32),{flag:'wx',mode:0o600}) }
  catch (err) { if (err.code !== 'EEXIST') throw err }
  const key = await fs.readFile(file)
  if (key.length !== 32) throw new Error('Chave de mídia inválida')
  return key
}

function context(row) {
  return Buffer.from(JSON.stringify([row.phone,row.external,row.direction,row.kind]))
}

function seal(key,row) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(context(row))
  const data = cipher.update(require('node:v8').serialize(row.reference))
  return Buffer.concat([iv,data,cipher.final(),cipher.getAuthTag()])
}

function unseal(key,row) {
  const data = row.reference
  const decipher = createDecipheriv('aes-256-gcm',key,data.subarray(0,12))
  decipher.setAAD(context(row))
  decipher.setAuthTag(data.subarray(-16))
  return require('node:v8').deserialize(Buffer.concat([decipher.update(data.subarray(12,-16)),decipher.final()]))
}

function mediaReference(kind, item, jid) {
  const rawMime = typeof item?.mimetype === 'string' ? item.mimetype.split(';')[0].trim().toLowerCase() : ''
  const mime = rawMime || defaultMime(kind)
  const size = declaredSize(item?.fileLength)
  const kindOk = kind === 'document' || (kind === 'sticker' && mime.startsWith('image/')) || mime.startsWith(kind+'/') || mime === 'application/octet-stream'
  if (!kindOk || size < 0 || item?.mediaKey?.length !== 32 ||
      !(item.directPath || item.url)) return
  const sha = item.fileSha256?.length === 32 ? Buffer.from(item.fileSha256) : undefined
  return { jid, item:{ mimetype:mime, ...(size > 0 && { fileLength:size }), fileName:item.fileName?.slice(0,255),
    mediaKey:Buffer.from(item.mediaKey), ...(sha && { fileSha256:sha }),
    directPath:item.directPath?.slice(0,4096), url:item.url?.slice(0,4096) } }
}

function cleanName(...values) {
  for (const value of values) {
    if (typeof value !== 'string') continue
    const name = value.replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,160)
    if (!name || /@(lid|s\.whatsapp\.net)$/i.test(name)) continue
    if (!/\p{L}/u.test(name.replace(/[xX]/g,'')) && /[\p{N}*xX\u2022]/u.test(name)) continue
    return name
  }
  return ''
}

function peerNames(source, key) {
  const peer = key?.fromMe ? {} : source
  const username = cleanName(key?.remoteJidUsername,peer.username)
  // History may synthesize contact.name from the username.
  const savedName = !key && cleanName(peer.savedName,peer.name)
  const profileName = cleanName(peer.profileName,peer.notify,peer.pushName,peer.verifiedName,peer.verifiedBizName,peer.displayName)
  return {
    name:savedName && savedName !== username ? savedName : profileName || username,
    ...(savedName && savedName !== username && {savedName}),
    ...(profileName && {profileName}),
    ...(username && {username})
  }
}

function historical(msg, phone) {
  const { key, message } = msg
  const at = timestamp(msg.messageTimestamp)
  if (!at || !message || msg.messageStubType || typeof key.id !== 'string' || !key.id || key.id.length > 512) return
  const body = message.ephemeralMessage?.message || message
  const content = body.documentWithCaptionMessage?.message || body
  if (content.protocolMessage) return
  const kind = ['image','audio','video','document','sticker'].find(k => content[k+'Message']) || 'text'
  let text = content.conversation || content.extendedTextMessage?.text
  if (kind !== 'text') {
    const item = content[kind+'Message']
    if (item.viewOnce) return
    const label = { image:'Imagem',audio:'Áudio',video:'Vídeo',document:'Documento',sticker:'Figurinha' }[kind]
    const name = String(item.fileName || '').split(/[\\/]/).pop().slice(0,160)
    text = ['[' + label + ' indisponível]', name, item.caption].filter(Boolean).join('\n')
  }
  if (typeof text === 'string' && text.trim()) {
    return { phone, ...peerNames(msg,key),
      reference:kind === 'text' ? undefined : mediaReference(kind,content[kind+'Message'],key.remoteJid),
      external:key.id, at, direction:key.fromMe ? 'out' : 'in', kind, text:text.slice(0,65536) }
  }
}

async function preview(sock, jid, signal, fetchPhoto) {
  const url = new URL(await sock.profilePictureUrl(jid,'preview',5000))
  signal.throwIfAborted()
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !/^(?:pps|mmg|media(?:-[a-z0-9-]+)?)\.whatsapp\.net$/.test(url.hostname)) return null
  const res = await fetchPhoto(url, { redirect:'error', signal, credentials:'omit' })
  const mime = res.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  const max = 512 * 1024
  if (!res.ok || res.redirected || !['image/jpeg','image/png','image/webp'].includes(mime) ||
      Number(res.headers.get('content-length')) > max) {
    await res.body?.cancel()
    return null
  }
  let size = 0
  const chunks = []
  for await (const chunk of res.body) {
    signal.throwIfAborted()
    size += chunk.length
    if (size > max) return null
    chunks.push(chunk)
  }
  const data = Buffer.concat(chunks)
  if (size < 16 || !formats.get(mime)[1](data)) return null
  if (mime === 'image/webp' && (data.readUInt32LE(4) !== size-8 || !/^VP8[ LX]$/.test(data.toString('ascii',12,16)))) return null
  if (mime === 'image/png' && data.toString('ascii',12,16) !== 'IHDR') return null
  return { data, mime }
}

const validQuoteId = id => typeof id === 'string' && id.length <= 512 && !!id.trim()
const quoteText = text => String(text || '').slice(0, 500)

function incomingQuote(content, user) {
  const context = content.extendedTextMessage?.contextInfo || content.imageMessage?.contextInfo ||
    content.audioMessage?.contextInfo || content.videoMessage?.contextInfo || content.documentMessage?.contextInfo
  if (!validQuoteId(context?.stanzaId)) return
  const { participant, quotedMessage } = context
  const body = quotedMessage?.ephemeralMessage?.message || quotedMessage || {}
  const message = body.documentWithCaptionMessage?.message || body
  let text = message.conversation || message.extendedTextMessage?.text
  if (!text) {
    const labels = { image:'Imagem', audio:'Áudio', video:'Vídeo', document:'Documento', sticker:'Figurinha' }
    for (const kind of Object.keys(labels)) {
      const item = message[kind + 'Message']
      if (item) {
        text = item.caption || item.fileName || '[' + labels[kind] + ']'
        break
      }
    }
  }
  const identity = jid => jid?.replace(/:\d+@/, '@')
  const fromMe = typeof participant === 'string' && !!participant &&
    [user?.id, user?.lid].some(jid => identity(jid) === identity(participant))
  return { external: context.stanzaId, text: quoteText(text), fromMe }
}

function sendWithQuote(sock, jid, payload, quoted) {
  if (!validQuoteId(quoted?.external)) return sock.sendMessage(jid, payload)
  return sock.sendMessage(jid, payload, { quoted: {
    key: { remoteJid: jid, id: quoted.external.trim(), fromMe: !!quoted.fromMe },
    message: { conversation: quoteText(quoted.text) }
  } })
}

function createChannel({ dir, onMessage, onStatus, onReceipt, onHistory, fetchPhoto = globalThis.fetch }, load = () => import('@whiskeysockets/baileys')) {
  if (!path.isAbsolute(dir) || path.resolve(dir) === path.parse(dir).root) throw new Error('Diretório de sessão inválido')
  let mediaKey, socket, controller, retry, attempt = 0, wanted = false, generation = 0
  let lifecycle = Promise.resolve(), cacheOwner = ''
  const offline = Object.freeze({ accountPhone:'', sessionId:'' })
  let identity = offline
  let wa = { status: 'offline', qr: null, error: null }
  const typing = new Map(), seen = new Set(), receipts = new Map()
  const history = typeof onHistory === 'function'
  const anchors = new Map(), recent = new Map(), photos = new Map()
  const jids = new Map(), ownSent = new Map(), sending = new Set(), pending = new Set()
  let syncing = false, syncedChats = 0, syncedMessages = 0, lastSyncAt = null
  function report() {
    onStatus({ ...wa, ...identity, typing: [...typing.keys()], syncing,
      ...(identity === offline ? { syncedChats:0, syncedMessages:0, lastSyncAt:null } :
        { syncedChats, syncedMessages, lastSyncAt }) })
  }
  function cacheJid(phone,jid) {
    jid = jid.replace(/:\d+@/,'@')
    if (pn(jid) && jids.get(phone)?.endsWith('@lid')) return
    if (jids.get(phone) !== jid) photos.delete(phone)
    jids.set(phone,jid)
    if (jids.size > 5000) jids.delete(jids.keys().next().value)
  }
  async function destination(sock,phone) {
    const ctx=identity, address=phone+'@s.whatsapp.net'
    if (!ctx || phone === ctx.accountPhone) throw new Error('Destino sem confirmação')
    let jid = jids.get(phone)
    if (!jid) {
      // After a restart the archive can be opened before any chat event arrives.
      // Only use a local mapping if it resolves back to this exact peer.
      const mapping=sock.signalRepository?.lidMapping
      const lid=await limited(mapping?.getLIDForPN?.(address,{useUSync:false}),5000)
      if (lid && (!/^\d+@lid$/.test(lid) || await identify(sock,lid) !== phone))
        throw new Error('Destino sem confirmação')
      jid=lid || address
    } else if (await identify(sock,jid,address) !== phone) throw new Error('Destino sem confirmação')
    if (socket !== sock || identity !== ctx || wa.status !== 'online') throw new Error('Destino sem confirmação')
    return jid
  }
  async function transmit(phone,payload,quoted,timeout) {
    const sock = socket
    const jid = await destination(sock,phone)
    if (socket !== sock) throw new Error()
    const pendingSend = {phone,early:[],...Promise.withResolvers()}
    sending.add(pendingSend)
    try {
      const result = await limited(sendWithQuote(sock,jid,payload,quoted),timeout)
      const key = result?.key
      if (!key?.id || key.fromMe === false || sock !== socket) throw new Error()
      if (key.remoteJid && key.remoteJid !== jid &&
          await identify(sock,key.remoteJid,key.remoteJidAlt) !== phone) throw new Error()
      if (sock !== socket) throw new Error()
      ownSent.set(key.id,{phone,jid})
      if (ownSent.size > 5000) ownSent.delete(ownSent.keys().next().value)
      for (const early of pendingSend.early) if (early.id === key.id) early.apply()
      remember({ phone, external:key.id, direction:'out', at:timestamp(result.messageTimestamp) || Date.now() })
      subscribe(sock,jid)
      return key.id
    } finally { sending.delete(pendingSend); pendingSend.resolve() }
  }
  let photoCount = 0
  function remember(row) {
    if (!history || !row.at || anchors.get(row.phone)?.at <= row.at) return
    anchors.set(row.phone,row)
    if (anchors.size > 5000) anchors.delete(anchors.keys().next().value)
  }
  async function profilePhoto(phone) {
    if (!socket || wa.status !== 'online' || typeof phone !== 'string' || !/^[1-9]\d{6,14}$/.test(phone)) return null
    const cached = photos.get(phone)
    if (cached?.until > Date.now()) return cached.value
    if (photoCount >= 4) return null
    photoCount++
    const connection = controller.signal
    const signal = AbortSignal.any([connection,AbortSignal.timeout(8000)])
    const entry = { until:Date.now()+10000 }
    photos.set(phone,entry)
    if (photos.size > 100) photos.delete(photos.keys().next().value)
    entry.value = limited(destination(socket,phone).then(jid => signal.aborted ? null : preview(socket,jid,signal,fetchPhoto)),8000).catch(() => null).then(result => {
      if (!connection.aborted) photoCount--
      entry.until = Date.now() + (result ? 120000 : 30000)
      return signal.aborted ? null : result
    })
    return entry.value
  }
  async function requestHistory(phone, oldest) {
    if (!history || !socket?.fetchMessageHistory || wa.status !== 'online') throw new Error('WhatsApp desconectado ou histórico indisponível.')
    const row = oldest || anchors.get(phone)
    if (typeof phone !== 'string' || !/^[1-9]\d{6,14}$/.test(phone) || row?.phone !== phone ||
        typeof row.external !== 'string' || !row.external || !['in','out'].includes(row.direction) ||
        !Number.isSafeInteger(row.at) || row.at <= 0) throw new Error('Este contato ainda não possui mensagem sincronizada para servir de referência.')
    const now = Date.now()
    for (const [number,time] of recent) if (now-time >= 60000) recent.delete(number)
    if (recent.size + pending.size >= 10 || recent.has(phone) || pending.has(phone))
      throw new Error('Aguarde um minuto antes de solicitar o histórico deste contato novamente.')
    const old = socket
    const jid = phone + '@s.whatsapp.net'
    const primary = jids.get(phone) || jid
    const fetch = remoteJid => limited(old.fetchMessageHistory(50,
      { remoteJid, id:row.external, fromMe:row.direction === 'out' }, row.at),15000)
    pending.add(phone)
    try {
      try { await fetch(primary) }
      catch {
        if (old !== socket) throw new Error()
        const alternate = primary.endsWith('@lid') ? jid :
          await limited(old.signalRepository?.lidMapping?.getLIDForPN?.(jid),15000)
        if (old !== socket || !alternate || (alternate !== jid && !/^\d+(?::\d+)?@lid$/.test(alternate)))
          throw new Error()
        await fetch(alternate)
        // A history fallback does not establish the destination for sends.
      }
      if (old !== socket) throw new Error()
      recent.set(phone,now)
      return true
    } catch { throw new Error('O WhatsApp não retornou o histórico agora. Tente novamente em instantes.') }
    finally { if (old === socket) pending.delete(phone) }
  }
  const schedule = fn => {
    const task = lifecycle.then(fn)
    lifecycle = task.catch(() => publish('offline', 'Erro ao atualizar sessão'))
    return task
  }
  function publish(status, error = null, qr = null) {
    if (status !== 'online') {
      for (const timer of typing.values()) clearTimeout(timer)
      typing.clear()
      syncing = false
      identity = offline
      mediaKey = null
      photoCount = 0
      photos.clear(); anchors.clear(); pending.clear(); sending.clear()
    }
    wa = { status, error, qr }
    report()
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
  function resetAccount(phone) {
    cacheOwner = phone
    seen.clear(); receipts.clear(); ownSent.clear(); recent.clear(); jids.clear()
    syncedChats = syncedMessages = 0
    lastSyncAt = null
  }
  async function erase() {
    resetAccount('')
    report()
    // A linked device can accumulate hundreds of thousands of files. Retire
    // the directory before allowing the next pairing to reuse its name.
    const retired=path.join(path.dirname(dir),'.notare-retired-'+randomUUID())
    const remove={recursive:true,force:true,maxRetries:3}
    try { await fs.rename(dir,retired) }
    catch(error) {
      if(error.code==='ENOENT')return
      // Never reuse credentials if Windows still has the directory locked.
      await fs.rm(dir,remove)
      return
    }
    void (async()=>{
      const entries=await fs.opendir(retired)
      let batch=[]
      for await(const entry of entries){
        if(!entry.isFile())continue
        batch.push(path.join(retired,entry.name))
        if(batch.length===64){
          await Promise.all(batch.map(file=>fs.unlink(file)))
          batch=[]
        }
      }
    })().catch(()=>{}).then(()=>fs.rm(retired,remove)).catch(()=>{
      console.error('Não foi possível concluir a limpeza da sessão desvinculada.')
    })
  }
  async function start() {
    if (!wanted || socket) return
    const token = ++generation
    publish('connecting')
    try {
      const lib = await load()
      await fs.mkdir(dir, { recursive: true, mode: 0o700 })
      const { state, saveCreds } = await lib.useMultiFileAuthState(dir)
      const returning = !!state.creds?.me?.id
      if (!wanted || token !== generation) return
      const rootKey = history && await archiveKey(dir)
      if (!wanted || token !== generation) return
      const sock = lib.default({ auth: state, logger, markOnlineOnConnect: false,
        ...(history && lib.Browsers?.windows && { browser:lib.Browsers.windows('Desktop') }),
        syncFullHistory: history, shouldSyncHistoryMessage: () => history,
        shouldIgnoreJid: jid => /@(g\.us|broadcast|newsletter)$/.test(jid) })
      socket = sock
      const current = () => socket === sock && generation === token
      let ctx, opened = false, inbox = Promise.resolve()
      const waiting = []
      const active = () => current() && !!ctx && identity === ctx
      const staleSafeWarn = () => { if (active()) warn() }
      function listen(event, handle) {
        sock.ev.on(event, data => {
          if (!current()) return
          if (active()) handle(data)
          else if (!ctx) {
            const owner = ownPhone(sock,state)
            waiting.push(() => { if (!owner || owner === ctx.accountPhone) handle(data) })
          }
        })
      }
      function authenticate() {
        const accountPhone = ownPhone(sock,state)
        if (ctx) {
          // A changed identity requires a fresh socket and fresh event queues.
          if (ctx.accountPhone !== accountPhone) {
            stop(false).then(() => { if (!wanted) publish('offline','Conta alterada. Conecte novamente.') }).catch(() => {})
          }
          return
        }
        if (!accountPhone) return publish('connecting','Aguardando identificação da conta.')
        if (cacheOwner !== accountPhone) resetAccount(accountPhone)
        ctx = identity = Object.freeze({ accountPhone, sessionId:randomUUID() })
        if (history) mediaKey = createHmac('sha256',rootKey).update(accountPhone).digest()
        attempt = 0
        publish('online')
        for (const run of waiting.splice(0)) if (active()) run()
        // A fresh pairing already requests all collections. On a resumed
        // connection ask only for pending address-book changes, once per socket.
        if (history && returning && typeof sock.resyncAppState === 'function') {
          Promise.resolve().then(()=>active() && sock.resyncAppState(['critical_unblock_low'],false))
            .catch(()=>{if(active())publish('online','Agenda pendente. O WhatsApp ainda não atualizou os contatos.')})
        }
      }
      controller = new AbortController()
      sock.ev.on('creds.update', () => {
        if (!current()) return
        if (opened) authenticate()
        if (current()) schedule(async () => {
          try { await saveCreds() }
          catch { if (current()) publish(wa.status, 'Falha ao salvar sessão', wa.qr) }
        })
      })
      sock.ev.on('connection.update', update => {
        if (!current()) return
        if (update.connection === 'close') {
          socket = null
          controller.abort()
          waiting.length = 0
          publish('connecting')
          schedule(() => token === generation && reconnect(update.lastDisconnect?.error?.output?.statusCode))
        } else if (update.connection === 'open') {
          opened = true
          authenticate()
        } else if (update.qr) {
          schedule(async () => {
            const qr = await QR.toDataURL(update.qr)
            if (current() && !opened && wa.status === 'connecting') publish('connecting', null, qr)
          })
        }
      })
      const startedAt = Math.floor(Date.now()/1000)*1000
      // Both maps belong to this authenticated socket only. Never infer a PN from LID digits.
      const aliases = new Map(), deferred = new Map()
      let deferredCount = 0
      const lidOf = jid => typeof jid === 'string' && /^\d+(?::\d+)?@lid$/.test(jid) && jid.replace(/:\d+@/,'@')
      function pair(a,b) {
        const lid = lidOf(a) || lidOf(b)
        const number = pn(a) || pn(b)
        if (!lid || !number || number === ctx.accountPhone) return
        const address = number+'@s.whatsapp.net'
        if (aliases.has(lid) && aliases.get(lid) !== address) {
          aliases.set(lid,null)
          return
        }
        aliases.set(lid,address)
        const backlog = deferred.get(lid)
        if (backlog) {
          deferred.delete(lid)
          for (const [handler,items] of backlog) {
            deferredCount -= items.length
            handler(items)
          }
        }
      }
      function defer(jid,alt,handler,item) {
        const lid = lidOf(jid)
        if (!lid || alt || aliases.has(lid) || deferredCount >= 5000) return
        if (!deferred.has(lid)) deferred.set(lid,new Map())
        const backlog = deferred.get(lid)
        if (!backlog.has(handler)) backlog.set(handler,[])
        backlog.get(handler).push(item)
        deferredCount++
      }
      listen('lid-mapping.update', ({lid,pn}) => pair(lid,pn))
      async function resolvePhone(jid, alt, conversation = true) {
        const ownLid = sock.user?.lid || state.creds?.me?.lid
        if (ownLid && jid?.replace(/:\d+@/,'@') === ownLid.replace(/:\d+@/,'@')) return
        const lid = lidOf(jid)
        const known = aliases.get(lid)
        if (known === null || (known && alt && pn(known) !== pn(alt))) return
        let phone = await identify(sock,jid,alt || known)
        // A mapping event can arrive while the repository lookup is in flight.
        if (lid && aliases.get(lid) !== known) {
          const latest = aliases.get(lid)
          if (!latest || (alt && pn(latest) !== pn(alt))) return
          phone = await identify(sock,jid,latest)
        }
        if (!active() || !phone || phone === ctx.accountPhone) return
        if (lid || lidOf(alt)) pair(lid || alt,phone+'@s.whatsapp.net')
        if (conversation) cacheJid(phone,jid)
        return phone
      }
      let imports = Promise.resolve()
      function finishSync() {
        const tail = imports
        tail.then(() => {
          if (!active() || !syncing) return
          if (tail !== imports) return finishSync()
          syncing = false
          lastSyncAt = Date.now()
          report()
        })
      }
      async function deliver(batch) {
        if (!active()) return false
        try { await onHistory(batch,ctx); return active() }
        catch { staleSafeWarn(); return false }
      }
      const enqueueOwn = messages => enqueue(messages,true)
      function enqueue(messages, ownOnly = false) {
        if (!history || !active() || !Array.isArray(messages)) return
        const ordered = [...messages].sort((a, b) => (timestamp(b?.messageTimestamp) || 0) - (timestamp(a?.messageTimestamp) || 0))
        imports = imports.then(async () => {
          const ids = new Set()
          for (let offset=0; offset<ordered.length && active(); offset+=250) {
            const batch = []
            for (const msg of ordered.slice(offset,offset+250)) {
              const key = msg?.key
              if (!active()) return
              if (!key || (ownOnly && !key.fromMe)) continue
              const phone = await resolvePhone(key.remoteJid,key.remoteJidAlt).catch(() => null)
              if (!active()) return
              if (!phone) {
                defer(key.remoteJid,key.remoteJidAlt,ownOnly ? enqueueOwn : enqueue,msg)
                continue
              }
              let row
              try { row = historical(msg,phone) } catch { staleSafeWarn(); continue }
              if (!row) continue
              const id = phone+':'+row.direction+':'+row.external
              if (ids.has(id)) continue
              if (row.reference) {
                row.reference = seal(mediaKey,row)
                row.download = data => active() ? downloadArchive(data) : null
              }
              ids.add(id)
              batch.push(row)
            }
            if (active() && batch.length) {
              const delivered = await deliver(batch)
              if (delivered) batch.forEach(remember)
              if (delivered && !ownOnly) {
                syncedMessages += batch.length
                report()
              }
            }
            if (offset+250 < ordered.length) await new Promise(resolve => setImmediate(resolve))
          }
        }).catch(() => { if (active()) warn() })
      }
      if (history) {
        const enqueueChats = chats => names(chats,true)
        function names(contacts, chats = false) {
          if (!active() || !Array.isArray(contacts)) return
          for (const c of contacts) {
            const jid = c?.id || c?.remoteJid
            if (lidOf(jid)) pair(jid,c.phoneNumber || c.pnJid)
            else if (pn(jid)) pair(jid,c.lid || c.lidJid)
          }
          imports = imports.then(async () => {
            const batch = []
            let scanned = 0
            for (const c of contacts) {
              // Yield even for skipped contacts so disconnects can cancel long imports.
              if (scanned && scanned % 250 === 0) await new Promise(resolve => setImmediate(resolve))
              scanned++
              if (!active()) return
              if (!c) continue
              const fields = peerNames(c)
              const phone = await resolvePhone(c.id || c.remoteJid,c.phoneNumber || c.pnJid,chats).catch(() => null)
              if (!active()) return
              if (!phone) {
                defer(c.id || c.remoteJid,c.phoneNumber || c.pnJid,chats ? enqueueChats : names,c)
                continue
              }
              if (chats) batch.push({phone,...fields,contact:true,chat:true,
                at:timestamp(c.conversationTimestamp) || timestamp(c.lastMessageRecvTimestamp)})
              else if (fields.name) batch.push({phone,...fields,contact:true})
              if (active() && batch.length === 250 && await deliver(batch.splice(0)) && chats) syncedChats += 250
            }
            if (active() && batch.length && await deliver(batch) && chats) syncedChats += batch.length
            if (active() && chats) report()
          }).catch(() => { if (active()) warn() })
        }
        listen('messaging-history.set', ({ messages, contacts, chats, lidPnMappings }) => {
          if (!active()) return
          syncing = true
          report()
          if (Array.isArray(lidPnMappings)) for (const m of lidPnMappings) pair(m?.lid,m?.pn)
          names(chats,true)
          // Baileys fabricates contact.name from displayName on history sync.
          const displays = new Map()
          if (Array.isArray(chats)) for (const c of chats) if (c?.displayName) displays.set(c.id,c)
          if (Array.isArray(contacts)) names(contacts.map(c => {
            const chat = displays.get(c?.id)
            return chat && c?.name === chat.displayName ? {...c,name:chat.name,displayName:chat.displayName} : c
          }))
          const combined = Array.isArray(messages) ? [...messages] : []
          for (const chat of Array.isArray(chats) ? chats : []) {
            if (!Array.isArray(chat?.messages)) continue
            for (const item of chat.messages) {
              const m = item?.key ? item : item?.message
              if (!m?.key || (m.key.remoteJid && m.key.remoteJid !== chat.id)) continue
              combined.push({...m,key:{...m.key,remoteJid:chat.id,remoteJidAlt:m.key.remoteJidAlt || chat.pnJid || chat.phoneNumber}})
            }
          }
          enqueue(combined)
          finishSync()
        })
        listen('chats.upsert', chats => names(chats,true))
        listen('chats.update', chats => names(chats,true))
        listen('contacts.upsert',names)
        listen('contacts.update',names)
      }
      listen('messages.upsert', ({ type, messages }) => {
        if (type === 'append') return enqueue(messages)
        if (!active() || type !== 'notify') return
        enqueue(messages,true)
        for (const msg of messages) {
          inbox = inbox.then(async () => {
            const { key, message } = msg
            if (!active() || !key?.id || !message || msg.messageStubType) return
            const phone = await resolvePhone(key.remoteJid,key.remoteJidAlt)
            // Replays from before this session belong only in the archive.
            const at = timestamp(msg.messageTimestamp) || Date.now()
            // Baileys can emit the local echo before sendMessage returns its ID.
            if (key.fromMe && sending.size) {
              await Promise.all([...sending].filter(s=>s.phone===phone).map(s=>s.promise))
              if (!active()) return
            }
            if (key.fromMe && (wa.status !== 'online' || at < startedAt || ownSent.has(key.id))) return
            const unique = phone + ':' + key.id
            if (!active() || !phone || seen.has(unique)) return
            const body = message.ephemeralMessage?.message || message
            const content = body.documentWithCaptionMessage?.message || body
            const kind = ['image','audio','video','document','sticker'].find(k => content[k + 'Message'])
            let media = null, text = content.conversation || content.extendedTextMessage?.text || ''
            if (kind) {
              const item = content[kind + 'Message']
              if (!item.viewOnce) {
                media = await attachment(lib, kind, item, controller.signal).catch(() => null)
                if (!media && active() && sock.updateMediaMessage && item.mediaKey?.length === 32 && (item.directPath || item.url)) {
                  try {
                    const updated = await limited(sock.updateMediaMessage({ key, message: { [kind + 'Message']: { ...item } } }), 15000)
                    const fresh = (updated?.message || {})[kind + 'Message']
                    if (active() && fresh) {
                      media = await attachment(lib, kind, { ...item, url: fresh.url || item.url, directPath: fresh.directPath || item.directPath }, controller.signal).catch(() => null)
                    }
                  } catch {}
                }
                if (!media && history) enqueue([msg])
              }
              const nameHint = String(item.fileName || '').split(/[\\/]/).pop().slice(0, 120)
              text = [item.caption, !media && (nameHint ? `[Anexo indisponível: ${nameHint}]` : '[Anexo indisponível]')].filter(Boolean).join('\n')
            }
            if (!active() || (!media && !text.trim())) return
            remember({ phone, external:key.id, direction:key.fromMe ? 'out' : 'in', at })
            const quoted = incomingQuote(content, sock.user)
            await onMessage({ id: key.id, phone, ...peerNames(msg,key), text,
              ...(key.fromMe && { fromMe:true, fromPhone:true }),
              at, media, ...(quoted && { quoted }) },ctx)
            if (!active()) return
            seen.add(unique)
            if (seen.size > 10000) seen.delete(seen.values().next().value)
            if (active()) subscribe(sock, jids.get(phone))
          }).catch(staleSafeWarn)
        }
      })
      sock.ev.on('presence.update', ({ id, presences }) => {
        if (!active() || wa.status !== 'online') return
        identify(sock, id).then(phone => {
          if (!active() || !phone || phone === ctx.accountPhone || !presences[id]) return
          clearTimeout(typing.get(phone))
          typing.delete(phone)
          if (['composing','recording'].includes(presences[id].lastKnownPresence)) {
            typing.set(phone, setTimeout(() => {
              typing.delete(phone)
              publish(wa.status, wa.error, wa.qr)
            }, 10000))
          }
          publish(wa.status, wa.error, wa.qr)
        }).catch(staleSafeWarn)
      })
      // Direct receipts arrive on messages.update. An ID alone is not proof of delivery.
      let receiptQueue = Promise.resolve()
      listen('messages.update', updates => {
        for (const { key, update } of updates) {
          const status = ['failed', null, 'sent', 'delivered', 'read', 'read'][update?.status]
          if (!key?.fromMe || !key.id || !status) continue
          const apply = () => {
            receiptQueue = receiptQueue.then(async () => {
              const target = ownSent.get(key.id)
              if (!active() || !target) return
              const alt = key.remoteJid === target.jid ? target.phone+'@s.whatsapp.net' : undefined
              if (pn(key.remoteJidAlt) && pn(key.remoteJidAlt) !== target.phone) return
              const phone = await identify(sock,key.remoteJid,key.remoteJidAlt || alt)
              if (!active() || phone !== target.phone) return
              const previous = receipts.get(key.id)
              if (previous >= update.status && (update.status !== 0 || previous >= 3 || previous === 0)) return
              receipts.set(key.id, update.status)
              if (receipts.size > 10000) receipts.delete(receipts.keys().next().value)
              await onReceipt({ id:key.id,status,phone },ctx)
            }).catch(staleSafeWarn)
          }
          if (ownSent.has(key.id)) apply()
          else for (const send of sending) if (send.early.length < 100) send.early.push({id:key.id,apply})
        }
      })

    } catch {
      if (wanted && token === generation) reconnect()
    }
  }

  async function change(phone, external, text) {
    const sock = socket
    if (!sock || wa.status !== 'online') throw new Error('WhatsApp desconectado')
    if (typeof phone !== 'string' || !/^[1-9]\d{6,14}$/.test(phone) ||
        typeof external !== 'string' || !external.trim() || external.length > 512 ||
        (text !== null && (typeof text !== 'string' || !text.trim()))) throw new Error('Mensagem inválida')
    const remoteJid = await destination(sock,phone)
    if (socket !== sock) throw new Error()
    const key = { remoteJid, id:external, fromMe:true }
    const payload = text === null ? { delete:key } : { text, edit:key, linkPreview:null }
    const sent = await limited(sock.sendMessage(remoteJid,payload),30000)
    if (!sent?.key?.id || sock !== socket) throw new Error('Envio incerto')
  }

  async function downloadArchive(row, retry = false) {
    const {phone,external,direction,kind} = row
    const sock = socket
    if (!sock || wa.status !== 'online') return null
    const signal = controller.signal
    let decoded
    try { decoded = unseal(mediaKey,row) } catch { return null }
    const { item, jid } = decoded
    if (await identify(sock,jid,phone+'@s.whatsapp.net') !== phone || signal.aborted) return null
    try { return await attachment(await load(),kind,item,signal) }
    catch (err) {
      if (!retry || signal.aborted || !sock.updateMediaMessage) return null
      const key = { remoteJid:jid, id:external, fromMe:direction==='out' }
      const message = { [kind+'Message']:{...item} }
      const updated = await limited(sock.updateMediaMessage({ key,message }),15000)
      const fresh = (updated?.message || message)[kind+'Message']
      if (signal.aborted || !fresh) return null
      return attachment(await load(),kind,{...item,url:fresh.url,directPath:fresh.directPath},signal)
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
    profilePhoto, requestHistory, downloadArchive,
    async editMessage(phone,external,text) {
      if (typeof text !== 'string') throw new Error('Texto inválido')
      return change(phone,external,text)
    },
    deleteMessage: (phone,external) => change(phone,external,null),
    connect() {
      if (wanted) return lifecycle
      wanted = true
      attempt = 0
      return schedule(start)
    },
    disconnect: () => stop(true),
    close: () => stop(false),
    async send(phone, text, opts) {
      if (!socket || wa.status !== 'online') throw new Error('WhatsApp desconectado')
      if (typeof phone !== 'string' || !/^[1-9]\d{6,14}$/.test(phone) || !text?.trim()) throw new Error('Destino ou texto inválido')
      try {
        return await transmit(phone,{ text, linkPreview: null },opts?.quoted,30000)
      } catch { throw new Error('Envio incerto. Confira no celular antes de repetir.') }
    },
    async sendMedia(phone, { data, mime, name, caption = '', ptt = false, quoted = null } = {}) {
      if (!socket || wa.status !== 'online') throw new Error('WhatsApp desconectado')
      if (typeof phone !== 'string' || !/^[1-9]\d{6,14}$/.test(phone) || !Buffer.isBuffer(data) || !data.length)
        throw new Error('Anexo inválido')
      const rawMime = String(mime || 'application/octet-stream').trim().toLowerCase()
      const baseMime = rawMime.split(';')[0].trim()
      const cleanName = String(name || 'arquivo').replace(/[\\/\r\n\x00-\x1f]/g, '_').slice(0, 200) || 'arquivo'
      const cap = String(caption || '').trim()
      let payload
      if (/^image\/(jpeg|png|webp|gif)$/.test(baseMime)) {
        payload = { image: data, mimetype: baseMime, ...(cap ? { caption: cap } : {}) }
      } else if (baseMime.startsWith('audio/')) {
        const audioMime = rawMime.includes('opus') || baseMime === 'audio/ogg' ? 'audio/ogg; codecs=opus' : baseMime
        payload = { audio: data, mimetype: audioMime, ptt: !!ptt }
      } else if (/^video\/(mp4|webm)$/.test(baseMime)) {
        payload = { video: data, mimetype: baseMime, ...(cap ? { caption: cap } : {}) }
      } else {
        payload = { document: data, mimetype: baseMime || 'application/octet-stream', fileName: cleanName, ...(cap ? { caption: cap } : {}) }
      }
      try {
        return await transmit(phone,payload,quoted,300000)
      } catch { throw new Error('Falha ao enviar anexo. Confira no celular antes de repetir.') }
    }
  }
}

module.exports = { createChannel }
