/* A3 RGB. Separate local drafts for each transport. Only the native bridge can reach USB. */
const RosyDriver=(()=>{
 const keys=[], positions=new Map()
 function put(id,face,x,y,w=1,title=face){
   keys.push({id,face,x,y,w,title})
   positions.set(id,keys.at(-1))
 }
 const row=(y,spec)=>{
   let x=0
   for(const k of spec){
     const [id,face,w=1,title]=typeof k==='string' ? ['Key'+k,k] : k
     put(id,face,x,y,w,title)
     x+=w
   }
 }
 put('Escape','Esc',0,0)
 for(let i=0;i<12;i++)put('F'+(i+1),'F'+(i+1),1.25+i+.25*Math.floor(i/4),0)
 put('Delete','Del',14,0)
 row(1.2,[['Backquote','\u0060 ~'],...[...'1234567890'].map((d,i)=>['Digit'+d,d+' '+'!@#$%^&*()'[i],1,d]),['Minus','- _'],['Equal','= +'],['Backspace','Backspace',2]])
 row(2.2,[['Tab','Tab',1.5],...'QWERTYUIOP',['BracketLeft','[ {'],['BracketRight','] }'],['Backslash','\\ |',1.5]])
 row(3.2,[['CapsLock','Caps Lock',1.75],...'ASDFGHJKL',['Semicolon','; :'],['Quote',"' \""],['Enter','Enter',2.25]])
 row(4.2,[['ShiftLeft','Shift',2.25,'左 Shift'],...'ZXCVBNM',['Comma',', <'],['Period','. >'],['Slash','/ ?'],['ShiftRight','Shift',1.75,'右 Shift']])
 row(5.2,[['ControlLeft','Ctrl',1.25,'左 Ctrl'],['MetaLeft','Win',1.25],['AltLeft','Alt',1.25,'左 Alt'],['Space','—',6.25,'空格'],['AltRight','Alt',1,'右 Alt'],['Fn','Fn'],['ControlRight','Ctrl',1,'右 Ctrl']])
 const nav=15.31
 ;[['Home','Home'],['PageUp','PgUp'],['PageDown','PgDn']].forEach(([id,label],i)=>put(id,label,nav,i+1.2))
 put('ArrowUp','↑',nav-1,4.43)
 ;[['Left','←'],['Down','↓'],['Right','→']].forEach(([id,label],i)=>put('Arrow'+id,label,nav-2+i,5.43))
 if(keys.length!==81||positions.size!==81)throw Error('A3 layout')
 put('Dial','',nav,0,1,'按下旋钮')
 const slots=['蓝牙','2.4','有线']
 const channels=['bluetooth','radio','usb']
 const shortcut={copy:'复制',paste:'粘贴',cut:'剪切',undo:'撤销',redo:'重做',selectAll:'全选',save:'保存文件',find:'查找',screenshot:'截图',lock:'锁定屏幕'}
 const media={mute:'静音',play:'播放 / 暂停',prev:'上一曲',next:'下一曲',volUp:'音量 +',volDown:'音量 −'}
 const special={...shortcut,...media,disabled:'禁用'}
 const effects={solid:'常亮',breath:'呼吸',wave:'波浪',rainbow:'彩虹',react:'触发',off:'关闭'}
 const palette=['#ff465d','#ff9945','#ffdc8e','#52deb8','#57adff','#b78cff','#ffffff']
 const extra={End:'End',Insert:'Insert',PrintScreen:'PrtSc',ScrollLock:'Scroll Lock',Pause:'Pause'}
 const label=id=>positions.get(id)?.title||special[id]||extra[id]
 const basic=id=>id==='Dial'?'mute':id
 const defaults=()=>({map:{},effect:'solid',color:palette[0],brightness:54,speed:3,pixels:{},whole:'solid'})
 const keyIds=keys.slice(0,-1).map(k=>k.id)
 const colorOK=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)
 const storageKey='nova.driver.a3-rosy.v2.'
 const data={slot:0,profiles:slots.map(defaults)}
 const history=slots.map(()=>({past:[],future:[]}))
 function restoreProfile(raw){
   const p=defaults()
   if(!raw||typeof raw!=='object')return p
   if(typeof raw.effect==='string'&&(raw.effect==='custom'||Object.hasOwn(effects,raw.effect)))p.effect=raw.effect
   if(typeof raw.whole==='string'&&Object.hasOwn(effects,raw.whole))p.whole=raw.whole
   if(p.effect!=='custom')p.whole=p.effect
   if(colorOK(raw.color))p.color=raw.color.toLowerCase()
   if(Number.isInteger(raw.brightness)&&raw.brightness>=0&&raw.brightness<=100)p.brightness=raw.brightness
   if([1,2,3,4,5].includes(raw.speed))p.speed=raw.speed
   for(const [k,v] of Object.entries(raw.map||{})){
     if(positions.has(k)&&typeof v==='string'&&v!==basic(k)&&v!=='Dial'&&(positions.has(v)||Object.hasOwn(extra,v)||Object.hasOwn(special,v)))p.map[k]=v
   }
   for(const id of keyIds){
     const c=raw.pixels?.[id]
     if(colorOK(c)&&c!=='#000000')p.pixels[id]=c.toLowerCase()
   }
   return p
 }
 function read(){
   let old
   try{
     old=JSON.parse(localStorage.getItem('nova.driver.a3-rosy.v1'))
     const last=channels.indexOf(localStorage.getItem(storageKey+'last'))
     data.slot=last>=0?last:[0,1,2].includes(old?.slot)?old.slot:0
   }catch{}
   channels.forEach((name,i)=>{
     try{
       const raw=localStorage.getItem(storageKey+name)
       const legacy=old?.profiles?.[i]
       data.profiles[i]=restoreProfile(raw===null?legacy:JSON.parse(raw))
       // Leave v1 untouched for rollback. Each bank migrates only once.
       if(raw===null&&legacy)localStorage.setItem(storageKey+name,JSON.stringify(data.profiles[i]))
     }catch{}
   })
 }
 read()
 const zoneKeys={
   movement:['KeyW','KeyA','KeyS','KeyD'],
   arrows:['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'],
   fnrow:keyIds.filter(k=>/^F\d+$/.test(k)),
   digits:keyIds.filter(k=>k.startsWith('Digit')),
   letters:keyIds.filter(k=>k.startsWith('Key')),
   all:keyIds
 }
 const glyphs={
   brush:'M14 4l5-2 3 3-2 5-9 8-5-5 8-9z M5 14c-3 0-2 5-4 7 5 1 8 0 9-3',
   erase:'M2 13 13 2l9 9L12 21H9L2 14z M8 8l9 9 M10 21h12',
   redo:'M20 4v6h-6 M20 10a8.5 8.5 0 1 0-1.8 8.1',
   keys:'M2 5h20v14H2z M5 9h1m2 0h1m2 0h1m2 0h1m2 0h1 M5 12h1m2 0h1m2 0h1m2 0h1m2 0h1M8 15h8',
   sun:'M9 18h6m-5 3h4M8 15a7 7 0 1 1 8 0l-1 1H9z',
   copy:'M9 8h11v13H9z M5 16H3V3h11v2',
   paste:'M8 6H5v15h14V6h-3M9 3h6v5H9z M9 12h6M9 16h4',
   undo:'M4 4v6h6 M4 10a8.5 8.5 0 1 1 1.8 8.1',
   mute:'M4 9h4l5-5v16l-5-5H4z M17 9l5 6m0-6-5 6',
   play:'M4 5l9 7-9 7z M16 5v14M20 5v14',
   disabled:'M5 5l14 14 M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0',
   target:'M3 3l5 17 3-7 7-3L3 3z M13 13l7 7',
   test:'M2 12h5l3-8 4 16 3-8h5',
   check:'M4 12l5 5L20 6'
 }
 const symbol=k=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`
 const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const options=ids=>ids.map(id=>`<option value="${id}">${safe(label(id))}</option>`).join('')
 function cap(k){
   const {id,x,y,w,face,title}=k
   const props=`left:${(x+.51)*100/17.33}%;top:${(y+.65)*100/7.76}%;width:${(w-.058)*100/17.33}%;height:${.942*100/7.76}%;--phase:${(x+.22*y)/16.45}`
   const cls=['Escape','Enter','Space'].includes(id)?'red':id==='Dial'?'dial':''
   return `<button data-keycode="${id}" title="${safe(title)}" class="cap ${cls} ${face.length>=4?'small':''}" style="${props}"><span>${safe(face)}</span></button>`
 }

 function install(work){
   const one=sel=>work.querySelector(sel)
   const all=sel=>[...work.querySelectorAll(sel)]
   const panel=one('.settingsTab')
   const surface=document.createElement('section')
   surface.className='keyStage'
   surface.hidden=true
   surface.setAttribute('aria-label','键盘驱动预览')
   work.insertBefore(surface,one('.info'))
   surface.innerHTML=`
     <div class="keyTop"><div>${symbol('keys')}<strong>键位预览</strong><button class="returnLink" hidden></button></div>
       <div role="group" aria-label="按连接方式编辑方案" class="slotSet">${slots.map((n,i)=>`<button data-slot="${i}" data-channel="${channels[i]}">${n}</button>`).join('')}</div>
     </div>
     <div class="keyDesk">
       <div class="a3board" role="group" aria-label="A3 瑰奇键位图">${keys.map(cap).join('')}</div>
     </div>
     <div class="keyStatus">
       <div class="kdFeedback"><b aria-live="polite"></b><span></span></div>
       <div class="paintTools" role="group" aria-label="逐键绘制工具" hidden>
         <button data-paint="brush" aria-label="画笔" title="画笔"><i></i>画笔</button>
         <button data-paint="erase" aria-label="擦除" title="擦除">${symbol('erase')}擦除</button>
         <button data-paint="undo" title="撤销上一步" aria-label="撤销灯光">${symbol('undo')}</button>
         <button data-paint="redo" title="重做" aria-label="重做灯光">${symbol('redo')}</button>
       </div>
       <button class="testKey" aria-pressed="false">${symbol('test')}<span>按键测试</span></button>
     </div>`
   panel.classList.add('driverPanel')
   panel.innerHTML=`
    <div class="driverModes" role="group" aria-label="驱动功能"><button data-mode="map">${symbol('keys')}按键映射</button><button data-mode="led">${symbol('sun')}灯光效果</button></div>
    <div class="mapping">
     <div class="dLabel">当前按键<button class="revertKey">恢复本键</button></div>
     <div class="keyRoute"><strong></strong>${icon('arrow')}<b></b></div>
     <div class="dLabel"><label for="kdAction">映射到</label><button class="targetKey">${symbol('target')}<span>在键盘上选</span></button></div>
     <select id="kdAction" aria-label="选择映射功能">
       <optgroup label="键盘按键">${options(keyIds)}${options(Object.keys(extra))}</optgroup>
       <optgroup label="快捷操作">${options(Object.keys(shortcut))}</optgroup>
       <optgroup label="媒体控制">${options(Object.keys(media))}</optgroup>
       <option value="disabled">禁用</option>
     </select>
     <div class="dLabel">快捷分配</div>
     <div class="quickGrid">${['copy','paste','undo','mute','play','disabled'].map(id=>`<button data-assign="${id}">${symbol(id)}${special[id]}</button>`).join('')}</div>
     <div class="copyLamp copyMap"><span>复制按键到</span><div></div></div>
    </div>
    <div class="ledControls" hidden>
     <div class="lightType" role="group" aria-label="灯光范围"><button data-light-type="whole">整板灯效</button><button data-light-type="custom">${symbol('brush')}逐键自定义</button></div>
     <div class="wholeControls">
       <div class="dLabel">背光模式</div>
       <div class="effectGrid">${Object.entries(effects).map(([id,n])=>`<button data-effect="${id}">${n}</button>`).join('')}</div>
     </div>
     <div class="dLabel"><label for="kdColor" class="colorTitle">灯光颜色</label><output for="kdColor"></output>
       <label class="hexColor" hidden><i></i><input id="kdHex" autocomplete="off" spellcheck="false" aria-label="六位十六进制颜色" maxlength="7"></label></div>
     <div class="swatches">${palette.map(c=>`<button data-swatch="${c}" style="--swatch:${c}" title="${c}" aria-label="灯光色 ${c}"></button>`).join('')}<label class="mix" title="自定义颜色">＋<input id="kdColor" aria-label="自定义颜色" type="color"></label></div>
     <div class="pixelGroups" hidden>
       <div class="dLabel"><span>分区上色</span><button class="a3Preset" data-paint="zones" title="蓝色 WASD、橙色方向键、紫色 F 区和低亮白色底光，可撤销"><i aria-hidden="true"></i>分区预设</button><button data-paint="clear">清空灯光</button></div>
       <div class="effectGrid zones">${Object.entries({movement:'WASD',arrows:'方向键',fnrow:'F1–F12',digits:'数字行',letters:'字母区',all:'填满全键'}).map(([id,n])=>`<button data-zone="${id}">${n}</button>`).join('')}</div>
     </div>
     ${[['brightness','亮度',0,100],['speed','速度',1,5]].map(([id,title,min,max])=>`<div class="sliderBlock"><div class="dLabel"><label for="kd-${id}">${title}</label><output for="kd-${id}"></output></div><input class="dRange" id="kd-${id}" type="range" min="${min}" max="${max}" step="1"></div>`).join('')}
     <div class="copyLamp"><span>复制灯光到</span><div></div></div>
    </div>
    <div class="driverFoot">
     <div><span class="saveNote" role="status">本地方案</span><button class="resetSlot">重置方案</button></div>
     <p>选择目标后先预览。</p>
     <div class="confirmReset" hidden><span></span><button class="cancelReset">取消</button><button class="acceptReset">确认</button></div>
    </div>`
   let mode='map',selected='Escape',picking=false,testing=false
   const board=one('.a3board')
   const caps=new Map(all('.cap').map(b=>[b.dataset.keycode,b]))
   const p=()=>data.profiles[data.slot]
   const current=k=>p().map[k]||basic(k)
   const text=(s,v)=>{one(s).textContent=v}
   const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on))
   const chosen=(sel,key,id)=>all(sel).forEach(b=>pressed(b,b.dataset[key]===id))
   function note(a,b){
     text('.kdFeedback b',a)
     text('.kdFeedback span',b)
   }
   let connected=-1,eraser=false,stroke=null,copyTarget=-1
   const drawing=()=>mode==='led'&&p().effect==='custom'
   function storeBank(i){
     try{
       localStorage.setItem(storageKey+channels[i],JSON.stringify(data.profiles[i]))
       text('.saveNote','方案已存本机')
     }catch{ text('.saveNote','仅本次有效') }
   }
   function rememberSlot(){
     try{localStorage.setItem(storageKey+'last',channels[data.slot])}catch{}
   }
   function save(){storeBank(data.slot);rememberSlot()}
   function showSlots(){
     chosen('[data-slot]','slot',String(data.slot))
     for(const b of all('[data-slot]')){
       const i=Number(b.dataset.slot),current=i===connected
       b.dataset.detected=current?(i===1?'receiver':'online'):''
       if(current)b.setAttribute('aria-current','true')
       else b.removeAttribute('aria-current')
       b.title=slots[i]+(current?(i===1?' · 检测到接收器，键盘在线状态未知':' · 当前连接'):' · 预览并编辑方案')
     }
     const follow=one('.returnLink')
     follow.hidden=connected<0||connected===data.slot
     if(!follow.hidden)follow.textContent='返回'+slots[connected]
     text('.keyTop strong',mode==='map'?'键位预览':'灯光预览')
     surface.dataset.profile=channels[data.slot]
     surface.dataset.preview=String(connected!==data.slot)
   }
   function selectSlot(i){
     if(!channels[i])return
     if(document.activeElement===hex)hex.blur()
     finishStroke()
     data.slot=i;rememberSlot()
     eraser=testing=picking=false
     copyTarget=-1
     render()
     const pane=one('.a3Editor')
     if(pane)pane.scrollTop=0
   }
   function followLink(via){
     const i=channels.indexOf(via)
     if(i===connected)return
     connected=i
     if(i>=0)selectSlot(i)
     else {finishStroke();render()}
   }
   function drawKeys(){
     const custom=p().effect==='custom',busy=drawing()
     for(const [id,b] of caps){
       const c=custom?p().pixels[id]:null
       b.classList.toggle('tinted',!!c)
       if(c)b.style.setProperty('--pixel',c)
       else b.style.removeProperty('--pixel')
       if(busy){
         const title=label(id)+(id==='Dial'?' · 旋钮不支持逐键灯光':c?' · '+c.toUpperCase():' · 熄灭')
         b.title=title;b.setAttribute('aria-label',title)
       }
     }
     board.classList.toggle('paintMode',busy)
     board.classList.toggle('eraseMode',busy&&eraser)
     one('.paintTools').hidden=!busy
     one('.testKey').hidden=busy
     one('.paintTools i').style.background=p().color
     pressed(one('[data-paint=brush]'),!eraser)
     pressed(one('[data-paint=erase]'),eraser)
     one('[data-paint=undo]').disabled=!history[data.slot].past.length
     one('[data-paint=redo]').disabled=!history[data.slot].future.length
     one('[data-paint=clear]').disabled=!Object.keys(p().pixels).length
     text('.pixelGroups .dLabel span',eraser?'分区擦除':'分区上色')
     text('[data-zone=all]',eraser?'全部擦除':'填满全键')
   }
   function record(before,brightness=p().brightness){

     const h=history[data.slot]
     if(brightness===p().brightness&&JSON.stringify(before)===JSON.stringify(p().pixels))return
     h.past.push({pixels:before,brightness:brightness===p().brightness?null:brightness})
     if(h.past.length>50)h.past.shift()
     h.future=[]
     save()
   }
   function applyPaint(ids,erase=eraser){
     const before={...p().pixels}
     for(const id of ids){
       if(!keyIds.includes(id))continue
       if(erase||p().color==='#000000')delete p().pixels[id]
       else p().pixels[id]=p().color
     }
     record(before);drawKeys();hint()
   }
   function paintTool(cmd){
     const h=history[data.slot]
     if(cmd==='zones'){
       const before={...p().pixels},level=p().brightness
       const colors=Object.fromEntries(keyIds.map(k=>[k,'#282828']))
       for(const [name,tone] of [['movement','#005aff'],['arrows','#ff7800'],['fnrow','#9600ff']]){
         for(const id of zoneKeys[name])colors[id]=tone
       }
       p().pixels=colors;p().brightness=80;eraser=false
       record(before,level);renderLights();hint();return
     }
     if(cmd==='clear')return applyPaint(keyIds,true)
     if(cmd==='undo'||cmd==='redo'){
       const [src,dst]=cmd==='undo'?[h.past,h.future]:[h.future,h.past]
       if(!src.length)return
       const previous=src.pop()
       dst.push({pixels:p().pixels,brightness:previous.brightness===null?null:p().brightness})
       p().pixels=previous.pixels
       if(previous.brightness!==null)p().brightness=previous.brightness
       save();renderLights()
     }else eraser=cmd==='erase'
     drawKeys();hint()
   }
   function dab(b){
     const id=b?.dataset.keycode
     if(!id||!caps.has(id)||id==='Dial'||stroke.seen.has(id))return
     stroke.seen.add(id)
     if(eraser||p().color==='#000000')delete p().pixels[id]
     else p().pixels[id]=p().color
     b.classList.toggle('tinted',!!p().pixels[id])
     b.style.setProperty('--pixel',p().pixels[id]||'transparent')
   }
   function finishStroke(){
     if(!stroke)return
     const s=stroke;stroke=null
     if(board.hasPointerCapture(s.pointer))board.releasePointerCapture(s.pointer)
     record(s.before);drawKeys();hint()
   }
   board.addEventListener('pointerdown',e=>{
     if(!drawing()||stroke||!e.isPrimary||e.button!==0)return
     const b=e.target.closest('.cap')
     if(!b||b.dataset.keycode==='Dial')return
     if(document.activeElement===hex)hex.blur()
     e.preventDefault()
     board.setPointerCapture(e.pointerId)
     stroke={pointer:e.pointerId,before:{...p().pixels},seen:new Set(),x:e.clientX,y:e.clientY}
     dab(b)
   })
   board.addEventListener('pointermove',e=>{
     if(!stroke||e.pointerId!==stroke.pointer)return
     const dx=e.clientX-stroke.x,dy=e.clientY-stroke.y
     const steps=Math.min(160,Math.max(1,Math.ceil(Math.hypot(dx,dy)/8)))
     for(let i=1;i<=steps;i++){
       const el=document.elementFromPoint(stroke.x+dx*i/steps,stroke.y+dy*i/steps)
       if(board.contains(el))dab(el?.closest('.cap'))
     }
     stroke.x=e.clientX;stroke.y=e.clientY
   })
   for(const event of ['pointerup','lostpointercapture','pointercancel'])board.addEventListener(event,e=>{
     if(stroke?.pointer===e.pointerId)finishStroke()
   })
   board.addEventListener('contextmenu',e=>{
     if(!drawing())return
     e.preventDefault()
     const b=e.target.closest('.cap')
     if(b)applyPaint([b.dataset.keycode],true)
   })
   const hex=one('#kdHex')
   function commitHex(){
     let c=hex.value.trim().toLowerCase()
     if(!c.startsWith('#'))c='#'+c
     if(/^#[a-f0-9]{3}$/.test(c))c='#'+[...c.slice(1)].map(x=>x+x).join('')
     if(colorOK(c)){eraser=false;adjust('color',c)}
     else{hex.value=p().color.toUpperCase();note('颜色未更改','请输入六位色值，例如 #57ADFF')}
   }
   hex.onchange=commitHex
   hex.onkeydown=e=>{
     if(e.key==='Enter'){e.preventDefault();hex.blur()}
     if(e.key==='Escape'){e.stopPropagation();e.preventDefault();hex.value=p().color.toUpperCase();hex.blur()}
   }
   hex.onfocus=()=>hex.select()
   function renderBoard(){
     for(const [id,el] of caps){
       const assigned=current(id), changed=!!p().map[id]
       const desc=label(id)+(changed||id==='Dial'?' → '+label(assigned):'')
       el.title=desc
       el.setAttribute('aria-label',desc)
       el.classList.toggle('mapped',changed&&mode==='map')
       pressed(el,mode==='map'&&selected===id&&!testing)
     }
     board.classList.toggle('testMode',testing)
     board.classList.toggle('pickMode',picking)
     pressed(one('.testKey'),testing)
     text('.testKey span',testing?'结束测试':'按键测试')
   }
   function renderMapping(){
     const to=current(selected)
     text('.keyRoute strong',label(selected))
     text('.keyRoute b',label(to))
     one('.keyRoute').classList.toggle('edited',!!p().map[selected])
     one('#kdAction').value=to
     one('.revertKey').disabled=!p().map[selected]
     pressed(one('.targetKey'),picking)
     text('.targetKey span',picking?'取消选取':'在键盘上选')
     chosen('[data-assign]','assign',to)
   }
   function renderLights(){
     const {effect,color,brightness,speed}=p()
     const off=effect==='off',rainbow=effect==='rainbow',custom=effect==='custom'
     board.dataset.fx=effect
     board.style.setProperty('--light',custom?'transparent':color)
     board.style.setProperty('--power',off?0:brightness/100)
     board.style.setProperty('--period',[0,6,4,2.8,1.9,1.1][speed]+'s')
     chosen('[data-effect]','effect',effect)
     chosen('[data-light-type]','lightType',custom?'custom':'whole')
     one('.wholeControls').hidden=custom
     one('.pixelGroups').hidden=!custom
     one('.hexColor').hidden=!custom
     one('output[for=kdColor]').hidden=custom
     text('.colorTitle',custom?'画笔颜色':'灯光颜色')
     if(document.activeElement!==hex)hex.value=color.toUpperCase()
     one('.hexColor i').style.background=color
     chosen('[data-swatch]','swatch',color)
     one('#kdColor').value=color
     text('output[for=kdColor]',off?'已关闭':rainbow?'自动变色':color.toUpperCase())
     all('.swatches button, .swatches input').forEach(el=>el.disabled=off||rainbow)
     one('.swatches').classList.toggle('inactive',off||rainbow)
     for(const k of ['brightness','speed']){
       const input=one('#kd-'+k)
       input.value=p()[k]
       input.style.setProperty('--amount',100*(p()[k]-Number(input.min))/(Number(input.max)-Number(input.min))+'%')
       input.disabled=off||(k==='speed'&&(effect==='solid'||custom))
       input.closest('.sliderBlock').hidden=input.disabled
       text('output[for=kd-'+k+']',input.disabled?'—':k==='brightness'?brightness+'%':speed+' / 5')
     }
     drawKeys()
   }
   function hint(){
     if(testing)return note('测试中','点选屏幕按键，或在测试按钮聚焦时按字母键')
     if(picking)return note('为 '+label(selected)+' 选取目标','点选键位图上的另一个键')
     if(drawing()){
       const count=Object.keys(p().pixels).length
       return note(slots[data.slot]+' · '+count+' / 81 键已上色',!p().brightness?'亮度为零，调高后可看到颜色':eraser?'点按或拖过键帽擦除灯光':'点按或拖动上色，右键擦除')
     }
     if(mode==='led')return note('背光 · '+effects[p().effect],p().effect==='react'?'点按键帽，预览触发灯效':'实时预览当前方案的键盘背光')
     const count=Object.keys(p().map).length
     note(count?'已修改 '+count+' 键':'选择按键',count?'带红点的键已改动，点选可编辑':'点选键帽或旋钮，再指定功能')
   }
   function render(){
     showSlots()
     copyTarget=-1
     for(const b of all('[data-copy-light],[data-copy-map]'))b.hidden=Number(b.dataset.copyLight??b.dataset.copyMap)===data.slot
     chosen('[data-mode]','mode',mode)
     one('.mapping').hidden=mode!=='map'
     one('.ledControls').hidden=mode!=='led'
     one('.confirmReset').hidden=true
     renderBoard();renderMapping();renderLights();hint()
   }

   function cancel(){
     const changing=testing||picking||!one('.confirmReset').hidden
     testing=picking=false
     if(changing)render()
     return changing
   }
   function assign(id){
     if(id==='Dial')id='mute'
     if(id===basic(selected))delete p().map[selected]
     else p().map[selected]=id
     testing=picking=false
     save();render()
     note(label(selected)+' → '+label(id),id===basic(selected)?'已恢复默认功能':'映射已更新，可用按键测试验证')
   }
   function pulse(id){
     const button=caps.get(id)
     button.classList.remove('fired')
     void button.offsetWidth
     button.classList.add('fired')
   }
   function tryKey(id){
     pulse(id)
     note(label(id)+' → '+label(current(id)),current(id)==='disabled'?'此按键已禁用':'模拟输出 · '+slots[data.slot]+'方案')
   }
   for(const [i,name] of slots.entries()){
      const b=document.createElement('button')
      b.dataset.copyLight=i;b.textContent=name;b.title='复制灯光到'+name+'方案'
      one('.ledControls .copyLamp div').append(b)
      const k=document.createElement('button')
      k.dataset.copyMap=i;k.textContent=name;k.title='复制按键到'+name+'方案'
      one('.copyMap div').append(k)
   }
   function ask(copy=-1){
     render();copyTarget=copy
     const box=one('.confirmReset')
     box.hidden=false
     text('.confirmReset span',copy<0?'重置「'+slots[data.slot]+'」方案？':'覆盖「'+slots[copy]+'」的'+(mode==='map'?'按键':'灯光')+'？')
     one('.cancelReset').focus({preventScroll:true})
     box.scrollIntoView({block:'nearest'})
   }
   function copyLamp(target){
     const {map,...light}=p()
     data.profiles[target]={...structuredClone(light),map:data.profiles[target].map}
     history[target]={past:[],future:[]}
     storeBank(target)
   }
   const test=one('.testKey')
   // Only this focused test control accepts physical letter keys. Never collect text.
   test.addEventListener('keydown',e=>{
     if(!testing||e.ctrlKey||e.altKey||e.metaKey||!/^Key[A-Z]$/.test(e.code))return
     e.preventDefault();e.stopPropagation()
     if(!e.repeat)tryKey(e.code)
   })
   work.addEventListener('click',e=>{
     const b=e.target.closest('button')
     if(!b||b.disabled||!(panel.contains(b)||surface.contains(b)))return
     if(b.closest('.a3Actions,.a3Monitor'))return
     const {keycode,mode:m,slot,effect,assign:action,swatch,paint,zone,lightType,copyLight}=b.dataset
     if(slot!==undefined||b.matches('.returnLink'))return selectSlot(slot!==undefined?Number(slot):connected)
     if(copyLight!==undefined||b.dataset.copyMap!==undefined)return ask(Number(copyLight??b.dataset.copyMap))
     if(lightType){
        testing=picking=eraser=false
        p().effect=lightType==='custom'?'custom':p().whole
        save();render();return
     }
     if(paint||zone){
        one('.confirmReset').hidden=true
        if(zone)applyPaint(zoneKeys[zone])
        else paintTool(paint)
        return
     }
     if(keycode){
       if(drawing()){
         if(keycode==='Dial')note('旋钮不支持单独调光','其余 81 个按键可以分别设置颜色')
         else if(e.detail===0)applyPaint([keycode])
         return
       }
       if(testing){
         tryKey(keycode);test.focus({preventScroll:true});return
       }
       if(picking){assign(keycode);return}
       pulse(keycode)
       if(mode==='led')return
       selected=keycode;render();return
     }
     if(action){assign(action);return}
     if(b.matches('.revertKey')){assign(basic(selected));return}
     if(b===test){
       testing=!testing;picking=false
       if(testing)test.focus({preventScroll:true})
     }else if(b.matches('.targetKey')){
       picking=!picking;testing=false
     }else{
       testing=picking=false
       if(m){mode=m}
       if(effect){p().effect=p().whole=effect;save()}
       if(swatch){eraser=false;p().color=swatch;save()}
       if(b.matches('.resetSlot'))return ask()
       if(b.matches('.acceptReset')){
         if(copyTarget>=0){
           const to=copyTarget
           if(mode==='map'){
             data.profiles[to].map={...p().map}
             storeBank(to);render()
             note('已复制到'+slots[to]+'方案','只更新本机按键，目标灯光不变')
             return
           }
           copyLamp(to);render()
           note('已复制到'+slots[to]+'方案','只更新了灯光，目标方案的按键不变')
           return
         }
         data.profiles[data.slot]=defaults();history[data.slot]={past:[],future:[]};eraser=false;save()
       }
       if(b.matches('.cancelReset,.acceptReset'))one('.resetSlot').focus({preventScroll:true})
     }
     render()
     if(mode==='led'&&p().effect==='react')pulse(selected)
   })
   one('#kdAction').onchange=e=>assign(e.target.value)
   function adjust(k,v){
     p()[k]=v
     one('.confirmReset').hidden=true
     if(k==='color')eraser=false
     save();renderLights();hint()
     if(p().effect==='react')pulse(selected)
   }
   one('#kdColor').oninput=e=>adjust('color',e.target.value)
   for(const name of ['brightness','speed'])one('#kd-'+name).oninput=e=>adjust(name,Number(e.target.value))
   function importFrame(colors){
     if(!drawing()||data.slot!==2||connected!==2||!colors)return false
     const pixels=restoreProfile({pixels:colors}).pixels
     if(!Object.keys(pixels).length||Object.keys(pixels).length!==Object.keys(colors).length)return false
     finishStroke()
     const before=p().pixels,brightness=p().brightness
     eraser=false;p().pixels=pixels;p().brightness=100
     record(before,brightness);render()
     note('已导入 '+Object.keys(pixels).length+' 键 · 可撤销','仅保存在有线方案，点击「应用到键盘」才会控灯')
     return true
   }
   if(!window.NOVAConnections.live){
     const links=window.NOVAConnections.snapshot().find(row=>row.id==='a3-rosy')?.transport
     const simulated=channels.indexOf(links?.at(-1))
     if(simulated>=0)selectSlot(simulated)
   }
   A3RPanel.attach(work,()=>({...p(),mode,slot:data.slot,channel:channels[data.slot],selected}),followLink,importFrame,keys.slice(0,-1))
   work.driver={
     activate(active){
       finishStroke()
       surface.hidden=!active
       queueMicrotask(A3RPanel.update)
       testing=picking=false
       if(active){
         one('.overview').open=false
         render()
         panel.scrollTop=0
         if(one('.a3Editor'))one('.a3Editor').scrollTop=0
       }
     },cancel
   }
 }
 return {install}
})()
