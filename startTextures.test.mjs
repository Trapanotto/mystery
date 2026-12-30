import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import * as T from './vendor/three.js';
import {startTiles,tileSize,columns} from './js/startTiles.js';
import {prepareStartTextures,trackClone,surfaceMap} from './js/startTextures.js';
import {configureAssets,outsideStartView,resolveArrival,firstFrame} from './js/mobileAssets.js';

const folder='assets/mobile/';
assert.equal(new Set(startTiles).size,18);
for(const file of startTiles)assert(statSync(folder+file).size>0);
const atlas=readFileSync(folder+'start-tiles.jpg');
assert(atlas.length<50000);
const sof=atlas.indexOf(Buffer.from([255,194]));
assert(sof>0);
assert.equal(atlas.readUInt16BE(sof+7),tileSize*columns);
assert.equal(atlas.readUInt16BE(sof+5),tileSize*startTiles.length/columns);

let valley=false,entrance=false;
const manager=new T.LoadingManager();
configureAssets(manager,true);
outsideStartView(()=>valley=true);
resolveArrival({z:-78});
outsideStartView(()=>entrance=true);
resolveArrival({z:27});
assert(valley&&!entrance);

const requests=[],crops=[];
globalThis.document={createElement:()=>({getContext:()=>({drawImage:(img,x,y)=>crops.push([x,y])})})};
globalThis.requestAnimationFrame=fn=>setTimeout(fn,0);
const original=T.ImageLoader.prototype.loadAsync;
try{
  T.ImageLoader.prototype.loadAsync=async function(url){
    requests.push(this.manager.resolveURL(url));
    return url.endsWith('start-tiles.jpg')?{width:576,height:288}:{width:448,height:448};
  };
  const ready=new Promise(r=>manager.onLoad=r);
  prepareStartTextures(manager);
  const ground=surfaceMap('assets/polyhaven/'+startTiles[0]);
  const handler=manager.getHandler('../polyhaven/'+startTiles[17]);
  const wall=handler.load('assets/architecture/../polyhaven/'+startTiles[17]);
  await ready;
  assert.deepEqual(requests,[folder+'start-tiles.jpg']);
  assert.deepEqual(crops,[[0,0],[480,192]]);
  assert.equal(ground.image.width,96);
  const copy=wall.clone();trackClone(wall,copy);
  let disposed=0;
  for(const tex of [ground,wall,copy])tex.addEventListener('dispose',()=>disposed++);
  firstFrame();
  for(let i=0;i<50&&disposed<3;i++)await new Promise(r=>setTimeout(r,4));
  assert.equal(disposed,3);
  assert.equal(ground.image.width,448);
  assert.equal(copy.image,wall.image);
  assert.equal(copy.image.width,448);
  assert.equal(manager.getHandler('../polyhaven/'+startTiles[17]),null);
  assert(entrance);
  assert.deepEqual(requests.slice(1),[folder+startTiles[0],folder+startTiles[17]]);
}finally{
  T.ImageLoader.prototype.loadAsync=original;
  delete globalThis.requestAnimationFrame;
  delete globalThis.document;
}
