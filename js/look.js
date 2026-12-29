const key='reservoir.look.1';
const limit=n=>Math.max(-1.48,Math.min(1.48,n));
const speed=n=>Number.isFinite(n)?Math.max(25,Math.min(200,n)):100;

export function controls(panel){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  const mouse=panel.querySelector('#mouseSpeed'),turn=panel.querySelector('#turnSpeed');
  const reverse=panel.querySelector('#invert'),bob=panel.querySelector('#bob');
  mouse.value=speed(saved?.mouse);
  turn.value=speed(saved?.turn);
  reverse.checked=saved?.reverse===true;
  bob.checked=saved?.bob!==false;
  const settings={};
  function read(){
    settings.mouse=mouse.valueAsNumber;
    settings.turn=turn.valueAsNumber;
    settings.reverse=reverse.checked;
    settings.bob=bob.checked;
    mouse.nextElementSibling.value=mouse.value+' %';
    turn.nextElementSibling.value=turn.value+' %';
  }
  read();
  panel.oninput=()=>{
    read();
    try{localStorage.setItem(key,JSON.stringify(settings))}catch{}
  };
  return settings;
}

export function mousePitch(pitch,dy,settings,zoom){
  return limit(pitch-dy*.002*settings.mouse/100*(settings.reverse?-1:1)/zoom);
}

// Camera faces -Z. Resolve the shortest turn even after multiple full rotations.
export function turnCamera(keys,dt,settings,zoom,yaw,pitch,player,target){
  const horizontal=Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight'));
  const vertical=Number(keys.has('ArrowUp')||keys.has('KeyI'))-Number(keys.has('ArrowDown')||keys.has('KeyK'));
  const step=dt*2.2*settings.turn/100/zoom;
  if(horizontal||vertical){
    const scale=step/Math.hypot(horizontal,vertical);
    return {yaw:yaw+horizontal*scale,pitch:limit(pitch+vertical*scale)};
  }
  let wait=false;
  if(target&&keys.has('KeyQ')){
    const dx=target.x-player.x,dz=target.z-player.z;
    // Stop at the last path node and turn before walking into tight corners.
    wait=target.left<=.32;
    if(!wait&&Math.hypot(dx,dz)>.25){
      const delta=Math.atan2(-dx,-dz)-yaw;
      const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
      wait=target.left!==undefined&&Math.abs(angle)>.45;
      yaw+=Math.sign(angle)*Math.min(Math.abs(angle),step*1.5);
    }
  }
  return {yaw,pitch,wait};
}
