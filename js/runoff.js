import * as T from '../vendor/three.js';
import {ground,randomSource} from './terrain.js';

// Interpolate the actual two triangles in a one-metre lakebed cell.
export function surfaceY(x,z){
  const a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b;
  const y=u+v<1?ground(a,b)*(1-u-v)+ground(a+1,b)*u+ground(a,b+1)*v:
    ground(a+1,b+1)*(u+v-1)+ground(a+1,b)*(1-v)+ground(a,b+1)*(1-u);
  return Math.max(-6.13,y);
}

export function drains(houses){
  return houses.flatMap(h=>[-1,1].map(side=>{
    // Lower lip centres in the local frame of the two glTF downpipes.
    const x=h.x+side*(h.w/2+.418),y=h.y+.055,z=h.z+h.d/2-.42;
    const speed=.83+.17*Math.sin(h.id*19+side);
    function at(t){
      return new T.Vector3(x+side*speed*t,y-speed*.595*t-4.905*t*t,z);
    }
    let start=0,end=.65;
    for(let j=0;j<16;j++){
      const t=(start+end)/2,p=at(t);
      if(p.y>surfaceY(p.x,z))start=t;
      else end=t;
    }
    return {at,duration:end,hit:at(end),side};
  }));
}

export function runoff(scene,houses,uniforms){
  const outlets=drains(houses),random=randomSource();
  const pos=[],uv=[],index=[],drops=[],seeds=[];
  const n=8,steps=12;
  const streamStarts=[],sprayStarts=[];
  for(const {at,hit,side,duration} of outlets){
    streamStarts.push(index.length);
    sprayStarts.push(drops.length/3);
    const phase=random()*30;
    for(let j=0;j<=steps;j++){
      const t=duration*j/steps,p=at(t),tangent=at(t+.001).sub(p).normalize();
      for(let i=0;i<n;i++){
        const angle=i*2*Math.PI/n,k=pos.length/3;
        const r=.044*Math.pow(1+t*9,-.45);
        const a=r*Math.cos(angle);
        pos.push(p.x-tangent.y*a,p.y+tangent.x*a,p.z+r*Math.sin(angle));
        uv.push(t,angle,phase);
        if(j<steps){
          const next=i===n-1?k-n+1:k+1;
          index.push(k,next,k+n,next,next+n,k+n);
        }
      }
    }
    // Conform the ripple patch to the sloping mud and the water plane.
    const grid=10;
    for(let j=0;j<=grid;j++)for(let i=0;i<=grid;i++){
      const k=pos.length/3,u=i/grid-.5,v=j/grid-.5;
      const x=hit.x+u,z=hit.z+v;
      pos.push(x,surfaceY(x,z)+.009,z);
      uv.push(-1,u,v);
      if(i<grid&&j<grid)index.push(k,k+1,k+grid+1,k+1,k+grid+2,k+grid+1);
    }
    for(let j=0;j<72;j++){
      drops.push(hit.x,hit.y,hit.z);
      seeds.push(random(),random(),random()*6.28,side);
    }
  }
  streamStarts.push(index.length);
  sprayStarts.push(drops.length/3);
  const batch=(points,positions,data,vertexShader,fragmentShader)=>{
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('seed',new T.Float32BufferAttribute(data,points?4:3));
    geo.setIndex(points?Array.from({length:drops.length/3},(_,i)=>i):index);
    geo.index.setUsage(T.DynamicDrawUsage);
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
      side:T.DoubleSide,depthWrite:false,blending:points?T.AdditiveBlending:T.NormalBlending});
    mat.forceSinglePass=true;
    const obj=points?new T.Points(geo,mat):new T.Mesh(geo,mat);
    obj.name=points?'Gischt':'Fallrohre';
    scene.add(obj);return obj;
  };
  const jets=batch(false,pos,uv,`
    uniform float time,shower;
    attribute vec3 seed;
    varying vec2 flow,rim;
    void main(){
      rim=seed.x<0.?seed.yz:vec2(2.);
      float pulse=(seed.x-time)*46.+seed.z;
      float wobble=sin(pulse)*.006+sin(pulse*1.7+seed.y)*.003;
      vec3 p=position;
      if(seed.x>=0.)p.xz+=vec2(cos(seed.y),sin(seed.y))*wobble;
      float fade=1.-smoothstep(10.,19.,length(p-cameraPosition));
      flow=vec2(.55+.32*sin(seed.y*2.+pulse*.35)+.13*sin(pulse),fade*(.28+.62*shower));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec2 flow,rim;
    uniform float time;
    void main(){
      if(rim.x<1.){
        float d=length(rim);
        float peak=sin(68.*d-time*17.);
        float ring=pow(max(0.,peak),4.)*(1.-smoothstep(.08,.49,d));
        float foam=1.-smoothstep(.02,.13,d);
        gl_FragColor=vec4(.42,.67,.83,flow.y*(.33*ring+.49*foam));
        return;
      }
      vec3 water=mix(vec3(.026,.066,.086),vec3(.55,.82,1.),pow(max(flow.x,0.),3.));
      gl_FragColor=vec4(water,flow.y);
    }`);
  const foam=batch(true,drops,seeds,`
    uniform float time,shower,wind;
    attribute vec4 seed;
    varying float alpha;
    void main(){
      float duration=.16+.34*seed.y;
      float t=fract(time/duration+seed.x),age=t*duration;
      vec3 p=position;
      p.y+=.012+4.905*age*(duration-age);
      p.xz+=age*(vec2(cos(seed.z),sin(seed.z))*(.34+.93*seed.x)+vec2(.3*seed.w+.04*wind,0.));
      vec4 view=viewMatrix*vec4(p,1.);
      float d=length(view.xyz);
      alpha=(1.-t)*(.22+.43*shower)*(1.-smoothstep(4.,12.,d));
      gl_PointSize=clamp((6.+10.*seed.y)/max(.4,d),1.,13.);
      gl_Position=projectionMatrix*view;
    }`,`
    varying float alpha;
    void main(){
      gl_FragColor=vec4(.51,.76,1.,alpha*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));
    }`);
  // Keep both vertex buffers immutable. Compact only the visible index
  // ranges, preserving draw order and updating the GPU only at transitions.
  function selection(obj,starts){
    const geo=obj.geometry,attribute=geo.index,original=attribute.array.slice();
    const active=new Uint8Array(outlets.length);
    return (enabled,radius)=>{
      obj.visible=enabled;
      if(!enabled)return;
      let changed=false;
      for(let i=0;i<outlets.length;i++){
        const show=distances[i]<radius*radius?1:0;
        if(active[i]!==show){active[i]=show;changed=true}
      }
      if(!changed)return;
      let count=0;
      for(let i=0;i<active.length;i++)if(active[i]){
        const start=starts[i],end=starts[i+1];
        attribute.array.set(original.subarray(start,end),count);
        count+=end-start;
      }
      geo.setDrawRange(0,count);
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0,count);
      attribute.needsUpdate=true;
    };
  }
  const distances=new Float64Array(outlets.length);
  const streams=selection(jets,streamStarts),spray=selection(foam,sprayStarts);
  return (player,visible,quality)=>{
    let nearest=null,distance=19**2;
    if(visible)for(let i=0;i<outlets.length;i++){
      const {hit}=outlets[i];
      const d=(hit.x-player.x)**2+(hit.z-player.z)**2;
      distances[i]=d;
      if(d<distance){nearest=hit;distance=d}
    }
    // Include a metre beyond each fade for ring edges and drifting drops.
    streams(!!nearest,20);
    spray(distance<144&&quality!=='speed',13);
    return distance<36?nearest:null;
  };
}
