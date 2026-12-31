import {roadLift} from './asphalt.js';
import {runoff} from './runoff.js';
import * as T from '../vendor/three.js';
import {ground,roadX,randomSource} from './terrain.js';

// Analytic displacement keeps gusts continuous across frame rates and pauses.
export function weatherAt(t){
  const gust=.5+.31*Math.sin(t*.37)+.19*Math.cos(t*.91);
  const shower=.62+.24*Math.cos(t*.143)+.14*Math.sin(t*.43);
  const drift=1.9*t-1.3*Math.cos(t*.37)/.37+.79*Math.sin(t*.91)/.91;
  return {gust,shower,drift,wind:1.9+1.3*Math.sin(t*.37)+.79*Math.cos(t*.91)};
}

export function impactHeight(x,z,indoor){
  if(indoor(x,z))return null;
  const r=Math.abs(x-roadX(z));
  const mud=ground(x,z)+(z>=-70&&r<3.4?Math.max(0,roadLift(r,z)):0);
  return Math.max(mud,z<=-16&&z>=-100?-6.13:-Infinity)+.016;
}

export function weatherFront(scene,world){
  const random=randomSource(),count=2200;
  // One shared line, one origin per drop. Its two endpoints differ only
  // by the fraction of the wind and gravity displacement in the shader.
  const origins=new Float32Array(count*3);
  for(let i=0;i<origins.length;i++)origins[i]=20*random();
  const lines=new T.InstancedBufferGeometry();
  lines.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0],3));
  lines.setAttribute('origin',new T.InstancedBufferAttribute(origins,3));
  lines.instanceCount=count;
  const uniforms={time:{value:0},wind:{value:0},drift:{value:0},shower:{value:0},
    scanPower:world.signal.power,craftPosition:world.signal.position};
  const base={uniforms,transparent:true,depthWrite:false};
  const rain=new T.LineSegments(lines,new T.ShaderMaterial({
    ...base,
    vertexShader:`uniform float time,wind,drift,shower,scanPower;
      uniform vec3 craftPosition;attribute vec3 origin;
      varying vec4 tint;
      void main(){
        float tip=position.y;
        float seed=fract(origin.x*.72+origin.z*.93);
        float speed=10.+seed*5.;
        vec3 fall=vec3(drift,-time*speed,.43*time);
        vec3 delta=mod(origin+fall-cameraPosition+10.,20.)-10.;
        vec3 p=cameraPosition+delta-tip*vec3(wind,-speed,.43)*(.009+.008*seed);
        vec3 offset=craftPosition-p;
        float spread=max(.1,.65+.24*offset.y);
        float glint=scanPower*step(1.4,offset.y)*(1.-smoothstep(spread*.67,spread,length(offset.xz)));
        float fade=smoothstep(.55,1.9,length(delta))*(1.-smoothstep(7.,10.,length(delta)));
        tint=vec4(vec3(.46,.66,.85)+glint*vec3(.5,1.6,2.),fade*(.055+.105*shower+.26*glint)*(1.-.76*tip));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec4 tint;void main(){gl_FragColor=tint;}`
  }));
  rain.name='Regenschauer';rain.frustumCulled=false;scene.add(rain);

  // Anchor spray to individual half-metre cells. Rebuild the local patch only
  // after crossing a metre boundary, keeping impacts still when looking around.
  const sprayGeo=new T.BufferGeometry(),cells=32;
  // A 32×32 rolling height map. A single metre of travel replaces two
  // strips. NaN marks a roof, which also stays cached until it leaves view.
  const heights=new Float64Array(cells*cells);
  const sites=new T.BufferAttribute(new Float32Array(cells*cells*3),3);
  sites.setUsage(T.DynamicDrawUsage);
  sprayGeo.setAttribute('position',sites);
  const spray=new T.Points(sprayGeo,new T.ShaderMaterial({
    ...base,blending:T.AdditiveBlending,
    vertexShader:`uniform float time,shower,wind,scanPower;
      uniform vec3 craftPosition;
      varying vec4 tint;
      varying float age;
      void main(){
        float seed=fract(sin(dot(position.xz,vec2(12.3,37.6)))*4432.);
        float phase=fract(time*(.64+seed*.65)+seed*13.);
        age=phase*4.;
        if(age>=1.||distance(position,cameraPosition)>7.6){
          gl_Position=vec4(2.,2.,2.,1.);
          gl_PointSize=1.;
          return;
        }
        vec3 p=position;
        p.y+=age*(1.-age)*(.13+.25*seed);
        p.x+=age*wind*.038;
        vec4 view=viewMatrix*vec4(p,1.);
        float d=length(view.xyz);
        vec3 offset=craftPosition-p;
        float spread=max(.1,.65+.24*offset.y);
        float glint=scanPower*step(1.4,offset.y)*(1.-smoothstep(spread*.67,spread,length(offset.xz)));
        float intensity=(1.-age)*(.21+.56*shower)*(1.-smoothstep(4.,7.4,d));
        tint=vec4(vec3(.58,.77,.93)+glint*vec3(.35,1.25,1.8),intensity);
        gl_PointSize=clamp((11.+age*17.)/max(1.,d),1.,17.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying vec4 tint;varying float age;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=length(q*vec2(1.,1.45));
        float mist=1.-smoothstep(.05,.48,r);
        float crown=1.-smoothstep(.035,.14,abs(r-(.09+.28*age)));
        gl_FragColor=vec4(tint.rgb,tint.a*(.72*mist+.58*crown));
      }`
  }));
  spray.name='Spritzwasser';spray.frustumCulled=false;scene.add(spray);
  const drain=runoff(scene,world.houses,uniforms);
  let lastX=Infinity,lastZ=Infinity;
  return (t,player,visible,quality)=>{
    const front=weatherAt(t);
    front.lean=quality==='speed';
    front.drain=drain(player,visible,quality);
    front.groundMist=visible&&quality!=='speed';
    rain.visible=visible;spray.visible=visible&&quality!=='speed';
    if(!visible)return front;
    for(const key of ['shower','drift','wind'])uniforms[key].value=front[key];
    uniforms.time.value=t;
    if(quality==='ultra'&&lines.attributes.origin.count===count){
      const dense=new Float32Array(3600*3);
      dense.set(origins);
      for(let i=origins.length;i<dense.length;i++)dense[i]=20*random();
      lines.dispose();
      lines.setAttribute('origin',new T.InstancedBufferAttribute(dense,3));
    }
    lines.instanceCount=Math.floor((quality==='speed'?950:quality==='ultra'?3600:count)*(.38+.62*front.shower));
    const x=Math.floor(player.x),z=Math.floor(player.z);
    if(!spray.visible||x===lastX&&z===lastZ)return front;
    const oldX=lastX*2,oldZ=lastZ*2;
    lastX=x;lastZ=z;
    let index=0;
    const half=cells/2,mask=cells-1;
    for(let i=x*2-half;i<x*2+half;i++)for(let j=z*2-half;j<z*2+half;j++){
      const key=(i&mask)*cells+(j&mask);
      const hash=Math.imul(i,73856093)^Math.imul(j,19349663);
      const px=i*.5+(hash&255)/512,pz=j*.5+((hash>>>8)&255)/512;
      const cached=i>=oldX-half&&i<oldX+half&&j>=oldZ-half&&j<oldZ+half;
      if(!cached)heights[key]=impactHeight(px,pz,world.indoor)??NaN;
      if(!Number.isNaN(heights[key]))sites.setXYZ(index++,px,heights[key],pz);
    }
    sprayGeo.setDrawRange(0,index);sites.needsUpdate=true;
    return front;
  };
}
