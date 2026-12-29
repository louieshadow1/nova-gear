// Render imported photos, model previews and card art directly on the desk.
// Native products keep their own animation atlases and charging layers.
function installLinkedGear(root,stage,links,place,silhouette){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const tray=document.createElement('div')
  tray.className='gear-rail'
  tray.setAttribute('role','group')
  tray.setAttribute('aria-label','其他已连接的外设，左右滚动查看更多')
  tray.hidden=true
  stage.append(tray)
  const buttons=new Map()
  let seats={},arrivals=new Set()
  function prepare(view,box,keyboard,mouse){
    const sides=NOVA.sides[view],plates=NOVA.plates[view]
    const left=box(sides.left.keyboard.bounds),right=box(sides.right.mouse.bounds)
    const w=root.clientWidth,h=root.clientHeight
    // Small illuminated stands use the free area beside the keyboard and pad.
    function stand(p,base){
      const size=Math.max(38,Math.min(145,w*.125,h*.21,keyboard.w*.42))
      const x=Math.max(size/2+3,Math.min(w-size/2-3,p.x))
      return {x,y:base-size*.46,w:size,h:size}
    }
    seats={keyboard,mouse,left,right,middle:box(plates['m800-pro-middle'].bounds),
      'stand-left':stand(left,left.y+left.h*.25),'stand-right':stand(right,right.y+right.h*.59)}
    const wide=view==='wide'
    const anchor=box(wide?[.43,.335,.43,.335]:[.41,.414,.41,.414])
    const width=Math.min(Math.max(218,keyboard.w*1.05),w*.69,540)
    tray.style.maxWidth=width+'px'
    tray.style.left=Math.max(width/2+4,anchor.x)+'px'
    tray.style.top=anchor.y+'px'
  }
  function mark(changes){
    arrivals=new Set(changes.filter(e=>e.enter&&e.slot.p.pack).map(e=>e.slot.id))
  }
  function standImage(b){
    if(!b.dataset.seat?.startsWith('stand-'))return
    const pic=b.firstChild
    if(!pic.complete||!pic.naturalWidth)return
    const box=silhouette(pic,b.dataset.kind)
    const w=Math.min(.94,.85*box.aspect),h=w/box.aspect
    // Rest the visible base on the stand even for padded transparent covers.
    const fw=Math.min(2.5,w/box.w),fh=Math.min(2.5,h/box.h)
    Object.assign(pic.style,{position:'absolute',width:fw*100+'%',height:fh*100+'%',
      left:(.5-fw*(box.x+box.w/2))*100+'%',top:(.87-fh*(box.y+box.h))*100+'%'})
  }
  function make(s){
    const b=document.createElement('button'),pic=new Image(),caption=document.createElement('span')
    b.type='button';b.className='linked-gear'
    b.dataset.id=s.id;b.dataset.do='detail';b.dataset.location='desk'
    pic.alt='';pic.draggable=false
    caption.setAttribute('aria-hidden','true')
    pic.onload=()=>standImage(b)
    b.append(pic,caption)
    buttons.set(s.id,b)
    return b
  }
  function draw(){
    const active=links.list.filter(s=>s.p.pack&&s.connected)
    for(const [id,b] of buttons)if(!links.byId.get(id)?.connected){
      b.remove();buttons.delete(id)
    }
    tray.hidden=!active.some(s=>s.seat==='rail')
    for(const s of active){
      const b=buttons.get(s.id)||make(s),p=s.p,rail=s.seat==='rail'
      const parent=rail?tray:stage,changed=b.dataset.seat!==s.seat
      if(b.parentNode!==parent)parent.append(b)
      const pic=b.firstChild
      if(b.preview!==p.preview||changed){
        pic.src=p.pack.cover?p.preview:cardArt(p.template,!rail)
        b.preview=p.preview
      }
      b.lastChild.textContent=s.name
      b.title=s.name+' · 打开展示与配置实验室'
      b.setAttribute('aria-label',s.name+'，桌面，打开展示页')
      b.dataset.seat=s.seat;b.dataset.kind=p.template
      if(!rail){
        const {x,y,w,h}=seats[s.seat]
        place(b,x,y,Math.max(34,w),Math.max(34,h))
        if(changed)pic.removeAttribute('style')
        if(s.seat==='left'){
          pic.style.width=h+'px';pic.style.height=w+'px'
        }else if(s.seat.startsWith('stand-'))standImage(b)
      }else{
        b.removeAttribute('style');pic.removeAttribute('style')
        if(arrivals.has(s.id))tray.scrollLeft=b.offsetLeft
      }
      if(!reduced.matches&&(arrivals.has(s.id)||changed)&&root.dataset.scene==='desk'){
        b.animate([{opacity:0,transform:'translateY(-32px) scale(.85)'},
          {opacity:1,transform:'translateY(2px) scale(1.025)',offset:.76},
          {opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.18,.76,.3,1)'})
      }
    }
    arrivals.clear()
  }
  return {prepare,mark,draw}
}
