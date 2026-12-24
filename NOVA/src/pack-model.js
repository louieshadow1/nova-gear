// Restricted, local GLB 2.0 reader. No URL resolver, external resources or script hooks.
const PackModel=(()=>{
  const {check,category}=DevicePacks
  const uint=n=>Number.isSafeInteger(n)&&n>=0
  const vec=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<1e10)
  function item(list,i){
    check(Array.isArray(list)&&uint(i)&&i<list.length&&list[i]!=null,'GLB 索引越界')
    return list[i]
  }
  async function raster(blob,header){
    // Decode only recognized raster formats, never SVG supplied by a device package.
    const b=header||new Uint8Array(await blob.slice(0,262144).arrayBuffer()),v=new DataView(b.buffer,b.byteOffset,b.byteLength)
    const text=(i,n)=>String.fromCharCode(...b.subarray(i,i+n))
    let w,h,mime
    if(b.length>=24&&v.getUint32(0)===0x89504e47&&text(12,4)==='IHDR'){
      mime='image/png';w=v.getUint32(16);h=v.getUint32(20)
    }else if(b.length>=30&&text(0,4)==='RIFF'&&text(8,4)==='WEBP'){
      mime='image/webp'
      if(text(12,4)==='VP8X'){w=1+(v.getUint32(24,true)&0xffffff);h=1+b[27]+256*b[28]+65536*b[29]}
      if(text(12,4)==='VP8 '){w=v.getUint16(26,true)&16383;h=v.getUint16(28,true)&16383}
      if(text(12,4)==='VP8L'){w=1+(v.getUint32(21,true)&16383);h=1+((v.getUint32(21,true)>>>14)&16383)}
    }else if(b[0]===255&&b[1]===216){
      mime='image/jpeg'
      for(let i=2;i+9<b.length&&b[i]===255;){
        if([192,193,194].includes(b[i+1])){h=v.getUint16(i+5);w=v.getUint16(i+7);break}
        i+=2+v.getUint16(i+2)
      }
    }
    check(w&&h&&w<=8192&&h<=8192&&w*h<=16777216,'图片无效或过大，请使用 1600 万像素以内的 PNG、JPEG 或 WebP')
    return {blob:blob.slice(0,blob.size,mime),pixels:w*h,w,h}
  }
  async function bitmap(blob){
    const image=new Image(),url=URL.createObjectURL(blob)
    try{image.src=url;await image.decode();return image}
    catch{throw Error('图片或纹理解码失败')}
    finally{URL.revokeObjectURL(url)}
  }
  async function cover(blob){
    const info=await raster(blob)
    await bitmap(info.blob)
    return info.blob
  }
  function parse(buf){
    const v=new DataView(buf),u=i=>v.getUint32(i,true)
    check(buf.byteLength>=40&&u(0)===0x46546c67&&u(4)===2&&u(8)===buf.byteLength&&u(16)===0x4e4f534a,'文件不是完整的 GLB 2.0 模型')
    const len=u(12),start=28+len
    check(len%4===0&&len<=8*1048576&&start<buf.byteLength&&u(start-4)===0x004e4942&&u(start-8)+start===buf.byteLength,'请将模型打包为带内嵌网格的单文件 GLB')
    const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buf,20,len)))
    check(doc.asset?.version==='2.0'&&doc.buffers?.length===1&&uint(doc.buffers[0].byteLength)&&doc.buffers[0].byteLength<=buf.byteLength-start,'GLB 缓冲区无效')
    check(![...doc.buffers,...doc.images||[]].some(x=>'uri' in x),'仅支持内嵌资源，请在导出 GLB 时打包所有贴图')
    check(!(doc.extensionsRequired||[]).some(k=>!['KHR_materials_unlit','KHR_mesh_quantization'].includes(k)),'请导出无 Draco、Meshopt 或其他必需扩展的普通 GLB')
    check(doc.nodes?.length<=4096&&doc.meshes?.length<=1024&&(doc.images||[]).length<=32,'GLB 缺少网格，或节点、纹理数量超过限制')
    const view=i=>{
      const a=item(doc.bufferViews,i),offset=a.byteOffset??0
      check(a.buffer===0&&uint(offset)&&uint(a.byteLength)&&offset+a.byteLength<=doc.buffers[0].byteLength&&!a.extensions?.EXT_meshopt_compression,'GLB 数据区越界或已压缩')
      return {offset:start+offset,len:a.byteLength,stride:a.byteStride}
    }
    let budget=96*1048576
    const cache=new Map()
    function attr(i,types,index=false){
      const a=item(doc.accessors,i),b=view(a.bufferView)
      const cls=new Map([[5120,Int8Array],[5121,Uint8Array],[5122,Int16Array],[5123,Uint16Array],[5125,Uint32Array],[5126,Float32Array]]).get(a.componentType)
      check(cls&&types.includes(a.type)&&!a.sparse&&uint(a.count)&&a.count>0,'不支持的 GLB 顶点格式或稀疏数据')
      if(index)check([5121,5123,5125].includes(a.componentType)&&!a.normalized,'三角形索引格式错误')
      if(cache.has(i))return cache.get(i)
      const size={VEC4:4,VEC3:3,VEC2:2,SCALAR:1}[a.type],unit=cls.BYTES_PER_ELEMENT
      const packed=size*unit,stride=b.stride??packed,offset=a.byteOffset??0
      check(uint(offset)&&uint(stride)&&stride>=packed&&stride<=252&&stride%unit===0&&
        offset+stride*(a.count-1)+packed<=b.len&&(b.offset+offset)%unit===0,'GLB 顶点数据越界')
      budget-=a.count*packed
      check(budget>=0,'解包后的网格太大，请先精简')
      const start=b.offset+offset
      let data
      if(stride===packed)data=new cls(buf,start,a.count*size)
      else{
        const src=new cls(buf,start,(a.count-1)*stride/unit+size)
        data=new cls(a.count*size)
        for(let k=0;k<a.count;k++)for(let j=0;j<size;j++)data[k*size+j]=src[k*stride/unit+j]
      }
      if(cls===Float32Array)for(let j=0;j<data.length;j++)check(Number.isFinite(data[j])&&Math.abs(data[j])<1e12,'GLB 存在异常坐标')
      const out=new THREE.BufferAttribute(data,size,!!a.normalized)
      cache.set(i,out)
      return out
    }
    return {doc,view,attr}
  }
  function dispose(scene){
    const materials=new Set(),textures=new Set()
    scene.traverse(n=>{
      if(n.geometry)n.geometry.dispose()
      if(n.material)materials.add(n.material)
    })
    for(const mat of materials){if(mat.map)textures.add(mat.map);mat.dispose()}
    for(const tex of textures)tex.dispose()
  }
  async function load(row,{structureOnly=false}={}){
    const T=THREE,scene=new T.Scene(),group=new T.Group(),parts=[],hits=[],images=[],textures=new Map()
    scene.add(group)
    try{
      const buf=await row.model.blob.arrayBuffer()
      const {doc,view,attr}=parse(buf)
      let pixels=0,decoded=0,tris=0
      for(const img of doc.images||[]){
        const b=view(img.bufferView),bytes=new Uint8Array(buf,b.offset,b.len)
        const r=await raster(new Blob([bytes]),bytes.subarray(0,262144))
        // Downsample a large texture before retaining it. The original GLB stays intact.
        const scale=Math.min(1,2048/Math.max(r.w,r.h))
        const width=Math.max(1,Math.round(r.w*scale)),height=Math.max(1,Math.round(r.h*scale))
        pixels+=r.pixels;decoded+=width*height
        check(pixels<=67108864&&decoded<=33554432,'纹理总尺寸超过限制')
        // The offline kit checker validates headers and geometry without a browser decoder.
        if(structureOnly){images.push(r);continue}
        const source=await bitmap(r.blob)
        if(scale===1)images.push(source)
        else{
          const surface=document.createElement('canvas')
          surface.width=width;surface.height=height
          surface.getContext('2d').drawImage(source,0,0,width,height)
          images.push(surface)
        }
      }
      function material(primitive){
        const o=primitive.material==null?{}:item(doc.materials,primitive.material)
        const p=o.pbrMetallicRoughness||{},f=p.baseColorFactor||[.75,.79,.84,1]
        check(vec(f,4),'GLB 颜色无效')
        const clamp=v=>T.MathUtils.clamp(Number.isFinite(v)?v:0,0,1)
        const m=new T.MeshStandardMaterial({
          color:new T.Color().fromArray(f),roughness:Math.max(.18,clamp(p.roughnessFactor??.52)),
          metalness:clamp(p.metallicFactor)*.68,side:o.doubleSided?T.DoubleSide:T.FrontSide,
          transparent:o.alphaMode==='BLEND',opacity:o.alphaMode==='BLEND'?clamp(f[3]):1,
          alphaTest:o.alphaMode==='MASK'?clamp(o.alphaCutoff??.5):0,
          vertexColors:primitive.attributes.COLOR_0!=null
        })
        if(vec(o.emissiveFactor,3))m.emissive.fromArray(o.emissiveFactor)
        if(p.baseColorTexture){
          const n=item(doc.textures,p.baseColorTexture.index).source
          if(!textures.has(n)){
            const tx=new T.Texture(item(images,n))
            tx.flipY=false;tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.needsUpdate=true
            textures.set(n,tx)
          }
          m.map=textures.get(n)
        }
        return m
      }
      const seen=new Set(),template=category(row.category),names=template[2].split(' ')
      function visit(id,parent,depth){
        check(!seen.has(id)&&depth<80,'GLB 节点循环、重复或嵌套过深')
        seen.add(id)
        const n=item(doc.nodes,id),local=new T.Matrix4()
        if(n.matrix){check(vec(n.matrix,16),'节点矩阵无效');local.fromArray(n.matrix)}
        else{
          const tr=n.translation??[0,0,0],r=n.rotation??[0,0,0,1],s=n.scale??[1,1,1]
          check(vec(tr,3)&&vec(r,4)&&vec(s,3),'节点变换无效')
          local.compose(new T.Vector3(...tr),new T.Quaternion(...r).normalize(),new T.Vector3(...s))
        }
        const world=parent.clone().multiply(local)
        if(n.mesh!=null){
          const mesh=item(doc.meshes,n.mesh),part=new T.Group(),ex=n.extras||{}
          check(parts.length<512&&Array.isArray(mesh.primitives)&&mesh.primitives.length,'模型网格节点为空或超过 512 个')
          part.matrix.copy(world);part.matrixAutoUpdate=false
          const move=new T.Group()
          group.add(move);move.add(part)
          const label=[n.name,mesh.name,names[parts.length]].find(x=>typeof x==='string'&&x.trim())
          parts.push({name:(label||'部件 '+(parts.length+1)).replace(/^part_/,'').slice(0,72),move,ex,id:parts.length})
          for(const pr of mesh.primitives){
            check(hits.length<3000&&(pr.mode??4)===4&&!pr.extensions?.KHR_draco_mesh_compression,'仅支持未压缩的三角面网格，最多 3000 个绘制单元')
            const geo=new T.BufferGeometry(),a=pr.attributes,pos=attr(a.POSITION,['VEC3'])
            geo.setAttribute('position',pos)
            for(const [k,prop,types] of [['NORMAL','normal',['VEC3']],['TEXCOORD_0','uv',['VEC2']],['COLOR_0','color',['VEC3','VEC4']]]){
              if(a[k]!=null){
                const data=attr(a[k],types)
                check(data.count===pos.count,'顶点属性数量不匹配');geo.setAttribute(prop,data)
              }
            }
            if(pr.indices!=null){
              const ix=attr(pr.indices,['SCALAR'],true)
              for(let j=0;j<ix.count;j++)check(ix.array[j]<pos.count,'网格索引越界')
              geo.setIndex(ix)
            }
            const count=geo.index?.count??pos.count
            tris+=count/3
            check(count%3===0&&tris<=2600000,'三角面不完整或超过 260 万面')
            if(!geo.attributes.normal)geo.computeVertexNormals()
            const object=new T.Mesh(geo,material(pr))
            object.userData.part=parts.length-1
            part.add(object);hits.push(object)
          }
        }
        for(const child of n.children||[])visit(child,world,depth+1)
      }
      for(const i of item(doc.scenes,doc.scene??0).nodes)visit(i,new T.Matrix4(),0)
      check(parts.length,'默认场景没有可显示的网格')
      const bounds=new T.Box3().setFromObject(group),center=bounds.getCenter(new T.Vector3())
      const size=bounds.getSize(new T.Vector3()).length()
      check(Number.isFinite(size)&&size>1e-10&&size<1e12,'模型没有有效尺寸')
      const axes=['x','y','z']
      parts.forEach((p,i)=>{
        const a=axes.includes(p.ex.explodeAxis)?p.ex.explodeAxis:template[3]
        const distance=p.ex.explodeDistance
        const delta=Number.isFinite(distance)&&Math.abs(distance)<=size*5?distance:
          (i-(parts.length-1)/2)*size*Math.min(.24,1.95/parts.length)
        p.shift=new T.Vector3();p.shift[a]=delta
        p.bounds=new T.Box3().setFromObject(p.move)
      })
      if(parts.length>1&&parts.every(p=>p.shift.equals(parts[0].shift))){
        parts.forEach((p,i)=>p.shift[template[3]]=(i-(parts.length-1)/2)*size*Math.min(.24,1.95/parts.length))
      }
      const sun=new T.DirectionalLight(0xfff6ed,1.6),rim=new T.DirectionalLight(0xdaedff,1.12),fill=new T.DirectionalLight(0xe8f1ff,.68)
      sun.position.set(-3,6,4);rim.position.set(1,4,-5);fill.position.set(3,1,3)
      scene.add(new T.HemisphereLight(0xffffff,0xbfc9da,1.24),sun,rim,fill)
      const camera=new T.OrthographicCamera(-1,1,1,-1,.01,100)
      const home=row.category==='keyboard'||row.category==='pad'?[.12,1.04]:row.category==='mouse'?[.48,1.03]:[-.58,.48]
      function frame(yaw,pitch,t,solo,zoom,w,h){
        const box=new T.Box3()
        for(const p of parts){
          p.move.visible=solo<0||p.id===solo
          p.move.position.copy(p.shift).multiplyScalar(t)
          if(p.move.visible)box.union(p.bounds.clone().translate(p.move.position))
        }
        const length=Math.max(size*.005,box.getSize(new T.Vector3()).length())
        const ratio=w/h
        group.position.copy(box.getCenter(center)).multiplyScalar(-1/length)
        group.scale.setScalar(1/length)
        camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(5)
        camera.lookAt(0,0,0)
        camera.updateMatrixWorld()
        // Fit projected part bounds, preserving the original scale between frames.
        const projected=new T.Box3()
        group.updateMatrixWorld()
        for(const p of parts)if(p.move.visible){
          projected.union(p.bounds.clone().translate(p.move.position).applyMatrix4(group.matrixWorld).applyMatrix4(camera.matrixWorldInverse))
        }
        const ext=projected.getSize(new T.Vector3()),mid=projected.getCenter(new T.Vector3())
        const half=Math.max(ext.y,ext.x/ratio,.025)*.56/zoom
        camera.left=mid.x-half*ratio;camera.right=mid.x+half*ratio
        camera.top=mid.y+half;camera.bottom=mid.y-half;camera.updateProjectionMatrix()
      }
      function color(value){
        if(!/^#[0-9a-f]{6}$/i.test(value))return
        for(const p of parts)if(p.ex.novaColor==='setRgb')p.move.traverse(child=>{
          if(child.isMesh){
            child.material.color.set(value)
            child.material.emissive.set(value).multiplyScalar(.55)
          }
        })
      }
      color(row.profile?.setRgb)
      return {scene,camera,home,frame,parts,hits,tris,color,close:()=>dispose(scene)}
    }catch(e){dispose(scene);throw Error('模型无法载入。'+e.message.slice(0,112))}
  }
  let renderer
  function draw(model,w,h,yaw,pitch,t=0,solo=-1,zoom=1){
    if(!renderer)renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
    if(renderer.getContext().isContextLost())throw Error('WebGL 不可用')
    renderer.setSize(w,h,false)
    model.frame(yaw,pitch,t,solo,zoom,w,h)
    renderer.render(model.scene,model.camera)
    return renderer.domElement
  }
  async function inspect(row,{structureOnly=false}={}){
    if(row.cover){
      if(structureOnly)await raster(row.cover.blob)
      else row.cover.blob=await cover(row.cover.blob)
    }
    if(!row.model)return {names:[],tris:0}
    const model=await load(row,{structureOnly})
    try{
      const result={names:model.parts.map(x=>x.name),tris:model.tris}
      if(!row.cover&&!structureOnly){
        try{
          const canvas=draw(model,800,580,...model.home)
          const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.94))
          if(blob)row.cover={name:'preview.webp',blob}
        }catch{result.noPreview=true}
      }
      return result
    }finally{model.close()}
  }
  function attach(host,model,report){
    const ac=new AbortController(),on=(el,k,fn,opt)=>el.addEventListener(k,fn,{...opt,signal:ac.signal})
    let [yaw,pitch]=model.home,zoom=1,solo=-1,t=0,dest=0,spin=false,drag,raf=0,last=0,dead=false
    const canvas=draw(model,2,2,yaw,pitch)
    host.replaceChildren(canvas);canvas.tabIndex=0;canvas.setAttribute('aria-label','拖动旋转，滚轮缩放，点击查看单件')
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    function paint(now){
      raf=0
      if(dead)return
      const dt=Math.min(60,now-(last||now));last=now
      if(spin)yaw+=dt*.00042
      if(t!==dest)t=reduced.matches?dest:t+Math.sign(dest-t)*Math.min(Math.abs(dest-t),dt/760)
      const ratio=Math.min(devicePixelRatio,2)
      draw(model,Math.max(1,Math.round(host.clientWidth*ratio)),Math.max(1,Math.round(host.clientHeight*ratio)),yaw,pitch,t,solo,zoom)
      report({t,dest,solo,spin,zoom})
      if(t!==dest||spin)paintSoon()
    }
    function paintSoon(){if(!raf&&!dead)raf=requestAnimationFrame(paint)}
    const resize=new ResizeObserver(paintSoon)
    resize.observe(host);paintSoon()
    function select(index){solo=solo===index?-1:index;zoom=1;paintSoon()}
    const scale=f=>{zoom=THREE.MathUtils.clamp(zoom*f,.45,4);paintSoon()}
    const tilt=delta=>{pitch=THREE.MathUtils.clamp(pitch+delta,-1.55,1.55);paintSoon()}
    on(canvas,'wheel',e=>{e.preventDefault();scale(e.deltaY>0?.9:1.1)},{passive:false})
    on(canvas,'pointerdown',e=>{
      canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId};spin=false;paintSoon()
    })
    on(canvas,'pointermove',e=>{
      if(drag?.id!==e.pointerId)return
      yaw=drag.yaw-(e.clientX-drag.x)*.009;pitch=drag.pitch;tilt((e.clientY-drag.y)*.009)
    })
    on(canvas,'pointercancel',()=>drag=null)
    on(canvas,'pointerup',e=>{
      if(drag?.id!==e.pointerId)return
      const tap=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5;drag=null
      if(!tap||model.parts.length===1)return
      if(solo>=0){select(-1);return}
      const rect=canvas.getBoundingClientRect(),ray=new THREE.Raycaster()
      ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},model.camera)
      const pick=ray.intersectObjects(model.hits,false)[0]
      if(pick)select(pick.object.userData.part)
    })
    on(canvas,'keydown',e=>{
      if(!e.key.startsWith('Arrow'))return
      e.preventDefault()
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){yaw+=e.key==='ArrowLeft'?.16:-.16;paintSoon()}
      else tilt(e.key==='ArrowDown'?-.16:.16)
    })
    return {
      select,scale,color(value){model.color(value);paintSoon()},move(value){solo=-1;t=dest=value;paintSoon()},
      action(k){
        if(k==='spin')spin=!spin
        if(k==='reset'){[yaw,pitch]=model.home;zoom=1;spin=false;solo=-1;t=dest=0}
        if(k==='split'&&model.parts.length>1){solo=-1;dest=dest>.5?0:1;zoom=1}
        paintSoon()
      },
      close(){dead=true;cancelAnimationFrame(raf);ac.abort();resize.disconnect();model.close();canvas.remove();renderer.renderLists.dispose()}
    }
  }
  return {inspect,load,attach}
})()
