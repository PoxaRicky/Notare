// node Notare/tests/mobile.cjs (Node 22+, Chrome ou Edge local)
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

async function connect(profile) {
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
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.text);
    if (method === 'Network.requestWillBeSent' && /^(https?|wss?):/.test(params.request.url))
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
  async function tab(width, height) {
    const {targetId} = await call('Target.createTarget', {url:'about:blank', width:1600, height:950, newWindow:true});
    const {sessionId} = await call('Target.attachToTarget', {targetId, flatten:true});
    const send = (method, params) => call(method, params, sessionId);
    await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor:1, mobile:width < 960});
    await send('Network.enable');
    await send('Network.setBlockedURLs', {urls:['http:*','https:*','ws:*','wss:*']});
    await send('Runtime.enable');
    await send('Page.navigate', {url});
    async function evaluate(expression) {
      const {result, exceptionDetails} = await send('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true});
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
      return result.value;
    }
    for (let i = 0; i < 100; i++) {
      if (await evaluate('document.readyState === "complete" && !!document.querySelector("#app-main")')) {
        await evaluate('(' + setup.toString() + ')()');
        return {run:evaluate, send, close:() => call('Target.closeTarget', {targetId})};
      }
      await delay(50);
    }
    throw Error('Interface não carregou');
  }
  return {tab, errors, close:() => call('Browser.close').finally(() => socket.close())};
}

