/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Ações de domínio do atendimento
   Troca de perfil, atribuição, envio, transferências, encerramento e liberação geral.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createActions(deps) {
    const {
      getState,
      persist,
      renderAll,
      closeProfileMenu,
      closeModal,
      showToast,
      scrollChatToBottom,
      domain,
      constants,
      utils
    } = deps;

    const {
      addAudit, getUser, getCurrentUser, getConv, getConvOrders,
      canAccessQueue, canAccessConversation, canClaimConversation,
      canSendWhatsapp, countActiveSuperadmins
    } = domain;
    const { QUEUES, ALL_QUEUE_IDS } = constants;
    const { deepClone, nowIso, uid } = utils;

    function switchProfile(userId) {
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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

    function getOrCreateDmChannel(userAId, userBId) {
      const state = getState();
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

    return {
      switchProfile,
      claimConversation,
      releaseToQueue,
      sendComposerMessage,
      requestTransfer,
      acceptTransfer,
      refuseTransfer,
      closeConversation,
      reopenConversation,
      activateGlobalUnlock,
      revertGlobalUnlock,
      toggleUserActive,
      getOrCreateDmChannel
    };
  }

  demo.createActions = createActions;
})(window);
