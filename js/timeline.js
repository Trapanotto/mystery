import * as THREE from 'three';

export const TIMELINE_DURATION = 72.0;

// Keyframed camera choreography matching the 72-second video beats
const KEYFRAMES = [
  { t: 0.0,  pos: [2.2, 1.65, 12.2],  look: [-3.2, 2.0, -2.5] },  // Forecourt establishing
  { t: 3.4,  pos: [2.2, 1.65, 12.2],  look: [-3.2, 2.0, -2.5] },  // Hold establishing
  { t: 5.2,  pos: [2.3, 1.65, 12.0],  look: [8.8, 1.65, 2.5] },   // Pan right to Signal Ridge sign
  { t: 6.2,  pos: [2.3, 1.65, 12.0],  look: [8.6, 1.65, 2.3] },   // Hold on sign
  { t: 7.5,  pos: [2.0, 1.65, 11.4],  look: [-3.5, 2.3, -2.5] },  // Pan left to gas station
  { t: 10.2, pos: [1.8, 1.65, 10.6],  look: [-4.5, 8.8, -22.0] }, // Tilt up to sky orb
  { t: 13.0, pos: [1.7, 1.65, 9.8],   look: [-3.5, 5.2, -12.0] }, // Orb fades, look down
  { t: 15.2, pos: [1.5, 1.65, 8.2],   look: [-1.5, 1.85, -3.5] }, // Walk forward
  { t: 18.0, pos: [1.6, 1.65, 5.4],   look: [5.4, 1.35, -10.5] }, // Car approaching in mist
  { t: 20.4, pos: [1.5, 1.65, 4.1],   look: [6.0, 1.15, -1.5] },  // Car rushing past cleanly
  { t: 23.8, pos: [-1.8, 1.65, 2.3],  look: [-5.6, 1.7, -3.8] },  // Step under canopy
  { t: 27.6, pos: [-4.6, 1.65, 0.6],  look: [-10.8, 1.55, -4.4] },// Storefront interior + van right edge
  { t: 30.2, pos: [-5.5, 1.65, 0.2],  look: [-11.4, 1.55, -4.8] },// Closer look at counter & shelves
  { t: 32.5, pos: [-3.6, 1.65, 0.5],  look: [-2.6, 1.55, -4.5] }, // Turn past Night Frequency van
  { t: 36.2, pos: [-1.5, 1.65, 1.8],  look: [0.4, 1.6, -4.0] },   // Walk past pump island
  { t: 40.5, pos: [1.8, 1.65, 1.8],   look: [14.0, 2.2, -12.5] }, // Reach curb, spot cow
  { t: 42.3, pos: [1.8, 1.65, 1.8],   look: [15.0, 4.4, -18.0] }, // Lightning bolt over pasture
  { t: 45.2, pos: [1.8, 1.65, 1.8],   look: [13.5, 2.6, -12.5] }, // Watch pasture & cow
  { t: 48.0, pos: [1.8, 1.65, 1.8],   look: [5.5, 8.2, -16.5] },  // Track UFO sweeping in
  { t: 51.8, pos: [1.8, 1.65, 1.8],   look: [15.5, 6.8, -11.5] }, // UFO hovers unobstructed right of pole
  { t: 56.0, pos: [1.8, 1.65, 1.8],   look: [16.0, 5.4, -11.5] }, // Tractor beam abducts cow
  { t: 59.5, pos: [1.8, 1.65, 1.8],   look: [16.5, 9.2, -12.5] }, // UFO retracts beam
  { t: 62.2, pos: [1.8, 1.65, 1.8],   look: [24.0, 14.8, -28.0] },// Track UFO blasting off w/ plasma trails
  { t: 66.2, pos: [1.8, 1.65, 1.8],   look: [14.0, 4.0, -15.5] }, // Empty road & pasture stillness
  { t: 69.8, pos: [1.8, 1.65, 1.8],   look: [-2.8, 2.1, -3.5] },  // Pan back to empty gas station
  { t: 72.0, pos: [1.8, 1.65, 1.8],   look: [-3.2, 2.2, -3.8] },  // Final glitch & blackout
];

function smootherStep(u) {
  return u * u * u * (u * (u * 6 - 15) + 10);
}

export function evaluateCinematicCamera(t, outPos, outLook) {
  const clamped = THREE.MathUtils.clamp(t, 0, TIMELINE_DURATION);

  let idx = 0;
  while (idx < KEYFRAMES.length - 2 && clamped > KEYFRAMES[idx + 1].t) {
    idx++;
  }
  const k0 = KEYFRAMES[idx];
  const k1 = KEYFRAMES[idx + 1];
  const span = Math.max(0.0001, k1.t - k0.t);
  const u = smootherStep(THREE.MathUtils.clamp((clamped - k0.t) / span, 0, 1));

  outPos.set(
    THREE.MathUtils.lerp(k0.pos[0], k1.pos[0], u),
    THREE.MathUtils.lerp(k0.pos[1], k1.pos[1], u),
    THREE.MathUtils.lerp(k0.pos[2], k1.pos[2], u)
  );
  outLook.set(
    THREE.MathUtils.lerp(k0.look[0], k1.look[0], u),
    THREE.MathUtils.lerp(k0.look[1], k1.look[1], u),
    THREE.MathUtils.lerp(k0.look[2], k1.look[2], u)
  );

  const dx = k1.pos[0] - k0.pos[0];
  const dz = k1.pos[2] - k0.pos[2];
  const walkSpeed = Math.hypot(dx, dz) / span;
  const stepAmp = THREE.MathUtils.clamp(walkSpeed * 0.028, 0, 0.042);

  const swayX = Math.sin(clamped * 1.15) * 0.014 + Math.sin(clamped * 3.8) * stepAmp * 0.45;
  const bobY = Math.sin(clamped * 0.9) * 0.012 + Math.abs(Math.sin(clamped * 4.4)) * stepAmp;

  outPos.x += swayX;
  outPos.y += bobY;
  outLook.y += Math.sin(clamped * 1.6) * 0.015;
}
