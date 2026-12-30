'use strict'
const {randomUUID}=require('node:crypto')

function session(){
  return {accountPhone:'5511888800011',sessionId:randomUUID()}
}

function simulatedChannel(api){
  const ctx=session()
  return {
    online:(fields={})=>api.onStatus({...fields,status:'online',...ctx}),
    onStatus:state=>api.onStatus(state),
    onHistory:batch=>api.onHistory(batch,ctx),
    onMessage:message=>api.onMessage(message,ctx),
    onReceipt:receipt=>api.onReceipt(receipt,ctx)
  }
}

module.exports={session,simulatedChannel}
