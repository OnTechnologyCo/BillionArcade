// 미니 카트 3D — 독립 제작 차량 메시. 실차 모델/브랜드/외부 모델을 사용하지 않는다.
import * as T from './lib/three.module.min.js';

export function mesh(parent, geometry, material, x=0, y=0, z=0) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x,y,z); object.castShadow=true; object.receiveShadow=true;
  parent.add(object); return object;
}
export function box(parent, material, w,h,d,x=0,y=0,z=0) {
  return mesh(parent,new T.BoxGeometry(w,h,d),material,x,y,z);
}
// 단면을 연결한 곡면: z, 반폭, 바닥, 윗면. 차체는 단순 박스가 아닌 전용 메시다.
function loft(sections) {
  const vertices=[], indices=[], rings=12;
  for(const [z,w,b,h] of sections) {
    const bevel=Math.min(.105,(h-b)*.28);
    for(const [x,y] of [[-.86*w,b],[.86*w,b],[w,b+bevel],[w,h-bevel],
      [.94*w,h-.025],[.78*w,h],[.35*w,h+.018],[-.35*w,h+.018],
      [-.78*w,h],[-.94*w,h-.025],[-w,h-bevel],[-w,b+bevel]]) vertices.push(x,y,z);
  }
  for(let r=0;r<sections.length-1;r++) for(let j=0;j<rings;j++) {
    const a=r*rings+j,b=r*rings+(j+1)%rings,c=a+rings,d=b+rings;
    indices.push(a,b,c,b,d,c);
  }
  for(let j=1;j<rings-1;j++) {
    indices.push(0,j+1,j);
    const last=(sections.length-1)*rings; indices.push(last,last+j,last+j+1);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
function lineTube(parent,points,radius,material) {
  return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),20,radius,5,false),material);
}
function decal(text,bg,fg) {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,256,128);
  ctx.fillStyle=fg;ctx.font='900 italic 82px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,69);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
