import {mirrorSize} from './frameBudget.js';
import {loadModel,afterStart,compact} from './mobileAssets.js';
import * as T from '../vendor/three.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The water and submerged road sit at approximately the same elevation.
// Mirror just the aircraft into a small HDR layer for the wet surfaces.
export function aircraft(renderer,scene,camera,signal){
  const hull=new T.Group(),mirror=new T.Scene(),eye=new T.PerspectiveCamera();
  let aspect=camera.aspect;
  const target=new T.WebGLRenderTarget(...mirrorSize(aspect,compact),{type:T.HalfFloatType});
  signal.reflection.value=target.texture;
  const forward=new T.Vector3(),up=new T.Vector3(),view=new T.Frustum();
  const bounds=new T.Sphere(new T.Vector3(),7);
  const key=new T.DirectionalLight(0xb9dfff,2);
  key.position.set(-2,3,-5);
  mirror.add(new T.HemisphereLight(0xe6efff,0x8495a9,1.9),key);
  const emitters={};
  let copy;
  afterStart(()=>loadModel(new GLTFLoader(),'assets/models/Nadir.glb',({scene:model})=>{
    model.traverse(o=>{
      o.userData.skipAO=true;
      if(!o.isMesh)return;
      const mat=o.material;
      if(mat.emissive.getHex())emitters[mat.name]=mat;
      else{
        mat.envMapIntensity=1.55;
        // Cool bounce off the emitter housing onto the surrounding plates.
        mat.onBeforeCompile=s=>{
          s.uniforms.scanPower=signal.power;
          s.vertexShader='varying vec3 body;\n'+s.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nbody=position;');
          s.fragmentShader='uniform float scanPower;varying vec3 body;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
            #include <emissivemap_fragment>
            float r=length(body.xz);
            float light=exp(-abs(r-5.)*3.7)*.42+exp(-abs(r-1.)*1.8)*(.42+scanPower*1.6);
            totalEmissiveRadiance+=vec3(.2,.69,1.)*light*smoothstep(.1,1.,-body.y)*sqrt(diffuseColor.rgb);
          `);
        };
      }
    });
    hull.add(model);
    copy=model.clone();
    mirror.add(copy);
  }));
  function reflect(){
    signal.mirrorLevel.value=0;
    if(!copy||signal.visibility.value<.05)return;
    camera.updateMatrixWorld();
    const plane=-6.08;
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.position.copy(camera.position);eye.position.y=2*plane-camera.position.y;
    camera.getWorldDirection(forward);forward.y*=-1;
    up.set(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1;
    eye.up.copy(up);eye.lookAt(forward.add(eye.position));eye.updateMatrixWorld();
    const vp=signal.mirrorVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    bounds.center.copy(hull.position);
    if(!view.setFromProjectionMatrix(vp).intersectsSphere(bounds))return;
    if(aspect!==camera.aspect){
      aspect=camera.aspect;
      target.setSize(...mirrorSize(aspect,compact));
    }
    copy.position.copy(hull.position);copy.quaternion.copy(hull.quaternion);
    mirror.environment=scene.environment;
    const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    try{
      renderer.setRenderTarget(target);
      renderer.setClearAlpha(0);
      renderer.render(mirror,eye);
    }finally{
      renderer.setClearAlpha(alpha);
      renderer.setRenderTarget(previous);
    }
    signal.mirrorLevel.value=signal.visibility.value;
  }
  function illuminate(t,scan,fade){
    if(!copy)return;
    emitters.Crown.emissiveIntensity=fade*(2.2+.58*scan);
    emitters.Aperture.emissiveIntensity=fade*(2+scan*12);
    emitters.Pilot.emissiveIntensity=fade*(2.7+.53*Math.sin(t*2.2));
    reflect();
  }
  return {hull,illuminate};
}
