import * as THREE from 'three';
import {
  createVanSideTexture,
  createGlowSpriteTexture,
  createContactShadowTexture,
  createDashboardGaugeTexture,
  applyRainyGlassShader,
} from './textures.js';

/**
 * Smooth chamfered/beveled box geometry for softer automotive bodywork edges.
 */
function createRoundedBoxGeometry(w, h, d, r = 0.07, bevelSegments = 3) {
  const iw = Math.max(0.02, w - r * 2);
  const ih = Math.max(0.02, h - r * 2);
  const id = Math.max(0.02, d - r * 2);
  const hw = iw * 0.5;
  const hh = ih * 0.5;
  const cr = Math.min(r * 0.6, hw * 0.4, hh * 0.4);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments,
    curveSegments: 4,
  });
  geo.center();
  return geo;
}

function createWheel(radius = 0.34, width = 0.22) {
  const wheel = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x161719, roughness: 0.82 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x76756e, roughness: 0.32, metalness: 0.78 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.18, metalness: 0.92 });

  // Smooth 36-segment rounded tire profile via LatheGeometry
  const hw = width * 0.5;
  const rInner = radius * 0.56;
  const rShoulder = radius * 0.93;
  const pts = [
    new THREE.Vector2(rInner, -hw * 0.85),
    new THREE.Vector2(rShoulder, -hw),
    new THREE.Vector2(radius, -hw * 0.65),
    new THREE.Vector2(radius, hw * 0.65),
    new THREE.Vector2(rShoulder, hw),
    new THREE.Vector2(rInner, hw * 0.85),
  ];
  const tireGeo = new THREE.LatheGeometry(pts, 36);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;

  // Recessed steel dish rim & outer bead ring
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(rInner, rInner, width * 0.68, 28), rimMat);
  rim.rotation.z = Math.PI / 2;

  const hubCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.22, 16, 12), chromeMat);
  hubCap.scale.set(0.45, 1, 1);
  hubCap.position.x = hw * 0.42;

  const hubCapInner = hubCap.clone();
  hubCapInner.position.x = -hw * 0.42;

  wheel.add(tire, rim, hubCap, hubCapInner);

  // 5 Chrome lug nuts on both sides
  const lugGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.03, 6);
  lugGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const ly = Math.cos(a) * radius * 0.34;
    const lz = Math.sin(a) * radius * 0.34;
    const lugR = new THREE.Mesh(lugGeo, chromeMat);
    lugR.position.set(hw * 0.38, ly, lz);
    const lugL = new THREE.Mesh(lugGeo, chromeMat);
    lugL.position.set(-hw * 0.38, ly, lz);
    wheel.add(lugR, lugL);
  }

  return wheel;
}

/**
 * Parked "NIGHT FREQUENCY" retro utility van under the canopy.
 */
