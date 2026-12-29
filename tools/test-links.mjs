// Deterministic Windows snapshots, no device access or network.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { createContext, runInContext } from 'node:vm'
import { test } from 'node:test'

const read = rel => readFile(new URL('../NOVA/'+rel,import.meta.url),'utf8')
const products = JSON.parse(await read('devices.json'))
const source = await read('src/connections.js')
const card = (id,template='headset') => ({id,name:id,template,pack:{deviceId:id}})
const phones = card('my-phones')
const keyboard = card('my-keys','keyboard')
const mouse = card('my-mouse','mouse')
const row = (n,type='audio',transport='usb',model=null) =>
  ({key:String(n).padStart(24,'0'),name:'Example '+n,type,transport,model})
const a=row(1), b=row(2,'audio','bluetooth')
function setup({live=true,store=new Map(),cards=[phones],defer=false}={}){
  const events=[],requests=[],queue=[]
  let sample,seq=0
  const context=createContext({
    location:live?{hostname:'127.0.0.1',pathname:'/'+'c'.repeat(32)+'/'}:{hostname:'',pathname:'/index.html'},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    window:{dispatchEvent(){}},CustomEvent:class {},
    AbortSignal:{timeout:()=>null},
    setTimeout(fn){queue.push(fn)},
    async fetch(url,options){
      requests.push({url,headers:options.headers})
      return {ok:true,json:async()=>sample}
    }
  })
  const links=runInContext(source+'\ncreateDeviceLinks',context)(products)
  links.listen(changes=>events.push(...changes),()=>{})
  if(!defer)links.sync(cards)
  async function scan(rows=[],opts={}){
    sample={ok:true,seq:++seq,devices:rows,accessories:true,...opts}
    if(requests.length>0&&queue.length)await queue.shift()()
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(queue.length,1)
    assert.equal(requests.at(-1).url,'./devices')
  }
  const slot=id=>links.byId.get(id)
  return {links,events,scan,slot,store,requests}
}

test('startup waits for the catalog and extra scans are requested only when needed',async()=>{
  const {links,scan,requests}=setup({defer:true})
  assert.equal(requests.length,0)
  links.sync([mouse,keyboard])
  await scan()
  assert.deepEqual(Object.keys(requests[0].headers),[])
  links.sync([phones])
  await scan([a])
  assert.equal(requests[1].headers['X-Nova-Accessories'],'display-v1')
  links.sync([])
  await scan([a])
  assert.deepEqual(Object.keys(requests[2].headers),[])
  assert.equal(links.present.length,0)
})

test('no imported ID can claim a Windows row; only explicit local matches reconnect',async()=>{
  const {links,scan,store}=setup()
  await scan([{...a,model:phones.id}])
  assert.equal(links.count,0)
  assert.equal(links.bind(a.key,'basilisk-x','radio'),false)
  assert.equal(links.bind(a.key,phones.id,'usb'),true)
  assert.equal(links.count,1)
  const again=setup({store})
  assert.equal(again.links.count,0)
  await again.scan([a])
  assert.equal(again.links.count,1)
  assert.equal(again.slot(phones.id).seat,'stand-left')
  assert.equal(again.events.filter(e=>e.enter).length,1)
})

test('keyboards, mice and combo receivers keep independent matches and fixed product logic',async()=>{
  const {links,scan,slot}=setup({cards:[keyboard,mouse]})
  const key=row(1,'keyboard'),ptr=row(2,'mouse'),combo=row(3,'combo','radio')
  const bx=row(4,'mouse','radio','basilisk-x'),unknown=row(5,'mouse','usb','m800-pro')
  await scan([key,ptr,combo,bx,unknown])
  assert.equal(slot('basilisk-x').connected,true)
  assert.equal(slot('m800-pro').connected,false)
  assert.equal(links.bind(key.key,mouse.id,'usb'),false)
  assert.equal(links.bind(key.key,keyboard.id,'usb'),true)
  assert.equal(links.bind(ptr.key,mouse.id,'usb'),true)
  assert.equal(links.bind(combo.key,mouse.id,'radio'),true)
  assert.equal(slot(mouse.id).links.size,2)
  assert.equal(slot(mouse.id).seat,'right')
  assert.equal(slot(keyboard.id).seat,'keyboard')
  assert.equal(links.setConnected('basilisk-x',false),false)
  await scan([combo]);await scan([combo])
  assert.equal(links.count,1)
  assert.equal(slot(mouse.id).seat,'mouse')
})

test('two fresh misses, optional scan outages, stale sequences and transport failover',async()=>{
  const {links,scan,slot,events}=setup()
  await scan([a,b])
  links.bind(a.key,phones.id,'usb')
  links.bind(b.key,phones.id,'bluetooth')
  await scan([b]);await scan([b])
  assert.equal(slot(phones.id).links.size,1)
  await scan([])
  assert.equal(links.isMissing(b.key),true)
  assert.equal(links.bind(b.key,phones.id,'usb'),false)
  await scan([],{seq:4})
  assert.equal(links.count,1)
  await scan([],{accessories:false});await scan([],{accessories:false})
  assert.equal(links.count,1)
  assert.equal(links.isMissing(b.key),true)
  await scan([])
  assert.equal(links.count,1)
  await scan([])
  assert.equal(links.count,0)
  assert.equal(events.filter(e=>e.leave).length,1)
  await scan([a])
  assert.equal(links.count,1)
  assert.equal(events.filter(e=>e.enter).length,2)
})

