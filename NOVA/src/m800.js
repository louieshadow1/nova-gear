// DELUX M800PRO 3395. Pure display and local profiles. No HID, vendor executable or network calls.
const M800=(()=>{
 const key='nova.m800.3395.v1',folder='assets/m800-pro/',title=['霜白','石墨黑']
 const defaults=['左键','右键','中键','前进','后退','DPI 循环']
 const actions=[...defaults,'DPI +','DPI −','复制','粘贴','撤销','重做','静音','音量 +','音量 −','播放 / 暂停','上一首','下一首','宏序列','禁用']
 const power=['省电','办公','游戏','电竞'],rates=[125,250,500,1000,2000],marks=['#f34e5c','#44bc68','#4791ff','#b775ff','#ffd15a']
 const create=()=>({version:1,model:'M800PRO-3395',edition:1000,hz:1000,lod:2,level:2,dpi:[400,800,1600,3200,5000],keys:[...defaults],power:1,sleep:5,debounce:12,wake:true,macro:['复制','等待 100 ms','粘贴']})
 const steps=['复制','粘贴','撤销','重做','Enter','Tab','Esc','等待 50 ms','等待 100 ms','等待 250 ms','等待 500 ms']
 const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 function validate(v){
   if(v?.version!==1||v.model!=='M800PRO-3395'||![1000,2000].includes(v.edition)||!rates.includes(v.hz)||v.hz>v.edition||
     ![1,2].includes(v.lod)||!integer(v.level,0,4)||!Array.isArray(v.dpi)||v.dpi.length!==5||!v.dpi.every(n=>integer(n,50,26000))||
     !Array.isArray(v.keys)||v.keys.length!==6||!v.keys.includes('左键')||!v.keys.every(k=>actions.includes(k))||
     !integer(v.power,0,3)||!integer(v.sleep,1,60)||!integer(v.debounce,0,50)||typeof v.wake!=='boolean'||
     !Array.isArray(v.macro)||v.macro.length>24||!v.macro.every(k=>steps.includes(k))||(!v.macro.length&&v.keys.includes('宏序列')))throw Error('方案格式或参数不适用，请选择本页导出的 3395 方案。')
   return Object.fromEntries(Object.keys(create()).map(k=>[k,v[k]]))
 }
 let tone=0,slot=0,bank=Array.from({length:5},create),product,active=null,screen=0,selected=3,saved=null,undo=null
 let intensity=1,azimuth=0
 const finish=()=>title[tone],profile=()=>bank[slot]
 const file=n=>NOVA.files[folder+n+(tone?'-dark':'')+'.webp']
 const swatches=()=>title.map((t,i)=>`<button class="m8-swatch" aria-label="${t}" title="${t}" data-tone="${i}" aria-pressed="${i===tone}"><i></i></button>`).join('')
 function remember(){
   try{localStorage.setItem(key,JSON.stringify({tone,slot,bank}));saved=true}catch{saved=false}
   const state=$('#m8-save')
   if(state)state.textContent=saved?'已存本机':'仅本次预览'
 }
 function paintFinish(){
   const variant=s=>s.replace(/(-dark)?\.webp$/,tone?'-dark.webp':'.webp')
   for(const k of Object.keys(product.assets))if(!['room','model'].includes(k))product.assets[k]=variant(product.assets[k])
   for(const view of Object.values(NOVA.plates))for(const [id,plate] of Object.entries(view))if(id.startsWith('m800-pro-'))plate.uri=variant(plate.uri)
 }
 function init(p){
  product=p
  try{const v=JSON.parse(localStorage.getItem(key))
    if(v&&v.bank.length===5&&integer(v.slot,0,4)&&[0,1].includes(v.tone)){
      bank=v.bank.map(validate);slot=v.slot;tone=v.tone;saved=true
    }
  }catch{}
  paintFinish()
 }
 function choose(i){
   tone=i;remember();paintFinish()
   $('#board').dispatchEvent(new Event('nova-m800-finish'))
   window.dispatchEvent(new Event('nova-m800-studio'))
   for(const b of all('#app [data-tone]'))b.setAttribute('aria-pressed',String(+b.dataset.tone===tone))
   for(const b of all('#app [data-finish]'))b.textContent=finish()
   for(const el of all('#app img[data-m8-src]'))el.src=file(el.dataset.m8Src)
   const thumb=$('.switcher [data-id=m800-pro] img');if(thumb)thumb.src=file('thumb')
   const flat=$('.flat .host img');if(flat)flat.src=img(product,$('.split span').textContent==='聚合还原'?'exploded':'hero')
 }
 const shots=[['hero','整机'],['front','俯视'],['side','侧面'],['detail','前斜视'],['exploded','拆解']]
 function draw(p){
  let pos=0
  main.innerHTML=`<section class="m8-detail">
    <div class="m8-show">
     <div class="m8-copy"><div class="m8-brand">DELUX <i></i> 多彩</div><h1>M800<span>PRO</span></h1>
     <h2>轻量三模游戏鼠标</h2><p>对称机身，左侧双键。<br>有线、2.4G 与蓝牙三种连接。</p>
     <div class="m8-cta"><button data-do="lab">${icon('box')}配置实验室</button><button id="m8-tour">360° 查看 ${icon('arrow')}</button></div></div>
     <div class="m8-object"><button class="m8-large" aria-label="放大产品图"><img data-m8-src="hero" src="${file('hero')}" alt="多彩 M800PRO 整机"></button>
     <button data-dir="-1" aria-label="上一视图">${icon('back')}</button><button data-dir="1" aria-label="下一视图">${icon('arrow')}</button></div>
     <aside class="m8-choice"><div class="m8-code">M800PRO　/　3395</div><div class="m8-color"><strong data-finish>${finish()}</strong>${swatches()}</div>
     <button class="m8-poster"><img src="${NOVA.files[folder+'poster.png']}" alt="">霜白原画 ${icon('open')}</button></aside>
     <div class="m8-reel"><span aria-live="polite">01　/　05</span>${shots.map(([k,n],i)=>`<button data-view="${i}" aria-pressed="${!i}"><img alt="" data-m8-src="${k}" src="${file(k)}">${n}</button>`).join('')}</div>
    </div>
    <div class="m8-bottom"><nav><button aria-pressed="true">产品描述</button><button aria-pressed="false">规格参数</button></nav><div class="m8-data"></div></div>
  </section>`
  const hero=$('.m8-large img')
  function viewAt(i){
    pos=(i+shots.length)%shots.length;const [n,label]=shots[pos]
    hero.src=file(n);hero.dataset.m8Src=n;hero.alt=p.name+' '+label
    $('.m8-reel span').textContent=nums(pos+1)+'　/　05'
    all('.m8-reel button').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===pos)))
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)hero.animate([{opacity:.45,transform:'translateY(5px) scale(.98)'},{opacity:1,transform:'none'}],{duration:230})
  }
  function photo(src,label){
   modal.className='m8-photo';modal.setAttribute('aria-label',label)
   modal.innerHTML=closeBtn+`<img alt="${label}" src="${src}">`
   modal.showModal()
  }
  function info(i){
    const cards=[['68 ± 3 g','对称轻量机身'],['PAW3395','光学传感器'],['26,000 DPI','五档独立调节'],['6 个按键','双侧键与 DPI 键'],['500 mAh','USB-C 充电']]
    $('.m8-data').innerHTML=i?specs(p)+'<p>3395 标准版和 2K 版的回报率不同，可在配置实验室切换方案。内部结构为重建示意。</p>':
      cards.map(([a,b],j)=>`<article><small>${nums(j+1)}</small><b>${a}</b><span>${b}</span></article>`).join('')
    all('.m8-bottom nav button').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
  }
  info(0)
  all('.m8-bottom nav button').forEach((b,i)=>b.onclick=()=>info(i))
  all('.m8-reel button').forEach((b,i)=>b.onclick=()=>viewAt(i))
  all('.m8-object [data-dir]').forEach(b=>b.onclick=()=>viewAt(pos+Number(b.dataset.dir)))
  all('.m8-choice [data-tone]').forEach(b=>b.onclick=()=>choose(+b.dataset.tone))
  $('.m8-large').onclick=()=>photo(hero.src,hero.alt)
  $('.m8-poster').onclick=()=>photo(NOVA.files[folder+'poster.png'],'M800 霜白原画')
  $('#m8-tour').onclick=()=>{entry('lab',p);switchTab(0);$('.lab-tree').open=true}
 }
 // Softboxes, rim highlights and two original per-vertex occlusion channels.
 const backgrounds=[['#f6f9ff','#a8bcd3'],['#355787','#081326'],['#9f7253','#20161c'],['#776abb','#17152f']]
 function rig(scene,mats){
   const T=THREE,fade={value:0},angle={value:0},gain={value:1},sky={value:new T.Vector3()},edge={value:new T.Vector3()}
   const colors=[[[1,.994,.985],[.73,.85,1]],[[.91,.97,1],[.41,.69,1]],[[1,.87,.75],[1,.55,.2]],[[.98,.88,1],[.71,.51,1]]]
   const shells=['Graphite','Key','Grip','Pearl','Base','Frost','Grey','Mark','Silicone']
   const swap=new Map()
   const paints=mats.map((old,i)=>{
     const c=old.color.clone().convertLinearToSRGB(),black=shells.includes(old.name)
     const paint=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{
       color:{value:c.clone()},metal:{value:old.metalness},rough:{value:old.roughness},fade,angle,gain,sky,edge
     },vertexShader:`attribute vec2 m800AO;uniform float fade;varying vec3 norm;varying float ao;
      void main(){norm=normalMatrix*normal;ao=mix(m800AO.x,m800AO.y,fade);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`uniform float rough,metal,angle,gain;uniform vec3 color,sky,edge;varying vec3 norm;varying float ao;
       float spot(vec2 p,vec2 w){p=p/w;return exp(-dot(p,p));}
       void main(){
        vec3 n=normalize(norm); if(n.z<0.) n=-n;
        n.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*n.xy;
        float k=max(0.,dot(n,vec3(-.54,.72,.435))), fill=max(0.,dot(n,vec3(.77,.2,.56)));
        float strip=clamp(.21+.94*n.y-.5*n.x,0.,1.),rim=pow(1.-n.z,3.);
        float spec=spot(n.xy+vec2(.28,-.43),vec2(.115+rough*.82,.095+rough*.47));
        float kick=spot(n.xy-vec2(.69,.22),vec2(.052+rough*.33,.21+rough*.95));
        float top=spot(n.xy-vec2(-.05,.82),vec2(.7,.064+.23*rough));
        vec3 diffuse=(.54+.305*k+.04*n.y+.05*n.z)*sky+(.15*fill+.055*strip+.22*rim)*edge;
        vec3 light=(.21*spec*sky+(.42*kick+.41*top+(.18+.58*strip)*rim)*edge)*(.27+.55*(1.-rough))*(.8+1.4*metal);
        vec3 c=color*diffuse*(1.-metal*.49)+light*(.49+.5*color)+metal*(.22*k+.28*top)*sky;
        float darkShell=(1.-smoothstep(.125,.40,color.g))*(1.-metal);
        float windowLight=spot(n.xy-vec2(-.46,.38),vec2(.61,.145));
        float rimLight=spot(n.xy-vec2(.6,.12),vec2(.105,.68));
        c+=darkShell*(.13*windowLight*sky+(.14*rimLight+.085*top+.24*rim)*edge);
        c=min(c,vec3(.86))+.14*(1.-exp(-7.*max(vec3(0.),c-.86)));
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
        gl_FragColor=vec4(c*(.41+.59*sqrt(clamp(ao,0.,1.)))*gain+grain*.012,1.0);
       }`})
     swap.set(old,paint);old.dispose();mats[i]=paint
     return {paint,c,black,mark:old.name==='Mark'}
   })
   scene.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=false;o.material=swap.get(o.material)}})
   return {paints,light(){},dispose(){},update(t,solo,y,room,i){
      fade.value=solo?1:Math.min(1,t*1.8);angle.value=azimuth*Math.PI/180;gain.value=intensity
      sky.value.fromArray(colors[i][0]);edge.value.fromArray(colors[i][1])
      for(const {paint,c,black,mark} of paints){
        const target=paint.uniforms.color.value
        if(tone&&black)target.setRGB(...(mark?[.46,.48,.52]:[.14,.15,.18]))
        else target.copy(c)
      }
   }}
 }
 function download(blob,name){
   const link=document.createElement('a'),url=URL.createObjectURL(blob)
   link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
 }
 function capture(canvas,room,i){
   const c=document.createElement('canvas'),w=c.width=canvas.width,h=c.height=canvas.height,ctx=c.getContext('2d')
   const gradient=ctx.createRadialGradient(.48*w,.37*h,0,.48*w,.37*h,Math.hypot(w,h)*.61)
   backgrounds[i].forEach((color,j)=>gradient.addColorStop(j,color))
   ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);ctx.drawImage(canvas,0,0)
   c.toBlob(blob=>{if(blob)download(blob,'M800PRO-'+finish()+'.png')})
 }
 function status(){
   if(!active?.isConnected)return
   const link=placement.snapshot().find(r=>r.id===product.id)
   const via=link.transport.map(a=>({bluetooth:'蓝牙',usb:'USB 有线',radio:'2.4G 接收器'})[a]).join(' / ')
   const text=placement.live?(via?'已匹配 · '+via:'未匹配设备'):(via?'模拟 · '+via:'离线预览')
   $('#m8-link').textContent=text
   $('#m8-limit').textContent=link.transport.length===1&&link.transport[0]==='bluetooth'?'方案仅存本机。原厂调参需切换有线或 2.4G。':'方案仅存本机，不读取或写入鼠标。'
 }
 const options=(items,value)=>items.map((v,i)=>`<option value="${i}" ${i===value?'selected':''}>${v}</option>`).join('')
 const segment=(id,labels,choice)=>`<div class="m8-seg">${labels.map((label,j)=>`<button data-option="${id}" data-idx="${j}" aria-pressed="${j===choice}">${label}</button>`).join('')}</div>`
 const keys=['左键','右键','滚轮中键','前侧键','后侧键','DPI 键']
 const axis=[[26,17],[74,17],[50,19],[6,36],[6,54],[50,31]]
 function note(msg){
   const bar=$('#m8-notice');if(!bar)return
   bar.textContent=msg
   $('#m8-undo').hidden=!undo
 }
 function change(fn,redraw=true){
   const prev=structuredClone(profile())
   fn(profile())
   try{validate(profile())}catch{bank[slot]=prev;render();note('需保留一个左键，已分配的宏至少保留一步。');return}
   undo=prev;remember();if(redraw)render();else note('')
 }
 function render(){
   const p=profile(),el=$('#m8-body')
   if(!el)return
   const news=$('#m8-brief')
   news.textContent=p.dpi[p.level]+' DPI　·　'+p.hz+' Hz　·　'+p.lod+' mm'
   all('.m8-pages button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===screen)))
   if(screen===0){
    el.innerHTML=`<div class="m8-line"><span>接收器版本</span>${segment('edition',['标准 1K','2K 版'],p.edition/1000-1)}</div>
     <div class="m8-cap"><span>灵敏度 · 第 ${p.level+1} 档</span><small>50 – 26,000 DPI</small></div>
     <div class="m8-levels">${p.dpi.map((n,i)=>`<button aria-pressed="${i===p.level}" data-level="${i}" aria-label="第 ${i+1} 档 ${n} DPI"><i style="background:${marks[i]}"></i>${n}</button>`).join('')}</div>
     <div class="m8-dpi"><input type="range" aria-label="灵敏度滑块" min="50" max="26000" step="50" value="${p.dpi[p.level]}"><input type="number" step="1" min="50" max="26000" aria-label="灵敏度数值" value="${p.dpi[p.level]}"></div>
     <div class="m8-cap"><span>回报率</span><small>${1000/p.hz} ms</small></div>
     ${segment('hz',rates.filter(n=>n<=p.edition).map(n=>n+' Hz'),rates.indexOf(p.hz))}
     <div class="m8-line"><span>抬升高度 · LOD</span>${segment('lod',['1 mm','2 mm'],p.lod-1)}</div>
     <p>切换版本会恢复该版默认回报率。原厂调参需有线或 2.4G。</p>`
    const [slider,box]=el.querySelectorAll('input')
    slider.oninput=()=>{box.value=slider.value;news.textContent=slider.value+' DPI　·　'+p.hz+' Hz　·　'+p.lod+' mm'}
    const commit=n=>{
     if(!integer(n,50,26000)){box.value=p.dpi[p.level];note('请输入 50 至 26,000 之间的整数。');return}
     if(p.dpi[p.level]!==n)change(v=>v.dpi[v.level]=n,false)
     slider.value=box.value=n
     news.textContent=n+' DPI　·　'+p.hz+' Hz　·　'+p.lod+' mm'
     const cur=el.querySelector('[data-level][aria-pressed=true]')
     cur.lastChild.nodeValue=n;cur.setAttribute('aria-label','第 '+(p.level+1)+' 档 '+n+' DPI')
    }
    slider.onchange=()=>commit(slider.valueAsNumber)
    box.onchange=()=>commit(box.valueAsNumber)
    box.onkeydown=e=>{if(e.key==='Enter')box.blur()}
   }else if(screen===1){
    el.innerHTML=`<div class="m8-keymap"><div><img data-m8-src="front" src="${file('front')}" alt="M800PRO 六键位置图">
      ${axis.map(([x,y],i)=>`<button data-keynum="${i}" style="left:${x}%;top:${y}%" aria-label="${keys[i]}" aria-pressed="${selected===i}">${i+1}</button>`).join('')}</div>
      <div>${keys.map((k,i)=>`<button data-keynum="${i}" aria-pressed="${selected===i}"><small>${i+1}　${k}</small><span>${p.keys[i]}</span></button>`).join('')}</div></div>
      <label class="m8-line">${keys[selected]}<select aria-label="按键功能">${options(actions,actions.indexOf(p.keys[selected]))}</select></label>
      <p>按原厂驱动编号。先点鼠标上的数字，再选择功能。</p>`
    el.querySelector('select').onchange=e=>change(v=>v.keys[selected]=actions[+e.target.value])
   }else if(screen===2){
    el.innerHTML=`<div class="m8-cap"><span>工作模式</span><small>本地偏好</small></div>
    ${segment('power',power,p.power)}
    <label class="m8-line">休眠等待（分钟）<input type="number" min="1" max="60" data-num="sleep" value="${p.sleep}"></label>
    <label class="m8-line">按键去抖（ms）<input type="number" min="0" max="50" data-num="debounce" value="${p.debounce}"></label>
    <label class="m8-line">移动唤醒<input type="checkbox" ${p.wake?'checked':''}></label>
    <p>这里的数值范围用于规划。设备实际支持的范围和电量需连接实物核实。</p>`
    for(const input of el.querySelectorAll('[data-num]'))input.onchange=()=>{
      const value=input.valueAsNumber
      if(!integer(value,+input.min,+input.max)){input.value=p[input.dataset.num];note('请输入 '+input.min+' 至 '+input.max+' 的整数。');return}
      change(v=>v[input.dataset.num]=value,false)
    }
    el.querySelector('[type=checkbox]').onchange=e=>change(v=>v.wake=e.target.checked)
   }else{
    el.innerHTML=`<div class="m8-cap"><span>宏序列</span><small>${p.macro.length} / 24 步</small></div>
     <div class="m8-macro"><select aria-label="选择宏步骤">${options(steps,0)}</select><button data-add ${p.macro.length===24?'disabled':''}>添加步骤</button></div>
     <ol>${p.macro.map((a,i)=>`<li>${nums(i+1)}　${a}<button data-cut="${i}" aria-label="移除第 ${i+1} 步">${icon('close')}</button></li>`).join('')}</ol>
     <p>在「按键」中选择“宏序列”即可关联。仅编辑步骤，不监听键盘，也不执行输入。</p>`
   }
   note('')
 }
 function connect(){
   active=$('#lab-driver');const host=active
   const lab=host.closest('.lab-side')
   lab.classList.add('m8-lab');lab.querySelector('.lab-sim').textContent='本地方案'
   lab.querySelector('.lab-tree').open=true
   lab.querySelector('[data-i="1"]').textContent='鼠标设置'
   const extras=document.createElement('div')
   extras.className='m8-extras'
   extras.innerHTML=`<div class="m8-views">${['hero','top','side','front','bottom'].map((k,i)=>`<button data-do="view-${k}">${['斜视','俯视','左侧','正面','底部'][i]}</button>`).join('')}</div>
     <div class="m8-lightline"><span data-finish>${finish()}</span>${swatches()}<button id="m8-studio" aria-expanded="false">棚拍 ${icon('light')}</button>
     <button id="m8-capture" title="保存当前视角 PNG">保存图片</button></div>
     <div class="m8-lighttools" hidden><div class="m8-looks">${product.lights.map((n,i)=>`<button data-do="lamp" data-i="${i}" aria-pressed="${settings[product.id].light===i}">${n}</button>`).join('')}</div><label>亮度<input type="range" aria-label="棚拍亮度" min="60" max="130" value="${Math.round(intensity*100)}"></label><label>光位<input type="range" aria-label="棚拍光位" min="-180" max="180" value="${azimuth}"></label></div>`
   $('.model .console').prepend(extras)
   extras.querySelectorAll('[data-tone]').forEach(b=>b.onclick=()=>choose(+b.dataset.tone))
   $('#m8-studio').onclick=e=>{
     const tools=$('.m8-lighttools');tools.hidden=!tools.hidden;e.currentTarget.setAttribute('aria-expanded',String(!tools.hidden))
   }
   extras.oninput=()=>{const [a,b]=extras.querySelectorAll('input');intensity=a.value/100;azimuth=+b.value;window.dispatchEvent(new Event('nova-m800-studio'))}
   $('#m8-capture').onclick=()=>window.dispatchEvent(new Event('nova-m800-snapshot'))
   host.innerHTML=`<div class="m8-options"><div class="m8-heading"><div><strong id="m8-link"></strong><span id="m8-brief"></span></div><button data-do="manage">匹配设备 ${icon('arrow')}</button></div>
     <p id="m8-limit"></p>
     <div class="m8-bank"><select aria-label="切换本地方案">${options([1,2,3,4,5].map(n=>'方案 '+nums(n)),slot)}</select><small id="m8-save">${saved===null?'初始方案':saved?'已存本机':'仅本次预览'}</small>
     <button id="m8-import">导入</button><button id="m8-export">导出</button><input type="file" hidden accept="application/json,.json" id="m8-file"></div>
     <div class="m8-pages">${['性能','按键','电源','宏'].map((name,i)=>`<button data-page="${i}">${name}</button>`).join('')}</div>
     <div id="m8-body"></div>
     <div id="m8-notice" role="status"></div>
     <div class="m8-foot"><button id="m8-undo" hidden>撤销上一步</button><button id="m8-reset">重置当前方案</button></div></div>`
   status();render()
   host.querySelector('.m8-bank select').onchange=e=>{slot=Number(e.target.value);undo=null;remember();render()}
   host.onclick=e=>{
     const b=e.target.closest('button');if(!b)return
     const a=b.dataset
     if('level'in a)change(v=>v.level=+a.level)
     if('keynum'in a){selected=+a.keynum;render()}
     if('page'in a){screen=+a.page;render()}
     if('add'in a)change(v=>v.macro.push(steps[+$('#m8-body select').value]))
     if('cut'in a)change(v=>v.macro.splice(+a.cut,1))
     if(a.option){
       const j=+a.idx
       if(b.getAttribute('aria-pressed')==='true')return
       change(v=>{
         if(a.option==='edition'){v.edition=j?2000:1000;v.hz=j?500:1000}
         else if(a.option==='hz')v.hz=rates[j]
         else if(a.option==='lod')v.lod=j+1
         else if(a.option==='power')v.power=j
       })
     }
   }
   $('#m8-export').onclick=()=>download(new Blob([JSON.stringify(profile(),null,2)],{type:'application/json'}),'NOVA-M800PRO-3395-'+nums(slot+1)+'.json')
   const fileInput=$('#m8-file')
   $('#m8-import').onclick=()=>fileInput.click()
   fileInput.onchange=async()=>{
     const f=fileInput.files[0],idx=slot;fileInput.value='';if(!f)return
     try{
       if(f.size>32768)throw Error()
       const loaded=validate(JSON.parse(await f.text()))
       if(host!==active||slot!==idx)return
       change(v=>Object.assign(v,loaded));note('已导入到当前方案，可撤销。')
     }catch{if(host===active)note('未更改。请选择本页导出的 3395 方案 JSON。')}
   }
   $('#m8-undo').onclick=()=>{if(undo){bank[slot]=undo;undo=null;remember();render();note('已撤销。')}}
   $('#m8-reset').onclick=()=>{change(v=>Object.assign(v,create()));note('已重置本地方案，可撤销。')}
 }
 function leave(){active=null}
 function flat(){const tools=$('.m8-extras');if(tools)tools.hidden=true}
 return {init,draw,connect,leave,rig,status,finish,flat,capture}
})()

