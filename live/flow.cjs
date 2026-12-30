'use strict'
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ')
const defaults={
  transferTimeoutMin:0,
  flowEnabled:false,
  welcomeText:'Olá! Evite enviar documentos ou dados bancários. O protocolo é só de atendimento e não formaliza atos. Escolha pelo número ou nome.',
  claimText:'Olá! Sou {nome} e vou dar continuidade ao seu atendimento.',
  services:['Escrituras em geral','Procurações','Inventário e partilha','Divórcio','Firmas e autenticações','Certidões de Notas']
    .map(label=>({label,sector:'notas'})).concat(
      ['Protesto','Certidões de Protesto','Intimação de protesto'].map(label=>({label,sector:'protesto'})),
      ['Acompanhar pedido','Solicitações digitais','Prioridade ou urgência'].map(label=>({label,sector:'triagem'}))
    )
}
const human=/^(0|humano|atendente|falar com (a equipe|um atendente|atendente|humano)|triagem)$/
function validate(s,check,str,sectors){
  check(typeof s.flowEnabled==='boolean'&&Array.isArray(s.services)&&s.services.length&&s.services.length<=30)
  const labels=new Set()
  const services=s.services.map(item=>{
    const label=str(item?.label,100), key=normalize(label)
    check(sectors.includes(item.sector)&&key&&!labels.has(key)&&!/^\d+$/.test(key)&&!human.test(key)&&!/[\r\n]/.test(label))
    labels.add(key)
    return {label,sector:item.sector}
  })
  const claimText=str(s.claimText,2048)
  check(claimText.includes('{nome}')&&claimText.replaceAll('{nome}','x'.repeat(120)).length<=4096)
  const {transferTimeoutMin=0}=s
  check(Number.isInteger(transferTimeoutMin)&&transferTimeoutMin>=0&&transferTimeoutMin<=120)
  return {transferTimeoutMin,flowEnabled:s.flowEnabled,welcomeText:str(s.welcomeText,2048),claimText,services}
}
function createFlow({db,get,all,run,scoped=false}){
  db.exec(`
    CREATE TABLE IF NOT EXISTS cycles(
      id INTEGER PRIMARY KEY AUTOINCREMENT,chatId TEXT NOT NULL,startedAt INTEGER NOT NULL,
      closedAt INTEGER,ownerId TEXT,service TEXT DEFAULT '',menu TEXT,
      asked INTEGER DEFAULT 0,rating INTEGER,legacy TEXT);
    CREATE INDEX IF NOT EXISTS cycles_chat ON cycles(chatId,id);
    CREATE TABLE IF NOT EXISTS survey_inputs(external TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS presence(userId TEXT PRIMARY KEY,loggedMs INTEGER NOT NULL);
  `)
  const protocol=id=>'NT-'+String(id).padStart(8,'0')
  const current=id=>get('SELECT * FROM cycles WHERE chatId=? ORDER BY id DESC LIMIT 1',id)
  function begin(c,legacy=false){
    const closed=legacy&&c.status==='closed'?(c.closedAt||c.updatedAt):null
    const row=run('INSERT INTO cycles(chatId,startedAt,closedAt,ownerId,legacy) VALUES(?,?,?,?,?)',
      c.id,legacy?c.createdAt:Date.now(),closed,legacy?c.ownerId:null,legacy?c.protocol:null)
    c.protocol=protocol(row.lastInsertRowid)
    run('UPDATE main.chats SET protocol=? WHERE id=?',c.protocol,c.id)
  }
  db.exec('BEGIN IMMEDIATE')
  try{
    for(const c of all('SELECT * FROM chats WHERE NOT EXISTS(SELECT 1 FROM cycles WHERE chatId=chats.id)'))begin(c,true)
    db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  function describe(c){
    const rows=all('SELECT id,startedAt,closedAt,ownerId,legacy,service FROM cycles WHERE chatId=? ORDER BY id',c.id)
    c.service=rows.at(-1)?.service||''
    c.legacyProtocol=rows[0]?.legacy||''
    c.protocols=rows.map(({id,startedAt,closedAt,ownerId})=>({
      protocol:protocol(id),startedAt,closedAt,ownerId:closedAt===null?c.ownerId:ownerId
    }))
  }
  function survey(c,external,text){
    if(get('SELECT 1 FROM survey_inputs WHERE external=?',external))return true
    if(c?.status!=='closed'||!/^\d{1,2}$/.test(text.trim()))return false
    const row=current(c.id)
    if(!row?.asked)return false
    run(scoped?'INSERT INTO main.survey_inputs VALUES(active_account(),?)':'INSERT INTO survey_inputs VALUES(?)',external)
    if(/^[1-5]$/.test(text.trim()))run('UPDATE cycles SET rating=? WHERE id=? AND rating IS NULL',Number(text),row.id)
    return true
  }
  function incoming(c,s,first,text,media){
    const row=current(c.id)
    if(first){
      run("UPDATE main.chats SET sector='triagem' WHERE id=?",c.id)
      run('UPDATE cycles SET menu=? WHERE id=?',JSON.stringify(s.services),row.id)
      const lines=s.services.map(({label},i)=>(i+1)+'. '+label)
      return [s.welcomeText,'Protocolo de atendimento '+c.protocol,...lines,'0. Falar com a equipe'].join('\n')
    }
    if(!row.menu||c.ownerId)return
    const key=media?'':normalize(text)
    const services=JSON.parse(row.menu)
    const choice=services.find((o,i)=>key===String(i+1)||key===normalize(o.label))
    const {sector,label}=choice||{sector:'triagem',label:'Triagem humana'}
    run('UPDATE cycles SET service=?,menu=NULL WHERE id=?',label,row.id)
    run('UPDATE main.chats SET sector=? WHERE id=?',sector,c.id)
    return choice?'Pedido registrado para '+label+'. Aguarde o atendimento da equipe.':
      (human.test(key)?'':'Não identifiquei o serviço. ')+'Encaminhei seu pedido para a equipe de triagem.'
  }
  function claim(c,s,name){
    run('UPDATE cycles SET menu=NULL WHERE chatId=? AND closedAt IS NULL',c.id)
    const text=s.claimText.replaceAll('{nome}',()=>name)
    return /continuidade|continuar|prosseguir/i.test(text)?text:text+' Vou dar continuidade ao seu atendimento.'
  }
  function close(c,uid,ask){
    const now=Date.now()
    run("UPDATE main.chats SET status='closed',closedAt=?,ownerId=NULL WHERE id=?",now,c.id)
    run('UPDATE cycles SET closedAt=?,ownerId=?,asked=?,menu=NULL WHERE chatId=? AND closedAt IS NULL',now,c.ownerId||uid,+ask,c.id)
    if(ask)return 'Atendimento encerrado. Protocolo de atendimento '+c.protocol+'. Avaliação opcional: envie uma nota de 1 a 5. Para novo atendimento, escreva uma mensagem de texto.'
  }
  // Um relógio por usuário. Apenas intervalos confirmados ficam em disco.
  const clocks=new Map()
  function sync(streams,sessions,isAvailable=()=>true){
    const now=Date.now(), active=new Map()
    for(const sid of streams.values()){
      const s=sessions.get(sid)
      if(s?.until>now&&isAvailable(s.id))active.set(s.id,Math.max(active.get(s.id)||0,s.until))
    }
    for(const [uid,{start,until}] of clocks){
      const ms=Math.min(now,until,start+50000)-start
      if(ms>0)run(`INSERT INTO presence VALUES(?,?) ON CONFLICT(userId)
        DO UPDATE SET loggedMs=loggedMs+excluded.loggedMs`,uid,ms)
    }
    clocks.clear()
    for(const [uid,until] of active)clocks.set(uid,{start:now,until})
  }
  const userCols=new Set(all('PRAGMA table_info(users)').map(c=>c.name))
  const hasPhotos=!!get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='user_photos'")
  const jobExpr=userCols.has('jobTitle')?"coalesce(u.jobTitle,'')":`''`
  const roleExpr=userCols.has('role')?"coalesce(u.role,'')":`''`
  const activeExpr=userCols.has('active')?'coalesce(u.active,1)':'1'
  const photoJoin=hasPhotos?'LEFT JOIN user_photos up ON up.userId=u.id':''
  const photoExpr=hasPhotos?'up.updatedAt avatarAt':'NULL avatarAt'
  const ranking=()=>all(`SELECT u.id userId,u.name,${jobExpr} jobTitle,${roleExpr} role,${activeExpr} active,${photoExpr},coalesce(p.loggedMs,0) loggedMs,
    count(c.id) finished,count(c.rating) ratingCount,avg(c.rating) ratingAvg
    FROM users u LEFT JOIN presence p ON p.userId=u.id ${photoJoin}
    LEFT JOIN cycles c ON c.ownerId=u.id AND c.closedAt IS NOT NULL AND c.chatId IN (SELECT id FROM chats)
    GROUP BY u.id ORDER BY finished DESC,ratingAvg DESC,u.name`).map(({avatarAt,...r})=>({
      ...r,active:!!r.active,avatarUrl:avatarAt?'/api/user-photo/'+r.userId+'?v='+avatarAt:null
    }))
  return {begin,describe,survey,incoming,claim,close,sync,ranking}
}
module.exports={createFlow,defaults,validate}
