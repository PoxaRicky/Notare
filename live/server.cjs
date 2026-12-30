'use strict'
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const { randomUUID: uuid, scrypt, scryptSync, timingSafeEqual } = require('node:crypto')
const derive = require('node:util').promisify(scrypt)

const options = { N:32768, r:8, p:3, maxmem:64*1024**2 }
function check(ok, status=400, message='Dados inválidos') {
  if (!ok) throw Object.assign(new Error(message), {codeHTTP:status})
}
function str(value, max=120, optional=false) {
  check(typeof value==='string' && value.length<=max && (optional || value.trim()))
  return value.trim()
}
function phoneOf(value) {
  const phone=str(value,30).replace(/[+(). -]/g,'')
  check(/^[1-9]\d{6,14}$/.test(phone))
  return phone
}
function password(value) {
  check(typeof value==='string' && value.trim().length>=8 && value.length<=256,400,'Senha de 8 a 256 caracteres')
  return value
}
function createServer({home=process.env.NOTARE_HOME || path.join(require('node:os').homedir(),'.notare'),
  origin=process.env.NOTARE_ORIGIN, adminPassword=process.env.NOTARE_ADMIN_PASSWORD,tls,pilotOrigin,
  createChannel=require('./channel.cjs').createChannel}={}) {
  if(origin) check(new URL(origin).origin===origin && origin.startsWith('https://'),400,'NOTARE_ORIGIN deve ser uma origem HTTPS')
  if(pilotOrigin) check(!origin&&!tls&&new URL(pilotOrigin).origin===pilotOrigin&&pilotOrigin.startsWith('https://'),400,'Origem do piloto inválida')
  home=path.resolve(home)
  fs.mkdirSync(home,{recursive:true,mode:0o700})
  home=fs.realpathSync(home)
  const rel=path.relative(fs.realpathSync(path.join(__dirname,'..')),home)
  check(path.isAbsolute(rel)||rel==='..'||rel.startsWith('..'+path.sep),400,'NOTARE_HOME deve ficar fora do repositório')
  const db=new DatabaseSync(path.join(home,'notare.sqlite'))
  const get=(sql,...args)=>db.prepare(sql).get(...args)
  const all=(sql,...args)=>db.prepare(sql).all(...args)
  const run=(sql,...args)=>db.prepare(sql).run(...args)
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; BEGIN IMMEDIATE')
  try {
    // Legacy uniqueness constraints span all phones. Preserve the original tables
    // and their indexes verbatim, without guessing who owned those conversations.
    for(const table of ['chats','messages','survey_inputs']){
      const cols=all('PRAGMA table_info('+table+')')
      if(cols.length&&!cols.some(c=>c.name==='accountPhone'))
        db.exec('ALTER TABLE '+table+' RENAME TO unassigned_'+table)
    }
    db.exec(`
      CREATE TABLE IF NOT EXISTS sectors(id TEXT PRIMARY KEY,label TEXT NOT NULL,ord INTEGER NOT NULL);
      INSERT INTO sectors SELECT * FROM (VALUES ('triagem','Triagem',0),('notas','Notas',1),('protesto','Protesto',2))
        WHERE NOT EXISTS(SELECT 1 FROM sectors);
      CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,login TEXT UNIQUE,role TEXT,active INTEGER,salt TEXT,hash BLOB);
      CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY,accountPhone TEXT NOT NULL,phone TEXT,name TEXT,sector TEXT,ownerId TEXT,status TEXT,createdAt INTEGER,updatedAt INTEGER,tags TEXT,cpf TEXT,protocol TEXT,awayAt INTEGER,UNIQUE(accountPhone,phone));
      CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,chatId TEXT,at INTEGER,direction TEXT,text TEXT,userId TEXT,status TEXT,media TEXT,external TEXT,accountPhone TEXT NOT NULL,UNIQUE(accountPhone,direction,external));
      CREATE INDEX IF NOT EXISTS account_history ON messages(chatId,at);
      CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,chatId TEXT,data BLOB);
      CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,chatId TEXT,value TEXT);
      CREATE TABLE IF NOT EXISTS shortcuts(id TEXT PRIMARY KEY,sector TEXT,key TEXT,text TEXT,UNIQUE(sector,key));
      CREATE TABLE IF NOT EXISTS audit(at INTEGER,userId TEXT,action TEXT,chatId TEXT);
      CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY,value TEXT);
      CREATE TABLE IF NOT EXISTS user_photos(userId TEXT PRIMARY KEY,data BLOB NOT NULL,mime TEXT NOT NULL,updatedAt INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS survey_inputs(accountPhone TEXT NOT NULL,external TEXT NOT NULL,PRIMARY KEY(accountPhone,external));
    `)
    if(!all('PRAGMA table_info(audit)').some(c=>c.name==='accountPhone'))
      db.exec('ALTER TABLE audit ADD COLUMN accountPhone TEXT')
    db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');db.close();throw e}
  if(!all('PRAGMA table_info(chats)').some(col=>col.name==='closedAt')) db.exec('ALTER TABLE chats ADD COLUMN closedAt INTEGER')
  if(!get('SELECT 1 FROM users LIMIT 1')){
    const salt=uuid()
    try {
      check(adminPassword,400,'Defina NOTARE_ADMIN_PASSWORD para o primeiro acesso')
      run("INSERT INTO users(id,name,login,role,active,salt,hash) VALUES(?, 'Administrador','admin','admin',1,?,?)",uuid(),salt,scryptSync(password(adminPassword),salt,64,options))
    } catch(e){ db.close(); throw e }
  }
  if(!all('PRAGMA table_info(messages)').some(col=>col.name==='authorName'))
    db.exec('ALTER TABLE messages ADD COLUMN authorName TEXT')
  db.exec(`UPDATE messages SET authorName=coalesce(
    (SELECT name FROM users WHERE users.id=messages.userId),
    CASE WHEN direction='in' THEN (SELECT name FROM chats WHERE chats.id=messages.chatId)
         WHEN userId IS NULL THEN 'Atendimento automático' ELSE 'Equipe' END)
    WHERE authorName IS NULL`)
  for(const [table,fields] of Object.entries({
    users:["signature TEXT DEFAULT ''","sectors TEXT DEFAULT '[]'","availability TEXT DEFAULT 'available'","jobTitle TEXT DEFAULT ''"],
    messages:["unsigned INTEGER DEFAULT 0","authorSignature TEXT DEFAULT ''","replyTo TEXT","authorJobTitle TEXT DEFAULT ''",'editedAt INTEGER','deletedAt INTEGER'],
    chats:["priority TEXT DEFAULT 'normal'","transferNote TEXT DEFAULT ''",'transferBy TEXT','transferAt INTEGER',
      'transferFromSector TEXT','transferFromOwnerId TEXT','pendingOwnerId TEXT','transferPending INTEGER DEFAULT 0']
  })){
    const cols=all('PRAGMA table_info('+table+')')
    for(const field of fields)if(!cols.some(col=>col.name===field.split(' ')[0]))
      db.exec('ALTER TABLE '+table+' ADD COLUMN '+field)
  }
  const sessions=new Map(), streams=new Map(), pending=new Set(), attempts=new Map()
  let wa={status:'offline',accountPhone:'',sessionId:'',qr:null,error:null,typing:[]}, stopped=false
  const current=ctx=>!stopped&&!!wa.accountPhone&&ctx?.accountPhone===wa.accountPhone&&ctx.sessionId===wa.sessionId
  function requireOnline(ctx=wa){
    check(current(ctx),503,'WhatsApp desconectado ou sessão alterada')
    return wa
  }
  // All readers, including the archive ACL, see only this connection's account.
  // Writes to main.chats use globally unique IDs resolved through the view.
  db.function('active_account',()=>wa.accountPhone||null)
  db.exec(`CREATE TEMP VIEW chats AS SELECT * FROM main.chats WHERE accountPhone=active_account();
    CREATE TEMP VIEW survey_inputs AS SELECT external FROM main.survey_inputs WHERE accountPhone=active_account();`)
  const {createFlow,defaults,validate}=require('./flow.cjs')
  const flow=createFlow({db,get,all,run,scoped:true})
  const archive=require('./archive.cjs').createArchive(db,historyChanged,()=>wa.accountPhone||'')
  const sectorList=()=>all('SELECT id,label FROM sectors ORDER BY ord')
  const sectorIds=()=>sectorList().map(s=>s.id)
  function userSectors(u){
    const ids=sectorIds()
    if(u.role==='admin')return ids
    const list=(Array.isArray(u.sectors)?u.sectors:JSON.parse(u.sectors||'[]')).filter(id=>ids.includes(id))
    return list.length?list:[ids.includes(u.role)?u.role:'triagem']
  }
  const sync=()=>flow.sync(streams,sessions,id=>get("SELECT 1 FROM users WHERE id=? AND active=1 AND coalesce(availability,'available')='available'",id))
  const settings=()=>({...defaults,...(JSON.parse(get('SELECT value FROM config WHERE id=1')?.value||'null') ||
    {awayEnabled:false,awayText:'',start:'08:00',end:'17:00'})})
  const users=()=>all('SELECT u.id,u.name,u.jobTitle,u.signature,u.login,u.role,u.sectors,u.availability,u.active,p.updatedAt avatarAt FROM users u LEFT JOIN user_photos p ON p.userId=u.id')
    .map(({avatarAt,...u})=>({...u,signature:u.signature||"",sectors:userSectors(u),availability:u.availability||"available",active:!!u.active,avatarUrl:avatarAt?'/api/user-photo/'+u.id+'?v='+avatarAt:null}))
  const session=id=>{
    const s=sessions.get(id)
    if(s?.until>Date.now()) return users().find(u=>u.active && u.id===s.id)
    sessions.delete(id)
  }
  function broadcast(data='data: 1\n\n'){
    sync()
    const active=new Set(users().filter(u=>u.active).map(u=>u.id))
    for(const [res,id] of streams) {
      if(res.writableEnded||res.destroyed){streams.delete(res);continue}
      const s=sessions.get(id)
      if(!(s?.until>Date.now()&&active.has(s.id))){
        streams.delete(res)
        res.end('data: 1\n\n')
      }
      else if(!res.write(data)){streams.delete(res);res.destroy()}
    }
  }
  const timer=setInterval(()=>{
    expireTransfers()
    for(const [k,v] of attempts) if(v.until<Date.now()) attempts.delete(k)
    for(const [k,v] of sessions) if(v.until<Date.now()) sessions.delete(k)
    broadcast(': ping\n\n')
  },25000).unref()
  function transaction(fn){
    if(db.isTransaction)return fn()
    db.exec('BEGIN IMMEDIATE')
    try { fn(); db.exec('COMMIT') }
    catch(e){db.exec('ROLLBACK'); throw e}
    broadcast()
  }
  const audit=(uid,action,cid=null)=>run('INSERT INTO audit VALUES(?,?,?,?,active_account())',Date.now(),uid,action,cid)
  const visible=(u,c)=>u.role==='admin'||userSectors(u).includes(c.sector)
  const privateToOther=(u,c)=>c.status==='open'&&!!c.ownerId&&c.ownerId!==u.id
  const canAccessChat=(u,c)=>u.role==='admin'||(visible(u,c)&&!privateToOther(u,c)&&
    !(c.status==='open'&&c.transferPending&&c.pendingOwnerId&&c.pendingOwnerId!==u.id))
  function requireChat(u,c){
    check(c,404,'Conversa não encontrada')
    check(canAccessChat(u,c),403,privateToOther(u,c)?'Atendimento privado em andamento por outro funcionário':'Sem permissão')
  }
  const chat=id=>get('SELECT * FROM chats WHERE id=?',str(id))
  const touch=id=>run('UPDATE main.chats SET updatedAt=? WHERE id=?',Date.now(),id)
  function internal(cid,text,u){
    run("INSERT INTO messages(accountPhone,id,chatId,at,direction,text,userId,status,authorName) VALUES(active_account(),?,?,?,'note',?,?,'internal',?)",
      uuid(),cid,Date.now(),text,u?.id||null,u?.name||'Sistema')
  }
  function expireTransfers(){
    if(!wa.accountPhone)return
    const minutes=settings().transferTimeoutMin
    if(!minutes)return
    const expired=all("SELECT id FROM chats WHERE status='open' AND transferPending=1 AND pendingOwnerId IS NOT NULL AND transferAt<=?",Date.now()-minutes*60000)
    if(expired.length)transaction(()=>{
      for(const {id} of expired){
        run('UPDATE main.chats SET pendingOwnerId=NULL,updatedAt=? WHERE id=?',Date.now(),id)
        internal(id,'Tempo limite de aceite expirado — conversa liberada para a fila do setor.')
        audit(null,'transferTimeout',id)
      }
    })
  }
  function open(phone,name,sector,owner){
    const now=Date.now(), id=uuid()
    run("INSERT INTO main.chats(accountPhone,id,phone,name,sector,ownerId,status,createdAt,updatedAt,tags,cpf,protocol,awayAt) VALUES(active_account(),?,?,?,?,?,'open',?,?,'[]','','',0)",id,phone,name||phone,sector,owner,now,now)
    const c=chat(id)
    flow.begin(c)
    return c
  }
  function describeWaiting(c,messages){
      c.waitingSince=null
      for(const m of messages){
        if(m.direction==='in')c.waitingSince??=m.at
        else if(m.direction==='out'&&m.status!=='failed')c.waitingSince=null
      }
      c.awaitingReply=c.status==='open'&&c.waitingSince!==null
      if(!messages.length&&c.status==='open'&&!c.ownerId)c.waitingSince=c.createdAt
  }
  function state(me,q=''){
    expireTransfers()
    if(!me) return {me:null,sectors:[],users:[],chats:[],allActive:[],shortcuts:[],settings:{},wa:{status:'offline',accountPhone:'',sessionId:'',typing:[]},audit:[]}
    const admin=me.role==='admin'
    const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    q=normalize(q.trim())
    const ordered=all('SELECT * FROM chats ORDER BY updatedAt DESC')
    const rows=ordered.filter(c=>canAccessChat(me,c))
    const chats=rows.map(({awayAt,...c})=>{
      Object.assign(c,archive.identity(c.phone))
      c.privateToOther=!!c.ownerId&&c.ownerId!==me.id
      c.transferPending=!!c.transferPending
      flow.describe(c)
      c.tags=JSON.parse(c.tags)
      c.messages=all('SELECT id,at,direction,text,userId,authorName,authorJobTitle,unsigned,status,media,external,replyTo,editedAt,deletedAt FROM messages WHERE chatId=? ORDER BY at,rowid',c.id)
        .map(m=>{
          let media=JSON.parse(m.media)
          let text=m.text
          if(!media&&!m.deletedAt&&m.external&&m.direction!=='note'){
            const recovered=archive.mediaByExternal?.(c.phone,m.direction,m.external)
            if(recovered){
              media=recovered
              text=String(text||'').replace(/^\[Anexo indisponível[^\]]*\]\s*/,'')
            }
          }
          return {...m,text,unsigned:!!m.unsigned,media,replyTo:JSON.parse(m.replyTo||"null"),canEdit:editableMsg(me,m,c),canDelete:deletableMsg(me,m,c)}
        })
      describeWaiting(c,c.messages)
      c.records=all('SELECT value FROM records WHERE chatId=?',c.id).map(r=>JSON.parse(r.value))
      return c
    }).filter(c=>!q||[c.name,c.savedName||'',c.profileName||'',c.username||'',c.service,c.legacyProtocol,...c.protocols.map(p=>p.protocol),c.cpf,c.phone,...c.tags,...c.messages.map(m=>m.text),...c.records.flatMap(r=>[r.title,r.detail])]
      .some(v=>normalize(v).includes(q)) || (/^[+()\d. /-]+$/.test(q)&&/\d/.test(q)&&[c.phone,c.cpf].some(v=>v.replace(/\D/g,'').includes(q.replace(/\D/g,'')))))
    sync()
    const online=new Set()
    for(const sid of streams.values()){
      const s=sessions.get(sid)
      if(s?.until>Date.now())online.add(s.id)
    }
    const staff=users().map(u=>({...u,login:admin||u.id===me.id?u.login:'',online:u.active&&online.has(u.id),
      ...get("SELECT count(*) FILTER(WHERE ownerId=?) openChats,count(*) FILTER(WHERE transferPending=1 AND pendingOwnerId=?) pendingTransfers FROM chats WHERE status='open'",u.id,u.id)}))
    const names=new Map(staff.map(u=>[u.id,u.name]))
    const details=new Map(chats.map(c=>[c.id,c]))
    const allActive=ordered.filter(c=>c.status==='open').map(c=>{
      const {id,phone,name,sector,ownerId,pendingOwnerId,protocol,updatedAt}=c
      const d=details.get(id)||c
      if(d===c){
        d.service=get('SELECT service FROM cycles WHERE chatId=? ORDER BY id DESC LIMIT 1',id)?.service||''
        describeWaiting(d,all('SELECT at,direction,status FROM messages WHERE chatId=? ORDER BY at,rowid',id))
      }
      return {id,phone,name,...archive.identity(phone),sector,ownerId,ownerName:names.get(ownerId)||'',pendingOwnerId,
        pendingOwnerName:names.get(pendingOwnerId)||'',transferPending:!!c.transferPending,service:d.service,
        priority:c.priority||'normal',protocol,updatedAt,waitingSince:d.waitingSince,awaitingReply:d.awaitingReply,
        privateToOther:!!ownerId&&ownerId!==me.id,canOpen:canAccessChat(me,c)}
    })
    return {allActive,me:staff.find(u=>u.id===me.id),sectors:sectorList(),ranking:flow.ranking(),users:staff,chats,
      shortcuts:all('SELECT * FROM shortcuts').filter(c=>visible(me,c)),settings:settings(),
      wa:{...wa,mediaSyncedAt:wa.status==='online'?mediaSyncedAt:0,qr:admin?wa.qr:null,typing:wa.typing.filter(p=>rows.some(c=>c.phone===p))},
      audit:admin?all('SELECT * FROM audit WHERE accountPhone=active_account() ORDER BY rowid DESC LIMIT 500'):[]}
  }
  let historyTimer, mediaSyncedAt = 0
  function historyChanged(mediaSaved=false){
    if(stopped)return
    if(mediaSaved)mediaSyncedAt=Date.now()
    clearTimeout(historyTimer)
    historyTimer=setTimeout(()=>broadcast(),800)
  }
  // Transport receipts may arrive before send resolves with its external ID.
  // Only sends already in flight in this session can consume such a receipt.
  const awaitingIds=new Set()
  const receiptOrder=['sent','failed','delivered','read']
  const advances=(before,after)=>receiptOrder.indexOf(after)>receiptOrder.indexOf(before)
  function receive({id,status},ctx){
    if(!current(ctx)||typeof id!=='string'||!id||id.length>512||!receiptOrder.includes(status))return
    const row=get("SELECT id,status FROM messages WHERE accountPhone=active_account() AND direction='out' AND external=?",id)
    if(row){
      if(advances(row.status,status)){
        run('UPDATE messages SET status=? WHERE id=?',status,row.id)
        broadcast()
      }
      return
    }
    for(const receipts of awaitingIds){
      if(!advances(receipts.get(id),status))continue
      receipts.set(id,status)
      if(receipts.size>10000)receipts.delete(receipts.keys().next().value)
    }
  }
  function trackReceipts(){
    const receipts=new Map()
    awaitingIds.add(receipts)
    return receipts
  }
  function finishSend(id,external,receipts){
    const status=external?(receipts.get(external)||'sent'):'failed'
    run('UPDATE messages SET external=?,status=? WHERE id=?',external||null,status,id)
  }
  const channel=createChannel({dir:path.join(home,'session'),onMessage,
    onHistory(batch,ctx){
      if(!current(ctx))return
      return archive.ingest(batch.filter(m=>m?.direction!=='in'||
        !get('SELECT 1 FROM survey_inputs WHERE external=?',m.external??m.id??null))
        .map(m=>m?.download?{...m,download:async row=>{
          if(!current(ctx))return null
          const result=await m.download(row)
          return current(ctx)?result:null
        }}:m))
    },
    onStatus(update){
      if(stopped)return
      const {status,qr=null,error=null,accountPhone,sessionId}=update
      const online=status==='online'&&typeof accountPhone==='string'&&/^[1-9]\d{6,14}$/.test(accountPhone)&&
        typeof sessionId==='string'&&sessionId.trim()
      if(!online||!current(update))awaitingIds.clear()
      wa={status:online?'online':status==='online'?'offline':status||'offline',qr,error,
        accountPhone:online?accountPhone:'',sessionId:online?sessionId:'',
        typing:online?Array.from(update.typing||[]):[],syncing:online?!!update.syncing:false,
        syncedChats:online?update.syncedChats:0,syncedMessages:online?update.syncedMessages:0,lastSyncAt:online?update.lastSyncAt:null,
        mediaSyncedAt:online?mediaSyncedAt:0}
      if(online){
        const ctx=wa
        archive.resumeDownloads?.({
          async downloadArchive(row,retry){
            if(!current(ctx))return null
            const result=await channel.downloadArchive?.(row,retry)
            return current(ctx)?result:null
          }
        })
      }else{
        mediaSyncedAt=0
        archive.resumeDownloads?.(null)
      }
      broadcast()
    },
    onReceipt:receive})
  const archiveApi=require('./archive-api.cjs').createArchiveApi({db,archive,channel,requireOnline,requireChat,isSyncing:()=>wa.syncing,userSectors,audit,broadcast})
  const modifying=new Set()
  const deletableMsg=(u,m,c)=>m.direction==='out'&&!!m.external&&
    !m.deletedAt&&!['pending','failed'].includes(m.status)&&
    (m.userId===u.id||(!m.userId&&(u.role==='admin'||c?.ownerId===u.id)))
  const editableMsg=(u,m,c)=>deletableMsg(u,m,c)&&!m.media
  const identity=(name,title)=>[name,title].filter(Boolean).join(' - ').replace(/[\r\n]+/g,' ')
  const userSignature=u=>u?.signature?.trim()||identity(u?.name,u?.jobTitle)
  function validateSignature(value){
    check(typeof value==='string'&&value.length<=160&&!/[\r\n*]/.test(value))
    return value.trim()
  }
  function signed(author,title,body){
    const signature='*'+identity(author,title)+':*\n'
    let text=body.replaceAll('\r\n','\n')
    for(const prefix of [signature,author+'\n'])
      while(text.startsWith(prefix))text=text.slice(prefix.length).trimStart()
    return {text,wire:signature+text}
  }
  async function modify(u,b){
    const ctx=requireOnline()
    const c=chat(b.chatId)
    check(c,404);requireChat(u,c)
    const m=get('SELECT * FROM messages WHERE id=? AND chatId=?',str(b.messageId),c.id)
    check(m,404)
    const edit=b.action==='editMessage'
    permit(edit?editableMsg(u,m,c):deletableMsg(u,m,c))
    conflict(!modifying.has(m.id))
    const text=edit?str(b.text,8192):''
    const change=m.unsigned?{text,wire:text}:signed(m.authorSignature||identity(m.authorName,m.authorJobTitle),'',text)
    const event=b.action+' '+m.id
    modifying.add(m.id)
    try{
      try{
        if(wa.status!=='online')throw new Error()
        if(edit)await channel.editMessage(c.phone,m.external,change.wire)
        else await channel.deleteMessage(c.phone,m.external)
      }catch{
        requireOnline(ctx)
        audit(u.id,event+' failed',c.id)
        check(false,502,'Falha ao solicitar alteração no WhatsApp')
      }
      requireOnline(ctx)
      transaction(()=>{
        if(edit)run('UPDATE messages SET text=?,editedAt=? WHERE id=?',change.text,Date.now(),m.id)
        else {
          const oldMedia=JSON.parse(m.media||'null')
          run("UPDATE messages SET text='',media=NULL,deletedAt=? WHERE id=?",Date.now(),m.id)
          if(oldMedia?.id)run('DELETE FROM media WHERE id=? AND chatId=?',oldMedia.id,c.id)
        }
        audit(u.id,event+' requested',c.id)
      })
    }finally{modifying.delete(m.id)}
  }
  function resolveArchiveTarget(u,phone,fallbackName='',media=false){
    const cleanPhone=phoneOf(phone)
    let c=get('SELECT * FROM chats WHERE phone=?',cleanPhone)
    if(c){
      requireChat(u,c)
      if(c.status==='closed'){
        transaction(()=>{
          flow.begin(c)
          resetTransfer(c.id)
          run("UPDATE main.chats SET status='open',closedAt=NULL,ownerId=NULL,updatedAt=? WHERE id=?",Date.now(),c.id)
          audit(u.id,'reopen',c.id)
        })
        return chat(c.id)
      }
      conflict((c.ownerId||(media&&u.role==='admin'))&&!c.transferPending,'Assuma ou aceite a conversa antes de enviar')
      permit(u.role==='admin'||c.ownerId===u.id)
      return c
    }
    permit(u.role==='admin')
    const knownName=archive.contactName(cleanPhone)||String(fallbackName||'').trim().slice(0,120)
    transaction(()=>{
      c=open(cleanPhone,knownName,'triagem',null)
      audit(u.id,'start',c.id)
    })
    return chat(c.id)
  }
  function quote(ref){
    return {id:ref.id,external:ref.external||null,authorName:ref.authorName||'',direction:ref.direction,
      text:(ref.text||JSON.parse(ref.media||'null')?.name||'').slice(0,240)}
  }
  function replyMeta(cid,id){
    if(id===undefined)return null
    const ref=get("SELECT * FROM messages WHERE chatId=? AND id=? AND direction<>'note' AND deletedAt IS NULL",cid,str(id))
    check(ref)
    return quote(ref)
  }
  const quoted=m=>({quoted:{external:m.external,fromMe:m.direction==='out',text:m.text}})
  async function deliverMedia(c,{data,mime,name,caption='',ptt=false,unsigned=false,replyToMeta=null},uid){
    check(typeof channel.sendMedia==='function',501,'Envio de mídia indisponível no canal')
    check(Buffer.isBuffer(data)&&data.length>0,400,'Arquivo inválido ou vazio')
    const ctx=requireOnline()
    const id=uuid(), mediaId=uuid()
    const u=get('SELECT name,jobTitle,signature FROM users WHERE id=?',uid)
    const {name:author,jobTitle}=u
    const rawMime=String(mime||'application/octet-stream').trim().toLowerCase()
    const baseMime=rawMime.split(';')[0].trim()
    const cleanName=String(name||'arquivo').replace(/[\\/\r\n\x00-\x1f]/g,'_').slice(0,200)||'arquivo'
    const cleanCaption=String(caption||'').replaceAll('\r\n','\n').trim().slice(0,4096)
    const authorSignature=unsigned?'':userSignature(u)
    const sig='*'+authorSignature+':*'
    const wireCaption=unsigned?cleanCaption:cleanCaption?sig+'\n'+cleanCaption:sig
    const isAudio=baseMime.startsWith('audio/')
    const mediaMeta={id:mediaId,name:cleanName,mime:baseMime||'application/octet-stream',size:data.length}
    transaction(()=>{
      run('INSERT INTO media VALUES(?,?,?)',mediaId,c.id,data)
      run("INSERT INTO messages(accountPhone,id,chatId,at,direction,text,userId,status,media,external,authorName,authorJobTitle,unsigned,authorSignature,replyTo) VALUES(active_account(),?,?,?,'out',?,?,'pending',?,NULL,?,?,?,?,?)",
        id,c.id,Date.now(),cleanCaption,uid,JSON.stringify(mediaMeta),author,jobTitle,+unsigned,authorSignature,replyToMeta?JSON.stringify(replyToMeta):null)
      touch(c.id); audit(uid,'sendMedia',c.id)
    })
    let external,receipts
    try{
      if(isAudio&&!unsigned){
        try{await channel.send(c.phone,cleanCaption?sig+'\n'+cleanCaption:sig+'\nÁudio')}catch{}
      }
      requireOnline(ctx)
      receipts=trackReceipts()
      external=await channel.sendMedia(c.phone,{data,mime:rawMime,name:cleanName,caption:isAudio?'':wireCaption,ptt:!!ptt,...(replyToMeta?.external?quoted(replyToMeta):{})})
    }catch{}
    finally{awaitingIds.delete(receipts)}
    requireOnline(ctx)
    transaction(()=>{
      finishSend(id,external,receipts)
      if(!external)audit(uid,'failed',c.id)
    })
    check(external,502,'Falha no envio do anexo')
  }
  async function deliver(c,text,uid,action,replyToMeta=null,opts={}){
    const ctx=requireOnline()
    const id=uuid()
    const u=uid?get('SELECT name,jobTitle,signature FROM users WHERE id=?',uid):{name:'Atendimento automático',jobTitle:''}
    const {name:author,jobTitle}=u
    const unsigned=!!uid&&opts.unsigned===true
    const authorSignature=unsigned?'':userSignature(u)
    const clean=text.replaceAll('\r\n','\n')
    const message=unsigned?{text:clean,wire:clean}:u.signature?.trim()?signed(authorSignature,'',clean):signed(author,jobTitle,clean)
    transaction(()=>{
      run("INSERT INTO messages(accountPhone,id,chatId,at,direction,text,userId,status,media,external,authorName,authorJobTitle,unsigned,authorSignature,replyTo) VALUES(active_account(),?,?,?,'out',?,?,'pending',NULL,NULL,?,?,?,?,?)",id,c.id,Date.now(),message.text,uid,author,jobTitle,+unsigned,authorSignature,replyToMeta?JSON.stringify(replyToMeta):null)
      touch(c.id); audit(uid,action,c.id)
    })
    const receipts=trackReceipts()
    let external
    try { external=replyToMeta?.external?await channel.send(c.phone,message.wire,quoted(replyToMeta)):await channel.send(c.phone,message.wire) } catch {}
    finally{awaitingIds.delete(receipts)}
    requireOnline(ctx)
    transaction(()=>{
      finishSend(id,external,receipts)
      if(!external){
        audit(uid,'failed',c.id)
        if(action==='survey'||action==='welcome'){
          const cycle=get('SELECT id FROM cycles WHERE chatId=? ORDER BY id DESC LIMIT 1',c.id)
          if(chat(c.id).protocol===c.protocol)
            run('UPDATE cycles SET menu=NULL,asked=0 WHERE id=? AND rating IS NULL',cycle.id)
        }
      }
    })
    check(external,502,'Falha no envio')
  }
  async function automatic(c,text,action){
    const task=deliver(c,text,null,action)
    pending.add(task)
    try{await task}catch{}finally{pending.delete(task)}
  }
  async function onMessage(m,ctx){
    if(!current(ctx)||(m.fromMe&&!m.fromPhone))return
    let reply
    transaction(()=>{
      const phone=phoneOf(m.phone), external=str(m.id,512)
      // Uma notificação pode chegar antes do lote de histórico. Guarde só a
      // identidade do remetente, sem copiar a mensagem local para o acervo.
      if(!m.fromMe&&(m.name||m.savedName||m.profileName||m.username)){
        archive.ingest([{phone,name:m.name,savedName:m.savedName,profileName:m.profileName,username:m.username}])
      }
      if(get('SELECT 1 FROM messages WHERE accountPhone=active_account() AND direction=? AND external=?',m.fromMe?'out':'in',external))return
      let c=get('SELECT * FROM chats WHERE phone=?',phone)
      if(m.fromMe&&!c)return
      if(!m.fromMe&&flow.survey(c,external,m.media?'':String(m.text||'')))return
      const first=!c||c.status==='closed'
      if(!c)c=open(phone,archive.contactName(phone)||String(m.name||'').slice(0,120),'triagem',null)
      if(!m.fromMe&&c.status==='closed'){
        flow.begin(c)
        resetTransfer(c.id)
        run("UPDATE main.chats SET status='open',closedAt=NULL,ownerId=NULL WHERE id=?",c.id)
      }
      let media=null,text=String(m.text||'').slice(0,65536)
      const a=m.media
      if(a && Buffer.isBuffer(a.data) && a.data.length>0){
        media={id:uuid(),name:String(a.name||'arquivo').slice(0,200),mime:String(a.mime||'application/octet-stream').slice(0,100),size:a.data.length}
        run('INSERT INTO media VALUES(?,?,?)',media.id,c.id,a.data)
      } else if(a) text+=' [Anexo recusado]'
      const now=Date.now(),at=Number.isSafeInteger(m.at)?m.at:now
      const q=m.quoted
      const ref=q?.external&&get('SELECT * FROM messages WHERE chatId=? AND external=? ORDER BY direction=? DESC LIMIT 1',c.id,String(q.external),q.fromMe?'out':'in')
      const meta=ref?quote(ref):q?{id:null,external:q.external||null,authorName:q.fromMe?'Equipe':c.name,
        text:String(q.text||'').slice(0,240),direction:q.fromMe?'out':'in'}:null
      if(m.fromMe){
        run("INSERT INTO messages(accountPhone,id,chatId,at,direction,text,userId,status,media,external,authorName,replyTo,unsigned) VALUES(active_account(),?,?,?,'out',?,NULL,'sent',?,?,'WhatsApp (Aparelho)',?,1)",
          uuid(),c.id,at,text,JSON.stringify(media),external,meta?JSON.stringify(meta):null)
        touch(c.id)
        return
      }
      run("INSERT INTO messages(accountPhone,id,chatId,at,direction,text,userId,status,media,external,authorName,replyTo) VALUES(active_account(),?,?,?,'in',?,NULL,'received',?,?,?,?)",uuid(),c.id,at,text,JSON.stringify(media),external,c.name,meta?JSON.stringify(meta):null)
      touch(c.id)
      const s=settings()
      if(Math.abs(now-at)>300000||wa.status!=='online')return
      const response=s.flowEnabled&&flow.incoming(c,s,first,text,a)
      const hour=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).format(now)
      const away=s.awayEnabled&&now-c.awayAt>=12*3600000&&(hour<s.start||hour>=s.end)
      if(away)run('UPDATE main.chats SET awayAt=? WHERE id=?',now,c.id)
      if(response||away)reply=()=>automatic(c,[away&&s.awayText,response].filter(Boolean).join('\n\n'),response?(first?'welcome':'flow'):'away')
    })
    if(reply)await reply().catch(()=>{})
  }
  const permit=ok=>check(ok,403,'Sem permissão')
  const conflict=(ok,msg='Atendimento indisponível')=>check(ok,409,msg)
  let hashing=0
  async function hash(value,salt){
    check(hashing<3,429,'Tente novamente mais tarde')
    hashing++
    try{return await derive(value,salt,64,options)}finally{hashing--}
  }
  async function action(b,sid,res){
    expireTransfers()
    const a=str(b.action),secure=origin||res.socket.encrypted?'; Secure':''
    const cookie=(id,age)=>res.setHeader('Set-Cookie',cookieName()+'='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+secure)
    if(a==='login'){
      const login=str(b.login,64).toLowerCase()
      const attempt=attempts.get(login)||{count:0,until:Date.now()+60000}
      attempts.set(login,attempt)
      check(++attempt.count<=10,429,'Aguarde um minuto')
      const row=get('SELECT * FROM users WHERE login=? AND active=1',login)
      const result=await hash(strRaw(b.password),row?.salt||uuid())
      check(row&&timingSafeEqual(row.hash,result)&&get('SELECT 1 FROM users WHERE id=? AND salt=? AND active=1',row.id,row.salt),401,'Credenciais inválidas')
      attempts.delete(login)
      sessions.delete(sid)
      sid=uuid()
      sessions.set(sid,{id:row.id,until:Date.now()+28800000})
      cookie(sid,28800)
      audit(row.id,a);broadcast()
      return sid
    }
    let u=session(sid)
    check(u,401,'Sessão expirada')
    if(a==='logout'){
      sessions.delete(sid);cookie('',0);audit(u.id,a);broadcast();return null
    }
    if(['connect','disconnect'].includes(a)){
      permit(u.role==='admin')
      audit(u.id,a)
      try{await channel[a]()}catch{check(false,502,'Falha no canal')}
      broadcast();return sid
    }
    if(a==='recoverMedia'||(a==='history'&&'phone' in b)){
      await archiveApi.action(u,b)
      return sid
    }
    if(a==='editMessage'||a==='deleteMessage'){
      const task=modify(u,{...b,action:a})
      pending.add(task)
      try{await task}finally{pending.delete(task)}
      return sid
    }
    if(a==='history'){
      const c=chat(b.chatId)
      check(c,404);requireChat(u,c)
      const ctx=requireOnline()
      try{await channel.requestHistory(c.phone,archive.oldest(c.phone))}
      catch{requireOnline(ctx);check(false,502,'Falha ao solicitar histórico ao WhatsApp')}
      requireOnline(ctx)
      return sid
    }
    if(a==='send'){
      const c=owned(u,b.chatId)
      check(wa.status==='online',503,'WhatsApp desconectado')
      const task=deliver(c,str(b.text,8192),u.id,a,replyMeta(c.id,b.replyToId),{unsigned:!!b.unsigned})
      pending.add(task)
      try{await task}finally{pending.delete(task)}
      return sid
    }
    if(a==='archiveSend'){
      check(wa.status==='online',503,'WhatsApp desconectado')
      const text=str(b.text,8192)
      const c=resolveArchiveTarget(u,b.phone,b.name||'')
      const task=deliver(c,text,u.id,'send',null,{unsigned:!!b.unsigned})
      pending.add(task)
      try{await task}finally{pending.delete(task)}
      return sid
    }
    if(a==='removeAvatar'){
      transaction(()=>{
        run('DELETE FROM user_photos WHERE userId=?',u.id)
        audit(u.id,'profile')
      })
      return sid
    }
    if(a==='profile'){
      const name=str(b.name,120), jobTitle=str(b.jobTitle??'',120,true)
      check(!/[\r\n*]/.test(name+jobTitle),'Nome e função não podem conter asterisco ou quebra de linha')
      let newSalt=null, newDigest=null
      if(b.newPassword){
        const row=get('SELECT salt,hash FROM users WHERE id=? AND active=1',u.id)
        check(row,401)
        const cur=await hash(strRaw(b.currentPassword??''),row.salt)
        check(timingSafeEqual(row.hash,cur),401,'Senha atual incorreta')
        newSalt=uuid(); newDigest=await hash(password(b.newPassword),newSalt)
        u=session(sid); check(u,401)
      }
      transaction(()=>{
        if(b.signature!==undefined)run('UPDATE users SET signature=? WHERE id=?',validateSignature(b.signature),u.id)
        if(newDigest){
          run('UPDATE users SET name=?,jobTitle=?,salt=?,hash=? WHERE id=?',name,jobTitle,newSalt,newDigest,u.id)
          for(const [key,s] of sessions)if(s.id===u.id&&key!==sid)sessions.delete(key)
        }else{
          run('UPDATE users SET name=?,jobTitle=? WHERE id=?',name,jobTitle,u.id)
        }
        audit(u.id,'profile')
      })
      return sid
    }
    let salt,digest,reply
    if(a==='user'){
      permit(u.role==='admin')
      if(!b.id||b.password){
        salt=uuid();digest=await hash(password(b.password),salt)
        u=session(sid);permit(u?.role==='admin')
      }
    }
    transaction(()=>{
      const admin=u.role==='admin'
      let cid=null
      const sectors=sectorIds()
      if(a==='availability'){
        check(['available','pause','lunch'].includes(b.status))
        sync()
        run('UPDATE users SET availability=? WHERE id=?',b.status,u.id)
      } else if(a==='sector'){
        permit(admin)
        const label=str(b.label,60)
        check(!/[\r\n]/.test(b.label))
        if(sectors.includes(b.id))run('UPDATE sectors SET label=? WHERE id=?',label,b.id)
        else{
          check(sectors.length<20)
          const slug=label.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
          const base=typeof b.id==='string'&&/^[a-z0-9-]{2,32}$/.test(b.id)?b.id:slug.length>=2?slug.slice(0,32):'setor'
          let id=base
          for(let i=2;id==='admin'||sectors.includes(id);i++)id=base.slice(0,31-String(i).length)+'-'+i
          run('INSERT INTO sectors SELECT ?,?,max(ord)+1 FROM sectors',id,label)
        }
      } else if(a==='deleteSector'){
        permit(admin)
        const id=str(b.id)
        check(id!=='triagem',400,'O setor Triagem é obrigatório')
        check(sectors.includes(id))
        conflict(!get("SELECT 1 FROM chats WHERE status='open' AND sector=?",id),'Setor com atendimento aberto')
        for(const t of users()){
          if(t.role==='admin')continue
          const list=t.sectors.filter(x=>x!==id)
          conflict(!t.active||list.length,'Usuário ativo ficaria sem setor')
          run('UPDATE users SET sectors=?,role=? WHERE id=?',JSON.stringify(list),t.role===id?list[0]||'triagem':t.role,t.id)
        }
        run("UPDATE main.chats SET sector='triagem' WHERE id IN (SELECT id FROM chats) AND status='closed' AND sector=?",id)
        const remap=items=>items.map(item=>item.sector===id?{...item,sector:'triagem'}:item)
        const config=settings()
        run('INSERT OR REPLACE INTO config VALUES(1,?)',JSON.stringify({...config,services:remap(config.services)}))
        for(const cycle of all('SELECT id,menu FROM cycles WHERE chatId IN (SELECT id FROM chats) AND menu IS NOT NULL'))
          run('UPDATE cycles SET menu=? WHERE id=?',JSON.stringify(remap(JSON.parse(cycle.menu))),cycle.id)
        run('DELETE FROM shortcuts WHERE sector=?',id)
        run('DELETE FROM sectors WHERE id=?',id)
      } else if(a==='user'){
        const id=b.id?str(b.id):uuid(),name=str(b.name),login=str(b.login,64).toLowerCase()
        const old=get('SELECT * FROM users WHERE id=?',id)
        check((!b.id||old)&&['admin',...sectors].includes(b.role)&&typeof b.active==='boolean')
        const requested=b.role==='admin'?[]:b.sectors===undefined?[b.role]:b.sectors
        if(b.role!=='admin')check(Array.isArray(requested)&&requested.length>0&&requested.length<=20&&requested.every(x=>sectors.includes(x)))
        const list=[...new Set(requested)]
        const role=b.role==='admin'||list.includes(b.role)?b.role:list[0]
        const jobTitle=str(b.jobTitle??old?.jobTitle??'',120,true)
        check(!/[\r\n*]/.test(name+jobTitle))
        conflict(!get('SELECT 1 FROM users WHERE login=? AND id<>?',login,id),'Login em uso')
        conflict(id!==u.id||(b.active&&b.role==='admin'),'Preserve seu acesso administrativo')
        run(`INSERT INTO users(id,name,login,role,active,salt,hash,jobTitle) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
          name=excluded.name,jobTitle=excluded.jobTitle,login=excluded.login,role=excluded.role,active=excluded.active,salt=excluded.salt,hash=excluded.hash`,
          id,name,login,role,+b.active,salt||old.salt,digest||old.hash,jobTitle)
        const signature=b.signature===undefined?(old?.signature??''):validateSignature(b.signature)
        run('UPDATE users SET sectors=?,signature=? WHERE id=?',JSON.stringify(list),signature,id)
        for(const c of all("SELECT id,sector FROM chats WHERE status='open' AND (ownerId=? OR pendingOwnerId=?)",id,id))
          if(!b.active||!visible({role,sectors:list},c))
            run('UPDATE main.chats SET ownerId=NULL,pendingOwnerId=NULL,updatedAt=? WHERE id=?',Date.now(),c.id)
        for(const [key,s] of sessions)if(s.id===id&&key!==sid)sessions.delete(key)
      } else if(a==='settings'){
        permit(admin)
        check(b.settings&&typeof b.settings==='object'&&!Array.isArray(b.settings))
        const s={...settings(),...b.settings}
        check(s&&typeof s.awayEnabled==='boolean'&&[s.start,s.end].every(h=>typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h))&&s.start<s.end)
        const awayText=str(s.awayText??'',4096,!s.awayEnabled)
        const options=validate(s,check,str,sectors)
        if(!options.flowEnabled)run('UPDATE cycles SET menu=NULL WHERE chatId IN (SELECT id FROM chats) AND menu IS NOT NULL')
        run('INSERT OR REPLACE INTO config VALUES(1,?)',JSON.stringify({...options,awayEnabled:s.awayEnabled,awayText,start:s.start,end:s.end}))
      } else if(a==='shortcut'||a==='deleteShortcut'){
        const s=a==='shortcut'?b.shortcut:b
        check(s&&typeof s==='object')
        const id=s.id?str(s.id):uuid()
        if(s.id)permit(visible(u,get('SELECT sector FROM shortcuts WHERE id=?',id)||{}))
        if(a==='deleteShortcut'){
          check(s.id);run('DELETE FROM shortcuts WHERE id=?',id)
        }else{
          check(sectors.includes(s.sector));permit(visible(u,s))
          const key=str(s.key,60)
          conflict(!get('SELECT 1 FROM shortcuts WHERE sector=? AND key=? AND id<>?',s.sector,key,id),'Atalho em uso')
          run('INSERT OR REPLACE INTO shortcuts VALUES(?,?,?,?)',id,s.sector,key,str(s.text,8192))
        }
      } else if(a==='openWhatsapp'){
        const phone=phoneOf(b.phone)
        const existing=get('SELECT * FROM chats WHERE phone=?',phone)
        if(existing){
          requireChat(u,existing)
          cid=existing.id
        }else{
          permit(admin||userSectors(u).includes('triagem'))
          const name=archive.contactName(phone)||str(b.name??'',120,true)||phone
          cid=open(phone,name,'triagem',null).id
        }
      } else if(a==='start'){
        const phone=phoneOf(b.phone)
        conflict(!get('SELECT 1 FROM chats WHERE phone=?',phone),'Contato já cadastrado')
        cid=open(phone,str(b.name??'',120,true),admin?'triagem':u.role,null).id
      } else {
        const c=chat(b.chatId)
        check(c,404,'Conversa não encontrada')
        if(a==='claim')permit(visible(u,c));else requireChat(u,c)
        cid=c.id
        if(a==='claim'){
          permit(!c.pendingOwnerId||c.pendingOwnerId===u.id)
          conflict(run("UPDATE main.chats SET pendingOwnerId=NULL,transferPending=0,ownerId=? WHERE id=? AND ownerId IS NULL AND status='open'",u.id,cid).changes)
          const greeting=flow.claim(c,settings(),identity(u.name,u.jobTitle))
          if(greeting&&wa.status==='online')reply=()=>automatic(c,greeting,'greeting')
        } else if(a==='reopen'){
          conflict(c.status==='closed')
          flow.begin(c)
          resetTransfer(c.id)
          run("UPDATE main.chats SET status='open',closedAt=NULL,ownerId=NULL WHERE id=?",cid)
        } else if(a==='priority'||a==='service'){
          conflict(c.status==='open')
          permit(admin||!c.ownerId||c.ownerId===u.id)
          updateDetails(cid,{[a]:b[a]},a)
        } else if(a==='transfer'||a==='reassign'){
          if(a==='transfer')owned(u,cid)
          else permit(admin)
          conflict(c.status==='open')
          const sector=a==='reassign'&&b.sector===undefined?c.sector:b.sector
          check(sectors.includes(sector))
          const owner=b.ownerId?str(b.ownerId):null
          const target=owner&&users().find(t=>t.id===owner&&t.active&&visible(t,{sector}))
          check(!owner||target)
          const note=str(b.note===undefined?'':b.note,1000,true)
          const waiting=a==='transfer'||!!owner
          run('UPDATE main.chats SET sector=?,ownerId=NULL,pendingOwnerId=?,transferPending=?,transferNote=?,transferBy=?,transferAt=?,transferFromSector=?,transferFromOwnerId=? WHERE id=?',
            sector,owner,+waiting,note||(a==='reassign'?c.transferNote:''),u.id,Date.now(),waiting?c.sector:null,waiting?c.ownerId:null,cid)
          run('UPDATE cycles SET menu=NULL WHERE chatId=? AND closedAt IS NULL',cid)
          if(a==='transfer'){
            updateDetails(cid,b,a)
            if(wa.status==='online')reply=()=>automatic(c,'transferindo seu chamado para o setor responsável, aguarde um momento!','transferNotice')
          }
          const label=sectorList().find(s=>s.id===sector).label
          internal(cid,[(a==='transfer'?'Transferência para ':'Redistribuição para ')+label,target?.name||'fila',a==='transfer'&&b.service,note].filter(Boolean).join(' · '),u)
        } else if(a==='release'||a==='declineTransfer'){
          let sector=c.sector,note,detail
          if(a==='release'){
            owned(u,cid)
            note=str(b.note===undefined?'':b.note,1000,true)
            detail='Devolvido para a fila do setor'+(note?': '+note:'')
          }else{
            conflict(c.status==='open'&&c.transferPending===1)
            permit(admin||!c.pendingOwnerId||c.pendingOwnerId===u.id)
            check(b.mode===undefined||['origin','queue'].includes(b.mode))
            const origin=b.mode!=='queue'&&sectors.includes(c.transferFromSector)
            const reason=str(b.reason===undefined?'':b.reason,500,true)
            if(origin)sector=c.transferFromSector
            detail=(origin?'Transferência devolvida por ':'Liberada na fila por ')+u.name+(reason?': '+reason:'')
            note=origin||reason?detail:c.transferNote
          }
          run('UPDATE main.chats SET sector=?,ownerId=NULL,pendingOwnerId=NULL,transferPending=0,transferNote=?,transferBy=?,transferAt=? WHERE id=?',
            sector,note,u.id,Date.now(),cid)
          internal(cid,detail,u)
        } else {
          owned(u,cid)
          if(a==='close'){
            resetTransfer(cid)
            const prompt=flow.close(c,u.id,settings().flowEnabled&&wa.status==='online')
            if(prompt)reply=()=>automatic(c,prompt,'survey')
          } else if(a==='note')internal(cid,str(b.text,8192),u)
          else if(a==='edit'){
            updateDetails(cid,b,a)
            check(Array.isArray(b.tags)&&b.tags.length<=50)
            run('UPDATE main.chats SET name=?,cpf=?,tags=? WHERE id=?',str(b.name),str(b.cpf,32,true),JSON.stringify(b.tags.map(t=>str(t,60))),cid)
          } else if(a==='record'){
            const r=b.record
            check(r&&['pedido','agenda','daje','protesto'].includes(r.type))
            const id=r.id?str(r.id):uuid()
            if(r.id)check(get('SELECT 1 FROM records WHERE id=? AND chatId=?',id,cid))
            const dueAt=r.dueAt??null
            check(dueAt===null||Number.isSafeInteger(dueAt))
            run('INSERT OR REPLACE INTO records VALUES(?,?,?)',id,cid,JSON.stringify({id,type:r.type,title:str(r.title,256),detail:str(r.detail??'',8192,true),dueAt,status:str(r.status||'open',80)}))
          }else check(false)
        }
        touch(cid)
      }
      audit(u.id,a,cid)
    })
    if(reply)await reply()
    return sid
  }
  function strRaw(value){check(typeof value==='string'&&value.length<=256);return value}
  function updateDetails(cid,b,action){
    if(action==='priority'||'priority' in b){
      check(['normal','legal','urgent'].includes(b.priority))
      run('UPDATE main.chats SET priority=? WHERE id=?',b.priority,cid)
    }
    if(action==='service'||'service' in b){
      const service=str(b.service,100,true)
      if(service||action!=='transfer')
        run('UPDATE cycles SET service=? WHERE id=(SELECT max(id) FROM cycles WHERE chatId=? AND closedAt IS NULL)',service,cid)
    }
  }
  function resetTransfer(id){
    run("UPDATE main.chats SET pendingOwnerId=NULL,transferPending=0,transferNote='',transferBy=NULL,transferAt=NULL,transferFromSector=NULL,transferFromOwnerId=NULL WHERE id=?",id)
  }
  function owned(u,id){
    const c=chat(id)
    check(c,404,'Conversa não encontrada')
    requireChat(u,c)
    permit(u.role==='admin'||c.ownerId===u.id)
    conflict(c.status==='open'&&!c.transferPending,'Atendimento encerrado ou aguardando aceite')
    return c
  }
  const server=tls?require('node:https').createServer(tls):http.createServer()
  function cookieName(){return !origin&&server.address().port===8788?'notare_piloto':'notare'}
  server.on('request',async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'")
    const requestContext=wa
    const json=(status,value)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
      res.end(JSON.stringify(value))
    }
    try{
      const expected=pilotOrigin&&req.socket.encrypted?pilotOrigin:origin||'http://127.0.0.1:'+server.address().port
      permit(req.headers.host===new URL(expected).host)
      if(req.headers.origin||req.method==='POST')permit(req.headers.origin===expected)
      permit(req.headers['sec-fetch-site']!=='cross-site')
      const {pathname:p,searchParams}=new URL(req.url,expected)
      let sid=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName()+'='))?.split('=')[1]
      if(req.method==='POST'&&p==='/api/user-photo'){
        const u=session(sid)
        check(u,401,'Sessão expirada')
        const chunks=[]
        let size=0
        for await(const chunk of req){size+=chunk.length;check(size<=2097152,413,'Foto acima do limite de 2 MiB');chunks.push(chunk)}
        check(size>=16,400,'Imagem inválida')
        const buf=Buffer.concat(chunks)
        const mime=buf[0]===0xff&&buf[1]===0xd8&&buf[2]===0xff?'image/jpeg'
          :buf.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))?'image/png'
          :(buf.length>=12&&buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP'?'image/webp':null)
        check(mime,400,'Use imagem JPEG, PNG ou WebP')
        transaction(()=>{
          run('INSERT OR REPLACE INTO user_photos(userId,data,mime,updatedAt) VALUES(?,?,?,?)',u.id,buf,mime,Date.now())
          audit(u.id,'profile')
        })
        return json(200,state(session(sid)))
      }
      if(req.method==='POST'&&p==='/api/send-media'){
        const u=session(sid)
        check(u,401,'Sessão expirada')
        check(wa.status==='online',503,'WhatsApp desconectado')
        expireTransfers()
        const chatIdParam=searchParams.get('chatId')
        const phoneParam=searchParams.get('phone')
        check(!!chatIdParam||!!phoneParam,400,'Destino obrigatório')
        if(req.headers['x-reply-to']!==undefined)check(chatIdParam)
        if(chatIdParam)owned(u,chatIdParam)
        const chunks=[]
        let size=0
        for await(const chunk of req){size+=chunk.length;chunks.push(chunk)}
        requireOnline(requestContext)
        check(size>0,400,'Arquivo vazio')
        const c=chatIdParam?owned(u,chatIdParam):resolveArchiveTarget(u,phoneParam,searchParams.get('name')||'',true)
        const decodeHeader=h=>{try{return h?decodeURIComponent(String(h)):''}catch{return ''}}
        const mime=String(req.headers['content-type']||'application/octet-stream').slice(0,120)
        const name=decodeHeader(req.headers['x-file-name']).slice(0,200)||'arquivo'
        const caption=decodeHeader(req.headers['x-caption']).slice(0,4096)
        const ptt=req.headers['x-ptt']==='1'
        const task=deliverMedia(c,{data:Buffer.concat(chunks),mime,name,caption,ptt,unsigned:req.headers['x-unsigned']==='1',replyToMeta:replyMeta(c.id,req.headers['x-reply-to'])},u.id)
        pending.add(task)
        try{await task}finally{pending.delete(task)}
        requireOnline(requestContext)
        return json(200,state(session(sid)))
      }
      if(req.method==='POST'&&p==='/api/action'){
        check(/^application\/json(?:;|$)/i.test(req.headers['content-type']||''),415)
        const chunks=[]
        let size=0
        for await(const chunk of req){size+=chunk.length;check(size<=131072,413);chunks.push(chunk)}
        let b
        try{b=JSON.parse(Buffer.concat(chunks).toString())}catch{check(false)}
        check(b&&typeof b==='object')
        const conversation=!['login','logout','connect','disconnect','profile','removeAvatar','availability','sector','user','settings','shortcut','deleteShortcut'].includes(b.action)
        if(conversation&&session(sid))requireOnline(requestContext)
        sid=await action(b,sid,res)
        if(conversation)requireOnline(requestContext)
        return json(200,state(session(sid)))
      }
      check(req.method==='GET',405)
      if(p.startsWith('/api/')){
        const u=session(sid)
        check(u,401,'Entre novamente')
        if(p==='/api/state')return json(200,state(u,str(searchParams.get('q')||'',256,true)))
        if(p!=='/api/events'&&!p.startsWith('/api/user-photo/'))requireOnline()
        if(p==='/api/whatsapp'||p.startsWith('/api/archive-media/')||(p==='/api/history'&&searchParams.has('phone'))){
          await archiveApi.get(u,p,searchParams,res,json)
          return
        }
        if(p==='/api/history'){
          const c=chat(searchParams.get('chatId'))
          check(c,404);requireChat(u,c)
          let page
          try{page=archive.page(c.phone,searchParams.get('before'),100)}
          catch(e){if(e instanceof RangeError)check(false);throw e}
          page.messages=page.messages.filter(m=>m.direction!=='in'||!get('SELECT 1 FROM survey_inputs WHERE external=?',m.external))
          const pendingIds=page.messages.filter(m=>!m.media&&m.recoverable&&m.id).map(m=>m.id)
          if(pendingIds.length)archive.prefetch?.(c.phone,pendingIds,channel)
          return json(200,page)
        }
        if(p==='/api/photo'){
          const authorize=viewer=>{
            if(searchParams.has('phone')){
              check(!searchParams.has('chatId'))
              return archiveApi.photoPhone(viewer,searchParams.get('phone'))
            }
            const c=chat(searchParams.get('chatId'))
            requireChat(viewer,c)
            return c.phone
          }
          const phone=authorize(u)
          res.setHeader('Cache-Control','private, no-store')
          let image
          try{image=await channel.profilePhoto?.(phone)}catch{}
          requireOnline(requestContext)
          const viewer=session(sid)
          check(viewer,401);check(authorize(viewer)===phone,403)
          if(!Buffer.isBuffer(image?.data)||!/^image\/(jpeg|png|webp|gif)$/.test(image.mime)){
            res.writeHead(204);return res.end()
          }
          res.writeHead(200,{'Content-Type':image.mime})
          return res.end(image.data)
        }
        if(p==='/api/events'){
          res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no'})
          streams.set(res,sid)
          res.on('close',()=>{streams.delete(res);if(!stopped)broadcast()})
          broadcast()
          return
        }
        const avatarMatch=p.match(/^\/api\/user-photo\/([\da-f-]+)$/)
        if(avatarMatch){
          const row=get('SELECT data,mime FROM user_photos WHERE userId=?',avatarMatch[1])
          check(row?.data,404)
          res.setHeader('Cache-Control','private, no-store')
          res.setHeader('Content-Type',row.mime)
          return res.end(row.data)
        }
        const match=p.match(/^\/api\/media\/([\da-f-]+)$/)
        check(match,404)
        const row=get('SELECT chatId FROM media WHERE id=? AND chatId IN (SELECT id FROM chats)',match[1])
        check(row,404);requireChat(u,chat(row.chatId))
        const msgRow=get("SELECT media FROM messages WHERE chatId=? AND json_extract(media,'$.id')=?",row.chatId,match[1])
        check(msgRow?.media,404)
        const m=JSON.parse(msgRow.media)
        const inline=/^(image\/(png|jpeg|gif|webp)|application\/pdf|audio\/(mpeg|ogg|mp4|wav|webm)|video\/(mp4|webm))$/.test(String(m.mime||'').split(';')[0].trim().toLowerCase())
        res.setHeader('Content-Type',inline?m.mime:'application/octet-stream')
        res.setHeader('Content-Disposition',(inline?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(m.name.toWellFormed().replace(/[\\/\r\n]/g,'_')))
        return res.end(get('SELECT data FROM media WHERE id=?',m.id).data)
      }
      const file=p==='/'?'/index.html':p
      const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.ico':'image/x-icon'}
      const type=types[path.extname(file)]
      const visual=file.startsWith('/visual/')
      check(type&&/^\/(?:[\w-]+\/)*[\w.-]+$/.test(file)&&(!visual||/\.(css|woff2|js)$/.test(file)),404)
      const filename=path.join(__dirname,visual?'..':'public',file)
      check(fs.existsSync(filename),404)
      res.setHeader('Content-Type',type)
      fs.createReadStream(filename).on('error',()=>res.destroy()).pipe(res)
    }catch(e){
      if(res.headersSent)return res.destroy()
      json(e.codeHTTP||500,{error:e.codeHTTP?e.message:'Erro interno'})
    }
  })
  server.resumePilot=async({pair=false}={})=>{
    if(!pair&&!fs.existsSync(path.join(home,'session','creds.json')))return
    await channel.connect()
  }
  server.pairingReady=()=>wa.status==='connecting'&&Boolean(wa.qr)
  server.channelStatus=()=>wa.status
  server.shutdown=async()=>{
    clearInterval(timer)
    sync()
    for(const res of streams.keys())res.end()
    await new Promise(resolve=>server.close(resolve))
    await Promise.allSettled([...pending])
    stopped=true
    clearTimeout(historyTimer)
    try{await channel.close()}finally{db.close()}
  }
  return server
}
module.exports={createServer}
if(require.main===module){
  const server=createServer()
  server.listen(8787,'127.0.0.1',()=>console.log('Notare http://127.0.0.1:8787'))
  let closing=false
  function shutdown(){if(!closing){closing=true;void server.shutdown()}}
  process.on('SIGTERM',shutdown)
  process.on('SIGINT',shutdown)
}
