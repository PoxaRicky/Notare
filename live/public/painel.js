const $ = q => document.querySelector(q)
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const date = at => new Date(at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Bahia'})
const roles = {triagem:'Triagem',notas:'Notas',protesto:'Protesto',admin:'Administração'}
const sectors = {...roles}
delete sectors.admin
const tabs = {desk:'Atendimento',pedidos:'Pedidos',agenda:'Agenda',daje:'DAJE',protesto:'Protesto',relatorios:'Relatórios',shortcuts:'Atalhos',team:'Equipe',config:'Configurações',audit:'Auditoria'}
const icons = ['◫','▥','▦','◇','§','▤','/','◎','⚙','≡']
const services = {pedidos:'Pedidos',agenda:'Agenda',daje:'DAJE',protesto:'Protesto'}
const btn = (cmd,label,id='',cls='',extra='') => `<button type="button" class="${cls}" data-do="${cmd}" data-id="${esc(id)}" ${extra}>${label}</button>`
const pressed = x => 'aria-pressed="'+x+'"'
const empty = text => '<div class="empty">'+text+'</div>'
const user = id => state.users.find(u=>u.id===id)?.name || (id?'Usuário':'Fila')
const chat = () => state?.chats.find(c=>c.id===chatId)
const admin = () => state?.me?.role==='admin'
const hasFlowContract = st => typeof st?.settings?.flowEnabled==='boolean'
const hasHistoryContract = c => Array.isArray(c?.protocols)
const dialog = $('dialog')
let state,chatId,events,context,results,noticeTimer,searchTimer,retry,version=0,busy=false,dirty=false
let view='desk',filter='open',mode='send',alerts=false,renderVersion=0
let historyModal=null,historyToken=0,returnFocus=null
const photoCache=new Map()
const PHOTO_TTL=300000
let photoSession=0,photoUnsupported=false,photoObserver=null

function clearPhotos(){
  photoSession++
  photoUnsupported=false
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
  if(!id||!state||photoUnsupported)return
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
    if(res.status===404){
      photoUnsupported=true
      photoCache.set(id,{status:'none',url:null,until:Date.now()+PHOTO_TTL})
      return
    }
    if(res.status===204||!res.ok){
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
  if(!state||photoUnsupported)return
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
  const cached=photoCache.get(c.id)
  const img=cached?.status==='ok'&&cached.url&&cached.until>Date.now()?`<img class="avatar-img" src="${esc(cached.url)}" alt="" loading="lazy">`:''
  return `<span class="avatar ${cls}" data-photo-chat="${esc(c.id)}" aria-hidden="true">${initials}${img}</span>`
}
function authorOf(m,c,imported=false){
  const snap=typeof m.authorName==='string'?m.authorName.trim():''
  if(m.direction==='note')return snap||(m.userId?user(m.userId):'Equipe')
  if(m.direction==='in')return snap||c.name||c.phone||'Cliente'
  if(snap)return snap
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
function closeHistory(){
  historyToken++
  historyModal=null
}
function notice(text){
  $('#notice').textContent=text
  if(!$('#notice').matches(':popover-open')) $('#notice').showPopover()
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>$('#notice').hidePopover(),4500)
}
function lock(){
  events?.close()
  events=state=chatId=results=null
  dirty=false
  closeHistory()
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
  dialog.classList.remove('wide')
  dialog.close()
  dialog.replaceChildren()
  $('#shell').hidden=true
  $('#login').hidden=false
  $('#query').value=''
  $('#credentials').reset()
  for(const q of ['header','footer','#list','#history','#page','#profile','nav','#connection','#filters']) $(q).replaceChildren()
  view='desk';filter='open';mode='send'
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
async function fetchHistoryPage(id,before=''){
  const url='/api/history?chatId='+encodeURIComponent(id)+(before?'&before='+encodeURIComponent(before):'')
  const res=await fetch(url,{cache:'no-store'})
  if(res.status===401){lock();throw Error('Sessão expirada')}
  let data=null
  try{data=await res.json()}catch{}
  if(!res.ok || data?.error) throw Error(data?.error || 'Não foi possível carregar o histórico')
  return {messages:Array.isArray(data?.messages)?data.messages:[],nextBefore:typeof data?.nextBefore==='string'&&data.nextBefore?data.nextBefore:null}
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
    for(const c of data.chats){
      if(c.status!=='open')continue
      const prev=old.get(c.id)
      if((!c.ownerId || c.ownerId===data.me.id) && (!prev || prev.ownerId!==c.ownerId || prev.sector!==c.sector || c.messages.slice(prev.messages.length).some(m=>m.direction==='in'))){
        ping('Novo atendimento ou mensagem pendente')
        break
      }
    }
    if(state.me.role!==data.me.role){
      closeHistory()
      dialog.classList.remove('wide')
      dialog.close()
      $('#page').replaceChildren()
    }
  }
  const editing=external && state?.me.role===data.me.role && !!$('#page .nt-editor form') && state.chats.every(c=>data.chats.some(d=>d.id===c.id && c.ownerId===d.ownerId && c.status===d.status))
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
    closeHistory()
    dialog.classList.remove('wide')
    dialog.close()
  }
  if(historyModal && (!state.chats.some(c=>c.id===historyModal.chatId) || !hasHistoryContract(state.chats.find(c=>c.id===historyModal.chatId)))){
    closeHistory()
    dialog.classList.remove('wide')
    dialog.close()
  }
  render(editing)
  if(historyModal && dialog.open) renderHistoryBody()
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
    if(body.action==='login')$('#credentials').reset()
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
    mode='send'
    if(historyModal && historyModal.chatId!==id)closeHistory()
  }
  chatId=id
  navigate('desk')
}
function navigate(next){
  closeHistory()
  dialog.classList.remove('wide')
  dialog.close()
  $('aside').classList.remove('expanded')
  $('#menu').setAttribute('aria-expanded','false')
  if(view!==next)$('#page').replaceChildren()
  view=next
  render()
}
function render(editing=false){
  const n=++renderVersion
  if(!admin() && ['audit','config'].includes(view))view='desk'
  const wa=state.wa
  $('#connection').className=wa.status
  $('#connection').textContent='● '+({online:'WhatsApp online',offline:'Desconectado',connecting:'Conectando…'}[wa.status]||'Sem conexão')
  $('nav').innerHTML=Object.entries(tabs).map(([id,label],i)=>!admin() && ['audit','config'].includes(id)?'':btn('view','<i aria-hidden="true">'+icons[i]+'</i>'+label,id,'',pressed(id===view))).join('')
  $('#profile').innerHTML=`<strong>${esc(state.me.name)}</strong><small>${roles[state.me.role]}</small><div class="wrap">${btn('alerts',alerts?'Som ativo':'Alertas','', '',pressed(alerts))}${btn('logout','Sair')}</div>`
  $('#desk').hidden=view!=='desk'
  $('#page').hidden=view==='desk'
  if(view==='desk'){queue();thread();return}
  if(view in services || view==='relatorios'){
    if(editing)return
    import('./tools/index.js').then(({render})=>{
      if(n===renderVersion && state)render($('#page'),{state,act,openChat,view,chatId})
    }).catch(()=>{if(n===renderVersion)notice('Falha ao carregar ferramenta')})
  }else management()
}
function queue(){
  const groups={open:'Abertas',waiting:'Fila',mine:'Minhas',closed:'Encerradas'}
  const chats=state.chats.filter(c=>!results||results.has(c.id)).sort((a,b)=>b.updatedAt-a.updatedAt)
  const list=id=>chats.filter(c=>id==='closed'?c.status==='closed':c.status==='open' && (id==='open'||(id==='mine'?c.ownerId===state.me.id:!c.ownerId)))
  $('#filters').innerHTML=Object.entries(groups).map(([id,label])=>btn('filter',label+' '+list(id).length,id,'',pressed(filter===id))).join('')
  $('#list').innerHTML=list(filter).map(c=>{
    const m=c.messages.at(-1)
    const svc=typeof c.service==='string'&&c.service.trim()?`<span class="svc-pill">${esc(c.service.trim())}</span>`:''
    return btn('chat',`${avatarHtml(c)}<span class="summary"><strong>${esc(c.name||c.phone)}</strong>
      <small>${sectors[c.sector]} · ${esc(user(c.ownerId))} · ${date(c.updatedAt)}</small>
      ${svc}
      <small>${typing(c)||esc(m?.direction==='note'?'Nota interna':m?.text||m?.media?.name||c.phone)}</small></span>`,c.id,'row',pressed(c.id===chatId))
  }).join('')||empty('Nenhuma conversa nesta lista.')
  observeAvatars($('#list'))
}
function typing(c){return state.wa.typing?.includes(c.phone)?'<span class="typing">Digitando…</span>':''}
const editable=c=>c.status==='open' && (admin()||c.ownerId===state.me.id)
function media(a){
  if(!a)return ''
  const src='/api/media/'+encodeURIComponent(a.id)
  let preview=''
  if(/^image\/(png|jpeg|gif|webp)$/i.test(a.mime))preview=`<img loading="lazy" src="${src}" alt="Imagem recebida">`
  if(a.mime.startsWith('audio/'))preview=`<audio controls preload="none" src="${src}"></audio>`
  if(a.mime==='application/pdf')preview=`<details><summary>Visualizar PDF</summary><iframe loading="lazy" title="Documento PDF" src="${src}"></iframe></details>`
  return preview+`<a href="${src}" download="${esc(a.name)}">Baixar ${esc(a.name)} · ${Math.ceil(a.size/1024)} KB</a>`
}
const receipts={sent:'Enviada',delivered:'Entregue',read:'Lida',pending:'Pendente',failed:'Falhou',played:'Reproduzida'}
function thread(){
  const c=chat(),log=$('#history'),foot=$('footer')
  $('#desk').classList.toggle('active',!!c)
  if(!c){
    $('header').replaceChildren()
    foot.replaceChildren()
    log.innerHTML=empty('Selecione uma conversa para começar.')
    delete log.dataset.id
    return
  }
  const changed=log.dataset.id!==c.id
  const writable=editable(c)
  const svc=typeof c.service==='string'&&c.service.trim()?`<span class="svc-pill">${esc(c.service.trim())}</span>`:''
  const proto=typeof c.protocol==='string'&&c.protocol.trim()?`<button type="button" class="proto-chip" data-do="copyProtocol" data-id="${esc(c.id)}" title="Copiar protocolo de atendimento" aria-label="Copiar protocolo de atendimento ${esc(c.protocol.trim())}">Protocolo de atendimento: ${esc(c.protocol.trim())} ⧉</button>`:''
  const histBtn=hasHistoryContract(c)?btn('history','Histórico',c.id):''
  $('header').innerHTML=`<div class="row"><button id="back" data-do="back" aria-label="Voltar à fila">←</button>
    ${avatarHtml(c)}
    <div class="summary"><strong>${esc(c.name)}</strong><small>${esc(c.phone)} · ${sectors[c.sector]} · ${esc(user(c.ownerId))}</small>${typing(c)}</div>
    ${histBtn}${btn('edit','Ficha')}</div><div class="wrap">
    ${c.status==='closed'?btn('reopen','Reabrir'):(!c.ownerId?btn('claim','Assumir','','primary'):'')+(writable?btn('transfer','Transferir')+btn('close','Encerrar'):'')}
    ${proto}${svc}
    ${c.tags.map(t=>'<small>#'+esc(t)+'</small>').join('')}</div>`
  observeAvatars($('header'))
  const bottom=changed || log.scrollHeight-log.clientHeight-log.scrollTop<65
  log.dataset.id=c.id
  if(changed)log.replaceChildren()
  c.messages.forEach((m,i)=>{
    const isAuto=m.direction==='out'&&!m.userId&&(!m.authorName||String(m.authorName).trim()==='Atendimento automático')
    const from=authorOf(m,c,false)
    const html=`<strong>${m.direction==='note'?'Nota interna · ':''}${esc(from)}</strong><p>${esc(m.text)}</p>${media(m.media)}<small>${date(m.at)} ${receipts[m.status]||''}</small>`
    const node=log.children[i]||log.appendChild(document.createElement('article'))
    const cls='bubble '+m.direction+(isAuto?' auto':'')
    if(node.contentKey!==html||node.className!==cls){
      node.className=cls
      node.innerHTML=html
      node.contentKey=html
    }
  })
  while(log.children.length>c.messages.length)log.lastChild.remove()
  if(!writable)foot.innerHTML='<small>'+(c.status==='closed'?'Atendimento encerrado.':c.ownerId?'Em atendimento por '+esc(user(c.ownerId)):'Assuma para responder.')+'</small>'
  else if(changed||!$('#compose')||$('#compose').dataset.mode!==mode){
    const note=mode==='note'
    const signHint=note
      ? `<small class="compose-sign">Nota interna por <strong>${esc(state.me.name)}</strong> · visível apenas à equipe</small>`
      : `<small class="compose-sign">Resposta assinada como <strong>${esc(state.me.name)}</strong></small>`
    foot.innerHTML=`<form id="compose" data-form="compose" data-mode="${mode}" class="${note?'private':''}">
      <div id="suggest"></div><textarea aria-label="${note?'Nota interna':'Mensagem'}" required maxlength="8192" rows="2" name="text" placeholder="${note?'Visível apenas à equipe':'Escreva ao cliente ou digite / para atalhos'}"></textarea>
      ${signHint}
      <div class="row">${btn('mode',note?'Voltar à mensagem':'Nota interna')}${note?'':btn('quick','/ Atalhos')}<button class="primary">${note?'Salvar nota':'Enviar'}</button></div></form>`
    $('#compose textarea').oninput=suggest
    $('#compose textarea').onkeydown=e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
        e.preventDefault()
        const options=$('#suggest').children
        if(options.length)options[0].click()
        else $('#compose').requestSubmit()
      }
    }
  }
  if(bottom)log.scrollTop=log.scrollHeight
}
function suggest(){
  const value=$('#compose textarea').value
  $('#suggest').innerHTML=value.startsWith('/')?state.shortcuts.filter(s=>s.sector===chat().sector && s.key.toLowerCase().replace(/^\//,'').startsWith(value.slice(1).toLowerCase())).map(s=>btn('insert','/'+esc(s.key.replace(/^\//,''))+' · '+esc(s.text.slice(0,70)),s.id)).join(''):''
}
const field=(label,key,value='',type='text',extra='required')=>`<label>${label}<input type="${type}" name="${key}" value="${esc(value)}" ${extra}></label>`
const area=(label,key,text,extra='',max=8192)=>`<label>${label}<textarea rows="4" maxlength="${max}" name="${key}" ${extra}>${esc(text)}</textarea></label>`
const options=(items,current)=>Object.entries(items).map(([id,label])=>`<option value="${esc(id)}" ${current===id?'selected':''}>${esc(label)}</option>`).join('')
const select=(label,key,items,current)=>`<label>${label}<select name="${key}">${options(items,current)}</select></label>`
const check=(key,on,label)=>`<label><input type="checkbox" name="${key}" ${on?'checked':''}> ${label}</label>`
function modal(action,title,html,id='',save='Salvar'){
  closeHistory()
  dialog.classList.remove('wide')
  dialog.removeAttribute('aria-describedby')
  dialog.innerHTML=`<form data-form="${action}" data-id="${esc(id)}" class="stack"><div class="row"><h2 id="title">${title}</h2>${btn('cancel','Fechar')}</div>${html}${save?'<button class="primary">'+save+'</button>':''}</form>`
  dialog.showModal()
}
dialog.onclose=()=>{
  if(!dialog.open){
    closeHistory()
    dialog.classList.remove('wide')
    dialog.removeAttribute('aria-describedby')
    dialog.replaceChildren()
    if(returnFocus?.isConnected){try{returnFocus.focus()}catch{}}
    returnFocus=null
  }
}
function owners(){
  const sector=$('dialog select[name=sector]').value
  $('dialog select[name=ownerId]').innerHTML=options({'':'Fila do setor',...Object.fromEntries(state.users.filter(u=>u.active&&(u.role===sector||u.role==='admin')).map(u=>[u.id,u.name]))})
}
function ficha(c){
  const links=Object.entries(services).map(([id,label])=>btn('view',label+' · '+c.records.filter(r=>r.type===(id==='pedidos'?'pedido':id)).length,id)).join('')
  const proto=typeof c.protocol==='string'&&c.protocol.trim()?`<div class="meta-row"><small>Protocolo de atendimento</small><div class="row"><strong class="mono">${esc(c.protocol.trim())}</strong>${btn('copyProtocol','Copiar',c.id,'ghost-sm')}</div></div>`:''
  const svc=typeof c.service==='string'&&c.service.trim()?`<div class="meta-row"><small>Serviço selecionado</small><span class="svc-pill">${esc(c.service.trim())}</span></div>`:''
  modal('edit','Ficha do cliente',`<div class="row">${avatarHtml(c,'avatar-lg')}<div class="summary"><strong>${esc(c.name||c.phone)}</strong><small>${esc(c.phone)}</small></div></div>
    ${proto}${svc}
    <div class="wrap">${links}</div>
    ${field('Nome','name',c.name)}${field('CPF / CNPJ','cpf',c.cpf,'text','maxlength="32"')}
    ${field('Etiquetas separadas por vírgula','tags',c.tags.join(', '),'text','')}
    <small>Registre apenas os dados necessários. Confira a identidade antes de compartilhar documentos.</small>`,c.id,editable(c)?'Salvar':'')
  if(!editable(c))dialog.querySelectorAll('input').forEach(el=>el.disabled=true)
  observeAvatars(dialog)
}
function mergeHistory(chatMessages,remoteMessages){
  const merged=[]
  const seenIds=new Set()
  const seenExt=new Set()
  const byId=new Map()
  const byExt=new Map()
  for(const m of chatMessages||[]){
    const item={
      id:m.id||'',
      external:m.external||null,
      at:Number(m.at)||0,
      direction:m.direction||'in',
      text:m.text??'',
      userId:m.userId??null,
      authorName:m.authorName??null,
      status:m.status||'',
      media:m.media||null,
      kind:m.kind||'',
      imported:false
    }
    merged.push(item)
    if(item.id){seenIds.add(item.id);byId.set(item.id,item)}
    if(item.external){seenExt.add(item.external);byExt.set(item.external,item)}
  }
  for(const r of remoteMessages||[]){
    const ext=r.external||null
    const id=r.id||''
    const dup=(ext&&byExt.get(ext))||(id&&byId.get(id))
    if(dup){
      if(!dup.authorName && typeof r.authorName==='string' && r.authorName.trim())dup.authorName=r.authorName.trim()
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
      status:'',
      media:null,
      kind:r.kind||'',
      imported:true
    })
  }
  merged.sort((a,b)=>(a.at-b.at)||(Number(a.imported)-Number(b.imported))||String(a.id).localeCompare(String(b.id)))
  return merged
}
const kindLabels={image:'Imagem',audio:'Áudio',video:'Vídeo',document:'Documento',sticker:'Figurinha',location:'Localização',contact:'Contato',reaction:'Reação'}
function openHistoryDialog(c){
  if(!c||!hasHistoryContract(c))return
  returnFocus=document.activeElement
  const tok=++historyToken
  historyModal={chatId:c.id,token:tok,remote:[],nextBefore:null,loading:true,requesting:false,loaded:false,error:'',status:''}
  dialog.classList.add('wide')
  dialog.setAttribute('aria-describedby','history-disclaimer')
  dialog.innerHTML=`<section class="history-panel" aria-labelledby="title">
    <div class="row"><h2 id="title">Histórico · ${esc(c.name||c.phone)}</h2>${btn('cancel','Fechar')}</div>
    <p id="history-disclaimer" class="callout warn">Exibe apenas o histórico disponibilizado pelo WhatsApp para este contato, além dos registros do sistema. Mensagens muito antigas, apagadas ou não sincronizadas podem não estar disponíveis.</p>
    <div class="wrap">
      ${btn('historyRequest','Solicitar ao WhatsApp',c.id,'primary')}
      ${btn('historyReload','Recarregar histórico',c.id)}
      <small id="history-status" aria-live="polite"></small>
    </div>
    <div id="history-alert" class="history-alert" role="alert"></div>
    <div id="history-scroll" class="history-scroll"></div>
  </section>`
  dialog.showModal()
  renderHistoryBody()
  void loadHistoryBatch(false)
}
async function loadHistoryBatch(older){
  if(!historyModal)return
  const {chatId:targetId,token:tok}=historyModal
  const before=older?historyModal.nextBefore:''
  if(older && !before)return
  historyModal.loading=true
  historyModal.error=''
  renderHistoryBody()
  try{
    const data=await fetchHistoryPage(targetId,before)
    if(!historyModal||historyModal.token!==tok||historyModal.chatId!==targetId||!state)return
    historyModal.remote=older?[...historyModal.remote,...data.messages]:data.messages
    historyModal.nextBefore=data.nextBefore
    historyModal.loaded=true
    historyModal.loading=false
    renderHistoryBody(older)
  }catch(e){
    if(!historyModal||historyModal.token!==tok)return
    historyModal.loading=false
    historyModal.error=e.message||'Não foi possível carregar o histórico'
    renderHistoryBody()
  }
}
function renderHistoryBody(preserveScroll=false){
  if(!historyModal||!state||!dialog.open)return
  const c=state.chats.find(x=>x.id===historyModal.chatId)
  if(!c){closeHistory();dialog.close();return}
  const scroll=$('#history-scroll')
  if(!scroll)return
  const prevHeight=scroll.scrollHeight,prevTop=scroll.scrollTop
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
    : (historyModal.loaded?'<small>Fim das mensagens atualmente disponibilizadas pelo WhatsApp.</small>':'')
  const itemsHtml=merged.map(m=>{
    const isAuto=m.direction==='out'&&!m.imported&&!m.userId&&(!m.authorName||String(m.authorName).trim()==='Atendimento automático')
    const from=authorOf(m,c,m.imported)
    const kindTag=m.kind&&m.kind!=='text'?`<span class="tag-pill">${esc(kindLabels[m.kind]||m.kind)}</span> `:''
    const originTag=m.imported?' · WhatsApp':''
    const cls='bubble '+m.direction+(isAuto?' auto':'')+(m.imported?' hist-wa':'')
    return `<article class="${cls}"><strong>${m.direction==='note'?'Nota interna · ':''}${esc(from)}</strong><p>${kindTag}${esc(m.text||(m.media?.name||''))}</p>${media(m.media)}<small>${m.at?date(m.at):'—'}${originTag}${m.status&&receipts[m.status]?' · '+receipts[m.status]:''}</small></article>`
  }).join('')||(historyModal.loading?'<small>Carregando mensagens…</small>':'<small>Nenhuma mensagem disponível.</small>')
  scroll.innerHTML=`<div class="stack">
    <div><h3>Protocolos de atendimento</h3>${protoHtml}</div>
    <div class="stack"><h3>Histórico unificado de mensagens</h3>${moreHtml}<div class="history-log" role="log" aria-label="Histórico unificado">${itemsHtml}</div></div>
  </div>`
  if(preserveScroll)scroll.scrollTop=Math.max(0,prevTop+(scroll.scrollHeight-prevHeight))
}
const actions={login:'Entrada',logout:'Saída',claim:'Assumiu',transfer:'Transferiu',close:'Encerrou',reopen:'Reabriu',send:'Enviou',note:'Nota interna',edit:'Editou ficha',record:'Registro',shortcut:'Atalho',deleteShortcut:'Removeu atalho',settings:'Configurações',user:'Usuário',connect:'Conexão',disconnect:'Desconexão',start:'Novo contato',away:'Resposta automática',history:'Histórico WhatsApp',flow:'Fluxo automático',welcome:'Boas-vindas',rating:'Avaliação'}
function serviceRowHtml(item,index,total){
  const sec=sectors[item.sector]?item.sector:'triagem'
  return `<div class="svc-row">
    <span class="svc-num" aria-hidden="true">${index+1}</span>
    <input type="text" name="serviceLabel" required maxlength="100" value="${esc(item.label)}" placeholder="Ex.: Reconhecimento de firma" aria-label="Nome do serviço ${index+1}">
    <select name="serviceSector" aria-label="Setor do serviço ${index+1}">${options(sectors,sec)}</select>
    <div class="svc-actions">
      ${btn('svcUp','↑',String(index),'',index===0?'disabled aria-label="Mover serviço para cima"':'aria-label="Mover serviço para cima"')}
      ${btn('svcDown','↓',String(index),'',index===total-1?'disabled aria-label="Mover serviço para baixo"':'aria-label="Mover serviço para baixo"')}
      ${btn('svcDel','Remover',String(index),'','aria-label="Remover serviço"')}
    </div>
  </div>`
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
  const claimPreview=(claim||'Olá! Meu nome é {nome} e vou dar continuidade ao seu atendimento.').replaceAll('{nome}',state?.me?.name||'Atendente')
  const wEl=$('#preview-welcome')
  const cEl=$('#preview-claim')
  if(wEl)wEl.textContent=welcomePreview
  if(cEl)cEl.textContent=claimPreview
}
function management(){
  const {wa,settings:s}=state
  const page=$('#page')
  const title='<h1>'+tabs[view]+'</h1>'
  if(view==='config'){
    if(!$('#settings')){
      const flowHtml=hasFlowContract(state)?`
      <form class="stack cfg-card" id="flow-settings" data-form="settings">
        <div class="row"><h2>Automação de atendimento</h2><span id="flow-status-pill" class="status-pill${s.flowEnabled?' on':''}">${s.flowEnabled?'Automação ativa':'Desligada (opt-in)'}</span></div>
        <small>As automações começam desligadas até a ativação expressa da administração. Mensagens automáticas são identificadas sem atendente responsável.</small>
        ${check('flowEnabled',!!s.flowEnabled,'Ativar automação de boas-vindas, roteamento e continuidade')}
        ${area('Mensagem de boas-vindas','welcomeText',s.welcomeText??'','placeholder="Olá! Bem-vindo ao Tabelionato Notare. Escolha uma opção abaixo:"',2048)}
        <div class="stack">
          <div class="row"><h3>Serviços numerados roteados</h3>${btn('svcAdd','+ Adicionar serviço')}</div>
          <small>Cada número responde automaticamente e direciona a conversa ao setor escolhido (Notas, Protesto ou Triagem).</small>
          <div id="flow-services" class="svc-list"></div>
        </div>
        ${area('Saudação ao assumir atendimento (use {nome} para o atendente e informe continuidade)','claimText',s.claimText??'','placeholder="Olá! Sou {nome} e darei continuidade ao seu atendimento."',2048)}
        <div class="callout"><strong>Avaliação opcional no fechamento:</strong> quando a automação estiver ativa e o atendimento for encerrado, o cliente recebe uma solicitação opcional para avaliar o atendimento (nota de 1 a 5). A resposta é facultativa e não condiciona nenhum serviço do cartório.</div>
        <div class="preview-box" aria-live="polite">
          <h3>Prévia das mensagens automáticas</h3>
          <article class="bubble out auto"><strong>Atendimento automático · Boas-vindas</strong><p id="preview-welcome"></p></article>
          <article class="bubble out auto"><strong>Atendimento automático · Ao assumir (continuidade)</strong><p id="preview-claim"></p></article>
        </div>
        <button class="primary">Salvar automação</button>
      </form>`:''
      page.innerHTML=`<div class="stack">${title}<div id="channel" class="cfg-card stack"></div>
      <form class="stack cfg-card" id="settings" data-form="settings">
      <h2>Fora do expediente</h2><small>Horário da Bahia. Ao ativar, o sistema responderá automaticamente fora do intervalo.</small>
      <div class="wrap">${field('Abertura','start',s.start,'time')}${field('Fechamento','end',s.end,'time')}</div>
      ${area('Resposta automática','awayText',s.awayText)}
      ${check('awayEnabled',s.awayEnabled,'Ativar resposta automática')}
      <button class="primary">Salvar configurações</button></form>${flowHtml}</div>`
      if(hasFlowContract(state)){
        const initial=(Array.isArray(s.services)?s.services:[]).map(x=>({label:String(x?.label??''),sector:sectors[x?.sector]?x.sector:'triagem'}))
        renderFlowServices(initial)
        const flowForm=$('#flow-settings')
        flowForm.oninput=updateFlowPreview
        flowForm.onchange=updateFlowPreview
      }
    }
    $('#channel').innerHTML=`<h2>WhatsApp</h2><p>${esc(wa.error||$('#connection').textContent)}</p>
      ${wa.qr?.startsWith('data:image/png')?'<img id="qr" src="'+esc(wa.qr)+'" alt="QR de vínculo do WhatsApp">':''}
      <p>No celular, abra Aparelhos conectados e escolha Conectar aparelho. Não compartilhe o QR.</p>
      <small>Conexão não oficial via Baileys. Há risco de desconexão ou bloqueio.</small>
      ${wa.status==='offline'?btn('connect','Conectar','','primary'):btn('disconnect','Desconectar')}`
  }
  if(view==='team')page.innerHTML=title+(admin()?btn('user','+ Usuário'):'')+state.users.map(u=>`<div class="entry row"><div><strong>${esc(u.name)}</strong> · ${roles[u.role]}<small>${esc(u.login)} · ${u.active?'Ativo':'Inativo'} · ${state.chats.filter(c=>c.status==='open'&&c.ownerId===u.id).length} em atendimento</small></div>${admin()?btn('user','Editar',u.id):''}</div>`).join('')
  if(view==='shortcuts')page.innerHTML=title+btn('shortcut','+ Atalho')+state.shortcuts.map(s=>`<div class="entry"><strong>/${esc(s.key.replace(/^\//,''))}</strong> · ${sectors[s.sector]}<p>${esc(s.text)}</p><div class="wrap">${btn('shortcut','Editar',s.id)}${btn('deleteShortcut','Excluir',s.id)}</div></div>`).join('')
  if(view==='audit')page.innerHTML=title+state.audit.map(a=>`<div class="entry row"><div>${esc(actions[a.action]||a.action)} · ${esc(a.userId?user(a.userId):'Sistema')}<small>${date(a.at)}</small></div>${a.chatId?btn('chat','Ver conversa',a.chatId):''}</div>`).join('')
}
async function click(cmd,id){
  const c=chat()
  switch(cmd){
    case 'cancel':return dialog.close()
    case 'menu':return $('#menu').setAttribute('aria-expanded',$('aside').classList.toggle('expanded'))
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
      const value=$('#compose textarea').value
      if(value && !confirm('Descartar rascunho e mudar o tipo de mensagem?'))return
      mode=mode==='send'?'note':'send'
      thread();return $('#compose textarea').focus()
    }
    case 'quick':case 'insert':{
      const input=$('#compose textarea')
      if(cmd==='quick' && input.value && !confirm('Substituir rascunho por um atalho?'))return
      input.value=cmd==='quick'?'/':state.shortcuts.find(s=>s.id===id).text
      suggest();return input.focus()
    }
    case 'start':return modal(cmd,'Novo contato',field('Telefone com DDI e DDD','phone','','tel','required placeholder="55…"')+field('Nome','name','','text','maxlength="120"'),'','Iniciar conversa')
    case 'transfer':
      modal(cmd,'Transferir',select('Setor','sector',sectors,c.sector)+select('Responsável','ownerId',{}),c.id,'Transferir')
      $('dialog select[name=sector]').onchange=owners
      return owners()
    case 'edit':return ficha(c)
    case 'shortcut':{
      const s=state.shortcuts.find(t=>t.id===id)||{}
      return modal(cmd,'Resposta rápida',select('Setor','sector',admin()?sectors:{[state.me.role]:roles[state.me.role]},s.sector)+field('Atalho sem /','key',s.key,'text','required maxlength="60"')+area('Resposta','text',s.text),id)
    }
    case 'user':{
      const u=state.users.find(t=>t.id===id)||{}
      return modal(cmd,'Usuário',field('Nome','name',u.name)+field('Login','login',u.login)+field(id?'Nova senha (opcional)':'Senha','password','','password','minlength="8" maxlength="256" autocomplete="new-password" '+(id?'':'required'))+select('Perfil','role',roles,u.role)+check('active',u.active??true,'Ativo'),id)
    }
  }
  const question={disconnect:'Desconectar o WhatsApp da equipe?',close:'Encerrar atendimento?',deleteShortcut:'Excluir este atalho?'}[cmd]
  if(question&&!confirm(question))return
  await act({action:cmd,...(id?{id}:['claim','close','reopen'].includes(cmd)?{chatId:c.id}:{})})
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-do]')
  if(button)click(button.dataset.do,button.dataset.id).catch(e=>notice(e.message))
})
document.addEventListener('submit',async e=>{
  const form=e.target,action=form.dataset.form
  if(!action)return
  e.preventDefault()
  const id=form.dataset.id
  const values=Object.fromEntries(new FormData(form))
  if(id)values.id=id
  let body={action,...values}
  if(action==='settings'){
    const awayForm=$('#settings')
    const flowForm=$('#flow-settings')
    const payload={
      start:awayForm?awayForm.elements.start.value:values.start,
      end:awayForm?awayForm.elements.end.value:values.end,
      awayText:awayForm?awayForm.elements.awayText.value:values.awayText,
      awayEnabled:awayForm?!!awayForm.elements.awayEnabled.checked:!!values.awayEnabled
    }
    if(hasFlowContract(state)&&flowForm){
      const rawServices=readFlowServices(flowForm).map(x=>({label:x.label.trim(),sector:sectors[x.sector]?x.sector:'triagem'}))
      if(form===flowForm && rawServices.some(x=>!x.label)){
        notice('Preencha o nome de todos os serviços ou remova os vazios.')
        return
      }
      payload.flowEnabled=!!flowForm.elements.flowEnabled.checked
      payload.welcomeText=flowForm.elements.welcomeText.value
      payload.claimText=flowForm.elements.claimText.value
      payload.services=rawServices.filter(x=>x.label)
    }
    body={action,settings:payload}
  }
  if(action==='shortcut')body={action,shortcut:{...values,key:values.key.trim().replace(/^\//,'')}}
  if(action==='user')body.active=!!values.active
  if(action==='start')body.phone=values.phone.replace(/\D/g,'')
  if(action==='compose')body={action:mode,chatId,text:values.text}
  if(action==='transfer')body={action,chatId:id,sector:values.sector,ownerId:values.ownerId||null}
  if(action==='edit'){
    const target=state?.chats.find(x=>x.id===id)||chat()
    body.chatId=id
    delete body.id
    if(!hasHistoryContract(target))body.protocol=target?.protocol??''
    body.tags=values.tags.split(',').map(t=>t.trim()).filter(Boolean)
  }
  try{
    await act(body)
    if(dialog.contains(form))dialog.close()
    if(action==='compose' && form.isConnected){
      if(form.elements.text.value===values.text)form.reset()
      suggest()
      $('#history').scrollTop=$('#history').scrollHeight
      form.elements.text.focus()
    }else if(action!=='login')notice('Alterações salvas')
  }catch(err){notice(err.message)}
})
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
window.addEventListener('pagehide',lock)
refresh()
