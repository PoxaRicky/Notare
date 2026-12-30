// node --test tests/ux-archive-actions.cjs — Testes isolados com mock HTTP/SSE + Chrome/Edge local.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const http=require('node:http')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {setTimeout:delay}=require('node:timers/promises')
const {connect,browser}=require('./fluxos.cjs')

const rootDir=path.resolve(__dirname,'..')
const publicDir=path.join(rootDir,'live','public')
const visualDir=path.join(rootDir,'visual')
const png1x1=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')

function createMockServer(){
  const streams=new Set()
  const stats={actions:[],whatsappHits:[],historyHits:[],archiveMediaHits:[]}
  const account=require('./simulated-channel.cjs').session()
  let logged=null
  let failEdit=false,failDelete=false,failRecover=false
  let recoveredSet=new Set()
  let extraPhoneHistory=false

  const users=[
    {id:'u-admin',name:'Administrador Geral',jobTitle:'Tabelião',login:'admin',role:'admin',active:true},
    {id:'u-ana',name:'Ana Clara',jobTitle:'Escrevente',login:'ana',role:'notas',active:true},
    {id:'u-carlos',name:'Carlos Souza',jobTitle:'Auxiliar de Protesto',login:'carlos',role:'protesto',active:true}
  ]

  const settings={
    awayEnabled:false,awayText:'',start:'08:00',end:'17:00',
    flowEnabled:false,
    welcomeText:'Olá! Bem-vindo.',
    claimText:'Olá! Sou {nome}, vou seguir com seu atendimento.',
    services:[{label:'Notas',sector:'notas'}]
  }

  const baseTime=Date.UTC(2026,11,28,14,0,0)
  const chats=[
    {
      id:'c1',phone:'5574999990001',name:'Cliente Notas',sector:'notas',ownerId:'u-admin',
      pendingOwnerId:null,transferPending:false,
      status:'open',createdAt:baseTime,updatedAt:baseTime+500000,closedAt:null,
      tags:[],cpf:'',protocol:'NT-2026-1001',service:'Escritura',
      protocols:[{protocol:'NT-2026-1001',startedAt:baseTime,closedAt:null,ownerId:'u-admin'}],
      messages:[
        {id:'m-in',external:'ext-in',at:baseTime,direction:'in',text:'Oi, preciso de escritura',userId:null,status:'received',media:null,canEdit:false,canDelete:false},
        {id:'m-auto',external:'ext-auto',at:baseTime+5000,direction:'out',text:'Protocolo gerado',userId:null,authorName:'Atendimento automático',status:'sent',media:null,canEdit:false,canDelete:false},
        {id:'m-note',external:null,at:baseTime+8000,direction:'note',text:'NOTA SECRETA INTERNA EQUIPE',userId:'u-admin',authorName:'Administrador Geral',status:'internal',media:null,canEdit:false,canDelete:false},
        {id:'m-human-1',external:'ext-h1',at:baseTime+10000,direction:'out',text:'Texto original editável',userId:'u-admin',authorName:'Administrador Geral',authorJobTitle:'Tabelião',status:'sent',media:null,editedAt:null,deletedAt:null,canEdit:true,canDelete:true},
        {id:'m-human-2',external:'ext-h2',at:baseTime+15000,direction:'out',text:'Texto para apagar',userId:'u-admin',authorName:'Administrador Geral',authorJobTitle:'Tabelião',status:'sent',media:null,editedAt:null,deletedAt:null,canEdit:false,canDelete:true},
        {id:'m-local-media',external:'ext-lm',at:baseTime+18000,direction:'in',text:'Anexo do sistema',userId:null,status:'received',media:{id:'med-local-1',name:'local.png',mime:'image/png',size:1200},canEdit:false,canDelete:false}
      ],
      records:[]
    },
    {
      id:'c2',phone:'5574999990002',name:'Cliente Fila Transferida',sector:'notas',ownerId:null,
      pendingOwnerId:null,transferPending:true,
      status:'open',createdAt:baseTime-10000,updatedAt:baseTime+200000,closedAt:null,
      tags:[],cpf:'',protocol:'NT-2026-1002',service:'Procuração',
      protocols:[{protocol:'NT-2026-1002',startedAt:baseTime-10000,closedAt:null,ownerId:null}],
      messages:[{id:'m2-1',external:'ext-2-1',at:baseTime-10000,direction:'in',text:'Aguardando fila',userId:null,status:'received',media:null}],
      records:[]
    }
  ]

  const allArchiveContacts=[
    {phone:'5574999990001',name:'Cliente Notas',chatId:'c1',lastAt:baseTime+500000,preview:'Oi <img src=x onerror=alert(1)>'},
    {phone:'5574999990002',name:'Cliente Fila Transferida',chatId:'c2',lastAt:baseTime+200000,preview:'Aguardando fila'},
    {phone:'5574888880099',name:'Contato Antigo Sem ChatId',chatId:null,lastAt:baseTime-86400000,preview:'Conversa anterior ao sistema'}
  ]

  function buildState(){
    if(!logged)return {me:null,users:[],chats:[],shortcuts:[],settings:{},wa:{status:'offline',typing:[]},audit:[]}
    const isAdmin=logged.role==='admin'
    return {
      me:logged,
      users:users.map(u=>isAdmin||u.id===logged.id?u:{...u,login:''}),
      chats:chats.filter(c=>isAdmin||c.sector===logged.role),
      shortcuts:[],
      settings,
      wa:{...account,status:'online',qr:null,error:null,typing:[]},
      audit:[],
      ranking:isAdmin?[]:undefined
    }
  }

  function broadcast(){for(const r of streams)r.write('data: 1\n\n')}

  function archiveMsgsFor(phone,before,q){
    if(phone==='5574999990001'){
      if(q){
        const items=[
          {id:'arch-doc',external:'ext-doc',at:baseTime-30000,direction:'in',text:'Segue contrato',kind:'document',media:{id:'doc-1',name:'contrato-especial.pdf',mime:'application/pdf',size:4096,url:'/api/archive-media/doc-1'},recoverable:false},
          {id:'m-note-leaked',external:null,at:baseTime-20000,direction:'note',text:'NOTA SECRETA INTERNA EQUIPE',kind:'note',media:null,recoverable:false}
        ]
        return {messages:items.filter(x=>(x.text+''+(x.media?.name||'')).toLowerCase().includes(q.toLowerCase())),nextBefore:null}
      }
      if(!before){
        const recDone=recoveredSet.has('arch-rec')
        return {
          messages:[
            // Duplicada com m-in por external
            {id:'arch-dup',external:'ext-in',at:baseTime,direction:'in',text:'Oi, preciso de escritura',kind:'text',media:null,recoverable:false},
            // Imagem arquivada via media.url autenticada
            {id:'arch-img',external:'ext-img',at:baseTime-60000,direction:'in',text:'Foto do documento',kind:'image',media:{id:'img-1',name:'rg.png',mime:'image/png',size:2048,url:'/api/archive-media/img-1'},recoverable:false},
            // Documento PDF arquivado via media.url
            {id:'arch-doc',external:'ext-doc',at:baseTime-50000,direction:'in',text:'Segue contrato',kind:'document',media:{id:'doc-1',name:'contrato-especial.pdf',mime:'application/pdf',size:4096,url:'/api/archive-media/doc-1'},recoverable:false},
            // Áudio arquivado via media.url
            {id:'arch-aud',external:'ext-aud',at:baseTime-40000,direction:'in',text:'',kind:'audio',media:{id:'aud-1',name:'voz.ogg',mime:'audio/ogg',size:1500,url:'/api/archive-media/aud-1'},recoverable:false},
            // Cartão de contato (vCard)
            {id:'arch-vcard',external:'ext-vcard',at:baseTime-35000,direction:'in',text:'BEGIN:VCARD\nFN:Tabelião <script>x</script>\nTEL:+55 74 99999-0000\nEND:VCARD',kind:'contact',media:null,recoverable:false},
            // Mídia recuperável
            {id:'arch-rec',external:'ext-rec',at:baseTime-30000,direction:'in',text:'Comprovante expirado',kind:'image',
              media:recDone?{id:'rec-1',name:'recuperado.png',mime:'image/png',size:1024,url:'/api/archive-media/rec-1'}:null,
              recoverable:!recDone},
            // URL maliciosa externa deve ser rejeitada pelo frontend
            {id:'arch-evil',external:'ext-evil',at:baseTime-25000,direction:'in',text:'Link malicioso',kind:'image',
              media:{id:'med-fallback',name:'fallback.png',mime:'image/png',size:512,url:'https://evil.example/steal.png'},recoverable:false}
          ],
          nextBefore:'cur-c1-old'
        }
      }
      if(before==='cur-c1-old'){
        return {messages:[{id:'arch-older',external:'ext-older',at:baseTime-900000,direction:'out',text:'Mensagem arquivada antiga',kind:'text',media:null,recoverable:false}],nextBefore:null}
      }
    }
    if(phone==='5574888880099'){
      const list=[
        {id:'old-1',external:'ext-old-1',at:baseTime-86400000,direction:'out',text:'Atendimento antigo sem chatId',kind:'text',media:null,recoverable:false}
      ]
      if(extraPhoneHistory)list.unshift({id:'old-2',external:'ext-old-2',at:baseTime-172800000,direction:'in',text:'Histórico extra solicitado por phone',kind:'text',media:null,recoverable:false})
      return {messages:list,nextBefore:null}
    }
    return {messages:[],nextBefore:null}
  }

  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1')
    const p=url.pathname
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'")
    const json=(code,val)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(val))}

    if(req.method==='POST'&&p==='/api/action'){
      const chunks=[]
      for await(const ch of req)chunks.push(ch)
      const b=JSON.parse(Buffer.concat(chunks).toString())
      stats.actions.push(b)
      if(b.action==='login'){
        logged=users.find(u=>u.login===String(b.login||'').toLowerCase())||null
        if(!logged)return json(401,{error:'Credenciais inválidas'})
        return json(200,buildState())
      }
      if(!logged)return json(401,{error:'Sessão expirada'})
      if(b.action==='logout'){logged=null;return json(200,buildState())}
      if(b.action==='user'){
        const id=b.id||'u-new-'+users.length
        const existing=users.find(u=>u.id===id)
        if(existing){existing.name=b.name;existing.jobTitle=b.jobTitle||'';existing.role=b.role;existing.active=b.active}
        else users.push({id,name:b.name,jobTitle:b.jobTitle||'',login:b.login,role:b.role,active:b.active})
        return json(200,buildState())
      }
      if(b.action==='transfer'){
        const c=chats.find(x=>x.id===b.chatId)
        c.sector=b.sector
        c.ownerId=null
        c.pendingOwnerId=b.ownerId||null
        c.transferPending=true
        return json(200,buildState())
      }
      if(b.action==='claim'){
        const c=chats.find(x=>x.id===b.chatId)
        if(c.pendingOwnerId&&c.pendingOwnerId!==logged.id)return json(403,{error:'Aguardando aceite do designado'})
        c.ownerId=logged.id
        c.pendingOwnerId=null
        c.transferPending=false
        return json(200,buildState())
      }
      if(b.action==='send'){
        const c=chats.find(x=>x.id===b.chatId)
        c.messages.push({id:'m-s-'+Date.now(),external:'ext-s-'+Date.now(),at:Date.now(),direction:'out',text:b.text,userId:logged.id,authorName:logged.name,authorJobTitle:logged.jobTitle,status:'sent',media:null,canEdit:true,canDelete:true})
        return json(200,buildState())
      }
      if(b.action==='editMessage'){
        if(failEdit)return json(502,{error:'Falha ao enviar edição ao canal'})
        const c=chats.find(x=>x.id===b.chatId)
        const m=c.messages.find(x=>x.id===b.messageId)
        m.text=b.text
        m.editedAt=Date.now()
        return json(200,buildState())
      }
      if(b.action==='deleteMessage'){
        if(failDelete)return json(502,{error:'Falha ao enviar exclusão ao canal'})
        const c=chats.find(x=>x.id===b.chatId)
        const m=c.messages.find(x=>x.id===b.messageId)
        m.text=''
        m.deletedAt=Date.now()
        m.canEdit=false
        m.canDelete=false
        return json(200,buildState())
      }
      if(b.action==='history'){
        if(b.phone==='5574888880099')extraPhoneHistory=true
        return json(200,buildState())
      }
      if(b.action==='recoverMedia'){
        if(failRecover)return json(409,{error:'Não foi possível recuperar este arquivo. Solicite o reenvio ao contato.'})
        recoveredSet.add(b.messageId)
        return json(200,buildState())
      }
      return json(200,buildState())
    }

    if(p==='/api/state'){
      if(!logged)return json(401,{error:'Entre novamente'})
      return json(200,buildState())
    }
    if(p==='/api/events'){
      if(!logged)return json(401,{error:'Entre novamente'})
      res.writeHead(200,{'Content-Type':'text/event-stream'})
      streams.add(res)
      res.on('close',()=>streams.delete(res))
      res.write('data: 1\n\n')
      return
    }
    if(p==='/api/photo'){
      if(!logged)return json(401,{error:'Entre novamente'})
      res.writeHead(204);return res.end()
    }
    if(p==='/api/whatsapp'){
      if(!logged)return json(401,{error:'Entre novamente'})
      const q=(url.searchParams.get('q')||'').trim().toLowerCase()
      const offset=Number(url.searchParams.get('offset')||0)
      stats.whatsappHits.push({q,offset})
      const allowed=logged.role==='admin'
        ? allArchiveContacts
        : allArchiveContacts.filter(x=>x.chatId && chats.some(c=>c.id===x.chatId && c.sector===logged.role))
      const filtered=allowed.filter(x=>!q||(x.name+' '+x.phone+' '+x.preview).toLowerCase().includes(q))
      const pageSize=2
      const slice=filtered.slice(offset,offset+pageSize)
      return json(200,{contacts:slice,more:offset+pageSize<filtered.length})
    }
    if(p==='/api/history'){
      if(!logged)return json(401,{error:'Entre novamente'})
      const chatIdParam=url.searchParams.get('chatId')||''
      const phoneParam=url.searchParams.get('phone')||(chats.find(c=>c.id===chatIdParam)?.phone||'')
      const before=url.searchParams.get('before')||''
      const q=(url.searchParams.get('q')||'').trim()
      stats.historyHits.push({chatId:chatIdParam,phone:phoneParam,before,q})
      return json(200,archiveMsgsFor(phoneParam,before,q))
    }
    if(p.startsWith('/api/archive-media/')||p.startsWith('/api/media/')){
      if(!logged)return json(401,{error:'Entre novamente'})
      stats.archiveMediaHits.push(p)
      if(p.includes('doc-1')){res.writeHead(200,{'Content-Type':'application/pdf'});return res.end(Buffer.from('%PDF-1.4'))}
      if(p.includes('aud-1')){res.writeHead(200,{'Content-Type':'audio/ogg'});return res.end(Buffer.from('OggS'))}
      res.writeHead(200,{'Content-Type':'image/png'});return res.end(png1x1)
    }

    const file=p==='/'?'/index.html':p
    const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2'}
    const type=types[path.extname(file)]
    const target=file.startsWith('/visual/')?path.join(visualDir,file.slice('/visual/'.length)):path.join(publicDir,file)
    if(!type||!fs.existsSync(target)){res.writeHead(404);return res.end('Not found')}
    res.setHeader('Content-Type',type)
    fs.createReadStream(target).pipe(res)
  })

  return {
    server,stats,broadcast,
    setFailures(opts){({failEdit=failEdit,failDelete=failDelete,failRecover=failRecover}=opts)},
    async close(){
      for(const r of streams)r.end()
      await new Promise(resolve=>server.close(resolve))
    }
  }
}

