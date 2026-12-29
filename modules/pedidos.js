/*!
 * NotarePedidos — Quadro Kanban autônomo de pedidos notariais (Demonstração)
 * Tabelionato de Notas e Protesto de Casa Nova – BA
 *
 * Script clássico em IIFE sem dependências externas.
 * Expõe window.NotarePedidos.mount(root, options).
 * Estado 100% isolado em memória com dados fictícios, sem chamadas externas
 * e com CSS estritamente encapsulado no elemento raiz recebido.
 */
(function (global) {
  'use strict';

  var MODULE_ID = 'NotarePedidos';
  var MODULE_VERSION = '1.0.0';
  var MOUNT_KEY = '__notarePedidosInstance';

  /* ========================================================================
     1. Catálogos institucionais (Plano CRM Casa Nova — v3)
     ======================================================================== */

  var STAGES = [
    { id: 'solicitacao', label: 'Solicitação', shortLabel: 'Solicitação', order: 1 },
    { id: 'conferencia', label: 'Conferência documental', shortLabel: 'Conferência', order: 2 },
    { id: 'pendencias', label: 'Pendências', shortLabel: 'Pendências', order: 3 },
    { id: 'minuta', label: 'Elaboração da minuta', shortLabel: 'Minuta', order: 4 },
    { id: 'revisao', label: 'Revisão', shortLabel: 'Revisão', order: 5 },
    { id: 'agendamento', label: 'Agendamento', shortLabel: 'Agendamento', order: 6 },
    { id: 'assinatura', label: 'Assinatura', shortLabel: 'Assinatura', order: 7 },
    { id: 'entrega', label: 'Entrega', shortLabel: 'Entrega', order: 8 }
  ];

  var STAGE_MAP = {};
  for (var si = 0; si < STAGES.length; si++) {
    STAGE_MAP[STAGES[si].id] = STAGES[si];
  }

  var TEAM = [
    { id: 'henrique', nome: 'Henrique Vasconcelos', cargo: 'Tabelião · Superadministrador', iniciais: 'HV', setor: 'Notas e Protesto' },
    { id: 'clara', nome: 'Clara Mendes', cargo: 'Tabeliã Substituta · Supervisão', iniciais: 'CM', setor: 'Notas e Protesto' },
    { id: 'beatriz', nome: 'Beatriz Alencar', cargo: 'Escrevente · Escrituras e Inventários', iniciais: 'BA', setor: 'Notas' },
    { id: 'rafael', nome: 'Rafael Nogueira', cargo: 'Escrevente · Procurações e Certidões', iniciais: 'RN', setor: 'Notas' },
    { id: 'luciana', nome: 'Luciana Siqueira', cargo: 'Escrevente · Inventários e Partilhas', iniciais: 'LS', setor: 'Notas' },
    { id: 'diego', nome: 'Diego Carvalho', cargo: 'Escrevente · Protesto e Triagem', iniciais: 'DC', setor: 'Protesto' }
  ];

  var TEAM_MAP = {};
  for (var ti = 0; ti < TEAM.length; ti++) {
    TEAM_MAP[TEAM[ti].id] = TEAM[ti];
  }

  var FILAS = [
    { id: 'notas-escrituras', setor: 'Notas', fila: 'Escrituras', label: 'Notas · Escrituras' },
    { id: 'notas-procuracoes', setor: 'Notas', fila: 'Procurações', label: 'Notas · Procurações' },
    { id: 'notas-inventarios', setor: 'Notas', fila: 'Inventários', label: 'Notas · Inventários' },
    { id: 'notas-certidoes', setor: 'Notas', fila: 'Firmas e Certidões', label: 'Notas · Firmas e Certidões' },
    { id: 'protesto', setor: 'Protesto', fila: 'Protesto (Manual)', label: 'Protesto · Consulta manual' }
  ];

  var FILA_MAP = {};
  for (var fi = 0; fi < FILAS.length; fi++) {
    FILA_MAP[FILAS[fi].id] = FILAS[fi];
  }

  var RESPONSAVEIS_RETORNO = [
    'Parte (cliente)',
    'Equipe interna',
    'Advogado / Despachante',
    'Órgão público / Prefeitura'
  ];

  var DAJE_STATUSES = [
    'A conferir',
    'Confirmado na fonte',
    'Pagamento não localizado',
    'Consulta indisponível',
    'Divergência'
  ];

  /* ========================================================================
     2. Utilitários puros (datas locais, formatação, escape HTML, cópia)
     ======================================================================== */

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function offsetDateISO(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function nowLabel() {
    var d = new Date();
    return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function formatDateBR(iso) {
    if (!iso || typeof iso !== 'string') return 'Sem prazo';
    var parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }

  function compareDateToToday(iso) {
    if (!iso) return 'none';
    var today = todayISO();
    if (iso < today) return 'overdue';
    if (iso === today) return 'today';
    return 'upcoming';
  }

  function formatHours(hours) {
    var h = Number(hours) || 0;
    if (h <= 0) return '0h';
    if (h < 24) return h + 'h';
    var days = Math.floor(h / 24);
    var rem = h % 24;
    return rem > 0 ? days + 'd ' + rem + 'h' : days + 'd';
  }

  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9);
  }

  function getChecklistStats(pedido) {
    var total = 0;
    var done = 0;
    var pendencias = 0;
    var partes = pedido.partes || [];
    for (var i = 0; i < partes.length; i++) {
      var items = partes[i].checklist || [];
      for (var j = 0; j < items.length; j++) {
        total++;
        if (items[j].concluido) {
          done++;
        } else if (items[j].pendencia) {
          pendencias++;
        }
      }
    }
    var percent = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total: total, done: done, pendingItems: total - done, pendencias: pendencias, percent: percent };
  }

  function getPartyStats(parte) {
    var items = parte.checklist || [];
    var total = items.length;
    var done = 0;
    var pendencias = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i].concluido) done++;
      else if (items[i].pendencia) pendencias++;
    }
    return { total: total, done: done, pendencias: pendencias };
  }

  function getStageIndex(stageId) {
    for (var i = 0; i < STAGES.length; i++) {
      if (STAGES[i].id === stageId) return i;
    }
    return 0;
  }

  /* ========================================================================
     3. Cenário inicial de demonstração (100% fictício, em memória)
     ======================================================================== */

  function createSeedState() {
    var pedidos = [
      {
        id: 'ped_104',
        referencia: 'REF-2026-0104',
        titulo: 'Escritura pública de compra e venda — Lote fictício 14-B',
        filaId: 'notas-escrituras',
        etapa: 'pendencias',
        responsavelId: 'beatriz',
        esperaDe: 'cliente',
        tempoEquipeHoras: 6,
        tempoClienteHoras: 38,
        proximaAcao: 'Cobrar certidão negativa municipal atualizada e guia de ITBI quitada',
        prazo: offsetDateISO(-1),
        telefoneCompartilhado: true,
        contatoFicticio: 'Grupo Familiar Teixeira (fictício · 2 pedidos no mesmo canal)',
        vizWiseRef: 'VW-DEMO-88412',
        resumo: 'Compra e venda de imóvel urbano fictício. Parte vendedora e compradora já identificadas; aguardando certidão municipal e comprovação do ITBI para avançar à minuta.',
        guiasDaje: [
          {
            id: 'daje_1',
            numero: '000482910415',
            status: 'Confirmado na fonte',
            fonte: 'Conferência manual · Viz Wise / TJBA',
            operador: 'Beatriz Alencar',
            atualizadoEm: formatDateBR(offsetDateISO(-2)) + ' 14:20',
            ultimaConfirmacao: formatDateBR(offsetDateISO(-2)) + ' 14:20'
          },
          {
            id: 'daje_2',
            numero: '000482910498',
            status: 'A conferir',
            fonte: 'Conferência manual pendente',
            operador: 'Beatriz Alencar',
            atualizadoEm: formatDateBR(offsetDateISO(-1)) + ' 09:40',
            ultimaConfirmacao: ''
          }
        ],
        consultaProtesto: null,
        partes: [
          {
            id: 'pt_104_1',
            nome: 'Sérgio Almeida Teixeira',
            papel: 'Vendedor',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_104_1', item: 'RG, CPF e qualificação conferidos', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-3) },
              { id: 'ck_104_2', item: 'Certidão de casamento atualizada (90 dias)', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) },
              { id: 'ck_104_3', item: 'Certidão negativa de débitos municipais (IPTU)', concluido: false, pendencia: true, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-1) }
            ]
          },
          {
            id: 'pt_104_2',
            nome: 'Patrícia Gomes Nogueira',
            papel: 'Compradora',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_104_4', item: 'Documento oficial com foto e comprovante de residência', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) },
              { id: 'ck_104_5', item: 'Guia de ITBI quitada e conferida', concluido: false, pendencia: true, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(0) }
            ]
          },
          {
            id: 'pt_104_3',
            nome: 'Imobiliária Exemplo Vale Ltda.',
            papel: 'Representante / Intermediária',
            autorizacaoVerificada: false,
            checklist: [
              { id: 'ck_104_6', item: 'Validar autorização formal para receber andamento do pedido', concluido: false, pendencia: true, responsavelRetorno: 'Equipe interna', prazo: offsetDateISO(1) }
            ]
          }
        ],
        historico: [
          { id: 'h_104_1', data: formatDateBR(offsetDateISO(-3)) + ' 09:15', autor: 'Beatriz Alencar', tipo: 'sistema', texto: 'Pedido aberto na etapa Solicitação e assumido pela fila de Escrituras.' },
          { id: 'h_104_2', data: formatDateBR(offsetDateISO(-2)) + ' 14:25', autor: 'Beatriz Alencar', tipo: 'etapa', texto: 'Movido de Conferência documental para Pendências (faltam CND municipal e ITBI).' },
          { id: 'h_104_3', data: formatDateBR(offsetDateISO(-1)) + ' 11:05', autor: 'Beatriz Alencar', tipo: 'nota', texto: 'Nota interna: telefone compartilhado com REF-2026-0109. Conferir identidade antes de informar detalhes.' }
        ]
      },
      {
        id: 'ped_109',
        referencia: 'REF-2026-0109',
        titulo: 'Procuração pública para representação bancária e previdenciária',
        filaId: 'notas-procuracoes',
        etapa: 'conferencia',
        responsavelId: 'rafael',
        esperaDe: 'equipe',
        tempoEquipeHoras: 3,
        tempoClienteHoras: 4,
        proximaAcao: 'Conferir lista de poderes específicos e validar documentos da outorgante',
        prazo: offsetDateISO(0),
        telefoneCompartilhado: true,
        contatoFicticio: 'Grupo Familiar Teixeira (fictício · 2 pedidos no mesmo canal)',
        vizWiseRef: 'VW-DEMO-88490',
        resumo: 'Pedido aberto separadamente da escritura da mesma família. Verificar poderes solicitados pela agência bancária fictícia antes de redigir a minuta.',
        guiasDaje: [
          {
            id: 'daje_109_1',
            numero: '000483001120',
            status: 'A conferir',
            fonte: 'Conferência manual pendente',
            operador: 'Rafael Nogueira',
            atualizadoEm: formatDateBR(offsetDateISO(0)) + ' 08:30',
            ultimaConfirmacao: ''
          }
        ],
        consultaProtesto: null,
        partes: [
          {
            id: 'pt_109_1',
            nome: 'Helena Almeida Teixeira',
            papel: 'Outorgante',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_109_1', item: 'Documento oficial com foto e CPF legíveis', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-1) },
              { id: 'ck_109_2', item: 'Relação de poderes específicos enviada pelo canal', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(0) },
              { id: 'ck_109_3', item: 'Validação técnica de enquadramento dos poderes', concluido: false, pendencia: false, responsavelRetorno: 'Equipe interna', prazo: offsetDateISO(0) }
            ]
          },
          {
            id: 'pt_109_2',
            nome: 'Sérgio Almeida Teixeira',
            papel: 'Outorgado',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_109_4', item: 'Cópia de RG, CPF e endereço residencial', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-1) }
            ]
          }
        ],
        historico: [
          { id: 'h_109_1', data: formatDateBR(offsetDateISO(-1)) + ' 16:10', autor: 'Rafael Nogueira', tipo: 'sistema', texto: 'Pedido separado criado a partir do mesmo atendimento familiar (REF-2026-0104).' },
          { id: 'h_109_2', data: formatDateBR(offsetDateISO(0)) + ' 08:35', autor: 'Rafael Nogueira', tipo: 'etapa', texto: 'Movido de Solicitação para Conferência documental.' }
        ]
      },
      {
        id: 'ped_112',
        referencia: 'REF-2026-0112',
        titulo: 'Inventário e partilha extrajudicial — Espólio fictício de Antônio F. Prado',
        filaId: 'notas-inventarios',
        etapa: 'minuta',
        responsavelId: 'luciana',
        esperaDe: 'equipe',
        tempoEquipeHoras: 14,
        tempoClienteHoras: 52,
        proximaAcao: 'Concluir cláusulas de meação e partilha e encaminhar minuta à advogada',
        prazo: offsetDateISO(2),
        telefoneCompartilhado: false,
        contatoFicticio: 'Dra. Camila Duarte — Escritório Fictício',
        vizWiseRef: 'VW-DEMO-88355',
        resumo: 'Inventário consensual com dois imóveis fictícios e um veículo. Documentação fiscal homologada; pendente apenas anuência escrita de um herdeiro sobre a minuta.',
        guiasDaje: [
          {
            id: 'daje_112_1',
            numero: '000481992004',
            status: 'Confirmado na fonte',
            fonte: 'Conferência manual · Viz Wise',
            operador: 'Luciana Siqueira',
            atualizadoEm: formatDateBR(offsetDateISO(-4)) + ' 15:10',
            ultimaConfirmacao: formatDateBR(offsetDateISO(-4)) + ' 15:10'
          },
          {
            id: 'daje_112_2',
            numero: '000482441099',
            status: 'Pagamento não localizado',
            fonte: 'Conferência manual · TJBA Selo Digital',
            operador: 'Luciana Siqueira',
            atualizadoEm: formatDateBR(offsetDateISO(-1)) + ' 17:00',
            ultimaConfirmacao: ''
          }
        ],
        consultaProtesto: null,
        partes: [
          {
            id: 'pt_112_1',
            nome: 'Marlene Rocha Prado',
            papel: 'Viúva meeira · Inventariante',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_112_1', item: 'Certidão de óbito e certidão de casamento atualizada', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-5) },
              { id: 'ck_112_2', item: 'Certidões negativas fiscais do espólio (Federal/Estadual)', concluido: true, pendencia: false, responsavelRetorno: 'Advogado / Despachante', prazo: offsetDateISO(-3) },
              { id: 'ck_112_3', item: 'Homologação do ITCMD na SEFAZ-BA', concluido: true, pendencia: false, responsavelRetorno: 'Advogado / Despachante', prazo: offsetDateISO(-2) }
            ]
          },
          {
            id: 'pt_112_2',
            nome: 'Eduardo Rocha Prado',
            papel: 'Herdeiro',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_112_4', item: 'RG, CPF e certidão de nascimento', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-4) },
              { id: 'ck_112_5', item: 'Anuência formal quanto à partilha da minuta preliminar', concluido: false, pendencia: true, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(3) }
            ]
          },
          {
            id: 'pt_112_3',
            nome: 'Dra. Camila Duarte (OAB/BA 00.000-F)',
            papel: 'Advogada assistente',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_112_6', item: 'Carteira OAB e petição de esboço de partilha', concluido: true, pendencia: false, responsavelRetorno: 'Advogado / Despachante', prazo: offsetDateISO(-4) },
              { id: 'ck_112_7', item: 'Enviar minuta redigida para revisão jurídica', concluido: false, pendencia: false, responsavelRetorno: 'Equipe interna', prazo: offsetDateISO(2) }
            ]
          }
        ],
        historico: [
          { id: 'h_112_1', data: formatDateBR(offsetDateISO(-5)) + ' 10:00', autor: 'Luciana Siqueira', tipo: 'sistema', texto: 'Pedido recebido na fila de Inventários com documentação inicial.' },
          { id: 'h_112_2', data: formatDateBR(offsetDateISO(-1)) + ' 17:02', autor: 'Luciana Siqueira', tipo: 'nota', texto: 'Nota interna: guia DAJE 000482441099 sem retorno de pagamento na consulta manual; comprovante enviado não foi considerado quitação.' }
        ]
      },
      {
        id: 'ped_115',
        referencia: 'REF-2026-0115',
        titulo: 'Escritura de divórcio consensual extrajudicial',
        filaId: 'notas-escrituras',
        etapa: 'revisao',
        responsavelId: 'clara',
        esperaDe: 'equipe',
        tempoEquipeHoras: 5,
        tempoClienteHoras: 18,
        proximaAcao: 'Revisar qualificação completa das partes e liberar para agendamento',
        prazo: offsetDateISO(0),
        telefoneCompartilhado: false,
        contatoFicticio: 'Renata Campos Lima (fictício)',
        vizWiseRef: 'VW-DEMO-88502',
        resumo: 'Divórcio consensual sem filhos menores ou incapazes e sem bens a partilhar. Minuta elaborada e em revisão pela Tabeliã Substituta.',
        guiasDaje: [
          {
            id: 'daje_115_1',
            numero: '000483110042',
            status: 'Confirmado na fonte',
            fonte: 'Conferência manual · Viz Wise',
            operador: 'Clara Mendes',
            atualizadoEm: formatDateBR(offsetDateISO(-1)) + ' 13:45',
            ultimaConfirmacao: formatDateBR(offsetDateISO(-1)) + ' 13:45'
          }
        ],
        consultaProtesto: null,
        partes: [
          {
            id: 'pt_115_1',
            nome: 'Renata Campos Lima',
            papel: 'Cônjuge 1',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_115_1', item: 'Certidão de casamento atualizada (90 dias)', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) },
              { id: 'ck_115_2', item: 'Declaração de inexistência de filhos incapazes', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) }
            ]
          },
          {
            id: 'pt_115_2',
            nome: 'Gustavo Ferreira Lima',
            papel: 'Cônjuge 2',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_115_3', item: 'RG, CPF e confirmação de manutenção de nome', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) }
            ]
          },
          {
            id: 'pt_115_3',
            nome: 'Dr. Marcos Vinícius (OAB/BA 00.001-F)',
            papel: 'Advogado comum',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_115_4', item: 'OAB ativa e requerimento conjunto assinado', concluido: true, pendencia: false, responsavelRetorno: 'Advogado / Despachante', prazo: offsetDateISO(-1) },
              { id: 'ck_115_5', item: 'Revisão final da minuta pela supervisão', concluido: false, pendencia: false, responsavelRetorno: 'Equipe interna', prazo: offsetDateISO(0) }
            ]
          }
        ],
        historico: [
          { id: 'h_115_1', data: formatDateBR(offsetDateISO(-2)) + ' 11:20', autor: 'Beatriz Alencar', tipo: 'etapa', texto: 'Minuta concluída e encaminhada para revisão da Tabeliã Substituta.' },
          { id: 'h_115_2', data: formatDateBR(offsetDateISO(-1)) + ' 13:50', autor: 'Clara Mendes', tipo: 'sistema', texto: 'Responsável alterado para Clara Mendes para revisão final.' }
        ]
      },
      {
        id: 'ped_118',
        referencia: 'REF-2026-0118',
        titulo: 'Consulta manual de apontamento e orientação para cancelamento de protesto',
        filaId: 'protesto',
        etapa: 'solicitacao',
        responsavelId: 'diego',
        esperaDe: 'equipe',
        tempoEquipeHoras: 2,
        tempoClienteHoras: 1,
        proximaAcao: 'Efetuar consulta manual no sistema de Protesto e registrar referência e resultado',
        prazo: offsetDateISO(0),
        telefoneCompartilhado: false,
        contatoFicticio: 'Comercial Sertão Exemplo ME (fictício)',
        vizWiseRef: '',
        resumo: 'Solicitação encaminhada à fila própria de Protesto. Sem integração automatizada: registrar referência interna, resultado, operador e próxima ação manualmente.',
        guiasDaje: [],
        consultaProtesto: {
          referencia: 'PROT-MAN-2026-031',
          resultado: 'Consulta manual ainda não registrada no sistema próprio de Protesto.',
          responsavel: 'Diego Carvalho',
          data: formatDateBR(offsetDateISO(0)) + ' 09:05'
        },
        partes: [
          {
            id: 'pt_118_1',
            nome: 'Comercial Sertão Exemplo ME',
            papel: 'Devedora · Requerente',
            autorizacaoVerificada: false,
            checklist: [
              { id: 'ck_118_1', item: 'CNPJ e documento do representante legal', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(0) },
              { id: 'ck_118_2', item: 'Carta de anuência do credor com firma reconhecida', concluido: false, pendencia: true, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(1) }
            ]
          },
          {
            id: 'pt_118_2',
            nome: 'Distribuidora Modelo S/A',
            papel: 'Credora do título',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_118_3', item: 'Conferência manual do protocolo e situação do título', concluido: false, pendencia: false, responsavelRetorno: 'Equipe interna', prazo: offsetDateISO(0) }
            ]
          }
        ],
        historico: [
          { id: 'h_118_1', data: formatDateBR(offsetDateISO(0)) + ' 09:05', autor: 'Diego Carvalho', tipo: 'sistema', texto: 'Pedido recebido na fila de Protesto para consulta exclusivamente manual.' }
        ]
      },
      {
        id: 'ped_121',
        referencia: 'REF-2026-0121',
        titulo: 'Procuração pública para venda de imóvel rural — Fazenda fictícia Boa Esperança',
        filaId: 'notas-procuracoes',
        etapa: 'agendamento',
        responsavelId: 'rafael',
        esperaDe: 'cliente',
        tempoEquipeHoras: 7,
        tempoClienteHoras: 26,
        proximaAcao: 'Aguardar confirmação de data e horário presencial pela outorgante',
        prazo: offsetDateISO(1),
        telefoneCompartilhado: false,
        contatoFicticio: 'Lúcia Maria Barreto (fictício)',
        vizWiseRef: 'VW-DEMO-88541',
        resumo: 'Minuta revisada e aprovada. Guia DAJE conferida na fonte. Restando somente a confirmação de horário presencial pela outorgante.',
        guiasDaje: [
          {
            id: 'daje_121_1',
            numero: '000483220017',
            status: 'Confirmado na fonte',
            fonte: 'Conferência manual · Viz Wise',
            operador: 'Rafael Nogueira',
            atualizadoEm: formatDateBR(offsetDateISO(-1)) + ' 10:15',
            ultimaConfirmacao: formatDateBR(offsetDateISO(-1)) + ' 10:15'
          }
        ],
        consultaProtesto: null,
        partes: [
          {
            id: 'pt_121_1',
            nome: 'Lúcia Maria Barreto',
            papel: 'Outorgante',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_121_1', item: 'RG, CPF e certidão de estado civil', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-3) },
              { id: 'ck_121_2', item: 'Matrícula do imóvel rural para transcrição de dados', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) },
              { id: 'ck_121_3', item: 'Confirmar horário de comparecimento presencial', concluido: false, pendencia: true, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(1) }
            ]
          },
          {
            id: 'pt_121_2',
            nome: 'João Pedro Barreto',
            papel: 'Outorgado',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_121_4', item: 'Qualificação completa (RG, CPF, profissão e endereço)', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-3) }
            ]
          }
        ],
        historico: [
          { id: 'h_121_1', data: formatDateBR(offsetDateISO(-1)) + ' 10:30', autor: 'Rafael Nogueira', tipo: 'etapa', texto: 'Movido de Revisão para Agendamento; duas opções de horário ofertadas à outorgante.' }
        ]
      },
      {
        id: 'ped_124',
        referencia: 'REF-2026-0124',
        titulo: 'Escritura declaratória de união estável (comunhão parcial)',
        filaId: 'notas-escrituras',
        etapa: 'assinatura',
        responsavelId: 'henrique',
        esperaDe: 'equipe',
        tempoEquipeHoras: 9,
        tempoClienteHoras: 12,
        proximaAcao: 'Realizar leitura pública, colher assinaturas presenciais e emitir traslado',
        prazo: offsetDateISO(0),
        telefoneCompartilhado: false,
        contatoFicticio: 'Fernanda Oliveira Costa (fictício)',
        vizWiseRef: 'VW-DEMO-88519',
        resumo: 'Ato agendado para hoje às 15h30. Livro preparado, minutas conferidas e guia confirmada na fonte.',
        guiasDaje: [
          {
            id: 'daje_124_1',
            numero: '000483155901',
            status: 'Confirmado na fonte',
            fonte: 'Conferência manual · Viz Wise',
            operador: 'Henrique Vasconcelos',
            atualizadoEm: formatDateBR(offsetDateISO(-1)) + ' 16:40',
            ultimaConfirmacao: formatDateBR(offsetDateISO(-1)) + ' 16:40'
          }
        ],
        consultaProtesto: null,
        partes: [
          {
            id: 'pt_124_1',
            nome: 'Fernanda Oliveira Costa',
            papel: 'Declarante 1',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_124_1', item: 'Documento oficial e certidão de nascimento atualizada', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) },
              { id: 'ck_124_2', item: 'Assinatura presencial no livro notarial', concluido: false, pendencia: false, responsavelRetorno: 'Equipe interna', prazo: offsetDateISO(0) }
            ]
          },
          {
            id: 'pt_124_2',
            nome: 'Tiago Santana Moura',
            papel: 'Declarante 2',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_124_3', item: 'Documento oficial e comprovante de endereço', concluido: true, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) },
              { id: 'ck_124_4', item: 'Assinatura presencial no livro notarial', concluido: false, pendencia: false, responsavelRetorno: 'Equipe interna', prazo: offsetDateISO(0) }
            ]
          }
        ],
        historico: [
          { id: 'h_124_1', data: formatDateBR(offsetDateISO(-1)) + ' 16:45', autor: 'Henrique Vasconcelos', tipo: 'etapa', texto: 'Movido para Assinatura após confirmação de comparecimento dos declarantes.' }
        ]
      },
      {
        id: 'ped_101',
        referencia: 'REF-2026-0101',
        titulo: 'Certidão de inteiro teor de escritura lavrada em 2018 (Livro fictício 42)',
        filaId: 'notas-certidoes',
        etapa: 'entrega',
        responsavelId: 'rafael',
        esperaDe: 'cliente',
        tempoEquipeHoras: 4,
        tempoClienteHoras: 16,
        proximaAcao: 'Confirmar retirada presencial no balcão mediante documento oficial',
        prazo: offsetDateISO(3),
        telefoneCompartilhado: false,
        contatoFicticio: 'Antônio Carlos Ribeiro (fictício)',
        vizWiseRef: 'VW-DEMO-88210',
        resumo: 'Certidão emitida, conferida e selada. Pronta para retirada no balcão pelo solicitante autorizado.',
        guiasDaje: [
          {
            id: 'daje_101_1',
            numero: '000481009812',
            status: 'Confirmado na fonte',
            fonte: 'Conferência manual · Viz Wise',
            operador: 'Rafael Nogueira',
            atualizadoEm: formatDateBR(offsetDateISO(-2)) + ' 11:00',
            ultimaConfirmacao: formatDateBR(offsetDateISO(-2)) + ' 11:00'
          }
        ],
        consultaProtesto: null,
        partes: [
          {
            id: 'pt_101_1',
            nome: 'Antônio Carlos Ribeiro',
            papel: 'Solicitante',
            autorizacaoVerificada: true,
            checklist: [
              { id: 'ck_101_1', item: 'Localização do livro e folhas no acervo', concluido: true, pendencia: false, responsavelRetorno: 'Equipe interna', prazo: offsetDateISO(-2) },
              { id: 'ck_101_2', item: 'Emissão e conferência da certidão selada', concluido: true, pendencia: false, responsavelRetorno: 'Equipe interna', prazo: offsetDateISO(-1) },
              { id: 'ck_101_3', item: 'Assinatura de recibo na retirada presencial', concluido: false, pendencia: false, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(3) }
            ]
          }
        ],
        historico: [
          { id: 'h_101_1', data: formatDateBR(offsetDateISO(-1)) + ' 14:15', autor: 'Rafael Nogueira', tipo: 'etapa', texto: 'Certidão pronta para entrega; aviso enviado ao solicitante.' }
        ]
      },
      {
        id: 'ped_126',
        referencia: 'REF-2026-0126',
        titulo: 'Escritura de doação com reserva de usufruto vitalício',
        filaId: 'notas-escrituras',
        etapa: 'solicitacao',
        responsavelId: 'beatriz',
        esperaDe: 'cliente',
        tempoEquipeHoras: 1,
        tempoClienteHoras: 46,
        proximaAcao: 'Cobrar matrícula atualizada e documentos pessoais dos doadores e donatária',
        prazo: offsetDateISO(-2),
        telefoneCompartilhado: false,
        contatoFicticio: 'José Roberto Maciel (fictício)',
        vizWiseRef: '',
        resumo: 'Solicitação inicial recebida. Aguardando envio dos documentos básicos das partes para iniciar a conferência documental.',
        guiasDaje: [],
        consultaProtesto: null,
        partes: [
          {
            id: 'pt_126_1',
            nome: 'José Roberto Maciel',
            papel: 'Doador',
            autorizacaoVerificada: false,
            checklist: [
              { id: 'ck_126_1', item: 'RG, CPF e certidão de casamento atualizada', concluido: false, pendencia: true, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) },
              { id: 'ck_126_2', item: 'Certidão de matrícula do imóvel (30 dias)', concluido: false, pendencia: true, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(-2) }
            ]
          },
          {
            id: 'pt_126_2',
            nome: 'Aline Maciel Souza',
            papel: 'Donatária',
            autorizacaoVerificada: false,
            checklist: [
              { id: 'ck_126_3', item: 'RG, CPF e comprovante de endereço', concluido: false, pendencia: true, responsavelRetorno: 'Parte (cliente)', prazo: offsetDateISO(2) }
            ]
          }
        ],
        historico: [
          { id: 'h_126_1', data: formatDateBR(offsetDateISO(-3)) + ' 15:40', autor: 'Beatriz Alencar', tipo: 'sistema', texto: 'Pedido aberto e lista inicial de documentos enviada para as partes.' }
        ]
      }
    ];

    return {
      pedidos: pedidos,
      nextSeq: 127,
      filters: {
        busca: '',
        filaId: 'all',
        responsavelId: 'all',
        esperaDe: 'all',
        situacao: 'all',
        etapaFoco: 'all',
        ocultarVazias: false
      },
      selectedPedidoId: null,
      activeDetailTab: 'geral',
      showNewModal: false,
      showAddPartyForm: false,
      filtersOpen: false,
      showKpis: false,
      showMoreMenu: false,
      draggingId: null,
      toast: null
    };
  }

  /* ========================================================================
     4. CSS estritamente encapsulado sob .np-app[data-notare-pedidos="1"]
        Sistema visual Notare (atendimento.css) · Jakarta + Plex · Claro e .night
     ======================================================================== */

  var SCOPED_CSS = [
    '.np-app[data-notare-pedidos="1"] {',
    '  --np-paper: #ffffff;',
    '  --np-fog: #eef0f4;',
    '  --np-soft: #f5f6f8;',
    '  --np-hover: #eceff4;',
    '  --np-line: #e6e8ee;',
    '  --np-bd-strong: #cfd4df;',
    '  --np-ink: #111318;',
    '  --np-ink-2: #343a46;',
    '  --np-muted: #525967;',
    '  --np-btn-fg: #ffffff;',
    '  --np-btn-bg: #111318;',
    '  --np-btn-bg-hover: #252933;',
    '  --np-shadow: 0 5px 22px rgba(25, 34, 58, 0.05);',
    '  --np-shadow-card: 0 2px 8px rgba(16, 22, 34, 0.04);',
    '  --np-ok-fg: #14532d; --np-ok-bg: #eaf7ef; --np-ok-bd: #bfe3cc;',
    '  --np-warn-fg: #754007; --np-warn-bg: #fff5df; --np-warn-bd: #ebd094;',
    '  --np-err-fg: #871c1c; --np-err-bg: #fdeeee; --np-err-bd: #f2c2c2;',
    '  --np-info-fg: #1b3d66; --np-info-bg: #ecf3fc; --np-info-bd: #c2d6ee;',
    '  --np-av-1-bg: #e9e6df; --np-av-1-fg: #4e473d;',
    '  --np-av-2-bg: #e3e9ef; --np-av-2-fg: #3b405c;',
    '  --np-av-3-bg: #e1ebe5; --np-av-3-fg: #315041;',
    '  --np-sans: Jakarta, system-ui, -apple-system, "Segoe UI", sans-serif;',
    '  --np-mono: Plex, "Cascadia Code", Consolas, ui-monospace, monospace;',
    '  font-family: var(--np-sans);',
    '  font-size: 14px;',
    '  line-height: 1.48;',
    '  color: var(--np-ink);',
    '  background: var(--np-fog);',
    '  border: 1px solid var(--np-line);',
    '  border-radius: 22px;',
    '  box-shadow: var(--np-shadow);',
    '  overflow: hidden;',
    '  position: relative;',
    '  text-align: left;',
    '  max-width: 100%;',
    '  -webkit-font-smoothing: antialiased;',
    '}',
    'html.night .np-app[data-notare-pedidos="1"], html.night .np-app[data-notare-pedidos="1"] dialog.np-dialog {',
    '  --np-paper: #202328;',
    '  --np-fog: #111317;',
    '  --np-soft: #2a2e35;',
    '  --np-hover: #333842;',
    '  --np-line: #383d46;',
    '  --np-bd-strong: #525965;',
    '  --np-ink: #f5f6f8;',
    '  --np-ink-2: #d8dce4;',
    '  --np-muted: #b6bdc8;',
    '  --np-btn-fg: #111318;',
    '  --np-btn-bg: #f5f6f8;',
    '  --np-btn-bg-hover: #dde1e8;',
    '  --np-shadow: 0 10px 28px rgba(0, 0, 0, 0.34);',
    '  --np-shadow-card: 0 2px 10px rgba(0, 0, 0, 0.24);',
    '  --np-ok-fg: #8dddb3; --np-ok-bg: #1b3327; --np-ok-bd: #2e5943;',
    '  --np-warn-fg: #ffd599; --np-warn-bg: #3b3022; --np-warn-bd: #665031;',
    '  --np-err-fg: #ffb0b0; --np-err-bg: #3d2125; --np-err-bd: #6b363d;',
    '  --np-info-fg: #a6cdff; --np-info-bg: #1e2f44; --np-info-bd: #345275;',
    '  --np-av-1-bg: #3b3730; --np-av-1-fg: #ece6db;',
    '  --np-av-2-bg: #2c3442; --np-av-2-fg: #dce6f5;',
    '  --np-av-3-bg: #263930; --np-av-3-fg: #d6efe2;',
    '  color-scheme: dark;',
    '}',
    '.np-app[data-notare-pedidos="1"], .np-app[data-notare-pedidos="1"] *, .np-app[data-notare-pedidos="1"] *::before, .np-app[data-notare-pedidos="1"] *::after {',
    '  box-sizing: border-box;',
    '}',
    ':where(.np-app[data-notare-pedidos="1"]) :where(h1, h2, h3, h4, p, ul) { margin: 0; padding: 0; }',
    ':where(.np-app[data-notare-pedidos="1"]) :where(button, input, select, textarea) { font-family: inherit; font-size: inherit; }',
    ':where(.np-app[data-notare-pedidos="1"]) :where(input, select, textarea) { color: var(--np-ink); }',
    ':where(.np-app[data-notare-pedidos="1"]) button { cursor: pointer; transition: background-color 0.16s, color 0.16s, border-color 0.16s, transform 0.16s; }',
    '.np-app[data-notare-pedidos="1"] button:active:not(:disabled) { transform: scale(0.97); }',
    '.np-app[data-notare-pedidos="1"] button:disabled { cursor: not-allowed; opacity: 0.48; }',
    '.np-app[data-notare-pedidos="1"] :where(button, input, select, textarea, [tabindex="0"]):focus-visible {',
    '  outline: 3px solid #6685dd; outline-offset: 2px;',
    '}',

    /* Animations */
    '@keyframes np-slide-in { from { opacity: 0.35; transform: translateY(6px); } to { opacity: 1; transform: none; } }',
    '@keyframes np-glide { from { opacity: 0.35; transform: translateX(12px); } to { opacity: 1; transform: none; } }',

    /* Page Header */
    '.np-app .np-header {',
    '  background: var(--np-paper); color: var(--np-ink);',
    '  padding: 16px 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;',
    '  border-bottom: 1px solid var(--np-line);',
    '}',
    '.np-app .np-brand { display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1 1 240px; }',
    '.np-app .np-crest {',
    '  width: 36px; height: 36px; border-radius: 13px; background: var(--np-btn-bg); color: var(--np-btn-fg);',
    '  display: grid; place-items: center; flex-shrink: 0; font: italic 22px Georgia, serif;',
    '}',
    '.np-app .np-title-wrap { min-width: 0; }',
    '.np-app .np-title {',
    '  font-family: var(--np-sans); font-size: 21px; font-weight: 700; letter-spacing: -0.03em; color: var(--np-ink); line-height: 1.2;',
    '}',
    '.np-app .np-subtitle { font-size: 12px; color: var(--np-muted); margin-top: 2px; }',
    '.np-app .np-header-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }',

    /* Buttons (opaque fg/bg for guaranteed WCAG contrast in light & .night) */
    '.np-app .np-btn {',
    '  display: inline-flex; align-items: center; justify-content: center; gap: 6px;',
    '  border-radius: 999px; padding: 8px 15px; min-height: 38px; font-size: 13px; font-weight: 600;',
    '  border: 1px solid transparent; text-decoration: none; line-height: 1.2;',
    '}',
    '.np-app .np-btn-primary, .np-app .np-btn-invert {',
    '  background: var(--np-btn-bg); color: var(--np-btn-fg); border-color: var(--np-btn-bg);',
    '}',
    '.np-app .np-btn-primary:hover, .np-app .np-btn-invert:hover {',
    '  background: var(--np-btn-bg-hover); border-color: var(--np-btn-bg-hover);',
    '}',
    '.np-app .np-btn-outline {',
    '  background: var(--np-paper); color: var(--np-ink); border-color: var(--np-line);',
    '}',
    '.np-app .np-btn-outline:hover { background: var(--np-soft); border-color: var(--np-bd-strong); }',
    '.np-app .np-btn-soft {',
    '  background: var(--np-soft); color: var(--np-ink); border-color: var(--np-line);',
    '}',
    '.np-app .np-btn-soft:hover { background: var(--np-hover); }',
    '.np-app .np-btn-soft.is-active { background: var(--np-btn-bg); color: var(--np-btn-fg); border-color: var(--np-btn-bg); }',
    '.np-app .np-btn-danger-outline {',
    '  background: var(--np-paper); color: var(--np-err-fg); border-color: var(--np-err-bd);',
    '}',
    '.np-app .np-btn-danger-outline:hover { background: var(--np-err-bg); }',
    '.np-app .np-btn-sm { padding: 6px 12px; min-height: 34px; font-size: 12.5px; }',
    '.np-app .np-btn-xs { padding: 4px 9px; min-height: 30px; min-width: 30px; font-size: 12px; border-radius: 10px; }',

    /* On-Demand More Options Strip */
    '.np-app .np-more-bar {',
    '  background: var(--np-soft); border-bottom: 1px solid var(--np-line); padding: 10px 20px;',
    '  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;',
    '  font-size: 12px; color: var(--np-muted); animation: np-slide-in 0.16s ease-out;',
    '}',
    '.np-app .np-more-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }',

    /* On-Demand KPI Strip */
    '.np-app .np-kpi-bar {',
    '  display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px;',
    '  padding: 12px 20px; background: var(--np-paper); border-bottom: 1px solid var(--np-line);',
    '  animation: np-slide-in 0.16s ease-out;',
    '}',
    '.np-app .np-kpi {',
    '  background: var(--np-soft); border: 1px solid var(--np-line); border-radius: 16px; padding: 10px 12px; min-width: 0;',
    '}',
    '.np-app .np-kpi-label { font-size: 11px; color: var(--np-muted); font-weight: 600; }',
    '.np-app .np-kpi-val { font-size: 20px; font-weight: 700; color: var(--np-ink); margin-top: 2px; letter-spacing: -0.02em; }',
    '.np-app .np-kpi-sub { font-size: 11.5px; color: var(--np-muted); margin-top: 2px; }',

    /* Search & On-Demand Filters */
    '.np-app .np-toolbar {',
    '  background: var(--np-paper); padding: 12px 20px; border-bottom: 1px solid var(--np-line);',
    '  display: flex; flex-direction: column; gap: 10px;',
    '}',
    '.np-app .np-toolbar-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }',
    '.np-app .np-search-wrap { position: relative; flex: 1 1 220px; min-width: 0; }',
    '.np-app .np-search-ico {',
    '  position: absolute; left: 13px; top: 50%; transform: translateY(-50%);',
    '  color: var(--np-muted); pointer-events: none; display: inline-flex;',
    '}',
    '.np-app .np-search-input {',
    '  width: 100%; background: var(--np-soft); border: 1px solid transparent; border-radius: 14px;',
    '  padding: 9px 12px 9px 38px; min-height: 40px; font-size: 13.5px; color: var(--np-ink);',
    '}',
    '.np-app .np-search-input:focus { border-color: var(--np-bd-strong); background: var(--np-paper); }',
    '.np-app .np-search-input::placeholder { color: var(--np-muted); }',
    '.np-app .np-filters-drawer {',
    '  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px;',
    '  padding: 12px; background: var(--np-soft); border: 1px solid var(--np-line); border-radius: 16px;',
    '  animation: np-slide-in 0.16s ease-out;',
    '}',
    '.np-app .np-filters-footer {',
    '  grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;',
    '  padding-top: 6px; border-top: 1px solid var(--np-line);',
    '}',
    '.np-app .np-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }',
    '.np-app .np-field-label { font-size: 11.5px; font-weight: 600; color: var(--np-muted); }',
    '.np-app .np-input, .np-app .np-select, .np-app .np-textarea {',
    '  width: 100%; min-width: 0; background: var(--np-paper); border: 1px solid var(--np-line);',
    '  border-radius: 12px; padding: 8px 11px; font-size: 13.5px; color: var(--np-ink);',
    '}',
    '.np-app .np-input:hover, .np-app .np-select:hover, .np-app .np-textarea:hover { border-color: var(--np-bd-strong); }',
    '.np-app .np-input::placeholder, .np-app .np-textarea::placeholder { color: var(--np-muted); }',
    '.np-app .np-textarea { resize: vertical; min-height: 68px; }',
    '.np-app .np-check-inline { display: inline-flex; align-items: center; gap: 8px; min-height: 34px; font-size: 12.5px; color: var(--np-ink-2); cursor: pointer; user-select: none; }',
    '.np-app .np-check-inline input[type="checkbox"] { width: 18px; height: 18px; accent-color: var(--np-ink); flex-shrink: 0; margin: 0; }',

    /* Pipeline Stage Pills */
    '.np-app .np-pipeline {',
    '  display: flex; flex-wrap: nowrap; overflow-x: auto; gap: 6px; padding: 10px 20px;',
    '  background: var(--np-paper); border-bottom: 1px solid var(--np-line);',
    '  -webkit-overflow-scrolling: touch; scrollbar-width: thin;',
    '}',
    '.np-app .np-stage-pill {',
    '  flex: 0 0 auto; display: inline-flex; align-items: center; gap: 6px;',
    '  padding: 6px 12px; min-height: 34px; border-radius: 999px; font-size: 12.5px; font-weight: 600;',
    '  background: var(--np-soft); color: var(--np-ink-2); border: 1px solid transparent;',
    '}',
    '.np-app .np-stage-pill:hover { background: var(--np-hover); color: var(--np-ink); }',
    '.np-app .np-stage-pill.is-active { background: var(--np-btn-bg); color: var(--np-btn-fg); border-color: var(--np-btn-bg); }',
    '.np-app .np-stage-pill-count {',
    '  font-family: var(--np-mono); font-size: 11px; padding: 1px 6px; border-radius: 999px;',
    '  background: var(--np-paper); color: var(--np-ink);',
    '}',
    '.np-app .np-stage-pill.is-active .np-stage-pill-count { background: var(--np-paper); color: var(--np-ink); }',
    'html.night .np-app .np-stage-pill.is-active .np-stage-pill-count { background: #111318; color: #f5f6f8; }',

    /* Kanban Board */
    '.np-app .np-board-wrap { padding: 16px 20px 20px; overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: thin; }',
    '.np-app .np-board { display: flex; align-items: flex-start; gap: 14px; min-height: 320px; }',
    '.np-app .np-col {',
    '  flex: 0 0 304px; width: 304px; background: var(--np-soft);',
    '  border: 1px solid var(--np-line); border-radius: 20px; display: flex; flex-direction: column;',
    '  transition: border-color 0.16s, background-color 0.16s; min-width: 0;',
    '}',
    '.np-app .np-col.is-dragover { border: 2px dashed var(--np-ink); background: var(--np-hover); }',
    '.np-app .np-col-head {',
    '  padding: 12px 14px 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px;',
    '}',
    '.np-app .np-col-title-wrap { display: flex; align-items: center; gap: 8px; min-width: 0; }',
    '.np-app .np-col-num {',
    '  width: 22px; height: 22px; border-radius: 8px; background: var(--np-btn-bg); color: var(--np-btn-fg);',
    '  font-family: var(--np-mono); font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;',
    '}',
    '.np-app .np-col-title { font-size: 13.5px; font-weight: 700; letter-spacing: -0.01em; color: var(--np-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.np-app .np-col-count {',
    '  font-family: var(--np-mono); font-size: 11.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px;',
    '  background: var(--np-paper); color: var(--np-ink); border: 1px solid var(--np-line);',
    '}',
    '.np-app .np-col-body { padding: 4px 10px 12px; display: flex; flex-direction: column; gap: 10px; flex: 1; min-width: 0; }',
    '.np-app .np-col-empty {',
    '  border: 1px dashed var(--np-bd-strong); border-radius: 14px; padding: 22px 14px;',
    '  text-align: center; font-size: 12.5px; color: var(--np-muted); background: var(--np-paper);',
    '}',

    /* Kanban Card */
    '.np-app .np-card {',
    '  background: var(--np-paper); border: 1px solid var(--np-line); border-radius: 16px;',
    '  padding: 13px; box-shadow: var(--np-shadow-card); display: flex; flex-direction: column; gap: 9px;',
    '  transition: border-color 0.16s, transform 0.16s, box-shadow 0.16s; min-width: 0;',
    '}',
    '.np-app .np-card:hover { border-color: var(--np-bd-strong); transform: translateY(-1px); box-shadow: var(--np-shadow); }',
    '.np-app .np-card.is-dragging { opacity: 0.45; }',
    '.np-app .np-card.is-overdue { border-left: 3px solid var(--np-err-fg); }',
    '.np-app .np-card-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }',
    '.np-app .np-ref {',
    '  font-family: var(--np-mono); font-size: 11px; font-weight: 700; color: var(--np-ink);',
    '  background: var(--np-soft); border: 1px solid var(--np-line); padding: 2px 7px; border-radius: 8px;',
    '}',
    '.np-app .np-fila-tag { font-size: 11.5px; font-weight: 600; color: var(--np-muted); }',
    '.np-app .np-card-title {',
    '  background: transparent; border: none; padding: 0; text-align: left; width: 100%;',
    '  font-size: 14px; font-weight: 650; letter-spacing: -0.015em; color: var(--np-ink); line-height: 1.38;',
    '}',
    '.np-app .np-card-title:hover { text-decoration: underline; }',

    /* Badges */
    '.np-app .np-badges { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }',
    '.np-app .np-badge {',
    '  display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600;',
    '  padding: 2px 8px; border-radius: 999px; border: 1px solid transparent; line-height: 1.35;',
    '}',
    '.np-app .np-badge--team { color: var(--np-info-fg); background: var(--np-info-bg); border-color: var(--np-info-bd); }',
    '.np-app .np-badge--client { color: var(--np-warn-fg); background: var(--np-warn-bg); border-color: var(--np-warn-bd); }',
    '.np-app .np-badge--overdue { color: var(--np-err-fg); background: var(--np-err-bg); border-color: var(--np-err-bd); }',
    '.np-app .np-badge--today { color: var(--np-warn-fg); background: var(--np-warn-bg); border-color: var(--np-warn-bd); }',
    '.np-app .np-badge--ok { color: var(--np-ok-fg); background: var(--np-ok-bg); border-color: var(--np-ok-bd); }',
    '.np-app .np-badge--neutral { color: var(--np-ink-2); background: var(--np-soft); border-color: var(--np-line); }',
    '.np-app .np-badge--dark { color: var(--np-btn-fg); background: var(--np-btn-bg); border-color: var(--np-btn-bg); }',

    '.np-app .np-next-box {',
    '  background: var(--np-soft); border-radius: 12px; padding: 8px 10px;',
    '}',
    '.np-app .np-next-label { font-size: 10.5px; font-weight: 700; color: var(--np-muted); margin-bottom: 2px; }',
    '.np-app .np-next-text { font-size: 12.5px; color: var(--np-ink); line-height: 1.4; }',

    /* Checklist mini-progress on card */
    '.np-app .np-ck-mini { display: flex; flex-direction: column; gap: 5px; }',
    '.np-app .np-ck-mini-row { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--np-muted); gap: 6px; flex-wrap: wrap; }',
    '.np-app .np-ck-mini-row strong { color: var(--np-ink); }',
    '.np-app .np-progress { width: 100%; height: 4px; background: var(--np-line); border-radius: 999px; overflow: hidden; }',
    '.np-app .np-progress-fill { height: 100%; background: var(--np-ink); border-radius: 999px; }',
    '.np-app .np-party-chips { display: flex; flex-wrap: wrap; gap: 4px; }',
    '.np-app .np-party-chip {',
    '  font-size: 11px; padding: 2px 7px; border-radius: 8px; border: 1px solid var(--np-line);',
    '  background: var(--np-soft); color: var(--np-ink-2);',
    '}',
    '.np-app .np-party-chip.has-pend { background: var(--np-err-bg); border-color: var(--np-err-bd); color: var(--np-err-fg); font-weight: 600; }',

    /* Card Footer & Stage Controls */
    '.np-app .np-card-owner { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding-top: 8px; border-top: 1px solid var(--np-line); }',
    '.np-app .np-owner-info { display: flex; align-items: center; gap: 7px; min-width: 0; }',
    '.np-app .np-avatar {',
    '  width: 28px; height: 28px; border-radius: 50%; background: var(--np-av-1-bg); color: var(--np-av-1-fg);',
    '  font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;',
    '}',
    '.np-app .np-avatar.av-2 { background: var(--np-av-2-bg); color: var(--np-av-2-fg); }',
    '.np-app .np-avatar.av-3 { background: var(--np-av-3-bg); color: var(--np-av-3-fg); }',
    '.np-app .np-owner-name { font-size: 12px; font-weight: 600; color: var(--np-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.np-app .np-stage-ctl { display: flex; align-items: center; gap: 4px; }',
    '.np-app .np-stage-select {',
    '  flex: 1; min-width: 0; font-size: 12px; min-height: 30px; padding: 4px 8px; border: 1px solid var(--np-line);',
    '  border-radius: 10px; background: var(--np-soft); color: var(--np-ink);',
    '}',

    /* Native <dialog> for Drawer & Modal */
    '.np-app dialog.np-dialog {',
    '  padding: 0; border: none; background: transparent; color: var(--np-ink);',
    '  max-width: 100vw; max-height: 100dvh; overflow: visible;',
    '}',
    '.np-app dialog.np-dialog::backdrop { background: rgba(11, 16, 24, 0.52); }',
    '.np-app dialog.np-dialog:not([open]) { display: none; }',
    '.np-app dialog.np-dialog.np-dialog--drawer {',
    '  margin: 0 0 0 auto; width: min(660px, 100vw); height: 100dvh;',
    '}',
    '.np-app dialog.np-dialog.np-dialog--modal {',
    '  margin: auto; width: min(560px, calc(100vw - 24px)); max-height: calc(100dvh - 24px);',
    '}',
    '.np-app .np-drawer {',
    '  width: 100%; height: 100%; background: var(--np-paper); color: var(--np-ink);',
    '  display: flex; flex-direction: column; box-shadow: -10px 0 36px rgba(11, 16, 24, 0.2);',
    '  overscroll-behavior: contain; animation: np-glide 0.2s ease-out;',
    '}',
    '.np-app .np-modal {',
    '  width: 100%; max-height: calc(100dvh - 24px); background: var(--np-paper); color: var(--np-ink);',
    '  border-radius: 22px; border: 1px solid var(--np-line); display: flex; flex-direction: column;',
    '  box-shadow: 0 20px 50px rgba(11, 16, 24, 0.26); overflow: hidden; overscroll-behavior: contain;',
    '  animation: np-slide-in 0.18s ease-out;',
    '}',
    '.np-app .np-drawer-head {',
    '  background: var(--np-paper); color: var(--np-ink); padding: 16px 20px; flex-shrink: 0;',
    '  border-bottom: 1px solid var(--np-line);',
    '  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;',
    '}',
    '.np-app .np-drawer-title { font-family: var(--np-sans); font-size: 18px; font-weight: 700; letter-spacing: -0.025em; color: var(--np-ink); margin-top: 6px; }',
    '.np-app .np-ref-disclaimer { font-size: 11.5px; color: var(--np-muted); margin-top: 3px; }',
    '.np-app .np-drawer-stagebar {',
    '  background: var(--np-soft); border-bottom: 1px solid var(--np-line); padding: 10px 20px; flex-shrink: 0;',
    '  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;',
    '}',
    '.np-app .np-tabs {',
    '  display: flex; gap: 6px; padding: 10px 20px; background: var(--np-paper); border-bottom: 1px solid var(--np-line);',
    '  overflow-x: auto; flex-shrink: 0; -webkit-overflow-scrolling: touch;',
    '}',
    '.np-app .np-tab {',
    '  background: var(--np-soft); border: 1px solid transparent; border-radius: 999px; padding: 7px 14px; min-height: 36px;',
    '  font-size: 12.5px; font-weight: 600; color: var(--np-muted); white-space: nowrap;',
    '}',
    '.np-app .np-tab:hover { color: var(--np-ink); background: var(--np-hover); }',
    '.np-app .np-tab.is-active { background: var(--np-btn-bg); color: var(--np-btn-fg); }',
    '.np-app .np-drawer-body { padding: 16px 20px 24px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 14px; min-height: 0; background: var(--np-fog); }',
    '.np-app .np-section {',
    '  border: 1px solid var(--np-line); border-radius: 16px; padding: 14px; background: var(--np-paper);',
    '  display: flex; flex-direction: column; gap: 10px; min-width: 0;',
    '}',
    '.np-app .np-section-title { font-size: 13px; font-weight: 700; letter-spacing: -0.01em; color: var(--np-ink); }',
    '.np-app .np-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }',
    '.np-app .np-alert {',
    '  padding: 10px 12px; border-radius: 12px; font-size: 12px; border: 1px solid var(--np-warn-bd);',
    '  background: var(--np-warn-bg); color: var(--np-warn-fg);',
    '}',
    '.np-app .np-alert--neutral { border-color: var(--np-line); background: var(--np-soft); color: var(--np-ink-2); }',

    /* Party Checklist Cards inside Drawer */
    '.np-app .np-party-box {',
    '  border: 1px solid var(--np-line); border-radius: 16px; overflow: hidden; background: var(--np-paper);',
    '}',
    '.np-app .np-party-head {',
    '  padding: 11px 14px; background: var(--np-soft); border-bottom: 1px solid var(--np-line);',
    '  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;',
    '}',
    '.np-app .np-party-name { font-size: 13.5px; font-weight: 700; color: var(--np-ink); }',
    '.np-app .np-party-role { font-size: 12px; color: var(--np-muted); }',
    '.np-app .np-ck-list { list-style: none; display: flex; flex-direction: column; }',
    '.np-app .np-ck-item {',
    '  padding: 9px 14px; border-bottom: 1px solid var(--np-line); display: flex; align-items: flex-start; gap: 8px;',
    '}',
    '.np-app .np-ck-item:last-child { border-bottom: none; }',
    '.np-app .np-ck-item.is-done { background: var(--np-soft); }',
    '.np-app .np-ck-label {',
    '  display: flex; align-items: flex-start; gap: 10px; flex: 1; min-width: 0; cursor: pointer; padding: 2px 0;',
    '}',
    '.np-app .np-ck-label input[type="checkbox"] {',
    '  margin-top: 2px; width: 18px; height: 18px; accent-color: var(--np-ink); flex-shrink: 0; cursor: pointer;',
    '}',
    '.np-app .np-ck-content { flex: 1; min-width: 0; }',
    '.np-app .np-ck-text { font-size: 13px; color: var(--np-ink); font-weight: 500; }',
    '.np-app .np-ck-item.is-done .np-ck-text { text-decoration: line-through; color: var(--np-muted); }',
    '.np-app .np-ck-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; font-size: 11.5px; color: var(--np-muted); align-items: center; }',
    '.np-app .np-ck-actions { display: flex; gap: 4px; flex-shrink: 0; align-items: center; }',

    /* Guias & Timeline */
    '.np-app .np-daje-card {',
    '  border: 1px solid var(--np-line); border-radius: 12px; padding: 10px 12px; background: var(--np-soft);',
    '  display: flex; flex-direction: column; gap: 6px;',
    '}',
    '.np-app .np-daje-num { font-family: var(--np-mono); font-size: 13.5px; font-weight: 700; color: var(--np-ink); letter-spacing: 0.02em; }',
    '.np-app .np-timeline { list-style: none; display: flex; flex-direction: column; gap: 8px; }',
    '.np-app .np-timeline-item {',
    '  border-left: 2px solid var(--np-bd-strong); padding: 4px 0 4px 10px; font-size: 12.5px;',
    '}',
    '.np-app .np-timeline-meta { font-size: 11.5px; color: var(--np-muted); margin-bottom: 2px; }',

    /* Toast */
    '.np-app .np-toast {',
    '  position: fixed; bottom: 18px; right: 18px; z-index: 9999;',
    '  background: var(--np-btn-bg); color: var(--np-btn-fg); padding: 10px 16px; border-radius: 14px;',
    '  font-size: 13px; font-weight: 500; box-shadow: 0 10px 26px rgba(0, 0, 0, 0.25); max-width: min(360px, calc(100vw - 32px));',
    '  animation: np-slide-in 0.18s ease-out;',
    '}',

    /* Responsive & Touch Targets */
    '@media (max-width: 960px) {',
    '  .np-app .np-kpi-bar { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
    '  .np-app .np-filters-drawer { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
    '}',
    '@media (max-width: 768px) {',
    '  .np-app .np-input, .np-app .np-select, .np-app .np-textarea, .np-app .np-stage-select, .np-app .np-search-input { font-size: 16px; }',
    '}',
    '@media (max-width: 640px) {',
    '  .np-app[data-notare-pedidos="1"] { border-radius: 16px; }',
    '  .np-app .np-header { padding: 12px; gap: 10px; }',
    '  .np-app .np-title { font-size: 18px; }',
    '  .np-app .np-header-actions { width: 100%; }',
    '  .np-app .np-header-actions .np-btn { flex: 1 1 auto; min-height: 45px; }',
    '  .np-app .np-more-bar, .np-app .np-toolbar, .np-app .np-pipeline, .np-app .np-board-wrap { padding-left: 12px; padding-right: 12px; }',
    '  .np-app .np-kpi-bar { padding: 10px 12px; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }',
    '  .np-app .np-filters-drawer { grid-template-columns: minmax(0, 1fr); }',
    '  .np-app .np-btn, .np-app .np-btn-sm, .np-app .np-btn-xs, .np-app .np-stage-pill, .np-app .np-tab { min-height: 45px; }',
    '  .np-app .np-btn-xs { min-width: 45px; }',
    '  .np-app .np-input, .np-app .np-select, .np-app .np-stage-select, .np-app .np-search-input { min-height: 44px; }',
    '  .np-app .np-check-inline { min-height: 44px; }',
    '  .np-app .np-check-inline input[type="checkbox"], .np-app .np-ck-label input[type="checkbox"] { width: 20px; height: 20px; }',
    '  .np-app .np-ck-label { min-height: 44px; padding: 6px 0; }',
    '  .np-app .np-col { flex: 0 0 min(84vw, 310px); width: min(84vw, 310px); }',
    '  .np-app .np-board.is-single-stage .np-col { flex: 1 1 100%; width: 100%; }',
    '  .np-app .np-grid-2 { grid-template-columns: minmax(0, 1fr); }',
    '  .np-app dialog.np-dialog.np-dialog--drawer, .np-app dialog.np-dialog.np-dialog--modal {',
    '    margin: 0; width: 100vw; max-width: 100vw; height: 100dvh; max-height: 100dvh;',
    '  }',
    '  .np-app .np-modal { height: 100%; max-height: 100dvh; border-radius: 0; border: none; }',
    '  .np-app .np-drawer-body, .np-app .np-drawer-head, .np-app .np-drawer-stagebar, .np-app .np-tabs { padding-left: 12px; padding-right: 12px; }',
    '  .np-app .np-ck-item { flex-wrap: wrap; }',
    '  .np-app .np-ck-actions { width: 100%; justify-content: flex-end; }',
    '}',
    '@media (prefers-reduced-motion: reduce) {',
    '  .np-app *, .np-app *::before, .np-app *::after { transition: none !important; animation: none !important; }',
    '}'
  ].join('\n');

  /* ========================================================================
     5. Controlador de instância montada em `root`
     ======================================================================== */

  function createInstance(rootEl) {
    var state = createSeedState();
    var toastTimer = null;
    var destroyed = false;
    var triggerFocusDesc = null;
    var pendingDialogFocus = false;
    var pendingRestoreTrigger = false;
    var outerDialog = rootEl && typeof rootEl.closest === 'function' ? rootEl.closest('dialog') : null;

    var appEl = document.createElement('div');
    appEl.className = 'np-app';
    appEl.setAttribute('data-notare-pedidos', '1');
    appEl.setAttribute('lang', 'pt-BR');

    var styleEl = document.createElement('style');
    styleEl.setAttribute('data-np-style', '1');
    styleEl.textContent = SCOPED_CSS;

    var contentEl = document.createElement('div');
    contentEl.className = 'np-content';

    var dialogEl = document.createElement('dialog');
    dialogEl.className = 'np-dialog';
    dialogEl.setAttribute('aria-modal', 'true');

    rootEl.innerHTML = '';
    appEl.appendChild(styleEl);
    appEl.appendChild(contentEl);
    appEl.appendChild(dialogEl);
    rootEl.appendChild(appEl);

    function captureFocusDescriptor(el) {
      if (!el || !appEl.contains(el)) return null;
      var desc = {
        inDialog: dialogEl.contains(el),
        id: el.id || '',
        filter: el.getAttribute ? (el.getAttribute('data-filter') || '') : '',
        action: el.getAttribute ? (el.getAttribute('data-action') || '') : '',
        dataId: el.getAttribute ? (el.getAttribute('data-id') || '') : '',
        dataStage: el.getAttribute ? (el.getAttribute('data-stage') || '') : '',
        dataTab: el.getAttribute ? (el.getAttribute('data-tab') || '') : '',
        dataParty: el.getAttribute ? (el.getAttribute('data-party') || '') : '',
        dataItem: el.getAttribute ? (el.getAttribute('data-item') || '') : '',
        dataDelta: el.getAttribute ? (el.getAttribute('data-delta') || '') : '',
        dataWait: el.getAttribute ? (el.getAttribute('data-wait') || '') : '',
        dataBucket: el.getAttribute ? (el.getAttribute('data-bucket') || '') : '',
        dataDaje: el.getAttribute ? (el.getAttribute('data-daje') || '') : '',
        selStart: null,
        selEnd: null
      };
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        try {
          if (typeof el.selectionStart === 'number') {
            desc.selStart = el.selectionStart;
            desc.selEnd = el.selectionEnd;
          }
        } catch (err) {}
      }
      return desc;
    }

    function escapeAttrSelector(v) {
      return String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    }

    function findElementByDescriptor(container, desc) {
      if (!container || !desc || typeof container.querySelector !== 'function') return null;
      if (desc.id) {
        var byId = container.querySelector('[id="' + escapeAttrSelector(desc.id) + '"]');
        if (byId) return byId;
      }
      if (desc.filter) {
        var byFilter = container.querySelector('[data-filter="' + escapeAttrSelector(desc.filter) + '"]');
        if (byFilter) return byFilter;
      }
      if (desc.action) {
        var sel = '[data-action="' + escapeAttrSelector(desc.action) + '"]';
        if (desc.dataId) sel += '[data-id="' + escapeAttrSelector(desc.dataId) + '"]';
        if (desc.dataStage) sel += '[data-stage="' + escapeAttrSelector(desc.dataStage) + '"]';
        if (desc.dataTab) sel += '[data-tab="' + escapeAttrSelector(desc.dataTab) + '"]';
        if (desc.dataParty) sel += '[data-party="' + escapeAttrSelector(desc.dataParty) + '"]';
        if (desc.dataItem) sel += '[data-item="' + escapeAttrSelector(desc.dataItem) + '"]';
        if (desc.dataDelta) sel += '[data-delta="' + escapeAttrSelector(desc.dataDelta) + '"]';
        if (desc.dataWait) sel += '[data-wait="' + escapeAttrSelector(desc.dataWait) + '"]';
        if (desc.dataBucket) sel += '[data-bucket="' + escapeAttrSelector(desc.dataBucket) + '"]';
        if (desc.dataDaje) sel += '[data-daje="' + escapeAttrSelector(desc.dataDaje) + '"]';
        var byAction = container.querySelector(sel);
        if (byAction) return byAction;
      }
      return null;
    }

    function focusSafe(el, desc) {
      if (!el || typeof el.focus !== 'function') return;
      try {
        el.focus({ preventScroll: true });
      } catch (err) {
        try { el.focus(); } catch (err2) {}
      }
      if (desc && desc.selStart !== null && typeof el.setSelectionRange === 'function') {
        try { el.setSelectionRange(desc.selStart, desc.selEnd); } catch (err3) {}
      }
    }

    function openDetail(pedidoId, triggerEl) {
      triggerFocusDesc = captureFocusDescriptor(triggerEl || (typeof document !== 'undefined' ? document.activeElement : null));
      state.selectedPedidoId = pedidoId;
      state.showNewModal = false;
      state.activeDetailTab = 'geral';
      state.showAddPartyForm = false;
      pendingDialogFocus = true;
      render();
    }

    function openNewModal(triggerEl) {
      triggerFocusDesc = captureFocusDescriptor(triggerEl || (typeof document !== 'undefined' ? document.activeElement : null));
      state.selectedPedidoId = null;
      state.showNewModal = true;
      state.showAddPartyForm = false;
      pendingDialogFocus = true;
      render();
    }

    function closeOverlay() {
      var hadOpen = Boolean(state.selectedPedidoId || state.showNewModal);
      state.selectedPedidoId = null;
      state.showNewModal = false;
      state.showAddPartyForm = false;
      if (hadOpen) pendingRestoreTrigger = true;
      render();
    }

    function showToast(msg) {
      state.toast = msg;
      if (toastTimer) clearTimeout(toastTimer);
      render();
      toastTimer = setTimeout(function () {
        if (destroyed) return;
        state.toast = null;
        render();
      }, 3200);
    }

    function findPedido(id) {
      for (var i = 0; i < state.pedidos.length; i++) {
        if (state.pedidos[i].id === id) return state.pedidos[i];
      }
      return null;
    }

    function addHistory(pedido, tipo, texto) {
      var owner = TEAM_MAP[pedido.responsavelId];
      pedido.historico.unshift({
        id: uid('h'),
        data: nowLabel(),
        autor: owner ? owner.nome : 'Equipe (demo)',
        tipo: tipo,
        texto: texto
      });
    }

    function getFilteredPedidos() {
      var f = state.filters;
      var q = (f.busca || '').trim().toLowerCase();
      var result = [];

      for (var i = 0; i < state.pedidos.length; i++) {
        var p = state.pedidos[i];
        if (f.filaId !== 'all' && p.filaId !== f.filaId) continue;
        if (f.responsavelId !== 'all' && p.responsavelId !== f.responsavelId) continue;
        if (f.esperaDe !== 'all' && p.esperaDe !== f.esperaDe) continue;
        if (f.etapaFoco !== 'all' && p.etapa !== f.etapaFoco) continue;

        var ck = getChecklistStats(p);
        var dtState = compareDateToToday(p.prazo);
        if (f.situacao === 'atrasados' && dtState !== 'overdue') continue;
        if (f.situacao === 'hoje' && dtState !== 'today') continue;
        if (f.situacao === 'pendencias' && ck.pendencias === 0) continue;
        if (f.situacao === 'completos' && (ck.total === 0 || ck.done !== ck.total)) continue;

        if (q) {
          var haystack = [
            p.referencia,
            p.titulo,
            p.proximaAcao,
            p.vizWiseRef,
            p.contatoFicticio,
            TEAM_MAP[p.responsavelId] ? TEAM_MAP[p.responsavelId].nome : '',
            FILA_MAP[p.filaId] ? FILA_MAP[p.filaId].label : ''
          ];
          for (var j = 0; j < p.partes.length; j++) {
            haystack.push(p.partes[j].nome);
            haystack.push(p.partes[j].papel);
          }
          if (haystack.join(' ').toLowerCase().indexOf(q) === -1) continue;
        }

        result.push(p);
      }
      return result;
    }

    function hasActiveFilters() {
      var f = state.filters;
      return Boolean(
        (f.busca && f.busca.trim()) ||
        f.filaId !== 'all' ||
        f.responsavelId !== 'all' ||
        f.esperaDe !== 'all' ||
        f.situacao !== 'all' ||
        f.etapaFoco !== 'all' ||
        f.ocultarVazias
      );
    }

    /* ----- Mutações de estado em memória ----- */

    function movePedidoStage(pedidoId, newStageId) {
      var p = findPedido(pedidoId);
      if (!p || !STAGE_MAP[newStageId] || p.etapa === newStageId) return;
      var oldLabel = STAGE_MAP[p.etapa] ? STAGE_MAP[p.etapa].label : p.etapa;
      var newLabel = STAGE_MAP[newStageId].label;
      p.etapa = newStageId;
      addHistory(p, 'etapa', 'Etapa alterada de "' + oldLabel + '" para "' + newLabel + '".');
      showToast(p.referencia + ' movido para ' + newLabel + '.');
    }

    function stepPedidoStage(pedidoId, delta) {
      var p = findPedido(pedidoId);
      if (!p) return;
      var idx = getStageIndex(p.etapa) + delta;
      if (idx < 0 || idx >= STAGES.length) return;
      movePedidoStage(pedidoId, STAGES[idx].id);
    }

    function changeOwner(pedidoId, ownerId) {
      var p = findPedido(pedidoId);
      if (!p || !TEAM_MAP[ownerId] || p.responsavelId === ownerId) return;
      var oldName = TEAM_MAP[p.responsavelId] ? TEAM_MAP[p.responsavelId].nome : '-';
      p.responsavelId = ownerId;
      addHistory(p, 'sistema', 'Responsável alterado de ' + oldName + ' para ' + TEAM_MAP[ownerId].nome + '.');
      showToast('Responsável atualizado para ' + TEAM_MAP[ownerId].nome + '.');
    }

    function toggleWaitOwner(pedidoId, target) {
      var p = findPedido(pedidoId);
      if (!p || (target !== 'equipe' && target !== 'cliente')) return;
      if (p.esperaDe === target) return;
      p.esperaDe = target;
      addHistory(p, 'sistema', 'Situação de espera alterada para: ' + (target === 'equipe' ? 'Aguardando equipe' : 'Aguardando cliente') + '.');
      showToast('Espera atualizada: ' + (target === 'equipe' ? 'Aguardando equipe' : 'Aguardando cliente') + '.');
    }

    function addWaitHours(pedidoId, bucket, delta) {
      var p = findPedido(pedidoId);
      if (!p) return;
      if (bucket === 'equipe') {
        p.tempoEquipeHoras = Math.max(0, (Number(p.tempoEquipeHoras) || 0) + delta);
      } else {
        p.tempoClienteHoras = Math.max(0, (Number(p.tempoClienteHoras) || 0) + delta);
      }
      render();
    }

    function toggleChecklistItem(pedidoId, partyId, itemId) {
      var p = findPedido(pedidoId);
      if (!p) return;
      for (var i = 0; i < p.partes.length; i++) {
        if (p.partes[i].id !== partyId) continue;
        var list = p.partes[i].checklist || [];
        for (var j = 0; j < list.length; j++) {
          if (list[j].id === itemId) {
            list[j].concluido = !list[j].concluido;
            addHistory(
              p,
              'checklist',
              (list[j].concluido ? 'Concluído' : 'Reaberto') + ' item de ' + p.partes[i].nome + ': "' + list[j].item + '".'
            );
            render();
            return;
          }
        }
      }
    }

    function toggleChecklistPendencia(pedidoId, partyId, itemId) {
      var p = findPedido(pedidoId);
      if (!p) return;
      for (var i = 0; i < p.partes.length; i++) {
        if (p.partes[i].id !== partyId) continue;
        var list = p.partes[i].checklist || [];
        for (var j = 0; j < list.length; j++) {
          if (list[j].id === itemId) {
            list[j].pendencia = !list[j].pendencia;
            render();
            return;
          }
        }
      }
    }

    function removeChecklistItem(pedidoId, partyId, itemId) {
      var p = findPedido(pedidoId);
      if (!p) return;
      for (var i = 0; i < p.partes.length; i++) {
        if (p.partes[i].id !== partyId) continue;
        p.partes[i].checklist = (p.partes[i].checklist || []).filter(function (it) {
          return it.id !== itemId;
        });
        showToast('Item removido do checklist.');
        return;
      }
    }

    function togglePartyVerification(pedidoId, partyId) {
      var p = findPedido(pedidoId);
      if (!p) return;
      for (var i = 0; i < p.partes.length; i++) {
        if (p.partes[i].id === partyId) {
          p.partes[i].autorizacaoVerificada = !p.partes[i].autorizacaoVerificada;
          addHistory(
            p,
            'sistema',
            'Vínculo/identidade de ' + p.partes[i].nome + ' marcado como: ' +
              (p.partes[i].autorizacaoVerificada ? 'Verificado' : 'Pendente de verificação') + '.'
          );
          render();
          return;
        }
      }
    }

    function resetDemo() {
      state = createSeedState();
      showToast('Demonstração restaurada ao estado inicial em memória.');
    }

    /* ========================================================================
       6. Renderização HTML (templates puros com escapeHtml)
       ======================================================================== */

    function renderDeadlineBadge(iso) {
      var status = compareDateToToday(iso);
      var label = formatDateBR(iso);
      if (status === 'overdue') {
        return '<span class="np-badge np-badge--overdue">Atrasado · ' + escapeHtml(label) + '</span>';
      }
      if (status === 'today') {
        return '<span class="np-badge np-badge--today">Vence hoje · ' + escapeHtml(label) + '</span>';
      }
      if (status === 'upcoming') {
        return '<span class="np-badge np-badge--neutral">Prazo · ' + escapeHtml(label) + '</span>';
      }
      return '<span class="np-badge np-badge--neutral">Sem prazo</span>';
    }

    function renderDajeStatusBadge(status) {
      if (status === 'Confirmado na fonte') {
        return '<span class="np-badge np-badge--ok">' + escapeHtml(status) + '</span>';
      }
      if (status === 'Pagamento não localizado' || status === 'Divergência') {
        return '<span class="np-badge np-badge--overdue">' + escapeHtml(status) + '</span>';
      }
      if (status === 'Consulta indisponível') {
        return '<span class="np-badge np-badge--today">' + escapeHtml(status) + '</span>';
      }
      return '<span class="np-badge np-badge--neutral">' + escapeHtml(status) + '</span>';
    }

    function renderCard(p) {
      var owner = TEAM_MAP[p.responsavelId] || { nome: 'Não atribuído', iniciais: '??' };
      var fila = FILA_MAP[p.filaId] || { label: p.filaId };
      var ck = getChecklistStats(p);
      var dtStatus = compareDateToToday(p.prazo);
      var stageIdx = getStageIndex(p.etapa);

      var ownerIdx = TEAM.indexOf(owner);
      var avTone = ownerIdx >= 0 ? (' av-' + ((ownerIdx % 3) + 1)) : '';
      var partyChips = [];
      for (var i = 0; i < p.partes.length; i++) {
        var pt = p.partes[i];
        var ps = getPartyStats(pt);
        if (ps.pendencias > 0) {
          partyChips.push('<span class="np-party-chip has-pend">' + escapeHtml(pt.papel) + ' (' + ps.pendencias + ' pend.)</span>');
        }
      }

      var stageOptions = [];
      for (var s = 0; s < STAGES.length; s++) {
        var st = STAGES[s];
        stageOptions.push(
          '<option value="' + escapeHtml(st.id) + '"' + (st.id === p.etapa ? ' selected' : '') + '>' +
          st.order + '. ' + escapeHtml(st.label) + '</option>'
        );
      }

      var waitSummary = 'Equipe: ' + formatHours(p.tempoEquipeHoras) + ' · Cliente: ' + formatHours(p.tempoClienteHoras);

      return [
        '<article class="np-card' + (dtStatus === 'overdue' ? ' is-overdue' : '') + (state.draggingId === p.id ? ' is-dragging' : '') + '" draggable="true" data-pedido-id="' + escapeHtml(p.id) + '">',
        '  <div class="np-card-top">',
        '    <span class="np-ref" title="Referência interna de atendimento — não equivale a protocolo oficial">' + escapeHtml(p.referencia) + '</span>',
        '    <span class="np-fila-tag">' + escapeHtml(fila.label) + '</span>',
        '  </div>',
        '  <button type="button" class="np-card-title" data-action="open-detail" data-id="' + escapeHtml(p.id) + '">' + escapeHtml(p.titulo) + '</button>',
        '  <div class="np-badges">',
        p.esperaDe === 'equipe'
          ? '    <span class="np-badge np-badge--team" title="' + escapeHtml(waitSummary) + '">Equipe · ' + escapeHtml(formatHours(p.tempoEquipeHoras)) + '</span>'
          : '    <span class="np-badge np-badge--client" title="' + escapeHtml(waitSummary) + '">Cliente · ' + escapeHtml(formatHours(p.tempoClienteHoras)) + '</span>',
        '    ' + renderDeadlineBadge(p.prazo),
        p.telefoneCompartilhado
          ? '    <span class="np-badge np-badge--neutral" title="Telefone compartilhado entre pedidos — validar identidade">Canal compartilhado</span>'
          : '',
        '  </div>',
        '  <div class="np-next-box">',
        '    <div class="np-next-label">Próxima ação</div>',
        '    <div class="np-next-text">' + escapeHtml(p.proximaAcao || 'Definir próxima ação') + '</div>',
        '  </div>',
        '  <div class="np-ck-mini">',
        '    <div class="np-ck-mini-row">',
        '      <span>Checklist <strong>' + ck.done + '/' + ck.total + '</strong></span>',
        ck.pendencias > 0
          ? '      <span class="np-badge np-badge--overdue">' + ck.pendencias + (ck.pendencias === 1 ? ' pendência' : ' pendências') + '</span>'
          : '      <span class="np-badge np-badge--ok">Sem pendências</span>',
        '    </div>',
        '    <div class="np-progress" aria-hidden="true"><div class="np-progress-fill" style="width:' + ck.percent + '%"></div></div>',
        partyChips.length ? '    <div class="np-party-chips">' + partyChips.join('') + '</div>' : '',
        '  </div>',
        '  <div class="np-card-owner">',
        '    <div class="np-owner-info">',
        '      <span class="np-avatar' + avTone + '" aria-hidden="true">' + escapeHtml(owner.iniciais) + '</span>',
        '      <span class="np-owner-name" title="' + escapeHtml(owner.nome) + '">' + escapeHtml(owner.nome) + '</span>',
        '    </div>',
        '    <button type="button" class="np-btn np-btn-soft np-btn-xs" data-action="open-detail" data-id="' + escapeHtml(p.id) + '">Detalhes</button>',
        '  </div>',
        '  <div class="np-stage-ctl">',
        '    <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="step-stage" data-id="' + escapeHtml(p.id) + '" data-delta="-1" title="Recuar etapa" aria-label="Recuar etapa"' + (stageIdx === 0 ? ' disabled' : '') + '>←</button>',
        '    <select class="np-stage-select" data-action="card-stage-select" data-id="' + escapeHtml(p.id) + '" aria-label="Alterar etapa do pedido ' + escapeHtml(p.referencia) + '">',
        stageOptions.join(''),
        '    </select>',
        '    <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="step-stage" data-id="' + escapeHtml(p.id) + '" data-delta="1" title="Avançar etapa" aria-label="Avançar etapa"' + (stageIdx === STAGES.length - 1 ? ' disabled' : '') + '>→</button>',
        '  </div>',
        '</article>'
      ].join('\n');
    }

    function renderDetailDrawer(p) {
      var fila = FILA_MAP[p.filaId] || { setor: 'Notas', fila: p.filaId, label: p.filaId };
      var ck = getChecklistStats(p);
      var stageIdx = getStageIndex(p.etapa);

      var stageOptions = STAGES.map(function (st) {
        return '<option value="' + escapeHtml(st.id) + '"' + (st.id === p.etapa ? ' selected' : '') + '>' + st.order + '. ' + escapeHtml(st.label) + '</option>';
      }).join('');

      var ownerOptions = TEAM.map(function (m) {
        return '<option value="' + escapeHtml(m.id) + '"' + (m.id === p.responsavelId ? ' selected' : '') + '>' + escapeHtml(m.nome) + ' — ' + escapeHtml(m.cargo) + '</option>';
      }).join('');

      var bodyHtml = '';

      if (state.activeDetailTab === 'geral') {
        bodyHtml = [
          p.telefoneCompartilhado
            ? '<div class="np-alert"><strong>Atenção — Canal compartilhado:</strong> ' + escapeHtml(p.contatoFicticio) + '. Verificar vínculo e autorização da parte antes de informar andamento restrito.</div>'
            : '',
          '<div class="np-section">',
          '  <div class="np-section-title">Responsável e tempo de espera</div>',
          '  <div class="np-field">',
          '    <label class="np-field-label" for="np-detail-owner">Responsável técnico</label>',
          '    <select id="np-detail-owner" class="np-select" data-action="detail-owner" data-id="' + escapeHtml(p.id) + '">' + ownerOptions + '</select>',
          '  </div>',
          '  <div class="np-grid-2">',
          '    <div>',
          '      <div class="np-field-label" style="margin-bottom:5px;">Situação atual da espera</div>',
          '      <div style="display:flex;gap:6px;flex-wrap:wrap;">',
          '        <button type="button" class="np-btn np-btn-sm ' + (p.esperaDe === 'equipe' ? 'np-btn-primary' : 'np-btn-outline') + '" data-action="set-wait" data-id="' + escapeHtml(p.id) + '" data-wait="equipe" aria-pressed="' + (p.esperaDe === 'equipe' ? 'true' : 'false') + '">Aguardando equipe</button>',
          '        <button type="button" class="np-btn np-btn-sm ' + (p.esperaDe === 'cliente' ? 'np-btn-primary' : 'np-btn-outline') + '" data-action="set-wait" data-id="' + escapeHtml(p.id) + '" data-wait="cliente" aria-pressed="' + (p.esperaDe === 'cliente' ? 'true' : 'false') + '">Aguardando cliente</button>',
          '      </div>',
          '    </div>',
          '    <div>',
          '      <div class="np-field-label" style="margin-bottom:5px;">Tempo acumulado (simulação)</div>',
          '      <div style="display:flex;flex-direction:column;gap:6px;font-size:12.5px;">',
          '        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">',
          '          <span>Equipe: <strong>' + escapeHtml(formatHours(p.tempoEquipeHoras)) + '</strong></span>',
          '          <span style="display:flex;gap:4px;">',
          '            <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="bump-hours" data-id="' + escapeHtml(p.id) + '" data-bucket="equipe" data-delta="1" aria-label="Somar 1 hora ao tempo da equipe">+1h</button>',
          '            <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="bump-hours" data-id="' + escapeHtml(p.id) + '" data-bucket="equipe" data-delta="4" aria-label="Somar 4 horas ao tempo da equipe">+4h</button>',
          '          </span>',
          '        </div>',
          '        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">',
          '          <span>Cliente: <strong>' + escapeHtml(formatHours(p.tempoClienteHoras)) + '</strong></span>',
          '          <span style="display:flex;gap:4px;">',
          '            <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="bump-hours" data-id="' + escapeHtml(p.id) + '" data-bucket="cliente" data-delta="2" aria-label="Somar 2 horas ao tempo do cliente">+2h</button>',
          '            <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="bump-hours" data-id="' + escapeHtml(p.id) + '" data-bucket="cliente" data-delta="24" aria-label="Somar 1 dia ao tempo do cliente">+1d</button>',
          '          </span>',
          '        </div>',
          '      </div>',
          '    </div>',
          '  </div>',
          '</div>',

          '<form class="np-section" data-form="update-next-action" data-id="' + escapeHtml(p.id) + '">',
          '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">',
          '    <div class="np-section-title">Próxima ação e prazo</div>',
          '    ' + renderDeadlineBadge(p.prazo),
          '  </div>',
          '  <div class="np-field">',
          '    <label class="np-field-label" for="np-next-input">Descrição da próxima ação obrigatória</label>',
          '    <textarea id="np-next-input" name="proximaAcao" class="np-textarea" required>' + escapeHtml(p.proximaAcao) + '</textarea>',
          '  </div>',
          '  <div class="np-grid-2">',
          '    <div class="np-field">',
          '      <label class="np-field-label" for="np-prazo-input">Prazo de retorno</label>',
          '      <input id="np-prazo-input" name="prazo" type="date" class="np-input" value="' + escapeHtml(p.prazo || '') + '" required>',
          '    </div>',
          '    <div class="np-field">',
          '      <label class="np-field-label" for="np-vw-input">' + (fila.setor === 'Protesto' ? 'Contato de referência (fictício)' : 'Referência Viz Wise (fictícia)') + '</label>',
          '      <input id="np-vw-input" name="vizWiseRef" type="text" class="np-input" value="' + escapeHtml(fila.setor === 'Protesto' ? p.contatoFicticio : p.vizWiseRef) + '" placeholder="Opcional">',
          '    </div>',
          '  </div>',
          '  <div class="np-field">',
          '    <label class="np-field-label" for="np-resumo-input">Resumo interno do pedido</label>',
          '    <textarea id="np-resumo-input" name="resumo" class="np-textarea">' + escapeHtml(p.resumo) + '</textarea>',
          '  </div>',
          '  <div style="display:flex;justify-content:flex-end;gap:8px;">',
          '    <button type="submit" class="np-btn np-btn-primary np-btn-sm">Salvar próxima ação e dados</button>',
          '  </div>',
          '</form>',

          '<div class="np-section">',
          '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">',
          '    <div class="np-section-title">Resumo do checklist por parte</div>',
          '    <button type="button" class="np-btn np-btn-outline np-btn-sm" data-action="switch-tab" data-tab="checklist">Abrir checklist completo (' + ck.done + '/' + ck.total + ')</button>',
          '  </div>',
          '  <div class="np-progress" aria-hidden="true"><div class="np-progress-fill" style="width:' + ck.percent + '%"></div></div>',
          '  <div style="font-size:12.5px;color:var(--np-ink-2);">',
          '    <strong>' + p.partes.length + '</strong> parte(s) vinculada(s) · <strong>' + ck.done + '</strong> de <strong>' + ck.total + '</strong> item(ns) concluído(s) · <strong>' + ck.pendencias + '</strong> pendência(s) aberta(s).',
          '  </div>',
          '</div>'
        ].join('\n');
      } else if (state.activeDetailTab === 'checklist') {
        var partyBlocks = p.partes.map(function (pt) {
          var ps = getPartyStats(pt);
          var itemsHtml = (pt.checklist || []).map(function (it) {
            var dtBadge = it.concluido ? '<span class="np-badge np-badge--ok">Concluído</span>' : renderDeadlineBadge(it.prazo);
            var ckInputId = 'np-ck-' + escapeHtml(it.id);
            return [
              '<li class="np-ck-item' + (it.concluido ? ' is-done' : '') + '">',
              '  <label class="np-ck-label" for="' + ckInputId + '">',
              '    <input id="' + ckInputId + '" type="checkbox" data-action="toggle-ck" data-id="' + escapeHtml(p.id) + '" data-party="' + escapeHtml(pt.id) + '" data-item="' + escapeHtml(it.id) + '"' + (it.concluido ? ' checked' : '') + '>',
              '    <span class="np-ck-content">',
              '      <span class="np-ck-text">' + escapeHtml(it.item) + '</span>',
              '      <span class="np-ck-meta">',
              '        <span>Retorno: <strong>' + escapeHtml(it.responsavelRetorno) + '</strong></span>',
              '        ' + dtBadge,
              !it.concluido && it.pendencia ? '        <span class="np-badge np-badge--overdue">Pendência ativa</span>' : '',
              '      </span>',
              '    </span>',
              '  </label>',
              '  <div class="np-ck-actions">',
              !it.concluido
                ? '    <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="toggle-pend" data-id="' + escapeHtml(p.id) + '" data-party="' + escapeHtml(pt.id) + '" data-item="' + escapeHtml(it.id) + '" title="Alternar marcação de pendência">' + (it.pendencia ? 'Tirar pend.' : 'Pendência') + '</button>'
                : '',
              '    <button type="button" class="np-btn np-btn-danger-outline np-btn-xs" data-action="remove-ck" data-id="' + escapeHtml(p.id) + '" data-party="' + escapeHtml(pt.id) + '" data-item="' + escapeHtml(it.id) + '" title="Remover item" aria-label="Remover item ' + escapeHtml(it.item) + '">×</button>',
              '  </div>',
              '</li>'
            ].join('\n');
          }).join('\n');

          return [
            '<div class="np-party-box">',
            '  <div class="np-party-head">',
            '    <div>',
            '      <div class="np-party-name">' + escapeHtml(pt.nome) + '</div>',
            '      <div class="np-party-role">' + escapeHtml(pt.papel) + ' · ' + ps.done + '/' + ps.total + ' itens' + (ps.pendencias > 0 ? ' · ' + ps.pendencias + ' pendência(s)' : '') + '</div>',
            '    </div>',
            '    <button type="button" class="np-btn np-btn-xs ' + (pt.autorizacaoVerificada ? 'np-btn-outline' : 'np-btn-danger-outline') + '" data-action="toggle-party-auth" data-id="' + escapeHtml(p.id) + '" data-party="' + escapeHtml(pt.id) + '" aria-pressed="' + (pt.autorizacaoVerificada ? 'true' : 'false') + '">',
            pt.autorizacaoVerificada ? 'Vínculo verificado' : 'Vínculo pendente',
            '    </button>',
            '  </div>',
            itemsHtml
              ? '  <ul class="np-ck-list">' + itemsHtml + '</ul>'
              : '  <div style="padding:10px 12px;font-size:12px;color:var(--np-muted);">Nenhum item de checklist cadastrado para esta parte.</div>',
            '</div>'
          ].join('\n');
        }).join('\n');

        var partyOptions = p.partes.map(function (pt) {
          return '<option value="' + escapeHtml(pt.id) + '">' + escapeHtml(pt.nome) + ' (' + escapeHtml(pt.papel) + ')</option>';
        }).join('');

        var retornoOptions = RESPONSAVEIS_RETORNO.map(function (r) {
          return '<option value="' + escapeHtml(r) + '">' + escapeHtml(r) + '</option>';
        }).join('');

        bodyHtml = [
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">',
          '  <div style="font-size:13px;"><strong>' + ck.done + '/' + ck.total + '</strong> itens concluídos · <strong>' + ck.pendencias + '</strong> pendência(s)</div>',
          '  <button type="button" class="np-btn np-btn-outline np-btn-sm" data-action="toggle-add-party" aria-expanded="' + (state.showAddPartyForm ? 'true' : 'false') + '">' + (state.showAddPartyForm ? 'Fechar nova parte' : '+ Nova parte') + '</button>',
          '</div>',

          state.showAddPartyForm
            ? [
                '<form class="np-section" data-form="add-party" data-id="' + escapeHtml(p.id) + '">',
                '  <div class="np-section-title">Adicionar parte ao pedido</div>',
                '  <div class="np-grid-2">',
                '    <div class="np-field"><label class="np-field-label" for="np-party-nome">Nome fictício da parte</label><input id="np-party-nome" name="nome" type="text" class="np-input" required placeholder="Ex.: Maria Clara Exemplo"></div>',
                '    <div class="np-field"><label class="np-field-label" for="np-party-papel">Papel no ato</label><input id="np-party-papel" name="papel" type="text" class="np-input" required placeholder="Ex.: Compradora, Herdeiro, Testemunha"></div>',
                '  </div>',
                '  <label class="np-check-inline" for="np-party-auth"><input id="np-party-auth" type="checkbox" name="autorizacaoVerificada"> Vínculo e identidade já verificados</label>',
                '  <div style="display:flex;justify-content:flex-end;gap:6px;">',
                '    <button type="submit" class="np-btn np-btn-primary np-btn-sm">Adicionar parte</button>',
                '  </div>',
                '</form>'
              ].join('\n')
            : '',

          partyBlocks,

          '<form class="np-section" data-form="add-checklist-item" data-id="' + escapeHtml(p.id) + '">',
          '  <div class="np-section-title">Adicionar item ao checklist</div>',
          '  <div class="np-grid-2">',
          '    <div class="np-field"><label class="np-field-label" for="np-ck-party">Parte vinculada</label><select id="np-ck-party" name="partyId" class="np-select" required>' + partyOptions + '</select></div>',
          '    <div class="np-field"><label class="np-field-label" for="np-ck-retorno">Responsável pelo retorno</label><select id="np-ck-retorno" name="responsavelRetorno" class="np-select">' + retornoOptions + '</select></div>',
          '  </div>',
          '  <div class="np-grid-2">',
          '    <div class="np-field"><label class="np-field-label" for="np-ck-item">Documento ou pendência</label><input id="np-ck-item" name="item" type="text" class="np-input" required placeholder="Ex.: Certidão de ônus reais atualizada"></div>',
          '    <div class="np-field"><label class="np-field-label" for="np-ck-prazo">Prazo</label><input id="np-ck-prazo" name="prazo" type="date" class="np-input" value="' + escapeHtml(offsetDateISO(2)) + '" required></div>',
          '  </div>',
          '  <label class="np-check-inline" for="np-ck-pendencia"><input id="np-ck-pendencia" type="checkbox" name="pendencia" checked> Marcar como pendência impeditiva</label>',
          '  <div style="display:flex;justify-content:flex-end;">',
          '    <button type="submit" class="np-btn np-btn-primary np-btn-sm">Incluir no checklist</button>',
          '  </div>',
          '</form>'
        ].join('\n');
      } else {
        var guiasSection = '';
        if (fila.setor === 'Protesto') {
          var cp = p.consultaProtesto || { referencia: '', resultado: '', responsavel: '', data: '' };
          guiasSection = [
            '<form class="np-section" data-form="update-protesto" data-id="' + escapeHtml(p.id) + '">',
            '  <div class="np-section-title">Protesto — Registro de consulta manual</div>',
            '  <div class="np-alert np-alert--neutral">Sem integração automática com sistema de Protesto. Registre manualmente a referência, o resultado e o operador.</div>',
            '  <div class="np-grid-2">',
            '    <div class="np-field"><label class="np-field-label" for="np-prot-ref">Referência manual</label><input id="np-prot-ref" name="referencia" type="text" class="np-input" value="' + escapeHtml(cp.referencia) + '" placeholder="Ex.: PROT-MAN-2026-031"></div>',
            '    <div class="np-field"><label class="np-field-label" for="np-prot-last">Último registro</label><input id="np-prot-last" type="text" class="np-input" value="' + escapeHtml((cp.responsavel || '-') + ' · ' + (cp.data || '-')) + '" disabled></div>',
            '  </div>',
            '  <div class="np-field"><label class="np-field-label" for="np-prot-res">Resultado observado</label><textarea id="np-prot-res" name="resultado" class="np-textarea">' + escapeHtml(cp.resultado) + '</textarea></div>',
            '  <div style="display:flex;justify-content:flex-end;"><button type="submit" class="np-btn np-btn-primary np-btn-sm">Registrar consulta manual</button></div>',
            '</form>'
          ].join('\n');
        } else {
          var dajeCards = (p.guiasDaje || []).map(function (g) {
            var stOpts = DAJE_STATUSES.map(function (st) {
              return '<option value="' + escapeHtml(st) + '"' + (st === g.status ? ' selected' : '') + '>' + escapeHtml(st) + '</option>';
            }).join('');
            return [
              '<div class="np-daje-card">',
              '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">',
              '    <span class="np-daje-num">DAJE ' + escapeHtml(g.numero) + '</span>',
              '    ' + renderDajeStatusBadge(g.status),
              '  </div>',
              '  <div style="font-size:11.5px;color:var(--np-muted);">Fonte: ' + escapeHtml(g.fonte) + ' · Operador: ' + escapeHtml(g.operador) + ' · ' + escapeHtml(g.atualizadoEm) + '</div>',
              g.ultimaConfirmacao ? '  <div style="font-size:11.5px;color:var(--np-ok-fg);">Última confirmação preservada: ' + escapeHtml(g.ultimaConfirmacao) + '</div>' : '',
              '  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px;">',
              '    <select class="np-select" style="flex:1;min-width:170px;" data-action="daje-status" data-id="' + escapeHtml(p.id) + '" data-daje="' + escapeHtml(g.id) + '" aria-label="Atualizar situação manual da guia ' + escapeHtml(g.numero) + '">' + stOpts + '</select>',
              '    <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="copy-text" data-copy="' + escapeHtml(g.numero) + '">Copiar número</button>',
              '  </div>',
              '</div>'
            ].join('\n');
          }).join('\n');

          guiasSection = [
            '<div class="np-section">',
            '  <div class="np-section-title">Notas — Acompanhamento manual de guias DAJE</div>',
            '  <div class="np-alert np-alert--neutral">Números mantidos como texto para preservar zeros iniciais. Comprovante enviado por mensagem não altera a situação para confirmado; atualizar somente após conferência explícita na fonte.</div>',
            dajeCards || '<div style="font-size:12px;color:var(--np-muted);">Nenhuma guia DAJE vinculada a este pedido.</div>',
            '  <form style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:4px;" data-form="add-daje" data-id="' + escapeHtml(p.id) + '">',
            '    <div class="np-field" style="flex:1 1 180px;"><label class="np-field-label" for="np-daje-add">Novo número DAJE fictício</label><input id="np-daje-add" name="numero" type="text" class="np-input" required placeholder="Ex.: 000483990001"></div>',
            '    <button type="submit" class="np-btn np-btn-outline np-btn-sm">+ Vincular guia</button>',
            '  </form>',
            '</div>'
          ].join('\n');
        }

        var timelineItems = (p.historico || []).map(function (h) {
          return [
            '<li class="np-timeline-item">',
            '  <div class="np-timeline-meta"><strong>' + escapeHtml(h.autor) + '</strong> · ' + escapeHtml(h.data) + '</div>',
            '  <div>' + escapeHtml(h.texto) + '</div>',
            '</li>'
          ].join('\n');
        }).join('\n');

        bodyHtml = [
          guiasSection,
          '<form class="np-section" data-form="add-note" data-id="' + escapeHtml(p.id) + '">',
          '  <div class="np-section-title">Nota interna de acompanhamento</div>',
          '  <div style="font-size:11.5px;color:var(--np-muted);">Registro restrito à equipe no estado em memória — não envia mensagem externa.</div>',
          '  <div class="np-field">',
          '    <label class="np-field-label" for="np-note-text">Conteúdo da nota interna</label>',
          '    <textarea id="np-note-text" name="texto" class="np-textarea" required placeholder="Registrar orientação interna, retorno telefônico ou observação do ato..."></textarea>',
          '  </div>',
          '  <div style="display:flex;justify-content:flex-end;"><button type="submit" class="np-btn np-btn-primary np-btn-sm">Adicionar nota interna</button></div>',
          '</form>',
          '<div class="np-section">',
          '  <div class="np-section-title">Histórico do pedido (' + (p.historico || []).length + ')</div>',
          '  <ul class="np-timeline">' + timelineItems + '</ul>',
          '</div>'
        ].join('\n');
      }

      var tabPanelId = 'np-tabpanel-' + state.activeDetailTab;
      var activeTabId = 'np-tab-' + state.activeDetailTab;

      return [
        '<div class="np-drawer">',
        '  <div class="np-drawer-head">',
        '    <div style="min-width:0;">',
        '      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">',
        '        <span class="np-ref">' + escapeHtml(p.referencia) + '</span>',
        '        <span style="font-size:12px;color:var(--np-muted);font-weight:600;">' + escapeHtml(fila.label) + '</span>',
        '      </div>',
        '      <h3 class="np-drawer-title">' + escapeHtml(p.titulo) + '</h3>',
        '      <div class="np-ref-disclaimer">Referência interna de atendimento — não equivale a protocolo oficial</div>',
        '    </div>',
        '    <button type="button" class="np-btn np-btn-outline np-btn-sm" data-action="close-detail" aria-label="Fechar detalhes">Fechar ✕</button>',
        '  </div>',
        '  <div class="np-drawer-stagebar">',
        '    <label class="np-field-label" for="np-drawer-stage-sel" style="font-size:12px;font-weight:700;color:var(--np-ink);">Etapa (' + (stageIdx + 1) + '/' + STAGES.length + ')</label>',
        '    <div style="display:flex;align-items:center;gap:6px;flex:1;max-width:360px;min-width:0;">',
        '      <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="step-stage" data-id="' + escapeHtml(p.id) + '" data-delta="-1" aria-label="Recuar etapa"' + (stageIdx === 0 ? ' disabled' : '') + '>← Anterior</button>',
        '      <select id="np-drawer-stage-sel" class="np-select" style="flex:1;min-width:0;" data-action="card-stage-select" data-id="' + escapeHtml(p.id) + '">' + stageOptions + '</select>',
        '      <button type="button" class="np-btn np-btn-outline np-btn-xs" data-action="step-stage" data-id="' + escapeHtml(p.id) + '" data-delta="1" aria-label="Avançar etapa"' + (stageIdx === STAGES.length - 1 ? ' disabled' : '') + '>Avançar →</button>',
        '    </div>',
        '  </div>',
        '  <div class="np-tabs" role="tablist" aria-label="Seções do pedido">',
        '    <button type="button" role="tab" id="np-tab-geral" aria-selected="' + (state.activeDetailTab === 'geral' ? 'true' : 'false') + '" aria-controls="np-tabpanel-geral" tabindex="' + (state.activeDetailTab === 'geral' ? '0' : '-1') + '" class="np-tab' + (state.activeDetailTab === 'geral' ? ' is-active' : '') + '" data-action="switch-tab" data-tab="geral">Visão geral</button>',
        '    <button type="button" role="tab" id="np-tab-checklist" aria-selected="' + (state.activeDetailTab === 'checklist' ? 'true' : 'false') + '" aria-controls="np-tabpanel-checklist" tabindex="' + (state.activeDetailTab === 'checklist' ? '0' : '-1') + '" class="np-tab' + (state.activeDetailTab === 'checklist' ? ' is-active' : '') + '" data-action="switch-tab" data-tab="checklist">Checklist (' + ck.done + '/' + ck.total + ')</button>',
        '    <button type="button" role="tab" id="np-tab-guias" aria-selected="' + (state.activeDetailTab === 'guias' ? 'true' : 'false') + '" aria-controls="np-tabpanel-guias" tabindex="' + (state.activeDetailTab === 'guias' ? '0' : '-1') + '" class="np-tab' + (state.activeDetailTab === 'guias' ? ' is-active' : '') + '" data-action="switch-tab" data-tab="guias">' + (fila.setor === 'Protesto' ? 'Consulta e histórico' : 'DAJE e histórico') + '</button>',
        '  </div>',
        '  <div class="np-drawer-body" role="tabpanel" id="' + tabPanelId + '" aria-labelledby="' + activeTabId + '">' + bodyHtml + '</div>',
        state.toast ? '  <div class="np-toast" role="status" aria-live="polite">' + escapeHtml(state.toast) + '</div>' : '',
        '</div>'
      ].join('\n');
    }

    function renderNewPedidoModal() {
      var filaOpts = FILAS.map(function (fl) {
        return '<option value="' + escapeHtml(fl.id) + '">' + escapeHtml(fl.label) + '</option>';
      }).join('');
      var ownerOpts = TEAM.map(function (m) {
        return '<option value="' + escapeHtml(m.id) + '">' + escapeHtml(m.nome) + '</option>';
      }).join('');
      var stageOpts = STAGES.map(function (st) {
        return '<option value="' + escapeHtml(st.id) + '">' + st.order + '. ' + escapeHtml(st.label) + '</option>';
      }).join('');

      return [
        '<form class="np-modal" data-form="create-pedido">',
        '  <div class="np-drawer-head">',
        '    <div style="min-width:0;">',
        '      <h3 class="np-drawer-title" style="margin:0;">Novo pedido notarial</h3>',
        '      <div class="np-ref-disclaimer">Use apenas dados fictícios · Salvo somente em memória</div>',
        '    </div>',
        '    <button type="button" class="np-btn np-btn-outline np-btn-sm" data-action="close-new-modal" aria-label="Fechar novo pedido">Fechar ✕</button>',
        '  </div>',
        '  <div class="np-drawer-body">',
        '    <div class="np-field"><label class="np-field-label" for="np-new-titulo">Objeto / Título do pedido</label><input id="np-new-titulo" name="titulo" type="text" class="np-input" required placeholder="Ex.: Procuração pública para fins previdenciários"></div>',
        '    <div class="np-grid-2">',
        '      <div class="np-field"><label class="np-field-label" for="np-new-fila">Setor e fila</label><select id="np-new-fila" name="filaId" class="np-select">' + filaOpts + '</select></div>',
        '      <div class="np-field"><label class="np-field-label" for="np-new-etapa">Etapa inicial</label><select id="np-new-etapa" name="etapa" class="np-select">' + stageOpts + '</select></div>',
        '    </div>',
        '    <div class="np-grid-2">',
        '      <div class="np-field"><label class="np-field-label" for="np-new-owner">Responsável técnico</label><select id="np-new-owner" name="responsavelId" class="np-select">' + ownerOpts + '</select></div>',
        '      <div class="np-field"><label class="np-field-label" for="np-new-espera">Aguardando</label><select id="np-new-espera" name="esperaDe" class="np-select"><option value="equipe">Aguardando equipe</option><option value="cliente">Aguardando cliente</option></select></div>',
        '    </div>',
        '    <div class="np-grid-2">',
        '      <div class="np-field"><label class="np-field-label" for="np-new-acao">Próxima ação</label><input id="np-new-acao" name="proximaAcao" type="text" class="np-input" required placeholder="Ex.: Conferir documentos iniciais recebidos"></div>',
        '      <div class="np-field"><label class="np-field-label" for="np-new-prazo">Prazo</label><input id="np-new-prazo" name="prazo" type="date" class="np-input" value="' + escapeHtml(offsetDateISO(2)) + '" required></div>',
        '    </div>',
        '    <div class="np-grid-2">',
        '      <div class="np-field"><label class="np-field-label" for="np-new-parte-nome">Parte principal (fictícia)</label><input id="np-new-parte-nome" name="parteNome" type="text" class="np-input" required placeholder="Ex.: João da Silva Fictício"></div>',
        '      <div class="np-field"><label class="np-field-label" for="np-new-parte-papel">Papel da parte</label><input id="np-new-parte-papel" name="partePapel" type="text" class="np-input" required placeholder="Ex.: Outorgante, Comprador"></div>',
        '    </div>',
        '    <div class="np-field"><label class="np-field-label" for="np-new-item">Primeiro item de checklist (opcional)</label><input id="np-new-item" name="primeiroItem" type="text" class="np-input" placeholder="Ex.: RG, CPF e comprovante de residência"></div>',
        '    <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:4px;flex-wrap:wrap;">',
        '      <button type="button" class="np-btn np-btn-outline np-btn-sm" data-action="close-new-modal">Cancelar</button>',
        '      <button type="submit" class="np-btn np-btn-primary np-btn-sm">Criar pedido no quadro</button>',
        '    </div>',
        '  </div>',
        state.toast ? '  <div class="np-toast" role="status" aria-live="polite">' + escapeHtml(state.toast) + '</div>' : '',
        '</form>'
      ].join('\n');
    }

    function countExtraActiveFilters() {
      var n = 0;
      if (state.filters.filaId !== 'all') n++;
      if (state.filters.responsavelId !== 'all') n++;
      if (state.filters.esperaDe !== 'all') n++;
      if (state.filters.situacao !== 'all') n++;
      return n;
    }

    function render() {
      if (destroyed) return;

      var activeEl = typeof document !== 'undefined' ? document.activeElement : null;
      var focusDesc = captureFocusDescriptor(activeEl);

      var filtered = getFilteredPedidos();

      // KPIs over filtered pedidos
      var countEquipe = 0;
      var countCliente = 0;
      var horasEquipe = 0;
      var horasCliente = 0;
      var countAtrasados = 0;
      var countHoje = 0;
      var totalPendencias = 0;

      for (var i = 0; i < filtered.length; i++) {
        var fp = filtered[i];
        if (fp.esperaDe === 'equipe') {
          countEquipe++;
          horasEquipe += Number(fp.tempoEquipeHoras) || 0;
        } else {
          countCliente++;
          horasCliente += Number(fp.tempoClienteHoras) || 0;
        }
        var dts = compareDateToToday(fp.prazo);
        if (dts === 'overdue') countAtrasados++;
        if (dts === 'today') countHoje++;
        totalPendencias += getChecklistStats(fp).pendencias;
      }

      // Counts per stage (ignoring etapaFoco so user sees counts across pipeline)
      var stageCounts = {};
      for (var sc = 0; sc < STAGES.length; sc++) stageCounts[STAGES[sc].id] = 0;
      var savedFoco = state.filters.etapaFoco;
      state.filters.etapaFoco = 'all';
      var withoutStageFoco = getFilteredPedidos();
      state.filters.etapaFoco = savedFoco;
      for (var ws = 0; ws < withoutStageFoco.length; ws++) {
        if (stageCounts[withoutStageFoco[ws].etapa] !== undefined) {
          stageCounts[withoutStageFoco[ws].etapa]++;
        }
      }

      var pipelinePills = [
        '<button type="button" class="np-stage-pill' + (state.filters.etapaFoco === 'all' ? ' is-active' : '') + '" data-action="focus-stage" data-stage="all" aria-pressed="' + (state.filters.etapaFoco === 'all' ? 'true' : 'false') + '">Todas as etapas <span class="np-stage-pill-count">' + withoutStageFoco.length + '</span></button>'
      ];
      for (var ps = 0; ps < STAGES.length; ps++) {
        var st = STAGES[ps];
        pipelinePills.push(
          '<button type="button" class="np-stage-pill' + (state.filters.etapaFoco === st.id ? ' is-active' : '') + '" data-action="focus-stage" data-stage="' + escapeHtml(st.id) + '" aria-pressed="' + (state.filters.etapaFoco === st.id ? 'true' : 'false') + '">' +
          st.order + '. ' + escapeHtml(st.shortLabel) +
          ' <span class="np-stage-pill-count">' + stageCounts[st.id] + '</span></button>'
        );
      }

      // Columns
      var columnsHtml = [];
      for (var c = 0; c < STAGES.length; c++) {
        var colStage = STAGES[c];
        if (state.filters.etapaFoco !== 'all' && state.filters.etapaFoco !== colStage.id) continue;

        var colPedidos = [];
        for (var cp = 0; cp < filtered.length; cp++) {
          if (filtered[cp].etapa === colStage.id) colPedidos.push(filtered[cp]);
        }

        if (state.filters.ocultarVazias && colPedidos.length === 0) continue;

        var cardsHtml = colPedidos.length > 0
          ? colPedidos.map(renderCard).join('\n')
          : '<div class="np-col-empty">Nenhum pedido nesta etapa.<br>Arraste um cartão para cá ou altere a etapa.</div>';

        columnsHtml.push([
          '<section class="np-col" data-stage-col="' + escapeHtml(colStage.id) + '" aria-label="Etapa ' + escapeHtml(colStage.label) + '">',
          '  <header class="np-col-head">',
          '    <div class="np-col-title-wrap">',
          '      <span class="np-col-num">' + colStage.order + '</span>',
          '      <h3 class="np-col-title">' + escapeHtml(colStage.label) + '</h3>',
          '    </div>',
          '    <span class="np-col-count">' + colPedidos.length + '</span>',
          '  </header>',
          '  <div class="np-col-body">' + cardsHtml + '</div>',
          '</section>'
        ].join('\n'));
      }

      if (columnsHtml.length === 0) {
        columnsHtml.push('<div class="np-col-empty" style="width:100%;padding:32px;">Nenhum pedido encontrado com os filtros aplicados. Use "Limpar filtros" para visualizar o quadro completo.</div>');
      }

      var filaFilterOpts = ['<option value="all">Todos os setores e filas</option>'].concat(
        FILAS.map(function (fl) {
          return '<option value="' + escapeHtml(fl.id) + '"' + (state.filters.filaId === fl.id ? ' selected' : '') + '>' + escapeHtml(fl.label) + '</option>';
        })
      ).join('');

      var ownerFilterOpts = ['<option value="all">Todos os responsáveis</option>'].concat(
        TEAM.map(function (m) {
          return '<option value="' + escapeHtml(m.id) + '"' + (state.filters.responsavelId === m.id ? ' selected' : '') + '>' + escapeHtml(m.nome) + '</option>';
        })
      ).join('');

      var extraActive = countExtraActiveFilters();
      var selectedPedido = state.selectedPedidoId ? findPedido(state.selectedPedidoId) : null;
      var hasOverlay = Boolean(selectedPedido || state.showNewModal);

      contentEl.innerHTML = [
        '<header class="np-header">',
        '  <div class="np-brand">',
        '    <div class="np-crest" aria-hidden="true">N</div>',
        '    <div class="np-title-wrap">',
        '      <h2 class="np-title">Pedidos</h2>',
        '      <div class="np-subtitle">' + filtered.length + ' de ' + state.pedidos.length + ' pedidos · ' + countAtrasados + ' atrasado(s) · ' + totalPendencias + ' pendência(s) · Dados fictícios em memória</div>',
        '    </div>',
        '  </div>',
        '  <div class="np-header-actions">',
        '    <button type="button" class="np-btn np-btn-invert" data-action="open-new-modal">+ Novo pedido</button>',
        '    <button type="button" class="np-btn np-btn-soft np-btn-sm' + (state.showKpis ? ' is-active' : '') + '" data-action="toggle-kpis" aria-expanded="' + (state.showKpis ? 'true' : 'false') + '">Indicadores</button>',
        '    <button type="button" class="np-btn np-btn-outline np-btn-sm' + (state.showMoreMenu ? ' is-active' : '') + '" data-action="toggle-more-menu" aria-expanded="' + (state.showMoreMenu ? 'true' : 'false') + '" aria-controls="np-more-bar">Opções</button>',
        '  </div>',
        '</header>',

        state.showMoreMenu
          ? [
              '<div id="np-more-bar" class="np-more-bar" role="region" aria-label="Opções secundárias do quadro">',
              '  <span>Referências internas (REF-2026-XXXX) não substituem protocolo oficial · Estado isolado em memória.</span>',
              '  <div class="np-more-actions">',
              '    <label class="np-check-inline" for="np-f-empty-more"><input id="np-f-empty-more" type="checkbox" data-filter="ocultarVazias"' + (state.filters.ocultarVazias ? ' checked' : '') + '> Ocultar colunas vazias</label>',
              '    <button type="button" class="np-btn np-btn-outline np-btn-sm" data-action="reset-demo">Restaurar demonstração</button>',
              '  </div>',
              '</div>'
            ].join('\n')
          : '',

        state.showKpis
          ? [
              '<section class="np-kpi-bar" aria-label="Resumo operacional do quadro">',
              '  <div class="np-kpi">',
              '    <div class="np-kpi-label">Pedidos no quadro</div>',
              '    <div class="np-kpi-val">' + filtered.length + ' <span style="font-size:13px;font-weight:500;color:var(--np-muted);">/ ' + state.pedidos.length + '</span></div>',
              '    <div class="np-kpi-sub">Notas e Protesto</div>',
              '  </div>',
              '  <div class="np-kpi">',
              '    <div class="np-kpi-label">Aguardando equipe</div>',
              '    <div class="np-kpi-val">' + countEquipe + '</div>',
              '    <div class="np-kpi-sub">Acumulado: ' + escapeHtml(formatHours(horasEquipe)) + '</div>',
              '  </div>',
              '  <div class="np-kpi">',
              '    <div class="np-kpi-label">Aguardando cliente</div>',
              '    <div class="np-kpi-val">' + countCliente + '</div>',
              '    <div class="np-kpi-sub">Acumulado: ' + escapeHtml(formatHours(horasCliente)) + '</div>',
              '  </div>',
              '  <div class="np-kpi">',
              '    <div class="np-kpi-label">Prazos críticos</div>',
              '    <div class="np-kpi-val">' + countAtrasados + ' <span style="font-size:13px;font-weight:500;color:var(--np-muted);">atras.</span></div>',
              '    <div class="np-kpi-sub">' + countHoje + ' vence(m) hoje</div>',
              '  </div>',
              '  <div class="np-kpi">',
              '    <div class="np-kpi-label">Pendências por parte</div>',
              '    <div class="np-kpi-val">' + totalPendencias + '</div>',
              '    <div class="np-kpi-sub">Itens impeditivos abertos</div>',
              '  </div>',
              '</section>'
            ].join('\n')
          : '',

        '<section class="np-toolbar" aria-label="Busca e filtros do quadro">',
        '  <div class="np-toolbar-row">',
        '    <div class="np-search-wrap">',
        '      <span class="np-search-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span>',
        '      <input id="np-f-busca" type="search" class="np-search-input" data-filter="busca" value="' + escapeHtml(state.filters.busca) + '" placeholder="Buscar pedido, parte, referência ou ação" aria-label="Buscar pedido, parte, referência ou ação">',
        '    </div>',
        '    <button type="button" class="np-btn np-btn-soft np-btn-sm' + (state.filtersOpen || extraActive > 0 ? ' is-active' : '') + '" data-action="toggle-filters" aria-expanded="' + (state.filtersOpen ? 'true' : 'false') + '" aria-controls="np-filters-extra">',
        '      Filtros' + (extraActive > 0 ? ' (' + extraActive + ')' : ''),
        '    </button>',
        hasActiveFilters()
          ? '    <button type="button" class="np-btn np-btn-outline np-btn-sm" data-action="clear-filters">Limpar filtros</button>'
          : '',
        '  </div>',
        state.filtersOpen
          ? [
              '  <div id="np-filters-extra" class="np-filters-drawer">',
              '    <div class="np-field">',
              '      <label class="np-field-label" for="np-f-fila">Setor / Fila</label>',
              '      <select id="np-f-fila" class="np-select" data-filter="filaId">' + filaFilterOpts + '</select>',
              '    </div>',
              '    <div class="np-field">',
              '      <label class="np-field-label" for="np-f-owner">Responsável</label>',
              '      <select id="np-f-owner" class="np-select" data-filter="responsavelId">' + ownerFilterOpts + '</select>',
              '    </div>',
              '    <div class="np-field">',
              '      <label class="np-field-label" for="np-f-wait">Aguardando</label>',
              '      <select id="np-f-wait" class="np-select" data-filter="esperaDe">',
              '        <option value="all"' + (state.filters.esperaDe === 'all' ? ' selected' : '') + '>Equipe e cliente</option>',
              '        <option value="equipe"' + (state.filters.esperaDe === 'equipe' ? ' selected' : '') + '>Aguardando equipe</option>',
              '        <option value="cliente"' + (state.filters.esperaDe === 'cliente' ? ' selected' : '') + '>Aguardando cliente</option>',
              '      </select>',
              '    </div>',
              '    <div class="np-field">',
              '      <label class="np-field-label" for="np-f-sit">Prazo / Checklist</label>',
              '      <select id="np-f-sit" class="np-select" data-filter="situacao">',
              '        <option value="all"' + (state.filters.situacao === 'all' ? ' selected' : '') + '>Todas as situações</option>',
              '        <option value="atrasados"' + (state.filters.situacao === 'atrasados' ? ' selected' : '') + '>Prazos atrasados</option>',
              '        <option value="hoje"' + (state.filters.situacao === 'hoje' ? ' selected' : '') + '>Vencem hoje</option>',
              '        <option value="pendencias"' + (state.filters.situacao === 'pendencias' ? ' selected' : '') + '>Com pendências por parte</option>',
              '        <option value="completos"' + (state.filters.situacao === 'completos' ? ' selected' : '') + '>Checklist 100% concluído</option>',
              '      </select>',
              '    </div>',
              '    <div class="np-filters-footer">',
              '      <label class="np-check-inline" for="np-f-empty"><input id="np-f-empty" type="checkbox" data-filter="ocultarVazias"' + (state.filters.ocultarVazias ? ' checked' : '') + '> Ocultar colunas vazias</label>',
              '      <span style="font-size:12px;color:var(--np-muted);">Arraste os cartões entre colunas ou use os controles de etapa.</span>',
              '    </div>',
              '  </div>'
            ].join('\n')
          : '',
        '</section>',

        '<nav class="np-pipeline" aria-label="Filtro rápido por etapa" tabindex="0">' + pipelinePills.join('') + '</nav>',

        '<div class="np-board-wrap" role="region" aria-label="Quadro Kanban de pedidos" tabindex="0">',
        '  <div class="np-board' + (state.filters.etapaFoco !== 'all' ? ' is-single-stage' : '') + '">' + columnsHtml.join('\n') + '</div>',
        '</div>',

        !hasOverlay && state.toast ? '<div class="np-toast" role="status" aria-live="polite">' + escapeHtml(state.toast) + '</div>' : ''
      ].join('\n');

      // Sincroniza o <dialog> nativo (drawer de detalhes ou modal de novo pedido)
      if (selectedPedido) {
        dialogEl.className = 'np-dialog np-dialog--drawer';
        dialogEl.setAttribute('aria-label', 'Detalhes do pedido ' + selectedPedido.referencia);
        dialogEl.innerHTML = renderDetailDrawer(selectedPedido);
        if (!dialogEl.open) {
          if (typeof dialogEl.showModal === 'function') {
            try { dialogEl.showModal(); } catch (err) { dialogEl.setAttribute('open', ''); }
          } else {
            dialogEl.setAttribute('open', '');
          }
        }
      } else if (state.showNewModal) {
        dialogEl.className = 'np-dialog np-dialog--modal';
        dialogEl.setAttribute('aria-label', 'Novo pedido notarial de demonstração');
        dialogEl.innerHTML = renderNewPedidoModal();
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
        dialogEl.className = 'np-dialog';
      }

      // Gestão de foco após renderização
      if (pendingDialogFocus && hasOverlay) {
        pendingDialogFocus = false;
        var initialTarget = dialogEl.querySelector('#np-new-titulo, [data-action="close-detail"], [data-action="close-new-modal"]');
        focusSafe(initialTarget, null);
      } else if (pendingRestoreTrigger && !hasOverlay) {
        pendingRestoreTrigger = false;
        var triggerEl = findElementByDescriptor(contentEl, triggerFocusDesc);
        triggerFocusDesc = null;
        focusSafe(triggerEl, null);
      } else if (focusDesc) {
        var container = focusDesc.inDialog && hasOverlay ? dialogEl : contentEl;
        var restored = findElementByDescriptor(container, focusDesc);
        focusSafe(restored, focusDesc);
      }
    }

    /* ========================================================================
       7. Delegação de eventos (cliques, formulários, filtros, drag & drop, Esc)
       ======================================================================== */

    function onClick(e) {
      var target = e.target;
      if (!target || !target.closest) return;

      // Clique no backdrop do <dialog> nativo fecha somente a camada interna
      if (target === dialogEl && (state.selectedPedidoId || state.showNewModal)) {
        var innerBox = dialogEl.querySelector('.np-drawer, .np-modal');
        if (innerBox && typeof innerBox.getBoundingClientRect === 'function') {
          var rect = innerBox.getBoundingClientRect();
          if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
            closeOverlay();
            return;
          }
        } else {
          closeOverlay();
          return;
        }
      }

      var btn = target.closest('[data-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-action');

      if (action === 'open-detail') {
        openDetail(btn.getAttribute('data-id'), btn);
      } else if (action === 'close-detail') {
        closeOverlay();
      } else if (action === 'open-new-modal') {
        openNewModal(btn);
      } else if (action === 'close-new-modal') {
        closeOverlay();
      } else if (action === 'toggle-filters') {
        state.filtersOpen = !state.filtersOpen;
        render();
      } else if (action === 'toggle-kpis') {
        state.showKpis = !state.showKpis;
        render();
      } else if (action === 'toggle-more-menu') {
        state.showMoreMenu = !state.showMoreMenu;
        render();
      } else if (action === 'reset-demo') {
        resetDemo();
      } else if (action === 'clear-filters') {
        state.filters = {
          busca: '',
          filaId: 'all',
          responsavelId: 'all',
          esperaDe: 'all',
          situacao: 'all',
          etapaFoco: 'all',
          ocultarVazias: false
        };
        render();
      } else if (action === 'focus-stage') {
        var st = btn.getAttribute('data-stage');
        state.filters.etapaFoco = state.filters.etapaFoco === st && st !== 'all' ? 'all' : st;
        render();
      } else if (action === 'step-stage') {
        stepPedidoStage(btn.getAttribute('data-id'), parseInt(btn.getAttribute('data-delta'), 10));
      } else if (action === 'switch-tab') {
        state.activeDetailTab = btn.getAttribute('data-tab');
        render();
      } else if (action === 'set-wait') {
        toggleWaitOwner(btn.getAttribute('data-id'), btn.getAttribute('data-wait'));
      } else if (action === 'bump-hours') {
        addWaitHours(btn.getAttribute('data-id'), btn.getAttribute('data-bucket'), parseInt(btn.getAttribute('data-delta'), 10));
      } else if (action === 'toggle-pend') {
        toggleChecklistPendencia(btn.getAttribute('data-id'), btn.getAttribute('data-party'), btn.getAttribute('data-item'));
      } else if (action === 'remove-ck') {
        removeChecklistItem(btn.getAttribute('data-id'), btn.getAttribute('data-party'), btn.getAttribute('data-item'));
      } else if (action === 'toggle-party-auth') {
        togglePartyVerification(btn.getAttribute('data-id'), btn.getAttribute('data-party'));
      } else if (action === 'toggle-add-party') {
        state.showAddPartyForm = !state.showAddPartyForm;
        render();
      } else if (action === 'copy-text') {
        var val = btn.getAttribute('data-copy') || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(function () {
            showToast('Número copiado: ' + val);
          }, function () {
            showToast('Número da guia: ' + val);
          });
        } else {
          showToast('Número da guia: ' + val);
        }
      }
    }

    function onInput(e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;
      var filterKey = el.getAttribute('data-filter');
      if (filterKey === 'busca') {
        state.filters.busca = el.value;
        render();
      }
    }

    function onChange(e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;

      var filterKey = el.getAttribute('data-filter');
      if (filterKey) {
        if (filterKey === 'ocultarVazias') {
          state.filters.ocultarVazias = Boolean(el.checked);
        } else {
          state.filters[filterKey] = el.value;
        }
        render();
        return;
      }

      var action = el.getAttribute('data-action');
      if (action === 'card-stage-select') {
        movePedidoStage(el.getAttribute('data-id'), el.value);
      } else if (action === 'detail-owner') {
        changeOwner(el.getAttribute('data-id'), el.value);
      } else if (action === 'toggle-ck') {
        toggleChecklistItem(el.getAttribute('data-id'), el.getAttribute('data-party'), el.getAttribute('data-item'));
      } else if (action === 'daje-status') {
        var p = findPedido(el.getAttribute('data-id'));
        if (!p) return;
        var dajeId = el.getAttribute('data-daje');
        var owner = TEAM_MAP[p.responsavelId];
        for (var i = 0; i < (p.guiasDaje || []).length; i++) {
          if (p.guiasDaje[i].id === dajeId) {
            var g = p.guiasDaje[i];
            g.status = el.value;
            g.operador = owner ? owner.nome : 'Operador (demo)';
            g.fonte = 'Conferência manual (simulação)';
            g.atualizadoEm = nowLabel();
            if (el.value === 'Confirmado na fonte') {
              g.ultimaConfirmacao = g.atualizadoEm;
            }
            addHistory(p, 'guia', 'Guia DAJE ' + g.numero + ' atualizada manualmente para "' + g.status + '".');
            showToast('Guia DAJE ' + g.numero + ': ' + g.status + '.');
            break;
          }
        }
      }
    }

    function onSubmit(e) {
      var form = e.target;
      if (!form || !form.getAttribute) return;
      var formType = form.getAttribute('data-form');
      if (!formType) return;
      e.preventDefault();

      var fd = new FormData(form);
      var pid = form.getAttribute('data-id');

      if (formType === 'update-next-action') {
        var p = findPedido(pid);
        if (!p) return;
        p.proximaAcao = String(fd.get('proximaAcao') || '').trim() || p.proximaAcao;
        p.prazo = String(fd.get('prazo') || '').trim() || p.prazo;
        p.resumo = String(fd.get('resumo') || '').trim();
        var fila = FILA_MAP[p.filaId];
        if (fila && fila.setor === 'Protesto') {
          p.contatoFicticio = String(fd.get('vizWiseRef') || '').trim() || p.contatoFicticio;
        } else {
          p.vizWiseRef = String(fd.get('vizWiseRef') || '').trim();
        }
        addHistory(p, 'acao', 'Próxima ação atualizada: "' + p.proximaAcao + '" (prazo ' + formatDateBR(p.prazo) + ').');
        showToast('Próxima ação e dados do pedido atualizados.');
      } else if (formType === 'add-checklist-item') {
        var p2 = findPedido(pid);
        if (!p2) return;
        var partyId = String(fd.get('partyId') || '');
        var itemText = String(fd.get('item') || '').trim();
        if (!itemText) return;
        for (var i = 0; i < p2.partes.length; i++) {
          if (p2.partes[i].id === partyId) {
            p2.partes[i].checklist.push({
              id: uid('ck'),
              item: itemText,
              concluido: false,
              pendencia: fd.get('pendencia') !== null,
              responsavelRetorno: String(fd.get('responsavelRetorno') || 'Parte (cliente)'),
              prazo: String(fd.get('prazo') || offsetDateISO(2))
            });
            addHistory(p2, 'checklist', 'Novo item incluído para ' + p2.partes[i].nome + ': "' + itemText + '".');
            showToast('Item adicionado ao checklist de ' + p2.partes[i].nome + '.');
            break;
          }
        }
      } else if (formType === 'add-party') {
        var p3 = findPedido(pid);
        if (!p3) return;
        var nome = String(fd.get('nome') || '').trim();
        var papel = String(fd.get('papel') || '').trim();
        if (!nome || !papel) return;
        p3.partes.push({
          id: uid('pt'),
          nome: nome,
          papel: papel,
          autorizacaoVerificada: fd.get('autorizacaoVerificada') !== null,
          checklist: []
        });
        state.showAddPartyForm = false;
        addHistory(p3, 'sistema', 'Nova parte vinculada: ' + nome + ' (' + papel + ').');
        showToast('Parte adicionada ao pedido.');
      } else if (formType === 'add-daje') {
        var p4 = findPedido(pid);
        if (!p4) return;
        var num = String(fd.get('numero') || '').trim();
        if (!num) return;
        var owner4 = TEAM_MAP[p4.responsavelId];
        p4.guiasDaje = p4.guiasDaje || [];
        p4.guiasDaje.push({
          id: uid('daje'),
          numero: num,
          status: 'A conferir',
          fonte: 'Conferência manual pendente',
          operador: owner4 ? owner4.nome : 'Equipe (demo)',
          atualizadoEm: nowLabel(),
          ultimaConfirmacao: ''
        });
        addHistory(p4, 'guia', 'Guia DAJE ' + num + ' vinculada com status "A conferir".');
        showToast('Guia DAJE ' + num + ' vinculada.');
      } else if (formType === 'update-protesto') {
        var p5 = findPedido(pid);
        if (!p5) return;
        var owner5 = TEAM_MAP[p5.responsavelId];
        p5.consultaProtesto = {
          referencia: String(fd.get('referencia') || '').trim(),
          resultado: String(fd.get('resultado') || '').trim(),
          responsavel: owner5 ? owner5.nome : 'Equipe (demo)',
          data: nowLabel()
        };
        addHistory(p5, 'protesto', 'Consulta manual de Protesto registrada (' + (p5.consultaProtesto.referencia || 'sem ref.') + ').');
        showToast('Consulta manual de Protesto registrada.');
      } else if (formType === 'add-note') {
        var p6 = findPedido(pid);
        if (!p6) return;
        var noteText = String(fd.get('texto') || '').trim();
        if (!noteText) return;
        addHistory(p6, 'nota', 'Nota interna: ' + noteText);
        showToast('Nota interna registrada no histórico.');
      } else if (formType === 'create-pedido') {
        var titulo = String(fd.get('titulo') || '').trim();
        var proxima = String(fd.get('proximaAcao') || '').trim();
        var parteNome = String(fd.get('parteNome') || '').trim();
        var partePapel = String(fd.get('partePapel') || '').trim();
        if (!titulo || !proxima || !parteNome || !partePapel) return;

        var filaId = String(fd.get('filaId') || 'notas-escrituras');
        var etapa = String(fd.get('etapa') || 'solicitacao');
        var respId = String(fd.get('responsavelId') || 'beatriz');
        var esperaDe = String(fd.get('esperaDe') || 'equipe');
        var prazo = String(fd.get('prazo') || offsetDateISO(2));
        var primeiroItem = String(fd.get('primeiroItem') || '').trim();

        var seqStr = String(state.nextSeq++);
        while (seqStr.length < 4) seqStr = '0' + seqStr;
        var newRef = 'REF-2026-' + seqStr;
        var ownerNew = TEAM_MAP[respId];

        var newPedido = {
          id: uid('ped'),
          referencia: newRef,
          titulo: titulo,
          filaId: filaId,
          etapa: STAGE_MAP[etapa] ? etapa : 'solicitacao',
          responsavelId: TEAM_MAP[respId] ? respId : TEAM[0].id,
          esperaDe: esperaDe === 'cliente' ? 'cliente' : 'equipe',
          tempoEquipeHoras: esperaDe === 'equipe' ? 1 : 0,
          tempoClienteHoras: esperaDe === 'cliente' ? 1 : 0,
          proximaAcao: proxima,
          prazo: prazo,
          telefoneCompartilhado: false,
          contatoFicticio: parteNome + ' (fictício)',
          vizWiseRef: '',
          resumo: 'Pedido criado no ambiente de demonstração em memória.',
          guiasDaje: [],
          consultaProtesto: filaId === 'protesto'
            ? { referencia: '', resultado: 'Aguardando consulta manual.', responsavel: ownerNew ? ownerNew.nome : '', data: nowLabel() }
            : null,
          partes: [
            {
              id: uid('pt'),
              nome: parteNome,
              papel: partePapel,
              autorizacaoVerificada: false,
              checklist: primeiroItem
                ? [{ id: uid('ck'), item: primeiroItem, concluido: false, pendencia: true, responsavelRetorno: 'Parte (cliente)', prazo: prazo }]
                : []
            }
          ],
          historico: [
            { id: uid('h'), data: nowLabel(), autor: ownerNew ? ownerNew.nome : 'Equipe (demo)', tipo: 'sistema', texto: 'Pedido fictício criado no quadro (' + newRef + ').' }
          ]
        };

        state.pedidos.unshift(newPedido);
        state.showNewModal = false;
        state.selectedPedidoId = newPedido.id;
        state.activeDetailTab = 'geral';
        pendingDialogFocus = true;
        showToast('Pedido ' + newRef + ' criado em memória.');
      }
    }

    function onDragStart(e) {
      var card = e.target && e.target.closest ? e.target.closest('.np-card[data-pedido-id]') : null;
      if (!card) return;
      var pid = card.getAttribute('data-pedido-id');
      state.draggingId = pid;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', pid); } catch (err) {}
      }
      card.classList.add('is-dragging');
    }

    function onDragOver(e) {
      var col = e.target && e.target.closest ? e.target.closest('.np-col[data-stage-col]') : null;
      if (!col || !state.draggingId) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      var cols = contentEl.querySelectorAll('.np-col.is-dragover');
      for (var i = 0; i < cols.length; i++) {
        if (cols[i] !== col) cols[i].classList.remove('is-dragover');
      }
      col.classList.add('is-dragover');
    }

    function onDragLeave(e) {
      var col = e.target && e.target.closest ? e.target.closest('.np-col[data-stage-col]') : null;
      if (!col) return;
      if (!e.relatedTarget || !col.contains(e.relatedTarget)) {
        col.classList.remove('is-dragover');
      }
    }

    function onDrop(e) {
      var col = e.target && e.target.closest ? e.target.closest('.np-col[data-stage-col]') : null;
      if (!col) return;
      e.preventDefault();
      col.classList.remove('is-dragover');
      var targetStage = col.getAttribute('data-stage-col');
      var pid = state.draggingId;
      if (!pid && e.dataTransfer) {
        try { pid = e.dataTransfer.getData('text/plain'); } catch (err) {}
      }
      state.draggingId = null;
      if (pid && targetStage) {
        movePedidoStage(pid, targetStage);
      } else {
        render();
      }
    }

    function onDragEnd() {
      state.draggingId = null;
      var dragging = contentEl.querySelectorAll('.is-dragging, .is-dragover');
      for (var i = 0; i < dragging.length; i++) {
        dragging[i].classList.remove('is-dragging');
        dragging[i].classList.remove('is-dragover');
      }
    }

    function onDialogCancel(e) {
      if (state.selectedPedidoId || state.showNewModal) {
        e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        closeOverlay();
      }
    }

    function onOuterDialogCancel(e) {
      if (state.selectedPedidoId || state.showNewModal) {
        e.preventDefault();
        closeOverlay();
      }
    }

    function onAppKeyDown(e) {
      // Navegação por setas no padrão ARIA Tabs dentro do drawer
      var target = e.target;
      if (target && target.getAttribute && target.getAttribute('role') === 'tab' && dialogEl.contains(target)) {
        var tabOrder = ['geral', 'checklist', 'guias'];
        var current = target.getAttribute('data-tab');
        var idx = tabOrder.indexOf(current);
        if (idx !== -1) {
          var nextIdx = -1;
          if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabOrder.length;
          else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabOrder.length) % tabOrder.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = tabOrder.length - 1;
          if (nextIdx !== -1) {
            e.preventDefault();
            state.activeDetailTab = tabOrder[nextIdx];
            render();
            var nextBtn = dialogEl.querySelector('[role="tab"][data-tab="' + tabOrder[nextIdx] + '"]');
            focusSafe(nextBtn, null);
            return;
          }
        }
      }

      // Fallback de Escape quando <dialog>.showModal não estiver ativo (ex.: ambientes sem suporte)
      if (e.key === 'Escape' && (state.selectedPedidoId || state.showNewModal)) {
        e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        closeOverlay();
      }
    }

    appEl.addEventListener('click', onClick);
    appEl.addEventListener('input', onInput);
    appEl.addEventListener('change', onChange);
    appEl.addEventListener('submit', onSubmit);
    appEl.addEventListener('dragstart', onDragStart);
    appEl.addEventListener('dragover', onDragOver);
    appEl.addEventListener('dragleave', onDragLeave);
    appEl.addEventListener('drop', onDrop);
    appEl.addEventListener('dragend', onDragEnd);
    appEl.addEventListener('keydown', onAppKeyDown);
    dialogEl.addEventListener('cancel', onDialogCancel);
    if (outerDialog && typeof outerDialog.addEventListener === 'function') {
      outerDialog.addEventListener('cancel', onOuterDialogCancel);
    }

    function unmount() {
      if (destroyed) return;
      destroyed = true;
      if (toastTimer) clearTimeout(toastTimer);
      if (dialogEl.open && typeof dialogEl.close === 'function') {
        try { dialogEl.close(); } catch (err) {}
      }
      appEl.removeEventListener('click', onClick);
      appEl.removeEventListener('input', onInput);
      appEl.removeEventListener('change', onChange);
      appEl.removeEventListener('submit', onSubmit);
      appEl.removeEventListener('dragstart', onDragStart);
      appEl.removeEventListener('dragover', onDragOver);
      appEl.removeEventListener('dragleave', onDragLeave);
      appEl.removeEventListener('drop', onDrop);
      appEl.removeEventListener('dragend', onDragEnd);
      appEl.removeEventListener('keydown', onAppKeyDown);
      dialogEl.removeEventListener('cancel', onDialogCancel);
      if (outerDialog && typeof outerDialog.removeEventListener === 'function') {
        outerDialog.removeEventListener('cancel', onOuterDialogCancel);
      }
      rootEl.innerHTML = '';
      if (rootEl[MOUNT_KEY] === controller) {
        try { delete rootEl[MOUNT_KEY]; } catch (err) { rootEl[MOUNT_KEY] = null; }
      }
    }

    var controller = {
      id: MODULE_ID,
      version: MODULE_VERSION,
      unmount: unmount,
      reset: resetDemo,
      getState: function () {
        return deepClone({
          pedidos: state.pedidos,
          filters: state.filters,
          selectedPedidoId: state.selectedPedidoId
        });
      }
    };

    rootEl[MOUNT_KEY] = controller;
    render();
    return controller;
  }

  /* ========================================================================
     8. API pública window.NotarePedidos
     ======================================================================== */

  function mount(root) {
    var el = typeof root === 'string' && typeof document !== 'undefined'
      ? document.querySelector(root)
      : root;

    if (!el || typeof el.appendChild !== 'function') {
      throw new Error('NotarePedidos.mount(root): elemento DOM válido é obrigatório.');
    }

    if (el[MOUNT_KEY] && typeof el[MOUNT_KEY].unmount === 'function') {
      el[MOUNT_KEY].unmount();
    }

    return createInstance(el);
  }

  global.NotarePedidos = {
    id: MODULE_ID,
    version: MODULE_VERSION,
    mount: mount
  };
})(typeof window !== 'undefined' ? window : globalThis);
