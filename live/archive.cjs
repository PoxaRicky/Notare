'use strict'
const { randomUUID } = require('node:crypto')

function createArchive(db,onChange=()=>{}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wa_archive(
      id TEXT PRIMARY KEY, phone TEXT NOT NULL, external TEXT NOT NULL,
      at INTEGER NOT NULL, direction TEXT NOT NULL, text TEXT NOT NULL, kind TEXT NOT NULL,
      UNIQUE(phone,direction,external));
    CREATE INDEX IF NOT EXISTS wa_archive_page ON wa_archive(phone,at,id);
  `)
  const insert = db.prepare(`INSERT INTO wa_archive(id,phone,external,at,direction,text,kind)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(phone,direction,external) DO NOTHING`)
  const first = db.prepare('SELECT phone,external,at,direction FROM wa_archive WHERE phone=? ORDER BY at,id LIMIT 1')
  const live = db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name IN ('chats','messages')").get().n === 2
    ? db.prepare(`SELECT c.phone,m.external,m.at,m.direction FROM messages m JOIN chats c ON c.id=m.chatId
        WHERE c.phone=? AND m.external<>'' AND m.direction IN ('in','out') AND m.at>0 ORDER BY m.at LIMIT 1`)
    : null
  // A live send can acquire its external ID after the socket echo was archived.
  const excludeLive = live ? `AND NOT EXISTS (
    SELECT 1 FROM messages m JOIN chats c ON c.id=m.chatId
    WHERE c.phone=a.phone AND m.external=a.external AND m.direction=a.direction)` : ''

  db.exec(`
    CREATE TABLE IF NOT EXISTS wa_names(phone TEXT PRIMARY KEY,name TEXT,priority INTEGER);
    CREATE TABLE IF NOT EXISTS wa_files(id TEXT PRIMARY KEY,ref BLOB,data BLOB,mime TEXT,name TEXT);
  `)
  const has = (table,col) => db.prepare('PRAGMA table_info('+table+')').all().some(c=>c.name===col)
  const survey = has('survey_inputs','external')
    ? "AND NOT EXISTS(SELECT 1 FROM survey_inputs s WHERE s.external=src.external)" : ''
  const combined = live && has('messages','text') && has('messages','id')
  const union = combined ? `UNION ALL SELECT m.id,c.phone,m.external,m.at,m.direction,m.text,'text',1,
      ${has('messages','media')?'m.media':'NULL'}
      FROM messages m JOIN chats c ON c.id=m.chatId
      WHERE m.direction IN ('in','out') AND m.external<>''
      ${has('messages','deletedAt')?'AND NOT coalesce(m.deletedAt,0)':''}` : ''
  const source = `(SELECT * FROM (
    SELECT a.id,a.phone,a.external,a.at,a.direction,a.text,a.kind,0 AS current,NULL AS attachment
    FROM wa_archive a WHERE 1 ${excludeLive} ${union}
    ) src WHERE 1 ${survey})`
  const findRow = db.prepare('SELECT id FROM wa_archive WHERE phone=? AND direction=? AND external=?')
  const saveName = db.prepare(`INSERT INTO wa_names VALUES(?,?,?)
    ON CONFLICT(phone) DO UPDATE SET name=excluded.name,priority=excluded.priority
    WHERE excluded.priority>=wa_names.priority`)
  const saveRef = db.prepare(`INSERT INTO wa_files(id,ref) VALUES(?,?)
    ON CONFLICT(id) DO UPDATE SET ref=excluded.ref WHERE data IS NULL`)
  const saveData = db.prepare('UPDATE wa_files SET data=?,mime=?,name=?,ref=NULL WHERE id=? AND data IS NULL')
  const lookup = db.prepare(`SELECT a.phone,a.external,a.direction,a.kind,f.ref,f.data IS NOT NULL AS saved
    FROM ${source} a JOIN wa_files f ON f.id=a.id WHERE a.phone=? AND a.id=? AND a.current=0`)
  const file = db.prepare(`SELECT a.phone,f.data,f.mime,f.name FROM ${source} a
    JOIN wa_files f ON f.id=a.id WHERE a.id=? AND a.current=0 AND f.data IS NOT NULL`)
  function media(id) {
    const result = file.get(id)
    return result ? {...result,data:Buffer.from(result.data)} : null
  }

  // Keep the queue lightweight. Only active jobs load private references.
  const pending = new Map(), queue = []
  let active = 0
  async function download(phone,id,loader) {
    const row = lookup.get(phone,id)
    if (!row || row.saved) return !!row?.saved
    const {ref,...meta} = row
    const result = await loader({...meta,reference:Buffer.from(ref)})
    if (!result || !Buffer.isBuffer(result.data) || !result.data.length || result.data.length>10485760) return false
    return !!saveData.run(result.data,result.mime,result.name,id).changes
  }
  function pump() {
    while (active<3 && queue.length) {
      const {phone,id,loader,resolve,key} = queue.shift()
      active++
      download(phone,id,loader).catch(()=>false).then(saved=>{
        active--
        pending.delete(key)
        resolve(saved)
        pump()
      })
    }
  }
  function schedule(phone,id,loader,manual=false,at=0) {
    const key = phone+':'+id
    if (pending.has(key)) return pending.get(key)
    const ts = Number(at)||0
    if (!manual && queue.length >= 1000) {
      let oldestIdx = -1
      for (let i = queue.length - 1; i >= 0; i--) {
        if (!queue[i].manual) { oldestIdx = i; break }
      }
      if (oldestIdx === -1 || queue[oldestIdx].at >= ts) return Promise.resolve(false)
      const [evicted] = queue.splice(oldestIdx, 1)
      pending.delete(evicted.key)
      evicted.resolve(false)
    } else if (manual && queue.length >= 1010) {
      return Promise.resolve(false)
    }
    const promise = new Promise(resolve=>{
      const job = {phone,id,loader,resolve,key,manual,at:ts}
      if (manual) queue.unshift(job)
      else {
        const idx = queue.findIndex(item => !item.manual && item.at < job.at)
        if (idx === -1) queue.push(job)
        else queue.splice(idx, 0, job)
      }
    })
    pending.set(key,promise)
    pump()
    return promise
  }
  async function recover(phone,id,channel) {
    const previous = pending.get(phone+':'+id)
    if (previous && await previous) return true
    return schedule(phone,id,row=>channel.downloadArchive(row,true),true)
  }

  function ingest(batch) {
    if (!Array.isArray(batch) || batch.length > 250) throw new RangeError('Lote de histórico inválido')
    let count = 0, named = false
    const jobs = []
    db.exec('SAVEPOINT wa_import')
    try {
      for (const row of batch) {
        const { phone, external = row?.id, at, direction, text, kind = 'text' } = row || {}
        if (typeof row?.name==='string' && row.name.trim() && typeof phone==='string' && /^[1-9]\d{6,14}$/.test(phone))
          named = !!saveName.run(phone,row.name.trim().slice(0,160),row.contact?2:1).changes || named
        if (typeof phone !== 'string' || !/^[1-9]\d{6,14}$/.test(phone) ||
            typeof external !== 'string' || !external.trim() || external.length > 512 ||
            !Number.isSafeInteger(at) || at <= 0 || !['in','out'].includes(direction) ||
            typeof text !== 'string' || !text.trim() ||
            !['text','document','image','audio','video','sticker'].includes(kind)) continue
        count += insert.run(randomUUID(),phone,external,at,direction,text.slice(0,65536),kind).changes
        if (Buffer.isBuffer(row.reference) && kind!=='text') {
          const {id} = findRow.get(phone,direction,external)
          if (saveRef.run(id,row.reference).changes && row.download)
            jobs.push([phone,id,row.download,false,at])
        }
      }
      db.exec('RELEASE wa_import')
      jobs.sort((a,b)=>b[4]-a[4])
      for (const job of jobs) schedule(...job).then(saved=>{if(saved)onChange()})
      if(count||named)onChange()
      return count
    } catch (err) {
      db.exec('ROLLBACK TO wa_import; RELEASE wa_import')
      throw err
    }
  }
  const fold = value => String(value || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  const foldSql = db.function ? 'wa_fold' : 'lower'
  if (db.function) db.function('wa_fold',{deterministic:true},fold)
  const searchTerm = q => db.function ? fold(q.trim()) : q.trim().replace(/[A-Z]/g,c=>c.toLowerCase())
  const rows = db.prepare(`SELECT a.id,external,at,direction,text,kind,attachment,
      f.mime,f.name,length(f.data) AS size,f.ref IS NOT NULL AS retry
    FROM ${source} a LEFT JOIN wa_files f ON a.id=f.id AND a.current=0
    WHERE phone=? AND (at,a.id)<(?,?) AND (current=0 OR ?<>'')
      AND (?='' OR instr(${foldSql}(text),?)) ORDER BY at DESC,a.id DESC LIMIT ?`)
  const position = db.prepare(`SELECT at FROM ${source} WHERE phone=? AND id=?`)
  function page(phone, before, limit=50, q='') {
    const size = Math.min(100, Math.max(1, Math.floor(Number(limit)) || 50))
    const at = before ? (typeof before==='string' && before.length<=128 && position.get(phone,before)?.at)
      : Number.MAX_SAFE_INTEGER
    if (!at) throw new RangeError('Cursor inválido')
    const term = searchTerm(q)
    const messages = rows.all(phone,at,before || '~',term,term,term,size+1).map(row=>{
      const {mime,name,size,retry,attachment,...m} = row
      let media = null
      if (size) {
        media = {id:m.id,mime,name,size,url:'/api/archive-media/'+m.id}
        m.text = m.text.replace(/^\[.*? indisponível\]\s*/, '')
      } else if (attachment) {
        const item = JSON.parse(attachment)
        if (item?.id) media = {id:item.id,name:item.name,mime:item.mime,size:item.size,url:'/api/media/'+item.id}
      }
      return {...m,media,recoverable:!!retry}
    })
    const more = messages.length>size
    if (more) messages.pop()
    return { messages, nextBefore: more ? messages.at(-1).id : null }
  }
  const chats = live && has('chats','sector') && has('chats','name')
    ? 'chats' : '(SELECT NULL phone,NULL name,NULL sector,NULL id)'
  const privacy = has('chats','transferPending') ? `AND (? IS NULL OR c.status<>'open' OR
      ((c.ownerId IS NULL OR c.ownerId=?) AND (NOT c.transferPending OR c.pendingOwnerId IS NULL OR c.pendingOwnerId=?)))` : ''
  const index = db.prepare(`WITH ranked AS (
      SELECT a.phone,a.at,a.text,a.id,c.id chatId,coalesce(nullif(c.name,c.phone),n.name,a.phone) name,
        row_number() OVER(PARTITION BY a.phone ORDER BY a.at DESC,a.id DESC) rn,
        max(CASE WHEN ?<>'' THEN instr(${foldSql}(a.text),?) ELSE 0 END) OVER(PARTITION BY a.phone) hits
      FROM ${source} a LEFT JOIN ${chats} c ON c.phone=a.phone LEFT JOIN wa_names n ON n.phone=a.phone
      WHERE (? IS NULL OR c.sector IN (SELECT value FROM json_each(?))) ${privacy})
    SELECT phone,name,chatId,at lastAt,substr(text,1,160) preview,id FROM ranked
    WHERE rn=1 AND (?='' OR hits OR instr(${foldSql}(name),?) OR instr(phone,?))
    ORDER BY lastAt DESC,phone LIMIT ? OFFSET ?`)
  const available = db.prepare('SELECT name FROM wa_files WHERE id=? AND data IS NOT NULL')
  function list(q='',offset=0,limit=50,sector=null,viewer=null) {
    const term = searchTerm(q), digits = q.replace(/\D/g,''), size=Math.min(50,Math.max(1,Number(limit)||50))
    const phoneTerm = digits.length >= 4 && /^[+()\d.\s-]+$/.test(q.trim()) ? digits : term
    const rows = index.all(term,term,sector===null?null:1,JSON.stringify(Array.isArray(sector)?sector:[sector]),...(privacy?[viewer,viewer,viewer]:[]),term,term,phoneTerm,size+1,offset)
    const contacts = rows.slice(0,size).map(({id,...c})=>{
      if (available.get(id)) c.preview=c.preview.replace(/^\[.*? indisponível\]\s*/, '') || 'Anexo'
      return c
    })
    return {contacts,more:rows.length>size}
  }

  function oldest(phone) {
    const a = first.get(phone), b = live?.get(phone)
    return (a && (!b || a.at <= b.at) ? a : b) || null
  }
  return { ingest, page, oldest, list, media, recover }
}

module.exports = { createArchive }
