import {glassPrint,rearGuide} from './rearGlass.js';
import {brakeState,brakeMist} from './brakeMist.js';
import * as T from '../vendor/three.js';
import {roadX,ground,randomSource} from './terrain.js';
import {createGlowSpriteTexture} from './textures.js';

export const stop={id:'bus',title:'Linie 4417 · Haltestelle',x:-1.16,z:-36.5};
const key='reservoir.bus.1';
export function service(store){
  let ticket=false,elapsed=-1;
  let stage=0;
  try{
    store??=globalThis.localStorage;
    const saved=store.getItem(key);
    ticket=/^313(:[0-6])?$/.test(saved);
    if(ticket)stage=Number(saved.split(':')[1]||0);
  }catch{}
  function advance(){stage++;try{store.setItem(key,'313:'+stage)}catch{}}
  return {
    get ticket(){return ticket},
    get punches(){return Math.min(stage,3)},
    get recorded(){return stage>=4},
    get traced(){return stage>=5},
    get stamped(){return stage===6},
    stamp(){if(stage!==5)return false;advance();return true},
    trace(){if(stage!==4)return false;advance();return true},
    punch(){if(!ticket||stage>=3)return false;advance();return true},
    record(){if(stage!==3)return false;advance();return true},
    get active(){return elapsed>=0},
    reset(){stage=0;ticket=false;elapsed=-1;try{store.removeItem(key)}catch{}},
    call(){if(elapsed<0)elapsed=0},
    take(){
      if(elapsed<7||elapsed>=23||ticket)return false;
      ticket=true;elapsed=21;
      try{store.setItem(key,'313')}catch{}
      return true;
    },
    tick(dt){
      if(elapsed<0)return;
      const last=elapsed;
      elapsed+=dt;
      if(elapsed>=30){elapsed=-1;return}
      const z=-39-21*Math.max(0,1-elapsed/7)**2+13*Math.max(0,(elapsed-23)/7)**2;
      return {time:elapsed,x:roadX(z),z,yaw:Math.atan2(roadX(z+2)-roadX(z-2),4),
        opacity:T.MathUtils.smoothstep(elapsed,0,2)*(1-T.MathUtils.smoothstep(elapsed,27,30)),
        waiting:elapsed>=7&&elapsed<23,arrived:last<7&&elapsed>=7,leaving:last<23&&elapsed>=23};
    }
  };
}

