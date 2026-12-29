import * as T from '../vendor/three.js';
import {createGlowSpriteTexture} from './textures.js';

export const floodHint='Drücke R am Pegel und halte den Kirchturm im Blick, wenn das Wasser steigt.';
export const floodFinding='Im gefluteten Dorf brennt Licht im Kirchturm. Die Uhr läuft weiter. Sie zeigt 22:56 Uhr, genau wie die Meldung aus dem Pegelhaus.';
const clock=new T.Vector3(-7,5,-71.64);

export function floodClock(){
  let elapsed=-1,focus=0,found=false;
  const look=new T.Vector3(),target=new T.Vector3();
  return {
    get active(){return elapsed>=0},
    toggle(){elapsed=elapsed<0?0:-1;focus=0;found=false},
    tick(dt,camera,distance){
      if(elapsed<0)return null;
      elapsed+=dt;
      if(distance>8||elapsed>=21){elapsed=-1;return null}
      const depth=T.MathUtils.smoothstep(elapsed,0,7)*(1-T.MathUtils.smoothstep(elapsed,17,21));
      const y=-6.45+40.45*depth;
      const immersion=T.MathUtils.smoothstep(y-camera.position.y,-.16,.35);
      camera.getWorldDirection(look);
      target.subVectors(clock,camera.position).normalize();
      const dot=look.dot(target);
      const aimed=dot>Math.cos(Math.min(10,camera.fov*.26)*Math.PI/180);
      focus=aimed&&immersion===1?Math.min(1.5,focus+dt):0;
      const success=!found&&focus>=1.5;
      if(success)found=true;
      const cue=look.z*target.x-look.x*target.z>0?'← Zum Kirchturm':'Zum Kirchturm →';
      const hint=found?'22:56 · Pegelhaus':aimed?'Turmuhr · '+Math.floor(focus/1.5*100)+' %':
        Math.abs(look.y-target.y)>.15&&dot>.87?(look.y<target.y?'↑ Höher':'↓ Tiefer'):cue;
      return {y,immersion,success,hint:hint+' · R beenden'};
    }
  };
}

// A single double-sided surface crosses the camera. The normal scene and
// collision heights stay intact throughout the recording.
export function floodScene(scene){
  const dry=scene.fog.clone(),deep=new T.Color(0x124352);
  const time={value:0};
  const water=new T.Mesh(new T.PlaneGeometry(230,240),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time},
    vertexShader:`varying vec3 p;
      void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 p;uniform float time;
      void main(){
        vec3 v=normalize(cameraPosition-p);
        vec2 q=p.xz;
        float w=sin(q.x*2.1+time+sin(q.y*3.4-time))+.45*sin(q.y*6.2+time*.73+q.x);
        float shine=pow(max(0.,.5+.34*w),7.);
        float edge=pow(1.-abs(v.y),4.);
        vec3 c=mix(vec3(.015,.095,.13),vec3(.22,.5,.58),edge);
        c+=vec3(.34,.64,.75)*shine*(.3+edge);
        gl_FragColor=vec4(c,.65+.27*edge);
      }`
  }));
  water.material.forceSinglePass=true;
  water.rotation.x=-Math.PI/2;water.position.z=-32;
  const beacon=new T.Sprite(new T.SpriteMaterial({map:createGlowSpriteTexture(),color:0xffbf66,
    blending:T.AdditiveBlending,depthWrite:false,fog:false}));
  beacon.position.copy(clock);beacon.position.z+=.2;
  water.visible=beacon.visible=false;
  scene.add(water,beacon);
  return (frame,t)=>{
    if(!frame&&!water.visible)return;
    water.visible=!!frame;
    beacon.visible=!!frame&&frame.immersion>0;
    const amount=frame?.immersion??0;
    scene.fog.color.copy(dry.color).lerp(deep,amount);
    scene.fog.density=dry.density+.016*amount;
    if(!frame)return;
    time.value=t;water.position.y=frame.y;
    beacon.scale.setScalar(8+2*Math.sin(t*3));
    beacon.material.opacity=amount*.8;
  };
}
