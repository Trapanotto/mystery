import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {configureOcclusion} from './js/occlusion.js';

const scene=new T.Scene(),opaque=new T.Mesh(),group=new T.Group(),child=new T.Sprite();
group.visible=false;group.add(child);
const excluded=[new T.Line(),new T.Sprite(),new T.Points(),new T.Mesh(),new T.Mesh(),new T.Mesh(),new T.Mesh(),new T.Group()];
excluded[3].material.transparent=true;
excluded[4].material.alphaTest=.1;
excluded[5].material.depthWrite=false;
excluded[6].material.side=T.BackSide;
excluded[7].userData.skipAO=true;
scene.add(opaque,group,...excluded);
const renderer={autoClear:true,shadowMap:{autoUpdate:true,needsUpdate:true}};
let fail=false;
const pass={scene,renderOverride(r){
  assert.ok(opaque.visible&&child.visible&&!group.visible);
  assert.ok(excluded.every(o=>!o.visible));
  assert.deepEqual(r.shadowMap,{autoUpdate:false,needsUpdate:false});
  if(fail){scene.overrideMaterial=opaque.material;r.autoClear=false;throw Error('render failed')}
}};
configureOcclusion(pass);
for(const auto of [true,false])for(const pending of [true,false]){
  renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=pending;
  for(fail of [false,true,false]){
    const run=()=>{pass.overrideVisibility();pass.renderOverride(renderer);pass.restoreVisibility()};
    if(fail)assert.throws(run,/render failed/);else run();
    assert.equal(scene.overrideMaterial,null);
    assert.equal(renderer.autoClear,true);
    assert.deepEqual(renderer.shadowMap,{autoUpdate:auto,needsUpdate:pending});
    assert.ok(excluded.every(o=>o.visible));
    assert.ok(child.visible&&!group.visible);
  }
}
