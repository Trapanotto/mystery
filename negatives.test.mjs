import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {archive} from './js/archive.js';
import {negatives,shotGuide} from './js/negatives.js';
import {layout} from './js/layout.js';
import {plan} from './js/route.js';

const store={getItem(){return this.data??null},setItem(k,v){this.data=v},removeItem(){delete this.data}};
const album=archive(store),world=layout(),camera=new T.PerspectiveCamera(60,1.6,.06,550);
const jpeg='data:image/jpeg;base64,AAAA';
for(const shot of negatives){
  const path=plan(world,{x:0,y:0,z:27},shot);
  assert(path);
  const {x,y,z}=path.at(-1);
  assert(!world.indoor(x,z));
  camera.position.set(x,y+1.67,z);
  camera.lookAt(shot.target);
  camera.fov=60;camera.updateProjectionMatrix();
  assert.match(shotGuide(camera,album).text,/zoomen/);
  camera.fov=25;camera.updateProjectionMatrix();
  assert(shotGuide(camera,album).ready);
  camera.rotateY(Math.PI);
  assert(!shotGuide(camera,album).ready);
  album.add(jpeg,'23:47:01',shot.id);
  assert(!shotGuide(camera,album));
}
for(let i=0;i<8;i++)album.add(jpeg,'23:47:02');
assert.equal(archive(store).entries.length,7);
for(const n of negatives)assert(archive(store).negative(n.id));
album.reset();
assert.equal(archive(store).entries.length,0);
console.log('Photo locations, framing, protected negatives and reset verified');
