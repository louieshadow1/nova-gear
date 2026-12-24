// NOVA AJ159 · render and encode exactly the same 128 px design for preview and transport.
const ajPixels=(()=>{
 function nova(c){
   c.save()
   const g=c.createLinearGradient(0,0,105,128)
   g.addColorStop(0,'#092337');g.addColorStop(.5,'#07152a');g.addColorStop(1,'#10112b')
   c.fillStyle=g;c.fillRect(0,0,128,128)
   const glow=c.createRadialGradient(61,46,3,61,46,59)
   glow.addColorStop(0,'#099aafaa');glow.addColorStop(1,'#03365a00')
   c.fillStyle=glow;c.fillRect(0,0,128,128)
   for(let i=0;i<53;i++){
     let x=(i*317)%126,y=(i*i*47+15*i+5)%82
     c.fillStyle=i%4?'#61889e':'#e6f8ff';c.fillRect(x,y,1,1)
   }
   c.lineWidth=1.5
   for(let i=0;i<3;i++){
     c.strokeStyle=['#1c4e79','#22638b','#39c9e5'][i];c.beginPath()
     c.ellipse(64,45,58-i*4,17-i*3,-.42,0,Math.PI*2);c.stroke()
   }
   c.beginPath();c.arc(105,24,4,0,Math.PI*2);c.fillStyle='#ffb953';c.fill()
   const tint=c.createLinearGradient(41,20,82,68)
   tint.addColorStop(0,'#f2ffff');tint.addColorStop(.52,'#76fff5');tint.addColorStop(1,'#17aaff')
   c.fillStyle=tint;c.beginPath();c.roundRect(40,20,48,48,13);c.fill()
   c.translate(40,20);c.scale(1.5,1.5)
   c.fillStyle='#051933';c.beginPath()
   for(const [x,y] of [[5,25],[5,7],[10,7],[22,19],[22,7],[27,7],[27,25],[22,25],[10,13],[10,25]])c.lineTo(x,y)
   c.closePath();c.fill();c.restore()
   c.save();c.textAlign='center';c.fillStyle='#f3fcff';c.font='900 24px "Segoe UI",Arial'
   c.fillText('N O V A',64,96,94)
   c.font='bold 11px "Segoe UI",Arial';c.fillStyle='#77f5ea';c.fillText('AJ159   APEX',64,112,92)
   for(let i=0;i<5;i++){c.fillStyle=['#29d4f3','#45eeb5','#e5faff','#ffba56','#fa6086'][i];c.fillRect(35+12*i,119,10,2)}
   c.restore()
 }
 function pack(pixels){
   if(pixels.length!==65536)throw Error('需要 128 × 128 像素')
   const rgb=new Uint8Array(32768)
   for(let x=0,i=0;x<128;x++)for(let y=0;y<128;y++){
      const p=4*(x+y*128),v=(pixels[p]&248)<<8|(pixels[p+1]&252)<<3|pixels[p+2]>>3
      rgb[i++]=v>>8;rgb[i++]=v&255
   }
   return rgb
 }
 function fromCanvas(c){return pack(c.getContext('2d').getImageData(0,0,128,128).data)}
 function encode(data){
   let s=''
   for(let i=0;i<data.length;i+=12288)s+=btoa(String.fromCharCode(...data.subarray(i,i+12288)))
   return s
 }
 return {nova,pack,fromCanvas,encode}
})()

