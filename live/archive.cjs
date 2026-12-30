'use strict'
const { randomUUID } = require('node:crypto')

function standalone(db,has,foldSql) {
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
  const rows = db.prepare(`SELECT a.id,external,at,direction,text,kind,attachment,
      f.mime,f.name,length(f.data) AS size,f.ref IS NOT NULL AS retry
    FROM ${source} a LEFT JOIN wa_files f ON a.id=f.id AND a.current=0
    WHERE phone=? AND (at,a.id)<(?,?) AND (current=0 OR ?<>'')
      AND (?='' OR instr(${foldSql}(text),?)) ORDER BY at DESC,a.id DESC LIMIT ?`)
  const position = db.prepare(`SELECT at FROM ${source} WHERE phone=? AND id=?`)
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
  function oldest(phone) {
    const a = first.get(phone), b = live?.get(phone)
    return (a && (!b || a.at <= b.at) ? a : b) || null
  }
  const name = db.prepare('SELECT name FROM wa_names WHERE phone=?')
  const pendingRows = db.prepare(`SELECT a.phone,a.id,a.at FROM wa_archive a
    JOIN wa_files f ON f.id=a.id WHERE f.data IS NULL AND f.ref IS NOT NULL
    ORDER BY a.at DESC,a.id DESC LIMIT ?`)
  const findByExternal = db.prepare(`SELECT a.id,f.mime,f.name,length(f.data) AS size
    FROM wa_archive a JOIN wa_files f ON f.id=a.id
    WHERE a.phone=? AND a.direction=? AND a.external=? AND f.data IS NOT NULL`)
  return {insert,findRow,saveName,saveRef,saveData,lookup,file,rows,position,index,available,oldest,name,privacy,pendingRows,findByExternal}
}

// Unattributed tables stay untouched. Never infer ownership from a contact or external ID.
function cleanName(value) {
  const text = typeof value==='string' ? value.trim().slice(0,160) : ''
  return text && !/^[+() .\d-]*[\u00b7\u2022*\u25cfXx]{2,}[+() .\d-]*$/.test(text) ? text : null
}

