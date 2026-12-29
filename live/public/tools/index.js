const views = {
  pedidos: ['Pedidos', 'pedido', ['Recebido', 'Em andamento', 'Aguardando', 'Concluído']],
  agenda: ['Agenda', 'agenda', ['Agendado', 'Confirmado', 'Realizado', 'Cancelado']],
  daje: ['DAJE', 'daje', ['Pendente', 'Emitido', 'Pago', 'Cancelado']],
  protesto: ['Protesto', 'protesto', ['Protocolado', 'Intimado', 'Pago', 'Protestado', 'Cancelado']]
}
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const label = c => [c.name, c.phone, c.protocol].filter(Boolean).join(' · ') || c.id
const option = (id, name, current) => `<option value="${esc(id)}" ${id===current?'selected':''}>${esc(name)}</option>`
const local = ms => ms == null ? '' : new Date(ms - 10800000).toISOString().slice(0,16)
const format = ms => new Date(ms).toLocaleString('pt-BR',{timeZone:'America/Bahia',dateStyle:'short',timeStyle:'short'})
const mean = samples => samples.length ? (samples.reduce((a,b)=>a+b,0)/60000/samples.length).toFixed(2).replace('.',',') : '—'
const formatHours = ms => {
  const mins = Math.max(0, Math.floor((Number(ms) || 0) / 60000))
  return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0')
}
const rankingNote = 'A média de avaliação reflete apenas a satisfação opcional informada pelos clientes e não representa avaliação de produtividade da equipe. Atendentes sem avaliações aparecem ao final.'

function buildRanking(state) {
  if (state?.me?.role !== 'admin' || !Array.isArray(state.ranking)) return null
  const rated = r => r.ratingAvg !== null && r.ratingAvg !== undefined && Number.isFinite(Number(r.ratingAvg))
  const sorted = [...state.ranking].sort((a, b) => {
    const ar = rated(a), br = rated(b)
    if (ar !== br) return ar ? -1 : 1
    if (ar && br && Number(b.ratingAvg) !== Number(a.ratingAvg)) return Number(b.ratingAvg) - Number(a.ratingAvg)
    const fin = (Number(b.finished) || 0) - (Number(a.finished) || 0)
    if (fin) return fin
    const cnt = (Number(b.ratingCount) || 0) - (Number(a.ratingCount) || 0)
    if (cnt) return cnt
    return String(a.name || a.userId || '').localeCompare(String(b.name || b.userId || ''), 'pt-BR')
  })
  let pos = 0
  const rows = sorted.map(r => {
    const has = rated(r)
    if (has) pos++
    return [
      has ? String(pos) : '—',
      r.name || r.userId || 'Usuário',
      has ? Number(r.ratingAvg).toFixed(2).replace('.', ',') : 'Sem nota',
      Number(r.ratingCount) || 0,
      Number(r.finished) || 0,
      formatHours(r.loggedMs)
    ]
  })
  return {
    title: 'Ranking de atendimento (admin)',
    note: rankingNote,
    heads: ['Posição', 'Atendente', 'Média', 'Avaliações', 'Finalizados', 'Horas logadas (HH:MM)'],
    rows
  }
}

let targetMinutes=15
function indicators({chats,users},target=targetMinutes) {
  const wait=[], service=[], pending=[], sectors=new Map()
  const staff=new Map(users.map(u=>[u.id,{name:u.name, count:0, chats:new Set(), closed:0}]))
  for (const c of chats) {
    sectors.set(c.sector,(sectors.get(c.sector)||0)+1)
    const messages=c.messages.filter(m=>Number.isSafeInteger(m.at) && (m.direction==='in'||(m.direction==='out' && !['failed','error','pending'].includes(m.status)))).sort((a,b)=>a.at-b.at)
    const start=messages.findIndex(m=>m.direction==='in')
    const first=messages[start]
    const reply=first && messages.find((m,i)=>i>start && m.direction==='out' && m.userId)
    if(reply) wait.push(reply.at-first.at)
    let awaiting=false
    for(const m of messages) {
      if(m.direction==='in') awaiting=true
      else if(m.userId) {
        awaiting=false
        if(!staff.has(m.userId)) staff.set(m.userId,{name:m.userId,count:0,chats:new Set(),closed:0})
        const user=staff.get(m.userId)
        user.count++
        user.chats.add(c.id)
      }
    }
    if(awaiting) pending.push(c)
    if(c.status==='closed') {
      if(staff.has(c.ownerId)) staff.get(c.ownerId).closed++
      if(reply && Number.isSafeInteger(c.closedAt) && c.closedAt>=reply.at) service.push(c.closedAt-reply.at)
    }
  }
  const within=wait.filter(ms=>ms<=target*60000).length
  return {pending, tables:[
    ['Atendimento',['Indicador','Valor'],[
      ['Conversas',chats.length],['Sem resposta',pending.length],
      ['TME · primeira resposta (min)',mean(wait)],['TMA · até o encerramento (min)',mean(service)],
      ['Encerradas com dados para TMA',service.length],
      ['Meta de primeira resposta (min)',target],['Respostas no prazo',within+' de '+wait.length],
      ['SLA de primeira resposta',wait.length?(100*within/wait.length).toFixed(1).replace('.',',')+'%':'—']
    ]],
    ['Volume por setor',['Setor','Conversas'],Array.from(sectors)],
    ['Produtividade',['Atendente','Conversas respondidas','Envios','Encerradas sob responsabilidade'],Array.from(staff.values(),u=>[u.name,u.chats.size,u.count,u.closed])],
    ['Sem resposta',['Contato','Setor','Protocolo'],pending.map(c=>[c.name||c.phone,c.sector,c.protocol])]
  ]}
}

