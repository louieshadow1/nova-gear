// MCHOSE A7 V2 Pro. Curated display only, no transport or driver.
const Mchose=(()=>{
 const zoomPhoto=`<button data-do="mchose-photo" aria-label="放大图片" title="放大图片"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>`
 function openPhoto(dialog,close){
   dialog.className='a7-photo'; dialog.setAttribute('aria-label','迈从 A7 V2 Pro 大图')
   const img=document.querySelector('#app .bigpic img').cloneNode()
   dialog.innerHTML=close
   dialog.append(img)
   img.addEventListener('click',()=>dialog.close())
   dialog.showModal()
 }
 function studio(T,render,neutral){
  // HDR area panels, fixed in world space; no remote maps.
  const w=384,h=192,pix=new Float32Array(w*h*4)
  const v=new T.Vector3()
  const panels=[
    [-.70,.88,-.27,.47,.31,4.40,4.64,4.71],
    [.32,.71,.82,.73,.15,3.8,3.88,4.05],
    [.42,.06,-.95,.22,.68,1.65,1.68,1.79],
    [-.90,.05,.28,.25,.55,5.0,.072,.041],
    [.73,.14,.67,.14,.55,5.65,.065,.022],
    [.02,-.82,-.30,.48,.48,.64,.66,.68]
  ].map(([x,y,z,sx,sy,...c])=>{const n=new T.Vector3(x,y,z).normalize(),r=new T.Vector3(0,1,0).cross(n).normalize();return {n,r,u:n.clone().cross(r),sx,sy,c}})
  let k=0
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=(x/w-.5)*2*Math.PI,b=(y/h-.5)*Math.PI
    v.set(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b))
    pix[k]=pix[k+1]=pix[k+2]=.045+v.y*.026
    for(const p of panels){
      const d=v.dot(p.n);if(d<=.1)continue
      const energy=Math.exp(-Math.pow(v.dot(p.r)/(d*p.sx),4)-Math.pow(v.dot(p.u)/(d*p.sy),4))
      for(let j=0;j<3;j++)pix[k+j]+=energy*(neutral&&p.c[0]>4.9?1.3:p.c[j])
    }
    pix[k+3]=1;k+=4
  }
  const env=new T.DataTexture(pix,w,h,T.RGBAFormat,T.FloatType)
  env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
  const gen=new T.PMREMGenerator(render)
  try{return gen.fromEquirectangular(env)}finally{gen.dispose();env.dispose()}
 }
 function rig(scene,render,mats,doc){
   const T=THREE,targets=[],tone=render.toneMapping,exposure=render.toneMappingExposure
   render.toneMapping=T.ACESFilmicToneMapping
   for(const [i,m] of mats.entries()){
     m.envMapIntensity=1.07
     const em=doc.materials[i].emissiveFactor
     if(em)m.emissive.fromArray(em)
     if(m.name==='Recess'){m.color.multiplyScalar(.22);m.envMapIntensity=.08;m.roughness=1}
     if(/Carbon|Thumb|Composite|Recess|Chassis/.test(m.name)){
       m.onBeforeCompile=shader=>{
         shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', 'float speckle=fract(sin(dot(floor(gl_FragCoord.xy),vec2(41.123,28.861)))*3015.12)-0.5; outgoingLight*=1.+speckle*.115;\n#include <opaque_fragment>')
       }
     }
   }
   scene.add(new T.HemisphereLight(0xfbfaff,0xb5bdd8,.36))
   function key(x,y,z,c,e){const l=new T.DirectionalLight(c,e);l.position.set(x,y,z);scene.add(l);return l}
   key(-2.2,4.1,1.9,0xfffbf7,1.37);key(2.96,3.12,-3.34,0xf5f8ff,.83)
   const rim=key(-4,.25,.04,0xfc2619,.87)
   key(.7,-3,2,0xe7edff,.39)
   return {
     light(i){
       const target=targets[i]??=studio(T,render,i===1)
       scene.environment=target.texture
       render.toneMappingExposure=i?1.04:.85
       rim.color.setHex(i?0xe6f0ff:0xfc2619)
     },
     update(){},
     dispose(){
       scene.environment=null
       for(const t of targets)t?.dispose()
       render.toneMapping=tone;render.toneMappingExposure=exposure
     }
   }
 }
 return {rig,zoomPhoto,openPhoto}
})()
