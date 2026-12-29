const $ = q => document.querySelector(q)
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const date = at => new Date(at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Bahia'})
const DEFAULT_SECTORS=[{id:'triagem',label:'Triagem'},{id:'notas',label:'Notas'},{id:'protesto',label:'Protesto'}]
const AVAIL_META={
  available:{label:'Disponível',cls:'avail-ok',dot:'🟢'},
  pause:{label:'Em pausa',cls:'avail-pause',dot:'🟡'},
  lunch:{label:'Almoço',cls:'avail-lunch',dot:'🟠'},
  offline:{label:'Offline',cls:'avail-off',dot:'⚫'}
}
const PRIORITY_LABELS={normal:'Normal',legal:'Prioridade legal',urgent:'Urgente'}
const PRIORITY_ORDER=['normal','legal','urgent']
const tabs = {dashboard:'Início',desk:'Atendimento',ranking:'Ranking',profile:'Usuário',team:'Equipe',config:'Configurações',audit:'Auditoria'}
const svgPaths = {
  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  desk:'<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5Z"/>',
  ranking:'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  profile:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  team:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  config:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  audit:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  paperclip:'<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  mic:'<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>',
  camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  copy:'<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  back:'<path d="m15 18-6-6 6-6"/>',
  more:'<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  up:'<path d="m18 15-6-6-6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  reply:'<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>'
}
const iconSvg = (name, size = 18) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svgPaths[name]||''}</svg>`
const btn = (cmd,label,id='',cls='',extra='') => `<button type="button" class="${cls}" data-do="${cmd}" data-id="${esc(id)}" ${extra}>${label}</button>`
const pressed = x => 'aria-pressed="'+x+'"'
const empty = text => '<div class="empty">'+text+'</div>'
const userObj = id => state?.users.find(u=>u.id===id)
const user = id => userObj(id)?.name || (id?'Usuário':'Fila')
const chat = () => state?.chats.find(c=>c.id===chatId)
const admin = () => state?.me?.role==='admin'
const hasFlowContract = st => typeof st?.settings?.flowEnabled==='boolean'
const hasHistoryContract = c => Array.isArray(c?.protocols)
const hasArchiveContract = st => hasFlowContract(st) || !!st?.chats?.some(hasHistoryContract)
const hasRankingContract = st => Array.isArray(st?.ranking)
const dialog = $('dialog')
let state,chatId,events,context,results,noticeTimer,searchTimer,retry,version=0,busy=false,dirty=false
let view='dashboard',filter='open',mode='send',alerts=false,renderVersion=0
let qSector='',qService='',qPriority='',qSort='recent'
let replyTarget=null
let threadSearchOpen=false,threadSearchQuery='',threadMatchIdx=0
let slashOpen=false,slashIndex=0
let toolsMod=null,toolsModPromise=null
let night=false
try{night=localStorage.getItem('notare.theme')==='night'}catch{}
document.documentElement.classList.toggle('night',night)
let historyModal=null,historyToken=0,returnFocus=null
let archiveModal=null,archiveToken=0,archiveContactToken=0,archiveMsgToken=0,archiveSearchTimer=null,archiveMsgTimer=null
let quickSearchOpen=false
const drafts=new Map()
let pendingFile=null,archivePendingFile=null,recorder=null
const photoCache=new Map()
const PHOTO_TTL=300000
let photoSession=0,photoObserver=null

function sectorList(){
  return Array.isArray(state?.sectors)&&state.sectors.length?state.sectors:DEFAULT_SECTORS
}
function sectorDict(){
  return Object.fromEntries(sectorList().map(s=>[s.id,s.label]))
}
function sectorLabel(id){
  return sectorDict()[id]||id||'Triagem'
}
function roleLabel(role){
  return role==='admin'?'Administração':sectorLabel(role)
}
function roleDict(){
  return {...sectorDict(),admin:'Administração'}
}
function userSectorIds(u){
  if(!u)return []
  const ids=sectorList().map(s=>s.id)
  if(u.role==='admin')return ids
  const list=Array.isArray(u.sectors)?u.sectors.filter(id=>ids.includes(id)):[]
  return list.length?list:[ids.includes(u.role)?u.role:(ids[0]||'triagem')]
}
function userHasSector(u,secId){
  if(!u)return false
  if(u.role==='admin')return true
  return userSectorIds(u).includes(secId)
}
function mySectorDict(){
  if(admin())return sectorDict()
  const dict=sectorDict()
  return Object.fromEntries(userSectorIds(state?.me).map(id=>[id,dict[id]||id]))
}
function userPresenceMeta(u){
  if(!u?.active||u.online===false)return AVAIL_META.offline
  return AVAIL_META[u.availability]||AVAIL_META.available
}
function userOpenCount(u){
  if(typeof u?.openChats==='number')return u.openChats
  return (state?.chats||[]).filter(c=>c.status==='open'&&c.ownerId===u?.id).length
}
function userPendingTransfers(u){
  if(typeof u?.pendingTransfers==='number')return u.pendingTransfers
  return (state?.chats||[]).filter(c=>c.status==='open'&&c.transferPending&&c.pendingOwnerId===u?.id).length
}
function isChatAwaiting(c){
  if(!c||c.status!=='open')return false
  if(typeof c.awaitingReply==='boolean')return c.awaitingReply
  const msgs=(c.messages||[]).filter(m=>m.direction==='in'||(m.direction==='out'&&m.status!=='failed'))
  return msgs.at(-1)?.direction==='in'
}
function chatWaitingSince(c){
  if(!c||c.status!=='open')return null
  if(typeof c.waitingSince==='number'&&c.waitingSince>0)return c.waitingSince
  let since=null
  for(const m of c.messages||[]){
    if(m.direction==='in')since??=m.at
    else if(m.direction==='out'&&m.status!=='failed')since=null
  }
  if(since===null&&!(c.messages||[]).length&&!c.ownerId)since=c.createdAt||null
  return since
}
function formatWaitDuration(ms){
  const mins=Math.max(0,Math.floor(ms/60000))
  if(mins<1)return '<1 min'
  if(mins<60)return mins+' min'
  const h=Math.floor(mins/60),m=mins%60
  if(h<24)return m?`${h}h ${m}m`:`${h}h`
  const d=Math.floor(h/24),rh=h%24
  return rh?`${d}d ${rh}h`:`${d}d`
}
const priorityRank=p=>p==='urgent'?0:p==='legal'?1:2
const canDeclineTransfer=c=>!!c&&c.status==='open'&&!!c.transferPending&&(admin()||c.pendingOwnerId===state?.me?.id||!c.pendingOwnerId)

function identityOf(name,jobTitle){
  const n=String(name||'').trim()
  const j=String(jobTitle||'').trim()
  return j?`${n} - ${j}`:n
}
function signatureOf(u){
  const id=identityOf(u?.name,u?.jobTitle)
  return id?id+':':''
}
function clearPhotos(){
  photoSession++
  photoObserver?.disconnect()
  photoObserver=null
  for(const entry of photoCache.values())if(entry.url)URL.revokeObjectURL(entry.url)
  photoCache.clear()
}
function applyPhotoToDom(id,url){
  if(!url)return
  for(const el of document.querySelectorAll('.avatar[data-photo-chat]')){
    if(el.dataset.photoChat!==id)continue
    let img=el.querySelector('img.avatar-img')
    if(!img){
      img=document.createElement('img')
      img.className='avatar-img'
      img.alt=''
      img.loading='lazy'
      img.onerror=()=>{
        img.remove()
        const cached=photoCache.get(id)
        if(cached?.url===url){
          URL.revokeObjectURL(url)
          photoCache.set(id,{status:'none',url:null,until:Date.now()+PHOTO_TTL})
        }
      }
      el.append(img)
    }
    if(img.src!==url)img.src=url
  }
}
async function loadPhoto(id){
  if(!id||!state)return
  const cached=photoCache.get(id)
  if(cached && cached.until>Date.now()){
    if(cached.status==='ok'&&cached.url)applyPhotoToDom(id,cached.url)
    return
  }
  const sess=photoSession
  photoCache.set(id,{status:'loading',url:cached?.url||null,until:Date.now()+30000})
  try{
    const res=await fetch('/api/photo?chatId='+encodeURIComponent(id),{cache:'no-store'})
    if(sess!==photoSession||!state)return
    if(res.status===401){lock();return}
    if(res.status===404||res.status===204||!res.ok){
      if(cached?.url)URL.revokeObjectURL(cached.url)
      photoCache.set(id,{status:'none',url:null,until:Date.now()+PHOTO_TTL})
      return
    }
    const blob=await res.blob()
    if(sess!==photoSession||!state)return
    if(!blob.size||!blob.type.startsWith('image/')){
      if(cached?.url)URL.revokeObjectURL(cached.url)
      photoCache.set(id,{status:'none',url:null,until:Date.now()+PHOTO_TTL})
      return
    }
    if(cached?.url)URL.revokeObjectURL(cached.url)
    const url=URL.createObjectURL(blob)
    photoCache.set(id,{status:'ok',url,until:Date.now()+PHOTO_TTL})
    applyPhotoToDom(id,url)
  }catch{
    if(sess===photoSession)photoCache.set(id,{status:'none',url:null,until:Date.now()+60000})
  }
}
function observeAvatars(root=document){
  if(!state)return
  const nodes=[...root.querySelectorAll('.avatar[data-photo-chat]')]
  if(!nodes.length)return
  if(!('IntersectionObserver' in window)){
    for(const el of nodes)void loadPhoto(el.dataset.photoChat)
    return
  }
  if(!photoObserver){
    photoObserver=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue
        photoObserver?.unobserve(entry.target)
        void loadPhoto(entry.target.dataset.photoChat)
      }
    },{rootMargin:'80px'})
  }
  for(const el of nodes){
    const id=el.dataset.photoChat
    const cached=photoCache.get(id)
    if(cached && cached.until>Date.now()){
      if(cached.status==='ok'&&cached.url)applyPhotoToDom(id,cached.url)
    }else photoObserver.observe(el)
  }
}
function avatarHtml(c,cls=''){
  const initials=esc((c.name||c.phone||'?').slice(0,2).toUpperCase())
  if(!c.id)return `<span class="avatar ${cls}" aria-hidden="true">${initials}</span>`
  const cached=photoCache.get(c.id)
  const img=cached?.status==='ok'&&cached.url&&cached.until>Date.now()?`<img class="avatar-img" src="${esc(cached.url)}" alt="" loading="lazy">`:''
  return `<span class="avatar ${cls}" data-photo-chat="${esc(c.id)}" aria-hidden="true">${initials}${img}</span>`
}
function userInitials(name){
  const parts=String(name||'').trim().split(/\s+/).filter(Boolean)
  if(!parts.length)return '?'
  if(parts.length===1)return parts[0].slice(0,2).toUpperCase()
  return (parts[0][0]+parts[parts.length-1][0]).toUpperCase()
}
function safeAvatarUrl(url){
  return typeof url==='string' && /^\/(?!\/)/.test(url)?url:''
}
function userAvatarHtml(u,cls=''){
  const initials=esc(userInitials(u?.name||u?.login||'?'))
  const src=safeAvatarUrl(u?.avatarUrl)
  const img=src?`<img class="avatar-img user-avatar-img" src="${esc(src)}" alt="" loading="lazy">`:''
  return `<span class="avatar user-avatar ${cls}" aria-hidden="true">${initials}${img}</span>`
}
async function uploadUserPhoto(file){
  if(busy)throw Error('Aguarde a operação em andamento')
  if(!file||!file.size)throw Error('Selecione uma imagem válida')
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Formato não suportado. Use JPEG, PNG ou WebP.')
  if(file.size>2097152)throw Error('A foto deve ter no máximo 2 MiB.')
  busy=true;version++
  try{
    const res=await fetch('/api/user-photo',{method:'POST',headers:{'Content-Type':file.type},body:file})
    if(res.status===401)lock()
    const data=await res.json()
    if(!res.ok||data.error)throw Error(data.error||'Falha ao enviar foto de perfil')
    receive(data)
    if($('#query').value)dirty=true
    return data
  }finally{
    busy=false
    if(dirty&&state){dirty=false;refresh()}
  }
}
function authorOf(m,c,imported=false){
  const snap=typeof m.authorName==='string'?m.authorName.trim():''
  const job=typeof m.authorJobTitle==='string'?m.authorJobTitle.trim():''
  if(m.direction==='note')return snap||(m.userId?user(m.userId):'Equipe')
  if(m.direction==='in')return snap||c?.name||c?.phone||'Cliente'
  if(snap){
    if(snap==='Atendimento automático')return snap
    return job?identityOf(snap,job):snap
  }
  if(m.userId)return user(m.userId)
  return imported?'WhatsApp da unidade':'Atendimento automático'
}
function copyText(text,label='Protocolo'){
  if(!text)return
  const done=()=>notice(label+' copiado: '+text)
  if(navigator.clipboard?.writeText){
    navigator.clipboard.writeText(text).then(done).catch(()=>fallbackCopy(text,done))
  }else fallbackCopy(text,done)
}
function fallbackCopy(text,done){
  const ta=document.createElement('textarea')
  ta.value=text
  ta.setAttribute('readonly','')
  ta.style.position='fixed'
  ta.style.opacity='0'
  document.body.append(ta)
  ta.select()
  try{if(document.execCommand('copy'))done();else notice(text+' — copie manualmente')}
  catch{notice(text+' — copie manualmente')}
  finally{ta.remove()}
}
function stopRecording(discard=true){
  if(!recorder)return
  const active=recorder
  recorder=null
  clearInterval(active.timer)
  active.discard=discard
  try{if(active.mr.state!=='inactive')active.mr.stop()}catch{}
  for(const track of active.stream?.getTracks?.()||[])try{track.stop()}catch{}
  renderComposerBars()
}
function formatRecTime(ms){
  const s=Math.max(0,Math.floor(ms/1000))
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
}
function renderComposerBars(){
  const mainReply=$('#compose-reply')
  if(mainReply){
    if(mode==='send'&&replyTarget){
      mainReply.innerHTML=`<div class="reply-bar"><div class="reply-bar-info"><small>Respondendo a <strong>${esc(replyTarget.authorName||'Mensagem')}</strong></small><span>${esc(replyTarget.text||'Anexo')}</span></div>${btn('clearReply','×','','reply-close','aria-label="Cancelar resposta" title="Cancelar resposta"')}</div>`
    }else mainReply.innerHTML=''
  }
  const mainAttach=$('#compose-attach')
  if(mainAttach){
    if(recorder&&recorder.scope==='main'){
      mainAttach.innerHTML=`<div class="rec-bar"><span class="rec-dot"></span><span>Gravando áudio…</span><span class="rec-time" id="rec-elapsed">${formatRecTime(Date.now()-recorder.startedAt)}</span>${btn('recSend','Enviar áudio','','primary')}${btn('recCancel','Cancelar')}</div>`
    }else if(pendingFile){
      mainAttach.innerHTML=`<div class="attach-chip"><span>${iconSvg('paperclip')} ${esc(pendingFile.name)}${formatSize(pendingFile.size)}</span>${btn('clearAttach','Remover','main')}</div>`
    }else mainAttach.innerHTML=''
  }
  const archAttach=$('#archive-attach')
  if(archAttach){
    if(recorder&&recorder.scope==='archive'){
      archAttach.innerHTML=`<div class="rec-bar"><span class="rec-dot"></span><span>Gravando áudio…</span><span class="rec-time" id="rec-elapsed">${formatRecTime(Date.now()-recorder.startedAt)}</span>${btn('recSend','Enviar áudio','','primary')}${btn('recCancel','Cancelar')}</div>`
    }else if(archivePendingFile){
      archAttach.innerHTML=`<div class="attach-chip"><span>${iconSvg('paperclip')} ${esc(archivePendingFile.name)}${formatSize(archivePendingFile.size)}</span>${btn('clearAttach','Remover','archive')}</div>`
    }else archAttach.innerHTML=''
  }
  const mainTa=$('#compose textarea')
  if(mainTa)mainTa.required=!pendingFile
  const archTa=$('#archive-compose textarea')
  if(archTa)archTa.required=!archivePendingFile
}
async function startRecording(scope){
  if(recorder){stopRecording(true);return}
  if(!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder==='undefined'){
    notice('Gravação de áudio indisponível neste navegador. Você pode anexar um arquivo de áudio pelo botão de anexo.')
    return
  }
  let stream
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true})
  }catch{
    notice('Permissão de microfone negada ou indisponível. Você também pode enviar um arquivo de áudio pelo botão de anexo.')
    return
  }
  const preferred=['audio/ogg;codecs=opus','audio/webm;codecs=opus','audio/webm','audio/mp4']
  const mimeType=preferred.find(t=>{try{return MediaRecorder.isTypeSupported(t)}catch{return false}})||''
  const chunks=[]
  let mr
  try{mr=mimeType?new MediaRecorder(stream,{mimeType}):new MediaRecorder(stream)}
  catch{for(const t of stream.getTracks())t.stop();notice('Não foi possível iniciar o gravador de áudio.');return}
  const rec={scope,stream,mr,chunks,startedAt:Date.now(),discard:false,mime:mimeType||mr.mimeType||'audio/webm'}
  rec.timer=setInterval(()=>{
    const el=$('#rec-elapsed')
    if(el)el.textContent=formatRecTime(Date.now()-rec.startedAt)
  },500)
  mr.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)}
  mr.onstop=async()=>{
    for(const t of stream.getTracks())try{t.stop()}catch{}
    clearInterval(rec.timer)
    if(rec.discard||!chunks.length)return
    const blob=new Blob(chunks,{type:rec.mime})
    if(blob.size>10485760){notice('Áudio acima do limite de 10 MiB.');return}
    const ext=rec.mime.includes('ogg')?'ogg':rec.mime.includes('mp4')?'m4a':'webm'
    const file=new File([blob],'audio-'+Date.now()+'.'+ext,{type:rec.mime})
    try{
      if(scope==='archive'&&archiveModal?.selected){
        const caption=$('#archive-compose textarea')?.value?.trim()||''
        await uploadMedia({phone:archiveModal.selected.phone,name:archiveModal.selected.name||'',file,caption,ptt:true})
        if($('#archive-compose'))$('#archive-compose').reset()
        await loadArchiveMessages(false,'bottom')
      }else if(chatId){
        const caption=$('#compose textarea')?.value?.trim()||''
        await uploadMedia({chatId,file,caption,ptt:true,replyToId:replyTarget?.id||''})
        replyTarget=null
        if($('#compose'))$('#compose').reset()
        drafts.delete(chatId+':send')
        renderComposerBars()
        $('#history').scrollTop=$('#history').scrollHeight
      }
      notice('Áudio enviado')
    }catch(e){notice(e.message||'Falha ao enviar áudio')}
  }
  recorder=rec
  mr.start(250)
  renderComposerBars()
}
async function uploadMedia({chatId:cid='',phone='',name='',file,caption='',ptt=false,replyToId=''}){
  if(busy)throw Error('Aguarde a operação em andamento')
  if(!file||!file.size)throw Error('Selecione um arquivo válido')
  if(file.size>10485760)throw Error('Arquivo acima do limite de 10 MiB')
  busy=true;version++
  try{
    const params=new URLSearchParams()
    if(cid)params.set('chatId',cid)
    else{params.set('phone',phone);if(name)params.set('name',name)}
    const headers={'Content-Type':file.type||'application/octet-stream','X-File-Name':encodeURIComponent(file.name||'arquivo')}
    if(caption)headers['X-Caption']=encodeURIComponent(caption)
    if(ptt)headers['X-Ptt']='1'
    if(cid&&replyToId)headers['X-Reply-To']=replyToId
    const res=await fetch('/api/send-media?'+params.toString(),{method:'POST',headers,body:file})
    if(res.status===401)lock()
    const data=await res.json()
    if(!res.ok||data.error)throw Error(data.error||'Falha ao enviar anexo')
    receive(data)
    if($('#query').value)dirty=true
    return data
  }finally{
    busy=false
    if(dirty&&state){dirty=false;refresh()}
  }
}
function closeHistory(){
  historyToken++
  historyModal=null
}
function closeArchive(){
  archiveToken++
  archiveContactToken++
  archiveMsgToken++
  clearTimeout(archiveSearchTimer)
  clearTimeout(archiveMsgTimer)
  archivePendingFile=null
  if(recorder?.scope==='archive')stopRecording(true)
  archiveModal=null
}
function notice(text){
  const el=$('#notice')
  if(!el)return
  el.textContent=text
  try{if(!el.matches(':popover-open')) el.showPopover()}catch{}
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>{try{if(el.matches(':popover-open'))el.hidePopover()}catch{}},4500)
}
function lock(){
  events?.close()
  events=state=chatId=results=null
  dirty=false
  pendingFile=null
  archivePendingFile=null
  replyTarget=null
  threadSearchOpen=false
  threadSearchQuery=''
  threadMatchIdx=0
  slashOpen=false
  slashIndex=0
  qSector='';qService='';qPriority='';qSort='recent'
  drafts.clear()
  stopRecording(true)
  quickSearchOpen=false
  closeHistory()
  closeArchive()
  clearPhotos()
  returnFocus=null
  $('aside').classList.remove('expanded')
  $('#menu').setAttribute('aria-expanded','false')
  $('#desk').classList.remove('active')
  delete $('#history').dataset.id
  alerts=false
  context?.close()
  context=null
  version++
  clearTimeout(retry)
  clearTimeout(searchTimer)
  dialog.classList.remove('wide','archive-dialog')
  dialog.close()
  dialog.replaceChildren()
  $('#shell').hidden=true
  $('#login').hidden=false
  $('#query').value=''
  $('#credentials').reset()
  for(const q of ['header','footer','#list','#history','#page','#profile','nav','#connection','#filters']) $(q).replaceChildren()
  $('#q-subfilters')?.remove()
  $('#thread-banners')?.remove()
  delete $('nav').dataset.key
  delete $('#profile').dataset.key
  $('#page').classList.remove('tools-page','ranking-page')
  $('#queue .icon-btn')?.remove()
  view='dashboard';filter='open';mode='send'
}
async function request(body,q){
  const res=await fetch(body?'/api/action':'/api/state'+(q?'?q='+encodeURIComponent(q):''),{
    cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  })
  if(res.status===401) lock()
  const data=await res.json()
  if(!res.ok || data.error) throw Error(data.error || 'Falha na solicitação')
  return data
}
async function fetchHistoryPage({chatId:cid='',phone='',before='',q=''}){
  const params=new URLSearchParams()
  if(phone)params.set('phone',phone)
  else if(cid)params.set('chatId',cid)
  if(before)params.set('before',before)
  if(q)params.set('q',q)
  const res=await fetch('/api/history?'+params.toString(),{cache:'no-store'})
  if(res.status===401){lock();throw Error('Sessão expirada')}
  let data=null
  try{data=await res.json()}catch{}
  if(!res.ok || data?.error) throw Error(data?.error || (res.status===404?'Histórico indisponível nesta versão do servidor':'Não foi possível carregar o histórico'))
  return {messages:Array.isArray(data?.messages)?data.messages:[],nextBefore:typeof data?.nextBefore==='string'&&data.nextBefore?data.nextBefore:null}
}
async function fetchArchiveContacts(q='',offset=0){
  const params=new URLSearchParams({q,offset:String(offset)})
  const res=await fetch('/api/whatsapp?'+params.toString(),{cache:'no-store'})
  if(res.status===401){lock();throw Error('Sessão expirada')}
  let data=null
  try{data=await res.json()}catch{}
  if(!res.ok || data?.error) throw Error(data?.error || (res.status===404?'Acervo do WhatsApp indisponível nesta versão do servidor':'Não foi possível carregar o acervo'))
  return {contacts:Array.isArray(data?.contacts)?data.contacts:[],more:!!data?.more}
}
function ping(text){
  if(!alerts)return
  if(context){
    const tone=context.createOscillator(),gain=context.createGain()
    gain.gain.value=.06
    tone.connect(gain).connect(context.destination)
    tone.start();tone.stop(context.currentTime+.18)
  }
  if(window.Notification?.permission==='granted'){
    try{new Notification('Notare',{body:text,tag:'notare'})}catch{}
  }
}
function receive(data,external=false){
  if(!data.me)return lock()
  if(state && state.me.id!==data.me.id) lock()
  if(state){
    const old=new Map(state.chats.map(c=>[c.id,c]))
    if(state.wa.status==='online' && data.wa.status!=='online'){
      notice('WhatsApp desconectado')
      ping('WhatsApp desconectado')
    }
    if(external){
      for(const c of data.chats){
        if(c.status!=='open')continue
        const prev=old.get(c.id)
        if((!c.ownerId || c.ownerId===data.me.id) && (!prev || prev.ownerId!==c.ownerId || prev.sector!==c.sector || prev.pendingOwnerId!==c.pendingOwnerId || c.messages.slice(prev.messages.length).some(m=>m.direction==='in'))){
          ping('Novo atendimento ou mensagem pendente')
          break
        }
      }
    }
    if(state.me.role!==data.me.role){
      closeHistory()
      closeArchive()
      dialog.classList.remove('wide','archive-dialog')
      dialog.close()
      $('#page').replaceChildren()
    }
  }
  const editing=external && state?.me.role===data.me.role && (view==='dashboard'||view==='ranking') && $('#page')?.contains(document.activeElement) && ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)
  state=data
  if(!events){
    events=new EventSource('/api/events')
    events.onmessage=refresh
    events.onopen=refresh
    events.onerror=()=>{if(state)$('#connection').textContent='Reconectando…'}
  }
  $('#login').hidden=true
  $('#shell').hidden=false
  if(chatId && !chat()){
    chatId=null
    pendingFile=null
    if(recorder?.scope==='main')stopRecording(true)
    closeHistory()
    if(!archiveModal){
      dialog.classList.remove('wide','archive-dialog')
      dialog.close()
    }
  }
  if(historyModal && (!state.chats.some(c=>c.id===historyModal.chatId) || !hasHistoryContract(state.chats.find(c=>c.id===historyModal.chatId)))){
    closeHistory()
    dialog.classList.remove('wide','archive-dialog')
    dialog.close()
  }
  if(archiveModal && !admin() && archiveModal.selected && !state.chats.some(c=>c.phone===archiveModal.selected.phone)){
    closeArchive()
    dialog.classList.remove('wide','archive-dialog')
    dialog.close()
  }
  render(editing)
  if(historyModal && dialog.open) renderHistoryBody('keep')
  if(archiveModal && dialog.open){
    renderArchiveContacts()
    renderArchiveDetail('keep')
  }
}
async function refresh(){
  if(busy){dirty=true;return}
  clearTimeout(retry)
  const v=++version
  try{
    const data=await request()
    if(v!==version)return
    receive(data,true)
    await search()
  }catch(e){
    if(v!==version)return
    notice(e.message)
    retry=setTimeout(refresh,5000)
  }
}
async function search(){
  const q=$('#query').value.trim(),v=version
  if(!state || !q){results=null;return}
  try{
    const data=await request(null,q)
    if(v===version && q===$('#query').value.trim()){
      results=new Set(data.chats.map(c=>c.id))
      queue()
    }
  }catch(e){notice(e.message)}
}
$('#query').oninput=()=>{
  clearTimeout(searchTimer)
  results=null
  if(!$('#query').value.trim())queue()
  else searchTimer=setTimeout(search,260)
}
async function act(body){
  if(busy)throw Error('Aguarde a operação em andamento')
  busy=true;version++
  try{
    const data=await request(body)
    if(body.action==='logout'){lock();return data}
    if(body.action==='start'){
      chatId=data.chats.find(c=>c.phone===body.phone)?.id
      mode='send';filter='open';results=null;$('#query').value=''
    }
    if(body.action==='login'){$('#credentials').reset();view='dashboard'}
    receive(data)
    if($('#query').value) dirty=true
    return data
  }finally{
    busy=false
    if(dirty && state){dirty=false;refresh()}
  }
}
function openChat(id){
  if(chatId!==id){
    const curTa=$('#compose textarea')
    if(chatId&&curTa)drafts.set(chatId+':'+mode,curTa.value)
    pendingFile=null
    replyTarget=null
    threadSearchOpen=false
    threadSearchQuery=''
    threadMatchIdx=0
    slashOpen=false
    slashIndex=0
    if(recorder?.scope==='main')stopRecording(true)
    mode='send'
    if(historyModal && historyModal.chatId!==id)closeHistory()
  }
  chatId=id
  if(id){
    const target=state?.chats.find(c=>c.id===id)
    if(target){
      if(target.status==='closed'&&filter!=='closed')filter='closed'
      else if(target.status==='open'&&filter==='closed')filter='open'
    }
  }
  navigate('desk')
}
function navigate(next){
  closeHistory()
  closeArchive()
  quickSearchOpen=false
  dialog.classList.remove('wide','archive-dialog')
  dialog.close()
  $('aside').classList.remove('expanded')
  $('#menu').setAttribute('aria-expanded','false')
  if(view!==next)$('#page').replaceChildren()
  view=next
  render()
}
function deskPendingCount(st){
  if(!Array.isArray(st?.chats))return 0
  let count=0
  for(const c of st.chats){
    if(c.status!=='open')continue
    if(!c.ownerId){count++;continue}
    const msgs=(c.messages||[])
      .filter(m=>m.direction==='in'||(m.direction==='out'&&m.userId&&!['failed','error','pending'].includes(m.status)))
      .sort((a,b)=>(Number(a.at)||0)-(Number(b.at)||0))
    if(msgs.at(-1)?.direction==='in')count++
  }
  return count
}
function applyToolsRender(mod){
  const page=$('#page')
  const scroller=page.querySelector('.nt-tools')||page
  const prevScroll=scroller.scrollTop||0
  const active=document.activeElement
  const focusAttrs=['data-rank-page','data-rank-sort','data-dash-desk','data-dash-nav','data-dash-action','data-open-chat']
  let focusKey=null
  if(active&&page.contains(active)){
    if(active.id)focusKey={type:'id',val:active.id}
    else if(active.dataset?.do)focusKey={type:'do',cmd:active.dataset.do,id:active.dataset.id||''}
    else{
      const attr=focusAttrs.find(a=>active.hasAttribute(a))
      if(attr)focusKey={type:'attr',attr,val:active.getAttribute(attr)||''}
    }
  }
  mod.render(page,{
    state,act,openChat,navigate,view,chatId,
    openDesk:(nextFilter='open')=>{
      filter=['open','waiting','unanswered','mine','closed'].includes(nextFilter)?nextFilter:'open'
      navigate('desk')
    },
    openNew:()=>{click('start').catch(e=>notice(e.message))},
    openArchive:()=>openArchiveDialog(null)
  })
  const nextScroller=page.querySelector('.nt-tools')||page
  if(prevScroll&&nextScroller)nextScroller.scrollTop=prevScroll
  if(focusKey&&(!document.activeElement||document.activeElement===document.body)){
    let target=null
    if(focusKey.type==='id')target=page.querySelector('#'+CSS.escape(focusKey.val))
    else if(focusKey.type==='attr')target=page.querySelector(`[${focusKey.attr}="${CSS.escape(focusKey.val)}"]`)
    else if(focusKey.type==='do')target=page.querySelector(`[data-do="${CSS.escape(focusKey.cmd)}"][data-id="${CSS.escape(focusKey.id)}"]`)
    if(target&&!target.disabled){try{target.focus({preventScroll:true})}catch{}}
  }
}
function renderToolsPage(n){
  if(toolsMod){
    try{applyToolsRender(toolsMod)}
    catch{notice('Falha ao carregar tela')}
    return
  }
  toolsModPromise??=import('./tools/index.js').then(m=>(toolsMod=m)).catch(err=>{toolsModPromise=null;throw err})
  toolsModPromise.then(mod=>{
    if(n===renderVersion&&state&&(view==='dashboard'||view==='ranking'))applyToolsRender(mod)
  }).catch(()=>{if(n===renderVersion)notice('Falha ao carregar tela')})
}
function render(editing=false){
  const n=++renderVersion
  if(!admin() && ['audit','config'].includes(view))view='dashboard'
  if(view==='ranking' && !hasRankingContract(state))view='dashboard'
  if(!(view in tabs))view='dashboard'
  const wa=state.wa
  $('#connection').className=wa.status
  $('#connection').textContent={online:'WhatsApp online',offline:'Desconectado',connecting:'Conectando…'}[wa.status]||'Sem conexão'
  const pending=deskPendingCount(state)
  const navHtml=Object.entries(tabs).map(([id,label])=>{
    if(!admin() && ['audit','config'].includes(id))return ''
    if(id==='ranking' && !hasRankingContract(state))return ''
    const badge=id==='desk'&&pending>0?`<span class="nav-count" aria-label="${pending} pendentes">${pending>99?'99+':pending}</span>`:''
    return btn('view',`${iconSvg(id)}<span class="nav-label">${label}</span>${badge}`,id,'',pressed(id===view))
  }).join('')
  if($('nav').dataset.key!==navHtml){$('nav').innerHTML=navHtml;$('nav').dataset.key=navHtml}
  const curAvail=['available','pause','lunch'].includes(state.me.availability)?state.me.availability:'available'
  const meSectorsText=state.me.role==='admin'?'Administração':userSectorIds(state.me).map(sectorLabel).join(', ')
  const availHtml=`<div class="avail-row"><span class="status-dot ${curAvail}" aria-hidden="true"></span><select class="avail-select" data-avail aria-label="Status de disponibilidade"><option value="available"${curAvail==='available'?' selected':''}>Disponível</option><option value="pause"${curAvail==='pause'?' selected':''}>Em pausa</option><option value="lunch"${curAvail==='lunch'?' selected':''}>Almoço</option></select></div>`
  const profHtml=`<div class="row profile-card-head">${userAvatarHtml(state.me,'avatar-sm')}<div class="summary"><strong>${esc(state.me.name)}</strong><small>${state.me.jobTitle?esc(state.me.jobTitle)+' · ':''}${esc(meSectorsText)}</small></div></div>${availHtml}<div class="wrap">${btn('alerts',alerts?'Som ativo':'Alertas','', '',pressed(alerts))}${btn('theme',iconSvg(night?'sun':'moon'),'','icon-btn','aria-label="Alternar tema claro e escuro" title="Alternar tema claro e escuro"')}${btn('logout','Sair')}</div>`
  if($('#profile').dataset.key!==profHtml){$('#profile').innerHTML=profHtml;$('#profile').dataset.key=profHtml}
  const qHead=$('#queue>.row')
  if(qHead){
    let eye=qHead.querySelector('[data-do="archive"]')
    if(hasArchiveContract(state)){
      if(!eye){
        const startBtn=qHead.querySelector('[data-do="start"]')
        const tmp=document.createElement('div')
        tmp.innerHTML=btn('archive',iconSvg('eye'),'','icon-btn','aria-label="Acervo do WhatsApp" title="Acervo do WhatsApp"')
        qHead.insertBefore(tmp.firstElementChild,startBtn)
      }
    }else eye?.remove()
  }
  const isTool=view==='dashboard' || view==='ranking'
  $('#desk').hidden=view!=='desk'
  $('#page').hidden=view==='desk'
  $('#page').classList.toggle('tools-page',isTool)
  $('#page').classList.toggle('ranking-page',view==='ranking')
  if(view==='desk'){queue();thread();return}
  if(isTool){
    if(editing)return
    renderToolsPage(n)
  }else management()
}
function pendingBadge(c){
  if(c.status!=='open'||c.ownerId||!c.transferPending)return ''
  if(c.pendingOwnerId===state.me.id)return '<span class="pend-pill mine">Aceite pendente · para você</span>'
  if(c.pendingOwnerId)return `<span class="pend-pill">Aguardando aceite · ${esc(user(c.pendingOwnerId))}</span>`
  return '<span class="pend-pill">Transferida para a fila · aguarda aceite</span>'
}
function priorityBadge(c){
  if(c.priority==='urgent')return '<span class="prio-pill urgent">Urgente</span>'
  if(c.priority==='legal')return '<span class="prio-pill legal">Prioridade legal</span>'
  return ''
}
function waitBadge(c){
  if(c.status!=='open')return ''
  if(isChatAwaiting(c)){
    const since=chatWaitingSince(c)||c.updatedAt||c.createdAt||Date.now()
    const diff=Math.max(0,Date.now()-since)
    const sev=diff>=30*60000?' danger':diff>=15*60000?' warn':''
    return `<span class="wait-pill${sev}" data-wait-since="${since}">Aguardando · ${formatWaitDuration(diff)}</span>`
  }
  if(c.ownerId)return '<span class="wait-pill calm">Aguardando cliente</span>'
  return ''
}
function ensureSubfilters(){
  let box=$('#q-subfilters')
  if(!box){
    box=document.createElement('div')
    box.id='q-subfilters'
    box.className='q-subfilters'
    $('#filters')?.after(box)
  }
  const sDict=sectorDict()
  if(qSector&&!(qSector in sDict))qSector=''
  const showSector=admin()||userSectorIds(state.me).length>1
  const services=[...new Set(state.chats.map(c=>String(c.service||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'))
  if(qService&&!services.includes(qService))qService=''
  const sectorHtml=showSector?`<select id="q-sector" aria-label="Filtrar por setor">${options({'':'Setor',...sDict},qSector)}</select>`:''
  const serviceHtml=`<select id="q-service" aria-label="Filtrar por assunto">${options({'':'Assunto',...Object.fromEntries(services.map(s=>[s,s]))},qService)}</select>`
  const prioHtml=`<select id="q-priority" aria-label="Filtrar por prioridade">${options({'':'Prioridade',urgent:'Urgente',legal:'Prioridade legal',normal:'Normal'},qPriority)}</select>`
  const sortHtml=btn('toggleSort',qSort==='wait'?'Mais tempo esperando':'Mais recentes','','q-sort-btn',pressed(qSort==='wait'))
  const nextHtml=sectorHtml+serviceHtml+prioHtml+sortHtml
  if(box.dataset.key!==nextHtml){
    box.innerHTML=nextHtml
    box.dataset.key=nextHtml
  }
}
function queue(){
  ensureSubfilters()
  const groups={open:'Abertas',waiting:'Fila',unanswered:'Sem resposta',mine:'Minhas',closed:'Encerradas'}
  const base=state.chats.filter(c=>
    (!results||results.has(c.id))&&
    (!qSector||c.sector===qSector)&&
    (!qService||String(c.service||'').trim()===qService)&&
    (!qPriority||(c.priority||'normal')===qPriority)
  )
  const list=id=>base.filter(c=>{
    if(id==='closed')return c.status==='closed'
    if(c.status!=='open')return false
    if(id==='open')return true
    if(id==='waiting')return !c.ownerId
    if(id==='unanswered')return isChatAwaiting(c)
    if(id==='mine')return c.ownerId===state.me.id||(c.transferPending&&c.pendingOwnerId===state.me.id)
    return true
  })
  const shown=list(filter)
  if(qSort==='wait'){
    shown.sort((a,b)=>{
      const dp=priorityRank(a.priority)-priorityRank(b.priority)
      if(dp!==0)return dp
      const wa=chatWaitingSince(a),wb=chatWaitingSince(b)
      if(wa!==null&&wb!==null&&wa!==wb)return wa-wb
      if(wa!==null&&wb===null)return -1
      if(wa===null&&wb!==null)return 1
      return (b.updatedAt||0)-(a.updatedAt||0)
    })
  }else{
    shown.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))
  }
  $('#filters').innerHTML=Object.entries(groups).map(([id,label])=>btn('filter',label+' '+list(id).length,id,'',pressed(filter===id))).join('')
  $('#list').innerHTML=shown.map(c=>{
    const m=c.messages.at(-1)
    const svc=typeof c.service==='string'&&c.service.trim()?`<span class="svc-pill">${esc(c.service.trim())}</span>`:''
    const prio=priorityBadge(c)
    const wait=waitBadge(c)
    const pend=pendingBadge(c)
    const badges=prio+wait+pend+svc
    const preview=m?.deletedAt?'Mensagem apagada':m?.direction==='note'?'Nota interna':m?.text||m?.media?.name||c.phone
    return btn('chat',`${avatarHtml(c)}<span class="summary"><strong>${esc(c.name||c.phone)}</strong>
      <small>${esc(sectorLabel(c.sector))} · ${esc(user(c.ownerId))} · ${date(c.updatedAt)}</small>
      ${badges?`<span class="q-badges">${badges}</span>`:''}
      <small>${typing(c)||esc(preview)}</small></span>`,c.id,'row',pressed(c.id===chatId))
  }).join('')||empty('Nenhuma conversa nesta lista.')
  observeAvatars($('#list'))
}
function typing(c){return state.wa.typing?.includes(c.phone)?'<span class="typing">Digitando…</span>':''}
const canClaim=c=>c.status==='open' && !c.ownerId && (!c.pendingOwnerId || c.pendingOwnerId===state.me.id)
const editable=c=>c.status==='open' && !c.transferPending && (admin()||c.ownerId===state.me.id)
function safeMediaUrl(a){
  if(!a)return ''
  if(typeof a.url==='string' && /^\/(?!\/)/.test(a.url))return a.url
  if(a.id)return '/api/media/'+encodeURIComponent(a.id)
  return ''
}
function formatSize(size){
  const n=Number(size)
  return Number.isFinite(n)&&n>0?' · '+Math.max(1,Math.ceil(n/1024))+' KB':''
}
function vcardHtml(text){
  const raw=String(text||'').trim()
  if(!raw)return '<div class="vcard-box"><strong>Cartão de contato</strong><small>Sem detalhes legíveis</small></div>'
  const lines=raw.split(/\r?\n/).map(l=>l.trim()).filter(Boolean)
  const fn=lines.find(l=>/^FN[:;]/i.test(l))?.replace(/^FN[^:]*:/i,'').trim()
  const tels=lines.filter(l=>/^TEL[:;]/i.test(l)).map(l=>l.replace(/^TEL[^:]*:/i,'').trim()).filter(Boolean)
  if(fn||tels.length){
    return `<div class="vcard-box"><strong>Cartão de contato · ${esc(fn||'Contato')}</strong>${tels.map(t=>`<small class="mono">${esc(t)}</small>`).join('')}</div>`
  }
  return `<div class="vcard-box"><strong>Cartão de contato</strong><p>${esc(raw)}</p></div>`
}
function mediaHtml(a,kind='',text=''){
  const isContact=kind==='contact'||kind==='vcard'||(a&&/vcard/i.test(String(a.mime||'')))
  let out=isContact?vcardHtml(text):''
  if(!a)return out
  const src=safeMediaUrl(a)
  if(!src)return out
  const mime=String(a.mime||'').split(';')[0].trim().toLowerCase()
  const name=a.name||'anexo'
  let preview=''
  if(/^image\/(png|jpeg|jpg|gif|webp)$/i.test(mime))preview=`<img loading="lazy" src="${esc(src)}" alt="${esc(name)}">`
  else if(mime.startsWith('audio/'))preview=`<div class="audio-wrap"><audio controls preload="none" src="${esc(src)}"></audio><button type="button" class="audio-speed" data-audio-speed="1" title="Alterar velocidade">1×</button></div>`
  else if(/^video\/(mp4|webm)$/.test(mime))preview=`<video controls preload="none" src="${esc(src)}"></video>`
  else if(mime==='application/pdf')preview=`<details><summary>Visualizar PDF</summary><iframe loading="lazy" title="Documento PDF" src="${esc(src)}"></iframe></details>`
  return out+preview+`<a href="${esc(src)}" download="${esc(name)}">Baixar ${esc(name)}${formatSize(a.size)}</a>`
}
const receipts={sent:'Enviada',delivered:'Entregue',read:'Lida',pending:'Pendente',failed:'Falhou',played:'Reproduzida'}
function messageMarkers(m){
  if(m.deletedAt)return ` · <span class="tag-pill" title="Apagada em ${esc(date(m.deletedAt))}">Apagada</span>`
  if(m.editedAt)return ` · <span class="tag-pill" title="Editada em ${esc(date(m.editedAt))}">Editada</span>`
  return ''
}
function flashBubble(el){
  if(!el)return
  el.classList.remove('quote-flash')
  void el.offsetWidth
  el.classList.add('quote-flash')
  setTimeout(()=>el.classList.remove('quote-flash'),950)
}
function updateThreadSearchMatches(scrollToCurrent=false){
  const countEl=$('#thread-q-count')
  const marks=[...($('#history')?.querySelectorAll('mark.hl')||[])]
  marks.forEach(m=>m.classList.remove('hl-active'))
  if(!threadSearchQuery.trim()){
    if(countEl)countEl.textContent='0'
    return
  }
  if(!marks.length){
    threadMatchIdx=0
    if(countEl)countEl.textContent='0'
    return
  }
  threadMatchIdx=((threadMatchIdx%marks.length)+marks.length)%marks.length
  const cur=marks[threadMatchIdx]
  cur.classList.add('hl-active')
  if(countEl)countEl.textContent=`${threadMatchIdx+1}/${marks.length}`
  if(scrollToCurrent){
    cur.scrollIntoView({behavior:'smooth',block:'center'})
    flashBubble(cur.closest('.bubble'))
  }
}
function matchingShortcuts(query=''){
  const c=chat()
  const all=Array.isArray(state?.shortcuts)?state.shortcuts:[]
  const q=String(query||'').replace(/^\/+/,'').trim().toLowerCase()
  return all
    .filter(s=>!q||String(s.key||'').toLowerCase().includes(q)||String(s.text||'').toLowerCase().includes(q))
    .sort((a,b)=>{
      const am=c&&a.sector===c.sector?0:1
      const bm=c&&b.sector===c.sector?0:1
      if(am!==bm)return am-bm
      return String(a.key||'').localeCompare(String(b.key||''),'pt-BR')
    })
}
function renderSlashMenu(){
  const menu=$('#slash-menu')
  if(!menu)return
  if(!slashOpen||mode!=='send'){
    menu.hidden=true
    menu.replaceChildren()
    return
  }
  const ta=$('#compose textarea')
  const q=ta&&ta.value.startsWith('/')?ta.value.slice(1):''
  const items=matchingShortcuts(q)
  if(slashIndex>=items.length)slashIndex=0
  if(slashIndex<0)slashIndex=Math.max(0,items.length-1)
  const listHtml=items.length
    ? items.map((s,i)=>`<button type="button" class="slash-item" data-do="pickSlash" data-id="${esc(s.id)}" aria-selected="${i===slashIndex}"><div class="slash-item-head"><strong class="mono">/${esc(s.key)}</strong><span class="tag-pill">${esc(sectorLabel(s.sector))}</span></div><small>${esc(s.text)}</small></button>`).join('')
    : '<div class="slash-empty">Nenhum modelo encontrado.</div>'
  menu.innerHTML=`<div class="slash-list" role="listbox" aria-label="Modelos rápidos">${listHtml}</div><div class="slash-foot"><small>↑↓ navegar · Enter inserir · Esc fechar</small>${btn('manageShortcuts','Gerenciar modelos','','ghost-sm')}</div>`
  menu.hidden=false
}
function applySlashShortcut(sc){
  const ta=$('#compose textarea')
  if(!ta||!sc)return
  ta.value=ta.value.startsWith('/')||!ta.value.trim()?sc.text:ta.value.trimEnd()+'\n'+sc.text
  if(chatId)drafts.set(chatId+':send',ta.value)
  slashOpen=false
  slashIndex=0
  renderSlashMenu()
  ta.focus()
  try{ta.setSelectionRange(ta.value.length,ta.value.length)}catch{}
}
function ensureThreadBanners(){
  let box=$('#thread-banners')
  if(!box){
    box=document.createElement('div')
    box.id='thread-banners'
    box.innerHTML='<div id="handover-slot"></div><div id="thread-search-slot"></div>'
    $('#history')?.before(box)
  }
  return box
}
function renderThreadBanners(c){
  const box=ensureThreadBanners()
  const hSlot=box.querySelector('#handover-slot')
  const sSlot=box.querySelector('#thread-search-slot')
  if(!c){
    hSlot.replaceChildren();delete hSlot.dataset.key
    sSlot.replaceChildren()
    return
  }
  const hHtml=c.status==='open'&&String(c.transferNote||'').trim()
    ? `<div class="handover-banner" role="note" aria-label="Resumo de passagem"><div class="handover-head"><strong>Resumo de passagem</strong><small>Por ${esc(user(c.transferBy))}${c.transferFromSector?' · de '+esc(sectorLabel(c.transferFromSector)):''}${c.transferAt?' · '+date(c.transferAt):''}</small></div><p>${esc(c.transferNote.trim())}</p></div>`
    : ''
  if(hSlot.dataset.key!==hHtml){hSlot.innerHTML=hHtml;hSlot.dataset.key=hHtml}
  if(threadSearchOpen){
    if(!sSlot.querySelector('.thread-search')){
      sSlot.innerHTML=`<div class="thread-search"><input type="search" id="thread-q" value="${esc(threadSearchQuery)}" placeholder="Buscar nesta conversa…" aria-label="Buscar nesta conversa"><span class="thread-search-count" id="thread-q-count">0</span>${btn('threadSearchPrev','▲','','ghost-sm','aria-label="Ocorrência anterior" title="Anterior"')}${btn('threadSearchNext','▼','','ghost-sm','aria-label="Próxima ocorrência" title="Próxima"')}${btn('toggleThreadSearch','×','','ghost-sm','aria-label="Fechar busca" title="Fechar busca"')}</div>`
      const inp=$('#thread-q')
      inp.oninput=()=>{
        threadSearchQuery=inp.value
        threadMatchIdx=0
        thread()
        updateThreadSearchMatches(true)
      }
      inp.onkeydown=e=>{
        if(e.key==='Enter'){
          e.preventDefault()
          threadMatchIdx+=e.shiftKey?-1:1
          updateThreadSearchMatches(true)
        }else if(e.key==='Escape'){
          e.preventDefault()
          threadSearchOpen=false
          threadSearchQuery=''
          threadMatchIdx=0
          thread()
        }
      }
    }
  }else if(sSlot.childElementCount){
    sSlot.replaceChildren()
  }
}
function thread(){
  const c=chat(),log=$('#history'),foot=$('footer')
  $('#desk').classList.toggle('active',!!c)
  if(!c){
    $('header').replaceChildren()
    renderThreadBanners(null)
    foot.replaceChildren()
    log.innerHTML=empty('Selecione uma conversa para começar.')
    delete log.dataset.id
    return
  }
  const changed=log.dataset.id!==c.id
  const writable=editable(c)
  const svc=typeof c.service==='string'&&c.service.trim()?`<span class="svc-pill">${esc(c.service.trim())}</span>`:''
  const pend=pendingBadge(c)
  const proto=typeof c.protocol==='string'&&c.protocol.trim()?`<button type="button" class="proto-chip" data-do="copyProtocol" data-id="${esc(c.id)}" title="Copiar protocolo de atendimento" aria-label="Copiar protocolo de atendimento ${esc(c.protocol.trim())}"><span>Protocolo de atendimento: ${esc(c.protocol.trim())}</span>${iconSvg('copy')}</button>`:''
  const searchBtn=btn('toggleThreadSearch',iconSvg('search'),'','icon-btn','aria-label="Buscar nesta conversa" title="Buscar nesta conversa" '+pressed(threadSearchOpen))
  const histBtn=hasHistoryContract(c)?btn('history','Histórico',c.id)+btn('archive',iconSvg('eye'),c.id,'icon-btn','aria-label="Acervo do WhatsApp" title="Acervo do WhatsApp"'):''
  const claimLabel=c.transferPending?(c.pendingOwnerId===state.me.id?'Aceitar transferência':'Assumir da fila'):'Assumir'
  const prio=['normal','legal','urgent'].includes(c.priority)?c.priority:'normal'
  const canChangePrio=c.status==='open'&&(admin()||!c.ownerId||c.ownerId===state.me.id)
  const prioHtml=canChangePrio
    ? btn('priority',prio==='normal'?'Prioridade: Normal':PRIORITY_LABELS[prio],c.id,'prio-btn prio-'+prio,'title="Alterar prioridade"')
    : priorityBadge(c)
  const declineBtn=canDeclineTransfer(c)?btn('declineTransfer','Recusar',c.id):''
  const releaseBtn=writable&&c.ownerId?btn('release','Devolver à fila',c.id):''
  $('header').innerHTML=`<div class="row"><button id="back" data-do="back" aria-label="Voltar à fila">${iconSvg('back')}</button>
    ${avatarHtml(c)}
    <div class="summary"><strong>${esc(c.name)}</strong><small>${esc(c.phone)} · ${esc(sectorLabel(c.sector))} · ${esc(user(c.ownerId))}</small>${typing(c)}</div>
    ${searchBtn}${histBtn}${btn('edit','Ficha')}</div><div class="wrap">
    ${c.status==='closed'?btn('reopen','Reabrir'):(canClaim(c)?btn('claim',claimLabel,'','primary'):'')+declineBtn+(writable?btn('transfer','Transferir')+releaseBtn+btn('close','Encerrar'):'')}
    ${prioHtml}${pend}${proto}${svc}
    ${c.tags.map(t=>'<small>#'+esc(t)+'</small>').join('')}</div>`
  observeAvatars($('header'))
  renderThreadBanners(c)
  const bottom=changed || log.scrollHeight-log.clientHeight-log.scrollTop<65
  log.dataset.id=c.id
  if(changed)log.replaceChildren()
  const activeSearch=threadSearchOpen?threadSearchQuery.trim():''
  c.messages.forEach((m,i)=>{
    const isAuto=m.direction==='out'&&!m.userId&&(!m.authorName||String(m.authorName).trim()==='Atendimento automático')
    const from=authorOf(m,c,false)
    const showMenu=c.status==='open'&&m.direction==='out'&&!m.deletedAt&&!!(m.canEdit||m.canDelete)
    const menuHtml=showMenu?`<details class="msg-menu"><summary aria-label="Ações da mensagem" title="Ações da mensagem">${iconSvg('more')}</summary><div class="msg-menu-list" role="menu">${m.canEdit?btn('editMsg','Editar texto',m.id,'','role="menuitem"'):''}${m.canDelete?btn('deleteMsg','Apagar para todos',m.id,'danger','role="menuitem"'):''}</div></details>`:''
    const replyBtn=writable&&m.direction!=='note'&&!m.deletedAt&&m.id?btn('replyMsg',iconSvg('reply',14),m.id,'msg-reply-btn','aria-label="Responder mensagem" title="Responder"'):''
    const quoteHtml=!m.deletedAt&&m.replyTo
      ? `<button type="button" class="quote-box" data-do="jumpMsg" data-id="${esc(m.replyTo.id||'')}"><strong>${esc(m.replyTo.authorName||'Mensagem')}</strong><span>${esc(m.replyTo.text||'Anexo')}</span></button>`
      : ''
    const isContact=m.kind==='contact'||m.kind==='vcard'||(m.media&&/vcard/i.test(String(m.media.mime||'')))
    const textHtml=m.text?`<p>${activeSearch?highlightEsc(m.text,activeSearch):esc(m.text)}</p>`:''
    const bodyHtml=m.deletedAt
      ? '<p class="msg-deleted">Mensagem apagada</p>'
      : `${quoteHtml}${isContact?'':textHtml}${mediaHtml(m.media,m.kind,m.text)}`
    const headActions=replyBtn||menuHtml?`<span class="msg-head-actions">${replyBtn}${menuHtml}</span>`:''
    const html=`<div class="msg-head"><strong>${m.direction==='note'?'Nota interna · ':''}${esc(from)}</strong>${headActions}</div>${bodyHtml}<small>${date(m.at)} ${receipts[m.status]||''}${messageMarkers(m)}</small>`
    const node=log.children[i]||log.appendChild(document.createElement('article'))
    const menuUp=i>=Math.max(1,c.messages.length-2)?' menu-up':''
    const cls='bubble '+m.direction+(isAuto?' auto':'')+(m.deletedAt?' deleted':'')+menuUp
    node.dataset.msgId=m.id||''
    if(node.contentKey!==html||node.className!==cls){
      node.className=cls
      node.innerHTML=html
      node.contentKey=html
    }
  })
  while(log.children.length>c.messages.length)log.lastChild.remove()
  if(threadSearchOpen)updateThreadSearchMatches(false)
  const sig=signatureOf(state.me)
  if(!writable){
    let msg='Assuma para responder.'
    if(c.status==='closed')msg='Atendimento encerrado.'
    else if(c.transferPending){
      if(c.pendingOwnerId===state.me.id)msg='Transferência direcionada a você. Clique em Aceitar transferência para assumir e responder.'
      else if(c.pendingOwnerId)msg='Transferência aguardando aceite explícito de '+esc(user(c.pendingOwnerId))+'.'
      else msg='Conversa transferida para a fila do setor. Clique em Assumir da fila para responder.'
    }else if(c.ownerId)msg='Em atendimento por '+esc(user(c.ownerId))
    foot.innerHTML='<small>'+msg+'</small>'
  }else if(changed||!$('#compose')||$('#compose').dataset.mode!==mode){
    const note=mode==='note'
    const signHint=note
      ? `<small class="compose-sign">Nota interna por <strong>${esc(identityOf(state.me.name,state.me.jobTitle))}</strong> · visível apenas à equipe</small>`
      : `<small class="compose-sign">Assinatura ao cliente: <strong>${esc(sig)}</strong></small>`
    foot.innerHTML=`<form id="compose" data-form="compose" data-mode="${mode}" class="${note?'private':''}">
      <div id="compose-reply"></div>
      <div id="compose-attach"></div>
      <div id="slash-menu" class="slash-menu" hidden></div>
      <input type="file" id="compose-file" hidden>
      <textarea aria-label="${note?'Nota interna':'Mensagem'}" required maxlength="8192" rows="2" name="text" placeholder="${note?'Visível apenas à equipe':'Escreva ao cliente, digite / para modelos ou cole uma imagem (Ctrl+V)…'}"></textarea>
      ${signHint}
      <div class="row">${btn('mode',note?'Voltar à mensagem':'Nota interna')}${note?'':btn('toggleSlash','/','','icon-btn slash-trigger','aria-label="Modelos rápidos (/)" title="Modelos rápidos (/)"')+btn('pickFile',iconSvg('paperclip'),'main','icon-btn','aria-label="Anexar arquivo" title="Anexar arquivo (até 10 MiB)"')+btn('recStart',iconSvg('mic'),'main','icon-btn','aria-label="Gravar áudio" title="Gravar áudio"')}<button class="primary">${note?'Salvar nota':'Enviar'}</button></div></form>`
    const ta=$('#compose textarea')
    const savedDraft=drafts.get(c.id+':'+mode)||''
    if(savedDraft)ta.value=savedDraft
    ta.oninput=()=>{
      drafts.set(c.id+':'+mode,ta.value)
      if(mode==='send'){
        if(ta.value.startsWith('/')){slashOpen=true;slashIndex=0;renderSlashMenu()}
        else if(slashOpen){slashOpen=false;renderSlashMenu()}
      }
    }
    ta.onpaste=e=>{
      if(mode==='note')return
      const file=[...(e.clipboardData?.files||[])][0]
      if(file){e.preventDefault();if(file.size>10485760)notice('Arquivo acima de 10 MiB');else{pendingFile=file;renderComposerBars()}}
    }
    ta.onkeydown=e=>{
      if(slashOpen&&mode==='send'){
        const items=matchingShortcuts(ta.value.startsWith('/')?ta.value.slice(1):'')
        if(e.key==='ArrowDown'){e.preventDefault();if(items.length){slashIndex=(slashIndex+1)%items.length;renderSlashMenu()}return}
        if(e.key==='ArrowUp'){e.preventDefault();if(items.length){slashIndex=(slashIndex-1+items.length)%items.length;renderSlashMenu()}return}
        if(e.key==='Escape'){e.preventDefault();slashOpen=false;renderSlashMenu();return}
        if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&items.length){e.preventDefault();applySlashShortcut(items[slashIndex]||items[0]);return}
      }
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
        e.preventDefault()
        if(busy)return
        $('#compose').requestSubmit()
      }
    }
    const fInput=$('#compose-file')
    if(fInput)fInput.onchange=()=>{
      const file=fInput.files?.[0]
      fInput.value=''
      if(!file)return
      if(file.size>10485760){notice('Arquivo acima do limite de 10 MiB.');return}
      pendingFile=file
      renderComposerBars()
    }
    renderComposerBars()
    renderSlashMenu()
  }else{
    const signEl=$('#compose .compose-sign')
    if(signEl){
      const nextSign=mode==='note'
        ? `Nota interna por <strong>${esc(identityOf(state.me.name,state.me.jobTitle))}</strong> · visível apenas à equipe`
        : `Assinatura ao cliente: <strong>${esc(sig)}</strong>`
      if(signEl.innerHTML!==nextSign)signEl.innerHTML=nextSign
    }
    renderComposerBars()
    if(slashOpen)renderSlashMenu()
  }
  if(bottom&&!activeSearch)log.scrollTop=log.scrollHeight
}
const field=(label,key,value='',type='text',extra='required')=>`<label>${label}<input type="${type}" name="${key}" value="${esc(value)}" ${extra}></label>`
const area=(label,key,text,extra='',max=8192)=>`<label>${label}<textarea rows="4" maxlength="${max}" name="${key}" ${extra}>${esc(text)}</textarea></label>`
const options=(items,current)=>Object.entries(items).map(([id,label])=>`<option value="${esc(id)}" ${current===id?'selected':''}>${esc(label)}</option>`).join('')
const select=(label,key,items,current)=>`<label>${label}<select name="${key}">${options(items,current)}</select></label>`
const check=(key,on,label)=>`<label><input type="checkbox" name="${key}" ${on?'checked':''}> ${label}</label>`
function modal(action,title,html,id='',save='Salvar',extraAttr=''){
  if(!dialog.open)returnFocus=document.activeElement
  closeHistory()
  closeArchive()
  quickSearchOpen=false
  dialog.classList.remove('wide','archive-dialog')
  dialog.removeAttribute('aria-describedby')
  dialog.innerHTML=`<form data-form="${action}" data-id="${esc(id)}" ${extraAttr} class="stack"><div class="row"><h2 id="title">${title}</h2>${btn('cancel','Fechar')}</div>${html}${save?'<button class="primary">'+save+'</button>':''}</form>`
  if(!dialog.open)dialog.showModal()
}
dialog.onclose=()=>{
  if(!dialog.open){
    closeHistory()
    closeArchive()
    quickSearchOpen=false
    dialog.classList.remove('wide','archive-dialog')
    dialog.removeAttribute('aria-describedby')
    dialog.replaceChildren()
    if(returnFocus?.isConnected){try{returnFocus.focus()}catch{}}
    returnFocus=null
  }
}
function servicesDatalistHtml(){
  const items=(state?.settings?.services||[]).map(s=>String(s?.label||'').trim()).filter(Boolean)
  return `<datalist id="notare-services-list">${[...new Set(items)].map(l=>`<option value="${esc(l)}"></option>`).join('')}</datalist>`
}
function owners(){
  const sector=$('dialog select[name=sector]')?.value
  const ownerSel=$('dialog select[name=ownerId]')
  if(!sector||!ownerSel)return
  const rankAvail=u=>{
    if(!u.active||u.online===false)return 3
    if(u.availability==='pause')return 1
    if(u.availability==='lunch')return 2
    return 0
  }
  const eligible=state.users
    .filter(u=>u.active&&userHasSector(u,sector))
    .sort((a,b)=>(rankAvail(a)-rankAvail(b))||(userOpenCount(a)-userOpenCount(b))||String(a.name||'').localeCompare(String(b.name||''),'pt-BR'))
  const map={'':'Fila do setor'}
  for(const u of eligible){
    const pm=userPresenceMeta(u)
    const count=userOpenCount(u)
    const countTxt=count===1?'1 aberto':count+' abertos'
    map[u.id]=`${pm.dot} ${identityOf(u.name,u.jobTitle)} · ${pm.label} · ${countTxt}`
  }
  ownerSel.innerHTML=options(map,'')
}
function updateUserSigPreview(){
  const form=$('dialog form[data-form="user"]')
  const out=$('#user-sig-preview')
  if(!form||!out)return
  const sig=signatureOf({name:form.elements.name.value,jobTitle:form.elements.jobTitle?.value})
  out.textContent=sig||'(Informe o nome completo)'
}
function updateProfileSigPreview(){
  const form=$('#profile-form')
  const out=$('#profile-sig-preview')
  if(!form||!out)return
  const sig=signatureOf({name:form.elements.name.value,jobTitle:form.elements.jobTitle?.value})
  out.textContent=sig||'(Informe o nome completo)'
}
function ficha(c){
  const proto=typeof c.protocol==='string'&&c.protocol.trim()?`<div class="meta-row"><small>Protocolo de atendimento</small><div class="row"><strong class="mono">${esc(c.protocol.trim())}</strong>${btn('copyProtocol','Copiar',c.id,'ghost-sm')}</div></div>`:''
  const svc=typeof c.service==='string'&&c.service.trim()?`<div class="meta-row"><small>Serviço selecionado</small><span class="svc-pill">${esc(c.service.trim())}</span></div>`:''
  const detailsHtml=hasHistoryContract(c)
    ? `<label>Assunto / Serviço<input type="text" name="service" maxlength="100" list="notare-services-list" value="${esc(c.service||'')}" placeholder="Ex.: Procuração, Escritura…"></label>${servicesDatalistHtml()}${select('Prioridade','priority',PRIORITY_LABELS,c.priority||'normal')}`
    : ''
  modal('edit','Ficha do cliente',`<div class="row">${avatarHtml(c,'avatar-lg')}<div class="summary"><strong>${esc(c.name||c.phone)}</strong><small>${esc(c.phone)}</small></div></div>
    ${proto}${svc}
    ${field('Nome','name',c.name)}${field('CPF / CNPJ','cpf',c.cpf,'text','maxlength="32"')}
    ${detailsHtml}
    ${field('Etiquetas separadas por vírgula','tags',c.tags.join(', '),'text','')}
    <small>Registre apenas os dados necessários. Confira a identidade antes de compartilhar documentos.</small>`,c.id,editable(c)?'Salvar':'')
  if(!editable(c))dialog.querySelectorAll('input,select').forEach(el=>el.disabled=true)
  observeAvatars(dialog)
}
function mergeHistory(chatMessages,remoteMessages,{excludeNotes=false}={}){
  const merged=[]
  const seenIds=new Set()
  const seenExt=new Set()
  const byId=new Map()
  const byExt=new Map()
  for(const m of chatMessages||[]){
    if(excludeNotes && m.direction==='note')continue
    const item={
      id:m.id||'',
      external:m.external||null,
      at:Number(m.at)||0,
      direction:m.direction||'in',
      text:m.text??'',
      userId:m.userId??null,
      authorName:m.authorName??null,
      authorJobTitle:m.authorJobTitle??null,
      status:m.status||'',
      media:m.media||null,
      kind:m.kind||'',
      editedAt:m.editedAt??null,
      deletedAt:m.deletedAt??null,
      recoverable:!!m.recoverable,
      imported:false
    }
    merged.push(item)
    if(item.id){seenIds.add(item.id);byId.set(item.id,item)}
    if(item.external){seenExt.add(item.external);byExt.set(item.external,item)}
  }
  for(const r of remoteMessages||[]){
    if(excludeNotes && r.direction==='note')continue
    const ext=r.external||null
    const id=r.id||''
    const dup=(ext&&byExt.get(ext))||(id&&byId.get(id))
    if(dup){
      if(!dup.authorName && typeof r.authorName==='string' && r.authorName.trim())dup.authorName=r.authorName.trim()
      if(!dup.authorJobTitle && typeof r.authorJobTitle==='string' && r.authorJobTitle.trim())dup.authorJobTitle=r.authorJobTitle.trim()
      if(!dup.media && r.media)dup.media=r.media
      if(!dup.kind && r.kind)dup.kind=r.kind
      if(r.recoverable && !dup.media)dup.recoverable=true
      continue
    }
    if(ext&&seenExt.has(ext))continue
    if(id&&seenIds.has(id))continue
    if(ext)seenExt.add(ext)
    if(id)seenIds.add(id)
    merged.push({
      id,
      external:ext,
      at:Number(r.at)||0,
      direction:r.direction==='out'?'out':'in',
      text:r.text??'',
      userId:r.userId??null,
      authorName:r.authorName??null,
      authorJobTitle:r.authorJobTitle??null,
      status:'',
      media:r.media||null,
      kind:r.kind||'',
      editedAt:r.editedAt??null,
      deletedAt:r.deletedAt??null,
      recoverable:!!r.recoverable,
      imported:true
    })
  }
  merged.sort((a,b)=>(a.at-b.at)||(Number(a.imported)-Number(b.imported))||String(a.id).localeCompare(String(b.id)))
  return merged
}
const kindLabels={image:'Imagem',audio:'Áudio',video:'Vídeo',document:'Documento',sticker:'Figurinha',location:'Localização',contact:'Contato',vcard:'Contato',reaction:'Reação'}
function highlightEsc(text,q=''){
  const raw=String(text||'')
  const term=String(q||'').trim()
  if(!term)return esc(raw)
  const safe=term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  const parts=raw.split(new RegExp('('+safe+')','gi'))
  return parts.map((p,i)=>i%2===1?`<mark class="hl">${esc(p)}</mark>`:esc(p)).join('')
}
function renderHistoryMessage(m,contactLike,phone,recoveringId,q=''){
  const isAuto=m.direction==='out'&&!m.imported&&!m.userId&&(!m.authorName||String(m.authorName).trim()==='Atendimento automático')
  const from=authorOf(m,contactLike,m.imported)
  const isContact=m.kind==='contact'||m.kind==='vcard'||(m.media&&/vcard/i.test(String(m.media.mime||'')))
  const kindTag=m.kind&&m.kind!=='text'&&!isContact?`<span class="tag-pill">${esc(kindLabels[m.kind]||m.kind)}</span> `:''
  const originTag=m.imported?' · WhatsApp':''
  const cls='bubble '+m.direction+(isAuto?' auto':'')+(m.imported?' hist-wa':'')+(m.deletedAt?' deleted':'')
  const rawText=m.text||(m.media?.name||'')
  const bodyHtml=m.deletedAt
    ? '<p class="msg-deleted">Mensagem apagada</p>'
    : `${isContact?'':`<p>${kindTag}${highlightEsc(rawText,q)}</p>`}${mediaHtml(m.media,m.kind,m.text)}`
  const recoverHtml=m.recoverable&&!m.deletedAt&&phone&&m.id
    ? `<div class="media-actions">${btn('recoverMedia',recoveringId===m.id?'Recuperando…':'Tentar recuperar mídia',m.id,'ghost-sm',`data-phone="${esc(phone)}"`+(recoveringId===m.id?' disabled':''))}</div>`
    : ''
  return `<article class="${cls}"><strong>${m.direction==='note'?'Nota interna · ':''}${esc(from)}</strong>${bodyHtml}${recoverHtml}<small>${m.at?date(m.at):'—'}${originTag}${m.status&&receipts[m.status]?' · '+receipts[m.status]:''}${messageMarkers(m)}</small></article>`
}
function openHistoryDialog(c){
  if(!c||!hasHistoryContract(c))return
  if(!dialog.open)returnFocus=document.activeElement
  closeArchive()
  const tok=++historyToken
  historyModal={chatId:c.id,token:tok,batchToken:0,remote:[],nextBefore:null,loading:true,requesting:false,loaded:false,error:'',status:'',recoveringId:null,lastHtml:''}
  dialog.classList.remove('archive-dialog')
  dialog.classList.add('wide')
  dialog.setAttribute('aria-describedby','history-disclaimer')
  dialog.innerHTML=`<section class="history-panel" aria-labelledby="title">
    <div class="row"><h2 id="title">Histórico · ${esc(c.name||c.phone)}</h2>${btn('archive',`${iconSvg('eye')} Acervo`,c.id,'ghost-sm')}${btn('cancel','Fechar')}</div>
    <p id="history-disclaimer" class="callout warn">Exibe apenas o histórico disponibilizado pelo WhatsApp para este contato, além dos registros do sistema. Mensagens muito antigas, apagadas ou não sincronizadas podem não estar disponíveis.</p>
    <div class="wrap">
      ${btn('historyRequest','Solicitar ao WhatsApp',c.id,'primary')}
      ${btn('historyReload','Recarregar histórico',c.id)}
      <small id="history-status" aria-live="polite"></small>
    </div>
    <div id="history-alert" class="history-alert" role="alert"></div>
    <div id="history-scroll" class="history-scroll"></div>
  </section>`
  if(!dialog.open)dialog.showModal()
  renderHistoryBody('bottom')
  void loadHistoryBatch(false)
}
async function loadHistoryBatch(older){
  if(!historyModal)return
  const {chatId:targetId,token:tok}=historyModal
  const bTok=++historyModal.batchToken
  const before=older?historyModal.nextBefore:''
  if(older && !before)return
  historyModal.loading=true
  historyModal.error=''
  renderHistoryBody('keep')
  try{
    const data=await fetchHistoryPage({chatId:targetId,before})
    if(!historyModal||historyModal.token!==tok||historyModal.batchToken!==bTok||historyModal.chatId!==targetId||!state)return
    historyModal.remote=older?[...historyModal.remote,...data.messages]:data.messages
    historyModal.nextBefore=data.nextBefore
    historyModal.loaded=true
    historyModal.loading=false
    renderHistoryBody(older?'preserve-top':'bottom')
  }catch(e){
    if(!historyModal||historyModal.token!==tok||historyModal.batchToken!==bTok)return
    historyModal.loading=false
    historyModal.error=e.message||'Não foi possível carregar o histórico'
    renderHistoryBody('keep')
  }
}
function renderHistoryBody(scrollMode='keep'){
  if(!historyModal||!state||!dialog.open)return
  const c=state.chats.find(x=>x.id===historyModal.chatId)
  if(!c){closeHistory();dialog.close();return}
  const scroll=$('#history-scroll')
  if(!scroll)return
  const prevHeight=scroll.scrollHeight,prevTop=scroll.scrollTop
  const nearBottom=prevHeight-scroll.clientHeight-prevTop<65
  const reqBtn=dialog.querySelector('[data-do="historyRequest"]')
  const relBtn=dialog.querySelector('[data-do="historyReload"]')
  if(reqBtn)reqBtn.disabled=historyModal.requesting
  if(relBtn)relBtn.disabled=historyModal.loading
  const alertEl=$('#history-alert')
  if(alertEl)alertEl.textContent=historyModal.error||''
  const statusEl=$('#history-status')
  if(statusEl)statusEl.textContent=historyModal.status||(historyModal.loading?'Carregando histórico…':'')
  const protos=[...(c.protocols||[])].sort((a,b)=>(Number(b.startedAt)||0)-(Number(a.startedAt)||0))
  const protoHtml=protos.length
    ? `<div class="proto-list">${protos.map(p=>`<div class="proto-item">
        <div><strong class="mono">${esc(p.protocol)}</strong> ${!p.closedAt?'<span class="status-pill on">Atual</span>':''}
        <small>Início: ${p.startedAt?date(p.startedAt):'—'} · Encerramento: ${p.closedAt?date(p.closedAt):'Em andamento'} · Responsável: ${esc(p.ownerId?user(p.ownerId):'Fila')}</small></div>
        ${btn('copyValue','Copiar',p.protocol,'ghost-sm')}
      </div>`).join('')}</div>`
    : '<small>Nenhum protocolo registrado ainda.</small>'
  const merged=mergeHistory(c.messages,historyModal.remote)
  const moreHtml=historyModal.nextBefore
    ? `<div class="row">${btn('historyMore',historyModal.loading?'Carregando…':'Carregar anteriores',c.id,'',historyModal.loading?'disabled':'')}</div>`
    : (historyModal.loaded&&!historyModal.error?'<small>Fim das mensagens atualmente disponibilizadas pelo WhatsApp.</small>':'')
  const itemsHtml=merged.map(m=>renderHistoryMessage(m,c,c.phone,historyModal.recoveringId)).join('')
    ||(historyModal.loading?'<small>Carregando mensagens…</small>':historyModal.error?'<small>Não foi possível obter mensagens do WhatsApp no momento.</small>':'<small>Nenhuma mensagem disponível.</small>')
  const nextHtml=`<div class="stack">
    <div><h3>Protocolos de atendimento</h3>${protoHtml}</div>
    <div class="stack"><h3>Histórico unificado de mensagens</h3>${moreHtml}<div class="history-log" role="log" aria-label="Histórico unificado">${itemsHtml}</div></div>
  </div>`
  if(historyModal.lastHtml!==nextHtml){
    historyModal.lastHtml=nextHtml
    scroll.innerHTML=nextHtml
    if(scrollMode==='bottom'||(scrollMode==='keep'&&nearBottom))scroll.scrollTop=scroll.scrollHeight
    else if(scrollMode==='preserve-top')scroll.scrollTop=Math.max(0,prevTop+(scroll.scrollHeight-prevHeight))
    else scroll.scrollTop=prevTop
  }else if(scrollMode==='bottom'){
    scroll.scrollTop=scroll.scrollHeight
  }
}
const archiveTypeLabels={all:'Todos',text:'Texto',image:'Imagens',document:'Documentos',audio:'Áudio',contact:'Contatos'}
function matchesArchiveType(m,type){
  if(type==='all')return true
  const mime=String(m.media?.mime||'').toLowerCase()
  const kind=String(m.kind||'').toLowerCase()
  if(type==='image')return kind==='image'||mime.startsWith('image/')
  if(type==='audio')return kind==='audio'||mime.startsWith('audio/')
  if(type==='contact')return kind==='contact'||kind==='vcard'||mime.includes('vcard')
  if(type==='document')return kind==='document'||(!!m.media&&!mime.startsWith('image/')&&!mime.startsWith('audio/')&&!mime.includes('vcard'))
  if(type==='text')return !m.media && (!kind||kind==='text')
  return true
}
function openArchiveDialog(initialChat=null){
  if(!state)return
  if(!dialog.open)returnFocus=document.activeElement
  closeHistory()
  closeArchive()
  const tok=++archiveToken
  const selected=initialChat?{phone:initialChat.phone,name:initialChat.name||initialChat.phone,chatId:initialChat.id}:null
  archiveModal={
    token:tok,msgToken:++archiveMsgToken,contactToken:0,
    contactQuery:'',contacts:[],more:false,loadingContacts:true,contactsLoaded:false,contactsError:'',
    selected,msgQuery:'',typeFilter:'all',remote:[],nextBefore:null,loadingMsgs:!!selected,msgsLoaded:false,msgsError:'',
    requesting:false,status:'',recoveringId:null,lastHtml:''
  }
  dialog.classList.add('wide','archive-dialog')
  dialog.setAttribute('aria-describedby','archive-disclaimer')
  dialog.innerHTML=`<section class="history-panel" aria-labelledby="title">
    <div class="row"><h2 id="title">Acervo do WhatsApp</h2>${btn('cancel','Fechar')}</div>
    <p id="archive-disclaimer" class="callout warn">Exibe apenas contatos e mensagens disponibilizados pelo WhatsApp e permitidos ao seu perfil. Notas internas da equipe não aparecem nesta visão.</p>
    <div id="archive-grid" class="archive-grid${selected?' selected':''}">
      <div class="archive-pane archive-contacts">
        <input type="search" id="archive-contact-q" placeholder="Buscar contato ou telefone…" aria-label="Buscar contatos no acervo">
        <div id="archive-contacts-alert" class="history-alert" role="alert"></div>
        <div id="archive-contacts-list" class="archive-list" role="list"></div>
      </div>
      <div class="archive-pane archive-detail">
        <div id="archive-detail-head"></div>
        <div id="archive-detail-alert" class="history-alert" role="alert"></div>
        <div id="archive-detail-body" class="archive-msgs"></div>
        <div id="archive-detail-foot"></div>
      </div>
    </div>
  </section>`
  if(!dialog.open)dialog.showModal()
  $('#archive-contact-q').oninput=e=>{
    if(!archiveModal)return
    archiveModal.contactQuery=e.target.value
    clearTimeout(archiveSearchTimer)
    archiveSearchTimer=setTimeout(()=>void loadArchiveContacts(false),240)
  }
  renderArchiveContacts()
  renderArchiveDetail('bottom')
  void loadArchiveContacts(false)
  if(selected)void loadArchiveMessages(false,'bottom')
}
async function loadArchiveContacts(more){
  if(!archiveModal)return
  const tok=archiveModal.token
  const cTok=++archiveContactToken
  const q=archiveModal.contactQuery.trim()
  const offset=more?archiveModal.contacts.length:0
  archiveModal.loadingContacts=true
  archiveModal.contactsError=''
  renderArchiveContacts()
  try{
    const data=await fetchArchiveContacts(q,offset)
    if(!archiveModal||archiveModal.token!==tok||cTok!==archiveContactToken||!state)return
    if(more){
      const seen=new Set(archiveModal.contacts.map(x=>x.phone))
      archiveModal.contacts=[...archiveModal.contacts,...data.contacts.filter(x=>!seen.has(x.phone))]
    }else archiveModal.contacts=data.contacts
    archiveModal.more=data.more
    archiveModal.contactsLoaded=true
    archiveModal.loadingContacts=false
    renderArchiveContacts()
  }catch(e){
    if(!archiveModal||archiveModal.token!==tok||cTok!==archiveContactToken)return
    archiveModal.loadingContacts=false
    archiveModal.contactsError=e.message||'Não foi possível carregar contatos do acervo'
    renderArchiveContacts()
  }
}
function renderArchiveContacts(){
  if(!archiveModal||!dialog.open)return
  const list=$('#archive-contacts-list')
  const alertEl=$('#archive-contacts-alert')
  if(!list)return
  if(alertEl)alertEl.textContent=archiveModal.contactsError||''
  if(!archiveModal.contacts.length){
    if(archiveModal.loadingContacts)list.innerHTML='<small>Carregando contatos do acervo…</small>'
    else if(archiveModal.contactsError)list.innerHTML='<small>Não foi possível consultar o acervo neste momento.</small>'
    else if(archiveModal.contactQuery.trim())list.innerHTML=`<small>Nenhum contato encontrado para “${esc(archiveModal.contactQuery.trim())}”.</small>`
    else list.innerHTML=`<small>${admin()?'Nenhum contato arquivado disponibilizado pelo WhatsApp.':'Nenhum contato arquivado disponível para o seu setor.'}</small>`
    return
  }
  const selPhone=archiveModal.selected?.phone||''
  list.innerHTML=archiveModal.contacts.map(c=>{
    const linked=state?.chats.find(x=>(c.chatId&&x.id===c.chatId)||x.phone===c.phone)||null
    const badge=linked||c.chatId?'<span class="status-pill on">No sistema</span>':'<span class="tag-pill">Somente WhatsApp</span>'
    return `<button type="button" class="archive-contact" data-do="archiveSelect" data-id="${esc(c.phone)}" ${pressed(c.phone===selPhone)}>
      ${avatarHtml({id:linked?.id||'',name:c.name,phone:c.phone})}
      <span class="summary"><strong>${esc(c.name||c.phone)}</strong>
      <span class="contact-meta"><small class="mono">${esc(c.phone)}${c.lastAt?' · '+date(c.lastAt):''}</small>${badge}</span>
      <small>${esc(c.preview||'')}</small></span>
    </button>`
  }).join('')+(archiveModal.more?btn('archiveMoreContacts',archiveModal.loadingContacts?'Carregando…':'Carregar mais contatos','','',archiveModal.loadingContacts?'disabled':''):'')
  observeAvatars(list)
}
async function loadArchiveMessages(older,scrollMode=older?'preserve-top':'bottom'){
  if(!archiveModal?.selected)return
  const tok=archiveModal.token
  const mTok=++archiveMsgToken
  archiveModal.msgToken=mTok
  const phone=archiveModal.selected.phone
  const q=archiveModal.msgQuery.trim()
  const before=older?archiveModal.nextBefore:''
  if(older && !before)return
  archiveModal.loadingMsgs=true
  archiveModal.msgsError=''
  renderArchiveDetail('keep')
  try{
    const data=await fetchHistoryPage({phone,before,q})
    if(!archiveModal||archiveModal.token!==tok||archiveModal.msgToken!==mTok||archiveModal.selected?.phone!==phone||!state)return
    const clean=data.messages.filter(m=>m.direction!=='note')
    archiveModal.remote=older?[...archiveModal.remote,...clean]:clean
    archiveModal.nextBefore=data.nextBefore
    archiveModal.msgsLoaded=true
    archiveModal.loadingMsgs=false
    renderArchiveDetail(scrollMode)
  }catch(e){
    if(!archiveModal||archiveModal.token!==tok||archiveModal.msgToken!==mTok)return
    archiveModal.loadingMsgs=false
    archiveModal.msgsError=e.message||'Não foi possível carregar as mensagens do acervo'
    renderArchiveDetail('keep')
  }
}
function renderArchiveFooter(sel,linkedChat){
  const foot=$('#archive-detail-foot')
  if(!foot)return
  if(!sel){foot.replaceChildren();delete foot.dataset.phone;return}
  let blockMsg=''
  if(state.wa.status!=='online')blockMsg='WhatsApp desconectado. Conecte o aparelho em Configurações para enviar mensagens.'
  else if(linkedChat){
    if(linkedChat.status==='open'&&linkedChat.transferPending&&linkedChat.pendingOwnerId&&linkedChat.pendingOwnerId!==state.me.id)
      blockMsg='Transferência aguardando aceite de '+user(linkedChat.pendingOwnerId)+'.'
    else if(linkedChat.status==='open'&&linkedChat.ownerId&&linkedChat.ownerId!==state.me.id&&!admin())
      blockMsg='Conversa em atendimento por '+user(linkedChat.ownerId)+'.'
  }else if(!admin()){
    blockMsg='Somente a administração pode iniciar envio para contatos sem conversa no seu setor.'
  }
  if(blockMsg){
    foot.dataset.phone=''
    foot.innerHTML=`<small>${esc(blockMsg)}</small>`
    return
  }
  const sig=signatureOf(state.me)
  if(foot.dataset.phone!==sel.phone||!$('#archive-compose')){
    foot.dataset.phone=sel.phone
    foot.innerHTML=`<form id="archive-compose" data-form="archiveSend" data-id="${esc(sel.phone)}">
      <div id="archive-attach"></div>
      <input type="file" id="archive-file" hidden>
      <textarea aria-label="Mensagem no acervo" required maxlength="8192" rows="2" name="text" placeholder="Escreva para enviar direto pelo WhatsApp…"></textarea>
      <small class="compose-sign">Assinatura ao cliente: <strong>${esc(sig)}</strong>${linkedChat&&linkedChat.status==='closed'?' · reabrirá o atendimento':(!linkedChat?' · iniciará o atendimento':'')}</small>
      <div class="row">${btn('pickFile',iconSvg('paperclip'),'archive','icon-btn','aria-label="Anexar arquivo no acervo" title="Anexar arquivo (até 10 MiB)"')}${btn('recStart',iconSvg('mic'),'archive','icon-btn','aria-label="Gravar áudio no acervo" title="Gravar áudio"')}<button class="primary">Enviar</button></div>
    </form>`
    const ta=$('#archive-compose textarea')
    ta.onpaste=e=>{
      const file=[...(e.clipboardData?.files||[])][0]
      if(file){e.preventDefault();if(file.size>10485760)notice('Arquivo acima de 10 MiB');else{archivePendingFile=file;renderComposerBars()}}
    }
    ta.onkeydown=e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
        e.preventDefault()
        if(!busy)$('#archive-compose').requestSubmit()
      }
    }
    const fInput=$('#archive-file')
    if(fInput)fInput.onchange=()=>{
      const file=fInput.files?.[0]
      fInput.value=''
      if(!file)return
      if(file.size>10485760){notice('Arquivo acima do limite de 10 MiB.');return}
      archivePendingFile=file
      renderComposerBars()
    }
    renderComposerBars()
  }
}
function renderArchiveDetail(scrollMode='keep'){
  if(!archiveModal||!dialog.open)return
  const grid=$('#archive-grid')
  const head=$('#archive-detail-head')
  const body=$('#archive-detail-body')
  const alertEl=$('#archive-detail-alert')
  if(!head||!body)return
  const sel=archiveModal.selected
  grid?.classList.toggle('selected',!!sel)
  if(alertEl)alertEl.textContent=archiveModal.msgsError||''
  if(!sel){
    head.innerHTML=''
    delete head.dataset.phone
    archiveModal.lastHtml=''
    body.innerHTML=empty('Selecione um contato do acervo para consultar as mensagens e anexos.')
    renderArchiveFooter(null,null)
    return
  }
  const linkedChat=state?.chats.find(c=>(sel.chatId&&c.id===sel.chatId)||c.phone===sel.phone)||null
  if(linkedChat&&!sel.chatId)sel.chatId=linkedChat.id
  const headKey=sel.phone+'|'+(linkedChat?.id||'')
  if(head.dataset.phone!==headKey){
    head.dataset.phone=headKey
    head.innerHTML=`<div class="stack" style="gap:6px">
      <div class="row" style="flex-wrap:wrap">
        ${btn('archiveBack',`${iconSvg('back')} Contatos`,'','archive-back ghost-sm')}
        <div class="summary"><strong>${esc(sel.name||sel.phone)}</strong><small class="mono">${esc(sel.phone)}${linkedChat?' · No sistema':' · Somente WhatsApp'}</small></div>
        ${btn('archiveRequest','Solicitar ao WhatsApp',sel.phone,'primary ghost-sm')}
        ${btn('archiveReload','Recarregar',sel.phone,'ghost-sm')}
        ${linkedChat?btn('chat','Abrir conversa',linkedChat.id,'ghost-sm'):''}
      </div>
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <input type="search" id="archive-msg-q" style="flex:1 1 180px;padding:6px 10px" value="${esc(archiveModal.msgQuery)}" placeholder="Buscar texto ou nome de arquivo…" aria-label="Buscar texto ou arquivo neste contato">
        <div id="archive-type-filters" class="archive-filters"></div>
      </div>
      <small id="archive-status" aria-live="polite"></small>
    </div>`
    $('#archive-msg-q').oninput=e=>{
      if(!archiveModal)return
      archiveModal.msgQuery=e.target.value
      clearTimeout(archiveMsgTimer)
      archiveMsgTimer=setTimeout(()=>void loadArchiveMessages(false,'bottom'),240)
    }
  }
  const reqBtn=head.querySelector('[data-do="archiveRequest"]')
  const relBtn=head.querySelector('[data-do="archiveReload"]')
  if(reqBtn)reqBtn.disabled=archiveModal.requesting
  if(relBtn)relBtn.disabled=archiveModal.loadingMsgs
  const statusEl=$('#archive-status')
  if(statusEl)statusEl.textContent=archiveModal.status||(archiveModal.loadingMsgs?'Carregando mensagens…':'')
  const filterBox=$('#archive-type-filters')
  if(filterBox){
    const fHtml=Object.entries(archiveTypeLabels).map(([k,label])=>btn('archiveType',label,k,'',pressed(archiveModal.typeFilter===k))).join('')
    if(filterBox.dataset.key!==fHtml){filterBox.innerHTML=fHtml;filterBox.dataset.key=fHtml}
  }
  const prevHeight=body.scrollHeight,prevTop=body.scrollTop
  const nearBottom=prevHeight-body.clientHeight-prevTop<65
  const baseChatMsgs=!archiveModal.msgQuery.trim()&&linkedChat?linkedChat.messages:[]
  const merged=mergeHistory(baseChatMsgs,archiveModal.remote,{excludeNotes:true})
  const filtered=merged.filter(m=>matchesArchiveType(m,archiveModal.typeFilter))
  const moreHtml=archiveModal.nextBefore
    ? `<div class="row">${btn('archiveMoreMsgs',archiveModal.loadingMsgs?'Carregando…':'Carregar anteriores',sel.phone,'ghost-sm',archiveModal.loadingMsgs?'disabled':'')}</div>`
    : (archiveModal.msgsLoaded&&!archiveModal.error&&!archiveModal.msgsError?'<small>Fim das mensagens atualmente disponibilizadas pelo WhatsApp.</small>':'')
  let listHtml=''
  if(filtered.length){
    listHtml=filtered.map(m=>renderHistoryMessage(m,linkedChat||sel,sel.phone,archiveModal.recoveringId,archiveModal.msgQuery)).join('')
  }else if(archiveModal.loadingMsgs){
    listHtml='<small>Carregando mensagens do acervo…</small>'
  }else if(archiveModal.msgsError){
    listHtml='<small>Não foi possível carregar as mensagens deste contato.</small>'
  }else if(merged.length && archiveModal.typeFilter!=='all'){
    listHtml=`<small>Nenhuma mensagem do tipo “${esc(archiveTypeLabels[archiveModal.typeFilter])}” nas páginas carregadas.${archiveModal.nextBefore?' Clique em Carregar anteriores para buscar em páginas mais antigas.':''}</small>`
  }else if(archiveModal.msgQuery.trim()){
    listHtml=`<small>Nenhuma mensagem ou arquivo encontrado para “${esc(archiveModal.msgQuery.trim())}”.</small>`
  }else{
    listHtml='<small>Nenhuma mensagem disponibilizada pelo WhatsApp para este contato.</small>'
  }
  const nextHtml=`${moreHtml}<div class="history-log" role="log" aria-label="Mensagens do acervo">${listHtml}</div>`
  if(archiveModal.lastHtml!==nextHtml){
    archiveModal.lastHtml=nextHtml
    body.innerHTML=nextHtml
    if(scrollMode==='bottom'||(scrollMode==='keep'&&nearBottom))body.scrollTop=body.scrollHeight
    else if(scrollMode==='preserve-top')body.scrollTop=Math.max(0,prevTop+(body.scrollHeight-prevHeight))
    else body.scrollTop=prevTop
  }else if(scrollMode==='bottom'){
    body.scrollTop=body.scrollHeight
  }
  renderArchiveFooter(sel,linkedChat)
}
const actions={login:'Entrada',logout:'Saída',claim:'Assumiu',transfer:'Transferiu',release:'Devolveu à fila',declineTransfer:'Recusou transferência',reassign:'Redistribuiu atendimento',transferTimeout:'Tempo limite de transferência',availability:'Alterou disponibilidade',sector:'Configurou setor',deleteSector:'Removeu setor',priority:'Alterou prioridade',service:'Alterou assunto',close:'Encerrou',reopen:'Reabriu',send:'Enviou',sendMedia:'Enviou anexo/áudio',note:'Nota interna',edit:'Editou ficha',record:'Registro',shortcut:'Atalho',deleteShortcut:'Removeu atalho',settings:'Configurações',user:'Usuário',profile:'Atualizou perfil',removeAvatar:'Removeu foto de perfil',avatar:'Atualizou foto de perfil',connect:'Conexão',disconnect:'Desconexão',start:'Novo contato',away:'Resposta automática',history:'Histórico WhatsApp',flow:'Fluxo automático',welcome:'Boas-vindas',survey:'Pesquisa de avaliação',rating:'Avaliação',failed:'Falha no envio',editMessage:'Editou mensagem',deleteMessage:'Apagou mensagem',recoverMedia:'Recuperou mídia',archiveMedia:'Acessou mídia arquivada',greeting:'Saudação ao assumir',transferNotice:'Aviso de transferência'}
function formatAuditAction(raw){
  if(actions[raw])return actions[raw]
  if(raw.startsWith('editMessage '))return raw.endsWith('failed')?'Falha ao editar mensagem':'Editou mensagem'
  if(raw.startsWith('deleteMessage '))return raw.endsWith('failed')?'Falha ao apagar mensagem':'Apagou mensagem'
  return raw
}
function serviceRowHtml(item,index,total){
  const sDict=sectorDict()
  const sec=sDict[item.sector]?item.sector:'triagem'
  return `<div class="svc-row">
    <span class="svc-num" aria-hidden="true">${index+1}</span>
    <input type="text" name="serviceLabel" required maxlength="100" value="${esc(item.label)}" placeholder="Ex.: Reconhecimento de firma" aria-label="Nome do serviço ${index+1}">
    <select name="serviceSector" aria-label="Setor do serviço ${index+1}">${options(sDict,sec)}</select>
    <div class="svc-actions">
      ${btn('svcUp',iconSvg('up'),String(index),'',index===0?'disabled aria-label="Mover serviço para cima"':'aria-label="Mover serviço para cima"')}
      ${btn('svcDown',iconSvg('down'),String(index),'',index===total-1?'disabled aria-label="Mover serviço para baixo"':'aria-label="Mover serviço para baixo"')}
      ${btn('svcDel','Remover',String(index),'','aria-label="Remover serviço"')}
    </div>
  </div>`
}
function syncFlowSectorSelects(){
  const flowForm=$('#flow-settings')
  if(!flowForm)return
  const sDict=sectorDict()
  const key=JSON.stringify(sDict)
  if(flowForm.dataset.sectorKey===key)return
  flowForm.dataset.sectorKey=key
  for(const sel of flowForm.querySelectorAll('select[name=serviceSector]')){
    const cur=sDict[sel.value]?sel.value:'triagem'
    sel.innerHTML=options(sDict,cur)
  }
}
function readFlowServices(form){
  if(!form)return []
  return [...form.querySelectorAll('.svc-row')].map(row=>({
    label:row.querySelector('[name=serviceLabel]')?.value||'',
    sector:row.querySelector('[name=serviceSector]')?.value||'triagem'
  }))
}
function renderFlowServices(list){
  const box=$('#flow-services')
  if(!box)return
  box.innerHTML=list.length
    ? list.map((item,i)=>serviceRowHtml(item,i,list.length)).join('')
    : '<small>Nenhum serviço configurado. Adicione ao menos um serviço numerado para roteamento.</small>'
  updateFlowPreview()
}
function updateFlowPreview(){
  const form=$('#flow-settings')
  if(!form)return
  const enabled=!!form.elements.flowEnabled?.checked
  const pill=$('#flow-status-pill')
  if(pill){
    pill.textContent=enabled?'Automação ativa':'Desligada (opt-in)'
    pill.className='status-pill'+(enabled?' on':'')
  }
  const welcome=(form.elements.welcomeText?.value||'').trim()
  const claim=(form.elements.claimText?.value||'').trim()
  const list=readFlowServices(form).map(x=>({label:x.label.trim(),sector:x.sector})).filter(x=>x.label)
  const numbered=list.map((item,i)=>`${i+1} - ${item.label}`).join('\n')
  const welcomePreview=[welcome||'(Escreva o texto inicial de boas-vindas)',numbered].filter(Boolean).join('\n\n')
  const meIdentity=identityOf(state?.me?.name||'Atendente',state?.me?.jobTitle)
  const claimPreview=(claim||'Olá! Meu nome é {nome} e vou dar continuidade ao seu atendimento.').replaceAll('{nome}',meIdentity)
  const wEl=$('#preview-welcome')
  const cEl=$('#preview-claim')
  if(wEl)wEl.textContent=welcomePreview
  if(cEl)cEl.textContent=claimPreview
}
const pageHead=(titleText,actionHtml='',eyebrow='NOTARE · GESTÃO')=>`<div class="page-head"><div class="page-head-title"><span class="eyebrow">${esc(eyebrow)}</span><h1>${esc(titleText)}</h1></div>${actionHtml?`<div class="page-head-actions">${actionHtml}</div>`:''}</div>`
function shortcutsListHtml(list){
  if(!list.length)return '<small>Nenhum modelo rápido cadastrado ainda. Use “+ Novo modelo” para criar respostas acessíveis com /.</small>'
  return list.map(sc=>`<div class="shortcut-row"><div class="shortcut-meta"><div class="row"><strong class="mono">/${esc(sc.key)}</strong><span class="tag-pill">${esc(sectorLabel(sc.sector))}</span></div><small>${esc(sc.text)}</small></div><div class="row shortcut-actions">${btn('shortcut','Editar',sc.id,'ghost-sm')}${btn('deleteShortcut','Excluir',sc.id,'ghost-sm danger')}</div></div>`).join('')
}
function openShortcutsModal(){
  if(!state)return
  const list=Array.isArray(state.shortcuts)?state.shortcuts:[]
  modal('shortcutsManage','Modelos rápidos (/)',`<div class="row"><small>Digite / no campo de mensagem para inserir rapidamente.</small>${btn('shortcut','+ Novo modelo','','primary ghost-sm')}</div><div class="stack shortcut-modal-list">${shortcutsListHtml(list)}</div>`,'','')
}
function management(){
  const {wa,settings:s}=state
  const page=$('#page')
  if(view==='config'){
    if(!$('#settings')){
      const sDict=sectorDict()
      const flowHtml=hasFlowContract(state)?`
      <form class="stack cfg-card" id="flow-settings" data-form="settings">
        <div class="row"><h2>Automação de atendimento</h2><span id="flow-status-pill" class="status-pill${s.flowEnabled?' on':''}">${s.flowEnabled?'Automação ativa':'Desligada (opt-in)'}</span></div>
        <small>As automações começam desligadas até a ativação expressa da administração. Mensagens automáticas são identificadas sem atendente responsável.</small>
        ${check('flowEnabled',!!s.flowEnabled,'Ativar automação de boas-vindas, roteamento e continuidade')}
        ${area('Mensagem de boas-vindas','welcomeText',s.welcomeText??'','placeholder="Olá! Bem-vindo ao Tabelionato Notare. Escolha uma opção abaixo:"',2048)}
        <div class="stack">
          <div class="row"><h3>Serviços numerados roteados</h3>${btn('svcAdd','+ Adicionar serviço')}</div>
          <small>Cada número responde automaticamente e direciona a conversa ao setor escolhido.</small>
          <div id="flow-services" class="svc-list"></div>
        </div>
        ${area('Saudação ao assumir atendimento (independe do menu; use {nome} para nome e função)','claimText',s.claimText??'','placeholder="Olá! Sou {nome} e darei continuidade ao seu atendimento."',2048)}
        <label>Tempo limite de aceite de transferência (min)<input type="number" name="transferTimeoutMin" min="0" max="120" step="1" value="${esc(s.transferTimeoutMin??0)}"></label>
        <small>0 desativa. Se expirar, a conversa volta automaticamente para a fila livre do setor.</small>
        <div class="callout"><strong>Saudação ao assumir e transferências:</strong> a saudação acima é enviada sempre que alguém assume ou aceita a conversa com o WhatsApp online, sem depender do menu inicial. Ao transferir, o cliente recebe aviso de encaminhamento e a conversa aguarda aceite explícito (via Assumir) do atendente designado ou da fila.</div>
        <div class="callout"><strong>Avaliação opcional no fechamento:</strong> quando a automação estiver ativa e o atendimento for encerrado, o cliente recebe uma solicitação opcional para avaliar o atendimento (nota de 1 a 5). A resposta é facultativa e não condiciona nenhum serviço do cartório.</div>
        <div class="preview-box" aria-live="polite">
          <h3>Prévia das mensagens automáticas</h3>
          <article class="bubble out auto"><strong>Atendimento automático · Boas-vindas</strong><p id="preview-welcome"></p></article>
          <article class="bubble out auto"><strong>Atendimento automático · Ao assumir (independe do menu)</strong><p id="preview-claim"></p></article>
        </div>
        <button class="primary">Salvar automação</button>
      </form>`:''
      page.innerHTML=`<div class="stack">${pageHead(tabs.config)}<div id="channel" class="cfg-card stack"></div>
      <section id="sectors-card" class="cfg-card stack">
        <h2>Setores de atendimento</h2>
        <small>Crie, renomeie ou remova setores da unidade. O setor Triagem é obrigatório.</small>
        <form id="sector-add-form" data-form="sector" class="row sector-add-form">
          <input type="text" name="label" required maxlength="60" placeholder="Nome do novo setor (ex.: Registro Civil)" aria-label="Nome do novo setor">
          <button class="primary">+ Adicionar setor</button>
        </form>
        <div id="sectors-list" class="stack sector-list"></div>
      </section>
      <form class="stack cfg-card" id="settings" data-form="settings">
      <h2>Fora do expediente</h2><small>Horário da Bahia. Ao ativar, o sistema responderá automaticamente fora do intervalo.</small>
      <div class="wrap">${field('Abertura','start',s.start,'time')}${field('Fechamento','end',s.end,'time')}</div>
      ${area('Resposta automática','awayText',s.awayText)}
      ${check('awayEnabled',s.awayEnabled,'Ativar resposta automática')}
      <button class="primary">Salvar configurações</button></form>${flowHtml}
      <section id="shortcuts-card" class="cfg-card stack">
        <div class="row"><h2>Modelos rápidos (/)</h2>${btn('shortcut','+ Novo modelo','','primary ghost-sm')}</div>
        <small>Respostas padronizadas acessíveis ao digitar / no campo de mensagem do atendimento.</small>
        <div id="shortcuts-list" class="stack"></div>
      </section></div>`
      if(hasFlowContract(state)){
        const initial=(Array.isArray(s.services)?s.services:[]).map(x=>({label:String(x?.label??''),sector:sDict[x?.sector]?x.sector:'triagem'}))
        renderFlowServices(initial)
        const flowForm=$('#flow-settings')
        flowForm.dataset.sectorKey=JSON.stringify(sDict)
        flowForm.oninput=updateFlowPreview
        flowForm.onchange=updateFlowPreview
      }
    }
    $('#channel').innerHTML=`<h2>WhatsApp</h2><p>${esc(wa.error||$('#connection').textContent)}</p>
      ${wa.qr?.startsWith('data:image/png')?'<img id="qr" src="'+esc(wa.qr)+'" alt="QR de vínculo do WhatsApp">':''}
      <p>No celular, abra Aparelhos conectados e escolha Conectar aparelho. Não compartilhe o QR.</p>
      <small>Conexão não oficial via Baileys. Há risco de desconexão ou bloqueio.</small>
      ${wa.status==='offline'?btn('connect','Conectar','','primary'):btn('disconnect','Desconectar')}`
    const secListEl=$('#sectors-list')
    if(secListEl){
      const secHtml=sectorList().map(sec=>`<div class="sector-row"><div class="sector-row-info"><strong>${esc(sec.label)}</strong><small class="mono">${esc(sec.id)}</small></div><div class="row sector-row-actions"><button type="button" class="ghost-sm" data-do="renameSector" data-sector-id="${esc(sec.id)}">Renomear</button>${sec.id==='triagem'?'<span class="tag-pill">Obrigatório</span>':`<button type="button" class="ghost-sm danger" data-do="deleteSector" data-sector-id="${esc(sec.id)}">Remover</button>`}</div></div>`).join('')
      if(secListEl.dataset.key!==secHtml){secListEl.innerHTML=secHtml;secListEl.dataset.key=secHtml}
    }
    syncFlowSectorSelects()
    const scListEl=$('#shortcuts-list')
    if(scListEl){
      const scHtml=shortcutsListHtml(Array.isArray(state.shortcuts)?state.shortcuts:[])
      if(scListEl.dataset.key!==scHtml){scListEl.innerHTML=scHtml;scListEl.dataset.key=scHtml}
    }
  }
  if(view==='profile'){
    const me=state.me
    if(!$('#profile-form')){
      page.innerHTML=`<div class="stack profile-page">${pageHead(tabs.profile,'','NOTARE · MEU PERFIL')}
        <section id="profile-photo-card" class="cfg-card stack"></section>
        <form id="profile-form" class="cfg-card stack" data-form="profile">
          <h2>Meus dados</h2>
          ${field('Nome completo','name',me.name,'text','required maxlength="120"')}
          ${field('Função no tabelionato (opcional)','jobTitle',me.jobTitle??'','text','maxlength="120" placeholder="Ex.: Escrevente, Auxiliar de Protesto"')}
          <div class="sig-preview"><small>Prévia da assinatura em negrito (aplicada pelo sistema no envio):</small><strong id="profile-sig-preview"></strong></div>
          <div class="profile-pwd stack">
            <div class="row"><h3>Alterar senha</h3><span class="tag-pill">Opcional</span></div>
            <small>Preencha apenas se desejar trocar sua senha de acesso.</small>
            <div class="profile-pwd-grid">
              ${field('Senha atual','currentPassword','','password','autocomplete="current-password"')}
              ${field('Nova senha','newPassword','','password','minlength="8" maxlength="256" autocomplete="new-password" placeholder="8 a 256 caracteres"')}
            </div>
          </div>
          <div class="row"><button class="primary">Salvar perfil</button></div>
        </form>
      </div>`
      const form=$('#profile-form')
      form.elements.name.oninput=updateProfileSigPreview
      form.elements.jobTitle.oninput=updateProfileSigPreview
      updateProfileSigPreview()
    }
    const photoCard=$('#profile-photo-card')
    if(photoCard){
      const hasPhoto=!!safeAvatarUrl(me.avatarUrl)
      const photoKey=me.name+'|'+(me.avatarUrl||'')
      if(photoCard.dataset.key!==photoKey){
        photoCard.dataset.key=photoKey
        photoCard.innerHTML=`<h2>Foto de perfil</h2>
          <div class="profile-photo-row">
            ${userAvatarHtml(me,'avatar-xl')}
            <div class="stack profile-photo-info">
              <div class="wrap">
                <input type="file" id="profile-photo-input" accept="image/jpeg,image/png,image/webp" hidden>
                ${btn('pickAvatar',`${iconSvg('camera')} Alterar foto`,'','primary btn-ico')}
                ${hasPhoto?btn('removeAvatar','Remover foto'):''}
              </div>
              <small>JPEG, PNG ou WebP até 2 MiB. Sua foto aparece no Ranking, no Início e na Equipe.</small>
            </div>
          </div>`
        const inp=$('#profile-photo-input')
        if(inp)inp.onchange=async()=>{
          const file=inp.files?.[0]
          inp.value=''
          if(!file)return
          try{
            await uploadUserPhoto(file)
            notice('Foto de perfil atualizada')
          }catch(err){notice(err.message||'Falha ao enviar foto de perfil')}
        }
      }
    }
  }
  if(view==='team')page.innerHTML=pageHead(tabs.team,admin()?btn('user','+ Usuário','','primary'):'')+state.users.map(u=>{
    const pm=userPresenceMeta(u)
    const openCount=userOpenCount(u)
    const pendCount=userPendingTransfers(u)
    const sectorPills=u.role==='admin'
      ? '<span class="tag-pill">Administração</span>'
      : userSectorIds(u).map(sid=>`<span class="tag-pill">${esc(sectorLabel(sid))}</span>`).join('')
    const meta=[
      u.login,
      u.active?'Ativo':'Inativo',
      openCount+' em atendimento',
      pendCount>0?pendCount+(pendCount===1?' transferência pendente':' transferências pendentes'):''
    ].filter(Boolean).join(' · ')
    return `<div class="entry row team-entry">${userAvatarHtml(u)}<div class="team-meta"><div class="team-name-line"><strong>${esc(u.name)}</strong>${u.jobTitle?`<span> · ${esc(u.jobTitle)}</span>`:''} ${sectorPills} <span class="avail-pill ${pm.cls}">${pm.dot} ${pm.label}</span></div><small>${esc(meta)}</small></div>${admin()?btn('user','Editar',u.id):''}</div>`
  }).join('')
  if(view==='audit')page.innerHTML=pageHead(tabs.audit)+(state.audit.map(a=>`<div class="entry row"><div>${esc(formatAuditAction(a.action))} · ${esc(a.userId?user(a.userId):'Sistema')}<small>${date(a.at)}</small></div>${a.chatId?btn('chat','Ver conversa',a.chatId):''}</div>`).join('')||empty('Nenhum registro de auditoria ainda.'))
}
function openQuickSearch(){
  if(!state)return
  if(!dialog.open)returnFocus=document.activeElement
  closeHistory()
  closeArchive()
  quickSearchOpen=true
  dialog.classList.remove('wide','archive-dialog')
  dialog.removeAttribute('aria-describedby')
  dialog.innerHTML=`<div class="stack"><div class="row"><h2 id="title">Ir para… (Ctrl+K)</h2>${btn('cancel','Fechar')}</div>
    <input type="search" id="quick-k-input" placeholder="Conversa, telefone, protocolo ou tela…" aria-label="Busca rápida">
    <div id="quick-k-list" class="k-list"></div></div>`
  if(!dialog.open)dialog.showModal()
  const inp=$('#quick-k-input'), box=$('#quick-k-list')
  const draw=()=>{
    const q=inp.value.trim().toLowerCase()
    const navItems=Object.entries(tabs).filter(([k])=>(admin()||!['audit','config'].includes(k))&&(k!=='ranking'||hasRankingContract(state)))
      .filter(([,label])=>!q||label.toLowerCase().includes(q))
      .map(([k,label])=>`<button type="button" data-do="view" data-id="${esc(k)}"><span>${esc(label)}</span><small>Tela</small></button>`)
    const chatItems=state.chats.filter(c=>!q||[c.name,c.phone,c.protocol,c.cpf,...c.tags].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,12)
      .map(c=>`<button type="button" data-do="chat" data-id="${esc(c.id)}"><span>${esc(c.name||c.phone)}</span><small class="mono">${esc(c.protocol||c.phone)}</small></button>`)
    box.innerHTML=[...chatItems,...navItems].join('')||'<small>Nenhum resultado.</small>'
  }
  inp.oninput=draw
  inp.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();box.querySelector('button')?.click()}
  }
  draw()
  inp.focus()
}
async function click(cmd,id,btnEl){
  const c=chat()
  switch(cmd){
    case 'cancel':return dialog.close()
    case 'menu':return $('#menu').setAttribute('aria-expanded',$('aside').classList.toggle('expanded'))
    case 'quickSearch':return openQuickSearch()
    case 'view':return navigate(id)
    case 'chat':return openChat(id)
    case 'back':return openChat(null)
    case 'filter':filter=id;return queue()
    case 'copyProtocol':{
      const target=state?.chats.find(x=>x.id===id)||c
      if(target?.protocol)copyText(target.protocol.trim(),'Protocolo de atendimento')
      return
    }
    case 'copyValue':return copyText(id,'Protocolo de atendimento')
    case 'history':return openHistoryDialog(state?.chats.find(x=>x.id===id)||c)
    case 'archive':return openArchiveDialog(id?state?.chats.find(x=>x.id===id)||null:null)
    case 'pickFile':{
      const el=id==='archive'?$('#archive-file'):$('#compose-file')
      el?.click()
      return
    }
    case 'pickAvatar':{
      $('#profile-photo-input')?.click()
      return
    }
    case 'removeAvatar':{
      await act({action:'removeAvatar'})
      notice('Foto de perfil removida')
      return
    }
    case 'clearAttach':{
      if(id==='archive')archivePendingFile=null
      else pendingFile=null
      renderComposerBars()
      return
    }
    case 'recStart':return startRecording(id==='archive'?'archive':'main')
    case 'recSend':return stopRecording(false)
    case 'recCancel':return stopRecording(true)
    case 'archiveBack':
      if(archiveModal){
        archiveModal.selected=null
        archivePendingFile=null
        if(recorder?.scope==='archive')stopRecording(true)
        const head=$('#archive-detail-head')
        if(head)delete head.dataset.phone
        renderArchiveDetail('keep')
        renderArchiveContacts()
      }
      return
    case 'archiveSelect':{
      if(!archiveModal)return
      const picked=archiveModal.contacts.find(x=>x.phone===id)
      if(!picked)return
      archivePendingFile=null
      if(recorder?.scope==='archive')stopRecording(true)
      archiveModal.selected={phone:picked.phone,name:picked.name,chatId:picked.chatId}
      archiveModal.msgQuery=''
      archiveModal.typeFilter='all'
      archiveModal.remote=[]
      archiveModal.nextBefore=null
      archiveModal.msgsLoaded=false
      archiveModal.msgsError=''
      archiveModal.status=''
      archiveModal.lastHtml=''
      renderArchiveContacts()
      renderArchiveDetail('bottom')
      return loadArchiveMessages(false,'bottom')
    }
    case 'archiveMoreContacts':return loadArchiveContacts(true)
    case 'archiveMoreMsgs':return loadArchiveMessages(true,'preserve-top')
    case 'archiveType':
      if(archiveModal){
        archiveModal.typeFilter=id in archiveTypeLabels?id:'all'
        renderArchiveDetail('bottom')
      }
      return
    case 'archiveReload':
      if(archiveModal){
        archiveModal.status=''
        return loadArchiveMessages(false,'bottom')
      }
      return
    case 'archiveRequest':{
      if(!archiveModal?.selected||archiveModal.requesting)return
      const phone=archiveModal.selected.phone,tok=archiveModal.token
      archiveModal.requesting=true
      archiveModal.msgsError=''
      archiveModal.status='Solicitando histórico ao WhatsApp…'
      renderArchiveDetail('keep')
      try{
        await act({action:'history',phone})
        if(archiveModal&&archiveModal.token===tok&&archiveModal.selected?.phone===phone){
          archiveModal.requesting=false
          archiveModal.status='Solicitação enviada ao WhatsApp. Clique em Recarregar após alguns instantes.'
          renderArchiveDetail('keep')
        }
      }catch(e){
        if(archiveModal&&archiveModal.token===tok){
          archiveModal.requesting=false
          archiveModal.status=''
          archiveModal.msgsError=e.message||'Não foi possível solicitar o histórico ao WhatsApp'
          renderArchiveDetail('keep')
        }
        notice(e.message)
      }
      return
    }
    case 'recoverMedia':{
      const phone=btnEl?.dataset.phone||''
      if(!phone||!id)return
      if(historyModal){
        if(historyModal.recoveringId)return
        const tok=historyModal.token
        historyModal.recoveringId=id
        historyModal.error=''
        renderHistoryBody('keep')
        try{
          await act({action:'recoverMedia',phone,messageId:id})
          if(historyModal&&historyModal.token===tok){
            historyModal.recoveringId=null
            const fresh=await fetchHistoryPage({chatId:historyModal.chatId})
            if(historyModal&&historyModal.token===tok){
              const byId=new Map(fresh.messages.map(m=>[m.id,m]))
              historyModal.remote=historyModal.remote.map(m=>byId.get(m.id)||m)
              const found=historyModal.remote.find(m=>m.id===id)
              if(found&&!found.media){found.recoverable=false;found.media={id,url:'/api/archive-media/'+encodeURIComponent(id),name:found.text||'anexo',mime:'application/octet-stream'}}
              renderHistoryBody('keep')
            }
            notice('Mídia recuperada com sucesso')
          }
        }catch(e){
          if(historyModal&&historyModal.token===tok){
            historyModal.recoveringId=null
            historyModal.error=e.message||'Não foi possível recuperar a mídia arquivada.'
            renderHistoryBody('keep')
          }
          notice(e.message||'Não foi possível recuperar a mídia arquivada.')
        }
        return
      }
      if(archiveModal){
        if(archiveModal.recoveringId)return
        const tok=archiveModal.token
        archiveModal.recoveringId=id
        archiveModal.msgsError=''
        renderArchiveDetail('keep')
        try{
          await act({action:'recoverMedia',phone,messageId:id})
          if(archiveModal&&archiveModal.token===tok){
            archiveModal.recoveringId=null
            const fresh=await fetchHistoryPage({phone,q:archiveModal.msgQuery.trim()})
            if(archiveModal&&archiveModal.token===tok){
              const byId=new Map(fresh.messages.map(m=>[m.id,m]))
              archiveModal.remote=archiveModal.remote.map(m=>byId.get(m.id)||m)
              const found=archiveModal.remote.find(m=>m.id===id)
              if(found&&!found.media){found.recoverable=false;found.media={id,url:'/api/archive-media/'+encodeURIComponent(id),name:found.text||'anexo',mime:'application/octet-stream'}}
              renderArchiveDetail('keep')
            }
            notice('Mídia recuperada com sucesso')
          }
        }catch(e){
          if(archiveModal&&archiveModal.token===tok){
            archiveModal.recoveringId=null
            archiveModal.msgsError=e.message||'Não foi possível recuperar a mídia arquivada.'
            renderArchiveDetail('keep')
          }
          notice(e.message||'Não foi possível recuperar a mídia arquivada.')
        }
      }
      return
    }
    case 'editMsg':{
      btnEl?.closest('details')?.removeAttribute('open')
      const m=c?.messages.find(x=>x.id===id)
      if(!c||!m||!m.canEdit||m.deletedAt)return
      return modal('editMessage','Editar mensagem',`<div class="callout">A solicitação de edição será enviada ao WhatsApp. A atualização depende do recebimento no aplicativo do destinatário.</div>${area('Novo texto da mensagem','text',m.text,'required')}`,m.id,'Enviar edição',`data-chat-id="${esc(c.id)}"`)
    }
    case 'deleteMsg':{
      btnEl?.closest('details')?.removeAttribute('open')
      const m=c?.messages.find(x=>x.id===id)
      if(!c||!m||!m.canDelete||m.deletedAt)return
      if(!confirm('Solicitar "Apagar para todos" no WhatsApp? A remoção depende da entrega no aplicativo do destinatário.'))return
      try{
        await act({action:'deleteMessage',chatId:c.id,messageId:m.id})
        notice('Solicitação de exclusão enviada ao WhatsApp')
      }catch(e){
        notice(e.message||'Falha ao solicitar exclusão. Não há confirmação de entrega.')
      }
      return
    }
    case 'historyMore':return loadHistoryBatch(true)
    case 'historyReload':
      if(historyModal){
        historyModal.status=''
        return loadHistoryBatch(false)
      }
      return
    case 'historyRequest':{
      if(!historyModal||historyModal.requesting)return
      const targetId=historyModal.chatId,tok=historyModal.token
      historyModal.requesting=true
      historyModal.error=''
      historyModal.status='Solicitando histórico ao WhatsApp…'
      renderHistoryBody()
      try{
        await act({action:'history',chatId:targetId})
        if(historyModal&&historyModal.token===tok){
          historyModal.requesting=false
          historyModal.status='Solicitação enviada ao WhatsApp. Clique em Recarregar histórico após alguns instantes.'
          renderHistoryBody()
        }
      }catch(e){
        if(historyModal&&historyModal.token===tok){
          historyModal.requesting=false
          historyModal.status=''
          historyModal.error=e.message||'Não foi possível solicitar o histórico ao WhatsApp'
          renderHistoryBody()
        }
        notice(e.message)
      }
      return
    }
    case 'svcAdd':{
      const form=$('#flow-settings')
      if(!form)return
      const list=readFlowServices(form)
      if(list.length>=30){notice('Limite máximo de 30 serviços.');return}
      list.push({label:'',sector:'triagem'})
      renderFlowServices(list)
      form.querySelector('.svc-row:last-child [name=serviceLabel]')?.focus()
      return
    }
    case 'svcDel':{
      const form=$('#flow-settings')
      if(!form)return
      const list=readFlowServices(form)
      list.splice(Number(id),1)
      renderFlowServices(list)
      return
    }
    case 'svcUp':case 'svcDown':{
      const form=$('#flow-settings')
      if(!form)return
      const list=readFlowServices(form)
      const i=Number(id),j=cmd==='svcUp'?i-1:i+1
      if(j<0||j>=list.length)return
      ;[list[i],list[j]]=[list[j],list[i]]
      renderFlowServices(list)
      return
    }
    case 'theme':
      night=!night
      document.documentElement.classList.toggle('night',night)
      try{localStorage.setItem('notare.theme',night?'night':'light')}catch{}
      if(state)render(true)
      return
    case 'alerts':
      alerts=!alerts
      if(alerts){
        if(window.AudioContext)context??=new AudioContext()
        await context?.resume()
        if(window.Notification?.permission==='default')await Notification.requestPermission()
        notice(window.Notification?.permission==='granted'?'Som e notificações ativados':'Notificações indisponíveis. Som ativado nesta sessão.')
      }
      if(state)render(true)
      return
    case 'mode':{
      const ta=$('#compose textarea')
      const value=ta?.value||''
      if(value && !confirm('Descartar rascunho e mudar o tipo de mensagem?'))return
      if(chatId)drafts.delete(chatId+':'+mode)
      pendingFile=null
      replyTarget=null
      slashOpen=false
      slashIndex=0
      if(recorder?.scope==='main')stopRecording(true)
      mode=mode==='send'?'note':'send'
      thread();return $('#compose textarea')?.focus()
    }
    case 'toggleSort':
      qSort=qSort==='wait'?'recent':'wait'
      return queue()
    case 'toggleThreadSearch':{
      if(!c)return
      threadSearchOpen=!threadSearchOpen
      if(!threadSearchOpen){threadSearchQuery='';threadMatchIdx=0}
      thread()
      if(threadSearchOpen)$('#thread-q')?.focus()
      return
    }
    case 'threadSearchPrev':
      threadMatchIdx--
      return updateThreadSearchMatches(true)
    case 'threadSearchNext':
      threadMatchIdx++
      return updateThreadSearchMatches(true)
    case 'replyMsg':{
      if(!c||!editable(c))return
      const m=c.messages.find(x=>x.id===id)
      if(!m||m.direction==='note'||m.deletedAt)return
      if(mode==='note'){mode='send';thread()}
      replyTarget={id:m.id,authorName:authorOf(m,c,false),text:(m.text||m.media?.name||'Anexo').slice(0,240)}
      renderComposerBars()
      $('#compose textarea')?.focus()
      return
    }
    case 'clearReply':
      replyTarget=null
      return renderComposerBars()
    case 'jumpMsg':{
      if(!id){notice('Mensagem original não está nesta conversa.');return}
      const target=$('#history')?.querySelector(`article[data-msg-id="${CSS.escape(id)}"]`)
      if(!target){notice('Mensagem citada não encontrada nesta conversa.');return}
      target.scrollIntoView({behavior:'smooth',block:'center'})
      flashBubble(target)
      return
    }
    case 'toggleSlash':{
      if(mode!=='send')return
      slashOpen=!slashOpen
      slashIndex=0
      renderSlashMenu()
      if(slashOpen)$('#compose textarea')?.focus()
      return
    }
    case 'pickSlash':{
      const sc=(state?.shortcuts||[]).find(s=>s.id===id)
      if(sc)applySlashShortcut(sc)
      return
    }
    case 'manageShortcuts':
      slashOpen=false
      renderSlashMenu()
      return openShortcutsModal()
    case 'shortcut':{
      const sc=(state?.shortcuts||[]).find(s=>s.id===id)||{}
      const allowed=mySectorDict()
      const defSec=sc.sector&&allowed[sc.sector]?sc.sector:(chat()?.sector&&allowed[chat().sector]?chat().sector:Object.keys(allowed)[0]||'triagem')
      return modal('shortcut',id?'Editar modelo rápido':'Novo modelo rápido',
        select('Setor','sector',allowed,defSec)+
        field('Palavra-chave (sem /)','key',sc.key||'','text','required maxlength="60" placeholder="Ex.: certidao"')+
        area('Texto do modelo','text',sc.text||'','required placeholder="Texto inserido ao usar /palavra-chave…"',8192),id,'Salvar modelo')
    }
    case 'deleteShortcut':{
      if(!id||!confirm('Excluir este modelo rápido?'))return
      await act({action:'deleteShortcut',id})
      notice('Modelo removido')
      if(dialog.open&&$('dialog form[data-form="shortcutsManage"]'))openShortcutsModal()
      return
    }
    case 'renameSector':{
      const secId=btnEl?.dataset.sectorId||id
      const sec=sectorList().find(s=>s.id===secId)
      if(!sec)return
      return modal('sector','Renomear setor',field('Nome do setor','label',sec.label,'text','required maxlength="60"'),sec.id,'Salvar')
    }
    case 'deleteSector':{
      const secId=btnEl?.dataset.sectorId||id
      if(!secId||secId==='triagem')return
      if(!confirm(`Remover o setor "${sectorLabel(secId)}"? Conversas encerradas e serviços do fluxo passarão para Triagem.`))return
      await act({action:'deleteSector',id:secId})
      notice('Setor removido')
      return
    }
    case 'release':{
      const target=state?.chats.find(x=>x.id===id)||c
      if(!target||!editable(target)||!target.ownerId)return
      return modal('release','Devolver à fila',
        '<div class="callout">A conversa voltará para a fila livre do setor atual para que outro atendente possa assumi-la.</div>'+
        area('Nota para a equipe (opcional)','note','','placeholder="Ex.: Aguardando retorno do cliente sobre a escritura…"',1000),
        target.id,'Devolver à fila')
    }
    case 'declineTransfer':{
      const target=state?.chats.find(x=>x.id===id)||c
      if(!target||!canDeclineTransfer(target))return
      const sDict=sectorDict()
      const hasOrigin=!!(target.transferFromSector&&sDict[target.transferFromSector])
      const modeOpts=hasOrigin
        ? {origin:'Devolver ao setor de origem ('+sDict[target.transferFromSector]+')',queue:'Liberar na fila deste setor ('+sectorLabel(target.sector)+')'}
        : {queue:'Liberar na fila deste setor ('+sectorLabel(target.sector)+')'}
      return modal('declineTransfer','Recusar transferência',
        select('Destino da conversa','mode',modeOpts,hasOrigin?'origin':'queue')+
        area('Motivo (opcional)','reason','','placeholder="Ex.: Assunto pertence a outro setor ou atendente…"',500),
        target.id,'Confirmar recusa')
    }
    case 'priority':{
      const target=state?.chats.find(x=>x.id===id)||c
      if(!target||target.status!=='open')return
      const cur=PRIORITY_ORDER.includes(target.priority)?target.priority:'normal'
      const next=PRIORITY_ORDER[(PRIORITY_ORDER.indexOf(cur)+1)%PRIORITY_ORDER.length]
      await act({action:'priority',chatId:target.id,priority:next})
      notice('Prioridade: '+PRIORITY_LABELS[next])
      return
    }
    case 'start':return modal(cmd,'Novo contato',field('Telefone com DDI e DDD','phone','','tel','required placeholder="55…"')+field('Nome','name','','text','maxlength="120"'),'','Iniciar conversa')
    case 'transfer':
      if(!c)return
      modal(cmd,'Transferir',
        '<div class="callout">Ao transferir, o cliente receberá aviso de encaminhamento. A conversa ficará aguardando aceite explícito do atendente designado ou da fila pelo botão Assumir.</div>'+
        select('Setor','sector',sectorDict(),c.sector)+
        select('Responsável','ownerId',{})+
        `<label>Assunto / Serviço<input type="text" name="service" maxlength="100" list="notare-services-list" value="${esc(c.service||'')}" placeholder="Ex.: Procuração, Escritura…"></label>`+
        servicesDatalistHtml()+
        select('Prioridade','priority',PRIORITY_LABELS,c.priority||'normal')+
        '<label>Resumo de passagem (visível à equipe)<textarea name="note" rows="3" maxlength="1000" placeholder="Ex.: Cliente enviou certidão, falta conferir RG do cônjuge…"></textarea></label>',
        c.id,'Transferir')
      $('dialog select[name=sector]').onchange=owners
      return owners()
    case 'edit':return c&&ficha(c)
    case 'user':{
      const u=state.users.find(t=>t.id===id)||{}
      const curRole=u.role||'triagem'
      const checkedSet=new Set(u.id?userSectorIds(u):[curRole==='admin'?'triagem':curRole])
      const secChecks=sectorList().map(s=>`<label class="sector-check-item"><input type="checkbox" name="sectorCheck" value="${esc(s.id)}" ${checkedSet.has(s.id)?'checked':''}><span>${esc(s.label)}</span></label>`).join('')
      modal(cmd,'Usuário',
        field('Nome completo','name',u.name,'text','required maxlength="120"')+
        field('Função no tabelionato (opcional)','jobTitle',u.jobTitle??'','text','maxlength="120" placeholder="Ex.: Escrevente, Auxiliar de Protesto"')+
        '<div class="sig-preview"><small>Prévia da assinatura em negrito (aplicada pelo sistema no envio):</small><strong id="user-sig-preview"></strong></div>'+
        field('Login','login',u.login)+
        field(id?'Nova senha (opcional)':'Senha','password','','password','minlength="8" maxlength="256" autocomplete="new-password" '+(id?'':'required'))+
        select('Perfil de acesso','role',roleDict(),curRole)+
        `<fieldset id="user-sectors-box" class="sector-checks"${curRole==='admin'?' hidden':''}><legend>Setores autorizados (multissetor)</legend><div class="sector-checks-grid">${secChecks}</div></fieldset>`+
        check('active',u.active??true,'Ativo'),id)
      const form=$('dialog form[data-form="user"]')
      form.elements.name.oninput=updateUserSigPreview
      form.elements.jobTitle.oninput=updateUserSigPreview
      form.elements.role.onchange=()=>{
        const r=form.elements.role.value
        const box=$('#user-sectors-box')
        if(box)box.hidden=r==='admin'
        if(r!=='admin'){
          const cb=form.querySelector(`input[name="sectorCheck"][value="${CSS.escape(r)}"]`)
          if(cb)cb.checked=true
        }
      }
      updateUserSigPreview()
      return
    }
  }
  const question={disconnect:'Desconectar o WhatsApp da equipe?',close:'Encerrar atendimento?'}[cmd]
  if(question&&!confirm(question))return
  if(['claim','close','reopen'].includes(cmd)&&!c)return
  await act({action:cmd,...(id?{id}:['claim','close','reopen'].includes(cmd)?{chatId:c.id}:{})})
}
document.addEventListener('error',e=>{
  if(e.target?.classList?.contains('user-avatar-img'))e.target.remove()
},true)
document.addEventListener('change',e=>{
  const availSel=e.target.closest('select[data-avail]')
  if(availSel&&state){
    const status=availSel.value
    act({action:'availability',status})
      .then(()=>notice('Status atualizado: '+(AVAIL_META[status]?.label||status)))
      .catch(err=>{
        notice(err.message)
        if(state)availSel.value=state.me.availability||'available'
      })
    return
  }
  if(e.target.id==='q-sector'){qSector=e.target.value;queue();return}
  if(e.target.id==='q-service'){qService=e.target.value;queue();return}
  if(e.target.id==='q-priority'){qPriority=e.target.value;queue();return}
})
document.addEventListener('click',e=>{
  const speedBtn=e.target.closest('button[data-audio-speed]')
  if(speedBtn){
    const audio=speedBtn.closest('.audio-wrap')?.querySelector('audio')
    if(audio){
      const speeds=[1,1.5,2]
      const cur=Number(speedBtn.dataset.audioSpeed)||1
      const next=speeds[(speeds.indexOf(cur)+1)%speeds.length]
      audio.playbackRate=next
      speedBtn.dataset.audioSpeed=String(next)
      speedBtn.textContent=next+'×'
    }
    return
  }
  if(!e.target.closest('.msg-menu'))document.querySelectorAll('.msg-menu[open]').forEach(d=>d.removeAttribute('open'))
  if(slashOpen&&!e.target.closest('#compose')){slashOpen=false;renderSlashMenu()}
  const button=e.target.closest('button[data-do]')
  if(button)click(button.dataset.do,button.dataset.id,button).catch(e=>notice(e.message))
})
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&state){
    e.preventDefault()
    if(quickSearchOpen&&dialog.open)dialog.close()
    else openQuickSearch()
  }
})
document.addEventListener('submit',async e=>{
  const form=e.target,action=form.dataset.form
  if(!action)return
  e.preventDefault()
  const id=form.dataset.id
  const values=Object.fromEntries(new FormData(form))
  if(id)values.id=id
  if(action==='compose'&&mode==='send'&&pendingFile){
    const file=pendingFile
    const caption=String(values.text||'').trim()
    try{
      await uploadMedia({chatId,file,caption,ptt:false,replyToId:replyTarget?.id||''})
      pendingFile=null
      replyTarget=null
      slashOpen=false
      drafts.delete(chatId+':send')
      if(form.isConnected){form.reset();$('#history').scrollTop=$('#history').scrollHeight;form.elements.text.focus()}
      renderComposerBars()
      renderSlashMenu()
      notice('Arquivo enviado')
    }catch(err){notice(err.message)}
    return
  }
  if(action==='archiveSend'){
    const sel=archiveModal?.selected
    if(!sel)return
    if(archivePendingFile){
      const file=archivePendingFile
      const caption=String(values.text||'').trim()
      try{
        await uploadMedia({phone:sel.phone,name:sel.name||'',file,caption,ptt:false})
        archivePendingFile=null
        if(form.isConnected)form.reset()
        renderComposerBars()
        renderArchiveDetail('bottom')
        notice('Arquivo enviado')
      }catch(err){notice(err.message)}
      return
    }
    const text=String(values.text||'').trim()
    if(!text)return
    try{
      await act({action:'archiveSend',phone:sel.phone,name:sel.name||'',text})
      if(form.isConnected){form.reset();form.elements.text.focus()}
      renderArchiveDetail('bottom')
      notice('Mensagem enviada')
    }catch(err){notice(err.message)}
    return
  }
  let body={action,...values}
  if(action==='settings'){
    const awayForm=$('#settings')
    const flowForm=$('#flow-settings')
    const sDict=sectorDict()
    const payload={
      start:awayForm?awayForm.elements.start.value:values.start,
      end:awayForm?awayForm.elements.end.value:values.end,
      awayText:awayForm?awayForm.elements.awayText.value:values.awayText,
      awayEnabled:awayForm?!!awayForm.elements.awayEnabled.checked:!!values.awayEnabled
    }
    if(hasFlowContract(state)&&flowForm){
      const rawServices=readFlowServices(flowForm).map(x=>({label:x.label.trim(),sector:sDict[x.sector]?x.sector:'triagem'}))
      if(form===flowForm && rawServices.some(x=>!x.label)){
        notice('Preencha o nome de todos os serviços ou remova os vazios.')
        return
      }
      payload.flowEnabled=!!flowForm.elements.flowEnabled.checked
      payload.welcomeText=flowForm.elements.welcomeText.value
      payload.claimText=flowForm.elements.claimText.value
      payload.services=rawServices.filter(x=>x.label)
      if(flowForm.elements.transferTimeoutMin){
        const ttm=Number(flowForm.elements.transferTimeoutMin.value||0)
        if(!Number.isInteger(ttm)||ttm<0||ttm>120){notice('Tempo limite de aceite deve ser um número inteiro entre 0 e 120 minutos.');return}
        payload.transferTimeoutMin=ttm
      }
    }
    body={action,settings:payload}
  }
  if(action==='sector'){
    const label=String(values.label||'').trim()
    if(!label){notice('Informe o nome do setor.');return}
    body={action:'sector',...(id?{id}:{}),label}
  }
  if(action==='shortcut'){
    const key=String(values.key||'').replace(/^\/+/,'').trim()
    const text=String(values.text||'').trim()
    if(!key||!text){notice('Informe a palavra-chave e o texto do modelo.');return}
    body={action:'shortcut',shortcut:{...(id?{id}:{}),sector:values.sector,key,text}}
  }
  if(action==='profile'){
    const cleanName=String(values.name||'').trim()
    const cleanJob=String(values.jobTitle||'').trim()
    const curPwd=String(values.currentPassword||'')
    const newPwd=String(values.newPassword||'')
    if(!cleanName){notice('Informe seu nome completo.');return}
    if(/[\r\n*]/.test(cleanName+cleanJob)){
      notice('Nome completo e função não podem conter asterisco (*) ou quebras de linha.')
      return
    }
    body={action:'profile',name:cleanName,jobTitle:cleanJob}
    if(newPwd){
      if(!curPwd){notice('Informe a senha atual para definir uma nova senha.');return}
      if(newPwd.length<8||newPwd.length>256){notice('A nova senha deve ter entre 8 e 256 caracteres.');return}
      body.currentPassword=curPwd
      body.newPassword=newPwd
    }
  }
  if(action==='user'){
    const cleanName=String(values.name||'').trim()
    const cleanJob=String(values.jobTitle||'').trim()
    if(/[\r\n*]/.test(cleanName+cleanJob)){
      notice('Nome completo e função não podem conter asterisco (*) ou quebras de linha.')
      return
    }
    body.name=cleanName
    body.jobTitle=cleanJob
    body.active=!!values.active
    delete body.sectorCheck
    if(body.role!=='admin'){
      const selected=[...form.querySelectorAll('input[name="sectorCheck"]:checked')].map(el=>el.value)
      if(!selected.length){notice('Selecione ao menos um setor autorizado.');return}
      body.sectors=selected
      body.role=selected.includes(body.role)?body.role:selected[0]
    }
  }
  if(action==='start')body.phone=values.phone.replace(/\D/g,'')
  if(action==='compose')body={action:mode,chatId,text:values.text,...(mode==='send'&&replyTarget?.id?{replyToId:replyTarget.id}:{})}
  if(action==='transfer')body={action,chatId:id,sector:values.sector,ownerId:values.ownerId||null,note:String(values.note||'').trim(),service:String(values.service||'').trim(),priority:values.priority||'normal'}
  if(action==='release')body={action:'release',chatId:id,note:String(values.note||'').trim()}
  if(action==='declineTransfer')body={action:'declineTransfer',chatId:id,reason:String(values.reason||'').trim(),mode:values.mode||'queue'}
  if(action==='editMessage')body={action,chatId:form.dataset.chatId||chatId,messageId:id,text:values.text}
  if(action==='edit'){
    const target=state?.chats.find(x=>x.id===id)||chat()
    body.chatId=id
    delete body.id
    if(!hasHistoryContract(target))body.protocol=target?.protocol??''
    body.tags=values.tags.split(',').map(t=>t.trim()).filter(Boolean)
    if(form.elements.service)body.service=String(values.service||'').trim()
    if(form.elements.priority)body.priority=values.priority||'normal'
  }
  try{
    await act(body)
    if(dialog.contains(form))dialog.close()
    if(action==='compose' && form.isConnected){
      drafts.delete(chatId+':'+mode)
      replyTarget=null
      slashOpen=false
      if(form.elements.text.value===values.text)form.reset()
      renderComposerBars()
      renderSlashMenu()
      $('#history').scrollTop=$('#history').scrollHeight
      form.elements.text.focus()
    }else if(action==='sector'&&form.id==='sector-add-form'){
      form.reset()
      notice('Setor adicionado')
    }else if(action==='profile'){
      if(form.isConnected){
        form.elements.name.value=state?.me?.name||''
        form.elements.jobTitle.value=state?.me?.jobTitle||''
        form.elements.currentPassword.value=''
        form.elements.newPassword.value=''
        updateProfileSigPreview()
      }
      notice(body.newPassword?'Perfil e senha atualizados':'Perfil atualizado')
    }else if(action==='editMessage'){
      notice('Solicitação de edição enviada ao WhatsApp')
    }else if(action==='release'){
      notice('Conversa devolvida à fila')
    }else if(action==='declineTransfer'){
      notice('Transferência recusada')
    }else if(action!=='login')notice('Alterações salvas')
  }catch(err){
    if(action==='editMessage')notice(err.message||'Falha ao solicitar edição. Não há confirmação de entrega.')
    else notice(err.message)
  }
})
setInterval(()=>{
  if(view!=='desk'||!state||busy)return
  const now=Date.now()
  for(const el of document.querySelectorAll('#list .wait-pill[data-wait-since]')){
    const since=Number(el.dataset.waitSince)
    if(!since)continue
    const diff=Math.max(0,now-since)
    el.textContent='Aguardando · '+formatWaitDuration(diff)
    el.classList.toggle('warn',diff>=15*60000&&diff<30*60000)
    el.classList.toggle('danger',diff>=30*60000)
  }
},30000)
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
window.addEventListener('pagehide',lock)
refresh()
