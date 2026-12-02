import {Engine,defaultProfile,validateProfile} from './engine.mjs';
export class Store{
 constructor(){this.enabled=true;this.warning='';}
 read(k){try{return localStorage.getItem('pw_'+k);}catch{this.warning='저장소가 차단되어 이번 작전은 저장되지 않습니다.';return null;}}
 write(k,v){if(!this.enabled)return;try{localStorage.setItem('pw_'+k,JSON.stringify(v));}catch{this.warning='저장 공간이 부족하거나 저장이 차단되었습니다.';}}
 remove(k){if(!this.enabled)return;try{localStorage.removeItem('pw_'+k);}catch{}}
 backup(k,v){if(!this.enabled)return;try{if(v)localStorage.setItem('pw_broken_'+k,v.slice(0,250000));}catch{}this.remove(k);this.warning='손상된 저장을 별도 보관하고 새 작전을 준비했습니다.';}
 profile(){const raw=this.read('profile');if(raw){try{return validateProfile(JSON.parse(raw));}catch{this.backup('profile',raw);}}const p=defaultProfile();if(matchMedia('(prefers-reduced-motion: reduce)').matches)p.effects='low';return p;}
 saveProfile(p){this.write('profile',p);this.write('best',p.best);}
 run(){const raw=this.read('run');if(!raw)return null;try{const v=JSON.parse(raw);if(v.version!==1||typeof v.id!=='string'||v.id.length>80)throw Error('run');return {id:v.id,engine:Engine.restore(v.engine)};}catch{this.backup('run',raw);return null;}}
 saveRun(engine,id){if(engine&&['playing','paused','upgrade'].includes(engine.phase))this.write('run',{version:1,id,engine:engine.serialize()});}
}
