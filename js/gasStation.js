import * as THREE from 'three';
import {
  createWallStuccoTexture,
  createConcreteTextures,
  createRustyMetalTexture,
  createWoodTexture,
  createSouthGasolineSignTexture,
  createTiresSignTexture,
  createIceBoxTexture,
  createPumpDialTexture,
  createClosedSignTexture,
  createCanopySouthTexture,
  createGlowSpriteTexture,
  createCanopyUndersideTexture,
  createTileFloorTexture,
  createPriceSignTexture,
  createPhoneHeaderTexture,
  createContactShadowTexture,
  createWindowPosterTexture,
  createMistTexture,
  applyRainyGlassShader,
} from './textures.js';

function makeVintagePump(dialTex, rustyTex) {
  const pump = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xc2baa6,
    roughness: 0.55,
    metalness: 0.2,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    map: rustyTex.map,
    bumpMap: rustyTex.bumpMap,
    bumpScale: 0.02,
    roughnessMap: rustyTex.roughnessMap,
    color: 0x857f72,
    roughness: 0.72,
    metalness: 0.45,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcfd4d8,
    roughness: 0.22,
    metalness: 0.88,
  });
  const dialMat = new THREE.MeshStandardMaterial({
    map: dialTex,
    roughness: 0.35,
    emissive: 0xfff0cc,
    emissiveMap: dialTex,
    emissiveIntensity: 0.3,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.75 });

  // Base plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.56), trimMat);
  base.position.y = 0.07;
  pump.add(base);

  // Main column
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.52, 0.48), bodyMat);
  body.position.y = 0.9;
  body.castShadow = true;
  body.receiveShadow = true;
  pump.add(body);

  // Side chrome trim molding & dial bezel
  [-0.245, 0.245].forEach((tz) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.025), chromeMat);
    strip.position.set(0, 0.88, tz);
    pump.add(strip);
  });
  [-0.292, 0.292].forEach((bx) => {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.46, 0.44), chromeMat);
    bezel.position.set(bx, 1.28, 0);
    pump.add(bezel);
  });

  // Top cap + vintage glowing glass globe sign
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.52), trimMat);
  cap.position.y = 1.72;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.1, 12), chromeMat);
  neck.position.y = 1.82;
  const globeMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffcf82,
    emissiveIntensity: 0.85,
    roughness: 0.35,
  });
  const globe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.11, 32),
    globeMat
  );
  globe.rotation.z = Math.PI / 2;
  globe.position.y = 2.01;
  pump.add(cap, neck, globe);

  // Front & back dial faces (facing +X and -X)
  const dialGeo = new THREE.PlaneGeometry(0.4, 0.4);
  const dialR = new THREE.Mesh(dialGeo, dialMat);
  dialR.position.set(0.305, 1.28, 0);
  dialR.rotation.y = Math.PI / 2;
  const dialL = new THREE.Mesh(dialGeo, dialMat);
  dialL.position.set(-0.305, 1.28, 0);
  dialL.rotation.y = -Math.PI / 2;
  pump.add(dialR, dialL);

  // Side fuel hose & nozzle (28x12 smooth segments)
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.15, 0.25),
    new THREE.Vector3(0.08, 0.75, 0.38),
    new THREE.Vector3(0.06, 0.32, 0.32),
    new THREE.Vector3(0, 0.88, 0.27),
  ]);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 28, 0.022, 12, false), blackMat);
  pump.add(hose);

  const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.07), chromeMat);
  nozzle.position.set(0, 0.96, 0.27);
  pump.add(nozzle);

  return { pump, globeMat };
}

function makeOilDrum(rustyTex, tint = 0x5c6862) {
  const drum = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: rustyTex.map,
    bumpMap: rustyTex.bumpMap,
    bumpScale: 0.025,
    roughnessMap: rustyTex.roughnessMap,
    color: tint,
    roughness: 0.72,
    metalness: 0.58,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.92, 32), mat);
  body.position.y = 0.46;
  body.castShadow = true;
  body.receiveShadow = true;
  drum.add(body);

  // Rib rings & top bung caps
  const ringGeo = new THREE.TorusGeometry(0.305, 0.015, 12, 32);
  ringGeo.rotateX(Math.PI / 2);
  [0.28, 0.62, 0.91].forEach((ry) => {
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.y = ry;
    drum.add(ring);
  });
  const bungGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.025, 12);
  const bung1 = new THREE.Mesh(bungGeo, mat);
  bung1.position.set(0.14, 0.925, 0.06);
  const bung2 = new THREE.Mesh(bungGeo, mat);
  bung2.position.set(-0.15, 0.925, -0.04);
  drum.add(bung1, bung2);

  return drum;
}

