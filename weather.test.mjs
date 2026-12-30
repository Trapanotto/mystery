import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {layout} from './js/layout.js';
import {weatherAt,weatherFront,impactHeight} from './js/weatherFront.js';
import {ground,randomSource} from './js/terrain.js';
const world=layout();
world.signal={power:{value:0},position:{value:new T.Vector3()}};
const scene=new T.Scene(),update=weatherFront(scene,world);
const [rain,spray]=scene.children;
for(let t=0;t<900;t+=.3){
  const {wind,shower,gust}=weatherAt(t);
  assert(gust>=0&&gust<=1&&shower>=.24&&shower<=1);
  assert(Math.abs((weatherAt(t+.001).drift-weatherAt(t-.001).drift)/.002-wind)<.00001);
}
assert.equal(impactHeight(5,16,world.indoor),null);
assert(Math.abs(impactHeight(0,25,world.indoor)-ground(0,25)-.067)<.00001);
const player={x:0,z:21};
assert(update(0,player,true,'auto').groundMist);
const {position,origin}=rain.geometry.attributes;
assert.equal(position.count,2);
assert.equal(position.getY(0),0);
assert.equal(position.getY(1),1);
assert.equal(origin.count,2200);
assert(origin.isInstancedBufferAttribute);
const random=randomSource();
for(const value of origin.array)assert.equal(value,Math.fround(20*random()));
assert.equal(origin.version,0);
assert.equal(rain.geometry.instanceCount,Math.floor(2200*(.38+.62*weatherAt(0).shower)));
assert(spray.visible&&rain.visible);
const sites=spray.geometry.attributes.position;
for(let i=0;i<spray.geometry.drawRange.count;i++)assert(!world.indoor(sites.getX(i),sites.getZ(i)));
const version=sites.version;
player.x=.8;update(.2,player,true,'auto');
assert.equal(sites.version,version);
player.x=1.2;update(.3,player,true,'auto');
assert.equal(sites.version,version+1);
assert(!update(.4,player,true,'speed').groundMist);
assert(!spray.visible&&rain.geometry.instanceCount<=950);
assert(!update(.5,player,false,'detail').groundMist);
assert(!spray.visible&&!rain.visible);
console.log('Rain endpoints, gusts, surface heights, indoor exclusion and update budget verified');

// A rolling patch must match a fresh build, even after backtracking over
// negative coordinates, crossing roofs, or jumping to another street.
let queries=0;
const counted={...world,indoor(x,z){queries++;return world.indoor(x,z)}};
const moving=new T.Scene(),step=weatherFront(moving,counted);
function patch(s){
  const g=s.getObjectByName('Spritzwasser').geometry;
  return g.attributes.position.array.slice(0,g.drawRange.count*3);
}
for(const [x,z,expected] of [[0,21,1024],[1,21,64],[0,20,124],[-1,20,64],
  [-1,19,64],[-1,19,0],[-17,-55,1024],[-15,-53,240],[0,-53,960],[1,-53,64]]){
  queries=0;
  step(2,{x,z},true,'detail');
  assert.equal(queries,expected);
  const fresh=new T.Scene();
  weatherFront(fresh,world)(2,{x,z},true,'detail');
  assert.deepEqual(patch(moving),patch(fresh));
}
