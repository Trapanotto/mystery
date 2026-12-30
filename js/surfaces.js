import {surfaceMap} from './startTextures.js';
import * as T from '../vendor/three.js';

const base='assets/polyhaven/';
const library=new Map();

export function surface(name,repeatX=1,repeatY=1){
  const key=[name,repeatX,repeatY].join('/');
  if(library.has(key))return library.get(key);
  const texture=kind=>surfaceTexture(name,kind,repeatX,repeatY);
  const packed=['worn_asphalt','damaged_plaster','old_stone_wall'].includes(name);
  const roughnessMap=texture(packed?'arm':'rough');
  const maps={map:texture('diff'),normalMap:texture('nor_gl'),roughnessMap,
    aoMap:packed?roughnessMap:null,aoMapIntensity:.76,roughness:.96};
  library.set(key,maps);
  return maps;
}

export function surfaceTexture(name,kind,repeatX=1,repeatY=1){
  const tex=surfaceMap(base+name+'_'+kind+'_1k.jpg');
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(repeatX,repeatY);tex.anisotropy=4;
  if(kind==='diff')tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
