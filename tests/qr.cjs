const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {setTimeout:wait}=require('node:timers/promises');
const {channel}=require('../whatsapp/qr-server.cjs');
const {create}=require('../whatsapp/server.cjs');
const peer='5574990000101',jid=peer+'@s.whatsapp.net';
const config={peer,signature:'Teste — Henrique'};
const message=(id,remoteJid=jid)=>({
  key:{id,remoteJid},messageTimestamp:Math.floor(Date.now()/1000),message:{conversation:'Olá!'}
});
async function fixture(){
  const sent=[],ev=new EventEmitter();
  const sock={ev,end(){},async logout(){this.loggedOut=true},async sendMessage(to,content){
    sent.push({to,content});return {key:{id:'resposta'}};
  }};
  const qr=channel({dir:'mock-only',prepare:async()=>()=>({sock,saveCreds:async()=>{}})});
  await qr.request('/configure',config);
  return {sock,sent,ev,qr,request:qr.request};
}
test('Painel local exige autenticação e exibe QR PNG sem webhook público',async t=>{
  const {ev,qr}=await fixture();
  const {panel,access}=create({qr});
  await new Promise(resolve=>panel.listen(0,'127.0.0.1',resolve));
  t.after(()=>panel.close());
  const origin='http://127.0.0.1:'+panel.address().port;
  assert.match(await (await fetch(origin)).text(),/Baileys/);
  const api=key=>fetch(origin+'/state',{method:'POST',headers:{origin,authorization:'Bearer '+key},body:'{}'});
  assert.equal((await api('outra')).status,403);
  ev.emit('connection.update',{qr:'apenas-teste'});
  for(let i=0;i<40&&!(await qr.request('/state')).qr;i++)await wait(25);
  const state=await(await api(access)).json();
  assert.match(state.qr,/^data:image\/png;base64,/);
  ev.emit('connection.update',{connection:'open'});
  assert.equal((await qr.request('/state')).qr,null);
});
test('Filtra número, grupos, histórico, eco, duplicatas e reconhece LID com número alternativo',async()=>{
  const {ev,request}=await fixture();
  ev.emit('connection.update',{connection:'open'});
  ev.emit('messages.upsert',{type:'append',messages:[message('historico')]});
  const echo=message('eco');echo.key.fromMe=true;
  const lid=message('lid','12345@lid');lid.key.remoteJidAlt=jid;
  const old=message('antiga');old.messageTimestamp-=600;
  ev.emit('messages.upsert',{type:'notify',messages:[old,echo,message('outro','555551234567@s.whatsapp.net'),message('grupo','123@g.us'),message('ok'),message('ok'),lid]});
  assert.deepEqual((await request('/state')).messages.map(m=>m.id),['ok','lid']);
});
test('Exige atribuição, fixa destino, assina uma vez, acompanha entrega e desvincula',async()=>{
  const {ev,sock,request,sent}=await fixture();
  ev.emit('connection.update',{connection:'open'});
  const data={text:'Resposta',requestId:crypto.randomUUID(),to:'outro'};
  await assert.rejects(request('/claim'));
  ev.emit('messages.upsert',{type:'notify',messages:[message('ok')]});
  await assert.rejects(request('/send',data));
  await request('/claim');
  await request('/send',data);
  await assert.rejects(request('/send',data));
  assert.equal(sent.length,1);assert.equal(sent[0].to,jid);
  assert.equal(sent[0].content.text,config.signature+'\n\nResposta');
  ev.emit('messages.update',[{key:{id:'resposta',fromMe:true},update:{status:3}}]);
  assert.equal((await request('/state')).messages.at(-1).status,3);
  const cleared=await request('/disconnect');
  assert.ok(sock.loggedOut);assert.equal(cleared.phase,'idle');assert.equal(cleared.messages.length,0);
  ev.emit('messages.upsert',{type:'notify',messages:[message('stale')]});
  assert.equal((await request('/state')).messages.length,0);
});
test('Retém reenvio após resultado incerto e não reconecta após logout',async()=>{
  const {ev,sock,request}=await fixture();
  ev.emit('connection.update',{connection:'open'});
  ev.emit('messages.upsert',{type:'notify',messages:[message('entrada')]});
  await request('/claim');
  sock.sendMessage=async()=>{throw Error('rede')};
  await assert.rejects(request('/send',{requestId:crypto.randomUUID(),text:'Teste'}));
  assert.equal((await request('/state')).canSend,false);
  ev.emit('connection.update',{connection:'close',lastDisconnect:{error:{output:{statusCode:401}}}});
  assert.equal((await request('/state')).phase,'expired');
});
