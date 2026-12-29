/* Notare · Painel Inicial e Ranking da Equipe · Henrique (@PoxaRicky) · MIT */

const esc = value => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;')

const localIso = ms => ms == null ? '' : new Date(ms - 10800000).toISOString().slice(0, 16)

const formatDateTime = ms => new Date(ms).toLocaleString('pt-BR', {
  timeZone: 'America/Bahia',
  dateStyle: 'short',
  timeStyle: 'short'
})

const formatDayStamp = ms => {
  try {
    const d = new Date(ms)
    const day = d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Bahia',
      weekday: 'short',
      day: '2-digit',
      month: 'short'
    }).replace(/\.$/, '')
    const time = d.toLocaleTimeString('pt-BR', {
      timeZone: 'America/Bahia',
      hour: '2-digit',
      minute: '2-digit'
    })
    return `${day} · ${time}`
  } catch {
    return formatDateTime(ms)
  }
}

export function formatHours(ms) {
  const mins = Math.max(0, Math.floor((Number(ms) || 0) / 60000))
  return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0')
}

export function csv(rows) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    const text = String(value ?? '')
    return '"' + (/^[\s\u0000-\u001f]*[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"'
  }).join(';')).join('\r\n')
}

const RANKING_NOTE = 'A média de avaliação reflete apenas a satisfação opcional informada pelos clientes e não representa avaliação de produtividade da equipe.'
function sectorLabels(state) {
  const sectors = Array.isArray(state?.sectors) ? state.sectors : [
    { id: 'triagem', label: 'Triagem' },
    { id: 'notas', label: 'Notas' },
    { id: 'protesto', label: 'Protesto' }
  ]
  return new Map(sectors.map(({ id, label }) => [id, label || id]))
}

function sectorIds(user) {
  return user.sectors?.length ? user.sectors : [user.role].filter(Boolean)
}

function roleLabel(user, labels) {
  return user.role === 'admin' ? 'Administração' : sectorIds(user).map(id => labels.get(id) || id).join(' · ')
}

const priorityOf = c => ['urgent', 'legal'].includes(c.priority) ? c.priority : 'normal'
const SORT_TABS = [
  ['rating', 'Avaliação'],
  ['finished', 'Finalizados'],
  ['hours', 'Horas online']
]
const OVERDUE_MS = 15 * 60000

const AVATAR_PALETTES = [
  ['#126655', '#f3fbf8'],
  ['#253c56', '#f2f7fd'],
  ['#5b4636', '#faf5ef'],
  ['#334155', '#f4f7fb'],
  ['#27584d', '#eefaf6'],
  ['#4e3d5c', '#f7f3fb']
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
  return h % AVATAR_PALETTES.length
}

