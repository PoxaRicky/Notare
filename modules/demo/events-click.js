/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Delegação global de cliques
   Roteamento de botões, navegação, ações de conversa e abertura de modais.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function bindClickEvents(deps) {
    const {
      getState,
      setState,
      storeAdapter,
      createSeedState,
      persist,
      renderAll,
      domain,
      ui,
      shell,
      actions,
      simulators,
      modals,
      constants,
      utils,
      documentRef
    } = deps;

    const document = documentRef;
    const { addAudit, getCurrentUser, getConv } = domain;
    const {
      announceSr, openMobileNav, closeMobileNav, showToast,
      closeModal, copyToClipboard, scrollChatToBottom
    } = ui;
    const { closeProfileMenu, renderLoginScreen } = shell;
    const {
      switchProfile, claimConversation, releaseToQueue, sendComposerMessage,
      acceptTransfer, reopenConversation, activateGlobalUnlock,
      revertGlobalUnlock, toggleUserActive, getOrCreateDmChannel
    } = actions;
    const {
      simulateIncomingClientMessage, simulateConcurrentClaim, createFictionalConversation
    } = simulators;
    const {
      openTransferModal, openRefuseTransferModal, openCloseModal,
      openNewOrderModal, openEditOrderModal, openAddDajeModal,
      openCheckDajeModal, openProtestoLogModal, openGlobalUnlockConfirmModal,
      openRevertUnlockConfirmModal, openResetDemoModal, openSimMenuModal,
      openRedistributeModal, openPilotGuideModal, openPreviewAttachmentModal,
      openAddPersonModal, openAddTagModal, openAddChecklistModal,
      openDajeShortcutsModal, openNewConvModal, openEditSignatureModal,
      openNewTemplateModal, openExportAuditModal
    } = modals;
    const { QUEUES, VIZ_WISE_DRAFT } = constants;
    const { nowIso, minutesAgoIso } = utils;

    document.addEventListener('click', (e) => {
      const state = getState();
      const target = e.target;

      // Skip link focuses main workspace
      if (target.closest('.skip-link')) {
        const main = document.getElementById('app-main');
        if (main) {
          e.preventDefault();
          main.focus({ preventScroll: false });
        }
        return;
      }

      // Close modal on backdrop click or close button
      if (target.id === 'modal-root' || target.closest('[data-modal-close]')) {
        closeModal(true);
        return;
      }

      // Mobile drawer toggle & backdrop
      if (target.closest('#btn-mobile-menu')) {
        const nav = document.getElementById('main-nav');
        if (nav && nav.classList.contains('open')) closeMobileNav(true);
        else openMobileNav();
        return;
      }
      if (target.id === 'mobile-nav-backdrop') {
        closeMobileNav(true);
        return;
      }

      // Brand home
      if (target.closest('#brand-home')) {
        e.preventDefault();
        state.activeView = 'inbox';
        closeMobileNav(false);
        persist();
        renderAll();
        return;
      }

      // Topbar nav items
      const navBtn = target.closest('.main-nav .nav-item');
      if (navBtn && navBtn.dataset.view) {
        state.activeView = navBtn.dataset.view;
        closeMobileNav(false);
        persist();
        renderAll();
        return;
      }

      // Profile switcher dropdown
      const profTrigger = target.closest('#btn-profile-trigger');
      if (profTrigger) {
        const menu = document.getElementById('profile-menu');
        const willShow = menu.hidden;
        menu.hidden = !willShow;
        profTrigger.setAttribute('aria-expanded', String(willShow));
        if (willShow) {
          const items = [...menu.querySelectorAll('[role="menuitem"]:not([disabled])')];
          const selected = items.find(el => el.classList.contains('selected')) || items[0];
          if (selected) selected.focus({ preventScroll: true });
        }
        return;
      }
      if (!target.closest('#profile-switcher')) {
        closeProfileMenu(false);
      }

      // Topbar reset & logout
      if (target.closest('#btn-reset-demo')) {
        openResetDemoModal();
        return;
      }
      if (target.closest('#btn-logout')) {
        state.loggedIn = false;
        state.loginSelectedUserId = state.currentUserId;
        persist();
        renderAll();
        return;
      }

      // Generic data-action dispatcher
      const actEl = target.closest('[data-action]');
      if (!actEl) return;
      const action = actEl.dataset.action;

      switch (action) {
        case 'switch-profile':
          switchProfile(actEl.dataset.userId);
          break;
        case 'go-login':
          closeProfileMenu();
          state.loggedIn = false;
          state.loginSelectedUserId = state.currentUserId;
          persist();
          renderAll();
          break;
        case 'login-select-user':
          state.loginSelectedUserId = actEl.dataset.userId;
          renderLoginScreen();
          break;
        case 'nav-view':
          state.activeView = actEl.dataset.view;
          persist();
          renderAll();
          break;
        case 'confirm-reset':
          openResetDemoModal();
          break;
        case 'execute-reset':
          storeAdapter.reset();
          setState(createSeedState({ minutesAgoIso }));
          persist();
          closeModal();
          renderAll();
          showToast('Dados fictícios restaurados ao estado inicial.', 'ok');
          break;
        case 'open-pilot-guide':
          openPilotGuideModal();
          break;
        case 'inbox-filter':
          state.inboxFilter = actEl.dataset.filter;
          renderAll();
          announceSr(`Filtro da fila alterado para ${actEl.textContent.trim()}.`);
          break;
        case 'mobile-pane':
          state.mobileInboxPane = actEl.dataset.pane;
          renderAll();
          if (state.mobileInboxPane === 'chat') scrollChatToBottom();
          break;
        case 'select-conv': {
          const conv = getConv(actEl.dataset.convId);
          if (conv) {
            state.selectedConvId = conv.id;
            conv.unreadCount = 0;
            state.mobileInboxPane = 'chat';
            persist();
            renderAll();
            scrollChatToBottom();
          }
          break;
        }
        case 'jump-conv': {
          const conv = getConv(actEl.dataset.convId);
          if (conv) {
            state.selectedConvId = conv.id;
            state.activeView = 'inbox';
            state.inboxFilter = conv.status === 'closed' ? 'closed' : 'all';
            state.mobileInboxPane = 'chat';
            conv.unreadCount = 0;
            persist();
            renderAll();
            scrollChatToBottom();
          }
          break;
        }
        case 'claim-conv':
          claimConversation(actEl.dataset.convId);
          break;
        case 'claim-and-open':
          if (claimConversation(actEl.dataset.convId)) {
            state.selectedConvId = actEl.dataset.convId;
            state.activeView = 'inbox';
            state.mobileInboxPane = 'chat';
            persist();
            renderAll();
          }
          break;
        case 'release-queue':
          releaseToQueue(actEl.dataset.convId);
          break;
        case 'open-transfer-modal':
          openTransferModal(actEl.dataset.convId);
          break;
        case 'accept-transfer':
          acceptTransfer(actEl.dataset.convId);
          break;
        case 'open-refuse-transfer':
          openRefuseTransferModal(actEl.dataset.convId);
          break;
        case 'open-close-modal':
          openCloseModal(actEl.dataset.convId);
          break;
        case 'reopen-conv':
          reopenConversation(actEl.dataset.convId);
          break;
        case 'composer-mode':
          state.composerMode = actEl.dataset.mode;
          state.showQuickReplies = false;
          renderAll();
          announceSr(state.composerMode === 'whatsapp'
            ? 'Modo de envio alterado para WhatsApp institucional.'
            : 'Modo alterado para nota interna privada. Não envia ao WhatsApp.');
          break;
        case 'toggle-quick-replies':
          state.showQuickReplies = !state.showQuickReplies;
          renderAll();
          break;
        case 'insert-quick-reply': {
          const qr = state.quickReplies.find(x => x.id === actEl.dataset.qrId);
          const conv = getConv(state.selectedConvId);
          if (qr && conv) {
            const key = `${state.currentUserId}:${conv.id}`;
            state.drafts[key] = qr.text;
            state.showQuickReplies = false;
            renderAll();
          }
          break;
        }
        case 'send-composer':
          sendComposerMessage({});
          break;
        case 'send-sim-attachment':
          sendComposerMessage({
            attachment: { name: `minuta-conferencia-${Date.now().toString().slice(-3)}.pdf`, type: 'pdf', size: '312 KB' }
          });
          break;
        case 'send-sim-audio':
          sendComposerMessage({ isAudio: true });
          break;
        case 'play-audio-demo':
          showToast('Reprodução simulada de áudio (protótipo sem arquivo de mídia real).', 'ok');
          break;
        case 'preview-attachment':
          openPreviewAttachmentModal(actEl.dataset.name);
          break;
        case 'manual-resend': {
          const conv = getConv(actEl.dataset.convId);
          const msg = conv ? conv.messages.find(m => m.id === actEl.dataset.msgId) : null;
          if (msg) {
            msg.status = 'delivered';
            delete msg.errorReason;
            addAudit('mensagem', `Reenvio manual confirmado após conferência em ${conv.ref}.`);
            persist();
            renderAll();
            showToast('Mensagem reenviada manualmente após conferência.', 'ok');
          }
          break;
        }
        case 'open-sim-menu':
          openSimMenuModal(actEl.dataset.convId);
          break;
        case 'run-conv-sim':
          closeModal();
          simulateIncomingClientMessage(actEl.dataset.convId, actEl.dataset.sim);
          break;
        case 'sheet-tab':
          state.inboxSheetTab = actEl.dataset.tab;
          state.mobileInboxPane = 'sheet';
          renderAll();
          break;
        case 'focus-sheet-ficha':
          state.inboxSheetTab = 'ficha';
          state.mobileInboxPane = 'sheet';
          renderAll();
          break;
        case 'toggle-person-verified': {
          const conv = getConv(actEl.dataset.convId);
          const p = conv ? conv.persons.find(x => x.id === actEl.dataset.personId) : null;
          if (p) {
            p.verified = !p.verified;
            p.verifiedBy = p.verified ? getCurrentUser().name : null;
            p.verifiedAt = p.verified ? nowIso() : null;
            addAudit('seguranca', `Identidade de ${p.name} em ${conv.ref} marcada como ${p.verified ? 'conferida' : 'pendente'}.`);
            persist();
            renderAll();
            showToast(p.verified ? `Identidade de ${p.name} confirmada.` : `Conferência de ${p.name} marcada como pendente.`, 'ok');
          }
          break;
        }
        case 'open-add-person':
          openAddPersonModal(actEl.dataset.convId);
          break;
        case 'open-add-tag':
          openAddTagModal(actEl.dataset.convId);
          break;
        case 'open-new-order':
          openNewOrderModal(actEl.dataset.convId);
          break;
        case 'open-edit-order':
          openEditOrderModal(actEl.dataset.orderId);
          break;
        case 'toggle-order-waiting': {
          const o = state.orders.find(x => x.id === actEl.dataset.orderId);
          if (o) {
            o.waitingOn = o.waitingOn === 'cliente' ? 'equipe' : 'cliente';
            persist();
            renderAll();
            showToast(`Pedido ${o.ref} atualizado para: Aguardando ${o.waitingOn}.`, 'ok');
          }
          break;
        }
        case 'open-add-checklist':
          openAddChecklistModal(actEl.dataset.orderId);
          break;
        case 'open-add-daje':
          openAddDajeModal(actEl.dataset.orderId);
          break;
        case 'open-check-daje':
          openCheckDajeModal(actEl.dataset.orderId, actEl.dataset.dajeId);
          break;
        case 'copy-daje':
          copyToClipboard(actEl.dataset.daje, `DAJE ${actEl.dataset.daje} copiado (zeros iniciais preservados).`);
          break;
        case 'open-daje-shortcuts':
          openDajeShortcutsModal();
          break;
        case 'copy-vizwise-draft':
          copyToClipboard(VIZ_WISE_DRAFT, 'Minuta para o suporte do Viz Wise copiada.');
          break;
        case 'open-protesto-log':
          openProtestoLogModal(actEl.dataset.orderId);
          break;
        case 'open-new-conv-modal':
          openNewConvModal();
          break;
        case 'create-sim-conv': {
          const conv = createFictionalConversation(actEl.dataset.sector);
          state.selectedConvId = conv.id;
          state.activeView = 'inbox';
          state.inboxFilter = 'all';
          state.mobileInboxPane = 'chat';
          closeModal();
          renderAll();
          showToast(`Novo atendimento ${conv.ref} adicionado à fila ${QUEUES[conv.queueId].label}.`, 'ok');
          break;
        }
        case 'select-team-channel':
          state.selectedTeamChannelId = actEl.dataset.channelId;
          renderAll();
          scrollChatToBottom();
          break;
        case 'open-team-dm': {
          const ch = getOrCreateDmChannel(state.currentUserId, actEl.dataset.userId);
          state.selectedTeamChannelId = ch.id;
          renderAll();
          scrollChatToBottom();
          break;
        }
        case 'open-redistribute-modal':
          openRedistributeModal(actEl.dataset.convId);
          break;
        case 'sim-concurrent-claim':
          simulateConcurrentClaim();
          break;
        case 'sim-protesto-arrival': {
          const conv = createFictionalConversation('protesto');
          state.selectedConvId = conv.id;
          state.activeView = 'inbox';
          state.inboxFilter = 'all';
          renderAll();
          showToast(`Atendimento de Protesto ${conv.ref} criado (sem chamadas externas).`, 'ok');
          break;
        }
        case 'sim-dup-webhook': {
          const conv = getConv(state.selectedConvId) || state.conversations[0];
          if (conv) {
            state.selectedConvId = conv.id;
            state.activeView = 'inbox';
            simulateIncomingClientMessage(conv.id, 'duplicate');
          }
          break;
        }
        case 'admin-tab':
          state.adminTab = actEl.dataset.tab;
          renderAll();
          break;
        case 'confirm-global-unlock':
          openGlobalUnlockConfirmModal();
          break;
        case 'execute-global-unlock':
          activateGlobalUnlock();
          break;
        case 'confirm-revert-unlock':
          openRevertUnlockConfirmModal();
          break;
        case 'execute-revert-unlock':
          revertGlobalUnlock();
          break;
        case 'sector-grant': {
          const sec = actEl.dataset.sector;
          const qList = sec === 'notas' ? ['notas_procuracoes', 'notas_inventarios', 'notas_escrituras'] : ['protesto'];
          state.users.forEach(u => {
            if (u.active && u.role === 'escrevente') {
              qList.forEach(q => {
                if (!u.specialties.includes(q)) u.specialties.push(q);
              });
            }
          });
          addAudit('permissoes', `Filas de ${sec === 'notas' ? 'Notas' : 'Protesto'} liberadas para todos os escreventes ativos.`);
          persist();
          renderAll();
          showToast(`Acesso a ${sec === 'notas' ? 'Notas' : 'Protesto'} concedido aos escreventes ativos.`, 'ok');
          break;
        }
        case 'toggle-user-active':
          toggleUserActive(actEl.dataset.userId);
          break;
        case 'open-edit-signature': {
          const u = getUser(actEl.dataset.userId);
          if (!u) break;
          openModal({
            title: `Editar assinatura — ${u.name}`,
            bodyHtml: `
              <form id="edit-sig-form" data-user-id="${u.id}">
                <div class="field">
                  <label class="field-label" for="es-sig">Identificação enviada automaticamente nas mensagens</label>
                  <input id="es-sig" class="input" type="text" value="${escapeHtml(u.signature)}" required>
                  <span class="field-help">O nome do tabelião na marca não substitui a identificação do funcionário remetente.</span>
                </div>
              </form>
            `,
            footerHtml: '<button type="button" class="btn" data-modal-close>Cancelar</button><button type="submit" form="edit-sig-form" class="btn btn-primary">Salvar assinatura</button>'
          });
          break;
        }
        case 'toggle-after-hours':
          state.settings.afterHoursSimulated = !state.settings.afterHoursSimulated;
          addAudit('configuracao', `Simulação de fora do expediente ${state.settings.afterHoursSimulated ? 'ativada' : 'desativada'}.`);
          persist();
          renderAll();
          break;
        case 'delete-holiday':
          state.settings.holidays = state.settings.holidays.filter(h => h.id !== actEl.dataset.id);
          persist();
          renderAll();
          showToast('Feriado removido.', 'ok');
          break;
        case 'open-new-template':
          openNewTemplateModal();
          break;
        case 'delete-template':
          state.quickReplies = state.quickReplies.filter(q => q.id !== actEl.dataset.id);
          persist();
          renderAll();
          showToast('Modelo excluído.', 'ok');
          break;
        case 'export-audit': {
          const json = JSON.stringify({ exportedAt: nowIso(), demo: true, entries: state.auditLog }, null, 2);
          openModal({
            title: 'Exportação de Auditoria (JSON fictício)',
            wide: true,
            bodyHtml: `
              <p style="margin-top:0; font-size:12px; color:var(--text-muted);">Pré-visualização local da exportação autorizada pela permissão <span class="mono">exportData</span>:</p>
              <textarea class="textarea mono" style="min-height:240px; font-size:11.5px;" readonly>${escapeHtml(json)}</textarea>
            `,
            footerHtml: `
              <button type="button" class="btn" data-action="copy-audit-json">${ICON.copy} Copiar JSON</button>
              <button type="button" class="btn btn-primary" data-modal-close>Fechar</button>
            `
          });
          addAudit('auditoria', 'Visualizou exportação JSON da trilha de auditoria.');
          persist();
          break;
        }
        case 'copy-audit-json':
          copyToClipboard(JSON.stringify({ exportedAt: nowIso(), demo: true, entries: state.auditLog }, null, 2), 'Log de auditoria copiado em JSON.');
          break;
        default:
          break;
      }
    });

  }

  demo.bindClickEvents = bindClickEvents;
})(window);
