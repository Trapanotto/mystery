import * as T from '../vendor/three.js';

// Local analytic light sources. No additional cameras or reflection textures.
export function roadLight(){
  const uniforms={
    coachBrake:{value:0},coachOrigin:{value:new T.Vector4(0,0,0,0)},coachAxis:{value:new T.Vector2()},
    echoOrigin:{value:new T.Vector4(0,0,0,0)},echoHeight:{value:1},
    showerClock:{value:new T.Vector2()}
  };
  const coach=uniforms.coachOrigin.value,axis=uniforms.coachAxis.value;
  const echo=uniforms.echoOrigin.value;
  return {
    uniforms,
    rain(t,shower){uniforms.showerClock.value.set(t,shower)},
    coach(group,opacity,brake=0){
      uniforms.coachBrake.value=brake;
      if(!group){coach.w=0;return}
      const {x,y,z}=group.position;
      coach.set(x,y,z,opacity);
      axis.set(Math.sin(group.rotation.y),Math.cos(group.rotation.y));
    },
    echo(group,opacity){
      if(!group){echo.w=0;return}
      const {x,y,z}=group.position;
      echo.set(x,y,z,opacity);
      uniforms.echoHeight.value=group.scale.y;
    }
  };
}

export const roadInputs=`
  uniform float coachBrake;
  uniform vec4 coachOrigin,echoOrigin;
  uniform vec2 coachAxis,showerClock;
  uniform float echoHeight;
`;

export const roadRain=`
  // Keep rain rings in world space and attenuate before subpixel aliasing.
  vec3 worldPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
  vec2 pixel=fwidth(worldPos.xz)*2.1;
  float resolved=1.-smoothstep(.018,.083,max(pixel.x,pixel.y));
  float nearRain=resolved*(1.-smoothstep(4.,13.,length(vViewPosition)));
  if(nearRain*water>.02){
    vec2 cell=worldPos.xz*2.1;
    vec3 hash=fract(floor(cell).xyx*vec3(.1031,.103,.0973));
    hash+=dot(hash,hash.yzx+33.33);
    vec3 seed=fract((hash.xxy+hash.yzz)*hash.zyx);
    vec2 off=fract(cell)-.5+(seed.xy-.5)*.31;
    float age=fract(showerClock.x*1.45+seed.z);
    float front=length(off)-age*.34;
    float ring=sin(99.*front)*exp(-560.*front*front)*(1.-age);
    vec2 gradient=off*ring*water*nearRain*showerClock.y*.52;
    normal=normalize(normal+mat3(viewMatrix)*vec3(gradient.x,0.,gradient.y));
  }
`;

export const roadReflections=`
  if(coachOrigin.w>0.||echoOrigin.w>0.){
    vec3 bounce=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float sheen=(.06+.94*water)*(.37+.63*grazing)*(1.-verge);
    if(coachOrigin.w>0.&&abs(worldPos.z-coachOrigin.z)<18.){
      // Project rays into the moving vehicle frame. The two headlamps share
      // a height and differ only by their lateral offset from the centre.
      mat2 local=mat2(coachAxis.yx,vec2(-coachAxis.x,coachAxis.y));
      vec2 pos=local*(worldPos.xz-coachOrigin.xz);
      vec2 dir=local*bounce.xz;
      float dy=coachOrigin.y-worldPos.y;
      float dist=(1.02+dy)/max(.035,bounce.y);
      vec2 lampHit=pos+dir*dist-vec2(0.,3.64);
      lampHit.x=abs(lampHit.x)-.84;
      float width=.15+roughnessFactor*.37*dist;
      vec2 error=lampHit/vec2(width,width*1.85);
      float shine=exp(-dot(error,error))*smoothstep(.03,.16,bounce.y);
      float ahead=pos.y-3.64;
      float cone=(abs(pos.x)-.84)/(.44+.14*max(ahead,0.));
      float pool=exp(-cone*cone)*smoothstep(.05,1.6,ahead)*(1.-smoothstep(2.,10.,ahead));
      float frontMask=smoothstep(-.1,.45,ahead);
      vec3 headlights=vec3(1.,.58,.21)*(pool*.34+shine*sheen*frontMask*4.6);
      vec2 rear=pos+dir*dist+vec2(0.,3.65);
      rear.x=abs(rear.x)-.86;
      rear/=vec2(width,width*1.9);
      float red=exp(-dot(rear,rear))*smoothstep(3.5,4.,-pos.y);
      headlights+=vec3(1.,.018,.003)*red*sheen*(.5+4.*coachBrake);
      // The warm side windows form a broken band above the wheels.
      float travel=(1.195-abs(pos.x))/min(-.025,sign(pos.x)*dir.x);
      float along=pos.y+dir.y*travel;
      float h=travel*bounce.y-dy;
      float panes=smoothstep(.03,.17,abs(fract(along/.84)-.5));
      float glazing=smoothstep(1.52,1.85,h)*(1.-smoothstep(2.61,2.86,h))*
        (1.-smoothstep(3.,3.4,abs(along)))*smoothstep(0.,.28,travel);
      outgoingLight+=coachOrigin.w*(headlights+vec3(1.,.51,.17)*sheen*glazing*(.16+.77*panes));
    }
    if(echoOrigin.w>0.&&abs(worldPos.z-echoOrigin.z)<6.){
      // Intersect the ray with a vertical plane facing the player. Use the
      // height at the passenger's feet so the image follows the road uphill.
      vec3 delta=echoOrigin.xyz-worldPos;
      vec2 facing=normalize(echoOrigin.xz-cameraPosition.xz+vec2(.0001));
      float travel=dot(delta.xz,facing)/max(.05,dot(bounce.xz,facing));
      vec3 hit=bounce*travel-delta;
      float h=hit.y/echoHeight;
      float radius=.11+.12*smoothstep(.4,.85,h)-.115*smoothstep(1.38,1.66,h);
      float blur=max(.01,travel*roughnessFactor*.26);
      float stripe=1.-smoothstep(radius*.36,radius+blur,length(hit.xz));
      float body=smoothstep(-.06,.23,h)*(1.-smoothstep(1.69,1.95,h));
      float scatter=.6+.4*sin(h*54.+showerClock.x*3.+gravel.r*18.);
      outgoingLight+=echoOrigin.w*vec3(.16,.76,1.)*sheen*stripe*body*scatter*1.76*smoothstep(.0,.22,travel);
    }
  }
`;
