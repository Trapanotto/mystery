import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {cloudTexture} from './js/cloudDeck.js';
import {groundMist,windField} from './js/wind.js';
import {ground,roadX,randomSource} from './js/terrain.js';
import {weatherAt} from './js/weatherFront.js';
import {roadLight} from './js/roadLight.js';

const field=windField(),player=new T.Vector3(2,1,7);
function compile(m){
  const s={vertexShader:'#include <begin_vertex>',uniforms:{}};
  m.onBeforeCompile(s);
  return s;
}
const fir=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),1);
fir.castShadow=true;
field.attach(fir,1,false);
const branch=compile(fir.material),shadow=compile(fir.customDepthMaterial);
assert.equal(branch.vertexShader,shadow.vertexShader);
assert.equal(branch.uniforms.windFront,shadow.uniforms.windFront);
const grass=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),1);
field.attach(grass,.5,true);
const blade=compile(grass.material);
assert.match(blade.vertexShader,/brush/);
assert.doesNotMatch(branch.vertexShader,/brush/);
assert.equal(blade.uniforms.windInvHeight.value,2);
assert.equal(blade.uniforms.windWalker,branch.uniforms.windWalker);
const scene=new T.Scene(),signal={road:roadLight(),power:{value:0},position:{value:new T.Vector3()},flash:{value:0}};
const tile=cloudTexture(randomSource());
const update=groundMist(scene,tile,signal,randomSource(),roadX,ground);
const mist=scene.children[0],matrix=new T.Matrix4();
assert.equal(mist.material.uniforms.veil.value,tile);
assert.equal(mist.material.uniforms.coach,signal.road.uniforms.coachOrigin);
for(let i=0;i<mist.count;i++){
  mist.getMatrixAt(i,matrix);
  const [x,y,z]=new T.Vector3().setFromMatrixPosition(matrix).toArray();
  assert(Math.abs(x-roadX(z))<.00001);
  assert(y>ground(x,z)&&y-ground(x,z)<.6);
}
for(const t of [0,1,60,1600]){
  const weather=weatherAt(t);
  field.update(t,weather,player);
  assert.deepEqual(branch.uniforms.windFront.value.toArray(),[t,weather.drift,weather.gust,weather.wind]);
  assert(blade.uniforms.windWalker.value.equals(player));
  update(t,{...weather,groundMist:true},true);assert(mist.visible);
  assert.equal(mist.instanceMatrix.version,0);
  update(t,{...weather,groundMist:true},false);assert(!mist.visible);
  update(t,{...weather,groundMist:false},true);assert(!mist.visible);
}
console.log('Shared foliage, shadow and gust state, static mist geometry and visibility OK');

const gravel=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),1);
field.attachDebris(gravel,13);
const grit=compile(gravel.material);
assert.equal(grit.uniforms.leanVerge,blade.uniforms.leanVerge);
assert.equal(grit.uniforms.windWalker,blade.uniforms.windWalker);
for(const lean of [false,true,false]){
  field.update(10,{lean},player);
  assert.equal(grit.uniforms.leanVerge.value,lean);
}
