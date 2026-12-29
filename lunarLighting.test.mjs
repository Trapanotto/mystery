import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {lunarLighting,deckShader,moonAxis,placeMoon} from './js/cloudDeck.js';
const deck={cloudTile:{value:new T.Texture()},front:{value:new T.Vector2()}};
assert.ok(Math.abs(moonAxis.length()-1)<1e-8);
assert.ok(moonAxis.y>0&&moonAxis.z<0&&moonAxis.x>0);
for(const type of ['house','road','water']){
  const combined=type==='water';
  const shader={uniforms:combined?{...deck}:{},fragmentShader:(combined?deckShader:'')+T.ShaderLib.standard.fragmentShader};
  lunarLighting(shader,deck,type==='road');
  const code=shader.fragmentShader;
  assert.equal(shader.uniforms.front,deck.front);
  assert.equal(shader.uniforms.cloudTile,deck.cloudTile);
  assert.equal(code.match(/uniform sampler2D cloudTile;/g).length,1);
  const injection=code.indexOf('vec3 lunarPos=');
  assert.ok(injection>code.indexOf('getShadow( directionalShadowMap'));
  assert.ok(injection<code.indexOf('RE_Direct(',code.indexOf('DirectionalLight directionalLight;')));
  assert.equal(code.includes('halo*water'),type==='road');
}
const moon=new T.DirectionalLight();
const {shadow}=moon;
shadow.mapSize.set(2048,2048);
Object.assign(shadow.camera,{left:-28,right:28,bottom:-28,top:28,far:130});
shadow.camera.updateProjectionMatrix();
let last;
for(const [x,z] of [[0,0],[0,-12],[12,-24],[-12,-84]]){
  placeMoon(moon,x,z);
  assert.ok(moon.target.position.distanceTo(new T.Vector3(x,0,z))<.02);
  assert.ok(moon.position.clone().sub(moon.target.position).normalize().distanceTo(moonAxis)<1e-8);
  moon.updateMatrixWorld();moon.target.updateMatrixWorld();shadow.updateMatrices(moon);
  const fixed=new T.Vector3(4,-6,-20).applyMatrix4(shadow.matrix).multiplyScalar(2048);
  if(last)for(const key of ['x','y']){
    const delta=fixed[key]-last[key];
    assert.ok(Math.abs(delta-Math.round(delta))<1e-7);
  }
  last=fixed;
}
