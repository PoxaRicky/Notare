// node --test tests/ux-whatsapp-web.cjs — Testes E2E WhatsApp Web, privacidade, assinatura editável, modo fantasma e responsividade (desktop, tablet e mobile).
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
  const stats={actions:[],whatsappHits:[],historyHits:[],mediaHeaders:[]}
  const account=require('./simulated-channel.cjs').session()
  let logged=null
  let waState={...account,status:'online',qr:null,error:null,typing:[],syncing:false,syncedChats:4,syncedMessages:18,lastSyncAt:Date.now()-10000}
  const recovered=new Set()

  const sectors=[
    {id:'triagem',label:'Triagem'},
    {id:'notas',label:'Notas'},
    {id:'protesto',label:'Protesto'}
  ]

  const users=[
    {id:'u-admin',name:'Administrador',jobTitle:'Tabelião',signature:'',login:'admin',role:'admin',sectors:['triagem','notas','protesto'],availability:'available',online:true,active:true},
    {id:'u-maria',name:'Maria Silva',jobTitle:'Escrevente',signature:'',login:'maria',role:'notas',sectors:['notas','triagem'],availability:'available',online:true,active:true},
    {id:'u-joao',name:'João Souza',jobTitle:'Auxiliar',signature:'',login:'joao',role:'notas',sectors:['notas','triagem'],availability:'available',online:true,active:true}
  ]

  const settings={
    awayEnabled:false,awayText:'',start:'08:00',end:'17:00',
    transferTimeoutMin:0,
    flowEnabled:false,
    welcomeText:'Olá! Bem-vindo ao Tabelionato Notare.',
    claimText:'Olá! Sou {nome} e vou dar continuidade ao seu atendimento.',
    services:[{label:'Procuração pública',sector:'notas'}]
  }

  const now=Date.now()
  const yesterday=now-86400000
  const twoDaysAgo=now-2*86400000

  // Many messages in c1 to verify date dividers, grouping, checkmarks, failed resend, lightbox and scroll-to-bottom FAB
  const longMsgs=[
    {id:'m-old-1',external:'ext-old-1',at:twoDaysAgo,direction:'in',text:'Mensagem de dois dias atrás',userId:null,authorName:'Cliente Maria',status:'received',media:null,canEdit:false,canDelete:false},
    {id:'m-yest-1',external:'ext-yest-1',at:yesterday,direction:'in',text:'Bom dia, preciso de procuração.',userId:null,authorName:'Cliente Maria',status:'received',media:null,canEdit:false,canDelete:false},
    {id:'m-yest-2',external:'ext-yest-2',at:yesterday+60000,direction:'in',text:'Mensagem agrupada em seguida.',userId:null,authorName:'Cliente Maria',status:'received',media:null,canEdit:false,canDelete:false},
    {id:'m-yest-3',external:'ext-yest-3',at:yesterday+120000,direction:'out',text:'Enviada e lida ontem.',userId:'u-maria',authorName:'Maria Silva',authorJobTitle:'Escrevente',status:'read',media:null,unsigned:false,canEdit:true,canDelete:true},
    {id:'m-today-img',external:'ext-today-img',at:now-3600000,direction:'in',text:'Segue foto do RG',userId:null,authorName:'Cliente Maria',status:'received',media:{id:'med-rg',name:'rg-cliente.png',mime:'image/png',size:2048},canEdit:false,canDelete:false}
  ]
  for(let i=0;i<14;i++){
    longMsgs.push({
      id:'m-pad-'+i,external:'ext-pad-'+i,at:now-(3000000-i*120000),
      direction:i%2===0?'in':'out',
      text:`Mensagem de histórico #${i+1} para testar rolagem completa e botão flutuante de retorno ao final.`,
      userId:i%2===0?null:'u-maria',
      authorName:i%2===0?'Cliente Maria':'Maria Silva',
      authorJobTitle:i%2===0?'':'Escrevente',
      status:i%2===0?'received':(i%4===1?'delivered':'sent'),
      media:null,unsigned:false,canEdit:false,canDelete:false
    })
  }
  longMsgs.push({
    id:'m-fail-1',external:null,at:now-60000,direction:'out',text:'Mensagem que falhou no envio',
    userId:'u-maria',authorName:'Maria Silva',authorJobTitle:'Escrevente',status:'failed',
    media:null,unsigned:false,canEdit:false,canDelete:false
  })

  const chats=[
    {
      id:'c1',phone:'5574999992001',name:'Cliente Maria',sector:'notas',ownerId:'u-maria',
      pendingOwnerId:null,transferPending:false,
      priority:'normal',service:'Procuração pública',
      status:'open',createdAt:twoDaysAgo,updatedAt:now-60000,closedAt:null,
      tags:['Notas'],cpf:'',protocol:'NT-2026-3001',
      protocols:[{protocol:'NT-2026-3001',startedAt:twoDaysAgo,closedAt:null,ownerId:'u-maria'}],
      waitingSince:null,awaitingReply:false,
      messages:longMsgs,
      records:[]
    },
    {
      id:'c-priv',phone:'5574999992002',name:'Cliente Privado João',sector:'notas',ownerId:'u-joao',
      pendingOwnerId:null,transferPending:false,
      priority:'legal',service:'Escritura',
      status:'open',createdAt:now-3600000,updatedAt:now-120000,closedAt:null,
      tags:[],cpf:'',protocol:'NT-2026-3002',
      protocols:[{protocol:'NT-2026-3002',startedAt:now-3600000,closedAt:null,ownerId:'u-joao'}],
      waitingSince:now-600000,awaitingReply:true,
      messages:[
        {id:'mp-1',external:'ext-mp-1',at:now-600000,direction:'in',text:'SEGREDOS PRIVADOS DO CLIENTE JOAO',userId:null,authorName:'Cliente Privado João',status:'received',media:null}
      ],
      records:[]
    },
    {
      id:'c-free',phone:'5574999992003',name:'Cliente Fila Livre',sector:'triagem',ownerId:null,
      pendingOwnerId:null,transferPending:false,
      priority:'urgent',service:'Reconhecimento de firma',
      status:'open',createdAt:now-1800000,updatedAt:now-300000,closedAt:null,
      tags:[],cpf:'',protocol:'NT-2026-3003',
      protocols:[{protocol:'NT-2026-3003',startedAt:now-1800000,closedAt:null,ownerId:null}],
      waitingSince:now-1200000,awaitingReply:true,
      messages:[
        {id:'mf-1',external:'ext-mf-1',at:now-1200000,direction:'in',text:'Aguardando atendimento na fila livre',userId:null,authorName:'Cliente Fila Livre',status:'received',media:null}
      ],
      records:[]
    }
  ]

  const waContacts=[
    {phone:'5574999992001',name:'Cliente Maria',chatId:'c1',lastAt:now-60000,preview:'Mensagem que falhou no envio'},
    {phone:'5574988887001',name:'Contato Sync WhatsApp',chatId:null,lastAt:now-7200000,preview:'Olá pelo WhatsApp sincronizado!'},
    {phone:'5574988887002',name:'Contato Extra Página 2',chatId:null,lastAt:now-9000000,preview:'Segunda página de contatos'}
  ]

  const userName=id=>users.find(u=>u.id===id)?.name||null
  const userVisible=(u,secId)=>u.role==='admin'||(u.sectors||[u.role]).includes(secId)

  function buildState(q=''){
    if(!logged)return {me:null,sectors:[],users:[],chats:[],allActive:[],shortcuts:[],settings:{},wa:{status:'offline',typing:[]},audit:[]}
    const isAdmin=logged.role==='admin'
    const qNorm=q.trim().toLowerCase()
    const visibleAll=chats.filter(c=>userVisible(logged,c.sector))
    const mapped=visibleAll.map(c=>{
      const privateToOther=c.status==='open'&&((!!c.ownerId&&c.ownerId!==logged.id)||(c.transferPending&&!!c.pendingOwnerId&&c.pendingOwnerId!==logged.id))
      return {...c,privateToOther}
    })
    const visibleChats=mapped
      .filter(c=>isAdmin||!c.privateToOther)
      .filter(c=>!qNorm||[c.name,c.phone,c.protocol,c.service,...c.messages.map(m=>m.text)].some(v=>String(v||'').toLowerCase().includes(qNorm)))
    const allActive=mapped.filter(c=>c.status==='open').map(c=>({
      id:c.id,phone:c.phone,name:c.name,sector:c.sector,
      ownerId:c.ownerId,ownerName:userName(c.ownerId),
      pendingOwnerId:c.pendingOwnerId,pendingOwnerName:userName(c.pendingOwnerId),
      transferPending:!!c.transferPending,service:c.service||'',priority:c.priority||'normal',
      protocol:c.protocol||'',updatedAt:c.updatedAt,waitingSince:c.waitingSince,
      awaitingReply:!!c.awaitingReply,privateToOther:c.privateToOther,
      canOpen:isAdmin||!c.privateToOther
    }))
    const staff=users.map(u=>({...u,login:isAdmin||u.id===logged.id?u.login:'',openChats:chats.filter(c=>c.status==='open'&&c.ownerId===u.id).length,pendingTransfers:0}))
    return {
      me:staff.find(u=>u.id===logged.id),
      sectors,
      users:staff,
      chats:visibleChats,
      allActive,
      shortcuts:[],
      settings,
      wa:{...waState,qr:isAdmin?waState.qr:null},
      audit:[],
      ranking:[]
    }
  }

  function broadcast(){for(const r of streams)r.write('data: 1\n\n')}

  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1')
    const p=url.pathname
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'")
    const json=(code,val)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(val))}

    if(req.method==='POST'&&p==='/api/send-media'){
      if(!logged)return json(401,{error:'Sessão expirada'})
      for await(const _ of req){}
      stats.mediaHeaders.push({
        unsigned:req.headers['x-unsigned']||'',
        fileName:req.headers['x-file-name']||'',
        chatId:url.searchParams.get('chatId')||''
      })
      const c=chats.find(x=>x.id===url.searchParams.get('chatId'))
      if(c){
        c.messages.push({
          id:'m-med-'+Date.now(),external:'ext-med-'+Date.now(),at:Date.now(),direction:'out',
          text:'',userId:logged.id,authorName:logged.name,authorJobTitle:logged.jobTitle,
          status:'sent',unsigned:req.headers['x-unsigned']==='1',
          media:{id:'med-up-1',name:'anexo.png',mime:'image/png',size:64},canEdit:false,canDelete:true
        })
      }
      return json(200,buildState())
    }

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
      if(b.action==='profile'){
        const u=users.find(x=>x.id===logged.id)
        u.name=b.name
        u.jobTitle=b.jobTitle||''
        u.signature=b.signature||''
        return json(200,buildState())
      }
      if(b.action==='send'){
        const c=chats.find(x=>x.id===b.chatId)
        c.messages.push({
          id:'m-s-'+Date.now()+'-'+Math.random().toString(16).slice(2,6),
          external:'ext-s-'+Date.now(),
          at:Date.now(),
          direction:'out',
          text:b.text,
          userId:logged.id,
          authorName:logged.name,
          authorJobTitle:logged.jobTitle,
          status:'sent',
          unsigned:!!b.unsigned,
          media:null,
          canEdit:true,
          canDelete:true
        })
        c.updatedAt=Date.now()
        return json(200,buildState())
      }
      if(b.action==='openWhatsapp'){
        let existing=chats.find(x=>x.phone===b.phone)
        if(!existing){
          existing={
            id:'c-wa-'+b.phone,phone:b.phone,name:b.name||b.phone,sector:'triagem',ownerId:null,
            pendingOwnerId:null,transferPending:false,priority:'normal',service:'',
            status:'open',createdAt:Date.now(),updatedAt:Date.now(),closedAt:null,
            tags:[],cpf:'',protocol:'NT-2026-WA01',
            protocols:[{protocol:'NT-2026-WA01',startedAt:Date.now(),closedAt:null,ownerId:null}],
            waitingSince:Date.now(),awaitingReply:true,messages:[],records:[]
          }
          chats.push(existing)
          const wc=waContacts.find(x=>x.phone===b.phone)
          if(wc)wc.chatId=existing.id
        }
        return json(200,buildState())
      }
      if(b.action==='history'){
        return json(200,buildState())
      }
      if(b.action==='recoverMedia'){
        recovered.add(b.messageId)
        return json(200,buildState())
      }
      return json(200,buildState())
    }

    if(p==='/api/state'){
      if(!logged)return json(401,{error:'Entre novamente'})
      return json(200,buildState(url.searchParams.get('q')||''))
    }
    if(p==='/api/events'){
      if(!logged)return json(401,{error:'Entre novamente'})
      res.writeHead(200,{'Content-Type':'text/event-stream'})
      streams.add(res)
      res.on('close',()=>streams.delete(res))
      res.write('data: 1\n\n')
      return
    }
    if(p==='/api/photo'){res.writeHead(204);return res.end()}
    if(p==='/api/whatsapp'){
      if(!logged)return json(401,{error:'Entre novamente'})
      const q=(url.searchParams.get('q')||'').trim().toLowerCase()
      const offset=Number(url.searchParams.get('offset')||0)
      stats.whatsappHits.push({q,offset})
      const filtered=waContacts.filter(x=>!q||(x.name+' '+x.phone+' '+x.preview).toLowerCase().includes(q))
      const pageSize=2
      return json(200,{contacts:filtered.slice(offset,offset+pageSize),more:offset+pageSize<filtered.length,syncing:waState.syncing})
    }
    if(p==='/api/history'){
      if(!logged)return json(401,{error:'Entre novamente'})
      const cid=url.searchParams.get('chatId')||''
      const phone=url.searchParams.get('phone')||(chats.find(c=>c.id===cid)?.phone||'')
      const before=url.searchParams.get('before')||''
      stats.historyHits.push({cid,phone,before})
      if(phone==='5574999992001'){
        if(!before){
          const isRec=recovered.has('wa-hist-rec')
          return json(200,{
            messages:[
              {id:'wa-hist-1',external:'ext-wa-hist-1',at:twoDaysAgo-3600000,direction:'in',text:'Mensagem sincronizada anterior do WhatsApp',kind:'text',media:null,recoverable:false},
              {id:'wa-hist-rec',external:'ext-wa-hist-rec',at:twoDaysAgo-1800000,direction:'in',text:'Documento antigo recuperável',kind:'image',media:isRec?{id:'rec-img',name:'recuperado.png',mime:'image/png',size:512,url:'/api/archive-media/rec-img'}:null,recoverable:!isRec}
            ],
            nextBefore:'cur-c1-older'
          })
        }
        if(before==='cur-c1-older'){
          return json(200,{messages:[{id:'wa-hist-older',external:'ext-wa-hist-older',at:twoDaysAgo-86400000,direction:'out',text:'Histórico ainda mais antigo do WhatsApp',kind:'text',media:null,recoverable:false}],nextBefore:null})
        }
      }
      if(phone==='5574988887001'){
        return json(200,{
          messages:[
            {id:'wa-c-1',external:'ext-wa-c-1',at:now-7200000,direction:'in',text:'Olá pelo WhatsApp sincronizado!',kind:'text',media:null,recoverable:false}
          ],
          nextBefore:null
        })
      }
      return json(200,{messages:[],nextBefore:null})
    }
    if(p.startsWith('/api/media/')||p.startsWith('/api/archive-media/')){
      res.writeHead(200,{'Content-Type':'image/png'})
      return res.end(png1x1)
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
    setWa(patch){waState={...waState,...patch};broadcast()},
    claimChatByOther(cid,ownerId){
      const c=chats.find(x=>x.id===cid)
      if(c){c.ownerId=ownerId;c.updatedAt=Date.now()}
      broadcast()
    },
    async close(){
      for(const r of streams)r.end()
      await new Promise(resolve=>server.close(resolve))
    }
  }
}

