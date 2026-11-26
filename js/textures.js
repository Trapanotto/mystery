import * as THREE from 'three';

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

/**
 * Seeded pseudo-random generator for reproducible textures.
 */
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

/**
 * Fast Sobel filter converting a tileable heightfield canvas into a tangent-space normal map canvas.
 */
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

/**
 * 1024x1024 structured weathered concrete PBR set (map + normalMap + bumpMap + roughnessMap).
 */
export function createConcreteTextures(repeatX = 6, repeatY = 10) {
  const size = 1024;
  const { canvas, ctx } = makeCanvas(size, size);
  const { canvas: hCanvas, ctx: hCtx } = makeCanvas(size, size);
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(size, size);
  const rng = mulberry32(101);

  ctx.fillStyle = '#484640';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#868686';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4'; // Structured rough matte base
  rCtx.fillRect(0, 0, size, size);

  // Broad concrete pour variation & oil patches
  for (let i = 0; i < 1100; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 10 + rng() * 58;
    const shade = Math.floor(42 + rng() * 48);
    ctx.fillStyle = `rgba(${shade}, ${shade - 1}, ${shade - 4}, ${0.06 + rng() * 0.11})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const hShade = Math.floor(96 + rng() * 68);
    hCtx.fillStyle = `rgba(${hShade}, ${hShade}, ${hShade}, 0.16)`;
    hCtx.beginPath();
    hCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    hCtx.fill();

    const rShade = Math.floor(155 + rng() * 85);
    rCtx.fillStyle = `rgba(${rShade}, ${rShade}, ${rShade}, 0.18)`;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Coarse gravel pitting & exposed aggregate stone specks
  for (let i = 0; i < 24000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 1.5 + rng() * 2.5;
    const v = Math.floor(28 + rng() * 85);
    ctx.fillStyle = `rgba(${v + 4}, ${v + 2}, ${v - 2}, 0.34)`;
    ctx.fillRect(x, y, s, s);

    const hv = rng() > 0.38 ? Math.floor(145 + rng() * 95) : Math.floor(25 + rng() * 55);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.42)`;
    hCtx.fillRect(x, y, s, s);
  }

  // Deep slab expansion joints with lighter worn chamfer edges
  for (let g = 256; g <= size; g += 256) {
    const pos = g % size;
    ctx.strokeStyle = 'rgba(115, 110, 100, 0.32)';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(size, pos); ctx.stroke();

    ctx.strokeStyle = 'rgba(16, 15, 13, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(size, pos); ctx.stroke();

    hCtx.strokeStyle = 'rgba(18, 18, 18, 0.92)';
    hCtx.lineWidth = 6;
    hCtx.beginPath(); hCtx.moveTo(pos, 0); hCtx.lineTo(pos, size); hCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(0, pos); hCtx.lineTo(size, pos); hCtx.stroke();
  }

  // Branched surface fractures
  for (let c = 0; c < 26; c++) {
    let cx = rng() * size;
    let cy = rng() * size;
    ctx.strokeStyle = 'rgba(14, 13, 11, 0.72)';
    ctx.lineWidth = 1.6;
    hCtx.strokeStyle = 'rgba(20, 20, 20, 0.85)';
    hCtx.lineWidth = 2.4;
    ctx.beginPath();
    hCtx.beginPath();
    ctx.moveTo(cx, cy);
    hCtx.moveTo(cx, cy);
    for (let s = 0; s < 14; s++) {
      cx += (rng() - 0.5) * 44;
      cy += (rng() - 0.5) * 44;
      ctx.lineTo(cx, cy);
      hCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    hCtx.stroke();
  }

  const normalCanvas = heightCanvasToNormalCanvas(hCanvas, 3.2);

  return {
    map: finalizeTexture(canvas, { repeatX, repeatY, srgb: true }),
    bumpMap: finalizeTexture(hCanvas, { repeatX, repeatY, srgb: false }),
    normalMap: finalizeTexture(normalCanvas, { repeatX, repeatY, srgb: false }),
    roughnessMap: finalizeTexture(rCanvas, { repeatX, repeatY, srgb: false }),
  };
}

/**
 * 1024x1024 structured wet asphalt road PBR set (map + normalMap + roughnessMap).
 */
export function createAsphaltTexture(repeatX = 4, repeatY = 92) {
  const size = 1024;
  const { canvas, ctx } = makeCanvas(size, size);
  const { canvas: hCanvas, ctx: hCtx } = makeCanvas(size, size);
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(size, size);
  const rng = mulberry32(202);

  ctx.fillStyle = '#1f2023';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#7e7e7e';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d2d2d2';
  rCtx.fillRect(0, 0, size, size);

  // Worn tire-polishing longitudinal wheel tracks (darker & smoother wet sheen)
  [195, 345, 675, 825].forEach((tx) => {
    const g = ctx.createLinearGradient(tx - 70, 0, tx + 70, 0);
    g.addColorStop(0, 'rgba(14, 15, 17, 0)');
    g.addColorStop(0.5, 'rgba(11, 12, 14, 0.44)');
    g.addColorStop(1, 'rgba(14, 15, 17, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - 70, 0, 140, size);

    const rg = rCtx.createLinearGradient(tx - 70, 0, tx + 70, 0);
    rg.addColorStop(0, 'rgba(92, 92, 92, 0)');
    rg.addColorStop(0.5, 'rgba(92, 92, 92, 0.52)');
    rg.addColorStop(1, 'rgba(92, 92, 92, 0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(tx - 70, 0, 140, size);
  });

  // Subtle asphalt blotches & weathered aggregate patches
  for (let i = 0; i < 820; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 8 + rng() * 38;
    const v = Math.floor(18 + rng() * 32);
    ctx.fillStyle = `rgba(${v}, ${v + 1}, ${v + 3}, 0.16)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const hv = Math.floor(105 + rng() * 48);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.14)`;
    hCtx.beginPath();
    hCtx.arc(x, y, r * 0.75, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Two cold-patch asphalt repair zones inside tile
  [
    { x: 180, y: 240, w: 170, h: 120 },
    { x: 640, y: 690, w: 210, h: 145 },
  ].forEach((p) => {
    ctx.fillStyle = 'rgba(17, 18, 21, 0.55)';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = 'rgba(8, 9, 10, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    rCtx.strokeStyle = 'rgba(52, 52, 52, 0.85)';
    rCtx.lineWidth = 5;
    rCtx.strokeRect(p.x, p.y, p.w, p.h);
  });

  // High-density multi-scale crushed stone aggregate (quartz, granite, bitumen pits)
  for (let i = 0; i < 58000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const kind = rng();
    const s = kind > 0.9 ? 2.2 + rng() * 2.0 : (kind < 0.25 ? 1.0 + rng() * 1.1 : 1.4 + rng() * 1.6);

    let v;
    let hv;
    if (kind > 0.86) {
      // Bright crushed quartz/granite stone chip
      v = Math.floor(72 + rng() * 42);
      hv = Math.floor(205 + rng() * 48);
    } else if (kind < 0.22) {
      // Deep dark bitumen pore
      v = Math.floor(10 + rng() * 14);
      hv = Math.floor(20 + rng() * 35);
    } else {
      // Mid slate aggregate
      v = Math.floor(30 + rng() * 40);
      hv = Math.floor(130 + rng() * 65);
    }

    ctx.fillStyle = `rgba(${v}, ${v + (kind > 0.86 ? -2 : 1)}, ${v + 2}, 0.52)`;
    ctx.fillRect(x, y, s, s);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.56)`;
    hCtx.fillRect(x, y, s, s);
  }

  // Tar-sealed alligator cracks & branched fissure lines
  for (let c = 0; c < 18; c++) {
    let cx = rng() * size;
    let cy = rng() * size;
    ctx.strokeStyle = 'rgba(8, 8, 10, 0.9)';
    ctx.lineWidth = 2.6;
    rCtx.strokeStyle = 'rgba(42, 42, 42, 0.9)';
    rCtx.lineWidth = 4.2;
    hCtx.strokeStyle = 'rgba(205, 205, 205, 0.65)';
    hCtx.lineWidth = 2.8;
    ctx.beginPath(); rCtx.beginPath(); hCtx.beginPath();
    ctx.moveTo(cx, cy); rCtx.moveTo(cx, cy); hCtx.moveTo(cx, cy);
    const steps = 10 + Math.floor(rng() * 8);
    for (let s = 0; s < steps; s++) {
      cx += (rng() - 0.5) * 58;
      cy += (rng() - 0.5) * 58;
      ctx.lineTo(cx, cy); rCtx.lineTo(cx, cy); hCtx.lineTo(cx, cy);
      if (s === 4 && rng() > 0.45) {
        const bx = cx + (rng() - 0.5) * 44;
        const by = cy + (rng() - 0.5) * 44;
        ctx.lineTo(bx, by); ctx.moveTo(cx, cy);
        rCtx.lineTo(bx, by); rCtx.moveTo(cx, cy);
        hCtx.lineTo(bx, by); hCtx.moveTo(cx, cy);
      }
    }
    ctx.stroke(); rCtx.stroke(); hCtx.stroke();
  }

  const normalCanvas = heightCanvasToNormalCanvas(hCanvas, 5.0);

  return {
    map: finalizeTexture(canvas, { repeatX, repeatY, srgb: true }),
    normalMap: finalizeTexture(normalCanvas, { repeatX, repeatY, srgb: false }),
    roughnessMap: finalizeTexture(rCanvas, { repeatX, repeatY, srgb: false }),
  };
}

/**
 * Weathered concrete stucco wall PBR texture set (albedo + bump + dampness roughness).
 */
export function createWallStuccoTexture(repeatX = 2, repeatY = 1) {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const { canvas: bCanvas, ctx: bCtx } = makeCanvas(w, h);
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(w, h);
  const rng = mulberry32(303);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#514e44');
  grad.addColorStop(0.65, '#646053');
  grad.addColorStop(1, '#36362e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#dcdcdc'; // Mostly matte dry stucco
  rCtx.fillRect(0, 0, w, h);

  // Stucco pitting & aggregate
  for (let i = 0; i < 650; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 4 + rng() * 24;
    const v = Math.floor(45 + rng() * 55);
    ctx.fillStyle = `rgba(${v + 6}, ${v + 3}, ${v - 8}, 0.12)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(95 + rng() * 65);
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.25)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    bCtx.fill();
  }

  for (let i = 0; i < 5000; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const bv = Math.floor(60 + rng() * 135);
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.28)`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle horizontal formwork seams
  bCtx.strokeStyle = 'rgba(40, 40, 40, 0.55)';
  bCtx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(28, 26, 22, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 128; y < h; y += 128) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, y); bCtx.lineTo(w, y); bCtx.stroke();
  }

  // Vertical damp rain streaks (darker albedo + glossier roughness)
  for (let i = 0; i < 95; i++) {
    const x = rng() * w;
    const len = 70 + rng() * 360;
    const gw = 2 + rng() * 7;
    const g = ctx.createLinearGradient(x, 0, x, len);
    g.addColorStop(0, 'rgba(20, 22, 18, 0.45)');
    g.addColorStop(1, 'rgba(20, 22, 18, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, gw, len);

    const rg = rCtx.createLinearGradient(x, 0, x, len);
    rg.addColorStop(0, 'rgba(90, 90, 90, 0.7)');
    rg.addColorStop(1, 'rgba(90, 90, 90, 0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(x, 0, gw * 1.4, len);
  }

  // Bottom damp moss band
  for (let i = 0; i < 120; i++) {
    const x = rng() * w;
    const y = h - rng() * 65;
    ctx.fillStyle = `rgba(38, 46, 26, ${0.15 + rng() * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y, 8 + rng() * 20, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(canvas, { repeatX, repeatY, srgb: true }),
    bumpMap: finalizeTexture(bCanvas, { repeatX, repeatY, srgb: false }),
    roughnessMap: finalizeTexture(rCanvas, { repeatX, repeatY, srgb: false }),
  };
}

/**
 * Weathered wooden plank texture for bench, fence, and sign posts.
 */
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

/**
 * Rusty chipped-paint steel PBR texture set (albedo + pitted bump + rust roughness).
 */
export function createRustyMetalTexture(baseColor = '#8d897a', rustAmount = 0.45) {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const { canvas: bCanvas, ctx: bCtx } = makeCanvas(size, size);
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(size, size);
  const rng = mulberry32(505);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7a7a7a'; // Semi-glossy damp painted metal
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = Math.floor(110 + rng() * 45);
    ctx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 12}, 0.14)`;
    ctx.fillRect(x, y, 10 + rng() * 50, 8 + rng() * 40);
  }

  const patchCount = Math.floor(260 * rustAmount);
  for (let i = 0; i < patchCount; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 4 + rng() * 22;
    const rx = r;
    const ry = r * (0.6 + rng() * 1.1);
    const rot = rng() * Math.PI;
    const dark = rng() > 0.45;

    ctx.fillStyle = dark
      ? `rgba(74, 38, 22, ${0.35 + rng() * 0.45})`
      : `rgba(128, 62, 26, ${0.28 + rng() * 0.4})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();

    // Pitted rust relief & rough matte surface
    bCtx.fillStyle = 'rgba(42, 42, 42, 0.55)';
    bCtx.beginPath();
    bCtx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    bCtx.fill();

    rCtx.fillStyle = 'rgba(235, 235, 235, 0.85)';
    rCtx.beginPath();
    rCtx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    rCtx.fill();
  }

  return {
    map: finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true }),
    bumpMap: finalizeTexture(bCanvas, { repeatX: 1, repeatY: 1, srgb: false }),
    roughnessMap: finalizeTexture(rCanvas, { repeatX: 1, repeatY: 1, srgb: false }),
  };
}

