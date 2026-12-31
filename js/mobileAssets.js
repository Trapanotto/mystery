import {enqueue} from './streamQueue.js';
// Compact assets are selected once per page load. A live profile change
// must not reload the world or discard any in-flight model requests.
export let compact=false;
// Geometry transport and material resolution are independent. A desktop
// can fetch just the entrance, then refine it with the original maps.
export let packedArchitecture=false;
export const polyhavenFurniture=new Set(['Sofa_01','ArmChair_01','Rockingchair_01','sofa_02','GothicBed_01']);
export const furniturePacks=new Set([
  'metal_office_desk','vintage_cabinet_01','spinning_wheel_01','vintage_radio_transceiver',
  'filmstrip_projector_8mm','vintage_grandfather_clock_01','electric_stove',
  'WoodenChair_01','GothicCabinet_01','retro-typewriter',
  'ClassicNightstand_01','brass_pot_01','round_wooden_table_01','tea_set_01',
  'writing-desk-with-drawers','desk-lamp','wooden_bookshelf_worn','vintage_day_bed',
  'antique_ceramic_vase_01','metal_tool_chest','metal_toolbox','painted_wooden_cabinet',
  'vintage_microscope','wooden-storage-trunk','vintage_suitcase','GothicCommode_01',
  'ceramic_vase_02','WoodenTable_02','mantel_clock_01','ClassicConsole_01',
  'vintage-horn-gramophone','piano','piano-bench','SchoolDesk_01',
  'WoodenTable_01','sewing','Shelf_01','stone-vessel-sink-bowl',
  'wooden-baby-crib','wooden-workbench','desk-globe','painted_wooden_bench'
]);
const later=[],arrival=[];
let started=false;

export function mobileURL(url){
  if(!url.startsWith('assets/')||url.includes('?'))return url;
  const name=url.slice(url.lastIndexOf('/')+1);
  if(name.endsWith('.jpg')||name==='kloppenheim_06.hdr'||name==='fir-horizon.png')
    return 'assets/mobile/'+name;
  return url;
}

export function configureAssets(manager,enabled){
  packedArchitecture=typeof DecompressionStream==='function';
  compact=enabled;
  if(compact)manager.setURLModifier(mobileURL);
}

// The entrance road uses the same small starting set on a fresh visit
// and when resuming nearby. Deeper checkpoints need the valley in place.
export function outsideStartView(task){
  if(!started)arrival.push(task);
  else task();
}

export function resolveArrival(restored){
  for(const task of arrival.splice(0)){
    if(restored&&!(restored.z>=21))task();
    else afterStart(task);
  }
}

export function afterStart(task){
  if(started)task();
  else later.push(task);
}

export function firstFrame(){
  started=true;
  if(later.length)requestAnimationFrame(()=>setTimeout(()=>{
    for(const task of later.splice(0))task();
  },0));
}

// Start-critical work and nested startup resources bypass the background queue.
export function stream(kind,task,priority){
  return started?enqueue(kind,task,priority):task();
}

// The local server and static hosting need no special response headers.
// Fall back to the regular asset if a pack is absent or fails to decode.
export async function unpack(loader,url,name){
  try{
    const response=await fetch('assets/mobile/'+name+'.pack');
    if(!response.ok)throw Error('HTTP '+response.status);
    const decoded=response.body.pipeThrough(new DecompressionStream('gzip'));
    const bytes=await new Response(decoded).arrayBuffer();
    return await stream(null,()=>loader.parseAsync(bytes,url.slice(0,url.lastIndexOf('/')+1)));
  }catch(error){
    console.warn('Lade Originalmodell',name,error);
    return loader.loadAsync(url);
  }
}

export function loadModel(loader,url,apply,name=url.split('/').pop().split('.')[0],priority=()=>35){
  const packed=packedArchitecture&&(compact||url.startsWith('assets/architecture/'));
  const manager=loader.manager;
  // Keep the loading screen until parsing and all nested textures finish.
  manager.itemStart(name);
  return stream('model',async()=>{
    const gltf=await (packed?unpack(loader,url,name):loader.loadAsync(url));
    await stream(null,()=>apply(gltf));
  },priority).catch(error=>{
    console.error(error);
    manager.itemError(url);
  }).finally(()=>manager.itemEnd(name));
}

// The plant, village and dam live together for the lifetime of one world.
// Reuse the decoded source even if two parsers request it concurrently.
// Keep local texture transforms, channels and parser associations separate.
export function architectureTextures(trackClone){
  const pending=new Map();
  return parser=>({
    name:'ReservoirArchitectureTextures',
    loadTexture(index){
      const def=parser.json.textures[index];
      const uri=parser.json.images[def.source]?.uri;
      const shared=uri?.startsWith('../polyhaven/')||
        (parser.options?.path==='assets/architecture/'&&uri?.endsWith('.jpg'));
      if(!shared||def.sampler!==undefined||def.extensions)return null;
      if(!pending.has(uri)){
        const request=stream('image',()=>parser.loadTexture(index),()=>15);
        pending.set(uri,request);
        request.then(texture=>{if(!texture)pending.delete(uri)},()=>pending.delete(uri));
        return request;
      }
      return pending.get(uri).then(source=>{
        if(!source)return null;
        const texture=source.clone();
        trackClone?.(source,texture);
        parser.associations.set(texture,{textures:index});
        return texture;
      });
    }
  });
}

// Use only after final placement under an immobile parent. These models
// change visibility and material uniforms, never their world transforms.
export function placeStatic(parent,model){
  parent.add(model);
  model.updateWorldMatrix(true,true);
  model.traverse(node=>{
    node.matrixAutoUpdate=false;
    node.matrixWorldAutoUpdate=false;
  });
}
