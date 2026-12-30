'use strict'
const {createServer}=require('./server.cjs')
const {createInterface}=require('node:readline/promises')
const {Writable}=require('node:stream')

async function start(){
  const pilot=process.argv.includes('--piloto')
  const team=process.argv.includes('--equipe')?require('../deploy/windows.cjs').configuration():null
  const options=team?.options||{}
  let lan,stopLan
  if(pilot&&process.argv.includes('--rede-local')){
    try{
      lan=require('../deploy/windows.cjs').configuration()
      options.pilotOrigin='https://'+lan.ip+':8789'
    }catch{console.error('Rede local indisponível. Confira rede.json e o certificado da equipe.')}
  }
  const port=team?.port||(pilot?8788:8787)
  if(pilot){
    process.env.NOTARE_HOME=require('node:path').join(process.env.LOCALAPPDATA||require('node:os').homedir(),'Notare','piloto-multi')
    delete process.env.NOTARE_ORIGIN
    delete process.env.NOTARE_ADMIN_PASSWORD
    console.log('PILOTO - use apenas numeros de teste. Login: admin')
  }
  let server
  try {server=createServer(options)} catch(error){
    if(!process.stdin.isTTY || !error.message.includes('Defina NOTARE_ADMIN_PASSWORD')) throw error
    const output=new Writable({write(chunk,encoding,done){done()}})
    const input=createInterface({input:process.stdin,output,terminal:true,historySize:0})
    input.on('SIGINT',()=>process.exit(1))
    try {
      process.stdout.write('Primeiro acesso admin. Crie uma senha de 12 a 256 caracteres (oculta): ')
      const adminPassword=await input.question('')
      process.stdout.write('\nConfirme a senha: ')
      if(await input.question('')!==adminPassword || adminPassword.length<12 || adminPassword.length>256)
        throw Error('Verifique o tamanho e a confirmação da senha.')
      server=createServer({...options,adminPassword})
    } finally {
      input.close()
      process.stdin.setRawMode(false)
      process.stdin.pause()
      console.log()
    }
  }
  delete process.env.NOTARE_ADMIN_PASSWORD
  let timer
  if(team)server.prependListener('connection',socket=>{
    if(!socket.remoteAddress||!team.allowed.check(socket.remoteAddress))socket.destroy()
  })
  server.listen(port,team?.ip||'127.0.0.1',()=>{
    console.log('Notare · '+(options.origin||process.env.NOTARE_ORIGIN||'http://127.0.0.1:'+port))
    if(team) timer=team.schedule()
    if(lan)stopLan=require('../deploy/pilot-lan.cjs').startLan(server,lan)
    const pair=process.argv.includes('--parear')
    if(pilot&&(pair||process.argv.includes('--retomar'))){
      server.resumePilot({pair}).catch(()=>console.error('Não foi possível retomar o vínculo. Confira Configurações.'))
      let attempts=0
      const monitor=setInterval(()=>{
        const status=server.pairingReady()?'QR disponível em Configurações':server.channelStatus()
        if(server.pairingReady()||status==='online'||++attempts>=20){
          console.log('WhatsApp:',status)
          clearInterval(monitor)
        }
      },1500)
      monitor.unref()
    }
  })
  let closing=false
  function stop(){
    if(closing)return
    closing=true
    clearInterval(timer)
    stopLan?.()
    if(process.stdin.isTTY){
      process.stdin.setRawMode(false)
      process.stdin.pause()
    }
    server.shutdown().then(()=>console.log('Servidor encerrado.'))
  }
  if(process.stdin.isTTY){
    console.log('Pressione Q ou Ctrl+C para encerrar.')
    process.stdin.setRawMode(true)
    process.stdin.on('data',key=>{
      if(['q','Q','\x03'].includes(key.toString()))stop()
    })
    process.stdin.resume()
  }
  process.on('SIGINT',stop)
  process.on('SIGTERM',stop)
}
start().catch(error=>{console.error(error.message);process.exitCode=1})
