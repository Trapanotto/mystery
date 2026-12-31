import {mapController} from './mapController.js';
import {touchControls,touchGuide} from './touch.js';
import {facingTownSign} from './enamel.js';
import {glassPoint} from './rearGlass.js';
import {churchSignal,relayPoint} from './churchSignal.js';
import {timeclock,punchPoint} from './timeclock.js';
import {guardSignal,railPoint} from './guardSignal.js';
import {passengers,procession} from './passengers.js';
import {busStop,stop as busPoint} from './lastBus.js';
import {register,findNotice} from './notices.js';
import {fieldGuide} from './fieldguide.js';
import {checkpoint,locationName} from './checkpoint.js';
import {journalTabs} from './journal.js';
import {negatives,shotGuide} from './negatives.js';
import {lineClear} from './answerLight.js';
import {controls,turnCamera,mousePitch} from './look.js';
import {viewfinder,zoomFor} from './viewfinder.js';
import {storm} from './storm.js';
import {weatherFront} from './weatherFront.js';
import {trail} from './trail.js';
import {destinations} from './navigation.js';
import {answerLight} from './answerLight.js';
import {windowSignal} from './windowSignal.js';
import {floodClock,floodScene,floodFinding} from './flood.js';
import {reverseTape,sacristyAnswer} from './sacristy.js';
import {receiver} from './receiver.js';
import {trace,traceNotes,traceSite} from './trace.js';
import {frameTarget} from './sighting.js';
import {archive,preview} from './archive.js';
import {exposure,captureFilm,finding} from './exposure.js';
import {echoes,nearbyEcho} from './echoes.js';
import {mission} from './mission.js';
import {aircraft} from './visitorModel.js';
import {encounter} from './encounter.js';
import * as T from '../vendor/three.js';
import {roadX} from './terrain.js';

import {gameLoop} from './gameLoop.js';
import {renderJournal} from './journalView.js';

