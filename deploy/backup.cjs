'use strict'
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createHash, randomBytes } = require('node:crypto')
const sqlite = require('node:sqlite')
const { DatabaseSync } = sqlite

const REPO_ROOT = fs.realpathSync(path.join(__dirname, '..'))
const DB_NAME = 'notare.sqlite'
const DEFAULT_KEEP = 14
const BACKUP_RE = /^notare-\d{8}T\d{6}Z(?:-[0-9a-f]{4,16})?\.sqlite$/
const EXPECTED_TABLES = ['users', 'chats', 'messages', 'media', 'records', 'shortcuts', 'audit', 'config']

function resolveReal(targetPath) {
  const resolved = path.resolve(targetPath)
  const parts = []
  let current = resolved
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current)
    if (parent === current) break
    parts.unshift(path.basename(current))
    current = parent
  }
  const base = fs.existsSync(current) ? fs.realpathSync(current) : current
  return path.join(base, ...parts)
}

function assertOutsideRepo(targetPath, label) {
  if (typeof targetPath !== 'string' || !targetPath.trim()) {
    throw new Error(`${label} invalido`)
  }
  const real = resolveReal(targetPath)
  const rel = path.relative(REPO_ROOT, real)
  if (!(path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep))) {
    throw new Error(`${label} deve ficar fora do repositorio Git`)
  }
  return real
}

function parseKeep(value) {
  const n = Number(value ?? DEFAULT_KEEP)
  if (!Number.isInteger(n) || n < 1 || n > 3650) {
    throw new Error('Retencao (keep) deve ser um inteiro entre 1 e 3650')
  }
  return n
}

function formatStamp(date = new Date()) {
  const pad = n => String(n).padStart(2, '0')
  return [
    date.getUTCFullYear(),
    pad(date.getUTCMonth() + 1),
    pad(date.getUTCDate()),
    'T',
    pad(date.getUTCHours()),
    pad(date.getUTCMinutes()),
    pad(date.getUTCSeconds()),
    'Z'
  ].join('')
}

function sha256File(filePath) {
  const hash = createHash('sha256')
  hash.update(fs.readFileSync(filePath))
  return hash.digest('hex')
}

function chmodPrivate(filePath) {
  try { fs.chmodSync(filePath, 0o600) } catch { /* plataformas sem modo POSIX */ }
}

function sidecarOf(backupPath) {
  return backupPath + '.sha256'
}

function verifyBackup(backupPath) {
  if (typeof backupPath !== 'string' || !backupPath.trim()) {
    throw new Error('Caminho do backup obrigatorio')
  }
  const file = path.resolve(backupPath)
  if (!fs.existsSync(file)) throw new Error('Arquivo de backup nao encontrado')
  const stat = fs.statSync(file)
  if (!stat.isFile() || stat.size === 0) throw new Error('Arquivo de backup invalido ou vazio')

  const sha256 = sha256File(file)
  const sidecar = sidecarOf(file)
  if (fs.existsSync(sidecar)) {
    const expected = fs.readFileSync(sidecar, 'utf8').trim().split(/\s+/)[0]
    if (!/^[0-9a-f]{64}$/i.test(expected) || expected.toLowerCase() !== sha256) {
      throw new Error('Divergencia de checksum SHA-256 no backup')
    }
  }

  let db
  try {
    db = new DatabaseSync(file, { readOnly: true })
    const integrity = db.prepare('PRAGMA integrity_check').all()
    if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') {
      throw new Error('Falha na verificacao de integridade do SQLite')
    }
    const found = new Set(
      db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name)
    )
    const missing = EXPECTED_TABLES.filter(t => !found.has(t))
    if (missing.length) {
      throw new Error(`Esquema Notare incompleto no backup (faltando: ${missing.join(', ')})`)
    }
    const counts = {}
    for (const table of EXPECTED_TABLES) {
      counts[table] = db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get().n
    }
    return { ok: true, file, bytes: stat.size, sha256, tables: EXPECTED_TABLES.slice(), counts }
  } finally {
    db?.close()
  }
}

