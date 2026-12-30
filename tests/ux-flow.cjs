// node --test tests/ux-flow.cjs — Mock HTTP/SSE server + Chrome/Edge local, sem alterar dados reais nem WhatsApp.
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
const toolsSource=fs.readFileSync(path.join(publicDir,'tools','index.js'),'utf8')
// 1x1 valid PNG (transparent)
const png1x1=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')

test('Unit: ranking público (ordenação, desempate, sem nota, HH:MM, compatibilidade e CSV seguro)',async()=>{
  const mod=await import('data:text/javascript;base64,'+Buffer.from(toolsSource).toString('base64'))
  assert.equal(mod.formatHours(0),'00:00')
  assert.equal(mod.formatHours(5400000),'01:30')
  assert.equal(mod.formatHours(360300000),'100:05')
  assert.equal(mod.formatHours(-5000),'00:00')

  // Servidor antigo (sem ranking) não exibe ranking; qualquer funcionário autenticado visualiza quando presente
  assert.equal(mod.buildRanking({me:{role:'admin'},users:[],chats:[]}),null)
  const staffRank=mod.buildRanking({me:{id:'u1',role:'notas'},users:[],chats:[],ranking:[{userId:'u1',name:'Ana Silva',jobTitle:'Escrevente',role:'notas',loggedMs:3600000,finished:5,ratingCount:2,ratingAvg:5}]})
  assert.ok(staffRank && staffRank.items.length===1 && staffRank.items[0].isMe===true && staffRank.items[0].initials==='AS')

  const res=mod.buildRanking({
    me:{id:'u1',role:'admin'},
    ranking:[
      {userId:'u4',name:'Sem Nota Menor',loggedMs:1800000,finished:2,ratingCount:0,ratingAvg:null},
      {userId:'u2',name:'Empate Menos Fin',loggedMs:7200000,finished:4,ratingCount:5,ratingAvg:4.5},
      {userId:'u5',name:'Sem Nota Maior',loggedMs:3600000,finished:9,ratingCount:0,ratingAvg:null},
      {userId:'u3',name:'=Empate Mais Fin',loggedMs:360300000,finished:12,ratingCount:3,ratingAvg:4.5},
      {userId:'u1',name:'Melhor Média',loggedMs:5400000,finished:1,ratingCount:2,ratingAvg:4.9}
    ]
  })
  assert.ok(res)
  assert.match(res.note,/não representa avaliação de produtividade/i)
  assert.deepEqual(res.rows,[
    ['1','Melhor Média','4,90',2,1,'01:30'],
    ['2','=Empate Mais Fin','4,50',3,12,'100:05'],
    ['3','Empate Menos Fin','4,50',5,4,'02:00'],
    ['—','Sem Nota Maior','Sem nota',0,9,'01:00'],
    ['—','Sem Nota Menor','Sem nota',0,2,'00:30']
  ])
  const exported=mod.csv([[res.title],[res.note],res.heads,...res.rows])
  assert.ok(exported.includes('"\'=Empate Mais Fin"'))
  assert.ok(exported.includes('100:05'))
  assert.ok(exported.includes('Sem nota'))
})

