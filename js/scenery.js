import {loadModel,outsideStartView} from './mobileAssets.js';
import {refreshInstances,grassRange} from './verge.js';
import {alpineMaterial,shapeRidge} from './alpine.js';
import {surface} from './surfaces.js';
import {forest,ledges} from './forest.js';
import {ground,randomSource} from './terrain.js';
import {windField} from './wind.js';
import * as T from '../vendor/three.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// A single template per species. Restrict the active instance range before
// submitting the draw, including the normal/depth and shadow passes.
export function scenery(scene,pieces,signal,sites){
  let trees,updateCliff;
  const loader=new GLTFLoader(),batches=[],wind=windField();
  const camera=scene.children.find(o=>o.isPerspectiveCamera);
  const frustum=new T.Frustum(),projection=new T.Matrix4(),area=new T.Sphere();
  for(const asset of new Set(pieces.map(p=>p.asset))){
    const group=pieces.filter(p=>p.asset===asset);
    const load=()=>loadModel(loader,'assets/models/'+asset+'.glb',({scene:root})=>{
      root.updateMatrixWorld(true);
      const fir=asset==='fir_sapling';
      const mountain=asset==='mountainside',grass=asset==='grass_medium_02';
      const treeBounds=new T.Box3().setFromObject(root);
      const meshes=[];
      root.traverse(o=>{if(o.isMesh)meshes.push(o)});
      meshes.forEach((m,index)=>{
        const geo=m.geometry.clone().applyMatrix4(m.matrixWorld);
        geo.computeBoundingBox();
        const bounds=fir?treeBounds:geo.boundingBox,size=bounds.getSize(new T.Vector3());
        geo.translate(-(bounds.min.x+bounds.max.x)/2,-bounds.min.y,-(bounds.min.z+bounds.max.z)/2);
        const scale=1/Math.max(size.x,size.y,size.z);
        geo.scale(scale,scale,scale);
        if(mountain)shapeRidge(geo);
        const items=group.filter((_,i)=>fir||i%meshes.length===index).map(p=>{
          const obj=new T.Object3D();
          obj.position.set(p.x,p.y,p.z);obj.rotation.y=p.angle;obj.scale.setScalar(p.size);
          if(mountain){
            obj.rotation.order='YXZ';
            obj.rotation.z=p.x<0?-.28:.36;
            obj.scale.x*=1.24;
          }
          if(grass){
            const habit=.5+.5*Math.sin(p.z*7.2+p.x*3.77);
            obj.scale.x*=1.1+.52*habit;
            obj.scale.y*=1.19-.42*habit;
            obj.scale.z*=1.07+.37*habit;
          }
          obj.updateMatrix();
          return {p,matrix:obj.matrix,limit:grass?grassRange(obj.scale.y):undefined};
        });
        const mat=m.material.clone();
        if(grass){
          mat.color.setHex(0xf1f3d8);
          mat.emissiveMap=mat.map;mat.emissive.setHex(0x918461);
        }
        if(asset==='rock_moss_set_01')mat.color.setHex(0xc9bfba);
        if(mountain)updateCliff=alpineMaterial(mat,surface('brown_mud_rocks_01'),signal);
        const batch=new T.InstancedMesh(geo,mat,items.length);
        // These small/porous silhouettes have their own direct shadows.
        // Omit them from the extra opaque GTAO geometry pass.
        batch.userData.skipAO=asset!=='tree_stump_01';
        batch.name=asset;batch.count=0;batch.receiveShadow=true;
        batch.castShadow=!mountain&&!grass&&asset!=='rock_07'&&asset!=='dry_branches_medium_01';
        if(grass||fir)wind.attach(batch,size.y*scale,grass);
        const debris=asset==='rock_07'||asset==='dry_branches_medium_01';
        const range=grass?14:asset==='rock_07'?13:fir||asset==='dead-pine-tree'?68:debris?15:32;
        if(debris)wind.attachDebris(batch,range);
        if(mountain){
          items.forEach(({matrix},i)=>batch.setMatrixAt(i,matrix));
          sites.push(...ledges(geo,items.map(item=>item.matrix),randomSource(),ground));
          trees=forest(scene,signal,sites);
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
    if(['tree_stump_01','dead-pine-tree','rock_moss_set_01','dry_branches_medium_01','rock_07'].includes(asset))
      outsideStartView(load);
    else load();
  }
  let lastX=Infinity,lastZ=Infinity,lastCount=-1;
  const heading=new T.Quaternion();
  let fov,aspect,lastLean;
  return (player,t,weather)=>{
    wind.update(t,weather,player);
    trees?.(weather);
    updateCliff?.(weather);
    const lean=!!weather?.lean;
    const shifted=lean!==lastLean||lastCount!==batches.length||Math.hypot(player.x-lastX,player.z-lastZ)>=.85;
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
