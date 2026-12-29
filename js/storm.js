import * as T from '../vendor/three.js';

// Midpoint displacement preserves a continuous channel from cloud to ground.
export function fork(start,end,depth,random,vertices,colors,energy=1){
  if(depth===0){
    vertices.push(...start.toArray(),...end.toArray());
    for(let i=0;i<2;i++)colors.push(energy*.68,energy*.82,energy);
    return;
  }
  const mid=start.clone().lerp(end,.5),length=start.distanceTo(end);
  mid.x+=(random()-.5)*length*.42;
  mid.z+=(random()-.5)*length*.42;
  fork(start,mid,depth-1,random,vertices,colors,energy);
  fork(mid,end,depth-1,random,vertices,colors,energy);
  if(depth>=3&&energy===1&&random()<.56){
    const tip=mid.clone().add(new T.Vector3((random()-.5)*length,-length*.46,(random()-.5)*length));
    fork(mid,tip,depth-1,random,vertices,colors,.32);
  }
}

export function storm(scene,signal,sky,audio,random=Math.random){
  const bolt=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending
  }));
  bolt.visible=false;bolt.name='Gewitterfront';scene.add(bolt);
  const strike=signal.strike.value;
  let next=18,start=-Infinity,thunder=Infinity,first=true;
  return (t,player,yaw,inside,enabled)=>{
    if(t>=next){
      start=t;next=t+22+random()*32;
      const angle=first?.19:(random()-.5)*Math.PI*2;
      first=false;
      const range=155+random()*75;
      strike.set(player.x+Math.sin(angle)*range,9,player.z-Math.cos(angle)*range);
      thunder=t+player.distanceTo(strike)/343;
      const vertices=[],colors=[];
      const top=strike.clone().add(new T.Vector3(15-random()*30,116,10-random()*20));
      fork(top,strike,7,random,vertices,colors);
      bolt.geometry.dispose();
      bolt.geometry=new T.BufferGeometry();
      bolt.geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      bolt.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    }
    if(t>=thunder){
      const distance=player.distanceTo(strike);
      const side=((strike.x-player.x)*Math.cos(yaw)-(strike.z-player.z)*Math.sin(yaw))/distance;
      audio.triggerThunder(side*.86,Math.min(.76,110/distance));
      thunder=Infinity;
    }
    const age=t-start;
    const light=enabled&&age<1.25?Math.exp(-age*4.3):0;
    signal.flash.value=light;
    bolt.visible=light>.016;
    bolt.material.opacity=light;
    bolt.material.color.setScalar(5.5);
    sky.intensity=1.62+light*(inside?.6:2.5);
  };
}
