// Instance identity, transport, seat and camera are independent.
function createDeviceLinks(products){
  const live=location.hostname==='127.0.0.1'&&/^\/[a-f0-9]{32}\/$/.test(location.pathname)
  const key='nova.linked.v2.'+(live?'windows':'preview')
  const modes={bluetooth:'蓝牙',radio:'2.4G',usb:'USB 有线',hid:'HID'}
  const aliases={'2.4g':'radio','2.4ghz':'radio',bt:'bluetooth','蓝牙':'bluetooth'}
  const transport=v=>Object.hasOwn(modes,v)?v:aliases[String(v).toLowerCase()]||String(v).toLowerCase()
  let saved={}
  try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const list=products.map(p=>({
    id:p.id,p,name:p.name,known:true,modes:p.transports||['bluetooth','radio','usb','hid']
  }))
  const byId=new Map(list.map(s=>[s.id,s]))
  let order=0,changed=()=>{},present=[],bindings=new Map(),service='waiting',seen=false
  for(const s of list){
    const a=saved.devices?.[s.id]
    // A hold affects the scene only. Preserve physical transports and user bindings.
    s.paused=live&&a?.paused===true
    s.lost=false
    s.links=new Map()
    if(!live&&Array.isArray(a?.links))for(const [k,v] of a.links)if(s.modes.includes(v))s.links.set(k,v)
    s.mode=s.modes.includes(a?.mode)?a.mode:s.p.defaultMode||(s.p.template==='keyboard'?'usb':'radio')
    s.order=Number.isSafeInteger(a?.order)?a.order:0;order=Math.max(order,s.order)
    s.connected=s.links.size>0;s.known||=s.connected
    s.rememberOrder=live&&a?.active===true&&s.order>0
    s.seat=null
  }
  for(const [key,b] of Object.entries(saved.bindings||{})){
    if(/^[a-f0-9]{24}$/.test(key)&&(byId.get(b?.id)?.modes.includes(b.transport)||b?.id==='ignore'))bindings.set(key,b)
  }
  function assign(){
    for(const kind of ['keyboard','mouse']){
      const group=list.filter(s=>s.p.template===kind&&s.connected).sort((a,b)=>a.order-b.order)
      if(group[0])group[0].seat=kind
      if(group[1])group[1].seat=kind==='keyboard'?'left':'right'
      // The AJ159 and its dock must travel together on a pad.
      if(kind==='mouse'&&group.length===3){
        const side=group.slice(1),right=side.find(s=>s.id==='aj159-apex')||side.find(s=>s.id==='basilisk-x')
        for(const s of side)s.seat=s===right?'right':'middle'
      }
    }
    for(const s of list)if(!s.connected)s.seat=null
  }
  assign()
  function storeState(){
    const devices=Object.fromEntries(list.map(s=>[s.id,{known:s.known,mode:s.mode,active:s.connected,paused:s.paused,links:live?[]:[...s.links],order:s.order}]))
    try{localStorage.setItem(key,JSON.stringify({devices,bindings:Object.fromEntries(bindings)}))}catch{}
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
  const available=s=>live&&service==='active'&&s?.paused&&[...s.links.keys()].some(k=>!missing.has(k))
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
    if(!s?.connected)return false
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
        if(s?.modes.includes(map.transport))s.links.set(d.key,map.transport)
      }
      // A stored manual hold survives reload until absence is confirmed as well.
      if(confirmEmpty)for(const s of list)if(!s.links.size)s.paused=false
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
    if(!live||service!=='active'||missing.has(key)||!d||!Object.hasOwn(modes,via)||(!s&&id!=='ignore'))return false
    if(s&&(!s.modes.includes(via)||(d.type!=='combo'&&s.p.template!==d.type)))return false
    bindings.set(key,{id,transport:via})
    reportBasilisk();storeState();reconcile('mapping');return true
  }
  function updateWindows(rows,confirmEmpty){
    present=rows
    for(const d of rows){
      // M800PRO always requires an explicit manual assignment. A DELUX label is ambiguous.
      if(bindings.has(d.key)||d.model==='m800-pro'||!byId.has(d.model))continue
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
        const r=await fetch('./devices',{cache:'no-store',signal:AbortSignal.timeout(5000)})
        const data=await r.json(), rows=data.devices
        if(!r.ok||data.ok!==true||!Number.isSafeInteger(data.seq)||!Array.isArray(rows)||
          !rows.every(d=>d&&/^[a-f0-9]{24}$/.test(d.key)&&Object.hasOwn(modes,d.transport)&&
            ['keyboard','mouse','combo'].includes(d.type)&&typeof d.name==='string'))throw Error(data.waiting?'waiting':'read')
        if(data.seq>lastSeq){
          rows.sort((a,b)=>a.key.localeCompare(b.key))
          const keys=new Set(rows.map(d=>d.key))
          if(keys.size!==rows.length)throw Error('duplicate')
          const absent=present.filter(d=>!keys.has(d.key))
          const held=absent.filter(d=>!consecutive||!missing.has(d.key))
          const stable=rows.concat(held).sort((a,b)=>a.key.localeCompare(b.key))
          const missingNow=new Set(held.map(d=>d.key))
          const refresh=service!=='active'||JSON.stringify(stable)!==JSON.stringify(present)||
            missing.size!==missingNow.size||held.some(d=>!missing.has(d.key))
          missing=missingNow;service='active';lastSeq=data.seq;lastFresh=Date.now();consecutive++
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
    read()
  }
  return {
    list,live,byId,modes,withdraw,resume,available,canUndo,undoReturn,isMissing:key=>missing.has(key),listen,primary,both,setConnected,snapshot,
    get service(){return service},get present(){return present},current,bind,
    changeMode(s,mode){if(!s.connected&&s.modes.includes(mode)){s.mode=mode;storeState()}},
    clear(){if(!live)apply(()=>list.forEach(s=>s.links.clear()))},
    get count(){return list.filter(s=>s.connected).length}
  }
}