function safeAvatarUrl(raw) {
  if (typeof raw !== 'string') return null
  const s = raw.trim()
  if (!s || !/^\/(?!\/)[^\\\s"'<>]+$/.test(s)) return null
  return s
}

function avatarImgHtml(url) {
  return url ? `<img class="nt-avatar-img" src="${esc(url)}" alt="" loading="lazy">` : ''
}

function bindAvatarFallbacks(root) {
  root.querySelectorAll('img.nt-avatar-img').forEach(img => {
    const drop = () => img.remove()
    img.addEventListener('error', drop, { once: true })
    if (img.complete && img.naturalWidth === 0) drop()
  })
}

function formatRelativeWait(ms) {
  const safe = Math.max(0, Number(ms) || 0)
  const mins = Math.floor(safe / 60000)
  if (mins < 1) return 'agora'
  if (mins < 60) return `há ${mins} min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `há ${hours} h`
  const days = Math.floor(hours / 24)
  return `há ${days} d`
}

function getOrderedNonNotes(chat) {
  const raw = Array.isArray(chat?.messages) ? chat.messages : []
  const list = []
  for (let i = 0; i < raw.length; i++) {
    const m = raw[i]
    if (!m || m.direction === 'note') continue
    if (m.direction === 'out' && (m.status === 'failed' || m.status === 'error')) continue
    list.push({ m, i, at: Number.isFinite(Number(m.at)) ? Number(m.at) : null })
  }
  list.sort((a, b) => {
    if (a.at !== null && b.at !== null && a.at !== b.at) return a.at - b.at
    return a.i - b.i
  })
  return list.map(entry => entry.m)
}

function previewOf(chat, lastMsg) {
  if (lastMsg) {
    if (lastMsg.deletedAt) return 'Mensagem apagada'
    const text = String(lastMsg.text || '').trim().replace(/\s+/g, ' ')
    if (text) return text
    const mediaName = String(lastMsg.media?.name || '').trim()
    if (mediaName) return `Anexo · ${mediaName}`
    if (lastMsg.kind) return `Mídia (${lastMsg.kind})`
  }
  const svc = String(chat?.service || '').trim()
  if (svc) return svc
  return String(chat?.phone || 'Sem prévia')
}

export function buildRanking(state, sortBy = 'rating') {
  if (!Array.isArray(state?.ranking)) return null
  const labels = sectorLabels(state)
  const mode = sortBy === 'finished' || sortBy === 'hours' ? sortBy : 'rating'
  const usersById = new Map((Array.isArray(state.users) ? state.users : []).map(u => [u.id, u]))
  const activeOnly = state.ranking.filter(r => r && r.active !== false)
  const isRated = r => r.ratingAvg !== null && r.ratingAvg !== undefined && Number.isFinite(Number(r.ratingAvg))

  const compareRating = (a, b) => {
    const ar = isRated(a), br = isRated(b)
    if (ar !== br) return ar ? -1 : 1
    if (ar && br && Number(b.ratingAvg) !== Number(a.ratingAvg)) return Number(b.ratingAvg) - Number(a.ratingAvg)
    return 0
  }

  const sorted = [...activeOnly].sort((a, b) => {
    if (mode === 'finished') {
      const fin = (Number(b.finished) || 0) - (Number(a.finished) || 0)
      if (fin) return fin
      const rt = compareRating(a, b)
      if (rt) return rt
      const cnt = (Number(b.ratingCount) || 0) - (Number(a.ratingCount) || 0)
      if (cnt) return cnt
      const log = (Number(b.loggedMs) || 0) - (Number(a.loggedMs) || 0)
      if (log) return log
    } else if (mode === 'hours') {
      const log = (Number(b.loggedMs) || 0) - (Number(a.loggedMs) || 0)
      if (log) return log
      const fin = (Number(b.finished) || 0) - (Number(a.finished) || 0)
      if (fin) return fin
      const rt = compareRating(a, b)
      if (rt) return rt
    } else {
      const rt = compareRating(a, b)
      if (rt) return rt
      const fin = (Number(b.finished) || 0) - (Number(a.finished) || 0)
      if (fin) return fin
      const cnt = (Number(b.ratingCount) || 0) - (Number(a.ratingCount) || 0)
      if (cnt) return cnt
      const log = (Number(b.loggedMs) || 0) - (Number(a.loggedMs) || 0)
      if (log) return log
    }
    return String(a.name || a.userId || '').localeCompare(String(b.name || b.userId || ''), 'pt-BR')
  })

  let ratedPos = 0
  let totalFinished = 0
  let totalRatings = 0
  let weightedSum = 0
  let simpleSum = 0
  let simpleCount = 0

  const items = sorted.map((r, index) => {
    const has = isRated(r)
    if (has) ratedPos++
    const u = usersById.get(r.userId)
    const name = String(r.name || u?.name || r.userId || 'Usuário').trim()
    const jobTitle = String(r.jobTitle ?? u?.jobTitle ?? '').trim()
    const role = String(r.role ?? u?.role ?? '').trim()
    const ratingAvg = has ? Number(r.ratingAvg) : null
    const ratingCount = Math.max(0, Number(r.ratingCount) || 0)
    const finished = Math.max(0, Number(r.finished) || 0)
    const loggedMs = Math.max(0, Number(r.loggedMs) || 0)
    const hours = formatHours(loggedMs)
    const avgText = has ? ratingAvg.toFixed(2).replace('.', ',') : 'Sem nota'

    totalFinished += finished
    totalRatings += ratingCount
    if (has) {
      if (ratingCount > 0) weightedSum += ratingAvg * ratingCount
      simpleSum += ratingAvg
      simpleCount++
    }

    return {
      order: index + 1,
      rankLabel: mode === 'rating' ? (has ? String(ratedPos) : '—') : String(index + 1),
      rated: has,
      userId: String(r.userId || ''),
      name,
      jobTitle,
      role,
      roleLabel: roleLabel({ role, sectors: u?.sectors ?? r.sectors }, labels),
      online: u?.online ?? r.online,
      availability: u?.availability ?? r.availability,
      openChats: u?.openChats ?? r.openChats,
      isMe: !!state?.me?.id && r.userId === state.me.id,
      ratingAvg,
      avgText,
      ratingCount,
      finished,
      loggedMs,
      hours,
      initials: initialsOf(name),
      palette: AVATAR_PALETTES[paletteIndex(r.userId || name)],
      avatarUrl: safeAvatarUrl(r.avatarUrl ?? u?.avatarUrl ?? null)
    }
  })

  const overallAvg = totalRatings > 0 && weightedSum > 0
    ? weightedSum / totalRatings
    : (simpleCount > 0 ? simpleSum / simpleCount : null)
  const overallAvgText = overallAvg !== null ? overallAvg.toFixed(2).replace('.', ',') : '—'

  const rows = items.map(it => [
    it.rankLabel,
    it.name,
    it.avgText,
    it.ratingCount,
    it.finished,
    it.hours
  ])

  return {
    title: 'Ranking da equipe',
    note: RANKING_NOTE,
    sortBy: mode,
    heads: ['Posição', 'Atendente', 'Média', 'Avaliações', 'Finalizados', 'Horas online (HH:MM)'],
    rows,
    items,
    totalUsers: items.length,
    totalFinished,
    totalRatings,
    overallAvg,
    overallAvgText,
    myRank: items.find(it => it.isMe) || null
  }
}

function buildSupervision(users, chats, labels, now) {
  const statuses = { available: 'Disponível', pause: 'Em pausa', lunch: 'Almoço', offline: 'Offline' }
  const team = users.map(u => {
    const availability = ['pause', 'lunch'].includes(u.availability) ? u.availability : 'available'
    const statusKind = u.online ? availability : 'offline'
    const name = u.name || u.id
    return {
      id: u.id, name, jobTitle: u.jobTitle || '', initials: initialsOf(name),
      palette: AVATAR_PALETTES[paletteIndex(u.id)], avatarUrl: safeAvatarUrl(u.avatarUrl),
      sectorsLabels: roleLabel(u, labels), online: !!u.online, availability,
      availabilityLabel: statuses[statusKind], statusKind,
      openChats: u.openChats ?? 0, pendingTransfers: u.pendingTransfers ?? 0
    }
  }).sort((a, b) => b.openChats - a.openChats || b.online - a.online || a.name.localeCompare(b.name, 'pt-BR'))
  const names = new Map(team.map(u => [u.id, u.name]))
  const pendingTransfers = chats.filter(c => c.transferPending === true).map(c => {
    const waitMs = Math.max(0, now - (c.transferAt || c.updatedAt || now))
    return {
      id: c.id, name: c.name || c.phone || 'Contato', phone: c.phone || '',
      sector: c.sector, sectorLabel: labels.get(c.sector) || c.sector,
      pendingOwnerId: c.pendingOwnerId || null, pendingOwnerName: names.get(c.pendingOwnerId) || 'Fila do setor',
      waitMs, waitText: formatRelativeWait(waitMs), transferNote: c.transferNote || '', priority: priorityOf(c)
    }
  }).sort((a, b) => b.waitMs - a.waitMs)
  return { team, pendingTransfers }
}

export function buildDashboard(state, now = Date.now()) {
  const safeNow = Number.isFinite(Number(now)) ? Number(now) : Date.now()
  const me = state?.me || {}
  const chats = Array.isArray(state?.chats) ? state.chats : []
  const users = Array.isArray(state?.users) ? state.users : []
  const waStatusRaw = String(state?.wa?.status || 'offline')
  const waStatus = waStatusRaw === 'online' || waStatusRaw === 'connecting' ? waStatusRaw : 'offline'
  const waLabel = waStatus === 'online'
    ? 'WhatsApp online'
    : waStatus === 'connecting'
      ? 'Conectando…'
      : 'Desconectado'

  const fullName = String(me.name || '').trim()
  const firstName = fullName.split(/\s+/)[0] || 'equipe'
  const labels = sectorLabels(state)
  const subtitle = [String(me.jobTitle || '').trim(), roleLabel(me, labels)].filter(Boolean).join(' · ') || 'Equipe Notare'

  const openChats = chats.filter(c => c && c.status !== 'closed')
  const closedCount = chats.length - openChats.length

  let awaitingReply = 0
  let overdueCount = 0
  let queueFree = 0
  let mine = 0
  let pendingForMe = 0

  for (const c of openChats) {
    const id = c.sector || 'triagem'
    if (!labels.has(id)) labels.set(id, id)
  }
  const sectorStats = new Map([...labels].map(([id, label]) => [id, { id, label, open: 0, queue: 0, awaiting: 0 }]))
  const attentionCandidates = []

  for (const c of openChats) {
    const nonNotes = getOrderedNonNotes(c)
    const lastMsg = nonNotes.length ? nonNotes[nonNotes.length - 1] : null
    const isAwaiting = c.awaitingReply ?? (lastMsg?.direction === 'in')
    const isQueue = !c.ownerId && !c.pendingOwnerId
    const isPendingMe = !!me.id && !!c.transferPending && c.pendingOwnerId === me.id
    const isMine = !!me.id && (c.ownerId === me.id || isPendingMe)

    let waitSince = Number.isFinite(Number(c.updatedAt)) ? Number(c.updatedAt) : safeNow
    if (Number.isFinite(c.waitingSince)) {
      waitSince = c.waitingSince
    } else if (isAwaiting) {
      let idx = nonNotes.length - 1
      while (idx > 0 && nonNotes[idx - 1].direction === 'in') idx--
      const firstUnanswered = nonNotes[idx]
      if (Number.isFinite(Number(firstUnanswered?.at))) waitSince = Number(firstUnanswered.at)
      else if (Number.isFinite(Number(lastMsg?.at))) waitSince = Number(lastMsg.at)
    } else if (Number.isFinite(Number(lastMsg?.at))) {
      waitSince = Number(lastMsg.at)
    }

    const waitMs = Math.max(0, safeNow - waitSince)
    const overdue = isAwaiting && waitMs >= OVERDUE_MS

    if (isAwaiting) awaitingReply++
    if (overdue) overdueCount++
    if (isQueue) queueFree++
    if (isMine) mine++
    if (isPendingMe) pendingForMe++

    const secKey = c.sector || 'triagem'
    const secEntry = sectorStats.get(secKey)
    secEntry.open++
    if (isQueue) secEntry.queue++
    if (isAwaiting) secEntry.awaiting++

    const priority = priorityOf(c)
    let reason = ''
    let reasonKind = ''
    if (isPendingMe) {
      reason = 'Aceite pendente'
      reasonKind = 'pending'
    } else if (isAwaiting) {
      reason = 'Sem resposta'
      reasonKind = 'awaiting'
    } else if (isQueue) {
      reason = 'Na fila'
      reasonKind = 'queue'
    }

    if (reason || priority !== 'normal') {
      attentionCandidates.push({
        id: String(c.id || ''),
        name: String(c.name || c.phone || c.id || 'Contato').trim(),
        phone: String(c.phone || ''),
        sector: secKey,
        sectorLabel: secEntry.label,
        transferNote: c.transferNote || '',
        service: String(c.service || '').trim(),
        priority,
        reason,
        reasonKind,
        waitMs,
        waitText: formatRelativeWait(waitMs),
        overdue,
        preview: previewOf(c, lastMsg)
      })
    }
  }

  const order = item => item.reasonKind === 'pending' ? 0
    : item.priority === 'urgent' ? 1 : item.priority === 'legal' ? 2
      : item.reasonKind === 'awaiting' ? 3 : 4
  attentionCandidates.sort((a, b) => {
    if (order(a) !== order(b)) return order(a) - order(b)
    if (b.waitMs !== a.waitMs) return b.waitMs - a.waitMs
    return a.name.localeCompare(b.name, 'pt-BR')
  })

  const sectors = Array.from(sectorStats.values()).map(s => ({
    ...s,
    pct: openChats.length > 0 ? Math.round((s.open / openChats.length) * 100) : 0
  }))

  const ranking = buildRanking(state, 'rating')
  const hasRanking = !!ranking
  const activeUsers = users.filter(u => u && u.active !== false)
  const activeStaff = activeUsers.length || (ranking ? ranking.totalUsers : 0)

  const hasFlow = typeof state?.settings?.flowEnabled === 'boolean'
  const flowEnabled = !!state?.settings?.flowEnabled
  const meUser = users.find(u => u && u.id === me.id)
  const myAvatarUrl = safeAvatarUrl(me.avatarUrl ?? meUser?.avatarUrl ?? null)

  return {
    greeting: `Olá, ${firstName}`,
    firstName,
    subtitle,
    myInitials: initialsOf(fullName || firstName),
    myPalette: AVATAR_PALETTES[paletteIndex(me.id || fullName)],
    myAvatarUrl,
    dayStamp: formatDayStamp(safeNow),
    waStatus,
    waLabel,
    metrics: {
      awaitingReply,
      overdueCount,
      hasOverdueWait: overdueCount > 0,
      queueFree,
      mine,
      pendingForMe,
      satisfactionAvg: ranking ? ranking.overallAvg : null,
      satisfactionText: ranking ? ranking.overallAvgText : '—',
      ratingCount: ranking ? ranking.totalRatings : 0,
      finishedTotal: ranking ? ranking.totalFinished : closedCount,
      openTotal: openChats.length
    },
    attention: attentionCandidates.slice(0, 8),
    totalAttention: attentionCandidates.length,
    sectors,
    activeStaff,
    hasRanking,
    topRanking: ranking ? ranking.items.slice(0, 3) : [],
    myRank: ranking ? ranking.myRank : null,
    isAdmin: me.role === 'admin',
    ...(me.role === 'admin' ? { supervision: buildSupervision(activeUsers, openChats, labels, safeNow) } : {}),
    automation: {
      available: hasFlow,
      enabled: flowEnabled,
      label: flowEnabled ? 'Automação ativa' : 'Desligada'
    }
  }
}

const CROWN_SVG = `<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M2 12.5h12l1-7-3.6 2.7L8 3.2 4.6 8.2 1 5.5z" fill="currentColor"/></svg>`
const CHECK_SVG = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.3 2.3 4.7-5.1"/></svg>`

let rankingPage = 1
let rankingSort = 'rating'

function podiumStatText(item, sortBy) {
  if (sortBy === 'finished') {
    const fin = `${item.finished} ${item.finished === 1 ? 'finalizado' : 'finalizados'}`
    return item.rated ? `${fin} · ★ ${item.avgText}` : fin
  }
  if (sortBy === 'hours') {
    return `${item.hours} online`
  }
  return item.rated
    ? `★ ${item.avgText} · ${item.ratingCount} ${item.ratingCount === 1 ? 'aval.' : 'aval.'}`
    : `${item.finished} ${item.finished === 1 ? 'atend.' : 'atend.'}`
}

function rowScorePair(item, sortBy) {
  if (sortBy === 'finished') {
    return [
      `${item.finished} ${item.finished === 1 ? 'finalizado' : 'finalizados'}`,
      item.rated ? `★ ${item.avgText}` : `${item.hours} online`
    ]
  }
  if (sortBy === 'hours') {
    return [
      `${item.hours} online`,
      `${item.finished} ${item.finished === 1 ? 'finalizado' : 'finalizados'}`
    ]
  }
  return [
    item.rated ? `★ ${item.avgText}` : 'Sem nota',
    item.rated
      ? `${item.ratingCount} ${item.ratingCount === 1 ? 'avaliação' : 'avaliações'}`
      : (item.finished > 0 ? 'sem avaliações' : 'novo')
  ]
}

function renderRanking(root, state) {
  const ranking = buildRanking(state, rankingSort)
  root.classList.remove('nt-dashboard-view')
  root.classList.add('nt-ranking-view')

  if (!ranking) {
    root.innerHTML = `<div class="nt-rank-stage"><div class="nt-rank-empty"><h2>Ranking da equipe</h2><p>Ranking indisponível nesta versão do servidor.</p></div></div>`
    return
  }

  const items = ranking.items
  const pageSize = 10
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  if (rankingPage > totalPages) rankingPage = totalPages
  if (rankingPage < 1) rankingPage = 1
  const start = (rankingPage - 1) * pageSize
  const visible = items.slice(start, start + pageSize)
  const stamp = formatDateTime(Date.now()) + ' · Bahia'

  const podiumSlot = (item, place) => {
    const cls = `nt-podium-slot p${place}`
    if (!item) {
      return `<div class="${cls} empty-slot">
        <div class="nt-podium-person">
          <div class="nt-rank-avatar placeholder" aria-hidden="true">—</div>
          <strong class="nt-podium-name">Em aberto</strong>
          <small class="nt-podium-stat">Aguardando</small>
        </div>
        <div class="nt-podium-block" aria-label="${place}º lugar"><span>${place}</span></div>
      </div>`
    }
    const [bg, fg] = item.palette
    const stat = podiumStatText(item, ranking.sortBy)
    const crown = place === 1 ? `<span class="nt-crown" aria-hidden="true">${CROWN_SVG}</span>` : ''
    return `<div class="${cls}${item.isMe ? ' is-me' : ''}">
      <div class="nt-podium-person">
        <div class="nt-rank-avatar" style="background:${bg};color:${fg}" aria-hidden="true">${esc(item.initials)}${avatarImgHtml(item.avatarUrl)}${crown}</div>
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
    const [primaryScore, secondaryScore] = rowScorePair(item, ranking.sortBy)
    return `<li class="nt-rank-row${item.isMe ? ' is-me' : ''}">
      <span class="nt-rank-pos">${esc(String(item.order))}</span>
      <span class="nt-rank-avatar sm" style="background:${bg};color:${fg}" aria-hidden="true">${esc(item.initials)}${avatarImgHtml(item.avatarUrl)}</span>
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

  const tabsHtml = SORT_TABS.map(([id, label]) =>
    `<button type="button" role="tab" class="nt-tab${ranking.sortBy === id ? ' is-active' : ''}" aria-selected="${ranking.sortBy === id ? 'true' : 'false'}" data-rank-sort="${id}">${esc(label)}</button>`
  ).join('')

  const pagerHtml = totalPages > 1
    ? `<div class="nt-rank-pager">
        <button type="button" class="nt-btn sm" data-rank-page="${rankingPage - 1}" ${rankingPage <= 1 ? 'disabled' : ''}>← Anterior</button>
        <span class="nt-num">${rankingPage} de ${totalPages}</span>
        <button type="button" class="nt-btn sm" data-rank-page="${rankingPage + 1}" ${rankingPage >= totalPages ? 'disabled' : ''}>Próxima →</button>
      </div>`
    : `<div class="nt-rank-pager"><span class="nt-num">1 de 1</span></div>`

  root.innerHTML = `<div class="nt-rank-stage">
    <div class="nt-rank-wrap">
      <header class="nt-rank-header">
        <div class="nt-rank-title-row">
          <div class="nt-rank-title-block">
            <span class="nt-eyebrow">TABELIONATO DE NOTAS · RANKING</span>
            <div class="nt-rank-heading-line">
              <h2>Ranking da equipe</h2>
              <span class="nt-live-pill"><span class="nt-dot" aria-hidden="true"></span>${items.length} ${items.length === 1 ? 'ativo' : 'ativos'}</span>
            </div>
          </div>
          <div class="nt-rank-actions">
            <button type="button" class="nt-btn sm" data-rank-export="csv">Baixar CSV</button>
            <button type="button" class="nt-btn sm" data-rank-export="print">Imprimir / PDF</button>
          </div>
        </div>
        <div class="nt-rank-tabs" role="tablist" aria-label="Ordenar ranking por">${tabsHtml}</div>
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
    </div>
  </div>`

  root.querySelectorAll('[data-rank-sort]').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.rankSort
      if (next && next !== rankingSort) {
        rankingSort = next
        rankingPage = 1
        renderRanking(root, state)
      }
    })
  })

  root.querySelector('[data-rank-export="csv"]')?.addEventListener('click', () => {
    const file = new Blob(
      [csv([[stamp], [ranking.title], [ranking.note], ranking.heads, ...ranking.rows])],
      { type: 'text/csv;charset=utf-8' }
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = 'ranking-' + localIso(Date.now()).slice(0, 10) + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  })

  root.querySelector('[data-rank-export="print"]')?.addEventListener('click', () => window.print())

  root.querySelectorAll('[data-rank-page]').forEach(b => {
    b.addEventListener('click', () => {
      rankingPage = Number(b.dataset.rankPage) || 1
      renderRanking(root, state)
    })
  })

  bindAvatarFallbacks(root)
}

function priorityPill(priority) {
  if (priority === 'normal') return ''
  return `<span class="nt-badge nt-${priority}">${priority === 'urgent' ? 'Urgente' : 'Prioridade legal'}</span>`
}

function supervisionHtml({ team, pendingTransfers }) {
  return `<section class="nt-panel nt-sup-card" aria-label="Supervisão ao vivo">
    <div class="nt-panel-head"><h3>Supervisão ao vivo</h3><span class="nt-live-tag">Equipe agora</span></div>
    <div class="nt-sup-team">${team.map(u => `
      <div class="nt-sup-person">
        <span class="nt-rank-avatar xs" aria-hidden="true">${esc(u.initials)}${avatarImgHtml(u.avatarUrl)}</span>
        <div class="nt-sup-info">
          <strong title="${esc([u.name, u.jobTitle, u.sectorsLabels].filter(Boolean).join(' · '))}">${esc(u.name)}</strong>
          <span><i class="status-dot ${u.statusKind}" aria-hidden="true"></i>${u.availabilityLabel}</span>
        </div>
        <div class="nt-sup-load nt-num">
          <span>${u.openChats} ${u.openChats === 1 ? 'aberto' : 'abertos'}</span>
          <span>${u.pendingTransfers} ${u.pendingTransfers === 1 ? 'pendente' : 'pendentes'}</span>
        </div>
      </div>`).join('')}</div>
    <h4>Transferências aguardando aceite <span class="nt-count-pill">${pendingTransfers.length}</span></h4>
    ${pendingTransfers.map(t => `
      <article class="nt-sup-transfer">
        <div class="nt-att-top"><strong>${esc(t.name)}</strong>${priorityPill(t.priority)}<span class="nt-att-wait nt-num">${esc(t.waitText)}</span></div>
        <p>${esc(t.sectorLabel)} · ${esc(t.pendingOwnerName)}</p>
        ${t.transferNote ? `<p class="nt-att-preview" title="${esc(t.transferNote)}">${esc(t.transferNote)}</p>` : ''}
        <div class="nt-sup-actions">
          <button type="button" class="nt-btn sm" data-sup-release="${esc(t.id)}">Liberar na fila</button>
          <button type="button" class="nt-btn sm" data-sup-toggle="${esc(t.id)}" aria-expanded="false">Redirecionar</button>
          <button type="button" class="nt-btn sm" data-open-chat="${esc(t.id)}">Abrir</button>
        </div>
        <div class="nt-sup-edit" hidden>
          <select data-sup-sector aria-label="Setor"></select>
          <select data-sup-owner aria-label="Destinatário"></select>
          <button type="button" class="nt-btn primary sm" data-sup-confirm>Confirmar</button>
        </div>
        <p role="status"></p>
      </article>`).join('') || '<p>Nenhuma transferência parada agora</p>'}
  </section>`
}

function bindSupervision(root, dash, users, act) {
  const { team, pendingTransfers } = dash.supervision
  const directory = new Map(users.map(u => [u.id, u]))
  root.querySelectorAll('.nt-sup-transfer').forEach((row, i) => {
    const t = pendingTransfers[i]
    const edit = row.querySelector('.nt-sup-edit')
    const toggle = row.querySelector('[data-sup-toggle]')
    const sector = row.querySelector('[data-sup-sector]')
    const owner = row.querySelector('[data-sup-owner]')
    const status = row.querySelector('[role="status"]')
    const updateOwners = () => {
      owner.replaceChildren(new Option('Fila do setor', ''))
      for (const u of team) {
        const user = directory.get(u.id)
        if (user.role === 'admin' || sectorIds(user).includes(sector.value)) {
          owner.add(new Option(`${u.name} · ${u.availabilityLabel} · ${u.openChats} abertos`, u.id))
        }
      }
    }
    sector.addEventListener('change', updateOwners)
    toggle.addEventListener('click', () => {
      if (!sector.options.length) {
        for (const s of dash.sectors) sector.add(new Option(s.label, s.id))
        sector.value = t.sector
        updateOwners()
      }
      edit.hidden = !edit.hidden
      toggle.setAttribute('aria-expanded', String(!edit.hidden))
      if (!edit.hidden) sector.focus()
    })
    const reassign = async (sector, ownerId) => {
      const controls = row.querySelectorAll('button, select')
      controls.forEach(el => { el.disabled = true })
      status.textContent = 'Atualizando…'
      try {
        await act({ action: 'reassign', chatId: t.id, sector, ownerId })
        status.textContent = ownerId ? 'Aguardando aceite.' : 'Conversa liberada na fila.'
        edit.hidden = true
        toggle.setAttribute('aria-expanded', 'false')
      } catch (error) {
        status.textContent = error?.message || 'Não foi possível atualizar a transferência.'
      } finally {
        controls.forEach(el => { el.disabled = false })
      }
    }
    row.querySelector('[data-sup-release]').addEventListener('click', () => reassign(t.sector, null))
    row.querySelector('[data-sup-confirm]').addEventListener('click', () => reassign(sector.value, owner.value || null))
  })
}

function renderDashboard(root, state, { act, openChat, openDesk, openNew, openArchive, navigate }) {
  const dash = buildDashboard(state)
  root.classList.remove('nt-ranking-view')
  root.classList.add('nt-dashboard-view')

  const m = dash.metrics
  const awaitingSub = m.overdueCount > 0
    ? `${m.overdueCount} há ≥ 15 min`
    : (m.awaitingReply > 0 ? 'aguardando retorno' : 'tudo respondido')
  const queueSub = m.queueFree > 0 ? 'sem responsável' : 'fila livre vazia'
  const mineSub = m.pendingForMe > 0
    ? `${m.pendingForMe} aceite pendente`
    : (m.mine > 0 ? 'em andamento' : 'nenhum aberto')
  const satPrimary = m.satisfactionText === '—' ? '—' : `★ ${m.satisfactionText}`
  const satSub = `${m.finishedTotal} ${m.finishedTotal === 1 ? 'finalizado' : 'finalizados'}`

  const attentionHtml = dash.attention.length
    ? `<ul class="nt-att-list">${dash.attention.map(item => `
        <li class="nt-att-item kind-${item.reasonKind}${item.overdue ? ' is-overdue' : ''}">
          <div class="nt-att-main">
            <div class="nt-att-top">
              <strong class="nt-att-name" title="${esc(item.name)}">${esc(item.name)}</strong>
              ${priorityPill(item.priority)}
              ${item.reason ? `<span class="nt-badge kind-${item.reasonKind}${item.overdue ? ' is-overdue' : ''}">${esc(item.reason)}</span>` : ''}
              <span class="nt-sector-tag">${esc(item.sectorLabel)}</span>
              ${item.service ? `<span class="nt-service-tag">${esc(item.service)}</span>` : ''}
            </div>
            <p class="nt-att-preview">${esc(item.preview)}</p>
          </div>
          <div class="nt-att-right">
            <span class="nt-att-wait nt-num${item.overdue ? ' is-overdue' : ''}">${esc(item.waitText)}</span>
            <button type="button" class="nt-btn sm nt-att-btn" data-open-chat="${esc(item.id)}">Abrir</button>
          </div>
        </li>`).join('')}</ul>`
    : `<div class="nt-empty-calm">
        <span class="nt-empty-icon" aria-hidden="true">${CHECK_SVG}</span>
        <strong>Tudo em dia</strong>
        <p>Nenhuma conversa aguardando retorno agora.</p>
        <button type="button" class="nt-btn sm" data-dash-desk="open">Abrir atendimento</button>
      </div>`

  const top3CardHtml = dash.hasRanking
    ? `<section class="nt-panel nt-side-card" aria-label="Destaques do Ranking">
        <div class="nt-panel-head">
          <h3>Destaques do Ranking</h3>
          <span class="nt-live-tag">Ao vivo</span>
        </div>
        ${dash.topRanking.length ? `<ol class="nt-top3-list">${dash.topRanking.map((it, idx) => {
          const [bg, fg] = it.palette
          const place = idx + 1
          const metricMain = it.rated ? `★ ${it.avgText}` : 'Sem nota'
          const metricSub = `${it.finished} fin.`
          return `<li class="nt-top3-row${it.isMe ? ' is-me' : ''}">
            <span class="nt-medal m${place}" aria-label="${place}º lugar">${place}º</span>
            <span class="nt-rank-avatar xs" style="background:${bg};color:${fg}" aria-hidden="true">${esc(it.initials)}${avatarImgHtml(it.avatarUrl)}</span>
            <div class="nt-top3-info">
              <strong title="${esc(it.name)}">${esc(it.name)}</strong>
              ${it.isMe ? '<span class="nt-me-pill">Você</span>' : ''}
            </div>
            <div class="nt-top3-stat nt-num">
              <strong>${esc(metricMain)}</strong>
              <small>${esc(metricSub)}</small>
            </div>
          </li>`
        }).join('')}</ol>` : '<p class="nt-side-empty">Sem dados de ranking ainda.</p>'}
        ${dash.myRank ? `<div class="nt-my-pos">
          <span>Sua posição</span>
          <strong class="nt-num">${dash.myRank.order}º lugar · ${dash.myRank.rated ? `★ ${esc(dash.myRank.avgText)}` : `${dash.myRank.finished} fin.`}</strong>
        </div>` : ''}
        <button type="button" class="nt-side-link" data-dash-nav="ranking">Ver ranking completo →</button>
      </section>`
    : ''

  const sectorsHtml = dash.sectors.map(s => `
    <div class="nt-sec-row">
      <div class="nt-sec-head">
        <strong>${esc(s.label)}</strong>
        <span class="nt-num">${s.open} ${s.open === 1 ? 'aberta' : 'abertas'} · ${s.queue} na fila</span>
      </div>
      <div class="nt-sec-track" aria-hidden="true"><span class="nt-sec-fill" style="width:${s.pct}%"></span></div>
    </div>`).join('')

  const adminRowHtml = dash.isAdmin
    ? `<div class="nt-auto-row">
        <span class="nt-auto-state${dash.automation.enabled ? ' is-on' : ''}">
          <span class="nt-dot" aria-hidden="true"></span>${esc(dash.automation.label)}
        </span>
        <button type="button" class="nt-inline-link" data-dash-nav="config">Configurações →</button>
      </div>`
    : ''

  const satTagOpen = dash.hasRanking
    ? `<button type="button" class="nt-pulse-item" data-dash-nav="ranking">`
    : `<div class="nt-pulse-item is-static">`
  const satTagClose = dash.hasRanking ? `</button>` : `</div>`

  const [myBg, myFg] = dash.myPalette

  root.innerHTML = `<div class="nt-dash">
    <header class="nt-dash-head">
      <div class="nt-dash-intro">
        <span class="nt-rank-avatar md nt-dash-me-avatar" style="background:${myBg};color:${myFg}" aria-hidden="true">${esc(dash.myInitials)}${avatarImgHtml(dash.myAvatarUrl)}</span>
        <div class="nt-dash-intro-text">
          <div class="nt-dash-eyebrow-row">
            <span class="nt-eyebrow">PAINEL DO DIA · TABELIONATO NOTARE</span>
            <span class="nt-dash-time nt-num">${esc(dash.dayStamp)}</span>
          </div>
          <div class="nt-dash-title-row">
            <h2>${esc(dash.greeting)}</h2>
            <span class="nt-wa-pill is-${dash.waStatus}" role="status"><span class="nt-dot" aria-hidden="true"></span>${esc(dash.waLabel)}</span>
          </div>
          <p class="nt-dash-sub">${esc(dash.subtitle)}</p>
        </div>
      </div>
      <div class="nt-dash-actions">
        <button type="button" class="nt-btn primary" data-dash-action="new">+ Novo contato</button>
        <button type="button" class="nt-btn" data-dash-action="archive">Acervo WhatsApp</button>
        <button type="button" class="nt-btn" data-dash-desk="open">Atendimento</button>
      </div>
    </header>

    <section class="nt-pulse-strip" aria-label="Pulso operacional do dia">
      <button type="button" class="nt-pulse-item${m.hasOverdueWait ? ' is-warn' : ''}" data-dash-desk="unanswered">
        <span class="nt-pulse-label">Aguardando resposta</span>
        <strong class="nt-pulse-val nt-num">${m.awaitingReply}</strong>
        <span class="nt-pulse-sub">${esc(awaitingSub)}</span>
      </button>
      <button type="button" class="nt-pulse-item" data-dash-desk="waiting">
        <span class="nt-pulse-label">Na fila livre</span>
        <strong class="nt-pulse-val nt-num">${m.queueFree}</strong>
        <span class="nt-pulse-sub">${esc(queueSub)}</span>
      </button>
      <button type="button" class="nt-pulse-item" data-dash-desk="mine">
        <span class="nt-pulse-label">Meus atendimentos</span>
        <strong class="nt-pulse-val nt-num">${m.mine}</strong>
        <span class="nt-pulse-sub">${esc(mineSub)}</span>
      </button>
      ${satTagOpen}
        <span class="nt-pulse-label">Satisfação e finalizados</span>
        <strong class="nt-pulse-val nt-num">${esc(satPrimary)}</strong>
        <span class="nt-pulse-sub">${esc(satSub)}</span>
      ${satTagClose}
    </section>

    <div class="nt-dash-body">
      <div class="nt-dash-side">
      <section class="nt-panel nt-attention-panel" aria-label="Precisa de atenção agora">
        <div class="nt-panel-head">
          <div class="nt-panel-title-wrap">
            <h3>Precisa de atenção agora</h3>
            <span class="nt-count-pill nt-num">${dash.totalAttention}</span>
          </div>
          <button type="button" class="nt-inline-link" data-dash-desk="open">Ver atendimento →</button>
        </div>
        ${attentionHtml}
      </section>
      ${dash.isAdmin ? supervisionHtml(dash.supervision) : ''}
      </div>

      <div class="nt-dash-side">
        ${top3CardHtml}
        <section class="nt-panel nt-side-card" aria-label="Panorama por setor">
          <div class="nt-panel-head">
            <h3>Panorama por setor</h3>
            <span class="nt-staff-pill nt-num">${dash.activeStaff} ${dash.activeStaff === 1 ? 'atendente ativo' : 'atendentes ativos'}</span>
          </div>
          <div class="nt-sec-list">${sectorsHtml}</div>
          ${adminRowHtml}
        </section>
      </div>
    </div>
  </div>`

  if (dash.isAdmin) bindSupervision(root, dash, state.users || [], act)
  const goDesk = filterKey => {
    if (typeof openDesk !== 'function') return navigate?.('desk')
    if (filterKey !== 'unanswered') return openDesk(filterKey)
    try {
      if (openDesk(filterKey) !== false) return
    } catch {}
    openDesk('open')
  }

  root.querySelector('[data-dash-action="new"]')?.addEventListener('click', () => openNew?.())
  root.querySelector('[data-dash-action="archive"]')?.addEventListener('click', () => openArchive?.())
  root.querySelectorAll('[data-dash-desk]').forEach(btn => {
    btn.addEventListener('click', () => goDesk(btn.dataset.dashDesk || 'open'))
  })
  root.querySelectorAll('[data-dash-nav]').forEach(btn => {
    btn.addEventListener('click', () => navigate?.(btn.dataset.dashNav))
  })
  root.querySelectorAll('[data-open-chat]').forEach(btn => {
    btn.addEventListener('click', () => openChat?.(btn.dataset.openChat))
  })

  bindAvatarFallbacks(root)
}

export function render(container, { state, act, openChat, openDesk, openNew, openArchive, view = 'dashboard', chatId, navigate } = {}) {
  if (typeof document !== 'undefined' && !document.getElementById('nt-tools-css')) {
    const link = document.createElement('link')
    link.id = 'nt-tools-css'
    link.rel = 'stylesheet'
    link.href = new URL('./tools.css', import.meta.url).href
    document.head.append(link)
  }
  const root = document.createElement('section')
  root.className = 'nt-tools'
  container.replaceChildren(root)
  if (view === 'ranking') return renderRanking(root, state)
  return renderDashboard(root, state, { act, openChat, openDesk, openNew, openArchive, chatId, navigate })
}
