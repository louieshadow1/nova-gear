// Independent camera-matched scene layers. Replacing a choice doesn't touch any other slot.
function installStation(root){
  const stage=root.querySelector('.camera-stage'),surface=stage.querySelector('.interior')
  const edit=document.getElementById('dresser'),tabs=edit.querySelector('.categories')
  const choices=edit.querySelector('.variants'),closeup=root.querySelector('#closer')
  const {slots,backlight,views}=NOVA.interior
  const pref='nova.workstation.v1'
  let overrides={}
  try{overrides=JSON.parse(localStorage.getItem(pref))||{}}catch{}
  const parts=new Map()
  let focus='keyboard',rgb=overrides.rgb!==false,zoom=false,currentView,keyboard,mouse,prepared,edge,seated={}
  function newLayer(id){
    const img=new Image();img.alt='';img.draggable=false;img.dataset.module=id
    surface.append(img)
    return img
  }
  for(const slot of slots){
    const active=slot.choices.find(o=>o.id===overrides[slot.id])?.id||slot.initial
    parts.set(slot.id,{...slot,active,img:newLayer(slot.id)})
    const tab=document.createElement('button')
    tab.type='button';tab.dataset.slot=slot.id;tab.textContent=slot.name
    tab.addEventListener('click',()=>{
      focus=slot.id
      if(!slot.device&&slot.id!=='pad'&&zoom)setZoom(false)
      drawControls();tab.scrollIntoView({block:'nearest',inline:'nearest'})
    })
    tabs.append(tab)
  }
  const glow=newLayer('rgb')
  const overflow={left:newLayer('left'),right:newLayer('right')}
  const layers=Object.fromEntries(Object.keys(NOVA.plates.wide).map(id=>[id,newLayer(id)]))
  surface.insertBefore(layers['pad-right'],layers['aj159-apex-right'])
  // The charging stands sit beyond the pads. Keep their front edge behind the mice.
  surface.insertBefore(layers.dock,layers['aj159-apex-main'])
  surface.insertBefore(layers['dock-right'],layers['aj159-apex-right'])
  const charging=installCharging(root,stage,surface,layers)
  const seatImage=(id,s)=>layers[s?.id+'-'+((overflow[id]||id==='middle')?id:'main')]||overflow[id]||parts.get(id).img
  function padChoice(slot){
    return seated.mouse?.id==='aj159-apex'&&slot.active==='none'?'weave':slot.active
  }
  function setPad(){
    const pad=parts.get('pad'),id=padChoice(pad)
    if(pad.img.dataset.choice===id)return
    const opt=pad.choices.find(o=>o.id===id)
    pad.img.hidden=!opt.layers;pad.img.dataset.choice=opt.id
    if(opt.layers)place(pad.img,opt.layers[currentView])
  }
  function seats(occupants){
    seated=occupants
    const used=new Map()
    for(const id of ['keyboard','mouse','left','right','middle']){
      const s=occupants[id]
      if(!s)continue
      const img=seatImage(id,s)
      if(img===overflow[id])place(img,NOVA.sides[currentView][id][s.p.template])
      used.set(img,s)
      if(s.id==='aj159-apex'){
        used.set(layers[id==='right'?'dock-right':'dock'],s)
        if(id==='right')used.set(layers['pad-right'],s)
      }
    }
    for(const img of [parts.get('keyboard').img,parts.get('mouse').img,...Object.values(overflow),...Object.values(layers)]){
      const s=used.get(img)
      img.style.opacity=s?s.amount:0
      img.dataset.instance=s?.id||''
    }
    const rosy=occupants.keyboard?.id==='a3-rosy'
    glow.hidden=!rosy
    glow.classList.toggle('lit',rosy&&occupants.keyboard.amount>=.999&&rgb)
    glow.dataset.enabled=String(rosy&&rgb)
    setPad()
    charging.update(occupants)
  }
  function place(img,layer){
    const {width,height}=views[currentView]
    const [x,y,w,h]=layer.box
    Object.assign(img.style,{left:x/width*100+'%',top:y/height*100+'%',width:w/width*100+'%',height:h/height*100+'%'})
    if(img.dataset.asset!==layer.uri){
      img.dataset.asset=layer.uri
      img.src=NOVA.files[layer.uri]
    }
  }
  function refresh(){
    const visible=[]
    for(const slot of parts.values()){
      const opt=slot.choices.find(o=>o.id===(slot.id==='pad'?padChoice(slot):slot.active))
      const img=slot.img
      img.hidden=!opt.layers;img.dataset.choice=opt.id
      if(!opt.layers)continue
      place(img,opt.layers[currentView]);visible.push(img)
    }
    place(glow,backlight.layers[currentView])
    glow.style.setProperty('--light',rgb?backlight.intensity:0)
    for(const [name,img] of Object.entries(layers)){
      place(img,NOVA.plates[currentView][name]);visible.push(img)
    }
    seats(seated)
    prepared=Promise.all([...visible,glow].map(i=>i.decode())).then(()=>true,()=>false)
  }
  function save(){
    const values={rgb}
    for(const [id,slot] of parts)values[id]=slot.active
    try{localStorage.setItem(pref,JSON.stringify(values))}catch{}
    refresh()
  }
  function pan(){
    if(!keyboard||!mouse)return
    const w=root.clientWidth,h=root.clientHeight
    const left=keyboard.x-keyboard.w*.5,right=Math.max(mouse.x+mouse.w*(edge?1.87:1.34),edge?edge.x+edge.w*.58:0)
    const maxBase=(keyboard.y+keyboard.h*.76)
    const free=edit.open?Math.max(140,edit.getBoundingClientRect().top-14):h
    let scale=1,x=0,y=0
    if(zoom){
      scale=Math.min(w*.914/(right-left),free*.85/(keyboard.h*1.63),2.95)
      scale=Math.max(1,scale)
      x=Math.max(w-w*scale,Math.min(0,w*.5-scale*(left+right)*.5))
      y=Math.max(free-h*scale,Math.min(0,free*.55-scale*keyboard.y))
    }else if(edit.open){
      y=Math.min(0,free-maxBase)
    }
    stage.style.transform=x||y||scale!==1?'translate3d('+x+'px,'+y+'px,0) scale('+scale+')':'none'
  }
  function setZoom(next){
    zoom=next
    closeup.setAttribute('aria-pressed',String(next))
    closeup.querySelector('span').textContent=next?'查看全景':'桌面特写'
    closeup.setAttribute('aria-label',next?'查看全景':'桌面特写')
    closeup.querySelector('path').setAttribute('d','m15 15 6 6M7 10h6'+(next?'':'m-3-3v6'))
    pan()
  }
  function drawControls(){
    const target=parts.get(focus)
    for(const tab of tabs.children){
      const slot=parts.get(tab.dataset.slot)
      tab.setAttribute('aria-pressed',String(slot.id===focus))
      tab.title=slot.name+' · '+(seated[slot.id]?.name||slot.choices.find(c=>c.id===(slot.id==='pad'?padChoice(slot):slot.active)).label)
    }
    choices.replaceChildren()
    function option(id,text,color,selected,choose){
      const b=document.createElement('button')
      b.dataset.variant=id;b.setAttribute('aria-pressed',String(selected))
      const dot=document.createElement('i');dot.style.background=color
      b.append(dot,document.createTextNode(text))
      b.addEventListener('click',()=>{
        choose();save();drawControls()
        ;[...choices.children].find(el=>el.dataset.variant===id)?.focus({preventScroll:true})
      })
      choices.append(b)
    }
    const s=seated[target.id]
    if(target.device&&s&&target.device!==s.id){
      const caption=document.createElement('span')
      caption.className='fixed-finish'
      caption.textContent=s.p.short+(s.id==='m800-pro'?' · '+M800.finish():s.p.template==='keyboard'?' · 无背光':' · 无灯光')
      choices.append(caption)
    }else{
      for(const opt of target.choices){
        const isPad=target.id==='pad'
        if(isPad&&seated.mouse?.id==='aj159-apex'&&opt.id==='none')continue
        option(opt.id,opt.label,opt.color,(isPad?padChoice(target):target.active)===opt.id,()=>{target.active=opt.id})
      }
      if(target.id===backlight.owner)option('rgb','RGB 背光','linear-gradient(115deg,#ff5172,#9175ff,#37e2ce)',rgb,()=>{rgb=!rgb})
    }
    if(target.device){
      const swap=document.createElement('button')
      swap.type='button';swap.textContent='更换设备';swap.dataset.variant='change'
      swap.onclick=()=>{edit.close();root.querySelector('#openLinks').click()}
      choices.append(swap)
    }
    if(edit.open)pan()
  }
  root.querySelector('#arrange').addEventListener('click',()=>{
    focus=seated.keyboard?'keyboard':seated.mouse?'mouse':'room'
    if(zoom)setZoom(false)
    drawControls();edit.showModal()
    tabs.querySelector('[aria-pressed=true]').focus({preventScroll:true})
    tabs.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'})
    pan()
  })
  root.querySelector('#closer').addEventListener('click',()=>setZoom(!zoom))
  edit.querySelector('#applySet').addEventListener('click',()=>edit.close())
  edit.querySelector('#restoreSet').addEventListener('click',()=>{
    for(const s of parts.values())s.active=s.initial
    rgb=true;save();drawControls()
  })
  edit.addEventListener('click',e=>{
    const r=edit.getBoundingClientRect()
    if(e.target===edit&&(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right))edit.close()
  })
  edit.addEventListener('close',pan)
  return {
    stage,
    prepare(view,k,m,e,project){
      charging.prepare(view,project)
      keyboard=k;mouse=m;edge=e
      if(currentView!==view){currentView=view;refresh()}
      pan()
    },
    ready:()=>Promise.all([prepared,charging.ready(),...Object.values(overflow).filter(img=>img.src).map(img=>img.decode())]).then(([ok])=>ok,()=>false),
    seats,refresh,
    shift(slot,old){
      const img=seatImage(slot.seat,slot),end=slot.end
      if(charging.holds(slot)||!old||!img||matchMedia('(prefers-reduced-motion: reduce)').matches)return
      const spin=slot.p.template==='keyboard'?(slot.seat==='left'?79:-79):0
      const sx=(spin?old.h:old.w)/end.w,sy=(spin?old.w:old.h)/end.h
      const transform='translate('+(old.x-end.x)+'px,'+(old.y-end.y)+'px) rotate('+spin+'deg) scale('+sx+','+sy+')'
      img.animate([{transform,opacity:1},{transform:'none',opacity:1}],{duration:620,easing:'cubic-bezier(.22,.68,.25,1)'})
    },
    exitZoom(){if(!zoom)return false;setZoom(false);return true},
    beforeMove(){
      charging.finish()
      const pause=edit.open||zoom
      if(edit.open)edit.close()
      setZoom(false)
      return pause?new Promise(resolve=>setTimeout(resolve,460)):Promise.resolve()
    }
  }
}
