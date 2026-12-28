(function () {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  const key = d => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
  const today = () => key(new Date());
  const date = day => new Date(day + 'T12:00:00');
  const format = (day, options) => date(day).toLocaleDateString('pt-BR', options);
  const moment = item => new Date(item.day + 'T' + item.time);
  const overdue = item => !item.done && item.type === 'Retorno' && moment(item) < new Date();
  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

  function examples() {
    return [
      [-2, '14:30', 'Retorno', 'Confirmar documentos da partilha', 'DEMO-014', 'Parte A', 'Equipe 1'],
      [-1, '10:00', 'Retorno', 'Informar resultado da consulta de protesto', 'DEMO-021', 'Parte B', 'Equipe 2'],
      [0, '09:30', 'Assinatura', 'Procuração pública', 'DEMO-032', 'Parte C', 'Equipe 1'],
      [0, '15:00', 'Retorno', 'Revisar minuta com a parte', 'DEMO-035', 'Parte D', 'Equipe 2'],
      [1, '11:00', 'Assinatura', 'Escritura de compra e venda', 'DEMO-041', 'Parte E', 'Equipe 1'],
      [4, '16:30', 'Assinatura', 'Inventário e partilha', 'DEMO-048', 'Parte F', 'Equipe 2']
    ].map(([offset, time, type, title, ref, party, owner], id) => {
      const d = date(today());
      d.setDate(d.getDate() + offset);
      return { id, day: key(d), time, type, title, ref, party, owner, done: false };
    });
  }

  let items = examples();
  let selected = today();
  let view = 'day';

  const css = `
    .nt-agenda {container-type:inline-size; color:var(--ink,#111318); font:14px/1.55 Jakarta,system-ui,sans-serif; text-align:left; color-scheme:light}
    .nt-agenda * {box-sizing:border-box;min-width:0}
    .nt-agenda :is(h2,h3,p) {margin:0; color:inherit}
    .nt-agenda h2 {font:750 25px/1.25 Jakarta,system-ui,sans-serif;letter-spacing:-.8px}
    .nt-agenda h3 {font:700 17px/1.4 Jakarta,system-ui,sans-serif;letter-spacing:-.35px}
    .nt-agenda .na-row {display:flex; flex-wrap:wrap; align-items:center; gap:8px}
    .nt-agenda .na-between {justify-content:space-between}
    .nt-agenda :is(button,input,select) {font:inherit; background:var(--paper,#fff); color:inherit; border:1px solid var(--line,#ddd); border-radius:12px; padding:8px 12px; margin:0; min-width:0; min-height:42px}
    .nt-agenda button {cursor:pointer; font-weight:550; font-size:13px}
    .nt-agenda button:hover {background:var(--soft,#eee)}
    .nt-agenda :focus-visible {outline:3px solid #6685dd; outline-offset:2px}
    .nt-agenda button:is(.na-primary,[aria-pressed=true]) {background:var(--ink,#111318); color:var(--paper,#fff); border-color:transparent}
    .night .nt-agenda {color-scheme:dark}
    .night .nt-agenda .na-late {background:#522e2b;color:#ffc6b8}
    .nt-agenda .na-card b {font:600 14px Plex,monospace}
    .nt-agenda :is([data-action=prev],[data-action=next]) {font:22px/1 system-ui;width:42px;padding:0}
    .nt-agenda .na-layout {display:grid; grid-template-columns:minmax(300px,34%) minmax(0,1fr); gap:18px; align-items:start; margin:18px 0}
    .nt-agenda .na-panel {border:1px solid var(--line,#ddd); border-radius:20px; background:var(--paper,#fff);box-shadow:var(--shadow); padding:16px; min-width:0}
    .nt-agenda .na-week {display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); text-align:center; gap:3px; margin:14px 0}
    .nt-agenda .na-week span {font-size:12px; padding-bottom:5px; color:var(--muted,#555)}
    .nt-agenda .na-week button {border-color:transparent; padding:5px 0; position:relative}
    .nt-agenda .na-week [aria-current=date] {border-color:var(--muted,#555)}
    .nt-agenda .na-mark::after {content:''; position:absolute; bottom:3px; left:calc(50% - 2px); width:4px; height:4px; background:currentColor; border-radius:50%}
    .nt-agenda .na-muted {color:var(--muted,#555); font-size:13px}
    .nt-agenda .na-card {border-top:1px solid var(--line,#ddd); margin-top:15px; padding-top:15px; overflow-wrap:anywhere}
    .nt-agenda .na-card strong {font-size:16px; display:block; margin:6px 0 2px}
    .nt-agenda .na-tag {font-size:12px; padding:3px 9px; border-radius:18px;margin-left:auto; background:var(--soft,#eee); font-weight:600}
    .nt-agenda .na-late {background:#ffe5df; color:#8b2b19}
    .nt-agenda .na-actions {margin-top:12px}
    .nt-agenda .na-bottom {border-top:1px solid var(--line,#ddd); padding-top:12px}
    .nt-agenda dialog {color:var(--ink,#111318); background:var(--paper,#fff); padding:22px; border:0; border-radius:12px; width:min(460px,94vw); max-height:90dvh; overflow:auto; margin:auto}
    .nt-agenda dialog::backdrop {background:#0007}
    .nt-agenda form {display:grid; gap:13px; margin:0}
    .nt-agenda label {display:grid; gap:4px; min-width:0; font-size:13px; font-weight:550}
    .nt-agenda :is(input,select) {width:100%;border-color:var(--muted,#666); font-weight:400; font-size:16px}
    .nt-agenda .na-row label {flex:1 1 145px}
    .nt-agenda [role=alert]:empty {display:none}
    @container (max-width:740px) {
      .nt-agenda .na-layout {grid-template-columns:1fr; gap:12px; margin:12px 0}
      .nt-agenda .na-panel {padding:12px}
      .nt-agenda .na-top>.na-row {width:100%}
      .nt-agenda .na-top button {flex:1 1 auto}
      .nt-agenda button {padding:8px;min-height:44px}
    }
  `;

  function calendar() {
    const first = date(selected);
    first.setDate(1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const month = format(selected, { month: 'long', year: 'numeric' });
    const cells = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(s => `<span>${s}</span>`);
    cells.push('<i></i>'.repeat(first.getDay()));
    for (let n = 1; n <= last; n++) {
      first.setDate(n);
      const day = key(first);
      const count = items.filter(i => i.day === day && !i.done).length;
      cells.push(`<button type="button" data-day="${day}" class="${count ? 'na-mark' : ''}"
        aria-pressed="${view === 'day' && day === selected}" ${day === today() ? 'aria-current="date"' : ''}
        aria-label="${format(day)}, compromissos em aberto: ${count}">${n}</button>`);
    }
    return `<div class="na-row na-between">
      <button type="button" data-action="prev" aria-label="Mês anterior">‹</button>
      <b>${month[0].toUpperCase() + month.slice(1)}</b>
      <button type="button" data-action="next" aria-label="Próximo mês">›</button>
      </div><div class="na-week">${cells.join('')}</div>
      <div class="na-row na-between"><span class="na-muted">• Compromisso em aberto</span>
      <button type="button" data-action="today">Hoje</button></div>`;
  }

  function card(item) {
    const status = item.done ? 'Concluído' : overdue(item) ? 'Vencido' : item.type === 'Retorno' ? 'Pendente' : 'Agendada';
    return `<div class="na-card">
      <div class="na-row"><b>${view === 'day' ? '' : format(item.day) + ' · '}${item.time}</b>
      ${item.type}<span class="na-tag ${overdue(item) ? 'na-late' : ''}">${status}</span></div>
      <strong>${escape(item.title)}</strong>
      <p>${escape(item.party)} · Ref. interna ${escape(item.ref)}</p>
      <p class="na-muted">Responsável — ${escape(item.owner)}</p>
      ${item.previous ? `<p class="na-muted">Horário anterior — ${item.previous}</p>` : ''}
      <div class="na-row na-actions">
      ${item.done ? `<button type="button" data-action="undo" data-id="${item.id}">Reabrir</button>` :
        `<button type="button" data-action="edit" data-id="${item.id}">Reagendar</button>
         <button type="button" class="na-primary" data-action="done" data-id="${item.id}">Concluir</button>`}
      </div></div>`;
  }

  function mount(root) {
    const box = document.createElement('section');
    box.className = 'nt-agenda';
    box.lang = 'pt-BR';
    root.replaceChildren(box);

    function render(message = '') {
      const late = items.filter(overdue);
      const rows = (view === 'late' ? late : items.filter(i => view === 'day' ? i.day === selected : !i.done))
        .sort((a,b) => moment(a) - moment(b));
      const title = view === 'late' ? 'Retornos vencidos' : view === 'open' ? 'Todos em aberto' :
        format(selected, { weekday:'long', day:'numeric', month:'long', year:'numeric' });
      box.innerHTML = `<style>${css}</style>
        <div class="na-top na-row na-between"><div><h2>Agenda</h2></div>
        <div class="na-row"><button type="button" data-action="newReturn">Novo retorno</button>
        <button type="button" class="na-primary" data-action="newSign">+ Agendar assinatura</button></div></div>
        <div class="na-layout"><div class="na-panel">${calendar()}</div>
        <div><div class="na-row">
        <button type="button" data-action="day" aria-pressed="${view === 'day'}">Dia</button>
        <button type="button" data-action="late" aria-pressed="${view === 'late'}">Retornos vencidos (${late.length})</button>
        <button type="button" data-action="open" aria-pressed="${view === 'open'}">Em aberto</button></div>
        <div class="na-panel na-actions" aria-live="polite">
        <h3>${title[0].toUpperCase() + title.slice(1)}</h3>
        ${message ? `<p role="status" tabindex="-1">${message}</p>` : ''}
        ${rows.map(card).join('') || `<div class="na-card na-muted">${view === 'late' ? 'Nenhum retorno vencido.' : view === 'open' ? 'Nenhum compromisso em aberto.' : 'Nenhum compromisso neste dia.'}</div>`}
        </div></div></div>
        <div class="na-row na-between na-bottom"><span class="na-muted">Alterações salvas apenas nesta sessão.</span>
        <button type="button" data-action="reset">Restaurar exemplos</button></div><dialog></dialog>`;
      if (message) box.querySelector("[role=status]").focus();
    }

    function editor(action, item) {
      const dialog = box.querySelector('dialog');
      const reset = action === 'reset';
      const type = item ? item.type : action === 'newReturn' ? 'Retorno' : 'Assinatura';
      const heading = reset ? 'Restaurar exemplos?' : item ? 'Reagendar ' + type.toLowerCase() :
        type === 'Retorno' ? 'Novo retorno' : 'Agendar assinatura';
      const field = (name, label) => `<label>${label}<input required maxlength="100" name="${name}" value="${escape(item ? item[name] : '')}"></label>`;
      const day = view === 'day' && selected >= today() ? selected : today();
      dialog.setAttribute('aria-label', heading);
      dialog.innerHTML = `<form autocomplete="off"><h3>${heading}</h3>
        ${reset ? '<p>As alterações nesta agenda serão descartadas.</p>' :
          `<p class="na-muted">Preencha todos os campos com dados fictícios.</p>
          ${field('title', type === 'Retorno' ? 'Próxima ação' : 'Ato')}
          <div class="na-row">${field('ref', 'Referência interna')}${field('party', 'Parte')}</div>
          ${field('owner', 'Responsável')}
          <div class="na-row"><label>Data<input required type="date" name="day" min="${today()}" max="9999-12-31" value="${item && item.day >= today() ? item.day : day}"></label>
          <label>Horário<input required type="time" name="time" value="${item ? item.time : ''}"></label></div>`}
        <p role="alert"></p><div class="na-row na-between">
        <button type="button" data-action="cancel">Cancelar</button>
        <button type="submit" class="na-primary">${reset ? 'Restaurar' : item ? 'Salvar alterações' : 'Agendar'}</button></div></form>`;
      dialog.querySelector('form').onsubmit = event => {
        event.preventDefault();
        if (reset) {
          items = examples();
          selected = today();
        } else {
          const fail = text => { dialog.querySelector('[role=alert]').textContent = text; };
          const data = Object.fromEntries(Array.from(new FormData(event.target), ([k,v]) => [k, v.trim()]));
          if (Object.values(data).some(v => !v)) return fail('Preencha todos os campos.');
          if (!(moment(data) > new Date())) return fail('Escolha uma data e um horário futuros.');
          if (items.some(i => i !== item && !i.done && i.day === data.day && i.time === data.time &&
            i.owner.toLowerCase() === data.owner.toLowerCase())) {
            return fail('O responsável já tem um compromisso nesse horário.');
          }
          if (item) {
            if (item.day !== data.day || item.time !== data.time) item.previous = format(item.day) + ' às ' + item.time;
            Object.assign(item, data);
          } else items.push({ ...data, type, id: items.length, done: false });
          selected = data.day;
        }
        dialog.close();
        view = 'day';
        render(reset ? 'Exemplos restaurados.' : item ? 'Alterações salvas.' : 'Compromisso agendado.');
      };
      dialog.showModal();
    }

    box.addEventListener('click', event => {
      const button = event.target.closest('button[type=button]');
      if (!button) return;
      const { action, id, day } = button.dataset;
      const item = items[Number(id)];
      if (action === 'cancel') return box.querySelector('dialog').close();
      if (['newSign','newReturn','edit','reset'].includes(action)) return editor(action, item);
      if (action === 'done' || action === 'undo') {
        item.done = action === 'done';
        return render(item.done ? 'Compromisso concluído. Para reabrir, consulte o dia ' + format(item.day) + '.' : 'Compromisso reaberto.');
      }
      if (day || action === 'today') selected = day || today();
      if (action === 'prev' || action === 'next') {
        const d = date(selected);
        d.setMonth(d.getMonth() + (action === 'prev' ? -1 : 1), 1);
        if (d.getFullYear() < 1000 || d.getFullYear() > 9999) return;
        selected = key(d);
      }
      view = ['late','open'].includes(action) ? action : 'day';
      render();
      box.querySelector(day ? `[data-day="${day}"]` : `[data-action="${action}"]`).focus({preventScroll:true});
    });
    render();
  }

  window.NotareAgenda = { mount };
})();
