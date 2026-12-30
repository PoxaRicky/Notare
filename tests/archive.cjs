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

test('contas separam nomes, buscas, arquivos e cursores sem incorporar dados locais',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const legacy=createArchive(db)
  legacy.ingest([{...row('same',1),name:'Legacy'}])
  db.exec(`CREATE TABLE chats(id,phone,name,sector,status,ownerId,transferPending,pendingOwnerId);
    CREATE TABLE messages(id,chatId,external,at,direction,text);
    CREATE TABLE survey_inputs(external);
    INSERT INTO chats VALUES(1,'5511999990000','Local','a','open',7,0,NULL);
    INSERT INTO messages VALUES('m',1,'same',2,'in','Local');
    INSERT INTO survey_inputs VALUES('same')`)
  let owner=''
  const a=createArchive(db,undefined,()=>owner)
  const item={...row('same',10),name:'Ana',text:'Certidão',kind:'image',reference:Buffer.from('ref')}
  assert.equal(a.ingest([item]),0)
  owner='5511888881111'
  assert.equal(a.ingest([item,item,row('new',20),row('older',5,other)]),3)
  assert.equal(a.oldest(phone).at,10)
  assert.equal(a.contactName(phone),'Ana')
  assert.equal(a.list('local').contacts.length,0)
  assert.equal(a.list('certidao').contacts[0].preview,'oi')
  assert.equal(a.list('',0,1).more,true)
  assert.equal(a.list('',1,1).contacts[0].phone,other)
  assert.equal(a.list('',0,50,['a'],8).contacts.length,0)
  assert.equal(a.list('',0,50,['a'],7).contacts.length,1)
  const cursor=a.page(phone,null,1).nextBefore
  const id=a.page(phone,cursor,1,'certidao').messages[0].id
  const channel={downloadArchive:async()=>({data:Buffer.from('A'),mime:'image/png',name:'a.png'})}
  assert.equal(await a.recover(phone,id,channel),true)
  owner='5511888882222'
  assert.equal(a.oldest(phone),null)
  assert.equal(a.contactName(phone),null)
  assert.equal(a.ingest([{...item,name:'Bia',text:'B'}]),1)
  assert.equal(a.list('certidao').contacts.length,0)
  assert.equal(a.list().contacts[0].name,'Bia')
  assert.throws(()=>a.page(phone,cursor),RangeError)
  assert.equal(a.media(id),null)
  assert.equal(await a.recover(phone,id,channel),false)
  const bid=a.page(phone).messages[0].id
  const pending=a.recover(phone,bid,channel)
  owner=''
  assert.equal(await pending,false)
  assert.equal(a.list().contacts.length,0)
  assert.equal(a.page(phone).messages.length,0)
  assert.equal(a.media(id),null)
  owner='5511888882222'
  assert.equal(a.media(bid),null)
  owner='5511888881111'
  assert.equal(a.media(id).data.toString(),'A')
  assert.equal(legacy.contactName(phone),'Legacy')
  assert.equal(legacy.oldest(phone).at,1)
})

test('chats sincronizados sem mensagens respeitam conta, acesso, busca e paginação',t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(`CREATE TABLE chats(phone,sector);
    INSERT INTO chats VALUES('5511999990000','a')`)
  let owner='5511888881111'
  const a=createArchive(db,undefined,()=>owner)
  const chat={phone,contact:true,chat:true,name:'',at:300}
  a.ingest([{phone:other,contact:true,name:'Agenda'},chat])
  assert.equal(a.hasContact(other),false)
  assert.equal(a.hasContact(phone),true)
  assert.equal(a.list().contacts.length,1)
  assert.equal(a.list().contacts[0].name,phone)
  assert.equal(a.list().contacts[0].preview,'')
  assert.equal(a.oldest(phone),null)
  assert.deepEqual(a.page(phone).messages,[])
  a.ingest([{...chat,name:'José',at:100},{...chat,phone:other,at:200}])
  assert.equal(a.list('jose',0,50,['a']).contacts[0].lastAt,300)
  assert.equal(a.list('',0,50,['b']).contacts.length,0)
  assert.equal(a.list('',0,1).more,true)
  assert.equal(a.list('',1,1).contacts[0].phone,other)
  a.ingest([row('first',50),{...chat,at:400}])
  assert.equal(a.list('jose').contacts[0].preview,'oi')
  assert.equal(a.list('jose').contacts[0].lastAt,50)
  assert.equal(a.hasContact(phone),true)
  owner='5511888882222'
  assert.equal(a.hasContact(phone),false)
  assert.equal(a.list().contacts.length,0)
  a.ingest([row('first',50)])
  assert.equal(a.hasContact(phone),true)
  owner=''
  assert.equal(a.hasContact(phone),false)
})

