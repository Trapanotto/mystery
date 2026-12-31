import {autoScale,settings} from './quality.js';

// Start with a single colour pass. A fast machine must sustain each step
// before allocating the next set of render targets. After a failed probe
// wait longer before trying again, especially on a 30 Hz display.
export function governor(profile,modest,limited=false){
  const fixed=profile==='detail'||profile==='ultra';
  const stages=['speed','auto','detail','ultra'];
  const ceiling=limited?0:modest?1:3;
  let tier=0,ready=false,scaler=autoScale();
  let fast=0,slow=0,hold=0,frames=0,elapsed=0;
  function reset(){
    fast=slow=elapsed=frames=0;
    scaler.reset();
  }
  function change(delta){
    tier+=delta;
    hold=delta<0?18000:1400;
    scaler=autoScale();
    reset();
    return true;
  }
  return {
    get mode(){
      if(!ready)return 'speed';
      return profile==='auto'?stages[tier]:profile;
    },
    config(w,h,dpr){
      const mode=this.mode;
      // Keep mobile Auto sharp up to its pixel limit. The explicit speed
      // option has a smaller density and starts below native resolution.
      if(mode==='speed'&&profile!=='speed')
        return settings('auto',w,h,dpr,scaler.scale,true);
      const config=settings(mode,w,h,dpr,scaler.scale);
      if(modest&&mode==='auto'){
        config.ratio=Math.min(config.ratio,1.35,Math.sqrt(1200000/(w*h)));
        config.samples=0;
        config.shadowSize=1024;
        config.aoScale=.55;
        config.bloom=.45;
      }
      return config;
    },
    start(){
      ready=true;
      return fixed;
    },
    reset,
    sample(ms){
      if(!ready||fixed||!Number.isFinite(ms)||ms<=0)return false;
      const auto=profile==='auto';
      const dt=Math.min(250,ms);
      hold=Math.max(0,hold-dt);
      frames++;
      elapsed+=dt;
      // Drop expensive passes before losing resolution. Debounce isolated
      // stalls due to a shader compile or a newly arrived street.
      slow=ms>42?slow+1:0;
      if(auto&&tier>0&&slow>=6)return change(-1);
      if(tier===0&&slow>=8&&scaler.scale>.7){
        scaler=autoScale(.7);
        reset();
        return true;
      }
      if(elapsed>=1200&&frames>=8){
        const mean=elapsed/frames;
        fast=mean<=17.8&&scaler.scale===1&&!hold?fast+1:0;
        frames=elapsed=0;
        if(auto&&tier>0&&mean>(tier===1?28:21))return change(-1);
        if(auto&&tier<ceiling&&fast>=(tier===0&&!modest?1:3))return change(1);
      }
      if(tier<=1&&scaler.sample(ms,tier===0)){
        if(tier===1&&scaler.scale<=.71)return change(-1);
        fast=0;
        return true;
      }
      return false;
    }
  };
}
