// The board and the desk are drawn locally. One unit is one hole spacing.
function installWall(root,products){
  const room=root.querySelector('.room-wall'), hardware=root.querySelector('.retainers')
  const links=createDeviceLinks(products)
  const panel=installConnectionPanel(root,links)
  const mountButton=s=>{
    const p=s.p
    const b=document.createElement('button'),pic=new Image()
    b.className='mounted '+p.template
    b.dataset.id=s.id
    b.dataset.do='detail'
    b.setAttribute('aria-label','查看'+p.name+'，打开可视化前台或配置实验室')
    pic.alt=s.name;pic.draggable=false;pic.src=NOVA.files[p.assets.front]
    b.append(pic)
    const label=document.createElement('span')
    label.className='identify';label.textContent=s.name+'  ↗';label.setAttribute('aria-hidden','true')
    b.append(label);root.append(b)
    b.hidden=true
    return Object.assign(s,{b,t:Number(s.connected),amount:Number(s.connected),previous:s.seat})
  }
  const slots=links.list.map(mountButton)
  // A display-only hanger follows the pegboard camera. It never takes a hardware seat.
  const a7=DevicePacks.showcases.find(p=>p.studio==='mchose')
  const display=a7&&mountButton({p:a7,id:a7.id,name:a7.name,known:true,connected:false})
  const kb=slots.find(d=>d.p.template==='keyboard'), mouse=slots.find(d=>d.p.template==='mouse')
  const circle=(ctx,x,y,r,c)=>{ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=c;ctx.fill()}
  function rect(ctx,x,y,w,h,r,c){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=c;ctx.fill()
  }
  function grad(ctx,x0,y0,x1,y1,stops){
    const g=ctx.createLinearGradient(x0,y0,x1,y1)
    for(const [p,c] of stops)g.addColorStop(p,c)
    return g
  }
  function wash(ctx,x,y,rx,ry,c){
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00')
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  const finish=[[0,'#16191d'],[.09,'#6b7075'],[.21,'#d1d6d8'],[.32,'#f5f5ee'],[.39,'#b5b9b7'],[.53,'#5e6468'],[.66,'#21262b'],[.78,'#34393e'],[.9,'#81878a'],[1,'#232529']]
  const rubber=[[0,'#101114'],[.23,'#393c3e'],[.33,'#484b50'],[.52,'#292c2f'],[.95,'#0c0d0d'],[1,'#343637']]
  function screw(c,x,y,r,a=0){
    circle(c,x,y+r*.11,r*1.25,'#ffffff19')
    circle(c,x,y,r*1.18,'#07090cc4')
    circle(c,x,y,r,grad(c,x-r*.4,y-r,x+r*.4,y+r,[[0,'#c1c4c5'],[.36,'#67696a'],[.7,'#292a2b'],[1,'#6a7073']]))
    c.save();c.translate(x,y);c.rotate(a);c.beginPath()
    for(let i=0;i<6;i++){const t=i*Math.PI/3;c.lineTo(.48*r*Math.cos(t),.48*r*Math.sin(t))}
    c.closePath();c.fillStyle='#0f1012';c.fill();c.restore()
  }
  function noise(n){
    const tile=document.createElement('canvas')
    tile.width=tile.height=n
    const c=tile.getContext('2d'),im=c.createImageData(n,n),arr=im.data
    let seed=945178
    for(let i=0;i<arr.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      arr[i+2]=arr[i+1]=arr[i]=seed>>>24;arr[i+3]=255
    }
    c.putImageData(im,0,0)
    return tile
  }
  const grain=noise(257)
  const looks={
    ocean:['#23324b','#142032','#58b6ff72','#9c8dff63','#50cfff9a'],
    sunset:['#452e2c','#281e2b','#ffae5ea6','#eb6b6078','#ffa53d8e'],
    aurora:['#18323b','#13212c','#61f8c277','#6c70fb89','#58efccab']
  }
  try{root.dataset.finish=localStorage.getItem('nova.wall.finish')||'ocean'}
  catch{root.dataset.finish='ocean'}
  if(!Object.hasOwn(looks,root.dataset.finish)&&root.dataset.finish!=='classic')root.dataset.finish='ocean'
  function board(c,w,h,u,ox,oy,plain=false){
    c.fillStyle=grad(c,0,0,w*.1,h,[[0,'#42464a'],[.52,'#35393c'],[.76,'#24282b'],[1,'#101215']])
    c.fillRect(0,0,w,h)
    const look=looks[root.dataset.finish]
    if(look){
      c.fillStyle=grad(c,0,0,0,h,[[0,look[0]],[.64,look[1]],[1,'#090d13']])
      c.fillRect(0,0,w,h)
      wash(c,w*.32,h*.15,w*.6,h*.74,look[2])
      wash(c,w*.94,h*.41,w*.51,h*.73,look[3])
      wash(c,w*.48,h*.88,w*.54,h*.23,look[4])
      wash(c,w*.52,-h*.025,w*.55,h*.23,'#fffef788')
    }else{
      wash(c,w*.32,-h*.02,w*.56,h*1.02,'#cbd3cf60')
      wash(c,w*.82,h*.36,w*.36,h*.62,'#8d9fb841')
    }
    if(!plain)wash(c,w*.53,h*1.13,w*.84,h*.52,'#000000ce')
    const shade=grad(c,0,0,w,0,[[0,'#05060985'],[.14,'#05060917'],[.42,'#06070900'],[.78,'#05060908'],[1,'#0306097e']])
    c.fillStyle=shade;c.fillRect(0,0,w,h)
    c.save();c.globalAlpha=.087;c.globalCompositeOperation='overlay'
    c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,w,h);c.restore()
    if(plain)return
    perforate(c,w,h,u,ox,oy)
    c.fillStyle=grad(c,0,0,0,h,[[0,'#03050842'],[.11,'#0a0a0b00'],[.62,'#0b0b0d00'],[.8,'#06080b32'],[1,'#030507a6']])
    c.fillRect(0,0,w,h)
  }
  function perforate(c,w,h,u,ox,oy){
    for(let y=oy-u;y<h+u*.4;y+=u){
      for(let x=ox;x<w+u*.4;x+=u){
        const r=u*(root.dataset.finish==='classic'?.116:.091)
        circle(c,x+.05*r,y+.24*r,r*1.06,'#ffffff1c')
        circle(c,x,y,r*1.13,grad(c,x-.3*r,y-r,x+.3*r,y+r,[[0,'#000000a1'],[.42,'#00000063'],[.69,'#ffffff10'],[1,'#ffffff50']]))
        circle(c,x,y,r,grad(c,x-.42*r,y-r,x+.42*r,y+r,[[0,'#080a0bf8'],[.63,'#101214f5'],[.83,'#1e2124ed'],[1,'#383d42a8']]))
        circle(c,x-r*.08,y-r*.09,r*.83,'#050607a4')
      }
    }
  }
  function plaque(c,x,y,u){
    c.save();c.translate(x,y);c.scale(u,u)
    const width=4.68
    c.shadowColor='#000000ae';c.shadowBlur=.16*u;c.shadowOffsetY=.085*u
    rect(c,-.34,-.42,width,.92,.11,'#121416')
    c.shadowColor='transparent'
    rect(c,-.34,-.47,width,.92,.1,grad(c,0,-.47,0,.45,[[0,'#a5a8aa'],[.05,'#515356'],[.92,'#242528'],[1,'#090b0d']]))
    rect(c,-.315,-.435,width-.05,.856,.08,grad(c,-.3,-.42,width,.45,[[0,'#2e3033'],[.34,'#212326'],[1,'#191a1e']]))
    screw(c,0,0,.085,.1);screw(c,4,0,.085,.5)
    c.scale(.01,.01)
    c.font='900 56px "Segoe UI",Arial,sans-serif'
    c.letterSpacing='4px';c.textAlign='left'
    c.fillStyle='#07080a';c.fillText('NOVA',40,20)
    c.fillStyle='#dededb';c.fillText('NOVA',40,18)
    c.font='600 35px "Segoe UI",Arial,sans-serif'
    c.letterSpacing='5px';c.fillStyle='#afb2b3';c.fillText('GEAR',239,17)
    c.restore()
  }
  function desk(c,w,h,u,ratio,stacked){
    const x=w*(stacked?.66:.717),y=h*(stacked?.814:.80),m=(h-y)/(x-w*(stacked?.018:.18)),n=(h-y)*.75/(w-x)
    const top=Math.floor((y-2)*ratio),W=c.canvas.width,H=c.canvas.height-top
    const tile=document.createElement('canvas');tile.width=W;tile.height=H
    const ctx=tile.getContext('2d'),im=ctx.createImageData(W,H),out=im.data
    const rand=new Float32Array(65536)
    let seed=63889
    for(let i=0;i<65536;i++){seed=(Math.imul(seed,16807)+13)>>>0;rand[i]=seed/4294967296-.5}
    function line(a){
      const i=Math.floor(a),t=a-i
      return rand[i&65535]*(1-t)+rand[(i+1)&65535]*t
    }
    let i=0
    const k=37/u,ys=h-y
    for(let j=0;j<H;j++){
      const dy=(j+top)/ratio-y
      for(let a=0;a<W;a++,i+=4){
        const dx=a/ratio-x
        if(dy<Math.max(-m*dx,n*dx)-3)continue
        const length=(dx-dy/n)*k
        const v=(dy+m*dx)/(1+.33*dy/ys)*k
        const curl=Math.sin(v*.16+length*.006)*.52+Math.sin(v*.043-length*.011)*.35+line(.0023*length+v*.015)*2.1
        const t=v+curl
        const layers=line(t*1.43)*8+line(t*.36)*5+line(t*.119)*4+line(t*3.21)*5
        const sheen=Math.exp(-(((a/W-.55)*2.3)**2+(dy/ys*.72)**2))
        const flecks=rand[(Math.imul(a+631,j+12341)^(i>>2))&65535]
        const val=8.5+sheen*24+6*(1-dy/ys)+layers*(.7+sheen*.68)+flecks*6
        out[i]=val*.96;out[i+1]=val;out[i+2]=val*1.06;out[i+3]=255
      }
    }
    ctx.putImageData(im,0,0)
    const d=u*.38
    function shape(offset){
      c.beginPath();c.moveTo(-30,y+m*(x+30)+offset);c.lineTo(x-d,y+m*d+offset)
      c.quadraticCurveTo(x,y+offset,x+d,y+n*d+offset);c.lineTo(w+30,y+n*(w-x+30)+offset)
      c.lineTo(w+30,h+30);c.lineTo(-30,h+30);c.closePath()
    }
    shape(0);c.save();c.shadowBlur=1.08*u;c.shadowColor='#000000bf';c.shadowOffsetY=-u*.08
    c.fillStyle='#0d0d0f';c.fill();c.restore()
    shape(0);c.save();c.clip();c.drawImage(tile,0,top/ratio,W/ratio,H/ratio)
    const edge=grad(c,0,0,w,0,[[0,'#b8bdc64a'],[.57,'#e6eef992'],[.712,'#f7f8fa69'],[.73,'#c5c7cf27'],[1,'#c6dbeb29']])
    shape(.1);c.lineWidth=Math.max(1,u*.077);c.strokeStyle=edge;c.stroke()
    shape(1.5);c.lineWidth=Math.max(.6,u*.031);c.strokeStyle='#f5f6f851';c.stroke()
    c.restore()
  }
  // Round steel stock, with a narrow specular band and a much darker underside.
  function rod(c,x,y,X,Y,width,material=finish){
    const dx=X-x,dy=Y-y
    c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx))
    c.strokeStyle=grad(c,0,-width/2,0,width/2,dy>dx?material.map(([a,b])=>[1-a,b]):material)
    c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(0,0);c.lineTo(Math.hypot(dx,dy),0);c.stroke()
    c.restore()
  }
  function lug(c,x,y,u){
    c.save();c.translate(x,y);c.scale(u,u)
    rect(c,-.42,-.25,.88,.69,.105,'#08090b7e')
    rect(c,-.43,-.29,.86,.65,.09,grad(c,0,-.29,0,.36,finish))
    rect(c,-.395,-.23,.79,.5,.07,grad(c,-.43,0,.43,0,[[0,'#484c4e'],[.17,'#96989c'],[.9,'#656a6f'],[1,'#393c3e']]))
    screw(c,0,0,.118,.37)
    c.restore()
  }
  function spare(c,x,y,u){
    c.save();c.translate(x,y);c.scale(u,u)
    c.save();c.shadowColor='#000e';c.shadowBlur=u*.19;c.shadowOffsetY=u*.22;c.shadowOffsetX=u*.13
    rod(c,-.5,0,.5,0,.135)
    rod(c,0,0,-.44,1.04,.122)
    c.restore()
    for(const s of [-1,1]){
      circle(c,s*.5,0,.115,'#090a0d')
      rod(c,s*.5,.01,s*.37,.11,.116)
    }
    rod(c,-.4,.115,.4,.115,.128)
    lug(c,0,.16,.85)
    rod(c,.04,.29,-.46,1.03,.135)
    rod(c,-.45,1.035,-.61,.99,.132)
    rod(c,-.61,.99,-.73,.64,.131)
    circle(c,-.73,.64,.079,'#34383b')
    circle(c,-.738,.626,.058,'#bdc1c5')
    circle(c,-.754,.613,.027,'white')
    c.restore()
  }
  function retain(c,x,y,u,side,small){
    c.save();c.translate(x,y);c.scale(u,u)
    const sign=side===1?-1:1
    const rise=small?.28:.32,toe=small?.34:.31,shift=sign*.22
    c.save();c.shadowColor='#000b';c.shadowOffsetX=u*.081;c.shadowOffsetY=u*.106;c.shadowBlur=u*.058
    rod(c,0,.035,shift,toe,.16)
    rod(c,shift,toe,shift,-rise,.145);c.restore()
    rod(c,0,.03,shift,toe,.15)
    rod(c,shift,toe,shift+sign*.08,toe-.07,.155)
    rod(c,shift+sign*.08,toe-.07,shift+sign*.08,-rise,.152)
    rod(c,shift+sign*.08,-.028,shift+sign*.08,-rise,.185,rubber)
    rod(c,shift+sign*.08,-rise+.025,shift+sign*.08,-rise,.194)
    c.restore()
  }
  // Both walls use the same rear bracket and front lip, on opposite sides of the product.
  function bracket(c,f,xx,y0,bot,u,side,isMouse){
    if(!isMouse){
      c.save();c.shadowBlur=.25*u;c.shadowOffsetX=u*.082;c.shadowOffsetY=u*.1;c.shadowColor='#000b'
      rect(c,xx-.166*u,y0,u*.332,bot-y0,.08*u,grad(c,xx-.166*u,0,xx+.166*u,0,[[0,'#222326'],[.09,'#777a7e'],[.16,'#44474b'],[.86,'#34363a'],[.92,'#1c1e23'],[1,'#4d5155']]))
      c.restore()
      lug(c,xx,y0,u)
      rect(c,xx-.11*u,y0+.65*u,.22*u,.53*u,.076*u,'#15171a')
      rect(c,xx-.11*u,bot-1.1*u,.22*u,.53*u,.076*u,'#15171a')
    }
    rod(c,xx,bot-u*.88,xx,bot+.13*u,.21*u)
    lug(c,xx,bot-.134*u,.97*u)
    retain(f,xx,bot,u,side,isMouse)
  }
  const silhouette=installPersonalWall(root.querySelector('#myWall'),{board,perforate,plaque,desk,bracket,spare})
  // The two views share one timeline. A seat is a projected GLB bounding box.
  const peg=root.querySelector('.peg'),station=root.querySelector('.workstation')
  const interior=station.querySelector('.interior')
  const decor=installStation(root)
  const gear=installLinkedGear(root,decor.stage,links,place,silhouette)
  const button=root.querySelector('#goDesk'),add=root.querySelector('#addGear')
  const live=root.querySelector('#narration')
  const motionPreference=matchMedia('(prefers-reduced-motion: reduce)')
  let destination=0,cam=0,revision=0,animation=0,deadline=0
  const lerp=(a,b,t)=>a+(b-a)*t
  const smooth=(a,b,t)=>{
    const f=Math.min(1,Math.max(0,(t-a)/(b-a)))
    return f*f*(3-2*f)
  }
  function place(el,x,y,w,h){
    Object.assign(el.style,{left:(x-w/2)+'px',top:(y-h/2)+'px',width:w+'px',height:h+'px'})
  }
  function prepare(w,h){
    const wide=w/h>=1.42, view=wide?'wide':'portrait',set=NOVA.scenes[view]
    const sides=NOVA.sides[view]
    const ratio=set.width/set.height
    const W=wide?Math.min(w*1.46,Math.max(w,h*ratio)):w
    const H=W/ratio,x=(w-W)*.5,y=(h-H)*.5
    place(interior,w/2,h/2,W,H)
    const backdrop=interior.querySelector('[data-module=room]')
    backdrop.style.transform=H<h?'scaleY('+(h/H)+')':''
    function box([l,t,r,b]){
      return {x:x+W*(l+r)/2,y:y+H*(t+b)/2,w:W*(r-l),h:H*(b-t)}
    }
    for(const s of slots){
      const seat=s.seat||s.previous
      s.track=wide?s.p.transition:s.p.transition.portrait
      s.uri=s.p.assets[wide?'atlas':'portraitAtlas']
      s.end=box(NOVA.plates[view][s.id+'-'+seat]?.bounds||sides[seat]?.[s.p.template].bounds||set.bounds[s.id])
      s.left=seat==='left'&&s.p.template==='keyboard'
    }
    const primary=kind=>slots.find(s=>s.seat===kind)
    const apex=slots.find(s=>s.id==='aj159-apex'&&s.connected)
    const edge=apex&&box(NOVA.plates[view][apex.seat==='right'?'pad-right':'dock'].bounds)
    const keyboard=primary('keyboard')?.end||box(set.bounds[kb.id])
    const pointer=primary('mouse')?.end||box(set.bounds[mouse.id])
    decor.prepare(view,keyboard,pointer,edge,box)
    gear.prepare(view,box,keyboard,pointer)
  }
  function paint(){
    const occupied={}
    for(const s of slots){
      const position=s.seat||s.previous
      if(position&&(!occupied[position]||s.connected))occupied[position]=s
    }
    decor.seats(occupied)
  }
  function camera(t){
    const down=smooth(.11,.70,t),arrive=smooth(.215,.825,t)
    const a=smooth(.20,.565,t),b=smooth(.305,.64,t)
    peg.style.transform=t===0?'none':'translateY('+(-34*down)+'%) scale('+(1+down*.36)+')'
    station.style.transform=t===1?'none':'translateY('+(31*(1-arrive))+'%) scale('+(1+(1-arrive)*.33)+')'
    // Overscan keeps both surfaces full bleed even through the whip pan.
    const defocus=5.5*Math.sin(Math.PI*smooth(.135,.68,t))
    peg.style.filter=station.style.filter=defocus<.1?'none':'blur('+defocus.toFixed(2)+'px)'
    peg.style.opacity=1-b;station.style.opacity=a
    peg.style.visibility=b===1?'hidden':'visible'
    station.style.visibility=a===0?'hidden':'visible'
  }
  function park(s,on){
    const {b}=s
    s.actor?.remove();s.actor=null
    b.hidden=!s.known
    if(!s.known)return
    const pos=on?s.end:s.start,parent=on?decor.stage:peg
    if(b.parentElement!==parent)parent.append(b)
    const min=on?44:0
    place(b,pos.x,pos.y,Math.max(min,pos.w),Math.max(min,pos.h))
    b.dataset.location=on?'desk':'wall'
    b.dataset.seat=on?s.seat||s.previous:''
    b.classList.toggle('on-desk',on)
    b.setAttribute('aria-label',s.name+(on?'，桌面':'，墙上')+'，打开展示页')
  }
  // On a partial return, land in a small pegboard preview and keep the
  // rest of the desk in view. The last departure lands on the full wall.
  const note=root.querySelector('#returnNote'),tile=note.querySelector('.return-stage')
  const locate=note.querySelector('#locateReturn'),undo=note.querySelector('#undoReturn')
  let notice=null,timer=0,landing=null
  function dismiss(){
    clearTimeout(timer);notice=null;landing=null;note.hidden=true
  }
  function showReturn(changes,desk){
    const gone=changes.filter(e=>e.leave&&e.reason!=='catalog')
    if(!gone.length)return
    dismiss()
    const first=gone[0],single=gone.length===1,manual=first.reason==='manual'
    const moved=changes.filter(e=>e.from&&e.from!==e.to&&['keyboard','mouse'].includes(e.to))
    const who=single?first.slot.p.short:gone.length+' 件设备'
    const reason=manual?'手动断开':first.reason==='mapping'?'匹配已更改':links.live?'连接已断开':'模拟掉线'
    const detail=moved.length===1?moved[0].slot.p.short+' 已移至主位':
      links.count?'桌上还剩 '+links.count+' 件':'桌面已清空'
    notice={slots:gone.map(e=>e.slot),manual}
    note.querySelector('img').src=first.slot.p.pack?first.slot.p.preview:NOVA.files[first.slot.p.assets.front]
    note.querySelector('strong').textContent=who+' 已回到装备墙'
    note.querySelector('small').textContent=reason+' · '+detail
    note.dataset.desk=String(!!desk)
    note.dataset.reason=first.reason
    locate.hidden=!desk;undo.hidden=!manual;undo.disabled=!links.canUndo()
    note.hidden=false;note.inert=true;note.classList.add('landing')
    if(desk){
      const r=tile.getBoundingClientRect()
      landing={x:r.left+r.width/2,y:r.top+r.height/2,w:r.width-10,h:r.height-10}
    }
  }
  function finishReturn(){
    if(!notice)return
    note.inert=false;note.classList.remove('landing');landing=null
    note.dataset.desk=String(!!cam);locate.hidden=!cam
    undo.disabled=!links.canUndo()
    if(!cam&&!motionPreference.matches){
      for(const s of notice.slots){
        const b=s.b||root.querySelector('#myWall .pk-tile[data-id="'+s.id+'"] .pk-object')
        b?.animate([
        {outline:'2px solid transparent',outlineOffset:'2px'},
        {outline:'2px solid #acdacaaf',outlineOffset:'6px',offset:.28},
        {outline:'2px solid transparent',outlineOffset:'12px'}
        ],{duration:1100})
      }
    }
    clearTimeout(timer)
    timer=setTimeout(dismiss,notice.manual?8000:5600)
  }
  note.querySelector('#closeReturn').onclick=dismiss
  undo.onclick=()=>{if(links.canUndo())links.undoReturn()}
  locate.onclick=()=>{
    clearTimeout(timer);note.inert=true;note.classList.add('landing')
    play(0)
  }
  function settle(){
    clearTimeout(deadline)
    cam=destination
    camera(cam)
    for(const s of slots){
      s.t=s.amount=Number(s.connected);s.previous=s.seat
      park(s,s.connected);s.b.disabled=false
    }
    paint()
    root.dataset.scene=cam?'desk':'wall'
    gear.draw()
    const name=cam?'电脑桌':'装备墙'
    root.setAttribute('aria-label','NOVA '+name+'，点击设备打开产品展示')
    if(!document.querySelector('dialog[open]'))document.title=name+' · NOVA GEAR'
    live.textContent=name+'。桌上 '+links.count+' 件，装备墙 '+(links.list.filter(s=>s.known&&!s.connected).length+Number(!!display))+' 件'
    const empty=!links.live&&!links.count
    button.querySelector('span').textContent=cam?'返回装备墙':empty?'鹦鹉螺与黑爵上桌':'查看电脑桌'
    button.title=cam?'查看装备墙，保持全部连接':empty?'模拟连接鹦鹉螺 980 和黑爵 AJ159 APEX':'仅切换场景'
    button.disabled=false
    const missing=slots.find(s=>!s.connected)
    add.hidden=!cam||links.live||!missing
    if(!add.hidden)add.textContent='＋ '+missing.p.short
    panel.refresh()
    root.removeAttribute('aria-busy')
    finishReturn()
  }
  function actorFor(s){
    if(s.actor)return s.actor
    const a=s.track,canvas=document.createElement('canvas')
    canvas.width=a.width;canvas.height=a.height;canvas.className='in-flight'
    canvas.setAttribute('aria-hidden','true')
    root.append(canvas);s.actor=canvas
    s.ctx=canvas.getContext('2d');s.index=-1
    return canvas
  }
  function fly(s,swap,wallOnly){
    const {t,start,end,atlas}=s,isMouse=s.p.template==='mouse'
    const a=s.track,canvas=actorFor(s)
    const pitch=smooth(.12,.94,t),slide=smooth(.14,.945,t)
    const lift=Math.sin(Math.PI*smooth(0,.919,t))
    const rise=smooth(.0,.22,t)*(1-smooth(.26,.89,t))
    const w=root.clientWidth,h=root.clientHeight
    const dest=swap&&landing&&!s.connected?landing:null
    const shrink=dest?Math.min(dest.w/start.w,dest.h/start.h):1
    const scale=lerp(shrink*start.w/a.startWidth,(s.left?end.h:end.w)/a.endWidth,slide)*(1+rise*.078)
    const originY=dest?dest.y:swap?-start.h*.65:start.y-peg.scrollTop
    const stacked=root.classList.contains('portrait')&&!swap
    const arc=stacked?smooth(.095,.54,t)*(1-smooth(.55,.94,t)):0
    const bend=stacked?(isMouse?.257:-.057)*arc*w:(isMouse?1:-1)*Math.min(42,w*.052)*lift
    const x=lerp(dest?dest.x:start.x,end.x,slide)+bend
    const y=lerp(originY,wallOnly?h+start.h:end.y,slide)-Math.min(start.h*.195,h*.082)*rise+(isMouse?.081:-.044)*h*arc
    const index=Math.round(pitch*(a.count-1))
    if(index!==s.index){
      s.index=index
      s.ctx.clearRect(0,0,a.width,a.height)
      s.ctx.drawImage(atlas,(index%a.columns)*a.width,Math.floor(index/a.columns)*a.height,a.width,a.height,0,0,a.width,a.height)
    }
    const land=smooth(.916,.95,t)
    canvas.style.transform=s.left?'rotate('+(-81*smooth(.32,.95,t))+'deg)':'none'
    const high=s.left?1:lerp(1,end.h/(end.w*a.deskRatio),smooth(.70,.97,t))
    place(canvas,x,y,scale*a.width,scale*a.height*high)
    const replaced=slots.some(other=>other!==s&&s.previous&&other.seat===s.previous)
    canvas.style.opacity=(replaced?1:1-smooth(.929,.997,t))*(dest?smooth(0,.09,t):1)
    const shade=smooth(.56,.955,t)
    canvas.style.filter='brightness('+(1+(isMouse?-.31:.046)*shade)+') drop-shadow(4px '+(5+23*lift)+'px '+(3+16*lift)+'px #000a)'
    return land
  }
  function play(to,changes=[]){
    const interrupted=root.hasAttribute('aria-busy')
    cancelAnimationFrame(animation)
    clearTimeout(deadline)
    const rev=++revision,from=cam
    destination=to
    gear.mark(changes)
    const moves=changes.filter(e=>e.enter||e.leave)
    const arrival=moves.some(e=>e.enter)
    if(moves.some(e=>e.leave))showReturn(changes,to)
    else if(changes.length)dismiss()
    const moving=slots.filter(s=>s.t!==Number(s.connected))
    const shifted=changes.filter(e=>!e.slot.p.pack&&e.from&&e.to&&e.from!==e.to).map(e=>[e.slot,e.slot.end])
    // An Electron view can be 0 by 0 at startup and gain its bounds just
    // before the first Windows snapshot, ahead of the resize callback.
    if(!lastSize||changes.some(e=>e.added))frame(true)
    prepare(root.clientWidth,root.clientHeight)
    const ready=decor.beforeMove()
    if(document.hidden||motionPreference.matches||(!moving.length&&from===to)){
      settle()
      if(cam&&!document.hidden&&!motionPreference.matches)for(const [s,old] of shifted)decor.shift(s,old)
      return
    }
    // Show the newly connected unit on its own hooks first, even when already at the desk.
    const intro=arrival&&from>.05&&!interrupted?Math.round(660*from):0
    const swap=!intro&&from===1&&to===1
    const wallOnly=from===0&&to===0
    root.dataset.scene='moving';root.setAttribute('aria-busy','true')
    button.disabled=true
    for(const s of slots){
      s.b.disabled=true
      if(!moving.includes(s)){
        s.t=s.amount=Number(s.connected);park(s,s.connected)
      }else{
        s.origin=s.t
        if(s.origin===0||s.origin===1)park(s,s.origin===1)
        s.b.dataset.location='moving'
        if(s.loaded!==s.uri){
          s.atlas=new Image();s.atlas.src=NOVA.files[s.uri];s.loaded=s.uri
        }
      }
    }
    paint()
    const target=slots.map(s=>Number(s.connected))
    const length=Math.max(.18,Math.abs(to-(intro?0:from)),...slots.map((s,i)=>Math.abs(target[i]-s.t)))
    const duration=(!moving.length?790:swap||wallOnly?1020:1960)*length
    // A minimized WebContentsView can still report "visible" while animation
    // frames or atlas decoding are suspended. Never let a stale move win.
    deadline=setTimeout(()=>{
      if(rev!==revision)return
      cancelAnimationFrame(animation);revision++;settle()
    },intro+duration+1400)
    let then
    function render(now){
      if(rev!==revision)return
      then??=now
      const elapsed=now-then
      if(elapsed<intro){
        cam=lerp(from,0,elapsed/intro)
        camera(cam);animation=requestAnimationFrame(render);return
      }
      const progress=Math.min(1,(elapsed-intro)/duration)
      if(progress>=1||motionPreference.matches){animation=0;settle();return}
      cam=lerp(intro?0:from,to,progress)
      camera(cam)
      for(const [i,s] of slots.entries()){
        if(!moving.includes(s))continue
        s.b.hidden=true
        const leading=root.classList.contains('portrait')?'mouse':'keyboard'
        const delay=moving.length>1&&((s.p.template!==leading)===Boolean(to))?.065:0
        const f=Math.min(1,Math.max(0,(progress-delay)/(moving.length>1?.935:1)))
        s.t=lerp(s.origin,target[i],f)
        s.amount=fly(s,swap,wallOnly)
      }
      paint()
      animation=requestAnimationFrame(render)
    }
    Promise.all([decor.ready(),ready,...moving.map(s=>s.atlas.decode())]).then(([ok])=>{
      if(rev===revision){
        if(ok){
          if(swap)for(const [s,old] of shifted)decor.shift(s,old)
          animation=requestAnimationFrame(render)
        }
        else settle()
      }
    }).catch(()=>{if(rev===revision)settle()})
  }
  // Hidden windows can stop issuing animation frames while USB polling
  // continues. Commit the logical destination before waiting for focus.
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&root.hasAttribute('aria-busy')){
      cancelAnimationFrame(animation);revision++;settle()
    }
  })
  function change(changes){
    if(notice&&notice.slots.some(s=>s.connected||notice.manual&&links.live&&!s.paused))dismiss()
    for(const e of changes)if(e.from)e.slot.previous=e.from
    const entering=changes.some(e=>e.enter)
    const leaving=changes.some(e=>e.leave)
    const promoted=changes.some(e=>e.from&&e.to&&e.from!==e.to)
    if(!root.clientWidth||!root.clientHeight){
      if(entering)destination=1
      else if(leaving&&!links.count)destination=0
      lastSize=''
    }else if(entering||leaving||promoted||changes.some(e=>e.added)){
      if(entering){
        panel.close()
        root.dispatchEvent(new CustomEvent('devicearrival'))
      }
      play(entering?1:leaving&&!links.count?0:destination,changes)
    }
    panel.refresh()
    for(const {slot:s} of changes){
      const detail={id:s.id,connected:s.connected,seat:s.seat}
      root.dispatchEvent(new CustomEvent('placementchange',{detail}))
    }
  }
  button.addEventListener('click',()=>{
    if(!cam&&!links.count&&!links.live)links.both()
    else play(cam?0:1)
  })
  add.addEventListener('click',()=>{
    const missing=slots.find(s=>!s.connected)
    if(missing)links.setConnected(missing.id,true)
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.repeat&&!document.querySelector('dialog[open]')&&root.dataset.scene==='desk'){
      e.preventDefault();if(!decor.exitZoom())play(0)
    }
  })
  let lastSize="" 
  function frame(layoutOnly=false){
    const w=root.clientWidth,viewport=root.clientHeight
    if(!w||!viewport)return
    const stacked=w/viewport<.84||w<730
    const h=Math.max(viewport,Math.round(Math.min(stacked?2.04*w:.62*w,stacked?1760:1100)))
    // The board can extend below the fold. Keep the workstation and the camera viewport-sized.
    for(const canvas of [room,hardware])canvas.style.height=h+'px'
    peg.classList.toggle('can-scroll',h>viewport+1)
    peg.tabIndex=h>viewport+1?0:-1
    let res=Math.min(Math.max(devicePixelRatio,1.55),2.5,3400/w,2880/h)
    const size=[w,h,viewport,res,stacked].join("/")
    if(size===lastSize)return
    lastSize=size
    if(!layoutOnly){cancelAnimationFrame(animation);revision++}
    if(!layoutOnly)prepare(w,viewport)
    const u=stacked?Math.min(w/20.75,h/45):Math.min(w/34.4,h/25.5)
    const kx=stacked?w/2:w/2-5.55*u,ky=h*(stacked?.196:.277)
    const mx=stacked?kx-(display?7.5:6)*u:kx+13*u,my=stacked?ky+Math.round(h*.475/u)*u:ky
    const ox=kx%u,oy=ky%u
    function setPlane(canvas){
      canvas.width=Math.round(w*res);canvas.height=Math.round(h*res)
      const ctx=canvas.getContext('2d');ctx.setTransform(res,0,0,res,0,0);return ctx
    }
    const c=setPlane(room),f=setPlane(hardware)
    board(c,w,h,u,ox,oy)
    let top=oy+Math.round((Math.min(2.1*u,.089*h)-oy)/u)*u
    if(top+u*1.31>=ky-3.9*u&&top>1.65*u)top-=u
    const left=ox+Math.round((Math.max(1.5*u,w*.058)-ox)/u)*u
    if(w>=850)plaque(c,left,top,u)
    if(w>=850&&root.dataset.finish==='classic')for(let p=0;p<2;p++){
      const x=ox+(Math.round((w-Math.max(w*.078,2.4*u)-ox)/u)-2*p-.5)*u
      spare(c,x,top,u)
    }
    function put(slot,x,y,width,isMouse){
      if(!slot)return
      const height=width*(slot.p.frontRatio||(isMouse?1434/854:1086/2400))
      slot.start={x,y,w:width,h:height}
      const {b}=slot,t=y-height/2
      b.style.setProperty('--u',u+'px')
      const pair=isMouse?(slot.id!=='basilisk-x'?[-.92,.92]:[-.63,1.17]):[-5,5]
      for(const off of pair){
        const xx=x+off*u
        const y0=y-Math.round(height*.5/u)*u
        const bot=t+height-(isMouse?.113*u:0)
        bracket(c,f,xx,y0,bot,u,Math.sign(off),isMouse)
      }
    }
    put(kb,kx,ky,u*17.18,false)
    put(mouse,mx,my,u*(stacked?(display?4.18:4.65):4.18),true)
    const offset=Math.round(h*(stacked?.229:.35)/u)*u
    for(const s of slots.slice(2)){
      const small=s.p.template==='mouse'
      if(!small)put(s,kx,ky+offset,u*s.p.wallWidth,false)
      else if(stacked)put(s,mx+(s.id==='m800-pro'?2:1)*(display?5:6)*u,my,u*s.p.wallWidth,true)
      else if(s.id==='m800-pro')put(s,mx+5.5*u,ky+(display?0:offset/2),u*s.p.wallWidth,true)
      else put(s,mx,my+offset,u*s.p.wallWidth,true)
    }
    if(display){
      put(display,mx+(stacked?15:5.5)*u,stacked?my:my+offset,u*display.p.wallWidth,true)
      park(display,false)
    }
    desk(c,w,h,u,res,stacked)
    root.classList.toggle('portrait',stacked)
    if(!layoutOnly)settle()
  }
  frame()
  installShowroom(root,board,()=>{
    lastSize=''
    frame(true)
    const personal=root.querySelector('#myWall')
    personal.dispatchEvent(new Event('nova-hang'))
  })
  root.addEventListener('nova-m800-finish',()=>{
    const s=links.byId.get('m800-pro')
    s.b.querySelector('img').src=NOVA.files[s.p.assets.front]
    decor.refresh()
    prepare(root.clientWidth,root.clientHeight)
    paint()
  })
  let raf=0
  const watch=new ResizeObserver(()=>{
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;frame()})
  })
  watch.observe(root)
  links.listen(change,()=>{
    panel.refresh()
    if(notice)undo.disabled=!links.canUndo()
  })
  return Object.freeze({
    live:links.live,setConnected:links.setConnected,isConnected:id=>links.byId.get(id)?.connected??false,
    disconnect:id=>typeof id==='string'&&links.withdraw(id),resume:links.resume,
    sync(catalog,replace){
      links.sync(catalog,replace)
      if(notice&&notice.slots.some(s=>links.byId.get(s.id)!==s))dismiss()
      if(root.clientWidth&&root.clientHeight&&!root.hasAttribute('aria-busy')){
        if(!lastSize)frame()
        else{
          prepare(root.clientWidth,root.clientHeight)
          gear.draw()
        }
      }
      panel.refresh()
    },
    snapshot:links.snapshot,primary:links.primary,manage:panel.open,
    showWall:()=>play(0),showDesk:()=>play(1),clear:links.clear
  })
}
