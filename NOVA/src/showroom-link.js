// Keep the seven public kits separate from the user's private wall.
// The sheet opens on demand and releases its WebGL context when closed.
function installShowroom(root,board,repaint){
  const el=id=>document.getElementById(id)
  const studio=el('novaStudio'),light=el('wallLight')
  const photo=el('ngPhoto'),save=el('ngSave'),note=el('ngPhotoNote')
  const personal=el('myWall')
  function open(){
    if(studio.open)return
    const frame=document.createElement('iframe')
    frame.title='NOVA GEAR · 3D 展厅'
    frame.srcdoc=NOVA.studio
    studio.replaceChildren(frame)
    studio.showModal()
    frame.focus()
  }
  el('openStudio').onclick=open
  studio.addEventListener('close',()=>studio.replaceChildren())
  if(location.hash==='#showroom')open()

  // Render the installed wall, even the rows below the fold. Copy only image
  // pixels and brackets, never the DOM, serial numbers or stored tuning data.
  let ticket=0
  async function preview(){
    const run=++ticket
    save.disabled=true
    photo.hidden=true
    note.textContent='正在生成预览…'
    const mine=root.classList.contains('mine')
    const area=mine?personal.querySelector('.pk-grid'):root.querySelector('.peg')
    if(mine&&personal.classList.contains('pk-arranging')){
      note.textContent='完成布置后，再来保存整墙海报。'
      return
    }
    const items=[...area.querySelectorAll(mine?'.pk-tile':'.mounted:not([hidden])')]
    if(!items.length){
      note.textContent='已选好灯光。挂上第一件外设后，就能保存整墙海报。'
      return
    }
    try{
      const images=items.map(tile=>tile.querySelector('img'))
      await Promise.all(images.map(img=>img.decode()))
      await new Promise(requestAnimationFrame)
      if(run!==ticket||!light.open)return
      if(items.some(tile=>!tile.isConnected))throw Error('Wall changed')
      // The linked wall's scrolling viewport stays fixed. Measure the backing
      // canvas so the image and its retainers share the same origin.
      const background=mine?area:root.querySelector('.room-wall')
      const bounds=background.getBoundingClientRect()
      const w=mine?bounds.width:root.clientWidth
      const u=parseFloat(getComputedStyle(items[0]).getPropertyValue('--u'))||26
      const head=mine?Math.max(52,u*2.6):0
      const h=mine?bounds.height+head*2:bounds.height
      const scale=Math.min(2.75,2600/w,5200/h,Math.sqrt(11500000/(w*h)))
      photo.width=Math.max(1,Math.round(w*scale))
      photo.height=Math.max(1,Math.round(h*scale))
      const c=photo.getContext('2d')
      c.scale(scale,scale)
      if(mine)board(c,w,h,u,(w/2)%u,(items[0].offsetTop+items[0].offsetHeight/2+head)%u)
      else c.drawImage(background,0,0,w,h)
      function draw(obj,shadow=false){
        const rect=obj.getBoundingClientRect()
        c.save()
        if(shadow){
          c.shadowColor='#000c'
          c.shadowOffsetY=.32*u*scale
          c.shadowOffsetX=.13*u*scale
          c.shadowBlur=.35*u*scale
        }
        c.drawImage(obj,rect.left-bounds.left,rect.top-bounds.top+head,rect.width,rect.height)
        c.restore()
      }
      items.forEach((tile,i)=>{
        if(mine)draw(tile.querySelector('.pk-bracket'))
        draw(images[i],true)
        if(mine)draw(tile.querySelector('.pk-retain'))
      })
      if(!mine)c.drawImage(root.querySelector('.retainers'),0,0,w,h)
      const size=Math.max(11,Math.min(w*.027,24))
      c.font='800 '+size+'px "Segoe UI",sans-serif'
      c.textAlign='center'
      c.fillStyle='#f5f8ff'
      if(mine||w<850)c.fillText('NOVA   G E A R',w/2,(head||h*.097)*.67)
      c.font='600 '+Math.max(10,size*.66)+'px Consolas,monospace'
      c.fillStyle='#d8e8ff'
      c.fillText('github.com/louieshadow1/nova-gear',w/2,h-Math.max(14,size*1.35))
      photo.hidden=false
      save.disabled=false
      note.textContent=items.length+' 件外设 · '+photo.width+' × '+photo.height+' 像素。仅保存到本机，请先检查封面中的私人信息。'
    }catch{
      if(run===ticket)note.textContent='无法生成预览，请检查设备封面或重新打开。'
    }
  }
  const buttons=light.querySelectorAll('[data-look]')
  function show(){
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.look===root.dataset.finish))
    preview()
  }
  for(const b of buttons)b.onclick=()=>{
    root.dataset.finish=b.dataset.look
    try{localStorage.setItem('nova.wall.finish',root.dataset.finish)}catch{}
    repaint()
    show()
  }
  save.onclick=()=>{
    if(save.disabled)return
    photo.toBlob(blob=>{
      if(!blob){note.textContent='保存失败，请重试。';return}
      const a=document.createElement('a')
      a.download='NOVA-GEAR-wall.png'
      a.href=URL.createObjectURL(blob)
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    },'image/png')
  }
  el('wallStyle').onclick=()=>{light.showModal();show()}
  el('ngLightExit').onclick=()=>light.close()
  light.addEventListener('close',()=>{ticket++;photo.width=photo.height=1})
}
