import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {signals,lightAim,lineClear,lightNote} from './js/answerLight.js';
import {mission} from './js/mission.js';
import {layout} from './js/layout.js';
import {transmissions} from './js/receiver.js';

const scene=new T.Scene(),camera=new T.PerspectiveCamera();
const wall=new T.Mesh(new T.BoxGeometry(4,4,4),new T.MeshBasicMaterial());
scene.add(wall);
const w=layout();
for(const choice of [0,1]){
  const store={getItem(){return this.data??null},setItem(k,v){this.data=v}};
  const start=()=>mission(layout().clues,store);
  const log=start(),signal=signals[choice];
  assert(!log.answer());
  for(const e of transmissions)log.receive(e);
  log.decode();log.witnessFlood();log.warn(choice);
  assert.match(lightNote(log),/Taschenlampe/);
  const [x,z]=choice?[13.57,-59]:[-23,-38];
  assert(w.open(x,z)&&!w.indoor(x,z));
  camera.position.set(x,w.floor(x,z)+1.67,z);
  camera.lookAt(signal.x,signal.y,signal.z);
  assert(lightAim(camera,signal));
  wall.position.lerpVectors(camera.position,signal,.5);
  scene.updateMatrixWorld();
  wall.visible=true;
  assert(!lineClear(scene,camera,signal));
  wall.visible=false;
  assert(lineClear(scene,camera,signal));
  camera.rotateY(Math.PI);
  assert(!lightAim(camera,signal));
  assert(log.answer());
  assert(!log.answer());
  assert.equal(lightNote(start()),signal.result);
  log.reset();
  assert(!start().answered);
}
console.log('Both response lights, aim, occlusion, persistence and reset verified');
