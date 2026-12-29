import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {compact,configureAssets,mobileURL,unpack,afterStart,firstFrame,outsideStartView,resolveArrival} from './js/mobileAssets.js';

const base='assets/mobile/';
function pack(name){
  const bytes=gunzipSync(readFileSync(base+name+'.pack'));
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const end=20+bytes.readUInt32LE(12);
  const file=JSON.parse(bytes.subarray(20,end));
  const data=bytes.subarray(end+8);
  assert.equal(file.buffers[0].byteLength,data.length);
  for(const v of file.bufferViews){
    assert.equal(v.byteOffset%4,0);
    assert(v.byteOffset+v.byteLength<=data.length);
  }
  const read=i=>{
    const v=file.bufferViews[file.accessors[i].bufferView];
    return data.subarray(v.byteOffset,v.byteOffset+v.byteLength);
  };
  return {file,read};
}
const original=JSON.parse(readFileSync('assets/architecture/altgrund.gltf'));
const raw=readFileSync('assets/architecture/altgrund.bin');
const names=new Set();
for(const name of ['werk','village']){
  const {file,read}=pack(name);
  for(const i of file.scenes[0].nodes){
    const root=file.nodes[i];
    assert.equal(root.name==='Werk',name==='werk');
    assert(!names.has(root.name));names.add(root.name);
    for(const child of root.children)assert(file.meshes[file.nodes[child].mesh]);
  }
  for(const mesh of file.meshes){
    const source=original.meshes.find(m=>m.name===mesh.name);
    for(const [i,p] of mesh.primitives.entries()){
      const ref=source.primitives[i];
      for(const key of ['indices',...Object.keys(p.attributes)]){
        const a=original.accessors[ref[key]??ref.attributes[key]];
        const view=original.bufferViews[a.bufferView];
        assert.deepEqual(read(p[key]??p.attributes[key]),raw.subarray(view.byteOffset,view.byteOffset+view.byteLength));
      }
    }
  }
  for(const img of file.images)assert(statSync(mobileURL('assets/architecture/'+img.uri)).size>0);
}
assert.equal(names.size,17);
assert(statSync(base+'werk.pack').size<150000);
for(const name of ['sperre','Nadir','metal_office_desk','vintage_cabinet_01','fir_sapling','dead-pine-tree','rock_09','rock_07','rock_moss_set_01','grass_medium_02','tree_stump_01','dry_branches_medium_01','mountainside'])pack(name);
assert.equal(mobileURL('blob:local'),'blob:local');
let resolver;
configureAssets({setURLModifier:f=>resolver=f},true);
assert(compact&&resolver===mobileURL);
let delayed=0;
outsideStartView(()=>delayed++);
resolveArrival(true);
assert.equal(delayed,1);
outsideStartView(()=>delayed++);
resolveArrival(false);
assert.equal(delayed,1);
let started=0;
afterStart(()=>started++);
assert.equal(started,0);
globalThis.requestAnimationFrame=f=>f();
firstFrame();
await new Promise(r=>setTimeout(r,5));
assert.equal(started,1);
assert.equal(delayed,2);
afterStart(()=>started++);
assert.equal(started,2);
globalThis.fetch=async()=>new Response(readFileSync(base+'werk.pack'));
assert.equal(await unpack({parseAsync:(bytes,path)=>path+new DataView(bytes).getUint32(0)},'assets/architecture/altgrund.gltf','werk'),'assets/architecture/'+0x676c5446);
globalThis.fetch=async()=>new Response(null,{status:404});
const warn=console.warn;
try{
  console.warn=()=>{};
  assert.equal(await unpack({loadAsync:url=>url},'original.glb','missing'),'original.glb');
}finally{console.warn=warn}

// Verify the quantized attribute streams against the original glTF files.
let saved=0;
for(const name of ['fir_sapling','mountainside','rock_09','grass_medium_02','tree_stump_01','dead-pine-tree','rock_07','rock_moss_set_01','dry_branches_medium_01']){
  const bytes=readFileSync('assets/models/'+name+'.glb');
  const end=20+bytes.readUInt32LE(12);
  const source=JSON.parse(bytes.subarray(20,end));
  const {file,read}=pack(name);
  for(const m of file.meshes)for(const p of m.primitives){
    for(const [key,id] of Object.entries(p.attributes)){
      const a=file.accessors[id],v=source.bufferViews[source.accessors[id].bufferView];
      const start=end+8+(v.byteOffset||0),src=bytes.subarray(start,start+v.byteLength);
      const data=read(id);
      if(!a.normalized){assert.deepEqual(src,data);continue}
      saved+=src.length-data.length;
      assert.equal(data.length,4*a.count);
      const normal=key==='NORMAL';
      assert.equal(a.componentType,normal?5120:5123);
      if(normal)assert(file.extensionsRequired.includes('KHR_mesh_quantization'));
      for(let i=0;i<a.count;i++)for(let k=0;k<(normal?3:2);k++){
        const value=src.readFloatLE((i*(normal?3:2)+k)*4);
        const q=normal?data.readInt8(i*4+k):data.readUInt16LE(i*4+k*2);
        assert(Math.abs(q-value*(normal?127:65535))<=.50001);
      }
    }
  }
}
assert(saved>0);
console.log('Scenery attribute bytes saved',saved);
