'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const icons = {
    cube:'M3 7 12 2 21 7v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10',
    layer:'M2 7 12 2 22 7 12 12zM2 12l10 5 10-5M2 17l10 5 10-5',
    spin:'M3 9c2-5 15-5 18 1 3 7-10 10-17 5m0 0 1 5m-1-5 5-1',
    reset:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
    close:'M5 5l14 14M5 19 19 5',cross:'M6 6l12 12M6 18 18 6',
    expand:'M3 9V4h6M15 4h6v5M21 15v5h-6M9 20H3v-5',
    shrink:'M9 4v5H3M21 9h-6V4m0 16v-5h6M3 15h6v5',
    left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',
    arrow:'M5 19 19 5M5 5h14v14',chevron:'m9 5 7 7-7 7',
    moon:'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
    sun:'M7 12a5 5 0 1 1 10 0 5 5 0 1 1-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    camera:'M2 7h5l2-3h6l2 3h5v13H2zM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
    share:'M12 15V3M7 8l5-5 5 5M5 11H3v10h18V11h-2',
    link:'m9 15 6-6M7 10l-3 3a5 5 0 0 0 7 7l3-3m-4-10 3-3a5 5 0 0 1 7 7l-3 3',
    download:'M12 3v13M7 11l5 5 5-5M3 16v5h18v-5',
    github:'M12 1a11 11 0 0 0-3.48 21.44c.56.1.76-.24.76-.53v-2.07c-3.1.68-3.76-1.33-3.76-1.33-.5-1.29-1.24-1.64-1.24-1.64-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15 1 1.71 2.61 1.22 3.24.93.1-.73.39-1.22.71-1.5-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.43-2.21 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.14a10.64 10.64 0 0 1 5.56 0c2.12-1.44 3.05-1.14 3.05-1.14.61 1.54.23 2.68.11 2.96a4.32 4.32 0 0 1 1.15 3c0 4.29-2.61 5.23-5.1 5.51.4.35.76 1.03.76 2.07v3.08c0 .3.2.64.77.53A11 11 0 0 0 12 1Z'
  };
  function icon(el,key) {
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg>';
  }
  document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
  const copy = {
    desk:['3D 展台','3D Studio'],wall:['外设墙','Gear Wall'],language:['Switch to English','切换至中文'],
    night:['暗色影棚','Dark studio'],day:['亮色影棚','Light studio'],share:['分享与海报','Share & poster'],
    exit:['回到工作台','Back to workspace'],explode:['一键拆解','Explode'],assemble:['重新组装','Assemble'],
    parts:['部件目录','Parts'],all:['查看整机','All parts'],split:['拆解程度','Separation'],
    aim:['拖动旋转 · 点选部件 · 双击复位','Drag to rotate · Click a part · Double-click to reset'],
    spin:['自动旋转','Turntable'],pause:['暂停旋转','Pause'],reset:['复位','Reset'],
    expand:['专注模式','Focus mode'],shrink:['退出专注模式','Leave focus mode'],
    retry:['重新载入 3D','Retry 3D'],prev:['上一件','Previous'],next:['下一件','Next'],
    collection:['全部藏品','Collection'],counts:['3 把键盘 · 4 只鼠标','3 keyboards · 4 mice'],
    pick:['选一件去展台试配色，再回来拍张合影。','Pick a piece, try a new finish, then come back for a group shot.'],
    rendering:['正在还原这面墙的配色…','Restoring the shared finishes…'],
    preview:['部分试色尚未载入，暂时显示原色。','Showing original finishes where custom colors could not load.'],
    note:['内部结构为展示示意。展厅不读写硬件。','Illustrative assemblies. No hardware access.'],
    guide:['搭建自己的墙','Build your own wall'],photo:['整墙海报','Wall poster'],
    close:['关闭','Close'],save:['保存海报','Save poster'],copy:['复制链接','Copy link'],
    copied:['已复制当前视图链接','Link to this view copied'],manual:['请选择并复制链接','Select and copy this link'],
    loading:['正在载入 3D','Loading 3D'],failed:['静态预览 · 3D 加载失败','Static preview · 3D unavailable'],
    still:['静态预览 · 可在整机和拆解图间切换','Static preview · Toggle assembled and exploded views'],
    flat:['当前为静态预览。启用 WebGL 后可单独查看部件。','Static preview. Enable WebGL to isolate parts.'],
    model:['加载交互模型','Load 3D model'],error:['保存失败，请重试','Could not save. Please retry.'],
    poster:['外设海报','Product poster'],format:['海报尺寸','Poster size'],
    wide:['横版 16:9','Wide 16:9'],tall:['竖版 4:5','Tall 4:5'],
    tryPaint:['试配色','Recolor'],done:['收起','Done'],looks:['配色方案','Color sets'],
    original:['原色','Original'],matcha:['抹茶','Matcha'],blossom:['樱花','Blossom'],
    dusk:['紫暮','Violet'],ember:['炭火','Ember'],custom:['自定义','Custom'],concept:['试色','Concept'],
    base:['主色','Primary'],second:['辅色','Secondary'],accent:['点缀','Accent'],
    source:['在 GitHub 上查看项目并点 Star','Open the project on GitHub to star it'],
    sets:['整墙搭配','Wall color sets'],mine:['我的','Mine'],
    nightfall:['极夜','Nightfall'],bloom:['花期','Bloom'],lava:['熔岩','Lava'],
    lighting:['墙面灯光','Wall lighting'],ocean:['深海','Deep sea'],sunset:['落日','Sunset'],
    aurora:['极光','Aurora'],classic:['原色','Graphite']
  };
  const catalog = window.NOVA_CATALOG;
  const embedded = window.NOVA_EMBEDDED === true;
  const stills = window.NOVA_ART;
  const art = (id,variant='')=>stills?.[id+variant] || 'art/'+id+variant+'.webp';
  const params = new URLSearchParams(location.search);
  // Only public sample styles and view settings may enter the URL.
  const looks = {
    ocean:['#8dbbec','#39557a','#272b51'],
    sunset:['#f6c497','#8f5557','#47263e'],
    aurora:['#80eed4','#28646a','#3a337b'],
    classic:['#acb4bb','#555961','#24272c']
  };
  let finish=Object.hasOwn(looks,params.get('light')) ? params.get('light') : 'ocean';
  const lightButtons = Object.entries(looks).map(([name,[lit,,low]])=>{
    const button=document.createElement('button');
    button.dataset.look=name;
    button.dataset.label=name;
    button.style.setProperty('--lit',lit);
    button.style.setProperty('--low',low);
    button.onclick=()=>{setFinish(name);updateSets();};
    return button;
  });
  $('lights').append(...lightButtons);
  function setFinish(name) {
    finish=name;
    for (const button of lightButtons) button.setAttribute('aria-pressed',String(button.dataset.look===finish));
    ['--lit','--mid','--low'].forEach((key,i)=>$('rack').style.setProperty(key,looks[finish][i]));
  }
  setFinish(finish);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lang = params.get('lang')==='zh' ? 0 : params.get('lang')==='en' ? 1 :
    Number(!embedded && !navigator.language.startsWith('zh'));
  let night = params.get('theme')==='dark';
  let index = 0, item = catalog[0], mode = 'idle', isWall = false, stage = null;
  let revision = 0, abort, loadingTimer, drag = null, spinning = false, frame = 0, tween = null, last = 0;
  let paused = false, expanded = false, staticOpen = null, desired = null;
  const canvas = $('model'), range = $('split');
  const tr = key => copy[key][lang];
  const num = n => String(n).padStart(2,'0');
  const clamp = (n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const txt = (id,s)=>$(id).textContent=s;
  const pressed = (id,flag)=>$(id).setAttribute('aria-pressed',String(flag));
  const label = (el,key)=>{
    el.setAttribute('aria-label',tr(key));
    if (el.tagName!=='CANVAS') el.title=tr(key);
  };
  const paints = new Map();
  const recipes = {
    original:null,
    matcha:['#d9eed6','#628e89','#ffdc82'],
    blossom:['#fff0df','#eea4a9','#bb3257'],
    dusk:['#afaeec','#50438b','#68ebdf'],
    ember:['#353c4a','#1a1e2a','#ff722f']
  };
  const recipe = colors => Object.keys(recipes).find(key=>String(recipes[key])===String(colors))||
    forDevice(item,colors)||'custom';
  const choices = ['primaryColor','secondaryColor','accentColor'].map($);
  let choosing=false;
  const tint = ()=>mode==='live'?paints.get(item.id)||null:null;
  function paintName() {
    const colors=tint();
    return colors?tr('concept')+' · '+tr(recipe(colors)):item.brand[lang]+' · '+item.color[lang];
  }
  function renderPaint() {
    const colors=tint();
    const selected=recipe(colors);
    const vendor=document.createElement('span');
    if(!colors) vendor.textContent=item.brand[lang]+' · ';
    $('paint').replaceChildren(vendor,colors?paintName():item.color[lang]);
    $('paint').title=paintName();
    $('swatches').replaceChildren(...(colors||item.swatches).map((color,i)=>{
      const swatch=document.createElement('i');
      swatch.style.background=color;
      if (choices[i].value!==color) choices[i].value=color;
      return swatch;
    }));
    for(const b of $('samples').children) {
      const key=b.dataset.key;
      b.setAttribute('aria-pressed',String(selected===key));
      label(b,key);
      if(!recipes[key]) b.textContent=tr(key);
    }
  }
  function choose(open) {
    choosing=open;
    $('palette').hidden=!open;
    $('story').hidden=open;
    $('paintToggle').setAttribute('aria-expanded',String(open));
    txt('paintToggle',tr(open?'done':'tryPaint'));
    if(open && stage?.solo>=0) isolate(-1);
  }
  function paint(colors) {
    if(mode!=='live') return;
    if(colors) paints.set(item.id,colors);
    else {
      paints.delete(item.id);
      if(mounted.has(item.id)) frontImage(index);
    }
    stage.setPaint(colors);
    if(stage.solo>=0) isolate(-1);
    renderPaint();
    schedule();
  }
  $('paintToggle').onclick=()=>choose(!choosing);
  $('samples').replaceChildren(...Object.entries(recipes).map(([key,colors])=>{
    const button=document.createElement('button');
    button.dataset.key=key;
    if(colors) {
      const swatch=document.createElement('i');
      ['--a','--b','--c'].forEach((name,i)=>swatch.style.setProperty(name,colors[i]));
      button.append(swatch);
    }
    button.onclick=()=>paint(colors);
    return button;
  }));
  for(const input of choices) input.oninput=()=>paint(choices.map(el=>el.value));
  function updateWords() {
    document.documentElement.lang = lang?'en':'zh-CN';
    document.documentElement.toggleAttribute('data-night',night);
    document.querySelector('meta[name=theme-color]').content = night?'#0b0f18':'#f6f7fa';
    document.querySelectorAll('[data-copy]').forEach(el=>el.textContent=tr(el.dataset.copy));
    document.querySelectorAll('[data-label]').forEach(el=>label(el,el.dataset.label));
    txt('language',lang?'中文':'EN');
    icon($('theme'),night?'sun':'moon');
    label($('theme'),night?'day':'night');
    $('guide').href='https://github.com/louieshadow1/nova-gear'+(lang?'/blob/main/README.en.md':'#快速上手');
    $('link').hidden = embedded || !/^https?:$/.test(location.protocol);
    $('guide').hidden = $('source').hidden = embedded;
    $('exit').hidden = !embedded;
    txt('paintToggle',tr(choosing?'done':'tryPaint'));
    if(isWall) wallNote(wallState);
    if(mode==='failed') txt('notice',tr('failed'));
    if(mode==='loading' && $('notice').textContent) txt('notice',tr('loading'));
    updateItem();
  }
  function updateItem() {
    document.title = (isWall?tr('wall'):item.short)+' · NOVA GEAR';
    txt('line1',item.name[0]);
    txt('line2',item.name[1]);
    txt('category',item.type==='mouse'?'WIRELESS MOUSE':'MECHANICAL KEYBOARD');
    txt('number',num(index+1)+' / '+num(catalog.length));
    renderPaint();
    txt('story',item.story[lang]);
    $('viewer').classList.toggle('mouse',item.type==='mouse');
    txt('total',num(item.en.length));
    for (const [i,btn] of [...$('devices').children].entries()) {
      btn.setAttribute('aria-pressed',String(index===i));
      btn.title = lang?catalog[i].short:catalog[i].kit;
      $('rack').children[i].title = btn.title;
    }
    $('poster').alt = lang ? item.short : item.kit;
    controls();
  }
  function controls() {
    const live = mode==='live';
    const single = live && stage.solo>=0;
    const spread = live ? stage.spread : staticOpen ? 1 : staticOpen===false ? 0 : item.spread||0;
    const next = single?'all':(live?tween?.to===1 || (!tween && spread>=.99):staticOpen)?'assemble':'explode';
    $('explode').lastElementChild.textContent = tr(next);
    icon($('explode').firstElementChild,next==='explode'?'layer':'cube');
    $('whole').hidden = !single;
    $('paintToggle').disabled=!live;
    if (single) {
      $('whole').lastElementChild.textContent = (lang?item.en:item.zh)[stage.solo];
      $('whole').title=tr('all');
    }
    for (const id of ['split','assemble','unpack']) $(id).disabled = !live || single;
    for (const id of ['spin','reset']) $(id).disabled = !live;
    $('retry').hidden = mode!=='failed' && mode!=='deferred';
    txt('retry',tr(mode==='deferred'?'model':'retry'));
    txt('guidance',tr(live?'aim':mode==='failed'?'still':mode==='deferred'?'model':'loading'));
    label($('spin'),spinning?'pause':'spin');
    pressed('spin',spinning);
    label($('focus'),expanded?'shrink':'expand');
    icon($('focus'),expanded?'shrink':'expand');
    pressed('focus',expanded);
    readout(spread);
  }
  function readout(amount) {
    const percent = Math.round(amount*100);
    range.value = String(percent);
    range.style.setProperty('--pct',percent+'%');
    txt('value',percent+'%');
  }
  function preview() {
    $('poster').src = art(item.id,staticOpen ? '-open' : item.spread && staticOpen===false ? '-shut' : '');
    $('poster').hidden = false;
    canvas.hidden = true;
  }
  const size = () => {
    if(mode!=='live'||isWall||!canvas.clientWidth) return;
    const {clientWidth:w,clientHeight:h} = canvas;
    stage.size(w,h,Math.min(2,Math.max(devicePixelRatio,1.25),2000/w,1600/h));
    schedule();
  };
  new ResizeObserver(size).observe(canvas.parentElement);

  async function modelData(device,signal) {
    let body;
    if (embedded || window.NOVA_MODELS) {
      const data = embedded ? parent.NOVA.files['assets/'+device.id+'/model.glb'] : window.NOVA_MODELS[device.id];
      const source = atob(data);
      const bytes = new Uint8Array(source.length);
      for(let i=0;i<source.length;i++) bytes[i]=source.charCodeAt(i);
      body = new Blob([bytes]).stream();
    } else {
      const response = await fetch('models/'+device.id+'.bin',{signal});
      if(!response.ok) throw Error('Model HTTP '+response.status);
      body = response.body;
    }
    return new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  function fallback() {
    stop();
    mode='failed';
    choose(false);
    renderPaint();
    preview();
    txt('notice',tr('failed'));
    controls();
  }
  async function load() {
    const ticket = ++revision;
    const device = item;
    abort?.abort();
    abort = new AbortController();
    clearTimeout(loadingTimer);
    mode='loading';
    controls();
    txt('notice','');
    loadingTimer=setTimeout(()=>txt('notice',tr('loading')),750);
    try {
      if(!window.THREE || !window.DecompressionStream) throw Error('3D unavailable');
      if(!stage) stage = new DisplayStage(canvas);
      const raw = await modelData(device,abort.signal);
      if(ticket!==revision) return;
      const parsed = await DisplayStage.decode(raw);
      if(ticket!==revision) return;
      stage.install(parsed,device);
      stage.setPaint(paints.get(device.id));
      stage.spread = staticOpen===null ? device.spread||0 : Number(staticOpen);
      if(desired) Object.assign(stage,desired);
      desired = null;
      mode = 'live';
      renderPaint();
      canvas.hidden = false;
      size();
      stage.draw();
      $('poster').hidden = true;
      txt('notice','');
      controls();
      if($('capture').open) refreshPoster();
    } catch (e) {
      if(ticket===revision) fallback();
    } finally {
      if(ticket===revision) clearTimeout(loadingTimer);
    }
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    ++revision;
    clearTimeout(loadingTimer);
    abort?.abort();
    if(isWall) {
      mode='idle';
      wallNote('preview');
    } else fallback();
  });
  canvas.addEventListener('webglcontextrestored',()=>{ if(!isWall) load(); });

  function stop() {
    spinning=false;
    tween=null;
    cancelAnimationFrame(frame);
    last=frame=0;
    drag=null;
  }
  function schedule() {
    if(!frame && !paused && !document.hidden && !isWall && mode==='live') frame=requestAnimationFrame(draw);
  }
  function draw(now) {
    frame=0;
    if(paused || isWall || mode!=='live') return;
    if(spinning) stage.yaw+=Math.min(now-(last||now),80)*.023;
    last=now;
    if(tween) {
      const t=clamp((now-tween.time)/690,0,1);
      stage.spread=tween.from+(tween.to-tween.from)*t*t*(3-2*t);
      readout(stage.spread);
      if(t===1) { tween=null; controls(); }
    }
    stage.draw();
    if(tween||spinning) schedule();
  }
  document.addEventListener('visibilitychange',()=>{last=0; schedule();});
  function pose(spread) {
    if(mode!=='live') return;
    stage.solo=-1;
    stage.zoom=1;
    if(reduced.matches || spread===stage.spread) {
      tween=null;
      stage.spread=spread;
    } else tween={from:stage.spread,to:spread,time:performance.now()};
    controls();
    schedule();
  }
  function isolate(i) {
    if(mode!=='live') return;
    stop();
    stage.solo=i;
    if(i>=0) choose(false);
    stage.zoom=1;
    controls();
    schedule();
  }
  function reset() {
    if(mode!=='live') return;
    stop();
    stage.setPose(...item.angle);
    stage.zoom=1;
    stage.spread=item.spread||0;
    stage.solo=-1;
    controls();
    schedule();
  }
  function focus(value) {
    expanded=value;
    document.body.classList.toggle('focus',value);
    for (const el of document.querySelectorAll('.mast,.title,.description,.rail,footer')) el.inert=value;
    controls();
    $('focus').focus({preventScroll:true});
    size();
  }
  $('focus').onclick=()=>focus(!expanded);
  $('spin').onclick=()=>{
    spinning=!spinning; last=0;
    controls();
    schedule();
  };
  $('reset').onclick=reset;
  $('retry').onclick=load;
  $('whole').onclick=()=>isolate(-1);
  $('assemble').onclick=()=>pose(0);
  $('unpack').onclick=()=>pose(1);
  $('explode').onclick=()=>{
    if(mode!=='live') {
      staticOpen=!staticOpen;
      desired=null;
      preview();
      controls();
    } else if(stage.solo>=0) isolate(-1);
    else pose((tween?tween.to:stage.spread)>=.99?0:1);
  };
  range.oninput=()=>{
    tween=null;
    stage.spread=Number(range.value)/100;
    controls();schedule();
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || mode!=='live') return;
    spinning=false;
    controls();
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:stage.yaw,pitch:stage.pitch,moved:false};
  };
  canvas.onpointermove=e=>{
    if(!drag || e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved && Math.hypot(dx,dy)<5) return;
    drag.moved=true;
    stage.yaw=drag.yaw-dx*.45;
    stage.pitch=clamp(drag.pitch+dy*.4,-115,115);
    schedule();
  };
  canvas.onpointerup=e=>{
    if(!drag || e.pointerId!==drag.id) return;
    const tap=!drag.moved;
    drag=null;
    if(tap && mode==='live') {
      const pick=stage.pick(e.clientX,e.clientY);
      if(pick!=null) isolate(stage.solo===pick?-1:pick);
    }
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{ if(drag?.id===e.pointerId) drag=null; };
  canvas.ondblclick=reset;
  canvas.onwheel=e=>{
    if(!expanded||mode!=='live'||e.ctrlKey) return;
    e.preventDefault();
    stage.zoom=clamp(stage.zoom*Math.exp(-e.deltaY*.001),.5,3);
    schedule();
  };
  canvas.onkeydown=e=>{
    if(mode!=='live') return;
    if(e.key.startsWith('Arrow')) {
      e.preventDefault();
      spinning=false;
      if(e.key==='ArrowLeft') stage.yaw+=10;
      if(e.key==='ArrowRight') stage.yaw-=10;
      stage.pitch=clamp(stage.pitch+(e.key==='ArrowUp'?-10:e.key==='ArrowDown'?10:0),-115,115);
      controls();schedule();
    } else if(e.key===' '||e.key==='Enter') {
      e.preventDefault();$('explode').click();
    } else if(e.key==='Home') { e.preventDefault();reset(); }
    else if(['+','=','-'].includes(e.key)) {
      stage.zoom=clamp(stage.zoom*(e.key==='-'?.9:1.1),.5,3);
      schedule();
    }
  };

  function dialog(id) {
    paused=true;
    const box=$(id);
    box.onclose=()=>{paused=false;last=0;schedule();};
    box.showModal();
    box.scrollTop=0;
  }
  document.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>el.closest('dialog').close());
  document.querySelectorAll('dialog').forEach(box=>box.onclick=e=>{
    const {left,right,top,bottom}=box.getBoundingClientRect();
    if(e.target===box && (e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)) box.close();
  });
  $('parts').onclick=()=>{
    const live=mode==='live';
    txt('partName',live?item.short:tr('flat'));
    const labels=[tr('all'),...(lang?item.en:item.zh)];
    $('pieces').replaceChildren(...labels.map((word,i)=>{
      const button=document.createElement('button');
      const number=document.createElement('b');
      number.textContent=i?num(i):'—';
      button.append(number,word);
      button.disabled=!live;
      button.setAttribute('aria-pressed',String(live && i-1===stage.solo));
      button.onclick=()=>{isolate(i-1);$('directory').close();};
      return button;
    }));
    dialog('directory');
  };
  // Use a fresh orthographic render for the pegboard. Reuse the current
  // model before releasing it, so recoloring locally needs no second download.
  const mounted = new Map();
  const colorCode = colors=>colors?.join('').replaceAll('#','')||'';
  const parseColors = code=>/^[a-f0-9]{18}$/i.test(code||'') ?
    code.toLowerCase().match(/.{6}/g).map(hex=>'#'+hex) : null;
  // The three collections use front views rendered from the same material colors
  // as the studio. Switching the entire wall never has to fetch seven models.
  const lighting={original:'ocean',nightfall:'aurora',bloom:'sunset',lava:'classic'};
  const setNames=Object.keys(catalog[0].sets);
  const forDevice=(dev,colors)=>setNames.find(key=>colorCode(dev.sets[key])===colorCode(colors));
  const currentSet=()=>!paints.size?'original':
    setNames.find(key=>catalog.every(dev=>forDevice(dev,paints.get(dev.id))===key))||'mine';
  let savedWall=null;
  function updateSets() {
    const name=currentSet();
    if(name==='mine') {
      // Retain the last custom wall and its rendered thumbnails in memory only.
      const images=new Map(savedWall?.images);
      catalog.forEach((dev,i)=>{
        const code=colorCode(paints.get(dev.id));
        if(images.get(dev.id)?.code!==code) images.delete(dev.id);
        if(code && mounted.get(dev.id)===code) {
          images.set(dev.id,{code,src:$('rack').children[i].querySelector('img').src});
        }
      });
      savedWall={colors:new Map(paints),finish,images};
    }
    for(const button of $('sets').children) {
      button.hidden=button.dataset.set==='mine'&&!savedWall;
      button.setAttribute('aria-pressed',String(name===button.dataset.set));
    }
  }
  function useSet(name) {
    paints.clear();
    if(name==='mine') {
      for(const [id,paint] of savedWall.colors) paints.set(id,paint);
      setFinish(savedWall.finish);
    } else {
      if(name!=='original') catalog.forEach(dev=>paints.set(dev.id,dev.sets[name]));
      setFinish(lighting[name]);
    }
  }
  for(const button of $('sets').children) button.onclick=()=>{
    useSet(button.dataset.set);
    restoreFinishes();
  };
  function frontImage(i,source,code) {
    const device=catalog[i];
    $('rack').children[i].querySelector('img').src=source||art(device.id,'-face');
    $('devices').children[i].querySelector('img').src=source||art(device.id,'-thumb');
    if(code) mounted.set(device.id,code);
    else mounted.delete(device.id);
  }
  function renderFront() {
    const device=stage.device, i=catalog.indexOf(device);
    const code=colorCode(paints.get(device.id));
    if(code===(mounted.get(device.id)||'')) return;
    if(!code) return frontImage(i);
    const name=forDevice(device,paints.get(device.id));
    if(name) return frontImage(i,art(device.id,'-'+name),code);
    const {yaw,pitch,roll,spread,zoom,solo}=stage;
    try {
      stage.setPose(device.id==='mchose-a7-v2-pro'?180:0,90);
      stage.spread=0;
      stage.solo=-1;
      stage.zoom=1;
      if(device.type==='keyboard') stage.size(960,440);
      else stage.size(480,600);
      stage.draw();
      frontImage(i,canvas.toDataURL('image/webp',.93),code);
    } finally {
      Object.assign(stage,{yaw,pitch,roll,spread,zoom,solo});
    }
  }
  let wallState='';
  function wallNote(state) {
    wallState=state;
    txt('wallStatus',state?tr(state):'');
    $('wallLoad').hidden=state!=='preview';
    $('photo').disabled=$('share').disabled=state==='rendering';
  }
  async function restoreFinishes(force=false) {
    const ticket=++revision;
    clearTimeout(loadingTimer);
    abort?.abort();
    const needed=[];
    catalog.forEach((device,i)=>{
      const paint=paints.get(device.id);
      if(colorCode(paint)===(mounted.get(device.id)||'')) return;
      const name=forDevice(device,paint), code=colorCode(paint);
      const saved=savedWall?.images.get(device.id);
      if(!paint) frontImage(i);
      else if(name) frontImage(i,art(device.id,'-'+name),code);
      else if(saved?.code===code) frontImage(i,saved.src,code);
      else {
        if(mounted.has(device.id)) frontImage(i);
        needed.push(device);
      }
    });
    updateSets();
    if(!needed.length) return wallNote('');
    if(!force && navigator.connection?.saveData && !embedded && !window.NOVA_MODELS) return wallNote('preview');
    abort=new AbortController();
    mode='idle';
    wallNote('rendering');
    try {
      if(!stage) stage=new DisplayStage(canvas);
      for(const device of needed) {
        const raw=await modelData(device,abort.signal);
        if(ticket!==revision) return;
        const parsed=await DisplayStage.decode(raw);
        if(ticket!==revision) return;
        stage.install(parsed,device);
        stage.setPaint(paints.get(device.id));
        renderFront();
        stage.clear();
      }
      updateSets();
      wallNote('');
    } catch {
      if(ticket===revision) {updateSets();wallNote('preview');}
    }
  }
  $('wallLoad').onclick=()=>restoreFinishes(true);
  function change(i,wall=false,view=null,fromLink=false) {
    stop();
    if(mode==='live' && !isWall && !fromLink && (wall || i!==index)) {
      try { renderFront(); } catch { /* Try again with the public model on the wall. */ }
    }
    wallNote('');
    isWall=wall;
    choose(false);
    if(expanded) focus(false);
    index=(i+catalog.length)%catalog.length;
    const next=catalog[index];
    const reuse=mode==='live' && next===item;
    item=next;
    $('bench').hidden=wall;
    $('collection').hidden=!wall;
    pressed('desk',!wall);
    pressed('wall',wall);
    staticOpen=null;
    desired=view;
    if(!reuse) {
      ++revision;
      clearTimeout(loadingTimer);
      abort?.abort();
      stage?.clear();
      mode='idle';
    }
    updateItem();
    if(wall) {
      $('rack').querySelectorAll('img').forEach(img=>img.loading='eager');
      restoreFinishes();
      return;
    }
    const tab=$('devices').children[index];
    $('devices').scrollLeft=tab.offsetLeft-$('devices').offsetLeft-($('devices').clientWidth-tab.offsetWidth)/2;
    if(reuse) {
      stage.setPaint(tint());
      reset();
      if(view) Object.assign(stage,view);
      controls();size();
      return;
    }
    preview();
    if(navigator.connection?.saveData && !embedded && !window.NOVA_MODELS) {
      mode='deferred';
      controls();
    } else load();
  }
  function route() {
    const [id,poseString,colors]=location.hash.slice(1).split('~');
    const i=catalog.findIndex(d=>d.id===id);
    const state=poseString?.split(',').map(Number);
    let restore=null;
    if(i>=0 && state?.length===6 && state.every(Number.isFinite)) {
      const [yaw,pitch,roll,split,solo,zoom]=state;
      restore={yaw:yaw%360,pitch:clamp(pitch,-115,115),roll:roll%360,
        spread:clamp(split/100,0,1),solo:clamp(Math.round(solo),-1,catalog[i].en.length-1),zoom:clamp(zoom/100,.5,3)};
    }
    if(id==='wall') {
      if(setNames.includes(poseString)) {
        useSet(poseString);
        const light=new URLSearchParams(location.search).get('light');
        if(Object.hasOwn(looks,light)) setFinish(light);
      } else {
        paints.clear();
        const schemes=poseString?.split(',')||[];
        catalog.forEach((dev,k)=>{
          const set=parseColors(schemes[k]);
          if(set) paints.set(dev.id,set);
        });
      }
    } else if(i>=0) {
      const set=parseColors(colors);
      if(set) paints.set(id,set);
      else {
        paints.delete(id);
        if(mounted.has(id)) frontImage(i);
      }
    }
    change(i<0?0:i,id==='wall',restore,true);
  }
  function select(i,wall=false) {
    const id=wall?'wall':catalog[(i+catalog.length)%catalog.length].id;
    if(!embedded) history.replaceState(null,'','#'+id);
    change(i,wall);
  }
  for (const [i,device] of catalog.entries()) {
    for(const isBoard of [false,true]) {
      const button=document.createElement('button'), pic=new Image(), name=document.createElement('span');
      button.className=isBoard?'hung '+device.type:'device';
      pic.alt='';
      pic.draggable=false;
      if(isBoard) pic.loading='lazy';
      pic.src=art(device.id,isBoard?'-face':'-thumb');
      name.textContent=device.short;
      button.append(pic,name);
      button.onclick=()=>{
        select(i);
        if(isBoard||matchMedia('(max-width:720px)').matches) window.scrollTo(0,0);
        if(isBoard) $('desk').focus({preventScroll:true});
      };
      $(isBoard?'rack':'devices').append(button);
    }
  }
  window.addEventListener('hashchange',route);
  $('prev').onclick=()=>select(index-1);
  $('next').onclick=()=>select(index+1);
  $('home').onclick=()=>select(0);
  $('wall').onclick=()=>{if(!isWall) select(index,true);};
  $('desk').onclick=()=>{if(isWall) select(index);};
  $('language').onclick=()=>{lang=1-lang;updateWords();};
  $('theme').onclick=()=>{night=!night;updateWords();};
  $('exit').onclick=()=>{ if(embedded) parent.document.getElementById('novaStudio').close(); };
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||document.querySelector('dialog[open]')) return;
    if(e.key==='Escape') {
      if(expanded) {e.preventDefault();focus(false);}
      else if(!isWall && mode==='live' && stage.solo>=0) {e.preventDefault();isolate(-1);}
      else if(choosing) {e.preventDefault();choose(false);$('paintToggle').focus();}
      else if(embedded) {e.preventDefault();$('exit').click();}
    }
    if(!isWall && !expanded && e.target.tagName!=='INPUT' && !e.ctrlKey&&!e.metaKey&&!e.altKey) {
      if(e.key==='ArrowLeft') select(index-1);
      if(e.key==='ArrowRight') select(index+1);
    }
  });

  function linkToView() {
    const url=new URL(location.href);
    url.search='';
    url.searchParams.set('lang',lang?'en':'zh');
    if(night) url.searchParams.set('theme','dark');
    const scheme=isWall?currentSet():null;
    if(isWall && finish!==(lighting[scheme]||'ocean')) url.searchParams.set('light',finish);
    let hash=isWall?'wall':item.id;
    if(!isWall && mode==='live') {
      hash+='~'+[stage.yaw%360,stage.pitch,stage.roll,stage.spread*100,stage.solo,stage.zoom*100].map(Math.round).join(',');
      if(tint()) hash+='~'+colorCode(tint());
    } else if(isWall && paints.size) {
      hash+='~'+(scheme==='mine'?catalog.map(dev=>colorCode(paints.get(dev.id))).join(','):scheme);
    }
    url.hash=hash;
    return url.href;
  }
  function stamp(ctx,x,y) {
    ctx.save();
    ctx.translate(x,y);
    ctx.fillStyle=night?'#88acff':'#204fee';
    ctx.fill(new Path2D('M0 42 14 0h13l13 24 8-24h14L48 42H35L22 18l-8 24Z'));
    ctx.fillStyle=night?'#f4f6ff':'#141a26';
    ctx.font='900 39px Arial';
    ctx.fillText('NOVA',78,35);
    const right=78+ctx.measureText('NOVA').width;
    ctx.font='400 39px Arial';
    ctx.fillText('GEAR',right+6,35);
    ctx.restore();
  }
  let portrait = matchMedia('(max-width:720px)').matches;
  function printArt() {
    const out=$('print'), c=out.getContext('2d');
    const tall=portrait;
    const W=out.width=tall?1080:1920, H=out.height=tall?1350:1080;
    const pad=tall?60:96;
    const ink=night?'#f8fafb':'#111827', blue=night?'#88acff':'#204fee';
    const x0=tall?620:1350,y0=tall?700:500;
    const backdrop=c.createRadialGradient(x0,y0,30,x0,y0,tall?840:1200);
    backdrop.addColorStop(0,night?'#23375c':'#cedff6');
    backdrop.addColorStop(1,night?'#0b0f18':'#f8f9fb');
    c.fillStyle=backdrop;
    c.fillRect(0,0,W,H);
    stamp(c,pad,tall?56:78);
    function line(str,x,y,font,color=ink,max=W-2*pad) {
      c.fillStyle=color;
      c.font=font;
      c.fillText(str,x,y,max);
    }
    function picture(src,x,y,w,h) {
      const sw=src.naturalWidth||src.width, sh=src.naturalHeight||src.height;
      const scale=Math.min(w/sw,h/sh);
      c.save();
      c.shadowColor=isWall?'#000b':night?'#0009':'#1e35554d';
      c.shadowOffsetY=isWall?9:21;
      c.shadowBlur=isWall?15:32;
      c.drawImage(src,x+(w-scale*sw)/2,y+(h-scale*sh)/2,scale*sw,scale*sh);
      c.restore();
    }
    if(isWall) {
      c.textAlign='right';
      const set=currentSet(), top=tall?90:112;
      if(setNames.includes(set)) {
        const title=tr(set)+'  /  '+tr('concept');
        line(title,W-pad,top,'600 32px "Segoe UI",sans-serif',ink,388);
        const left=W-pad-Math.min(c.measureText(title).width,388)-131;
        catalog[0].sets[set].forEach((color,i)=>{
          c.fillStyle=color;c.beginPath();c.arc(left+i*40,top-11,15,0,Math.PI*2);c.fill();
        });
      } else line(tr('counts'),W-pad,top,'600 32px "Segoe UI",sans-serif',ink,530);
      c.save();
      const x=tall?42:72, y=tall?164:180, w=W-2*x, h=tall?1020:722;
      c.beginPath();
      c.roundRect(x,y,w,h,34);
      c.clip();
      const gradient=c.createLinearGradient(x,y,x+.78*w,y+h);
      looks[finish].forEach((color,i)=>gradient.addColorStop(i*.5,color));
      c.fillStyle=gradient;
      c.fillRect(x,y,w,h);
      const edge=c.createRadialGradient(W*.5,H*.46,30,W*.5,H*.46,w*.68);
      edge.addColorStop(0,'#0a102107');
      edge.addColorStop(1,'#090f1cc9');
      c.fillStyle=edge;
      c.fillRect(x,y,w,h);
      for(let a=x+17;a<x+w;a+=32) {
        for(let b=y+18;b<y+h;b+=32) {
          c.fillStyle='#f5f7ff6c';
          c.beginPath();c.arc(a,b+1,3.2,0,Math.PI*2);c.fill();
          c.fillStyle='#070d17d9';
          c.beginPath();c.arc(a,b,3.2,0,Math.PI*2);c.fill();
        }
      }
      const light=c.createLinearGradient(x,0,x+w,0);
      light.addColorStop(0,'#ffffff00');
      light.addColorStop(.15,looks[finish][0]);
      light.addColorStop(.55,'#fff');
      light.addColorStop(.9,looks[finish][0]);
      light.addColorStop(1,'#ffffff00');
      c.save();
      c.fillStyle=light;
      c.shadowColor=looks[finish][0];
      c.shadowBlur=16;
      c.fillRect(x+12,y+14,w-24,4);
      c.fillRect(x+12,y+h-19,w-24,4);
      c.restore();
      c.textAlign='center';
      $('rack').querySelectorAll('img').forEach((img,i)=>{
        const mouse=i>=3;
        let left,top,bw,bh;
        if(tall) {
          left=mouse?702:67;
          top=mouse?y+52+(i-3)*232:y+52+i*310;
          bw=mouse?289:612;
          bh=mouse?170:245;
        } else {
          bw=mouse?418:556;
          left=mouse?124+(i-3)*bw:126+i*bw;
          top=mouse?y+365:y+46;
          bh=mouse?252:222;
        }
        picture(img,left+10,top,bw-20,bh);
        const mid=left+bw/2;
        const labelY=top+bh+28;
        c.font='600 24px Arial';
        const labelWidth=c.measureText(catalog[i].short).width+30;
        c.fillStyle='#090f1cb5';
        c.beginPath();c.roundRect(mid-labelWidth/2,labelY-25,labelWidth,35,9);c.fill();
        line(catalog[i].short,mid,labelY,'600 24px Arial','#fff');
      });
      c.restore();
      c.textAlign='left';
    } else {
      const single=mode==='live'&&stage.solo>=0;
      const label=single?(lang?item.en:item.zh)[stage.solo]+(tint()?' · '+tr('concept'):''):paintName();
      const number=num(index+1)+'  /  '+num(catalog.length)+'     '+item.type.toUpperCase();
      if(tall) {
        c.textAlign='right';
        line(number,W-pad,90,'bold 27px Consolas,monospace',blue);
        c.textAlign='left';
        const headline=item.name.join(' ');
        c.font='bold 146px Arial';
        const size=Math.min(146,Math.floor((W-2*pad)*146/c.measureText(headline).width));
        const font='bold '+size+'px Arial';
        line(item.name[0],pad-8,308,font);
        line(item.name[1],pad-8+c.measureText(item.name[0]+' ').width,308,font,blue);
        line(label,pad,390,'600 36px "Segoe UI",sans-serif',ink,786);
      } else {
        line(number,94,308,'bold 27px Consolas,monospace',blue);
        line(item.name[0],83,492,'bold 149px Arial',ink,685);
        line(item.name[1],83,642,'bold 149px Arial',blue,685);
        line(label,97,756,'600 36px "Segoe UI",sans-serif',ink,640);
      }
      (tint()||item.swatches).forEach((color,i)=>{
        c.fillStyle=color;c.beginPath();c.arc((tall?918:111)+43*i,tall?378:825,16,0,Math.PI*2);c.fill();
      });
      const box=tall?[15,433,1050,736]:[745,95,1140,860];
      if(mode==='live') {
        const originalWidth=canvas.width,zoom=stage.zoom;
        try {
          // Reframe the visible assemblies at print resolution, even on mobile.
          stage.size(box[2],box[3],1.35);
          stage.zoom=1;
          stage.draw();
          picture(canvas,...box);
        } finally {
          stage.zoom=zoom;
          stage.size(canvas.clientWidth,canvas.clientHeight,originalWidth/canvas.clientWidth);
          stage.draw();
        }
      } else picture($('poster'),...box);
    }
    const bottom=H-59;
    c.fillStyle=night?'#ffffff42':'#12172235';
    c.fillRect(pad,bottom-66,W-2*pad,2);
    line('NOVA GEAR     /     '+(lang?'3D PERIPHERAL WALL':'赛博外设墙'),pad,bottom,
      '600 26px "Segoe UI",sans-serif',ink,tall?418:720);
    c.textAlign='right';
    line('github.com/louieshadow1/nova-gear',W-pad,bottom,'26px Consolas,monospace');
    c.textAlign='left';
  }

  let captureRun=0;
  async function refreshPoster() {
    const run=++captureRun;
    pressed('wide',!portrait);
    pressed('tall',portrait);
    $('url').hidden=true;
    txt('report','');
    $('save').disabled=$('link').disabled=true;
    $('print').hidden=true;
    const key=revision;
    try {
      const sources=isWall?[...$('rack').querySelectorAll('img')]:mode==='live'?[]:[$('poster')];
      await Promise.all(sources.map(img=>img.decode()));
      if(key!==revision || run!==captureRun || !$('capture').open) return;
      $('url').value=$('link').hidden?'':linkToView();
      $('link').disabled=false;
      printArt();
      $('print').hidden=false;
      $('save').disabled=false;
    } catch {
      if(run===captureRun) txt('report',tr('error'));
    }
  }
  $('wide').onclick=()=>{portrait=false;refreshPoster();};
  $('tall').onclick=()=>{portrait=true;refreshPoster();};
  $('share').onclick=$('photo').onclick=()=>{
    dialog('capture');
    refreshPoster();
  };
  $('save').onclick=()=>{
    const set=isWall?currentSet():'';
    const name='NOVA-GEAR-'+(isWall?'wall':item.id)+(setNames.includes(set)?'-'+set:'')+'.png';
    $('print').toBlob(blob=>{
      if(!blob) return txt('report',tr('error'));
      const link=document.createElement('a');
      link.download=name;
      link.href=URL.createObjectURL(blob);
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    });
  };
  $('link').onclick=async()=>{
    try {
      await navigator.clipboard.writeText($('url').value);
      txt('report',tr('copied'));
    } catch {
      $('url').hidden=false;
      $('url').select();
      txt('report',tr('manual'));
    }
  };
  updateWords();
  route();
})();
