import * as T from '../vendor/three.js';

const level=-6.13;
const lake=new T.Box3(new T.Vector3(-40,level,-100),new T.Vector3(40,level,-16));

// Mirror the eye and its viewing axes about the water. Move the near
// plane to the surface so underwater terrain cannot hide the far bank.
export function reflectedCamera(source,eye){
  source.updateMatrixWorld();
  eye.position.copy(source.position);
  eye.position.y=2*level-eye.position.y;
  const forward=source.getWorldDirection(new T.Vector3());
  forward.y*=-1;
  eye.up.set(0,1,0).applyQuaternion(source.quaternion);
  eye.up.y*=-1;
  eye.lookAt(forward.add(eye.position));
  eye.updateMatrixWorld();
  eye.projectionMatrix.copy(source.projectionMatrix);
  const plane=new T.Plane(new T.Vector3(0,1,0),-level-.012).applyMatrix4(eye.matrixWorldInverse);
  const clip=new T.Vector4(...plane.normal,plane.constant);
  const corner=new T.Vector4(Math.sign(clip.x),Math.sign(clip.y),1,1)
    .applyMatrix4(source.projectionMatrixInverse);
  const divisor=clip.dot(corner);
  if(divisor<=.0001)return false;
  clip.multiplyScalar(2/divisor);
  const e=eye.projectionMatrix.elements;
  e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  return true;
}

export function lakeMirror(surface,sky){
  const uniforms={lakeMap:{value:null},lakeVP:{value:new T.Matrix4()},lakeMix:{value:0}};
  const eye=new T.PerspectiveCamera(),view=new T.Frustum(),vp=new T.Matrix4();
  let target,last=-Infinity;
  return {
    uniforms,
    render(renderer,scene,camera,t,enabled){
      uniforms.lakeMix.value=0;
      if(!enabled){
        target?.dispose();target=null;
        uniforms.lakeMap.value=null;last=-Infinity;
        return;
      }
      // The crest hides the water from the station approach.
      if(camera.position.z>14||camera.position.y<=level+.06||!surface.visible)return;
      camera.updateMatrixWorld();
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      if(!view.setFromProjectionMatrix(vp).intersectsBox(lake))return;
      const width=Math.min(1280,Math.ceil(renderer.domElement.width*.5));
      const height=Math.min(960,Math.ceil(renderer.domElement.height*.5));
      if(target&&target.width===width&&target.height===height&&t-last<1/30){
        uniforms.lakeMix.value=1;
        return;
      }
      if(!reflectedCamera(camera,eye))return;
      target??=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType});
      target.setSize(width,height);
      const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap;
      const auto=shadows.autoUpdate,pending=shadows.needsUpdate,y=sky.position.y;
      // Water samples this target in the main pass only. Reuse the cached
      // shadow maps and preserve the main camera's shadow update request.
      try{
        shadows.autoUpdate=shadows.needsUpdate=false;
        sky.position.y=eye.position.y;
        surface.visible=false;
        renderer.setRenderTarget(target);
        renderer.render(scene,eye);
        uniforms.lakeMap.value=target.texture;
        uniforms.lakeVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
        uniforms.lakeMix.value=1;
        last=t;
      }finally{
        renderer.setRenderTarget(previous);
        surface.visible=true;
        sky.position.y=y;
        shadows.autoUpdate=auto;
        shadows.needsUpdate=pending;
      }
    }
  };
}
