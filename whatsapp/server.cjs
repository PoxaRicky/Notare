'use strict';
const http=require('node:http');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const random=()=>crypto.randomBytes(32).toString('hex');
const same=(a,b)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
const fail=(status,msg)=>{throw Object.assign(new Error(msg),{status})};
async function payload(req){
  const chunks=[];let n=0;
  for await(const part of req){
    n+=part.length;
    if(n>1048576)fail(413,'Corpo excedeu o limite.');
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}
function parse(data){
  try{return JSON.parse(data)}catch{fail(400,'JSON inválido.')}
}
const files={'/':'whatsapp/index.html','/caixa.js':'whatsapp/caixa.js','/caixa.css':'whatsapp/caixa.css',
  '/visual/atendimento.css':'visual/atendimento.css','/visual/institucional.css':'visual/institucional.css',
  '/visual/jakarta.woff2':'visual/jakarta.woff2','/visual/mono.woff2':'visual/mono.woff2','/favicon.ico':'marca.jpg'};
function create({transport=fetch,qr=null}={}){
  const access=random(),verify=random();
  let config,verified=false,claimed=false,busy=false,latest=0,uncertain=false;
  const messages=[],seen=new Set(),requests=new Set();
  const push=entry=>{messages.push(entry);if(messages.length>150)messages.shift()};
  function listen(handler){
    return http.createServer(async(req,res)=>{
      const reply=(status,data,type='application/json')=>{
        res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
          'Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"});
        res.end(type==='application/json'?JSON.stringify(data):data);
      };
      try{await handler(req,reply)}catch(err){
        if(!res.headersSent)reply(err.status||500,{error:err.status?err.message:'Não foi possível concluir a operação.'});
      }
    });
  }
  const webhook=listen(async(req,reply)=>{
    const u=new URL(req.url,'http://localhost');
    if(u.pathname!=='/webhook'||!config)return reply(404,{});
    const q=u.searchParams;
    if(req.method==='GET'){
      if(q.get('hub.mode')!=='subscribe'||!same(q.get('hub.verify_token'),verify)||!q.has('hub.challenge'))return reply(403,{});
      verified=true;
      return reply(200,q.get('hub.challenge'),'text/plain');
    }
    if(req.method!=='POST')return reply(405,{});
    const raw=await payload(req);
    const sig='sha256='+crypto.createHmac('sha256',config.secret).update(raw).digest('hex');
    if(!same(req.headers['x-hub-signature-256'],sig))return reply(403,{});
    const event=parse(raw);
    if(event?.object!=='whatsapp_business_account')return reply(400,{});
    for(const entry of event.entry||[]) for(const change of entry.changes||[]){
      const v=change.value;
      if(change.field!=='messages'||v?.metadata?.phone_number_id!==config.phoneId)continue;
      for(const m of v.messages||[]){
        if(m.from!==config.peer||!m.id||seen.has(m.id))continue;
        const time=Number(m.timestamp)*1000;
        if(!Number.isFinite(time)||time>Date.now()+60000||time<Date.now()-86400000)continue;
        seen.add(m.id);
        latest=Math.max(latest,time);
        push({id:m.id,time,out:false,text:m.type==='text'&&typeof m.text?.body==='string'?m.text.body.slice(0,4096):'Mensagem sem texto. Mídias não são baixadas neste teste.'});
      }
      for(const status of v.statuses||[]){
        const item=messages.find(m=>m.out&&m.id===status.id);
        const stages=['accepted','sent','delivered','read','failed'];
        if(item&&status.recipient_id===config.peer&&stages.indexOf(status.status)>stages.indexOf(item.status))item.status=status.status;
      }
    }
    reply(200,{ok:true});
  });
  const panel=listen(async(req,reply)=>{
    const host='127.0.0.1:'+panel.address().port;
    if(req.headers.host!==host)return reply(403,{});
    if(req.method==='GET'&&Object.hasOwn(files,req.url)){
      const f=(qr&&({'/':'whatsapp/qr.html','/caixa.js':'whatsapp/qr.js'})[req.url])||files[req.url],mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',woff2:'font/woff2',jpg:'image/jpeg'};
      return reply(200,fs.readFileSync(path.join(__dirname,'..',f)),mime[f.split('.').pop()]);
    }
    if(req.method!=='POST'||req.headers.origin!=='http://'+host||!same(req.headers.authorization,'Bearer '+access))return reply(403,{error:'Abra o endereço com o código exibido no terminal do Notare.'});
    const data=parse(await payload(req));
    if(qr)return reply(200,await qr.request(req.url,data));
    if(req.url==='/configure'){
      if(config)fail(409,'Reinicie o servidor para alterar os dados.');
      const {token,secret,phoneId,version,peer,signature}=data;
      if(![token,secret,phoneId,version,peer,signature].every(v=>typeof v==='string'&&v.trim()===v&&v.length>0)
        ||!/^\d{5,25}$/.test(phoneId)||!/^\d{8,15}$/.test(peer)||!/^v\d{1,3}\.\d{1,2}$/.test(version)
        ||!/^[a-f\d]{32}$/i.test(secret)||!/^[^\s]{20,4096}$/.test(token)||signature.length>80||/[\r\n]/.test(signature))fail(400,'Confira o ID, a versão, o segredo, o token, o celular e a assinatura.');
      config={token,secret,phoneId,version,peer,signature};
    }else if(req.url==='/claim'){
      if(!latest||!config)fail(409,'Aguarde uma mensagem recebida.');
      claimed=true;
    }else if(req.url==='/send'){
      if(!config||!claimed||Date.now()-latest>=86400000)fail(409,'É preciso assumir uma mensagem recebida nas últimas 24 horas.');
      if(busy||uncertain)fail(409,'Há um envio em análise. Confira o celular antes de continuar.');
      if(typeof data.text!=='string'||!data.text.trim()||data.text.length>3800||!/^[-a-f0-9]{36}$/.test(data.requestId)||requests.has(data.requestId))fail(400,'Texto inválido ou envio já processado.');
      const text=config.signature+'\n\n'+data.text.trim();
      const body={messaging_product:'whatsapp',to:config.peer,type:'text',text:{body:text,preview_url:false}};
      busy=true;requests.add(data.requestId);
      try{
        const response=await transport('https://graph.facebook.com/'+config.version+'/'+config.phoneId+'/messages',{
          method:'POST',redirect:'error',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},
          body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
        const info=await response.json();
        if(!response.ok&&response.status<500)fail(422,'A Meta recusou a resposta. Código '+(Number(info?.error?.code)||response.status)+'. Confira token, versão e destinatário de teste.');
        const id=info?.messages?.[0]?.id;
        if(!response.ok||!id)throw new Error();
        push({id,time:Date.now(),out:true,text,status:'accepted'});
      }catch(error){
        if(error.status===422)throw error;
        uncertain=true;
        fail(502,'Sem confirmação. Confira o celular antes de liberar outro envio.');
      }finally{busy=false}
    }else if(req.url==='/reviewed'){uncertain=false}
    else if(req.url!=='/state')return reply(404,{});
    reply(200,{configured:!!config,verify:config?verify:null,verified,claimed,busy,uncertain,peer:config?.peer,
      signature:config?.signature,messages,canSend:claimed&&!busy&&!uncertain&&Date.now()-latest<86400000});
  });
  return {panel,webhook,access};
}
module.exports={create};
if(require.main===module){
  const {panel,webhook,access}=create();
  for(const server of [panel,webhook])server.on('error',()=>{console.error('Erro ao abrir a porta 3977 ou 3978. Verifique se o Notare já está aberto.');process.exit(1)});
  webhook.listen(3978,'127.0.0.1',()=>panel.listen(3977,'127.0.0.1',()=>{
    const url='http://127.0.0.1:3977/#'+access;
    console.log('Notare | Caixa de teste\nAbra o endereço privado neste computador. Não compartilhe.\n'+url+'\nMantenha a janela aberta. Ctrl+C encerra a sessão e descarta os dados.');
    if(process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true}).on('error',()=>{});
  }));
}
