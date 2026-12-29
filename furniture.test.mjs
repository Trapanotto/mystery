import assert from 'node:assert/strict';
import {layout} from './js/layout.js';
import {placements,plans} from './js/furniture.js';

const data=layout(),{houses,move}=data;
const slots=placements(data);
assert.equal(new Set(houses.map(h=>h.designs[0])).size,15);
assert.equal(new Set(houses.flatMap(h=>h.designs)).size,24);
assert.equal(slots.filter(s=>s.name==='pew').length,10);
for(const r of houses){
  const {x,y,z,w,d,workX,rear}=r;
  assert.equal(r.designs.length,r.h>4?2:1);
  assert.equal(move(x,z,workX,z,y),null);
  assert.equal(move(x,z,rear.x,rear.z,y),null);
  for(let dz=d/2+.2;dz>0;dz-=.1)assert.notEqual(move(x,z+dz,x,z+dz-.1,y),null);
  const rooms=slots.filter(s=>plans[s.name]&&Math.abs(s.x-x)<w/2&&Math.abs(s.z-z)<d/2);
  assert.equal(rooms.length,r.designs.length+1);
  for(const slot of rooms){
    assert(slot.items.length);
    for(const p of slot.items){
      const height=(p.y??slot.items[0].h)+slot.y-y;
      assert(height>=0&&height+p.h<=r.h,slot.name);
      const a=slot.angle+p.angle;
      const dx=slot.x-x+p.x*Math.cos(slot.angle)+p.z*Math.sin(slot.angle);
      const dz=slot.z-z-p.x*Math.sin(slot.angle)+p.z*Math.cos(slot.angle);
      const halfX=(Math.abs(p.w*Math.cos(a))+Math.abs(p.d*Math.sin(a)))/2;
      const halfZ=(Math.abs(p.d*Math.cos(a))+Math.abs(p.w*Math.sin(a)))/2;
      assert(Math.abs(dx)+halfX<=w/2-.1,p.asset+' intersects side wall');
      assert(Math.abs(dz)+halfZ<=d/2-.1,p.asset+' intersects end wall');
      if(slot.name!==rear.piece)assert(Math.abs(dx)-halfX>.36,p.asset+' blocks aisle');
    }
  }
}
console.log('24 interior plans and 15 rear groups fit the rooms. Central passages clear.');

const {echoes}=await import('./js/echoes.js');
for(const {plan,paper} of echoes){
  const [x,z,w,a]=paper;
  const table=plans[plan][plan==='library'?1:0];
  const halfX=w*(Math.abs(Math.cos(a))+.6*Math.abs(Math.sin(a)))/2;
  const halfZ=w*(Math.abs(Math.sin(a))+.6*Math.abs(Math.cos(a)))/2;
  assert(Math.abs(x-table.x)+halfX<table.w/2,plan);
  assert(Math.abs(z-table.z)+halfZ<table.d/2,plan);
  for(const prop of plans[plan].filter(p=>p!==table)){
    assert(Math.abs(x-prop.x)>halfX+prop.w/2||Math.abs(z-prop.z)>halfZ+prop.d/2,plan);
  }
}

// Upper-storey arrangements must stay inside the existing collision zone.
const upper=slots.filter(s=>houses.some(r=>s.y===r.y+3&&s.x===r.workX&&s.z===r.z));
assert.equal(upper.length,9);
for(const slot of upper){
  assert(slot.items.length>=2,slot.name);
  const occupied=[];
  for(const p of slot.items){
    const c=Math.abs(Math.cos(p.angle)),s=Math.abs(Math.sin(p.angle));
    const w=(p.w*c+p.d*s)/2,d=(p.d*c+p.w*s)/2;
    assert(Math.abs(p.x)+w<=1.36&&Math.abs(p.z)+d<=.91,p.asset);
    if(p.y!==0)continue;
    for(const other of occupied){
      assert(Math.abs(p.x-other.x)>=w+other.w||Math.abs(p.z-other.z)>=d+other.d,p.asset);
    }
    occupied.push({x:p.x,z:p.z,w,d});
  }
}
assert(slots.filter(s=>s.name==='archive'&&!upper.includes(s)).every(s=>s.items.length===1));
