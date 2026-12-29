// A driver can exchange data with an independently running adapter. Paths and
// commands never come from the manifest. Handles are limited to one lab visit.
async function adapterLink(r,folder){
  const {check,limits,parseFile,profile}=DevicePacks
  async function read(name){
    const f=await folder.getFileHandle(name)
    return parseFile(await f.getFile(),limits.driver)
  }
  const d=r.driver
  async function verifyAdapter(){
    check(d.bridge==='folder-v1','驱动未声明本地接口')
    const desc=await read('nova-adapter.json')
    check(desc?.schemaVersion===1&&desc.deviceId===r.deviceId&&desc.version===d.version&&desc.driver===d.name&&
      Array.isArray(desc.capabilities)&&d.capabilities.every(k=>desc.capabilities.includes(k)),'设备 ID、驱动版本或能力与适配器不符')
  }
  await verifyAdapter()
  let locked=false
  return async values=>{
    check(!locked,'正在等待驱动回执')
    locked=true
    try{
      await verifyAdapter()
      const requestId=crypto.randomUUID(),deviceId=r.deviceId
      const payload={schemaVersion:1,deviceId,requestId,driver:d.name,version:d.version,values:profile(d,values)}
      const h=await folder.getFileHandle('nova-request-'+requestId+'.json',{create:true})
      const file=await h.createWritable()
      try{await file.write(JSON.stringify(payload));await file.close()}
      catch(e){await file.abort().catch(()=>{});throw e}
      for(let n=0;n<20;n++){
        await new Promise(ok=>setTimeout(ok,400))
        let reply
        try{reply=await read('nova-reply-'+requestId+'.json')}
        catch(e){if(e.name==='NotFoundError')continue;throw e}
        check(reply?.schemaVersion===1&&reply.requestId===requestId&&reply.deviceId===deviceId&&typeof reply.ok==='boolean','驱动回执与请求不匹配，结果未知')
        check(reply.ok,'适配器拒绝此次配置')
        return '适配器已回执。硬件效果请在对应驱动中核对。'
      }
      throw Error('已发送，8 秒内未收到回执。结果未知，请先核查驱动，不会自动重试。')
    }finally{locked=false}
  }
}
