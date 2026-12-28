'use strict';
const el=id=>document.getElementById(id);
const key=location.hash.slice(1);
history.replaceState(null,'','/');
const labels=['Falha','Enviada ao WhatsApp','Enviada','Entregue','Lida','Reproduzida'];
const steps={
  connecting:['Conectando','Preparando o WhatsApp','Aguarde a sessão salva ou o QR.'],
  scan:['Vincular aparelho','Leia o QR com o celular','No WhatsApp do atendente, abra Aparelhos conectados e escolha Conectar um aparelho. Aponte a câmera para este QR. Não compartilhe a imagem.'],
  reconnecting:['Reconectando','Restabelecendo a conexão','Se acabou de escanear, aguarde alguns segundos.'],
  expired:['Ação necessária','Sessão indisponível','Confira os aparelhos no celular, remova o vínculo antigo e limpe a sessão local para tentar novamente.'],
  failed:['Desconectado','Não foi possível conectar','Confira a internet e o horário do computador.'],
  storageError:['Sessão indisponível','Não foi possível salvar a sessão','Verifique o espaço e as permissões da pasta de dados do usuário.'],
  closing:['Encerrando','Removendo o vínculo','Aguarde.']
};
let current,last='',polling=false,acting=false;
function render(s){
  current=s;
  const online=s.phase==='online',idle=s.phase==='idle';
  el('locked').hidden=true;el('setup').hidden=!idle;el('session').hidden=idle;
  el('qr').hidden=!s.qr;
  if(!s.qr)el('qr').removeAttribute('src');
  else if(el('qr').getAttribute('src')!==s.qr)el('qr').src=s.qr;
  el('chat').hidden=!online;
  el('retry').hidden=s.phase!=='failed';
  el('disconnect').disabled=s.busy||s.phase==='closing';
  if(idle){el('messages').replaceChildren();last='';el('reply').reset();return}
  el('peer').textContent='Telefone autorizado · +'+s.peer;
  const [status,title,help]=online?['Conectado',!s.messages.length?'Aguardando mensagem':s.claimed?'Em atendimento':'Na fila',
    !s.messages.length?'Envie um texto a partir do celular autorizado. O piloto ignora grupos e não importa o histórico.':s.uncertain?'Envio sem confirmação. Confira o celular antes de continuar.':'']:steps[s.phase];
  if(el('status').textContent!==status)el('status').textContent=status;
  el('title').textContent=title;el('help').textContent=help;
  el('claim').hidden=s.claimed||!s.messages.length;
  el('review').hidden=!s.uncertain;
  el('reply').hidden=!s.claimed;
  el('reply').querySelector('button').disabled=!s.canSend;
  el('signature').textContent='Assinatura automática · '+s.signature;
  const snapshot=JSON.stringify(s.messages);
  if(snapshot===last)return;
  last=snapshot;
  const list=el('messages');
  list.replaceChildren(...s.messages.map(m=>{
    const row=document.createElement('article'),meta=document.createElement('small');
    if(m.out)row.className='out';
    row.textContent=m.text;
    meta.textContent=new Date(m.time).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+(m.out?' · '+(labels[m.status]||'Enviada'):'');
    row.append(meta);return row;
  }));
  list.scrollTop=list.scrollHeight;
}
let revision=0;
async function call(route,data={}){
  const poll=route==='state';
  if(acting||(poll&&polling))return;
  if(poll)polling=true;
  else{acting=true;revision++;el('error').textContent=''}
  const stamp=revision;
  try{
    const response=await fetch('/'+route,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)});
    const s=await response.json();
    if(stamp!==revision)return;
    if(!response.ok)throw Error(s.error||'Operação indisponível.');
    render(s);
    return true;
  }catch(error){
    if(stamp!==revision)return;
    el('error').textContent=error instanceof TypeError?'Conexão local interrompida. Confira o terminal.':error.message;
    if(poll){el('qr').removeAttribute('src');el('session').hidden=true;el('messages').replaceChildren();last=''}
  }finally{if(poll)polling=false;else acting=false}
}
el('theme').onclick=()=>{el('theme').textContent=document.documentElement.classList.toggle('night')?'Tema claro':'Tema escuro'};
el('credentials').onsubmit=async e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target));
  data.peer=data.peer.replace(/\D/g,'');
  if(await call('configure',data))e.target.reset();
};
el('retry').onclick=()=>call('retry');
el('claim').onclick=()=>call('claim');
el('review').onclick=()=>call('reviewed');
el('disconnect').onclick=()=>{
  if(confirm('Remover a sessão deste computador e limpar a conversa local? Confira a desvinculação também pelo celular.'))call('disconnect');
};
el('reply').onsubmit=async e=>{
  e.preventDefault();
  const text=el('text').value.trim();
  if(!text||!current?.canSend||acting)return;
  if(!confirm('Enviar por WhatsApp para +'+current.peer+'?\n\n'+current.signature+'\n\n'+text))return;
  if(await call('send',{text,requestId:crypto.randomUUID()})&&el('text').value.trim()===text)el('text').value='';
};
if(key)call('state').then(ok=>{if(ok)setInterval(()=>{if(!document.hidden)call('state')},1800)});
