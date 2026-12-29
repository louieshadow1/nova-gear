// Personal pegboard. The same steelwork is drawn behind and in front of each device.
// Units in the layout are hole pitches, independent of image resolution and devicePixelRatio.
function installPersonalWall(wall,{board,perforate,plaque,desk,bracket,spare}){
  const bar=document.querySelector('#wallBar')
  // Touchpads, touchscreens and the wheel use native scrolling. Mouse dragging is optional.
  const root=wall.parentElement
  let grab=null,ignore=null
  root.addEventListener('pointerdown',e=>{
    ignore=null
    if(e.pointerType!=='mouse'||e.button!==0||grab||!e.isPrimary)return
    const area=e.target.closest('.pk-wrap,.peg')
    if(!area||area.scrollHeight<=area.clientHeight+1)return
    const button=e.target.closest('button')
    if(button&&!button.matches('.pk-face,.mounted'))return
    grab={area,id:e.pointerId,y:e.clientY,start:area.scrollTop,active:false}
  })
  root.addEventListener('pointermove',e=>{
    if(!grab||e.pointerId!==grab.id)return
    const dy=e.clientY-grab.y
    if(!grab.active&&Math.abs(dy)<7)return
    if(!e.buttons){release(e);return}
    if(!grab.active){
      grab.active=true;grab.area.setPointerCapture(e.pointerId);grab.area.classList.add('pk-grab')
    }
    grab.area.scrollTop=grab.start-dy
  })
  function release(e){
    if(!grab||e.pointerId!==undefined&&e.pointerId!==grab.id)return
    if(grab.active){
      grab.area.classList.remove('pk-grab')
      ignore=grab.area;setTimeout(()=>ignore=null,0)
    }
    grab=null
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])window.addEventListener(type,release)
  root.addEventListener('click',e=>{
    if(ignore&&ignore.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();ignore=null}
  },true)
  const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
  const bounds=new WeakMap()
  function silhouette(img,kind){
    if(!img.naturalWidth)return {x:0,y:0,w:1,h:1,aspect:kind==='keyboard'?2.4:kind==='mouse'?.54:1}
    if(bounds.get(img)?.uri===img.src)return bounds.get(img)
    const W=img.naturalWidth,H=img.naturalHeight,scale=Math.min(1,512/Math.max(W,H))
    const canvas=document.createElement('canvas'),w=canvas.width=Math.max(1,Math.round(W*scale)),h=canvas.height=Math.max(1,Math.round(H*scale))
    let left=w,top=h,right=-1,bottom=-1
    try{
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(img,0,0,w,h)
      const data=ctx.getImageData(0,0,w,h).data
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[4*(w*y+x)+3]>80){
        left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
      }
    }catch{}
    if(right<=left||bottom<=top){left=top=0;right=w-1;bottom=h-1}
    const box={x:left/w,y:top/h,w:(right-left+1)/w,h:(bottom-top+1)/h}
    box.aspect=box.w*W/(box.h*H)
    box.uri=img.src
    bounds.set(img,box)
    return box
  }
  function plane(canvas,w,h,k,base=false){
    canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k))
    const c=canvas.getContext('2d',{alpha:!base})
    c.setTransform(k,0,0,k,0,0)
    return c
  }
  function measure(tile){
    const kind=tile.dataset.kind,img=tile.querySelector('img')
    const box=silhouette(img,kind),r=box.aspect
    const wide=kind==='keyboard'||kind==='monitor'||kind==='pad'||(kind!=='mouse'&&r>1.55)
    const max=wide?18.6:kind==='mouse'?4.85:9.5
    const w=Math.min(max,7.65*r),h=w/r
    return {tile,img,box,w,h,kind,wide,span:wide?20:kind==='mouse'?6:11}
  }
  function rowsFor(items,portrait){
    const keyboards=items.filter(t=>t.kind==='keyboard'),mice=items.filter(t=>t.kind==='mouse')
    if(keyboards.length&&items.length===keyboards.length+mice.length){
      // Preserve category order. One keyboard and two mice use the original 32-hole run.
      const rows=[]
      if(portrait){
        for(const k of keyboards)rows.push([k])
      }else{
        for(const k of keyboards)rows.push([k,...mice.splice(0,2)])
      }
      while(mice.length)rows.push(mice.splice(0,portrait?(mice.length===4?2:3):5))
      return rows
    }
    const list=items
    const rows=[],limit=portrait?20:32
    let row=[],used=0
    for(const it of list){
      if(used+it.span>limit){rows.push(row);used=0;row=[]}
      row.push(it);used+=it.span
    }
    if(row.length)rows.push(row)
    return rows
  }
  function hang(it,x,y,u,dpr){
    const {tile,img,box,kind}=it
    const w=it.w*u,h=it.h*u,small=kind==='mouse'
    const margin=u*1.4,front=tile.querySelector('.pk-retain'),rear=tile.querySelector('.pk-bracket')
    tile.style.cssText='left:'+(x-w/2)+'px;top:'+(y-h/2)+'px;width:'+w+'px;height:'+h+'px;--u:'+u+'px'
    img.style.cssText='width:'+100/box.w+'%;height:'+100/box.h+'%;left:'+(-100*box.x/box.w)+'%;top:'+(-100*box.y/box.h)+'%'
    const cw=w+margin*2,ch=h+margin*2
    function layer(c){
      c.style.cssText='width:'+cw+'px;height:'+ch+'px;inset:'+(-margin)+'px auto auto '+(-margin)+'px'
      const g=plane(c,cw,ch,dpr)
      g.translate(margin,margin)
      return g
    }
    const c=layer(rear),f=layer(front),metal=Math.min(u,w*.32,h*.62)
    const reach=small?Math.min(w*.255,u):Math.max(.23*w,Math.round(w*.284/u)*u)
    const shift=small&&tile.dataset.id.endsWith('basilisk-x')?.055*w:0
    const bottom=h-(small?.12:.03)*metal
    const top=kind==='keyboard'&&h>6*u?h/2-4*u:-.18*metal
    for(const dir of [-1,1]){
      const xx=w/2+shift+dir*Math.min(w*.36,reach)
      bracket(c,f,xx,top,bottom,metal,dir,small)
    }
    const edge=clamp(x,108,Math.max(108,wall.clientWidth-108))
    tile.style.setProperty('--label-x',(edge-x)+'px')
  }
  let pending=0
  function paint(){
    pending=0
    const surface=wall.querySelector('.pk-surface'),wrap=wall.querySelector('.pk-wrap'),grid=wall.querySelector('.pk-grid')
    const w=wall.clientWidth,h=wall.clientHeight
    if(!w||!h||!surface||!grid)return
    const portrait=w<830,edit=wall.classList.contains('pk-arranging')
    const tiles=[...grid.querySelectorAll('.pk-tile')]
    const rows=edit?[]:rowsFor(tiles.map(measure),portrait)
    const cols=Math.max(portrait?20:32,...rows.map(row=>row.reduce((n,it)=>n+it.span,0)))
    const header=Math.ceil(Math.max(bar.offsetTop+bar.offsetHeight+12,64))
    const rail=wall.querySelector('.pk-rail').getBoundingClientRect()
    const bottom=Math.max(rail.height+52,clamp(h*.195,96,200))
    const pitch=10
    const u=clamp((wrap.clientWidth-6)/(cols+(portrait?1.6:7.8)),8,48)
    const res=Math.min(Math.max(devicePixelRatio,1.55),2.5,3400/w,2880/h)
    const span=rows.length*pitch*u,available=Math.max(110,h-header-bottom)
    const centerX=w/2,first=Math.max(0,(available-span)/2)+pitch*u/2
    const offsetY=header+first
    const mark=wall.querySelector('.pk-mark'),holes=wall.querySelector('.pk-perforation'),floor=wall.querySelector('.pk-desk')
    const key=[w,h,u,res,offsetY,portrait,root.dataset.finish,tiles.length===0,bar.getBoundingClientRect().left].join('/')
    if(holes.dataset.key!==key){
      const c=plane(surface,w,h,res,true)
      const ox=wrap.clientWidth/2%u,oy=(offsetY-4*u)%u
      board(c,w,h,u,ox,oy,true)
      holes.style.height=h+2*u+'px'
      const back=plane(holes,w,h+2*u,res)
      perforate(back,w,h+2*u,u,ox,oy)
      const logo=plane(mark,wrap.clientWidth,header+Math.min(200,available),res)
      mark.style.height=header+Math.min(200,available)+'px'
      const top=clamp(header*.49,21,66),plaqueUnit=clamp(u,22,38)
      if(bar.getBoundingClientRect().left>plaqueUnit*5.9+18)
        plaque(logo,Math.max(w*.05,.95*plaqueUnit),top,plaqueUnit)
      if(!tiles.length)for(const off of [-2.5,2.5])spare(logo,centerX+off*u,header+Math.min(130,available*.21),u)
      const fh=bottom/.20
      floor.style.height=fh+'px'
      const wood=plane(floor,wrap.clientWidth,fh,res)
      const shade=wood.createLinearGradient(0,.61*fh,0,fh)
      shade.addColorStop(0,'#02040800');shade.addColorStop(.6,'#0305098c');shade.addColorStop(1,'#000105ee')
      wood.fillStyle=shade;wood.fillRect(0,0,w,fh)
      desk(wood,wrap.clientWidth,fh,u,res,portrait)
      holes.dataset.key=key
    }
    const scene=wall.querySelector('.pk-scene'),scroll=wall.querySelector('.pk-scroll')
    scene.style.padding=header+'px 0 '+bottom+'px'
    wrap.style.scrollPadding=header+'px 0 86px'
    const sync=()=>{
      // Move the hole pattern by the same amount as the steelwork, without rasterizing the wall again.
      holes.style.transform='translate3d(0,'+(-wrap.scrollTop%u)+'px,0)'
      const limit=wrap.scrollHeight-wrap.clientHeight
      wrap.classList.toggle('can-scroll',limit>5)
      const end=wrap.scrollTop>=limit-5
      scroll.hidden=limit<=5
      scroll.classList.toggle('is-up',end)
      scroll.setAttribute('aria-label',end?'回到墙顶':'向下浏览外设')
    }
    wrap.onscroll=sync
    scroll.onclick=()=>wrap.scrollTo({top:scroll.classList.contains('is-up')?0:wrap.scrollTop+Math.max(130,wrap.clientHeight*.77),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
    if(edit){sync();return}
    const unitX=wrap.clientWidth/2
    grid.style.height=Math.ceil(Math.max(available,span))+'px'
    rows.forEach((row,j)=>{
      const total=row.reduce((sum,item)=>sum+item.span,0)
      let next=unitX-total*u/2
      for(const it of row){
        const x=next+it.span*u/2
        hang(it,x,first+j*pitch*u,u,tiles.length>15?1:res)
        next+=it.span*u
      }
    })
    sync()
  }
  function schedule(){if(!pending)pending=requestAnimationFrame(paint)}
  wall.addEventListener('nova-hang',()=>{cancelAnimationFrame(pending);paint()})
  wall.addEventListener('load',schedule,true)
  const resize=new ResizeObserver(schedule)
  resize.observe(wall);resize.observe(bar)
  document.fonts.ready.then(schedule)
  return silhouette
}
