// node --test tests/ux-delegation.cjs — Testes UI Wave-2 com mock HTTP/SSE + Chrome/Edge local.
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

function createMockServer(){
  const streams=new Set()
  const stats={actions:[],mediaHeaders:[]}
  const account=require('./simulated-channel.cjs').session()
  let logged=null

  let sectors=[
    {id:'triagem',label:'Triagem'},
    {id:'notas',label:'Notas'},
    {id:'protesto',label:'Protesto'}
  ]

  const users=[
    {id:'u-admin',name:'Administrador',jobTitle:'Tabelião',login:'admin',role:'admin',sectors:['triagem','notas','protesto'],availability:'available',online:true,active:true},
    {id:'u-maria',name:'Maria Silva',jobTitle:'Escrevente',login:'maria',role:'notas',sectors:['notas','triagem'],availability:'available',online:true,active:true},
    {id:'u-joao',name:'João Souza',jobTitle:'Auxiliar',login:'joao',role:'notas',sectors:['notas'],availability:'pause',online:true,active:true},
    {id:'u-ana',name:'Ana Costa',jobTitle:'Escrevente',login:'ana',role:'notas',sectors:['notas','protesto'],availability:'lunch',online:true,active:true},
    {id:'u-pedro',name:'Pedro Lima',jobTitle:'Atendente',login:'pedro',role:'notas',sectors:['notas'],availability:'available',online:false,active:true}
  ]

  let settings={
    awayEnabled:false,awayText:'',start:'08:00',end:'17:00',
    transferTimeoutMin:15,
    flowEnabled:false,
    welcomeText:'Olá! Bem-vindo ao Tabelionato Notare.',
    claimText:'Olá! Sou {nome} e vou dar continuidade ao seu atendimento.',
    services:[
      {label:'Procuração pública',sector:'notas'},
      {label:'Certidão de protesto',sector:'protesto'}
    ]
  }

  let shortcuts=[
    {id:'sc-1',sector:'notas',key:'docs',text:'Por favor, envie foto do RG e CPF para prosseguirmos com a lavratura.'},
    {id:'sc-2',sector:'notas',key:'prazo',text:'O prazo médio para entrega da certidão é de até 2 dias úteis.'},
    {id:'sc-3',sector:'protesto',key:'boleto',text:'Segue orientação para emissão da guia de cancelamento de protesto.'}
  ]

  const now=Date.now()
  const chats=[
    {
      id:'c1',phone:'5574999991001',name:'Cliente Escritura',sector:'notas',ownerId:'u-admin',
      pendingOwnerId:null,transferPending:false,
      transferNote:'',transferBy:null,transferAt:null,transferFromSector:null,transferFromOwnerId:null,
      priority:'normal',service:'Procuração pública',
      status:'open',createdAt:now-40*60000,updatedAt:now-2*60000,closedAt:null,
      tags:['Escritura'],cpf:'111.222.333-44',protocol:'NT-2026-2001',
      protocols:[{protocol:'NT-2026-2001',startedAt:now-40*60000,closedAt:null,ownerId:'u-admin'}],
      waitingSince:now-20*60000,awaitingReply:true,
      messages:[
        {id:'m1',external:'ext-1',at:now-35*60000,direction:'in',text:'Bom dia, preciso de certidão atualizada do imóvel.',userId:null,authorName:'Cliente Escritura',status:'received',media:null,replyTo:null,canEdit:false,canDelete:false},
        {id:'m2',external:'ext-2',at:now-30*60000,direction:'out',text:'Certo, vamos conferir a certidão no livro.',userId:'u-admin',authorName:'Administrador',authorJobTitle:'Tabelião',status:'sent',media:null,replyTo:null,canEdit:true,canDelete:true},
        {id:'m3',external:'ext-3',at:now-20*60000,direction:'in',text:'Enviei os dados da certidão e aguardo retorno.',userId:null,authorName:'Cliente Escritura',status:'received',media:null,replyTo:null,canEdit:false,canDelete:false}
      ],
      records:[]
    },
    {
      id:'c2',phone:'5574999991002',name:'Cliente Urgente',sector:'protesto',ownerId:null,
      pendingOwnerId:null,transferPending:false,
      transferNote:'',transferBy:null,transferAt:null,transferFromSector:null,transferFromOwnerId:null,
      priority:'urgent',service:'Certidão de protesto',
      status:'open',createdAt:now-50*60000,updatedAt:now-10*60000,closedAt:null,
      tags:[],cpf:'',protocol:'NT-2026-2002',
      protocols:[{protocol:'NT-2026-2002',startedAt:now-50*60000,closedAt:null,ownerId:null}],
      waitingSince:now-35*60000,awaitingReply:true,
      messages:[
        {id:'m20',external:'ext-20',at:now-35*60000,direction:'in',text:'Urgente: título vence hoje!',userId:null,authorName:'Cliente Urgente',status:'received',media:null,replyTo:null,canEdit:false,canDelete:false}
      ],
      records:[]
    },
    {
      id:'c3',phone:'5574999991003',name:'Cliente Prioridade Legal',sector:'notas',ownerId:'u-maria',
      pendingOwnerId:null,transferPending:false,
      transferNote:'',transferBy:null,transferAt:null,transferFromSector:null,transferFromOwnerId:null,
      priority:'legal',service:'Procuração pública',
      status:'open',createdAt:now-60*60000,updatedAt:now-1*60000,closedAt:null,
      tags:[],cpf:'',protocol:'NT-2026-2003',
      protocols:[{protocol:'NT-2026-2003',startedAt:now-60*60000,closedAt:null,ownerId:'u-maria'}],
      waitingSince:null,awaitingReply:false,
      messages:[
        {id:'m30',external:'ext-30',at:now-15*60000,direction:'in',text:'Olá, sou idoso e preciso de orientação.',userId:null,authorName:'Cliente Prioridade Legal',status:'received',media:null,replyTo:null,canEdit:false,canDelete:false},
        {id:'m31',external:'ext-31',at:now-1*60000,direction:'out',text:'Já encaminhamos sua minuta, aguardo confirmação.',userId:'u-maria',authorName:'Maria Silva',authorJobTitle:'Escrevente',status:'sent',media:null,replyTo:null,canEdit:false,canDelete:false}
      ],
      records:[]
    }
  ]

  function userVisible(u,secId){
    if(u.role==='admin')return true
    const list=Array.isArray(u.sectors)&&u.sectors.length?u.sectors:[u.role]
    return list.includes(secId)
  }

  function buildState(){
    if(!logged)return {me:null,sectors:[],users:[],chats:[],shortcuts:[],settings:{},wa:{status:'offline',typing:[]},audit:[]}
    const isAdmin=logged.role==='admin'
    const staff=users.map(u=>({
      ...u,
      sectors:u.role==='admin'?sectors.map(s=>s.id):u.sectors,
      login:isAdmin||u.id===logged.id?u.login:'',
      openChats:chats.filter(c=>c.status==='open'&&c.ownerId===u.id).length,
      pendingTransfers:chats.filter(c=>c.status==='open'&&c.transferPending&&c.pendingOwnerId===u.id).length
    }))
    return {
      me:staff.find(u=>u.id===logged.id),
      sectors,
      users:staff,
      chats:chats.filter(c=>userVisible(logged,c.sector)),
      shortcuts:shortcuts.filter(s=>userVisible(logged,s.sector)),
      settings,
      wa:{...account,status:'online',qr:null,error:null,typing:[]},
      audit:[],
      ranking:[]
    }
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

      if(b.action==='availability'){
        if(!['available','pause','lunch'].includes(b.status))return json(400,{error:'Status inválido'})
        const u=users.find(x=>x.id===logged.id)
        u.availability=b.status
        return json(200,buildState())
      }
      if(b.action==='sector'){
        if(logged.role!=='admin')return json(403,{error:'Sem permissão'})
        const existing=sectors.find(s=>s.id===b.id)
        if(existing)existing.label=b.label
        else{
          const id=b.label.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'setor'
          sectors.push({id,label:b.label})
        }
        return json(200,buildState())
      }
      if(b.action==='deleteSector'){
        if(logged.role!=='admin')return json(403,{error:'Sem permissão'})
        if(b.id==='triagem')return json(400,{error:'O setor Triagem é obrigatório'})
        sectors=sectors.filter(s=>s.id!==b.id)
        return json(200,buildState())
      }
      if(b.action==='shortcut'){
        const s=b.shortcut
        const existing=s.id&&shortcuts.find(x=>x.id===s.id)
        if(existing){existing.sector=s.sector;existing.key=s.key;existing.text=s.text}
        else shortcuts.push({id:'sc-'+(shortcuts.length+1),sector:s.sector,key:s.key,text:s.text})
        return json(200,buildState())
      }
      if(b.action==='deleteShortcut'){
        shortcuts=shortcuts.filter(s=>s.id!==b.id)
        return json(200,buildState())
      }
      if(b.action==='settings'){
        settings={...settings,...b.settings}
        return json(200,buildState())
      }
      if(b.action==='user'){
        const existing=b.id&&users.find(u=>u.id===b.id)
        const secList=b.role==='admin'?sectors.map(s=>s.id):(Array.isArray(b.sectors)&&b.sectors.length?b.sectors:[b.role])
        if(existing){
          existing.name=b.name;existing.jobTitle=b.jobTitle||'';existing.role=b.role;existing.sectors=secList;existing.active=b.active
        }else{
          users.push({id:'u-new-'+users.length,name:b.name,jobTitle:b.jobTitle||'',login:b.login,role:b.role,sectors:secList,availability:'available',online:false,active:b.active})
        }
        return json(200,buildState())
      }
      if(b.action==='priority'){
        const c=chats.find(x=>x.id===b.chatId)
        c.priority=b.priority
        return json(200,buildState())
      }
      if(b.action==='edit'){
        const c=chats.find(x=>x.id===b.chatId)
        c.name=b.name;c.cpf=b.cpf;c.tags=b.tags
        if('service' in b)c.service=b.service
        if('priority' in b)c.priority=b.priority
        return json(200,buildState())
      }
      if(b.action==='transfer'){
        const c=chats.find(x=>x.id===b.chatId)
        c.transferFromSector=c.sector
        c.transferFromOwnerId=c.ownerId
        c.sector=b.sector
        c.ownerId=null
        c.pendingOwnerId=b.ownerId||null
        c.transferPending=true
        c.transferNote=b.note||''
        c.transferBy=logged.id
        c.transferAt=Date.now()
        if(b.service)c.service=b.service
        if(b.priority)c.priority=b.priority
        return json(200,buildState())
      }
      if(b.action==='claim'){
        const c=chats.find(x=>x.id===b.chatId)
        c.ownerId=logged.id
        c.pendingOwnerId=null
        c.transferPending=false
        return json(200,buildState())
      }
      if(b.action==='release'){
        const c=chats.find(x=>x.id===b.chatId)
        c.ownerId=null
        c.pendingOwnerId=null
        c.transferPending=false
        c.transferNote=b.note||''
        c.transferBy=logged.id
        c.transferAt=Date.now()
        return json(200,buildState())
      }
      if(b.action==='declineTransfer'){
        const c=chats.find(x=>x.id===b.chatId)
        if(b.mode!=='queue'&&c.transferFromSector)c.sector=c.transferFromSector
        c.ownerId=null
        c.pendingOwnerId=null
        c.transferPending=false
        c.transferNote=b.reason?'Transferência devolvida: '+b.reason:c.transferNote
        c.transferBy=logged.id
        c.transferAt=Date.now()
        return json(200,buildState())
      }
      if(b.action==='send'){
        const c=chats.find(x=>x.id===b.chatId)
        const ref=b.replyToId?c.messages.find(m=>m.id===b.replyToId):null
        const replyTo=ref?{id:ref.id,external:ref.external,authorName:ref.authorName||'Cliente',text:ref.text,direction:ref.direction}:null
        c.messages.push({
          id:'m-s-'+Date.now(),external:'ext-s-'+Date.now(),at:Date.now(),direction:'out',
          text:b.text,userId:logged.id,authorName:logged.name,authorJobTitle:logged.jobTitle,
          status:'sent',media:null,replyTo,canEdit:true,canDelete:true
        })
        c.waitingSince=null
        c.awaitingReply=false
        c.updatedAt=Date.now()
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
    if(p==='/api/photo'){res.writeHead(204);return res.end()}

    const file=p==='/'?'/index.html':p
    const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2'}
    const type=types[path.extname(file)]
    const target=file.startsWith('/visual/')?path.join(visualDir,file.slice('/visual/'.length)):path.join(publicDir,file)
    if(!type||!fs.existsSync(target)){res.writeHead(404);return res.end('Not found')}
    res.setHeader('Content-Type',type)
    fs.createReadStream(target).pipe(res)
  })

  return {
    server,stats,
    async close(){
      for(const r of streams)r.end()
      await new Promise(resolve=>server.close(resolve))
    }
  }
}