function createNightFrequencyVan() {
  const van = new THREE.Group();
  const sideTex = createVanSideTexture();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xc9c4b4,
    roughness: 0.45,
    metalness: 0.15,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.48,
    metalness: 0.14,
  });
  const vanGlassTime = { value: 0 };
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x171b20,
    roughness: 0.12,
    metalness: 0.4,
  });
  applyRainyGlassShader(glassMat, vanGlassTime, { scale: 4.0, intensity: 0.9 });

  const cabGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9bb4c2,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.32,
    reflectivity: 0.8,
    side: THREE.DoubleSide,
  });
  applyRainyGlassShader(cabGlassMat, vanGlassTime, { scale: 4.2, intensity: 0.9 });
  const dashGaugeTex = createDashboardGaugeTexture();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x222326,
    roughness: 0.65,
    metalness: 0.55,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x8a1c17,
    emissive: 0x3b0806,
    roughness: 0.3,
  });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xd6d1be, roughness: 0.5 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.2, metalness: 0.88 });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xe68a1e,
    emissive: 0xff8a12,
    emissiveIntensity: 0.15,
    roughness: 0.3,
  });
  const frontHeadMat = new THREE.MeshStandardMaterial({
    color: 0xbfc4c9,
    emissive: 0xffe4ad,
    emissiveIntensity: 0.0,
    roughness: 0.25,
    metalness: 0.4,
  });
  const interiorWallMat = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.8 });

  // Hollow cargo box so rear double doors swing open cleanly to reveal interior gear
  const leftSideWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.56, 3.65),
    [interiorWallMat, sideMat, bodyMat, darkMetal, bodyMat, bodyMat]
  );
  leftSideWall.position.set(-0.99, 1.18, 0.28);
  leftSideWall.castShadow = true;
  leftSideWall.receiveShadow = true;

  const rightSideWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.56, 3.65),
    [sideMat, interiorWallMat, bodyMat, darkMetal, bodyMat, bodyMat]
  );
  rightSideWall.position.set(0.99, 1.18, 0.28);
  rightSideWall.castShadow = true;
  rightSideWall.receiveShadow = true;

  const cargoFloor = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.06, 4.18), darkMetal);
  cargoFloor.position.set(0, 0.43, 0.0);
  const cargoCeiling = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.06, 3.85), bodyMat);
  cargoCeiling.position.set(0, 1.93, 0.18);
  const frontBulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.5, 0.06), interiorWallMat);
  frontBulkhead.position.set(0, 1.18, -1.08);
  van.add(leftSideWall, rightSideWall, cargoFloor, cargoCeiling, frontBulkhead);

  // Interior Field-Recording Gear ("NIGHT FREQUENCY" UFO tracking setup)
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x3b352d, roughness: 0.78 });
  const gearDesk = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 2.35), deskMat);
  gearDesk.position.set(-0.58, 0.74, 0.55);
  van.add(gearDesk);

  // Oscilloscope monitor & glowing green CRT screen
  const scopeBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.46), darkMetal);
  scopeBody.position.set(-0.62, 1.19, 0.92);
  const scopeScreenMat = new THREE.MeshStandardMaterial({
    color: 0x163824,
    emissive: 0x39ff88,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const scopeScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.2), scopeScreenMat);
  scopeScreen.position.set(-0.425, 1.2, 0.92);
  scopeScreen.rotation.y = Math.PI / 2;
  van.add(scopeBody, scopeScreen);

  // Reel-to-reel tape deck with two rotating reels
  const tapeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.28, 0.58),
    new THREE.MeshStandardMaterial({ color: 0x34383b, metalness: 0.65, roughness: 0.4 })
  );
  tapeDeck.position.set(-0.64, 1.16, 0.15);
  const reelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14);
  reelGeo.rotateZ(Math.PI / 2);
  const reelA = new THREE.Mesh(reelGeo, chromeMat);
  reelA.position.set(-0.47, 1.2, 0.0);
  const reelB = new THREE.Mesh(reelGeo, chromeMat);
  reelB.position.set(-0.47, 1.2, 0.3);
  van.add(tapeDeck, reelA, reelB);

  // Stacked equipment crates on right side of cargo bay
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x45493b, roughness: 0.85 });
  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.85), crateMat);
  crate1.position.set(0.55, 0.69, 0.85);
  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.68), crateMat);
  crate2.position.set(0.58, 1.11, 0.82);
  van.add(crate1, crate2);

  // Warm interior cargo dome lamp (lights up when rear doors open)
  const cargoLight = new THREE.PointLight(0xffe1a8, 0, 5.5, 1.8);
  cargoLight.position.set(0, 1.8, 0.9);
  van.add(cargoLight);

  // Softly beveled roof cap & front cab overhang
  const roofCap = new THREE.Mesh(createRoundedBoxGeometry(1.92, 0.13, 3.74, 0.05), bodyMat);
  roofCap.position.set(0, 2.01, 0.16);
  van.add(roofCap);

  // Roof-mounted radio rack + tall whip antenna for "NIGHT FREQUENCY"
  [-0.75, 0.75].forEach((rz) => {
    const rackBar = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.05, 0.06), darkMetal);
    rackBar.position.set(0, 2.09, rz);
    van.add(rackBar);
  });
  [-0.86, 0.86].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.9), darkMetal);
    rail.position.set(rx, 2.09, 0);
    van.add(rail);
  });
  const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 8), chromeMat);
  antBase.position.set(0.65, 2.13, -0.5);
  const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 1.45, 6), chromeMat);
  antMast.position.set(0.65, 2.86, -0.5);
  antMast.rotation.x = 0.08;
  van.add(antBase, antMast);

  // Rounded front cab nose (-Z) & cab doors/windows
  const nose = new THREE.Mesh(createRoundedBoxGeometry(1.98, 0.86, 0.96, 0.08), bodyMat);
  nose.position.set(0, 0.86, -1.94);
  nose.castShadow = true;
  nose.receiveShadow = true;
  van.add(nose);

  // Sloped transparent windshield, side cab glass, A-pillars & wiper blades
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.68), cabGlassMat);
  windshield.position.set(0, 1.58, -1.84);
  windshield.rotation.x = 0.36;
  van.add(windshield);

  [-0.93, 0.93].forEach((px) => {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.09), bodyMat);
    aPillar.position.set(px, 1.58, -1.84);
    aPillar.rotation.x = 0.36;
    const cabLowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.44), bodyMat);
    cabLowerSkirt.position.set(px * 1.03, 0.86, -1.68);
    const cabSideGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.62), cabGlassMat);
    cabSideGlass.position.set(px * 1.03, 1.56, -1.66);
    cabSideGlass.rotation.y = Math.PI / 2;
    van.add(aPillar, cabLowerSkirt, cabSideGlass);
  });

  // Van Cab Interior (dashboard, glowing gauges, steering wheel, 2 seats, mirror)
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.78 });
  const vanDash = new THREE.Mesh(createRoundedBoxGeometry(1.82, 0.28, 0.34, 0.04), dashMat);
  vanDash.position.set(0, 1.15, -1.80);
  const vanGaugeMat = new THREE.MeshStandardMaterial({
    map: dashGaugeTex,
    emissive: 0xffffff,
    emissiveMap: dashGaugeTex,
    emissiveIntensity: 0.95,
    roughness: 0.3,
  });
  const vanGaugePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.14), vanGaugeMat);
  vanGaugePanel.position.set(-0.44, 1.22, -1.62);
  vanGaugePanel.rotation.y = Math.PI;
  vanGaugePanel.rotation.x = 0.18;

  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.36, 8), darkMetal);
  steerCol.position.set(-0.44, 1.21, -1.56);
  steerCol.rotation.x = 1.08;
  const steerRim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 10, 24), darkMetal);
  steerRim.position.set(-0.44, 1.28, -1.42);
  steerRim.rotation.x = -0.45;
  const steerSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.018), darkMetal);
  steerSpoke.position.copy(steerRim.position);
  steerSpoke.rotation.x = -0.45;

  const mirrorRear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.03), darkMetal);
  mirrorRear.position.set(0, 1.80, -1.72);
  van.add(vanDash, vanGaugePanel, steerCol, steerRim, steerSpoke, mirrorRear);

  const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b332b, roughness: 0.88 });
  [-0.44, 0.44].forEach((sx) => {
    const cushion = new THREE.Mesh(createRoundedBoxGeometry(0.46, 0.14, 0.46, 0.03), seatMat);
    cushion.position.set(sx, 0.88, -1.32);
    const back = new THREE.Mesh(createRoundedBoxGeometry(0.44, 0.56, 0.13, 0.03), seatMat);
    back.position.set(sx, 1.20, -1.16);
    back.rotation.x = -0.14;
    const headrest = new THREE.Mesh(createRoundedBoxGeometry(0.24, 0.16, 0.1, 0.03), seatMat);
    headrest.position.set(sx, 1.56, -1.12);
    van.add(cushion, back, headrest);
  });

  [-0.42, 0.42].forEach((wx) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.03), darkMetal);
    wiper.position.set(wx, 1.32, -1.94);
    wiper.rotation.z = 0.18;
    van.add(wiper);
  });

  // Front grille, headlights + additive beams, amber turn signals & chrome bumpers
  const vanBeamGeo = new THREE.ConeGeometry(1.15, 6.2, 14, 1, true);
  vanBeamGeo.translate(0, -3.1, 0);
  vanBeamGeo.rotateX(Math.PI / 2); // Point along -Z
  const vanBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffe4b3,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.34, 0.06), chromeMat);
  grille.position.set(0, 0.82, -2.38);
  [-0.78, 0.78].forEach((hx) => {
    const fHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.05), frontHeadMat);
    fHead.position.set(hx, 0.84, -2.38);
    const beam = new THREE.Mesh(vanBeamGeo, vanBeamMat);
    beam.position.set(hx, 0.84, -2.42);
    const turn = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), amberMat);
    turn.position.set(hx * 1.1, 0.66, -2.38);
    van.add(fHead, beam, turn);
  });
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.16, 0.14), chromeMat);
  frontBumper.position.set(0, 0.42, -2.42);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.16, 0.14), chromeMat);
  rearBumper.position.set(0, 0.42, 2.15);
  van.add(grille, frontBumper, rearBumper);

  // Hinged Rear Double Doors (+Z face)
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-0.96, 1.18, 2.09);
  const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.48, 0.06), bodyMat);
  leftLeaf.position.set(0.475, 0, 0);
  const leftWin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.46, 0.08), glassMat);
  leftWin.position.set(0.48, 0.36, 0);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.03), plateMat);
  plate.position.set(0.48, -0.45, 0.04);
  leftDoorPivot.add(leftLeaf, leftWin, plate);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(0.96, 1.18, 2.09);
  const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.48, 0.06), bodyMat);
  rightLeaf.position.set(-0.475, 0, 0);
  const rightWin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.46, 0.08), glassMat);
  rightWin.position.set(-0.48, 0.36, 0);
  const rearHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.06), chromeMat);
  rearHandle.position.set(-0.82, -0.12, 0.04);
  rightDoorPivot.add(rightLeaf, rightWin, rearHandle);

  van.add(leftDoorPivot, rightDoorPivot);

  // Rear taillights + amber hazard corner indicators
  [-0.9, 0.9].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.05), tailMat);
    tl.position.set(tx, 0.88, 2.12);
    const rHazard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.05), amberMat);
    rHazard.position.set(tx, 1.07, 2.12);
    van.add(tl, rHazard);
  });

  // Dual-arm side mirrors + cab door handles & exhaust tailpipe
  [-1.08, 1.08].forEach((mx) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.025), chromeMat);
    arm.position.set(mx * 0.96, 1.38, -1.25);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.07), darkMetal);
    mirror.position.set(mx * 1.04, 1.38, -1.25);
    const cabHandle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.14), chromeMat);
    cabHandle.position.set(mx * 0.95, 1.02, -1.22);
    van.add(arm, mirror, cabHandle);
  });

  const tailPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 12), chromeMat);
  tailPipe.rotation.x = Math.PI / 2;
  tailPipe.position.set(0.64, 0.28, 2.16);
  van.add(tailPipe);

  // 4 High-Res Wheels + sculpted wheel-well fender arches
  const archGeo = new THREE.TorusGeometry(0.42, 0.042, 10, 22, Math.PI);
  archGeo.rotateY(Math.PI / 2);
  const wheelCoords = [
    [-0.98, 0.36, -1.48],
    [0.98, 0.36, -1.48],
    [-0.98, 0.36, 1.28],
    [0.98, 0.36, 1.28],
  ];
  wheelCoords.forEach(([wx, wy, wz]) => {
    const w = createWheel(0.36, 0.22);
    w.position.set(wx, wy, wz);
    const arch = new THREE.Mesh(archGeo, darkMetal);
    arch.position.set(wx > 0 ? 1.01 : -1.01, wy + 0.04, wz);
    van.add(w, arch);
  });

  // Contact AO shadow beneath the van
  const vanShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.85, 5.4),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  vanShadow.rotation.x = -Math.PI / 2;
  vanShadow.position.set(0, 0.016, -0.15);
  van.add(vanShadow);

  // Positioned under the canopy next to the storefront
  van.position.set(-4.85, 0, -3.7);
  van.rotation.y = 0.04;
  return {
    van,
    leftDoorPivot,
    rightDoorPivot,
    reelA,
    reelB,
    scopeScreenMat,
    cargoLight,
    frontHeadMat,
    vanBeamMat,
    amberMat,
    tailMat,
    vanGlassTime,
  };
}

