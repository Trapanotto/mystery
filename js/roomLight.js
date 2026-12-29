import {lunarLighting} from './cloudDeck.js';
import * as T from '../vendor/three.js';

// Approximate diffuse interreflection using broad patches on the floor,
// ceiling and walls, plus two cold openings. Coordinates are local to
// the nearest dwelling. No extra render targets or shadow maps.
export function roomLight(scene,deck){
  const centre={value:new T.Vector3()},halfSize={value:new T.Vector3()};
  const tint={value:new T.Color()},strength={value:0},neutral=new T.Color(1,.87,.72);
  const seen=new WeakSet();
  function attach(obj){
    const m=obj.material;
    if(!m?.isMeshStandardMaterial||seen.has(m)||m.onBeforeCompile!==T.Material.prototype.onBeforeCompile)return;
    seen.add(m);
    const stained=deck&&m.userData.floodStains;
    if(stained)m.customProgramCacheKey=()=> 'flooded-masonry';
    if(m.userData.floorboards)m.customProgramCacheKey=()=> 'weathered-floor';
    m.onBeforeCompile=shader=>{
      lunarLighting(shader,deck);
      if(stained)floodStains(shader);
      if(m.userData.floorboards){
        shader.fragmentShader=shader.fragmentShader
          .replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            roughnessFactor=max(.47,roughnessFactor);
          `)
          .replace('#include <opaque_fragment>',`
            outgoingLight=outgoingLight/(1.+outgoingLight*.48);
            #include <opaque_fragment>
          `);
      }
      Object.assign(shader.uniforms,{roomCentre:centre,roomHalf:halfSize,bounceTint:tint,bounceStrength:strength});
      shader.fragmentShader=`
        uniform vec3 roomCentre,roomHalf,bounceTint;
        uniform float bounceStrength;
        float surfacePatch(vec3 ray,vec3 n,float area){
          float dist=max(.002,dot(ray,ray));
          return (.13+.87*max(0.,dot(n,ray*inversesqrt(dist))))*area/(area+dist);
        }
      `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        vec3 rp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz-roomCentre;
        vec3 margins=roomHalf-abs(rp);
        float amount=bounceStrength*smoothstep(-.15,.14,min(margins.x,min(margins.y,margins.z)));
        if(amount>.001){
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          float h=mod(rp.y+roomHalf.y,3.);
          vec3 fromSurface=vec3(rp.x,h,rp.z);
          float floorLight=surfacePatch(vec3(0.,-.12,0.)-fromSurface,n,5.);
          float ceilingLight=surfacePatch(vec3(0.,3.18,0.)-fromSurface,n,8.);
          float sideLight=surfacePatch(vec3(-sign(rp.x)*roomHalf.x,1.45,0.)-fromSurface,n,10.);
          float aperture=roomHalf.x*.5+.3875;
          vec3 windowRay=vec3(aperture*sign(rp.x),1.52,roomHalf.z)-fromSurface;
          float daylight=surfacePatch(windowRay,n,3.2)+surfacePatch(vec3(-aperture*sign(rp.x),1.52,roomHalf.z)-fromSurface,n,3.2);
          vec3 indirect=bounceTint*(vec3(.62,.39,.21)*floorLight+vec3(.59,.54,.47)*ceilingLight+.32*sideLight);
          indirect+=vec3(.46,.69,1.)*daylight;
          reflectedLight.indirectDiffuse+=amount*indirect*material.diffuseColor;
          vec3 reflected=reflect(-inverseTransformDirection(geometryViewDir,viewMatrix),n);
          float sheen=pow(max(0.,dot(reflected,normalize(windowRay))),mix(24.,3.,roughnessFactor));
          reflectedLight.indirectSpecular+=amount*material.specularColor*vec3(.48,.68,.92)*sheen*(1.-roughnessFactor);
        }
      `);
    };
  }
  scene.traverse(attach);
  function illuminate(r,color,value){
    centre.value.set(r.x,r.y+r.h/2,r.z);
    halfSize.value.set(r.w/2,r.h/2,r.d/2);
    tint.value.copy(color).lerp(neutral,.52);
    strength.value=value;
  }
  illuminate.attach=attach;
  return illuminate;
}

// A common high-water mark crosses the village at one world elevation.
// Sample the static sky noise without its animated wind offset. The plaster
// retains a chalky salt fringe above the older silt and a damp base below.
function floodStains(shader){
  shader.vertexShader='varying vec3 stainPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    stainPoint=(modelMatrix*vec4(position,1.)).xyz;
  `);
  shader.fragmentShader='varying vec3 stainPoint;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    float reach=1.-smoothstep(24.,39.,length(vViewPosition));
    if(stainPoint.y< -3.65 && reach>0.){
      vec2 wall=vec2(stainPoint.x+stainPoint.z,stainPoint.y);
      vec2 grain=texture2D(cloudTile,wall*vec2(.35,.54)).rg-.5;
      float streak=texture2D(cloudTile,wall*vec2(2.15,.24)).r-.5;
      float level=stainPoint.y+4.42+.23*grain.x+.085*streak;
      float sediment=1.-smoothstep(-.13,.045,level);
      float rise=1.-smoothstep(-.15,.29,level+.64*streak+.31*grain.x);
      float salt=(1.-smoothstep(.006,.042,abs(level-.048)))*smoothstep(-.22,.17,grain.y+streak);
      float damp=1.-smoothstep(-5.54,-4.55,stainPoint.y+.86*grain.x+.51*streak);
      vec3 stain=mix(vec3(1.),vec3(.74,.71,.61),rise);
      stain*=mix(vec3(1.),vec3(.79,.83,.72),sediment);
      stain*=mix(vec3(1.),vec3(.51,.63,.57),damp);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*stain+sqrt(diffuseColor.rgb)*vec3(.37,.34,.28)*salt,reach);
      roughnessFactor=clamp(roughnessFactor+reach*(.12*salt-.24*damp),.22,1.);
    }
  `);
}
