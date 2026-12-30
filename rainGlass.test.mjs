import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from './vendor/three.js';
import {rainGlass,waterTile,paneLight} from './js/rainGlass.js';
import {randomSource} from './js/terrain.js';
import {temperatures} from './js/houseLamps.js';
import {roadLight} from './js/roadLight.js';

const gltf=JSON.parse(readFileSync('assets/architecture/altgrund.gltf'));
const binary=readFileSync('assets/architecture/altgrund.bin');
const pane=gltf.materials.findIndex(m=>m.name==='pane');
const primitives=gltf.meshes.flatMap(m=>m.primitives.filter(p=>p.material===pane));
assert.equal(primitives.length,17);
function read(index,i){
  const attr=gltf.accessors[index],view=gltf.bufferViews[attr.bufferView];
  const offset=(view.byteOffset||0)+(attr.byteOffset||0)+i*(view.byteStride||12);
  return new T.Vector3(...[0,4,8].map(k=>binary.readFloatLE(offset+k)));
}
let panes=0;
for(const p of primitives){
  const {POSITION,NORMAL,TEXCOORD_0}=p.attributes;
  assert.ok(Number.isInteger(TEXCOORD_0));
  const n=gltf.accessors[POSITION].count;
  assert.equal(n%24,0);assert.equal(gltf.accessors[p.indices].count,n/24*36);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(n*3,3));
  const id=primitives.indexOf(p);
  paneLight(geometry,id);
  const light=geometry.attributes.paneLight;
  assert.equal(light.array.byteLength,4*n);
  assert.ok(light.normalized);
  for(let start=0;start<n;start+=24){
    const brightness=.035+.16*Math.max(0,Math.sin((id+1)*37.15+start*.31));
    const tint=new T.Color(temperatures[id%temperatures.length]);
    assert(Math.abs(light.getX(start)*.2-brightness*tint.r)<.0004);
    for(let i=1;i<24;i++)assert.equal(light.getW(start+i),light.getW(start));
    const vertices=Array.from({length:24},(_,i)=>read(POSITION,start+i));
    const centre=new T.Box3().setFromPoints(vertices).getCenter(new T.Vector3());
    for(let i=0;i<24;i++)assert.ok(vertices[i].sub(centre).dot(read(NORMAL,start+i))>0);
    panes++;
  }
}
const position={value:new T.Vector3()},visibility={value:0},power={value:0};
const road=roadLight(),flash={value:0},apply=rainGlass({road,flash,position,visibility,power},randomSource());
const material=new T.MeshStandardMaterial({transparent:true,side:T.DoubleSide});
apply(material);
assert.equal(material.side,T.FrontSide);
assert.equal(material.depthWrite,false);
const shader={...T.ShaderLib.standard,uniforms:{}};
material.onBeforeCompile(shader);
assert.equal(shader.uniforms.glassWeather,road.uniforms.showerClock);
assert.equal(shader.uniforms.glassFlash,flash);
assert.equal(shader.uniforms.glassCraft,position);
assert.equal(shader.uniforms.glassVisible,visibility);
assert.equal(shader.uniforms.glassScan,power);
const data=shader.uniforms.beads.value.image.data;
assert.deepEqual(data,waterTile(randomSource()).image.data);
assert.ok(data.some((v,i)=>i%4===3&&v>128));
assert.ok(data.some((v,i)=>i%4===2&&v===255));
console.log(panes,'closed window slabs in',primitives.length,'batches');
