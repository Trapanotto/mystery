import * as T from '../vendor/three.js';
import {createGlowSpriteTexture} from './textures.js';

export const signals=[
  {x:-31.2,y:1,z:-38,color:0xff9740,hint:'An der Staumauer blinkt ein Licht nördlich des Pegels.',
    result:'Drei kurze Lichtzeichen vom Damm. Lotte hat den Leitstand erreicht. Auf der Frequenz der Wache liest sie die Namen der Geretteten vor.'},
  {x:13.57,y:-3.85,z:-65.57,color:0x94deff,hint:'Im Fenster des Hauses mit dem Projektor blinkt ein Licht.',
    result:'Im Fenster flackert ein letztes Bild. Lotte löst den Film aus der Kamera und hebt ihn ins Licht. Die Straße auf dem Negativ ist leer.'}
];

export function lightNote(log){
  const signal=signals[log.reply];
  if(!signal)return '';
  return log.answered?signal.result:signal.hint+' Folge der Karte (M) und richte die Taschenlampe (F) darauf.';
}

export function lightAim(camera,signal){
  const delta=new T.Vector3().subVectors(signal,camera.position);
  const distance=delta.length();
  if(distance>15||distance<.1)return false;
  return camera.getWorldDirection(new T.Vector3()).dot(delta.normalize())>.977;
}

// Check opaque obstacles only when the signal is about to be acknowledged.
export function lineClear(scene,camera,signal){
  const line=new T.Vector3().subVectors(signal,camera.position);
  const ray=new T.Raycaster(camera.position,line.clone().normalize(),.08,line.length()-.1);
  const meshes=[];
  scene.traverseVisible(o=>{
    if(o.isMesh&&!o.material.transparent&&o.material.visible!==false)meshes.push(o);
  });
  return !ray.intersectObjects(meshes,false).length;
}

export function answerLight(scene,log,audio){
  let lamp,flare,progress=0,finish=-1,last=-1;
  return (dt,time,camera,torch,inside,toast)=>{
    const signal=signals[log.reply];
    if(!signal||log.answered&&finish<0)return '';
    if(!lamp){
      const map=createGlowSpriteTexture('white','rgba(255,255,255,.28)');
      const glow=()=>{
        const sprite=new T.Sprite(new T.SpriteMaterial({map,blending:T.AdditiveBlending,
          color:signal.color,transparent:true,depthWrite:false,fog:false}));
        sprite.position.copy(signal);
        scene.add(sprite);
        return sprite;
      };
      lamp=glow();flare=glow();
    }
    const d=camera.position.distanceTo(signal);
    const elapsed=finish<0?time%4.8:time-finish;
    if(finish>=0&&elapsed>3){
      scene.remove(lamp,flare);
      lamp.material.map.dispose();lamp.material.dispose();flare.material.dispose();
      finish=-1;return '';
    }
    const beat=finish<0?.89:.63;
    const pulse=elapsed<beat*3?Math.sin(Math.PI*(elapsed%beat)/beat)**4:0;
    const power=.18+pulse*.82;
    lamp.scale.setScalar(1.05+1.8*power);
    lamp.material.opacity=power;
    flare.scale.set(2.4+4*power,.12,1);
    flare.material.opacity=power*.72;
    if(finish>=0)return '';
    if(inside||d>15){progress=0;return ''}
    if(pulse>.85&&time-last>.65){last=time;audio.tracePulse(1-d/18)}
    if(!lightAim(camera,signal)){progress=0;return 'Lotte · Blinklicht suchen'}
    if(!torch){progress=0;return '[F] Mit der Taschenlampe antworten'}
    progress+=dt;
    if(progress>=2){
      if(!lineClear(scene,camera,signal)){progress=0;return 'Sicht verdeckt · Standort wechseln'}
      log.answer();finish=time;audio.rewindBell(0);toast(signal.result);
      return '';
    }
    return 'Licht halten · '+Math.floor(progress*50)+' %';
  };
}
