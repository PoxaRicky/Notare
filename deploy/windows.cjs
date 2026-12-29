'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {BlockList,isIPv4}=require('node:net')
const {createBackup,listBackups}=require('./backup.cjs')
async function daily(home){
  const backupDir=path.join(home,'backups')
  const newest=listBackups(backupDir)[0]
  if(newest && new Date(newest.mtimeMs).toDateString()===new Date().toDateString())return false
  await createBackup({home,backupDir,keep:14})
  return true
}
function configuration(){
  const home=path.join(process.env.LOCALAPPDATA,'Notare','equipe')
  const read=name=>fs.readFileSync(path.join(home,name))
  const {ip,network,prefix}=JSON.parse(read('rede.json'))
  const port=8443
  if(!isIPv4(ip)||!isIPv4(network)||prefix<16||prefix>30)throw Error('Verifique rede.json')
  const allowed=new BlockList()
  allowed.addSubnet(network,prefix)
  if(!allowed.check(ip))throw Error('IP fora da rede configurada')
  const options={home,origin:'https://'+ip+':'+port,adminPassword:null,
    tls:{pfx:read('servidor.pfx'),passphrase:read('chave.txt').toString().trim(),minVersion:'TLSv1.2'}}
  function schedule(){
    let busy=false
    async function tick(){
      if(busy)return
      busy=true
      try{
        if(await daily(home))console.log('Backup diário verificado.')
      }catch{console.error('Falha no backup. Confira o espaço livre e as permissões.')}
      finally{busy=false}
    }
    tick()
    return setInterval(tick,15*60*1000)
  }
  return {options,ip,port,schedule,allowed}
}
module.exports={configuration,daily}
