'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const browser=[process.env.CHROME_PATH,process.env.ProgramFiles+'/Google/Chrome/Application/chrome.exe',process.env['ProgramFiles(x86)']+'/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium'].find(p=>p&&fs.existsSync(p))
const dir=path.resolve(__dirname,'../live/public/tools')
const source=fs.readFileSync(path.join(dir,'index.js'),'utf8')
const now=Date.now()
const state={
  me:{id:'u1',name:'Henrique Campos',jobTitle:'Escrevente',role:'admin',avatarUrl:'/api/user-photo/u1?v=1'},
  wa:{status:'online',typing:[]},
  settings:{flowEnabled:true},
  users:[
    {id:'u1',name:'Henrique Campos',jobTitle:'Escrevente',role:'admin',active:true,avatarUrl:'/api/user-photo/u1?v=1'},
    {id:'u2',name:'=Ana <script>1</script>',jobTitle:'Auxiliar',role:'notas',active:true,avatarUrl:'https://evil.example/a.png'}
  ],
  ranking:[
    {userId:'u1',name:'Henrique Campos',jobTitle:'Escrevente',role:'admin',active:true,avatarUrl:'/api/user-photo/u1?v=1',loggedMs:5400000,finished:12,ratingCount:4,ratingAvg:4.9},
    {userId:'u2',name:'=Ana <script>1</script>',jobTitle:'Auxiliar',role:'notas',active:true,avatarUrl:'https://evil.example/a.png',loggedMs:7200000,finished:6,ratingCount:2,ratingAvg:4.5},
    {userId:'u3',name:'Inativo',jobTitle:'Ex',role:'protesto',active:false,loggedMs:9999999,finished:99,ratingCount:10,ratingAvg:5}
  ],
  chats:[
    {id:'1',name:'<img>',phone:'5574999990001',sector:'notas',ownerId:'u1',status:'open',updatedAt:now-20*60000,messages:[
      {direction:'in',at:now-20*60000,text:'Aguardando retorno'}
    ]},
    {id:'2',name:'Fila Livre',phone:'5574999990002',sector:'triagem',ownerId:null,status:'open',updatedAt:now-5*60000,messages:[
      {direction:'in',at:now-5*60000,text:'Preciso de certidão'}
    ]},
    {id:'3',name:'Encerrado',phone:'5574999990003',sector:'protesto',ownerId:null,status:'closed',closedAt:now-1000,messages:[
      {direction:'in',at:now-50000,text:'Obrigado'}
    ]}
  ]
}

test('Dashboard, Ranking (3 modos), sanitização de avatar e CSV seguro',async()=>{
  const mod=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
  assert.equal(mod.formatHours(5400000),'01:30')
  assert.equal(mod.csv([['=Teste','a";b']]),'\uFEFF"\'=Teste";"a"";b"')

  const dash=mod.buildDashboard(state,now)
  assert.equal(dash.metrics.awaitingReply,2)
  assert.equal(dash.metrics.queueFree,1)
  assert.equal(dash.metrics.mine,1)
  assert.equal(dash.metrics.hasOverdueWait,true)
  assert.equal(dash.attention.length,2)
  assert.equal(dash.attention[0].id,'1')

  const rankRating=mod.buildRanking(state,'rating')
  assert.equal(rankRating.items.length,2) // inativo filtrado
  assert.equal(rankRating.items[0].userId,'u1')
  assert.equal(rankRating.items[0].avatarUrl,'/api/user-photo/u1?v=1')
  assert.equal(rankRating.items[1].avatarUrl,null) // URL externa rejeitada

  const rankHours=mod.buildRanking(state,'hours')
  assert.equal(rankHours.items[0].userId,'u2')
})

