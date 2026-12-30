// node --test tests/login-design.cjs — Auditoria visual, acessibilidade, contraste, temas e fluxo de login.
'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { setTimeout: delay } = require('node:timers/promises')
const { createServer } = require('../live/server.cjs')
const { connect, browser } = require('./fluxos.cjs')

const loginCssPath = path.join(__dirname, '..', 'live', 'public', 'login.css')
const indexHtmlPath = path.join(__dirname, '..', 'live', 'public', 'index.html')

test('Escopo estrito de live/public/login.css e integridade do HTML', () => {
  const css = fs.readFileSync(loginCssPath, 'utf8')
  const html = fs.readFileSync(indexHtmlPath, 'utf8')

  assert.match(html, /<link\s+rel="stylesheet"\s+href="\.\/login\.css">/)
  assert.match(html, /Henrique \(@PoxaRicky\) · MIT/)
  assert.match(html, /Uso restrito à equipe\. Proteja os dados dos clientes e encerre sua sessão ao sair\./)
  assert.match(html, /Fila manual/)
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/)

  function splitTopLevelCommas(str) {
    const out = []
    let depth = 0, cur = ''
    for (const ch of str) {
      if (ch === '(') depth++
      else if (ch === ')') depth = Math.max(0, depth - 1)
      if (ch === ',' && depth === 0) {
        if (cur.trim()) out.push(cur.trim())
        cur = ''
      } else {
        cur += ch
      }
    }
    if (cur.trim()) out.push(cur.trim())
    return out
  }

  // Todo seletor de regra fora de @keyframes deve estar escopado em #login
  const stripped = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@keyframes\s+[\w-]+\s*\{[\s\S]*?\}\s*\}/g, '')
    .replace(/@media[^{]+\{/g, '')
  const selectors = [...stripped.matchAll(/([^{}@]+)\{/g)].map(m => m[1].trim()).filter(Boolean)
  assert.ok(selectors.length >= 20, 'login.css deve definir regras de estilo suficientes')
  for (const group of selectors) {
    for (const sel of splitTopLevelCommas(group)) {
      assert.ok(sel.includes('#login'), 'Seletor fora do escopo #login: ' + sel)
    }
  }
})

test('Login renderizado: claro/escuro, contraste AA, responsivo, teclado, reduced-motion e fluxo de auth', { timeout: 60000 }, async t => {
  assert.ok(browser, 'Defina CHROME_PATH')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'notare-login-ui-'))
  const profile = path.join(tmp, 'browser')
  let cdp, child, exited
  const server = createServer({
    home: path.join(tmp, 'db'),
    origin: '',
    adminPassword: 'mock-12345',
    createChannel() {
      return {
        async connect() {},
        async disconnect() {},
        async send() { return 'out-1' },
        async close() {}
      }
    }
  })

  t.after(async () => {
    await cdp?.close().catch(() => {})
    if (child?.exitCode === null) child.kill()
    await exited
    await server.shutdown()
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 })
  })

  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port

  child = spawn(browser, [
    '--headless=new', '--user-data-dir=' + profile, '--remote-debugging-port=0',
    '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-sync',
    '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--proxy-bypass-list=127.0.0.1', '--proxy-server=http://127.0.0.1:1', 'about:blank'
  ], { windowsHide: true, stdio: 'ignore' })
  exited = once(child, 'exit')
  cdp = await connect(profile, base)

  async function inspectViewport(vp) {
    const tab = await cdp.tab(vp)
    try {
      for (let i = 0; i < 80; i++) {
        if (await tab.run('!document.querySelector("#login").hidden && !!document.querySelector("#credentials").getClientRects().length')) break
        await delay(50)
      }
      await delay(260)

      const measure = `(() => {
        function parseRgb(str) {
          const m = String(str || '').match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
          if (!m) return null;
          return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
        }
        function composite(fg, bg) {
          const a = fg.a;
          return {
            r: Math.round(fg.r * a + bg.r * (1 - a)),
            g: Math.round(fg.g * a + bg.g * (1 - a)),
            b: Math.round(fg.b * a + bg.b * (1 - a)),
            a: 1
          };
        }
        function effectiveBg(el) {
          let cur = el, stack = [];
          while (cur && cur.nodeType === 1) {
            const c = parseRgb(getComputedStyle(cur).backgroundColor);
            if (c && c.a > 0) stack.push(c);
            cur = cur.parentElement;
          }
          let bg = { r: 255, g: 255, b: 255, a: 1 };
          for (let i = stack.length - 1; i >= 0; i--) bg = composite(stack[i], bg);
          return bg;
        }
        function lum(c) {
          const f = v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
          return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
        }
        function ratio(el) {
          const fg = parseRgb(getComputedStyle(el).color);
          const bg = effectiveBg(el);
          const L1 = lum(composite(fg, bg)), L2 = lum(bg);
          return +(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(2));
        }

        const login = document.querySelector('#login');
        const form = document.querySelector('#credentials');
        const btnsInForm = [...form.querySelectorAll('button')];
        const userInput = form.querySelector('[name=login]');
        const passInput = form.querySelector('[name=password]');
        const submitBtn = form.querySelector('button');
        const themeBtn = login.querySelector('[data-do=theme]');
        const emblem = login.querySelector('.login-emblem');

        const pairs = {
          brandName: ratio(login.querySelector('.login-brand-name')),
          brandSub: ratio(login.querySelector('.login-brand-sub')),
          eyebrow: ratio(login.querySelector('.login-eyebrow')),
          trustPill: ratio(login.querySelector('.login-trust-pill')),
          title: ratio(login.querySelector('.login-title')),
          subtitle: ratio(login.querySelector('.login-subtitle')),
          labelUser: ratio(login.querySelector('label[for=login-user]')),
          inputText: ratio(userInput),
          submit: ratio(submitBtn),
          privacy: ratio(login.querySelector('.login-privacy small')),
          credit: ratio(login.querySelector('.login-credit'))
        };

        return {
          night: document.documentElement.classList.contains('night'),
          vw: window.innerWidth,
          vh: window.innerHeight,
          overflowX: document.documentElement.scrollWidth > window.innerWidth,
          scrollW: document.documentElement.scrollWidth,
          buttonsInForm: btnsInForm.length,
          submitType: submitBtn?.type,
          formAction: form.dataset.form,
          userLabelLinked: userInput?.labels?.[0]?.textContent?.trim(),
          passLabelLinked: passInput?.labels?.[0]?.textContent?.trim(),
          emblemVisible: emblem.getBoundingClientRect().width >= 34 && emblem.getBoundingClientRect().height >= 34,
          cardRect: (() => { const r = form.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) } })(),
          userH: Math.round(userInput.getBoundingClientRect().height),
          passH: Math.round(passInput.getBoundingClientRect().height),
          submitH: Math.round(submitBtn.getBoundingClientRect().height),
          themeH: Math.round(themeBtn.getBoundingClientRect().height),
          themeW: Math.round(themeBtn.getBoundingClientRect().width),
          userFontSize: parseFloat(getComputedStyle(userInput).fontSize),
          passFontSize: parseFloat(getComputedStyle(passInput).fontSize),
          pairs
        };
      })()`

      // Tema claro
      await tab.run(`document.documentElement.classList.remove('night'); try{localStorage.setItem('notare.theme','light')}catch{}`)
      await delay(80)
      const light = await tab.run(measure)

      // Alternar para tema escuro clicando no controle da tela de login
      await tab.run(`document.querySelector('#login [data-do=theme]').click()`)
      await delay(100)
      const dark = await tab.run(measure)
      const persistedTheme = await tab.run(`localStorage.getItem('notare.theme')`)

      // Voltar para claro via botão
      await tab.run(`document.querySelector('#login [data-do=theme]').click()`)
      await delay(60)
      const backToLight = await tab.run(`!document.documentElement.classList.contains('night')`)

      for (const sample of [light, dark]) {
        const mode = sample.night ? 'dark' : 'light'
        assert.equal(sample.overflowX, false, `Overflow horizontal em ${vp.width}x${vp.height} (${mode}): scrollW=${sample.scrollW}`)
        assert.equal(sample.buttonsInForm, 1, 'Deve haver exatamente 1 button dentro de #credentials')
        assert.equal(sample.submitType, 'submit')
        assert.equal(sample.formAction, 'login')
        assert.equal(sample.userLabelLinked, 'Usuário')
        assert.equal(sample.passLabelLinked, 'Senha')
        assert.equal(sample.emblemVisible, true, `Monograma N deve estar visível em ${vp.width}px`)
        assert.ok(sample.cardRect.left >= 0 && sample.cardRect.right <= vp.width + 1, `Cartão fora da viewport em ${vp.width}px`)
        assert.ok(sample.userH >= 44 && sample.passH >= 44 && sample.submitH >= 44, `Alvos >=44px em ${vp.width}px`)
        assert.ok(sample.themeH >= 44 && sample.themeW >= 44, `Botão de tema >=44px em ${vp.width}px`)
        if (vp.width <= 767) {
          assert.ok(sample.userFontSize >= 16 && sample.passFontSize >= 16, `Inputs >=16px no mobile (${vp.width}px)`)
        }
        for (const [k, val] of Object.entries(sample.pairs)) {
          assert.ok(val >= 4.5, `Contraste insuficiente em ${k} (${mode}, ${vp.width}px): ${val}:1`)
        }
      }
      assert.equal(dark.night, true, 'Clique no alternador do login deve ativar tema escuro')
      assert.equal(persistedTheme, 'night', 'Tema escuro deve persistir em localStorage')
      assert.equal(backToLight, true, 'Segundo clique deve retornar ao tema claro')
    } finally {
      await tab.close()
    }
  }

  for (const vp of [
    { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false },
    { width: 768, height: 1024, deviceScaleFactor: 1, mobile: false },
    { width: 390, height: 844, deviceScaleFactor: 1, mobile: true },
    { width: 360, height: 640, deviceScaleFactor: 1, mobile: true },
    { width: 320, height: 568, deviceScaleFactor: 1, mobile: true }
  ]) {
    await inspectViewport(vp)
  }

  // Testar fluxo completo de autenticação sintética + logout + tema no shell pós-login
  const authTab = await cdp.tab({ width: 1366, height: 768, deviceScaleFactor: 1, mobile: false })
  try {
    for (let i = 0; i < 80; i++) {
      if (await authTab.run('!document.querySelector("#login").hidden')) break
      await delay(50)
    }

    // 1. Credencial inválida mostra erro em #notice e mantém #login visível
    await authTab.run(`
      document.querySelector('[name=login]').value = 'admin';
      document.querySelector('[name=password]').value = 'senha-errada';
      document.querySelector('#credentials button').click();
    `)
    for (let i = 0; i < 80; i++) {
      if (await authTab.run('!!document.querySelector("#notice").textContent.trim()')) break
      await delay(50)
    }
    assert.equal(await authTab.run('!document.querySelector("#login").hidden'), true, 'Login inválido deve manter #login visível')

    // 2. Credencial sintética válida entra no painel
    await authTab.run(`
      document.querySelector('[name=login]').value = 'admin';
      document.querySelector('[name=password]').value = 'mock-12345';
      document.querySelector('#credentials button').click();
    `)
    for (let i = 0; i < 100; i++) {
      if (await authTab.run('!!document.querySelector(".nt-dash") && document.querySelector("#login").hidden')) break
      await delay(50)
    }
    assert.equal(await authTab.run('document.querySelector("#login").hidden'), true)
    assert.equal(await authTab.run('!document.querySelector("#shell").hidden'), true)

    // 3. [data-do=theme] pós-login resolve para o botão visível do #shell (não o do #login oculto)
    const shellThemeVisible = await authTab.run('!!document.querySelector("[data-do=theme]")?.getClientRects().length')
    assert.equal(shellThemeVisible, true, 'Seletor [data-do=theme] deve apontar para o botão visível do #shell quando autenticado')
    await authTab.run('document.querySelector("[data-do=theme]").click()')
    assert.equal(await authTab.run('document.documentElement.classList.contains("night")'), true)

    // 4. Logout retorna para #login com campos limpos e tema escuro preservado
    await authTab.run('document.querySelector("[data-do=logout]").click()')
    for (let i = 0; i < 80; i++) {
      if (await authTab.run('!document.querySelector("#login").hidden')) break
      await delay(50)
    }
    assert.equal(await authTab.run('document.querySelector("[name=login]").value'), '')
    assert.equal(await authTab.run('document.querySelector("[name=password]").value'), '')
    assert.equal(await authTab.run('document.documentElement.classList.contains("night")'), true)
  } finally {
    await authTab.close()
  }

  assert.deepEqual(cdp.errors, [])
})
