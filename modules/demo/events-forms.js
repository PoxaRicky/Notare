/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Eventos de entrada, teclado, alterações e formulários
   Handlers de input, keydown acessível, change e submit de formulários do treinamento.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function bindFormAndInputEvents(deps) {
    const {
      getState,
      persist,
      renderAll,
      domain,
      ui,
      shell,
      actions,
      constants,
      utils,
      documentRef
    } = deps;

    const document = documentRef;
    const {
      addAudit, getUser, getCurrentUser, getConv,
      countActiveSuperadmins, selectedTeamChannel
    } = domain;
    const {
      getFocusableElements, closeMobileNav, showToast,
      closeModal, scrollChatToBottom
    } = ui;
    const { closeProfileMenu } = shell;
    const {
      sendComposerMessage, requestTransfer, refuseTransfer, closeConversation
    } = actions;
    const { QUEUES, STAGES_BY_SECTOR } = constants;
    const { nowIso, uid } = utils;

    document.addEventListener('input', (e) => {
      const state = getState();
      const t = e.target;
      if (t.id === 'inbox-search-input') {
        state.inboxSearch = t.value;
        const pos = t.selectionStart;
        renderAll();
        const el = document.getElementById('inbox-search-input');
        if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      } else if (t.id === 'clients-search-input') {
        state.clientsSearch = t.value;
        const pos = t.selectionStart;
        renderAll();
        const el = document.getElementById('clients-search-input');
        if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      } else if (t.id === 'composer-textarea') {
        const conv = getConv(state.selectedConvId);
        if (conv) {
          state.drafts[`${state.currentUserId}:${conv.id}`] = t.value;
          persist();
        }
      }
    });

    document.addEventListener('keydown', (e) => {
      const modalRoot = document.getElementById('modal-root');
      const modalOpen = modalRoot && !modalRoot.hidden;
      const externalDialogOpen = Boolean(document.querySelector('dialog.notare-panel[open]'));

      // Keep Tab focus trapped inside open app modal
      if (modalOpen && e.key === 'Tab') {
        const card = modalRoot.querySelector('.modal-card');
        const focusables = getFocusableElements(card);
        if (focusables.length === 0) {
          e.preventDefault();
          if (card) card.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (!card.contains(document.activeElement) || document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (!card.contains(document.activeElement) || document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }

      // Arrow key navigation inside profile menu
      const profMenu = document.getElementById('profile-menu');
      if (profMenu && !profMenu.hidden && profMenu.contains(document.activeElement)) {
        const items = [...profMenu.querySelectorAll('[role="menuitem"]:not([disabled])')];
        const idx = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' && items.length) {
          e.preventDefault();
          items[(idx + 1) % items.length].focus();
          return;
        }
        if (e.key === 'ArrowUp' && items.length) {
          e.preventDefault();
          items[(idx - 1 + items.length) % items.length].focus();
          return;
        }
        if (e.key === 'Home' && items.length) {
          e.preventDefault();
          items[0].focus();
          return;
        }
        if (e.key === 'End' && items.length) {
          e.preventDefault();
          items[items.length - 1].focus();
          return;
        }
      }

      // Arrow key navigation for ARIA tablists
      const activeTab = e.target && e.target.closest ? e.target.closest('[role="tablist"] [role="tab"]') : null;
      if (activeTab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        const tablist = activeTab.closest('[role="tablist"]');
        const tabs = [...tablist.querySelectorAll('[role="tab"]:not([disabled])')];
        const idx = tabs.indexOf(activeTab);
        if (idx !== -1 && tabs.length > 1) {
          e.preventDefault();
          let nextIdx = idx;
          if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
          else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = tabs.length - 1;
          tabs[nextIdx].click();
          // Ensure focus lands on the newly selected tab after renderAll
          const actionAttr = tabs[nextIdx].dataset.action;
          const valAttr = tabs[nextIdx].dataset.pane || tabs[nextIdx].dataset.tab;
          const attrName = tabs[nextIdx].dataset.pane ? 'data-pane' : 'data-tab';
          const refreshed = document.querySelector(`[data-action="${actionAttr}"][${attrName}="${valAttr}"]`);
          if (refreshed) refreshed.focus({ preventScroll: true });
          return;
        }
      }

      if (e.target && e.target.id === 'composer-textarea' && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        sendComposerMessage({});
        return;
      }

      if (e.key === 'Escape') {
        if (externalDialogOpen) return;
        if (modalOpen) {
          e.preventDefault();
          closeModal(true);
          return;
        }
        if (profMenu && !profMenu.hidden) {
          e.preventDefault();
          closeProfileMenu(true);
          return;
        }
        const nav = document.getElementById('main-nav');
        if (nav && nav.classList.contains('open')) {
          e.preventDefault();
          closeMobileNav(true);
        }
      }
    });

    document.addEventListener('change', (e) => {
      const state = getState();
      const t = e.target;
      const action = t.dataset.action;
      if (!action) return;

      switch (action) {
        case 'toggle-sig-fail':
          state.simulateSignatureFailure = t.checked;
          persist();
          renderAll();
          break;
        case 'change-order-stage': {
          const o = state.orders.find(x => x.id === t.dataset.orderId);
          if (o) {
            o.stage = t.value;
            addAudit('pedido', `Etapa de ${o.ref} alterada para "${o.stage}".`);
            persist();
            renderAll();
            showToast(`Etapa de ${o.ref} atualizada para ${o.stage}.`, 'ok');
          }
          break;
        }
        case 'toggle-checklist': {
          const o = state.orders.find(x => x.id === t.dataset.orderId);
          const item = o ? o.checklist.find(c => c.id === t.dataset.itemId) : null;
          if (item) {
            item.done = t.checked;
            persist();
            renderAll();
          }
          break;
        }
        case 'clients-sector-filter':
          state.clientsSectorFilter = t.value;
          renderAll();
          break;
        case 'clients-waiting-filter':
          state.clientsWaitingFilter = t.value;
          renderAll();
          break;
        case 'insert-team-mention': {
          if (!t.value) break;
          const inp = document.getElementById('team-msg-input');
          if (inp) {
            inp.value = (inp.value ? inp.value + ' ' : '') + t.value + ' ';
            inp.focus();
          }
          t.value = '';
          break;
        }
        case 'toggle-user-specialty': {
          const u = getUser(t.dataset.userId);
          const qid = t.dataset.queueId;
          if (u) {
            if (t.checked && !u.specialties.includes(qid)) u.specialties.push(qid);
            if (!t.checked) u.specialties = u.specialties.filter(q => q !== qid);
            addAudit('permissoes', `Fila ${QUEUES[qid].label} ${t.checked ? 'habilitada' : 'removida'} para ${u.name}.`);
            persist();
            renderAll();
          }
          break;
        }
        case 'toggle-user-perm': {
          const u = getUser(t.dataset.userId);
          const perm = t.dataset.perm;
          if (u) {
            if (!t.checked && u.role === 'superadmin' && (perm === 'admin' || perm === 'managePermissions') && countActiveSuperadmins() <= 1) {
              t.checked = true;
              showToast('Não é permitido remover administração do último superadministrador ativo.', 'err');
              return;
            }
            u.permissions[perm] = t.checked;
            addAudit('permissoes', `Permissão "${perm}" ${t.checked ? 'concedida' : 'retirada'} para ${u.name}.`);
            persist();
            renderAll();
          }
          break;
        }
        case 'change-user-availability': {
          const u = getUser(t.dataset.userId);
          if (u) {
            u.availability = t.value;
            addAudit('equipe', `Disponibilidade de ${u.name} alterada para ${u.availability}.`);
            persist();
            renderAll();
            showToast(`Status de ${u.name} atualizado para ${u.availability}.`, 'ok');
          }
          break;
        }
        case 'audit-filter':
          state.auditFilterType = t.value;
          renderAll();
          break;
        default:
          break;
      }
    });

    document.addEventListener('submit', (e) => {
      const state = getState();
      const form = e.target;
      if (!form || !form.id) return;
      e.preventDefault();

      switch (form.id) {
        case 'demo-login-form': {
          const u = getUser(state.loginSelectedUserId);
          if (!u || !u.active) {
            showToast('Selecione uma conta ativa para entrar.', 'err');
            return;
          }
          state.currentUserId = u.id;
          state.selectedTeamChannelId = 'ch_geral';
          state.loggedIn = true;
          state.activeView = 'inbox';
          addAudit('acesso', `Login individual com 2º fator simulado realizado por ${u.name}.`, u);
          persist();
          renderAll();
          showToast(`Bem-vindo(a), ${u.name}! Painel aberto na Caixa de Entrada.`, 'ok');
          break;
        }
        case 'transfer-form': {
          const convId = form.dataset.convId;
          const targetQueue = document.getElementById('tr-queue').value;
          const targetUser = document.getElementById('tr-user').value;
          const summary = document.getElementById('tr-summary').value;
          requestTransfer(convId, targetUser, targetQueue, summary);
          break;
        }
        case 'refuse-transfer-form': {
          refuseTransfer(form.dataset.convId, document.getElementById('refuse-reason').value.trim());
          break;
        }
        case 'close-conv-form': {
          const outcome = document.getElementById('close-outcome').value.trim();
          const nextEl = document.getElementById('close-next');
          closeConversation(form.dataset.convId, outcome, nextEl ? nextEl.value.trim() : '');
          break;
        }
        case 'add-person-form': {
          const conv = getConv(form.dataset.convId);
          if (conv) {
            conv.persons.push({
              id: uid('p'),
              name: document.getElementById('ap-name').value.trim(),
              relation: document.getElementById('ap-rel').value.trim(),
              docHint: document.getElementById('ap-doc').value.trim() || 'A conferir',
              verified: false,
              verifiedBy: null,
              verifiedAt: null
            });
            conv.sharedPhone = conv.persons.length > 1;
            if (conv.sharedPhone && !conv.sharedPhoneNote) {
              conv.sharedPhoneNote = 'Mais de uma pessoa vinculada a este número. Conferir identidade antes de revelar dados restritos.';
            }
            persist();
            closeModal();
            renderAll();
            showToast('Pessoa vinculada ao contato.', 'ok');
          }
          break;
        }
        case 'add-tag-form': {
          const conv = getConv(form.dataset.convId);
          const tag = document.getElementById('at-tag').value.trim();
          if (conv && tag && !conv.tags.includes(tag)) {
            conv.tags.push(tag);
            persist();
          }
          closeModal();
          renderAll();
          break;
        }
        case 'new-order-form': {
          const conv = getConv(form.dataset.convId);
          const queueId = document.getElementById('no-queue').value;
          const sector = QUEUES[queueId].sector;
          const prefix = sector === 'Protesto' ? 'PRO' : sector === 'Triagem' ? 'TRI' : 'NOT';
          const ref = `PED-${prefix}-2026-${String(100 + state.orders.length).slice(-3)}`;
          state.orders.unshift({
            id: uid('ord'),
            ref,
            convId: conv.id,
            sector,
            queueId,
            service: document.getElementById('no-service').value.trim(),
            parties: document.getElementById('no-parties').value.trim(),
            ownerId: conv.ownerId || state.currentUserId,
            stage: STAGES_BY_SECTOR[sector][0],
            waitingOn: 'equipe',
            nextAction: document.getElementById('no-next').value.trim(),
            dueDate: document.getElementById('no-due').value,
            vizWiseRef: document.getElementById('no-vizwise').value.trim(),
            dajes: [],
            protestoLogs: [],
            checklist: []
          });
          addAudit('pedido', `Pedido separado ${ref} (${QUEUES[queueId].label}) criado em ${conv.ref}.`);
          persist();
          closeModal();
          renderAll();
          showToast(`Pedido ${ref} criado nesta conversa.`, 'ok');
          break;
        }
        case 'edit-order-form': {
          const o = state.orders.find(x => x.id === form.dataset.orderId);
          if (o) {
            o.nextAction = document.getElementById('eo-next').value.trim();
            o.dueDate = document.getElementById('eo-due').value;
            o.ownerId = document.getElementById('eo-owner').value || null;
            const vw = document.getElementById('eo-vizwise');
            if (vw) o.vizWiseRef = vw.value.trim();
            addAudit('pedido', `Pedido ${o.ref} atualizado (próxima ação/prazo).`);
            persist();
            closeModal();
            renderAll();
            showToast(`Pedido ${o.ref} salvo.`, 'ok');
          }
          break;
        }
        case 'add-checklist-form': {
          const o = state.orders.find(x => x.id === form.dataset.orderId);
          if (o) {
            o.checklist.push({
              id: uid('ck'),
              text: document.getElementById('ck-text').value.trim(),
              party: document.getElementById('ck-party').value.trim(),
              done: false
            });
            persist();
            closeModal();
            renderAll();
            showToast('Pendência adicionada ao pedido.', 'ok');
          }
          break;
        }
        case 'add-daje-form': {
          const o = state.orders.find(x => x.id === form.dataset.orderId);
          const num = document.getElementById('daje-num').value.trim();
          if (o && num) {
            // Always store as string to preserve leading zeros!
            o.vizWiseRef = document.getElementById('daje-vw').value.trim();
            o.dajes.push({
              id: uid('dj'),
              number: String(num),
              status: 'A conferir',
              source: 'Ainda não consultada',
              checkedAt: null,
              checkedBy: null,
              lastConfirmedAt: null,
              lastConfirmedBy: null,
              manual: true,
              notes: document.getElementById('daje-note').value.trim()
            });
            addAudit('daje', `Guia DAJE ${num} vinculada ao pedido ${o.ref} com status inicial "A conferir".`);
            persist();
            closeModal();
            renderAll();
            showToast(`Guia DAJE ${num} vinculada (zeros iniciais preservados).`, 'ok');
          }
          break;
        }
        case 'check-daje-form': {
          const o = state.orders.find(x => x.id === form.dataset.orderId);
          const d = o ? o.dajes.find(x => x.id === form.dataset.dajeId) : null;
          if (o && d) {
            const newStatus = document.getElementById('cd-status').value;
            const source = document.getElementById('cd-source').value;
            const notes = document.getElementById('cd-notes').value.trim();
            const now = nowIso();
            const actorName = getCurrentUser().name;

            d.status = newStatus;
            d.source = source;
            d.checkedAt = now;
            d.checkedBy = actorName;
            d.manual = true;
            d.notes = notes;
            // Preserve previous confirmation if later check fails; update only on explicit Pago confirmation
            if (newStatus === 'Pago (confirmado)') {
              d.lastConfirmedAt = now;
              d.lastConfirmedBy = actorName;
            }
            addAudit('daje', `Conferência manual da guia ${d.number} (${o.ref}): "${newStatus}" via ${source}.`);
            persist();
            closeModal();
            renderAll();
            showToast(`DAJE ${d.number} atualizado para "${newStatus}" (conferência manual).`, 'ok');
          }
          break;
        }
        case 'protesto-log-form': {
          const o = state.orders.find(x => x.id === form.dataset.orderId);
          if (o) {
            const ref = document.getElementById('pl-ref').value.trim();
            const res = document.getElementById('pl-result').value.trim();
            const next = document.getElementById('pl-next').value.trim();
            o.protestoLogs.unshift({
              id: uid('pl'),
              reference: ref,
              result: res,
              responsible: getCurrentUser().name,
              date: nowIso(),
              nextAction: next
            });
            o.stage = 'Consulta manual registrada';
            o.nextAction = next;
            addAudit('protesto', `Consulta manual de Protesto (${ref}) registrada em ${o.ref}.`);
            persist();
            closeModal();
            renderAll();
            showToast(`Consulta manual de Protesto (${ref}) registrada.`, 'ok');
          }
          break;
        }
        case 'team-chat-form': {
          const inp = document.getElementById('team-msg-input');
          const ordSel = document.getElementById('team-order-link');
          const text = inp ? inp.value.trim() : '';
          const ch = selectedTeamChannel();
          if (ch && text) {
            ch.messages.push({
              id: uid('tm'),
              senderId: state.currentUserId,
              text,
              orderRef: ordSel && ordSel.value ? ordSel.value : null,
              time: nowIso()
            });
            state.metrics.teamMessagesCreated += 1;
            addAudit('equipe', `Mensagem interna enviada em ${ch.name} (nenhum envio ao WhatsApp).`);
            persist();
            renderAll();
            scrollChatToBottom();
            const newInp = document.getElementById('team-msg-input');
            if (newInp) newInp.focus();
          }
          break;
        }
        case 'redistribute-form': {
          const conv = getConv(form.dataset.convId);
          if (conv) {
            const newQueue = document.getElementById('rd-queue').value;
            const newOwnerId = document.getElementById('rd-user').value || null;
            const reason = document.getElementById('rd-reason').value.trim();
            conv.queueId = newQueue;
            conv.ownerId = newOwnerId;
            conv.pendingTransfer = null;
            conv.status = newOwnerId ? 'in_progress' : 'queue';
            if (!newOwnerId) conv.waitingSince = nowIso();
            conv.messages.push({
              id: uid('m'),
              kind: 'system',
              text: `Redistribuição pela supervisão (${getCurrentUser().name}): fila ${QUEUES[newQueue].label}, responsável ${newOwnerId ? getUser(newOwnerId).name : 'Fila'}. Motivo: ${reason}.`,
              time: nowIso()
            });
            addAudit('supervisao', `Redistribuiu ${conv.ref} para ${newOwnerId ? getUser(newOwnerId).name : 'fila ' + QUEUES[newQueue].label} (${reason}).`);
            persist();
            closeModal();
            renderAll();
            showToast(`Atendimento ${conv.ref} redistribuído.`, 'ok');
          }
          break;
        }
        case 'edit-sig-form': {
          const u = getUser(form.dataset.userId);
          if (u) {
            u.signature = document.getElementById('es-sig').value.trim();
            addAudit('configuracao', `Assinatura automática de ${u.name} atualizada para "${u.signature}".`);
            persist();
            closeModal();
            renderAll();
            showToast('Assinatura atualizada.', 'ok');
          }
          break;
        }
        case 'admin-hours-form': {
          state.settings.hoursLabel = document.getElementById('cfg-hours').value.trim();
          state.settings.botGreeting = document.getElementById('cfg-greeting').value.trim();
          state.settings.botMenuNotas = document.getElementById('cfg-menu-notas').value.trim();
          addAudit('configuracao', 'Horários e mensagens do assistente virtual atualizados.');
          persist();
          renderAll();
          showToast('Configurações de horário e bot salvas.', 'ok');
          break;
        }
        case 'admin-holiday-form': {
          state.settings.holidays.push({
            id: uid('hol'),
            date: document.getElementById('hol-date').value,
            label: document.getElementById('hol-label').value.trim()
          });
          persist();
          renderAll();
          showToast('Feriado adicionado à agenda.', 'ok');
          break;
        }
        case 'new-template-form': {
          state.quickReplies.push({
            id: uid('qr'),
            title: document.getElementById('nt-title').value.trim(),
            category: document.getElementById('nt-cat').value.trim(),
            text: document.getElementById('nt-text').value.trim()
          });
          persist();
          closeModal();
          renderAll();
          showToast('Novo modelo de resposta rápida salvo.', 'ok');
          break;
        }
        default:
          break;
      }
    });

  }

  demo.bindFormAndInputEvents = bindFormAndInputEvents;
})(window);
