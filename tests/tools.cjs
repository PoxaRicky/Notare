const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const browser=[process.env.CHROME_PATH,process.env.ProgramFiles+'/Google/Chrome/Application/chrome.exe',process.env['ProgramFiles(x86)']+'/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium'].find(p=>p&&fs.existsSync(p))
const dir=path.resolve(__dirname,'../live/public/tools')
const source=fs.readFileSync(path.join(dir,'index.js'),'utf8')
const state={users:[{id:'u',name:'=Teste'}],chats:[
  {id:'1',name:'<img>',sector:'notas',ownerId:'u',status:'closed',closedAt:360000,messages:[
    {direction:'in',at:0},{direction:'note',at:50,userId:'u'},{direction:'out',at:60000,userId:'u'},{direction:'out',at:180000,userId:'u'}
  ],records:[{id:'a',type:'pedido',status:'Recebido',title:'Teste'}]},
  {id:'2',name:'Contato',sector:'notas',messages:[{direction:'in',at:10},{direction:'out',at:20,userId:'u',status:'failed'}],records:[]}
]}
test('Indicadores e CSV',async()=>{
  const {csv,indicators}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {csv,indicators}').toString('base64'))
  const {tables,pending}=indicators(state)
  assert.deepEqual(pending,[state.chats[1]])
  assert.deepEqual(tables[0][2].map(r=>r[1]),[2,1,'1,00','5,00',1,15,'1 de 1','100,0%'])
  const metrics=(chats,target)=>indicators({chats,users:[]},target).tables[0][2].map(r=>r[1])
  const first=state.chats[0]
  const late={...first,closedAt:null,messages:[first.messages[0],{...first.messages[2],status:'pending'},first.messages[3]]}
  assert.deepEqual(metrics([first,late],1).slice(2),['2,00','5,00',1,1,'1 de 2','50,0%'])
  assert.deepEqual(metrics([late,{...first,closedAt:100},{...first,status:'open'}],3).slice(3),['—',0,3,'3 de 3','100,0%'])
  assert.deepEqual(metrics([state.chats[1]],1).slice(2),['—','—',0,1,'0 de 0','—'])
  assert.deepEqual(tables[1][2],[['notas',2]])
  assert.deepEqual(tables[2][2],[['=Teste',1,2,1]])
  assert.equal(csv([['=Teste','a";b']]),'\uFEFF"\'=Teste";"a"";b"')
})
function exercise(state){
  const main=document.querySelector('main')
  const q=s=>main.querySelector(s)
  let sent,opened
  for(const view of ['pedidos','agenda','daje','protesto','relatorios']){
    render(main,{state,view,chatId:'1',act:async b=>{sent=b},openChat:id=>opened=id})
    if(q('img')||q('section').scrollWidth>q('section').clientWidth) throw Error(view)
    if(view==='relatorios'){
      q('input').value='2'
      q('form').requestSubmit()
      if(q('tbody tr:nth-child(6) td:last-child').textContent!=='2') throw Error('meta')
      let printed=false,download
      window.print=()=>printed=true
      URL.createObjectURL=blob=>{download=blob;return 'blob:mock'}
      HTMLAnchorElement.prototype.click=()=>{}
      q('header button').click()
      q('header button:last-child').click()
      if(!printed||!download?.size) throw Error('exportação')
      q('[data-chat]').click()
      if(opened!=='2') throw Error(view)
      continue
    }
    if(view==='pedidos'){
      q('.nt-link').click()
      const select=q('footer select')
      select.selectedIndex=1
      select.onchange()
      if(opened!=='1'||sent.record.status!=='Em andamento'||sent.record.id!=='a') throw Error(view)
      q('footer button').click()
      if(q('input').value!=='Teste') throw Error('edição')
    }
    q('header button').click()
    q('input').value='Novo'
    q('[name=due]').value='2026-01-01T09:00'
    q('form').requestSubmit()
    if(sent.action!=='record'||sent.chatId!=='1'||sent.record.id||sent.record.type!==(view==='pedidos'?'pedido':view)||sent.record.dueAt!==Date.UTC(2026,0,1,12)) throw Error(view)
  }
  document.title='OK'
}
test('Painel com ações simuladas',{skip:!browser},()=>{
  const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'notare-tools-'))
  try{
    fs.copyFileSync(path.join(dir,'tools.css'),path.join(tmp,'tools.css'))
    const file=path.join(tmp,'test.html')
    fs.writeFileSync(file,`<html class="night"><meta charset="utf-8"><main style="width:360px"></main><script type="module">${source}
    window.onerror=m=>document.title=m
    render(document.querySelector('main'),{state:${JSON.stringify(state)},view:'pedidos'})
    document.querySelector('link').onload=()=>{(${exercise})(${JSON.stringify(state)})}
    </script></html>`)
    const result=spawnSync(browser,['--headless','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+path.join(tmp,'profile'),'--dump-dom',require('node:url').pathToFileURL(file).href],{encoding:'utf8',timeout:25000,windowsHide:true})
    assert.equal(result.stdout?.match(/<title>(.*?)<\/title>/)?.[1],'OK',result.error?.message||result.stdout?.slice(0,350)||result.stderr)
  }finally{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5})}
})
