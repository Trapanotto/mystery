import {leanRange} from './verge.js';
import * as T from '../vendor/three.js';

// Bend normalized assets in world wind direction, including randomly rotated
// and non-uniformly scaled instances. Roots stay fixed. The depth pass shares
// the exact offset so the flashlight shadow follows the animated branches.
export function windField(){
  const lean={value:false},front={value:new T.Vector4()},walker={value:new T.Vector3()};
  function attach(batch,height,grass){
    const mat=batch.material;
    const bend=`
      #include <begin_vertex>
      float h=clamp(position.y*windInvHeight,0.,1.);
      vec3 foot=instanceMatrix[3].xyz;
      float phase=foot.x*.65+foot.z*.26-windFront.y*.83;
      float gust=.49+.29*sin(phase)+.22*sin(phase*.52-windFront.x*1.34);
      float force=(.2+.8*windFront.z)*(.29+.71*gust);
      float tip=h*h;
      float flutter=sin(dot(position.xz,vec2(19.,7.))+phase+windFront.x*${grass?'5.1':'2.7'});
      float size=length(instanceMatrix[1].xyz);
      vec2 sway=vec2(windFront.w,.43)*force*tip*size*${grass?'.059':'.009'};
      sway+=vec2(.36,1.)*flutter*force*h*size*${grass?'.034':'.004'};
      ${grass?`
        float patchTone=.5+.27*sin(foot.z*1.7+foot.x*.92)+.23*cos(foot.x*3.9-foot.z*.56);
        float dry=smoothstep(-5.9,-1.,foot.y)*.25+.75*patchTone;
        grassTint=mix(vec3(.48,.79,.65),vec3(1.,.93,.64),dry)*mix(.35,1.24,smoothstep(.0,.61,h));
        transformed.x+=tip*.12*sin(foot.z*8.7+foot.x);
        vec2 away=foot.xz-windWalker.xz;
        float brush=(1.-smoothstep(.08,.71,length(away)))*(1.-smoothstep(1.8,2.45,abs(windWalker.y-foot.y)));
        sway+=away*brush*h*.65;
        transformed.y-=brush*h*.09;
      `:''}
      vec2 axisX=instanceMatrix[0].xz,axisZ=instanceMatrix[2].xz;
      transformed.x+=dot(sway,axisX)/dot(axisX,axisX);
      transformed.z+=dot(sway,axisZ)/dot(axisZ,axisZ);
      transformed.y-=dot(sway,sway)/max(.001,2.*size*size*h);
      ${grass?`
        float limit=min(14.,7.+size*11.);
        if(leanVerge)limit=max(7.,limit*.74);
        transformed*=1.-smoothstep(limit-(leanVerge?2.9:3.7),limit-.88,length(away));
      `:''}
    `;
    const inv={value:1/Math.max(.001,height)};
    function patch(m){
      m.customProgramCacheKey=()=>grass?'wind-grass':'wind-fir';
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{leanVerge:lean,windFront:front,windWalker:walker,windInvHeight:inv});
        shader.vertexShader='uniform bool leanVerge; uniform vec4 windFront; uniform vec3 windWalker; uniform float windInvHeight;\n'+
          shader.vertexShader.replace('#include <begin_vertex>',bend);
        if(grass){
          shader.vertexShader='varying vec3 grassTint;\n'+shader.vertexShader;
          if(shader.fragmentShader)shader.fragmentShader='varying vec3 grassTint;\n'+shader.fragmentShader
            .replace('#include <color_fragment>',`
              #include <color_fragment>
              diffuseColor.rgb*=grassTint;
            `).replace('#include <emissivemap_fragment>',`
              #include <emissivemap_fragment>
              totalEmissiveRadiance*=grassTint;
              roughnessFactor=max(.34,roughnessFactor*.79);
            `);
        }
      };
    }
    patch(mat);
    if(batch.castShadow){
      batch.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,
        map:mat.map,alphaMap:mat.alphaMap,alphaTest:mat.alphaTest,side:mat.side});
      patch(batch.customDepthMaterial);
    }
  }
  function attachDebris(batch,range){
    const mat=batch.material;
    mat.customProgramCacheKey=()=> 'shore-debris';
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{leanVerge:lean,windWalker:walker,debrisRange:{value:leanRange(range)}});
      shader.vertexShader='uniform bool leanVerge; uniform vec3 windWalker; uniform float debrisRange;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          if(leanVerge){
            float d=distance(instanceMatrix[3].xz,windWalker.xz);
            transformed*=1.-smoothstep(debrisRange-2.6,debrisRange-.88,d);
          }
        `);
    };
  }
  return {attach,attachDebris,update(t,weather,player){
    lean.value=!!weather?.lean;
    front.value.set(t,weather?.drift??0,weather?.gust??0,weather?.wind??0);
    walker.value.copy(player);
  }};
}

// Low banks travel across the road with the rain. Each instance is a fixed
// strip of terrain. Wrapped positions fade out before returning upwind.
export function groundMist(scene,cloudTile,signal,random,roadX,ground){
  const uniforms={veil:{value:cloudTile},front:{value:new T.Vector4()},
    coach:signal.road.uniforms.coachOrigin,axis:signal.road.uniforms.coachAxis,
    beam:signal.power,craft:signal.position,flash:signal.flash};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform vec4 front,coach;
      uniform vec2 axis;
      uniform vec3 craft;
      uniform float beam,flash;
      varying vec2 st,flow;
      varying vec4 shade;
      void main(){
        vec3 origin=instanceMatrix[3].xyz;
        float seed=fract(origin.z*13.49);
        float phase=fract(seed+front.y*(.021+seed*.015));
        vec3 p=origin;
        p.x+=phase*19.-9.5;
        p.y+=.08*sin(front.x*.71+origin.z)+.08*front.z;
        vec4 view=viewMatrix*vec4(p,1.);
        float d=length(view.xyz);
        float fade=smoothstep(1.5,5.,d)*(1.-smoothstep(19.,32.,d))*
          smoothstep(0.,.2,phase)*(1.-smoothstep(.8,1.,phase));
        // Entire bank is outside the depth range or between wraps.
        if(fade<=0.||view.z>=0.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        float light=0.;
        if(coach.w>0.){
          vec2 delta=p.xz-coach.xz;
          float along=dot(delta,axis)-3.6;
          float across=dot(delta,vec2(axis.y,-axis.x));
          light=coach.w*exp(-.31*across*across)*smoothstep(-1.,1.,along)*(1.-smoothstep(2.,10.,along));
        }
        float scan=beam*(1.-smoothstep(1.,max(2.,(craft.y-p.y)*.28),length(craft.xz-p.xz)));
        vec3 color=vec3(.37,.53,.67)+light*vec3(1.8,.81,.22)+scan*vec3(.29,1.,1.6)+flash*.54;
        shade=vec4(color,fade*(.095+.142*front.w+.13*light));
        view.xy+=position.xy*vec2(5.+5.*seed,.64+.69*seed+front.z*.35);
        st=uv*2.-1.;
        // Each bank samples a different slice of the existing sky noise.
        // Faster flow at the top pulls the crest into downwind wisps.
        flow=uv*vec2(.91,.36)+vec2(seed,origin.z*.37);
        flow-=vec2(front.y*.013+phase*uv.y*.27,front.x*.012);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform sampler2D veil;varying vec2 st,flow;varying vec4 shade;
      void main(){
        vec2 eddy=texture2D(veil,flow).rg-.5;
        float fine=texture2D(veil,flow*2.67+eddy*.13).r-.5;
        float cloud=smoothstep(-.16,.2,eddy.x+.42*fine);
        vec2 q=st+vec2(0.,eddy.x*.54)*(1.-st.y*st.y);
        float envelope=max(0.,1.-dot(q,q));
        float density=envelope*envelope*(.13+.82*cloud);
        gl_FragColor=vec4(shade.rgb*(1.+.28*eddy.y),density*shade.a);
      }`
  });
  const count=62;
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,count);
  const pose=new T.Matrix4();
  for(let i=0;i<count;i++){
    const z=11-(i+random())*1.18,x=roadX(z);
    mesh.setMatrixAt(i,pose.makeTranslation(x,ground(x,z)+.18+.41*random(),z));
  }
  mesh.frustumCulled=false;mesh.name='Bodennebel';scene.add(mesh);
  return (t,weather,visible)=>{
    mesh.visible=visible&&!!weather?.groundMist;
    if(mesh.visible)uniforms.front.value.set(t,weather.drift,weather.gust,weather.shower);
  };
}

