'use strict'
// Remote drivers get a dedicated top-level view with no preload, Node, IPC or shared cookies.
const resources = {
  a7: new Set(['control.openmouse.app','img.openmouse.app','fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net']),
  k99: new Set(['letmedrive.cn','www.letmedrive.cn','static.letmedrive.cn'])
}
function originOf(value) {
  try { return new URL(value).origin } catch { return '' }
}
function permittedResource(key, spec, details) {
  const { url,resourceType }=details
  if (resourceType==='mainFrame') return originOf(url)===originOf(spec.url) && url.startsWith('https://')
  if (resourceType==='subFrame') return false
  if (url.startsWith('data:')||url.startsWith('blob:'+originOf(spec.url)+'/')) return true
  let u
  try {u=new URL(url)}catch{return false}
  return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&resources[key]?.has(u.hostname)===true
}
const hex = n=>Number(n).toString(16).padStart(4,'0')
const usbID = d=>hex(d.vendorId)+':'+hex(d.productId)
function eligible(spec,devices) {
  return devices.filter(d=>spec.usb.includes(usbID(d))&&typeof d.deviceId==='string'&&d.deviceId.length)
}
function secureDriver({key,spec,contents,canPrompt,ask,onGrant}) {
  const s=contents.session, origin=originOf(spec.url)
  s.webRequest.onBeforeRequest((details,next)=>next({cancel:!permittedResource(key,spec,details)}))
  s.setPermissionRequestHandler((_w,_name,cb)=>cb(false))
  // HID uses the chooser below. Do not replace it with a blanket device grant.
  s.setPermissionCheckHandler((wc,permission,requestingOrigin)=>
    permission==='hid' && wc===contents && originOf(requestingOrigin)===origin && originOf(wc.getURL())===origin)
  s.on('will-download',e=>e.preventDefault())
  contents.setWindowOpenHandler(()=>({action:'deny'}))
  contents.on('will-navigate',(e,url)=>{if(originOf(url)!==origin)e.preventDefault()})
  contents.on('will-attach-webview',e=>e.preventDefault())
  let busy=false
  s.on('select-hid-device',async (event,details,choose)=>{
    event.preventDefault()
    const safe=()=>!contents.isDestroyed()&&canPrompt()&&details.frame===contents.mainFrame&&originOf(contents.getURL())===origin
    if (busy||!safe()) {choose();return}
    busy=true
    let selected
    const list=eligible(spec,details.deviceList)
    const removed=new Set()
    const onRemove=(_e,{device})=>removed.add(device.deviceId)
    s.on('hid-device-removed',onRemove)
    try {
      // One explicit user decision per candidate. The Cancel button is focused initially.
      if (!list.length) {
        await ask({type:'info',title:'NOVA GEAR · 选择设备',message:'未找到匹配的 '+spec.name,
          detail:'请接入 USB 数据线或 2.4G 接收器，唤醒设备并退出其他驱动。准备好后请重新点连接。\n\n支持的硬件 ID\n'+spec.usb.join('   '),buttons:['知道了']})
      }
      for (const [i,d] of list.entries()) {
        if(!safe()) break
        if(removed.has(d.deviceId))continue
        const label=String(d.name||d.productName||'USB HID').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').slice(0,72)
        const more=i+1<list.length
        const answer=await ask({type:'question',title:'NOVA GEAR · 设备授权',message:'允许 '+new URL(spec.url).host+' 访问此设备？',
          detail:spec.name+'  ·  '+(i+1)+' / '+list.length+'\n\n'+label+'   '+usbID(d).toUpperCase()+'\n\n授权后该网站可读写所选设备，设置可能保留在设备上。请核对实物，无法确认时请取消。切换标签仍保持连接，关闭驱动会结束本次访问。',
          buttons:more?['取消','允许访问','下一个']:['取消','允许访问'],cancelId:0,defaultId:0,noLink:true})
        if(answer.response===1 && safe() && !removed.has(d.deviceId))selected=d.deviceId
        if(answer.response!==2)break
      }
    } finally {
      busy=false
      s.removeListener('hid-device-removed',onRemove)
      if(!contents.isDestroyed()){
        if(selected)onGrant?.()
        choose(selected)
      }
    }
  })
}
module.exports={secureDriver,eligible,permittedResource,originOf}
