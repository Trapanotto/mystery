import assert from 'node:assert/strict';
import * as T from './vendor/three.js';
import {configureBuffers,directLens,frameMeter,summarize,mirrorSize} from './js/frameBudget.js';
import {settings} from './js/quality.js';

function target(){return new T.WebGLRenderTarget(20,20,{samples:2,type:T.HalfFloatType})}
function resize(w,h){this.width=w;this.height=h}
const composer={renderTarget1:target(),renderTarget2:target(),setSize(w,h){
  this.renderTarget1.setSize(w,h);this.renderTarget2.setSize(w,h);
  ao.setSize(w,h);bloom.setSize(w,h);
}};
const ao={setSize:resize,gtaoRenderTarget:target(),pdRenderTarget:target(),normalRenderTarget:target()};
const bloom={setSize:resize,renderTargetBright:target(),renderTargetsHorizontal:[target()],renderTargetsVertical:[target()]};
const config=(mode,scale=1)=>settings(mode,1920,1080,1,scale);
assert(directLens(config('speed')));
assert(directLens(settings('auto',720,360,3,1,true)));
assert(!directLens(config('detail')));
for(const override of [{ao:true},{bloom:.5},{simpleLens:false}])
  assert(!directLens({...config('speed'),...override}));
const buffers=configureBuffers(composer,ao,bloom,config('auto'));
for(const mode of ['auto','speed','detail','auto']){
  buffers.resize(1920,1080,config(mode));
  buffers.prepare();
  assert.equal(composer.readBuffer,composer.renderTarget2);
  assert(composer.readBuffer.depthBuffer);
  assert.equal(composer.readBuffer.texture.type,T.HalfFloatType);
  assert.equal(composer.writeBuffer.texture.type,mode==='speed'?T.UnsignedByteType:T.HalfFloatType);
  assert.equal(composer.readBuffer.samples,mode==='speed'?0:2);
  assert(!composer.writeBuffer.depthBuffer&&composer.writeBuffer.samples===0);
  assert(!bloom.renderTargetBright.depthBuffer&&!ao.pdRenderTarget.depthBuffer);
  assert(ao.normalRenderTarget.depthBuffer);
  assert.equal(ao.width,{speed:1,detail:1920,auto:1440}[mode]);
  assert.equal(bloom.enabled,mode!=='speed');
  assert.equal(ao.height,{speed:1,detail:1080,auto:810}[mode]);
  [composer.readBuffer,composer.writeBuffer]=[composer.writeBuffer,composer.readBuffer];
}
buffers.resize(1920,1080,config('auto',.7));
assert(!ao.enabled&&ao.width===1);
assert.equal(composer.renderTarget1.texture.type,T.UnsignedByteType);
assert.equal(summarize([...Array(19).fill(10),200]).p95,10);
assert.equal(summarize([20,20]).fps,50);

for(const state of ['unsupported','pending','invalid','ready']){
  let active=false,reads=0;
  const gl={
    getExtension(){return state==='unsupported'?null:{}},
    createQuery(){return {}},
    beginQuery(){assert(!active);active=true},
    endQuery(){assert(active);active=false},
    deleteQuery(){assert(!active)},
    QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,
    getQueryParameter(_,kind){
      if(kind===1)return state!=='pending';
      reads++;return 7600000;
    },
    getParameter(){return state==='invalid'}
  };
  const renderer={info:{autoReset:true,reset(){},render:{calls:300,triangles:490000}},
    domElement:{width:1280,height:720},getContext:()=>gl};
  const panel={},checkbox={};
  const meter=frameMeter(renderer,panel,checkbox);
  meter.toggle();assert(checkbox.checked&&!renderer.info.autoReset);
  for(let i=1;i<=45;i++)meter.end(meter.begin(i*20),'auto',ao);
  assert.match(panel.textContent,/50.0 FPS/);
  if(state==='ready')assert.match(panel.textContent,/GPU 7.6 ms/);
  else assert.equal(reads,0);
  meter.reset();assert(!panel.textContent.includes('FPS'));
  meter.toggle();assert(panel.hidden&&renderer.info.autoReset);
}
console.log('Frame times, GPU query fallback, post-processing targets and profile transitions OK');

for(const lean of [false,true]){
  for(const ratio of [1,4/3,16/9,19.5/9,2.5]){
    const [w,h]=mirrorSize(ratio,lean);
    assert.deepEqual(mirrorSize(1/ratio,lean),[h,w]);
    assert.ok(Math.abs(w/h/ratio-1)<.01);
    assert.ok(w*h<=(lean?36864:57600));
  }
}
assert.deepEqual(mirrorSize(16/9,false),[320,180]);
assert.deepEqual(mirrorSize(9/16,true),[144,256]);

// A compact startup has no GTAO or bloom modules, even during a resize.
const minimal={renderTarget1:target(),renderTarget2:target(),setSize(w,h){
  this.renderTarget1.setSize(w,h);
  this.renderTarget2.setSize(w,h);
}};
const lite=configureBuffers(minimal,null,null,config('speed'));
for(const mode of ['speed','detail','speed']){
  lite.resize(720,360,config(mode));
  lite.prepare();
  assert.equal(minimal.readBuffer.samples,config(mode).samples);
  assert.equal(minimal.readBuffer.width,Math.floor(720*config(mode).ratio));
  assert(!minimal.writeBuffer.depthBuffer);
  assert.equal(minimal.writeBuffer.texture.type,mode==='speed'?T.UnsignedByteType:T.HalfFloatType);
}