async function openTab(base,mobile){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'notare-uxarch-'))
  const profile=path.join(tmp,'browser')
  const child=spawn(browser,['--headless=new','--user-data-dir='+profile,'--remote-debugging-port=0',
    '--no-first-run','--disable-extensions','--disable-background-networking','--disable-sync',
    '--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--proxy-bypass-list=127.0.0.1','--proxy-server=http://127.0.0.1:1','about:blank'],
    {windowsHide:true,stdio:'ignore'})
  const exited=once(child,'exit')
  const cdp=await connect(profile,base)
  const tab=await cdp.tab(mobile?{width:390,height:800,deviceScaleFactor:1,mobile:true}:{width:1280,height:860,deviceScaleFactor:1,mobile:false})
  const {run}=tab
  await run(`window.el=q=>document.querySelector(q)
    window.els=q=>[...document.querySelectorAll(q)]
    window.visible=q=>!!el(q)?.getClientRects().length
    window.click=q=>{if(!visible(q))throw Error('Controle ausente '+q);el(q).click()}
    window.fill=(q,v)=>{const n=el(q);n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}))}
    window.__confirms=[];window.__confirmResult=true
    window.confirm=msg=>{window.__confirms.push(msg);return window.__confirmResult}`)
  async function wait(expr){
    for(let i=0;i<120;i++){
      if(await run(expr))return
      await delay(50)
    }
    assert.fail('Timeout: '+expr+' | notice='+await run("el('#notice')?.textContent")+' | errors='+cdp.errors.join('; '))
  }
  async function menu(view){
    if(mobile)await run("click('[data-do=menu]')")
    await wait(`visible('[data-do=view][data-id=${view}]')`)
    await run(`click('[data-do=view][data-id=${view}]')`)
  }
  return {
    run,wait,menu,cdp,
    async cleanup(){
      await cdp.close().catch(()=>{})
      if(child.exitCode===null)child.kill()
      await exited
      fs.rmSync(tmp,{recursive:true,force:true,maxRetries:6,retryDelay:200})
    }
  }
}

