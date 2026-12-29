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
const roleLabels = { admin: 'Administração', triagem: 'Triagem', notas: 'Notas', protesto: 'Protesto' }
const avatarPalettes = [
  ['#25344f', '#f4f7ff'],
  ['#8c3b19', '#fff4ed'],
  ['#165347', '#e9fbf5'],
  ['#5b336b', '#f8efff'],
  ['#7a5417', '#fff8e6'],
  ['#2d4d6b', '#eef6ff']
]

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function paletteIndex(seed) {
  let h = 0
  const s = String(seed || '')
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h % avatarPalettes.length
}

function buildRanking(state) {
  if (!Array.isArray(state?.ranking)) return null
  const usersById = new Map((Array.isArray(state.users) ? state.users : []).map(u => [u.id, u]))
  const activeOnly = state.ranking.filter(r => r.active !== false)
  const rated = r => r.ratingAvg !== null && r.ratingAvg !== undefined && Number.isFinite(Number(r.ratingAvg))
  const sorted = [...activeOnly].sort((a, b) => {
    const ar = rated(a), br = rated(b)
    if (ar !== br) return ar ? -1 : 1
    if (ar && br && Number(b.ratingAvg) !== Number(a.ratingAvg)) return Number(b.ratingAvg) - Number(a.ratingAvg)
    const fin = (Number(b.finished) || 0) - (Number(a.finished) || 0)
    if (fin) return fin
    const cnt = (Number(b.ratingCount) || 0) - (Number(a.ratingCount) || 0)
    if (cnt) return cnt
    const log = (Number(b.loggedMs) || 0) - (Number(a.loggedMs) || 0)
    if (log) return log
    return String(a.name || a.userId || '').localeCompare(String(b.name || b.userId || ''), 'pt-BR')
  })
  let pos = 0
  const items = sorted.map((r, index) => {
    const has = rated(r)
    if (has) pos++
    const u = usersById.get(r.userId)
    const name = r.name || u?.name || r.userId || 'Usuário'
    const jobTitle = String(r.jobTitle ?? u?.jobTitle ?? '').trim()
    const role = String(r.role ?? u?.role ?? '').trim()
    const ratingAvg = has ? Number(r.ratingAvg) : null
    const ratingCount = Number(r.ratingCount) || 0
    const finished = Number(r.finished) || 0
    const loggedMs = Number(r.loggedMs) || 0
    const hours = formatHours(loggedMs)
    const avgText = has ? ratingAvg.toFixed(2).replace('.', ',') : 'Sem nota'
    return {
      order: index + 1,
      rankLabel: has ? String(pos) : '—',
      rated: has,
      userId: r.userId || '',
      name,
      jobTitle,
      role,
      roleLabel: roleLabels[role] || '',
      isMe: !!state?.me?.id && r.userId === state.me.id,
      ratingAvg,
      avgText,
      ratingCount,
      finished,
      loggedMs,
      hours,
      initials: initialsOf(name),
      palette: avatarPalettes[paletteIndex(r.userId || name)]
    }
  })
  const rows = items.map(it => [
    it.rankLabel,
    it.name,
    it.avgText,
    it.ratingCount,
    it.finished,
    it.hours
  ])
  return {
    title: 'Ranking de atendimento',
    note: rankingNote,
    heads: ['Posição', 'Atendente', 'Média', 'Avaliações', 'Finalizados', 'Horas logadas (HH:MM)'],
    rows,
    items
  }
}

const mascotSvg = `<svg class="nt-rank-art nt-rank-mascot" viewBox="0 0 88 88" aria-hidden="true">
  <circle cx="44" cy="14" r="4" fill="#d9531e"/>
  <rect x="42" y="17" width="4" height="8" rx="2" fill="#2c241d"/>
  <rect x="26" y="24" width="36" height="26" rx="10" fill="#ea6b2c" stroke="#2c241d" stroke-width="2.5"/>
  <rect x="31" y="29" width="26" height="14" rx="5" fill="#1e2430"/>
  <circle cx="38" cy="36" r="3" fill="#ffd166"/>
  <circle cx="50" cy="36" r="3" fill="#ffd166"/>
  <path d="M40 46 Q44 49 48 46" fill="none" stroke="#2c241d" stroke-width="2" stroke-linecap="round"/>
  <rect x="30" y="52" width="28" height="20" rx="7" fill="#ea6b2c" stroke="#2c241d" stroke-width="2.5"/>
  <rect x="37" y="58" width="14" height="6" rx="3" fill="#ffd166"/>
  <path d="M30 57 L20 51" stroke="#2c241d" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M58 56 L70 43" stroke="#2c241d" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M64 31 H78 L75 43 C74 46 68 46 67 43 Z" fill="#f4b938" stroke="#2c241d" stroke-width="2"/>
  <path d="M64 34 C60 34 60 40 65 40 M78 34 C82 34 82 40 77 40" fill="none" stroke="#f4b938" stroke-width="2.2"/>
  <rect x="69" y="45" width="4" height="5" fill="#d99a1e"/>
  <rect x="34" y="72" width="7" height="9" rx="3" fill="#2c241d"/>
  <rect x="47" y="72" width="7" height="9" rx="3" fill="#2c241d"/>
</svg>`

