import * as T from '../vendor/three.js';
import {randomSource} from './terrain.js';

export const punchPoint={id:'clock',x:8.14,z:14.57,title:'Stechuhr · Werk 04'};
export const punchHint='An der Rückwand der offenen Halle hängt eine Stechuhr. Stemple die Abfahrtszeit deines Fahrscheins.';
export const punchFinding='16. X. 1962 · 23:47 · Dienstbeginn. Neben deiner Nummer 4417 steht „Fahrer“. Die Karte ist auf beiden Seiten mit derselben Uhrzeit gestempelt.';
export function clockwork(line){
  let mode='idle',minute=59,elapsed=0;
  return {
    get mode(){return mode},
    get minute(){return line.stamped?47:minute},
    clear(){mode='idle';minute=59;elapsed=0},
    tick(dt){
      if(mode!=='winding')return false;
      elapsed+=dt;
      const next=59-Math.floor(elapsed/.65)%60;
      if(minute===next)return false;
      minute=next;return true;
    },
    input(key){
      if(!line.traced||line.stamped)return;
      if(key==='KeyE'){
        if(mode==='idle'){mode='winding';return 'start'}
        if(mode==='winding'){mode='held';return 'hold'}
        if(minute!==47)return 'miss';
        if(line.stamp()){mode='idle';return 'done'}
      }
      if(mode==='held'&&(key==='ArrowLeft'||key==='ArrowRight')){
        minute=(minute+(key==='ArrowLeft'?59:1))%60;
        return 'adjust';
      }
    }
  };
}
function print(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d'),random=randomSource();
  c.fillStyle='#e7d5ac';c.fillRect(0,0,w,h);c.textAlign='center';
  c.fillStyle='#322820';draw(c);
  c.fillStyle='#391d1036';
  for(let i=0;i<5400;i++)c.fillRect(random()*w,random()*h,random()*3,random()*3);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshStandardMaterial({map,roughness:.82,emissiveMap:map,emissive:0xffc48a,emissiveIntensity:.25});
}
function machine(scene){
  const group=new T.Group();group.position.set(punchPoint.x,1.58,14.155);scene.add(group);
  const brass=new T.MeshStandardMaterial({color:0xad7945,metalness:.68,roughness:.36});
  const dark=new T.MeshStandardMaterial({color:0x151611,roughness:.4});
  const enamel=new T.MeshStandardMaterial({color:0x24423e,metalness:.33,roughness:.32});
  function add(g,m,x,y,z){
    const obj=new T.Mesh(g,m);obj.position.set(x,y,z);group.add(obj);return obj;
  }
  const outline=new T.Shape();
  outline.moveTo(-.32,-.46);outline.lineTo(.32,-.46);outline.lineTo(.32,.17);
  outline.absarc(0,.17,.32,0,Math.PI,false);outline.closePath();
  add(new T.ExtrudeGeometry(outline,{depth:.16,bevelThickness:.022,bevelSize:.018,bevelSegments:4}),enamel,0,0,.025);
  add(new T.TorusGeometry(.264,.024,10,64),brass,0,.15,.223);
  const dial=print(512,512,c=>{
    c.font='bold 46px Georgia';
    for(let i=0;i<60;i++){
      const a=i*Math.PI/30;
      c.save();c.translate(256,256);c.rotate(a);
      c.fillRect(-2,-236,4,i%5?10:22);c.restore();
      if(i%5===0)c.fillText(String(i/5||12),256+179*Math.sin(a),271-179*Math.cos(a));
    }
    c.font='bold 18px monospace';c.fillText('WERK 04',256,190);c.fillText('ALTGRUND',256,332);
  });
  add(new T.CircleGeometry(.252,64),dial,0,.15,.218);
  const pointer=(w,h,z)=>add(new T.BoxGeometry(w,h,.009).translate(0,h*.35,0),dark,0,.15,z);
  const hour=pointer(.021,.165,.231),long=pointer(.012,.257,.243);
  add(new T.SphereGeometry(.019,12,8),brass,0,.15,.25);
  const tray=add(new T.BoxGeometry(.52,.087,.17),brass,0,-.287,.277);
  add(new T.BoxGeometry(.435,.012,.036),dark,0,-.24,.286);
  const card=add(new T.PlaneGeometry(.346,.187),print(512,276,c=>{
    c.font='bold 33px monospace';c.fillText('WERK 04   16.X.1962',256,49);
    c.fillRect(16,70,480,4);c.fillStyle='#812d18';c.font='bold 48px monospace';
    c.fillText('4417 · FAHRER',256,140);c.fillText('23:47',256,211);
  }),0,-.156,.287);
  const lamp=add(new T.SphereGeometry(.026,14,10),new T.MeshBasicMaterial(),0,-.398,.212);
  return (minute,mode,done,t,visible)=>{
    group.visible=visible;
    if(!visible)return;
    long.rotation.z=-minute*Math.PI/30;hour.rotation.z=-(11+minute/60)*Math.PI/6;
    card.visible=done;
    tray.position.y=-.287+(mode==='winding'?.004*Math.sin(t*39):0);
    lamp.material.color.setHex(done?0x7bffe0:mode==='held'?0xff7044:0xffbc59);
    lamp.material.color.multiplyScalar(mode==='winding'?2+Math.sin(t*5):1.8);
  };
}

export function timeclock(scene,line,audio){
  const gear=clockwork(line),dir=new T.Vector3();
  let draw,near=false;
  return {
    input(key,toast){
      if(!near)return;
      const result=gear.input(key);
      if(result==='miss')toast('Falsche Zeit · Prüfe den Fahrschein unter J → Einsatz.');
      if(result==='done'){audio.rewindBell(0);toast('4417 · FAHRER · Stempelkarte im Protokoll unter J')}
      if(result==='adjust')audio.clockTick();
      else if(result)audio.interact(result==='done'?3:0);
      return result;
    },
    update(dt,t,camera,blocked){
      if(!line.traced)return '';
      const p=camera.position,d=Math.hypot(p.x-punchPoint.x,p.z-14.4);
      near=!blocked&&p.x>6.85&&p.z>14.3&&d<2.85;
      if(!near)gear.clear();
      if(d<16&&!draw)draw=machine(scene);
      if(gear.tick(dt))audio.clockTick();
      draw?.(gear.minute,gear.mode,line.stamped,t,d<16);
      if(!near||line.stamped)return '';
      const time='23:'+String(gear.minute).padStart(2,'0');
      if(gear.mode==='idle'){
        camera.getWorldDirection(dir);
        return dir.z<-.3?'[E] Fahrschein in die Stechuhr stecken':'Stechuhr an der Rückwand · E';
      }
      if(gear.mode==='winding')return time+' · [E] Uhr anhalten · Gesucht ist die Abfahrt';
      return time+' · [← →] Minute ändern · [E] Stempeln';
    }
  };
}