// Rounded enamel shell. Four elevations share one atlas and one draw.
function coach(){
  const group=new T.Group(),rnd=randomSource();
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024;
  const c=canvas.getContext('2d');
  function rect(x,y,w,h,color,r=0){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function label(s,x,y,size){
    c.fillStyle='#ffdf98';c.font='bold '+size+'px monospace';c.textAlign='center';c.fillText(s,x,y);
  }
  function pane(x,y,w,h,passenger){
    rect(x-5,y-5,w+10,h+10,'#322f27',17);
    const g=c.createLinearGradient(x,y,x+w*.25,y+h);
    g.addColorStop(0,'#f7e7b5');g.addColorStop(.46,'#d89a52');g.addColorStop(1,'#463730');
    rect(x,y,w,h,g,13);
    if(passenger){
      const a=x+w*(.4+.19*rnd()),b=y+h*(.41+.17*rnd());
      c.fillStyle='#231f1c';
      c.beginPath();c.ellipse(a,b,15+rnd()*6,23,rnd()*.5-.25,0,7);c.fill();
      rect(a-10,b+14,20,26,'#231f1c');
      const shoulder=28+rnd()*10;
      rect(a-shoulder,b+24,2*shoulder,y+h-b-24,'#231f1c',18);
      if(rnd()>.66)rect(a-25,b-12,50,6,'#231f1c',3);
    }
    rect(x,y+30,w,5,'#282822');rect(x+5,y+2,8,h-6,'#fffeea44',4);
  }
  function paint(order){
    for(let i=0;i<4;i++){
      c.save();c.translate(i<2?0:1120,(i%2)*512);
      const w=i<2?1120:416;
      rect(0,0,w,512,'#c1ac81');rect(0,273,w,239,'#1a4647');
      rect(0,283,w,8,'#e9c37e');rect(0,453,w,9,'#878378');rect(0,470,w,42,'#141c21');
      if(i<2){
        for(let j=0;j<8;j++){
          const k=i?7-j:j,x=48+k*129;
          if(j===0){
            rect(x-5,74,126,394,'#202627',6);
            for(let b=0;b<2;b++)pane(x+4+57*b,85,48,294,false);
            rect(x,432,115,6,'#e8b968');
          }else pane(x,84,108,160,order==='ridge'?false:order==='village'?[1,2,4,7].includes(j):j!==3&&j!==6);
        }
        for(const x of [213,907]){
          c.beginPath();c.arc(x,499,102,Math.PI,2*Math.PI);
          c.fillStyle='#0c1215';c.fill();c.lineWidth=6;c.strokeStyle='#565754';c.stroke();
        }
        for(let x=25;x<1110;x+=23)for(const y of [61,263,298]){
          rect(x,y,3,4,'#18160f90');rect(x,y,3,1,'#fffcde99');
        }
        for(const x of [346,766]){
          rect(x,307,3,138,'#0d141899');rect(x+3,307,1,138,'#eadbbc88');
          rect(x+13,327,37,9,'#181e1c',4);rect(x+14,328,35,3,'#ad9f85');
        }
        rect(443,315,234,51,'#172726',6);label(order==='ridge'?'PASSHÖHE':'ALTGRUND',560,354,38);
        for(let j=0;j<7;j++)rect(812,337+j*10,106,5,'#102022');
      }else{
        rect(82,36,252,55,'#181e1c',7);label(i===2?(order==='ridge'?'LEERFAHRT':order==='village'?'KIRCHE':'4417  WERK'):'4417',208,77,36);
        pane(43,110,157,140,i===2&&order!=='ridge');pane(216,110,157,140,false);
        for(let j=0;j<9;j++)rect(117,316+12*j,182,5,'#858276');
      }
      for(let j=0;j<3200;j++)rect(rnd()*w,rnd()*512,1+rnd()*3,2+rnd()**6*77,'#120e081a');
      for(let j=0;j<80;j++)rect(rnd()*w,446+rnd()*36,2+rnd()*10,1+rnd()*5,'#74341896');
      const wash=c.createLinearGradient(0,0,0,512);
      wash.addColorStop(0,'#1b273066');wash.addColorStop(.25,'#1b273000');
      wash.addColorStop(.56,'#1b27301a');wash.addColorStop(1,'#061622ca');
      rect(0,0,w,512,wash);
      c.restore();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const geo=new T.BoxGeometry(2.4,2.68,7.3,16,18,44);
  const {position,normal,uv}=geo.attributes,p=new T.Vector3(),q=new T.Vector3(),half=new T.Vector3(.94,1.08,3.39);
  const lower=half.clone().negate();
  for(let i=0;i<position.count;i++){
    const side=normal.getX(i),front=normal.getZ(i);
    const u=side?uv.getX(i)*1120:1120+uv.getX(i)*416;
    const v=side||front?uv.getY(i)*512+(side>0||front>0?512:0):1004;
    uv.setXY(i,(side||front?u:500)/1536,v/1024);
    p.fromBufferAttribute(position,i);
    q.copy(p).clamp(lower,half);p.sub(q).normalize();
    normal.setXYZ(i,p.x,p.y,p.z);q.addScaledVector(p,.26);position.setXYZ(i,q.x,q.y,q.z);
  }
  geo.computeBoundingSphere();
  const enamel=new T.MeshBasicMaterial({map,transparent:true});
  const body=new T.Group();group.add(body);
  const shell=new T.Mesh(geo,enamel);shell.position.y=1.76;shell.renderOrder=-1;body.add(shell);
  const vent=brakeMist(group);
  const rubber=new T.MeshBasicMaterial({color:0x111515,transparent:true});
  const chrome=new T.MeshStandardMaterial({color:0xabab98,metalness:.62,roughness:.38,transparent:true});
  const light=new T.MeshBasicMaterial({color:new T.Color(5,3.1,1.4),transparent:true});
  const glow=createGlowSpriteTexture();
  const haze=new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false,color:0xffcb82});
  function parts(geometry,material,poses,parent=group){
    const mesh=new T.InstancedMesh(geometry,material,poses.length);
    poses.forEach((a,i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(...a)));
    parent.add(mesh);
  }
  const shade=new T.MeshBasicMaterial({color:0x050809,map:glow,transparent:true,depthWrite:false});
  const axles=[-1,1].flatMap(s=>[-2.26,2.26].map(z=>[s,.51,z]));
  parts(new T.CylinderGeometry(.51,.51,.32,32).rotateZ(Math.PI/2),rubber,axles.map(([s,y,z])=>[s*1.07,y,z]));
  parts(new T.CylinderGeometry(.29,.29,.04,24).rotateZ(Math.PI/2),chrome,axles.map(([s,y,z])=>[s*1.24,y,z]));
  parts(new T.PlaneGeometry(5.4,13).rotateX(-Math.PI/2),shade,[[0,.012,0]]);
  parts(new T.PlaneGeometry(1.6,2.5).rotateX(-Math.PI/2),shade,axles.map(([s,y,z])=>[s*1.07,.012,z]));
  parts(new T.TorusGeometry(.31,.025,8,32).rotateY(Math.PI/2),chrome,axles.map(([s,y,z])=>[s*1.23,y,z]));
  parts(new T.SphereGeometry(.15,16,10).scale(.62,1,1),chrome,axles.map(([s,y,z])=>[s*1.25,y,z]));
  parts(new T.CylinderGeometry(.027,.027,.02,8).rotateZ(Math.PI/2),rubber,axles.flatMap(([s,y,z])=>
    Array.from({length:8},(_,i)=>[s*1.266,y+.218*Math.sin(i*Math.PI/4),z+.218*Math.cos(i*Math.PI/4)])));
  parts(new T.BoxGeometry(2.32,.14,.16),chrome,[-3.65,3.65].map(z=>[0,.58,z]));
  parts(new T.SphereGeometry(.145,16,10),light,[-.84,.84].map(x=>[x,1.02,3.64]));
  const sides=[-1,1],tail=new T.MeshBasicMaterial({transparent:true});
  parts(new T.TorusGeometry(.555,.041,8,32,Math.PI).rotateY(Math.PI/2),rubber,axles.map(([s,y,z])=>[s*1.206,y,z]),body);
  parts(new T.TorusGeometry(.167,.025,8,28),chrome,sides.map(s=>[s*.84,1.02,3.64]),body);
  parts(new T.BoxGeometry(.46,.03,.036),chrome,sides.map(s=>[s*1.32,2.53,3.15]),body);
  parts(new T.BoxGeometry(.038,.34,.038),chrome,sides.map(s=>[s*1.52,2.38,3.15]),body);
  parts(new T.SphereGeometry(1,16,12).scale(.123,.207,.056),rubber,sides.map(s=>[s*1.52,2.23,3.15]),body);
  parts(new T.SphereGeometry(.096,12,8).scale(1,1,.6),tail,sides.map(s=>[s*.86,1.02,-3.65]),body);
  parts(new T.BoxGeometry(.042,.028,6.82),chrome,sides.flatMap(s=>[1.13,1.63,2.8].map(y=>[s*1.21,y,0])),body);
  for(const x of [-.84,.84]){
    const lamp=new T.Sprite(haze);lamp.position.set(x,1.02,3.81);lamp.scale.setScalar(2.6);group.add(lamp);
  }
  return {group,route(order){paint(order);map.needsUpdate=true},fade(a,time){
    const {age,pitch,brake}=brakeState(time);
    vent(age,a);body.rotation.x=pitch;
    tail.color.setRGB(.66+4*brake,.025,.008);
    for(const m of [enamel,rubber,chrome,light,haze,tail])m.opacity=a;
    shade.opacity=a*.95;
    enamel.opacity=a*.96;
    return brake;
  }};
}

export function busStop(scene,audio,road,log){
  const line=service(),root=new T.Group();
  root.position.set(stop.x,ground(stop.x,stop.z),stop.z);scene.add(root);
  const steel=new T.MeshStandardMaterial({color:0x645e50,roughness:.6});
  const pole=new T.Mesh(new T.CylinderGeometry(.036,.052,2.6,12),steel);pole.position.y=1.3;root.add(pole);
  const sign=document.createElement('canvas');sign.width=sign.height=256;
  const c=sign.getContext('2d');
  c.fillStyle='#274931';c.fillRect(0,0,256,256);c.fillStyle='#edc769';c.beginPath();c.arc(128,128,109,0,7);c.fill();
  c.fillStyle='#274931';c.font='bold 155px sans-serif';c.textAlign='center';c.fillText('H',128,166);
  c.font='bold 37px monospace';c.fillText('4417',128,209);
  const map=new T.CanvasTexture(sign);map.colorSpace=T.SRGBColorSpace;
  const disk=new T.Mesh(new T.CircleGeometry(.37,36),new T.MeshStandardMaterial({map,side:T.DoubleSide,emissiveMap:map,emissiveIntensity:.25,emissive:0xffffff}));
  disk.position.set(0,2.48,.053);root.add(disk);
  let model,painted,print,holding=false,near=false,waiting=false;
  return {
    line,
    focus(camera,active){
      holding=false;
      if(print)print.visible=false;
      if(!active||!waiting||!log?.lit)return null;
      const guide=rearGuide(camera,model.group);
      if(!guide)return null;
      print??=glassPrint(model.group,log.order);
      print.visible=holding=true;
      return guide;
    },
    use(){
      if(!near)return;
      if(!line.active){line.call();audio.interference();return 'Linie 4417 · Schau nach Norden zur Kirche.'}
      if(waiting&&line.take()){audio.rewindBell(0);return 'Fahrschein 313 · Auf der Rückseite steht deine Dienstnummer. Siehe J.'}
    },
    update(dt,player,enabled,toast){
      near=enabled&&Math.hypot(player.x-stop.x,player.z-stop.z)<3.1;
      root.visible=player.distanceToSquared(root.position)<55**2;
      const state=line.tick(holding?0:dt);
      waiting=!!state?.waiting;
      let brake=0;
      if(state){
        if(!model){model=coach();scene.add(model.group)}
        const order=log?.order??null;
        if(painted!==order){model.route(order);painted=order}
        model.group.visible=true;
        model.group.position.set(state.x,-5.945,state.z);model.group.rotation.y=state.yaw;
        brake=model.fade(state.opacity,state.time);
        if(state.arrived||state.leaving)audio.busBrake(state.arrived,order);
        if(state.arrived&&order&&near)toast(order==='ridge'?'Leerfahrt · Kein Fahrgast. Auf dem Schild steht „Passhöhe“.':'Vier Gestalten hinter Glas. Das Klopfen kommt von innen.');
      }else if(model)model.group.visible=false;
      road.coach(state?model.group:null,state?.opacity,brake);
      if(!near)return '';
      if(!line.active)return '[E] Linie 4417 rufen';
      if(waiting&&!line.ticket)return '[E] Fahrschein nehmen';
      return '';
    }
  };
}
