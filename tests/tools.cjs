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

function exercise(state){
  const main=document.querySelector('main')
  const q=s=>main.querySelector(s)
  let openedChat=null,openedDesk=null,navTarget=null
  render(main,{
    state,view:'dashboard',
    openChat:id=>{openedChat=id},
    openDesk:f=>{openedDesk=f},
    navigate:v=>{navTarget=v},
    openNew:()=>{},
    openArchive:()=>{}
  })
  if(q('script')||q('section').scrollWidth>q('section').clientWidth) throw Error('dashboard-overflow-or-xss')
  q('[data-open-chat="1"]').click()
  if(openedChat!=='1') throw Error('openChat')
  q('[data-dash-desk="waiting"]').click()
  if(openedDesk!=='waiting') throw Error('openDesk')

  render(main,{state,view:'ranking',navigate:v=>{navTarget=v}})
  if(q('script')||q('section').scrollWidth>q('section').clientWidth) throw Error('ranking-overflow-or-xss')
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

test('Dashboard e Ranking no navegador móvel em modo escuro',{skip:!browser},()=>{
  const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-tools-'))
  try{
    fs.copyFileSync(path.join(dir,'tools.css'),path.join(tmp,'tools.css'))
    const file=path.join(tmp,'test.html')
    const safeState=JSON.stringify(state).replaceAll('<','\\u003c')
    fs.writeFileSync(file,`<html class="night"><meta charset="utf-8"><main style="width:360px"></main><script type="module">${source}
    window.onerror=m=>document.title=m
    render(document.querySelector('main'),{state:${safeState},view:'dashboard'})
    document.querySelector('link').onload=()=>{(${exercise})(${safeState})}
    </script></html>`)
    const result=spawnSync(browser,['--headless','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+path.join(tmp,'profile'),'--dump-dom',require('node:url').pathToFileURL(file).href],{encoding:'utf8',timeout:25000,windowsHide:true})
    assert.equal(result.stdout?.match(/<title>(.*?)<\/title>/)?.[1],'OK',result.error?.message||result.stdout?.slice(0,350)||result.stderr)
  }finally{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5})}
})
