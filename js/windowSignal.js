import * as T from '../vendor/three.js';

export const endings=[
  '„Lotte, lauf zum Damm!“ Im Rauschen hörst du ihre Schritte. Dann eine zweite Stimme. „Sie ist hier oben. Wer spricht da unten?“',
  '„Lotte, stell die Kamera ab!“ Der Film stoppt. Im stillen Werk klopft es dreimal von innen gegen das Glas. „Jetzt bist du dran.“'
];
export function windowNote(log){
  if(log.reply!==null)return endings[log.reply];
  if(log.canWarn)return 'Werk 04 · Schau im Funkraum durch die Scheibe gegenüber dem Schreibtisch. Mit E kannst du Lotte antworten.';
  return 'Empfange die Meldungen aus Pegelhaus und Sakristei. Untersuche die Flutung am Pegel und das rückwärts laufende Band in der Kirche.';
}

export function atGlass(player,yaw,pitch){
  if(player.x<4.1||player.x>6.29||player.z<17.2||player.z>19.7)return false;
  const dz=20-player.z;
  if(Math.cos(yaw)>-.65)return false;
  return Math.abs(player.x+Math.tan(yaw)*dz-5)<1.36&&
    Math.abs(player.y+Math.tan(pitch)*dz/(-Math.cos(yaw))-2)<.9;
}

// A condensation layer just inside the south pane of Werk 04.
function condensation(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  let seed=4417;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const wash=c.createRadialGradient(510,280,50,510,280,540);
  wash.addColorStop(0,'#accad8dc');wash.addColorStop(.7,'#96b6bd93');wash.addColorStop(1,'#96b6bd00');
  c.fillStyle=wash;c.fillRect(0,0,1024,512);
  for(let i=0;i<5600;i++){
    const x=rand()*1024,y=rand()*512,r=rand()**4*3+.3;
    c.fillStyle='#1d393e36';c.beginPath();c.ellipse(x,y,r,r*1.4,0,0,7);c.fill();
    c.fillStyle='#f6ffff80';c.fillRect(x-r/2,y,r,.75*r);
    if(i%83===0){c.fillStyle='#183c4825';c.fillRect(x,y,2,rand()*140)}
  }
  c.translate(512,238);c.rotate(-.05);
  c.textAlign='center';c.font='italic bold 102px Georgia';
  c.fillStyle='#172c30';c.fillText('Hörst du mich?',0,0);
  c.font='italic 67px Georgia';c.fillText('Lotte   ·   23:47',0,98);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const pane=new T.Mesh(new T.PlaneGeometry(3.08,1.57),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,toneMapped:false
  }));
  pane.rotation.y=Math.PI;pane.position.set(5,2,19.95);
  pane.renderOrder=4;
  return pane;
}

export function windowSignal(scene,log,audio){
  let pane,choice=null,looking=false,opacity=0;
  return {
    update(dt,player,yaw,pitch){
      if(!log.canWarn)return '';
      const near=player.z>14&&player.z<20&&player.x>3.4&&player.x<6.6;
      if(near&&!pane){pane=condensation();scene.add(pane)}
      if(pane){
        opacity=T.MathUtils.clamp(opacity+dt*(near?.85:-2),0,1);
        pane.visible=opacity>0;
        pane.material.opacity=opacity;
      }
      looking=near&&atGlass(player,yaw,pitch);
      if(!looking){choice=null;return ''}
      if(log.reply!==null)return '[E] Funkantwort nachlesen';
      if(choice===null)return '[E] Lotte antworten';
      if(choice===-1)return '← Zum Damm laufen · Kamera abstellen →';
      return (choice===0?'„Lauf zum Damm!“':'„Stell die Kamera ab!“')+' · [E] Senden · ← → Ändern';
    },
    key(code,toast){
      if(!looking)return false;
      if(choice!==null&&(code==='ArrowLeft'||code==='ArrowRight')){
        choice=code==='ArrowLeft'?0:1;
        audio.interact(2);return true;
      }
      if(code!=='KeyE')return false;
      if(log.reply!==null){toast(endings[log.reply]);return true}
      if(choice===null){choice=-1;audio.interference()}
      else if(choice>=0){
        log.warn(choice);choice=null;audio.rewindBell(0);
        toast(endings[log.reply]+' · Lichtsignal auf der Karte · M');
      }
      return true;
    }
  };
}
