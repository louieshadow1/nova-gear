function installConnectionPanel(root,links){
  const box=document.getElementById('connections'),launch=root.querySelector('#openLinks')
  const items=box.querySelector('#linkList'),detected=box.querySelector('#detected')
  const clear=box.querySelector('#clearLinks')
  const where={keyboard:'键盘主位',mouse:'鼠标主位',left:'桌面左侧',right:'桌面右侧',middle:'鼠标中位','stand-left':'左侧展示座','stand-right':'右侧展示座',rail:'桌面配件栏'}
  const label=via=>via==='radio'&&links.live?'2.4G 接收器在位':links.modes[via]
  const builtins=[...links.list].sort((a,b)=>a.p.template.localeCompare(b.p.template))
  const personal=()=>links.list.filter(s=>s.p.pack)
  let selected
  function order(){
    const entries=personal()
    return [...entries.filter(s=>s.id===selected),...entries.filter(s=>s.id!==selected),...builtins]
  }
  function el(tag,cls,txt){
    const node=document.createElement(tag)
    if(cls)node.className=cls
    if(txt)node.textContent=txt
    return node
  }
  function control(cls,txt,action){
    const b=el('button',cls,txt);b.type='button'
    b.addEventListener('click',action);return b
  }
  function select(initial,pairs,caption){
    const node=el('select')
    node.setAttribute('aria-label',caption)
    for(const [key,value] of pairs)node.add(new Option(value,key))
    node.value=initial
    return node
  }
  function source(d,i){
    const current=links.current(d),row=el('div','detected-row')
    const desc=el('div','link-label')
    const kind={combo:'复合接口',keyboard:'键盘',mouse:'鼠标',usb:'USB 外设',audio:'音频设备',camera:'摄像头',monitor:'显示器',controller:'游戏控制器'}
    desc.append(el('strong','',d.name),el('small','',kind[d.type]+' · '+label(d.transport)))
    if(/^\s*(?:DELUX|多彩)\s*$/i.test(d.name)&&!current.id)desc.append(el('small','','型号未知，请核实后手动匹配。'))
    const mapping=order().filter(s=>links.accepts(s,d)).map(s=>[s.id,s.p.pack?s.name+' · '+s.p.category+' / '+s.id:s.name])
    const choose=select(current.id,[['','选择对应设备'],...mapping,[links.hidden,'不展示']], '匹配设备 '+(i+1))
    const via=select(current.transport,Object.entries(links.modes),'实际连接方式 '+(i+1))
    const apply=control('link-action','绑定',()=>{
      if(links.bind(d.key,choose.value,via.value))refresh()
    })
    function state(){
      apply.disabled=!choose.value||!via.value||(current.id===choose.value&&current.transport===via.value)||links.service!=='active'||links.isMissing(d.key)
      apply.textContent=links.isMissing(d.key)?'确认中':current.id&&current.id===choose.value&&current.transport===via.value?'已保存':'保存'
    }
    function options(){
      const allowed=links.byId.get(choose.value)?.modes||Object.keys(links.modes)
      const initial=choose.value===current.id?current.transport:d.transport
      via.replaceChildren(...allowed.map(k=>new Option(links.modes[k],k)))
      if(!allowed.includes(initial))via.prepend(new Option('选择连接方式',''))
      via.value=allowed.includes(initial)?initial:''
      state()
    }
    choose.onchange=options;via.onchange=state;options()
    const actions=el('div','link-actions');actions.append(choose,via,apply)
    row.append(desc,actions)
    row.dataset.bound=String(!!current.id)
    detected.append(row)
  }
  function item(s){
    const row=el('div','link-row');row.dataset.id=s.id;row.dataset.connected=String(s.connected)
    const img=el('img');img.src=s.p.pack?s.p.preview:NOVA.files[s.p.assets.front];img.alt=''
    const info=el('div','link-label'),name=el('strong','',s.name)
    const lines=[...new Set(s.links.values())].map(label).join(' / ')
    const checking=links.live&&s.links.size&&[...s.links.keys()].every(links.isMissing)
    row.dataset.paused=String(s.paused)
    const state=s.connected?where[s.seat]+' · '+(checking?'正在确认连接…':lines):
      s.paused?'装备墙 · 已手动断开':s.lost?(links.live?'装备墙 · 已失去连接':'装备墙 · 模拟掉线'):'装备墙'
    info.append(name,el('small','',(s.p.pack?s.p.category+' · ':'')+state))
    if(s.p.pack){
      row.dataset.local='true'
      const view=control('link-view',s.name,()=>{box.close();entry('detail',s.p)})
      view.title='查看 '+s.name+' / '+s.id
      name.replaceChildren(view)
    }
    const actions=el('div','link-actions')
    if(!s.p.pack&&['left','right','middle'].includes(s.seat)){
      actions.append(control('promote','移到主位',()=>{box.close();links.primary(s.id)}))
    }
    if(s.connected){
      const off=control('link-action','断开回墙',()=>{box.close();links.withdraw(s.id)})
      off.title=links.live?'只从 NOVA 桌面移除，保留系统连接和绑定':'结束这件设备的所有模拟连接'
      actions.append(off)
    }else if(!links.live){
      const via=select(s.mode,s.modes.filter(k=>k!=='hid'&&k!=='system').map(k=>[k,label(k)]),s.name+'的连接方式')
      via.onchange=()=>links.changeMode(s,via.value)
      actions.append(via,control('link-action','连接',()=>{box.close();links.setConnected(s.id,true)}))
    }else if(s.paused){
      const back=control('link-action','重新上桌',()=>{if(links.available(s)){box.close();links.resume(s.id)}})
      back.disabled=!links.available(s)
      back.title=back.disabled?'等待系统确认连接':'继续显示已匹配的设备 · '+lines
      actions.append(back)
    }
    for(const b of actions.querySelectorAll('button'))b.setAttribute('aria-label',b.textContent+' · '+s.name)
    row.append(img,info,actions);items.append(row)
  }
  const quick=el('div','quick-links')
  if(!links.live){
    box.querySelector('#linkHint').after(quick)
    for(const [name,ids] of [['鹦鹉螺 + 黑爵',['nautilus-980','aj159-apex']],['瑰奇 + 巴蛇',['a3-rosy','basilisk-x']],['多彩 M800PRO',['m800-pro']],['四件上桌',builtins.filter(s=>s.id!=='m800-pro').map(s=>s.id)],['五件上桌',builtins.map(s=>s.id)]]){
      const run=control('quick',name,()=>{box.close();links.both(ids)})
      run.dataset.ids=ids.join(' ');quick.append(run)
    }
  }
  function refresh(){
    const pending=links.present.filter(d=>!links.current(d).id).length
    const count=links.count
    const offline=links.live&&links.service!=='active'&&(links.service==='offline'||links.present.length>0)
    const caption=offline?'检测暂停':pending?pending+' 件待绑定':'设备连接'
    launch.querySelector('span').textContent=caption
    launch.querySelector('b').textContent=count
    launch.dataset.state=offline||pending?'attention':count?'on':'off'
    launch.title=caption+' · '+(links.live?'Windows 联动':'离线模拟')+' · 桌上 '+count+' 件'
    launch.setAttribute('aria-label',launch.title)
    const localLaunch=root.querySelector('[data-pk=links]')
    if(localLaunch){
      localLaunch.textContent=pending?pending+' 待绑定':'设备连接'
      localLaunch.title=launch.title
      localLaunch.dataset.state=launch.dataset.state
    }
    if(!box.open)return
    box.querySelector('#linkSource').textContent=links.live?'WINDOWS  /  本机联动':'NOVA  /  离线模拟'
    box.querySelector('#linkHint').textContent=links.live?
      (offline?'检测暂时中断，保留上次位置。请确认 Windows 联动版仍在运行。':links.service==='waiting'?'正在读取系统设备列表…':
       (pending?'下方有 '+pending+' 个接口待匹配。':'')+'断开只影响 NOVA，保留系统连接和绑定。可点「重新上桌」，或等所有通道断开后再接入。2.4G 仅检测接收器。'):
      '在这里点「断开回墙」可以撤销。点桌上的设备，再选「模拟掉线」，可预览失联后的自动归位。'
    if(links.storageWarning)box.querySelector('#linkHint').textContent+=' 连接偏好未能保存，重新打开后请检查绑定。'
    if(links.live&&personal().length&&!offline){
      box.querySelector('#linkHint').textContent+=links.accessoriesPending?' 正在等待其他外设列表，键鼠仍可绑定。':' 首次请选中对应实物和连接方式，保存后重连自动上桌。绑定仅保存在此处。'
    }
    for(const btn of quick.children)btn.disabled=btn.dataset.ids.split(' ').every(id=>links.byId.get(id).connected)
    clear.hidden=!count
    clear.textContent='全部回墙'
    box.querySelector('#linkState').textContent='桌上 '+count+' 件 · 装备墙 '+links.list.filter(s=>s.known&&!s.connected).length+' 件'
    detected.replaceChildren();items.replaceChildren()
    if(links.live){
      if(pending)items.before(detected)
      else items.after(detected)
      const interfaces=[...links.present].sort((a,b)=>Number(!!links.current(a).id)-Number(!!links.current(b).id))
      interfaces.forEach(source)
    }
    order().forEach(item)
  }
  function open(id){
    selected=id
    if(!box.open){box.showModal();box.scrollTop=0}
    refresh()
    const row=[...items.children].find(r=>r.dataset.id===id)
    if(row&&!(links.live&&row.dataset.local&&detected.querySelector('[data-bound=false]'))){
      row.dataset.selected='true';row.scrollIntoView({block:'nearest'})
      row.querySelector('.link-action')?.focus({preventScroll:true})
    }
  }
  launch.onclick=()=>open()
  box.querySelector('#closeLinks').onclick=()=>box.close()
  clear.onclick=()=>{box.close();links.withdraw()}
  box.addEventListener('click',e=>{
    if(e.target!==box)return
    const r=box.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()
  })
  return {open,refresh,close:()=>{if(box.open)box.close()}}
}
