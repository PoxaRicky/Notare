'use strict'

function requireValue(ok,codeHTTP=400,message='Parâmetros do histórico inválidos'){
  if(!ok)throw Object.assign(new Error(message),{codeHTTP})
}
function createArchiveApi({db,archive,channel,requireOnline,visible,requireChat,isSyncing=()=>false,userSectors=u=>u.role,audit,broadcast}){
  const lookup=db.prepare('SELECT * FROM chats WHERE phone=?')
  const survey=db.prepare('SELECT 1 FROM survey_inputs WHERE external=?')
  // A sincronização pode ter chegado antes da classificação da avaliação.
  // A busca retorna apenas o ID interno, sem o identificador do transporte.
  const ratingById=requireOnline&&db.prepare(`SELECT 1 FROM wa_history h
    JOIN survey_inputs s ON s.external=h.external
    WHERE h.account=active_account() AND h.id=? AND h.direction='in'`)
  const ratingPreview=requireOnline&&db.prepare(`SELECT 1 FROM wa_latest l
    JOIN wa_history h ON h.account=l.account AND h.id=l.id
    JOIN survey_inputs s ON s.external=h.external
    WHERE l.account=active_account() AND l.phone=? AND h.direction='in'`)
  const publicMessage=m=>m.direction!=='note'&&
    !(m.direction==='in'&&(m.external?survey.get(m.external):m.id&&ratingById?.get(m.id)))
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
      const search=params.get('search')==='1'
      const sector=u.role==='admin'?null:userSectors(u)
      const viewer=u.role==='admin'?null:u.id
      const result=search?archive.search(q,offset,50,sector,viewer):archive.list(q,offset,50,sector,viewer)
      const peers=new Map()
      function peer(phone){
        if(!peers.has(phone)){
          const chat=access(u,phone)
          peers.set(phone,{phone,chatId:chat?.id||null,...archive.identity?.(phone)})
        }
        return peers.get(phone)
      }
      // Só campos públicos. Nunca serialize referências ou IDs externos do transporte.
      const contacts=result.contacts.map(({phone,name,lastAt,preview})=>({
        ...peer(phone),name,lastAt,preview:preview&&ratingPreview?.get(phone)?'':preview
      }))
      const response={contacts,more:!!result.more,syncing:!!isSyncing()}
      if(search)response.messages=result.messages.filter(publicMessage).map(({id,phone,name,at,text,direction})=>({
        ...peer(phone),id,name,at,text,direction
      }))
      return json(200,response)
    }
    if(p==='/api/history'){
      const phone=params.get('phone')
      access(u,phone)
      let page
      const around=params.get('around')
      if(around!==null)requireValue(/^[\w-]{1,128}$/.test(around))
      try{page=around===null?archive.page(phone,params.get('before'),100,q):archive.around(phone,around)}
      catch(e){if(e instanceof RangeError)requireValue(false);throw e}
      page.messages=page.messages.filter(publicMessage)
      const pendingIds=page.messages.filter(m=>!m.media&&m.recoverable&&m.id).map(m=>m.id)
      if(pendingIds.length)archive.prefetch?.(phone,pendingIds,channel)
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
