'use strict';
const el=id=>document.getElementById(id);
const access=location.hash.slice(1);
history.replaceState(null,'','/');
let first=true,last='',running=false;
const labels={accepted:'Aceita pela Meta',sent:'Enviada',delivered:'Entregue',read:'Lida',failed:'Falha na entrega'};
el('theme').onclick=()=>{
  const dark=document.documentElement.classList.toggle('night');
  el('theme').textContent=dark?'Tema claro':'Tema escuro';
};
el('verify').onclick=e=>e.target.select();
function render(state){
  el('locked').hidden=true;
  el('setup').hidden=state.configured;
  el('inbox').hidden=!state.configured;
  if(!state.configured)return;
  el('verify').value=state.verify;
  if(first)el('connect').open=!state.verified;
  first=false;
  el('verification').textContent=state.verified?'URL verificada pela Meta.':'Aguardando verificação da URL.';
  el('title').textContent=!state.messages.length?'Aguardando mensagem':!state.claimed?'Na fila':state.canSend?'Em atendimento':'Envio indisponível';
  el('recipient').textContent='Telefone autorizado · +'+state.peer;
  el('claim').hidden=state.claimed||!state.messages.length;
  el('review').hidden=!state.uncertain;
  el('reply').hidden=!state.claimed;
  el('reply').querySelector('button').disabled=!state.canSend;
  el('signature').textContent='Assinatura automática · '+state.signature;
  const list=el('messages'),snapshot=JSON.stringify(state.messages);
  if(last===snapshot)return;
  last=snapshot;
  list.replaceChildren(...state.messages.map(m=>{
    const item=document.createElement('article'),info=document.createElement('small');
    if(m.out)item.className='out';
    item.textContent=m.text;
    info.textContent=new Date(m.time).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+(m.out?' · '+labels[m.status]:'');
    item.append(info);return item;
  }));
  list.scrollTop=list.scrollHeight;
}
async function call(route,data={}){
  if(running)return false;
  running=true;
  try{
    if(route!=='state')el('error').textContent='';
    const response=await fetch('/'+route,{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify(data)});
    const state=await response.json();
    if(!response.ok)throw new Error(state.error||'Confira os dados.');
    render(state);
    return true;
  }catch(err){
    el('error').textContent=err instanceof TypeError?'Conexão local interrompida. Confira o terminal.':err.message;
    if(route==='state'&&err instanceof TypeError){
      el('messages').replaceChildren();last='';el('inbox').hidden=true;
    }
    return false;
  }finally{running=false}
}
el('credentials').onsubmit=async e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(e.target));
  values.peer=values.peer.replace(/[^0-9]/g,'');
  if(await call('configure',values))e.target.reset();
};
el('claim').onclick=()=>call('claim');
el('review').onclick=()=>call('reviewed');
el('reply').onsubmit=async e=>{
  e.preventDefault();
  if(running||!el('text').value.trim())return;
  const value=el('text').value;
  if(!confirm(el('recipient').textContent+'\n\n'+el('signature').textContent+'\n'+value+'\n\nEnviar esta mensagem real?'))return;
  const submit=e.target.querySelector('button');
  submit.disabled=true;
  if(await call('send',{text:value,requestId:crypto.randomUUID()})&&el('text').value===value)el('text').value='';
  await call('state');
};
if(access)call('state').then(ok=>{
  if(ok)setInterval(()=>{if(!el('inbox').hidden&&!document.hidden)call('state')},2500);
});
