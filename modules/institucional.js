(() => {
  const cfg = (typeof window !== 'undefined' && window.NotareConfig) || {};
  const esc = v => String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const nomeCartorio = (cfg.nomeCartorio && String(cfg.nomeCartorio).trim()) || 'Tabelionato de Notas';
  const local = [cfg.cidade, cfg.uf].map(v => String(v || '').trim()).filter(Boolean).join(' – ');
  const subtitulo = local ? `${nomeCartorio} · ${local}` : nomeCartorio;
  const eyebrowCreditos = local ? `Notare · ${local}` : `Notare · ${nomeCartorio}`;

  document.title = `Notare — Treinamento com dados fictícios · ${subtitulo}`;
  const brandSub = document.querySelector('.brand-subtitle');
  if (brandSub) brandSub.textContent = subtitulo;
  const brandImg = document.querySelector('.brand-emblem img');
  if (brandImg) {
    if (cfg.logo && String(cfg.logo).trim()) brandImg.src = String(cfg.logo).trim();
    brandImg.alt = `Marca de ${nomeCartorio}`;
  }

  const pages = {
    canal: ['WhatsApp', 'message-circle', `
      <p class="eyebrow">Teste de atendimento</p>
      <h2>Conectar pelo QR</h2>
      <p>A demonstração fica separada do WhatsApp real. Use dois celulares de teste. A conexão via Baileys é não oficial e pode resultar em restrições da conta.</p>
      <ol class="setup-steps">
        <li><strong>Inicie o Notare</strong><p>Execute <b>Iniciar-WhatsApp.cmd</b> na pasta extraída. Com Node.js 22.12 ou superior, o Windows abre a caixa local. Em outro sistema, rode <b>npm ci --ignore-scripts</b> e <b>npm start</b>.</p></li>
        <li><strong>Vincule o aparelho</strong><p>Informe o celular do cliente de teste e sua assinatura. No WhatsApp do atendente, abra <b>Aparelhos conectados</b>, escolha <b>Conectar um aparelho</b> e leia o QR.</p></li>
        <li><strong>Assuma a conversa</strong><p>Envie um texto do celular autorizado para o número vinculado. Clique em <b>Assumir atendimento</b> e confira o destinatário antes de responder.</p></li>
      </ol>
      <a class="inst-primary" href="http://127.0.0.1:3977/" target="_blank" rel="noreferrer">Abrir caixa local</a>
      <a class="inst-secondary" href="https://github.com/PoxaRicky/Notare" target="_blank" rel="noreferrer">Guia no GitHub</a>`],
    creditos: ['Créditos','circle-user-round',`
      <p class="eyebrow">${esc(eyebrowCreditos)}</p>
      <h2>Créditos</h2>
      <div class="author-card">
        <img width="88" height="88" src="visual/autor.jpg" alt="Foto pública de PoxaRicky no GitHub">
        <div><span class="eyebrow">Autor</span><h3>Henrique</h3>
        <a href="https://github.com/PoxaRicky" target="_blank" rel="noopener noreferrer">@PoxaRicky</a></div>
      </div>
      <p>Sistema aberto de atendimento e gestão via WhatsApp para tabelionatos de notas e cartórios, desenvolvido por Henrique (@PoxaRicky) · MIT.</p>
      <p><a href="LICENSE" target="_blank" rel="noreferrer">Licença MIT</a> · Foto pública do autor armazenada no pacote para consulta offline.</p>`],
    privacidade: ['Privacidade','lock-keyhole',`
      <p class="eyebrow">Aviso do ambiente de testes</p>
      <h2>Política de privacidade</h2>
      <p>Use o Notare apenas para treinamento e testes autorizados. Não inclua dados de clientes, documentos, CPFs ou assuntos sigilosos. Este aviso descreve o protótipo e a caixa de teste local.</p>
      <details open><summary>O que fica neste computador?</summary>
      <p>A demonstração guarda conversas, perfis, rascunhos, anotações e preferências no navegador. Quem usa o mesmo perfil do navegador pode acessá-los. A troca de perfil é simulada. Agenda, Pedidos, Consultas e Simular triagem funcionam em memória.</p>
      <p>Para restaurar os exemplos, abra a seta ao lado de Dados fictícios e selecione Restaurar. Para remover também as preferências, limpe os dados locais desta página e feche as abas.</p></details>
      <details><summary>O que passa pelo WhatsApp?</summary>
      <p>O vínculo por QR usa Baileys e dá ao dispositivo acesso à conta. A caixa do piloto filtra as conversas pelo telefone de teste. Até 150 mensagens ficam em memória. O servidor usa o número, identificadores, texto, horário, situação e assinatura para atender.</p>
      <p>A sessão de aparelho permanece na pasta de dados do usuário após fechar o programa. Use <b>Desvincular e limpar</b> e remova o vínculo no celular. As mensagens nos dispositivos e no serviço WhatsApp não são apagadas pelo Notare. No modo opcional Cloud API, os eventos passam também pelo encaminhador HTTPS configurado.</p></details>
      <details><summary>Serviços externos e sua privacidade</summary><p>Fontes, ícones e foto do autor estão no pacote. Ao abrir links externos, seu navegador se comunica com o site escolhido. A demonstração não envia conversas ao GitHub.</p></details>
      <details><summary>Dúvidas e solicitações</summary><p>Procure a administração da serventia (${esc(subtitulo)}) para dúvidas, correções ou incidentes durante o piloto. Antes do atendimento institucional, a serventia deve validar o aviso definitivo, o canal do responsável por privacidade, os prazos de guarda e os fornecedores.</p><p>Consulte a <a href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm" rel="noreferrer" target="_blank">Lei Geral de Proteção de Dados Pessoais</a>.</p></details>`]
  };
  const nav=document.querySelector('#main-nav');
  const panel=document.createElement('dialog');
  panel.className='info-panel';
  panel.setAttribute('aria-label','Informações do Notare');
  panel.innerHTML='<div class="info-tabs"><button class="info-close" type="button" aria-label="Fechar">×</button></div><div class="info-content"></div>';
  document.body.append(panel);
  const close=panel.querySelector('.info-close');
  close.onclick=()=>panel.close();
  function display(key) {
    panel.querySelector('.info-content').innerHTML=pages[key][2];
    panel.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.page===key)));
    panel.scrollTop=0;
  }
  for (const [key,[label,icon]] of Object.entries(pages)) {
    const tab=document.createElement('button');
    tab.textContent=label; tab.dataset.page=key; tab.onclick=()=>display(key);
    close.before(tab);
    const item=document.createElement('button');
    item.type='button';item.className='nav-item info-nav';item.dataset.info=key;
    item.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg><span>'+label+'</span>';
    for(const [tag,attrs] of notareLucide[icon]){
      const part=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [name,value] of Object.entries(attrs))part.setAttribute(name,value);
      item.firstChild.append(part);
    }
    item.onclick=e=>{
      e.stopPropagation();
      if(nav.classList.contains('open'))document.querySelector('#mobile-nav-backdrop').click();
      display(key);
      panel.showModal();
      panel.querySelector('[data-page='+key+']').focus();
    };
    nav.append(item);
  }
  panel.addEventListener('close',()=>{
    const toggle=document.querySelector('#btn-mobile-menu');
    if(toggle.offsetWidth) toggle.focus();
  });
})();