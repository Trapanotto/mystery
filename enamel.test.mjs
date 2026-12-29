import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {signGeometry,facingTownSign} from './js/enamel.js';
import {negatives} from './js/negatives.js';
import {lineClear} from './js/answerLight.js';

const scene=new T.Scene(),geometry=signGeometry();
const signs=new T.Mesh(geometry,new T.MeshStandardMaterial());
scene.add(signs);
assert.equal(geometry.groups.length,0);
assert.ok(geometry.attributes.uv.array.every(v=>v>=0&&v<=1));
assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
const ray=new T.Raycaster();
for(const [x,y,z] of [[11,-4,-44.9],[5,.71,20.13],[-31.9,-4,-29.75],[-4.08,1.96,19.06]]){
  for(const side of [1,-1]){
    ray.set(new T.Vector3(x,y,z+side),new T.Vector3(0,0,-side));
    const hit=ray.intersectObject(signs)[0];
    assert.ok(hit&&Math.abs(hit.distance-(side===1?1:.96))<.001);
  }
}
const camera=new T.PerspectiveCamera();
for(const n of negatives.slice(0,2)){
  camera.position.set(n.x,n.target.y,n.z);
  assert.ok(lineClear(scene,camera,n.target));
}
assert.ok(facingTownSign({x:11,z:-43},0));
assert.ok(!facingTownSign({x:11,z:-47.35},.09));
assert.ok(facingTownSign({x:11,z:-47},Math.PI));
assert.ok(facingTownSign({x:11,z:-45},Math.PI));
