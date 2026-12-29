'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { DatabaseSync } = require('node:sqlite')
const { createArchive } = require('../live/archive.cjs')
const phone = '5511999990000', other = '5511999990001'
const row = (external,at,number=phone) => ({phone:number,external,at,direction:'in',text:'oi',kind:'text'})

test('isolamento, deduplicação, cursor por contato e desempate estável', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const a = createArchive(db)
  assert.equal(a.ingest([row('a',100),row('b',100),row('c',200),row('a',100,other),row('a',100)]),4)
  assert.equal(a.ingest([row('a',100)]),0)
  const first = a.page(phone,null,2)
  assert.equal(first.messages[0].external,'c')
  const last = a.page(phone,first.nextBefore,2)
  assert.equal(last.nextBefore,null)
  assert.deepEqual([...first.messages,...last.messages].map(m=>m.external).sort(),['a','b','c'])
  assert.throws(()=>a.page(other,first.nextBefore))
  assert.equal(a.page(other).messages.length,1)
  assert.equal(a.oldest(phone).at,100)
  assert.throws(()=>a.ingest(Array(251).fill(row('d',1))))
})

test('âncora da conversa atual é restrita ao telefone e exige ID do WhatsApp', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(`CREATE TABLE chats(id,phone); CREATE TABLE messages(chatId,external,at,direction);
    INSERT INTO chats VALUES(1,'5511999990000'),(2,'5511999990001');
    INSERT INTO messages VALUES(1,NULL,10,'in'),(1,'live',500,'out')`)
  const a = createArchive(db)
  assert.equal(a.oldest(other),null)
  assert.equal(a.oldest(phone).external,'live')
  a.ingest([row('a',100),{...row('live',500),direction:'out'}])
  assert.equal(a.page(phone).messages.length,1)
  assert.equal(a.oldest(phone).external,'a')
})
