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

test('busca e prévias isolam setores, notas, pesquisas e exclusões',t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(`CREATE TABLE chats(id,phone,name,sector);
    CREATE TABLE messages(id,chatId,external,at,direction,text,deletedAt);
    CREATE TABLE survey_inputs(external);
    INSERT INTO chats VALUES(1,'5511999990000','João','notas');
    INSERT INTO messages VALUES('m1',1,'ok',400,'out','Certidão',NULL),
      ('m2',1,NULL,500,'note','segredo',NULL),('m3',1,'gone',600,'out','segredo',700);
    INSERT INTO survey_inputs VALUES('rating')`)
  const a=createArchive(db)
  a.ingest([{...row('gone',600),direction:'out',text:'segredo'},
    {...row('rating',800),text:'segredo'},row('a',100),row('b',200,other),
    {phone:other,name:'José',contact:true}])
  assert.equal(a.list('segredo').contacts.length,0)
  assert.equal(a.page(phone,null,50,'segredo').messages.length,0)
  assert.equal(a.page(phone,null,50,'certidao').messages[0].id,'m1')
  assert.equal(a.page(phone).messages.length,1)
  assert.equal(a.list('joao',0,50,'notas').contacts[0].preview,'Certidão')
  assert.equal(a.list('',0,50,'protesto').contacts.length,0)
  assert.equal(a.list('',0,50,'notas').contacts.length,1)
  assert.equal(a.list('jose').contacts[0].phone,other)
  assert.equal(a.list('',0,1).more,true)
})