for(const mobile of [false,true])test('Assinatura, transferência pendente, editar/apagar msg e Acervo Olhinho ('+(mobile?'móvel':'desktop')+')',{timeout:90000,skip:!browser},async t=>{
  const mock=createMockServer()
  mock.server.listen(0,'127.0.0.1')
  await once(mock.server,'listening')
  const base='http://127.0.0.1:'+mock.server.address().port
  const ui=await openTab(base,mobile)
  t.after(async()=>{await ui.cleanup();await mock.close()})

  // 1. Login admin e validar cadastro de usuário com Nome completo + Função separados do perfil + prévia assinatura em negrito
  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','admin');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")

  await ui.menu('team')
  await ui.wait("visible('[data-do=user]')")
  assert.ok(await ui.run("el('#page').textContent.includes('Ana Clara') && el('#page').textContent.includes('Escrevente')"))
  await ui.run("click('[data-do=user]')")
  await ui.wait("visible('#user-sig-preview')")
  await ui.run("fill('dialog [name=name]','Maria Clara Silva');fill('dialog [name=jobTitle]','Escrevente Substituta');fill('dialog [name=login]','maria');fill('dialog [name=password]','12345678')")
  assert.equal(await ui.run("el('#user-sig-preview').textContent"),'Maria Clara Silva - Escrevente Substituta:')
  // Validação contra asterisco
  await ui.run("fill('dialog [name=jobTitle]','Escrevente*');click('dialog .primary')")
  await ui.wait("el('#notice').textContent.includes('asterisco')")
  await ui.run("fill('dialog [name=jobTitle]','Escrevente Substituta');click('dialog .primary')")
  await ui.wait("el('#notice').textContent==='Alterações salvas'")
  const userAction=mock.stats.actions.filter(a=>a.action==='user').at(-1)
  assert.equal(userAction.name,'Maria Clara Silva')
  assert.equal(userAction.jobTitle,'Escrevente Substituta')
  assert.equal(userAction.role,'triagem')

  // 2. Configurações: saudação ao assumir independe do menu + aviso de transferência
  await ui.menu('config')
  await ui.wait("visible('#flow-settings')")
  assert.ok(await ui.run("el('#flow-settings').textContent.includes('independe do menu')"))
  assert.ok(await ui.run("el('#preview-claim').textContent.includes('Administrador Geral - Tabelião')"))

  // 3. Atendimento c1: assinatura em negrito no compositor, menu editar/apagar apenas em msgs humanas permitidas
  await ui.menu('desk')
  await ui.wait("visible('#list')")
  await ui.run("click('[data-do=chat][data-id=c1]')")
  await ui.wait("visible('#compose')")
  assert.equal(await ui.run("el('.compose-sign strong').textContent"),'Administrador Geral - Tabelião:')

  // Somente m-human-1 e m-human-2 têm menu (.msg-menu); entrada, automática e nota NÃO têm
  assert.equal(await ui.run("els('#history .msg-menu').length"),2)
  assert.equal(await ui.run("el('#history article:nth-child(4) strong').textContent"),'Administrador Geral - Tabelião')

  // Falha de edição não afirma entrega e mantém diálogo aberto
  mock.setFailures({failEdit:true})
  await ui.run("el('#history [data-do=editMsg][data-id=m-human-1]').closest('details').open=true;click('#history [data-do=editMsg][data-id=m-human-1]')")
  await ui.wait("visible('dialog form[data-form=editMessage]')")
  await ui.run("fill('dialog textarea','Texto corrigido');click('dialog .primary')")
  await ui.wait("el('#notice').textContent.includes('Falha')")
  assert.equal(await ui.run("!!el('dialog[open]')"),true)

  // Edição com sucesso exibe marcador Editada
  mock.setFailures({failEdit:false})
  await ui.run("click('dialog .primary')")
  await ui.wait("el('#notice').textContent.includes('Solicitação de edição enviada')")
  await ui.wait("el('#history').textContent.includes('Texto corrigido') && el('#history').textContent.includes('Editada')")

  // Apagar para todos exige confirmação; falha não afirma entrega; sucesso marca Apagada e remove menu
  await ui.run("window.__confirmResult=false;el('#history [data-do=deleteMsg][data-id=m-human-2]').closest('details').open=true;click('#history [data-do=deleteMsg][data-id=m-human-2]')")
  assert.ok(await ui.run("window.__confirms.at(-1).includes('Apagar para todos')"))
  assert.equal(mock.stats.actions.filter(a=>a.action==='deleteMessage').length,0)

  mock.setFailures({failDelete:true})
  await ui.run("window.__confirmResult=true;el('#history [data-do=deleteMsg][data-id=m-human-2]').closest('details').open=true;click('#history [data-do=deleteMsg][data-id=m-human-2]')")
  await ui.wait("el('#notice').textContent.includes('Falha')")
  assert.ok(await ui.run("el('#history').textContent.includes('Texto para apagar')"))

  mock.setFailures({failDelete:false})
  await ui.run("el('#history [data-do=deleteMsg][data-id=m-human-2]').closest('details').open=true;click('#history [data-do=deleteMsg][data-id=m-human-2]')")
  await ui.wait("el('#notice').textContent.includes('Solicitação de exclusão enviada')")
  await ui.wait("el('#history').textContent.includes('Mensagem apagada') && el('#history').textContent.includes('Apagada')")
  assert.equal(await ui.run("els('#history .msg-menu').length"),1)

  // 4. Olhinho no cabeçalho ao lado de Histórico -> Acervo pesquisável, contatos (com e sem chatId), paginação, tipos, media.url, vcard, recoverMedia, sem notas internas, sem refetch SSE
  assert.ok(await ui.run("el('header [data-do=history]').nextElementSibling?.dataset.do==='archive'"))
  await ui.run("click('header [data-do=archive]')")
  await ui.wait("visible('#archive-grid') && el('#archive-detail-body').textContent.includes('Foto do documento')")

  // Notas internas NÃO aparecem na visão do olho
  assert.equal(await ui.run("el('#archive-detail-body').textContent.includes('NOTA SECRETA INTERNA EQUIPE')"),false)
  // Deduplicação (m-in presente apenas 1 vez)
  assert.equal(await ui.run("els('#archive-detail-body article').filter(a=>a.textContent.includes('Oi, preciso de escritura')).length"),1)
  // media.url autenticada (/api/archive-media/...) usada para img, pdf, audio e download; URL externa maliciosa rejeitada para /api/media/med-fallback
  assert.equal(await ui.run("new URL(el('#archive-detail-body img[alt=\"rg.png\"]').src).pathname"),'/api/archive-media/img-1')
  assert.equal(await ui.run("new URL(el('#archive-detail-body a[download=\"contrato-especial.pdf\"]').href).pathname"),'/api/archive-media/doc-1')
  assert.equal(await ui.run("new URL(el('#archive-detail-body audio').src).pathname"),'/api/archive-media/aud-1')
  assert.equal(await ui.run("new URL(el('#archive-detail-body img[alt=\"fallback.png\"]').src).pathname"),'/api/media/med-fallback')
  // Cartão de contato renderizado e XSS escapado
  assert.ok(await ui.run("el('#archive-detail-body .vcard-box').textContent.includes('+55 74 99999-0000')"))
  assert.equal(await ui.run("!!el('#archive-detail-body script')"),false)

  // Filtros por tipo (sem disparar refetch)
  const histHitsBeforeFilter=mock.stats.historyHits.length
  await ui.run("click('[data-do=archiveType][data-id=audio]')")
  assert.equal(await ui.run("els('#archive-detail-body article').length"),1)
  await ui.run("click('[data-do=archiveType][data-id=contact]')")
  assert.equal(await ui.run("els('#archive-detail-body article').length"),1)
  await ui.run("click('[data-do=archiveType][data-id=all]')")
  assert.equal(mock.stats.historyHits.length,histHitsBeforeFilter)

  // Recuperar mídia arquivada (falha primeiro, depois sucesso)
  mock.setFailures({failRecover:true})
  await ui.run("click('[data-do=recoverMedia][data-id=arch-rec]')")
  await ui.wait("el('#archive-detail-alert').textContent.includes('Não foi possível recuperar')")
  mock.setFailures({failRecover:false})
  await ui.run("click('[data-do=recoverMedia][data-id=arch-rec]')")
  await ui.wait("!!el('#archive-detail-body img[alt=\"recuperado.png\"]')")
  assert.equal(await ui.run("new URL(el('#archive-detail-body img[alt=\"recuperado.png\"]').src).pathname"),'/api/archive-media/rec-1')

  // Paginação de mensagens anteriores
  await ui.run("click('[data-do=archiveMoreMsgs]')")
  await ui.wait("el('#archive-detail-body').textContent.includes('Mensagem arquivada antiga')")

  // Busca por texto/arquivo no acervo (sem expor notas internas!)
  await ui.run("fill('#archive-msg-q','contrato')")
  await ui.wait("el('#archive-detail-body').textContent.includes('contrato-especial.pdf') && els('#archive-detail-body article').length===1")
  assert.equal(await ui.run("el('#archive-detail-body').textContent.includes('NOTA SECRETA')"),false)

  // SSE não dispara refetch no acervo
  const wpHitsBefore=mock.stats.whatsappHits.length
  const hHitsBefore=mock.stats.historyHits.length
  mock.broadcast();await delay(200)
  assert.equal(mock.stats.whatsappHits.length,wpHitsBefore)
  assert.equal(mock.stats.historyHits.length,hHitsBefore)

  // Paginação de contatos (50 por vez; mock pagina de 2 em 2) e seleção de contato antigo SEM chatId
  if(mobile)await ui.run("click('[data-do=archiveBack]')")
  await ui.wait("visible('[data-do=archiveMoreContacts]')")
  assert.equal(await ui.run("!!el('#archive-contacts-list img[src=x]')"),false)
  await ui.run("click('[data-do=archiveMoreContacts]')")
  await ui.wait("el('#archive-contacts-list').textContent.includes('Contato Antigo Sem ChatId')")
  await ui.run("click('[data-do=archiveSelect][data-id=\"5574888880099\"]')")
  await ui.wait("el('#archive-detail-body').textContent.includes('Atendimento antigo sem chatId')")
  await ui.run("click('[data-do=archiveRequest]')")
  await ui.wait("el('#archive-status').textContent.includes('Recarregar')")
  await ui.run("click('[data-do=archiveReload]')")
  await ui.wait("el('#archive-detail-body').textContent.includes('Histórico extra solicitado por phone')")
  if(mobile)assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))
  await ui.run("click('dialog [data-do=cancel]')")

  // Integração com Histórico existente (mídia via media.url e botão 👁 Acervo sem erro de showModal)
  await ui.run("click('header [data-do=history]')")
  await ui.wait("visible('#history-scroll') && !!el('#history-scroll img[alt=\"rg.png\"]')")
  assert.equal(await ui.run("el('#history-scroll').textContent.includes('NOTA SECRETA INTERNA EQUIPE')"),false)
  await ui.run("click('dialog [data-do=archive]')")
  await ui.wait("visible('#archive-grid')")
  await ui.run("click('dialog [data-do=cancel]')")

  // 5. Transferir para designado (Ana) -> aviso ao cliente, bloqueia compositor até aceite explícito de Ana
  await ui.run("click('[data-do=transfer]')")
  await ui.wait("visible('dialog form[data-form=transfer]')")
  assert.ok(await ui.run("el('dialog').textContent.includes('aviso de encaminhamento')"))
  await ui.run("fill('dialog [name=ownerId]','u-ana');click('dialog .primary')")
  await ui.wait("el('header').textContent.includes('Aguardando aceite') && !visible('#compose')")
  assert.equal(await ui.run("!!el('[data-do=claim]')"),false)

  // Logout e login como Ana (não-admin): aceita transferência designada e aceita fila + vê apenas setor permitido no Acervo
  if(mobile)await ui.run("click('[data-do=menu]')")
  await ui.run("click('[data-do=logout]')")
  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','ana');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  await ui.menu('desk')
  await ui.wait("visible('#queue')")
  await ui.run("click('#filters [data-id=waiting]')")
  await ui.wait("visible('#list [data-id=c1]') && visible('#list [data-id=c2]')")
  assert.ok(await ui.run("el('#list [data-id=c1]').textContent.includes('Aceite pendente · para você')"))
  assert.ok(await ui.run("el('#list [data-id=c2]').textContent.includes('Transferida para a fila')"))

  // Aceitar transferência designada
  await ui.run("click('[data-do=chat][data-id=c1]')")
  await ui.wait("visible('[data-do=claim]') && el('[data-do=claim]').textContent.includes('Aceitar transferência')")
  assert.equal(await ui.run("visible('#compose')"),false)
  await ui.run("click('[data-do=claim]')")
  await ui.wait("visible('#compose')")
  assert.equal(await ui.run("el('.compose-sign strong').textContent"),'Ana Clara - Escrevente:')

  // Aceitar da fila
  if(mobile)await ui.run("click('[data-do=back]')")
  await ui.run("click('#filters [data-id=waiting]')")
  await ui.wait("visible('[data-do=chat][data-id=c2]')")
  await ui.run("click('[data-do=chat][data-id=c2]')")
  await ui.wait("visible('[data-do=claim]') && el('[data-do=claim]').textContent.includes('Assumir da fila')")
  await ui.run("click('[data-do=claim]')")
  await ui.wait("visible('#compose')")

  // Não-admin no Acervo NÃO vê contato sem chatId/fora do setor
  await ui.run("click('header [data-do=archive]')")
  await ui.wait("visible('#archive-grid')")
  if(mobile)await ui.run("click('[data-do=archiveBack]')")
  await delay(150)
  assert.equal(await ui.run("el('#archive-contacts-list').textContent.includes('Contato Antigo Sem ChatId')"),false)
  await ui.run("click('dialog [data-do=cancel]')")

  assert.deepEqual(ui.cdp.errors,[])
})
