import {signals} from './answerLight.js';
import {trace} from './trace.js';
import {roadX} from './terrain.js';

import {grid,labels} from './navigation.js';
const ink='#233e42',paper='#eee6d1',accent='#a33d23',done='#236958';

export function drawMap(canvas,world,player,yaw,log,tracking,point=null,route=null,touch=false){
  const c=canvas.getContext('2d');
  const next=tracking?-1:log.target();
  const {x:x0,y:y0,scale:k}=grid;
  function text(value,x,y,font='22px monospace',color=ink){
    c.font=font;c.fillStyle=color;c.fillText(value,x,y);
  }
  function line(x,y,a,b,color=ink,width=1){
    c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
  }
  function marker(x,y,i){
    c.beginPath();c.arc(x,y,16,0,Math.PI*2);
    c.fillStyle=i===next?accent:world.clues[i].found?done:ink;c.fill();
    text(String(i+1),x-7,y+8,'bold 23px monospace',paper);
    if(i===next){
      c.beginPath();c.arc(x,y,21,0,Math.PI*2);c.strokeStyle=accent;c.lineWidth=2;c.stroke();
    }
  }
  c.fillStyle=paper;c.fillRect(0,0,800,880);
  text('Altgrund',34,62,'bold 46px Georgia');
  text(point?Math.round(route?.[0].left??Math.hypot(point.x-player.x,point.z-player.z))+' m · '+point.title:'Ort für Marke wählen',360,56,'bold 20px monospace',point?'#66327c':ink);
  line(34,85,766,85,ink,3);
  c.save();c.beginPath();c.rect(34,108,430,660);c.clip();
  c.fillStyle='#d4d6be';c.fillRect(34,108,430,660);
  c.translate(x0,y0);c.scale(k,k);
  c.fillStyle='#afc6bc';c.fillRect(-34,-100,74,84);
  for(let i=-100;i<=40;i+=10)line(-45,i,45,i,'#19363526',.22);
  for(let i=-40;i<=40;i+=10)line(i,-100,i,40,'#19363526',.22);
  c.strokeStyle='#f9f1db';c.lineWidth=5;c.beginPath();
  for(let z=-70;z<39;z++)c.lineTo(roadX(z),z);
  c.stroke();
  c.fillStyle='#516462';c.fillRect(-38,-97,4,120);c.fillRect(3,14,9,6);
  for(const {x,z,w,d} of world.houses)c.fillRect(x-w/2,z-d/2,w,d);
  c.fillRect(-12,-90,10,12);c.fillRect(-10,-78,6,6);
  c.restore();
  world.clues.forEach(({x,z},i)=>{
    const px=x0+x*k,py=y0+z*k;
    if(Math.hypot(x-player.x,z-player.z)<9){
      const offset=px<390?46:-46;
      line(px,py,px+offset,py,ink,2);
      marker(px+offset,py,i);
    }else marker(px,py,i);
  });
  let trailLabel='';
  if(log.trail===1||log.trail===2){
    const source=log.trail===1?trace:world.clues[0];
    const distance=Math.round(Math.hypot(source.x-player.x,source.z-player.z));
    trailLabel=(log.trail===1?'Nadir · Signal':'Nadir · Funk')+' · '+distance+' m';
    const px=x0+source.x*k,py=y0+source.z*k;
    c.beginPath();c.arc(px,py,25,0,2*Math.PI);
    c.strokeStyle='#0b686a';c.lineWidth=4;c.stroke();
    line(px+24,py,px+48,py,'#0b686a',2);
    text('NADIR',px+53,py+6,'bold 17px monospace','#0b686a');
    text(trailLabel,496,655,'bold 18px monospace','#0b686a');
  }
  const light=signals[log.reply];
  if(light&&!log.answered){
    const px=x0+light.x*k,py=y0+light.z*k;
    const distance=Math.round(Math.hypot(light.x-player.x,light.z-player.z));
    const label='Lotte · Licht · '+distance+' m';
    trailLabel+=' '+label;
    c.beginPath();c.arc(px,py,12,0,2*Math.PI);
    c.fillStyle='#883851';c.fill();c.strokeStyle=paper;c.lineWidth=3;c.stroke();
    line(px,py,px+24,py-24,'#883851',2);
    text('LOTTE',px+27,py-20,'bold 18px monospace','#883851');
    text(label,496,681,'bold 18px monospace','#883851');
  }
  if(point){
    const px=x0+point.x*k,py=y0+point.z*k;
    c.save();
    if(route){
      c.beginPath();
      c.moveTo(x0+player.x*k,y0+player.z*k);
      for(const p of route)c.lineTo(x0+p.x*k,y0+p.z*k);
      c.lineJoin='round';c.lineWidth=7;c.strokeStyle=paper;c.stroke();
      c.lineWidth=3.5;c.strokeStyle='#66327c';c.stroke();
    }else{
      c.setLineDash([7,5]);
      line(x0+player.x*k,y0+player.z*k,px,py,'#66327c',3);
    }
    c.restore();
    c.beginPath();c.arc(px,py,22,0,2*Math.PI);
    c.strokeStyle='#66327c';c.lineWidth=4;c.stroke();
    if(point.id==='pin'){c.fillStyle='#66327c';c.fillRect(px-4,py-4,8,8)}
  }
  c.save();c.translate(x0+player.x*k,y0+player.z*k);c.rotate(-yaw);
  c.beginPath();c.moveTo(0,-18);c.lineTo(11,12);c.lineTo(0,7);c.lineTo(-11,12);c.closePath();
  c.strokeStyle='white';c.lineWidth=5;c.stroke();c.fillStyle='#e34124';c.fill();c.restore();
  text('↑ N',96,702,'bold 23px monospace');
  line(58,743,155,743,ink,4);text('20 m',167,750);
  text('EINSATZORTE',496,140,'bold 24px monospace');
  world.clues.forEach(({x,z,found},i)=>{
    const y=200+i*118;
    marker(514,y,i);
    text(labels[i],547,y+8,'bold 25px Georgia');
    text(Math.round(Math.hypot(x-player.x,z-player.z))+' m Luftlinie',547,y+39,'19px monospace');
    text(i===next?'NÄCHSTES ZIEL':found?'UNTERSUCHT':'OFFEN',547,y+68,'bold 19px monospace',i===next?accent:found?done:ink);
    line(496,y+87,766,y+87,'#43504b66');
  });
  text('▲  Standort',495,718,'bold 23px monospace',accent);
  text(route?'━ Fußweg':point?'┄ Nur Luftlinie':'Angaben in Luftlinie',495,754,'18px monospace',route?'#66327c':ink);
  line(34,791,766,791,ink,2);
  const goal=tracking?'Beobachte den Himmel über dem See':log.objective();
  text(goal,34,839,'bold 23px Georgia',accent);
  if(!touch)text('M · Zurück',632,839,'20px monospace');
  canvas.setAttribute('aria-label',goal+'. '+trailLabel+' '+world.clues.map(({x,z},i)=>labels[i]+' '+Math.round(Math.hypot(x-player.x,z-player.z))+' m').join(', '));
  return {x:(x0+player.x*k)/canvas.width,y:(y0+player.z*k)/canvas.height};
}