// One static quad batch for the distant mist. Place the billboards in view
// space so camera pitch, fog and perspective match the original sprites.
export function valleyMist(scene,map,signal,random){
  const state={value:new T.Vector3()};
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{mistState:state,mistFlash:signal.flash});
    shader.vertexShader='uniform vec3 mistState; uniform float mistFlash; varying float density;\n'+
      shader.vertexShader.replace('#include <project_vertex>',`
        float i=float(gl_InstanceID);
        float high=step(44.,i);
        vec3 p=instanceMatrix[3].xyz;
        p.x+=sin(mistState.y*.024+i*.7)*mix(9.,2.,high);
        p.y+=.42*sin(mistState.x*.13+i);
        vec4 mvPosition=viewMatrix*vec4(p,1.);
        float d=length(mvPosition.xyz);
        density=(.7+.52*mistState.z)*mix(.16,.42,high)*smoothstep(8.,30.,d);
        vColor.rgb*=1.+mistFlash*.68;
        float a=.04*sin(mistState.x*.2+i);
        vec2 size=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        mvPosition.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*size);
        gl_Position=projectionMatrix*mvPosition;
        if(density<=0.||mvPosition.z>=0.)gl_Position=vec4(2.,2.,2.,1.);
      `);
    shader.fragmentShader='varying float density;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.a*=density;
    `);
  };
  const batch=new T.InstancedMesh(new T.PlaneGeometry(),material,48);
  const pose=new T.Matrix4(),low=new T.Color(0x91a9be),high=new T.Color(0x9cb7cb);
  let i=0;
  function place(x,y,z,w,h,color){
    batch.setMatrixAt(i,pose.makeScale(w,h,1).setPosition(x,y,z));
    batch.setColorAt(i++,color);
  }
  for(let k=0;k<44;k++)place(random()*95-48,-5+random()*4,-24-random()*85,30+random()*50,5+random()*10,low);
  for(const bank of [[-31,1,-49,53,12],[-30,7,-102,66,18],[-37,16,-127,46,19],[14,-2,-51,54,8]])place(...bank,high);
  batch.name='Talnebel';batch.frustumCulled=false;scene.add(batch);
  return (t,weather,outdoors)=>{
    batch.visible=outdoors;
    if(outdoors)state.value.set(t,weather?.drift??0,weather?.shower??.6);
  };
}