// 같은 재질의 정적 부품을 합쳐 차량별 드로우콜을 제한한다. 바퀴/부스터는 따로 애니메이션한다.
function bake(group) {
  group.updateMatrixWorld(true);const buckets=new Map();
  for(const child of [...group.children]) {
    if(!child.isMesh)continue;
    let geo=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();geo.applyMatrix4(child.matrix);
    if(!buckets.has(child.material))buckets.set(child.material,[]);
    buckets.get(child.material).push(geo);child.geometry.dispose();group.remove(child);
  }
  for(const [material,parts] of buckets) {
    const merged=new T.BufferGeometry();
    for(const key of ['position','normal','uv']) {
      if(!parts.every(g=>g.attributes[key]))continue;
      const len=parts.reduce((sum,g)=>sum+g.attributes[key].array.length,0),arr=new Float32Array(len);let offset=0;
      for(const g of parts){arr.set(g.attributes[key].array,offset);offset+=g.attributes[key].array.length;}
      merged.setAttribute(key,new T.BufferAttribute(arr,parts[0].attributes[key].itemSize));
    }
    mesh(group,merged,material);for(const g of parts)g.dispose();
  }
}
export function createCar(spec,number='01') {
  const root=new T.Group(),body=new T.Group();root.add(body);
  const paint=new T.MeshPhysicalMaterial({color:spec.color,metalness:.58,roughness:.25,clearcoat:1,clearcoatRoughness:.16,envMapIntensity:1.5});
  const carbon=new T.MeshStandardMaterial({color:0x101820,metalness:.45,roughness:.42});
  const glass=new T.MeshPhysicalMaterial({color:0x102935,metalness:.68,roughness:.09,clearcoat:1,envMapIntensity:2.2});
  const silver=new T.MeshStandardMaterial({color:0xb7c7d2,metalness:.9,roughness:.24});
  const stripe=new T.MeshStandardMaterial({color:0xe5fff2,roughness:.32,metalness:.35});
  const black=new T.MeshStandardMaterial({color:0x080b10,roughness:.88});
  const light=new T.MeshBasicMaterial({color:new T.Color(0xa6f9ff).multiplyScalar(3.4),toneMapped:false});
  const tail=new T.MeshBasicMaterial({color:new T.Color(0xff1f46).multiplyScalar(2.6),toneMapped:false});
  const hot=new T.MeshBasicMaterial({color:new T.Color(0x44ceff).multiplyScalar(3),toneMapped:false});
  // 차량 앞쪽 +Z: 낮은 코, 볼륨 있는 휀더, 긴 테일과 독립된 조종석.
  mesh(body,loft([[-2.1,.74,.29,.63],[-1.76,.95,.27,.85],[-1.27,1.01,.28,.87],
    [-.62,.82,.29,.79],[.25,.8,.28,.76],[1.05,.96,.27,.78],[1.65,.94,.3,.64],[2.12,.77,.32,.5]]),paint);
  mesh(body,loft([[-2.17,.8,.22,.31],[-1.6,1.02,.19,.28],[.8,1,.2,.28],[2.25,.96,.25,.32]]),carbon);
  mesh(body,loft([[-1.04,.60,.76,.82],[-.66,.60,.78,1.33],[.05,.54,.76,1.42],[.64,.61,.71,1.04],[.9,.60,.68,.74]]),glass);
  // 차체 중앙 프레임과 뒤쪽 엔진 커버.
  box(body,paint,.105,.045,1.2,0,1.434,-.11);
  for(const side of [-1,1]) {
    lineTube(body,[[side*.60,.80,-.96],[side*.61,1.28,-.65],[side*.54,1.41,.02],[side*.62,.78,.84]],.034,paint);
    box(body,carbon,.13,.12,2.1,side*.89,.34,-.03);
    box(body,paint,.08,.045,1.8,side*.94,.40,-.10);
    // 낮은 프런트 램프와 검정 공기 흡입구.
    const lamp=box(body,carbon,.53,.13,.18,side*.58,.565,1.95);lamp.rotation.y=side*.13;
    const led=box(body,light,.43,.034,.03,side*.58,.592,2.052);led.rotation.y=side*.13;
    box(body,carbon,.43,.125,.13,side*.6,.36,2.13);
    for(let j=0;j<4;j++)box(body,carbon,.26,.025,.055,side*.67,.834,-.67-j*.12);
    // 바퀴 위 곡선형 아치, 부드럽게 이어지는 휀더.
    for(const z of [-1.31,1.22]) {
      const arc=[];for(let k=0;k<=12;k++){const a=Math.PI*k/12;arc.push([side*1.01,.49+Math.sin(a)*.59,z+Math.cos(a)*.64]);}
      const fv=[],fi=[];
      for(let k=0;k<=24;k++){const a=Math.PI*k/24;for(const x of [side*.82,side*1.19])fv.push(x,.49+Math.sin(a)*.59,z+Math.cos(a)*.64);if(k<24){const q=k*2;if(side>0)fi.push(q,q+1,q+2,q+1,q+3,q+2);else fi.push(q,q+2,q+1,q+1,q+2,q+3);}}
      const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(fv,3));fg.setIndex(fi);fg.computeVertexNormals();mesh(body,fg,paint);
      lineTube(body,arc,.027,paint);
    }
    box(body,tail,.6,.05,.045,side*.48,.655,-2.14);
    for(let j=0;j<3;j++)box(body,carbon,.06,.18,.3,side*(.25+j*.19),.28,-2.14);
    box(body,carbon,.08,.55,.13,side*.68,1.06,-1.73);
    const end=box(body,paint,.06,.26,.54,side*1.05,1.38,-1.77);end.rotation.x=.08;
    const exhaust=mesh(body,new T.CylinderGeometry(.1,.12,.24,12),silver,side*.42,.39,-2.17);exhaust.rotation.x=Math.PI/2;
    const inlet=mesh(body,new T.CylinderGeometry(.076,.076,.25,12),black,side*.42,.39,-2.2);inlet.rotation.x=Math.PI/2;
    box(body,silver,.06,.025,.24,side*.64,.89,-.02);
  }
  const wing=box(body,carbon,2.17,.095,.49,0,1.37,-1.79);wing.rotation.x=-.06;
  box(body,paint,2.1,.024,.07,0,1.428,-1.99);
  // 형광 라인, 번호, 보닛의 그래픽은 이 게임용으로 직접 구성한다.
  for(const x of [-.15,.15]) {const s=box(body,stripe,.075,.014,1.23,x,.719,1.28);s.rotation.x=.15;}
  const plate=new T.MeshStandardMaterial({map:decal(number,'#101923','#ebfff5'),roughness:.5});
  const hood=mesh(body,new T.PlaneGeometry(.36,.22),plate,0,.83,.98);hood.rotation.x=-Math.PI/2;
  bake(body);
  const wheelPivots=[], wheelSpins=[];
  for(const side of [-1,1])for(const z of [-1.31,1.22]) {
    const pivot=new T.Group();pivot.position.set(side*.99,.5,z);root.add(pivot);
    const spin=new T.Group();pivot.add(spin);wheelPivots.push(pivot);wheelSpins.push(spin);
    const tyre=mesh(spin,new T.CylinderGeometry(.48,.48,.30,28,1),black);tyre.rotation.z=Math.PI/2;
    const rim=mesh(spin,new T.CylinderGeometry(.335,.335,.315,24),carbon);rim.rotation.z=Math.PI/2;
    for(const wall of [-1,1]) {
      const ring=mesh(spin,new T.TorusGeometry(.325,.027,5,24),silver,wall*.163,0,0);ring.rotation.y=Math.PI/2;
      const bead=mesh(spin,new T.TorusGeometry(.426,.012,4,28),carbon,wall*.151,0,0);bead.rotation.y=Math.PI/2;
      for(let spoke=0;spoke<5;spoke++) {
        const a=spoke*Math.PI*2/5;const rod=box(spin,silver,.018,.53,.039,wall*.17,0,0);rod.rotation.x=a;
      }
      const cap=mesh(spin,new T.CylinderGeometry(.083,.083,.035,12),silver,wall*.185,0,0);cap.rotation.z=Math.PI/2;
    }
    bake(spin);
    const caliper=box(pivot,new T.MeshStandardMaterial({color:0xffb645,metalness:.25,roughness:.38}),.04,.23,.11,side*.178,.14,-.20);
    caliper.castShadow=false;
  }
  const flames=[];
  for(const side of [-1,1]) {
    const flame=mesh(root,new T.ConeGeometry(.11,.95,10),hot,side*.42,.4,-2.62);flame.rotation.x=-Math.PI/2;flame.visible=false;flame.castShadow=false;flames.push(flame);
  }
  root.userData={body,wheelPivots,wheelSpins,flames,specId:spec.id};return root;
}
export function animateCar(car,speed,slip,boost,dt,time) {
  const d=car.userData;
  d.wheelSpins.forEach(w=>{w.rotation.x+=speed*dt/.48;});
  d.wheelPivots.forEach((w,i)=>{if(i%2===1)w.rotation.y=THREEClamp(slip*1.8,-.4,.4);});
  d.body.rotation.z=T.MathUtils.lerp(d.body.rotation.z,-slip*.13,Math.min(1,dt*8));
  for(const f of d.flames){f.visible=boost;f.scale.y=.75+Math.sin(time*63)*.15+(boost?.6:0);}
}
function THREEClamp(value,min,max){return Math.max(min,Math.min(max,value));}
export function disposeObject(root) {
  const geometries=new Set(),materials=new Set(),textures=new Set();
  root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}