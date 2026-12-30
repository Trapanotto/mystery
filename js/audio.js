// Start and length in seconds in the mono field recording bank.
// The two ambient beds are crossfaded offline. Events share one decoded buffer.
const clips={
  rain:[0,14.36],wind:[14.41,7.09],thunder:[21.55,6.92],bell:[28.52,4.77],
  grit1:[33.34,.37],grit2:[33.76,.42],grit3:[34.23,.33],mud:[34.61,.59],
  creak:[35.25,.81],wood1:[36.11,.46],wood2:[36.62,.50],wood3:[37.17,.52],switch:[37.74,.24],
  hover:[38.03,7],static:[45.08,5]
};

// Short, overlapping air bubbles. Wrap the decay tails across the loop seam.
export function splashSamples(samples,rate,random=Math.random,first=0,count=Infinity){
  const n=samples.length;
  const end=Math.min(first+count,Math.floor(n/rate*490));
  for(let j=first;j<end;j++){
    const offset=Math.floor(random()*n),size=random();
    const frequency=410+4800*size*size;
    const duration=.015+.054*(1-size);
    const level=(.018+random()**4*.13)*(1-.55*size);
    let phase=0;
    for(let k=0;k<duration*rate;k++){
      const t=k/(duration*rate);
      phase+=2*Math.PI*frequency*(1+.38*t)/rate;
      const decay=(1-t)*(1-t);
      samples[(offset+k)%n]+=level*(decay*decay)*Math.min(1,t*26)*(.55*Math.sin(phase)+random()-.5);
    }
  }
}

// A full loop mixes about 1.5 million samples. Yield between small
// batches so the first nearby gutter cannot block a whole frame.
export async function prepareSplash(samples,rate,random=Math.random){
  const total=Math.floor(samples.length/rate*490);
  let first=0;
  while(first<total){
    if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
    const until=performance.now()+2;
    do{
      splashSamples(samples,rate,random,first,8);
      first+=8;
    }while(first<total&&performance.now()<until);
  }
}

