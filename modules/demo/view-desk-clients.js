/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Visões Minha Mesa e Clientes/Pedidos
   Painel individual do escrevente e listagem consolidada de clientes e pedidos fictícios.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createDeskClientsViews(deps) {
    const {
      getState,
      domain,
      constants,
      utils
    } = deps;

    const { getUser, getCurrentUser, getConv, canAccessQueue, canAccessConversation } = domain;
    const { QUEUES, ICON } = constants;
    const { escapeHtml, formatWait } = utils;

    function renderDeskView() {
      const state = getState();
      const user = getCurrentUser();
      const myConvs = state.conversations.filter(c => c.ownerId === user.id && c.status !== 'closed');
      const queueConvs = state.conversations.filter(c => c.status === 'queue' && c.ownerId === null && canAccessQueue(user, c.queueId));
      const incomingTransfers = state.conversations.filter(c => c.pendingTransfer && c.pendingTransfer.toUserId === user.id);
      const waitingClient = state.conversations.filter(c => c.ownerId === user.id && c.status === 'waiting_client');
      const todayStr = '2026-12-28';
      const myOrders = state.orders.filter(o => o.ownerId === user.id && o.stage !== 'Entrega' && o.stage !== 'Orientação concluída');
      const dueTodayOrLate = myOrders.filter(o => o.dueDate && o.dueDate <= todayStr);

      return `
        <div class="page-view">
          <div class="page-container">
            <div class="page-header">
              <div>
                <h1 class="page-title">Minha mesa · ${escapeHtml(user.name)}</h1>
                <p class="page-desc">${escapeHtml(user.roleLabel)} · Assinatura: ${escapeHtml(user.signature)}</p>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn" data-action="nav-view" data-view="inbox">Ir para Caixa de Entrada</button>
                <button type="button" class="btn btn-primary" data-action="open-new-conv-modal">${ICON.plus} Simular cliente</button>
              </div>
            </div>

            <div class="kpi-grid">
              <div class="kpi-card">
                <span class="kpi-label">Fila habilitada</span>
                <span class="kpi-value">${queueConvs.length}</span>
                <span class="kpi-sub">Escolha manual disponível</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Meus atendimentos</span>
                <span class="kpi-value">${myConvs.length}</span>
                <span class="kpi-sub">Sob sua responsabilidade</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Transferências pendentes</span>
                <span class="kpi-value">${incomingTransfers.length}</span>
                <span class="kpi-sub">Aguardando seu aceite</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Aguardando cliente</span>
                <span class="kpi-value">${waitingClient.length}</span>
                <span class="kpi-sub">Retorno pendente da parte</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-label">Retornos hoje / atrasados</span>
                <span class="kpi-value">${dueTodayOrLate.length}</span>
                <span class="kpi-sub">Pedidos vinculados a você</span>
              </div>
            </div>

            ${incomingTransfers.length > 0 ? `
              <div class="card" style="border-left:4px solid var(--st-warn-dot);">
                <h2 class="card-title">Transferências aguardando seu aceite</h2>
                <p class="card-subtitle">Enquanto você não aceitar, o remetente anterior continua responsável.</p>
                ${incomingTransfers.map(c => `
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px; border:1px solid var(--border-hairline); border-radius:var(--radius-sm); margin-bottom:8px; flex-wrap:wrap;">
                    <div>
                      <strong>${escapeHtml(c.contactName)}</strong> <span class="badge mono">${escapeHtml(c.ref)}</span> <span class="badge">${escapeHtml(QUEUES[c.pendingTransfer.targetQueueId].label)}</span>
                      <div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">De ${escapeHtml(getUser(c.pendingTransfer.fromUserId)?.name || '')}: "${escapeHtml(c.pendingTransfer.summary)}"</div>
                    </div>
                    <div style="display:flex; gap:6px;">
                      <button type="button" class="btn btn-sm btn-ok" data-action="accept-transfer" data-conv-id="${c.id}">Aceitar</button>
                      <button type="button" class="btn btn-sm btn-danger" data-action="open-refuse-transfer" data-conv-id="${c.id}">Recusar</button>
                      <button type="button" class="btn btn-sm" data-action="jump-conv" data-conv-id="${c.id}">Abrir</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            <div class="grid-2">
              <div class="card">
                <h2 class="card-title">Fila habilitada para assumir</h2>
                <p class="card-subtitle">Sem distribuição automática — clique em Assumir quando puder atender.</p>
                ${queueConvs.length === 0
                  ? '<div style="font-size:13px; color:var(--text-muted); padding:10px 0;">Nenhum atendimento aguardando nas suas filas.</div>'
                  : queueConvs.map(c => `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid var(--border-hairline);">
                      <div>
                        <div style="font-weight:600;">${escapeHtml(c.contactName)} <span class="badge">${escapeHtml(QUEUES[c.queueId].label)}</span></div>
                        <div style="font-size:12px; color:var(--text-muted);">${escapeHtml(c.ref)} · Aguardando ${formatWait(c.waitingSince)}</div>
                      </div>
                      <div style="display:flex; gap:6px;">
                        <button type="button" class="btn btn-xs btn-primary" data-action="claim-and-open" data-conv-id="${c.id}">Assumir</button>
                        <button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${c.id}">Ver</button>
                      </div>
                    </div>
                  `).join('')}
              </div>

              <div class="card">
                <h2 class="card-title">Meus pedidos — Aguardando equipe vs. cliente</h2>
                <p class="card-subtitle">Visão clara de próxima ação e prazos (Entrega 2 — Rotina Notarial).</p>
                ${myOrders.length === 0
                  ? '<div style="font-size:13px; color:var(--text-muted); padding:10px 0;">Nenhum pedido aberto sob sua responsabilidade.</div>'
                  : myOrders.map(o => {
                      const late = o.dueDate && o.dueDate < todayStr;
                      return `
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; padding:10px 0; border-bottom:1px solid var(--border-hairline);">
                          <div>
                            <div style="font-weight:600;">${escapeHtml(o.service)} <span class="mono" style="font-size:11px; color:var(--text-muted);">${escapeHtml(o.ref)}</span></div>
                            <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${escapeHtml(o.nextAction)}</div>
                            <div style="display:flex; gap:5px; margin-top:5px; flex-wrap:wrap;">
                              <span class="badge">${escapeHtml(o.stage)}</span>
                              <span class="badge ${o.waitingOn === 'cliente' ? 'badge-info' : 'badge-warn'}">${o.waitingOn === 'cliente' ? 'Aguardando cliente' : 'Aguardando equipe'}</span>
                              <span class="badge ${late ? 'badge-err' : ''}">${late ? 'Atrasado · ' : 'Prazo · '}${escapeHtml(o.dueDate || '—')}</span>
                            </div>
                          </div>
                          <button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${o.convId}">Abrir</button>
                        </div>
                      `;
                    }).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderClientsView() {
      const state = getState();
      const user = getCurrentUser();
      const q = (state.clientsSearch || '').trim().toLowerCase();
      const visibleOrders = state.orders
        .filter(o => {
          const conv = getConv(o.convId);
          return conv && canAccessConversation(user, conv);
        })
        .filter(o => state.clientsSectorFilter === 'all' || o.sector === state.clientsSectorFilter)
        .filter(o => state.clientsWaitingFilter === 'all' || o.waitingOn === state.clientsWaitingFilter)
        .filter(o => {
          if (!q) return true;
          const conv = getConv(o.convId);
          return (
            o.ref.toLowerCase().includes(q) ||
            o.service.toLowerCase().includes(q) ||
            o.parties.toLowerCase().includes(q) ||
            o.nextAction.toLowerCase().includes(q) ||
            (o.vizWiseRef && o.vizWiseRef.toLowerCase().includes(q)) ||
            o.dajes.some(d => d.number.includes(q)) ||
            (conv && (conv.contactName.toLowerCase().includes(q) || conv.phone.toLowerCase().includes(q) || conv.ref.toLowerCase().includes(q)))
          );
        });

      return `
        <div class="page-view">
          <div class="page-container">
            <div class="page-header">
              <div>
                <h1 class="page-title">Clientes e pedidos</h1>
                <p class="page-desc">Busca unificada por nome, telefone, referência interna, Viz Wise ou número de DAJE.</p>
              </div>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn btn-primary" data-action="open-new-conv-modal">${ICON.plus} Novo atendimento fictício</button>
              </div>
            </div>

            <div class="card" style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
              <div class="search-box" style="flex:1; min-width:240px; margin-bottom:0;">
                ${ICON.search}
                <input type="search" class="input" id="clients-search-input" aria-label="Buscar clientes e pedidos por nome, telefone, referência, Viz Wise ou DAJE" placeholder="Buscar por nome, telefone, PED-..., ATD-..., Viz Wise ou DAJE..." value="${escapeHtml(state.clientsSearch)}">
              </div>
              <select class="select" style="width:auto;" aria-label="Filtrar pedidos por setor" data-action="clients-sector-filter">
                <option value="all" ${state.clientsSectorFilter === 'all' ? 'selected' : ''}>Todos os setores</option>
                <option value="Notas" ${state.clientsSectorFilter === 'Notas' ? 'selected' : ''}>Notas</option>
                <option value="Protesto" ${state.clientsSectorFilter === 'Protesto' ? 'selected' : ''}>Protesto</option>
                <option value="Triagem" ${state.clientsSectorFilter === 'Triagem' ? 'selected' : ''}>Triagem</option>
              </select>
              <select class="select" style="width:auto;" aria-label="Filtrar pedidos por tipo de aguardo" data-action="clients-waiting-filter">
                <option value="all" ${state.clientsWaitingFilter === 'all' ? 'selected' : ''}>Todos os aguardos</option>
                <option value="equipe" ${state.clientsWaitingFilter === 'equipe' ? 'selected' : ''}>Aguardando equipe</option>
                <option value="cliente" ${state.clientsWaitingFilter === 'cliente' ? 'selected' : ''}>Aguardando cliente</option>
              </select>
            </div>

            <div class="table-wrap" tabindex="0" role="region" aria-label="Tabela de clientes e pedidos">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Referência / Setor</th>
                    <th>Contato & Partes</th>
                    <th>Serviço & Etapa</th>
                    <th>DAJE / Protesto</th>
                    <th>Responsável & Próxima ação</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  ${visibleOrders.length === 0
                    ? '<tr><td colspan="6" style="text-align:center; padding:28px; color:var(--text-muted);">Nenhum pedido encontrado com os filtros aplicados.</td></tr>'
                    : visibleOrders.map(o => {
                        const conv = getConv(o.convId);
                        const owner = getUser(o.ownerId);
                        const paid = o.dajes.filter(d => d.status === 'Pago (confirmado)').length;
                        return `
                          <tr>
                            <td>
                              <div class="mono" style="font-weight:700;">${escapeHtml(o.ref)}</div>
                              <span class="badge" style="margin-top:4px;">${escapeHtml(QUEUES[o.queueId].label)}</span>
                            </td>
                            <td>
                              <div style="font-weight:600;">${escapeHtml(conv ? conv.contactName : '—')}</div>
                              <div class="mono" style="font-size:11px; color:var(--text-muted);">${escapeHtml(conv ? conv.phone : '')}</div>
                              <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">${escapeHtml(o.parties)}</div>
                            </td>
                            <td>
                              <div style="font-weight:600;">${escapeHtml(o.service)}</div>
                              <div style="display:flex; gap:5px; margin-top:4px; flex-wrap:wrap;">
                                <span class="badge">${escapeHtml(o.stage)}</span>
                                <span class="badge ${o.waitingOn === 'cliente' ? 'badge-info' : 'badge-warn'}">${o.waitingOn === 'cliente' ? 'Aguard. cliente' : 'Aguard. equipe'}</span>
                              </div>
                            </td>
                            <td>
                              ${o.sector === 'Notas'
                                ? `<div style="font-size:12px;">${o.dajes.length > 0 ? `<strong>${paid}/${o.dajes.length}</strong> guia(s) paga(s)` : 'Sem DAJE'}</div>
                                   ${o.dajes.map(d => `<div class="mono" style="font-size:11px; color:var(--text-muted);">${escapeHtml(d.number)} (${escapeHtml(d.status)})</div>`).join('')}`
                                : o.sector === 'Protesto'
                                  ? `<span class="badge badge-info">${o.protestoLogs.length} consulta(s) manual(is)</span>`
                                  : '<span style="font-size:12px; color:var(--text-muted);">Triagem</span>'}
                            </td>
                            <td>
                              <div style="font-size:12px; font-weight:600;">${owner ? escapeHtml(owner.name) : 'Não atribuído'} · <span style="font-weight:400; color:var(--text-muted);">Prazo ${escapeHtml(o.dueDate || '—')}</span></div>
                              <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${escapeHtml(o.nextAction)}</div>
                            </td>
                            <td>
                              <div style="display:flex; gap:5px;">
                                <button type="button" class="btn btn-xs btn-primary" data-action="jump-conv" data-conv-id="${o.convId}">Conversa</button>
                                <button type="button" class="btn btn-xs" data-action="open-edit-order" data-order-id="${o.id}">Editar</button>
                              </div>
                            </td>
                          </tr>
                        `;
                      }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    return {
      renderDeskView,
      renderClientsView
    };
  }

  demo.createDeskClientsViews = createDeskClientsViews;
})(window);
