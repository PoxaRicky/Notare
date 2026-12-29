// node Notare/tests/fluxos.cjs (Node 22+, Chrome ou Edge local)
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { pathToFileURL } = require('node:url');
const { setTimeout: delay } = require('node:timers/promises');
const assert = require('node:assert/strict');

const url = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const browser = [process.env.CHROME_PATH,
  process.env.ProgramFiles + '/Google/Chrome/Application/chrome.exe',
  process.env['ProgramFiles(x86)'] + '/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));

async function connect(profile,local='') {
  const file = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !fs.existsSync(file); i++) await delay(100);
  const [port, endpoint] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  const socket = new WebSocket('ws://127.0.0.1:' + port + endpoint);
  await once(socket, 'open', { signal: AbortSignal.timeout(10000) });
  const pending = new Map();
  const errors = [];
  let seq = 0;
  socket.onmessage = event => {
    const {id, result, error, method, params} = JSON.parse(event.data);
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
    if (method === 'Network.requestWillBeSent' && /^(https?|wss?):/.test(params.request.url) &&
        (!local||new URL(params.request.url).origin!==new URL(local).origin))
      errors.push('Tentativa de conexão externa');
    pending.get(id)?.(result, error);
  };
  function call(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++seq;
      const timeout = setTimeout(() => reject(Error('Tempo excedido em ' + method)), 10000);
      pending.set(id, (result, error) => {
        clearTimeout(timeout);
        pending.delete(id);
        if (error) reject(Error(error.message));
        else resolve(result);
      });
      socket.send(JSON.stringify({id, method, params, sessionId}));
    });
  }
  async function tab(viewport) {
    const {targetId} = await call('Target.createTarget', {url:'about:blank', width:1600, height:950, newWindow:true});
    const {sessionId} = await call('Target.attachToTarget', {targetId, flatten:true});
    const send = (method, params) => call(method, params, sessionId);
    await send('Network.enable');
    await send('Network.setBlockedURLs', {urls:local?['https:*','ws:*','wss:*']:['http:*','https:*','ws:*','wss:*']});
    await send('Runtime.enable');
    if (viewport) await send('Emulation.setDeviceMetricsOverride',viewport);
    await send('Page.navigate', {url:local||url});
    async function evaluate(expression) {
      const {result, exceptionDetails} = await send('Runtime.evaluate', {expression, returnByValue:true});
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
      return result.value;
    }
    for (let i = 0; i < 240; i++) {
      if (local && await evaluate('document.readyState === "complete" && !!document.querySelector("#credentials")')) return {run:evaluate,close:()=>call('Target.closeTarget',{targetId})};
      if (!local && await evaluate('document.readyState === "complete" && !!document.querySelector("#app-main")')) {
        await evaluate('(' + setup.toString() + ')()');
        return {run:evaluate, close:() => call('Target.closeTarget', {targetId})};
      }
      await delay(50);
    }
    throw Error('Interface não carregou: '+await evaluate('document.title'));
  }
  return {tab, errors, close:() => call('Browser.close').finally(() => socket.close())};
}

// Executado na página. Os fluxos usam os controles da interface. O armazenamento
// serve para conferir os efeitos e é limpo apenas entre cenários no perfil isolado.
function setup() {
  const get = selector => {
    const el = [...document.querySelectorAll(selector)].find(e => e.getClientRects().length);
    if (!el) throw Error('Controle ausente ou oculto ' + selector);
    return el;
  };
  const click = selector => {
    const el = get(selector);
    if (el.disabled) throw Error('Controle desabilitado ' + selector);
    el.click();
  };
  const action = (name, suffix = '') => click('[data-action="' + name + '"]' + suffix);
  const input = (selector, value) => {
    const el = get(selector);
    el.value = value;
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', {bubbles:true}));
  };
  const profile = id => {
    click('#btn-profile-trigger');
    click('#profile-menu [data-user-id="' + id + '"]');
  };
  const state = () => window.NotareStore.load();
  const conv = () => state().conversations.find(c => c.id === 'conv_1');
  const draft = value => input('#composer-textarea', value);
  const transfer = (id, summary) => {
    action('open-transfer-modal');
    input('#tr-user', id);
    input('#tr-summary', summary);
    click('[form="transfer-form"]');
  };
  Object.assign(window, {get, click, action, input, profile, state, conv, draft, transfer,
    nav: view => {
      const selector='#main-nav [data-view="' + view + '"]';
      if (!document.querySelector(selector).getClientRects().length) click('.extra-toggle');
      click(selector);
    },
    count: () => state().metrics.whatsappEventsSent,
    sendText: text => { draft(text); action('send-composer'); }});
}

