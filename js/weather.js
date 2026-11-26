import * as THREE from 'three';

/**
 * Light-reactive tapered rain streaks (ShaderMaterial), ground puddle splash pings,
 * and HDR glowing 3D branched lightning bolt.
 */
export function createWeather() {
  const group = new THREE.Group();

  // =========================================================================
  // 1. TAPERED LIGHT-REACTIVE FALLING RAIN STREAKS
  // =========================================================================
  const dropCount = 1800;
  const boxW = 34;
  const boxH = 16;
  const boxD = 34;

  const positions = new Float32Array(dropCount * 6);
  const fracs = new Float32Array(dropCount * 2);
  const speeds = new Float32Array(dropCount);
  const offsets = new Float32Array(dropCount * 3);

  for (let i = 0; i < dropCount; i++) {
    offsets[i * 3] = (Math.random() - 0.5) * boxW;
    offsets[i * 3 + 1] = Math.random() * boxH;
    offsets[i * 3 + 2] = (Math.random() - 0.5) * boxD;
    speeds[i] = 15 + Math.random() * 8;
    fracs[i * 2] = 0.0;     // Bottom head
    fracs[i * 2 + 1] = 1.0; // Top tail
  }

  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  rainGeo.setAttribute('aFrac', new THREE.BufferAttribute(fracs, 1));

  const rainUniforms = {
    uLightning: { value: 0 },
    uUfoGlow: { value: 0 },
    uUfoPos: { value: new THREE.Vector3(16.5, 11.4, -11.5) },
  };

  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: rainUniforms,
    vertexShader: /* glsl */ `
      attribute float aFrac;
      varying float vFrac;
      varying vec3 vWorldPos;
      void main() {
        vFrac = aFrac;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uLightning;
      uniform float uUfoGlow;
      uniform vec3 uUfoPos;
      varying float vFrac;
      varying vec3 vWorldPos;

      void main() {
        // Motion-blur head-to-tail alpha taper
        float taper = mix(0.36, 0.02, vFrac);

        // React to nearby warm streetlights along x ~ 5.2, cool canopy (-3.5, -2.5), lightning, and UFO beam
        float streetGlow = exp(-pow((vWorldPos.x - 5.2) / 5.5, 2.0)) * 0.45;
        float canopyDist = length(vWorldPos.xz - vec2(-3.2, -2.6));
        float canopyGlow = exp(-canopyDist * 0.14) * 0.55;
        float ufoDist = length(vWorldPos.xz - uUfoPos.xz);
        float ufoGlow = exp(-ufoDist * 0.18) * uUfoGlow * 0.65;

        vec3 col = vec3(0.66, 0.72, 0.76);
        col += vec3(0.45, 0.28, 0.12) * streetGlow;
        col += vec3(0.24, 0.34, 0.42) * canopyGlow;
        col += vec3(0.28, 0.65, 0.85) * ufoGlow;
        col += vec3(0.45, 0.55, 0.72) * uLightning;

        float alpha = taper * (0.48 + streetGlow * 0.45 + canopyGlow * 0.4 + ufoGlow * 0.55 + uLightning * 0.6);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
      }
    `,
  });

  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  group.add(rainLines);

  // =========================================================================
  // 2. GROUND PUDDLE RAIN SPLASH PINGS
  // =========================================================================
  const splashCount = 180;
  const splashPos = new Float32Array(splashCount * 3);
  const splashPhase = new Float32Array(splashCount);
  const splashOffsets = new Float32Array(splashCount * 2);

  for (let i = 0; i < splashCount; i++) {
    splashOffsets[i * 2] = (Math.random() - 0.5) * 26;
    splashOffsets[i * 2 + 1] = (Math.random() - 0.5) * 26;
    splashPhase[i] = Math.random();
  }

  const splashGeo = new THREE.BufferGeometry();
  splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
  splashGeo.setAttribute('aPhase', new THREE.BufferAttribute(splashPhase, 1));

  const splashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      varying float vPhase;
      void main() {
        vPhase = aPhase;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((10.0 + aPhase * 16.0) / max(1.0, -mv.z * 0.35), 2.0, 12.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vPhase;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        float ring = smoothstep(0.18, 0.0, abs(d - (0.35 + vPhase * 0.55)));
        float alpha = ring * (1.0 - vPhase) * 0.32;
        gl_FragColor = vec4(0.76, 0.82, 0.86, alpha);
      }
    `,
  });
  const splashes = new THREE.Points(splashGeo, splashMat);
  splashes.frustumCulled = false;
  group.add(splashes);

  // =========================================================================
  // 3. HDR GLOWING 3D BRANCHED LIGHTNING BOLT + SKY FLASH LIGHT
  // =========================================================================
  const boltGroup = new THREE.Group();
  const boltMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 2.9, 4.2),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const upAxis = new THREE.Vector3(0, 1, 0);
  function addBoltSegment(a, b, radius) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.01) return;
    const geo = new THREE.CylinderGeometry(radius * 0.72, radius, len, 5, 1);
    const mesh = new THREE.Mesh(geo, boltMat);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(upAxis, dir.normalize());
    boltGroup.add(mesh);
  }

  function buildBoltBranch(start, end, segments, jitter, radius, depth) {
    const pts = [start.clone()];
    for (let i = 1; i < segments; i++) {
      const f = i / segments;
      const p = new THREE.Vector3().lerpVectors(start, end, f);
      p.x += (Math.sin(i * 4.7 + depth * 3.1) * 0.5 + (Math.random() - 0.5)) * jitter;
      p.z += (Math.random() - 0.5) * jitter * 0.5;
      pts.push(p);
    }
    pts.push(end.clone());

    for (let i = 0; i < pts.length - 1; i++) {
      addBoltSegment(pts[i], pts[i + 1], radius * (1 - (i / pts.length) * 0.4));
      if (depth > 0 && i > 1 && i < pts.length - 2 && (i % 2 === 0 || Math.random() < 0.45)) {
        const subEnd = pts[i].clone().add(
          new THREE.Vector3((i % 2 === 0 ? 1 : -1) * (3 + Math.random() * 5), -(4 + Math.random() * 6), (Math.random() - 0.5) * 3)
        );
        buildBoltBranch(pts[i], subEnd, 5, jitter * 0.55, radius * 0.55, depth - 1);
      }
    }
  }

  buildBoltBranch(new THREE.Vector3(24, 30, -44), new THREE.Vector3(20, 4.5, -44), 12, 2.8, 0.16, 2);
  boltGroup.visible = false;
  group.add(boltGroup);

  const lightningLight = new THREE.DirectionalLight(0xbcd6ff, 0);
  lightningLight.position.set(20, 30, -44);
  group.add(lightningLight);

  let manualFlashStart = -10;

  function triggerManualLightning(currentElapsed) {
    manualFlashStart = currentElapsed;
  }

  function computeStrikeEnvelope(localT) {
    if (localT < 0 || localT > 0.85) return 0;
    const p1 = Math.exp(-Math.pow((localT - 0.08) / 0.045, 2));
    const p2 = 0.88 * Math.exp(-Math.pow((localT - 0.24) / 0.055, 2));
    const p3 = 0.48 * Math.exp(-Math.pow((localT - 0.42) / 0.1, 2));
    return Math.min(1, p1 + p2 + p3);
  }

  function update(t, elapsed, dt, cameraPos, skyUniforms) {
    const arr = rainGeo.attributes.position.array;
    const windX = -1.3;
    for (let i = 0; i < dropCount; i++) {
      offsets[i * 3 + 1] -= speeds[i] * dt;
      offsets[i * 3] += windX * dt;

      if (offsets[i * 3 + 1] < 0) {
        offsets[i * 3 + 1] += boxH;
        offsets[i * 3] = (Math.random() - 0.5) * boxW;
        offsets[i * 3 + 2] = (Math.random() - 0.5) * boxD;
      }

      const x = cameraPos.x + offsets[i * 3];
      const y = offsets[i * 3 + 1];
      const z = cameraPos.z + offsets[i * 3 + 2];

      arr[i * 6] = x;
      arr[i * 6 + 1] = y;
      arr[i * 6 + 2] = z;
      arr[i * 6 + 3] = x - 0.04;
      arr[i * 6 + 4] = y + 0.38;
      arr[i * 6 + 5] = z;
    }
    rainGeo.attributes.position.needsUpdate = true;

    // Update puddle splash pings around camera
    const sPos = splashGeo.attributes.position.array;
    const sPh = splashGeo.attributes.aPhase.array;
    for (let i = 0; i < splashCount; i++) {
      sPh[i] += dt * 2.4;
      if (sPh[i] >= 1.0) {
        sPh[i] -= 1.0;
        splashOffsets[i * 2] = (Math.random() - 0.5) * 26;
        splashOffsets[i * 2 + 1] = (Math.random() - 0.5) * 26;
      }
      sPos[i * 3] = cameraPos.x + splashOffsets[i * 2];
      sPos[i * 3 + 1] = 0.03;
      sPos[i * 3 + 2] = cameraPos.z + splashOffsets[i * 2 + 1];
    }
    splashGeo.attributes.position.needsUpdate = true;
    splashGeo.attributes.aPhase.needsUpdate = true;

    const timelineEnv = computeStrikeEnvelope(t - 41.7);
    const manualEnv = computeStrikeEnvelope(elapsed - manualFlashStart);
    const flash = Math.max(timelineEnv, manualEnv);

    boltGroup.visible = flash > 0.05;
    boltMat.opacity = flash;
    lightningLight.intensity = flash * 5.2;

    rainUniforms.uLightning.value = flash;
    if (skyUniforms) {
      skyUniforms.uLightning.value = flash * 0.65;
      rainUniforms.uUfoGlow.value = skyUniforms.uUfoGlow.value;
      rainUniforms.uUfoPos.value.copy(skyUniforms.uUfoPos.value);
    }

    return flash;
  }

  return { group, update, triggerManualLightning };
}
