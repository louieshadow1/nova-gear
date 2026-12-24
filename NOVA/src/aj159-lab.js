// One shared mouse workbench with its own state, storage and transport for AJ159 APEX.
const ajLab=(()=>{
 const P=AJ159,{check,same,usage}=BX,svg=novaLab.svg
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const actions=['性能','板载改键','方案','测试','工具']
 let scope='all',comparison=null
 const stamp=t=>new Date(t).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
 const press=(n,t)=>' aria-pressed="'+(n===t)+'"'
 const disabled=off=>off?' disabled':''
 const pick=(k,v)=>v===k?' selected':''
 const button=(cmd,v,label,attrs='')=>`<button data-aj="${cmd}" data-v="${v}"${attrs}>${label}</button>`
 const select=(field,name,values,current)=>`<label>${name}<select aria-label="${name}" data-field="${field}">${values.map(([v,label])=>`<option value="${v}"${pick(String(v),String(current))}>${esc(label)}</option>`).join('')}</select></label>`
 const keyName='nova.aj159-apex.v1.'
 let host,io,base,readAt,busy=false,lost=false,review=false,section=0,slot=3,axis='both',name='',lines=[],msg='',warning=false
 let initial=P.initial(),cfg=structuredClone(initial),lastDraft=null
 const changes=()=>P.diff(initial,cfg)
 const rawKey=P.caption
 function list(type){
   try{
     const a=JSON.parse(localStorage.getItem(keyName+type))
     return Array.isArray(a)?a.filter(v=>v?.model==='aj159-apex'&&typeof v.name==='string'&&Number.isFinite(v.time)).slice(0,30):[]
   }catch{return []}
 }
 function make(label,config=cfg){
   return {model:'aj159-apex',version:1,name:label,time:Date.now(),config:structuredClone(config)}
 }
 function store(type,row){
   const data=[row,...list(type).filter(a=>type!=='plans'||a.name!==row.name)].slice(0,30)
   try{
     const str=JSON.stringify(data)
     localStorage.setItem(keyName+type,str)
     check(localStorage.getItem(keyName+type)===str,'')
   }catch{throw Error('本地存储不可用，未保存，也不会写入鼠标。')}
 }
 function backup(){
   const rec=make('写前备份',initial)
   rec.source={id:base.id,pid:base.pid,fw:base.fw,profile:base.opt[8]}
   rec.raw={opt:base.opt,dpi:base.dpi,keys:base.keys}
   store('backups',rec)
 }
 function save(){
   const label=name.trim().slice(0,24)||'黑爵 '+stamp(Date.now())
   store('plans',make(label));name='';say('已保存本地方案「'+label+'」。')
 }
 function project(rec){
   check(rec?.model==='aj159-apex'&&rec.version===1,'请选择 NOVA 的 AJ159 APEX 方案')
   const data=P.validate(rec.config)
   const groups={dpi:['active','slots','colors'],keys:['buttons'],sensor:['hz','debounce','lod','snap','ripple','idle']}
   const next=structuredClone(cfg)
   for(const k of groups[scope]||Object.keys(data))next[k]=data[k]
   check(next.slots.length===cfg.slots.length||(!base&&scope==='all'),'档位数量不同，可只载入按键或传感器设置。')
   return next
 }
 function load(rec){
   const next=project(rec)
   if(base){
     if(rec.source)check(rec.source.id===base.id&&rec.source.profile===base.opt[8]&&rec.source.fw===base.fw,'备份的型号、固件或板载方案不匹配')
     P.plan(base,next)
   }else{
     check(next.buttons[0]===P.defaults[0],'此方案未保留标准左键')
     if(next.slots.length!==initial.slots.length)initial=structuredClone(next)
     lastDraft=make('读取前草稿',next)
   }
   cfg=next;axis=autoAxis();section=0;say('已载入草稿。未写入鼠标。')
 }
 function download(row){
   const a=document.createElement('a')
   a.download='NOVA-AJ159-APEX-'+row.time+'.json'
   a.href=URL.createObjectURL(new Blob([JSON.stringify(row,null,2)],{type:'application/json'}))
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 function header(){
   const wired=base?.pid===0x4026
   const power=base&&base.pid===0x5007&&Number.isInteger(base.level)&&base.level>=0&&base.level<=100?base.level+'%':'—'
   const title=base?(wired?'USB 有线':'2.4 GHz · 8K 接收器'):lines.includes('bluetooth')?'蓝牙 · 本地编辑':lines.includes('usb')?'USB 数据线':lines.includes('radio')?'8K 接收器在位':'2.4 GHz / USB'
   const info=base?'固件 '+base.fw+' · 方案 '+(base.opt[8]+1)+' · '+new Date(readAt).toLocaleTimeString('zh-CN',{hour12:false}):'唤醒鼠标后读取 · 蓝牙仅编辑'
   return `<div class="bx-hw"><div><strong>${svg('signal')}${title}</strong><small>${info}</small></div>
    <div class="bx-power" title="接收器上次回报的电量" aria-label="电池电量">${svg('battery')}${power}</div>
    <button class="bx-read" data-aj="read"${disabled(busy||review)}>${base?'重新读取':'读取鼠标'}</button></div>
    <div class="bx-sections" role="group" aria-label="黑爵驱动功能">${actions.map((s,i)=>button('tab',i,s,press(section,i))).join('')}</div>`
 }
 function footer(){
   const n=changes().length,can=base&&!io?.readOnly&&P.writable(base),locked=base&&!can
   const title=busy?'处理中':locked?'只读':base?(n?'待写入':'已读取'):'本地草稿'
   $('.lab-sim').textContent=title
   const note=msg||(locked?'只读状态，可保存本地方案。':base?(n?n+' 项更改尚未写入':'与上次读取一致'):'可保存本地方案，读取鼠标后再应用')
   const buttons=review&&!busy?
    '<button data-aj="cancel">返回修改</button><button class="bx-apply" data-aj="commit">确认写入鼠标</button>':
    `<button data-aj="reset" class="drv-reset"${disabled(!n||busy)}>${icon('reset')}撤销修改</button>
      <button class="bx-apply" data-aj="${can?'review':'save'}"${disabled(busy||can&&!n)}>${can?'核对写入'+(n?' · '+n:''):'保存本地方案'} ${icon('arrow')}</button>`
   return `<div class="bx-msg" data-warn="${warning}" role="status">${esc(note)}</div><div class="bx-controls">${buttons}</div>`
 }
 function say(s='',warn=false){msg=s;warning=warn}
 function autoAxis(){const [x,y]=cfg.slots[cfg.active];return x===y?'both':'x'}
 function performance(){
   const pair=cfg.slots[cfg.active],value=pair[axis==='y'?1:0]
   const n=cfg.slots.length
   const rates=Object.keys(P.rates).map(Number).filter(v=>base?.pid!==0x4026||v<=1000)
   return `<div class="drv-group drv-dpi">
    <div class="drv-head"><h3>${svg('aim')}灵敏度 <small>DPI</small></h3>
      <div class="drv-step">${button('step',-50,icon('minus'),' aria-label="降低 50 DPI"'+disabled(value<=50))}
       <input type="number" id="drv-value" min="50" max="42000" step="50" aria-label="DPI 数值" value="${value}">
       ${button('step',50,icon('plus'),' aria-label="提高 50 DPI"'+disabled(value>=42000))}</div></div>
    <input type="range" id="drv-range" aria-label="DPI 灵敏度" min="50" max="42000" step="50" value="${value}" style="--fill:${(value-50)/419.5}%">
    <div class="drv-limits"><span>50</span>${button('axis','both','X / Y 同步',press(axis,'both'))}${['x','y'].map((v,i)=>button('axis',v,v.toUpperCase()+(axis==='both'?'':' '+pair[i]),press(axis,v))).join('')}<span>42,000</span></div>
    <div class="drv-options aj-stages" aria-label="DPI 档位" style="--columns:${n<=4?n:n<=6?3:4}">${cfg.slots.map(([x,y],i)=>
       button('stage',i,`<i style="--swatch:${cfg.colors[i]}"></i><span>${!x?'启用':x===y?x:x+' / '+y}</span>`,press(cfg.active,i)+' title="第 '+(i+1)+' 档"')).join('')}</div>
    ${Math.max(...pair)>30000?'<small class="aj-note">超过 30,000 DPI，属于扩展范围。</small>':''}
    <div class="bx-line bx-mini"><span>第 ${cfg.active+1} 档 · ${cfg.slots.filter(a=>a[0]).length} 档启用</span>${button('off',0,'停用当前档',disabled(cfg.slots.filter(a=>a[0]).length<2))}${button('advanced',0,'更多设置 ↓')}</div>
   </div>
   <div class="drv-group drv-rate"><div class="drv-head"><h3>${svg('wave')}回报率 <small>Hz</small></h3><output id="drv-period">${rates.includes(cfg.hz)?'间隔 '+1000/cfg.hz+' ms':'存储值 '+cfg.hz+' Hz'}</output></div>
    <div class="drv-options aj-rates" aria-label="回报率">${rates.map(r=>button('rate',r,r,press(cfg.hz,r))).join('')}</div>
    ${base?.pid===0x4026?'<small class="aj-note">USB 有线最高 1000 Hz</small>':''}</div>
    <div class="drv-group aj-fields">
      ${select('debounce','按键消抖',Array.from({length:11},(_,i)=>[i,i+' ms']),cfg.debounce)}
      ${select('lod','抬起高度',[[0,'0.7 mm'],[1,'1 mm'],[2,'2 mm']],cfg.lod)}
      ${select('idle','2.4G 休眠',[...new Set([...P.sleep,cfg.idle])].sort((a,b)=>a-b).map(v=>[v,P.value('idle',v)]),cfg.idle)}
      <div class="aj-checks">${['snap','ripple'].map((k,i)=>`<label><input type="checkbox" data-field="${k}" ${cfg[k]?'checked':''}>${i?'波纹修正':'直线修正'}</label>`).join('')}</div>
    </div>
    <div class="bx-block">
      <div class="bx-line"><h3>第 ${cfg.active+1} 档颜色</h3>
       <input type="color" data-field="color" value="${cfg.colors[cfg.active]}" aria-label="档位颜色"></div>
      <small class="aj-note">颜色保存在档位表中。机身没有常亮 RGB。</small>
    </div>`
 }
 function keys(){
   const key=cfg.buttons[slot],bound=P.binding(key),custom=!P.known(key)&&!bound,keyboard=!custom&&!bound&&!Object.hasOwn(P.actions,key)
   const [,mod,usageId]=P.unhex(key)
   const controls=slot===0||custom?`<p>${custom?'保留原有映射，不覆盖未识别的操作。':'保留主键单击，确保鼠标始终可操作。'}</p>`:
   `<div class="drv-head"><h3>${P.names[slot]}</h3>${button('factory',slot,'恢复标准功能')}</div>
     ${select('action','分配功能',[...(bound?[[key,P.caption(key)]]:[]),['keyboard','键盘按键 / 组合键'],...Object.entries(P.actions)],keyboard?'keyboard':key)}
     ${keyboard?select('mod','修饰键',Object.entries(P.mods),mod)+select('code','键盘按键',[[0,'仅修饰键'],...Object.entries(usage)],usageId):''}
     <small class="aj-note">板载宏请在「工具 → 宏编辑」绑定。替换绑定不会清空宏槽，旧绑定需在原厂驱动中恢复。</small>`
   return `<div class="bx-block bx-grid">${P.names.map((v,i)=>button('slot',i,`<span>${v}</span><strong>${esc(rawKey(cfg.buttons[i]))}</strong>`,press(i,slot)+(cfg.buttons[i]!==initial.buttons[i]?' class="edited"':''))).join('')}</div><div class="bx-block bx-map">${controls}</div>`
 }
 function profiles(){
   const items=(type,label)=>`<div class="bx-block"><h3>${label}</h3>${list(type).map((a,i)=>`<div class="bx-item">
     <span>${esc(a.name)}<small class="aj-note">${stamp(a.time)}${type==='backups'?' · 方案 '+(Number(a.source?.profile)+1):''}</small></span>
     ${button('compare',type+'-'+i,'比较')}${button('load',type+'-'+i,type==='plans'?'载入':'载入原值')}${button('download',type+'-'+i,'导出')}</div>`).join('')||'<small class="aj-note">暂无记录</small>'}</div>`
   if(comparison){
     const rows=P.diff(cfg,project(comparison))
     return `<div class="bx-block"><h3>草稿 → ${esc(comparison.name)}</h3>
       ${rows.map(([k,a,b])=>`<div class="bx-diff"><b>${esc(k)}</b><span>${esc(a)} → <strong>${esc(b)}</strong></span></div>`).join('')||'所选项目相同'}
       <div class="bx-hot">${button('back','','返回列表')}${button('use','','载入所选项目',disabled(!rows.length))}</div></div>`
   }
   return `<div class="bx-block"><h3>本地方案</h3><div class="bx-line"><input id="aj-name" maxlength="24" placeholder="输入方案名称" aria-label="方案名称" value="${esc(name)}">${button('save','','保存')}</div>
    <div class="bx-hot">${button('export','','导出当前方案')}${button('import','','导入 JSON')}</div>
    <input type="file" accept=".json,application/json" id="aj-file" hidden>
    ${lastDraft?button('draft','','载入读取前草稿',' class="bx-draft"'):''}
    <div class="bx-map">${select('scope','载入范围',[['all','全部设置'],['dpi','DPI 与档位颜色'],['sensor','回报率与传感器'],['keys','仅按键']],scope)}</div>
    <small class="aj-note">比较与载入只影响所选项目，写入另需确认。当前浏览器保留最近各 30 份。备份仅在同一只鼠标上使用。</small>
   </div>${items('backups','写前备份')}${items('plans','已保存方案')}`
 }
 function tests(){
   return `<div class="bx-block"><h3>按键测试</h3>
    <div id="aj-pad" tabindex="0"><strong>在这里按下鼠标键</strong><span>也可滚动或测试键盘映射</span></div>
    <small class="aj-note">仅检查测试区收到的事件。鼠标内部切档请重新读取确认。</small></div>
    <div class="bx-block" id="aj-sampling"></div><div class="bx-block"><h3>设备信息</h3>
    ${base?`<div class="bx-line">型号 ID <b>${base.id}</b></div><div class="bx-line">USB 标识 <b>3151:${base.pid.toString(16)}</b></div>
     <div class="bx-line">板载方案 <b>${base.opt[8]+1}</b></div><div class="bx-line">固件 <b>${base.fw}</b></div>
     <div class="bx-line">上次读取 <b>${stamp(readAt)}</b></div>`:'<small class="aj-note">请接入 8K 接收器或 USB 数据线并读取鼠标。</small>'}
     <small class="aj-note">机身无灯光。底座画面与校时在「工具」中单独操作。回报率为配置值，电量来自上次接收器回复。</small></div>`
 }
 function confirmPanel(){
   return `<div class="bx-block"><h3>核对写入 · 方案 ${base.opt[8]+1}</h3>
     <small class="aj-note">AJ159 APEX · ${base.pid===0x5007?'2.4 GHz':'USB'} · 固件 ${base.fw}</small>
     ${changes().map(([k,a,b])=>`<div class="bx-diff"><b>${k}</b><span>${esc(a)}　→　<strong>${esc(b)}</strong></span></div>`).join('')}
     <small class="aj-note">先保存写前备份，再逐项写入并读回。请勿切换连接或操作其他驱动。若中断，已写入的部分可能生效。</small></div>`
 }
 function testPad(){
   const pad=host.querySelector('#aj-pad')
   if(!pad)return
   let n=0
   function log(s){pad.firstElementChild.textContent=s;pad.lastElementChild.textContent='测试区收到 '+(++n)+' 次输入'}
   pad.onmousedown=e=>{pad.focus();e.preventDefault();log(['左键','滚轮中键','右键','后退','前进'][e.button]||'按键 '+e.button)}
   pad.onmouseup=pad.oncontextmenu=pad.onauxclick=e=>e.preventDefault()
   pad.onwheel=e=>{e.preventDefault();log(e.deltaY<0?'向上滚动':'向下滚动')}
   pad.onkeydown=e=>{
     if(e.key==='Tab'||e.key==='Escape')return
     e.preventDefault();e.stopPropagation()
     if(!e.repeat)log([e.ctrlKey?'Ctrl':'',e.shiftKey?'Shift':'',e.altKey?'Alt':'',e.metaKey?'Win':'',e.code].filter(Boolean).join(' + '))
   }
 }
 function paint(top=false){
   if(!host?.isConnected)return
   const pos=top?0:host.querySelector('.bx-scroll')?.scrollTop||0
   ajTools.unmount()
   const content=review?confirmPanel():[performance,keys,profiles,tests,ajTools.view][section]()
   host.innerHTML=header()+`<div class="bx-scroll" tabindex="-1">${content}</div><div class="bx-footer">${footer()}</div>`
   host.querySelector('.bx-scroll').scrollTop=pos
   host.querySelector('.bx-scroll').inert=busy
   host.querySelector('.bx-sections').inert=busy||review
   host.setAttribute('aria-busy',busy)
   testPad()
   if(!review&&!busy&&section===3)ajTools.measure(host,cfg.hz)
   if(!review&&!busy&&section===4)ajTools.mount(host,cfg,base,{
     live:placement.live, io, dirty:changes().length>0,backup, saved:list('backups'),
     lock(value){
       busy=value
       if(value){lost=false;window.addEventListener('beforeunload',warn)}
       else window.removeEventListener('beforeunload',warn)
       host.inert=value;host.setAttribute('aria-busy',value)
       if(!value&&lost&&io)lostConnection()
     },
     finish(image,result){
       if(image)adopt(image)
       else drop()
       say(result,!image);paint()
     }
   })
 }
 function drop(){
   const previous=io
   io=null;base=null;review=false
   if(previous)previous.close().catch(()=>{})
 }
 function lostConnection(){
   if(!io&&!busy)return
   lost=true
   if(busy)return
   drop();say('连接已改变。已保留草稿，请重读后再写入。',true);paint()
 }
 window.addEventListener('nova-aj159-lines',e=>{
   const old=lines
   lines=e.detail||[]
   if(!host?.isConnected)return
   if(io&&(e.detail===null||!same(old,lines)))lostConnection()
   else if(!busy&&!io&&!same(old,lines))paint()
 })
 function adopt(image){
   const parsed=P.config(image)
   base=image;initial=parsed;cfg=structuredClone(initial)
   readAt=Date.now();axis=autoAxis()
 }
 const warn=e=>{e.preventDefault();e.returnValue=''}
 async function read(){
   comparison=null
   if(changes().length)lastDraft=make('读取前草稿')
   drop()
   lost=false;busy=true;say('正在核对鼠标型号和板载设置…');paint()
   try{
     io=await ajLink.open(placement.live,lostConnection)
     check(!lost,'连接在读取期间发生变化，请重试。')
     adopt(io.image);section=0
     say(io.readOnly?'已只读载入，可编辑并保存本地方案。':!P.writable(base)?'当前型号或左键布局仅供读取。':lastDraft?'读取完成。之前的编辑可在「方案」中载入。':'已读取鼠标，编辑后可核对写入。')
   }catch(e){drop();say(e.message,true)}
   finally{busy=false;paint(true)}
 }
 async function commit(){
   if(!review||!base||!io||io.readOnly)return
   busy=true;lost=false;window.addEventListener('beforeunload',warn)
   try{
     const restore=await ajLink.apply(io,base,cfg,backup,(i,n)=>{
       check(!lost,'连接中断')
       say('写入并读回 '+i+' / '+n+'，请勿断开。');paint()
     })
     check(!lost,'连接中断')
     adopt(restore);say('已写入并核对全部设置。原值已保存在「方案」。');review=false;section=0
   }catch(e){
     drop();say(e.message+' 请重读，必要时从「方案」载入写前备份。',true)
   }finally{
     window.removeEventListener('beforeunload',warn);busy=false;paint(true)
   }
 }
 function setDpi(v){
   check(P.dpi(v),'请输入 50 至 42,000 之间的 50 倍数')
   const a=cfg.slots[cfg.active]
   if(axis!=='y')a[0]=v
   if(axis!=='x')a[1]=v
 }
 function handle(e){
   const btn=e.target.closest('button[data-aj]')
   if(!btn||busy||btn.disabled)return
   const {aj,v}=btn.dataset,i=Number(v)
   if(review&&!['commit','cancel'].includes(aj))return
   if(aj==='read')return read()
   if(aj==='commit')return commit()
   say()
   try{
     switch(aj){
       case 'tab':comparison=null;section=i;break
       case 'step':setDpi(cfg.slots[cfg.active][axis==='y'?1:0]+i);break
       case 'axis':axis=v;if(axis==='both')setDpi(cfg.slots[cfg.active][0]);break
       case 'stage':
         if(!cfg.slots[i][0])cfg.slots[i]=cfg.slots[cfg.active].slice()
         cfg.active=i;axis=autoAxis();break
       case 'off':
         if(cfg.slots.filter(p=>p[0]).length<2)return
         cfg.slots[cfg.active]=[0,0]
         cfg.active=cfg.slots.findIndex(p=>p[0]);axis=autoAxis();break
       case 'rate':cfg.hz=i;break
       case 'advanced':host.querySelector('.aj-fields').scrollIntoView({behavior:'smooth',block:'nearest'});return
       case 'slot':slot=i;break
       case 'factory':cfg.buttons[slot]=P.defaults[slot];break
       case 'reset':cfg=structuredClone(initial);axis=autoAxis();break
       case 'save':save();break
       case 'export':download(make(name||'黑爵方案'));return
       case 'import':host.querySelector('#aj-file').click();return
       case 'draft':load(lastDraft);break
       case 'back':comparison=null;break
       case 'use':load(comparison);comparison=null;break
       case 'download':case 'load':case 'compare':{
         const [type,j]=v.split('-'),rec=list(type)[j]
         if(aj==='compare'){project(rec);comparison=rec;break}
         if(aj==='download'){download(rec);return}
         load(rec);break
       }
       case 'review':
         check(io&&!io.readOnly&&base&&P.plan(base,cfg).length,'请先读取并修改设置')
         review=true;break
       case 'cancel':review=false;break
       default:return
     }
   }catch(err){say(err.message,true)}
   paint(['tab','review','cancel','load','draft','compare','back','use'].includes(aj))
 }
 async function change(e){
   if(busy||review)return
   const el=e.target,k=el.dataset.field,v=el.value
   say()
   try{
     if(el.id==='aj-file'){
       const f=el.files[0]
       if(!f)return
       check(f.size<65536,'方案过大')
       const data=JSON.parse(await f.text())
       if(!el.isConnected||busy||review)return
       load(data)
     }else if(el.id==='drv-value'||el.id==='drv-range'){
       setDpi(+v);syncDpi(+v);return
     }else if(k==='scope'){
       scope=v
     }else if(k==='color'){
       if(/^#[a-f0-9]{6}$/.test(v))cfg.colors[cfg.active]=v
     }else if(k==='action'){
       cfg.buttons[slot]=v==='keyboard'?P.shortcut(0,4):v
     }else if(k==='mod'||k==='code'){
       const m=+host.querySelector('[data-field=mod]').value,u=+host.querySelector('[data-field=code]').value
       check(m||u,'请选择一个按键或修饰键')
       cfg.buttons[slot]=P.shortcut(m,u)
     }else if(['snap','ripple'].includes(k))cfg[k]=Number(el.checked)
     else if(['idle','debounce','lod'].includes(k))cfg[k]=+v
     else return
   }catch(err){say(err instanceof SyntaxError?'JSON 格式有误。':err.message,true)}
   paint(el.id==='aj-file')
 }
 function syncDpi(v){
     host.querySelector('#drv-value').value=v
     const range=host.querySelector('#drv-range')
     range.value=v
     range.style.setProperty('--fill',(v-50)/419.5+'%')
     host.querySelector('[data-aj=step][data-v="-50"]').disabled=v<=50
     host.querySelector('[data-aj=step][data-v="50"]').disabled=v>=42000
     if(axis!=='both')host.querySelector('[data-aj=axis][data-v="'+axis+'"]').textContent=axis.toUpperCase()+' '+v
     host.querySelector('[data-aj=stage][aria-pressed=true] span').textContent=P.pair(cfg.slots[cfg.active]).replace(' DPI','')
     host.querySelector('.bx-footer').innerHTML=footer()
 }
 function input(e){
   if(busy||review)return
   if(e.target.id==='aj-name')name=e.target.value
   if(e.target.id==='drv-range'||e.target.id==='drv-value'&&P.dpi(+e.target.value)){
     setDpi(+e.target.value);say();syncDpi(+e.target.value)
   }
 }
 function connect(openDock=false){
   host=$('#lab-driver');host.classList.add('aj-panel')
   host.addEventListener('click',handle)
   host.addEventListener('change',change)
   host.addEventListener('input',input)
   host.addEventListener('keydown',e=>{
     if(e.key==='Escape'&&review&&!busy){e.preventDefault();e.stopPropagation();review=false;paint(true)}
     if(e.key==='Enter'&&e.target.id==='drv-value')e.target.blur()
   })
   if(openDock)ajTools.openDock()
   section=openDock?4:0;slot=3;review=false;comparison=null;scope='all';axis=autoAxis();say();paint(true)
 }
 function leave(){
   if(!host)return
   ajTools.unmount();drop();host=null
 }
 window.addEventListener('pagehide',()=>{if(!busy&&io){drop();say('请重新读取鼠标。');paint()}})
 return {connect,leave,get busy(){return busy}}
})()
