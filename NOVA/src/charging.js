// AJ159 dock control. Charge is a visual state owned by the connected mouse.
function installCharging(root,stage,surface,layers){
  const id='aj159-apex',reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const button=document.createElement('button'),label=document.createElement('span')
  button.id='chargingDock';button.type='button';button.hidden=true
  button.append(label);stage.append(button)
  const still=new Image(),motion=document.createElement('canvas'),screen=document.createElement('canvas')
  still.alt='';still.draggable=false;still.className='dock-rest'
  motion.className='dock-path';screen.className='dock-lcd'
  for(const child of [still,motion,screen]){
    child.hidden=true;child.setAttribute('aria-hidden','true');surface.append(child)
  }
  const ctx=motion.getContext('2d'),display=screen.getContext('2d')
  const narrator=root.querySelector('#narration')
  let view,box,seat,owner,rest,track,atlas,pair=[],prepared=Promise.resolve(true)
  let value=0,target=0,raf=0,cell=-1,phase='absent'
  function layout(el,x,y,w,h){
    Object.assign(el.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'})
  }
  function fit(el,meta){
    const [x,y,w,h]=meta.box,frame=NOVA.scenes[view]
    layout(el,x/frame.width,y/frame.height,w/frame.width,h/frame.height)
  }
  // Map the LCD to the actual four projected glass corners. The glyph conveys
  // charging without presenting a synthetic battery level as a measurement.
  let timer
  function customFace(){
    clearTimeout(timer)
    if(!owner||screen.hidden||document.hidden)return
    illuminate(rest.lcd)
    const ms=ajTools.dockDelay
    if(ms)timer=setTimeout(customFace,ms)
  }
  window.addEventListener('nova-aj-dock',customFace)
  document.addEventListener('visibilitychange',customFace)
  function illuminate(points){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
    layout(screen,x,y,w,h)
    const c=display,W=screen.width=360,H=screen.height=180
    const [a,b,d,e]=points.map(([u,v])=>[(u-x)/w*W,(v-y)/h*H])
    if(ajTools.paintDock(c,[a,b,d,e]))return
    const point=(u,v)=>[0,1].map(i=>(a[i]*(1-u)+b[i]*u)*(1-v)+(e[i]*(1-u)+d[i]*u)*v)
    function polygon(color,coords){
      c.fillStyle=color;c.beginPath()
      coords.forEach(([u,v],i)=>c[i?'lineTo':'moveTo'](...point(u,v)))
      c.closePath();c.fill()
    }
    const panel=(l,t,r,b)=>[[l+.035,t],[r-.035,t],[r,t+.06],[r,b-.06],[r-.035,b],[l+.035,b],[l,b-.06],[l,t+.06]]
    polygon('#73ffe6',panel(0,0,1,1))
    const glow=c.createLinearGradient(0,0,W,H)
    glow.addColorStop(0,'#078c9f');glow.addColorStop(.5,'#063348');glow.addColorStop(1,'#008187')
    polygon(glow,panel(.018,.035,.982,.965))
    c.shadowColor='#2dfbd8';c.shadowBlur=17
    polygon('#edfff5',[[.27,.12],[.43,.12],[.32,.41],[.46,.41],[.19,.90],[.25,.56],[.12,.56]])
    for(let i=0;i<3;i++){
      const u=.51+i*.13
      polygon(['#8cffe3','#65ffd5','#26efbe'][i],[[u,.74],[u,.51-.13*i],[u+.087,.51-.13*i],[u+.087,.74]])
    }
  }
  function region(el,bounds,min){
    const r=box(bounds),w=Math.max(min,r.w),h=Math.max(min,r.h)
    Object.assign(el.style,{left:r.x-w/2+'px',top:r.y-h/2+'px',width:w+'px',height:h+'px'})
  }
  function hitArea(){
    const [l,t,r,b]=NOVA.plates[view][seat==='right'?'dock-right':'dock'].bounds
    const placed=value===1
    // Keep the dock face and the resting mouse separately reachable.
    region(button,[l,t+(placed?.38:0)*(b-t),r,b],placed?18:26)
    const p=owner.end
    if(placed)region(owner.b,rest.mouse,28)
    else if(p){
      const w=Math.max(44,p.w),h=Math.max(44,p.h)
      Object.assign(owner.b.style,{left:p.x-w/2+'px',top:p.y-h/2+'px',width:w+'px',height:h+'px'})
    }
  }
  function status(next){
    if(phase===next)return
    phase=next
    button.dataset.state=next
    button.setAttribute('aria-pressed',String(next==='charging'))
    const message=next==='charging'?'左键设置彩屏 · 右键取下':next==='idle'?'左键设置彩屏 · 右键放上充电':next==='docking'?'正在放上底座':'正在取下鼠标'
    label.textContent=message
    button.setAttribute('aria-label','黑爵 AJ159 APEX 磁吸底座，'+message)
    if(owner)owner.b.dataset.charging=String(next==='charging')
  }
  function paint(){
    if(!owner)return
    const moving=value>0&&value<1,placed=value===1
    for(const img of pair)img.hidden=value>0
    const starting=placed&&screen.hidden
    still.hidden=!placed;screen.hidden=!placed;motion.hidden=!moving
    if(starting&&ajTools.showDock)customFace()
    if(!placed)clearTimeout(timer)
    owner.b.classList.toggle('docking',moving)
    if(moving){
      const frame=Math.round(value*(track.count-1))
      if(frame!==cell){
        const w=motion.width,h=motion.height
        ctx.clearRect(0,0,w,h)
        ctx.drawImage(atlas,frame%track.columns*w,Math.floor(frame/track.columns)*h,w,h,0,0,w,h)
        cell=frame
      }
    }
    status(placed?'charging':moving?(target?'docking':'returning'):'idle')
    if(!moving&&owner.b.parentElement===stage)hitArea()
  }
  function finish(){
    cancelAnimationFrame(raf);raf=0
    value=target;paint()
  }
  function toggle(){
    if(!owner?.connected||root.dataset.scene!=='desk'||root.hasAttribute('aria-busy'))return
    target=1-target
    cancelAnimationFrame(raf)
    const begin=value,delta=target-begin,duration=Math.abs(delta)*840
    const announce=()=>{narrator.textContent=target?'黑爵鼠标已放上底座，正在模拟充电':'黑爵鼠标已取下，已放回鼠标垫'}
    if(reduce.matches||!duration||!atlas.naturalWidth||!still.naturalWidth){finish();announce();return}
    let start
    function draw(time){
      start??=time
      const t=Math.min(1,(time-start)/duration)
      if(t===1||reduce.matches){finish();announce();return}
      value=begin+t*delta;paint()
      raf=requestAnimationFrame(draw)
    }
    raf=requestAnimationFrame(draw)
  }
  function release(){
    clearTimeout(timer)
    cancelAnimationFrame(raf);raf=0
    for(const img of pair)img.hidden=false
    if(owner){
      owner.b.classList.remove('docking')
      delete owner.b.dataset.charging
    }
    button.hidden=screen.hidden=still.hidden=motion.hidden=true
    button.removeAttribute('data-state');button.removeAttribute('data-seat');button.removeAttribute('aria-pressed')
    phase='absent';owner=null;seat=null;value=target=0;pair=[];cell=-1
  }
  function assign(s){
    if(!s){if(owner)release();return}
    const next=s.seat==='right'?'right':'main'
    if(owner!==s||seat!==next||rest!==NOVA.docking[view]['parked-'+next]){
      const resume=owner===s&&target===1
      release()
      owner=s;seat=next
      pair=[layers[id+'-'+seat],layers[seat==='right'?'dock-right':'dock']]
      rest=NOVA.docking[view]['parked-'+seat];track=NOVA.docking[view]['motion-'+seat]
      still.src=NOVA.files[rest.uri];fit(still,rest)
      atlas=new Image();atlas.src=NOVA.files[track.uri]
      motion.width=track.box[2];motion.height=track.box[3];fit(motion,track)
      illuminate(rest.lcd)
      prepared=Promise.all([atlas.decode(),still.decode()]).then(()=>true,()=>false)
      value=target=Number(resume)
      button.hidden=false;button.dataset.seat=seat
    }
    paint()
  }
  root.addEventListener('contextmenu',e=>{
    if(!owner||root.dataset.scene!=='desk')return
    if(!button.contains(e.target)&&!(value>0&&owner.b.contains(e.target)))return
    e.preventDefault();toggle()
  })
  button.addEventListener('click',e=>{
    if(e.detail===0||e.pointerType==='touch'||e.pointerType==='pen')toggle()
    else if(owner?.connected&&!raf&&root.dataset.scene==='desk'&&!root.hasAttribute('aria-busy'))root.dispatchEvent(new Event('nova-edit-dock'))
  })
  button.addEventListener('keydown',e=>{
    if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();if(!e.repeat)toggle()}
  })
  return {
    prepare(v,project){
      view=v;box=project
      if(owner&&!owner.connected){
        // If a disconnect starts on the stand, the return flight starts there too.
        if(target)owner.end=box(NOVA.docking[v]['parked-'+seat].mouse)
        release()
      }
    },
    update(occupants){
      const s=[occupants.mouse,occupants.right].find(s=>s?.id===id&&s.connected)
      assign(s)
    },
    ready:()=>prepared,
    finish,
    holds:s=>s===owner&&target===1
  }
}
