/* The device list shown by NOVA is never used as authority for a hardware write. */
const bxLink=(()=>{
 async function native(){
  const send=async body=>{
   let res
   try{
    res=await fetch('basilisk',{method:'POST',mode:'same-origin',credentials:'omit',cache:'no-store',
      headers:{'Content-Type':'text/plain','X-Nova-Device':'1532-0083'},body,signal:AbortSignal.timeout(6000)})
   }catch{throw Error('本机程序无响应，请重新打开新版 NOVA-设备联动.exe。')}
   const data=await res.json()
   if(data.error)throw Error(data.error)
   return data
  }
  const {lease}=await send('open')
  BX.check(/^[a-f0-9]{32}$/.test(lease),'无法取得设备连接')
  return {
   lease,
   async transfer(q){
    const r=await send(lease+'/'+btoa(String.fromCharCode(...q)))
    return Uint8Array.from(atob(r.report),v=>v.charCodeAt(0))
   },
   close:()=>send(lease+'/close').catch(()=>{})
  }
 }
 async function web(onDisconnect){
  BX.check(navigator.hid&&window.isSecureContext,'此浏览器没有 WebHID，请用 Windows 联动版。')
  let list
  try{list=await navigator.hid.requestDevice({filters:[{vendorId:BX.VID,productId:BX.PID}]})}
  catch{throw Error('浏览器未开放 HID 权限，请用 Windows 联动版。')}
  const usable=d=>d.vendorId===BX.VID&&d.productId===BX.PID&&!/bluetooth|\bBLE\b/i.test(d.productName||'')
  const capable=c=>c.featureReports?.some(r=>r.reportId===0&&r.items.reduce((n,v)=>n+v.reportCount*v.reportSize,0)===720)||c.children?.some(capable)
  const candidates=list.filter(usable).filter(d=>d.collections.some(capable))
  BX.check(candidates.length===1,list.length?'找不到唯一的配置接口，请使用 Windows 联动版。':'未选择设备。请接入原装 2.4G 接收器，或使用 Windows 联动版。')
  const dev=candidates[0]
  if(!dev.opened)try{await dev.open()}catch{throw Error('系统限制了浏览器访问，请使用 Windows 联动版。')}
  const lost=e=>{if(e.device===dev)onDisconnect()}
  navigator.hid.addEventListener('disconnect',lost)
  return {
   async transfer(q){
    BX.check(dev.opened&&usable(dev),'设备连接中断，请重新读取')
    await dev.sendFeatureReport(0,q)
    for(let i=0;i<(q[7]<128?24:12);i++){
     await BX.delay(i<2?10:15)
     const data=await dev.receiveFeatureReport(0)
     const a=new Uint8Array(data.buffer,data.byteOffset,data.byteLength)
     if(BX.matches(q,a)&&a[0]>=2)return a
    }
    throw Error('未收到有效回复，请检查雷云是否占用')
   },
   async close(){
    navigator.hid.removeEventListener('disconnect',lost)
    if(dev.opened)await dev.close().catch(()=>{})
   }
  }
 }
 return {open:(live,onDisconnect)=>live?native():web(onDisconnect)}
})()

