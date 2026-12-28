// Interface local do Notare. Os controles originais mantêm seus eventos.
(() => {
  const one = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  function icon(key) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    Object.entries({viewBox:'0 0 24 24',width:19,height:19,fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}).forEach(([a,v])=>svg.setAttribute(a,v));
    for (const [tag,attrs] of notareLucide[key]) {
      const node=document.createElementNS(svg.namespaceURI,tag);
      Object.entries(attrs).forEach(([a,v])=>node.setAttribute(a,v));
      svg.append(node);
    }
    return svg;
  }
  function compact(el,key,label) {
    el.title=label;
    el.setAttribute('aria-label',label);
    el.replaceChildren(icon(key));
    el.classList.add('compact-icon');
    return el;
  }
  function button(key,label) {
    const b=document.createElement('button');
    b.type='button';
    return compact(b,key,label);
  }
  function options(parent,id,key,title,nodes) {
    const trigger=button(key,title);
    const menu=document.createElement('div');
    menu.id=id;
    menu.popover='auto';
    menu.className='clean-options';
    menu.append(...nodes);
    trigger.popoverTargetElement=menu;
    parent.append(trigger,menu);
    const place=()=>{
      const r=trigger.getBoundingClientRect();
      menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.right-menu.offsetWidth))+'px';
      menu.style.top=(r.bottom+menu.offsetHeight+12>innerHeight ? Math.max(6,r.top-menu.offsetHeight-6) : r.bottom+6)+'px';
    };
    menu.addEventListener('toggle',()=>{if(menu.matches(':popover-open'))place()});
    menu.addEventListener('click',e=>{if(e.target.closest('button,a'))menu.hidePopover()});
    return trigger;
  }
  function avatar(name) {
    const el=document.createElement('span');
    el.className='person-mark';
    const names=name.trim().split(/\s+/);
    el.textContent=names[0][0]+(names.length>1?names.at(-1)[0]:'');
    el.setAttribute('aria-hidden','true');
    return el;
  }
  const names={inbox:'message-circle',desk:'inbox',clients:'users',team:'messages-square',
    supervision:'chart-no-axes-combined',admin:'settings',Agenda:'calendar-days',Pedidos:'columns-3',Guias:'files',Triagem:'workflow'};
  function setup(){
    const nav=one('#main-nav');
    for(const b of nav.querySelectorAll('.nav-item')){
      if(b.dataset.info)continue;
      const key=b.dataset.view||b.dataset.module;
      b.querySelector('svg')?.replaceWith(icon(names[key]));
      b.title=b.querySelector('span').textContent;
      b.setAttribute('aria-label',b.title);
    }
    const more=document.createElement('button');
    more.className='nav-item extra-toggle';
    more.append(icon('ellipsis'),'Mais');
    more.setAttribute('aria-expanded','false');
    more.onclick=ev=>{
      ev.stopPropagation();
      more.setAttribute('aria-expanded',String(nav.classList.toggle('expanded')));
    };
    nav.insertBefore(more,nav.querySelector('[data-view=supervision]'));
    nav.addEventListener('click',ev=>{
      if(ev.target.closest('[data-view],[data-module]')){
        nav.classList.remove('expanded');
        more.setAttribute('aria-expanded','false');
      }
    },true);
    const help=document.createElement('a');
    help.href='tutorial.html'; help.target='_blank'; help.rel='noopener';
    help.append(icon('book-open'),'Tutorial');
    help.className='guide-link';
    nav.append(help);
    compact(one('#btn-logout'),'log-out','Sair');
    const mode=button('moon','Usar tema escuro');
    mode.id='toggle-mode';
    const apply=dark=>{
      document.documentElement.classList.toggle('night',dark);
      compact(mode,dark?'sun':'moon',dark?'Usar tema claro':'Usar tema escuro');
    };
    mode.onclick=()=>{const dark=!document.documentElement.classList.contains('night'); apply(dark);try{localStorage.setItem('notare.theme',dark?'night':'day')}catch{}};
    one('.topbar-right').prepend(mode);
    try{apply(localStorage.getItem('notare.theme')==='night')}catch{}
  }
  document.addEventListener('DOMContentLoaded',setup);
  let previous='',lastMessage='';
  window.notareVisual=(state,conv,user,waiting)=>{
    const banner=one('.strip-demo');
    if(banner){
      const label=document.createElement('span');
      label.className='demo-caption';
      label.textContent='Dados fictícios · offline';
      const actions=one('.strip-demo-right');
      banner.prepend(label);
      options(banner,'demo-options','chevron-down','Ajuda e opções da demonstração',[...actions.children]);
    }
    const box=one('.inbox-layout');
    if(!box)return;
    box.classList.toggle('with-sheet',state.mobileInboxPane==='sheet');
    one('.pane-title').textContent='Conversas';
    compact(one('[data-action=open-new-conv-modal]'),'plus','Simular cliente');
    one('#inbox-search-input').placeholder='Buscar conversa';
    const chips=all('.filter-pill');
    if(waiting){
      const count=document.createElement('span');
      count.className='waiting-count';
      count.textContent=waiting;
      chips[2].append(count);
    }
    const extra=options(one('.filter-pills'),'other-filters','list-filter','Filtrar por setor ou situação',chips.slice(3));
    const selected=chips.slice(3).find(b=>b.classList.contains('active'));
    if(selected){extra.classList.add('selected');extra.title=selected.textContent;one('.pane-title').textContent=selected.textContent}
    for(const row of all('.conv-item')){
      row.prepend(avatar(row.querySelector('.conv-item-name').textContent));
      row.querySelector('.conv-item-wait').textContent=row.querySelector('.conv-item-wait').textContent.replace('Espera ','');
    }
    if(!conv||!one('.chat-actions'))return;
    const header=one('.chat-header-main'),actions=one('.chat-actions');
    header.prepend(avatar(conv.contactName));
    const sheet=button('panel-right','Ficha e pedidos');
    sheet.dataset.action='mobile-pane';
    sheet.dataset.pane='sheet';
    sheet.classList.add('sheet-toggle');
    const close=button('x','Voltar à conversa');
    close.dataset.action='mobile-pane';close.dataset.pane='chat';close.classList.add('sheet-close');
    const ref=document.createElement('div');
    ref.className='sheet-ref';
    ref.textContent=conv.contactName+' · '+conv.ref;
    ref.append(close);
    one('#inbox-pane-sheet').prepend(ref);
    const others=all('.chat-actions button').filter(b=>!['accept-transfer','claim-conv','reopen-conv','open-transfer-modal','open-refuse-transfer'].includes(b.dataset.action));
    const transfer=actions.querySelector('[data-action=open-transfer-modal]');
    if(transfer){transfer.replaceChildren(icon('arrow-right-left'),'Transferir');transfer.title='Transferir atendimento'}
    if(transfer&&conv.pendingTransfer)others.unshift(transfer);
    actions.append(sheet);
    const sig=one('.composer-channel-info label');
    if(sig)others.push(sig);
    options(actions,'chat-more','ellipsis','Mais ações da conversa',others).id='show-chat-more';
    for(const b of actions.querySelectorAll('[data-action=open-transfer-modal]')) b.setAttribute('aria-label','Transferir atendimento');
    const sub=one('.chat-contact-sub');
    const status=document.createElement('span');
    status.className='service-line';
    status.textContent=one('.chat-contact-title .badge:not(.mono)').textContent+' · '+(sub.querySelector('strong')?.textContent||conv.phone);
    sub.before(status);
    const tools={'send-composer':['send-horizontal',state.composerMode==='note'?'Salvar nota interna':'Enviar no WhatsApp'],'toggle-quick-replies':['zap','Respostas rápidas'],'send-sim-attachment':['paperclip','Anexar PDF'],'send-sim-audio':['mic','Enviar áudio']};
    for(const [action,args] of Object.entries(tools)){
      const b=one('.composer-toolbar [data-action='+action+']');
      if(b)compact(b,...args);
    }
    const tabs=all('.composer-tab');
    tabs[0].textContent='WhatsApp';
    tabs[1].replaceChildren(icon('lock-keyhole'),'Nota interna');
    const area=one('#composer-textarea');
    area.placeholder=state.composerMode==='note'?'Escreva uma nota para a equipe':'Escreva uma mensagem…';
    area.rows=innerWidth<=960?1:2;
    const strip=one('.composer-sender-strip');
    strip.textContent=state.composerMode==='note'?'Só a equipe pode ler':state.simulateSignatureFailure?'Falha na assinatura':user.signature;
    strip.title=strip.textContent;
    one('.composer-mode-bar').append(strip);
    const messages=one('#chat-messages-scroll');
    if(previous!==conv.id)messages.classList.add('enter-chat');
    else if(lastMessage!==conv.messages.at(-1)?.id)all('.msg-row').at(-1)?.classList.add('arrive');
    previous=conv.id;lastMessage=conv.messages.at(-1)?.id;
    messages.scrollTop=messages.scrollHeight;
  };
})();
