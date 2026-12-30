import {compact,loadModel,outsideStartView,afterStart} from './mobileAssets.js';
import {sceneryGeometry,instanceCapacity,refreshInstances,sceneryItems,sceneryRange,approachLoads} from './verge.js';
import {alpineMaterial,shapeRidge} from './alpine.js';
import {surface} from './surfaces.js';
import {forest,ledges} from './forest.js';
import {ground,randomSource} from './terrain.js';
import {windField} from './wind.js';
import * as T from '../vendor/three.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// A single template per species. Restrict the active instance range before
// submitting the draw, including the normal/depth and shadow passes.
export function scenery(scene,pieces,signal,sites,atlas){
  let trees,updateCliff;
  const loader=new GLTFLoader(),batches=[],wind=windField();
  const camera=scene.children.find(o=>o.isPerspectiveCamera);
  const frustum=new T.Frustum(),projection=new T.Matrix4(),area=new T.Sphere();
  const pending=[];
  for(const asset of new Set(pieces.map(p=>p.asset))){
    const group=pieces.filter(p=>p.asset===asset);
    const range=sceneryRange(asset);
    const load=()=>loadModel(loader,'assets/models/'+asset+'.glb',({scene:root})=>{
      root.updateMatrixWorld(true);
      const fir=asset==='fir_sapling';
      const mountain=asset==='mountainside',grass=asset==='grass_medium_02';
      const treeBounds=fir?new T.Box3().setFromObject(root):null;
      const meshes=[];
      root.traverse(o=>{if(o.isMesh)meshes.push(o)});
      const geometries=sceneryGeometry(meshes);
      meshes.forEach((m,index)=>{
        const geo=geometries[index];
        // Skip recomputing intermediate bounds on every matrix operation.
        geo.boundingBox=geo.boundingSphere=null;
        geo.applyMatrix4(m.matrixWorld);
        if(!fir)geo.computeBoundingBox();
        const bounds=fir?treeBounds:geo.boundingBox,size=bounds.getSize(new T.Vector3());
        geo.boundingBox=null;
        geo.translate(-(bounds.min.x+bounds.max.x)/2,-bounds.min.y,-(bounds.min.z+bounds.max.z)/2);
        const scale=1/Math.max(size.x,size.y,size.z);
        geo.scale(scale,scale,scale);
        if(mountain)shapeRidge(geo);
        else geo.computeBoundingSphere();
        const items=sceneryItems(group.filter((_,i)=>fir||i%meshes.length===index),asset);
        const mat=m.material.clone();
        if(grass){
          mat.color.setHex(0xf1f3d8);
          mat.emissiveMap=mat.map;mat.emissive.setHex(0x918461);
        }
        if(asset==='rock_moss_set_01')mat.color.setHex(0xc9bfba);
        if(mountain)updateCliff=alpineMaterial(mat,surface('brown_mud_rocks_01'),signal);
        const capacity=mountain?items.length:instanceCapacity(items,range);
        const batch=new T.InstancedMesh(geo,mat,capacity);
        // These small/porous silhouettes have their own direct shadows.
        // Omit them from the extra opaque GTAO geometry pass.
        batch.userData.skipAO=asset!=='tree_stump_01';
        batch.name=asset;batch.count=0;batch.receiveShadow=true;
        batch.castShadow=!mountain&&!grass&&asset!=='rock_07'&&asset!=='dry_branches_medium_01';
        if(grass||fir)wind.attach(batch,size.y*scale,grass);
        const debris=asset==='rock_07'||asset==='dry_branches_medium_01';
        if(debris)wind.attachDebris(batch,range);
        if(mountain){
          items.forEach(({matrix},i)=>batch.setMatrixAt(i,matrix));
          sites.push(...ledges(geo,items.map(item=>item.matrix),randomSource(),ground));
          trees=forest(scene,signal,sites,atlas);
          batch.count=items.length;
          scene.add(batch);
          return;
        }
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
        batch.frustumCulled=false;
        scene.add(batch);
        batches.push({items,batch,cull:grass||debris,range});
      });
      if(meshes.length&&asset!=='mountainside')for(const o of scene.children){
        if(o.isDirectionalLight)o.shadow.needsUpdate=true;
      }
    });
    if(!compact||asset==='mountainside')load();
    else{
      const queue=()=>pending.push({group,range,load});
      if(['fir_sapling','rock_09','grass_medium_02'].includes(asset))queue();
      else outsideStartView(queue);
    }
  }
  let lastX=Infinity,lastZ=Infinity,lastCount=-1;
  const heading=new T.Quaternion();
  let fov,aspect,lastLean,prefetch=false,rescan=false;
  afterStart(()=>{prefetch=true;rescan=true});
  return (player,t,weather)=>{
    wind.update(t,weather,player);
    trees?.(weather);
    updateCliff?.(weather);
    const lean=!!weather?.lean;
    const shifted=lean!==lastLean||lastCount!==batches.length||Math.hypot(player.x-lastX,player.z-lastZ)>=.85;
    if(pending.length&&(shifted||rescan)){
      approachLoads(pending,player,prefetch?14:0);
      rescan=false;
    }
    if(!shifted&&(!camera||heading.angleTo(camera.quaternion)<.085&&fov===camera.fov&&aspect===camera.aspect))return;
    if(camera){
      heading.copy(camera.quaternion);fov=camera.fov;aspect=camera.aspect;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    if(shifted){lastLean=lean;lastX=player.x;lastZ=player.z;lastCount=batches.length}
    for(const entry of batches){
      if(shifted||entry.cull)refreshInstances(entry,lastX,lastZ,shifted,camera?frustum:null,area,lean);
    }
  };
}
