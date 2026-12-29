// Instance identity, transport, seat and camera are independent.
function createDeviceLinks(products){
  const live=location.hostname==='127.0.0.1'&&/^\/[a-f0-9]{32}\/$/.test(location.pathname)
  const key='nova.linked.v2.'+(live?'windows':'preview')
  const hidden=':ignore' // Outside the importable id namespace.
  const modes={bluetooth:'蓝牙',radio:'2.4G',usb:'USB 有线',hid:'HID',system:'系统接口'}
  const aliases={'2.4g':'radio','2.4ghz':'radio',bt:'bluetooth','蓝牙':'bluetooth'}
  const transport=v=>Object.hasOwn(modes,v)?v:aliases[String(v).toLowerCase()]||String(v).toLowerCase()
  let saved={}
  try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const list=products.map(p=>({
    id:p.id,p,name:p.name,known:true,modes:p.transports||['bluetooth','radio','usb','hid']
  }))
  const byId=new Map(list.map(s=>[s.id,s]))
  let order=0,changed=()=>{},present=[],bindings=new Map(),service='waiting',seen=false
  let loaded=false,begin,extrasReady=false,storageWarning=false
  const peripherals=['usb','monitor','audio','camera','controller']
  const extra=d=>peripherals.includes(d.type)
  const accessory=s=>!!s.p.pack&&!['mouse','keyboard'].includes(s.p.template)
  const wantsExtras=()=>list.some(accessory)
  function accepts(s,d){
    if(extra(d))return accessory(s)
    if(d.type==='combo')return !!s.p.pack||['keyboard','mouse'].includes(s.p.template)
    // Many drawing tablets and USB receivers also expose keyboard/mouse HID.
    return s.p.template===d.type||accessory(s)
  }
  function restoreSlot(s,restore=true){
    const a=restore?saved.devices?.[s.id]:null
    // A hold affects the scene only. Preserve physical transports and user bindings.
    s.paused=live&&a?.paused===true
    s.lost=false
    s.links=new Map()
    if(!live&&Array.isArray(a?.links))for(const entry of a.links){
      if(Array.isArray(entry)&&typeof entry[0]==='string'&&s.modes.includes(entry[1]))s.links.set(...entry.slice(0,2))
    }
    s.mode=s.modes.includes(a?.mode)?a.mode:s.p.defaultMode||(s.p.pack||s.p.template==='keyboard'?'usb':'radio')
    s.order=Number.isSafeInteger(a?.order)?a.order:0;order=Math.max(order,s.order)
    s.connected=s.links.size>0;s.known||=s.connected
    s.rememberOrder=live&&a?.active===true&&s.order>0
    s.seat=null
  }
  list.forEach(s=>restoreSlot(s))
  function restoreBindings(){
    for(const [k,b] of Object.entries(saved.bindings||{})){
      if(!/^[a-f0-9]{24}$/.test(k)||!b||!Object.hasOwn(modes,b.transport))continue
      const id=b.id==='ignore'&&!b.local?hidden:b.id
      const s=byId.get(id)
      if(id===hidden||s?.modes.includes(b.transport)&&(!s.p.pack||s.p.template===b.local))
        bindings.set(k,{...b,id})
    }
  }
  // Hydrate once after IndexedDB is ready. Imported data cannot claim any
  // physical key. Matching lives in this browser profile, never in a pack.
  function sync(catalog,replace=[]){
    const local=new Map(catalog.filter(p=>p.pack).map(p=>[p.id,p]))
    const retired=list.filter(s=>s.p.pack&&(local.get(s.id)?.template!==s.p.template||replace.includes(s.id)))
    if(retired.length){
      undo=[]
      for(const s of retired){
        for(const [k,b] of bindings)if(b.id===s.id)bindings.delete(k)
        byId.delete(s.id)
      }
      apply(()=>{for(const s of retired){s.links.clear();s.paused=false}},'catalog')
      for(const s of retired)list.splice(list.indexOf(s),1)
    }
    let stale=false
    for(const p of local.values()){
      const old=byId.get(p.id)
      if(old){
        if(old.p.pack){old.p=p;old.name=p.name}
        continue
      }
      const s={id:p.id,name:p.name,p,known:true,modes:['usb','bluetooth','radio','hid','system']}
      if(loaded&&saved.devices?.[p.id]?.local)stale=true
      restoreSlot(s,!loaded&&saved.devices?.[p.id]?.local===p.template)
      list.push(s);byId.set(p.id,s)
    }
    if(!loaded)restoreBindings()
    loaded=true
    if(!wantsExtras()){
      present=present.filter(d=>!extra(d));extrasReady=false
    }
    assign()
    // A profile may have lost its catalog but kept a stale local link.
    // Never restore that link if an unrelated card later reuses the same ID.
    if(retired.length||stale)storeState()
    if(begin){begin();begin=null}
  }
  function assign(){
    for(const kind of ['keyboard','mouse']){
      const group=list.filter(s=>!s.p.pack&&s.p.template===kind&&s.connected).sort((a,b)=>a.order-b.order)
      if(group[0])group[0].seat=kind
      if(group[1])group[1].seat=kind==='keyboard'?'left':'right'
      // The AJ159 and its dock must travel together on a pad.
      if(kind==='mouse'&&group.length===3){
        const side=group.slice(1),right=side.find(s=>s.id==='aj159-apex')||side.find(s=>s.id==='basilisk-x')
        for(const s of side)s.seat=s===right?'right':'middle'
      }
    }
    // The five built-in atlases have fixed poses (including a charging dock).
    // Fill each remaining pose once, then use the accessory rail.
    const free={keyboard:['keyboard','left'],mouse:['mouse','right','middle']}
    const used=new Set(list.filter(s=>!s.p.pack&&s.connected).map(s=>s.seat))
    for(const s of list.filter(s=>s.p.pack&&s.connected).sort((a,b)=>a.order-b.order)){
      s.seat=free[s.p.template]?.find(k=>!used.has(k))||'rail'
      used.add(s.seat)
    }
    const stands=['left','right'].filter(id=>!used.has(id))
    for(const s of list.filter(s=>s.p.pack&&s.connected&&s.seat==='rail').sort((a,b)=>a.order-b.order)){
      if(stands.length)s.seat='stand-'+stands.shift()
    }
    for(const s of list)if(!s.connected)s.seat=null
  }
  assign()
  function storeState(){
    const devices=Object.fromEntries(list.map(s=>[s.id,{local:s.p.pack?s.p.template:undefined,known:s.known,mode:s.mode,active:s.connected,paused:s.paused,links:live?[]:[...s.links],order:s.order}]))
    try{
      localStorage.setItem(key,JSON.stringify({devices,bindings:Object.fromEntries(bindings)}))
      storageWarning=false
    }catch{storageWarning=true}
  }
  function snapshot(){
    return list.filter(s=>s.known).map(s=>({id:s.id,type:s.p.template,name:s.name,connected:s.connected,paused:s.paused,lost:s.lost,transport:[...new Set(s.links.values())],seat:s.seat,source:live?'windows':'simulation'}))
  }
  let undo=[]
  function apply(fn,reason='link',restore=false){
    const before=list.map(s=>({online:s.connected,paused:s.paused,known:s.known,seat:s.seat,links:JSON.stringify([...s.links])}))
    fn()
    for(const [i,s] of list.entries()){
      s.connected=s.links.size>0&&!s.paused
      if(s.links.size)s.lost=false
      else if((reason==='loss'||reason==='simulation')&&(before[i].online||before[i].paused&&!s.paused))s.lost=true
      if(s.connected&&!before[i].online){
        s.known=true
        if(!restore&&(seen||!s.rememberOrder))s.order=++order
      }
    }
    assign()
    const events=list.flatMap((s,i)=>{
      const a=before[i]
      if(a.paused===s.paused&&a.online===s.connected&&s.known===a.known&&s.seat===a.seat&&a.links===JSON.stringify([...s.links]))return []
      return [{slot:s,reason,from:a.seat,to:s.seat,enter:!a.online&&s.connected,leave:a.online&&!s.connected,added:!a.known&&s.known}]
    })
    if(events.length){
      if(reason!=='manual'&&events.some(e=>e.enter||e.leave||e.from!==e.to))undo=[]
      storeState();changed(events)
    }
  }
  function withdraw(id){
    const group=list.filter(s=>s.connected&&(id===undefined||id===s.id))
    if(!group.length)return false
    undo=group.map(s=>({s,order:s.order,lines:[...s.links]}))
    apply(()=>{
      for(const s of group){
        if(live)s.paused=true
        else s.links.clear()
      }
    },'manual')
    return true
  }
  const pending=k=>missing.has(k)||!extrasReady&&present.some(d=>d.key===k&&extra(d))
  const available=s=>live&&service==='active'&&s?.paused&&[...s.links.keys()].some(k=>!pending(k))
  function resume(id){
    const s=byId.get(id)
    if(!available(s))return false
    apply(()=>{s.paused=false},'resume')
    return true
  }
  function canUndo(){
    return undo.length>0&&undo.every(({s})=>!s.connected&&(!live||available(s)))
  }
  function undoReturn(){
    if(!canUndo())return false
    apply(()=>{
      for(const {s,order,lines} of undo){
        if(live)s.paused=false
        else s.links=new Map(lines)
        s.order=order
      }
    },'resume',true)
    return true
  }
  function setConnected(id,on,via){
    const s=byId.get(id)
    if(live||!s||typeof on!=='boolean')return false
    const transportName=via===undefined?s.mode:transport(via)
    if(!s.modes.includes(transportName))return false
    apply(()=>{
      if(via===undefined){
        if(!on)s.links.clear()
        else if(!s.connected)s.links.set(transportName,transportName)
      }else if(on)s.links.set(transportName,transportName)
      else s.links.delete(transportName)
    },'simulation')
    return true
  }
  function both(ids=['nautilus-980','aj159-apex']){
    if(live)return
    apply(()=>{for(const s of list)if(ids.includes(s.id)&&!s.connected)s.links.set(s.mode,s.mode)})
  }
  function primary(id){
    const s=byId.get(id)
    if(!s?.connected||s.p.pack)return false
    apply(()=>{for(const t of list)if(t!==s&&t.connected&&s.p.template===t.p.template)t.order=++order})
    return true
  }
  function current(d){
    const assignment=bindings.get(d.key)
    return assignment||{id:'',transport:d.transport}
  }
  function reconcile(reason,confirmEmpty=true){
    apply(()=>{
      for(const s of list)s.links.clear()
      for(const d of present){
        const map=current(d),s=byId.get(map.id)
        if(s?.modes.includes(map.transport)&&accepts(s,d))s.links.set(d.key,map.transport)
      }
      // A stored manual hold survives reload until absence is confirmed as well.
      if(confirmEmpty)for(const s of list)if(!s.links.size&&(!s.p.pack||!wantsExtras()||extrasReady))s.paused=false
    },reason)
  }
  let batteryLevel=-1
  function reportBasilisk(){
    // A manual binding may lock writes for a generic Bluetooth mouse, but
    // can never relabel an identified physical Bluetooth connection as USB.
    const lines=present.flatMap(r=>{
      if(r.model==='basilisk-x')return [r.transport]
      const user=bindings.get(r.key)
      return !r.model&&user?.id==='basilisk-x'&&r.transport==='bluetooth'?['bluetooth']:[]
    })
    window.dispatchEvent(new CustomEvent('nova-basilisk-lines',{detail:{lines,level:batteryLevel}}))
  }
  function bind(key,id,via){
    const d=present.find(d=>d.key===key),s=byId.get(id)
    if(!live||service!=='active'||pending(key)||!d||!Object.hasOwn(modes,via)||(!s&&id!==hidden))return false
    if(s&&(!s.modes.includes(via)||!accepts(s,d)))return false
    bindings.set(key,{id,transport:via,local:s?.p.pack?s.p.template:undefined})
    reportBasilisk();storeState();reconcile('mapping');return true
  }
  function updateWindows(rows,confirmEmpty){
    present=rows
    for(const d of rows){
      // M800PRO always requires an explicit manual assignment. A DELUX label is ambiguous.
      if(bindings.has(d.key)||extra(d)||d.model==='m800-pro'||!byId.has(d.model)||byId.get(d.model).p.pack)continue
      const known=byId.get(d.model)
      // One physical product can have a separate Windows container for each connection mode.
      const distinct=d.model==='basilisk-x'||d.model==='aj159-apex'||(d.model==='a3-rosy'&&/^(?:jamesdonkey )?a3r(?:-u)?$/i.test(d.name))||
        (d.model==='nautilus-980'&&d.keyboardMatch===true)
      if(distinct&&known.modes.includes(d.transport)&&!rows.some(other=>other.key!==d.key&&bindings.get(other.key)?.id===d.model&&bindings.get(other.key)?.transport===d.transport)){
        bindings.set(d.key,{id:known.id,transport:d.transport});continue
      }
      // Never auto-map a second identical unit onto the first physical device.
      if(!known.modes.includes(d.transport)||[...bindings.values()].some(b=>b.id===known.id))continue
      bindings.set(d.key,{id:known.id,transport:d.transport})
    }
    reconcile('loss',confirmEmpty)
  }
  // Each container gets its own grace sample. Neither battery changes nor new
  // arrivals elsewhere can restart another unit's countdown.
  let missing=new Set()
  function listen(onChange,onStatus){
    changed=onChange
    if(!live)return
    let lastSeq=0,lastFresh=0,consecutive=0,raw=''
    function suspend(next){
      consecutive=0;raw=''
      if(seen)window.dispatchEvent(new CustomEvent('nova-aj159-lines',{detail:null}))
      if(service!==next){service=next;onStatus()}
    }
    async function read(){
      try{
        const headers=wantsExtras()?{'X-Nova-Accessories':'display-v1'}:{}
        const r=await fetch('./devices',{headers,cache:'no-store',signal:AbortSignal.timeout(5000)})
        const data=await r.json(), rows=data.devices
        if(!r.ok||data.ok!==true||!Number.isSafeInteger(data.seq)||!Array.isArray(rows)||
          !rows.every(d=>d&&/^[a-f0-9]{24}$/.test(d.key)&&Object.hasOwn(modes,d.transport)&&
            (['keyboard','mouse','combo'].includes(d.type)||extra(d))&&typeof d.name==='string'))throw Error(data.waiting?'waiting':'read')
        if(data.seq>lastSeq){
          const want=wantsExtras(),ready=want&&data.accessories===true
          const observed=ready?rows:rows.filter(d=>!extra(d))
          const keys=new Set(observed.map(d=>d.key))
          if(keys.size!==observed.length)throw Error('duplicate')
          // A failed optional scan must not simulate a disconnection. Keep
          // the previous accessories until two successful absence samples.
          const absent=present.filter(d=>!keys.has(d.key))
          const frozen=absent.filter(d=>extra(d)&&want&&!ready)
          const held=absent.filter(d=>(!extra(d)||ready)&&(!consecutive||!missing.has(d.key)))
          const stable=observed.concat(held,frozen).sort((a,b)=>a.key.localeCompare(b.key))
          const missingNow=new Set(held.map(d=>d.key))
          const refresh=extrasReady!==ready||service!=='active'||JSON.stringify(stable)!==JSON.stringify(present)||
            missing.size!==missingNow.size||held.some(d=>!missing.has(d.key))
          extrasReady=ready;missing=missingNow;service='active';lastSeq=data.seq;lastFresh=Date.now();consecutive++
          if(refresh||consecutive===2&&list.some(s=>s.paused&&!s.links.size))updateWindows(stable,consecutive>1)
          // Device panels consume observed lines independently of seat visibility.
          const next=JSON.stringify([rows,data.basiliskLevel])
          // The second absent sample can be byte-identical to the first
          // even though a held receiver has just expired in the stable set.
          if(refresh||data.basiliskLevel!==batteryLevel){
            batteryLevel=data.basiliskLevel;reportBasilisk()
          }
          if(raw!==next){
            raw=next
            window.dispatchEvent(new CustomEvent('nova-aj159-lines',{detail:rows.filter(r=>r.model==='aj159-apex').map(r=>r.transport)}))
          }
          seen=true
          if(refresh)onStatus()
        }else if(seen&&Date.now()-lastFresh>7200&&service==='active')suspend('offline')
      }catch(e){suspend(e.message==='waiting'?'waiting':'offline')}
      setTimeout(read,950)
    }
    if(loaded)read()
    else begin=read
  }
  return {
    list,live,byId,modes,hidden,sync,accepts,extra,withdraw,resume,available,canUndo,undoReturn,isMissing:pending,listen,primary,both,setConnected,snapshot,
    get storageWarning(){return storageWarning},
    get accessoriesPending(){return live&&wantsExtras()&&!extrasReady},
    get service(){return service},get present(){return present},current,bind,
    changeMode(s,mode){if(!s.connected&&s.modes.includes(mode)){s.mode=mode;storeState()}},
    clear(){if(!live)apply(()=>list.forEach(s=>s.links.clear()))},
    get count(){return list.filter(s=>s.connected).length}
  }
}
