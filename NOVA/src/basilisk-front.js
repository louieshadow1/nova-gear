/* NOVA detail view. The wall, asset panel and WebGL workbench stay on the original controllers. */
const basilisk=(()=>{
 const {frame,media,arrows,pic}=bxArt
 const symbols={
  radio:'M16 19a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm-6 3a8.5 8.5 0 0 1 0-12m12 0a8.5 8.5 0 0 1 0 12M6.4 25.6a13.6 13.6 0 0 1 0-19.2m19.2 0a13.6 13.6 0 0 1 0 19.2',
  target:'M28 16a12 12 0 1 1-24 0 12 12 0 1 1 24 0ZM16 1v7m0 16v7M1 16h7m16 0h7M20.5 16a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0Z',
  battery:'M4 8h20q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V10q0-2 2-2Zm26 5v6M7 12v8m5-8v8m5-8v8m5-8v8',
  mouse:'M6 13a10 10 0 1 1 20 0v6a10 10 0 1 1-20 0ZM16 3v6m0 3v4m-10-1h6m8 0h6',
  speed:'M5 25a13 13 0 1 1 22 0H5ZM16 21l8-10M6 17h2m2-7 1 1m5-5v2m8 9h2M18 21a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  flash:'M18 2 5 18h10l-2 12 14-17H17Z',
  click:'m13 13 15 5-6 3 5 6-2 2-6-6-3 6ZM8 8l-4-4m9 3V2m5 7 4-4M7 13H2m7 5-4 4',
  layer:'M2 10 16 3l14 7-14 7ZM2 16l14 7 14-7M2 22l14 7 14-7',
  cell:'M5 10h20v12H5Zm20 3h3v6h-3M13 16H8m12-2v4m-2-2h4',
  usb:'M8 16V3h16v13zm-2 0h20v10q0 3-3 3H9q-3 0-3-3ZM13 7v3m6-3v3',
  hand:'M10 15V8a2 2 0 1 0-4 0v10l-2-2a2 2 0 0 0-3 3l7 8q2 2 5 2h6q8 0 8-9v-9a2 2 0 1 0-4 0v5m0-4V7a2.2 2.2 0 0 0-4.4 0v7m0-3V5a2.2 2.2 0 1 0-4.4 0v9m0-3V6a2.1 2.1 0 1 0-4.2 0'
 }
 const svg=key=>`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${symbols[key]}"/></svg>`
 const series=[
  {text:'对战时用 HyperSpeed，享受低延迟无线连接。\n日常办公切到蓝牙，让一节 AA 电池用得更久。',
   rows:[['radio','HyperSpeed 无线','2.4','GHz'],['target','5G 光学传感器','16,000','DPI'],['battery','蓝牙续航','450','小时','最长约']],
   note:'续航因电池和使用情况而异。蓝绿光来自场景照明。'},
  {text:'轻拨底部开关，在 HyperSpeed 和蓝牙之间切换。\n出门时，把 USB 接收器收进后盖下的卡槽。',
   rows:[['radio','HyperSpeed 续航','285','小时','最长约'],['battery','蓝牙续航','450','小时','最长约'],['cell','AA 电池供电','1','节']],
   note:'续航为官方标称上限，实际时长因电池和使用情况而异。'},
  {text:'从快速转身到微调准星，5G 光学传感器精准追踪。\n轻按滚轮下方的 DPI 键，即可切换灵敏度。',
   rows:[['target','最高灵敏度','16,000','DPI'],['speed','最高追踪速度','450','IPS'],['flash','最大加速度','40','G']],
   note:'DPI 表示灵敏度，IPS 表示每秒可追踪的移动英寸数。'},
  {text:'右手贴合弧形掌托，拇指自然落在侧裙上。\n把常用操作分配给两枚侧键，拇指轻按就能触发。',
   rows:[['mouse','可独立编程按键','6','个'],['click','机械微动寿命','5,000','万次','最高约'],['hand','鼠标重量（不含电池）','83','克','约']],
   note:'在配置实验室中连接初代 2.4 GHz 接收器，读取板载键位与性能设置。'},
  {text:'从磁吸后盖到底座，分四步查看鼠标内部。\n进入配置实验室，旋转模型，点选部件查看细节。',
   rows:[['layer','可单独查看的部件','16','组'],['mouse','拆解与聚合动画','4','段'],['target','自由旋转视角','360','°']],
   note:'模型按公开资料重建，内部结构和拆解路径为示意。'}
 ]
 const specsData=[['产品型号','RZ01-03150'],['无线连接','2.4 GHz HyperSpeed / 蓝牙'],['电池','1 节 AA 电池'],['续航上限','HyperSpeed 约 285 小时，蓝牙约 450 小时'],['传感器','雷蛇 5G 先进光学传感器'],['最高灵敏度','16,000 DPI'],['最高速度与加速度','450 IPS / 40 G'],['按键','6 个可独立编程按键，含双侧键'],['机械微动寿命','最高约 5,000 万次点击'],['板载内存','1 个配置文件'],['外形与重量','右手型，约 83 克（不含电池）'],['尺寸（约）','长 130 × 侧裙宽 60 × 高 42 毫米'],['接收器','USB 接收器，后盖下方可收纳'],['RGB 灯光','不支持 Razer Chroma RGB']]
 let at=0,loop=0
 function stop(){
   clearInterval(loop);loop=0
   const b=$('.bx-auto')
   if(!b)return
   b.setAttribute('aria-label','自动轮播');b.setAttribute('aria-pressed','false');b.title='自动轮播'
   b.innerHTML='<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M6 4v16l13-8Z" /></svg>'
   $('.bx-copy').setAttribute('aria-live','polite')
 }
 function toggleLoop(){
   if(loop){stop();return}
   const b=$('.bx-auto')
   b.setAttribute('aria-label','暂停轮播');b.title='暂停轮播'
   b.setAttribute('aria-pressed','true');b.innerHTML=icon('pause')
   $('.bx-copy').setAttribute('aria-live','off')
   loop=setInterval(()=>{
     if(!b.isConnected||!sheet.open||modal.open){stop();return}
     if(!document.hidden)set(at+1,false,true)
   },5400)
 }
 function specs(){
   stop()
   modal.className='bx-spec'
   modal.setAttribute('aria-label','完整技术规格')
   modal.innerHTML=`${closeBtn}<div class="bx-model">BASILISK X HYPERSPEED</div><h2>技术规格</h2>
    <dl>${specsData.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <p>实际续航取决于电池和使用情况。模型为结构示意，场景灯光仅用于展示。</p>
    <div class="bx-links"><a href="https://cn.razerzone.com/gaming-mice/razer-basilisk-x-hyperspeed" target="_blank" rel="noopener noreferrer">雷蛇中文官网 ${icon('open')}</a><a href="https://mysupport.razer.com/app/answers/detail/a_id/3716" target="_blank" rel="noopener noreferrer">产品支持 ${icon('open')}</a></div>`
   modal.showModal();modal.scrollTop=0
 }
 function set(n,focus=false,auto=false){
   if(!auto)stop()
   at=(n+media.length)%media.length
   const item=media[at],topic=series[at]
   const viewEl=$('.bx-slide')
   if(!viewEl)return
   viewEl.innerHTML=frame(at)
   viewEl.parentElement.setAttribute('aria-label','放大查看'+item.label)
   const box=$('.bx-product')
   box.dataset.frame=item.id
   all('.bx-strip button').forEach((b,i)=>{
     b.setAttribute('aria-pressed',String(i===at))
     if(i===at&&focus)b.focus({preventScroll:true})
   })
   $('.bx-copy').textContent=topic.text
   $('.bx-highlights').innerHTML=topic.rows.map(([k,title,val,unit,more])=>`<div class="bx-stat">${svg(k)}<span>${title}</span><strong>${more?`<small>${more}</small>`:''}${val}<em>${unit}</em></strong></div>`).join('')
   $('.bx-note').textContent=topic.note
   if(modal.open&&$('.bx-theatre')){
     $('.bx-theatre').innerHTML=frame(at)
     $('.bx-index').textContent=nums(at+1)+' / '+nums(media.length)+'　'+item.label
   }
 }
 function open(){
   modal.className='bx-lightbox'
   modal.setAttribute('aria-label','产品大图')
   modal.innerHTML=`<div class="bx-theatre"></div><div class="bx-nav"><button data-n="-1" aria-label="上一张">${icon('back')}</button><span class="bx-index" aria-live="polite"></span><button data-n="1" aria-label="下一张">${icon('arrow')}</button></div>${closeBtn}`
   modal.showModal();set(at)
   all('.bx-nav button').forEach(b=>b.onclick=()=>set(at+Number(b.dataset.n)))
   arrows($('.bx-theatre'),n=>set(at+n))
 }
 function draw(p){
   main.innerHTML=`<section class="bx-product">
    <section class="bx-photos" aria-label="产品图集">
     <div class="bx-stage"><button class="bx-hero" title="放大查看"><span class="bx-slide"></span><span class="bx-zoom">${icon('expand')}</span></button><button class="bx-auto" type="button"></button></div>
     <div class="bx-strip">${media.map((m,i)=>`<button class="bx-thumb-${m.id}" data-frame="${i}"><span>${pic(m.id+'.webp')}</span>${m.label}</button>`).join('')}</div>
    </section>
    <section class="bx-info">
     <div class="bx-lead"><div class="bx-id">${pic('razer-ths-logo.svg')}<b>RAZER</b><i></i>双模无线游戏鼠标</div>
      <h1 tabindex="-1">${p.name}</h1>
      <p class="bx-copy" aria-live="polite"></p>
     </div>
     <div class="bx-highlights"></div>
     <div class="bx-actions"><div><button data-do="lab" class="bx-cta">${icon('box')}进入配置实验室 ${icon('arrow')}</button><button class="bx-params">技术规格 ${icon('plus')}</button></div>
       <p class="bx-note"></p></div>
    </section>
   </section>`
   all('.bx-strip button').forEach((el,j)=>el.onclick=()=>set(j))
   $('.bx-params').onclick=specs
   arrows($('.bx-hero'),d=>set(at+d))
   $('.bx-hero').onclick=open
   $('.bx-auto').onclick=toggleLoop
   $('.bx-lead h1').focus({preventScroll:true})
   set(at)
 }
 document.addEventListener('keydown',e=>{
   if(!$('.bx-product')||e.ctrlKey||e.altKey||e.metaKey||!sheet.open||(modal.open&&!$('.bx-theatre')))return
   const dir={'ArrowLeft':-1,'ArrowRight':1}[e.key]
   if(dir){e.preventDefault();set(at+dir,!!e.target.closest('.bx-strip'))}
 })
 return {draw,stop}
})()

