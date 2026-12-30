import * as T from '../vendor/three.js';
import {afterStart} from './mobileAssets.js';
import {startTiles,tileSize,columns} from './startTiles.js';

const owners=new WeakMap();
let preview=null;

// The village and the plant may share a source but use separate samplers.
// Dispose every old allocation before changing the source dimensions.
export function trackClone(original,copy){
  owners.get(original.source)?.add(copy);
}

export function surfaceMap(url){
  return preview?.(url)??new T.TextureLoader().load(url);
}

export function prepareStartTextures(manager){
  const path='assets/mobile/start-tiles.jpg';
  const atlas=new T.ImageLoader(new T.LoadingManager()).loadAsync(path).catch(()=>null);
  const upgrades=[];
  function tile(url,ready){
    const index=startTiles.indexOf(url.split('/').pop());
    if(index<0)return null;
    const texture=new T.Texture();
    manager.itemStart(url);
    atlas.then(async image=>{
      if(!image||image.width!==tileSize*columns||image.height!==tileSize*Math.ceil(startTiles.length/columns)){
        texture.image=await new T.ImageLoader(manager).loadAsync(url);
      }else{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=tileSize;
        canvas.getContext('2d').drawImage(image,index%columns*tileSize,Math.floor(index/columns)*tileSize,
          tileSize,tileSize,0,0,tileSize,tileSize);
        texture.image=canvas;
        owners.set(texture.source,new Set([texture]));
        upgrades.push({url,texture});
      }
      texture.needsUpdate=true;
      ready?.(texture);
    }).catch(error=>{
      console.warn('Starttextur fehlt',url,error);
      ready?.(texture);
      manager.itemError(url);
    }).finally(()=>manager.itemEnd(url));
    return texture;
  }
  preview=tile;
  const pattern=/^\.\.\/polyhaven\/.*\.jpg$/;
  manager.addHandler(pattern,{load(url,ready,progress,error){
    return tile(url,ready)??new T.TextureLoader(manager).load(url,ready,progress,error);
  }});
  afterStart(()=>{
    manager.removeHandler(pattern);
    preview=null;
    // Two requests at a time. Let a frame through between replacements.
    async function refine(){
      while(upgrades.length){
        const {url,texture}=upgrades.shift();
        const copies=owners.get(texture.source);
        try{
          const image=await new T.ImageLoader(manager).loadAsync(url);
          await new Promise(resolve=>requestAnimationFrame(resolve));
          for(const copy of copies)copy.dispose();
          texture.image=image;
          for(const copy of copies)copy.needsUpdate=true;
        }catch(error){console.warn('Vorschautextur bleibt aktiv',url,error)}
        finally{owners.delete(texture.source)}
      }
    }
    refine();refine();
  });
}