const miniPodiumSvg = `<svg class="nt-rank-art nt-rank-mini" viewBox="0 0 116 74" aria-hidden="true">
  <rect x="8" y="42" width="28" height="24" rx="4" fill="#cb9969" stroke="#2c241d" stroke-width="2"/>
  <rect x="40" y="24" width="36" height="42" rx="4" fill="#ea6b2c" stroke="#2c241d" stroke-width="2"/>
  <rect x="80" y="48" width="28" height="18" rx="4" fill="#c79565" stroke="#2c241d" stroke-width="2"/>
  <text x="22" y="59" text-anchor="middle" font-size="13" font-weight="800" fill="#2c241d">2</text>
  <text x="58" y="50" text-anchor="middle" font-size="16" font-weight="800" fill="#2c241d">1</text>
  <text x="94" y="61" text-anchor="middle" font-size="12" font-weight="800" fill="#2c241d">3</text>
  <circle cx="22" cy="31" r="7" fill="#1d8a68" stroke="#2c241d" stroke-width="2"/>
  <rect x="49" y="10" width="18" height="10" rx="3" fill="#f4b938" stroke="#2c241d" stroke-width="2"/>
  <rect x="87" y="34" width="14" height="10" rx="3" fill="#d99a5b" stroke="#2c241d" stroke-width="2"/>
</svg>`

let rankingPage = 1

