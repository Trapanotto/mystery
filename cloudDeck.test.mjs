import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {cloudTexture,skyDome} from './js/cloudDeck.js';
import {randomSource} from './js/terrain.js';
const texture=cloudTexture(randomSource()),{data,width,height}=texture.image;
assert.deepEqual(data,cloudTexture(randomSource()).image.data);
assert.equal(texture.wrapS,T.RepeatWrapping);
assert.equal(texture.wrapT,T.RepeatWrapping);
assert.equal(texture.generateMipmaps,true);
assert.equal(width,256);assert.equal(height,width);
let lo=255,hi=0;
for(let i=0;i<data.length;i+=4){
  lo=Math.min(lo,data[i]);hi=Math.max(hi,data[i]);
  assert.equal(data[i+3],255);
}
assert.ok(lo<80&&hi>175);
// Wrapped neighbours should be as continuous as the interior.
for(let i=0;i<width;i++){
  assert.ok(Math.abs(data[4*i]-data[4*(i+width*(height-1))])<14);
  assert.ok(Math.abs(data[4*i*width]-data[4*((i+1)*width-1)])<14);
}
const front={value:new T.Vector2()},panorama=new T.Texture();
const dome=skyDome(panorama,{front,cloudTile:{value:texture}});
assert.equal(dome.material.uniforms.front,front);
assert.equal(dome.material.uniforms.valley.value,panorama);
assert.equal(dome.material.depthWrite,false);
assert.equal(dome.material.side,T.BackSide);
const camera=new T.PerspectiveCamera(60,1,.06,550);
for(const direction of [[0,1,0],[.1,.99,0],[0,.7,-.7],[0,0,-1],[1,0,0],[.001,-1,.001]]){
  const ray=new T.Raycaster(camera.position,new T.Vector3(...direction).normalize(),camera.near,camera.far);
  assert.ok(ray.intersectObject(dome).length,direction.join(','));
}
