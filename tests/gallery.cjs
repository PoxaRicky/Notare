// node --test tests/gallery.cjs — Validação unitária e UI sintética (Chrome/Edge local, sem rede externa).
// Autor: Henrique (@PoxaRicky) · MIT
'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const vm = require('node:vm')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { setTimeout: delay } = require('node:timers/promises')
const { browser } = require('./fluxos.cjs')

const ROOT = path.resolve(__dirname, '..')
const GALLERY_JS = path.join(ROOT, 'live', 'public', 'gallery.js')
const GALLERY_CSS = path.join(ROOT, 'live', 'public', 'gallery.css')
const ATENDIMENTO_CSS = path.join(ROOT, 'visual', 'atendimento.css')
const PAINEL_CSS = path.join(ROOT, 'live', 'public', 'painel.css')
const JAKARTA_FONT = path.join(ROOT, 'visual', 'jakarta.woff2')
const MONO_FONT = path.join(ROOT, 'visual', 'mono.woff2')

// 1x1 PNG synthetic pixel (no external assets)
const SYNTHETIC_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
)
// Minimal synthetic PDF
const SYNTHETIC_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8')
// Minimal synthetic WAV header (silence)
const SYNTHETIC_WAV = Buffer.from(
  'UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=',
  'base64'
)

function buildSyntheticMessages() {
  const now = Date.now()
  return [
    {
      id: 'msg-img-1',
      at: now - 3600000,
      direction: 'in',
      authorName: 'Maria Silva',
      text: 'Segue foto do RG atualizado para procuração.',
      kind: 'image',
      media: { id: 'm-img-1', name: 'rg-maria.png', mime: 'image/png', size: 24576, url: '/api/media/m-img-1' }
    },
    {
      id: 'msg-img-2',
      at: now - 3400000,
      direction: 'out',
      userId: 'u-1',
      authorName: 'Carlos Souza',
      authorJobTitle: 'Escrevente',
      text: 'Comprovante de agendamento anexado.',
      media: { id: 'm-img-2', name: 'comprovante.png', mime: 'image/png', size: 12288 }
    },
    {
      id: 'msg-vid-1',
      at: now - 3200000,
      direction: 'in',
      authorName: 'Maria Silva',
      text: 'Vídeo curto do imóvel.',
      kind: 'video',
      media: { id: 'm-vid-1', name: 'imovel.mp4', mime: 'video/mp4', size: 524288, url: '/api/archive-media/m-vid-1' }
    },
    {
      id: 'msg-aud-1',
      at: now - 3000000,
      direction: 'in',
      authorName: 'Maria Silva',
      text: 'Áudio explicando a escritura',
      kind: 'audio',
      media: { id: 'm-aud-1', name: 'nota-voz.wav', mime: 'audio/wav', size: 8192, url: '/api/media/m-aud-1' }
    },
    {
      id: 'msg-pdf-1',
      at: now - 2800000,
      direction: 'out',
      userId: 'u-1',
      authorName: 'Carlos Souza',
      authorJobTitle: 'Escrevente',
      text: 'Minuta da procuração em PDF para conferência.',
      kind: 'document',
      media: { id: 'm-pdf-1', name: 'minuta-procuracao.pdf', mime: 'application/pdf', size: 102400, url: '/api/media/m-pdf-1' }
    },
    {
      id: 'msg-svg-1',
      at: now - 2600000,
      direction: 'in',
      authorName: 'Maria Silva',
      text: 'Logo vetorial.',
      media: { id: 'm-svg-1', name: 'selo.svg', mime: 'image/svg+xml', size: 2048, url: '/api/media/m-svg-1' }
    },
    {
      id: 'msg-vcard-1',
      at: now - 2400000,
      direction: 'in',
      authorName: 'Maria Silva',
      kind: 'contact',
      text: 'BEGIN:VCARD\nVERSION:3.0\nFN:Dr. João Pereira\nTEL;TYPE=CELL:+55 71 90000-1111\nEND:VCARD'
    },
    {
      id: 'msg-link-1',
      at: now - 2200000,
      direction: 'out',
      userId: 'u-1',
      authorName: 'Carlos Souza',
      authorJobTitle: 'Escrevente',
      text: 'Consulte a certidão em https://cartorio.example.org/guia?protocolo=NT-00000042 e também www.cnj.jus.br/atos.'
    },
    {
      id: 'msg-note-1',
      at: now - 2000000,
      direction: 'note',
      userId: 'u-1',
      authorName: 'Carlos Souza',
      text: 'Nota interna sigilosa: validar matrícula antes da assinatura. Protocolo NT-00000042.'
    },
    {
      id: 'msg-xss-1',
      at: now - 1800000,
      direction: 'in',
      authorName: 'Visitante <img src=x onerror="window.__xss=1">',
      text: 'Teste XSS <script>window.__xss=2</script> javascript:alert(1) data:text/html,<script>alert(1)</script> https://user:secret@evil.example/phish',
      media: {
        id: 'm-bad-1',
        name: '"><img src=x onerror=window.__xss=3>.png',
        mime: 'image/png',
        size: 100,
        url: 'https://evil.example/tracker.png'
      }
    },
    {
      id: 'msg-bad-url-2',
      at: now - 1700000,
      direction: 'in',
      authorName: 'Visitante',
      text: 'Anexo com traversal',
      media: {
        id: 'm-bad-2',
        name: 'segredo.pdf',
        mime: 'application/pdf',
        size: 512,
        url: '/api/media/../../etc/passwd'
      }
    },
    {
      id: 'msg-deleted-1',
      at: now - 1600000,
      deletedAt: now - 1500000,
      direction: 'in',
      authorName: 'Maria Silva',
      text: 'CONTEUDO-APAGADO-NAO-EXIBIR https://apagado.example.org/oculto',
      media: { id: 'm-del-1', name: 'apagado.png', mime: 'image/png', size: 1024, url: '/api/media/m-del-1' }
    }
  ]
}

