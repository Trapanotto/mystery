import * as T from '../vendor/three.js';
import {ground,roadX,randomSource} from './terrain.js';
import {createGlowSpriteTexture} from './textures.js';

export const passengers=[-25,-9,7].map((z,i)=>({
  id:'passenger'+i,title:['Der Fahrer','Die Frau mit der Uhr','Der letzte Fahrgast'][i],
  x:roadX(z)+(i===1?-1:1)*1.34,z,
  voice:['„Drei Plätze blieben frei. Ich habe trotzdem für alle kassiert.“',
    '„Eine Minute vor Mitternacht sah ich mein Haus zum zweiten Mal vorbeiziehen.“',
    '„Drei Schläge an die Scheibe. Dann stieg ich ein. Du hast mir die Tür geöffnet.“'][i]
}));

export function approach(target,player,yaw,torch){
  if(!target)return '';
  const dx=target.x-player.x,dz=target.z-player.z,d=Math.hypot(dx,dz);
  if(d>4.5)return '';
  if(torch)return '[F] Licht aus · Die Gestalt verblasst';
  if(d>2.8)return 'Geh näher an die Gestalt heran';
  if(d>.6&&-dx*Math.sin(yaw)-dz*Math.cos(yaw)<d*.65)return 'Dreh dich zur Gestalt auf der Straße';
  return '[E] Fahrschein vorzeigen · '+target.title;
}

// Sample an overcoat, boots and head in local space. Only the active
// passenger exists in the scene. The shader moves the droplets vertically.
function apparition(index){
  const rand=randomSource(),positions=[],seeds=[];
  function volume(x,y,z,w,h,d,n,tilt=0){
    for(let i=0;i<n;i++){
      const a=rand()*Math.PI*2,b=rand()*2-1,r=Math.sqrt(1-b*b)*(.7+.3*rand());
      positions.push(x+w*r*Math.cos(a)+tilt*b,y+b*h,z+d*r*Math.sin(a));
      seeds.push(rand());
    }
  }
  for(const side of [-1,1]){
    volume(side*.1,.39,0,.085,.39,.091,640,side*.018);
    volume(side*.118,.06,.043,.08,.065,.145,180);
    volume(side*.24,1.146,0,.074,.35,.094,490,-side*.046);
    volume(side*.285,.81,.015,.047,.096,.052,130);
  }
  volume(0,1.16,0,.236,.394,.152,2600);
  volume(0,.85,0,.25,.314,.177,1600);
  volume(0,1.51,0,.087,.13,.086,300);
  volume(0,1.674,0,.108,.145,.129,950);
  volume(0,1.688,.13,.026,.041,.042,70);
  if(index===0){
    volume(0,1.773,.04,.165,.017,.19,560);
    volume(0,1.815,0,.135,.065,.149,400);
  }else if(index===1){
    volume(0,1.71,-.074,.134,.161,.118,700);
    volume(0,1.6,-.19,.078,.084,.07,320);
    for(let i=0;i<20;i++)volume(0,.38+i*.026,0,.317-i*.005,.045,.22-i*.003,130);
    volume(-.285,.725,.04,.098,.11,.05,740);
  }else{
    volume(0,1.623,-.068,.154,.22,.138,780);
    volume(-.312,.55,0,.08,.204,.284,1100);
    volume(-.312,.751,0,.028,.051,.083,120);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,1));
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:0},opacity:{value:0},height:{value:1}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float seed;
      uniform float clock,opacity,height;
      varying float power;
      void main(){
        float phase=fract(seed*23.+clock*(.32+seed*.22));
        vec3 p=position;
        p.y+=phase*.14-.07;
        p.x+=sin(phase*6.+seed*71.)*(.015+.15*(1.-opacity));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(height*.009/max(.35,-eye.z),1.65,6.);
        power=opacity*(.14+.38*seed)*sin(phase*3.14159);
      }`,
    fragmentShader:`
      varying float power;
      void main(){
        float a=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.32,.82,1.,a*power);
      }`
  });
  const body=new T.Points(geometry,material),group=new T.Group();
  const glow=new T.Mesh(new T.PlaneGeometry(1.9,2.5).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:createGlowSpriteTexture(),transparent:true,depthWrite:false,color:0x57dfff,blending:T.AdditiveBlending}));
  group.add(body,glow);
  return {group,index,dispose(){
    group.removeFromParent();
    geometry.dispose();material.dispose();
    glow.geometry.dispose();glow.material.map.dispose();glow.material.dispose();
  },update(t,value,screen){
    material.uniforms.clock.value=t;
    material.uniforms.opacity.value=value;
    material.uniforms.height.value=screen;
    glow.material.opacity=value*.5;
  }};
}

export function procession(scene,line,audio,road){
  let model,last,pulse=0;
  return (player,yaw,torch,t,screen,hidden)=>{
    const target=line.ticket?passengers[line.punches]:null;
    road.echo(null);
    if(model)model.group.visible=false;
    if(!target||hidden)return '';
    const d=Math.hypot(player.x-target.x,player.z-target.z);
    if(d>26)return '';
    if(model?.index!==line.punches){
      model?.dispose();
      model=apparition(line.punches);scene.add(model.group);
    }
    const {group}=model;
    group.visible=true;
    group.position.set(target.x,ground(target.x,target.z)+.055,target.z);
    group.rotation.y=Math.atan2(player.x-target.x,player.z-target.z);
    group.scale.y=[1,.92,1.04][line.punches];
    const strength=(1-T.MathUtils.smoothstep(d,16,26))*(torch?.12:1);
    const power=strength*(.92+.08*Math.sin(t*3.2));
    model.update(t,power,screen);
    road.echo(group,power);
    if(d<8&&(target!==last||t>pulse)){
      audio.tracePulse((1-d/10)*.65);last=target;pulse=t+3.6;
    }
    return approach(target,player,yaw,torch);
  };
}
