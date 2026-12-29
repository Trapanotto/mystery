import * as T from '../vendor/three.js';

export const temperatures=[0xffb873,0xffd597,0xffa65e,0xebd0a0,0xffbc85];
const fade=T.MathUtils.smoothstep;

// Measure distance to the walls, using a signed distance so that
// the lamps never change address halfway up a staircase.
export function wallDistance(r,p){
  const x=Math.abs(p.x-r.x)-r.w*.5,z=Math.abs(p.z-r.z)-r.d*.5;
  return Math.sqrt(Math.max(0,x)**2+Math.max(0,z)**2)+Math.min(0,Math.max(x,z));
}

export function houseLamps(houses,lamps,cone,illuminate){
  let previous,level;
  cone.position.set(0,2,0);
  function place(lamp,r,k,brightness){
    lamp.position.set(r.x,r.y+2.02+k*3,r.z);
    lamp.color.setHex(temperatures[r.id%temperatures.length]);
    lamp.intensity=6.8*brightness;
  }
  return player=>{
    let a,b,first=Infinity,second=Infinity,third=Infinity;
    for(const r of houses){
      const d=wallDistance(r,player);
      if(d<first){third=second;second=first;b=a;a=r;first=d}
      else if(d<second){third=second;second=d;b=r}
      else if(d<third)third=d;
    }
    // Share the two point lights across the alley, then reclaim the
    // second one for the upper storey after the neighbour has faded.
    const gap=second-first;
    const gain=1-fade(first,3.5,10.5);
    const focus=fade(gap,0,1.65);
    const neighbour=1-fade(gap,0,1.15);
    const lower=fade(third-first,0,1.15);
    place(lamps[0],a,0,gain*lower*(.56+.44*focus));
    if(gap<1.15)place(lamps[1],b,0,gain*.56*neighbour*fade(third-second,0,1.15));
    else place(lamps[1],a,1,a.h>4?gain*fade(gap,1.15,2.45):0);

    // Reposition the shadow caster only when its light has faded out.
    const height=player.y-a.y;
    const upper=a.h>4&&height>3.17?1:0;
    const stairs=a.h>4?fade(Math.abs(height-3.17),0,.76):1;
    const strength=gain*focus;
    illuminate(a,lamps[0].color,strength);
    cone.intensity=12*strength*stairs;
    if(cone.intensity>0&&(a!==previous||level!==upper)){
      cone.position.set(a.x,a.y+2.02+upper*3,a.z);
      cone.target.position.set(a.x,a.y+upper*3,a.z);
      cone.shadow.needsUpdate=true;
      previous=a;level=upper;
    }
  };
}
