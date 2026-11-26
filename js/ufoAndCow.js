import * as THREE from 'three';
import { createCowHideTexture, createGlowSpriteTexture } from './textures.js';

/**
 * Organic articulated Holstein black-and-white cow standing in the pasture.
 */
function createHolsteinCow(pos = new THREE.Vector3(16.5, 0, -11.5), rotY = -0.85) {
  const cow = new THREE.Group();
  const hideTex = createCowHideTexture();
  const bodyMat = new THREE.MeshStandardMaterial({ map: hideTex, roughness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x191816, roughness: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.1, metalness: 0.2 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xc99c92, roughness: 0.65 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xc8bc9c, roughness: 0.52 });

  // High-res sculpted organic barrel torso + chest & haunches
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 0.98, 16, 28), bodyMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(0.96, 1.0, 1.02);
  torso.position.set(0, 1.14, 0);
  torso.castShadow = true;
  cow.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), bodyMat);
  chest.scale.set(0.92, 1.02, 0.95);
  chest.position.set(0, 1.1, 0.56);
  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.43, 24, 18), bodyMat);
  haunch.scale.set(0.95, 1.02, 0.95);
  haunch.position.set(0, 1.15, -0.56);
  cow.add(chest, haunch);

  const udder = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), snoutMat);
  udder.position.set(0, 0.72, -0.44);
  cow.add(udder);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.24, 0.78);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.6, 20), bodyMat);
  neck.position.set(0, 0.16, 0.22);
  neck.rotation.x = 0.62;
  neckPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 18), bodyMat);
  head.scale.set(0.9, 0.95, 1.25);
  head.position.set(0, 0.3, 0.5);
  neckPivot.add(head);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14), snoutMat);
  snout.scale.set(1.05, 0.78, 0.92);
  snout.position.set(0, 0.19, 0.76);
  neckPivot.add(snout);

  [-0.17, 0.17].forEach((ex) => {
    const sign = ex > 0 ? 1 : -1;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), eyeMat);
    eye.position.set(ex * 0.95, 0.36, 0.62);
    neckPivot.add(eye);

    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), darkMat);
    nostril.position.set(ex * 0.35, 0.2, 0.91);
    neckPivot.add(nostril);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 12), darkMat);
    ear.position.set(ex * 1.4, 0.38, 0.42);
    ear.rotation.z = -sign * 1.35;
    neckPivot.add(ear);

    // Curved organic horn via TubeGeometry
    const hornCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ex * 0.68, 0.46, 0.42),
      new THREE.Vector3(ex * 1.15, 0.56, 0.44),
      new THREE.Vector3(ex * 1.05, 0.66, 0.52)
    );
    const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 10, 0.024, 8, false), hornMat);
    neckPivot.add(horn);
  });
  cow.add(neckPivot);

  // High-res tapered organic legs with knee joints & hooves
  const legs = [];
  const legGeo = new THREE.CylinderGeometry(0.095, 0.062, 0.76, 16);
  legGeo.translate(0, -0.38, 0);
  const jointGeo = new THREE.SphereGeometry(0.074, 12, 10);
  const hoofGeo = new THREE.CylinderGeometry(0.068, 0.08, 0.1, 16);
  [
    [-0.25, 0.82, 0.62],
    [0.25, 0.82, 0.62],
    [-0.26, 0.82, -0.62],
    [0.26, 0.82, -0.62],
  ].forEach(([lx, ly, lz]) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, ly, lz);
    const legMesh = new THREE.Mesh(legGeo, bodyMat);
    legMesh.castShadow = true;
    const joint = new THREE.Mesh(jointGeo, bodyMat);
    joint.position.set(0, -0.38, 0);
    const hoof = new THREE.Mesh(hoofGeo, darkMat);
    hoof.position.set(0, -0.76, 0);
    legPivot.add(legMesh, joint, hoof);
    cow.add(legPivot);
    legs.push(legPivot);
  });

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.35, -0.94);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.018, 0.7, 10), darkMat);
  tail.position.set(0, -0.32, -0.05);
  tail.rotation.x = 0.22;
  const tailTuft = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), darkMat);
  tailTuft.scale.set(0.8, 1.4, 0.8);
  tailTuft.position.set(0, -0.68, -0.12);
  tailPivot.add(tail, tailTuft);
  cow.add(tailPivot);

  const basePos = pos.clone();
  cow.position.copy(basePos);
  cow.rotation.y = rotY;

  return { cow, basePos, rotY, neckPivot, legs, tailPivot };
}