test('busca separa agenda e conteúdo, pagina os dois e respeita permissões e conta',t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(`CREATE TABLE chats(phone,sector,status,ownerId,transferPending,pendingOwnerId);
    INSERT INTO chats VALUES('5511999990000','a','open',7,0,NULL)`)
  let owner='5511888881111'
  const a=createArchive(db,undefined,()=>owner)
  a.ingest([{phone:other,contact:true,savedName:'Ána'},
    {phone:'5511999990002',contact:true,name:'Ana Maria'},
    {phone:'5511999990003',contact:true,name:'Mariana'},
    {...row('old',1),text:'ÁNA chegou',profileName:'João'},
    {...row('new',2),text:'Olá Ana'},
    {...row('x',3),text:'Outro'}])
  const first=a.search('ANA',0,1)
  assert.equal(first.more,true)
  assert.equal(first.contacts[0].phone,other)
  assert.equal(first.messages[0].name,'João')
  assert.equal(first.messages[0].text,'Olá Ana')
  assert.equal(a.search('ana',1,1).messages[0].at,1)
  assert.deepEqual(a.search('ana').contacts.map(c=>c.name),['Ána','Ana Maria','Mariana'])
  assert.equal(a.search('+55 (11) 99999-0001').contacts[0].phone,other)
  assert.equal(a.search('joao').messages.length,0)
  assert.equal(a.search('ana',0,50,['a'],7).contacts.length,0)
  assert.equal(a.search('ana',0,50,['a'],7).messages.length,2)
  assert.equal(a.search('ana',0,50,['a'],8).messages.length,0)
  assert.equal(a.search('ana',0,50,['b'],7).messages.length,0)
  owner='5511888882222'
  assert.deepEqual(a.search('ana'),{contacts:[],messages:[],more:false})
})

test('identidade preserva origem, ignora máscaras e aceita esquema antigo',t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(`CREATE TABLE wa_contacts(account TEXT,phone TEXT,name TEXT,priority INTEGER,PRIMARY KEY(account,phone));
    INSERT INTO wa_contacts VALUES('5511888881111','5511999990000','Antigo',2)`)
  let owner='5511888881111'
  const a=createArchive(db,undefined,()=>owner)
  assert.equal(a.identity(phone).savedName,null)
  assert.equal(a.contactName(phone),'Antigo')
  a.ingest([{phone,pushName:'Perfil',savedName:'+55·····92',username:'abc',chat:true}])
  assert.equal(a.contactName(phone),'Perfil')
  a.ingest([{phone,savedName:'Agenda'},{phone,profileName:'Novo'},{phone,name:'+55·····92'}])
  assert.deepEqual(a.identity(phone),{savedName:'Agenda',profileName:'Novo',username:'abc'})
  assert.equal(a.list().contacts[0].name,'Agenda')
  owner=''
  assert.deepEqual(a.identity(phone),{savedName:null,profileName:null,username:null})
})

test('contexto inclui alvo antigo com empate e rejeita outro telefone ou conta',t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  let owner='5511888881111'
  const a=createArchive(db,undefined,()=>owner)
  a.ingest(Array.from({length:150},(_,i)=>row(String(i),100)))
  const target=a.page(phone,null,100).messages[80]
  const page=a.around(phone,target.id)
  assert.equal(page.messages[24].id,target.id)
  assert.equal(page.messages.length,50)
  assert.ok(page.nextBefore)
  assert.throws(()=>a.around(other,target.id),RangeError)
  owner='5511888882222'
  assert.throws(()=>a.around(phone,target.id),RangeError)
})

test('retoma downloads pendentes já sincronizados, faz prefetch ao abrir e resolve por external',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  let owner='5511888881111'
  let mediaSignals=0
  const a=createArchive(db,saved=>{if(saved)mediaSignals++},()=>owner)
  a.ingest([
    {phone,external:'ext-doc',at:1000,direction:'in',kind:'document',text:'[Documento indisponível]\nminuta.docx',reference:Buffer.from('ref-1')},
    {phone,external:'ext-big',at:2000,direction:'in',kind:'video',text:'[Vídeo indisponível]',reference:Buffer.from('ref-2')}
  ])
  assert.equal(a.page(phone).messages.every(m=>!m.media&&m.recoverable),true)
  const big=Buffer.alloc(11*1024*1024,0x41)
  const channel={async downloadArchive(meta){
    if(meta.external==='ext-doc')return {data:Buffer.from('PK\x03\x04docx'),mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',name:'minuta.docx'}
    return {data:big,mime:'video/mp4',name:'video.mp4'}
  }}
  a.resumeDownloads(channel)
  for(let i=0;i<60&&a.page(phone).messages.some(m=>!m.media);i++)await new Promise(r=>setTimeout(r,20))
  const msgs=a.page(phone).messages
  assert.equal(msgs.every(m=>!!m.media&&!m.recoverable),true)
  assert.equal(msgs.find(m=>m.external==='ext-doc').media.name,'minuta.docx')
  assert.equal(msgs.find(m=>m.external==='ext-big').media.size,big.length)
  assert.equal(a.mediaByExternal(phone,'in','ext-doc')?.name,'minuta.docx')
  assert.ok(mediaSignals>=2)
})
