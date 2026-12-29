import * as T from '../vendor/three.js';
import {createGlowSpriteTexture} from './textures.js';
import {randomSource} from './terrain.js';

export const railPoint={id:'guard',title:'Leitplanke · Werk 04',x:-.55,z:21};
export const railHint='An der Leitplanke gegenüber dem Werk hängen drei Reflektoren. Beleuchte sie in der Reihenfolge deiner Fahrscheinnummer und bestätige jeden mit E.';
export const railFinding='Zwei Bremsspuren enden am Werk. Von der Fahrertür führen nasse Stiefelabdrücke zum Funkgerät. Auf jeder Sohle steht 4417.';
export const plates=[17,21,25].map(z=>new T.Vector3(-3.31,1.1,z));
export function aimPlate(pos,direction){
  if(pos.x< -3.2||pos.x>3.2||pos.z<13||pos.z>29)return 0;
  let best=.98,number=0;
  for(let i=0;i<plates.length;i++){
    const p=plates[i],dx=p.x-pos.x,dy=p.y-pos.y,dz=p.z-pos.z;
    const d=Math.hypot(dx,dy,dz);
    if(d>7)continue;
    const alignment=(dx*direction.x+dy*direction.y+dz*direction.z)/d;
    if(alignment>best){best=alignment;number=i+1}
  }
  return number;
}
export function punchCode(line){
  let code='';
  return {
    get code(){return code},
    enter(number){
      if(!line.recorded||line.traced||![1,2,3].includes(number))return;
      code+=number;
      if(!'313'.startsWith(code)){code='';return 'retry'}
      if(code==='313'){line.trace();return 'done'}
      return 'ok';
    }
  };
}

function reflector(number){
  const canvas=document.createElement('canvas');canvas.width=192;canvas.height=256;
  const c=canvas.getContext('2d'),random=randomSource();
  function layer(x,y,w,h,r,color){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  layer(1,1,190,254,24,'#42362c');
  layer(6,6,180,244,22,'#bab29c');
  layer(11,11,170,234,18,'#262421');
  layer(18,17,156,69,11,'#f67e23');
  for(let i=22;i<172;i+=8)for(let j=21;j<82;j+=7){
    c.fillStyle=random()>.5?'#fee896':'#c05716';
    c.beginPath();c.moveTo(i,j);c.lineTo(i+6,j);c.lineTo(i+3,j+6);c.fill();
  }
  c.font='bold 145px monospace';c.fillStyle='#ffedbf';c.textAlign='center';c.fillText(number,96,220);
  for(const x of [25,167])layer(x-6,155,12,12,6,'#ada797');
  for(let i=0;i<1200;i++)layer(10+random()*168,12+random()*230,random()*4,random()*6,1,'#542f1644');
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// A single decal on the level approach. It ends before the guardrail and
// continues on foot to the open bay. Track width matches the bus axles.
function impressions(){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=1280;
  const c=canvas.getContext('2d'),random=randomSource();
  c.translate(256,0);c.scale(64,64);
  for(const side of [-1,1]){
    for(let i=0;i<270;i++){
      const v=i/270,x=side*1.07+.32*Math.sin(v*4)+.4*v;
      c.fillStyle='rgba(10,15,18,'+(.16+.57*v)*(.55+.45*random())+')';
      for(let k=-2;k<=2;k++)c.fillRect(x+k*.066,3+v*14,.052,.06);
    }
  }
  for(let i=0;i<11;i++){
    c.save();
    c.translate(1.7+i*.55,5.3+Math.sin(i*.43)*.8+(i%2?.13:-.13));
    c.rotate(Math.cos(i*.43)*.55+(i%2?.09:-.09));
    c.fillStyle='#111d21da';c.fillRect(-.17,-.071,.09,.142);
    for(let j=0;j<5;j++)c.fillRect(-.038+j*.043,-.077,.034,.154);
    c.fillStyle='#baa378';c.font='bold .068px monospace';c.fillText('4417',-.023,.025);
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const mesh=new T.Mesh(new T.PlaneGeometry(12,20).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  mesh.position.set(2,.042,25);mesh.name='Linie 4417 · Bremsspuren';
  return mesh;
}

export function guardSignal(scene,line,audio){
  let panels,marks,aim=0,finish=-100,feedback=0;
  const direction=new T.Vector3(),code=punchCode(line);
  function build(){
    const glow=createGlowSpriteTexture();
    const group=new T.Group();
    const plate=new T.PlaneGeometry(.28,.374),stem=new T.CylinderGeometry(.029,.029,.4,10);
    const metal=new T.MeshStandardMaterial({color:0x645146,metalness:.56,roughness:.58});
    panels=plates.map((p,i)=>{
      const map=reflector(i+1);
      const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffebad,alphaTest:.45});
      const board=new T.Mesh(plate,mat);board.position.copy(p);board.rotation.y=Math.PI/2;
      const post=new T.Mesh(stem,metal);post.position.set(-3.41,.9,p.z);
      const light=new T.Sprite(new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false}));
      light.position.set(p.x+.04,1.21,p.z);light.scale.setScalar(.66);
      group.add(board,post,light);
      return {mat,light};
    });
    scene.add(group);
    return group;
  }
  let group;
  return {
    use(t,toast){
      if(!aim)return false;
      const result=code.enter(aim);
      aim=0;
      if(!result)return false;
      if(result==='retry'){
        feedback=t+.8;audio.interference();toast('Kein Empfang · Beginne mit der ersten Ziffer auf dem Fahrschein.');
      }else if(result==='done'){
        finish=t;audio.busBrake(true);toast('Die Straße trägt wieder Spuren. Schau auf den Asphalt. · J');
      }else audio.tracePulse(1);
      return true;
    },
    update(camera,torch,t,blocked){
      aim=0;
      if(!line.recorded)return '';
      const p=camera.position,near=Math.abs(p.x+3)<16&&Math.abs(p.z-21)<20;
      if(group)group.visible=near;
      if(marks)marks.visible=near;
      if(!near)return '';
      group??=build();
      if(line.traced){
        if(!marks){marks=impressions();scene.add(marks)}
        marks.material.opacity=T.MathUtils.smoothstep(t-finish,0,1.2);
      }
      const target=blocked||line.traced?0:aimPlate(p,camera.getWorldDirection(direction));
      if(torch)aim=target;
      panels.forEach(({mat,light},i)=>{
        const selected=i+1===aim;
        light.material.color.setHex(line.traced?0x75e8ff:t<feedback?0xff2412:0xff952c);
        light.material.opacity=selected?.92:line.traced?.32:.25+.12*Math.sin(t*2.7+i);
        mat.emissiveIntensity=selected?1.65:.21;
      });
      if(blocked||line.traced||p.x< -3.2||p.x>3||p.z<14||p.z>28)return '';
      const status=' · '+code.code.padEnd(3,'–');
      if(!torch)return '[F] Reflektoren mit der Taschenlampe anleuchten';
      return (target?'[E] Reflektor '+target+' bestätigen':'Visiere die Nummern der Leitplanke an')+status;
    }
  };
}