function createMockServer({legacy=false}={}){
  const streams=new Set()
  const stats={photoHits:{},historyHits:[],actions:[]}
  const account=require('./simulated-channel.cjs').session()
  let logged=null
  let extraHistoryReady=false
  let slowHistoryFor=null

  const users=[
    {id:'u-admin',name:'Administrador',login:'admin',role:'admin',active:true},
    {id:'u-ana',name:'Ana Atual',login:'ana',role:'notas',active:true},
    {id:'u-carlos',name:'Carlos',login:'carlos',role:'protesto',active:true}
  ]

  let settings=legacy
    ? {awayEnabled:false,awayText:'',start:'08:00',end:'17:00'}
    : {
      awayEnabled:false,awayText:'Fora do expediente',start:'08:00',end:'17:00',
      flowEnabled:false,
      welcomeText:'Olá! Bem-vindo ao Tabelionato Notare.',
      claimText:'Olá! Sou {nome} e vou dar continuidade ao seu atendimento.',
      services:[
        {label:'Escrituras e procurações',sector:'notas'},
        {label:'Certidão de protesto',sector:'protesto'}
      ]
    }

  const baseTime=Date.UTC(2026,11,28,13,0,0)
  let chats=[
    {
      id:'c1',phone:'5574999990001',name:'Maria Cliente',sector:'notas',ownerId:'u-admin',status:'open',
      createdAt:baseTime,updatedAt:baseTime+600000,closedAt:null,tags:['Prioridade'],cpf:'123.456.789-00',
      protocol:legacy?'':'NT-2026-0001',
      ...(legacy?{}:{
        service:'Procuração <img src=x onerror=alert(1)>',
        protocols:[
          {protocol:'NT-2026-0000',startedAt:baseTime-86400000,closedAt:baseTime-82800000,ownerId:'u-ana'},
          {protocol:'NT-2026-0001',startedAt:baseTime,closedAt:null,ownerId:'u-admin'}
        ]
      }),
      messages:[
        {id:'m1',external:'ext-1',at:baseTime,direction:'in',text:'Bom dia, preciso de procuração',userId:null,status:'received',media:null},
        {id:'m2',external:'ext-auto',at:baseTime+10000,direction:'out',text:'Bem-vindo ao atendimento automático',userId:null,authorName:'Atendimento automático',status:'sent',media:null},
        {id:'m3',external:'ext-snap',at:baseTime+20000,direction:'out',text:'Mensagem com snapshot',userId:'u-ana',authorName:'Ana Snapshot',status:'delivered',media:null},
        {id:'m4',external:'ext-user',at:baseTime+30000,direction:'out',text:'Mensagem por userId',userId:'u-carlos',status:'read',media:null},
        {id:'m5',external:null,at:baseTime+40000,direction:'note',text:'Conferir RG no balcão',userId:'u-ana',authorName:'Ana Notas',status:'internal',media:null}
      ],
      records:[]
    },
    {
      id:'c2',phone:'5574999990002',name:'João Sem Foto',sector:'protesto',ownerId:null,status:'open',
      createdAt:baseTime-50000,updatedAt:baseTime+100000,closedAt:null,tags:[],cpf:'',
      protocol:legacy?'':'NT-2026-0002',
      ...(legacy?{}:{
        service:'Cancelamento de protesto',
        protocols:[{protocol:'NT-2026-0002',startedAt:baseTime-50000,closedAt:null,ownerId:null}]
      }),
      messages:[
        {id:'m20',external:'ext-20',at:baseTime-50000,direction:'in',text:'Sobre protesto',userId:null,status:'received',media:null}
      ],
      records:[]
    }
  ]

  const ranking=[
    {userId:'u-carlos',name:'Carlos',jobTitle:'Auxiliar de Protesto',role:'protesto',active:true,loggedMs:3600000,finished:3,ratingCount:0,ratingAvg:null},
    {userId:'u-ana',name:'Ana Atual',jobTitle:'Escrevente autorizado',role:'notas',active:true,loggedMs:19800000,finished:14,ratingCount:6,ratingAvg:4.8},
    {userId:'u-admin',name:'=Admin <script>1</script>',jobTitle:'Tabelião',role:'admin',active:true,loggedMs:7200000,finished:8,ratingCount:4,ratingAvg:4.8}
  ]

  function buildState(q=''){
    if(!logged)return {me:null,users:[],chats:[],shortcuts:[],settings:{},wa:{status:'offline',typing:[]},audit:[]}
    const isAdmin=logged.role==='admin'
    const qNorm=q.trim().toLowerCase()
    const visibleChats=chats
      .filter(c=>isAdmin||c.sector===logged.role)
      .filter(c=>!qNorm||[c.name,c.phone,c.protocol,c.cpf,...c.tags,...c.messages.map(m=>m.text)].some(v=>String(v||'').toLowerCase().includes(qNorm)))
    return {
      me:logged,
      users:users.map(u=>isAdmin||u.id===logged.id?u:{...u,login:''}),
      chats:visibleChats,
      shortcuts:[],
      settings,
      wa:{...account,status:'online',qr:null,error:null,typing:[]},
      audit:isAdmin?[{at:baseTime,userId:'u-admin',action:'flow',chatId:'c1'}]:[],
      ...(legacy?{}:{ranking})
    }
  }

  function broadcast(){
    for(const res of streams)res.write('data: 1\n\n')
  }

  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1')
    const p=url.pathname
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'")
    const json=(code,val)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(val))}

    if(req.method==='POST' && p==='/api/action'){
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
      if(b.action==='settings'){
        if(logged.role!=='admin')return json(403,{error:'Sem permissão'})
        settings={...settings,...b.settings}
        return json(200,buildState())
      }
      if(b.action==='edit'){
        const c=chats.find(x=>x.id===b.chatId)
        if(legacy && typeof b.protocol!=='string')return json(400,{error:'Dados inválidos'})
        if(c){c.name=b.name;c.cpf=b.cpf;c.tags=b.tags}
        return json(200,buildState())
      }
      if(b.action==='send'){
        const c=chats.find(x=>x.id===b.chatId)
        c.messages.push({id:'m-'+Date.now(),external:'ext-send-'+Date.now(),at:Date.now(),direction:'out',text:b.text,userId:logged.id,authorName:logged.name,status:'sent',media:null})
        c.updatedAt=Date.now()
        return json(200,buildState())
      }
      if(b.action==='history'){
        if(legacy)return json(400,{error:'Ação indisponível'})
        extraHistoryReady=true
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
    if(p==='/api/photo'){
      if(!logged)return json(401,{error:'Entre novamente'})
      const cid=url.searchParams.get('chatId')||''
      stats.photoHits[cid]=(stats.photoHits[cid]||0)+1
      if(legacy)return json(404,{error:'Não encontrado'})
      if(cid==='c1'){
        res.writeHead(200,{'Content-Type':'image/png'})
        return res.end(png1x1)
      }
      res.writeHead(204)
      return res.end()
    }
    if(p==='/api/history'){
      if(!logged)return json(401,{error:'Entre novamente'})
      if(legacy)return json(404,{error:'Não encontrado'})
      const cid=url.searchParams.get('chatId')||''
      const before=url.searchParams.get('before')||''
      stats.historyHits.push({cid,before})
      if(slowHistoryFor===cid)await delay(350)
      if(cid==='c1'){
        if(!before){
          const list=[
            // Duplicada por external com m1
            {id:'hist-dup-ext',external:'ext-1',at:baseTime,direction:'in',text:'Bom dia, preciso de procuração',kind:'text'},
            // Duplicada por id com m3
            {id:'m3',external:'other-ext',at:baseTime+20000,direction:'out',text:'Mensagem com snapshot',kind:'text'},
            // Anterior ao sistema (saída sem autoria conhecida -> WhatsApp da unidade)
            {id:'hist-pre-2',external:'ext-pre-2',at:baseTime-3600000,direction:'out',text:'Resposta anterior pelo celular <script>alert(1)</script>',kind:'text'},
            // Anterior ao sistema (entrada com kind document)
            {id:'hist-pre-1',external:'ext-pre-1',at:baseTime-7200000,direction:'in',text:'Enviei certidão antiga',kind:'document'}
          ]
          if(extraHistoryReady){
            list.unshift({id:'hist-extra',external:'ext-extra',at:baseTime-1800000,direction:'in',text:'Mensagem sincronizada após solicitação',kind:'text'})
          }
          return json(200,{messages:list,nextBefore:'cursor-older-1'})
        }
        if(before==='cursor-older-1'){
          return json(200,{messages:[
            {id:'hist-oldest',external:'ext-oldest',at:baseTime-172800000,direction:'in',text:'Contato muito antigo no WhatsApp',kind:'text'}
          ],nextBefore:null})
        }
      }
      if(cid==='c2'){
        return json(200,{messages:[
          {id:'hist-c2',external:'ext-c2',at:baseTime-90000,direction:'out',text:'Histórico do João',kind:'text'}
        ],nextBefore:null})
      }
      return json(200,{messages:[],nextBefore:null})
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
    pushSseMessage(cid,msg){
      const c=chats.find(x=>x.id===cid)
      c.messages.push(msg)
      c.updatedAt=msg.at
      broadcast()
    },
    removeChat(cid){
      chats=chats.filter(x=>x.id!==cid)
      broadcast()
    },
    setSlowHistory(cid){slowHistoryFor=cid},
    async close(){
      for(const r of streams)r.end()
      await new Promise(resolve=>server.close(resolve))
    }
  }
}

async function openBrowserTab(base,mobile){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'notare-uxflow-'))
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
    window.confirm=()=>true`)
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

test('Compatibilidade com servidor antigo online (contrato ausente)',{timeout:60000,skip:!browser},async t=>{
  const mock=createMockServer({legacy:true})
  mock.server.listen(0,'127.0.0.1')
  await once(mock.server,'listening')
  const base='http://127.0.0.1:'+mock.server.address().port
  const ui=await openBrowserTab(base,false)
  t.after(async()=>{await ui.cleanup();await mock.close()})

  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','admin');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  await ui.menu('desk')
  await ui.wait("visible('#queue')")

  // Sem contrato novo: sem serviço, sem histórico, sem foto (404 tratado uma única vez)
  await ui.run("click('[data-do=chat][data-id=c1]')")
  await ui.wait("visible('#compose')")
  assert.equal(await ui.run("!!el('[data-do=history]')"),false)
  assert.equal(await ui.run("!!el('.svc-pill')"),false)
  assert.equal(await ui.run("!!el('.avatar-img')"),false)

  // Ficha sem edição de protocolo, mas salvamento continua compatível com servidor antigo
  await ui.run("click('[data-do=edit]')")
  await ui.wait("visible('dialog form')")
  assert.equal(await ui.run("!!el('dialog [name=protocol]')"),false)
  await ui.run("fill('dialog [name=tags]','Antigo');click('dialog .primary')")
  await ui.wait("el('#notice').textContent==='Alterações salvas'")
  const editAction=mock.stats.actions.find(a=>a.action==='edit')
  assert.equal(typeof editAction.protocol,'string')

  // Configurações sem bloco de automação e POST settings sem campos flow
  await ui.menu('config')
  await ui.wait("visible('#settings')")
  assert.equal(await ui.run("!!el('#flow-settings')"),false)
  await ui.run("fill('#settings [name=awayText]','Fora');click('#settings button')")
  await ui.wait("el('#notice').textContent==='Alterações salvas'")
  const setAction=mock.stats.actions.find(a=>a.action==='settings')
  assert.equal('flowEnabled' in setAction.settings,false)

  // Sem aba Ranking em servidor antigo e módulos removidos ausentes
  assert.equal(await ui.run("!!el('[data-do=view][data-id=ranking]')"),false)
  assert.equal(await ui.run("!!el('[data-id=pedidos],[data-id=agenda],[data-id=daje],[data-id=protesto],[data-id=relatorios],[data-id=shortcuts]')"),false)

  // SSE não refaz fetch de /api/photo após 404
  const hitsBefore=Object.values(mock.stats.photoHits).reduce((a,b)=>a+b,0)
  mock.broadcast();await delay(200)
  const hitsAfter=Object.values(mock.stats.photoHits).reduce((a,b)=>a+b,0)
  assert.equal(hitsAfter,hitsBefore)
  assert.deepEqual(ui.cdp.errors,[])
})

for(const mobile of [false,true])test('Fluxo completo UX, Histórico, Fotos, Autoria e Ranking ('+(mobile?'móvel':'desktop')+')',{timeout:90000,skip:!browser},async t=>{
  const mock=createMockServer({legacy:false})
  mock.server.listen(0,'127.0.0.1')
  await once(mock.server,'listening')
  const base='http://127.0.0.1:'+mock.server.address().port
  const ui=await openBrowserTab(base,mobile)
  t.after(async()=>{await ui.cleanup();await mock.close()})

  // 1. Login admin -> abre no Dashboard inicial (Início) e navega para Atendimento
  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','admin');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  if(mobile)assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))
  await ui.menu('desk')
  await ui.wait("visible('#queue')")

  // 2. Fotos na fila (c1 com foto blob: em Abertas, c2 204 fallback iniciais em Filas) + serviço na fila + proteção XSS
  await ui.wait("!!el('#list [data-id=c1] .avatar-img')")
  assert.match(await ui.run("el('#list [data-id=c1] .avatar-img').src"),/^blob:/)
  assert.ok(await ui.run("el('#list [data-id=c1] .svc-pill').textContent.includes('Procuração')"))
  assert.equal(await ui.run("!!el('#list [data-id=c1] .svc-pill img')"),false)
  await ui.run("click('#filters [data-id=waiting]')")
  await ui.wait("visible('#list [data-id=c2]')")
  assert.equal(await ui.run("!!el('#list [data-id=c2] .avatar-img')"),false)
  assert.equal(await ui.run("el('#list [data-id=c2] .avatar').textContent.trim()"),'JO')
  await ui.run("click('#filters [data-id=open]')")
  await ui.wait("visible('#list [data-id=c1]')")

  // Cache curto de foto: múltiplos SSE não refazem /api/photo
  await delay(150)
  const hitsBefore=mock.stats.photoHits.c1||0
  mock.broadcast();mock.broadcast();await delay(200)
  assert.equal(mock.stats.photoHits.c1,hitsBefore)

  // 3. Abrir conversa c1: foto no cabeçalho, protocolo de atendimento copiável, serviço, autoria e assinatura no compositor
  await ui.run("click('[data-do=chat][data-id=c1]')")
  await ui.wait("visible('#compose')")
  assert.ok(await ui.run("!!el('header .avatar-img')"))
  assert.ok(await ui.run("el('header .proto-chip').textContent.includes('Protocolo de atendimento: NT-2026-0001')"))
  await ui.run("window.__copied=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__copied.push(t)}}})")
  await ui.run("click('header .proto-chip')")
  await ui.wait("el('#notice').textContent.includes('NT-2026-0001')")
  assert.deepEqual(await ui.run("window.__copied"),['NT-2026-0001'])

  // Verificar autoria das mensagens no chat principal
  const bubbleTexts=await ui.run("els('#history article').map(a=>({cls:a.className,strong:a.querySelector('strong').textContent}))")
  assert.equal(bubbleTexts[0].strong,'Maria Cliente')
  assert.equal(bubbleTexts[1].strong,'Atendimento automático')
  assert.ok(bubbleTexts[1].cls.includes('auto'))
  assert.equal(bubbleTexts[2].strong,'Ana Snapshot')
  assert.equal(bubbleTexts[3].strong,'Carlos')
  assert.equal(bubbleTexts[4].strong,'Nota interna · Ana Notas')
  assert.ok(bubbleTexts[4].cls.includes('note'))

  // Compositor mostra assinatura discretamente mas não duplica no texto enviado
  assert.ok(await ui.run("el('.compose-sign').textContent.includes('Administrador')"))
  await ui.run("fill('#compose textarea','Resposta limpa');click('#compose .primary')")
  await ui.wait("els('#history article').length===6")
  const lastSend=mock.stats.actions.filter(a=>a.action==='send').at(-1)
  assert.equal(lastSend.text,'Resposta limpa')

  // Ficha mostra foto, serviço e protocolo de atendimento imutável (sem input)
  await ui.run("click('[data-do=edit]')")
  await ui.wait("visible('dialog form')")
  assert.ok(await ui.run("!!el('dialog .avatar-img')"))
  assert.equal(await ui.run("!!el('dialog [name=protocol]')"),false)
  assert.ok(await ui.run("el('dialog').textContent.includes('Protocolo de atendimento')"))
  assert.ok(await ui.run("el('dialog').textContent.includes('NT-2026-0001')"))
  assert.ok(await ui.run("el('dialog .svc-pill').textContent.includes('Procuração')"))
  await ui.run("click('dialog [data-do=cancel]')")

  // 4. Histórico do WhatsApp, protocolos, paginação e recarga manual
  await ui.run("click('[data-do=history]')")
  await ui.wait("visible('#history-scroll .history-log')")
  assert.equal(await ui.run("el('dialog').getAttribute('aria-describedby')"),'history-disclaimer')
  assert.ok(await ui.run("el('#history-disclaimer').textContent.includes('sincronizado pelo WhatsApp')"))
  assert.ok(await ui.run("el('#history-scroll').textContent.includes('NT-2026-0000')"))
  assert.ok(await ui.run("el('#history-scroll').textContent.includes('NT-2026-0001')"))

  // Verificar deduplicação por external (ext-1) e id (m3), ordem cronológica, WhatsApp da unidade, nota interna e XSS
  const histItems=await ui.run("els('#history-scroll .history-log article').map(a=>({cls:a.className,strong:a.querySelector('strong').textContent,p:a.querySelector('p').textContent}))")
  assert.equal(histItems.filter(x=>x.p.includes('Bom dia, preciso de procuração')).length,1)
  assert.equal(histItems.filter(x=>x.p.includes('Mensagem com snapshot')).length,1)
  assert.ok(histItems[0].p.includes('Enviei certidão antiga'))
  assert.equal(histItems[1].strong,'WhatsApp da unidade')
  assert.equal(await ui.run("!!el('#history-scroll script')"),false)
  assert.equal(histItems.some(x=>x.cls.includes('note')||x.strong.includes('Nota interna')),false)

  // Carregar anteriores com cursor opaco
  await ui.run("click('[data-do=historyMore]')")
  await ui.wait("el('#history-scroll').textContent.includes('Contato muito antigo no WhatsApp')")
  assert.equal(await ui.run("!!el('[data-do=historyMore]')"),false)

  // Solicitar ao WhatsApp (act) NÃO faz refetch automático; Recarregar histórico faz recarga manual
  const histHitsBeforeReq=mock.stats.historyHits.length
  await ui.run("click('[data-do=historyRequest]')")
  await ui.wait("el('#history-status').textContent.includes('Recarregar histórico')")
  assert.equal(mock.stats.actions.filter(a=>a.action==='history'&&a.chatId==='c1').length,1)
  assert.equal(mock.stats.historyHits.length,histHitsBeforeReq)
  await ui.run("click('[data-do=historyReload]')")
  await ui.wait("el('#history-scroll').textContent.includes('Mensagem sincronizada após solicitação')")

  // A mensagem local via SSE fica na conversa e o histórico continua aberto sem incorporá-la.
  mock.pushSseMessage('c1',{id:'m-sse',external:'ext-sse',at:Date.now()+1000,direction:'in',text:'Nova via SSE',userId:null,status:'received',media:null})
  await ui.wait("el('#history').textContent.includes('Nova via SSE')")
  assert.ok(await ui.run("visible('#history-scroll') && !el('#history-scroll').textContent.includes('Nova via SSE')"))
  if(mobile)assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))
  await ui.run("click('dialog [data-do=cancel]')")

  // Busca por protocolo mantida (c2 está em Filas)
  if(mobile)await ui.run("click('[data-do=back]')")
  await ui.run("click('#filters [data-id=waiting]');fill('#query','NT-2026-0002')")
  await ui.wait("els('#list [data-do=chat]').length===1 && el('#list').textContent.includes('João Sem Foto')")
  await ui.run("fill('#query','')")
  await ui.wait("els('#list [data-do=chat]').length===1")

  // Troca de contato cancela resposta lenta de histórico do contato anterior
  mock.setSlowHistory('c1')
  await ui.run("click('#filters [data-id=open]')")
  await ui.wait("visible('[data-do=chat][data-id=c1]')")
  await ui.run("click('[data-do=chat][data-id=c1]')")
  await ui.wait("visible('[data-do=history]')")
  await ui.run("click('[data-do=history]')")
  await ui.wait("visible('dialog[open]')")
  // Fecha e troca para c2 antes da resposta lenta de c1 terminar
  await ui.run("click('dialog [data-do=cancel]')")
  if(mobile)await ui.run("click('[data-do=back]')")
  await ui.run("click('#filters [data-id=waiting]')")
  await ui.wait("visible('[data-do=chat][data-id=c2]')")
  await ui.run("click('[data-do=chat][data-id=c2]')")
  await ui.wait("el('header').textContent.includes('João Sem Foto')")
  await ui.run("click('[data-do=history]')")
  await ui.wait("el('#history-scroll').textContent.includes('Histórico do João')")
  await delay(400)
  assert.equal(await ui.run("el('#history-scroll').textContent.includes('Enviei certidão antiga')"),false)
  // Remoção da conversa via SSE fecha o diálogo imediatamente
  mock.removeChat('c2')
  await ui.wait("!el('dialog[open]')")
  mock.setSlowHistory(null)

  // 5. Configuração admin de automação (desligada por padrão, prévia, serviços numerados, {nome}, avaliação opcional)
  await ui.menu('config')
  await ui.wait("visible('#flow-settings')")
  assert.equal(await ui.run("el('#flow-settings [name=flowEnabled]').checked"),false)
  assert.ok(await ui.run("el('#flow-status-pill').textContent.includes('Desligada')"))
  assert.ok(await ui.run("el('#flow-settings').textContent.includes('Avaliação opcional no fechamento')"))
  await ui.run("fill('#flow-settings [name=welcomeText]','Bem-vindo ao Cartório!');fill('#flow-settings [name=claimText]','Oi, eu sou {nome}, continuo por aqui.');click('[data-do=svcAdd]')")
  await ui.run("const rows=els('.svc-row');rows[2].querySelector('[name=serviceLabel]').value='Dúvidas gerais';rows[2].querySelector('[name=serviceLabel]').dispatchEvent(new Event('input',{bubbles:true}))")
  assert.ok(await ui.run("el('#preview-welcome').textContent.includes('Bem-vindo ao Cartório!') && el('#preview-welcome').textContent.includes('3 - Dúvidas gerais')"))
  assert.ok(await ui.run("el('#preview-claim').textContent.includes('Oi, eu sou Administrador, continuo por aqui.')"))
  await ui.run("el('#flow-settings [name=flowEnabled]').click();click('#flow-settings button.primary')")
  await ui.wait("el('#notice').textContent==='Alterações salvas'")
  const savedSettings=mock.stats.actions.filter(a=>a.action==='settings').at(-1).settings
  assert.equal(savedSettings.flowEnabled,true)
  assert.equal(savedSettings.welcomeText,'Bem-vindo ao Cartório!')
  assert.equal(savedSettings.claimText,'Oi, eu sou {nome}, continuo por aqui.')
  assert.equal(savedSettings.services.length,3)
  assert.deepEqual(savedSettings.services[2],{label:'Dúvidas gerais',sector:'triagem'})
  if(mobile)assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))

  // 6. Aba Ranking pública (pódio 2-1-3, abas de ordenação, lista ranqueada, proteção XSS, CSV/PDF)
  await ui.menu('ranking')
  await ui.wait("visible('.nt-podium .nt-podium-slot.p1')")
  assert.equal(await ui.run("el('.nt-podium-slot.p1 .nt-podium-name').textContent"),'Ana Atual')
  assert.equal(await ui.run("el('.nt-podium-slot.p2 .nt-podium-name').textContent"),'=Admin <script>1</script>')
  assert.equal(await ui.run("el('.nt-podium-slot.p3 .nt-podium-name').textContent"),'Carlos')
  assert.equal(await ui.run("!!el('.nt-rank-stage script')"),false)
  assert.equal(await ui.run("els('.nt-rank-row').length"),3)
  assert.ok(await ui.run("el('.nt-rank-row.is-me').textContent.includes('Você')"))

  // Testar CSV e Imprimir / PDF direto no Ranking
  await ui.run(`(()=>{
    window.__csvDone=null
    let printed=false,blob=null
    window.print=()=>{printed=true}
    const orig=URL.createObjectURL
    URL.createObjectURL=b=>{blob=b;return 'blob:csv-mock'}
    const origClick=HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click=()=>{}
    el('[data-rank-export="csv"]').click()
    el('[data-rank-export="print"]').click()
    URL.createObjectURL=orig
    HTMLAnchorElement.prototype.click=origClick
    if(blob)blob.text().then(text=>{window.__csvDone={printed,text}})
    else window.__csvDone={printed,text:''}
  })()`)
  await ui.wait("window.__csvDone!==null")
  const csvCheck=await ui.run("window.__csvDone")
  assert.equal(csvCheck.printed,true)
  assert.ok(csvCheck.text.includes('Ranking'))
  assert.ok(csvCheck.text.includes('"\'=Admin <script>1</script>"'))
  assert.ok(csvCheck.text.includes('05:30'))
  assert.ok(csvCheck.text.includes('não representa avaliação de produtividade'))
  if(mobile)assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))

  // 7. Logout limpa sessão/cache; não-admin não vê Config/Audit mas visualiza Dashboard, Usuário e Ranking público com pódio
  if(mobile)await ui.run("click('[data-do=menu]')")
  await ui.run("click('[data-do=logout]')")
  await ui.wait("visible('#credentials')")
  assert.equal(await ui.run("document.body.textContent.includes('Maria Cliente')"),false)
  const hitsAfterLogout=mock.stats.photoHits.c1||0
  await ui.run("fill('[name=login]','ana');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  await ui.menu('desk')
  await ui.wait("visible('#queue') && visible('#btn-eye-others')")
  await ui.run("click('#btn-eye-others')")
  await ui.wait("!!el('#list [data-id=c1] .avatar-img')")
  assert.ok((mock.stats.photoHits.c1||0)>hitsAfterLogout,'Foto deve recarregar após logout/novo login')
  assert.equal(await ui.run("!!el('[data-id=config],[data-id=audit]')"),false)
  await ui.menu('profile')
  await ui.wait("visible('form[data-form=profile]')")
  await ui.menu('ranking')
  await ui.wait("visible('.nt-podium .nt-podium-slot.p1')")
  assert.equal(await ui.run("el('.nt-podium-slot.p1 .nt-podium-name').textContent"),'Ana Atual')
  assert.ok(await ui.run("el('.nt-rank-row.is-me').textContent.includes('Ana Atual')"))
  assert.ok(await ui.run("el('.nt-rank-row.is-me').textContent.includes('Você')"))
  if(mobile)assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))

  assert.deepEqual(ui.cdp.errors,[])
})
