'use strict'

function requireValue(ok,codeHTTP=400,message='Parâmetros do histórico inválidos'){
  if(!ok)throw Object.assign(new Error(message),{codeHTTP})
}
function createArchiveApi({db,archive,channel,requireOnline,visible,requireChat,isSyncing=()=>false,userSectors=u=>u.role,audit,broadcast}){
  const lookup=db.prepare('SELECT * FROM chats WHERE phone=?')
  const survey=db.prepare('SELECT 1 FROM survey_inputs WHERE external=?')
  function access(u,phone){
    requireValue(typeof phone==='string' && /^[1-9]\d{6,14}$/.test(phone))
    const chat=lookup.get(phone)
    if(u?.role!=='admin'){
      requireValue(chat,403,'Sem permissão')
      if(requireChat)requireChat(u,chat)
      else requireValue(visible(u,chat),403,'Sem permissão')
    }
    return chat
  }
  async function get(u,p,params,res,json){
    requireOnline?.()
    const q=(params.get('q')||'').trim()
    requireValue(q.length<=256)
    if(p==='/api/whatsapp'){
      const offset=Number(params.get('offset')||0)
      requireValue(Number.isSafeInteger(offset)&&offset>=0)
      const {contacts,more}=archive.list(q,offset,50,u.role==='admin'?null:userSectors(u),u.role==='admin'?null:u.id)
      // Não envie campos extras do arquivo nem referências privadas do transporte.
      return json(200,{contacts:contacts.map(({phone,name,lastAt,preview})=>{
        const chat=access(u,phone)
        return {phone,name,chatId:chat?.id||null,lastAt,preview}
      }),more:!!more,syncing:!!isSyncing()})
    }
    if(p==='/api/history'){
      const phone=params.get('phone')
      access(u,phone)
      let page
      try{page=archive.page(phone,params.get('before'),100,q)}
      catch(e){if(e instanceof RangeError)requireValue(false);throw e}
      page.messages=page.messages.filter(m=>m.direction!=='note'&&
        !(m.direction==='in'&&m.external&&survey.get(m.external)))
      return json(200,page)
    }
    const match=p.match(/^\/api\/archive-media\/([\w-]{1,128})$/)
    requireValue(match,404,'Arquivo não encontrado')
    const item=archive.media(match[1])
    requireValue(item?.data,404,'Arquivo não encontrado')
    const chat=access(u,item.phone)
    const mime=String(item.mime||'').split(';')[0].trim().toLowerCase()
    const inline=/^(image\/(png|jpeg|gif|webp)|application\/pdf|audio\/(mpeg|ogg|mp4|wav|webm)|video\/(mp4|webm))$/.test(mime)
    const name=String(item.name||'anexo').toWellFormed().replace(/[\\/\x00-\x1f\x7f]/g,'_')
    audit(u.id,'archiveMedia',chat?.id||null)
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('Content-Type',inline?mime:'application/octet-stream')
    res.setHeader('Content-Disposition',(inline?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(name).replaceAll("'","%27"))
    return res.end(item.data)
  }
  async function action(u,b){
    const ctx=requireOnline?.()
    const chat=access(u,b.phone)
    if(b.action==='history'){
      try{await channel.requestHistory(b.phone,archive.oldest(b.phone))}
      catch{requireOnline?.(ctx);requireValue(false,502,'Não foi possível solicitar o histórico. Verifique o vínculo e tente novamente em um minuto.')}
      requireOnline?.(ctx)
      audit(u.id,'history',chat?.id||null)
      return
    }
    requireValue(b.action==='recoverMedia'&&typeof b.messageId==='string'&&b.messageId.length>0&&b.messageId.length<=128)
    let saved=false
    try{saved=await archive.recover(b.phone,b.messageId,{async downloadArchive(...args){
      requireOnline?.(ctx)
      const result=await channel.downloadArchive(...args)
      requireOnline?.(ctx)
      return result
    }})}catch{}
    requireOnline?.(ctx)
    requireValue(saved,409,'Não foi possível recuperar este arquivo. Solicite o reenvio ao contato.')
    audit(u.id,'recoverMedia',chat?.id||null)
    broadcast()
  }
  function photoPhone(u,phone){
    access(u,phone)
    requireValue(archive.hasContact(phone),404,'Contato não encontrado')
    return phone
  }
  return {get,action,photoPhone}
}
module.exports={createArchiveApi}
