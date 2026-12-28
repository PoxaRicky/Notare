const test=require('node:test');
const assert=require('node:assert/strict');
const {connect,browser}=require('./fluxos.cjs');
const {create}=require('../whatsapp/server.cjs');
const {channel}=require('../whatsapp/qr-server.cjs');
const {spawn}=require('node:child_process');
const {EventEmitter,once}=require('node:events');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
test('Caixa local no navegador com número fictício e transporte isolado',async t=>{
  const sent=[];
  const {panel,webhook,access}=create({transport:async(url,opts)=>{
    sent.push(JSON.parse(opts.body));return Response.json({messages:[{id:'saida'}]});
  }});
  const start=s=>new Promise(resolve=>s.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+s.address().port)));
  const base=await start(panel),hook=await start(webhook);
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'notare-caixa-'));
  const process=spawn(browser,['--headless=new','--user-data-dir='+profile,'--remote-debugging-port=0','--no-first-run','--disable-background-networking','--disable-extensions','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--proxy-server=http://127.0.0.1:1','--proxy-bypass-list=127.0.0.1','about:blank'],{windowsHide:true,stdio:'ignore'});
  const exited=once(process,'exit');
  let cdp;
  t.after(async()=>{
    panel.close();webhook.close();
    await cdp?.close().catch(()=>{});
    if(process.exitCode===null){const timer=setTimeout(()=>process.kill(),3000);await exited;clearTimeout(timer)}
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:8,retryDelay:150});
  });
  cdp=await connect(profile,base+'/#'+access);
  const {run}=await cdp.tab();
  async function until(condition){
    for(let i=0;i<100;i++){if(await run(condition))return;await wait(100)}
    throw Error(condition+' | '+await run('el("error").textContent'));
  }
  await until('!el("setup").hidden');
  await run('for(const [k,v] of Object.entries({peer:"5574990000101",phoneId:"12345678",signature:"Teste",secret:"b".repeat(32),version:"v20.0",token:"x".repeat(30)}))el("credentials").elements[k].value=v;el("credentials").requestSubmit()');
  await until('!el("inbox").hidden');
  const body=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:'12345678'},messages:[{id:'in',type:'text',text:{body:'Olá'},from:'5574990000101',timestamp:Math.floor(Date.now()/1000)}]}}]}]});
  const signature=crypto.createHmac('sha256','b'.repeat(32)).update(body).digest('hex');
  await fetch(hook+'/webhook',{method:'POST',body,headers:{'x-hub-signature-256':'sha256='+signature}});
  await until('!el("claim").hidden');
  await run('el("claim").click()');
  await until('!el("reply").hidden');
  await run('window.confirm=()=>false;el("text").value="Resposta simulada";el("reply").requestSubmit()');
  assert.equal(sent.length,0);
  await run('window.confirm=()=>true;el("reply").requestSubmit()');
  await until('document.querySelectorAll("article.out").length===1');
  assert.equal(sent.length,1);
  assert.equal(sent[0].text.body,'Teste\n\nResposta simulada');
  assert.deepEqual(cdp.errors,[]);
  await run('document.querySelector("main").style.width="320px"');
  assert.equal(await run('document.querySelector("main").scrollWidth<=320'),true);
});

test('Caixa local por QR no navegador com transporte Baileys simulado',async t=>{
  const sent=[],ev=new EventEmitter();
  const sock={ev,end(){},async logout(){this.loggedOut=true},async sendMessage(to,content){
    sent.push({to,content});return {key:{id:'saida-qr'}};
  }};
  const qr=channel({dir:'mock-only',prepare:async()=>()=>({sock,saveCreds:async()=>{}})});
  const {panel,access}=create({qr});
  const base=await new Promise(resolve=>panel.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+panel.address().port)));
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'notare-qr-ui-'));
  const proc=spawn(browser,['--headless=new','--user-data-dir='+profile,'--remote-debugging-port=0','--no-first-run','--disable-background-networking','--disable-extensions','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--proxy-server=http://127.0.0.1:1','--proxy-bypass-list=127.0.0.1','about:blank'],{windowsHide:true,stdio:'ignore'});
  const exited=once(proc,'exit');
  let cdp;
  t.after(async()=>{
    qr.stop();panel.close();
    await cdp?.close().catch(()=>{});
    if(proc.exitCode===null){const timer=setTimeout(()=>proc.kill(),3000);await exited;clearTimeout(timer)}
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:8,retryDelay:150});
  });
  cdp=await connect(profile,base+'/#'+access);
  const {run}=await cdp.tab();
  async function until(condition){
    for(let i=0;i<100;i++){if(await run(condition))return;await wait(100)}
    throw Error(condition+' | '+await run('el("error").textContent'));
  }
  await until('!el("setup").hidden');
  await run('el("theme").click()');
  assert.equal(await run('document.documentElement.classList.contains("night")'),true);
  await run('el("credentials").elements.peer.value="+55 (74) 99000-0101";el("credentials").elements.signature.value="Atendimento — Henrique";el("credentials").requestSubmit()');
  await until('!el("session").hidden');
  ev.emit('connection.update',{qr:'qr-piloto-teste'});
  await until('!el("qr").hidden && /^data:image\\/png;base64,/.test(el("qr").getAttribute("src")||"")');
  ev.emit('connection.update',{connection:'open'});
  await until('el("qr").hidden && !el("chat").hidden');
  ev.emit('messages.upsert',{type:'notify',messages:[{key:{id:'in-qr',remoteJid:'5574990000101@s.whatsapp.net'},messageTimestamp:Math.floor(Date.now()/1000),message:{conversation:'Bom dia'}}]});
  await until('!el("claim").hidden');
  await run('el("claim").click()');
  await until('!el("reply").hidden');
  await run('window.confirm=()=>false;el("text").value="Resposta via QR";el("reply").requestSubmit()');
  assert.equal(sent.length,0);
  await run('window.confirm=()=>true;el("reply").requestSubmit()');
  await until('document.querySelectorAll("article.out").length===1');
  assert.equal(sent.length,1);
  assert.equal(sent[0].to,'5574990000101@s.whatsapp.net');
  assert.equal(sent[0].content.text,'Atendimento — Henrique\n\nResposta via QR');
  ev.emit('messages.update',[{key:{id:'saida-qr',fromMe:true},update:{status:3}}]);
  await until('/Entregue/.test(document.querySelector("article.out small").textContent)');
  await run('document.querySelector("main").style.width="320px"');
  assert.equal(await run('document.querySelector("main").scrollWidth<=320'),true);
  await run('window.confirm=()=>true;el("disconnect").click()');
  await until('!el("setup").hidden && el("session").hidden');
  assert.equal(sock.loggedOut,true);
  assert.deepEqual(cdp.errors,[]);
});
