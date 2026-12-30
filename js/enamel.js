import {paintDuringLoad} from './textures.js';
import * as T from '../vendor/three.js';

const plates=[
  {title:'ALTGRUND',sub:'312 EINWOHNER',at:[11,-4,-44.9],w:2.6,h:.84,rect:[0,0,640,208]},
  {title:'WERK 04',sub:'TALSPERRE',at:[5,.71,20.13],w:1.45,h:.53,rect:[0,216,504,184]},
  {title:'−40',sub:'METER',at:[-31.9,-4,-29.75],w:1,h:.54,rect:[648,0,376,208]},
  {title:'▶',at:[-4.08,1.96,19.06],angle:-.16,w:1.04,h:.94,rect:[516,217,320,288]}
];

export function facingTownSign(player,yaw){
  const dx=11-player.x,dz=-44.9-player.z;
  return Math.hypot(dx,dz)<.6||-dx*Math.sin(yaw)-dz*Math.cos(yaw)>.35*Math.hypot(dx,dz);
}

function* paintSigns(c,random){
  c.fillStyle='#534638';c.fillRect(0,0,1024,512);
  for(const {title,sub,rect:[x,y,w,h]} of plates){
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();
    const arrow=!sub;
    const wash=c.createLinearGradient(0,0,0,h);
    wash.addColorStop(0,'#edd6a9');wash.addColorStop(.52,'#f6dfaa');wash.addColorStop(1,'#bda675');
    c.fillStyle=wash;c.fillRect(0,0,w,h);
    c.strokeStyle='#272a28';c.lineWidth=7;c.beginPath();c.roundRect(10,10,w-20,h-20,17);c.stroke();
    c.fillStyle=arrow?'#823320':'#242422';c.textAlign='center';
    if(arrow){
      c.beginPath();c.moveTo(65,49);c.lineTo(235,144);c.lineTo(65,239);
      c.lineWidth=52;c.strokeStyle=c.fillStyle;c.stroke();
    }else{
      c.font='bold '+Math.floor(h*.61)+'px sans-serif';c.fillText(title,w/2,h*.635,w-100);
      c.font='bold '+Math.floor(h*.135)+'px monospace';c.fillText(sub,w/2,h*.84,w-92);
    }
    for(let i=0;i<150;i++){
      const u=random()*w,v=random()**4*h;
      const stain=c.createLinearGradient(u,v,u,v+h*.73);
      stain.addColorStop(0,'#70381824');stain.addColorStop(1,'#6a311500');
      c.fillStyle=stain;c.fillRect(u,v,1+random()**3*10,h*.74);
    }
    for(const u of [29,w-29])for(const v of [28,h-28]){
      c.fillStyle='#7d311751';c.beginPath();c.ellipse(u,v,12,11,0,0,7);c.fill();
      for(let j=0;j<7;j++)c.fillRect(u+random()*12-6,v,random()*3,random()**2*h*.65);
    }
    for(let i=0;i<9000;i++){
      if(i%2250===0)yield;
      const u=random()*w,v=random()*h,d=Math.min(u,v,w-u,h-v);
      const chip=d<random()**3*(arrow?62:31);
      c.fillStyle=chip?(random()<.5?'#542818be':'#954923ae'):(random()<.5?'#fff6da30':'#391f112a');
      if(!chip){c.fillRect(u,v,1.6,1.3);continue}
      const r=.4+random()**2*6;
      c.beginPath();
      for(let j=0;j<9;j++){
        const angle=j*2*Math.PI/9,offset=r*(.27+.94*random());
        c.lineTo(u+Math.cos(angle)*offset,v+Math.sin(angle)*offset*.77);
      }
      c.closePath();c.fill();
    }
    c.restore();
  }
}

function enamelMap(random,manager){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
  const steps=paintSigns(canvas.getContext('2d'),random);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  if(manager)paintDuringLoad(steps,[texture],manager,'Emailleschilder');
  else while(!steps.next().done){}
  return texture;
}

// Bake each rolled lip, rear plate and fastener into one opaque atlas draw.
export function signGeometry(){
  const position=[],normal=[],uv=[];
  for(const {at,w,h,angle=0,rect:[x,y,width,height]} of plates){
    const radius=.058,shape=new T.Shape();
    const a=w/2-.008,b=h/2-.008;
    shape.moveTo(-a+radius,-b);
    shape.lineTo(a-radius,-b);shape.quadraticCurveTo(a,-b,a,-b+radius);
    shape.lineTo(a,b-radius);shape.quadraticCurveTo(a,b,a-radius,b);
    shape.lineTo(-a+radius,b);shape.quadraticCurveTo(-a,b,-a,b-radius);
    shape.lineTo(-a,-b+radius);shape.quadraticCurveTo(-a,-b,-a+radius,-b);
    const body=new T.ExtrudeGeometry(shape,{depth:.024,bevelSegments:2,bevelSize:.008,bevelThickness:.008,curveSegments:4});
    body.translate(0,0,-.032);
    function bake(geo,bolt){
      const {position:p,normal:n}=geo.attributes;
      for(let j=0;j<p.count;j++){
        if(!bolt&&n.getZ(j)>.35)uv.push((x+1+(width-2)*(.5+p.getX(j)/w))/1024,1-(y+1+(height-2)*(.5-p.getY(j)/h))/512);
        else uv.push(.91,.24);
      }
      geo.rotateZ(angle);geo.translate(...at);
      position.push(...p.array);normal.push(...n.array);
    }
    bake(body,false);
    for(const side of [-1,1])for(const end of [-1,1]){
      const screw=new T.CylinderGeometry(.012,.019,.014,6).rotateX(Math.PI/2);
      screw.translate(side*w*(.5-29/width),end*h*(.5-28/height),.006);
      bake(screw.toNonIndexed(),true);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return geo;
}

export function addSigns(scene,random,manager){
  const map=enamelMap(random,manager);
  const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.006,roughness:.42,metalness:.14});
  const signs=new T.Mesh(signGeometry(),mat);
  signs.name='Emailleschilder';signs.receiveShadow=true;
  scene.add(signs);
}
