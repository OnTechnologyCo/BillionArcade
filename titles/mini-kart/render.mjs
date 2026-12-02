// WebGL 3D 렌더러. 게임 규칙과 분리하여 기존 저장/코스/AI를 유지한다.
import * as T from './lib/three.module.min.js';
import {EffectComposer} from './lib/addons/postprocessing/EffectComposer.js';
import {RenderPass} from './lib/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from './lib/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from './lib/addons/postprocessing/OutputPass.js';
import {createCar,animateCar,disposeObject,mesh} from './car3d.mjs';
import {World,SCALE,worldPoint,heightAt,THEMES} from './world3d.mjs';
import {clamp,angleDiff} from './core.mjs';

const TIERS={high:{ratio:1.7,shadow:2048,bloom:true,samples:2},medium:{ratio:1.25,shadow:1024,bloom:false,samples:0},low:{ratio:1,shadow:0,bloom:false,samples:0}};
function contactTexture(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,8,64,64,62);r.addColorStop(0,'rgba(0,0,0,.6)');r.addColorStop(.5,'rgba(0,0,0,.34)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new T.CanvasTexture(c);}
class Effects {
  constructor(scene){
    this.capacity=220;this.cursor=0;this.pool=Array.from({length:this.capacity},()=>({life:0,max:1,v:new T.Vector3(),p:new T.Vector3(),size:0,c:new T.Color()}));
    const geo=new T.BufferGeometry();for(const [key,size] of [['position',3],['color',3],['life',1],['size',1]])geo.setAttribute(key,new T.BufferAttribute(new Float32Array(this.capacity*size),size).setUsage(T.DynamicDrawUsage));
    this.geo=geo;this.mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,uniforms:{pixel:{value:1}},
      vertexShader:'attribute float size;attribute float life;varying vec3 col;varying float opacity;uniform float pixel;void main(){col=color;opacity=life;vec4 v=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*v;gl_PointSize=clamp(size*pixel*520.0/max(1.0,-v.z),0.0,85.0);}',
      fragmentShader:'varying vec3 col;varying float opacity;void main(){float a=1.0-smoothstep(.05,.5,length(gl_PointCoord-.5));if(a<.02)discard;gl_FragColor=vec4(col,a*opacity*.6); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }'});
    // 셰이더 include는 전처리기가 읽도록 각 줄의 시작에 둔다.
    this.mat.fragmentShader=this.mat.fragmentShader.replace('; #include',';\n #include');
    this.points=new T.Points(geo,this.mat);this.points.frustumCulled=false;scene.add(this.points);
    this.marks=new T.InstancedMesh(new T.BoxGeometry(1,.005,1),new T.MeshBasicMaterial({color:0x10141a,transparent:true,opacity:.35,depthWrite:false}),360);this.marks.count=0;this.marks.frustumCulled=false;scene.add(this.marks);this.markCursor=0;this.tmp=new T.Object3D();this.last=[null,null];
  }
  emit(p,color,size=.3,life=.6,velocity=null){const q=this.pool[this.cursor++%this.capacity];q.p.copy(p);q.c.set(color);q.size=size;q.life=q.max=life;q.v.copy(velocity||new T.Vector3((Math.random()-.5)*1.4,.6+Math.random(),(Math.random()-.5)*1.4));}
  skid(car,track){const yaw=Math.PI/2-car.angle;
    for(let i=0;i<2;i++){const side=i?-1:1,pt=worldPoint(car.x,car.y,heightAt(track,car.nearestD)+.06);pt.x+=Math.cos(car.angle)*-1.25-Math.sin(car.angle)*side*.91;pt.z+=Math.sin(car.angle)*-1.25+Math.cos(car.angle)*side*.91;
      const old=this.last[i];if(old){const len=pt.distanceTo(old);if(len>.18&&len<2){this.tmp.position.copy(pt).lerp(old,.5);this.tmp.rotation.set(0,Math.atan2(pt.x-old.x,pt.z-old.z),0);this.tmp.scale.set(.18,1,len+.1);this.tmp.updateMatrix();this.marks.setMatrixAt(this.markCursor++%360,this.tmp.matrix);this.marks.count=Math.min(360,this.markCursor);this.marks.instanceMatrix.needsUpdate=true;this.last[i]=pt.clone();}}else this.last[i]=pt.clone();
      if(Math.random()>.3)this.emit(pt,car.road?0xa1b5b5:0xc2a786,.19+Math.random()*.19,.6+Math.random()*.5);
    }
  }
  reset(){for(const p of this.pool)p.life=0;this.marks.count=0;this.markCursor=0;this.last=[null,null];}
  update(dt){let alive=0;const a=this.geo.attributes;for(let i=0;i<this.capacity;i++){const p=this.pool[i];p.life=Math.max(0,p.life-dt);if(p.life){alive++;p.p.addScaledVector(p.v,dt);p.v.y+=dt*.5;p.size+=dt*.19;}a.position.setXYZ(i,p.p.x,p.p.y,p.p.z);a.color.setXYZ(i,p.c.r,p.c.g,p.c.b);a.life.setX(i,p.life/p.max);a.size.setX(i,p.life?p.size:0);}for(const attr of Object.values(a))attr.needsUpdate=true;return alive;}
}
export class Renderer {
  constructor(canvas){
    this.canvas=canvas;this.gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
    this.gl.outputColorSpace=T.SRGBColorSpace;this.gl.toneMapping=T.ACESFilmicToneMapping;this.gl.toneMappingExposure=1.1;this.gl.shadowMap.type=T.PCFSoftShadowMap;this.gl.info.autoReset=false;
    this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(64,1,.12,1800);this.camera.position.set(0,8,8);
    this.composer=new EffectComposer(this.gl);this.renderPass=new RenderPass(this.scene,this.camera);this.bloom=new UnrealBloomPass(new T.Vector2(800,600),.22,.32,1.35);this.output=new OutputPass();
    this.composer.addPass(this.renderPass);this.composer.addPass(this.bloom);this.composer.addPass(this.output);
    this.effects=new Effects(this.scene);this.contacts=contactTexture();this.carMeshes=[];this.particles=[];this.marks=[];this.backdrop=null;this.shake=0;this.avgRenderMs=0;this.world=null;this.activeRace=null;
    this.time=0;this.heading=0;this.cameraReady=false;this.quality='auto';this.tier=innerWidth<700?'medium':'high';this.cameraMode='chase';this.autoTime=0;this.slowTime=0;this.loss=false;this.lastView='';
    this.reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.loss=true;window.dispatchEvent(new Event('blur'));const el=document.getElementById('storageNotice');if(el){el.hidden=false;el.textContent='그래픽 연결이 중단되었습니다. 복구 후 다시 시작하거나 새로고침해 주세요.';}});
    canvas.addEventListener('webglcontextrestored',()=>{this.loss=false;this.cameraReady=false;});
    this.resize();this.setQuality('auto');
  }
  setQuality(mode){this.quality=['auto','high','medium','low'].includes(mode)?mode:'auto';this.tier=this.quality==='auto'?(innerWidth<700?'medium':'high'):this.quality;this.slowTime=0;this.autoTime=0;this.applyTier();}
  applyTier(){const q=TIERS[this.tier];this.gl.shadowMap.enabled=q.shadow>0;this.bloom.enabled=q.bloom;this.composer.renderTarget1.samples=q.samples;this.composer.renderTarget2.samples=q.samples;
    if(this.world){const s=this.world.sun.shadow;if(s.mapSize.x!==q.shadow&&q.shadow){s.map?.dispose();s.map=null;s.mapSize.set(q.shadow,q.shadow);}}
    this.resize();
  }
  resize(){this.width=innerWidth;this.height=innerHeight;const q=TIERS[this.tier];this.dpr=Math.min(devicePixelRatio||1,q.ratio,Math.sqrt(2300000/(this.width*this.height)));this.gl.setPixelRatio(this.dpr);this.gl.setSize(this.width,this.height,false);this.composer.setPixelRatio(this.dpr);this.composer.setSize(this.width,this.height);this.camera.aspect=this.width/this.height;this.camera.updateProjectionMatrix();this.effects.mat.uniforms.pixel.value=this.dpr;this.cameraReady=false;}
  prepare(track){if(this.world?.track.def.id===track.def.id){this.world.track=track;return;}if(this.world)this.world.dispose();this.world=new World(this.scene,this.gl,track);this.applyTier();this.cameraReady=false;}
  syncCars(race){if(this.activeRace===race)return;for(const m of this.carMeshes){disposeObject(m);this.scene.remove(m);}this.carMeshes=[];this.activeRace=race;this.effects.reset();this.cameraReady=false;
    race.cars.forEach((c,i)=>{const model=createCar(c.spec,String(i+1).padStart(2,'0'));const shadow=new T.Mesh(new T.PlaneGeometry(3.6,5.5),new T.MeshBasicMaterial({map:this.contacts,transparent:true,depthWrite:false,opacity:.55}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.025;shadow.castShadow=false;shadow.receiveShadow=false;model.add(shadow);this.scene.add(model);this.carMeshes.push(model);});
  }
  setCamera(mode){this.cameraMode=['chase','close','hood'].includes(mode)?mode:'chase';this.cameraReady=false;}
  cycleCamera(){const a=['chase','close','hood'];this.setCamera(a[(a.indexOf(this.cameraMode)+1)%a.length]);return this.cameraMode;}
  burst(x,y,color,count){if(!this.world)return;const near=this.world.track.nearest(x,y),p=worldPoint(x,y,heightAt(this.world.track,near.d)+.6);for(let i=0;i<Math.min(65,count);i++)this.effects.emit(p,color,.06+Math.random()*.09,.3+Math.random()*.6,new T.Vector3((Math.random()-.5)*6,Math.random()*4,(Math.random()-.5)*6));}
  render(race,view,dt){if(this.loss)return;const begin=performance.now();this.time+=dt;this.prepare(race.track);this.syncCars(race);const track=race.track,player=race.cars[0],racing=view==='race',moving=racing&&race.phase==='racing';
    const p=worldPoint(player.x,player.y,heightAt(track,player.nearestD));
    this.carMeshes.forEach((m,i)=>{const c=race.cars[i],h=heightAt(track,c.nearestD),pitch=Math.atan2(heightAt(track,c.nearestD+12)-heightAt(track,c.nearestD-12),24*SCALE);m.position.copy(worldPoint(c.x,c.y,h+.05));m.rotation.set(0,Math.PI/2-c.angle,0);m.userData.body.rotation.x=-pitch;animateCar(m,moving?c.speed*SCALE:0,c.slip||0,moving&&c.boostTime>0,moving?dt:0,this.time);});
    if(moving){if(player.drifting)this.effects.skid(player,track);else this.effects.last=[null,null];if(player.boostTime>0){const q=p.clone();q.y+=.44;q.x-=Math.cos(player.angle)*2.3;q.z-=Math.sin(player.angle)*2.3;this.effects.emit(q,0x63dcff,.08,.3,new T.Vector3(-Math.cos(player.angle)*4,0,-Math.sin(player.angle)*4));}}
    this.particles.length=this.effects.update(moving?dt:0);this.marks.length=this.effects.marks.count;this.world.update(player);
    if(view!==this.lastView){this.cameraReady=false;this.lastView=view;}
    const target=new T.Vector3(),desired=new T.Vector3();let fov=64;
    if(view==='menu'||view==='garage'){
      const a=player.angle+.95+(this.reduceMotion?0:Math.sin(this.time*.18)*.22);desired.copy(p).add(new T.Vector3(Math.cos(a)*7.9,3.3,Math.sin(a)*7.9));target.copy(p).y+=.65;fov=47;
      if(this.width>850)this.camera.setViewOffset(this.width,this.height,-this.width*.20,0,this.width,this.height);else this.camera.clearViewOffset();
    }else{
      this.camera.clearViewOffset();if(!this.cameraReady)this.heading=player.motionAngle;
      this.heading+=angleDiff(player.motionAngle,this.heading)*(1-Math.exp(-dt*6.5));const fx=Math.cos(this.heading),fz=Math.sin(this.heading),mobile=this.width<this.height;
      const mode=this.cameraMode;let distance=mode==='close'?5.7:8.4,height=mode==='close'?2.25:3.9,look=mode==='close'?5:6.7;
      if(mobile){distance+=2.2;height+=1.6;look+=1.5;}
      if(mode==='hood'){distance=-.63;height=1.39;look=12;}
      const boost=player.boostTime>0&&moving;fov=(mobile?72:63)+clamp(player.speed/233,0,1)*8+(boost&&!this.reduceMotion?7:0);
      desired.copy(p).add(new T.Vector3(-fx*distance,height,-fz*distance));target.copy(p).add(new T.Vector3(fx*look,.85,fz*look));
      if(this.shake>0&&!this.reduceMotion){desired.x+=Math.sin(this.time*91)*this.shake*.018;desired.y+=Math.cos(this.time*71)*this.shake*.016;this.shake=Math.max(0,this.shake-dt*10);}
    }
    if(this.camera.position.distanceTo(desired)>30)this.cameraReady=false;
    if(!this.cameraReady){this.camera.position.copy(desired);this.look=target.clone();this.camera.fov=fov;this.cameraReady=true;}else{const blend=1-Math.exp(-dt*7);this.camera.position.lerp(desired,blend);this.look.lerp(target,1-Math.exp(-dt*9));this.camera.fov=T.MathUtils.lerp(this.camera.fov,fov,1-Math.exp(-dt*4));}
    this.camera.lookAt(this.look);this.camera.updateProjectionMatrix();this.gl.info.reset();
    if(this.bloom.enabled)this.composer.render();else this.gl.render(this.scene,this.camera);
    const elapsed=performance.now()-begin;this.avgRenderMs=this.avgRenderMs*.95+elapsed*.05;
    if(this.quality==='auto'&&racing&&dt>0){this.autoTime+=dt;if(dt>.036)this.slowTime+=dt;else this.slowTime=Math.max(0,this.slowTime-dt*.3);if(this.autoTime>5&&this.slowTime>3&&this.tier!=='low'){this.tier=this.tier==='high'?'medium':'low';this.applyTier();this.slowTime=0;this.autoTime=0;}}
  }
  mini(canvas,race){if(!canvas)return;const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;g.clearRect(0,0,w,h);const samples=race.track.samples,xs=samples.map(p=>p.x),ys=samples.map(p=>p.y);const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys),scale=Math.min((w-28)/(xmax-xmin),(h-26)/(ymax-ymin));const ox=(w-(xmax-xmin)*scale)/2-xmin*scale,oy=(h-(ymax-ymin)*scale)/2-ymin*scale;
    g.lineJoin='round';g.lineCap='round';g.beginPath();samples.forEach((p,i)=>{if(i)g.lineTo(p.x*scale+ox,p.y*scale+oy);else g.moveTo(p.x*scale+ox,p.y*scale+oy);});g.closePath();g.strokeStyle='#a8c3cf35';g.lineWidth=9;g.stroke();g.strokeStyle='#b9d4cf';g.lineWidth=2;g.stroke();
    for(const c of [...race.cars].reverse()){g.beginPath();g.arc(c.x*scale+ox,c.y*scale+oy,c.id===0?4.5:3.1,0,Math.PI*2);g.fillStyle=c.id===0?'#d6ff6d':c.spec.color;g.fill();g.strokeStyle='#0b1a25';g.lineWidth=1.5;g.stroke();}
  }
  metrics(){return {engine:'three.js r170 / WebGL2',quality:this.quality,effectiveQuality:this.tier,camera:this.cameraMode,drawCalls:this.gl.info.render.calls,triangles:this.gl.info.render.triangles,geometries:this.gl.info.memory.geometries,textures:this.gl.info.memory.textures,shadowMap:TIERS[this.tier].shadow,bloom:this.bloom.enabled,pixelRatio:this.dpr,renderMeanMs:this.avgRenderMs,particles:this.particles.length,marks:this.marks.length};}
}
// 미리보기는 공용 렌더러 한 개와 캐시를 사용한다. 차고를 열 때마다 WebGL 컨텍스트를 만들지 않는다.
let preview=null;const previews=new Map();
function carPreview(spec,w,h){const key=spec.id+':'+w+':'+h;if(previews.has(key))return previews.get(key);
  if(!preview){const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.15;const scene=new T.Scene();scene.add(new T.HemisphereLight(0xf4fbff,0x406782,3));const sun=new T.DirectionalLight(0xffeac7,4);sun.position.set(4,8,5);scene.add(sun);const fill=new T.DirectionalLight(0x73d5ff,2.5);fill.position.set(-6,3,-4);scene.add(fill);preview={r,scene,camera:new T.PerspectiveCamera(35,1,.1,100)};}
  const {r,scene,camera}=preview,model=createCar(spec);scene.add(model);r.setSize(w,h,false);camera.aspect=w/h;camera.fov=w/h>1.8?30:39;camera.position.set(5.5,3.5,6.7).multiplyScalar(w/h>1.8?.72:1.08);camera.lookAt(0,.7,0);camera.updateProjectionMatrix();r.render(scene,camera);const cn=document.createElement('canvas');cn.width=w;cn.height=h;cn.getContext('2d').drawImage(r.domElement,0,0);scene.remove(model);disposeObject(model);previews.set(key,cn);if(previews.size>16)previews.delete(previews.keys().next().value);return cn;
}
export function showroom(canvas,spec){const w=Math.max(200,Math.round(canvas.clientWidth*1.6)),h=Math.max(120,Math.round(canvas.clientHeight*1.6));canvas.width=w;canvas.height=h;const g=canvas.getContext('2d');g.clearRect(0,0,w,h);g.drawImage(carPreview(spec,w,h),0,0);}
export function drawKart(g,x,y,angle,spec,scale){const w=g.canvas.width,h=g.canvas.height;g.clearRect(0,0,w,h);g.drawImage(carPreview(spec,w,h),0,0);}