test('pause, undo, reload and a genuine disconnect have different effects',async()=>{
  const {links,scan,store}=setup()
  await scan([a])
  links.bind(a.key,phones.id,'usb')
  assert(links.withdraw(phones.id))
  assert(links.undoReturn())
  assert(links.withdraw(phones.id))
  const again=setup({store})
  await again.scan([a])
  assert.equal(again.links.count,0)
  assert(again.links.resume(phones.id))
  assert(again.links.withdraw(phones.id))
  await again.scan([],{ok:false})
  assert.equal(again.links.service,'offline')
  assert.equal(again.links.canUndo(),false)
  await again.scan([]);await again.scan([])
  await again.scan([a])
  assert.equal(again.links.count,1)
})

test('editing preserves a match but replacing, changing category or removing clears it',async()=>{
  for(const action of ['replace','category','remove']){
    const {links,scan,store,slot}=setup()
    await scan([a])
    links.bind(a.key,phones.id,'usb')
    links.sync([{...phones,name:'Renamed'}])
    assert.equal(slot(phones.id).name,'Renamed')
    assert.equal(links.count,1)
    if(action==='replace')links.sync([phones],[phones.id])
    if(action==='category')links.sync([card(phones.id,'speaker')])
    if(action==='remove')links.sync([])
    assert.equal(links.count,0)
    assert.equal(links.current(a).id,'')
    links.sync([phones])
    await scan([a])
    assert.equal(links.count,0)
    const again=setup({store})
    await again.scan([a])
    assert.equal(again.links.count,0)
  }
})

test('an old ignore marker cannot be captured by a card named ignore',async()=>{
  const store=new Map([['nova.linked.v2.windows',JSON.stringify({bindings:{[a.key]:{id:'ignore',transport:'usb'}}})]])
  const cards=[card('ignore')]
  const {links,scan}=setup({cards,store})
  await scan([a])
  assert.equal(links.current(a).id,links.hidden)
  assert.equal(links.count,0)
  assert(links.bind(a.key,'ignore','usb'))
  const again=setup({cards,store})
  await again.scan([a])
  assert.equal(again.links.count,1)
})

test('all twelve categories fit alongside the five originals; disconnect, undo and reload',async()=>{
  const wall=JSON.parse(await read('../examples/desk.wall.json'))
  const cards=wall.devices.map(p=>card(p.deviceId,p.category))
  const {links,slot,store,requests}=setup({live:false,cards})
  for(const c of cards)assert(links.setConnected(c.id,true))
  assert.equal(links.count,12)
  assert.equal(slot('sample-keyboard').seat,'keyboard')
  assert.equal(slot('sample-mouse').seat,'mouse')
  links.both(products.map(p=>p.id))
  assert.equal(links.count,17)
  const seats=links.list.filter(s=>s.seat!=='rail').map(s=>s.seat)
  assert.equal(new Set(seats).size,seats.length)
  assert.equal(seats.length,5)
  assert.equal(slot('sample-keyboard').seat,'rail')
  assert(links.withdraw())
  assert.equal(links.count,0)
  assert(links.undoReturn())
  assert.equal(links.count,17)
  const again=setup({live:false,store,cards})
  assert.equal(again.links.count,17)
  assert.equal(requests.length,0)
  links.clear()
  assert.equal(links.count,0)
})

test('after storage loss, later reimport cannot resurrect a forgotten link',async()=>{
  const first=setup()
  await first.scan([a])
  assert(first.links.bind(a.key,phones.id,'usb'))
  const store=first.store
  const empty=setup({store,cards:[]})
  empty.links.sync([phones])
  await empty.scan([a])
  assert.equal(empty.links.current(a).id,'')
  const next=setup({store})
  await next.scan([a])
  assert.equal(next.links.count,0)
})

test('extra Windows rows cannot bind to keyboard or mouse; saved state failures are visible',async()=>{
  let blocked=true
  const store={get:()=>null,set(){if(blocked)throw Error('Quota exceeded')}}
  const {links,scan}=setup({cards:[phones,keyboard,mouse],store})
  await scan([a])
  assert.equal(links.bind(a.key,keyboard.id,'usb'),false)
  assert.equal(links.bind(a.key,mouse.id,'usb'),false)
  assert(links.bind(a.key,phones.id,'usb'))
  assert.equal(links.count,1)
  assert.equal(links.storageWarning,true)
  blocked=false
  assert(links.bind(a.key,links.hidden,'usb'))
  assert.equal(links.storageWarning,false)
  assert.equal(links.count,0)
})
