/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Renderização da casca (topbar, banners e login)
   Cabeçalho, seletor de perfis fictícios, faixa de treinamento e tela de login.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createShellViews(deps) {
    const {
      getState,
      storeAdapter,
      domain,
      ui,
      constants,
      utils,
      documentRef
    } = deps;

    const document = documentRef;
    const { getUser, getCurrentUser, canAccessConversation, getOperationalAlerts } = domain;
    const { isElementVisible } = ui;
    const { QUEUES, ICON, TRAINING_NOTICE } = constants;
    const { escapeHtml, formatDateTime, initials } = utils;

    function renderTopbar() {
      const state = getState();
      const user = getCurrentUser();
      document.getElementById('current-user-avatar').textContent = initials(user.name);
      document.getElementById('current-user-name').textContent = user.name;
      document.getElementById('current-user-role').textContent = user.roleLabel;

      // Nav active states & badges
      document.querySelectorAll('.main-nav .nav-item[data-view]').forEach(btn => {
        const isCurrent = btn.dataset.view === state.activeView;
        btn.classList.toggle('active', isCurrent);
        if (isCurrent) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });

      const profTrigger = document.getElementById('btn-profile-trigger');
      if (profTrigger) {
        profTrigger.setAttribute('aria-label', `Perfil atual: ${user.name} (${user.roleLabel}). Trocar perfil`);
      }

      const visibleQueueCount = state.conversations.filter(c => canAccessConversation(user, c) && c.status !== 'closed').length;
      const badgeInbox = document.getElementById('badge-inbox');
      badgeInbox.textContent = String(visibleQueueCount);
      badgeInbox.hidden = visibleQueueCount === 0;

      const myPendingTransfers = state.conversations.filter(c => c.pendingTransfer && c.pendingTransfer.toUserId === user.id).length;
      const badgeDesk = document.getElementById('badge-desk');
      badgeDesk.textContent = String(myPendingTransfers);
      badgeDesk.hidden = myPendingTransfers === 0;

      const alerts = getOperationalAlerts();
      const badgeSup = document.getElementById('badge-supervision');
      badgeSup.textContent = String(alerts.length);
      badgeSup.hidden = alerts.length === 0;

      renderProfileMenu();
    }

    function renderProfileMenu() {
      const state = getState();
      const menu = document.getElementById('profile-menu');
      const cur = getCurrentUser();
      menu.innerHTML = `
        <div class="profile-menu-header">
          <div class="profile-menu-title">Trocar perfil de treinamento (6 contas fictícias)</div>
          <div class="profile-menu-sub">Assinatura atual: <strong>${escapeHtml(cur.signature)}</strong></div>
        </div>
        ${state.users.map(u => {
          const isCur = u.id === cur.id;
          const statusBadge = !u.active
            ? '<span class="badge badge-err">Desativada</span>'
            : u.availability === 'online'
              ? '<span class="badge badge-ok">Online</span>'
              : `<span class="badge badge-warn">${escapeHtml(u.availability)}</span>`;
          return `
            <button type="button" role="menuitem" class="profile-option ${isCur ? 'selected' : ''}" data-action="switch-profile" data-user-id="${u.id}" ${!u.active ? 'disabled' : ''}>
              <span class="avatar-circle ${isCur ? 'avatar-dark' : 'avatar-soft'}" aria-hidden="true">${initials(u.name)}</span>
              <span class="profile-option-info">
                <span class="profile-option-name">${escapeHtml(u.name)} ${statusBadge}</span>
                <span class="profile-option-role">${escapeHtml(u.roleLabel)} · ${u.permissions.allSectors ? 'Todos os setores' : u.specialties.map(q => QUEUES[q].short).join(', ')}</span>
              </span>
            </button>
          `;
        }).join('')}
        <div class="profile-menu-footer">
          <button type="button" role="menuitem" class="btn btn-sm btn-block" data-action="go-login">Ir para tela de login</button>
        </div>
      `;
    }

    function closeProfileMenu(restoreFocus = false) {
      const menu = document.getElementById('profile-menu');
      const trigger = document.getElementById('btn-profile-trigger');
      const wasOpen = menu && !menu.hidden;
      if (menu) menu.hidden = true;
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus && wasOpen && isElementVisible(trigger)) {
        trigger.focus({ preventScroll: true });
      }
    }

    function renderBanners() {
      const state = getState();
      const bar = document.getElementById('banners-bar');
      const parts = [];

      parts.push(`
        <div class="strip-banner strip-demo" role="status" aria-label="${escapeHtml(TRAINING_NOTICE.shortLabel)}">
          <div class="strip-demo-left">
            <span class="badge badge-dark">${escapeHtml(TRAINING_NOTICE.badge)}</span>
            <span class="strip-demo-short">${escapeHtml(TRAINING_NOTICE.shortLabel)}</span>
            <span class="strip-demo-desc">${escapeHtml(TRAINING_NOTICE.description)}</span>
            <span class="badge strip-demo-storage">Armazenamento: ${escapeHtml(storeAdapter.sourceLabel)}</span>
          </div>
          <div class="strip-demo-right">
            <a class="btn btn-xs" href="tutorial.html" target="_blank" rel="noopener">Tutorial</a>
            <button type="button" class="btn btn-xs" data-action="open-pilot-guide">Sobre o treinamento</button>
            <button type="button" class="btn btn-xs" data-action="confirm-reset">${ICON.refresh} Restaurar</button>
          </div>
        </div>
      `);

      if (state.globalUnlock.active) {
        parts.push(`
          <div class="strip-banner strip-unlock">
            <div>
              ${ICON.unlock}
              <strong>Liberação geral ativa:</strong> todas as funções (incluindo Administração, Permissões, Exportações, Notas e Protesto) foram liberadas por ${escapeHtml(state.globalUnlock.activatedBy)} em ${formatDateTime(state.globalUnlock.activatedAt)}. Contas individuais e autoria preservadas.
            </div>
            <button type="button" class="btn btn-xs btn-warn" data-action="confirm-revert-unlock">Reverter para permissões anteriores</button>
          </div>
        `);
      }

      if (state.settings.afterHoursSimulated) {
        parts.push(`
          <div class="strip-banner strip-afterhours">
            <div>
              <strong>Simulação de fora do expediente ativa:</strong> novas interações de clientes registram o pedido e informam o próximo período útil (${escapeHtml(state.settings.hoursLabel)}).
            </div>
            <button type="button" class="btn btn-xs" data-action="toggle-after-hours">Voltar ao expediente</button>
          </div>
        `);
      }

      bar.innerHTML = parts.join('');
    }

    function renderLoginScreen() {
      const state = getState();
      const screen = document.getElementById('login-screen');
      const shell = document.getElementById('app-shell');
      if (state.loggedIn) {
        screen.hidden = true;
        shell.hidden = false;
        return;
      }
      shell.hidden = true;
      screen.hidden = false;

      const selected = getUser(state.loginSelectedUserId) || state.users.find(u => u.active) || state.users[0];
      state.loginSelectedUserId = selected.id;

      screen.innerHTML = `
        <div class="login-shell">
          <div class="login-brand-side">
            <div>
              <img class="login-brand-img" src="marca.jpg" alt="Brasão do Tabelionato de Notas e Protesto de Casa Nova – BA">
              <h1 class="login-brand-title">Notare</h1>
              <p class="login-brand-sub">Tabelionato de Notas e Protesto de Casa Nova – BA</p>
            </div>
            <div style="margin-top:20px; border-top:1px solid rgba(255,255,255,0.14); padding-top:14px; font-size:12px; color:#a1a1aa;">
              <p style="margin:0 0 6px;"><strong style="color:#fff;">Acesso individual com 2º fator</strong></p>
              <p style="margin:0 0 6px;">Cada resposta enviada pelo CRM recebe automaticamente a identificação do remetente. O nome do tabelião na marca não substitui a autoria do funcionário.</p>
              <p style="margin:0;"><em>${escapeHtml(TRAINING_NOTICE.loginFootnote)}</em></p>
            </div>
          </div>
          <div class="login-form-side">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <div>
                <span class="badge badge-dark">${escapeHtml(TRAINING_NOTICE.loginBadge)}</span>
                <h2 style="font-family:var(--font-serif); margin:6px 0 2px; font-size:20px;">${escapeHtml(TRAINING_NOTICE.loginHeading)}</h2>
                <p style="margin:0; font-size:12.5px; color:var(--text-muted);">${escapeHtml(TRAINING_NOTICE.loginSubtitle)}</p>
              </div>
              <button type="button" class="btn btn-sm" data-action="confirm-reset">${ICON.refresh} Restaurar</button>
            </div>

            <div class="login-accounts-grid">
              ${state.users.map(u => `
                <button type="button" class="login-account-card ${u.id === selected.id ? 'selected' : ''}" data-action="login-select-user" data-user-id="${u.id}" ${!u.active ? 'disabled' : ''}>
                  <span class="avatar-circle ${u.id === selected.id ? 'avatar-dark' : 'avatar-soft'}">${initials(u.name)}</span>
                  <span style="min-width:0; flex:1;">
                    <strong style="display:block; font-size:12.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(u.name)}</strong>
                    <span style="display:block; font-size:11px; color:var(--text-muted);">${escapeHtml(u.roleLabel)} ${!u.active ? '(Desativada)' : ''}</span>
                  </span>
                </button>
              `).join('')}
            </div>

            <form id="demo-login-form" style="border-top:1px solid var(--border-hairline); padding-top:14px;">
              <div class="form-grid-2">
                <div class="field">
                  <label class="field-label" for="login-email">Conta individual</label>
                  <input id="login-email" class="input" type="text" value="${escapeHtml(selected.email)}" readonly>
                </div>
                <div class="field">
                  <label class="field-label" for="login-2fa">Código de 2º fator (simulado)</label>
                  <input id="login-2fa" class="input mono" type="text" value="482 910" required>
                </div>
              </div>
              <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
                <span style="font-size:11.5px; color:var(--text-muted);">Assinatura cadastrada: <strong>${escapeHtml(selected.signature)}</strong></span>
                <button type="submit" class="btn btn-primary" ${!selected.active ? 'disabled' : ''}>Entrar na Caixa de Entrada</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    return {
      renderTopbar,
      renderProfileMenu,
      closeProfileMenu,
      renderBanners,
      renderLoginScreen
    };
  }

  demo.createShellViews = createShellViews;
})(window);