export function createSession({graphics,world,audio,get,ready}){
  const {scene,camera,renderer,sky,torch,meter}=graphics;
  const lens=viewfinder(camera,scene,get('lens'));
  const visitor=encounter(scene,world.signal,audio,camera,aircraft(renderer,scene,camera,world.signal));
  const updateRain=weatherFront(scene,world);
  const thunderstorm=storm(scene,world.signal,sky,audio);
  const flashes=get('flashes');
  flashes.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{
    const saved=localStorage.getItem('reservoir.flashes');
    if(saved!==null)flashes.checked=saved==='on';
  }catch{}
  flashes.onchange=()=>{
    try{localStorage.setItem('reservoir.flashes',flashes.checked?'on':'off')}catch{}
  };
  const lookSettings=controls(get('controls'));
  const lookZoom=()=>zoomFor(camera.fov);
  const keys=new Set(), map=get('map'), player=new T.Vector3(0,0,27);
  let yaw=0,pitch=-.055,t=0,nearest,toastEnd=0,step=0,photo=false;
  const log=mission(world.clues),journal=get('journal'),pause=get('pause');
  let tracking=false,resetConfirm=false,loaded=false,wasLocked=false,started=false;
  const tape=reverseTape(),flood=floodClock(),updateFlood=floodScene(scene);
  const glass=windowSignal(scene,log,audio),updateAnswer=answerLight(scene,log,audio);
  const album=archive();
  const bus=busStop(scene,audio,world.signal.road,log);
  const dispatchDialog=get('dispatch'),orderForm=dispatchDialog.querySelector('form');
  function askOrder(){
    wasLocked=!!document.pointerLockElement;
    freeze();orderForm.reset();
    get('sendOrder').textContent=log.closed?'Nachtrag senden':'Bericht senden';
    dispatchDialog.showModal();
    if(document.pointerLockElement)document.exitPointerLock();
  }
  dispatchDialog.oncancel=e=>{e.preventDefault();resume()};
  get('later').onclick=resume;
  orderForm.onsubmit=e=>{
    e.preventDefault();
    if(!dispatchDialog.open||!log.dispatch(bus.line,new FormData(orderForm).get('route')))return;
    const relock=wasLocked;
    dispatchDialog.close();ticketPending=false;pages.select(0,false);objective();
    openJournal();wasLocked=relock;
  };
  const beacon=churchSignal(scene,log,audio,world);
  const punch=timeclock(scene,bus.line,audio);
  const rail=guardSignal(scene,bus.line,audio);
  const updatePassengers=procession(scene,bus.line,audio,world.signal.road);
  let passengerPrompt='';
  const nextPassenger=()=>bus.line.ticket?passengers[bus.line.punches]:null;
  let busPrompt='',ticketPending=false;
  const files=register(),records=get('notices');
  let notice;
  const guidebook=fieldGuide(),manual=get('manual'),tip=get('onboarding');
  get('tips').checked=guidebook.enabled;
  get('tips').onchange=e=>guidebook.setEnabled(e.target.checked);
  const updateTrace=traceSite(scene,world.floor);
  if(album.sighting)log.startTrail();
  const double=exposure(),film=get('film');
  let filmView,exposeFrame=false;
  const radio=get('receiver'),receiverUI=receiver(radio,log,audio,bus.line);
  let heardDispatch=false;
  function openRadio(){
    wasLocked=!!document.pointerLockElement;
    touch.reset();keys.clear();photo=false;started=true;
    heardDispatch=bus.line.recorded;
    radio.showModal();
    if(wasLocked)document.exitPointerLock();
    audio.setEnabled(true);receiverUI.tune();
  }
  function closeRadio(){
    audio.tune(null);radio.close();thaw();
    if(log.received||bus.line.recorded)pages.select(1,false);
    if(bus.line.recorded)ticketPending=false;
    if(!heardDispatch&&bus.line.recorded){
      if(!nav.waypoint||nav.waypoint.id==='main0')pin(railPoint);
      toast('Die Reflektoren gegenüber von Werk 04 leuchten auf. · J');
    }
    if(wasLocked&&!document.pointerLockElement)lockMouse();
  }
  get('radioOff').onclick=closeRadio;
  radio.oncancel=e=>{e.preventDefault();closeRadio()};
  function mapPoints(){
    return [...destinations(world,log),...(log.lit&&!album.glass?[glassPoint]:[]),...(log.order&&!log.lit?[relayPoint]:[]),...(files.found.size?[busPoint]:[]),...(nextPassenger()?[nextPassenger()]:[]),...(bus.line.recorded&&!bus.line.traced?[railPoint]:[]),...(bus.line.traced&&!bus.line.stamped?[punchPoint]:[]),...negatives.filter(n=>!album.negative(n.id))];
  }
  const showTrail=trail(scene,world);
  const nav=mapController({get,world,player,log,keys,map,mapPoints,resume,state:{
    get touch(){return touch.enabled},
    get lean(){return graphics.lean},
    get feet(){return feet},
    get yaw(){return yaw},
    get t(){return t},
    get tracking(){return tracking}
  }});
  const {pin}=nav;
  const blocked=()=>dispatchDialog.open||radio.open||pause.open||journal.open||!map.hidden||document.hidden;
  function freeze(){
    saveLocation();
    touch.reset();keys.clear();photo=false;exposeFrame=false;
    audio.pause();
  }
  function thaw(){
    keys.clear();
    graphics.resume();
    loop.resume();
    if(started)audio.setEnabled(true);
  }
  function showPause(relock=!!document.pointerLockElement){
    if(!loaded||dispatchDialog.open||radio.open||pause.open||journal.open||!map.hidden)return;
    wasLocked=relock;
    freeze();
    get('locationState').textContent=locationName(world,player,feet)+(locationSaved?' · Position gespeichert':' · Position nicht gespeichert');
    get('pauseGoal').textContent=get('objective').textContent;
    manual.open=false;pause.showModal();pause.scrollTop=0;
    if(document.pointerLockElement)document.exitPointerLock();
  }
  get('continue').onclick=resume;
  function showRoute(point){
    journal.close();
    nav.open(point);
  }
  const pages=journalTabs(journal,showRoute);
  get('notes').onclick=openJournal;
  for(const dialog of [journal,pause])dialog.oncancel=e=>{e.preventDefault();resume()};
  function objective(){
    get('objective').textContent=log.closed&&log.canDispatch(bus.line)?'Sende den Nachtrag in Werk 04':tracking?'Beobachte den Himmel über dem See':log.objective();
    get('count').textContent='LOG '+world.clues.filter(c=>c.found).length+'/'+world.clues.length;
  }
  function openJournal(event){
    const showTicket=ticketPending;
    const reading=event==='notice'||showTicket;
    ticketPending=false;
    renderJournal({get,files,records,reading,notice,showRoute,bus,log,mapPoints,nextPassenger,world,player,tracking,album,pages});
    if(pause.open)pause.close();
    else wasLocked=!!document.pointerLockElement;
    freeze();
    resetConfirm=false;
    get('reset').textContent='Neuer Einsatz';
    if(world.clues[0].found)guidebook.journal();
    journal.showModal();
    journal.querySelector('[role=tab][aria-selected="true"]').focus();
    journal.querySelector('[role=tabpanel]:not([hidden])').scrollTop=0;
    if(reading){records.querySelector('summary').focus();(showTicket?get('ticket'):records).scrollIntoView({block:'start'})}
    if(document.pointerLockElement)document.exitPointerLock();
  }
  function resume(){
    if(dispatchDialog.open)dispatchDialog.close();
    if(journal.open)journal.close();
    if(pause.open)pause.close();
    thaw();
    if(wasLocked&&!document.pointerLockElement)lockMouse();
  }
  get('resume').onclick=resume;
  get('reset').onclick=()=>{
    if(!resetConfirm){resetConfirm=true;get('reset').textContent='Fortschritt löschen?';return}
    ticketPending=false;bus.line.reset();files.reset();guidebook.restarted();progress.reset();album.reset();log.reset();location.reload();
  };

  function toast(message){
    get('toast').textContent=message;toastEnd=t+6.5;
  }
  function startPlaying(){
    if(started)return;
    started=true;audio.setEnabled(true);
    get('startHint').hidden=true;
  }
  function lockMouse(){
    const fallback=()=>toast('Zum Umschauen mit gedrückter Maustaste ziehen.');
    if(!renderer.domElement.requestPointerLock)return fallback();
    try{renderer.domElement.requestPointerLock()?.catch(fallback)}catch{fallback()}
  }
  const touch=touchControls(renderer.domElement,{
    ready:()=>loaded&&!blocked(),begin:startPlaying,
    press:code=>command({code,preventDefault(){}}),
    release:code=>keys.delete(code),
    look(dx,dy){
      const scale=2.8/lookZoom();
      yaw-=dx*.002*lookSettings.mouse/100*scale;
      pitch=mousePitch(pitch,dy*scale,lookSettings,1);
    }
  });
  for(const [id,step] of [['tuneDown',-1],['tuneUp',1]]){
    get(id).onclick=()=>{
      get('frequency').stepUp(step);
      receiverUI.tune();
    };
  }
  renderer.domElement.onclick=e=>{
    if(touch.enabled||e.pointerType==='touch')return;
    if(!loaded||blocked())return;
    startPlaying();
    if(!document.pointerLockElement)lockMouse();
  };
  addEventListener('mousemove',e=>{
    if(blocked()||(!document.pointerLockElement&&(touch.enabled||!e.buttons)))return;
    const zoom=lookZoom();
    yaw-=e.movementX*.002*lookSettings.mouse/100/zoom;
    pitch=mousePitch(pitch,e.movementY,lookSettings,zoom);
  });
  addEventListener('wheel',e=>{if(!loaded||blocked()||e.ctrlKey)return;lens.wheel(e.deltaY*(e.deltaMode===1?16:1))});
  addEventListener('blur',()=>{keys.clear();if(radio.open)audio.pause();else if(started)showPause()});
  addEventListener('focus',()=>{if(radio.open&&!document.hidden)audio.setEnabled(true)});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){freeze();if(started)showPause()}
    else if(radio.open)audio.setEnabled(true);
    else if(!blocked())thaw();
  });
  document.addEventListener('pointerlockchange',()=>{
    keys.clear();
    if(!document.pointerLockElement&&started&&!blocked())showPause(true);
    get('startHint').hidden=!!document.pointerLockElement;
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('keydown',command);
  function command(e){
    if(e.repeat||!loaded||e.ctrlKey||e.metaKey||e.altKey)return;
    if(dispatchDialog.open)return;
    if(e.code==='F3'){e.preventDefault();meter.toggle();return}
    if(e.code==='F1'&&!radio.open&&!journal.open&&map.hidden){
      e.preventDefault();
      if(!pause.open)showPause();
      manual.open=!manual.open;
      manual.querySelector('summary').focus();
      if(manual.open)manual.scrollIntoView({block:'start'});
      else pause.scrollTop=0;
      return;
    }
    if(radio.open){
      if(e.code==='KeyR')closeRadio();
      if(e.code==='KeyE')receiverUI.capture();
      return;
    }
    if(!blocked()&&(e.code.startsWith('Arrow')||/^Key[WASDIKQEFCP]$/.test(e.code)))startPlaying();
    if(!blocked()&&glass.key(e.code,toast)){e.preventDefault();return}
    if(e.code==='KeyR'&&!blocked()&&(flood.active||nearest===world.clues[1]&&log.canFlood)){
      flood.toggle();audio.interference();get('toast').textContent='';return;
    }
    if(!blocked()&&nearest===world.clues[3]&&log.canReverse){
      if(e.code==='KeyR'){
        tape.start();audio.interact(2);get('toast').textContent='';return;
      }
      if(tape.active&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){
        e.preventDefault();
        const side=e.code==='ArrowLeft'?-1:1;
        const result=tape.answer(side);
        if(result==='retry'){audio.interference();toast('Falsche Seite · Beginne beim letzten Licht.')}
        if(result==='match'){world.ring(side);audio.interact(2);get('toast').textContent=''}
        if(result==='done'){
          log.decode();world.ring(0);audio.rewindBell(0);toast(sacristyAnswer);
          pages.select(1,false);
        }
        return;
      }
    }
    if(e.code==='KeyR'&&!blocked()&&nearest===world.clues[0]){openRadio();return}
    if(e.code==='KeyJ'&&map.hidden){if(journal.open)resume();else openJournal();return}
    if(journal.open&&/^Digit[1-4]$/.test(e.code)){
      e.preventDefault();pages.select(Number(e.code.at(-1))-1);return;
    }
    if(journal.open||pause.open)return;
    if(e.code==='Escape'&&map.hidden){
      e.preventDefault();showPause();return;
    }
    let goal;
    const showGoal=e.code==='KeyG'&&!e.ctrlKey&&!e.metaKey&&map.hidden;
    if(showGoal){
      const next=log.target();
      if(tracking||next<0){toast(tracking?'Beobachte den Himmel über dem See.':'Einsatz abgeschlossen · Auf M findest du weitere Ziele.');return}
      goal=mapPoints().find(p=>p.id==='main'+next);
    }
    if(e.code==='KeyM'||showGoal||(!map.hidden&&e.code==='Escape')){
      if(map.hidden){
        freeze();
        wasLocked=!!document.pointerLockElement;
        if(wasLocked)document.exitPointerLock();
        nav.open(goal);
      }else nav.close();
      return;
    }
    if(!map.hidden){nav.key(e);return}
    if(!lens.active){
      const signal=beacon.input(e.code,toast);
      if(signal){
        e.preventDefault();
        if(signal==='done'){
          pages.select(0,false);
          if(nav.waypoint?.id==='beacon')pin(null);
        }
        return;
      }
      const action=punch.input(e.code,toast);
      if(action){
        e.preventDefault();
        if(action==='done'){
          ticketPending=true;objective();
          if(nav.waypoint?.id==='clock')pin(null);
        }
        return;
      }
    }
    if(lens.key(e.code)){
      if(e.code==='KeyC'){keys.delete('ArrowUp');keys.delete('ArrowDown')}
      e.preventDefault();return;
    }
    if(e.code==='Home'){e.preventDefault();pitch=0;return}
    if(e.code.startsWith('Arrow'))e.preventDefault();
    if(e.code==='KeyQ'&&!nav.waypoint)toast(touch.enabled?'Tippe oben auf das Zielkreuz oder setze eine Marke auf der Karte.':'Wähle mit G das Einsatzziel oder setze auf M eine Marke.');
    keys.add(e.code);
    if(e.code==='KeyF')torch.visible=!torch.visible;
    if(e.code==='KeyP')photo=true;
    if(e.code==='KeyE'&&rail.use(t,toast)){
      if(bus.line.traced){ticketPending=true;if(!nav.waypoint||nav.waypoint.id==='guard')pin(punchPoint)}
      return;
    }
    if(e.code==='KeyE'&&passengerPrompt.startsWith('[E]')){
      const target=nextPassenger();
      if(!target||!bus.line.punch())return;
      passengerPrompt='';
      audio.rewindBell(0);
      const next=nextPassenger();
      toast(target.voice+' · '+(next?'Lochung '+bus.line.punches+'/3':'4313 kHz · Werk 04'));
      ticketPending=true;
      if(!nav.waypoint||nav.waypoint.id===target.id||nav.waypoint.id==='bus')pin(next??mapPoints()[0]);
      return;
    }
    if(e.code==='KeyE'&&busPrompt){
      const hadTicket=bus.line.ticket;
      const message=bus.use();
      if(!hadTicket&&bus.line.ticket){
        ticketPending=true;
        if(!nav.waypoint||nav.waypoint.id==='bus')pin(nextPassenger());
      }
      if(message)toast(message);
      return;
    }
    if(e.code==='KeyE'&&notice!==undefined){
      files.read(notice);openJournal('notice');return;
    }
    if(e.code==='KeyE'&&filmView?.action){
      exposeFrame=true;
      return;
    }
    if(e.code==='KeyE'&&!filmView&&nearest){
      if(nearest===trace){
        if(log.sample()){audio.interference();toast(traceNotes[2])}
        return;
      }
      if(nearest.plan){
        const fresh=log.discover(nearest);
        if(nearest.plan==='photo')audio.playShutter();
        else audio.interact(nearest.plan==='radio'?0:2);
        const complete=log.echoCount===echoes.length;
        toast(nearest.text+(fresh?(complete?' · Neue Aufgabe im Protokoll · J':' · Im Protokoll · J'):''));
        if(fresh)pages.select(2,false);
        return;
      }
      tape.stop();
      const index=world.clues.indexOf(nearest);
      if(index===0&&log.canDispatch(bus.line)){askOrder();return}
      const sending=index===0&&log.ready();
      const message=log.use(index);pages.select(0,false);
      audio.interact(index);
      objective();
      if(sending){openJournal();return}
      if(index===3&&visitor.arm()){
        tracking=true;objective();audio.interference();
        toast(nearest.message+'  ·  Draußen über dem See flackert ein Licht.');
      }else toast(message);
    }
  }
  const progress=checkpoint(world);
  const restored=progress.read(mapPoints());
  let feet=world.floor(player.x,player.z),locationSaved=false;
  if(restored){
    feet=restored.feet;player.set(restored.x,feet+1.67,restored.z);
    yaw=restored.yaw;pitch=restored.pitch;torch.visible=restored.torch;
    if(restored.waypoint)pin(restored.waypoint);
  }
  function saveLocation(){
    if(loaded)locationSaved=progress.write(player,feet,yaw,pitch,torch.visible,nav.waypoint);
  }
  addEventListener('pagehide',saveLocation);
  get('returnStart').onclick=()=>{
    player.set(0,world.floor(0,27)+1.67,27);feet=world.floor(0,27);
    yaw=0;pitch=-.055;step=0;nearest=null;filmView=null;
    if(lens.active)lens.key('KeyC');
    camera.fov=60;camera.updateProjectionMatrix();
    if(flood.active)flood.toggle();
    busPrompt=passengerPrompt='';
    tape.stop();
    if(nav.waypoint)nav.refresh();
    saveLocation();resume();toast('Zurück am Werk · Hinweise behalten');
  };
  const movement=new T.Vector3(),verticalAxis=new T.Vector3(0,1,0);
  function walk(nx,nz){
    const next=world.move(player.x,player.z,nx,nz,feet);
    if(next===null)return;
    if(nx!==player.x||nz!==player.z)guidebook.walked();
    step+=Math.hypot(nx-player.x,nz-player.z);
    feet=next;player.x=nx;player.z=nz;
  }
  const loop=gameLoop(()=>blocked()||contextLost,frame);
  let contextLost=false;
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    contextLost=true;
    if(loaded)showPause(false);
  });
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    contextLost=false;
    graphics.resume();
    loop.resume();
  });
  function frame(dt,ms,now){
    graphics.begin(now,ms);
    t+=dt;
    if(toastEnd&&t>=toastEnd){get('toast').textContent='';toastEnd=0}
    const room=movePlayer(dt);
    const {immersion,touchPrompt,evidence}=interact(dt,room);
    const {interference,scan}=updateWorld(dt,room,immersion,touchPrompt);
    const shot=updateFinder(!!room,scan);
    showTrail(nav.route,nav.waypoint&&keys.has('KeyQ')&&!photo&&!lens.active?nav.guide:null,t);
    graphics.render(t,immersion,Math.max(interference,world.clues[0].found ? .24-Math.hypot(player.x+7,player.z+75)*.022 : 0),world.signal.lake);
    if(!loaded){
      loaded=true;
      ready();
      if(restored)toast('Fortgesetzt · '+locationName(world,player,feet));
      loop.resume();
    }
    finishPhoto(shot,scan,evidence);
  }
  function movePlayer(dt){
    const down=code=>Number(keys.has(code));
    let forward=down('KeyW')-touch.z;
    if(keys.size){
      const aim=turnCamera(keys,dt,lookSettings,lookZoom(),yaw,pitch,player,nav.aim);
      yaw=aim.yaw;pitch=aim.pitch;
      if(aim.wait||nav.waiting&&keys.has('KeyQ'))forward=0;
    }
    const sprint=touch.sprint||down('ShiftLeft')||down('ShiftRight');
    const lateral=down('KeyD')-down('KeyA')+touch.x,backward=down('KeyS')-forward;
    if(lateral||backward){
      movement.set(lateral,0,backward).clampLength(0,1).applyAxisAngle(verticalAxis,yaw)
        .multiplyScalar(dt*(sprint?6:3));
      if(movement.x)walk(player.x+movement.x,player.z);
      if(movement.z)walk(player.x,player.z+movement.z);
    }
    const {x,z}=player;

    if(nav.waypoint&&nav.waypoint.id!=='pin'&&!nav.waypoint.id.startsWith('main')&&
      Math.floor(t)!==Math.floor(t-dt)&&!mapPoints().some(p=>p.id===nav.waypoint.id))pin(null);
    if(Math.floor(t/5)!==Math.floor((t-dt)/5))saveLocation();
    nav.update();
    const room=world.indoor(x,z);
    if(step>1.55){
      step-=1.55;
      const surface=room?.id!==undefined?'wood':!room&&(z<-70||Math.abs(x-roadX(z))>3.4)?'mud':'gravel';
      audio.playFootstep(sprint,surface);
    }
    player.y=feet+1.67;
    camera.position.copy(player);if(lookSettings.bob&&!lens.active)camera.position.y+=Math.sin(step*4)*.025;
    camera.rotation.set(pitch,yaw,0,'YXZ');
    return room;
  }
  function interact(dt,room){
    const {x,z}=player;
    nearest=log.trail===1&&Math.hypot(x-trace.x,z-trace.z)<2.35?trace:nearbyEcho(room,x,z,feet)??world.clues.find(p=>Math.hypot(x-p.x,z-p.z)<2.4&&room===world.indoor(p.x,p.z)&&(p!==world.clues[2]||facingTownSign(player,yaw)));
    filmView=double.update(room,player,yaw,pitch,dt,log.echoCount===echoes.length);
    let evidence=false;
    if(exposeFrame){
      exposeFrame=false;
      if(double.take(filmView?.action)){
        audio.playShutter();
        get('toast').textContent='';
        if(double.stage===2){
          evidence=true;log.expose();audio.interference();toast(finding+' · J');
        }
        filmView=double.update(room,player,yaw,pitch,0,true);
      }
    }
    const hideFilm=!filmView?.opacity||!film.width;
    if(film.hidden!==hideFilm)film.hidden=hideFilm;
    if(!film.hidden)film.style.opacity=filmView.opacity;
    if(nearest!==world.clues[3])tape.stop();
    const side=tape.tick(dt);
    if(side){world.ring(side);audio.rewindBell(side)}
    let prompt='';
    if(nearest){
      const index=world.clues.indexOf(nearest);
      prompt='[E] '+(index<0?nearest.label:log.action(index));
      if(nearest.plan&&log.hasEcho(nearest))prompt+=' · gelesen';
      if(index===0&&log.canDispatch(bus.line))prompt=log.closed?'[E] Nachtrag zur Linie 4417':'[E] Fahrbefehl und Bericht';
      if(index===0)prompt+=' · [R] Kurzwelle';
      if(index===1&&log.canFlood)prompt+=' · [R] Flutung';
      if(index===3&&log.canReverse)prompt+=' · [R] Rücklauf';
    }
    const floodFrame=flood.tick(dt,camera,Math.hypot(x-world.clues[1].x,z-world.clues[1].z));
    const immersion=floodFrame?.immersion??0;
    updateFlood(floodFrame,t);
    if(floodFrame)prompt=floodFrame.hint;
    if(floodFrame?.success){
      log.witnessFlood();audio.rewindBell(0);toast(floodFinding);pages.select(1,false);
    }
    let help=guidebook.hint({started,radio:world.clues[0].found,near:nearest===world.clues[0],
      station:!!room&&z>0,route:nav.waypoint?.id==='main0'&&!!nav.route,
      detour:bus.line.ticket&&!bus.line.recorded||room?.id!==undefined||tracking||!!floodFrame||!!nearest&&nearest!==world.clues[0]||!!nav.waypoint&&nav.waypoint.id!=='main0'});
    if(touch.enabled)help=touchGuide(help);
    if(tip.textContent!==help){tip.textContent=help;tip.hidden=!help}
    if(tape.active)prompt=tape.prompt();
    if(filmView?.hint)prompt=filmView.hint;
    const signalPrompt=updateAnswer(dt,t,camera,torch.visible,!!room,toast);
    if(signalPrompt&&!nearest&&!floodFrame)prompt=signalPrompt;
    const windowPrompt=glass.update(dt,player,yaw,pitch);
    if(windowPrompt)prompt=log.reply!==null&&toastEnd>t?'':windowPrompt;
    notice=filmView?.action||windowPrompt||floodFrame?undefined:findNotice(room,player,yaw,pitch);
    if(notice!==undefined)prompt='[E] Räumungszettel lesen'+(files.found.has(notice)?' · gelesen':'');
    busPrompt=bus.update(dt,player,files.found.size>0&&!tracking&&!prompt&&!room,toast);
    if(busPrompt)prompt=busPrompt;
    passengerPrompt=updatePassengers(player,yaw,torch.visible,t,renderer.domElement.height,tracking||!!room||!!floodFrame);
    if(!prompt&&passengerPrompt)prompt=passengerPrompt;
    else passengerPrompt='';
    if(nearest===world.clues[0]&&bus.line.punches===3&&!bus.line.recorded)prompt+=' · 4313 kHz';
    const railPrompt=rail.update(camera,torch.visible,t,!!room||tracking||!!prompt);
    if(railPrompt)prompt=railPrompt;
    const clockPrompt=punch.update(dt,t,camera,!!prompt||lens.active||tracking);
    if(clockPrompt)prompt=clockPrompt;
    const beaconPrompt=beacon.update(camera,t,!!prompt||lens.active||tracking||!!room);
    if(beaconPrompt)prompt=beaconPrompt;
    get('prompt').classList.toggle('atClock',!!clockPrompt||!!beaconPrompt);
    get('prompt').classList.toggle('atPassenger',!!passengerPrompt);
    get('prompt').classList.toggle('atNotice',notice!==undefined);
    get('prompt').classList.toggle('atWindow',!!windowPrompt);
    const touchPrompt=prompt;
    if(touch.enabled)prompt=prompt.replace('[E]','Aktion ·').replace('[P]','Foto ·').replace('[F]','Licht ·');
    if(get('prompt').textContent!==prompt)get('prompt').textContent=prompt;
    if(Math.floor(t)!==Math.floor(t-dt)||!get('time').textContent)
      get('time').textContent=new Date((85620+t)*1000).toISOString().slice(11,19);
    return {immersion,touchPrompt,evidence};
  }
  function updateWorld(dt,room,immersion,touchPrompt){
    const {x,z}=player;
    const inside=!!room;
    const weather=updateRain(t,player,!inside&&immersion<.5,graphics.mode);
    thunderstorm(t,player,yaw,inside,flashes.checked);
    audio.ambience(inside,x,z,yaw,world.clues[0].found,immersion,weather);
    updateTrace(log.trail,t,player,audio);
    graphics.follow(x,z);world.update(t,player,weather);
    const interference=visitor.update(dt,player,yaw,inside,!map.hidden||document.hidden);
    if(tracking&&world.signal.power.value>.5){
      tracking=false;
      if(log.record())toast('Überflug im Einsatzprotokoll vermerkt · J');
      objective();
    }
    const scan=world.signal.power.value>.5&&!inside;
    touch.update(touchPrompt,torch.visible,tape.active,scan);
    return {interference,scan};
  }
  function updateFinder(inside,scan){
    const direction=scan?frameTarget(camera,world.signal.position.value):'';
    const finder=get('finder');
    const rear=bus.focus(camera,lens.active&&!inside&&!scan);
    const guideShot=rear??(lens.active&&!inside&&!scan?shotGuide(camera,album):null);
    finder.classList.toggle('atGlass',!!rear);
    const hideFinder=!guideShot&&(!scan||!!album.sighting);
    if(finder.hidden!==hideFinder)finder.hidden=hideFinder;
    if(!finder.hidden){
      let cue=guideShot?.text||direction||'[P] Flugkörper fotografieren';
      if(touch.enabled)cue=cue.replace('[P]','Foto ·');
      if(finder.textContent!==cue)finder.textContent=cue;
    }
    return {rear,guideShot,direction};
  }
  function finishPhoto({rear,guideShot,direction},scan,evidence){
    lens.update(yaw);
    if(double.stage===1&&!film.width)captureFilm(renderer.domElement,film);
    if(!double.stage&&film.width)film.width=0;
    if(photo||evidence){
      let image=renderer.domElement;
      if(!film.hidden){
        const print=document.createElement('canvas');
        print.width=image.width;print.height=image.height;
        const ctx=print.getContext('2d');
        ctx.drawImage(image,0,0);
        ctx.globalCompositeOperation='screen';ctx.globalAlpha=filmView.opacity;
        ctx.drawImage(film,0,0,print.width,print.height);
        image=print;
      }
      const sighting=photo&&scan&&!direction&&visitor.clearShot();
      if(sighting)log.startTrail();
      const negative=photo&&guideShot?.ready&&lineClear(scene,camera,guideShot.shot.target)?guideShot.shot:null;
      album.add(preview(image),get('time').textContent,negative?.id??(sighting?'flight':evidence),lens.active?lens.metadata(yaw):'');
      pages.select(3,false);
      get('archive').open=!negative||!!rear;
      get('series').open=!!negative&&!rear;
      if(photo){
        photo=false;audio.playShutter();
        const link=document.createElement('a');link.download='Reservoir-'+Date.now()+'.jpg';
        link.href=image.toDataURL('image/jpeg',.9);link.click();
        if(negative&&rear){
          if(nav.waypoint?.id==='rear')pin(null);
          toast('Abdruck im Glas · Im Fotoarchiv gesichert · J');
        }else if(negative){
          toast(negative.name+' · Negativ gesichert · J');
        }else if(guideShot?.ready)toast('Sicht verdeckt · Standort wechseln');
        else if(sighting)toast(log.trail===1?'Nadir · Fotobeweis gesichert · Spur auf der Karte · M':'Nadir · Aufnahme aktualisiert · J');
        else if(scan&&!album.sighting)toast(direction?'Flugkörper mittig ausrichten':'Sicht verdeckt · Standort wechseln');
        else if(!filmView)toast('Foto im Einsatzprotokoll · J');
      }
    }
  }
  return {restored,player,start(){objective();loop.start()}};
}
