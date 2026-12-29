import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {placements} from './js/furniture.js';
import {layout} from './js/layout.js';

const base=new URL('./assets/polyhaven/',import.meta.url);
const designs=new Set(layout().houses.flatMap(r=>[...r.designs,r.rear.piece]));
for(const [design,id] of Object.entries({lounge:'Sofa_01',daybed:'sofa_02',reading:'ArmChair_01',library:'Rockingchair_01',linen:'GothicBed_01'})){
  assert(designs.has(design));
  const url=new URL(id+'/'+id+'.gltf',base);
  const g=JSON.parse(readFileSync(url));
  assert.equal(g.asset.version,'2.0');
  for(const {uri,byteLength} of g.buffers)assert.equal(readFileSync(new URL(uri,url)).length,byteLength);
  for(const {uri} of g.images)assert.equal(readFileSync(new URL(uri,url)).readUInt16BE(),0xffd8);
  for(const m of g.materials){
    assert(m.normalTexture&&m.pbrMetallicRoughness.baseColorTexture&&m.pbrMetallicRoughness.metallicRoughnessTexture);
  }
}
const data=layout();
const all=new Set(placements(data).flatMap(g=>g.items.map(i=>i.asset)).concat(data.shore.map(p=>p.asset)));
all.add('Nadir');
for(const name of all){
  if(['Sofa_01','ArmChair_01','Rockingchair_01','sofa_02','GothicBed_01'].includes(name))continue;
  const file=readFileSync(new URL('../models/'+name+'.glb',base));
  assert.equal(file.toString('ascii',0,4),'glTF');
  assert.equal(file.readUInt32LE(4),2);
  assert.equal(file.readUInt32LE(8),file.length);
  const end=20+file.readUInt32LE(12);
  const g=JSON.parse(file.toString('utf8',20,end));
  assert(g.meshes.length&&g.scenes.length);
  if(name==='Nadir'){
    const parts=g.meshes.flatMap(mesh=>mesh.primitives);
    const surfaces=parts.map(part=>g.materials[part.material]);
    for(const id of ['Crown','Aperture','Pilot'])assert(surfaces.some(m=>m.name===id&&m.emissiveFactor));
    const titanium=surfaces.find(m=>m.name==='Titan');
    assert(titanium.normalTexture&&titanium.pbrMetallicRoughness.metallicRoughnessTexture);
    assert(parts.length<=5);
    assert(parts.reduce((sum,p)=>sum+g.accessors[p.indices].count/3,0)<16000);
  }
  for(const view of g.bufferViews)assert((view.byteOffset||0)+view.byteLength<=file.length-end-8,name);
  for(const mesh of g.meshes)for(const prim of mesh.primitives){
    const count=g.accessors[prim.attributes.POSITION].count;
    for(const index of Object.values(prim.attributes))assert.equal(g.accessors[index].count,count,name);
    if(prim.indices===undefined)continue;
    const a=g.accessors[prim.indices],v=g.bufferViews[a.bufferView];
    const offset=end+8+(v.byteOffset||0)+(a.byteOffset||0);
    const bytes=({5121:1,5123:2,5125:4})[a.componentType];
    for(let i=0;i<a.count;i++)assert(file.readUIntLE(offset+i*bytes,bytes)<count,name);
  }
}
const surfaces=['brown_mud_rocks_01','damaged_plaster','worn_asphalt','brown_planks_03','old_stone_wall','dry_mud_field_001','cracked_concrete_wall','roof_slates_02'];
for(const surface of surfaces){
  for(const type of ['diff','nor_gl',['damaged_plaster','worn_asphalt','old_stone_wall'].includes(surface)?'arm':'rough']){
    const jpg=readFileSync(new URL(surface+'_'+type+'_1k.jpg',base));
    assert.equal(jpg.readUInt16BE(),0xffd8);
    assert.equal(jpg.readUInt16BE(jpg.length-2),0xffd9);
  }
}
assert(readFileSync(new URL('kloppenheim_06.hdr',base)).toString('ascii',0,10).startsWith('#?RADIANCE'));
console.log(all.size,'glTF assets,',surfaces.length,'PBR sets and HDR environment present');
