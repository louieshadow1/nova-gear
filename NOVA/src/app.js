const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const icons={box:'M12 2 2.5 7.2v10L12 22l9.5-4.8v-10L12 2Z M3 7.3l9 4.8 9-4.8 M12 12v10 M7 4.8l9.5 5',
 layers:'m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
 arrow:'M5 12h14m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',open:'M5 19 19 5M5 5h14v14',close:'M5 5l14 14M5 19 19 5',
 spin:'M19 9a8 8 0 1 0 0 6M19 4v5h-5',reset:'M5 8a8 8 0 1 1-1 7M5 3v5h5',
 light:'M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',expand:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
 pause:'M8 5v14M16 5v14',check:'M5 12l4 4L19 6',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 display:'M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 21h8M12 18v3M8 13l3-3 2 2 3-4',
 mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
 keyboard:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8'}
function icon(id){return `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[id]||icons.box}"/></svg>`}
const products=DevicePacks.catalog([])
const main=$('#app'),modal=$('#modal')
const img=(p,key)=>p.pack?p.preview:NOVA.files[p.assets[key]]
const asset=(p,key)=>`<img src="${img(p,key)}" alt="${Atelier.escape(p.name)}">`
const nums=i=>String(i).padStart(2,'0')
let current=products[0],control=null,version=0,view='wall'
const settings=structuredClone(NOVA.config.profiles)
for(const p of products){
 const s=settings[p.id]??={light:0,speed:1}
 try{const val=JSON.parse(localStorage.getItem('nova.view.'+p.id))
   if(Number.isInteger(val?.light)&&p.lights[val.light])s.light=val.light
   if([.5,1,1.5].includes(val?.speed))s.speed=val.speed
 }catch{}
}
function remember(){try{localStorage.setItem('nova.view.'+current.id,JSON.stringify(settings[current.id]))}catch{}}
$('#assetsButton').innerHTML=icon('layers')+'<span>资产端</span><b>'+nums(products.length)+'</b>'
const sheet=$('#exhibit')
M800.init(products.find(p=>p.id==='m800-pro'))
// Camera-matched seats and Windows auto-binding stay limited to supported hardware.
const placement=installWall($('#board'),DevicePacks.builtins)
const simButton=$('#simulate')
function displayConnection(){
 simButton.hidden=!!current.showcase
 if(simButton.hidden)return
 if(!current.pack){novaLab.transport();M800.status()}
 const active=placement.isConnected(current.id)
 if(placement.live){
   const device=placement.snapshot().find(s=>s.id===current.id)
   simButton.textContent=active?'断开回墙':device?.paused?'重新上桌':device?.lost?'已掉线':'设备连接'
   simButton.title=active?'仅移回装备墙，保留 Windows 连接与绑定':device?.paused?'恢复在 NOVA 桌面显示':device?.lost?'设备已回墙，点击查看连接':'管理 Windows 已识别的设备'
   simButton.setAttribute('aria-pressed',String(active))
   return
 }
 simButton.textContent=active?'模拟掉线':'模拟连接'
 simButton.title=active?'模拟所有通道丢失，移回原挂钩':'移至桌面，仅模拟连接'
 simButton.setAttribute('aria-pressed',String(active))
}
$('#board').addEventListener('placementchange',displayConnection)
$('#board').addEventListener('devicearrival',()=>{if(sheet.open&&!current.pack&&!current.showcase&&!$('#lab-driver,.driving,.nk-active'))entry('wall')})
const {sync:syncCatalog,...publicPlacement}=placement
window.NOVAConnections=Object.freeze(publicPlacement)
function editDock(){entry('lab',products.find(p=>p.id==='aj159-apex'),true)}
$('#board').addEventListener('nova-edit-dock',editDock)
function entry(v,p,openDock=false){
 if((novaLab.busy||ajLab.busy)&&$('#lab-driver'))return
 M800.leave()
 ajLab.leave()
 A3RPanel.leave()
 NautilusDriver.leave()
 basilisk.stop()
 modal.close()
 Atelier.leave();NovaViewer.leave();control=null;version++
 if(p)current=p
 view=v
 document.body.classList.remove('locked')
 document.title=(v==='wall'?($('#board').dataset.scene==='desk'?'电脑桌':'装备墙'):current.name+' · '+(v==='lab'?'配置实验室':'可视化前台'))+' · NOVA GEAR'
 if(v==='wall'){
   sheet.close();main.replaceChildren()
   return
 }
 sheet.classList.toggle('isLab',v==='lab')
 sheet.dataset.device=current.id
 WebDrivers.select(current)
 displayConnection()
 sheet.setAttribute('aria-label',current.name+' 展示页')
 for(const [selector,tab] of [['#front','detail'],['#lab','lab']]){
   const btn=$(selector)
   btn.classList.toggle('active',v===tab)
   btn.setAttribute('aria-pressed',String(v===tab))
 }
 if(!sheet.open)sheet.showModal()
 if(current.pack)Atelier.exhibit(main,current,v)
 else if(v==='detail')detail(current)
 else if(v==='lab')lab(current,openDock)
 sheet.scrollTop=0
 if(openDock&&matchMedia('(max-width:900px)').matches)$('.model')?.scrollIntoView({block:'start'})
}
sheet.addEventListener('cancel',e=>{e.preventDefault();entry('wall')})
sheet.addEventListener('click',e=>{
 if(e.target!==sheet||$('.large'))return
 const r=sheet.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)entry('wall')
})
const specs=(p,n=6)=>`<dl>${p.specs.slice(0,n).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`
const closeBtn=`<button class="square close" data-do="close" aria-label="关闭">${icon('close')}</button>`
function detail(p){
 if(p.id==='m800-pro')return M800.draw(p)
 if(p.id==='basilisk-x')return basilisk.draw(p)
 main.innerHTML=`<section class="detail">
 <div class="detailgrid"><div class="album"><div class="bigpic">${asset(p,'hero')}${p.showcase?Mchose.zoomPhoto:''}</div>
 <div class="reel">${(p.gallery||['hero','exploded','detail']).map((key,i)=>`<button data-do="photo" data-key="${key}" aria-pressed="${!i}">${asset(p,key)}${p.views[i]}</button>`).join('')}</div></div>
 <div class="brief"><div class="overline">${p.brand}　 /　${p.model}</div><h1>${p.name}</h1><p>${p.desc}</p>
 <div class="features">${p.features.map(s=>`<span>${s}</span>`).join('')}</div>
 ${specs(p)}${p.id==='aj159-apex'?`<div class="aj-actions"><button class="primary btn" data-do="lab">${icon('box')}配置实验室</button>
 <button class="btn" data-do="edit-dock">${icon('display')}底座彩屏</button></div>`:`<button class="primary btn wide" data-do="lab">${icon('box')}进入配置实验室 ${icon('arrow')}</button>`}
 <p class="fine">按参考资料重建。内部结构与拆解路径为展示示意。</p></div></div></section>`
}
function assets(){
 basilisk.stop()
 modal.className='drawer';modal.setAttribute('aria-label','设备资产')
 modal.innerHTML=`${closeBtn}<div class="overline">NOVA GEAR</div><h2>设备资产</h2>
 ${products.map(p=>`<button data-do="detail" class="inventory" data-id="${p.id}">${asset(p,'thumb')}<span><strong>${Atelier.escape(p.name)}</strong><small>${p.pack?'我的墙 · '+Atelier.state(p):'GLB · '+p.parts.length+' '+p.unit+'部件 · '+(p.id==='basilisk-x'?bxArt.media.length:p.id==='m800-pro'?5:p.views.length)+' 个视图'}</small></span>${icon('arrow')}</button>`).join('')}
 <p class="fine">模型、图片和部件说明已内置，可离线查看。鹦鹉螺和多彩 M800PRO 方案仅在本机预览。Windows 联动版可配置有线 A3R。巴蛇 X 和 AJ159 APEX 可读取板载设置，确认后才写入。</p>`
 modal.showModal()
}
const square=(type,title,ico=type)=>`<button data-do="${type}" title="${title}" aria-label="${title}" class="square">${icon(ico)}</button>`
function partsPanel(p,s){
 const rosy=p.id==='a3-rosy',title=rosy?'键盘驱动':'设备信息'
 const info=rosy?'':p.showcase?`<div class="catalog-specs">${specs(p)}<p class="fine">机身尺寸为 125.84 × 63.24 × 39.78 mm。此处提供 3D 展示，内部布局与拆解路径仅供示意。</p></div>`:`<div class="catalog-specs">${specs(p)}<p class="fine">${p.id==='nautilus-980'?'支持蓝牙与 USB 有线连接，键盘无背光。':'鼠标无灯光。磁吸底座摆在鼠标垫前方。'}</p><button class="btn" data-do="manage">管理连接 ${icon('arrow')}</button></div>`
 const visuals=`<h3>拆合速度</h3><div class="speeds">${[.5,1,1.5].map(x=>`<button data-do="speed" data-speed="${x}" aria-pressed="${s.speed===x}">${x}×</button>`).join('')}</div>
     <h3>场景照明</h3><div class="speeds">${p.lights.map((n,i)=>`<button data-do="lamp" data-i="${i}" aria-pressed="${s.light===i}">${n}</button>`).join('')}</div>`
 return `<aside class="info" aria-label="${p.category}配置面板">
    <div class="tabs"><button data-do="tab" data-i="0" aria-pressed="true" aria-controls="keyboard-parts">部件目录 <b>${p.parts.length}</b></button><button data-do="tab" data-i="1" aria-pressed="false" aria-controls="keyboard-driver">${title}</button>${p.id==='nautilus-980'?'<button data-do="tab" data-i="2" aria-controls="nk-console" aria-pressed="false">键盘驱动</button>':''}</div>
    <section class="partsTab" id="keyboard-parts" aria-label="部件目录">
      <details class="overview">
       <summary>${icon('box')}整体视图<span>速度与照明</span><i></i></summary>
       <div class="overviewBody">${visuals}</div>
      </details>
      <div class="readout" hidden><strong></strong><button data-do="whole" aria-label="返回整体视图">返回整体 ${icon('back')}</button><p></p></div>
      <div class="partlist">${p.parts.map((a,i)=>`<button data-do="part" data-i="${i}" aria-pressed="false"><b>${nums(i+1)}</b>${p.id==='nautilus-980'?'<img class="part-photo" alt="" src="'+NOVA.files['assets/nautilus-980/parts/'+a.id+'.webp']+'">':''} ${a.name}</button>`).join('')}</div>
    </section>
    <section class="settingsTab" id="keyboard-driver" hidden aria-label="${title}">${info}</section>
    ${p.id==='nautilus-980'?'<section id="nk-console" hidden aria-label="鹦鹉螺键盘驱动"></section>':''}
    <button class="more" data-do="detail">返回可视化前台 ${icon('arrow')}</button>
  </aside>`
}
function lab(p,openDock=false){
 const ticket=version
 const s=settings[p.id],catalog=p.template!=='mouse'||p.showcase
 main.innerHTML=`<section class="lab">
  <div class="labTitle"><div><div class="overline">配置实验室</div><h1>${p.name}</h1></div>
  <div class="switcher">${DevicePacks.library.map(a=>`<button class="device" data-id="${a.id}" data-do="lab" aria-pressed="${a.id===p.id}">${asset(a,'thumb')}${a.short}</button>`).join('')}</div></div>
  <div class="workbench">
    <section class="model loading">
     <div class="stage ${p.studio}"><div class="room"></div><div class="floor"></div><div class="host"></div>
      <div class="posterWait">${asset(p,'hero')}<span>正在加载模型…</span></div>
      <div class="tools"><button class="tool" data-do="light">${icon('light')}<span>${p.lights[s.light]}</span></button>
       <div>${square('spin','自动旋转')}${square('reset','复位视角')}${square('expand','放大查看')}</div></div>
      <div class="zoom">${square('minus','缩小')}<output>100%</output>${square('plus','放大')}</div>
      <button class="backpart tool" data-do="whole" hidden>${icon('back')} 返回整体</button>
     </div>
     <div class="console">
      <div class="strip">
       <button class="btn primary split" data-do="split" disabled>${icon('layers')}<span>一键拆解</span></button>
       ${square('pause','暂停拆合')}
       <input aria-label="拆解进度" type="range" id="range" min="0" max="1000" value="0" disabled>
       <output id="pct">0%</output>
      </div>
      <div class="steps">${p.stages.map((st,i)=>`<button data-do="step" data-i="${i}">${st}</button>`).join('')}</div>
     </div>
    </section>
    ${catalog?partsPanel(p,s):novaLab.panel(p,s)}
  </div>
  <div class="caption"><span id="tip">拖动旋转　·　滚轮或双指缩放　·　点击整机拆解</span><span>内部结构与分离路径为示意</span></div>
 </section>`
 if(p.id==='a3-rosy')RosyDriver.install($('.workbench'))
 else if(p.id==='aj159-apex')ajLab.connect(openDock)
 else if(p.id==='m800-pro')M800.connect(p)
 else if(!catalog)novaLab.connect(p)
 const desc=$(catalog?'.readout p':'.lab-part-desc')
 const panel=$('.model'),room=$('.room')
 if(p.id==='nautilus-980')NautilusStudio.dress(panel)
 if(p.assets.room)room.style.backgroundImage=`url("${img(p,'room')}")`
 function ready(){panel.classList.remove('loading');$('.posterWait').hidden=true;$('.split').disabled=false;$('#range').disabled=false}
 let old=-2,oldLight=-1
 function emit({t,dest,solo,spin,zoom,light,editingDock}){
   const moving=t!==dest,flag=dest>t||dest===t&&t>=1
   $('#range').value=Math.round(t*1000);$('#range').style.setProperty('--pct',t*100+'%')
   $('#pct').value=Math.round(t*100)+'%'
   $('.zoom output').value=Math.round(zoom*100)+'%'
   const naut=p.id==='nautilus-980'
   $('.split span').textContent=naut?(flag||solo>=0?'一键复原':'一键拆解'):(flag?'聚合还原':'一键拆解')
   if(naut){
     panel.dataset.pose=solo>=0?'single':t>0||dest>0?'open':zoom>1.04||spin?'orbit':'studio'
     panel.querySelector('[data-do=lens]').hidden=solo>=0||t>0||dest>0
   }
   $('[data-do=pause]').disabled=!moving
   $('[data-do=spin]').setAttribute('aria-pressed',String(spin))
   all('.steps button').forEach((b,i)=>b.setAttribute('aria-pressed',String(Math.abs(i/4-t)<.001)))
   $('.floor').style.opacity=solo<0?Math.max(0,.7-3*t):0
   $('#tip').textContent=solo>=0?'拖动旋转　·　点击模型返回整体':t>0?'拖动旋转　·　点击部件单独查看　·　点击空白处聚合':'拖动旋转　·　滚轮或双指缩放　·　点击整机拆解'
   if(p.showcase&&solo<0)$('#tip').textContent='拖动旋转　·　滚轮或双指缩放　·　'+(flag?'单击画面汇聚':'单击画面拆解')
   if(oldLight!==light){
     $('.stage').classList.toggle('alt',!!light)
     $('[data-do=light] span').textContent=p.lights[light]
     all('[data-do=lamp]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.i===light)))
     if(p.id==='m800-pro')$('.stage').dataset.light=light
     oldLight=light
   }
   if(solo!==old){
     $('.backpart').hidden=solo<0
     if(catalog){
       $('.readout').hidden=solo<0
       if(solo>=0)$('.overview').open=false
     }
     $('.readout strong').textContent=solo<0?'整体视图':p.parts[solo].name
     desc.textContent=solo<0?'选择部件单独查看，再次点击返回整体。':p.parts[solo].desc
     all('[data-do=part]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===solo)))
     if(solo>=0){
       if(catalog){switchTab(0);$('.partsTab').scrollTop=0}
       else if(!editingDock)novaLab.reveal(solo)
     }
     old=solo
   }
 }
 function fallback(){
   if(ticket!==version)return
   ready();panel.classList.add('flat')
   if($('#aj-focus'))$('#aj-focus').hidden=true
   if(p.id==='m800-pro')M800.flat()
   let expanded=false
   const show=flag=>{
     expanded=flag;$('.host').innerHTML=asset(p,flag?'exploded':'hero')
     $('.host').onclick=()=>show(!expanded)
     $('.split span').textContent=flag?'聚合还原':'查看分解图'
   }
   show(false);$('#tip').textContent='静态预览 · 点击图片切换整机与分解图'
   $(catalog?'.overviewBody':'.displayPrefs').innerHTML='<h3>静态预览</h3><p class="fine">实时旋转和灯光需要支持 WebGL 的浏览器。当前可查看整机图、分解图和部件说明。</p>'
   control={action:n=>{if(n==='split')show(!expanded)},select:i=>{
     if(i<0)return
     if(catalog){
       $('.overview').open=false
       $('.readout').hidden=false
     }
     else novaLab.reveal(i)
     show(true)
     $('.readout strong').textContent=p.parts[i].name;desc.textContent=p.parts[i].desc
     all('[data-do=part]').forEach((el,n)=>el.setAttribute('aria-pressed',String(i===n)))
   }}
   $('.backpart').hidden=true
   if(catalog){
     $('.readout').hidden=true
     $('.readout button').hidden=true
   }
   $('.readout strong').textContent='静态预览';desc.textContent='选择部件查看说明，点击图片切换整机与分解图。'
 }
 $('#range').oninput=e=>control?.move?.(+e.target.value/1000,true)
 NovaViewer.mount(panel,p,s,emit,fallback).then(api=>{
   if(ticket===version&&api){control=api;ready()}
 })
}
function switchTab(i){
 const work=$('.workbench')
 if(current.id==='a3-rosy'){
   const active=i===1
   if(active){
     if($('[data-do=spin]').getAttribute('aria-pressed')==='true')control?.action('spin')
     if(!$('.flat')&&!$('[data-do=pause]').disabled)control?.action('pause')
   }
   work.classList.toggle('driving',active)
   $('.model').inert=active
   $('.caption').hidden=active
   work.driver.activate(active)
   $('.settingsTab').hidden=!active
 }else if(current.id==='nautilus-980'){
   $('.settingsTab').hidden=i!==1
   if(i===2){
     if($('[data-do=spin]').getAttribute('aria-pressed')==='true')control?.action('spin')
     if(!$('.flat')&&!$('[data-do=pause]').disabled)control?.action('pause')
     NautilusDriver.enter(work,placement.live)
   }else NautilusDriver.leave()
   $('.caption').hidden=i===2
 }else if(current.template==='mouse'&&!current.showcase){
   $('.driverTab').hidden=!i
   $('.lab-sim').hidden=!i
   if(current.id==='aj159-apex')window.dispatchEvent(new Event('nova-aj-tab'))
 }else $('.settingsTab').hidden=!i
 $('.partsTab').hidden=!!i
 all('[data-do=tab]').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)))
}
function enlarge(){
 const el=$('.model')
 if(!el)return
 const isBig=el.classList.toggle('large')
 document.body.classList.toggle('locked',isBig)
 const b=$('[data-do=expand]')
 b.innerHTML=icon(isBig?'close':'expand')
 b.title=isBig?'退出大图':'放大查看';b.setAttribute('aria-label',b.title)
 if(isBig)el.querySelector('canvas')?.focus({preventScroll:true})
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]')
 if(!b)return
 const {do:cmd,id,key,speed}=b.dataset,i=+b.dataset.i
 const p=id?products.find(a=>a.id===id):current
 if(!p)return
 if(['wall','lab','detail'].includes(cmd)){
   entry(cmd,p);return
 }
 switch(cmd){
   case 'edit-dock':editDock();break
   case 'simulate':{
     const id=current.id
     const active=placement.isConnected(id)
     entry('wall')
     if(sheet.open)break
     if(!placement.live)placement.setConnected(id,!active)
     else if(active)placement.disconnect(id)
     else if(!placement.resume(id))placement.manage(id)
     break
   }
   case 'manage':entry('wall');placement.manage(p.id);break
   case 'assets':assets();break
   case 'close':modal.close();break
   case 'mchose-photo':if(p.showcase)Mchose.openPhoto(modal,closeBtn);break
   case 'photo':
     if(p.showcase){$('.bigpic img').src=img(p,key)}else $('.bigpic').innerHTML=asset(p,key);$('.bigpic').classList.toggle('tall',key!=='hero')
     all('[data-do=photo]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));break
   case 'tab':
     switchTab(i)
     if(p.id==='nautilus-980')sheet.scrollTop=0
     if(p.id==='a3-rosy'&&innerWidth<=900) $('.workbench').scrollIntoView({block:'start'})
     break
   case 'ports':
     if(current.id==='nautilus-980'){
       control?.action('lens')
       if(window.innerWidth<=900)$('.model').scrollIntoView({block:'start'})
     }
     break
   case 'expand':enlarge();break
   case 'speed':settings[p.id].speed=+speed;remember()
     all('[data-do=speed]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));break
   case 'lamp':if(control?.move)for(let step=0;settings[p.id].light!==i&&step<p.lights.length;step++)control.action('light')
     remember();break
   case 'light':control?.action(cmd);remember();break
   case 'part':
     control?.select(i)
     if(window.innerWidth<=900&&$('.model').getBoundingClientRect().top<0)$('.model').scrollIntoView({block:'start'})
     break
   case 'whole':control?.select(-1);break
   case 'step':control?.move?.(i/4);break
   case 'plus':case 'minus':control?.scale?.(cmd==='plus'?1.25:.8);break
   default:control?.action(cmd)
 }
})
modal.addEventListener('click',e=>{
 if(e.target!==modal)return
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
})
document.addEventListener('keydown',e=>{
 if($('#packDialog').open)return
 if(current.pack&&sheet.open){
   if(e.key==='Escape'&&!modal.open){e.preventDefault();entry('wall')}
   return
 }
 if(!modal.open&&$('.nk-active')){
   if(e.key==='Escape'&&!NautilusDriver.confirming()){
     e.preventDefault()
     switchTab(0)
     $('[data-do=tab][data-i="0"]').focus({preventScroll:true})
     sheet.scrollTop=0
   }
   return
 }
 if(e.target.closest?.('#lab-driver,.m8-extras')&&e.key!=='Escape')return
 if(modal.open||e.altKey||e.metaKey||e.ctrlKey)return
 if(e.key==='Escape'&&view!=='wall')e.preventDefault()
 if(view==='lab'&&$('.driving')){
   if(e.key==='Escape'&&!$('.workbench').driver.cancel()){
     switchTab(0)
     $('[data-do=tab][data-i="0"]').focus({preventScroll:true})
   }
   return
 }
 if(e.key==='Escape'&&$('.large')){enlarge();return}
 if(e.key==='Escape'&&view==='lab'&&!$('.backpart').hidden){control?.select(-1);return}
 if(e.key==='Escape'&&view!=='wall')entry('wall')
 if(view==='lab'&&!e.repeat){
   if(e.code==='KeyR')control?.action('reset')
   if(e.code==='KeyE')control?.action('split')
 }
})
entry('wall')
WebDrivers.start()
Atelier.start(products).catch(error=>{
  syncCatalog([])
  console.error('我的墙未能载入',error)
})
if(['#aj159-apex','#aj159-dock'].includes(location.hash)){
  entry('lab',products.find(p=>p.id==='aj159-apex'),location.hash==='#aj159-dock');sheet.tabIndex=-1;sheet.focus({preventScroll:true})
}
if(location.hash==='#nautilus-980'||decodeURIComponent(location.pathname).endsWith('/NOVA-鹦鹉螺980.html')){
  const item=products.find(p=>p.id==='nautilus-980')
  if(item){entry('lab',item);sheet.tabIndex=-1;sheet.focus({preventScroll:true})}
}

if(['#a7-v2-pro','#a7-3d'].includes(location.hash)||decodeURIComponent(location.pathname).endsWith('/NOVA-迈从A7-V2-Pro.html')){
 const p=DevicePacks.showcases.find(item=>item.studio==='mchose')
 if(p){entry(location.hash==='#a7-3d'?'lab':'detail',p);sheet.tabIndex=-1;sheet.focus({preventScroll:true})}
}

// Optional direct links. The ordinary entry still starts on the pegboard.
if(location.hash==='#a3r-driver'||location.hash==='#nautilus-driver'){
  const a3=location.hash==='#a3r-driver'
  entry('lab',products.find(p=>p.id===(a3?'a3-rosy':'nautilus-980')))
  switchTab(a3?1:2)
  sheet.scrollTop=0
}

if(['#m800-pro','#m800-driver','#m800-3d'].includes(location.hash)||decodeURIComponent(location.pathname).endsWith('/NOVA-多彩M800PRO.html')){
 const variant=location.hash
 entry(variant==='#m800-driver'||variant==='#m800-3d'?'lab':'detail',products.find(p=>p.id==='m800-pro'))
 if(variant==='#m800-3d')switchTab(0)
 sheet.tabIndex=-1;sheet.focus({preventScroll:true})
}
