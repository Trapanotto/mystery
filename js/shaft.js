import * as T from '../vendor/three.js';

// Keep the cylinder integration interval and sample phase stable, but
// rasterize only a tapered hull around the nonzero scattering profile.
// Circumscribe each slice so polygon edges never cut through the light.
const segments=24;
const padding=Math.sqrt(1.19)/Math.cos(Math.PI/segments)+.002;
export function shaftRadius(down){
  return (.78+.249*down)*padding;
}
export function shaft(signal){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{power:signal.power,source:signal.position,clock:{value:0}},
    vertexShader:`
      varying vec3 world;
      void main(){
        vec3 local=position;
        float depth=(.5-position.y)*modelMatrix[1].y;
        local.xz*=(.78+.249*depth)*${padding}/7.;
        vec4 p=modelMatrix*vec4(local,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform vec3 source;
      uniform float power,clock;
      void main(){
        vec3 origin=cameraPosition-source+vec3(0.,1.6,0.);
        vec3 ray=normalize(world-cameraPosition);
        float a=max(.00001,dot(ray.xz,ray.xz));
        float b=dot(ray.xz,origin.xz);
        float det=b*b-a*(dot(origin.xz,origin.xz)-49.);
        if(det<0.)discard;
        float root=sqrt(det);
        float dy=abs(ray.y)<.00001?.00001:ray.y;
        vec2 cap=vec2(-origin.y,-origin.y-source.y-4.53)/dy;
        float entry=max(0.,max((-b-root)/a,min(cap.x,cap.y)));
        float leave=min((-b+root)/a,max(cap.x,cap.y));
        if(leave<=entry)discard;
        float ds=(leave-entry)/12.;
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        float sum=0.;
        for(int i=0;i<12;i++){
          vec3 p=origin+ray*(entry+(float(i)+.32+.36*jitter)*ds);
          float down=-p.y;
          float radius=.78+.249*down;
          vec2 slope=p.xz/radius;
          float r2=dot(slope,slope);
          if(r2>=1.19)continue;
          float envelope=1.-smoothstep(.38,1.19,r2);
          float dust=.86+.105*sin(dot(p,vec3(.55,1.37,.26))-clock*.72)
            +.055*sin(p.z*1.8+p.y*.6+clock*.52);
          float ribs=.88+.12*cos(36.*slope.x+sin(23.*slope.y+clock*.31));
          sum+=envelope*dust*ribs*(.52+exp(-r2*5.3))/(radius*radius+.14);
        }
        float energy=sum*ds*power*(.45+.19*abs(ray.y));
        gl_FragColor=vec4(vec3(.32,.73,1.)*energy,1.);
      }`
  });
  const beam=new T.Mesh(new T.CylinderGeometry(7,7,1,segments),material);
  const spot=new T.SpotLight(0x94ddff,0,36,.34,.64,2);
  function update(t,pos,scan,camera){
    beam.visible=scan>0;
    spot.intensity=scan*1750;
    if(!beam.visible)return;
    const top=pos.y-1.6;
    beam.scale.y=top+6.13;
    beam.position.set(pos.x,top-beam.scale.y*.5,pos.z);
    material.uniforms.clock.value=t;
    // Allow for the near plane when switching to exit faces.
    const depth=T.MathUtils.clamp(top-camera.position.y,0,beam.scale.y);
    const inside=Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z)<shaftRadius(depth)+.18;
    material.side=inside?T.BackSide:T.FrontSide;
    material.depthTest=!inside;
    spot.position.set(pos.x,top,pos.z);
    spot.target.position.set(pos.x,-6.13,pos.z);
  }
  return {beam,spot,update};
}
