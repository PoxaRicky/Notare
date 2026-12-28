(function () {
  'use strict';

  const states = ['A conferir', 'Pagamento confirmado', 'Pagamento não localizado', 'Consulta indisponível', 'Divergência'];
  const sources = ['Viz Wise', 'TJBA'];
  const escape = value => String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const clock = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bahia'
  });

  function examples() {
    const now = Date.now();
    function check(state, minutes, note) {
      return { state, time: now - minutes * 60000, source: 'TJBA', author: 'Escrevente A', note };
    }
    return [
      { name: 'N-001 · Escritura', ref: 'VW-0012', guides: [
        { number: '00012301', log: [check(1, 30, 'Retorno explícito para esta guia.')] },
        { number: '00012302', log: [] }
      ] },
      { name: 'N-002 · Inventário', ref: 'VW-0034', guides: [
        { number: '00045601', log: [check(4, 12, 'O pedido exibido na fonte é diferente.')] },
        { number: '00045602', log: [check(3, 20, 'Sistema indisponível.'), check(1, 90, 'Pagamento confirmado pela fonte.')] }
      ] },
      { name: 'N-003 · Procuração', ref: '', guides: [] }
    ];
  }

  const styles = `
    :host{display:block;color-scheme:inherit;container-type:inline-size}
    *{box-sizing:border-box;min-width:0}
    section{color:var(--ink,#111318);font:14px/1.55 Jakarta,system-ui,sans-serif;overflow-wrap:anywhere}
    header,.row,nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    header,.spread{justify-content:space-between}
    h2,h3,p,dl,dd{margin:0}
    h2,h3{font:750 25px/1.25 Jakarta,system-ui,sans-serif;letter-spacing:-.8px}
    h3{font-size:17px;letter-spacing:-.35px}
    small,dt,p,output{font-size:13px;color:var(--muted,#555)}
    main,article,form{display:grid;gap:14px}
    main{margin-top:18px;grid-template-columns:minmax(0,1fr)}
    article,form,main>details{padding:18px;border:1px solid var(--line,#ddd);border-radius:20px;background:var(--paper,#fff);box-shadow:var(--shadow)}
    main>details{padding:0 16px}
    details form{background:var(--soft,#f5f6f8);margin:6px 0 14px;border-radius:14px}
    button,input,select,textarea{font:inherit;color:inherit;border:1px solid var(--line,#ddd);border-radius:12px;padding:9px 14px;background:var(--paper,#fff);max-width:100%;min-height:42px}
    input,select,textarea{width:100%;font-weight:400;border-color:var(--muted,#666)}
    textarea{resize:vertical}
    label{display:grid;gap:5px;font-weight:600}
    button,summary{cursor:pointer;font-weight:600;font-size:13px}
    button:hover{background:var(--soft,#eee);border-color:var(--muted,#666)}
    button[aria-pressed=true],.save{background:var(--ink,#111318);color:var(--paper,#fff);border-color:transparent}
    summary:hover{text-decoration:underline}
    :focus-visible{outline:3px solid #6685dd;outline-offset:2px}
    @media(prefers-reduced-motion:no-preference){
      button{transition:background-color .16s,color .16s,transform .16s}
      button:active{transform:scale(.97)}
      details[open]>form{animation:reveal .16s ease-out}
      @keyframes reveal{from{opacity:0;translate:0 -3px}}
    }
    .fields,dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));gap:12px}
    .number{font:600 18px Plex,monospace;letter-spacing:.04em}
    .badge{padding:5px 10px;background:var(--soft,#eee);border-radius:12px;font-size:13px;font-weight:600}
    .s1{background:var(--np-success-bg,#e4f3ea);color:var(--np-success-text,#155335)}
    .s3,.s2{background:var(--np-warning-bg,#fff2d9);color:var(--np-warning-text,#754400)}
    .s4,[role=alert]{color:var(--np-alert-text,#8b281c);background:var(--np-alert-bg,#ffece7)}
    .confirm{display:flex;align-items:flex-start}
    .confirm input{width:18px;height:18px;min-height:0;flex:none;margin-top:2px}
    [hidden],output:empty,[role=alert]:empty{display:none}
    article details{border-top:1px solid var(--line,#ddd)}
    article details+details{margin-top:-14px}
    summary{padding:12px 0;min-height:44px}
    li{padding:8px 0}
    ol{padding-left:22px;margin:0}
    @container (max-width:490px){
      article,form{padding:12px}
      button{min-height:44px}
      .fields,dl{grid-template-columns:1fr}
      nav button{flex:1}
      input,select,textarea{font-size:16px}
    }
  `;

  function mount(root) {
    const host = document.createElement('div');
    const panel = host.attachShadow({ mode: 'open' });
    root.replaceChildren(host);
    let orders = examples();
    let index = 0;
    let protest = false;
    let records = [];

    const author = `<label>Responsável<select name="author"><option>Escrevente A</option><option>Escrevente B</option></select></label>`;
    const submit = text => `<div role="alert"></div><div><button class="save" type="submit">${text}</button></div>`;
    const meta = item => `${clock.format(item.time)} · ${escape(item.author)} · ${escape(item.source)}`;
    const badge = state => `<span class="badge s${state}">${states[state]}</span>`;

    function card(guide, i) {
      const last = guide.log[0];
      const paid = guide.log.find(item => item.state === 1);
      return `<article aria-label="DAJE ${guide.number}">
        <div class="row spread">
          <div class="row"><span class="number">${guide.number}</span>
          <button data-copy="${i}" aria-label="Copiar DAJE ${guide.number}">Copiar</button></div>
          ${badge(last ? last.state : 0)}
        </div>
        <dl>
          <div><dt>Fonte</dt><dd>${last ? escape(last.source) : '—'}</dd></div>
          <div><dt>Última conferência manual</dt><dd>${last ? clock.format(last.time) : 'Sem conferência'}</dd></div>
          <div><dt>Responsável</dt><dd>${last ? escape(last.author) : '—'}</dd></div>
        </dl>
        ${last && last.note ? `<p>${escape(last.note)}</p>` : ''}
        ${paid && last !== paid ? `<p><strong>Última confirmação de pagamento</strong> · ${meta(paid)}</p>` : ''}
        <details><summary>Registrar conferência manual</summary>
          <form data-guide="${i}" autocomplete="off">
            <div class="fields">
              <label>Fonte consultada<select required name="source"><option value="">Selecione</option>${sources.map(s => `<option>${s}</option>`).join('')}</select></label>
              ${author}
            </div>
            <label>Resultado<select required name="state"><option value="">Selecione</option>${states.slice(1).map((s,k) => `<option value="${k+1}">${s}</option>`).join('')}</select></label>
            <label class="confirm" hidden><input type="checkbox" name="explicit">A fonte selecionada confirmou explicitamente o pagamento do DAJE ${guide.number}.</label>
            <label>Observação (obrigatória para divergência)<textarea name="note" maxlength="500" rows="2"></textarea></label>
            ${submit('Salvar conferência')}
          </form>
        </details>
        <details><summary>Histórico de conferências (${guide.log.length})</summary>
          ${last ? `<ol>${guide.log.map(item => `<li>${badge(item.state)}<p>Manual · ${meta(item)}</p>${escape(item.note)}</li>`).join('')}</ol>` : '<p>Nenhuma conferência registrada.</p>'}
        </details>
      </article>`;
    }

    function notes() {
      const order = orders[index];
      return `<label>Pedido de Notas<select data-order>${orders.map((o,i) =>
        `<option value="${i}" ${index === i ? 'selected' : ''}>${o.name}</option>`).join('')}</select></label>
        <div class="row spread"><h3>DAJEs vinculados (${order.guides.length})</h3>
          <span>Viz Wise · <strong>${escape(order.ref || 'Sem referência')}</strong></span></div>
        <details ${order.guides.length ? '' : 'open'}><summary>Vincular DAJE ao pedido</summary>
          <form data-add autocomplete="off">
            <div class="fields">
              <label>Referência do Viz Wise<input required name="ref" maxlength="60" value="${escape(order.ref)}" ${order.ref ? 'readonly' : ''}></label>
              <label>Número do DAJE<input required name="number" type="text" inputmode="numeric" pattern="[0-9]+" maxlength="40" placeholder="Somente dígitos"></label>
            </div>${submit('Vincular guia')}
          </form>
        </details>
        <p>Use sua conta no Viz Wise ou TJBA. Comprovantes do WhatsApp não confirmam pagamento. Confira cada guia separadamente. O ato não é liberado automaticamente.</p>
        ${order.guides.map(card).join('')}`;
    }

    function protestView() {
      return `<h3>P-001 · Protesto</h3>
        <p>Consulta exclusivamente manual, sem integração com o sistema de Protesto.</p>
        <form data-protest autocomplete="off">
          <div class="fields"><label>Referência<input required name="ref" maxlength="60"></label>${author}</div>
          <label>Resultado<textarea required name="result" maxlength="500" rows="2"></textarea></label>
          <label>Próxima ação<input required name="next" maxlength="200"></label>
          ${submit('Registrar consulta manual')}
        </form>
        <h3>Histórico de Protesto (${records.length})</h3>
        ${records.map(r => `<article><strong>${escape(r.ref)}</strong><p>${meta(r)}</p>
          <div>${escape(r.result)}</div><div><b>Próxima ação</b> · ${escape(r.next)}</div></article>`).join('') || '<p>Nenhuma consulta registrada.</p>'}`;
    }

    function render(message = '', focus = '') {
      panel.innerHTML = `<style>${styles}</style><section lang="pt-BR">
        <header><div><h2>Consultas manuais</h2></div>
        <button data-reset>Restaurar exemplos</button></header>
        <main>
          <nav aria-label="Setor de consulta">
            <button data-sector="notes" aria-pressed="${!protest}">Notas · DAJEs</button>
            <button data-sector="protest" aria-pressed="${protest}">Protesto</button>
          </nav>
          <output role="status" tabindex="-1"></output>
          ${protest ? protestView() : notes()}
          <small>Horário da Bahia · Dados fictícios apenas nesta sessão.</small>
        </main></section>`;
      panel.querySelector('output').textContent = message;
      if (focus || message) panel.querySelector(focus || 'output').focus();
    }

    panel.addEventListener('change', event => {
      const field = event.target;
      if (field.matches('[data-order]')) {
        index = Number(field.value);
        render('', '[data-order]');
      } else if (field.name === 'state') {
        const fields = field.form.elements;
        fields.explicit.checked = false;
        fields.explicit.required = field.value === '1';
        fields.explicit.parentElement.hidden = !fields.explicit.required;
        fields.note.required = field.value === '4';
      } else if (field.name === 'source') {
        field.form.elements.explicit.checked = false;
      }
    });

    panel.addEventListener('click', async event => {
      const button = event.target.closest('button');
      if (!button) return;
      const data = button.dataset;
      if ('reset' in data) {
        if (!window.confirm('Descartar as alterações de Notas e Protesto e restaurar os exemplos?')) return;
        orders = examples();
        records = [];
        index = 0;
        protest = false;
        render('Exemplos restaurados.');
      } else if ('sector' in data) {
        if (protest === (data.sector === 'protest')) return;
        protest = !protest;
        render('', '[aria-pressed=true]');
      } else if ('copy' in data) {
        const number = orders[index].guides[data.copy].number;
        const output = panel.querySelector('output');
        try {
          await navigator.clipboard.writeText(number);
          output.textContent = 'DAJE ' + number + ' copiado.';
          button.textContent = 'Copiado';
        } catch {
          const input = document.createElement('input');
          input.readOnly = true;
          input.value = number;
          input.setAttribute('aria-label', 'Copie o número selecionado');
          button.replaceWith(input);
          input.select();
          output.textContent = 'Cópia automática indisponível. Copie o número selecionado.';
        }
      }
    });

    panel.addEventListener('submit', event => {
      event.preventDefault();
      const form = event.target;
      const value = key => form.elements.namedItem(key).value.trim();
      const error = text => { form.querySelector('[role=alert]').textContent = text; };
      const order = orders[index];
      if (form.hasAttribute('data-add')) {
        const number = value('number');
        if (!value('ref') || !/^[0-9]+$/.test(number)) return error('Informe a referência e o número da guia em dígitos.');
        if (order.guides.some(g => g.number === number)) return error('Esta guia já está vinculada ao pedido.');
        order.ref = order.ref || value('ref');
        order.guides.push({ number, log: [] });
        render('DAJE ' + number + ' vinculado. Situação inicial — A conferir.');
        return;
      }
      const entry = { time: Date.now(), author: value('author') };
      if (form.hasAttribute('data-protest')) {
        const ref = value('ref'), result = value('result'), next = value('next');
        if (!ref || !result || !next) return error('Preencha todos os campos.');
        records.unshift({ ...entry, ref, result, next, source: 'Consulta manual' });
        render('Consulta de Protesto registrada.');
        return;
      }
      const guide = order.guides[form.dataset.guide];
      const state = Number(value('state')), source = value('source'), note = value('note');
      if (!states[state] || !state || !sources.includes(source)) return error('Selecione a fonte e o resultado.');
      if (state === 1 && !form.elements.explicit.checked) return error('Confirme o retorno explícito da fonte.');
      if (state === 4 && !note) return error('Descreva a divergência encontrada.');
      guide.log.unshift({ ...entry, state, source, note });
      render('DAJE ' + guide.number + ' · ' + states[state] + ' · Conferência registrada.');
    });

    render();
  }

  window.NotareGuias = { mount };
})();
