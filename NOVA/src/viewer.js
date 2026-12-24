// A single renderer moves between hosts. Old scenes and listeners are released on navigation.
const NovaViewer=(()=>{
 let renderer,active,epoch=0
 const limit=(v,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi))
 const smooth=v=>v*v*(3-2*v)
 const radians=Math.PI/180
 const texturesOf=m=>m?.map
 function clear(o){
   o.ro?.disconnect()
   o.ac.abort()
   cancelAnimationFrame(o.frame)
   const mats=new Set(o.materials||[])
   o.scene?.traverse(n=>{n.geometry?.dispose();if(n.material)mats.add(n.material);n.shadow?.dispose()})
   for(const m of mats){texturesOf(m)?.dispose();m.dispose()}
   o.rig?.dispose()
   if(o.attached){renderer?.domElement.remove();renderer?.renderLists.dispose()}
 }
 function leave(){epoch++; if(active){clear(active);active=null}}
 function material(m,images,doc){
   const opt=m.pbrMetallicRoughness,c=opt.baseColorFactor
   const mat=new THREE.MeshStandardMaterial({color:new THREE.Color().fromArray(c),roughness:opt.roughnessFactor,metalness:opt.metallicFactor})
   mat.name=m.name
   if(m.doubleSided)mat.side=THREE.DoubleSide
   if(opt.baseColorTexture){
     const tx=new THREE.Texture(images[doc.textures[opt.baseColorTexture.index].source])
     tx.colorSpace=THREE.SRGBColorSpace;tx.flipY=false;tx.anisotropy=6;tx.needsUpdate=true;mat.map=tx
   }
   return mat
 }
 async function unpack(data){
   const bytes=Uint8Array.from(atob(data),x=>x.charCodeAt(0))
   const buf=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   const len=new DataView(buf).getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len)))
   const view=(id,offset=0)=>28+len+(doc.bufferViews[id].byteOffset||0)+offset
   const images=await Promise.all((doc.images||[]).map(async im=>{
     const blob=new Blob([new Uint8Array(buf,view(im.bufferView),doc.bufferViews[im.bufferView].byteLength)],{type:im.mimeType})
     const url=URL.createObjectURL(blob),img=new Image()
     try{img.src=url;await img.decode();return img}finally{URL.revokeObjectURL(url)}
   }))
   function attr(id){
     const a=doc.accessors[id],size={VEC4:4,VEC3:3,VEC2:2,SCALAR:1}[a.type]
     const Type={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType]
     return new THREE.BufferAttribute(new Type(buf,view(a.bufferView,a.byteOffset||0),a.count*size),size,!!a.normalized)
   }
   return {doc,images,attr}
 }
 async function mount(panel,p,settings,emit,fail){
   leave()
   const ticket=epoch
   const host=panel.querySelector('.host'),room=panel.querySelector('.room')
   const o=active={ac:new AbortController(),frame:0}
   const on=(target,name,f,opts={})=>target.addEventListener(name,f,{...opts,signal:o.ac.signal})
   try{
     if(!window.THREE||!window.DecompressionStream)throw Error('浏览器缺少三维模块')
     if(!renderer){
       const surface=document.createElement('canvas')
       const options={alpha:true,antialias:true,powerPreference:'high-performance'}
       const context=surface.getContext('webgl2',options)||surface.getContext('webgl',options)
       if(!context){leave();fail();return}
       renderer=new THREE.WebGLRenderer({canvas:surface,context,...options})
     }
     const T=THREE
     const {doc,images,attr}=await unpack(NOVA.files[p.assets.model])
     if(ticket!==epoch)return
     const scene=o.scene=new T.Scene(),mouse=p.template==='mouse',chroma=p.studio==='chroma',nautilus=p.id==='nautilus-980'
     const canvas=renderer.domElement
     delete canvas.dataset.lcd
     host.replaceChildren(canvas);o.attached=true
     canvas.tabIndex=0;canvas.setAttribute('aria-label',p.name+(p.showcase?' 三维模型，拖动或用方向键旋转，点击或按空格切换拆解和汇聚':' 三维模型，拖动旋转，点击部件查看，方向键旋转'))
     renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace
     renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap
     if(chroma)o.rig=mouseRig(scene,renderer,doc)
     const mats=o.materials=chroma?o.rig.mats:doc.materials.map(m=>material(m,images,doc))
     const pieces=[],byName=new Map(doc.nodes.map(n=>[n.name,n])),hits=[]
     for(const item of p.parts){
       const node=byName.get(item.modelNode)
       if(!node||node.extras.partId!==item.id)throw Error('部件未对应 '+item.id)
       const ex=node.extras,g=new T.Group()
       g.name=item.modelNode;scene.add(g)
       for(const pr of doc.meshes[node.mesh].primitives){
         const geo=new T.BufferGeometry(),a=pr.attributes
         geo.setAttribute('position',attr(a.POSITION));geo.setAttribute('normal',attr(a.NORMAL))
         if(a._OCCLUSION!=null)geo.setAttribute('m800AO',attr(a._OCCLUSION))
         if(a.TEXCOORD_0!=null)geo.setAttribute('uv',attr(a.TEXCOORD_0))
         if(a._CAVITY!=null){geo.setAttribute('aoData',attr(a._CAVITY));o.rig.prepare(geo,ex.id)}
         if(a.COLOR_0!=null){geo.setAttribute('color',attr(a.COLOR_0));mats[pr.material].vertexColors=true}
         geo.setIndex(attr(pr.indices))
         const mesh=new T.Mesh(geo,mats[pr.material]);mesh.scale.setScalar(1000)
         mesh.castShadow=mesh.receiveShadow=true;mesh.userData.part=pieces.length
         mesh.userData.detail=!!pr.extras?.detail
         g.add(mesh);hits.push(mesh)
       }
       pieces.push({g,ex,hull:Float32Array.from(ex.fitHull,v=>v*1000),macro:ex.detailHull&&Float32Array.from(ex.detailHull,v=>v*1000)})
     }
     if(nautilus)o.rig=NautilusStudio.rig(scene,renderer,mats,pieces)
     else if(p.studio==='mchose')o.rig=Mchose.rig(scene,renderer,mats,doc)
     else if(p.id==='m800-pro')o.rig=M800.rig(scene,mats)
     else if(!chroma)o.rig=keyboardRig(scene,renderer)
     const rig=o.rig,camera=nautilus?new T.PerspectiveCamera(20,1,.45,4000):new T.OrthographicCamera(-1,1,1,-1,.1,3400)
     const vec=()=>new T.Vector3(),right=vec(),up=vec(),forward=vec(),point=vec(),aim=vec(),ray=new T.Raycaster()
     const rot=new T.Quaternion(),inc=new T.Quaternion(),axisY=vec().set(0,1,0),axisX=vec().set(1,0,0)
     let w=0,h=0,t=0,dest=0,spin=false,manual=false,zoom=1,solo=-1,shadows=true,previous=0
     let light=settings.light||0
     let composed=null,transition=null
     let editingDock=false,dockView=null,closeLCD=false,screenCenter
     // Map onto the LCD mesh, under the original bezel. The top edge slopes
     // away in -Z. Project that axis before normalizing in mesh-local units.
     function installLCD(){
       const index=p.parts.findIndex(part=>part.id==='dock')
       const meshes=pieces[index]?.g.children
       const display=meshes?.find(m=>m.material.name==='display')
       const legend=meshes?.find(m=>m.material.name==='luminous')
       if(!display)return
       const original=display.material,geo=display.geometry
       geo.computeBoundingBox()
       const bounds=geo.boundingBox,extent=bounds.getSize(vec())
       screenCenter=bounds.getCenter(vec()).multiply(display.scale)
       const vertical=vec().set(0,extent.y,-extent.z),height=vertical.lengthSq()
       // A 0.075 mm lift covers the four printed corners without changing
       // the side trim, which shares their material in the original GLB.
       const rest=display.position.clone(),lift=vec().set(0,extent.z,extent.y).normalize().multiplyScalar(.075)
       const uv=[],pos=geo.getAttribute('position')
       for(let i=0;i<pos.count;i++){
         point.fromBufferAttribute(pos,i).sub(bounds.min)
         point.z-=extent.z
         uv.push(point.x/extent.x,point.dot(vertical)/height)
       }
       geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
       const texture=new T.CanvasTexture(document.createElement('canvas'))
       texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
       const lit=new T.MeshBasicMaterial({map:texture,toneMapped:false,side:original.side})
       o.materials.push(lit)
       function focusLabel(){
         const b=panel.parentElement.querySelector('#aj-focus')
         if(!b)return
         b.hidden=false;b.setAttribute('aria-pressed',String(closeLCD))
         b.textContent=closeLCD?'查看底座':'屏幕特写'
       }
       function focus(close){
         if(!dockView)dockView={solo,spin,manual,zoom,dest,q:rot.clone()}
         solo=index;spin=false;dest=t;manual=false;zoom=1;shadows=true
         closeLCD=close;focusLabel();change()
       }
       function syncScreen(){
         const editor=ajTools.editor(),opened=!!editor
         if(opened){
           if(texture.image!==editor){texture.dispose();focusLabel()}
           texture.image=editor;texture.needsUpdate=true
           display.material=lit;display.position.copy(rest).add(lift)
           if(legend)legend.visible=false
           schedule()
         }
         if(opened===editingDock)return
         editingDock=opened
         if(opened)focus(false)
         else{
           display.material=original;display.position.copy(rest)
           texture.dispose();texture.image=null
           if(legend)legend.visible=true
           if(dockView){
             ;({solo,spin,manual,zoom,dest}=dockView)
             rot.copy(dockView.q);shadows=true
           }
           closeLCD=false;change();dockView=null
         }
       }
       on(window,'nova-aj-preview',syncScreen)
       on(window,'nova-aj-focus',()=>{
         if(!editingDock)return
         focus(!closeLCD)
         if(!panel.classList.contains('large')&&matchMedia('(max-width:900px)').matches)panel.scrollIntoView({block:'start'})
       })
       syncScreen()
     }
     function exitDockFocus(){
       if(!dockView)return
       dockView=null;closeLCD=false
       const b=panel.parentElement.querySelector('#aj-focus')
       if(b){b.textContent='屏幕特写';b.setAttribute('aria-pressed','false')}
     }
     // Close focus moves the same camera around the centre of the three actual bores.
     const lensButton=nautilus?panel.querySelector('[data-do=lens]'):null
     let nearView=0,overview=null,flight=null
     function focusLabel(active){
       lensButton.setAttribute('aria-pressed',String(active))
       lensButton.querySelector('span').textContent=active?'返回整机':'灯孔特写'
       panel.classList.toggle('lens-active',active)
     }
     function focusLenses(){
       if(!nautilus||t||dest||solo>=0)return
       const close=!overview||flight?.z===0
       if(!overview)overview={q:rot.clone(),zoom}
       flight={z:close?1:0,from:nearView,time:0,rot0:rot.clone(),rot1:close?
         new T.Quaternion().setFromEuler(new T.Euler(-76*radians,-4*radians,0,'YXZ')):overview.q,
         scale0:zoom,scale1:close?1:overview.zoom}
       spin=false;manual=true;transition=null;focusLabel(close);change()
     }
     function leaveLenses(){
       if(!overview)return
       rot.copy(overview.q);zoom=overview.zoom
       flight=overview=null;nearView=0;focusLabel(false);shadows=true
     }
     function finishFlight(){
       if(!flight)return
       flight.time=500
       fly(0)
     }
     function fly(dt){
       const f=flight
       f.time+=dt
       const u=reduced?1:smooth(limit(f.time/440))
       nearView=f.from+(f.z-f.from)*u
       rot.slerpQuaternions(f.rot0,f.rot1,u)
       zoom=f.scale0+(f.scale1-f.scale0)*u
       if(u===1){if(!f.z)overview=null;flight=null;shadows=true}
     }
     function composedMove(value){
       if(t===0&&value>0)composed={q:rot.clone(),zoom}
       const goal=value===0&&composed?composed:null
       const a=p.angles[Math.round(4*value)]
       const q=goal?goal.q:new T.Quaternion().setFromEuler(new T.Euler(-a[1]*radians,a[0]*radians,0,'YXZ'))
       transition={start:t,finish:value,q0:rot.clone(),q1:q,z0:zoom,z1:goal?goal.zoom:1}
       manual=true;spin=false
     }
     const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
     function orient(){
       let a,b
       if(solo>=0){
          ;[a,b]=p.single
          if(['base','feet','controls','optics'].includes(p.parts[solo].id)){a=mouse?-38:168;b=-60}
          else if(p.parts[solo].id==='dock'){a=closeLCD?0:editingDock?-17:-25;b=closeLCD?36.5:27}
          else if(p.parts[solo].id==='grip'){a=80;b=20}
       }else{
         const arr=p.angles,z=t*(arr.length-1),i=Math.min(Math.floor(z),arr.length-2),s=smooth(z-i)
         const angles=arr[i].map((v,n)=>v+(arr[i+1][n]-v)*s)
         a=angles[0];b=angles[1]
         if(chroma&&light)b+=20*(1-limit(t*4))
       }
       rot.setFromEuler(new T.Euler(-b*radians,a*radians,0,'YXZ'))
     }
     function draw(){
       if(!w||!h)return
       if(transition){
         const f=transition,u=smooth(limit((t-f.start)/(f.finish-f.start)))
         rot.slerpQuaternions(f.q0,f.q1,u)
         zoom=f.z0+(f.z1-f.z0)*u
         if(t===f.finish){transition=null;if(!t)composed=null}
       }
       if(!manual)orient()
       right.set(1,0,0).applyQuaternion(rot);up.set(0,1,0).applyQuaternion(rot);forward.set(0,0,1).applyQuaternion(rot)
       let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
       for(const [i,{g,hull:whole,ex,macro}] of pieces.entries()){
         const detail=solo===i&&macro
         const hull=detail||whole
         if(macro)for(const mesh of g.children)mesh.visible=!detail||mesh.userData.detail
         g.visible=solo<0||solo===i
         if(!g.visible)continue
         const pos=g.position;pos.set(0,0,0)
         if(solo<0){
           if(nautilus){
             // Keep adjacent layers ordered even during a mid-flight reversal.
             const gaps=[71,78,77,74.5,76.5,75.5]
             for(const [n,gap] of gaps.entries())pos.y+=(i<=n?0.5:-0.5)*gap*smooth(limit((t-n*.047)/.765))
           }
           else if(ex.motion)for(const [a,b,x,y,z] of ex.motion){
             const weight=1000*smooth(limit((t-a)/(b-a)))
             pos.x+=weight*x;pos.y+=weight*y;pos.z+=weight*z
           }
           else pos[ex.explodeAxis]=t*1000*ex.explodeDistance
         }
         if(nautilus)continue
         for(let j=0;j<hull.length;j+=3){
           point.fromArray(hull,j).add(pos)
           const x=point.dot(right),y=point.dot(up)
           x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
         }
       }
       if(nautilus){
         NautilusStudio.frame(camera,right,up,forward,rot,pieces,solo,t,zoom,w,h,nearView)
       }else{
         if(closeLCD){
           const x=screenCenter.dot(right),y=screenCenter.dot(up)
           x0=x-12;x1=x+12;y0=y-12;y1=y+12
         }
         const baseW=solo>=0?0:mouse?147:365
         const baseH=solo>=0?0:mouse?108:189
         const usableH=w<640?Math.min(h/1.22,Math.max(h*.56,h-(w<=528?107:124))):h/1.22
         const scale=zoom*Math.min(w/Math.max((x1-x0)*1.16,baseW),h/baseH,usableH/Math.max(y1-y0,1))
         camera.right=w/scale/2;camera.left=-camera.right;camera.top=h/scale/2;camera.bottom=-camera.top
         aim.copy(right).multiplyScalar((x0+x1)/2).addScaledVector(up,(y0+y1)/2)
         camera.position.copy(aim).addScaledVector(forward,1200);camera.quaternion.copy(rot);camera.updateProjectionMatrix()
       }
       rig.update(t,solo>=0,forward.y,room,light,pieces.at(-1).g.position.y,nearView)
       renderer.shadowMap.needsUpdate=shadows&&(!nautilus||solo>=0||t<.025);shadows=false
       renderer.render(scene,camera)
       if(nautilus){canvas.dataset.view=solo<0?(nearView===1?'lights':nearView?'focusing':'board'):p.parts[solo].id;if(canvas.dataset.zoom!==zoom.toFixed(3)){canvas.dataset.zoom=zoom.toFixed(3);update()}}
       if(p.id==='aj159-apex')canvas.dataset.lcd=editingDock?(closeLCD?'detail':'preview'):'off'
       canvas.dataset.ready='1';canvas.dataset.parts=pieces.filter(v=>v.g.visible).length
       canvas.dataset.angle=rot.toArray().map(x=>x.toFixed(3)).join()
       canvas.dataset.spread=t.toFixed(4)
       canvas.dataset.offset=Math.max(...pieces.map(v=>v.g.visible?v.g.position.length():0)).toFixed(2)
     }
     function update(){emit({t,dest,solo,zoom,spin,light,editingDock:editingDock||!!dockView})}
     function schedule(){
       if(!o.frame&&active===o)o.frame=requestAnimationFrame(frame)
     }
     function frame(now){
       o.frame=0
       if(active!==o)return
       const dt=previous?limit(now-previous,0,100):16
       previous=now
       if(flight)fly(dt)
       if(t!==dest){
         const step=reduced?1:dt*settings.speed/p.duration
         t=Math.abs(t-dest)<=step?dest:t+Math.sign(dest-t)*step
         shadows=true;update()
       }
       if(spin){rot.premultiply(inc.setFromAxisAngle(axisY,-dt*.00047));manual=true}
       try{draw()}catch(e){fallback(e);return}
       if(t!==dest||spin||flight)schedule()
       else previous=0
     }
     function resize(){
       w=host.clientWidth;h=host.clientHeight
       if(!w||!h)return
       renderer.setPixelRatio(nautilus?Math.min(Math.max(devicePixelRatio,2.45),2.8,3040/Math.max(w,h)):Math.min(Math.max(devicePixelRatio,1.45),2,2200/Math.max(w,h)))
       renderer.setSize(w,h,false);schedule()
     }
     function change(){update();schedule()}
     function select(n){
       exitDockFocus()
       leaveLenses()
       transition=null
       solo=solo===n?-1:n;spin=false;dest=t;manual=false;zoom=1;shadows=true;change()
     }
     function rotate(x,y){
       finishFlight()
       transition=null;manual=true;spin=false
       rot.multiply(inc.setFromAxisAngle(axisY,-x));rot.multiply(inc.setFromAxisAngle(axisX,-y)).normalize();change()
     }
     function scale(factor){finishFlight();transition=null;zoom=limit(zoom*factor,.6,4);change()}
     function move(value,jump=false){
       exitDockFocus()
       leaveLenses()
       if(solo>=0){solo=-1;manual=false;zoom=1;shadows=true}
       if(nautilus){
         if(jump){if(value===0)composed=null;if(!t&&value>0)composed={q:rot.clone(),zoom};manual=spin=false;zoom=1;transition=null}
         else if(t!==value)composedMove(value)
       }
       dest=limit(value)
       if(jump){t=dest;shadows=true}
       change()
     }
     const api={
       move,select,scale,
       action(cmd){
         if(p.id==='m800-pro'&&cmd.startsWith('view-')){
           const a={top:[0,90],side:[-90,7],front:[180,9],bottom:[180,-90],hero:[-38,56]}[cmd.slice(5)]
           if(!a)return
           solo=-1;spin=false;manual=true;zoom=1;dest=t=0;shadows=true
           rot.setFromEuler(new T.Euler(-a[1]*radians,a[0]*radians,0,'YXZ'))
           change();return
         }
         if(cmd==='lens'){focusLenses();return}
         if(cmd==='reset')leaveLenses()
         if(cmd==='spin')finishFlight()
         if(nautilus&&['reset','spin','pause'].includes(cmd)){transition=null;if(cmd==='reset')composed=null}
         if(nautilus&&cmd==='split'&&solo>=0){select(-1);orient();if(t>0)move(0);return}
         if(cmd==='split'){if(solo>=0)select(-1);move(dest>t||dest===t&&t===1?0:1)}
         if(cmd==='pause'){dest=t;change()}
         if(cmd==='spin'){spin=!spin;change()}
         if(cmd==='reset'){manual=spin=false;zoom=1;change()}
         if(cmd==='light'){light=(light+1)%p.lights.length;settings.light=light;rig.light(light);change()}
       }
     }
     const pointers=new Map()
     let dragged=false,gap=0
     function dist(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
     on(canvas,'pointerdown',e=>{
       if(e.button!==0)return
       canvas.setPointerCapture(e.pointerId)
       pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
       dragged=pointers.size>1
       if(dragged)gap=dist()
     })
     on(canvas,'pointermove',e=>{
       const prev=pointers.get(e.pointerId)
       if(!prev)return
       const dx=e.clientX-prev.x,dy=e.clientY-prev.y
       if(!dragged&&Math.hypot(dx,dy)<5)return
       dragged=true;prev.x=e.clientX;prev.y=e.clientY
       if(pointers.size>1){const g=dist();scale(g/Math.max(1,gap));gap=g;return}
       const k=2*Math.PI/Math.max(380,Math.min(w,h)*1.15)
       rotate(dx*k,dy*k)
     })
     on(canvas,'pointerup',e=>{
       if(!pointers.delete(e.pointerId)||dragged||pointers.size)return
       if(solo>=0){select(-1);return}
       if(p.showcase||t!==dest||t===0){api.action('split');return}
       const rect=canvas.getBoundingClientRect()
       ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.x)/rect.width-1,1-2*(e.clientY-rect.y)/rect.height),camera)
       const hit=ray.intersectObjects(hits,false)[0]
       if(hit)select(hit.object.userData.part);else move(0)
     })
     for(const ev of ['pointercancel','lostpointercapture'])on(canvas,ev,e=>{if(pointers.delete(e.pointerId))dragged=true})
     on(canvas,'wheel',e=>{e.preventDefault();scale(Math.exp(limit(-e.deltaY*.0015,-.35,.35)))},{passive:false})
     on(canvas,'keydown',e=>{
       const moves={ArrowUp:[0,-.19],ArrowDown:[0,.19],ArrowLeft:[-.19,0],ArrowRight:[.19,0]}
       if(moves[e.key]){e.preventDefault();rotate(...moves[e.key])}
       else if(e.key==='Enter'||e.key===' '){e.preventDefault();api.action('split')}
     })
     on(canvas,'webglcontextlost',e=>{e.preventDefault();fallback(Error('图形上下文中断'))})
     if(p.id==='m800-pro'){
       on(window,'nova-m800-studio',change)
       on(window,'nova-m800-snapshot',()=>{draw(); M800.capture(canvas,room,light)})
     }
     rig.light(light)
     orient()
     if(p.id==='aj159-apex')installLCD()
     o.ro=new ResizeObserver(resize);o.ro.observe(host)
     resize();draw();update()
     return api
   }catch(e){fallback(e)}
   function fallback(e){
     if(ticket!==epoch)return
     console.warn('静态预览',e.message)
     leave();renderer?.dispose();renderer=null;fail()
   }
 }
 return {mount,leave}
})()
