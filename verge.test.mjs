import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {layout} from './js/layout.js';
import {roadX} from './js/terrain.js';
import {refreshInstances,grassRange} from './js/verge.js';

const world=layout(),plants=world.shore.filter(p=>p.asset==='grass_medium_02');
assert.ok(plants.length>800);
for(const p of plants){
  assert.ok(!world.indoor(p.x,p.z));
  assert.ok(Math.abs(p.x-roadX(p.z))>=3.34);
  assert.equal(p.radius,0);
}
const camera=new T.PerspectiveCamera(60,16/9,.06,550);
const area=new T.Sphere(),frustum=new T.Frustum(),matrix=new T.Matrix4();
const batches=Array.from({length:5},(_,index)=>{
  const items=plants.filter((_,i)=>i%5===index).map(p=>({p,limit:grassRange(p.size*(1.19-.42*(.5+.5*Math.sin(p.z*7.2+p.x*3.77)))),matrix:new T.Matrix4().makeTranslation(p.x,p.y,p.z)}));
  const batch=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),items.length);
  return {items,batch,cull:true,range:14};
});
let full=0,partial=0,visible=0;
for(let step=0;step<64;step++){
  camera.position.set(0,1,11);
  camera.rotation.y=.1*step;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const entry of batches){
    const {batch,items}=entry;
    refreshInstances(entry,0,11,!step,frustum,area);
    const expected=items.filter(({p,limit})=>{
      area.center.set(p.x,p.y,p.z);area.radius=p.size+2.2;
      return p.x**2+(p.z-11)**2<limit**2&&frustum.intersectsSphere(area);
    });
    assert.equal(batch.count,expected.length);
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);
      assert.ok(new T.Vector3().setFromMatrixPosition(matrix).distanceTo(new T.Vector3().setFromMatrixPosition(expected[i].matrix))<1e-5);
    }
    for(const r of batch.instanceMatrix.updateRanges)partial+=r.count*4;
    batch.instanceMatrix.clearUpdateRanges();
    full+=batch.instanceMatrix.array.byteLength;
    visible+=batch.count;
    const version=batch.instanceMatrix.version;
    refreshInstances(entry,0,11,false,frustum,area);
    assert.equal(batch.instanceMatrix.version,version);
  }
}
assert.ok(partial<full*.25);
console.log({full,partial,visible:visible/64});

const {leanRange}=await import('./js/verge.js');
for(const entry of batches){
  const {items,batch}=entry;
  const dist=item=>Math.hypot(item.p.x,item.p.z-11);
  for(const lean of [false,true,false]){
    refreshInstances(entry,0,11,true,null,area,lean);
    const expected=items.filter(item=>dist(item)<(lean?leanRange(item.limit):item.limit));
    assert.equal(batch.count,expected.length);
    for(let i=0;i<batch.count;i++)assert.equal(entry.slots[i],expected[i]);
    assert(expected.every(item=>!lean||dist(item)<item.limit));
    assert(items.filter(item=>dist(item)<7).every(item=>expected.includes(item)));
  }
}
