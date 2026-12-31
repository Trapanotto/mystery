import {compact,packedArchitecture,afterStart,stream,unpack,furniturePacks,polyhavenFurniture} from './mobileAssets.js';
import {fittingBatches,prepareSlot,requestFurniture,streamSlot} from './furnitureStream.js';
import {contactShadows} from './contacts.js';
import {echoes} from './echoes.js';
import {documentSheet} from './documents.js';
import * as T from '../vendor/three.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {placements} from './furniture.js';

export function environment(scene){
  const loader=new RGBELoader();
  function install(map){
    map.mapping=T.EquirectangularReflectionMapping;
    scene.environmentIntensity=.32;
    scene.environmentRotation.y=.66;
    const old=scene.environment;
    scene.environment=map;
    old?.dispose();
  }
  loader.load('assets/mobile/start-light.hdr',install);
  if(!compact)afterStart(()=>stream('image',async()=>{
    const map=await loader.loadAsync('assets/polyhaven/kloppenheim_06.hdr');
    await stream(null,()=>install(map));
  },()=>40).catch(error=>console.warn('Kleine Lichtkarte bleibt aktiv',error)));
}

// Static fittings with several handles and drawers share one material.
// Keep the original fit box for models with multiple materials.
function consolidate(root,fit){
  root.updateMatrixWorld(true);
  const meshes=[];
  root.traverse(o=>{if(o.isMesh)meshes.push(o)});
  if(meshes.length<2)return root;
  if(meshes.some(m=>m.material!==meshes[0].material)){
    const batches=fittingBatches(meshes);
    if(!batches)return root;
    const group=new T.Group();
    for(const parts of batches){
      const first=parts[0],base=first.matrixWorld;
      let geometry=first.geometry;
      if(parts.length>1){
        const inverse=base.clone().invert();
        geometry=mergeGeometries(parts.map(m=>m.geometry));
        if(!geometry)return root;
        const position=geometry.attributes.position,offset=new T.Vector3();
        let start=first.geometry.attributes.position.count;
        for(let i=1;i<parts.length;i++){
          const part=parts[i],end=start+part.geometry.attributes.position.count;
          offset.setFromMatrixPosition(part.matrixWorld).applyMatrix4(inverse);
          for(let j=start;j<end;j++)position.setXYZ(j,
            position.getX(j)+offset.x,position.getY(j)+offset.y,position.getZ(j)+offset.z);
          start=end;
        }
      }
      const mesh=new T.Mesh(geometry,first.material);
      mesh.matrixAutoUpdate=false;
      mesh.matrix.copy(base);
      group.add(mesh);
    }
    fit.setFromObject(root);
    return group;
  }
  if(meshes.some(m=>m.matrixWorld.determinant()<0))return root;
  const merged=mergeGeometries(meshes.map(m=>m.geometry.clone().applyMatrix4(m.matrixWorld)));
  if(!merged)return root;
  return new T.Mesh(merged,meshes[0].material);
}

function release(template){
  const resources=new Set();
  template.traverse(o=>{
    if(!o.isMesh)return;
    resources.add(o.geometry);resources.add(o.material);
    for(const t of Object.values(o.material))if(t?.isTexture)resources.add(t);
  });
  for(const r of resources){r.dispose();r.image?.close?.()}
}

