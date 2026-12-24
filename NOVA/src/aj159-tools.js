// The editors only update a draft. Physical device actions use ajPlus after review.
const ajTools=(()=>{
 const disposers=[]
 function unmount(){for(const f of disposers.splice(0))f()}
 function save(name,data){
   const a=document.createElement('a')
   a.download=name
   a.href=typeof data==='string'?data:URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
   a.click()
   if(a.href.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 function summary(gaps){
   if(!gaps.length)return null
   const sorted=gaps.slice().sort((a,b)=>a-b)
   const total=gaps.reduce((a,b)=>a+b,0)
   return {count:gaps.length,durationMs:+total.toFixed(3),eventsPerSec:Math.round(1000*gaps.length/total),
    medianMs:+sorted[Math.floor((gaps.length-1)*.5)].toFixed(3),p95Ms:+sorted[Math.ceil(gaps.length*.95)-1].toFixed(3)}
 }
 let previous
 function measure(root,target){
   const pad=root.querySelector('#aj-pad'),box=root.querySelector('#aj-sampling')
   box.innerHTML=`<div class="drv-head"><h3>移动事件间隔</h3><span class="aj-note">草稿 ${target} Hz</span></div>
    <canvas width="600" height="110" aria-label="移动事件间隔趋势"></canvas>
    <div class="aj-result" role="status">点击开始，在上方区域连续移动 3 秒。</div>
    <div class="bx-hot"><button id="aj-sample">开始采样</button><button id="aj-report" disabled>导出记录</button></div>
    <small class="aj-note">结果来自本页，包含系统与浏览器调度影响。不能据此判定 USB 实际回报率。</small>`
   const canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d'),status=box.querySelector('.aj-result')
   const go=box.querySelector('#aj-sample'),exportBtn=box.querySelector('#aj-report')
   const eventType=('onpointerrawupdate' in pad)?'pointerrawupdate':'pointermove'
   let active=false,timer,draw,last=0,gaps=[],report
   function plot(){
     ctx.clearRect(0,0,600,110)
     ctx.fillStyle='#34434b'
     for(let y=20;y<110;y+=24)ctx.fillRect(0,y,600,1)
     if(!gaps.length)return
     const step=Math.ceil(gaps.length/150)
     const scale=Math.max(2,1000/target*2,...gaps)
     ctx.fillStyle='#81ddf5'
     for(let i=0;i<gaps.length;i+=step){
       const high=Math.max(...gaps.slice(i,i+step))*95/scale
       ctx.fillRect(i*600/gaps.length,105-high,Math.max(2,step*600/gaps.length-1),high)
     }
   }
   function capture(e){
     if(!active||e.pointerType!=='mouse')return
     const events=e.getCoalescedEvents?.()
     for(const item of events?.length?events:[e]){
       const delta=item.timeStamp-last
       if(last&&delta>0)gaps.push(delta)
       last=item.timeStamp
     }
   }
   function stop(){
     clearTimeout(timer);clearInterval(draw);active=false
     pad.removeEventListener(eventType,capture);go.textContent='重新采样'
   }
   function finish(){
     stop();plot()
     if(gaps.length<15||gaps.reduce((a,b)=>a+b,0)<200){status.textContent='样本不足，请保持在测试区内连续移动。';return}
     const s=summary(gaps)
     report={source:'browser',eventType,draftHz:target,time:new Date().toISOString(),...s,intervalsMs:gaps.map(v=>+v.toFixed(3))}
     status.textContent=`${s.eventsPerSec} 次/秒 · 中位 ${s.medianMs} ms · P95 ${s.p95Ms} ms`+
       (previous?'。上次 '+previous.eventsPerSec+' 次/秒。':'')
     previous=s;exportBtn.disabled=false
   }
   plot()
   go.onclick=()=>{
     if(active){finish();return}
     active=true;gaps=[];last=0;exportBtn.disabled=true;go.textContent='结束采样'
     status.textContent='采样中，请在上方区域连续移动…'
     pad.scrollIntoView({block:'nearest'});pad.addEventListener(eventType,capture)
     draw=setInterval(plot,100);timer=setTimeout(finish,3000)
   }
   exportBtn.onclick=()=>save('NOVA-AJ159-移动事件.json',report)
   disposers.push(stop)
 }
 let page=0,art=null,applied=null,preview=null
 // The editor owns the model texture and its 128px export. The
 // desktop only uses the last explicitly applied design.
 function editor(){return preview?.canvas.isConnected&&!preview.canvas.closest('.driverTab')?.hidden?preview.frame:null}
 function sync(){window.dispatchEvent(new Event('nova-aj-preview'))}
 function openDock(){page=0}
 let macro=[]
 try{const saved=JSON.parse(localStorage.getItem('nova.aj159.sequence'));if(valid(saved))macro=saved}catch{}
 function view(){
   return `<div class="bx-block"><div class="bx-hot aj-tool-tabs">${['底座屏幕','宏编辑','灵敏度换算','高级'].map((s,i)=>`<button data-tool="${i}" aria-pressed="${page===i}">${s}</button>`).join('')}</div></div><div id="aj-tool-body"></div>`
 }
 function mount(host,cfg,base,context){
   const body=host.querySelector('#aj-tool-body')
   const show=()=>{
     unmount()
     body.oninput=null
     host.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tool===page))
     ;[dock,sequence,convert,ajPlus.settings][page](body,cfg,base,context)
   }
   for(const btn of host.querySelectorAll('[data-tool]'))btn.onclick=()=>{page=+btn.dataset.tool;show()}
   show()
 }
 function drawFace(c,src){
   c.save();c.fillStyle='#071b26';c.fillRect(0,0,128,128)
   if(src.kind==='nova')ajPixels.nova(c)
   else if(src.frames){
     const t=performance.now()%src.duration
     const frame=src.frames.find(f=>t<f.end)||src.frames[0]
     c.drawImage(frame.canvas,0,0)
   }else if(src.image){
     crop(c,src.image,src.image.naturalWidth,src.image.naturalHeight)
   }else{
     const now=new Date(),clock=src.kind==='clock'
     const gradient=c.createLinearGradient(8,0,120,128)
     gradient.addColorStop(0,'#133747');gradient.addColorStop(.58,'#071820');gradient.addColorStop(1,'#0a2331')
     c.fillStyle=gradient;c.fillRect(0,0,128,128)
     // The second / active stage is encoded by the lit segments around the dial.
     c.lineCap='round'
     const progress=clock?(now.getSeconds()+1)/60:src.step/src.count
     const divisions=clock?60:50
     for(let i=0;i<divisions;i++){
       const a=(i*270/divisions+135)*Math.PI/180
       c.strokeStyle=i<Math.round(progress*divisions)?'#6dfee1':'#264858'
       c.lineWidth=i%5?1.5:2.25
       c.beginPath();c.moveTo(64+Math.cos(a)*58,64+Math.sin(a)*58)
       c.lineTo(64+Math.cos(a)*(i%5?56:53),64+Math.sin(a)*(i%5?56:53));c.stroke()
     }
     c.textAlign='center';c.fillStyle='#7af2de';c.font='bold 11px Segoe UI'
     c.fillText(clock?'N O V A':'D P I',64,36)
     c.fillStyle='#f3fffe';c.font='bold 32px Segoe UI'
     if(!clock&&src.x!==src.y){
       c.font='bold 18px Segoe UI'
       c.fillText('X  '+src.x,64,59);c.fillText('Y  '+src.y,64,80)
     }else c.fillText(clock?now.toTimeString().slice(0,5):src.x,64,75,96)
     c.fillStyle='#a7dcec';c.font='600 13px Segoe UI'
     c.fillText(clock?now.toLocaleDateString('en-US',{month:'short',day:'2-digit'}).toUpperCase():src.hz+' Hz',64,104)
   }
   c.restore()
 }
 function crop(c,img,w,h){
   const k=Math.max(128/w,128/h)
   c.drawImage(img,(128-w*k)/2,(128-h*k)/2,w*k,h*k)
 }
 async function decodeGif(file,active){
   const decoder=new ImageDecoder({data:await file.arrayBuffer(),type:'image/gif'})
   try{
     await decoder.tracks.ready
     const track=decoder.tracks.selectedTrack,frames=[]
     if(!track||track.frameCount>194)throw Error('GIF 最多 194 帧。')
     let duration=0
     for(let i=0;i<track.frameCount;i++){
       if(!active())throw Error()
       const {image}=await decoder.decode({frameIndex:i})
       try{
         if(image.displayWidth*image.displayHeight>4000000)throw Error()
         const canvas=document.createElement('canvas')
         canvas.width=canvas.height=128
         const ctx=canvas.getContext('2d',{willReadFrequently:true})
         ctx.fillStyle='#071b26';ctx.fillRect(0,0,128,128)
         crop(ctx,image,image.displayWidth,image.displayHeight)
         duration+=Math.max(20,(image.duration||100000)/1000)
         frames.push({canvas,end:duration})
       }finally{image.close()}
     }
     if(!frames.length)throw Error()
     return {kind:'image',frames,duration}
   }finally{decoder.close()}
 }
 function dock(body,cfg,base,context){
   body.innerHTML=`<div class="bx-block"><div class="drv-head"><h3>底座彩屏</h3><button id="aj-focus" aria-pressed="false" hidden>屏幕特写</button></div>
     <div class="aj-preview"><canvas width="128" height="128" aria-label="底座彩屏草稿，128 × 128 像素"></canvas>
       <div><button data-face="nova">NOVA 星环</button><button data-face="clock">本机时钟</button><button data-face="sensor">DPI 名片</button><button data-face="image">图片 / GIF</button></div></div>
     <input id="aj-image" hidden type="file" accept="image/jpeg,image/png,image/gif,image/webp">
     <div class="bx-hot"><button id="aj-pin">用于桌面预览</button><button id="aj-default">恢复充电图标</button></div>
     <div class="bx-hot"><button id="aj-png">导出 PNG · 128 × 128</button><button id="aj-return" data-do="wall" hidden>返回电脑桌</button></div>
     <small class="aj-note" role="status">以上仅预览。实体底座需在下方单独识别、确认。</small></div><div id="aj-console"></div>`
   const canvas=body.querySelector('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true}),input=body.querySelector('input')
   const text=body.querySelector('[role=status]')
   // Render vector faces once at 4x for the close-up. The editor, PNG and
   // desktop retain the 128 × 128 design. Media frames need no supersampling.
   const sharp=document.createElement('canvas')
   sharp.width=sharp.height=512
   const detail=sharp.getContext('2d')
   detail.scale(4,4)
   const sensor=()=>{
     const [x,y]=cfg.slots[cfg.active]
     return {kind:'sensor',x,y,hz:cfg.hz,step:cfg.active+1,count:cfg.slots.length}
   }
   let src=art?.kind==='sensor'?sensor():(art||{kind:'clock'}),live=true,timer,request=0
   const desk=()=>document.querySelector('#board').dataset.scene==='desk'&&window.NOVAConnections?.isConnected('aj159-apex')
   function updateReturn(){body.querySelector('#aj-return').hidden=!desk()}
   updateReturn()
   document.querySelector('#board').addEventListener('placementchange',updateReturn)
   body.querySelector('#aj-focus').onclick=()=>window.dispatchEvent(new Event('nova-aj-focus'))
   function tick(){
     clearTimeout(timer)
     if(!live)return
     if(!document.hidden&&editor()){
       if(preview.frame===sharp){
         drawFace(detail,src)
         ctx.imageSmoothingQuality='high';ctx.drawImage(sharp,0,0,128,128)
       }else drawFace(ctx,src)
       const ms=src.frames?.length>1?32:src.kind==='clock'?1000-Date.now()%1000:0
       if(ms)timer=setTimeout(tick,ms)
     }
     sync()
   }
   const consoleUI=ajPlus.console(body.querySelector('#aj-console'),context,canvas,()=>src,source=>{++request;art=src=source;refresh()})
   disposers.push(consoleUI.stop)
   function refresh(){
     consoleUI.change()
     for(const b of body.querySelectorAll('[data-face]'))b.setAttribute('aria-pressed',b.dataset.face===src.kind)
     preview={canvas,frame:['image','nova'].includes(src.kind)?canvas:sharp}
     tick()
   }
   for(const b of body.querySelectorAll('[data-face]'))b.onclick=()=>{
     ++request
     if(b.dataset.face==='image'){input.click();return}
     art=src=b.dataset.face==='sensor'?sensor():{kind:b.dataset.face};refresh()
     if(src.kind==='nova'){text.textContent='NOVA 星环 · 128 × 128 静态测试卡。';return}
     text.textContent=src.kind==='sensor'?'名片取自当前草稿。应用后，桌面保留这次的 DPI 和回报率。':'时钟随本机时间更新。应用后在模拟充电时亮屏。'
   }
   input.onchange=async()=>{
     const file=input.files[0],token=++request,valid=()=>live&&token===request
     input.value=''
     if(!file)return
     if(file.size>8388608||!['image/jpeg','image/png','image/gif','image/webp'].includes(file.type)){
       text.textContent='请选 8 MB 以内的 JPG、PNG、GIF 或 WebP。';return
     }
     if(file.type==='image/gif'&&window.ImageDecoder){
       try{
         const data=await decodeGif(file,valid)
         if(!valid())return
         art=src=data;refresh()
         text.textContent='已解析 '+data.frames.length+' 帧，可在模拟底座查看动画。'
       }catch(e){if(valid())text.textContent=e.message==='GIF 最多 194 帧。'?e.message:'无法解析动图，请缩小后重试。'}
       return
     }
     const url=URL.createObjectURL(file)
     try{
       const img=new Image();img.src=url;await img.decode()
       if(!valid())return
       if(img.naturalWidth*img.naturalHeight>16000000)throw Error()
       art=src={kind:'image',image:img};refresh()
       text.textContent=file.type==='image/gif'?'当前浏览器只支持 GIF 静帧。':'已居中裁切，可在本机桌面预览。'
     }catch{if(valid())text.textContent='无法解码或图片过大，请换一张图。'}
     finally{URL.revokeObjectURL(url)}
   }
   body.querySelector('#aj-pin').onclick=()=>{
     applied=src
     window.dispatchEvent(new Event('nova-aj-dock'))
     text.textContent=desk()?(document.querySelector('#chargingDock').dataset.state==='charging'?'已更新充电画面，返回电脑桌即可查看。':'已应用。返回电脑桌后右键底座，放上鼠标即可查看。'):'本页已应用。连接黑爵鼠标后，右键电脑桌上的底座即可查看。'
   }
   body.querySelector('#aj-default').onclick=()=>{
     ++request;applied=null;art=null;src={kind:'clock'};refresh()
     window.dispatchEvent(new Event('nova-aj-dock'))
     text.textContent='已恢复桌面充电图标。'
   }
   body.querySelector('#aj-png').onclick=()=>save('AJ159-128.png',canvas.toDataURL())
   refresh()
   document.addEventListener('visibilitychange',tick)
   window.addEventListener('nova-aj-tab',tick)
   disposers.push(()=>{
     live=false;clearTimeout(timer);preview=null
     document.removeEventListener('visibilitychange',tick)
     window.removeEventListener('nova-aj-tab',tick)
     document.querySelector('#board').removeEventListener('placementchange',updateReturn)
     queueMicrotask(sync)
   })
 }
 function paintDock(c,points){
   if(!applied)return false
   const [a,b,,d]=points
   c.save()
   c.setTransform((b[0]-a[0])/128,(b[1]-a[1])/128,(d[0]-a[0])/128,(d[1]-a[1])/128,a[0],a[1])
   drawFace(c,applied)
   c.restore()
   return true
 }
 function convert(body,cfg){
   const dpi=cfg.slots[cfg.active][0]
   body.innerHTML=`<div class="bx-block"><h3>保持相同的转向距离</h3>
     <div class="aj-fields"><label>原 DPI<input type="number" min="50" max="42000" value="${dpi}"></label>
     <label>原游戏灵敏度<input type="number" step="any" min="0" value="1"></label></div>
     <small class="aj-note">按原 DPI × 灵敏度 ÷ 新 DPI 换算。适用于同一游戏、相同视角与线性输入。分轴时按 X 轴计算。</small>
     <div class="aj-calc"></div></div>`
   const [old,sensitivity]=body.querySelectorAll('input'),output=body.querySelector('.aj-calc')
   const update=()=>{
     const a=+old.value,b=+sensitivity.value
     if(a<50||a>42000||b<=0||b>10000){output.textContent='请输入有效的 DPI 和正数灵敏度。';return}
     output.innerHTML=cfg.slots.map(([x],i)=>!x?'':`<div class="bx-item"><span>${i+1} 档　${x} DPI</span><strong>${+(a*b/x).toFixed(5)}</strong></div>`).join('')
   }
   old.oninput=sensitivity.oninput=update;update()
 }
 function valid(a){
   return Array.isArray(a)&&a.length<=32&&a.every(s=>s&&Number.isInteger(s.wait)&&s.wait>=0&&s.wait<=5000&&(s.hold===undefined||Number.isInteger(s.hold)&&s.hold>=1&&s.hold<=5000)&&
     (s.key==='move'?Number.isInteger(s.dx)&&Number.isInteger(s.dy)&&Math.abs(s.dx)<=127&&Math.abs(s.dy)<=127&&(s.dx||s.dy):AJ159.known(s.key)&&s.key!=='00000000'))
 }
 function sequence(body,cfg,base,context){
   let timer
   const stop=()=>clearTimeout(timer)
   disposers.push(stop)
   const opts=Object.entries(BX.usage).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')
   body.innerHTML=`<div class="bx-block"><h3>宏步骤 · 本地演练</h3>
    <div class="aj-fields"><label>修饰键<select id="aj-m">${Object.entries(AJ159.mods).map(([i,v])=>`<option value="${i}">${v}</option>`).join('')}</select></label>
    <label>按键<select id="aj-k">${opts}</select></label>
    <label>等待毫秒<input id="aj-w" type="number" value="100" min="0" max="5000" step="10"></label>
    <button class="bx-draft" id="aj-add">添加步骤</button></div>
    <div id="aj-steps"></div>
    <div class="bx-hot"><button id="aj-play">演练</button><button id="aj-stop">停止</button><button id="aj-store">保存</button></div>
    <div class="bx-hot"><button id="aj-seq-out">导出 JSON</button><button id="aj-seq-in">导入 JSON</button></div>
    <input type="file" hidden accept=".json">
    <small class="aj-note" role="status">演练仅高亮时间线，不发送系统按键。绑定到鼠标需下方单独确认。</small></div><div id="aj-macro-console"></div>`
   const steps=body.querySelector('#aj-steps'),note=body.querySelector('[role=status]')
   const el=id=>body.querySelector('#aj-'+id)
   const extra=ajPlus.macros(body,base,context,()=>macro,next=>{if(!valid(next))throw Error('步骤参数有误或超过 32 步。');macro=next;draw()})
   disposers.push(extra.stop)
   const draw=()=>{
     stop()
     extra.change()
     steps.innerHTML=macro.map((s,i)=>`<div class="bx-item"><span>${i+1}　${s.key==='move'?'位移 '+s.dx+' / '+s.dy:AJ159.caption(s.key)}<small>${s.key==='move'?'':'按住 '+(s.hold??20)+' ms · '}等待 ${s.wait} ms</small></span>
      <button data-up="${i}" ${i?'':'disabled'}>上移</button><button data-remove="${i}">移除</button></div>`).join('')
     el('play').disabled=!macro.length
   }
   steps.onclick=e=>{
     const {up,remove}=e.target.dataset
     if(remove!==undefined)macro.splice(+remove,1)
     if(+up>0){const i=+up;[macro[i],macro[i-1]]=[macro[i-1],macro[i]]}
     draw()
   }
   el('add').onclick=()=>{
     try{extra.add()}catch(e){note.textContent=e.message}
   }
   el('play').onclick=()=>{
     stop()
     let i=0
     const tick=()=>{
       for(const row of steps.children)row.classList.remove('playing')
       if(i===macro.length){note.textContent='演练结束，未发送按键。';return}
       const row=steps.children[i];row.classList.add('playing')
       note.textContent='第 '+(i+1)+' 步 · '+(macro[i].key==='move'?'位移':AJ159.caption(macro[i].key))
       timer=setTimeout(tick,Math.max(16,(macro[i].key==='move'?0:(macro[i].hold??20))+macro[i++].wait))
     }
     tick()
   }
   el('stop').onclick=()=>{draw();note.textContent='演练已停止。'}
   el('store').onclick=()=>{try{localStorage.setItem('nova.aj159.sequence',JSON.stringify(macro));note.textContent='已保存到本浏览器。'}catch{note.textContent='请改用导出。'}}
   el('seq-out').onclick=()=>save('AJ159-宏演练.json',{type:'NOVA-AJ159-timeline',steps:macro})
   const input=body.querySelector('[type=file]')
   el('seq-in').onclick=()=>input.click()
   input.onchange=async()=>{
     try{
       const f=input.files[0]
       if(!f||f.size>16384)throw Error()
       const obj=JSON.parse(await f.text())
       if(obj.type!=='NOVA-AJ159-timeline'||!valid(obj.steps))throw Error()
       if(!input.isConnected)return
       macro=obj.steps;draw();note.textContent='已导入演练步骤。'
     }catch{note.textContent='宏文件格式无效。'}
   }
   draw()
 }
 return {view,mount,unmount,measure,paintDock,summary,editor,openDock,get showDock(){return !!applied},get dockDelay(){return applied?.frames?.length>1?50:applied?.kind==='clock'?1000:0}}
})()