async function openViewport(base,viewport){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'notare-uxwa-'))
  const profile=path.join(tmp,'browser')
  const child=spawn(browser,['--headless=new','--user-data-dir='+profile,'--remote-debugging-port=0',
    '--no-first-run','--disable-extensions','--disable-background-networking','--disable-sync',
    '--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--proxy-bypass-list=127.0.0.1','--proxy-server=http://127.0.0.1:1','about:blank'],
    {windowsHide:true,stdio:'ignore'})
  const exited=once(child,'exit')
  const cdp=await connect(profile,base)
  const tab=await cdp.tab(viewport)
  const {run}=tab
  await run(`window.el=q=>document.querySelector(q)
    window.els=q=>[...document.querySelectorAll(q)]
    window.visible=q=>!!el(q)?.getClientRects().length
    window.click=q=>{if(!visible(q))throw Error('Controle ausente '+q);el(q).click()}
    window.fill=(q,v)=>{const n=el(q);n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}))}
    window.confirm=()=>true`)
  async function wait(expr){
    for(let i=0;i<140;i++){
      if(await run(expr))return
      await delay(50)
    }
    assert.fail('Timeout: '+expr+' | notice='+await run("el('#notice')?.textContent")+' | errors='+cdp.errors.join('; '))
  }
  async function menu(view){
    if(viewport.width<=767 && !(await run("el('aside').classList.contains('expanded')")))await run("click('[data-do=menu]')")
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

test('Desktop (1366x660): privacidade, Todos atuais, WhatsApp Web sync, histórico mesclado, assinatura editável, modo fantasma e recursos de chat',{timeout:90000,skip:!browser},async t=>{
  const mock=createMockServer()
  mock.server.listen(0,'127.0.0.1')
  await once(mock.server,'listening')
  const base='http://127.0.0.1:'+mock.server.address().port
  const ui=await openViewport(base,{width:1366,height:660,deviceScaleFactor:1,mobile:false})
  t.after(async()=>{await ui.cleanup();await mock.close()})

  // 1. Login como Maria (não-admin): /api/whatsapp é buscado automaticamente no login
  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','maria');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  await ui.wait("true")
  await delay(150)
  assert.ok(mock.stats.whatsappHits.length>=1,'Deve buscar contatos sincronizados do WhatsApp logo após o login')

  // 2. Ir para Atendimento: 4 abas (Abertas, Filas, Encerradas, Todas)
  await ui.menu('desk')
  await ui.wait("visible('#filters') && visible('#list')")
  assert.deepEqual(await ui.run("els('#filters [data-do=filter]').map(b=>b.dataset.id)"),['open','waiting','closed','all'])
  // Por padrão (olhinho desligado), Abertas mostra SOMENTE protocolos abertos de Maria (c1), sem fila livre (c-free) nem privado de João (c-priv)
  assert.equal(await ui.run("el('#list').textContent.includes('Cliente Maria')"),true)
  assert.equal(await ui.run("el('#list').textContent.includes('Cliente Fila Livre')"),false)
  assert.equal(await ui.run("el('#list').textContent.includes('Cliente Privado João')"),false)
  assert.ok(await ui.run("!!el('#list .queue-tag')"),'Abertas deve exibir etiqueta de fila')

  // Aba Filas: SOMENTE quem está em aguardo (c-free), com etiquetas de filas clicáveis
  await ui.run("click('#filters [data-id=waiting]')")
  await ui.wait("visible('#queue-tags') && el('#list').textContent.includes('Cliente Fila Livre')")
  assert.equal(await ui.run("el('#list').textContent.includes('Cliente Maria')"),false)
  assert.equal(await ui.run("el('#list').textContent.includes('Cliente Privado João')"),false)
  assert.ok(await ui.run("el('#list [data-id=c-free] .queue-tag').textContent.includes('Fila') && el('#list [data-id=c-free]').textContent.includes('Em aguardo')"))
  // Filtrar por etiqueta de fila Notas -> vazio; voltar para Triagem -> aparece c-free; voltar para Todas as filas
  await ui.run("click('#queue-tags [data-do=queueTag][data-id=notas]')")
  await ui.wait("!el('#list [data-id=c-free]')")
  await ui.run("click('#queue-tags [data-do=queueTag][data-id=triagem]')")
  await ui.wait("visible('#list [data-id=c-free]')")
  await ui.run("click('#queue-tags [data-do=queueTag][data-id=\"\"]')")

  // Barra de sincronização ao vivo
  mock.setWa({syncing:true})
  await ui.wait("visible('#wa-sync-bar') && el('#wa-sync-bar').textContent.includes('Sincronizando conversas do WhatsApp')")
  mock.setWa({syncing:false})
  await ui.wait("!visible('#wa-sync-bar')")

  // 3. Olhinho ligado (#btn-eye-others): em Abertas revela o atendimento privado de João com cadeado e card protegido
  await ui.run("click('#filters [data-id=open]')")
  await ui.wait("visible('#btn-eye-others')")
  await ui.run("click('#btn-eye-others')")
  await ui.wait("visible('#others-banner') && el('#list').textContent.includes('Cliente Privado João') && el('#list').textContent.includes('Com João Souza')")
  await ui.run("click('#list [data-do=openActiveItem][data-id=c-priv]')")
  await ui.wait("visible('.private-card') && el('.private-card').textContent.includes('Atendimento privado em andamento') && el('.private-card').textContent.includes('João Souza')")
  assert.equal(await ui.run("el('#history').textContent.includes('SEGREDOS PRIVADOS DO CLIENTE JOAO')"),false)

  // Em Todas com olhinho ligado também inclui atendimento com outro funcionário; ao desligar o olhinho, oculta
  await ui.run("click('#filters [data-id=all]')")
  await ui.wait("el('#list').textContent.includes('Cliente Privado João') && el('#list').textContent.includes('Contato Sync WhatsApp')")
  await ui.run("click('#btn-eye-others')")
  await ui.wait("!el('#others-banner') && !el('#list').textContent.includes('Cliente Privado João')")

  // Se Maria estiver vendo c-free na aba Filas e João assumir via SSE, exibe painel de privacidade em vez de tela vazia quebrada
  await ui.run("click('#filters [data-id=waiting]')")
  await ui.wait("visible('#list [data-id=c-free]')")
  await ui.run("click('#list [data-id=c-free]')")
  await ui.wait("el('header').textContent.includes('Cliente Fila Livre')")
  mock.claimChatByOther('c-free','u-joao')
  await ui.wait("visible('.private-card') && el('.private-card').textContent.includes('João Souza')")

  // 4. Aba Todas + paginação + conversa direta do WhatsApp + "Abrir na fila de atendimento"
  await ui.run("click('#filters [data-id=all]')")
  await ui.wait("el('#list').textContent.includes('Contato Sync WhatsApp') && visible('[data-do=waMoreContacts]')")
  await ui.run("click('[data-do=waMoreContacts]')")
  await ui.wait("el('#list').textContent.includes('Contato Extra Página 2')")
  await ui.run("click('[data-do=openWaContact][data-id=\"5574988887001\"]')")
  await ui.wait("el('#history').textContent.includes('Olá pelo WhatsApp sincronizado!') && visible('[data-do=openWhatsappQueue]')")
  await ui.run("click('[data-do=openWhatsappQueue]')")
  await ui.wait("el('header').textContent.includes('Contato Sync WhatsApp') && el('#notice').textContent.includes('fila')")
  assert.ok(mock.stats.actions.some(a=>a.action==='openWhatsapp'&&a.phone==='5574988887001'))

  // 5. Busca unificada (#query) mostra seção "Contatos do WhatsApp" abaixo de atendimentos
  await ui.run("fill('#query','Extra Página 2')")
  await ui.wait("el('#list').textContent.includes('Contatos do WhatsApp') && el('#list').textContent.includes('Contato Extra Página 2')")
  await ui.run("fill('#query','')")

  // 6. Abrir c1 na aba Abertas: histórico auto-mesclado do WhatsApp + divisores de data + agrupamento + SVG checkmarks + Reenviar + FAB scroll + Emoji + Copiar + Lightbox
  await ui.run("click('#filters [data-id=open]')")
  await ui.wait("visible('#list [data-id=c1]')")
  await ui.run("click('#list [data-id=c1]')")
  await ui.wait("visible('#compose') && el('#history').textContent.includes('Mensagem sincronizada anterior do WhatsApp')")
  // Barra superior de histórico + carregar anteriores + recuperar mídia inline
  await ui.wait("visible('[data-do=inlineHistoryMore]') && visible('[data-do=inlineHistoryRequest]')")
  await ui.run("click('[data-do=inlineHistoryMore]')")
  await ui.wait("el('#history').textContent.includes('Histórico ainda mais antigo do WhatsApp')")
  await ui.run("click('[data-do=inlineRecoverMedia][data-id=wa-hist-rec]')")
  await ui.wait("!!el('#history img[alt=\"recuperado.png\"]')")

  // Divisores de data (Hoje / Ontem) e agrupamento (.grouped)
  assert.ok(await ui.run("els('#history .date-divider').length>=3"))
  assert.ok(await ui.run("el('#history').textContent.includes('Hoje') && el('#history').textContent.includes('Ontem')"))
  assert.ok(await ui.run("!!el('#history .bubble.grouped')"))

  // SVG checkmarks (read, delivered, sent, failed) + 1-click Reenviar
  assert.ok(await ui.run("!!el('#history .rcpt-read svg') && !!el('#history .rcpt-delivered svg') && !!el('#history .rcpt-failed svg')"))
  await ui.run("click('[data-do=resendMsg][data-id=m-fail-1]')")
  await ui.wait("el('#notice').textContent==='Mensagem reenviada'")
  assert.equal(mock.stats.actions.filter(a=>a.action==='send').at(-1).text,'Mensagem que falhou no envio')

  // Scroll-to-bottom FAB aparece ao rolar >180px para cima e volta ao fim ao clicar
  await ui.run("const h=el('#history');h.scrollTop=0;h.dispatchEvent(new Event('scroll'))")
  await ui.wait("el('#scroll-bottom-btn').classList.contains('visible')")
  await ui.run("click('#scroll-bottom-btn')")
  await ui.wait("el('#history').scrollHeight-el('#history').clientHeight-el('#history').scrollTop<120")

  // Emoji picker
  await ui.run("click('#compose [data-do=toggleEmoji]')")
  await ui.wait("visible('.emoji-popover')")
  await ui.run("click('.emoji-btn')")
  await ui.wait("!visible('.emoji-popover') && el('#compose textarea').value.length>0")
  await ui.run("fill('#compose textarea','')")

  // Copiar texto da mensagem e copiar telefone no cabeçalho
  await ui.run("window.__copied=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__copied.push(t)}}})")
  await ui.run("click('[data-do=copyPhone]')")
  await ui.wait("window.__copied.includes('5574999992001')")
  await ui.run("click('[data-do=copyMsgText][data-id=m-yest-1]')")
  await ui.wait("window.__copied.includes('Bom dia, preciso de procuração.')")

  // Lightbox ao clicar em imagem na bolha
  await ui.run("click('#history img[alt=\"rg-cliente.png\"]')")
  await ui.wait("visible('#lightbox') && !!el('#lightbox-img').src")
  await ui.run("click('[data-do=closeLightbox]')")
  await ui.wait("!visible('#lightbox')")

  // 7. Assinatura editável em Usuário (auto-fill + custom + prévia em negrito)
  await ui.menu('profile')
  await ui.wait("visible('#profile-form [name=signature]')")
  assert.equal(await ui.run("el('#profile-form [name=signature]').value"),'Maria Silva - Escrevente')
  assert.ok(await ui.run("el('.sig-preview').textContent.includes('*Maria Silva - Escrevente:*')"))
  await ui.run("fill('#profile-form [name=signature]','Escrevente Maria · Notas')")
  assert.equal(await ui.run("el('#profile-sig-preview').textContent"),'Escrevente Maria · Notas:')
  await ui.run("click('#profile-form button.primary')")
  await ui.wait("el('#notice').textContent==='Perfil atualizado'")
  assert.equal(mock.stats.actions.filter(a=>a.action==='profile').at(-1).signature,'Escrevente Maria · Notas')

  // 8. Modo fantasma no compositor (#compose): envia unsigned: true e mostra pill Sem assinatura
  await ui.menu('desk')
  await ui.wait("visible('#compose .ghost-toggle')")
  assert.equal(await ui.run("el('#compose .compose-sign strong').textContent"),'Escrevente Maria · Notas:')
  assert.equal(await ui.run("el('#compose .ghost-toggle').getAttribute('aria-checked')"),'true')
  await ui.run("click('#compose .ghost-toggle')")
  await ui.wait("el('#compose .ghost-toggle').getAttribute('aria-checked')==='false' && el('#compose .compose-sign').textContent.includes('Modo fantasma')")
  await ui.run("fill('#compose textarea','Mensagem fantasma sem assinatura');click('#compose .primary')")
  await ui.wait("el('#history').textContent.includes('Mensagem fantasma sem assinatura') && !!el('#history .unsigned-pill')")
  const ghostSend=mock.stats.actions.filter(a=>a.action==='send').at(-1)
  assert.equal(ghostSend.unsigned,true)

  // Admin: por padrão Abertas mostra só os dele; olhinho ligado revela atendimento de outro colega com Visão administrativa
  await ui.run("click('[data-do=logout]')")
  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','admin');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  await ui.menu('desk')
  await ui.wait("visible('#btn-eye-others')")
  assert.equal(await ui.run("el('#list').textContent.includes('Cliente Privado João')"),false)
  await ui.run("click('#btn-eye-others')")
  await ui.wait("visible('#list [data-do=chat][data-id=c-priv]')")
  await ui.run("click('#list [data-do=chat][data-id=c-priv]')")
  await ui.wait("visible('.admin-privacy-banner') && el('.admin-privacy-banner').textContent.includes('Visão administrativa')")

  assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'),'Zero overflow horizontal no desktop 1366x660')
  assert.deepEqual(ui.cdp.errors,[])
})

test('Tablet (900x700): rail compacto de 68px, fila e conversa lado a lado e zero overflow',{timeout:60000,skip:!browser},async t=>{
  const mock=createMockServer()
  mock.server.listen(0,'127.0.0.1')
  await once(mock.server,'listening')
  const base='http://127.0.0.1:'+mock.server.address().port
  const ui=await openViewport(base,{width:900,height:700,deviceScaleFactor:1,mobile:false})
  t.after(async()=>{await ui.cleanup();await mock.close()})

  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','maria');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  await ui.menu('desk')
  await ui.wait("visible('#queue') && visible('#list [data-id=c1]')")
  await ui.run("click('#list [data-id=c1]')")
  await ui.wait("visible('#compose')")

  // Sidebar compacta 68px + fila e chat simultaneamente visíveis lado a lado
  const metrics=await ui.run(`({
    asideW: Math.round(el('aside').getBoundingClientRect().width),
    queueVis: visible('#queue'),
    threadVis: visible('#thread'),
    overflow: document.body.scrollWidth > window.innerWidth
  })`)
  assert.ok(metrics.asideW<=74,'Sidebar tablet deve ser rail compacto (~68px), obtido '+metrics.asideW)
  assert.equal(metrics.queueVis,true)
  assert.equal(metrics.threadVis,true)
  assert.equal(metrics.overflow,false)

  // Expandir rail pelo botão menu
  await ui.run("click('[data-do=menu]')")
  await ui.wait("el('aside').classList.contains('expanded')")
  assert.ok((await ui.run("el('aside').getBoundingClientRect().width"))>=200)
  await ui.run("click('[data-do=menu]')")
  assert.deepEqual(ui.cdp.errors,[])
})

test('Mobile (360x780): full-screen WhatsApp Mobile, header 1-linha + menu ⋮ overflow, modo escuro e zero overflow',{timeout:60000,skip:!browser},async t=>{
  const mock=createMockServer()
  mock.server.listen(0,'127.0.0.1')
  await once(mock.server,'listening')
  const base='http://127.0.0.1:'+mock.server.address().port
  const ui=await openViewport(base,{width:360,height:780,deviceScaleFactor:1,mobile:true})
  t.after(async()=>{await ui.cleanup();await mock.close()})

  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','maria');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  await ui.menu('desk')
  await ui.wait("visible('#list [data-id=c1]')")
  assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'),'Zero overflow na lista mobile 360x780')

  await ui.run("click('#list [data-id=c1]')")
  await ui.wait("visible('#compose') && visible('.header-more')")

  // Menu overflow ⋮ no cabeçalho mobile abre ações secundárias
  await ui.run("click('.header-more summary')")
  await ui.wait("el('.header-more').open && visible('.header-more-list')")
  const moreText=await ui.run("el('.header-more-list').textContent")
  for(const label of ['Transferir','Devolver à fila','Encerrar','Prioridade','Histórico','Acervo','Ficha']){
    assert.ok(moreText.includes(label),'Menu ⋮ deve conter '+label)
  }
  await ui.run("click('.header-more [data-cmd=edit]')")
  await ui.wait("visible('dialog form[data-form=edit]')")
  await ui.run("click('dialog [data-do=cancel]')")

  // Verificar alvos >=44px no cabeçalho e espaço generoso para #history
  const mobMetrics=await ui.run(`({
    backH: Math.round(el('#back').getBoundingClientRect().height),
    moreH: Math.round(el('.header-more summary').getBoundingClientRect().height),
    histH: Math.round(el('#history').getBoundingClientRect().height),
    overflow: document.body.scrollWidth > window.innerWidth
  })`)
  assert.ok(mobMetrics.backH>=44,'Botão voltar >=44px')
  assert.ok(mobMetrics.moreH>=44,'Menu ⋮ >=44px')
  assert.ok(mobMetrics.histH>=300,'Área #history generosa no mobile, obtido '+mobMetrics.histH)
  assert.equal(mobMetrics.overflow,false,'Zero overflow horizontal na conversa mobile 360x780')

  // Alternar tema escuro e verificar zero overflow
  await ui.run("click('[data-do=menu]')")
  await ui.wait("visible('[data-do=theme]')")
  await ui.run("click('[data-do=theme]')")
  await ui.wait("document.documentElement.classList.contains('night')")
  await ui.run("click('[data-do=menu]')")
  assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))

  assert.deepEqual(ui.cdp.errors,[])
})
