import {prepareStartTextures,trackClone} from './startTextures.js';
import {surface} from './surfaces.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {architectureTextures,outsideStartView,compact} from './mobileAssets.js';
import {houseLamps} from './houseLamps.js';
import {addSigns} from './enamel.js';
import {forestSites,undergrowth} from './forest.js';
import {roadLight} from './roadLight.js';
import {doorNotices} from './notices.js';
import {guardrail} from './roadside.js';
import {scenery} from './scenery.js';
import {dam} from './dam.js';
import {collection,environment} from './collection.js';
import {roomLight} from "./roomLight.js";
import {buildings} from './buildings.js';
import * as T from '../vendor/three.js';
import {sharedGlow,roadTextures} from './textures.js';
import {ground,terrain,randomSource} from './terrain.js';
import {layout} from './layout.js';

export function buildWorld(scene,renderer){
  environment(scene);
  // Start the same cached maps before layout and terrain generation.
  // Only placement of the distant trees depends on the ridge geometry.
  prepareStartTextures(T.DefaultLoadingManager,renderer);
  for(const name of ['worn_asphalt','dry_mud_field_001','brown_mud_rocks_01'])surface(name);
  const data=layout(),rand=randomSource();
  const {stone,stain}=roadTextures(rand,T.DefaultLoadingManager);
  const signal={valleyFront:{value:new T.Vector2()},road:roadLight(),strike:{value:new T.Vector3()},flash:{value:0},position:{value:new T.Vector3()},power:{value:0},visibility:{value:0},
    reflection:{value:null},mirrorVP:{value:new T.Matrix4()},mirrorLevel:{value:0}};
  const sites=forestSites(randomSource(),ground);
  sites.push(...undergrowth(sites,randomSource(),ground));
  const animateTerrain=terrain(scene,data.indoor,signal,sites);
  const material=(color,map=stone,roughness=.76)=>new T.MeshStandardMaterial({color,map,bumpMap:map,bumpScale:.038,roughness});
  const iron=material(0x464342,stone,.32),rust=material(0x925132,stain,.48);
  const rail=material(0x96948c,stone,.28);
  const lit=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
  const amber=lit(5,1.65,.32),red=lit(5,.04,.01),tube=lit(9,4,1.3);
  const batches=new Map(),obj=new T.Object3D();
  function box(x,y,z,w,h,d,mat,rz=0,ry=0,rx=0){
    obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz,'YXZ');obj.updateMatrix();
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(obj.matrix.clone());
  }
  const halo=sharedGlow();
  function glow(x,y,z,size,color=0xff9d43){
    const s=new T.Sprite(new T.SpriteMaterial({map:halo,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.55}));
    s.position.set(x,y,z);s.scale.setScalar(size);scene.add(s);return s;
  }
  function lamp(x,y,z,power){
    const l=new T.PointLight(0xffab57,power,14);l.position.set(x,y,z);scene.add(l);return l;
  }
  addSigns(scene,randomSource(),T.DefaultLoadingManager);
  const loader=new GLTFLoader();
  loader.register(architectureTextures(trackClone));
  outsideStartView(()=>dam(scene,red,glow,signal.deck,loader));
  box(-32,-1,-30,.38,11,.42,rail);
  for(let i=0;i<20;i++)box(-31.78,-5.5+i*.5,-30,.1,.14,.44,i%2?rust:iron);
  // Gatehouse and open winch bay
  glow(4.62,3.12,20.55,1.8);
  const station=[lamp(4.2,2.9,21,33),lamp(2.8,2.5,17,8),lamp(8.8,3,16,22),lamp(5,2.62,17,17)];
  const altar=lamp(-7,-2.7,-87.8,22),nave=lamp(-7,.4,-80,12),candles=[];
  for(const sign of [-1,1])for(let i=0;i<3;i++)candles.push(glow(-7+sign*(.8+i*.23),-3.76,-88.6,.48));
  guardrail(scene,stain,box,iron,rust);
  box(-3.96,1.13,19,.078,2.32,.078,rust,-.16);
  glow(-7,5,-71.64,9);
  box(11,-5,-45,.12,2.6,.12,rust);
  const updateScenery=scenery(scene,data.shore,signal,sites);
  const cube=new T.BoxGeometry();
  for(const [mat,list] of batches){
    const batch=new T.InstancedMesh(cube,mat,list.length);
    list.forEach((m,i)=>batch.setMatrixAt(i,m));
    batch.castShadow=batch.receiveShadow=!mat.isMeshBasicMaterial&&!mat.transparent;scene.add(batch);
  }
  // Share two pools of light between houses to keep the shader cost bounded.
  const lamps=[lamp(0,0,0,0),lamp(0,0,0,0)];
  for(const l of lamps){l.distance=4.7;l.decay=2;}
  const cone=new T.SpotLight(0xffca87,0,5,1.17,.74);
  cone.castShadow=true;cone.shadow.mapSize.set(512,512);
  cone.shadow.normalBias=.012;cone.shadow.autoUpdate=false;
  scene.add(cone,cone.target);

  const illuminate=roomLight(scene,signal.deck);
  const updateNotes=doorNotices(scene,illuminate);
  const updateBuildings=buildings({loader,scene,addresses:data.houses,amber,red,tube,illuminate,signal});
  let streamFurniture=false;
  outsideStartView(()=>{streamFurniture=true});
  const models=collection(scene,data,illuminate,()=>{
    cone.shadow.needsUpdate=true;
    scene.traverse(o=>{if(o.isDirectionalLight)o.shadow.needsUpdate=true});
  });
  // Hide fine free-standing props at village distances.
  const details=scene.children.filter(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.position.z>-38)return false;
    o.geometry.computeBoundingSphere();
    return o.geometry.boundingSphere.radius<.72;
  });
  const updateLamps=houseLamps(data.houses,lamps,cone,illuminate);
  const district=[altar,nave,...lamps];
  let atStation;
  const cold=new T.Color(0x79dfff);
  let pulse=0,side=0;
  return {...data,signal,ring(direction){
    side=direction;pulse=1;altar.userData.start=null;
  },update(t,player,weather){
    if(pulse>0){
      altar.userData.start??=t;
      pulse=Math.max(0,1-(t-altar.userData.start)/.79);
      // Reuse the altar lamp to avoid changing the shader light count.
      altar.position.x=-7+side*pulse;
      altar.intensity=22+pulse*24;
      altar.color.setHex(0xffab57).lerp(cold,pulse);
      for(const candle of candles){
        const power=side===0||Math.sign(candle.position.x+7)===side?pulse:0;
        candle.scale.setScalar(.48+power*1.45);
        candle.material.color.setHex(0xff9d43).lerp(cold,power);
      }
    }
    updateNotes(data.indoor(player.x,player.z));
    updateBuildings(player,weather?.lean);
    if(streamFurniture)models(player);
    updateScenery(player,t,weather);
    for(const m of details)m.visible=player.distanceToSquared(m.position)<30*30;

    // No point light can reach across the empty pass. Keep the count
    // fixed when swapping zones to avoid recompiling every PBR shader.
    if(compact){
      const near=player.z>(atStation?-21:-15);
      if(near!==atStation){
        for(const light of station)light.visible=near;
        for(const light of district)light.visible=!near;
        if(near)updateLamps(player);
        atStation=near;
      }
    }
    if(!atStation)updateLamps(player);
    signal.valleyFront.value.set(weather?.drift??0,weather?.shower??.6);
    animateTerrain(t,player,weather);red.color.r=2.8+2.4*Math.sin(t*3);
  }};
}