const live={
  ...state,
  me:{...state.me,avatarUrl:null},
  sectors:[{id:'triagem',label:'Recepção'},{id:'notas',label:'Notas'},{id:'escrituras',label:'Escrituras'}],
  ranking:state.ranking.map(r=>({...r,avatarUrl:null})),
  users:[
    {...state.users[0],avatarUrl:null,online:true,availability:'available',openChats:2,pendingTransfers:1},
    {...state.users[1],sectors:['notas','escrituras'],online:true,availability:'pause',openChats:4,pendingTransfers:2},
    {id:'u4',role:'triagem',name:'Equipe A',online:true,availability:'lunch'},
    {id:'u5',role:'escrituras',name:'Equipe B',online:false,availability:'available'},
    {id:'u6',role:'admin',name:'Inativo',active:false}
  ],
  chats:[
    {...state.chats[0],awaitingReply:false,waitingSince:null},
    state.chats[1],
    {...state.chats[2],transferPending:true},
    {id:'4',sector:'escrituras',name:'Urgência',service:'Procuração',priority:'urgent',awaitingReply:true,waitingSince:now-60000},
    {id:'5',sector:'outro',priority:'legal',waitingSince:now-1200000,awaitingReply:true},
    {id:'6',sector:'notas',transferPending:true,pendingOwnerId:'u1',transferAt:now-180000,transferNote:'Conferir <documento>'},
    {id:'7',sector:'notas',transferPending:true,pendingOwnerId:null,updatedAt:now-240000}
  ]
}

test('Setores dinâmicos, espera do servidor, prioridades e supervisão',async()=>{
  const mod=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
  const dash=mod.buildDashboard(live,now)
  assert.deepEqual(dash.sectors.map(s=>[s.label,s.open]),[['Recepção',1],['Notas',3],['Escrituras',1],['outro',1]])
  assert.deepEqual(dash.attention.map(c=>c.id),['6','4','5','2','7'])
  assert.deepEqual(dash.attention.slice(1,3).map(c=>[c.priority,c.waitMs]),[['urgent',60000],['legal',1200000]])
  assert.equal(dash.attention[0].transferNote,'Conferir <documento>')
  assert.equal(dash.metrics.awaitingReply,3)
  assert.equal(dash.metrics.overdueCount,1)
  assert.equal(dash.metrics.queueFree,4)
  assert.deepEqual(dash.supervision.team.map(u=>u.availabilityLabel),['Em pausa','Disponível','Almoço','Offline'])
  assert.deepEqual(dash.supervision.pendingTransfers.map(t=>[t.id,t.waitMs,t.pendingOwnerName]),[['7',240000,'Fila do setor'],['6',180000,live.me.name]])
  const item=mod.buildRanking(live).items[1]
  assert.deepEqual([item.roleLabel,item.online,item.availability,item.openChats],['Notas · Escrituras',true,'pause',4])
  assert.equal(mod.buildDashboard({...live,me:live.users[1]},now).supervision,undefined)
})

