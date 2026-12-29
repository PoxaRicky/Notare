// Conexão local de aparelho WhatsApp por QR Code (Baileys). Autor: Henrique (@PoxaRicky).
'use strict';
const {create}=require('./server.cjs');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const QRCode=require('qrcode');
const logger=require('pino')({level:'silent'});
const sessionDir=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'.local','share'),'Notare','whatsapp-test');
function refuse(message,status=409){throw Object.assign(new Error(message),{status})}
async function limited(operation,ms){
  let timer;
  try{return await Promise.race([operation,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),ms)})])}
  finally{clearTimeout(timer)}
}
async function factory(dir){
  const lib=await import('@whiskeysockets/baileys');
  const {state,saveCreds}=await lib.useMultiFileAuthState(dir);
  const current=await limited(lib.fetchLatestBaileysVersion(),8000).catch(()=>null);
  return ()=>{
    const sock=lib.default({
      ...(current?.version?{version:current.version}:{}),auth:state,logger,
      browser:lib.Browsers.macOS('Notare'),markOnlineOnConnect:false,
      syncFullHistory:false,shouldSyncHistoryMessage:()=>false,
      shouldIgnoreJid:id=>id.endsWith('@g.us')||id.endsWith('@broadcast')||id.endsWith('@newsletter')
    });
    return {sock,saveCreds};
  };
}
function channel({prepare=factory,dir=sessionDir}={}){
  let startSocket,socket,config,qr=null,phase='idle',claimed=false,busy=false,uncertain=false;
  let retry,attempt=0,generation=0,acceptFrom=0,write=Promise.resolve();
  const messages=[],seen=new Set(),requests=new Set();
  const add=m=>{messages.push(m);if(messages.length>150)messages.shift()};
  function snapshot(){
    return {phase,qr,claimed,uncertain,busy,peer:config?.peer,signature:config?.signature,messages,
      canSend:phase==='online'&&claimed&&!uncertain&&!busy};
  }
  function stop(status){
    clearTimeout(retry);generation++;phase=status;qr=null;
    const old=socket;socket=null;
    try{old?.end()}catch{}
  }
  function reconnect(){
    stop('reconnecting');
    if(++attempt>5){phase='failed';return}
    retry=setTimeout(connect,Math.min(16000,750*2**attempt));
    retry.unref();
  }
  async function connect(){
    const cycle=++generation;
    try{
      const make=startSocket||await prepare(dir);
      if(cycle!==generation)return;
      startSocket=make;
      const {sock,saveCreds}=make();
      socket=sock;
      const active=()=>cycle===generation&&sock===socket;
      sock.ev.on('creds.update',()=>{
        if(active())write=write.then(saveCreds).catch(()=>{if(active())stop('storageError')});
      });
      sock.ev.on('connection.update',async event=>{
        if(!active())return;
        if(event.connection==='close'){
          const code=event.lastDisconnect?.error?.output?.statusCode;
          if([401,403,411,440,500].includes(code))return stop('expired');
          return reconnect();
        }
        if(event.connection==='open'){phase='online';qr=null;attempt=0;return}
        if(event.qr){
          const image=await QRCode.toDataURL(event.qr,{margin:4,width:352}).catch(()=>null);
          if(active()&&phase!=='online'){phase=image?'scan':'failed';qr=image}
        }
      });
      sock.ev.on('messages.upsert',async batch=>{
        if(!active()||batch.type!=='notify')return;
        for(const message of batch.messages){
          const key=message.key||{},jid=key.remoteJid||'';
          if(!active()||key.fromMe||!key.id||seen.has(key.id)||!/^\d+(?::\d+)?@(s\.whatsapp\.net|lid)$/.test(jid))continue;
          const time=Number(message.messageTimestamp)*1000;
          if(!Number.isFinite(time)||time<acceptFrom||time>Date.now()+60000)continue;
          let phone=jid;
          if(jid.endsWith('@lid')){
            phone=key.remoteJidAlt;
            if(!phone){
              try{phone=await sock.signalRepository?.lidMapping?.getPNForLID(jid)}catch{continue}
            }
          }
          if(!active()||seen.has(key.id)||phone?.replace(/:\d+@/,'@')!==config.peer+'@s.whatsapp.net')continue;
          const content=message.message;
          if(!content||content.protocolMessage||content.reactionMessage||content.senderKeyDistributionMessage&&!content.conversation&&!content.extendedTextMessage)continue;
          const text=content.conversation||content.extendedTextMessage?.text;
          seen.add(key.id);
          add({id:key.id,time,out:false,text:typeof text==='string'?text.slice(0,4096):'Mensagem sem texto. Anexos não são baixados no piloto.'});
        }
      });
      sock.ev.on('messages.update',updates=>{
        if(!active())return;
        for(const {key,update} of updates){
          const item=messages.find(m=>m.out&&key.fromMe&&m.id===key.id);
          const status=update.status;
          if(item&&Number.isInteger(status)&&(status===0||status>item.status))item.status=status;
        }
      });
    }catch{if(cycle===generation)stop('failed')}
  }
  async function disconnect(){
    if(busy)refuse('Aguarde o envio terminar.');
    const old=socket;
    if(phase==='online'){
      phase='closing';
      try{await limited(old.logout(),8000)}catch{stop('expired');refuse('Não foi possível confirmar a saída. Desvincule pelo celular.')}
    }
    stop('closing');
    await write;
    // Limitar a remoção aos arquivos locais do adaptador, nunca a outras pastas.
    if(dir===sessionDir){
      const info=await fs.lstat(dir).catch(()=>null);
      if(info?.isDirectory()&&!info.isSymbolicLink()){
        for(const f of await fs.readdir(dir,{withFileTypes:true})){
          if(f.isFile()&&f.name.endsWith('.json'))await fs.unlink(path.join(dir,f.name));
        }
      }
    }
    startSocket=null;config=null;claimed=false;uncertain=false;attempt=0;
    messages.length=0;seen.clear();requests.clear();phase='idle';
  }
  async function request(route,data={}){
    if(route==='/configure'){
      if(phase!=='idle')refuse('Já existe uma conexão aberta.');
      const {peer,signature}=data;
      if(typeof peer!=='string'||!/^\d{8,15}$/.test(peer)||typeof signature!=='string'||!signature.trim()||signature.length>80||/[\r\n]/.test(signature))
        refuse('Confira o telefone internacional e a assinatura.',400);
      config={peer,signature:signature.trim()};acceptFrom=Math.floor(Date.now()/1000)*1000;
      phase='connecting';void connect();
    }else if(route==='/retry'){
      if(phase!=='failed')refuse('Aguarde a conexão.');
      attempt=0;phase='connecting';void connect();
    }else if(route==='/disconnect'){
      if(phase==='closing'||phase==='idle')refuse('Não há sessão ativa.');
      await disconnect();
    }else if(route==='/claim'){
      if(phase!=='online'||!messages.length)refuse('Aguarde a primeira mensagem.');
      claimed=true;
    }else if(route==='/reviewed'){uncertain=false}
    else if(route==='/send'){
      if(!snapshot().canSend)refuse('Verifique a conexão e assuma o atendimento.');
      if(typeof data.text!=='string'||!data.text.trim()||data.text.length>3800||!/^[-a-f0-9]{36}$/.test(data.requestId)||requests.has(data.requestId))
        refuse('Mensagem vazia, longa ou repetida.',400);
      busy=true;requests.add(data.requestId);
      const text=config.signature+'\n\n'+data.text.trim();
      try{
        const sent=await limited(socket.sendMessage(config.peer+'@s.whatsapp.net',{text,linkPreview:null}),20000);
        if(!sent?.key?.id)throw new Error('unconfirmed');
        add({id:sent.key.id,time:Date.now(),out:true,status:1,text});
      }catch{uncertain=true;refuse('Envio sem confirmação. Confira no celular antes de tentar de novo.',502)}
      finally{busy=false}
    }else if(route!=='/state')refuse('Rota inexistente.',404);
    return snapshot();
  }
  return {request,stop:()=>stop('idle')};
}
module.exports={channel};
if(require.main===module){
  process.umask(0o077);
  const qr=channel();
  const {panel,access}=create({qr});
  panel.on('error',()=>{console.error('Porta 3977 indisponível. Feche a outra janela de teste antes de iniciar.');process.exit(1)});
  panel.listen(3977,'127.0.0.1',()=>{
    const url='http://127.0.0.1:3977/#'+access;
    console.log('Notare | WhatsApp por QR\nAbra neste computador e não compartilhe o endereço:\n'+url+'\nCtrl+C para parar. A sessão vinculada é mantida neste computador.');
    if(process.platform==='win32'&&!process.env.NOTARE_NO_OPEN)spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true}).on('error',()=>{});
  });
}