function partitioned(db,has,foldSql) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wa_history(
      account TEXT NOT NULL, id TEXT NOT NULL, phone TEXT NOT NULL, external TEXT NOT NULL,
      at INTEGER NOT NULL, direction TEXT NOT NULL, text TEXT NOT NULL, kind TEXT NOT NULL,
      PRIMARY KEY(account,id), UNIQUE(account,phone,direction,external));
    CREATE INDEX IF NOT EXISTS wa_history_page ON wa_history(account,phone,at,id);
    CREATE INDEX IF NOT EXISTS wa_history_recent ON wa_history(account,at DESC,id DESC);
    CREATE TABLE IF NOT EXISTS wa_contacts(
      account TEXT NOT NULL, phone TEXT NOT NULL, name TEXT, priority INTEGER,
      PRIMARY KEY(account,phone));
    CREATE TABLE IF NOT EXISTS wa_attachments(
      account TEXT NOT NULL, id TEXT NOT NULL, ref BLOB, data BLOB, mime TEXT, name TEXT,
      PRIMARY KEY(account,id));
    CREATE TABLE IF NOT EXISTS wa_latest(
      account TEXT NOT NULL, phone TEXT NOT NULL, at INTEGER NOT NULL, id TEXT NOT NULL,
      PRIMARY KEY(account,phone));
    CREATE INDEX IF NOT EXISTS wa_latest_page ON wa_latest(account,at DESC,phone);
    CREATE TRIGGER IF NOT EXISTS wa_history_latest AFTER INSERT ON wa_history BEGIN
      INSERT INTO wa_latest VALUES(new.account,new.phone,new.at,new.id)
      ON CONFLICT(account,phone) DO UPDATE SET at=new.at,id=new.id
      WHERE (new.at,new.id)>(wa_latest.at,wa_latest.id);
    END;
    -- An empty id marks a synced chat without history. Even older backfill
    -- must replace it on databases already using the original latest trigger.
    CREATE TRIGGER IF NOT EXISTS wa_history_first_message AFTER INSERT ON wa_history
    WHEN EXISTS(SELECT 1 FROM wa_latest WHERE account=new.account AND phone=new.phone AND id='')
    BEGIN
      UPDATE wa_latest SET at=new.at,id=new.id WHERE account=new.account AND phone=new.phone;
    END;
  `)
  const saveChat = db.prepare(`INSERT INTO wa_latest VALUES(?,?,?,'')
    ON CONFLICT(account,phone) DO UPDATE SET at=excluded.at
    WHERE wa_latest.id='' AND excluded.at>wa_latest.at`)
  const exists = db.prepare('SELECT 1 FROM wa_latest WHERE account=? AND phone=?')
  const insert = db.prepare(`INSERT INTO wa_history VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(account,phone,direction,external) DO NOTHING`)
  const findRow = db.prepare('SELECT id FROM wa_history WHERE account=? AND phone=? AND direction=? AND external=?')
  // Older names have no reliable provenance. Keep them only as display fallbacks.
  for (const field of ['savedName','profileName','username'])
    if (!has('wa_contacts',field)) db.exec(`ALTER TABLE wa_contacts ADD COLUMN ${field} TEXT`)
  const name = db.prepare('SELECT name,priority,savedName,profileName,username FROM wa_contacts WHERE account=? AND phone=?')
  const saveName = db.prepare(`INSERT INTO wa_contacts(account,phone,name,priority,savedName,profileName,username)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(account,phone) DO UPDATE SET
    name=excluded.name,priority=excluded.priority,savedName=excluded.savedName,
    profileName=excluded.profileName,username=excluded.username`)
  function updateIdentity(owner,row) {
    const {phone} = row
    const saved = cleanName(row.savedName), profile = cleanName(row.profileName) || cleanName(row.pushName)
    const username = cleanName(row.username), fallback = cleanName(row.name)
    if (!saved && !profile && !username && !fallback && !row.contact) return false
    const old = name.get(owner,phone)
    const savedName = saved || old?.savedName || null
    const profileName = profile || old?.profileName || null
    const handle = username || old?.username || null
    const priority = fallback && row.contact ? 2 : old?.priority || 1
    const display = savedName || profileName || (old?.priority===2 && !row.contact && cleanName(old.name))
      || fallback || cleanName(old?.name) || null
    if (old && old.name===display && old.priority===priority && old.savedName===savedName &&
        old.profileName===profileName && old.username===handle) return false
    saveName.run(owner,phone,display,priority,savedName,profileName,handle)
    return true
  }
  const boundary = db.prepare(`SELECT id FROM wa_history WHERE account=? AND phone=? AND (at,id)>(?,?)
    ORDER BY at,id LIMIT 1 OFFSET 24`)
  const saveRef = db.prepare(`INSERT INTO wa_attachments(account,id,ref) VALUES(?,?,?)
    ON CONFLICT(account,id) DO UPDATE SET ref=excluded.ref WHERE data IS NULL`)
  const saveData = db.prepare('UPDATE wa_attachments SET data=?,mime=?,name=?,ref=NULL WHERE account=? AND id=? AND data IS NULL')
  const join = 'JOIN wa_attachments f ON f.account=a.account AND f.id=a.id'
  const lookup = db.prepare(`SELECT a.phone,a.external,a.direction,a.kind,f.ref,f.data IS NOT NULL AS saved
    FROM wa_history a ${join} WHERE a.account=? AND a.phone=? AND a.id=?`)
  const file = db.prepare(`SELECT a.phone,f.data,f.mime,f.name FROM wa_history a ${join}
    WHERE a.account=? AND a.id=? AND f.data IS NOT NULL`)
  const available = db.prepare('SELECT name FROM wa_attachments WHERE account=? AND id=? AND data IS NOT NULL')
  const position = db.prepare('SELECT at FROM wa_history WHERE account=? AND phone=? AND id=?')
  const oldest = db.prepare('SELECT phone,external,at,direction FROM wa_history WHERE account=? AND phone=? ORDER BY at,id LIMIT 1')
  const rows = db.prepare(`SELECT a.id,external,at,direction,text,kind,NULL attachment,
      f.mime,f.name,length(f.data) AS size,f.ref IS NOT NULL AS retry
    FROM wa_history a LEFT ${join}
    WHERE a.account=? AND phone=? AND (at,a.id)<(?,?)
      AND (?='' OR instr(${foldSql}(text),?)) ORDER BY at DESC,a.id DESC LIMIT ?`)
  // Local assignments authorize restricted viewers only. They supply no display or search data.
  const restrictOwner = has('chats','sector') && has('chats','transferPending')
  const acl = has('chats','sector') ? `EXISTS(SELECT 1 FROM chats c WHERE c.phone=l.phone
    AND c.sector IN (SELECT value FROM json_each($sectors))
    ${restrictOwner ? `AND ($viewer IS NULL OR c.status<>'open' OR
      ((c.ownerId IS NULL OR c.ownerId=$viewer) AND (NOT c.transferPending OR c.pendingOwnerId IS NULL OR c.pendingOwnerId=$viewer)))` : ''})`
    : '0'
  const displayName = db.function ? 'wa_clean(n.name)' : 'n.name'
  if (db.function) db.function('wa_clean',{deterministic:true},cleanName)
  // Skip older page offsets using only the latest index before fetching previews.
  const recent = db.prepare(`SELECT l.phone,coalesce(${displayName},l.phone) name,NULL chatId,l.at lastAt,
      coalesce(substr(a.text,1,160),'') preview,l.id
    FROM (SELECT account,phone,at,id FROM wa_latest WHERE account=?
      ORDER BY at DESC,phone LIMIT ? OFFSET ?) l
    LEFT JOIN wa_history a ON a.account=l.account AND a.id=l.id
    LEFT JOIN wa_contacts n ON n.account=l.account AND n.phone=l.phone
    ORDER BY l.at DESC,l.phone`)
  const index = db.prepare(`SELECT l.phone,coalesce(${displayName},l.phone) name,NULL chatId,l.at lastAt,
      coalesce(substr(a.text,1,160),'') preview,l.id
    FROM wa_latest l LEFT JOIN wa_history a ON a.account=l.account AND a.id=l.id
    LEFT JOIN wa_contacts n ON n.account=l.account AND n.phone=l.phone
    WHERE l.account=$account AND ($sectors IS NULL OR ${acl})
      AND ($term='' OR instr(${foldSql}(${displayName}),$term) OR instr(l.phone,$phoneTerm)
        OR EXISTS(SELECT 1 FROM wa_history h WHERE h.account=l.account AND h.phone=l.phone
          AND instr(${foldSql}(h.text),$term)))
    ORDER BY l.at DESC,l.phone LIMIT $limit OFFSET $offset`)
  const allowed = `l.account=$account AND ($sectors IS NULL OR ${acl})`
  const contacts = db.prepare(`WITH directory AS (
      SELECT account,phone FROM wa_contacts WHERE account=$account
      UNION SELECT account,phone FROM wa_latest WHERE account=$account
    ), matches AS (
      SELECT l.phone,coalesce(${displayName},l.phone) name,${foldSql}(${displayName}) label
      FROM directory l LEFT JOIN wa_contacts n ON n.account=l.account AND n.phone=l.phone
      WHERE ${allowed}
    )
    SELECT phone,name FROM matches WHERE instr(label,$term) OR instr(phone,$number)
    ORDER BY CASE WHEN label=$term OR phone=$number THEN 0
      WHEN instr(label,$term)=1 OR instr(phone,$number)=1 THEN 1 ELSE 2 END,
      label,phone LIMIT $limit OFFSET $offset`)
  const messages = db.prepare(`SELECT l.id,l.phone,coalesce(${displayName},l.phone) name,l.at,l.text,l.direction
    FROM wa_history l LEFT JOIN wa_contacts n ON n.account=l.account AND n.phone=l.phone
    WHERE ${allowed} AND instr(${foldSql}(l.text),$term)
    ORDER BY l.at DESC,l.id DESC LIMIT $limit OFFSET $offset`)
  const pendingRows = db.prepare(`SELECT a.phone,a.id,a.at FROM wa_history a ${join}
    WHERE a.account=? AND f.data IS NULL AND f.ref IS NOT NULL
    ORDER BY a.at DESC,a.id DESC LIMIT ?`)
  const findByExternal = db.prepare(`SELECT a.id,f.mime,f.name,length(f.data) AS size
    FROM wa_history a ${join}
    WHERE a.account=? AND a.phone=? AND a.direction=? AND a.external=? AND f.data IS NOT NULL`)
  return {insert,findRow,saveName,saveRef,saveData,lookup,file,rows,position,index,recent,saveChat,updateIdentity,boundary,contacts,messages,exists,available,oldest,name,privacy:restrictOwner,pendingRows,findByExternal}
}

function createArchive(db,onChange=()=>{},getAccountPhone) {
  const has = (table,col) => db.prepare('PRAGMA table_info('+table+')').all().some(c=>c.name===col)
  const fold = value => String(value || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  const foldSql = db.function ? 'wa_fold' : 'lower'
  if (db.function) db.function('wa_fold',{deterministic:true},fold)
  const searchTerm = q => db.function ? fold(q.trim()) : q.trim().replace(/[A-Z]/g,c=>c.toLowerCase())
  const scoped = getAccountPhone !== undefined
  function account() {
    if (!scoped) return null
    const value = getAccountPhone()
    return typeof value==='string' && /^[1-9]\d{6,14}$/.test(value) ? value : ''
  }
  const scope = owner => scoped ? [owner] : []
  const {insert,findRow,saveName,saveRef,saveData,lookup,file,rows,position,index,recent,saveChat,updateIdentity,boundary,contacts,messages,exists,available,oldest:first,name,privacy,pendingRows,findByExternal}
    = (scoped ? partitioned : standalone)(db,has,foldSql)
  function oldest(phone) {
    if (!scoped) return first(phone)
    const owner = account()
    return owner ? first.get(owner,phone) || null : null
  }
  function hasContact(phone) {
    const owner = account()
    if (typeof phone!=='string' || !/^[1-9]\d{6,14}$/.test(phone)) return false
    return scoped ? !!owner && !!exists.get(owner,phone) : !!oldest(phone)
  }
  function identity(phone) {
    const owner = account()
    const row = owner ? name.get(owner,phone) : null
    return {savedName:row?.savedName || null,
      profileName:row?.profileName || (!row?.savedName ? cleanName(row?.name) : null),
      username:row?.username || null}
  }
  function around(phone,id) {
    const owner = account()
    const target = owner && typeof id==='string' && id.length<=128 && position.get(owner,phone,id)
    if (!target) throw new RangeError('Cursor inv\u00e1lido')
    const before = boundary.get(owner,phone,target.at,id)?.id
    return page(phone,before,50)
  }
  function search(q='',offset=0,limit=50,sector=null,viewer=null) {
    const owner = account(), term = searchTerm(q)
    if (!owner || !term) return {contacts:[],messages:[],more:false}
    const size = Math.min(50,Math.max(1,Math.floor(Number(limit)) || 50))
    const params = {$account:owner,$term:term,$limit:size+1,$offset:Math.max(0,Math.floor(Number(offset)) || 0),
      $sectors:sector===null ? null : JSON.stringify(Array.isArray(sector)?sector:[sector]),
      ...(privacy ? {$viewer:viewer} : {})}
    const number = /^[+()\d.\s-]+$/.test(term) ? term.replace(/\D/g,'') || null : null
    const people = contacts.all({...params,$number:number})
    const hits = messages.all(params)
    return {contacts:people.slice(0,size),messages:hits.slice(0,size),more:people.length>size || hits.length>size}
  }
  function contactName(phone) {
    const owner = account()
    if (owner==='') return null
    const value = name.get(...scope(owner),phone)?.name
    return scoped ? cleanName(value) : value || null
  }
  function media(id) {
    const owner = account()
    if (owner==='') return null
    const result = file.get(...scope(owner),id)
    return result ? {...result,data:Buffer.from(result.data)} : null
  }

  function mediaByExternal(phone,direction,external) {
    const owner = account()
    if (owner==='' || !external) return null
    const row = findByExternal.get(...scope(owner),phone,direction,external)
    return row ? {id:row.id,name:row.name,mime:row.mime,size:row.size,url:'/api/archive-media/'+row.id} : null
  }

  // Keep the queue lightweight. Only active jobs load private references.
  const pending = new Map(), queue = [], attempted = new Set()
  let active = 0, resumeChannel = null, resumeOwner = ''
  function clearAttempted(owner) {
    if (resumeOwner !== owner) {
      resumeOwner = owner
      attempted.clear()
    }
  }
  async function download(owner,phone,id,loader) {
    if (owner!==account()) return false
    const row = lookup.get(...scope(owner),phone,id)
    if (!row || row.saved) return !!row?.saved
    const {ref,...meta} = row
    const result = await loader({...meta,reference:Buffer.from(ref)})
    if (owner!==account() || !result || !Buffer.isBuffer(result.data) || !result.data.length) return false
    return !!saveData.run(result.data,result.mime,result.name,...scope(owner),id).changes
  }
  function refillBackground() {
    if (!resumeChannel || queue.length >= 24) return
    const owner = account()
    if (!owner || owner !== resumeOwner) return
    const candidates = pendingRows.all(...scope(owner), 120)
    let added = 0
    for (const row of candidates) {
      const key = JSON.stringify([owner,row.phone,row.id])
      if (attempted.has(key) || pending.has(key)) continue
      attempted.add(key)
      schedule(owner,row.phone,row.id,r=>resumeChannel.downloadArchive(r,true),false,row.at)
        .then(saved=>{ if (saved && owner===account()) onChange(true) })
      if (++added >= 40) break
    }
  }
  function pump() {
    while (active<4 && queue.length) {
      const {owner,phone,id,loader,resolve,key} = queue.shift()
      active++
      download(owner,phone,id,loader).catch(()=>false).then(saved=>{
        active--
        pending.delete(key)
        resolve(saved)
        if (!queue.length) refillBackground()
        pump()
      })
    }
  }
  function schedule(owner,phone,id,loader,manual=false,at=0) {
    const key = JSON.stringify([owner,phone,id])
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
      const job = {owner,phone,id,loader,resolve,key,manual,at:ts}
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
    const owner = account()
    if (owner==='') return false
    const key = JSON.stringify([owner,phone,id])
    attempted.delete(key)
    const previous = pending.get(key)
    if (previous && await previous) return owner===account()
    const saved = await schedule(owner,phone,id,row=>channel.downloadArchive(row,true),true)
    if (saved && owner===account()) onChange(true)
    return saved
  }
  function prefetch(phone,ids,channel) {
    const owner = account()
    if (owner==='' || !channel?.downloadArchive || !Array.isArray(ids) || !ids.length) return
    clearAttempted(owner)
    for (const id of ids.slice(0, 30)) {
      if (typeof id !== 'string' || !id) continue
      const key = JSON.stringify([owner,phone,id])
      if (attempted.has(key) || pending.has(key)) continue
      attempted.add(key)
      schedule(owner,phone,id,row=>channel.downloadArchive(row,true),true)
        .then(saved=>{ if (saved && owner===account()) onChange(true) })
    }
  }
  function resumeDownloads(channel) {
    const owner = account()
    if (!owner || !channel?.downloadArchive) {
      resumeChannel = null
      return
    }
    clearAttempted(owner)
    resumeChannel = channel
    refillBackground()
  }

  function ingest(batch) {
    if (!Array.isArray(batch) || batch.length > 250) throw new RangeError('Lote de histórico inválido')
    const owner = account()
    if (owner==='') return 0
    const prefix = scope(owner)
    let count = 0, named = false
    const jobs = []
    db.exec('SAVEPOINT wa_import')
    try {
      for (const row of batch) {
        const { phone, external = row?.id, at, direction, text, kind = 'text' } = row || {}
        if (typeof phone!=='string' || !/^[1-9]\d{6,14}$/.test(phone)) continue
        if (scoped && row.chat===true)
          named = !!saveChat.run(owner,phone,Number.isSafeInteger(at) && at>0 ? at : 0).changes || named
        if (scoped) named = updateIdentity(owner,row) || named
        else if (typeof row.name==='string' && row.name.trim())
          named = !!saveName.run(...prefix,phone,row.name.trim().slice(0,160),row.contact?2:1).changes || named
        if (typeof external !== 'string' || !external.trim() || external.length > 512 ||
            !Number.isSafeInteger(at) || at <= 0 || !['in','out'].includes(direction) ||
            typeof text !== 'string' || !text.trim() ||
            !['text','document','image','audio','video','sticker'].includes(kind)) continue
        count += insert.run(...prefix,randomUUID(),phone,external,at,direction,text.slice(0,65536),kind).changes
        if (Buffer.isBuffer(row.reference) && kind!=='text') {
          const {id} = findRow.get(...prefix,phone,direction,external)
          if (saveRef.run(...prefix,id,row.reference).changes && row.download)
            jobs.push([phone,id,row.download,false,at])
        }
      }
      db.exec('RELEASE wa_import')
    } catch (err) {
      db.exec('ROLLBACK TO wa_import; RELEASE wa_import')
      throw err
    }
    jobs.sort((a,b)=>b[4]-a[4])
    for (const job of jobs) schedule(owner,...job).then(saved=>{if(saved && owner===account())onChange(true)})
    if(count||named)onChange(false)
    return count
  }
  function page(phone, before, limit=50, q='') {
    const owner = account()
    if (owner==='') return {messages:[],nextBefore:null}
    const prefix = scope(owner)
    const size = Math.min(100, Math.max(1, Math.floor(Number(limit)) || 50))
    const at = before ? (typeof before==='string' && before.length<=128 && position.get(...prefix,phone,before)?.at)
      : Number.MAX_SAFE_INTEGER
    if (!at) throw new RangeError('Cursor inválido')
    const term = searchTerm(q)
    const messages = rows.all(...prefix,phone,at,before || '~',...(scoped?[]:[term]),term,term,size+1).map(row=>{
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
  function list(q='',offset=0,limit=50,sector=null,viewer=null) {
    const term = searchTerm(q), digits = q.replace(/\D/g,''), size=Math.min(50,Math.max(1,Number(limit)||50))
    const phoneTerm = digits.length >= 4 && /^[+()\d.\s-]+$/.test(q.trim()) ? digits : term
    const owner = account()
    if (owner==='') return {contacts:[],more:false}
    const sectors = sector===null ? null : JSON.stringify(Array.isArray(sector)?sector:[sector])
    const rows = scoped && !term && sectors===null ? recent.all(owner,size+1,offset)
      : scoped ? index.all({$account:owner,$sectors:sectors,...(privacy?{$viewer:viewer}:{}),$term:term,$phoneTerm:phoneTerm,$limit:size+1,$offset:offset})
      : index.all(term,term,sector===null?null:1,sectors,...(privacy?[viewer,viewer,viewer]:[]),term,term,phoneTerm,size+1,offset)
    const contacts = rows.slice(0,size).map(({id,...c})=>{
      if (id && available.get(...scope(owner),id)) c.preview=c.preview.replace(/^\[.*? indisponível\]\s*/, '') || 'Anexo'
      return c
    })
    return {contacts,more:rows.length>size}
  }

  return { ingest, page, oldest, list, media, mediaByExternal, recover, prefetch, resumeDownloads, contactName, hasContact, identity, search, around }
}

module.exports = { createArchive }