async function openTab(base,mobile){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'notare-uxdel-'))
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
    if(mobile&&!(await run("el('aside').classList.contains('expanded')")))await run("click('[data-do=menu]')")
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

for(const mobile of [false,true])test('Wave-2 UI: setores dinâmicos, multissetor, disponibilidade, transferência inteligente, fila, reply, busca e / ('+(mobile?'móvel':'desktop')+')',{timeout:90000,skip:!browser},async t=>{
  const mock=createMockServer()
  mock.server.listen(0,'127.0.0.1')
  await once(mock.server,'listening')
  const base='http://127.0.0.1:'+mock.server.address().port
  const ui=await openTab(base,mobile)
  t.after(async()=>{await ui.cleanup();await mock.close()})

  // 1. Login admin e verificação de sidebar sem abas removidas
  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','admin');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  assert.equal(await ui.run("!el('[data-id=pedidos],[data-id=agenda],[data-id=daje],[data-id=protesto],[data-id=relatorios],[data-id=shortcuts]')"),true)

  // 2. Status de disponibilidade (availability) no sidebar #profile
  if(mobile)await ui.run("click('[data-do=menu]')")
  await ui.wait("visible('select[data-avail]')")
  await ui.run("fill('select[data-avail]','pause')")
  await ui.wait("el('#notice').textContent.includes('Em pausa')")
  await ui.run("fill('select[data-avail]','lunch')")
  await ui.wait("el('#notice').textContent.includes('Almoço')")
  await ui.run("fill('select[data-avail]','available')")
  await ui.wait("el('#notice').textContent.includes('Disponível')")
  assert.deepEqual(mock.stats.actions.filter(a=>a.action==='availability').map(a=>a.status),['pause','lunch','available'])
  if(mobile)await ui.run("click('[data-do=menu]')")

  // 3. Configurações: Setores dinâmicos (#sectors-card), transferTimeoutMin e Modelos rápidos (#shortcuts-card)
  await ui.menu('config')
  await ui.wait("visible('#sectors-card') && visible('#shortcuts-card')")
  // Triagem não pode ser removida
  assert.equal(await ui.run("!!el('[data-do=deleteSector][data-sector-id=triagem]')"),false)
  assert.equal(await ui.run("!!el('[data-do=deleteSector][data-sector-id=protesto]')"),true)
  // Criar novo setor dinâmico
  await ui.run("fill('#sector-add-form [name=label]','Registro Civil');click('#sector-add-form button')")
  await ui.wait("el('#sectors-list').textContent.includes('Registro Civil')")
  // Renomear setor criado
  await ui.run("click('[data-do=renameSector][data-sector-id=registro-civil]')")
  await ui.wait("visible('dialog form[data-form=sector]')")
  await ui.run("fill('dialog [name=label]','Registro Civil Geral');click('dialog .primary')")
  await ui.wait("el('#sectors-list').textContent.includes('Registro Civil Geral')")
  // Salvar transferTimeoutMin em #flow-settings
  await ui.run("fill('#flow-settings [name=transferTimeoutMin]','25');click('#flow-settings button.primary')")
  await ui.wait("el('#notice').textContent==='Alterações salvas'")
  const lastSettings=mock.stats.actions.filter(a=>a.action==='settings').at(-1).settings
  assert.equal(lastSettings.transferTimeoutMin,25)
  // Adicionar modelo rápido no #shortcuts-card
  await ui.run("click('#shortcuts-card [data-do=shortcut]')")
  await ui.wait("visible('dialog form[data-form=shortcut]')")
  await ui.run("fill('dialog [name=sector]','notas');fill('dialog [name=key]','assinatura');fill('dialog [name=text]','Favor comparecer com documento original com foto.');click('dialog .primary')")
  await ui.wait("el('#shortcuts-list').textContent.includes('/assinatura')")
  // Remover o setor de teste criado
  await ui.run("click('[data-do=deleteSector][data-sector-id=registro-civil]')")
  await ui.wait("!el('#sectors-list').textContent.includes('Registro Civil Geral')")
  if(mobile)assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))

  // 4. Equipe: pills multissetor, presença ao vivo, carga e checkboxes multissetor no modal Usuário
  await ui.menu('team')
  await ui.wait("visible('.team-entry')")
  assert.ok(await ui.run("el('#page').textContent.includes('Maria Silva') && el('#page').textContent.includes('Disponível') && el('#page').textContent.includes('Em pausa') && el('#page').textContent.includes('Almoço') && el('#page').textContent.includes('Offline')"))
  await ui.run("click('[data-do=user]')")
  await ui.wait("visible('#user-sectors-box')")
  await ui.run("fill('dialog [name=name]','Clara Multissetor');fill('dialog [name=jobTitle]','Escrevente');fill('dialog [name=login]','clara');fill('dialog [name=password]','12345678')")
  await ui.run("el('dialog input[name=sectorCheck][value=notas]').checked=true;el('dialog input[name=sectorCheck][value=protesto]').checked=true;click('dialog .primary')")
  await ui.wait("el('#notice').textContent==='Alterações salvas'")
  const userAct=mock.stats.actions.filter(a=>a.action==='user').at(-1)
  assert.deepEqual(userAct.sectors,['triagem','notas','protesto'])
  if(mobile)assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))

  // 5. Fila inteligente: 4 abas (Abertas próprias por padrão, Filas só em aguardo), olhinho, Sem resposta, setor, prioridade, ordenação por espera e badges ao vivo
  await ui.menu('desk')
  await ui.wait("visible('#q-subfilters') && visible('#list')")
  // Por padrão Abertas mostra só c1 (do admin) com wait-pill.warn
  assert.deepEqual(await ui.run("els('#list [data-do=chat]').map(b=>b.dataset.id)"),['c1'])
  assert.ok(await ui.run("!!el('#list [data-id=c1] .wait-pill.warn')"))
  // Aba Filas mostra SOMENTE quem está em aguardo (c2) com etiqueta de fila, danger e urgent
  await ui.run("click('#filters [data-id=waiting]')")
  await ui.wait("visible('#queue-tags') && visible('#list [data-id=c2]')")
  assert.deepEqual(await ui.run("els('#list [data-do=chat]').map(b=>b.dataset.id)"),['c2'])
  assert.ok(await ui.run("!!el('#list [data-id=c2] .wait-pill.danger') && !!el('#list [data-id=c2] .prio-pill.urgent')"))
  // Voltar para Abertas e ligar o olhinho -> mostra c1 (admin) e c3 (Maria)
  await ui.run("click('#filters [data-id=open]');click('#btn-eye-others')")
  await ui.wait("visible('#list [data-id=c3]')")
  assert.ok(await ui.run("!!el('#list [data-id=c3] .wait-pill.calm') && !!el('#list [data-id=c3] .prio-pill.legal')"))
  // Ordenação por tempo de espera: legal (c3) > normal (c1)
  await ui.run("click('[data-do=toggleSort]')")
  assert.deepEqual(await ui.run("els('#list [data-do=chat]').map(b=>b.dataset.id)"),['c3','c1'])
  // Chip Sem resposta -> apenas c1
  await ui.run("click('#wa-quick-filters [data-id=unanswered]')")
  assert.deepEqual(await ui.run("els('#list [data-do=chat]').map(b=>b.dataset.id)"),['c1'])
  await ui.run("click('#wa-quick-filters [data-id=all]')")
  // Filtro de setor e prioridade
  await ui.run("fill('#q-sector','notas')")
  assert.deepEqual(await ui.run("els('#list [data-do=chat]').map(b=>b.dataset.id)"),['c3','c1'])
  await ui.run("fill('#q-priority','legal')")
  assert.deepEqual(await ui.run("els('#list [data-do=chat]').map(b=>b.dataset.id)"),['c3'])
  await ui.run("fill('#q-sector','');fill('#q-priority','')")
  assert.equal(await ui.run("els('#list [data-do=chat]').length"),2)
  await ui.run("click('#btn-eye-others')")
  if(mobile)assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))

  // 6. Abrir c1: Reply/Quote, Busca na conversa, Modelos inline (/), Prioridade e Ficha
  await ui.run("click('[data-do=chat][data-id=c1]')")
  await ui.wait("visible('#compose')")

  // Busca na conversa
  await ui.run("click('[data-do=toggleThreadSearch]')")
  await ui.wait("visible('#thread-q')")
  await ui.run("fill('#thread-q','certidão')")
  await ui.wait("els('#history mark.hl').length===3 && el('#thread-q-count').textContent==='1/3'")
  await ui.run("click('[data-do=threadSearchNext]')")
  await ui.wait("el('#thread-q-count').textContent==='2/3'")
  await ui.run("click('[data-do=threadSearchPrev]')")
  await ui.wait("el('#thread-q-count').textContent==='1/3'")
  await ui.run("click('.thread-search [data-do=toggleThreadSearch]')")
  await ui.wait("!el('#thread-q') && els('#history mark.hl').length===0")

  // Inline / modelos rápidos no compositor
  await ui.run("fill('#compose textarea','/ass')")
  await ui.wait("visible('#slash-menu') && el('#slash-menu').textContent.includes('/assinatura')")
  await ui.run("el('#compose textarea').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))")
  await ui.wait("!visible('#slash-menu') && el('#compose textarea').value.includes('documento original com foto')")
  await ui.run("fill('#compose textarea','')")

  // Reply / Quote: clicar responder em m1 -> .reply-bar -> enviar com replyToId -> renderizar .quote-box -> clicar jumpMsg
  await ui.run("click('[data-do=replyMsg][data-id=m1]')")
  await ui.wait("visible('.reply-bar') && el('.reply-bar').textContent.includes('Cliente Escritura')")
  await ui.run("fill('#compose textarea','Confirmado, já verificamos!');click('#compose .primary')")
  await ui.wait("!!el('#history .quote-box')")
  const sendAct=mock.stats.actions.filter(a=>a.action==='send').at(-1)
  assert.equal(sendAct.replyToId,'m1')
  assert.ok(await ui.run("el('#history .quote-box').textContent.includes('certidão atualizada')"))
  // Observe o destaque de 950 ms no navegador, sem depender da latência entre comandos.
  await ui.run(`(() => {
    const target=el('#history article[data-msg-id=m1]')
    window.quoteFlashed=false
    const observer=new MutationObserver(()=>{
      if(target.classList.contains('quote-flash')){
        window.quoteFlashed=true
        observer.disconnect()
      }
    })
    observer.observe(target,{attributes:true,attributeFilter:['class']})
    click('#history .quote-box')
  })()`)
  await ui.wait("window.quoteFlashed")

  // Botão de prioridade no cabeçalho + Ficha com assunto/prioridade editáveis
  await ui.run("click('header [data-do=priority]')")
  await ui.wait("el('header [data-do=priority]').textContent.includes('Prioridade legal')")
  await ui.run("click('[data-do=edit]')")
  await ui.wait("visible('dialog form[data-form=edit]')")
  await ui.run("fill('dialog [name=service]','Escritura de compra e venda');fill('dialog [name=priority]','urgent');click('dialog .primary')")
  await ui.wait("el('header').textContent.includes('Escritura de compra e venda') && el('header [data-do=priority]').textContent.includes('Urgente')")

  // 7. Devolver à fila (release) -> reassumir -> Transferência inteligente com presença/carga e resumo de passagem -> Recusar (declineTransfer)
  await ui.run("click('[data-do=release]')")
  await ui.wait("visible('dialog form[data-form=release]')")
  await ui.run("fill('dialog [name=note]','Cliente retorna com matrícula amanhã');click('dialog .primary')")
  await ui.wait("visible('.handover-banner') && el('.handover-banner').textContent.includes('retorna com matrícula') && visible('[data-do=claim]')")
  const relAct=mock.stats.actions.filter(a=>a.action==='release').at(-1)
  assert.equal(relAct.chatId,'c1')
  assert.equal(relAct.note,'Cliente retorna com matrícula amanhã')

  // Reassumir c1 e transferir para Maria com resumo de passagem
  await ui.run("click('[data-do=claim]')")
  await ui.wait("!el('[data-do=claim]') && visible('[data-do=release]')")
  await ui.run("click('[data-do=transfer]')")
  await ui.wait("visible('dialog form[data-form=transfer]')")
  const ownerOpts=await ui.run("[...el('dialog [name=ownerId]').options].map(o=>o.textContent)")
  assert.ok(ownerOpts.some(t=>t.includes('●')&&t.includes('Maria Silva')&&t.includes('Disponível')&&t.includes('1 aberto')))
  assert.ok(ownerOpts.some(t=>t.includes('●')&&t.includes('João Souza')&&t.includes('Em pausa')))
  assert.ok(ownerOpts.some(t=>t.includes('●')&&t.includes('Ana Costa')&&t.includes('Almoço')))
  assert.ok(ownerOpts.some(t=>t.includes('○')&&t.includes('Pedro Lima')&&t.includes('Offline')))
  await ui.run("fill('dialog [name=ownerId]','u-maria');fill('dialog [name=service]','Conferência de RG');fill('dialog [name=priority]','legal');fill('dialog [name=note]','Cliente enviou certidão, falta conferir RG do cônjuge');click('dialog .primary')")
  await ui.wait("visible('.handover-banner') && el('.handover-banner').textContent.includes('falta conferir RG')")
  const trAct=mock.stats.actions.filter(a=>a.action==='transfer').at(-1)
  assert.equal(trAct.ownerId,'u-maria')
  assert.equal(trAct.service,'Conferência de RG')
  assert.equal(trAct.priority,'legal')
  assert.equal(trAct.note,'Cliente enviou certidão, falta conferir RG do cônjuge')

  // Login como Maria: vê resumo de passagem ANTES de aceitar e pode Recusar transferência
  if(mobile)await ui.run("click('[data-do=menu]')")
  await ui.run("click('[data-do=logout]')")
  await ui.wait("visible('#credentials')")
  await ui.run("fill('[name=login]','maria');fill('[name=password]','12345678');click('#credentials button')")
  await ui.wait("visible('.nt-dash')")
  await ui.menu('desk')
  await ui.run("click('#filters [data-id=waiting]')")
  await ui.wait("visible('#list [data-id=c1]')")
  await ui.run("click('[data-do=chat][data-id=c1]')")
  await ui.wait("visible('.handover-banner') && visible('[data-do=claim]') && visible('[data-do=declineTransfer]')")
  assert.ok(await ui.run("el('.handover-banner').textContent.includes('falta conferir RG')"))

  // Testar modo escuro (html.night) e overflow zero
  if(mobile)await ui.run("click('[data-do=menu]')")
  await ui.run("click('[data-do=theme]')")
  await ui.wait("document.documentElement.classList.contains('night')")
  if(mobile){
    await ui.run("click('[data-do=menu]')")
    assert.ok(await ui.run('document.body.scrollWidth<=window.innerWidth'))
  }

  // Recusar transferência devolvendo à fila
  await ui.run("click('[data-do=declineTransfer]')")
  await ui.wait("visible('dialog form[data-form=declineTransfer]')")
  await ui.run("fill('dialog [name=mode]','queue');fill('dialog [name=reason]','Estou em atendimento presencial');click('dialog .primary')")
  await ui.wait("el('#notice').textContent==='Transferência recusada' && !el('[data-do=declineTransfer]')")
  const decAct=mock.stats.actions.filter(a=>a.action==='declineTransfer').at(-1)
  assert.equal(decAct.chatId,'c1')
  assert.equal(decAct.mode,'queue')
  assert.equal(decAct.reason,'Estou em atendimento presencial')

  assert.deepEqual(ui.cdp.errors,[])
})
