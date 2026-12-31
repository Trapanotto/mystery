import {skyline} from './skyline.js';
import {includeAddress,villageQueue} from './villageParts.js';
import {placeStatic,packedArchitecture,loadModel,afterStart} from './mobileAssets.js';
import * as T from '../vendor/three.js';
import {winchFinish,fittings} from './winch.js';
import {surface} from './surfaces.js';
import {rainGlass,paneLight} from './rainGlass.js';
import {randomSource} from './terrain.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The map and glTF use metres and share a world origin. Each address references
// a shared roof mesh and has separate interior, street and distant geometry.
export function buildings({loader=new GLTFLoader(),scene,addresses,amber,red,tube,illuminate,signal}){
  const hardware=new T.Mesh(fittings(),new T.MeshStandardMaterial({vertexColors:true,metalness:.61,roughness:.44}));
  hardware.position.set(10.3,1,17.41);hardware.name='Seilwinde';hardware.receiveShadow=true;
  const glaze=rainGlass(signal,randomSource());
  const lights={amber,red,tube},houses=[];
  const url='assets/architecture/altgrund.gltf';
  function install({scene:model},part){
    // A fallback to the original combined scene must not duplicate buildings.
    if(part)for(const child of [...model.children]){
      if(!includeAddress(part,child.name))model.remove(child);
    }
    model.name=part==='werk'?'Werk':part&&part!=='village'?part:'Altgrund';
    for(const address of model.children){
      if(!address.name.startsWith('Haus'))continue;
      const parts={position:address.position};
      for(const child of address.children)if(child.userData.part)parts[child.userData.part]=child;
      houses.push(parts);
    }
    model.traverse(obj=>{
      if(!obj.isMesh)return;
      const machine=obj.material.name==='metal'&&obj.parent.name==='Werk_outside';
      if(machine)obj.material=obj.material.clone();
      const mat=obj.material;
      if(lights[mat.name])obj.material=lights[mat.name];
      if(['lime','stone','timber'].includes(mat.name))mat.userData.floodStains=true;
      if(mat.name==='boards')mat.userData.floorboards=true;
      if(mat.name==='pane'){
        const address=/^Haus(\d+)_outside$/.exec(obj.parent.name);
        paneLight(obj.geometry,address?Number(address[1]):undefined);
        glaze(mat);
      }
      if(mat.transparent)mat.depthWrite=false;
      for(const map of [mat.map,mat.normalMap,mat.roughnessMap])if(map)map.anisotropy=4;
      obj.castShadow=obj.receiveShadow=!mat.transparent&&!obj.material.isMeshBasicMaterial;
      illuminate.attach(obj);
      if(machine)winchFinish(mat,surface('worn_asphalt').roughnessMap);
    });
    placeStatic(part&&part!=='village'&&part!=='werk'?district:scene,model);
    replaceSkyline?.(part);
    if(!part||part==='werk')placeStatic(scene,hardware);
    scene.traverse(o=>{if(o.isDirectionalLight)o.shadow.needsUpdate=true});
  }
  const district=new T.Group();
  district.name='Altgrund';
  const camera=scene.children.find(o=>o.isPerspectiveCamera);
  const replaceSkyline=packedArchitecture?skyline(scene,addresses):null;
  let waiting,streaming=false;
  if(packedArchitecture){
    scene.add(district);
    loadModel(loader,url,g=>install(g,'werk'),'werk');
    afterStart(()=>{streaming=true});
  }else loader.load(url,install);
  return (player,lean)=>{
    if(packedArchitecture){
      waiting??=villageQueue(addresses,player);
      // Restore the player's surroundings before the first draw. A phone
      // can leave distant streets in silhouette until approached or zoomed.
      const radius=!streaming?42:lean&&camera?.fov>=50?65:Infinity;
      for(let i=waiting.length-1;i>=0;i--){
        const {name,priority}=waiting[i];
        if(priority()>radius)continue;
        waiting.splice(i,1);
        loadModel(loader,url,g=>install(g,name),name,()=>Math.min(32,priority()*.36));
      }
    }
    hardware.visible=player.distanceToSquared(hardware.position)<18**2;
    for(const house of houses){
      const distance=house.position.distanceToSquared(player);
      house.inside.visible=distance<24**2;
      // Hysteresis prevents flicker while walking along the changeover radius.
      house.outside.visible=distance<(house.outside.visible?43:39)**2;
      house.roof.visible=house.outside.visible;
      house.ridge.visible=house.far.visible=!house.outside.visible;
    }
  };
}
