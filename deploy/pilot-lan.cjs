'use strict'
const https=require('node:https')
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const run=promisify(execFile)

// Use the same authenticated request handler and WhatsApp socket as localhost.
// The IP has already passed net.isIPv4 in windows.cjs.
async function privateNetwork(ip){
  const script=`$a=Get-NetIPAddress -IPAddress '${ip}' -ErrorAction Stop; if((Get-NetConnectionProfile -InterfaceIndex $a.InterfaceIndex -ErrorAction Stop).NetworkCategory -ne 'Private'){exit 1}`
  await run('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:20000})
}
function startLan(server,{ip,options,allowed}){
  let listener,closed=false,busy=false
  const sockets=new Set()
  function detach(){
    listener?.close()
    listener=null
    for(const socket of sockets)socket.destroy()
  }
  async function refresh(){
    if(busy||closed)return
    busy=true
    try{
      await privateNetwork(ip)
      if(closed||listener)return
      const lan=https.createServer(options.tls,(req,res)=>server.emit('request',req,res))
      listener=lan
      lan.prependListener('connection',socket=>{
        if(!socket.remoteAddress||!allowed.check(socket.remoteAddress))return socket.destroy()
        sockets.add(socket)
        socket.once('close',()=>sockets.delete(socket))
      })
      lan.on('error',err=>{
        console.error('HTTPS piloto:',err.code)
        if(listener===lan)detach()
      })
      lan.listen(8789,ip,()=>console.log('Piloto na rede privada https://'+ip+':8789'))
    }catch{
      if(listener)detach()
    }finally{busy=false}
  }
  void refresh()
  const timer=setInterval(refresh,60000)
  return ()=>{closed=true;clearInterval(timer);detach()}
}
module.exports={startLan}
