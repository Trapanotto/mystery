import * as THREE from 'three';
import {
  createBarnWoodTexture,
  createCropCircleTexture,
  createRoadSignTexture,
  createRustyMetalTexture,
  createConcreteTextures,
  createWoodTexture,
  createGlowSpriteTexture,
  createContactShadowTexture,
} from './textures.js';

/**
 * Expanded rural Signal Ridge landmarks, highway infrastructure & interactive sites:
 * 1. Red Wooden Barn & Retro Tractor (East Pasture, x=34, z=-26)
 * 2. Glowing Crop Circle / EM Anomaly Ring (East Pasture, x=45, z=-6)
 * 3. Signal Ridge Radio Tower & Equipment Shed (West Hill, x=-34, z=-18)
 * 4. Behind Gas Station: Dumpster, Propane Cage, Tool Shed & Pickup Truck
 * 5. North Highway Guardrails, Road Signs & Sheriff Cruiser UNIT 4412 (z=-18..-86)
 */
export function createWorldExpansion() {
  const group = new THREE.Group();

  const concreteTex = createConcreteTextures(2, 2);
  const rustyTex = createRustyMetalTexture('#7d786b', 0.65);
  const woodTex = createWoodTexture('#54483a', 1, 1);
  const barnWoodTex = createBarnWoodTexture(3, 2);
  const shadowTex = createContactShadowTexture();
  const warmGlowTex = createGlowSpriteTexture('rgba(255, 225, 175, 0.95)', 'rgba(255, 168, 82, 0.25)');
  const redGlowTex = createGlowSpriteTexture('rgba(255, 85, 75, 0.95)', 'rgba(255, 32, 32, 0.28)');
  const blueGlowTex = createGlowSpriteTexture('rgba(90, 175, 255, 0.95)', 'rgba(35, 110, 255, 0.28)');

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x202225,
    roughness: 0.58,
    metalness: 0.7,
  });
  const rustyMetalMat = new THREE.MeshStandardMaterial({
    map: rustyTex.map,
    bumpMap: rustyTex.bumpMap,
    bumpScale: 0.025,
    roughnessMap: rustyTex.roughnessMap,
    color: 0x807a6f,
    roughness: 0.72,
    metalness: 0.45,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex.map,
    normalMap: concreteTex.normalMap,
    roughnessMap: concreteTex.roughnessMap,
    color: 0x7a766c,
    roughness: 0.9,
  });

  const addDecalShadow = (x, z, w, d, y = 0.02) => {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x, y, z);
    group.add(sh);
  };

  // =========================================================================
  // 1. OLD RED WOODEN BARN & RETRO TRACTOR (East Pasture: x = 34, z = -26)
  // =========================================================================
  const barn = new THREE.Group();
  barn.position.set(34, 0, -26);

  const barnWallMat = new THREE.MeshStandardMaterial({
    map: barnWoodTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const barnTrimMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a0, roughness: 0.8 });
  const barnRoofMat = new THREE.MeshStandardMaterial({
    map: rustyTex.map,
    roughnessMap: rustyTex.roughnessMap,
    color: 0x454749,
    roughness: 0.65,
    metalness: 0.52,
  });

  // Floor & hollow 4 walls (open front doorway at z = +5.3 -> world z = -20.7)
  const barnFloor = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.08, 10.6), concreteMat);
  barnFloor.position.set(0, 0.04, 0);
  barnFloor.receiveShadow = true;

  const bBackWall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 4.8, 0.24), barnWallMat);
  bBackWall.position.set(0, 2.4, -5.2);
  bBackWall.receiveShadow = true;
  const bLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.8, 10.6), barnWallMat);
  bLeftWall.position.set(-4.1, 2.4, 0);
  bLeftWall.receiveShadow = true;
  const bRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.8, 10.6), barnWallMat);
  bRightWall.position.set(4.1, 2.4, 0);
  bRightWall.receiveShadow = true;

  // Front wall jambs + lintel framing a 3.6m wide walkable entrance
  const bFrontL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.8, 0.24), barnWallMat);
  bFrontL.position.set(-3.0, 2.4, 5.2);
  const bFrontR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.8, 0.24), barnWallMat);
  bFrontR.position.set(3.0, 2.4, 5.2);
  const bLintel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.5, 0.24), barnWallMat);
  bLintel.position.set(0, 4.05, 5.2);

  // Sloped Gable Roof Plates & white trim beams
  const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.16, 11.2), barnRoofMat);
  roofSlopeL.position.set(-2.15, 5.75, 0);
  roofSlopeL.rotation.z = 0.44;
  const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.16, 11.2), barnRoofMat);
  roofSlopeR.position.set(2.15, 5.75, 0);
  roofSlopeR.rotation.z = -0.44;
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 11.25), barnTrimMat);
  ridgeCap.position.set(0, 6.72, 0);

  // Gable end triangles via extruded 3-point Shape
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-4.2, 0);
  gableShape.lineTo(4.2, 0);
  gableShape.lineTo(0, 1.95);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.22, bevelEnabled: false });
  const gableFront = new THREE.Mesh(gableGeo, barnWallMat);
  gableFront.position.set(0, 4.8, 5.08);
  const gableBack = new THREE.Mesh(gableGeo, barnWallMat);
  gableBack.position.set(0, 4.8, -5.32);

  // Open swinging barn doors + interior hay bales & timber posts
  const bDoorL = new THREE.Mesh(new THREE.BoxGeometry(1.75, 3.2, 0.1), barnTrimMat);
  bDoorL.position.set(-2.25, 1.62, 6.1);
  bDoorL.rotation.y = -1.25;
  const bDoorR = new THREE.Mesh(new THREE.BoxGeometry(1.75, 3.2, 0.1), barnTrimMat);
  bDoorR.position.set(2.25, 1.62, 6.1);
  bDoorR.rotation.y = 1.25;

  const baleMat = new THREE.MeshStandardMaterial({ color: 0x867445, roughness: 0.95 });
  const rectBaleGeo = new THREE.BoxGeometry(0.95, 0.56, 0.62);
  [
    [-2.7, 0.36, -2.5, 0.1],
    [-2.5, 0.92, -2.6, -0.08],
    [2.6, 0.36, -3.2, 0.35],
    [2.8, 0.36, -1.8, -0.22],
  ].forEach(([bx, by, bz, ry]) => {
    const b = new THREE.Mesh(rectBaleGeo, baleMat);
    b.position.set(bx, by, bz);
    b.rotation.y = ry;
    b.receiveShadow = true;
    barn.add(b);
  });

  // Interior wall switch box & toggleable warm hanging barn bulb
  const barnSwitch = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.28, 0.12),
    darkMetalMat
  );
  barnSwitch.position.set(-3.5, 1.4, 4.85);
  const barnBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffb35c,
    emissiveIntensity: 3.0,
  });
  const barnBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), barnBulbMat);
  barnBulb.position.set(0, 4.45, 0.4);
  const barnHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: warmGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 })
  );
  barnHalo.position.set(0, 4.45, 0.4);
  barnHalo.scale.set(1.5, 1.5, 1);
  const barnLight = new THREE.PointLight(0xffb566, 9, 15, 1.55);
  barnLight.position.set(0, 4.2, 0.4);

  barn.add(
    barnFloor, bBackWall, bLeftWall, bRightWall, bFrontL, bFrontR, bLintel,
    roofSlopeL, roofSlopeR, ridgeCap, gableFront, gableBack, bDoorL, bDoorR,
    barnSwitch, barnBulb, barnHalo, barnLight
  );
  group.add(barn);
  addDecalShadow(34, -26, 9.4, 11.4);

  let barnLightOn = true;

  // Retro Farm Tractor parked outside barn (x = 26.2, z = -19.5)
  const tractor = new THREE.Group();
  tractor.position.set(26.2, 0, -19.5);
  tractor.rotation.y = -0.35;
  const tGreenMat = new THREE.MeshStandardMaterial({ color: 0x264f2b, roughness: 0.55, metalness: 0.3 });
  const tTireMat = new THREE.MeshStandardMaterial({ color: 0x161718, roughness: 0.85 });
  const tRimMat = new THREE.MeshStandardMaterial({ color: 0xc29834, roughness: 0.42, metalness: 0.3 });

  const tChassis = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, 2.35), darkMetalMat);
  tChassis.position.set(0, 0.68, 0);
  const tHood = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 1.38), tGreenMat);
  tHood.position.set(0, 1.16, 0.45);
  const tExhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.95, 8), darkMetalMat);
  tExhaust.position.set(-0.26, 1.75, 0.68);
  const tSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.42), darkMetalMat);
  tSeat.position.set(0, 1.18, -0.78);
  const tWheelSteer = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 8, 18), darkMetalMat);
  tWheelSteer.position.set(0, 1.48, -0.32);
  tWheelSteer.rotation.x = 0.72;

  const rearTireGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.38, 24);
  rearTireGeo.rotateZ(Math.PI / 2);
  const rearRimGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.4, 18);
  rearRimGeo.rotateZ(Math.PI / 2);
  [-0.74, 0.74].forEach((wx) => {
    const rw = new THREE.Mesh(rearTireGeo, tTireMat);
    rw.position.set(wx, 0.72, -0.68);
    const rr = new THREE.Mesh(rearRimGeo, tRimMat);
    rr.position.copy(rw.position);
    tractor.add(rw, rr);
  });

  const frontTireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.22, 18);
  frontTireGeo.rotateZ(Math.PI / 2);
  [-0.64, 0.64].forEach((wx) => {
    const fw = new THREE.Mesh(frontTireGeo, tTireMat);
    fw.position.set(wx, 0.36, 0.98);
    tractor.add(fw);
  });

  tractor.add(tChassis, tHood, tExhaust, tSeat, tWheelSteer);
  group.add(tractor);
  addDecalShadow(26.2, -19.5, 2.4, 3.4);

  // =========================================================================
  // 2. MYSTERIOUS CROP CIRCLE / EM LANDING RING (East Field: x = 45, z = -6)
  // =========================================================================
  const cropTex = createCropCircleTexture();
  const cropMat = new THREE.MeshStandardMaterial({
    map: cropTex,
    transparent: true,
    opacity: 0.92,
    roughness: 0.7,
    emissive: 0x3ef0d4,
    emissiveMap: cropTex,
    emissiveIntensity: 0.48,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const cropCircle = new THREE.Mesh(new THREE.CircleGeometry(6.8, 44), cropMat);
  cropCircle.rotation.x = -Math.PI / 2;
  cropCircle.position.set(45, 0.032, -6);
  group.add(cropCircle);

  // Floating EM dust motes gently rising out of the crop circle grooves
  const emoteCount = 24;
  const emotePos = new Float32Array(emoteCount * 3);
  for (let i = 0; i < emoteCount; i++) {
    const ang = (i / emoteCount) * Math.PI * 2;
    const rad = 1.6 + (i % 4) * 1.4;
    emotePos[i * 3] = 45 + Math.cos(ang) * rad;
    emotePos[i * 3 + 1] = 0.25 + (i % 5) * 0.35;
    emotePos[i * 3 + 2] = -6 + Math.sin(ang) * rad;
  }
  const emoteGeo = new THREE.BufferGeometry();
  emoteGeo.setAttribute('position', new THREE.BufferAttribute(emotePos, 3));
  const emoteUniforms = { uTime: { value: 0 } };
  const emoteMat = new THREE.ShaderMaterial({
    uniforms: emoteUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vFade;
      void main() {
        vec3 p = position;
        float cyc = fract(uTime * 0.22 + (p.x + p.z) * 0.13);
        p.y = 0.12 + cyc * 2.1;
        p.x += sin(uTime * 0.9 + p.z) * 0.25;
        p.z += cos(uTime * 0.8 + p.x) * 0.25;
        vFade = sin(cyc * 3.14159);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(32.0 / max(1.0, -mv.z), 2.5, 9.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d) * vFade * 0.72;
        if (a <= 0.01) discard;
        gl_FragColor = vec4(0.42, 0.96, 0.88, a);
      }
    `,
  });
  const emotePoints = new THREE.Points(emoteGeo, emoteMat);
  emotePoints.frustumCulled = false;
  group.add(emotePoints);

  // =========================================================================
  // 3. SIGNAL RIDGE RADIO RELAY TOWER & SHED (West Hill: x = -34, z = -18)
  // =========================================================================
  const relayGroup = new THREE.Group();
  relayGroup.position.set(-34, 0, -18);

  const shedBody = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 3.4), concreteMat);
  shedBody.position.set(0, 1.4, 0);
  shedBody.receiveShadow = true;
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.22, 3.7), rustyMetalMat);
  shedRoof.position.set(0, 2.88, 0);
  const shedDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 1.05), darkMetalMat);
  shedDoor.position.set(1.9, 1.05, 0);
  const restrictSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.65, 0.65),
    new THREE.MeshStandardMaterial({ map: createRoadSignTexture(2), roughness: 0.65 })
  );
  restrictSign.position.set(1.92, 1.7, 1.05);
  restrictSign.rotation.y = Math.PI / 2;

  // Outdoor control console next to relay shed door
  const relayConsole = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.25, 0.72), darkMetalMat);
  relayConsole.position.set(2.2, 0.625, -1.0);
  const relayLedMat = new THREE.MeshStandardMaterial({
    color: 0x39ff88,
    emissive: 0x2fd675,
    emissiveIntensity: 1.2,
  });
  const relayScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.22), relayLedMat);
  relayScreen.position.set(2.46, 0.98, -1.0);
  relayScreen.rotation.y = Math.PI / 2;

  relayGroup.add(shedBody, shedRoof, shedDoor, restrictSign, relayConsole, relayScreen);

  // 22m Steel Lattice Tower beside shed (-2.8, 0, 0 -> world x=-36.8, z=-18)
  const tower = new THREE.Group();
  tower.position.set(-2.8, 0, 0);
  const strutMat = new THREE.MeshStandardMaterial({ color: 0x6c7075, metalness: 0.78, roughness: 0.42 });

  const legs = [
    [-1.1, -1.1, -0.25, -0.25],
    [1.1, -1.1, 0.25, -0.25],
    [-1.1, 1.1, -0.25, 0.25],
    [1.1, 1.1, 0.25, 0.25],
  ];
  legs.forEach(([bx, bz, tx, tz]) => {
    const legCurve = new THREE.LineCurve3(new THREE.Vector3(bx, 0, bz), new THREE.Vector3(tx, 21.8, tz));
    tower.add(new THREE.Mesh(new THREE.TubeGeometry(legCurve, 2, 0.055, 6, false), strutMat));
  });

  for (let h = 2.5; h <= 20; h += 3.5) {
    const u = h / 21.8;
    const half = THREE.MathUtils.lerp(1.1, 0.25, u);
    const ring = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.06, half * 2), strutMat);
    ring.position.y = h;
    ring.material = new THREE.MeshStandardMaterial({ color: 0x5c6066, wireframe: true });
    tower.add(ring);
  }

  // Microwave dish + lightning rod + blinking red FAA aviation warning beacon at 22.3m
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 16, 10, 0, Math.PI * 2, 0, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.4, roughness: 0.45, side: THREE.DoubleSide })
  );
  dish.rotation.z = -Math.PI * 0.42;
  dish.position.set(0.35, 16.5, 0);
  const topMast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 1.6, 6), strutMat);
  topMast.position.set(0, 22.2, 0);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff2b22,
    emissive: 0xff2418,
    emissiveIntensity: 3.5,
  });
  const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), beaconMat);
  beaconMesh.position.set(0, 23.0, 0);
  const beaconHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: redGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 })
  );
  beaconHalo.position.set(0, 23.0, 0);
  beaconHalo.scale.set(2.4, 2.4, 1);

  tower.add(dish, topMast, beaconMesh, beaconHalo);
  relayGroup.add(tower);
  group.add(relayGroup);
  addDecalShadow(-34, -18, 4.6, 4.2);

  let relayBoosted = false;

  // =========================================================================
  // 4. BACK SERVICE YARD: DUMPSTER, PROPANE CAGE, TOOL SHED & PICKUP TRUCK
  // =========================================================================
  // Commercial Green Dumpster behind station (-17.4, 0, 3.6)
  const dumpster = new THREE.Group();
  dumpster.position.set(-17.4, 0, 3.6);
  const dBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 1.18, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x263827, roughness: 0.78, metalness: 0.25 })
  );
  dBody.position.y = 0.65;
  dBody.receiveShadow = true;
  const dLid = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 2.24), darkMetalMat);
  dLid.position.set(0, 1.28, 0);
  dLid.rotation.z = -0.06;
  dumpster.add(dBody, dLid);
  group.add(dumpster);
  addDecalShadow(-17.4, 3.6, 2.0, 2.6);

  // Propane Tank Storage Rack behind building (-16.2, 0, -4.5)
  const propaneRack = new THREE.Group();
  propaneRack.position.set(-16.2, 0, -4.5);
  const cageFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.45, 2.15),
    new THREE.MeshStandardMaterial({ color: 0x5c6064, wireframe: true })
  );
  cageFrame.position.y = 0.725;
  propaneRack.add(cageFrame);
  const tankGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.56, 12);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xd4d2c8, roughness: 0.45, metalness: 0.35 });
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const tank = new THREE.Mesh(tankGeo, tankMat);
      tank.position.set(-0.2 + row * 0.4, 0.3 + (row % 2) * 0.0, -0.65 + col * 0.65);
      propaneRack.add(tank);
    }
  }
  group.add(propaneRack);
  addDecalShadow(-16.2, -4.5, 1.3, 2.4);

  // Corrugated Tool Shed (-23.5, 0, -3.0)
  const toolShed = new THREE.Group();
  toolShed.position.set(-23.5, 0, -3.0);
  const tsBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 3.6), rustyMetalMat);
  tsBody.position.y = 1.2;
  const tsRoof = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.14, 3.85), darkMetalMat);
  tsRoof.position.y = 2.46;
  tsRoof.rotation.z = -0.09;
  const tsDoor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.95, 1.1), darkMetalMat);
  tsDoor.position.set(1.6, 0.98, 0);
  toolShed.add(tsBody, tsRoof, tsDoor);
  group.add(toolShed);
  addDecalShadow(-23.5, -3.0, 3.6, 4.0);

  // Abandoned Pickup Truck behind yard (-23.5, 0, 12.5)
  const pickup = new THREE.Group();
  pickup.position.set(-23.5, 0, 12.5);
  pickup.rotation.y = -0.28;
  const pPaint = new THREE.MeshStandardMaterial({ color: 0x263442, roughness: 0.62, metalness: 0.38 });
  const pCab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 1.85), pPaint);
  pCab.position.set(0, 1.05, 0.55);
  const pHood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 1.15), pPaint);
  pHood.position.set(0, 0.78, 2.02);
  const pBedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 2.1), darkMetalMat);
  pBedFloor.position.set(0, 0.65, -1.4);
  const pBedSideL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 2.1), pPaint);
  pBedSideL.position.set(-0.88, 0.92, -1.4);
  const pBedSideR = pBedSideL.clone();
  pBedSideR.position.x = 0.88;
  const pBedTail = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.48, 0.1), pPaint);
  pBedTail.position.set(0, 0.92, -2.42);
  const pGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 0.52),
    new THREE.MeshPhysicalMaterial({ color: 0x8ea2b0, transparent: true, opacity: 0.35, roughness: 0.25, side: THREE.DoubleSide })
  );
  pGlass.position.set(0, 1.38, 1.48);
  pGlass.rotation.x = -0.35;
  const pToolbox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 0.48), rustyMetalMat);
  pToolbox.position.set(0, 0.9, -0.75);
  const pTailLens = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.22, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x701410, emissive: 0x550806, emissiveIntensity: 0.8 })
  );
  pTailLens.position.set(0.84, 0.88, -2.47);
  const pWheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.22, 18);
  pWheelGeo.rotateZ(Math.PI / 2);
  [
    [-0.94, 0.36, 1.72],
    [0.94, 0.36, 1.72],
    [-0.94, 0.36, -1.45],
    [0.94, 0.36, -1.45],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(pWheelGeo, tTireMat);
    w.position.set(wx, wy, wz);
    pickup.add(w);
  });
  pickup.add(pCab, pHood, pBedFloor, pBedSideL, pBedSideR, pBedTail, pGlass, pToolbox, pTailLens);
  group.add(pickup);
  addDecalShadow(-23.5, 12.5, 2.5, 5.2);

  // =========================================================================
  // 5. NORTH HIGHWAY GUARDRAILS, ROAD SIGNS, DELINEATORS & SHERIFF UNIT 4412
  // =========================================================================
  // Metal Highway Guardrail along East edge (x = 11.45, z = -24 to -86)
  const railMat = new THREE.MeshStandardMaterial({ color: 0x70757a, metalness: 0.72, roughness: 0.45 });
  const guardBeam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 62), railMat);
  guardBeam.position.set(11.4, 0.62, -55);
  group.add(guardBeam);

  const gpGeo = new THREE.BoxGeometry(0.1, 0.78, 0.1);
  const gpCount = 24;
  const gpInst = new THREE.InstancedMesh(gpGeo, darkMetalMat, gpCount);
  const gpDummy = new THREE.Object3D();
  for (let i = 0; i < gpCount; i++) {
    gpDummy.position.set(11.48, 0.39, -24 - i * 2.65);
    gpDummy.updateMatrix();
    gpInst.setMatrixAt(i, gpDummy.matrix);
  }
  group.add(gpInst);

  // Roadside Reflector Delineator Posts along highway edges
  const reflPostGeo = new THREE.BoxGeometry(0.06, 0.85, 0.04);
  const reflStickGeo = new THREE.BoxGeometry(0.065, 0.14, 0.045);
  const reflMat = new THREE.MeshStandardMaterial({ color: 0xe68822, emissive: 0xff6218, emissiveIntensity: 0.75 });
  for (let z = -16; z >= -96; z -= 16) {
    const p = new THREE.Mesh(reflPostGeo, darkMetalMat);
    p.position.set(3.48, 0.425, z);
    const tip = new THREE.Mesh(reflStickGeo, reflMat);
    tip.position.set(3.48, 0.75, z);
    group.add(p, tip);
  }

  // 3 Weathered Roadside Traffic Signs
  const signDefs = [
    { x: 11.8, z: -20, variant: 0, ry: -0.15 },
    { x: 11.8, z: -40, variant: 1, ry: -0.15 },
    { x: 2.8, z: 22, variant: 1, ry: 0.18 },
  ];
  signDefs.forEach((sd) => {
    const sg = new THREE.Group();
    sg.position.set(sd.x, 0, sd.z);
    sg.rotation.y = sd.ry;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 8), darkMetalMat);
    pole.position.y = 1.175;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.75),
      new THREE.MeshStandardMaterial({ map: createRoadSignTexture(sd.variant), roughness: 0.65, side: THREE.DoubleSide })
    );
    plate.position.set(0, 2.05, 0.04);
    sg.add(pole, plate);
    group.add(sg);
  });

  // Sheriff Patrol Cruiser "UNIT 4412" parked along North Highway (x = 9.3, z = -48)
  const cruiser = new THREE.Group();
  cruiser.position.set(9.3, 0, -48);
  cruiser.rotation.y = -0.08;

  const pBlackMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.35, metalness: 0.55 });
  const pWhiteMat = new THREE.MeshStandardMaterial({ color: 0xcfd3d6, roughness: 0.4, metalness: 0.3 });
  const cLowerFront = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.56, 1.3), pBlackMat);
  cLowerFront.position.set(0, 0.6, 1.5);
  const cLowerMid = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.56, 1.85), pWhiteMat);
  cLowerMid.position.set(0, 0.6, -0.08);
  const cLowerRear = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.56, 1.25), pBlackMat);
  cLowerRear.position.set(0, 0.6, -1.62);
  const cRoof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 1.92), pWhiteMat);
  cRoof.position.set(0, 1.42, -0.18);
  const cGreenhouse = new THREE.Mesh(
    new THREE.BoxGeometry(1.54, 0.46, 1.85),
    new THREE.MeshPhysicalMaterial({ color: 0x9eb2be, transparent: true, opacity: 0.34, roughness: 0.1, side: THREE.DoubleSide })
  );
  cGreenhouse.position.set(0, 1.15, -0.18);
  const pushBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 0.12), darkMetalMat);
  pushBar.position.set(0, 0.62, 2.2);

  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 0.2), darkMetalMat);
  cSeat.position.set(0, 0.98, -0.2);

  // Roof lightbar with alternating red/blue lenses + 1 point light
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.28), darkMetalMat);
  barBase.position.set(0, 1.51, -0.12);
  const redLensMat = new THREE.MeshStandardMaterial({ color: 0xff2b22, emissive: 0xff1e18, emissiveIntensity: 3.5 });
  const blueLensMat = new THREE.MeshStandardMaterial({ color: 0x2a85ff, emissive: 0x1e75ff, emissiveIntensity: 3.5 });
  const redLens = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.24), redLensMat);
  redLens.position.set(-0.34, 1.56, -0.12);
  const blueLens = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.24), blueLensMat);
  blueLens.position.set(0.34, 1.56, -0.12);

  const redHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: redGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.65 })
  );
  redHalo.position.set(-0.36, 1.64, -0.12);
  redHalo.scale.set(1.5, 1.5, 1);

  const blueHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: blueGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.65 })
  );
  blueHalo.position.set(0.36, 1.64, -0.12);
  blueHalo.scale.set(1.5, 1.5, 1);

  const policeLight = new THREE.PointLight(0xff2838, 7.5, 14, 1.7);
  policeLight.position.set(0, 1.85, -0.12);

  [
    [-0.92, 0.34, 1.38],
    [0.92, 0.34, 1.38],
    [-0.92, 0.34, -1.36],
    [0.92, 0.34, -1.36],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(pWheelGeo, tTireMat);
    w.position.set(wx, wy, wz);
    cruiser.add(w);
  });

  cruiser.add(
    cLowerFront, cLowerMid, cLowerRear, cRoof, cGreenhouse, pushBar, cSeat,
    barBase, redLens, blueLens, redHalo, blueHalo, policeLight
  );
  group.add(cruiser);
  addDecalShadow(9.3, -48, 2.5, 5.0);

  let policeSirenMode = true; // true = alternating strobe, false = steady hazard amber/low

  function toggleBarnLight() {
    barnLightOn = !barnLightOn;
    barnLight.intensity = barnLightOn ? 9 : 0;
    barnBulbMat.emissiveIntensity = barnLightOn ? 3.0 : 0;
    barnHalo.material.opacity = barnLightOn ? 0.45 : 0;
    return barnLightOn;
  }

  function toggleRelayBoost() {
    relayBoosted = !relayBoosted;
    relayLedMat.emissive.setHex(relayBoosted ? 0x62ffb2 : 0x2fd675);
    relayLedMat.emissiveIntensity = relayBoosted ? 3.2 : 1.2;
    return relayBoosted;
  }

  function togglePoliceSiren() {
    policeSirenMode = !policeSirenMode;
    return policeSirenMode;
  }

  function update(elapsed) {
    emoteUniforms.uTime.value = elapsed;

    // Gentle crop circle glow pulse
    cropMat.emissiveIntensity = 0.42 + Math.sin(elapsed * 2.2) * 0.14;

    // Blinking red radio tower aviation beacon
    const towerPulse = Math.pow(0.5 + 0.5 * Math.sin(elapsed * 2.6 + (relayBoosted ? elapsed * 4.0 : 0)), 3.0);
    beaconMat.emissiveIntensity = (relayBoosted ? 5.0 : 3.5) * towerPulse;
    beaconHalo.material.opacity = 0.15 + towerPulse * 0.78;

    // Alternating red/blue police lightbar on Sheriff UNIT 4412
    if (policeSirenMode) {
      const redPhase = Math.sin(elapsed * 11.5) > 0;
      redLensMat.emissiveIntensity = redPhase ? 4.8 : 0.25;
      blueLensMat.emissiveIntensity = redPhase ? 0.25 : 4.8;
      redHalo.material.opacity = redPhase ? 0.78 : 0.05;
      blueHalo.material.opacity = redPhase ? 0.05 : 0.78;
      policeLight.color.setHex(redPhase ? 0xff2838 : 0x2b7bff);
      policeLight.intensity = 7.5;
    } else {
      redLensMat.emissiveIntensity = 0.9;
      blueLensMat.emissiveIntensity = 0.9;
      redHalo.material.opacity = 0.22;
      blueHalo.material.opacity = 0.22;
      policeLight.color.setHex(0x6688cc);
      policeLight.intensity = 2.0;
    }
  }

  return {
    group,
    update,
    toggleBarnLight,
    isBarnLightOn: () => barnLightOn,
    toggleRelayBoost,
    isRelayBoosted: () => relayBoosted,
    togglePoliceSiren,
    isPoliceSirenOn: () => policeSirenMode,
  };
}
