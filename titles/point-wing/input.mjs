// 누른 지점을 중심으로 하는 가상 조이스틱. 화면 좌표를 기체 목표 위치로 쓰지 않는다.
export const STICK_RADIUS=42,STICK_DEAD_ZONE=6;
// 조이스틱·키보드 이동만 절반으로 낮춘다. 기체별 상대 속도와 기존 저장값은 유지한다.
export const FLIGHT_SPEED_SCALE=0.5;
export function joystickVector(dx,dy,radius=STICK_RADIUS,deadZone=STICK_DEAD_ZONE){
 const zero={x:0,y:0,strength:0,knobX:0,knobY:0};
 if(![dx,dy,radius,deadZone].every(Number.isFinite)||radius<=0||deadZone<0||deadZone>=radius)return zero;
 const distance=Math.hypot(dx,dy);if(!distance||!Number.isFinite(distance))return zero;
 const strength=Math.min(1,Math.max(0,(distance-deadZone)/(radius-deadZone))),reach=Math.min(radius,distance);
 return {x:dx/distance*strength,y:dy/distance*strength,strength,knobX:dx/distance*reach,knobY:dy/distance*reach};
}
export class Controls{
 constructor(canvas,{active,engine,wake,pause,nova}){
  this.canvas=canvas;this.surface=canvas.closest('#play')||canvas;
  this.active=active;this.engine=engine;this.wake=wake;this.keys=new Set();this.pointer=null;this.anchor=null;this.vector=joystickVector(0,0);
  this.layer=document.createElement('div');this.layer.id='joystickLayer';this.layer.className='joystick-layer';this.layer.hidden=true;this.layer.setAttribute('aria-hidden','true');
  this.base=document.createElement('div');this.base.className='flight-stick';
  this.nub=document.createElement('i');this.nub.className='flight-stick__nub';
  this.base.append(this.nub);this.layer.append(this.base);document.body.append(this.layer);
  this.surface.addEventListener('pointerdown',e=>this.begin(e));
  this.surface.addEventListener('pointermove',e=>this.move(e));
  // 포인터 캡처가 실패하거나 게임판 밖에서 손을 떼어도 입력이 남지 않게 한다.
  for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{if(e.pointerId===this.pointer)this.end();},true);
  this.surface.addEventListener('lostpointercapture',e=>{if(e.pointerId===this.pointer)this.end();});
  this.surface.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('keydown',e=>{
   if(['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return;
   if(['KeyP','Escape'].includes(e.code)&&!document.querySelector('dialog[open]')){e.preventDefault();if(!e.repeat)pause();return;}
   if(!this.active()||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code))return;
   e.preventDefault();this.wake();if(e.code==='Space'){if(!e.repeat)nova();}else this.keys.add(e.code);
  });
  addEventListener('keyup',e=>{if(this.keys.delete(e.code))this.stop();});
  for(const type of ['blur','resize','orientationchange','pagehide'])addEventListener(type,()=>this.reset());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.reset();});
  window.visualViewport?.addEventListener('resize',()=>this.reset());
  window.visualViewport?.addEventListener('scroll',()=>this.reset());
 }
 begin(e){
  if(!this.active()||this.pointer!==null||e.button>0||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
  // 노바·일시정지 등의 버튼은 조이스틱 입력으로 가로채지 않는다.
  if(e.target?.closest?.('button,a,input,select,textarea,[role="button"]'))return;
  e.preventDefault();this.wake();this.pointer=e.pointerId;this.anchor={x:e.clientX,y:e.clientY};this.vector=joystickVector(0,0);
  this.stop();try{this.surface.setPointerCapture(e.pointerId);}catch{}
  this.base.style.left=e.clientX+'px';this.base.style.top=e.clientY+'px';
  this.nub.style.transform='translate3d(0,0,0)';this.base.classList.remove('moving');this.layer.hidden=false;
  this.canvas.focus({preventScroll:true});
 }
 move(e){
  if(e.pointerId!==this.pointer)return;
  if(!this.active()||(e.pointerType==='mouse'&&(e.buttons&1)===0)){this.end();return;}
  if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
  e.preventDefault();this.vector=joystickVector(e.clientX-this.anchor.x,e.clientY-this.anchor.y);
  this.nub.style.transform=`translate3d(${this.vector.knobX.toFixed(2)}px,${this.vector.knobY.toFixed(2)}px,0)`;
  this.base.classList.toggle('moving',this.vector.strength>0);
 }
 stop(){const p=this.engine()?.p;if(p){p.tx=p.x;p.ty=p.y;}}
 end(){
  const id=this.pointer;this.pointer=null;this.anchor=null;this.vector=joystickVector(0,0);this.layer.hidden=true;this.stop();
  if(id!==null){try{if(this.surface.hasPointerCapture(id))this.surface.releasePointerCapture(id);}catch{}}
 }
 update(dt){
  if(!this.active()){if(this.pointer!==null||this.keys.size)this.reset();return;}
  if(!Number.isFinite(dt)||dt<=0)return;
  const e=this.engine();if(!e)return;const p=e.p;
  let x=Number(this.keys.has('ArrowRight')||this.keys.has('KeyD'))-Number(this.keys.has('ArrowLeft')||this.keys.has('KeyA'));
  let y=Number(this.keys.has('ArrowDown')||this.keys.has('KeyS'))-Number(this.keys.has('ArrowUp')||this.keys.has('KeyW'));
  const d=Math.hypot(x,y);
  if(d){x/=d;y/=d;}else{x=this.vector.x;y=this.vector.y;}
  // 매 스텝 현재 기체 위치에서 상대 이동한다. 탭·중립·손 떼기는 즉시 정지한다.
  if(!x&&!y){this.stop();return;}
  const step=p.speed*FLIGHT_SPEED_SCALE*Math.min(.05,dt);e.aim(p.x+x*step,p.y+y*step);
 }
 reset(){this.keys.clear();this.end();}
}
