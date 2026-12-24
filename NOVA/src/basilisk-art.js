/* Five 8:5 camera compositions. Coordinates are in a 1000 by 625 reference frame. */
const bxArt=(()=>{
 const path=name=>NOVA.files['assets/basilisk-x/gallery/'+name]
 const pic=(name,cl='')=>`<img class="${cl}" alt="" draggable="false" src="${path(name)}">`
 const lockup=(cl='')=>pic('razer-basilisk-x-hyperspeed-logo.svg','bx-logo '+cl)
 const pen=(d)=>`<svg class="bx-pen" viewBox="0 0 1000 625" aria-hidden="true">${d.map(([x,y,line])=>`<path d="M${x},${y} ${line}"/><circle cx="${x}" cy="${y}" r="10"/><circle cx="${x}" cy="${y}" r="4.5"/>`).join('')}</svg>`
 const cap=(x,y,label,desc)=>`<div class="bx-cap" style="left:${x/10}%;top:${100*y/625}%"><b>${label}</b><span>${desc}</span></div>`
 const media=[
  {id:'launch',label:'整机',alt:'蓝绿光下的巴塞利斯蛇 X 极速版，正面左侧视角',art:()=>`
    ${pic('launch.webp','bx-kv')}${lockup()}`},
  {id:'back',label:'双模无线',alt:'接收器收在掌托下方，紧邻一节 AA 电池。支持 HyperSpeed 和蓝牙。',art:()=>`
    <i class="bx-mat"></i><i class="bx-grain"></i>
    ${pic('back.webp','bx-obj')}
    ${pen([[555,317,'L467 224']])}
    <div class="bx-macro">${pic('usb.webp')}</div>
    <div class="bx-wirecopy"><b>双模无线</b><em>游戏用 HyperSpeed<br>日常用蓝牙</em></div>
    <div class="bx-wirelogos">${pic('hyper-speed.png')}<i></i>${pic('bluetooth.png')}</div>`},
  {id:'optics',label:'传感器',alt:'底部 5G 光学传感器，最高灵敏度 16,000 DPI，最高追踪速度 450 IPS，最大加速度 40 G。',art:()=>`
    <i class="bx-grain"></i>${pic('optics.webp','bx-obj')}
    <div class="bx-sens"><span>RAZER™ 5G</span><b>先进光学传感器</b><em>16,000 <small>DPI</small></em><p>最高灵敏度</p></div>
    ${pen([[698.8,360.5,'H526 L468 302 H78']])}
    <div class="bx-pair"><div>450 <small>IPS</small><p>最高追踪速度</p></div><div>40 <small>G</small><p>最大加速度</p></div></div>`},
  {id:'grip',label:'俯视',alt:'右手型俯视图。两枚侧键、滚轮、DPI 切换键与拇指托。',art:()=>`
    <i class="bx-grain"></i>${pic('grip.webp','bx-obj')}
    ${pen([[390,264,'L240 209 H73'],[524,180,'L628 122 H921'],[524,282,'L621 251 H921'],[375,370,'L242 474 H73']])}
    ${cap(72,140,'双侧键','拇指轻按即可操作')}${cap(715,53,'触感滚轮','逐格滚动，反馈清晰')}${cap(715,266,'DPI 切换键','按一下，切换灵敏度')}${cap(72,488,'拇指托','贴合右手握姿')}`},
  {id:'parts',label:'分解',alt:'内部结构示意，包括磁吸后盖、电池与接收器、按键与侧裙、主板与底座。',art:()=>`
    <i class="bx-grain"></i>${pic('parts.webp','bx-obj')}
    <div class="bx-break"><b>拆解视图</b><span>16 组部件</span></div>
    ${pen([[770,69,'H602 L478 193 H75'],[748,144,'L695 166 H570 L466 270 H75'],[628,262,'H525 L490 347 H75'],[670,472,'H544 L485 424 H75']])}
    <div class="bx-list">${['磁吸后盖','AA 电池与 USB 接收器','按键、滚轮与侧裙','主板、传感器与底座'].map((t,i)=>`<div><span>0${i+1}</span>${t}</div>`).join('')}</div>
    <div class="bx-disclaimer">内部结构与分离路径为展示示意</div>`}
 ]
 function frame(i){
  const m=media[i]
  return `<div class="bx-art bx-${m.id}" role="img" aria-label="${m.alt}">${m.art()}</div>`
 }
 function grain(){
   const c=document.createElement('canvas');c.width=c.height=144
   const g=c.getContext('2d'),map=g.createImageData(144,144)
   let s=3313
   for(let i=0;i<map.data.length;i+=4){
     s=(1664525*s+1013904223)>>>0
     map.data[i]=map.data[i+1]=map.data[i+2]=s>>>24
     map.data[i+3]=255
   }
   g.putImageData(map,0,0)
   document.documentElement.style.setProperty('--bx-noise',`url(${c.toDataURL()})`)
 }
 function arrows(el,change) {
   let down=null,suppress=false
   el.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button||e.target.closest('[data-bx-control]'))return
    down=[e.clientX,e.clientY];suppress=false
   })
   el.addEventListener('pointercancel',()=>{down=null})
   el.addEventListener('pointerup',e=>{
    if(!down)return
    const delta=e.clientX-down[0]
    if(Math.abs(delta)>Math.max(28,el.offsetWidth*.065)&&Math.abs(delta)>Math.abs(e.clientY-down[1])*1.3){
       suppress=true;change(delta<0?1:-1)
    }
    down=null
   })
   el.addEventListener('click',e=>{if(suppress&&e.detail){suppress=false;e.preventDefault();e.stopImmediatePropagation()}},true)
 }
 grain()
 return {media,frame,pic,arrows}
})()
