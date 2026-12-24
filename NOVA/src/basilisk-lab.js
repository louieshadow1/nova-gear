// Initial settings are offline drafts. Only a validated 1532:0083 HID exchange can unlock writes.
const novaLab=(()=>{
 const symbols={
   caret:'M8 5l10 7-10 7Z',
   sliders:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm8 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
   battery:'M4 6.5h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm18 3.5v4M6 10v4m3.5-4v4m3.5-4v4',
   aim:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 1v6m0 10v6M1 12h6m10 0h6m-10 0h.01',
   wave:'M1 12h5l3-8 5 16 3-8h6',
   signal:'M5 8a10 10 0 0 1 14 0M8 11a6 6 0 0 1 8 0m-5 4a1.4 1.4 0 1 0 2 0 1.4 1.4 0 0 0-2 0Z',
   info:'M21.2 12A9.2 9.2 0 1 1 2.8 12a9.2 9.2 0 1 1 18.4 0ZM12 11v5m0-9v.15'
 }
 const svg=id=>`<svg class="ico lab-${id}" aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[id]}"/></svg>`
 function panel(p,s){
  return `<aside class="info lab-side" aria-label="配置面板">
   <div class="tabs">
    <button data-do="tab" data-i="0" aria-pressed="false" aria-controls="lab-parts">部件目录 <b>${p.parts.length}</b></button>
    <button data-do="tab" data-i="1" aria-pressed="true" aria-controls="lab-driver">设备驱动</button>
    <span class="lab-sim" >本地草稿</span>
   </div>
   <section class="partsTab" id="lab-parts" aria-label="部件目录" hidden>
    <details class="lab-tree">
     <summary class="readout">${svg('caret')}<strong>整体视图</strong><span class="lab-closed">展开部件</span><span class="lab-open">收起部件</span></summary>
     <p class="lab-part-desc">选择部件单独查看，再次点击返回整体。</p>
     <div class="partlist">${p.parts.map((a,i)=>`<button data-do="part" data-i="${i}" aria-pressed="false"><b>${nums(i+1)}</b> ${a.name}</button>`).join('')}</div>
    </details>
    <section class="displayPrefs" aria-label="展示设置">
     <h3>${svg('sliders')}展示设置</h3>
     <div class="lab-pref"><h4>拆合速度</h4>
      <div class="speeds" role="group" aria-label="拆合速度">${[.5,1,1.5].map(v=>`<button data-do="speed" data-speed="${v}" aria-pressed="${s.speed===v}">${v}×</button>`).join('')}</div>
     </div>
     <div class="lab-pref"><h4>场景灯光</h4>
      <div class="speeds" role="group" aria-label="场景灯光">${p.lights.map((v,i)=>`<button data-do="lamp" data-i="${i}" aria-pressed="${s.light===i}"><i class="lab-swatch" aria-hidden="true"></i>${v}</button>`).join('')}</div>
     </div>
    </section>
   </section>
   <section class="driverTab" id="lab-driver" aria-label="设备驱动" >
    ${p.id==='basilisk-x'?driver():''}
   </section>
   <button class="more" data-do="detail">返回可视化前台 ${icon('arrow')}</button>
  </aside>`
 }

 const empty=()=>BX.normalize({table:{active:3,rows:[400,800,1600,3200,6400].map(x=>[x,x])},hz:1000,idle:300,low:38,
    ...BX.defaults})
 const presets={'通用':[400,800,1600,3200,6400],'低灵敏':[400,600,800,1000,1200],'手册五档':[800,1800,3600,7200,16000],'支持页五档':[800,1800,3200,7200,16000]}
 const storage='nova.basilisk-x.v1.', clone=structuredClone
 let base=null,dev=null,cfg=empty(),section=0,selected='b4',axis='xy',busy=false,review=false,notice='',alert=false,record=false
 let name='',offline=null,session=0,readAt=0,diagnostic=null
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const yes=b=>b?'':' disabled'
 const diff=()=>BX.changes(base?.config||empty(),cfg)
 const row=()=>cfg.table?cfg.table.rows[cfg.table.active-1]:cfg.dpi
 const delta=()=>diff().length
 function value(k,v){
   if(v==null)return '未读取'
   if(k==='hz')return v+' Hz'
   if(k==='idle')return v%60?v+' 秒':v/60+' 分钟'
   if(k==='low')return Math.round(v*100/255)+'%'
   if(k==='dpi')return v.join(' × ')
   if(k==='table')return v.rows.map(([x,y],i)=>(i+1===v.active?'● ':'')+(x===y?x:x+'/'+y)).join(' · ')
   return BX.caption(v)
 }
 function take(key,def=[]){
   try{
    const items=JSON.parse(localStorage.getItem(storage+key))
    return Array.isArray(items)?items.filter(item=>{
     try{return item?.model==='1532:0083'&&!!BX.normalize(item.config)&&typeof item.name==='string'}catch{return false}
    }):def
   }catch{return def}
 }
 function keep(key,list){
   const s=JSON.stringify(list)
   try{localStorage.setItem(storage+key,s);return localStorage.getItem(storage+key)===s}catch{return false}
 }
 function snapshot(title,config){
   return {model:'1532:0083',version:1,name:title,config:BX.normalize(config),at:new Date().toISOString()}
 }
 function backup(r,target){
   const item={...snapshot('写前备份',r.config),device:r.device,target,firmware:r.firmware}
   return keep('history',[item,...take('history')].slice(0,30))
 }
 function history(){
   return take('history').filter(h=>base?.device?h.device===base.device:!base||!h.device)
 }
 const stamp=s=>new Date(s).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
 const batch=(cmd,obj,current)=>Object.entries(obj).map(([v,t])=>`<button data-bx="${cmd}" data-v="${v}" aria-pressed="${v===String(current)}">${t}</button>`).join('')
 function header(){
  const bat=base?.battery
  return `<div class="bx-hw">
    <div><strong>${svg('signal')} ${base?'HyperSpeed · 2.4 GHz':'2.4 GHz 接收器'}</strong>
    <small id="drv-transport">${base?'上次读取 '+new Date(readAt).toLocaleTimeString('zh-CN',{hour12:false}):'插入接收器，唤醒鼠标'}</small></div>
    <div class="bx-power" aria-label="电池电量">${svg('battery')}${bat==null?'—':bat+'%'}</div>
    <button class="bx-read" data-bx="read">${base?'重新读取':'读取鼠标'}</button>
   </div><div class="bx-sections" role="group" aria-label="驱动功能">${batch('section',['性能','板载改键','方案','测试','联动'],section)}</div>`
 }
 function footer(){
  const n=delta(),bad=Object.keys(cfg).some(k=>k.startsWith('b'))&&!BX.mainClick(cfg)
  const msg=busy?notice:bad?'标准层至少保留一个实体键用于左击':notice||(base?(n?`${n} 项更改尚未写入`:'与上次读取一致'):'可先编辑方案，连接后再写入')
  if(section===4&&(!n||deskToken)&&!review)return `<div class="bx-msg" role="status" data-warn="${!!alert}">${esc(notice||(deskToken?'联动已开启 · 仅限本次会话':base?'动作保存在本机，需手动启用':'可先编辑动作，启用需 2.4G 已读'))}</div>
   <div class="bx-controls"><button data-bx="section" data-v="1"${yes(!busy)}>选择鼠标键</button><button class="bx-apply" data-bx="${deskToken?'dxStop':'dxSave'}"${yes(!busy)}>${deskToken?'关闭本次联动':editing>=0?'更新本地动作':'添加本地动作'}</button></div>`
  return `<div class="bx-msg" role="status"  data-warn="${!!(bad||alert)}">${esc(msg)}</div>
  <div class="bx-controls"><button class="drv-reset" data-bx="discard" ${yes(!busy&&n>0)}>${icon('reset')}撤销修改</button>
  <button class="bx-apply" data-bx="${base?'review':'save'}"${yes(!busy&&!bad&&(!base||n>0))}>${base?('核对写入'+(n?' · '+n:'')):'保存本地方案'} ${icon('arrow')}</button></div>`
 }
 function performancePanel(){
  const t=cfg.table,v=row(),rate=cfg.hz
  const a=axis==='y'?1:0
  const dpi=v?.[a]
  return `${v?`<div class="drv-group drv-dpi">
   <div class="drv-head"><h3>${svg('aim')}灵敏度 <small>DPI</small></h3>
    <div class="drv-step"><button data-bx="adjust" data-v="-50" aria-label="降低 50 DPI">${icon('minus')}</button><input type="number" id="drv-value" min="100" max="16000" step="50" inputmode="numeric" aria-label="DPI 数值" value="${dpi}"><button data-bx="adjust" data-v="50" aria-label="提高 50 DPI">${icon('plus')}</button></div>
   </div>
   <input id="drv-range" type="range" aria-label="DPI 灵敏度" min="100" max="16000" step="50" value="${dpi}">
   <div class="drv-limits"><span>100</span><button data-bx="axis" data-v="${axis==='xy'?'x':'xy'}">${axis==='xy'?'X / Y 同步':'合并双轴'}</button>${axis!=='xy'?batch('axis',{x:'X '+v[0],y:'Y '+v[1]},axis):''}<span>16,000</span></div>
   ${t?`<div class="drv-options dpi-options" aria-label="DPI 档位">${t.rows.map(([x,y],i)=>`<button data-bx="stage" data-v="${i+1}" aria-pressed="${t.active===i+1}" title="选择第 ${i+1} 档">${x!==y?x+'<small>'+y+'</small>':x}</button>`).join('')}</div>
   <div class="bx-line bx-mini"><span>第 ${t.active} 档 · 共 ${t.rows.length} 档</span><button data-bx="fewer"${yes(t.rows.length>1)}>删当前档</button><button data-bx="more"${yes(t.rows.length<5)}>＋ 增加</button></div>`:`<small>未读取到档位表，仅调整当前 DPI</small>`}
   </div>`:'<p class="bx-help">未读取到 DPI，已锁定调节。</p>'}
   ${rate?`<div class="drv-group drv-rate">
    <div class="drv-head"><h3>${svg('wave')}回报率 <small>Hz</small></h3><output id="drv-period">间隔 ${1000/rate} ms</output></div>
    <div class="drv-options" role="group" aria-label="回报率">${Object.keys(bxSpec.rates).map(n=>`<button data-rate="${n}" data-bx="rate" data-v="${n}" aria-pressed="${rate===+n}">${n}</button>`).join('')}</div>
   </div>`:'<p class="bx-help">未读取到回报率，已锁定调节。</p>'}
   ${cfg.idle||cfg.low?`<div class="drv-group bx-sleep">
    ${cfg.idle?`<label>空闲休眠<select id="bx-idle" aria-label="空闲休眠">${cfg.idle%60?`<option selected value="${cfg.idle}">${value('idle',cfg.idle)}</option>`:''}${Array.from({length:15},(_,i)=>`<option ${(i+1)*60===cfg.idle?'selected':''} value="${(i+1)*60}">${i+1} 分钟</option>`).join('')}</select></label>`:''}
    ${cfg.low?`<label>低电量阈值<select id="bx-low" aria-label="低电量阈值">${Array.from({length:21},(_,i)=>`<option ${Math.round(cfg.low*100/255)===i+5?'selected':''} value="${Math.floor((i+5)*255/100)}">${i+5}%</option>`).join('')}</select></label>`:''}
   </div>`:''}
    <div class="bx-block">
     <div class="bx-line"><span>指针速度与加速度</span><button data-bx="mouseProps"${yes(placement.live)}>Windows 鼠标属性</button></div>
     <div class="bx-hot"><button data-bx="singleDpi"${yes(t&&t.rows.length>1)}>只用当前档</button><button data-bx="testArea">测量 DPI 与采样</button></div>
    </div>`
 }
const shortcuts={'k:8:7':'显示桌面','k:8:8':'资源管理器','k:8:21':'运行','k:8:12':'设置','k:8:22':'搜索','k:8:25':'剪贴板','k:8:43':'任务视图','k:10:22':'截图','k:4:43':'切换窗口','k:3:41':'任务管理器','k:1:4':'全选','k:1:27':'剪切','k:1:6':'复制','k:1:25':'粘贴','k:1:29':'撤销','k:1:28':'重做','k:1:22':'保存','k:1:9':'查找','k:1:23':'新标签页','k:1:26':'关闭标签页','k:3:23':'恢复标签页','k:4:80':'后退','k:4:79':'前进','k:8:80':'窗口靠左','k:8:79':'窗口靠右','k:9:80':'上个桌面','k:9:79':'下个桌面','k:8:6':'Win + C','k:8:11':'Win + H','k:8:14':'连接设备','k:8:19':'投影','k:8:27':'系统菜单'}
 const options=(obj,v)=>Object.entries(obj).map(([key,text])=>`<option value="${esc(key)}" ${String(v)===key?'selected':''}>${esc(text)}</option>`).join('')
 const layerCount=(c,l)=>BX.ids.filter(i=>c?.[l+i]).length
 const layerKeys=l=>BX.ids.filter(i=>cfg[l+i])
 const token=(x,y)=>'c:'+x+(x===y?'':':'+y)
 function keysPanel(){
  if(!layerKeys('b').length)return `<div class="bx-block"><h3>暂不能写入板载键位</h3><p>没有读到有效的第 1 槽键位。请唤醒鼠标、退出其他配置工具后重读。仍可调整已读出的性能项目。</p></div>`
  if(!cfg[selected])selected='b'+layerKeys('b')[0]
  const layer=selected[0],hs=layer==='h',keys=layerKeys(layer),id=+selected.slice(1)
  const raw=cfg[selected],turbo=raw.startsWith('t:'),s=turbo?raw.split(':').slice(2).join(':'):raw
  const key=s.startsWith('k:'),custom=s.startsWith('c:'),[,m,u]=s.split(':'),interval=turbo?+raw.split(':')[1]:0
  const special=Object.fromEntries(Object.entries(BX.actions).filter(([v])=>BX.valid(selected,v)))
  return `<div class="bx-block bx-layers">
    <div class="bx-hot"><button data-bx="layer" data-v="b" aria-pressed="${!hs}">标准层 · ${layerCount(cfg,'b')}</button><button data-bx="layer" data-v="h" aria-pressed="${hs}"${yes(layerCount(cfg,'h'))}>HyperShift · ${layerCount(cfg,'h')}</button></div>
    ${hs?`<p>${BX.hasShift(cfg)?'按住 '+BX.ids.filter(i=>cfg['b'+i]==='shift').map(i=>BX.names[i]).join(' / ')+' 使用本层。':'先在标准层分配一个「按住 HyperShift」键才能调用本层。'}</p>`:''}
   </div><div class="bx-block bx-grid">${keys.map(i=>{
    const k=layer+i
    return `<button aria-pressed="${selected===k}" data-bx="pick" data-v="${k}" class="${diff().includes(k)?'edited':''}"><span>${BX.names[i]}</span><strong>${BX.caption(cfg[k])}</strong></button>`}).join('')}</div>
   <div class="bx-block bx-map">
    <div class="drv-head"><h3>${BX.labels[selected]}</h3><button data-bx="factory">恢复标准功能</button></div>
    <select aria-label="分配功能" id="bx-action">
     <option value="key"${key?' selected':''}>键盘按键 / 组合键</option>
     <option value="clutch"${custom?' selected':''}>按住切换 DPI</option>
     ${options(special,s)}
    </select>
    ${key?`<div class="bx-hot">${['Ctrl','Shift','Alt','Win'].map((t,i)=>`<button aria-pressed="${!!(+m&1<<i)}" data-bx="modifier" data-v="${1<<i}">${t}</button>`).join('')}
      <select aria-label="目标按键" id="bx-key">${options(BX.usage,u)}</select></div>`:''}
    ${custom?`<div class="bx-hot bx-pair">${['X','Y'].map((t,i)=>`<label>${t} <input type="number" step="50" min="100" max="16000" id="bx-clutch${i?'-y':''}" value="${i?u||m:m}"></label>`).join('')}<button data-bx="syncClutch">同步</button></div>`:''}
    ${key||s.startsWith('m:')?`<label>按住连发<select id="bx-turbo">${options({0:'关闭',...Object.fromEntries(Array.from({length:50},(_,i)=>[Math.floor(1000/(i+1)),(i+1)+' 次 / 秒']).reverse()),...(turbo?{[interval]:Number((1000/interval).toFixed(1))+' 次 / 秒'}:{})},interval)}</select></label>`:''}
    <div class="bx-hot">${batch('assign',{'k:1:6':'复制','k:1:25':'粘贴','k:1:29':'撤销','k:0:104':'F13'},s)}</div>
    <button data-bx="record" aria-pressed="${record}">${icon('keyboard')}${record?'请按组合键，Esc 取消':'录入快捷键'}</button>
    <select id="bx-shortcut" aria-label="快捷操作"><option value="">Windows 与常用快捷操作…</option>${options(shortcuts,'')}</select>
    <div class="bx-hot">
    <button data-bx="wheelShift"${yes(!hs&&id!==9&&id!==10&&cfg.h9&&cfg.h10)}>按住此键 + 滚轮调档</button>
    <button data-bx="toDesk">绑定桌面动作</button></div>
    <p>滚轮调档会同时设置本键为 HyperShift、第二层滚轮为升档与降档。${base?'仅开放已读取的键位。':'连接后按读取结果开放写入。'} 新动作需确认固件读回及实际响应。</p>
   </div>`
 }
 function editPlan(cmd,i){
   const items=take('plans'),a=items[i]
   BX.check(a,'找不到此方案')
   if(cmd==='rename'){
     const n=prompt('新的方案名称',a.name)
     if(n===null)return
     BX.check(n.trim()&&n.trim().length<=24,'名称请填写 1 到 24 个字')
     a.name=n.trim()
   }else if(cmd==='copyPlan')items.splice(i+1,0,snapshot(a.name.slice(0,20)+' 副本',a.config))
   else if(cmd==='removePlan'){
     if(!confirm('删除本地方案「'+a.name+'」？写前备份和鼠标设置均保留。'))return
     items.splice(i,1)
   }else if(cmd==='updatePlan'){
     BX.check(!layerCount(cfg,'b')||BX.mainClick(cfg),'请在标准层保留一个左键')
     if(!confirm('用当前草稿替换本地方案「'+a.name+'」？'))return
     items[i]=snapshot(a.name,cfg)
   }else if(cmd==='saveAsJson'){download(a,'plan-');return}
   else if(cmd==='diffPlan'){
     const diffs=BX.changes(cfg,a.config).filter(k=>k in a.config).map(k=>BX.labels[k]+'　'+value(k,cfg[k])+' → '+value(k,a.config[k]))
     window.alert(diffs.length?diffs.join('\n'):'此方案包含的项目与当前草稿一致。');return
   }
   BX.check(keep('plans',items),'本地保存失败')
   say('本地方案已更新，鼠标未改动。')
 }

// Separate local rules and board plans. Nothing from an imported plan is executable.
 const kinds={macro:'宏 · 按键与延时',text:'输入文字',program:'启动本机应用',web:'打开 HTTPS 网页',next:'下一动作组',previous:'上一动作组',micUp:'麦克风音量 +5%',micDown:'麦克风音量 −5%',micMute:'麦克风静音 / 恢复',allMute:'扬声器和麦克风全部静音'}
 const plays={once:'固定次数',hold:'按住重复',toggle:'再按停止'}
 const mouseOps={1:'左击',2:'右击',3:'中击',4:'后退',5:'前进',9:'向上滚动',10:'向下滚动',104:'向左滚动',105:'向右滚动'}
 const mediaOps={173:'静音',174:'音量 −',175:'音量 +',176:'下一曲',177:'上一曲',178:'停止',179:'播放 / 暂停'}
 const scenes={0:'动作组 1',1:'动作组 2',2:'动作组 3',3:'动作组 4'}
 const triggers=Object.fromEntries(Array.from({length:12},(_,i)=>[13+i,'F'+(13+i)]))
 const toVk=n=>n>=4&&n<=29?n+61:n>=30&&n<=38?n+19:n===39?48:n>=58&&n<=69?n+54:n>=89&&n<=97?n+8:
 ({40:13,41:27,42:8,43:9,44:32,45:189,46:187,47:219,48:221,49:220,51:186,52:222,53:192,54:188,55:190,56:191,57:20,70:44,71:145,72:19,73:45,74:36,75:33,76:46,77:35,78:34,79:39,80:37,81:40,82:38,83:144,84:111,85:106,86:109,87:107,98:96,99:110})[n]
 const vkNames=Object.fromEntries(Object.entries(BX.usage).filter(([k])=>toVk(+k)).map(([k,n])=>[toVk(+k),n]))
 const keyKinds={key:vkNames,mouse:mouseOps,media:mediaOps,wait:{0:'等待'}}
 const blankRule=(f=13,scene=0)=>({trigger:f,app:'',scene,kind:'macro',text:'',mode:'once',count:1,steps:[]})
 let rule=blankRule(),editing=-1,deskToken=null,deskState=null,pinger,recTime=0,recording=false,recIndex=-1
 let meter=null,measuring=false,centimeters=10,programName='',savedRules=[]
 try{const data=JSON.parse(localStorage.getItem(storage+'desktop'));if(Array.isArray(data))savedRules=data.filter(r=>r&&Object.hasOwn(kinds,r.kind)&&r.kind!=='program'&&Object.hasOwn(triggers,r.trigger)&&Object.hasOwn(scenes,r.scene)&&typeof r.app==='string'&&typeof r.text==='string'&&Array.isArray(r.steps)&&r.steps.every(st=>st&&typeof st.op==='string')).slice(0,48)}catch{}
 const isLive=()=>!!(placement.live&&base?.bank===1&&dev?.io.lease&&!systemLines.includes('bluetooth'))
 const mapped=(f,c=cfg)=>Object.keys(c||{}).filter(k=>c[k]==='k:0:'+(91+f)&&(!k.startsWith('h')||BX.hasShift(c))).map(k=>BX.labels[k]).join('、')
 const brief=r=>`${scenes[r.scene]} · ${r.app||'所有应用'} · F${r.trigger} · ${kinds[r.kind]}${r.kind==='program'?' '+r.programName:r.kind==='web'?' '+r.text:r.kind==='macro'?' '+r.steps.length+' 步':r.kind==='text'?' '+r.text.length+' 字':''}`
 const currentState=()=>deskState?`${scenes[deskState.scene]} · ${deskState.info} · ${deskState.events} 次`:'本次未启用'
 async function desktopCall(obj){
  BX.check(placement.live,'请使用 NOVA-设备联动.exe')
  const body=JSON.stringify(obj)
  BX.check(new TextEncoder().encode(body).length<=65536,'本次动作总量超过 64 KB，请减少内容')
  let res
  try{
   res=await fetch('bx-desktop',{method:'POST',mode:'same-origin',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json','X-Nova-Device':'1532-0083'},body,keepalive:obj.op==='stop',signal:AbortSignal.timeout(obj.op==='choose'?180000:7000)})
   BX.check(res.ok,'联动不可用')
  }catch{throw Error('本机联动不可用，请用新版 Windows 程序启动。')}
  const result=await res.json()
  BX.check(!result.error,result.error)
  return result
 }
 function showDesk(r){
   const old=deskState
   deskState=r
   const el=$('#bx-live')
   if(el)el.textContent=currentState()
   if(r&&old&&r.scene!==old.scene)say('当前使用'+scenes[r.scene])
 }
 function clearDesk(){
   clearInterval(pinger);deskToken=null;showDesk(null)
 }
 async function stopDesk(){
   const token=deskToken
   clearDesk()
   if(token)await desktopCall({op:'stop',token})
 }
 window.addEventListener('pagehide',()=>{if(deskToken)stopDesk().catch(()=>{})})
 async function ping(op='ping'){
   const token=deskToken
   if(!token)return
   try{
    const r=await desktopCall({op,token})
    if(token===deskToken)showDesk(r)
   }catch(err){
    if(token===deskToken){clearDesk();say(err.message+' 会话失联后最多 80 秒停止。',true);paint()}
   }
 }
 const stepLabel=s=>s.op==='wait'?'等待':[(s.op==='key'?['Ctrl','Shift','Alt','Win'].filter((v,i)=>s.mod&(1<<i)):[]).join(' + '),keyKinds[s.op]?.[s.key]].filter(Boolean).join(' + ')
 function macroEditor(){
  return `<div class="bx-hot">
    <button data-bx="recordMacro" aria-pressed="${recording}">${recording?'结束录入 · Esc':'录入键盘序列'}</button>
    <select id="dx-add" aria-label="追加动作"><option value="">＋ 添加步骤</option><option value="key">键盘</option><option value="mouse">鼠标</option><option value="media">多媒体</option><option value="wait">延时</option></select></div>
    <p>${recording?'仅录入此按钮聚焦期间的快捷键。按 Esc 或移开焦点结束。':'只录入此处按下的快捷键及时间。点击步骤可以修改。'}</p>
    ${rule.steps.map((s,i)=>`<div class="bx-step">
     <button data-bx="stepEdit" data-v="${i}" aria-pressed="${i===recIndex}">${i+1}　${esc(stepLabel(s))}<small>${s.hold?esc(s.hold)+' ms · ':''}等待 ${esc(s.ms)} ms</small></button>
     <button data-bx="stepUp" data-v="${i}" aria-label="上移"${yes(i)}>↑</button>
     <button data-bx="stepDown" data-v="${i}" aria-label="下移"${yes(i+1<rule.steps.length)}>↓</button>
     <button data-bx="stepDrop" data-v="${i}" aria-label="移除">×</button>
    </div>${recIndex===i?`<div class="bx-block bx-step-edit">
     ${s.op==='wait'?'':`<select id="dx-key" aria-label="宏按键">${options(keyKinds[s.op]||{},s.key)}</select>`}
     ${s.op==='key'?`<div class="bx-hot">${['Ctrl','Shift','Alt','Win'].map((t,i)=>`<button data-bx="stepMod" data-v="${1<<i}" aria-pressed="${!!(s.mod&1<<i)}">${t}</button>`).join('')}</div>`:''}
     <div class="bx-hot bx-pair">${s.op==='wait'?'':`<label>按住 <input id="dx-hold" type="number" min="0" max="3000" value="${esc(s.hold)}"></label>`}<label>等待 <input id="dx-ms" type="number" min="0" max="5000" value="${esc(s.ms)}"></label> ms</div></div>`:''}`).join('')}
    <div class="bx-hot"><select id="dx-mode" aria-label="播放方式">${options(plays,rule.mode)}</select>${rule.mode==='once'?`<label>重复 <input type="number" min="1" max="20" id="dx-count" value="${esc(rule.count)}"> 次</label>`:'<small>单次最多 60 秒</small>'}</div>`
 }
 function desktopPanel(){
  const at=mapped(rule.trigger)
  return `<div class="bx-block bx-desk">
   <div class="bx-line"><h3>Windows 联动</h3><strong id="bx-live">${esc(currentState())}</strong></div>
   <p>把鼠标键设为 F13 至 F24，核对写入后启用。板载只保存触发键。联动在此程序运行期间生效，其他应用也可能收到原 F 键。</p>
   <div class="bx-hot">${deskToken?'<button data-bx="dxCancel">停止播放</button><button data-bx="dxScene">切换组</button>':`<button class="bx-start" data-bx="dxArm"${yes(isLive()&&savedRules.length&&!measuring)}>启用本次联动</button>`}</div>
   ${savedRules.map((r,i)=>`<div class="bx-item"><span>${esc(brief(r))}<small>${esc(mapped(r.trigger,base?.config||{})||'尚未从鼠标读到触发键')}</small></span><button data-bx="dxEdit" data-v="${i}">查看</button><button data-bx="dxDelete" data-v="${i}"${yes(!deskToken)}>移除</button></div>`).join('')}
  </div>
  <div class="bx-block bx-map bx-desk">
   <div class="bx-line"><h3>${editing>=0?'编辑动作':'新建动作'}</h3><button data-bx="dxNew">清空编辑</button></div>
   <div class="bx-hot"><select id="dx-scene" aria-label="动作组">${options(scenes,rule.scene)}</select><select id="dx-trigger" aria-label="触发键">${options(triggers,rule.trigger)}</select></div>
   <div class="bx-line"><span>草稿 · ${esc(at||'尚未分配')}</span><button data-bx="dxBind"${yes(cfg[selected]&&!deskToken)}>分给${esc(BX.labels[selected])}</button></div>
   <input id="dx-app" placeholder="限定进程，如 notepad.exe，留空通用" aria-label="前台应用" maxlength="76" value="${esc(rule.app)}">
   <select id="dx-kind" aria-label="桌面动作">${options(kinds,rule.kind)}</select>
   ${rule.kind==='macro'?macroEditor():rule.kind==='text'?`<textarea rows="4" maxlength="512" id="dx-text" aria-label="插入文字" placeholder="输入内容，会发送给触发时的前台窗口">${esc(rule.text)}</textarea>`:rule.kind==='web'?`<input type="url" id="dx-text" maxlength="1024" placeholder="https://" aria-label="HTTPS 网页" value="${esc(rule.text)}">`:rule.kind==='program'?`<button class="bx-draft" data-bx="dxChoose"${yes(placement.live)}>${esc(programName||'选择本机 .exe')}</button><p>只在本次程序中有效，不带参数。</p>`:''}
   ${delta()?`<button class="bx-draft" data-bx="dxSave"${yes(!deskToken)}>${editing>=0?'更新本地动作':'添加本地动作'}</button>`:''}
   <p>同组内优先匹配前台进程名，留空作为默认。普通动作以明文保存在当前浏览器，请勿填写密码。启用前请逐条检查。关闭联动后再改键或自检。</p>
  </div>`
 }

function storeRules(items){
   BX.check(!deskToken,'请先关闭本次联动')
   BX.check(items.length<=48,'当前最多保存 48 条动作')
   BX.check(keep('desktop',items.filter(r=>r.kind!=='program')),'本地保存失败')
   savedRules=items
 }
 function resetRule(f=13,scene=rule.scene){
   rule=blankRule(f,scene);editing=recIndex=-1;programName='';recording=false
 }
 function int(n,min,max){return Math.min(max,Math.max(min,Math.round(+n||0)))}
 function deskInput(el){
   const k=el.id.slice(3),v=el.value
   if(k==='pad'){surfaceName=v.trim().slice(0,20);el.value=surfaceName;return}
   if(k==='target'){goalDpi=int(v,100,16000);el.value=goalDpi;const next=padSummary();const act=$('[data-bx=dxSuggest]');if(act&&next.ready)act.textContent='采用 '+next.proposed+' 草稿';return}
   if(k==='app'||k==='text'){rule[k]=v;return}
   if(k==='mode'){rule.mode=v;rule.count=1}
   else if(k==='trigger'||k==='scene')rule[k]=+v
   else if(k==='kind'){rule.kind=v;rule.mode='once';rule.count=1;rule.text='';programName=''}
   else if(k==='add'&&Object.hasOwn(keyKinds,v)){
      BX.check(rule.steps.length<64,'最多录入 64 步')
      recIndex=rule.steps.length;rule.steps.push({op:v,key:v==='key'?65:+Object.keys(keyKinds[v])[0],mod:0,ms:v==='wait'?250:80,hold:v==='wait'?0:25})
   }else if(k==='count'){rule.count=int(v,1,20);el.value=rule.count;return}
   else if(k==='key')rule.steps[recIndex].key=+v
   else if(k==='hold'||k==='ms'){rule.steps[recIndex][k]=int(v,0,k==='ms'?5000:3000);el.value=rule.steps[recIndex][k];return}
   else if(k==='cm'){centimeters=int(v,1,100);el.value=centimeters;return}
   else return
   paint()
 }
 function captureMacro(e){
   if(!recording||e.target.dataset.bx!=='recordMacro')return false
   e.preventDefault();e.stopImmediatePropagation()
   if(e.repeat||!e.isTrusted)return true
   if(e.key==='Escape'||rule.steps.length>=64){recording=false;paint();return true}
   const vk=toVk(mapping[e.code])
   if(!vk)return true
   const now=window.performance.now()
   if(recTime&&rule.steps.length)rule.steps.at(-1).ms=int(now-recTime-20,0,5000)
   recTime=now
   rule.steps.push({op:'key',key:vk,mod:+e.ctrlKey+2*e.shiftKey+4*e.altKey+8*e.metaKey,ms:80,hold:20})
   e.target.textContent='录入中 · '+rule.steps.length+' 步 · Esc'
   if(rule.steps.length>=64){recording=false;paint()}
   return true
 }
 async function runDesk(cmd,v){
   const i=+v
   if(['dxNote','dxPad','dxForget','dxSuggest'].includes(cmd))return surfaceCmd(cmd,v)
   if(cmd==='toDesk'){
    section=4
    const current=cfg[selected]?.match(/^k:0:(10[4-9]|11[0-5])$/)
    resetRule(current?+current[1]-91:Object.keys(triggers).map(Number).find(f=>!mapped(f))||13)
    say('已选择'+BX.labels[selected]+'，请在下方分配触发键。')
   }else if(cmd==='dxNew')resetRule()
   else if(cmd==='dxBind'){
    BX.check(cfg[selected]&&!deskToken,'请先在「板载改键」选择按键')
    cfg[selected]='k:0:'+(rule.trigger+91)
    say('已在草稿中把'+BX.labels[selected]+'设为 F'+rule.trigger+'。核对写入后才生效。')
   }else if(cmd==='dxEdit'){
    rule=clone(savedRules[i]);programName=rule.programName||'';editing=i;recIndex=-1
   }else if(cmd==='dxDelete'){
    if(!confirm('移除这条本地动作？'))return
    storeRules(savedRules.filter((_,j)=>i!==j));resetRule()
   }else if(cmd==='dxChoose'){
    const x=await desktopCall({op:'choose'})
    if(!x.cancel){rule.text=x.id;programName=x.name}
   }else if(cmd==='recordMacro'){
    recording=!recording;recTime=0;recIndex=-1
   }else if(cmd==='stepEdit')recIndex=recIndex===i?-1:i
   else if(cmd==='stepMod')rule.steps[recIndex].mod^=i
   else if(cmd==='stepDrop'){rule.steps.splice(i,1);recIndex=-1}
   else if(cmd==='stepUp'||cmd==='stepDown'){
    const j=i+(cmd==='stepUp'?-1:1)
    rule.steps.splice(j,0,...rule.steps.splice(i,1));recIndex=j
   }else if(cmd==='dxSave'){
    const r=clone(rule)
    r.app=r.app.trim().replace(/\.exe$/i,'').trim()
    BX.check(!r.app||/^[\p{L}\p{N}_ .()-]{1,72}$/u.test(r.app),'请只填前台应用进程名')
    BX.check(!savedRules.some((item,j)=>j!==editing&&item.scene===r.scene&&item.trigger===r.trigger&&item.app.toLowerCase()===r.app.toLowerCase()),'同组已有相同触发键与应用，请查看并编辑')
    if(r.kind==='macro'){
      BX.check(r.steps.length&&r.steps.length<=64,'请添加 1 到 64 步')
      BX.check(r.steps.reduce((sum,step)=>sum+step.hold+step.ms+10,0)*r.count<=60000,'请把每轮缩短到 60 秒内')
    }else r.steps=[]
    if(r.kind==='web'){
      BX.check(/^https:\/\/[^\s\\"<>]+$/i.test(r.text),'请填写完整的 HTTPS 地址')
      const url=new URL(r.text);BX.check(!url.username&&!url.password,'网址不能含账号或密码');r.text=url.href
    }
    if(r.kind==='program'){BX.check(r.text&&programName,'请先选择程序');r.programName=programName}
    if(r.kind==='text')BX.check(r.text.length,'请先填写文字')
    const items=savedRules.slice()
    items[editing>=0?editing:items.length]=r;storeRules(items)
    editing=items.indexOf(r);rule=clone(r)
    say('已保存本地动作。启用联动前请先核对并写入触发键。')
   }else if(cmd==='dxArm'){
    BX.check(!deskToken&&isLive()&&!delta(),'请先核对并完成触发键写入，再启用联动')
    const rules=savedRules.filter(r=>mapped(r.trigger,base.config))
    BX.check(rules.length,'尚未从鼠标读到对应的 F13 至 F24 触发键')
    if(!confirm('本次启用下列动作。浏览器关闭、连接中断或联动超时将停止。请确认前台应用适合接收输入。\n\n'+rules.map(brief).join('\n')+(savedRules.length>rules.length?'\n另有 '+(savedRules.length-rules.length)+' 项无对应按键，已跳过。':'')))return
    const confirmed=await dev.read()
    BX.check(confirmed.device===base?.device&&BX.same(confirmed.config,base.config)&&isLive(),'设备或键位已变化，请重读')
    const r=await desktopCall({op:'arm',lease:dev.io.lease,rules})
    deskToken=r.token;showDesk(r)
    if(!isLive()||lostDuring){await stopDesk();throw Error('连接中断，已停止')}
    pinger=setInterval(()=>ping(),3500)
    say('已启用 '+rules.length+' 条动作，关闭程序后停止。')
   }else if(cmd==='dxStop'){await stopDesk();say('已关闭联动。')}
   else if(cmd==='dxCancel')await ping('cancel')
   else if(cmd==='dxScene')await ping('next')
   else if(cmd==='mouseProps')await desktopCall({op:'mouse'})
   else if(cmd==='meter')await measure()
 }
// Repeatable ruler checks, independent from the firmware's proprietary mat calibration.
 let surfaceName='常用鼠标垫',goalDpi=800
 function surfaces(){
   try{
    const arr=JSON.parse(localStorage.getItem(storage+'surfaces'))
    return Array.isArray(arr)?arr.filter(x=>x&&typeof x.name==='string'&&[x.at,x.dpi,x.nominal,x.hz,x.cm].every(Number.isFinite)&&x.dpi>0&&x.nominal>0).slice(0,60):[]
   }catch{return []}
 }
 function padSummary(){
   const entries=surfaces()
   const current=base?.live
   const isotropic=current&&current[0]===current[1]&&current[0]
   const rows=entries.filter(x=>x.name===surfaceName&&x.nominal===isotropic)
   const sorted=rows.map(x=>x.dpi).sort((a,b)=>a-b)
   const count=rows.length,median=count?(sorted[count>>1]+sorted[(count-1)>>1])/2:0
   const span=count?(sorted.at(-1)-sorted[0])/median:0
   const ready=count>=3&&span<=.1&&row()&&isotropic&&isLive()&&!delta()
   return {entries,rows,isotropic,count,median,span,ready,proposed:median&&isotropic?clamp(goalDpi*isotropic/median):0}
 }
 function surfacePanel(){
   const {entries,rows,isotropic,count,median,span,ready,proposed}=padSummary()
   return `<div class="bx-block bx-map">
    <h3>鼠标垫实测方案</h3>
    <p>同一表面、同一标称 DPI 测量至少 3 次。用中位数估算目标档位，仅生成 DPI 草稿，不改动抬升高度。</p>
    <div class="bx-line"><input id="dx-pad" maxlength="20" aria-label="表面名称" value="${esc(surfaceName)}"><button data-bx="dxNote"${yes(meter?.nominal&&meter.nominal===isotropic&&!meter.sway&&!meter.saved)}>记录本次</button></div>
    ${entries.length?`<div class="bx-hot">${[...new Set(entries.map(x=>x.name))].map(x=>`<button data-bx="dxPad" data-v="${esc(x)}" aria-pressed="${x===surfaceName}">${esc(x)}</button>`).join('')}</div>`:''}
    ${isotropic?`<div class="bx-line"><span>读取值 ${isotropic} · ${count} 次</span><b>${count?'中位数 '+median+' DPI':'等待记录'}</b></div>`:'<p>需用 Windows 读取相同 X/Y 的当前 DPI。</p>'}
    ${rows.slice(0,5).map(x=>`<div class="bx-line"><span>${x.cm} cm · ${x.dpi} DPI · ${x.hz} Hz</span><button data-bx="dxForget" data-v="${x.at}">移除</button></div>`).join('')}
    <div class="bx-line"><label>目标 DPI<input id="dx-target" type="number" min="100" max="16000" value="${goalDpi}"></label><button data-bx="dxSuggest"${yes(ready)}>采用${ready?' '+proposed:''}草稿</button></div>
    <p>${count>=3&&span>.1?'最高与最低值相差超过中位数的 10%，请检查距离和移动路线。':'请保持当前档位，沿同一直线移动。折返记录不参与计算。'}</p>
   </div>`
 }
 function surfaceCmd(cmd,v){
   if(cmd==='dxPad'){surfaceName=v;return}
   const a=padSummary()
   if(cmd==='dxSuggest'){
    BX.check(a.ready,'请重读并核对表面与档位')
    section=0;axis='xy';setDpi(a.proposed);say('已生成 '+a.proposed+' DPI 草稿，应用后请重新测量。');return
   }
   let items=a.entries
   if(cmd==='dxNote'){
    BX.check(meter?.nominal===a.isotropic&&!meter.saved&&!meter.sway&&surfaceName.trim(),'当前测量不可记录')
    surfaceName=surfaceName.trim()
    items=[{name:surfaceName,at:Date.now(),dpi:meter.dpi,nominal:meter.nominal,hz:meter.hz,cm:meter.cm},...items].slice(0,60)
   }else items=items.filter(x=>x.at!==+v)
   BX.check(keep('surfaces',items),'保存表面记录失败')
   if(cmd==='dxNote')meter.saved=true
   say('本地记录已更新。')
 }

 function toolsPanel(){
   return `<div class="bx-block bx-map">
    <h3>原始输入测量</h3>
    <p>使用 Windows 联动版读取 2.4G 后，沿直尺单向移动。点击开始后有 2 秒准备，提示出现后在 5 秒内移完，停住等结果。</p>
    <div class="bx-line"><label>距离 <input type="number" id="dx-cm" min="1" max="100" value="${centimeters}"> cm</label><button data-bx="meter"${yes(isLive()&&!deskToken&&!measuring)}>开始测量</button></div>
    ${meter?`<div class="bx-line"><b>约 ${meter.dpi} DPI</b><span>${meter.samples} 次 · ${meter.hz} Hz</span></div>
     <div class="bx-line"><span>间隔中位数 ${meter.median} ms</span><span>P95 ${meter.p95} ms</span></div>
     <p>本次 ${meter.cm} cm，X / Y 位移 ${meter.dx} / ${meter.dy}。${meter.sway?'有折返或较大偏移，建议重测。':''}</p>`:''}
    <p>仅统计该接收器的相对位移。结果取决于移动距离、停顿与 Windows 事件调度。测量前请关闭联动。</p>
   </div>`
 }
 async function measure(){
   BX.check(!deskToken&&isLive(),'先读取 2.4G 鼠标并关闭联动')
   measuring=true;let token
   try{
    const atStart=await dev.setting('dpi')
    meter=null
    say('请把鼠标放在直尺起点，2 秒后开始。')
    await BX.delay(2000)
    BX.check(isLive()&&!lostDuring,'设备已断开')
    token=(await desktopCall({op:'meter',lease:dev.io.lease})).token
    say('开始移动，5 秒内沿直线移完 '+centimeters+' cm。')
    await BX.delay(5000)
    const m=await desktopCall({op:'result',token})
    token=null
    const len=Math.hypot(m.dx,m.dy)
    BX.check(m.samples>10&&len>50,'样本不足，请重测')
    const end=await dev.setting('dpi')
    BX.check(BX.same(atStart,end)&&BX.same(end,base?.live),'实际 DPI 已变化，请重新读取再测量。')
    meter={...m,nominal:end[0]===end[1]?end[0]:null,cm:centimeters,dpi:Math.round(len*2.54/centimeters),sway:m.travel>len*1.16}
    say('测量结束 · 约 '+meter.dpi+' DPI')
   }finally{
    if(token)await desktopCall({op:'stop',token}).catch(()=>{})
    measuring=false
   }
 }

 function profiles(){
   const items=take('plans'),hist=history()
   return `<div class="bx-block">
     <h3>${icon('layers')}本地方案</h3>
     <div class="bx-line"><input maxlength="24" id="bx-name" value="${esc(name)}" placeholder="方案名称" aria-label="方案名称"><button data-bx="save">另存</button></div>
     <div class="bx-hot">${batch('preset',{'通用':'通用','低灵敏':'低灵敏','手册五档':'手册五档','支持页五档':'支持页五档'})}</div>
     <p>预设只替换 DPI 档位。载入方案后可逐项核对。</p>
     ${offline?'<button class="bx-draft" data-bx="offline">仅载入连接前改过的项目</button>':''}
     ${items.map((it,i)=>`<div class="bx-item"><span>${esc(it.name)}<small>${esc(stamp(it.at))}</small></span><button data-bx="load" data-v="${i}">载入</button><button data-bx="diffPlan" data-v="${i}">对比</button></div>
      <div class="bx-hot bx-tools">${Object.entries({rename:'改名',copyPlan:'复制',updatePlan:'更新',saveAsJson:'导出',removePlan:'删除'}).map(([op,txt])=>`<button data-bx="${op}" data-v="${i}">${txt}</button>`).join('')}</div>`).join('')}
     <div class="bx-hot"><button data-bx="export">导出 JSON</button><button data-bx="import">导入方案</button><input hidden id="bx-file" type="file" accept=".json,application/json"></div>
   </div>
   <div class="bx-block">
     <h3>${icon('reset')}写前备份</h3>
     ${hist.length?hist.map((it,i)=>`<div class="bx-item"><span>${esc(stamp(it.at))}<small>${it.device?'设备 '+esc(String(it.device).slice(-5)):'设备标识未知'}</small></span>
        <button data-bx="restore" data-v="${i}">载入原值</button><button data-bx="compare" data-v="${i}"${yes(base)}>对比目标</button></div>`).join(''):'<p>在此浏览器中保留最近 30 份写前备份。清除站点数据会移除记录。</p>'}
     <p>程序仅在此设备上保存可读取的设置。跨电脑使用请先导出。</p>
   </div>`
 }

 // Optional explicit on-device test, never automatic. Only the rear thumb button
 // changes. Recovery uses its original action, never a hard-coded factory default.
 function eligible(){
  return !deskToken && base?.bank===1 && base.device && base.battery>=5 && !delta() &&
   ['b1','b2','b3','b4','b5','b96'].every(k=>base.config[k]) &&
   !['k:0:104','m:1'].includes(base.config.b4)
 }
 function waitF13(){
  return new Promise(resolve=>{
   const finish=ok=>{
    clearTimeout(timer)
    window.removeEventListener('keydown',key,true)
    window.removeEventListener('blur',blur)
    document.removeEventListener('visibilitychange',blur)
    resolve(ok)
   }
   function key(e){
    if(!e.isTrusted||!['F13','Escape'].includes(e.key))return
    e.stopImmediatePropagation();e.preventDefault();finish(e.key==='F13')
   }
   const blur=()=>finish(false)
   const timer=setTimeout(blur,12000)
   window.addEventListener('keydown',key,true)
   window.addEventListener('blur',blur,{once:true})
   document.addEventListener('visibilitychange',blur,{once:true})
   if(document.hidden||!document.hasFocus())blur()
  })
 }
 async function sideTest(){
  if(!eligible()||busy||review)return
  const original=base
  if(!confirm('将先备份已读设置，再把后侧键临时改为 F13。请在提示后按一下后侧键。收到 F13、按 Esc、切出窗口或 12 秒到期后自动尝试还原。若意外断线，请重连并从「方案」载入写前备份。确定开始？'))return
  const prevent=e=>{e.preventDefault();e.returnValue=true}
  window.addEventListener('beforeunload',prevent)
  busy=true;lostDuring=false
  let began=false,result=false
  const parts=[$('.top'),$('.model'),$('.switcher'),$('.lab-side .tabs'),$('.lab-side .more')]
  const disabled=parts.map(el=>el.inert)
  parts.forEach(el=>el.inert=true)
  try{
    say('正在检查原配置并备份…')
    const changed=await dev.apply(original,{...original.config,b4:'k:0:104'},(s,t)=>!lostDuring&&backup(s,t))
    began=true
    try{
     say('请在 12 秒内按后侧键，按 Esc 提前还原。')
     result=await waitF13()
    }finally{
     say('正在还原后侧键…')
     BX.check(!lostDuring&&await dev.identity()===original.device,'连接已变化')
     const k=await dev.setting('b4')
     BX.check(k===changed.config.b4||k===original.config.b4,'侧键已被其他程序更改')
     if(k!==original.config.b4)await dev.set('b4',original.config.b4)
     const after=await dev.read()
     BX.check(after.device===original.device&&BX.same(after.config,original.config),'原值校验失败')
     base=after;cfg=clone(after.config);readAt=Date.now()
    }
    say((result?'本页收到 F13。':'未检测到 F13。')+'原设置已恢复并读回。',!result)
   }catch(err){
    await drop()
    say(err.message+(began?'。未确认恢复，请重连并核对写前备份。':''),true)
   }finally{
    window.removeEventListener('beforeunload',prevent)
    parts.forEach((el,i)=>el.inert=disabled[i])
    busy=false;paint()
   }
 }


 function tests(){
   return `<div class="bx-block">
     <h3>${icon('mouse')}按键与移动测试</h3>
     <p>点击下方区域，再试按或连续移动鼠标。仅显示本页收到的输入。</p>
     <div id="bx-pad" tabindex="0" role="group" aria-label="按键与移动测试区"><strong id="bx-event">在这里试按</strong><span id="bx-speed">移动采样　— Hz</span></div>
     <button class="bx-draft" data-bx="sideTest" ${yes(eligible())}>后侧键自检 · F13</button>
     <p>${eligible()?'临时改为 F13，按下后自动尝试还原。':'自检需读取完整六键、设备标识和足够的电量。先撤销草稿，并确保后侧键未用作左键或 F13。'}</p>
     <p>浏览器可能合并事件。采样受系统、浏览器和移动速度影响，不能代表 USB 总线实测值。</p>
   </div>
   ${toolsPanel()}${surfacePanel()}
   <div class="bx-block"><h3>连接与验证</h3>
     <div class="bx-line"><span>配置通道</span><b>${placement.live?'Windows HID':'WebHID'}</b></div>
     <div class="bx-line"><span>接收器</span><b>${base?'1532:0083':'未读取'}</b></div>
     <div class="bx-line"><span>固件版本</span><b>${base?.firmware||'—'}</b></div>
     <div class="bx-line"><span>板载键位</span><b>${base?.bank?'第 1 槽 · '+layerCount(base.config,'b')+' + '+layerCount(base.config,'h')+' 项':'未确认'}</b></div>
     <div class="bx-line"><span>读取时 X / Y</span><b>${base?.live?.join(' / ')||'—'}</b></div>
     <p>蓝牙可用于日常操作。修改设置需切到 2.4G。验证断电保留时，关闭鼠标再打开，重新读取后到「方案」对比目标，并实际试按。</p>
     <button class="bx-draft" data-bx="diagnostic" ${yes(diagnostic)}>导出上次读取诊断</button>
     <p>仅含型号、通道、固件、读取状态和支持项，不含序列号、按键内容或原始回包。</p>
     <p>基于 Secretarybird、Razer Onboard 的开源协议实现。固件 1.02 已实测标准层后侧键写入与还原读回，断电保留需另验。</p>
   </div>`
 }
 function confirmPanel(){
  const changed=diff()
  return `<div class="bx-block">
    <h3>核对写入 · ${changed.length} 项</h3>
    <p>初代巴蛇 X · 2.4 GHz ${changed.some(k=>/^[bh][0-9]+$/.test(k))?'· 板载槽 1':''}</p>
    ${changed.map(k=>`<div class="bx-diff"><b>${BX.labels[k]}</b><span>${esc(value(k,base.config[k]))}</span><strong>→ ${esc(value(k,cfg[k]))}</strong></div>`).join('')}
    ${changed.some(k=>/^h[0-9]+$/.test(k))&&!BX.hasShift(cfg)?'<p>未分配 HyperShift 键，当前无法用鼠标调用第二层。</p>':''}
    <p>将先备份再逐项写入并读回。断线可能留下部分修改。请保持鼠标唤醒，完成前勿关闭页面。</p>
    ${!base.device?'<p>无法取得设备标识，备份需自行核对归属。</p>':''}
   </div>`
 }
 function driver(){
   return `${header()}<div class="bx-scroll" tabindex="-1"></div><div class="bx-footer"></div>`
 }
 function paintFooter(){
   const el=$('#exhibit[data-device=basilisk-x] #lab-driver .bx-footer')
   if(!el)return
   $('.lab-sim').textContent=busy?'处理中':base?(delta()?'待写入':'读取完成'):'本地草稿'
   el.innerHTML=review&&!busy?'<div class="bx-controls"><button data-bx="cancel">返回修改</button><button class="bx-apply" data-bx="commit">确认写入鼠标</button></div>':footer()
   const host=$('#lab-driver')
   for(const sel of ['.bx-hw','.bx-sections','.bx-scroll'])host.querySelector(sel).inert=busy
   host.querySelector('.bx-read').disabled=busy||review
   host.querySelector('.bx-sections').inert=busy||review
 }
 function paint(reset=false){
   const el=$('#exhibit[data-device=basilisk-x] #lab-driver')
   if(!el)return
   const pos=reset?0:el.querySelector('.bx-scroll')?.scrollTop||0
   const activeCapture=recording
   el.innerHTML=driver()
   recording=activeCapture
   const body=el.querySelector('.bx-scroll')
   body.innerHTML=review?confirmPanel():[performancePanel,keysPanel,profiles,tests,desktopPanel][section]()
   body.scrollTop=pos
   if(!review&&section===0)syncDpi()
   if(!review&&section===3)installPad()
   if(record)el.querySelector('[data-bx=record]')?.focus({preventScroll:true})
   if(recording)el.querySelector('[data-bx=recordMacro]')?.focus({preventScroll:true})
   lineStatus()
   paintFooter()
 }
 function say(s,warn=false){notice=s;alert=warn;paintFooter()}
 const clamp=v=>Math.min(16000,Math.max(100,Math.round(+v/50)*50))
 function syncDpi(){
   if(!$('#drv-value'))return
   const v=row(),n=v[axis==='y'?1:0]
   $('#drv-value').value=$('#drv-range').value=n
   $('#drv-range').style.setProperty('--fill',(n-100)/159+'%')
   $('[data-bx=adjust][data-v="-50"]').disabled=n===100
   $('[data-bx=adjust][data-v="50"]').disabled=n===16000
   const btn=$('[data-bx=stage][aria-pressed=true]')
   if(btn)btn.innerHTML=v[0]===v[1]?v[0]:v[0]+'<small>'+v[1]+'</small>'
   for(const b of all('[data-bx=axis]'))if(b.dataset.v!=='xy'&&axis!=='xy')b.textContent=b.dataset.v.toUpperCase()+' '+v[b.dataset.v==='x'?0:1]
 }
 function setDpi(val){
   if(val!==''&&Number.isFinite(+val)){
    const v=row()
    if(axis!=='y')v[0]=clamp(val)
    if(axis!=='x')v[1]=clamp(val)
   }
   syncDpi();say('')
 }
 function selectAxis(){axis=row()?.[0]===row()?.[1]?'xy':'x'}
 function load(o){
   const parsed=BX.normalize(o)
   const keys=Object.keys(parsed).filter(k=>Object.hasOwn(cfg,k))
   BX.check(keys.length,'该方案没有本机可用的配置')
   for(const k of keys)cfg[k]=parsed[k]
   selectAxis()
   say('已载入 '+keys.length+' 项，未写入鼠标。'+(keys.length<Object.keys(parsed).length?'已跳过不支持的项目。':''))
 }
 const mapping={Enter:40,Escape:41,Backspace:42,Tab:43,Space:44,Minus:45,Equal:46,BracketLeft:47,BracketRight:48,Backslash:49,Semicolon:51,Quote:52,Backquote:53,Comma:54,Period:55,Slash:56,CapsLock:57,PrintScreen:70,ScrollLock:71,Pause:72,Insert:73,Home:74,PageUp:75,Delete:76,End:77,PageDown:78,ArrowRight:79,ArrowLeft:80,ArrowDown:81,ArrowUp:82,NumLock:83,NumpadDivide:84,NumpadMultiply:85,NumpadSubtract:86,NumpadAdd:87,NumpadEnter:88,NumpadDecimal:99}
 for(const [n,t] of Object.entries(BX.usage)){
   if(/^[A-Z]$/.test(t))mapping['Key'+t]=+n
   if(/^[0-9]$/.test(t))mapping['Digit'+t]=+n
   if(/^F[0-9]+$/.test(t))mapping[t]=+n
   if(/^Num [0-9]$/.test(t))mapping['Numpad'+t.slice(-1)]=+n
 }
 const modifierOnly=e=>{
   const i=BX.modifiers.indexOf(e.code)
   return i<0?null:'k:0:'+(224+i)
 }
 const chord=e=>mapping[e.code]?`k:${+e.ctrlKey+2*e.shiftKey+4*e.altKey+8*e.metaKey}:${mapping[e.code]}`:null
 function installPad(){
   const pad=$('#bx-pad'),label=$('#bx-event'),hz=$('#bx-speed')
   const show=text=>label.textContent=text
   let times=[]
   pad.addEventListener('onpointerrawupdate' in window?'pointerrawupdate':'pointermove',e=>{
     if(e.pointerType!=='mouse')return
     const evts=e.getCoalescedEvents?.()
     for(const p of evts?.length?evts:[e])times.push(p.timeStamp)
     const end=times.at(-1)
     while(times.length>1&&times[0]<end-500)times.shift()
     const span=end-times[0]
     if(span>150)hz.textContent='移动采样　'+Math.round((times.length-1)*1000/span)+' Hz'
   })
   pad.onpointerleave=()=>{times=[]}
   pad.onmousedown=e=>{e.preventDefault();pad.focus();show(['左键','中键','右键','后退','前进'][e.button]||'按键 '+e.button)}
   pad.oncontextmenu=pad.onmouseup=pad.onauxclick=e=>e.preventDefault()
   pad.onwheel=e=>{e.preventDefault();show(e.deltaY<0?'向上滚动':'向下滚动')}
   pad.onkeydown=e=>{
     if(e.key==='Tab'||e.key==='Escape')return
     e.preventDefault();e.stopPropagation()
     const action=chord(e)||modifierOnly(e)
     show(action?BX.caption(action):e.key)
   }
 }

 let systemLines=[],btBattery=null,lostDuring=false
 function lineStatus(){
   if(!$('#exhibit[data-device=basilisk-x] #drv-transport'))return
   const area=$('#lab-driver')
   if(!area)return
   const via=placement.snapshot().find(r=>r.id==='basilisk-x')?.transport||[]
   const bt=systemLines.includes('bluetooth'),radio=systemLines.includes('radio')
   const label=area.querySelector('.bx-hw strong')
   const read=area.querySelector('#drv-transport')
   const bluetooth=bt||(!base&&via.includes('bluetooth'))
   const power=area.querySelector('.bx-power')
   if(bt){
     power.innerHTML=svg('battery')+(btBattery==null?'—':btBattery+'%')
     power.title='蓝牙 · Windows 缓存电量，未提供时留空'
   }else{
     power.innerHTML=svg('battery')+(base?.battery==null?'—':base.battery+'%')
     power.title='2.4G · 上次读取电量'
   }
   if(bluetooth){
     label.innerHTML=`${svg('signal')} ${bt?'蓝牙已连接':placement.live?'蓝牙绑定':'蓝牙演示'}${radio?' · 接收器在位':''}`
     read.textContent='蓝牙仅编辑，写入请切至 2.4G'
   }else if(base){
     label.innerHTML=`${svg('signal')} 2.4G · 已读`
     read.textContent='上次读取 '+new Date(readAt).toLocaleTimeString('zh-CN',{hour12:false})
   }else{
     label.innerHTML=`${svg('signal')} ${radio?'2.4G · 接收器在位':'2.4 GHz 接收器'}`
     read.textContent=radio?'请唤醒鼠标后读取':'蓝牙仅编辑 · 写入需 2.4G'
   }
   const pct=bt?btBattery:base?.battery
   const threshold=Math.round((base?.config?.low??12)*100/255)
   power.classList.toggle('bx-low-power',pct!=null&&pct<=threshold)
   if(pct!=null&&pct<=threshold)power.title+=' · 低电量，请准备更换电池'
   const button=area.querySelector('.bx-read')
   button.textContent=bt?'检查 2.4G':base?'重新读取':'读取鼠标'
 }
 function transport(){
   if(typeof placement!=='undefined')lineStatus()
 }
 async function drop(){
   if(deskToken)await stopDesk().catch(()=>{})
   meter=null
   const previous=dev
   session++;dev=null;base=null;review=false
   if(previous)await previous.io.close().catch(()=>{})
 }
 function disconnect(msg){
   if(deskToken)stopDesk().catch(()=>{})
   if(busy){lostDuring=true;return}
   drop();say(msg,true);paint()
 }
 window.addEventListener('nova-basilisk-lines',e=>{
   const old=systemLines
   systemLines=e.detail.lines
   btBattery=Number.isInteger(e.detail.level)&&e.detail.level>=0&&e.detail.level<=100?e.detail.level:null
   if(dev&&(systemLines.includes('bluetooth')||(old.includes('radio')&&!systemLines.includes('radio')))){
    disconnect('连接方式已变化，已锁定写入。请切到 2.4G 后重读。')
   }else lineStatus()
 })
 async function read(){
   if(systemLines.includes('bluetooth')){
     disconnect('Windows 显示初代巴蛇 X 正在使用蓝牙。请切至 2.4G，等蓝牙断开后再读。')
     return
   }
   const copyDraft=delta()>0
   if(copyDraft)offline=clone(Object.fromEntries(diff().filter(k=>k in cfg).map(k=>[k,cfg[k]])))
   busy=true;lostDuring=false;say('正在读取 2.4G 鼠标…')
   diagnostic={model:'1532:0083',transport:placement.live?'Windows USB HID':'WebHID',at:new Date().toISOString(),commands:[]}
   try{
    if(dev)await drop()
    const id=++session
    const io=await bxLink.open(placement.live,()=>{if(id===session)disconnect('接收器已断开，请重读。')})
    dev=new BX.Device(io)
    const r=await dev.probe()
    BX.check(!lostDuring&&!systemLines.includes('bluetooth'),'连接已变化，请重新读取')
    diagnostic.commands=clone(dev.trace)
    diagnostic.firmware=r.firmware;diagnostic.fields=Object.keys(r.config);diagnostic.slot=r.bank
    base=r;cfg=clone(base.config);readAt=Date.now();selectAxis()
    say((r.bank?'已读取板载槽 1':'仅性能可用，板载键位未确认')+(copyDraft?'。草稿在「方案」中。':''))
   }catch(e){
    if(dev)diagnostic.commands=clone(dev.trace)
    diagnostic.error=e.message
    await drop();say(e.message,true)
   }
   finally{busy=false;paint(true)}
 }
 async function commit(){
   if(!review||!dev||!base||busy)return
   const target=clone(cfg),saved=base
   busy=true;lostDuring=false;review=false;say('正在复核、备份和写入，请勿断开…')
   const warn=e=>{e.preventDefault();e.returnValue=true}
   window.addEventListener('beforeunload',warn)
   try{
    BX.check(!systemLines.includes('bluetooth'),'当前为蓝牙连接，请切换到 2.4G')
    const after=await dev.apply(saved,target,(s,t)=>!lostDuring&&backup(s,t))
    BX.check(!lostDuring,'连接变化，请核对写前备份并重新读取')
    base=after;cfg=clone(after.config);readAt=Date.now()
    say('写入后读回一致。请试按，并在断电重连后复核。')
   }catch(e){
    await drop()
    say(e.message,true)
   }finally{
    window.removeEventListener('beforeunload',warn)
    busy=false;paint(true)
   }
 }
 function savePlan(){
   BX.check(!Object.keys(cfg).some(k=>k.startsWith('b'))||BX.mainClick(cfg),'请保留一个左键单击')
   const plans=take('plans')
   const title=name.trim()||'方案 '+stamp(Date.now())
   const item=snapshot(title,cfg)
   BX.check(keep('plans',[item,...plans]),'本地保存失败，请改用导出 JSON')
   name='';say('已保存「'+title+'」，可在方案中载入。')
 }
 function download(item=snapshot(name.trim()||'巴蛇 X 方案',cfg),kind=''){
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify(item,null,2)],{type:'application/json'}))
   a.download='NOVA-Basilisk-X-'+kind+Date.now()+'.json'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
 }
 async function handleClick(e){
   const b=e.target.closest('button[data-bx]')
   if(!b||b.disabled||busy||!e.isTrusted)return
   const {bx:cmd,v}=b.dataset
   const t=cfg.table
   if(cmd!=='recordMacro')recording=false
   const prior=record
   record=false
   if(review&&cmd!=='cancel'&&cmd!=='commit')return
   notice='';alert=false
   try{
    if(deskToken&&['review','sideTest','commit'].includes(cmd))throw Error('请先到「联动」关闭本次联动')
    if(cmd.startsWith('dx')||cmd.startsWith('step')||['recordMacro','toDesk','mouseProps','meter'].includes(cmd)){
     const lock=['dxArm','dxChoose','dxStop','meter'].includes(cmd)
     if(lock){busy=true;lostDuring=false;say(cmd==='dxChoose'?'请在窗口中选择应用…':'正在核对…')}
     try{await runDesk(cmd,v)}
     finally{
      if(lock){busy=false;if(lostDuring){await drop();say('连接已变化，请重新读取。',true)}}
     }
    }else switch(cmd){
     case 'rename':case 'copyPlan':case 'updatePlan':case 'removePlan':case 'diffPlan':case 'saveAsJson':editPlan(cmd,+v);break
     case 'singleDpi':cfg.table={active:1,rows:[[...row()]]};break
     case 'testArea':section=3;break
     case 'syncClutch':cfg[selected]='c:'+cfg[selected].split(':')[1];break
     case 'wheelShift':{
      BX.check(cfg.h9&&cfg.h10&&BX.valid(selected,'shift'),'需要标准层按键及可用的第二层滚轮')
      cfg[selected]='shift';cfg.h9='d:1';cfg.h10='d:2'
      say('已加入草稿。按住此键滚动可逐档调整 DPI。');break
     }
     case 'layer':selected=cfg[v+selected.slice(1)]?v+selected.slice(1):v+layerKeys(v)[0];break
     case 'sideTest':return await sideTest()
     case 'read':return await read()
     case 'review':review=true;break
     case 'cancel':review=false;break
     case 'commit':return await commit()
     case 'section':section=+v;break
     case 'adjust':setDpi(+$('#drv-value').value + +v);return
     case 'axis':axis=v;if(v==='xy')row()[1]=row()[0];break
     case 'rate':cfg.hz=+v;break
     case 'stage':t.active=+v;selectAxis();break
     case 'more':t.rows.push([...row()]);t.active=t.rows.length;break
     case 'fewer':t.rows.splice(t.active-1,1);t.active=Math.min(t.rows.length,t.active);selectAxis();break
     case 'pick':selected=v;break
     case 'assign':cfg[selected]=v;break
     case 'record':record=!prior;break
     case 'modifier':{const p=cfg[selected].split(':');p[p.length-2]=p.at(-2)^+v;cfg[selected]=p.join(':');break}
     case 'factory':cfg[selected]=BX.defaults[selected];break
     case 'discard':cfg=clone(base?.config||empty());selectAxis();break
     case 'save':savePlan();break
     case 'diagnostic':if(diagnostic)download(diagnostic,'probe-');return
     case 'export':download();return
     case 'import':$('#bx-file').click();return
     case 'preset':{
       BX.check(t,'未读到档位表，不能载入此预设')
       const rows=presets[v].map(n=>[n,n]);cfg.table={active:v.endsWith('五档')?2:3,rows};section=0;selectAxis()
       say('已载入 DPI 预设，未写入鼠标。');break
     }
     case 'offline':load(offline);break
     case 'load':load(take('plans')[+v].config);break
     case 'restore':load(history()[+v].config);break
     case 'compare':{
       const item=history()[+v],target=BX.normalize(item.target)
       const changed=BX.changes(base.config,target)
       say(changed.length?'与上次读取不同：'+changed.map(k=>BX.labels[k]).join('、'):'目标与上次读取一致。断电复核前请先重读。',!!changed.length);break
     }
    }
   }catch(err){say(err.message,true)}
   paint(['section','preset','review','cancel','toDesk','dxSave','testArea','dxSuggest'].includes(cmd))
   if(cmd==='dxEdit'||cmd==='dxNew'||cmd==='toDesk')$('.bx-map.bx-desk')?.scrollIntoView({block:'start'})
   if(cmd==='meter')$('[data-bx=dxNote]')?.scrollIntoView({block:'nearest'})
   if(cmd==='testArea')$('#dx-cm')?.scrollIntoView({block:'nearest'})
 }
 async function change(e){
  const el=e.target,v=el.value
  if(busy||review)return
  try{
   if(el.id.startsWith('dx-'))return deskInput(el)
   switch(el.id){
    case 'drv-value':setDpi(v);return
    case 'bx-idle':cfg.idle=+v;break
    case 'bx-low':cfg.low=+v;break
    case 'bx-action':cfg[selected]=v==='key'?'k:0:4':v==='clutch'?'c:400':v;break
    case 'bx-clutch':case 'bx-clutch-y':cfg[selected]=token(clamp($('#bx-clutch').value),clamp($('#bx-clutch-y').value));break
    case 'bx-shortcut':if(v)cfg[selected]=v;break
    case 'bx-turbo':cfg[selected]=(+v?'t:'+v+':':'')+cfg[selected].replace(/^t:[0-9]+:/,'');break
    case 'bx-key':cfg[selected]=cfg[selected].split(':').slice(0,-1).join(':')+':'+v;break
    case 'bx-file':{
     const f=el.files[0]
     if(!f)return
     BX.check(f.size<=32768,'方案文件过大')
     const obj=JSON.parse(await f.text())
     if(!el.isConnected||busy||review)return
     BX.check(obj?.model==='1532:0083'&&obj.version===1,'请选择初代巴蛇 X 的 NOVA 方案')
     load(obj.config);paint();return
    }
    default:return
   }
   record=false;say('');paint()
  }catch(err){say(err instanceof SyntaxError?'JSON 格式有误':err.message,true)}
 }
 function connect(p){
   if(p.id!=='basilisk-x')return
   const area=$('#lab-driver')
   if(document.activeElement?.closest('.top .brand,.top #front')){const h=$('.labTitle h1');h.tabIndex=-1;h.focus({preventScroll:true})}
   record=false;review=false;recording=false
   area.addEventListener('click',handleClick)
   area.addEventListener('change',change)
   area.addEventListener('input',e=>{
     if(['dx-app','dx-text'].includes(e.target.id))deskInput(e.target)
     if(e.target.id==='drv-range')setDpi(e.target.value)
     if(e.target.id==='bx-name')name=e.target.value
   })
   let pendingModifier=null
   area.addEventListener('focusout',e=>{
     pendingModifier=null
     if(e.target.dataset.bx==='recordMacro'&&recording&&e.target.isConnected&&e.target.getAttribute('aria-pressed')==='true'){
       recording=false;e.target.textContent='录入键盘序列';e.target.setAttribute('aria-pressed','false')
     }
   })
   area.addEventListener('keyup',e=>{
     if(!busy&&record&&e.target.dataset.bx==='record'&&pendingModifier===e.code&&modifierOnly(e)){
       e.preventDefault();e.stopPropagation()
       cfg[selected]=modifierOnly(e);pendingModifier=null
       record=false;say('');paint()
     }
   })
   area.addEventListener('keydown',e=>{
     if(busy)return
     if(captureMacro(e))return
     if(e.target.id.startsWith('dx-')){
       e.stopPropagation()
       if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();e.target.blur()}
       return
     }
     if(record&&e.target.dataset.bx==='record'){
       e.stopPropagation();e.preventDefault()
       if(e.repeat)return
       if(modifierOnly(e)){
         const count=[e.altKey,e.shiftKey,e.ctrlKey,e.metaKey].filter(Boolean).length
         pendingModifier=count===1?e.code:null
         return
       }
       pendingModifier=null
       const token=chord(e)
       if(!token&&!['Escape','Tab'].includes(e.key))return
       if(token&&e.key!=='Escape')cfg[selected]=token
       record=false;say('');paint();return
     }
     if(e.key==='Escape'&&review){e.preventDefault();e.stopPropagation();review=false;paint(true);return}
     if(e.target.id==='drv-value'){
      if(e.key==='Enter'){e.preventDefault();e.target.blur()}
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();syncDpi();e.target.blur()}
     }
     if(e.target.id==='bx-name'&&e.key==='Enter'){try{savePlan();paint()}catch(err){say(err.message,true)}}
   })
   paint(true)
 }


 function reveal(solo){
   const tree=$('.lab-tree'),pane=$('.partsTab')
   tree.open=true
   switchTab(0)
   const el=all('[data-do=part]')[solo],rect=el.getBoundingClientRect(),bounds=pane.getBoundingClientRect()
   if(rect.bottom>bounds.bottom-6)pane.scrollTop+=rect.bottom-bounds.bottom+8
   else if(rect.top<bounds.top+6)pane.scrollTop=Math.max(0,pane.scrollTop+rect.top-bounds.top-9)
 }
 return {panel,connect,reveal,transport,svg,get busy(){return busy}}
})()
