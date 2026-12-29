/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Visão Atendimento (Inbox 3 painéis)
   Lista de conversas, painel de chat com compositor e ficha lateral de pedidos/DAJE/Protesto.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createInboxView(deps) {
    const {
      getState,
      domain,
      constants,
      utils
    } = deps;

    const {
      getUser, getCurrentUser, getConv, getConvOrders,
      canAccessConversation, canClaimConversation, canSendWhatsapp
    } = domain;
    const { QUEUES, STAGES_BY_SECTOR, ICON } = constants;
    const { escapeHtml, formatTime, formatDateTime, formatWait, waitMinutes, dajeBadgeClass } = utils;

    function getFilteredConversations() {
      const state = getState();
      const user = getCurrentUser();
      const q = (state.inboxSearch || '').trim().toLowerCase();
      return state.conversations
        .filter(c => canAccessConversation(user, c))
        .filter(c => {
          switch (state.inboxFilter) {
            case 'mine': return c.ownerId === user.id && c.status !== 'closed';
            case 'queue': return c.status === 'queue' && c.ownerId === null;
            case 'notas': return c.queueId.startsWith('notas_') && c.status !== 'closed';
            case 'protesto': return c.queueId === 'protesto' && c.status !== 'closed';
            case 'triagem': return c.queueId === 'triagem' && c.status !== 'closed';
            case 'transfers': return Boolean(c.pendingTransfer);
            case 'closed': return c.status === 'closed';
            default: return c.status !== 'closed';
          }
        })
        .filter(c => {
          if (!q) return true;
          const orders = getConvOrders(c.id);
          const orderMatch = orders.some(o =>
            o.ref.toLowerCase().includes(q) ||
            o.service.toLowerCase().includes(q) ||
            o.dajes.some(d => d.number.includes(q))
          );
          return (
            c.contactName.toLowerCase().includes(q) ||
            c.phone.toLowerCase().includes(q) ||
            c.ref.toLowerCase().includes(q) ||
            orderMatch
          );
        })
        .sort((a, b) => new Date(b.lastActivityAt) - new Date(a.lastActivityAt));
    }

    function renderInboxView() {
      const state = getState();
      const user = getCurrentUser();
      const list = getFilteredConversations();
      let selectedConv = getConv(state.selectedConvId);
      if (selectedConv && !canAccessConversation(user, selectedConv)) {
        selectedConv = list[0] || null;
        state.selectedConvId = selectedConv ? selectedConv.id : null;
      }
      if (!selectedConv && list.length > 0) {
        selectedConv = list[0];
        state.selectedConvId = selectedConv.id;
      }

      const filters = [
        { id: 'all', label: 'Abertos' },
        { id: 'mine', label: 'Meus' },
        { id: 'queue', label: 'Na fila' },
        { id: 'notas', label: 'Notas' },
        { id: 'protesto', label: 'Protesto' },
        { id: 'triagem', label: 'Triagem' },
        { id: 'transfers', label: 'Transferências' },
        { id: 'closed', label: 'Encerrados' }
      ];

      const scopeDesc = user.permissions.allSectors
        ? 'Todas as filas (Notas, Protesto e Triagem)'
        : 'Filas habilitadas: ' + user.specialties.map(q => QUEUES[q].short).join(', ');

      return `
        <div class="inbox-mobile-tabs" role="tablist" aria-label="Alternar painéis no celular">
          <button type="button" role="tab" aria-selected="${state.mobileInboxPane === 'list'}" aria-controls="inbox-pane-list" tabindex="${state.mobileInboxPane === 'list' ? '0' : '-1'}" class="inbox-mobile-tab ${state.mobileInboxPane === 'list' ? 'active' : ''}" data-action="mobile-pane" data-pane="list">Fila (${list.length})</button>
          <button type="button" role="tab" aria-selected="${state.mobileInboxPane === 'chat'}" aria-controls="inbox-pane-chat" tabindex="${state.mobileInboxPane === 'chat' ? '0' : '-1'}" class="inbox-mobile-tab ${state.mobileInboxPane === 'chat' ? 'active' : ''}" data-action="mobile-pane" data-pane="chat">Conversa</button>
          <button type="button" role="tab" aria-selected="${state.mobileInboxPane === 'sheet'}" aria-controls="inbox-pane-sheet" tabindex="${state.mobileInboxPane === 'sheet' ? '0' : '-1'}" class="inbox-mobile-tab ${state.mobileInboxPane === 'sheet' ? 'active' : ''}" data-action="mobile-pane" data-pane="sheet">Ficha & DAJE</button>
        </div>
        <div class="inbox-layout">
          <!-- LEFT PANE: CONVERSATIONS & QUEUES -->
          <aside id="inbox-pane-list" class="inbox-pane ${state.mobileInboxPane === 'list' ? 'mobile-active' : ''}" aria-label="Fila de atendimentos">
            <div class="pane-header">
              <div class="pane-title-row">
                <h1 class="pane-title">Caixa de Entrada</h1>
                <button type="button" class="btn btn-xs" data-action="open-new-conv-modal" title="Simular chegada de novo cliente">${ICON.plus} Simular cliente</button>
              </div>
              <div class="search-box">
                ${ICON.search}
                <input type="search" class="input" id="inbox-search-input" aria-label="Buscar atendimentos por nome, telefone, ATD, PED ou DAJE" placeholder="Buscar nome, telefone, ATD, PED ou DAJE..." value="${escapeHtml(state.inboxSearch)}">
              </div>
              <div class="filter-pills" role="group" aria-label="Filtrar fila de atendimentos">
                ${filters.map(f => `<button type="button" class="filter-pill ${state.inboxFilter === f.id ? 'active' : ''}" aria-pressed="${state.inboxFilter === f.id}" data-action="inbox-filter" data-filter="${f.id}">${f.label}</button>`).join('')}
              </div>
              <div class="queue-scope-note">
                <span>${escapeHtml(scopeDesc)}</span>
                <span><strong>${list.length}</strong> exibido(s)</span>
              </div>
            </div>
            <div class="conv-list">
              ${list.length === 0
                ? `<div class="empty-state">
                     <div class="empty-state-title">Nenhum atendimento nesta visão</div>
                     <div>Altere os filtros ou simule a chegada de um novo contato.</div>
                   </div>`
                : list.map(c => renderConvListItem(c, selectedConv && selectedConv.id === c.id)).join('')
              }
            </div>
          </aside>

          <!-- CENTER PANE: CONVERSATION & COMPOSER -->
          <section id="inbox-pane-chat" class="inbox-pane chat-pane ${state.mobileInboxPane === 'chat' ? 'mobile-active' : ''}" aria-label="Conversa ativa">
            ${selectedConv ? renderChatPane(selectedConv) : `
              <div class="empty-state" style="margin:auto;">
                <div class="empty-state-title">Selecione uma conversa na fila</div>
                <div>Você verá o histórico completo, a identificação do remetente e os pedidos vinculados.</div>
              </div>
            `}
          </section>

          <!-- RIGHT PANE: CONTACT SHEET, ORDERS, DAJE & PROTESTO -->
          <aside id="inbox-pane-sheet" class="inbox-pane ${state.mobileInboxPane === 'sheet' ? 'mobile-active' : ''}" aria-label="Ficha do contato e pedidos">
            ${selectedConv ? renderRightSheet(selectedConv) : `
              <div class="empty-state" style="margin:auto;">
                <div>Nenhuma ficha selecionada.</div>
              </div>
            `}
          </aside>
        </div>
      `;
    }

    function renderConvListItem(c, isActive) {
      const owner = getUser(c.ownerId);
      const lastMsg = c.messages[c.messages.length - 1];
      const preview = lastMsg ? (lastMsg.kind === 'internal_note' ? '[Nota interna] ' + lastMsg.text : lastMsg.text) : '';
      const waitLong = c.status === 'queue' && waitMinutes(c.waitingSince) >= 30;
      const hasFailed = c.messages.some(m => m.status === 'failed');

      let statusBadge = '';
      if (c.status === 'closed') statusBadge = '<span class="badge">Encerrado</span>';
      else if (c.pendingTransfer) statusBadge = '<span class="badge badge-warn"><span class="badge-dot"></span>Transferência</span>';
      else if (c.status === 'queue') statusBadge = '<span class="badge badge-warn"><span class="badge-dot"></span>Na fila</span>';
      else if (c.status === 'waiting_client') statusBadge = '<span class="badge badge-info"><span class="badge-dot"></span>Aguard. cliente</span>';
      else statusBadge = '<span class="badge badge-ok"><span class="badge-dot"></span>Em atendimento</span>';

      return `
        <button type="button" class="conv-item ${isActive ? 'active' : ''}" data-action="select-conv" data-conv-id="${c.id}">
          <div class="conv-item-top">
            <span class="conv-item-name">${escapeHtml(c.contactName)}</span>
            <span class="conv-item-wait ${waitLong ? 'wait-long' : ''}">${c.status === 'queue' ? 'Espera ' + formatWait(c.waitingSince) : formatTime(c.lastActivityAt)}</span>
          </div>
          <div class="conv-item-preview">${escapeHtml(preview)}</div>
          <div class="conv-item-meta">
            <div class="conv-item-tags">
              <span class="badge">${escapeHtml(QUEUES[c.queueId].short)}</span>
              ${statusBadge}
              ${hasFailed ? '<span class="badge badge-err">Falha</span>' : ''}
            </div>
            <div style="display:flex; align-items:center; gap:5px;">
              <span style="font-size:11px; color:var(--text-muted);">${owner ? escapeHtml(owner.name.split(' ')[0]) : 'Sem resp.'}</span>
              ${c.unreadCount > 0 ? `<span class="unread-dot">${c.unreadCount}</span>` : ''}
            </div>
          </div>
        </button>
      `;
    }

    function renderChatPane(c) {
      const state = getState();
      const user = getCurrentUser();
      const owner = getUser(c.ownerId);
      const canClaim = canClaimConversation(user, c);
      const canSend = canSendWhatsapp(user, c);
      const orders = getConvOrders(c.id);
      const pt = c.pendingTransfer;
      const ptTo = pt ? getUser(pt.toUserId) : null;
      const ptFrom = pt ? getUser(pt.fromUserId) : null;
      const draftKey = `${user.id}:${c.id}`;
      const draftValue = state.drafts[draftKey] || '';

      const notices = []; let transferActions = "";
      if (c.sharedPhone) {
        notices.push(`
          <div class="chat-notice-bar chat-notice-warn">
            <span title="${escapeHtml(c.sharedPhoneNote)}">${ICON.alert} Telefone compartilhado. Confirme a identidade.</span>
            <button type="button" class="btn btn-xs" data-action="focus-sheet-ficha">Conferir pessoas</button>
          </div>
        `);
      }
      if (pt) {
        const canAct = user.id === pt.toUserId || user.permissions.supervision || user.permissions.admin;
        transferActions = `            ${canAct ? `<button type="button" class="btn btn-xs btn-ok" data-action="accept-transfer" data-conv-id="${c.id}">${ICON.check} Aceitar</button>` : ''}
              ${canAct ? `<button type="button" class="btn btn-xs btn-danger" data-action="open-refuse-transfer" data-conv-id="${c.id}">Recusar</button>` : ''}`;
        notices.push(`
          <div class="chat-notice-bar chat-notice-info">
            <div>
              <strong>Transferência pendente:</strong> ${escapeHtml(ptFrom ? ptFrom.name : '')} → <strong>${escapeHtml(ptTo ? ptTo.name : '')}</strong> (${escapeHtml(QUEUES[pt.targetQueueId].label)}).
              <div style="margin-top:4px;">${escapeHtml(pt.summary)}</div><div>Até o aceite, só ${escapeHtml(owner ? owner.name : "o responsável")} pode responder.</div>
            </div>

          </div>
        `);
      }

      return `
        <div class="chat-header">
          <div class="chat-header-main">
            <div>
              <div class="chat-contact-title">
                <h2 class="chat-contact-name">${escapeHtml(c.contactName)}</h2>
                <span class="badge badge-dark mono">${escapeHtml(c.ref)}</span>
                <span class="badge">${escapeHtml(QUEUES[c.queueId].label)}</span>
                ${orders.length > 0 ? `<span class="badge badge-info">${orders.length} pedido(s)</span>` : ''}
              </div>
              <div class="chat-contact-sub">
                <span class="mono">${escapeHtml(c.phone)}</span>
                <span>·</span>
                <span>Responsável ativo: <strong>${owner ? escapeHtml(owner.name) : 'Aguardando na fila (' + formatWait(c.waitingSince) + ')'}</strong></span>
                <span>·</span>
                <span>Bot: <strong>${c.botPaused ? 'Pausado' : 'Ativo'}</strong></span>
              </div>
            </div>
            <div class="chat-actions">${transferActions}
              ${canClaim ? `<button type="button" class="btn btn-sm btn-primary" data-action="claim-conv" data-conv-id="${c.id}">${ICON.check} Assumir atendimento</button>` : ''}
              ${c.status !== 'closed' && c.ownerId && user.permissions.transfer && (c.ownerId === user.id || user.permissions.supervision || user.permissions.admin)
                ? `<button type="button" class="btn btn-sm" data-action="open-transfer-modal" data-conv-id="${c.id}">${ICON.transfer} Transferir</button>`
                : ''}
              ${c.status !== 'closed' && c.ownerId && (c.ownerId === user.id || user.permissions.supervision || user.permissions.admin)
                ? `<button type="button" class="btn btn-sm" data-action="release-queue" data-conv-id="${c.id}">Devolver à fila</button>`
                : ''}
              ${c.status !== 'closed' && (c.ownerId === user.id || user.permissions.supervision || user.permissions.admin)
                ? `<button type="button" class="btn btn-sm btn-danger" data-action="open-close-modal" data-conv-id="${c.id}">Encerrar</button>`
                : ''}
              ${c.status === 'closed'
                ? `<button type="button" class="btn btn-sm btn-primary" data-action="reopen-conv" data-conv-id="${c.id}">Retomar atendimento</button>`
                : ''}
              <button type="button" class="btn btn-sm" data-action="open-sim-menu" data-conv-id="${c.id}" title="Simular eventos de WhatsApp">${ICON.bolt} Simular</button>
            </div>
          </div>

        </div>

        <div class="chat-messages" id="chat-messages-scroll">
          ${c.messages.map(m => renderMessageItem(m, c)).join('')}
          ${state.composerMode === 'whatsapp' && !canSend && !pt ? `
            <div class="composer-lock-banner">
              <span>
                ${c.status === 'closed'
                  ? 'Atendimento encerrado. Clique em "Retomar atendimento" para enviar mensagens.'
                  : owner
                    ? `Só <strong>${escapeHtml(owner.name)}</strong> pode responder. Para ajudar, use uma nota interna.`
                    : "Assuma o atendimento para pausar o bot e responder."}
              </span>

            </div>
          ` : ''}

          ${notices.join('')}
        </div>

        <div class="composer">
          <div class="composer-mode-bar">
            <div class="composer-tabs" role="group" aria-label="Canal de envio">
              <button type="button" class="composer-tab ${state.composerMode === 'whatsapp' ? 'active-wa' : ''}" aria-pressed="${state.composerMode === 'whatsapp'}" data-action="composer-mode" data-mode="whatsapp">
                WhatsApp institucional
              </button>
              <button type="button" class="composer-tab ${state.composerMode === 'note' ? 'active-note' : ''}" aria-pressed="${state.composerMode === 'note'}" data-action="composer-mode" data-mode="note">
                ${ICON.lock} Nota interna privada
              </button>
            </div>
            <div class="composer-channel-info">
              ${state.composerMode === 'whatsapp'
                ? `<label class="perm-check" title="Testa o bloqueio de envio quando a assinatura automática falha">
                     <input type="checkbox" data-action="toggle-sig-fail" ${state.simulateSignatureFailure ? 'checked' : ''}>
                     <span>Simular falha de assinatura</span>
                   </label>`
                : '<span>Visível apenas à equipe · Nunca enviada ao cliente</span>'}
            </div>
          </div>

          ${state.showQuickReplies && state.composerMode === 'whatsapp' ? `
            <div class="quick-replies-box">
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; color:var(--text-muted); padding:0 2px;">
                <strong>Modelos de resposta rápida</strong>
                <button type="button" class="btn btn-xs btn-ghost" data-action="toggle-quick-replies">Fechar</button>
              </div>
              ${state.quickReplies.map(qr => `
                <button type="button" class="quick-reply-item" data-action="insert-quick-reply" data-qr-id="${qr.id}">
                  <div style="display:flex; justify-content:space-between; margin-bottom:2px;">
                    <strong>${escapeHtml(qr.title)}</strong>
                    <span class="badge">${escapeHtml(qr.category)}</span>
                  </div>
                  <div style="color:var(--text-secondary);">${escapeHtml(qr.text)}</div>
                </button>
              `).join('')}
            </div>
          ` : ''}

          <div class="composer-box ${state.composerMode === 'note' ? 'mode-note' : ''}">
            <div class="composer-sender-strip">
              ${state.composerMode === 'whatsapp'
                ? `<span><strong>Canal:</strong> WhatsApp oficial (simulado) · <strong>Remetente automático:</strong> ${escapeHtml(user.signature)}</span>
                   <span class="badge ${state.simulateSignatureFailure ? 'badge-err' : 'badge-ok'}">${state.simulateSignatureFailure ? 'Assinatura com falha' : 'Assinatura ativa'}</span>`
                : `<span>${ICON.lock} <strong>Nota privada da equipe</strong> · Autor: ${escapeHtml(user.name)} · Zero envio ao WhatsApp</span>`}
            </div>
            <textarea
              id="composer-textarea" rows="1"
              class="composer-textarea"
              aria-label="${state.composerMode === 'whatsapp' ? 'Resposta ao cliente no WhatsApp institucional' : 'Nota interna privada da equipe (não enviada ao WhatsApp)'}"
              placeholder="${state.composerMode === 'whatsapp' ? 'Escreva a resposta ao cliente (Ctrl+Enter para enviar)...' : 'Escreva uma observação interna para a equipe (nunca será enviada ao WhatsApp)...'}"
            >${escapeHtml(draftValue)}</textarea>
            <div class="composer-toolbar">
              <div class="composer-tools-left">
                ${state.composerMode === 'whatsapp' ? `
                  <button type="button" class="btn btn-xs" data-action="toggle-quick-replies">${ICON.bolt} Respostas rápidas</button>
                  <button type="button" class="btn btn-xs" data-action="send-sim-attachment" ${!canSend ? 'disabled' : ''}>${ICON.clip} Anexar PDF</button>
                  <button type="button" class="btn btn-xs" data-action="send-sim-audio" ${!canSend ? 'disabled' : ''}>${ICON.mic} Enviar áudio</button>
                ` : '<span style="font-size:11px; color:var(--note-fg);">Notas internas ficam registradas na linha do tempo e na auditoria.</span>'}
              </div>
              <button type="button" class="btn btn-sm ${state.composerMode === 'whatsapp' ? 'btn-primary' : 'btn-warn'}" data-action="send-composer">
                ${state.composerMode === 'whatsapp' ? `${ICON.send} Enviar no WhatsApp` : `${ICON.lock} Salvar nota interna`}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    function renderMessageItem(m, conv) {
      if (m.kind === 'system') {
        return `
          <div class="msg-row system">
            <div class="msg-system-pill">${escapeHtml(m.text)} · ${formatTime(m.time)}</div>
          </div>
        `;
      }

      if (m.kind === 'internal_note') {
        return `
          <div class="msg-row internal-note">
            <div class="msg-bubble">
              <div class="msg-signature">${ICON.lock} Nota interna privada · ${escapeHtml(m.senderName || 'Equipe')} <span class="badge badge-warn" style="margin-left:auto;">Não enviada ao WhatsApp</span></div>
              <div class="msg-body">${escapeHtml(m.text)}</div>
              <div class="msg-meta">${formatDateTime(m.time)}</div>
            </div>
          </div>
        `;
      }

      const isOut = m.kind === 'whatsapp_out' || m.kind === 'bot';
      const isBot = m.kind === 'bot';
      const user = getCurrentUser();

      let statusLabel = '';
      if (isOut) {
        if (m.status === 'read') statusLabel = 'Lida';
        else if (m.status === 'delivered') statusLabel = 'Entregue';
        else if (m.status === 'failed') statusLabel = 'Falha na entrega';
        else statusLabel = 'Enviada';
      }

      return `
        <div class="msg-row ${isOut ? 'outbound' : 'inbound'} ${isBot ? 'is-bot' : ''}">
          <div class="msg-bubble">
            ${isOut ? `<div class="msg-signature">${escapeHtml(m.signature || 'Assinatura não informada')}</div>` : `<div class="msg-signature" style="color:var(--text-secondary); opacity:1;">${escapeHtml(conv.contactName)} · WhatsApp</div>`}
            ${m.isAudio ? `
              <div class="msg-audio-box">
                <button type="button" class="btn btn-xs" data-action="play-audio-demo" data-msg-id="${m.id}" aria-label="Reproduzir áudio simulado (${escapeHtml(m.audioDuration || '0:18')})">▶ ${escapeHtml(m.audioDuration || '0:18')}</button>
                <div class="audio-wave" aria-hidden="true">
                  <span style="height:8px"></span><span style="height:15px"></span><span style="height:11px"></span><span style="height:18px"></span><span style="height:13px"></span><span style="height:9px"></span><span style="height:16px"></span><span style="height:10px"></span>
                </div>
                <span style="font-size:11.5px; opacity:0.85;">Áudio simulado</span>
              </div>
            ` : ''}
            <div class="msg-body">${escapeHtml(m.text)}</div>
            ${m.attachment ? `
              <div class="msg-attachment">
                <span>${ICON.file} <strong>${escapeHtml(m.attachment.name)}</strong> (${escapeHtml(m.attachment.size || 'PDF')})</span>
                <button type="button" class="btn btn-xs" data-action="preview-attachment" data-name="${escapeHtml(m.attachment.name)}" ${!user.permissions.downloadAttachment ? 'disabled title="Perfil sem permissão de download de anexos"' : ''}>
                  ${user.permissions.downloadAttachment ? 'Visualizar' : 'Bloqueado'}
                </button>
              </div>
            ` : ''}
            ${m.status === 'failed' ? `
              <div class="msg-failed-bar">
                <span>${ICON.alert} ${escapeHtml(m.errorReason || 'Falha de entrega. Reenvio automático desabilitado.')}</span>
                <button type="button" class="btn btn-xs btn-danger" data-action="manual-resend" data-conv-id="${conv.id}" data-msg-id="${m.id}">Conferir e reenviar</button>
              </div>
            ` : ''}
            <div class="msg-meta">
              <span>${formatTime(m.time)}</span>
              ${statusLabel ? `<span>· ${statusLabel}</span>` : ''}
            </div>
          </div>
        </div>
      `;
    }

    function renderRightSheet(c) {
      const state = getState();
      const orders = getConvOrders(c.id);
      const totalDajes = orders.reduce((acc, o) => acc + o.dajes.length, 0);
      const isProtesto = c.queueId === 'protesto' || orders.some(o => o.sector === 'Protesto');

      return `
        <div class="sheet-tabs" role="tablist" aria-label="Seções da ficha do atendimento">
          <button type="button" role="tab" aria-selected="${state.inboxSheetTab === 'ficha'}" aria-controls="sheet-tabpanel" tabindex="${state.inboxSheetTab === 'ficha' ? '0' : '-1'}" class="sheet-tab ${state.inboxSheetTab === 'ficha' ? 'active' : ''}" data-action="sheet-tab" data-tab="ficha">Ficha & Pedidos (${orders.length})</button>
          <button type="button" role="tab" aria-selected="${state.inboxSheetTab === 'daje'}" aria-controls="sheet-tabpanel" tabindex="${state.inboxSheetTab === 'daje' ? '0' : '-1'}" class="sheet-tab ${state.inboxSheetTab === 'daje' ? 'active' : ''}" data-action="sheet-tab" data-tab="daje">${isProtesto && totalDajes === 0 ? 'Protesto manual' : `DAJE (${totalDajes})`}</button>
          <button type="button" role="tab" aria-selected="${state.inboxSheetTab === 'historico'}" aria-controls="sheet-tabpanel" tabindex="${state.inboxSheetTab === 'historico' ? '0' : '-1'}" class="sheet-tab ${state.inboxSheetTab === 'historico' ? 'active' : ''}" data-action="sheet-tab" data-tab="historico">Histórico</button>
        </div>
        <div class="sheet-body" id="sheet-tabpanel" role="tabpanel">
          ${state.inboxSheetTab === 'ficha' ? renderSheetFichaTab(c, orders) : ''}
          ${state.inboxSheetTab === 'daje' ? renderSheetDajeProtestoTab(c, orders) : ''}
          ${state.inboxSheetTab === 'historico' ? renderSheetHistoryTab(c) : ''}
        </div>
      `;
    }

    function renderSheetFichaTab(c, orders) {
      return `
        <!-- Contato & Pessoas -->
        <div class="sheet-section">
          <div class="sheet-section-header">
            <span class="sheet-section-title">Contato & Pessoas vinculadas</span>
            <button type="button" class="btn btn-xs" data-action="open-add-person" data-conv-id="${c.id}">${ICON.plus} Pessoa</button>
          </div>
          <div style="font-size:12px; margin-bottom:8px;">
            <div><strong>Canal WhatsApp:</strong> <span class="mono">${escapeHtml(c.phone)}</span></div>
            <div style="color:var(--text-muted); font-size:11px; margin-top:2px;">O número sozinho não comprova identidade. Confira vínculo e autorização antes de dados restritos.</div>
          </div>
          ${c.persons.map(p => `
            <div class="person-row">
              <div style="min-width:0;">
                <div style="font-weight:600; font-size:12.5px;">${escapeHtml(p.name)}</div>
                <div style="font-size:11px; color:var(--text-muted);">${escapeHtml(p.relation)} · ${escapeHtml(p.docHint)}</div>
                <div style="margin-top:4px;">
                  ${p.verified
                    ? `<span class="badge badge-ok">Identidade conferida</span> <span style="font-size:10.5px; color:var(--text-muted);">por ${escapeHtml(p.verifiedBy)}</span>`
                    : `<span class="badge badge-warn">Conferência pendente</span>`}
                </div>
              </div>
              <button type="button" class="btn btn-xs" data-action="toggle-person-verified" data-conv-id="${c.id}" data-person-id="${p.id}">
                ${p.verified ? 'Revalidar' : 'Confirmar'}
              </button>
            </div>
          `).join('')}

          <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-top:8px;">
            ${c.tags.map(t => `<span class="badge">${escapeHtml(t)}</span>`).join('')}
            <button type="button" class="btn btn-xs btn-ghost" data-action="open-add-tag" data-conv-id="${c.id}">+ Tag</button>
          </div>
        </div>

        <!-- Pedidos vinculados (Uma conversa, vários pedidos) -->
        <div class="sheet-section">
          <div class="sheet-section-header">
            <span class="sheet-section-title">Pedidos nesta conversa (${orders.length})</span>
            <button type="button" class="btn btn-xs btn-primary" data-action="open-new-order" data-conv-id="${c.id}">${ICON.plus} Novo pedido</button>
          </div>
          <div style="font-size:11px; color:var(--text-muted); margin-bottom:8px;">
            Cada referência (PED-...) é interna de atendimento — não substitui o protocolo oficial da serventia.
          </div>
          ${orders.length === 0
            ? '<div style="font-size:12px; color:var(--text-muted); padding:10px 0;">Nenhum pedido aberto ainda. Crie um pedido para acompanhar etapas, documentos e DAJE.</div>'
            : orders.map(o => renderOrderCard(o)).join('')
          }
        </div>
      `;
    }

    function renderOrderCard(o) {
      const owner = getUser(o.ownerId);
      const stages = STAGES_BY_SECTOR[o.sector] || STAGES_BY_SECTOR.Notas;
      const paidCount = o.dajes.filter(d => d.status === 'Pago (confirmado)').length;

      return `
        <div class="order-card">
          <div class="order-card-head">
            <div>
              <div class="order-ref">${escapeHtml(o.ref)} · ${escapeHtml(QUEUES[o.queueId].label)}</div>
              <div class="order-title">${escapeHtml(o.service)}</div>
            </div>
            <span class="badge ${o.waitingOn === 'cliente' ? 'badge-info' : 'badge-warn'}">
              ${o.waitingOn === 'cliente' ? 'Aguard. cliente' : 'Aguard. equipe'}
            </span>
          </div>

          <div style="font-size:11.5px; color:var(--text-secondary); margin-bottom:6px;">
            <strong>Partes:</strong> ${escapeHtml(o.parties)}
          </div>

          <div class="order-meta-grid">
            <div class="meta-kv">
              <span class="meta-k">Etapa atual</span>
              <select class="select" style="padding:3px 6px; font-size:11.5px; margin-top:2px;" aria-label="Etapa atual do pedido ${escapeHtml(o.ref)}" data-action="change-order-stage" data-order-id="${o.id}">
                ${stages.map(st => `<option value="${escapeHtml(st)}" ${st === o.stage ? 'selected' : ''}>${escapeHtml(st)}</option>`).join('')}
              </select>
            </div>
            <div class="meta-kv">
              <span class="meta-k">Responsável / Prazo</span>
              <span class="meta-v">${owner ? escapeHtml(owner.name.split(' ')[0]) : 'A definir'} · ${escapeHtml(o.dueDate || '—')}</span>
            </div>
          </div>

          <div style="font-size:11.5px; background:var(--bg-subtle); padding:6px 8px; border-radius:var(--radius-xs); margin-bottom:7px;">
            <strong>Próxima ação:</strong> ${escapeHtml(o.nextAction)}
          </div>

          ${o.sector === 'Notas' ? `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:11.5px; margin-bottom:6px;">
              <span>Viz Wise: <strong class="mono">${escapeHtml(o.vizWiseRef || 'Não vinculado')}</strong></span>
              <span>DAJE: <strong>${paidCount}/${o.dajes.length} pago(s)</strong></span>
            </div>
          ` : ''}

          ${o.checklist.length > 0 ? `
            <div style="margin:6px 0;">
              <div style="font-size:10.5px; font-weight:700; text-transform:uppercase; color:var(--text-muted); margin-bottom:3px;">Documentos & pendências</div>
              ${o.checklist.map(item => `
                <label class="checklist-item">
                  <input type="checkbox" data-action="toggle-checklist" data-order-id="${o.id}" data-item-id="${item.id}" ${item.done ? 'checked' : ''}>
                  <span style="${item.done ? 'text-decoration:line-through; color:var(--text-muted);' : ''}">${escapeHtml(item.text)} <em style="color:var(--text-muted);">(${escapeHtml(item.party)})</em></span>
                </label>
              `).join('')}
            </div>
          ` : ''}

          <div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:8px;">
            <button type="button" class="btn btn-xs" data-action="toggle-order-waiting" data-order-id="${o.id}">Alternar aguardo</button>
            <button type="button" class="btn btn-xs" data-action="open-edit-order" data-order-id="${o.id}">Editar ação</button>
            <button type="button" class="btn btn-xs" data-action="open-add-checklist" data-order-id="${o.id}">+ Pendência</button>
            ${o.sector === 'Notas' ? `<button type="button" class="btn btn-xs" data-action="sheet-tab" data-tab="daje">Gerenciar DAJE</button>` : ''}
            ${o.sector === 'Protesto' ? `<button type="button" class="btn btn-xs" data-action="sheet-tab" data-tab="daje">Consulta manual</button>` : ''}
          </div>
        </div>
      `;
    }

    function renderSheetDajeProtestoTab(c, orders) {
      const notasOrders = orders.filter(o => o.sector === 'Notas');
      const protestoOrders = orders.filter(o => o.sector === 'Protesto');
      const parts = [];

      // DAJE Manual Section (Notas)
      if (notasOrders.length > 0 || c.queueId.startsWith('notas_')) {
        parts.push(`
          <div class="sheet-section">
            <div class="sheet-section-header">
              <span class="sheet-section-title">DAJE Manual — Notas</span>
              <button type="button" class="btn btn-xs" data-action="open-daje-shortcuts">${ICON.external} Fontes oficiais</button>
            </div>
            <div style="font-size:11.5px; color:var(--text-secondary); background:var(--bg-subtle); padding:8px; border-radius:var(--radius-sm); margin-bottom:10px; border:1px solid var(--border-hairline);">
              <strong>Regra do piloto:</strong> somente consulta manual de pagamento. Sem emissão, cobrança ou cálculo de emolumentos. Comprovante enviado no WhatsApp <strong>não</strong> confirma pagamento.
            </div>
            ${notasOrders.length === 0
              ? '<div style="font-size:12px; color:var(--text-muted);">Abra um pedido de Notas na aba Ficha para vincular guias DAJE.</div>'
              : notasOrders.map(o => {
                  const paid = o.dajes.filter(d => d.status === 'Pago (confirmado)').length;
                  const partialWarn = o.dajes.length > 1 && paid > 0 && paid < o.dajes.length;
                  return `
                    <div style="border-top:1px solid var(--border-hairline); padding-top:10px; margin-top:8px;">
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                        <div>
                          <div class="order-ref">${escapeHtml(o.ref)}</div>
                          <div style="font-weight:600; font-size:12.5px;">${escapeHtml(o.service)}</div>
                          <div style="font-size:11px; color:var(--text-muted);">Ref. Viz Wise: <strong class="mono">${escapeHtml(o.vizWiseRef || '—')}</strong></div>
                        </div>
                        <button type="button" class="btn btn-xs btn-primary" data-action="open-add-daje" data-order-id="${o.id}">${ICON.plus} Guia DAJE</button>
                      </div>
                      ${partialWarn ? `
                        <div class="chat-notice-bar chat-notice-warn" style="margin-bottom:8px; font-size:11px;">
                          <span>${ICON.alert} <strong>${paid} de ${o.dajes.length} guias pagas:</strong> uma guia paga não liquida as demais nem libera o ato automaticamente.</span>
                        </div>
                      ` : ''}
                      ${o.dajes.length === 0
                        ? '<div style="font-size:12px; color:var(--text-muted); margin-bottom:6px;">Nenhuma guia vinculada.</div>'
                        : o.dajes.map(d => `
                          <div class="daje-card">
                            <div class="daje-top">
                              <span class="daje-number">${escapeHtml(d.number)}</span>
                              <span class="badge ${dajeBadgeClass(d.status)}"><span class="badge-dot"></span>${escapeHtml(d.status)}</span>
                            </div>
                            <div class="daje-details">
                              <div><strong>Tipo:</strong> Conferência manual · <strong>Fonte:</strong> ${escapeHtml(d.source)}</div>
                              <div><strong>Última conferência:</strong> ${d.checkedAt ? `${formatDateTime(d.checkedAt)} (${escapeHtml(d.checkedBy)})` : 'Ainda não conferida'}</div>
                              ${d.lastConfirmedAt ? `<div style="color:var(--st-ok-fg);"><strong>Última confirmação preservada:</strong> ${formatDateTime(d.lastConfirmedAt)} (${escapeHtml(d.lastConfirmedBy)})</div>` : ''}
                              ${d.notes ? `<div><em>Obs.: ${escapeHtml(d.notes)}</em></div>` : ''}
                            </div>
                            <div style="display:flex; gap:5px; margin-top:7px; flex-wrap:wrap;">
                              <button type="button" class="btn btn-xs" data-action="copy-daje" data-daje="${escapeHtml(d.number)}">${ICON.copy} Copiar número</button>
                              <button type="button" class="btn btn-xs btn-primary" data-action="open-check-daje" data-order-id="${o.id}" data-daje-id="${d.id}">Registrar conferência</button>
                            </div>
                          </div>
                        `).join('')}
                    </div>
                  `;
                }).join('')}
          </div>
        `);
      }

      // Protesto Manual Section
      if (protestoOrders.length > 0 || c.queueId === 'protesto') {
        parts.push(`
          <div class="sheet-section">
            <div class="sheet-section-header">
              <span class="sheet-section-title">Protesto — Consulta Manual</span>
              <span class="badge badge-info">Sem integração externa</span>
            </div>
            <div style="font-size:11.5px; color:var(--text-secondary); background:var(--bg-subtle); padding:8px; border-radius:var(--radius-sm); margin-bottom:10px; border:1px solid var(--border-hairline);">
              O setor de Protesto possui fila própria e consultas exclusivamente manuais. Registre referência, resultado, responsável, data e próxima ação.
            </div>
            ${protestoOrders.length === 0
              ? `<button type="button" class="btn btn-sm btn-primary btn-block" data-action="open-new-order" data-conv-id="${c.id}">Criar pedido de Protesto</button>`
              : protestoOrders.map(o => `
                <div style="margin-bottom:10px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <div>
                      <div class="order-ref">${escapeHtml(o.ref)}</div>
                      <strong style="font-size:12.5px;">${escapeHtml(o.service)}</strong>
                    </div>
                    <button type="button" class="btn btn-xs btn-primary" data-action="open-protesto-log" data-order-id="${o.id}">${ICON.plus} Registrar consulta</button>
                  </div>
                  ${o.protestoLogs.length === 0
                    ? '<div style="font-size:12px; color:var(--text-muted);">Nenhuma consulta manual registrada ainda.</div>'
                    : o.protestoLogs.map(pl => `
                      <div class="daje-card">
                        <div class="daje-top">
                          <span class="mono" style="font-weight:700;">${escapeHtml(pl.reference)}</span>
                          <span style="font-size:11px; color:var(--text-muted);">${formatDateTime(pl.date)}</span>
                        </div>
                        <div class="daje-details">
                          <div><strong>Resultado:</strong> ${escapeHtml(pl.result)}</div>
                          <div><strong>Responsável:</strong> ${escapeHtml(pl.responsible)}</div>
                          <div><strong>Próxima ação:</strong> ${escapeHtml(pl.nextAction)}</div>
                        </div>
                      </div>
                    `).join('')}
                </div>
              `).join('')}
          </div>
        `);
      }

      if (parts.length === 0) {
        parts.push(`
          <div class="sheet-section">
            <div class="sheet-section-title" style="margin-bottom:6px;">DAJE & Protesto</div>
            <p style="font-size:12px; color:var(--text-muted); margin:0 0 10px;">Este atendimento ainda está em Triagem. Crie um pedido de Notas ou Protesto para gerenciar guias DAJE ou registrar consulta manual de Protesto.</p>
            <button type="button" class="btn btn-sm btn-primary" data-action="open-new-order" data-conv-id="${c.id}">${ICON.plus} Abrir pedido</button>
          </div>
        `);
      }

      return parts.join('');
    }

    function renderSheetHistoryTab(c) {
      const state = getState();
      const relatedAudit = state.auditLog.filter(a => a.summary.includes(c.ref) || getConvOrders(c.id).some(o => a.summary.includes(o.ref)));
      return `
        <div class="sheet-section">
          <div class="sheet-section-header">
            <span class="sheet-section-title">Trilha de auditoria deste atendimento</span>
          </div>
          ${relatedAudit.length === 0
            ? '<div style="font-size:12px; color:var(--text-muted);">Sem eventos adicionais registrados ainda.</div>'
            : relatedAudit.map(a => `
              <div style="padding:7px 0; border-bottom:1px solid var(--border-hairline); font-size:12px;">
                <div style="display:flex; justify-content:space-between; gap:6px; margin-bottom:2px;">
                  <strong>${escapeHtml(a.actorName)}</strong>
                  <span style="font-size:11px; color:var(--text-muted);">${formatDateTime(a.time)}</span>
                </div>
                <div style="color:var(--text-secondary);">${escapeHtml(a.summary)}</div>
              </div>
            `).join('')}
        </div>
        <div class="sheet-section">
          <div class="sheet-section-title" style="margin-bottom:6px;">Privacidade & PWA no celular</div>
          <ul style="margin:0; padding-left:16px; font-size:11.5px; color:var(--text-secondary); display:flex; flex-direction:column; gap:5px;">
            <li>Notificações de tela bloqueada nunca exibem conteúdo ou nome de clientes.</li>
            <li>Anexos e documentos não ficam salvos offline no dispositivo.</li>
            <li>Histórico e autoria permanecem preservados mesmo em troca de turno ou desligamento.</li>
          </ul>
        </div>
      `;
    }

    return {
      getFilteredConversations,
      renderInboxView,
      renderConvListItem,
      renderChatPane,
      renderMessageItem,
      renderRightSheet,
      renderSheetFichaTab,
      renderOrderCard,
      renderSheetDajeProtestoTab,
      renderSheetHistoryTab
    };
  }

  demo.createInboxView = createInboxView;
})(window);
