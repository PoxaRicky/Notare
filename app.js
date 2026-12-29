/* ==========================================================================
   Notare — Ambiente de Treinamento com Dados Fictícios (Casa Nova – BA)
   Orquestrador da demonstração modularizada (HTML / CSS / JS puros · file://)
   Sem build · Sem envios reais · Integração com window.NotareStore (store.js)
   ========================================================================== */

(function (window, document) {
  'use strict';

  const demo = window.NotareDemo;
  if (!demo) {
    throw new Error('[Notare] Módulos de modules/demo/* não foram carregados antes de app.js.');
  }

  const {
    constants,
    utils,
    createStoreAdapter,
    bindMultiTabSync,
    createSeedState,
    createDomain,
    createUi,
    createShellViews,
    createInboxView,
    createDeskClientsViews,
    createTeamSupervisionViews,
    createAdminView,
    createActions,
    createSimulators,
    createModals,
    bindClickEvents,
    bindFormAndInputEvents
  } = demo;

  /* ------------------------------------------------------------------------
     1. STORAGE & STATE BOOTSTRAP (Dados exclusivamente fictícios)
     ------------------------------------------------------------------------ */
  const storeAdapter = createStoreAdapter({
    externalStore: () => window.NotareStore,
    storage: window.localStorage,
    fallbackKey: constants.FALLBACK_KEY,
    deepClone: utils.deepClone
  });

  let state = storeAdapter.load();
  if (!state) {
    state = createSeedState({ minutesAgoIso: utils.minutesAgoIso });
    storeAdapter.save(state);
  }

  function getState() {
    return state;
  }

  function setState(nextState) {
    state = nextState;
    return state;
  }

  function persist() {
    state.revision = utils.uid('rev');
    storeAdapter.save(state);
  }

  /* ------------------------------------------------------------------------
     2. MODULE COMPOSITION (Dependências explícitas)
     ------------------------------------------------------------------------ */
  const domain = createDomain({
    getState,
    QUEUES: constants.QUEUES,
    formatWait: utils.formatWait,
    waitMinutes: utils.waitMinutes,
    nowIso: utils.nowIso,
    uid: utils.uid
  });

  const ui = createUi({
    escapeHtml: utils.escapeHtml,
    ICON: constants.ICON,
    documentRef: document,
    windowRef: window
  });

  const shell = createShellViews({
    getState,
    storeAdapter,
    domain,
    ui,
    constants,
    utils,
    documentRef: document
  });

  const inboxView = createInboxView({
    getState,
    domain,
    constants,
    utils
  });

  const deskClientsViews = createDeskClientsViews({
    getState,
    domain,
    constants,
    utils
  });

  const teamSupervisionViews = createTeamSupervisionViews({
    getState,
    domain,
    constants,
    utils
  });

  const adminView = createAdminView({
    getState,
    domain,
    constants,
    utils
  });

  /* ------------------------------------------------------------------------
     3. MAIN RENDER ORCHESTRATOR
     ------------------------------------------------------------------------ */
  function renderAll() {
    const active = document.activeElement;
    const modalRoot = document.getElementById('modal-root');
    const modalOpen = modalRoot && !modalRoot.hidden;
    const shouldRestoreFocus = Boolean(
      !modalOpen &&
      active &&
      active !== document.body &&
      (active.closest('#app-main') || active.closest('#banners-bar') || active.closest('#profile-menu'))
    );
    const focusDesc = shouldRestoreFocus ? ui.captureFocusDescriptor(active) : null;

    shell.renderLoginScreen();
    if (!state.loggedIn) {
      ui.syncMobileNavState();
      return;
    }

    shell.renderTopbar();
    shell.renderBanners();

    const main = document.getElementById('app-main');
    switch (state.activeView) {
      case 'desk':
        main.innerHTML = deskClientsViews.renderDeskView();
        break;
      case 'clients':
        main.innerHTML = deskClientsViews.renderClientsView();
        break;
      case 'team':
        main.innerHTML = teamSupervisionViews.renderTeamView();
        break;
      case 'supervision':
        main.innerHTML = teamSupervisionViews.renderSupervisionView();
        break;
      case 'admin':
        main.innerHTML = adminView.renderAdminView();
        break;
      case 'inbox':
      default:
        state.activeView = 'inbox';
        main.innerHTML = inboxView.renderInboxView();
        break;
    }

    ui.syncMobileNavState();

    if (typeof window.notareVisual === 'function') {
      const currentUser = domain.getCurrentUser();
      const waitingCount = state.conversations.filter(
        c => c.status === 'queue' && !c.ownerId && domain.canAccessConversation(currentUser, c)
      ).length;
      window.notareVisual(state, domain.getConv(state.selectedConvId), currentUser, waitingCount);

      const caption = document.querySelector('.strip-demo .demo-caption');
      if (caption && constants.TRAINING_NOTICE) {
        caption.textContent = constants.TRAINING_NOTICE.compactCaption;
      }
    }

    if (focusDesc && (!document.activeElement || document.activeElement === document.body)) {
      ui.restoreFocusFromDescriptor(focusDesc);
    }
  }

  const actions = createActions({
    getState,
    persist,
    renderAll,
    closeProfileMenu: shell.closeProfileMenu,
    closeModal: ui.closeModal,
    showToast: ui.showToast,
    scrollChatToBottom: ui.scrollChatToBottom,
    domain,
    constants,
    utils
  });

  const simulators = createSimulators({
    getState,
    persist,
    renderAll,
    showToast: ui.showToast,
    scrollChatToBottom: ui.scrollChatToBottom,
    domain,
    constants,
    utils
  });

  const modals = createModals({
    getState,
    domain,
    ui,
    constants,
    utils
  });

  /* ------------------------------------------------------------------------
     4. EVENT BINDINGS & INITIAL BOOT
     ------------------------------------------------------------------------ */
  bindMultiTabSync({
    getState,
    storeAdapter,
    getConv: domain.getConv,
    getCurrentUser: domain.getCurrentUser,
    closeModal: ui.closeModal,
    closeProfileMenu: shell.closeProfileMenu,
    renderAll,
    showToast: ui.showToast,
    documentRef: document
  });

  bindClickEvents({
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
    documentRef: document
  });

  bindFormAndInputEvents({
    getState,
    persist,
    renderAll,
    domain,
    ui,
    shell,
    actions,
    constants,
    utils,
    documentRef: document
  });

  ui.bindMobileNavSync();

  window.NotareDemoApp = Object.freeze({
    trainingMode: true,
    fictionalDataOnly: true,
    getState,
    persist,
    renderAll,
    storeAdapter,
    domain,
    actions,
    simulators
  });

  renderAll();
  ui.scrollChatToBottom();
})(window, document);
