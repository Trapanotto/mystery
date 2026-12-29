// Orthographic coverage and directional shading from the bundled CC0 glTF.
// Run with Node 22.2+ to rebuild the distant forest atlas without a GPU.
import {readFileSync,writeFileSync} from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
const base=new URL('../assets/models/',import.meta.url);
const bytes=readFileSync(new URL('fir_sapling.glb',base));
const jsonEnd=20+bytes.readUInt32LE(12);
const file=JSON.parse(bytes.toString('utf8',20,jsonEnd));
function data(index){
  const a=file.accessors[index],v=file.bufferViews[a.bufferView];
  const ArrayType={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
  return new ArrayType(bytes.buffer,bytes.byteOffset+jsonEnd+8+v.byteOffset,v.byteLength/ArrayType.BYTES_PER_ELEMENT);
}
const width=1024,height=512,ss=3,stride=width*ss;
const pixels=new Uint8Array(stride*height*ss);
const depth=new Float32Array(pixels.length).fill(-Infinity);
function draw(a,b,c,shade){
  const x1=b.x-a.x,x2=c.x-a.x,y1=b.y-a.y,y2=c.y-a.y,area=x1*y2-x2*y1;
  if(Math.abs(area)<.0001)return;
  const xMax=Math.max(a.x,b.x,c.x),yMax=Math.max(a.y,b.y,c.y);
  for(let y=Math.ceil(Math.min(a.y,b.y,c.y));y<=yMax;y++)
    for(let x=Math.ceil(Math.min(a.x,b.x,c.x));x<=xMax;x++){
      const u=((x-a.x)*y2-(y-a.y)*x2)/area,v=((y-a.y)*x1-(x-a.x)*y1)/area;
      if(u<0||v<0||u+v>1)continue;
      const at=y*stride+x,z=a.z*(1-u-v)+b.z*u+c.z*v;
      if(z<=depth[at])continue;
      depth[at]=z;
      pixels[at]=Math.min(255,shade*(.76+z*.7)*(1.28-.55*y/(ss*height)));
    }
}
for(let tile=0;tile<4;tile++){
  // Layer the sparse sapling's whorls to build four mature canopy profiles.
  for(let ring=0;ring<5+tile;ring++){
    const angle=tile*.91+ring*2.4,shrink=1-ring*.046;
    for(const part of file.meshes[0].primitives){
      const pos=data(part.attributes.POSITION),norm=data(part.attributes.NORMAL),idx=data(part.indices);
      const pts=[];
      for(let i=0;i<pos.length;i+=3){
        const x=pos[i]*Math.cos(angle)-pos[i+2]*Math.sin(angle);
        const z=pos[i]*Math.sin(angle)+pos[i+2]*Math.cos(angle);
        const h=(pos[i+1]+.008)/1.301*shrink;
        const lateral=x*(259+tile*7)*(1-.38*h)+Math.sin(h*8+tile)*3*h;
        pts.push({x:ss*(tile*256+128+lateral),y:ss*(508-501*h),z,light:Math.abs(norm[i+1])});
      }
      for(let i=0;i<idx.length;i+=3){
        const a=pts[idx[i]],b=pts[idx[i+1]],c=pts[idx[i+2]];
        draw(a,b,c,part.material===0?78:103+95*a.light);
      }
    }
  }
}
// Grayscale + alpha PNG. Preserve edge brightness through mip filtering.
const raw=Buffer.alloc(height*(width*2+1));
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let sum=0,count=0;
  for(let j=0;j<ss;j++)for(let i=0;i<ss;i++){
    const v=pixels[(y*ss+j)*stride+x*ss+i];sum+=v;if(v)count++;
  }
  const at=y*(width*2+1)+1+x*2;
  raw[at]=count?sum/count:136;
  raw[at+1]=Math.round(255*count/(ss*ss));
}
function chunk(name,body){
  const buf=Buffer.alloc(12+body.length);
  buf.writeUInt32BE(body.length);buf.write(name,4);body.copy(buf,8);
  buf.writeUInt32BE(crc32(buf.subarray(4,-4)),buf.length-4);
  return buf;
}
const header=Buffer.alloc(13);
header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=4;
writeFileSync(new URL('fir-horizon.png',base),Buffer.concat([
  Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))
]));