/**
 * Arrow-shaped "Welcome to Signal Ridge — KEEP AN EYE ON THE SKY" roadside sign.
 * Pointing left on canvas so UV faces the viewer with the arrowhead pointing left.
 */
export function createSignalRidgeSignTexture() {
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = mulberry32(606);

  ctx.clearRect(0, 0, w, h);

  // Arrow board polygon (points LEFT)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(42, h * 0.5);
  ctx.lineTo(240, 44);
  ctx.lineTo(240, 118);
  ctx.lineTo(975, 118);
  ctx.lineTo(975, 394);
  ctx.lineTo(240, 394);
  ctx.lineTo(240, h - 44);
  ctx.closePath();

  // Dark weathered brown border
  ctx.fillStyle = '#3b2b1d';
  ctx.fill();
  ctx.clip();

  // Aged cream painted wood face
  const bg = ctx.createLinearGradient(0, 44, 0, h - 44);
  bg.addColorStop(0, '#c8beaa');
  bg.addColorStop(0.5, '#bbb09a');
  bg.addColorStop(1, '#9e927c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Inner dark pinstripe
  ctx.strokeStyle = '#3f2e1f';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(64, h * 0.5);
  ctx.lineTo(226, 68);
  ctx.lineTo(226, 134);
  ctx.lineTo(956, 134);
  ctx.lineTo(956, 378);
  ctx.lineTo(226, 378);
  ctx.lineTo(226, h - 68);
  ctx.closePath();
  ctx.stroke();

  // Classic retro UFO illustration on left side of arrow
  ctx.save();
  ctx.translate(222, 260);
  ctx.rotate(-0.18);
  ctx.strokeStyle = '#26211c';
  ctx.fillStyle = '#534d44';
  ctx.lineWidth = 4;
  // Dome
  ctx.beginPath();
  ctx.ellipse(0, -14, 34, 18, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Saucer rim
  ctx.fillStyle = '#6f675a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 74, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Beam lines
  ctx.strokeStyle = 'rgba(42, 36, 28, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-18, 22);
  ctx.lineTo(-38, 72);
  ctx.moveTo(18, 22);
  ctx.lineTo(38, 72);
  ctx.stroke();
  ctx.restore();

  // Text
  ctx.fillStyle = '#312317';
  ctx.textAlign = 'center';
  ctx.font = 'italic bold 48px Georgia, serif';
  ctx.fillText('Welcome to', 595, 196);

  ctx.fillStyle = '#251a11';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('Signal Ridge', 595, 286);

  ctx.fillStyle = '#3a2b1d';
  ctx.font = 'bold 34px "Courier New", monospace';
  ctx.fillText('KEEP AN EYE ON THE SKY', 595, 344);

  // Weathering grime & scuffs
  for (let i = 0; i < 280; i++) {
    const x = rng() * w;
    const y = rng() * h;
    ctx.fillStyle = `rgba(55, 42, 28, ${0.04 + rng() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, 3 + rng() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Vintage "SOUTH GASOLINE" metal sign.
 */
export function createSouthGasolineSignTexture() {
  const { canvas, ctx } = makeCanvas(512, 256);
  const rng = mulberry32(707);

  ctx.fillStyle = '#b9ad97';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#6f231e';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.fillStyle = '#7b251e';
  ctx.textAlign = 'center';
  ctx.font = 'bold 88px Georgia, serif';
  ctx.fillText('SOUTH', 256, 126);

  ctx.fillStyle = '#2c2723';
  ctx.font = 'bold 42px "Courier New", monospace';
  ctx.fillText('GASOLINE', 256, 188);

  // Rust speckles
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(68, 36, 20, ${0.12 + rng() * 0.28})`;
    ctx.beginPath();
    ctx.arc(rng() * 512, rng() * 256, 2 + rng() * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Vintage "TIRES / BATTERIES" sign.
 */
export function createTiresSignTexture() {
  const { canvas, ctx } = makeCanvas(512, 256);
  const rng = mulberry32(808);

  ctx.fillStyle = '#bdb49f';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#2a2a26';
  ctx.lineWidth = 12;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.fillStyle = '#24231f';
  ctx.textAlign = 'center';
  ctx.font = 'bold 74px Impact, Arial Black, sans-serif';
  ctx.fillText('TIRES', 256, 114);
  ctx.font = 'bold 54px "Courier New", monospace';
  ctx.fillText('BATTERIES', 256, 188);

  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = `rgba(60, 42, 26, ${0.1 + rng() * 0.24})`;
    ctx.fillRect(rng() * 512, rng() * 256, 4 + rng() * 14, 3 + rng() * 10);
  }
  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * "ICE" cooler chest front texture.
 */
export function createIceBoxTexture() {
  const { canvas, ctx } = makeCanvas(512, 384);
  const rng = mulberry32(909);

  ctx.fillStyle = '#c8c5b8';
  ctx.fillRect(0, 0, 512, 384);

  // Subtle horizontal lid seam
  ctx.fillStyle = '#8b8779';
  ctx.fillRect(0, 62, 512, 8);

  ctx.fillStyle = '#23272c';
  ctx.textAlign = 'center';
  ctx.font = 'bold 148px Arial Black, sans-serif';
  ctx.fillText('I C E', 256, 264);

  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = `rgba(60, 55, 42, ${0.06 + rng() * 0.14})`;
    ctx.beginPath();
    ctx.arc(rng() * 512, rng() * 384, 3 + rng() * 16, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * "NIGHT FREQUENCY" retro utility van side decal texture.
 */
export function createVanSideTexture() {
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = mulberry32(1010);

  // Off-white weathered body paint
  ctx.fillStyle = '#cdc8b8';
  ctx.fillRect(0, 0, w, h);

  // Lower body grime
  const grime = ctx.createLinearGradient(0, h * 0.65, 0, h);
  grime.addColorStop(0, 'rgba(65, 58, 45, 0)');
  grime.addColorStop(1, 'rgba(55, 48, 36, 0.35)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, h * 0.65, w, h * 0.35);

  // Retro triple racing stripes
  ctx.fillStyle = '#b43e25';
  ctx.fillRect(0, 295, w, 24);
  ctx.fillStyle = '#d17b28';
  ctx.fillRect(0, 323, w, 16);
  ctx.fillStyle = '#6c3420';
  ctx.fillRect(0, 343, w, 12);

  // "NIGHT FREQUENCY" badge box
  ctx.fillStyle = '#262320';
  ctx.fillRect(272, 138, 502, 92);
  ctx.strokeStyle = '#d17b28';
  ctx.lineWidth = 5;
  ctx.strokeRect(278, 144, 490, 80);

  ctx.fillStyle = '#e5dcc7';
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px "Courier New", monospace';
  ctx.fillText('NIGHT FREQUENCY', 546, 197);

  // Small radio wave icon cleanly left of text
  ctx.strokeStyle = '#d17b28';
  ctx.lineWidth = 4;
  for (let r = 9; r <= 23; r += 7) {
    ctx.beginPath();
    ctx.arc(302, 184, r, -0.7, 0.7);
    ctx.stroke();
  }

  // Soft weathered paint smudges & vertical water streaks (no hard circles)
  for (let i = 0; i < 65; i++) {
    const sx = rng() * w;
    const sy = rng() * h;
    const sr = 18 + rng() * 48;
    const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    sg.addColorStop(0, 'rgba(70, 58, 42, 0.055)');
    sg.addColorStop(1, 'rgba(70, 58, 42, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 45; i++) {
    const sx = rng() * w;
    ctx.fillStyle = 'rgba(55, 46, 34, 0.05)';
    ctx.fillRect(sx, 0, 1 + rng() * 3, h);
  }
  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Vintage gas pump dial face texture.
 */
export function createPumpDialTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#c8c1ad';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#2b2824';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.fillStyle = '#1d1c19';
  ctx.fillRect(36, 44, 184, 52);
  ctx.fillRect(36, 128, 184, 52);

  ctx.fillStyle = '#dfd9c7';
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('0 1 4 . 8', 128, 79);
  ctx.fillText('$ 0 4 . 9 5', 128, 163);

  ctx.fillStyle = '#2b2824';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('GALLONS', 128, 36);
  ctx.fillText('TOTAL SALE', 128, 120);
  ctx.fillStyle = '#7f241c';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('SOUTH', 128, 222);

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Small "CLOSED" glass door placard.
 */
export function createClosedSignTexture() {
  const { canvas, ctx } = makeCanvas(256, 128);
  ctx.fillStyle = '#18191b';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#dcd6c8';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = '#e5ded0';
  ctx.textAlign = 'center';
  ctx.font = 'bold 46px "Courier New", monospace';
  ctx.fillText('CLOSED', 128, 78);
  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Canopy fascia weathered "SOUTH" stencil texture.
 */
export function createCanopySouthTexture() {
  const { canvas, ctx } = makeCanvas(1024, 128);
  ctx.fillStyle = '#3b3933';
  ctx.fillRect(0, 0, 1024, 128);

  const rng = mulberry32(1111);
  for (let i = 0; i < 200; i++) {
    const v = Math.floor(40 + rng() * 32);
    ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 5}, 0.25)`;
    ctx.fillRect(rng() * 1024, rng() * 128, 8 + rng() * 45, 4 + rng() * 20);
  }

  ctx.fillStyle = 'rgba(225, 216, 196, 0.72)';
  ctx.textAlign = 'left';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('SOUTH', 80, 86);

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Holstein black-and-white spotted cow hide texture.
 */
export function createCowHideTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rng = mulberry32(1212);

  ctx.fillStyle = '#dfd9cc';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 42; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const rx = 22 + rng() * 55;
    const ry = 18 + rng() * 48;
    ctx.fillStyle = '#1b1a18';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true });
}

/**
 * Soft radial glow sprite for light halos, orbs, and dust motes.
 */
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


/**
 * Airy branch + leaf cluster texture with alpha transparency for natural night tree silhouettes.
 */
export function createFoliageClusterTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(1414);
  ctx.clearRect(0, 0, size, size);

  // Subtle dark twigs radiating from center-bottom
  ctx.strokeStyle = '#1b1812';
  for (let b = 0; b < 14; b++) {
    const ang = -Math.PI * 0.5 + (rng() - 0.5) * 2.2;
    const len = 110 + rng() * 115;
    ctx.lineWidth = 2 + rng() * 4;
    ctx.beginPath();
    ctx.moveTo(256, 300);
    ctx.quadraticCurveTo(
      256 + Math.cos(ang) * len * 0.5 + (rng() - 0.5) * 35,
      260 + Math.sin(ang) * len * 0.5,
      256 + Math.cos(ang) * len,
      260 + Math.sin(ang) * len
    );
    ctx.stroke();
  }

  // Organic scattered leaf clusters leaving gaps for storm clouds & fog
  const leafPalette = ['#1d2515', '#252e1b', '#2c361f', '#171f11', '#313a21'];
  for (let i = 0; i < 480; i++) {
    const rad = Math.pow(rng(), 0.72) * 210;
    const ang = rng() * Math.PI * 2;
    const lx = 256 + Math.cos(ang) * rad;
    const ly = 248 + Math.sin(ang) * rad * 0.78;
    const rx = 7 + rng() * 13;
    const ry = 4 + rng() * 7;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rng() * Math.PI);
    ctx.fillStyle = leafPalette[Math.floor(rng() * leafPalette.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Multi-blade grass / roadside weed tuft with transparent background.
 */
export function createGrassTuftTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(1515);
  ctx.clearRect(0, 0, size, size);

  const bladeColors = ['#2d381d', '#3a4625', '#47512b', '#252c17'];
  for (let i = 0; i < 38; i++) {
    const bx = 68 + rng() * 120;
    const tipX = bx + (bx - 128) * (0.4 + rng() * 0.9) + (rng() - 0.5) * 36;
    const tipY = 24 + rng() * 110;
    const w = 3 + rng() * 4.5;

    ctx.fillStyle = bladeColors[Math.floor(rng() * bladeColors.length)];
    ctx.beginPath();
    ctx.moveTo(bx - w, 254);
    ctx.quadraticCurveTo((bx + tipX) * 0.5, (254 + tipY) * 0.45, tipX, tipY);
    ctx.quadraticCurveTo((bx + tipX) * 0.5 + w, (254 + tipY) * 0.5, bx + w, 254);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Stained concrete ceiling grid for the underside of the gas station canopy.
 */
export function createCanopyUndersideTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(1616);

  ctx.fillStyle = '#47453f';
  ctx.fillRect(0, 0, size, size);

  // Panel grid seams
  ctx.strokeStyle = 'rgba(18, 17, 15, 0.72)';
  ctx.lineWidth = 3;
  for (let g = 0; g <= size; g += 128) {
    ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(size, g); ctx.stroke();
  }

  // Water stains & exhaust soot patches
  for (let i = 0; i < 220; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 8 + rng() * 38;
    const v = Math.floor(24 + rng() * 36);
    ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 5}, ${0.08 + rng() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { repeatX: 2, repeatY: 2, srgb: true });
}

/**
 * Wet dark pasture grass & muddy soil texture set.
 */
export function createPastureGroundTexture(repeatX = 12, repeatY = 20) {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const { canvas: bCanvas, ctx: bCtx } = makeCanvas(size, size);
  const rng = mulberry32(1717);

  ctx.fillStyle = '#232819';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 6 + rng() * 28;
    const mud = rng() < 0.28;
    ctx.fillStyle = mud
      ? `rgba(42, 34, 24, ${0.22 + rng() * 0.25})`
      : `rgba(${28 + Math.floor(rng() * 24)}, ${36 + Math.floor(rng() * 28)}, ${20 + Math.floor(rng() * 14)}, 0.25)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(85 + rng() * 85);
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.22)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.6, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine grass blade texture noise
  for (let i = 0; i < 6000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(65, 76, 38, 0.25)' : 'rgba(18, 22, 12, 0.28)';
    ctx.fillRect(x, y, 2, 4);
  }

  return {
    map: finalizeTexture(canvas, { repeatX, repeatY, srgb: true }),
    bumpMap: finalizeTexture(bCanvas, { repeatX, repeatY, srgb: false }),
  };
}

/**
 * Weathered retro checkered linoleum floor for the gas station interior.
 */
export function createTileFloorTexture(repeatX = 4, repeatY = 10) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(1818);
  const tile = 64;

  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#777164' : '#302d27';
      ctx.fillRect(x * tile, y * tile, tile, tile);
    }
  }

  // Scuff marks & grout lines
  ctx.strokeStyle = 'rgba(20, 18, 15, 0.65)';
  ctx.lineWidth = 2;
  for (let g = 0; g <= size; g += tile) {
    ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(size, g); ctx.stroke();
  }
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(34, 30, 24, ${0.08 + rng() * 0.14})`;
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 3 + rng() * 14, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { repeatX, repeatY, srgb: true });
}

/**
 * Backlit retro "SOUTH GASOLINE" roadside price pylon sign texture.
 */
export function createPriceSignTexture() {
  const w = 512;
  const h = 640;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = mulberry32(1919);

  // Warm illuminated cream acrylic panel
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#dbd0b6');
  bg.addColorStop(0.5, '#e7dec6');
  bg.addColorStop(1, '#c8bda2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Dark frame & header banner
  ctx.strokeStyle = '#25221d';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  ctx.fillStyle = '#7c241d';
  ctx.fillRect(18, 18, w - 36, 138);

  ctx.fillStyle = '#ede3cc';
  ctx.textAlign = 'center';
  ctx.font = 'bold 66px Georgia, serif';
  ctx.fillText('SOUTH', 256, 88);
  ctx.font = 'bold 28px "Courier New", monospace';
  ctx.fillText('GASOLINE', 256, 132);

  // Price rows
  const rows = [
    { label: 'REGULAR', price: '1.89', y: 268, color: '#22201d' },
    { label: 'UNLEADED', price: '2.04', y: 410, color: '#22201d' },
    { label: 'DIESEL', price: '1.74', y: 552, color: '#1b3e28' },
  ];

  rows.forEach((row) => {
    ctx.fillStyle = '#2b2824';
    ctx.textAlign = 'left';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText(row.label, 42, row.y);

    ctx.fillStyle = '#1b1a17';
    ctx.fillRect(284, row.y - 54, 188, 72);

    ctx.fillStyle = row.color === '#1b3e28' ? '#8be0a2' : '#f2deb1';
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px "Courier New", monospace';
    ctx.fillText(row.price, 378, row.y - 2);
  });

  // Subtle divider lines & weathering specks
  ctx.strokeStyle = 'rgba(40, 34, 28, 0.35)';
  ctx.lineWidth = 3;
  [318, 460].forEach((ly) => {
    ctx.beginPath(); ctx.moveTo(30, ly); ctx.lineTo(w - 30, ly); ctx.stroke();
  });

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(48, 38, 28, ${0.05 + rng() * 0.12})`;
    ctx.beginPath();
    ctx.arc(rng() * w, rng() * h, 2 + rng() * 11, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Classic illuminated dark-blue & cream "PHONE" booth header texture.
 */
export function createPhoneHeaderTexture() {
  const { canvas, ctx } = makeCanvas(512, 128);
  ctx.fillStyle = '#173252';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#dcd4c0';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#efe7d2';
  ctx.textAlign = 'center';
  ctx.font = 'bold 68px Arial Black, sans-serif';
  ctx.fillText('PHONE', 256, 88);

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}


/**
 * Soft feathery multi-lobe low-ground mist puff texture.
 */
export function createMistTexture() {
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

/**
 * Soft radial contact ambient-occlusion shadow decal for grounding props & vehicles.
 */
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

/**
 * Heavy cast-iron circular manhole cover texture for the wet asphalt road.
 */
export function createManholeTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(2121);

  ctx.fillStyle = '#202224';
  ctx.fillRect(0, 0, size, size);

  // Outer cast-iron collar ring & inner disc
  const cx = 128;
  const cy = 128;
  ctx.strokeStyle = '#383b3e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#141517';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();

  // Concentric traction rings
  [84, 54].forEach((r) => {
    ctx.strokeStyle = 'rgba(58, 62, 66, 0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Waffle/diamond lugs across cover face
  for (let gx = 42; gx <= 214; gx += 16) {
    for (let gy = 42; gy <= 214; gy += 16) {
      const dist = Math.hypot(gx - cx, gy - cy);
      if (dist > 28 && dist < 100 && Math.abs(dist - 84) > 7 && Math.abs(dist - 54) > 7) {
        ctx.fillStyle = rng() > 0.35 ? '#35383b' : '#2b2d30';
        ctx.fillRect(gx - 3, gy - 3, 6, 6);
      }
    }
  }

  // Rim pry notches & center lettering
  [0, Math.PI].forEach((ang) => {
    ctx.fillStyle = '#0e0f10';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * 98, cy + Math.sin(ang) * 98, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#3d4044';
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillText('STORM SEWER', cx, cy + 5);

  // Subtle grime & rust specks
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(62, 42, 26, 0.18)' : 'rgba(15, 16, 18, 0.28)';
    ctx.fillRect(rng() * size, rng() * size, 3 + rng() * 6, 3 + rng() * 6);
  }

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}

/**
 * Injects animated vertical sliding raindrops & wet trail streaks into any glass
 * MeshPhysicalMaterial or MeshStandardMaterial using world-space coordinates.
 */
export function applyRainyGlassShader(material, timeUniform, options = {}) {
  const scale = options.scale ?? 3.2;
  const intensity = options.intensity ?? 1.0;
  const isTransparent = Boolean(material.transparent);

  material.customProgramCacheKey = () => `rainy-glass-${isTransparent ? 'alpha' : 'opaque'}-${scale}-${intensity}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRainTime = timeUniform;
    shader.uniforms.uRainScale = { value: scale };
    shader.uniforms.uRainIntensity = { value: intensity };
    shader.uniforms.uGlassTransparent = { value: isTransparent ? 1.0 : 0.0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vGlassWorldPos;
        varying vec3 vGlassViewUp;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        /* glsl */ `
        #include <worldpos_vertex>
        vGlassWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vGlassViewUp = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uRainTime;
        uniform float uRainScale;
        uniform float uRainIntensity;
        uniform float uGlassTransparent;
        varying vec3 vGlassWorldPos;
        varying vec3 vGlassViewUp;

        float rHash12(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        vec2 rHash22(vec2 p) {
          vec3 a = fract(p.xyx * vec3(123.34, 234.34, 345.65));
          a += dot(a, a + 34.45);
          return fract(vec2(a.x * a.y, a.y * a.z));
        }

        // Returns vec4(gradX, gradY, dropMask, trailMask)
        vec4 computeGlassRainLayer(vec2 uv, float t) {
          vec2 aspect = vec2(2.2, 1.0);
          vec2 st = uv * aspect;
          st.y += t * 0.42;

          vec2 cell = floor(st);
          vec2 gv = fract(st) - 0.5;

          vec2 n = rHash22(cell);
          // Skip ~35% of cells for natural variation
          if (n.x < 0.32) return vec4(0.0);

          float localT = t + n.y * 6.2831;
          float slipY = -sin(localT + sin(localT + sin(localT) * 0.5)) * 0.34;
          float wobbleX = sin(uv.y * 12.0 + n.x * 19.0) * 0.14;
          vec2 dropCenter = vec2((n.x - 0.5) * 0.52 + wobbleX * (0.5 - gv.y), slipY);

          vec2 dropVec = (gv - dropCenter) / aspect;
          dropVec.y *= 1.45; // Crisp vertical teardrop elongation
          float d = length(dropVec);
          float dropRadius = 0.036 + n.y * 0.02;
          float dropMask = smoothstep(dropRadius, dropRadius * 0.55, d);

          // Thin vertical water streak & micro-beads trailing above each sliding drop
          vec2 trailGv = gv;
          trailGv.x -= dropCenter.x;
          float behind = smoothstep(dropCenter.y, dropCenter.y + 0.06, gv.y) * smoothstep(0.48, dropCenter.y + 0.04, gv.y);
          float streak = smoothstep(0.014, 0.004, abs(trailGv.x / aspect.x)) * behind * 0.55;
          vec2 beadCell = vec2(trailGv.x, fract(uv.y * 9.0) - 0.5);
          beadCell.x /= aspect.x;
          beadCell.y *= 0.14;
          float trailBeads = smoothstep(0.02, 0.008, length(beadCell)) * behind;
          float trailCombined = max(streak, trailBeads);

          // Surface gradient for droplet spherical refraction/specular highlight
          vec2 grad = -dropVec * dropMask * (16.0 * (1.0 - smoothstep(0.0, dropRadius, d)));
          return vec4(grad, max(dropMask, trailCombined * 0.5), max(dropMask, trailCombined * 0.8));
        }

        vec4 evalGlassRain(vec3 worldPos, float t) {
          vec2 baseUv = vec2(worldPos.x + worldPos.z * 0.97, worldPos.y) * uRainScale;
          vec4 l1 = computeGlassRainLayer(baseUv, t * 1.0);
          vec4 l2 = computeGlassRainLayer(baseUv * 1.85 + vec2(3.1, 7.4), t * 1.28);

          // Fine crisp static mist droplets clinging to cold glass
          vec2 staticGrid = baseUv * 9.0;
          vec2 sCell = floor(staticGrid);
          vec2 sLocal = fract(staticGrid) - 0.5;
          vec2 sRand = rHash22(sCell + 11.7);
          float sDist = length(sLocal - (sRand - 0.5) * 0.58);
          float sDrop = step(0.52, sRand.x) * smoothstep(0.11, 0.045, sDist);
          vec2 sGrad = -(sLocal - (sRand - 0.5) * 0.58) * sDrop * 6.5;

          vec2 totalGrad = l1.xy + l2.xy * 0.72 + sGrad * 0.45;
          float totalDrops = clamp(max(max(l1.z, l2.z * 0.85), sDrop * 0.45), 0.0, 1.0);
          float totalWet = clamp(max(max(l1.w, l2.w), sDrop * 0.5), 0.0, 1.0);
          return vec4(totalGrad, totalDrops, totalWet);
        }
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        vec4 glassRain = evalGlassRain(vGlassWorldPos, uRainTime);
        roughnessFactor = mix(roughnessFactor, 0.015, glassRain.w * uRainIntensity);
        diffuseColor.a = clamp(diffuseColor.a + glassRain.z * 0.08 * uRainIntensity * uGlassTransparent, 0.0, 0.92);
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
        #include <normal_fragment_maps>
        vec3 gViewUp = normalize(vGlassViewUp);
        vec3 gViewRight = normalize(cross(gViewUp, normal) + vec3(0.0001));
        vec3 gOrthoUp = normalize(cross(normal, gViewRight) + vec3(0.0001));
        normal = normalize(normal + (glassRain.x * gViewRight + glassRain.y * gOrthoUp) * (0.55 * uRainIntensity));
        `
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        // Subtle icy specular meniscus highlight along curved raindrop edges
        float dropGlint = clamp(length(glassRain.xy) * 0.12, 0.0, 0.18) * uRainIntensity;
        outgoingLight += vec3(0.75, 0.88, 1.0) * dropGlint;
        #include <opaque_fragment>
        `
      );
  };
}

/**
 * Tileable oak/pine tree bark texture set (map + Sobel normalMap) for organic pasture trees.
 */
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

/**
 * Dim backlit retro vehicle dashboard instrument cluster texture (gauges + clock).
 */
export function createDashboardGaugeTexture() {
  const w = 256;
  const h = 96;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#0d0f11';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#25292e';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const drawGauge = (cx, cy, r, ringColor, needleAng, maxTicks = 10) => {
    ctx.fillStyle = '#0a110d';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, Math.PI * 0.78, Math.PI * 2.22);
    ctx.stroke();

    for (let i = 0; i <= maxTicks; i++) {
      const a = Math.PI * 0.8 + (i / maxTicks) * Math.PI * 1.4;
      ctx.strokeStyle = i >= maxTicks - 1 ? '#e25e3e' : ringColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
      ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
      ctx.stroke();
    }

    ctx.strokeStyle = '#ff7242';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAng) * (r - 7), cy + Math.sin(needleAng) * (r - 7));
    ctx.stroke();

    ctx.fillStyle = '#c8ccd0';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  };

  drawGauge(58, 48, 34, '#45e68b', Math.PI * 1.18, 9);
  drawGauge(142, 48, 30, '#f2a444', Math.PI * 1.45, 8);

  // Digital clock & vertical fuel/temp bars
  ctx.fillStyle = '#121a16';
  ctx.fillRect(184, 18, 56, 24);
  ctx.fillStyle = '#52ff9b';
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.fillText('21:44', 212, 35);

  [192, 206, 224].forEach((bx, idx) => {
    ctx.fillStyle = '#1d2226';
    ctx.fillRect(bx, 50, 8, 30);
    ctx.fillStyle = idx === 2 ? '#e27b38' : '#4ee088';
    ctx.fillRect(bx, 64 - idx * 4, 8, 16 + idx * 4);
  });

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}

/**
 * Weathered paper flyers / posters taped inside the storefront windows.
 */
export function createWindowPosterTexture(variant = 0) {
  const w = 256;
  const h = 320;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = mulberry32(2400 + variant);

  ctx.fillStyle = variant === 0 ? '#dbd1b8' : '#1b2024';
  ctx.fillRect(0, 0, w, h);

  // Paper border & corner masking tape strips
  ctx.strokeStyle = variant === 0 ? '#2b251e' : '#c98838';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  if (variant === 0) {
    ctx.fillStyle = '#91291f';
    ctx.fillRect(20, 22, w - 40, 52);
    ctx.fillStyle = '#f2e8cf';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px Arial Black, sans-serif';
    ctx.fillText('MISSING', 128, 60);

    ctx.fillStyle = '#24201b';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('CATTLE / LIVESTOCK', 128, 98);

    // Simple dark cow silhouette
    ctx.fillStyle = '#1e1c18';
    ctx.fillRect(78, 126, 94, 48);
    ctx.fillRect(60, 118, 26, 26);
    ctx.fillRect(82, 174, 12, 24);
    ctx.fillRect(102, 174, 12, 24);
    ctx.fillRect(142, 174, 12, 24);
    ctx.fillRect(158, 174, 12, 24);

    ctx.fillStyle = '#7e241b';
    ctx.font = 'bold 24px "Courier New", monospace';
    ctx.fillText('REWARD $500', 128, 232);
    ctx.fillStyle = '#25221d';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.fillText('CALL SIGNAL RIDGE', 128, 266);
    ctx.fillText('SHERIFF DEPT', 128, 286);
  } else {
    ctx.fillStyle = '#c8802b';
    ctx.fillRect(20, 22, w - 40, 56);
    ctx.fillStyle = '#14171a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px "Courier New", monospace';
    ctx.fillText('NIGHT FREQUENCY', 128, 58);

    ctx.fillStyle = '#e5dcc5';
    ctx.font = 'bold 46px "Courier New", monospace';
    ctx.fillText('107.7 FM', 128, 134);

    // Radio wave arcs
    ctx.strokeStyle = '#d98c32';
    ctx.lineWidth = 4;
    [22, 36, 50].forEach((r) => {
      ctx.beginPath();
      ctx.arc(128, 210, r, -Math.PI * 0.78, -Math.PI * 0.22);
      ctx.stroke();
    });
    ctx.fillStyle = '#d98c32';
    ctx.beginPath();
    ctx.arc(128, 214, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d2c8b0';
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.fillText('LATE NIGHT', 128, 256);
    ctx.fillText('ANOMALIES - LIVE', 128, 280);
  }

  // Masking tape strips at top corners
  ctx.fillStyle = 'rgba(218, 206, 175, 0.78)';
  ctx.save();
  ctx.translate(22, 12);
  ctx.rotate(-0.45);
  ctx.fillRect(-16, -6, 36, 12);
  ctx.restore();
  ctx.save();
  ctx.translate(w - 22, 12);
  ctx.rotate(0.45);
  ctx.fillRect(-20, -6, 36, 12);
  ctx.restore();

  // Weathering dust
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(40, 34, 26, ${0.06 + rng() * 0.1})`;
    ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 6, 2 + rng() * 6);
  }

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}

/**
 * Chipped, tire-worn weathered road marking stripe texture with transparent asphalt pores.
 */
export function createRoadPaintTexture(baseHex = '#b58e34', repeatY = 1) {
  const w = 128;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);
  const rng = mulberry32(baseHex.charCodeAt(1) * 97 + 2600);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = baseHex;
  ctx.fillRect(10, 0, w - 20, h);

  // Subtle grime & darker worn paint streaks
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(25, 22, 16, 0.18)' : 'rgba(235, 225, 195, 0.14)';
    ctx.fillRect(10 + rng() * (w - 20), rng() * h, 2 + rng() * 14, 3 + rng() * 22);
  }

  // Erase chipped outer edges & aggregate pits so asphalt shows cleanly through paint
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 380; i++) {
    const px = rng() * w;
    const py = rng() * h;
    const nearEdge = px < 20 || px > w - 20;
    const r = nearEdge ? 2.5 + rng() * 8 : 1.0 + rng() * 3.5;
    ctx.fillStyle = `rgba(0, 0, 0, ${nearEdge ? 0.55 + rng() * 0.4 : 0.35 + rng() * 0.5})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  return finalizeTexture(canvas, { repeatX: 1, repeatY, srgb: true });
}

/**
 * Dark soaked oil/fuel stain decal with subtle rainbow oil-slick iridescence.
 */
export function createOilStainTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(2727);
  ctx.clearRect(0, 0, size, size);

  // Multi-lobe irregular dark oil pool
  for (let i = 0; i < 7; i++) {
    const ox = 128 + (rng() - 0.5) * 44;
    const oy = 128 + (rng() - 0.5) * 44;
    const rad = 42 + rng() * 48;
    const g = ctx.createRadialGradient(ox, oy, 4, ox, oy, rad);
    g.addColorStop(0, 'rgba(6, 7, 8, 0.72)');
    g.addColorStop(0.55, 'rgba(10, 11, 13, 0.38)');
    g.addColorStop(1, 'rgba(10, 11, 13, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle rainbow sheen rings
  const sheenColors = [
    'rgba(55, 115, 165, 0.14)',
    'rgba(120, 65, 155, 0.12)',
    'rgba(50, 145, 120, 0.12)',
  ];
  sheenColors.forEach((col, idx) => {
    const sg = ctx.createRadialGradient(118 + idx * 9, 122 - idx * 6, 8 + idx * 8, 122, 124, 52 + idx * 14);
    sg.addColorStop(0, 'rgba(0,0,0,0)');
    sg.addColorStop(0.55, col);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, size, size);
  });

  // Peripheral drip splatters
  for (let i = 0; i < 28; i++) {
    const a = rng() * Math.PI * 2;
    const dist = 54 + rng() * 58;
    ctx.fillStyle = `rgba(8, 9, 10, ${0.25 + rng() * 0.45})`;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * dist, 128 + Math.sin(a) * dist, 1.5 + rng() * 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}

/**
 * Glowing concentric flattened-grass crop circle landing decal for the east pasture.
 */
export function createCropCircleTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(2828);
  const cx = 256;
  const cy = 256;

  ctx.clearRect(0, 0, size, size);

  // Dark scorched earth & flattened mud base rings
  [
    { r: 238, w: 30, col: 'rgba(18, 22, 14, 0.72)' },
    { r: 165, w: 22, col: 'rgba(26, 28, 16, 0.65)' },
    { r: 92, w: 38, col: 'rgba(14, 18, 13, 0.8)' },
  ].forEach((ring) => {
    ctx.strokeStyle = ring.col;
    ctx.lineWidth = ring.w;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Radial spiral flattened straw stalks
  for (let i = 0; i < 420; i++) {
    const a = (i / 420) * Math.PI * 2 + (rng() - 0.5) * 0.04;
    const r0 = 18 + rng() * 210;
    const r1 = r0 + 18 + rng() * 24;
    const twist = a + 0.35;
    ctx.strokeStyle = rng() > 0.35 ? 'rgba(92, 86, 48, 0.45)' : 'rgba(28, 34, 18, 0.5)';
    ctx.lineWidth = 1.5 + rng() * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(twist) * r1, cy + Math.sin(twist) * r1);
    ctx.stroke();
  }

  // Subtle cyan/emerald EM anomaly residue glow rings
  [238, 165, 92, 34].forEach((r, idx) => {
    const g = ctx.createRadialGradient(cx, cy, Math.max(2, r - 18), cx, cy, r + 18);
    g.addColorStop(0, 'rgba(65, 225, 210, 0)');
    g.addColorStop(0.5, `rgba(75, 240, 215, ${idx === 3 ? 0.28 : 0.16})`);
    g.addColorStop(1, 'rgba(65, 225, 210, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}

/**
 * Weathered American rural road & facility signs (0=Speed 45, 1=Caution Livestock, 2=Restricted Relay).
 */
export function createRoadSignTexture(variant = 0) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(2900 + variant);

  if (variant === 0) {
    ctx.fillStyle = '#c8c4b6';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#1b1d1f';
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, size - 20, size - 20);

    ctx.fillStyle = '#191b1d';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('SPEED', 128, 68);
    ctx.fillText('LIMIT', 128, 108);
    ctx.font = 'bold 104px Arial Black, sans-serif';
    ctx.fillText('45', 128, 214);
  } else if (variant === 1) {
    ctx.fillStyle = '#c99324';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#191918';
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, size - 20, size - 20);

    ctx.fillStyle = '#171716';
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px Arial Black, sans-serif';
    ctx.fillText('CAUTION', 128, 62);

    // Simple dark cow emblem
    ctx.fillRect(78, 96, 92, 46);
    ctx.fillRect(60, 88, 26, 26);
    ctx.fillRect(82, 142, 12, 24);
    ctx.fillRect(104, 142, 12, 24);
    ctx.fillRect(138, 142, 12, 24);
    ctx.fillRect(156, 142, 12, 24);

    ctx.font = 'bold 28px Arial Black, sans-serif';
    ctx.fillText('LIVESTOCK', 128, 216);
  } else {
    ctx.fillStyle = '#cfc9b8';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#8d241c';
    ctx.fillRect(12, 12, size - 24, 66);
    ctx.strokeStyle = '#1e1c1a';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, size - 16, size - 16);

    ctx.fillStyle = '#f2ead4';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px Arial Black, sans-serif';
    ctx.fillText('RESTRICTED', 128, 56);

    ctx.fillStyle = '#1c1a17';
    ctx.font = 'bold 22px "Courier New", monospace';
    ctx.fillText('SIGNAL RIDGE', 128, 122);
    ctx.fillText('RADIO RELAY', 128, 152);
    ctx.fillStyle = '#7d2018';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('AUTHORIZED ONLY', 128, 206);
  }

  // Rust spots & rain grime
  for (let i = 0; i < 85; i++) {
    ctx.fillStyle = rng() > 0.4 ? `rgba(82, 46, 24, ${0.12 + rng() * 0.2})` : `rgba(28, 28, 26, ${0.1 + rng() * 0.16})`;
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 2 + rng() * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { srgb: true, clamp: true });
}

/**
 * Weathered peeling dark-red wooden barn planks texture.
 */
export function createBarnWoodTexture(repeatX = 3, repeatY = 2) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = mulberry32(3030);

  ctx.fillStyle = '#4c1b18';
  ctx.fillRect(0, 0, size, size);

  const plankW = 32;
  for (let p = 0; p < 8; p++) {
    const shade = (rng() - 0.5) * 18;
    ctx.fillStyle = `rgb(${Math.floor(76 + shade)}, ${Math.floor(28 + shade * 0.4)}, ${Math.floor(24 + shade * 0.35)})`;
    ctx.fillRect(p * plankW, 0, plankW - 2, size);

    ctx.fillStyle = 'rgba(14, 10, 9, 0.85)';
    ctx.fillRect(p * plankW + plankW - 2, 0, 2, size);
  }

  // Peeling paint patches exposing grey weathered wood underneath
  for (let i = 0; i < 95; i++) {
    ctx.fillStyle = rng() > 0.3 ? 'rgba(68, 62, 54, 0.36)' : 'rgba(26, 12, 10, 0.32)';
    ctx.fillRect(rng() * size, rng() * size, 3 + rng() * 14, 12 + rng() * 44);
  }

  return finalizeTexture(canvas, { repeatX, repeatY, srgb: true });
}
