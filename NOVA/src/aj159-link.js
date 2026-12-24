// Windows uses typed, leased transactions. WebHID is requested only on click.
const ajLink=(()=>{
 const {check,delay}=BX
 const P=AJ159
 const decode=s=>Array.from(atob(s),ch=>ch.charCodeAt(0))
 const encode=a=>btoa(String.fromCharCode(...a))
 const packet=bytes=>Uint8Array.from(bytes)
 async function native(){
   async function post(body){
     let data
     try{
       const r=await fetch('./aj159',{method:'POST',cache:'no-store',mode:'same-origin',credentials:'omit',
         headers:{'X-Nova-Device':'3151-AJ159','Content-Type':'text/plain'},body,signal:AbortSignal.timeout(25000)})
       data=await r.json()
     }catch{throw Error('未收到联动程序回复。请重新打开新版 NOVA-设备联动.exe 并重读。')}
     if(data.error)throw Error(data.error)
     return data
   }
   const unpack=({image:r})=>({...r,opt:decode(r.opt),dpi:decode(r.dpi),keys:decode(r.keys)})
   const reply=await post('read'),token=reply.lease
   check(/^[0-9a-f]{32}$/.test(token),'黑爵连接已过期')
   return {image:unpack(reply),token,unpack,readOnly:reply.readOnly||!reply.ready,close:()=>post(token+'/close').catch(()=>{}),
     apply:async op=>unpack(await post(token+'/'+encode(op.frame)))}
 }
 async function web(lost){
   check(window.isSecureContext&&navigator.hid,'需要 Windows 联动版或支持 WebHID 的 Edge / Chrome。')
   const vendorId=0x3151,pids=[0x5007,0x4026]
   const filters=pids.map(productId=>({vendorId,productId,usagePage:65535,usage:2}))
   const matches=d=>d.vendorId===vendorId&&pids.includes(d.productId)&&
     d.collections.some(c=>c.usagePage===65535&&c.usage===2&&
       c.featureReports.some(f=>f.reportId===0&&f.items.reduce((n,it)=>n+it.reportCount*it.reportSize,0)===512))
   const choices=(await navigator.hid.requestDevice({filters})).filter(matches)
   check(choices.length===1,'请只选择一个 8K 接收器或有线配置接口。')
   const dev=choices[0],pid=dev.productId,radio=pid===0x5007
   let level=-1,closed=false
   const unplug=e=>{if(e.device===dev){closed=true;lost()}}
   const close=async()=>{
     closed=true
     navigator.hid.removeEventListener('disconnect',unplug)
     if(dev.opened)await dev.close().catch(()=>{})
   }
   const send=async bytes=>{
     check(!closed&&dev.opened&&matches(dev),'黑爵连接已断开。')
     const a=new Uint8Array(64);a.set(bytes)
     await dev.sendFeatureReport(0,a)
   }
   async function receive(){
     await delay(15)
     const r=await dev.receiveFeatureReport(0)
     check(r.byteLength===64,'HID 回复长度不匹配')
     return Array.from(new Uint8Array(r.buffer,r.byteOffset,r.byteLength))
   }
   async function ready(n){
     if(!radio)return
     for(let i=0;i<12;i++){
       await delay(i?70:25)
       await send([0xf7])
       const r=await receive()
       check([0,3,4,5].every(j=>r[j]<2),'接收器状态异常')
       if(r[4]===1)continue
       level=r[2]<=100?r[2]:-1
       if(r[n]===1)return
     }
     throw Error('鼠标未响应。请切至 2.4G，移动唤醒后重读。')
   }
   async function query(cmd,profile=0){
     await ready(5)
     const q=P.frame(cmd,profile)
     await send(q)
     if(radio){await ready(0);await send([0xfc])}
     const r=await receive()
     check(cmd===0xd0||r[0]===cmd&&r[7]===q[7],'设备回复不符，请重读。')
     return r
   }
   async function read(){
     if(radio){await send([0xf6,5]);await delay(50)}
     const who=await query(0x8f),id=new DataView(packet(who).buffer).getUint32(1,true)
     check(id===1755||id===2349,'设备 ID 不属于 AJ159 APEX，已停止。')
     const rev=await query(0x80),fw=rev[2]+'.'+String(rev[1]).padStart(2,'0'),opt=await query(0xd3)
     check(opt[8]<8,'板载方案编号异常')
     const dpi=await query(0xd4,opt[8]),keys=await query(0xd0,opt[8])
     const r={id,fw,pid,level,opt,dpi,keys}
     P.config(r)
     return r
   }
   try{
     if(!dev.opened)await dev.open()
     navigator.hid.addEventListener('disconnect',unplug)
     const image=await read()
     return {image,close,async apply(op){
       check((await navigator.hid.getDevices()).filter(matches).length===1,'检测到多个已授权接口，请仅保留一条线路。')
       const actual=await read()
       check(P.equal(op.before,actual),'板载设置已变化，停止写入，请重读。')
       const expected=P.plan(actual,P.config(op.after))
       check(expected.length===1&&BX.same(expected[0].frame,op.frame),'黑爵写入参数无效')
       await ready(5)
       await send(op.frame)
       await delay(radio?260:140)
       return read()
     }}
   }catch(e){await close();throw e}
 }
 async function apply(io,base,cfg,before,progress){
    const list=P.plan(base,cfg)
    check(list.length,'没有需要写入的设置')
    before()
    let r=base
    for(let i=0;i<list.length;i++){
      progress(i+1,list.length)
      r=await io.apply(list[i])
      check(P.equal(list[i].after,r),'读回与预期不符，已停止。请重读并检查备份。')
    }
    return r
 }
 return {open:(live,lost)=>live?native():web(lost),apply}
})()
