/* ==========================================================================
   Notare (Treinamento com dados fictícios) — UI, acessibilidade, foco e modais
   Gestão de foco acessível, menu móvel, toasts, área de transferência e modal base.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createUi(deps) {
    const {
      escapeHtml,
      ICON,
      documentRef,
      windowRef
    } = deps;
    const document = documentRef;
    const window = windowRef;

    const FOCUSABLE_SELECTOR = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled]):not([type="hidden"])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])'
    ].join(', ');

    const FOCUS_DATA_ATTRS = [
      'data-action', 'data-filter', 'data-pane', 'data-tab', 'data-conv-id',
      'data-order-id', 'data-item-id', 'data-user-id', 'data-queue-id',
      'data-perm', 'data-channel-id', 'data-mode', 'data-qr-id', 'data-view',
      'data-sector', 'data-id', 'data-daje-id', 'data-person-id', 'data-msg-id'
    ];

    let modalReturnFocusEl = null;
    let modalReturnFocusDesc = null;
    const mobileNavMedia = window.matchMedia ? window.matchMedia('(max-width: 960px)') : null;

    function announceSr(message) {
      const el = document.getElementById('sr-announcer');
      if (!el || !message) return;
      el.textContent = '';
      setTimeout(() => { el.textContent = message; }, 16);
    }

    function isElementVisible(el) {
      return Boolean(el && el.isConnected && !el.disabled && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
    }

    function getFocusableElements(container) {
      if (!container) return [];
      return [...container.querySelectorAll(FOCUSABLE_SELECTOR)].filter(isElementVisible);
    }

    function captureFocusDescriptor(el) {
      if (!el || el === document.body || el === document.documentElement) return null;
      const desc = { id: el.id || null, attrs: {}, selectionStart: null, selectionEnd: null };
      for (const attr of FOCUS_DATA_ATTRS) {
        if (el.hasAttribute && el.hasAttribute(attr)) {
          desc.attrs[attr] = el.getAttribute(attr);
        }
      }
      if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && typeof el.selectionStart === 'number') {
        desc.selectionStart = el.selectionStart;
        desc.selectionEnd = el.selectionEnd;
      }
      if (!desc.id && Object.keys(desc.attrs).length === 0) return null;
      return desc;
    }

    function findElementByDescriptor(desc) {
      if (!desc) return null;
      if (desc.id) {
        const byId = document.getElementById(desc.id);
        if (isElementVisible(byId)) return byId;
      }
      const entries = Object.entries(desc.attrs || {});
      if (entries.length > 0) {
        const esc = (v) => String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        const selector = entries.map(([k, v]) => `[${k}="${esc(v)}"]`).join('');
        const match = [...document.querySelectorAll(selector)].find(isElementVisible);
        if (match) return match;
      }
      return null;
    }

    function restoreFocusFromDescriptor(desc) {
      const el = findElementByDescriptor(desc);
      if (!el) return false;
      el.focus({ preventScroll: true });
      if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && typeof desc.selectionStart === 'number') {
        try { el.setSelectionRange(desc.selectionStart, desc.selectionEnd); } catch {}
      }
      return true;
    }

    function isMobileViewport() {
      return mobileNavMedia ? mobileNavMedia.matches : window.innerWidth <= 960;
    }

    let syncingMobileNav = false;

    function syncMobileNavState() {
      if (syncingMobileNav) return;
      syncingMobileNav = true;
      try {
        const nav = document.getElementById('main-nav');
        const btn = document.getElementById('btn-mobile-menu');
        const bd = document.getElementById('mobile-nav-backdrop');
        if (!nav || !btn) return;
        const isMob = isMobileViewport();
        const isOpen = isMob && nav.classList.contains('open');
        if (isMob) {
          if (nav.inert !== !isOpen) nav.inert = !isOpen;
          if (isOpen) {
            if (nav.hasAttribute('aria-hidden')) nav.removeAttribute('aria-hidden');
          } else if (nav.getAttribute('aria-hidden') !== 'true') {
            nav.setAttribute('aria-hidden', 'true');
          }
          btn.setAttribute('aria-expanded', String(isOpen));
          btn.setAttribute('aria-label', isOpen ? 'Fechar navegação' : 'Abrir navegação');
          if (bd) bd.hidden = !isOpen;
        } else {
          if (nav.classList.contains('open')) nav.classList.remove('open');
          if (nav.inert) nav.inert = false;
          if (nav.hasAttribute('aria-hidden')) nav.removeAttribute('aria-hidden');
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-label', 'Abrir navegação');
          if (bd) bd.hidden = true;
        }
      } finally {
        syncingMobileNav = false;
      }
    }

    function openMobileNav() {
      const nav = document.getElementById('main-nav');
      if (!nav || !isMobileViewport()) return;
      nav.classList.add('open');
      syncMobileNavState();
      const first = getFocusableElements(nav)[0];
      if (first) first.focus({ preventScroll: true });
    }

    function closeMobileNav(restoreFocus) {
      const nav = document.getElementById('main-nav');
      const btn = document.getElementById('btn-mobile-menu');
      if (!nav) return;
      const wasOpen = nav.classList.contains('open');
      nav.classList.remove('open');
      syncMobileNavState();
      if (restoreFocus && wasOpen && isElementVisible(btn)) {
        btn.focus({ preventScroll: true });
      }
    }

    function showToast(message, tone) {
      const root = document.getElementById('toast-root');
      if (!root) return;
      const el = document.createElement('div');
      el.className = 'toast ' + (tone ? 'toast-' + tone : '');
      el.innerHTML = `<span>${escapeHtml(message)}</span>`;
      root.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.2s';
        setTimeout(() => el.remove(), 220);
      }, 3600);
    }

    function openModal({ title, bodyHtml, footerHtml, wide }) {
      const root = document.getElementById('modal-root');
      if (root.hidden) {
        const active = document.activeElement;
        if (active && active !== document.body && !root.contains(active)) {
          modalReturnFocusEl = active;
          modalReturnFocusDesc = captureFocusDescriptor(active);
        } else {
          modalReturnFocusEl = null;
          modalReturnFocusDesc = null;
        }
      }
      root.innerHTML = `
        <div class="modal-card ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title-heading" tabindex="-1">
          <div class="modal-head">
            <h2 class="modal-title" id="modal-title-heading">${escapeHtml(title)}</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-modal-close aria-label="Fechar janela">${ICON.close}</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ''}
        </div>
      `;
      root.hidden = false;
      const shell = document.getElementById('app-shell');
      const login = document.getElementById('login-screen');
      if (shell) shell.inert = true;
      if (login) login.inert = true;

      const card = root.querySelector('.modal-card');
      const firstInput = root.querySelector('.modal-body input:not([disabled]):not([type="hidden"]), .modal-body select:not([disabled]), .modal-body textarea:not([disabled])');
      const firstFocusable = firstInput || getFocusableElements(card)[0] || card;
      if (firstFocusable) firstFocusable.focus({ preventScroll: true });
    }

    function closeModal(restoreFocus = true) {
      const root = document.getElementById('modal-root');
      if (!root || root.hidden) return;
      root.hidden = true;
      root.innerHTML = '';
      const shell = document.getElementById('app-shell');
      const login = document.getElementById('login-screen');
      if (shell) shell.inert = false;
      if (login) login.inert = false;

      const returnEl = modalReturnFocusEl;
      const returnDesc = modalReturnFocusDesc;
      modalReturnFocusEl = null;
      modalReturnFocusDesc = null;

      if (restoreFocus) {
        if (isElementVisible(returnEl)) {
          returnEl.focus({ preventScroll: true });
        } else if (returnDesc) {
          restoreFocusFromDescriptor(returnDesc);
        }
      }
    }

    function copyToClipboard(text, successMsg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast(successMsg || 'Copiado para a área de transferência.', 'ok'),
          () => fallbackCopy(text, successMsg)
        );
      } else {
        fallbackCopy(text, successMsg);
      }
    }

    function fallbackCopy(text, successMsg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg || 'Copiado para a área de transferência.', 'ok');
      } catch (e) {
        showToast('Copie manualmente: ' + text, 'warn');
      }
      ta.remove();
    }


    function scrollChatToBottom() {
      const el = document.getElementById('chat-messages-scroll') || document.getElementById('team-messages-scroll');
      if (el) el.scrollTop = el.scrollHeight;
    }

    function bindMobileNavSync() {
      const mainNavEl = document.getElementById('main-nav');
      if (mainNavEl && typeof MutationObserver !== 'undefined') {
        const navObserver = new MutationObserver(() => syncMobileNavState());
        navObserver.observe(mainNavEl, { attributes: true, attributeFilter: ['class'] });
      }
      if (mobileNavMedia) {
        if (mobileNavMedia.addEventListener) mobileNavMedia.addEventListener('change', syncMobileNavState);
        else if (mobileNavMedia.addListener) mobileNavMedia.addListener(syncMobileNavState);
      }
      document.addEventListener('close', (e) => {
        if (e.target && e.target.matches && e.target.matches('dialog.notare-panel')) {
          syncMobileNavState();
          if (isMobileViewport()) {
            const btn = document.getElementById('btn-mobile-menu');
            if (isElementVisible(btn)) btn.focus({ preventScroll: true });
          }
        }
      }, true);
    }

    return {
      FOCUSABLE_SELECTOR,
      FOCUS_DATA_ATTRS,
      announceSr,
      isElementVisible,
      getFocusableElements,
      captureFocusDescriptor,
      findElementByDescriptor,
      restoreFocusFromDescriptor,
      isMobileViewport,
      syncMobileNavState,
      openMobileNav,
      closeMobileNav,
      bindMobileNavSync,
      showToast,
      openModal,
      closeModal,
      copyToClipboard,
      scrollChatToBottom
    };
  }

  demo.createUi = createUi;
})(window);
