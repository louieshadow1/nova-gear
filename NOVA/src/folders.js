// Only read matching files directly inside the two device folders.
const DeviceFolders=(()=>{
  const P=DevicePacks,check=P.check
  const role=name=>/^(外观|appearance)$/i.test(name)?'skin':/^(驱动|driver)$/i.test(name)?'driver':null
  const hint='请拖入「外观」和「驱动」，或选择包含它们的上级文件夹'
  const bound=n=>check(n<=512,'目录内容太多，请单独整理一件设备的外观和驱动')
  function capture(dt){
    // The drag data store is readable only during the synchronous drop event.
    const files=[...dt.files],items=[...dt.items||[]].filter(i=>i.kind==='file')
    const entries=items.map(i=>i.getAsEntry?.()||i.webkitGetAsEntry?.())
    const hasFolder=entries.some(e=>e?.isDirectory)
    // A file:// preview can expose entries but fail to enumerate them.
    // Prefer read handles whenever available, in both the EXE and the offline page.
    if(items.length&&items.every(i=>i.getAsFileSystemHandle)&&(hasFolder||entries.some(e=>!e))){
      return Promise.all(items.map(async(i,n)=>{
        try{return (await i.getAsFileSystemHandle())||entries[n]}
        catch(error){
          if(error.name==='NotAllowedError'||error.name==='SecurityError')throw error
          return entries[n]
        }
      })).then(roots=>hasFolder||roots.some(isDir)?{roots}:{files})
    }
    return Promise.resolve(hasFolder?{roots:entries}:{files})
  }
  const isDir=e=>e?.isDirectory||e?.kind==='directory'
  const isFile=e=>e?.isFile||e?.kind==='file'
  async function fileOf(entry){
    if(!entry)return null
    if(entry.getFile)return entry.getFile()
    if(entry.file)return new Promise((ok,fail)=>entry.file(ok,fail))
    return entry
  }
  async function list(dir){
    const children=[]
    if(dir.createReader){
      const reader=dir.createReader()
      // Chromium can return multiple batches. Only the empty one ends the listing.
      for(;;){
        const batch=await new Promise((ok,fail)=>reader.readEntries(ok,fail))
        if(!batch.length)break
        bound(children.length+batch.length)
        children.push(...batch)
      }
    }else{
      for await(const item of dir.values()){bound(children.length+1);children.push(item)}
    }
    return children
  }
  function reserve(groups,k,files){
    check(!groups[k],'发现多个同类文件夹，一次只添加一件设备')
    groups[k]=files
  }
  async function fromDrop(roots){
    check(roots.length<=2&&roots.every(isDir),'请只拖入一套文件夹，散装文件请分开添加')
    if(roots.length===1&&!role(roots[0].name)){
      roots=(await list(roots[0])).filter(e=>isDir(e)&&role(e.name))
      check(roots.length,hint)
    }
    const groups={}
    for(const dir of roots){
      const k=role(dir.name)
      check(k,hint)
      reserve(groups,k,(await list(dir)).filter(isFile))
    }
    return extract(groups)
  }
  function fromPicker(files){
    // webkitdirectory exposes a flattened list. Rebuild just the same two levels.
    const groups={},byPath=new Map()
    for(const file of files){
      const path=file.webkitRelativePath.split('/')
      const level=role(path[0])?0:1
      if(path.length!==level+2)continue
      const k=role(path[level])
      if(!k)continue
      const key=path.slice(0,level+1).join('/')
      if(!byPath.has(key)){
        const group=[]
        reserve(groups,k,group)
        byPath.set(key,group)
      }
      const group=byPath.get(key)
      bound(group.length+1);group.push(file)
    }
    check(groups.skin||groups.driver,hint)
    return extract(groups)
  }
  const matches=(files,re)=>files.filter(f=>!/^[.~]/.test(f.name)&&re.test(f.name))
  function one(arr,msg){
    check(arr.length<=1,msg)
    return arr[0]
  }
  async function extract({skin,driver}){
    const pair={}
    if(skin){
      const glb=await fileOf(one(matches(skin,/\.glb$/i),'「外观」里有多个 GLB，请只保留一个组装模型'))
      const pics=matches(skin,/\.(?:png|webp|jpe?g)$/i)
      const cover=await fileOf(one(matches(pics,/^(?:封面|cover)\./i),'请只保留一张名为封面或 cover 的图片')||
        (pics.length===1&&!/(拆解|爆炸|exploded)/i.test(pics[0].name)?pics[0]:null))
      check(glb||cover,'「外观」第一层需要一个 GLB 模型，或一张封面图搭配驱动')
      if(glb)check(glb.size&&glb.size<=P.limits.model,'模型为空或超过 48 MB')
      if(cover)check(cover.size&&cover.size<=P.limits.cover,'封面为空或超过 6 MB')
      const info=one(matches(skin,/^(设备|device)\.json$/i),'「外观」中只需一份设备信息')
      const meta=info?await P.parseFile(await fileOf(info),P.limits.driver):{}
      check(meta&&typeof meta==='object'&&!Array.isArray(meta)&&Object.keys(meta).every(k=>
        ['schemaVersion','name','category','description','deviceId'].includes(k)),
        '设备信息只填写名称、品类、简介、设备 ID 与版本')
      pair.skin={meta,files:[glb,cover].filter(Boolean),hasModel:!!glb}
    }
    if(driver){
      const json=matches(driver,/\.json$/i).filter(f=>!/^nova-(adapter\.|request-|reply-)|\.profile\.json$/i.test(f.name))
      const named=matches(json,/(^驱动|^driver|\.driver)\.json$/i)
      const file=one(named.length?named:json,'发现多份 JSON，请只将要用的那份命名为 driver.json 或 型号.driver.json')
      check(file,'「驱动」第一层需要一份独立的 NOVA 驱动 JSON，不支持安装程序')
      check(!/\.nova\.json$/i.test(file.name),'请把完整设备包单独拖到墙上。「驱动」中只放独立驱动 JSON')
      const data=await fileOf(file)
      check(data.size&&data.size<=P.limits.driver,'驱动 JSON 为空或超过 128 KB')
      pair.driver=data
    }
    return pair
  }
  return {capture,fromDrop,fromPicker}
})()
