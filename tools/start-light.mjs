// Reduce the existing linear-light probe by 2 per axis. Each RGBE pixel
// has a shared exponent, so averaging its four encoded bytes is incorrect.
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';

const folder=new URL('../assets/mobile/',import.meta.url);
const probe=readFileSync(new URL('kloppenheim_06.hdr',folder));
const header=(w,h)=>Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y '+h+' +X '+w+'\n');
const original=header(256,128);
assert(probe.subarray(0,original.length).equals(original));
const raw=probe.subarray(original.length);
assert.equal(raw.length,256*128*4);
const output=Buffer.alloc(128*64*4);
for(let y=0;y<64;y++)for(let x=0;x<128;x++){
  const rgb=[0,0,0],offset=(y*128+x)*4;
  for(const index of [0,1,256,257]){
    const p=((y*256+x)*2+index)*4;
    for(let c=0;c<3;c++)rgb[c]+=raw[p+c]/255*2**(raw[p+3]-128)/4;
  }
  const exp=Math.ceil(Math.log2(Math.max(...rgb,1e-20)));
  for(let c=0;c<3;c++)output[offset+c]=Math.round(255*rgb[c]/2**exp);
  output[offset+3]=exp+128;
}
writeFileSync(new URL('start-light.hdr',folder),Buffer.concat([header(128,64),output]));
