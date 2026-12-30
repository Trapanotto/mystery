import assert from 'node:assert/strict';
import {grainSteps} from './js/textures.js';
import {randomSource} from './js/terrain.js';

const pixels=new Uint8ClampedArray(512*512*4),random=randomSource();
const steps=grainSteps(pixels,random);
let slices=1;
while(!steps.next().done)slices++;
assert.equal(slices,9);
// The following streaks on the metal must start at the same seed.
const reference=randomSource();
for(let i=0;i<85000*3+4000;i++)reference();
assert.equal(random(),reference());
let light=0,dark=0;
for(let i=0;i<pixels.length;i+=4){
  assert.equal(pixels[i+3],255);
  if(pixels[i]>180)light++;
  if(pixels[i]<164)dark++;
}
assert(light>10000&&dark>10000);
// A fleck clipped by the right edge must not spill into the next row.
const clipped=new Uint8ClampedArray(pixels.length);
const edges=grainSteps(clipped,()=>.999);
while(!edges.next().done){}
assert.equal(clipped[clipped.length-512*4],172);
assert(clipped[clipped.length-4]>172);

// Only the page-owned glow and mist maps are shared.
const {sharedGlow,sharedMist,createGlowSpriteTexture}=await import('./js/textures.js');
let canvases=0;
const context={createRadialGradient:()=>({addColorStop(){}}),fillRect(){},clearRect(){},beginPath(){},arc(){},fill(){}};
globalThis.document={createElement(){canvases++;return {getContext:()=>context}}};
try{
  const glow=sharedGlow(),mist=sharedMist();
  assert.notEqual(glow,mist);
  assert.equal(sharedGlow(),glow);
  assert.equal(sharedMist(),mist);
  const custom=createGlowSpriteTexture('white','cyan');
  assert.notEqual(custom,glow);
  custom.dispose();
  assert.equal(sharedGlow(),glow);
  assert.equal(canvases,3);
}finally{delete globalThis.document}
