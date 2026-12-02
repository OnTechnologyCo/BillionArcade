// 미니 카트 3D — 트랙, 풍경, 하늘, 표지판을 코드로 생성한다.
import * as T from './lib/three.module.min.js';
import {random,clamp} from './core.mjs';
import {mesh,box,disposeObject} from './car3d.mjs';
export const SCALE=.12;
export const worldPoint=(x,y,h=0)=>new T.Vector3((x-1130)*SCALE,h,(y-950)*SCALE);
export function heightAt(track,d) {
  const t=d/track.length*Math.PI*2;
  return track.def.theme==='harbor'?.65:.9+Math.sin(t+.4)*(track.def.theme==='dunes'?1.65:.65)+Math.sin(t*2)*.3;
}
export const THEMES={
  garden:{upper:0x254972,horizon:0xffc797,fog:0xc7b8a4,land:0x536c42,water:0x245567,sun:0xffe2b0,accent:0x85ecd0,night:false},
  dunes:{upper:0x416c8d,horizon:0xf3c9ac,fog:0xd9b395,land:0xb78357,water:0x48696b,sun:0xffeed4,accent:0xffc779,night:false},
  harbor:{upper:0x040919,horizon:0x283e5d,fog:0x263c50,land:0x222f37,water:0x0d253c,sun:0xb2cfff,accent:0x61e7ff,night:true}
};
function material(color,extra={}){return new T.MeshStandardMaterial({color,roughness:.78,...extra});}
function texture(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
function roadTexture(seed) {
  const rng=random(seed);
  const t=texture(256,256,(g,w,h)=>{g.fillStyle='#53575c';g.fillRect(0,0,w,h);for(let i=0;i<19000;i++){const b=50+Math.floor(rng()*65);g.fillStyle=`rgb(${b},${b+3},${b+7})`;const s=rng()*1.3+.25;g.fillRect(rng()*w,rng()*h,s,s);}});
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,1);return t;
}
function ribbon(track,from,to,offset,mat,colors=false) {
  const n=640,verts=[],uv=[],col=[],idx=[];const c1=new T.Color(0xe6e6da),c2=new T.Color(track.def.theme==='harbor'?0x09bad3:0xd44937);
  for(let i=0;i<=n;i++) {
    const d=track.length*i/n;
    for(const lane of [from,to]) {const p=track.at(d,lane/SCALE),v=worldPoint(p.x,p.y,heightAt(track,d)+offset);verts.push(v.x,v.y,v.z);uv.push(lane===from?0:1,d*SCALE/6);const c=Math.floor(d*SCALE/2.4)%2?c1:c2;col.push(c.r,c.g,c.b);}
    if(i<n){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  if(colors)geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();return new T.Mesh(geo,mat);
}
class Batch {
  constructor(group){this.group=group;this.buckets=new Map();this.tmp=new T.Object3D();}
  add(key,geometry,mat,pos,scale=[1,1,1],rot=[0,0,0],color=null,shadow=true) {
    if(!this.buckets.has(key))this.buckets.set(key,{geometry,mat,items:[],shadow});
    const b=this.buckets.get(key);this.tmp.position.set(...pos);this.tmp.scale.set(...scale);this.tmp.rotation.set(...rot);this.tmp.updateMatrix();b.items.push({matrix:this.tmp.matrix.clone(),color});
  }
  finish(){for(const b of this.buckets.values()){const m=new T.InstancedMesh(b.geometry,b.mat,b.items.length);b.items.forEach((p,i)=>{m.setMatrixAt(i,p.matrix);if(p.color)m.setColorAt(i,new T.Color(p.color));});m.instanceMatrix.needsUpdate=true;m.castShadow=b.shadow;m.receiveShadow=true;m.computeBoundingSphere();this.group.add(m);}this.buckets.clear();}
}
function sky(theme) {
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{upper:{value:new T.Color(theme.upper)},horizon:{value:new T.Color(theme.horizon)},sunDir:{value:new T.Vector3(-.45,.17,-.82).normalize()},night:{value:theme.night?1:0}},
    vertexShader:'varying vec3 direction; void main(){direction=position;vec4 v=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=v.xyww;}',
    fragmentShader:`varying vec3 direction; uniform vec3 upper; uniform vec3 horizon; uniform vec3 sunDir; uniform float night;
      void main(){vec3 ray=normalize(direction);float h=max(0.0,ray.y);vec3 c=mix(horizon,upper,pow(h,.42));float a=max(0.0,dot(ray,sunDir));
      c+=vec3(1.0,.45,.17)*pow(a,24.0)*.23*(1.0-night);c+=vec3(1.0,.8,.51)*smoothstep(.9990,.99955,a)*2.5*(1.0-night);
      float stars=step(.9987,fract(sin(dot(floor(ray.xz*1100.0),vec2(12.9898,78.233)))*43758.5453))*smoothstep(.15,.5,ray.y);c+=stars*night*.65;
      gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  const object=new T.Mesh(new T.SphereGeometry(1,24,12),mat);object.scale.setScalar(1000);object.frustumCulled=false;object.renderOrder=-100;return object;
}
function environment(renderer,theme) {
  const tex=texture(1024,512,(g,w,h)=>{const grd=g.createLinearGradient(0,0,0,h);grd.addColorStop(0,theme.night?'#304971':'#8aaccb');grd.addColorStop(.48,theme.night?'#b0c8e8':'#fff0dc');grd.addColorStop(.58,'#36414a');grd.addColorStop(1,'#101820');g.fillStyle=grd;g.fillRect(0,0,w,h);g.fillStyle='#ffffff';g.fillRect(75,130,290,42);g.fillStyle='#8ae0ff';g.fillRect(725,90,55,215);g.fillStyle='#ffe3ac';g.fillRect(505,190,150,36);});
  tex.mapping=T.EquirectangularReflectionMapping;const pm=new T.PMREMGenerator(renderer),target=pm.fromEquirectangular(tex);pm.dispose();tex.dispose();return target;
}
function terrain(track,theme) {
  const vertices=[],indices=[],colors=[],uvs=[],rings=24,segments=96,base=new T.Color(theme.land);
  for(let r=0;r<=rings;r++)for(let i=0;i<=segments;i++){
    const f=r/rings,a=i/segments*Math.PI*2,edge=1+Math.sin(a*5)*.022+Math.sin(a*11)*.014,x=Math.cos(a)*136*f*edge,z=Math.sin(a)*117*f*edge;
    const near=track.nearest(x/SCALE+1130,z/SCALE+950),dist=near.distance*SCALE,nearRoad=1-clamp((dist-7)/13,0,1);
    let h=heightAt(track,near.d)-.16+(1-nearRoad)*(Math.sin(x*.063)*Math.cos(z*.071)*1.5+.6);
    h=T.MathUtils.lerp(h,-1.9,clamp((f-.89)/.11,0,1));vertices.push(x,h,z);uvs.push(x/14,z/14);
    const c=base.clone().multiplyScalar(.92+Math.sin(x*.32+z*.3)*.045);if(f>.91)c.lerp(new T.Color(theme.night?0x455763:0xc9ba87),(f-.91)/.09);colors.push(c.r,c.g,c.b);
    if(r<rings&&i<segments){const n=r*(segments+1)+i;indices.push(n,n+segments+1,n+1,n+1,n+segments+1,n+segments+2);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();
  const rng=random(track.def.seed+13),grain=texture(256,256,(g,w,h)=>{g.fillStyle='#bcc3b0';g.fillRect(0,0,w,h);for(let i=0;i<15000;i++){const b=Math.floor(140+rng()*90);g.strokeStyle='rgb('+b+','+(b+4)+','+b+')';g.lineWidth=.6+rng();g.beginPath();const x=rng()*w,y=rng()*h;g.moveTo(x,y);g.lineTo(x+rng()*2-1,y+2+rng()*4);g.stroke();}});grain.wrapS=grain.wrapT=T.RepeatWrapping;
  return new T.Mesh(geo,material(0xffffff,{vertexColors:true,side:T.DoubleSide,map:grain,bumpMap:grain,bumpScale:.07}));
}
function frondGeometry(){const v=[],idx=[];for(let i=0;i<=10;i++){const t=i/10,w=Math.sin(Math.PI*t)*.46,y=Math.sin(t*Math.PI)*.72-t*t*.8;v.push(-w,y,t*4.5,w,y,t*4.5);if(i<10){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();return g;}
// 여러 능선을 가진 완만한 산맥. 반복 원뿔/피라미드 형태를 피한다.
function mountainGeometry(seed){const v=[],idx=[],nx=40,nz=26;for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=i/nx*2-1,z=j/nz*2-1;const envelope=Math.pow(Math.max(0,1-x*x),.7)*Math.pow(Math.max(0,1-z*z),.7);const ridge=.4+.25*Math.sin(x*5.1+seed)+.15*Math.sin(x*11.7+z*3)+.15*Math.cos(z*7-x*3);v.push(x,envelope*Math.max(.1,ridge),z);if(i<nx&&j<nz){const a=j*(nx+1)+i;idx.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();return g;}
function signTexture(label,sub,color){return texture(512,192,(g,w,h)=>{g.fillStyle='#0b1722';g.fillRect(0,0,w,h);g.fillStyle=color;g.fillRect(0,0,9,h);g.fillRect(0,h-8,w,8);g.fillStyle='#f0faff';g.font='900 italic 58px Arial';g.textAlign='center';g.fillText(label,w/2,86);g.fillStyle=color;g.font='700 22px Arial';g.fillText(sub,w/2,139);});}
export class World {
  constructor(scene,renderer,track) {
    this.track=track;this.theme=THEMES[track.def.theme];this.group=new T.Group();scene.add(this.group);const root=this.group,theme=this.theme;
    scene.fog=new T.Fog(theme.fog,145,570);this.sky=sky(theme);root.add(this.sky);
    this.env=environment(renderer,theme);scene.environment=this.env.texture;
    root.add(new T.HemisphereLight(theme.night?0x8caadc:0xc5e3ff,theme.night?0x283345:0x726748,theme.night?1.6:1.8));
    this.sun=new T.DirectionalLight(theme.sun,theme.night?1.7:3.4);this.sun.position.set(-70,95,-65);this.sun.castShadow=true;
    Object.assign(this.sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:240});this.sun.shadow.bias=-.0004;this.sun.shadow.normalBias=.06;
    this.sun.shadow.mapSize.set(2048,2048);root.add(this.sun,this.sun.target);
    const fill=new T.DirectionalLight(0x91c9f1,.55);fill.position.set(90,30,60);root.add(fill);
    const ground=terrain(track,theme);ground.receiveShadow=true;root.add(ground);
    const ripple=texture(128,128,(g,w,h)=>{const image=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,a=x/w*Math.PI*2,b=y/h*Math.PI*2;image.data[i]=128+Math.sin(a*6+b*3)*27+Math.cos(a*3-b*4)*12;image.data[i+1]=128+Math.cos(a*6+b*3)*18+Math.sin(a*4+b*7)*15;image.data[i+2]=245;image.data[i+3]=255;}g.putImageData(image,0,0);});ripple.colorSpace=T.NoColorSpace;ripple.wrapS=ripple.wrapT=T.RepeatWrapping;ripple.repeat.set(185,185);
    const waterMat=new T.MeshStandardMaterial({color:theme.night?0x103751:0x256a83,roughness:.34,metalness:.12,envMapIntensity:.42,normalMap:ripple,normalScale:new T.Vector2(.7,.7)});
    this.water=mesh(root,new T.PlaneGeometry(2200,2200),waterMat,0,-1.3,0);this.water.rotation.x=-Math.PI/2;this.water.castShadow=false;
    const hw=track.width*SCALE/2,asphalt=roadTexture(track.def.seed);asphalt.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const road=material(theme.night?0x596676:0x898d8e,{map:asphalt,bumpMap:asphalt,bumpScale:.035,roughness:theme.night?.4:.82,metalness:theme.night?.18:.03});
    const shoulders=ribbon(track,-hw-2.7,hw+2.7,-.09,material(theme.night?0x29343c:0xb5aaa0));shoulders.receiveShadow=true;root.add(shoulders);
    const surface=ribbon(track,-hw,hw,0,road);surface.receiveShadow=true;root.add(surface);
    const kerbMat=material(0xffffff,{vertexColors:true});for(const side of [-1,1]){const kerb=ribbon(track,side*hw-.42,side*hw+.42,.045,kerbMat,true);kerb.receiveShadow=true;root.add(kerb);const white=ribbon(track,side*(hw-.55)-.055,side*(hw-.55)+.055,.023,material(0xece9d9));root.add(white);}
    const batch=new Batch(root),unit=new T.BoxGeometry(1,1,1),railMat=material(theme.night?0x58707d:0xbec6cb,{metalness:.45,roughness:.45}),dark=material(0x26313b),paint=material(0xd9dfd9);
    const neon=new T.MeshBasicMaterial({color:new T.Color(theme.accent).multiplyScalar(theme.night?2:1),toneMapped:false});
    for(let d=0;d<track.length;d+=28){
      const p=track.at(d),h=heightAt(track,d),yaw=Math.PI/2-p.angle;
      const center=worldPoint(p.x,p.y,h+.024);batch.add('lane',unit,paint,[center.x,center.y,center.z],[.085,.01,1.3],[0,yaw,0],null,false);
      for(const side of [-1,1]){const s=track.at(d,side*(track.width*.73)),v=worldPoint(s.x,s.y,h+.59);
        batch.add('rail',unit,railMat,[v.x,v.y,v.z],[.16,.36,3.5],[0,yaw,0]);
        batch.add('post',unit,dark,[v.x,v.y-.35,v.z],[.13,.67,.14],[0,yaw,0]);
        if(theme.night)batch.add('rail-glow',unit,neon,[v.x,v.y+.2,v.z],[.19,.035,3.5],[0,yaw,0],null,false);
      }
    }
    this.buildLandscape(batch,unit,track,theme);
    this.buildTrackFurniture(batch,unit,track,theme,root);
    batch.finish();
  }
  buildLandscape(batch,unit,track,theme) {
    const rng=random(track.def.seed+100),trunk=new T.CylinderGeometry(.15,.25,1,7),leaves=frondGeometry(),rock=new T.IcosahedronGeometry(1,1);
    const trunkMat=material(0x65533e),leafMat=material(theme.night?0x275467:0x395a3e,{side:T.DoubleSide}),rockMat=material(track.def.theme==='dunes'?0x9a573d:0x748076,{flatShading:true});
    for(let i=0;i<95;i++){
      const x=(rng()-.5)*248,z=(rng()-.5)*209,near=track.nearest(x/SCALE+1130,z/SCALE+950);
      if(near.distance*SCALE<14||x*x/15500+z*z/10200>.98)continue;
      const y=heightAt(track,near.d)-.18;const isDune=track.def.theme==='dunes';
      if(isDune){const sz=1.5+rng()*3.5;batch.add('rocks',rock,rockMat,[x,y+sz*.3,z],[sz,sz*(.8+rng()),sz*.7],[0,rng()*6,0]);continue;}
      const ht=4.5+rng()*3,tilt=(rng()-.5)*.12;batch.add('trunks',trunk,trunkMat,[x,y+ht/2,z],[1,ht,1],[tilt,0,tilt]);
      for(let j=0;j<7;j++)batch.add('leaves',leaves,leafMat,[x,y+ht-.1,z],[.7+rng()*.3,.7+rng()*.3,.7+rng()*.3],[.1,j/7*Math.PI*2+rng()*.25,0]);
    }
    // 노견 바깥에 독립 제작한 잔디 다발을 배치한다.
    if(track.def.theme==='garden'){
      const blade=new T.BufferGeometry(),verts=[],ind=[];for(let b=0;b<4;b++){const a=b*Math.PI/4,dx=Math.cos(a)*.22,dz=Math.sin(a)*.22,j=b*3;verts.push(-dx,0,-dz,dx,0,dz,Math.sin(b)*.17,.65+Math.cos(b)*.13,Math.cos(b)*.18);ind.push(j,j+1,j+2);}blade.setAttribute('position',new T.Float32BufferAttribute(verts,3));blade.setIndex(ind);blade.computeVertexNormals();const grassMat=material(0x526936,{side:T.DoubleSide,roughness:1});
      for(let i=0;i<450;i++){const d=rng()*track.length,side=rng()>.5?-1:1,p=track.at(d,side*(track.width*(.92+rng()*.6))),near=track.nearest(p.x,p.y);if(near.distance<track.width*.87)continue;const v=worldPoint(p.x,p.y,heightAt(track,near.d)-.15);batch.add('grass',blade,grassMat,[v.x,v.y,v.z],[.6+rng(),.6+rng()*.6,.6+rng()],[0,rng()*6,0],null,false);}
    }
    const mt=mountainGeometry(track.def.seed),mountainMat=material(track.def.theme==='dunes'?0x98644f:0x627983,{roughness:1});
    for(let i=0;i<10;i++){const a=Math.PI*(1.01+i/10*.92),r=320+rng()*170;batch.add('mountains',mt,mountainMat,[Math.cos(a)*r,-3,Math.sin(a)*r],[68+rng()*64,track.def.theme==='dunes'?65+rng()*70:35+rng()*50,48+rng()*58],[0,rng(),0],null,false);}
    // 원경의 창문은 한 장의 직접 생성 텍스처를 공유한다.
    const windows=texture(128,256,(g,w,h)=>{g.fillStyle=theme.night?'#142539':'#607c8a';g.fillRect(0,0,w,h);for(let y=8;y<h;y+=12)for(let x=7;x<w;x+=14){g.fillStyle=rng()>.38?(theme.night?'#a1d5dc':'#b2c8cd'):(theme.night?'#233850':'#526c7a');g.fillRect(x,y,5,6);}});
    const buildingMat=material(0xffffff,{map:windows,emissiveMap:windows,emissive:theme.night?0x74bbd8:0x000000,emissiveIntensity:.5,roughness:.45,metalness:.15});
    for(let i=0;i<(theme.night?48:16);i++){
      const x=(rng()-.5)*360,z=-175-rng()*100,h=9+rng()*(theme.night?61:23),w=5+rng()*11;
      batch.add('buildings',unit,buildingMat,[x,h/2-2,z],[w,h,w*.8],[0,0,0],null,false);
      if(theme.night)batch.add('roofs',unit,new T.MeshBasicMaterial({color:theme.accent}),[x,h-1.85,z],[w+.12,.12,w*.8+.12],[0,0,0],null,false);
    }
    if(track.def.theme==='dunes'){
      const sand=material(0xdbb289),pillar=new T.CylinderGeometry(1.3,2,1,7);
      for(let i=0;i<9;i++){const p=track.at(track.length*i/9,track.width*(i%2?1.6:-1.6)),near=track.nearest(p.x,p.y),v=worldPoint(p.x,p.y,heightAt(track,near.d));batch.add('canyon',pillar,sand,[v.x,v.y+5,v.z],[2,11+rng()*10,2],[0,rng(),.035]);}
    }
  }
  buildTrackFurniture(batch,unit,track,theme,root) {
    const dark=material(0x152332,{metalness:.35}),white=material(0xd3d9df,{metalness:.25}),accent=new T.MeshBasicMaterial({color:new T.Color(theme.accent).multiplyScalar(theme.night?2.8:1.1),toneMapped:false});
    const hw=track.width*SCALE/2;
    const checker=texture(512,128,(g,w,h)=>{for(let x=0;x<16;x++)for(let y=0;y<4;y++){g.fillStyle=(x+y)%2?'#15212a':'#f1f1db';g.fillRect(x*32,y*32,32,32);}});
    const start=track.at(0),v=worldPoint(start.x,start.y,heightAt(track,0)+.028),yaw=Math.PI/2-start.angle;
    const line=mesh(root,new T.PlaneGeometry(hw*2,2.2),material(0xffffff,{map:checker}),v.x,v.y,v.z);line.rotation.set(-Math.PI/2,0,-yaw);line.castShadow=false;
    const gate=new T.Group();gate.position.copy(v);gate.rotation.y=yaw;root.add(gate);
    for(const side of [-1,1]){box(gate,dark,.65,6.3,.85,side*(hw+1.8),3.1,0);box(gate,accent,.10,5,.89,side*(hw+1.8),3,0);}
    box(gate,dark,hw*2+4.3,1.15,.7,0,6.2,0);box(gate,accent,hw*2+4.1,.055,.78,0,5.6,0);
    const sign=signTexture('MINI KART','DRIFT CUP  /  START - FINISH',theme.night?'#6eeaff':'#c6f981');
    const banner=mesh(gate,new T.PlaneGeometry(8.5,.88),new T.MeshBasicMaterial({map:sign}),0,6.2,.363);banner.castShadow=false;
    const back=mesh(gate,new T.PlaneGeometry(8.5,.88),new T.MeshBasicMaterial({map:sign}),0,6.2,-.363);back.rotation.y=Math.PI;back.castShadow=false;
    for(let i=1;i<=4;i++){const p=track.at(-i*43);const q=worldPoint(p.x,p.y,heightAt(track,-i*43)+.03);for(const s of [-1,1]){batch.add('grid',unit,white,[q.x+p.nx*s*2,q.y,q.z+p.ny*s*2],[1.7,.015,.075],[0,Math.PI/2-p.angle,0],null,false);}}
    // 피트: 주행선과 떨어진 정비동과 관람석.
    const pit=new T.Group();pit.position.copy(v);pit.rotation.y=yaw;root.add(pit);
    box(pit,material(0x344451),7,3.6,17,hw+8,1.75,-7);
    box(pit,material(0x152936,{metalness:.5,roughness:.22}),.035,1.5,14,hw+4.49,2,-7);
    box(pit,white,8,.17,18,hw+8,3.65,-7);box(pit,accent,.08,.11,16,hw+4.1,3.45,-7);
    for(let j=0;j<5;j++)box(pit,dark,.25,3.5,.25,hw+4.1,1.7,-14+j*3.6);
    for(let i=0;i<4;i++){const h=.5+i*.55;box(pit,material(i%2?0x718b9d:0x536b7c),1.25,h,17,-hw-5-i*1.3,h/2,-7);}
    const chevron=texture(256,128,(g,w,h)=>{g.fillStyle='#0e1e2b';g.fillRect(0,0,w,h);g.strokeStyle='#c4ff91';g.lineWidth=18;for(let x=30;x<256;x+=75){g.beginPath();g.moveTo(x,24);g.lineTo(x+37,64);g.lineTo(x,104);g.stroke();}});
    for(let i=0;i<15;i++){
      const d=(i+.5)*track.length/15,side=i%2?-1:1,p=track.at(d,side*track.width*.87),s=worldPoint(p.x,p.y,heightAt(track,d));
      const board=mesh(root,new T.PlaneGeometry(3.2,1.3),new T.MeshBasicMaterial({map:chevron,side:T.DoubleSide}),s.x,s.y+1.4,s.z);board.rotation.y=-p.angle;board.castShadow=false;
    }
    const sponsors=[['APEX','FIND YOUR LINE'],['VELOCITY','BUILT TO RACE'],['DRIFT LAB','PRECISION / CONTROL']];
    for(let i=0;i<6;i++){
      const p=track.at(track.length*(i+.3)/6,track.width*1.05),s=worldPoint(p.x,p.y,heightAt(track,track.length*(i+.3)/6));const tx=signTexture(...sponsors[i%3],theme.night?'#77e8ff':'#d4f69a');
      const boardMat=new T.MeshBasicMaterial({map:tx});
      const sign=mesh(root,new T.PlaneGeometry(7.4,2.6),boardMat,s.x,s.y+3.3,s.z);sign.rotation.y=-p.angle;
      const reverse=sign.clone();reverse.rotation.y+=Math.PI;root.add(reverse);
      batch.add('signpost',unit,dark,[s.x,s.y+1.3,s.z],[.22,3,.22]);
    }
    for(let i=0;i<24;i++){
      const d=i*track.length/24,p=track.at(d,-track.width*.83),q=worldPoint(p.x,p.y,heightAt(track,d));
      batch.add('lamppost',unit,dark,[q.x,q.y+3.4,q.z],[.14,6.8,.14]);
      batch.add('lamp-head',unit,white,[q.x,q.y+6.8,q.z],[1.5,.09,.5]);
      batch.add('lamp-light',unit,accent,[q.x,q.y+6.73,q.z],[1.3,.024,.4],[0,0,0],null,false);
    }
  }
  update(player) {
    const p=worldPoint(player.x,player.y,heightAt(this.track,player.nearestD));
    if(this.water.material.normalMap){this.water.material.normalMap.offset.x=performance.now()*.000002;this.water.material.normalMap.offset.y=performance.now()*.000001;}
    this.sun.position.set(p.x-65,p.y+90,p.z-65);this.sun.target.position.copy(p);
  }
  dispose(){this.sun.shadow.map?.dispose();this.env.dispose();disposeObject(this.group);this.group.removeFromParent();}
}