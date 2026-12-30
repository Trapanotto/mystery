import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {architectureTextures,polyhavenFurniture,furniturePacks,compact,configureAssets,mobileURL,unpack,afterStart,firstFrame,outsideStartView,resolveArrival} from './js/mobileAssets.js';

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
        const index=p[key]??p.attributes[key],packed=file.accessors[index];
        const data=read(index),src=raw.subarray(view.byteOffset,view.byteOffset+view.byteLength);
        assert.equal(packed.count,a.count);
        assert.equal(packed.type,a.type);
        if(packed.componentType===a.componentType){
          assert.deepEqual(data,src);
          continue;
        }
        assert.ok(packed.normalized&&a.componentType===5126);
        assert.equal(data.length,4*a.count);
        const normal=key==='NORMAL';
        assert(normal||key==='TEXCOORD_0');
        assert.equal(packed.componentType,normal?5120:5123);
        if(normal){
          assert.equal(file.bufferViews[packed.bufferView].byteStride,4);
          assert(file.extensionsRequired.includes('KHR_mesh_quantization'));
        }
        for(let j=0;j<a.count;j++)for(let k=0;k<(normal?3:2);k++){
          const value=src.readFloatLE((j*(normal?3:2)+k)*4);
          const q=normal?data.readInt8(j*4+k):data.readUInt16LE(j*4+k*2);
          assert(Math.abs(q-value*(normal?127:65535))<=.50001);
        }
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
let saved=0,indexSavings=0;
for(const name of ['sperre','Nadir',...furniturePacks,...polyhavenFurniture,'fir_sapling','mountainside','rock_09','grass_medium_02','tree_stump_01','dead-pine-tree','rock_07','rock_moss_set_01','dry_branches_medium_01']){
  const external=name==='sperre'?'assets/architecture/sperre':
    polyhavenFurniture.has(name)?'assets/polyhaven/'+name+'/'+name:null;
  const bytes=readFileSync(external?external+'.bin':'assets/models/'+name+'.glb');
  if(furniturePacks.has(name)){
    assert(statSync(base+name+'.pack').size<bytes.length,name+' must save transfer bytes');
  }
  const end=external?0:20+bytes.readUInt32LE(12);
  const source=JSON.parse(external?readFileSync(external+'.gltf'):bytes.subarray(20,end));
  const {file,read}=pack(name);
  if(polyhavenFurniture.has(name)){
    assert.deepEqual(file.materials,source.materials);
    assert.deepEqual(file.textures,source.textures);
    assert.equal(file.images.length,source.images.length);
    for(const image of file.images){
      assert.equal(image.uri,undefined);
      assert.equal(image.mimeType,'image/jpeg');
      assert(file.bufferViews[image.bufferView].byteLength>0);
    }
  }
  for(const m of file.meshes)for(const p of m.primitives){
    for(const [key,id] of Object.entries({...p.attributes,indices:p.indices})){
      if(id===undefined)continue;
      const a=file.accessors[id],v=source.bufferViews[source.accessors[id].bufferView];
      const start=(external?0:end+8)+(v.byteOffset||0),src=bytes.subarray(start,start+v.byteLength);
      const data=read(id);
      if(a.componentType===source.accessors[id].componentType){assert.deepEqual(src,data);continue}
      if(key==='indices'){
        assert.equal(source.accessors[id].componentType,5125);
        assert.equal(a.componentType,5123);
        assert.equal(data.length,a.count*2);
        assert.equal(src.length,a.count*4);
        for(let i=0;i<a.count;i++){
          const value=data.readUInt16LE(2*i);
          assert(value<65535);
          assert.equal(value,src.readUInt32LE(4*i));
        }
        indexSavings+=src.length-data.length;
        continue;
      }
      assert(a.normalized&&(key==='NORMAL'||key==='TEXCOORD_0'));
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
assert.equal(indexSavings,64134);
console.log('Index bytes saved',indexSavings);
assert(saved>0);
console.log('Model attribute bytes saved',saved);

// Concurrent architecture packs share the image, but each parser owns
// its texture transforms and glTF associations. Failed images can retry.
{
  const share=architectureTextures();
  const images=[{uri:'../polyhaven/test.jpg'},{uri:'other.jpg'}];
  const textures=[{source:0},{source:1},{source:0,sampler:0}];
  let loads=0;
  const parser=()=>({
    json:{images,textures},associations:new Map(),
    async loadTexture(){
      loads++;
      return {image:{},clone(){return {...this}}};
    }
  });
  const a=parser(),b=parser();
  const [first,second]=await Promise.all([share(a).loadTexture(0),share(b).loadTexture(0)]);
  assert.equal(loads,1);
  assert.notEqual(first,second);
  assert.equal(first.image,second.image);
  assert.deepEqual(b.associations.get(second),{textures:0});
  assert.equal(share(a).loadTexture(1),null);
  assert.equal(share(a).loadTexture(2),null);
  const fresh=architectureTextures();
  assert.equal(await fresh({...a,loadTexture:async()=>null}).loadTexture(0),null);
  assert.ok(await fresh(b).loadTexture(0));
  assert.equal(loads,2);
}

// Keep all six tiling surface maps in the compact cold-start budget.
let groundBytes=0;
for(const name of ['worn_asphalt','dry_mud_field_001','brown_mud_rocks_01']){
  for(const suffix of ['nor_gl',name==='worn_asphalt'?'arm':'rough']){
    const path=mobileURL('assets/polyhaven/'+name+'_'+suffix+'_1k.jpg');
    const data=readFileSync(path);
    assert.equal(data.readUInt16BE(0),0xffd8);
    assert.equal(data.readUInt16BE(data.length-2),0xffd9);
    groundBytes+=data.length;
  }
}
assert(groundBytes<460000);
