'use strict'
// Notare · Henrique (@PoxaRicky) · MIT
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const pattern = /^notare-\d{8}T\d{6}Z(?:-[0-9a-f]{4,16})?\.sqlite$/

function regular(file) {
  const stat = fs.lstatSync(file)
  if (!stat.isFile()) throw Error()
  return stat
}

function header(file) {
  const size = regular(file).size
  const data = Buffer.alloc(100)
  const fd = fs.openSync(file, 'r')
  try {
    if (fs.readSync(fd, data) !== 100) throw Error()
  } finally { fs.closeSync(fd) }
  const page = data.readUInt16BE(16) === 1 ? 65536 : data.readUInt16BE(16)
  if (!data.subarray(0,16).equals(Buffer.from('SQLite format 3\0')) ||
      page < 512 || (page & (page - 1)) || size % page) throw Error()
  return size
}

async function backup(dir, now) {
  if (!fs.lstatSync(dir).isDirectory()) throw Error()
  const name = fs.readdirSync(dir).filter(n => pattern.test(n)).sort().pop()
  if (!name) throw Error()
  const file = path.join(dir,name)
  header(file)
  const side = file + '.sha256'
  if (regular(side).size > 256) throw Error()
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk)
  if (fs.readFileSync(side,'utf8').trim() !== hash.digest('hex') + '  ' + name) throw Error()
  const age = now - regular(file).mtimeMs
  return age >= 0 && age <= 36 * 3600000
}

function local(file) {
  return path.isAbsolute(file) && !/^[\\/]{2}/.test(file) &&
    (process.platform !== 'win32' || /^[a-z]:[\\/]/i.test(file))
}

async function diagnose(home, dir, now = Date.now()) {
  const checks = []
  const add = (nivel, codigo, mensagem) => checks.push({nivel,codigo,mensagem})
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < 22 || (major === 22 && minor < 12) || !require('node:module').isBuiltin('node:sqlite'))
    add(2,'NODE','Use Node 22.13+ com node:sqlite habilitado.')
  else add(0,'NODE','Versão e módulo SQLite detectados.')
  if (!home || !local(home) || (dir !== undefined && !local(dir)) || !fs.lstatSync(home).isDirectory()) throw Error()
  const file = path.join(home,'notare.sqlite')
  let size = 0
  try {
    size = header(file)
    add(0,'BANCO','Cabeçalho e tamanho de página plausíveis.')
  } catch {
    add(2,'BANCO','Confira pasta, permissões e cópia íntegra antes de iniciar. Preserve os originais.')
  }
  try {
    for (const suffix of ['-wal','-journal']) {
      const stat = fs.lstatSync(file + suffix,{throwIfNoEntry:false})
      if (!stat) continue
      if (!stat.isFile()) throw Error()
      if (stat.size) {
        size += stat.size
        add(1,'DIARIO','Diário presente. Use backup consistente e preserve os arquivos auxiliares.')
      }
    }
  } catch { add(1,'DIARIO','Revise o acesso aos arquivos auxiliares.') }
  try {
    const {bavail,bsize} = fs.statfsSync(home)
    if (bavail * bsize < Math.max(2 ** 30, size * 2))
      add(1,'ESPACO','Amplie o espaço livre antes de importar mídia ou fazer backup.')
    else add(0,'ESPACO','Reserva local acima ou igual ao limite.')
  } catch { add(1,'ESPACO','Confira o espaço livre manualmente.') }
  try {
    if (await backup(dir || path.join(home,'backups'), now))
      add(0,'BACKUP','Cópia recente com SHA-256 correspondente.')
    else add(1,'BACKUP','Confira relógio e agendamento. Gere uma cópia atual.')
  } catch {
    add(1,'BACKUP','Confira destino, leitura e SHA-256. Gere e teste nova cópia sem substituir a anterior.')
  }
  add(0,'CONTA','Confirme manualmente a conta original antes de parear. Use pasta exclusiva por conta.')
  return checks
}

async function main(args) {
  let checks
  try {
    if (![1,2].includes(args.length) || (args.length === 2 && !path.isAbsolute(args[1]))) throw Error()
    checks = await diagnose(...args)
  } catch {
    checks = [{nivel:2,codigo:'PASTA',mensagem:'Informe pastas locais absolutas acessíveis. Uso: node live/diagnostico.cjs PASTA [BACKUPS]'}]
  }
  console.log(JSON.stringify({checks}))
  process.exitCode = Math.max(...checks.map(c => c.nivel))
}
module.exports = { diagnose }
if (require.main === module) main(process.argv.slice(2))
