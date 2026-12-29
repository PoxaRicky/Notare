/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Janelas modais do treinamento
   Construtores de modais para transferências, pedidos, DAJE, Protesto, auditoria e simulações.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createModals(deps) {
    const {
      getState,
      domain,
      ui,
      constants,
      utils
    } = deps;

    const { getUser, getCurrentUser, getConv, getConvOrders } = domain;
    const { openModal } = ui;
    const { QUEUES, ALL_QUEUE_IDS, DAJE_STATUSES, DAJE_SOURCES, VIZ_WISE_DRAFT, ICON } = constants;
    const { escapeHtml, nowIso } = utils;

    function openTransferModal(convId) {
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
        title: 'Restaurar treinamento (dados fictícios)',
        bodyHtml: `
          <p style="margin-top:0; font-size:13px;">Esta ação limpa todas as alterações feitas durante o treinamento (via <span class="mono">NotareStore.reset()</span>) e recarrega o cenário inicial com dados exclusivamente fictícios.</p>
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
      const state = getState();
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

    function openPilotGuideModal() {
      openModal({
        title: 'Sobre o ambiente de treinamento Notare (Casa Nova – BA)',
        wide: true,
        bodyHtml: `
          <p style="margin-top:0; font-size:13px;">Este é um <strong>ambiente de treinamento com dados exclusivamente fictícios</strong> para validação do piloto do <strong>Notare</strong> conforme <em>Plano-CRM-Casa-Nova.md</em>:</p>
          <ul style="font-size:12.5px; color:var(--text-secondary); padding-left:18px; display:flex; flex-direction:column; gap:5px;">
            <li><strong>Seis contas fictícias:</strong> Henrique (Superadmin), Cláudia (Substituta), Mariana e Rafael (Notas), Beatriz (Protesto) e Lucas (Triagem). Alterne pelo menu no topo direito ou clique em Sair.</li>
            <li><strong>Caixa de entrada em três painéis:</strong> filas Notas (Procurações, Inventários, Escrituras), Protesto e Triagem, escolha manual, assinatura automática por remetente, áudio com identificação prévia, notas internas e transferência com aceite.</li>
            <li><strong>DAJE manual e Protesto manual:</strong> múltiplas guias por pedido preservando zeros à esquerda, conferência manual auditada e registro manual de Protesto sem integração externa.</li>
            <li><strong>Liberação geral reversível:</strong> disponível em Administração para Henrique, com confirmação dos direitos afetados e reversão exata.</li>
            <li><strong>Treinamento offline sem integrações reais:</strong> nenhum dado real deve ser inserido e nada sai do navegador; use "Restaurar" a qualquer momento.</li>
          </ul>
        `,
        footerHtml: '<button type="button" class="btn btn-primary" data-modal-close>Entendido</button>'
      });
    }

    function openPreviewAttachmentModal(name) {
      openModal({
        title: `Visualização segura — ${name}`,
        bodyHtml: `
          <div style="padding:22px; text-align:center; background:var(--bg-subtle); border:1px dashed var(--border-strong); border-radius:var(--radius-md);">
            <p style="font-family:var(--font-serif); font-size:16px; margin:0 0 6px;">Documento fictício de treinamento</p>
            <p class="mono" style="margin:0 0 10px; color:var(--text-muted);">${escapeHtml(name)}</p>
            <p style="font-size:12px; color:var(--text-secondary); margin:0;">No piloto, anexos ficam em armazenamento privado com verificação de permissão e sem cache offline no celular.</p>
          </div>
        `,
        footerHtml: '<button type="button" class="btn btn-primary" data-modal-close>Fechar</button>'
      });
    }

    function openAddPersonModal(convId) {
      openModal({
        title: 'Vincular pessoa ao contato',
        bodyHtml: `
          <form id="add-person-form" data-conv-id="${convId}">
            <div class="field"><label class="field-label" for="ap-name">Nome completo (fictício)</label><input id="ap-name" class="input" required></div>
            <div class="field"><label class="field-label" for="ap-rel">Vínculo / Papel</label><input id="ap-rel" class="input" placeholder="Ex.: Cônjuge, Procurador, Herdeiro" required></div>
            <div class="field"><label class="field-label" for="ap-doc">Observação de conferência</label><input id="ap-doc" class="input" value="A conferir antes de dados restritos"></div>
          </form>
        `,
        footerHtml: '<button type="button" class="btn" data-modal-close>Cancelar</button><button type="submit" form="add-person-form" class="btn btn-primary">Vincular pessoa</button>'
      });
    }

    function openAddTagModal(convId) {
      openModal({
        title: 'Adicionar etiqueta ao atendimento',
        bodyHtml: `
          <form id="add-tag-form" data-conv-id="${convId}">
            <div class="field"><label class="field-label" for="at-tag">Nome da etiqueta</label><input id="at-tag" class="input" placeholder="Ex.: Prioridade idoso, Pendência ITBI..." required></div>
          </form>
        `,
        footerHtml: '<button type="button" class="btn" data-modal-close>Cancelar</button><button type="submit" form="add-tag-form" class="btn btn-primary">Adicionar</button>'
      });
    }

    function openAddChecklistModal(orderId) {
      openModal({
        title: 'Adicionar pendência / documento',
        bodyHtml: `
          <form id="add-checklist-form" data-order-id="${orderId}">
            <div class="field"><label class="field-label" for="ck-text">Documento ou pendência</label><input id="ck-text" class="input" placeholder="Ex.: Certidão de ônus reais atualizada" required></div>
            <div class="field"><label class="field-label" for="ck-party">Parte responsável pelo retorno</label><input id="ck-party" class="input" placeholder="Ex.: Comprador, Advogado, Equipe Notas" required></div>
          </form>
        `,
        footerHtml: '<button type="button" class="btn" data-modal-close>Cancelar</button><button type="submit" form="add-checklist-form" class="btn btn-primary">Adicionar</button>'
      });
    }

    function openDajeShortcutsModal() {
      openModal({
        title: 'Fontes autorizadas para conferência manual de DAJE',
        bodyHtml: `
          <p style="margin-top:0; font-size:12.5px; color:var(--text-secondary);">Na consulta assistida do piloto, cada funcionário acessa a fonte oficial com sua própria conta individual (sem compartilhar senhas) e registra o retorno manualmente no Notare.</p>
          <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
            <div class="daje-card">
              <strong>TJBA — Selo Digital (Seção 2.2 do Manual)</strong>
              <div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">Consulta pela interface oficial do TJBA. (Link externo desativado neste ambiente de treinamento offline.)</div>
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
    }

    function openNewConvModal() {
      openModal({
        title: 'Simular novo atendimento via WhatsApp (fictício)',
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
    }

    function openEditSignatureModal(userId) {
      const u = getUser(userId);
      if (!u) return;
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
    }

    function openNewTemplateModal() {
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
    }

    function openExportAuditModal() {
      const state = getState();
      const json = JSON.stringify({ exportedAt: nowIso(), demo: true, training: true, entries: state.auditLog }, null, 2);
      openModal({
        title: 'Exportação de Auditoria (JSON fictício de treinamento)',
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
    }

    return {
      openTransferModal,
      openRefuseTransferModal,
      openCloseModal,
      openNewOrderModal,
      openEditOrderModal,
      openAddDajeModal,
      openCheckDajeModal,
      openProtestoLogModal,
      openGlobalUnlockConfirmModal,
      openRevertUnlockConfirmModal,
      openResetDemoModal,
      openSimMenuModal,
      openRedistributeModal,
      openPilotGuideModal,
      openPreviewAttachmentModal,
      openAddPersonModal,
      openAddTagModal,
      openAddChecklistModal,
      openDajeShortcutsModal,
      openNewConvModal,
      openEditSignatureModal,
      openNewTemplateModal,
      openExportAuditModal
    };
  }

  demo.createModals = createModals;
})(window);
