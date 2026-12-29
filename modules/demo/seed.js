/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Dados iniciais fictícios
   Cenário 100% fictício de treinamento para o Tabelionato de Casa Nova – BA.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createSeedState(deps) {
    const { minutesAgoIso } = deps;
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

  demo.createSeedState = createSeedState;
})(window);
