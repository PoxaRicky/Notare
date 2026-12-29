/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Simuladores de treinamento
   Simulação local de mensagens, concorrência e novos atendimentos fictícios.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createSimulators(deps) {
    const {
      getState,
      persist,
      renderAll,
      showToast,
      scrollChatToBottom,
      domain,
      constants,
      utils
    } = deps;

    const {
      addAudit, getUser, getCurrentUser, getConv, canAccessQueue, canSendWhatsapp
    } = domain;
    const { QUEUES } = constants;
    const { nowIso, uid } = utils;

    function simulateIncomingClientMessage(convId, mode) {
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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

    return {
      simulateIncomingClientMessage,
      simulateConcurrentClaim,
      createFictionalConversation
    };
  }

  demo.createSimulators = createSimulators;
})(window);
