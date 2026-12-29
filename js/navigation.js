import {signals} from './answerLight.js';
import {echoes} from './echoes.js';
import {trace} from './trace.js';

export const labels=['Werk 04','Staumauer','Ortstafel','Kirche'];
export const grid={x:250,y:587,scale:4.85};

export function destinations(world,log){
  const points=world.clues.map(({x,z},i)=>({x,z,id:'main'+i,title:labels[i]}));
  function add(id,title,{x,z}){points.push({id,title,x,z})}
  if(log.trail===1)add('sample','Nadir · Signal',trace);
  if(log.trail===2)add('relay','Nadir · Funkgerät',world.clues[0]);
  if(signals[log.reply]&&!log.answered)add('light','Lotte · Lichtzeichen',signals[log.reply]);
  if(log.canWarn&&log.reply===null)add('window','Lotte · Fenster',{x:5,z:18.5});
  if(log.canFlood&&!log.flooded)add('flood','Pegelvision',world.clues[1]);
  if(log.canReverse&&!log.reversed)add('tape','Rücklauf',world.clues[3]);
  for(const entry of echoes){
    const room=world.houses.find(r=>r.designs.includes(entry.plan));
    if(!room)continue;
    const upper=room.designs[1]===entry.plan;
    if(!log.hasEcho(entry))add(entry.plan,entry.title+(upper?' · OG':''),{x:room.workX,z:room.z});
    else if(upper&&log.echoCount===echoes.length&&!log.exposed)
      add('exposure','Doppelbelichtung · OG',{x:room.workX,z:room.z+room.d/2-1});
  }
  return points;
}

export function mapPick(x,y,points,player){
  if(x>=486&&x<=770&&y>=170&&y<642)return points[Math.floor((y-170)/118)];
  if(x<34||x>464||y<108||y>768)return;
  const {scale:k}=grid;
  let best=22,choice;
  points.forEach((p,index)=>{
    let px=grid.x+k*p.x;
    if(index<4&&Math.hypot(player.x-p.x,player.z-p.z)<9)px+=px<390?46:-46;
    const distance=Math.hypot(x-px,y-grid.y-k*p.z);
    if(distance<best){choice=p;best=distance}
  });
  if(choice)return choice;
  const wx=(x-grid.x)/k,wz=(y-grid.y)/k;
  if(wx>-33&&wx<39&&wz>-98&&wz<34)return {x:wx,z:wz,id:'pin',title:'Eigene Marke'};
}

const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
export function heading(player,yaw,point,step=null){
  const target=step??point;
  const dx=target.x-player.x,dz=target.z-player.z;
  const distance=step?.left??Math.hypot(dx,dz);
  if(distance<(step?.65:2.4))return '◎ '+point.title+' · vor Ort';
  const angle=Math.atan2(dx,-dz)+yaw;
  return arrows[(Math.round(angle*4/Math.PI)%8+8)%8]+' '+point.title+' · '+Math.round(distance)+' m';
}
