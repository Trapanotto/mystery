import * as T from '../vendor/three.js';
import {afterStart,stream,compact} from './mobileAssets.js';
import {startTiles,tileSize,columns} from './startTiles.js';

const owners=new WeakMap();
let preview=null;

// The village and the plant may share a source but use separate samplers.
// Dispose every old allocation before changing the source dimensions.
export function trackClone(original,copy){
  owners.get(original.source)?.add(copy);
}

// glTF also clones maps internally for UV channels and transforms.
class PreviewTexture extends T.Texture {
  clone(){
    const copy=super.clone();
    trackClone(this,copy);
    return copy;
  }
}

export function surfaceMap(url){
  return preview?.(url)??new T.TextureLoader().load(url);
}

export function detailAllowed(nav){
  const link=nav?.connection;
  return !link?.saveData&&!['slow-2g','2g'].includes(link?.effectiveType)&&
    !(nav?.deviceMemory>0&&nav.deviceMemory<=2);
}

export function prepareStartTextures(manager,renderer){
  const path='assets/mobile/start-tiles.jpg';
  const atlas=new T.ImageLoader(new T.LoadingManager()).loadAsync(path).catch(()=>null);
  const upgrades=[];
  function tile(url,ready){
    const index=startTiles.indexOf(url.split('/').pop());
    if(index<0)return null;
    const texture=new PreviewTexture();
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
    const detail=compact&&renderer&&detailAllowed(globalThis.navigator)
      ?upgrades.filter(({url})=>url.endsWith('_diff_1k.jpg')):[];
    async function replace({url,texture},fine){
      const copies=owners.get(texture.source);
      try{
        const image=await stream('image',async()=>{
          const path=fine?'assets/mobile/detail-'+url.split('/').pop():url;
          const img=await new T.ImageLoader(manager).loadAsync(path);
          if(img.decode)await img.decode();
          return img;
        },()=>fine?100:10);
        await stream(null,()=>{
          for(const copy of copies)copy.dispose();
          // WebGL storage is immutable. A fresh source also prevents
          // reusing the old allocation through Three's sampler cache.
          owners.delete(texture.source);
          const source=new T.Source(image);
          owners.set(source,copies);
          for(const copy of copies){
            copy.source=source;
            copy.needsUpdate=true;
          }
          // Upload while the game has yielded, before the next draw.
          renderer?.initTexture(texture);
        });
      }catch(error){console.warn('Bisherige Textur bleibt aktiv',url,error)}
      finally{if(fine||!detail.some(item=>item.texture===texture))owners.delete(texture.source)}
    }
    async function refine(){
      while(upgrades.length)await replace(upgrades.shift(),false);
    }
    // First fill every preview, then improve one colour map at a time.
    Promise.all([refine(),refine()]).then(async()=>{
      for(const item of detail)await replace(item,true);
    });
  });
}
