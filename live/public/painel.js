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
const chat = () => state.chats.find(c=>c.id===chatId)
const admin = () => state.me.role==='admin'
const dialog = $('dialog')
let state,chatId,events,context,results,noticeTimer,searchTimer,retry,version=0,busy=false,dirty=false
let view='desk',filter='open',mode='send',alerts=false,renderVersion=0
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
  if(chatId && !chat()){chatId=null;dialog.close()}
  render(editing)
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
  if(chatId!==id)mode='send'
  chatId=id
  navigate('desk')
}
function navigate(next){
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
    return btn('chat',`<span class="avatar">${esc((c.name||c.phone).slice(0,2).toUpperCase())}</span><span class="summary"><strong>${esc(c.name||c.phone)}</strong>
      <small>${sectors[c.sector]} · ${esc(user(c.ownerId))} · ${date(c.updatedAt)}</small>
      <small>${typing(c)||esc(m?.direction==='note'?'Nota interna':m?.text||m?.media?.name||c.phone)}</small></span>`,c.id,'row',pressed(c.id===chatId))
  }).join('')||empty('Nenhuma conversa nesta lista.')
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
  $('header').innerHTML=`<div class="row"><button id="back" data-do="back" aria-label="Voltar à fila">←</button>
    <div class="summary"><strong>${esc(c.name)}</strong><small>${esc(c.phone)} · ${sectors[c.sector]} · ${esc(user(c.ownerId))}</small>${typing(c)}</div>
    ${btn('edit','Ficha')}</div><div class="wrap">
    ${c.status==='closed'?btn('reopen','Reabrir'):(!c.ownerId?btn('claim','Assumir','','primary'):'')+(writable?btn('transfer','Transferir')+btn('close','Encerrar'):'')}
    ${c.tags.map(t=>'<small>#'+esc(t)+'</small>').join('')}</div>`
  const bottom=changed || log.scrollHeight-log.clientHeight-log.scrollTop<65
  log.dataset.id=c.id
  if(changed)log.replaceChildren()
  c.messages.forEach((m,i)=>{
    const from=m.direction==='in'?c.name:m.userId?user(m.userId):'Automático'
    const html=`<strong>${m.direction==='note'?'Nota interna · ':''}${esc(from)}</strong><p>${esc(m.text)}</p>${media(m.media)}<small>${date(m.at)} ${receipts[m.status]||''}</small>`
    const node=log.children[i]||log.appendChild(document.createElement('article'))
    if(node.contentKey!==html){
      node.className='bubble '+m.direction
      node.innerHTML=html
      node.contentKey=html
    }
  })
  while(log.children.length>c.messages.length)log.lastChild.remove()
  if(!writable)foot.innerHTML='<small>'+(c.status==='closed'?'Atendimento encerrado.':c.ownerId?'Em atendimento por '+esc(user(c.ownerId)):'Assuma para responder.')+'</small>'
  else if(changed||!$('#compose')||$('#compose').dataset.mode!==mode){
    const note=mode==='note'
    foot.innerHTML=`<form id="compose" data-form="compose" data-mode="${mode}" class="${note?'private':''}">
      <div id="suggest"></div><textarea aria-label="${note?'Nota interna':'Mensagem'}" required maxlength="8192" rows="2" name="text" placeholder="${note?'Visível apenas à equipe':'Escreva ao cliente ou digite / para atalhos'}"></textarea>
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
const area=(label,key,text)=>`<label>${label}<textarea rows="4" maxlength="8192" name="${key}">${esc(text)}</textarea></label>`
const options=(items,current)=>Object.entries(items).map(([id,label])=>`<option value="${esc(id)}" ${current===id?'selected':''}>${esc(label)}</option>`).join('')
const select=(label,key,items,current)=>`<label>${label}<select name="${key}">${options(items,current)}</select></label>`
const check=(key,on,label)=>`<label><input type="checkbox" name="${key}" ${on?'checked':''}> ${label}</label>`
function modal(action,title,html,id='',save='Salvar'){
  dialog.innerHTML=`<form data-form="${action}" data-id="${esc(id)}" class="stack"><div class="row"><h2 id="title">${title}</h2>${btn('cancel','Fechar')}</div>${html}${save?'<button class="primary">'+save+'</button>':''}</form>`
  dialog.showModal()
}
dialog.onclose=()=>{if(!dialog.open)dialog.replaceChildren()}
function owners(){
  const sector=$('dialog select[name=sector]').value
  $('dialog select[name=ownerId]').innerHTML=options({'':'Fila do setor',...Object.fromEntries(state.users.filter(u=>u.active&&(u.role===sector||u.role==='admin')).map(u=>[u.id,u.name]))})
}
function ficha(c){
  const links=Object.entries(services).map(([id,label])=>btn('view',label+' · '+c.records.filter(r=>r.type===(id==='pedidos'?'pedido':id)).length,id)).join('')
  modal('edit','Ficha do cliente',`<strong>${esc(c.phone)}</strong>
    <div class="wrap">${links}</div>
    ${field('Nome','name',c.name)}${field('CPF / CNPJ','cpf',c.cpf,'text','maxlength="32"')}
    ${field('Protocolo','protocol',c.protocol,'text','maxlength="120"')}
    ${field('Etiquetas separadas por vírgula','tags',c.tags.join(', '),'text','')}
    <small>Registre apenas os dados necessários. Confira a identidade antes de compartilhar documentos.</small>`,c.id,editable(c)?'Salvar':'')
  if(!editable(c))dialog.querySelectorAll('input').forEach(el=>el.disabled=true)
}
const actions={login:'Entrada',logout:'Saída',claim:'Assumiu',transfer:'Transferiu',close:'Encerrou',reopen:'Reabriu',send:'Enviou',note:'Nota interna',edit:'Editou ficha',record:'Registro',shortcut:'Atalho',deleteShortcut:'Removeu atalho',settings:'Configurações',user:'Usuário',connect:'Conexão',disconnect:'Desconexão',start:'Novo contato',away:'Resposta automática'}
function management(){
  const {wa,settings:s}=state
  const page=$('#page')
  const title='<h1>'+tabs[view]+'</h1>'
  if(view==='config'){
    if(!$('#settings'))page.innerHTML=`<div class="stack">${title}<div id="channel"></div>
      <form class="stack" id="settings" data-form="settings">
      <h2>Fora do expediente</h2><small>Horário da Bahia. Ao ativar, o sistema responderá automaticamente fora do intervalo.</small>
      <div class="wrap">${field('Abertura','start',s.start,'time')}${field('Fechamento','end',s.end,'time')}</div>
      ${area('Resposta automática','awayText',s.awayText)}
      ${check('awayEnabled',s.awayEnabled,'Ativar resposta automática')}
      <button class="primary">Salvar configurações</button></form></div>`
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
  if(action==='settings')body={action,settings:{...values,awayEnabled:!!values.awayEnabled}}
  if(action==='shortcut')body={action,shortcut:{...values,key:values.key.trim().replace(/^\//,'')}}
  if(action==='user')body.active=!!values.active
  if(action==='start')body.phone=values.phone.replace(/\D/g,'')
  if(action==='compose')body={action:mode,chatId,text:values.text}
  if(action==='transfer')body={action,chatId:id,sector:values.sector,ownerId:values.ownerId||null}
  if(action==='edit'){
    body.chatId=id
    delete body.id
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
