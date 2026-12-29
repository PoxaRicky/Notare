// node tests/painel.cjs — Chrome/Edge local, SQLite temporário e WhatsApp simulado.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {setTimeout:delay}=require('node:timers/promises')
const {createServer}=require('../live/server.cjs')
const {connect,browser}=require('./fluxos.cjs')

for(const mobile of [false,true])test('Painel '+(mobile?'móvel':'desktop'),{timeout:60000},async t=>{
  assert.ok(browser,'Defina CHROME_PATH')
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'notare-painel-'))
  const profile=path.join(tmp,'browser')
  let channel,cdp,child,exited
  const sent=[]
  const server=createServer({home:path.join(tmp,'db'),origin:'',adminPassword:'mock-12345',createChannel(options){
    channel=options
    return {
      async connect(){channel.onStatus({status:'connecting',qr:await require('qrcode').toDataURL('mock')})},
      async disconnect(){channel.onStatus({status:'offline'})},
      async send(phone,text){sent.push({phone,text});return 'out-'+sent.length},
      async close(){}
    }
  }})
  t.after(async()=>{
    await cdp?.close().catch(()=>{})
    if(child?.exitCode===null)child.kill()
    await exited
    await server.shutdown()
    fs.rmSync(tmp,{recursive:true,force:true,maxRetries:6,retryDelay:200})
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port
  child=spawn(browser,['--headless=new','--user-data-dir='+profile,'--remote-debugging-port=0',
    '--no-first-run','--disable-extensions','--disable-background-networking','--disable-sync',
    '--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--proxy-bypass-list=127.0.0.1','--proxy-server=http://127.0.0.1:1','about:blank'],
    {windowsHide:true,stdio:'ignore'})
  exited=once(child,'exit')
  cdp=await connect(profile,base)
  const {run}=await cdp.tab(mobile?{width:390,height:800,deviceScaleFactor:1,mobile:true}:undefined)
  if(mobile)assert.equal(await run('window.innerWidth'),390)
  await run(`window.panel=window
    window.el=q=>panel.document.querySelector(q)
    window.visible=q=>!!el(q)?.getClientRects().length
    window.click=q=>{if(!visible(q))throw Error('Controle ausente '+q);el(q).click()}
    window.fill=(q,v)=>{el(q).value=v;el(q).dispatchEvent(new Event('input',{bubbles:true}))}
    window.accept=()=>panel.confirm=()=>true
`)
  async function wait(expr){
    for(let i=0;i<100;i++){
      if(await run(expr))return
      await delay(50)
    }
    assert.fail(expr+' '+await run("el('#notice').textContent")+' '+cdp.errors.join(','))
  }
  async function press(cmd,id){
    const q='[data-do="'+cmd+'"]'+(id?'[data-id="'+id+'"]':'')
    await wait('visible('+JSON.stringify(q)+')')
    await run('click('+JSON.stringify(q)+')')
  }
  async function menu(view){
    if(mobile)await press('menu')
    await press('view',view)
  }
  await wait("visible('#credentials')")
  await run('accept();true')
  if(mobile)await wait('panel.innerWidth===390')
  await run(`fill('[name=login]','admin');fill('[name=password]','mock-12345');click('#credentials button')`)
  await wait("visible('#queue')")
  await menu('config')
  await press('connect')
  await wait("visible('#qr') && el('#qr').naturalWidth>0")
  channel.onStatus({status:'online'})
  await wait("el('#connection').className==='online'")
  await run(`fill('[name=awayText]','Ausente');click('#settings button')`)
  await wait("el('#notice').textContent==='Alterações salvas'")
  await menu('desk')
  const phone='5511000000000'
  await channel.onMessage({phone,id:'in-1',name:'Teste <img>',text:'Olá <script>',media:{data:Buffer.from('mock'),name:'mock.txt',mime:'text/plain'}})
  await press('chat')
  await press('claim')
  await wait("visible('#compose')")
  assert.equal(await run("el('#history a').download"),'mock.txt')
  assert.equal(await run("el('#history script')===null"),true)
  await run("fill('#compose textarea','Olá')")
  channel.onStatus({typing:[phone]})
  await wait("visible('header .typing')")
  assert.equal(await run("el('#compose textarea').value"),'Olá')
  await run("click('#compose .primary')")
  await wait("visible('.bubble.out')")
  await press('mode')
  await run("fill('#compose textarea','Interna');click('#compose .primary')")
  await wait("visible('.bubble.note')")
  assert.deepEqual(sent,[{phone,text:'*Atendimento automático:*\nOlá! Sou Administrador e vou dar continuidade ao seu atendimento.'},
    {phone,text:'*Administrador:*\nOlá'}])
  await press('edit')
  await run("fill('[name=tags]','Teste, Azul');click('dialog .primary')")
  await wait("el('header').textContent.includes('#Azul')")
  await press('edit')
  await run("click('dialog [data-id=pedidos]')")
  await wait("visible('.nt-tools select') && el('.nt-tools select').value!==''")
  await menu('desk')
  assert.ok(await run('panel.document.body.scrollWidth<=panel.innerWidth'))
  await press('transfer')
  await run("click('dialog .primary')")
  await wait("visible('[data-do=claim]')")
  await press('claim')
  await press('close')
  await press('reopen')
  await press('claim')
  await wait("visible('#compose')")
  if(mobile)await press('back')
  await run("fill('#query','inexistente')")
  await wait("!!el('#list .empty')")
  await press('start')
  await run("fill('[name=phone]','5511000000001');click('dialog .primary')")
  await wait("el('header').textContent.includes('5511000000001')")
  await menu('team')
  await press('user')
  await run("fill('dialog [name=name]','Equipe');fill('dialog [name=login]','equipe');fill('dialog [name=password]','mock-12345');click('dialog .primary')")
  await wait("el('#page').textContent.includes('equipe')")
  await menu('shortcuts')
  await press('shortcut')
  await run("fill('[name=key]','ola');fill('dialog textarea','Bom dia');click('dialog .primary')")
  await wait("el('#page').textContent.includes('Bom dia')")
  await menu('desk')
  await press('quick')
  await press('insert')
  assert.equal(await run("el('#compose textarea').value"),'Bom dia')
  await menu('shortcuts')
  await press('deleteShortcut')
  await wait("!el('[data-do=deleteShortcut]')")
  await menu('config')
  await wait("visible('#flow-settings')")
  await run("click('#flow-settings [name=flowEnabled]');click('#flow-settings button.primary')")
  await wait("el('#flow-status-pill')?.classList.contains('on')")
  const other='5511000000099'
  await channel.onMessage({phone:other,id:'test-menu',name:'Teste menu',text:'Oi'})
  await wait("el('#connection').className==='online'")
  assert.match(sent.at(-1).text,/Protocolo de atendimento NT-\d+/)
  assert.equal(sent.at(-1).phone,other)
  await press('disconnect')
  await wait("el('#connection').className==='offline'")
  await menu('audit')
  await wait("el('#page').textContent.includes('Assumiu')")
  if(mobile)await press('menu')
  await press('logout')
  await wait("visible('#credentials')")
  assert.equal(await run("panel.document.body.textContent.includes('5511000000001')"),false)
  await run("fill('[name=login]','equipe');fill('[name=password]','mock-12345');click('#credentials button')")
  await wait("visible('#queue')")
  assert.equal(await run("!el('[data-id=config],[data-id=audit],#qr')"),true)
  await menu('team')
  assert.equal(await run("!el('[data-do=user]')"),true)
  assert.deepEqual(cdp.errors,[])
})