const ajPlus=(()=>{

 const $=(root,id)=>root.querySelector('#aj-'+id)
 const escape=x=>String(x).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
 const require=BX.check,number=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
 const options=a=>a.map(([k,v])=>`<option value="${k}">${escape(v)}</option>`).join('')
 async function send(body){
   let r
   try{
     const res=await fetch('./aj159plus',{method:'POST',cache:'no-store',mode:'same-origin',credentials:'omit',
       headers:{'X-Nova-Device':'3151-AJ159','Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)})
     if(!res.ok)throw Error()
     r=await res.json()
   }catch{throw Error('联动程序未回复。请检查设备，写入可能仍在进行，请勿立即重试。')}
   if(r.error)throw Error(r.error)
   return r
 }
 function confirmAt(root,description,label,doIt){
   root.innerHTML=`<div class="aj-check">
     <p>${escape(description)}</p><label><input type="checkbox">我已核对目标，接受上述变更</label>
     <div class="bx-hot"><button type="button">取消</button><button class="aj-go" disabled>${escape(label)}</button></div></div>`
   const [back,go]=root.querySelectorAll('button')
   root.querySelector('input').onchange=e=>go.disabled=!e.target.checked
   back.onclick=()=>root.replaceChildren()
   go.onclick=()=>{if(go.disabled)return;root.replaceChildren();doIt()}
   root.scrollIntoView({block:'nearest'})
 }
 function artDB(mode,run){
   return new Promise((resolve,reject)=>{
     const open=indexedDB.open('nova.art.aj159.v1',1)
     open.onupgradeneeded=()=>open.result.createObjectStore('art')
     open.onerror=()=>reject(Error('本机图库不可用'))
     open.onsuccess=()=>{
       const db=open.result,tx=db.transaction('art',mode)
       const req=run(tx.objectStore('art'))
       tx.oncomplete=()=>{db.close();resolve(req.result)}
       tx.onabort=()=>{db.close();reject(Error('图库存储失败，请检查可用空间。'))}
     }
   })
 }
 function media(src,canvas){
   const frames=src.frames||[{canvas,end:0}]
   require(frames.length&&frames.length<=194,'仅支持 1 至 194 帧。')
   let start=0
   return frames.map(f=>{
     const ms=Math.round(f.end-start)
     start=f.end
     return {canvas:f.canvas,ms:frames.length===1?0:Math.min(255,Math.max(20,ms))}
   })
 }
 function encode(list){
   const raw=new Uint8Array(32768*list.length)
   list.forEach((f,i)=>raw.set(ajPixels.fromCanvas(f.canvas),32768*i))
   return {payload:ajPixels.encode(raw),delays:list.map(a=>a.ms)}
 }


 function studio(root,ctx,canvas,current,selection,set){
   const control=`<details class="bx-block aj-local" id="aj-studio"><summary>调整构图与署名</summary>
     <small class="aj-note">先选静态图或 GIF。调整应用到选中帧，时钟仅支持校时。</small>
     <div class="aj-photo"><canvas id="aj-sample-art" width="128" height="128"></canvas>
     <div><label>取景<select id="aj-fit"><option value="crop">铺满</option><option value="contain">完整显示</option></select></label>
     <label>旋转<select id="aj-turn">${options([0,90,180,270].map(k=>[k,k+'°']))}</select></label></div></div>
     <div class="aj-fields"><label>缩放 %<input id="aj-zoom" type="number" min="25" max="400" value="100"></label>
     <label>亮度 %<input id="aj-lit" type="number" min="5" max="200" value="100"></label>
     <label>水平偏移<input id="aj-x" type="number" min="-127" max="127" value="0"></label>
     <label>垂直偏移<input id="aj-y" type="number" min="-127" max="127" value="0"></label></div>
     <div class="aj-fields"><label>底部署名<input id="aj-mark" maxlength="24" placeholder="可选"></label>
     <label>底色<input id="aj-matte" type="color" value="#071b26"></label></div>
     <div class="bx-hot"><button id="aj-transform" class="aj-go">应用到草稿</button><button id="aj-revert" disabled>撤销构图</button></div>
     <output id="aj-edit-note"></output></details>`
   root.querySelector('.aj-device').insertAdjacentHTML('afterend',control)
   const el=id=>$(root,id),panel=el('studio'),note=el('edit-note')
   let original=null,product=null
   function render(out,source){
     const n=k=>{const i=el(k),v=+i.value;require(i.value&&number(v,+i.min,+i.max),'请检查缩放、亮度和偏移范围。');return v}
     const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height
     const scale=128/(el('fit').value==='crop'?Math.min(w,h):Math.max(w,h))*n('zoom')/100
     const x=n('x'),y=n('y'),lit=n('lit'),label=el('mark').value.trim()
     const c=out.getContext('2d')
     c.save();c.fillStyle=el('matte').value;c.fillRect(0,0,128,128)
     c.translate(64+x,64+y);c.rotate(+el('turn').value*Math.PI/180)
     c.imageSmoothingQuality='high';c.filter='brightness('+lit+'%)'
     c.drawImage(source,-w*scale/2,-h*scale/2,w*scale,h*scale);c.restore()
     if(label){
       c.fillStyle='#020d18b3';c.fillRect(0,104,128,24)
       c.font='bold 13px Segoe UI, sans-serif';c.textAlign='center';c.fillStyle='#fff';c.fillText(label,64,121,116)
     }
   }
   function redraw(){
     el('revert').disabled=!original||current()!==product
     el('transform').disabled=current().kind==='clock'
     if(!panel.open)return
     try{
       render(el('sample-art'),current().image||selection()[0].canvas)
       note.textContent=el('transform').disabled?'请先切换到图片、星环或名片。':'仅预览首帧。应用后可在三维底座查看。'
     }catch(e){note.textContent=e.message;el('transform').disabled=true}
   }
   panel.oninput=panel.ontoggle=redraw
   el('transform').onclick=()=>{
     try{
       let duration=0
       const frames=selection().map(f=>{
         const out=document.createElement('canvas');out.width=out.height=128
         render(out,current().image||f.canvas)
         return {canvas:out,end:duration+=f.ms||1000}
       })
       original=current();product={kind:'image',frames,duration}
       for(const i of panel.querySelectorAll('input'))i.value=i.defaultValue
       for(const s of panel.querySelectorAll('select'))s.selectedIndex=0
       set(product);redraw();note.textContent='已应用到草稿。未写入底座。'
     }catch(e){note.textContent=e.message}
   }
   el('revert').onclick=()=>{
     if(original&&current()===product){set(original);product=null;original=null;redraw();note.textContent='已撤销构图。'}
   }
   return redraw
 }

function screen(root,ctx,canvas,get,set){

   let token=null,ready=false,alive=true,locked=false
   root.innerHTML=`<div class="bx-block aj-device">
    <div class="drv-head"><h3>实体底座</h3><button id="aj-probe" class="aj-go">识别底座</button></div>
    <output id="aj-ident">${ctx.live?'接入一个 8K 彩屏底座即可，鼠标可以休眠。':'实体操作请打开 NOVA-设备联动.exe。'}</output>
    <div class="aj-fields">
     <label id="aj-layer-row">静态图层<select id="aj-layer">${options(Array.from({length:5},(_,i)=>[i,'图层 '+(i+1)]))}</select></label>
     <label id="aj-speed-row" hidden>帧间隔<select id="aj-speed">${options([[0,'跟随原图'],[33,'33 ms'],[50,'50 ms'],[80,'80 ms'],[100,'100 ms'],[150,'150 ms'],[200,'200 ms'],[255,'255 ms']])}</select></label>
     <button id="aj-clock">同步时间</button>
    </div>
    <div id="aj-cut" class="aj-fields" hidden><label>首帧<input type="number" min="1" id="aj-start"></label><label>末帧<input type="number" min="1" id="aj-end"></label></div>
    <div class="bx-hot"><button id="aj-upload" class="aj-go">核对静态图</button><button id="aj-proof">屏幕色彩预览</button></div>
    <small class="aj-note" id="aj-estimate"></small>
    <div id="aj-preview-pixels" hidden><canvas width="128" height="128"></canvas><small>RGB565 · 屏幕色深<br>首帧 / 128 × 128</small></div>
    <div id="aj-approve"></div><progress id="aj-progress" hidden></progress>
    <output id="aj-feedback" aria-live="polite"></output>
    <small class="aj-note">写入可能覆盖已有图像，无法回读或撤销。用底座按键切换动图、静态图和时钟。</small>
   </div>
   <details class="bx-block aj-local" id="aj-library"><summary>本机图库</summary><div class="aj-fields"><label>名称<input id="aj-title" maxlength="28" placeholder="我的屏幕"></label><button id="aj-keep">保存画面</button></div>
   <div class="aj-fields"><label>已收藏<select id="aj-gallery"></select></label><button id="aj-recall">载入预览</button></div><output id="aj-cache"></output></details>`
   const el=id=>$(root,id),approve=el('approve'),msg=el('feedback'),bar=el('progress')
   const gif=()=>get().frames?.length>1
   function selected(){
     const list=media(get(),canvas)
     if(!gif())return list
     const a=+el('start').value,b=+el('end').value,speed=+el('speed').value
     require(number(a,1,list.length)&&number(b,a,list.length),'请检查首帧与末帧。')
     return list.slice(a-1,b).map(f=>({...f,ms:a===b?0:speed||f.ms}))
   }
   const studioPreview=studio(root,ctx,canvas,get,selected,set)
   function controls(){
     el('clock').disabled=!ready||locked
     el('probe').disabled=!ctx.live||locked
     el('upload').disabled=!ready||locked||get().kind==='clock'
   }
   function estimate(){
     queueMicrotask(()=>{if(alive)studioPreview()})
     approve.replaceChildren();el('preview-pixels').hidden=true
     el('speed-row').hidden=el('cut').hidden=!gif()
     controls()
     try{
       const list=selected(),n=list.length
       el('layer-row').hidden=n>1
       el('upload').textContent=n>1?'核对 GIF':'核对静态图'
       el('estimate').textContent=get().kind==='clock'?'时钟为动态预览。请用「同步时间」校时，上传图片请先选择画面。':
         `${n} 帧 · ${n*32} KiB · ${n*586} 包`+(n>1?' · 间隔限制为 20–255 ms。长动图传输可能需要数十分钟。':' · 传输约 10 秒')
     }catch(e){el('estimate').textContent=e.message;el('upload').disabled=true}
   }
   function change(){
     el('start').value=1;el('end').value=get().frames?.length||1
     el('end').max=el('start').max=el('end').value;el('speed').value=0
     estimate()
   }
   for(const id of ['start','end','layer','speed'])el(id).oninput=estimate
   el('proof').onclick=()=>{
     try{
       const bytes=ajPixels.fromCanvas(selected()[0].canvas)
       const c=el('preview-pixels').querySelector('canvas').getContext('2d'),im=c.createImageData(128,128)
       for(let n=0;n<16384;n++){
         const p=bytes[n*2]*256+bytes[n*2+1],i=((n>>7)+128*(n&127))*4
         im.data.set([((p>>11)&31)*255/31,((p>>5)&63)*255/63,(p&31)*255/31,255],i)
       }
       c.putImageData(im,0,0);el('preview-pixels').hidden=false
       el('preview-pixels').scrollIntoView({block:'nearest'})
     }catch(e){msg.textContent=e.message}
   }
   function lock(v){locked=v;ctx.lock(v);controls()}
   async function monitor(id){
     let status
     do {
       await new Promise(resolve=>setTimeout(resolve,520))
       status=await send({op:'status'})
       if(!alive||status.id!==id)throw Error('未找到当前传输记录，请检查底座。')
       bar.hidden=false;bar.max=status.total;bar.value=status.done
       msg.textContent=`已发送 ${status.done} / ${status.total} 包 · 请勿拔出底座`
     }while(status.busy)
     if(status.problem)throw Error(status.problem)
     require(status.total>0&&status.done===status.total,'图像传输未完成。')
     msg.textContent=`${status.total} 包已发送，底座在线。请按底座按键检查实际画面。`
   }
   async function run(op,data={}){
     if(locked)return
     lock(true);bar.hidden=true
     approve.replaceChildren();ready=false
     msg.textContent=op==='inspect'?'正在核对型号与屏幕版本…':'正在核对并发送，请勿断开连接。'
     try{
       if(op==='inspect'){
         el('ident').textContent='等待底座响应'
         const inspect=await send({op})
         token=inspect.token;ready=!!token&&inspect.rev===260&&!inspect.readOnly
         el('ident').textContent=`AJ159 APEX · 1759 · TFT ${Number(inspect.rev).toString(16).padStart(4,'0')} · `+(ready?'已识别':'只读')
         msg.textContent=ready?'本次识别可供一次操作，三分钟内有效。':'只读模式或屏幕版本未经验证。'
       }else{
         const r=await send({op,token,confirm:'AJ159/'+op,...data})
         if(op==='clock')msg.textContent='已发送本机时间 '+r.clock+'，请在底座查看。'
         else await monitor(r.id)
       }
     }catch(e){msg.textContent=e.message+' 不会自动重发。'}
     finally{if(!ready)el('ident').textContent=op==='inspect'?el('ident').textContent:'操作结束 · 再操作需重新识别';lock(false)}
   }
   el('probe').onclick=()=>run('inspect')
   el('clock').onclick=()=>confirmAt(approve,'将电脑本地日期与时间同步到底座。不会写入图像。','确认校时',()=>run('clock'))
   el('upload').onclick=()=>{
     try{
       const list=selected(),n=list.length,op=n>1?'gif':'still',layer=n===1?+el('layer').value:0
       const packet={...encode(list),layer}
       const what=n===1?'图层 '+(layer+1)+' · 静态图':n+' 帧 GIF · '+(list.reduce((t,f)=>t+f.ms,0)/1000).toFixed(2)+' 秒'
       confirmAt(approve,`AJ159 APEX · ${what}。旧画面无法备份，可能覆盖其他图层。传输期间请勿拔出底座或关闭程序。`,'覆盖并写入',()=>run(op,packet))
     }catch(e){msg.textContent=e.message}
   }

async function gallery(name){
     const names=await artDB('readonly',s=>s.getAllKeys())
     el('gallery').replaceChildren(...names.map(n=>new Option(n,n)))
     if(name)el('gallery').value=name
     el('recall').disabled=!names.length
   }
   const fail=e=>el('cache').textContent=e.message
   gallery().catch(fail)
   el('keep').onclick=async()=>{
     try{
       const name=el('title').value.trim()||new Date().toLocaleString('zh-CN')
       const frames=selected().map(f=>({ms:f.ms,rgba:f.canvas.getContext('2d').getImageData(0,0,128,128)}))
       await artDB('readwrite',s=>s.add(frames,name))
       await gallery(name);el('cache').textContent='已保存在本浏览器。时钟按截图保存。'
     }catch{fail(Error('无法保存，请换一个名称或检查本机空间。'))}
   }
   el('recall').onclick=async()=>{
     try{
       const arr=await artDB('readonly',s=>s.get(el('gallery').value))
       if(!alive||locked)return
       require(arr?.length>0&&arr.length<=194,'请先选择画面。')
       let duration=0
       const frames=arr.map(f=>{
         const canvas=document.createElement('canvas')
         canvas.width=canvas.height=128
         canvas.getContext('2d').putImageData(f.rgba,0,0)
         return {canvas,end:duration+=f.ms||1000}
       })
       set({kind:'image',frames,duration});el('cache').textContent='已载入预览，未写入底座。'
     }catch(e){fail(e)}
   }
   return {stop(){alive=false},change}

}

function impediment(base,c){
   if(!c.live)return '写入需使用 Windows 联动版。'
   if(!base)return '先读取鼠标，再返回本页。'
   if(c.io?.readOnly||!c.io?.token||!AJ159.writable(base)||base.fw!=='2.06'||base.opt[8]>1)return '此连接、布局或固件仅供查看。'
   if(c.dirty)return '请先写入或撤销其他草稿修改。'
   return ''
 }
 async function writeMouse(base,ctx,op,data){
   if(impediment(base,ctx))return
   ctx.lock(true)
   let image,note
   try{
     ctx.backup()
     const r=await send({op,token:ctx.io.token,confirm:'AJ159/'+op,...data})
     image=ctx.io.unpack(r);AJ159.config(image)
     note={macro:'已核对宏键绑定。宏内容无法回读，请自行验证。',profile:'已读回板载方案 '+(image.opt[8]+1),tune:'已读回并核对高级参数。',reset:'已发送重置并重新读取鼠标。请核对当前设置。'}[op]
   }catch(e){image=null;note=e.message+' 请重新读取鼠标。'}
   finally{ctx.lock(false);ctx.finish(image,note)}
 }
 const fields=[[50,'X 灵敏度',1,200],[51,'Y 灵敏度',1,200],[15,'滚轮抑制值',0,50],[12,'省电模式',0,1],[40,'蓝牙休眠',0,3600],[42,'蓝牙深眠',0,3600],[46,'2.4G 深眠',0,3600]]
 const extract=(o,p)=>p===12?(o[p]>>4)&1:[40,42,46].includes(p)?o[p]+256*o[p+1]:o[p]
 function settings(root,cfg,base,ctx){
   const reason=impediment(base,ctx),off=reason?' disabled':'',profile=base?.opt[8]
   const saved=base?ctx.saved.filter(s=>s.source?.id===base.id&&s.source?.fw===base.fw&&s.source?.profile===profile&&s.raw?.opt?.length===64):[]
   root.innerHTML=`<div class="bx-block aj-device"><div class="drv-head"><h3>板载方案</h3><b>${base?'当前方案 '+(profile+1):'未读取'}</b></div>
     <small class="aj-note">${reason||'切换后会立即启用目标方案的按键与 DPI。'}</small>
     <div class="bx-hot">${[0,1].map(i=>`<button id="aj-bank${i}"${off}${i===profile?' disabled':''}>切换方案 ${i+1}</button>`).join('')}</div><div id="aj-profile-check"></div>
    </div>
    ${base?`<div class="bx-block aj-device"><h3>高级参数</h3>
     <small class="aj-note">读取原始设置。休眠以秒计，0 为原厂保留值。仅发送改动项，写前备份并核对读回。</small>
     <div class="aj-fields">${fields.map(([p,label,min,max])=>`<label>${label}${p===12?`<select id="aj-set12">${options([[0,'关'],[1,'开']])}</select>`:`<input id="aj-set${p}" type="number" min="${min}" max="${max}" value="${extract(base.opt,p)}">`}</label>`).join('')}</div>
     <div class="bx-hot"><button id="aj-prev"${!saved.length?' disabled':''}>载入上次备份</button><button id="aj-tune"${off} class="aj-go">核对参数</button></div>
     <output id="aj-tune-note"></output><div id="aj-tune-check"></div></div>`:''}
    <div class="bx-block aj-device"><h3>驱动服务</h3>
     <div class="bx-hot"><a href="https://qmk.top/" target="_blank" rel="noopener noreferrer">原厂社区与云方案 ↗</a><a href="https://www.a-jazz.com/h-col-156.html" target="_blank" rel="noopener noreferrer">驱动与固件 ↗</a></div>
     <small class="aj-note">登录、云端同步和固件升级由原厂提供。使用其他驱动前请先关闭本页。</small>
    </div>
    <details class="bx-block aj-local"><summary>恢复出厂设置</summary>
     <small class="aj-note">将对鼠标发送原厂重置命令。其他方案、宏及自定义设置可能丢失。仅备份当前方案，无法完整撤销。</small>
     <input id="aj-reset-name" placeholder="输入 RESET AJ159 APEX" autocomplete="off"><button id="aj-factory-reset" disabled>核对重置</button><div id="aj-reset-check"></div></details>`
   const el=id=>$(root,id)
   function clear(){for(const r of root.querySelectorAll('[id$="-check"]'))r.replaceChildren()}
   root.oninput=ev=>{if(ev.target.type!=='checkbox')clear();el('factory-reset').disabled=!!reason||el('reset-name').value!=='RESET AJ159 APEX'}
   for(const t of [0,1])el('bank'+t).onclick=()=>{
     clear();confirmAt(el('profile-check'),`板载方案 ${profile+1} → ${t+1}。将立即更改使用中的设置。`,'确认切换',()=>writeMouse(base,ctx,'profile',{target:t}))
   }
   el('factory-reset').onclick=()=>{
     clear();confirmAt(el('reset-check'),'恢复出厂可能永久丢失旧宏和其他板载设置。只有当前方案会保存本地备份。','重置鼠标',()=>writeMouse(base,ctx,'reset',{payload:el('reset-name').value}))
   }
   if(!base)return
   el('set12').value=extract(base.opt,12)
   el('prev').onclick=()=>{
     clear()
     for(const [p] of fields)el('set'+p).value=extract(saved[0].raw.opt,p)
     el('tune-note').textContent='已载入 '+new Date(saved[0].time).toLocaleString('zh-CN')+' 的高级参数。'
   }
   el('tune').onclick=()=>{
     clear()
     try{
       const changes=[],notes=[]
       for(const [p,label,min,max] of fields){
         const input=el('set'+p),v=+input.value,b=extract(base.opt,p)
         require(input.value!=='','请输入'+label)
         if(v===b)continue
         require(number(v,min,max),`${label}允许范围为 ${min}–${max}。`)
         changes.push(p,v);notes.push(`${label} ${b} → ${v}`)
       }
       require(changes.length,'没有改动。')
       el('tune-note').textContent=''
       confirmAt(el('tune-check'),notes.join('，'),'写入高级参数',()=>writeMouse(base,ctx,'tune',{changes}))
     }catch(e){el('tune-note').textContent=e.message}
   }
 }

function stepOf(s){
   require(s&&number(s.wait,0,5000),'等待时间必须在 0 至 5000 毫秒。')
   if(s.key==='move'){
     require(number(s.dx,-127,127)&&number(s.dy,-127,127)&&(s.dx||s.dy),'位移范围为 −127 至 127，不能同时为零。')
     return {code:249,dx:s.dx,dy:s.dy,wait:s.wait}
   }
   require(AJ159.known(s.key),'无法识别按键。')
   const [op,mod,code,end]=AJ159.unhex(s.key)
   const hold=s.hold??20
   require(!end&&number(hold,1,5000)&&((op===0&&number(code,4,115))||(op===1&&!mod&&number(code,240,244))),'板载宏仅接受键盘、鼠标按键或位移，按住 1 至 5000 毫秒。')
   return {mod,code,hold,wait:s.wait}
 }
 function macroSize(steps){
   return 2+steps.reduce((sum,s)=>sum+4+(s.mod?4:0)+(s.hold>127?2:0)+(s.wait>127?2:0),0)
 }
 function macros(body,base,ctx,get,set){
   const root=$(body,'macro-console'),reason=impediment(base,ctx),el=id=>$(body,id)
   let recording=false,pending=null
   const saveKey='nova.aj159.named.v1'
   const saved=()=>{try{const arr=JSON.parse(localStorage.getItem(saveKey));return Array.isArray(arr)?arr.filter(a=>a&&typeof a.name==='string'&&Array.isArray(a.steps)).slice(0,30):[]}catch{return []}}
   el('k').insertAdjacentHTML('beforeend',options([[240,'鼠标左键'],[241,'鼠标右键'],[242,'滚轮中键'],[243,'后退'],[244,'前进'],[249,'鼠标位移']]))
   el('add').insertAdjacentHTML('beforebegin',`<label>按住毫秒<input id="aj-hold" type="number" min="1" max="5000" value="20"></label>`)
   el('add').parentElement.insertAdjacentHTML('afterend',`<div class="aj-fields" id="aj-move" hidden><label>水平位移<input id="aj-dx" type="number" min="-127" max="127" value="1"></label><label>垂直位移<input id="aj-dy" type="number" min="-127" max="127" value="0"></label></div>
     <div class="bx-hot"><button id="aj-record">在此录制键盘</button><button id="aj-clear">清空草稿</button></div>`)
   const note=body.querySelector('[role=status]')
   root.innerHTML=`<details class="bx-block aj-local"><summary>本机宏库</summary>
    <div class="aj-fields"><label>宏名<input id="aj-mname" maxlength="32"></label><button id="aj-msave">另存</button></div>
    <div class="aj-fields"><label>我的宏<select id="aj-mlist"></select></label><button id="aj-mload">载入</button></div><output id="aj-library-note"></output></details>
    <div class="bx-block aj-device"><div class="drv-head"><h3>板载宏</h3><b id="aj-bytes"></b></div>
    <div class="aj-fields"><label>绑定按键<select id="aj-bind">${options([3,4,5,2,1].map(i=>[i,AJ159.names[i]]))}</select></label>
    <label>宏槽 1–50<input id="aj-macro-slot" type="number" min="1" max="50" value="1"></label>
    <label>触发模式<select id="aj-mode">${options([[0,'指定次数'],[2,'按住重复'],[1,'再次按下停止']])}</select></label>
    <label>次数<input id="aj-repeat" type="number" min="1" max="255" value="1"></label></div>
    <small class="aj-note">按下与释放成对写入。零等待按 1 ms 编码。已绑定的槽位受保护，未绑定的旧宏无法备份。</small>
    <button id="aj-arm" class="aj-go">核对宏与按键</button><output id="aj-merror"></output><div id="aj-mapprove"></div></div>`
   const list=()=>{el('mlist').replaceChildren(...saved().map((a,i)=>new Option(a.name,i)));el('mload').disabled=!el('mlist').options.length}
   list()
   el('msave').onclick=()=>{
     const name=el('mname').value.trim()
     try{
       require(name&&get().length,'请选择名称并添加步骤。')
       require(!saved().some(s=>s.name===name),'该名称已使用。')
       localStorage.setItem(saveKey,JSON.stringify([{name,steps:get()},...saved()].slice(0,30)));list()
       el('library-note').textContent='已保存在当前浏览器，保留最近 30 份。'
     }catch(e){el('library-note').textContent=e.message}
   }
   el('mload').onclick=()=>{try{set(saved()[+el('mlist').value].steps);el('library-note').textContent='已载入草稿。'}catch{el('library-note').textContent='记录无效。'}}
   el('k').onchange=()=>{const k=+el('k').value;el('move').hidden=k!==249;el('hold').disabled=k===249;el('m').disabled=k>=240}
   function add(){
     const code=+el('k').value,wait=+el('w').value,hold=+el('hold').value
     require(el('w').value!==''&&el('hold').value!=='','请填写按住和等待时间。')
     const step=code===249?{key:'move',dx:+el('dx').value,dy:+el('dy').value,wait}:
       {key:code>=240?'0100'+code.toString(16)+'00':AJ159.shortcut(+el('m').value,code),wait,hold}
     stepOf(step);set([...get(),step])
   }
   const record=el('record')
   function stop(){recording=false;pending=null;record.textContent='在此录制键盘'}
   record.onclick=()=>{if(recording)return stop();record.focus();recording=true;record.textContent='正在录制 · Esc 停止';note.textContent='仅录制此按钮获得焦点时的单键及单个修饰键。离开即停。'}
   record.onblur=stop
   record.onkeydown=e=>{
     if(!recording)return
     if(e.code==='Escape'||e.code==='Tab'){e.stopPropagation();if(e.code==='Escape')e.preventDefault();stop();return}
     e.preventDefault();e.stopPropagation()
     if(e.repeat||pending||/^(Control|Alt|Shift|Meta)/.test(e.code))return
     const aliases={ArrowRight:'→',ArrowLeft:'←',ArrowDown:'↓',ArrowUp:'↑',Space:' ',Minus:'-',Equal:'=',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",BracketLeft:'[',BracketRight:']',Backslash:'\\',Backquote:'`'}
     const name=e.code==='Space'?'Space':aliases[e.code]||e.code.replace(/^(Key|Digit)/,'')
     const code=+Object.keys(BX.usage).find(k=>BX.usage[k]===name)
     const mods=[e.ctrlKey,e.shiftKey,e.altKey,e.metaKey]
     if(!(code>0&&code<=115)||mods.filter(Boolean).length>1){note.textContent='此组合不支持，请改用单个修饰键。';return}
     pending={id:e.code,key:AJ159.shortcut(mods.includes(true)?224+mods.indexOf(true):0,code),at:performance.now()}
   }
   record.onkeyup=e=>{
     if(!pending||pending.id!==e.code)return
     e.preventDefault();e.stopPropagation()
     const s={key:pending.key,hold:Math.min(5000,Math.max(1,Math.round(performance.now()-pending.at))),wait:+el('w').value}
     pending=null
     try{set([...get(),s]);note.textContent='已记录 '+AJ159.caption(s.key)+' · '+s.hold+' ms'}catch(e){note.textContent=e.message;stop()}
   }
   el('clear').onclick=()=>{stop();set([])}
   function payload(){
     const steps=get().map(stepOf),slot=+el('macro-slot').value-1,target=+el('bind').value,mode=+el('mode').value,repeats=mode?1:+el('repeat').value
     require(steps.length,'请先添加步骤。')
     require(number(slot,0,49)&&number(repeats,1,255),'宏槽或重复次数无效。')
     require(macroSize(steps)<=256,'超出 256 字节，请删减步骤或缩短时间。')
     if(base)require(AJ159.known(AJ159.config(base).buttons[target]),'请选择标准映射按键。')
     return {steps,slot,target,mode,repeats}
   }
   function change(){
     el('mapprove').replaceChildren()
     el('repeat').disabled=+el('mode').value!==0
     let error=''
     try{el('bytes').textContent=macroSize(get().map(stepOf))+' / 256 B';payload()}catch(e){error=e.message}
     el('merror').textContent=error||reason
     el('arm').disabled=!!(error||reason)
   }
   for(const id of ['bind','macro-slot','mode','repeat'])el(id).oninput=change
   el('arm').onclick=()=>{
     try{
       const data=payload()
       confirmAt(el('mapprove'),`${AJ159.names[data.target]} → 宏槽 ${data.slot+1} · ${data.steps.length} 步 · ${el('mode').selectedOptions[0].textContent}。会改动此按键，可能覆盖未绑定的旧宏。只能核对绑定结果，无法读回宏内容。`,'写入并绑定',()=>writeMouse(base,ctx,'macro',data))
     }catch(e){el('merror').textContent=e.message}
   }
   return {stop,change,add}
 }

return {console:screen,settings,macros,media,encode,stepOf,macroSize}
})()
