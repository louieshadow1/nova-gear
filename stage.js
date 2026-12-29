// NOVA's seven published GLBs have one root and one mesh per assembly.
// This reader is deliberately limited to the reviewed, embedded-buffer assets.
'use strict';
class DisplayStage {
  constructor(canvas) {
    const T = THREE;
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, alpha:true, antialias:true, powerPreference:'low-power' });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.scene = new T.Scene();
    this.camera = new T.OrthographicCamera(-1,1,1,-1,.01,20);
    this.camera.position.z = 4;
    this.group = new T.Group();
    this.scene.add(this.group);
    const hemi = new T.HemisphereLight(0xfafcff,0xc9d4ff,.85);
    this.scene.add(hemi);
    const lamp = (color,power,x,y,z) => {
      const light = new T.DirectionalLight(color,power);
      light.position.set(x,y,z);
      this.scene.add(light);
      return light;
    };
    this.key = lamp(0xfff4e6,2.42,-5,5,3);
    this.rim = lamp(0xc7dfff,2.4,3,4,-5);
    this.fill = lamp(0xfffaff,.48,5,-1,4);
    this.parts = [];
    this.coatings = [];
    this.width = this.height = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1536,1536);
    this.key.shadow.radius = 3.6;
    this.key.shadow.normalBias = .00023;
    this.key.shadow.bias = -.00002;
    const camera = this.key.shadow.camera;
    Object.assign(camera, {left:-.34,right:.34,bottom:-.34,top:.34,near:6,far:10});
    camera.updateProjectionMatrix();
    this.ray = new T.Raycaster();
    this.roll = 0;
  }

  static async decode(buffer) {
    const data = new DataView(buffer);
    if(data.getUint32(0,true)!==0x46546c67 || data.getUint32(8,true)!==buffer.byteLength) throw Error('Invalid GLB');
    const length = data.getUint32(12,true);
    const gl = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)));
    const offset = i => 28 + length + (gl.bufferViews[i].byteOffset || 0);
    const images = await Promise.all((gl.images||[]).map(async image => {
      const blob = new Blob([new Uint8Array(buffer,offset(image.bufferView),
        gl.bufferViews[image.bufferView].byteLength)],{type:image.mimeType});
      const src = URL.createObjectURL(blob), img = new Image();
      try { img.src = src; await img.decode(); return img; }
      finally { URL.revokeObjectURL(src); }
    }));
    const attribute = id => {
      const spec = gl.accessors[id];
      const Type = {5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[spec.componentType];
      const size = {VEC4:4,VEC3:3,VEC2:2,SCALAR:1}[spec.type];
      const values = new Type(buffer, offset(spec.bufferView)+(spec.byteOffset||0), spec.count*size);
      return new THREE.BufferAttribute(values,size,!!spec.normalized);
    };
    return {gl, images, attribute};
  }

  install({gl,images,attribute}, device) {
    this.clear();
    const T = THREE;
    this.device = device;
    this.rim.color.set(device.id==='basilisk-x'?0x47ffca:0xc7dfff);
    this.fill.color.set(device.id==='basilisk-x'?0x4b9fff:0xfffaff);
    this.materials = gl.materials.map(spec => {
      const pbr = spec.pbrMetallicRoughness;
      const rgba = pbr.baseColorFactor;
      const metal = pbr.metallicFactor;
      const mat = new T.MeshStandardMaterial({
        color:new T.Color().fromArray(rgba), roughness:Math.max(.25,pbr.roughnessFactor),
        metalness:metal*.62, side:spec.doubleSided?T.DoubleSide:T.FrontSide,
        opacity:rgba[3], transparent:rgba[3]<1
      });
      if (/legend/i.test(spec.name)) {
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = -1;
        mat.polygonOffsetUnits = -1;
        mat.emissive.copy(mat.color).multiplyScalar(.15);
      }
      if (/PBT/.test(spec.name) && device.id==='nautilus-980') {
        // The lower skirt is occluded by adjacent caps. Keep that contact
        // gradient attached to the key, including in the exploded pose.
        mat.onBeforeCompile = shader => {
          shader.vertexShader = 'varying float skirt;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\n skirt=smoothstep(.021,.030,position.y+.073*position.z);');
          shader.fragmentShader = 'varying float skirt;\n' + shader.fragmentShader.replace(
            '#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= .14 + .86 * skirt;');
        };
      }
      if (pbr.baseColorTexture) {
        const texture = new T.Texture(images[gl.textures[pbr.baseColorTexture.index].source]);
        texture.flipY = false;
        texture.colorSpace = T.SRGBColorSpace;
        texture.anisotropy = 4;
        texture.needsUpdate = true;
        mat.map = texture;
      }
      return mat;
    });
    for (const index of gl.nodes[0].children) {
      const node = gl.nodes[index], ex = node.extras;
      const part = new T.Group();
      const shift = new T.Vector3();
      if (ex.motion) {
        for (const [, ,x,y,z] of ex.motion) shift.add(new T.Vector3(x,y,z));
      } else {
        shift[ex.explodeAxis] = ex.explodeDistance;
      }
      const base = new T.Vector3().fromArray(node.translation||[0,0,0]);
      for (const primitive of gl.meshes[node.mesh].primitives) {
        if (primitive.extras?.detail) continue;
        const geo = new T.BufferGeometry(), a = primitive.attributes;
        const mat = this.materials[primitive.material];
        geo.setAttribute('position',attribute(a.POSITION));
        geo.setAttribute('normal',attribute(a.NORMAL));
        if (a.TEXCOORD_0!=null) geo.setAttribute('uv',attribute(a.TEXCOORD_0));
        if (a.COLOR_0!=null) {
          mat.vertexColors = true;
          geo.setAttribute('color',attribute(a.COLOR_0));
        }
        geo.setIndex(attribute(primitive.indices));
        const mesh = new T.Mesh(geo,mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.part = this.parts.length;
        // A case may share a material with a switch, battery or PCB. Only the
        // listed outer surfaces get the alternative material.
        const coat=device.paint;
        if(coat?.parts.includes(ex.partId)) {
          const group=coat.groups.findIndex(set=>set.includes(primitive.material));
          const ink=coat.ink?.indexOf(primitive.material)??-1;
          if(group>=0 || ink>=0) this.coatings.push({mesh,mat,group,ink});
        }
        part.add(mesh);
      }
      this.group.add(part);
      this.parts.push({part,shift,base,hull:ex.fitHull});
    }
    this.setPose(device.angle[0],device.angle[1],device.angle[2]||0);
    this.zoom = 1;
    this.solo = -1;
    this.spread = 0;
  }

  setPaint(colors) {
    const T=THREE;
    for(const layer of this.coatings) {
      const {mesh,mat,group,ink}=layer;
      if(!colors) {
        mesh.material=mat;
        continue;
      }
      if(!layer.paint) {
        const paint=layer.paint=mat.clone();
        paint.onBeforeCompile=mat.onBeforeCompile;
        // AJ159 bakes its finish into vertex colors. Retain the local shading
        // and replace its hue, leaving the original color buffer intact.
        if(paint.vertexColors) {
          paint.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
              'diffuseColor.rgb *= .64 + .52 * dot(vColor.rgb,vec3(.2126,.7152,.0722));');
          };
        }
      }
      const alt=mesh.material=layer.paint;
      if(ink>=0) {
        const ref=new T.Color(colors[this.device.id==='k99-v2' && ink===1?2:0]);
        const bright=ref.r*.2126+ref.g*.7152+ref.b*.0722;
        alt.color.set(bright>.26?0x212945:0xfff9e7);
        if(alt.emissive) alt.emissive.copy(alt.color).multiplyScalar(.08);
      } else alt.color.set(colors[group]);
    }
  }

  setPose(yaw,pitch,roll=0) {
    this.yaw = yaw;
    this.pitch = pitch;
    this.roll = roll;
  }

  size(width,height,ratio=1) {
    if (!width || !height) return;
    this.width = width;
    this.height = height;
    this.renderer.setSize(Math.round(width*ratio),Math.round(height*ratio),false);
  }

  draw() {
    if (!this.parts.length) return;
    const rad = Math.PI/180;
    this.group.rotation.set(this.pitch*rad,-this.yaw*rad,this.roll*rad,'ZXY');
    this.group.position.set(0,0,0);
    this.group.updateMatrix();
    const e = this.group.matrix.elements;
    let l=Infinity, r=-Infinity, t=-Infinity, b=Infinity;
    // Fit the transformed convex hulls, including shifts, rather than a fixed
    // bounding sphere. This keeps wide keyboards in view on portrait screens.
    this.parts.forEach(({part,base,shift,hull},i) => {
      part.visible = this.solo<0 || this.solo===i;
      if (!part.visible) return;
      const pos = part.position.copy(base).addScaledVector(shift,this.spread);
      for (let k=0; k<hull.length; k+=3) {
        const x=hull[k]+pos.x, y=hull[k+1]+pos.y, z=hull[k+2]+pos.z;
        const sx=e[0]*x+e[4]*y+e[8]*z, sy=e[1]*x+e[5]*y+e[9]*z;
        l=Math.min(l,sx); r=Math.max(r,sx); b=Math.min(b,sy); t=Math.max(t,sy);
      }
    });
    this.group.position.set(-(r+l)/2,-(t+b)/2,0);
    const aspect = this.width/this.height;
    const fit = this.device.type==='mouse' && this.solo<0 ? .83 : .924;
    const half = Math.max((r-l)/aspect,t-b,.001)/(2*this.zoom*fit);
    const cam = this.camera;
    cam.left = -half*aspect; cam.right = half*aspect;
    cam.top = half; cam.bottom = -half;
    cam.updateProjectionMatrix();
    this.renderer.render(this.scene,cam);
  }

  pick(x,y) {
    const rect = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera({x:(x-rect.left)/rect.width*2-1,y:1-(y-rect.top)/rect.height*2},this.camera);
    return this.ray.intersectObjects(this.parts.filter(o=>o.part.visible).map(o=>o.part),true)[0]?.object.userData.part;
  }

  clear() {
    this.group.traverse(o=>o.geometry?.dispose());
    this.group.clear();
    this.parts.length = 0;
    for (const layer of this.coatings) layer.paint?.dispose();
    this.coatings.length = 0;
    for (const m of this.materials||[]) { m.map?.dispose(); m.dispose(); }
    this.materials = [];
    this.renderer.renderLists.dispose();
  }
}
