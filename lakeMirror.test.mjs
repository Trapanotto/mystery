import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {lakeMirror,reflectedCamera} from './js/lakeMirror.js';
import {skyline} from './js/skyline.js';
import {layout} from './js/layout.js';

const camera=new T.PerspectiveCamera(60,16/9,.06,550);
camera.position.set(6,-4,-30);
camera.rotation.x=-.115;
const eye=new T.PerspectiveCamera();
assert(reflectedCamera(camera,eye));
assert(Math.abs(eye.position.y+8.26)<1e-6);
const top=new T.Vector3(6,3,-65).project(eye);
assert(top.z>=-1&&top.z<=1);
assert(new T.Vector3(6,-7,-65).project(eye).z< -1);
const scene=new T.Scene(),water=new T.Mesh(),sky=new T.Mesh();
sky.position.y=5;
const mirror=lakeMirror(water,sky);
const previous={},shadowMap={autoUpdate:true,needsUpdate:true};
let target=previous,draws=0,disposed=0,fail=false;
const renderer={
  shadowMap,domElement:{width:3840,height:2160},
  getRenderTarget:()=>target,setRenderTarget:t=>target=t,
  render(){
    assert(!water.visible&&!shadowMap.autoUpdate&&!shadowMap.needsUpdate);
    if(fail)throw Error('drawing');
    draws++;
  }
};
const draw=(t,on=true)=>mirror.render(renderer,scene,camera,t,on);
draw(0,false);
assert.equal(draws,0);
draw(0);
assert.equal(mirror.uniforms.lakeMix.value,1);
const map=mirror.uniforms.lakeMap.value;
assert(map.image.width<=1280&&map.image.height<=960);
draw(.01);
assert.equal(draws,1);
fail=true;
assert.throws(()=>draw(.1),/drawing/);
assert(water.visible&&shadowMap.autoUpdate&&shadowMap.needsUpdate);
assert.equal(target,previous);
assert.equal(sky.position.y,5);
draw(.2,false);
assert.equal(mirror.uniforms.lakeMap.value,null);
assert.equal(mirror.uniforms.lakeMix.value,0);
const replace=skyline(scene,layout().houses);
assert.equal(scene.children.length,5);
let vertices=0;
for(const mesh of scene.children){
  vertices+=mesh.geometry.attributes.position.count;
  mesh.geometry.addEventListener('dispose',()=>disposed++);
}
assert(vertices<5000);
for(const k of ['church','street0','street1','street2','street3','church'])replace(k);
assert.equal(disposed,5);
assert.equal(scene.children.length,0);
console.log('Lake projection, clip plane, render state, cadence and skyline handoff verified');