export function collection(scene,data,light,dirty){
  const loader=new GLTFLoader(new T.LoadingManager());
  const slots=placements(data);
  slots.forEach(prepareSlot);
  const updateContacts=contactShadows(scene,slots);
  // Retain at most three small sheets when the glTF groups stream out.
  const papers=new Map();
  function addPaper(slot,index){
    const e=echoes.find(entry=>entry.plan===slot.name);
    if(!e||index!==(e.plan==='library'?1:0))return;
    if(!papers.has(e)){
      const [x,z,width,angle]=e.paper;
      const map=new T.CanvasTexture(documentSheet(e));
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const geometry=new T.PlaneGeometry(width,width*.6,12,1);
      const pos=geometry.attributes.position;
      for(let i=0;i<pos.count;i++)pos.setZ(i,.008*Math.pow(2*pos.getX(i)/width,6));
      geometry.computeVertexNormals();
      const sheet=new T.Mesh(geometry,new T.MeshStandardMaterial({map,roughness:.94}));
      sheet.rotation.set(-Math.PI/2,0,angle);
      const table=slot.items[index];
      sheet.position.set(x,table.h+.004,z);
      sheet.receiveShadow=true;
      light.attach(sheet);
      papers.set(e,sheet);
    }
    slot.paper=papers.get(e);
    slot.paperIndex=index;
    slot.group.add(slot.paper);
  }
  const cache=new Map();
  let active=0,changed=false;
  async function fetchModel(asset,priority){
    const record={};
    cache.set(asset,record);active++;
    try{
      const original=polyhavenFurniture.has(asset);
      const url=original?'assets/polyhaven/'+asset+'/'+asset+'.gltf':'assets/models/'+asset+'.glb';
      const packed=packedArchitecture&&compact&&(original||furniturePacks.has(asset));
      await stream('model',async()=>{
        const gltf=await (packed?unpack(loader,url,asset):loader.loadAsync(url));
        await stream(null,()=>install(asset,record,original,gltf));
      },priority);
    }catch(error){
      record.failed=performance.now();console.warn('Modell konnte nicht geladen werden',asset,error);
    }finally{active--;nextCheck=0}
  }

  function install(asset,record,original,gltf){
    const bounds=new T.Box3();
    const root=consolidate(gltf.scene,bounds);
    if(bounds.isEmpty())bounds.setFromObject(root);
    const size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3());
    if(Math.min(size.x,size.y,size.z)<=0)throw Error('Empty bounds: '+asset);
    const unit=new T.Group();
    root.position.sub(new T.Vector3(centre.x,bounds.min.y,centre.z));
    unit.add(root);unit.scale.set(1/size.x,1/size.y,1/size.z);
    const template=new T.Group();template.add(unit);template.name=asset;
    root.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=o.receiveShadow=true;
      if(original&&o.material.metalnessMap&&!o.material.aoMap)o.material.aoMap=o.material.metalnessMap;
      if(asset==='metal_office_desk')o.material.color.setHex(0xb7afa2);
      if(asset==='stone-altar')o.material.color.setHex(0x98816a);
      light.attach(o);
    });
    record.template=template;
  }

  const queues=[[],[],[],[]];
  let lastX=Infinity,lastY=Infinity,lastZ=Infinity,nextCheck=0;
  return player=>{
    const now=performance.now();
    if(now<nextCheck&&Math.abs(lastX-player.x)+Math.abs(lastY-player.y)+Math.abs(lastZ-player.z)<.55)return;
    lastX=player.x;lastY=player.y;lastZ=player.z;
    nextCheck=now+(active?75:450);
    const wanted=new Set();
    for(const slot of slots){
      slot.distance=Math.hypot(slot.x-player.x,slot.y+1-player.y,slot.z-player.z);
    }
    slots.sort((a,b)=>a.distance-b.distance);
    // Nearby supports first, then their props. Preload distant furniture
    // only when requests for the occupied room have been scheduled.
    for(const queue of queues)queue.length=0;
    for(const slot of slots){
      if(slot.distance<=slot.range+5){
        for(let i=0;i<slot.items.length;i++){
          const asset=slot.items[i].asset;
          wanted.add(asset);
          if(!cache.has(asset)&&requestFurniture(slot,i,compact))queues[(slot.distance<9?0:2)+(slot.supports[i]>=0?1:0)].push(asset);
        }
      }
      if(streamSlot(slot,cache,scene,addPaper))changed=true;
    }
    for(const queue of queues)for(const asset of queue){
      if(active>=3)break;
      if(!cache.has(asset))fetchModel(asset,()=>queue===queues[0]?4:queue===queues[1]?8:45);
    }
    for(const [asset,entry] of cache){
      if(entry.failed&&now-entry.failed>30000)cache.delete(asset);
      if(!entry.template)continue;
      if(wanted.has(asset))entry.lastUsed=now;
      else if(!entry.lastUsed||now-entry.lastUsed>6000){
        release(entry.template);cache.delete(asset);
      }
    }
    if(changed){updateContacts();dirty();changed=false}
  };
}