// Estas funções rodam no contexto da página, sem chamar APIs internas do app.
function setup() {
  const all = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length);
  const get = s => {
    const e = all(s)[0];
    if (!e) throw Error('Elemento ausente: ' + s);
    return e;
  };
  function click(s) {
    const e = get(s);
    e.focus();
    e.click();
  }
  function navigate(s) {
    if (all('#btn-mobile-menu').length && !document.querySelector('#main-nav').classList.contains('open'))
      click('#btn-mobile-menu');
    if (!all('#main-nav ' + s).length) click('.extra-toggle');
    click('#main-nav ' + s);
  }
  function box(e) {
    const r = e.getBoundingClientRect();
    let top = 0, bottom = innerHeight, left = 0, right = innerWidth;
    for (let p = e.parentElement; p; p = p.parentElement) {
      const b = p.getBoundingClientRect(), css = getComputedStyle(p);
      if (css.overflowY !== 'visible') {
        top = Math.max(top, b.top);
        bottom = Math.min(bottom, b.bottom);
      }
      if (css.overflowX !== 'visible') {
        left = Math.max(left, b.left);
        right = Math.min(right, b.right);
      }
    }
    const css = getComputedStyle(e);
    const useful = Math.min(bottom,r.bottom - parseFloat(css.paddingBottom)) -
                   Math.max(top,r.top + parseFloat(css.paddingTop));
    return {useful:Math.max(0,Math.floor(useful)), h:Math.round(r.height), bottom:Math.round(r.bottom),
      full:r.top >= top-1 && r.bottom <= bottom+1 && r.left >= left-1 && r.right <= right+1 &&
           r.width > 0 && r.height > 0 && css.visibility === 'visible'};
  }
  function layout(action) {
    const messages = box(get('#chat-messages-scroll'));
    const composer = ['.chat-pane .composer','#composer-textarea','[data-action=send-composer]']
      .map(s => box(get(s)));
    const control = all('.chat-pane [data-action=' + action + ']').map(box).find(b => b.full);
    return {messages,composer,control};
  }
  function contrast(selector) {
    function luminance(color) {
      const rgb = color.match(/[\d.]+/g).map(Number);
      if (rgb.length !== 3) throw Error('Cor não opaca: ' + color);
      const [r,g,b] = rgb.map(v => v/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
      return .2126*r + .7152*g + .0722*b;
    }
    return all(selector).map(e => {
      const css = getComputedStyle(e);
      const a = luminance(css.color), b = luminance(css.backgroundColor);
      return {text:e.innerText.trim(), ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
    });
  }
  function overflow(selector) {
    get(selector);
    return Math.max(...all(selector).map(e => Math.max(e.scrollWidth-e.clientWidth,
      e.getBoundingClientRect().right-innerWidth, -e.getBoundingClientRect().left)));
  }
  Object.assign(window, {all,get,click,navigate,layout,contrast,overflow});
}

let total = 0, failed = 0;
function check(name, ok, evidence) {
  total++;
  if (!ok) failed++;
  console.log(ok ? 'OK' : 'FALHA', name, JSON.stringify(evidence));
}

async function suite({run,send}, w,h) {
  const mobile = w < 960;
  async function key(key, shift=false) {
    const code = {Escape:27, Tab:9, Enter:13}[key];
    for (const type of ['keyDown','keyUp'])
      await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code,modifiers:shift?8:0,
        text:key==='Enter' && type==='keyDown' ? '\r' : ''});
  }
  async function group(name, fn) {
    try { await fn(); }
    catch (e) { check(name,false,e.message.split('\n')[0]); }
  }
  const size = await run('[innerWidth,innerHeight]');
  check('Viewport', size[0]===w && size[1]===h, size);

  if (mobile) await group('Menu', async () => {
    await run('get("#btn-mobile-menu").focus()');
    let stops = 0;
    for (let i=0;i<13;i++) {
      await key('Tab');
      if (await run('!!document.activeElement.closest("#main-nav")')) stops++;
    }
    check('Tab dentro do menu fechado', stops===0, stops);
    await run('click("#btn-mobile-menu")');
    await delay(300);
    const open = await run('get("#main-nav").classList.contains("open")');
    await key('Escape');
    await delay(300);
    const closed = await run('!document.querySelector("#main-nav").classList.contains("open")');
    const restored = await run('document.activeElement.id');
    check('Escape do menu e retorno de foco',open && closed && restored==='btn-mobile-menu',{open,closed,restored});
    if (!closed) await run('click("#btn-mobile-menu")');
  });

  await group('Foco', async () => {
    await run('get("#composer-textarea").focus()');
    await key('Tab');
    await key('Tab',true);
    const ring = await run('(()=>{const e=document.activeElement,c=getComputedStyle(e);return [e.id,e.matches(":focus-visible"),c.outlineStyle,c.outlineWidth]})()');
    check('Foco visível no compositor',ring[0]==='composer-textarea' && ring[1] && ring[2]!=='none' && parseFloat(ring[3])>=2,ring);
  });

  for (const [id,action] of [[1,'open-transfer-modal'],[3,'accept-transfer'],[4,'claim-conv']]) {
    await group('Conversa '+id, async () => {
      if (mobile) await run('click("[data-pane=list]")');
      await run('click("[data-action=select-conv][data-conv-id=conv_'+id+']")');
      const {messages,composer,control} = await run('layout("'+action+'")');
      check('conv_'+id+' mensagens úteis ≥200 px',messages.useful>=200,messages.useful);
      check('conv_'+id+' compositor integral',composer.every(b=>b.full),composer.map(b=>b.bottom));
      check(action,control && (!mobile || control.h>=44),control?.h || 'inacessível');
    });
  }

  await group('Modal do núcleo', async () => {
    // Usar Transferir, disponível mesmo quando o selo de demonstração está recolhido.
    if (mobile) await run('click("[data-pane=list]")');
    await run('click("[data-action=select-conv][data-conv-id=conv_1]"); get("[data-action=open-transfer-modal]").focus()');
    await key('Enter');
    await run('get("#transfer-form")');
    const inside = '!!document.activeElement.closest("#modal-root")';
    const initial = await run(inside);
    let trapped = true;
    for (const shift of [false,true]) for (let n=0;n<8;n++) {
      await key('Tab',shift);
      if (!await run(inside)) trapped = false;
    }
    await key('Escape');
    const restored = await run('!all("#modal-root").length && document.activeElement.dataset.action==="open-transfer-modal"');
    check('Modal com foco inicial, Tab e retorno',initial && trapped && restored,{initial,trapped,restored});
  });

  await group('Filtro', async () => {
    if (mobile) await run('click("[data-pane=list]")');
    await run('get("[data-action=inbox-filter][data-filter=mine]").focus()');
    await key('Enter');
    await run('get("[data-action=inbox-filter][data-filter=mine].active")');
    const filter = await run('document.activeElement.dataset.filter || document.activeElement.tagName');
    check('Foco após filtrar',filter==='mine',filter);
  });

  for (const [view,selector] of [['team','.team-layout'],['supervision','.page-view, .grid-2, .grid-3']]) {
    await group(view, async () => {
      await run('navigate("[data-view='+view+']")');
      const px = await run('overflow("'+selector+'")');
      check('Excesso horizontal '+view,px<=1,px);
    });
  }

  async function colors(selector) {
    await delay(220);
    const buttons = await run('contrast("'+selector+'")');
    check(selector+' ≥7:1',buttons.length>0 && buttons.every(b=>b.ratio>=7),
      buttons.map(b=>b.text+' '+b.ratio.toFixed(2)));
  }
  for (const action of ['open-new-modal','open-detail']) {
    await group('Pedidos '+action,async () => {
      if (!await run('!!document.querySelector("dialog.notare-panel[open]")'))
        await run('navigate("[data-module=Pedidos]")');
      if (action==='open-new-modal') await colors('.np-btn-invert');
      await run('click(".np-app [data-action='+action+']"); get("dialog.np-dialog[open]")');
      await colors('dialog.np-dialog[open] .np-btn-primary');
      if (action==='open-detail') await group('Checklist',async () => {
        await run('click(".np-tab[data-tab=checklist]")');
        await colors('dialog.np-dialog[open] .np-btn-primary');
      });
      await key('Escape');
      await delay(100);
      const state = await run('({outer:!!document.querySelector("dialog.notare-panel[open]"),inner:!!document.querySelector("dialog.np-dialog[open]"),focus:document.activeElement.dataset.action})');
      check('Escape interno '+action,state.outer && !state.inner,state);
      check('Retorno de foco '+action,state.focus===action,state.focus || 'sem gatilho');
    });
  }
}

async function main() {
  assert.ok(browser, 'Defina CHROME_PATH para um navegador Chromium instalado');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'notare-mobile-'));
  const child = spawn(browser, ['--headless=new','--user-data-dir=' + profile,
    '--remote-debugging-port=0','--no-first-run','--no-default-browser-check',
    '--disable-background-networking','--disable-sync','--disable-extensions',
    '--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND',
    '--proxy-server=http://127.0.0.1:1','about:blank'], {windowsHide:true, stdio:'ignore'});
  const exited = once(child, 'exit');
  let cdp;
  try {
    cdp = await connect(profile);
    for (const [w,h] of [[320,568],[360,640],[1366,768]]) {
      console.log(w + 'x' + h);
      const page = await cdp.tab(w,h);
      try { await suite(page, w,h); }
      finally {
        await page.run('localStorage.clear()');
        await page.close();
      }
    }
    check('Erros JS e rede externa', !cdp.errors.length, cdp.errors);
    console.log(total - failed + '/' + total + ' verificações aprovadas');
    if (failed) process.exitCode = 1;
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
main().catch(error => { console.error(error); process.exitCode = 1; });
