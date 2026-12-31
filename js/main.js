import {DefaultLoadingManager as manager} from '../vendor/three.js';
import {configureAssets,firstFrame,resolveArrival} from './mobileAssets.js';
import {createGraphics} from './graphics.js';
import {buildWorld} from './world.js';
import {createAudioSystem} from './audio.js';
import {createSession} from './session.js';

const get=id=>document.getElementById(id);
const startup=get('startup'),bar=get('loadBar'),stage=get('loadStage');
manager.onError=url=>{
  if(!get('retry').hidden)return;
  bar.hidden=true;
  stage.textContent='Laden fehlgeschlagen · '+url.split('/').pop().slice(0,60);
  get('retry').hidden=false;
  get('retry').focus();
};
manager.onProgress=(_,done,total)=>{
  if(!get('retry').hidden)return;
  // Nested glTF resources are discovered as each model is parsed.
  bar.max=total;
  bar.value=done;
  stage.textContent='Gelände und Gebäude · '+done+' / '+total;
};

const graphics=createGraphics(get);
configureAssets(manager,graphics.compact);
const world=buildWorld(graphics.scene,graphics.renderer);
const audio=createAudioSystem(graphics.compact);
const session=createSession({graphics,world,audio,get,ready(){
  performance.mark('altgrund:first-frame');
  startup.hidden=true;
  startup.dispatchEvent(new Event('ready'));
  firstFrame();
  graphics.start();
}});

// Register all checkpoint dependencies synchronously, before the manager
// can complete. Optional scene refinements never reopen the loading screen.
manager.onLoad=()=>{
  manager.onLoad=manager.onError=manager.onProgress=undefined;
  if(!get('retry').hidden)return;
  performance.mark('altgrund:assets-ready');
  stage.textContent='Kamera wird vorbereitet …';
  session.start();
};
resolveArrival(session.restored);
world.update(0,session.player);
