'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { DatabaseSync } = require('node:sqlite')
const { createArchive } = require('../live/archive.cjs')

test('scoped large archive pagination and replay', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  let owner = '5511111111111', changes = 0
  const archive = createArchive(db, () => changes++, () => owner)
  const rows = Array.from({length:20000}, (_,i) => ({
    phone:String(5520000000000+i), external:'same', at:1+Math.floor(i/2),
    direction:'in', text:'synthetic '+i, name:'Contact '+i
  }))
  function measure(label, fn) {
    const start = performance.now()
    fn()
    t.diagnostic(label+' '+(performance.now()-start).toFixed(1)+' ms')
  }
  function ingest(expected) {
    for (let i=0;i<rows.length;i+=250)
      assert.equal(archive.ingest(rows.slice(i,i+250)),expected)
  }
  measure('insert',()=>ingest(250))
  changes = 0
  measure('replay',()=>ingest(0))
  t.diagnostic('replay notifications '+changes)
  measure('20 deep pages',()=>{
    for (let i=0;i<20;i++) {
      const page = archive.list('',19950)
      assert.equal(page.more,false)
      assert.equal(page.contacts.length,50)
      assert.equal(page.contacts[0].phone,rows[48].phone)
      assert.equal(page.contacts[49].name,rows[1].name)
    }
  })
  assert.equal(archive.list('',0,50,['private']).contacts.length,0)
  owner = '5533333333333'
  assert.equal(archive.ingest([{...rows[0],name:'Other',text:'private'}]),1)
  assert.deepEqual(archive.list().contacts.map(c=>c.preview),['private'])
  assert.equal(archive.list('synthetic').contacts.length,0)
  assert.equal(changes,1)
})
