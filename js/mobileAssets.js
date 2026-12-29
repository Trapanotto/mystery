// Compact assets are selected once per page load. A live profile change
// must not reload the world or discard any in-flight model requests.
export let compact=false;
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
  compact=enabled&&typeof DecompressionStream==='function';
  if(compact)manager.setURLModifier(mobileURL);
}

// Only a new game has a known camera. When resuming a checkpoint
// the player may already be looking straight at any of these assets.
export function outsideStartView(task){
  if(compact&&!started)arrival.push(task);
  else task();
}

export function resolveArrival(restored){
  for(const task of arrival.splice(0)){
    if(restored)task();
    else afterStart(task);
  }
}

export function afterStart(task){
  if(!compact||started)task();
  else later.push(task);
}

export function firstFrame(){
  started=true;
  if(later.length)requestAnimationFrame(()=>setTimeout(()=>{
    for(const task of later.splice(0))task();
  },0));
}

// The local server and static hosting need no special response headers.
// Fall back to the regular asset if a pack is absent or fails to decode.
export async function unpack(loader,url,name){
  try{
    const response=await fetch('assets/mobile/'+name+'.pack');
    if(!response.ok)throw Error('HTTP '+response.status);
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
    const bytes=await new Response(stream).arrayBuffer();
    return await loader.parseAsync(bytes,url.slice(0,url.lastIndexOf('/')+1));
  }catch(error){
    console.warn('Lade Originalmodell',name,error);
    return loader.loadAsync(url);
  }
}

export function loadModel(loader,url,apply,name=url.split('/').pop().split('.')[0]){
  if(!compact)return loader.load(url,apply);
  const manager=loader.manager;
  // Keep the loading screen until parsing and all nested textures finish.
  manager.itemStart(name);
  unpack(loader,url,name).then(apply).catch(error=>{
    console.error(error);
    manager.itemError(url);
  }).finally(()=>manager.itemEnd(name));
}
