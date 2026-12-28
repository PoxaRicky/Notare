(() => {
  const nav = document.getElementById('main-nav');
  if (!nav) return;
  const sections = [
    ['Agenda', 'Agenda', 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2 M8 17h2'],
    ['Pedidos', 'Pedidos', 'M3 4h18v16H3z M9 4v16 M15 4v16 M5 8h2 M11 8h2 M17 8h2'],
    ['Guias', 'Consultas', 'M4 3h12v7 M4 3v18h8 M7 7h6 M7 11h3 M20 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M19 19l3 3'],
    ['Triagem', 'Simular triagem', 'M3 4h18v13H9l-6 4z M7 9h10 M7 13h6']
  ];
  for (const [key, label, path] of sections) {
    const feature = window['Notare' + key];
    if (!feature?.mount) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nav-item';
    button.title = label;
    button.dataset.module = key;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg><span>${label}</span>`;
    nav.insertBefore(button, nav.querySelector('[data-view="team"]'));
    let panel;
    button.onclick = event => {
      event.stopPropagation();
      const backdrop = document.getElementById('mobile-nav-backdrop');
      if (nav.classList.contains('open')) backdrop?.click();
      if (!panel) {
        panel = document.createElement('dialog');
        panel.setAttribute('aria-label', label);
        panel.className = 'notare-panel';
        panel.innerHTML = `<div class="np-bar"><strong>NOTARE</strong><span>Demonstração · dados fictícios</span><button type="button">Fechar</button></div><div class="np-body"></div>`;
        document.body.append(panel);
        panel.querySelector('button').onclick = () => panel.close();
        panel.addEventListener('close', () => {
          if (panel.open || document.querySelector('dialog[open]')) return;
          const toggle = document.getElementById('btn-mobile-menu');
          const trigger = toggle?.getClientRects().length ? toggle : button;
          trigger.focus({preventScroll:true});
        });
        panel.showModal();
        feature.mount(panel.querySelector('.np-body'));
      } else panel.showModal();
    };
  }
})();