test('NotareGallery unit: guards de URL, links e classificação de mensagens', () => {
  const code = fs.readFileSync(GALLERY_JS, 'utf8')
  const sandbox = {
    window: {},
    location: { protocol: 'http:', origin: 'http://127.0.0.1:8788' },
    URL,
    Intl,
    console
  }
  sandbox.globalThis = sandbox.window
  vm.runInNewContext(code, sandbox)
  const api = sandbox.window.NotareGallery
  assert.ok(api && typeof api.open === 'function' && typeof api.close === 'function')
  const { guardMediaUrl, guardExternalLink, extractSafeLinks, classifyMessages } = api._internal

  // Local media URL guard
  const plain = v => JSON.parse(JSON.stringify(v))
  assert.deepEqual(plain(guardMediaUrl({ url: '/api/media/abc-123' })), { url: '/api/media/abc-123', blocked: false })
  assert.deepEqual(plain(guardMediaUrl({ url: '/api/archive-media/xyz?v=2' })), { url: '/api/archive-media/xyz?v=2', blocked: false })
  assert.deepEqual(plain(guardMediaUrl({ id: 'abc_123' })), { url: '/api/media/abc_123', blocked: false })

  // Reject unsafe / external / traversal media URLs
  for (const bad of [
    'https://evil.example/a.png',
    'http://evil.example/a.png',
    '//evil.example/a.png',
    '/\\evil.example/a.png',
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    'blob:http://127.0.0.1/123',
    '/api/media/../../etc/passwd',
    '/api/media/%2e%2e/secret',
    '/api/media/foo\nbar'
  ]) {
    assert.deepEqual(plain(guardMediaUrl({ url: bad, id: 'fallback-should-not-bypass' })), { url: '', blocked: true }, 'Deve bloquear: ' + bad)
  }

  // External link guard
  assert.equal(guardExternalLink('https://cartorio.example.org/guia?id=1.')?.href, 'https://cartorio.example.org/guia?id=1')
  assert.equal(guardExternalLink('www.cnj.jus.br/atos,')?.href, 'https://www.cnj.jus.br/atos')
  for (const badLink of [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'ftp://example.org/file',
    'https://user:pass@evil.example/phish',
    'https://sem-ponto'
  ]) {
    assert.equal(guardExternalLink(badLink), null, 'Deve rejeitar link: ' + badLink)
  }

  const extracted = plain(extractSafeLinks('Veja https://a.example.org/1, javascript:alert(1), www.b.example.org/2 e https://a.example.org/1.'))
  assert.deepEqual(extracted.map(l => l.href), ['https://a.example.org/1', 'https://www.b.example.org/2'])

  // Message classification
  const classified = classifyMessages(buildSyntheticMessages())
  assert.equal(classified.totalMessages, 11, 'Mensagem apagada deve ser excluída')
  assert.equal(classified.media.length, 5, '3 imagens (incl. 1 bloqueada), 1 vídeo, 1 áudio')
  assert.equal(classified.documents.length, 4, 'PDF, SVG, vCard e PDF com traversal bloqueado')
  assert.equal(classified.links.length, 2, 'Apenas os 2 links seguros (sem apagado/malicioso)')

  const blockedImg = classified.media.find(m => m.messageId === 'msg-xss-1')
  assert.equal(blockedImg.url, '')
  assert.equal(blockedImg.blocked, true)

  const blockedDoc = classified.documents.find(d => d.messageId === 'msg-bad-url-2')
  assert.equal(blockedDoc.url, '')
  assert.equal(blockedDoc.blocked, true)

  const svgDoc = classified.documents.find(d => d.messageId === 'msg-svg-1')
  assert.ok(svgDoc && svgDoc.ext === 'SVG', 'SVG deve ir para Documentos e não como <img>')

  const vcard = classified.documents.find(d => d.messageId === 'msg-vcard-1')
  assert.ok(vcard && vcard.isContact && vcard.vcard.fn === 'Dr. João Pereira')
})

