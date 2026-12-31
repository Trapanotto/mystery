import {lakeMirror} from './lakeMirror.js';
import {compact,afterStart,stream} from './mobileAssets.js';
import {asphalt,groundGrid,finishGroundNormals,vergeSurface,vergeFinish} from './asphalt.js';
import {cloudTexture,deckShader,skyDome,lunarLighting} from './cloudDeck.js';
import {canopyShade} from './forest.js';
import {valleyPars,valleyUniforms} from './valley.js';
import {groundMist,valleyMist} from './wind.js';
import {roadRain,roadInputs,roadReflections} from './roadLight.js';
import {surface} from './surfaces.js';
import * as T from '../vendor/three.js';
import {sharedMist} from './textures.js';

export const roadX=z=>4.8*Math.sin(Math.max(0,16-z)*.09)*T.MathUtils.smoothstep(16-z,0,20);
export function ground(x,z){
  const side=T.MathUtils.smoothstep(Math.abs(x-roadX(z)),3.3,13);
  const slope=T.MathUtils.smoothstep(z,-24,15);
  const hills=Math.max(0,Math.abs(x)-40,-z-100,z-35);
  // Abutments beyond the walkable boundary join the crest to the valley.
  const rock=1+.07*Math.sin(x*.51+z*.23)+.038*Math.sin(z*.72-x*.42);
  const ridge=T.MathUtils.smoothstep(-x,16,54)*T.MathUtils.smoothstep(-z,103,149)*46
    +T.MathUtils.smoothstep(-x,30,54)*T.MathUtils.smoothstep(z,-18,28)*47
    +T.MathUtils.smoothstep(-x,33,46)*11;
  const shoulder=T.MathUtils.smoothstep(-x,4,21)*T.MathUtils.smoothstep(z,-10,17);
  return (ridge+shoulder*7.4)*rock-6+6*slope+side*(1-T.MathUtils.smoothstep(z,5,14))*
    (.32*Math.sin(x*.38+z*.12)+.16*Math.sin(z*.67)+.09*Math.sin(x*2+z))+
    hills*(.115+.03*Math.sin(x*.25+z*.18)+.024*Math.sin(z*1.3+x));
}
export function randomSource(){
  let seed=4417;
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
export function slopeRocks(){
  const rand=randomSource();
  return Array.from({length:112},()=>{
    const z=28-rand()*46,x=-4.45-rand()**2*19;
    const r=.22+rand()**2*Math.min(2.7,(-x-4)*.34);
    return {x,z,r,angle:rand()*6};
  }).filter(({x,z,r})=>Math.abs(x-roadX(z))>3.5+r*1.3);
}
export function basinGeometry(sites){
  // Keep the original metre grid under the player, extending the outer
  // twelve rings over the distant slopes.
  const stride=105,geo=groundGrid(stride-1,160);
  const tint=randomSource(),occlusion=canopyShade(sites);
  const {position:p,uv}=geo.attributes;
  const colors=new T.Uint16BufferAttribute(p.count*3,3,true);
  const mud=new T.Color(0xa9a29d),rock=new T.Color(0x787778),c=new T.Color();
  for(let i=0;i<p.count;i++){
    const u=i%stride-52,v=Math.floor(i/stride)-112;
    const x=u+Math.sign(u)*Math.max(0,Math.abs(u)-40)*4;
    const z=v+Math.max(0,v-36)*3.6-Math.max(0,-100-v)*3.25;
    p.setXYZ(i,x,ground(x,z),z);uv.setXY(i,x/5,(z+Math.max(0,p.getY(i))*.57)/5);
    c.copy(mud).multiplyScalar(.79+tint()*.16+.14*Math.sin(x+z*.4));
    c.lerp(rock,T.MathUtils.smoothstep(p.getY(i),0,7));
    c.multiplyScalar(occlusion(x,z));
    colors.setXYZ(i,c.r,c.g,c.b);
  }
  geo.setAttribute('color',colors);finishGroundNormals(geo);
  return geo;
}

export function terrain(scene,indoor,signal,sites){
  const loader=new T.TextureLoader();
  const panorama=loader.load('assets/mobile/alps.jpg');
  if(!compact)afterStart(()=>stream('image',async()=>{
    const image=await new T.ImageLoader().loadAsync('assets/alps.jpg');
    await stream(null,()=>{
      panorama.dispose();
      panorama.source=new T.Source(image);
      panorama.needsUpdate=true;
    });
  },()=>30).catch(error=>console.warn('Kleines Panorama bleibt aktiv',error)));
  panorama.colorSpace=T.SRGBColorSpace;
  panorama.wrapS=T.MirroredRepeatWrapping;
  const deck={cloudTile:{value:cloudTexture(randomSource())},front:signal.valleyFront,
    strike:signal.strike,flash:signal.flash};
  signal.deck=deck;
  const sky=skyDome(panorama,deck);
  scene.add(sky);
  const geo=basinGeometry(sites);
  const bed=new T.Mesh(geo,new T.MeshStandardMaterial({...surface('dry_mud_field_001'),normalScale:new T.Vector2(.74,.74),vertexColors:true}));
  const grit=surface('brown_mud_rocks_01');
  bed.material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,deck,valleyUniforms(signal),{valley:{value:panorama},gritColor:{value:grit.map},gritNormal:{value:grit.normalMap},gritRough:{value:grit.roughnessMap}});
    s.fragmentShader=deckShader+valleyPars+'uniform sampler2D gritColor,gritNormal,gritRough,valley;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec3 bankPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec2 gravelUV=mat2(.88,.46,-.46,.88)*vMapUv*1.56;
        float damp=texture2D(roughnessMap,vMapUv*.28).r;
        float waterline=1.-smoothstep(-6.14,-5.78,bankPos.y+.13*(damp-.5));
        float stones=smoothstep(.26,.74,texture2D(gritRough,vMapUv*.31).g+.26*(damp-.65));
        diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(gritColor,gravelUV).rgb*vColor.rgb,stones);
        diffuseColor.rgb*=vec3(.67,.76,.83)*(.39+.67*damp)*(1.-.54*waterline);
        float soilRough=mix(roughnessFactor,texture2D(gritRough,gravelUV).g,stones);
        roughnessFactor=mix(max(.59,soilRough),.16,waterline*.87);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 grain=texture2D(gritNormal,gravelUV).xyz*2.-1.;
        grain.xy=mat2(.88,-.46,.46,.88)*grain.xy*.78;
        normal=normalize(mix(normal,tbn*grain,stones));
        normal=normalize(mix(normal,nonPerturbedNormal,waterline*.42));
      `).replace('#include <opaque_fragment>',`
        if(bankPos.y< -5.98){
          // A shallow film follows the mud texture beyond the flat water mesh.
          float edgeNoise=texture2D(gritRough,gravelUV*.52).r;
          float coverage=1.-smoothstep(-6.126,-6.10+.11*edgeNoise,bankPos.y);
          vec3 eye=normalize(vViewPosition);
          vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
          vec3 filmNormal=normalize(mix(up,normal,.065));
          vec3 ray=inverseTransformDirection(reflect(-eye,filmNormal),viewMatrix);
          vec2 skyUV=valleyUV(ray);
          vec3 skyFilm=cloudDeck(texture2D(valley,skyUV).rgb,ray,bankPos,flash,strike);
          float reflection=.24+.62*pow(1.-abs(dot(filmNormal,eye)),3.);
          vec3 film=mix(vec3(.013,.021,.027),skyFilm*.39,reflection);
          outgoingLight=mix(outgoingLight,film,coverage);
        }
        #include <opaque_fragment>
      `).replace('#include <fog_fragment>',`
        gl_FragColor.rgb=valleyAir(gl_FragColor.rgb,bankPos,length(vViewPosition),valleyFront.x,valleyFront.y,valleyFlash);
      `);
  };
  bed.receiveShadow=true;scene.add(bed);
  const road=asphalt(roadX,ground);
  const wet=new T.MeshStandardMaterial({...surface('worn_asphalt'),normalScale:new T.Vector2(.21,.21)});
  wet.onBeforeCompile=s=>{
    Object.assign(s.uniforms,signal.road.uniforms,{bankColor:{value:grit.map},bankNormal:{value:grit.normalMap},bankRough:{value:grit.roughnessMap}});
    s.fragmentShader='uniform sampler2D bankColor,bankNormal,bankRough;\n'+roadInputs+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      vec2 wetUV=vMapUv*vec2(2.7,5.8);
      float patchiness=1.-texture2D(roughnessMap,vMapUv*.36).g+
        .067*sin(wetUV.x*2.6+sin(wetUV.y*3.))+.045*cos(wetUV.y*2.2+sin(wetUV.x*5.));
      float water=smoothstep(.025,.185,patchiness);
      float roughnessFactor=mix(.51,.081,water)*texture2D(roughnessMap,vRoughnessMapUv).g+.055;
      vec2 gravel=texture2D(roughnessMap,vMapUv*1.8).rg;
      ${vergeSurface}
      // Worn paint survives on the aggregate between cracks. Filter the
      // narrow edges by pixel width so they remain stable down the hill.
      float paintEdge=abs(vMapUv.x)+.009*(.65-gravel.x);
      float feather=max(.0015,.5*fwidth(vMapUv.x));
      float stripe=(1.-smoothstep(.015-feather,.015+feather,paintEdge))*
        smoothstep(.45,.74,gravel.x)*smoothstep(.32,.67,gravel.y+.09*sin(along*2.3));
      float fault=abs(sin(wetUV.y*1.6+sin(wetUV.x*4.+wetUV.y*.67)+
        .29*sin(wetUV.x*14.+wetUV.y)+.29*gravel.x));
      float crack=(1.-smoothstep(.016,.054+fwidth(fault),fault))*
        smoothstep(.01,.48,abs(vMapUv.x))*(1.-smoothstep(.08,.4,fwidth(fault)));
      diffuseColor.rgb*=1.-crack*.89;
      roughnessFactor+=crack*.13;
      float paint=stripe*smoothstep(.028,.09,diffuseColor.r)*(1.-crack);
      diffuseColor.rgb+=paint*vec3(.49,.44,.35);
      roughnessFactor+=paint*.075*(1.-water);
      diffuseColor.rgb*=mix(.82,.47,water);
      ${vergeFinish}
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,nonPerturbedNormal,.64*water));
      normal=normalize(mix(normal,tbn*gritN,verge));
      ${roadRain}
    `).replace('#include <opaque_fragment>',`
      float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      outgoingLight+=vec3(.16,.26,.38)*grazing*(.09+.54*water)*(1.-verge);
      // Reflect the actual strip light on the flat station approach. Intersect
      // the perturbed reflection ray with the fixture plane, without another scene pass.
      ${roadReflections}
      if(worldPos.z>16. && worldPos.z<36.){
        vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float travel=(3.16-worldPos.y)/max(.025,ray.y);
        vec2 hit=worldPos.xz+travel*ray.xz-vec2(4.62,20.46);
        hit.x=max(0.,abs(hit.x)-1.);
        float blur=.11+travel*roughnessFactor*.32;
        float reflected=exp(-dot(hit,hit)/(blur*blur))*(.12+1.24*water);
        outgoingLight+=vec3(1.,.44,.105)*reflected*smoothstep(.03,.28,ray.y);
      }
      #include <opaque_fragment>`);
  };
  const pavement=new T.Mesh(road,wet);pavement.receiveShadow=true;scene.add(pavement);
  const water=new T.Mesh(new T.PlaneGeometry(80,84).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({color:0x1e2629,roughness:.24,envMapIntensity:.18}));
  const mirror=signal.lake=lakeMirror(water,sky);
  const rainTime={value:0};
  water.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,deck,mirror.uniforms);
    shader.uniforms.rainTime=rainTime;
    shader.uniforms.valley={value:panorama};
    shader.fragmentShader=deckShader+'uniform float rainTime,lakeMix; uniform mat4 lakeVP; uniform sampler2D valley,lakeMap;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 poolPosition=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec2 tile=poolPosition.xz*2.3;
        // Wind streaks travel with the weather front. Mipmaps retain
        // the broader reflections when individual drops are subpixel.
        vec2 drift=vec2(front.x,.24*front.x);
        vec2 swell=texture2D(cloudTile,(poolPosition.xz-drift*.21)*vec2(.13,.042)).rg-.5;
        vec2 slope=swell*vec2(.14,.068)*(.6+.65*front.y);
        vec2 footprint=fwidth(tile);
        float span=max(footprint.x,footprint.y);
        if(span<.38){
          slope+=.012*sin(tile.yx*4.+rainTime*2.)*(1.-smoothstep(.12,.38,span));
          slope+=.008*sin(tile*12.-rainTime)*(1.-smoothstep(.05,.2,span));
        }
        if(span<.08){
          float seed=fract(sin(dot(floor(tile),vec2(12.37,53.1)))*8432.);
          vec2 delta=fract(tile)-.5+vec2(seed-.5,fract(seed*7.)-.5)*.22;
          float age=fract(rainTime*1.56+seed*9.);
          float radius=length(delta)-age*.38;
          float wave=sin(radius*94.)*exp(-380.*radius*radius)*(1.-age);
          slope+=delta*wave*(.28+.32*front.y)*(1.-smoothstep(.018,.08,span));
        }
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
      `).replace('#include <opaque_fragment>',`
        vec3 reflectedRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 lookup=valleyUV(reflectedRay);
        vec3 distant=cloudDeck(texture2D(valley,lookup).rgb,reflectedRay,poolPosition,flash,strike);
        float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        vec3 horizon=distant*.39;
        if(lakeMix>0.){
          vec4 projected=lakeVP*vec4(poolPosition,1.);
          vec2 st=projected.xy/max(.001,projected.w)*.5+.5;
          st+=slope*vec2(.14,.29);
          vec2 edge=min(st,1.-st);
          float blend=smoothstep(.0,.045,min(edge.x,edge.y));
          vec3 mirrorColor=texture2D(lakeMap,st).rgb;
          horizon=mix(horizon,mirrorColor*.72,blend*lakeMix);
        }
        outgoingLight=mix(outgoingLight,horizon,.24+.62*fresnel);
        #include <opaque_fragment>`);
  };
  water.receiveShadow=true;
  water.position.set(0,-6.13,-58);scene.add(water);
  // Project the isolated hull layer onto wet surfaces, scattering its highlights
  // along the rain ripples and broadening them on rougher surfaces.
  function reflectFlight(material,position,wetness){
    const compile=material.onBeforeCompile;
    material.customProgramCacheKey=()=> 'flight-'+position;
    material.onBeforeCompile=shader=>{
      compile(shader);
      lunarLighting(shader,deck,material===wet);
      Object.assign(shader.uniforms,{strike:signal.strike,flash:signal.flash,craftPosition:signal.position,scanPower:signal.power,mirrorLevel:signal.mirrorLevel,mirrorVP:signal.mirrorVP,hullMap:signal.reflection});
      shader.fragmentShader='uniform vec3 craftPosition,strike; uniform float flash,scanPower,mirrorLevel; uniform sampler2D hullMap; uniform mat4 mirrorVP;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',`
          if(flash>0.){
            vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            vec3 toBolt=strike-${position};
            float cosine=max(0.,dot(normalize(ray.xz),normalize(toBolt.xz)));
            float streak=pow(cosine,mix(220.,24.,roughnessFactor));
            float vertical=1.-smoothstep(.28,.78,abs(ray.y-.17));
            outgoingLight+=flash*vec3(.36,.54,.86)*(${wetness})*vertical*(.15+1.45*streak);
          }
          if(scanPower>0.){
            vec3 delta=craftPosition-${position};
            float falloff=length(delta.xz)/max(1.,.78+.249*(delta.y-1.6));
            outgoingLight+=vec3(.028,.095,.15)*scanPower*exp(-falloff*falloff*2.5);
          }
          if(mirrorLevel>0.){
            vec4 projection=mirrorVP*vec4(${position},1.);
            vec2 uv=projection.xy/max(.01,projection.w)*.5+.5;
            vec3 waveNormal=inverseTransformDirection(normal,viewMatrix);
            float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
            uv+=waveNormal.xz*vec2(.049,.105)*(.4+grazing);
            float border=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
            float blur=.002+.018*roughnessFactor;
            vec2 across=vec2(blur*.56,0.),along=vec2(0.,blur*1.6);
            vec4 mirror=texture2D(hullMap,uv)*.34+
              .165*(texture2D(hullMap,uv+across)+texture2D(hullMap,uv-across)
                   +texture2D(hullMap,uv+along)+texture2D(hullMap,uv-along));
            float weight=mirrorLevel*smoothstep(0.,.045,border)*(${wetness})*(.32+.61*pow(grazing,3.));
            outgoingLight=outgoingLight*(1.-mirror.a*weight)+mirror.rgb*weight;
          }
          #include <opaque_fragment>`);
    };
  }
  reflectFlight(bed.material,'bankPos','.05+.77*waterline');
  reflectFlight(wet,'worldPos','.13+.76*water');
  reflectFlight(water.material,'poolPosition','.93');
  const mist=sharedMist();
  const valleyFog=valleyMist(scene,mist,signal,randomSource());
  const fogBank=groundMist(scene,deck.cloudTile.value,signal,randomSource(),roadX,ground);
  return (t,player,weather)=>{
    rainTime.value=t;
    signal.road.rain(t,weather?.shower??.6);
    sky.position.y=player.y;sky.position.x=player.x;sky.position.z=player.z;
    const outdoors=!indoor(player.x,player.z);
    fogBank(t,weather,outdoors);
    valleyFog(t,weather,outdoors);
  };
}
