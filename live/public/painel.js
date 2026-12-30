/* Notare · Painel de Atendimento (WhatsApp Web UX + direção visual inspirada no Estilo Mongarde, MIT). Autor: Henrique (@PoxaRicky) · MIT */
const $ = q => document.querySelector(q)
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const date = at => new Date(at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Bahia'})
const DEFAULT_SECTORS=[{id:'triagem',label:'Triagem'},{id:'notas',label:'Notas'},{id:'protesto',label:'Protesto'}]
const AVAIL_META={
  available:{label:'Disponível',cls:'avail-ok',dot:'●'},
  pause:{label:'Em pausa',cls:'avail-pause',dot:'●'},
  lunch:{label:'Almoço',cls:'avail-lunch',dot:'●'},
  offline:{label:'Offline',cls:'avail-off',dot:'○'}
}
const WA_GATED_ACTIONS=new Set(['send','note','claim','transfer','release','declineTransfer','close','reopen','edit','priority','service','start','openWhatsapp','history','recoverMedia','archiveSend','editMessage','deleteMessage','record'])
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
  reply:'<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  smile:'<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
  moreVert:'<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
  arrowDown:'<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
  refresh:'<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  star:'<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  starFilled:'<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/>',
  pin:'<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  images:'<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  messages:'<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
  wifiOff:'<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',
  mailDot:'<path d="M22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h9"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/><circle cx="19" cy="18" r="3"/>'
}
const EMOJI_LIST=['😊','👋','🙏','👍','✅','📄','📋','✍️','📌','📅','⏰','📞','📍','🔒','💼','🏛️','🤝','👏','✨','ℹ️','⚠️','❗','❓','📎','📷','🎙️','📁','🔍','✔️','❤️','😁','👌']
const dayKeyFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'})
const timeOnlyFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',hour:'2-digit',minute:'2-digit'})
const fullDayFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',day:'numeric',month:'long',year:'numeric'})
const shortDateFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',day:'2-digit',month:'2-digit',year:'2-digit'})
function dayKeyOf(ts){
  const n=Number(ts)
  if(!Number.isFinite(n)||n<=0)return ''
  try{return dayKeyFmt.format(new Date(n))}catch{return ''}
}
function formatDayLabel(ts){
  const key=dayKeyOf(ts)
  if(!key)return ''
  const now=Date.now()
  if(key===dayKeyOf(now))return 'Hoje'
  if(key===dayKeyOf(now-86400000))return 'Ontem'
  try{return fullDayFmt.format(new Date(Number(ts)))}catch{return date(ts)}
}
function formatTimeOnly(ts){
  const n=Number(ts)
  if(!Number.isFinite(n)||n<=0)return '—'
  try{return timeOnlyFmt.format(new Date(n))}catch{return date(ts)}
}
function formatListTime(ts){
  const n=Number(ts)
  if(!Number.isFinite(n)||n<=0)return ''
  const key=dayKeyOf(n),now=Date.now()
  if(key===dayKeyOf(now))return formatTimeOnly(n)
  if(key===dayKeyOf(now-86400000))return 'Ontem'
  try{return shortDateFmt.format(new Date(n))}catch{return date(n)}
}
function receiptSvg(status){
  const label=receipts[status]||''
  if(!label)return ''
  if(status==='pending')return `<span class="rcpt rcpt-pending" data-rcpt="pending" title="${esc(label)}" aria-label="${esc(label)}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg></span>`
  if(status==='failed')return `<span class="rcpt rcpt-failed" data-rcpt="failed" title="${esc(label)}" aria-label="${esc(label)}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span>`
  if(status==='sent')return `<span class="rcpt rcpt-sent" data-rcpt="sent" title="${esc(label)}" aria-label="${esc(label)}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg></span>`
  if(status==='delivered'||status==='read'||status==='played'){
    const cls=status==='delivered'?'rcpt-delivered':'rcpt-read'
    return `<span class="rcpt ${cls}" data-rcpt="${esc(status)}" title="${esc(label)}" aria-label="${esc(label)}"><svg width="16" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 6 7 17 2 12"/><polyline points="22 10 12.5 19.5 10.5 17.5"/></svg></span>`
  }
  return ''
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
let qSector='',qService='',qPriority='',qSort='recent',showOthers=false
let scopedFilter='all'
let activeWaKey='',waSessionEpoch=0,waAbortController=new AbortController()
let convPrefs={scope:'',favorites:new Set(),pinned:new Set(),readAt:new Map(),manualUnread:new Set()}
let replyTarget=null
let threadSearchOpen=false,threadSearchQuery='',threadMatchIdx=0
let slashOpen=false,slashIndex=0
let ghostMode=false
let emojiOpenScope=''
let privateChatView=null
let waContactView=null
let waStore={contacts:[],more:false,loading:false,loadingAll:false,loaded:false,loadedAll:false,pagesLoaded:0,syncing:false,error:'',supported:true,lastSyncAt:null,token:0,allToken:0}
let waSearchStore={query:'',contacts:[],messages:[],more:false,nextOffset:0,loading:false,loadingMore:false,error:'',hasMessagesContract:false,token:0}
let waSearchAbort=new AbortController(),searchJumpToken=0
const searchMessageMap=new Map()
const inlineHistoryCache=new Map()
let dropDepth=0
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
const PHOTO_CONCURRENCY=3
const PHOTO_CACHE_MAX=200
let photoSession=0,photoObserver=null,photoInFlight=0
const photoQueue=[],photoQueuedSet=new Set()

function waSessionKey(wa=state?.wa){
  if(!wa||wa.status!=='online')return ''
  const phone=typeof wa.accountPhone==='string'?wa.accountPhone.trim():''
  const sid=typeof wa.sessionId==='string'?wa.sessionId.trim():''
  if(!phone||!sid)return ''
  return `${phone}|${sid}`
}
function isWaReady(wa=state?.wa){
  return !!waSessionKey(wa)
}
function waUnavailableInfo(wa=state?.wa){
  const status=wa?.status||'offline'
  const err=typeof wa?.error==='string'&&wa.error.trim()?wa.error.trim():''
  if(status==='connecting'){
    return {
      code:'connecting',
      title:'Conectando ao WhatsApp…',
      detail:err||'Aguardando o vínculo e a identificação da conta do WhatsApp. As conversas serão liberadas automaticamente assim que a sessão ficar online.'
    }
  }
  if(status==='online'){
    return {
      code:'unidentified',
      title:'Sessão do WhatsApp aguardando identificação',
      detail:err||'A conexão está online, mas ainda sem número da conta ou identificador de sessão confirmados. Por segurança, as conversas permanecem bloqueadas até a validação completa.'
    }
  }
  return {
    code:'offline',
    title:'WhatsApp desconectado',
    detail:err||'Conecte o aparelho do tabelionato para visualizar conversas, histórico sincronizado e mídias. Enquanto desconectado, o painel mantém os dados de conversa limpos.'
  }
}
function isAbortError(err){
  return err?.name==='AbortError'||err?.code===20
}
function foldText(s){
  return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
}
function cleanContactName(value){
  const text=typeof value==='string'?value.trim():''
  if(!text)return ''
  if(/^[+() .\d-]*[\u00b7\u2022*\u25cfXx]{2,}[+() .\d-]*$/.test(text))return ''
  if(/[\u00b7\u2022*\u25cf]{3,}/.test(text))return ''
  return text
}
function formatUsername(raw){
  const clean=cleanContactName(raw).replace(/^@+/,'').trim()
  return clean?'@'+clean:''
}
function contactDisplay(item){
  const phone=String(item?.phone||'').trim()
  const phoneDigits=phone.replace(/\D/g,'')
  const saved=cleanContactName(item?.savedName)
  const profile=cleanContactName(item?.profileName)
  const uname=formatUsername(item?.username)
  const rawName=cleanContactName(item?.name)
  const hasIdentity=!!item&&('savedName' in item||'profileName' in item||'username' in item)
  const sameAsPhone=v=>{
    if(!v||!phone)return false
    const d=v.replace(/\D/g,'')
    return v===phone||(phoneDigits&&d===phoneDigits)
  }
  if(saved&&!sameAsPhone(saved)){
    const sub=[]
    if(profile&&foldText(profile)!==foldText(saved))sub.push('~'+profile)
    if(uname)sub.push(uname)
    return {primary:saved,secondary:sub.join(' · '),isSaved:true,phone}
  }
  if(!hasIdentity&&rawName&&!sameAsPhone(rawName)){
    return {primary:rawName,secondary:'',isSaved:true,phone}
  }
  const fallbackProfile=profile||(!saved&&rawName&&!sameAsPhone(rawName)?rawName:'')
  const sub=[]
  if(fallbackProfile)sub.push(fallbackProfile)
  if(uname)sub.push(uname)
  if(phone)return {primary:phone,secondary:sub.join(' · '),isSaved:false,phone}
  return {primary:fallbackProfile||uname||'Contato',secondary:'',isSaved:false,phone:''}
}
function contactLabel(item){
  const d=contactDisplay(item)
  return d.isSaved||!d.secondary?d.primary:`${d.primary} · ${d.secondary}`
}
function findAccentInsensitiveRanges(raw,term){
  const text=String(raw||'')
  const needle=foldText(String(term||'').trim())
  if(!text||!needle)return []
  let folded=''
  const mapStart=[],mapEnd=[]
  for(let i=0;i<text.length;){
    const cp=text.codePointAt(i)
    const len=cp>0xffff?2:1
    const base=text.slice(i,i+len).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    for(let k=0;k<base.length;k++){
      folded+=base[k]
      mapStart.push(i)
      mapEnd.push(i+len)
    }
    i+=len
  }
  const ranges=[]
  let pos=0
  while(pos<=folded.length-needle.length){
    const idx=folded.indexOf(needle,pos)
    if(idx<0)break
    const origStart=mapStart[idx]
    let origEnd=mapEnd[idx+needle.length-1]
    while(origEnd<text.length&&/[\u0300-\u036f]/.test(text[origEnd]))origEnd++
    ranges.push([origStart,origEnd])
    pos=idx+needle.length
  }
  return ranges
}
function excerptHighlightHtml(text,q,maxLen=112){
  const clean=String(text||'').replace(/\s+/g,' ').trim()
  if(!clean)return ''
  const ranges=findAccentInsensitiveRanges(clean,q)
  if(!ranges.length||clean.length<=maxLen){
    const slice=clean.length>maxLen?clean.slice(0,maxLen-1).trimEnd()+'…':clean
    return highlightEsc(slice,q)
  }
  const [mStart,mEnd]=ranges[0]
  const lead=Math.min(34,mStart)
  let winStart=Math.max(0,mStart-lead)
  if(winStart>0){
    const sp=clean.indexOf(' ',winStart)
    if(sp>0&&sp<mStart&&mStart-sp<=26)winStart=sp+1
  }
  let winEnd=Math.min(clean.length,Math.max(mEnd+24,winStart+maxLen))
  if(winEnd<clean.length){
    const sp=clean.lastIndexOf(' ',winEnd)
    if(sp>mEnd&&winEnd-sp<=18)winEnd=sp
  }
  const prefix=winStart>0?'…':''
  const suffix=winEnd<clean.length?'…':''
  return prefix+highlightEsc(clean.slice(winStart,winEnd),q)+suffix
}
function isActiveItemWithOther(item){
  if(!item)return false
  if(item.status&&item.status!=='open')return false
  const myId=state?.me?.id
  if(item.ownerId&&item.ownerId!==myId)return true
  if(item.transferPending&&item.pendingOwnerId&&item.pendingOwnerId!==myId)return true
  return false
}
function isPhoneWithOther(phone){
  if(!phone)return false
  const p=String(phone).trim()
  const actItem=allActiveSource().find(a=>a.phone===p)
  if(actItem)return isActiveItemWithOther(actItem)
  const local=state?.chats?.find(c=>c.phone===p&&c.status==='open')
  return !!local&&isActiveItemWithOther(local)
}
function isPhonePrivateToOther(phone){
  if(!phone||admin())return false
  const p=String(phone).trim()
  if(Array.isArray(state?.allActive)){
    const actItem=state.allActive.find(a=>a.phone===p)
    if(actItem&&actItem.privateToOther&&!actItem.canOpen)return true
  }
  return false
}
function contactMatchesQuery(item,qRaw){
  const qFold=foldText(qRaw)
  if(!qFold)return true
  const fields=[
    cleanContactName(item?.savedName),
    cleanContactName(item?.profileName),
    cleanContactName(item?.username),
    formatUsername(item?.username),
    cleanContactName(item?.name),
    item?.phone,item?.cpf,item?.protocol,item?.legacyProtocol,item?.service,
    item?.ownerName,item?.pendingOwnerName,
    item?.sector?sectorLabel(item.sector):'',
    ...(Array.isArray(item?.tags)?item.tags:[]),
    ...(Array.isArray(item?.protocols)?item.protocols.map(p=>p.protocol):[])
  ]
  if(fields.some(v=>v&&foldText(v).includes(qFold)))return true
  const digits=String(qRaw||'').replace(/\D/g,'')
  if(digits.length>=3&&/^[+()\d.\s/-]+$/.test(String(qRaw||'').trim())){
    return [item?.phone,item?.cpf].some(v=>String(v||'').replace(/\D/g,'').includes(digits))
  }
  return false
}
function combinedSearchSignal(){
  try{
    if(typeof AbortSignal?.any==='function')return AbortSignal.any([waAbortController.signal,waSearchAbort.signal])
  }catch{}
  return waSearchAbort.signal
}
function resetWaSearch(){
  try{waSearchAbort.abort()}catch{}
  waSearchAbort=new AbortController()
  searchMessageMap.clear()
  waSearchStore={query:'',contacts:[],messages:[],more:false,nextOffset:0,loading:false,loadingMore:false,error:'',hasMessagesContract:false,token:waSearchStore.token+1}
}
function prefsScopeKey(){
  const uid=state?.me?.id?String(state.me.id).trim():''
  const acc=isWaReady()?String(state.wa.accountPhone).trim():''
  if(!uid||!acc)return ''
  return `notare.wa.prefs.v1:${uid}:${acc}`
}
function clearConvPrefsMemory(){
  convPrefs={scope:'',favorites:new Set(),pinned:new Set(),readAt:new Map(),manualUnread:new Set()}
}
function loadConvPrefs(){
  const scope=prefsScopeKey()
  if(!scope){clearConvPrefsMemory();return}
  if(convPrefs.scope===scope)return
  const next={scope,favorites:new Set(),pinned:new Set(),readAt:new Map(),manualUnread:new Set()}
  try{
    const raw=localStorage.getItem(scope)
    if(raw){
      const parsed=JSON.parse(raw)
      if(Array.isArray(parsed?.favorites))for(const k of parsed.favorites)if(typeof k==='string'&&k)next.favorites.add(k)
      if(Array.isArray(parsed?.pinned))for(const k of parsed.pinned)if(typeof k==='string'&&k)next.pinned.add(k)
      if(Array.isArray(parsed?.manualUnread))for(const k of parsed.manualUnread)if(typeof k==='string'&&k)next.manualUnread.add(k)
      if(Array.isArray(parsed?.readAt)){
        for(const pair of parsed.readAt){
          if(Array.isArray(pair)&&typeof pair[0]==='string'&&Number.isFinite(Number(pair[1]))){
            next.readAt.set(pair[0],Number(pair[1]))
          }
        }
      }
    }
  }catch{}
  convPrefs=next
}
function saveConvPrefs(){
  const scope=prefsScopeKey()
  if(!scope||convPrefs.scope!==scope)return
  try{
    const readEntries=[...convPrefs.readAt.entries()].sort((a,b)=>b[1]-a[1]).slice(0,500)
    localStorage.setItem(scope,JSON.stringify({
      favorites:[...convPrefs.favorites].slice(0,500),
      pinned:[...convPrefs.pinned].slice(0,500),
      manualUnread:[...convPrefs.manualUnread].slice(0,500),
      readAt:readEntries
    }))
  }catch{}
}
function convKeyOf(item){
  if(!item)return ''
  if(typeof item==='string')return item.trim()
  return String(item.phone||item.id||'').trim()
}
function isFavorited(item){
  const k=convKeyOf(item)
  return !!k&&convPrefs.favorites.has(k)
}
function isPinned(item){
  const k=convKeyOf(item)
  return !!k&&convPrefs.pinned.has(k)
}
function lastIncomingAt(c){
  if(!c)return 0
  let maxIn=0
  for(const m of c.messages||[]){
    if(m.direction==='in'&&!m.deletedAt){
      const t=Number(m.at)||0
      if(t>maxIn)maxIn=t
    }
  }
  if(maxIn>0)return maxIn
  if(isChatAwaiting(c))return Number(chatWaitingSince(c)||c.updatedAt||c.createdAt||0)
  return 0
}
function lastHumanOutAt(c){
  if(!c)return 0
  let maxOut=0
  for(const m of c.messages||[]){
    if(m.direction==='out'&&!m.deletedAt&&m.status!=='failed'&&m.status!=='error'){
      const t=Number(m.at)||0
      if(t>maxOut)maxOut=t
    }
  }
  return maxOut
}
function isUnread(item){
  const k=convKeyOf(item)
  if(!k)return false
  if(convPrefs.manualUnread.has(k))return true
  const seen=convPrefs.readAt.get(k)||0
  if(Array.isArray(item?.messages)){
    if(item.status!=='open'||isPrivateToOther(item))return false
    if(Number(item.unreadCount||0)>0&&Number(item.updatedAt||lastIncomingAt(item)||1)>seen)return true
    const inAt=lastIncomingAt(item)
    const outAt=lastHumanOutAt(item)
    return inAt>0&&inAt>seen&&inAt>outAt
  }
  if(item&&typeof item==='object'&&'privateToOther' in item){
    if(item.privateToOther&&!admin())return false
    const linked=state?.chats.find(c=>c.id===item.id)
    if(linked)return isUnread(linked)
    const ts=Number(item.updatedAt||item.waitingSince||0)
    return !!item.awaitingReply&&ts>seen
  }
  if(item&&typeof item==='object'&&'phone' in item){
    const linked=state?.chats.find(c=>(item.chatId&&c.id===item.chatId)||c.phone===item.phone)
    if(linked&&(!isPrivateToOther(linked)||admin()))return isUnread(linked)
    return Number(item.unreadCount||0)>0&&Number(item.lastAt||1)>seen
  }
  return false
}
function markConversationRead(item){
  const k=convKeyOf(item)
  if(!k||!isWaReady())return
  loadConvPrefs()
  const stamp=Math.max(Date.now(),Number(item?.updatedAt||item?.lastAt||lastIncomingAt(item)||0))
  const prev=convPrefs.readAt.get(k)||0
  const hadManual=convPrefs.manualUnread.delete(k)
  if(stamp>prev||hadManual){
    convPrefs.readAt.set(k,Math.max(stamp,prev))
    saveConvPrefs()
  }
}
function toggleFavorite(key){
  const k=convKeyOf(key)
  if(!k||!isWaReady())return
  loadConvPrefs()
  if(convPrefs.favorites.has(k)){convPrefs.favorites.delete(k);notice('Removida das favoritas')}
  else{convPrefs.favorites.add(k);notice('Adicionada às favoritas')}
  saveConvPrefs()
  if(view==='desk'){queue();thread()}
}
function togglePin(key){
  const k=convKeyOf(key)
  if(!k||!isWaReady())return
  loadConvPrefs()
  if(convPrefs.pinned.has(k)){convPrefs.pinned.delete(k);notice('Conversa desafixada')}
  else{convPrefs.pinned.add(k);notice('Conversa fixada no topo')}
  saveConvPrefs()
  if(view==='desk'){queue();thread()}
}
function toggleUnread(key){
  const k=convKeyOf(key)
  if(!k||!isWaReady())return
  loadConvPrefs()
  const linked=state?.chats.find(c=>c.phone===k||c.id===k)||waStore.contacts.find(c=>c.phone===k)||{phone:k}
  if(isUnread(linked)){
    markConversationRead(linked)
    notice('Marcada como lida')
  }else{
    convPrefs.manualUnread.add(k)
    saveConvPrefs()
    notice('Marcada como não lida')
  }
  if(view==='desk'){queue();thread()}
}
function matchesScopedFilter(item){
  if(scopedFilter==='favorites')return isFavorited(item)
  if(scopedFilter==='pinned')return isPinned(item)
  if(scopedFilter==='unread')return isUnread(item)
  if(scopedFilter==='unanswered'){
    if(Array.isArray(item?.messages))return isChatAwaiting(item)
    if(item&&typeof item==='object'&&'awaitingReply' in item)return !!item.awaitingReply
    const linked=item?.phone?state?.chats.find(c=>c.phone===item.phone):null
    if(linked)return isChatAwaiting(linked)
    return false
  }
  return true
}
function sortPinnedFirst(items,baseCompare){
  return [...items].sort((a,b)=>{
    const pa=isPinned(a)?0:1,pb=isPinned(b)?0:1
    if(pa!==pb)return pa-pb
    return baseCompare(a,b)
  })
}
function closeNotareGallery(){
  try{
    if(typeof window.NotareGallery?.close==='function')window.NotareGallery.close()
  }catch{}
}
function closeConversationDialogs(){
  const isConvDialog=!!(historyModal||archiveModal||quickSearchOpen||dialog.querySelector('[data-form="edit"],[data-form="transfer"],[data-form="release"],[data-form="declineTransfer"],[data-form="editMessage"],[data-form="start"]'))
  closeHistory()
  closeArchive()
  quickSearchOpen=false
  if(dialog.open&&isConvDialog){
    dialog.classList.remove('wide','archive-dialog')
    dialog.removeAttribute('aria-describedby')
    dialog.close()
    dialog.replaceChildren()
  }
}
function clearConversationDom(){
  $('#desk')?.classList.remove('active')
  const hist=$('#history')
  if(hist){
    delete hist.dataset.id
    hist.replaceChildren()
  }
  $('header')?.replaceChildren()
  $('footer')?.replaceChildren()
  $('#list')?.replaceChildren()
  $('#filters')?.replaceChildren()
  $('#thread-banners')?.remove()
  $('#others-banner')?.remove()
  $('#queue-tags')?.remove()
  $('#wa-all-bar')?.remove()
  $('#wa-quick-filters')?.remove()
  $('#q-subfilters')?.remove()
  $('#drop-overlay')?.remove()
  $('#scroll-bottom-btn')?.remove()
}
function resetWaSessionState({clearDom=true,closeDialogs=true}={}){
  waSessionEpoch++
  try{waAbortController.abort()}catch{}
  waAbortController=new AbortController()
  clearTimeout(searchTimer)
  chatId=null
  privateChatView=null
  waContactView=null
  results=null
  pendingFile=null
  archivePendingFile=null
  replyTarget=null
  threadSearchOpen=false
  threadSearchQuery=''
  threadMatchIdx=0
  slashOpen=false
  slashIndex=0
  emojiOpenScope=''
  dropDepth=0
  scopedFilter='all'
  showOthers=false
  qSector='';qService='';qPriority=''
  drafts.clear()
  inlineHistoryCache.clear()
  clearPhotos()
  clearConvPrefsMemory()
  stopRecording(true)
  closeLightbox()
  closeNotareGallery()
  waStore={contacts:[],more:false,loading:false,loadingAll:false,loaded:false,loadedAll:false,pagesLoaded:0,syncing:false,error:'',supported:true,lastSyncAt:null,token:waStore.token+1,allToken:waStore.allToken+1}
  searchJumpToken++
  resetWaSearch()
  if(closeDialogs)closeConversationDialogs()
  const qEl=$('#query')
  if(qEl)qEl.value=''
  if(clearDom)clearConversationDom()
}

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
function effectiveSignature(u){
  const custom=String(u?.signature||'').trim()
  return custom||identityOf(u?.name,u?.jobTitle)
}
function signatureOf(u){
  const id=effectiveSignature(u)
  return id?id+':':''
}
function ghostStripHtml(sig,suffix=''){
  const label=ghostMode
    ? '<span class="ghost-pill">Modo fantasma · envia sem assinatura</span>'
    : `Assinatura: <strong>${esc(sig)}</strong>${suffix}`
  return `<div class="compose-sign-row"><small class="compose-sign">${label}</small><button type="button" class="ghost-toggle${ghostMode?' is-ghost':''}" role="switch" aria-checked="${!ghostMode}" data-do="toggleGhost" title="${ghostMode?'Ativar assinatura automática nas mensagens':'Ativar modo fantasma (enviar sem assinatura)'}"><span class="ghost-track" aria-hidden="true"><span class="ghost-thumb"></span></span><span class="ghost-label">${ghostMode?'Modo fantasma':'Assinatura'}</span></button></div>`
}
function emojiPopoverHtml(scope){
  if(emojiOpenScope!==scope)return ''
  return `<div class="emoji-popover" role="dialog" aria-label="Emojis rápidos"><div class="emoji-grid">${EMOJI_LIST.map(em=>`<button type="button" class="emoji-btn" data-do="pickEmoji" data-id="${esc(scope)}" data-emoji="${esc(em)}" aria-label="Inserir emoji ${esc(em)}">${em}</button>`).join('')}</div></div>`
}
function autoGrowTextarea(ta){
  if(!ta)return
  ta.style.height='auto'
  ta.style.height=Math.min(Math.max(ta.scrollHeight,44),132)+'px'
}
function isPrivateToOther(c){
  if(!c)return false
  if(c.privateToOther===true)return true
  if(Array.isArray(state?.allActive)&&!admin()&&c.status==='open'&&((c.ownerId&&c.ownerId!==state?.me?.id)||(c.transferPending&&c.pendingOwnerId&&c.pendingOwnerId!==state?.me?.id)))return true
  return false
}
function allActiveSource(){
  if(Array.isArray(state?.allActive))return state.allActive
  return (state?.chats||[]).filter(c=>c.status==='open').map(c=>({
    id:c.id,phone:c.phone,name:c.name,
    ...('savedName' in c||'profileName' in c||'username' in c?{savedName:c.savedName??null,profileName:c.profileName??null,username:c.username??null}:{}),
    sector:c.sector,
    ownerId:c.ownerId||null,ownerName:c.ownerId?user(c.ownerId):null,
    pendingOwnerId:c.pendingOwnerId||null,pendingOwnerName:c.pendingOwnerId?user(c.pendingOwnerId):null,
    transferPending:!!c.transferPending,service:c.service||'',priority:c.priority||'normal',
    protocol:c.protocol||'',updatedAt:c.updatedAt||0,waitingSince:chatWaitingSince(c),
    awaitingReply:isChatAwaiting(c),privateToOther:isPrivateToOther(c),canOpen:!isPrivateToOther(c)||admin()
  }))
}
function photoTargetOf(c){
  if(!c||c.noPhoto)return null
  const cid=typeof c.id==='string'?c.id.trim():''
  if(cid)return {key:'chat:'+cid,query:'chatId='+encodeURIComponent(cid),chatId:cid}
  const phone=typeof c.phone==='string'?c.phone.replace(/\D/g,''):''
  if(/^[1-9]\d{6,14}$/.test(phone))return {key:'phone:'+phone,query:'phone='+encodeURIComponent(phone),chatId:''}
  return null
}
function photoScopedCacheKey(refKey){
  return `${activeWaKey}::${refKey}`
}
function setPhotoCacheEntry(cacheKey,entry){
  const prev=photoCache.get(cacheKey)
  if(prev?.url&&prev.url!==entry.url)URL.revokeObjectURL(prev.url)
  photoCache.delete(cacheKey)
  photoCache.set(cacheKey,entry)
  while(photoCache.size>PHOTO_CACHE_MAX){
    const oldestKey=photoCache.keys().next().value
    const oldest=photoCache.get(oldestKey)
    if(oldest?.url)URL.revokeObjectURL(oldest.url)
    photoCache.delete(oldestKey)
  }
}
function clearPhotos(){
  photoSession++
  photoInFlight=0
  photoQueue.length=0
  photoQueuedSet.clear()
  photoObserver?.disconnect()
  photoObserver=null
  for(const entry of photoCache.values())if(entry.url)URL.revokeObjectURL(entry.url)
  photoCache.clear()
}
function applyPhotoToDom(refKey,url){
  if(!url||!refKey)return
  for(const el of document.querySelectorAll('.avatar[data-photo-key]')){
    if(el.dataset.photoKey!==refKey)continue
    let img=el.querySelector('img.avatar-img')
    if(!img){
      img=document.createElement('img')
      img.className='avatar-img'
      img.alt=''
      img.loading='lazy'
      img.onerror=()=>{
        img.remove()
        const cacheKey=photoScopedCacheKey(refKey)
        const cached=photoCache.get(cacheKey)
        if(cached?.url===url){
          setPhotoCacheEntry(cacheKey,{status:'none',url:null,until:Date.now()+PHOTO_TTL})
        }
      }
      el.append(img)
    }
    if(img.src!==url)img.src=url
  }
}
async function fetchPhotoJob(job){
  if(job.sess!==photoSession||job.epoch!==waSessionEpoch||job.waKey!==activeWaKey||!state||!isWaReady())return
  const cached=photoCache.get(job.cacheKey)
  if(cached&&cached.until>Date.now()){
    if(cached.status==='ok'&&cached.url)applyPhotoToDom(job.refKey,cached.url)
    return
  }
  setPhotoCacheEntry(job.cacheKey,{status:'loading',url:cached?.url||null,until:Date.now()+30000})
  try{
    const res=await fetch('/api/photo?'+job.query,{cache:'no-store',signal:waAbortController.signal})
    if(job.sess!==photoSession||job.epoch!==waSessionEpoch||job.waKey!==activeWaKey||!state||!isWaReady())return
    if(res.status===401){lock();return}
    if(res.status===404||res.status===204||res.status===403||!res.ok){
      setPhotoCacheEntry(job.cacheKey,{status:'none',url:null,until:Date.now()+PHOTO_TTL})
      return
    }
    const blob=await res.blob()
    if(job.sess!==photoSession||job.epoch!==waSessionEpoch||job.waKey!==activeWaKey||!state||!isWaReady())return
    if(!blob.size||!blob.type.startsWith('image/')){
      setPhotoCacheEntry(job.cacheKey,{status:'none',url:null,until:Date.now()+PHOTO_TTL})
      return
    }
    const url=URL.createObjectURL(blob)
    if(job.sess!==photoSession||job.epoch!==waSessionEpoch||job.waKey!==activeWaKey||!state||!isWaReady()){
      URL.revokeObjectURL(url)
      return
    }
    setPhotoCacheEntry(job.cacheKey,{status:'ok',url,until:Date.now()+PHOTO_TTL})
    applyPhotoToDom(job.refKey,url)
  }catch(e){
    if(isAbortError(e))return
    if(job.sess===photoSession&&job.epoch===waSessionEpoch&&job.waKey===activeWaKey){
      setPhotoCacheEntry(job.cacheKey,{status:'none',url:null,until:Date.now()+60000})
    }
  }
}
function drainPhotoQueue(){
  while(photoInFlight<PHOTO_CONCURRENCY&&photoQueue.length>0){
    const job=photoQueue.shift()
    if(!job)break
    if(job.sess!==photoSession||job.epoch!==waSessionEpoch||job.waKey!==activeWaKey||!state||!isWaReady()){
      photoQueuedSet.delete(job.cacheKey)
      continue
    }
    photoInFlight++
    void fetchPhotoJob(job).finally(()=>{
      if(job.sess===photoSession)photoInFlight=Math.max(0,photoInFlight-1)
      photoQueuedSet.delete(job.cacheKey)
      drainPhotoQueue()
    })
  }
}
function loadPhoto(refKey,query){
  if(!refKey||!query||!state||!isWaReady())return
  const cacheKey=photoScopedCacheKey(refKey)
  const cached=photoCache.get(cacheKey)
  if(cached&&cached.until>Date.now()){
    if(cached.status==='ok'&&cached.url)applyPhotoToDom(refKey,cached.url)
    return
  }
  if(photoQueuedSet.has(cacheKey))return
  photoQueuedSet.add(cacheKey)
  photoQueue.push({refKey,query,cacheKey,sess:photoSession,epoch:waSessionEpoch,waKey:activeWaKey})
  drainPhotoQueue()
}
function observeAvatars(root=document){
  if(!state||!isWaReady())return
  const nodes=[...root.querySelectorAll('.avatar[data-photo-key]')]
  if(!nodes.length)return
  if(!('IntersectionObserver' in window)){
    for(const el of nodes)loadPhoto(el.dataset.photoKey,el.dataset.photoQuery)
    return
  }
  if(!photoObserver){
    photoObserver=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue
        photoObserver?.unobserve(entry.target)
        loadPhoto(entry.target.dataset.photoKey,entry.target.dataset.photoQuery)
      }
    },{rootMargin:'80px'})
  }
  for(const el of nodes){
    const refKey=el.dataset.photoKey,query=el.dataset.photoQuery
    if(!refKey||!query)continue
    const cached=photoCache.get(photoScopedCacheKey(refKey))
    if(cached&&cached.until>Date.now()){
      if(cached.status==='ok'&&cached.url)applyPhotoToDom(refKey,cached.url)
    }else photoObserver.observe(el)
  }
}
function avatarHtml(c,cls=''){
  const disp=contactDisplay(c)
  const labelForInit=disp.isSaved?disp.primary:(disp.secondary.replace(/^~/,'')||disp.primary||'?')
  const initials=esc(labelForInit.slice(0,2).toUpperCase())
  const target=photoTargetOf(c)
  if(!target)return `<span class="avatar ${cls}" aria-hidden="true">${initials}</span>`
  const cached=isWaReady()?photoCache.get(photoScopedCacheKey(target.key)):null
  const img=cached?.status==='ok'&&cached.url&&cached.until>Date.now()?`<img class="avatar-img" src="${esc(cached.url)}" alt="" loading="lazy">`:''
  const chatAttr=target.chatId?` data-photo-chat="${esc(target.chatId)}"`:''
  return `<span class="avatar ${cls}" data-photo-key="${esc(target.key)}" data-photo-query="${esc(target.query)}"${chatAttr} aria-hidden="true">${initials}${img}</span>`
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
  const snap=typeof m.authorName==='string'?cleanContactName(m.authorName):''
  const job=typeof m.authorJobTitle==='string'?m.authorJobTitle.trim():''
  if(m.direction==='note')return snap||(m.userId?user(m.userId):'Equipe')
  if(m.direction==='in')return snap||(c?contactDisplay(c).primary:'Cliente')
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
  const mainTa=$('#compose textarea')||$('#wa-compose textarea')
  if(mainTa)mainTa.required=!pendingFile
  const archTa=$('#archive-compose textarea')
  if(archTa)archTa.required=!archivePendingFile
}
async function startRecording(scope){
  if(!isWaReady()){notice('Conecte o WhatsApp para gravar e enviar áudios.');return}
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
async function uploadMedia({chatId:cid='',phone='',name='',file,caption='',ptt=false,replyToId='',unsigned=ghostMode}){
  if(!isWaReady())throw Error('WhatsApp desconectado. Conecte o aparelho para enviar anexos.')
  if(busy)throw Error('Aguarde a operação em andamento')
  if(!file||!file.size)throw Error('Selecione um arquivo válido')
  if(file.size>10485760)throw Error('Arquivo acima do limite de 10 MiB')
  const epoch=waSessionEpoch,key=activeWaKey,signal=waAbortController.signal
  busy=true;version++
  try{
    const params=new URLSearchParams()
    if(cid)params.set('chatId',cid)
    else{params.set('phone',phone);if(name)params.set('name',name)}
    const headers={'Content-Type':file.type||'application/octet-stream','X-File-Name':encodeURIComponent(file.name||'arquivo')}
    if(caption)headers['X-Caption']=encodeURIComponent(caption)
    if(ptt)headers['X-Ptt']='1'
    if(cid&&replyToId)headers['X-Reply-To']=replyToId
    if(unsigned)headers['X-Unsigned']='1'
    const res=await fetch('/api/send-media?'+params.toString(),{method:'POST',headers,body:file,signal})
    if(res.status===401)lock()
    const data=await res.json()
    if(waSessionEpoch!==epoch||activeWaKey!==key)throw Error('Sessão do WhatsApp alterada durante o envio')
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
  events=state=null
  dirty=false
  ghostMode=false
  showOthers=false
  qSort='recent'
  activeWaKey=''
  resetWaSessionState({clearDom:true,closeDialogs:false})
  closeHistory()
  closeArchive()
  quickSearchOpen=false
  returnFocus=null
  $('aside').classList.remove('expanded')
  $('#menu').setAttribute('aria-expanded','false')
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
  $('#wa-sync-bar')?.remove()
  delete $('nav').dataset.key
  delete $('#profile').dataset.key
  $('#page').classList.remove('tools-page','ranking-page')
  $('#queue .icon-btn')?.remove()
  view='dashboard';filter='open';mode='send'
}
async function request(body,q,signal){
  const res=await fetch(body?'/api/action':'/api/state'+(q?'?q='+encodeURIComponent(q):''),{
    cache:'no-store',...(signal?{signal}:{}),...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  })
  if(res.status===401) lock()
  const data=await res.json()
  if(!res.ok || data.error) throw Error(data.error || 'Falha na solicitação')
  return data
}
async function fetchHistoryPage({chatId:cid='',phone='',before='',around='',q='',signal=waAbortController.signal}){
  if(!isWaReady())throw Error('WhatsApp desconectado. Conecte a sessão para consultar o histórico.')
  const epoch=waSessionEpoch,key=activeWaKey
  const params=new URLSearchParams()
  if(phone)params.set('phone',phone)
  else if(cid)params.set('chatId',cid)
  if(around)params.set('around',around)
  else if(before)params.set('before',before)
  if(q&&!around)params.set('q',q)
  const res=await fetch('/api/history?'+params.toString(),{cache:'no-store',signal})
  if(waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady())throw Object.assign(new Error('Sessão alterada'),{name:'AbortError'})
  if(res.status===401){lock();throw Error('Sessão expirada')}
  let data=null
  try{data=await res.json()}catch{}
  if(waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady())throw Object.assign(new Error('Sessão alterada'),{name:'AbortError'})
  if(!res.ok || data?.error){
    const err=Error(data?.error || (res.status===404?'Histórico indisponível nesta versão do servidor':'Não foi possível carregar o histórico'))
    err.status=res.status
    throw err
  }
  return {messages:Array.isArray(data?.messages)?data.messages:[],nextBefore:typeof data?.nextBefore==='string'&&data.nextBefore?data.nextBefore:null}
}
async function fetchArchiveContacts(q='',offset=0,signal=waAbortController.signal,{search=false}={}){
  if(!isWaReady())throw Error('WhatsApp desconectado. Conecte a sessão para listar conversas.')
  const epoch=waSessionEpoch,key=activeWaKey
  const params=new URLSearchParams({q,offset:String(offset)})
  if(search)params.set('search','1')
  const res=await fetch('/api/whatsapp?'+params.toString(),{cache:'no-store',signal})
  if(waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady())throw Object.assign(new Error('Sessão alterada'),{name:'AbortError'})
  if(res.status===401){lock();throw Error('Sessão expirada')}
  let data=null
  try{data=await res.json()}catch{}
  if(waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady())throw Object.assign(new Error('Sessão alterada'),{name:'AbortError'})
  if(!res.ok || data?.error){
    const err=Error(data?.error || (res.status===404?'Acervo do WhatsApp indisponível nesta versão do servidor':'Não foi possível carregar o acervo'))
    err.status=res.status
    throw err
  }
  return {
    contacts:Array.isArray(data?.contacts)?data.contacts:[],
    messages:Array.isArray(data?.messages)?data.messages:null,
    more:!!data?.more,
    syncing:!!data?.syncing
  }
}
async function loadWaContacts(more=false){
  if(!state||!isWaReady()||!hasArchiveContract(state)||!waStore.supported)return
  if(waStore.loadingAll)return
  if(waStore.loading&&more)return
  const tok=++waStore.token,epoch=waSessionEpoch,key=activeWaKey,signal=waAbortController.signal
  const offset=more?waStore.contacts.length:0
  waStore.loading=true
  waStore.error=''
  if(view==='desk'&&filter==='all')queue()
  try{
    const data=await fetchArchiveContacts('',offset,signal)
    if(!state||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||waStore.token!==tok)return
    if(more){
      const seen=new Set(waStore.contacts.map(x=>x.phone))
      waStore.contacts=[...waStore.contacts,...data.contacts.filter(x=>!seen.has(x.phone))]
      waStore.pagesLoaded=Math.max(1,waStore.pagesLoaded)+1
    }else{
      waStore.contacts=data.contacts
      waStore.pagesLoaded=1
    }
    waStore.more=data.more
    waStore.loadedAll=!data.more
    waStore.syncing=data.syncing
    waStore.loaded=true
    waStore.loading=false
    waStore.lastSyncAt=state.wa?.lastSyncAt??waStore.lastSyncAt
    if(view==='desk')queue()
  }catch(e){
    if(isAbortError(e)||waSessionEpoch!==epoch||activeWaKey!==key||waStore.token!==tok)return
    waStore.loading=false
    if(e?.status===404){waStore.supported=false;waStore.loaded=true;return}
    waStore.error=e?.message||'Não foi possível carregar as conversas do WhatsApp'
    if(view==='desk')queue()
  }
}
function stopLoadAllWaContacts(){
  if(!waStore.loadingAll)return
  waStore.allToken++
  waStore.loadingAll=false
  waStore.loading=false
  if(view==='desk')queue()
  notice(`Carregamento pausado com ${waStore.contacts.length} conversas carregadas.`)
}
async function loadAllWaContacts(){
  if(!state||!isWaReady()){
    notice('Conecte o WhatsApp para carregar todas as conversas.')
    return
  }
  if(!hasArchiveContract(state)||!waStore.supported){
    notice('Listagem de conversas sincronizadas indisponível nesta versão do servidor.')
    return
  }
  if(waStore.loadingAll)return
  const allTok=++waStore.allToken
  const tok=++waStore.token
  const epoch=waSessionEpoch,key=activeWaKey,signal=waAbortController.signal
  waStore.loadingAll=true
  waStore.loading=true
  waStore.loadedAll=false
  waStore.error=''
  waStore.contacts=[]
  waStore.more=false
  waStore.pagesLoaded=0
  if(view==='desk')queue()
  try{
    const seen=new Set()
    let offset=0,pages=0
    const MAX_PAGES=200
    while(pages<MAX_PAGES){
      const data=await fetchArchiveContacts('',offset,signal)
      if(!state||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||waStore.allToken!==allTok||waStore.token!==tok)return
      pages++
      let added=0
      for(const item of data.contacts){
        if(!item?.phone||seen.has(item.phone))continue
        seen.add(item.phone)
        waStore.contacts.push(item)
        added++
      }
      waStore.pagesLoaded=pages
      waStore.more=!!data.more
      waStore.syncing=!!data.syncing
      waStore.loaded=true
      waStore.lastSyncAt=state.wa?.lastSyncAt??waStore.lastSyncAt
      offset+=data.contacts.length
      if(view==='desk')queue()
      if(!data.more||data.contacts.length===0||added===0)break
    }
    if(!state||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||waStore.allToken!==allTok)return
    waStore.loadingAll=false
    waStore.loading=false
    waStore.loadedAll=!waStore.more
    if(view==='desk')queue()
    const total=waStore.contacts.length
    notice(total
      ? `${total} ${total===1?'conversa disponível carregada':'conversas disponíveis carregadas'} nesta sessão.`
      : 'Nenhuma conversa disponível no histórico sincronizado. Se o histórico parecer parcial, pareie o aparelho novamente.')
  }catch(e){
    if(isAbortError(e)||waSessionEpoch!==epoch||activeWaKey!==key||waStore.allToken!==allTok)return
    waStore.loadingAll=false
    waStore.loading=false
    if(e?.status===404){waStore.supported=false;waStore.loaded=true}
    else waStore.error=e?.message||'Não foi possível carregar todas as conversas do WhatsApp'
    if(view==='desk')queue()
    if(waStore.error)notice(waStore.error)
  }
}
async function loadWaSearch(q,more=false){
  const clean=String(q||'').trim()
  if(!state||!isWaReady()||!clean||!hasArchiveContract(state)||!waStore.supported){
    resetWaSearch()
    return
  }
  if(more){
    if(waSearchStore.loading||waSearchStore.loadingMore||!waSearchStore.more||waSearchStore.query!==clean)return
  }else{
    try{waSearchAbort.abort()}catch{}
    waSearchAbort=new AbortController()
  }
  const tok=more?waSearchStore.token:++waSearchStore.token
  const epoch=waSessionEpoch,key=activeWaKey,signal=combinedSearchSignal()
  const offset=more?waSearchStore.nextOffset:0
  if(!more){
    waSearchStore.query=clean
    waSearchStore.contacts=[]
    waSearchStore.messages=[]
    waSearchStore.more=false
    waSearchStore.nextOffset=0
    waSearchStore.hasMessagesContract=false
    waSearchStore.error=''
    waSearchStore.loading=true
    waSearchStore.loadingMore=false
  }else{
    waSearchStore.loadingMore=true
    waSearchStore.error=''
  }
  if(view==='desk')queue()
  try{
    const data=await fetchArchiveContacts(clean,offset,signal,{search:true})
    if(!state||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||waSearchStore.token!==tok||$('#query')?.value.trim()!==clean)return
    const hasMsgs=Array.isArray(data.messages)
    waSearchStore.hasMessagesContract=hasMsgs
    const incomingContacts=data.contacts.filter(c=>c?.phone&&!isPhonePrivateToOther(c.phone))
    const seenPhones=new Set(more?waSearchStore.contacts.map(x=>x.phone):[])
    const nextContacts=more?[...waSearchStore.contacts]:[]
    for(const item of incomingContacts){
      if(seenPhones.has(item.phone))continue
      seenPhones.add(item.phone)
      nextContacts.push(item)
    }
    const nextMessages=more?[...waSearchStore.messages]:[]
    if(hasMsgs){
      const seenMsgKeys=new Set(nextMessages.map(m=>m.id||`${m.phone}|${m.at}|${m.text}`))
      for(const m of data.messages){
        if(!m||!m.phone||m.direction==='note'||!m.text||isPhonePrivateToOther(m.phone))continue
        if(!findAccentInsensitiveRanges(m.text,clean).length)continue
        const mk=m.id||`${m.phone}|${m.at}|${m.text}`
        if(seenMsgKeys.has(mk))continue
        seenMsgKeys.add(mk)
        nextMessages.push(m)
      }
    }
    waSearchStore.contacts=nextContacts
    waSearchStore.messages=nextMessages
    waSearchStore.more=!!data.more
    waSearchStore.nextOffset=offset+50
    waSearchStore.loading=false
    waSearchStore.loadingMore=false
    waSearchStore.error=''
    if(view==='desk')queue()
  }catch(e){
    if(isAbortError(e)||waSessionEpoch!==epoch||activeWaKey!==key||waSearchStore.token!==tok)return
    waSearchStore.loading=false
    waSearchStore.loadingMore=false
    if(e?.status===404){waStore.supported=false;waSearchStore.contacts=[];waSearchStore.messages=[];waSearchStore.more=false}
    else waSearchStore.error=e?.message||'Não foi possível pesquisar no WhatsApp'
    if(view==='desk')queue()
  }
}
async function loadInlineHistory(cid,older=false,{silent=true}={}){
  if(!state||!isWaReady()||!cid||!waStore.supported)return
  const c=state.chats.find(x=>x.id===cid)
  if(!c||!hasHistoryContract(c))return
  let entry=inlineHistoryCache.get(cid)
  if(!entry){
    entry={messages:[],nextBefore:null,loading:false,loaded:false,error:'',status:'',requesting:false,recoveringId:null,lastSyncAt:null,token:0}
    inlineHistoryCache.set(cid,entry)
  }
  const before=older?entry.nextBefore:''
  if(older&&!before)return
  const tok=++entry.token,epoch=waSessionEpoch,key=activeWaKey,signal=waAbortController.signal
  entry.loading=true
  if(!silent)entry.error=''
  if(view==='desk'&&chatId===cid)renderInlineHistoryTopBar(c,entry)
  try{
    const data=await fetchHistoryPage({chatId:cid,before,signal})
    if(!state||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||inlineHistoryCache.get(cid)?.token!==tok)return
    entry.messages=older?[...entry.messages,...data.messages]:data.messages
    entry.nextBefore=data.nextBefore
    entry.loaded=true
    entry.loading=false
    entry.error=''
    entry.lastSyncAt=state.wa?.lastSyncAt??null
    if(view==='desk'&&chatId===cid)thread({preserveScroll:older})
  }catch(e){
    if(isAbortError(e)||waSessionEpoch!==epoch||activeWaKey!==key||inlineHistoryCache.get(cid)?.token!==tok)return
    entry.loading=false
    if(e?.status===404||/indisponível/i.test(e?.message||'')){
      entry.loaded=true
      return
    }
    if(!silent)entry.error=e?.message||'Não foi possível carregar o histórico'
    if(view==='desk'&&chatId===cid)renderInlineHistoryTopBar(c,entry)
  }
}
async function loadWaContactMessages(older=false){
  if(!state||!isWaReady()||!waContactView)return
  const target=waContactView
  const tok=++target.token,epoch=waSessionEpoch,key=activeWaKey,signal=waAbortController.signal
  const before=older?target.nextBefore:''
  if(older&&!before)return
  target.loading=true
  target.error=''
  thread()
  try{
    const data=await fetchHistoryPage({phone:target.phone,before,q:target.q||'',signal})
    if(!state||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||!waContactView||waContactView.phone!==target.phone||waContactView.token!==tok)return
    const clean=data.messages.filter(m=>m.direction!=='note')
    target.messages=older?[...target.messages,...clean]:clean
    target.nextBefore=data.nextBefore
    target.loaded=true
    target.loading=false
    thread({preserveScroll:older})
  }catch(e){
    if(isAbortError(e)||waSessionEpoch!==epoch||activeWaKey!==key||!waContactView||waContactView.phone!==target.phone||waContactView.token!==tok)return
    target.loading=false
    target.error=e?.message||'Não foi possível carregar as mensagens do WhatsApp'
    thread()
  }
}
function openWaContact(phone,fallbackName='',meta=null,{skipInitialLoad=false}={}){
  if(!state||!phone)return
  if(!isWaReady()){notice('Conecte o WhatsApp para abrir conversas.');return}
  closeNotareGallery()
  const linked=state.chats.find(c=>c.phone===phone)
  if(linked&&(!isPrivateToOther(linked)||admin())){
    openChat(linked.id)
    return
  }
  const activeItem=allActiveSource().find(x=>x.phone===phone)
  if(activeItem&&!activeItem.canOpen&&!admin()){
    chatId=null
    waContactView=null
    privateChatView=activeItem
    navigate('desk')
    return
  }
  const known=meta||[...waStore.contacts,...waSearchStore.contacts].find(x=>x.phone===phone)||null
  chatId=null
  privateChatView=null
  pendingFile=null
  replyTarget=null
  emojiOpenScope=''
  threadSearchOpen=false
  threadSearchQuery=''
  threadMatchIdx=0
  waContactView={
    phone,
    name:known?.name||fallbackName||phone,
    ...(known&&('savedName' in known||'profileName' in known||'username' in known)?{savedName:known.savedName??null,profileName:known.profileName??null,username:known.username??null}:{}),
    chatId:known?.chatId||null,
    messages:[],
    nextBefore:null,
    loading:true,
    loaded:false,
    error:'',
    status:'',
    requesting:false,
    recoveringId:null,
    q:'',
    token:0
  }
  markConversationRead(known||{phone})
  navigate('desk')
  if(!skipInitialLoad)void loadWaContactMessages(false)
}
async function openSearchMessage(msg){
  if(!state||!isWaReady()||!msg?.phone)return
  const activeItem=allActiveSource().find(x=>x.phone===msg.phone)
  if(activeItem&&!activeItem.canOpen&&!admin()){
    chatId=null
    waContactView=null
    privateChatView=activeItem
    navigate('desk')
    return
  }
  const jTok=++searchJumpToken,epoch=waSessionEpoch,key=activeWaKey,signal=waAbortController.signal
  const linked=state.chats.find(c=>(msg.chatId&&c.id===msg.chatId)||c.phone===msg.phone)||null
  if(linked&&(!isPrivateToOther(linked)||admin())){
    const inLive=(linked.messages||[]).some(m=>m.id===msg.id||(msg.external&&m.external===msg.external))
    const cachedEntry=inlineHistoryCache.get(linked.id)
    const inCached=(cachedEntry?.messages||[]).some(m=>m.id===msg.id||(msg.external&&m.external===msg.external))
    if(inLive||inCached){
      openChat(linked.id)
      requestAnimationFrame(()=>{
        if(searchJumpToken===jTok&&waSessionEpoch===epoch&&chatId===linked.id){
          jumpToThreadMessage(msg.id,msg.external||'')
        }
      })
      return
    }
    let entry=cachedEntry
    if(!entry){
      entry={messages:[],nextBefore:null,loading:false,loaded:false,error:'',status:'',requesting:false,recoveringId:null,lastSyncAt:null,token:0}
      inlineHistoryCache.set(linked.id,entry)
    }
    const eTok=++entry.token
    entry.loading=true
    entry.error=''
    openChat(linked.id)
    try{
      let data
      try{data=await fetchHistoryPage({phone:linked.phone,around:msg.id,signal})}
      catch(err){
        if(isAbortError(err))throw err
        if(err?.status===400||err?.status===404)data=await fetchHistoryPage({chatId:linked.id,signal})
        else throw err
      }
      if(!state||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||searchJumpToken!==jTok||entry.token!==eTok||chatId!==linked.id)return
      const seenIds=new Set(entry.messages.map(x=>x.id).filter(Boolean))
      const seenExt=new Set(entry.messages.map(x=>x.external).filter(Boolean))
      const merged=[...entry.messages]
      for(const r of data.messages){
        if(r.direction==='note')continue
        if((r.id&&seenIds.has(r.id))||(r.external&&seenExt.has(r.external)))continue
        if(r.id)seenIds.add(r.id)
        if(r.external)seenExt.add(r.external)
        merged.push(r)
      }
      entry.messages=merged
      entry.nextBefore=data.nextBefore
      entry.loaded=true
      entry.loading=false
      entry.error=''
      entry.lastSyncAt=state.wa?.lastSyncAt??null
      thread({skipAutoBottom:true})
      jumpToThreadMessage(msg.id,msg.external||'')
    }catch(e){
      if(isAbortError(e)||waSessionEpoch!==epoch||entry.token!==eTok)return
      entry.loading=false
      entry.error=e?.message||'Não foi possível localizar a mensagem no histórico'
      if(chatId===linked.id)renderInlineHistoryTopBar(linked,entry)
      notice(entry.error)
    }
    return
  }
  openWaContact(msg.phone,msg.name||msg.phone,msg,{skipInitialLoad:true})
  const target=waContactView
  if(!target||target.phone!==msg.phone)return
  const tok=++target.token
  target.loading=true
  target.error=''
  thread({skipAutoBottom:true})
  try{
    let data
    try{data=await fetchHistoryPage({phone:target.phone,around:msg.id,signal})}
    catch(err){
      if(isAbortError(err))throw err
      if(err?.status===400||err?.status===404)data=await fetchHistoryPage({phone:target.phone,signal})
      else throw err
    }
    if(!state||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||searchJumpToken!==jTok||!waContactView||waContactView.phone!==target.phone||waContactView.token!==tok)return
    target.messages=data.messages.filter(m=>m.direction!=='note')
    target.nextBefore=data.nextBefore
    target.loaded=true
    target.loading=false
    thread({skipAutoBottom:true})
    jumpToThreadMessage(msg.id,msg.external||'')
  }catch(e){
    if(isAbortError(e)||waSessionEpoch!==epoch||!waContactView||waContactView.phone!==target.phone||waContactView.token!==tok)return
    target.loading=false
    target.error=e?.message||'Não foi possível localizar a mensagem no WhatsApp'
    thread({skipAutoBottom:true})
    notice(target.error)
  }
}
function normalizeGalleryMessage(m,contactLike,source='chat'){
  const url=safeMediaUrl(m.media)
  const mime=String(m.media?.mime||'').split(';')[0].trim().toLowerCase()
  const inferredKind=m.kind||(
    mime.startsWith('image/')?'image':
    mime.startsWith('video/')?'video':
    mime.startsWith('audio/')?'audio':
    mime.includes('vcard')?'contact':
    url?'document':'text'
  )
  return {
    id:String(m.id||m.external||`${source}-${m.at||0}`),
    external:m.external||null,
    at:Number(m.at)||0,
    direction:m.direction==='out'?'out':'in',
    authorName:authorOf(m,contactLike,source==='whatsapp'),
    text:String(m.text||''),
    kind:inferredKind,
    source,
    recoverable:!!m.recoverable,
    media:url?{
      id:String(m.media?.id||m.id||''),
      url,
      name:String(m.media?.name||'anexo'),
      mime,
      size:Number.isFinite(Number(m.media?.size))?Number(m.media.size):null
    }:null
  }
}
function collectGalleryPayload(){
  if(!state||!isWaReady())return null
  const c=chat()
  if(c){
    const histEntry=inlineHistoryCache.get(c.id)
    const out=[],seenIds=new Set(),seenExt=new Set()
    const push=(m,source)=>{
      if(!m||m.direction==='note'||m.deletedAt)return
      if(m.id&&seenIds.has(m.id))return
      if(m.external&&seenExt.has(m.external))return
      if(m.id)seenIds.add(m.id)
      if(m.external)seenExt.add(m.external)
      out.push(normalizeGalleryMessage(m,c,source))
    }
    for(const m of c.messages||[])push(m,'chat')
    for(const r of histEntry?.messages||[])push(r,'whatsapp')
    out.sort((a,b)=>(a.at-b.at)||a.id.localeCompare(b.id))
    return {title:`Mídias · ${contactLabel(c)}`,messages:out}
  }
  if(waContactView){
    const wv=waContactView
    const out=(wv.messages||[])
      .filter(m=>m&&m.direction!=='note'&&!m.deletedAt)
      .map(m=>normalizeGalleryMessage(m,wv,'whatsapp'))
      .sort((a,b)=>(a.at-b.at)||a.id.localeCompare(b.id))
    return {title:`Mídias · ${contactLabel(wv)}`,messages:out}
  }
  return null
}
function countGalleryItems(c,wv=null){
  const list=c
    ? [...(c.messages||[]),...(inlineHistoryCache.get(c.id)?.messages||[])]
    : (wv?.messages||[])
  const seen=new Set()
  let count=0
  for(const m of list){
    if(!m||m.direction==='note'||m.deletedAt)continue
    const key=m.id||m.external||`${m.at}:${m.text}`
    if(seen.has(key))continue
    seen.add(key)
    const hasMedia=!!safeMediaUrl(m.media)
    const hasLink=/https?:\/\/\S+/i.test(String(m.text||''))
    if(hasMedia||hasLink)count++
  }
  return count
}
function jumpToThreadMessage(refId,refExt=''){
  const log=$('#history')
  if(!log)return false
  let target=null
  if(refId){
    const escId=CSS.escape(String(refId))
    target=log.querySelector(`[data-msg-id="${escId}"],[data-wa-msg-id="${escId}"]`)
  }
  if(!target&&refExt){
    const escExt=CSS.escape(String(refExt))
    target=log.querySelector(`[data-ext-id="${escExt}"]`)
  }
  if(!target){
    notice('Mensagem não encontrada nas páginas carregadas desta conversa.')
    return false
  }
  target.scrollIntoView({behavior:'smooth',block:'center'})
  flashBubble(target)
  return true
}
function openNotareGallery(){
  if(!isWaReady()){
    notice('Conecte o WhatsApp para abrir a galeria de mídias.')
    return
  }
  const payload=collectGalleryPayload()
  if(!payload){
    notice('Selecione uma conversa para abrir a galeria de mídias.')
    return
  }
  if(typeof window.NotareGallery?.open!=='function'){
    notice('Galeria de mídias indisponível neste carregamento.')
    return
  }
  const openEpoch=waSessionEpoch,openKey=activeWaKey
  window.NotareGallery.open({
    messages:payload.messages,
    title:payload.title,
    onJump(target){
      if(waSessionEpoch!==openEpoch||activeWaKey!==openKey||!isWaReady()){
        closeNotareGallery()
        return
      }
      closeNotareGallery()
      const refId=typeof target==='string'?target:(target?.id||'')
      const refExt=typeof target==='object'&&target?(target.external||''):''
      jumpToThreadMessage(refId,refExt)
    }
  })
}
function ensureLightbox(){
  let box=$('#lightbox')
  if(!box){
    box=document.createElement('div')
    box.id='lightbox'
    box.className='lightbox'
    box.hidden=true
    box.setAttribute('role','dialog')
    box.setAttribute('aria-modal','true')
    box.setAttribute('aria-label','Visualização de imagem')
    box.innerHTML=`<div class="lightbox-card"><div class="lightbox-head"><strong id="lightbox-name"></strong><div class="row"><a id="lightbox-dl" class="ghost-sm lightbox-dl" download>${iconSvg('download',15)} Baixar</a><button type="button" class="ghost-sm" data-do="closeLightbox" aria-label="Fechar imagem">×</button></div></div><div class="lightbox-body"><img id="lightbox-img" alt=""></div></div>`
    document.body.append(box)
  }
  return box
}
function openLightbox(src,name='imagem'){
  if(!src)return
  const box=ensureLightbox()
  const img=box.querySelector('#lightbox-img')
  const title=box.querySelector('#lightbox-name')
  const dl=box.querySelector('#lightbox-dl')
  img.src=src
  img.alt=name
  title.textContent=name||'Imagem'
  dl.href=src
  dl.setAttribute('download',name||'imagem')
  box.hidden=false
  box.querySelector('[data-do="closeLightbox"]')?.focus()
}
function closeLightbox(){
  const box=$('#lightbox')
  if(box&&!box.hidden){
    box.hidden=true
    const img=box.querySelector('#lightbox-img')
    if(img)img.removeAttribute('src')
  }
}
function ensureThreadOverlays(){
  const th=$('#thread')
  if(!th)return
  if(!$('#scroll-bottom-btn')){
    const fab=document.createElement('button')
    fab.type='button'
    fab.id='scroll-bottom-btn'
    fab.className='scroll-bottom-btn'
    fab.dataset.do='scrollBottom'
    fab.setAttribute('aria-label','Ir para a última mensagem')
    fab.title='Ir para a última mensagem'
    fab.innerHTML=iconSvg('arrowDown',18)
    th.append(fab)
  }
  if(!$('#drop-overlay')){
    const ov=document.createElement('div')
    ov.id='drop-overlay'
    ov.className='drop-overlay'
    ov.hidden=true
    ov.innerHTML=`<div class="drop-overlay-card">${iconSvg('paperclip',26)}<strong>Solte o arquivo para anexar (até 10 MiB)</strong></div>`
    th.append(ov)
  }
}
function updateScrollBottomBtn(){
  const log=$('#history'),fab=$('#scroll-bottom-btn')
  if(!log||!fab)return
  const show=(!!chatId||!!waContactView)&&log.scrollHeight-log.clientHeight-log.scrollTop>180
  fab.classList.toggle('visible',show)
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
  const prevKey=activeWaKey
  const nextKey=waSessionKey(data.wa)
  const hadState=!!state
  const prevChats=hadState?new Map(state.chats.map(c=>[c.id,c])):null
  const prevRole=state?.me?.role||null
  const editing=external && prevRole===data.me.role && (view==='dashboard'||view==='ranking') && $('#page')?.contains(document.activeElement) && ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)
  state=data
  if(!events){
    events=new EventSource('/api/events')
    events.onmessage=refresh
    events.onopen=refresh
    events.onerror=()=>{if(state)$('#connection').textContent='Reconectando…'}
  }
  $('#login').hidden=true
  $('#shell').hidden=false

  if(prevRole && prevRole!==data.me.role){
    closeHistory()
    closeArchive()
    closeNotareGallery()
    dialog.classList.remove('wide','archive-dialog')
    dialog.close()
    $('#page').replaceChildren()
  }

  if(nextKey!==prevKey){
    activeWaKey=nextKey
    resetWaSessionState({clearDom:true,closeDialogs:true})
    if(nextKey){
      loadConvPrefs()
      if(prevKey){
        notice('Sessão do WhatsApp alterada. Painel atualizado para a nova conta.')
      }
    }else if(prevKey){
      notice('WhatsApp desconectado. Conversas, rascunhos e mídias foram limpos.')
      ping('WhatsApp desconectado')
    }
  }else if(nextKey){
    loadConvPrefs()
  }

  if(external && nextKey && prevKey===nextKey && prevChats){
    for(const c of data.chats){
      if(c.status!=='open'||isPrivateToOther(c))continue
      const prev=prevChats.get(c.id)
      if((!c.ownerId || c.ownerId===data.me.id) && (!prev || prev.ownerId!==c.ownerId || prev.sector!==c.sector || prev.pendingOwnerId!==c.pendingOwnerId || c.messages.slice(prev.messages.length).some(m=>m.direction==='in'))){
        ping('Novo atendimento ou mensagem pendente')
        break
      }
    }
  }

  if(isWaReady()){
    if(chatId && !chat()){
      const claimedItem=Array.isArray(data.allActive)?data.allActive.find(x=>x.id===chatId):null
      if(claimedItem && !admin()){
        privateChatView=claimedItem
      }
      chatId=null
      pendingFile=null
      replyTarget=null
      emojiOpenScope=''
      if(recorder?.scope==='main')stopRecording(true)
      closeHistory()
      closeNotareGallery()
      if(!archiveModal){
        dialog.classList.remove('wide','archive-dialog')
        dialog.close()
      }
    }
    if(privateChatView){
      const nowAccessible=state.chats.find(c=>c.id===privateChatView.id)
      if(nowAccessible && (!isPrivateToOther(nowAccessible)||admin())){
        chatId=nowAccessible.id
        privateChatView=null
      }else if(Array.isArray(state.allActive)){
        const updated=state.allActive.find(x=>x.id===privateChatView.id)
        privateChatView=updated||null
      }
    }
    if(chatId){
      const cur=chat()
      if(cur&&view==='desk')markConversationRead(cur)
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
    if(hasArchiveContract(state) && waStore.supported && !waStore.loadingAll){
      const waJustReady=!!nextKey && nextKey!==prevKey
      const syncChanged=!!state.wa?.lastSyncAt && state.wa.lastSyncAt!==waStore.lastSyncAt
      if((!waStore.loaded && !waStore.loading) || waJustReady || syncChanged){
        void loadWaContacts(false)
      }
      if(syncChanged && chatId && inlineHistoryCache.has(chatId)){
        void loadInlineHistory(chatId,false,{silent:true})
      }
    }
  }
  render(editing)
  if(isWaReady() && historyModal && dialog.open) renderHistoryBody('keep')
  if(isWaReady() && archiveModal && dialog.open){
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
    if(isWaReady())await search()
  }catch(e){
    if(v!==version)return
    notice(e.message)
    retry=setTimeout(refresh,5000)
  }
}
async function search(){
  const q=$('#query').value.trim(),v=version
  if(!state || !isWaReady() || !q){
    results=null
    resetWaSearch()
    return
  }
  const epoch=waSessionEpoch,key=activeWaKey
  void loadWaSearch(q,false)
  const signal=combinedSearchSignal()
  try{
    const data=await request(null,q,signal)
    if(waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady())return
    if(v===version && q===$('#query').value.trim()){
      results=new Set(data.chats.map(c=>c.id))
      queue()
    }
  }catch(e){if(!isAbortError(e))notice(e.message)}
}
$('#query').oninput=()=>{
  clearTimeout(searchTimer)
  results=null
  if(!isWaReady()){
    $('#query').value=''
    return
  }
  const q=$('#query').value.trim()
  resetWaSearch()
  if(!q){
    queue()
  }else{
    queue()
    searchTimer=setTimeout(search,220)
  }
}
async function act(body){
  if(WA_GATED_ACTIONS.has(body?.action) && !isWaReady()){
    throw Error('WhatsApp desconectado ou sem sessão identificada. Conecte o WhatsApp para usar conversas.')
  }
  if(busy)throw Error('Aguarde a operação em andamento')
  busy=true;version++
  try{
    const data=await request(body)
    if(body.action==='logout'){lock();return data}
    if((body.action==='start'||body.action==='openWhatsapp') && isWaReady(data.wa)){
      const found=data.chats.find(c=>c.phone===body.phone)
      if(found){
        closeNotareGallery()
        chatId=found.id
        privateChatView=null
        waContactView=null
        mode='send'
        filter=found.status==='closed'?'closed':(found.ownerId?'open':'waiting')
        scopedFilter='all';results=null;$('#query').value=''
        resetWaSearch()
      }
    }
    if(body.action==='claim' && filter==='waiting'){
      filter='open'
    }
    if(body.action==='release' && filter==='open'){
      filter='waiting'
    }
    if(body.action==='login'){$('#credentials').reset();view='dashboard'}
    receive(data)
    if($('#query').value && isWaReady()) dirty=true
    return data
  }finally{
    busy=false
    if(dirty && state){dirty=false;refresh()}
  }
}
function openChat(id){
  if(id && !isWaReady()){
    notice('Conecte o WhatsApp para acessar as conversas.')
    return
  }
  if(chatId!==id){
    const curTa=$('#compose textarea')
    if(chatId&&curTa&&isWaReady())drafts.set(chatId+':'+mode,curTa.value)
    pendingFile=null
    replyTarget=null
    emojiOpenScope=''
    threadSearchOpen=false
    threadSearchQuery=''
    threadMatchIdx=0
    slashOpen=false
    slashIndex=0
    if(recorder?.scope==='main')stopRecording(true)
    mode='send'
    if(historyModal && historyModal.chatId!==id)closeHistory()
    closeNotareGallery()
  }
  privateChatView=null
  waContactView=null
  chatId=id
  if(id){
    const target=state?.chats.find(c=>c.id===id)
    if(target){
      markConversationRead(target)
      if(target.status==='closed'&&filter!=='closed')filter='closed'
      else if(target.status==='open'&&filter==='closed')filter=target.ownerId?'open':'waiting'
    }
  }
  navigate('desk')
}
function navigate(next){
  closeHistory()
  closeArchive()
  if(next!=='desk')closeNotareGallery()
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
  if(!isWaReady(st?.wa)||!Array.isArray(st?.chats))return 0
  let count=0
  for(const c of st.chats){
    if(c.status!=='open'||isPrivateToOther(c))continue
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
  const safeState=isWaReady()?state:{...state,chats:[],allActive:[]}
  mod.render(page,{
    state:safeState,act,openChat,navigate,view,chatId:isWaReady()?chatId:null,
    openDesk:(nextFilter='open')=>{
      if(nextFilter==='waiting'){
        filter='waiting';scopedFilter='all'
      }else if(nextFilter==='closed'){
        filter='closed';scopedFilter='all'
      }else if(nextFilter==='all'||nextFilter==='whatsapp'){
        filter='all';scopedFilter='all'
        if(!waStore.loaded&&!waStore.loadingAll&&waStore.supported)void loadWaContacts(false)
      }else if(nextFilter==='all_active'){
        filter='open';showOthers=true;scopedFilter='all'
      }else if(nextFilter==='unanswered'){
        const hasMyUnanswered=(state?.chats||[]).some(c=>c.status==='open'&&c.ownerId===state?.me?.id&&isChatAwaiting(c))
        const hasQueueUnanswered=(state?.chats||[]).some(c=>c.status==='open'&&!c.ownerId&&isChatAwaiting(c))
        filter=!hasMyUnanswered&&hasQueueUnanswered?'waiting':'open'
        scopedFilter='unanswered'
      }else{
        filter='open';scopedFilter='all'
        if(nextFilter==='mine')showOthers=false
      }
      navigate('desk')
    },
    openNew:()=>{
      if(!isWaReady()){notice('Conecte o WhatsApp para iniciar um novo contato.');return}
      click('start').catch(e=>notice(e.message))
    },
    openArchive:()=>{
      if(!isWaReady()){notice('Conecte o WhatsApp para consultar o acervo.');return}
      openArchiveDialog(null)
    }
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
  const ready=isWaReady(wa)
  const connEl=$('#connection')
  connEl.className=ready?'online':(wa.status==='connecting'||wa.status==='online'?'connecting':'offline')
  connEl.textContent=ready?'WhatsApp online':(wa.status==='connecting'?'Conectando…':(wa.status==='online'?'Validando sessão…':'Desconectado'))
  connEl.title=ready?`Conta conectada: ${wa.accountPhone}`:(wa.error||waUnavailableInfo(wa).title)
  const pending=deskPendingCount(state)
  const navHtml=Object.entries(tabs).map(([id,label])=>{
    if(!admin() && ['audit','config'].includes(id))return ''
    if(id==='ranking' && !hasRankingContract(state))return ''
    const badge=id==='desk'&&pending>0?`<span class="nav-count" aria-label="${pending} pendentes">${pending>99?'99+':pending}</span>`:''
    return btn('view',`${iconSvg(id)}<span class="nav-label">${label}</span>${badge}`,id,'',pressed(id===view)+` title="${esc(label)}"`)
  }).join('')
  if($('nav').dataset.key!==navHtml){$('nav').innerHTML=navHtml;$('nav').dataset.key=navHtml}
  const curAvail=['available','pause','lunch'].includes(state.me.availability)?state.me.availability:'available'
  const meSectorsText=state.me.role==='admin'?'Administração':userSectorIds(state.me).map(sectorLabel).join(', ')
  const availHtml=`<div class="avail-row"><span class="status-dot ${curAvail}" aria-hidden="true"></span><select class="avail-select" data-avail aria-label="Status de disponibilidade"><option value="available"${curAvail==='available'?' selected':''}>Disponível</option><option value="pause"${curAvail==='pause'?' selected':''}>Em pausa</option><option value="lunch"${curAvail==='lunch'?' selected':''}>Almoço</option></select></div>`
  const profHtml=`<div class="row profile-card-head">${userAvatarHtml(state.me,'avatar-sm')}<div class="summary"><strong>${esc(state.me.name)}</strong><small>${state.me.jobTitle?esc(state.me.jobTitle)+' · ':''}${esc(meSectorsText)}</small></div></div>${availHtml}<div class="wrap">${btn('alerts',alerts?'Som ativo':'Alertas','', '',pressed(alerts))}${btn('theme',iconSvg(night?'sun':'moon'),'','icon-btn','aria-label="Alternar tema claro e escuro" title="Alternar tema claro e escuro"')}${btn('logout','Sair')}</div>`
  if($('#profile').dataset.key!==profHtml){$('#profile').innerHTML=profHtml;$('#profile').dataset.key=profHtml}
  const qHead=$('#queue>.row')
  if(qHead){
    const startBtn=qHead.querySelector('[data-do="start"]')
    if(startBtn)startBtn.disabled=!ready
    qHead.querySelector('[data-do="archive"]')?.remove()
    let eye=qHead.querySelector('[data-do="toggleOthers"]')
    if(ready){
      const eyeLabel=showOthers?'Ocultar atendimentos de outros funcionários':'Mostrar atendimentos de outros funcionários'
      if(!eye){
        const tmp=document.createElement('div')
        tmp.innerHTML=btn('toggleOthers',iconSvg('eye'),'','icon-btn eye-toggle'+(showOthers?' is-on':''),`id="btn-eye-others" ${pressed(showOthers)} aria-label="${esc(eyeLabel)}" title="${esc(eyeLabel)} (Alt+O)"`)
        qHead.insertBefore(tmp.firstElementChild,startBtn)
      }else{
        eye.classList.toggle('is-on',showOthers)
        eye.setAttribute('aria-pressed',String(showOthers))
        eye.setAttribute('aria-label',eyeLabel)
        eye.title=eyeLabel+' (Alt+O)'
      }
    }else eye?.remove()
  }
  const qInp=$('#query')
  if(qInp){
    qInp.disabled=!ready
    if(!ready&&qInp.value)qInp.value=''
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
function sectorColorClass(secId){
  if(secId==='triagem')return 'qt-triagem'
  if(secId==='notas')return 'qt-notas'
  if(secId==='protesto')return 'qt-protesto'
  let h=0
  const s=String(secId||'')
  for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0
  return 'qt-p'+(h%4)
}
function queueTagHtml(secId,prefix=''){
  const label=sectorLabel(secId)
  const text=prefix?`${prefix} · ${label}`:label
  return `<span class="queue-tag ${sectorColorClass(secId)}" data-queue-sector="${esc(secId||'triagem')}"><span class="qt-dot" aria-hidden="true"></span>${esc(text)}</span>`
}
function closedOwnerId(c){
  const list=Array.isArray(c?.protocols)?c.protocols:[]
  for(let i=list.length-1;i>=0;i--)if(list[i]?.closedAt&&list[i]?.ownerId)return list[i].ownerId
  return c?.ownerId||null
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
function waitBadge(c,forceWaiting=false){
  if(c.status&&c.status!=='open')return ''
  if(forceWaiting||isChatAwaiting(c)||!c.ownerId){
    const since=chatWaitingSince(c)||c.createdAt||c.updatedAt||Date.now()
    const diff=Math.max(0,Date.now()-since)
    const sev=diff>=30*60000?' danger':diff>=15*60000?' warn':''
    const label=forceWaiting?'Em aguardo':'Aguardando'
    return `<span class="wait-pill${sev}" data-wait-since="${since}">${label} · ${formatWaitDuration(diff)}</span>`
  }
  if(c.ownerId)return '<span class="wait-pill calm">Aguardando cliente</span>'
  return ''
}
function ensureOthersBanner(){
  let bar=$('#others-banner')
  if(!isWaReady()||!showOthers){
    bar?.remove()
    return
  }
  if(!bar){
    bar=document.createElement('div')
    bar.id='others-banner'
    bar.className='others-banner'
    bar.setAttribute('role','status')
    $('#filters')?.after(bar)
  }
  const html=`<span class="others-banner-text">${iconSvg('eye',14)}<span>Mostrando atendimentos de outros funcionários</span></span>${btn('toggleOthers','Ocultar','','ghost-sm')}`
  if(bar.dataset.key!==html){
    bar.innerHTML=html
    bar.dataset.key=html
  }
}
function ensureQueueTags(waitingItems=[]){
  let box=$('#queue-tags')
  if(!isWaReady()||filter!=='waiting'){
    box?.remove()
    return
  }
  if(!box){
    box=document.createElement('div')
    box.id='queue-tags'
    box.className='queue-tags-bar'
    box.setAttribute('role','group')
    box.setAttribute('aria-label','Etiquetas de filas')
    ;($('#others-banner')||$('#filters'))?.after(box)
  }
  const counts=new Map()
  for(const it of waitingItems){
    const sid=it.sector||'triagem'
    counts.set(sid,(counts.get(sid)||0)+1)
  }
  const allowed=showOthers||admin()?sectorList():sectorList().filter(s=>userHasSector(state.me,s.id)||counts.has(s.id))
  const total=waitingItems.length
  const allBtn=`<button type="button" class="queue-tag-btn qt-all${!qSector?' is-on':''}" data-do="queueTag" data-id="" ${pressed(!qSector)}><span>Todas as filas</span><span class="qt-count">${total}</span></button>`
  const sectorBtns=allowed.map(s=>{
    const cnt=counts.get(s.id)||0
    const on=qSector===s.id
    return `<button type="button" class="queue-tag-btn ${sectorColorClass(s.id)}${on?' is-on':''}${cnt===0?' is-empty':''}" data-do="queueTag" data-id="${esc(s.id)}" ${pressed(on)}><span class="qt-dot" aria-hidden="true"></span><span>${esc(s.label)}</span><span class="qt-count">${cnt}</span></button>`
  }).join('')
  const html=allBtn+sectorBtns
  if(box.dataset.key!==html){
    box.innerHTML=html
    box.dataset.key=html
  }
}
function ensureWaSyncBar(){
  let bar=$('#wa-sync-bar')
  if(!bar){
    bar=document.createElement('div')
    bar.id='wa-sync-bar'
    bar.className='wa-sync-bar'
    $('#query')?.after(bar)
  }
  const ready=isWaReady()
  const syncing=ready&&!!(state?.wa?.syncing||waStore.syncing)
  let html=''
  if(syncing){
    const count=Number(state?.wa?.syncedChats||0)
    html=`<div class="wa-sync-inner is-syncing" role="status"><span class="wa-spinner" aria-hidden="true"></span><span>Sincronizando conversas do WhatsApp…${count>0?` (${count})`:''}</span></div>`
  }
  if(bar.dataset.key!==html){
    bar.innerHTML=html
    bar.dataset.key=html
    bar.hidden=!html
  }
}
function ensureWaAllBar(){
  let box=$('#wa-all-bar')
  if(!isWaReady()||filter!=='all'||!hasArchiveContract(state)||!waStore.supported){
    box?.remove()
    return
  }
  if(!box){
    box=document.createElement('div')
    box.id='wa-all-bar'
    box.className='wa-all-bar'
    ;($('#q-subfilters')||$('#wa-quick-filters')||$('#others-banner')||$('#filters'))?.after(box)
  }
  const totalHint=Number(state?.wa?.syncedChats||0)
  const loadedCount=waStore.contacts.length
  const pct=waStore.loadingAll&&totalHint>0?Math.min(96,Math.max(8,Math.round((loadedCount/totalHint)*100))):0
  const meta=waStore.loadingAll
    ? `<span class="wa-all-meta"><span class="wa-spinner" aria-hidden="true"></span>${loadedCount}${totalHint>loadedCount?'/'+totalHint:''}</span>`
    : (waStore.loaded&&loadedCount>0?`<span class="wa-all-meta">${loadedCount}${waStore.more?'+':''}</span>`:'')
  const availLabel=loadedCount===1
    ? '1 conversa disponível no histórico sincronizado'
    : `${loadedCount} conversas disponíveis no histórico sincronizado`
  const partialHint=admin()
    ? 'Se o histórico parecer parcial, desconecte e pareie o aparelho novamente em Configurações.'
    : 'Se o histórico parecer parcial, solicite à administração para parear o aparelho novamente.'
  const progHtml=waStore.loadingAll
    ? `<div class="wa-all-progress" role="status" aria-live="polite">
        <div class="wa-all-progress-head">
          <span>Carregando conversas disponíveis… <strong>${loadedCount}</strong>${totalHint>loadedCount?` de ${totalHint}`:''} · pág. ${waStore.pagesLoaded}</span>
          ${btn('stopLoadAllConversations','Parar','','ghost-sm')}
        </div>
        <div class="wa-progress-track${pct?'':' is-indeterminate'}"><span class="wa-progress-fill" style="width:${pct||35}%"></span></div>
      </div>`
    : (waStore.loadedAll
      ? `<div class="wa-all-done" role="status"><strong>${loadedCount>0?availLabel:'0 conversas disponíveis no histórico sincronizado'}</strong><small class="wa-partial-hint">${partialHint}</small></div>`
      : '')
  const showLoadBtn=waStore.more||!waStore.loaded||waStore.loadingAll
  const btnHtml=showLoadBtn
    ? `<button type="button" id="btn-all-conversations" class="wa-all-btn primary" data-do="loadAllConversations" ${waStore.loadingAll?'disabled':''} title="Carregar todas as conversas sincronizadas do WhatsApp (Alt+A)">
        <span class="wa-all-btn-label">${iconSvg('messages',15)}<span>Carregar todas do WhatsApp</span></span>${meta}
      </button>`
    : ''
  const html=btnHtml+progHtml
  if(box.dataset.key!==html){
    box.innerHTML=html
    box.dataset.key=html
    box.hidden=!html
  }
}
function ensureScopedFilters(itemsForCounts=[]){
  let box=$('#wa-quick-filters')
  if(!isWaReady()){
    box?.remove()
    return
  }
  const anchor=$('#queue-tags')||$('#others-banner')||$('#filters')
  if(!box){
    box=document.createElement('div')
    box.id='wa-quick-filters'
    box.className='wa-quick-filters'
    anchor?.after(box)
  }else if(anchor&&box.previousElementSibling!==anchor){
    anchor.after(box)
  }
  const allowUnanswered=filter==='open'||filter==='waiting'
  if(!allowUnanswered&&scopedFilter==='unanswered')scopedFilter='all'
  let unreadCnt=0,unansCnt=0,favCnt=0,pinCnt=0
  for(const it of itemsForCounts){
    if(isUnread(it))unreadCnt++
    if(allowUnanswered&&((Array.isArray(it?.messages)&&isChatAwaiting(it))||(it&&'awaitingReply' in it&&it.awaitingReply)))unansCnt++
    if(isFavorited(it))favCnt++
    if(isPinned(it))pinCnt++
  }
  const pills=[
    ['all','Todas',0,''],
    ['unread','Não lidas',unreadCnt,'Alt+U'],
    ...(allowUnanswered?[['unanswered','Sem resposta',unansCnt,'']]:[]),
    ['favorites','Favoritas',favCnt,'Alt+S'],
    ['pinned','Fixadas',pinCnt,'Alt+P']
  ]
  const html=pills.map(([id,label,cnt,hint])=>btn(
    'scopedFilter',
    `${label}${id!=='all'&&cnt>0?` <span class="qf-count">${cnt}</span>`:''}`,
    id,
    'qf-chip'+(scopedFilter===id?' is-on':''),
    pressed(scopedFilter===id)+(hint?` title="${esc(label)} (${hint})"`:'')
  )).join('')
  if(box.dataset.key!==html){
    box.innerHTML=html
    box.dataset.key=html
  }
}
function ensureSubfilters(){
  let box=$('#q-subfilters')
  if(!isWaReady()){
    box?.remove()
    return
  }
  const anchor=$('#wa-quick-filters')||$('#queue-tags')||$('#others-banner')||$('#filters')
  if(!box){
    box=document.createElement('div')
    box.id='q-subfilters'
    box.className='q-subfilters'
    anchor?.after(box)
  }else if(anchor&&box.previousElementSibling!==anchor){
    anchor.after(box)
  }
  if(filter==='all'){
    box.hidden=true
    return
  }
  box.hidden=false
  const sDict=sectorDict()
  if(qSector&&!(qSector in sDict))qSector=''
  const showSector=filter!=='waiting'&&(admin()||showOthers||userSectorIds(state.me).length>1)
  const allServices=new Set(state.chats.map(c=>String(c.service||'').trim()).filter(Boolean))
  if(Array.isArray(state.allActive))for(const a of state.allActive)if(String(a.service||'').trim())allServices.add(String(a.service).trim())
  const services=[...allServices].sort((a,b)=>a.localeCompare(b,'pt-BR'))
  if(qService&&!services.includes(qService))qService=''
  const sectorHtml=showSector?`<select id="q-sector" aria-label="Filtrar por fila">${options({'':'Fila',...sDict},qSector)}</select>`:''
  const serviceHtml=`<select id="q-service" aria-label="Filtrar por assunto">${options({'':'Assunto',...Object.fromEntries(services.map(s=>[s,s]))},qService)}</select>`
  const prioHtml=filter==='closed'?'':`<select id="q-priority" aria-label="Filtrar por prioridade">${options({'':'Prioridade',urgent:'Urgente',legal:'Prioridade legal',normal:'Normal'},qPriority)}</select>`
  const sortHtml=filter==='closed'?'':btn('toggleSort',qSort==='wait'?'Mais tempo esperando':'Mais recentes','','q-sort-btn',pressed(qSort==='wait'))
  const nextHtml=sectorHtml+serviceHtml+prioHtml+sortHtml
  if(box.dataset.key!==nextHtml){
    box.innerHTML=nextHtml
    box.dataset.key=nextHtml
  }
}
function convRowActionsHtml(key,pinned,fav,unread){
  if(!key)return ''
  return `<div class="conv-row-actions">
    <button type="button" class="conv-act-btn${pinned?' is-on':''}" data-do="togglePin" data-id="${esc(key)}" ${pressed(pinned)} aria-label="${pinned?'Desafixar conversa':'Fixar conversa'}" title="${pinned?'Desafixar (P)':'Fixar (P)'}">${iconSvg('pin',13)}</button>
    <button type="button" class="conv-act-btn${fav?' is-on':''}" data-do="toggleFavorite" data-id="${esc(key)}" ${pressed(fav)} aria-label="${fav?'Remover dos favoritos':'Favoritar conversa'}" title="${fav?'Desfavoritar (F)':'Favoritar (F)'}">${iconSvg(fav?'starFilled':'star',13)}</button>
    <button type="button" class="conv-act-btn${unread?' is-on':''}" data-do="toggleUnread" data-id="${esc(key)}" ${pressed(unread)} aria-label="${unread?'Marcar como lida':'Marcar como não lida'}" title="${unread?'Marcar como lida (U)':'Marcar como não lida (U)'}">${iconSvg('mailDot',13)}</button>
  </div>`
}
function convTopLineHtml(title,ts,pinned,fav,unread,alias='',q=''){
  const inds=(pinned?`<span class="conv-ind ind-pin" title="Fixada" aria-label="Fixada">${iconSvg('pin',12)}</span>`:'')
    +(fav?`<span class="conv-ind ind-fav" title="Favorita" aria-label="Favorita">${iconSvg('starFilled',12)}</span>`:'')
    +(unread?'<span class="unread-dot" title="Não lida" aria-label="Não lida"></span>':'')
  const t=formatListTime(ts)
  const nameHtml=q?highlightEsc(title,q):esc(title)
  const aliasHtml=alias?`<span class="conv-alias">${q?highlightEsc(alias,q):esc(alias)}</span>`:''
  return `<span class="conv-top-line"><span class="conv-name-wrap"><strong class="conv-name">${nameHtml}</strong>${aliasHtml}</span><span class="conv-right">${inds}${t?`<time class="conv-time" title="${ts?esc(date(ts)):''}">${esc(t)}</time>`:''}</span></span>`
}
function waContactRowHtml(wc,q=''){
  const linked=state?.chats.find(x=>(wc.chatId&&x.id===wc.chatId)||x.phone===wc.phone)||null
  const activeItem=allActiveSource().find(a=>a.phone===wc.phone)||null
  const isOtherActive=!!activeItem&&isActiveItemWithOther(activeItem)
  const isPrivateLocked=isOtherActive&&!activeItem.canOpen&&!admin()
  const isSelected=(linked&&linked.id===chatId)||(activeItem&&privateChatView?.id===activeItem.id)||(!linked&&!activeItem&&waContactView?.phone===wc.phone)
  const key=convKeyOf(wc)
  const disp=contactDisplay(wc)
  const pinned=isPinned(wc),fav=isFavorited(wc),unread=isUnread(wc)
  let badges=''
  if(isOtherActive){
    const ownerLabel=activeItem.ownerName||(activeItem.transferPending&&activeItem.pendingOwnerName?activeItem.pendingOwnerName:'outro atendente')
    const ownerPill=isPrivateLocked
      ? `<span class="priv-pill">${iconSvg('lock',11)} Com ${esc(ownerLabel)}</span>`
      : `<span class="other-pill">${iconSvg('eye',11)} Com ${esc(ownerLabel)}</span>`
    badges=queueTagHtml(activeItem.sector)+ownerPill
  }else if(linked&&linked.status==='open'){
    if(linked.ownerId===state.me.id)badges=queueTagHtml(linked.sector)+'<span class="status-pill on">Em atendimento · Você</span>'
    else badges=queueTagHtml(linked.sector,'Fila')+'<span class="wait-pill">Em aguardo</span>'
  }else if(linked&&linked.status==='closed'){
    badges=queueTagHtml(linked.sector)+'<span class="closed-pill">Encerrado</span>'
  }else if(wc.chatId){
    badges='<span class="status-pill on">No sistema</span>'
  }else{
    badges='<span class="tag-pill">WhatsApp</span>'
  }
  const subPhone=disp.isSaved&&wc.phone?`<small class="mono">${q?highlightEsc(wc.phone,q):esc(wc.phone)}</small>`:''
  const previewHtml=!isPrivateLocked&&wc.preview?`<small class="conv-preview">${esc(wc.preview)}</small>`:''
  const clickCmd=isPrivateLocked?'openActiveItem':(linked?'chat':'openWaContact')
  const clickId=isPrivateLocked?activeItem.id:(linked?linked.id:wc.phone)
  const avatarPayload=isPrivateLocked
    ? {id:'',name:wc.name,savedName:wc.savedName,profileName:wc.profileName,username:wc.username,phone:wc.phone,noPhoto:true}
    : {id:linked?.id||'',name:wc.name,savedName:wc.savedName,profileName:wc.profileName,username:wc.username,phone:wc.phone}
  return `<div class="conv-row${pinned?' is-pinned':''}${fav?' is-fav':''}${unread?' is-unread':''}${isSelected?' is-selected':''}" data-conv-key="${esc(key)}">
    <button type="button" class="row conv-main wa-contact-row${isPrivateLocked?' is-private':''}" data-do="${clickCmd}" data-id="${esc(clickId)}" data-name="${esc(disp.primary)}" ${pressed(isSelected)}>
      ${avatarHtml(avatarPayload)}
      <span class="summary">${convTopLineHtml(disp.primary,wc.lastAt,pinned,fav,unread,disp.secondary,q)}
      ${subPhone}
      <span class="q-badges">${badges}</span>
      ${previewHtml}</span>
    </button>
    ${convRowActionsHtml(key,pinned,fav,unread)}
  </div>`
}
function searchMessageRowHtml(m,q,idx){
  const linked=state?.chats.find(x=>(m.chatId&&x.id===m.chatId)||x.phone===m.phone)||null
  const disp=contactDisplay(m)
  const rowKey=`sm:${idx}:${m.id||m.phone}`
  searchMessageMap.set(rowKey,m)
  const dirPrefix=m.direction==='out'?'<span class="search-msg-dir">Você: </span>':''
  const snippet=excerptHighlightHtml(m.text,q,116)
  const timeText=formatListTime(m.at)
  const fullDate=m.at?date(m.at):''
  return `<div class="conv-row search-msg-row" data-conv-key="${esc(convKeyOf(m))}">
    <button type="button" class="row conv-main search-msg-btn" data-do="openSearchMessage" data-id="${esc(rowKey)}" title="${esc(disp.primary+(fullDate?' · '+fullDate:''))}">
      ${avatarHtml({id:linked?.id||'',name:m.name,savedName:m.savedName,profileName:m.profileName,username:m.username,phone:m.phone})}
      <span class="summary">
        <span class="conv-top-line"><span class="conv-name-wrap"><strong class="conv-name">${esc(disp.primary)}</strong>${disp.secondary?`<span class="conv-alias">${esc(disp.secondary)}</span>`:''}</span><span class="conv-right">${timeText?`<time class="conv-time" title="${esc(fullDate)}">${esc(timeText)}</time>`:''}</span></span>
        <small class="search-msg-snippet">${dirPrefix}${snippet}</small>
      </span>
    </button>
  </div>`
}
function collectSearchMessages(qRaw){
  if(!qRaw||!state)return []
  const out=[],seenIds=new Set(),seenSig=new Set()
  const add=m=>{
    if(!m||!m.phone||m.direction==='note'||m.deletedAt||!m.text||isPhonePrivateToOther(m.phone)||(!showOthers&&isPhoneWithOther(m.phone)))return
    if(!findAccentInsensitiveRanges(m.text,qRaw).length)return
    if(scopedFilter!=='all'&&!matchesScopedFilter({phone:m.phone,id:m.chatId||''}))return
    const idKey=m.id?`${m.phone}|${m.id}`:''
    const sigKey=`${m.phone}|${Number(m.at)||0}|${m.direction}|${m.text.slice(0,80)}`
    if((idKey&&seenIds.has(idKey))||seenSig.has(sigKey))return
    if(idKey)seenIds.add(idKey)
    seenSig.add(sigKey)
    out.push(m)
  }
  if(waSearchStore.query===qRaw){
    for(const m of waSearchStore.messages)add(m)
  }
  for(const c of state.chats){
    if(isPrivateToOther(c)&&!admin())continue
    if(!showOthers&&isActiveItemWithOther(c))continue
    if(qSector&&c.sector!==qSector)continue
    if(qService&&String(c.service||'').trim()!==qService)continue
    if(qPriority&&(c.priority||'normal')!==qPriority)continue
    for(const m of c.messages||[]){
      if(m.direction==='note'||m.deletedAt||!m.text)continue
      if(!findAccentInsensitiveRanges(m.text,qRaw).length)continue
      add({
        id:m.id||m.external||'',
        external:m.external||null,
        phone:c.phone,
        name:c.name,
        ...('savedName' in c||'profileName' in c||'username' in c?{savedName:c.savedName??null,profileName:c.profileName??null,username:c.username??null}:{}),
        at:Number(m.at)||0,
        text:m.text,
        direction:m.direction,
        chatId:c.id
      })
    }
  }
  out.sort((a,b)=>(Number(b.at)||0)-(Number(a.at)||0))
  return out
}
function renderSearchMessagesBlock(qRaw){
  if(!qRaw)return ''
  const hits=collectSearchMessages(qRaw)
  if(!hits.length)return ''
  return `<div class="list-section-head">Mensagens <span class="section-count">${hits.length}${waSearchStore.more?'+':''}</span></div>`+hits.map((m,i)=>searchMessageRowHtml(m,qRaw,i)).join('')
}
function renderSearchMoreButton(qRaw){
  if(!qRaw||waSearchStore.query!==qRaw||!waSearchStore.more)return ''
  return btn('waSearchMore',waSearchStore.loadingMore?'Carregando mais…':'Carregar mais resultados','','wa-more-btn',waSearchStore.loadingMore?'disabled':'')
}
function renderOfflineGateQueue(){
  const info=waUnavailableInfo(state?.wa)
  $('#others-banner')?.remove()
  $('#queue-tags')?.remove()
  $('#wa-all-bar')?.remove()
  $('#wa-quick-filters')?.remove()
  $('#q-subfilters')?.remove()
  $('#filters').replaceChildren()
  const adminBtns=admin()
    ? `<div class="wrap wa-gate-actions">${state?.wa?.status==='offline'?btn('connectAndConfig','Conectar WhatsApp','','primary'):''}${btn('goConfigConnect','Abrir conexão','',state?.wa?.status==='offline'?'':'primary')}</div>`
    : '<small>Solicite à administração para conectar o WhatsApp em Configurações.</small>'
  $('#list').innerHTML=`<div class="wa-gate-inline" role="status">
    <div class="wa-gate-ico" aria-hidden="true">${iconSvg('wifiOff',22)}</div>
    <strong>${esc(info.title)}</strong>
    <p>${esc(info.detail)}</p>
    ${adminBtns}
  </div>`
}
function renderOfflineGateThread(){
  const info=waUnavailableInfo(state?.wa)
  const log=$('#history'),foot=$('footer')
  $('#desk').classList.remove('active')
  $('header').replaceChildren()
  renderThreadBanners(null)
  foot.replaceChildren()
  delete log.dataset.id
  const adminActions=admin()
    ? `<div class="wrap wa-gate-actions">${state?.wa?.status==='offline'?btn('connectAndConfig','Conectar WhatsApp agora','','primary'):''}${btn('goConfigConnect','Ir para Configurações de conexão','',state?.wa?.status==='offline'?'':'primary')}</div>`
    : '<p class="wa-gate-hint">Assim que a administração restabelecer a conexão do WhatsApp, as conversas e o histórico sincronizado aparecerão automaticamente aqui.</p>'
  log.innerHTML=`<div class="wa-gate-card" role="region" aria-label="Acesso às conversas bloqueado">
    <div class="wa-gate-ico wa-gate-ico-lg" aria-hidden="true">${iconSvg('wifiOff',28)}</div>
    <h2>${esc(info.title)}</h2>
    <p>${esc(info.detail)}</p>
    ${adminActions}
  </div>`
  updateScrollBottomBtn()
}
function filteredWaContacts(qRaw){
  const hiddenByOthers=phone=>!showOthers&&isPhoneWithOther(phone)
  if(!qRaw)return waStore.contacts.filter(wc=>wc?.phone&&!hiddenByOthers(wc.phone))
  const byPhone=new Map()
  if(waSearchStore.query===qRaw){
    for(const wc of waSearchStore.contacts){
      if(!wc?.phone||isPhonePrivateToOther(wc.phone)||hiddenByOthers(wc.phone))continue
      byPhone.set(wc.phone,wc)
    }
  }
  for(const wc of waStore.contacts){
    if(!wc?.phone||byPhone.has(wc.phone)||isPhonePrivateToOther(wc.phone)||hiddenByOthers(wc.phone))continue
    const linked=state?.chats.find(c=>c.phone===wc.phone)
    if(contactMatchesQuery(wc,qRaw)||(linked&&contactMatchesQuery(linked,qRaw))){
      byPhone.set(wc.phone,wc)
    }
  }
  return [...byPhone.values()]
}
function chatRowHtml(c,{inQueue=false,closed=false,showOwner=false,qRaw=''}={}){
  const m=(c.messages||[]).at(-1)
  const key=convKeyOf(c)
  const disp=contactDisplay(c)
  const pinned=isPinned(c),fav=isFavorited(c),unread=isUnread(c)
  const isSelected=c.id===chatId
  const qTag=queueTagHtml(c.sector,inQueue?'Fila':'')
  const svc=typeof c.service==='string'&&c.service.trim()?`<span class="svc-pill">${esc(c.service.trim())}</span>`:''
  const prio=closed?'':priorityBadge(c)
  const wait=closed?'':waitBadge(c,inQueue)
  const pend=closed?'':pendingBadge(c)
  let statePill=''
  if(closed){
    statePill='<span class="closed-pill">Encerrado</span>'
  }else if(showOwner&&c.ownerId){
    statePill=c.ownerId===state.me.id
      ? '<span class="status-pill on">Com você</span>'
      : `<span class="other-pill">${iconSvg('eye',11)} Com ${esc(user(c.ownerId))}</span>`
  }
  const badges=qTag+statePill+prio+wait+pend+svc
  const finId=closed?closedOwnerId(c):null
  const metaParts=[]
  if(c.protocol)metaParts.push(c.protocol)
  if(closed)metaParts.push(finId?'Finalizado por '+user(finId):'Finalizado')
  else if(inQueue)metaParts.push(c.transferPending?'Aguardando aceite':'Em aguardo na fila')
  else metaParts.push(user(c.ownerId))
  const preview=m?.deletedAt?'Mensagem apagada':m?.direction==='note'?'Nota interna':m?.text||m?.media?.name||c.phone
  return `<div class="conv-row${pinned?' is-pinned':''}${fav?' is-fav':''}${unread?' is-unread':''}${isSelected?' is-selected':''}" data-conv-key="${esc(key)}">
    ${btn('chat',`${avatarHtml(c)}<span class="summary">${convTopLineHtml(disp.primary,c.updatedAt,pinned,fav,unread,disp.secondary,qRaw)}
      <small class="conv-meta-line">${esc(metaParts.join(' · '))}</small>
      <span class="q-badges">${badges}</span>
      <small class="conv-preview">${typing(c)||esc(preview)}</small></span>`,c.id,'row conv-main',pressed(isSelected))}
    ${convRowActionsHtml(key,pinned,fav,unread)}
  </div>`
}
function activeItemRowHtml(a,{inQueue=false,qRaw=''}={}){
  const isSelected=(a.id===chatId)||(privateChatView?.id===a.id)
  const key=convKeyOf(a)
  const disp=contactDisplay(a)
  const pinned=isPinned(a),fav=isFavorited(a),unread=isUnread(a)
  const qTag=queueTagHtml(a.sector,inQueue?'Fila':'')
  const prio=priorityBadge(a)
  const svc=typeof a.service==='string'&&a.service.trim()?`<span class="svc-pill">${esc(a.service.trim())}</span>`:''
  let statusBadge=''
  if(a.ownerId&&a.ownerId!==state.me.id){
    const label=a.ownerName||'outro atendente'
    statusBadge=a.canOpen||admin()
      ? `<span class="other-pill">${iconSvg('eye',11)} Com ${esc(label)}</span>`
      : `<span class="priv-pill">${iconSvg('lock',11)} Com ${esc(label)}</span>`
  }else if(a.ownerId===state.me.id){
    statusBadge='<span class="status-pill on">Com você</span>'
  }else if(a.transferPending){
    statusBadge=`<span class="pend-pill${a.pendingOwnerId===state.me.id?' mine':''}">Aguardando aceite · ${esc(a.pendingOwnerName||'Fila')}</span>`
  }
  let waitHtml=''
  if(inQueue||(a.awaitingReply&&a.waitingSince)){
    const since=a.waitingSince||a.updatedAt||Date.now()
    const diff=Math.max(0,Date.now()-since)
    const sev=diff>=30*60000?' danger':diff>=15*60000?' warn':''
    waitHtml=`<span class="wait-pill${sev}" data-wait-since="${since}">${inQueue?'Em aguardo':'Aguardando'} · ${formatWaitDuration(diff)}</span>`
  }
  const badges=qTag+statusBadge+prio+waitHtml+svc
  const isLocked=!(a.canOpen||admin())
  return `<div class="conv-row${pinned?' is-pinned':''}${fav?' is-fav':''}${unread?' is-unread':''}${isSelected?' is-selected':''}" data-conv-key="${esc(key)}">
    <button type="button" class="row conv-main active-item-row${isLocked?' is-private':''}" data-do="openActiveItem" data-id="${esc(a.id)}" ${pressed(isSelected)}>
      ${avatarHtml({id:a.canOpen||admin()?a.id:'',name:a.name,savedName:a.savedName,profileName:a.profileName,username:a.username,phone:a.phone,noPhoto:isLocked})}
      <span class="summary">${convTopLineHtml(disp.primary,a.updatedAt,pinned,fav,unread,disp.secondary,qRaw)}
      <small class="conv-meta-line">${esc(sectorLabel(a.sector))}${a.protocol?' · '+esc(a.protocol):''}</small>
      <span class="q-badges">${badges}</span></span>
    </button>
    ${convRowActionsHtml(key,pinned,fav,unread)}
  </div>`
}
function sortChatsByPrefs(items){
  return sortPinnedFirst(items,(a,b)=>{
    if(qSort==='wait'){
      const dp=priorityRank(a.priority)-priorityRank(b.priority)
      if(dp!==0)return dp
      const wa=Array.isArray(a.messages)?chatWaitingSince(a):(a.waitingSince||null)
      const wb=Array.isArray(b.messages)?chatWaitingSince(b):(b.waitingSince||null)
      if(wa!==null&&wb!==null&&wa!==wb)return wa-wb
      if(wa!==null&&wb===null)return -1
      if(wa===null&&wb!==null)return 1
    }
    return (b.updatedAt||0)-(a.updatedAt||0)
  })
}
function queue(){
  ensureWaSyncBar()
  if(!isWaReady()){
    renderOfflineGateQueue()
    return
  }
  searchMessageMap.clear()
  const qRaw=$('#query').value.trim()
  const groups={open:'Abertas',waiting:'Filas',closed:'Encerradas',all:'Todas'}
  if(!(filter in groups))filter='open'

  const matchesMeta=(item,{ignoreSector=false}={})=>
    (ignoreSector||!qSector||item.sector===qSector)&&
    (!qService||String(item.service||'').trim()===qService)&&
    (!qPriority||(item.priority||'normal')===qPriority)

  const matchesChatQuery=c=>!qRaw||contactMatchesQuery(c,qRaw)||(!waSearchStore.hasMessagesContract&&results&&results.has(c.id))
  const matchesActiveQuery=a=>!qRaw||contactMatchesQuery(a,qRaw)

  const chatById=new Map(state.chats.map(c=>[c.id,c]))
  const allActive=allActiveSource()

  // 1) Abertas: por padrão só protocolos abertos pelo usuário logado; com olhinho ligado, inclui também os de outros funcionários.
  const openItems=[]
  const openSeen=new Set()
  for(const c of state.chats){
    if(c.status!=='open'||!c.ownerId)continue
    if(!showOthers&&c.ownerId!==state.me.id)continue
    if(!matchesMeta(c)||!matchesChatQuery(c))continue
    openSeen.add(c.id)
    openItems.push({kind:'chat',item:c})
  }
  if(showOthers){
    for(const a of allActive){
      if(!a.ownerId||openSeen.has(a.id))continue
      if(!matchesMeta(a)||!matchesActiveQuery(a))continue
      const full=chatById.get(a.id)
      openSeen.add(a.id)
      openItems.push(full?{kind:'chat',item:full}:{kind:'active',item:a})
    }
  }

  // 2) Filas: SOMENTE quem está em aguardo (!ownerId).
  const waitingAllSectors=[]
  const waitingSeen=new Set()
  for(const c of state.chats){
    if(c.status!=='open'||c.ownerId)continue
    if(!showOthers&&c.pendingOwnerId&&c.pendingOwnerId!==state.me.id)continue
    if(!matchesMeta(c,{ignoreSector:true})||!matchesChatQuery(c))continue
    waitingSeen.add(c.id)
    waitingAllSectors.push({kind:'chat',item:c})
  }
  if(showOthers){
    for(const a of allActive){
      if(a.ownerId||waitingSeen.has(a.id))continue
      if(!matchesMeta(a,{ignoreSector:true})||!matchesActiveQuery(a))continue
      const full=chatById.get(a.id)
      waitingSeen.add(a.id)
      waitingAllSectors.push(full?{kind:'chat',item:full}:{kind:'active',item:a})
    }
  }
  const waitingItems=waitingAllSectors.filter(e=>!qSector||e.item.sector===qSector)

  // 3) Encerradas: protocolos finalizados.
  const closedItems=state.chats
    .filter(c=>c.status==='closed'&&matchesMeta(c)&&matchesChatQuery(c))
    .map(c=>({kind:'chat',item:c}))

  // 4) Todas: todas as conversas do WhatsApp (+ conversas do sistema); com olhinho ligado inclui também atendimentos com outros funcionários.
  const activeByPhone=new Map(allActive.map(a=>[a.phone,a]))
  const allMap=new Map()
  for(const wc of filteredWaContacts(qRaw)){
    if(!wc?.phone)continue
    const act=activeByPhone.get(wc.phone)
    if(!showOthers&&act&&isActiveItemWithOther(act))continue
    allMap.set(wc.phone,wc)
  }
  for(const c of state.chats){
    if(!c?.phone||!matchesChatQuery(c))continue
    if(!showOthers&&c.status==='open'&&isActiveItemWithOther(c))continue
    if(!allMap.has(c.phone)){
      const lastMsg=(c.messages||[]).at(-1)
      allMap.set(c.phone,{
        phone:c.phone,name:c.name,
        ...('savedName' in c||'profileName' in c||'username' in c?{savedName:c.savedName??null,profileName:c.profileName??null,username:c.username??null}:{}),
        chatId:c.id,lastAt:c.updatedAt||c.createdAt||0,
        preview:lastMsg?.deletedAt?'Mensagem apagada':(lastMsg?.direction==='note'?'':lastMsg?.text||lastMsg?.media?.name||'')
      })
    }
  }
  if(showOthers){
    for(const a of allActive){
      if(!a?.phone||!matchesActiveQuery(a))continue
      if(!allMap.has(a.phone)){
        allMap.set(a.phone,{
          phone:a.phone,name:a.name,
          ...('savedName' in a||'profileName' in a||'username' in a?{savedName:a.savedName??null,profileName:a.profileName??null,username:a.username??null}:{}),
          chatId:a.id,lastAt:a.updatedAt||0,preview:''
        })
      }
    }
  }
  const allWaContacts=[...allMap.values()]

  const countFor=id=>{
    if(id==='open')return openItems.length
    if(id==='waiting')return waitingItems.length
    if(id==='closed')return closedItems.length
    return allWaContacts.length
  }
  $('#filters').innerHTML=Object.entries(groups).map(([id,label])=>{
    const cnt=countFor(id)
    const badge=id==='all'&&cnt===0&&!waStore.loaded?'':`<span class="tab-count">${cnt}${id==='all'&&waStore.more&&!qRaw?'+':''}</span>`
    return btn('filter',`<span class="tab-label">${label}</span>${badge}`,id,'tab-btn',pressed(filter===id))
  }).join('')

  ensureOthersBanner()
  ensureQueueTags(waitingAllSectors.map(e=>e.item))

  const currentScopeSource=filter==='all'
    ? allWaContacts
    : (filter==='open'?openItems:(filter==='waiting'?waitingItems:closedItems)).map(e=>e.item)
  ensureScopedFilters(currentScopeSource)
  ensureSubfilters()
  ensureWaAllBar()

  if(filter==='all'){
    const scopedWa=sortPinnedFirst(allWaContacts.filter(matchesScopedFilter),(a,b)=>(Number(b.lastAt)||0)-(Number(a.lastAt)||0))
    const msgBlock=renderSearchMessagesBlock(qRaw)
    const searchMoreHtml=renderSearchMoreButton(qRaw)
    if(!scopedWa.length&&!msgBlock){
      $('#list').innerHTML=waStore.loading||waStore.loadingAll||(qRaw&&waSearchStore.loading)
        ? empty(qRaw?'Buscando contatos e mensagens…':'Carregando conversas do WhatsApp…')
        : (qRaw&&waSearchStore.error)
          ? empty(esc(waSearchStore.error))
          : waStore.error
            ? empty(esc(waStore.error))
            : empty(scopedFilter!=='all'?'Nenhuma conversa corresponde a este filtro.':(qRaw?'Nenhum contato ou mensagem encontrado.':`Nenhuma conversa disponível no histórico sincronizado. Se o histórico parecer parcial, ${admin()?'desconecte e pareie o aparelho novamente em Configurações':'solicite à administração para parear o aparelho novamente'}.`))
    }else{
      const contactsBlock=scopedWa.length
        ? (qRaw?`<div class="list-section-head">Contatos <span class="section-count">${scopedWa.length}</span></div>`:'')+scopedWa.map(wc=>waContactRowHtml(wc,qRaw)).join('')
        : ''
      const loadingBanner=qRaw&&waSearchStore.loading?'<div class="search-loading-note">Buscando mais resultados no WhatsApp…</div>':''
      const moreHtml=!qRaw&&waStore.more&&!waStore.loadingAll?btn('waMoreContacts',waStore.loading?'Carregando…':'Carregar mais','','wa-more-btn',waStore.loading?'disabled':''):''
      $('#list').innerHTML=contactsBlock+msgBlock+loadingBanner+searchMoreHtml+moreHtml
      observeAvatars($('#list'))
    }
    return
  }

  const activeEntries=filter==='open'?openItems:(filter==='waiting'?waitingItems:closedItems)
  const entryMap=new Map(activeEntries.map(e=>[e.item,e]))
  const shownItems=sortChatsByPrefs(activeEntries.map(e=>e.item).filter(matchesScopedFilter))
  const shownPhones=new Set(shownItems.map(x=>x.phone))
  const extraWa=qRaw&&hasArchiveContract(state)&&waSearchStore.query===qRaw
    ? waSearchStore.contacts.filter(wc=>wc?.phone&&!shownPhones.has(wc.phone)&&!isPhonePrivateToOther(wc.phone)&&(showOthers||!isPhoneWithOther(wc.phone))&&matchesScopedFilter(wc))
    : []

  const rowsHtml=shownItems.map(it=>{
    const entry=entryMap.get(it)
    if(entry?.kind==='active')return activeItemRowHtml(it,{inQueue:filter==='waiting',qRaw})
    return chatRowHtml(it,{inQueue:filter==='waiting',closed:filter==='closed',showOwner:showOthers&&filter==='open',qRaw})
  }).join('')

  const contactsBlock=rowsHtml?(qRaw?`<div class="list-section-head">Contatos</div>`:'')+rowsHtml:''
  const waExtraHtml=extraWa.length
    ? `<div class="list-section-head">Contatos do WhatsApp</div>`+extraWa.map(wc=>waContactRowHtml(wc,qRaw)).join('')
    : ''
  const msgBlock=renderSearchMessagesBlock(qRaw)
  const searchMoreHtml=renderSearchMoreButton(qRaw)
  const loadingBanner=qRaw&&waSearchStore.loading?'<div class="search-loading-note">Buscando contatos e mensagens…</div>':''
  const othersCountHint=!showOthers&&!qRaw&&filter==='open'
    ? allActive.filter(a=>a.ownerId&&a.ownerId!==state.me.id).length
    : 0
  const emptyText=scopedFilter!=='all'
    ? 'Nenhuma conversa corresponde a este filtro.'
    : qRaw
      ? 'Nenhum contato ou mensagem encontrado.'
      : filter==='open'
        ? (othersCountHint>0
          ? `Você não tem protocolos abertos no momento. Há ${othersCountHint} com outros funcionários — clique no olhinho acima para visualizar.`
          : 'Você não tem protocolos abertos no momento.')
        : filter==='waiting'
          ? (qSector?`Nenhuma conversa em aguardo na fila ${sectorLabel(qSector)}.`:'Nenhuma conversa em aguardo nas filas.')
          : 'Nenhum protocolo encerrado.'
  $('#list').innerHTML=(contactsBlock+waExtraHtml+msgBlock+loadingBanner+searchMoreHtml)||empty(emptyText)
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
const receipts={sent:'Enviada ao canal (sem confirmação de entrega)',delivered:'Entregue',read:'Lida',pending:'Pendente',failed:'Falhou',played:'Reproduzida'}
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
    box.innerHTML='<div id="admin-privacy-slot"></div><div id="handover-slot"></div><div id="thread-search-slot"></div>'
    $('#history')?.before(box)
  }
  return box
}
function renderThreadBanners(c,isWaThread=false){
  const box=ensureThreadBanners()
  const pSlot=box.querySelector('#admin-privacy-slot')
  const hSlot=box.querySelector('#handover-slot')
  const sSlot=box.querySelector('#thread-search-slot')
  if(!c&&!isWaThread){
    if(pSlot){pSlot.replaceChildren();delete pSlot.dataset.key}
    hSlot.replaceChildren();delete hSlot.dataset.key
    sSlot.replaceChildren()
    return
  }
  if(pSlot){
    const showAdminPriv=!!c&&admin()&&c.status==='open'&&(c.privateToOther===true||(Array.isArray(state?.allActive)&&!!c.ownerId&&c.ownerId!==state.me.id))
    const pHtml=showAdminPriv
      ? `<div class="admin-privacy-banner" role="status">${iconSvg('lock',14)}<span>Em atendimento por <strong>${esc(user(c.ownerId))}</strong> · Visão administrativa</span></div>`
      : ''
    if(pSlot.dataset.key!==pHtml){pSlot.innerHTML=pHtml;pSlot.dataset.key=pHtml}
  }
  const hHtml=c&&c.status==='open'&&String(c.transferNote||'').trim()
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
function renderInlineHistoryTopBar(c,entry){
  const bar=$('#history-top-bar')
  if(!bar)return
  if(!c||!hasHistoryContract(c)){bar.replaceChildren();bar.hidden=true;return}
  bar.hidden=false
  const moreBtn=entry?.nextBefore
    ? btn('inlineHistoryMore',entry.loading?'Carregando…':'Carregar mensagens anteriores',c.id,'ghost-sm',entry.loading?'disabled':'')
    : ''
  const pullBtn=btn('inlineHistoryRequest',entry?.requesting?'Solicitando…':'Puxar histórico do WhatsApp',c.id,'ghost-sm',entry?.requesting?'disabled':'')
  const relBtn=btn('inlineHistoryReload',iconSvg('refresh',14),c.id,'ghost-sm icon-btn','aria-label="Atualizar histórico do WhatsApp" title="Atualizar histórico do WhatsApp"'+(entry?.loading?' disabled':''))
  const statusHtml=entry?.error
    ? `<small class="inline-hist-err" role="alert">${esc(entry.error)}</small>`
    : entry?.status
      ? `<small class="inline-hist-status" aria-live="polite">${esc(entry.status)}</small>`
      : ''
  bar.innerHTML=`<div class="history-top-actions">${moreBtn}${pullBtn}${relBtn}</div>${statusHtml}`
}
function renderImportedBubbleHtml(m,contactLike,phone,recoveringId,q='',grouped=false){
  const from=authorOf(m,contactLike,true)
  const isContact=m.kind==='contact'||m.kind==='vcard'||(m.media&&/vcard/i.test(String(m.media.mime||'')))
  const kindTag=m.kind&&m.kind!=='text'&&!isContact?`<span class="tag-pill">${esc(kindLabels[m.kind]||m.kind)}</span> `:''
  const cls='bubble '+m.direction+' hist-wa'+(m.deletedAt?' deleted':'')+(grouped?' grouped':'')
  const rawText=m.text||(m.media?.name||'')
  const copyBtn=!m.deletedAt&&m.text?btn('copyRawText',iconSvg('copy',13),m.text,'msg-copy-btn','aria-label="Copiar texto" title="Copiar texto"'):''
  const bodyHtml=m.deletedAt
    ? '<p class="msg-deleted">Mensagem apagada</p>'
    : `${isContact?'':`<p>${kindTag}${highlightEsc(rawText,q)}</p>`}${mediaHtml(m.media,m.kind,m.text)}`
  const recoverHtml=m.recoverable&&!m.deletedAt&&phone&&m.id
    ? `<div class="media-actions">${btn('inlineRecoverMedia',recoveringId===m.id?'Recuperando…':'Tentar recuperar mídia',m.id,'ghost-sm',`data-phone="${esc(phone)}"`+(recoveringId===m.id?' disabled':''))}</div>`
    : ''
  const unsignedTag=m.unsigned&&m.direction==='out'?'<span class="unsigned-pill" title="Enviada sem assinatura">Sem assinatura</span>':''
  const rcpt=m.direction==='out'?receiptSvg(m.status):''
  return `<div class="${cls}" role="article" data-wa-msg-id="${esc(m.id||'')}" data-ext-id="${esc(m.external||'')}">
    <div class="msg-head"><strong>${esc(from)}</strong>${copyBtn?`<span class="msg-head-actions">${copyBtn}</span>`:''}</div>
    ${bodyHtml}${recoverHtml}
    <small class="msg-foot" title="${m.at?esc(date(m.at)):''}"><span>${m.at?formatTimeOnly(m.at):'—'} · WhatsApp</span>${rcpt}${unsignedTag}${messageMarkers(m)}</small>
  </div>`
}
function renderPrivateView(item){
  const log=$('#history'),foot=$('footer')
  ensureThreadOverlays()
  $('#desk').classList.add('active')
  const disp=contactDisplay(item)
  const ownerLabel=item.ownerName||'outro atendente'
  const waitTxt=item.waitingSince?formatWaitDuration(Math.max(0,Date.now()-item.waitingSince)):'—'
  $('header').innerHTML=`<div class="row header-top"><button id="back" data-do="back" aria-label="Voltar à fila">${iconSvg('back')}</button>
    ${avatarHtml({id:'',name:item.name,savedName:item.savedName,profileName:item.profileName,username:item.username,phone:item.phone,noPhoto:true})}
    <div class="summary"><strong class="head-name">${esc(disp.primary)}${disp.secondary?` <span class="head-alias">${esc(disp.secondary)}</span>`:''}</strong><small><button type="button" class="phone-copy-btn" data-do="copyPhone" data-id="${esc(item.phone||'')}" title="Copiar telefone">${esc(item.phone||'')}</button> · ${esc(sectorLabel(item.sector))}</small></div>
    <span class="priv-pill">${iconSvg('lock',12)} Privado</span></div>`
  renderThreadBanners(null)
  log.dataset.id='private:'+item.id
  log.innerHTML=`<div class="private-card" role="region" aria-label="Atendimento privado em andamento">
    <div class="private-card-icon" aria-hidden="true">${iconSvg('lock',28)}</div>
    <h2>Atendimento privado em andamento</h2>
    <p class="private-card-sub">Atendimento privado em andamento por <strong>${esc(ownerLabel)}</strong>.</p>
    <dl class="private-grid">
      <div><dt>Cliente</dt><dd>${esc(contactLabel(item)||'—')}</dd></div>
      <div><dt>Telefone</dt><dd class="mono">${esc(item.phone||'—')}</dd></div>
      <div><dt>Setor</dt><dd>${esc(sectorLabel(item.sector))}</dd></div>
      <div><dt>Responsável</dt><dd>${esc(ownerLabel)}</dd></div>
      <div><dt>Assunto</dt><dd>${esc(item.service||'Não informado')}</dd></div>
      <div><dt>Protocolo</dt><dd class="mono">${esc(item.protocol||'—')}</dd></div>
      <div><dt>Tempo de espera</dt><dd>${esc(waitTxt)}</dd></div>
    </dl>
    <small>As mensagens desta conversa permanecem protegidas enquanto o atendimento estiver sob responsabilidade de outro integrante da equipe.</small>
  </div>`
  foot.innerHTML=`<small>Atendimento privado em andamento por ${esc(ownerLabel)}.</small>`
  updateScrollBottomBtn()
}
function renderWaContactThread(opts={}){
  if(!isWaReady()){renderOfflineGateThread();return}
  const wv=waContactView
  const log=$('#history'),foot=$('footer')
  ensureThreadOverlays()
  $('#desk').classList.add('active')
  const key=convKeyOf(wv)
  const pinned=isPinned(wv),fav=isFavorited(wv),unread=isUnread(wv)
  const mediaCnt=countGalleryItems(null,wv)
  const pinBtn=btn('togglePin',iconSvg('pin',16),key,'icon-btn head-ico-btn'+(pinned?' is-on':''),`${pressed(pinned)} aria-label="${pinned?'Desafixar conversa':'Fixar conversa'}" title="${pinned?'Desafixar':'Fixar'}"`)
  const favBtn=btn('toggleFavorite',iconSvg(fav?'starFilled':'star',16),key,'icon-btn head-ico-btn'+(fav?' is-on':''),`${pressed(fav)} aria-label="${fav?'Remover dos favoritos':'Favoritar conversa'}" title="${fav?'Desfavoritar':'Favoritar'}"`)
  const galleryBtn=btn('openGallery',`${iconSvg('images',16)}${mediaCnt>0?`<span class="btn-badge">${mediaCnt>99?'99+':mediaCnt}</span>`:''}`,'','icon-btn head-ico-btn','aria-label="Galeria de mídias, documentos e links" title="Mídias, documentos e links (Alt+G)"')
  const searchBtn=btn('toggleThreadSearch',iconSvg('search'),'','icon-btn','aria-label="Buscar nesta conversa" title="Buscar nesta conversa (Alt+F)" '+pressed(threadSearchOpen))
  const pullBtn=btn('waThreadRequest',wv.requesting?'Solicitando…':'Solicitar histórico',wv.phone,'ghost-sm',wv.requesting?'disabled':'')
  const openBtn=btn('openWhatsappQueue','Abrir na fila de atendimento',wv.phone,'primary ghost-sm',`data-name="${esc(wv.name||wv.phone)}"`)
  const waMoreItems=[
    `<button type="button" data-do="headerMenuCmd" data-cmd="openGallery" data-id="" role="menuitem">Mídias, documentos e links${mediaCnt>0?` (${mediaCnt})`:''}</button>`,
    `<button type="button" data-do="headerMenuCmd" data-cmd="togglePin" data-id="${esc(key)}" role="menuitem">${pinned?'Desafixar conversa':'Fixar conversa'}</button>`,
    `<button type="button" data-do="headerMenuCmd" data-cmd="toggleFavorite" data-id="${esc(key)}" role="menuitem">${fav?'Remover dos favoritos':'Favoritar conversa'}</button>`,
    `<button type="button" data-do="headerMenuCmd" data-cmd="toggleUnread" data-id="${esc(key)}" role="menuitem">${unread?'Marcar como lida':'Marcar como não lida'}</button>`
  ].join('')
  const disp=contactDisplay(wv)
  const waMoreMenu=`<details class="header-more"><summary class="icon-btn" aria-label="Mais ações da conversa" title="Mais ações">${iconSvg('moreVert',18)}</summary><div class="header-more-list" role="menu">${waMoreItems}</div></details>`
  $('header').innerHTML=`<div class="row header-top"><button id="back" data-do="back" aria-label="Voltar à fila">${iconSvg('back')}</button>
    ${avatarHtml({id:'',name:wv.name,savedName:wv.savedName,profileName:wv.profileName,username:wv.username,phone:wv.phone})}
    <div class="summary"><strong class="head-name">${esc(disp.primary)}${disp.secondary?` <span class="head-alias">${esc(disp.secondary)}</span>`:''}</strong><small><button type="button" class="phone-copy-btn" data-do="copyPhone" data-id="${esc(wv.phone)}" title="Copiar telefone">${esc(wv.phone)}</button> · Conversa do WhatsApp</small></div>
    <div class="header-quick-tools">${pinBtn}${favBtn}${galleryBtn}${searchBtn}${waMoreMenu}</div></div>
    <div class="wrap header-actions">${openBtn}${pullBtn}${btn('waThreadReload',iconSvg('refresh',14),wv.phone,'ghost-sm icon-btn','aria-label="Recarregar mensagens" title="Recarregar mensagens"'+(wv.loading?' disabled':''))}</div>`
  observeAvatars($('header'))
  renderThreadBanners(null,true)
  const prevHeight=log.scrollHeight,prevTop=log.scrollTop
  const changed=log.dataset.id!=='wa:'+wv.phone
  const bottom=changed||log.scrollHeight-log.clientHeight-log.scrollTop<65
  log.dataset.id='wa:'+wv.phone
  const activeSearch=threadSearchOpen?threadSearchQuery.trim():''
  const msgs=[...wv.messages].sort((a,b)=>(Number(a.at)||0)-(Number(b.at)||0))
  const parts=[]
  if(wv.nextBefore||wv.status||wv.error){
    parts.push(`<div class="history-top-bar"><div class="history-top-actions">${wv.nextBefore?btn('waThreadMore',wv.loading?'Carregando…':'Carregar mensagens anteriores',wv.phone,'ghost-sm',wv.loading?'disabled':''):''}</div>${wv.error?`<small class="inline-hist-err" role="alert">${esc(wv.error)}</small>`:wv.status?`<small class="inline-hist-status">${esc(wv.status)}</small>`:''}</div>`)
  }
  if(msgs.length){
    let prevDay='',prevDir='',prevAuthor='',prevAt=0
    for(const m of msgs){
      const dKey=dayKeyOf(m.at)
      if(dKey&&dKey!==prevDay){
        parts.push(`<div class="date-divider" role="separator"><span>${esc(formatDayLabel(m.at))}</span></div>`)
        prevDay=dKey
      }
      const author=authorOf(m,wv,true)
      const grouped=dKey===prevDay&&m.direction===prevDir&&author===prevAuthor&&Math.abs((Number(m.at)||0)-prevAt)<=180000&&!m.deletedAt
      parts.push(renderImportedBubbleHtml(m,wv,wv.phone,wv.recoveringId,activeSearch,grouped))
      prevDir=m.direction;prevAuthor=author;prevAt=Number(m.at)||0
    }
  }else if(wv.loading){
    parts.push(empty('Carregando mensagens do WhatsApp…'))
  }else{
    parts.push(empty('Nenhuma mensagem sincronizada para este contato ainda. Clique em "Solicitar histórico" ou "Abrir na fila de atendimento".'))
  }
  log.innerHTML=parts.join('')
  if(threadSearchOpen)updateThreadSearchMatches(false)
  if(opts.preserveScroll)log.scrollTop=Math.max(0,prevTop+(log.scrollHeight-prevHeight))
  else if(bottom&&!activeSearch&&!opts.skipAutoBottom)log.scrollTop=log.scrollHeight
  updateScrollBottomBtn()

  if(!isWaReady()){
    foot.innerHTML='<small>WhatsApp desconectado. Conecte o aparelho em Configurações para enviar mensagens.</small>'
  }else if(!admin()){
    foot.innerHTML=`<div class="row"><small>Abra este contato na fila para assumir e responder pelo atendimento.</small>${openBtn}</div>`
  }else if(changed||!$('#wa-compose')){
    const sig=signatureOf(state.me)
    foot.innerHTML=`<form id="wa-compose" data-form="waSend" data-id="${esc(wv.phone)}">
      <div id="compose-attach"></div>
      <div id="compose-emoji">${emojiPopoverHtml('wa')}</div>
      <input type="file" id="compose-file" hidden>
      <textarea aria-label="Mensagem direta pelo WhatsApp" required maxlength="8192" rows="1" name="text" placeholder="Escreva para enviar direto pelo WhatsApp…"></textarea>
      ${ghostStripHtml(sig,' · iniciará o atendimento')}
      <div class="row">${btn('toggleEmoji',iconSvg('smile'),'wa','icon-btn','aria-label="Inserir emoji" title="Emojis rápidos"')}${btn('pickFile',iconSvg('paperclip'),'main','icon-btn','aria-label="Anexar arquivo" title="Anexar arquivo (até 10 MiB)"')}<button class="primary">Enviar</button></div>
    </form>`
    const ta=$('#wa-compose textarea')
    ta.oninput=()=>autoGrowTextarea(ta)
    ta.onkeydown=e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!busy)$('#wa-compose').requestSubmit()}
    }
    const fInput=$('#compose-file')
    if(fInput)fInput.onchange=()=>{
      const file=fInput.files?.[0];fInput.value=''
      if(!file)return
      if(file.size>10485760){notice('Arquivo acima do limite de 10 MiB.');return}
      pendingFile=file;renderComposerBars()
    }
    renderComposerBars()
  }else{
    const rowEl=$('#wa-compose .compose-sign-row')
    if(rowEl)rowEl.outerHTML=ghostStripHtml(signatureOf(state.me),' · iniciará o atendimento')
    const emEl=$('#compose-emoji')
    if(emEl)emEl.innerHTML=emojiPopoverHtml('wa')
    renderComposerBars()
  }
}
function thread(opts={}){
  ensureThreadOverlays()
  if(!isWaReady()){
    renderOfflineGateThread()
    return
  }
  const c=chat(),log=$('#history'),foot=$('footer')
  if(!c&&privateChatView){renderPrivateView(privateChatView);return}
  if(!c&&waContactView){renderWaContactThread(opts);return}
  $('#desk').classList.toggle('active',!!c)
  if(!c){
    $('header').replaceChildren()
    renderThreadBanners(null)
    foot.replaceChildren()
    log.innerHTML=empty('Selecione uma conversa para começar. Use Alt+↑/↓ para navegar pela lista.')
    delete log.dataset.id
    updateScrollBottomBtn()
    return
  }
  const changed=log.dataset.id!==c.id
  const writable=editable(c)
  const key=convKeyOf(c)
  const pinned=isPinned(c),fav=isFavorited(c),unread=isUnread(c)
  const mediaCnt=countGalleryItems(c)
  const svc=typeof c.service==='string'&&c.service.trim()?`<span class="svc-pill">${esc(c.service.trim())}</span>`:''
  const pend=pendingBadge(c)
  const proto=typeof c.protocol==='string'&&c.protocol.trim()?`<button type="button" class="proto-chip" data-do="copyProtocol" data-id="${esc(c.id)}" title="Copiar protocolo de atendimento" aria-label="Copiar protocolo de atendimento ${esc(c.protocol.trim())}"><span>Protocolo de atendimento: ${esc(c.protocol.trim())}</span>${iconSvg('copy')}</button>`:''
  const pinBtn=btn('togglePin',iconSvg('pin',16),key,'icon-btn head-ico-btn'+(pinned?' is-on':''),`${pressed(pinned)} aria-label="${pinned?'Desafixar conversa':'Fixar conversa'}" title="${pinned?'Desafixar':'Fixar'}"`)
  const favBtn=btn('toggleFavorite',iconSvg(fav?'starFilled':'star',16),key,'icon-btn head-ico-btn'+(fav?' is-on':''),`${pressed(fav)} aria-label="${fav?'Remover dos favoritos':'Favoritar conversa'}" title="${fav?'Desfavoritar':'Favoritar'}"`)
  const galleryBtn=btn('openGallery',`${iconSvg('images',16)}${mediaCnt>0?`<span class="btn-badge">${mediaCnt>99?'99+':mediaCnt}</span>`:''}`,'','icon-btn head-ico-btn','aria-label="Galeria de mídias, documentos e links" title="Mídias, documentos e links (Alt+G)"')
  const searchBtn=btn('toggleThreadSearch',iconSvg('search'),'','icon-btn','aria-label="Buscar nesta conversa" title="Buscar nesta conversa (Alt+F)" '+pressed(threadSearchOpen))
  const histBtn=hasHistoryContract(c)?btn('history','Histórico',c.id)+btn('archive',iconSvg('eye'),c.id,'icon-btn','aria-label="Acervo do WhatsApp" title="Acervo do WhatsApp"'):''
  const claimLabel=c.transferPending?(c.pendingOwnerId===state.me.id?'Aceitar transferência':'Assumir da fila'):'Assumir'
  const prio=['normal','legal','urgent'].includes(c.priority)?c.priority:'normal'
  const canChangePrio=c.status==='open'&&(admin()||!c.ownerId||c.ownerId===state.me.id)
  const prioHtml=canChangePrio
    ? btn('priority',prio==='normal'?'Prioridade: Normal':PRIORITY_LABELS[prio],c.id,'prio-btn prio-'+prio,'title="Alterar prioridade"')
    : priorityBadge(c)
  const declineBtn=canDeclineTransfer(c)?btn('declineTransfer','Recusar',c.id):''
  const releaseBtn=writable&&c.ownerId?btn('release','Devolver à fila',c.id):''
  const moreItems=[
    `<button type="button" data-do="headerMenuCmd" data-cmd="openGallery" data-id="" role="menuitem">Mídias, documentos e links${mediaCnt>0?` (${mediaCnt})`:''}</button>`,
    `<button type="button" data-do="headerMenuCmd" data-cmd="togglePin" data-id="${esc(key)}" role="menuitem">${pinned?'Desafixar conversa':'Fixar conversa'}</button>`,
    `<button type="button" data-do="headerMenuCmd" data-cmd="toggleFavorite" data-id="${esc(key)}" role="menuitem">${fav?'Remover dos favoritos':'Favoritar conversa'}</button>`,
    `<button type="button" data-do="headerMenuCmd" data-cmd="toggleUnread" data-id="${esc(key)}" role="menuitem">${unread?'Marcar como lida':'Marcar como não lida'}</button>`,
    writable?`<button type="button" data-do="headerMenuCmd" data-cmd="transfer" data-id="${esc(c.id)}" role="menuitem">Transferir</button>`:'',
    releaseBtn?`<button type="button" data-do="headerMenuCmd" data-cmd="release" data-id="${esc(c.id)}" role="menuitem">Devolver à fila</button>`:'',
    writable?`<button type="button" data-do="headerMenuCmd" data-cmd="close" data-id="${esc(c.id)}" class="danger" role="menuitem">Encerrar atendimento</button>`:'',
    canChangePrio?`<button type="button" data-do="headerMenuCmd" data-cmd="priority" data-id="${esc(c.id)}" role="menuitem">Prioridade: ${esc(PRIORITY_LABELS[prio])}</button>`:'',
    hasHistoryContract(c)?`<button type="button" data-do="headerMenuCmd" data-cmd="history" data-id="${esc(c.id)}" role="menuitem">Histórico</button>`:'',
    hasHistoryContract(c)?`<button type="button" data-do="headerMenuCmd" data-cmd="archive" data-id="${esc(c.id)}" role="menuitem">Acervo do WhatsApp</button>`:'',
    `<button type="button" data-do="headerMenuCmd" data-cmd="edit" data-id="${esc(c.id)}" role="menuitem">Ficha do cliente</button>`
  ].filter(Boolean).join('')
  const disp=contactDisplay(c)
  const moreMenu=`<details class="header-more"><summary class="icon-btn" aria-label="Mais ações da conversa" title="Mais ações">${iconSvg('moreVert',18)}</summary><div class="header-more-list" role="menu">${moreItems}</div></details>`
  $('header').innerHTML=`<div class="row header-top"><button id="back" data-do="back" aria-label="Voltar à fila">${iconSvg('back')}</button>
    ${avatarHtml(c)}
    <div class="summary"><strong class="head-name">${esc(disp.primary)}${disp.secondary?` <span class="head-alias">${esc(disp.secondary)}</span>`:''}</strong><small><button type="button" class="phone-copy-btn" data-do="copyPhone" data-id="${esc(c.phone)}" title="Copiar telefone">${esc(c.phone)}</button> · ${esc(sectorLabel(c.sector))} · ${esc(user(c.ownerId))}</small>${typing(c)}</div>
    <div class="header-quick-tools">${pinBtn}${favBtn}${galleryBtn}${searchBtn}${moreMenu}</div></div><div class="wrap header-actions">
    ${c.status==='closed'?btn('reopen','Reabrir'):(canClaim(c)?btn('claim',claimLabel,'','primary'):'')+declineBtn+(writable?btn('transfer','Transferir')+releaseBtn+btn('close','Encerrar'):'')}
    ${prioHtml}${histBtn}${btn('edit','Ficha')}${pend}${proto}${svc}
    ${c.tags.map(t=>'<small>#'+esc(t)+'</small>').join('')}</div>`
  observeAvatars($('header'))
  renderThreadBanners(c)

  if(hasHistoryContract(c)&&waStore.supported){
    const existing=inlineHistoryCache.get(c.id)
    if(!existing){
      void loadInlineHistory(c.id,false,{silent:true})
    }else if(state.wa?.lastSyncAt&&existing.lastSyncAt!==state.wa.lastSyncAt&&!existing.loading){
      void loadInlineHistory(c.id,false,{silent:true})
    }
  }
  const histEntry=inlineHistoryCache.get(c.id)||null

  const prevHeight=log.scrollHeight,prevTop=log.scrollTop
  const bottom=changed || log.scrollHeight-log.clientHeight-log.scrollTop<65
  log.dataset.id=c.id
  if(changed)log.replaceChildren()
  let topBar=$('#history-top-bar')
  let mergedBlock=$('#wa-merged-block')
  let firstDateEl=$('#history-first-date')
  let stream=$('#history-stream')
  if(!stream){
    log.replaceChildren()
    topBar=document.createElement('div');topBar.id='history-top-bar';topBar.className='history-top-bar'
    mergedBlock=document.createElement('div');mergedBlock.id='wa-merged-block';mergedBlock.className='wa-merged-block'
    firstDateEl=document.createElement('div');firstDateEl.id='history-first-date';firstDateEl.className='date-divider';firstDateEl.setAttribute('role','separator')
    stream=document.createElement('div');stream.id='history-stream';stream.className='history-stream'
    log.append(topBar,mergedBlock,firstDateEl,stream)
  }
  renderInlineHistoryTopBar(c,histEntry)

  const activeSearch=threadSearchOpen?threadSearchQuery.trim():''
  const remoteList=histEntry?.messages||[]
  let lastMergedDay=''
  if(remoteList.length){
    const seenIds=new Set(c.messages.map(m=>m.id).filter(Boolean))
    const seenExt=new Set(c.messages.map(m=>m.external).filter(Boolean))
    const importedOnly=remoteList.filter(r=>(!r.id||!seenIds.has(r.id))&&(!r.external||!seenExt.has(r.external)))
      .sort((a,b)=>(Number(a.at)||0)-(Number(b.at)||0))
    const mParts=[]
    let pDay='',pDir='',pAuth='',pAt=0
    for(const r of importedOnly){
      const dKey=dayKeyOf(r.at)
      if(dKey&&dKey!==pDay){
        mParts.push(`<div class="date-divider" role="separator"><span>${esc(formatDayLabel(r.at))}</span></div>`)
        pDay=dKey
      }
      const auth=authorOf(r,c,true)
      const grouped=dKey===pDay&&r.direction===pDir&&auth===pAuth&&Math.abs((Number(r.at)||0)-pAt)<=180000&&!r.deletedAt
      mParts.push(renderImportedBubbleHtml(r,c,c.phone,histEntry?.recoveringId||null,activeSearch,grouped))
      pDir=r.direction;pAuth=auth;pAt=Number(r.at)||0
    }
    lastMergedDay=pDay
    const mKey=mParts.join('')
    if(mergedBlock.dataset.key!==mKey){
      mergedBlock.innerHTML=mKey
      mergedBlock.dataset.key=mKey
      mergedBlock.hidden=!mKey
    }
  }else if(mergedBlock.dataset.key!==''){
    mergedBlock.replaceChildren()
    mergedBlock.dataset.key=''
    mergedBlock.hidden=true
  }

  const firstChatDay=c.messages.length?dayKeyOf(c.messages[0].at):''
  if(firstChatDay&&firstChatDay!==lastMergedDay){
    const fdHtml=`<span>${esc(formatDayLabel(c.messages[0].at))}</span>`
    if(firstDateEl.dataset.key!==fdHtml){firstDateEl.innerHTML=fdHtml;firstDateEl.dataset.key=fdHtml}
    firstDateEl.hidden=false
  }else{
    firstDateEl.hidden=true
    firstDateEl.replaceChildren()
    delete firstDateEl.dataset.key
  }

  // Render chat messages inside #history-stream preserving exact child order for same-day messages
  const desiredNodes=[]
  let prevDay=firstChatDay,prevDir='',prevAuthor='',prevAt=0
  c.messages.forEach((m,i)=>{
    const dKey=dayKeyOf(m.at)
    if(i>0&&dKey&&prevDay&&dKey!==prevDay){
      desiredNodes.push({type:'divider',key:dKey,label:formatDayLabel(m.at)})
    }
    const isAuto=m.direction==='out'&&!m.userId&&(!m.authorName||String(m.authorName).trim()==='Atendimento automático')
    const from=authorOf(m,c,false)
    const grouped=i>0&&dKey===prevDay&&m.direction===prevDir&&from===prevAuthor&&Math.abs((Number(m.at)||0)-prevAt)<=180000&&!m.deletedAt
    const showMenu=c.status==='open'&&m.direction==='out'&&!m.deletedAt&&!!(m.canEdit||m.canDelete)
    const menuHtml=showMenu?`<details class="msg-menu"><summary aria-label="Ações da mensagem" title="Ações da mensagem">${iconSvg('more')}</summary><div class="msg-menu-list" role="menu">${m.text?btn('copyMsgText','Copiar texto',m.id,'','role="menuitem"'):''}${m.canEdit?btn('editMsg','Editar texto',m.id,'','role="menuitem"'):''}${m.canDelete?btn('deleteMsg','Apagar para todos',m.id,'danger','role="menuitem"'):''}</div></details>`:''
    const copyBtn=!m.deletedAt&&m.text&&m.id?btn('copyMsgText',iconSvg('copy',13),m.id,'msg-copy-btn','aria-label="Copiar texto" title="Copiar texto"'):''
    const replyBtn=writable&&m.direction!=='note'&&!m.deletedAt&&m.id?btn('replyMsg',iconSvg('reply',14),m.id,'msg-reply-btn','aria-label="Responder mensagem" title="Responder"'):''
    const quoteHtml=!m.deletedAt&&m.replyTo
      ? `<button type="button" class="quote-box" data-do="jumpMsg" data-id="${esc(m.replyTo.id||'')}"><strong>${esc(m.replyTo.authorName||'Mensagem')}</strong><span>${esc(m.replyTo.text||'Anexo')}</span></button>`
      : ''
    const isContact=m.kind==='contact'||m.kind==='vcard'||(m.media&&/vcard/i.test(String(m.media.mime||'')))
    const textHtml=m.text?`<p>${activeSearch?highlightEsc(m.text,activeSearch):esc(m.text)}</p>`:''
    const bodyHtml=m.deletedAt
      ? '<p class="msg-deleted">Mensagem apagada</p>'
      : `${quoteHtml}${isContact?'':textHtml}${mediaHtml(m.media,m.kind,m.text)}`
    const headActions=copyBtn||replyBtn||menuHtml?`<span class="msg-head-actions">${copyBtn}${replyBtn}${menuHtml}</span>`:''
    const rcpt=m.direction==='out'?receiptSvg(m.status):''
    const resendHtml=writable&&m.direction==='out'&&m.status==='failed'&&m.text&&!m.deletedAt&&m.id
      ? btn('resendMsg','Reenviar',m.id,'resend-btn')
      : ''
    const unsignedTag=m.unsigned&&m.direction==='out'?'<span class="unsigned-pill" title="Enviada sem assinatura (modo fantasma)">Sem assinatura</span>':''
    const html=`<div class="msg-head"><strong>${m.direction==='note'?'Nota interna · ':''}${esc(from)}</strong>${headActions}</div>${bodyHtml}<small class="msg-foot" title="${esc(date(m.at))}"><span>${formatTimeOnly(m.at)}</span>${rcpt}${unsignedTag}${messageMarkers(m)}${resendHtml}</small>`
    const menuUp=i>=Math.max(1,c.messages.length-2)?' menu-up':''
    const cls='bubble '+m.direction+(isAuto?' auto':'')+(m.deletedAt?' deleted':'')+(grouped?' grouped':'')+menuUp
    desiredNodes.push({type:'msg',id:m.id||'',external:m.external||'',cls,html})
    prevDay=dKey||prevDay;prevDir=m.direction;prevAuthor=from;prevAt=Number(m.at)||0
  })

  desiredNodes.forEach((item,idx)=>{
    let node=stream.children[idx]
    const wantTag=item.type==='divider'?'DIV':'ARTICLE'
    if(!node||node.tagName!==wantTag){
      const fresh=document.createElement(wantTag.toLowerCase())
      if(node)stream.replaceChild(fresh,node)
      else stream.appendChild(fresh)
      node=fresh
    }
    if(item.type==='divider'){
      const dHtml=`<span>${esc(item.label)}</span>`
      if(node.contentKey!==dHtml||node.className!=='date-divider'){
        node.className='date-divider'
        node.setAttribute('role','separator')
        delete node.dataset.msgId
        delete node.dataset.extId
        node.innerHTML=dHtml
        node.contentKey=dHtml
      }
    }else{
      node.dataset.msgId=item.id
      node.dataset.extId=item.external
      const keepFlash=node.classList.contains('quote-flash')?' quote-flash':''
      const targetCls=item.cls+keepFlash
      if(node.contentKey!==item.html||node.className!==targetCls){
        node.className=targetCls
        if(node.contentKey!==item.html){
          node.innerHTML=item.html
          node.contentKey=item.html
        }
      }
    }
  })
  while(stream.children.length>desiredNodes.length)stream.lastChild.remove()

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
      : ghostStripHtml(sig)
    foot.innerHTML=`<form id="compose" data-form="compose" data-mode="${mode}" class="${note?'private':''}">
      <div id="compose-reply"></div>
      <div id="compose-attach"></div>
      <div id="slash-menu" class="slash-menu" hidden></div>
      <div id="compose-emoji">${note?'':emojiPopoverHtml('main')}</div>
      <input type="file" id="compose-file" hidden>
      <textarea aria-label="${note?'Nota interna':'Mensagem'}" required maxlength="8192" rows="1" name="text" placeholder="${note?'Visível apenas à equipe':'Escreva ao cliente, digite / para modelos ou cole uma imagem (Ctrl+V)…'}"></textarea>
      ${signHint}
      <div class="row">${btn('mode',note?'Voltar à mensagem':'Nota interna')}${note?'':btn('toggleEmoji',iconSvg('smile'),'main','icon-btn','aria-label="Inserir emoji" title="Emojis rápidos"')+btn('toggleSlash','/','','icon-btn slash-trigger','aria-label="Modelos rápidos (/)" title="Modelos rápidos (/)"')+btn('pickFile',iconSvg('paperclip'),'main','icon-btn','aria-label="Anexar arquivo" title="Anexar arquivo (até 10 MiB)"')+btn('recStart',iconSvg('mic'),'main','icon-btn','aria-label="Gravar áudio" title="Gravar áudio"')}<button class="primary">${note?'Salvar nota':'Enviar'}</button></div></form>`
    const ta=$('#compose textarea')
    const savedDraft=drafts.get(c.id+':'+mode)||''
    if(savedDraft){ta.value=savedDraft;autoGrowTextarea(ta)}
    ta.oninput=()=>{
      drafts.set(c.id+':'+mode,ta.value)
      autoGrowTextarea(ta)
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
    if(mode==='note'){
      const signEl=$('#compose .compose-sign')
      const nextSign=`Nota interna por <strong>${esc(identityOf(state.me.name,state.me.jobTitle))}</strong> · visível apenas à equipe`
      if(signEl&&signEl.innerHTML!==nextSign)signEl.innerHTML=nextSign
    }else{
      const rowEl=$('#compose .compose-sign-row')
      const nextRow=ghostStripHtml(sig)
      if(rowEl&&rowEl.outerHTML!==nextRow)rowEl.outerHTML=nextRow
      const emEl=$('#compose-emoji')
      if(emEl)emEl.innerHTML=emojiPopoverHtml('main')
    }
    renderComposerBars()
    if(slashOpen)renderSlashMenu()
  }
  if(opts.preserveScroll)log.scrollTop=Math.max(0,prevTop+(log.scrollHeight-prevHeight))
  else if(bottom&&!activeSearch&&!opts.skipAutoBottom)log.scrollTop=log.scrollHeight
  updateScrollBottomBtn()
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
function syncSigField(form,previewId){
  const out=$(previewId)
  if(!form||!out)return
  const name=form.elements.name?.value||''
  const jobTitle=form.elements.jobTitle?.value||''
  const sigInput=form.elements.signature
  const auto=identityOf(name,jobTitle)
  if(sigInput&&sigInput.dataset.custom!=='1')sigInput.value=auto
  const customVal=sigInput&&sigInput.dataset.custom==='1'?sigInput.value.trim():''
  const sig=signatureOf({name,jobTitle,signature:customVal})
  out.textContent=sig||'(Informe o nome completo)'
}
function updateUserSigPreview(){syncSigField($('dialog form[data-form="user"]'),'#user-sig-preview')}
function updateProfileSigPreview(){syncSigField($('#profile-form'),'#profile-sig-preview')}
function ficha(c){
  const proto=typeof c.protocol==='string'&&c.protocol.trim()?`<div class="meta-row"><small>Protocolo de atendimento</small><div class="row"><strong class="mono">${esc(c.protocol.trim())}</strong>${btn('copyProtocol','Copiar',c.id,'ghost-sm')}</div></div>`:''
  const svc=typeof c.service==='string'&&c.service.trim()?`<div class="meta-row"><small>Serviço selecionado</small><span class="svc-pill">${esc(c.service.trim())}</span></div>`:''
  const detailsHtml=hasHistoryContract(c)
    ? `<label>Assunto / Serviço<input type="text" name="service" maxlength="100" list="notare-services-list" value="${esc(c.service||'')}" placeholder="Ex.: Procuração, Escritura…"></label>${servicesDatalistHtml()}${select('Prioridade','priority',PRIORITY_LABELS,c.priority||'normal')}`
    : ''
  modal('edit','Ficha do cliente',`<div class="row">${avatarHtml(c,'avatar-lg')}<div class="summary"><strong>${esc(contactLabel(c))}</strong><small>${esc(c.phone)}</small></div></div>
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
      status:typeof r.status==='string'?r.status:'',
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
  const ranges=findAccentInsensitiveRanges(raw,term)
  if(!ranges.length)return esc(raw)
  let out='',cursor=0
  for(const [start,end] of ranges){
    if(start>cursor)out+=esc(raw.slice(cursor,start))
    out+=`<mark class="hl">${esc(raw.slice(start,end))}</mark>`
    cursor=end
  }
  if(cursor<raw.length)out+=esc(raw.slice(cursor))
  return out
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
  const rcpt=m.direction==='out'?receiptSvg(m.status):''
  return `<article class="${cls}"><strong>${m.direction==='note'?'Nota interna · ':''}${esc(from)}</strong>${bodyHtml}${recoverHtml}<small class="msg-foot" title="${m.at?esc(date(m.at)):''}"><span>${m.at?date(m.at):'—'}${originTag}</span>${rcpt}${messageMarkers(m)}</small></article>`
}
function openHistoryDialog(c){
  if(!isWaReady()){notice('Conecte o WhatsApp para consultar o histórico.');return}
  if(!c||!hasHistoryContract(c))return
  if(!dialog.open)returnFocus=document.activeElement
  closeArchive()
  closeNotareGallery()
  const tok=++historyToken
  historyModal={chatId:c.id,token:tok,batchToken:0,remote:[],nextBefore:null,loading:true,requesting:false,loaded:false,error:'',status:'',recoveringId:null,lastHtml:''}
  dialog.classList.remove('archive-dialog')
  dialog.classList.add('wide')
  dialog.setAttribute('aria-describedby','history-disclaimer')
  dialog.innerHTML=`<section class="history-panel" aria-labelledby="title">
    <div class="row"><h2 id="title">Histórico · ${esc(contactLabel(c))}</h2>${btn('archive',`${iconSvg('eye')} Acervo`,c.id,'ghost-sm')}${btn('cancel','Fechar')}</div>
    <p id="history-disclaimer" class="callout warn">Exibe apenas o histórico real sincronizado pelo WhatsApp na sessão ativa para este contato, sem preenchimento local. Mensagens antigas ou apagadas podem não estar disponíveis.</p>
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
  if(!historyModal||!isWaReady())return
  const {chatId:targetId,token:tok}=historyModal
  const bTok=++historyModal.batchToken
  const epoch=waSessionEpoch,key=activeWaKey,signal=waAbortController.signal
  const before=older?historyModal.nextBefore:''
  if(older && !before)return
  historyModal.loading=true
  historyModal.error=''
  renderHistoryBody('keep')
  try{
    const data=await fetchHistoryPage({chatId:targetId,before,signal})
    if(!historyModal||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||historyModal.token!==tok||historyModal.batchToken!==bTok||historyModal.chatId!==targetId||!state)return
    historyModal.remote=older?[...historyModal.remote,...data.messages]:data.messages
    historyModal.nextBefore=data.nextBefore
    historyModal.loaded=true
    historyModal.loading=false
    renderHistoryBody(older?'preserve-top':'bottom')
  }catch(e){
    if(isAbortError(e)||waSessionEpoch!==epoch||!historyModal||historyModal.token!==tok||historyModal.batchToken!==bTok)return
    historyModal.loading=false
    historyModal.error=e.message||'Não foi possível carregar o histórico'
    renderHistoryBody('keep')
  }
}
function renderHistoryBody(scrollMode='keep'){
  if(!historyModal||!state||!isWaReady()||!dialog.open)return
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
  const merged=mergeHistory([],historyModal.remote,{excludeNotes:true})
  const moreHtml=historyModal.nextBefore
    ? `<div class="row">${btn('historyMore',historyModal.loading?'Carregando…':'Carregar anteriores',c.id,'',historyModal.loading?'disabled':'')}</div>`
    : (historyModal.loaded&&!historyModal.error?'<small>Fim das mensagens disponíveis nesta sessão. Se o histórico parecer parcial, pareie o aparelho novamente.</small>':'')
  const itemsHtml=merged.map(m=>renderHistoryMessage(m,c,c.phone,historyModal.recoveringId)).join('')
    ||(historyModal.loading?'<small>Carregando mensagens…</small>':historyModal.error?'<small>Não foi possível obter mensagens do WhatsApp no momento.</small>':'<small>Nenhuma mensagem sincronizada disponível no WhatsApp para este contato.</small>')
  const nextHtml=`<div class="stack">
    <div><h3>Protocolos de atendimento</h3>${protoHtml}</div>
    <div class="stack"><h3>Histórico real sincronizado do WhatsApp</h3>${moreHtml}<div class="history-log" role="log" aria-label="Histórico real do WhatsApp">${itemsHtml}</div></div>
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
  if(!isWaReady()){notice('Conecte o WhatsApp para abrir o acervo.');return}
  if(!dialog.open)returnFocus=document.activeElement
  closeHistory()
  closeArchive()
  closeNotareGallery()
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
  if(!archiveModal||!isWaReady())return
  const tok=archiveModal.token
  const cTok=++archiveContactToken
  const epoch=waSessionEpoch,key=activeWaKey,signal=waAbortController.signal
  const q=archiveModal.contactQuery.trim()
  const offset=more?archiveModal.contacts.length:0
  archiveModal.loadingContacts=true
  archiveModal.contactsError=''
  renderArchiveContacts()
  try{
    const data=await fetchArchiveContacts(q,offset,signal)
    if(!archiveModal||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||archiveModal.token!==tok||cTok!==archiveContactToken||!state)return
    if(more){
      const seen=new Set(archiveModal.contacts.map(x=>x.phone))
      archiveModal.contacts=[...archiveModal.contacts,...data.contacts.filter(x=>!seen.has(x.phone))]
    }else archiveModal.contacts=data.contacts
    archiveModal.more=data.more
    archiveModal.contactsLoaded=true
    archiveModal.loadingContacts=false
    renderArchiveContacts()
  }catch(e){
    if(isAbortError(e)||waSessionEpoch!==epoch||!archiveModal||archiveModal.token!==tok||cTok!==archiveContactToken)return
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
    const disp=contactDisplay(c)
    const badge=linked||c.chatId?'<span class="status-pill on">No sistema</span>':'<span class="tag-pill">Somente WhatsApp</span>'
    return `<button type="button" class="archive-contact" data-do="archiveSelect" data-id="${esc(c.phone)}" ${pressed(c.phone===selPhone)}>
      ${avatarHtml({id:linked?.id||'',name:c.name,savedName:c.savedName,profileName:c.profileName,username:c.username,phone:c.phone})}
      <span class="summary"><strong>${esc(disp.primary)}${disp.secondary?` <span class="conv-alias">${esc(disp.secondary)}</span>`:''}</strong>
      <span class="contact-meta"><small class="mono">${esc(c.phone)}${c.lastAt?' · '+date(c.lastAt):''}</small>${badge}</span>
      <small>${esc(c.preview||'')}</small></span>
    </button>`
  }).join('')+(archiveModal.more?btn('archiveMoreContacts',archiveModal.loadingContacts?'Carregando…':'Carregar mais contatos','','',archiveModal.loadingContacts?'disabled':''):'')
  observeAvatars(list)
}
async function loadArchiveMessages(older,scrollMode=older?'preserve-top':'bottom'){
  if(!archiveModal?.selected||!isWaReady())return
  const tok=archiveModal.token
  const mTok=++archiveMsgToken
  const epoch=waSessionEpoch,key=activeWaKey,signal=waAbortController.signal
  archiveModal.msgToken=mTok
  const phone=archiveModal.selected.phone
  const q=archiveModal.msgQuery.trim()
  const before=older?archiveModal.nextBefore:''
  if(older && !before)return
  archiveModal.loadingMsgs=true
  archiveModal.msgsError=''
  renderArchiveDetail('keep')
  try{
    const data=await fetchHistoryPage({phone,before,q,signal})
    if(!archiveModal||waSessionEpoch!==epoch||activeWaKey!==key||!isWaReady()||archiveModal.token!==tok||archiveModal.msgToken!==mTok||archiveModal.selected?.phone!==phone||!state)return
    const clean=data.messages.filter(m=>m.direction!=='note')
    archiveModal.remote=older?[...archiveModal.remote,...clean]:clean
    archiveModal.nextBefore=data.nextBefore
    archiveModal.msgsLoaded=true
    archiveModal.loadingMsgs=false
    renderArchiveDetail(scrollMode)
  }catch(e){
    if(isAbortError(e)||waSessionEpoch!==epoch||!archiveModal||archiveModal.token!==tok||archiveModal.msgToken!==mTok)return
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
  if(!isWaReady())blockMsg='WhatsApp desconectado. Conecte o aparelho em Configurações para enviar mensagens.'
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
  const suffix=linkedChat&&linkedChat.status==='closed'?' · reabrirá o atendimento':(!linkedChat?' · iniciará o atendimento':'')
  if(foot.dataset.phone!==sel.phone||!$('#archive-compose')){
    foot.dataset.phone=sel.phone
    foot.innerHTML=`<form id="archive-compose" data-form="archiveSend" data-id="${esc(sel.phone)}">
      <div id="archive-attach"></div>
      <div id="archive-emoji">${emojiPopoverHtml('archive')}</div>
      <input type="file" id="archive-file" hidden>
      <textarea aria-label="Mensagem no acervo" required maxlength="8192" rows="1" name="text" placeholder="Escreva para enviar direto pelo WhatsApp…"></textarea>
      ${ghostStripHtml(sig,suffix)}
      <div class="row">${btn('toggleEmoji',iconSvg('smile'),'archive','icon-btn','aria-label="Inserir emoji" title="Emojis rápidos"')}${btn('pickFile',iconSvg('paperclip'),'archive','icon-btn','aria-label="Anexar arquivo no acervo" title="Anexar arquivo (até 10 MiB)"')}${btn('recStart',iconSvg('mic'),'archive','icon-btn','aria-label="Gravar áudio no acervo" title="Gravar áudio"')}<button class="primary">Enviar</button></div>
    </form>`
    const ta=$('#archive-compose textarea')
    ta.oninput=()=>autoGrowTextarea(ta)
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
  }else{
    const rowEl=$('#archive-compose .compose-sign-row')
    const nextRow=ghostStripHtml(sig,suffix)
    if(rowEl&&rowEl.outerHTML!==nextRow)rowEl.outerHTML=nextRow
    const emEl=$('#archive-emoji')
    if(emEl)emEl.innerHTML=emojiPopoverHtml('archive')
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
  const merged=mergeHistory([],archiveModal.remote,{excludeNotes:true})
  const filtered=merged.filter(m=>matchesArchiveType(m,archiveModal.typeFilter))
  const moreHtml=archiveModal.nextBefore
    ? `<div class="row">${btn('archiveMoreMsgs',archiveModal.loadingMsgs?'Carregando…':'Carregar anteriores',sel.phone,'ghost-sm',archiveModal.loadingMsgs?'disabled':'')}</div>`
    : (archiveModal.msgsLoaded&&!archiveModal.error&&!archiveModal.msgsError?'<small>Fim das mensagens disponíveis nesta sessão. Se o histórico parecer parcial, pareie o aparelho novamente.</small>':'')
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
const actions={login:'Entrada',logout:'Saída',claim:'Assumiu',transfer:'Transferiu',release:'Devolveu à fila',declineTransfer:'Recusou transferência',reassign:'Redistribuiu atendimento',transferTimeout:'Tempo limite de transferência',availability:'Alterou disponibilidade',sector:'Configurou setor',deleteSector:'Removeu setor',priority:'Alterou prioridade',service:'Alterou assunto',close:'Encerrou',reopen:'Reabriu',send:'Enviou',sendMedia:'Enviou anexo/áudio',note:'Nota interna',edit:'Editou ficha',record:'Registro',shortcut:'Atalho',deleteShortcut:'Removeu atalho',settings:'Configurações',user:'Usuário',profile:'Atualizou perfil',removeAvatar:'Removeu foto de perfil',avatar:'Atualizou foto de perfil',connect:'Conexão',disconnect:'Desconexão',start:'Novo contato',openWhatsapp:'Abriu contato do WhatsApp',away:'Resposta automática',history:'Histórico WhatsApp',flow:'Fluxo automático',welcome:'Boas-vindas',survey:'Pesquisa de avaliação',rating:'Avaliação',failed:'Falha no envio',editMessage:'Editou mensagem',deleteMessage:'Apagou mensagem',recoverMedia:'Recuperou mídia',archiveMedia:'Acessou mídia arquivada',greeting:'Saudação ao assumir',transferNotice:'Aviso de transferência'}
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
    const waMeta=isWaReady(wa)
      ? `<div class="meta-row"><small>Sessão ativa identificada</small><div class="wrap"><span class="status-pill on">Online</span><strong class="mono">${esc(wa.accountPhone)}</strong><small class="mono">Sessão ${esc(String(wa.sessionId).slice(0,8))}…</small></div></div>`
      : ''
    $('#channel').innerHTML=`<h2>WhatsApp</h2><p>${esc(wa.error||$('#connection').textContent)}</p>
      ${waMeta}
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
      const hasCustomSig=!!(me.signature&&me.signature.trim())
      const initSig=hasCustomSig?me.signature.trim():identityOf(me.name,me.jobTitle)
      page.innerHTML=`<div class="stack profile-page">${pageHead(tabs.profile,'','NOTARE · MEU PERFIL')}
        <section id="profile-photo-card" class="cfg-card stack"></section>
        <form id="profile-form" class="cfg-card stack" data-form="profile">
          <h2>Meus dados</h2>
          ${field('Nome completo','name',me.name,'text','required maxlength="120"')}
          ${field('Função no tabelionato (opcional)','jobTitle',me.jobTitle??'','text','maxlength="120" placeholder="Ex.: Escrevente, Auxiliar de Protesto"')}
          <div class="sig-field-wrap">
            <div class="row sig-field-head"><label for="profile-signature">Assinatura nas mensagens</label>${btn('resetProfileSig','Restaurar padrão','','ghost-sm')}</div>
            <input id="profile-signature" type="text" name="signature" maxlength="160" value="${esc(initSig)}" data-custom="${hasCustomSig?'1':'0'}" placeholder="Padrão automático: Nome - Função">
          </div>
          <div class="sig-preview"><small>Prévia da assinatura em negrito (aplicada pelo sistema no envio):</small><span class="sig-wa-wrap"><span class="sig-star" aria-hidden="true">*</span><strong id="profile-sig-preview"></strong><span class="sig-star" aria-hidden="true">*</span></span></div>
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
      form.elements.signature.oninput=()=>{
        form.elements.signature.dataset.custom=form.elements.signature.value.trim()?'1':'0'
        updateProfileSigPreview()
      }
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
  if(view==='audit')page.innerHTML=pageHead(tabs.audit)+(state.audit.map(a=>`<div class="entry row"><div>${esc(formatAuditAction(a.action))} · ${esc(a.userId?user(a.userId):'Sistema')}<small>${date(a.at)}</small></div>${a.chatId&&isWaReady()?btn('chat','Ver conversa',a.chatId):''}</div>`).join('')||empty('Nenhum registro de auditoria ainda.'))
}
function openQuickSearch(){
  if(!state)return
  if(!dialog.open)returnFocus=document.activeElement
  closeHistory()
  closeArchive()
  closeNotareGallery()
  quickSearchOpen=true
  dialog.classList.remove('wide','archive-dialog')
  dialog.removeAttribute('aria-describedby')
  const ready=isWaReady()
  dialog.innerHTML=`<div class="stack"><div class="row"><h2 id="title">Ir para… (Ctrl+K)</h2>${btn('cancel','Fechar')}</div>
    <input type="search" id="quick-k-input" placeholder="${ready?'Conversa, telefone, protocolo ou tela…':'Ir para tela… (WhatsApp desconectado)'}" aria-label="Busca rápida">
    ${ready?'':'<small>WhatsApp desconectado: conversas ocultas até a conexão ficar online.</small>'}
    <div id="quick-k-list" class="k-list"></div></div>`
  if(!dialog.open)dialog.showModal()
  const inp=$('#quick-k-input'), box=$('#quick-k-list')
  let kIdx=0
  const syncSelected=()=>{
    const btns=[...box.querySelectorAll('button')]
    if(!btns.length){kIdx=0;return}
    kIdx=((kIdx%btns.length)+btns.length)%btns.length
    btns.forEach((b,i)=>b.setAttribute('aria-selected',String(i===kIdx)))
    btns[kIdx]?.scrollIntoView({block:'nearest'})
  }
  const draw=()=>{
    kIdx=0
    const q=inp.value.trim().toLowerCase()
    const navItems=Object.entries(tabs).filter(([k])=>(admin()||!['audit','config'].includes(k))&&(k!=='ranking'||hasRankingContract(state)))
      .filter(([,label])=>!q||label.toLowerCase().includes(q))
      .map(([k,label])=>`<button type="button" data-do="view" data-id="${esc(k)}"><span>${esc(label)}</span><small>Tela</small></button>`)
    const chatItems=isWaReady()
      ? state.chats.filter(c=>!q||contactMatchesQuery(c,q)).slice(0,12)
        .map(c=>`<button type="button" data-do="chat" data-id="${esc(c.id)}"><span>${esc(contactLabel(c))}</span><small class="mono">${esc(c.protocol||c.phone)}</small></button>`)
      : []
    box.innerHTML=[...chatItems,...navItems].join('')||'<small>Nenhum resultado.</small>'
    syncSelected()
  }
  inp.oninput=draw
  inp.onkeydown=e=>{
    const btns=[...box.querySelectorAll('button')]
    if(e.key==='ArrowDown'){e.preventDefault();if(btns.length){kIdx++;syncSelected()}return}
    if(e.key==='ArrowUp'){e.preventDefault();if(btns.length){kIdx--;syncSelected()}return}
    if(e.key==='Enter'){e.preventDefault();(btns[kIdx]||btns[0])?.click()}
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
    case 'back':
      privateChatView=null
      waContactView=null
      return openChat(null)
    case 'filter':
      if(!isWaReady())return
      filter=id
      if((id==='closed'||id==='all')&&scopedFilter==='unanswered')scopedFilter='all'
      if(id==='all'&&!waStore.loaded&&!waStore.loadingAll&&waStore.supported)void loadWaContacts(false)
      return queue()
    case 'toggleOthers':{
      if(!isWaReady())return
      showOthers=!showOthers
      const eye=$('#btn-eye-others')
      if(eye){
        const eyeLabel=showOthers?'Ocultar atendimentos de outros funcionários':'Mostrar atendimentos de outros funcionários'
        eye.classList.toggle('is-on',showOthers)
        eye.setAttribute('aria-pressed',String(showOthers))
        eye.setAttribute('aria-label',eyeLabel)
        eye.title=eyeLabel+' (Alt+O)'
      }
      queue()
      notice(showOthers?'Mostrando também atendimentos de outros funcionários':'Exibindo apenas seus atendimentos e filas')
      return
    }
    case 'queueTag':
      if(!isWaReady())return
      qSector=!id||qSector===id?'':id
      return queue()
    case 'scopedFilter':
      if(!isWaReady())return
      scopedFilter=id==='all'||scopedFilter===id?'all':id
      return queue()
    case 'loadAllConversations':{
      if(!isWaReady()){notice('Conecte o WhatsApp para carregar todas as conversas.');return}
      filter='all'
      const qInp=$('#query')
      if(qInp&&qInp.value){
        qInp.value=''
        results=null
        resetWaSearch()
      }
      return loadAllWaContacts()
    }
    case 'waSearchMore':{
      const q=$('#query')?.value.trim()||''
      if(q)return loadWaSearch(q,true)
      return
    }
    case 'openSearchMessage':{
      const msg=searchMessageMap.get(id)
      if(msg)return openSearchMessage(msg)
      return
    }
    case 'stopLoadAllConversations':return stopLoadAllWaContacts()
    case 'toggleFavorite':return toggleFavorite(id||convKeyOf(c||waContactView))
    case 'togglePin':return togglePin(id||convKeyOf(c||waContactView))
    case 'toggleUnread':return toggleUnread(id||convKeyOf(c||waContactView))
    case 'openGallery':return openNotareGallery()
    case 'goConfigConnect':return navigate('config')
    case 'connectAndConfig':
      navigate('config')
      if(admin()&&state?.wa?.status==='offline'){
        await act({action:'connect'})
      }
      return
    case 'openActiveItem':{
      if(!isWaReady()){notice('Conecte o WhatsApp para abrir conversas.');return}
      const item=allActiveSource().find(x=>x.id===id)
      if(!item)return
      if((item.canOpen||admin())&&state.chats.some(x=>x.id===item.id))return openChat(item.id)
      closeNotareGallery()
      chatId=null
      waContactView=null
      privateChatView=item
      thread()
      return queue()
    }
    case 'openWaContact':return openWaContact(id,btnEl?.dataset.name||'')
    case 'waMoreContacts':return loadWaContacts(true)
    case 'openWhatsappQueue':{
      if(!isWaReady()){notice('Conecte o WhatsApp para abrir na fila.');return}
      const phone=id||waContactView?.phone
      if(!phone)return
      const name=btnEl?.dataset.name||waContactView?.name||''
      await act({action:'openWhatsapp',phone,name})
      notice('Conversa aberta na fila de atendimento')
      return
    }
    case 'waThreadMore':return loadWaContactMessages(true)
    case 'waThreadReload':
      if(waContactView){waContactView.status='';return loadWaContactMessages(false)}
      return
    case 'waThreadRequest':{
      if(!waContactView||waContactView.requesting)return
      const target=waContactView,tok=target.token
      target.requesting=true;target.error='';target.status='Solicitando histórico ao WhatsApp…'
      thread()
      try{
        await act({action:'history',phone:target.phone})
        if(waContactView&&waContactView.phone===target.phone&&waContactView.token===tok){
          target.requesting=false
          target.status='Solicitação enviada ao WhatsApp. Clique em atualizar após alguns instantes.'
          thread()
        }
      }catch(e){
        if(waContactView&&waContactView.phone===target.phone){
          target.requesting=false;target.status=''
          target.error=e.message||'Não foi possível solicitar o histórico ao WhatsApp'
          thread()
        }
        notice(e.message)
      }
      return
    }
    case 'inlineHistoryMore':return loadInlineHistory(id||chatId,true,{silent:false})
    case 'inlineHistoryReload':{
      const cid=id||chatId
      const entry=inlineHistoryCache.get(cid)
      if(entry)entry.status=''
      return loadInlineHistory(cid,false,{silent:false})
    }
    case 'inlineHistoryRequest':{
      const cid=id||chatId
      const target=state?.chats.find(x=>x.id===cid)
      if(!target)return
      let entry=inlineHistoryCache.get(cid)
      if(!entry){
        entry={messages:[],nextBefore:null,loading:false,loaded:false,error:'',status:'',requesting:false,recoveringId:null,lastSyncAt:null,token:0}
        inlineHistoryCache.set(cid,entry)
      }
      if(entry.requesting)return
      entry.requesting=true;entry.error='';entry.status='Solicitando histórico ao WhatsApp…'
      renderInlineHistoryTopBar(target,entry)
      try{
        await act({action:'history',chatId:cid})
        entry.requesting=false
        entry.status='Solicitação enviada ao WhatsApp. Clique no ícone de atualizar após alguns instantes.'
        if(chatId===cid)renderInlineHistoryTopBar(target,entry)
      }catch(e){
        entry.requesting=false;entry.status=''
        entry.error=e.message||'Não foi possível solicitar o histórico ao WhatsApp'
        if(chatId===cid)renderInlineHistoryTopBar(target,entry)
        notice(e.message)
      }
      return
    }
    case 'inlineRecoverMedia':{
      const phone=btnEl?.dataset.phone||''
      if(!phone||!id)return
      if(waContactView&&waContactView.phone===phone){
        if(waContactView.recoveringId)return
        waContactView.recoveringId=id;waContactView.error=''
        thread()
        try{
          await act({action:'recoverMedia',phone,messageId:id})
          if(waContactView&&waContactView.phone===phone){
            waContactView.recoveringId=null
            await loadWaContactMessages(false)
            notice('Mídia recuperada com sucesso')
          }
        }catch(e){
          if(waContactView&&waContactView.phone===phone){
            waContactView.recoveringId=null
            waContactView.error=e.message||'Não foi possível recuperar a mídia.'
            thread()
          }
          notice(e.message||'Não foi possível recuperar a mídia.')
        }
        return
      }
      if(c){
        const entry=inlineHistoryCache.get(c.id)
        if(!entry||entry.recoveringId)return
        entry.recoveringId=id;entry.error=''
        thread()
        try{
          await act({action:'recoverMedia',phone,messageId:id})
          entry.recoveringId=null
          await loadInlineHistory(c.id,false,{silent:false})
          notice('Mídia recuperada com sucesso')
        }catch(e){
          entry.recoveringId=null
          entry.error=e.message||'Não foi possível recuperar a mídia.'
          if(chatId===c.id)thread()
          notice(e.message||'Não foi possível recuperar a mídia.')
        }
      }
      return
    }
    case 'toggleGhost':
      ghostMode=!ghostMode
      if(view==='desk')thread()
      if(archiveModal&&dialog.open)renderArchiveDetail('keep')
      return
    case 'toggleEmoji':{
      const scope=id||'main'
      emojiOpenScope=emojiOpenScope===scope?'':scope
      if(scope==='archive'&&archiveModal&&dialog.open)renderArchiveDetail('keep')
      else if(view==='desk')thread()
      return
    }
    case 'pickEmoji':{
      const em=btnEl?.dataset.emoji||''
      const scope=id||'main'
      if(!em)return
      const ta=scope==='archive'?$('#archive-compose textarea'):scope==='wa'?$('#wa-compose textarea'):$('#compose textarea')
      if(ta){
        const start=ta.selectionStart??ta.value.length
        const end=ta.selectionEnd??ta.value.length
        ta.value=ta.value.slice(0,start)+em+ta.value.slice(end)
        const pos=start+em.length
        try{ta.setSelectionRange(pos,pos)}catch{}
        if(scope==='main'&&chatId)drafts.set(chatId+':'+mode,ta.value)
        autoGrowTextarea(ta)
        ta.focus()
      }
      emojiOpenScope=''
      if(scope==='archive'&&archiveModal&&dialog.open)renderArchiveDetail('keep')
      else if(view==='desk')thread()
      return
    }
    case 'scrollBottom':{
      const log=$('#history')
      if(log)log.scrollTo({top:log.scrollHeight,behavior:'smooth'})
      return
    }
    case 'closeLightbox':return closeLightbox()
    case 'copyPhone':return copyText(id,'Telefone')
    case 'copyMsgText':{
      btnEl?.closest('details')?.removeAttribute('open')
      const m=c?.messages.find(x=>x.id===id)
      if(m?.text)copyText(m.text,'Mensagem')
      return
    }
    case 'copyRawText':return copyText(id,'Mensagem')
    case 'resendMsg':{
      const m=c?.messages.find(x=>x.id===id)
      if(!c||!m||!m.text||!editable(c))return
      await act({action:'send',chatId:c.id,text:m.text,...(m.unsigned?{unsigned:true}:{})})
      notice('Mensagem reenviada')
      return
    }
    case 'headerMenuCmd':{
      btnEl?.closest('details')?.removeAttribute('open')
      const sub=btnEl?.dataset.cmd
      if(sub)return click(sub,id,btnEl)
      return
    }
    case 'resetProfileSig':{
      const form=$('#profile-form')
      if(!form)return
      form.elements.signature.dataset.custom='0'
      updateProfileSigPreview()
      return
    }
    case 'resetUserSig':{
      const form=$('dialog form[data-form="user"]')
      if(!form)return
      form.elements.signature.dataset.custom='0'
      updateUserSigPreview()
      return
    }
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
      if(!c&&!waContactView)return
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
      jumpToThreadMessage(id)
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
    case 'start':
      if(!isWaReady()){notice('Conecte o WhatsApp para iniciar um novo contato.');return}
      return modal(cmd,'Novo contato',field('Telefone com DDI e DDD','phone','','tel','required placeholder="55…"')+field('Nome','name','','text','maxlength="120"'),'','Iniciar conversa')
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
      const hasCustomSig=!!(u.signature&&u.signature.trim())
      const initSig=hasCustomSig?u.signature.trim():identityOf(u.name,u.jobTitle)
      modal(cmd,'Usuário',
        field('Nome completo','name',u.name,'text','required maxlength="120"')+
        field('Função no tabelionato (opcional)','jobTitle',u.jobTitle??'','text','maxlength="120" placeholder="Ex.: Escrevente, Auxiliar de Protesto"')+
        `<div class="sig-field-wrap"><div class="row sig-field-head"><label for="user-signature">Assinatura nas mensagens</label>${btn('resetUserSig','Restaurar padrão','','ghost-sm')}</div><input id="user-signature" type="text" name="signature" maxlength="160" value="${esc(initSig)}" data-custom="${hasCustomSig?'1':'0'}" placeholder="Padrão automático: Nome - Função"></div>`+
        '<div class="sig-preview"><small>Prévia da assinatura em negrito (aplicada pelo sistema no envio):</small><span class="sig-wa-wrap"><span class="sig-star" aria-hidden="true">*</span><strong id="user-sig-preview"></strong><span class="sig-star" aria-hidden="true">*</span></span></div>'+
        field('Login','login',u.login)+
        field(id?'Nova senha (opcional)':'Senha','password','','password','minlength="8" maxlength="256" autocomplete="new-password" '+(id?'':'required'))+
        select('Perfil de acesso','role',roleDict(),curRole)+
        `<fieldset id="user-sectors-box" class="sector-checks"${curRole==='admin'?' hidden':''}><legend>Setores autorizados (multissetor)</legend><div class="sector-checks-grid">${secChecks}</div></fieldset>`+
        check('active',u.active??true,'Ativo'),id)
      const form=$('dialog form[data-form="user"]')
      form.elements.name.oninput=updateUserSigPreview
      form.elements.jobTitle.oninput=updateUserSigPreview
      form.elements.signature.oninput=()=>{
        form.elements.signature.dataset.custom=form.elements.signature.value.trim()?'1':'0'
        updateUserSigPreview()
      }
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
  if(cmd==='disconnect'||cmd==='connect'){
    if(busy)return notice('Aguarde a operação em andamento.')
    const button=document.querySelector('#channel [data-do="'+cmd+'"]')
    if(button){
      button.disabled=true
      button.textContent=cmd==='disconnect'?'Desconectando…':'Preparando QR Code…'
    }
    try{
      await act({action:cmd})
      if(cmd==='disconnect')notice('WhatsApp desconectado. Clique em Conectar para gerar outro QR Code.')
    }finally{
      if(button?.isConnected){
        button.disabled=false
        button.textContent=cmd==='disconnect'?'Desconectar':'Conectar'
        void refresh()
      }
    }
    return
  }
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
  if(!e.target.closest('.header-more'))document.querySelectorAll('.header-more[open]').forEach(d=>d.removeAttribute('open'))
  if(slashOpen&&!e.target.closest('#compose')){slashOpen=false;renderSlashMenu()}
  if(emojiOpenScope&&!e.target.closest('.emoji-popover')&&!e.target.closest('[data-do="toggleEmoji"]')){
    const prev=emojiOpenScope
    emojiOpenScope=''
    if(prev==='archive'&&archiveModal&&dialog.open)renderArchiveDetail('keep')
    else if(view==='desk')thread()
  }
  if(e.target.id==='lightbox'){closeLightbox();return}
  const bubbleImg=e.target.closest('.bubble img')
  if(bubbleImg&&bubbleImg.src){
    openLightbox(bubbleImg.src,bubbleImg.alt||'imagem')
    return
  }
  const button=e.target.closest('button[data-do]')
  if(button)click(button.dataset.do,button.dataset.id,button).catch(e=>notice(e.message))
})
$('#history')?.addEventListener('scroll',updateScrollBottomBtn,{passive:true})
const threadEl=$('#thread')
if(threadEl){
  const canAcceptDrop=()=>{
    if(!state||!isWaReady())return false
    const c=chat()
    if(c&&editable(c)&&mode==='send')return true
    if(waContactView&&admin())return true
    return false
  }
  threadEl.addEventListener('dragenter',e=>{
    if(!canAcceptDrop()||!e.dataTransfer?.types?.includes('Files'))return
    e.preventDefault()
    dropDepth++
    ensureThreadOverlays()
    const ov=$('#drop-overlay')
    if(ov)ov.hidden=false
  })
  threadEl.addEventListener('dragover',e=>{
    if(!canAcceptDrop()||!e.dataTransfer?.types?.includes('Files'))return
    e.preventDefault()
    e.dataTransfer.dropEffect='copy'
  })
  threadEl.addEventListener('dragleave',e=>{
    if(!e.dataTransfer?.types?.includes('Files'))return
    dropDepth=Math.max(0,dropDepth-1)
    if(dropDepth===0){const ov=$('#drop-overlay');if(ov)ov.hidden=true}
  })
  threadEl.addEventListener('drop',e=>{
    dropDepth=0
    const ov=$('#drop-overlay')
    if(ov)ov.hidden=true
    if(!canAcceptDrop())return
    const file=[...(e.dataTransfer?.files||[])][0]
    if(!file)return
    e.preventDefault()
    if(file.size>10485760){notice('Arquivo acima do limite de 10 MiB.');return}
    pendingFile=file
    renderComposerBars()
    notice('Arquivo pronto para envio: '+file.name)
  })
}
function listConversationButtons(){
  return [...($('#list')?.querySelectorAll('button.conv-main')||[])]
}
function stepConversationSelection(delta){
  if(!state||!isWaReady()||view!=='desk')return
  const items=listConversationButtons()
  if(!items.length)return
  const curIdx=items.findIndex(el=>el.getAttribute('aria-pressed')==='true')
  const nextIdx=curIdx<0?(delta>0?0:items.length-1):(curIdx+delta+items.length)%items.length
  const target=items[nextIdx]
  if(!target)return
  target.scrollIntoView({block:'nearest'})
  target.click()
  const updated=listConversationButtons()[nextIdx]
  updated?.focus({preventScroll:true})
}
$('#query')?.addEventListener('keydown',e=>{
  if(!state||!isWaReady())return
  if(e.key==='ArrowDown'){
    const first=listConversationButtons()[0]
    if(first){e.preventDefault();first.focus()}
  }else if(e.key==='Escape'&&$('#query').value){
    e.preventDefault()
    $('#query').value=''
    results=null
    resetWaSearch()
    queue()
  }
})
$('#list')?.addEventListener('keydown',e=>{
  if(!state||!isWaReady())return
  const row=e.target.closest('.conv-row')
  const btnEl=e.target.closest('button.conv-main')
  if(!row||!btnEl)return
  const items=listConversationButtons()
  const idx=items.indexOf(btnEl)
  if(idx<0)return
  if(e.key==='ArrowDown'||(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key==='j')){
    e.preventDefault()
    items[Math.min(items.length-1,idx+1)]?.focus()
    return
  }
  if(e.key==='ArrowUp'||(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key==='k')){
    e.preventDefault()
    if(idx===0)$('#query')?.focus()
    else items[idx-1]?.focus()
    return
  }
  if(e.key==='Home'){e.preventDefault();items[0]?.focus();return}
  if(e.key==='End'){e.preventDefault();items.at(-1)?.focus();return}
  const key=row.dataset.convKey||''
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&key){
    const low=e.key.toLowerCase()
    if(low==='f'){e.preventDefault();toggleFavorite(key);listConversationButtons()[Math.min(idx,Math.max(0,listConversationButtons().length-1))]?.focus();return}
    if(low==='p'){e.preventDefault();togglePin(key);listConversationButtons()[Math.min(idx,Math.max(0,listConversationButtons().length-1))]?.focus();return}
    if(low==='u'){e.preventDefault();toggleUnread(key);listConversationButtons()[Math.min(idx,Math.max(0,listConversationButtons().length-1))]?.focus();return}
  }
  if(e.key==='Enter'){
    e.preventDefault()
    btnEl.click()
    requestAnimationFrame(()=>{
      const ta=$('#compose textarea')||$('#wa-compose textarea')
      if(ta&&!ta.disabled)ta.focus()
    })
  }
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if($('#lightbox')&&!$('#lightbox').hidden){e.preventDefault();closeLightbox();return}
    if(emojiOpenScope){
      const prev=emojiOpenScope
      emojiOpenScope=''
      if(prev==='archive'&&archiveModal&&dialog.open)renderArchiveDetail('keep')
      else if(view==='desk')thread()
      return
    }
    if(slashOpen){e.preventDefault();slashOpen=false;renderSlashMenu();return}
    if(threadSearchOpen&&!dialog.open){
      e.preventDefault()
      threadSearchOpen=false;threadSearchQuery='';threadMatchIdx=0
      thread()
      return
    }
    closeNotareGallery()
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&state){
    e.preventDefault()
    if(quickSearchOpen&&dialog.open)dialog.close()
    else openQuickSearch()
    return
  }
  if(!state||!isWaReady()||view!=='desk'||dialog.open||($('#lightbox')&&!$('#lightbox').hidden))return
  if(e.altKey&&!e.ctrlKey&&!e.metaKey){
    if(e.key==='ArrowDown'){e.preventDefault();stepConversationSelection(1);return}
    if(e.key==='ArrowUp'){e.preventDefault();stepConversationSelection(-1);return}
    const low=e.key.toLowerCase()
    if(low==='a'){e.preventDefault();click('loadAllConversations').catch(err=>notice(err.message));return}
    if(low==='o'){e.preventDefault();click('toggleOthers');return}
    if(low==='u'){e.preventDefault();click('scopedFilter','unread');return}
    if(low==='s'){e.preventDefault();click('scopedFilter','favorites');return}
    if(low==='p'){e.preventDefault();click('scopedFilter','pinned');return}
    if(low==='g'&&(chatId||waContactView)){e.preventDefault();openNotareGallery();return}
    if(low==='f'&&(chatId||waContactView)){e.preventDefault();click('toggleThreadSearch');return}
  }
  const tag=document.activeElement?.tagName
  const typingField=tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||document.activeElement?.isContentEditable
  if(!typingField&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key==='/'){
    e.preventDefault()
    $('#query')?.focus()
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
      await uploadMedia({chatId,file,caption,ptt:false,replyToId:replyTarget?.id||'',unsigned:ghostMode})
      pendingFile=null
      replyTarget=null
      slashOpen=false
      emojiOpenScope=''
      drafts.delete(chatId+':send')
      if(form.isConnected){form.reset();autoGrowTextarea(form.elements.text);$('#history').scrollTop=$('#history').scrollHeight;form.elements.text.focus()}
      renderComposerBars()
      renderSlashMenu()
      notice('Arquivo enviado')
    }catch(err){notice(err.message)}
    return
  }
  if(action==='waSend'){
    if(!waContactView)return
    const sel=waContactView
    if(pendingFile){
      const file=pendingFile
      const caption=String(values.text||'').trim()
      try{
        await uploadMedia({phone:sel.phone,name:sel.name||'',file,caption,ptt:false,unsigned:ghostMode})
        pendingFile=null
        emojiOpenScope=''
        if(form.isConnected){form.reset();autoGrowTextarea(form.elements.text)}
        renderComposerBars()
        await loadWaContactMessages(false)
        notice('Arquivo enviado')
      }catch(err){notice(err.message)}
      return
    }
    const text=String(values.text||'').trim()
    if(!text)return
    try{
      await act({action:'archiveSend',phone:sel.phone,name:sel.name||'',text,...(ghostMode?{unsigned:true}:{})})
      emojiOpenScope=''
      if(form.isConnected){form.reset();autoGrowTextarea(form.elements.text)}
      const linked=state?.chats.find(c=>c.phone===sel.phone)
      if(linked)openChat(linked.id)
      else await loadWaContactMessages(false)
      notice('Mensagem enviada')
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
        await uploadMedia({phone:sel.phone,name:sel.name||'',file,caption,ptt:false,unsigned:ghostMode})
        archivePendingFile=null
        emojiOpenScope=''
        if(form.isConnected){form.reset();autoGrowTextarea(form.elements.text)}
        renderComposerBars()
        renderArchiveDetail('bottom')
        notice('Arquivo enviado')
      }catch(err){notice(err.message)}
      return
    }
    const text=String(values.text||'').trim()
    if(!text)return
    try{
      await act({action:'archiveSend',phone:sel.phone,name:sel.name||'',text,...(ghostMode?{unsigned:true}:{})})
      emojiOpenScope=''
      if(form.isConnected){form.reset();autoGrowTextarea(form.elements.text);form.elements.text.focus()}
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
    const cleanSig=String(values.signature||'').trim()
    const curPwd=String(values.currentPassword||'')
    const newPwd=String(values.newPassword||'')
    if(!cleanName){notice('Informe seu nome completo.');return}
    if(cleanSig.length>160){notice('A assinatura deve ter no máximo 160 caracteres.');return}
    if(/[\r\n*]/.test(cleanName+cleanJob+cleanSig)){
      notice('Nome completo, função e assinatura não podem conter asterisco (*) ou quebras de linha.')
      return
    }
    const autoSig=identityOf(cleanName,cleanJob)
    const sigValue=cleanSig&&cleanSig!==autoSig?cleanSig:''
    body={action:'profile',name:cleanName,jobTitle:cleanJob,signature:sigValue}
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
    const cleanSig=String(values.signature||'').trim()
    if(cleanSig.length>160){notice('A assinatura deve ter no máximo 160 caracteres.');return}
    if(/[\r\n*]/.test(cleanName+cleanJob+cleanSig)){
      notice('Nome completo, função e assinatura não podem conter asterisco (*) ou quebras de linha.')
      return
    }
    const autoSig=identityOf(cleanName,cleanJob)
    body.name=cleanName
    body.jobTitle=cleanJob
    body.signature=cleanSig&&cleanSig!==autoSig?cleanSig:''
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
  if(action==='compose')body={action:mode,chatId,text:values.text,...(mode==='send'&&replyTarget?.id?{replyToId:replyTarget.id}:{}),...(mode==='send'&&ghostMode?{unsigned:true}:{})}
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
      emojiOpenScope=''
      if(form.elements.text.value===values.text){form.reset();autoGrowTextarea(form.elements.text)}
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
        if(form.elements.signature){
          const hasCustom=!!(state?.me?.signature&&state.me.signature.trim())
          form.elements.signature.dataset.custom=hasCustom?'1':'0'
          form.elements.signature.value=hasCustom?state.me.signature.trim():identityOf(state?.me?.name,state?.me?.jobTitle)
        }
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
