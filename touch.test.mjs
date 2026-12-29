import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stickVector,touchGuide} from './js/touch.js';
import {fieldGuide} from './js/fieldguide.js';

for(const radius of [40,55,80]){
  assert.deepEqual(stickVector(0,0,radius),{x:0,z:0,sprint:false});
  assert.equal(stickVector(3,0,radius).x,0);
  const half=stickVector(0,-radius*.41,radius);
  assert(Math.abs(half.z+.5)<.0001&&!half.sprint);
  const full=stickVector(radius,-radius,radius);
  assert(Math.abs(Math.hypot(full.x,full.z)-1)<.00001&&full.sprint);
  assert(full.x>0&&full.z<0);
  assert(!stickVector(.8*radius,0,radius).sprint);
}
const help=fieldGuide({getItem(){},setItem(){}});
for(const state of [{},{started:true},{station:true},{near:true},{radio:true}]){
  assert.doesNotMatch(touchGuide(help.hint(state)),/Maus|Pfeiltasten|W A S D|[EGJ] ·/);
}
help.walked();
assert.match(touchGuide(help.hint({route:true})),/Kompass/);
assert.match(touchGuide(help.hint({})),/Zielkreuz/);
const markup=readFileSync('index.html','utf8');
for(const key of ['KeyE','KeyF','KeyG','KeyQ','KeyJ','KeyM','Escape','KeyC','KeyP','KeyR','KeyX','KeyH','Equal','Minus','ArrowLeft','ArrowRight','Digit1','Digit2','Digit3','Digit4']){
  assert(markup.includes('data-code="'+key+'"'),key);
}