/**
 * Passing 1980s/90s teal sedan driving along the wet road (z: -95 -> +45).
 */
function createPassingSedan() {
  const car = new THREE.Group();
  const glowTex = createGlowSpriteTexture('rgba(255, 240, 200, 0.95)', 'rgba(255, 210, 140, 0.28)');

  const paintMat = new THREE.MeshStandardMaterial({
    color: 0x264847,
    roughness: 0.28,
    metalness: 0.62,
  });
  const sedanGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xa0b4bf,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.34,
    reflectivity: 0.8,
    side: THREE.DoubleSide,
  });
  const dashGaugeTex = createDashboardGaugeTexture();
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.6 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.18, metalness: 0.9 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    emissive: 0xffe4ad,
    emissiveIntensity: 5.5,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2b22,
    emissive: 0xe61e18,
    emissiveIntensity: 3.4,
  });

  // Rounded Lower body (+Z is forward driving direction toward camera)
  const lower = new THREE.Mesh(createRoundedBoxGeometry(1.86, 0.58, 4.42, 0.08), paintMat);
  lower.position.set(0, 0.62, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  car.add(lower);

  // Chrome side trim & grille
  [-0.94, 0.94].forEach((sx) => {
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 4.1), chromeMat);
    sideTrim.position.set(sx, 0.64, 0);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.09), paintMat);
    mirror.position.set(sx * 1.02, 1.02, 0.72);
    car.add(sideTrim, mirror);
  });
  const sGrille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.04), chromeMat);
  sGrille.position.set(0, 0.66, 2.22);
  car.add(sGrille);

  // Rounded roof panel + A/B/C pillars framing open greenhouse
  const sedanRoof = new THREE.Mesh(createRoundedBoxGeometry(1.52, 0.09, 1.98, 0.04), paintMat);
  sedanRoof.position.set(0, 1.43, -0.22);
  sedanRoof.castShadow = true;
  car.add(sedanRoof);

  [-0.73, 0.73].forEach((px) => {
    const aPil = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.06), paintMat);
    aPil.position.set(px, 1.17, 0.92);
    aPil.rotation.x = -0.45;
    const bPil = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.07), paintMat);
    bPil.position.set(px, 1.16, -0.18);
    const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.08), paintMat);
    cPil.position.set(px, 1.17, -1.28);
    cPil.rotation.x = 0.42;
    car.add(aPil, bPil, cPil);
  });

  // Transparent front, rear & side windows
  const sideWinL = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 0.46), sedanGlassMat);
  sideWinL.position.set(-0.74, 1.17, -0.2);
  sideWinL.rotation.y = Math.PI / 2;
  const sideWinR = sideWinL.clone();
  sideWinR.position.x = 0.74;
  const fWind = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.54), sedanGlassMat);
  fWind.position.set(0, 1.18, 0.92);
  fWind.rotation.x = -0.45;
  const rWind = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.52), sedanGlassMat);
  rWind.position.set(0, 1.18, -1.28);
  rWind.rotation.x = 0.42;
  car.add(sideWinL, sideWinR, fWind, rWind);

  // Sedan Interior: dashboard, dim gauges, steering wheel, seats & driver silhouette
  const sDash = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.24, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.8 })
  );
  sDash.position.set(0, 0.96, 0.65);
  const sGaugeMat = new THREE.MeshStandardMaterial({
    map: dashGaugeTex,
    emissive: 0xffffff,
    emissiveMap: dashGaugeTex,
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });
  const sGauge = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.12), sGaugeMat);
  sGauge.position.set(-0.36, 1.02, 0.49);
  sGauge.rotation.y = Math.PI;
  const sWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 8, 20), trimMat);
  sWheel.position.set(-0.36, 1.04, 0.42);
  sWheel.rotation.x = 0.42;
  car.add(sDash, sGauge, sWheel);

  const sSeatMat = new THREE.MeshStandardMaterial({ color: 0x2c2b29, roughness: 0.88 });
  [-0.36, 0.36].forEach((sx) => {
    const fSeat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.14), sSeatMat);
    fSeat.position.set(sx, 1.02, -0.14);
    fSeat.rotation.x = 0.15;
    car.add(fSeat);
  });
  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.44, 0.22), sSeatMat);
  rearSeat.position.set(0, 1.0, -0.82);
  rearSeat.rotation.x = 0.14;
  car.add(rearSeat);

  // Dark driver silhouette behind steering wheel
  const driverMat = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.92 });
  const driverTorso = new THREE.Mesh(createRoundedBoxGeometry(0.36, 0.38, 0.2, 0.04), driverMat);
  driverTorso.position.set(-0.36, 1.04, -0.02);
  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), driverMat);
  driverHead.position.set(-0.36, 1.29, -0.02);
  car.add(driverTorso, driverHead);

  // Chrome-accented Bumpers + License plates
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.15), chromeMat);
  fBumper.position.set(0, 0.42, 2.24);
  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.15), chromeMat);
  rBumper.position.set(0, 0.42, -2.24);
  const rPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.14, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xd8d3c0, roughness: 0.5 })
  );
  rPlate.position.set(0, 0.62, -2.24);
  car.add(fBumper, rBumper, rPlate);

  // Headlights (+Z) + Soft Feathered Volumetric Beam Cones + Glow Sprites
  const beamGeo = new THREE.ConeGeometry(1.65, 9.5, 24, 1, true);
  beamGeo.translate(0, -4.75, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        float ndotv = abs(dot(normalize(vNormalV), normalize(vViewPos)));
        float edgeFade = pow(ndotv, 2.2);
        float lenFade = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
        float alpha = edgeFade * lenFade * 0.14;
        gl_FragColor = vec4(1.0, 0.89, 0.7, alpha);
      }
    `,
  });

  [-0.66, 0.66].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.05), headMat);
    hl.position.set(hx, 0.66, 2.24);
    car.add(hl);

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffe8bd,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.42,
      })
    );
    sprite.position.set(hx, 0.66, 2.34);
    sprite.scale.set(0.95, 0.95, 1);
    car.add(sprite);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(hx, 0.66, 2.26);
    beam.rotation.x = 0.08;
    car.add(beam);

    // Taillights (-Z)
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.05), tailMat);
    tl.position.set(hx, 0.68, -2.24);
    car.add(tl);
  });

  // Real SpotLight illuminating wet road ahead of the car
  const headSpot = new THREE.SpotLight(0xffe7b8, 35, 36, 0.56, 0.65, 1.4);
  headSpot.position.set(0, 0.75, 2.25);
  headSpot.castShadow = false;
  headSpot.shadow.mapSize.set(512, 512);
  headSpot.shadow.bias = -0.0008;
  headSpot.shadow.normalBias = 0.025;
  headSpot.shadow.camera.near = 0.5;
  headSpot.shadow.camera.far = 34;
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, 0.1, 14);
  car.add(headSpot, spotTarget);
  headSpot.target = spotTarget;

  // High-Res Wheels + wheel-well fender arches
  const carArchGeo = new THREE.TorusGeometry(0.38, 0.036, 10, 20, Math.PI);
  carArchGeo.rotateY(Math.PI / 2);
  const wheels = [];
  [
    [-0.92, 0.32, 1.38],
    [0.92, 0.32, 1.38],
    [-0.92, 0.32, -1.36],
    [0.92, 0.32, -1.36],
  ].forEach(([wx, wy, wz]) => {
    const w = createWheel(0.32, 0.2);
    w.position.set(wx, wy, wz);
    const arch = new THREE.Mesh(carArchGeo, trimMat);
    arch.position.set(wx > 0 ? 0.94 : -0.94, wy + 0.04, wz);
    car.add(w, arch);
    wheels.push(w);
  });

  // Contact AO shadow beneath the sedan
  const carShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 5.1),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  carShadow.rotation.x = -Math.PI / 2;
  carShadow.position.set(0, 0.016, 0);
  car.add(carShadow);

  car.position.set(5.9, 0, -100);
  car.visible = false;

  return { car, wheels, headSpot };
}

export function createVehicles() {
  const group = new THREE.Group();
  const vanRig = createNightFrequencyVan();
  const sedan = createPassingSedan();

  group.add(vanRig.van, sedan.car);

  let vanLightsOn = false;
  let rearDoorsOpen = false;
  let lastHazardBlink = false;

  function setVanLights(on) {
    vanLightsOn = Boolean(on);
  }

  function setRearDoorsOpen(open) {
    rearDoorsOpen = Boolean(open);
  }

  function update(t, dt = 0.016, elapsed = 0) {
    vanRig.vanGlassTime.value = elapsed;

    // Car drives down road from t=12.5s to t=23.0s
    const startT = 12.5;
    const endT = 23.0;
    if (t >= startT && t <= endT) {
      sedan.car.visible = true;
      sedan.headSpot.castShadow = true;
      const u = (t - startT) / (endT - startT);
      const zPos = THREE.MathUtils.lerp(-92, 42, u);
      sedan.car.position.set(5.9, 0, zPos);
      const spin = zPos / 0.32;
      for (const w of sedan.wheels) {
        w.rotation.x = spin;
      }
    } else {
      sedan.car.visible = false;
      sedan.headSpot.castShadow = false;
    }

    // Animate NIGHT FREQUENCY van rear doors & interior equipment
    const targetOpen = rearDoorsOpen ? 2.0 : 0;
    const blend = 1 - Math.exp(-7.5 * dt);
    vanRig.leftDoorPivot.rotation.y = THREE.MathUtils.lerp(vanRig.leftDoorPivot.rotation.y, -targetOpen, blend);
    vanRig.rightDoorPivot.rotation.y = THREE.MathUtils.lerp(vanRig.rightDoorPivot.rotation.y, targetOpen, blend);
    vanRig.cargoLight.intensity = THREE.MathUtils.lerp(vanRig.cargoLight.intensity, rearDoorsOpen ? 3.8 : 0, blend);

    vanRig.reelA.rotation.x = elapsed * 1.4;
    vanRig.reelB.rotation.x = elapsed * 1.4;
    vanRig.scopeScreenMat.emissiveIntensity = 1.15 + Math.sin(elapsed * 6.5) * 0.35;

    // Van headlights & rhythmic hazard blinkers
    let hazardPulse = false;
    if (vanLightsOn) {
      hazardPulse = Math.sin(elapsed * 8.4) > 0;
      vanRig.frontHeadMat.emissiveIntensity = 4.2;
      vanRig.vanBeamMat.opacity = 0.07;
      vanRig.tailMat.emissiveIntensity = 2.4;
      vanRig.amberMat.emissiveIntensity = hazardPulse ? 4.5 : 0.15;
    } else {
      vanRig.frontHeadMat.emissiveIntensity = 0;
      vanRig.vanBeamMat.opacity = 0;
      vanRig.tailMat.emissiveIntensity = 0.35;
      vanRig.amberMat.emissiveIntensity = 0.12;
    }
    const tickChanged = vanLightsOn && hazardPulse !== lastHazardBlink;
    lastHazardBlink = hazardPulse;
    return tickChanged;
  }

  return {
    group,
    update,
    setVanLights,
    isVanLightsOn: () => vanLightsOn,
    setRearDoorsOpen,
    isRearDoorsOpen: () => rearDoorsOpen,
  };
}
