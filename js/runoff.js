import * as T from '../vendor/three.js';
import {ground,randomSource} from './terrain.js';

// Interpolate the actual two triangles in a one-metre lakebed cell.
export function surfaceY(x,z,height=ground){
  const a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b;
  const y=u+v<1?height(a,b)*(1-u-v)+height(a+1,b)*u+height(a,b+1)*v:
    height(a+1,b+1)*(u+v-1)+height(a+1,b)*(1-v)+height(a,b+1)*(1-u);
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
  const index=[];
  const n=8,steps=12,grid=10,dropsPerOutlet=72;
  const streamStride=n*(steps+1)+(grid+1)**2;

  const pos=new Float32Array(outlets.length*streamStride*3),uv=new Float32Array(pos.length);
  let cursor=0;
  function vertex(x,y,z,u,v,w){
    pos[cursor]=x;uv[cursor++]=u;
    pos[cursor]=y;uv[cursor++]=v;
    pos[cursor]=z;uv[cursor++]=w;
  }
  for(const {at,hit,duration} of outlets){
    const first=cursor===0;
    const phase=random()*30;
    for(let j=0;j<=steps;j++){
      const t=duration*j/steps,p=at(t),tangent=at(t+.001).sub(p).normalize();
      const r=.044*Math.pow(1+t*9,-.45);
      for(let i=0;i<n;i++){
        const angle=i*2*Math.PI/n,k=cursor/3;
        const a=r*Math.cos(angle);
        vertex(p.x-tangent.y*a,p.y+tangent.x*a,p.z+r*Math.sin(angle),t,angle,phase);
        if(first&&j<steps){
          const next=i===n-1?k-n+1:k+1;
          index.push(k,next,k+n,next,next+n,k+n);
        }
      }
    }
    // Conform the ripple patch to the sloping mud and the water plane.
    // A one-metre patch spans at most four cells. Sample each corner
    // once, then interpolate the same two triangles as the lakebed.
    const baseX=Math.floor(hit.x-.5),baseZ=Math.floor(hit.z-.5);
    const heights=new Float64Array(9);
    for(let k=0;k<9;k++)heights[k]=ground(baseX+k%3,baseZ+Math.floor(k/3));
    const height=(x,z)=>heights[(z-baseZ)*3+x-baseX];
    for(let j=0;j<=grid;j++)for(let i=0;i<=grid;i++){
      const k=cursor/3,u=i/grid-.5,v=j/grid-.5;
      const x=hit.x+u,z=hit.z+v;
      vertex(x,surfaceY(x,z,height)+.009,z,-1,u,v);
      if(first&&i<grid&&j<grid)index.push(k,k+1,k+grid+1,k+1,k+grid+2,k+grid+1);
    }
    // Preserve each subsequent outlet's phase without storing its foam.
    for(let j=0;j<dropsPerOutlet*3;j++)random();
  }

  function buffers(geo,positions,data,points){
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    geo.setAttribute('seed',new T.BufferAttribute(data,points?4:3));
    const stride=points?dropsPerOutlet:index.length;
    geo.setIndex(new T.BufferAttribute(new Uint16Array(outlets.length*stride),1));
    geo.index.setUsage(T.DynamicDrawUsage);
  }
  const batch=(points,vertexShader,fragmentShader)=>{
    const geo=new T.BufferGeometry();
    if(!points)buffers(geo,pos,uv,false);
    geo.setDrawRange(0,0);
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
      side:T.DoubleSide,depthWrite:false,blending:points?T.AdditiveBlending:T.NormalBlending});
    mat.forceSinglePass=true;
    const obj=points?new T.Points(geo,mat):new T.Mesh(geo,mat);
    obj.name=points?'Gischt':'Fallrohre';
    obj.visible=false;
    scene.add(obj);return obj;
  };
  const jets=batch(false,`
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
  const foam=batch(true,`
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
  // Every outlet has the same topology. Expand only visible copies of
  // the first outlet instead of retaining an entire second index buffer.
  function selection(obj,pattern,vertices){
    const geo=obj.geometry,attribute=geo.index;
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
        const offset=i*vertices;
        for(let j=0;j<pattern.length;j++)attribute.array[count++]=pattern[j]+offset;
      }
      geo.setDrawRange(0,count);
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0,count);
      attribute.needsUpdate=true;
    };
  }
  const distances=new Float64Array(outlets.length);
  const streams=selection(jets,new Uint16Array(index),streamStride);
  // The lean profile never displays foam. Keep the scene order stable
  // and allocate the particle buffers only on first approach in full detail.
  let spray;
  function prepareFoam(){
    const rand=randomSource(),count=outlets.length*dropsPerOutlet;
    const drops=new Float32Array(count*3),seeds=new Float32Array(count*4);
    let p=0,s=0;
    for(const {hit,side} of outlets){
      rand(); // stream phase
      for(let j=0;j<dropsPerOutlet;j++){
        drops[p++]=hit.x;drops[p++]=hit.y;drops[p++]=hit.z;
        seeds[s++]=rand();seeds[s++]=rand();seeds[s++]=rand()*6.28;seeds[s++]=side;
      }
    }
    buffers(foam.geometry,drops,seeds,true);
    return selection(foam,Uint16Array.from({length:dropsPerOutlet},(_,i)=>i),dropsPerOutlet);
  }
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
    const showFoam=distance<144&&quality!=='speed';
    if(showFoam)spray??=prepareFoam();
    spray?.(showFoam,13);
    return distance<36?nearest:null;
  };
}
