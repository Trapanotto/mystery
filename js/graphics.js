import * as T from '../vendor/three.js';
import {placeMoon} from './cloudDeck.js';
import {frameMeter} from './frameBudget.js';
import {createPostProcessing} from './postprocess.js';
import {profiles,readProfile,saveProfile,modestDevice,resizeShadow} from './quality.js';
import {governor} from './governor.js';
import {detailAllowed} from './startTextures.js';

export function createGraphics(get){
  const modest=modestDevice(navigator,matchMedia('(pointer: coarse)').matches);
  const limited=!detailAllowed(navigator);
  let profile=readProfile();
  const compact=profile==='speed'||profile==='auto'&&(modest||limited);
  const renderer=new T.WebGLRenderer({antialias:false,depth:false,
    powerPreference:compact?'default':'high-performance'});
  const canvas=renderer.domElement;
  document.body.prepend(canvas);
  canvas.style.width=canvas.style.height='100%';
  const meter=frameMeter(renderer,get('frameStats'),get('meterToggle'));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.06,550);
  scene.background=new T.Color(0x72869b);
  scene.fog=new T.FogExp2(0x5c758c,.006);
  const sky=new T.HemisphereLight(0xb2d9ff,0x8a8381,1.62);
  const moon=new T.DirectionalLight(0xaaccff,1.1);
  scene.add(camera,sky,moon,moon.target);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.98;
  moon.castShadow=true;
  Object.assign(moon.shadow.camera,{left:-28,right:28,top:28,bottom:-28,far:130});
  moon.shadow.normalBias=.023;
  moon.shadow.bias=-.00012;
  moon.shadow.radius=2;
  moon.shadow.autoUpdate=false;
  const torch=new T.SpotLight(0xffefd5,48,29,.43,.68,1.55);
  torch.position.set(.22,-.18,0);torch.target.position.set(0,-1,-9);
  torch.castShadow=true;
  torch.shadow.camera.near=.08;torch.shadow.normalBias=.012;
  torch.visible=false;camera.add(torch,torch.target);

  let budget=governor(profile,modest,limited);
  let config,post,dirty=true,started=false,query;
  function resize(){
    const w=Math.max(1,document.documentElement.clientWidth),h=Math.max(1,innerHeight);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    config=budget.config(w,h,devicePixelRatio);
    config.samples=Math.min(config.samples,renderer.capabilities.maxSamples);
    config.shadowSize=Math.min(config.shadowSize,renderer.capabilities.maxTextureSize);
    renderer.setDrawingBufferSize(w,h,config.ratio);
    resizeShadow(moon,config.shadowSize);
    resizeShadow(torch,config.shadowSize/2);
    placeMoon(moon,moon.target.position.x,moon.target.position.z);
    post?.resize(w,h,config);
    dirty=false;
    meter.reset();
  }
  const controls=get('graphics'),hint=get('qualityHint');
  controls.querySelector('input[value="'+profile+'"]').checked=true;
  hint.textContent=profiles[profile].description;
  controls.onchange=e=>{
    profile=e.target.value;
    budget=governor(profile,modest,limited);
    if(started)budget.start();
    const saved=saveProfile(profile);
    const nextCompact=profile==='speed'||profile==='auto'&&(modest||limited);
    hint.textContent=profiles[profile].description+(!saved?' Nur für diese Sitzung.':
      compact!==nextCompact?' Die Texturgröße ändert sich beim nächsten Laden.':'');
    dirty=true;
  };
  addEventListener('resize',()=>{dirty=true});
  resize();
  post=createPostProcessing(renderer,scene,camera,config);
  return {
    scene,camera,renderer,sky,torch,meter,compact,
    get lean(){return config.lean},
    get mode(){return config.lean?'speed':budget.mode},
    start(){started=true;dirty=budget.start()||dirty},
    resume(){budget.reset();meter.reset()},
    begin(now,ms){
      if(dirty||started&&budget.sample(ms))resize();
      query=meter.begin(now);
    },
    follow(x,z){
      if(Math.abs(x-moon.target.position.x)<10&&Math.abs(z-moon.target.position.z)<10)return;
      placeMoon(moon,Math.round(x/12)*12,Math.round(z/12)*12);
    },
    render(t,immersion,interference,lake){
      lake.render(renderer,scene,camera,t,config.ultra&&immersion<.5);
      post.setExtraGlitch(interference);
      post.update(0,t,immersion);
      post.prepare();
      post.composer.render();
      meter.end(query,profile,post.ao,this.mode);
    }
  };
}