const cases = {
  async 'Créditos, autor do GitHub, privacidade e instruções do QR'(run) {
    await run('click(".extra-toggle");click("[data-info=creditos]")');
    assert.equal(await run('get(".author-card a").href'),'https://github.com/PoxaRicky');
    assert.match(await run('get(".author-card").innerText'),/autor/i);
    await run('click("[data-page=privacidade]")');
    assert.match(await run('get(".info-content").innerText'),/privacidade/i);
    await run('click("[data-page=canal]")');
    assert.match(await run('get(".info-content").innerText'),/Aparelhos conectados/);
    assert.equal(await run('get(".inst-primary").href'),'http://127.0.0.1:3977/');
    await run('click(".info-close")');
  },
  async 'Ambiente fictício e seis contas individuais'(run) {
    assert.match(await run('get(".strip-demo").innerText'), /fictícios/i);
    const {users, globalUnlock, conversations} = await run('state()');
    assert.equal(new Set(users.map(u => u.id)).size, 6);
    assert.equal(users.length, 6);
    assert.ok(users.every(u => u.active && u.email.endsWith('@notare-demo.local')));
    assert.ok(conversations.length && conversations.every(c => /^\+55 \(74\) 99000-01\d\d$/.test(c.phone)));
    assert.equal(globalUnlock.active, false);
  },
  async 'Atendimento compacto, fila, ficha e retorno à conversa'(run) {
    await run('action("inbox-filter","[data-filter=queue]")');
    assert.equal(await run('document.querySelectorAll(".conv-item").length'),2);
    await run('click(".conv-item"); action("claim-conv")');
    assert.equal(await run('get(".waiting-count").textContent'),'1');
    await run('action("inbox-filter","[data-filter=mine]"); click(".sheet-toggle")');
    assert.equal(await run('!!get("#inbox-pane-sheet") && !document.querySelector(".chat-pane").offsetWidth'),true);
    await run('click(".sheet-close"); click("#toggle-mode"); click("#show-chat-more")');
    assert.equal(await run('!!get("[data-action=open-close-modal]") && document.documentElement.classList.contains("night")'),true);
    await run('click("#show-chat-more"); click("#toggle-mode"); click(".filter-pills > .compact-icon"); action("inbox-filter","[data-filter=protesto]")');
    assert.equal(await run('get(".pane-title").textContent'),'Protesto');
  },
  async 'Autoria de texto, PDF e identificação anterior ao áudio'(run) {
    const before = await run('count()');
    const signature = await run('state().users.find(u=>u.id==="henrique").signature');
    assert.ok((await run('get(".composer-sender-strip").innerText')).includes(signature));
    await run('sendText("Texto fictício"); draft("Legenda fictícia"); action("send-sim-attachment"); action("send-sim-audio")');
    const messages = await run('conv().messages.slice(-4)');
    assert.equal(await run('count()'), before + 4);
    assert.ok(messages.every(m => m.kind === 'whatsapp_out' && m.senderId === 'henrique' && m.signature === signature));
    assert.equal(messages[0].text, 'Texto fictício');
    assert.equal(messages[1].attachment.type, 'pdf');
    assert.equal(messages[1].text, 'Legenda fictícia');
    assert.ok(messages[2].autoPreAudioId && messages[2].text.includes(signature) && messages[3].isAudio);
    assert.deepEqual(await run('[...document.querySelectorAll(".msg-signature")].slice(-4).map(e=>e.innerText)'), Array(4).fill(signature));
  },
  async 'Falha de assinatura retém envio e preserva rascunho'(run) {
    const before = await run('[count(),conv().messages.length]');
    await run('click("#show-chat-more"); action("toggle-sig-fail"); sendText("Reter teste")');
    assert.deepEqual(await run('[count(),conv().messages.length]'), before);
    assert.equal(await run('get("#composer-textarea").value'), 'Reter teste');
    assert.equal(await run('state().auditLog[0].type'), 'falha');
  },
  async 'Nota, chat de setor e mensagem direta ficam internos'(run) {
    const before = await run('count()');
    await run('action("composer-mode","[data-mode=note]"); sendText("Nota fictícia")');
    const note = await run('conv().messages.at(-1)');
    assert.equal(note.kind, 'internal_note');
    assert.equal(note.text, 'Nota fictícia');
    assert.equal(note.senderId, 'henrique');
    await run('nav("team"); action("select-team-channel","[data-channel-id=ch_notas]")');
    for (const type of ['sector','dm']) {
      if (type === 'dm') await run('action("open-team-dm","[data-user-id=mariana]")');
      const channel = await run('input("#team-msg-input","Teste ' + type + '"); click("#team-chat-form button[type=submit]"); state().teamChannels.find(c=>c.id===state().selectedTeamChannelId)');
      assert.equal(channel.type, type);
      assert.equal(channel.messages.at(-1).senderId, 'henrique');
      assert.equal(channel.messages.at(-1).text, 'Teste ' + type);
      if (type === 'dm') assert.deepEqual(channel.members.sort(), ['henrique','mariana']);
    }
    assert.equal(await run('count()'), before);
    assert.equal(await run('conv().messages.at(-1).id'), note.id);
  },
  async 'Transferência exige resumo e especialidade compatível'(run) {
    await run('transfer("mariana","x")');
    assert.ok(!await run('conv().pendingTransfer'));
    await run('input("#tr-user","beatriz"); input("#tr-summary","Resumo fictício"); click("[form=transfer-form]")');
    assert.ok(!await run('conv().pendingTransfer'));
    assert.equal(await run('conv().ownerId'), 'henrique');
    assert.match(await run('get("#toast-root").innerText'), /acesso à fila/);
  },
  async 'Aceite troca autoria e bloqueia rascunho do perfil anterior'(run) {
    const before = await run('count()');
    await run('draft("Antigo"); transfer("mariana","Resumo fictício")');
    assert.deepEqual(await run('[conv().ownerId,conv().pendingTransfer.toUserId]'), ['henrique','mariana']);
    await run('profile("mariana"); action("accept-transfer","[data-conv-id=conv_1]")');
    assert.equal(await run('get("#composer-textarea").value'), '');
    await run('sendText("Nova responsável")');
    assert.deepEqual(await run('[conv().ownerId,conv().pendingTransfer,conv().messages.at(-1).senderId,conv().messages.at(-1).signature]'),
      ['mariana',null,'mariana',await run('state().users.find(u=>u.id==="mariana").signature')]);
    await run('profile("henrique"); action("send-composer")');
    assert.equal(await run('count()'), before + 1);
    assert.equal(await run('state().auditLog[0].type'), 'seguranca');
  },
  async 'Perfil de Protesto tem filas limitadas e administração restrita'(run) {
    await run('profile("beatriz")');
    const ids = await run('[...document.querySelectorAll(".conv-item")].map(e=>e.dataset.convId)');
    assert.ok(ids.includes('conv_2') && !ids.includes('conv_1'));
    assert.ok((await run('state().conversations')).filter(c=>ids.includes(c.id)).every(c=>c.queueId==='protesto'));
    await run('nav("admin")');
    assert.match(await run('get("#app-main").innerText'), /Acesso restrito/);
    assert.equal(await run('document.querySelector("[data-action=confirm-global-unlock]")'), null);
  },
  async 'Liberação confirmada, autoria individual e reversão exata'(run) {
    const initial = await run('state().users');
    await run('nav("admin"); action("confirm-global-unlock")');
    assert.equal(await run('state().globalUnlock.active'), false);
    assert.match(await run('get("#modal-root").innerText'), /Administração.*Exportações/);
    await run('action("execute-global-unlock")');
    const {globalUnlock, users} = await run('state()');
    assert.ok(globalUnlock.active && Date.parse(globalUnlock.activatedAt) && globalUnlock.scope);
    assert.equal(globalUnlock.activatedBy, initial.find(u=>u.id==='henrique').name);
    for (const u of initial) {
      const current = users.find(v=>v.id===u.id);
      assert.deepEqual(globalUnlock.previousSnapshot[u.id], {permissions:u.permissions, specialties:u.specialties});
      assert.equal(current.signature, u.signature);
      assert.deepEqual(current.permissions, initial.find(v=>v.id==='henrique').permissions);
      assert.equal(current.specialties.length, 5);
    }
    await run('profile("beatriz"); nav("inbox"); action("select-conv","[data-conv-id=conv_4]"); action("claim-conv"); sendText("Teste de autorização")');
    const message = await run('state().conversations.find(c=>c.id==="conv_4").messages.at(-1)');
    assert.equal(message.senderId, 'beatriz');
    assert.equal(message.signature, initial.find(u=>u.id==='beatriz').signature);
    await run('profile("henrique"); nav("admin"); action("confirm-revert-unlock"); action("execute-revert-unlock")');
    assert.equal(await run('state().globalUnlock.active'), false);
    assert.deepEqual(await run('state().users'), initial);
  },
  async 'Terceiro perfil não vê mensagem direta aberta por outro usuário'(run) {
    await run('nav("team"); action("open-team-dm","[data-user-id=mariana]"); input("#team-msg-input","Privado fictício 123"); click("#team-chat-form button[type=submit]")');
    assert.match(await run('get("#app-main").innerText'), /Privado fictício 123/);
    await run('profile("beatriz")');
    assert.equal(await run('state().currentUserId'), 'beatriz');
    assert.equal(await run('get("#app-main").innerText.includes("Privado fictício 123")'), false,
      'Beatriz vê a mensagem direta entre Henrique e Mariana');
  },
  async 'Duas abas na mesma fila preservam a primeira atribuição'(run, browser) {
    await run('action("select-conv","[data-conv-id=conv_2]")');
    const other = await browser.tab();
    try {
      await other.run('profile("beatriz"); action("select-conv","[data-conv-id=conv_2]")');
      const owner = 'state().conversations.find(c=>c.id==="conv_2").ownerId';
      assert.equal(await run(owner), null);
      await run('action("claim-conv")');
      assert.equal(await run(owner), 'henrique');
      await other.run('document.querySelector("[data-action=claim-conv][data-conv-id=conv_2]")?.click()');
      assert.equal(await run(owner), 'henrique');
    } finally { await other.close(); }
  },
  async 'Outra aba com rascunho não pode enviar após aceite'(run, browser) {
    await run('draft("Rascunho da aba antiga")');
    const other = await browser.tab();
    try {
      await other.run('transfer("mariana","Resumo fictício"); profile("mariana"); action("accept-transfer","[data-conv-id=conv_1]")');
      assert.equal(await other.run('conv().ownerId'), 'mariana');
      const before = await other.run('count()');
      await run('document.querySelector("[data-action=send-composer]")?.click()');
      assert.deepEqual(await other.run('[conv().ownerId,count(),conv().messages.some(m=>m.text==="Rascunho da aba antiga")]'), ['mariana',before,false]);
    } finally { await other.close(); }
  }
};

