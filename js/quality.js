const key='reservoir.quality.1';
export const profiles={
  auto:{pixels:2200000,density:1.5,bloom:.65,description:'Passt Auflösung, Schatten und Effekte an Gerät und Bildrate an.'},
  speed:{pixels:980000,density:1,bloom:0,description:'Für schwächere Geräte. Dynamische Auflösung, kleinere Schatten und vereinfachte Lichteffekte.'},
  detail:{pixels:3200000,density:2,bloom:.85,description:'Feste hohe Auflösung und volle Kontaktschatten. Benötigt mehr Grafikleistung.'}
};

export function readProfile(search=globalThis.location?.search){
  // A shared quick-start link overrides a saved detail profile for this
  // visit only. The normal URL still honours the player's preference.
  if(new URLSearchParams(search).get('start')==='quick')return 'speed';
  try{
    const name=localStorage.getItem(key);
    if(Object.hasOwn(profiles,name))return name;
  }catch{}
  return 'auto';
}
export function saveProfile(name){
  try{localStorage.setItem(key,name);return true}catch{return false}
}

// Treat device hints as a starting budget only. Explicit Details wins.
export function modestDevice(nav,coarse){
  // Eight logical threads are common on Linux laptops with integrated
  // graphics. A browser may hide the GPU model and installed memory.
  const linux=/Linux/.test(nav.platform||nav.userAgent||'');
  return coarse || (linux&&nav.hardwareConcurrency>0&&nav.hardwareConcurrency<=8) || (nav.deviceMemory>0&&nav.deviceMemory<=4) ||
    (nav.hardwareConcurrency>0&&nav.hardwareConcurrency<=4);
}

export function settings(name,w,h,dpr,scale,modest=false,wasLean=false){
  const profile=profiles[name];
  const speed=name==='speed',auto=name==='auto';
  // Do not rebuild full shadows and effects on the first recovery step.
  const lean=speed || (auto&&(modest||scale<=.71||(wasLean&&scale<.9)));
  const pixels=auto&&modest?780000:profile.pixels;
  const cap=Math.min(dpr,auto&&modest?1.15:profile.density,Math.sqrt(pixels/Math.max(1,w*h)));
  // Keep text in the HTML overlay at native resolution. Avoid making a
  // small phone viewport unreadable after several slow frames.
  const floor=Math.min(1,Math.sqrt(170000/Math.max(1,w*h))/cap);
  const factor=name==='detail'?1:Math.max(floor,speed?.82*scale:scale);
  return {
    ratio:cap*factor,
    lean,
    simpleLens:lean,
    samples:lean?0:2,
    aoScale:lean?0:name==='detail'?1:.75,
    ao:!lean,
    bloom:lean?0:profile.bloom,
    shadowSize:lean?1024:2048
  };
}

export function resizeShadow(light,size){
  const shadow=light.shadow;
  if(shadow.mapSize.x===size&&shadow.mapSize.y===size)return;
  shadow.map?.dispose();
  shadow.map=null;
  shadow.mapSize.set(size,size);
  shadow.needsUpdate=true;
}

// Use discrete levels to keep framebuffers stable, especially at the upper
// limit. Recovery takes longer than a reduction to avoid rapid oscillation.
export function autoScale(){
  let level=20,frames=0,elapsed=0,fastWindows=0;
  function reset(){frames=elapsed=fastWindows=0}
  function sample(ms,lean=false){
    if(ms<=0)return;
    frames++;elapsed+=Math.min(ms,250);
    if(elapsed<1800||frames<12)return;
    const avg=elapsed/frames;
    elapsed=frames=0;
    fastWindows=avg<(lean?26:17.6)?fastWindows+1:0;
    const next=avg>(lean?35:24)?Math.max(12,level-2):fastWindows>=2?Math.min(20,level+1):level;
    if(next===level)return;
    level=next;fastWindows=0;
    return level/20;
  }
  return {reset,sample,get scale(){return level/20}};
}