async function exercise(state,legacy){
  const main=document.querySelector('main')
  const q=s=>main.querySelector(s)
  let openedChat=null,openedDesk=null,navTarget=null
  render(main,{state:legacy,openChat:id=>{openedChat=id},openDesk:f=>f==='unanswered'?false:openedDesk=f})
  if(q('script')||q('section').scrollWidth>q('section').clientWidth) throw Error('legacy-overflow-or-xss')
  q('[data-open-chat="1"]').click()
  if(openedChat!=='1') throw Error('openChat')
  q('[data-dash-desk="unanswered"]').click()
  if(openedDesk!=='open') throw Error('legacy-filter')
  if(!q('.nt-sup-card').textContent.includes('Nenhuma transferência parada agora')) throw Error('empty-transfers')
  const actions=[]
  const act=async body=>{
    actions.push(body)
    if(actions.length===3) throw Error('Conflito')
  }
  render(main,{
    state,view:'dashboard',act,
    openChat:id=>{openedChat=id},
    openDesk:f=>{openedDesk=f},
    navigate:v=>{navTarget=v},
    openNew:()=>{},
    openArchive:()=>{}
  })
  if(q('script')||q('section').scrollWidth>q('section').clientWidth) throw Error('dashboard-overflow-or-xss')
  q('[data-open-chat="2"]').click()
  if(openedChat!=='2') throw Error('openChat')
  q('[data-dash-desk="waiting"]').click()
  if(openedDesk!=='waiting') throw Error('openDesk')
  q('[data-dash-desk="unanswered"]').click()
  if(openedDesk!=='unanswered') throw Error('unanswered')
  for(const text of ['Urgente','Prioridade legal','Procuração','Escrituras']){
    if(!q('.nt-att-list').textContent.includes(text)) throw Error(text)
  }
  for(const text of ['Disponível','Em pausa','Almoço','Offline','4 abertos','2 pendentes','Conferir <documento>']){
    if(!q('.nt-sup-card').textContent.includes(text)) throw Error(text)
  }
  q('.nt-sup-card [data-open-chat="6"]').click()
  if(openedChat!=='6') throw Error('abrir transferência')
  const release=q('[data-sup-release="6"]')
  release.click()
  await Promise.resolve()
  q('[data-sup-toggle="6"]').click()
  const row=release.closest('article')
  const sector=row.querySelector('select[data-sup-sector]')
  sector.value='escrituras'
  sector.dispatchEvent(new Event('change'))
  const owner=row.querySelector('select[data-sup-owner]')
  if(!owner.clientWidth||[...owner.options].map(o=>o.value).join()!==',u2,u1,u5') throw Error('destinatários')
  if(q('section').scrollWidth>q('section').clientWidth||row.scrollWidth>row.clientWidth) throw Error('supervisão overflow')
  if(main.clientWidth<=360&&[...row.querySelectorAll('button,select')].some(el=>el.offsetHeight<44)) throw Error('alvo móvel')
  owner.value='u2'
  row.querySelector('[data-sup-confirm]').click()
  await Promise.resolve()
  if(JSON.stringify(actions)!==JSON.stringify([
    {action:'reassign',chatId:'6',sector:'notas',ownerId:null},
    {action:'reassign',chatId:'6',sector:'escrituras',ownerId:'u2'}
  ])) throw Error('reassign')
  release.click()
  await Promise.resolve()
  if(release.disabled||row.querySelector('[role=status]').textContent!=='Conflito') throw Error('erro de transferência')
  render(main,{state:{...state,me:state.users[1]}})
  if(q('.nt-sup-card,[data-sup-release],[data-sup-toggle]')) throw Error('supervisão restrita')

  render(main,{state,view:'ranking',navigate:v=>{navTarget=v}})
  if(q('script')||q('section').scrollWidth>q('section').clientWidth) throw Error('ranking-overflow-or-xss')
  if(main.clientWidth>1000&&q('.nt-podium').getBoundingClientRect().bottom>660) throw Error('pódio')
  if(!q('.nt-rank-list').textContent.includes('Notas · Escrituras')) throw Error('multi-setor')
  let printed=false,download=null
  window.print=()=>printed=true
  URL.createObjectURL=blob=>{download=blob;return 'blob:mock'}
  HTMLAnchorElement.prototype.click=()=>{}
  q('[data-rank-export="csv"]').click()
  q('[data-rank-export="print"]').click()
  if(!printed||!download?.size) throw Error('ranking-export')
  q('[data-rank-sort="hours"]').click()
  if(!q('.nt-podium-slot.p1 .nt-podium-name').textContent.includes('=Ana')) throw Error('ranking-sort')
  document.title='OK'
}

for(const width of [360,1366]) test('Dashboard e Ranking no navegador '+width+'px '+(width===360?'escuro':'claro'),{skip:!browser},()=>{
  const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-tools-'))
  try{
    fs.copyFileSync(path.join(dir,'tools.css'),path.join(tmp,'tools.css'))
    const file=path.join(tmp,'test.html')
    const safeState=JSON.stringify(live).replaceAll('<','\\u003c')
    const legacy=JSON.stringify(state,(key,value)=>key==='avatarUrl'?null:value).replaceAll('<','\\u003c')
    fs.writeFileSync(file,`<!doctype html><html class="${width===360?'night':''}"><meta charset="utf-8"><main style="width:${width}px;height:660px"></main><script type="module">${source}
    const errors=[]
    console.error=(...args)=>errors.push(args.join(' '))
    window.addEventListener('error',e=>document.title=e.message)
    window.addEventListener('unhandledrejection',e=>document.title=String(e.reason))
    render(document.querySelector('main'),{state:${safeState},view:'dashboard'})
    document.querySelector('link').onload=async()=>{
      try { await (${exercise})(${safeState},${legacy}); if(errors.length) document.title=errors.join(' ') }
      catch(e){document.title=e.message}
    }
    </script></html>`)
    const result=spawnSync(browser,[...(process.env.CI?['--no-sandbox','--disable-dev-shm-usage']:[]),'--headless','--window-size='+width+',660','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+path.join(tmp,'profile'),'--dump-dom',require('node:url').pathToFileURL(file).href],{encoding:'utf8',timeout:25000,windowsHide:true})
    assert.equal(result.stdout?.match(/<title>(.*?)<\/title>/)?.[1],'OK',result.error?.message||result.stdout?.slice(0,350)||result.stderr)
  }finally{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5})}
})
