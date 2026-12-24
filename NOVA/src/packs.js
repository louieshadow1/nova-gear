// Local device packages. Only this module creates records or writes the catalog.
// Blobs stay binary in IndexedDB. Base64 exists only at the portable JSON boundary.
const DevicePacks=(()=>{
  const MB=1048576, limits={model:48*MB,cover:6*MB,driver:128*1024,total:128*MB,json:180*MB,count:80}
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)
  const own=(o,k)=>Object.hasOwn(o,k)
  function fields(o,allowed,where){
    check(obj(o),where+' 必须是对象')
    for(const k of Object.keys(o))check(allowed.includes(k),where+' 不支持字段 '+k.slice(0,60))
  }
  function str(s,label,max=60,empty=false){
    check(typeof s==='string'&&(empty||s.trim())&&s.length<=max&&!/[\x00-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(s),label+' 需要填写，最多 '+max+' 个字符')
    return s.trim()
  }
  function identifier(value){
    check(typeof value==='string'&&/^[a-z][a-z0-9_-]{0,47}$/.test(value)&&!own(Object.prototype,value)&&value!=='prototype',
      'ID 以小写字母开头，可用小写英文、数字、短横线和下划线，最长 48 位')
    return value
  }
  const builtins=NOVA.devices.map(p=>({...NOVA.templates[p.template],...p,deviceId:p.id,source:'builtin',state:'both'}))
  // Showcases use a reserved namespace, outside importable IDs and driver adapters.
  const showcases=(NOVA.showcases||[]).map(p=>({...NOVA.templates[p.template],...p,deviceId:p.id,source:'builtin',state:'model',showcase:true}))
  const library=[...builtins,...showcases]
  const builtinIds=new Set(library.map(p=>p.id))
  const range=(label,min,max,step,value,unit='')=>({type:'range',label,min,max,step,value,unit})
  const choice=(label,options)=>({type:'select',label,options,value:options[0]})
  const controls={
    setDpi:range('灵敏度',100,26000,100,1600,'DPI'),
    setPollingRate:choice('回报率',['125 Hz','250 Hz','500 Hz','1000 Hz','2000 Hz','4000 Hz','8000 Hz']),
    setRgb:{label:'灯光颜色',type:'color',value:'#60d7c0'},
    setProfile:choice('工作模式',['日常','游戏','创作']),
    setActuation:range('触发行程',0.1,4,0.1,1.5,'mm'),
    rapidTrigger:{type:'toggle',label:'快速触发',value:false},
    setEq:choice('均衡器',['均衡','人声','低音','空间']),
    volume:range('音量',0,100,1,55,'%'),gain:range('增益',0,100,1,48,'%'),
    mute:{type:'toggle',label:'静音',value:false},brightness:range('亮度',0,100,1,75,'%'),
    osd:choice('色彩模式',['标准','电影','游戏','阅读'])
  }
  // Template parts are used only as labels for unnamed meshes. Never invent geometry.
  const CATEGORY_TEMPLATES={
    mouse:['鼠标','setDpi setPollingRate setRgb','上盖 按键 滚轮 主板 底壳','y'],
    keyboard:['键盘','setPollingRate setActuation rapidTrigger setRgb','键帽 轴体 定位板 电路板 底壳','y'],
    headset:['耳机','volume setEq mute setRgb','头梁 耳罩 发声单元 麦克风','x'],
    pad:['鼠标垫','setRgb brightness','表层 导光带 底层','y'],
    monitor:['显示器','brightness osd setProfile','面板 背光 外壳 支架','z'],
    speaker:['音箱','volume setEq mute','箱体 高频单元 低频单元 功放','x'],
    mic:['麦克风','gain mute setProfile','拾音头 防震架 外壳 底座','y'],
    other:['其他外设','setProfile setRgb','外壳 模块 底座','y']
  }
  const category=k=>{check(typeof k==='string'&&own(CATEGORY_TEMPLATES,k),'未知品类，请选用支持的模板');return CATEGORY_TEMPLATES[k]}
  const capabilities=k=>category(k)[1].split(' ')
  const compatible=k=>builtins.filter(p=>p.template===k)
  function accepts(c,v){
    if(c.type==='range')return Number.isFinite(v)&&v>=c.min&&v<=c.max&&Math.abs((v-c.min)/c.step-Math.round((v-c.min)/c.step))<1e-6
    if(c.type==='select')return c.options.includes(v)
    if(c.type==='toggle')return typeof v==='boolean'
    return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)
  }
  function driver(raw,kind){
    if(raw===true)raw={}
    fields(raw,['name','version','capabilities','controls','adapter','bridge','type','category'],'驱动')
    check(raw.type===undefined||raw.type==='profile','驱动仅支持 profile 类型的 JSON 描述')
    check(raw.category===undefined||raw.category===kind,'驱动的品类与设备不一致')
    const d={name:str(raw.name??(category(kind)[0]+'调校'),'驱动名'),version:str(raw.version??'1.0','版本',24),type:'profile'}
    if(raw.bridge!==undefined){
      check(raw.bridge==='folder-v1'&&raw.adapter===undefined,'仅支持独立的 folder-v1 本地驱动接口')
      d.bridge=raw.bridge
    }
    if(raw.adapter!==undefined){
      check(compatible(kind).some(p=>p.id===raw.adapter),'内置驱动型号与品类不匹配')
      d.adapter=raw.adapter
    }
    const caps=raw.capabilities??capabilities(kind)
    check(Array.isArray(caps)&&caps.length&&caps.length<=16&&new Set(caps).size===caps.length,'能力列表为空、重复或数量超过 16')
    for(const c of caps)check(typeof c==='string'&&own(controls,c),'未知能力 '+String(c).slice(0,45)+'，不能通过设备包添加硬件指令')
    d.capabilities=[...caps]
    const overrides=raw.controls??{}
    fields(overrides,caps,'驱动控件')
    d.controls={}
    for(const token of caps){
      const base=controls[token],patch=overrides[token]??{}
      fields(patch,Object.keys(base),token)
      const c={...base,...patch}
      check(c.type===base.type,token+' 的控件类型不匹配')
      c.label=str(c.label,'控件名',32)
      if(c.type==='range'){
        check([c.min,c.max,c.step].every(x=>Number.isFinite(x)&&Math.abs(x)<=1e7)&&c.min<c.max&&c.step>0&&c.step<=c.max-c.min&&(c.max-c.min)/c.step<=1e7,token+' 范围或步长无效')
        c.unit=str(c.unit,'单位',12,true)
      }
      if(c.type==='select'){
        check(Array.isArray(c.options)&&c.options.length>0&&c.options.length<=32,'选择项须为 1–32 项')
        c.options=c.options.map(x=>str(x,'选项',40))
        check(new Set(c.options).size===c.options.length,'选项重复')
      }
      check(accepts(c,c.value),token+' 默认值不合法，请一并设置 value')
      d.controls[token]=c
    }
    return d
  }
  function profile(d,raw={}){
    fields(raw,d?.capabilities||[],'调校值')
    return Object.fromEntries((d?.capabilities||[]).map(k=>{
      const c=d.controls[k],v=own(raw,k)?raw[k]:c.value
      check(accepts(c,v),k+' 的调校值超出范围')
      return [k,v]
    }))
  }
  async function parseFile(file,max=limits.json){
    check(file&&/\.json$/i.test(file.name)&&file.size>0&&file.size<=max,'请选择大小符合要求的 JSON 文件')
    try{return JSON.parse(await file.text())}catch{throw Error('JSON 解析失败，请检查文件内容和编码')}
  }
  function binary(v,type){
    if(v===undefined||v===null)return null
    const isModel=type==='model',label=isModel?'GLB 模型':'封面',max=limits[type]
    const name=str(v.name,label+'文件名',200)
    check((isModel?/\.glb$/i:/\.(png|webp|jpe?g)$/i).test(name)&&!/[\\/]/.test(name),label+' 文件名或后缀无效')
    let b=v.blob
    if(!(b instanceof Blob)){
      fields(v,['name','base64'],label)
      const s=v.base64
      check(typeof s==='string'&&s.length<=4*Math.ceil(max/3)&&s.length%4===0&&!/[^A-Za-z0-9+/=]/.test(s),label+' 的 Base64 格式错误或过大')
      try{
        const chunks=[]
        for(let i=0;i<s.length;i+=65536){
          const part=atob(s.slice(i,i+65536)),buf=new Uint8Array(part.length)
          for(let j=0;j<part.length;j++)buf[j]=part.charCodeAt(j)
          chunks.push(buf)
        }
        b=new Blob(chunks)
      }catch{throw Error(label+' 无法解码')}
    }
    check(b.size&&b.size<=max,label+' 为空或超过 '+max/MB+' MB')
    return {name,blob:b}
  }
  function validate(raw){
    fields(raw,['schemaVersion','deviceId','name','category','description','model','cover','driver','profile'],'设备')
    check(raw.schemaVersion===undefined||raw.schemaVersion===1,'设备包版本不兼容')
    const id=identifier(raw.deviceId)
    check(!builtinIds.has(id),'不能覆盖内置型号 '+id)
    category(raw.category)
    const model=binary(raw.model,'model'),cover=binary(raw.cover,'cover')
    const drv=raw.driver==null||raw.driver===false?null:driver(raw.driver,raw.category)
    check(model||drv,'至少需要一份 GLB 模型或一个驱动')
    return {schemaVersion:1,deviceId:id,name:str(raw.name,'设备名',56),category:raw.category,
      description:str(raw.description??'','简介',360,true),model,cover,driver:drv,profile:profile(drv,raw.profile)}
  }
  function collection(records){
    check(Array.isArray(records)&&records.length<=limits.count,'个人设备最多 '+limits.count+' 件')
    const ids=new Set()
    let bytes=0
    for(const p of records){
      check(!ids.has(p.deviceId),'包内 ID 重复 '+p.deviceId)
      ids.add(p.deviceId)
      bytes+=(p.model?.blob.size||0)+(p.cover?.blob.size||0)
    }
    check(bytes<=limits.total,'模型与封面合计超过 128 MB，请先分开备份并精简资产')
  }
  function order(list,records){
    const local=records.map(r=>r.deviceId)
    check(Array.isArray(list)&&new Set(list).size===list.length&&list.every(id=>builtinIds.has(id)||local.includes(id)),'墙面顺序包含重复或未知设备')
    return list.concat(local.filter(k=>!list.includes(k)))
  }
  function decode(json){
    const wall=json?.format==='nova-wall'
    if(wall){
      fields(json,['format','schemaVersion','devices','order'],'备份')
      check(json.schemaVersion===1&&Array.isArray(json.devices)&&json.devices.length<=limits.count,'不支持的备份版本或数量')
    }
    const rows=(wall?json.devices:[json]).map(validate)
    collection(rows)
    return {rows,order:wall?order(json.order,rows):null}
  }
  function base64(blob){
    return new Promise((resolve,reject)=>{
      const r=new FileReader()
      r.onload=()=>resolve(r.result.split(',')[1])
      r.onerror=()=>reject(Error('读取文件失败，请重新选择'))
      r.readAsDataURL(blob)
    })
  }
  async function portable(p){
    const row={...p}
    for(const k of ['model','cover'])if(p[k])row[k]={name:p[k].name,base64:await base64(p[k].blob)}
    return row
  }
  async function encode(rows,layout){
    if(!layout)return portable(rows[0])
    const devices=[]
    for(const r of rows)devices.push(await portable(r))
    return {format:'nova-wall',schemaVersion:1,order:layout,devices}
  }
  const key='nova.wall.v1'
  const blank=()=>({rev:0,rows:[],order:[],mine:false})
  function verify(raw){
    if(raw==null)return blank()
    check(Number.isSafeInteger(raw.rev)&&Array.isArray(raw.rows),'存储格式损坏')
    const rows=raw.rows.map(validate)
    collection(rows)
    return {rev:raw.rev,rows,order:order(raw.order,rows),mine:raw.mine===true}
  }
  function openDB(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open(key,1)
      const timer=setTimeout(()=>reject(Error('存储连接超时')),3000)
      req.onupgradeneeded=()=>req.result.createObjectStore('wall')
      req.onerror=req.onblocked=()=>{clearTimeout(timer);reject(req.error||Error('存储占用'))}
      req.onsuccess=()=>{
        clearTimeout(timer)
        const db=req.result
        db.onversionchange=()=>db.close()
        resolve((next,probe=false)=>new Promise((ok,bad)=>{
          const tx=db.transaction('wall',next||probe?'readwrite':'readonly'),table=tx.objectStore('wall')
          const read=table.get('all')
          let problem
          read.onsuccess=()=>{
            if(probe){table.put(new Blob(['1']),'probe');table.delete('probe')}
            if(next){
              if((read.result?.rev??0)!==next.rev-1){problem=Error('另一窗口已修改外设墙，请刷新后重试');tx.abort();return}
              table.put(next,'all')
            }
          }
          tx.oncomplete=()=>ok(read.result)
          tx.onabort=()=>bad(problem||tx.error||Error('写入未完成'))
        }))
      }
    })
  }
  // A failed commit never silently overwrites a durable store or reports success.
  async function DeviceStore(){
    let data=blank(),backend='内存',raw,write=async()=>{},warning=''
    try{
      const db=await openDB()
      raw=await db(null,true)
      // If persistence has become available, seed a new database from the
      // structured fallback. An existing database always keeps priority.
      if(raw==null){
        try{
          const fallback=localStorage.getItem(key)
          if(fallback){
            const copy={...verify(JSON.parse(fallback)),rev:1}
            await db(copy);raw=copy
          }
        }catch{raw=await db(null,true)}
      }
      backend='IndexedDB'
      write=next=>db(next)
    }catch{
      try{
        const ls=window.localStorage
        ls.setItem(key+'.probe','1');ls.removeItem(key+'.probe')
        raw=ls.getItem(key)
        backend='localStorage'
        write=async next=>{
          const saved=JSON.parse(ls.getItem(key)||'null')
          check((saved?.rev??0)===next.rev-1,'另一窗口已修改外设墙，请刷新后重试')
          const rows=next.rows.filter(r=>!r.model&&!r.cover)
          const keep=next.order.filter(id=>builtinIds.has(id)||rows.some(r=>r.deviceId===id))
          ls.setItem(key,JSON.stringify({...next,rows,order:keep}))
        }
      }catch{}
    }
    try{data=verify(backend==='localStorage'?JSON.parse(raw):raw)}
    catch{
      backend='内存';write=async()=>{};warning='原存储无法读取，已保留原数据。'
    }
    let writing=false
    async function commit(rows,layout,mine=true){
      check(!writing,'正在保存，请稍候')
      writing=true
      try{
        const normalized=rows.map(validate)
        collection(normalized)
        const next={rev:data.rev+1,rows:normalized,order:order(layout,normalized),mine}
        await write(next)
        data=next
      }catch(e){
        if(e.name==='QuotaExceededError')throw Error('空间不足，未修改原数据。请导出备份后腾出空间')
        throw e
      }finally{writing=false}
    }
    return {get data(){return data},commit,backend,warning}
  }
  function catalog(rows){
    const added=rows.map(r=>({
      id:r.deviceId,deviceId:r.deviceId,name:r.name,short:r.name.slice(0,12),template:r.category,
      category:category(r.category)[0],source:'local',state:r.model?r.driver?'both':'model':'driver',pack:r
    }))
    return [...library,...added]
  }
  // A driver can exchange data with an independently running adapter. Paths and
  // commands never come from the manifest. Handles are limited to one lab visit.
  async function adapterLink(r,folder){
    async function read(name){
      const f=await folder.getFileHandle(name)
      return parseFile(await f.getFile(),limits.driver)
    }
    const d=r.driver
    async function verifyAdapter(){
      check(d.bridge==='folder-v1','驱动未声明本地接口')
      const desc=await read('nova-adapter.json')
      check(desc?.schemaVersion===1&&desc.deviceId===r.deviceId&&desc.version===d.version&&desc.driver===d.name&&
        Array.isArray(desc.capabilities)&&d.capabilities.every(k=>desc.capabilities.includes(k)),'设备 ID、驱动版本或能力与适配器不符')
    }
    await verifyAdapter()
    let locked=false
    return async values=>{
      check(!locked,'正在等待驱动回执')
      locked=true
      try{
        await verifyAdapter()
        const requestId=crypto.randomUUID(),deviceId=r.deviceId
        const payload={schemaVersion:1,deviceId,requestId,driver:d.name,version:d.version,values:profile(d,values)}
        const h=await folder.getFileHandle('nova-request-'+requestId+'.json',{create:true})
        const file=await h.createWritable()
        try{await file.write(JSON.stringify(payload));await file.close()}
        catch(e){await file.abort().catch(()=>{});throw e}
        for(let n=0;n<20;n++){
          await new Promise(ok=>setTimeout(ok,400))
          let reply
          try{reply=await read('nova-reply-'+requestId+'.json')}
          catch(e){if(e.name==='NotFoundError')continue;throw e}
          check(reply?.schemaVersion===1&&reply.requestId===requestId&&reply.deviceId===deviceId&&typeof reply.ok==='boolean','驱动回执与请求不匹配，结果未知')
          check(reply.ok,'适配器拒绝此次配置')
          return '适配器已回执。硬件效果请在对应驱动中核对。'
        }
        throw Error('已发送，8 秒内未收到回执。结果未知，请先核查驱动，不会自动重试。')
      }finally{locked=false}
    }
  }
  return {limits,check,builtins,library,showcases,category,templates:CATEGORY_TEMPLATES,compatible,controls,capabilities,
    driver,profile,parseFile,validate,collection,decode,encode,DeviceStore,catalog,adapterLink}
})()
