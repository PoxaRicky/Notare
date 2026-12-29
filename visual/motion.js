/* ==========================================================================
   Notare · Motor de micro-animações nativas (WAAPI + Observers)
   Autor: Henrique (@PoxaRicky) · MIT
   Zero dependências externas · Compatível com CSP default-src 'self'.
   Progressive enhancement: se o script falhar ou não rodar, o estado final
   visível permanece intacto no CSS.
   ========================================================================== */
(function () {
  'use strict';

  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const EASE_POP = 'cubic-bezier(0.34, 1.4, 0.64, 1)';
  const DUR_POP = 200;
  const DUR_VIEW = 210;
  const DUR_THEME = 260;
  const DUR_BAR = 300;
  const DUR_PODIUM = 320;
  const DUR_COUNT = 340;
  const STAGGER_BAR = 30;
  const STAGGER_CARD = 24;
  const MAX_STAGGER_CARDS = 6;

  const AMBIENT_SEL = '.nt-dash-head, .nt-rank-stage, .brand-lockup';
  const COUNTER_SEL = '.nt-pulse-val, .kpi-value, [data-nt-counter]';
  const BADGE_SEL = '.nav-count, .pend-pill, .nt-me-pill, .nav-badge, .waiting-count';
  const BAR_SEL = '.nt-sector-fill, .nt-sec-fill';
  const PODIUM_SEL = '.nt-podium-block';
  const CARD_SEL = '.nt-dash-card, .nt-pulse-card, .nt-pulse-item, .nt-panel, .nt-rank-card, .cfg-card, .entry, .kpi-card, .page-view .card';
  const PURE_INT_RE = /^\d{1,5}$/;

  const mqReduce = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  let reducedMotion = !!(mqReduce && mqReduce.matches);

  const canAnimate = el => !reducedMotion && !!el && typeof el.animate === 'function';
  const isVisible = el => !!el && el.isConnected && !el.hidden && !el.closest('[hidden]');

  /* ------------------------------------------------------------------------
     Estado interno sem vazamentos (WeakMap / WeakSet + chaves estáveis)
     ------------------------------------------------------------------------ */
  const counterNodes = new WeakMap();     // Element -> { value, display, lastWritten, raf }
  const counterStable = new Map();        // stableKey -> number
  const badgeStable = new Map();          // stableKey -> string
  const queueCardState = new Map();       // cardKey -> { active, pend }
  const observedAmbient = new WeakSet();
  const animatedNodes = new WeakSet();

  let hydrated = false;
  let scanScheduled = false;
  let themeTimer = 0;
  let lastNight = document.documentElement.classList.contains('night');
  let lastNoticeText = '';
  const viewSignatures = new WeakMap();   // container -> string

  function easeOutCubic(t) {
    const inv = 1 - t;
    return 1 - inv * inv * inv;
  }

  function safeAnimate(el, keyframes, options) {
    if (!canAnimate(el)) return null;
    try {
      return el.animate(keyframes, options);
    } catch {
      return null;
    }
  }

  /* ------------------------------------------------------------------------
     1. Pausar gradiente ambiental fora da tela e em aba oculta
     ------------------------------------------------------------------------ */
  let ambientObserver = null;

  function ensureAmbientObserver() {
    if (ambientObserver || typeof IntersectionObserver !== 'function') return;
    ambientObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const el = entry.target;
        if (entry.isIntersecting && !reducedMotion && !document.hidden) {
          el.removeAttribute('data-nt-paused');
        } else {
          el.setAttribute('data-nt-paused', '1');
        }
      }
    }, { threshold: 0.01 });
  }

  function bindAmbientTargets(root) {
    ensureAmbientObserver();
    if (!ambientObserver) return;
    const scope = root && root.querySelectorAll ? root : document;
    const list = scope.querySelectorAll(AMBIENT_SEL);
    for (const el of list) {
      if (observedAmbient.has(el)) continue;
      observedAmbient.add(el);
      if (reducedMotion || document.hidden) el.setAttribute('data-nt-paused', '1');
      ambientObserver.observe(el);
    }
  }

  function syncAmbientVisibility() {
    const hidden = !!document.hidden || reducedMotion;
    document.documentElement.classList.toggle('nt-motion-hidden', hidden);
    if (reducedMotion) {
      document.querySelectorAll(AMBIENT_SEL).forEach(el => el.setAttribute('data-nt-paused', '1'));
    }
  }

  /* ------------------------------------------------------------------------
     2. Contadores numéricos suaves (~340ms, somente quando inteiro mudar)
     ------------------------------------------------------------------------ */
  function getCounterKey(el) {
    if (el.id) return 'id:' + el.id;
    const navBtn = el.closest('nav button[data-do="view"], .main-nav .nav-item');
    if (navBtn) {
      const key = navBtn.dataset.id || navBtn.dataset.view || navBtn.dataset.module || '';
      if (key) return 'nav:' + key + ':' + el.className;
    }
    const pulse = el.closest('.nt-pulse-item, .nt-pulse-card');
    if (pulse) {
      const label = pulse.querySelector('.nt-pulse-label')?.textContent?.trim() || '';
      const target = pulse.dataset.dashDesk || pulse.dataset.dashNav || label;
      if (target) return 'pulse:' + target;
    }
    const rankRow = el.closest('.nt-rank-row');
    if (rankRow) {
      const name = rankRow.querySelector('.nt-rank-name-line strong')?.textContent?.trim() || '';
      if (name) return 'rank:' + name;
    }
    const panel = el.closest('.nt-panel');
    if (panel && el.classList.contains('nt-count-pill')) {
      const title = panel.querySelector('h3')?.textContent?.trim() || '';
      if (title) return 'panel:' + title;
    }
    const kpi = el.closest('.kpi-card');
    if (kpi) {
      const label = kpi.querySelector('.kpi-label')?.textContent?.trim() || '';
      if (label) return 'kpi:' + label;
    }
    if (el.classList.contains('waiting-count')) return 'waiting-count';
    return '';
  }

  function cancelCounter(el) {
    const rec = counterNodes.get(el);
    if (rec && rec.raf) {
      cancelAnimationFrame(rec.raf);
      rec.raf = 0;
    }
  }

  function animateCounter(el, from, to, key) {
    cancelCounter(el);
    if (reducedMotion || from === to || typeof requestAnimationFrame !== 'function') {
      const rec = { value: to, display: to, lastWritten: String(to), raf: 0 };
      counterNodes.set(el, rec);
      if (key) counterStable.set(key, to);
      return;
    }

    const rec = { value: to, display: from, lastWritten: String(from), raf: 0 };
    counterNodes.set(el, rec);
    if (key) counterStable.set(key, to);

    const start = performance.now();
    const diff = to - from;

    const tick = now => {
      if (!el.isConnected || reducedMotion) {
        rec.raf = 0;
        if (el.isConnected) {
          rec.display = to;
          rec.lastWritten = String(to);
          el.textContent = rec.lastWritten;
        }
        return;
      }
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / DUR_COUNT);
      const current = progress >= 1 ? to : Math.round(from + diff * easeOutCubic(progress));
      if (current !== rec.display || progress === 0) {
        rec.display = current;
        rec.lastWritten = String(current);
        el.textContent = rec.lastWritten;
      }
      if (progress < 1) {
        rec.raf = requestAnimationFrame(tick);
      } else {
        rec.raf = 0;
      }
    };

    rec.lastWritten = String(from);
    el.textContent = rec.lastWritten;
    rec.raf = requestAnimationFrame(tick);
  }

  function processCounters(root) {
    const scope = root && root.querySelectorAll ? root : document;
    const nodes = scope.querySelectorAll(COUNTER_SEL);

    for (const el of nodes) {
      if (!isVisible(el)) continue;
      const raw = (el.textContent || '').trim();
      const existing = counterNodes.get(el);

      if (existing && existing.lastWritten === raw) continue;

      if (!PURE_INT_RE.test(raw)) {
        cancelCounter(el);
        counterNodes.delete(el);
        continue;
      }

      const next = parseInt(raw, 10);
      const key = getCounterKey(el);

      if (existing) {
        if (existing.value === next) continue;
        animateCounter(el, existing.display, next, key);
        continue;
      }

      if (key && counterStable.has(key)) {
        const prev = counterStable.get(key);
        if (prev !== next && hydrated) {
          animateCounter(el, prev, next, key);
        } else {
          counterNodes.set(el, { value: next, display: next, lastWritten: raw, raf: 0 });
          counterStable.set(key, next);
        }
      } else {
        counterNodes.set(el, { value: next, display: next, lastWritten: raw, raf: 0 });
        if (key) counterStable.set(key, next);
      }
    }
  }

  /* ------------------------------------------------------------------------
     3. Barras de progresso e pódio em cascata (30ms stagger)
     ------------------------------------------------------------------------ */
  function animateBarsIn(root, force) {
    if (reducedMotion || !root || !isVisible(root)) return;
    const bars = [...root.querySelectorAll(BAR_SEL)].filter(el => force || !animatedNodes.has(el));
    if (!bars.length) return;
    bars.forEach((bar, idx) => {
      animatedNodes.add(bar);
      safeAnimate(
        bar,
        [
          { transform: 'scaleX(0.04)' },
          { transform: 'scaleX(1)' }
        ],
        {
          duration: DUR_BAR,
          delay: Math.min(idx, 8) * STAGGER_BAR,
          easing: EASE,
          fill: 'backwards'
        }
      );
    });
  }

  function animatePodiumIn(root, force) {
    if (reducedMotion || !root || !isVisible(root)) return;
    const blocks = [...root.querySelectorAll(PODIUM_SEL)].filter(el => force || !animatedNodes.has(el));
    if (!blocks.length) return;
    blocks.forEach((block, idx) => {
      animatedNodes.add(block);
      safeAnimate(
        block,
        [
          { transform: 'scaleY(0.14)', opacity: 0.55 },
          { transform: 'scaleY(1)', opacity: 1 }
        ],
        {
          duration: DUR_PODIUM,
          delay: Math.min(idx, 5) * STAGGER_BAR,
          easing: EASE,
          fill: 'backwards'
        }
      );
    });
  }

  /* ------------------------------------------------------------------------
     4. Badge pop (200ms) e destaque suave de cards da fila (#list button)
     ------------------------------------------------------------------------ */
  function getBadgeKey(el, fallbackIdx) {
    if (el.id) return 'id:' + el.id;
    const navBtn = el.closest('nav button[data-do="view"], .main-nav .nav-item');
    if (navBtn) {
      return 'nav:' + (navBtn.dataset.id || navBtn.dataset.view || navBtn.dataset.module || fallbackIdx);
    }
    const listBtn = el.closest('#list button[data-id], .conv-item[data-conv-id]');
    if (listBtn) {
      return 'chat:' + (listBtn.dataset.id || listBtn.dataset.convId || fallbackIdx) + ':' + el.className;
    }
    const header = el.closest('#thread header');
    if (header) return 'thread-head:' + el.className;
    const rankRow = el.closest('.nt-rank-row, .nt-top3-row');
    if (rankRow) {
      const name = rankRow.querySelector('strong')?.textContent?.trim() || fallbackIdx;
      return 'me:' + name;
    }
    return 'badge:' + el.className + ':' + fallbackIdx;
  }

  function popBadge(el) {
    safeAnimate(
      el,
      [
        { transform: 'scale(0.84)', opacity: 0.72 },
        { transform: 'scale(1.09)', opacity: 1, offset: 0.62 },
        { transform: 'scale(1)', opacity: 1 }
      ],
      {
        duration: DUR_POP,
        easing: EASE_POP
      }
    );
  }

  function processBadges() {
    const badges = [...document.querySelectorAll(BADGE_SEL)].filter(isVisible);
    const seenKeys = new Set();

    badges.forEach((el, idx) => {
      const text = (el.textContent || '').trim();
      const key = getBadgeKey(el, idx);
      seenKeys.add(key);

      if (!hydrated) {
        badgeStable.set(key, text);
        return;
      }

      const prev = badgeStable.get(key);
      if (prev === undefined || prev !== text) {
        badgeStable.set(key, text);
        popBadge(el);
      }
    });

    for (const key of [...badgeStable.keys()]) {
      if (!seenKeys.has(key)) badgeStable.delete(key);
    }
  }

  function processQueueCards() {
    const listRoot = document.getElementById('list');
    if (!listRoot || !isVisible(listRoot)) return;
    const buttons = listRoot.querySelectorAll('button[data-id]');
    const seen = new Set();

    for (const btn of buttons) {
      const id = btn.dataset.id;
      if (!id) continue;
      seen.add(id);
      const active = btn.getAttribute('aria-pressed') === 'true';
      const pend = btn.querySelector('.pend-pill')?.textContent?.trim() || '';
      const prev = queueCardState.get(id);

      if (prev && hydrated && (prev.active !== active || prev.pend !== pend)) {
        safeAnimate(
          btn,
          [
            { transform: 'translateX(3px)', opacity: 0.88 },
            { transform: 'none', opacity: 1 }
          ],
          {
            duration: 180,
            easing: EASE
          }
        );
      }
      queueCardState.set(id, { active, pend });
    }

    for (const key of [...queueCardState.keys()]) {
      if (!seen.has(key)) queueCardState.delete(key);
    }
  }

  /* ------------------------------------------------------------------------
     6. Troca de tela suave (#page, #desk, #app-main) com stagger (24ms, máx 6)
     ------------------------------------------------------------------------ */
  function computeViewSignature(container) {
    if (!isVisible(container)) return 'hidden';
    if (container.id === 'desk') return 'desk:visible';

    if (container.id === 'page') {
      const activeNav = document.querySelector('nav button[aria-pressed="true"]')?.dataset.id || '';
      const rankTab = container.querySelector('.nt-tab.is-active, .nt-sort-tab.is-active')?.dataset.rankSort || '';
      const rankPage = container.querySelector('.nt-rank-pager .nt-num')?.textContent?.trim() || '';
      const title = container.querySelector('h1, h2')?.textContent?.trim() || '';
      const hasBars = container.querySelector(BAR_SEL) ? 'b' : '';
      const hasPodium = container.querySelector(PODIUM_SEL) ? 'p' : '';
      const cls = container.className || '';
      return [activeNav, cls, rankTab, rankPage, title, hasBars, hasPodium].join('|');
    }

    if (container.id === 'app-main') {
      const activeNav = document.querySelector('.main-nav .nav-item.active');
      const viewId = activeNav ? (activeNav.dataset.view || activeNav.dataset.module || '') : '';
      const subtab = container.querySelector('.subtab.active')?.textContent?.trim() || '';
      const title = container.querySelector('.page-title, .pane-title, h1, h2')?.textContent?.trim() || '';
      const firstCls = container.firstElementChild?.className || '';
      return [viewId, subtab, firstCls, title].join('|');
    }

    return 'visible';
  }

  function animateViewEntrance(container) {
    if (reducedMotion || !isVisible(container)) return;

    const cards = [...container.querySelectorAll(CARD_SEL)]
      .filter(el => isVisible(el) && el !== container);

    if (cards.length) {
      const head = container.querySelector('.nt-dash-head, .nt-rank-header, .page-head, .page-header');
      if (head && isVisible(head)) {
        safeAnimate(
          head,
          [
            { opacity: 0.25, transform: 'translateY(8px)' },
            { opacity: 1, transform: 'none' }
          ],
          { duration: DUR_VIEW, easing: EASE, fill: 'backwards' }
        );
      }

      const limit = Math.min(cards.length, MAX_STAGGER_CARDS);
      for (let i = 0; i < limit; i++) {
        safeAnimate(
          cards[i],
          [
            { opacity: 0.25, transform: 'translateY(8px)' },
            { opacity: 1, transform: 'none' }
          ],
          {
            duration: DUR_VIEW,
            delay: i * STAGGER_CARD,
            easing: EASE,
            fill: 'backwards'
          }
        );
      }
    } else {
      safeAnimate(
        container,
        [
          { opacity: 0.25, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' }
        ],
        { duration: DUR_VIEW, easing: EASE, fill: 'backwards' }
      );
    }

    animateBarsIn(container, true);
    animatePodiumIn(container, true);
  }

  function checkViewTransitions() {
    const containers = [
      document.getElementById('page'),
      document.getElementById('desk'),
      document.getElementById('app-main')
    ].filter(Boolean);

    for (const container of containers) {
      const nextSig = computeViewSignature(container);
      const prevSig = viewSignatures.get(container);
      if (prevSig === undefined) {
        viewSignatures.set(container, nextSig);
        if (nextSig !== 'hidden') {
          animateBarsIn(container, false);
          animatePodiumIn(container, false);
        }
        continue;
      }

      if (nextSig !== prevSig) {
        viewSignatures.set(container, nextSig);
        if (nextSig !== 'hidden' && hydrated) {
          animateViewEntrance(container);
        }
      }
    }
  }

  /* ------------------------------------------------------------------------
     7. Toast escuro (#notice) quando texto mudar já aberto
     ------------------------------------------------------------------------ */
  function handleNoticeMutation() {
    const el = document.getElementById('notice');
    if (!el) return;
    const text = (el.textContent || '').trim();
    if (!text || text === lastNoticeText) return;
    lastNoticeText = text;
    try {
      if (el.matches(':popover-open')) {
        safeAnimate(
          el,
          [
            { opacity: 0.25, transform: 'translateY(10px)' },
            { opacity: 1, transform: 'none' }
          ],
          { duration: DUR_POP, easing: EASE }
        );
      }
    } catch {
      /* Navegador sem :popover-open */
    }
  }

  /* ------------------------------------------------------------------------
     8. Transição suave de tema claro/escuro (220ms apenas durante a troca)
     ------------------------------------------------------------------------ */
  function armThemeTransition() {
    if (reducedMotion) return;
    const root = document.documentElement;
    root.classList.add('nt-theme-transition');
    clearTimeout(themeTimer);
    themeTimer = setTimeout(() => {
      root.classList.remove('nt-theme-transition');
    }, DUR_THEME);
  }

  function bindThemeObserver() {
    /* Captura clique antes da alternância para que o CSS já tenha transition ativa */
    document.addEventListener('click', ev => {
      const target = ev.target && ev.target.closest
        ? ev.target.closest('[data-do="theme"], #toggle-mode')
        : null;
      if (target) armThemeTransition();
    }, true);

    if (typeof MutationObserver !== 'function') return;
    const htmlObserver = new MutationObserver(() => {
      const nowNight = document.documentElement.classList.contains('night');
      if (nowNight !== lastNight) {
        lastNight = nowNight;
        armThemeTransition();
      }
    });
    htmlObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });
  }

  /* ------------------------------------------------------------------------
     Varredura coordenada por frame
     ------------------------------------------------------------------------ */
  function runScan() {
    scanScheduled = false;
    bindAmbientTargets(document);
    checkViewTransitions();
    processCounters(document);
    processBadges();
    processQueueCards();
    if (!hydrated) hydrated = true;
  }

  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(runScan);
    } else {
      setTimeout(runScan, 16);
    }
  }

  /* ------------------------------------------------------------------------
     Inicialização e observadores
     ------------------------------------------------------------------------ */
  function bindObservers() {
    if (typeof MutationObserver !== 'function') return;

    const treeOpts = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'aria-pressed', 'class'] };
    const mainObserver = new MutationObserver(scheduleScan);

    const targets = [
      document.getElementById('page'),
      document.getElementById('desk'),
      document.getElementById('app-main'),
      document.querySelector('aside nav'),
      document.getElementById('main-nav'),
      document.getElementById('shell')
    ].filter(Boolean);

    if (targets.length) {
      for (const node of targets) {
        const opts = node.id === 'shell'
          ? { attributes: true, attributeFilter: ['hidden'] }
          : treeOpts;
        mainObserver.observe(node, opts);
      }
    } else if (document.body) {
      mainObserver.observe(document.body, treeOpts);
    }

    const notice = document.getElementById('notice');
    if (notice) {
      const noticeObserver = new MutationObserver(handleNoticeMutation);
      noticeObserver.observe(notice, { childList: true, characterData: true, subtree: true });
    }
  }

  function onReducedMotionChange(ev) {
    reducedMotion = !!ev.matches;
    syncAmbientVisibility();
    if (reducedMotion) {
      document.documentElement.classList.remove('nt-theme-transition');
    }
  }

  function init() {
    bindThemeObserver();
    syncAmbientVisibility();
    document.addEventListener('visibilitychange', syncAmbientVisibility);

    if (mqReduce) {
      if (typeof mqReduce.addEventListener === 'function') {
        mqReduce.addEventListener('change', onReducedMotionChange);
      } else if (typeof mqReduce.addListener === 'function') {
        mqReduce.addListener(onReducedMotionChange);
      }
    }

    bindObservers();
    runScan();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
