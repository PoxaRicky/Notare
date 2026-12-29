/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Constantes e ícones
   Filas, etapas, status de DAJE, avisos de treinamento e ícones SVG.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  const FALLBACK_KEY = 'notare_casanova_demo_state_v1';

  const TRAINING_NOTICE = Object.freeze({
    badge: 'TREINAMENTO · DADOS FICTÍCIOS',
    shortLabel: 'Ambiente de treinamento com dados fictícios',
    description: 'Uso exclusivo para treinamento e validação do piloto · Sem envio real ao WhatsApp ou integrações externas',
    compactCaption: 'Treinamento · dados fictícios · offline',
    loginBadge: 'TREINAMENTO · DADOS FICTÍCIOS',
    loginHeading: 'Entrar no ambiente de treinamento',
    loginSubtitle: 'Escolha uma das seis contas fictícias para treinar o atendimento ou autentique com o código 2FA simulado.',
    loginFootnote: 'Ambiente de treinamento com dados exclusivamente fictícios. Nenhum dado sai do navegador.'
  });

  const QUEUES = {
    triagem: { id: 'triagem', sector: 'Triagem', label: 'Triagem', short: 'Triagem' },
    notas_procuracoes: { id: 'notas_procuracoes', sector: 'Notas', label: 'Notas · Procurações', short: 'Procurações' },
    notas_inventarios: { id: 'notas_inventarios', sector: 'Notas', label: 'Notas · Inventários', short: 'Inventários' },
    notas_escrituras: { id: 'notas_escrituras', sector: 'Notas', label: 'Notas · Escrituras', short: 'Escrituras' },
    protesto: { id: 'protesto', sector: 'Protesto', label: 'Protesto', short: 'Protesto' }
  };

  const ALL_QUEUE_IDS = Object.keys(QUEUES);

  const STAGES_BY_SECTOR = {
    Notas: [
      'Solicitação',
      'Conferência documental',
      'Pendências',
      'Elaboração da minuta',
      'Revisão',
      'Agendamento',
      'Assinatura',
      'Entrega'
    ],
    Protesto: [
      'Triagem de título',
      'Consulta manual pendente',
      'Consulta manual registrada',
      'Aguardando retorno da parte',
      'Orientação concluída'
    ],
    Triagem: [
      'Em triagem',
      'Aguardando definição de setor',
      'Encaminhado'
    ]
  };

  const DAJE_STATUSES = [
    'A conferir',
    'Pago (confirmado)',
    'Pagamento não localizado',
    'Consulta indisponível',
    'Divergência'
  ];

  const DAJE_SOURCES = [
    'TJBA — Selo Digital (consulta manual)',
    'Viz Wise — Módulo Notas (consulta manual)'
  ];

  const VIZ_WISE_DRAFT = 'Somos do Tabelionato de Notas e Protesto de Casa Nova – BA e utilizamos o módulo Notas. Estamos planejando um CRM interno. Existe API ou exportação autorizada para consultar, pelo número do DAJE ou protocolo, a situação e a data de pagamento de cada guia? O retorno vem diretamente do TJBA ou de sincronização periódica? Poderiam informar como obter documentação, acesso somente para leitura, ambiente de testes e condições de contratação?';

  const ICON = {
    search: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    send: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
    lock: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    unlock: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>',
    transfer: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 1 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 23-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    check: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    alert: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    clip: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
    mic: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>',
    bolt: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    copy: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    plus: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    shield: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    user: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    file: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    close: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    refresh: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
    external: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>'
  };


  demo.constants = {
    FALLBACK_KEY,
    TRAINING_NOTICE,
    QUEUES,
    ALL_QUEUE_IDS,
    STAGES_BY_SECTOR,
    DAJE_STATUSES,
    DAJE_SOURCES,
    VIZ_WISE_DRAFT,
    ICON
  };
})(window);
