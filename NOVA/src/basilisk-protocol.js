/* NOVA port of the MIT Secretarybird core (proto, commands, features, buttons)
 * and Razer-Onboard profile probes. See basilisk-spec.js and Basilisk-NOTICE.txt.
 * The only saved bank targeted on this model is 1. Never substitute bank 0. */
const BX=(()=>{
 const {fn:F,op:O,rates,dpi}=bxSpec, VID=0x1532, PID=parseInt(bxSpec.pid,16)
 const ids=[1,2,3,4,5,96,9,10], names={1:'左键',2:'右键',3:'滚轮中键',4:'后侧键',5:'前侧键',96:'DPI 键',9:'滚轮向上',10:'滚轮向下'}
 const defaults={b1:'m:1',b2:'m:2',b3:'m:3',b4:'m:4',b5:'m:5',b96:'d:6',b9:'m:9',b10:'m:10'}
 const fields=['table','dpi','hz','idle','low',...ids.map(id=>'b'+id),...ids.map(id=>'h'+id)]
 const labels={table:'DPI 档位',dpi:'当前 DPI',hz:'回报率',idle:'休眠时间',low:'低电量阈值',...Object.fromEntries(ids.map(i=>['b'+i,names[i]]))}
 const actions={'m:1':'左键单击','m:2':'右键单击','m:3':'滚轮中键','m:4':'后退','m:5':'前进','m:9':'向上滚动','m:10':'向下滚动',dbl:'双击','d:6':'循环 DPI','d:7':'反向循环 DPI','d:1':'DPI 升档','d:2':'DPI 降档','v:205':'播放 / 暂停','v:181':'下一曲','v:182':'上一曲','v:226':'静音','v:233':'音量 +','v:234':'音量 −',off:'禁用'}
 for(const i of ids){labels['h'+i]='HS · '+names[i];defaults['h'+i]=defaults['b'+i]}
 Object.assign(actions,{'m:104':'向左滚动','m:105':'向右滚动','v:183':'停止播放',shift:'按住 HyperShift'})
 const mainClick=c=>Object.keys(c).some(k=>/^b(?:[1-5]|96)$/.test(k)&&c[k]==='m:1')
 const hasShift=c=>Object.keys(c).some(k=>/^b[0-9]+$/.test(k)&&c[k]==='shift')
 const usages={}
 ;[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890','Enter','Esc','Backspace','Tab','Space','-','=','[',']','\\',null,';',"'",'`',',','.','/','Caps Lock'].forEach((v,i)=>{if(v)usages[i+4]=v})
 for(let i=1;i<=24;i++)usages[(i<13?57:91)+i]='F'+i
 ;['Print Screen','Scroll Lock','Pause','Insert','Home','Page Up','Delete','End','Page Down','→','←','↓','↑','Num Lock','Num /','Num *','Num −','Num +','Num Enter','Num 1','Num 2','Num 3','Num 4','Num 5','Num 6','Num 7','Num 8','Num 9','Num 0','Num .'].forEach((v,i)=>usages[70+i]=v)
 // Some onboard assignments encode the modifier itself as a USB Keyboard usage.
 const modifiers=['ControlLeft','ShiftLeft','AltLeft','MetaLeft','ControlRight','ShiftRight','AltRight','MetaRight']
 ;['左 Ctrl','左 Shift','左 Alt','左 Win','右 Ctrl','右 Shift','右 Alt','右 Win'].forEach((key,i)=>usages[224+i]=key)
 const delay=n=>new Promise(resolve=>setTimeout(resolve,n))
 function check(ok,msg){if(!ok)throw new Error(msg)}
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const between=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 const validDpi=n=>between(n,dpi.min,dpi.max)&&n%dpi.step===0
 const pair=a=>Array.isArray(a)&&a.length===2&&a.every(validDpi)
 const be=n=>[n>>8,n&255], word=(a,k)=>a[k]*256+a[k+1]
 const keyValid=s=>typeof s==='string' && (Object.hasOwn(actions,s)||
    /^k:(?:[0-9]|1[0-5]):[1-9]\d{0,2}$/.test(s)&&Object.hasOwn(usages,s.split(':')[2])||
    /^c:[1-9]\d{2,4}(?::[1-9]\d{2,4})?$/.test(s)&&s.split(':').slice(1).every(n=>validDpi(+n))&&s.split(':')[1]!==s.split(':')[2]||
    /^t:[1-9]\d{1,3}:[mk]:/.test(s)&&between(+s.split(':')[1],20,1000)&&keyValid(s.split(':').slice(2).join(':')))
 function caption(s){
  if(!keyValid(s))return '未识别'
  if(actions[s])return actions[s]
  if(s.startsWith('c:'))return '按住 '+s.slice(2).replace(':',' × ')+' DPI'
  if(s.startsWith('t:'))return caption(s.split(':').slice(2).join(':'))+' · '+Number((1000/+s.split(':')[1]).toFixed(1))+' 次/秒'
  let [,mask,u]=s.split(':')
  return [...['Ctrl','Shift','Alt','Win'].filter((x,i)=>mask&(1<<i)),usages[u]].join(' + ')
 }
 function encode(s){
  check(keyValid(s),'按键动作不受支持')
  const [type,x,y]=s.split(':'), v=+x
  if(type==='t'){
   const inner=encode(s.split(':').slice(2).join(':'))
   return inner[0]===F.KEY?[13,4,inner[2],inner[3],...be(v),0]:[14,3,inner[2],...be(v),0,0]
  }
  const a={shift:[12,1,1],m:[F.BUTTON,1,v],k:[F.KEY,2,v,+y],v:[F.MEDIA,2,...be(v)],d:[F.DPI,1,v],c:[F.DPI,5,5,...be(v),...be(+y||v)],dbl:[F.DOUBLE_CLICK,1,1],off:[F.OFF,0]}[type]
  return [...a,...Array(7-a.length).fill(0)]
 }
 function decode(a){
  let [f,size,x,y]=a
  let s=({12:'shift',13:'t:'+word(a,4)+':k:'+x+':'+y,14:'t:'+word(a,3)+':m:'+x,[F.OFF]:'off',[F.BUTTON]:'m:'+x,[F.KEY]:`k:${x}:${y}`,[F.MEDIA]:'v:'+word(a,2),[F.DOUBLE_CLICK]:'dbl',[F.DPI]:x===5?'c:'+word(a,3)+(word(a,3)===word(a,5)?'':':'+word(a,5)):'d:'+x})[f]
  if(!keyValid(s))return null
  const expected=encode(s)
  // Some firmware advertises one data byte even for a two-byte shortcut.
  return (size===expected[1]||size===1)&&expected.slice(2).every((b,i)=>a[i+2]===b)?s:null
 }
 function valid(k,v){
  if(k==='table')return !!v&&Array.isArray(v.rows)&&between(v.rows.length,1,5)&&between(v.active,1,v.rows.length)&&v.rows.every(pair)
  if(k==='dpi')return pair(v)
  if(k==='hz')return Number.isInteger(v)&&Object.hasOwn(rates,v)
  if(k==='idle')return between(v,60,900)
  if(k==='low')return between(v,12,63)
  return Object.hasOwn(defaults,k)&&keyValid(v)&&(v!=='shift'||/^b[1-5]$|^b96$/.test(k))
 }
 function normalize(o){
  check(o && typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length>0,'配置为空')
  for(const k of Object.keys(o))check(valid(k,o[k]),'含不支持的设置，请检查文件或读回值')
  check(!('dpi' in o && 'table' in o),'DPI 格式冲突')
  const clean={}
  for(const k of fields)if(Object.hasOwn(o,k))clean[k]=k==='table'?{active:o[k].active,rows:o[k].rows.map(row=>row.slice())}:o[k]
  return clean
 }
 function changes(a,b){
  return fields.filter(k=>!same(a[k],b[k]))
 }
 function packet(tx,op,get,args=[],len=op[2]){
  check(args.length<=len&&len<=80,'无效命令长度')
  let b=new Uint8Array(90)
  b[1]=tx;b[5]=len;b[6]=op[0];b[7]=op[1]|(get?128:0)
  b.set(args,8);b[88]=crc(b)
  return b
 }
 function crc(b){let c=0;for(let i=2;i<88;i++)c^=b[i];return c}
 function matches(q,b){
  return b?.length===90&&b[1]===q[1]&&b[6]===q[6]&&b[7]===q[7]&&b[5]<=80&&crc(b)===b[88]&&
   (b[0]!==2||q[6]!==2||(q[7]&127)!==12||(b[8]===q[8]&&b[9]===q[9]&&b[10]<=1))
 }
 async function exchange(io,q){
  const b=await io.transfer(q)
  check(matches(q,b),'设备回包不匹配，请检查雷云是否占用')
  check(b[0]===2,({3:'设备拒绝操作',4:'鼠标未响应，请唤醒后重读',5:'固件不支持'})[b[0]]||'设备忙，请重读')
  return [...b.slice(8,88)]
 }
 const opt=async fn=>{try{return await fn()}catch{return null}}
 const fingerprint=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(a)))).slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('')
 const LOW=[7,1,1], COUNT=[5,0,1], LIST=[5,1,2]
 class Device{
  constructor(io){this.io=io;this.trace=[];this.tx=parseInt(bxSpec.txid,16);this.buttonSize=80;this.top=96}
  async get(op,args=[],len){
   const q=packet(this.tx,op,true,args,len)
   if(this.trace.length>=100)this.trace.shift()
   const event={tx:q[1],command:[q[6],q[7]],length:q[5],...(q[6]===2&&q[7]===140?{button:q[9]}:{})}
   this.trace.push(event)
   // Never log the payload, device fingerprint or any serial, even when a request fails.
   try{const answer=await exchange(this.io,q);event.status='OK';return answer}
   catch(e){event.status=e.message.slice(0,100);throw e}
  }
  async probe(){
   // Try alternate transactions for read-only discovery, lock in the one that works.
   for(const tx of [parseInt(bxSpec.txid,16),31,63]){
    this.tx=tx
    if(await opt(()=>this.get(O.FIRMWARE))||await opt(()=>this.get(O.DPI)))return this.read()
   }
   throw Error('没有收到有效回复。请唤醒 2.4G 鼠标，退出占用设备的配置软件后重读。')
  }
  async identity(){
   const a=await opt(()=>this.get(O.SERIAL))
   const bytes=a?.slice(0,22).filter(x=>x>32&&x<127)
   return bytes?.length>=5&&new Set(bytes).size>1?fingerprint([0x83,...bytes]):null
  }
  async setting(k){
   let r
   if(k==='table'){
    r=await this.get(O.DPI_STAGES,[1])
    if(r[0]!==1||!between(r[2],1,5))return null
    return {active:r[1],rows:Array.from({length:r[2]},(_,i)=>[word(r,4+i*7),word(r,6+i*7)])}
   }
   if(k==='dpi'){r=await this.get(O.DPI);return [word(r,1),word(r,3)]}
   if(k==='hz'){r=await this.get(O.POLLING);return Number(Object.keys(rates).find(h=>rates[h]===r[0]))}
   if(k==='idle')return word(await this.get(O.IDLE_TIME),0)
   if(k==='low')return (await this.get(LOW))[0]
   const id=k.slice(1)==='96'?this.top:+k.slice(1)
   r=await this.get(O.BUTTON,[1,id,+(k[0]==='h')],this.buttonSize)
   return decode(r.slice(3,10))
  }
  async read(){
   const out={config:{},device:await this.identity(),tx:this.tx,bank:null,battery:null,firmware:null,live:null}
   const cfg=out.config
   const fw=await opt(()=>this.get(O.FIRMWARE))
   if(fw)out.firmware=fw[0]+'.'+String(fw[1]).padStart(2,'0')
   const bat=await opt(()=>this.get(O.BATTERY))
   if(bat)out.battery=Math.round(bat[1]*100/255)
   const live=await opt(()=>this.setting('dpi'))
   if(pair(live))out.live=live
   for(const k of ['table','hz','idle','low']){
    const v=await opt(()=>this.setting(k))
    if(valid(k,v))cfg[k]=v
   }
   if(!cfg.table&&out.live)cfg.dpi=out.live
   const active=await opt(()=>this.get(O.ACTIVE_SLOT))
   const count=await opt(()=>this.get(COUNT))
   const list=count?.[0]===1?await opt(()=>this.get(LIST)):null
   // A fixed bank device can lack profile management commands. Require an
   // unambiguous bank-1 read, including echoed physical button (factory records may carry flag 1).
   if((!active||active[0]<=1)&&(!count||count[0]<=1)&&(!list||list[1]===1)){
    const raw=await opt(()=>this.get(O.BUTTON_IDS))
    const known=raw&&between(raw[0],1,79)?raw.slice(1,raw[0]+1):[]
    this.top=known.includes(11)&&!known.includes(96)?11:96
    for(const size of [10,80]){
     this.buttonSize=size
     const left=await opt(()=>this.setting('b1'))
     if(!left)continue
     cfg.b1=left
     for(const id of ids.slice(1)){
      const phys=id===96?this.top:id
      if((known.length&&!known.includes(phys))||(!known.length&&[9,10].includes(id)))continue
      let v=await opt(()=>this.setting('b'+id))
      if(!known.length&&id===96&&(!v||v==='off')){
       this.top=11;v=await opt(()=>this.setting('b96'))
      }
      if(valid('b'+id,v) && (known.length||id!==96||v!=='off'))cfg['b'+id]=v
     }
     if(Object.keys(cfg).filter(k=>k.startsWith('b')).length>=2 && mainClick(cfg)){
      out.bank=1;out.top=this.top;out.size=size
      // A factory record can report flag 1 on either layer. Probe each by requested address.
      for(const i of ids){
       if(!cfg['b'+i])continue
       const key='h'+i,v=await opt(()=>this.setting(key))
       if(valid(key,v))cfg[key]=v
      }
     }else for(const k of Object.keys(cfg))if(k.startsWith('b'))delete cfg[k]
     break
    }
   }
   check(out.live||cfg.table||out.bank===1,'未读到有效的鼠标配置，写入已锁定。请拨到 2.4G 并唤醒鼠标。')
   out.config=normalize(cfg)
   return out
  }
  async set(k,v){
   check(valid(k,v),'超出设备支持范围')
   let op,args,len
   switch(k){
    case 'table':
     op=O.DPI_STAGES
     args=[1,v.active,v.rows.length,...v.rows.flatMap(([x,y],i)=>[i,...be(x),...be(y),0,0])]
     break
    case 'dpi':op=O.DPI;args=[1,...be(v[0]),...be(v[1]),0,0];break
    case 'hz':op=O.POLLING;args=[rates[v]];break
    case 'idle':op=O.IDLE_TIME;args=be(v);break
    case 'low':op=LOW;args=[v];break
    default:
     op=O.BUTTON;args=[1,k.slice(1)==='96'?this.top:+k.slice(1),+(k[0]==='h'),...encode(v)];len=this.buttonSize
   }
   await exchange(this.io,packet(this.tx,op,false,args,len))
   for(const ms of [25,85,160]){
    await delay(ms)
    if(same(await this.setting(k),v))return
   }
   throw Error(labels[k]+'读回不符')
  }
  async apply(base,draft,save){
   const before=base.config,next=normalize(draft)
   check(Object.keys(before).join()===Object.keys(next).join(),'请按本次设备支持的项目设置')
   let todo=changes(before,next)
   check(todo.length,'没有待写入的更改')
   if(todo.some(k=>/^[bh][0-9]+$/.test(k))){
    check(base.bank===1,'未确认板载槽')
    check(mainClick(next),'请在标准层至少保留一个左键单击')
    todo.sort((a,b)=>Number(next[b]==='m:1')-Number(next[a]==='m:1'))
   }
   const current=await this.read()
   const matchesBase=r=>['tx','device','bank','size','top','firmware'].every(k=>r[k]===base[k])
   check(matchesBase(current)&&same(current.config,before),'鼠标或设置已变化，请重读后再写入')
   check(current.battery==null||current.battery>=5,'电量过低，请更换电池后重试')
   check(await save(current,next)===true,'备份未能保存，已取消写入')
   const touched=[]
   try{
    for(const k of todo){
     check(same(await this.setting(k),before[k]),labels[k]+'已变化')
     touched.push(k)
     await this.set(k,next[k])
    }
    const after=await this.read()
    check(matchesBase(after)&&same(after.config,next),'最终读回与目标不一致')
    return after
   }catch(e){
    let ok=false
    try{
     // Only restore our own changes on the same open handle. Never overwrite a third value.
     check(await this.identity()===base.device,'目标变化')
     for(const k of touched.reverse()){
      const now=await this.setting(k)
      if(same(now,before[k]))continue
      check(same(now,next[k]),'读值意外变化')
      await this.set(k,before[k])
     }
     const end=await this.read()
     ok=matchesBase(end)&&same(end.config,before)
    }catch{}
    throw Error(e.message+'。'+(ok?'已核对原设置。':'恢复未验证，请重连、重读并检查写前备份。'))
   }
  }
 }
 return {mainClick,hasShift,VID,PID,Device,ids,defaults,names,labels,usage:usages,modifiers,actions,fields,encode,decode,caption,normalize,valid,changes,matches,packet,crc,check,delay,same}
})()

