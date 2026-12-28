/* ==========================================================================
   Notare — Protótipo Navegável do CRM Notarial e de Protesto (Casa Nova – BA)
   HTML / CSS / JS puros · Dados exclusivamente fictícios · Sem envios reais
   Integração com window.NotareStore (store.js) + fallback automático
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. STORAGE ADAPTER (window.NotareStore + localStorage / memory fallback)
     ------------------------------------------------------------------------ */
  const FALLBACK_KEY = 'notare_casanova_demo_state_v1';
  let memoryFallbackState = null;

  const StoreAdapter = {
    sourceLabel: 'memória local',
    hasExternalStore() {
      return Boolean(
        window.NotareStore &&
        typeof window.NotareStore.load === 'function' &&
        typeof window.NotareStore.save === 'function' &&
        typeof window.NotareStore.reset === 'function'
      );
    },
    load() {
      if (this.hasExternalStore()) {
        try {
          const data = window.NotareStore.load();
          this.sourceLabel = 'NotareStore (store.js)';
          if (data && typeof data === 'object' && data.schemaVersion === 1 && Array.isArray(data.users)) {
            return data;
          }
          return null;
        } catch (err) {
          console.warn('[Notare] Erro ao ler window.NotareStore.load():', err);
        }
      }
      try {
        const raw = window.localStorage.getItem(FALLBACK_KEY);
        this.sourceLabel = 'fallback localStorage';
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.schemaVersion === 1 && Array.isArray(parsed.users)) {
            return parsed;
          }
        }
      } catch (err) {
        this.sourceLabel = 'memória da sessão';
      }
      return memoryFallbackState;
    },
    save(obj) {
      memoryFallbackState = deepClone(obj);
      if (this.hasExternalStore()) {
        try {
          window.NotareStore.save(obj);
          this.sourceLabel = 'NotareStore (store.js)';
          return;
        } catch (err) {
          console.warn('[Notare] Erro ao salvar em window.NotareStore.save():', err);
        }
      }
      try {
        window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(obj));
        this.sourceLabel = 'fallback localStorage';
      } catch (err) {
        this.sourceLabel = 'memória da sessão';
      }
    },
    reset() {
      memoryFallbackState = null;
      if (this.hasExternalStore()) {
        try {
          window.NotareStore.reset();
        } catch (err) {
          console.warn('[Notare] Erro em window.NotareStore.reset():', err);
        }
      }
      try {
        window.localStorage.removeItem(FALLBACK_KEY);
      } catch (err) {
        // ignore
      }
    }
  };

  /* ------------------------------------------------------------------------
     2. CONSTANTS, QUEUES & SVG ICONS
     ------------------------------------------------------------------------ */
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

  /* ------------------------------------------------------------------------
     3. UTILITIES
     ------------------------------------------------------------------------ */
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function minutesAgoIso(mins) {
    return new Date(Date.now() - mins * 60000).toISOString();
  }

  function formatTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function formatWait(iso) {
    if (!iso) return 'agora';
    const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (diffMin < 1) return 'agora';
    if (diffMin < 60) return `há ${diffMin} min`;
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    return m ? `há ${h}h ${m}m` : `há ${h}h`;
  }

  function waitMinutes(iso) {
    if (!iso) return 0;
    return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  }

  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function uid(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 8) + '_' + Date.now().toString(36).slice(-4);
  }

  function dajeBadgeClass(status) {
    switch (status) {
      case 'Pago (confirmado)': return 'badge-ok';
      case 'A conferir': return 'badge-warn';
      case 'Divergência': return 'badge-err';
      case 'Pagamento não localizado': return 'badge-err';
      case 'Consulta indisponível': return 'badge-info';
      default: return '';
    }
  }

  /* ------------------------------------------------------------------------
     4. SEED DATA (Dados 100% Fictícios para Casa Nova – BA)
     ------------------------------------------------------------------------ */
  function createSeedState() {
    const users = [
      {
        id: 'henrique',
        name: 'Henrique Vasconcelos',
        email: 'henrique@notare-demo.local',
        role: 'superadmin',
        roleLabel: 'Superadministrador',
        signature: 'Henrique Vasconcelos — Administração',
        active: true,
        availability: 'online',
        specialties: ['triagem', 'notas_procuracoes', 'notas_inventarios', 'notas_escrituras', 'protesto'],
        permissions: {
          readQueues: true,
          replyWhatsapp: true,
          transfer: true,
          downloadAttachment: true,
          exportData: true,
          supervision: true,
          admin: true,
          managePermissions: true,
          allSectors: true
        }
      },
      {
        id: 'claudia',
        name: 'Cláudia Nogueira',
        email: 'claudia@notare-demo.local',
        role: 'substituta',
        roleLabel: 'Tabeliã Substituta',
        signature: 'Cláudia Nogueira — Tabeliã Substituta',
        active: true,
        availability: 'online',
        specialties: ['triagem', 'notas_procuracoes', 'notas_inventarios', 'notas_escrituras', 'protesto'],
        permissions: {
          readQueues: true,
          replyWhatsapp: true,
          transfer: true,
          downloadAttachment: true,
          exportData: true,
          supervision: true,
          admin: false,
          managePermissions: false,
          allSectors: true
        }
      },
      {
        id: 'mariana',
        name: 'Mariana Alencar',
        email: 'mariana@notare-demo.local',
        role: 'escrevente',
        roleLabel: 'Escrevente de Notas',
        signature: 'Mariana Alencar — Escrevente de Notas',
        active: true,
        availability: 'online',
        specialties: ['notas_procuracoes', 'notas_inventarios', 'notas_escrituras'],
        permissions: {
          readQueues: true,
          replyWhatsapp: true,
          transfer: true,
          downloadAttachment: true,
          exportData: false,
          supervision: false,
          admin: false,
          managePermissions: false,
          allSectors: false
        }
      },
      {
        id: 'rafael',
        name: 'Rafael Peixoto',
        email: 'rafael@notare-demo.local',
        role: 'escrevente',
        roleLabel: 'Escrevente de Notas',
        signature: 'Rafael Peixoto — Escrevente de Notas',
        active: true,
        availability: 'online',
        specialties: ['notas_procuracoes', 'notas_inventarios'],
        permissions: {
          readQueues: true,
          replyWhatsapp: true,
          transfer: true,
          downloadAttachment: true,
          exportData: false,
          supervision: false,
          admin: false,
          managePermissions: false,
          allSectors: false
        }
      },
      {
        id: 'beatriz',
        name: 'Beatriz Sampaio',
        email: 'beatriz@notare-demo.local',
        role: 'escrevente',
        roleLabel: 'Escrevente de Protesto',
        signature: 'Beatriz Sampaio — Setor de Protesto',
        active: true,
        availability: 'online',
        specialties: ['protesto'],
        permissions: {
          readQueues: true,
          replyWhatsapp: true,
          transfer: true,
          downloadAttachment: true,
          exportData: false,
          supervision: false,
          admin: false,
          managePermissions: false,
          allSectors: false
        }
      },
      {
        id: 'lucas',
        name: 'Lucas Santana',
        email: 'lucas@notare-demo.local',
        role: 'triagem',
        roleLabel: 'Triagem e Recepção',
        signature: 'Lucas Santana — Triagem',
        active: true,
        availability: 'online',
        specialties: ['triagem'],
        permissions: {
          readQueues: true,
          replyWhatsapp: true,
          transfer: true,
          downloadAttachment: false,
          exportData: false,
          supervision: false,
          admin: false,
          managePermissions: false,
          allSectors: false
        }
      }
    ];

    const conversations = [
      {
        id: 'conv_1',
        ref: 'ATD-2026-0142',
        contactName: 'Maria Helena Costa',
        phone: '+55 (74) 99000-0101',
        sharedPhone: true,
        sharedPhoneNote: 'Telefone compartilhado pela família (Maria Helena e filho João Pedro). Confirmar identidade antes de dados restritos.',
        persons: [
          { id: 'p_1', name: 'Maria Helena Costa', relation: 'Outorgante / Compradora', docHint: 'RG final **42 (fictício)', verified: true, verifiedBy: 'Henrique Vasconcelos', verifiedAt: minutesAgoIso(35) },
          { id: 'p_2', name: 'João Pedro Costa', relation: 'Filho / Representante informal', docHint: 'Vínculo a confirmar', verified: false, verifiedBy: null, verifiedAt: null }
        ],
        tags: ['Dois pedidos', 'Telefone compartilhado', 'DAJE parcial'],
        queueId: 'notas_procuracoes',
        status: 'in_progress', // queue | in_progress | waiting_client | closed
        ownerId: 'henrique',
        botPaused: true,
        unreadCount: 0,
        waitingSince: minutesAgoIso(18),
        lastActivityAt: minutesAgoIso(6),
        pendingTransfer: null,
        dedupIds: ['wh_1001', 'wh_1002', 'wh_1003'],
        messages: [
          {
            id: 'm_101',
            kind: 'whatsapp_in',
            text: 'Bom dia! Quero fazer uma procuração pública para minha mãe e também saber o andamento da escritura do imóvel.',
            time: minutesAgoIso(48),
            providerMsgId: 'wh_1001'
          },
          {
            id: 'm_102',
            kind: 'bot',
            signature: 'Assistente Virtual Notare (Bot)',
            text: 'Olá! Sou o assistente virtual do Tabelionato de Notas e Protesto de Casa Nova – BA.\nHorário de atendimento: segunda a sexta, das 08h às 14h.\nAviso de privacidade: não envie CPF ou documentos sensíveis antes do atendimento humano.\n\nEscolha o setor:\n1) Notas\n2) Protesto\n3) Falar com a Triagem',
            time: minutesAgoIso(47),
            status: 'read'
          },
          {
            id: 'm_103',
            kind: 'whatsapp_in',
            text: '1 - Notas (Procurações)',
            time: minutesAgoIso(46),
            providerMsgId: 'wh_1002'
          },
          {
            id: 'm_104',
            kind: 'bot',
            signature: 'Assistente Virtual Notare (Bot)',
            text: 'Encaminhamos sua solicitação para a fila Notas · Procurações sob a referência interna ATD-2026-0142 (não é protocolo oficial). Em breve um escrevente assumirá o atendimento.',
            time: minutesAgoIso(46),
            status: 'read'
          },
          {
            id: 'm_105',
            kind: 'system',
            text: 'Henrique Vasconcelos assumiu o atendimento manualmente. Assistente virtual pausado.',
            time: minutesAgoIso(36)
          },
          {
            id: 'm_106',
            kind: 'whatsapp_out',
            senderId: 'henrique',
            signature: 'Henrique Vasconcelos — Administração',
            text: 'Bom dia, Dona Maria Helena! Abri dois pedidos separados para organizar o atendimento: PED-NOT-2026-081 (Procuração) e PED-NOT-2026-074 (Escritura). Como o telefone é compartilhado, confirme por gentileza sua data de nascimento antes de passarmos detalhes da escritura.',
            time: minutesAgoIso(34),
            status: 'read'
          },
          {
            id: 'm_107',
            kind: 'whatsapp_in',
            text: 'Confirmado! Segue o comprovante de pagamento que fiz no banco agora há pouco para as duas guias da procuração.',
            attachment: { name: 'comprovante-pix-ficticio.jpg', type: 'image', size: '184 KB' },
            time: minutesAgoIso(18),
            providerMsgId: 'wh_1003'
          },
          {
            id: 'm_108',
            kind: 'internal_note',
            senderId: 'henrique',
            senderName: 'Henrique Vasconcelos',
            text: 'DAJE 0004829104 pago. Conferir a guia 0004829105 no TJBA antes de liberar o ato.',
            time: minutesAgoIso(11)
          },
          {
            id: 'm_109',
            kind: 'whatsapp_out',
            senderId: 'henrique',
            signature: 'Henrique Vasconcelos — Administração',
            text: 'Recebi o comprovante, Maria. O TJBA já confirmou a primeira guia. Assim que confirmar a segunda, seguimos com a minuta.',
            time: minutesAgoIso(6),
            status: 'delivered'
          }
        ]
      },
      {
        id: 'conv_2',
        ref: 'ATD-2026-0145',
        contactName: 'Carlos Eduardo Mendes',
        phone: '+55 (74) 99000-0102',
        sharedPhone: false,
        sharedPhoneNote: '',
        persons: [
          { id: 'p_3', name: 'Carlos Eduardo Mendes', relation: 'Representante comercial (fictício)', docHint: 'CNPJ final 0001-**', verified: false, verifiedBy: null, verifiedAt: null }
        ],
        tags: ['Protesto', 'Consulta manual'],
        queueId: 'protesto',
        status: 'queue',
        ownerId: null,
        botPaused: false,
        unreadCount: 2,
        waitingSince: minutesAgoIso(29),
        lastActivityAt: minutesAgoIso(27),
        pendingTransfer: null,
        dedupIds: ['wh_2001', 'wh_2002'],
        messages: [
          {
            id: 'm_201',
            kind: 'whatsapp_in',
            text: 'Olá, recebi uma intimação de protesto de duplicata e preciso verificar a situação do título.',
            time: minutesAgoIso(29),
            providerMsgId: 'wh_2001'
          },
          {
            id: 'm_202',
            kind: 'bot',
            signature: 'Assistente Virtual Notare (Bot)',
            text: 'Encaminhamos sua mensagem para a fila de Protesto sob a referência interna ATD-2026-0145. As consultas do setor de Protesto são realizadas manualmente pela equipe durante o expediente.',
            time: minutesAgoIso(29),
            status: 'read'
          },
          {
            id: 'm_203',
            kind: 'whatsapp_in',
            text: 'O número da duplicata na carta é DUP-2026-8831. Aguardo retorno.',
            time: minutesAgoIso(27),
            providerMsgId: 'wh_2002'
          }
        ]
      },
      {
        id: 'conv_3',
        ref: 'ATD-2026-0139',
        contactName: 'Antônia Ferreira Lima',
        phone: '+55 (74) 99000-0103',
        sharedPhone: false,
        sharedPhoneNote: '',
        persons: [
          { id: 'p_4', name: 'Antônia Ferreira Lima', relation: 'Inventariante', docHint: 'Conferido presencialmente', verified: true, verifiedBy: 'Rafael Peixoto', verifiedAt: minutesAgoIso(120) }
        ],
        tags: ['Inventário', 'Transferência pendente'],
        queueId: 'notas_inventarios',
        status: 'in_progress',
        ownerId: 'rafael',
        botPaused: true,
        unreadCount: 1,
        waitingSince: minutesAgoIso(22),
        lastActivityAt: minutesAgoIso(19),
        pendingTransfer: {
          fromUserId: 'rafael',
          toUserId: 'mariana',
          targetQueueId: 'notas_inventarios',
          summary: 'Inventário extrajudicial com 3 herdeiros maiores. Certidões de óbito e casamento recebidas; transferir para Mariana conferir partilha e minuta.',
          createdAt: minutesAgoIso(19)
        },
        dedupIds: ['wh_3001'],
        messages: [
          {
            id: 'm_301',
            kind: 'whatsapp_in',
            text: 'Dr. Rafael, enviei as certidões atualizadas dos três herdeiros conforme solicitado.',
            attachment: { name: 'certidoes-herdeiros-ficticio.pdf', type: 'pdf', size: '1,2 MB' },
            time: minutesAgoIso(52),
            providerMsgId: 'wh_3001'
          },
          {
            id: 'm_302',
            kind: 'whatsapp_out',
            senderId: 'rafael',
            signature: 'Rafael Peixoto — Escrevente de Notas',
            text: 'Obrigado, Dona Antônia! Conferi o recebimento do PDF. Vou encaminhar seu atendimento internamente para a escrevente Mariana revisar a minuta de partilha.',
            time: minutesAgoIso(21),
            status: 'read'
          },
          {
            id: 'm_303',
            kind: 'system',
            text: 'Transferência solicitada por Rafael Peixoto para Mariana Alencar (aguardando aceite). Responsável atual permanece Rafael Peixoto.',
            time: minutesAgoIso(19)
          }
        ]
      },
      {
        id: 'conv_4',
        ref: 'ATD-2026-0136',
        contactName: 'Roberto Alves Teixeira',
        phone: '+55 (74) 99000-0104',
        sharedPhone: false,
        sharedPhoneNote: '',
        persons: [
          { id: 'p_5', name: 'Roberto Alves Teixeira', relation: 'Doador', docHint: 'A conferir', verified: false, verifiedBy: null, verifiedAt: null }
        ],
        tags: ['Escritura', 'Espera longa'],
        queueId: 'notas_escrituras',
        status: 'queue',
        ownerId: null,
        botPaused: false,
        unreadCount: 1,
        waitingSince: minutesAgoIso(74),
        lastActivityAt: minutesAgoIso(74),
        pendingTransfer: null,
        dedupIds: ['wh_4001'],
        messages: [
          {
            id: 'm_401',
            kind: 'whatsapp_in',
            text: 'Quero saber quais documentos preciso para lavrar uma escritura de doação com reserva de usufruto.',
            time: minutesAgoIso(74),
            providerMsgId: 'wh_4001'
          },
          {
            id: 'm_402',
            kind: 'bot',
            signature: 'Assistente Virtual Notare (Bot)',
            text: 'Solicitação registrada na fila Notas · Escrituras sob a referência interna ATD-2026-0136. Assim que um escrevente assumir, enviará a lista documental adequada.',
            time: minutesAgoIso(74),
            status: 'delivered'
          }
        ]
      },
      {
        id: 'conv_5',
        ref: 'ATD-2026-0146',
        contactName: 'Fernanda Oliveira Santos',
        phone: '+55 (74) 99000-0105',
        sharedPhone: false,
        sharedPhoneNote: '',
        persons: [
          { id: 'p_6', name: 'Fernanda Oliveira Santos', relation: 'Interessada', docHint: 'A conferir', verified: false, verifiedBy: null, verifiedAt: null }
        ],
        tags: ['Triagem', 'Áudio'],
        queueId: 'triagem',
        status: 'in_progress',
        ownerId: 'lucas',
        botPaused: true,
        unreadCount: 1,
        waitingSince: minutesAgoIso(14),
        lastActivityAt: minutesAgoIso(12),
        pendingTransfer: null,
        dedupIds: ['wh_5001'],
        messages: [
          {
            id: 'm_501',
            kind: 'whatsapp_in',
            text: '[Áudio recebido — 0:24] "Bom dia, preciso tirar uma segunda via de procuração antiga e ver se um boleto meu foi protestado."',
            isAudio: true,
            audioDuration: '0:24',
            time: minutesAgoIso(15),
            providerMsgId: 'wh_5001'
          },
          {
            id: 'm_502',
            kind: 'bot',
            signature: 'Assistente Virtual Notare (Bot)',
            text: 'Recebemos seu áudio e encaminhamos para a Triagem humana (referência ATD-2026-0146) para direcionar corretamente sua demanda.',
            time: minutesAgoIso(15),
            status: 'read'
          },
          {
            id: 'm_503',
            kind: 'system',
            text: 'Lucas Santana assumiu o atendimento na Triagem.',
            time: minutesAgoIso(13)
          },
          {
            id: 'm_504',
            kind: 'whatsapp_out',
            senderId: 'lucas',
            signature: 'Lucas Santana — Triagem',
            text: 'Bom dia, Fernanda! Como há dois assuntos (segunda via em Notas e verificação em Protesto), vamos registrar pedidos separados e direcionar para o setor responsável.',
            time: minutesAgoIso(12),
            status: 'delivered'
          }
        ]
      },
      {
        id: 'conv_6',
        ref: 'ATD-2026-0140',
        contactName: 'Sérgio Barbosa Rocha',
        phone: '+55 (74) 99000-0106',
        sharedPhone: false,
        sharedPhoneNote: '',
        persons: [
          { id: 'p_7', name: 'Sérgio Barbosa Rocha', relation: 'Devedor / Interessado', docHint: 'RG conferido', verified: true, verifiedBy: 'Beatriz Sampaio', verifiedAt: minutesAgoIso(90) }
        ],
        tags: ['Protesto', 'Falha de entrega'],
        queueId: 'protesto',
        status: 'waiting_client',
        ownerId: 'beatriz',
        botPaused: true,
        unreadCount: 0,
        waitingSince: minutesAgoIso(40),
        lastActivityAt: minutesAgoIso(32),
        pendingTransfer: null,
        dedupIds: ['wh_6001'],
        messages: [
          {
            id: 'm_601',
            kind: 'whatsapp_in',
            text: 'Beatriz, conseguiu verificar se a carta de anuência já permite o cancelamento do protesto?',
            time: minutesAgoIso(40),
            providerMsgId: 'wh_6001'
          },
          {
            id: 'm_602',
            kind: 'whatsapp_out',
            senderId: 'beatriz',
            signature: 'Beatriz Sampaio — Setor de Protesto',
            text: 'Senhor Sérgio, realizei a conferência manual no livro de protesto: o título está apto para protocolo de cancelamento mediante apresentação presencial da carta de anuência original.',
            time: minutesAgoIso(32),
            status: 'failed',
            errorReason: 'Timeout temporário na entrega (simulação de queda de internet). Conferir antes de reenviar.'
          }
        ]
      },
      {
        id: 'conv_7',
        ref: 'ATD-2026-0128',
        contactName: 'José Raimundo Souza',
        phone: '+55 (74) 99000-0107',
        sharedPhone: false,
        sharedPhoneNote: '',
        persons: [
          { id: 'p_8', name: 'José Raimundo Souza', relation: 'Outorgante', docHint: 'Conferido', verified: true, verifiedBy: 'Mariana Alencar', verifiedAt: minutesAgoIso(240) }
        ],
        tags: ['Procuração', 'Concluído'],
        queueId: 'notas_procuracoes',
        status: 'closed',
        ownerId: 'mariana',
        botPaused: false,
        unreadCount: 0,
        waitingSince: minutesAgoIso(240),
        lastActivityAt: minutesAgoIso(180),
        pendingTransfer: null,
        closeSummary: 'Procuração assinada e entregue presencialmente. Nenhuma pendência restante.',
        dedupIds: ['wh_7001'],
        messages: [
          {
            id: 'm_701',
            kind: 'whatsapp_in',
            text: 'Muito obrigado pelo atendimento, já retirei o traslado da procuração.',
            time: minutesAgoIso(185),
            providerMsgId: 'wh_7001'
          },
          {
            id: 'm_702',
            kind: 'whatsapp_out',
            senderId: 'mariana',
            signature: 'Mariana Alencar — Escrevente de Notas',
            text: 'Ficamos à disposição, Seu José Raimundo! Caso precise de outro serviço, basta enviar nova mensagem.',
            time: minutesAgoIso(182),
            status: 'read'
          },
          {
            id: 'm_703',
            kind: 'system',
            text: 'Atendimento encerrado por Mariana Alencar. Resultado: Procuração entregue; sem pendências.',
            time: minutesAgoIso(180)
          }
        ]
      }
    ];

    const orders = [
      {
        id: 'ord_1',
        ref: 'PED-NOT-2026-081',
        convId: 'conv_1',
        sector: 'Notas',
        queueId: 'notas_procuracoes',
        service: 'Procuração Pública (Bancária)',
        parties: 'Maria Helena Costa (Outorgante) · João Pedro Costa (Outorgado)',
        ownerId: 'henrique',
        stage: 'Conferência documental',
        waitingOn: 'equipe', // cliente | equipe
        nextAction: 'Conferir liquidação da 2ª guia DAJE (0004829105) no TJBA Selo Digital',
        dueDate: '2026-12-28',
        vizWiseRef: 'VW-2026-4410',
        dajes: [
          {
            id: 'dj_1',
            number: '0004829104',
            status: 'Pago (confirmado)',
            source: 'TJBA — Selo Digital (consulta manual)',
            checkedAt: minutesAgoIso(14),
            checkedBy: 'Henrique Vasconcelos',
            lastConfirmedAt: minutesAgoIso(14),
            lastConfirmedBy: 'Henrique Vasconcelos',
            manual: true,
            notes: 'Retorno explícito de pagamento confirmado na interface do Selo Digital.'
          },
          {
            id: 'dj_2',
            number: '0004829105',
            status: 'A conferir',
            source: 'Ainda não consultada',
            checkedAt: null,
            checkedBy: null,
            lastConfirmedAt: null,
            lastConfirmedBy: null,
            manual: true,
            notes: 'Comprovante enviado no WhatsApp não altera status automaticamente.'
          }
        ],
        protestoLogs: [],
        checklist: [
          { id: 'ck_1', text: 'RG e CPF de Maria Helena Costa', party: 'Outorgante', done: true },
          { id: 'ck_2', text: 'Comprovante de endereço atualizado', party: 'Outorgante', done: true },
          { id: 'ck_3', text: 'Confirmação oficial de todas as guias DAJE', party: 'Equipe Notas', done: false }
        ]
      },
      {
        id: 'ord_2',
        ref: 'PED-NOT-2026-074',
        convId: 'conv_1',
        sector: 'Notas',
        queueId: 'notas_escrituras',
        service: 'Escritura Pública de Compra e Venda',
        parties: 'Maria Helena Costa (Compradora) · Espólio Fictício (Vendedor)',
        ownerId: 'mariana',
        stage: 'Pendências',
        waitingOn: 'cliente',
        nextAction: 'Aguardar envio da certidão negativa municipal de IPTU',
        dueDate: '2026-12-30',
        vizWiseRef: 'VW-2026-4382',
        dajes: [
          {
            id: 'dj_3',
            number: '0004810029',
            status: 'Pagamento não localizado',
            source: 'Viz Wise — Módulo Notas (consulta manual)',
            checkedAt: minutesAgoIso(95),
            checkedBy: 'Mariana Alencar',
            lastConfirmedAt: null,
            lastConfirmedBy: null,
            manual: true,
            notes: 'Guia ainda sem retorno bancário na última verificação.'
          }
        ],
        protestoLogs: [],
        checklist: [
          { id: 'ck_4', text: 'Matrícula atualizada do imóvel (30 dias)', party: 'Vendedor', done: true },
          { id: 'ck_5', text: 'Certidão negativa municipal de débitos (IPTU)', party: 'Compradora', done: false },
          { id: 'ck_6', text: 'Guia ITBI quitada', party: 'Compradora', done: false }
        ]
      },
      {
        id: 'ord_3',
        ref: 'PED-PRO-2026-019',
        convId: 'conv_2',
        sector: 'Protesto',
        queueId: 'protesto',
        service: 'Consulta de Título Apontado a Protesto',
        parties: 'Carlos Eduardo Mendes (Representante)',
        ownerId: null,
        stage: 'Consulta manual pendente',
        waitingOn: 'equipe',
        nextAction: 'Assumir atendimento e consultar manualmente duplicata DUP-2026-8831',
        dueDate: '2026-12-28',
        vizWiseRef: '',
        dajes: [],
        protestoLogs: [
          {
            id: 'pl_1',
            reference: 'DUP-2026-8831',
            result: 'Protocolo preliminar identificado no aviso de intimação; aguardando conferência detalhada no sistema interno de Protesto.',
            responsible: 'Lucas Santana',
            date: minutesAgoIso(28),
            nextAction: 'Escrevente de Protesto confirmar vencimento do tríduo legal.'
          }
        ],
        checklist: [
          { id: 'ck_7', text: 'Conferir autorização do representante antes de informar valores', party: 'Equipe Protesto', done: false }
        ]
      },
      {
        id: 'ord_4',
        ref: 'PED-NOT-2026-079',
        convId: 'conv_3',
        sector: 'Notas',
        queueId: 'notas_inventarios',
        service: 'Inventário e Partilha Extrajudicial',
        parties: 'Antônia Ferreira Lima e 2 herdeiros',
        ownerId: 'rafael',
        stage: 'Elaboração da minuta',
        waitingOn: 'equipe',
        nextAction: 'Mariana aceitar transferência e revisar minuta de partilha',
        dueDate: '2026-12-29',
        vizWiseRef: 'VW-2026-4402',
        dajes: [],
        protestoLogs: [],
        checklist: [
          { id: 'ck_8', text: 'Certidão de óbito e casamento atualizadas', party: 'Inventariante', done: true },
          { id: 'ck_9', text: 'Procuração do advogado assistente', party: 'Advogado', done: true },
          { id: 'ck_10', text: 'Revisão da minuta de partilha', party: 'Equipe Notas', done: false }
        ]
      },
      {
        id: 'ord_5',
        ref: 'PED-NOT-2026-085',
        convId: 'conv_4',
        sector: 'Notas',
        queueId: 'notas_escrituras',
        service: 'Escritura de Doação com Usufruto',
        parties: 'Roberto Alves Teixeira (Doador)',
        ownerId: null,
        stage: 'Solicitação',
        waitingOn: 'equipe',
        nextAction: 'Assumir na fila de Escrituras e orientar lista documental',
        dueDate: '2026-12-28',
        vizWiseRef: '',
        dajes: [],
        protestoLogs: [],
        checklist: [
          { id: 'ck_11', text: 'Enviar relação inicial de documentos para doação', party: 'Equipe Notas', done: false }
        ]
      },
      {
        id: 'ord_6',
        ref: 'PED-TRI-2026-031',
        convId: 'conv_5',
        sector: 'Triagem',
        queueId: 'triagem',
        service: 'Demanda mista (2ª via Notas + Verificação Protesto)',
        parties: 'Fernanda Oliveira Santos',
        ownerId: 'lucas',
        stage: 'Aguardando definição de setor',
        waitingOn: 'equipe',
        nextAction: 'Abrir pedidos separados para Notas e Protesto e transferir',
        dueDate: '2026-12-28',
        vizWiseRef: '',
        dajes: [],
        protestoLogs: [],
        checklist: []
      },
      {
        id: 'ord_7',
        ref: 'PED-PRO-2026-016',
        convId: 'conv_6',
        sector: 'Protesto',
        queueId: 'protesto',
        service: 'Cancelamento de Protesto com Carta de Anuência',
        parties: 'Sérgio Barbosa Rocha',
        ownerId: 'beatriz',
        stage: 'Consulta manual registrada',
        waitingOn: 'cliente',
        nextAction: 'Conferir falha de envio e orientar comparecimento com carta original',
        dueDate: '2026-12-27', // atrasado!
        vizWiseRef: '',
        dajes: [],
        protestoLogs: [
          {
            id: 'pl_2',
            reference: 'PROT-LV42-FL118',
            result: 'Título protestado localizado manualmente. Sem impedimento judicial; apto para cancelamento mediante carta de anuência com firma reconhecida.',
            responsible: 'Beatriz Sampaio',
            date: minutesAgoIso(36),
            nextAction: 'Avisar interessado e aguardar protocolo presencial.'
          }
        ],
        checklist: [
          { id: 'ck_12', text: 'Conferência manual no livro de protesto', party: 'Beatriz Sampaio', done: true },
          { id: 'ck_13', text: 'Receber carta de anuência original', party: 'Interessado', done: false }
        ]
      },
      {
        id: 'ord_8',
        ref: 'PED-NOT-2026-061',
        convId: 'conv_7',
        sector: 'Notas',
        queueId: 'notas_procuracoes',
        service: 'Procuração Pública (INSS)',
        parties: 'José Raimundo Souza',
        ownerId: 'mariana',
        stage: 'Entrega',
        waitingOn: 'cliente',
        nextAction: 'Concluído — traslado entregue',
        dueDate: '2026-12-26',
        vizWiseRef: 'VW-2026-4301',
        dajes: [
          {
            id: 'dj_4',
            number: '0004795510',
            status: 'Pago (confirmado)',
            source: 'TJBA — Selo Digital (consulta manual)',
            checkedAt: minutesAgoIso(320),
            checkedBy: 'Mariana Alencar',
            lastConfirmedAt: minutesAgoIso(320),
            lastConfirmedBy: 'Mariana Alencar',
            manual: true,
            notes: 'Confirmado antes da lavratura.'
          }
        ],
        protestoLogs: [],
        checklist: [
          { id: 'ck_14', text: 'Lavratura, assinatura e entrega do traslado', party: 'Equipe Notas', done: true }
        ]
      }
    ];

    const teamChannels = [
      {
        id: 'ch_geral',
        type: 'sector',
        name: '#geral',
        desc: 'Avisos gerais da serventia (canal interno, nunca vai ao WhatsApp)',
        messages: [
          {
            id: 'tm_1',
            senderId: 'claudia',
            text: 'Bom dia, equipe! Lembrando que toda resposta externa precisa sair pelo Notare para manter a assinatura individual correta.',
            orderRef: null,
            time: minutesAgoIso(95)
          },
          {
            id: 'tm_2',
            senderId: 'henrique',
            text: '@Mariana Alencar, deixei anotado no pedido #PED-NOT-2026-081 que somente a 1ª guia DAJE constou paga no Selo Digital. A 2ª continua "A conferir".',
            orderRef: 'PED-NOT-2026-081',
            time: minutesAgoIso(10)
          }
        ]
      },
      {
        id: 'ch_notas',
        type: 'sector',
        name: '#notas',
        desc: 'Procurações, Inventários e Escrituras',
        messages: [
          {
            id: 'tm_3',
            senderId: 'rafael',
            text: '@Mariana Alencar, enviei transferência do inventário #PED-NOT-2026-079 para sua revisão de minuta.',
            orderRef: 'PED-NOT-2026-079',
            time: minutesAgoIso(18)
          }
        ]
      },
      {
        id: 'ch_protesto',
        type: 'sector',
        name: '#protesto',
        desc: 'Setor de Protesto — alinhamento de consultas manuais',
        messages: [
          {
            id: 'tm_4',
            senderId: 'beatriz',
            text: 'Pessoal, tive uma falha de entrega na mensagem do #PED-PRO-2026-016 por oscilação de internet. Vou conferir antes de reenviar manualmente.',
            orderRef: 'PED-PRO-2026-016',
            time: minutesAgoIso(30)
          }
        ]
      },
      {
        id: 'ch_triagem',
        type: 'sector',
        name: '#triagem',
        desc: 'Recepção e direcionamento inicial',
        messages: [
          {
            id: 'tm_5',
            senderId: 'lucas',
            text: 'Chegou áudio com demanda mista (Notas + Protesto) no atendimento ATD-2026-0146. Estou separando os pedidos antes de transferir.',
            orderRef: 'PED-TRI-2026-031',
            time: minutesAgoIso(11)
          }
        ]
      }
    ];

    const quickReplies = [
      {
        id: 'qr_1',
        title: 'Verificação de identidade (telefone compartilhado)',
        category: 'Privacidade',
        text: 'Para sua segurança e conformidade com a LGPD, como este número é compartilhado, por favor confirme seu nome completo e data de nascimento antes de informarmos dados do pedido.'
      },
      {
        id: 'qr_2',
        title: 'Aviso sobre conferência manual de DAJE',
        category: 'DAJE / Notas',
        text: 'Recebemos o comprovante enviado. Esclarecemos que a confirmação do pagamento depende de consulta oficial na fonte do TJBA/Viz Wise, guia por guia, antes da liberação do ato.'
      },
      {
        id: 'qr_3',
        title: 'Prazo de consulta manual de Protesto',
        category: 'Protesto',
        text: 'Sua solicitação foi registrada no setor de Protesto. Nossa equipe realiza a consulta manualmente durante o expediente e retornará com a orientação adequada.'
      },
      {
        id: 'qr_4',
        title: 'Documentos iniciais — Escritura',
        category: 'Notas',
        text: 'Para iniciar a análise da escritura, informe qual o tipo de ato desejado e aguarde a lista documental que enviaremos conforme o caso. Não envie documentos sensíveis antes da confirmação.'
      },
      {
        id: 'qr_5',
        title: 'Encerramento cordial',
        category: 'Geral',
        text: 'Agradecemos o contato com o Tabelionato de Notas e Protesto de Casa Nova – BA. Permanecemos à disposição em nosso horário de expediente.'
      }
    ];

    const auditLog = [
      {
        id: 'aud_1',
        time: minutesAgoIso(120),
        actorId: 'henrique',
        actorName: 'Henrique Vasconcelos',
        type: 'sistema',
        summary: 'Ambiente de demonstração inicializado com 6 contas fictícias e liberação geral desativada por padrão.'
      },
      {
        id: 'aud_2',
        time: minutesAgoIso(36),
        actorId: 'henrique',
        actorName: 'Henrique Vasconcelos',
        type: 'atendimento',
        summary: 'Assumiu manualmente o atendimento ATD-2026-0142 (Maria Helena Costa · Notas · Procurações).'
      },
      {
        id: 'aud_3',
        time: minutesAgoIso(32),
        actorId: 'beatriz',
        actorName: 'Beatriz Sampaio',
        type: 'falha',
        summary: 'Falha de entrega registrada na mensagem de ATD-2026-0140 (Sérgio Barbosa Rocha). Reenvio automático bloqueado.'
      },
      {
        id: 'aud_4',
        time: minutesAgoIso(19),
        actorId: 'rafael',
        actorName: 'Rafael Peixoto',
        type: 'transferencia',
        summary: 'Solicitou transferência de ATD-2026-0139 para Mariana Alencar com resumo interno (aguardando aceite).'
      },
      {
        id: 'aud_5',
        time: minutesAgoIso(14),
        actorId: 'henrique',
        actorName: 'Henrique Vasconcelos',
        type: 'daje',
        summary: 'Conferência manual de DAJE 0004829104 (PED-NOT-2026-081) marcada como "Pago (confirmado)" via TJBA Selo Digital.'
      }
    ];

    return {
      schemaVersion: 1,
      loggedIn: true,
      currentUserId: 'henrique',
      activeView: 'inbox', // inbox | desk | clients | team | supervision | admin
      selectedConvId: 'conv_1',
      selectedTeamChannelId: 'ch_geral',
      inboxFilter: 'all',
      inboxSearch: '',
      inboxSheetTab: 'ficha', // ficha | daje | historico
      mobileInboxPane: 'chat', // list | chat | sheet
      composerMode: 'whatsapp', // whatsapp | note
      showQuickReplies: false,
      simulateSignatureFailure: false,
      drafts: {}, // key: `${userId}:${convId}` -> text
      clientsSearch: '',
      clientsSectorFilter: 'all',
      clientsWaitingFilter: 'all',
      adminTab: 'permissions', // permissions | users | hours | templates | audit
      auditFilterType: 'all',
      globalUnlock: {
        active: false,
        activatedBy: null,
        activatedAt: null,
        scope: null,
        previousSnapshot: null,
        history: []
      },
      settings: {
        hoursLabel: 'Segunda a sexta, 08:00 às 14:00 (horário da Bahia)',
        afterHoursSimulated: false,
        botGreeting: 'Olá! Sou o assistente virtual do Tabelionato de Notas e Protesto de Casa Nova – BA. Horário: segunda a sexta, 08h às 14h. Aviso de privacidade: evite enviar CPF ou documentos na saudação.',
        botMenuNotas: 'Escrituras, Procurações, Inventário e Partilha, Divórcio, Firmas e Autenticações, Certidões, Acompanhar Pedido ou Falar com a Equipe.',
        holidays: [
          { id: 'hol_1', date: '2026-06-20', label: 'Aniversário de Casa Nova – BA (exemplo)' },
          { id: 'hol_2', date: '2026-07-02', label: 'Independência da Bahia' },
          { id: 'hol_3', date: '2027-01-01', label: 'Confraternização Universal' }
        ]
      },
      metrics: {
        whatsappEventsSent: 5,
        internalNotesCreated: 1,
        teamMessagesCreated: 5,
        dedupBlockedCount: 0
      },
      users,
      conversations,
      orders,
      teamChannels,
      quickReplies,
      auditLog
    };
  }

  /* ------------------------------------------------------------------------
     5. STATE BOOTSTRAP & PERSISTENCE
     ------------------------------------------------------------------------ */
  let state = StoreAdapter.load();
  if (!state) {
    state = createSeedState();
    StoreAdapter.save(state);
  }

  function persist() {
    state.revision = uid('rev');
    StoreAdapter.save(state);
  }

  // Cada aba mantém seu perfil e sua navegação. Revalidar antes de agir
  // sobre uma tela antiga, inclusive quando a aba estava em segundo plano.
  function refreshSharedData(event) {
    const latest = StoreAdapter.load();
    if (!latest || latest.revision === state.revision) return;
    const selected = getConv(state.selectedConvId);
    const previousUser = getCurrentUser();
    for (const key of ['revision', 'users', 'conversations', 'orders', 'teamChannels',
      'quickReplies', 'auditLog', 'metrics', 'settings', 'globalUnlock', 'drafts']) {
      state[key] = latest[key];
    }
    const current = getCurrentUser();
    const updated = getConv(state.selectedConvId);
    if (current?.active && JSON.stringify(previousUser) === JSON.stringify(current)
        && selected?.ownerId === updated?.ownerId && selected?.status === updated?.status
        && selected?.queueId === updated?.queueId) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!current?.active) state.loggedIn = false;
    closeModal();
    closeProfileMenu();
    renderAll();
    showToast('Outra aba alterou o atendimento ou as permissões. Confira os dados antes de continuar.', 'warn');
  }
  for (const type of ['click', 'submit', 'change', 'input', 'keydown']) {
    document.addEventListener(type, event => {
      if (type === 'keydown' && event.key !== 'Enter') return;
      if (!event.target.closest?.('.notare-panel')) refreshSharedData(event);
    }, true);
  }

  function addAudit(type, summary, actorOverride) {
    const actor = actorOverride || getCurrentUser();
    state.auditLog.unshift({
      id: uid('aud'),
      time: nowIso(),
      actorId: actor ? actor.id : 'sistema',
      actorName: actor ? actor.name : 'Sistema',
      type,
      summary
    });
    if (state.auditLog.length > 200) {
      state.auditLog.length = 200;
    }
  }

  /* ------------------------------------------------------------------------
     6. PERMISSIONS & DOMAIN HELPERS
     ------------------------------------------------------------------------ */
  function getUser(id) {
    return state.users.find(u => u.id === id) || null;
  }

  function getCurrentUser() {
    return getUser(state.currentUserId) || state.users[0];
  }

  function getConv(id) {
    return state.conversations.find(c => c.id === id) || null;
  }

  function getConvOrders(convId) {
    return state.orders.filter(o => o.convId === convId);
  }

  function canAccessQueue(user, queueId) {
    if (!user || !user.active) return false;
    if (user.permissions.allSectors) return true;
    return user.specialties.includes(queueId);
  }

  function canAccessConversation(user, conv) {
    if (!user || !user.active || !conv) return false;
    if (user.permissions.allSectors || user.permissions.supervision || user.permissions.admin) return true;
    if (conv.ownerId === user.id) return true;
    if (conv.pendingTransfer && (conv.pendingTransfer.toUserId === user.id || conv.pendingTransfer.fromUserId === user.id)) return true;
    return user.specialties.includes(conv.queueId);
  }

  function canClaimConversation(user, conv) {
    if (!user || !user.active || !conv) return false;
    if (!user.permissions.replyWhatsapp) return false;
    if (conv.status === 'closed') return false;
    if (conv.ownerId !== null) return false;
    return canAccessQueue(user, conv.queueId);
  }

  function canSendWhatsapp(user, conv) {
    if (!user || !user.active || !conv) return false;
    if (!user.permissions.replyWhatsapp) return false;
    if (conv.status === 'closed') return false;
    return conv.ownerId === user.id;
  }

  function countActiveSuperadmins() {
    return state.users.filter(u => u.active && u.role === 'superadmin').length;
  }

  function getOperationalAlerts() {
    const alerts = [];
    // Check if Protesto has no online attendant
    const protestoOnline = state.users.some(u => u.active && u.availability === 'online' && canAccessQueue(u, 'protesto'));
    if (!protestoOnline) {
      alerts.push({
        level: 'err',
        title: 'Setor de Protesto sem atendente disponível',
        detail: 'Nenhum funcionário habilitado para Protesto está com status Online.'
      });
    }
    const notasOnline = state.users.some(u => u.active && u.availability === 'online' && (canAccessQueue(u, 'notas_procuracoes') || canAccessQueue(u, 'notas_escrituras')));
    if (!notasOnline) {
      alerts.push({
        level: 'err',
        title: 'Setor de Notas sem atendente disponível',
        detail: 'Nenhum funcionário habilitado para Notas está com status Online.'
      });
    }
    // Pending transfers
    state.conversations.forEach(c => {
      if (c.pendingTransfer) {
        const mins = waitMinutes(c.pendingTransfer.createdAt);
        const target = getUser(c.pendingTransfer.toUserId);
        alerts.push({
          level: mins >= 15 ? 'warn' : 'info',
          title: `Transferência pendente em ${c.ref} (${c.contactName})`,
          detail: `Aguardando aceite de ${target ? target.name : 'destino'} há ${formatWait(c.pendingTransfer.createdAt)}.`,
          convId: c.id
        });
      }
      // Long waits in queue
      if (c.status === 'queue' && waitMinutes(c.waitingSince) >= 30) {
        alerts.push({
          level: 'warn',
          title: `Espera longa na fila ${QUEUES[c.queueId].label}`,
          detail: `${c.contactName} (${c.ref}) aguarda atendimento ${formatWait(c.waitingSince)}.`,
          convId: c.id
        });
      }
      // Failed messages
      const failed = c.messages.filter(m => m.status === 'failed');
      if (failed.length > 0) {
        alerts.push({
          level: 'err',
          title: `Mensagem com falha de entrega em ${c.ref}`,
          detail: `${failed.length} mensagem(ns) exigem conferência manual antes de reenvio.`,
          convId: c.id
        });
      }
    });
    return alerts;
  }

  /* ------------------------------------------------------------------------
     7. TOASTS, ACCESSIBILITY FOCUS HELPERS & MODALS
     ------------------------------------------------------------------------ */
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

  /* ------------------------------------------------------------------------
     8. CORE DOMAIN ACTIONS
     ------------------------------------------------------------------------ */
  function switchProfile(userId) {
    const target = getUser(userId);
    if (!target) return;
    if (!target.active) {
      showToast(`A conta de ${target.name} está desativada e não pode acessar o sistema.`, 'err');
      return;
    }
    state.currentUserId = target.id;
    state.selectedTeamChannelId = 'ch_geral';
    state.loggedIn = true;
    // Ensure selected conversation is accessible or fall back to first accessible
    const curConv = getConv(state.selectedConvId);
    if (!curConv || !canAccessConversation(target, curConv)) {
      const firstAcc = state.conversations.find(c => canAccessConversation(target, c));
      state.selectedConvId = firstAcc ? firstAcc.id : null;
    }
    addAudit('acesso', `Perfil alternado na demonstração para ${target.name} (${target.roleLabel}).`, target);
    persist();
    closeProfileMenu();
    renderAll();
    showToast(`Conectado como ${target.name} (${target.roleLabel}).`, 'ok');
  }

  function claimConversation(convId, actorId) {
    const conv = getConv(convId);
    const actor = getUser(actorId || state.currentUserId);
    if (!conv || !actor) return false;
    if (conv.ownerId !== null) {
      const existing = getUser(conv.ownerId);
      showToast(`Atendimento já assumido por ${existing ? existing.name : 'outro atendente'}. Apenas um responsável ativo é permitido.`, 'warn');
      return false;
    }
    if (!canClaimConversation(actor, conv)) {
      showToast('Seu perfil não está habilitado para assumir esta fila.', 'err');
      return false;
    }
    conv.ownerId = actor.id;
    conv.status = 'in_progress';
    conv.botPaused = true;
    conv.unreadCount = 0;
    conv.lastActivityAt = nowIso();
    conv.messages.push({
      id: uid('m'),
      kind: 'system',
      text: `${actor.name} assumiu o atendimento manualmente. Assistente virtual pausado.`,
      time: nowIso()
    });
    // Also link unassigned orders of this conversation in the same queue
    getConvOrders(conv.id).forEach(o => {
      if (!o.ownerId && o.queueId === conv.queueId) o.ownerId = actor.id;
    });
    addAudit('atendimento', `${actor.name} assumiu manualmente ${conv.ref} (${QUEUES[conv.queueId].label}).`, actor);
    persist();
    renderAll();
    showToast(`Você assumiu o atendimento ${conv.ref}.`, 'ok');
    return true;
  }

  function releaseToQueue(convId) {
    const conv = getConv(convId);
    const actor = getCurrentUser();
    if (!conv) return;
    if (conv.ownerId !== actor.id && !actor.permissions.supervision && !actor.permissions.admin) {
      showToast('Somente o responsável atual ou a supervisão pode devolver à fila.', 'err');
      return;
    }
    conv.ownerId = null;
    conv.status = 'queue';
    conv.waitingSince = nowIso();
    conv.pendingTransfer = null;
    conv.messages.push({
      id: uid('m'),
      kind: 'system',
      text: `${actor.name} devolveu o atendimento para a fila ${QUEUES[conv.queueId].label}.`,
      time: nowIso()
    });
    addAudit('atendimento', `Devolveu ${conv.ref} para a fila ${QUEUES[conv.queueId].label}.`);
    persist();
    renderAll();
    showToast('Atendimento devolvido para a fila.', 'ok');
  }

  function sendComposerMessage({ kindOverride, attachment, isAudio }) {
    const conv = getConv(state.selectedConvId);
    const user = getCurrentUser();
    if (!conv || !user) return;
    const draftKey = `${user.id}:${conv.id}`;
    const text = (state.drafts[draftKey] || '').trim();

    if (state.composerMode === 'note' && !kindOverride) {
      if (!text) {
        showToast('Escreva o conteúdo da nota interna antes de salvar.', 'warn');
        return;
      }
      conv.messages.push({
        id: uid('m'),
        kind: 'internal_note',
        senderId: user.id,
        senderName: user.name,
        text,
        time: nowIso()
      });
      state.drafts[draftKey] = '';
      state.metrics.internalNotesCreated += 1;
      addAudit('nota_interna', `Registrou nota interna em ${conv.ref} (sem evento de WhatsApp).`);
      persist();
      renderAll();
      scrollChatToBottom();
      showToast('Nota interna salva. Nenhum evento foi enviado ao WhatsApp.', 'ok');
      return;
    }

    // WhatsApp sending rules
    if (!canSendWhatsapp(user, conv)) {
      const owner = getUser(conv.ownerId);
      const reason = conv.status === 'closed'
        ? 'Atendimento encerrado. Reabra para voltar a enviar mensagens.'
        : owner
          ? `Envio bloqueado: o atendimento está sob responsabilidade ativa de ${owner.name}.`
          : 'Assuma o atendimento manualmente antes de responder no WhatsApp.';
      showToast(reason, 'err');
      addAudit('seguranca', `Tentativa de envio bloqueada em ${conv.ref} para ${user.name} (não é o responsável ativo).`);
      persist();
      renderAll();
      return;
    }

    if (!text && !attachment && !isAudio) {
      showToast('Digite uma mensagem ou selecione um arquivo/áudio.', 'warn');
      return;
    }

    // Signature failure guard (Plano seção 3.7)
    if (state.simulateSignatureFailure || !user.signature || !user.signature.trim()) {
      showToast('Envio retido: falha ao aplicar a identificação do remetente. Nenhuma mensagem foi enviada ao cliente.', 'err');
      addAudit('falha', `Envio retido em ${conv.ref}: falha simulada na aplicação de assinatura de ${user.name}.`);
      persist();
      renderAll();
      return;
    }

    const now = nowIso();
    // Audio rule (Plano seção 3.7): send identification text immediately BEFORE audio
    if (isAudio) {
      conv.messages.push({
        id: uid('m'),
        kind: 'whatsapp_out',
        senderId: user.id,
        signature: user.signature,
        text: `[Identificação automática antes de áudio] Mensagem de voz enviada por ${user.signature}.`,
        time: now,
        status: 'delivered',
        autoPreAudioId: true
      });
      conv.messages.push({
        id: uid('m'),
        kind: 'whatsapp_out',
        senderId: user.id,
        signature: user.signature,
        text: text || 'Áudio gravado pela equipe (simulação — 0:18).',
        isAudio: true,
        audioDuration: '0:18',
        time: now,
        status: 'delivered'
      });
      state.metrics.whatsappEventsSent += 2;
      addAudit('mensagem', `Enviou identificação prévia + áudio em ${conv.ref} com assinatura "${user.signature}".`);
    } else {
      conv.messages.push({
        id: uid('m'),
        kind: 'whatsapp_out',
        senderId: user.id,
        signature: user.signature,
        text: text || (attachment ? `Envio de documento: ${attachment.name}` : ''),
        attachment: attachment || null,
        time: now,
        status: 'delivered'
      });
      state.metrics.whatsappEventsSent += 1;
      addAudit('mensagem', `Enviou ${attachment ? 'anexo' : 'mensagem'} no WhatsApp em ${conv.ref} assinado como "${user.signature}".`);
    }

    conv.status = 'waiting_client';
    conv.lastActivityAt = now;
    state.drafts[draftKey] = '';
    persist();
    renderAll();
    scrollChatToBottom();
    showToast(isAudio ? 'Identificação em texto + áudio enviados (simulação).' : 'Mensagem enviada com assinatura automática (simulação).', 'ok');
  }

  function requestTransfer(convId, toUserId, targetQueueId, summary) {
    const conv = getConv(convId);
    const fromUser = getCurrentUser();
    const toUser = getUser(toUserId);
    if (!conv || !toUser) return;
    if (!summary || summary.trim().length < 5) {
      showToast('Informe um resumo interno claro para solicitar a transferência.', 'warn');
      return;
    }
    if (!toUser.active || !canAccessQueue(toUser, targetQueueId)) {
      showToast('O destino selecionado não está ativo ou não possui acesso à fila escolhida.', 'err');
      return;
    }
    conv.pendingTransfer = {
      fromUserId: fromUser.id,
      toUserId: toUser.id,
      targetQueueId,
      summary: summary.trim(),
      createdAt: nowIso()
    };
    conv.messages.push({
      id: uid('m'),
      kind: 'system',
      text: `Transferência solicitada por ${fromUser.name} para ${toUser.name} (${QUEUES[targetQueueId].label}). Até o aceite, ${getUser(conv.ownerId)?.name || fromUser.name} permanece responsável. Resumo: "${summary.trim()}"`,
      time: nowIso()
    });
    addAudit('transferencia', `Solicitou transferência de ${conv.ref} para ${toUser.name} (${QUEUES[targetQueueId].label}).`);
    persist();
    closeModal();
    renderAll();
    showToast(`Transferência enviada para ${toUser.name}. Aguardando aceite.`, 'ok');
  }

  function acceptTransfer(convId, acceptingUserId) {
    const conv = getConv(convId);
    if (!conv || !conv.pendingTransfer) return;
    const pt = conv.pendingTransfer;
    const acceptor = getUser(acceptingUserId || state.currentUserId);
    if (!acceptor) return;
    if (acceptor.id !== pt.toUserId && !acceptor.permissions.supervision && !acceptor.permissions.admin) {
      showToast('Apenas o destinatário ou a supervisão pode concluir este aceite.', 'err');
      return;
    }
    const prevOwner = getUser(conv.ownerId);
    const newOwner = getUser(pt.toUserId);
    conv.ownerId = newOwner.id;
    conv.queueId = pt.targetQueueId;
    conv.status = 'in_progress';
    conv.botPaused = true;
    conv.pendingTransfer = null;
    conv.lastActivityAt = nowIso();
    conv.messages.push({
      id: uid('m'),
      kind: 'system',
      text: `Transferência aceita por ${acceptor.name}. Novo responsável ativo: ${newOwner.name}. Permissão de resposta anterior (${prevOwner ? prevOwner.name : '—'}) revogada imediatamente.`,
      time: nowIso()
    });
    addAudit('transferencia', `Transferência de ${conv.ref} aceita: responsabilidade passou de ${prevOwner ? prevOwner.name : 'fila'} para ${newOwner.name}.`, acceptor);
    persist();
    renderAll();
    showToast(`Transferência aceita! ${newOwner.name} agora responde por ${conv.ref}.`, 'ok');
  }

  function refuseTransfer(convId, reason) {
    const conv = getConv(convId);
    const actor = getCurrentUser();
    if (!conv || !conv.pendingTransfer) return;
    const prevOwner = getUser(conv.ownerId);
    conv.pendingTransfer = null;
    conv.messages.push({
      id: uid('m'),
      kind: 'system',
      text: `Transferência recusada por ${actor.name}${reason ? ` ("${reason}")` : ''}. Supervisão notificada; ${prevOwner ? prevOwner.name : 'o responsável anterior'} permanece indicado.`,
      time: nowIso()
    });
    addAudit('transferencia', `Transferência de ${conv.ref} recusada por ${actor.name}. Alerta enviado à supervisão.`);
    persist();
    closeModal();
    renderAll();
    showToast('Transferência recusada e supervisão alertada.', 'warn');
  }

  function closeConversation(convId, outcome, nextActionForOrders) {
    const conv = getConv(convId);
    const actor = getCurrentUser();
    if (!conv) return;
    conv.status = 'closed';
    conv.botPaused = false;
    conv.pendingTransfer = null;
    conv.closeSummary = outcome;
    conv.lastActivityAt = nowIso();
    if (nextActionForOrders) {
      getConvOrders(conv.id).forEach(o => {
        if (o.stage !== 'Entrega' && o.stage !== 'Orientação concluída') {
          o.nextAction = nextActionForOrders;
        }
      });
    }
    conv.messages.push({
      id: uid('m'),
      kind: 'system',
      text: `Atendimento encerrado por ${actor.name}. Resultado: ${outcome}${nextActionForOrders ? ` · Próxima ação nos pedidos: ${nextActionForOrders}` : ''}`,
      time: nowIso()
    });
    addAudit('atendimento', `Encerrou ${conv.ref}: ${outcome}`);
    persist();
    closeModal();
    renderAll();
    showToast('Atendimento encerrado com registro de resultado.', 'ok');
  }

  function reopenConversation(convId) {
    const conv = getConv(convId);
    const actor = getCurrentUser();
    if (!conv) return;
    conv.status = 'in_progress';
    conv.ownerId = actor.id;
    conv.botPaused = true;
    conv.lastActivityAt = nowIso();
    conv.messages.push({
      id: uid('m'),
      kind: 'system',
      text: `Atendimento retomado por ${actor.name}.`,
      time: nowIso()
    });
    addAudit('atendimento', `Retomou atendimento encerrado ${conv.ref}.`);
    persist();
    renderAll();
    showToast('Atendimento retomado sob sua responsabilidade.', 'ok');
  }

  function activateGlobalUnlock() {
    const actor = getCurrentUser();
    if (!actor.permissions.managePermissions) {
      showToast('Seu perfil não tem permissão para alterar liberações globais.', 'err');
      return;
    }
    if (state.globalUnlock.active) {
      showToast('A liberação geral já está ativa.', 'warn');
      return;
    }
    // Snapshot exact previous permissions & specialties for full reversibility
    const snapshot = {};
    state.users.forEach(u => {
      snapshot[u.id] = {
        specialties: deepClone(u.specialties),
        permissions: deepClone(u.permissions)
      };
    });

    state.users.forEach(u => {
      if (!u.active) return; // preserve deactivated status
      u.specialties = deepClone(ALL_QUEUE_IDS);
      u.permissions = {
        readQueues: true,
        replyWhatsapp: true,
        transfer: true,
        downloadAttachment: true,
        exportData: true,
        supervision: true,
        admin: true,
        managePermissions: true,
        allSectors: true
      };
    });

    const record = {
      action: 'ativacao',
      actorId: actor.id,
      actorName: actor.name,
      at: nowIso(),
      scope: 'Toda a equipe ativa (Notas, Protesto, Triagem, Supervisão, Exportações, Administração e Permissões)'
    };

    state.globalUnlock = {
      active: true,
      activatedBy: actor.name,
      activatedAt: record.at,
      scope: record.scope,
      previousSnapshot: snapshot,
      history: [record, ...(state.globalUnlock.history || [])]
    };

    addAudit('permissoes', `LIBERAÇÃO GERAL ATIVADA por ${actor.name}: todas as funções liberadas para toda a equipe ativa (contas individuais, autoria e superadmin preservados).`);
    persist();
    closeModal();
    renderAll();
    showToast('Liberação geral ativada. Snapshot anterior salvo para reversão.', 'warn');
  }

  function revertGlobalUnlock() {
    const actor = getCurrentUser();
    if (!state.globalUnlock.active || !state.globalUnlock.previousSnapshot) {
      showToast('Não há liberação geral ativa para reverter.', 'warn');
      return;
    }
    const snap = state.globalUnlock.previousSnapshot;
    state.users.forEach(u => {
      if (snap[u.id]) {
        u.specialties = deepClone(snap[u.id].specialties);
        u.permissions = deepClone(snap[u.id].permissions);
      }
    });

    const record = {
      action: 'reversao',
      actorId: actor.id,
      actorName: actor.name,
      at: nowIso(),
      scope: 'Restauração integral das permissões anteriores ao snapshot'
    };

    state.globalUnlock = {
      active: false,
      activatedBy: null,
      activatedAt: null,
      scope: null,
      previousSnapshot: null,
      history: [record, ...(state.globalUnlock.history || [])]
    };

    addAudit('permissoes', `LIBERAÇÃO GERAL REVERTIDA por ${actor.name}: todos os usuários retomaram exatamente suas permissões anteriores.`);
    persist();
    closeModal();
    renderAll();
    showToast('Liberação geral revertida! Acessos individuais restaurados.', 'ok');
  }

  function toggleUserActive(targetUserId) {
    const target = getUser(targetUserId);
    const actor = getCurrentUser();
    if (!target || !actor.permissions.admin) return;
    if (target.active && target.role === 'superadmin' && countActiveSuperadmins() <= 1) {
      showToast('Regra de segurança: é obrigatório preservar pelo menos uma conta de superadministrador ativa.', 'err');
      return;
    }
    if (target.active) {
      target.active = false;
      target.availability = 'offline';
      // Reassign open conversations to queue / supervision alert
      let moved = 0;
      state.conversations.forEach(c => {
        if (c.ownerId === target.id && c.status !== 'closed') {
          c.ownerId = null;
          c.status = 'queue';
          c.waitingSince = nowIso();
          c.pendingTransfer = null;
          c.messages.push({
            id: uid('m'),
            kind: 'system',
            text: `Conta de ${target.name} desativada por ${actor.name}. Sessões encerradas e pendência encaminhada à supervisão/fila (histórico e autoria preservados).`,
            time: nowIso()
          });
          moved += 1;
        }
      });
      if (state.currentUserId === target.id) {
        const fallbackAdmin = state.users.find(u => u.active && u.role === 'superadmin') || state.users.find(u => u.active);
        if (fallbackAdmin) state.currentUserId = fallbackAdmin.id;
      }
      addAudit('seguranca', `Conta de ${target.name} DESATIVADA por ${actor.name}. Sessões encerradas, ${moved} atendimento(s) encaminhado(s) à fila/supervisão e autoria histórica preservada.`);
      showToast(`Conta de ${target.name} desativada. ${moved} atendimento(s) devolvido(s) à fila.`, 'warn');
    } else {
      target.active = true;
      target.availability = 'online';
      addAudit('seguranca', `Conta de ${target.name} reativada por ${actor.name}.`);
      showToast(`Conta de ${target.name} reativada.`, 'ok');
    }
    persist();
    renderAll();
  }

  /* ------------------------------------------------------------------------
     9. PILOT SCENARIO SIMULATORS (Seção 7 do Plano)
     ------------------------------------------------------------------------ */
  function simulateIncomingClientMessage(convId, mode) {
    const conv = getConv(convId);
    if (!conv) return;

    if (mode === 'duplicate') {
      const lastIn = [...conv.messages].reverse().find(m => m.kind === 'whatsapp_in' && m.providerMsgId);
      const dupId = lastIn ? lastIn.providerMsgId : 'wh_dup_demo';
      if (conv.dedupIds.includes(dupId)) {
        state.metrics.dedupBlockedCount += 1;
        conv.messages.push({
          id: uid('m'),
          kind: 'system',
          text: `Evento repetido pelo provedor (${dupId}) ignorado automaticamente — sem duplicidade e sem reiniciar o menu do bot.`,
          time: nowIso()
        });
        addAudit('deduplicacao', `Mensagem duplicada (${dupId}) descartada em ${conv.ref}.`);
        persist();
        renderAll();
        scrollChatToBottom();
        showToast('Deduplicação validada: mensagem repetida ignorada sem reiniciar o bot.', 'ok');
        return;
      }
    }

    if (mode === 'failure') {
      const user = getCurrentUser();
      if (!canSendWhatsapp(user, conv)) {
        showToast('Assuma o atendimento primeiro para simular uma falha de entrega no envio.', 'warn');
        return;
      }
      conv.messages.push({
        id: uid('m'),
        kind: 'whatsapp_out',
        senderId: user.id,
        signature: user.signature,
        text: 'Envio de teste durante oscilação de conexão (simulação de falha de entrega).',
        time: nowIso(),
        status: 'failed',
        errorReason: 'Sem resposta da API da Meta (queda simulada). Não reenviar automaticamente sem conferência.'
      });
      addAudit('falha', `Falha de entrega simulada em ${conv.ref}. Alerta gerado para Supervisão.`);
      persist();
      renderAll();
      scrollChatToBottom();
      showToast('Falha de entrega simulada. Veja o alerta na conversa e em Supervisão.', 'warn');
      return;
    }

    // Default: new client message arriving on ongoing or closed conversation
    const newProviderId = uid('wh');
    conv.dedupIds.push(newProviderId);
    if (conv.status === 'closed') {
      conv.status = 'queue';
      conv.ownerId = null;
      conv.botPaused = false;
      conv.waitingSince = nowIso();
      conv.messages.push({
        id: uid('m'),
        kind: 'whatsapp_in',
        text: 'Olá novamente! Preciso retomar um assunto ou iniciar um novo pedido.',
        time: nowIso(),
        providerMsgId: newProviderId
      });
      conv.messages.push({
        id: uid('m'),
        kind: 'bot',
        signature: 'Assistente Virtual Notare (Bot)',
        text: state.settings.afterHoursSimulated
          ? 'Estamos fora do expediente configurado. Sua mensagem foi registrada e nossa equipe retornará no próximo período útil.'
          : 'Bem-vindo de volta! Deseja retomar o assunto anterior ou abrir um novo pedido em Notas, Protesto ou Triagem?',
        time: nowIso(),
        status: 'delivered'
      });
    } else {
      conv.messages.push({
        id: uid('m'),
        kind: 'whatsapp_in',
        text: 'Olá, consegui verificar aqui. Alguma novidade sobre o meu pedido?',
        time: nowIso(),
        providerMsgId: newProviderId
      });
      if (conv.botPaused) {
        conv.messages.push({
          id: uid('m'),
          kind: 'system',
          text: 'Nova mensagem recebida em atendimento em andamento — entregue ao responsável sem reiniciar o menu do bot.',
          time: nowIso()
        });
      }
      conv.unreadCount = (conv.unreadCount || 0) + 1;
      conv.lastActivityAt = nowIso();
    }
    addAudit('mensagem', `Mensagem fictícia recebida do cliente em ${conv.ref}.`);
    persist();
    renderAll();
    scrollChatToBottom();
    showToast('Nova mensagem fictícia do cliente registrada.', 'ok');
  }

  function simulateConcurrentClaim() {
    // Find an unassigned conversation or create one in Notas
    let target = state.conversations.find(c => c.status === 'queue' && c.ownerId === null);
    if (!target) {
      target = createFictionalConversation('protesto');
    }
    const queue = target.queueId;
    const eligible = state.users.filter(u => u.active && canAccessQueue(u, queue));
    const first = eligible[0] || getUser('henrique');
    const second = eligible[1] || getUser('claudia');

    // First wins, second is blocked
    target.ownerId = first.id;
    target.status = 'in_progress';
    target.botPaused = true;
    target.messages.push({
      id: uid('m'),
      kind: 'system',
      text: `[Teste de concorrência] ${first.name} e ${second.name} clicaram em "Assumir" simultaneamente. Bloqueio atômico garantiu atribuição única para ${first.name}; solicitação de ${second.name} rejeitada.`,
      time: nowIso()
    });
    addAudit('seguranca', `Teste de disputa simultânea em ${target.ref}: ${first.name} confirmado; ${second.name} bloqueado.`);
    state.selectedConvId = target.id;
    persist();
    renderAll();
    showToast(`Disputa simulada em ${target.ref}: ${first.name} assumiu e ${second.name} foi bloqueado.`, 'ok');
  }

  function createFictionalConversation(sectorChoice) {
    const idx = state.conversations.length + 1;
    const isProtesto = sectorChoice === 'protesto';
    const queueId = isProtesto ? 'protesto' : (sectorChoice === 'triagem' ? 'triagem' : 'notas_escrituras');
    const ref = `ATD-2026-0${150 + idx}`;
    const convId = uid('conv');
    const sampleNames = ['Paulo César Nogueira', 'Lúcia Helena Batista', 'Marcos Vinícius Dias', 'Tereza Cristina Barros'];
    const name = sampleNames[idx % sampleNames.length] + ' (Fictício)';
    const phone = `+55 (74) 99000-0${110 + idx}`;
    const conv = {
      id: convId,
      ref,
      contactName: name,
      phone,
      sharedPhone: false,
      sharedPhoneNote: '',
      persons: [{ id: uid('p'), name, relation: 'Interessado', docHint: 'A conferir', verified: false, verifiedBy: null, verifiedAt: null }],
      tags: [isProtesto ? 'Protesto' : 'Novo atendimento', 'Simulado'],
      queueId,
      status: 'queue',
      ownerId: null,
      botPaused: false,
      unreadCount: 1,
      waitingSince: nowIso(),
      lastActivityAt: nowIso(),
      pendingTransfer: null,
      dedupIds: [uid('wh')],
      messages: [
        {
          id: uid('m'),
          kind: 'whatsapp_in',
          text: isProtesto
            ? 'Boa tarde! Escolhi a opção 2 (Protesto). Gostaria de consultar se há título apontado em meu nome.'
            : 'Boa tarde! Gostaria de iniciar um atendimento de escritura no Tabelionato.',
          time: nowIso(),
          providerMsgId: uid('wh')
        },
        {
          id: uid('m'),
          kind: 'bot',
          signature: 'Assistente Virtual Notare (Bot)',
          text: state.settings.afterHoursSimulated
            ? `Recebemos sua solicitação fora do expediente (${ref}). Retornaremos no próximo período útil (${state.settings.hoursLabel}).`
            : `Encaminhamos para a fila ${QUEUES[queueId].label} sob a referência interna ${ref}.${isProtesto ? ' Consultas de Protesto são realizadas manualmente pela equipe.' : ''}`,
          time: nowIso(),
          status: 'delivered'
        }
      ]
    };
    state.conversations.unshift(conv);

    if (isProtesto) {
      state.orders.unshift({
        id: uid('ord'),
        ref: `PED-PRO-2026-0${20 + idx}`,
        convId,
        sector: 'Protesto',
        queueId: 'protesto',
        service: 'Consulta manual de Protesto',
        parties: name,
        ownerId: null,
        stage: 'Consulta manual pendente',
        waitingOn: 'equipe',
        nextAction: 'Assumir na fila de Protesto e registrar consulta manual',
        dueDate: new Date().toISOString().slice(0, 10),
        vizWiseRef: '',
        dajes: [],
        protestoLogs: [],
        checklist: []
      });
    }
    addAudit('atendimento', `Novo atendimento fictício ${ref} criado na fila ${QUEUES[queueId].label}.`);
    persist();
    return conv;
  }

  /* ------------------------------------------------------------------------
     10. RENDERING — HEADER, BANNERS & LOGIN
     ------------------------------------------------------------------------ */
  function renderTopbar() {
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
    const menu = document.getElementById('profile-menu');
    const cur = getCurrentUser();
    menu.innerHTML = `
      <div class="profile-menu-header">
        <div class="profile-menu-title">Trocar perfil de demonstração (6 contas)</div>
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
    const bar = document.getElementById('banners-bar');
    const parts = [];

    parts.push(`
      <div class="strip-banner strip-demo">
        <div class="strip-demo-left">
          <span class="badge badge-dark">DEMONSTRAÇÃO</span>
          <span class="strip-demo-short">Dados fictícios</span>
          <span class="strip-demo-desc">para validação do piloto · Sem envio real ao WhatsApp ou integrações externas</span>
          <span class="badge strip-demo-storage">Armazenamento: ${escapeHtml(StoreAdapter.sourceLabel)}</span>
        </div>
        <div class="strip-demo-right">
          <a class="btn btn-xs" href="tutorial.html" target="_blank" rel="noopener">Tutorial</a>
          <button type="button" class="btn btn-xs" data-action="open-pilot-guide">Sobre o piloto</button>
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
            <p style="margin:0;"><em>Protótipo de demonstração com dados fictícios.</em></p>
          </div>
        </div>
        <div class="login-form-side">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <div>
              <span class="badge badge-dark">LOGIN DE DEMONSTRAÇÃO</span>
              <h2 style="font-family:var(--font-serif); margin:6px 0 2px; font-size:20px;">Entrar no ambiente do piloto</h2>
              <p style="margin:0; font-size:12.5px; color:var(--text-muted);">Escolha uma das seis contas fictícias ou autentique com o código 2FA simulado.</p>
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

  /* ------------------------------------------------------------------------
     11. VIEW 1: ATENDIMENTO (3-PANE INBOX)
     ------------------------------------------------------------------------ */
  function getFilteredConversations() {
    const user = getCurrentUser();
    const q = (state.inboxSearch || '').trim().toLowerCase();
    return state.conversations
      .filter(c => canAccessConversation(user, c))
      .filter(c => {
        switch (state.inboxFilter) {
          case 'mine': return c.ownerId === user.id && c.status !== 'closed';
          case 'queue': return c.status === 'queue' && c.ownerId === null;
          case 'notas': return c.queueId.startsWith('notas_') && c.status !== 'closed';
          case 'protesto': return c.queueId === 'protesto' && c.status !== 'closed';
          case 'triagem': return c.queueId === 'triagem' && c.status !== 'closed';
          case 'transfers': return Boolean(c.pendingTransfer);
          case 'closed': return c.status === 'closed';
          default: return c.status !== 'closed';
        }
      })
      .filter(c => {
        if (!q) return true;
        const orders = getConvOrders(c.id);
        const orderMatch = orders.some(o =>
          o.ref.toLowerCase().includes(q) ||
          o.service.toLowerCase().includes(q) ||
          o.dajes.some(d => d.number.includes(q))
        );
        return (
          c.contactName.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.ref.toLowerCase().includes(q) ||
          orderMatch
        );
      })
      .sort((a, b) => new Date(b.lastActivityAt) - new Date(a.lastActivityAt));
  }

  function renderInboxView() {
    const user = getCurrentUser();
    const list = getFilteredConversations();
    let selectedConv = getConv(state.selectedConvId);
    if (selectedConv && !canAccessConversation(user, selectedConv)) {
      selectedConv = list[0] || null;
      state.selectedConvId = selectedConv ? selectedConv.id : null;
    }
    if (!selectedConv && list.length > 0) {
      selectedConv = list[0];
      state.selectedConvId = selectedConv.id;
    }

    const filters = [
      { id: 'all', label: 'Abertos' },
      { id: 'mine', label: 'Meus' },
      { id: 'queue', label: 'Na fila' },
      { id: 'notas', label: 'Notas' },
      { id: 'protesto', label: 'Protesto' },
      { id: 'triagem', label: 'Triagem' },
      { id: 'transfers', label: 'Transferências' },
      { id: 'closed', label: 'Encerrados' }
    ];

    const scopeDesc = user.permissions.allSectors
      ? 'Todas as filas (Notas, Protesto e Triagem)'
      : 'Filas habilitadas: ' + user.specialties.map(q => QUEUES[q].short).join(', ');

    return `
      <div class="inbox-mobile-tabs" role="tablist" aria-label="Alternar painéis no celular">
        <button type="button" role="tab" aria-selected="${state.mobileInboxPane === 'list'}" aria-controls="inbox-pane-list" tabindex="${state.mobileInboxPane === 'list' ? '0' : '-1'}" class="inbox-mobile-tab ${state.mobileInboxPane === 'list' ? 'active' : ''}" data-action="mobile-pane" data-pane="list">Fila (${list.length})</button>
        <button type="button" role="tab" aria-selected="${state.mobileInboxPane === 'chat'}" aria-controls="inbox-pane-chat" tabindex="${state.mobileInboxPane === 'chat' ? '0' : '-1'}" class="inbox-mobile-tab ${state.mobileInboxPane === 'chat' ? 'active' : ''}" data-action="mobile-pane" data-pane="chat">Conversa</button>
        <button type="button" role="tab" aria-selected="${state.mobileInboxPane === 'sheet'}" aria-controls="inbox-pane-sheet" tabindex="${state.mobileInboxPane === 'sheet' ? '0' : '-1'}" class="inbox-mobile-tab ${state.mobileInboxPane === 'sheet' ? 'active' : ''}" data-action="mobile-pane" data-pane="sheet">Ficha & DAJE</button>
      </div>
      <div class="inbox-layout">
        <!-- LEFT PANE: CONVERSATIONS & QUEUES -->
        <aside id="inbox-pane-list" class="inbox-pane ${state.mobileInboxPane === 'list' ? 'mobile-active' : ''}" aria-label="Fila de atendimentos">
          <div class="pane-header">
            <div class="pane-title-row">
              <h1 class="pane-title">Caixa de Entrada</h1>
              <button type="button" class="btn btn-xs" data-action="open-new-conv-modal" title="Simular chegada de novo cliente">${ICON.plus} Simular cliente</button>
            </div>
            <div class="search-box">
              ${ICON.search}
              <input type="search" class="input" id="inbox-search-input" aria-label="Buscar atendimentos por nome, telefone, ATD, PED ou DAJE" placeholder="Buscar nome, telefone, ATD, PED ou DAJE..." value="${escapeHtml(state.inboxSearch)}">
            </div>
            <div class="filter-pills" role="group" aria-label="Filtrar fila de atendimentos">
              ${filters.map(f => `<button type="button" class="filter-pill ${state.inboxFilter === f.id ? 'active' : ''}" aria-pressed="${state.inboxFilter === f.id}" data-action="inbox-filter" data-filter="${f.id}">${f.label}</button>`).join('')}
            </div>
            <div class="queue-scope-note">
              <span>${escapeHtml(scopeDesc)}</span>
              <span><strong>${list.length}</strong> exibido(s)</span>
            </div>
          </div>
          <div class="conv-list">
            ${list.length === 0
              ? `<div class="empty-state">
                   <div class="empty-state-title">Nenhum atendimento nesta visão</div>
                   <div>Altere os filtros ou simule a chegada de um novo contato.</div>
                 </div>`
              : list.map(c => renderConvListItem(c, selectedConv && selectedConv.id === c.id)).join('')
            }
          </div>
        </aside>

        <!-- CENTER PANE: CONVERSATION & COMPOSER -->
        <section id="inbox-pane-chat" class="inbox-pane chat-pane ${state.mobileInboxPane === 'chat' ? 'mobile-active' : ''}" aria-label="Conversa ativa">
          ${selectedConv ? renderChatPane(selectedConv) : `
            <div class="empty-state" style="margin:auto;">
              <div class="empty-state-title">Selecione uma conversa na fila</div>
              <div>Você verá o histórico completo, a identificação do remetente e os pedidos vinculados.</div>
            </div>
          `}
        </section>

        <!-- RIGHT PANE: CONTACT SHEET, ORDERS, DAJE & PROTESTO -->
        <aside id="inbox-pane-sheet" class="inbox-pane ${state.mobileInboxPane === 'sheet' ? 'mobile-active' : ''}" aria-label="Ficha do contato e pedidos">
          ${selectedConv ? renderRightSheet(selectedConv) : `
            <div class="empty-state" style="margin:auto;">
              <div>Nenhuma ficha selecionada.</div>
            </div>
          `}
        </aside>
      </div>
    `;
  }

  function renderConvListItem(c, isActive) {
    const owner = getUser(c.ownerId);
    const lastMsg = c.messages[c.messages.length - 1];
    const preview = lastMsg ? (lastMsg.kind === 'internal_note' ? '[Nota interna] ' + lastMsg.text : lastMsg.text) : '';
    const waitLong = c.status === 'queue' && waitMinutes(c.waitingSince) >= 30;
    const hasFailed = c.messages.some(m => m.status === 'failed');

    let statusBadge = '';
    if (c.status === 'closed') statusBadge = '<span class="badge">Encerrado</span>';
    else if (c.pendingTransfer) statusBadge = '<span class="badge badge-warn"><span class="badge-dot"></span>Transferência</span>';
    else if (c.status === 'queue') statusBadge = '<span class="badge badge-warn"><span class="badge-dot"></span>Na fila</span>';
    else if (c.status === 'waiting_client') statusBadge = '<span class="badge badge-info"><span class="badge-dot"></span>Aguard. cliente</span>';
    else statusBadge = '<span class="badge badge-ok"><span class="badge-dot"></span>Em atendimento</span>';

    return `
      <button type="button" class="conv-item ${isActive ? 'active' : ''}" data-action="select-conv" data-conv-id="${c.id}">
        <div class="conv-item-top">
          <span class="conv-item-name">${escapeHtml(c.contactName)}</span>
          <span class="conv-item-wait ${waitLong ? 'wait-long' : ''}">${c.status === 'queue' ? 'Espera ' + formatWait(c.waitingSince) : formatTime(c.lastActivityAt)}</span>
        </div>
        <div class="conv-item-preview">${escapeHtml(preview)}</div>
        <div class="conv-item-meta">
          <div class="conv-item-tags">
            <span class="badge">${escapeHtml(QUEUES[c.queueId].short)}</span>
            ${statusBadge}
            ${hasFailed ? '<span class="badge badge-err">Falha</span>' : ''}
          </div>
          <div style="display:flex; align-items:center; gap:5px;">
            <span style="font-size:11px; color:var(--text-muted);">${owner ? escapeHtml(owner.name.split(' ')[0]) : 'Sem resp.'}</span>
            ${c.unreadCount > 0 ? `<span class="unread-dot">${c.unreadCount}</span>` : ''}
          </div>
        </div>
      </button>
    `;
  }

  function renderChatPane(c) {
    const user = getCurrentUser();
    const owner = getUser(c.ownerId);
    const canClaim = canClaimConversation(user, c);
    const canSend = canSendWhatsapp(user, c);
    const orders = getConvOrders(c.id);
    const pt = c.pendingTransfer;
    const ptTo = pt ? getUser(pt.toUserId) : null;
    const ptFrom = pt ? getUser(pt.fromUserId) : null;
    const draftKey = `${user.id}:${c.id}`;
    const draftValue = state.drafts[draftKey] || '';

    const notices = []; let transferActions = "";
    if (c.sharedPhone) {
      notices.push(`
        <div class="chat-notice-bar chat-notice-warn">
          <span title="${escapeHtml(c.sharedPhoneNote)}">${ICON.alert} Telefone compartilhado. Confirme a identidade.</span>
          <button type="button" class="btn btn-xs" data-action="focus-sheet-ficha">Conferir pessoas</button>
        </div>
      `);
    }
    if (pt) {
      const canAct = user.id === pt.toUserId || user.permissions.supervision || user.permissions.admin;
      transferActions = `            ${canAct ? `<button type="button" class="btn btn-xs btn-ok" data-action="accept-transfer" data-conv-id="${c.id}">${ICON.check} Aceitar</button>` : ''}
            ${canAct ? `<button type="button" class="btn btn-xs btn-danger" data-action="open-refuse-transfer" data-conv-id="${c.id}">Recusar</button>` : ''}`;
      notices.push(`
        <div class="chat-notice-bar chat-notice-info">
          <div>
            <strong>Transferência pendente:</strong> ${escapeHtml(ptFrom ? ptFrom.name : '')} → <strong>${escapeHtml(ptTo ? ptTo.name : '')}</strong> (${escapeHtml(QUEUES[pt.targetQueueId].label)}).
            <div style="margin-top:4px;">${escapeHtml(pt.summary)}</div><div>Até o aceite, só ${escapeHtml(owner ? owner.name : "o responsável")} pode responder.</div>
          </div>

        </div>
      `);
    }

    return `
      <div class="chat-header">
        <div class="chat-header-main">
          <div>
            <div class="chat-contact-title">
              <h2 class="chat-contact-name">${escapeHtml(c.contactName)}</h2>
              <span class="badge badge-dark mono">${escapeHtml(c.ref)}</span>
              <span class="badge">${escapeHtml(QUEUES[c.queueId].label)}</span>
              ${orders.length > 0 ? `<span class="badge badge-info">${orders.length} pedido(s)</span>` : ''}
            </div>
            <div class="chat-contact-sub">
              <span class="mono">${escapeHtml(c.phone)}</span>
              <span>·</span>
              <span>Responsável ativo: <strong>${owner ? escapeHtml(owner.name) : 'Aguardando na fila (' + formatWait(c.waitingSince) + ')'}</strong></span>
              <span>·</span>
              <span>Bot: <strong>${c.botPaused ? 'Pausado' : 'Ativo'}</strong></span>
            </div>
          </div>
          <div class="chat-actions">${transferActions}
            ${canClaim ? `<button type="button" class="btn btn-sm btn-primary" data-action="claim-conv" data-conv-id="${c.id}">${ICON.check} Assumir atendimento</button>` : ''}
            ${c.status !== 'closed' && c.ownerId && user.permissions.transfer && (c.ownerId === user.id || user.permissions.supervision || user.permissions.admin)
              ? `<button type="button" class="btn btn-sm" data-action="open-transfer-modal" data-conv-id="${c.id}">${ICON.transfer} Transferir</button>`
              : ''}
            ${c.status !== 'closed' && c.ownerId && (c.ownerId === user.id || user.permissions.supervision || user.permissions.admin)
              ? `<button type="button" class="btn btn-sm" data-action="release-queue" data-conv-id="${c.id}">Devolver à fila</button>`
              : ''}
            ${c.status !== 'closed' && (c.ownerId === user.id || user.permissions.supervision || user.permissions.admin)
              ? `<button type="button" class="btn btn-sm btn-danger" data-action="open-close-modal" data-conv-id="${c.id}">Encerrar</button>`
              : ''}
            ${c.status === 'closed'
              ? `<button type="button" class="btn btn-sm btn-primary" data-action="reopen-conv" data-conv-id="${c.id}">Retomar atendimento</button>`
              : ''}
            <button type="button" class="btn btn-sm" data-action="open-sim-menu" data-conv-id="${c.id}" title="Simular eventos de WhatsApp">${ICON.bolt} Simular</button>
          </div>
        </div>

      </div>

      <div class="chat-messages" id="chat-messages-scroll">
        ${c.messages.map(m => renderMessageItem(m, c)).join('')}
        ${state.composerMode === 'whatsapp' && !canSend && !pt ? `
          <div class="composer-lock-banner">
            <span>
              ${c.status === 'closed'
                ? 'Atendimento encerrado. Clique em "Retomar atendimento" para enviar mensagens.'
                : owner
                  ? `Só <strong>${escapeHtml(owner.name)}</strong> pode responder. Para ajudar, use uma nota interna.`
                  : "Assuma o atendimento para pausar o bot e responder."}
            </span>

          </div>
        ` : ''}

        ${notices.join('')}
      </div>

      <div class="composer">
        <div class="composer-mode-bar">
          <div class="composer-tabs" role="group" aria-label="Canal de envio">
            <button type="button" class="composer-tab ${state.composerMode === 'whatsapp' ? 'active-wa' : ''}" aria-pressed="${state.composerMode === 'whatsapp'}" data-action="composer-mode" data-mode="whatsapp">
              WhatsApp institucional
            </button>
            <button type="button" class="composer-tab ${state.composerMode === 'note' ? 'active-note' : ''}" aria-pressed="${state.composerMode === 'note'}" data-action="composer-mode" data-mode="note">
              ${ICON.lock} Nota interna privada
            </button>
          </div>
          <div class="composer-channel-info">
            ${state.composerMode === 'whatsapp'
              ? `<label class="perm-check" title="Testa o bloqueio de envio quando a assinatura automática falha">
                   <input type="checkbox" data-action="toggle-sig-fail" ${state.simulateSignatureFailure ? 'checked' : ''}>
                   <span>Simular falha de assinatura</span>
                 </label>`
              : '<span>Visível apenas à equipe · Nunca enviada ao cliente</span>'}
          </div>
        </div>

        ${state.showQuickReplies && state.composerMode === 'whatsapp' ? `
          <div class="quick-replies-box">
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; color:var(--text-muted); padding:0 2px;">
              <strong>Modelos de resposta rápida</strong>
              <button type="button" class="btn btn-xs btn-ghost" data-action="toggle-quick-replies">Fechar</button>
            </div>
            ${state.quickReplies.map(qr => `
              <button type="button" class="quick-reply-item" data-action="insert-quick-reply" data-qr-id="${qr.id}">
                <div style="display:flex; justify-content:space-between; margin-bottom:2px;">
                  <strong>${escapeHtml(qr.title)}</strong>
                  <span class="badge">${escapeHtml(qr.category)}</span>
                </div>
                <div style="color:var(--text-secondary);">${escapeHtml(qr.text)}</div>
              </button>
            `).join('')}
          </div>
        ` : ''}

        <div class="composer-box ${state.composerMode === 'note' ? 'mode-note' : ''}">
          <div class="composer-sender-strip">
            ${state.composerMode === 'whatsapp'
              ? `<span><strong>Canal:</strong> WhatsApp oficial (simulado) · <strong>Remetente automático:</strong> ${escapeHtml(user.signature)}</span>
                 <span class="badge ${state.simulateSignatureFailure ? 'badge-err' : 'badge-ok'}">${state.simulateSignatureFailure ? 'Assinatura com falha' : 'Assinatura ativa'}</span>`
              : `<span>${ICON.lock} <strong>Nota privada da equipe</strong> · Autor: ${escapeHtml(user.name)} · Zero envio ao WhatsApp</span>`}
          </div>
          <textarea
            id="composer-textarea" rows="1"
            class="composer-textarea"
            aria-label="${state.composerMode === 'whatsapp' ? 'Resposta ao cliente no WhatsApp institucional' : 'Nota interna privada da equipe (não enviada ao WhatsApp)'}"
            placeholder="${state.composerMode === 'whatsapp' ? 'Escreva a resposta ao cliente (Ctrl+Enter para enviar)...' : 'Escreva uma observação interna para a equipe (nunca será enviada ao WhatsApp)...'}"
          >${escapeHtml(draftValue)}</textarea>
          <div class="composer-toolbar">
            <div class="composer-tools-left">
              ${state.composerMode === 'whatsapp' ? `
                <button type="button" class="btn btn-xs" data-action="toggle-quick-replies">${ICON.bolt} Respostas rápidas</button>
                <button type="button" class="btn btn-xs" data-action="send-sim-attachment" ${!canSend ? 'disabled' : ''}>${ICON.clip} Anexar PDF</button>
                <button type="button" class="btn btn-xs" data-action="send-sim-audio" ${!canSend ? 'disabled' : ''}>${ICON.mic} Enviar áudio</button>
              ` : '<span style="font-size:11px; color:var(--note-fg);">Notas internas ficam registradas na linha do tempo e na auditoria.</span>'}
            </div>
            <button type="button" class="btn btn-sm ${state.composerMode === 'whatsapp' ? 'btn-primary' : 'btn-warn'}" data-action="send-composer">
              ${state.composerMode === 'whatsapp' ? `${ICON.send} Enviar no WhatsApp` : `${ICON.lock} Salvar nota interna`}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderMessageItem(m, conv) {
    if (m.kind === 'system') {
      return `
        <div class="msg-row system">
          <div class="msg-system-pill">${escapeHtml(m.text)} · ${formatTime(m.time)}</div>
        </div>
      `;
    }

    if (m.kind === 'internal_note') {
      return `
        <div class="msg-row internal-note">
          <div class="msg-bubble">
            <div class="msg-signature">${ICON.lock} Nota interna privada · ${escapeHtml(m.senderName || 'Equipe')} <span class="badge badge-warn" style="margin-left:auto;">Não enviada ao WhatsApp</span></div>
            <div class="msg-body">${escapeHtml(m.text)}</div>
            <div class="msg-meta">${formatDateTime(m.time)}</div>
          </div>
        </div>
      `;
    }

    const isOut = m.kind === 'whatsapp_out' || m.kind === 'bot';
    const isBot = m.kind === 'bot';
    const user = getCurrentUser();

    let statusLabel = '';
    if (isOut) {
      if (m.status === 'read') statusLabel = 'Lida';
      else if (m.status === 'delivered') statusLabel = 'Entregue';
      else if (m.status === 'failed') statusLabel = 'Falha na entrega';
      else statusLabel = 'Enviada';
    }

    return `
      <div class="msg-row ${isOut ? 'outbound' : 'inbound'} ${isBot ? 'is-bot' : ''}">
        <div class="msg-bubble">
          ${isOut ? `<div class="msg-signature">${escapeHtml(m.signature || 'Assinatura não informada')}</div>` : `<div class="msg-signature" style="color:var(--text-secondary); opacity:1;">${escapeHtml(conv.contactName)} · WhatsApp</div>`}
          ${m.isAudio ? `
            <div class="msg-audio-box">
              <button type="button" class="btn btn-xs" data-action="play-audio-demo" data-msg-id="${m.id}" aria-label="Reproduzir áudio simulado (${escapeHtml(m.audioDuration || '0:18')})">▶ ${escapeHtml(m.audioDuration || '0:18')}</button>
              <div class="audio-wave" aria-hidden="true">
                <span style="height:8px"></span><span style="height:15px"></span><span style="height:11px"></span><span style="height:18px"></span><span style="height:13px"></span><span style="height:9px"></span><span style="height:16px"></span><span style="height:10px"></span>
              </div>
              <span style="font-size:11.5px; opacity:0.85;">Áudio simulado</span>
            </div>
          ` : ''}
          <div class="msg-body">${escapeHtml(m.text)}</div>
          ${m.attachment ? `
            <div class="msg-attachment">
              <span>${ICON.file} <strong>${escapeHtml(m.attachment.name)}</strong> (${escapeHtml(m.attachment.size || 'PDF')})</span>
              <button type="button" class="btn btn-xs" data-action="preview-attachment" data-name="${escapeHtml(m.attachment.name)}" ${!user.permissions.downloadAttachment ? 'disabled title="Perfil sem permissão de download de anexos"' : ''}>
                ${user.permissions.downloadAttachment ? 'Visualizar' : 'Bloqueado'}
              </button>
            </div>
          ` : ''}
          ${m.status === 'failed' ? `
            <div class="msg-failed-bar">
              <span>${ICON.alert} ${escapeHtml(m.errorReason || 'Falha de entrega. Reenvio automático desabilitado.')}</span>
              <button type="button" class="btn btn-xs btn-danger" data-action="manual-resend" data-conv-id="${conv.id}" data-msg-id="${m.id}">Conferir e reenviar</button>
            </div>
          ` : ''}
          <div class="msg-meta">
            <span>${formatTime(m.time)}</span>
            ${statusLabel ? `<span>· ${statusLabel}</span>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderRightSheet(c) {
    const orders = getConvOrders(c.id);
    const totalDajes = orders.reduce((acc, o) => acc + o.dajes.length, 0);
    const isProtesto = c.queueId === 'protesto' || orders.some(o => o.sector === 'Protesto');

    return `
      <div class="sheet-tabs" role="tablist" aria-label="Seções da ficha do atendimento">
        <button type="button" role="tab" aria-selected="${state.inboxSheetTab === 'ficha'}" aria-controls="sheet-tabpanel" tabindex="${state.inboxSheetTab === 'ficha' ? '0' : '-1'}" class="sheet-tab ${state.inboxSheetTab === 'ficha' ? 'active' : ''}" data-action="sheet-tab" data-tab="ficha">Ficha & Pedidos (${orders.length})</button>
        <button type="button" role="tab" aria-selected="${state.inboxSheetTab === 'daje'}" aria-controls="sheet-tabpanel" tabindex="${state.inboxSheetTab === 'daje' ? '0' : '-1'}" class="sheet-tab ${state.inboxSheetTab === 'daje' ? 'active' : ''}" data-action="sheet-tab" data-tab="daje">${isProtesto && totalDajes === 0 ? 'Protesto manual' : `DAJE (${totalDajes})`}</button>
        <button type="button" role="tab" aria-selected="${state.inboxSheetTab === 'historico'}" aria-controls="sheet-tabpanel" tabindex="${state.inboxSheetTab === 'historico' ? '0' : '-1'}" class="sheet-tab ${state.inboxSheetTab === 'historico' ? 'active' : ''}" data-action="sheet-tab" data-tab="historico">Histórico</button>
      </div>
      <div class="sheet-body" id="sheet-tabpanel" role="tabpanel">
        ${state.inboxSheetTab === 'ficha' ? renderSheetFichaTab(c, orders) : ''}
        ${state.inboxSheetTab === 'daje' ? renderSheetDajeProtestoTab(c, orders) : ''}
        ${state.inboxSheetTab === 'historico' ? renderSheetHistoryTab(c) : ''}
      </div>
    `;
  }

  function renderSheetFichaTab(c, orders) {
    return `
      <!-- Contato & Pessoas -->
      <div class="sheet-section">
        <div class="sheet-section-header">
          <span class="sheet-section-title">Contato & Pessoas vinculadas</span>
          <button type="button" class="btn btn-xs" data-action="open-add-person" data-conv-id="${c.id}">${ICON.plus} Pessoa</button>
        </div>
        <div style="font-size:12px; margin-bottom:8px;">
          <div><strong>Canal WhatsApp:</strong> <span class="mono">${escapeHtml(c.phone)}</span></div>
          <div style="color:var(--text-muted); font-size:11px; margin-top:2px;">O número sozinho não comprova identidade. Confira vínculo e autorização antes de dados restritos.</div>
        </div>
        ${c.persons.map(p => `
          <div class="person-row">
            <div style="min-width:0;">
              <div style="font-weight:600; font-size:12.5px;">${escapeHtml(p.name)}</div>
              <div style="font-size:11px; color:var(--text-muted);">${escapeHtml(p.relation)} · ${escapeHtml(p.docHint)}</div>
              <div style="margin-top:4px;">
                ${p.verified
                  ? `<span class="badge badge-ok">Identidade conferida</span> <span style="font-size:10.5px; color:var(--text-muted);">por ${escapeHtml(p.verifiedBy)}</span>`
                  : `<span class="badge badge-warn">Conferência pendente</span>`}
              </div>
            </div>
            <button type="button" class="btn btn-xs" data-action="toggle-person-verified" data-conv-id="${c.id}" data-person-id="${p.id}">
              ${p.verified ? 'Revalidar' : 'Confirmar'}
            </button>
          </div>
        `).join('')}

        <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-top:8px;">
          ${c.tags.map(t => `<span class="badge">${escapeHtml(t)}</span>`).join('')}
          <button type="button" class="btn btn-xs btn-ghost" data-action="open-add-tag" data-conv-id="${c.id}">+ Tag</button>
        </div>
      </div>

      <!-- Pedidos vinculados (Uma conversa, vários pedidos) -->
      <div class="sheet-section">
        <div class="sheet-section-header">
          <span class="sheet-section-title">Pedidos nesta conversa (${orders.length})</span>
          <button type="button" class="btn btn-xs btn-primary" data-action="open-new-order" data-conv-id="${c.id}">${ICON.plus} Novo pedido</button>
        </div>
        <div style="font-size:11px; color:var(--text-muted); margin-bottom:8px;">
          Cada referência (PED-...) é interna de atendimento — não substitui o protocolo oficial da serventia.
        </div>
        ${orders.length === 0
          ? '<div style="font-size:12px; color:var(--text-muted); padding:10px 0;">Nenhum pedido aberto ainda. Crie um pedido para acompanhar etapas, documentos e DAJE.</div>'
          : orders.map(o => renderOrderCard(o)).join('')
        }
      </div>
    `;
  }

  function renderOrderCard(o) {
    const owner = getUser(o.ownerId);
    const stages = STAGES_BY_SECTOR[o.sector] || STAGES_BY_SECTOR.Notas;
    const paidCount = o.dajes.filter(d => d.status === 'Pago (confirmado)').length;

    return `
      <div class="order-card">
        <div class="order-card-head">
          <div>
            <div class="order-ref">${escapeHtml(o.ref)} · ${escapeHtml(QUEUES[o.queueId].label)}</div>
            <div class="order-title">${escapeHtml(o.service)}</div>
          </div>
          <span class="badge ${o.waitingOn === 'cliente' ? 'badge-info' : 'badge-warn'}">
            ${o.waitingOn === 'cliente' ? 'Aguard. cliente' : 'Aguard. equipe'}
          </span>
        </div>

        <div style="font-size:11.5px; color:var(--text-secondary); margin-bottom:6px;">
          <strong>Partes:</strong> ${escapeHtml(o.parties)}
        </div>

        <div class="order-meta-grid">
          <div class="meta-kv">
            <span class="meta-k">Etapa atual</span>
            <select class="select" style="padding:3px 6px; font-size:11.5px; margin-top:2px;" aria-label="Etapa atual do pedido ${escapeHtml(o.ref)}" data-action="change-order-stage" data-order-id="${o.id}">
              ${stages.map(st => `<option value="${escapeHtml(st)}" ${st === o.stage ? 'selected' : ''}>${escapeHtml(st)}</option>`).join('')}
            </select>
          </div>
          <div class="meta-kv">
            <span class="meta-k">Responsável / Prazo</span>
            <span class="meta-v">${owner ? escapeHtml(owner.name.split(' ')[0]) : 'A definir'} · ${escapeHtml(o.dueDate || '—')}</span>
          </div>
        </div>

        <div style="font-size:11.5px; background:var(--bg-subtle); padding:6px 8px; border-radius:var(--radius-xs); margin-bottom:7px;">
          <strong>Próxima ação:</strong> ${escapeHtml(o.nextAction)}
        </div>

        ${o.sector === 'Notas' ? `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:11.5px; margin-bottom:6px;">
            <span>Viz Wise: <strong class="mono">${escapeHtml(o.vizWiseRef || 'Não vinculado')}</strong></span>
            <span>DAJE: <strong>${paidCount}/${o.dajes.length} pago(s)</strong></span>
          </div>
        ` : ''}

        ${o.checklist.length > 0 ? `
          <div style="margin:6px 0;">
            <div style="font-size:10.5px; font-weight:700; text-transform:uppercase; color:var(--text-muted); margin-bottom:3px;">Documentos & pendências</div>
            ${o.checklist.map(item => `
              <label class="checklist-item">
                <input type="checkbox" data-action="toggle-checklist" data-order-id="${o.id}" data-item-id="${item.id}" ${item.done ? 'checked' : ''}>
                <span style="${item.done ? 'text-decoration:line-through; color:var(--text-muted);' : ''}">${escapeHtml(item.text)} <em style="color:var(--text-muted);">(${escapeHtml(item.party)})</em></span>
              </label>
            `).join('')}
          </div>
        ` : ''}

        <div style="display:flex; gap:5px; flex-wrap:wrap; margin-top:8px;">
          <button type="button" class="btn btn-xs" data-action="toggle-order-waiting" data-order-id="${o.id}">Alternar aguardo</button>
          <button type="button" class="btn btn-xs" data-action="open-edit-order" data-order-id="${o.id}">Editar ação</button>
          <button type="button" class="btn btn-xs" data-action="open-add-checklist" data-order-id="${o.id}">+ Pendência</button>
          ${o.sector === 'Notas' ? `<button type="button" class="btn btn-xs" data-action="sheet-tab" data-tab="daje">Gerenciar DAJE</button>` : ''}
          ${o.sector === 'Protesto' ? `<button type="button" class="btn btn-xs" data-action="sheet-tab" data-tab="daje">Consulta manual</button>` : ''}
        </div>
      </div>
    `;
  }

  function renderSheetDajeProtestoTab(c, orders) {
    const notasOrders = orders.filter(o => o.sector === 'Notas');
    const protestoOrders = orders.filter(o => o.sector === 'Protesto');
    const parts = [];

    // DAJE Manual Section (Notas)
    if (notasOrders.length > 0 || c.queueId.startsWith('notas_')) {
      parts.push(`
        <div class="sheet-section">
          <div class="sheet-section-header">
            <span class="sheet-section-title">DAJE Manual — Notas</span>
            <button type="button" class="btn btn-xs" data-action="open-daje-shortcuts">${ICON.external} Fontes oficiais</button>
          </div>
          <div style="font-size:11.5px; color:var(--text-secondary); background:var(--bg-subtle); padding:8px; border-radius:var(--radius-sm); margin-bottom:10px; border:1px solid var(--border-hairline);">
            <strong>Regra do piloto:</strong> somente consulta manual de pagamento. Sem emissão, cobrança ou cálculo de emolumentos. Comprovante enviado no WhatsApp <strong>não</strong> confirma pagamento.
          </div>
          ${notasOrders.length === 0
            ? '<div style="font-size:12px; color:var(--text-muted);">Abra um pedido de Notas na aba Ficha para vincular guias DAJE.</div>'
            : notasOrders.map(o => {
                const paid = o.dajes.filter(d => d.status === 'Pago (confirmado)').length;
                const partialWarn = o.dajes.length > 1 && paid > 0 && paid < o.dajes.length;
                return `
                  <div style="border-top:1px solid var(--border-hairline); padding-top:10px; margin-top:8px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                      <div>
                        <div class="order-ref">${escapeHtml(o.ref)}</div>
                        <div style="font-weight:600; font-size:12.5px;">${escapeHtml(o.service)}</div>
                        <div style="font-size:11px; color:var(--text-muted);">Ref. Viz Wise: <strong class="mono">${escapeHtml(o.vizWiseRef || '—')}</strong></div>
                      </div>
                      <button type="button" class="btn btn-xs btn-primary" data-action="open-add-daje" data-order-id="${o.id}">${ICON.plus} Guia DAJE</button>
                    </div>
                    ${partialWarn ? `
                      <div class="chat-notice-bar chat-notice-warn" style="margin-bottom:8px; font-size:11px;">
                        <span>${ICON.alert} <strong>${paid} de ${o.dajes.length} guias pagas:</strong> uma guia paga não liquida as demais nem libera o ato automaticamente.</span>
                      </div>
                    ` : ''}
                    ${o.dajes.length === 0
                      ? '<div style="font-size:12px; color:var(--text-muted); margin-bottom:6px;">Nenhuma guia vinculada.</div>'
                      : o.dajes.map(d => `
                        <div class="daje-card">
                          <div class="daje-top">
                            <span class="daje-number">${escapeHtml(d.number)}</span>
                            <span class="badge ${dajeBadgeClass(d.status)}"><span class="badge-dot"></span>${escapeHtml(d.status)}</span>
                          </div>
                          <div class="daje-details">
                            <div><strong>Tipo:</strong> Conferência manual · <strong>Fonte:</strong> ${escapeHtml(d.source)}</div>
                            <div><strong>Última conferência:</strong> ${d.checkedAt ? `${formatDateTime(d.checkedAt)} (${escapeHtml(d.checkedBy)})` : 'Ainda não conferida'}</div>
                            ${d.lastConfirmedAt ? `<div style="color:var(--st-ok-fg);"><strong>Última confirmação preservada:</strong> ${formatDateTime(d.lastConfirmedAt)} (${escapeHtml(d.lastConfirmedBy)})</div>` : ''}
                            ${d.notes ? `<div><em>Obs.: ${escapeHtml(d.notes)}</em></div>` : ''}
                          </div>
                          <div style="display:flex; gap:5px; margin-top:7px; flex-wrap:wrap;">
                            <button type="button" class="btn btn-xs" data-action="copy-daje" data-daje="${escapeHtml(d.number)}">${ICON.copy} Copiar número</button>
                            <button type="button" class="btn btn-xs btn-primary" data-action="open-check-daje" data-order-id="${o.id}" data-daje-id="${d.id}">Registrar conferência</button>
                          </div>
                        </div>
                      `).join('')}
                  </div>
                `;
              }).join('')}
        </div>
      `);
    }

    // Protesto Manual Section
    if (protestoOrders.length > 0 || c.queueId === 'protesto') {
      parts.push(`
        <div class="sheet-section">
          <div class="sheet-section-header">
            <span class="sheet-section-title">Protesto — Consulta Manual</span>
            <span class="badge badge-info">Sem integração externa</span>
          </div>
          <div style="font-size:11.5px; color:var(--text-secondary); background:var(--bg-subtle); padding:8px; border-radius:var(--radius-sm); margin-bottom:10px; border:1px solid var(--border-hairline);">
            O setor de Protesto possui fila própria e consultas exclusivamente manuais. Registre referência, resultado, responsável, data e próxima ação.
          </div>
          ${protestoOrders.length === 0
            ? `<button type="button" class="btn btn-sm btn-primary btn-block" data-action="open-new-order" data-conv-id="${c.id}">Criar pedido de Protesto</button>`
            : protestoOrders.map(o => `
              <div style="margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                  <div>
                    <div class="order-ref">${escapeHtml(o.ref)}</div>
                    <strong style="font-size:12.5px;">${escapeHtml(o.service)}</strong>
                  </div>
                  <button type="button" class="btn btn-xs btn-primary" data-action="open-protesto-log" data-order-id="${o.id}">${ICON.plus} Registrar consulta</button>
                </div>
                ${o.protestoLogs.length === 0
                  ? '<div style="font-size:12px; color:var(--text-muted);">Nenhuma consulta manual registrada ainda.</div>'
                  : o.protestoLogs.map(pl => `
                    <div class="daje-card">
                      <div class="daje-top">
                        <span class="mono" style="font-weight:700;">${escapeHtml(pl.reference)}</span>
                        <span style="font-size:11px; color:var(--text-muted);">${formatDateTime(pl.date)}</span>
                      </div>
                      <div class="daje-details">
                        <div><strong>Resultado:</strong> ${escapeHtml(pl.result)}</div>
                        <div><strong>Responsável:</strong> ${escapeHtml(pl.responsible)}</div>
                        <div><strong>Próxima ação:</strong> ${escapeHtml(pl.nextAction)}</div>
                      </div>
                    </div>
                  `).join('')}
              </div>
            `).join('')}
        </div>
      `);
    }

    if (parts.length === 0) {
      parts.push(`
        <div class="sheet-section">
          <div class="sheet-section-title" style="margin-bottom:6px;">DAJE & Protesto</div>
          <p style="font-size:12px; color:var(--text-muted); margin:0 0 10px;">Este atendimento ainda está em Triagem. Crie um pedido de Notas ou Protesto para gerenciar guias DAJE ou registrar consulta manual de Protesto.</p>
          <button type="button" class="btn btn-sm btn-primary" data-action="open-new-order" data-conv-id="${c.id}">${ICON.plus} Abrir pedido</button>
        </div>
      `);
    }

    return parts.join('');
  }

  function renderSheetHistoryTab(c) {
    const relatedAudit = state.auditLog.filter(a => a.summary.includes(c.ref) || getConvOrders(c.id).some(o => a.summary.includes(o.ref)));
    return `
      <div class="sheet-section">
        <div class="sheet-section-header">
          <span class="sheet-section-title">Trilha de auditoria deste atendimento</span>
        </div>
        ${relatedAudit.length === 0
          ? '<div style="font-size:12px; color:var(--text-muted);">Sem eventos adicionais registrados ainda.</div>'
          : relatedAudit.map(a => `
            <div style="padding:7px 0; border-bottom:1px solid var(--border-hairline); font-size:12px;">
              <div style="display:flex; justify-content:space-between; gap:6px; margin-bottom:2px;">
                <strong>${escapeHtml(a.actorName)}</strong>
                <span style="font-size:11px; color:var(--text-muted);">${formatDateTime(a.time)}</span>
              </div>
              <div style="color:var(--text-secondary);">${escapeHtml(a.summary)}</div>
            </div>
          `).join('')}
      </div>
      <div class="sheet-section">
        <div class="sheet-section-title" style="margin-bottom:6px;">Privacidade & PWA no celular</div>
        <ul style="margin:0; padding-left:16px; font-size:11.5px; color:var(--text-secondary); display:flex; flex-direction:column; gap:5px;">
          <li>Notificações de tela bloqueada nunca exibem conteúdo ou nome de clientes.</li>
          <li>Anexos e documentos não ficam salvos offline no dispositivo.</li>
          <li>Histórico e autoria permanecem preservados mesmo em troca de turno ou desligamento.</li>
        </ul>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     12. VIEW 2: MINHA MESA
     ------------------------------------------------------------------------ */
  function renderDeskView() {
    const user = getCurrentUser();
    const myConvs = state.conversations.filter(c => c.ownerId === user.id && c.status !== 'closed');
    const queueConvs = state.conversations.filter(c => c.status === 'queue' && c.ownerId === null && canAccessQueue(user, c.queueId));
    const incomingTransfers = state.conversations.filter(c => c.pendingTransfer && c.pendingTransfer.toUserId === user.id);
    const waitingClient = state.conversations.filter(c => c.ownerId === user.id && c.status === 'waiting_client');
    const todayStr = '2026-12-28';
    const myOrders = state.orders.filter(o => o.ownerId === user.id && o.stage !== 'Entrega' && o.stage !== 'Orientação concluída');
    const dueTodayOrLate = myOrders.filter(o => o.dueDate && o.dueDate <= todayStr);

    return `
      <div class="page-view">
        <div class="page-container">
          <div class="page-header">
            <div>
              <h1 class="page-title">Minha mesa · ${escapeHtml(user.name)}</h1>
              <p class="page-desc">${escapeHtml(user.roleLabel)} · Assinatura: ${escapeHtml(user.signature)}</p>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn" data-action="nav-view" data-view="inbox">Ir para Caixa de Entrada</button>
              <button type="button" class="btn btn-primary" data-action="open-new-conv-modal">${ICON.plus} Simular cliente</button>
            </div>
          </div>

          <div class="kpi-grid">
            <div class="kpi-card">
              <span class="kpi-label">Fila habilitada</span>
              <span class="kpi-value">${queueConvs.length}</span>
              <span class="kpi-sub">Escolha manual disponível</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Meus atendimentos</span>
              <span class="kpi-value">${myConvs.length}</span>
              <span class="kpi-sub">Sob sua responsabilidade</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Transferências pendentes</span>
              <span class="kpi-value">${incomingTransfers.length}</span>
              <span class="kpi-sub">Aguardando seu aceite</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Aguardando cliente</span>
              <span class="kpi-value">${waitingClient.length}</span>
              <span class="kpi-sub">Retorno pendente da parte</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Retornos hoje / atrasados</span>
              <span class="kpi-value">${dueTodayOrLate.length}</span>
              <span class="kpi-sub">Pedidos vinculados a você</span>
            </div>
          </div>

          ${incomingTransfers.length > 0 ? `
            <div class="card" style="border-left:4px solid var(--st-warn-dot);">
              <h2 class="card-title">Transferências aguardando seu aceite</h2>
              <p class="card-subtitle">Enquanto você não aceitar, o remetente anterior continua responsável.</p>
              ${incomingTransfers.map(c => `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px; border:1px solid var(--border-hairline); border-radius:var(--radius-sm); margin-bottom:8px; flex-wrap:wrap;">
                  <div>
                    <strong>${escapeHtml(c.contactName)}</strong> <span class="badge mono">${escapeHtml(c.ref)}</span> <span class="badge">${escapeHtml(QUEUES[c.pendingTransfer.targetQueueId].label)}</span>
                    <div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">De ${escapeHtml(getUser(c.pendingTransfer.fromUserId)?.name || '')}: "${escapeHtml(c.pendingTransfer.summary)}"</div>
                  </div>
                  <div style="display:flex; gap:6px;">
                    <button type="button" class="btn btn-sm btn-ok" data-action="accept-transfer" data-conv-id="${c.id}">Aceitar</button>
                    <button type="button" class="btn btn-sm btn-danger" data-action="open-refuse-transfer" data-conv-id="${c.id}">Recusar</button>
                    <button type="button" class="btn btn-sm" data-action="jump-conv" data-conv-id="${c.id}">Abrir</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}

          <div class="grid-2">
            <div class="card">
              <h2 class="card-title">Fila habilitada para assumir</h2>
              <p class="card-subtitle">Sem distribuição automática — clique em Assumir quando puder atender.</p>
              ${queueConvs.length === 0
                ? '<div style="font-size:13px; color:var(--text-muted); padding:10px 0;">Nenhum atendimento aguardando nas suas filas.</div>'
                : queueConvs.map(c => `
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid var(--border-hairline);">
                    <div>
                      <div style="font-weight:600;">${escapeHtml(c.contactName)} <span class="badge">${escapeHtml(QUEUES[c.queueId].label)}</span></div>
                      <div style="font-size:12px; color:var(--text-muted);">${escapeHtml(c.ref)} · Aguardando ${formatWait(c.waitingSince)}</div>
                    </div>
                    <div style="display:flex; gap:6px;">
                      <button type="button" class="btn btn-xs btn-primary" data-action="claim-and-open" data-conv-id="${c.id}">Assumir</button>
                      <button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${c.id}">Ver</button>
                    </div>
                  </div>
                `).join('')}
            </div>

            <div class="card">
              <h2 class="card-title">Meus pedidos — Aguardando equipe vs. cliente</h2>
              <p class="card-subtitle">Visão clara de próxima ação e prazos (Entrega 2 — Rotina Notarial).</p>
              ${myOrders.length === 0
                ? '<div style="font-size:13px; color:var(--text-muted); padding:10px 0;">Nenhum pedido aberto sob sua responsabilidade.</div>'
                : myOrders.map(o => {
                    const late = o.dueDate && o.dueDate < todayStr;
                    return `
                      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; padding:10px 0; border-bottom:1px solid var(--border-hairline);">
                        <div>
                          <div style="font-weight:600;">${escapeHtml(o.service)} <span class="mono" style="font-size:11px; color:var(--text-muted);">${escapeHtml(o.ref)}</span></div>
                          <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${escapeHtml(o.nextAction)}</div>
                          <div style="display:flex; gap:5px; margin-top:5px; flex-wrap:wrap;">
                            <span class="badge">${escapeHtml(o.stage)}</span>
                            <span class="badge ${o.waitingOn === 'cliente' ? 'badge-info' : 'badge-warn'}">${o.waitingOn === 'cliente' ? 'Aguardando cliente' : 'Aguardando equipe'}</span>
                            <span class="badge ${late ? 'badge-err' : ''}">${late ? 'Atrasado · ' : 'Prazo · '}${escapeHtml(o.dueDate || '—')}</span>
                          </div>
                        </div>
                        <button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${o.convId}">Abrir</button>
                      </div>
                    `;
                  }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     13. VIEW 3: CLIENTES E PEDIDOS
     ------------------------------------------------------------------------ */
  function renderClientsView() {
    const user = getCurrentUser();
    const q = (state.clientsSearch || '').trim().toLowerCase();
    const visibleOrders = state.orders
      .filter(o => {
        const conv = getConv(o.convId);
        return conv && canAccessConversation(user, conv);
      })
      .filter(o => state.clientsSectorFilter === 'all' || o.sector === state.clientsSectorFilter)
      .filter(o => state.clientsWaitingFilter === 'all' || o.waitingOn === state.clientsWaitingFilter)
      .filter(o => {
        if (!q) return true;
        const conv = getConv(o.convId);
        return (
          o.ref.toLowerCase().includes(q) ||
          o.service.toLowerCase().includes(q) ||
          o.parties.toLowerCase().includes(q) ||
          o.nextAction.toLowerCase().includes(q) ||
          (o.vizWiseRef && o.vizWiseRef.toLowerCase().includes(q)) ||
          o.dajes.some(d => d.number.includes(q)) ||
          (conv && (conv.contactName.toLowerCase().includes(q) || conv.phone.toLowerCase().includes(q) || conv.ref.toLowerCase().includes(q)))
        );
      });

    return `
      <div class="page-view">
        <div class="page-container">
          <div class="page-header">
            <div>
              <h1 class="page-title">Clientes e pedidos</h1>
              <p class="page-desc">Busca unificada por nome, telefone, referência interna, Viz Wise ou número de DAJE.</p>
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn btn-primary" data-action="open-new-conv-modal">${ICON.plus} Novo atendimento fictício</button>
            </div>
          </div>

          <div class="card" style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <div class="search-box" style="flex:1; min-width:240px; margin-bottom:0;">
              ${ICON.search}
              <input type="search" class="input" id="clients-search-input" aria-label="Buscar clientes e pedidos por nome, telefone, referência, Viz Wise ou DAJE" placeholder="Buscar por nome, telefone, PED-..., ATD-..., Viz Wise ou DAJE..." value="${escapeHtml(state.clientsSearch)}">
            </div>
            <select class="select" style="width:auto;" aria-label="Filtrar pedidos por setor" data-action="clients-sector-filter">
              <option value="all" ${state.clientsSectorFilter === 'all' ? 'selected' : ''}>Todos os setores</option>
              <option value="Notas" ${state.clientsSectorFilter === 'Notas' ? 'selected' : ''}>Notas</option>
              <option value="Protesto" ${state.clientsSectorFilter === 'Protesto' ? 'selected' : ''}>Protesto</option>
              <option value="Triagem" ${state.clientsSectorFilter === 'Triagem' ? 'selected' : ''}>Triagem</option>
            </select>
            <select class="select" style="width:auto;" aria-label="Filtrar pedidos por tipo de aguardo" data-action="clients-waiting-filter">
              <option value="all" ${state.clientsWaitingFilter === 'all' ? 'selected' : ''}>Todos os aguardos</option>
              <option value="equipe" ${state.clientsWaitingFilter === 'equipe' ? 'selected' : ''}>Aguardando equipe</option>
              <option value="cliente" ${state.clientsWaitingFilter === 'cliente' ? 'selected' : ''}>Aguardando cliente</option>
            </select>
          </div>

          <div class="table-wrap" tabindex="0" role="region" aria-label="Tabela de clientes e pedidos">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Referência / Setor</th>
                  <th>Contato & Partes</th>
                  <th>Serviço & Etapa</th>
                  <th>DAJE / Protesto</th>
                  <th>Responsável & Próxima ação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                ${visibleOrders.length === 0
                  ? '<tr><td colspan="6" style="text-align:center; padding:28px; color:var(--text-muted);">Nenhum pedido encontrado com os filtros aplicados.</td></tr>'
                  : visibleOrders.map(o => {
                      const conv = getConv(o.convId);
                      const owner = getUser(o.ownerId);
                      const paid = o.dajes.filter(d => d.status === 'Pago (confirmado)').length;
                      return `
                        <tr>
                          <td>
                            <div class="mono" style="font-weight:700;">${escapeHtml(o.ref)}</div>
                            <span class="badge" style="margin-top:4px;">${escapeHtml(QUEUES[o.queueId].label)}</span>
                          </td>
                          <td>
                            <div style="font-weight:600;">${escapeHtml(conv ? conv.contactName : '—')}</div>
                            <div class="mono" style="font-size:11px; color:var(--text-muted);">${escapeHtml(conv ? conv.phone : '')}</div>
                            <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">${escapeHtml(o.parties)}</div>
                          </td>
                          <td>
                            <div style="font-weight:600;">${escapeHtml(o.service)}</div>
                            <div style="display:flex; gap:5px; margin-top:4px; flex-wrap:wrap;">
                              <span class="badge">${escapeHtml(o.stage)}</span>
                              <span class="badge ${o.waitingOn === 'cliente' ? 'badge-info' : 'badge-warn'}">${o.waitingOn === 'cliente' ? 'Aguard. cliente' : 'Aguard. equipe'}</span>
                            </div>
                          </td>
                          <td>
                            ${o.sector === 'Notas'
                              ? `<div style="font-size:12px;">${o.dajes.length > 0 ? `<strong>${paid}/${o.dajes.length}</strong> guia(s) paga(s)` : 'Sem DAJE'}</div>
                                 ${o.dajes.map(d => `<div class="mono" style="font-size:11px; color:var(--text-muted);">${escapeHtml(d.number)} (${escapeHtml(d.status)})</div>`).join('')}`
                              : o.sector === 'Protesto'
                                ? `<span class="badge badge-info">${o.protestoLogs.length} consulta(s) manual(is)</span>`
                                : '<span style="font-size:12px; color:var(--text-muted);">Triagem</span>'}
                          </td>
                          <td>
                            <div style="font-size:12px; font-weight:600;">${owner ? escapeHtml(owner.name) : 'Não atribuído'} · <span style="font-weight:400; color:var(--text-muted);">Prazo ${escapeHtml(o.dueDate || '—')}</span></div>
                            <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${escapeHtml(o.nextAction)}</div>
                          </td>
                          <td>
                            <div style="display:flex; gap:5px;">
                              <button type="button" class="btn btn-xs btn-primary" data-action="jump-conv" data-conv-id="${o.convId}">Conversa</button>
                              <button type="button" class="btn btn-xs" data-action="open-edit-order" data-order-id="${o.id}">Editar</button>
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     14. VIEW 4: EQUIPE (SEPARATE INTERNAL TEAM CHAT)
     ------------------------------------------------------------------------ */
  function getOrCreateDmChannel(userAId, userBId) {
    const sorted = [userAId, userBId].sort();
    const id = `dm_${sorted[0]}_${sorted[1]}`;
    let ch = state.teamChannels.find(c => c.id === id);
    if (!ch) {
      const other = getUser(userBId);
      ch = {
        id,
        type: 'dm',
        members: sorted,
        name: other ? other.name : 'Conversa direta',
        desc: 'Mensagem direta interna entre colegas (nunca vai ao WhatsApp)',
        messages: []
      };
      state.teamChannels.push(ch);
      persist();
    }
    return ch;
  }

  function selectedTeamChannel() {
    return state.teamChannels.find(c => c.id === state.selectedTeamChannelId &&
      (c.type === 'sector' || (c.type === 'dm' && c.members?.includes(state.currentUserId))));
  }

  function renderTeamView() {
    const user = getCurrentUser();
    const sectorChannels = state.teamChannels.filter(c => c.type === 'sector');
    const activeCh = selectedTeamChannel() || sectorChannels[0];
    state.selectedTeamChannelId = activeCh.id;

    let activeTitle = activeCh.name;
    if (activeCh.type === 'dm' && activeCh.members) {
      const otherId = activeCh.members.find(id => id !== user.id) || user.id;
      const other = getUser(otherId);
      activeTitle = other ? `Direto · ${other.name}` : activeCh.name;
    }

    return `
      <div class="team-layout">
        <aside class="team-sidebar">
          <div>
            <div class="team-section-label">Canais por setor</div>
            ${sectorChannels.map(ch => `
              <button type="button" class="team-channel-btn ${ch.id === activeCh.id ? 'active' : ''}" data-action="select-team-channel" data-channel-id="${ch.id}">
                <span>${escapeHtml(ch.name)}</span>
                <span style="font-size:11px; opacity:0.75;">${ch.messages.length}</span>
              </button>
            `).join('')}
          </div>
          <div>
            <div class="team-section-label">Conversas individuais (Equipe)</div>
            ${state.users.filter(u => u.id !== user.id).map(u => {
              const sorted = [user.id, u.id].sort();
              const dmId = `dm_${sorted[0]}_${sorted[1]}`;
              const isAct = activeCh.id === dmId;
              return `
                <button type="button" class="team-channel-btn ${isAct ? 'active' : ''}" data-action="open-team-dm" data-user-id="${u.id}">
                  <span style="display:flex; align-items:center; gap:7px; min-width:0;">
                    <span class="badge-dot" style="background:${!u.active ? '#b91c1c' : u.availability === 'online' ? '#15803d' : '#b45309'};"></span>
                    <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(u.name)}</span>
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </aside>

        <section class="team-main">
          <div class="pane-header" style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <div>
              <h1 class="pane-title">${escapeHtml(activeTitle)}</h1>
              <div style="font-size:12px; color:var(--text-muted);">${escapeHtml(activeCh.desc)}</div>
            </div>
            <span class="badge badge-dark">${ICON.lock} Chat interno · Separado do WhatsApp</span>
          </div>

          <div class="team-banner">
            <span><strong>Isolamento garantido:</strong> mensagens aqui nunca geram eventos de envio ao WhatsApp. Use @menções e vincule pedidos.</span>
            <span class="mono" style="font-size:11px;">Eventos internos: ${state.metrics.teamMessagesCreated} · Notas: ${state.metrics.internalNotesCreated}</span>
          </div>

          <div class="team-messages" id="team-messages-scroll">
            ${activeCh.messages.length === 0
              ? '<div class="empty-state"><div class="empty-state-title">Canal interno pronto</div><div>Envie uma mensagem para alinhar com a equipe ou vincular um pedido.</div></div>'
              : activeCh.messages.map(m => {
                  const sender = getUser(m.senderId);
                  const linkedOrder = m.orderRef ? state.orders.find(o => o.ref === m.orderRef) : null;
                  return `
                    <div class="team-msg">
                      <span class="avatar-circle avatar-dark">${initials(sender ? sender.name : '?')}</span>
                      <div class="team-msg-body">
                        <div class="team-msg-head">
                          <strong>${escapeHtml(sender ? sender.name : 'Equipe')}</strong>
                          <span style="font-size:11px; color:var(--text-muted);">${escapeHtml(sender ? sender.roleLabel : '')}</span>
                          <span style="font-size:11px; color:var(--text-muted); margin-left:auto;">${formatDateTime(m.time)}</span>
                        </div>
                        <div class="msg-body">${escapeHtml(m.text)}</div>
                        ${linkedOrder ? `
                          <div style="margin-top:7px;">
                            <button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${linkedOrder.convId}">
                              ${ICON.file} Abrir pedido ${escapeHtml(linkedOrder.ref)} (${escapeHtml(linkedOrder.service)})
                            </button>
                          </div>
                        ` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
          </div>

          <form id="team-chat-form" class="composer">
            <div style="display:flex; gap:8px; margin-bottom:8px; flex-wrap:wrap; align-items:center;">
              <select id="team-order-link" class="select" style="width:auto; max-width:280px; font-size:12px;" aria-label="Vincular mensagem interna a um pedido">
                <option value="">Vincular a pedido (opcional)...</option>
                ${state.orders.map(o => `<option value="${escapeHtml(o.ref)}">${escapeHtml(o.ref)} — ${escapeHtml(o.service)}</option>`).join('')}
              </select>
              <select id="team-mention-select" class="select" style="width:auto; font-size:12px;" aria-label="Inserir menção a colega da equipe" data-action="insert-team-mention">
                <option value="">+ Inserir @menção...</option>
                ${state.users.map(u => `<option value="@${escapeHtml(u.name)}">@${escapeHtml(u.name)}</option>`).join('')}
              </select>
            </div>
            <div style="display:flex; gap:8px;">
              <input id="team-msg-input" type="text" class="input" aria-label="Mensagem no chat interno da equipe (${escapeHtml(activeTitle)})" placeholder="Escreva no chat interno da equipe (${escapeHtml(activeTitle)})..." required>
              <button type="submit" class="btn btn-primary">${ICON.send} Enviar interno</button>
            </div>
          </form>
        </section>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     15. VIEW 5: SUPERVISÃO
     ------------------------------------------------------------------------ */
  function renderSupervisionView() {
    const user = getCurrentUser();
    if (!user.permissions.supervision && !user.permissions.admin) {
      return `
        <div class="page-view">
          <div class="page-container">
            <div class="card empty-state">
              <div class="empty-state-title">Acesso restrito à Supervisão</div>
              <p style="max-width:460px; margin:0;">Seu perfil atual (<strong>${escapeHtml(user.name)} — ${escapeHtml(user.roleLabel)}</strong>) não possui acesso ao painel de Supervisão. Alterne para <strong>Henrique Vasconcelos</strong> ou <strong>Cláudia Nogueira</strong> (ou ative a liberação geral) para testar esta tela.</p>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn btn-primary" data-action="switch-profile" data-user-id="claudia">Entrar como Cláudia (Substituta)</button>
                <button type="button" class="btn" data-action="switch-profile" data-user-id="henrique">Entrar como Henrique</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const queued = state.conversations.filter(c => c.status === 'queue');
    const oldestWaitMin = queued.reduce((max, c) => Math.max(max, waitMinutes(c.waitingSince)), 0);
    const pendingTransfers = state.conversations.filter(c => c.pendingTransfer);
    const failedMsgs = state.conversations.reduce((acc, c) => acc + c.messages.filter(m => m.status === 'failed').length, 0);
    const absentUsers = state.users.filter(u => !u.active || u.availability !== 'online');
    const alerts = getOperationalAlerts();

    return `
      <div class="page-view">
        <div class="page-container">
          <div class="page-header">
            <div>
              <h1 class="page-title">Supervisão operacional</h1>
              <p class="page-desc">Monitoramento de filas por setor, espera mais longa, transferências sem aceite, falhas e redistribuição.</p>
            </div>
          </div>

          <div class="kpi-grid">
            <div class="kpi-card">
              <span class="kpi-label">Espera mais antiga</span>
              <span class="kpi-value">${queued.length ? oldestWaitMin + ' min' : '0 min'}</span>
              <span class="kpi-sub">${queued.length} conversa(s) aguardando na fila</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Transferências sem aceite</span>
              <span class="kpi-value">${pendingTransfers.length}</span>
              <span class="kpi-sub">Responsável anterior mantido até aceite</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Mensagens com falha</span>
              <span class="kpi-value">${failedMsgs}</span>
              <span class="kpi-sub">Conferência manual obrigatória</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Ausentes / Desativados</span>
              <span class="kpi-value">${absentUsers.length} / ${state.users.length}</span>
              <span class="kpi-sub">Disponibilidade da equipe</span>
            </div>
          </div>

          <!-- Alerts & Queue Breakdown -->
          <div class="grid-2">
            <div class="card">
              <h2 class="card-title">Alertas da supervisão (${alerts.length})</h2>
              <p class="card-subtitle">Falta de atendente por setor, espera longa, transferência parada e falhas de envio.</p>
              ${alerts.length === 0
                ? '<div class="badge badge-ok">Operação sem alertas críticos no momento.</div>'
                : alerts.map(a => `
                  <div class="chat-notice-bar chat-notice-${a.level}" style="margin-bottom:8px;">
                    <div>
                      <strong>${escapeHtml(a.title)}</strong>
                      <div style="font-size:11.5px; margin-top:2px;">${escapeHtml(a.detail)}</div>
                    </div>
                    ${a.convId ? `<button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${a.convId}">Abrir</button>` : ''}
                  </div>
                `).join('')}
            </div>

            <div class="card">
              <h2 class="card-title">Filas por setor & cobertura</h2>
              <p class="card-subtitle">Verifique rapidamente onde há fila sem cobertura online.</p>
              <div class="table-wrap" tabindex="0" role="region" aria-label="Tabela de filas por setor e cobertura">
                <table class="data-table">
                  <thead>
                    <tr><th>Fila</th><th>Na fila</th><th>Em curso</th><th>Online</th></tr>
                  </thead>
                  <tbody>
                    ${ALL_QUEUE_IDS.map(qid => {
                      const inQ = state.conversations.filter(c => c.queueId === qid && c.status === 'queue').length;
                      const inP = state.conversations.filter(c => c.queueId === qid && (c.status === 'in_progress' || c.status === 'waiting_client')).length;
                      const online = state.users.filter(u => u.active && u.availability === 'online' && canAccessQueue(u, qid)).length;
                      return `
                        <tr>
                          <td><strong>${escapeHtml(QUEUES[qid].label)}</strong></td>
                          <td>${inQ > 0 ? `<span class="badge badge-warn">${inQ}</span>` : '0'}</td>
                          <td>${inP}</td>
                          <td><span class="badge ${online === 0 ? 'badge-err' : 'badge-ok'}">${online} online</span></td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- Redistribution Table -->
          <div class="card">
            <h2 class="card-title">Redistribuição manual de atendimentos abertos</h2>
            <p class="card-subtitle">A supervisão pode redistribuir atendimentos ou destravar transferências paradas com registro em auditoria.</p>
            <div class="table-wrap" tabindex="0" role="region" aria-label="Tabela de redistribuição manual de atendimentos">
              <table class="data-table">
                <thead>
                  <tr><th>Referência</th><th>Contato</th><th>Fila</th><th>Situação</th><th>Responsável</th><th>Ação</th></tr>
                </thead>
                <tbody>
                  ${state.conversations.filter(c => c.status !== 'closed').map(c => {
                    const owner = getUser(c.ownerId);
                    return `
                      <tr>
                        <td class="mono">${escapeHtml(c.ref)}</td>
                        <td><strong>${escapeHtml(c.contactName)}</strong></td>
                        <td>${escapeHtml(QUEUES[c.queueId].label)}</td>
                        <td>
                          ${c.pendingTransfer
                            ? `<span class="badge badge-warn">Transf. → ${escapeHtml(getUser(c.pendingTransfer.toUserId)?.name.split(' ')[0] || '')}</span>`
                            : c.status === 'queue'
                              ? `<span class="badge badge-warn">Na fila (${formatWait(c.waitingSince)})</span>`
                              : '<span class="badge badge-ok">Em curso</span>'}
                        </td>
                        <td>${owner ? escapeHtml(owner.name) : 'Sem responsável'}</td>
                        <td>
                          <div style="display:flex; gap:6px;">
                            <button type="button" class="btn btn-xs" data-action="open-redistribute-modal" data-conv-id="${c.id}">Redistribuir</button>
                            <button type="button" class="btn btn-xs" data-action="jump-conv" data-conv-id="${c.id}">Abrir</button>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- Pilot Verification Scenarios (Section 7 of Plan) -->
          <div class="card">
            <h2 class="card-title">Simulador de cenários de validação do piloto (Seção 7 do plano)</h2>
            <p class="card-subtitle">Teste rapidamente as regras críticas descritas no Plano CRM Casa Nova com dados fictícios.</p>
            <div class="grid-3">
              <div class="sheet-section">
                <strong style="display:block; margin-bottom:4px;">1. Disputa simultânea de aceite</strong>
                <p style="font-size:12px; color:var(--text-muted); margin:0 0 10px;">Dois escreventes tentam assumir ao mesmo tempo; apenas o primeiro consegue responder.</p>
                <button type="button" class="btn btn-sm btn-block" data-action="sim-concurrent-claim">Executar simulação</button>
              </div>
              <div class="sheet-section">
                <strong style="display:block; margin-bottom:4px;">2. Cliente escolhe Protesto no bot</strong>
                <p style="font-size:12px; color:var(--text-muted); margin:0 0 10px;">Cria atendimento na fila própria de Protesto e pedido com registro manual (sem sistema externo).</p>
                <button type="button" class="btn btn-sm btn-block" data-action="sim-protesto-arrival">Criar atendimento Protesto</button>
              </div>
              <div class="sheet-section">
                <strong style="display:block; margin-bottom:4px;">3. Mensagem repetida do provedor</strong>
                <p style="font-size:12px; color:var(--text-muted); margin:0 0 10px;">Simula webhook duplicado na conversa ativa e comprova deduplicação sem reiniciar o bot.</p>
                <button type="button" class="btn btn-sm btn-block" data-action="sim-dup-webhook">Testar deduplicação</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     16. VIEW 6: ADMINISTRAÇÃO
     ------------------------------------------------------------------------ */
  function renderAdminView() {
    const user = getCurrentUser();
    if (!user.permissions.admin && !user.permissions.managePermissions) {
      return `
        <div class="page-view">
          <div class="page-container">
            <div class="card empty-state">
              <div class="empty-state-title">Acesso restrito à Administração</div>
              <p style="max-width:480px; margin:0;">Seu perfil atual (<strong>${escapeHtml(user.name)} — ${escapeHtml(user.roleLabel)}</strong>) não tem permissão de administração. Alterne para <strong>Henrique Vasconcelos (Superadministrador)</strong> para gerenciar contas, assinaturas e a liberação geral reversível.</p>
              <button type="button" class="btn btn-primary" data-action="switch-profile" data-user-id="henrique">Alternar para Henrique Vasconcelos</button>
            </div>
          </div>
        </div>
      `;
    }

    const tabs = [
      { id: 'permissions', label: 'Permissões & Liberação Geral' },
      { id: 'users', label: 'Contas & Assinaturas (6)' },
      { id: 'hours', label: 'Horários, Feriados & Bot' },
      { id: 'templates', label: 'Modelos de Resposta' },
      { id: 'audit', label: `Auditoria & Segurança (${state.auditLog.length})` }
    ];

    return `
      <div class="page-view">
        <div class="page-container">
          <div class="page-header">
            <div>
              <h1 class="page-title">Administração & Governança</h1>
              <p class="page-desc">Controle granular de Henrique, liberação geral reversível, contas individuais, bot e trilha de auditoria.</p>
            </div>
          </div>

          <div class="subtabs" role="tablist" aria-label="Seções da administração">
            ${tabs.map(t => `<button type="button" role="tab" aria-selected="${state.adminTab === t.id}" tabindex="${state.adminTab === t.id ? '0' : '-1'}" class="subtab ${state.adminTab === t.id ? 'active' : ''}" data-action="admin-tab" data-tab="${t.id}">${t.label}</button>`).join('')}
          </div>

          ${state.adminTab === 'permissions' ? renderAdminPermissionsTab() : ''}
          ${state.adminTab === 'users' ? renderAdminUsersTab() : ''}
          ${state.adminTab === 'hours' ? renderAdminHoursTab() : ''}
          ${state.adminTab === 'templates' ? renderAdminTemplatesTab() : ''}
          ${state.adminTab === 'audit' ? renderAdminAuditTab() : ''}
        </div>
      </div>
    `;
  }

  function renderAdminPermissionsTab() {
    const gu = state.globalUnlock;
    return `
      <!-- Liberação Geral Reversível (Henrique) -->
      <div class="unlock-hero ${gu.active ? 'is-active' : ''}">
        <div style="flex:1; min-width:260px;">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
            <span class="badge ${gu.active ? 'badge-warn' : 'badge-dark'}">${gu.active ? 'LIBERAÇÃO GERAL ATIVA' : 'DESATIVADA POR PADRÃO'}</span>
            <span style="font-size:12px; color:var(--text-muted);">Controle exclusivo de permissões com reversão integral</span>
          </div>
          <h2 class="card-title" style="margin-bottom:6px;">Liberar todas as funções para todos</h2>
          <p style="font-size:13px; color:var(--text-secondary); margin:0 0 8px;">
            Quando ativada, todas as contas ativas passam a ter acesso a <strong>Administração, Permissões, Exportações, Supervisão, Download de anexos, Transferência e filas de Notas + Protesto + Triagem</strong>.
            As contas individuais, a autoria das mensagens e pelo menos uma conta de superadministrador são sempre preservadas.
          </p>
          ${gu.active ? `
            <div style="font-size:12px; color:var(--st-warn-fg);">
              <strong>Ativada por:</strong> ${escapeHtml(gu.activatedBy)} · <strong>Data/hora:</strong> ${formatDateTime(gu.activatedAt)} · <strong>Alcance:</strong> ${escapeHtml(gu.scope)}
            </div>
          ` : `
            <div style="font-size:12px; color:var(--text-muted);">
              Antes de ativar, o sistema exibe todos os direitos afetados, exige confirmação e grava um snapshot para reversão imediata.
            </div>
          `}
        </div>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${gu.active
            ? `<button type="button" class="btn btn-warn" data-action="confirm-revert-unlock">${ICON.refresh} Reverter para permissões anteriores</button>`
            : `<button type="button" class="btn btn-primary" data-action="confirm-global-unlock">${ICON.unlock} Liberar todas as funções para todos</button>`}
        </div>
      </div>

      <!-- Quick Sector Grants -->
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
          <div>
            <h3 class="card-title">Permissões cumulativas por usuário e especialidade</h3>
            <p class="card-subtitle" style="margin-bottom:0;">Libere ou retire filas e capacidades individualmente ou por setor.</p>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn btn-xs" data-action="sector-grant" data-sector="notas">Liberar Notas para escreventes</button>
            <button type="button" class="btn btn-xs" data-action="sector-grant" data-sector="protesto">Liberar Protesto para escreventes</button>
          </div>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Tabela de permissões por usuário e especialidade">
          <table class="data-table">
            <thead>
              <tr>
                <th>Funcionário</th>
                <th>Filas / Especialidades</th>
                <th>Capacidades operacionais</th>
              </tr>
            </thead>
            <tbody>
              ${state.users.map(u => `
                <tr>
                  <td>
                    <div style="font-weight:600;">${escapeHtml(u.name)}</div>
                    <div style="font-size:11.5px; color:var(--text-muted);">${escapeHtml(u.roleLabel)} ${!u.active ? '· Desativada' : ''}</div>
                  </td>
                  <td>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                      ${ALL_QUEUE_IDS.map(qid => `
                        <label class="perm-check">
                          <input type="checkbox" data-action="toggle-user-specialty" data-user-id="${u.id}" data-queue-id="${qid}" ${u.specialties.includes(qid) ? 'checked' : ''} ${!u.active ? 'disabled' : ''}>
                          <span>${escapeHtml(QUEUES[qid].short)}</span>
                        </label>
                      `).join('')}
                    </div>
                  </td>
                  <td>
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                      ${[
                        ['replyWhatsapp', 'Responder WA'],
                        ['transfer', 'Transferir'],
                        ['downloadAttachment', 'Download'],
                        ['exportData', 'Exportar'],
                        ['supervision', 'Supervisão'],
                        ['admin', 'Admin'],
                        ['managePermissions', 'Permissões'],
                        ['allSectors', 'Todos setores']
                      ].map(([k, lbl]) => `
                        <label class="perm-check">
                          <input type="checkbox" data-action="toggle-user-perm" data-user-id="${u.id}" data-perm="${k}" ${u.permissions[k] ? 'checked' : ''} ${!u.active ? 'disabled' : ''}>
                          <span>${lbl}</span>
                        </label>
                      `).join('')}
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      ${gu.history && gu.history.length > 0 ? `
        <div class="card">
          <h3 class="card-title">Histórico de liberações gerais e reversões</h3>
          ${gu.history.map(h => `
            <div style="padding:8px 0; border-bottom:1px solid var(--border-hairline); font-size:12.5px; display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap;">
              <div>
                <span class="badge ${h.action === 'ativacao' ? 'badge-warn' : 'badge-ok'}">${h.action === 'ativacao' ? 'Ativação' : 'Reversão'}</span>
                <strong style="margin-left:6px;">${escapeHtml(h.actorName)}</strong> — ${escapeHtml(h.scope)}
              </div>
              <span style="color:var(--text-muted);">${formatDateTime(h.at)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;
  }

  function renderAdminUsersTab() {
    return `
      <div class="card">
        <h2 class="card-title">Contas individuais e assinaturas (6 funcionários)</h2>
        <p class="card-subtitle">Desativar uma conta encerra sessões, encaminha pendências à fila/supervisão e preserva a autoria histórica.</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Tabela de contas individuais e assinaturas">
          <table class="data-table">
            <thead>
              <tr><th>Funcionário</th><th>Cargo</th><th>Assinatura automática no WhatsApp</th><th>Disponibilidade</th><th>Status</th><th>Ações</th></tr>
            </thead>
            <tbody>
              ${state.users.map(u => `
                <tr>
                  <td>
                    <div style="font-weight:600;">${escapeHtml(u.name)}</div>
                    <div class="mono" style="font-size:11px; color:var(--text-muted);">${escapeHtml(u.email)}</div>
                  </td>
                  <td>${escapeHtml(u.roleLabel)}</td>
                  <td><span class="mono" style="font-size:12px;">${escapeHtml(u.signature)}</span></td>
                  <td>
                    <select class="select" style="width:auto; padding:4px 8px; font-size:12px;" aria-label="Disponibilidade de ${escapeHtml(u.name)}" data-action="change-user-availability" data-user-id="${u.id}" ${!u.active ? 'disabled' : ''}>
                      <option value="online" ${u.availability === 'online' ? 'selected' : ''}>Online</option>
                      <option value="ausente" ${u.availability === 'ausente' ? 'selected' : ''}>Ausente</option>
                      <option value="offline" ${u.availability === 'offline' ? 'selected' : ''}>Offline</option>
                    </select>
                  </td>
                  <td>
                    <span class="badge ${u.active ? 'badge-ok' : 'badge-err'}">${u.active ? 'Ativa' : 'Desativada'}</span>
                  </td>
                  <td>
                    <div style="display:flex; gap:6px;">
                      <button type="button" class="btn btn-xs" data-action="open-edit-signature" data-user-id="${u.id}">Assinatura</button>
                      <button type="button" class="btn btn-xs ${u.active ? 'btn-danger' : 'btn-ok'}" data-action="toggle-user-active" data-user-id="${u.id}">
                        ${u.active ? 'Desativar' : 'Reativar'}
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderAdminHoursTab() {
    return `
      <div class="grid-2">
        <div class="card">
          <h2 class="card-title">Expediente e comportamento do bot</h2>
          <p class="card-subtitle">Bot por regras limitado a informações aprovadas e encaminhamento (sem promessa jurídica, prazo ou valor).</p>
          <form id="admin-hours-form">
            <div class="field">
              <label class="field-label" for="cfg-hours">Horário de atendimento informado pelo bot</label>
              <input id="cfg-hours" class="input" type="text" value="${escapeHtml(state.settings.hoursLabel)}">
            </div>
            <div class="field">
              <label class="field-label" for="cfg-greeting">Saudação inicial e aviso de privacidade</label>
              <textarea id="cfg-greeting" class="textarea">${escapeHtml(state.settings.botGreeting)}</textarea>
            </div>
            <div class="field">
              <label class="field-label" for="cfg-menu-notas">Opções do menu Notas (a validar)</label>
              <textarea id="cfg-menu-notas" class="textarea" style="min-height:56px;">${escapeHtml(state.settings.botMenuNotas)}</textarea>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <label class="perm-check">
                <input type="checkbox" data-action="toggle-after-hours" ${state.settings.afterHoursSimulated ? 'checked' : ''}>
                <span>Simular atendimento fora do expediente</span>
              </label>
              <button type="submit" class="btn btn-primary btn-sm">Salvar configurações</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <div>
              <h2 class="card-title">Feriados locais (Casa Nova – BA)</h2>
              <p class="card-subtitle" style="margin-bottom:0;">O bot utiliza a agenda para informar o próximo período útil.</p>
            </div>
          </div>
          <div style="margin-bottom:12px;">
            ${state.settings.holidays.map(h => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid var(--border-hairline); font-size:13px;">
                <div><strong class="mono">${escapeHtml(h.date)}</strong> · ${escapeHtml(h.label)}</div>
                <button type="button" class="btn btn-xs btn-danger" data-action="delete-holiday" data-id="${h.id}">Remover</button>
              </div>
            `).join('')}
          </div>
          <form id="admin-holiday-form" style="display:flex; gap:8px; flex-wrap:wrap;">
            <input id="hol-date" type="date" class="input" style="width:150px;" aria-label="Data do feriado local" required>
            <input id="hol-label" type="text" class="input" style="flex:1; min-width:160px;" aria-label="Descrição do feriado local" placeholder="Descrição do feriado local" required>
            <button type="submit" class="btn btn-sm btn-primary">Adicionar</button>
          </form>
        </div>
      </div>
    `;
  }

  function renderAdminTemplatesTab() {
    return `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px; flex-wrap:wrap;">
          <div>
            <h2 class="card-title">Modelos de resposta rápida</h2>
            <p class="card-subtitle" style="margin-bottom:0;">Disponíveis diretamente no compositor da Caixa de Entrada.</p>
          </div>
          <button type="button" class="btn btn-sm btn-primary" data-action="open-new-template">${ICON.plus} Novo modelo</button>
        </div>
        <div class="grid-2">
          ${state.quickReplies.map(qr => `
            <div class="sheet-section">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:6px;">
                <div>
                  <strong>${escapeHtml(qr.title)}</strong>
                  <span class="badge" style="margin-left:5px;">${escapeHtml(qr.category)}</span>
                </div>
                <button type="button" class="btn btn-xs btn-danger" data-action="delete-template" data-id="${qr.id}">Excluir</button>
              </div>
              <p style="font-size:12.5px; color:var(--text-secondary); margin:0;">${escapeHtml(qr.text)}</p>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderAdminAuditTab() {
    const user = getCurrentUser();
    const types = ['all', 'permissoes', 'atendimento', 'transferencia', 'daje', 'protesto', 'mensagem', 'nota_interna', 'seguranca', 'falha', 'deduplicacao'];
    const filtered = state.auditLog.filter(a => state.auditFilterType === 'all' || a.type === state.auditFilterType);

    return `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
          <div>
            <h2 class="card-title">Trilha de auditoria e governança</h2>
            <p class="card-subtitle" style="margin-bottom:0;">Registro cronológico com usuário e horário, sem exposição desnecessária de dados pessoais em logs técnicos.</p>
          </div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <select class="select" style="width:auto;" aria-label="Filtrar trilha de auditoria por categoria" data-action="audit-filter">
              ${types.map(t => `<option value="${t}" ${state.auditFilterType === t ? 'selected' : ''}>${t === 'all' ? 'Todos os eventos' : t}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm" data-action="export-audit" ${!user.permissions.exportData ? 'disabled title="Perfil sem permissão de exportação"' : ''}>Exportar JSON (demo)</button>
          </div>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Tabela da trilha de auditoria">
          <table class="data-table">
            <thead>
              <tr><th>Data / Hora</th><th>Usuário</th><th>Categoria</th><th>Registro</th></tr>
            </thead>
            <tbody>
              ${filtered.map(a => `
                <tr>
                  <td class="mono" style="white-space:nowrap;">${formatDateTime(a.time)}</td>
                  <td style="white-space:nowrap;"><strong>${escapeHtml(a.actorName)}</strong></td>
                  <td><span class="badge">${escapeHtml(a.type)}</span></td>
                  <td>${escapeHtml(a.summary)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 class="card-title">Minuta para consulta ao suporte do Viz Wise</h3>
          <p class="card-subtitle">Ainda não enviada — prevista no plano para avaliar consulta oficial somente leitura de DAJE.</p>
          <blockquote style="margin:0 0 10px; padding:10px 12px; background:var(--bg-subtle); border-left:3px solid var(--ink-black); font-size:12.5px; color:var(--text-secondary);">
            ${escapeHtml(VIZ_WISE_DRAFT)}
          </blockquote>
          <button type="button" class="btn btn-sm" data-action="copy-vizwise-draft">${ICON.copy} Copiar minuta</button>
        </div>

        <div class="card">
          <h3 class="card-title">Referência técnica do piloto (Casa Nova – BA)</h3>
          <p class="card-subtitle">Resumo operacional previsto em Plano-CRM-Casa-Nova.md.</p>
          <ul style="margin:0; padding-left:18px; font-size:12.5px; color:var(--text-secondary); display:flex; flex-direction:column; gap:5px;">
            <li><strong>Servidor inicial:</strong> Acer Aspire E5-574 (i5-6200U, 8 GB RAM, SSD 240 GB) — validar carga simultânea de 6 sessões, nobreak e backup externo criptografado.</li>
            <li><strong>Segurança & LGPD:</strong> VPN por dispositivo para acesso externo; HTTPS somente no endpoint da Meta; validar normas do CNJ e Corregedoria da Bahia antes de dados reais.</li>
            <li><strong>WhatsApp Business atual:</strong> preservar durante os testes e conferir elegibilidade para coexistência.</li>
          </ul>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     17. MAIN RENDER ORCHESTRATOR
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
    const focusDesc = shouldRestoreFocus ? captureFocusDescriptor(active) : null;

    renderLoginScreen();
    if (!state.loggedIn) {
      syncMobileNavState();
      return;
    }

    renderTopbar();
    renderBanners();

    const main = document.getElementById('app-main');
    switch (state.activeView) {
      case 'desk':
        main.innerHTML = renderDeskView();
        break;
      case 'clients':
        main.innerHTML = renderClientsView();
        break;
      case 'team':
        main.innerHTML = renderTeamView();
        break;
      case 'supervision':
        main.innerHTML = renderSupervisionView();
        break;
      case 'admin':
        main.innerHTML = renderAdminView();
        break;
      case 'inbox':
      default:
        state.activeView = 'inbox';
        main.innerHTML = renderInboxView();
        break;
    }

    syncMobileNavState();

    window.notareVisual(state, getConv(state.selectedConvId), getCurrentUser(),
      state.conversations.filter(c=>c.status==='queue' && !c.ownerId && canAccessConversation(getCurrentUser(),c)).length);
    if (focusDesc && (!document.activeElement || document.activeElement === document.body)) {
      restoreFocusFromDescriptor(focusDesc);
    }
  }

  function scrollChatToBottom() {
    const el = document.getElementById('chat-messages-scroll') || document.getElementById('team-messages-scroll');
    if (el) el.scrollTop = el.scrollHeight;
  }

  /* ------------------------------------------------------------------------
     18. MODAL OPENERS
     ------------------------------------------------------------------------ */
  function openTransferModal(convId) {
    const conv = getConv(convId);
    if (!conv) return;
    const eligibleUsers = state.users.filter(u => u.active && u.id !== conv.ownerId);
    openModal({
      title: `Transferir atendimento ${conv.ref}`,
      bodyHtml: `
        <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">
          Transferir exige destino habilitado e resumo interno. Até o aceite, <strong>${escapeHtml(getUser(conv.ownerId)?.name || 'o responsável atual')}</strong> permanece indicado.
        </p>
        <form id="transfer-form" data-conv-id="${conv.id}">
          <div class="field">
            <label class="field-label" for="tr-queue">Fila de destino</label>
            <select id="tr-queue" class="select">
              ${ALL_QUEUE_IDS.map(qid => `<option value="${qid}" ${qid === conv.queueId ? 'selected' : ''}>${escapeHtml(QUEUES[qid].label)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="tr-user">Funcionário de destino</label>
            <select id="tr-user" class="select">
              ${eligibleUsers.map(u => `<option value="${u.id}">${escapeHtml(u.name)} — ${escapeHtml(u.roleLabel)} (${u.permissions.allSectors ? 'Todos setores' : u.specialties.map(q => QUEUES[q].short).join(', ')})</option>`).join('')}
            </select>
            <span class="field-help">O sistema valida se o destinatário tem acesso à fila selecionada.</span>
          </div>
          <div class="field">
            <label class="field-label" for="tr-summary">Resumo interno obrigatório</label>
            <textarea id="tr-summary" class="textarea" placeholder="Explique o contexto, documentos já conferidos e próxima ação esperada..." required></textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="submit" form="transfer-form" class="btn btn-primary">${ICON.transfer} Enviar pedido de transferência</button>
      `
    });
  }

  function openRefuseTransferModal(convId) {
    openModal({
      title: 'Recusar transferência',
      bodyHtml: `
        <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">A recusa mantém o responsável anterior e gera alerta automático para a Supervisão.</p>
        <form id="refuse-transfer-form" data-conv-id="${convId}">
          <div class="field">
            <label class="field-label" for="refuse-reason">Motivo da recusa</label>
            <textarea id="refuse-reason" class="textarea" placeholder="Ex.: Demanda pertence ao setor de Escrituras ou ausência em diligência..." required></textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="submit" form="refuse-transfer-form" class="btn btn-danger">Confirmar recusa</button>
      `
    });
  }

  function openCloseModal(convId) {
    const conv = getConv(convId);
    const orders = getConvOrders(convId);
    openModal({
      title: `Encerrar atendimento ${conv ? conv.ref : ''}`,
      bodyHtml: `
        <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">Conforme seção 3.9 do plano, registre o resultado e a próxima ação de eventuais pedidos pendentes.</p>
        <form id="close-conv-form" data-conv-id="${convId}">
          <div class="field">
            <label class="field-label" for="close-outcome">Resultado do atendimento</label>
            <textarea id="close-outcome" class="textarea" placeholder="Ex.: Orientação concluída e cliente ciente das pendências documentais." required></textarea>
          </div>
          ${orders.length > 0 ? `
            <div class="field">
              <label class="field-label" for="close-next">Próxima ação nos ${orders.length} pedido(s) em aberto</label>
              <input id="close-next" class="input" type="text" value="Aguardar retorno do cliente com pendências" required>
            </div>
          ` : ''}
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="submit" form="close-conv-form" class="btn btn-danger">Confirmar encerramento</button>
      `
    });
  }

  function openNewOrderModal(convId) {
    const conv = getConv(convId);
    if (!conv) return;
    openModal({
      title: `Novo pedido em ${conv.ref}`,
      bodyHtml: `
        <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">Uma mesma conversa de WhatsApp pode possuir vários pedidos independentes (Notas e/ou Protesto).</p>
        <form id="new-order-form" data-conv-id="${conv.id}">
          <div class="form-grid-2">
            <div class="field">
              <label class="field-label" for="no-queue">Fila / Especialidade</label>
              <select id="no-queue" class="select">
                ${ALL_QUEUE_IDS.map(qid => `<option value="${qid}" ${qid === conv.queueId ? 'selected' : ''}>${escapeHtml(QUEUES[qid].label)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="no-due">Prazo previsto</label>
              <input id="no-due" class="input" type="date" value="2026-12-30">
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="no-service">Serviço solicitado</label>
            <input id="no-service" class="input" type="text" placeholder="Ex.: Procuração Pública, Escritura de Compra e Venda, Consulta de Título..." required>
          </div>
          <div class="field">
            <label class="field-label" for="no-parties">Partes envolvidas</label>
            <input id="no-parties" class="input" type="text" value="${escapeHtml(conv.contactName)}" required>
          </div>
          <div class="field">
            <label class="field-label" for="no-vizwise">Referência Viz Wise (opcional — Notas)</label>
            <input id="no-vizwise" class="input mono" type="text" placeholder="Ex.: VW-2026-4450">
          </div>
          <div class="field">
            <label class="field-label" for="no-next">Próxima ação</label>
            <input id="no-next" class="input" type="text" value="Conferir documentação inicial" required>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="submit" form="new-order-form" class="btn btn-primary">Criar pedido</button>
      `
    });
  }

  function openEditOrderModal(orderId) {
    const o = state.orders.find(x => x.id === orderId);
    if (!o) return;
    openModal({
      title: `Editar pedido ${o.ref}`,
      bodyHtml: `
        <form id="edit-order-form" data-order-id="${o.id}">
          <div class="field">
            <label class="field-label" for="eo-next">Próxima ação</label>
            <textarea id="eo-next" class="textarea" required>${escapeHtml(o.nextAction)}</textarea>
          </div>
          <div class="form-grid-2">
            <div class="field">
              <label class="field-label" for="eo-due">Prazo</label>
              <input id="eo-due" class="input" type="date" value="${escapeHtml(o.dueDate || '')}">
            </div>
            <div class="field">
              <label class="field-label" for="eo-owner">Responsável técnico</label>
              <select id="eo-owner" class="select">
                <option value="">Não atribuído</option>
                ${state.users.filter(u => u.active).map(u => `<option value="${u.id}" ${u.id === o.ownerId ? 'selected' : ''}>${escapeHtml(u.name)}</option>`).join('')}
              </select>
            </div>
          </div>
          ${o.sector === 'Notas' ? `
            <div class="field">
              <label class="field-label" for="eo-vizwise">Referência Viz Wise</label>
              <input id="eo-vizwise" class="input mono" type="text" value="${escapeHtml(o.vizWiseRef || '')}">
            </div>
          ` : ''}
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="submit" form="edit-order-form" class="btn btn-primary">Salvar alterações</button>
      `
    });
  }

  function openAddDajeModal(orderId) {
    const o = state.orders.find(x => x.id === orderId);
    if (!o) return;
    openModal({
      title: `Vincular número de DAJE — ${o.ref}`,
      bodyHtml: `
        <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">
          O número do DAJE é armazenado como <strong>texto</strong> para preservar zeros iniciais. Toda nova guia inicia com situação <strong>"A conferir"</strong>.
        </p>
        <form id="add-daje-form" data-order-id="${o.id}">
          <div class="field">
            <label class="field-label" for="daje-num">Número da guia DAJE (com zeros à esquerda)</label>
            <input id="daje-num" class="input mono" type="text" placeholder="Ex.: 0004831290" required>
          </div>
          <div class="field">
            <label class="field-label" for="daje-vw">Referência Viz Wise do pedido</label>
            <input id="daje-vw" class="input mono" type="text" value="${escapeHtml(o.vizWiseRef || '')}" placeholder="Ex.: VW-2026-4410">
          </div>
          <div class="field">
            <label class="field-label" for="daje-note">Observação inicial (opcional)</label>
            <input id="daje-note" class="input" type="text" placeholder="Ex.: Guia complementar de traslado">
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="submit" form="add-daje-form" class="btn btn-primary">Adicionar guia (A conferir)</button>
      `
    });
  }

  function openCheckDajeModal(orderId, dajeId) {
    const o = state.orders.find(x => x.id === orderId);
    const d = o ? o.dajes.find(x => x.id === dajeId) : null;
    if (!o || !d) return;
    openModal({
      title: `Conferência manual de DAJE ${d.number}`,
      bodyHtml: `
        <div class="chat-notice-bar chat-notice-warn" style="margin-bottom:12px;">
          <span>${ICON.alert} <strong>Regra obrigatória:</strong> um comprovante enviado pelo WhatsApp não altera o status para Pago. Confirme somente após retorno explícito da fonte oficial com sua própria conta.</span>
        </div>
        <form id="check-daje-form" data-order-id="${o.id}" data-daje-id="${d.id}">
          <div class="field">
            <label class="field-label" for="cd-source">Fonte consultada manualmente</label>
            <select id="cd-source" class="select">
              ${DAJE_SOURCES.map(s => `<option value="${escapeHtml(s)}" ${s === d.source ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="cd-status">Situação retornada pela fonte</label>
            <select id="cd-status" class="select">
              ${DAJE_STATUSES.map(st => `<option value="${escapeHtml(st)}" ${st === d.status ? 'selected' : ''}>${escapeHtml(st)}</option>`).join('')}
            </select>
            <span class="field-help">Em caso de falha ou indisponibilidade posterior, a última confirmação com data será preservada.</span>
          </div>
          <div class="field">
            <label class="field-label" for="cd-notes">Observações da conferência manual</label>
            <textarea id="cd-notes" class="textarea" placeholder="Descreva o retorno observado na fonte...">${escapeHtml(d.notes || '')}</textarea>
          </div>
          <label class="perm-check" style="margin-bottom:4px;">
            <input type="checkbox" id="cd-confirm-rule" required>
            <span>Confirmo que consultei a fonte autorizada individualmente (não baseado apenas em comprovante de WhatsApp).</span>
          </label>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="submit" form="check-daje-form" class="btn btn-primary">Registrar conferência manual</button>
      `
    });
  }

  function openProtestoLogModal(orderId) {
    const o = state.orders.find(x => x.id === orderId);
    if (!o) return;
    openModal({
      title: `Registrar consulta manual de Protesto (${o.ref})`,
      bodyHtml: `
        <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">
          Sem integração automática com o sistema de Protesto. O registro vincula referência, resultado, responsável (${escapeHtml(getCurrentUser().name)}), data/hora e próxima ação.
        </p>
        <form id="protesto-log-form" data-order-id="${o.id}">
          <div class="field">
            <label class="field-label" for="pl-ref">Referência / Número do título ou livro</label>
            <input id="pl-ref" class="input mono" type="text" placeholder="Ex.: DUP-2026-8831 ou LV42-FL118" required>
          </div>
          <div class="field">
            <label class="field-label" for="pl-result">Resultado observado na consulta manual</label>
            <textarea id="pl-result" class="textarea" placeholder="Descreva a situação encontrada no sistema interno de Protesto..." required></textarea>
          </div>
          <div class="field">
            <label class="field-label" for="pl-next">Próxima ação</label>
            <input id="pl-next" class="input" type="text" placeholder="Ex.: Orientar interessado sobre prazo do tríduo legal" required>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="submit" form="protesto-log-form" class="btn btn-primary">Salvar consulta manual</button>
      `
    });
  }

  function openGlobalUnlockConfirmModal() {
    openModal({
      title: 'Confirmar: Liberar todas as funções para todos',
      wide: true,
      bodyHtml: `
        <div class="chat-notice-bar chat-notice-warn" style="margin-bottom:12px;">
          <span>${ICON.alert} <strong>Ação de alto alcance (reversível):</strong> verifique os direitos que serão liberados temporariamente para todas as contas ativas.</span>
        </div>
        <p style="font-size:13px; margin:0 0 8px;"><strong>Direitos afetados:</strong></p>
        <ul style="margin:0 0 12px; padding-left:18px; font-size:12.5px; color:var(--text-secondary); display:flex; flex-direction:column; gap:4px;">
          <li>Acesso a todas as filas: <strong>Notas (Procurações, Inventários, Escrituras), Protesto e Triagem</strong> (mantendo um responsável ativo por conversa).</li>
          <li><strong>Administração, gestão de Permissões, Supervisão, Exportações e Download de anexos</strong> liberados para todas as contas ativas.</li>
        </ul>
        <p style="font-size:13px; margin:0 0 8px;"><strong>Salvaguardas preservadas automaticamente:</strong></p>
        <ul style="margin:0 0 12px; padding-left:18px; font-size:12.5px; color:var(--text-secondary); display:flex; flex-direction:column; gap:4px;">
          <li>Cada funcionário continua usando sua <strong>conta individual</strong> e sua <strong>assinatura própria</strong> nas mensagens.</li>
          <li>Pelo menos uma conta de <strong>superadministrador</strong> permanece protegida.</li>
          <li>Autor (${escapeHtml(getCurrentUser().name)}), data/hora, alcance e <strong>snapshot integral das permissões anteriores</strong> serão gravados para reversão em um clique.</li>
        </ul>
        <p style="font-size:12px; color:var(--text-muted); margin:0;">Contas ativas alcançadas: ${state.users.filter(u => u.active).map(u => escapeHtml(u.name)).join(', ')}.</p>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="button" class="btn btn-warn" data-action="execute-global-unlock">${ICON.unlock} Confirmar liberação geral</button>
      `
    });
  }

  function openRevertUnlockConfirmModal() {
    openModal({
      title: 'Reverter liberação geral',
      bodyHtml: `
        <p style="margin-top:0; font-size:13px;">Deseja restaurar imediatamente todas as contas para as <strong>permissões exatas anteriores</strong> à liberação geral ativada por <strong>${escapeHtml(state.globalUnlock.activatedBy || 'Henrique')}</strong>?</p>
        <p style="font-size:12px; color:var(--text-muted); margin:0;">A reversão será registrada na trilha de auditoria e no histórico de permissões.</p>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="button" class="btn btn-primary" data-action="execute-revert-unlock">${ICON.refresh} Confirmar reversão</button>
      `
    });
  }

  function openResetDemoModal() {
    openModal({
      title: 'Restaurar dados de demonstração',
      bodyHtml: `
        <p style="margin-top:0; font-size:13px;">Esta ação limpa todas as alterações feitas durante o teste (via <span class="mono">NotareStore.reset()</span>) e recarrega o cenário inicial fictício completo.</p>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="button" class="btn btn-danger" data-action="execute-reset">${ICON.refresh} Restaurar agora</button>
      `
    });
  }

  function openSimMenuModal(convId) {
    const conv = getConv(convId);
    if (!conv) return;
    openModal({
      title: `Simular eventos em ${conv.ref}`,
      bodyHtml: `
        <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">Execute cenários de validação do piloto diretamente nesta conversa fictícia:</p>
        <div style="display:flex; flex-direction:column; gap:8px;">
          <button type="button" class="btn btn-block" style="justify-content:flex-start;" data-action="run-conv-sim" data-conv-id="${conv.id}" data-sim="incoming">
            1. Simular nova mensagem do cliente (sem reiniciar o bot se assumida)
          </button>
          <button type="button" class="btn btn-block" style="justify-content:flex-start;" data-action="run-conv-sim" data-conv-id="${conv.id}" data-sim="duplicate">
            2. Simular mensagem repetida pelo provedor (testar deduplicação)
          </button>
          <button type="button" class="btn btn-block" style="justify-content:flex-start;" data-action="run-conv-sim" data-conv-id="${conv.id}" data-sim="failure">
            3. Simular falha de entrega no WhatsApp (conferência manual antes de reenvio)
          </button>
        </div>
      `,
      footerHtml: '<button type="button" class="btn" data-modal-close>Fechar</button>'
    });
  }

  function openRedistributeModal(convId) {
    const conv = getConv(convId);
    if (!conv) return;
    openModal({
      title: `Redistribuir ${conv.ref} (Supervisão)`,
      bodyHtml: `
        <form id="redistribute-form" data-conv-id="${conv.id}">
          <div class="field">
            <label class="field-label" for="rd-queue">Fila</label>
            <select id="rd-queue" class="select">
              ${ALL_QUEUE_IDS.map(qid => `<option value="${qid}" ${qid === conv.queueId ? 'selected' : ''}>${escapeHtml(QUEUES[qid].label)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="rd-user">Novo responsável ativo</label>
            <select id="rd-user" class="select">
              <option value="">Devolver para a fila (sem responsável)</option>
              ${state.users.filter(u => u.active).map(u => `<option value="${u.id}" ${u.id === conv.ownerId ? 'selected' : ''}>${escapeHtml(u.name)} — ${escapeHtml(u.roleLabel)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="rd-reason">Justificativa para auditoria</label>
            <input id="rd-reason" class="input" type="text" value="Redistribuição operacional pela supervisão" required>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn" data-modal-close>Cancelar</button>
        <button type="submit" form="redistribute-form" class="btn btn-primary">Aplicar redistribuição</button>
      `
    });
  }

  /* ------------------------------------------------------------------------
     19. GLOBAL EVENT DELEGATION (ZERO INERT BUTTONS)
     ------------------------------------------------------------------------ */
  document.addEventListener('click', (e) => {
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
        StoreAdapter.reset();
        state = createSeedState();
        persist();
        closeModal();
        renderAll();
        showToast('Dados fictícios restaurados ao estado inicial.', 'ok');
        break;
      case 'open-pilot-guide':
        openModal({
          title: 'Sobre o protótipo Notare (Casa Nova – BA)',
          wide: true,
          bodyHtml: `
            <p style="margin-top:0; font-size:13px;">Este protótipo navegável representa o piloto do <strong>Notare</strong> conforme <em>Plano-CRM-Casa-Nova.md</em>:</p>
            <ul style="font-size:12.5px; color:var(--text-secondary); padding-left:18px; display:flex; flex-direction:column; gap:5px;">
              <li><strong>Seis contas fictícias:</strong> Henrique (Superadmin), Cláudia (Substituta), Mariana e Rafael (Notas), Beatriz (Protesto) e Lucas (Triagem). Alterne pelo menu no topo direito ou clique em Sair.</li>
              <li><strong>Caixa de entrada em três painéis:</strong> filas Notas (Procurações, Inventários, Escrituras), Protesto e Triagem, escolha manual, assinatura automática por remetente, áudio com identificação prévia, notas internas e transferência com aceite.</li>
              <li><strong>DAJE manual e Protesto manual:</strong> múltiplas guias por pedido preservando zeros à esquerda, conferência manual auditada e registro manual de Protesto sem integração externa.</li>
              <li><strong>Liberação geral reversível:</strong> disponível em Administração para Henrique, com confirmação dos direitos afetados e reversão exata.</li>
              <li><strong>Sem integrações reais:</strong> nenhum dado sai do navegador; use "Restaurar" a qualquer momento.</li>
            </ul>
          `,
          footerHtml: '<button type="button" class="btn btn-primary" data-modal-close>Entendido</button>'
        });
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
        openModal({
          title: `Visualização segura — ${actEl.dataset.name}`,
          bodyHtml: `
            <div style="padding:22px; text-align:center; background:var(--bg-subtle); border:1px dashed var(--border-strong); border-radius:var(--radius-md);">
              <p style="font-family:var(--font-serif); font-size:16px; margin:0 0 6px;">Documento fictício de demonstração</p>
              <p class="mono" style="margin:0 0 10px; color:var(--text-muted);">${escapeHtml(actEl.dataset.name)}</p>
              <p style="font-size:12px; color:var(--text-secondary); margin:0;">No piloto, anexos ficam em armazenamento privado com verificação de permissão e sem cache offline no celular.</p>
            </div>
          `,
          footerHtml: '<button type="button" class="btn btn-primary" data-modal-close>Fechar</button>'
        });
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
        openModal({
          title: 'Vincular pessoa ao contato',
          bodyHtml: `
            <form id="add-person-form" data-conv-id="${actEl.dataset.convId}">
              <div class="field"><label class="field-label" for="ap-name">Nome completo (fictício)</label><input id="ap-name" class="input" required></div>
              <div class="field"><label class="field-label" for="ap-rel">Vínculo / Papel</label><input id="ap-rel" class="input" placeholder="Ex.: Cônjuge, Procurador, Herdeiro" required></div>
              <div class="field"><label class="field-label" for="ap-doc">Observação de conferência</label><input id="ap-doc" class="input" value="A conferir antes de dados restritos"></div>
            </form>
          `,
          footerHtml: '<button type="button" class="btn" data-modal-close>Cancelar</button><button type="submit" form="add-person-form" class="btn btn-primary">Vincular pessoa</button>'
        });
        break;
      case 'open-add-tag':
        openModal({
          title: 'Adicionar etiqueta ao atendimento',
          bodyHtml: `
            <form id="add-tag-form" data-conv-id="${actEl.dataset.convId}">
              <div class="field"><label class="field-label" for="at-tag">Nome da etiqueta</label><input id="at-tag" class="input" placeholder="Ex.: Prioridade idoso, Pendência ITBI..." required></div>
            </form>
          `,
          footerHtml: '<button type="button" class="btn" data-modal-close>Cancelar</button><button type="submit" form="add-tag-form" class="btn btn-primary">Adicionar</button>'
        });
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
        openModal({
          title: 'Adicionar pendência / documento',
          bodyHtml: `
            <form id="add-checklist-form" data-order-id="${actEl.dataset.orderId}">
              <div class="field"><label class="field-label" for="ck-text">Documento ou pendência</label><input id="ck-text" class="input" placeholder="Ex.: Certidão de ônus reais atualizada" required></div>
              <div class="field"><label class="field-label" for="ck-party">Parte responsável pelo retorno</label><input id="ck-party" class="input" placeholder="Ex.: Comprador, Advogado, Equipe Notas" required></div>
            </form>
          `,
          footerHtml: '<button type="button" class="btn" data-modal-close>Cancelar</button><button type="submit" form="add-checklist-form" class="btn btn-primary">Adicionar</button>'
        });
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
        openModal({
          title: 'Fontes autorizadas para conferência manual de DAJE',
          bodyHtml: `
            <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">Na consulta assistida do piloto, cada funcionário acessa a fonte oficial com sua própria conta individual (sem compartilhar senhas) e registra o retorno manualmente no Notare.</p>
            <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
              <div class="daje-card">
                <strong>TJBA — Selo Digital (Seção 2.2 do Manual)</strong>
                <div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">Consulta pela interface oficial do TJBA. (Link externo desativado neste protótipo offline.)</div>
              </div>
              <div class="daje-card">
                <strong>Viz Wise — Módulo Notas da Bahia</strong>
                <div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">Consulta assistida pelo protocolo/DAJE. API oficial somente leitura pendente de confirmação.</div>
              </div>
            </div>
            <div style="font-size:12px; font-weight:600; margin-bottom:5px;">Minuta para consulta ao suporte do Viz Wise (ainda não enviada):</div>
            <div style="font-size:12px; background:var(--bg-subtle); padding:10px; border-radius:var(--radius-sm); border:1px solid var(--border-hairline); margin-bottom:10px;">${escapeHtml(VIZ_WISE_DRAFT)}</div>
            <button type="button" class="btn btn-sm" data-action="copy-vizwise-draft">${ICON.copy} Copiar minuta</button>
          `,
          footerHtml: '<button type="button" class="btn btn-primary" data-modal-close>Fechar</button>'
        });
        break;
      case 'copy-vizwise-draft':
        copyToClipboard(VIZ_WISE_DRAFT, 'Minuta para o suporte do Viz Wise copiada.');
        break;
      case 'open-protesto-log':
        openProtestoLogModal(actEl.dataset.orderId);
        break;
      case 'open-new-conv-modal':
        openModal({
          title: 'Simular novo atendimento via WhatsApp',
          bodyHtml: `
            <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">Escolha o setor que o cliente fictício selecionou no assistente virtual:</p>
            <div style="display:flex; flex-direction:column; gap:8px;">
              <button type="button" class="btn btn-block" data-action="create-sim-conv" data-sector="notas">Notas (fila Escrituras em geral)</button>
              <button type="button" class="btn btn-block" data-action="create-sim-conv" data-sector="protesto">Protesto (fila própria + consulta manual)</button>
              <button type="button" class="btn btn-block" data-action="create-sim-conv" data-sector="triagem">Triagem humana (texto livre / áudio)</button>
            </div>
          `,
          footerHtml: '<button type="button" class="btn" data-modal-close>Cancelar</button>'
        });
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
        openModal({
          title: 'Novo modelo de resposta rápida',
          bodyHtml: `
            <form id="new-template-form">
              <div class="form-grid-2">
                <div class="field"><label class="field-label" for="nt-title">Título</label><input id="nt-title" class="input" required></div>
                <div class="field"><label class="field-label" for="nt-cat">Categoria</label><input id="nt-cat" class="input" value="Notas" required></div>
              </div>
              <div class="field"><label class="field-label" for="nt-text">Texto do modelo</label><textarea id="nt-text" class="textarea" required></textarea></div>
            </form>
          `,
          footerHtml: '<button type="button" class="btn" data-modal-close>Cancelar</button><button type="submit" form="new-template-form" class="btn btn-primary">Salvar modelo</button>'
        });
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

  /* ------------------------------------------------------------------------
     20. INPUT, CHANGE, KEYDOWN & FORM SUBMIT HANDLERS
     ------------------------------------------------------------------------ */
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'inbox-search-input') {
      state.inboxSearch = t.value;
      const pos = t.selectionStart;
      renderAll();
      const el = document.getElementById('inbox-search-input');
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    } else if (t.id === 'clients-search-input') {
      state.clientsSearch = t.value;
      const pos = t.selectionStart;
      renderAll();
      const el = document.getElementById('clients-search-input');
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    } else if (t.id === 'composer-textarea') {
      const conv = getConv(state.selectedConvId);
      if (conv) {
        state.drafts[`${state.currentUserId}:${conv.id}`] = t.value;
        persist();
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    const modalRoot = document.getElementById('modal-root');
    const modalOpen = modalRoot && !modalRoot.hidden;
    const externalDialogOpen = Boolean(document.querySelector('dialog.notare-panel[open]'));

    // Keep Tab focus trapped inside open app modal
    if (modalOpen && e.key === 'Tab') {
      const card = modalRoot.querySelector('.modal-card');
      const focusables = getFocusableElements(card);
      if (focusables.length === 0) {
        e.preventDefault();
        if (card) card.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (!card.contains(document.activeElement) || document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (!card.contains(document.activeElement) || document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }

    // Arrow key navigation inside profile menu
    const profMenu = document.getElementById('profile-menu');
    if (profMenu && !profMenu.hidden && profMenu.contains(document.activeElement)) {
      const items = [...profMenu.querySelectorAll('[role="menuitem"]:not([disabled])')];
      const idx = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault();
        items[(idx + 1) % items.length].focus();
        return;
      }
      if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length].focus();
        return;
      }
      if (e.key === 'Home' && items.length) {
        e.preventDefault();
        items[0].focus();
        return;
      }
      if (e.key === 'End' && items.length) {
        e.preventDefault();
        items[items.length - 1].focus();
        return;
      }
    }

    // Arrow key navigation for ARIA tablists
    const activeTab = e.target && e.target.closest ? e.target.closest('[role="tablist"] [role="tab"]') : null;
    if (activeTab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      const tablist = activeTab.closest('[role="tablist"]');
      const tabs = [...tablist.querySelectorAll('[role="tab"]:not([disabled])')];
      const idx = tabs.indexOf(activeTab);
      if (idx !== -1 && tabs.length > 1) {
        e.preventDefault();
        let nextIdx = idx;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;
        tabs[nextIdx].click();
        // Ensure focus lands on the newly selected tab after renderAll
        const actionAttr = tabs[nextIdx].dataset.action;
        const valAttr = tabs[nextIdx].dataset.pane || tabs[nextIdx].dataset.tab;
        const attrName = tabs[nextIdx].dataset.pane ? 'data-pane' : 'data-tab';
        const refreshed = document.querySelector(`[data-action="${actionAttr}"][${attrName}="${valAttr}"]`);
        if (refreshed) refreshed.focus({ preventScroll: true });
        return;
      }
    }

    if (e.target && e.target.id === 'composer-textarea' && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      sendComposerMessage({});
      return;
    }

    if (e.key === 'Escape') {
      if (externalDialogOpen) return;
      if (modalOpen) {
        e.preventDefault();
        closeModal(true);
        return;
      }
      if (profMenu && !profMenu.hidden) {
        e.preventDefault();
        closeProfileMenu(true);
        return;
      }
      const nav = document.getElementById('main-nav');
      if (nav && nav.classList.contains('open')) {
        e.preventDefault();
        closeMobileNav(true);
      }
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    const action = t.dataset.action;
    if (!action) return;

    switch (action) {
      case 'toggle-sig-fail':
        state.simulateSignatureFailure = t.checked;
        persist();
        renderAll();
        break;
      case 'change-order-stage': {
        const o = state.orders.find(x => x.id === t.dataset.orderId);
        if (o) {
          o.stage = t.value;
          addAudit('pedido', `Etapa de ${o.ref} alterada para "${o.stage}".`);
          persist();
          renderAll();
          showToast(`Etapa de ${o.ref} atualizada para ${o.stage}.`, 'ok');
        }
        break;
      }
      case 'toggle-checklist': {
        const o = state.orders.find(x => x.id === t.dataset.orderId);
        const item = o ? o.checklist.find(c => c.id === t.dataset.itemId) : null;
        if (item) {
          item.done = t.checked;
          persist();
          renderAll();
        }
        break;
      }
      case 'clients-sector-filter':
        state.clientsSectorFilter = t.value;
        renderAll();
        break;
      case 'clients-waiting-filter':
        state.clientsWaitingFilter = t.value;
        renderAll();
        break;
      case 'insert-team-mention': {
        if (!t.value) break;
        const inp = document.getElementById('team-msg-input');
        if (inp) {
          inp.value = (inp.value ? inp.value + ' ' : '') + t.value + ' ';
          inp.focus();
        }
        t.value = '';
        break;
      }
      case 'toggle-user-specialty': {
        const u = getUser(t.dataset.userId);
        const qid = t.dataset.queueId;
        if (u) {
          if (t.checked && !u.specialties.includes(qid)) u.specialties.push(qid);
          if (!t.checked) u.specialties = u.specialties.filter(q => q !== qid);
          addAudit('permissoes', `Fila ${QUEUES[qid].label} ${t.checked ? 'habilitada' : 'removida'} para ${u.name}.`);
          persist();
          renderAll();
        }
        break;
      }
      case 'toggle-user-perm': {
        const u = getUser(t.dataset.userId);
        const perm = t.dataset.perm;
        if (u) {
          if (!t.checked && u.role === 'superadmin' && (perm === 'admin' || perm === 'managePermissions') && countActiveSuperadmins() <= 1) {
            t.checked = true;
            showToast('Não é permitido remover administração do último superadministrador ativo.', 'err');
            return;
          }
          u.permissions[perm] = t.checked;
          addAudit('permissoes', `Permissão "${perm}" ${t.checked ? 'concedida' : 'retirada'} para ${u.name}.`);
          persist();
          renderAll();
        }
        break;
      }
      case 'change-user-availability': {
        const u = getUser(t.dataset.userId);
        if (u) {
          u.availability = t.value;
          addAudit('equipe', `Disponibilidade de ${u.name} alterada para ${u.availability}.`);
          persist();
          renderAll();
          showToast(`Status de ${u.name} atualizado para ${u.availability}.`, 'ok');
        }
        break;
      }
      case 'audit-filter':
        state.auditFilterType = t.value;
        renderAll();
        break;
      default:
        break;
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form || !form.id) return;
    e.preventDefault();

    switch (form.id) {
      case 'demo-login-form': {
        const u = getUser(state.loginSelectedUserId);
        if (!u || !u.active) {
          showToast('Selecione uma conta ativa para entrar.', 'err');
          return;
        }
        state.currentUserId = u.id;
        state.selectedTeamChannelId = 'ch_geral';
        state.loggedIn = true;
        state.activeView = 'inbox';
        addAudit('acesso', `Login individual com 2º fator simulado realizado por ${u.name}.`, u);
        persist();
        renderAll();
        showToast(`Bem-vindo(a), ${u.name}! Painel aberto na Caixa de Entrada.`, 'ok');
        break;
      }
      case 'transfer-form': {
        const convId = form.dataset.convId;
        const targetQueue = document.getElementById('tr-queue').value;
        const targetUser = document.getElementById('tr-user').value;
        const summary = document.getElementById('tr-summary').value;
        requestTransfer(convId, targetUser, targetQueue, summary);
        break;
      }
      case 'refuse-transfer-form': {
        refuseTransfer(form.dataset.convId, document.getElementById('refuse-reason').value.trim());
        break;
      }
      case 'close-conv-form': {
        const outcome = document.getElementById('close-outcome').value.trim();
        const nextEl = document.getElementById('close-next');
        closeConversation(form.dataset.convId, outcome, nextEl ? nextEl.value.trim() : '');
        break;
      }
      case 'add-person-form': {
        const conv = getConv(form.dataset.convId);
        if (conv) {
          conv.persons.push({
            id: uid('p'),
            name: document.getElementById('ap-name').value.trim(),
            relation: document.getElementById('ap-rel').value.trim(),
            docHint: document.getElementById('ap-doc').value.trim() || 'A conferir',
            verified: false,
            verifiedBy: null,
            verifiedAt: null
          });
          conv.sharedPhone = conv.persons.length > 1;
          if (conv.sharedPhone && !conv.sharedPhoneNote) {
            conv.sharedPhoneNote = 'Mais de uma pessoa vinculada a este número. Conferir identidade antes de revelar dados restritos.';
          }
          persist();
          closeModal();
          renderAll();
          showToast('Pessoa vinculada ao contato.', 'ok');
        }
        break;
      }
      case 'add-tag-form': {
        const conv = getConv(form.dataset.convId);
        const tag = document.getElementById('at-tag').value.trim();
        if (conv && tag && !conv.tags.includes(tag)) {
          conv.tags.push(tag);
          persist();
        }
        closeModal();
        renderAll();
        break;
      }
      case 'new-order-form': {
        const conv = getConv(form.dataset.convId);
        const queueId = document.getElementById('no-queue').value;
        const sector = QUEUES[queueId].sector;
        const prefix = sector === 'Protesto' ? 'PRO' : sector === 'Triagem' ? 'TRI' : 'NOT';
        const ref = `PED-${prefix}-2026-${String(100 + state.orders.length).slice(-3)}`;
        state.orders.unshift({
          id: uid('ord'),
          ref,
          convId: conv.id,
          sector,
          queueId,
          service: document.getElementById('no-service').value.trim(),
          parties: document.getElementById('no-parties').value.trim(),
          ownerId: conv.ownerId || state.currentUserId,
          stage: STAGES_BY_SECTOR[sector][0],
          waitingOn: 'equipe',
          nextAction: document.getElementById('no-next').value.trim(),
          dueDate: document.getElementById('no-due').value,
          vizWiseRef: document.getElementById('no-vizwise').value.trim(),
          dajes: [],
          protestoLogs: [],
          checklist: []
        });
        addAudit('pedido', `Pedido separado ${ref} (${QUEUES[queueId].label}) criado em ${conv.ref}.`);
        persist();
        closeModal();
        renderAll();
        showToast(`Pedido ${ref} criado nesta conversa.`, 'ok');
        break;
      }
      case 'edit-order-form': {
        const o = state.orders.find(x => x.id === form.dataset.orderId);
        if (o) {
          o.nextAction = document.getElementById('eo-next').value.trim();
          o.dueDate = document.getElementById('eo-due').value;
          o.ownerId = document.getElementById('eo-owner').value || null;
          const vw = document.getElementById('eo-vizwise');
          if (vw) o.vizWiseRef = vw.value.trim();
          addAudit('pedido', `Pedido ${o.ref} atualizado (próxima ação/prazo).`);
          persist();
          closeModal();
          renderAll();
          showToast(`Pedido ${o.ref} salvo.`, 'ok');
        }
        break;
      }
      case 'add-checklist-form': {
        const o = state.orders.find(x => x.id === form.dataset.orderId);
        if (o) {
          o.checklist.push({
            id: uid('ck'),
            text: document.getElementById('ck-text').value.trim(),
            party: document.getElementById('ck-party').value.trim(),
            done: false
          });
          persist();
          closeModal();
          renderAll();
          showToast('Pendência adicionada ao pedido.', 'ok');
        }
        break;
      }
      case 'add-daje-form': {
        const o = state.orders.find(x => x.id === form.dataset.orderId);
        const num = document.getElementById('daje-num').value.trim();
        if (o && num) {
          // Always store as string to preserve leading zeros!
          o.vizWiseRef = document.getElementById('daje-vw').value.trim();
          o.dajes.push({
            id: uid('dj'),
            number: String(num),
            status: 'A conferir',
            source: 'Ainda não consultada',
            checkedAt: null,
            checkedBy: null,
            lastConfirmedAt: null,
            lastConfirmedBy: null,
            manual: true,
            notes: document.getElementById('daje-note').value.trim()
          });
          addAudit('daje', `Guia DAJE ${num} vinculada ao pedido ${o.ref} com status inicial "A conferir".`);
          persist();
          closeModal();
          renderAll();
          showToast(`Guia DAJE ${num} vinculada (zeros iniciais preservados).`, 'ok');
        }
        break;
      }
      case 'check-daje-form': {
        const o = state.orders.find(x => x.id === form.dataset.orderId);
        const d = o ? o.dajes.find(x => x.id === form.dataset.dajeId) : null;
        if (o && d) {
          const newStatus = document.getElementById('cd-status').value;
          const source = document.getElementById('cd-source').value;
          const notes = document.getElementById('cd-notes').value.trim();
          const now = nowIso();
          const actorName = getCurrentUser().name;

          d.status = newStatus;
          d.source = source;
          d.checkedAt = now;
          d.checkedBy = actorName;
          d.manual = true;
          d.notes = notes;
          // Preserve previous confirmation if later check fails; update only on explicit Pago confirmation
          if (newStatus === 'Pago (confirmado)') {
            d.lastConfirmedAt = now;
            d.lastConfirmedBy = actorName;
          }
          addAudit('daje', `Conferência manual da guia ${d.number} (${o.ref}): "${newStatus}" via ${source}.`);
          persist();
          closeModal();
          renderAll();
          showToast(`DAJE ${d.number} atualizado para "${newStatus}" (conferência manual).`, 'ok');
        }
        break;
      }
      case 'protesto-log-form': {
        const o = state.orders.find(x => x.id === form.dataset.orderId);
        if (o) {
          const ref = document.getElementById('pl-ref').value.trim();
          const res = document.getElementById('pl-result').value.trim();
          const next = document.getElementById('pl-next').value.trim();
          o.protestoLogs.unshift({
            id: uid('pl'),
            reference: ref,
            result: res,
            responsible: getCurrentUser().name,
            date: nowIso(),
            nextAction: next
          });
          o.stage = 'Consulta manual registrada';
          o.nextAction = next;
          addAudit('protesto', `Consulta manual de Protesto (${ref}) registrada em ${o.ref}.`);
          persist();
          closeModal();
          renderAll();
          showToast(`Consulta manual de Protesto (${ref}) registrada.`, 'ok');
        }
        break;
      }
      case 'team-chat-form': {
        const inp = document.getElementById('team-msg-input');
        const ordSel = document.getElementById('team-order-link');
        const text = inp ? inp.value.trim() : '';
        const ch = selectedTeamChannel();
        if (ch && text) {
          ch.messages.push({
            id: uid('tm'),
            senderId: state.currentUserId,
            text,
            orderRef: ordSel && ordSel.value ? ordSel.value : null,
            time: nowIso()
          });
          state.metrics.teamMessagesCreated += 1;
          addAudit('equipe', `Mensagem interna enviada em ${ch.name} (nenhum envio ao WhatsApp).`);
          persist();
          renderAll();
          scrollChatToBottom();
          const newInp = document.getElementById('team-msg-input');
          if (newInp) newInp.focus();
        }
        break;
      }
      case 'redistribute-form': {
        const conv = getConv(form.dataset.convId);
        if (conv) {
          const newQueue = document.getElementById('rd-queue').value;
          const newOwnerId = document.getElementById('rd-user').value || null;
          const reason = document.getElementById('rd-reason').value.trim();
          conv.queueId = newQueue;
          conv.ownerId = newOwnerId;
          conv.pendingTransfer = null;
          conv.status = newOwnerId ? 'in_progress' : 'queue';
          if (!newOwnerId) conv.waitingSince = nowIso();
          conv.messages.push({
            id: uid('m'),
            kind: 'system',
            text: `Redistribuição pela supervisão (${getCurrentUser().name}): fila ${QUEUES[newQueue].label}, responsável ${newOwnerId ? getUser(newOwnerId).name : 'Fila'}. Motivo: ${reason}.`,
            time: nowIso()
          });
          addAudit('supervisao', `Redistribuiu ${conv.ref} para ${newOwnerId ? getUser(newOwnerId).name : 'fila ' + QUEUES[newQueue].label} (${reason}).`);
          persist();
          closeModal();
          renderAll();
          showToast(`Atendimento ${conv.ref} redistribuído.`, 'ok');
        }
        break;
      }
      case 'edit-sig-form': {
        const u = getUser(form.dataset.userId);
        if (u) {
          u.signature = document.getElementById('es-sig').value.trim();
          addAudit('configuracao', `Assinatura automática de ${u.name} atualizada para "${u.signature}".`);
          persist();
          closeModal();
          renderAll();
          showToast('Assinatura atualizada.', 'ok');
        }
        break;
      }
      case 'admin-hours-form': {
        state.settings.hoursLabel = document.getElementById('cfg-hours').value.trim();
        state.settings.botGreeting = document.getElementById('cfg-greeting').value.trim();
        state.settings.botMenuNotas = document.getElementById('cfg-menu-notas').value.trim();
        addAudit('configuracao', 'Horários e mensagens do assistente virtual atualizados.');
        persist();
        renderAll();
        showToast('Configurações de horário e bot salvas.', 'ok');
        break;
      }
      case 'admin-holiday-form': {
        state.settings.holidays.push({
          id: uid('hol'),
          date: document.getElementById('hol-date').value,
          label: document.getElementById('hol-label').value.trim()
        });
        persist();
        renderAll();
        showToast('Feriado adicionado à agenda.', 'ok');
        break;
      }
      case 'new-template-form': {
        state.quickReplies.push({
          id: uid('qr'),
          title: document.getElementById('nt-title').value.trim(),
          category: document.getElementById('nt-cat').value.trim(),
          text: document.getElementById('nt-text').value.trim()
        });
        persist();
        closeModal();
        renderAll();
        showToast('Novo modelo de resposta rápida salvo.', 'ok');
        break;
      }
      default:
        break;
    }
  });

  /* ------------------------------------------------------------------------
     21. INITIAL BOOT & MOBILE / MODULE DIALOG SYNC
     ------------------------------------------------------------------------ */
  const mainNavEl = document.getElementById('main-nav');
  if (mainNavEl && typeof MutationObserver !== 'undefined') {
    const navObserver = new MutationObserver(() => syncMobileNavState());
    navObserver.observe(mainNavEl, { attributes: true, attributeFilter: ['class'] });
  }
  if (mobileNavMedia) {
    if (mobileNavMedia.addEventListener) mobileNavMedia.addEventListener('change', syncMobileNavState);
    else if (mobileNavMedia.addListener) mobileNavMedia.addListener(syncMobileNavState);
  }
  // When a companion module dialog (modules/menu.js) closes on mobile, return focus to #btn-mobile-menu
  document.addEventListener('close', (e) => {
    if (e.target && e.target.matches && e.target.matches('dialog.notare-panel')) {
      syncMobileNavState();
      if (isMobileViewport()) {
        const btn = document.getElementById('btn-mobile-menu');
        if (isElementVisible(btn)) btn.focus({ preventScroll: true });
      }
    }
  }, true);

  renderAll();
  scrollChatToBottom();
})();