function renderRanking(root, state) {
  const ranking = buildRanking(state)
  root.classList.add('nt-ranking-view')
  if (!ranking) {
    root.innerHTML = `<div class="nt-rank-stage"><div class="nt-rank-empty"><h2>Ranking</h2><p>Ranking indisponível nesta versão do servidor.</p></div></div>`
    return
  }
  const items = ranking.items
  const pageSize = 10
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  if (rankingPage > totalPages) rankingPage = totalPages
  if (rankingPage < 1) rankingPage = 1
  const start = (rankingPage - 1) * pageSize
  const visible = items.slice(start, start + pageSize)
  const date = format(Date.now()) + ' · Bahia'

  const podiumSlot = (item, place) => {
    const cls = `nt-podium-slot p${place}`
    if (!item) {
      return `<div class="${cls} empty-slot">
        <div class="nt-podium-person">
          <div class="nt-rank-avatar placeholder" aria-hidden="true">—</div>
          <strong class="nt-podium-name">Em aberto</strong>
          <small class="nt-podium-stat">Aguardando</small>
        </div>
        <div class="nt-podium-block"><span>${place}</span></div>
      </div>`
    }
    const [bg, fg] = item.palette
    const stat = item.rated
      ? `★ ${item.avgText} · ${item.ratingCount} ${item.ratingCount === 1 ? 'avaliação' : 'avaliações'}`
      : `${item.finished} ${item.finished === 1 ? 'atendimento' : 'atendimentos'}`
    const crown = place === 1 ? '<span class="nt-crown" aria-hidden="true">★</span>' : ''
    return `<div class="${cls}${item.isMe ? ' is-me' : ''}">
      <div class="nt-podium-person">
        <div class="nt-rank-avatar" style="background:${bg};color:${fg}" aria-hidden="true">${crown}${esc(item.initials)}</div>
        <strong class="nt-podium-name" title="${esc(item.name)}">${esc(item.name)}</strong>
        <small class="nt-podium-stat">${esc(stat)}</small>
      </div>
      <div class="nt-podium-block" aria-label="${place}º lugar"><span>${place}</span></div>
    </div>`
  }

  const rowHtml = item => {
    const [bg, fg] = item.palette
    const roleDesc = [item.jobTitle, item.roleLabel].filter(Boolean).join(' · ')
    const subParts = [
      roleDesc || 'Equipe Notare',
      `${item.finished} ${item.finished === 1 ? 'finalizado' : 'finalizados'}`,
      `${item.hours} online`
    ]
    const primaryScore = item.rated ? `★ ${item.avgText}` : 'Sem nota'
    const secondaryScore = item.rated
      ? `${item.ratingCount} ${item.ratingCount === 1 ? 'avaliação' : 'avaliações'}`
      : (item.finished > 0 ? 'sem avaliações' : 'novo')
    return `<li class="nt-rank-row${item.isMe ? ' is-me' : ''}">
      <span class="nt-rank-pos">${esc(String(item.order))}</span>
      <span class="nt-rank-avatar sm" style="background:${bg};color:${fg}" aria-hidden="true">${esc(item.initials)}</span>
      <div class="nt-rank-info">
        <div class="nt-rank-name-line"><strong>${esc(item.name)}</strong>${item.isMe ? '<span class="nt-me-pill">Você</span>' : ''}</div>
        <small>${esc(subParts.join(' · '))}</small>
      </div>
      <div class="nt-rank-metrics">
        <strong>${esc(primaryScore)}</strong>
        <small>${esc(secondaryScore)}</small>
      </div>
    </li>`
  }

  const pagerHtml = totalPages > 1
    ? `<div class="nt-rank-pager">
        <button type="button" data-rank-page="${rankingPage - 1}" ${rankingPage <= 1 ? 'disabled' : ''}>← Anterior</button>
        <span>${rankingPage} de ${totalPages}</span>
        <button type="button" data-rank-page="${rankingPage + 1}" ${rankingPage >= totalPages ? 'disabled' : ''}>Próxima →</button>
      </div>`
    : `<div class="nt-rank-pager"><span>1 de 1</span></div>`

  root.innerHTML = `<div class="nt-rank-stage">
    <div class="nt-rank-lamps" aria-hidden="true">
      <div class="nt-lamp"><span class="nt-lamp-cord"></span><span class="nt-lamp-dome"></span><span class="nt-lamp-glow"></span></div>
      <div class="nt-lamp"><span class="nt-lamp-cord"></span><span class="nt-lamp-dome"></span><span class="nt-lamp-glow"></span></div>
    </div>
    <header class="nt-rank-hero">
      ${mascotSvg}
      <div class="nt-rank-heading">
        <h2>Ranking</h2>
        <div class="nt-rank-subrow">
          <p class="nt-rank-sub">Atualizado ao vivo · ${items.length} ${items.length === 1 ? 'atendente' : 'atendentes'} · Tabelionato Notare</p>
          <div class="nt-rank-actions">
            <button type="button" class="nt-rank-btn primary" data-rank-export="csv">Baixar CSV</button>
            <button type="button" class="nt-rank-btn" data-rank-export="print">Imprimir / PDF</button>
          </div>
        </div>
      </div>
      ${miniPodiumSvg}
    </header>
    <section class="nt-podium" aria-label="Pódio dos três primeiros colocados">
      ${podiumSlot(items[1], 2)}
      ${podiumSlot(items[0], 1)}
      ${podiumSlot(items[2], 3)}
    </section>
    <section class="nt-rank-card" aria-label="Classificação geral da equipe">
      ${visible.length ? `<ol class="nt-rank-list">${visible.map(rowHtml).join('')}</ol>` : '<p class="nt-rank-none">Nenhum atendente registrado ainda.</p>'}
    </section>
    ${pagerHtml}
    <p class="nt-rank-footnote">${esc(ranking.note)}</p>
  </div>`

  root.querySelector('[data-rank-export="csv"]')?.addEventListener('click', () => {
    const file = new Blob([csv([[date], [ranking.title], [ranking.note], ranking.heads, ...ranking.rows])], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = 'ranking-' + local(Date.now()).slice(0, 10) + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  })
  root.querySelector('[data-rank-export="print"]')?.addEventListener('click', () => window.print())
  root.querySelectorAll('[data-rank-page]').forEach(b => {
    b.onclick = () => {
      rankingPage = Number(b.dataset.rankPage) || 1
      renderRanking(root, state)
    }
  })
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
    if(awaiting && c.status!=='closed') pending.push(c)
    if(c.status==='closed') {
      const closedOwner=c.ownerId||c.protocols?.at(-1)?.ownerId
      if(closedOwner && staff.has(closedOwner)) staff.get(closedOwner).closed++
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

function report(root,state,openChat,navigate) {
  const {tables,pending}=indicators(state)
  const ranking=buildRanking(state)
  const notes='Conversas visíveis, em minutos corridos. TME e SLA consideram apenas a primeira entrada com resposta humana por conversa. O SLA mede a parcela respondida até a meta. TMA vai da primeira resposta ao encerramento registrado e exclui casos abertos ou sem datas válidas. Reaberturas contam como uma única conversa. Sem resposta indica uma entrada ainda sem retorno humano.'
  const date=format(Date.now())+' · Bahia'
  const rankingHtml=ranking?`<article class="nt-ranking"><div class="nt-ranking-head"><h3>${esc(ranking.title)}</h3>${navigate?'<button type="button" class="nt-link" data-open-ranking="1">Abrir pódio completo →</button>':''}</div>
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
    const val=e.currentTarget.elements.targetMinutes.valueAsNumber
    if(!Number.isFinite(val)||val<1||val>525600)return
    targetMinutes=Math.round(val)
    report(root,state,openChat,navigate)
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
  root.querySelector('[data-open-ranking]')?.addEventListener('click',()=>navigate('ranking'))
}

export function render(container,{state,act,openChat,view,chatId,navigate}) {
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
  if(view==='ranking') return renderRanking(root,state)
  if(view==='relatorios') return report(root,state,openChat,navigate)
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
