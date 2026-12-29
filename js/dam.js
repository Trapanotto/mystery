import {loadModel} from './mobileAssets.js';
import {lunarLighting} from './cloudDeck.js';
import * as T from '../vendor/three.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {surfaceTexture} from './surfaces.js';

export function dam(scene,red,glow,deck){
  const concrete=surfaceTexture('cracked_concrete_wall','diff');
  loadModel(new GLTFLoader(),'assets/architecture/sperre.gltf',({scene:model})=>{
    model.name='Westliche Talsperre';
    model.traverse(o=>{
      for(const [x,y,z] of o.userData.beacons||[])glow(x+.36,y,z,5,0xff2814);
      if(!o.isMesh)return;
      const m=o.material;
      if(m.name==='Warnfeuer')o.material=red;
      if(m.name==='Leitstand')m.emissiveIntensity=3.2;
      if(m.name!=='Schwergewichtsmauer')return;
      o.castShadow=o.receiveShadow=true;
      for(const tex of [m.normalMap,m.roughnessMap,m.map])tex.anisotropy=4;
      // Preserve the model's atlas for recesses. The second UV set is in
      // metres, so the detail frequency stays even across the spillways.
      m.onBeforeCompile=shader=>{
        lunarLighting(shader,deck);
        shader.uniforms.concrete={value:concrete};
        shader.fragmentShader='uniform sampler2D concrete;\n'+shader.fragmentShader
          .replace('#include <map_fragment>',`
            #include <map_fragment>
            vec3 wallPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
            vec2 detailUV=vNormalMapUv;
            vec3 stone=texture2D(concrete,detailUV).rgb;
            float runoff=texture2D(concrete,wallPos.zy*vec2(.15,.012)).g;
            float dirt=texture2D(concrete,wallPos.zy*vec2(.033,.019)).r;
            float runs=texture2D(concrete,wallPos.zy*vec2(.56,.008)).r;
            float wet=smoothstep(.16,.36,runoff*.52+runs*.48);
            float band=smoothstep(22.,25.,wallPos.y+dirt*4.+runs*1.8);
            float seam=abs(fract(wallPos.y*.38)-.5);
            float joint=smoothstep(.45,.5,seam)*(1.-smoothstep(.02,.12,fwidth(seam)));
            vec3 base=mix(vec3(.13),diffuseColor.rgb,.55);
            diffuseColor.rgb=base*(.08+stone*.34)*(.23+wet*.88+band*.48)*(1.-.46*joint)*vec3(.71,.85,1.);
            diffuseColor.rgb*=mix(vec3(.39,.32,.25),vec3(1.),smoothstep(-5.,3.,wallPos.y+dirt*3.));
          `).replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            roughnessFactor=mix(.49,.83,wet)*roughnessFactor+.13;
          `).replace('#include <emissivemap_fragment>',`
            #include <emissivemap_fragment>
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(.24,.38,.54);
          `);
      };
    });
    scene.add(model);
    for(const o of scene.children)if(o.isDirectionalLight)o.shadow.needsUpdate=true;
  });
}
