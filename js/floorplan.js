import {placements} from './furniture.js';

const names=['Küche','Schreibstube','Funkstube','Apotheke','Salon','Musikzimmer','Schneiderei','Filmzimmer','Uhrmacher','Waschraum','Werkstatt','Lesestube','Töpferei','Esszimmer','Kartenzimmer'];
const ink='#233e42',paper='#eee6d1',purple='#66327c',red='#a33d23';

export function planHouse(world,player,point){
  const selected=point&&world.indoor(point.x,point.z);
  if(selected?.designs)return selected;
  const current=world.indoor(player.x,player.z);
  if(current?.designs)return current;
  return world.houses.find(r=>Math.hypot(player.x-r.x,player.z-r.z-r.d/2)<3);
}

export function floors(room){
  const double=room.designs.length===2;
  const scale=Math.min((double?326:550)/room.w,432/room.d);
  return room.designs.map((_,level)=>({
    level,scale,x:double?210+level*380:400,y:396,
    title:level?'Obergeschoss':'Erdgeschoss'
  }));
}

export function floorPick(room,x,y){
  for(const f of floors(room)){
    const dx=(x-f.x)/f.scale,dz=(y-f.y)/f.scale;
    if(Math.abs(dx)<room.w/2&&Math.abs(dz)<room.d/2)
      return {id:'pin',title:'Haus '+(room.id+1)+(f.level?' · OG':' · EG'),upper:!!f.level,x:room.x+dx,z:room.z+dz};
  }
}

export function drawFloor(canvas,world,room,player,feet,yaw,point,route,touch=false){
  const c=canvas.getContext('2d');
  function text(value,x,y,font='22px monospace',color=ink){
    c.fillStyle=color;c.font=font;c.fillText(value,x,y);
  }
  const inside=world.indoor(player.x,player.z)===room;
  const current=Number(feet>room.y+1.5);
  const title='Haus '+(room.id+1)+' · '+names[room.id];
  const parts=placements({houses:[room]}).filter(p=>world.indoor(p.x,p.z)===room);
  const layers=floors(room);
  c.save();c.fillStyle=paper;c.fillRect(0,0,800,880);
  text(title,36,63,'bold 40px Georgia');
  text('↑ N',696,61,'bold 25px monospace');
  c.fillStyle=ink;c.fillRect(36,87,728,3);
  c.textAlign='center';
  for(const f of layers){
    const k=f.scale,w=room.w*k,d=room.d*k;
    const local=p=>world.indoor(p.x,p.z)===room;
    const onLevel=p=>Number(p.y>room.y+1.5)===f.level;
    text(f.title,f.x,146,'bold 28px Georgia',inside&&current===f.level?red:ink);
    c.save();c.translate(f.x,f.y);
    c.fillStyle='#f9f3df';c.fillRect(-w/2,-d/2,w,d);
    c.save();c.beginPath();c.rect(-w/2,-d/2,w,d);c.clip();
    c.fillStyle='#233e4215';
    for(let i=0;i<w;i+=k)c.fillRect(i-w/2,-d/2,1,d);
    for(let i=0;i<d;i+=k)c.fillRect(-w/2,i-d/2,w,1);
    for(const slot of parts){
      if(!onLevel(slot)||slot.name==='wallShelf')continue;
      c.save();c.translate((slot.x-room.x)*k,(slot.z-room.z)*k);
      c.rotate(-slot.angle);
      for(const p of slot.items){
        c.save();c.translate(p.x*k,p.z*k);c.rotate(-p.angle);
        c.fillStyle=p.y===0?'#64817b':'#34514e';c.strokeStyle=ink;c.lineWidth=1.5;
        c.fillRect(-p.w*k/2,-p.d*k/2,p.w*k,p.d*k);
        c.strokeRect(-p.w*k/2,-p.d*k/2,p.w*k,p.d*k);
        c.restore();
      }
      c.restore();
    }
    if(room.stairX!==undefined){
      const x=(room.stairX-room.x)*k;
      c.fillStyle='#dac390';c.fillRect(x-.7*k,-1.8*k,1.4*k,3.6*k);
      c.fillStyle='#957d50';
      for(let i=0;i<=12;i++)c.fillRect(x-.7*k,(i*.3-1.8)*k,1.4*k,1.5);
      text(f.level?'↓':'↑',x,11,'bold 38px monospace',ink);
    }
    if(route){
      c.beginPath();let drawing=false;
      for(const p of route){
        if(!local(p)||!onLevel(p)){drawing=false;continue}
        const x=(p.x-room.x)*k,y=(p.z-room.z)*k;
        if(drawing)c.lineTo(x,y);else c.moveTo(x,y);
        drawing=true;
      }
      c.strokeStyle=purple;c.lineWidth=4;c.lineJoin='round';c.stroke();
    }
    c.restore();
    c.lineWidth=8;c.strokeStyle=ink;
    c.strokeRect(-w/2,-d/2,w,d);
    if(!f.level){
      c.fillStyle=paper;c.fillRect(-.775*k,d/2-5,1.55*k,10);
      text('Eingang',0,d/2+31);
    }
    if(point&&local(point)&&Number(!!point.upper||['library','exposure'].includes(point.id))===f.level){
      const end=route?.at(-1);
      if(end&&local(end)&&onLevel(end)){
        c.save();c.setLineDash([5,5]);c.lineWidth=3;c.strokeStyle=purple;
        c.beginPath();c.moveTo((end.x-room.x)*k,(end.z-room.z)*k);
        c.lineTo((point.x-room.x)*k,(point.z-room.z)*k);c.stroke();c.restore();
      }
      c.beginPath();c.arc((point.x-room.x)*k,(point.z-room.z)*k,11,0,2*Math.PI);
      c.lineWidth=5;c.strokeStyle=purple;c.stroke();
    }
    if(inside&&current===f.level){
      c.translate((player.x-room.x)*k,(player.z-room.z)*k);c.rotate(-yaw);
      c.beginPath();c.moveTo(0,-18);c.lineTo(12,13);c.lineTo(0,7);c.lineTo(-12,13);c.closePath();
      c.strokeStyle='white';c.lineWidth=4;c.stroke();c.fillStyle=red;c.fill();
    }
    c.restore();
  }
  c.textAlign='left';
  text(inside?'▲ Du bist im '+layers[current].title:'Standort außerhalb des Hauses',36,694,'bold 22px monospace',red);
  text('■ Möbel',36,740);
  if(layers.length>1)text('↕ Treppe',210,740);
  text(point&&world.indoor(point.x,point.z)===room?(route?'◯ '+point.title:'Kein Fußweg gefunden'):'Ort für Marke wählen',410,740,'bold 21px monospace',purple);
  c.fillStyle=ink;c.fillRect(36,785,728,2);
  if(touch)text('Zwei Finger zum Zoomen · Tippen setzt eine Marke',36,837);
  else{text('B · Ortskarte',36,837);text('M · Zurück',625,837)}
  c.restore();
  canvas.setAttribute('aria-label',title+'. '+layers.map(f=>f.title).join(', ')+(inside?'. Standort im '+layers[current].title:''));
  if(!inside)return null;
  const f=layers[current];
  return {x:(f.x+(player.x-room.x)*f.scale)/canvas.width,y:(f.y+(player.z-room.z)*f.scale)/canvas.height};
}
