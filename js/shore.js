import {vergePlants} from './verge.js';
import {ground,roadX,randomSource} from './terrain.js';

export function shoreline(indoor,rocks){
  const rand=randomSource(),pieces=[];
  function add(asset,x,z,size,depth,radius=0){
    pieces.push({asset,x,z,y:ground(x,z)-depth,size,angle:rand()*Math.PI*2,radius});
  }
  for(const [x,z,h] of [[-10,18,10],[-16,14,14],[-7,9,7],[15,12,12],[20,8,16],[12,4,9],[-14,32,13],[18,31,14]])
    add('fir_sapling',x,z,h,.38,.52);
  for(const [x,z,h] of [[-13,-17,6],[-23,-31,8],[18,-23,7],[9,-35,4.7]])
    add('dead-pine-tree',x,z,h,.42,.45);
  for(let i=0;i<48;i++){
    const z=-9-rand()*36,x=(rand()<.5?1:-1)*(6+rand()*25);
    if(Math.abs(x-roadX(z))<4.9||indoor(x,z)||Math.abs(x-11)<2&&z<-41)continue;
    const size=.62+rand()*.96;
    add('tree_stump_01',x,z,size,.095,size*.26);
  }
  for(let i=0;i<70;i++){
    const z=30-rand()*72;
    const x=roadX(z)+(rand()<.6?-1:1)*(4.4+rand()**2*13);
    if(indoor(x,z)||z>10&&x>0&&x<13)continue;
    const size=.41+rand()**2*1.45;
    add('rock_09',x,z,size,size*.064,size>1?size*.25:0);
  }
  for(let i=0;i<26;i++){
    const z=26-rand()*62,x=roadX(z)+(rand()<.72?-1:1)*(3.65+rand()**2*7);
    if(!indoor(x,z))add('dry_branches_medium_01',x,z,.5+rand()*.8,.026);
  }
  for(const {x,z,r,angle} of rocks){
    pieces.push({asset:'rock_moss_set_01',x,z,y:ground(x,z)-.44*r,size:r*2.5,angle});
  }
  // Cluster wet gravel along the margins, leaving the wheel tracks clear.
  for(let i=0;i<720;i++){
    const z=33-rand()*128,side=rand()<.5?-1:1;
    const x=roadX(z)+side*(3.23+rand()**2*(i%3?2.4:26));
    if(indoor(x,z)||x>0&&x<12&&z>13)continue;
    const size=.05+rand()**2*.31;
    add('rock_07',x,z,size,size*.15);
  }
  for(let i=0;i<540;i++){
    const z=32-rand()*53,x=roadX(z)+(rand()<.73?-1:1)*(3.43+rand()**2*10);
    if(indoor(x,z)||x>0&&x<12&&z>12)continue;
    const size=.29+rand()**2*.62;
    add('grass_medium_02',x,z,size,.034);
  }
  vergePlants(pieces,rand,roadX,ground,indoor);
  // Overlap the scanned rock faces at different depths beyond the playable rim.
  for(const [x,y,z,size,angle] of [
    [-80,-30,-153,77,.46],[65,-32,-158,95,-.64],[86,-21,-104,91,-1.03],
    [86,-16,-53,78,-1.34],[75,-16,14,64,-1.92],[-68,-21,42,89,1.91],
    [142,-31,-82,139,-1.52]
  ])pieces.push({asset:'mountainside',x,y,z,size,angle});
  return pieces;
}
