/* 미니 카트: 드리프트 컵 — 이 프로젝트를 위해 작성한 주행/트랙 로직. 외부 의존성 없음. */
export const VERSION = 1;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const wrap = (v, n) => ((v % n) + n) % n;
export const angleDiff = (a, b) => Math.atan2(Math.sin(a-b), Math.cos(a-b));
export const CARS = Object.freeze([
  {id:'breeze',name:'산들',desc:'안정적인 균형형',color:'#36e2bb',dark:'#128d81',max:216,accel:124,grip:8.4,turn:2.7,cost:0,stats:[4,4,4]},
  {id:'flare',name:'섬광',desc:'직선에서 강한 속도형',color:'#ffb746',dark:'#d47620',max:233,accel:113,grip:7.3,turn:2.55,cost:220,stats:[5,3,3]},
  {id:'comet',name:'유성',desc:'코너에 강한 민첩형',color:'#b6a0ff',dark:'#715bba',max:209,accel:140,grip:10,turn:3.1,cost:380,stats:[3,5,5]}
]);
export const COURSES = Object.freeze([
 {id:'garden',name:'선셋 코스트',tag:'석양의 해안 순환로 · 입문',theme:'garden',width:112,seed:3401,
  points:[[1190,700],[1130,420],[890,260],[570,290],[330,450],[270,750],[440,1010],[770,1070],[1060,970]]},
 {id:'dunes',name:'레드락 캐니언',tag:'붉은 협곡과 S자 코너 · 보통',theme:'dunes',width:104,seed:8834,
  points:[[1250,760],[1200,450],[1000,240],[760,250],[620,450],[360,430],[240,720],[420,1000],[790,1090],[1110,970]]},
 {id:'harbor',name:'미드나이트 포트',tag:'네온 항구의 연속 코너 · 도전',theme:'harbor',width:100,seed:6679,
  points:[[1230,790],[1190,440],[970,260],[670,260],[490,450],[270,650],[330,950],[640,1080],[940,1040],[1110,900]]}
]);
export function random(seed){let z=seed>>>0;return()=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return z/4294967296;};}
function spline(p0,p1,p2,p3,t){const t2=t*t,t3=t2*t;return [0,1].map(k=>.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3));}
export class Track {
 constructor(def){this.def=def;this.width=def.width*1.08;this.bounds={width:2260,height:1900};this.samples=[];this.length=0;
  const pts=def.points.map(p=>p.map(v=>v*1.45)),n=pts.length;
  for(let i=0;i<n;i++)for(let j=0;j<32;j++){const [x,y]=spline(pts[wrap(i-1,n)],pts[i],pts[(i+1)%n],pts[(i+2)%n],j/32);this.samples.push({x,y,d:0});}
  this.samples.forEach((p,i)=>{p.d=this.length;const b=this.samples[(i+1)%this.samples.length];p.dx=b.x-p.x;p.dy=b.y-p.y;p.len=Math.hypot(p.dx,p.dy);this.length+=p.len;});
 }
 at(dist,lane=0){const d=wrap(dist,this.length),a=this.samples;let lo=0,hi=a.length-1;
  while(lo<hi){const m=Math.ceil((lo+hi)/2);if(a[m].d<=d)lo=m;else hi=m-1;}
  const p=a[lo],t=(d-p.d)/p.len,nx=-p.dy/p.len,ny=p.dx/p.len;
  return {x:p.x+p.dx*t+nx*lane,y:p.y+p.dy*t+ny*lane,angle:Math.atan2(p.dy,p.dx),nx,ny,d};
 }
 nearest(x,y){let best=Infinity,hit=null;
  for(const p of this.samples){const t=clamp(((x-p.x)*p.dx+(y-p.y)*p.dy)/(p.len*p.len),0,1);const px=p.x+p.dx*t,py=p.y+p.dy*t;const ds=(x-px)**2+(y-py)**2;
   if(ds<best){best=ds;hit={x:px,y:py,d:wrap(p.d+p.len*t,this.length),angle:Math.atan2(p.dy,p.dx),side:((x-px)*(-p.dy)+(y-py)*p.dx)/p.len};}}
  return {...hit,distance:Math.sqrt(best)};
 }
}
export const EMPTY_INPUT = Object.freeze({steer:0,drift:false,boost:false});
export class Race {
 constructor(courseIndex=0,carIndex=0,mode='race',assist=true){
  this.track=new Track(COURSES[clamp(courseIndex|0,0,2)]);this.carIndex=clamp(carIndex|0,0,2);this.mode=mode==='time'?'time':'race';this.assist=!!assist;
  this.phase='countdown';this.countdown=3;this.elapsed=0;this.laps=3;this.events=[];this.finishOrder=[];this.result=null;this.collisionCooldown=0;
  const count=this.mode==='race'?4:1;
  this.cars=Array.from({length:count},(_,i)=>{const total=-58-Math.floor(i/2)*48;const lane=(i%2===0?-17:17);const p=this.track.at(total,lane);const spec=i===0?CARS[this.carIndex]:CARS[(i-1)%3];
   return {id:i,spec,x:p.x,y:p.y,angle:p.angle,motionAngle:p.angle,speed:0,total,nearestD:p.d,nextGate:0,completedLaps:0,boost:35,boostTime:0,boostCooldown:0,drifting:false,driftTime:0,driftCharge:0,offTime:0,finished:false,finishTime:0,collisions:0,recoveries:0,boosts:0,driftEarned:0,invalidTime:0,lane:(i-2)*29,slip:0,road:true};});
 }
 event(type,data={}){if(this.events.length<80)this.events.push({type,...data});}
 drainEvents(){return this.events.splice(0);}
 pause(){if(this.phase==='countdown'||this.phase==='racing'){this.resumePhase=this.phase;this.phase='paused';return true;}return false;}
 resume(){if(this.phase==='paused')this.phase=this.resumePhase||'racing';}
 step(dt,input=EMPTY_INPUT){
  if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(dt,1/30);
  if(this.phase==='countdown'){const before=Math.ceil(this.countdown);this.countdown-=dt;if(Math.ceil(this.countdown)!==before)this.event('count',{value:Math.max(0,Math.ceil(this.countdown))});if(this.countdown<=0){this.phase='racing';this.event('go');}return;}
  if(this.phase!=='racing')return;
  this.elapsed+=dt;this.collisionCooldown=Math.max(0,this.collisionCooldown-dt);
  for(const c of this.cars)this.updateCar(c,dt,c.id===0?input:EMPTY_INPUT);
  for(let i=0;i<this.cars.length;i++)for(let j=i+1;j<this.cars.length;j++)this.collide(this.cars[i],this.cars[j]);
  if(this.cars[0].finished&&!this.result){const rank=this.finishOrder.indexOf(0)+1;this.result={rank,time:this.cars[0].finishTime,mode:this.mode,course:this.track.def.id,car:this.cars[0].spec.id,coins:this.mode==='time'?50:[100,75,55,40][rank-1],boosts:this.cars[0].boosts,drift:Math.round(this.cars[0].driftEarned)};this.phase='finished';this.event('finish',this.result);}
 }
 updateCar(c,dt,input){
  if(c.finished){c.speed*=Math.exp(-3*dt);return;}
  const tr=this.track,L=tr.length;const near=tr.nearest(c.x,c.y);const steer=clamp(Number(input.steer)||0,-1,1);const automatic=c.id!==0||this.assist;
  let targetLane=c.id?c.lane+Math.sin(this.elapsed*.7+c.id)*5:0;
  if(c.id)for(const other of this.cars){if(other.id===c.id||other.finished)continue;const ahead=wrap(other.nearestD-near.d,L);if(ahead>0&&ahead<100){const spot=tr.at(other.nearestD);const side=(other.x-spot.x)*spot.nx+(other.y-spot.y)*spot.ny;if(Math.abs(side-targetLane)<33)targetLane=c.id===1?-38:c.id===3?38:side>=0?-38:38;}}
  const look=tr.at(near.d+clamp(c.speed*.44+38,55,145),targetLane);
  const aim=Math.atan2(look.y-c.y,look.x-c.x);const error=angleDiff(aim,c.angle);
  const wantDrift=c.id===0&&!!input.drift&&c.speed>65&&near.distance<tr.width*.58;
  c.drifting=wantDrift&&(Math.abs(steer)>.15||Math.abs(error)>.065);c.slip=angleDiff(c.angle,c.motionAngle);
  let rotation=steer*c.spec.turn;
  if(automatic)rotation+=clamp(error*4.2,-c.spec.turn,c.spec.turn)*(c.id?1:1-Math.abs(steer)*.78);
  c.angle+=rotation*dt*clamp(c.speed/65,.28,1)*(c.drifting?1.12:1);
  c.angle=angleDiff(c.angle,0);
  c.road=near.distance<tr.width*.5-6;
  c.boostCooldown=Math.max(0,c.boostCooldown-dt);c.boostTime=Math.max(0,c.boostTime-dt);
  if(c.id===0&&input.boost&&c.boost>=30&&c.boostCooldown<=0&&c.boostTime<=0){c.boost-=30;c.boostTime=1.45;c.boostCooldown=1.7;c.boosts++;this.event('boost');}
  let max=c.spec.max*(c.id?([1,1.01,.985,1.065][c.id]):1);
  const curve=Math.abs(angleDiff(tr.at(near.d+140).angle,near.angle));
  if(automatic)max*=1-clamp(curve*.19,0,.3);
  if(c.boostTime>0)max*=1.42;
  if(!c.road)max*=.43;
  if(c.drifting)max*=.96;
  if(c.id===0&&input.brake)max*=.22;
  c.speed+=(max-c.speed)*Math.min(1,dt*(c.speed<max?c.spec.accel/90:3.1));
  const grip=c.drifting?3.3:c.spec.grip;
  c.motionAngle+=angleDiff(c.angle,c.motionAngle)*(1-Math.exp(-grip*dt));
  c.x+=Math.cos(c.motionAngle)*c.speed*dt;c.y+=Math.sin(c.motionAngle)*c.speed*dt;
  c.x=clamp(c.x,45,tr.bounds.width-45);c.y=clamp(c.y,45,tr.bounds.height-45);
  // 3D 가드레일 안쪽에서 차체 반폭을 고려해 밀어낸다.
  const wall=tr.nearest(c.x,c.y),limit=tr.width*.73-10;
  if(wall.distance>limit&&wall.distance<tr.width*2){const ratio=limit/wall.distance;c.x=wall.x+(c.x-wall.x)*ratio;c.y=wall.y+(c.y-wall.y)*ratio;
    if(c.id===0&&this.collisionCooldown<=0){c.speed*=.72;c.collisions++;this.collisionCooldown=.35;this.event('bump');}}
  if(c.drifting){c.driftTime+=dt;const earn=(10+Math.abs(c.slip)*18)*dt;c.boost=clamp(c.boost+earn,0,100);c.driftEarned+=earn;c.driftCharge+=earn;}
  else {if(c.driftTime>.3&&c.id===0)this.event('drift',{amount:Math.round(c.driftCharge)});c.driftTime=0;c.driftCharge=0;c.boost=clamp(c.boost+dt*1.8,0,100);}
  const next=tr.nearest(c.x,c.y);let delta=next.d-wrap(c.total,L);if(delta>L/2)delta-=L;else if(delta<-L/2)delta+=L;
  // 거리만으로 랩을 주지 않는다. 순방향 체크포인트 12개와 실제 이동량을 함께 확인한다.
  const old=c.total;const plausible=Math.abs(delta)<Math.max(18,c.speed*dt*3+8)&&next.distance<tr.width*.86;
  if(plausible){c.invalidTime=0;c.total+=delta;const gateDistance=c.nextGate*L/12;
   if(old<gateDistance&&c.total>=gateDistance&&delta>0){c.nextGate++;const done=Math.floor((c.nextGate-1)/12);
    if(done>c.completedLaps){c.completedLaps=done;if(c.id===0)this.event('lap',{lap:done});}
    if(c.completedLaps>=this.laps){c.finished=true;c.finishTime=this.elapsed;this.finishOrder.push(c.id);}
   }
  }
  if(!plausible)c.invalidTime+=dt;
  c.nearestD=next.d;
  c.offTime=next.distance>tr.width*.78?c.offTime+dt:0;
  if(c.offTime>2.4||c.invalidTime>1.5)this.recover(c);
 }
 recover(c=this.cars[0]){
  if(c.finished||this.phase!=='racing')return;
  // 현재 검증된 진행점으로만 복귀. 코스 이탈/리셋으로 지름길이나 체크포인트 건너뛰기 불가.
  const p=this.track.at(c.total,c.id?c.lane:0);c.x=p.x;c.y=p.y;c.angle=p.angle;c.motionAngle=p.angle;c.speed=35;c.nearestD=p.d;c.offTime=0;c.invalidTime=0;c.boostTime=0;c.recoveries++;
  if(c.id===0)this.event('recover');
 }
 collide(a,b){if(a.finished||b.finished)return;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=28||d<.0001)return;
  const push=(28-d)*.5,nx=dx/d,ny=dy/d;a.x-=nx*push;a.y-=ny*push;b.x+=nx*push;b.y+=ny*push;
  const closing=(Math.cos(a.motionAngle)*a.speed-Math.cos(b.motionAngle)*b.speed)*nx+(Math.sin(a.motionAngle)*a.speed-Math.sin(b.motionAngle)*b.speed)*ny;
  if(this.collisionCooldown<=0&&closing>12){a.speed*=.9;b.speed*=.9;a.collisions++;b.collisions++;this.collisionCooldown=.3;if(a.id===0||b.id===0)this.event('bump');}
 }
 standings(){return [...this.cars].sort((a,b)=>a.finished&&b.finished?a.finishTime-b.finishTime:a.finished?-1:b.finished?1:b.total-a.total);}
 snapshot(){const p=this.cars[0];return {phase:this.phase,countdown:this.countdown,elapsed:this.elapsed,rank:this.standings().findIndex(c=>c.id===0)+1,lap:Math.min(3,p.completedLaps+1),player:{x:p.x,y:p.y,angle:p.angle,speed:p.speed,boost:p.boost,boostTime:p.boostTime,drifting:p.drifting,total:p.total,nextGate:p.nextGate,completedLaps:p.completedLaps,recoveries:p.recoveries,boosts:p.boosts},length:this.track.length,result:this.result};}
}
export function defaultSave(){return {version:VERSION,coins:0,owned:['breeze'],car:'breeze',course:0,mode:'race',sound:true,assist:true,quality:'auto',camera:'chase',records:{},wins:0};}
export function validateSave(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==VERSION)throw Error('저장 버전/형식 불일치');
 if(!Number.isSafeInteger(value.coins)||value.coins<0||value.coins>100000000)throw Error('코인 데이터 오류');
 const s=defaultSave();s.coins=value.coins;s.owned=Array.isArray(value.owned)?[...new Set(['breeze',...value.owned.filter(x=>CARS.some(c=>c.id===x))])]:['breeze'];
 s.car=s.owned.includes(value.car)?value.car:'breeze';s.course=clamp(Number.isInteger(value.course)?value.course:0,0,2);s.mode=value.mode==='time'?'time':'race';s.sound=value.sound!==false;s.assist=value.assist!==false;s.wins=Number.isSafeInteger(value.wins)&&value.wins>=0?value.wins:0;
 if(value.records&&typeof value.records==='object')for(const course of COURSES)for(const mode of ['race','time']){const k=course.id+':'+mode,v=value.records[k];if(Number.isFinite(v)&&v>0&&v<86400)s.records[k]=v;}
 s.quality=['auto','high','medium','low'].includes(value.quality)?value.quality:'auto';
 s.camera=['chase','close','hood'].includes(value.camera)?value.camera:'chase';
 return s;
}
export function formatTime(n){if(!Number.isFinite(n)||n<0)return '--:--.--';const ticks=Math.round(n*100),minutes=Math.floor(ticks/6000),seconds=(ticks%6000)/100;return `${String(minutes).padStart(2,'0')}:${seconds.toFixed(2).padStart(5,'0')}`;}
