// Local studio setups adapted from the two existing product projects. All world positions are in mm.
function mouseRig(scene,renderer,doc){
// Graphite light rig. Rectangular studio panels are invisible to the primary ray.
// Coordinates are converted from the native Z-up, millimetre layout.
const env=new THREE.Scene();
env.background=new THREE.Color(.004,.0045,.005);
function strip(x,y,z,w,h,power,hex,roll){
  const mat=new THREE.MeshBasicMaterial({color:new THREE.Color(hex).multiplyScalar(power*1e6/(Math.PI*w*h)),side:THREE.DoubleSide,toneMapped:false});
  const obj=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
  obj.position.set(x,z,-y);obj.lookAt(0,0,0);obj.rotateZ(-roll*Math.PI/180);env.add(obj);
}
strip(-146,-105,243,62,226,.75,0xfff8ee,-39);
strip(153,-119,79,26,247,.30,0xf8f7ff,63);
strip(-58,-195,40,21,182,.47,0xe8ebf3,76);
strip(97,128,204,102,222,.55,0xfcfeff,14);
strip(-140,93,-3,21,175,.162,0xeeeff3,4);
strip(38,116,-118,156,81,.226,0xe8f1ff,0);
strip(-112,-95,-92,120,64,.14,0xe6ebfc,34);
strip(4,179,18,13,202,.217,0xf7f5f8,82);
strip(-182,-31,50,39,171,.162,0xffffff,-31);
strip(-75,210,83,175,138,.287,0xefefef,1);
strip(95,-40,-54,20,134,.126,0xdfebff,19);
const pm=new THREE.PMREMGenerator(renderer);
const studioMap=pm.fromScene(env,.008,.5,850);
function releaseLights(){for(const m of [...env.children]){env.remove(m);m.geometry.dispose();m.material.dispose()}}
releaseLights();
strip(154,43,76,70,205,1.12,0x00ff87,4);
strip(138,25,98,48,152,.38,0x00ff9a,6);
strip(132,-45,141,37,160,.23,0x00afdd,-19);
strip(-100,-155,75,57,237,1.16,0x0083ff,69);
strip(-178,-40,25,42,209,1.48,0x009aff,-9);
strip(-132,32,29,22,143,.35,0x0096ff,4);
strip(42,-65,214,76,238,.88,0xfffcff,-38);
strip(-161,-54,165,35,196,.29,0xd4c7de,-12);
strip(83,-122,13,14,112,.28,0x309dff,64);
strip(69,179,13,10,136,.155,0xeaf7ff,69);
strip(-115,160,54,66,168,.206,0x39baff,-21);
strip(37,101,-110,152,83,.246,0xdbeaff,0);
strip(-91,-117,-68,84,45,.12,0x13a6ff,-6);
strip(115,-41,-65,35,134,.066,0x10ebb4,14);
strip(-135,16,73,8,104,.218,0xffebf3,17);
strip(140,-135,28,14,158,.293,0x84cdff,35);
strip(8,-177,90,20,205,.485,0x008aff,-3);
const coloredMap=pm.fromScene(env,.009,.5,850);
pm.dispose();releaseLights();

scene.environment=coloredMap.texture;
renderer.toneMapping=THREE.LinearToneMapping;renderer.toneMappingExposure=.78;
const key=new THREE.DirectionalLight(0xfff9f0,.36);
key.position.set(-160,302,143);key.castShadow=true;
Object.assign(key.shadow.camera,{left:-154,right:154,top:154,bottom:-154,near:25,far:750});key.shadow.camera.updateProjectionMatrix();
key.shadow.mapSize.set(1536,1536);key.shadow.bias=-.00021;key.shadow.normalBias=.165;scene.add(key);
renderer.shadowMap.autoUpdate=false;
const under=new THREE.DirectionalLight(0xefeef6,.38);under.position.set(60,-207,51);scene.add(under);
scene.add(new THREE.HemisphereLight(0xeef0ff,0xf2efed,.135));
const stageTime={value:0},alone={value:0},blueMix={value:1};
function installAO(geo,id){
  const n=geo.attributes.position.count;
  geo.setAttribute('aoPair',geo.attributes.aoData);
  
  const start='C'.includes(id)?0:'UA'.includes(id)?.89:'LRDWBGH'.includes(id)?1.96:2.85;
  const when=new Float32Array(n);when.fill(start);
  geo.setAttribute('aoBegin',new THREE.BufferAttribute(when,1));
}
const mats=doc.materials.map(m=>{
  const q=m.pbrMetallicRoughness,num=parseInt(m.name,10);
  const mm=new THREE.MeshStandardMaterial({color:new THREE.Color().fromArray(q.baseColorFactor),roughness:q.roughnessFactor,metalness:q.metallicFactor,envMapIntensity:(num===12?.48:.96)});
  if(m.emissiveFactor)mm.emissive.fromArray(m.emissiveFactor).multiplyScalar(.99);
  if(num===12)mm.roughness=.54;
  if(num===3||num===4)mm.roughness=.61;
  if(num===7||num===8)mm.side=THREE.DoubleSide;
  mm.onBeforeCompile=shader=>{
    shader.uniforms.blueMix=blueMix;shader.uniforms.isGrip={value:num===3||num===4?1:0};
    shader.uniforms.interior={value:num===12||num===13?1:0};
    shader.uniforms.levels={value:({1:.88,2:.76,3:.59,4:.46,5:.725,6:.69,7:.73,8:.58,18:1.21,19:.73,24:.76})[num]??.85};shader.uniforms.stageTime=stageTime;shader.uniforms.alone=alone;
    shader.vertexShader=`
      attribute vec2 aoPair;attribute float aoBegin;
      uniform float stageTime;uniform float alone;
      varying float visibilityAO; varying vec3 localPt;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localPt=position*1000.;
      float partOpen=max(alone,smoothstep(aoBegin,aoBegin+.56,stageTime));
      visibilityAO=mix(aoPair.x,aoPair.y,partOpen);
    `);
    shader.fragmentShader=`
      varying float visibilityAO; varying vec3 localPt;
      uniform float levels; uniform float blueMix; uniform float isGrip; uniform float interior;
      uniform float stageTime; uniform float alone;
      float studioGrain(vec3 p){
        vec3 p3=fract(p*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float satin=studioGrain(floor(localPt*32.));
      float nv=clamp(dot(normal,normalize(isOrthographic?vec3(0.,0.,1.):vViewPosition)),0.,1.);
      float edge=pow(1.-nv,4.);
      outgoingLight+=vec3(.026,.028,.031)*edge*(.72+.28*normal.y);
      float visibility=mix(.06,1.,pow(visibilityAO,1.35));
      visibility=mix(visibility, .78+.12*visibility, isGrip);
      outgoingLight*=levels*visibility*(.971+.058*satin);
      outgoingLight=mix(outgoingLight,vec3(.024,.024,.025),.33*isGrip);
      outgoingLight+=isGrip*blueMix*vec3(.0,.024,.086)*pow(clamp(.87-.035*localPt.y,0.,1.),1.35);
      outgoingLight*=1.-.87*interior*(1.-max(alone,smoothstep(.0,.58,stageTime)));
      #include <opaque_fragment>
    `);
  };
  return mm;
});
const footMat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{strength:{value:1}},
    vertexShader:`varying vec2 floorPoint;
       void main(){floorPoint=position.xy;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float strength;varying vec2 floorPoint;
       void main(){
         vec2 q=floorPoint/vec2(33.,67.);
         float radius=pow(pow(abs(q.x),2.8)+pow(abs(q.y),2.8),1./2.8);
         float a=1.-smoothstep(.78,1.15,radius);
         float b=1.-smoothstep(.60,1.55,radius);
         float c=1.-smoothstep(.68,2.09,radius);
         float wing=1.-smoothstep(.32,1.32,length((floorPoint-vec2(-32.,-9.))/vec2(16.,33.)));
         gl_FragColor=vec4(.001,.009,.018,strength*min(.975,.52*a+.26*b+.195*c+.82*wing));
       }`
});
const contact=new THREE.Mesh(new THREE.PlaneGeometry(248,320),footMat);
contact.rotation.x=-Math.PI/2;scene.add(contact);

