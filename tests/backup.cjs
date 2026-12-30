'use strict'
const {simulatedChannel}=require('./simulated-channel.cjs')
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { DatabaseSync } = require('node:sqlite')

const { createServer } = require('../live/server.cjs')
const {
  createBackup,
  listBackups,
  restoreBackup,
  rotateBackups,
  testRestore,
  verifyBackup
} = require('../deploy/backup.cjs')

const BACKUP_CLI = path.join(__dirname, '..', 'deploy', 'backup.cjs')

test('Servidor da equipe cria uma cópia diária mesmo após reinício',async t=>{
  const home=makeTempDir('notare-daily-')
  const {daily}=require('../deploy/windows.cjs')
  const server=createServer({home,adminPassword:'temporaria-12345',createChannel:makeMockChannel().createChannel})
  t.after(async()=>{
    await server.shutdown()
    fs.rmSync(home,{recursive:true,force:true})
  })
  await listen(server)
  assert.equal(await daily(home),true)
  assert.equal(await daily(home),false)
  const [copy]=listBackups(path.join(home,'backups'))
  const yesterday=new Date(Date.now()-86400000)
  fs.utimesSync(copy.file,yesterday,yesterday)
  assert.equal(await daily(home),true)
  assert.equal(listBackups(path.join(home,'backups')).length,2)
})

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function makeMockChannel(archiveBytes = Buffer.from('%PDF-1.4\n%%ARQUIVO\n%%EOF')) {
  let handlers = {}
  return {
    get handlers() { return handlers },
    createChannel(opts) {
      handlers = simulatedChannel(opts)
      handlers.online()
      return {
        async connect() { handlers.online() },
        async disconnect() { opts.onStatus({ status: 'offline' }) },
        async close() {},
        async send() { return 'ext-' + Date.now() },
        async downloadArchive() {
          return { data: archiveBytes, name: 'escritura-antiga.pdf', mime: 'application/pdf' }
        }
      }
    }
  }
}

async function listen(server) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return `http://127.0.0.1:${port}`
}

