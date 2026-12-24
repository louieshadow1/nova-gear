// Personal wall and device editor. Built-in and local entries share the detail/lab router.
const Atelier=(()=>{
  const P=DevicePacks
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const state=p=>({both:'3D + 驱动',model:'仅 3D',driver:'仅驱动'})[p.state]
  const el=s=>document.querySelector(s)
  const wall=el('#myWall'),box=el('#packDialog'),bar=el('#wallBar')
  let store,catalog,arrange=false,viewer=null,renderID=0,busy=false
  const previews=new Map(),details=new WeakMap()
  const get=id=>catalog.find(x=>x.id===id)
  const find=id=>store.data.rows.find(x=>x.deviceId===id)
  const act=(id,text,style='')=>`<button type="button" class="pk-btn ${style}" data-pk="${id}">${text}</button>`
  const badge=p=>`<span class="pk-state" data-kind="${p.state}">${state(p)}</span>`
  const image=p=>`<img alt="" draggable="false" src="${p.pack?p.preview:NOVA.files[p.assets.front]}">`
  const storage=()=>store.backend==='IndexedDB'?'已启用本地存储':
    store.warning+(store.backend==='localStorage'?'仅纯驱动设备可持久保存。带模型或图片的设备只保留到本次关闭，请先备份。':'仅本次会话可用。请在关闭前导出备份。')
  const generic=kind=>{
    const shapes={
      mouse:'M66 50a34 34 0 0 1 68 0v39a34 34 0 0 1-68 0Z M66 61h68 M100 16v45 M99 33h2v14h-2Z',
      keyboard:'M18 40h164v67H18z M30 54h8m10 0h8m10 0h8m10 0h8m10 0h8m10 0h8m10 0h8m10 0h10M32 71h16m10 0h8m10 0h8m10 0h8m10 0h8m10 0h8m10 0h16M31 89h16m12 0h82m10 0h16',
      headset:'M46 78V67a54 54 0 0 1 108 0v11M40 75q0-9 9-9h17v48H49q-9 0-9-9ZM160 75q0-9-9-9h-17v48h17q9 0 9-9Z',
      monitor:'M22 22h156v78H22z M92 102l-2 16h20l-2-16M72 118h56',
      mic:'M80 37a20 20 0 0 1 40 0v31a20 20 0 0 1-40 0ZM65 59v9a35 35 0 0 0 70 0v-9M100 103v16M81 119h38',
      speaker:'M65 14h70v112H65ZM100 26a11 11 0 1 0 .1 0M100 62a25 25 0 1 0 .1 0',
      pad:'M32 27h136q12 0 12 12v64q0 12-12 12H32q-12 0-12-12V39q0-12 12-12ZM30 37h140v68H30Z',
      other:'M100 14 157 46v53l-57 29-57-29V46ZM43 46l57 31 57-31M100 77v51'
    }
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 140"><path d="${shapes[kind]}" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.5" fill="#232b31" stroke="#a0c9c4"/></svg>`)
  }
  function refresh(){
    catalog.splice(0,catalog.length,...P.catalog(store.data.rows))
    const used=new Set()
    for(const p of catalog)if(p.pack){
      const b=p.pack.cover?.blob
      if(b&&!previews.has(b))previews.set(b,URL.createObjectURL(b))
      if(b)used.add(b)
      p.preview=b?previews.get(b):generic(p.template)
    }
    for(const [b,url] of previews)if(!used.has(b)){URL.revokeObjectURL(url);previews.delete(b)}
    el('#assetsButton b').textContent=String(catalog.length).padStart(2,'0')
    el('#showMine span').textContent=store.data.order.length
    drawWall()
  }
  // Keep navigation on the top edge of the actual board, clear of products below the fold.
  function placeBar(){
    const root=el('#board')
    const parent=root.classList.contains('mine')?wall.querySelector('.pk-scene'):
      root.dataset.scene==='wall'?root.querySelector('.peg'):root
    if(parent&&bar.parentElement!==parent)parent.append(bar)
  }
  function show(mine){
    el('#board').classList.toggle('mine',mine)
    placeBar()
    el('#showOriginal').setAttribute('aria-pressed',!mine)
    el('#showMine').setAttribute('aria-pressed',mine)
    wall.hidden=!mine
    for(const v of document.querySelectorAll('#board > :is(.peg,.camera-stage,.desk-actions,.scene-controls,#returnNote)'))v.inert=mine
    if(!el('#exhibit').open)document.title=(mine?'我的外设墙':el('#board').dataset.scene==='desk'?'电脑桌':'装备墙')+' · NOVA GEAR'
  }
  function drawWall(){
    const toast=el('#pkToast')
    if(toast){toast.hidden=true;toast.onclick=null}
    const {order,mine}=store.data
    const header=`<header class="pk-rail"><div class="pk-readout"><h1>我的外设墙</h1><small class="${store.backend!=='IndexedDB'?'pk-warn':''}">${order.length} 件设备　·　${storage()}</small></div>
      <div class="pk-actions">${act('pin','内置设备')}${act('arrange',arrange?'完成布置':'布置',arrange?'pk-main':'')}${act('backup',icon('open')+'导出备份')}</div></header>`
    const tiles=order.map((id,i)=>{
      const p=get(id)
      return `<article class="pk-tile" data-id="${id}" data-kind="${p.template}">
      ${arrange?'':'<canvas class="pk-bracket" aria-hidden="true"></canvas><canvas class="pk-retain" aria-hidden="true"></canvas>'}
      <button class="pk-face" data-do="detail" data-id="${id}" aria-label="查看 ${escape(p.name)}"><span class="pk-object">${image(p)}</span>
        <span class="pk-plate"><strong>${escape(p.name)}</strong><small>${p.category}　·　${p.pack?state(p):p.showcase?'内置 3D':'内置'}</small></span></button>
      ${arrange?`<div class="pk-actions">${i?act('prev','前移'):''}${i<order.length-1?act('next','后移'):''}${p.pack?act('edit','编辑'):''}${act('remove',p.pack?'删除':'取下','pk-danger')}</div>`:
       `<button class="pk-fast" title="配置实验室" aria-label="配置 ${escape(p.name)}" data-do="lab" data-id="${id}">${icon('layers')}</button>`}
      </article>`
    }).join('')
    const skin=wall.querySelector('.pk-surface')||document.createElement('canvas')
    skin.className='pk-surface';skin.setAttribute('aria-hidden','true')
    const scroll=wall.querySelector('.pk-wrap')?.scrollTop||0
    wall.classList.toggle('pk-arranging',arrange)
    wall.innerHTML=`<canvas class="pk-perforation" aria-hidden="true"></canvas>
      <div class="pk-wrap" role="region" aria-label="我的外设墙，可上下滚动" tabindex="0"><div class="pk-scene">
      <canvas class="pk-mark" aria-hidden="true"></canvas><canvas class="pk-desk" aria-hidden="true"></canvas>
      <section class="pk-grid">${tiles}
      ${!order.length||arrange?`<button class="pk-add" data-pk="add">${icon('plus')}<b>${order.length?'添加设备':'挂上第一件设备'}</b><small>拖入「外观」和「驱动」文件夹</small></button>`:''}</section>
      ${header}</div></div>
      <button type="button" class="pk-scroll" hidden aria-label="向下浏览外设"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`
    wall.prepend(skin)
    show(mine)
    if(mine){
      wall.dispatchEvent(new Event('nova-hang'))
      wall.querySelector('.pk-wrap').scrollTop=scroll
    }
  }
  function message(text,bad=false){
    let n=el('#pkToast')
    if(!n){n=document.createElement('div');n.id='pkToast';n.setAttribute('role','status');document.body.append(n)}
    n.onclick=null;n.textContent=text;n.hidden=false;n.classList.toggle('pk-warn',bad)
    clearTimeout(message.timer);message.timer=setTimeout(()=>n.hidden=true,4500)
  }
  function download(name,data){
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
    P.check(blob.size<=P.limits.json,'文件过大，请分开导出')
    const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob)
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  async function save(rows,order,mine=true){
    await store.commit(rows,order,mine)
    refresh()
  }
  function dialog(title,body,cls=''){
    box.className=cls
    box.innerHTML=`<header><h2 id="packTitle">${title}</h2>${act('close',icon('close'),'pk-close')}</header>${body}<output id="pkNotice" aria-live="polite"></output>`
    box.querySelector('.pk-close').setAttribute('aria-label','关闭')
    if(!box.open)box.showModal()
    box.scrollTop=0
  }
  function notice(text,bad=false){
    const t=el('#pkNotice')
    if(t&&box.open){t.textContent=text;t.classList.toggle('pk-warn',bad);if(bad)t.scrollIntoView({block:'nearest'})}
    else message(text,bad)
  }
  async function guard(fn){
    if(busy)return
    busy=true
    const field=box.querySelector('fieldset')
    if(field)field.disabled=true
    box.setAttribute('aria-busy','true')
    try{await fn()}catch(e){
      const unreadable=el('#pkDrop')&&['EncodingError','NotAllowedError','NotReadableError','NotFoundError','SecurityError'].includes(e.name)
      notice(unreadable?'无法读取目录。请先解压到本地，点击选择上级文件夹，或直接选择模型和驱动文件。':e.message,true)
    }
    finally{busy=false;if(field)field.disabled=false;box.removeAttribute('aria-busy')}
  }
  function pins(){
    dialog('从联动墙选取',`<p class="pk-help">选取设备以查看模型和可用功能。取下只改变我的墙。</p>
      <div class="pk-library">${P.library.map(p=>`<button data-pk="toggle" data-id="${p.id}" aria-pressed="${store.data.order.includes(p.id)}">${image(p)}<b>${p.name}</b><span>${store.data.order.includes(p.id)?'已挂上':'＋ 选取'}</span></button>`).join('')}</div>${act('close','完成','pk-main')}`)
  }
  function wallAction(e){
    const b=e.target.closest('[data-pk]')
    if(!b)return
    const id=b.closest('[data-id]')?.dataset.id
    guard(async()=>{
      const {rows,order}=store.data
      switch(b.dataset.pk){
        case 'pin':return pins()
        case 'add':return quick()
        case 'arrange':arrange=!arrange;drawWall();return
        case 'backup':return download('NOVA-wall-'+Date.now()+'.json',await P.encode(rows,order))
        case 'edit':return editor(find(id))
        case 'remove':
          if(find(id)){
            dialog('删除本地设备',`<p class="pk-help">将从当前浏览器删除「${escape(get(id).name)}」的模型、图片和调校值。原文件保留。建议先导出设备包。</p><div class="pk-actions">${act('single','先导出')}${act('close','取消')}${act('delete','确认删除','pk-danger')}</div>`)
            box.dataset.remove=id;return
          }
          return save(rows,order.filter(x=>x!==id))
        case 'prev':case 'next':{
          const a=[...order],i=a.indexOf(id)
          a.splice(i,1);a.splice(i+(b.dataset.pk==='next'?1:-1),0,id)
          return save(rows,a)
        }
      }
    })
  }
  const fieldFile=(id,title,accept,caption)=>`<label class="pk-file"><span>${icon('plus')}${title}</span><small>${escape(caption)}</small><input id="${id}" type="file" accept="${accept}" aria-label="${title}"></label>`
  let draft,original,pending,editingURL,partial
  function cleanup(){
    if(editingURL)URL.revokeObjectURL(editingURL)
    editingURL=null;draft=null;original=null;pending=null;partial=null
  }
  function uid(){return 'gear-'+crypto.randomUUID().slice(0,8)}
  // A file picker and drops on either wall share the same import transaction.
  function folderIcon(name,caption,received){
    return `<span class="pk-folder${received?' pk-received':''}">
      <svg aria-hidden="true" viewBox="0 0 48 40" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
        <path fill="currentColor" fill-opacity=".12" d="M4 9q0-4 4-4h11l5 5h16q4 0 4 4v18q0 4-4 4H8q-4 0-4-4Z"/>
        ${received?'<path d="m17 23 5 5 10-11"/>':name==='外观'?'<path d="m24 15 8 4.5v9L24 33l-8-4.5v-9zM16 19.5l8 4.5 8-4.5M24 24v9"/>':'<path d="M14 20h5m4 0h11m-20 8h11m4 0h5"/><circle cx="21" cy="20" r="2"/><circle cx="27" cy="28" r="2"/>'}
      </svg><b>${name}</b><small>${received?'已收到':caption}</small></span>`
  }
  function quick(pair=null){
    cleanup()
    partial=pair
    const next=pair?.skin?'驱动':'外观'
    const alone=pair&&(pair.driver||pair.skin.hasModel)
    dialog('添加设备',`<fieldset>
      <button id="pkDrop" data-pk="folder" type="button">
        <span class="pk-pair">${folderIcon('外观','GLB 模型',pair?.skin)}<i>+</i>${folderIcon('驱动','JSON 配置',pair?.driver)}</span>
        <strong>${pair?'再拖入「'+next+'」文件夹':'把这两个文件夹一起拖进来'}</strong>
        <small>${pair?'或点击选择「'+next+'」文件夹':'也可以点击选择它们的上级文件夹'}</small>
      </button>
      <div class="pk-quiet">${pair?act('again','重新选择'):'<label class="pk-pick-files">选择文件或设备包<input id="pkFiles" aria-label="选择设备文件" type="file" multiple accept=".glb,.json,.png,.jpg,.jpeg,.webp"></label>'}
        ${pair?(alone?act('alone',pair.skin?'只用外观上墙':'只用驱动上墙'):'<span>封面需搭配驱动</span>'):act('manual','手动添加')}</div>
      ${store.backend==='IndexedDB'?'':'<small class="pk-warn">'+storage()+'</small>'}
    </fieldset>`,'pk-quick')
  }
  function chooseFolder(){
    const picker=document.createElement('input')
    P.check('webkitdirectory' in picker,'当前浏览器不支持选文件夹，请选择文件或设备包')
    picker.type='file';picker.webkitdirectory=true
    picker.onchange=()=>{
      if(picker.files.length&&box.open&&el('#pkDrop')&&!busy)
        guard(()=>acceptFolders(DeviceFolders.fromPicker(picker.files)))
    }
    picker.click()
  }
  async function acceptFolders(batch){
    notice('正在读取文件夹…')
    const pair={...partial,...await batch}
    if(!pair.skin||!pair.driver)return quick(pair)
    return submitFolders(pair)
  }
  async function submitFolders(pair){
    const files=[...pair.skin?.files||[]]
    if(pair.driver)files.push(pair.driver)
    await receive(files,null,pair.skin?.meta||{})
  }
  function guess(name,d){
    if(d?.category!==undefined)return d.category
    if(d?.adapter)return P.builtins.find(x=>x.id===d.adapter)?.template||'other'
    const patterns=[
      ['pad',/鼠标垫|桌垫|mouse[ _-]?pad|deskmat/i],
      ['keyboard',/键盘|键帽|keyboard|keychron|a3r|鹦鹉螺|nautilus/i],
      ['mouse',/鼠标|mouse|basilisk|巴蛇|aj159|m800/i],
      ['headset',/耳机|耳麦|headphone|headset|earbud/i],
      ['monitor',/显示器|屏幕|display|monitor/i],
      ['speaker',/音箱|音响|speaker/i],
      ['mic',/麦克风|话筒|microphone|\bmic\b/i]
    ]
    const byName=patterns.find(([,pattern])=>pattern.test(name))
    if(byName)return byName[0]
    const caps=Array.isArray(d?.capabilities)?d.capabilities:[]
    return caps.includes('setDpi')?'mouse':caps.includes('setActuation')?'keyboard':caps.includes('gain')?'mic':caps.includes('osd')?'monitor':'other'
  }
  const stem=f=>f?.name.replace(/(?:\.driver)?\.[^.]+$/i,'').replace(/[_-]+/g,' ').trim()
  async function readFiles(files,existing,meta){
    const models=[],images=[],json=[]
    P.check(files.length&&files.length<=P.limits.count,'请选择文件，每次最多 80 份')
    for(const f of files){
      if(/\.glb$/i.test(f.name))models.push(f)
      else if(/\.json$/i.test(f.name))json.push(f)
      else if(/\.(?:png|jpe?g|webp)$/i.test(f.name))images.push(f)
      else throw Error('暂不支持此文件。请选择 GLB 模型或 JSON 文件。')
    }
    P.check(files.reduce((n,f)=>n+f.size,0)<=P.limits.json,'文件合计过大，请分批添加')
    const packages=[],drivers=[]
    for(const f of json){
      const raw=await P.parseFile(f)
      P.check(raw&&typeof raw==='object'&&!Array.isArray(raw),'未识别此 JSON，请选 NOVA 设备包或驱动')
      if(raw.format==='nova-wall'||Object.hasOwn(raw,'deviceId')){
        P.check(!meta,'「驱动」里请使用独立驱动 JSON。完整设备包可单独拖入墙面')
        if(Object.hasOwn(raw,'values'))throw Error('这是导出的调校值，请改选设备包或驱动文件。')
        const pack=P.decode(raw)
        if(pack.order){
          P.check(files.length===1&&!existing,'请单独导入整墙备份')
          return pack
        }
        packages.push(...pack.rows)
      }else{
        P.check(['capabilities','type','controls','adapter','bridge'].some(k=>Object.hasOwn(raw,k)),'未识别此 JSON，请选 NOVA 设备包或驱动')
        P.check(f.size<=P.limits.driver,'驱动文件超过 128 KB')
        drivers.push({file:f,raw})
      }
    }
    if(packages.length){
      P.check(packages.length===files.length&&!existing,'完整设备包已包含设备信息，请与散装文件分开添加')
      return {rows:packages}
    }
    P.check(models.length<=1&&drivers.length<=1&&images.length<=1,'一次只选一套模型、驱动和封面，或多选完整设备包。')
    const model=models[0],photo=images[0],driver=drivers[0]?.raw
    P.check(model||driver,'图片只能做封面，请同时选择 GLB 模型或驱动 JSON')
    const file=async(f,k)=>({name:f.name,blob:new Blob([await checkedBytes(f,k)])})
    const title=stem(model)
    const label=title&&!/^(model|scene|untitled)$/i.test(title)?title:
      typeof driver?.name==='string'&&driver.name.trim()||stem(drivers[0]?.file)||title||'我的设备'
    const category=guess([meta?.name,title,driver?.name,stem(drivers[0]?.file)].join(' '),driver)
    const row=existing?{...existing}:{name:label.slice(0,56),category,deviceId:uid(),...meta}
    if(existing){
      P.check(files.length===1&&((model&&!row.model)||(driver&&!row.driver)),'请只选择要补充的文件')
      if(row.category==='other')row.category=category
    }
    if(driver){row.driver=driver;row.profile=undefined}
    if(model)row.model=await file(model,'model')
    if(photo)row.cover=await file(photo,'cover')
    return {rows:[P.validate(row)]}
  }
  async function receive(files,existing,meta){
    if(!files.length)return
    if(!box.open||!el('#pkDrop')||(!meta&&partial))quick()
    pending=null
    notice('正在检查文件…')
    const parsed=await readFiles(files,existing,meta)
    const ids=new Set(parsed.rows.map(r=>r.deviceId))
    const conflicts=parsed.rows.filter(r=>find(r.deviceId))
    P.collection(store.data.rows.filter(r=>!ids.has(r.deviceId)).concat(parsed.rows))
    for(const row of parsed.rows){
      if(row.model)notice('正在读取模型…')
      await inspect(row)
    }
    if(!parsed.order&&(!conflicts.length||existing)){
      const before=store.data
      await applyRows(parsed.rows)
      imported(parsed.rows,before)
      return
    }
    pending=parsed
    const list=conflicts.map(r=>'<li>'+escape(find(r.deviceId).name)+' → '+escape(r.name)+'</li>').join('')
    dialog(parsed.order?'恢复我的墙':'设备已存在',`<fieldset id="pkReview">
      ${parsed.order?`<p class="pk-help">恢复 ${parsed.order.length} 个位置，其他本地设备排在末尾。</p>`:''}
      ${list?`<p class="pk-help">以下设备的模型、封面和设置将被替换。</p><ul>${list}</ul>`:''}
      <div class="pk-actions">${act('close','取消')}${act('import',list?'确认替换':'恢复备份',list?'pk-danger':'pk-main')}</div>
    </fieldset>`,'pk-confirm')
  }
  function imported(records,before){
    const r=records.length===1?records[0]:null,rev=store.data.rev
    const label=(r?'已添加 '+r.name:'已添加 '+records.length+' 件设备')
    message(label)
    const toast=el('#pkToast')
    const extra=r&&!r.model?'补模型':r&&!r.driver?'补驱动':''
    toast.innerHTML=`<span>${escape(label)}</span>${extra?act('attach',extra):''}${r?act('edit','编辑'):''}${act('undo','撤销')}`
    const hide=()=>{toast.hidden=true;toast.onclick=null}
    clearTimeout(message.timer);message.timer=setTimeout(hide,8500)
    toast.onclick=e=>{
      const cmd=e.target.closest('button')?.dataset.pk
      if(!cmd||busy)return
      if(store.data.rev!==rev){hide();return}
      if(cmd==='edit'){hide();editor(find(r.deviceId));return}
      if(cmd==='undo'){
        guard(async()=>{
          await save(before.rows,before.order,before.mine)
          hide();message('已撤销本次添加')
        })
      }
      if(cmd==='attach'){
        const chooser=document.createElement('input')
        chooser.type='file';chooser.accept=r.model?'.json':'.glb'
        chooser.onchange=()=>{
          const selected=[...chooser.files]
          if(selected.length&&!busy&&store.data.rev===rev){
            hide()
            guard(()=>receive(selected,find(r.deviceId)))
          }
        }
        chooser.click()
      }
    }
  }
  function installDrop(){
    const files=e=>Array.from(e.dataTransfer?.types||[]).includes('Files')
    const ready=()=>!busy&&!document.querySelector('dialog[open]:not(.pk-quick)')
    let depth=0
    const reset=()=>{depth=0;document.body.classList.remove('pk-dragging')}
    window.addEventListener('dragenter',e=>{
      if(!files(e))return
      e.preventDefault()
      if(ready()){depth++;document.body.classList.add('pk-dragging')}
    })
    window.addEventListener('dragover',e=>{
      if(!files(e))return
      e.preventDefault();e.dataTransfer.dropEffect=ready()?'copy':'none'
    })
    window.addEventListener('dragleave',()=>{if(--depth<=0)reset()})
    window.addEventListener('dragend',reset)
    window.addEventListener('drop',e=>{
      reset()
      if(!files(e))return
      e.preventDefault()
      if(!ready())return
      guard(async()=>{
        const captured=DeviceFolders.capture(e.dataTransfer)
        if(!box.open)quick()
        const {files,roots}=await captured
        if(roots)return acceptFolders(DeviceFolders.fromDrop(roots))
        P.check(files.length&&files.every(f=>f.size||f.name.includes('.')),'请点击选择上级文件夹，或直接选择 GLB 和驱动 JSON')
        P.check(!partial,'请拖入剩下的文件夹，或点「重新选择」后添加散装文件')
        await receive(files)
      })
    })
  }
  function editor(row){
    cleanup();original=row
    draft=row?{...row}:{deviceId:uid(),name:'',category:'mouse',description:'',driver:null}
    const d=draft
    dialog(row?'编辑设备':'手动添加',`
    <fieldset>
      <section id="pkManual">
        <div class="pk-fields">
          <label>设备名称<input id="pkName" maxlength="56" placeholder="例如　我的无线鼠标" value="${escape(d.name)}"></label>
          <label>品类<select id="pkKind">${Object.entries(P.templates).map(([k,t])=>`<option value="${k}" ${k===d.category?'selected':''}>${t[0]}</option>`).join('')}</select></label>
          <label>设备 ID<input id="pkId" maxlength="48" value="${d.deviceId}" ${row?'readonly':''}></label>
        </div>
        <div class="pk-files">${fieldFile('pkGLB','3D 模型','.glb','单文件 GLB · ≤ 48 MB')}${fieldFile('pkCover','封面（可选）','.png,.jpg,.jpeg,.webp','留空自动从模型生成')}</div>
        <div id="pkSummary"></div>
        <div class="pk-line"><label>驱动来源<select id="pkDriver">
          <option value="off">暂不添加驱动</option><option value="default">使用品类模板</option>
          <option value="json">导入驱动 JSON</option><option value="native">关联内置型号</option>
        </select></label><div id="pkOptions"></div></div>
        <div id="pkCaps"></div>
        <details class="pk-desc" ${d.description?'open':''}><summary>设备简介（可选）</summary><textarea id="pkDesc" maxlength="360" rows="2">${escape(d.description||'')}</textarea></details>
        <div class="pk-bottom"><small>至少添加模型或驱动一项</small>${act('submit',row?'保存更改':'挂到我的墙','pk-main')}</div>
      </section>
    </fieldset><small class="pk-foot ${store.backend==='IndexedDB'?'':'pk-warn'}">${storage()} · 设备包不执行脚本或安装程序</small>`,'pk-editor')
    el('#pkDriver').value=d.driver?d.driver.adapter?'native':'json':'off'
    driverOptions();summary()
  }
  function summary(){
    if(editingURL)URL.revokeObjectURL(editingURL)
    const {model,cover}=draft
    const thumb=cover?(editingURL=URL.createObjectURL(cover.blob)):generic(draft.category)
    const meta=details.get(model?.blob)
    el('#pkSummary').innerHTML=model||cover?`<img alt="" src="${thumb}"><div><b>${escape(model?.name||cover.name)}</b><small>${model?(meta?meta.names.length+' 个网格节点 · ':'')+(model.blob.size/1048576).toFixed(2)+' MB':'使用自选封面'}</small></div>${model?act('no-model','移除模型'):''}${cover?act('no-cover','移除封面'):''}`:''
  }
  function driverOptions(){
    const mode=el('#pkDriver').value,k=draft.category,matches=P.compatible(k)
    el('#pkDriver option[value=native]').disabled=!matches.length
    el('#pkOptions').innerHTML=mode==='json'?fieldFile('pkDriverJSON',draft.driver?'更换驱动 JSON':'选择驱动 JSON','.json','声明能力与调节范围 · ≤ 128 KB'):
      mode==='native'?`<label>控制台型号<select id="pkMatch">${matches.map(x=>`<option value="${x.id}" ${draft.driver?.adapter===x.id?'selected':''}>${x.name}</option>`).join('')}</select></label>`:
      mode==='default'?act('template','下载驱动模板'):'<small>可在编辑时补充驱动</small>'
    const d=draft.driver
    el('#pkCaps').innerHTML=d?`<b>${escape(d.name)} · ${escape(d.version)}</b>　${d.capabilities.map(c=>escape(d.controls[c].label)).join(' / ')}<br>${d.adapter?'内置控制台单独打开，仍须核对实物。':'本地调校，可导出配置交给适配的驱动。'}`:''
  }
  function changeDriver(){
    const mode=el('#pkDriver').value,k=draft.category
    const adapter=el('#pkMatch')?.value||P.compatible(k)[0]?.id
    draft.driver=mode==='default'?P.driver(true,k):mode==='native'?P.driver({adapter},k):null
    draft.profile=undefined
    driverOptions()
  }
  async function inspect(row){
    const meta=await PackModel.inspect(row)
    if(row.model)details.set(row.model.blob,meta)
    return meta
  }
  async function input(e){
    const t=e.target,files=[...t.files||[]],file=files[0]
    if(t.type==='file'){t.value='';if(!file)return}
    notice('')
    if(t.id==='pkFiles')return receive(files)
    if(t.id==='pkKind'){
      draft.category=t.value
      if(el('#pkDriver').value==='native'&&!P.compatible(t.value).length)el('#pkDriver').value='default'
      changeDriver();summary()
    }
    if(t.id==='pkDriver'||t.id==='pkMatch')changeDriver()
    if(t.id==='pkDriverJSON'){
      const data=await P.parseFile(file,P.limits.driver)
      draft.driver=P.driver(data,draft.category)
      draft.profile=undefined;driverOptions()
      notice('已读取驱动设置')
    }
    if(t.id==='pkGLB'||t.id==='pkCover'){
      notice('正在检查文件…')
      const model=t.id==='pkGLB'
      const test=P.validate({deviceId:'preview',category:draft.category,name:'preview',driver:true,
        [model?'model':'cover']:{name:file.name,blob:new Blob([await checkedBytes(file,model?'model':'cover')])}})
      const info=await inspect(test)
      if(model){
        draft.model=test.model
        if(!draft.cover||draft.cover.name==='preview.webp')draft.cover=test.cover
        if(!el('#pkName').value.trim())el('#pkName').value=file.name.slice(0,-4).slice(0,56)
      }else draft.cover=test.cover
      summary()
      notice(info.noPreview?'WebGL 不可用，可另选封面':model?info.names.length>1?'可按网格节点拆解':'单体模型，可旋转和缩放':'已读取封面')
    }
  }
  function checkedBytes(file,type){
    P.check(file.size<=P.limits[type],'文件超过 '+P.limits[type]/1048576+' MB')
    return file.arrayBuffer()
  }
  async function applyRows(records,layout){
    const ids=records.map(r=>r.deviceId)
    const rows=store.data.rows.filter(r=>!ids.includes(r.deviceId)).concat(records)
    const order=layout||[...store.data.order,...ids.filter(id=>!store.data.order.includes(id))]
    P.collection(rows)
    await save(rows,order)
    box.close()
    if(el('#exhibit').open)entry('wall')
    arrange=false;drawWall();wall.querySelector('.pk-wrap').scrollTop=0
    if(ids.length===1)wall.querySelector('[data-id="'+ids[0]+'"]')?.scrollIntoView({block:'nearest'})
    message((records.length===1?'已挂上 '+records[0].name:'已导入 '+records.length+' 件设备')+' · '+storage())
  }
  async function operate(b){
    const cmd=b.dataset.pk,id=b.dataset.id||box.dataset.remove
    const {rows,order}=store.data
    switch(cmd){
      case 'close':box.close();return
      case 'toggle':await save(rows,order.includes(id)?order.filter(v=>v!==id):[...order,id]);pins();return
      case 'single':return download(id+'.nova.json',await P.encode([find(id)]))
      case 'delete':
        await save(rows.filter(r=>r.deviceId!==id),order.filter(x=>x!==id))
        box.close();message('已移除本地设备');return
      case 'manual':return editor()
      case 'folder':return chooseFolder()
      case 'again':return quick()
      case 'alone':return submitFolders(partial)
      case 'template':return download(draft.category+'.driver.json',{...draft.driver,category:draft.category})
      case 'no-model':
        draft.model=null;if(draft.cover?.name==='preview.webp')draft.cover=null
        summary();notice('');return
      case 'no-cover':draft.cover=null;summary();notice('保存时会从模型生成封面');return
      case 'import':
        P.check(pending,'请重新选择 JSON')
        return applyRows(pending.rows,pending.order)
      case 'submit':{
        const deviceId=el('#pkId').value.trim()
        P.check(!find(deviceId)||original?.deviceId===deviceId,'设备 ID 已存在，请更换 ID 或编辑原设备')
        P.check(el('#pkDriver').value!=='json'||draft.driver,'请选择驱动 JSON 文件')
        const rec=P.validate({...draft,deviceId,name:el('#pkName').value,description:el('#pkDesc').value})
        if(rec.model&&!rec.cover)await inspect(rec)
        return applyRows([rec])
      }
    }
  }
  function leave(){renderID++;viewer?.close();viewer=null}
  function detail(p){
    const r=p.pack,d=r.driver
    return `<section class="detailgrid pk-detail">
      <div class="pk-photo">${image(p)}${!r.model&&!r.cover?'<small>通用外形示意</small>':''}</div>
      <div class="brief"><div class="overline">我的外设墙　 /　${p.category}</div><h1>${escape(p.name)}</h1>
      ${badge(p)}<p>${escape(r.description||(r.model?'进入实验室，拖动模型查看细节。':'可以先调校驱动，之后在编辑中补充模型。'))}</p>
      <dl><div><dt>设备 ID</dt><dd>${p.id}</dd></div><div><dt>模型</dt><dd>${escape(r.model?.name||'待补充')}</dd></div>
      <div><dt>驱动</dt><dd>${d?escape(d.name)+' · '+escape(d.version):'待补充'}</dd></div>
      <div><dt>调校</dt><dd>${d?d.capabilities.length+' 项本地设置':'未启用'}</dd></div></dl>
      <button class="btn primary wide" data-do="lab">${icon('box')}进入配置实验室${icon('arrow')}</button>
      <div class="pk-actions">${act('edit','编辑设备')}${act('single','导出设备包')}</div>
      </div></section>`
  }
  function inputFor(k,c,v){
    const attrs='data-token="'+k+'"'
    const widget=c.type==='select'?`<select ${attrs}>${c.options.map(x=>`<option ${x===v?'selected':''}>${escape(x)}</option>`).join('')}</select>`:
      c.type==='toggle'?`<input ${attrs} type="checkbox" ${v?'checked':''}>`:
      c.type==='color'?`<input ${attrs} type="color" value="${v}">`:
      `<output>${v} ${escape(c.unit)}</output><input ${attrs} type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${v}">`
    return `<label class="pk-setting"><span>${escape(c.label)}</span>${widget}</label>`
  }
  const valuesFor=d=>Object.fromEntries(d.capabilities.map(k=>{
    const field=el('[data-token="'+k+'"]')
    return [k,field.type==='checkbox'?field.checked:field.type==='range'?Number(field.value):field.value]
  }))
  function controls(r,profile=r.profile){
    const d=r.driver
    if(!d)return `<h3>驱动待补充</h3><p class="pk-help">已有模型。添加驱动后可以在这里调校参数。</p>${act('edit','添加驱动')}`
    return `<div class="pk-driver-title"><strong>${escape(d.name)}</strong><small>v${escape(d.version)}</small></div>
      <p class="pk-help">此处保存本地方案，不写入硬件。</p>
      ${d.capabilities.map(k=>inputFor(k,d.controls[k],profile[k])).join('')}
      <div class="pk-actions">${act('save','保存调校','pk-main')}${act('defaults','重置参数')}${act('profile','导出配置')}</div>
      ${d.adapter?`<div class="pk-adapter"><small>实机操作需在对应型号的控制台单独核对，调校值不会自动传入。</small>${act('native','打开 '+get(d.adapter).short+' 控制台')}</div>`:''}
      ${d.bridge?`<div class="pk-adapter"><small>选择你信任的驱动交换目录，单独确认后发送。离开实验室后需重新选择。</small>${act('link','选择驱动目录')} ${act('send','发送给驱动')}</div>`:''}
      <output id="pkSaved" role="status"></output>`
  }
  function lab(p){
    const r=p.pack
    return `<section class="pk-lab">
      <header class="pk-head"><div><small>${p.category}　 /　${state(p)}</small><h1>${escape(p.name)}</h1></div>
      <div class="pk-actions">${act('edit','编辑设备')}${act('single','导出设备包')}</div></header>
      <div class="pk-benches">
      <div class="pk-stage"><div class="pk-canvas">${image(p)}</div>
        <span id="pkModelInfo">${r.model?'正在载入模型…':r.cover?'封面预览':'通用外形示意'}</span>
        ${r.model?`<div id="pkView" hidden>${act('spin','自动旋转')}${act('reset','复位')}${act('minus','−')}${act('plus','＋')}</div>
          <div id="pkExplosion" hidden>${act('split','一键拆解','pk-main')}<input aria-label="拆解进度" id="pkRange" type="range" min="0" max="1000" value="0"><output>0%</output></div>`:
        `<div class="pk-no-model">尚未添加 3D 模型 ${act('edit','补充模型')}</div>`}
      </div>
      <aside class="pk-right"><div class="pk-tabs">${act('driver','驱动面板',r.driver?'selected':'')}${act('parts','部件目录',r.driver?'':'selected')}</div>
        <div id="pkControls" ${r.driver?'':'hidden'}>${controls(r)}</div>
        <div id="pkParts" ${r.driver?'hidden':''}>${r.model?'载入中…':'添加 GLB 模型后可查看实际网格。'}</div>
      </aside></div>
    </section>`
  }
  async function mount(p,ticket){
    let model
    try{
      model=await PackModel.load(p.pack)
      if(ticket!==renderID){model.close();return}
      const many=model.parts.length>1
      el('#pkModelInfo').textContent=model.parts.length+' 个网格节点 · '+(many?'按节点拆解示意':'单体模型，支持旋转与缩放')
      el('#pkParts').innerHTML=act('whole','查看整体')+model.parts.map((x,i)=>`<button data-pk="part" data-n="${i}"><small>${String(i+1).padStart(2,'0')}</small>${escape(x.name)}</button>`).join('')
      let last=-2
      viewer=PackModel.attach(el('.pk-canvas'),model,({t,dest,solo,spin})=>{
        el('#pkRange').value=Math.round(t*1000)
        el('#pkExplosion output').textContent=Math.round(t*100)+'%'
        el('[data-pk=split]').textContent=dest>.5?'一键复原':'一键拆解'
        el('[data-pk=spin]').setAttribute('aria-pressed',spin)
        if(last!==solo){
          for(const b of el('#pkParts').querySelectorAll('button'))b.setAttribute('aria-pressed',Number(b.dataset.n??-1)===solo)
          last=solo
        }
      })
      el('#pkView').hidden=false;el('#pkExplosion').hidden=!many
      el('#pkRange').oninput=e=>viewer?.move(+e.target.value/1000)
    }catch(e){
      model?.close()
      if(ticket!==renderID)return
      el('#pkModelInfo').textContent='静态预览'
      el('#pkParts').textContent='无法打开 3D，请检查浏览器的 WebGL 支持或重新选择模型。'+e.message.slice(0,90)
    }
  }
  function exhibit(main,p,view){
    const ticket=renderID
    main.innerHTML=view==='lab'?lab(p):detail(p)
    const section=main.firstElementChild
    let send=null
    section.oninput=e=>{
      const field=e.target,k=field.dataset.token
      if(!k)return
      if(field.type==='range')field.previousElementSibling.textContent=field.value+' '+p.pack.driver.controls[k].unit
      if(k==='setRgb')viewer?.color(field.value)
      el('#pkSaved').textContent='有未保存的调校'
    }
    section.onclick=async e=>{
      const b=e.target.closest('[data-pk]')
      if(!b||busy)return
      const cmd=b.dataset.pk,r=find(p.id),d=r.driver
      try{
        switch(cmd){
          case 'edit':editor(r);break
          case 'single':download(p.id+'.nova.json',await P.encode([r]));break
          case 'driver':case 'parts':
            for(const btn of section.querySelectorAll('.pk-tabs button'))btn.classList.toggle('selected',btn===b)
            el('#pkControls').hidden=cmd!=='driver';el('#pkParts').hidden=cmd!=='parts';break
          case 'defaults':
            el('#pkControls').innerHTML=controls(r,P.profile(d))
            viewer?.color(P.profile(d).setRgb)
            el('#pkSaved').textContent='已载入默认值，保存后生效';break
          case 'profile':download(p.id+'.profile.json',{schemaVersion:1,deviceId:p.id,driver:d.name,version:d.version,values:P.profile(d,valuesFor(d))});break
          case 'link':{
            P.check(window.showDirectoryPicker,'当前环境不支持选择驱动目录，可导出配置')
            send=null
            const folder=await window.showDirectoryPicker({mode:'readwrite'})
            send=await P.adapterLink(r,folder)
            if(ticket===renderID)el('#pkSaved').textContent='目录已核对 · '+folder.name+'，尚未发送'
            break
          }
          case 'send':{
            P.check(send,'请先选择驱动交换目录')
            const values=P.profile(d,valuesFor(d))
            const lines=d.capabilities.map(k=>d.controls[k].label+'　'+values[k])
            if(!confirm('将以下参数交给本机适配器，可能改变实物设置。\n'+r.deviceId+' · '+d.name+'\n'+lines.join('\n')+'\n确认发送？'))break
            const status=section.querySelector('#pkSaved')
            status.textContent='等待驱动回执…';b.disabled=true
            try{status.textContent=await send(values)}
            finally{b.disabled=false}
            break
          }
          case 'save':{
            const profile=P.profile(d,valuesFor(d))
            busy=true;b.disabled=true
            try{
              const {rows,order,mine}=store.data
              await save(rows.map(x=>x.deviceId===p.id?{...x,profile}:x),order,mine)
              if(ticket===renderID){
                p.pack.profile=profile
                el('#pkSaved').textContent='方案已更新 · '+storage()
              }
            }finally{busy=false;b.disabled=false}
            break
          }
          case 'native':{
            const target=get(d.adapter)
            entry('lab',target)
            if(target.id==='nautilus-980')switchTab(2)
            else if(target.id==='a3-rosy')switchTab(1)
            break
          }
          case 'part':viewer?.select(Number(b.dataset.n));break
          case 'whole':viewer?.select(-1);break
          case 'plus':case 'minus':viewer?.scale(cmd==='plus'?1.22:.82);break
          default:viewer?.action(cmd)
        }
      }catch(e){
        if(ticket!==renderID)return
        const status=el('#pkSaved')
        if(status)status.textContent=e.name==='NotFoundError'?'找不到适配器清单 nova-adapter.json':e.name==='AbortError'?'已取消':e.message
        else message(e.message,true)
      }
    }
    if(view==='lab'&&p.pack.model)mount(p,ticket)
  }
  async function start(products){
    catalog=products
    store=await P.DeviceStore()
    new MutationObserver(placeBar).observe(el('#board'),{attributes:true,attributeFilter:['data-scene']})
    refresh()
    bar.hidden=false
    if(!wall.hidden)wall.dispatchEvent(new Event('nova-hang'))
    el('#showOriginal').onclick=()=>guard(()=>save(store.data.rows,store.data.order,false))
    el('#showMine').onclick=()=>guard(()=>save(store.data.rows,store.data.order,true))
    el('#newDevice').onclick=()=>{if(!busy)quick()}
    installDrop()
    wall.onclick=wallAction
    box.onchange=e=>{if(['file','select-one'].includes(e.target.type))guard(()=>input(e))}
    box.onclick=e=>{
      const b=e.target.closest('[data-pk]')
      if(b)guard(()=>operate(b))
    }
    box.onclose=()=>{if(!box.open)cleanup()}
    box.oncancel=e=>{if(busy)e.preventDefault()}
  }
  return {escape,state,start,leave,exhibit}
})()
