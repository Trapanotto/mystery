import * as T from '../vendor/three.js';
import {createMistTexture} from './textures.js';

// A short pressure release, followed by a second one as the brakes disengage.
export function brakeState(time){
  const age=time<23?time-7:time-23;
  const strength=age<0?0:Math.exp(-age*2.9);
  return {age,brake:T.MathUtils.smoothstep(time,4,6)*(1-T.MathUtils.smoothstep(time,22.7,23.2)),
    pitch:strength*Math.sin(age*9)*.017*(time<23?1:-1)};
}

export function brakeMist(group){
  const count=36,plane=new T.PlaneGeometry(),map=createMistTexture();
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  // Preserve the renderer's fog, tone mapping and colour conversion.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
      mvPosition.xy+=mat2(instanceMatrix)*transformed.xy;
      gl_Position=projectionMatrix*mvPosition;`);
  };
  const clouds=new T.InstancedMesh(plane,material,count);
  clouds.frustumCulled=false;clouds.renderOrder=2;
  clouds.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const matrix=new T.Matrix4(),color=new T.Color();
  group.add(clouds);
  return (age,opacity)=>{
    clouds.visible=age>=0&&age<4;
    if(!clouds.visible)return;
    material.opacity=opacity*.32;
    for(let i=0;i<count;i++){
      const s=i%2?1:-1,front=(i%4<2?1:-1);
      const seed=(i*.618034)%1;
      const t=Math.max(0,age-.54*seed),f=Math.min(1,t/(2.1+seed*1.34));
      const a=i+f*(seed-.5)*3,c=Math.cos(a),b=Math.sin(a);
      const w=(.25+f*3.2)*Math.min(1,t*7)*(1-f*f);
      const x=s*(1+(.74+seed)*Math.sqrt(t))+t*.39;
      const y=.24+f*(.34+seed*.69),z=2.26*front+Math.sin(i*41)*(.2+t*.68);
      matrix.set(c*w,-b*w,0,x,b*w*.63,c*w*.63,0,y,0,0,1,z,0,0,0,1);
      clouds.setMatrixAt(i,matrix);
      color.setHex(front>0?0xedd7bc:0xaebed3).multiplyScalar(1.4-f*.55);
      clouds.setColorAt(i,color);
    }
    clouds.instanceMatrix.needsUpdate=clouds.instanceColor.needsUpdate=true;
  };
}
