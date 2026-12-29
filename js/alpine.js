import {lunarLighting} from './cloudDeck.js';
import {valleyAir} from './valley.js';
import * as T from '../vendor/three.js';

// The cliffs share their glTF material. Anchor the smaller geology to
// metres in the valley so repeated patches acquire different layers and seams.
export function alpineMaterial(mat,grit,signal){
  const weather={value:new T.Vector2()};
  mat.color.setHex(0xa3afb9);
  mat.customProgramCacheKey=()=> 'alpine-ledge';
  mat.onBeforeCompile=shader=>{
    lunarLighting(shader,signal.deck);
    Object.assign(shader.uniforms,{
      talusMap:{value:grit.map},talusNormal:{value:grit.normalMap},
      talusRough:{value:grit.roughnessMap},alpineWeather:weather,
      ridgeFlash:signal.flash
    });
    shader.fragmentShader=`
      ${valleyAir}
      uniform sampler2D talusMap,talusNormal,talusRough;
      uniform vec2 alpineWeather;
      uniform float ridgeFlash;
    `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 cliff=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 face=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
      vec3 rockN=inverseTransformDirection(normal,viewMatrix);
      vec3 blend=face*face;
      blend*=blend;
      blend/=max(.001,blend.x+blend.y+blend.z);
      vec3 detail=cliff*.127;
      vec2 nx=texture2D(talusNormal,detail.zy).rg*2.-1.;
      vec2 ny=texture2D(talusNormal,detail.xz).rg*2.-1.;
      vec2 nz=texture2D(talusNormal,detail.xy).rg*2.-1.;
      vec3 grain=vec3(0.,nx.yx)*blend.x+vec3(ny.x,0.,ny.y)*blend.y+vec3(nz,0.)*blend.z;
      grain-=dot(grain,face)*face;
      vec2 strata=vec2(cliff.x*.79+cliff.z*.61,cliff.y);
      float seam=texture2D(talusRough,strata*vec2(.032,.104)).r;
      float runoff=texture2D(talusRough,strata*vec2(.162,.016)).r;
      float layer=cliff.y+.14*cliff.x-.09*cliff.z+1.36*sin(strata.x*.096)+1.5*(seam-.5);
      float fissure=abs(fract(layer*.31)-.5);
      float edge=fwidth(layer)*.31;
      float vein=(1.-smoothstep(.02,.065+edge,fissure))*(1.-smoothstep(.06,.26,edge));
      float shelf=smoothstep(.18,.79,mix(face.y,rockN.y,.4)+grain.y*.22);
      float ice=smoothstep(24.,44.,cliff.y+15.*(seam-.56)+4.*sin(strata.x*.13))*shelf;
      float wet=smoothstep(.32,.76,runoff)*(1.-shelf)*(.38+.56*alpineWeather.y);
      vec3 scree=texture2D(talusMap,detail.xz*.81).rgb;
      float flecks=dot(scree,vec3(.33));
      diffuseColor.rgb*=vec3(.92,.97,1.04)*(.87+.36*seam)*(1.-.31*wet);
      diffuseColor.rgb=mix(diffuseColor.rgb,scree*vec3(.59,.68,.74),.43*shelf);
      diffuseColor.rgb*=1.-vein*.34;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.57,.69)*(.73+flecks),ice*.82);
      roughnessFactor=mix(clamp(roughnessFactor-.37*wet,.29,.94),.81,ice);
      normal=normalize(normal+mat3(viewMatrix)*grain*.54);
      normal=normalize(mix(normal,nonPerturbedNormal,ice*.48));
    `).replace('#include <opaque_fragment>',`
      // Narrow clouds cross the mountains at constant altitude. Drift is the
      // integrated wind, so pausing and changing gusts never shift the phase.
      float travel=strata.x-alpineWeather.x*.51;
      float altitude=cliff.y-14.-3.4*sin(travel*.074)-1.5*cos(travel*.142);
      float band=1.-smoothstep(1.,8.,abs(altitude));
      float vapour=texture2D(talusRough,vec2(travel*.013,cliff.y*.044)).r;
      float density=band*smoothstep(.29,.88,vapour)*(.12+.22*alpineWeather.y);
      outgoingLight+=vec3(.028,.043,.067)*ice*(.8+ridgeFlash);
      outgoingLight=mix(outgoingLight,vec3(.105,.167,.218)*(1.+ridgeFlash*.8),density);
      #include <opaque_fragment>
    `).replace('#include <fog_fragment>',`
      gl_FragColor.rgb=valleyAir(gl_FragColor.rgb,cliff,length(vViewPosition),alpineWeather.x,alpineWeather.y,ridgeFlash);
    `);
  };
  return front=>weather.value.set(front?.drift??0,front?.shower??.6);
}

// Roll the cut sides of the scan down into neighbouring ridges before
// sampling tree positions. Identical seam vertices share the displacement.
export function shapeRidge(geometry){
  const {position,normal}=geometry.attributes;
  const n=new T.Vector3();
  function profile(x,z){
    const shoulder=T.MathUtils.smoothstep(Math.abs(x),.21,.49);
    return .045*Math.sin(x*21+z*5)+.023*Math.sin(z*28-x*11)-.19*shoulder;
  }
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    if(y<=.44)continue;
    const a=(y-.44)/.56,k=a*a,d=.0001;
    const offset=profile(x,z);
    const dx=(profile(x+d,z)-profile(x-d,z))/(2*d);
    const dz=(profile(x,z+d)-profile(x,z-d))/(2*d);
    position.setY(i,y+offset*k);
    n.fromBufferAttribute(normal,i);
    n.y/=1+2*a*offset/.56;
    n.x-=k*dx*n.y;n.z-=k*dz*n.y;
    n.normalize();normal.setXYZ(i,n.x,n.y,n.z);
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
}