return {mats,prepare:installAO,
 light(i){scene.environment=i?studioMap.texture:coloredMap.texture; renderer.toneMapping=i?THREE.ACESFilmicToneMapping:THREE.LinearToneMapping;renderer.toneMappingExposure=i?1:.78;blueMix.value=i?0:1},
 update(t,single,y,room,light,base){
   stageTime.value=t*4;alone.value=single?1:0;
   const fade=light||single?0:THREE.MathUtils.smoothstep(y,.025,.21)*(1-THREE.MathUtils.smoothstep(y,.43,.95))*(1-THREE.MathUtils.smoothstep(t,0,.58));
   room.style.opacity=fade;contact.visible=fade>.001;contact.position.y=base-.16;footMat.uniforms.strength.value=fade
 },dispose(){studioMap.dispose();coloredMap.dispose()}}
}
function keyboardRig(scene,renderer){
 const T=THREE;
 renderer.toneMapping=T.NoToneMapping;
 renderer.toneMappingExposure=1;
 function light(rgb,p,x,y,z){
   let a=new T.DirectionalLight(rgb,p);a.position.set(x,z,-y);scene.add(a);return a
 }
 let key=light(0xffefd6,2.32,-474,-204,356);
 key.castShadow=true;
 Object.assign(key.shadow.camera,{left:-248,right:248,top:250,bottom:-250,near:100,far:990});
 key.shadow.camera.updateProjectionMatrix();
 key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.000105;key.shadow.normalBias=.17;
 light(0xffefda,.58,62,337,228);
 light(0xe8f2ff,.26,300,-147,155);
 light(0xffe4cb,1.13,56,189,-240);
 scene.add(new T.HemisphereLight(0xfffaf2,0xffe7ce,.61));
 // Wide studio reflectors for anodized metal and the keycap shoulders.
 const envC=document.createElement('canvas');envC.width=512;envC.height=256;
 const ctx=envC.getContext('2d');ctx.fillStyle='#4e4235';ctx.fillRect(0,0,512,256);
 for(let [a,b,u,v,col] of [[0,0,512,83,'#e7dfd8'],[23,71,80,109,'#fff8f2'],[182,103,65,137,'#716664'],[251,58,41,105,'#ffffff'],[365,73,80,83,'#fff8eb'],[470,40,10,101,'#ffe9c8']]){
   ctx.fillStyle=col;ctx.fillRect(a,b,u,v)
 }
 const env=new T.CanvasTexture(envC);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
 scene.environment=env;
 scene.traverse(o=>{
   if(!o.material)return;
   const m=o.material;
   m.envMapIntensity=m.metalness>.55?.87:.105;
   if(m.name==='Frost'||m.name==='Crystal'){
     m.transparent=true;m.opacity=m.name==='Frost'?.83:.73;
     m.depthWrite=false;o.renderOrder=m.name==='Frost'?1:2
   }
   const grain=m.name==='EVA'?'.166':m.name==='Circuit'?'.058':'.041';
   m.customProgramCacheKey=()=>grain;
   m.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       float microFacet=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.05276,.01177))))-.5;
       diffuseColor.rgb*=1.0+microFacet*${grain};
     `)
   }
 });

 return {light(i){key.color.setHex(i?0xf4f8ff:0xffefd6);key.intensity=i?2.62:2.32;
   scene.children.filter(a=>a.isHemisphereLight).forEach(h=>{h.color.setHex(i?0xf1f6ff:0xfffaf2);h.groundColor.setHex(i?0xd3e0ff:0xffe7ce)})},
 update(t,single,y,room,light){room.style.opacity=light?0:1},dispose(){env.dispose()}}
}
