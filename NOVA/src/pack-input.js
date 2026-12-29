// Shared intake for the browser gallery, offline wall and CLI. No file is
// resolved by name outside the files explicitly handed over by the user.
const PackInput=(()=>{
  const P=DevicePacks
  function uid(){
    const token=crypto.randomUUID?.().slice(0,8)||crypto.getRandomValues(new Uint32Array(1))[0].toString(16)
    return 'gear-'+token
  }
  function checkedBytes(file,type){
    P.check(file.size<=P.limits[type],'文件超过 '+P.limits[type]/1048576+' MB')
    return file.arrayBuffer()
  }
  function guess(name,d){
    if(d?.category!==undefined)return d.category
    if(d?.adapter)return P.builtins.find(x=>x.id===d.adapter)?.template||'other'
    const patterns=[
      ['gamepad',/手柄|摇杆|game[ _-]?pad|game[ _-]?controller|joystick/i],
      ['webcam',/摄像头|摄像机|web[ _-]?cam|camera/i],
      ['tablet',/数位板|绘图板|绘图屏|数位屏|tablet|pen[ _-]?display/i],
      ['hub',/扩展坞|集线器|分线器|usb[ _-]?hub|docking[ _-]?station/i],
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
      else throw Error('请选择 PNG、JPEG、WebP、GLB 或 NOVA JSON 文件')
    }
    P.check(files.reduce((n,f)=>n+f.size,0)<=P.limits.json,'文件合计过大，请分批添加')
    const packages=[],drivers=[]
    for(const f of json){
      const raw=await P.parseFile(f)
      P.check(raw&&typeof raw==='object'&&!Array.isArray(raw),'未识别此 JSON，请选 NOVA 设备包或驱动')
      if(raw.format==='nova-wall'||Object.hasOwn(raw,'deviceId')||/\.nova\.json$/i.test(f.name)){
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
    const file=async(f,k)=>({name:f.name,blob:new Blob([await checkedBytes(f,k)])})
    // A single handwritten card can take the explicitly selected image and
    // model. Never search the disk or silently overwrite an embedded asset.
    if(packages.length===1&&!existing&&!drivers.length&&(models.length||images.length)){
      const row=packages[0]
      P.check(models.length<=1&&images.length<=1,'一份设备卡最多配一张照片和一个 GLB 模型')
      P.check(!row.model||!models.length,'设备包已有模型，请不要重复选择 GLB')
      P.check(!row.cover||!images.length,'设备包已有封面，请不要重复选择图片')
      if(models.length)row.model=await file(models[0],'model')
      if(images.length)row.cover=await file(images[0],'cover')
      return {rows:[P.validate(row)]}
    }
    if(packages.length){
      P.check(packages.length===files.length&&!existing,'多份设备包请单独选择。设备包不能搭配独立驱动文件')
      P.collection(packages)
      return {rows:packages}
    }
    if(images.length>1&&images.length===files.length&&!existing&&!meta){
      const rows=[]
      for(const image of images)rows.push(...(await readFiles([image])).rows)
      P.collection(rows)
      return {rows}
    }
    P.check(models.length<=1&&drivers.length<=1&&images.length<=1,'每件设备限一个模型、一份驱动和一张图片。多张图片可以单独批量添加。')
    const model=models[0],photo=images[0],driver=drivers[0]?.raw
    const title=stem(model||photo)
    const label=title&&!/^(model|scene|untitled|封面|cover)$/i.test(title)?title:
      typeof driver?.name==='string'&&driver.name.trim()||stem(drivers[0]?.file)||title||'我的设备'
    const category=guess([meta?.name,title,driver?.name,stem(drivers[0]?.file)].join(' '),driver)
    const row=existing?{...existing}:{name:label.slice(0,56),category,deviceId:uid(),...meta}
    if(existing){
      P.check(files.length===1&&((model&&!row.model)||(driver&&!row.driver)||(photo&&!row.cover)),'请只选择要补充的文件')
      if(row.category==='other')row.category=category
    }
    if(driver){row.driver=driver;row.profile=undefined}
    if(model)row.model=await file(model,'model')
    if(photo)row.cover=await file(photo,'cover')
    return {rows:[P.validate(row)]}
  }
  return {uid,checkedBytes,readFiles}
})()
