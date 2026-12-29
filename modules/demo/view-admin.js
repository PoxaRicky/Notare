/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Visão Administração
   Permissões, liberação geral reversível, usuários, horários, modelos e auditoria.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createAdminView(deps) {
    const {
      getState,
      domain,
      constants,
      utils
    } = deps;

    const { getCurrentUser } = domain;
    const { QUEUES, ALL_QUEUE_IDS, VIZ_WISE_DRAFT, ICON } = constants;
    const { escapeHtml, formatDateTime } = utils;

    function renderAdminView() {
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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
      const state = getState();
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

    return {
      renderAdminView,
      renderAdminPermissionsTab,
      renderAdminUsersTab,
      renderAdminHoursTab,
      renderAdminTemplatesTab,
      renderAdminAuditTab
    };
  }

  demo.createAdminView = createAdminView;
})(window);