async function api(base, method, urlPath, { cookie, body } = {}) {
  const headers = { Origin: base }
  if (cookie) headers.Cookie = cookie
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(base + urlPath, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  const setCookie = res.headers.get('set-cookie')?.split(';')[0]
  return { res, setCookie, body: await (res.headers.get('content-type')?.includes('json') ? res.json() : res.arrayBuffer()) }
}

test('backup consistente com servidor ativo em WAL e restauracao funcional em banco temporario', async () => {
  const root = makeTempDir('notare-e2e-')
  const home = path.join(root, 'home')
  const backupDir = path.join(root, 'backups')
  const restoredHome = path.join(root, 'restored-home')
  const adminPassword = 'SenhaAdminTeste#2026'
  const mock = makeMockChannel()
  const server = createServer({ home, adminPassword, createChannel: mock.createChannel })
  let restoredServer

  try {
    const base = await listen(server)

    // Login como admin e populacao de todas as tabelas (users, config, shortcuts, chats, messages, media, records, audit)
    const login = await api(base, 'POST', '/api/action', {
      body: { action: 'login', login: 'admin', password: adminPassword }
    })
    assert.equal(login.res.status, 200)
    const cookie = login.setCookie
    assert.ok(cookie)

    const userRes = await api(base, 'POST', '/api/action', {
      cookie,
      body: {
        action: 'user',
        name: 'Escrevente Teste',
        login: 'escrevente',
        role: 'notas',
        active: true,
        password: 'SenhaEscrevente#2026'
      }
    })
    assert.equal(userRes.res.status, 200)

    const cfgRes = await api(base, 'POST', '/api/action', {
      cookie,
      body: {
        action: 'settings',
        settings: { awayEnabled: true, awayText: 'Fora do expediente', start: '08:00', end: '17:00' }
      }
    })
    assert.equal(cfgRes.res.status, 200)

    const scRes = await api(base, 'POST', '/api/action', {
      cookie,
      body: {
        action: 'shortcut',
        shortcut: { sector: 'notas', key: 'certidao', text: 'Envie nome completo e livro/folha.' }
      }
    })
    assert.equal(scRes.res.status, 200)

    // Simula mensagem recebida com anexo binario enquanto banco esta aberto em WAL
    const mediaBytes = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF')
    const archiveBytes = Buffer.from('%PDF-1.4\n%%ARQUIVO\n%%EOF')
    await mock.handlers.onMessage({
      id: 'wamid-backup-1',
      phone: '5574999990001',
      name: 'Cliente Ficticio',
      text: 'Solicito escritura publica',
      at: 1735460000000,
      media: { name: 'documento.pdf', mime: 'application/pdf', data: mediaBytes }
    })

    // Simula historico sincronizado com anexo recuperado antes do backup
    await mock.handlers.onHistory([{
      phone: '5574999990001',
      external: 'wamid-archive-1',
      direction: 'in',
      at: 1735450000000,
      kind: 'document',
      name: 'Cliente Ficticio',
      text: '[Documento indisponível] escritura-antiga.pdf',
      reference: Buffer.from('ref-backup-1')
    }])
    const histBefore = await api(base, 'GET', '/api/history?phone=5574999990001', { cookie })
    assert.equal(histBefore.res.status, 200)
    const archMsg = histBefore.body.messages.find(m => m.external === 'wamid-archive-1')
    assert.ok(archMsg && archMsg.recoverable)
    const recoverRes = await api(base, 'POST', '/api/action', {
      cookie,
      body: { action: 'recoverMedia', phone: '5574999990001', messageId: archMsg.id }
    })
    assert.equal(recoverRes.res.status, 200)
    const histAfter = await api(base, 'GET', '/api/history?phone=5574999990001', { cookie })
    const archRecovered = histAfter.body.messages.find(m => m.external === 'wamid-archive-1')
    assert.ok(archRecovered?.media?.url)
    const archiveMediaUrl = archRecovered.media.url

    const state1 = await api(base, 'GET', '/api/state', { cookie })
    assert.equal(state1.res.status, 200)
    assert.equal(state1.body.chats.length, 1)
    const chatId = state1.body.chats[0].id
    const originalProtocol = state1.body.chats[0].protocol
    assert.match(originalProtocol, /^NT-\d{8,}$/)
    const mediaId = state1.body.chats[0].messages[0].media.id
    assert.ok(mediaId)

    // Assume atendimento, grava nota, edita ficha e cria pedido
    assert.equal((await api(base, 'POST', '/api/action', { cookie, body: { action: 'claim', chatId } })).res.status, 200)
    assert.equal((await api(base, 'POST', '/api/action', { cookie, body: { action: 'note', chatId, text: 'Nota interna de teste' } })).res.status, 200)
    assert.equal((await api(base, 'POST', '/api/action', {
      cookie,
      body: { action: 'edit', chatId, name: 'Cliente Ficticio', cpf: '000.000.000-00', protocol: 'PROT-2026-01', tags: ['urgente'] }
    })).res.status, 200)
    assert.equal((await api(base, 'POST', '/api/action', {
      cookie,
      body: { action: 'record', chatId, record: { type: 'pedido', title: 'Escritura', detail: 'Conferir certidoes', dueAt: null, status: 'open' } }
    })).res.status, 200)

    const before = await api(base, 'GET', '/api/state', { cookie })
    const messages = before.body.chats[0].messages
    assert.deepEqual(messages.filter(m => m.direction !== 'out').map(m => m.text),
      ['Solicito escritura publica', 'Nota interna de teste'])
    // Executa backup COM O SERVIDOR AINDA ATIVO (WAL aberto)
    const backup = await createBackup({ home, backupDir, keep: 5 })
    assert.equal(backup.ok, true)
    assert.equal(fs.existsSync(backup.file), true)
    assert.equal(fs.existsSync(backup.sidecar), true)
    assert.equal(backup.counts.users, 2)
    assert.equal(backup.counts.chats, 1)
    assert.equal(backup.counts.messages, messages.length)
    assert.equal(backup.counts.media, 1)
    assert.equal(backup.counts.records, 1)
    assert.equal(backup.counts.shortcuts, 1)
    assert.equal(backup.counts.config, 1)
    assert.ok(backup.counts.audit >= 6)

    // Verificacao direta e teste de restauracao descartavel
    const verified = verifyBackup(backup.file)
    assert.equal(verified.sha256, backup.sha256)
    const drill = await testRestore({ backupFile: backup.file })
    assert.equal(drill.ok, true)
    assert.deepEqual(drill.counts, backup.counts)

    // Restaura em um NOTARE_HOME temporario separado e sobe um novo servidor nele (sem adminPassword)
    const restored = await restoreBackup({ backupFile: backup.file, targetHome: restoredHome })
    assert.equal(restored.ok, true)
    assert.equal(fs.existsSync(path.join(restoredHome, 'notare.sqlite')), true)

    restoredServer = createServer({ home: restoredHome, createChannel: makeMockChannel().createChannel })
    const restoredBase = await listen(restoredServer)

    const login2 = await api(restoredBase, 'POST', '/api/action', {
      body: { action: 'login', login: 'admin', password: adminPassword }
    })
    assert.equal(login2.res.status, 200)
    const cookie2 = login2.setCookie

    const state2 = await api(restoredBase, 'GET', '/api/state', { cookie: cookie2 })
    assert.equal(state2.res.status, 200)
    assert.equal(state2.body.users.length, 2)
    assert.equal(state2.body.settings.awayEnabled, true)
    assert.equal(state2.body.shortcuts.length, 1)
    assert.equal(state2.body.shortcuts[0].key, 'certidao')
    assert.equal(state2.body.chats.length, 1)
    assert.equal(state2.body.chats[0].protocol, originalProtocol)
    assert.equal(state2.body.chats[0].protocols[0].protocol, originalProtocol)
    assert.deepEqual(state2.body.chats[0].tags, ['urgente'])
    assert.deepEqual(state2.body.chats[0].messages, messages)
    assert.equal(state2.body.chats[0].records.length, 1)
    assert.equal(state2.body.chats[0].records[0].title, 'Escritura')

    const mediaRes = await api(restoredBase, 'GET', `/api/media/${mediaId}`, { cookie: cookie2 })
    assert.equal(mediaRes.res.status, 200)
    assert.deepEqual(Buffer.from(mediaRes.body), mediaBytes)

    // Valida que anexo recuperado do acervo tambem continua acessivel apos restauracao do backup
    const archiveRes = await api(restoredBase, 'GET', archiveMediaUrl, { cookie: cookie2 })
    assert.equal(archiveRes.res.status, 200)
    assert.deepEqual(Buffer.from(archiveRes.body), archiveBytes)
  } finally {
    if (restoredServer) await restoredServer.shutdown()
    await server.shutdown()
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('rotacao remove apenas backups excedentes mais antigos e preserva arquivos nao relacionados', async () => {
  const root = makeTempDir('notare-rot-')
  const home = path.join(root, 'home')
  const backupDir = path.join(root, 'backups')
  const server = createServer({ home, adminPassword: 'SenhaRotacao#2026', createChannel: makeMockChannel().createChannel })

  try {
    await server.shutdown()
    fs.mkdirSync(backupDir, { recursive: true })
    const unrelated = path.join(backupDir, 'nao-apagar.txt')
    fs.writeFileSync(unrelated, 'arquivo externo')

    const dates = [
      new Date('2026-01-01T03:00:00Z'),
      new Date('2026-01-02T03:00:00Z'),
      new Date('2026-01-03T03:00:00Z'),
      new Date('2026-01-04T03:00:00Z'),
      new Date('2026-01-05T03:00:00Z')
    ]
    const created = []
    for (const now of dates) {
      created.push(await createBackup({ home, backupDir, keep: 10, now }))
    }
    assert.equal(listBackups(backupDir).length, 5)

    const rotated = rotateBackups(backupDir, 3)
    assert.equal(rotated.kept.length, 3)
    assert.equal(rotated.removed.length, 2)

    const remaining = listBackups(backupDir).map(b => b.file)
    assert.deepEqual(remaining, [created[4].file, created[3].file, created[2].file])
    assert.equal(fs.existsSync(created[0].file), false)
    assert.equal(fs.existsSync(created[0].sidecar), false)
    assert.equal(fs.existsSync(created[1].file), false)
    assert.equal(fs.existsSync(created[1].sidecar), false)
    assert.equal(fs.existsSync(created[4].sidecar), true)
    assert.equal(fs.existsSync(unrelated), true)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('protecoes contra caminho dentro do repositorio, sobrescrita acidental e backup corrompido', async () => {
  const root = makeTempDir('notare-guard-')
  const home = path.join(root, 'home')
  const backupDir = path.join(root, 'backups')
  const targetHome = path.join(root, 'target')
  const server = createServer({ home, adminPassword: 'SenhaProtecao#2026', createChannel: makeMockChannel().createChannel })

  try {
    await server.shutdown()
    const repoInside = path.join(__dirname, '..', 'deploy', 'proibido')
    await assert.rejects(() => createBackup({ home: repoInside, backupDir }), /fora do repositorio/)
    await assert.rejects(() => createBackup({ home, backupDir: repoInside }), /fora do repositorio/)

    const valid = await createBackup({ home, backupDir, keep: 3 })
    await assert.rejects(() => restoreBackup({ backupFile: valid.file, targetHome: repoInside }), /fora do repositorio/)

    // Primeira restauracao cria o banco; segunda sem --force deve falhar
    await restoreBackup({ backupFile: valid.file, targetHome })
    await assert.rejects(() => restoreBackup({ backupFile: valid.file, targetHome, force: false }), /ja existe/)

    // Cria WAL/SHM artificiais e valida que --force os limpa e restaura com sucesso
    fs.writeFileSync(path.join(targetHome, 'notare.sqlite-wal'), 'lixo-wal')
    fs.writeFileSync(path.join(targetHome, 'notare.sqlite-shm'), 'lixo-shm')
    const forced = await restoreBackup({ backupFile: valid.file, targetHome, force: true })
    assert.equal(forced.ok, true)
    assert.equal(fs.existsSync(path.join(targetHome, 'notare.sqlite-wal')), false)
    assert.equal(fs.existsSync(path.join(targetHome, 'notare.sqlite-shm')), false)

    // Backup com checksum adulterado falha na verificacao e restauracao
    const tampered = path.join(backupDir, 'adulterado.sqlite')
    fs.copyFileSync(valid.file, tampered)
    fs.writeFileSync(tampered + '.sha256', '0'.repeat(64) + '  adulterado.sqlite\n')
    assert.throws(() => verifyBackup(tampered), /SHA-256/)
    await assert.rejects(() => restoreBackup({ backupFile: tampered, targetHome: path.join(root, 'bad-target') }), /SHA-256/)

    // Arquivo corrompido (nao SQLite) falha na verificacao
    const corrupt = path.join(backupDir, 'corrompido.sqlite')
    fs.writeFileSync(corrupt, 'conteudo corrompido nao sqlite')
    assert.throws(() => verifyBackup(corrupt))

    // Banco SQLite valido mas sem esquema do Notare falha na verificacao
    const wrongSchema = path.join(backupDir, 'outro.sqlite')
    const otherDb = new DatabaseSync(wrongSchema)
    otherDb.exec('CREATE TABLE outra(id INTEGER PRIMARY KEY);')
    otherDb.close()
    assert.throws(() => verifyBackup(wrongSchema), /Esquema Notare incompleto/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('CLI deploy/backup.cjs executa backup, list, verify, test-restore e restore sem vazar dados sensiveis', async () => {
  const root = makeTempDir('notare-cli-')
  const home = path.join(root, 'home')
  const backupDir = path.join(root, 'backups')
  const restoreDir = path.join(root, 'restored')
  const secretPassword = 'SegredoSuperSensivel#999'
  const server = createServer({ home, adminPassword: secretPassword, createChannel: makeMockChannel().createChannel })

  try {
    await server.shutdown()
    const runCli = args => execFileSync(process.execPath, [BACKUP_CLI, ...args], {
      encoding: 'utf8',
      env: { ...process.env, NOTARE_HOME: home, NOTARE_BACKUP_DIR: backupDir, NOTARE_BACKUP_KEEP: '2' }
    })

    const outBackup = runCli(['backup'])
    assert.equal(outBackup.includes(secretPassword), false)
    const parsedBackup = JSON.parse(outBackup)
    assert.equal(parsedBackup.ok, true)

    const parsedList = JSON.parse(runCli(['list']))
    assert.equal(parsedList.ok, true)
    assert.equal(parsedList.backups.length, 1)

    const parsedVerify = JSON.parse(runCli(['verify', parsedBackup.file]))
    assert.equal(parsedVerify.ok, true)
    assert.equal(parsedVerify.sha256, parsedBackup.sha256)

    const parsedDrill = JSON.parse(runCli(['test-restore', parsedBackup.file]))
    assert.equal(parsedDrill.ok, true)

    const parsedRestore = JSON.parse(runCli(['restore', parsedBackup.file, '--to', restoreDir]))
    assert.equal(parsedRestore.ok, true)
    assert.equal(fs.existsSync(path.join(restoreDir, 'notare.sqlite')), true)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
