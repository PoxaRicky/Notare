/* ============================================================================
 * Notare | Tabelionato de Notas e Protesto de Casa Nova - BA
 * Módulo autônomo: Simulador visual interativo do Bot WhatsApp e Triagem
 * Identificador público: window.NotareTriagem.mount(root)
 *
 * Regras atendidas:
 * - Script clássico em IIFE, sem dependências externas, compatível com file://
 * - CSS encapsulado estritamente sob .nt-triagem-root dentro do elemento root
 * - Estado 100% isolado em memória com dados fictícios e reinício completo
 * - Sem chamadas externas, sem alteração de estilos globais ou outros arquivos
 * ============================================================================ */
(function (global) {
  'use strict';

  var MODULE_VERSION = '1.0.0';
  var instanceSeq = 0;

  var QUEUES = {
    notas_procuracoes: {
      key: 'notas_procuracoes',
      sector: 'Notas',
      label: 'Notas · Procurações',
      shortLabel: 'Procurações'
    },
    notas_inventarios: {
      key: 'notas_inventarios',
      sector: 'Notas',
      label: 'Notas · Inventários',
      shortLabel: 'Inventários'
    },
    notas_escrituras: {
      key: 'notas_escrituras',
      sector: 'Notas',
      label: 'Notas · Escrituras em geral',
      shortLabel: 'Escrituras em geral'
    },
    protesto: {
      key: 'protesto',
      sector: 'Protesto',
      label: 'Protesto · Fila própria',
      shortLabel: 'Protesto'
    },
    triagem: {
      key: 'triagem',
      sector: 'Triagem',
      label: 'Triagem humana',
      shortLabel: 'Triagem'
    }
  };

  var NOTAS_OPTIONS = [
    { num: '1', label: 'Escrituras em geral', specialty: 'Escrituras', queueKey: 'notas_escrituras' },
    { num: '2', label: 'Procurações', specialty: 'Procurações', queueKey: 'notas_procuracoes' },
    { num: '3', label: 'Inventário e partilha', specialty: 'Inventário e partilha', queueKey: 'notas_inventarios' },
    { num: '4', label: 'Divórcio', specialty: 'Divórcio', queueKey: 'notas_escrituras' },
    { num: '5', label: 'Firmas e autenticações', specialty: 'Firmas e autenticações', queueKey: 'notas_escrituras' },
    { num: '6', label: 'Certidões', specialty: 'Certidões', queueKey: 'notas_escrituras' },
    { num: '7', label: 'Acompanhar pedido', specialty: 'Acompanhamento', queueKey: 'acompanhar' },
    { num: '8', label: 'Falar com a equipe', specialty: 'Atendimento geral', queueKey: 'triagem' }
  ];

  var TEAM = [
    {
      id: 'clara',
      name: 'Clara Mendes',
      role: 'Escrevente · Notas',
      signature: 'Clara Mendes — Escrevente (Notas)',
      queues: ['notas_procuracoes', 'notas_escrituras']
    },
    {
      id: 'diego',
      name: 'Diego Santana',
      role: 'Escrevente · Inventários e Escrituras',
      signature: 'Diego Santana — Escrevente (Notas)',
      queues: ['notas_inventarios', 'notas_escrituras']
    },
    {
      id: 'renata',
      name: 'Renata Oliveira',
      role: 'Escrevente · Protesto',
      signature: 'Renata Oliveira — Escrevente (Protesto)',
      queues: ['protesto']
    },
    {
      id: 'lucas',
      name: 'Lucas Ferreira',
      role: 'Triagem',
      signature: 'Lucas Ferreira — Triagem',
      queues: ['triagem']
    },
    {
      id: 'beatriz',
      name: 'Beatriz Nogueira',
      role: 'Tabeliã Substituta (Supervisão)',
      signature: 'Beatriz Nogueira — Tabeliã Substituta',
      queues: ['notas_procuracoes', 'notas_inventarios', 'notas_escrituras', 'protesto', 'triagem']
    },
    {
      id: 'henrique',
      name: 'Henrique Vasconcelos',
      role: 'Superadministrador',
      signature: 'Henrique Vasconcelos — Tabelionato',
      queues: ['notas_procuracoes', 'notas_inventarios', 'notas_escrituras', 'protesto', 'triagem']
    }
  ];

  var PROTESTO_RESULTS = [
    'Título localizado — em prazo legal (tríduo)',
    'Título protestado — orientar sobre cancelamento',
    'Sem apontamento encontrado para os dados informados',
    'Guia/anuência pendente de conferência documental',
    'Consulta indisponível no momento — manter última posição'
  ];

  var SCENARIOS = [
    {
      id: 'novo',
      title: '1. Novo contato (Expediente)',
      desc: 'Início do zero em horário normal para testar saudação, privacidade e menus.'
    },
    {
      id: 'notas_procuracao',
      title: '2. Notas · Procuração + 2º pedido',
      desc: 'Cliente em Procurações que pede outro assunto na mesma conversa.'
    },
    {
      id: 'protesto_manual',
      title: '3. Protesto manual',
      desc: 'Fila própria de Protesto sem integração externa, pronto para registro manual.'
    },
    {
      id: 'fora_horario',
      title: '4. Fora de horário / Feriado',
      desc: 'Registra o pedido fora do expediente com aviso do próximo turno.'
    },
    {
      id: 'triagem_audio',
      title: '5. Triagem (Áudio / Texto livre)',
      desc: 'Áudio ou mensagem ambígua encaminhada para classificação humana.'
    },
    {
      id: 'retorno',
      title: '6. Retorno após encerramento',
      desc: 'Atendimento encerrado com telefone compartilhado: retomar ou abrir novo.'
    }
  ];

  var EMBLEM_SVG =
    '<svg viewBox="0 0 36 36" width="28" height="28" fill="none" aria-hidden="true">' +
    '<rect x="1.5" y="1.5" width="33" height="33" rx="6" stroke="#ffffff" stroke-width="1.4"/>' +
    '<path d="M18 6.5L26.5 10.5V17.5C26.5 23 22.8 27.3 18 29.5C13.2 27.3 9.5 23 9.5 17.5V10.5L18 6.5Z" stroke="#ffffff" stroke-width="1.4"/>' +
    '<path d="M14.5 19.5V13.5L21.5 21V13.5" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function formatClock(hour, min) {
    var h = String(hour < 10 ? '0' + hour : hour);
    var m = String(min < 10 ? '0' + min : min);
    return h + ':' + m;
  }

  function getOperator(id) {
    for (var i = 0; i < TEAM.length; i++) {
      if (TEAM[i].id === id) return TEAM[i];
    }
    return TEAM[0];
  }

  function canOperatorHandleQueue(operatorId, queueKey) {
    var op = getOperator(operatorId);
    return op.queues.indexOf(queueKey) !== -1;
  }

  function getInitials(name) {
    var cleaned = String(name || 'N')
      .replace(/\(.*?\)/g, '')
      .replace(/^(Sr\.|Sra\.|Dr\.|Dra\.|Dona)\s+/i, '')
      .trim();
    var parts = cleaned.split(/\s+/).filter(Boolean);
    if (!parts.length) return 'N';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function buildScopedCss() {
    return [
      '.nt-triagem-root {',
      '  --nt-paper: #ffffff;',
      '  --nt-fog: #eef0f4;',
      '  --nt-soft: #f5f6f8;',
      '  --nt-hover: #eceff4;',
      '  --nt-line: #e6e8ee;',
      '  --nt-bd-strong: #cfd4df;',
      '  --nt-ink: #111318;',
      '  --nt-ink-2: #343a46;',
      '  --nt-muted: #525967;',
      '  --nt-btn-bg: #111318;',
      '  --nt-btn-fg: #ffffff;',
      '  --nt-btn-bg-hover: #252933;',
      '  --nt-shadow: 0 5px 22px rgba(25, 34, 58, 0.05);',
      '  --nt-shadow-card: 0 2px 8px rgba(16, 22, 34, 0.04);',
      '  --nt-ok-fg: #14532d; --nt-ok-bg: #eaf7ef; --nt-ok-bd: #bfe3cc;',
      '  --nt-warn-fg: #754007; --nt-warn-bg: #fff5df; --nt-warn-bd: #ebd094;',
      '  --nt-err-fg: #871c1c; --nt-err-bg: #fdeeee; --nt-err-bd: #f2c2c2;',
      '  --nt-info-fg: #1b3d66; --nt-info-bg: #ecf3fc; --nt-info-bd: #c2d6ee;',
      '  --nt-bubble-client-bg: #22242a; --nt-bubble-client-fg: #ffffff; --nt-bubble-client-meta: #d0d4de;',
      '  --nt-bubble-bot-bg: #ffffff; --nt-bubble-bot-fg: #111318;',
      '  --nt-bubble-team-bg: #eaf7ef; --nt-bubble-team-fg: #111318; --nt-bubble-team-bd: #bfe3cc;',
      '  --nt-av-1-bg: #e9e6df; --nt-av-1-fg: #4e473d;',
      '  --nt-av-2-bg: #e3e9ef; --nt-av-2-fg: #3b405c;',
      '  --nt-av-3-bg: #e1ebe5; --nt-av-3-fg: #315041;',
      '  --nt-sans: Jakarta, system-ui, -apple-system, "Segoe UI", sans-serif;',
      '  --nt-mono: Plex, "Cascadia Code", Consolas, ui-monospace, monospace;',
      '  font-family: var(--nt-sans);',
      '  font-size: 14px;',
      '  line-height: 1.48;',
      '  color: var(--nt-ink);',
      '  background: var(--nt-fog);',
      '  border: 1px solid var(--nt-line);',
      '  border-radius: 22px;',
      '  box-shadow: var(--nt-shadow);',
      '  overflow: hidden;',
      '  text-align: left;',
      '  max-width: 100%;',
      '  -webkit-font-smoothing: antialiased;',
      '}',
      'html.night .nt-triagem-root, html.night .nt-triagem-root dialog.nt-dialog {',
      '  --nt-paper: #202328;',
      '  --nt-fog: #111317;',
      '  --nt-soft: #2a2e35;',
      '  --nt-hover: #333842;',
      '  --nt-line: #383d46;',
      '  --nt-bd-strong: #525965;',
      '  --nt-ink: #f5f6f8;',
      '  --nt-ink-2: #d8dce4;',
      '  --nt-muted: #b6bdc8;',
      '  --nt-btn-bg: #f5f6f8;',
      '  --nt-btn-fg: #111318;',
      '  --nt-btn-bg-hover: #dde1e8;',
      '  --nt-shadow: 0 10px 28px rgba(0, 0, 0, 0.34);',
      '  --nt-shadow-card: 0 2px 10px rgba(0, 0, 0, 0.24);',
      '  --nt-ok-fg: #8dddb3; --nt-ok-bg: #1b3327; --nt-ok-bd: #2e5943;',
      '  --nt-warn-fg: #ffd599; --nt-warn-bg: #3b3022; --nt-warn-bd: #665031;',
      '  --nt-err-fg: #ffb0b0; --nt-err-bg: #3d2125; --nt-err-bd: #6b363d;',
      '  --nt-info-fg: #a6cdff; --nt-info-bg: #1e2f44; --nt-info-bd: #345275;',
      '  --nt-bubble-client-bg: #17191c; --nt-bubble-client-fg: #f5f6f8; --nt-bubble-client-meta: #c8ced9;',
      '  --nt-bubble-bot-bg: #353941; --nt-bubble-bot-fg: #f5f6f8;',
      '  --nt-bubble-team-bg: #1c3227; --nt-bubble-team-fg: #e7f6ee; --nt-bubble-team-bd: #2e5943;',
      '  --nt-av-1-bg: #3b3730; --nt-av-1-fg: #ece6db;',
      '  --nt-av-2-bg: #2c3442; --nt-av-2-fg: #dce6f5;',
      '  --nt-av-3-bg: #263930; --nt-av-3-fg: #d6efe2;',
      '  color-scheme: dark;',
      '}',
      '.nt-triagem-root, .nt-triagem-root *, .nt-triagem-root *::before, .nt-triagem-root *::after { box-sizing: border-box; }',
      ':where(.nt-triagem-root) :where(h1, h2, h3, p, ul, ol) { margin: 0; padding: 0; }',
      ':where(.nt-triagem-root) :where(button, input, select, textarea) { font-family: inherit; font-size: inherit; line-height: inherit; }',
      ':where(.nt-triagem-root) :where(input, select, textarea) { color: var(--nt-ink); }',
      ':where(.nt-triagem-root) button { cursor: pointer; transition: background-color 0.16s, color 0.16s, border-color 0.16s, transform 0.16s; }',
      '.nt-triagem-root button:active:not(:disabled) { transform: scale(0.97); }',
      '.nt-triagem-root :where(button, input, select, textarea, summary, [tabindex="0"]):focus-visible {',
      '  outline: 3px solid #6685dd;',
      '  outline-offset: 2px;',
      '}',
      '@keyframes nt-slide-in { from { opacity: 0.35; transform: translateY(6px); } to { opacity: 1; transform: none; } }',

      /* Mongarde Header */
      '.nt-triagem-root .nt-header {',
      '  background: var(--nt-paper);',
      '  color: var(--nt-ink);',
      '  padding: 15px 20px;',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 12px;',
      '  border-bottom: 1px solid var(--nt-line);',
      '}',
      '.nt-triagem-root .nt-brand {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 12px;',
      '  min-width: 0;',
      '  flex: 1 1 220px;',
      '}',
      '.nt-triagem-root .nt-brand-emblem {',
      '  flex: 0 0 auto;',
      '  display: grid;',
      '  place-items: center;',
      '  width: 36px;',
      '  height: 36px;',
      '  background: var(--nt-btn-bg);',
      '  color: var(--nt-btn-fg);',
      '  border-radius: 13px;',
      '  font: italic 22px Georgia, serif;',
      '}',
      '.nt-triagem-root .nt-brand-title {',
      '  font-family: var(--nt-sans);',
      '  font-size: 20px;',
      '  font-weight: 700;',
      '  letter-spacing: -0.03em;',
      '  color: var(--nt-ink);',
      '  line-height: 1.2;',
      '}',
      '.nt-triagem-root .nt-brand-sub {',
      '  margin-top: 2px;',
      '  font-size: 12px;',
      '  color: var(--nt-muted);',
      '}',
      '.nt-triagem-root .nt-header-actions {',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  align-items: center;',
      '  gap: 8px;',
      '}',
      '.nt-triagem-root .nt-scenario-quick {',
      '  min-width: 190px;',
      '  max-width: 260px;',
      '  padding: 7px 11px;',
      '  min-height: 38px;',
      '  border-radius: 999px;',
      '  border: 1px solid var(--nt-line);',
      '  background: var(--nt-soft);',
      '  color: var(--nt-ink);',
      '  font-size: 12.5px;',
      '  font-weight: 600;',
      '}',

      /* Native <dialog> for on-demand Controls / Transfer / Close modals (2-level Escape isolation) */
      '.nt-triagem-root dialog.nt-dialog {',
      '  padding: 0; border: none; background: transparent; color: var(--nt-ink);',
      '  max-width: 100vw; max-height: 100dvh; overflow: visible;',
      '}',
      '.nt-triagem-root dialog.nt-dialog::backdrop { background: rgba(11, 16, 24, 0.52); }',
      '.nt-triagem-root dialog.nt-dialog:not([open]) { display: none; }',
      '.nt-triagem-root dialog.nt-dialog.nt-dialog--sheet {',
      '  margin: 0 0 0 auto; width: min(520px, 100vw); height: 100dvh;',
      '}',
      '.nt-triagem-root dialog.nt-dialog.nt-dialog--modal {',
      '  margin: auto; width: min(500px, calc(100vw - 24px)); max-height: calc(100dvh - 24px);',
      '}',
      '.nt-triagem-root .nt-dialog-box {',
      '  width: 100%; height: 100%; max-height: 100dvh; background: var(--nt-paper); color: var(--nt-ink);',
      '  display: flex; flex-direction: column; overflow: hidden; overscroll-behavior: contain;',
      '  box-shadow: 0 18px 46px rgba(11, 16, 24, 0.28); animation: nt-slide-in 0.18s ease-out;',
      '}',
      '.nt-triagem-root dialog.nt-dialog.nt-dialog--modal .nt-dialog-box {',
      '  height: auto; max-height: calc(100dvh - 24px); border-radius: 22px; border: 1px solid var(--nt-line);',
      '}',
      '.nt-triagem-root .nt-dialog-head {',
      '  padding: 15px 18px; border-bottom: 1px solid var(--nt-line); background: var(--nt-paper);',
      '  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-shrink: 0;',
      '}',
      '.nt-triagem-root .nt-dialog-title {',
      '  font-family: var(--nt-sans); font-size: 16.5px; font-weight: 700; letter-spacing: -0.02em; color: var(--nt-ink);',
      '}',
      '.nt-triagem-root .nt-dialog-body {',
      '  padding: 15px 18px 20px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 12px;',
      '  background: var(--nt-fog); min-height: 0;',
      '}',
      '@media (max-width: 640px) {',
      '  .nt-triagem-root dialog.nt-dialog.nt-dialog--modal, .nt-triagem-root dialog.nt-dialog.nt-dialog--sheet {',
      '    margin: 0; width: 100vw; max-width: 100vw; height: 100dvh; max-height: 100dvh;',
      '  }',
      '  .nt-triagem-root dialog.nt-dialog.nt-dialog--modal .nt-dialog-box {',
      '    height: 100%; max-height: 100dvh; border-radius: 0; border: none;',
      '  }',
      '}',

      /* Notice / Alert strips */
      '.nt-triagem-root .nt-strip {',
      '  padding: 9px 20px;',
      '  font-size: 12.5px;',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '  border-bottom: 1px solid var(--nt-line);',
      '  background: var(--nt-paper);',
      '  color: var(--nt-ink);',
      '  animation: nt-slide-in 0.16s ease-out;',
      '}',
      '.nt-triagem-root .nt-strip-alert { background: var(--nt-err-bg); border-bottom-color: var(--nt-err-bd); color: var(--nt-err-fg); font-weight: 600; }',
      '.nt-triagem-root .nt-strip-warn { background: var(--nt-warn-bg); border-bottom-color: var(--nt-warn-bd); color: var(--nt-warn-fg); font-weight: 600; }',
      '.nt-triagem-root .nt-strip-ok { background: var(--nt-ok-bg); border-bottom-color: var(--nt-ok-bd); color: var(--nt-ok-fg); font-weight: 600; }',
      '.nt-triagem-root .nt-strip-dismiss {',
      '  background: var(--nt-paper);',
      '  color: var(--nt-ink);',
      '  border: 1px solid var(--nt-bd-strong);',
      '  border-radius: 999px;',
      '  padding: 4px 10px;',
      '  min-height: 28px;',
      '  font-size: 11.5px;',
      '  font-weight: 600;',
      '}',

      /* Mobile tabs */
      '.nt-triagem-root .nt-mobile-tabs {',
      '  display: none;',
      '  background: var(--nt-paper);',
      '  border-bottom: 1px solid var(--nt-line);',
      '  padding: 8px 12px;',
      '  gap: 6px;',
      '}',
      '.nt-triagem-root .nt-mobile-tab {',
      '  flex: 1 1 0;',
      '  background: var(--nt-soft);',
      '  color: var(--nt-ink-2);',
      '  border: 1px solid transparent;',
      '  border-radius: 999px;',
      '  padding: 8px 10px;',
      '  font-size: 12.5px;',
      '  font-weight: 600;',
      '  min-height: 44px;',
      '}',
      '.nt-triagem-root .nt-mobile-tab.is-active {',
      '  background: var(--nt-btn-bg);',
      '  color: var(--nt-btn-fg);',
      '}',

      /* Main 2-column workspace */
      '.nt-triagem-root .nt-grid {',
      '  display: grid;',
      '  grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.92fr);',
      '  gap: 14px;',
      '  padding: 16px 20px 20px;',
      '  align-items: start;',
      '}',
      '.nt-triagem-root .nt-col {',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 12px;',
      '  min-width: 0;',
      '}',
      '.nt-triagem-root .nt-col-control-mobile { display: none; }',

      /* Cards */
      '.nt-triagem-root .nt-card {',
      '  background: var(--nt-paper);',
      '  border: 1px solid var(--nt-line);',
      '  border-radius: 18px;',
      '  box-shadow: var(--nt-shadow-card);',
      '  overflow: hidden;',
      '  min-width: 0;',
      '}',
      '.nt-triagem-root .nt-card-head {',
      '  padding: 12px 15px;',
      '  border-bottom: 1px solid var(--nt-line);',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '  background: var(--nt-paper);',
      '}',
      '.nt-triagem-root .nt-card-title {',
      '  font-family: var(--nt-sans);',
      '  font-size: 14px;',
      '  font-weight: 700;',
      '  letter-spacing: -0.015em;',
      '  color: var(--nt-ink);',
      '}',
      '.nt-triagem-root .nt-card-body { padding: 13px 15px; min-width: 0; }',

      /* Badges */
      '.nt-triagem-root .nt-badge {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 5px;',
      '  padding: 2px 9px;',
      '  border-radius: 999px;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  border: 1px solid var(--nt-line);',
      '  background: var(--nt-soft);',
      '  color: var(--nt-ink-2);',
      '  white-space: nowrap;',
      '}',
      '.nt-triagem-root .nt-badge-ok { background: var(--nt-ok-bg); border-color: var(--nt-ok-bd); color: var(--nt-ok-fg); }',
      '.nt-triagem-root .nt-badge-warn { background: var(--nt-warn-bg); border-color: var(--nt-warn-bd); color: var(--nt-warn-fg); }',
      '.nt-triagem-root .nt-badge-err { background: var(--nt-err-bg); border-color: var(--nt-err-bd); color: var(--nt-err-fg); }',
      '.nt-triagem-root .nt-badge-dark { background: var(--nt-btn-bg); border-color: var(--nt-btn-bg); color: var(--nt-btn-fg); }',
      '.nt-triagem-root .nt-badge-info { background: var(--nt-info-bg); border-color: var(--nt-info-bd); color: var(--nt-info-fg); }',

      /* Buttons */
      '.nt-triagem-root .nt-btn {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  gap: 6px;',
      '  padding: 8px 14px;',
      '  min-height: 38px;',
      '  border-radius: 999px;',
      '  border: 1px solid var(--nt-btn-bg);',
      '  background: var(--nt-btn-bg);',
      '  color: var(--nt-btn-fg);',
      '  font-size: 12.5px;',
      '  font-weight: 600;',
      '  text-align: center;',
      '}',
      '.nt-triagem-root .nt-btn:hover:not(:disabled) { background: var(--nt-btn-bg-hover); border-color: var(--nt-btn-bg-hover); }',
      '.nt-triagem-root .nt-btn:disabled { opacity: 0.46; cursor: not-allowed; }',
      '.nt-triagem-root .nt-btn-sec {',
      '  background: var(--nt-paper);',
      '  color: var(--nt-ink);',
      '  border-color: var(--nt-line);',
      '}',
      '.nt-triagem-root .nt-btn-sec:hover:not(:disabled) { background: var(--nt-soft); border-color: var(--nt-bd-strong); }',
      '.nt-triagem-root .nt-btn-soft {',
      '  background: var(--nt-soft);',
      '  color: var(--nt-ink);',
      '  border-color: var(--nt-line);',
      '}',
      '.nt-triagem-root .nt-btn-soft:hover:not(:disabled) { background: var(--nt-hover); }',
      '.nt-triagem-root .nt-btn-soft.is-active { background: var(--nt-btn-bg); color: var(--nt-btn-fg); border-color: var(--nt-btn-bg); }',
      '.nt-triagem-root .nt-btn-danger {',
      '  background: #871c1c;',
      '  border-color: #871c1c;',
      '  color: #ffffff;',
      '}',
      '.nt-triagem-root .nt-btn-danger:hover:not(:disabled) { background: #6b1313; }',
      '.nt-triagem-root .nt-btn-sm { min-height: 34px; padding: 6px 12px; font-size: 12px; }',

      /* Scenarios list */
      '.nt-triagem-root .nt-scenario-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }',
      '.nt-triagem-root .nt-scenario-btn {',
      '  width: 100%;',
      '  text-align: left;',
      '  background: var(--nt-soft);',
      '  color: var(--nt-ink);',
      '  border: 1px solid var(--nt-line);',
      '  border-radius: 12px;',
      '  padding: 8px 10px;',
      '}',
      '.nt-triagem-root .nt-scenario-btn:hover { border-color: var(--nt-bd-strong); background: var(--nt-hover); }',
      '.nt-triagem-root .nt-scenario-btn.is-active { background: var(--nt-btn-bg); border-color: var(--nt-btn-bg); color: var(--nt-btn-fg); }',
      '.nt-triagem-root .nt-scenario-title { display: block; font-weight: 700; font-size: 12px; }',
      '.nt-triagem-root .nt-scenario-desc { display: block; font-size: 11px; margin-top: 2px; opacity: 0.85; }',

      /* Controls */
      '.nt-triagem-root .nt-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; min-width: 0; }',
      '.nt-triagem-root .nt-field:last-child { margin-bottom: 0; }',
      '.nt-triagem-root .nt-label { font-size: 11.5px; font-weight: 600; color: var(--nt-muted); }',
      '.nt-triagem-root .nt-input, .nt-triagem-root .nt-select, .nt-triagem-root .nt-textarea {',
      '  width: 100%; min-width: 0;',
      '  padding: 8px 11px;',
      '  border: 1px solid var(--nt-line);',
      '  border-radius: 12px;',
      '  background: var(--nt-soft);',
      '  color: var(--nt-ink);',
      '  font-size: 13.5px;',
      '}',
      '.nt-triagem-root .nt-input:focus, .nt-triagem-root .nt-select:focus, .nt-triagem-root .nt-textarea:focus {',
      '  background: var(--nt-paper); border-color: var(--nt-bd-strong);',
      '}',
      '.nt-triagem-root .nt-input::placeholder, .nt-triagem-root .nt-textarea::placeholder { color: var(--nt-muted); }',
      '.nt-triagem-root .nt-textarea { resize: vertical; min-height: 64px; }',
      '.nt-triagem-root .nt-seg-group { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; background: var(--nt-soft); padding: 3px; border-radius: 14px; }',
      '.nt-triagem-root .nt-seg-btn {',
      '  padding: 6px 8px; min-height: 34px; border: 0; background: transparent; color: var(--nt-muted);',
      '  border-radius: 11px; font-size: 11.5px; font-weight: 600;',
      '}',
      '.nt-triagem-root .nt-seg-btn:hover { color: var(--nt-ink); }',
      '.nt-triagem-root .nt-seg-btn.is-active { background: var(--nt-btn-bg); color: var(--nt-btn-fg); }',
      '.nt-triagem-root .nt-toggle-row {',
      '  display: flex; align-items: center; justify-content: space-between; gap: 10px;',
      '  padding: 8px 0; font-size: 12.5px; color: var(--nt-ink-2); border-top: 1px solid var(--nt-line);',
      '}',
      '.nt-triagem-root .nt-toggle-row label { flex: 1; cursor: pointer; }',
      '.nt-triagem-root .nt-toggle-row input[type="checkbox"] { width: 18px; height: 18px; accent-color: var(--nt-ink); flex-shrink: 0; cursor: pointer; }',

      /* Flow pipeline */
      '.nt-triagem-root .nt-flow-steps { list-style: none; display: flex; flex-direction: column; gap: 6px; }',
      '.nt-triagem-root .nt-flow-step {',
      '  display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;',
      '  padding: 7px 10px; border-radius: 12px; border: 1px solid var(--nt-line);',
      '  background: var(--nt-soft); font-size: 12px;',
      '}',
      '.nt-triagem-root .nt-flow-step.is-current { border-color: var(--nt-ink); background: var(--nt-paper); box-shadow: inset 3px 0 0 var(--nt-ink); }',
      '.nt-triagem-root .nt-flow-step.is-done { background: var(--nt-ok-bg); border-color: var(--nt-ok-bd); }',
      '.nt-triagem-root .nt-flow-name { font-weight: 700; display: block; color: var(--nt-ink); }',
      '.nt-triagem-root .nt-flow-meta { font-size: 11px; color: var(--nt-muted); display: block; }',

      /* Pastel Mongarde Avatars */
      '.nt-triagem-root .nt-avatar {',
      '  width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0;',
      '  display: grid; place-items: center; font-size: 12.5px; font-weight: 700;',
      '  background: var(--nt-av-1-bg); color: var(--nt-av-1-fg);',
      '}',
      '.nt-triagem-root .nt-avatar.av-2 { background: var(--nt-av-2-bg); color: var(--nt-av-2-fg); }',
      '.nt-triagem-root .nt-avatar.av-3 { background: var(--nt-av-3-bg); color: var(--nt-av-3-fg); }',

      /* WhatsApp simulator panel (Mongarde inbox look) */
      '.nt-triagem-root .nt-wa-shell {',
      '  display: flex; flex-direction: column; background: var(--nt-paper);',
      '  border: 1px solid var(--nt-line); border-radius: 20px; box-shadow: var(--nt-shadow-card); overflow: hidden;',
      '}',
      '.nt-triagem-root .nt-wa-top {',
      '  background: var(--nt-paper); color: var(--nt-ink); padding: 14px 16px;',
      '  border-bottom: 1px solid var(--nt-line);',
      '  display: flex; align-items: center; justify-content: space-between; gap: 10px;',
      '}',
      '.nt-triagem-root .nt-wa-head-left { display: flex; align-items: center; gap: 10px; min-width: 0; }',
      '.nt-triagem-root .nt-wa-contact { min-width: 0; }',
      '.nt-triagem-root .nt-wa-title { font-weight: 700; font-size: 14.5px; letter-spacing: -0.02em; color: var(--nt-ink); }',
      '.nt-triagem-root .nt-wa-sub { font-size: 12px; color: var(--nt-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.nt-triagem-root .nt-wa-status-bar {',
      '  background: var(--nt-soft); border-bottom: 1px solid var(--nt-line); padding: 8px 16px;',
      '  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; font-size: 11.5px;',
      '}',
      '.nt-triagem-root .nt-wa-messages {',
      '  background: var(--nt-soft); padding: 16px; min-height: 320px; max-height: 460px;',
      '  overflow-y: auto; display: flex; flex-direction: column; gap: 11px; scrollbar-width: thin;',
      '}',
      '.nt-triagem-root .nt-msg-row { display: flex; flex-direction: column; max-width: 86%; animation: nt-slide-in 0.16s ease-out; }',
      '.nt-triagem-root .nt-msg-row.is-cliente { align-self: flex-end; align-items: flex-end; }',
      '.nt-triagem-root .nt-msg-row.is-bot, .nt-triagem-root .nt-msg-row.is-equipe { align-self: flex-start; align-items: flex-start; }',
      '.nt-triagem-root .nt-msg-row.is-sistema { align-self: center; max-width: 96%; }',
      '.nt-triagem-root .nt-bubble {',
      '  padding: 11px 14px; border-radius: 18px; border: 0;',
      '  background: var(--nt-bubble-bot-bg); color: var(--nt-bubble-bot-fg);',
      '  box-shadow: 0 2px 6px rgba(16, 22, 34, 0.05);',
      '  white-space: pre-wrap; word-break: break-word; font-size: 13.5px; line-height: 1.5;',
      '}',
      '.nt-triagem-root .nt-msg-row.is-bot .nt-bubble, .nt-triagem-root .nt-msg-row.is-equipe .nt-bubble { border-bottom-left-radius: 5px; }',
      '.nt-triagem-root .nt-msg-row.is-cliente .nt-bubble {',
      '  background: var(--nt-bubble-client-bg); color: var(--nt-bubble-client-fg); border-bottom-right-radius: 5px;',
      '}',
      '.nt-triagem-root .nt-msg-row.is-equipe .nt-bubble {',
      '  background: var(--nt-bubble-team-bg); color: var(--nt-bubble-team-fg); border: 1px solid var(--nt-bubble-team-bd);',
      '}',
      '.nt-triagem-root .nt-msg-row.is-sistema .nt-bubble {',
      '  background: transparent; box-shadow: none; font-size: 11.5px; color: var(--nt-muted); text-align: center; padding: 3px 10px;',
      '}',
      '.nt-triagem-root .nt-msg-author { font-size: 11px; font-weight: 700; margin-bottom: 4px; color: var(--nt-muted); }',
      '.nt-triagem-root .nt-msg-row.is-cliente .nt-msg-author { color: var(--nt-bubble-client-meta); }',
      '.nt-triagem-root .nt-msg-time { font-family: var(--nt-mono); font-size: 10px; color: var(--nt-muted); margin-top: 4px; }',
      '.nt-triagem-root .nt-audio-pill {',
      '  display: inline-flex; align-items: center; gap: 6px; padding: 4px 9px; border-radius: 999px;',
      '  background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.28);',
      '  font-size: 12px; margin-bottom: 5px;',
      '}',
      '.nt-triagem-root .nt-msg-row.is-equipe .nt-audio-pill {',
      '  background: var(--nt-paper); border-color: var(--nt-ok-bd); color: var(--nt-ok-fg);',
      '}',
      '.nt-triagem-root .nt-quick-options { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }',
      '.nt-triagem-root .nt-quick-opt {',
      '  background: var(--nt-soft); color: var(--nt-ink); border: 1px solid var(--nt-bd-strong);',
      '  border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 600; min-height: 34px;',
      '}',
      '.nt-triagem-root .nt-quick-opt:hover { background: var(--nt-btn-bg); color: var(--nt-btn-fg); border-color: var(--nt-btn-bg); }',
      '.nt-triagem-root .nt-wa-tools {',
      '  background: var(--nt-soft); border-top: 1px solid var(--nt-line); padding: 9px 14px;',
      '  display: flex; flex-wrap: wrap; gap: 6px; animation: nt-slide-in 0.16s ease-out;',
      '}',
      '.nt-triagem-root .nt-wa-composer {',
      '  background: var(--nt-paper); border-top: 1px solid var(--nt-line); padding: 10px 14px;',
      '  display: flex; align-items: center; gap: 8px;',
      '}',
      '.nt-triagem-root .nt-wa-composer input { flex: 1 1 auto; }',

      /* Queue & Details panel */
      '.nt-triagem-root .nt-queue-list { display: flex; flex-direction: column; gap: 6px; }',
      '.nt-triagem-root .nt-queue-item {',
      '  width: 100%; text-align: left; background: transparent; color: var(--nt-ink);',
      '  border: 1px solid transparent; border-radius: 15px; padding: 10px 12px;',
      '  display: flex; align-items: flex-start; gap: 10px;',
      '}',
      '.nt-triagem-root .nt-queue-item:hover { background: var(--nt-soft); transform: translateY(-1px); }',
      '.nt-triagem-root .nt-queue-item.is-selected {',
      '  background: var(--nt-fog); border-color: var(--nt-line); box-shadow: inset 3px 0 0 var(--nt-ink);',
      '}',
      '.nt-triagem-root .nt-queue-body { flex: 1; min-width: 0; }',
      '.nt-triagem-root .nt-queue-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 3px; flex-wrap: wrap; }',
      '.nt-triagem-root .nt-mono { font-family: var(--nt-mono); font-size: 11px; font-weight: 700; color: var(--nt-ink); }',
      '.nt-triagem-root .nt-muted { font-size: 12px; color: var(--nt-muted); }',
      '.nt-triagem-root .nt-divider { border: 0; border-top: 1px solid var(--nt-line); margin: 12px 0; }',
      '.nt-triagem-root .nt-action-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }',
      '.nt-triagem-root .nt-box-note {',
      '  padding: 10px 12px; border-radius: 14px; font-size: 12.5px; border: 1px solid var(--nt-line);',
      '  background: var(--nt-soft); color: var(--nt-ink); margin-bottom: 10px; animation: nt-slide-in 0.16s ease-out;',
      '}',
      '.nt-triagem-root .nt-box-protesto {',
      '  padding: 12px; border-radius: 14px; border: 1px solid var(--nt-info-bd);',
      '  background: var(--nt-info-bg); color: var(--nt-ink); margin-top: 10px;',
      '}',
      '.nt-triagem-root .nt-box-warn {',
      '  padding: 10px 12px; border-radius: 14px; border: 1px solid var(--nt-warn-bd);',
      '  background: var(--nt-warn-bg); color: var(--nt-warn-fg); font-size: 12px; margin-bottom: 10px;',
      '}',
      '.nt-triagem-root .nt-pedido-item {',
      '  padding: 8px 11px; border: 1px solid var(--nt-line); border-radius: 12px;',
      '  background: var(--nt-soft); margin-bottom: 6px; font-size: 12px; color: var(--nt-ink);',
      '}',
      '.nt-triagem-root .nt-log-toggle {',
      '  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;',
      '  background: var(--nt-paper); color: var(--nt-ink); border: 0; padding: 12px 15px;',
      '  font-size: 13.5px; font-weight: 700; text-align: left;',
      '}',
      '.nt-triagem-root .nt-log-toggle:hover { background: var(--nt-soft); }',
      '.nt-triagem-root .nt-log-list { list-style: none; display: flex; flex-direction: column; gap: 6px; max-height: 210px; overflow-y: auto; }',
      '.nt-triagem-root .nt-log-item {',
      '  font-size: 11.5px; padding: 7px 9px; border-radius: 10px; background: var(--nt-soft);',
      '  border: 1px solid var(--nt-line); color: var(--nt-ink);',
      '}',

      /* Responsive */
      '@media (max-width: 1020px) {',
      '  .nt-triagem-root .nt-controls-grid { grid-template-columns: minmax(0, 1fr); }',
      '  .nt-triagem-root .nt-grid { grid-template-columns: minmax(0, 1fr); }',
      '}',
      '@media (max-width: 768px) {',
      '  .nt-triagem-root .nt-input, .nt-triagem-root .nt-select, .nt-triagem-root .nt-textarea, .nt-triagem-root .nt-scenario-quick { font-size: 16px; }',
      '}',
      '@media (max-width: 820px) {',
      '  .nt-triagem-root .nt-mobile-tabs { display: flex; }',
      '  .nt-triagem-root .nt-controls-drawer { display: none; }',
      '  .nt-triagem-root .nt-col-control-mobile { display: flex; }',
      '  .nt-triagem-root .nt-col.is-mobile-hidden { display: none; }',
      '  .nt-triagem-root .nt-grid { grid-template-columns: minmax(0, 1fr); padding: 12px; }',
      '  .nt-triagem-root .nt-wa-messages { min-height: 220px; max-height: 48dvh; }',
      '}',
      '@media (max-width: 640px) {',
      '  .nt-triagem-root { border-radius: 16px; }',
      '  .nt-triagem-root .nt-header { padding: 12px; gap: 10px; }',
      '  .nt-triagem-root .nt-brand-title { font-size: 17px; }',
      '  .nt-triagem-root .nt-header-actions { width: 100%; }',
      '  .nt-triagem-root .nt-scenario-quick { flex: 1 1 100%; max-width: 100%; min-height: 44px; }',
      '  .nt-triagem-root .nt-btn, .nt-triagem-root .nt-btn-sm, .nt-triagem-root .nt-seg-btn, .nt-triagem-root .nt-quick-opt, .nt-triagem-root .nt-strip-dismiss { min-height: 44px; }',
      '  .nt-triagem-root .nt-input, .nt-triagem-root .nt-select { min-height: 44px; }',
      '  .nt-triagem-root .nt-scenario-list { grid-template-columns: minmax(0, 1fr); }',
      '  .nt-triagem-root .nt-wa-composer { flex-wrap: wrap; }',
      '  .nt-triagem-root .nt-wa-composer .nt-btn { flex: 0 0 auto; }',
      '  .nt-triagem-root .nt-toggle-row { min-height: 44px; }',
      '  .nt-triagem-root .nt-toggle-row input[type="checkbox"] { width: 20px; height: 20px; }',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  .nt-triagem-root *, .nt-triagem-root *::before, .nt-triagem-root *::after { animation: none !important; transition: none !important; }',
      '}'
    ].join('\n');
  }

  function createBaseQueueSeed() {
    return [
      {
        ref: 'REF-2026-0104',
        contactName: 'Sr. Antônio C. (fictício)',
        phone: '(74) 99000-0104',
        sharedPhone: false,
        identityVerified: false,
        sector: 'Notas',
        queueKey: 'notas_inventarios',
        queueLabel: QUEUES.notas_inventarios.label,
        specialty: 'Inventário e partilha',
        status: 'na_fila',
        waitMinutes: 14,
        createdAt: '10:01',
        outOfHours: false,
        assigneeId: null,
        assigneeName: null,
        botPaused: false,
        isLiveChat: false,
        pedidos: [
          {
            id: 'PED-0104-1',
            titulo: 'Inventário extrajudicial — conferência inicial',
            queueKey: 'notas_inventarios',
            etapa: 'Aguardando assunção',
            proximaAcao: 'Escrevente assumir e orientar lista documental'
          }
        ],
        transferPending: null,
        protestoConsultas: [],
        closedSummary: null
      },
      {
        ref: 'REF-2026-0107',
        contactName: 'Comercial Vale Exemplo (fictício)',
        phone: '(74) 99000-0107',
        sharedPhone: true,
        identityVerified: true,
        sector: 'Protesto',
        queueKey: 'protesto',
        queueLabel: QUEUES.protesto.label,
        specialty: 'Consulta manual de título',
        status: 'na_fila',
        waitMinutes: 9,
        createdAt: '10:06',
        outOfHours: false,
        assigneeId: null,
        assigneeName: null,
        botPaused: false,
        isLiveChat: false,
        pedidos: [
          {
            id: 'PED-0107-1',
            titulo: 'Verificação de intimação / cancelamento',
            queueKey: 'protesto',
            etapa: 'Aguardando consulta manual',
            proximaAcao: 'Consultar livro/sistema interno manualmente e registrar retorno'
          }
        ],
        transferPending: null,
        protestoConsultas: [
          {
            referencia: 'PROT-EX-8841',
            resultado: 'Título localizado — em prazo legal (tríduo)',
            responsavel: 'Renata Oliveira',
            dataHora: 'Hoje, 10:08',
            proximaAcao: 'Confirmar vínculo do representante antes de informar detalhes'
          }
        ],
        closedSummary: null
      }
    ];
  }

  function createStateForScenario(scenarioId) {
    var base = {
      activeScenarioId: scenarioId || 'novo',
      mobileTab: 'chat',
      refCounter: 112,
      msgCounter: 1,
      clockHour: 10,
      clockMin: 15,
      schedule: {
        mode: 'aberto',
        openHoursLabel: 'Seg a Sex, 08:00 às 14:00',
        nextWindowLabel: 'próximo dia útil às 08:00',
        holidayName: 'Feriado Municipal de Casa Nova (fictício)'
      },
      supervisionFlags: {
        filaSemAtendente: false
      },
      supervisionAlert: null,
      activeOperatorId: 'clara',
      contact: {
        name: 'Marina Alves (fictício)',
        phone: '(74) 99000-0142',
        sharedPhone: false,
        identityVerified: false
      },
      bot: {
        step: 'inicial',
        paused: false,
        privacyShown: false,
        lastProviderMsgId: null,
        seenProviderMsgIds: []
      },
      messages: [],
      queueItems: createBaseQueueSeed(),
      activeConversationRef: null,
      selectedQueueRef: 'REF-2026-0104',
      eventsLog: [],
      composerText: '',
      agentReplyText: '',
      inlineFeedback: null,
      closeFormOpen: false,
      closeResultado: '',
      closeProximaAcao: '',
      transferFormOpen: false,
      transferQueueKey: 'notas_escrituras',
      transferOperatorId: 'diego',
      transferResumo: '',
      transferNewOrderTitle: '',
      controlsOpen: false,
      simToolsOpen: false,
      logOpen: false,
      protestoForm: {
        referencia: '',
        resultado: PROTESTO_RESULTS[0],
        proximaAcao: ''
      }
    };

    function addLog(tag, text) {
      base.eventsLog.unshift({
        time: formatClock(base.clockHour, base.clockMin),
        tag: tag,
        text: text
      });
    }

    function pushMsg(sender, authorLabel, text, opts) {
      var o = opts || {};
      var id = 'm-' + base.msgCounter++;
      var providerId = o.providerMsgId || ('wamid.demo.' + base.msgCounter);
      if (sender === 'cliente') {
        base.bot.lastProviderMsgId = providerId;
        base.bot.seenProviderMsgIds.push(providerId);
      }
      base.messages.push({
        id: id,
        providerMsgId: providerId,
        sender: sender,
        authorLabel: authorLabel,
        kind: o.kind || 'texto',
        text: text,
        time: formatClock(base.clockHour, base.clockMin),
        options: o.options || null
      });
    }

    if (scenarioId === 'novo' || !scenarioId) {
      pushMsg(
        'sistema',
        'Simulador',
        'Conversa pronta para primeira interação. Envie uma saudação do cliente ou clique em "Iniciar conversa" abaixo.',
        {
          options: [
            { label: 'Enviar "Olá, bom dia!" como cliente', value: 'Olá, bom dia!' }
          ]
        }
      );
      addLog('Cenário', 'Novo contato carregado em horário normal (10:15).');
      return base;
    }

    if (scenarioId === 'notas_procuracao') {
      base.contact.name = 'Helena Ribeiro (fictício)';
      base.contact.phone = '(74) 99000-0188';
      base.activeOperatorId = 'clara';
      var refNotas = 'REF-2026-0112';
      base.refCounter = 113;
      base.activeConversationRef = refNotas;
      base.selectedQueueRef = refNotas;
      base.bot.step = 'pausado_humano';
      base.bot.paused = true;

      pushMsg('cliente', base.contact.name, 'Bom dia, preciso fazer uma procuração.');
      pushMsg(
        'bot',
        'Assistente Virtual · Notare',
        'Olá! Sou o assistente virtual do Tabelionato de Notas e Protesto de Casa Nova – BA.\nHorário de atendimento: ' +
          base.schedule.openHoursLabel +
          '.\nPara sua privacidade, não envie CPF ou documentos nesta etapa.\n\nVocê escolheu Notas → Procurações. Encaminhei seu atendimento para a fila Notas · Procurações.\nReferência interna de atendimento: ' +
          refNotas +
          ' (não equivale a protocolo oficial).'
      );
      pushMsg('sistema', 'Fila', 'Clara Mendes assumiu o atendimento na fila Notas · Procurações. Bot pausado.');
      pushMsg(
        'equipe',
        'Clara Mendes — Escrevente (Notas)',
        'Bom dia, Helena! Sou Clara Mendes. Posso orientar sobre os requisitos da procuração.'
      );
      pushMsg(
        'cliente',
        base.contact.name,
        'Obrigada! Aproveitando, minha família também precisa tirar dúvida sobre uma escritura de imóvel.'
      );
      pushMsg(
        'sistema',
        'Regra do plano',
        'Conversa em andamento: novas mensagens chegam ao responsável sem reiniciar o menu. Se o assunto mudar, abra pedido separado e transfira com aceite.'
      );

      base.queueItems.unshift({
        ref: refNotas,
        contactName: base.contact.name,
        phone: base.contact.phone,
        sharedPhone: false,
        identityVerified: true,
        sector: 'Notas',
        queueKey: 'notas_procuracoes',
        queueLabel: QUEUES.notas_procuracoes.label,
        specialty: 'Procurações',
        status: 'em_atendimento',
        waitMinutes: 3,
        createdAt: '10:12',
        outOfHours: false,
        assigneeId: 'clara',
        assigneeName: 'Clara Mendes',
        botPaused: true,
        isLiveChat: true,
        pedidos: [
          {
            id: 'PED-0112-1',
            titulo: 'Procuração pública — orientação inicial',
            queueKey: 'notas_procuracoes',
            etapa: 'Em atendimento',
            proximaAcao: 'Confirmar tipo de poderes e documentos necessários'
          }
        ],
        transferPending: null,
        protestoConsultas: [],
        closedSummary: null
      });
      base.transferFormOpen = true;
      base.transferQueueKey = 'notas_escrituras';
      base.transferOperatorId = 'diego';
      base.transferNewOrderTitle = 'Escritura de imóvel — orientação paralela';
      base.transferResumo = 'Cliente já em atendimento de procuração; solicita também orientação sobre escritura.';
      addLog('Cenário', 'Notas · Procuração assumida por Clara Mendes com segundo assunto na mesma conversa.');
      return base;
    }

    if (scenarioId === 'protesto_manual') {
      base.contact.name = 'Paulo Sérgio (fictício)';
      base.contact.phone = '(74) 99000-0155';
      base.activeOperatorId = 'renata';
      var refProt = 'REF-2026-0112';
      base.refCounter = 113;
      base.activeConversationRef = refProt;
      base.selectedQueueRef = refProt;
      base.bot.step = 'encaminhado';
      base.bot.paused = false;

      pushMsg('cliente', base.contact.name, 'Recebi aviso de protesto e quero saber a situação.');
      pushMsg(
        'bot',
        'Assistente Virtual · Notare',
        'Olá! Sou o assistente virtual do Tabelionato de Notas e Protesto de Casa Nova – BA.\nHorário: ' +
          base.schedule.openHoursLabel +
          '.\nNão envie CPF ou documentos nesta etapa.\n\nEncaminhei sua solicitação para a fila própria de Protesto.\nImportante: as consultas de Protesto são feitas manualmente pela nossa equipe, sem consulta automática pelo assistente.\nReferência interna de atendimento: ' +
          refProt +
          ' (não é protocolo oficial).'
      );
      pushMsg('sistema', 'Fila', 'Atendimento na fila Protesto · Fila própria. Assuma como Renata Oliveira e registre a consulta manual.');

      base.queueItems.unshift({
        ref: refProt,
        contactName: base.contact.name,
        phone: base.contact.phone,
        sharedPhone: false,
        identityVerified: false,
        sector: 'Protesto',
        queueKey: 'protesto',
        queueLabel: QUEUES.protesto.label,
        specialty: 'Protesto · Consulta manual',
        status: 'na_fila',
        waitMinutes: 5,
        createdAt: '10:10',
        outOfHours: false,
        assigneeId: null,
        assigneeName: null,
        botPaused: false,
        isLiveChat: true,
        pedidos: [
          {
            id: 'PED-0112-1',
            titulo: 'Verificação manual de intimação de protesto',
            queueKey: 'protesto',
            etapa: 'Aguardando consulta manual',
            proximaAcao: 'Assumir, conferir identidade e registrar consulta manual'
          }
        ],
        transferPending: null,
        protestoConsultas: [],
        closedSummary: null
      });
      base.protestoForm.referencia = 'PROT-2026-3920';
      base.protestoForm.proximaAcao = 'Confirmar identidade do devedor e informar prazo de pagamento';
      addLog('Cenário', 'Protesto manual carregado sem integração externa.');
      return base;
    }

    if (scenarioId === 'fora_horario') {
      base.clockHour = 19;
      base.clockMin = 40;
      base.schedule.mode = 'fora_horario';
      base.contact.name = 'Fernanda Lima (fictício)';
      base.contact.phone = '(74) 99000-0163';
      pushMsg('cliente', base.contact.name, 'Boa noite, preciso de uma certidão de escritura.');
      pushMsg(
        'bot',
        'Assistente Virtual · Notare',
        'Olá! Sou o assistente virtual do Tabelionato de Notas e Protesto de Casa Nova – BA.\n\nNo momento estamos fora do horário de atendimento (' +
          base.schedule.openHoursLabel +
          ').\nSeu pedido será registrado agora e atendido a partir do ' +
          base.schedule.nextWindowLabel +
          '. Para sua privacidade, não envie CPF ou documentos agora.\n\nEscolha o setor para registrarmos seu pedido:',
        {
          options: [
            { label: '1 · Notas', value: '1' },
            { label: '2 · Protesto', value: '2' },
            { label: '3 · Triagem', value: '3' },
            { label: '0 · Aviso de privacidade', value: '0' }
          ]
        }
      );
      base.bot.step = 'menu_principal';
      addLog('Expediente', 'Simulação ajustada para 19:40 (fora do horário).');
      return base;
    }

    if (scenarioId === 'triagem_audio') {
      base.contact.name = 'José Carlos (fictício)';
      base.contact.phone = '(74) 99000-0179';
      base.activeOperatorId = 'lucas';
      var refTri = 'REF-2026-0112';
      base.refCounter = 113;
      base.activeConversationRef = refTri;
      base.selectedQueueRef = refTri;
      base.bot.step = 'encaminhado';

      pushMsg('cliente', base.contact.name, 'Áudio de voz (0:24) — "Moço, queria resolver uns papéis de terreno e também chegou uma carta do cartório."', {
        kind: 'audio'
      });
      pushMsg(
        'bot',
        'Assistente Virtual · Notare',
        'Olá! Sou o assistente virtual do Tabelionato de Notas e Protesto de Casa Nova – BA.\nRecebemos seu áudio. Como mensagens de voz e relatos abertos exigem conferência humana, encaminhei seu contato para nossa Triagem.\nHorário: ' +
          base.schedule.openHoursLabel +
          '.\nReferência interna de atendimento: ' +
          refTri +
          ' (não equivale a protocolo oficial).'
      );
      pushMsg('sistema', 'Triagem', 'Aguardando classificação humana na fila Triagem (Lucas Ferreira vê apenas o mínimo necessário para encaminhar).');

      base.queueItems.unshift({
        ref: refTri,
        contactName: base.contact.name,
        phone: base.contact.phone,
        sharedPhone: false,
        identityVerified: false,
        sector: 'Triagem',
        queueKey: 'triagem',
        queueLabel: QUEUES.triagem.label,
        specialty: 'Áudio / Assunto a classificar',
        status: 'na_fila',
        waitMinutes: 2,
        createdAt: '10:13',
        outOfHours: false,
        assigneeId: null,
        assigneeName: null,
        botPaused: false,
        isLiveChat: true,
        pedidos: [
          {
            id: 'PED-0112-1',
            titulo: 'Classificação inicial de áudio recebido',
            queueKey: 'triagem',
            etapa: 'Triagem humana',
            proximaAcao: 'Ouvir relato e encaminhar para Notas ou Protesto'
          }
        ],
        transferPending: null,
        protestoConsultas: [],
        closedSummary: null
      });
      addLog('Triagem', 'Áudio encaminhado automaticamente para Triagem humana.');
      return base;
    }

    if (scenarioId === 'retorno') {
      base.contact.name = 'Família Souza — Telefone compartilhado (fictício)';
      base.contact.phone = '(74) 99000-0199';
      base.contact.sharedPhone = true;
      base.contact.identityVerified = false;
      var refRet = 'REF-2026-0098';
      base.activeConversationRef = refRet;
      base.selectedQueueRef = refRet;
      base.bot.step = 'encerrado';

      pushMsg('sistema', 'Histórico anterior', 'Atendimento ' + refRet + ' encerrado anteriormente por Diego Santana (Resultado: lista documental enviada; Próxima ação: aguardar retorno da parte com certidões).');
      pushMsg(
        'sistema',
        'Simulador de retorno',
        'Telefone compartilhado entre familiares. Envie uma nova mensagem do cliente para acionar o fluxo de retorno sem vazar dados restritos.',
        {
          options: [
            { label: 'Enviar "Oi, estou voltando sobre o atendimento"', value: 'Oi, estou voltando sobre o atendimento' }
          ]
        }
      );

      base.queueItems.unshift({
        ref: refRet,
        contactName: base.contact.name,
        phone: base.contact.phone,
        sharedPhone: true,
        identityVerified: false,
        sector: 'Notas',
        queueKey: 'notas_inventarios',
        queueLabel: QUEUES.notas_inventarios.label,
        specialty: 'Inventário e partilha',
        status: 'encerrado',
        waitMinutes: 0,
        createdAt: 'Ontem, 11:20',
        outOfHours: false,
        assigneeId: 'diego',
        assigneeName: 'Diego Santana',
        botPaused: false,
        isLiveChat: true,
        pedidos: [
          {
            id: 'PED-0098-1',
            titulo: 'Inventário — conferência documental',
            queueKey: 'notas_inventarios',
            etapa: 'Encerrado aguardando retorno',
            proximaAcao: 'Conferir identidade da parte no retorno e validar certidões'
          }
        ],
        transferPending: null,
        protestoConsultas: [],
        closedSummary: {
          resultado: 'Relação de documentos orientada ao contato.',
          proximaAcao: 'Aguardar retorno e validar identidade antes de informar andamento restrito.',
          closedAt: 'Ontem, 11:45',
          closedBy: 'Diego Santana'
        }
      });
      addLog('Retorno', 'Cenário de retorno após encerramento pronto (telefone compartilhado).');
      return base;
    }

    return base;
  }

  function mount(root) {
    if (!root || typeof root.appendChild !== 'function') {
      throw new Error('NotareTriagem.mount(root) exige um elemento DOM válido.');
    }

    // Limpeza segura em caso de remontagem no mesmo container
    if (root._notareTriagemCleanup && typeof root._notareTriagemCleanup === 'function') {
      root._notareTriagemCleanup();
    }

    var uid = 'nt' + (++instanceSeq);
    var state = createStateForScenario('novo');

    root.innerHTML = '';

    var styleEl = root.ownerDocument.createElement('style');
    styleEl.setAttribute('data-notare-triagem-style', MODULE_VERSION);
    styleEl.textContent = buildScopedCss();
    root.appendChild(styleEl);

    var appEl = root.ownerDocument.createElement('section');
    appEl.className = 'nt-triagem-root';
    appEl.setAttribute('data-notare-triagem', 'root');
    appEl.setAttribute('aria-label', 'Simulador visual do Bot WhatsApp e Triagem Notare');

    var mainContentEl = root.ownerDocument.createElement('div');
    mainContentEl.className = 'nt-main-content';

    var dialogEl = root.ownerDocument.createElement('dialog');
    dialogEl.className = 'nt-dialog';
    dialogEl.setAttribute('aria-modal', 'true');

    appEl.appendChild(mainContentEl);
    appEl.appendChild(dialogEl);
    root.appendChild(appEl);

    var outerDialog = root && typeof root.closest === 'function' ? root.closest('dialog') : null;
    var triggerFocusDesc = null;
    var pendingDialogFocus = false;
    var pendingRestoreTrigger = false;

    function captureFocusDesc(el) {
      if (!el || !appEl.contains(el)) return null;
      var d = {
        inDialog: dialogEl.contains(el),
        id: el.id || '',
        action: el.getAttribute ? (el.getAttribute('data-action') || '') : '',
        bind: el.getAttribute ? (el.getAttribute('data-bind') || '') : '',
        ref: el.getAttribute ? (el.getAttribute('data-ref') || '') : '',
        scenario: el.getAttribute ? (el.getAttribute('data-scenario') || '') : '',
        mode: el.getAttribute ? (el.getAttribute('data-mode') || '') : '',
        tab: el.getAttribute ? (el.getAttribute('data-tab') || '') : '',
        queue: el.getAttribute ? (el.getAttribute('data-queue') || '') : '',
        selStart: null,
        selEnd: null
      };
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        try {
          if (typeof el.selectionStart === 'number') {
            d.selStart = el.selectionStart;
            d.selEnd = el.selectionEnd;
          }
        } catch (err) {}
      }
      return d;
    }

    function escAttr(v) {
      return String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    }

    function restoreFocusDesc(desc, container) {
      if (!desc) return;
      var scope = container || appEl;
      var target = null;
      if (desc.id) target = scope.querySelector('[id="' + escAttr(desc.id) + '"]');
      if (!target && desc.bind) target = scope.querySelector('[data-bind="' + escAttr(desc.bind) + '"]');
      if (!target && desc.action) {
        var sel = '[data-action="' + escAttr(desc.action) + '"]';
        if (desc.ref) sel += '[data-ref="' + escAttr(desc.ref) + '"]';
        if (desc.scenario) sel += '[data-scenario="' + escAttr(desc.scenario) + '"]';
        if (desc.mode) sel += '[data-mode="' + escAttr(desc.mode) + '"]';
        if (desc.tab) sel += '[data-tab="' + escAttr(desc.tab) + '"]';
        if (desc.queue) sel += '[data-queue="' + escAttr(desc.queue) + '"]';
        target = scope.querySelector(sel);
      }
      if (target && typeof target.focus === 'function') {
        try { target.focus({ preventScroll: true }); } catch (err) { try { target.focus(); } catch (e2) {} }
        if (desc.selStart !== null && typeof target.setSelectionRange === 'function') {
          try { target.setSelectionRange(desc.selStart, desc.selEnd); } catch (e3) {}
        }
      }
    }

    function closeInnerDialog() {
      var had = Boolean(state.controlsOpen || state.transferFormOpen || state.closeFormOpen);
      state.controlsOpen = false;
      state.transferFormOpen = false;
      state.closeFormOpen = false;
      if (had) pendingRestoreTrigger = true;
      render();
      return had;
    }

    function advanceClock(minutes) {
      var total = state.clockHour * 60 + state.clockMin + (minutes || 1);
      state.clockHour = Math.floor(total / 60) % 24;
      state.clockMin = total % 60;
    }

    function currentTimeStr() {
      return formatClock(state.clockHour, state.clockMin);
    }

    function logEvent(tag, text) {
      state.eventsLog.unshift({
        time: currentTimeStr(),
        tag: tag,
        text: text
      });
      if (state.eventsLog.length > 40) {
        state.eventsLog.length = 40;
      }
    }

    function setFeedback(type, text) {
      state.inlineFeedback = { type: type, text: text };
    }

    function findQueueItem(ref) {
      for (var i = 0; i < state.queueItems.length; i++) {
        if (state.queueItems[i].ref === ref) return state.queueItems[i];
      }
      return null;
    }

    function getActiveTicket() {
      return state.activeConversationRef ? findQueueItem(state.activeConversationRef) : null;
    }

    function addMessage(sender, authorLabel, text, opts) {
      var o = opts || {};
      var id = 'm-' + state.msgCounter++;
      var providerId = o.providerMsgId || ('wamid.demo.' + state.msgCounter + '.' + state.clockMin);
      state.messages.push({
        id: id,
        providerMsgId: providerId,
        sender: sender,
        authorLabel: authorLabel,
        kind: o.kind || 'texto',
        text: text,
        time: currentTimeStr(),
        options: o.options || null
      });
      return providerId;
    }

    function getScheduleGreetingFragment() {
      if (state.schedule.mode === 'fora_horario') {
        return (
          'No momento estamos fora do horário de atendimento (' +
          state.schedule.openHoursLabel +
          '). Seu pedido será registrado agora e atendido a partir do ' +
          state.schedule.nextWindowLabel +
          '.'
        );
      }
      if (state.schedule.mode === 'feriado') {
        return (
          'Hoje há feriado local configurado (' +
          state.schedule.holidayName +
          '). Horário habitual: ' +
          state.schedule.openHoursLabel +
          '. Seu pedido será registrado para o ' +
          state.schedule.nextWindowLabel +
          '.'
        );
      }
      return 'Horário de atendimento: ' + state.schedule.openHoursLabel + ' (atendimento em expediente normal).';
    }

    function sendMainMenu(introPrefix) {
      state.bot.step = 'menu_principal';
      var text =
        (introPrefix ? introPrefix + '\n\n' : '') +
        'Olá! Sou o assistente virtual do Tabelionato de Notas e Protesto de Casa Nova – BA (Notare).\n' +
        getScheduleGreetingFragment() +
        '\nAviso: para sua privacidade, não envie CPF ou documentos nesta saudação.\n\n' +
        'Como podemos ajudar hoje? Escolha uma opção:';
      addMessage('bot', 'Assistente Virtual · Notare', text, {
        options: [
          { label: '1 · Notas', value: '1' },
          { label: '2 · Protesto', value: '2' },
          { label: '3 · Triagem / Equipe', value: '3' },
          { label: '0 · Aviso de privacidade', value: '0' }
        ]
      });
    }

    function sendNotasMenu() {
      state.bot.step = 'menu_notas';
      var lines = [
        'Setor de Notas — selecione a especialidade desejada:',
        '1. Escrituras em geral',
        '2. Procurações',
        '3. Inventário e partilha',
        '4. Divórcio',
        '5. Firmas e autenticações',
        '6. Certidões',
        '7. Acompanhar pedido',
        '8. Falar com a equipe',
        '9. Voltar ao menu inicial'
      ];
      var opts = [];
      for (var i = 0; i < NOTAS_OPTIONS.length; i++) {
        opts.push({
          label: NOTAS_OPTIONS[i].num + ' · ' + NOTAS_OPTIONS[i].label,
          value: NOTAS_OPTIONS[i].num
        });
      }
      opts.push({ label: '9 · Voltar', value: '9' });
      addMessage('bot', 'Assistente Virtual · Notare', lines.join('\n'), { options: opts });
      logEvent('Bot', 'Menu de especialidades de Notas exibido.');
    }

    function routeToQueue(queueKey, specialtyLabel, reasonNote, isReopenRef) {
      var q = QUEUES[queueKey] || QUEUES.triagem;
      var outOfHours = state.schedule.mode !== 'aberto';
      var ticket = null;

      if (isReopenRef) {
        ticket = findQueueItem(isReopenRef);
      }

      if (ticket) {
        ticket.status = outOfHours ? 'fora_horario' : 'na_fila';
        ticket.outOfHours = outOfHours;
        ticket.assigneeId = null;
        ticket.assigneeName = null;
        ticket.botPaused = false;
        ticket.waitMinutes = 1;
        ticket.queueKey = q.key;
        ticket.queueLabel = q.label;
        ticket.sector = q.sector;
        ticket.pedidos.push({
          id: 'PED-' + ticket.ref.slice(-4) + '-' + (ticket.pedidos.length + 1),
          titulo: 'Retorno sobre atendimento anterior (' + ticket.ref + ')',
          queueKey: q.key,
          etapa: outOfHours ? 'Registrado fora do horário' : 'Aguardando assunção',
          proximaAcao: 'Conferir identidade antes de informar andamento restrito'
        });
      } else {
        var nextNum = state.refCounter++;
        var padded = String(nextNum);
        while (padded.length < 4) padded = '0' + padded;
        var newRef = 'REF-2026-' + padded;

        // Desmarca liveChat de eventual item anterior encerrado
        for (var i = 0; i < state.queueItems.length; i++) {
          state.queueItems[i].isLiveChat = false;
        }

        ticket = {
          ref: newRef,
          contactName: state.contact.name,
          phone: state.contact.phone,
          sharedPhone: state.contact.sharedPhone,
          identityVerified: false,
          sector: q.sector,
          queueKey: q.key,
          queueLabel: q.label,
          specialty: specialtyLabel || q.shortLabel,
          status: outOfHours ? 'fora_horario' : 'na_fila',
          waitMinutes: outOfHours ? 0 : 1,
          createdAt: currentTimeStr(),
          outOfHours: outOfHours,
          assigneeId: null,
          assigneeName: null,
          botPaused: false,
          isLiveChat: true,
          pedidos: [
            {
              id: 'PED-' + padded + '-1',
              titulo: (specialtyLabel || q.shortLabel) + (reasonNote ? ' — ' + reasonNote : ''),
              queueKey: q.key,
              etapa: outOfHours ? 'Registrado fora do horário' : 'Na fila aguardando escolha manual',
              proximaAcao:
                q.key === 'protesto'
                  ? 'Assumir na fila Protesto e registrar consulta manual'
                  : 'Escrevente habilitado assumir atendimento'
            }
          ],
          transferPending: null,
          protestoConsultas: [],
          closedSummary: null
        };
        state.queueItems.unshift(ticket);
        state.activeConversationRef = newRef;
      }

      state.selectedQueueRef = ticket.ref;
      state.bot.step = 'encaminhado';
      state.bot.paused = false;

      var extraNote = '';
      if (q.key === 'protesto') {
        extraNote =
          '\nImportante: as consultas de Protesto são realizadas manualmente pela equipe, sem integração automática pelo bot.';
      }
      if (state.contact.sharedPhone || specialtyLabel === 'Acompanhamento' || isReopenRef) {
        extraNote +=
          '\nSegurança: por proteção de dados, a equipe conferirá sua identidade antes de informar andamentos restritos.';
      }
      if (outOfHours) {
        extraNote +=
          '\nFora do expediente: seu pedido foi registrado na fila e será atendido a partir do ' +
          state.schedule.nextWindowLabel +
          ' (sem promessa automática de prazo do ato).';
      }

      addMessage(
        'bot',
        'Assistente Virtual · Notare',
        'Encaminhamento confirmado para: ' +
          q.label +
          ' (' +
          (specialtyLabel || q.shortLabel) +
          ').\nReferência interna de atendimento: ' +
          ticket.ref +
          ' (identificador interno — não equivale a protocolo oficial).' +
          extraNote
      );

      if (state.supervisionFlags.filaSemAtendente) {
        state.supervisionAlert =
          'Alerta à Tabeliã Substituta (Beatriz Nogueira): fila "' +
          q.label +
          '" recebeu ' +
          ticket.ref +
          ' sem atendente habilitado disponível no momento.';
        addMessage('sistema', 'Supervisão', state.supervisionAlert);
        logEvent('Supervisão', state.supervisionAlert);
      } else {
        addMessage(
          'sistema',
          'Passagem para a fila',
          ticket.ref + ' entrou em "' + q.label + '" sem distribuição automática. Um escrevente habilitado deve assumir na fila.'
        );
      }

      logEvent('Fila', ticket.ref + ' encaminhado para ' + q.label + (outOfHours ? ' (fora de horário).' : '.'));
    }

    function handleClientMessage(rawText, options) {
      var opts = options || {};
      var kind = opts.kind || 'texto';
      var text = String(rawText || '').trim();
      if (!text && kind === 'texto') return;

      // Controle de deduplicação do provedor (Meta webhook)
      if (opts.providerMsgId && state.bot.seenProviderMsgIds.indexOf(opts.providerMsgId) !== -1) {
        logEvent(
          'Deduplicação',
          'Evento repetido (' + opts.providerMsgId + ') ignorado — nenhum duplicado gerado e menu não reiniciado.'
        );
        addMessage(
          'sistema',
          'Controle de duplicidade',
          'Provedor reenviou o ID ' + opts.providerMsgId + '. Mensagem duplicada descartada automaticamente.'
        );
        setFeedback('info', 'Duplicata do provedor (' + opts.providerMsgId + ') ignorada conforme regra de idempotência.');
        render();
        return;
      }

      advanceClock(1);
      var msgId = addMessage('cliente', state.contact.name, text, {
        kind: kind,
        providerMsgId: opts.providerMsgId
      });
      state.bot.lastProviderMsgId = msgId;
      state.bot.seenProviderMsgIds.push(msgId);
      state.composerText = '';

      var activeTicket = getActiveTicket();

      // Caso 1: Conversa já em andamento (na fila, fora do horário ou assumida)
      if (activeTicket && activeTicket.status !== 'encerrado') {
        if (activeTicket.botPaused && activeTicket.assigneeName) {
          addMessage(
            'sistema',
            'Em atendimento',
            'Mensagem entregue diretamente para ' + activeTicket.assigneeName + ' (bot pausado — menu não reiniciado).'
          );
          logEvent('Conversa', 'Nova mensagem do cliente entregue ao titular ' + activeTicket.assigneeName + ' sem reiniciar menu.');
        } else {
          addMessage(
            'sistema',
            'Atendimento em curso',
            'Mensagem anexada à referência ' + activeTicket.ref + ' na fila "' + activeTicket.queueLabel + '". O menu do bot não é reiniciado.'
          );
          logEvent('Conversa', 'Nova mensagem anexada a ' + activeTicket.ref + ' em curso (sem reiniciar menu).');
        }
        render();
        return;
      }

      // Caso 2: Retorno após encerramento
      if (state.bot.step === 'encerrado' && activeTicket && activeTicket.status === 'encerrado') {
        state.bot.step = 'aguardando_retorno';
        addMessage(
          'bot',
          'Assistente Virtual · Notare',
          'Olá! Identificamos o atendimento anterior ' +
            activeTicket.ref +
            ' (encerrado).\n' +
            getScheduleGreetingFragment() +
            '\nPor segurança, não exibimos detalhes do assunto antes da conferência de identidade pela equipe.\n\nComo deseja prosseguir?',
          {
            options: [
              { label: '1 · Retomar assunto ' + activeTicket.ref, value: '1' },
              { label: '2 · Abrir novo pedido / outro assunto', value: '2' }
            ]
          }
        );
        logEvent('Retorno', 'Cliente retornou após encerramento de ' + activeTicket.ref + '. Opções de retomada exibidas.');
        render();
        return;
      }

      if (state.bot.step === 'aguardando_retorno' && activeTicket) {
        var normRet = normalizeText(text);
        if (normRet === '1' || normRet.indexOf('retomar') !== -1 || normRet.indexOf('anterior') !== -1) {
          routeToQueue(activeTicket.queueKey, activeTicket.specialty + ' (Retorno)', 'Retomada pelo cliente', activeTicket.ref);
          render();
          return;
        }
        if (normRet === '2' || normRet.indexOf('novo') !== -1 || normRet.indexOf('outro') !== -1) {
          state.activeConversationRef = null;
          sendMainMenu('Perfeito! Vamos iniciar um novo pedido separado.');
          logEvent('Retorno', 'Cliente optou por abrir novo pedido em vez de retomar anterior.');
          render();
          return;
        }
        routeToQueue('triagem', 'Retorno não classificado', 'Texto livre no retorno');
        render();
        return;
      }

      // Caso 3: Áudio recebido com bot ativo -> Triagem humana
      if (kind === 'audio') {
        addMessage(
          'bot',
          'Assistente Virtual · Notare',
          'Recebemos sua mensagem de áudio. O assistente não analisa áudios nem documentos automaticamente; vou encaminhar para nossa equipe de Triagem.'
        );
        routeToQueue('triagem', 'Áudio recebido', 'Encaminhado para audição humana');
        render();
        return;
      }

      // Caso 4: Primeira interação
      if (state.bot.step === 'inicial') {
        sendMainMenu('');
        logEvent('Bot', 'Saudação institucional, expediente e aviso de privacidade enviados.');
        render();
        return;
      }

      var norm = normalizeText(text);

      // Caso 5: Menu principal
      if (state.bot.step === 'menu_principal') {
        if (norm === '0' || norm.indexOf('privacidade') !== -1 || norm.indexOf('lgpd') !== -1) {
          state.bot.privacyShown = true;
          addMessage(
            'bot',
            'Assistente Virtual · Notare',
            'Aviso de Privacidade (resumo):\n• Os dados informados são usados exclusivamente para o atendimento notarial/protesto.\n• Este assistente apenas orienta e encaminha; não presta decisão jurídica, não confirma identidade automaticamente e não promete prazos ou valores.\n• Evite enviar CPF ou documentos antes da solicitação do escrevente responsável.\n\nEscolha o setor para prosseguir:',
            {
              options: [
                { label: '1 · Notas', value: '1' },
                { label: '2 · Protesto', value: '2' },
                { label: '3 · Triagem / Equipe', value: '3' }
              ]
            }
          );
          logEvent('Privacidade', 'Aviso de privacidade exibido ao cliente.');
          render();
          return;
        }

        if (norm === '1' || norm.indexOf('nota') !== -1) {
          sendNotasMenu();
          render();
          return;
        }

        if (norm === '2' || norm.indexOf('protesto') !== -1 || norm.indexOf('titulo') !== -1 || norm.indexOf('intimac') !== -1) {
          routeToQueue('protesto', 'Protesto · Consulta manual', 'Opção Protesto selecionada no bot');
          render();
          return;
        }

        if (norm === '3' || norm.indexOf('triagem') !== -1 || norm.indexOf('equipe') !== -1 || norm.indexOf('atendente') !== -1) {
          routeToQueue('triagem', 'Solicitação de atendimento humano', 'Opção Triagem selecionada no bot');
          render();
          return;
        }

        // Atalho por palavra-chave de especialidades de Notas
        if (norm.indexOf('procurac') !== -1) {
          routeToQueue('notas_procuracoes', 'Procurações', 'Identificado por texto no menu inicial');
          render();
          return;
        }
        if (norm.indexOf('inventar') !== -1 || norm.indexOf('partilha') !== -1) {
          routeToQueue('notas_inventarios', 'Inventário e partilha', 'Identificado por texto no menu inicial');
          render();
          return;
        }
        if (norm.indexOf('escritur') !== -1 || norm.indexOf('divorc') !== -1 || norm.indexOf('certid') !== -1) {
          routeToQueue('notas_escrituras', 'Escrituras / Notas', 'Identificado por texto no menu inicial');
          render();
          return;
        }

        // Opção desconhecida ou texto livre -> Triagem humana
        addMessage(
          'bot',
          'Assistente Virtual · Notare',
          'Não identifiquei uma opção exata no menu. Para evitar enganos, vou encaminhar sua mensagem para nossa Triagem humana.'
        );
        routeToQueue('triagem', 'Texto livre / Opção não reconhecida', 'Mensagem: "' + text.slice(0, 60) + '"');
        render();
        return;
      }

      // Caso 6: Menu de especialidades de Notas
      if (state.bot.step === 'menu_notas') {
        if (norm === '9' || norm.indexOf('voltar') !== -1) {
          sendMainMenu('Voltando ao menu principal.');
          render();
          return;
        }

        var matched = null;
        for (var i = 0; i < NOTAS_OPTIONS.length; i++) {
          var item = NOTAS_OPTIONS[i];
          if (norm === item.num || norm.indexOf(normalizeText(item.label).split(' ')[0]) !== -1) {
            matched = item;
            break;
          }
        }

        if (matched) {
          if (matched.queueKey === 'acompanhar') {
            state.bot.step = 'acompanhar_pedido';
            addMessage(
              'bot',
              'Assistente Virtual · Notare',
              'Para acompanhar um pedido, informe a referência interna (ex.: REF-2026-0104) ou o tipo de ato.\nLembrete: não informe CPF nesta etapa; o escrevente verificará sua identidade antes de repassar andamento restrito.',
              {
                options: [
                  { label: 'Informar REF-2026-0104', value: 'REF-2026-0104' },
                  { label: 'Não tenho a referência', value: 'Não tenho a referência' }
                ]
              }
            );
            logEvent('Bot', 'Fluxo de acompanhamento de pedido iniciado (sem exposição automática).');
            render();
            return;
          }
          routeToQueue(matched.queueKey, matched.specialty, 'Menu Notas · opção ' + matched.num);
          render();
          return;
        }

        addMessage(
          'bot',
          'Assistente Virtual · Notare',
          'Encaminhei sua mensagem para a Triagem humana para direcionar corretamente dentro do setor de Notas.'
        );
        routeToQueue('triagem', 'Notas · Assunto livre', 'Mensagem: "' + text.slice(0, 60) + '"');
        render();
        return;
      }

      // Caso 7: Acompanhar pedido
      if (state.bot.step === 'acompanhar_pedido') {
        routeToQueue('triagem', 'Acompanhamento de pedido', 'Referência informada: ' + text.slice(0, 40));
        render();
        return;
      }
    }

    function assumeTicket(ref, operatorId) {
      var ticket = findQueueItem(ref);
      var op = getOperator(operatorId);
      if (!ticket) return;

      if (ticket.status === 'encerrado') {
        setFeedback('warn', 'Atendimento encerrado não pode ser assumido. Aguarde retorno do cliente.');
        render();
        return;
      }
      if (ticket.assigneeId && ticket.status === 'em_atendimento') {
        setFeedback('err', 'Bloqueado: ' + ticket.ref + ' já está sob responsabilidade de ' + ticket.assigneeName + '.');
        render();
        return;
      }
      if (!canOperatorHandleQueue(op.id, ticket.queueKey)) {
        setFeedback(
          'err',
          op.name + ' (' + op.role + ') não tem habilitação para a fila "' + ticket.queueLabel + '". Troque o perfil ou transfira.'
        );
        logEvent('Permissão', 'Assunção bloqueada: ' + op.name + ' sem permissão para ' + ticket.queueLabel + '.');
        render();
        return;
      }

      advanceClock(1);
      ticket.assigneeId = op.id;
      ticket.assigneeName = op.name;
      ticket.status = 'em_atendimento';
      ticket.outOfHours = false;
      ticket.botPaused = true;
      ticket.waitMinutes = 0;
      if (ticket.pedidos.length > 0) {
        ticket.pedidos[0].etapa = 'Em atendimento';
      }

      if (ticket.ref === state.activeConversationRef) {
        state.bot.paused = true;
        state.bot.step = 'pausado_humano';
        addMessage(
          'sistema',
          'Atendimento assumido',
          op.name + ' assumiu ' + ticket.ref + ' na fila "' + ticket.queueLabel + '". Bot pausado até encerramento ou devolução explícita.'
        );
      }

      state.supervisionAlert = null;
      setFeedback('ok', op.name + ' assumiu ' + ticket.ref + '. Bot pausado e atribuição exclusiva confirmada.');
      logEvent('Assunção', op.name + ' assumiu ' + ticket.ref + ' (bot pausado).');
      render();
    }

    function simulateConcurrentClaim(ref) {
      var ticket = findQueueItem(ref);
      if (!ticket) return;
      if (ticket.assigneeId) {
        setFeedback('warn', 'Selecione um atendimento livre na fila para testar a disputa simultânea.');
        render();
        return;
      }
      // Encontra dois operadores habilitados na fila
      var eligible = [];
      for (var i = 0; i < TEAM.length; i++) {
        if (TEAM[i].queues.indexOf(ticket.queueKey) !== -1) {
          eligible.push(TEAM[i]);
        }
      }
      var firstOp = eligible[0] || getOperator('henrique');
      var secondOp = eligible[1] || getOperator('beatriz');

      advanceClock(1);
      ticket.assigneeId = firstOp.id;
      ticket.assigneeName = firstOp.name;
      ticket.status = 'em_atendimento';
      ticket.botPaused = true;
      ticket.waitMinutes = 0;
      state.activeOperatorId = firstOp.id;

      if (ticket.ref === state.activeConversationRef) {
        state.bot.paused = true;
        state.bot.step = 'pausado_humano';
        addMessage(
          'sistema',
          'Disputa simultânea resolvida',
          firstOp.name + ' confirmou primeiro a assunção de ' + ticket.ref + '. Tentativa simultânea de ' + secondOp.name + ' foi bloqueada.'
        );
      }
      setFeedback(
        'ok',
        'Disputa simultânea: ' + firstOp.name + ' assumiu primeiro; clique simultâneo de ' + secondOp.name + ' foi rejeitado (um responsável ativo por vez).'
      );
      logEvent('Concorrência', 'Disputa em ' + ticket.ref + ': ' + firstOp.name + ' venceu; ' + secondOp.name + ' bloqueado.');
      render();
    }

    function returnToBot(ref) {
      var ticket = findQueueItem(ref);
      if (!ticket || ticket.ref !== state.activeConversationRef) return;
      advanceClock(1);
      var prev = ticket.assigneeName || 'Equipe';
      ticket.assigneeId = null;
      ticket.assigneeName = null;
      ticket.status = state.schedule.mode === 'aberto' ? 'na_fila' : 'fora_horario';
      ticket.botPaused = false;
      state.bot.paused = false;
      addMessage('sistema', 'Devolução ao bot', prev + ' devolveu explicitamente a conversa ao assistente virtual.');
      sendMainMenu('Atendimento devolvido ao assistente virtual.');
      setFeedback('info', 'Conversa devolvida explicitamente ao bot.');
      logEvent('Bot', prev + ' devolveu ' + ticket.ref + ' ao bot.');
      render();
    }

    function reclassifyFromTriage(ref, targetQueueKey) {
      var ticket = findQueueItem(ref);
      var q = QUEUES[targetQueueKey];
      if (!ticket || !q) return;
      advanceClock(1);
      ticket.queueKey = q.key;
      ticket.queueLabel = q.label;
      ticket.sector = q.sector;
      ticket.assigneeId = null;
      ticket.assigneeName = null;
      ticket.botPaused = false;
      ticket.status = state.schedule.mode === 'aberto' ? 'na_fila' : 'fora_horario';
      if (ticket.pedidos.length > 0) {
        ticket.pedidos[0].queueKey = q.key;
        ticket.pedidos[0].etapa = 'Classificado pela Triagem';
      }
      if (ticket.ref === state.activeConversationRef) {
        state.bot.paused = false;
        state.bot.step = 'encaminhado';
        addMessage('sistema', 'Triagem concluída', 'Atendimento classificado e enviado para "' + q.label + '".');
      }
      setFeedback('ok', ticket.ref + ' reclassificado para "' + q.label + '".');
      logEvent('Triagem', ticket.ref + ' encaminhado da Triagem para ' + q.label + '.');
      render();
    }

    function sendStaffReply(isAudio) {
      var ticket = getActiveTicket();
      if (!ticket || ticket.status !== 'em_atendimento') return;
      var op = getOperator(state.activeOperatorId);
      if (!ticket.assigneeId || ticket.assigneeId !== op.id) {
        setFeedback('err', 'Somente o responsável ativo (' + (ticket.assigneeName || 'nenhum') + ') pode enviar resposta ao cliente.');
        render();
        return;
      }

      if (isAudio) {
        advanceClock(1);
        addMessage(
          'equipe',
          'Identificação obrigatória (pré-áudio)',
          'Mensagem de áudio a seguir enviada por: ' + op.signature + ' (identificação de remetente — não equivale à assinatura de ato).'
        );
        addMessage('equipe', op.signature, 'Áudio da equipe (0:18) — Orientações sobre documentação.', { kind: 'audio' });
        logEvent('Envio assinado', op.name + ' enviou áudio precedido de identificação em texto.');
        setFeedback('ok', 'Áudio enviado com identificação textual obrigatória imediatamente antes.');
        render();
        return;
      }

      var text = String(state.agentReplyText || '').trim();
      if (!text) return;
      advanceClock(1);
      addMessage('equipe', op.signature, text + '\n\n— ' + op.signature);
      state.agentReplyText = '';
      logEvent('Envio assinado', op.name + ' respondeu no WhatsApp com identificação automática.');
      render();
    }

    function submitTransferWithOrder(ref) {
      var ticket = findQueueItem(ref);
      if (!ticket) return;
      var targetQ = QUEUES[state.transferQueueKey] || QUEUES.notas_escrituras;
      var targetOp = getOperator(state.transferOperatorId);
      if (!canOperatorHandleQueue(targetOp.id, targetQ.key)) {
        setFeedback('err', 'Destino inválido: ' + targetOp.name + ' não está habilitado para "' + targetQ.label + '".');
        render();
        return;
      }
      var resumo = String(state.transferResumo || '').trim();
      if (!resumo) {
        setFeedback('warn', 'Informe o resumo interno obrigatório para transferir.');
        render();
        return;
      }
      advanceClock(1);
      var newTitle = String(state.transferNewOrderTitle || '').trim();
      if (newTitle) {
        ticket.pedidos.push({
          id: 'PED-' + ticket.ref.slice(-4) + '-' + (ticket.pedidos.length + 1),
          titulo: newTitle,
          queueKey: targetQ.key,
          etapa: 'Aguardando aceite de transferência',
          proximaAcao: 'Aceite de ' + targetOp.name + ' (' + targetQ.shortLabel + ')'
        });
      }
      ticket.transferPending = {
        toQueueKey: targetQ.key,
        toQueueLabel: targetQ.label,
        toOperatorId: targetOp.id,
        toOperatorName: targetOp.name,
        note: resumo,
        fromOperatorName: ticket.assigneeName || 'Fila',
        requestedAt: currentTimeStr()
      };
      state.transferFormOpen = false;
      state.transferNewOrderTitle = '';
      state.transferResumo = '';
      if (ticket.ref === state.activeConversationRef) {
        addMessage(
          'sistema',
          'Transferência pendente',
          'Solicitada transferência para ' +
            targetOp.name +
            ' (' +
            targetQ.label +
            '). Até o aceite, ' +
            (ticket.assigneeName || 'a fila atual') +
            ' permanece como responsável.'
        );
      }
      setFeedback('info', 'Transferência solicitada para ' + targetOp.name + '. Responsável anterior mantido até o aceite.');
      logEvent('Transferência', 'Transferência de ' + ticket.ref + ' solicitada para ' + targetOp.name + ' (' + targetQ.label + ').');
      render();
    }

    function acceptTransfer(ref) {
      var ticket = findQueueItem(ref);
      if (!ticket || !ticket.transferPending) return;
      advanceClock(1);
      var tr = ticket.transferPending;
      ticket.queueKey = tr.toQueueKey;
      ticket.queueLabel = tr.toQueueLabel;
      ticket.sector = QUEUES[tr.toQueueKey].sector;
      ticket.assigneeId = tr.toOperatorId;
      ticket.assigneeName = tr.toOperatorName;
      ticket.status = 'em_atendimento';
      ticket.botPaused = true;
      ticket.transferPending = null;
      state.activeOperatorId = tr.toOperatorId;
      if (ticket.ref === state.activeConversationRef) {
        state.bot.paused = true;
        addMessage(
          'sistema',
          'Transferência aceita',
          tr.toOperatorName + ' aceitou a transferência. Permissão de resposta transferida imediatamente (envio anterior bloqueado).'
        );
      }
      state.supervisionAlert = null;
      setFeedback('ok', 'Transferência aceita por ' + tr.toOperatorName + '. Novo responsável ativo imediato.');
      logEvent('Transferência', tr.toOperatorName + ' aceitou transferência de ' + ticket.ref + '.');
      render();
    }

    function rejectTransfer(ref) {
      var ticket = findQueueItem(ref);
      if (!ticket || !ticket.transferPending) return;
      advanceClock(1);
      var tr = ticket.transferPending;
      ticket.transferPending = null;
      state.supervisionAlert =
        'Alerta à Tabeliã Substituta (Beatriz Nogueira): transferência de ' +
        ticket.ref +
        ' para ' +
        tr.toOperatorName +
        ' foi recusada/expirou. Titular anterior (' +
        (ticket.assigneeName || 'Fila') +
        ') permanece indicado.';
      if (ticket.ref === state.activeConversationRef) {
        addMessage('sistema', 'Alerta à Supervisão', state.supervisionAlert);
      }
      setFeedback('warn', 'Transferência recusada/sem aceite. Alerta enviado à supervisão e responsável anterior preservado.');
      logEvent('Supervisão', state.supervisionAlert);
      render();
    }

    function registerManualProtesto(ref) {
      var ticket = findQueueItem(ref);
      if (!ticket) return;
      var referencia = String(state.protestoForm.referencia || '').trim();
      var resultado = String(state.protestoForm.resultado || '').trim();
      var proximaAcao = String(state.protestoForm.proximaAcao || '').trim();
      if (!referencia || !proximaAcao) {
        setFeedback('warn', 'Preencha Referência e Próxima ação para registrar a consulta manual de Protesto.');
        render();
        return;
      }
      advanceClock(1);
      var op = getOperator(state.activeOperatorId);
      ticket.protestoConsultas.unshift({
        referencia: referencia,
        resultado: resultado,
        responsavel: op.name,
        dataHora: 'Hoje, ' + currentTimeStr(),
        proximaAcao: proximaAcao
      });
      state.protestoForm.referencia = '';
      state.protestoForm.proximaAcao = '';
      setFeedback('ok', 'Consulta manual de Protesto registrada por ' + op.name + ' (sem chamada externa).');
      logEvent('Protesto manual', op.name + ' registrou consulta ' + referencia + ' em ' + ticket.ref + '.');
      render();
    }

    function closeTicket(ref) {
      var ticket = findQueueItem(ref);
      if (!ticket) return;
      var resultado = String(state.closeResultado || '').trim();
      var proximaAcao = String(state.closeProximaAcao || '').trim();
      if (!resultado || !proximaAcao) {
        setFeedback('warn', 'Para encerrar, informe obrigatoriamente Resultado e Próxima ação.');
        render();
        return;
      }
      advanceClock(1);
      var op = getOperator(state.activeOperatorId);
      ticket.status = 'encerrado';
      ticket.botPaused = false;
      ticket.transferPending = null;
      ticket.closedSummary = {
        resultado: resultado,
        proximaAcao: proximaAcao,
        closedAt: 'Hoje, ' + currentTimeStr(),
        closedBy: op.name
      };
      for (var i = 0; i < ticket.pedidos.length; i++) {
        ticket.pedidos[i].etapa = 'Encerrado';
        ticket.pedidos[i].proximaAcao = proximaAcao;
      }
      state.closeFormOpen = false;
      state.closeResultado = '';
      state.closeProximaAcao = '';

      if (ticket.ref === state.activeConversationRef) {
        state.bot.paused = false;
        state.bot.step = 'encerrado';
        addMessage(
          'sistema',
          'Atendimento encerrado',
          ticket.ref +
            ' encerrado por ' +
            op.name +
            '. Envie uma nova mensagem do cliente para testar o fluxo de retorno (retomar ou abrir novo assunto).',
          {
            options: [{ label: 'Simular retorno do cliente', value: 'Olá, estou retornando sobre meu atendimento' }]
          }
        );
      }
      setFeedback('ok', ticket.ref + ' encerrado com resultado e próxima ação. Próxima mensagem do cliente acionará o retorno.');
      logEvent('Encerramento', ticket.ref + ' encerrado por ' + op.name + '.');
      render();
    }

    function getFlowStages() {
      var activeTicket = getActiveTicket();
      var step = state.bot.step;
      var isOut = state.schedule.mode !== 'aberto';

      function stageStatus(idx) {
        if (idx === 0) return state.messages.length > 0 ? 'done' : 'current';
        if (idx === 1) {
          if (step === 'inicial') return 'pending';
          if (step === 'menu_principal' || step === 'aguardando_retorno') return 'current';
          return 'done';
        }
        if (idx === 2) {
          if (step === 'menu_notas' || step === 'acompanhar_pedido') return 'current';
          if (step === 'encaminhado' || step === 'pausado_humano' || step === 'encerrado') return 'done';
          return 'pending';
        }
        if (idx === 3) {
          if (activeTicket && (activeTicket.status === 'na_fila' || activeTicket.status === 'fora_horario')) return 'current';
          if (activeTicket && (activeTicket.status === 'em_atendimento' || activeTicket.status === 'encerrado')) return 'done';
          return 'pending';
        }
        if (idx === 4) {
          if (activeTicket && activeTicket.status === 'em_atendimento') return 'current';
          if (activeTicket && activeTicket.status === 'encerrado') return 'done';
          return 'pending';
        }
        return 'pending';
      }

      return [
        {
          name: '1. Entrada WhatsApp',
          meta: 'Deduplicação · ' + (isOut ? 'Fora do expediente' : 'Expediente aberto'),
          state: stageStatus(0)
        },
        {
          name: '2. Saudação & Privacidade',
          meta: 'Sem CPF na saudação · Horário configurado',
          state: stageStatus(1)
        },
        {
          name: '3. Roteamento do Bot',
          meta: 'Notas + especialidades · Protesto · Triagem · Retorno',
          state: stageStatus(2)
        },
        {
          name: '4. Passagem para a Fila',
          meta: activeTicket ? activeTicket.queueLabel + ' (' + activeTicket.ref + ')' : 'Aguardando encaminhamento',
          state: stageStatus(3)
        },
        {
          name: '5. Atendimento Humano',
          meta:
            activeTicket && activeTicket.assigneeName
              ? 'Titular: ' + activeTicket.assigneeName + ' (bot pausado)'
              : 'Escolha manual, sem distribuição automática',
          state: stageStatus(4)
        }
      ];
    }

    function statusBadgeHtml(status) {
      if (status === 'na_fila') return '<span class="nt-badge nt-badge-warn">Na fila</span>';
      if (status === 'fora_horario') return '<span class="nt-badge nt-badge-dark">Fora de horário</span>';
      if (status === 'em_atendimento') return '<span class="nt-badge nt-badge-ok">Em atendimento</span>';
      if (status === 'encerrado') return '<span class="nt-badge">Encerrado</span>';
      return '<span class="nt-badge">' + escapeHtml(status) + '</span>';
    }

    function renderControlsCards() {
      var stages = getFlowStages();

      var scenariosHtml = '';
      for (var i = 0; i < SCENARIOS.length; i++) {
        var sc = SCENARIOS[i];
        var active = sc.id === state.activeScenarioId ? ' is-active' : '';
        scenariosHtml +=
          '<button type="button" class="nt-scenario-btn' +
          active +
          '" data-action="load-scenario" data-scenario="' +
          sc.id +
          '" aria-pressed="' +
          (sc.id === state.activeScenarioId ? 'true' : 'false') +
          '">' +
          '<span class="nt-scenario-title">' +
          escapeHtml(sc.title) +
          '</span>' +
          '<span class="nt-scenario-desc">' +
          escapeHtml(sc.desc) +
          '</span>' +
          '</button>';
      }

      var flowHtml = '';
      for (var j = 0; j < stages.length; j++) {
        var st = stages[j];
        var cls = st.state === 'current' ? ' is-current' : st.state === 'done' ? ' is-done' : '';
        var badge =
          st.state === 'current'
            ? '<span class="nt-badge nt-badge-dark">Atual</span>'
            : st.state === 'done'
            ? '<span class="nt-badge nt-badge-ok">Concluído</span>'
            : '<span class="nt-badge">Pendente</span>';
        flowHtml +=
          '<li class="nt-flow-step' +
          cls +
          '"><div><span class="nt-flow-name">' +
          escapeHtml(st.name) +
          '</span><span class="nt-flow-meta">' +
          escapeHtml(st.meta) +
          '</span></div>' +
          badge +
          '</li>';
      }

      return (
        '  <div class="nt-card">' +
        '    <div class="nt-card-head">' +
        '      <h3 class="nt-card-title">Cenários Fictícios</h3>' +
        '      <span class="nt-badge">Demonstração</span>' +
        '    </div>' +
        '    <div class="nt-card-body">' +
        '      <div class="nt-scenario-list">' +
        scenariosHtml +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="nt-card">' +
        '    <div class="nt-card-head">' +
        '      <h3 class="nt-card-title">Expediente e Regras</h3>' +
        '      <span class="nt-mono">' +
        escapeHtml(currentTimeStr()) +
        '</span>' +
        '    </div>' +
        '    <div class="nt-card-body">' +
        '      <div class="nt-field">' +
        '        <span class="nt-label">Status do horário configurado</span>' +
        '        <div class="nt-seg-group" role="group" aria-label="Modo de expediente">' +
        '          <button type="button" class="nt-seg-btn' +
        (state.schedule.mode === 'aberto' ? ' is-active' : '') +
        '" data-action="set-schedule" data-mode="aberto" aria-pressed="' + (state.schedule.mode === 'aberto' ? 'true' : 'false') + '">Expediente</button>' +
        '          <button type="button" class="nt-seg-btn' +
        (state.schedule.mode === 'fora_horario' ? ' is-active' : '') +
        '" data-action="set-schedule" data-mode="fora_horario" aria-pressed="' + (state.schedule.mode === 'fora_horario' ? 'true' : 'false') + '">Fora horário</button>' +
        '          <button type="button" class="nt-seg-btn' +
        (state.schedule.mode === 'feriado' ? ' is-active' : '') +
        '" data-action="set-schedule" data-mode="feriado" aria-pressed="' + (state.schedule.mode === 'feriado' ? 'true' : 'false') + '">Feriado</button>' +
        '        </div>' +
        '      </div>' +
        '      <div class="nt-toggle-row">' +
        '        <label for="' + uid + '-chk-shared">Telefone compartilhado (família/rep.)</label>' +
        '        <input id="' + uid + '-chk-shared" type="checkbox" data-action="toggle-shared"' +
        (state.contact.sharedPhone ? ' checked' : '') +
        '>' +
        '      </div>' +
        '      <div class="nt-toggle-row">' +
        '        <label for="' + uid + '-chk-noagent">Simular fila sem atendente (alerta substituta)</label>' +
        '        <input id="' + uid + '-chk-noagent" type="checkbox" data-action="toggle-noagent"' +
        (state.supervisionFlags.filaSemAtendente ? ' checked' : '') +
        '>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="nt-card">' +
        '    <div class="nt-card-head">' +
        '      <h3 class="nt-card-title">Mapa do Fluxo</h3>' +
        '      <span class="nt-badge nt-badge-info">Tempo real</span>' +
        '    </div>' +
        '    <div class="nt-card-body">' +
        '      <ol class="nt-flow-steps">' +
        flowHtml +
        '      </ol>' +
        '    </div>' +
        '  </div>'
      );
    }

    function renderLeftColumn() {
      var hiddenClass = state.mobileTab !== 'controle' ? ' is-mobile-hidden' : '';
      return '<div class="nt-col nt-col-control-mobile' + hiddenClass + '">' + renderControlsCards() + '</div>';
    }

    function renderChatColumn() {
      var hiddenClass = state.mobileTab !== 'chat' ? ' is-mobile-hidden' : '';
      var activeTicket = getActiveTicket();

      var botBadge = state.bot.paused
        ? '<span class="nt-badge nt-badge-ok">Bot pausado · Atendimento humano</span>'
        : state.bot.step === 'encerrado'
        ? '<span class="nt-badge">Encerrado · Pronto para retorno</span>'
        : state.schedule.mode !== 'aberto'
        ? '<span class="nt-badge nt-badge-dark">Bot ativo · Fora do expediente</span>'
        : '<span class="nt-badge nt-badge-info">Bot ativo · Regras institucionais</span>';

      var messagesHtml = '';
      for (var i = 0; i < state.messages.length; i++) {
        var m = state.messages[i];
        var isLast = i === state.messages.length - 1;
        var audioTag =
          m.kind === 'audio'
            ? '<div class="nt-audio-pill"><span>[Áudio]</span><span>Mensagem de voz simulada</span></div>\n'
            : '';
        var quickHtml = '';
        if (m.options && m.options.length > 0 && isLast && !state.bot.paused) {
          quickHtml += '<div class="nt-quick-options">';
          for (var k = 0; k < m.options.length; k++) {
            var opt = m.options[k];
            quickHtml +=
              '<button type="button" class="nt-quick-opt" data-action="quick-reply" data-value="' +
              escapeHtml(opt.value) +
              '">' +
              escapeHtml(opt.label) +
              '</button>';
          }
          quickHtml += '</div>';
        }

        messagesHtml +=
          '<div class="nt-msg-row is-' +
          escapeHtml(m.sender) +
          '">' +
          '  <div class="nt-bubble">' +
          (m.sender !== 'sistema'
            ? '<div class="nt-msg-author">' + escapeHtml(m.authorLabel) + '</div>'
            : '') +
          audioTag +
          escapeHtml(m.text) +
          quickHtml +
          '  </div>' +
          '  <div class="nt-msg-time">' +
          escapeHtml(m.time) +
          (m.sender === 'cliente' ? ' · ' + escapeHtml(m.providerMsgId) : '') +
          '</div>' +
          '</div>';
      }

      var staffReplySection = '';
      if (activeTicket && activeTicket.status === 'em_atendimento') {
        var op = getOperator(state.activeOperatorId);
        var isOwner = activeTicket.assigneeId === op.id;
        staffReplySection =
          '<div class="nt-card">' +
          '  <div class="nt-card-head">' +
          '    <h3 class="nt-card-title">Responder pelo CRM (WhatsApp Assinado)</h3>' +
          (isOwner
            ? '<span class="nt-badge nt-badge-ok">Titular ativo</span>'
            : '<span class="nt-badge nt-badge-err">Envio bloqueado</span>') +
          '  </div>' +
          '  <div class="nt-card-body">' +
          (isOwner
            ? '<div class="nt-box-note"><strong>Remetente visível ao cliente:</strong> ' +
              escapeHtml(op.signature) +
              '<br><span class="nt-muted">A identificação do servidor indica quem respondeu e não equivale à assinatura de um ato.</span></div>' +
              '<form class="nt-wa-composer" data-action="staff-reply-form" style="padding:0;border:0;background:transparent;">' +
              '  <input type="text" class="nt-input" data-bind="agentReplyText" value="' +
              escapeHtml(state.agentReplyText) +
              '" placeholder="Digite a resposta da equipe..." aria-label="Resposta assinada da equipe">' +
              '  <button type="submit" class="nt-btn">Enviar assinado</button>' +
              '</form>' +
              '<div class="nt-action-row">' +
              '  <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="send-staff-audio">Simular áudio da equipe</button>' +
              '  <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="return-to-bot">Devolver ao bot</button>' +
              '</div>'
            : '<div class="nt-box-warn">O atendimento está sob responsabilidade de <strong>' +
              escapeHtml(activeTicket.assigneeName) +
              '</strong>. O perfil selecionado (<strong>' +
              escapeHtml(op.name) +
              '</strong>) não pode enviar mensagens ao cliente nesta conversa.</div>') +
          '  </div>' +
          '</div>';
      }

      return (
        '<div class="nt-col nt-col-chat' +
        hiddenClass +
        '">' +
        '  <div class="nt-wa-shell">' +
        '    <div class="nt-wa-top">' +
        '      <div class="nt-wa-head-left">' +
        '        <span class="nt-avatar" aria-hidden="true">' + escapeHtml(getInitials(state.contact.name)) + '</span>' +
        '        <div class="nt-wa-contact">' +
        '          <div class="nt-wa-title">' + escapeHtml(state.contact.name) + '</div>' +
        '          <div class="nt-wa-sub">WhatsApp Institucional · ' + escapeHtml(state.contact.phone) + '</div>' +
        '        </div>' +
        '      </div>' +
        '      <span class="nt-badge nt-mono">' +
        escapeHtml(state.activeConversationRef || 'Sem ref.') +
        '</span>' +
        '    </div>' +
        '    <div class="nt-wa-status-bar">' +
        '      <div>' +
        botBadge +
        '</div>' +
        '      <div class="nt-muted">' +
        (state.contact.sharedPhone ? 'Alerta: telefone compartilhado' : 'Horário simulado: ' + escapeHtml(currentTimeStr())) +
        '</div>' +
        '    </div>' +
        '    <div class="nt-wa-messages" data-role="wa-scroll" role="log" aria-live="polite" aria-label="Mensagens do simulador WhatsApp">' +
        messagesHtml +
        '    </div>' +
        (state.simToolsOpen
          ? '    <div id="' + uid + '-sim-tools" class="nt-wa-tools" role="region" aria-label="Atalhos de simulação do cliente">' +
            '      <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="send-client-audio">Enviar áudio (Triagem)</button>' +
            '      <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="send-free-text">Enviar texto livre</button>' +
            '      <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="simulate-duplicate"' +
            (state.bot.lastProviderMsgId ? '' : ' disabled') +
            '>Simular duplicata do provedor</button>' +
            '    </div>'
          : '') +
        '    <form class="nt-wa-composer" data-action="client-form">' +
        '      <button type="button" class="nt-btn nt-btn-soft nt-btn-sm' + (state.simToolsOpen ? ' is-active' : '') + '" data-action="toggle-sim-tools" aria-expanded="' + (state.simToolsOpen ? 'true' : 'false') + '" aria-controls="' + uid + '-sim-tools" title="Atalhos de simulação do cliente">Atalhos</button>' +
        '      <input type="text" class="nt-input" data-bind="composerText" value="' +
        escapeHtml(state.composerText) +
        '" placeholder="Escreva como cliente (ex.: 1, 2, procuração)…" aria-label="Mensagem simulada do cliente">' +
        '      <button type="submit" class="nt-btn">Enviar</button>' +
        '    </form>' +
        '  </div>' +
        staffReplySection +
        '</div>'
      );
    }

    function renderQueueColumn() {
      var hiddenClass = state.mobileTab !== 'fila' ? ' is-mobile-hidden' : '';
      var currentOp = getOperator(state.activeOperatorId);
      var selected = findQueueItem(state.selectedQueueRef) || state.queueItems[0] || null;

      var opOptionsHtml = '';
      for (var i = 0; i < TEAM.length; i++) {
        var t = TEAM[i];
        opOptionsHtml +=
          '<option value="' +
          t.id +
          '"' +
          (t.id === state.activeOperatorId ? ' selected' : '') +
          '>' +
          escapeHtml(t.name + ' (' + t.role + ')') +
          '</option>';
      }

      var queueListHtml = '';
      for (var qIdx = 0; qIdx < state.queueItems.length; qIdx++) {
        var item = state.queueItems[qIdx];
        var isSel = selected && selected.ref === item.ref;
        var allowed = canOperatorHandleQueue(currentOp.id, item.queueKey);
        var avCls = ' av-' + ((qIdx % 3) + 1);
        queueListHtml +=
          '<button type="button" class="nt-queue-item' +
          (isSel ? ' is-selected' : '') +
          '" data-action="select-queue" data-ref="' +
          escapeHtml(item.ref) +
          '" aria-pressed="' + (isSel ? 'true' : 'false') + '">' +
          '  <span class="nt-avatar' + avCls + '" aria-hidden="true">' + escapeHtml(getInitials(item.contactName)) + '</span>' +
          '  <div class="nt-queue-body">' +
          '    <div class="nt-queue-top">' +
          '      <span class="nt-mono">' +
          escapeHtml(item.ref) +
          (item.isLiveChat ? ' · Ativa' : '') +
          '</span>' +
          statusBadgeHtml(item.status) +
          '    </div>' +
          '    <div><strong>' +
          escapeHtml(item.contactName) +
          '</strong></div>' +
          '    <div class="nt-muted">' +
          escapeHtml(item.queueLabel) +
          ' · ' +
          escapeHtml(item.specialty) +
          '</div>' +
          '    <div class="nt-muted" style="margin-top:3px;">' +
          (item.assigneeName
            ? 'Responsável: ' + escapeHtml(item.assigneeName)
            : 'Espera: ' + item.waitMinutes + ' min · ' + (allowed ? 'Habilitado' : 'Fora da especialidade')) +
          '    </div>' +
          '  </div>' +
          '</button>';
      }

      var detailHtml = '';
      if (selected) {
        var canHandle = canOperatorHandleQueue(currentOp.id, selected.queueKey);

        var pedidosHtml = '';
        for (var p = 0; p < selected.pedidos.length; p++) {
          var ped = selected.pedidos[p];
          pedidosHtml +=
            '<div class="nt-pedido-item">' +
            '  <div><span class="nt-mono">' +
            escapeHtml(ped.id) +
            '</span> · <strong>' +
            escapeHtml(ped.titulo) +
            '</strong></div>' +
            '  <div class="nt-muted">Etapa: ' +
            escapeHtml(ped.etapa) +
            ' | Próxima ação: ' +
            escapeHtml(ped.proximaAcao) +
            '</div>' +
            '</div>';
        }

        // Bloco de transferência pendente
        var transferPendingHtml = '';
        if (selected.transferPending) {
          var tr = selected.transferPending;
          transferPendingHtml =
            '<div class="nt-box-warn">' +
            '  <strong>Transferência pendente de aceite</strong><br>' +
            '  Destino: ' +
            escapeHtml(tr.toOperatorName) +
            ' (' +
            escapeHtml(tr.toQueueLabel) +
            ')<br>' +
            '  Resumo interno: ' +
            escapeHtml(tr.note) +
            '<br>' +
            '  <em>Titular atual mantido até o aceite: ' +
            escapeHtml(selected.assigneeName || 'Fila') +
            '</em>' +
            '  <div class="nt-action-row">' +
            '    <button type="button" class="nt-btn nt-btn-sm" data-action="accept-transfer" data-ref="' +
            escapeHtml(selected.ref) +
            '">Aceitar como ' +
            escapeHtml(tr.toOperatorName) +
            '</button>' +
            '    <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="reject-transfer" data-ref="' +
            escapeHtml(selected.ref) +
            '">Recusar / Alertar supervisão</button>' +
            '  </div>' +
            '</div>';
        }

        // Formulário de classificação quando estiver em Triagem
        var triageRouteHtml = '';
        if (selected.queueKey === 'triagem' && selected.status !== 'encerrado') {
          triageRouteHtml =
            '<div class="nt-box-note">' +
            '  <strong>Classificação da Triagem humana</strong><br>' +
            '  <span class="nt-muted">A triagem vê o mínimo necessário e direciona para a fila habilitada:</span>' +
            '  <div class="nt-action-row">' +
            '    <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="reclassify" data-ref="' +
            escapeHtml(selected.ref) +
            '" data-queue="notas_procuracoes">→ Procurações</button>' +
            '    <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="reclassify" data-ref="' +
            escapeHtml(selected.ref) +
            '" data-queue="notas_inventarios">→ Inventários</button>' +
            '    <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="reclassify" data-ref="' +
            escapeHtml(selected.ref) +
            '" data-queue="notas_escrituras">→ Escrituras</button>' +
            '    <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="reclassify" data-ref="' +
            escapeHtml(selected.ref) +
            '" data-queue="protesto">→ Protesto</button>' +
            '  </div>' +
            '</div>';
        }

        // Bloco de Protesto manual
        var protestoHtml = '';
        if (selected.queueKey === 'protesto' || selected.protestoConsultas.length > 0) {
          var protHistory = '';
          if (selected.protestoConsultas.length === 0) {
            protHistory = '<div class="nt-muted">Nenhuma consulta manual registrada ainda.</div>';
          } else {
            for (var pc = 0; pc < selected.protestoConsultas.length; pc++) {
              var c = selected.protestoConsultas[pc];
              protHistory +=
                '<div class="nt-pedido-item" style="background:var(--nt-paper);">' +
                '  <div><span class="nt-mono">' +
                escapeHtml(c.referencia) +
                '</span> · <strong>' +
                escapeHtml(c.resultado) +
                '</strong></div>' +
                '  <div class="nt-muted">Responsável: ' +
                escapeHtml(c.responsavel) +
                ' · ' +
                escapeHtml(c.dataHora) +
                '</div>' +
                '  <div class="nt-muted">Próxima ação: ' +
                escapeHtml(c.proximaAcao) +
                '</div>' +
                '</div>';
            }
          }

          var protOptions = '';
          for (var pr = 0; pr < PROTESTO_RESULTS.length; pr++) {
            var val = PROTESTO_RESULTS[pr];
            protOptions +=
              '<option value="' +
              escapeHtml(val) +
              '"' +
              (state.protestoForm.resultado === val ? ' selected' : '') +
              '>' +
              escapeHtml(val) +
              '</option>';
          }

          protestoHtml =
            '<div class="nt-box-protesto">' +
            '  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">' +
            '    <strong>Protesto · Registro Manual de Consulta</strong>' +
            '    <span class="nt-badge nt-badge-info">Sem integração externa</span>' +
            '  </div>' +
            '  <div class="nt-muted" style="margin-bottom:8px;">Consultas feitas exclusivamente de forma manual pela equipe, registrando referência, resultado, responsável, data e próxima ação.</div>' +
            '  <div class="nt-field">' +
            '    <label class="nt-label" for="' + uid + '-prot-ref">Referência do título / protocolo manual</label>' +
            '    <input id="' + uid + '-prot-ref" type="text" class="nt-input" data-bind="protestoRef" value="' +
            escapeHtml(state.protestoForm.referencia) +
            '" placeholder="Ex.: PROT-2026-3920">' +
            '  </div>' +
            '  <div class="nt-field">' +
            '    <label class="nt-label" for="' + uid + '-prot-res">Resultado da consulta manual</label>' +
            '    <select id="' + uid + '-prot-res" class="nt-select" data-bind="protestoRes">' +
            protOptions +
            '    </select>' +
            '  </div>' +
            '  <div class="nt-field">' +
            '    <label class="nt-label" for="' + uid + '-prot-next">Próxima ação</label>' +
            '    <input id="' + uid + '-prot-next" type="text" class="nt-input" data-bind="protestoNext" value="' +
            escapeHtml(state.protestoForm.proximaAcao) +
            '" placeholder="Ex.: Orientar prazo de tríduo após validar identidade">' +
            '  </div>' +
            '  <button type="button" class="nt-btn nt-btn-sm" data-action="save-protesto" data-ref="' +
            escapeHtml(selected.ref) +
            '">Registrar consulta manual</button>' +
            '  <hr class="nt-divider">' +
            protHistory +
            '</div>';
        }

        // Formulários de transferência e encerramento são exibidos no <dialog class="nt-dialog"> nativo
        var closedBoxHtml = '';
        if (selected.closedSummary) {
          closedBoxHtml =
            '<div class="nt-box-note">' +
            '  <strong>Encerrado por ' +
            escapeHtml(selected.closedSummary.closedBy) +
            '</strong> (' +
            escapeHtml(selected.closedSummary.closedAt) +
            ')<br>' +
            '  Resultado: ' +
            escapeHtml(selected.closedSummary.resultado) +
            '<br>' +
            '  Próxima ação: ' +
            escapeHtml(selected.closedSummary.proximaAcao) +
            '</div>';
        }

        detailHtml =
          '<div class="nt-card">' +
          '  <div class="nt-card-head">' +
          '    <h3 class="nt-card-title">Ficha · ' +
          escapeHtml(selected.ref) +
          '</h3>' +
          statusBadgeHtml(selected.status) +
          '  </div>' +
          '  <div class="nt-card-body">' +
          '    <div class="nt-muted" style="margin-bottom:6px;">Referência interna de atendimento (não equivale a protocolo oficial).</div>' +
          '    <div><strong>Contato:</strong> ' +
          escapeHtml(selected.contactName) +
          ' · ' +
          escapeHtml(selected.phone) +
          '</div>' +
          '    <div><strong>Fila:</strong> ' +
          escapeHtml(selected.queueLabel) +
          ' · <strong>Especialidade:</strong> ' +
          escapeHtml(selected.specialty) +
          '</div>' +
          '    <div><strong>Responsável:</strong> ' +
          escapeHtml(selected.assigneeName || 'Livre na fila (escolha manual)') +
          '</div>' +
          '    <div class="nt-toggle-row" style="margin-top:8px;">' +
          '      <label for="' + uid + '-chk-idv">Identidade / vínculo verificado pela equipe</label>' +
          '      <input id="' + uid + '-chk-idv" type="checkbox" data-action="toggle-identity" data-ref="' +
          escapeHtml(selected.ref) +
          '"' +
          (selected.identityVerified ? ' checked' : '') +
          '>' +
          '    </div>' +
          (selected.sharedPhone && !selected.identityVerified
            ? '<div class="nt-box-warn">Telefone compartilhado sem identidade conferida: não divulgar informações restritas apenas pelo número.</div>'
            : '') +
          transferPendingHtml +
          triageRouteHtml +
          closedBoxHtml +
          '    <div class="nt-action-row">' +
          (selected.status !== 'encerrado' && !selected.assigneeId
            ? '<button type="button" class="nt-btn nt-btn-sm" data-action="assume-ticket" data-ref="' +
              escapeHtml(selected.ref) +
              '"' +
              (canHandle ? '' : ' title="Perfil atual não habilitado nesta fila"') +
              '>Assumir como ' +
              escapeHtml(currentOp.name.split(' ')[0]) +
              '</button>' +
              '<button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="simulate-race" data-ref="' +
              escapeHtml(selected.ref) +
              '">Testar disputa</button>'
            : '') +
          (selected.status !== 'encerrado'
            ? '<button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="toggle-transfer-form" aria-expanded="' + (state.transferFormOpen ? 'true' : 'false') + '">+ Pedido / Transferir</button>' +
              '<button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="toggle-close-form" aria-expanded="' + (state.closeFormOpen ? 'true' : 'false') + '">Encerrar</button>'
            : '') +
          '    </div>' +
          '    <hr class="nt-divider">' +
          '    <div class="nt-label" style="margin-bottom:6px;">Pedidos vinculados a esta conversa (' +
          selected.pedidos.length +
          ')</div>' +
          pedidosHtml +
          protestoHtml +
          '  </div>' +
          '</div>';
      }

      var logHtml = '';
      for (var l = 0; l < Math.min(state.eventsLog.length, 10); l++) {
        var ev = state.eventsLog[l];
        logHtml +=
          '<li class="nt-log-item"><span class="nt-mono">[' +
          escapeHtml(ev.time) +
          ' · ' +
          escapeHtml(ev.tag) +
          ']</span> ' +
          escapeHtml(ev.text) +
          '</li>';
      }

      return (
        '<div class="nt-col nt-col-queue' +
        hiddenClass +
        '">' +
        '  <div class="nt-card">' +
        '    <div class="nt-card-head">' +
        '      <h3 class="nt-card-title">Fila de Atendimento</h3>' +
        '      <span class="nt-badge">' +
        state.queueItems.length +
        ' itens</span>' +
        '    </div>' +
        '    <div class="nt-card-body">' +
        '      <div class="nt-field">' +
        '        <label class="nt-label" for="' + uid + '-op-select">Perfil operando a fila (escolha manual)</label>' +
        '        <select id="' + uid + '-op-select" class="nt-select" data-bind="activeOperatorId">' +
        opOptionsHtml +
        '        </select>' +
        '      </div>' +
        '      <div class="nt-queue-list">' +
        queueListHtml +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        detailHtml +
        '  <div class="nt-card">' +
        '    <button type="button" class="nt-log-toggle" data-action="toggle-log" aria-expanded="' + (state.logOpen ? 'true' : 'false') + '" aria-controls="' + uid + '-log-body">' +
        '      <span>Registro de eventos (' + state.eventsLog.length + ')</span>' +
        '      <span class="nt-badge">' + (state.logOpen ? 'Ocultar' : 'Ver log') + '</span>' +
        '    </button>' +
        (state.logOpen
          ? '    <div id="' + uid + '-log-body" class="nt-card-body" style="border-top:1px solid var(--nt-line);">' +
            '      <ul class="nt-log-list">' +
            logHtml +
            '      </ul>' +
            '    </div>'
          : '') +
        '  </div>' +
        '</div>'
      );
    }

    function renderTransferDialogHtml(selected) {
      if (!selected || selected.status === 'encerrado') return '';
      var qOpts = '';
      var qKeys = Object.keys(QUEUES);
      for (var qk = 0; qk < qKeys.length; qk++) {
        var qObj = QUEUES[qKeys[qk]];
        qOpts +=
          '<option value="' + qObj.key + '"' + (state.transferQueueKey === qObj.key ? ' selected' : '') + '>' +
          escapeHtml(qObj.label) + '</option>';
      }
      var destOps = '';
      for (var d = 0; d < TEAM.length; d++) {
        var tm = TEAM[d];
        var okDest = canOperatorHandleQueue(tm.id, state.transferQueueKey);
        destOps +=
          '<option value="' + tm.id + '"' + (state.transferOperatorId === tm.id ? ' selected' : '') + '>' +
          escapeHtml(tm.name + (okDest ? ' · Habilitado' : ' · Não habilitado nesta fila')) + '</option>';
      }
      return (
        '<div class="nt-dialog-box">' +
        '  <div class="nt-dialog-head">' +
        '    <h3 class="nt-dialog-title">Novo pedido / Transferir (' + escapeHtml(selected.ref) + ')</h3>' +
        '    <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="close-inner-dialog" aria-label="Fechar transferência">Fechar ✕</button>' +
        '  </div>' +
        '  <div class="nt-dialog-body">' +
        '    <div class="nt-card"><div class="nt-card-body">' +
        '      <div class="nt-field">' +
        '        <label class="nt-label" for="' + uid + '-tr-order">Novo pedido na mesma conversa (opcional)</label>' +
        '        <input id="' + uid + '-tr-order" type="text" class="nt-input" data-bind="transferNewOrderTitle" value="' + escapeHtml(state.transferNewOrderTitle) + '" placeholder="Ex.: Escritura de imóvel — orientação">' +
        '      </div>' +
        '      <div class="nt-field">' +
        '        <label class="nt-label" for="' + uid + '-tr-queue">Fila de destino</label>' +
        '        <select id="' + uid + '-tr-queue" class="nt-select" data-bind="transferQueueKey">' + qOpts + '</select>' +
        '      </div>' +
        '      <div class="nt-field">' +
        '        <label class="nt-label" for="' + uid + '-tr-op">Destinatário</label>' +
        '        <select id="' + uid + '-tr-op" class="nt-select" data-bind="transferOperatorId">' + destOps + '</select>' +
        '      </div>' +
        '      <div class="nt-field">' +
        '        <label class="nt-label" for="' + uid + '-tr-note">Resumo interno obrigatório</label>' +
        '        <textarea id="' + uid + '-tr-note" class="nt-textarea" data-bind="transferResumo" placeholder="Descreva o contexto para o setor de destino...">' + escapeHtml(state.transferResumo) + '</textarea>' +
        '      </div>' +
        '      <div class="nt-action-row" style="justify-content:flex-end;">' +
        '        <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="close-inner-dialog">Cancelar</button>' +
        '        <button type="button" class="nt-btn nt-btn-sm" data-action="submit-transfer" data-ref="' + escapeHtml(selected.ref) + '">Enviar pedido de transferência</button>' +
        '      </div>' +
        '    </div></div>' +
        '  </div>' +
        '</div>'
      );
    }

    function renderCloseDialogHtml(selected) {
      if (!selected || selected.status === 'encerrado') return '';
      return (
        '<div class="nt-dialog-box">' +
        '  <div class="nt-dialog-head">' +
        '    <h3 class="nt-dialog-title">Encerrar atendimento (' + escapeHtml(selected.ref) + ')</h3>' +
        '    <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="close-inner-dialog" aria-label="Fechar encerramento">Fechar ✕</button>' +
        '  </div>' +
        '  <div class="nt-dialog-body">' +
        '    <div class="nt-card"><div class="nt-card-body">' +
        '      <div class="nt-muted" style="margin-bottom:10px;">Obrigatório registrar resultado e próxima ação antes de encerrar.</div>' +
        '      <div class="nt-field">' +
        '        <label class="nt-label" for="' + uid + '-close-res">Resultado</label>' +
        '        <input id="' + uid + '-close-res" type="text" class="nt-input" data-bind="closeResultado" value="' + escapeHtml(state.closeResultado) + '" placeholder="Ex.: Lista documental enviada ao solicitante">' +
        '      </div>' +
        '      <div class="nt-field">' +
        '        <label class="nt-label" for="' + uid + '-close-next">Próxima ação</label>' +
        '        <input id="' + uid + '-close-next" type="text" class="nt-input" data-bind="closeProximaAcao" value="' + escapeHtml(state.closeProximaAcao) + '" placeholder="Ex.: Aguardar retorno com certidões e conferir identidade">' +
        '      </div>' +
        '      <div class="nt-action-row" style="justify-content:flex-end;">' +
        '        <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="close-inner-dialog">Cancelar</button>' +
        '        <button type="button" class="nt-btn nt-btn-danger nt-btn-sm" data-action="confirm-close" data-ref="' + escapeHtml(selected.ref) + '">Confirmar encerramento</button>' +
        '      </div>' +
        '    </div></div>' +
        '  </div>' +
        '</div>'
      );
    }

    function render() {
      var activeEl = root.ownerDocument ? root.ownerDocument.activeElement : null;
      var focusDesc = captureFocusDesc(activeEl);
      var selected = findQueueItem(state.selectedQueueRef) || state.queueItems[0] || null;

      var supervisionBanner = state.supervisionAlert
        ? '<div class="nt-strip nt-strip-alert" role="alert"><span>' +
          escapeHtml(state.supervisionAlert) +
          '</span><button type="button" class="nt-strip-dismiss" data-action="dismiss-supervision">Ciente</button></div>'
        : '';

      var feedbackBanner = '';
      if (state.inlineFeedback) {
        var cls =
          state.inlineFeedback.type === 'err'
            ? 'nt-strip-alert'
            : state.inlineFeedback.type === 'warn'
            ? 'nt-strip-warn'
            : state.inlineFeedback.type === 'ok'
            ? 'nt-strip-ok'
            : '';
        feedbackBanner =
          '<div class="nt-strip ' +
          cls +
          '" role="status" aria-live="polite"><span>' +
          escapeHtml(state.inlineFeedback.text) +
          '</span><button type="button" class="nt-strip-dismiss" data-action="dismiss-feedback">Fechar</button></div>';
      }

      var scenarioSelectOpts = '';
      for (var si = 0; si < SCENARIOS.length; si++) {
        var scObj = SCENARIOS[si];
        scenarioSelectOpts +=
          '<option value="' + escapeHtml(scObj.id) + '"' + (scObj.id === state.activeScenarioId ? ' selected' : '') + '>' +
          escapeHtml(scObj.title) +
          '</option>';
      }

      mainContentEl.innerHTML =
        '<header class="nt-header">' +
        '  <div class="nt-brand">' +
        '    <span class="nt-brand-emblem" aria-hidden="true">N</span>' +
        '    <div style="min-width:0;">' +
        '      <h2 class="nt-brand-title">Simulador de Triagem</h2>' +
        '      <p class="nt-brand-sub">Bot WhatsApp, filas e Protesto manual · dados fictícios em memória</p>' +
        '    </div>' +
        '  </div>' +
        '  <div class="nt-header-actions">' +
        '    <select id="' + uid + '-quick-scenario" class="nt-scenario-quick" data-bind="activeScenarioId" aria-label="Cenário de demonstração">' +
        scenarioSelectOpts +
        '    </select>' +
        '    <button type="button" class="nt-btn nt-btn-soft nt-btn-sm' + (state.controlsOpen ? ' is-active' : '') + '" data-action="toggle-controls" aria-expanded="' + (state.controlsOpen ? 'true' : 'false') + '">Cenários e regras</button>' +
        '    <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="reset-all">Reiniciar</button>' +
        '  </div>' +
        '</header>' +
        supervisionBanner +
        feedbackBanner +
        '<div class="nt-mobile-tabs" role="tablist" aria-label="Alternar painéis no celular">' +
        '  <button type="button" role="tab" id="' + uid + '-mtab-chat" aria-selected="' + (state.mobileTab === 'chat' ? 'true' : 'false') + '" tabindex="' + (state.mobileTab === 'chat' ? '0' : '-1') + '" class="nt-mobile-tab' +
        (state.mobileTab === 'chat' ? ' is-active' : '') +
        '" data-action="mobile-tab" data-tab="chat">Conversa</button>' +
        '  <button type="button" role="tab" id="' + uid + '-mtab-fila" aria-selected="' + (state.mobileTab === 'fila' ? 'true' : 'false') + '" tabindex="' + (state.mobileTab === 'fila' ? '0' : '-1') + '" class="nt-mobile-tab' +
        (state.mobileTab === 'fila' ? ' is-active' : '') +
        '" data-action="mobile-tab" data-tab="fila">Fila (' +
        state.queueItems.length +
        ')</button>' +
        '  <button type="button" role="tab" id="' + uid + '-mtab-controle" aria-selected="' + (state.mobileTab === 'controle' ? 'true' : 'false') + '" tabindex="' + (state.mobileTab === 'controle' ? '0' : '-1') + '" class="nt-mobile-tab' +
        (state.mobileTab === 'controle' ? ' is-active' : '') +
        '" data-action="mobile-tab" data-tab="controle">Cenários</button>' +
        '</div>' +
        '<div class="nt-grid">' +
        renderChatColumn() +
        renderQueueColumn() +
        renderLeftColumn() +
        '</div>';

      // Sincroniza <dialog class="nt-dialog"> nativo para Cenários/Regras, Transferência ou Encerramento
      var hasDialog = false;
      if (state.transferFormOpen && selected && selected.status !== 'encerrado') {
        hasDialog = true;
        dialogEl.className = 'nt-dialog nt-dialog--modal';
        dialogEl.setAttribute('aria-label', 'Novo pedido ou transferência');
        dialogEl.innerHTML = renderTransferDialogHtml(selected);
      } else if (state.closeFormOpen && selected && selected.status !== 'encerrado') {
        hasDialog = true;
        dialogEl.className = 'nt-dialog nt-dialog--modal';
        dialogEl.setAttribute('aria-label', 'Encerrar atendimento');
        dialogEl.innerHTML = renderCloseDialogHtml(selected);
      } else if (state.controlsOpen) {
        hasDialog = true;
        dialogEl.className = 'nt-dialog nt-dialog--sheet';
        dialogEl.setAttribute('aria-label', 'Cenários, expediente e mapa do fluxo');
        dialogEl.innerHTML =
          '<div class="nt-dialog-box">' +
          '  <div class="nt-dialog-head">' +
          '    <h3 class="nt-dialog-title">Cenários, expediente e fluxo</h3>' +
          '    <button type="button" class="nt-btn nt-btn-sec nt-btn-sm" data-action="close-inner-dialog" aria-label="Fechar cenários e regras">Fechar ✕</button>' +
          '  </div>' +
          '  <div class="nt-dialog-body">' + renderControlsCards() + '</div>' +
          '</div>';
      }

      if (hasDialog) {
        if (!dialogEl.open) {
          if (typeof dialogEl.showModal === 'function') {
            try { dialogEl.showModal(); } catch (err) { dialogEl.setAttribute('open', ''); }
          } else {
            dialogEl.setAttribute('open', '');
          }
        }
      } else {
        if (dialogEl.open) {
          if (typeof dialogEl.close === 'function') {
            try { dialogEl.close(); } catch (err) { dialogEl.removeAttribute('open'); }
          } else {
            dialogEl.removeAttribute('open');
          }
        }
        dialogEl.innerHTML = '';
        dialogEl.className = 'nt-dialog';
      }

      // Mantém a conversa rolada para a mensagem mais recente
      var scrollBox = mainContentEl.querySelector('[data-role="wa-scroll"]');
      if (scrollBox) {
        scrollBox.scrollTop = scrollBox.scrollHeight;
      }

      if (pendingDialogFocus && hasDialog) {
        pendingDialogFocus = false;
        var closeBtn = dialogEl.querySelector('[data-action="close-inner-dialog"]');
        if (closeBtn && typeof closeBtn.focus === 'function') {
          try { closeBtn.focus({ preventScroll: true }); } catch (err) { closeBtn.focus(); }
        }
      } else if (pendingRestoreTrigger && !hasDialog) {
        pendingRestoreTrigger = false;
        restoreFocusDesc(triggerFocusDesc, mainContentEl);
        triggerFocusDesc = null;
      } else if (focusDesc) {
        restoreFocusDesc(focusDesc, focusDesc.inDialog && hasDialog ? dialogEl : mainContentEl);
      }
    }

    function onClick(ev) {
      if (ev.target === dialogEl && (state.controlsOpen || state.transferFormOpen || state.closeFormOpen)) {
        var box = dialogEl.querySelector('.nt-dialog-box');
        if (box && typeof box.getBoundingClientRect === 'function') {
          var r = box.getBoundingClientRect();
          if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) {
            closeInnerDialog();
            return;
          }
        } else {
          closeInnerDialog();
          return;
        }
      }

      var target = ev.target && ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!target || !appEl.contains(target)) return;

      var action = target.getAttribute('data-action');
      if (action === 'close-inner-dialog') {
        closeInnerDialog();
        return;
      }
      if (action === 'reset-all') {
        state = createStateForScenario('novo');
        setFeedback('ok', 'Simulação reiniciada com dados fictícios limpos em memória.');
        render();
        return;
      }
      if (action === 'load-scenario') {
        var scId = target.getAttribute('data-scenario');
        state = createStateForScenario(scId);
        render();
        return;
      }
      if (action === 'mobile-tab') {
        state.mobileTab = target.getAttribute('data-tab') || 'chat';
        render();
        return;
      }
      if (action === 'set-schedule') {
        var mode = target.getAttribute('data-mode');
        state.schedule.mode = mode;
        if (mode === 'fora_horario') {
          state.clockHour = 19;
          state.clockMin = 35;
        } else {
          state.clockHour = 10;
          state.clockMin = 15;
        }
        logEvent('Expediente', 'Modo de expediente alterado para: ' + mode + '.');
        setFeedback(
          'info',
          mode === 'aberto'
            ? 'Expediente configurado como aberto (Seg a Sex, 08:00 às 14:00).'
            : mode === 'fora_horario'
            ? 'Simulação em fora de horário (19:35): novos pedidos serão registrados para o próximo turno.'
            : 'Feriado local configurado: novos pedidos serão registrados para o próximo dia útil.'
        );
        render();
        return;
      }
      if (action === 'quick-reply') {
        handleClientMessage(target.getAttribute('data-value'), { kind: 'texto' });
        return;
      }
      if (action === 'send-client-audio') {
        handleClientMessage(
          'Áudio de voz (0:19) — "Bom dia, queria tirar uma dúvida sobre documentos de um imóvel e uma carta."',
          { kind: 'audio' }
        );
        return;
      }
      if (action === 'send-free-text') {
        handleClientMessage('Preciso resolver uma questão urgente de família no cartório, qual o valor?', {
          kind: 'texto'
        });
        return;
      }
      if (action === 'simulate-duplicate') {
        if (state.bot.lastProviderMsgId) {
          handleClientMessage('(reenvio duplicado do provedor)', {
            kind: 'texto',
            providerMsgId: state.bot.lastProviderMsgId
          });
        }
        return;
      }
      if (action === 'select-queue') {
        state.selectedQueueRef = target.getAttribute('data-ref');
        state.closeFormOpen = false;
        state.transferFormOpen = false;
        render();
        return;
      }
      if (action === 'assume-ticket') {
        assumeTicket(target.getAttribute('data-ref'), state.activeOperatorId);
        return;
      }
      if (action === 'simulate-race') {
        simulateConcurrentClaim(target.getAttribute('data-ref'));
        return;
      }
      if (action === 'reclassify') {
        reclassifyFromTriage(target.getAttribute('data-ref'), target.getAttribute('data-queue'));
        return;
      }
      if (action === 'return-to-bot') {
        returnToBot(state.activeConversationRef);
        return;
      }
      if (action === 'send-staff-reply') {
        sendStaffReply(false);
        return;
      }
      if (action === 'send-staff-audio') {
        sendStaffReply(true);
        return;
      }
      if (action === 'toggle-transfer-form') {
        if (!state.transferFormOpen) {
          triggerFocusDesc = captureFocusDesc(target);
          state.transferFormOpen = true;
          state.closeFormOpen = false;
          state.controlsOpen = false;
          pendingDialogFocus = true;
          render();
        } else {
          closeInnerDialog();
        }
        return;
      }
      if (action === 'submit-transfer') {
        submitTransferWithOrder(target.getAttribute('data-ref'));
        return;
      }
      if (action === 'accept-transfer') {
        acceptTransfer(target.getAttribute('data-ref'));
        return;
      }
      if (action === 'reject-transfer') {
        rejectTransfer(target.getAttribute('data-ref'));
        return;
      }
      if (action === 'save-protesto') {
        registerManualProtesto(target.getAttribute('data-ref'));
        return;
      }
      if (action === 'toggle-close-form') {
        if (!state.closeFormOpen) {
          triggerFocusDesc = captureFocusDesc(target);
          state.closeFormOpen = true;
          state.transferFormOpen = false;
          state.controlsOpen = false;
          pendingDialogFocus = true;
          render();
        } else {
          closeInnerDialog();
        }
        return;
      }
      if (action === 'confirm-close') {
        closeTicket(target.getAttribute('data-ref'));
        return;
      }
      if (action === 'dismiss-feedback') {
        state.inlineFeedback = null;
        render();
        return;
      }
      if (action === 'dismiss-supervision') {
        state.supervisionAlert = null;
        render();
        return;
      }
      if (action === 'toggle-controls') {
        if (!state.controlsOpen) {
          triggerFocusDesc = captureFocusDesc(target);
          state.controlsOpen = true;
          state.transferFormOpen = false;
          state.closeFormOpen = false;
          pendingDialogFocus = true;
          render();
        } else {
          closeInnerDialog();
        }
        return;
      }
      if (action === 'toggle-sim-tools') {
        state.simToolsOpen = !state.simToolsOpen;
        render();
        return;
      }
      if (action === 'toggle-log') {
        state.logOpen = !state.logOpen;
        render();
        return;
      }
    }

    function onInputOrChange(ev) {
      var el = ev.target;
      if (!el || !appEl.contains(el)) return;

      var bind = el.getAttribute('data-bind');
      if (bind) {
        if (bind === 'activeScenarioId') {
          var keepControls = state.controlsOpen;
          var keepTab = state.mobileTab;
          state = createStateForScenario(el.value);
          state.controlsOpen = keepControls;
          state.mobileTab = keepTab;
          render();
          return;
        }
        if (bind === 'composerText') {
          state.composerText = el.value;
          return;
        }
        if (bind === 'agentReplyText') {
          state.agentReplyText = el.value;
          return;
        }
        if (bind === 'activeOperatorId') {
          state.activeOperatorId = el.value;
          render();
          return;
        }
        if (bind === 'protestoRef') {
          state.protestoForm.referencia = el.value;
          return;
        }
        if (bind === 'protestoRes') {
          state.protestoForm.resultado = el.value;
          return;
        }
        if (bind === 'protestoNext') {
          state.protestoForm.proximaAcao = el.value;
          return;
        }
        if (bind === 'transferQueueKey') {
          state.transferQueueKey = el.value;
          render();
          return;
        }
        if (bind === 'transferOperatorId') {
          state.transferOperatorId = el.value;
          return;
        }
        if (bind === 'transferResumo') {
          state.transferResumo = el.value;
          return;
        }
        if (bind === 'transferNewOrderTitle') {
          state.transferNewOrderTitle = el.value;
          return;
        }
        if (bind === 'closeResultado') {
          state.closeResultado = el.value;
          return;
        }
        if (bind === 'closeProximaAcao') {
          state.closeProximaAcao = el.value;
          return;
        }
      }

      var action = el.getAttribute('data-action');
      if (action === 'toggle-shared') {
        state.contact.sharedPhone = !!el.checked;
        var activeT = getActiveTicket();
        if (activeT) activeT.sharedPhone = state.contact.sharedPhone;
        logEvent('Privacidade', 'Telefone compartilhado: ' + (state.contact.sharedPhone ? 'ativado' : 'desativado') + '.');
        render();
        return;
      }
      if (action === 'toggle-noagent') {
        state.supervisionFlags.filaSemAtendente = !!el.checked;
        logEvent(
          'Supervisão',
          'Simulação de falta de atendente na fila: ' + (state.supervisionFlags.filaSemAtendente ? 'ativada' : 'desativada') + '.'
        );
        render();
        return;
      }
      if (action === 'toggle-identity') {
        var tk = findQueueItem(el.getAttribute('data-ref'));
        if (tk) {
          tk.identityVerified = !!el.checked;
          if (tk.ref === state.activeConversationRef) {
            state.contact.identityVerified = tk.identityVerified;
          }
          logEvent(
            'Segurança',
            'Identidade de ' + tk.ref + ' marcada como ' + (tk.identityVerified ? 'verificada' : 'não verificada') + '.'
          );
          render();
        }
        return;
      }
    }

    function onSubmit(ev) {
      var form = ev.target;
      if (!form || !appEl.contains(form)) return;
      var action = form.getAttribute('data-action');
      if (action === 'client-form') {
        ev.preventDefault();
        handleClientMessage(state.composerText, { kind: 'texto' });
        return;
      }
      if (action === 'staff-reply-form') {
        ev.preventDefault();
        sendStaffReply(false);
      }
    }

    function onDialogCancel(ev) {
      if (state.controlsOpen || state.transferFormOpen || state.closeFormOpen) {
        ev.preventDefault();
        if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
        closeInnerDialog();
      }
    }

    function onOuterDialogCancel(ev) {
      if (closeInnerDialog()) {
        ev.preventDefault();
      }
    }

    function onKeyDown(ev) {
      var target = ev.target;
      if (target && target.getAttribute && target.getAttribute('role') === 'tab' && target.getAttribute('data-action') === 'mobile-tab') {
        var order = ['chat', 'fila', 'controle'];
        var idx = order.indexOf(target.getAttribute('data-tab'));
        if (idx !== -1) {
          var nextIdx = -1;
          if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % order.length;
          else if (ev.key === 'ArrowLeft') nextIdx = (idx - 1 + order.length) % order.length;
          else if (ev.key === 'Home') nextIdx = 0;
          else if (ev.key === 'End') nextIdx = order.length - 1;
          if (nextIdx !== -1) {
            ev.preventDefault();
            state.mobileTab = order[nextIdx];
            render();
            var tabEl = mainContentEl.querySelector('[data-action="mobile-tab"][data-tab="' + order[nextIdx] + '"]');
            if (tabEl && typeof tabEl.focus === 'function') tabEl.focus({ preventScroll: true });
            return;
          }
        }
      }
      if (ev.key === 'Escape' && (state.controlsOpen || state.transferFormOpen || state.closeFormOpen)) {
        ev.preventDefault();
        if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
        closeInnerDialog();
      }
    }

    appEl.addEventListener('click', onClick);
    appEl.addEventListener('input', onInputOrChange);
    appEl.addEventListener('change', onInputOrChange);
    appEl.addEventListener('submit', onSubmit);
    appEl.addEventListener('keydown', onKeyDown);
    dialogEl.addEventListener('cancel', onDialogCancel);
    if (outerDialog && typeof outerDialog.addEventListener === 'function') {
      outerDialog.addEventListener('cancel', onOuterDialogCancel);
    }

    function unmount() {
      if (dialogEl.open && typeof dialogEl.close === 'function') {
        try { dialogEl.close(); } catch (err) {}
      }
      appEl.removeEventListener('click', onClick);
      appEl.removeEventListener('input', onInputOrChange);
      appEl.removeEventListener('change', onInputOrChange);
      appEl.removeEventListener('submit', onSubmit);
      appEl.removeEventListener('keydown', onKeyDown);
      dialogEl.removeEventListener('cancel', onDialogCancel);
      if (outerDialog && typeof outerDialog.removeEventListener === 'function') {
        outerDialog.removeEventListener('cancel', onOuterDialogCancel);
      }
      root.innerHTML = '';
      delete root._notareTriagemCleanup;
    }

    root._notareTriagemCleanup = unmount;
    render();

    return {
      unmount: unmount,
      reset: function () {
        state = createStateForScenario('novo');
        render();
      },
      loadScenario: function (scenarioId) {
        state = createStateForScenario(scenarioId);
        render();
      }
    };
  }

  global.NotareTriagem = {
    version: MODULE_VERSION,
    mount: mount
  };
})(typeof window !== 'undefined' ? window : this);