export function createAudioSystem(compact=false){
  let ctx,master,weather,bank,rain,wind,drain,enabled=false,loading=false;
  let preparingDrain=false;
  let nextMix=0,nextBell=0,foot=0;
  function sound(name,volume,rate=1,pan=0,delay=0,loop=false){
    const [start,length]=clips[name];
    const src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
    src.buffer=bank;
    src.playbackRate.value=rate;
    gain.gain.value=volume;
    stereo.pan.value=pan;
    src.connect(gain).connect(stereo).connect(loop||name==='thunder'?weather:master);
    if(loop){
      src.loop=true;
      src.loopStart=start;src.loopEnd=start+length;
      src.start(ctx.currentTime,start);
    }else src.start(ctx.currentTime+delay,start,length);
    return {gain:gain.gain,pan:stereo.pan,src};
  }

  async function decode(url){
    const response=await fetch(url);
    if(!response.ok)throw Error(response.statusText);
    return ctx.decodeAudioData(await response.arrayBuffer());
  }

  async function load(){
    loading=true;
    try{
      // Keep identical cue offsets and the original PCM fallback on browsers
      // that support FLAC playback but cannot decode it with Web Audio.
      const wav=()=>decode('assets/audio/altgrund.wav');
      bank=compact&&document.createElement('audio').canPlayType('audio/flac')
        ?await decode('assets/mobile/altgrund.flac').catch(wav):await wav();
      rain=sound('rain',0,1,0,0,true);
      wind=sound('wind',0,1,0,0,true);
      if(reception!==null)tune(reception);
    }catch(error){
      console.warn('Geräusche konnten nicht geladen werden',error);
    }finally{loading=false}
  }

  function setEnabled(value){
    enabled=value;
    if(!ctx&&enabled){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      ctx=new Audio();
      master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
      weather=ctx.createBiquadFilter();weather.type='lowpass';weather.Q.value=-3;
      weather.connect(master);
    }
    if(!ctx)return;
    if(enabled){
      ctx.resume?.().catch(()=>setEnabled(false));
      if(!bank&&!loading)load();
    }
    master.gain.setTargetAtTime(enabled?.69:0,ctx.currentTime,.045);
  }

  function pause(){
    enabled=false;
    if(ctx)ctx.suspend().catch(()=>setEnabled(false));
  }

  async function startDrain(){
    preparingDrain=true;
    try{
      const buffer=ctx.createBuffer(1,72000,24000);
      await prepareSplash(buffer.getChannelData(0),buffer.sampleRate);
      const src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
      src.buffer=buffer;
      src.loop=true;gain.gain.value=0;
      src.connect(gain).connect(stereo).connect(weather);
      src.start();drain={gain:gain.gain,pan:stereo.pan,rate:src.playbackRate};
      nextMix=0;
    }catch(error){
      console.warn('Wassergeräusch konnte nicht erzeugt werden',error);
    }finally{preparingDrain=false}
  }

  function ambience(inside,x,z,yaw,radio,immersion=0,front){
    if(!enabled||!bank||ctx.currentTime<nextMix)return;
    const now=ctx.currentTime;
    nextMix=now+.1;
    const toward=(dx,dz)=>(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,Math.hypot(dx,dz));
    const wall=Math.max(0,1-Math.hypot(x+44,z+32)*.014);
    weather.frequency.setTargetAtTime(inside?1100:11500*(1-immersion)+460*immersion,now,.22);
    rain.gain.setTargetAtTime((inside?.095:.32)*(.45+.8*(front?.shower??.69)),now,.24);
    wind.gain.setTargetAtTime((.065+.22*wall)*(inside?.37:1)*(.55+.9*(front?.gust??.5)),now,.33);
    wind.pan.setTargetAtTime(toward(-44-x,-32-z)*.72,now,.18);
    const hit=front?.drain;
    if(hit&&!drain&&!preparingDrain)startDrain();
    if(drain){
      const proximity=hit?Math.max(0,1-Math.hypot(hit.x-x,hit.z-z)/6):0;
      drain.gain.setTargetAtTime(proximity**2*(.24+.56*(front?.shower??0)),now,.13);
      if(hit){
        drain.pan.setTargetAtTime(toward(hit.x-x,hit.z-z)*.9,now,.09);
        drain.rate.setTargetAtTime(.85+front.shower*.21,now,.3);
      }
    }
    const distance=Math.hypot(x+7,z+75);
    if(radio&&now>nextBell&&distance<62){
      sound('bell',.09+.28*(1-distance/62),.86,toward(-7-x,-75-z)*.8);
      nextBell=now+38+Math.random()*17;
    }
  }

  function playFootstep(sprint,ground){
    if(!enabled||!bank)return;
    const wood=ground==='wood',rate=(sprint?1.09:.94)+Math.random()*.11;
    const pan=++foot%2?.13:-.13,variation=1+foot%3;
    sound((wood?'wood':'grit')+variation,sprint?.34:.25,rate*(wood?.79:1),pan);
    if(wood&&foot%5===1)sound('creak',.12,rate,pan,.045);
    if(ground==='mud')sound('mud',.2,rate,pan,.035);
  }

  function interact(index){
    if(!enabled||!bank)return;
    sound('switch',.34,1.04);
    if(index===0){
      sound('creak',.18,1.8,0,.07);
      sound('wind',.09,2.3,-.12,.15);
    }else if(index===3){
      sound('wood3',.19,1.4,0,.08);
      sound('bell',.31,.72,0,.44);
      nextBell=ctx.currentTime+42;
    }else sound('grit2',.13,1.5,0,.055);
  }
  function playShutter(){
    if(!enabled||!bank)return;
    sound('wood2',.36,1.86);
    sound('switch',.26,1.38,0,.103);
  }
  function triggerThunder(pan=0,volume=.6){
    if(enabled&&bank)sound('thunder',volume,.89+Math.random()*.17,pan);
  }
  let engine,nextFlightMix=0;
  function flyby(pos,listener,yaw,level,scan){
    if(!pos){
      if(engine){
        engine.gain.setTargetAtTime(0,ctx.currentTime,.055);
        engine.src.stop(ctx.currentTime+.4);
        engine=null;
      }
      return;
    }
    if(!enabled||!bank||ctx.currentTime<nextFlightMix)return;
    if(!engine)engine=sound('hover',0,1,0,0,true);
    const now=ctx.currentTime;
    nextFlightMix=now+.065;
    const dx=pos.x-listener.x,dz=pos.z-listener.z;
    const d=Math.hypot(dx,dz,pos.y-listener.y);
    const pan=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,d);
    engine.pan.setTargetAtTime(pan,now,.1);
    engine.gain.setTargetAtTime(level*(.14+.48/(1+d*d/1400)),now,.14);
    engine.src.playbackRate.setTargetAtTime(.87+.21*scan+.045*Math.sin(now*1.3),now,.23);
  }
  let reception=null,noise,carrier;
  function tune(level){
    reception=level;
    if(level===null){
      noise?.src.stop();carrier?.src.stop();
      noise=carrier=null;
      return;
    }
    if(!enabled||!bank)return;
    noise??=sound('wind',0,3.4,0,0,true);
    carrier??=sound('hover',0,1.2,0,0,true);
    noise.gain.setTargetAtTime(.32*(1-level),ctx.currentTime,.035);
    carrier.gain.setTargetAtTime(.19*level,ctx.currentTime,.05);
    carrier.src.playbackRate.setTargetAtTime(.9+.58*level,ctx.currentTime,.04);
  }
  let reversedBell;
  function rewindBell(side){
    if(!enabled||!bank)return;
    // Reverse a short attack from the local effects bank, once per session.
    if(!reversedBell){
      const n=Math.floor(bank.sampleRate*.72);
      const start=Math.floor(clips.bell[0]*bank.sampleRate);
      reversedBell=ctx.createBuffer(1,n,bank.sampleRate);
      const out=reversedBell.getChannelData(0),input=bank.getChannelData(0);
      for(let i=0;i<n;i++)out[i]=input[start+n-1-i]*Math.min(1,i/800,(n-i)/250);
    }
    const src=ctx.createBufferSource(),pan=ctx.createStereoPanner(),gain=ctx.createGain();
    src.buffer=reversedBell;pan.pan.value=side*.85;gain.gain.value=.34;
    src.connect(gain).connect(pan).connect(master);src.start();
  }
  function tracePulse(level){
    if(!enabled||!bank)return;
    sound('bell',.1*level,1.72,0);
    sound('static',.08*level,.62,0,.13);
  }
  function interference(){
    if(enabled&&bank)sound('static',.25,1.12+Math.random()*.18,-.12);
  }
  function busBrake(arrival,order){
    if(!enabled||!bank)return;
    sound('creak',.38,arrival?.62:.8,-.3);
    const hiss=sound('static',.13,arrival?.52:.66,-.24,.1);
    hiss.gain.setTargetAtTime(0,ctx.currentTime+.34,.16);
    hiss.src.stop(ctx.currentTime+1.4);
    sound('switch',.45,.67,-.25,.68);
    if(!arrival)return;
    if(order==='village'){
      for(const [i,delay] of [1.1,1.38,1.72,2.55].entries()){
        sound('switch',.52,1.14-i*.08,-.45+i*.25,delay);
        sound('bell',.045,2.5-i*.09,-.45+i*.25,delay);
      }
    }else sound('bell',.13,order==='ridge'?1.18:2.08,-.25,.9);
  }
  function clockTick(){
    if(enabled&&bank)sound('switch',.15,1.52,.12);
  }
  return {clockTick,busBrake,setEnabled,pause,ambience,playFootstep,interact,playShutter,triggerThunder,flyby,interference,tracePulse,tune,rewindBell};
}
