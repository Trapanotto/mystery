import * as T from '../vendor/three.js';

// Short section of the surveyed path. A single depth-tested draw, off in photos.
export function trail(scene,world){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    -.21,0,.08, 0,0,-.14, .21,0,.08, .21,0,.17, 0,0,-.045, -.21,0,.17
  ],3));
  geometry.setIndex([0,1,4,0,4,5,1,2,3,1,3,4]);
  const material=new T.MeshBasicMaterial({color:0xffdb95,transparent:true,opacity:.82,
    side:T.DoubleSide,depthWrite:false,toneMapped:false});
  material.forceSinglePass=true;
  // The eight arrows pulse continuously but only move at route boundaries.
  const phase={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.trailPhase=phase;
    shader.vertexShader='uniform float trailPhase;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
       transformed *= .8 + .2*cos(trailPhase + float(gl_InstanceID)*1.8);`);
  };
  let previousPath,previousIndex;
  const marks=new T.InstancedMesh(geometry,material,8),pose=new T.Object3D();
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  marks.frustumCulled=false;marks.visible=false;
  scene.add(marks);
  return function update(path,step,time){
    marks.visible=false;
    if(!step||step.left<.45)return;
    phase.value=((step.nearest+1)*.9-time*4)%(2*Math.PI);
    if(previousPath===path&&previousIndex===step.nearest){
      marks.visible=marks.count>0;
      return;
    }
    previousPath=path;previousIndex=step.nearest;
    marks.count=0;
    for(let i=step.nearest+1;i<path.length&&marks.count<8;i+=2){
      const p=path[i],prev=path[i-1];
      const dx=p.x-prev.x,dz=p.z-prev.z;
      // The walkable strip reaches the banister. Centre cues over the treads.
      const room=world.indoor(p.x,p.z);
      const stairs=world.onFlight(room,p.x,p.z);
      pose.position.set(stairs?room.stairX:p.x,p.y+(stairs?.29:.14),p.z);
      pose.rotation.set(Math.atan2(p.y-prev.y,Math.hypot(dx,dz)),Math.atan2(-dx,-dz),0,'YXZ');
      pose.updateMatrix();
      marks.setMatrixAt(marks.count++,pose.matrix);
    }
    marks.instanceMatrix.needsUpdate=true;
    marks.visible=marks.count>0;
  };
}
