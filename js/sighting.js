import * as T from '../vendor/three.js';

// Camera-space bearings work behind the player as well as in the viewfinder.
const bearing=new T.Vector3();
export function frameTarget(camera,position){
  camera.updateMatrixWorld();
  bearing.copy(position).applyMatrix4(camera.matrixWorldInverse);
  if(bearing.z>=0)return bearing.x<0?'← Umdrehen':'Umdrehen →';
  bearing.applyMatrix4(camera.projectionMatrix);
  if(Math.abs(bearing.x)>.36)return bearing.x<0?'← Weiter links':'Weiter rechts →';
  if(Math.abs(bearing.y)>.38)return bearing.y<0?'↓ Tiefer zielen':'↑ Höher zielen';
  return '';
}

// Run only on shutter release. First hit the actual glTF, then test opaque
// geometry up to that surface, ignoring the transparent beam and weather.
export function clearShot(scene,camera,hull){
  const ray=new T.Raycaster();
  // A millimetre off the symmetry axis avoids grazing shared triangle edges.
  const direction=new T.Vector3().subVectors(hull.position,camera.position);
  direction.x+=.001;
  direction.y+=.001;
  ray.set(camera.position,direction.normalize());
  const hit=ray.intersectObject(hull,true)[0];
  if(!hit)return false;
  ray.far=hit.distance-.01;
  const obstacles=[];
  scene.traverseVisible(o=>{
    if(!o.isMesh||o.material.transparent||o.material.visible===false)return;
    obstacles.push(o);
  });
  return !ray.intersectObjects(obstacles,false).length;
}