export function createGasStation() {
  const group = new THREE.Group();

  const stuccoTex = createWallStuccoTexture(3, 1);
  const concreteTex = createConcreteTextures(3, 3);
  const rustyTex = createRustyMetalTexture('#8c887a', 0.55);
  const woodTex = createWoodTexture('#6b6355', 1, 1);
  const glowTex = createGlowSpriteTexture('rgba(255, 228, 185, 0.9)', 'rgba(255, 192, 120, 0.25)');
  const coolGlowTex = createGlowSpriteTexture('rgba(225, 245, 255, 0.9)', 'rgba(180, 220, 255, 0.2)');

  const wallMat = new THREE.MeshStandardMaterial({
    map: stuccoTex.map,
    bumpMap: stuccoTex.bumpMap,
    bumpScale: 0.035,
    roughnessMap: stuccoTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
  });
  const roofConcreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex.map,
    normalMap: concreteTex.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: concreteTex.roughnessMap,
    color: 0x767369,
    roughness: 0.88,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1c1d1f,
    roughness: 0.55,
    metalness: 0.65,
  });

  // =========================================================================
  // 1. MAIN BUILDING SHELL (x = -14.8 to -9.2, z = -9.2 to +6.5, height 3.7m)
  // =========================================================================
  // Left side wall (z = +6.5), back wall (x = -14.8), right side wall (z = -9.2)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.7, 15.7), wallMat);
  backWall.position.set(-14.8, 1.85, -1.35);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.7, 0.35), wallMat);
  leftWall.position.set(-12.0, 1.85, 6.5);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.7, 0.35), wallMat);
  rightWall.position.set(-12.0, 1.85, -9.2);
  group.add(rightWall);

  // Front Wall Solid Section (z = -1.2 to +6.5 at x = -9.2)
  const frontSolid = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.7, 7.8), wallMat);
  frontSolid.position.set(-9.2, 1.85, 2.65);
  frontSolid.castShadow = true;
  frontSolid.receiveShadow = true;
  group.add(frontSolid);

  // Storefront Wall Header & Knee Wall around glass windows (z = -9.2 to -1.2)
  const kneeWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 8.0), wallMat);
  kneeWall.position.set(-9.2, 0.31, -5.2);
  group.add(kneeWall);

  const headerWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.82, 8.0), wallMat);
  headerWall.position.set(-9.2, 3.29, -5.2);
  group.add(headerWall);

  // Building Roof & Parapet
  const bldgRoof = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.38, 16.1), roofConcreteMat);
  bldgRoof.position.set(-12.0, 3.85, -1.35);
  bldgRoof.castShadow = true;
  bldgRoof.receiveShadow = true;
  group.add(bldgRoof);

  // Parapet lip on front edge above solid wall
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 16.1), roofConcreteMat);
  parapet.position.set(-9.18, 4.18, -1.35);
  group.add(parapet);

  // Rooftop Chimney / Exhaust Vent Stack (seen at 00:00 on left roof)
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, 0.65), roofConcreteMat);
  chimney.position.set(-11.4, 4.55, 4.2);
  chimney.castShadow = true;
  const ventPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.65, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b3d3e, metalness: 0.7, roughness: 0.5 })
  );
  ventPipe.position.set(-11.4, 5.35, 4.2);
  group.add(chimney, ventPipe);

  // =========================================================================
  // 2. STOREFRONT GLASS WINDOWS & DOOR (x = -9.2, z = -1.2 to -9.0)
  // =========================================================================
  const glassTimeUniform = { value: 0 };
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe6eb,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.22,
    reflectivity: 0.75,
    side: THREE.DoubleSide,
  });
  applyRainyGlassShader(glassMat, glassTimeUniform, { scale: 3.2, intensity: 1.0 });

  // Vertical mullions
  [-1.25, -3.55, -5.85, -7.25, -9.0].forEach((mz) => {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.32, 0.09), frameMat);
    mullion.position.set(-9.16, 1.74, mz);
    group.add(mullion);
  });

  // Mid rail & top rail
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 7.85), frameMat);
  topRail.position.set(-9.16, 2.86, -5.12);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 6.05), frameMat);
  botRail.position.set(-9.16, 0.62, -4.25);
  group.add(topRail, botRail);

  // Window glass panes (3 window bays only, leaving doorway z = -7.25..-9.0 open)
  const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 2.25), glassMat);
  winGlass.position.set(-9.16, 1.74, -4.25);
  winGlass.rotation.y = Math.PI / 2;
  group.add(winGlass);

  // Hinged glass entrance door swung open so player can walk inside the shop
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-9.16, 0, -8.98);
  doorPivot.rotation.y = -1.05;

  const doorPane = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 2.22), glassMat);
  doorPane.position.set(0, 1.73, 0.85);
  doorPane.rotation.y = Math.PI / 2;
  doorPivot.add(doorPane);

  const doorTopBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.7), frameMat);
  doorTopBar.position.set(0, 2.82, 0.85);
  const doorBotBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 1.7), frameMat);
  doorBotBar.position.set(0, 0.1, 0.85);
  const doorLatchStile = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.75, 0.07), frameMat);
  doorLatchStile.position.set(0, 1.42, 1.68);
  const doorHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.34, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xb0aca0, metalness: 0.8, roughness: 0.3 })
  );
  doorHandle.position.set(0, 1.12, 1.54);
  doorPivot.add(doorTopBar, doorBotBar, doorLatchStile, doorHandle);

  // "CLOSED" sign mounted on the open door
  const closedSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.22),
    new THREE.MeshStandardMaterial({
      map: createClosedSignTexture(),
      roughness: 0.4,
      side: THREE.DoubleSide,
    })
  );
  closedSign.position.set(0.03, 1.62, 0.86);
  closedSign.rotation.y = Math.PI / 2;
  doorPivot.add(closedSign);
  group.add(doorPivot);

  // =========================================================================
  // 3. STOREFRONT INTERIOR (Counter, Register, Shelves, Bottles, Pendant Lamps)
  // =========================================================================
  // Checkered retro linoleum floor & interior ceiling
  const tileTex = createTileFloorTexture(4, 10);
  const intFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 15.5),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.58, metalness: 0.05 })
  );
  intFloor.rotation.x = -Math.PI / 2;
  intFloor.position.set(-12.0, 0.02, -1.35);
  intFloor.receiveShadow = true;
  group.add(intFloor);

  // Wooden counter inside window + snack stand
  const counterMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x9b8262, roughness: 0.72 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.98, 4.4), counterMat);
  counter.position.set(-11.3, 0.49, -4.1);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  const snackStand = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.36, 0.54),
    new THREE.MeshStandardMaterial({ color: 0xa33a28, roughness: 0.5 })
  );
  snackStand.position.set(-11.15, 1.16, -2.9);
  snackStand.castShadow = true;
  group.add(snackStand);

  // Power-controllable light & emissive material collections
  const controllableLights = [];
  const controllableEmissives = [];
  let powerOn = true;
  let doorOpen = true;
  let radioActive = false;
  let registerOpen = false;
  let fridgeOpen = false;
  let iceOpen = false;
  let pump2Active = false;

  // Glowing hollow-interior glass-door beverage cooler fridge against back-right shop wall
  const fridge = new THREE.Group();
  fridge.position.set(-14.1, 0, -7.8);
  const fridgeMetalMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.45, metalness: 0.45 });
  const fridgeBackBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.05, 1.45), fridgeMetalMat);
  fridgeBackBox.position.set(-0.2, 1.025, 0);
  fridgeBackBox.castShadow = true;
  fridgeBackBox.receiveShadow = true;
  const fridgeTopCap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 1.45), fridgeMetalMat);
  fridgeTopCap.position.set(0.2, 1.94, 0);
  const fridgeBotPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 1.45), fridgeMetalMat);
  fridgeBotPlinth.position.set(0.2, 0.11, 0);
  [-0.68, 0.68].forEach((fz) => {
    const sidePost = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.72, 0.08), fridgeMetalMat);
    sidePost.position.set(0.2, 1.04, fz);
    fridge.add(sidePost);
  });

  const fridgeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xdff5ff,
    emissive: 0x8cd9ff,
    emissiveIntensity: 0.62,
    roughness: 0.25,
  });
  const fridgeBackPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 1.62), fridgeGlowMat);
  fridgeBackPanel.position.set(0.02, 1.04, 0);
  fridgeBackPanel.rotation.y = Math.PI / 2;

  // 4 interior wire/metal cooler shelves + 72 colorful instanced beverage cans
  const fShelfMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ab, metalness: 0.72, roughness: 0.35 });
  const canGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.125, 10);
  const canMat = new THREE.MeshStandardMaterial({ metalness: 0.68, roughness: 0.25 });
  const canCount = 72;
  const cansInst = new THREE.InstancedMesh(canGeo, canMat, canCount);
  const cDummy = new THREE.Object3D();
  const canPalette = [
    new THREE.Color(0xc92a2a),
    new THREE.Color(0x1f6feb),
    new THREE.Color(0x2ea043),
    new THREE.Color(0xe3b341),
    new THREE.Color(0xd0d7de),
    new THREE.Color(0xd96b27),
  ];
  let cIdx = 0;
  [0.42, 0.80, 1.18, 1.56].forEach((sy, sIdx) => {
    const fShelf = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 1.26), fShelfMat);
    fShelf.position.set(0.2, sy, 0);
    fridge.add(fShelf);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 6; col++) {
        cDummy.position.set(0.11 + row * 0.095, sy + 0.072, -0.45 + col * 0.18);
        cDummy.updateMatrix();
        cansInst.setMatrixAt(cIdx, cDummy.matrix);
        cansInst.setColorAt(cIdx, canPalette[(col + sIdx * 2) % canPalette.length]);
        cIdx++;
      }
    }
  });
  cansInst.instanceColor.needsUpdate = true;

  // Hinged glass fridge door swinging outward
  const fridgeDoorPivot = new THREE.Group();
  fridgeDoorPivot.position.set(0.43, 0, -0.68);
  const fridgeGlassDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 1.72, 1.32),
    new THREE.MeshPhysicalMaterial({ color: 0xd8f1ff, transparent: true, opacity: 0.3, roughness: 0.08 })
  );
  fridgeGlassDoor.position.set(0, 1.06, 0.66);
  const fridgeHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.42, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.85, roughness: 0.2 })
  );
  fridgeHandle.position.set(0.04, 1.08, 1.24);
  fridgeDoorPivot.add(fridgeGlassDoor, fridgeHandle);

  const fridgeLight = new THREE.PointLight(0xbbe8ff, 2.4, 5.5, 1.8);
  fridgeLight.position.set(0.75, 1.2, 0);
  fridge.add(fridgeBackBox, fridgeTopCap, fridgeBotPlinth, fridgeBackPanel, cansInst, fridgeDoorPivot, fridgeLight);
  group.add(fridge);
  controllableLights.push({ light: fridgeLight, base: 2.4 });
  controllableEmissives.push({ mat: fridgeGlowMat, base: 0.62 });

  // Vintage cream cash register + sliding cash drawer + Retro Radio Scanner on counter
  const registerMat = new THREE.MeshStandardMaterial({ color: 0xc9beaa, roughness: 0.45 });
  const regBase = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.48), registerMat);
  regBase.position.set(-11.2, 1.09, -4.5);
  regBase.castShadow = true;
  const regTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.42), registerMat);
  regTop.position.set(-11.25, 1.32, -4.5);
  regTop.castShadow = true;
  const regDrawer = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.11, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x9c9484, roughness: 0.55 })
  );
  regDrawer.position.set(-11.2, 1.04, -4.5);
  group.add(regBase, regTop, regDrawer);

  // Shop Counter Radio Scanner (-11.2, 1.08, -3.4)
  const radioGroup = new THREE.Group();
  radioGroup.position.set(-11.2, 0.98, -3.4);
  const radioBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.16, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x26282a, roughness: 0.5, metalness: 0.65 })
  );
  radioBody.position.y = 0.08;
  const radioDial = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.06, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x16241b, emissive: 0x2fd675, emissiveIntensity: 0.7 })
  );
  radioDial.position.set(0.145, 0.09, -0.04);
  const radioLedMat = new THREE.MeshStandardMaterial({
    color: 0x5eff9e,
    emissive: 0x2fd675,
    emissiveIntensity: 0.4,
  });
  const radioLed = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), radioLedMat);
  radioLed.position.set(0.146, 0.12, 0.1);
  const radioAnt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.008, 0.45, 6),
    new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 0.9, roughness: 0.2 })
  );
  radioAnt.position.set(-0.08, 0.36, 0.12);
  radioGroup.add(radioBody, radioDial, radioLed, radioAnt);
  group.add(radioGroup);

  // Back-wall shelves (x = -14.1, z = -1.6 to -6.8)
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x3d3328, roughness: 0.82 });
  for (let s = 0; s < 5; s++) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 5.2), shelfMat);
    shelf.position.set(-14.2, 0.55 + s * 0.48, -4.1);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    group.add(shelf);
  }

  // Instanced colorful bottles/cans lining the shelves
  const bottleGeo = new THREE.CylinderGeometry(0.042, 0.045, 0.22, 7);
  const bottleMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.15 });
  const bottleCount = 180;
  const bottles = new THREE.InstancedMesh(bottleGeo, bottleMat, bottleCount);
  const bDummy = new THREE.Object3D();
  const palette = [
    new THREE.Color(0xb83824),
    new THREE.Color(0xd18a28),
    new THREE.Color(0x3a703f),
    new THREE.Color(0xcab98b),
    new THREE.Color(0x2f5f88),
  ];
  let bIdx = 0;
  for (let s = 0; s < 5; s++) {
    for (let k = 0; k < 36; k++) {
      bDummy.position.set(
        -14.18 + (k % 2) * 0.08,
        0.68 + s * 0.48,
        -1.7 - k * 0.135
      );
      bDummy.scale.set(1, 0.8 + ((k * 7 + s) % 3) * 0.2, 1);
      bDummy.updateMatrix();
      bottles.setMatrixAt(bIdx, bDummy.matrix);
      bottles.setColorAt(bIdx, palette[(k + s * 2) % palette.length]);
      bIdx++;
    }
  }
  bottles.instanceColor.needsUpdate = true;
  bottles.castShadow = true;
  group.add(bottles);

  // Stepped wood & steel Magazine Display Rack near glass door (-11.4, 0, -7.2)
  const magRack = new THREE.Group();
  magRack.position.set(-11.4, 0, -7.2);
  const rackMetalMat = new THREE.MeshStandardMaterial({ color: 0x3b3d3f, roughness: 0.55, metalness: 0.6 });
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 1.32), counterMat);
  rackBase.position.y = 0.07;
  const rackBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.56, 1.32), counterMat);
  rackBack.position.set(-0.26, 0.78, 0);
  rackBack.castShadow = true;
  rackBack.receiveShadow = true;
  magRack.add(rackBase, rackBack);
  [-0.64, 0.64].forEach((sz) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.5, 0.04), counterMat);
    cheek.position.set(0, 0.75, sz);
    magRack.add(cheek);
  });

  const magGeo = new THREE.BoxGeometry(0.025, 0.24, 0.18);
  const magMat = new THREE.MeshStandardMaterial({ roughness: 0.38 });
  const magInst = new THREE.InstancedMesh(magGeo, magMat, 24);
  const magDummy = new THREE.Object3D();
  const magPalette = [
    new THREE.Color(0xd9483b),
    new THREE.Color(0x3a7ca5),
    new THREE.Color(0xe8d595),
    new THREE.Color(0xd99b26),
    new THREE.Color(0x3b8c58),
    new THREE.Color(0xc8ccd4),
  ];
  let mIdx = 0;
  [0.36, 0.70, 1.04, 1.36].forEach((ty, tierIdx) => {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 1.24), rackMetalMat);
    ledge.position.set(0.16 - tierIdx * 0.08, ty, 0);
    ledge.rotation.z = -0.25;
    magRack.add(ledge);
    for (let k = 0; k < 6; k++) {
      magDummy.position.set(0.15 - tierIdx * 0.08, ty + 0.11, -0.5 + k * 0.2);
      magDummy.rotation.set(0, 0, 0.26);
      magDummy.updateMatrix();
      magInst.setMatrixAt(mIdx, magDummy.matrix);
      magInst.setColorAt(mIdx, magPalette[(k + tierIdx * 2) % magPalette.length]);
      mIdx++;
    }
  });
  magInst.instanceColor.needsUpdate = true;
  magInst.castShadow = true;
  magRack.add(magInst);
  group.add(magRack);

  // Retro Coffee Maker with glowing indicator & rising steam puffs on the shop counter
  const coffeeGroup = new THREE.Group();
  coffeeGroup.position.set(-11.18, 0.98, -2.20);
  const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x232528, roughness: 0.45, metalness: 0.55 });
  const coffeeChromeMat = new THREE.MeshStandardMaterial({ color: 0xcfd4d8, metalness: 0.85, roughness: 0.25 });
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.22), coffeeMat);
  cBase.position.y = 0.02;
  const cTower = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.20), coffeeMat);
  cTower.position.set(-0.06, 0.19, 0);
  const cHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.20), coffeeMat);
  cHead.position.set(0, 0.34, 0);
  const cWarmPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.015, 14), coffeeChromeMat);
  cWarmPlate.position.set(0.04, 0.045, 0);
  const cCarafe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.082, 0.15, 14),
    new THREE.MeshPhysicalMaterial({ color: 0xdfe8ec, transparent: true, opacity: 0.38, roughness: 0.08 })
  );
  cCarafe.position.set(0.04, 0.125, 0);
  const cCoffeeLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.078, 0.085, 14),
    new THREE.MeshStandardMaterial({ color: 0x160c07, roughness: 0.12 })
  );
  cCoffeeLiquid.position.set(0.04, 0.095, 0);
  const cLedMat = new THREE.MeshStandardMaterial({
    color: 0xff5a3c,
    emissive: 0xff3b1f,
    emissiveIntensity: 1.6,
  });
  const cLed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), cLedMat);
  cLed.position.set(0.112, 0.34, 0.06);
  coffeeGroup.add(cBase, cTower, cHead, cWarmPlate, cCarafe, cCoffeeLiquid, cLed);
  controllableEmissives.push({ mat: cLedMat, base: 1.6 });

  const steamTex = createMistTexture();
  const steamPuffs = [];
  for (let i = 0; i < 10; i++) {
    const sMat = new THREE.SpriteMaterial({
      map: steamTex,
      color: 0xdce4ea,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sMat);
    sp.position.set(0.04, 0.22 + i * 0.05, 0);
    sp.scale.set(0.12, 0.12, 1);
    coffeeGroup.add(sp);
    steamPuffs.push({ sp, sMat, phase: i * 0.62 });
  }
  group.add(coffeeGroup);

  // Two weathered flyers / posters taped inside the storefront windows facing the forecourt
  const poster0 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.58),
    new THREE.MeshStandardMaterial({ map: createWindowPosterTexture(0), roughness: 0.65, side: THREE.DoubleSide })
  );
  poster0.position.set(-9.195, 1.54, -2.05);
  poster0.rotation.y = Math.PI / 2;

  const poster1 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.58),
    new THREE.MeshStandardMaterial({ map: createWindowPosterTexture(1), roughness: 0.65, side: THREE.DoubleSide })
  );
  poster1.position.set(-9.195, 1.62, -6.45);
  poster1.rotation.y = Math.PI / 2;
  group.add(poster0, poster1);

  // Warm interior hanging pendant lamps + PointLights
  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: 0x8b4c2d,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  const warmBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffdfad,
    emissive: 0xffa852,
    emissiveIntensity: 3.5,
  });

  [-3.8, -6.5].forEach((lz, i) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 6), frameMat);
    cord.position.set(-11.3, 3.25, lz);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 16, 1, true), lampShadeMat);
    shade.position.set(-11.3, 2.7, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), warmBulbMat);
    bulb.position.set(-11.3, 2.62, lz);
    group.add(cord, shade, bulb);

    const pLight = new THREE.PointLight(0xffad5c, i === 0 ? 12 : 8, 12, 1.7);
    pLight.position.set(-11.1, 2.45, lz);
    group.add(pLight);
    controllableLights.push({ light: pLight, base: i === 0 ? 12 : 8 });
  });
  controllableEmissives.push({ mat: warmBulbMat, base: 3.5 });

  // Interior ceiling fluorescent strip
  const intTubeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdbeeff, emissiveIntensity: 2.5 });
  const intTube = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 1.4), intTubeMat);
  intTube.position.set(-12.6, 3.58, -4.1);
  group.add(intTube);
  controllableEmissives.push({ mat: intTubeMat, base: 2.5 });

  // =========================================================================
  // 4. EXTERIOR FACADE PROPS (Green Door, Signs, ICE Cooler, Bench, Drums)
  // =========================================================================
  // Dark-green exterior metal door on left end of front wall (z = +5.0)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.24, 1.12), frameMat);
  doorFrame.position.set(-9.18, 1.12, 5.1);
  const greenDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 2.12, 0.98),
    new THREE.MeshStandardMaterial({ color: 0x263829, roughness: 0.65, metalness: 0.25 })
  );
  greenDoor.position.set(-9.12, 1.08, 5.1);
  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.45, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xffd79e, emissive: 0xffa64d, emissiveIntensity: 0.85 })
  );
  doorGlass.position.set(-9.11, 1.58, 5.1);
  group.add(doorFrame, greenDoor, doorGlass);

  // Warm sconce lamp above green door
  const porchShade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 12), frameMat);
  porchShade.position.set(-8.92, 2.52, 5.1);
  const porchLight = new THREE.PointLight(0xffae5e, 6.5, 8.5, 1.8);
  porchLight.position.set(-8.8, 2.4, 5.1);
  const porchHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 })
  );
  porchHalo.position.set(-8.85, 2.44, 5.1);
  porchHalo.scale.set(1.1, 1.1, 1);
  group.add(porchShade, porchLight, porchHalo);
  controllableLights.push({ light: porchLight, base: 6.5 });

  // Dark trash bin beside green door
  const trashBin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.24, 0.78, 12),
    new THREE.MeshStandardMaterial({ color: 0x1d1f1e, roughness: 0.7 })
  );
  trashBin.position.set(-8.55, 0.39, 4.15);
  trashBin.castShadow = true;
  group.add(trashBin);

  // "SOUTH GASOLINE" sign + warm wall sconce above ICE cooler (z = +2.6)
  const southSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.68, 1.25),
    new THREE.MeshStandardMaterial({ map: createSouthGasolineSignTexture(), roughness: 0.65 })
  );
  southSign.position.set(-9.0, 2.02, 2.65);
  group.add(southSign);

  const signLampShade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 12), frameMat);
  signLampShade.position.set(-8.78, 2.62, 2.65);
  const signLight = new THREE.PointLight(0xffb469, 3.6, 8.5, 1.85);
  signLight.position.set(-8.32, 2.58, 2.65);
  const signHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.36 })
  );
  signHalo.position.set(-8.72, 2.54, 2.65);
  signHalo.scale.set(1.0, 1.0, 1);
  group.add(signLampShade, signLight, signHalo);
  controllableLights.push({ light: signLight, base: 3.6 });

  // White "ICE" Cooler Box with hinged lid & icy interior (x = -8.52, z = +2.55)
  const iceTex = createIceBoxTexture();
  const iceBodyMat = new THREE.MeshStandardMaterial({ color: 0xc2beb0, roughness: 0.65 });
  const iceFrontMat = new THREE.MeshStandardMaterial({ map: iceTex, roughness: 0.6 });
  const iceBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.94, 1.48),
    [iceFrontMat, iceBodyMat, iceBodyMat, iceBodyMat, iceBodyMat, iceBodyMat]
  );
  iceBox.position.set(-8.52, 0.47, 2.55);
  iceBox.castShadow = true;
  iceBox.receiveShadow = true;

  const iceInside = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.08, 1.34),
    new THREE.MeshStandardMaterial({ color: 0xc8ebff, emissive: 0x3b6c88, emissiveIntensity: 0.35, roughness: 0.25 })
  );
  iceInside.position.set(-8.52, 0.91, 2.55);

  const iceLidPivot = new THREE.Group();
  iceLidPivot.position.set(-8.98, 0.96, 2.55);
  const iceLid = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.11, 1.5), iceBodyMat);
  iceLid.position.set(0.46, 0.04, 0);
  iceLid.castShadow = true;
  iceLidPivot.add(iceLid);

  group.add(iceBox, iceInside, iceLidPivot);

  // "TIRES BATTERIES" sign + electrical breaker box (z = +0.5 and z = -0.6)
  const tiresSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.56, 1.06),
    new THREE.MeshStandardMaterial({ map: createTiresSignTexture(), roughness: 0.68 })
  );
  tiresSign.position.set(-9.0, 2.1, 0.55);
  group.add(tiresSign);

  const breakerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.72, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x45494a, roughness: 0.65, metalness: 0.45 })
  );
  breakerBox.position.set(-8.96, 1.65, -0.65);
  const conduit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6),
    frameMat
  );
  conduit.position.set(-8.98, 2.4, -0.65);
  group.add(breakerBox, conduit);

  // Wooden Slat Bench outside storefront window (x = -8.45, z = -3.8)
  const benchGroup = new THREE.Group();
  benchGroup.position.set(-8.45, 0, -3.7);
  const benchWoodMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x80796a, roughness: 0.85 });
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 2.25), benchWoodMat);
    slat.position.set(-0.18 + i * 0.17, 0.45, 0);
    slat.castShadow = true;
    benchGroup.add(slat);
  }
  for (let i = 0; i < 2; i++) {
    const backSlat = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 2.25), benchWoodMat);
    backSlat.position.set(-0.34, 0.68 + i * 0.18, 0);
    backSlat.rotation.z = 0.12;
    benchGroup.add(backSlat);
  }
  [-0.92, 0.92].forEach((lz) => {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), frameMat);
    legF.position.set(0.18, 0.225, lz);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.06), frameMat);
    legB.position.set(-0.3, 0.46, lz);
    benchGroup.add(legF, legB);
  });
  group.add(benchGroup);

  // Rusty oil drum next to bench
  const benchDrum = makeOilDrum(rustyTex, 0x5c6862);
  benchDrum.position.set(-8.45, 0, -1.75);
  group.add(benchDrum);

  // Stack of 3 high-resolution weathered rubber tires beneath "TIRES BATTERIES"
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1c1d1e, roughness: 0.86 });
  const tireGeo = new THREE.TorusGeometry(0.28, 0.11, 18, 36);
  tireGeo.rotateX(Math.PI / 2);
  for (let t = 0; t < 3; t++) {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(-8.6 + (t % 2) * 0.03, 0.11 + t * 0.21, 0.62 - t * 0.015);
    tire.castShadow = true;
    group.add(tire);
  }

  // Metal roof downspout pipe along front-left corner
  const downspout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 3.7, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b3d3e, metalness: 0.65, roughness: 0.55 })
  );
  downspout.position.set(-8.98, 1.85, 6.18);
  group.add(downspout);

  // Concrete parking wheel stop in front of van
  const wheelStop = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.12, 0.22),
    roofConcreteMat
  );
  wheelStop.position.set(-4.85, 0.06, -6.35);
  wheelStop.receiveShadow = true;
  group.add(wheelStop);

  // =========================================================================
  // 5. FORECOURT CANOPY, FLUORESCENT LIGHTS, PILLARS & VINTAGE GAS PUMPS
  // =========================================================================
  const canopy = new THREE.Group();

  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.42, 11.8), roofConcreteMat);
  canopyRoof.position.set(-3.8, 4.15, -3.3);
  canopyRoof.castShadow = true;
  canopyRoof.receiveShadow = true;
  canopy.add(canopyRoof);

  // Stained concrete panel ceiling sheet on canopy underside + electrical conduit pipes
  const ceilingUnder = new THREE.Mesh(
    new THREE.PlaneGeometry(10.76, 11.76),
    new THREE.MeshStandardMaterial({ map: createCanopyUndersideTexture(), roughness: 0.88 })
  );
  ceilingUnder.rotation.x = Math.PI / 2;
  ceilingUnder.position.set(-3.8, 3.935, -3.3);
  canopy.add(ceilingUnder);

  const conduitMat = new THREE.MeshStandardMaterial({ color: 0x2c2f32, metalness: 0.72, roughness: 0.45 });
  [-4.6, -0.9].forEach((cx) => {
    const pipeRun = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 9.6, 6), conduitMat);
    pipeRun.rotation.x = Math.PI / 2;
    pipeRun.position.set(cx, 3.92, -3.0);
    canopy.add(pipeRun);
  });
  const crossPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 7.6, 6), conduitMat);
  crossPipe.rotation.z = Math.PI / 2;
  crossPipe.position.set(-5.2, 3.92, -2.7);
  canopy.add(crossPipe);

  // Weathered "SOUTH" fascia strip on front (+Z) edge
  const southFascia = new THREE.Mesh(
    new THREE.PlaneGeometry(10.8, 0.42),
    new THREE.MeshStandardMaterial({ map: createCanopySouthTexture(), roughness: 0.85 })
  );
  southFascia.position.set(-3.8, 4.15, 2.61);
  canopy.add(southFascia);

  // 4 Cool-White Fluorescent Tube Fixtures under canopy (fixture #2 flickers naturally + on UFO EM)
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0xeaf6ff,
    emissive: 0xcbe8ff,
    emissiveIntensity: 3.4,
    roughness: 0.2,
  });
  const flickerTubeMat = tubeMat.clone();
  controllableEmissives.push({ mat: tubeMat, base: 3.4 });

  const fixtureHousingMat = new THREE.MeshStandardMaterial({ color: 0x303335, roughness: 0.6 });
  const fixturePositions = [
    [-4.6, 0.2],
    [-4.6, -5.6],
    [-0.9, 0.2],
    [-0.9, -5.6],
  ];

  let flickerLight = null;
  let flickerHaloMat = null;
  const canopyHalos = [];

  fixturePositions.forEach(([fx, fz], idx) => {
    const isFlicker = idx === 2;
    const matToUse = isFlicker ? flickerTubeMat : tubeMat;

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 1.45), fixtureHousingMat);
    housing.position.set(fx, 3.91, fz);
    const tubeA = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.35, 8), matToUse);
    tubeA.rotation.x = Math.PI / 2;
    tubeA.position.set(fx - 0.05, 3.88, fz);
    const tubeB = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.35, 8), matToUse);
    tubeB.rotation.x = Math.PI / 2;
    tubeB.position.set(fx + 0.05, 3.88, fz);
    canopy.add(housing, tubeA, tubeB);

    const haloMat = new THREE.SpriteMaterial({
      map: coolGlowTex,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.32,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(fx, 3.82, fz);
    halo.scale.set(1.6, 0.85, 1);
    canopy.add(halo);
    canopyHalos.push(haloMat);
    if (isFlicker) flickerHaloMat = haloMat;

    // 3 PointLights covering canopy forecourt (primary center light casts soft shadows)
    if (idx !== 1) {
      const cLight = new THREE.PointLight(0xd9ecff, 11.5, 15, 1.65);
      cLight.position.set(fx, 3.65, fz);
      if (idx === 0) {
        cLight.castShadow = true;
        cLight.shadow.mapSize.set(512, 512);
        cLight.shadow.bias = -0.0012;
      }
      canopy.add(cLight);
      if (isFlicker) {
        flickerLight = cLight;
      } else {
        controllableLights.push({ light: cLight, base: 11.5 });
      }
    }
  });

  // Raised Concrete Pump Island (x = -0.3, z = -7.6 to +2.1)
  const island = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 9.8), roofConcreteMat);
  island.position.set(-0.3, 0.07, -2.75);
  island.receiveShadow = true;
  canopy.add(island);

  // Two chipped-paint canopy support pillars
  const pillarMat = new THREE.MeshStandardMaterial({
    map: rustyTex.map,
    bumpMap: rustyTex.bumpMap,
    bumpScale: 0.025,
    roughnessMap: rustyTex.roughnessMap,
    color: 0x9b9687,
    roughness: 0.72,
    metalness: 0.35,
  });
  [1.25, -6.15].forEach((pz) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.92, 0.32), pillarMat);
    pillar.position.set(-0.3, 2.08, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.42), frameMat);
    collar.position.set(-0.3, 0.22, pz);
    canopy.add(pillar, collar);
  });

  // Two Vintage Gas Pumps
  const dialTex = createPumpDialTexture();
  const pumpRigs = [0.15, -5.05].map((pz) => {
    const pRig = makeVintagePump(dialTex, rustyTex);
    pRig.pump.position.set(-0.3, 0.14, pz);
    canopy.add(pRig.pump);
    return pRig;
  });
  const pump2GlobeMat = pumpRigs[1].globeMat;

  // Rusty oil drums on & beside pump island
  const islandDrumFront = makeOilDrum(rustyTex, 0x6b4d3e);
  islandDrumFront.position.set(-0.3, 0.14, 1.82);
  const islandDrumBack = makeOilDrum(rustyTex, 0x4f5b55);
  islandDrumBack.position.set(-0.3, 0.14, -6.85);
  canopy.add(islandDrumFront, islandDrumBack);

  group.add(canopy);

  // =========================================================================
  // 6. ROADSIDE GAS PRICE PYLON SIGN (x = +2.9, z = +7.4)
  // =========================================================================
  const pylon = new THREE.Group();
  pylon.position.set(2.9, 0, 7.4);
  pylon.rotation.y = -0.22;

  const pylonPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 4.6, 10), frameMat);
  pylonPole.position.y = 2.3;
  pylonPole.castShadow = true;
  const pylonBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.5), roofConcreteMat);
  pylonBase.position.y = 0.09;
  pylon.add(pylonPole, pylonBase);

  const priceTex = createPriceSignTexture();
  const pylonFaceMat = new THREE.MeshStandardMaterial({
    map: priceTex,
    emissive: 0xffe8bf,
    emissiveMap: priceTex,
    emissiveIntensity: 0.92,
    roughness: 0.35,
  });
  const pylonBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.95, 0.26),
    [frameMat, frameMat, frameMat, frameMat, pylonFaceMat, pylonFaceMat]
  );
  pylonBox.position.y = 3.85;
  pylonBox.castShadow = true;
  pylon.add(pylonBox);
  controllableEmissives.push({ mat: pylonFaceMat, base: 0.92 });
  group.add(pylon);

  // =========================================================================
  // 7. ILLUMINATED VINTAGE PAYPHONE BOOTH (x = -7.6, z = +6.8)
  // =========================================================================
  const booth = new THREE.Group();
  booth.position.set(-7.6, 0, 6.8);

  const boothMetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b4248,
    roughness: 0.45,
    metalness: 0.72,
  });
  const boothBase = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 1.12), roofConcreteMat);
  boothBase.position.y = 0.04;
  boothBase.receiveShadow = true;
  const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 1.18), boothMetalMat);
  boothRoof.position.y = 2.34;
  boothRoof.castShadow = true;
  booth.add(boothBase, boothRoof);

  // 4 corner posts
  [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.25, 0.08), boothMetalMat);
    post.position.set(px, 1.16, pz);
    post.castShadow = true;
    booth.add(post);
  });

  // Back & side glass panels (open +X side facing forecourt)
  const boothGlassLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.05), glassMat);
  boothGlassLeft.position.set(0, 1.18, 0.52);
  const boothGlassRight = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.05), glassMat);
  boothGlassRight.position.set(0, 1.18, -0.52);
  const boothGlassBack = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.05), glassMat);
  boothGlassBack.position.set(-0.52, 1.18, 0);
  boothGlassBack.rotation.y = Math.PI / 2;
  booth.add(boothGlassLeft, boothGlassRight, boothGlassBack);

  // Illuminated PHONE header banners on top
  const phoneTex = createPhoneHeaderTexture();
  const phoneHeaderMat = new THREE.MeshStandardMaterial({
    map: phoneTex,
    emissive: 0xd4e8ff,
    emissiveMap: phoneTex,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  const hFront = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.2), phoneHeaderMat);
  hFront.position.set(0.595, 2.34, 0);
  hFront.rotation.y = Math.PI / 2;
  const hSide = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.2), phoneHeaderMat);
  hSide.position.set(0, 2.34, 0.595);
  booth.add(hFront, hSide);
  controllableEmissives.push({ mat: phoneHeaderMat, base: 0.85 });

  // Interior payphone unit, shelf, keypad & handset
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.84), boothMetalMat);
  shelf.position.set(-0.34, 0.96, 0);
  const phoneBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.48, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.75, roughness: 0.35 })
  );
  phoneBox.position.set(-0.4, 1.38, 0);
  const keypad = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.14, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 0.85, roughness: 0.25 })
  );
  keypad.position.set(-0.31, 1.35, 0);
  const handset = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), frameMat);
  handset.position.set(-0.32, 1.4, -0.11);
  booth.add(shelf, phoneBox, keypad, handset);

  // Warm booth ceiling light
  const phoneBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffc06e,
    emissiveIntensity: 3.0,
  });
  const phoneBulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), phoneBulbMat);
  phoneBulb.position.set(0, 2.18, 0);
  const phoneLight = new THREE.PointLight(0xffcb82, 4.8, 7.5, 1.7);
  phoneLight.position.set(0, 2.05, 0);
  booth.add(phoneBulb, phoneLight);
  controllableEmissives.push({ mat: phoneBulbMat, base: 3.0 });
  controllableLights.push({ light: phoneLight, base: 4.8 });

  group.add(booth);

  // Soft contact AO shadow decals grounding exterior props cleanly onto concrete
  const contactMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const addShadowDecal = (x, z, w, d, y = 0.016) => {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(w, d), contactMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(x, y, z);
    group.add(decal);
  };
  addShadowDecal(-8.52, 2.55, 1.45, 1.95);   // ICE cooler
  addShadowDecal(-8.55, 4.15, 0.9, 0.9);     // Trash bin
  addShadowDecal(-8.45, -3.7, 1.15, 2.75);   // Wooden bench
  addShadowDecal(-8.45, -1.75, 0.95, 0.95);  // Bench oil drum
  addShadowDecal(-8.6, 0.62, 1.0, 1.0);      // Stacked tires
  addShadowDecal(-7.6, 6.8, 1.55, 1.55);     // Payphone booth
  addShadowDecal(-0.3, 1.82, 0.95, 0.95, 0.145);   // Front island drum
  addShadowDecal(-0.3, -6.85, 0.95, 0.95, 0.145);  // Rear island drum

  function setPower(nextOn) {
    powerOn = Boolean(nextOn);
    const mult = powerOn ? 1 : 0;
    for (const item of controllableLights) {
      item.light.intensity = item.base * mult;
    }
    for (const item of controllableEmissives) {
      item.mat.emissiveIntensity = item.base * mult;
    }
    for (const hm of canopyHalos) {
      hm.opacity = powerOn ? 0.32 : 0;
    }
    porchHalo.material.opacity = powerOn ? 0.45 : 0;
    signHalo.material.opacity = powerOn ? 0.36 : 0;
    if (!powerOn && flickerLight) {
      flickerLight.intensity = 0;
      flickerTubeMat.emissiveIntensity = 0;
    }
  }

  function setDoorOpen(nextOpen) {
    doorOpen = Boolean(nextOpen);
  }

  function setRadioActive(nextActive) {
    radioActive = Boolean(nextActive);
  }

  function setRegisterOpen(nextOpen) {
    registerOpen = Boolean(nextOpen);
  }

  function setFridgeOpen(nextOpen) {
    fridgeOpen = Boolean(nextOpen);
  }

  function setIceOpen(nextOpen) {
    iceOpen = Boolean(nextOpen);
  }

  function setPump2Active(nextActive) {
    pump2Active = Boolean(nextActive);
  }

  function update(elapsed, dt, emLevel = 0) {
    glassTimeUniform.value = elapsed;
    const blend = 1 - Math.exp(-9 * dt);
    // Smooth shop door, register drawer, fridge door, and ICE cooler lid animations
    doorPivot.rotation.y = THREE.MathUtils.lerp(doorPivot.rotation.y, doorOpen ? -1.05 : 0, blend);
    regDrawer.position.x = THREE.MathUtils.lerp(regDrawer.position.x, registerOpen ? -10.98 : -11.2, blend);
    fridgeDoorPivot.rotation.y = THREE.MathUtils.lerp(fridgeDoorPivot.rotation.y, fridgeOpen ? 1.25 : 0, blend);
    iceLidPivot.rotation.z = THREE.MathUtils.lerp(iceLidPivot.rotation.z, iceOpen ? 1.15 : 0, blend);

    // Pump #2 top globe glow when active
    if (pump2GlobeMat) {
      pump2GlobeMat.emissiveIntensity = pump2Active ? (1.6 + Math.sin(elapsed * 6.0) * 0.45) : (powerOn ? 0.85 : 0);
    }

    // Radio LED pulse when active
    radioLedMat.emissiveIntensity = radioActive ? (1.8 + Math.sin(elapsed * 8.5) * 0.9) : 0.3;

    // Gentle rising coffee maker steam animation
    for (const st of steamPuffs) {
      if (!powerOn) {
        st.sMat.opacity = 0;
        continue;
      }
      const cycle = (elapsed * 0.42 + st.phase) % 1.0;
      st.sp.position.y = 0.21 + cycle * 0.52;
      st.sp.position.x = 0.04 + Math.sin(elapsed * 2.1 + st.phase * 5.0) * 0.04 * cycle;
      st.sp.position.z = Math.cos(elapsed * 1.7 + st.phase * 4.0) * 0.04 * cycle;
      const sc = 0.09 + cycle * 0.22;
      st.sp.scale.set(sc, sc * 1.15, 1);
      st.sMat.opacity = Math.sin(cycle * Math.PI) * 0.2;
    }

    if (!powerOn) return;

    // Natural subtle fluorescent buzz on canopy fixture #2 + erratic UFO EM flicker
    let flick = 1.0;
    const cycle = elapsed % 7.5;
    if (cycle > 6.85 && cycle < 7.18) {
      flick = Math.sin(elapsed * 58.0) > 0.15 ? 0.9 : 0.18;
    }
    if (emLevel > 0.1) {
      const surge = Math.sin(elapsed * 46.0) * Math.cos(elapsed * 19.0);
      flick *= THREE.MathUtils.clamp(1.0 - emLevel * 0.85 + surge * emLevel * 0.65, 0.08, 1.15);
    }

    if (flickerLight) flickerLight.intensity = 11.5 * flick;
    flickerTubeMat.emissiveIntensity = 3.4 * flick;
    if (flickerHaloMat) flickerHaloMat.opacity = 0.32 * flick;

    // Subtle EM dimming across remaining station lights when UFO interference is high
    if (emLevel > 0.25) {
      const emMult = 1.0 - emLevel * 0.42 + Math.sin(elapsed * 31.0) * emLevel * 0.16;
      for (const item of controllableLights) {
        item.light.intensity = item.base * Math.max(0.15, emMult);
      }
    } else {
      for (const item of controllableLights) {
        item.light.intensity = item.base;
      }
    }
  }

  return {
    group,
    doorPivot,
    setPower,
    isPowerOn: () => powerOn,
    setDoorOpen,
    isDoorOpen: () => doorOpen,
    setRadioActive,
    setRegisterOpen,
    isRegisterOpen: () => registerOpen,
    setFridgeOpen,
    isFridgeOpen: () => fridgeOpen,
    setIceOpen,
    isIceOpen: () => iceOpen,
    setPump2Active,
    isPump2Active: () => pump2Active,
    update,
  };
}
