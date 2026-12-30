'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { DatabaseSync } = require('node:sqlite')
const { diagnose } = require('../live/diagnostico.cjs')

function fixture(t) {
  const home = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'SEGREDO-'))
  t.after(() => fs.rmSync(home,{recursive:true,force:true}))
  return home
}
function cli(...args) {
  const result = spawnSync(process.execPath,[require.resolve('../live/diagnostico.cjs'),...args],{encoding:'utf8'})
  assert.equal(result.stderr,'')
  assert.doesNotMatch(result.stdout,/SEGREDO|5511999999999/)
  return [result.status,JSON.parse(result.stdout).checks]
}

test('pasta ausente e banco inválido sem criação ou vazamento',t => {
  const home = fixture(t)
  assert.equal(cli(path.join(home,'SEGREDO'))[0],2)
  assert.equal(cli(home)[0],2)
  assert.deepEqual(fs.readdirSync(home),[])
  fs.writeFileSync(path.join(home,'notare.sqlite'),'SEGREDO')
  assert.equal(cli(home)[0],2)
})

test('SQLite sintético, diário, validade e divergência da cópia',async t => {
  const home = fixture(t)
  const file = path.join(home,'notare.sqlite')
  const db = new DatabaseSync(file)
  db.exec("CREATE TABLE chats(phone TEXT); INSERT INTO chats VALUES('5511999999999')")
  db.close()
  const dir = path.join(home,'backups')
  fs.mkdirSync(dir)
  const name = 'notare-20260101T010101Z-abcd.sqlite'
  const copy = path.join(dir,name)
  const bytes = fs.readFileSync(file)
  fs.copyFileSync(file,copy)
  fs.writeFileSync(copy+'.sha256',createHash('sha256').update(bytes).digest('hex')+'  '+name+'\n')
  const [status,checks] = cli(home)
  assert.ok(status <= 1)
  assert.equal(checks.find(c=>c.codigo==='BACKUP').nivel,0)
  assert.deepEqual(fs.readFileSync(file),bytes)
  assert.deepEqual(fs.readdirSync(home).sort(),['backups','notare.sqlite'])
  const later = await diagnose(home,dir,Date.now()+37*3600000)
  assert.equal(later.find(c=>c.codigo==='BACKUP').nivel,1)
  fs.writeFileSync(file+'-wal','SEGREDO')
  fs.writeFileSync(copy+'.sha256','SEGREDO')
  const [warning,list] = cli(home)
  assert.equal(warning,1)
  for (const code of ['BACKUP','DIARIO']) assert.equal(list.find(c=>c.codigo===code).nivel,1)
})