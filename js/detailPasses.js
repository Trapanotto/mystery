import {configureOcclusion} from './occlusion.js';
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export function detailPasses(scene,camera,width,height){
  const gtaoPass = new GTAOPass(scene, camera, width, height);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = 0.78;
  gtaoPass.updateGtaoMaterial({
    radius: 0.42,
    distanceExponent: 1.8,
    thickness: 1.0,
    scale: 1.1,
    samples: 8,
    distanceFallOff: 1.0,
    screenSpaceRadius: false,
  });
  gtaoPass.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 4,
    radiusExponent: 1,
    rings: 2,
    samples: 8,
  });
  configureOcclusion(gtaoPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.18,  // strength
    0.65, // radius
    0.74  // threshold
  );
  // Keep tiny specular peaks from flooding the blurred light buffer.
  const filter=bloomPass.materialHighPassFilter;
  filter.fragmentShader=filter.fragmentShader.replace('float v = luminance( texel.xyz );',`
    float v = luminance(texel.xyz);
    texel.rgb *= min(1.0, 4.0/max(v,.001));
  `);
  return {gtaoPass,bloomPass};
}
