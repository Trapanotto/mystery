import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {readFileSync} from 'node:fs';
import {alpineMaterial,shapeRidge} from './js/alpine.js';
import {weatherAt} from './js/weatherFront.js';

const mat=new T.MeshStandardMaterial();
const grit={map:new T.Texture(),normalMap:new T.Texture(),roughnessMap:new T.Texture()};
const signal={flash:{value:0}};
const update=alpineMaterial(mat,grit,signal);
const compile=()=>{
  const shader={fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
  mat.onBeforeCompile(shader);
  return shader;
};
const {fragmentShader,uniforms}=compile();
assert.equal(uniforms.talusMap.value,grit.map);
assert.equal(uniforms.talusNormal.value,grit.normalMap);
assert.equal(uniforms.talusRough.value,grit.roughnessMap);
assert.equal(uniforms.ridgeFlash,signal.flash);
assert(fragmentShader.indexOf('vec3 cliff=')>fragmentShader.indexOf('#include <normal_fragment_maps>'));
assert(fragmentShader.indexOf('float density=')>fragmentShader.indexOf('#include <lights_fragment_end>'));
assert(fragmentShader.indexOf('float density=')<fragmentShader.indexOf('#include <opaque_fragment>'));
const otherPass=compile();
assert.equal(uniforms.alpineWeather,otherPass.uniforms.alpineWeather);
update();
assert.deepEqual(uniforms.alpineWeather.value.toArray(),[0,.6]);
for(const time of [0,.25,2,30,900]){
  const front=weatherAt(time);
  update(front);
  assert.deepEqual(uniforms.alpineWeather.value.toArray(),[front.drift,front.shower]);
}
console.log('Alpine shading, shared texture references and weather state verified');
const raw=readFileSync(new URL('./assets/models/mountainside.glb',import.meta.url));
const end=20+raw.readUInt32LE(12),g=JSON.parse(raw.toString('utf8',20,end));
const attributes=g.meshes[0].primitives[0].attributes;
function attribute(id){
  const a=g.accessors[id],view=g.bufferViews[a.bufferView];
  const values=new Float32Array(raw.buffer,raw.byteOffset+end+8+view.byteOffset,a.count*3);
  return new T.BufferAttribute(values.slice(),3);
}
const geo=new T.BufferGeometry();
geo.setAttribute('position',attribute(attributes.POSITION));
geo.setAttribute('normal',attribute(attributes.NORMAL));
geo.computeBoundingBox();
const center=geo.boundingBox.getCenter(new T.Vector3()),height=geo.boundingBox.max.y-geo.boundingBox.min.y;
geo.translate(-center.x,-geo.boundingBox.min.y,-center.z);
geo.scale(1/height,1/height,1/height);
const before=geo.attributes.position.clone();
shapeRidge(geo);
const {position,normal}=geo.attributes;
const seams=new Map(),n=new T.Vector3();
let moved=0;
for(let i=0;i<position.count;i++){
  assert(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<.001);
  const y=before.getY(i),newY=position.getY(i);
  if(y<=.44)assert.equal(y,newY);
  if(newY!==y)moved++;
  const key=n.fromBufferAttribute(before,i).toArray().join(',');
  if(seams.has(key))assert.equal(newY,seams.get(key));
  seams.set(key,newY);
}
assert(moved>500&&Number.isFinite(geo.boundingSphere.radius));
console.log('Crest normals, seam continuity and lower slope verified');
