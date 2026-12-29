'use strict'
const { randomUUID } = require('node:crypto')

function createArchive(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wa_archive(
      id TEXT PRIMARY KEY, phone TEXT NOT NULL, external TEXT NOT NULL,
      at INTEGER NOT NULL, direction TEXT NOT NULL, text TEXT NOT NULL, kind TEXT NOT NULL,
      UNIQUE(phone,direction,external));
    CREATE INDEX IF NOT EXISTS wa_archive_page ON wa_archive(phone,at,id);
  `)
  const insert = db.prepare(`INSERT INTO wa_archive(id,phone,external,at,direction,text,kind)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(phone,direction,external) DO NOTHING`)
  const cursor = db.prepare('SELECT at FROM wa_archive WHERE phone=? AND id=?')
  const first = db.prepare('SELECT phone,external,at,direction FROM wa_archive WHERE phone=? ORDER BY at,id LIMIT 1')
  const live = db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name IN ('chats','messages')").get().n === 2
    ? db.prepare(`SELECT c.phone,m.external,m.at,m.direction FROM messages m JOIN chats c ON c.id=m.chatId
        WHERE c.phone=? AND m.external<>'' AND m.direction IN ('in','out') AND m.at>0 ORDER BY m.at LIMIT 1`)
    : null
  // A live send can acquire its external ID after the socket echo was archived.
  const excludeLive = live ? `AND NOT EXISTS (
    SELECT 1 FROM messages m JOIN chats c ON c.id=m.chatId
    WHERE c.phone=a.phone AND m.external=a.external AND m.direction=a.direction)` : ''
  const rows = db.prepare(`SELECT id,external,at,direction,text,kind FROM wa_archive a
    WHERE phone=? AND (at,id)<(?,?) ${excludeLive} ORDER BY at DESC,id DESC LIMIT ?`)
  function ingest(batch) {
    if (!Array.isArray(batch) || batch.length > 250) throw new RangeError('Lote de histórico inválido')
    let count = 0
    db.exec('SAVEPOINT wa_import')
    try {
      for (const row of batch) {
        const { phone, external = row?.id, at, direction, text, kind = 'text' } = row || {}
        if (typeof phone !== 'string' || !/^[1-9]\d{6,14}$/.test(phone) ||
            typeof external !== 'string' || !external.trim() || external.length > 512 ||
            !Number.isSafeInteger(at) || at <= 0 || !['in','out'].includes(direction) ||
            typeof text !== 'string' || !text.trim() ||
            !['text','document','image','audio','video','sticker'].includes(kind)) continue
        count += insert.run(randomUUID(),phone,external,at,direction,text.slice(0,65536),kind).changes
      }
      db.exec('RELEASE wa_import')
      return count
    } catch (err) {
      db.exec('ROLLBACK TO wa_import; RELEASE wa_import')
      throw err
    }
  }
  function page(phone, before, limit = 50) {
    const size = Math.min(100, Math.max(1, Math.floor(Number(limit)) || 50))
    const at = before ? (typeof before === 'string' && before.length === 36 && cursor.get(phone,before)?.at)
      : Number.MAX_SAFE_INTEGER
    if (!at) throw new RangeError('Cursor inválido')
    const messages = rows.all(phone,at,before || '~',size + 1)
    const more = messages.length > size
    if (more) messages.pop()
    return { messages, nextBefore: more ? messages.at(-1).id : null }
  }
  function oldest(phone) {
    const a = first.get(phone), b = live?.get(phone)
    return (a && (!b || a.at <= b.at) ? a : b) || null
  }
  return { ingest, page, oldest }
}

module.exports = { createArchive }
