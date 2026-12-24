// NOVA · A3R. Hardware presence is independent of the simulated scene and user bindings.
const A3RPanel=(()=>{
 const live=location.hostname==='127.0.0.1'&&/^\/[a-f0-9]{32}\/$/.test(location.pathname)
 let active=null,latest=null,fetched=0,query=null,poll=null
 const svg={
  bluetooth:'M6 7l12 10-6 5V2l6 5L6 17',
  usb:'M12 20V3m0 0L9 6m3-3 3 3m-3 10-6-5V8m6 5 6-5V6 M5 8h2M17 4h2v2h-2zM10 20a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  radio:'M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M10 12a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  offline:'M4 4l16 16M9 5a8 8 0 0 1 10 10M5 9a8 8 0 0 0 10 10',
  refresh:'M20 10a8 8 0 1 0-2 7M20 4v6h-6',
  arrow:'m8 10 4 4 4-4'
 }
 const art=name=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(svg[name]||svg.offline)+'"/></svg>'
 const time=d=>new Date(d).toLocaleTimeString('zh-CN',{hour12:false})
 const modes={bluetooth:'蓝牙',radio:'2.4G 接收器',usb:'USB 有线',offline:'未连接',ambiguous:'设备冲突',waiting:'正在检测',lost:'检测中断',preview:'离线预览'}
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=100
 const offline=()=>({mode:live?'lost':'preview',percent:null})
 const state=()=>!live?offline():!latest?{mode:'waiting'}:Date.now()-fetched>14000?offline():latest
 async function refresh(force=false){
   if(!live||query)return query
   query=(async()=>{
     try {
       const r=await fetch('./a3r/status',{headers:force===true?{'X-Nova-Refresh':'battery'}:{},cache:'no-store',signal:AbortSignal.timeout(8500)})
       const d=await r.json()
       if(!r.ok||!d.ok||!Object.hasOwn(modes,d.mode)||!Number.isFinite(Date.parse(d.checkedAt))||Math.abs(Date.now()-Date.parse(d.checkedAt))>15000)throw Error()
       latest=d
     }catch{latest=offline()}
     fetched=Date.now()
   })()
   active?.paint()
   await query
   query=null;active?.paint()
 }
 function leave(){
   active?.closeSample();active?.stop();active=null
   clearInterval(poll)
 }
 async function post(op,payload={}){
    if(!live||state().mode!=='usb'||state().cable!==true)throw Error('请接上 USB 数据线并切到有线模式。')
    const r=await fetch('./a3r/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Nova-A3R':'panel-v1'},body:JSON.stringify({...payload,profile:'usb'}),cache:'no-store',signal:AbortSignal.timeout(28000)})
    const d=await r.json()
    if(!r.ok||!d.ok)throw Error(d.message||'未完成操作，请重新读取键盘。')
    return d
 }
 function attach(work,source,followLink,importFrame,keyLayout) {
   leave()
   const panel=work.querySelector('.driverPanel'),foot=panel.querySelector('.driverFoot')
   const $=s=>panel.querySelector(s)
   const box=document.createElement('div')
   box.className='a3Monitor'
   box.innerHTML='<div class="a3Line"><button class="a3Toggle" aria-expanded="false" aria-controls="a3Meta" title="查看连接及电量详情"><i class="a3Link"></i><span class="a3Heading"><strong></strong><small></small></span><span class="a3Value"><i class="a3Cell"><i></i></i><b></b></span></button><button aria-label="刷新键盘状态" title="刷新键盘状态" class="a3Refresh">'+art('refresh')+'</button></div><div id="a3Meta" hidden><p></p><div class="a3Bands"><span>绿 70–100%</span><span>蓝 30–70%</span><span>红 0–30%</span></div></div>'
   panel.prepend(box)
   const info=box.querySelector('#a3Meta')
   const ranges=['70–100%','30–70%','0–30%']
   const bands=$('.a3Bands')
   const usbHelp=document.createElement('div')
   usbHelp.className='a3Cable'
   usbHelp.innerHTML='<div class="cableRow"><strong></strong><button type="button"></button></div><div class="cableGuide"><span>2.4G</span><span>有线</span><span>蓝牙</span></div><div class="cableResult" role="status"></div>'
   info.append(usbHelp)
   const cableCheck=usbHelp.querySelector('button'),guide=usbHelp.querySelector('.cableGuide'),result=usbHelp.querySelector('.cableResult')
   let usbMessage='',testing=false
   let manual=-1,marked=0
   for(const [i,span] of [...bands.children].entries()){
      const b=document.createElement('button')
      b.type='button';b.textContent=span.textContent
      b.onclick=()=>{if(b.disabled)return;manual=manual===i?-1:i;marked=Date.now();paint()}
      span.replaceWith(b)
   }
   const history=document.createElement('div')
   history.className='a3History';history.hidden=true
   info.prepend(history)
   const pane=document.createElement('div')
   pane.className='a3Editor'
   pane.append($('.mapping'),$('.ledControls'),foot);panel.append(pane)
   foot.querySelector('p').remove()
   const action=document.createElement('div')
   action.className='a3Actions'
   action.innerHTML='<div class="a3Hint"></div><div class="a3Tools"><button class="a3Read">读取</button><button class="a3Restore">备份还原</button><button class="a3SampleOpen" title="读取实物配色到有线方案" hidden>读取灯光</button><button class="a3Use"></button><button class="a3StoreOpen" title="保存或还原板载配色" hidden>板载保存</button></div><div class="a3Report" role="status" hidden></div>'
   foot.append(action)
   let working=false,holding=false,holder=0,open=false,view='',ticket='',lastPlan='',lastMode=''
   const use=$('.a3Use'),rep=$('.a3Report'),hint=$('.a3Hint')
   const canUse=()=>state().mode==='usb'&&state().cable===true&&source().channel==='usb'
   const board=()=>source().mode==='map'
   const permitted=()=>['off','solid','rainbow','custom'].includes(source().effect)
   let generation=0,lastBank='',lastPage=''
   const plan=()=>JSON.stringify(source())
   // Nested inside NOVA's own workbench. No draft mutation until the user imports.
   const capture=document.createElement('dialog')
   capture.className='a3Sample'
   capture.setAttribute('aria-labelledby','a3SampleTitle')
   capture.innerHTML='<div class="snapTop"><div><small>A3R　/　USB</small><h2 id="a3SampleTitle">读取键盘灯光</h2></div><button class="snapCancel" aria-label="关闭取色预览">×</button></div>'+
      '<div class="snapSwitch"><button data-frame="current">当前灯光</button><button data-frame="stored">板载配色</button></div>'+
      '<div class="snapDesk"><div class="snapBoard" aria-label="读取到的 81 个物理键灯光"></div></div>'+
      '<div class="snapStatus" role="status"></div><div class="snapInfo">导入静态配色会替换有线方案的逐键颜色，亮度设为 100%。可撤销，不会控灯。</div>'+
      '<div class="snapButtons"><button class="snapAgain">重新读取</button><button class="snapCancel">取消</button><button class="snapImport">导入有线方案</button></div>'
   work.append(capture)
   const part=sel=>capture.querySelector(sel)
   const go=part('.snapImport'),again=part('.snapAgain'),status=part('.snapStatus'),snap=part('.snapBoard')
   let batch=0,frames=null,selection='current',stamp=''
   const tabs=[...capture.querySelectorAll('[data-frame]')]
   const cells=new Map()
   for(const k of keyLayout){
     const cap=document.createElement('b')
     cap.style.cssText='left:'+k.x*100/16.31+'%;top:'+k.y*100/6.43+'%;width:'+(k.w-.067)*100/16.31+'%;height:'+(.93*100/6.43)+'%'
     cap.title=k.title;cells.set(k.id,cap);snap.append(cap)
   }
   const canSample=()=>work.isConnected&&live&&canUse()&&!board()&&source().effect==='custom'&&!holding&&!panel.hidden&&!document.hidden
   function closeSample(){
     batch++;frames=null
     if(capture.open)capture.close()
   }
   function displayFrame(name){
     selection=name
     const colors=frames?.[name]||{}
     let count=0
     for(const b of tabs){
       const block=frames?.[b.dataset.frame]
       b.disabled=!frames||!block
       b.setAttribute('aria-pressed',String(b.dataset.frame===name))
       b.textContent=b.dataset.frame==='current'?'当前灯光':!frames?'板载配色':!block?'板载配色 · 不可用':Object.keys(block).length?'板载配色':'板载配色 · 空'
     }
     for(const k of keyLayout){
       const c=colors[k.id],cap=cells.get(k.id)
       const lit=typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)&&c!=='#000000'
       if(lit)count++
       cap.title=k.title+(lit?' · '+c.toUpperCase():' · 熄灭')
       cap.classList.toggle('lit',lit)
       cap.style.setProperty('--tone',lit?c:'#383b41')
     }
     go.disabled=!frames||count===0||Object.keys(colors).length!==count
     if(!frames)status.textContent='正在读取键盘灯光…'
     else if(!count)status.textContent=name==='stored'?'板载自定义颜色表为空，原方案不变。':'未检测到亮起的按键，可以换个灯效再试。'
     else status.textContent=stamp+'  ·  '+count+' / 81 键亮起  ·  '+(name==='current'?'当前灯光快照':'板载自定义配色')
   }
   async function sample(){
      if(!canSample()||working||again.disabled)return
      const request=++batch
      stamp='';frames=null;displayFrame('current')
      if(!capture.open)capture.showModal()
      again.disabled=true
      try{
        const response=await post('sample')
        if(request!==batch||!capture.open||!canSample())return
        frames=response;stamp=time(Date.now())
        displayFrame('current')
      }catch(e){
        if(request===batch)status.textContent=e.message||'取色失败，请检查有线连接后重读。'
      }finally{again.disabled=false}
   }
   capture.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();closeSample()}})
   capture.addEventListener('cancel',e=>{e.preventDefault();closeSample()})
   capture.addEventListener('click',e=>e.stopPropagation())
   for(const b of capture.querySelectorAll('.snapCancel'))b.onclick=closeSample
   for(const b of tabs)b.onclick=()=>displayFrame(b.dataset.frame)
   go.onclick=()=>{
      if(!canSample()||!capture.open||!frames||go.disabled)return closeSample()
      const chosen=frames[selection]
      closeSample()
      if(chosen&&importFrame(chosen))update()
   }
   again.onclick=sample
   $('.a3SampleOpen').onclick=sample
   // A distinct confirmation dialog keeps the temporary preview one click away.
   const storeDialog=document.createElement('dialog')
   storeDialog.className='a3Sample a3Store'
   storeDialog.setAttribute('aria-labelledby','lampTitle')
   storeDialog.innerHTML='<div class="snapTop"><div><small>A3R　/　USB</small><h2 id="lampTitle">板载灯光</h2></div><button class="snapCancel" aria-label="关闭板载灯光">×</button></div>'+
     '<div class="snapSwitch"><button class="lampSave">保存当前配色</button><button class="lampRestore">还原灯光备份</button></div>'+
     '<select class="lampPick" aria-label="灯光备份" hidden></select>'+
     '<div class="snapDesk"><div class="snapBoard" aria-label="目标配色"></div></div>'+
     '<div class="snapStatus" role="status"></div><div class="snapInfo"></div>'+
     '<div class="snapButtons"><button class="snapCancel lampCancel">取消</button><button class="snapImport lampApply" disabled>确认保存</button></div>'
   work.append(storeDialog)
   const ls=sel=>storeDialog.querySelector(sel)
   const saveBtn=ls('.lampSave'),restoreBtn=ls('.lampRestore'),picker=ls('.lampPick'),apply=ls('.lampApply')
   const note=ls('.snapStatus'),desc=ls('.snapInfo'),close=ls('.lampCancel')
   const dots=new Map()
   for(const k of keyLayout){
      const dot=cells.get(k.id).cloneNode(false)
      dots.set(k.id,dot);ls('.snapBoard').append(dot)
   }
   let step=0,sending=false,stampPlan='',approval=null
   function closeLamp(){
     if(sending)return
     step++;approval=null
     if(storeDialog.open)storeDialog.close()
   }
   function paintTarget(colors){
     for(const k of keyLayout){
        const value=colors?.[k.id],dot=dots.get(k.id)
        const lit=/^#[0-9a-f]{6}$/i.test(value)&&value!=='#000000'
        dot.title=k.title+(lit?' · '+value.toUpperCase():' · 熄灭')
        dot.classList.toggle('lit',lit)
        dot.style.setProperty('--tone',lit?value:'#383b41')
     }
   }
   function displayNote(msg,bad=false){
      note.textContent=msg
      note.classList.toggle('bad',bad)
   }
   function lockLamp(busy){
      saveBtn.disabled=restoreBtn.disabled=picker.disabled=busy
      for(const b of storeDialog.querySelectorAll('.snapCancel'))b.disabled=sending
      apply.disabled=true
   }
   async function planLamp(restore=false,file=''){
      if(!canSample()||working||sending)return
      const request=++step
      stampPlan=plan();approval=null;clear()
      saveBtn.setAttribute('aria-pressed',String(!restore))
      restoreBtn.setAttribute('aria-pressed',String(restore))
      picker.hidden=!restore||!file
      restoreBtn.parentElement.hidden=false
      close.textContent='取消';apply.hidden=false
      apply.textContent=restore?'确认还原':'确认保存'
      paintTarget({})
      displayNote(restore?'正在检查备份…':'正在读取板载配色…')
      desc.textContent='仅核对数据，此时可取消。'
      lockLamp(true)
      if(!storeDialog.open)storeDialog.showModal()
      const valid=()=>request===step&&storeDialog.open&&stampPlan===plan()&&canSample()
      try{
         if(restore&&!file){
            const d=await post('lampFiles')
            if(!valid())return
            if(!d.files.length)throw Error('还没有灯光备份。首次保存前会自动备份。')
            picker.replaceChildren()
            for(const f of d.files){
               const label=f.replace(/^A3R-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)-(\d{3})-.*$/,'$1-$2-$3　$4:$5:$6.$7')
               picker.add(new Option(label,f))
            }
            picker.hidden=false;file=picker.value
         }
         const {color,brightness,effect,pixels}=source()
         const d=await post(restore?'lampRestore':'lampPlan',restore?{file}:{color,brightness,effect,pixels})
         if(!valid())return
         if(!d.ticket||d.restoring!==restore||Object.keys(d.colors).length!==d.lit)throw Error('核对数据不完整，请重新打开。')
         paintTarget(d.colors)
         displayNote(d.same?'配色已相同，确认后将重新启用自定义灯效。':'原配色 '+d.previous+' 键　→　'+(restore?'还原后 ':'保存后 ')+d.lit+' / 81 键亮起')
         desc.textContent=(d.empty?'这份备份没有灯效设置。还原后背光可能熄灭，请按 Fn + Tab 选择内置灯效。':
             '试验功能。将写入一套静态配色并记录当前硬件模式。无线能否沿用仍待实测。原动画可能需用 Fn + Tab 切回。')+
             '写入前会自动备份灯光。请保持有线连接，写入时请勿拔线或切换模式。'
         approval=d.ticket
      }catch(e){
         if(!valid())return
         displayNote(e.message||'无法核对板载配色。',true);desc.textContent='未写入键盘。'
      }finally{
         if(request===step){lockLamp(false);apply.disabled=!approval}
      }
   }
   apply.onclick=async()=>{
      if(!approval||sending||working||!storeDialog.open||!canSample()||plan()!==stampPlan)return closeLamp()
      const t=approval;approval=null
      working=true;sending=true;lockLamp(true);paint()
      displayNote('正在备份、写入并回读，请保持连接…')
      desc.textContent='请勿切换模式或关闭页面。'
      try{
         const d=await post('lampApply',{ticket:t})
         displayNote(d.empty?'已还原原始灯光数据。背光熄灭时请按 Fn + Tab。':'已写入并复核 '+d.lit+' 键配色。')
         desc.textContent='写入前的备份已保存到 backups / '+d.backup
         report(note.textContent)
      }catch(e){
         displayNote(e.message||'操作中断，结果未知。',true)
         desc.textContent='请重新读取板载配色，必要时从灯光备份还原。'
         report('保存状态未确认，请重新读取板载配色。',true)
      }finally{
         sending=false;working=false;lockLamp(false)
         close.textContent='关闭';apply.hidden=true;picker.hidden=true;restoreBtn.parentElement.hidden=true
         paint()
      }
   }
   for(const b of storeDialog.querySelectorAll('.snapCancel'))b.onclick=closeLamp
   storeDialog.addEventListener('cancel',e=>{e.preventDefault();closeLamp()})
   for(const name of ['click','keydown','input','change'])storeDialog.addEventListener(name,e=>e.stopPropagation())
   picker.onchange=()=>planLamp(true,picker.value)
   saveBtn.onclick=$('.a3StoreOpen').onclick=()=>planLamp()
   restoreBtn.onclick=()=>planLamp(true)
   function clear(){view='';ticket='';rep.hidden=true;rep.replaceChildren()}
   function report(msg,bad=false){
      clear();rep.hidden=false;rep.classList.toggle('bad',bad);rep.textContent=msg
      if(pane.clientHeight&&pane.scrollHeight>pane.clientHeight)pane.scrollTop=pane.scrollHeight
   }
   function button(title,click,primary=false){
     const b=document.createElement('button');b.textContent=title;b.className=primary?'highlight':'';b.onclick=click
     return b
   }
   function stop(why){
     if(!holding)return
     holding=false;generation++;clearTimeout(holder);if(why)report(why)
   }
   function details(s,real){
     if(s.mode==='radio')return real?'电量来自 Windows 接收器属性。长按 Fn + B 可对照背光。':'长按 Fn + B，选择灯色记录范围。切到蓝牙可更新读数。'
     if(s.mode==='bluetooth')return (real?(s.direct?'电量来自键盘。每 30 秒直读一次，也可点右侧刷新。':'暂时无法直读，显示 Windows 缓存。'):'蓝牙已连接，尚未读到电量。长按 Fn + B 后点选背光颜色。')+(s.receiver?' 同时检测到 2.4G 接收器。':'')
     if(s.mode==='usb')return '已识别 A3R 1.27。有线模式未提供电量，可改键、试亮和保存逐键配色。'
     if(s.mode==='ambiguous')return '请只连接一把 A3R，避免把另一把键盘的电量或键位当成本机数据。'
     if(!live)return '此页仅供预览。请运行 NOVA GEAR 的 Windows 联动版以读取真实状态。'
     if(s.mode==='lost')return '请重新打开 NOVA GEAR 联动版。为防止误读，已清空旧电量。'
     return '等待 A3R。可连接蓝牙、插入接收器，或通过 USB 配置键盘。'
   }
   function paint(){
     const d=state(),m=d.mode,real=['bluetooth','radio'].includes(m)&&valid(d.percent)
     const checked=d.checkedAt?time(d.checkedAt):''
     if(lastMode!==m){usbMessage='';closeSample();clear();stop();followLink(m)}
     const wired=canUse(),mapping=board(),s=source()
     if(s.channel!==lastBank||s.mode!==lastPage){
        clear();stop();pane.scrollTop=0
        lastBank=s.channel;lastPage=s.mode
     }
     if(lastMode!==m)open=m==='radio'&&!real||m==='offline'
     if(lastMode!==m||real||Date.now()-marked>1800000||Date.now()<marked)manual=-1
     const estimate=manual>=0&&!real&&['radio','bluetooth'].includes(m)
     for(const [i,b] of [...bands.children].entries()){
        b.disabled=real||!['radio','bluetooth'].includes(m)
        b.setAttribute('aria-pressed',String(estimate&&manual===i))
        b.title=manual===i?'取消手动记录':'按背光颜色记录范围'
     }
     lastMode=m
     info.hidden=!open
     $('.a3Toggle').setAttribute('aria-expanded',String(open))
     box.dataset.via=m
     box.dataset.checked=d.checkedAt||''
     box.dataset.low=real&&d.percent<=20?'true':'false'
     $('.a3Link').innerHTML=art(m)
     $('.a3Heading strong').textContent=modes[m]
     const fresh=m==='bluetooth'&&real&&d.direct&&Number.isFinite(Date.parse(d.reportedAt))
     const lastRead=fresh?'直读 '+time(d.reportedAt):real?'系统缓存':'等待电量'
     $('.a3Heading small').textContent=estimate?'手动记录 '+time(marked):m==='bluetooth'?lastRead:m==='radio'&&real?'已读取 '+checked:
       m==='usb'?'A3R  ·  1.27':m==='radio'?'在线状态未知':m==='offline'?'等待 A3R':m==='lost'?'请重开联动版':m==='preview'?'未读取硬件':m==='ambiguous'?'请保留一把键盘':'A3R'
     $('.a3Value b').textContent=real?d.percent+'%':estimate?ranges[manual]:m==='usb'?'可配置':m==='radio'||m==='bluetooth'?'电量未上报':'—'
     $('.a3Value').dataset.estimate=estimate?String(manual):''
     $('.a3Value').classList.toggle('unknown',!real)
     $('.a3Cell').hidden=!real
     $('.a3Cell i').style.width=(real?d.percent:0)+'%'
     $('.a3Refresh').disabled=!!query||!live
     $('.a3Refresh').title=m==='bluetooth'?'直接读取键盘电量':'刷新键盘状态'
     usbHelp.hidden=!live||!['usb','offline','bluetooth','radio'].includes(m)
     usbHelp.querySelector('strong').textContent=m==='usb'?'已检测到 USB 数据接口':'未检测到 A3R 有线接口'
     guide.hidden=m==='usb'
     cableCheck.textContent=testing?'核对中…':m==='usb'?'只读核对':'重新检测'
     cableCheck.disabled=testing||!!query||working||holding||(m==='usb'&&!wired)
     result.textContent=usbMessage||(m==='usb'?(wired?'核对型号、键位和灯光是否能稳定读回。':'请先选中有线方案。'):'将背部开关拨到中间，用能传文件的 USB 线直连电脑。充电灯亮时也需要数据连接。')
     $('#a3Meta p').textContent=details(d,real)
     $('.a3Bands').hidden=!['bluetooth','radio'].includes(m)
     $('.a3Toggle').setAttribute('aria-label',modes[m]+'，'+(real?'电量 '+d.percent+'%':estimate?'手动记录 '+ranges[manual]:'电量未提供')+'，查看详情')
     if(!wired)stop()
     if(capture.open&&!canSample())closeSample()
     $('.a3Preset').disabled=holding||working
     $('.a3SampleOpen').hidden=!wired||mapping||s.effect!=='custom'||holding
     $('.a3SampleOpen').disabled=working||!canSample()
     if(storeDialog.open&&!sending&&(!canSample()||stampPlan!==plan()))closeLamp()
     $('.a3StoreOpen').hidden=$('.a3SampleOpen').hidden
     $('.a3StoreOpen').disabled=$('.a3SampleOpen').disabled
     $('.a3Tools').classList.toggle('hasStore',!$('.a3StoreOpen').hidden)
     const count=Object.keys(s.map).length
     const unsupported=Object.entries(s.map).some(([k,v])=>k==='Fn'||k==='Dial'||v==='Fn'||['mute','volUp','volDown','play','prev','next','lock','screenshot','disabled'].includes(v))
     const elapsed=Date.now()-Date.parse(d.previousAt)
     const recent=Number.isFinite(elapsed)&&elapsed>=0&&elapsed<86400000
     const prevDate=new Date(d.previousAt)
     const day=prevDate.toDateString()!==new Date().toDateString()?'昨天 ':''
     const ref=m==='radio'&&!real&&valid(d.previous)&&recent?'上次蓝牙 '+d.previous+'% · '+day+time(d.previousAt):''
     history.hidden=!ref
     history.textContent=ref
     if(ref)history.title='上一次蓝牙读数，仅供参考。切回蓝牙可再次检查。'
     if(m==='bluetooth'&&real&&!fresh&&d.reportedAt){
       const when=new Date(d.reportedAt)
       $('#a3Meta p').textContent+=' Windows 更新时间 '+(when.toDateString()!==new Date().toDateString()?when.toLocaleDateString('zh-CN')+' ':'')+time(d.reportedAt)+'。'
     }
     const mismatch=['usb','radio','bluetooth'].includes(m)&&s.channel!==m
     hint.textContent=!live?'离线预览 · 运行联动版可读取键盘':
       mismatch&&s.channel==='usb'?'暂未检测到有线接口，请点顶部连接卡检查':
       mismatch?'正在编辑其他方案，仅在本机保存':
       !wired&&!mapping&&['bluetooth','radio'].includes(m)?'仅本机预览 · Fn + Tab 切换灯效，Fn + 旋钮调亮度':
       m==='radio'&&!real&&!open?(ref||'长按 Fn + B 看电量'):
       !wired&&s.channel!=='usb'?(mapping?'可复制按键到有线方案，接好 USB 后核对写入':'可复制到有线方案，接好 USB 后保存到键盘'):
       !wired?'用 USB 有线连接后可'+(mapping?'写入键位':'调节实物背光'):
       mapping?unsupported?'含仅可预览的功能，移除后可写入':count?'只应用本方案标记的 '+count+' 键，写入前自动备份':'选择按键后可修改，写入前自动备份':
       holding?'临时控灯中 · 修改颜色会同步到实物':!permitted()?'此效果仅供预览，可用常亮、彩虹、逐键或关闭':s.effect==='rainbow'?'实物显示静态彩虹，停止后自动恢复':s.effect==='custom'?'未上色的键会熄灭，保存前可临时试亮':'临时控灯，停止后恢复原灯效'
     $('.a3Tools').hidden=!wired
     $('.a3Read').hidden=$('.a3Restore').hidden=!mapping
     $('.a3Read').disabled=$('.a3Restore').disabled=working
     use.textContent=working?'处理中…':mapping?'写入键盘':holding?'停止控灯':s.effect==='custom'?'临时试亮':'应用到键盘'
     use.disabled=working||!wired||(mapping?unsupported||!count:!permitted()&&!holding)
     if(view&&lastPlan!==plan())clear()
   }
   $('.a3Toggle').onclick=()=>{
     open=!open;$('#a3Meta').hidden=!open;$('.a3Toggle').setAttribute('aria-expanded',String(open))
   }
   $('.a3Refresh').onclick=()=>refresh(true)
   cableCheck.onclick=async()=>{
     if(cableCheck.disabled)return
     if(state().mode!=='usb'){
        await refresh()
        if(state().mode==='usb'){open=true;paint()}
        return
     }
     if(!canUse()||working||holding)return
     working=testing=true
     clear();usbMessage='正在读取键盘，请保持连接。';paint()
     try{
        const r=await post('inspect')
        if(canUse())usbMessage=r.model+' '+r.version+' · 两次回读一致。改键 '+r.keys+' 个，板载配色 '+r.lit+' 键。核对时间 '+time(r.checkedAt)+'。'
     }catch(e){
        if(canUse())usbMessage=e.message||'无法核对设备。'
     }finally{
        working=testing=false;paint()
     }
   }
   function confirm(d){
     if(!work.isConnected||!canUse()||lastPlan!==plan())return
     report('请核对 '+d.changes.length+' 个改动。写入时请勿拔线。')
     ticket=d.ticket;view='confirm'
     const list=document.createElement('pre');list.textContent=d.changes.join('\n');rep.append(list,button('取消',clear),button('确认写入',()=>run('apply',{ticket}),true))
     pane.scrollTop=pane.scrollHeight
   }
   async function run(op,data={}){
     if(working||!canUse())return
     const started=plan()
     if(op==='apply'&&(!ticket||started!==lastPlan))return clear()
     working=true;lastPlan=started
     report(op==='apply'?'正在备份并写入，请勿拔线…':'正在核对设备…')
     paint()
     try{
        const d=await post(op,data)
        if(!work.isConnected||!canUse())return
        if(op==='apply')report('已写入并复核。备份在 backups / '+d.backup)
        else if(started!==plan())report('方案刚刚更改，请重新核对。')
        else if(op==='files'){
           report(d.files.length?'选择要还原的键位备份':'还没有本机备份。')
           if(!d.files.length)return
           const pick=document.createElement('select');pick.setAttribute('aria-label','键位备份')
           for(const f of d.files)pick.add(new Option(f.replace('original','原始').replace('.a3r',''),f))
           view='restore';rep.append(pick,button('取消',clear),button('核对还原',()=>run('restore',{file:pick.value}),true))
        }else if(op==='read'){
           report(d.changes.length?'板载自定义键位':'板载键位均为默认值。')
           if(d.changes.length){const list=document.createElement('pre');list.textContent=d.changes.join('\n');rep.append(list)}
           if(!['Fn','Dial'].includes(source().selected)&&d.changes.length){
             const id=source().selected
             rep.append(button('恢复当前键的板载默认值',()=>run('stage',{keys:{[id]:id}})))
           }
           view='read'
        }else confirm(d)
        pane.scrollTop=pane.scrollHeight
     }catch(e){report(e.message||'请重新读取设备。',true)}
     finally{working=false;paint()}
   }
   async function light(){
     if(!holding||!work.isConnected||board()||!permitted()||!canUse()||document.hidden||panel.hidden){stop();paint();return}
     const {color,brightness,effect,pixels}=source()
     const runId=generation
     try{
       await post('light',{color,brightness,effect,pixels:effect==='custom'?pixels:undefined})
       if(holding&&runId===generation)holder=setTimeout(light,2400)
     }catch(e){if(runId===generation){stop();report(e.message,true)}}
     paint()
   }
   $('.a3Read').onclick=()=>run('read')
   $('.a3Restore').onclick=()=>run('files')
   use.onclick=()=>{
     if(!canUse()||working)return
     if(board())return run('stage',{keys:source().map})
     if(holding){stop();clear();paint();pane.scrollTop=0;return}
     clear();holding=true;paint();light()
   }
   function update(){
     if(board()||!permitted()||panel.hidden)stop()
     if(!board()&&view!=='')clear()
     if(panel.hidden){clear();pane.scrollTop=0}
     paint()
   }
   work.addEventListener('click',e=>{if(!box.contains(e.target)&&!action.contains(e.target))queueMicrotask(update)})
   work.addEventListener('input',()=>queueMicrotask(update))
   work.addEventListener('change',()=>queueMicrotask(update))
   active={paint,stop,update,closeSample}
   if(live){
     refresh()
     poll=setInterval(()=>{if(!work.isConnected)return leave();paint();refresh()},5000)
   }
   paint()
 }
 document.addEventListener('visibilitychange',()=>{
    if(document.hidden){active?.stop();active?.paint()}
    else if(active){active.paint();refresh()}
 })
 window.addEventListener('pagehide',leave)
 return {attach,leave,update:()=>active?.update(),live}
})()