async function startHarnessServer() {
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Notare · Teste Sintético da Galeria</title>
<link rel="stylesheet" href="/visual/atendimento.css">
<link rel="stylesheet" href="/painel.css">
<link rel="stylesheet" href="/gallery.css">
</head>
<body>
<main style="padding:20px;display:flex;gap:10px;flex-wrap:wrap">
  <button id="open-gallery-btn" type="button" class="primary">Abrir galeria</button>
  <button id="toggle-night-btn" type="button">Alternar tema</button>
</main>
<script defer src="/gallery.js"></script>
</body>
</html>`

  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://127.0.0.1').pathname
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'")
    if (p === '/' || p === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return res.end(html)
    }
    if (p === '/gallery.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' })
      return res.end(fs.readFileSync(GALLERY_JS))
    }
    if (p === '/gallery.css') {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' })
      return res.end(fs.readFileSync(GALLERY_CSS))
    }
    if (p === '/painel.css') {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' })
      return res.end(fs.readFileSync(PAINEL_CSS))
    }
    if (p === '/visual/atendimento.css') {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' })
      return res.end(fs.readFileSync(ATENDIMENTO_CSS))
    }
    if (p === '/visual/jakarta.woff2' && fs.existsSync(JAKARTA_FONT)) {
      res.writeHead(200, { 'Content-Type': 'font/woff2' })
      return res.end(fs.readFileSync(JAKARTA_FONT))
    }
    if (p === '/visual/mono.woff2' && fs.existsSync(MONO_FONT)) {
      res.writeHead(200, { 'Content-Type': 'font/woff2' })
      return res.end(fs.readFileSync(MONO_FONT))
    }
    if (p === '/api/media/m-img-1' || p === '/api/media/m-img-2') {
      res.writeHead(200, { 'Content-Type': 'image/png' })
      return res.end(SYNTHETIC_PNG)
    }
    if (p === '/api/media/m-pdf-1') {
      res.writeHead(200, { 'Content-Type': 'application/pdf' })
      return res.end(SYNTHETIC_PDF)
    }
    if (p === '/api/media/m-aud-1') {
      res.writeHead(200, { 'Content-Type': 'audio/wav' })
      return res.end(SYNTHETIC_WAV)
    }
    if (p === '/api/archive-media/m-vid-1') {
      res.writeHead(200, { 'Content-Type': 'video/mp4' })
      return res.end(Buffer.alloc(0))
    }
    if (p === '/api/media/m-svg-1') {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream' })
      return res.end(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))
    }
    res.writeHead(404)
    res.end('Not found')
  })

  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server
}

async function connectHarness(profile, localUrl) {
  const file = path.join(profile, 'DevToolsActivePort')
  for (let i = 0; i < 150 && !fs.existsSync(file); i++) await delay(100)
  const [port, endpoint] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/)
  const socket = new WebSocket('ws://127.0.0.1:' + port + endpoint)
  await once(socket, 'open', { signal: AbortSignal.timeout(10000) })
  const pending = new Map()
  const errors = []
  const externalRequests = []
  let seq = 0
  const allowedOrigin = new URL(localUrl).origin

  socket.onmessage = event => {
    const { id, result, error, method, params } = JSON.parse(event.data)
    if (method === 'Runtime.exceptionThrown') {
      errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text)
    }
    if (method === 'Network.requestWillBeSent' && /^(https?|wss?):/.test(params.request.url)) {
      if (new URL(params.request.url).origin !== allowedOrigin) {
        externalRequests.push(params.request.url)
        errors.push('Requisição externa bloqueada: ' + params.request.url)
      }
    }
    pending.get(id)?.(result, error)
  }

  function call(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++seq
      const timeout = setTimeout(() => reject(Error('Tempo excedido em ' + method)), 10000)
      pending.set(id, (result, error) => {
        clearTimeout(timeout)
        pending.delete(id)
        if (error) reject(Error(error.message))
        else resolve(result)
      })
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })
  }

  async function openTab(viewport) {
    const { targetId } = await call('Target.createTarget', { url: 'about:blank', width: 1440, height: 900, newWindow: true })
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true })
    const send = (method, params) => call(method, params, sessionId)
    await send('Network.enable')
    await send('Network.setBlockedURLs', { urls: ['https:*', 'ws:*', 'wss:*'] })
    await send('Runtime.enable')
    if (viewport) await send('Emulation.setDeviceMetricsOverride', viewport)
    await send('Page.navigate', { url: localUrl })

    async function run(expression) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text)
      return result.value
    }

    for (let i = 0; i < 200; i++) {
      if (await run('document.readyState === "complete" && !!window.NotareGallery')) {
        return {
          run,
          send,
          close: () => call('Target.closeTarget', { targetId })
        }
      }
      await delay(50)
    }
    throw Error('Harness da galeria não carregou')
  }

  return { openTab, errors, externalRequests, close: () => call('Browser.close').finally(() => socket.close()) }
}

test('NotareGallery UI sintética: desktop, mobile, claro/escuro, teclado, XSS, privacidade e onJump', { timeout: 60000 }, async t => {
  assert.ok(browser, 'Defina CHROME_PATH ou instale Chrome/Edge local')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'notare-gallery-'))
  const profile = path.join(tmp, 'browser')
  const server = await startHarnessServer()
  const baseUrl = 'http://127.0.0.1:' + server.address().port
  let child, exited, cdp

  t.after(async () => {
    await cdp?.close().catch(() => {})
    if (child?.exitCode === null) child.kill()
    if (exited) await exited
    await new Promise(resolve => server.close(resolve))
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 })
  })

  child = spawn(
    browser,
    [
      '--headless=new',
      '--user-data-dir=' + profile,
      '--remote-debugging-port=0',
      '--no-first-run',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-sync',
      '--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      '--proxy-bypass-list=127.0.0.1',
      '--proxy-server=http://127.0.0.1:1',
      'about:blank'
    ],
    { windowsHide: true, stdio: 'ignore' }
  )
  exited = once(child, 'exit')
  cdp = await connectHarness(profile, baseUrl)

  const syntheticMessages = buildSyntheticMessages()
  const screenshotDir = process.env.NOTARE_GALLERY_SCREENSHOT_DIR || ''

  // 1) Desktop light & dark + full interactive verification
  const desktop = await cdp.openTab({ width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await desktop.run(`
    window.__msgs = ${JSON.stringify(syntheticMessages)};
    window.__jumps = [];
    document.getElementById('open-gallery-btn').focus();
    window.NotareGallery.open({
      title: 'Maria Silva <script>window.__xss=9</script>',
      messages: window.__msgs,
      onJump: id => window.__jumps.push(id)
    });
  `)

  // Dialog open, focus on search input, no XSS, no deleted message content
  const initState = await desktop.run(`({
    open: window.NotareGallery.isOpen(),
    activeId: document.activeElement?.id || '',
    role: document.querySelector('#notare-gallery-root .nt-gal-panel')?.getAttribute('role'),
    modal: document.querySelector('#notare-gallery-root .nt-gal-panel')?.getAttribute('aria-modal'),
    xss: window.__xss || null,
    scriptsInGallery: document.querySelectorAll('#notare-gallery-root script').length,
    hasDeletedText: document.body.textContent.includes('CONTEUDO-APAGADO-NAO-EXIBIR'),
    titleText: document.getElementById('nt-gal-title')?.textContent,
    counts: [...document.querySelectorAll('#notare-gallery-root [role="tab"]')].map(b => [b.dataset.tab, b.querySelector('.nt-gal-tab-count')?.textContent]),
    badSrcs: [...document.querySelectorAll('#notare-gallery-root [src]')].map(el => el.getAttribute('src')).filter(s => !/^\\/(?!\\/)/.test(s || '')),
    overflowX: document.documentElement.scrollWidth > window.innerWidth
  })`)

  assert.equal(initState.open, true)
  assert.equal(initState.activeId, 'nt-gal-search')
  assert.equal(initState.role, 'dialog')
  assert.equal(initState.modal, 'true')
  assert.equal(initState.xss, null)
  assert.equal(initState.scriptsInGallery, 0)
  assert.equal(initState.hasDeletedText, false)
  assert.equal(initState.titleText, 'Maria Silva <script>window.__xss=9</script>')
  assert.deepEqual(initState.counts, [['media', '5'], ['documents', '4'], ['links', '2'], ['search', '11']])
  assert.deepEqual(initState.badSrcs, [])
  assert.equal(initState.overflowX, false)

  if (screenshotDir) {
    fs.mkdirSync(screenshotDir, { recursive: true })
    const shotLight = await desktop.send('Page.captureScreenshot', { format: 'png' })
    fs.writeFileSync(path.join(screenshotDir, 'gallery-desktop-light.png'), Buffer.from(shotLight.data, 'base64'))
  }

  // Verify blocked media card does not render <img> or download link
  const blockedCheck = await desktop.run(`({
    blockedText: document.getElementById('nt-gal-body').textContent.includes('URL bloqueada'),
    imgCount: document.querySelectorAll('#nt-gal-body img').length
  })`)
  assert.equal(blockedCheck.blockedText, true)
  assert.equal(blockedCheck.imgCount, 2, 'Apenas as 2 imagens locais válidas devem renderizar <img>')

  // Lightbox viewer: open newest visual (video), navigate with ArrowRight to image, close with Escape back to gallery
  await desktop.run(`document.querySelector('#nt-gal-body [data-gal-action="preview"]').click()`)
  const viewerState = await desktop.run(`({
    visible: !document.getElementById('nt-gal-viewer').hidden,
    hasVideo: !!document.querySelector('#nt-gal-viewer video'),
    titleBefore: document.querySelector('.nt-gal-viewer-title strong')?.textContent
  })`)
  assert.equal(viewerState.visible, true)
  assert.equal(viewerState.hasVideo, true)

  await desktop.run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))`)
  const viewerNextState = await desktop.run(`({
    hasImg: !!document.querySelector('#nt-gal-viewer img'),
    titleAfter: document.querySelector('.nt-gal-viewer-title strong')?.textContent
  })`)
  assert.equal(viewerNextState.hasImg, true)
  assert.notEqual(viewerNextState.titleAfter, viewerState.titleBefore)

  // Press Escape once -> closes viewer, gallery remains open
  await desktop.run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`)
  const afterEscViewer = await desktop.run(`({
    viewerHidden: document.getElementById('nt-gal-viewer').hidden,
    galleryOpen: window.NotareGallery.isOpen()
  })`)
  assert.equal(afterEscViewer.viewerHidden, true)
  assert.equal(afterEscViewer.galleryOpen, true)

  // Keyboard tab navigation (ArrowRight moves from media -> documents -> links -> search)
  await desktop.run(`{
    const tab = document.getElementById('nt-gal-tab-media');
    tab.focus();
    tab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  }`)
  const docsState = await desktop.run(`({
    activeTab: document.querySelector('[role="tab"][aria-selected="true"]')?.dataset.tab,
    focusedId: document.activeElement?.id,
    hasPdf: document.getElementById('nt-gal-body').textContent.includes('minuta-procuracao.pdf'),
    hasVcard: document.getElementById('nt-gal-body').textContent.includes('Dr. João Pereira'),
    hasBlockedBadge: document.getElementById('nt-gal-body').textContent.includes('Endereço bloqueado por segurança'),
    badDocLinks: [...document.querySelectorAll('#nt-gal-body a[href]')].map(a => a.getAttribute('href')).filter(h => !/^\\/(?!\\/)/.test(h || ''))
  })`)
  assert.equal(docsState.activeTab, 'documents')
  assert.equal(docsState.focusedId, 'nt-gal-tab-documents')
  assert.equal(docsState.hasPdf, true)
  assert.equal(docsState.hasVcard, true)
  assert.equal(docsState.hasBlockedBadge, true)
  assert.deepEqual(docsState.badDocLinks, [])

  // Move to Links tab via ArrowRight
  await desktop.run(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))`)
  const linksState = await desktop.run(`({
    activeTab: document.querySelector('[role="tab"][aria-selected="true"]')?.dataset.tab,
    anchors: [...document.querySelectorAll('#nt-gal-body a[href]')].map(a => ({
      href: a.getAttribute('href'),
      target: a.getAttribute('target'),
      rel: a.getAttribute('rel'),
      ref: a.getAttribute('referrerpolicy')
    })),
    imgsInLinks: document.querySelectorAll('#nt-gal-body img').length
  })`)
  assert.equal(linksState.activeTab, 'links')
  assert.equal(linksState.imgsInLinks, 0, 'Links nunca devem carregar favicons/imagens externas')
  assert.equal(linksState.anchors.length, 2)
  for (const a of linksState.anchors) {
    assert.match(a.href, /^https:\/\//)
    assert.equal(a.target, '_blank')
    assert.match(a.rel, /noopener/)
    assert.match(a.rel, /noreferrer/)
    assert.equal(a.ref, 'no-referrer')
  }

  // Move to Search (Mensagens) tab and test accent-insensitive search + highlight
  await desktop.run(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))`)
  await desktop.run(`{
    const inp = document.getElementById('nt-gal-search');
    inp.value = 'procuracao';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }`)
  const searchState = await desktop.run(`({
    activeTab: document.querySelector('[role="tab"][aria-selected="true"]')?.dataset.tab,
    marks: [...document.querySelectorAll('#nt-gal-body mark.nt-gal-hl')].map(m => m.textContent),
    count: document.querySelectorAll('#nt-gal-body .nt-gal-row-card').length
  })`)
  assert.equal(searchState.activeTab, 'search')
  assert.equal(searchState.count, 2, 'Deve encontrar as 2 mensagens contendo "procuração" sem acento')
  assert.ok(searchState.marks.every(m => /procura[cç][aã]o/i.test(m)))

  // Dark mode check (html.night)
  const lightBg = await desktop.run(`getComputedStyle(document.querySelector('.nt-gal-panel')).backgroundColor`)
  await desktop.run(`document.documentElement.classList.add('night')`)
  const darkBg = await desktop.run(`getComputedStyle(document.querySelector('.nt-gal-panel')).backgroundColor`)
  const darkInk = await desktop.run(`getComputedStyle(document.querySelector('.nt-gal-panel')).color`)
  assert.notEqual(lightBg, darkBg, 'Tema escuro (html.night) deve alterar fundo da galeria')
  assert.notEqual(darkBg, darkInk)

  if (screenshotDir) {
    await desktop.run(`{
      const inp = document.getElementById('nt-gal-search');
      inp.value = '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('nt-gal-tab-media').click();
    }`)
    const shotDark = await desktop.send('Page.captureScreenshot', { format: 'png' })
    fs.writeFileSync(path.join(screenshotDir, 'gallery-desktop-dark.png'), Buffer.from(shotDark.data, 'base64'))
  }

  // Also test [data-theme="dark"]
  await desktop.run(`document.documentElement.classList.remove('night'); document.documentElement.setAttribute('data-theme', 'dark')`)
  const attrDarkBg = await desktop.run(`getComputedStyle(document.querySelector('.nt-gal-panel')).backgroundColor`)
  assert.equal(attrDarkBg, darkBg, 'Atributo data-theme="dark" deve aplicar o mesmo tema escuro')
  await desktop.run(`document.documentElement.removeAttribute('data-theme')`)

  // Focus trap check: Shift+Tab on first focusable wraps to last
  const trapWrapped = await desktop.run(`(() => {
    const panel = document.querySelector('.nt-gal-panel');
    const focusables = [...panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(el => !el.hidden && !el.closest('[hidden]') && el.offsetParent !== null);
    focusables[0].focus();
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
    return document.activeElement === focusables[focusables.length - 1];
  })()`)
  assert.equal(trapWrapped, true, 'Shift+Tab no primeiro elemento deve circular para o último')

  // Escape closes gallery, clears DOM completely, and restores focus to trigger button
  await desktop.run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`)
  const closedState = await desktop.run(`({
    open: window.NotareGallery.isOpen(),
    hidden: document.getElementById('notare-gallery-root').hidden,
    childCount: document.getElementById('notare-gallery-root').childElementCount,
    rootText: document.getElementById('notare-gallery-root').textContent,
    leaksClientName: document.body.textContent.includes('Maria Silva'),
    leaksNote: document.body.textContent.includes('Nota interna sigilosa'),
    restoredFocusId: document.activeElement?.id || ''
  })`)
  assert.equal(closedState.open, false)
  assert.equal(closedState.hidden, true)
  assert.equal(closedState.childCount, 0)
  assert.equal(closedState.rootText, '')
  assert.equal(closedState.leaksClientName, false)
  assert.equal(closedState.leaksNote, false)
  assert.equal(closedState.restoredFocusId, 'open-gallery-btn')

  // Reopen and verify onJump(message.id) closes & clears gallery and delivers exact message.id
  await desktop.run(`
    window.NotareGallery.open({
      title: 'Maria Silva',
      messages: window.__msgs,
      onJump: id => window.__jumps.push(id),
      initialTab: 'documents'
    });
    document.querySelector('#nt-gal-body [data-gal-action="jump"][data-msg-id="msg-pdf-1"]').click();
  `)
  const afterJump = await desktop.run(`({
    jumps: window.__jumps,
    open: window.NotareGallery.isOpen(),
    childCount: document.getElementById('notare-gallery-root').childElementCount
  })`)
  assert.deepEqual(afterJump.jumps, ['msg-pdf-1'])
  assert.equal(afterJump.open, false)
  assert.equal(afterJump.childCount, 0)
  await desktop.close()

  // 2) Mobile responsive checks (390px and narrow 320px)
  for (const width of [390, 320]) {
    const mob = await cdp.openTab({ width, height: 800, deviceScaleFactor: 1, mobile: true })
    await mob.run(`
      window.NotareGallery.open({
        title: 'Maria Silva · +55 71 99999-0000',
        messages: ${JSON.stringify(syntheticMessages)},
        onJump: () => {}
      });
    `)
    const metrics = await mob.run(`({
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      panelScrollWidth: document.querySelector('.nt-gal-panel').scrollWidth,
      panelClientWidth: document.querySelector('.nt-gal-panel').clientWidth,
      closeHeight: document.querySelector('.nt-gal-close').getBoundingClientRect().height,
      tabHeight: document.querySelector('.nt-gal-tab').getBoundingClientRect().height,
      chipHeight: document.querySelector('.nt-gal-chip').getBoundingClientRect().height,
      cardBtnHeight: document.querySelector('.nt-gal-btn.is-sm').getBoundingClientRect().height,
      searchFontSize: parseFloat(getComputedStyle(document.getElementById('nt-gal-search')).fontSize)
    })`)
    assert.ok(metrics.docScrollWidth <= metrics.innerWidth, `Sem overflow horizontal em ${width}px`)
    assert.ok(metrics.panelScrollWidth <= metrics.panelClientWidth, `Painel sem overflow em ${width}px`)
    assert.ok(metrics.closeHeight >= 44, `Botão fechar >= 44px em ${width}px`)
    assert.ok(metrics.tabHeight >= 44, `Abas >= 44px em ${width}px`)
    assert.ok(metrics.chipHeight >= 44, `Filtros >= 44px em ${width}px`)
    assert.ok(metrics.cardBtnHeight >= 44, `Ações de cartão >= 44px em ${width}px`)
    assert.ok(metrics.searchFontSize >= 16, `Campo busca >= 16px em ${width}px`)

    if (screenshotDir && width === 390) {
      const shotMob = await mob.send('Page.captureScreenshot', { format: 'png' })
      fs.writeFileSync(path.join(screenshotDir, 'gallery-mobile-390.png'), Buffer.from(shotMob.data, 'base64'))
    }
    await mob.run('window.NotareGallery.close()')
    await mob.close()
  }

  assert.deepEqual(cdp.externalRequests, [], 'Zero requisições externas permitidas')
  assert.deepEqual(cdp.errors, [], 'Zero erros de runtime ou rede')
})
