import {shoreline} from './shore.js';
import {ground,randomSource,slopeRocks} from './terrain.js';

// West to east on the three village streets.
export const addresses=[
  ['stove'],['writing'],['radio','quilt'],['pharmacy','archive'],['lounge','linen'],
  ['piano','study'],['sewing'],['photo','daybed'],['clockmaker','library'],['basin','nursery'],
  ['workbench','vanity'],['reading'],['pottery'],['dining'],['globe','attic']
];

// Rear-wall pieces are placed independently of the side-wall workstation.
const rearPieces=[
  ['dining',.22],['archive',-.12],['tools',-.35],['bottles',.27],['gramophone',-.4],
  ['reading',.1],['spools',.31],['prints',-.2],['tools',-.23],['linenPress',.33],
  ['tools',.14],['study',-.12],['bottles',.38],['linenPress',-.28],['archive',-.32]
];

export function layout(){
  const rand=randomSource(), houses=[],walls=[],rooms=[];
  const block=(x,z,w,d)=>walls.push([x,z,w/2+.22,d/2+.22]);
  function room(x,z,w,d,y){
    const r={x,z,w,d,y};
    rooms.push(r);return r;
  }
  // Control room access from the open bay
  room(7.4,17,8,6,.08);
  block(3.4,17,.18,6);block(5,20,3.2,.2);block(6.6,16,.18,4);
  block(6.6,19.8,.18,.4);block(7.4,14,8,.3);block(11.4,17,.3,6);
  block(5,14.66,2.8,.88);block(4,18,.7,2);block(10.3,16.5,1.4,2);
  block(-3.65,23,.25,19);
  function shell(x,z,w,d,gap,back=true){
    const r=room(x,z,w,d,-5.36);
    for(const s of [-1,1]){
      block(x+s*w/2,z,.22,d);
      block(x+s*(w+gap)/4,z+d/2,(w-gap)/2,.24);
    }
    if(back)block(x,z-d/2,w,.22);
    return r;
  }
  shell(-7,-75,6,6,2.5,false);shell(-7,-84.25,10,12.5,5.7);
  for(const s of [-1,1])for(let i=0;i<5;i++)block(-7+s*2.35,-80-i*1.35,2.7,.58);
  block(-4.97,-71.61,1.3,.62); // Church signal box
  block(-7,-88.6,3,1);
  for(const z of [-55,-70,-88])for(const a of [-27,-17,10,22,33]){
    const x=a+rand()*3,b=z+rand()*6,w=5+rand()*3,d=6+rand()*3;
    const r=shell(x,b,w,d,1.55);
    r.h=rand()>.5?5.8:3.25;
    r.side=houses.length%2?1:-1;
    r.id=houses.length;
    r.designs=addresses[r.id];
    const [piece,offset]=rearPieces[r.id];
    r.rear={piece,x:r.x+offset,z:b-d/2+.87};
    r.workX=x+r.side*(w/2-.93);
    if(r.h>4)r.stairX=x-r.side*(w/2-.83);
    houses.push(r);
  }
  // Index rooms before shoreline placement, including the approach ramp
  // beyond each door. Preserve insertion order at shared boundaries.
  const cell=v=>Math.floor(v/4);
  function insert(cells,item,left,right,back,front){
    for(let i=cell(left);i<=cell(right);i++)for(let j=cell(back);j<=cell(front);j++){
      const id=i*128+j;
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push(item);
    }
  }
  const interiors=new Map();
  for(const r of rooms)insert(interiors,r,r.x-r.w/2,r.x+r.w/2,r.z-r.d/2,r.z+r.d/2+1.5);
  const rocks=slopeRocks();
  for(const {x,z,r} of rocks)if(r>.65)block(x,z,1.85*r,1.85*r);
  const shore=shoreline(indoor,rocks);
  for(const {x,z,radius} of shore)if(radius)block(x,z,2*radius,2*radius);
  // A flight occupies the outermost 1.55 m. Only its two ends connect
  // to the floor slabs. The previous foot height selects the overlapping level.
  function onFlight(r,x,z){
    return r?.stairX!==undefined&&(r.x-x)*r.side>r.w/2-1.55&&Math.abs(z-r.z)<1.8;
  }
  function move(x,z,nx,nz,feet){
    if(!open(nx,nz))return null;
    const r=indoor(x,z),next=indoor(nx,nz);
    if(r?.stairX!==undefined){
      const was=onFlight(r,x,z),now=onFlight(r,nx,nz);
      if(was!==now){
        if(Math.abs(was?nz-r.z:z-r.z)<1.8)return null;
        if(!was&&((feet>r.y+1.5)!==(z<r.z)))return null;
      }
      if(!was&&feet>r.y+1.5&&(next!==r||nz>r.z+r.d/2-.35))return null;
    }
    if(next?.h){
      const upper=feet>next.y+1.5;
      if(onFlight(next,nx,nz))return next.y+3*(next.z+1.8-nz)/3.6;
      if(!upper&&Math.abs(nx-next.rear.x)<1.23&&Math.abs(nz-next.rear.z)<.84)return null;
      if(!upper&&next.id===5&&Math.abs(nx-next.workX+next.side*.94)<.42&&Math.abs(nz-next.z)<.69)return null;
      if(Math.abs(nx-next.workX)<.91&&Math.abs(nz-next.z)<1.36)return null;
      if((nx-next.x)*next.side>next.w/2-1.2&&Math.abs(nz-next.z+1.68)<.55)return null;
      if(!upper&&nz>next.z+next.d/2-1.55&&Math.abs(nx-next.x-next.side*.8)<.23)return null;
      if(nz<next.z-next.d/2+.55)return null;
      if(upper&&next.stairX!==undefined)return next.y+3;
    }
    return next?next.y:outsideFloor(nx,nz);
  }
  // Index expanded wall bounds once, shared by walking and the map planner.
  const cells=new Map();
  for(const wall of walls){
    const [x,z,w,d]=wall;
    insert(cells,wall,x-w,x+w,z-d,z+d);
  }
  function open(x,z){
    return x>-33&&x<39&&z<34&&z>-98&&!cells.get(cell(x)*128+cell(z))?.some(([a,b,w,d])=>Math.abs(x-a)<w&&Math.abs(z-b)<d);
  }
  function indoor(x,z){
    const candidates=interiors.get(cell(x)*128+cell(z));
    if(candidates)for(const r of candidates){
      if(Math.abs(x-r.x)<=r.w/2&&Math.abs(z-r.z)<=r.d/2)return r;
    }
  }
  function floor(x,z){
    const r=indoor(x,z);
    return r?r.y:outsideFloor(x,z);
  }
  function outsideFloor(x,z){
    const candidates=interiors.get(cell(x)*128+cell(z));
    if(candidates)for(const room of candidates){
      const dist=z-room.z-room.d/2;
      if(dist>0&&dist<1.5&&Math.abs(x-room.x)<1.3&&room.y<0)
        return room.y+(ground(x,z)-room.y)*dist/1.5;
    }
    return ground(x,z);
  }
  const clues=[
    [5,15.2,'Funkgerät','„Sektor 04. Der See ist leer. Aus dem Dorf kommt ein Glockenschlag.“'],
    [-31,-30,'Pegel prüfen','Der Pegel fiel um 40 Meter. Alle Schleusen sind geschlossen.'],
    [11,-45,'Tafel lesen','Altgrund · 312 Einwohner · geflutet am 17. Oktober 1962.'],
    [-7,-87.6,'Tonband abspielen','Das Band knistert. Du hörst deine eigenen Schritte im Kirchenschiff.']
  ].map(([x,z,label,message])=>({x,z,label,message,found:false}));
  return {rocks,shore,open,move,onFlight,floor,indoor,clues,houses};
}