async function main() {
  assert.ok(browser, 'Defina CHROME_PATH para um navegador Chromium instalado');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'notare-fluxos-'));
  const child = spawn(browser, ['--headless=new','--user-data-dir=' + profile,
    '--remote-debugging-port=0','--no-first-run','--no-default-browser-check',
    '--disable-background-networking','--disable-sync','--disable-extensions',
    '--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND',
    '--proxy-server=http://127.0.0.1:1','about:blank'], {windowsHide:true, stdio:'ignore'});
  const exited = once(child, 'exit');
  let cdp;
  try {
    cdp = await connect(profile);
    let passed = 0;
    for (const [name, test] of Object.entries(cases)) {
      const page = await cdp.tab();
      try {
        await test(page.run, cdp);
        assert.deepEqual(cdp.errors, []);
        console.log('OK', name);
        passed++;
      } catch (error) {
        console.error('FALHA', name, error.message);
        process.exitCode = 1;
      } finally {
        await page.run('localStorage.clear()');
        await page.close();
      }
    }
    console.log(passed + '/' + Object.keys(cases).length + ' cenários aprovados');
  } finally {
    if (cdp) await cdp.close().catch(() => {});
    if (child.exitCode === null) {
      const kill = setTimeout(() => child.kill(), 3000);
      await exited;
      clearTimeout(kill);
    }
    fs.rmSync(profile, {recursive:true, force:true, maxRetries:8, retryDelay:150});
  }
}
module.exports={connect,browser};
if(require.main===module)main().catch(error => { console.error(error); process.exitCode = 1; });
