/* Nautilus product photography. All units below are mm apart from glTF vertex coordinates. */
const NautilusStudio=(()=>{
 const T=window.THREE;
 const ports=T?new T.Vector3(147.6375,24.2,-40.48125):null
 const smooth=(x)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 function finish(m){
   const id=parseInt(m.name,10)
   if([6,7].includes(id)){
     m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1
     m.emissive.copy(m.color).multiplyScalar(.19)
     return
   }
   if(![1,3,4,5,15,23,24,25,26].includes(id))return
   const cap=[3,4,5].includes(id)
   if(cap)m.roughness=Math.max(m.roughness,.44)
   m.customProgramCacheKey=()=>cap?'nautilus.cap.2':'nautilus.matte.2'
   m.onBeforeCompile=s=>{
     s.vertexShader='varying vec3 mould;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n mould = position * 1000.;')
     s.fragmentShader=`varying vec3 mould;
       float stipple(vec3 p){
         p=fract(p*vec3(.1031,.1030,.0973));
         p+=dot(p,p.yzx+33.33);
         return fract((p.x+p.y)*p.z)-.5;
       }
       `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       vec3 cell=floor(mould*16.);
       float atten=.54-.37*smoothstep(.6,3.5,length(fwidth(mould*18.)));
       float dotNoise=stipple(cell)*atten;
       roughnessFactor=clamp(roughnessFactor+.095*dotNoise,.22,.94);
       diffuseColor.rgb*=1.+dotNoise*.132;
       ${cap?'float skirt=mould.y+.073*mould.z;diffuseColor.rgb*=.125+.875*smoothstep(20.9,29.9,skirt);':''}
     `).replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       vec3 perturb=vec3(dotNoise,stipple(cell+1.)*atten,stipple(cell+7.)*atten);
       normal=normalize(normal+.048*mat3(viewMatrix)*perturb);
     `)
   }
 }
 function rig(scene,renderer,mats,pieces){
    renderer.toneMapping=T.NoToneMapping;renderer.toneMappingExposure=1
    renderer.shadowMap.type=T.PCFShadowMap
    const hemi=new T.HemisphereLight(0xf1f6ff,0xffdfb5,1.11)
    scene.add(hemi)
    function spot(rgb,p,x,y,z){
      const l=new T.DirectionalLight(rgb,p);l.position.set(x,y,z);scene.add(l);return l
    }
    const key=spot(0xfff6e6,2.04,615,530,-176)
    const fill=spot(0xf2f6ff,.84,-220,260,510)
    spot(0xe1efff,.66,-420,300,-355)
    const bounce=spot(0xffdc9b,1.2,40,-520,115)
    key.castShadow=true
    scene.add(key.target)
    key.shadow.mapSize.set(2048,2048);key.shadow.radius=3.7
    let micro=null
    const anchor=new T.Vector3()
    const box=new T.Box3()
    for(const mesh of pieces[2].g.children)if(mesh.userData.detail){
       mesh.geometry.computeBoundingBox()
       box.union(mesh.geometry.boundingBox)
    }
    box.getCenter(anchor).multiplyScalar(1000)
    function shadowFit(small){
       if(micro===small)return
       micro=small
       const r=small===2?69:small===1?18:235
       key.target.position.copy(small===2?ports:small===1?anchor:new T.Vector3(0,12,0))
       key.position.set(615,530,-176).add(key.target.position)
       Object.assign(key.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:small?705:342,far:small?974:1390})
       key.shadow.camera.updateProjectionMatrix()
       key.shadow.bias=small?-.000062:-.000096;key.shadow.normalBias=small?.015:.127
    }
    mats.forEach(finish)
    // A broad leftward penumbra with a narrow, separate contact edge.
    const sh=new T.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{opacity:{value:1},direction:{value:1}},
      vertexShader:`varying vec2 local;
        void main(){local=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 local;uniform float opacity;uniform float direction;
        float sheet(vec2 p,vec2 d,float blur){
           vec2 b=abs(p)-d+3.1;
           float sdf=length(max(b,vec2(0.)))+min(max(b.x,b.y),0.)-3.1;
           return 1.-smoothstep(-blur,blur,sdf);
        }
        void main(){
          float castShade=sheet(local+vec2(21.,2.)*direction,vec2(205.,73.),14.);
          float ao=sheet(local+vec2(6.,1.6),vec2(195.,73.),15.);
          float touch=sheet(local+vec2(1.3,1.),vec2(193.2,72.6),4.);
          gl_FragColor=vec4(.42,.201,.021,opacity*(.237*castShade+.196*ao+.29*touch));
        }`})
    const ground=new T.Mesh(new T.PlaneGeometry(630,310),sh);
    ground.rotation.x=-Math.PI/2;scene.add(ground)
    return {
      light(i){
        key.color.setHex(i?0xf4f9ff:0xfff6e6);key.intensity=i?1.52:2.04
        hemi.color.setHex(i?0xe0efff:0xf1f6ff);hemi.groundColor.setHex(i?0xccddf5:0xffdfb5)
        hemi.intensity=i?1.37:1.11;fill.intensity=i?0.96:.84
        sh.uniforms.direction.value=i?0.45:1
      },
      update(t,solo,y,room,i,base,detail){
        room.style.opacity=0
        bounce.intensity=.035+1.22*smooth((.16-y)/.52)
        room.parentElement.style.setProperty('--lift',solo?1:smooth(t/.25))
        shadowFit(solo&&pieces[2].g.visible?1:detail===1?2:0)
        ground.visible=!solo&&y>0&&(i===1||t>0)
        ground.position.y=base-.2
        sh.uniforms.opacity.value=smooth(y/.24)*(i?1:smooth(t/.25))*(1-.38*smooth(t/.42))*(i?0.7:1)
        for(const {g} of pieces)for(const m of g.children){
          const print=[6,7].includes(parseInt(m.material.name,10))
          m.receiveShadow=!print&&(solo||t<.025)
          m.castShadow=!print
       }
      },dispose(){}
    }
 }
 // Perspective fit uses the actual visible hull of each moving piece. The macro view has its own pivot.
 function frame(camera,right,up,forward,rot,pieces,solo,t,zoom,w,h,detail){
    const mid=new T.Vector3(),box=new T.Box3(),v=new T.Vector3(),pts=[]
    for(const [i,o] of pieces.entries())if(o.g.visible){
       const a=solo===i&&o.macro||o.hull
       for(let j=0;j<a.length;j+=3){
          v.fromArray(a,j).add(o.g.position)
          box.expandByPoint(v);pts.push(v.clone())
       }
    }
    box.getCenter(mid)
    const d=solo===2?85:1050+1010*smooth(t)-740*detail
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
    for(const pt of pts){
       pt.sub(mid)
       const scale=d/(d-pt.dot(forward)),x=pt.dot(right)*scale,y=pt.dot(up)*scale
       minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)
    }
    const compact=w<580,limitH=Math.max(h*.49,h-(compact?103:h<430?106:128))
    const inset=compact?1.082:1.108
    const whole=Math.max((maxX-minX)*inset,(maxY-minY)*w/limitH,solo===2?24:256)
    const span=(whole*(1-detail)+detail*Math.max(106,56*w/h))/zoom
    mid.lerp(ports,detail)
    camera.position.copy(mid).addScaledVector(forward,d);camera.quaternion.copy(rot)
    camera.aspect=w/h;camera.fov=2*Math.atan(span/(2*d*camera.aspect))*180/Math.PI
    camera.updateProjectionMatrix()
    const m=camera.projectionMatrix.elements
    m[8]=(minX+maxX)*(1-detail)/span
    m[9]=(minY+maxY)*(1-detail)*camera.aspect/span
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 }
 function dress(panel){
   const stage=panel.querySelector('.stage'), tools=stage.querySelector('.tools')
   const second=tools.querySelector('div')
   second.prepend(tools.querySelector('button.tool'))
   const symbol=(path)=>'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
   const lens=symbol('M23 13A10 10 0 1 1 3 13a10 10 0 1 1 20 0M20 20l9 9M8 13h.2M13 13h.2M18 13h.2')
   const stem=symbol('M3 15 6 8h6m8 0h6l3 7v10H3zM3 16h26M10 7h4V3h4v4h4v4h-4v4h-4v-4h-4zM7 20v2m18-2v2M9 25v4m14-4v4')
   const board=symbol('M4 6h24q2 0 2 2v16q0 2-2 2H4q-2 0-2-2V8q0-2 2-2M6 11h1m4 0h1m4 0h1m4 0h1m3 0h1M6 16h1m4 0h1m4 0h1m4 0h1m3 0h1M9 21h10m4 0h3')
   tools.insertAdjacentHTML('afterbegin','<div class="naut-title" aria-hidden="true">NAUTILUS <b>980</b></div>')
   const cap=symbol('M3 24 6 8l4-1 4 1 4-1 4 1 3 16ZM27 7h4m-2 0v17m-2 0h4M7 20h13')
   stage.insertAdjacentHTML('beforeend','<button class="tool lens" data-do="lens" aria-pressed="false">'+lens+'<span>返回整机</span></button><div class="naut-footer"><span>'+board+'98 键配列</span><span>'+cap+'黄壳黄空格</span><span>'+stem+'高特水蜜桃轴 V1</span></div>')
   const shelf=panel.parentElement.querySelector('.overviewBody')
   shelf.insertAdjacentHTML('beforeend','<button type="button" class="lens-view" data-do="ports">'+lens+'<span>灯孔特写</span><small>中心距 10 mm</small></button>')
 }
 return {rig,frame,dress}
})()

