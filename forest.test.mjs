import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from './vendor/three.js';
import {basinGeometry,ground,randomSource} from './js/terrain.js';
import {forestGeometry,forestSites,ledges,undergrowth,canopyShade} from './js/forest.js';
const sites=forestSites(randomSource(),ground);
assert.deepEqual(sites,forestSites(randomSource(),ground));
assert(sites.length>700&&sites.length<1300);
assert.equal(new Set(sites.map(s=>s.tile)).size,4);
const grid=basinGeometry(sites);
const {color,position}=grid.attributes;
assert.equal(color.array.byteLength,position.count*6);
assert.equal(color.normalized,true);
const open=basinGeometry([]).attributes.color;
const canopy=canopyShade(sites);
for(let i=0;i<position.count;i++){
  const factor=canopy(position.getX(i),position.getZ(i));
  assert(Math.abs(color.getX(i)-open.getX(i)*factor)<=1/65535);
}
const terrain=new T.Mesh(grid,new T.MeshBasicMaterial());
for(const [i,s] of sites.entries()){
  assert(s.x<=-53||s.x>=51||s.z<=-112||s.z>=47);
  assert(s.width>0&&s.width<s.height);
  if(i%17)continue;
  const ray=new T.Raycaster(new T.Vector3(s.x,120,s.z),new T.Vector3(0,-1,0));
  const hit=ray.intersectObject(terrain)[0];
  assert(hit&&Math.abs(hit.point.y-s.y-.68)<.0001);
}
const atlas=readFileSync(new URL('./assets/models/fir-horizon.png',import.meta.url));
assert.equal(atlas.readUInt32BE(16),1024);
assert.equal(atlas.readUInt32BE(20),512);
assert.equal(atlas[25],4);
console.log(sites.length+' trees, four profiles, roots on mesh and play area clear');
const slope=new T.PlaneGeometry(24,24).rotateX(-Math.PI/2);
const place=new T.Matrix4().makeTranslation(65,10,-24);
const shelf=ledges(slope,[place],randomSource(),ground);
assert(shelf.length>20);
assert(shelf.every(s=>Math.abs(s.y-9.3)<1e-5&&Math.abs(s.x-65)<12));
assert.equal(ledges(slope,[new T.Matrix4().makeTranslation(0,8,-25)],randomSource(),ground).length,0);
assert.equal(ledges(slope.rotateX(Math.PI),[place],randomSource(),ground).length,0);
// Projected area scales with X and Z. A degenerate face and a steep
// instance must not consume any of the seeded random sequence.
const patch=new T.PlaneGeometry(12,12,2,2).rotateX(-Math.PI/2);
const stretch=new T.Matrix4().makeScale(2,1,2).setPosition(65,10,-24);
const steep=new T.Matrix4().makeRotationX(1.2).setPosition(65,10,-24);
const flat=new T.Matrix4().makeScale(0,1,0);
const reference=ledges(new T.PlaneGeometry(24,24,2,2).rotateX(-Math.PI/2),[place],randomSource(),ground);
assert.ok(reference.length>20);
assert.deepEqual(ledges(patch,[flat,steep,stretch],randomSource(),ground),reference);
const young=undergrowth(sites,randomSource(),ground);
assert(young.length>1000&&young.length<1800);
assert.deepEqual(young,undergrowth(sites,randomSource(),ground));
for(const [i,s] of young.entries()){
  assert(s.x<=-48||s.x>=47||s.z<=-109||s.z>=43);
  assert(s.width>0&&s.width<s.height);
  if(i%17)continue;
  const ray=new T.Raycaster(new T.Vector3(s.x,120,s.z),new T.Vector3(0,-1,0));
  const hit=ray.intersectObject(terrain)[0];
  assert(hit&&Math.abs(hit.point.y-s.y-.49)<.0001);
}
console.log('Young forest follows hillside mesh, deterministic and outside the play area');
const shade=canopyShade([...sites,...young]);
for(const site of sites){
  const factor=shade(site.x,site.z);
  assert(factor>=.22&&factor<.45);
}
for(let x=-32;x<=39;x+=2)for(let z=-98;z<=34;z+=2)assert.equal(shade(x,z),1);
const isolated=canopyShade([{x:-8,z:8,width:5}]);
assert.equal(isolated(-9,8),isolated(-7,8));
assert.equal(isolated(-8,9),isolated(-7,8));
assert.equal(isolated(0,8),1);
console.log('Canopy shade continuous across cells, bounded and outside playable area');

const trees=[...sites,...young];
const grove=forestGeometry(trees);
assert.equal(grove.instanceCount,trees.length);
const {rootPosition,traits}=grove.attributes;
assert.equal(rootPosition.array.byteLength+traits.array.byteLength,28*trees.length);
for(const [i,tree] of trees.entries()){
  const {x,y,z,width,height,tile,shade}=tree;
  assert.deepEqual(Array.from(rootPosition.array.subarray(i*3,i*3+3)),[x,y,z].map(Math.fround));
  assert.deepEqual(Array.from(traits.array.subarray(i*4,i*4+4)),[width,height,tile,shade].map(Math.fround));
}
