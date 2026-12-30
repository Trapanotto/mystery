import * as THREE from '../vendor/three.js';
function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}
function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, clamp = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function heightCanvasToNormalCanvas(heightCanvas, strength = 2.6) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;
  const { canvas: nCanvas, ctx: nCtx } = makeCanvas(w, h);
  const outImg = nCtx.createImageData(w, h);
  const dst = outImg.data;
  const wm = w - 1;
  const hm = h - 1;

  for (let y = 0; y < h; y++) {
    const ym1 = ((y - 1) & hm) * w;
    const y0 = y * w;
    const yp1 = ((y + 1) & hm) * w;

    for (let x = 0; x < w; x++) {
      const xm1 = (x - 1) & wm;
      const xp1 = (x + 1) & wm;

      const tl = src[(ym1 + xm1) * 4];
      const t = src[(ym1 + x) * 4];
      const tr = src[(ym1 + xp1) * 4];
      const l = src[(y0 + xm1) * 4];
      const r = src[(y0 + xp1) * 4];
      const bl = src[(yp1 + xm1) * 4];
      const b = src[(yp1 + x) * 4];
      const br = src[(yp1 + xp1) * 4];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * (strength / 1020);
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * (strength / 1020);
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y0 + x) * 4;
      dst[idx] = ((-dx * invLen) * 0.5 + 0.5) * 255;
      dst[idx + 1] = ((dy * invLen) * 0.5 + 0.5) * 255;
      dst[idx + 2] = ((dz * invLen) * 0.5 + 0.5) * 255;
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(outImg, 0, 0);
  return nCanvas;
}
export function createWoodTexture(baseHex = '#594e3f', repeatX = 1, repeatY = 1) {
  const { canvas, ctx } = makeCanvas(256, 256);
  const rng = mulberry32(404);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    const v = Math.floor((rng() - 0.5) * 26);
    ctx.fillStyle = v > 0 ? `rgba(210, 198, 175, 0.08)` : `rgba(20, 18, 14, 0.14)`;
    ctx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(25, 20, 14, ${0.12 + rng() * 0.2})`;
    ctx.lineWidth = 1 + rng() * 1.5;
    ctx.beginPath();
    const y = rng() * 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (rng() - 0.5) * 14, 170, y + (rng() - 0.5) * 14, 256, y);
    ctx.stroke();
  }
  return finalizeTexture(canvas, { repeatX, repeatY, srgb: true });
}
export function createGlowSpriteTexture(innerColor = 'rgba(255, 255, 255, 1)', midColor = 'rgba(255, 220, 160, 0.35)') {
  const { canvas, ctx } = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 128);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.28, midColor);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return finalizeTexture(canvas, { srgb: true, clamp: true });
}
// These immutable maps belong to the page, not an individual lamp or
// particle system. Custom-colour glows still have independent lifetimes.
let glow,mist;
export function sharedGlow(){
  return glow??=createGlowSpriteTexture();
}
export function sharedMist(){
  return mist??=createMistTexture();
}
function createMistTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(2020);
  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 9; i++) {
    const x = 128 + (rng() - 0.5) * 70;
    const y = 128 + (rng() - 0.5) * 55;
    const r = 48 + rng() * 58;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(200, 210, 212, 0.28)');
    g.addColorStop(0.55, 'rgba(175, 185, 188, 0.09)');
    g.addColorStop(1, 'rgba(175, 185, 188, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}
export function createContactShadowTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  g.addColorStop(0, 'rgba(6, 6, 5, 0.78)');
  g.addColorStop(0.55, 'rgba(8, 8, 7, 0.42)');
  g.addColorStop(1, 'rgba(8, 8, 7, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas, { srgb: true, clamp: true });
}
export function createBarkTexture(repeatX = 2, repeatY = 4) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const { canvas: hCanvas, ctx: hCtx } = makeCanvas(size, size);
  const rng = mulberry32(2323);

  ctx.fillStyle = '#241e18';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#707070';
  hCtx.fillRect(0, 0, size, size);

  // Vertical bark ridges & dark fissures
  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 3 + rng() * 9;
    const h = 24 + rng() * 96;
    const fissure = rng() < 0.42;

    if (fissure) {
      ctx.fillStyle = `rgba(12, 10, 8, ${0.45 + rng() * 0.4})`;
      hCtx.fillStyle = `rgba(25, 25, 25, 0.45)`;
    } else {
      const r = 38 + Math.floor(rng() * 24);
      const g = 31 + Math.floor(rng() * 19);
      const b = 24 + Math.floor(rng() * 14);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.45)`;
      hCtx.fillStyle = `rgba(190, 190, 190, 0.32)`;
    }
    ctx.fillRect(x, y, w, h);
    ctx.fillRect(x, y - size, w, h);
    hCtx.fillRect(x, y, w, h);
    hCtx.fillRect(x, y - size, w, h);
  }

  // Subtle damp dark-olive moss specks on bark ridges
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(38, 48, 28, ${0.14 + rng() * 0.16})`;
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 2 + rng() * 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const nCanvas = heightCanvasToNormalCanvas(hCanvas, 3.4);
  return {
    map: finalizeTexture(canvas, { repeatX, repeatY, srgb: true }),
    normalMap: finalizeTexture(nCanvas, { repeatX, repeatY, srgb: false }),
  };
}
// Cutout sprays of needles for the individual boughs of each spruce.
export function needles(){
  const {canvas,ctx}=makeCanvas(512,256),rand=mulberry32(19);
  function stroke(x,y,u,v,w,color){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=w;ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  stroke(0,128,510,128,6,'#45392b');
  for(let i=0;i<110;i++){
    const x=rand()*465, dy=(rand()-.5)*240*(1-x/620),dx=45+rand()*60;
    stroke(x,128,x+dx,128+dy,3,'#183529');
    const color=['#375344','#284336','#102d26','#1d362b'][i%4];
    for(let j=0;j<45;j++){
      const f=rand(),u=x+dx*f,v=128+dy*f;
      stroke(u,v,u+rand()*32,v+(rand()-.45)*45,2+rand()*3,color);
    }
  }
  return finalizeTexture(canvas,{clamp:true});
}

// Rasterize the mineral flecks into one opaque tile. Fractional edge
// coverage keeps fine grain smooth without 85,000 canvas draw commands.
export function* grainSteps(data,random){
  const size=512;
  for(let i=0;i<data.length;i+=4){
    data[i]=172;data[i+1]=170;data[i+2]=162;data[i+3]=255;
  }
  for(let i=0;i<85000;i++){
    // The first 4000 flecks are larger and cover more rows.
    if(i===4000||i>4000&&i%12000===0)yield;
    const dark=random()<.5;
    const r=i<4000?random()*9:1.6,x=random()*size,y=random()*size;
    const right=Math.min(size,x+r),bottom=Math.min(size,y+r);
    const red=dark?23:255,green=dark?21:255,blue=dark?22:255;
    for(let row=Math.floor(y);row<bottom;row++){
      const alpha=(Math.min(row+1,bottom)-Math.max(row,y))*(dark?40:50)/255;
      for(let col=Math.floor(x);col<right;col++){
        const a=alpha*(Math.min(col+1,right)-Math.max(col,x));
        const k=(row*size+col)*4;
        data[k]+=a*(red-data[k]);
        data[k+1]+=a*(green-data[k+1]);
        data[k+2]+=a*(blue-data[k+2]);
      }
    }
  }
}

export async function paintDuringLoad(steps,textures,manager,name){
  manager.itemStart(name);
  try{
    // Let model requests start before painting. Resume on a task boundary
    // so input, progress updates and network callbacks can run between slices.
    do{
      if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
      else await new Promise(resolve=>setTimeout(resolve,0));
    }while(!steps.next().done);
    for(const texture of textures)texture.needsUpdate=true;
  }catch(error){
    console.error(error);
    manager.itemError(name);
  }finally{manager.itemEnd(name)}
}

export function roadTextures(rand,manager){
  const tile=makeCanvas(512,512),metal=makeCanvas(512,1024);
  const stone=finalizeTexture(tile.canvas),stain=finalizeTexture(metal.canvas);
  function* paint(){
    const image=tile.ctx.createImageData(512,512);
    yield* grainSteps(image.data,rand);
    tile.ctx.putImageData(image,0,0);
    yield;
    const c=metal.ctx;
    c.drawImage(stone.image,0,0,512,1024);
    for(let i=0;i<1200;i++){
      const x=rand()*512,y=rand()*1024;
      c.fillStyle=rand()<.6?'#201a130c':'#e8edf214';c.fillRect(x,y-300,rand()**3*13,rand()*620);
    }
    for(let i=0;i<8;i++){c.fillStyle='#25252a49';c.fillRect(0,i*128,512,2)}
    const g=c.createLinearGradient(0,0,0,1024);
    g.addColorStop(0,'#11141599');g.addColorStop(.18,'#14141400');g.addColorStop(.74,'#34333022');g.addColorStop(1,'#101312ce');
    c.fillStyle=g;c.fillRect(0,0,512,1024);
  }
  const steps=paint();
  if(manager)paintDuringLoad(steps,[stone,stain],manager,'Leitplanke');
  else while(!steps.next().done){}
  return {stone,stain};
}
