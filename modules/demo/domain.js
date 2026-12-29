/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Regras de domínio e permissões
   Consultas de estado, auditoria, elegibilidade de filas e alertas operacionais.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createDomain(deps) {
    const {
      getState,
      QUEUES,
      formatWait,
      waitMinutes,
      nowIso,
      uid
    } = deps;

    function addAudit(type, summary, actorOverride) {
      const state = getState();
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

    function getUser(id) {
      const state = getState();
      return state.users.find(u => u.id === id) || null;
    }

    function getCurrentUser() {
      const state = getState();
      return getUser(state.currentUserId) || state.users[0];
    }

    function getConv(id) {
      const state = getState();
      return state.conversations.find(c => c.id === id) || null;
    }

    function getConvOrders(convId) {
      const state = getState();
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
      const state = getState();
      return state.users.filter(u => u.active && u.role === 'superadmin').length;
    }

    function getOperationalAlerts() {
      const state = getState();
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

    function selectedTeamChannel() {
      const state = getState();
      return state.teamChannels.find(c => c.id === state.selectedTeamChannelId &&
        (c.type === 'sector' || (c.type === 'dm' && c.members?.includes(state.currentUserId))));
    }

    return {
      addAudit,
      getUser,
      getCurrentUser,
      getConv,
      getConvOrders,
      canAccessQueue,
      canAccessConversation,
      canClaimConversation,
      canSendWhatsapp,
      countActiveSuperadmins,
      getOperationalAlerts,
      selectedTeamChannel
    };
  }

  demo.createDomain = createDomain;
})(window);
