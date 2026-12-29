import * as T from '../vendor/three.js';

export const trace={x:-4,z:-28,label:'Signal vom Asphalt aufnehmen'};
export const traceNotes=[
  '',
  'Das Foto zeigt einen Ring auf der Straße zwischen Werk und Dorf. Suche die Markierung auf der Karte (M).',
  'Im Asphalt pulst ein Rufzeichen. Spiele die Aufnahme am Funkgerät in Werk 04 vor.',
  'Werk 04 antwortet mit deiner Stimme. „Hier Einheit 4417. Heute ist der 16. Oktober 1962. Lasst das Tal nicht fluten.“'
];

export function traceSite(scene,floor){
  const group=new T.Group();
  group.name='Nadir · Nachhall';
  group.position.set(trace.x,floor(trace.x,trace.z)+.046,trace.z);
  group.visible=false;
  scene.add(group);
  const time={value:0},strength={value:0};
  const shared={uniforms:{time,strength},transparent:true,blending:T.AdditiveBlending,depthWrite:false};
  const ring=new T.Mesh(new T.PlaneGeometry(3.6,3.6),new T.ShaderMaterial({
    ...shared,
    vertexShader:`varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float time,strength; varying vec2 p;
      void main(){
        float r=length(p),a=atan(p.y,p.x);
        float edge=abs(r-1.22+.012*sin(19.*a)+.009*sin(41.*a));
        float ripple=fract(time*.48);
        float wave=exp(-35.*abs(r-ripple*1.5))*(1.-ripple);
        float halo=exp(-8.*edge)+2.*exp(-90.*edge);
        float sparks=pow(.5+.5*sin(a*31.+sin(a*11.)),4.);
        float glow=halo*(.22+.68*sparks)+wave+exp(-5.*r);
        gl_FragColor=vec4(.23,.78,1.,strength*glow);
      }`
  }));
  ring.rotation.x=-Math.PI/2;
  const seeds=new Float32Array(96*3);
  for(let i=0;i<96;i++){
    const a=i*2.39996,r=1.2*(1-(i%7)*.045);
    seeds.set([r*Math.cos(a),i/96,r*Math.sin(a)],3*i);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(seeds,3));
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2);
  const dust=new T.Points(geo,new T.ShaderMaterial({
    ...shared,
    vertexShader:`uniform float time; varying float fade;
      void main(){
        float h=fract(position.y+time*(.2+.06*position.x));
        vec3 p=vec3(position.x,0.,position.z)*(1.-h*h*.85);
        p.y=h*2.;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(16./max(.1,-v.z),1.5,6.);
        fade=sin(h*3.14159);
      }`,
    fragmentShader:`uniform float strength; varying float fade;
      void main(){gl_FragColor=vec4(.42,.9,1.,strength*fade*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`
  }));
  group.add(ring,dust);
  let lastPulse=-1;
  return (stage,t,player,audio)=>{
    const d=Math.hypot(player.x-trace.x,player.z-trace.z);
    group.visible=stage>0&&stage<3&&d<60;
    if(!group.visible)return;
    time.value=t;
    strength.value=stage===1?.84+.16*Math.cos(t*3):.18;
    const pulse=Math.floor(t*.48);
    if(stage===1&&d<8&&pulse!==lastPulse){
      lastPulse=pulse;
      audio.tracePulse(1-d/8);
    }
  };
}
