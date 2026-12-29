/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Visões Equipe e Supervisão
   Chat interno da equipe (sem WhatsApp) e painel de supervisão operacional.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createTeamSupervisionViews(deps) {
    const {
      getState,
      domain,
      constants,
      utils
    } = deps;

    const {
      getUser, getCurrentUser, canAccessQueue, getOperationalAlerts, selectedTeamChannel
    } = domain;
    const { QUEUES, ALL_QUEUE_IDS, ICON } = constants;
    const { escapeHtml, formatDateTime, formatWait, waitMinutes, initials } = utils;

    function renderTeamView() {
      const state = getState();
      const user = getCurrentUser();
      const sectorChannels = state.teamChannels.filter(c => c.type === 'sector');
      const activeCh = selectedTeamChannel() || sectorChannels[0];
      state.selectedTeamChannelId = activeCh.id;

      let activeTitle = activeCh.name;
      if (activeCh.type === 'dm' && activeCh.members) {
        const otherId = activeCh.members.find(id => id !== user.id) || user.id;
        const other = getUser(otherId);
        activeTitle = other ? `Direto · ${other.name}` : activeCh.name;
      }

      return `
        <div class="team-layout">
          <aside class="team-sidebar">
            <div>
              <div class="team-section-label">Canais por setor</div>
              ${sectorChannels.map(ch => `
                <button type="button" class="team-channel-btn ${ch.id === activeCh.id ? 'active' : ''}" data-action="select-team-channel" data-channel-id="${ch.id}">
                  <span>${escapeHtml(ch.name)}</span>
                  <span style="font-size:11px; opacity:0.75;">${ch.messages.length}</span>
                </button>
              `).join('')}
            </div>
            <div>
              <div class="team-section-label">Conversas individuais (Equipe)</div>
              ${state.users.filter(u => u.id !== user.id).map(u => {
                const sorted = [user.id, u.id].sort();
                const dmId = `dm_${sorted[0]}_${sorted[1]}`;
                const isAct = activeCh.id === dmId;
                return `
                  <button type="button" class="team-channel-btn ${isAct ? 'active' : ''}" data-action="open-team-dm" data-user-id="${u.id}">
                    <span style="display:flex; align-items:center; gap:7px; min-width:0;">
                      <span class="badge-dot" style="background:${!u.active ? '#b91c1c' : u.availability === 'online' ? '#15803d' : '#b45309'};"></span>
                      <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(u.name)}</span>
                    </span>
                  </button>
                `;
              }).join('')}
            </div>
          </aside>

          <section class="team-main">
            <div class="pane-header" style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
              <div>
                <h1 class="pane-title">${escapeHtml(activeTitle)}</h1>
                <div style="font-size:12px; color:var(--text-muted);">${escapeHtml(activeCh.desc)}</div>
              </div>
              <span class="badge badge-dark">${ICON.lock} Chat interno · Separado do WhatsApp</span>
            </div>

            <div class="team-banner">
              <span><strong>Isolamento garantido:</strong> mensagens aqui nunca geram eventos de envio ao WhatsApp. Use @menções e vincule pedidos.</span>
              <span class="mono" style="font-size:11px;">Eventos internos: ${state.metrics.teamMessagesCreated} · Notas: ${state.metrics.internalNotesCreated}</span>
            </div>

            <div class="team-messages" id="team-messages-scroll">
              ${activeCh.messages.length === 0
                ? '<div class="empty-state"><div class="empty-state-title">Canal interno pronto</div><div>Envie uma mensagem para alinhar com a equipe ou vincular um pedido.</div></div>'
                : activeCh.messages.map(m => {
                    const sender = getUser(m.senderId);
                    const linkedOrder = m.orderRef ? state.orders.find(o => o.ref === m.orderRef) : null;
                    return `
                      <div class="team-msg">
                        <span class="avatar-circle avatar-dark">${initials(sender ? sender.name : '?')}</span>
                        <div class="team-msg-body">
                          <div class="team-msg-head">
                            <strong>${escapeHtml(sender ? sender.name : 'Equipe')}</strong>
                            <span style="font-size:11px; color:var(--text-muted);">${escapeHtml(sender ? sender.roleLabel : '')}</span>
                            <span style="font-size:11px; color:var(--text-muted); margin-left:auto;">${formatDateTime(m.time)}</span>
                          </div>
                          <div class="msg-body">${escapeHtml(m.text)}</div>
                          ${linkedOrder ? `
                            <div style="margin-top:7px;">
                              <button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${linkedOrder.convId}">
                                ${ICON.file} Abrir pedido ${escapeHtml(linkedOrder.ref)} (${escapeHtml(linkedOrder.service)})
                              </button>
                            </div>
                          ` : ''}
                        </div>
                      </div>
                    `;
                  }).join('')}
            </div>

            <form id="team-chat-form" class="composer">
              <div style="display:flex; gap:8px; margin-bottom:8px; flex-wrap:wrap; align-items:center;">
                <select id="team-order-link" class="select" style="width:auto; max-width:280px; font-size:12px;" aria-label="Vincular mensagem interna a um pedido">
                  <option value="">Vincular a pedido (opcional)...</option>
                  ${state.orders.map(o => `<option value="${escapeHtml(o.ref)}">${escapeHtml(o.ref)} — ${escapeHtml(o.service)}</option>`).join('')}
                </select>
                <select id="team-mention-select" class="select" style="width:auto; font-size:12px;" aria-label="Inserir menção a colega da equipe" data-action="insert-team-mention">
                  <option value="">+ Inserir @menção...</option>
                  ${state.users.map(u => `<option value="@${escapeHtml(u.name)}">@${escapeHtml(u.name)}</option>`).join('')}
                </select>
              </div>
              <div style="display:flex; gap:8px;">
                <input id="team-msg-input" type="text" class="input" aria-label="Mensagem no chat interno da equipe (${escapeHtml(activeTitle)})" placeholder="Escreva no chat interno da equipe (${escapeHtml(activeTitle)})..." required>
                <button type="submit" class="btn btn-primary">${ICON.send} Enviar interno</button>
              </div>
            </form>
          </section>
        </div>
      `;
    }

    function renderSupervisionView() {
      const state = getState();
      const user = getCurrentUser();
      if (!user.permissions.supervision && !user.permissions.admin) {
        return `
          <div class="page-view">
            <div class="page-container">
              <div class="card empty-state">
                <div class="empty-state-title">Acesso restrito à Supervisão</div>
                <p style="max-width:460px; margin:0;">Seu perfil atual (<strong>${escapeHtml(user.name)} — ${escapeHtml(user.roleLabel)}</strong>) não possui acesso ao painel de Supervisão. Alterne para <strong>Henrique Vasconcelos</strong> ou <strong>Cláudia Nogueira</strong> (ou ative a liberação geral) para testar esta tela.</p>
                <div style="display:flex; gap:8px;">
                  <button type="button" class="btn btn-primary" data-action="switch-profile" data-user-id="claudia">Entrar como Cláudia (Substituta)</button>
                  <button type="button" class="btn" data-action="switch-profile" data-user-id="henrique">Entrar como Henrique</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      const queued = state.conversations.filter(c => c.status === 'queue');
      const oldestWaitMin = queued.reduce((max, c) => Math.max(max, waitMinutes(c.waitingSince)), 0);
      const pendingTransfers = state.conversations.filter(c => c.pendingTransfer);
      const failedMsgs = state.conversations.reduce((acc, c) => acc + c.messages.filter(m => m.status === 'failed').length, 0);
      const absentUsers = state.users.filter(u => !u.active || u.availability !== 'online');
      const alerts = getOperationalAlerts();

      return `
        <div class="page-view">
          <div class="page-container">
            <div class="page-header">
              <div>
                <h1 class="page-title">Supervisão operacional</h1>
                <p class="page-desc">Monitoramento de filas por setor, espera mais longa, transferências sem aceite, falhas e redistribuição.</p>
              </div>
            </div>

            <div class="kpi-grid">
              <div class="kpi-card">
                <span class="kpi-label">Espera mais antiga</span>
                <span class="kpi-value">${queued.length ? oldestWaitMin + ' min' : '0 min'}</span>
                <span class="kpi-sub">${queued.length} conversa(s) aguardando na fila</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Transferências sem aceite</span>
                <span class="kpi-value">${pendingTransfers.length}</span>
                <span class="kpi-sub">Responsável anterior mantido até aceite</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Mensagens com falha</span>
                <span class="kpi-value">${failedMsgs}</span>
                <span class="kpi-sub">Conferência manual obrigatória</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Ausentes / Desativados</span>
                <span class="kpi-value">${absentUsers.length} / ${state.users.length}</span>
                <span class="kpi-sub">Disponibilidade da equipe</span>
              </div>
            </div>

            <!-- Alerts & Queue Breakdown -->
            <div class="grid-2">
              <div class="card">
                <h2 class="card-title">Alertas da supervisão (${alerts.length})</h2>
                <p class="card-subtitle">Falta de atendente por setor, espera longa, transferência parada e falhas de envio.</p>
                ${alerts.length === 0
                  ? '<div class="badge badge-ok">Operação sem alertas críticos no momento.</div>'
                  : alerts.map(a => `
                    <div class="chat-notice-bar chat-notice-${a.level}" style="margin-bottom:8px;">
                      <div>
                        <strong>${escapeHtml(a.title)}</strong>
                        <div style="font-size:11.5px; margin-top:2px;">${escapeHtml(a.detail)}</div>
                      </div>
                      ${a.convId ? `<button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${a.convId}">Abrir</button>` : ''}
                    </div>
                  `).join('')}
              </div>

              <div class="card">
                <h2 class="card-title">Filas por setor & cobertura</h2>
                <p class="card-subtitle">Verifique rapidamente onde há fila sem cobertura online.</p>
                <div class="table-wrap" tabindex="0" role="region" aria-label="Tabela de filas por setor e cobertura">
                  <table class="data-table">
                    <thead>
                      <tr><th>Fila</th><th>Na fila</th><th>Em curso</th><th>Online</th></tr>
                    </thead>
                    <tbody>
                      ${ALL_QUEUE_IDS.map(qid => {
                        const inQ = state.conversations.filter(c => c.queueId === qid && c.status === 'queue').length;
                        const inP = state.conversations.filter(c => c.queueId === qid && (c.status === 'in_progress' || c.status === 'waiting_client')).length;
                        const online = state.users.filter(u => u.active && u.availability === 'online' && canAccessQueue(u, qid)).length;
                        return `
                          <tr>
                            <td><strong>${escapeHtml(QUEUES[qid].label)}</strong></td>
                            <td>${inQ > 0 ? `<span class="badge badge-warn">${inQ}</span>` : '0'}</td>
                            <td>${inP}</td>
                            <td><span class="badge ${online === 0 ? 'badge-err' : 'badge-ok'}">${online} online</span></td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <!-- Redistribution Table -->
            <div class="card">
              <h2 class="card-title">Redistribuição manual de atendimentos abertos</h2>
              <p class="card-subtitle">A supervisão pode redistribuir atendimentos ou destravar transferências paradas com registro em auditoria.</p>
              <div class="table-wrap" tabindex="0" role="region" aria-label="Tabela de redistribuição manual de atendimentos">
                <table class="data-table">
                  <thead>
                    <tr><th>Referência</th><th>Contato</th><th>Fila</th><th>Situação</th><th>Responsável</th><th>Ação</th></tr>
                  </thead>
                  <tbody>
                    ${state.conversations.filter(c => c.status !== 'closed').map(c => {
                      const owner = getUser(c.ownerId);
                      return `
                        <tr>
                          <td class="mono">${escapeHtml(c.ref)}</td>
                          <td><strong>${escapeHtml(c.contactName)}</strong></td>
                          <td>${escapeHtml(QUEUES[c.queueId].label)}</td>
                          <td>
                            ${c.pendingTransfer
                              ? `<span class="badge badge-warn">Transf. → ${escapeHtml(getUser(c.pendingTransfer.toUserId)?.name.split(' ')[0] || '')}</span>`
                              : c.status === 'queue'
                                ? `<span class="badge badge-warn">Na fila (${formatWait(c.waitingSince)})</span>`
                                : '<span class="badge badge-ok">Em curso</span>'}
                          </td>
                          <td>${owner ? escapeHtml(owner.name) : 'Sem responsável'}</td>
                          <td>
                            <div style="display:flex; gap:6px;">
                              <button type="button" class="btn btn-xs" data-action="open-redistribute-modal" data-conv-id="${c.id}">Redistribuir</button>
                              <button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${c.id}">Abrir</button>
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Pilot Verification Scenarios (Section 7 of Plan) -->
            <div class="card">
              <h2 class="card-title">Simulador de cenários de validação do piloto (Seção 7 do plano)</h2>
              <p class="card-subtitle">Teste rapidamente as regras críticas descritas no Plano CRM Casa Nova com dados fictícios.</p>
              <div class="grid-3">
                <div class="sheet-section">
                  <strong style="display:block; margin-bottom:4px;">1. Disputa simultânea de aceite</strong>
                  <p style="font-size:12px; color:var(--text-muted); margin:0 0 10px;">Dois escreventes tentam assumir ao mesmo tempo; apenas o primeiro consegue responder.</p>
                  <button type="button" class="btn btn-sm btn-block" data-action="sim-concurrent-claim">Executar simulação</button>
                </div>
                <div class="sheet-section">
                  <strong style="display:block; margin-bottom:4px;">2. Cliente escolhe Protesto no bot</strong>
                  <p style="font-size:12px; color:var(--text-muted); margin:0 0 10px;">Cria atendimento na fila própria de Protesto e pedido com registro manual (sem sistema externo).</p>
                  <button type="button" class="btn btn-sm btn-block" data-action="sim-protesto-arrival">Criar atendimento Protesto</button>
                </div>
                <div class="sheet-section">
                  <strong style="display:block; margin-bottom:4px;">3. Mensagem repetida do provedor</strong>
                  <p style="font-size:12px; color:var(--text-muted); margin:0 0 10px;">Simula webhook duplicado na conversa ativa e comprova deduplicação sem reiniciar o bot.</p>
                  <button type="button" class="btn btn-sm btn-block" data-action="sim-dup-webhook">Testar deduplicação</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    return {
      renderTeamView,
      renderSupervisionView
    };
  }

  demo.createTeamSupervisionViews = createTeamSupervisionViews;
})(window);
