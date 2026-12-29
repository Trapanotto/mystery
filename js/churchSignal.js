import * as T from '../vendor/three.js';
import {createGlowSpriteTexture} from './textures.js';

export const relayPoint={id:'beacon',title:'Kirchplatz · Lichtzeichen',x:-4.97,z:-70.1};
export const finding=order=>order==='ridge'?
  '00:07 · Vier Lampen. „Ich habe die drei oben gesehen. Die vierte Lampe lasse ich für dich an, Fahrer.“':
  '00:07 · Vier Lampen. „Wir sind zu viert durch die Sakristei hinaus. Wer fährt jetzt den Wagen?“';
export function circuit(order){
  const start=order==='ridge'?7:14;
  let bits=start;
  return {
    get bits(){return bits},
    press(key){
      if(bits===15)return;
      if(key==='KeyE'){bits=start;return 'reset'}
      const mask={Digit1:3,Digit2:7,Digit3:14,Digit4:12}[key];
      if(!mask)return;
      bits^=mask;
      return bits===15?'done':'switch';
    }
  };
}

// Four porcelain sockets in a single weathered cast iron enclosure.
function panel(scene){
  const root=new T.Group();
  root.position.set(relayPoint.x,-4.18,-71.50);
  scene.add(root);
  const metal=new T.MeshStandardMaterial({color:0x423d34,roughness:.57,metalness:.42});
  const brass=new T.MeshStandardMaterial({color:0xc5904d,roughness:.38,metalness:.54});
  function part(g,m,x,y,z){
    const mesh=new T.Mesh(g,m);
    mesh.position.set(x,y,z);root.add(mesh);return mesh;
  }
  part(new T.BoxGeometry(1.24,.61,.16),metal,0,0,0);
  part(new T.BoxGeometry(1.32,.045,.4),metal,0,.33,.08).rotation.x=.12;
  const map=createGlowSpriteTexture(),lamps=[];
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.294;
    part(new T.TorusGeometry(.112,.016,8,32),brass,x,.078,.093);
    const glass=new T.MeshStandardMaterial({color:0x834321,emissive:0xffa237,roughness:.17});
    part(new T.SphereGeometry(.103,28,16),glass,x,.078,.09).scale.z=.68;
    const glow=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,blending:T.AdditiveBlending,color:0xff9d48}));
    glow.position.set(x,.078,.18);glow.scale.setScalar(.64);root.add(glow);
    part(new T.TorusGeometry(.043,.012,6,20),brass,x,-.162,.091);
    const lever=part(new T.CylinderGeometry(.019,.026,.138,12),brass,x,-.162,.14);
    lamps.push({glass,glow,lever});
  }
  return {root,show(bits,t,done){
    for(let i=0;i<4;i++){
      const {glass,glow,lever}=lamps[i],on=bits&(1<<i);
      const level=done?.85:on?.65+.35*Math.sin(t*4-i*.7):0;
      glass.emissiveIntensity=level*4;
      glow.material.opacity=level;
      lever.rotation.x=on?.94:2.2;
    }
  }};
}

export function churchSignal(scene,log,audio,world){
  let board,puzzle,near=false;
  const eye=new T.Vector3(),direction=new T.Vector3();
  return {
    input(key,toast){
      if(!near||log.lit)return;
      const result=puzzle.press(key);
      if(result==='done'){
        log.lightBeacon();world.ring(0);audio.rewindBell(0);toast(finding(log.order));
      }else if(result)audio.clockTick();
      return result;
    },
    update(camera,t,blocked){
      near=false;
      const distance=Math.hypot(camera.position.x-relayPoint.x,camera.position.z+71.50);
      if(distance>38){if(board)board.root.visible=false;return ''}
      board??=panel(scene);
      if(log.order)puzzle??=circuit(log.order);
      board.root.visible=true;
      board.show(log.lit?15:puzzle?.bits??0,t,log.lit);
      if(blocked||distance>2.7||camera.position.z<-71.40)return '';
      eye.subVectors(board.root.position,camera.position).normalize();
      if(camera.getWorldDirection(direction).dot(eye)<.72)return '';
      if(!log.order)return distance<1.8?'Linie 4417 · Kein Fahrbefehl empfangen':'';
      near=true;
      if(log.lit)return 'Kirchplatz · Alle vier Lampen brennen · J';
      const lamps=[0,1,2,3].map(i=>puzzle.bits&(1<<i)?'●':'○').join(' ');
      return lamps+' · [1–4] Lampe und Nachbarn umschalten · Alle einschalten · [E] Zurücksetzen';
    }
  };
}
