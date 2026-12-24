/* AJ159 APEX • 64-byte unnumbered feature protocol. See lib/AJ159-NOTICE.txt.
 * Indices below exclude the Windows report-ID byte. The echo keeps the request's
 * checksum even if the device returns a different active stage or firmware. */
const AJ159=(()=>{
 const {check,same,usage}=BX
 const rates={125:8,250:4,500:2,1000:1,2000:132,4000:130,8000:129}
 const sleep=[0,15,20,30,60,120,180,300,600,900]
 const names=['左键','右键','滚轮中键','前侧键','后侧键','DPI 键']
 const defaults=['0100f000','0100f100','0100f200','0100f400','0100f300','14000000']
 const actions={
   '0100f000':'左键单击','0100f100':'右键单击','0100f200':'滚轮中键','0100f400':'前进','0100f300':'后退',
   '0100f501':'向上滚动','0100f5ff':'向下滚动','14000000':'循环 DPI','14000100':'DPI 升档','14000200':'DPI 降档','14000400':'按住切换 DPI',
   '08000100':'下一方案','08000200':'上一方案','08000300':'循环方案','08000400':'方案 1','08000401':'方案 2',
   '03cd0000':'播放 / 暂停','03b50000':'下一曲','03b60000':'上一曲','03e20000':'静音','03e90000':'音量 +','03ea0000':'音量 −','00000000':'禁用'
 }
 const mods={0:'无',224:'Ctrl',225:'Shift',226:'Alt',227:'Win'}
 const toHex=a=>a.map(b=>b.toString(16).padStart(2,'0')).join('')
 const unhex=s=>s.match(/../g).map(h=>parseInt(h,16))
 const shortcut=(m,k)=>toHex([0,m,k,0])
 function known(key){
   if(typeof key!=='string'||!/^[a-f0-9]{8}$/.test(key))return false
   if(Object.hasOwn(actions,key))return true
   const [op,m,k,end]=unhex(key)
   return op===0&&end===0&&Object.hasOwn(mods,m)&&(k===0||Object.hasOwn(usage,k))
 }
 const binding=k=>typeof k==='string'&&/^090[012][0-9a-f]{2}00$/.test(k)&&unhex(k)[2]<50
 function caption(key){
   if(binding(key))return '宏 '+(unhex(key)[2]+1)+' · '+['次数','开关','按住'][unhex(key)[1]]
   if(!known(key))return '自定义 · 保留'
   if(actions[key])return actions[key]
   const [,m,k]=unhex(key)
   return [m?mods[m]:'',usage[k]].filter(Boolean).join(' + ')
 }
 const num=(x,l,h)=>Number.isInteger(x)&&x>=l&&x<=h
 const dpi=n=>num(n,50,42000)&&n%50===0
 const word=(a,p)=>a[p]+a[p+1]*256
 const put=(a,p,n)=>{a[p]=n&255;a[p+1]=n>>8}
 const blank=()=>Array(64).fill(0)
 const seal=q=>{q[7]=255-(q.slice(0,7).reduce((a,b)=>a+b,0)&255);return q}
 const frame=(...a)=>seal(Object.assign(blank(),a))
 const initial=()=>({active:2,slots:[400,800,1600,2400,3200,6400].map(n=>[n,n]),
    colors:['#ff0000','#00ff00','#0000ff','#00ffff','#ffff00','#ff00ff'],
    hz:1000,debounce:2,lod:1,snap:0,ripple:0,idle:60,buttons:defaults.slice()})
 const fields=Object.keys(initial())
 function validate(c,base){
   check(c&&typeof c==='object'&&Object.keys(c).length===fields.length&&fields.every(k=>Object.hasOwn(c,k)),'黑爵方案字段不完整')
   check(Array.isArray(c.slots)&&num(c.slots.length,1,8)&&num(c.active,0,c.slots.length-1),'档位表不正确')
   check(!base||base.slots.length===c.slots.length,'方案容量与当前鼠标不一致。请按实机档位编辑。')
   check(Array.isArray(c.colors)&&c.colors.length===c.slots.length&&c.colors.every(v=>typeof v==='string'&&/^#[a-f0-9]{6}$/.test(v)),'DPI 档位颜色无效')
   for(const [i,v] of c.slots.entries())check(Array.isArray(v)&&v.length===2&&
      ((dpi(v[0])&&dpi(v[1]))||(i!==c.active&&v[0]===0&&v[1]===0)),'第 '+(i+1)+' 档无效，请使用 50 至 42,000 之间的 50 倍数')
   check(num(c.hz,125,8000)&&Object.hasOwn(rates,c.hz)&&num(c.debounce,0,10)&&num(c.lod,0,2)&&
     num(c.snap,0,1)&&num(c.ripple,0,1)&&num(c.idle,0,65535),'性能参数超出范围')
   check(Array.isArray(c.buttons)&&c.buttons.length===6&&c.buttons.every(k=>typeof k==='string'&&/^[a-f0-9]{8}$/.test(k)),'按键表无效')
   return Object.fromEntries(fields.map(k=>[k,structuredClone(c[k])]))
 }
 function config(im){
   const {id,pid,opt:o,dpi:d,keys:k}=im
   check([1755,2349].includes(id)&&[0x5007,0x4026].includes(pid)&&/^\d{1,3}\.\d{2,3}$/.test(im.fw),'未识别 AJ159 APEX 身份或固件')
   for(const a of [o,d,k])check(Array.isArray(a)&&a.length===64&&a.every(v=>num(v,0,255)),'数据长度或格式错误')
   check(o[0]===0xd3&&o[7]===0x2c&&o[8]<8&&d[0]===0xd4&&d[1]===o[8]&&d[7]===frame(0xd4,o[8])[7]&&num(d[3],1,8),'配置回包与当前方案不符')
   check(k.some(v=>v!==0)&&k[0]<=32,'未能核对按键，请重读')
   return validate({active:d[2],slots:Array.from({length:d[3]},(_,i)=>[word(d,8+2*i),word(d,24+2*i)]),
     colors:Array.from({length:d[3]},(_,i)=>'#'+toHex(d.slice(40+i*3,43+i*3))),
     hz:+Object.keys(rates).find(h=>rates[h]===o[9]),debounce:o[10],lod:o[52],snap:o[53],ripple:(o[12]>>2)&1,idle:word(o,44),
     buttons:names.map((_,i)=>toHex(k.slice(i*4,i*4+4)))})
 }
 function writable(im){
   return im.id===1755&&config(im).buttons[0]===defaults[0]
 }
 function requireTarget(c,im){
   const b=config(im)
   validate(c,b)
   check(writable(im),'仅开放已核对的 1755 型号及标准左键布局')
   check(b.hz===c.hz||im.pid===0x5007||c.hz<=1000,'有线模式最高 1000 Hz')
   check(b.idle===c.idle||sleep.includes(c.idle),'不支持此休眠时间')
   for(let i=0;i<6;i++)if(c.buttons[i]!==b.buttons[i])
     check(i>0&&(known(b.buttons[i])||binding(b.buttons[i]))&&known(c.buttons[i]),'受保护的键位不能覆盖')
 }
 function equal(a,b){
   return ['id','pid','fw','opt','dpi','keys'].every(k=>same(a[k],b[k]))
 }
 // Return an ordered list of one-block writes with the exact expected image
 // after each step. Never send a packet taken from a saved file.
 function plan(im,c){
   requireTarget(c,im)
   let current=im
   const ops=[]
   function add(section,next,q){
     if(same(next,current[section]))return
     const after={...current,[section]:next}
     ops.push({before:current,after,frame:seal(q)})
     current=after
   }
   const profile=im.opt[8],o=im.opt.slice(),d=im.dpi.slice()
   o[9]=rates[c.hz];o[10]=c.debounce;o[52]=c.lod;o[53]=c.snap
   o[12]=(o[12]&~4)|(c.ripple<<2);put(o,44,c.idle)
   add('opt',o,[0x53,...o.slice(1)])
   d[2]=c.active
   c.slots.forEach(([x,y],i)=>{put(d,8+i*2,x);put(d,24+i*2,y)})
   c.colors.forEach((hex,i)=>d.splice(40+3*i,3,...unhex(hex.slice(1))))
   add('dpi',d,[0x54,...d.slice(1)])
   c.buttons.forEach((key,i)=>{
     const bytes=unhex(key),next=current.keys.slice(),q=frame(0x50,profile,i)
     next.splice(i*4,4,...bytes);q.splice(8,4,...bytes)
     add('keys',next,q)
   })
   return ops
 }
 const labels={active:'当前档位',hz:'回报率',debounce:'按键消抖',lod:'抬起高度',snap:'直线修正',ripple:'波纹修正',idle:'无线休眠'}
 const value=(k,v)=>({active:'第 '+(v+1)+' 档',hz:v+' Hz',debounce:v+' ms',lod:[0.7,1,2][v]+' mm',
   snap:v?'开':'关',ripple:v?'开':'关',idle:v?(v%60?v+' 秒':v/60+' 分钟'):'不休眠'})[k]
 const pair=([x,y])=>!x?'停用':(x===y?String(x):x+' / '+y)+' DPI'
 function diff(a,b){
   const rows=[]
   for(const k of Object.keys(labels))if(a[k]!==b[k])rows.push([labels[k],value(k,a[k]),value(k,b[k])])
   b.slots.forEach((p,i)=>{if(!same(a.slots[i],p))rows.push(['第 '+(i+1)+' 档',a.slots[i]?pair(a.slots[i]):'—',pair(p)])})
   b.colors.forEach((v,i)=>{if(a.colors[i]!==v)rows.push(['第 '+(i+1)+' 档颜色',a.colors[i],v])})
   b.buttons.forEach((v,i)=>{if(a.buttons[i]!==v)rows.push([names[i],caption(a.buttons[i]),caption(v)])})
   return rows
 }
 return {rates,sleep,names,defaults,actions,mods,known,binding,caption,unhex,shortcut,initial,validate,config,writable,plan,equal,diff,frame,value,pair,dpi}
})()
