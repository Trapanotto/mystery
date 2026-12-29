import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {layout} from './js/layout.js';
import {houseLamps,wallDistance} from './js/houseLamps.js';
import {paneLight} from './js/rainGlass.js';

const {houses}=layout(),lamps=[new T.PointLight(),new T.PointLight()],cone=new T.SpotLight();
let bounce,room;
const update=houseLamps(houses,lamps,cone,(r,color,value)=>{room=r;bounce=value});
function sample(p){
  update(p);
  const power=new Float64Array(15*4);
  for(const light of lamps){
    const r=houses.find(h=>h.x===light.position.x&&h.z===light.position.z);
    const k=light.position.y-r.y>4?1:0;
    power[r.id*4+k]=light.intensity;
  }
  power[room.id*4+2]=cone.intensity;
  power[room.id*4+3]=bounce;
  return power;
}
for(const h of houses){
  assert.ok(wallDistance(h,h)<0);
  const p={x:h.x,y:h.y+1.67,z:h.z};
  sample(p);
  assert.equal(room,h);assert.equal(cone.intensity,12);
  assert.equal(lamps[0].intensity,6.8);
  assert.equal(lamps[1].intensity,h.h>4?6.8:0);
  cone.shadow.needsUpdate=false;sample(p);
  assert.equal(cone.shadow.needsUpdate,false);
  if(h.h>4){
    p.y=h.y+3.17;sample(p);assert.equal(cone.intensity,0);
    p.y=h.y+4.67;sample(p);assert.equal(cone.intensity,12);
    assert.equal(cone.target.position.y,h.y+3);
  }
}
let maxStep=0,transitions=0;
for(const z of [-51.55,-57,-63,-70,-77,-84,-89]){
  let last,owner;
  for(let j=0;j<7200;j++){
    const next=sample({x:-33+j*.01,y:-4.34,z});
    if(owner&&owner!==room)transitions++;
    if(last)for(let i=0;i<next.length;i++)maxStep=Math.max(maxStep,Math.abs(last[i]-next[i]));
    owner=room;last=next;
  }
}
console.log({transitions,maxStep});
assert.ok(transitions>=20&&maxStep<.25);
const pane=new T.BoxGeometry();
paneLight(pane,0);
assert.ok(pane.attributes.paneLight.getX(0)>0);
assert.equal(pane.attributes.paneLight.getX(0),pane.attributes.paneLight.getX(23));
paneLight(pane,undefined);assert.ok(pane.attributes.paneLight.array.every(n=>n===0));
