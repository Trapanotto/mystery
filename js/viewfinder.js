import * as T from '../vendor/three.js';

const directions=['N','NO','O','SO','S','SW','W','NW'];
export function compass(yaw){
  const angle=((Math.round(-yaw*180/Math.PI)%360)+360)%360;
  return directions[Math.round(angle/45)%8]+' '+String(angle).padStart(3,'0')+'°';
}
export const zoomFor=fov=>Math.tan(Math.PI/6)/Math.tan(fov*Math.PI/360);
export const fieldFor=zoom=>360/Math.PI*Math.atan(Math.tan(Math.PI/6)/zoom);

// A single centre ray on demand. Exclude weather, glass and the sky cylinder.
export function measure(scene,camera){
  const meshes=[];
  scene.traverseVisible(o=>{
    if(o.isMesh&&o.material.visible!==false&&!o.material.transparent)meshes.push(o);
  });
  const ray=new T.Raycaster(camera.position,camera.getWorldDirection(new T.Vector3()),camera.near,180);
  return ray.intersectObjects(meshes,false)[0]?.distance??null;
}

export function viewfinder(camera,scene,panel){
  const zoom=panel.querySelector('.zoom'),direction=panel.querySelector('.direction');
  const reading=panel.querySelector('.range');
  let original=60,pending=false,last='',clean=false;
  const at=new T.Vector3(),axis=new T.Vector3(),current=new T.Vector3();
  function setFov(value){
    camera.fov=value;camera.updateProjectionMatrix();
  }
  function magnify(amount){
    setFov(fieldFor(T.MathUtils.clamp(zoomFor(camera.fov)*amount,.8,5)));
  }
  return {
    get active(){return !panel.hidden},
    metadata(yaw){return zoomFor(camera.fov).toFixed(1)+'× · '+compass(yaw)},
    key(code){
      if(code==='KeyC'){
        panel.hidden=!panel.hidden;
        document.body.classList.toggle('shooting',!panel.hidden);
        document.body.classList.remove('clean');
        clean=pending=false;last='';
        if(panel.hidden)setFov(original);
        else{original=camera.fov;setFov(fieldFor(1.5))}
        return true;
      }
      if(panel.hidden)return false;
      if(code==='KeyH'){clean=!clean;document.body.classList.toggle('clean',clean)}
      else if(code==='KeyX')pending=true;
      else if(code==='Equal'||code==='NumpadAdd'||code==='ArrowUp')magnify(1.25);
      else if(code==='Minus'||code==='NumpadSubtract'||code==='ArrowDown')magnify(.8);
      else if(code==='Digit0')setFov(60);
      else return false;
      return true;
    },
    wheel(delta){
      if(panel.hidden)setFov(T.MathUtils.clamp(camera.fov+delta*.1,25,75));
      else magnify(Math.exp(-T.MathUtils.clamp(delta,-300,300)*.002));
    },
    update(yaw){
      if(panel.hidden)return;
      if(pending){
        pending=false;
        const distance=measure(scene,camera);
        last=distance===null?'Außer Reichweite':distance.toFixed(1).replace('.',',')+' m';
        at.copy(camera.position);camera.getWorldDirection(axis);
      }
      if(last&&(at.distanceToSquared(camera.position)>.01||camera.getWorldDirection(current).dot(axis)<.99998))last='';
      const az=compass(yaw),factor=zoomFor(camera.fov).toFixed(1).replace('.',',')+'×';
      if(direction.textContent!==az)direction.textContent=az;
      if(zoom.textContent!==factor)zoom.textContent=factor;
      const value=last||'X · Distanz';
      if(reading.textContent!==value)reading.textContent=value;
    }
  };
}
