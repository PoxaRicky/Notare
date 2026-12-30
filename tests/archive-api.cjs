'use strict'
const {simulatedChannel}=require('./simulated-channel.cjs')
const test=require('node:test')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const {createArchiveApi}=require('../live/archive-api.cjs')

test('Fluxo HTTP do acervo sem atendimento ativo, busca, recuperação e download',async t=>{
  const fs=require('node:fs'),path=require('node:path')
  const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-acervo-'))
  const password='teste-do-acervo',phone='5511900000011'
  let hooks
  const server=require('../live/server.cjs').createServer({home,origin:'',adminPassword:password,
    createChannel(api){
      hooks=simulatedChannel(api)
      return {close(){},async downloadArchive(){
        return {data:Buffer.from('%PDF-1.4 simulado'),name:'minuta.pdf',mime:'application/pdf'}
      }}
    }})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(async()=>{await server.shutdown();fs.rmSync(home,{recursive:true,force:true})})
  const origin='http://127.0.0.1:'+server.address().port
  const headers={origin,'content-type':'application/json'}
  const post=body=>fetch(origin+'/api/action',{method:'POST',headers,body:JSON.stringify(body)})
  const get=route=>fetch(origin+'/api/'+route,{headers})
  const login=await post({action:'login',login:'admin',password})
  headers.cookie=login.headers.get('set-cookie').split(';')[0]
  hooks.online()
  await hooks.onHistory([{phone,external:'hist-doc',direction:'in',at:1234,kind:'document',
    name:'Serviço Teste',text:'Minuta.pdf',reference:Buffer.from('ref-simulada')}])
  const result=await (await get('whatsapp?q=minuta')).json()
  assert.equal(result.contacts[0].phone,phone)
  assert.equal(result.contacts[0].chatId,null)
  const page=async()=> (await (await get('history?phone='+phone)).json()).messages[0]
  const row=await page()
  assert.equal(row.recoverable,true)
  const recovery=await post({action:'recoverMedia',phone,messageId:row.id})
  assert.equal(recovery.status,200)
  assert.equal((await recovery.json()).chats.length,0)
  const url=(await page()).media.url
  const download=await fetch(origin+url,{headers})
  assert.equal(download.status,200)
  assert.equal(await download.text(),'%PDF-1.4 simulado')
  assert.equal((await fetch(origin+url)).status,401)
})

test('Acervo por setor, buscas, anexos, avaliações e recuperação',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(`CREATE TABLE chats(id,phone,sector);
    INSERT INTO chats VALUES('c','5511000000000','notas');
    CREATE TABLE survey_inputs(external);
    INSERT INTO survey_inputs VALUES('avaliacao');`)
  const phone='5511000000000',logs=[],headers={}
  const res={setHeader:(k,v)=>headers[k]=v,end:x=>x}
  const notas={id:'1',role:'notas'},outro={id:'2',role:'protesto'}
  const api=createArchiveApi({db,visible:(u,c)=>u.role===c.sector,
    audit:(...v)=>logs.push(v),broadcast(){},channel:{},archive:{
      list:(q,start,limit,sector)=>{
        assert.deepEqual([q,start,limit,sector],['ata',0,50,'notas'])
        return {contacts:[{phone,name:'Teste',secret:true}],more:false}
      },
      page:()=>({messages:[{direction:'note'},{direction:'in',external:'avaliacao'},{direction:'out',text:'oi'}]}),
      media:()=>({phone,data:Buffer.from('fake'),name:'bad\r\n/test.html',mime:'text/html'}),
      recover:async (p,id)=>p===phone&&id==='abc'
    }})
  const get=(u,path,query={})=>api.get(u,path,new URLSearchParams(query),res,(code,data)=>data)
  const list=await get(notas,'/api/whatsapp',{q:'ata'})
  assert.equal(list.contacts[0].chatId,'c')
  assert.equal('secret' in list.contacts[0],false)
  assert.deepEqual((await get(notas,'/api/history',{phone})).messages,[{direction:'out',text:'oi'}])
  await assert.rejects(get(outro,'/api/history',{phone}),{codeHTTP:403})
  await assert.rejects(get(outro,'/api/archive-media/abc'),{codeHTTP:403})
  const request={action:'recoverMedia',phone,messageId:'abc'}
  await assert.rejects(api.action(outro,request),{codeHTTP:403})
  assert.equal(logs.length,0)
  await api.action(notas,request)
  await get(notas,'/api/archive-media/abc')
  assert.equal(headers['Content-Type'],'application/octet-stream')
  assert.match(headers['Content-Disposition'],/^attachment/)
  assert.doesNotMatch(headers['Content-Disposition'],/[\r\n]/)
  assert.equal(logs.length,2)
})