/**
 * High-detail Metallic UFO Flying Saucer with viewport cupola, radial ribs, rim lights,
 * central iris, tractor beam, and glowing cyan plasma trails.
 */
function createUfoVessel() {
  const ufo = new THREE.Group();
  const glowTex = createGlowSpriteTexture('rgba(220, 248, 255, 0.95)', 'rgba(90, 200, 255, 0.35)');

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x454b54,
    metalness: 0.94,
    roughness: 0.18,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e24,
    metalness: 0.88,
    roughness: 0.3,
  });

  // High-res 96-segment beveled saucer profile
  const pts = [
    new THREE.Vector2(0.01, -0.46),
    new THREE.Vector2(1.45, -0.44),
    new THREE.Vector2(2.65, -0.34),
    new THREE.Vector2(3.85, -0.2),
    new THREE.Vector2(4.68, -0.02),
    new THREE.Vector2(4.58, 0.14),
    new THREE.Vector2(3.4, 0.32),
    new THREE.Vector2(2.55, 0.45),
    new THREE.Vector2(2.15, 0.62),
    new THREE.Vector2(1.65, 0.86),
    new THREE.Vector2(0.92, 1.14),
    new THREE.Vector2(0.01, 1.25),
  ];
  const hullGeo = new THREE.LatheGeometry(pts, 96);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  ufo.add(hull);

  // Concentric metallic collar rings & beveled cupola ridge
  [
    [2.56, 0.07, 0.46],
    [3.65, 0.05, 0.28],
    [1.92, 0.06, 0.72],
    [1.55, 0.05, -0.44],
  ].forEach(([r, tube, y]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 14, 72), darkTrimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    ufo.add(ring);
  });

  // Upper cupola glowing cockpit viewports (12 recessed windows)
  const portMat = new THREE.MeshBasicMaterial({ color: 0xbef2ff });
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), portMat);
    win.position.set(Math.cos(ang) * 1.95, 0.66, Math.sin(ang) * 1.95);
    win.rotation.y = -ang + Math.PI / 2;
    win.rotation.x = -0.42;
    ufo.add(win);
  }

  // 12 Sculpted radial underside structural ribs
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.14), darkTrimMat);
    rib.position.set(Math.cos(ang) * 2.95, -0.28, Math.sin(ang) * 2.95);
    rib.rotation.y = -ang;
    rib.rotation.z = 0.09;
    ufo.add(rib);
  }

  // Detailed counter-rotating central underside emitter iris
  const irisGroup = new THREE.Group();
  irisGroup.position.y = -0.47;
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xcff8ff,
    side: THREE.DoubleSide,
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.48, 64), ringMat);
  innerRing.rotation.x = Math.PI / 2;

  const irisRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.85, 64),
    new THREE.MeshBasicMaterial({ color: 0x7ae2ff, side: THREE.DoubleSide })
  );
  irisRing.rotation.x = Math.PI / 2;
  // Energy vane notches on rotating inner iris
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const vane = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.03, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xbff6ff })
    );
    vane.position.set(Math.cos(a) * 0.96, 0, Math.sin(a) * 0.96);
    vane.rotation.y = -a;
    irisGroup.add(vane);
  }
  irisGroup.add(innerRing, irisRing);
  ufo.add(irisGroup);

  const innerCore = new THREE.Mesh(
    new THREE.CircleGeometry(1.14, 64),
    new THREE.MeshBasicMaterial({ color: 0x9deeff, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  );
  innerCore.rotation.x = Math.PI / 2;
  innerCore.position.y = -0.45;
  ufo.add(innerCore);

  const rimLightsGroup = new THREE.Group();
  const rimBulbGeo = new THREE.SphereGeometry(0.11, 14, 10);
  const rimBezelGeo = new THREE.TorusGeometry(0.135, 0.032, 8, 18);
  rimBezelGeo.rotateX(Math.PI / 2);
  const rimBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc });
  const rimSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffe4b8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.72,
  });

  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const rx = Math.cos(ang) * 4.25;
    const rz = Math.sin(ang) * 4.25;
    const bulb = new THREE.Mesh(rimBulbGeo, rimBulbMat);
    bulb.position.set(rx, 0.05, rz);
    const bezel = new THREE.Mesh(rimBezelGeo, darkTrimMat);
    bezel.position.set(rx, 0.05, rz);
    rimLightsGroup.add(bulb, bezel);

    const sp = new THREE.Sprite(rimSpriteMat);
    sp.position.set(rx, 0.05, rz);
    sp.scale.set(0.85, 0.85, 1);
    rimLightsGroup.add(sp);

    if (i % 2 === 0) {
      const vent = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.06, 0.16),
        new THREE.MeshBasicMaterial({ color: 0xbfe9ff })
      );
      vent.position.set(Math.cos(ang) * 2.55, -0.34, Math.sin(ang) * 2.55);
      vent.rotation.y = -ang;
      rimLightsGroup.add(vent);
    }
  }
  ufo.add(rimLightsGroup);

  const hullLight = new THREE.PointLight(0xa6e8ff, 12, 26, 1.5);
  hullLight.position.set(0, -0.8, 0);
  ufo.add(hullLight);

  // Dual-Layer Volumetric Tractor Beam (outer helical plasma cone + bright inner core beam)
  const beamUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };
  const beamGeo = new THREE.CylinderGeometry(1.32, 3.65, 11.8, 48, 1, true);
  beamGeo.translate(0, -6.3, 0);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: beamUniforms,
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
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;

      void main() {
        vec3 n = normalize(vNormalV);
        vec3 v = normalize(vViewPos);
        float edgeFade = pow(abs(dot(n, v)), 1.45);

        // Seamless periodic helical plasma bands around circumference (zero UV seam)
        float theta = vUv.x * 6.2831853;
        float helix1 = 0.5 + 0.5 * sin(theta * 4.0 + vUv.y * 7.0 - uTime * 3.4);
        float helix2 = 0.5 + 0.5 * sin(theta * 7.0 - vUv.y * 11.0 - uTime * 4.8);
        float wisps = 0.52 + 0.32 * helix1 + 0.16 * helix2;

        float vertFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.72, vUv.y) * 0.65
                       + smoothstep(0.0, 0.95, vUv.y) * 0.52;

        float alpha = edgeFade * wisps * vertFade * uIntensity * 0.56;
        vec3 col = mix(vec3(0.36, 0.85, 0.98), vec3(0.90, 0.98, 1.0), vUv.y);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.visible = false;
  ufo.add(beamMesh);

  // Inner concentrated energy core beam
  const coreBeamGeo = new THREE.CylinderGeometry(0.68, 1.82, 11.8, 36, 1, true);
  coreBeamGeo.translate(0, -6.3, 0);
  const coreBeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: beamUniforms,
    vertexShader: beamMat.vertexShader,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        float edgeFade = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.9);
        float pulse = 0.78 + 0.22 * sin(vUv.y * 12.0 - uTime * 6.0);
        float vertFade = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.82, vUv.y) * 0.45 + vUv.y * 0.55;
        gl_FragColor = vec4(vec3(0.75, 0.96, 1.0), edgeFade * pulse * vertFade * uIntensity * 0.48);
      }
    `,
  });
  const coreBeamMesh = new THREE.Mesh(coreBeamGeo, coreBeamMat);
  coreBeamMesh.visible = false;
  ufo.add(coreBeamMesh);

  const beamSpot = new THREE.SpotLight(0xb5f3ff, 0, 22, 0.45, 0.75, 1.2);
  beamSpot.position.set(0, -0.5, 0);
  const beamTarget = new THREE.Object3D();
  beamTarget.position.set(0, -12, 0);
  ufo.add(beamSpot, beamTarget);
  beamSpot.target = beamTarget;

  const moteCount = 120;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    moteSeeds[i] = Math.random();
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.random() * 2.4;
    motePos[i * 3] = Math.cos(ang) * rad;
    motePos[i * 3 + 1] = -Math.random() * 11.0;
    motePos[i * 3 + 2] = Math.sin(ang) * rad;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xc8f7ff,
    size: 0.28,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.visible = false;
  ufo.add(motes);

  return {
    ufo,
    rimLightsGroup,
    irisGroup,
    beamMesh,
    coreBeamMesh,
    beamUniforms,
    beamSpot,
    motes,
    motePos,
    moteSeeds,
    moteMat,
  };
}

/**
 * Analytical Cyan-Blue Ion/Plasma Ribbon Trails (work identically while playing OR paused/scrubbed).
 */
function createPlasmaTrails() {
  const numStrands = 12;
  const segments = 20;
  const group = new THREE.Group();
  const strands = [];

  for (let s = 0; s < numStrands; s++) {
    // Ribbon strip mesh (2 vertices per segment for visible thickness + smooth alpha taper)
    const vertCount = segments * 2;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 4);
    const indices = [];
    for (let i = 0; i < segments - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    geo.setIndex(indices);

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    group.add(mesh);

    strands.push({
      mesh,
      positions,
      colors,
      angle: (s / numStrands) * Math.PI * 2,
      radius: 3.75 + (s % 3) * 0.36,
      phase: s * 1.15,
      isBright: s % 2 === 0,
    });
  }

  return { group, strands, segments };
}

export function createUfoAndCow() {
  const group = new THREE.Group();
  const glowTex = createGlowSpriteTexture('rgba(205, 250, 255, 1)', 'rgba(85, 200, 255, 0.38)');

  // 1. Distant Cyan Sky Orb (t = 7.2s - 13.5s)
  const orbMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0x9ceeff,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0,
  });
  const skyOrb = new THREE.Sprite(orbMat);
  skyOrb.scale.set(1.6, 1.6, 1);
  group.add(skyOrb);

  // 2. Holstein Cows (Primary abducted cow + companion cow in pasture)
  const cowRig = createHolsteinCow(new THREE.Vector3(16.5, 0, -11.5), -0.85);
  const cowRig2 = createHolsteinCow(new THREE.Vector3(20.2, 0, -4.2), -1.25);
  cowRig2.cow.scale.setScalar(0.95);
  group.add(cowRig.cow, cowRig2.cow);

  // 3. UFO Vessel + Tractor Beam + Motes
  const vessel = createUfoVessel();
  vessel.ufo.visible = false;
  group.add(vessel.ufo);

  // 4. Analytical Cyan Plasma Trails + Ground-Impact Tractor Shockwave Ring
  const trails = createPlasmaTrails();
  group.add(trails.group);

  const impactGeo = new THREE.PlaneGeometry(9.0, 9.0);
  impactGeo.rotateX(-Math.PI / 2);
  const impactMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: vessel.beamUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        if (d > 1.0) discard;
        float coreGlow = exp(-d * d * 4.5) * 0.48;
        float wave1 = smoothstep(0.08, 0.0, abs(d - fract(uTime * 0.9)));
        float wave2 = smoothstep(0.08, 0.0, abs(d - fract(uTime * 0.9 + 0.5)));
        float ring = (wave1 + wave2 * 0.7) * (1.0 - d) * 0.55;
        float alpha = (coreGlow + ring) * uIntensity;
        gl_FragColor = vec4(0.58, 0.94, 1.0, alpha);
      }
    `,
  });
  const impactRing = new THREE.Mesh(impactGeo, impactMat);
  impactRing.position.set(16.5, 0.08, -11.5);
  impactRing.visible = false;
  group.add(impactRing);

  const enterStart = new THREE.Vector3(-22, 16.5, -44);
  const hoverPos = new THREE.Vector3(16.5, 11.4, -11.5);
  const exitEnd = new THREE.Vector3(42, 32, -68);

  /**
   * Pure analytical UFO pose at any time `t` so trails work cleanly when scrubbed/paused.
   */
  function evaluateUfoPose(time, outPos, outQuat) {
    const euler = new THREE.Euler();
    if (time < 51.8) {
      const u = THREE.MathUtils.clamp((time - 45.2) / (51.8 - 45.2), 0, 1);
      const ease = 1 - Math.pow(1 - u, 2.5);
      outPos.lerpVectors(enterStart, hoverPos, ease);
      outPos.y += Math.sin(u * Math.PI) * 1.8;
      outPos.z += Math.sin(u * Math.PI) * 7.5;
      const bank = (1 - ease) * 0.28;
      euler.set(0.12 * (1 - ease), time * 0.3, -bank);
    } else if (time <= 59.5) {
      outPos.copy(hoverPos);
      outPos.y += Math.sin(time * 2.2) * 0.1;
      euler.set(Math.sin(time * 1.4) * 0.03, time * 0.3, Math.cos(time * 1.1) * 0.03);
    } else {
      const u = THREE.MathUtils.clamp((time - 59.5) / (65.2 - 59.5), 0, 1);
      const ease = Math.pow(u, 2.15);
      outPos.lerpVectors(hoverPos, exitEnd, ease);
      euler.set(-0.42 * Math.min(u * 2.2, 1), time * 0.35, -0.35 * Math.min(u * 2, 1));
    }
    outQuat.setFromEuler(euler);
  }

  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpRim = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();

  function updateTrailsAnalytical(t, trailOpacity) {
    if (trailOpacity <= 0.01) {
      trails.group.visible = false;
      return;
    }
    trails.group.visible = true;
    const stepDt = 0.068;

    for (const s of trails.strands) {
      const posArr = s.positions;
      const colArr = s.colors;

      for (let i = 0; i < trails.segments; i++) {
        const sampleT = Math.max(45.2, t - i * stepDt);
        evaluateUfoPose(sampleT, tmpPos, tmpQuat);

        // Slight swirling plasma flutter along the wake
        const flutter = Math.sin(t * 9.0 - i * 0.55 + s.phase) * 0.14 * (i / trails.segments);
        tmpRim.set(
          Math.cos(s.angle) * s.radius,
          0.02 + flutter,
          Math.sin(s.angle) * s.radius
        );
        tmpRim.applyQuaternion(tmpQuat).add(tmpPos);

        // Ribbon width perpendicular to radial vector
        const fade = Math.pow(1 - i / (trails.segments - 1), 1.45) * trailOpacity;
        const halfW = (0.11 + 0.04 * (1 - i / trails.segments)) * (0.4 + 0.6 * fade);
        tmpSide.set(-Math.sin(s.angle), 0.3, Math.cos(s.angle)).normalize().multiplyScalar(halfW);

        posArr[i * 6] = tmpRim.x - tmpSide.x;
        posArr[i * 6 + 1] = tmpRim.y - tmpSide.y;
        posArr[i * 6 + 2] = tmpRim.z - tmpSide.z;

        posArr[i * 6 + 3] = tmpRim.x + tmpSide.x;
        posArr[i * 6 + 4] = tmpRim.y + tmpSide.y;
        posArr[i * 6 + 5] = tmpRim.z + tmpSide.z;

        const r = s.isBright ? 0.55 : 0.25;
        const g = s.isBright ? 0.94 : 0.78;
        const b = 1.0;

        colArr[i * 8] = r;
        colArr[i * 8 + 1] = g;
        colArr[i * 8 + 2] = b;
        colArr[i * 8 + 3] = fade;

        colArr[i * 8 + 4] = r;
        colArr[i * 8 + 5] = g;
        colArr[i * 8 + 6] = b;
        colArr[i * 8 + 7] = fade;
      }

      s.mesh.geometry.attributes.position.needsUpdate = true;
      s.mesh.geometry.attributes.color.needsUpdate = true;
    }
  }

  function update(t, dt, skyUniforms) {
    // A. Sky Orb (t = 7.2s to 13.5s)
    if (t >= 7.2 && t <= 13.5) {
      const u = (t - 7.2) / (13.5 - 7.2);
      skyOrb.visible = true;
      skyOrb.position.set(
        THREE.MathUtils.lerp(-10.5, -2.2, u),
        THREE.MathUtils.lerp(13.2, 11.6, Math.sin(u * Math.PI * 0.7)),
        THREE.MathUtils.lerp(-34, -27, u)
      );
      const fade = Math.sin(u * Math.PI);
      orbMat.opacity = fade * 0.92;
      const sc = 1.2 + Math.sin(t * 7.0) * 0.16;
      skyOrb.scale.set(sc, sc, 1);
    } else {
      skyOrb.visible = false;
      orbMat.opacity = 0;
    }

    // B. UFO Position, Banking & Analytical Trails (t = 45.2s to 65.2s)
    let trailOpacity = 0;
    let beamIntensity = 0;

    if (t >= 45.2 && t <= 65.2) {
      vessel.ufo.visible = true;
      vessel.rimLightsGroup.rotation.y = t * 1.4;
      vessel.irisGroup.rotation.y = -t * 2.2;
      evaluateUfoPose(t, vessel.ufo.position, vessel.ufo.quaternion);

      if (t < 51.8) {
        const u = (t - 45.2) / (51.8 - 45.2);
        trailOpacity = Math.sin(Math.min(u, 0.96) * Math.PI) * 0.85;
      } else if (t <= 59.5) {
        if (t >= 53.3 && t <= 58.9) {
          const bu = (t - 53.3) / (58.9 - 53.3);
          const rampIn = THREE.MathUtils.smoothstep(bu, 0.0, 0.14);
          const rampOut = 1.0 - THREE.MathUtils.smoothstep(bu, 0.84, 1.0);
          beamIntensity = rampIn * rampOut;
        }
      } else {
        const u = (t - 59.5) / (65.2 - 59.5);
        trailOpacity = THREE.MathUtils.smoothstep(u, 0.02, 0.18) * (1 - THREE.MathUtils.smoothstep(u, 0.78, 1.0)) * 0.95;
      }

      updateTrailsAnalytical(t, trailOpacity);
    } else {
      vessel.ufo.visible = false;
      trails.group.visible = false;
    }

    vessel.beamUniforms.uTime.value = t;
    vessel.beamUniforms.uIntensity.value = beamIntensity;
    vessel.beamMesh.visible = beamIntensity > 0.01;
    vessel.coreBeamMesh.visible = beamIntensity > 0.01;
    impactRing.visible = beamIntensity > 0.01;
    vessel.beamSpot.intensity = beamIntensity * 85;

    if (beamIntensity > 0.01) {
      vessel.motes.visible = true;
      vessel.moteMat.opacity = beamIntensity * 0.85;
      const arr = vessel.motePos;
      for (let i = 0; i < vessel.moteSeeds.length; i++) {
        let y = arr[i * 3 + 1] + dt * (2.6 + vessel.moteSeeds[i] * 2.5);
        if (y > -0.6) y = -11.2;
        arr[i * 3 + 1] = y;
      }
      vessel.motes.geometry.attributes.position.needsUpdate = true;
    } else {
      vessel.motes.visible = false;
    }

    if (skyUniforms) {
      skyUniforms.uUfoGlow.value = beamIntensity + (vessel.ufo.visible ? 0.15 : 0);
      skyUniforms.uUfoPos.value.copy(vessel.ufo.position);
    }

    // C. Cow Idle & Abduction Levitation (t = 53.6s to 58.6s)
    if (t < 53.6) {
      cowRig.cow.visible = true;
      cowRig.cow.position.copy(cowRig.basePos);
      cowRig.cow.rotation.set(0, -0.85, 0);
      cowRig.cow.scale.set(1, 1, 1);

      cowRig.neckPivot.rotation.x = Math.sin(t * 0.9) * 0.14 + 0.1;
      cowRig.tailPivot.rotation.z = Math.sin(t * 2.5) * 0.15;
      for (const l of cowRig.legs) l.rotation.x = 0;
    } else if (t <= 58.6) {
      cowRig.cow.visible = true;
      const u = (t - 53.6) / (58.6 - 53.6);
      const lift = Math.pow(u, 1.35);

      cowRig.cow.position.set(
        cowRig.basePos.x + Math.sin(t * 3.1) * 0.14 * (1 - u),
        THREE.MathUtils.lerp(0, 10.65, lift),
        cowRig.basePos.z + Math.cos(t * 2.7) * 0.14 * (1 - u)
      );
      cowRig.cow.rotation.set(
        Math.sin(t * 2.0) * 0.16,
        -0.85 + u * 2.4,
        Math.cos(t * 2.4) * 0.14
      );

      cowRig.legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(t * 9.5 + i * 1.7) * 0.35;
      });
      cowRig.neckPivot.rotation.x = -0.25 + Math.sin(t * 5) * 0.12;

      const shrink = 1.0 - THREE.MathUtils.smoothstep(u, 0.85, 1.0);
      cowRig.cow.scale.setScalar(Math.max(0.02, shrink));
    } else {
      cowRig.cow.visible = false;
    }

    // Companion cow grazes calmly, then looks up nervously when UFO arrives
    if (t >= 46.5 && t <= 64.5) {
      cowRig2.neckPivot.rotation.x = THREE.MathUtils.lerp(cowRig2.neckPivot.rotation.x, -0.36, 0.08);
    } else {
      cowRig2.neckPivot.rotation.x = Math.sin(t * 0.75 + 1.8) * 0.14 + 0.14;
    }
    cowRig2.tailPivot.rotation.z = Math.sin(t * 2.1 + 1.1) * 0.14;
  }

  function getBeamState(t) {
    let intensity = 0;
    if (t >= 53.3 && t <= 58.9) {
      const bu = (t - 53.3) / (58.9 - 53.3);
      intensity = THREE.MathUtils.smoothstep(bu, 0.0, 0.14) * (1.0 - THREE.MathUtils.smoothstep(bu, 0.84, 1.0));
    }
    const ufoProximity = (t >= 45.2 && t <= 65.2)
      ? Math.sin(THREE.MathUtils.clamp((t - 45.2) / 20.0, 0, 1) * Math.PI)
      : 0;
    return {
      active: intensity > 0.05,
      intensity,
      ufoProximity,
      center: hoverPos,
      radius: 3.6,
    };
  }

  return { group, update, getBeamState };
}