function csv(rows) {
  return '\uFEFF'+rows.map(row=>row.map(value=>{
    const text=String(value??'')
    return '"'+(/^[\s\u0000-\u001f]*[=+@-]/.test(text)?"'":"")+text.replaceAll('"','""')+'"'
  }).join(';')).join('\r\n')
}

function report(root,state,openChat) {
  const {tables,pending}=indicators(state)
  const ranking=buildRanking(state)
  const notes='Conversas visíveis, em minutos corridos. TME e SLA consideram apenas a primeira entrada com resposta humana por conversa. O SLA mede a parcela respondida até a meta. TMA vai da primeira resposta ao encerramento registrado e exclui casos abertos ou sem datas válidas. Reaberturas contam como uma única conversa. Sem resposta indica uma entrada ainda sem retorno humano.'
  const date=format(Date.now())+' · Bahia'
  const rankingHtml=ranking?`<article class="nt-ranking"><h3>${esc(ranking.title)}</h3>
    <p class="nt-note">${esc(ranking.note)}</p>
    ${ranking.rows.length?`<table><thead><tr>${ranking.heads.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${ranking.rows.map(row=>`<tr>${row.map((v,k)=>`<td class="${k===1?'':'nt-num'}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'<p>Nenhum resultado.</p>'}</article>`:''
  root.innerHTML=`<header><h2>Relatórios</h2><button>Baixar CSV</button><button>Imprimir / PDF</button></header>
    <p>${date}</p>
    <form class="nt-sla"><label>Meta de SLA em minutos (nesta página)
    <input name="targetMinutes" type="number" min="1" step="1" max="525600" required value="${targetMinutes}"></label>
    <footer><button>Aplicar meta</button></footer></form>
    <p>${notes}</p>
    ${tables.map(([title,heads,rows],i)=>`<article><h3>${title}</h3>
    ${rows.length?`<table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((row,j)=>`<tr>${row.map((v,k)=>`<td>${i===3&&!k?`<button data-chat="${j}">${esc(v)}</button>`:esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'<p>Nenhum resultado.</p>'}</article>`).join('')}${rankingHtml}`
  const [download,print]=root.querySelectorAll('header button')
  root.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    targetMinutes=e.currentTarget.elements.targetMinutes.valueAsNumber
    report(root,state,openChat)
    root.querySelector('input').focus()
  }
  download.onclick=()=>{
    const extra=ranking?[[],[ranking.title],[ranking.note],ranking.heads,...ranking.rows]:[]
    const file=new Blob([csv([[date],[notes],...tables.flatMap(([name,heads,rows])=>[[],[name],heads,...rows]),...extra])],{type:'text/csv;charset=utf-8'})
    const a=document.createElement('a')
    a.href=URL.createObjectURL(file)
    a.download='atendimento-'+local(Date.now()).slice(0,10)+'.csv'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  print.onclick=()=>window.print()
  root.querySelectorAll('[data-chat]').forEach(b=>b.onclick=()=>openChat(pending[b.dataset.chat].id))
}

export function render(container,{state,act,openChat,view,chatId}) {
  if(!document.getElementById('nt-tools-css')) {
    const link=document.createElement('link')
    link.id='nt-tools-css'
    link.rel='stylesheet'
    link.href=new URL('./tools.css',import.meta.url).href
    document.head.append(link)
  }
  const root=document.createElement('section')
  root.className='nt-tools'
  container.replaceChildren(root)
  if(view==='relatorios') return report(root,state,openChat)
  const [title,type,steps]=views[view]
  const chats=state.chats
  const selected=chats.find(c=>c.id===chatId)
  root.innerHTML=`<header><h2>${title}</h2><button class="nt-primary" ${chats.length?'':'disabled'}>Novo registro</button></header>
    <p>Horário da Bahia · ${chats.length?'Selecione uma conversa para filtrar os registros.':'Abra uma conversa para começar.'}</p>
    <select aria-label="Filtrar por conversa"><option value="">Todas as conversas</option>${chats.map(c=>option(c.id,label(c),selected?.id)).join('')}</select>
    <div class="nt-editor"></div><p role="alert"></p><div class="nt-list"></div>`
  const filter=root.querySelector('select'), editor=root.querySelector('.nt-editor'), list=root.querySelector('.nt-list'), error=root.querySelector('[role=alert]')
  const statuses=current=>[...new Set([...steps,current].filter(Boolean))].map(s=>option(s,s,current)).join('')
  async function save(id,record,control) {
    control.disabled=true
    error.textContent=''
    try { await act({action:'record',chatId:id,record}) }
    catch(e) { error.textContent=e.message||'Não foi possível salvar.'; return false }
    finally { control.disabled=false }
    return true
  }
  function edit(chat,record={}) {
    const fixed=!!record.id
    const caption=type==='daje'?'Número da guia':type==='protesto'?'Título ou protocolo':'Título'
    editor.innerHTML=`<form><label>Conversa<select name="chat" required ${fixed?'disabled':''}><option value="">Escolha uma conversa</option>${chats.map(c=>option(c.id,label(c),chat?.id||filter.value)).join('')}</select></label>
      <label>${caption}<input name="title" required maxlength="120" value="${esc(record.title)}"></label>
      <label>${type==='agenda'?'Data e hora':'Prazo opcional'}<input type="datetime-local" name="due" ${type==='agenda'?'required':''} value="${local(record.dueAt)}"></label>
      <label>Situação<select name="status">${statuses(record.status)}</select></label>
      <label>Detalhes<textarea name="detail" maxlength="2000">${esc(record.detail)}</textarea></label>
      <footer><button type="submit" class="nt-primary">Salvar</button><button type="button">Cancelar</button></footer></form>`
    const form=editor.firstElementChild, f=form.elements
    form.querySelector('[type=button]').onclick=()=>editor.replaceChildren()
    f.namedItem('title').focus()
    form.onsubmit=async e=>{
      e.preventDefault()
      const title=f.namedItem('title').value.trim()
      if(!title) {error.textContent='Informe um título.'; return}
      const dueAt=f.due.value?Date.parse(f.due.value+'-03:00'):null
      if(dueAt!==null&&!Number.isFinite(dueAt)) {error.textContent='Confira a data.';return}
      await save(f.chat.value,{...record,type,title,detail:f.detail.value.trim(),dueAt,status:f.status.value},form.querySelector('[type=submit]'))
    }
  }
  root.querySelector('header button').onclick=()=>edit()
  function draw() {
    const items=chats.filter(c=>!filter.value||c.id===filter.value).flatMap(c=>c.records.filter(r=>r.type===type).map(r=>({c,r})))
      .sort((a,b)=>(a.r.dueAt??Infinity)-(b.r.dueAt??Infinity))
    const board=type==='pedido'
    list.classList.toggle('nt-board',board)
    list.replaceChildren()
    const groups=new Map(board?steps.map(s=>[s,[]]):[])
    for(const item of items) {
      const {status,dueAt}=item.r
      const key=board?status:dueAt==null?'Sem prazo':format(dueAt).split(',')[0].slice(0,10)
      if(!groups.has(key)) groups.set(key,[])
      groups.get(key).push(item)
    }
    if(!groups.size) list.textContent='Nenhum registro encontrado.'
    for(const [name,rows] of groups) {
      const group=document.createElement('div')
      group.innerHTML=`<h3>${esc(name)} · ${rows.length}</h3>`
      list.append(group)
      for(const {c,r} of rows) {
        const card=document.createElement('article')
        card.innerHTML=`<strong>${esc(r.title)}</strong><p>${esc(r.detail)}</p>
          ${r.dueAt==null?'':`<time>${format(r.dueAt)}</time>`}
          <button class="nt-link">Abrir conversa · ${esc(label(c))}</button>
          <footer><select aria-label="Situação de ${esc(r.title)}">${statuses(r.status)}</select><button>Editar</button></footer>`
        card.querySelector('.nt-link').onclick=()=>openChat(c.id)
        card.querySelector('footer button').onclick=()=>edit(c,r)
        const status=card.querySelector('select')
        status.onchange=async()=>{if(!await save(c.id,{...r,status:status.value},status)) status.value=r.status}
        group.append(card)
      }
    }
  }
  filter.onchange=()=>{editor.replaceChildren(); draw()}
  draw()
}
