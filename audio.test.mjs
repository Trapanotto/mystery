import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAudioSystem} from './js/audio.js';

const bytes=readFileSync(new URL('./assets/audio/altgrund.wav',import.meta.url));
assert.equal(bytes.toString('ascii',0,4),'RIFF');
assert.equal(bytes.toString('ascii',8,12),'WAVE');
assert.equal(bytes.readUInt16LE(22),1);
assert.equal(bytes.readUInt16LE(34),16);
const rate=bytes.readUInt32LE(24);
const samples=new Int16Array(bytes.buffer,bytes.byteOffset+44,bytes.readUInt32LE(40)/2);
const voices=[],loads=[];
function channel(){
  const value={setTargetAtTime(){}};
  return {gain:{...value},pan:{...value},frequency:{...value},Q:{...value},connect(node){return node}};
}
let suspended=false;
class Context{
  async suspend(){suspended=true}
  async resume(){suspended=false}
  currentTime=0;
  createGain=channel;
  createStereoPanner=channel;
  createBiquadFilter=channel;
  decodeAudioData=async()=>samples;
  createBufferSource(){
    return {...channel(),playbackRate:{setTargetAtTime(){}},stop(){},start(time,offset,length){
      const end=this.loop?this.loopEnd:offset+length;
      const a=Math.round(offset*rate),b=Math.round(end*rate);
      assert(a>=0&&b<=samples.length&&b>a);
      assert(samples.subarray(a,b).some(v=>Math.abs(v)>1000));
      if(this.loop){
        assert.equal(offset,this.loopStart);
        assert(Math.abs(samples[a]-samples[b-1])<3000);
      }
      voices.push(offset);
    }};
  }
}
globalThis.window={AudioContext:Context};
globalThis.fetch=async path=>{
  loads.push(path);return {ok:true,arrayBuffer:async()=>bytes};
};
const audio=createAudioSystem();
audio.setEnabled(true);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(voices.length,2);
audio.ambience(false,-12,-75,0,true);
audio.triggerThunder();
audio.playShutter();
for(const surface of ['wood','gravel','mud'])for(let i=0;i<4;i++)audio.playFootstep(false,surface);
for(let i=0;i<4;i++)audio.interact(i);
audio.interference();
audio.flyby({x:3,y:20,z:0},{x:0,y:0,z:-71},0,1,.9);
audio.flyby(null);
assert.equal(new Set(voices).size,15);
audio.setEnabled(false);
const muted=voices.length;
audio.playFootstep(true,'wood');audio.triggerThunder();
assert.equal(voices.length,muted);
audio.setEnabled(true);
audio.pause();
assert(suspended);
audio.triggerThunder();
assert.equal(voices.length,muted);
audio.setEnabled(true);
assert(!suspended);
const before=voices.length;
audio.tune(.1);audio.tune(.8);audio.tune(1);
assert.equal(voices.length,before+2);
audio.tune(null);audio.tune(.2);
assert.equal(voices.length,before+4);
audio.tune(null);
assert.deepEqual(loads,['assets/audio/altgrund.wav']);
console.log('15 cues verified, three seamless loop boundaries, mute and single load');
const arrival=voices.length;
audio.busBrake(true);audio.busBrake(false);
assert.equal(voices.length,arrival+7);

const flac=readFileSync(new URL('./assets/mobile/altgrund.flac',import.meta.url));
assert.equal(flac.toString('ascii',0,4),'fLaC');
assert(flac.length<bytes.length*.6);
for(const mode of ['supported','unsupported','decode-error','missing']){
  loads.length=0;
  globalThis.document={createElement:()=>({canPlayType:()=>mode==='unsupported'?'':'probably'})};
  globalThis.fetch=async path=>{
    loads.push(path);
    const packed=path.endsWith('.flac');
    return {ok:!packed||mode!=='missing',arrayBuffer:async()=>packed?flac:bytes};
  };
  window.AudioContext=class extends Context{
    decodeAudioData=async data=>{
      if(data===flac&&mode==='decode-error')throw Error('unsupported');
      return samples;
    };
  };
  const start=voices.length,compact=createAudioSystem(true);
  compact.setEnabled(true);compact.setEnabled(true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(voices.length,start+2);
  assert.deepEqual(loads,[
    ...(mode==='unsupported'?[]:['assets/mobile/altgrund.flac']),
    ...(mode==='supported'?[]:['assets/audio/altgrund.wav'])
  ]);
}
