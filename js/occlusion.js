import {BackSide} from '../vendor/three.js';

// The colour pass has already updated shadows. The subsequent GTAO pass
// needs only opaque normals and depth, even when the torch is moving.
export function configureOcclusion(pass){
  const hidden=[];
  const renderNormals=pass.renderOverride.bind(pass);
  function filter(obj){
    const m=obj.material;
    if(obj.userData.skipAO||obj.isSprite||obj.isPoints||obj.isLine||
      (obj.isMesh&&m&&!Array.isArray(m)&&(m.transparent||m.alphaTest>0||!m.depthWrite||m.side===BackSide))){
      obj.visible=false;
      hidden.push(obj);
    }
  }
  // Three r170 normally caches visibility for every object, then traverses
  // again to restore it. Keep only the objects changed in this pass.
  pass.overrideVisibility=pass.restoreVisibility=()=>{};
  pass.renderOverride=(renderer,material,target,color,alpha)=>{
    const shadows=renderer.shadowMap,scene=pass.scene;
    const auto=shadows.autoUpdate,pending=shadows.needsUpdate;
    const previous=scene.overrideMaterial,clear=renderer.autoClear;
    try{
      shadows.autoUpdate=false;
      shadows.needsUpdate=false;
      scene.traverseVisible(filter);
      renderNormals(renderer,material,target,color,alpha);
    }finally{
      shadows.autoUpdate=auto;
      shadows.needsUpdate=pending;
      renderer.autoClear=clear;
      scene.overrideMaterial=previous;
      for(const obj of hidden)obj.visible=true;
      hidden.length=0;
    }
  };
}
