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
            // The lower boards sat below the village flood line. Moisture
            // lingers along the skirting and in the softer grain.
            vec3 boardPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
            vec2 gap=roomHalf.xz-abs(boardPos.xz-roomCentre.xz);
            float trim=min(gap.x,gap.y);
            float insideFloor=bounceStrength*smoothstep(-.05,.08,trim);
            float contact=insideFloor*(1.-smoothstep(.12,.52,trim));
            float wetEdge=insideFloor*(1.-smoothstep(.15,.96,trim+.55*(roughnessFactor-.65)));
            float soak=wetEdge*(1.-smoothstep(-4.75,-4.22,boardPos.y));
            diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.64,.57),soak);
            roughnessFactor=mix(roughnessFactor,.41,soak*.73);
          `)
          .replace('#include <opaque_fragment>',`
            outgoingLight*=1.-.54*contact;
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
          // Crossfade the two wall patches rather than moving one emitter
          // across the centreline when the surface crosses the room axis.
          vec3 wallRay=vec3(roomHalf.x,1.45,0.)-fromSurface;
          float rightBounce=surfacePatch(wallRay,n,10.);
          wallRay.x-=2.*roomHalf.x;
          float sideLight=mix(rightBounce,surfacePatch(wallRay,n,10.),smoothstep(-1.,1.,rp.x));
          float aperture=roomHalf.x*.5+.3875;
          vec3 leftRay=vec3(-aperture,1.52,roomHalf.z)-fromSurface;
          vec3 rightRay=leftRay+vec3(2.*aperture,0.,0.);
          vec2 dist2=max(vec2(.002),vec2(dot(leftRay,leftRay),dot(rightRay,rightRay)));
          vec2 invDist=inversesqrt(dist2);
          vec3 leftDir=leftRay*invDist.x,rightDir=rightRay*invDist.y;
          vec2 facing=max(vec2(0.),vec2(dot(n,leftDir),dot(n,rightDir)));
          vec2 patches=(.13+.87*facing)*3.2/(3.2+dist2);
          float daylight=patches.x+patches.y;
          vec3 indirect=bounceTint*(vec3(.62,.39,.21)*floorLight+vec3(.59,.54,.47)*ceilingLight+.32*sideLight);
          indirect+=vec3(.46,.69,1.)*daylight;
          reflectedLight.indirectDiffuse+=amount*indirect*material.diffuseColor;
          vec3 reflected=reflect(-inverseTransformDirection(geometryViewDir,viewMatrix),n);
          // Both panes can appear in a polished surface, even from an
          // oblique angle. Use one broad lobe where the highlights overlap.
          float alignment=max(dot(reflected,leftDir),dot(reflected,rightDir));
          float sheen=pow(clamp(alignment,0.,1.),mix(24.,3.,roughnessFactor));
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