function listBackups(backupDir) {
  const dir = assertOutsideRepo(backupDir, 'Diretorio de backup')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile() && BACKUP_RE.test(entry.name))
    .map(entry => {
      const file = path.join(dir, entry.name)
      const stat = fs.statSync(file)
      return { name: entry.name, file, bytes: stat.size, mtimeMs: stat.mtimeMs }
    })
    .sort((a, b) => b.name.localeCompare(a.name))
}

function rotateBackups(backupDir, keep = DEFAULT_KEEP) {
  const limit = parseKeep(keep)
  const items = listBackups(backupDir)
  const kept = items.slice(0, limit).map(i => i.file)
  const toRemove = items.slice(limit)
  const removed = []
  for (const item of toRemove) {
    fs.rmSync(item.file, { force: true })
    fs.rmSync(sidecarOf(item.file), { force: true })
    removed.push(item.file)
  }
  return { kept, removed }
}

async function snapshotDatabase(srcPath, destPath) {
  let src
  let dst
  try {
    src = new DatabaseSync(srcPath)
    src.exec('PRAGMA busy_timeout=5000;')
    if (typeof sqlite.backup === 'function') {
      await sqlite.backup(src, destPath, { rate: 100 })
    } else {
      const escaped = destPath.replace(/'/g, "''")
      src.exec(`VACUUM INTO '${escaped}'`)
    }
    dst = new DatabaseSync(destPath)
    dst.exec('PRAGMA journal_mode=DELETE;')
  } finally {
    dst?.close()
    src?.close()
    fs.rmSync(destPath + '-wal', { force: true })
    fs.rmSync(destPath + '-shm', { force: true })
  }
}

async function createBackup({
  home = process.env.NOTARE_HOME || path.join(os.homedir(), '.notare'),
  backupDir = process.env.NOTARE_BACKUP_DIR,
  keep = process.env.NOTARE_BACKUP_KEEP ?? DEFAULT_KEEP,
  now = new Date()
} = {}) {
  const realHome = assertOutsideRepo(home, 'NOTARE_HOME')
  const targetDir = assertOutsideRepo(backupDir || path.join(realHome, 'backups'), 'NOTARE_BACKUP_DIR')
  const limit = parseKeep(keep)
  const srcPath = path.join(realHome, DB_NAME)
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Banco nao encontrado em ${srcPath}`)
  }

  fs.mkdirSync(targetDir, { recursive: true, mode: 0o700 })
  const token = randomBytes(4).toString('hex')
  const finalName = `notare-${formatStamp(now)}-${token}.sqlite`
  const tmpPath = path.join(targetDir, `.tmp-${process.pid}-${token}.sqlite`)
  const finalPath = path.join(targetDir, finalName)
  const tmpSidecar = path.join(targetDir, `.tmp-${process.pid}-${token}.sha256`)

  try {
    await snapshotDatabase(srcPath, tmpPath)
    chmodPrivate(tmpPath)
    const verified = verifyBackup(tmpPath)
    fs.writeFileSync(tmpSidecar, `${verified.sha256}  ${finalName}\n`, { mode: 0o600 })
    chmodPrivate(tmpSidecar)
    fs.renameSync(tmpPath, finalPath)
    fs.renameSync(tmpSidecar, sidecarOf(finalPath))
    const rotation = rotateBackups(targetDir, limit)
    return {
      ok: true,
      file: finalPath,
      sidecar: sidecarOf(finalPath),
      bytes: verified.bytes,
      sha256: verified.sha256,
      counts: verified.counts,
      kept: rotation.kept.length,
      removed: rotation.removed.length
    }
  } catch (err) {
    fs.rmSync(tmpPath, { force: true })
    fs.rmSync(tmpSidecar, { force: true })
    throw err
  }
}

async function restoreBackup({ backupFile, targetHome, force = false }) {
  const verified = verifyBackup(backupFile)
  const realTarget = assertOutsideRepo(targetHome, 'Diretorio de restauracao')
  fs.mkdirSync(realTarget, { recursive: true, mode: 0o700 })

  const targetDb = path.join(realTarget, DB_NAME)
  if (fs.existsSync(targetDb) && !force) {
    throw new Error('Banco de destino ja existe; pare o servico e informe --force ou restaure em diretorio temporario')
  }

  const token = randomBytes(4).toString('hex')
  const tmpTarget = path.join(realTarget, `.restore-${process.pid}-${token}.sqlite`)
  try {
    await snapshotDatabase(verified.file, tmpTarget)
    chmodPrivate(tmpTarget)
    verifyBackup(tmpTarget)
    if (force) {
      fs.rmSync(targetDb + '-wal', { force: true })
      fs.rmSync(targetDb + '-shm', { force: true })
    }
    fs.renameSync(tmpTarget, targetDb)
    chmodPrivate(targetDb)
    const finalCheck = verifyBackup(targetDb)
    return {
      ok: true,
      restored: targetDb,
      source: verified.file,
      bytes: finalCheck.bytes,
      sha256: finalCheck.sha256,
      counts: finalCheck.counts
    }
  } catch (err) {
    fs.rmSync(tmpTarget, { force: true })
    throw err
  }
}

async function testRestore({ backupFile }) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notare-restore-test-'))
  try {
    const result = await restoreBackup({ backupFile, targetHome: tempDir, force: false })
    return {
      ok: true,
      source: result.source,
      bytes: result.bytes,
      sha256: result.sha256,
      counts: result.counts
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
}

function parseCliArgs(argv) {
  const [command, ...rest] = argv
  const positionals = []
  const flags = {}
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]
    if (arg === '--force') {
      flags.force = true
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2)
      const value = rest[++i]
      if (value === undefined || value.startsWith('--')) {
        throw new Error(`Valor ausente para --${key}`)
      }
      flags[key] = value
    } else {
      positionals.push(arg)
    }
  }
  return { command, positionals, flags }
}

async function main(argv = process.argv.slice(2)) {
  const { command, positionals, flags } = parseCliArgs(argv)
  if (!command || command === 'help' || command === '--help') {
    console.log([
      'Uso: node deploy/backup.cjs <comando> [opcoes]',
      '  backup [--home <dir>] [--dir <backupDir>] [--keep <n>]',
      '  verify <arquivo.sqlite>',
      '  restore <arquivo.sqlite> --to <targetHome> [--force]',
      '  test-restore <arquivo.sqlite>',
      '  list [--dir <backupDir>]'
    ].join('\n'))
    return
  }

  let result
  if (command === 'backup') {
    result = await createBackup({
      home: flags.home,
      backupDir: flags.dir,
      keep: flags.keep
    })
  } else if (command === 'verify') {
    result = verifyBackup(positionals[0])
  } else if (command === 'restore') {
    result = await restoreBackup({
      backupFile: positionals[0],
      targetHome: flags.to,
      force: Boolean(flags.force)
    })
  } else if (command === 'test-restore') {
    result = await testRestore({ backupFile: positionals[0] })
  } else if (command === 'list') {
    const dir = flags.dir || process.env.NOTARE_BACKUP_DIR ||
      path.join(process.env.NOTARE_HOME || path.join(os.homedir(), '.notare'), 'backups')
    result = { ok: true, dir: path.resolve(dir), backups: listBackups(dir) }
  } else {
    throw new Error(`Comando desconhecido: ${command}`)
  }

  console.log(JSON.stringify(result))
}

module.exports = {
  BACKUP_RE,
  DB_NAME,
  DEFAULT_KEEP,
  EXPECTED_TABLES,
  assertOutsideRepo,
  createBackup,
  listBackups,
  restoreBackup,
  rotateBackups,
  testRestore,
  verifyBackup
}

if (require.main === module) {
  main().catch(err => {
    console.error(err.message)
    process.exit(1)
  })
}
