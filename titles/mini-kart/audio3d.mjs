// 외부 음원 없는 엔진/노면/부스터 사운드. 사용자의 첫 조작 이후에만 AudioContext를 생성한다.
export class RaceAudio {
  constructor(enabled){this.enabled=enabled;this.ctx=null;this.lastFx=0;}
  unlock(){try{
    if(!this.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const c=this.ctx=new AC();this.master=c.createGain();this.master.gain.value=this.enabled()?.16:0;this.master.connect(c.destination);
      this.motor=c.createGain();this.motor.gain.value=0;const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=700;filter.Q.value=.65;this.filter=filter;filter.connect(this.motor);this.motor.connect(this.master);
      this.oscs=[c.createOscillator(),c.createOscillator()];this.oscs.forEach((o,i)=>{o.type=i?'triangle':'sawtooth';o.frequency.value=42*(i+1);const mix=c.createGain();mix.gain.value=i?.5:.33;o.connect(mix);mix.connect(filter);o.start();});
      const buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate),data=buffer.getChannelData(0);let last=0;for(let i=0;i<data.length;i++){last=(last+(Math.random()*2-1)*.08)/1.035;data[i]=last;}
      const noise=c.createBufferSource();noise.buffer=buffer;noise.loop=true;const high=c.createBiquadFilter();high.type='highpass';high.frequency.value=800;this.tyres=c.createGain();this.tyres.gain.value=0;noise.connect(high);high.connect(this.tyres);this.tyres.connect(this.master);noise.start();
      this.whistle=c.createOscillator();this.whistle.type='sine';this.boostGain=c.createGain();this.boostGain.gain.value=0;this.whistle.connect(this.boostGain);this.boostGain.connect(this.master);this.whistle.start();
    }if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  }catch{/* 오디오 오류가 발생해도 게임은 계속한다. */}}
  update(race){if(!this.ctx)return;try{const c=this.ctx,t=c.currentTime,p=race.cars[0],active=race.phase==='racing';this.master.gain.setTargetAtTime(this.enabled()?.16:0,t,.05);this.motor.gain.setTargetAtTime(active?.34:0,t,.08);
    const gear=Math.min(5,Math.floor(p.speed/47)),rpm=46+(p.speed%47)*1.24+gear*8;this.oscs[0].frequency.setTargetAtTime(rpm,t,.09);this.oscs[1].frequency.setTargetAtTime(rpm*2.01,t,.09);this.filter.frequency.setTargetAtTime(380+p.speed*2.5,t,.1);
    this.tyres.gain.setTargetAtTime(active&&p.drifting?.68:active&&!p.road?.27:0,t,.09);this.whistle.frequency.setTargetAtTime(390+(1.5-p.boostTime)*180,t,.09);this.boostGain.gain.setTargetAtTime(active&&p.boostTime>0?.028:0,t,.08);
  }catch{}}
  tone(freq=600,duration=.12,type='sine'){if(!this.enabled()||!this.ctx||this.ctx.state!=='running')return;const c=this.ctx,t=c.currentTime;if(t-this.lastFx<.055)return;this.lastFx=t;
    try{const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(55,freq*.72),t+duration);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.23,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(this.master);o.start();o.stop(t+duration+.02);o.onended=()=>{o.disconnect();g.disconnect();};}catch{}
  }
}