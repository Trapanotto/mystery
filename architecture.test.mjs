import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from './vendor/three.js';
import {layout} from './js/layout.js';

const root=new URL('./assets/architecture/',import.meta.url);
const g=JSON.parse(readFileSync(new URL('altgrund.gltf',root)));
const bytes=readFileSync(new URL(g.buffers[0].uri,root));
assert.equal(bytes.length,g.buffers[0].byteLength);
for(const {uri} of g.images)assert.equal(readFileSync(new URL(uri,root)).readUInt16BE(),0xffd8);
function array(index){
  const a=g.accessors[index],v=g.bufferViews[a.bufferView];
  const Type=a.componentType===5126?Float32Array:Uint16Array;
  return new Type(bytes.buffer,bytes.byteOffset+v.byteOffset,v.byteLength/Type.BYTES_PER_ELEMENT);
}
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
function load(id){
  const n=g.nodes[id],group=new T.Group();
  if(n.translation)group.position.fromArray(n.translation);
  if(n.scale)group.scale.fromArray(n.scale);
  for(const child of n.children||[])if(!['far','ridge'].includes(g.nodes[child].extras?.part))group.add(load(child));
  if(n.mesh!==undefined)for(const p of g.meshes[n.mesh].primitives){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(array(p.attributes.POSITION),3));
    geo.setIndex(new T.BufferAttribute(array(p.indices),1));
    group.add(new T.Mesh(geo,material));
  }
  group.updateMatrixWorld();
  return group;
}
const places=new Map(g.scenes[0].nodes.map(id=>[g.nodes[id].name,id]));
function building(name){
  const model=load(places.get(name));
  return (x,y,z,dx,dy,dz)=>{
    const dir=new T.Vector3(dx,dy,dz),length=dir.length();
    const ray=new T.Raycaster(new T.Vector3(x,y,z),dir.normalize(),.001,length);
    return ray.intersectObject(model,true)[0]?.distance;
  };
}
for(const r of layout().houses){
  const id=places.get('Haus'+r.id);
  assert.deepEqual(g.nodes[id].translation,[r.x,r.y,r.z]);
  const parts=g.nodes[id].children.map(i=>g.nodes[i].extras?.part);
  for(const part of ['inside','outside','far','roof','ridge'])assert(parts.includes(part));
  const hit=building('Haus'+r.id),{x,y,z,d,stairX}=r;
  for(const side of [-.38,0,.38])for(const h of [.25,1,1.87]){
    assert.equal(hit(x+side,y+h,z+d/2+1.6,0,0,-3),undefined,'Door '+r.id);
  }
  assert(hit(x,y+1,z,0,-1.2,0));
  if(stairX===undefined)continue;
  for(let step=0;step<16;step++){
    const pz=z+1.8-(step+.5)*.225,top=y+3*(step+1)/16;
    assert(hit(stairX,top+.1,pz,0,-.15,0)<.11,'Tread '+r.id);
    assert.equal(hit(stairX,top+.04,pz,0,1.86,0),undefined,'Headroom '+r.id);
  }
  assert(hit(x,y+4,z,0,-1.15,0),'Landing '+r.id);
}
assert.equal(building('Kirche')(-7,-3.75,-71,0,0,-15),undefined);
const gate=building('Werk');
assert.equal(gate(8,1.7,21,0,0,-2.2),undefined);
assert.equal(gate(8,1.7,18.8,-3,0,0),undefined);
console.log('17 glTF entrances, both floors and stair headroom verified');

const dam=JSON.parse(readFileSync(new URL('sperre.gltf',root)));
const wallBytes=readFileSync(new URL(dam.buffers[0].uri,root));
assert.equal(wallBytes.length,dam.buffers[0].byteLength);
for(const {uri} of dam.images)assert.equal(readFileSync(new URL(uri,root)).readUInt16BE(),0xffd8);
const wall=dam.meshes[dam.nodes[0].mesh];
let triangles=0;
for(const p of wall.primitives){
  const a=dam.accessors[p.attributes.POSITION];
  assert(a.max[0]<-33,'Dam intersects playable area');
  const indices=dam.accessors[p.indices];
  const start=dam.bufferViews[indices.bufferView].byteOffset;
  assert.equal(indices.componentType,5123);
  for(let i=0;i<indices.count;i++)assert(wallBytes.readUInt16LE(start+i*2)<a.count);
  triangles+=indices.count/3;
}
assert(dam.nodes[0].extras.beacons.length>0);
assert(triangles<25000);
console.log('Dam fits western boundary:',triangles,'triangles');
