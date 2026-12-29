import {clearShot} from './sighting.js';
import {shaft} from './shaft.js';
import * as T from '../vendor/three.js';
import {createGlowSpriteTexture} from './textures.js';

const smooth=T.MathUtils.smoothstep;
export const duration=42;

// Travel from beyond the eastern ridge through the gap above the reservoir.
export function flight(t,position){
  const approach=smooth(t,0,21),depart=smooth(t,32,42);
  position.set(
    112-116*approach-96*depart+1.4*Math.sin(t*.36),
    14+29*smooth(t,0,8)-30*smooth(t,8,21)+92*depart+.31*Math.sin(t*1.45),
    47-75*approach-62*depart+1.7*Math.cos(t*.51)
  );
  const scan=smooth(t,17,20)*(1-smooth(t,30,31.5));
  return scan*(.96+.04*Math.sin(t*8));
}

// The flight clock stays armed while the player is in the church.
export function timeline(){
  let time=-1;
  return {
    arm(){
      if(time<0||time>=duration){time=0;return true}
      return false;
    },
    tick(dt,inside,paused){
      if(time<0||time>=duration)return -1;
      if(!paused&&!(inside&&time===0))time=Math.min(duration,time+dt);
      return time;
    }
  };
}

export function encounter(scene,signal,audio,camera,{hull,illuminate}){
  const clock=timeline(),scanLight=shaft(signal);
  const group=new T.Group();
  group.name='Überflug';
  group.visible=false;
  const halo=new T.Sprite(new T.SpriteMaterial({
    map:createGlowSpriteTexture('white','rgba(110,211,255,.4)'),color:0x90e7ff,
    blending:T.AdditiveBlending,depthWrite:false
  }));
  group.add(hull,halo,scanLight.beam);
  // Keep the light count constant to avoid shader recompilation at the start of the scan.
  scene.add(scanLight.spot,scanLight.spot.target);
  group.traverse(o=>{o.userData.skipAO=true});
  scene.add(group);
  let previous=0;
  function update(dt,player,yaw,inside,paused){
    const t=clock.tick(dt,inside,paused);
    if(t<=0||t>=duration){
      group.visible=false;
      signal.power.value=signal.visibility.value=signal.mirrorLevel.value=0;
      scanLight.spot.intensity=0;
      if(previous>0)audio.flyby(null);
      previous=0;
      return 0;
    }
    group.visible=true;
    const pos=signal.position.value;
    const scan=signal.power.value=flight(t,pos);
    const fade=signal.visibility.value=smooth(t,0,5)*(1-smooth(t,37,42));
    hull.position.copy(pos);
    hull.rotation.set(.035*Math.cos(t*.44),t*.17,.078*Math.sin(t*.34)*(1-scan),'ZXY');
    scanLight.update(t,pos,scan,camera);
    illuminate(t,scan,fade);
    halo.position.copy(pos);halo.position.y-=1.72;
    halo.scale.setScalar(4+scan*6);halo.material.opacity=(.29+scan*.55)*fade;
    audio.flyby(pos,player,yaw,paused?0:fade,scan);
    if(previous<17&&t>=17||previous<31&&t>=31)audio.interference();
    previous=t;
    return Math.max(0,1-Math.abs(t-17.25)*2,1-Math.abs(t-31.25)*2)*.38;
  }
  return {update,arm:clock.arm,clearShot:()=>group.visible&&clearShot(scene,camera,hull)};
}
