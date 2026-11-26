import * as THREE from 'three';
import {
  createConcreteTextures,
  createAsphaltTexture,
  createWoodTexture,
  createSignalRidgeSignTexture,
  createGlowSpriteTexture,
  createFoliageClusterTexture,
  createGrassTuftTexture,
  createPastureGroundTexture,
  createMistTexture,
  createManholeTexture,
  createBarkTexture,
  createRoadPaintTexture,
  createOilStainTexture,
} from './textures.js';

/**
 * Stormy night sky dome with animated FBM clouds and lightning illumination.
 */
function createStormSky() {
  const geo = new THREE.SphereGeometry(220, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uLightning: { value: 0 },
      uLightningPos: { value: new THREE.Vector3(14, 28, -58) },
      uUfoGlow: { value: 0 },
      uUfoPos: { value: new THREE.Vector3(16.5, 11.5, -11.5) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLightning;
      uniform vec3 uLightningPos;
      uniform float uUfoGlow;
      uniform vec3 uUfoPos;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = max(dir.y, 0.015);

        // Project sky dome onto cloud plane for realistic overhead storm depth
        vec2 cloudUV = dir.xz / (elev + 0.14);
        float n1 = fbm(cloudUV * 0.52 + vec2(uTime * 0.012, uTime * 0.007));
        float n2 = fbm(cloudUV * 1.38 - vec2(uTime * 0.019, uTime * 0.004) + n1 * 0.78);
        float n3 = fbm(cloudUV * 2.8 + vec2(uTime * 0.025, -uTime * 0.01) + n2 * 0.5);
        float cloud = smoothstep(0.24, 0.85, n1 * 0.58 + n2 * 0.42);

        // Dark ominous stormy palette with silver moonlight cloud rims & sodium horizon bounce
        vec3 skyVoid = vec3(0.022, 0.026, 0.032);
        vec3 cloudBase = vec3(0.062, 0.066, 0.068);
        vec3 cloudLit = vec3(0.18, 0.185, 0.195);

        vec3 col = mix(skyVoid, cloudBase, cloud);
        col = mix(col, cloudLit, smoothstep(0.54, 0.94, n2 * 0.7 + n3 * 0.35) * 0.52);
        float silverRim = smoothstep(0.62, 0.92, n3) * (1.0 - cloud * 0.4) * smoothstep(0.08, 0.45, dir.y);
        col += vec3(0.08, 0.10, 0.13) * silverRim;

        // Warm-brown foggy horizon haze + subtle distant sodium scatter
        float horizon = pow(1.0 - clamp(dir.y * 2.4, 0.0, 1.0), 2.3);
        vec3 fogCol = vec3(0.125, 0.11, 0.09);
        col = mix(col, fogCol, horizon * 0.92);
        col += vec3(0.08, 0.048, 0.02) * pow(horizon, 3.0) * smoothstep(0.3, 0.9, 1.0 - abs(dir.x));

        // Distant lightning flash illuminating cloud undersides (keeps cloud contrast)
        vec3 lDir = normalize(uLightningPos);
        float lAng = max(dot(dir, lDir), 0.0);
        float lScatter = pow(lAng, 5.0) * 1.15 + (1.0 - cloud * 0.65) * 0.25;
        col += vec3(0.55, 0.66, 0.85) * uLightning * lScatter * (1.0 - horizon * 0.45);

        // Subtle cyan glow on low clouds when tractor beam is active
        vec3 uDir = normalize(uUfoPos);
        float uAng = pow(max(dot(dir, uDir), 0.0), 10.0);
        col += vec3(0.25, 0.72, 0.88) * uUfoGlow * uAng * 0.38;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms: mat.uniforms };
}

/**
 * Create wet ground & asphalt road with real planar reflection + animated rain puddles.
 * Uses MeshStandardMaterial with onBeforeCompile so it still receives real Three.js
 * shadows, PointLights, SpotLights, and exponential fog, while overlaying crisp planar
 * reflections in puddles!
 */
function createWetGroundSystem(renderer, scene, mainCamera) {
  const group = new THREE.Group();
  const concreteTex = createConcreteTextures(9, 58);
  const asphaltTex = createAsphaltTexture(4, 175);

  // Planar reflection render target (0.75x res for sharper wet puddle reflections)
  const rtW = Math.max(256, Math.floor(window.innerWidth * 0.75));
  const rtH = Math.max(256, Math.floor(window.innerHeight * 0.75));
  const reflectionRT = new THREE.WebGLRenderTarget(rtW, rtH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });

  const reflCamera = new THREE.PerspectiveCamera(
    mainCamera.fov,
    mainCamera.aspect,
    mainCamera.near,
    mainCamera.far
  );
  const reflectionMatrix = new THREE.Matrix4();
  const sharedUniforms = {
    uReflMap: { value: reflectionRT.texture },
    uReflMatrix: { value: reflectionMatrix },
    uTime: { value: 0 },
  };

  function applyWindSway(mat, amplitude = 0.08) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = sharedUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          uniform float uWindTime;
          `
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instBase = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          #else
            vec3 instBase = vec3(0.0);
          #endif
          float swayMask = smoothstep(0.05, 0.95, uv.y);
          float gust = sin(uWindTime * 2.1 + instBase.x * 0.45 + instBase.z * 0.38)
                     + 0.45 * sin(uWindTime * 4.7 + instBase.z * 0.9);
          transformed.x += gust * ${amplitude.toFixed(3)} * swayMask;
          transformed.z += cos(uWindTime * 1.8 + instBase.x * 0.6) * ${(amplitude * 0.55).toFixed(3)} * swayMask;
          `
        );
    };
  }

  function makeWetMaterial({
    map,
    normalMap = null,
    normalStrength = 1.5,
    roughnessMap = null,
    color = 0xffffff,
    baseRoughness = 0.82,
    puddleCoverage = 0.34,
    isRoad = false,
  }) {
    const mat = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(normalStrength, normalStrength),
      roughnessMap,
      color,
      roughness: baseRoughness,
      metalness: 0.06,
    });

    mat.customProgramCacheKey = () => `wet-ground-${isRoad ? 'road' : 'apron'}-${puddleCoverage}`;

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uReflMap = sharedUniforms.uReflMap;
      shader.uniforms.uReflMatrix = sharedUniforms.uReflMatrix;
      shader.uniforms.uTime = sharedUniforms.uTime;
      shader.uniforms.uPuddleCoverage = { value: puddleCoverage };
      shader.uniforms.uIsRoad = { value: isRoad ? 1.0 : 0.0 };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          uniform mat4 uReflMatrix;
          varying vec4 vReflCoord;
          varying vec3 vGroundWorldPos;
          varying vec3 vGroundViewRight;
          varying vec3 vGroundViewFwd;
          `
        )
        .replace(
          '#include <worldpos_vertex>',
          /* glsl */ `
          #include <worldpos_vertex>
          vec4 gWorld = modelMatrix * vec4(transformed, 1.0);
          vGroundWorldPos = gWorld.xyz;
          vReflCoord = uReflMatrix * gWorld;
          vGroundViewRight = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          vGroundViewFwd = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          uniform sampler2D uReflMap;
          uniform float uTime;
          uniform float uPuddleCoverage;
          uniform float uIsRoad;
          varying vec4 vReflCoord;
          varying vec3 vGroundWorldPos;
          varying vec3 vGroundViewRight;
          varying vec3 vGroundViewFwd;

          float gHash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }
          float gNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x),
              mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }
          float puddleFbm(vec2 p) {
            float v = 0.0;
            float a = 0.5;
            for (int i = 0; i < 4; i++) {
              v += a * gNoise(p);
              p *= 2.08;
              a *= 0.5;
            }
            return v;
          }
          vec2 rainRipples(vec2 uv, float t) {
            vec2 offset = vec2(0.0);
            for (int i = 0; i < 3; i++) {
              float fi = float(i);
              vec2 cell = floor(uv * (1.8 + fi * 0.7));
              vec2 local = fract(uv * (1.8 + fi * 0.7)) - 0.5;
              float seed = gHash(cell + fi * 17.3);
              float phase = fract(t * (1.1 + seed * 0.7) + seed * 6.28);
              vec2 center = vec2(gHash(cell + 3.1), gHash(cell + 9.7)) - 0.5;
              vec2 d = local - center * 0.45;
              float dist = length(d);
              float ring = sin((dist - phase * 0.45) * 48.0) * exp(-dist * 12.0) * (1.0 - phase);
              offset += normalize(d + 0.0001) * ring * 0.0025;
            }
            return offset;
          }
          vec2 patchRect(vec2 p, vec2 c, vec2 hs, float ang) {
            vec2 rel = p - c;
            float s = sin(ang);
            float cs = cos(ang);
            vec2 lp = vec2(rel.x * cs - rel.y * s, rel.x * s + rel.y * cs);
            vec2 d = abs(lp) - hs;
            float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) + (gNoise(p * 8.0) - 0.5) * 0.035;
            float inner = smoothstep(0.01, -0.025, sd);
            float seam = smoothstep(0.032, 0.008, abs(sd));
            return vec2(inner, seam);
          }
          vec2 evalRoadPatch(vec2 xz) {
            vec2 p1 = patchRect(xz, vec2(5.35, -8.2), vec2(0.7, 1.0), 0.04);
            vec2 p2 = patchRect(xz, vec2(9.35, -2.2), vec2(0.77, 0.67), -0.03);
            vec2 p3 = patchRect(xz, vec2(5.55, 4.5), vec2(0.6, 0.87), 0.06);
            return max(p1, max(p2, p3));
          }
          `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          /* glsl */ `
          #include <roughnessmap_fragment>
          // Large-scale world weathering breaks any tile repetition across 185m of road
          float macroVar = puddleFbm(vGroundWorldPos.xz * 0.085 + vec2(-5.4, 2.8));
          diffuseColor.rgb *= mix(0.84, 1.16, macroVar);
          roughnessFactor = clamp(roughnessFactor * mix(0.88, 1.12, macroVar), 0.04, 1.0);

          // Curb & shoulder gutter grime shading on road edges
          float curbGutter = (1.0 - smoothstep(3.52, 4.18, vGroundWorldPos.x)) * step(3.45, vGroundWorldPos.x);
          float rightGutter = smoothstep(10.82, 11.48, vGroundWorldPos.x);
          float gutterMask = uIsRoad * clamp(curbGutter + rightGutter, 0.0, 1.0);
          diffuseColor.rgb *= mix(1.0, 0.58, gutterMask);
          roughnessFactor = mix(roughnessFactor, 0.36, gutterMask * 0.45);

          // Procedural tar-sealed cold-patch asphalt repairs integrated into road surface
          if (uIsRoad > 0.5) {
            vec2 patchInfo = evalRoadPatch(vGroundWorldPos.xz);
            diffuseColor.rgb *= mix(1.0, 0.72, patchInfo.x);
            diffuseColor.rgb *= mix(1.0, 0.35, patchInfo.y);
            roughnessFactor = mix(roughnessFactor, 0.24, patchInfo.y * 0.75);
          }

          // Aggregate-jagged puddle contour
          float grainJitter = (gNoise(vGroundWorldPos.xz * 12.0) - 0.5) * 0.065;
          float puddleNoise = puddleFbm(vGroundWorldPos.xz * 0.21 + vec2(3.7, -1.2)) + grainJitter;
          float thresh = 1.0 - uPuddleCoverage;
          float puddleMask = smoothstep(thresh - 0.08, thresh + 0.06, puddleNoise);
          float puddleEdge = smoothstep(thresh - 0.20, thresh - 0.06, puddleNoise) * (1.0 - puddleMask);
          // Only recessed puddles become mirror-smooth; surrounding ground keeps structured stone roughness
          roughnessFactor = mix(roughnessFactor * mix(1.0, 0.78, puddleEdge), 0.035, puddleMask);
          diffuseColor.rgb *= mix(1.0, 0.72, puddleEdge) * mix(1.0, 0.48, puddleMask);
          `
        )
        .replace(
          '#include <normal_fragment_maps>',
          /* glsl */ `
          #include <normal_fragment_maps>
          // World-space multi-octave stone aggregate micro-relief outside puddles (fades before aliasing in distance)
          float groundDistFade = clamp(1.0 - length(cameraPosition - vGroundWorldPos) / 36.0, 0.0, 1.0);
          float stA = gNoise(vGroundWorldPos.xz * 34.0);
          float stAx = gNoise((vGroundWorldPos.xz + vec2(0.014, 0.0)) * 34.0) - stA;
          float stAz = gNoise((vGroundWorldPos.xz + vec2(0.0, 0.014)) * 34.0) - stA;
          float stB = gNoise(vGroundWorldPos.xz * 78.0);
          float stBx = gNoise((vGroundWorldPos.xz + vec2(0.007, 0.0)) * 78.0) - stB;
          float stBz = gNoise((vGroundWorldPos.xz + vec2(0.0, 0.007)) * 78.0) - stB;
          vec2 pebbleGrad = vec2(stAx + stBx * 0.75, stAz + stBz * 0.75) * (7.2 * (1.0 - puddleMask) * groundDistFade);
          normal = normalize(normal - vGroundViewRight * pebbleGrad.x - vGroundViewFwd * pebbleGrad.y);

          // Smooth out rock/concrete normals inside standing water puddles while keeping full relief outside
          normal = normalize(mix(normal, nonPerturbedNormal, puddleMask * 0.94));
          `
        )
        .replace(
          '#include <dithering_fragment>',
          /* glsl */ `
          vec3 viewDirW = normalize(cameraPosition - vGroundWorldPos);
          float fresnel = pow(1.0 - clamp(viewDirW.y, 0.0, 1.0), 3.0);
          // Crisp mirror reflection in puddles; heavily restrained & grain-diffused damp sheen outside
          float reflWeight = clamp(mix(0.025 + fresnel * 0.13, 0.50 + fresnel * 0.45, puddleMask), 0.0, 0.92);

          vec2 reflUV = (vReflCoord.xy / max(vReflCoord.w, 0.0001)) * 0.5 + 0.5;
          vec2 rip = rainRipples(vGroundWorldPos.xz * 0.92, uTime);
          vec2 grainDistort = (vec2(gHash(floor(vGroundWorldPos.xz * 65.0)), gHash(floor(vGroundWorldPos.xz * 65.0 + 4.3))) - 0.5) * 0.011 * (1.0 - puddleMask);
          reflUV += rip * puddleMask * 1.25 + grainDistort;
          reflUV = clamp(reflUV, vec2(0.002), vec2(0.998));

          vec3 reflCol = texture2D(uReflMap, reflUV).rgb;
          float camDist = length(cameraPosition - vGroundWorldPos);
          float distAtten = exp(-0.00042 * camDist * camDist);

          // Fine sub-centimeter wet mineral aggregate micro-glint outside puddles
          float micro = gHash(floor(vGroundWorldPos.xz * 140.0));
          float sparkle = pow(micro, 22.0) * (1.0 - puddleMask) * max(0.0, 1.0 - camDist / 22.0);
          vec3 sparkleCol = (reflCol + vec3(0.15, 0.13, 0.09)) * sparkle * 0.24;

          gl_FragColor.rgb = mix(gl_FragColor.rgb, max(gl_FragColor.rgb * 0.5, reflCol), reflWeight * distAtten * 0.9) + sparkleCol;
          #include <dithering_fragment>
          `
        );
    };

    return mat;
  }

  // 1. Forecourt Concrete Apron (x = -18.5 to +3.5, z = -122 to +23)
  const forecourtGeo = new THREE.PlaneGeometry(22, 145, 1, 1);
  forecourtGeo.rotateX(-Math.PI / 2);
  const forecourtMat = makeWetMaterial({
    map: concreteTex.map,
    normalMap: concreteTex.normalMap,
    normalStrength: 1.55,
    roughnessMap: concreteTex.roughnessMap,
    color: 0xa6a298,
    baseRoughness: 0.86,
    puddleCoverage: 0.34,
  });
  const forecourtMesh = new THREE.Mesh(forecourtGeo, forecourtMat);
  forecourtMesh.position.set(-7.5, 0, -49.5);
  forecourtMesh.receiveShadow = true;
  group.add(forecourtMesh);

  // 2. Two-Lane Wet Asphalt Road reaching north and south mountain horizon (z = -185 to +165)
  const roadGeo = new THREE.PlaneGeometry(8.0, 350, 1, 1);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMat = makeWetMaterial({
    map: asphaltTex.map,
    normalMap: asphaltTex.normalMap,
    normalStrength: 2.35,
    roughnessMap: asphaltTex.roughnessMap,
    color: 0x86888d,
    baseRoughness: 0.84,
    puddleCoverage: 0.3,
    isRoad: true,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(7.5, 0.005, -10);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Road Markings: chipped weathered yellow center dashes + worn white edge lines
  const yellowLineMat = new THREE.MeshStandardMaterial({
    map: createRoadPaintTexture('#b58f36', 1),
    alphaTest: 0.08,
    roughness: 0.72,
    transparent: true,
    opacity: 0.92,
  });
  const dashGeo = new THREE.PlaneGeometry(0.16, 2.8);
  dashGeo.rotateX(-Math.PI / 2);
  const dashCount = 52;
  const dashInst = new THREE.InstancedMesh(dashGeo, yellowLineMat, dashCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < dashCount; i++) {
    dummy.position.set(7.5, 0.012, 160 - i * 6.5);
    dummy.updateMatrix();
    dashInst.setMatrixAt(i, dummy.matrix);
  }
  dashInst.receiveShadow = true;
  group.add(dashInst);

  const whiteLineMat = new THREE.MeshStandardMaterial({
    map: createRoadPaintTexture('#a3a298', 44),
    alphaTest: 0.08,
    roughness: 0.74,
    transparent: true,
    opacity: 0.72,
  });
  const edgeGeo = new THREE.PlaneGeometry(0.14, 350);
  edgeGeo.rotateX(-Math.PI / 2);
  const leftEdge = new THREE.Mesh(edgeGeo, whiteLineMat);
  leftEdge.position.set(3.85, 0.012, -10);
  const rightEdge = new THREE.Mesh(edgeGeo, whiteLineMat);
  rightEdge.position.set(11.15, 0.012, -10);
  group.add(leftEdge, rightEdge);

  // Detailed Concrete Curb along x = +3.5 (z = -122 to +23) & south apron border at z = +23
  const curbGeo = new THREE.BoxGeometry(0.26, 0.14, 145);
  const curbMat = new THREE.MeshStandardMaterial({
    map: concreteTex.map,
    normalMap: concreteTex.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: concreteTex.roughnessMap,
    color: 0x6f6c62,
    roughness: 0.78,
  });
  const curb = new THREE.Mesh(curbGeo, curbMat);
  curb.position.set(3.48, 0.06, -49.5);
  curb.receiveShadow = true;
  const southCurb = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.14, 0.26), curbMat);
  southCurb.position.set(-7.5, 0.06, 23.0);
  southCurb.receiveShadow = true;
  group.add(curb, southCurb);

  // Crossed alpha-tested grass & weed tufts along curb, south apron edge and pasture fence edge
  const grassTex = createGrassTuftTexture();
  const weedGeo = new THREE.PlaneGeometry(0.36, 0.28);
  weedGeo.translate(0, 0.14, 0);
  const weedMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  applyWindSway(weedMat, 0.032);
  const weedSpots = 165;
  const weeds = new THREE.InstancedMesh(weedGeo, weedMat, weedSpots * 2);
  let wIdx = 0;
  for (let i = 0; i < weedSpots; i++) {
    const onFence = i >= 85 && i < 130;
    const onSouth = i >= 130;
    const zPos = onSouth
      ? (48 - (i - 130) * 1.15)
      : (onFence ? (44 - (i - 85) * 2.1) : (22 - i * 0.95 + Math.sin(i * 3.1) * 0.3));
    const xPos = onSouth
      ? (i % 2 === 0 ? 3.36 : 11.45) + Math.sin(i * 5.2) * 0.14
      : (onFence ? (11.45 + Math.sin(i * 4.3) * 0.3) : (3.36 + Math.sin(i * 7.7) * 0.1));
    const sc = (onFence ? 1.15 : 0.78) + (i % 4) * 0.16;
    const baseRot = i * 1.13;

    for (let c = 0; c < 2; c++) {
      dummy.position.set(xPos, 0.04, zPos);
      dummy.rotation.set(0, baseRot + c * (Math.PI * 0.5), 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      weeds.setMatrixAt(wIdx++, dummy.matrix);
    }
  }
  group.add(weeds);

  // 3. Expanded Walkable East Pasture & Distant Rolling Field (x = +11.5 to +146.5)
  const pastureGeo = new THREE.PlaneGeometry(135, 340, 32, 32);
  pastureGeo.rotateX(-Math.PI / 2);
  const posAttr = pastureGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const lz = posAttr.getZ(i);
    // Keep pasture flat up to x = 52 (lx = -27) so barn, tractor, cows & crop circle sit level
    const edgeFactor = THREE.MathUtils.clamp((lx + 27) / 28, 0, 1);
    const h = (Math.sin(lx * 0.12 + lz * 0.07) * 0.45 + Math.cos(lz * 0.1) * 0.28) * edgeFactor;
    posAttr.setY(i, Math.max(0, h));
  }
  pastureGeo.computeVertexNormals();
  const pastureTex = createPastureGroundTexture(28, 48);
  const pastureMat = new THREE.MeshStandardMaterial({
    map: pastureTex.map,
    bumpMap: pastureTex.bumpMap,
    bumpScale: 0.06,
    color: 0xb0b89e,
    roughness: 0.88,
    metalness: 0.02,
  });
  const pastureMesh = new THREE.Mesh(pastureGeo, pastureMat);
  pastureMesh.position.set(79.0, 0.01, -10);
  pastureMesh.receiveShadow = true;
  group.add(pastureMesh);

  // Full 360-degree continuous valley floor sealing all directions up to mountain ridgeline
  const valleyGeo = new THREE.CircleGeometry(195, 48);
  valleyGeo.rotateX(-Math.PI / 2);
  const valleyBase = new THREE.Mesh(valleyGeo, pastureMat);
  valleyBase.position.set(0, -0.015, -15);
  valleyBase.receiveShadow = true;
  group.add(valleyBase);

  // Also grass behind gas station & radio hill on west side (x = -109 to -14)
  const backGrassGeo = new THREE.PlaneGeometry(95, 340);
  backGrassGeo.rotateX(-Math.PI / 2);
  const backGrass = new THREE.Mesh(backGrassGeo, pastureMat);
  backGrass.position.set(-61.5, -0.006, -10);
  backGrass.receiveShadow = true;
  group.add(backGrass);

  const reflectiveMeshes = [forecourtMesh, roadMesh, leftEdge, rightEdge, dashInst];

  function updateReflection(time) {
    sharedUniforms.uTime.value = time;

    reflCamera.fov = mainCamera.fov;
    reflCamera.aspect = mainCamera.aspect;
    reflCamera.near = mainCamera.near;
    reflCamera.far = mainCamera.far;
    reflCamera.updateProjectionMatrix();

    reflCamera.position.set(mainCamera.position.x, -mainCamera.position.y, mainCamera.position.z);

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(mainCamera.quaternion);
    const lookTarget = new THREE.Vector3(
      mainCamera.position.x + forward.x * 20,
      -(mainCamera.position.y + forward.y * 20),
      mainCamera.position.z + forward.z * 20
    );
    reflCamera.up.set(0, 1, 0);
    reflCamera.lookAt(lookTarget);
    reflCamera.updateMatrixWorld();

    reflectionMatrix.multiplyMatrices(reflCamera.projectionMatrix, reflCamera.matrixWorldInverse);

    for (const m of reflectiveMeshes) m.visible = false;
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(reflectionRT);
    renderer.clear();
    renderer.render(scene, reflCamera);
    renderer.setRenderTarget(prevTarget);
    for (const m of reflectiveMeshes) m.visible = true;
  }

  function resize(w, h) {
    reflectionRT.setSize(Math.max(256, Math.floor(w * 0.75)), Math.max(256, Math.floor(h * 0.75)));
  }

  return { group, updateReflection, resize, applyWindSway };
}

/**
 * Curved-neck sodium/amber streetlights along the left road curb (x = +3.6).
 */
function createStreetlights() {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x1e2022,
    roughness: 0.52,
    metalness: 0.78,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd299,
    emissive: 0xffa84c,
    emissiveIntensity: 3.4,
    roughness: 0.2,
  });
  const glowTex = createGlowSpriteTexture('rgba(255, 224, 175, 0.95)', 'rgba(255, 158, 66, 0.28)');
  const spriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffb366,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.55,
  });

  // High-resolution curved neck tube, 20-segment pole, cast-iron base collar & cobra-head luminaire
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 5.6, 0),
    new THREE.Vector3(0.08, 6.25, 0),
    new THREE.Vector3(0.7, 6.55, 0),
    new THREE.Vector3(1.55, 6.45, 0),
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 24, 0.055, 12, false);
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.1, 5.65, 20);
  const baseCollarGeo = new THREE.CylinderGeometry(0.12, 0.18, 0.45, 20);
  const headGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.48, 16);
  headGeo.rotateZ(Math.PI / 2);
  headGeo.scale(1.0, 0.52, 0.85);
  const bulbGeo = new THREE.SphereGeometry(0.12, 14, 10);
  bulbGeo.scale(1.4, 0.45, 0.75);

  const zPositions = [40.0, 25.0, 10.0, -5.4, -20.0, -34.5, -49.0, -64.0, -79.0, -94.0, -109.0];
  const lights = [];

  // Soft feathered volumetric amber mist cone beneath nearest streetlights
  const shaftGeo = new THREE.CylinderGeometry(0.18, 2.75, 6.2, 24, 1, true);
  shaftGeo.translate(0, -3.1, 0);
  const shaftMat = new THREE.ShaderMaterial({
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
        float edgeFade = pow(ndotv, 2.4);
        float vertFade = smoothstep(0.0, 0.65, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float alpha = edgeFade * vertFade * 0.09;
        gl_FragColor = vec4(1.0, 0.72, 0.38, alpha);
      }
    `,
  });

  // Overhead utility wire material connecting the pole masts
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x161719 });

  zPositions.forEach((zp, idx) => {
    const poleGroup = new THREE.Group();
    poleGroup.position.set(3.55, 0, zp);

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 2.825;
    pole.castShadow = zp <= -5.4 && zp >= -34.5;
    const baseCollar = new THREE.Mesh(baseCollarGeo, poleMat);
    baseCollar.position.y = 0.225;
    poleGroup.add(pole, baseCollar);

    const neck = new THREE.Mesh(neckGeo, poleMat);
    poleGroup.add(neck);

    const head = new THREE.Mesh(headGeo, poleMat);
    head.position.set(1.65, 6.45, 0);
    poleGroup.add(head);

    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(1.65, 6.39, 0);
    poleGroup.add(bulb);

    const halo = new THREE.Sprite(spriteMat);
    halo.position.set(1.65, 6.32, 0);
    halo.scale.set(2.4, 2.4, 1);
    poleGroup.add(halo);

    if (zp >= -64.0) {
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(1.65, 6.35, 0);
      poleGroup.add(shaft);
    }

    // Real PointLights on the main 4 north-station poles so shader uniform limits remain safe
    if (zp <= -5.4 && zp >= -49.0) {
      const pl = new THREE.PointLight(0xffa952, Math.abs(zp + 5.4) < 0.2 ? 15 : 11, 24, 1.75);
      pl.position.set(1.65, 6.2, 0);
      poleGroup.add(pl);
      lights.push(pl);
    }

    // Sagging catenary utility lines between consecutive poles
    if (idx < zPositions.length - 1) {
      const zNext = zPositions[idx + 1];
      const zMid = (zp + zNext) * 0.5;
      [-0.08, 0.08].forEach((wx, wIdx) => {
        const wireCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(3.55 + wx, 5.45 - wIdx * 0.25, zp),
          new THREE.Vector3(3.55 + wx, 4.82 - wIdx * 0.25, zMid),
          new THREE.Vector3(3.55 + wx, 5.45 - wIdx * 0.25, zNext)
        );
        const wire = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 10, 0.012, 4, false), wireMat);
        group.add(wire);
      });
    }

    group.add(poleGroup);
  });

  return { group, lights };
}

/**
 * Arrow-shaped "Welcome to Signal Ridge — KEEP AN EYE ON THE SKY" roadside sign.
 */
function createSignalRidgeSign() {
  const group = new THREE.Group();
  // Positioned across the road shoulder on the right so it peeks at t=0 and centers at t=5s
  group.position.set(11.8, 0, 4.6);
  group.rotation.y = -0.62;

  const woodTex = createWoodTexture('#4e4031', 1, 2);
  const postMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 });
  const postGeo = new THREE.BoxGeometry(0.14, 2.4, 0.14);

  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(-0.9, 1.2, -0.06);
  leftPost.castShadow = true;
  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(0.95, 1.2, -0.06);
  rightPost.castShadow = true;
  group.add(leftPost, rightPost);

  // Back backing board + textured front arrow board
  const signTex = createSignalRidgeSignTexture();
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    transparent: true,
    alphaTest: 0.25,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const boardGeo = new THREE.PlaneGeometry(3.4, 1.7);
  const board = new THREE.Mesh(boardGeo, signMat);
  board.position.set(0, 1.68, 0.02);
  board.castShadow = true;
  group.add(board);

  // Subtle roadside fill light near the sign so it stays legible in the night mist
  const signFill = new THREE.PointLight(0xffd29b, 4.2, 8.5, 1.6);
  signFill.position.set(-0.4, 2.35, 2.6);
  group.add(signFill);

  return group;
}

/**
 * Wooden pasture fence along the far side of the road (x = +11.6).
 */
function createPastureFence() {
  const group = new THREE.Group();
  const woodTex = createWoodTexture('#4c4234', 1, 1);
  const mat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.92 });

  const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.28, 7);
  const railGeo = new THREE.BoxGeometry(0.04, 0.08, 3.6);

  const postCount = 45;
  const posts = new THREE.InstancedMesh(postGeo, mat, postCount);
  // Leave segment i === 16 (z = +0.5 to -3.0) open as a walkable farm gate
  const railsTop = new THREE.InstancedMesh(railGeo, mat, postCount - 1);
  const railsBot = new THREE.InstancedMesh(railGeo, mat, postCount - 1);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const z = 56.5 - i * 3.5;
    const tilt = Math.sin(i * 2.3) * 0.04;
    dummy.position.set(11.65, 0.62, z);
    dummy.rotation.set(tilt, 0, Math.cos(i * 1.7) * 0.04);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);

    if (i < postCount - 1) {
      if (i === 16) {
        dummy.scale.set(0, 0, 0);
      } else {
        dummy.scale.set(1, 1, 1);
      }
      dummy.position.set(11.62, 1.02, z - 1.75);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      railsTop.setMatrixAt(i, dummy.matrix);

      dummy.position.set(11.62, 0.56, z - 1.75);
      dummy.updateMatrix();
      railsBot.setMatrixAt(i, dummy.matrix);
    }
  }
  group.add(posts, railsTop, railsBot);

  // Swung-open wooden gate leaf at z = 0.5 welcoming players into the pasture
  const gatePivot = new THREE.Group();
  gatePivot.position.set(11.65, 0, 0.5);
  gatePivot.rotation.y = -1.18;
  const gatePostEnd = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), mat);
  gatePostEnd.position.set(0, 0.62, -3.2);
  gatePivot.add(gatePostEnd);
  [0.38, 0.72, 1.04].forEach((gy) => {
    const gRail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, 3.25), mat);
    gRail.position.set(0, gy, -1.62);
    gatePivot.add(gRail);
  });
  const gBrace = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 3.32), mat);
  gBrace.position.set(0.02, 0.71, -1.62);
  gBrace.rotation.x = 0.21;
  gatePivot.add(gBrace);
  group.add(gatePivot);

  // Thin horizontal pasture wire strands spanning around the open gate
  const wireStrands = [];
  const wirePtsStart = 56.5;
  const wirePtsEnd = 56.5 - (postCount - 1) * 3.5;
  [0.34, 0.78, 1.18].forEach((wy) => {
    wireStrands.push(11.65, wy, wirePtsStart, 11.65, wy, 0.5);
    wireStrands.push(11.65, wy, -3.0, 11.65, wy, wirePtsEnd);
  });
  const fenceWireGeo = new THREE.BufferGeometry();
  fenceWireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireStrands, 3));
  const fenceWireMat = new THREE.LineBasicMaterial({ color: 0x5c584e, transparent: true, opacity: 0.7 });
  group.add(new THREE.LineSegments(fenceWireGeo, fenceWireMat));

  return group;
}

function taperTubeGeometry(curve, tubularSegments, radius, radialSegments, rootScale, tipScale) {
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  const pos = geo.attributes.position;
  const ringSize = radialSegments + 1;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, center);
    const scale = THREE.MathUtils.lerp(rootScale, tipScale, Math.pow(u, 0.85));
    for (let j = 0; j < ringSize; j++) {
      const idx = i * ringSize + j;
      v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(scale).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function mergeIndexedGeometries(geos) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const uv = g.attributes.uv.array;
    positions.set(p, vOffset * 3);
    normals.set(n, vOffset * 3);
    uvs.set(uv, vOffset * 2);

    const idxArr = g.index.array;
    for (let k = 0; k < idxArr.length; k++) {
      indices[iOffset + k] = idxArr[k] + vOffset;
    }
    vOffset += g.attributes.position.count;
    iOffset += idxArr.length;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}

function buildOrganicTreeWoodGeometry(seed) {
  let s = (seed * 9301 + 49297) >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const parts = [];
  const leanX = (rnd() - 0.5) * 0.45;
  const leanZ = (rnd() - 0.5) * 0.45;
  const trunkH = 3.6 + rnd() * 0.45;

  // Gnarled curved main trunk anchored cleanly at y = -0.05
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.06, 0),
    new THREE.Vector3(leanX * 0.35 + (rnd() - 0.5) * 0.16, trunkH * 0.35, leanZ * 0.35 + (rnd() - 0.5) * 0.16),
    new THREE.Vector3(leanX * 0.8 + (rnd() - 0.5) * 0.18, trunkH * 0.72, leanZ * 0.8 + (rnd() - 0.5) * 0.18),
    new THREE.Vector3(leanX, trunkH, leanZ),
  ]);
  parts.push(taperTubeGeometry(trunkCurve, 12, 0.21, 10, 1.62, 0.55));

  // 4 asymmetric primary boughs + 4 forked outer twigs
  const crownTips = [];
  for (let k = 0; k < 4; k++) {
    const startU = 0.68 + k * 0.08 + (rnd() - 0.5) * 0.06;
    const basePt = trunkCurve.getPointAt(Math.min(0.98, startU));
    const ang = k * (Math.PI * 0.5) + (rnd() - 0.5) * 0.55;
    const reach = 1.45 + rnd() * 0.55;
    const rise = 1.15 + rnd() * 0.55;

    const midPt = new THREE.Vector3(
      basePt.x + Math.cos(ang) * reach * 0.48,
      basePt.y + rise * 0.58 + (rnd() - 0.5) * 0.2,
      basePt.z + Math.sin(ang) * reach * 0.48
    );
    const tipPt = new THREE.Vector3(
      basePt.x + Math.cos(ang + (rnd() - 0.5) * 0.35) * reach,
      basePt.y + rise,
      basePt.z + Math.sin(ang + (rnd() - 0.5) * 0.35) * reach
    );
    const boughCurve = new THREE.CatmullRomCurve3([basePt, midPt, tipPt]);
    parts.push(taperTubeGeometry(boughCurve, 8, 0.095, 7, 1.22, 0.34));
    crownTips.push(tipPt);

    // Secondary forked limb branching sideways from the main bough
    const forkPt = boughCurve.getPointAt(0.45 + rnd() * 0.18);
    const forkAng = ang + (k % 2 === 0 ? 0.65 : -0.65);
    const forkTip = new THREE.Vector3(
      forkPt.x + Math.cos(forkAng) * (0.75 + rnd() * 0.35),
      forkPt.y + 0.55 + rnd() * 0.35,
      forkPt.z + Math.sin(forkAng) * (0.75 + rnd() * 0.35)
    );
    const forkMid = forkPt.clone().lerp(forkTip, 0.5).add(new THREE.Vector3(0, 0.14, 0));
    const twigCurve = new THREE.CatmullRomCurve3([forkPt, forkMid, forkTip]);
    parts.push(taperTubeGeometry(twigCurve, 6, 0.055, 6, 1.0, 0.25));
  }

  return {
    geometry: mergeIndexedGeometries(parts),
    crownTips,
  };
}

/**
 * Dark atmospheric trees lining the pasture using curved spline trunks/boughs + bark normals + alpha-tested foliage cards.
 */
function createPastureTrees(applyWindSway) {
  const group = new THREE.Group();
  const barkTex = createBarkTexture(2, 4);
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    normalMap: barkTex.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    color: 0xb6aea2,
    roughness: 0.94,
  });
  const foliageTex = createFoliageClusterTexture();
  const foliageMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.92,
  });
  if (applyWindSway) applyWindSway(foliageMat, 0.14);

  const isNearLandmark = (tx, tz) =>
    (tx > 27.5 && tx < 40.5 && tz > -33.5 && tz < -18.0) || // Barn
    Math.hypot(tx - 26.2, tz + 19.5) < 4.5 ||                // Tractor
    Math.hypot(tx - 45, tz + 6) < 8.5 ||                     // Crop circle
    Math.hypot(tx + 34, tz + 18) < 9.0 ||                    // Radio tower
    Math.hypot(tx + 23.5, tz - 12.5) < 5.0;                  // Pickup truck

  const treeSpecs = [];
  for (let i = 0; i < 16; i++) {
    let x = 23.5 + Math.sin(i * 4.3) * 2.2;
    const z = 14 - i * 7.2 + Math.cos(i * 2.1) * 1.4;
    if (isNearLandmark(x, z)) x = 51.5;
    treeSpecs.push({ x, z, scale: 0.85 + (i % 4) * 0.16, rot: i * 1.37 });
  }
  for (let i = 0; i < 18; i++) {
    let x = 31 + Math.cos(i * 3.1) * 3.5;
    const z = 16 - i * 6.5;
    if (isNearLandmark(x, z)) x = 53.5 + (i % 3) * 2.5;
    treeSpecs.push({ x, z, scale: 1.0 + (i % 3) * 0.2, rot: i * 2.1 });
  }

  // Extended West forest behind gas station & radio hill
  for (let i = 0; i < 14; i++) {
    const x = -29 - (i % 4) * 7.2 - Math.abs(Math.sin(i * 2.7)) * 3.0;
    const z = 32 - i * 7.1;
    if (!isNearLandmark(x, z)) {
      treeSpecs.push({ x, z, scale: 0.95 + (i % 4) * 0.18, rot: i * 1.75 });
    }
  }
  // Extended South treeline framing both sides of the highway behind the starting area
  [
    [-25, 32], [-18, 37], [-9, 34], [0, 38], [-15, 48], [-5, 53], [-21, 56],
    [16, 33], [24, 38], [32, 31], [19, 46], [29, 52], [39, 44], [17, 59],
  ].forEach(([tx, tz], idx) => {
    treeSpecs.push({ x: tx, z: tz, scale: 1.0 + (idx % 3) * 0.16, rot: idx * 1.9 });
  });
  // Deep East forest behind barn & crop circle
  for (let i = 0; i < 6; i++) {
    const x = 54 + (i % 3) * 5.8;
    const z = 16 - i * 13.5;
    treeSpecs.push({ x, z, scale: 1.05 + (i % 2) * 0.22, rot: i * 2.4 });
  }

  // Build 3 distinct curved-spline wood archetypes grouped across the 34 trees
  const archetypes = [1, 2, 3].map((v) => buildOrganicTreeWoodGeometry(v * 37));
  const buckets = [[], [], []];
  treeSpecs.forEach((spec, idx) => buckets[idx % 3].push(spec));

  const cardGeo = new THREE.PlaneGeometry(4.4, 3.3);
  const cards = new THREE.InstancedMesh(cardGeo, foliageMat, treeSpecs.length * 6);

  const dummy = new THREE.Object3D();
  const tipWorld = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  let cIdx = 0;

  buckets.forEach((specs, vIdx) => {
    const { geometry, crownTips } = archetypes[vIdx];
    const woodMesh = new THREE.InstancedMesh(geometry, barkMat, specs.length);
    woodMesh.castShadow = false;
    woodMesh.receiveShadow = true;

    specs.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      woodMesh.setMatrixAt(i, dummy.matrix);

      // 6 organic wind-swaying foliage clusters anchored around the curved branch tips + central crown
      for (let c = 0; c < 6; c++) {
        if (c < 4) {
          tipWorld.copy(crownTips[c]).multiplyScalar(t.scale).applyAxisAngle(yAxis, t.rot);
          dummy.position.set(t.x + tipWorld.x, tipWorld.y * 0.96, t.z + tipWorld.z);
        } else {
          const ang = t.rot + c * 1.9;
          dummy.position.set(
            t.x + Math.cos(ang) * 0.45 * t.scale,
            (5.1 + (c - 4) * 0.55) * t.scale,
            t.z + Math.sin(ang) * 0.45 * t.scale
          );
        }
        dummy.rotation.set(
          c % 2 === 0 ? 0.24 : -0.18,
          t.rot + c * 1.05,
          c % 3 === 0 ? 0.14 : -0.14
        );
        const cScale = t.scale * (c >= 4 ? 1.18 : 0.94);
        dummy.scale.set(cScale, cScale, cScale);
        dummy.updateMatrix();
        cards.setMatrixAt(cIdx++, dummy.matrix);
      }
    });

    group.add(woodMesh);
  });

  group.add(cards);
  return group;
}

/**
 * Pasture props: weathered hay bale stack & galvanized metal water trough (x = +19.5, z = -6.5).
 */
function createPastureProps() {
  const group = new THREE.Group();
  group.position.set(19.5, 0, -6.5);

  const strawMat = new THREE.MeshStandardMaterial({ color: 0x7c6e46, roughness: 0.95 });
  const baleGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.15, 14);
  baleGeo.rotateZ(Math.PI / 2);

  [
    [0, 0.68, 0, 0.15],
    [0.2, 0.68, -1.35, -0.2],
    [0.08, 1.85, -0.68, 0.08],
  ].forEach(([bx, by, bz, ry]) => {
    const bale = new THREE.Mesh(baleGeo, strawMat);
    bale.position.set(bx, by, bz);
    bale.rotation.y = ry;
    bale.castShadow = true;
    bale.receiveShadow = true;
    group.add(bale);
  });

  // Galvanized water trough nearby
  const troughMat = new THREE.MeshStandardMaterial({ color: 0x6f767c, metalness: 0.72, roughness: 0.42 });
  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 2.1), troughMat);
  trough.position.set(-2.1, 0.24, 1.2);
  trough.castShadow = true;
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 1.98),
    new THREE.MeshStandardMaterial({ color: 0x1a262c, roughness: 0.08, metalness: 0.4 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(-2.1, 0.485, 1.2);
  group.add(trough, water);

  return group;
}

/**
 * Low-lying drifting ground mist sprites floating slowly across road and pasture.
 */
function createGroundMist() {
  const group = new THREE.Group();
  const mistTex = createMistTexture();
  const puffs = [];

  for (let i = 0; i < 24; i++) {
    const mat = new THREE.SpriteMaterial({
      map: mistTex,
      color: 0xaab4b8,
      transparent: true,
      opacity: 0.055 + (i % 3) * 0.015,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const baseX = 7.5 + Math.sin(i * 2.7) * 15;
    const baseZ = 14 - i * 3.8;
    const baseY = 0.75 + (i % 4) * 0.22;
    const scale = 8.5 + (i % 5) * 2.2;
    sp.position.set(baseX, baseY, baseZ);
    sp.scale.set(scale * 1.5, scale * 0.48, 1);
    group.add(sp);
    puffs.push({ sp, baseX, baseY, baseZ, speed: 0.22 + (i % 4) * 0.08, phase: i * 1.3 });
  }

  function updateMist(elapsed) {
    for (const p of puffs) {
      p.sp.position.x = p.baseX + Math.sin(elapsed * p.speed + p.phase) * 2.8;
      p.sp.position.z = p.baseZ + Math.cos(elapsed * p.speed * 0.7 + p.phase) * 1.6;
    }
  }

  return { group, updateMist };
}

/**
 * Fluttering night moths & insects orbiting streetlights, canopy tubes, and booth lamps.
 */
function createLightMoths() {
  const sources = [
    { pos: new THREE.Vector3(5.2, 6.22, -5.4), count: 12, radius: 0.9, warm: 1.0 },
    { pos: new THREE.Vector3(5.2, 6.22, -20.0), count: 10, radius: 0.9, warm: 1.0 },
    { pos: new THREE.Vector3(5.2, 6.22, -34.5), count: 8, radius: 0.85, warm: 1.0 },
    { pos: new THREE.Vector3(-4.6, 3.82, 0.2), count: 9, radius: 0.72, warm: 0.0 },
    { pos: new THREE.Vector3(-4.6, 3.82, -5.6), count: 8, radius: 0.72, warm: 0.0 },
    { pos: new THREE.Vector3(-0.9, 3.82, 0.2), count: 9, radius: 0.72, warm: 0.0 },
    { pos: new THREE.Vector3(-0.9, 3.82, -5.6), count: 6, radius: 0.68, warm: 0.0 },
    { pos: new THREE.Vector3(-8.85, 2.38, 5.1), count: 4, radius: 0.45, warm: 0.9 },
    { pos: new THREE.Vector3(-8.32, 2.52, 2.65), count: 3, radius: 0.45, warm: 0.9 },
    { pos: new THREE.Vector3(-7.6, 2.04, 6.8), count: 5, radius: 0.48, warm: 0.85 },
  ];

  const total = sources.reduce((acc, s) => acc + s.count, 0);
  const positions = new Float32Array(total * 3);
  const aParams = new Float32Array(total * 4); // phase, radius, speed, warm

  let idx = 0;
  let seed = 77;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (const src of sources) {
    for (let i = 0; i < src.count; i++) {
      positions[idx * 3] = src.pos.x;
      positions[idx * 3 + 1] = src.pos.y;
      positions[idx * 3 + 2] = src.pos.z;

      aParams[idx * 4] = nextRand() * Math.PI * 2;
      aParams[idx * 4 + 1] = src.radius * (0.35 + nextRand() * 0.75);
      aParams[idx * 4 + 2] = 1.6 + nextRand() * 2.4;
      aParams[idx * 4 + 3] = src.warm;
      idx++;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aParams', new THREE.BufferAttribute(aParams, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.5, -14), 45);

  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aParams;
      uniform float uTime;
      varying float vPhase;
      varying float vWarm;

      void main() {
        float phase = aParams.x;
        float rad = aParams.y;
        float spd = aParams.z;
        vPhase = phase;
        vWarm = aParams.w;

        float t = uTime * spd + phase;
        vec3 offset = vec3(
          sin(t * 1.3 + cos(t * 0.7)) * rad,
          sin(t * 2.1 + phase * 1.7) * rad * 0.34 - abs(sin(t * 0.45)) * 0.14,
          cos(t * 1.15 + sin(t * 0.85)) * rad
        );

        vec4 mvPosition = modelViewMatrix * vec4(position + offset, 1.0);
        gl_PointSize = clamp(24.0 / max(1.0, -mvPosition.z), 2.0, 7.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying float vPhase;
      varying float vWarm;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        // Slight fluttering wing silhouette
        float flutter = 0.65 + 0.35 * sin(uTime * 36.0 + vPhase * 11.0);
        float d = length(vec2(c.x * (0.8 + flutter * 0.35), c.y * 1.25));
        float glow = smoothstep(0.5, 0.08, d);
        if (glow <= 0.01) discard;

        vec3 warmCol = vec3(1.0, 0.78, 0.46);
        vec3 coolCol = vec3(0.82, 0.94, 1.0);
        vec3 col = mix(coolCol, warmCol, vWarm) * (0.7 + flutter * 0.55);
        gl_FragColor = vec4(col, glow * 0.82);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  return {
    points,
    update(elapsed) {
      uniforms.uTime.value = elapsed;
    },
  };
}

/**
 * Forecourt & road grounding micro-details: storm drain grates, manhole cover,
 * wet fallen leaves, and shallow asphalt potholes.
 */
function createGroundDetails() {
  const group = new THREE.Group();

  // 1. Cast-iron Storm Drain Grates along curb edge (x = 3.20)
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x202224,
    roughness: 0.36,
    metalness: 0.74,
  });
  const pitMat = new THREE.MeshBasicMaterial({ color: 0x050607 });

  [1.4, -11.5].forEach((dz) => {
    const drain = new THREE.Group();
    drain.position.set(3.2, 0.013, dz);

    const pit = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.72), pitMat);
    pit.rotation.x = -Math.PI / 2;
    drain.add(pit);

    // Outer frame rails
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.014, 0.8), ironMat);
    sideL.position.set(-0.135, 0.004, 0);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.014, 0.8), ironMat);
    sideR.position.set(0.135, 0.004, 0);
    const endF = new THREE.Mesh(new THREE.BoxGeometry(0.305, 0.014, 0.04), ironMat);
    endF.position.set(0, 0.004, 0.38);
    const endB = endF.clone();
    endB.position.set(0, 0.004, -0.38);
    drain.add(sideL, sideR, endF, endB);

    // 8 parallel grate bars
    for (let b = 0; b < 8; b++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.024), ironMat);
      bar.position.set(0, 0.005, -0.30 + b * 0.086);
      bar.receiveShadow = true;
      drain.add(bar);
    }

    group.add(drain);
  });

  // 2. Heavy Cast-Iron Manhole Cover on wet road centerline (between yellow dashes)
  const manholeGroup = new THREE.Group();
  manholeGroup.position.set(7.5, 0.015, -3.8);
  const manholeCollar = new THREE.Mesh(
    new THREE.RingGeometry(0.41, 0.48, 28),
    ironMat
  );
  manholeCollar.rotation.x = -Math.PI / 2;
  manholeCollar.position.y = -0.001;
  const manholeDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 28),
    new THREE.MeshStandardMaterial({
      map: createManholeTexture(),
      roughness: 0.28,
      metalness: 0.68,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  manholeDisc.rotation.x = -Math.PI / 2;
  manholeDisc.receiveShadow = true;
  manholeGroup.add(manholeCollar, manholeDisc);
  group.add(manholeGroup);

  // 3. Shallow Wet Asphalt Potholes / Patch Depressions
  const potholeRimMat = new THREE.MeshStandardMaterial({ color: 0x131416, roughness: 0.9 });
  const potholeWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0a0d11,
    roughness: 0.04,
    metalness: 0.35,
  });
  [
    { x: 4.45, z: -1.2, rx: 0.46, rz: 0.34, rot: 0.4 },
    { x: 9.6, z: -14.5, rx: 0.52, rz: 0.38, rot: -0.6 },
  ].forEach((ph) => {
    const hole = new THREE.Group();
    hole.position.set(ph.x, 0.013, ph.z);
    hole.rotation.y = ph.rot;

    const rim = new THREE.Mesh(new THREE.CircleGeometry(1, 14), potholeRimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.scale.set(ph.rx, ph.rz, 1);
    rim.receiveShadow = true;

    const basin = new THREE.Mesh(new THREE.CircleGeometry(1, 14), potholeWaterMat);
    basin.rotation.x = -Math.PI / 2;
    basin.position.y = 0.001;
    basin.scale.set(ph.rx * 0.72, ph.rz * 0.68, 1);
    hole.add(rim, basin);
    group.add(hole);
  });

  // 4. Scattered Wet Fallen Autumn Leaves along curb, wall base & forecourt
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.045);
  leafShape.quadraticCurveTo(0.032, -0.01, 0.022, 0.025);
  leafShape.quadraticCurveTo(0.008, 0.045, 0, 0.055);
  leafShape.quadraticCurveTo(-0.008, 0.045, -0.022, 0.025);
  leafShape.quadraticCurveTo(-0.032, -0.01, 0, -0.045);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 4);
  leafGeo.rotateX(-Math.PI / 2);

  const leafMat = new THREE.MeshStandardMaterial({
    roughness: 0.22,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const leafCount = 96;
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const leafDummy = new THREE.Object3D();
  const leafPalette = [
    new THREE.Color(0x472d16),
    new THREE.Color(0x5c3c19),
    new THREE.Color(0x3a2613),
    new THREE.Color(0x69461d),
    new THREE.Color(0x2d3219),
  ];

  let lSeed = 3131;
  const lRand = () => {
    lSeed = (lSeed * 1664525 + 1013904223) >>> 0;
    return lSeed / 4294967296;
  };

  for (let i = 0; i < leafCount; i++) {
    let lx;
    let lz;
    if (i < 48) {
      // Along concrete curb & drain grates
      lx = 2.35 + lRand() * 0.96;
      lz = -12.5 + lRand() * 23.0;
    } else if (i < 74) {
      // Near building facade, bench & trash bin
      lx = -8.75 + lRand() * 1.1;
      lz = -6.5 + lRand() * 12.5;
    } else {
      // Scattered toward south forecourt & booth
      lx = -7.2 + lRand() * 9.5;
      lz = 3.5 + lRand() * 8.0;
    }

    const sc = 0.75 + lRand() * 0.85;
    leafDummy.position.set(lx, 0.017, lz);
    leafDummy.rotation.set(
      (lRand() - 0.5) * 0.14,
      lRand() * Math.PI * 2,
      (lRand() - 0.5) * 0.14
    );
    leafDummy.scale.set(sc, 1, sc * (0.9 + lRand() * 0.35));
    leafDummy.updateMatrix();
    leaves.setMatrixAt(i, leafDummy.matrix);
    leaves.setColorAt(i, leafPalette[Math.floor(lRand() * leafPalette.length)]);
  }
  leaves.instanceColor.needsUpdate = true;
  leaves.receiveShadow = true;
  group.add(leaves);

  // 5. Loose Crushed Gravel / Grit Stones along curb gutter & road shoulder
  const gritGeo = new THREE.DodecahedronGeometry(0.024, 0);
  gritGeo.scale(1.15, 0.45, 0.95);
  const gritMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.08 });
  const gritCount = 120;
  const gritInst = new THREE.InstancedMesh(gritGeo, gritMat, gritCount);
  const gDummy = new THREE.Object3D();
  const gritPalette = [
    new THREE.Color(0x2a2c2f),
    new THREE.Color(0x3a3b3d),
    new THREE.Color(0x4a4946),
    new THREE.Color(0x1f2022),
  ];
  for (let i = 0; i < gritCount; i++) {
    const onLeftGutter = i < 78;
    const gx = onLeftGutter ? (3.58 + lRand() * 0.5) : (10.95 + lRand() * 0.5);
    const gz = -24 + lRand() * 38;
    const gScale = 0.65 + lRand() * 1.1;
    gDummy.position.set(gx, 0.014, gz);
    gDummy.rotation.set(lRand() * Math.PI, lRand() * Math.PI, lRand() * Math.PI);
    gDummy.scale.set(gScale, gScale * 0.85, gScale * (0.8 + lRand() * 0.5));
    gDummy.updateMatrix();
    gritInst.setMatrixAt(i, gDummy.matrix);
    gritInst.setColorAt(i, gritPalette[Math.floor(lRand() * gritPalette.length)]);
  }
  gritInst.instanceColor.needsUpdate = true;
  gritInst.receiveShadow = true;
  group.add(gritInst);

  // 7. Soaked Oil & Fuel Stain Decals under van & beside fuel pumps
  const oilMat = new THREE.MeshStandardMaterial({
    map: createOilStainTexture(),
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    roughness: 0.08,
    metalness: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  [
    { x: -4.85, z: -4.6, w: 1.65, d: 2.1 },
    { x: 0.55, z: -0.5, w: 1.25, d: 1.35 },
    { x: 0.55, z: -4.6, w: 1.15, d: 1.2 },
  ].forEach((os) => {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(os.w, os.d), oilMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(os.x, 0.015, os.z);
    group.add(decal);
  });

  // 8. South Roadside Rest Spot behind start (wooden picnic table & station mailbox at z = 24..27)
  const restWoodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#5c4a38', 1, 1),
    roughness: 0.88,
  });
  const picnic = new THREE.Group();
  picnic.position.set(-5.5, 0, 26.8);
  picnic.rotation.y = 0.24;
  const tTop = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 1.85), restWoodMat);
  tTop.position.y = 0.74;
  [-0.78, 0.78].forEach((bx) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 1.85), restWoodMat);
    bench.position.set(bx, 0.44, 0);
    picnic.add(bench);
  });
  [-0.65, 0.65].forEach((lz) => {
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), restWoodMat);
    legL.position.set(-0.35, 0.37, lz);
    legL.rotation.z = -0.35;
    const legR = legL.clone();
    legR.position.x = 0.35;
    legR.rotation.z = 0.35;
    picnic.add(legL, legR);
  });
  picnic.add(tTop);
  group.add(picnic);

  const mailboxPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.18, 0.11), restWoodMat);
  mailboxPost.position.set(2.85, 0.59, 24.4);
  const mailboxBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.22, 0.48),
    new THREE.MeshStandardMaterial({ color: 0x2d3238, metalness: 0.6, roughness: 0.45 })
  );
  mailboxBody.position.set(2.85, 1.24, 24.4);
  const mailboxFlag = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.16, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xaa2e24, roughness: 0.5 })
  );
  mailboxFlag.position.set(2.98, 1.32, 24.52);
  group.add(mailboxPost, mailboxBody, mailboxFlag);

  return group;
}

/**
 * Distant undulating mountain ridgeline encircling the Signal Ridge valley.
 */
function createMountainHorizon() {
  const segs = 96;
  const geo = new THREE.CylinderGeometry(178, 178, 26, segs, 1, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0) {
      const ang = Math.atan2(pos.getZ(i), pos.getX(i));
      const ridge =
        Math.sin(ang * 3.0) * 5.2 +
        Math.cos(ang * 7.0 + 1.2) * 2.8 +
        Math.sin(ang * 15.0 + 0.5) * 1.4;
      pos.setY(i, 7.5 + ridge);
    } else {
      pos.setY(i, -1.5);
    }
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0d0e0d,
    side: THREE.BackSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, -15);
  return mesh;
}

export function createEnvironment(renderer, scene, camera) {
  const envGroup = new THREE.Group();

  const sky = createStormSky();
  envGroup.add(sky.mesh);

  const horizon = createMountainHorizon();
  envGroup.add(horizon);

  const ground = createWetGroundSystem(renderer, scene, camera);
  envGroup.add(ground.group);

  const streetlights = createStreetlights();
  envGroup.add(streetlights.group);

  const sign = createSignalRidgeSign();
  envGroup.add(sign);

  const fence = createPastureFence();
  envGroup.add(fence);

  const trees = createPastureTrees(ground.applyWindSway);
  envGroup.add(trees);

  const pastureProps = createPastureProps();
  envGroup.add(pastureProps);

  const groundDetails = createGroundDetails();
  envGroup.add(groundDetails);

  const moths = createLightMoths();
  envGroup.add(moths.points);

  const mist = createGroundMist();
  envGroup.add(mist.group);

  return {
    group: envGroup,
    skyUniforms: sky.uniforms,
    updateReflection: ground.updateReflection,
    updateMist(elapsed) {
      mist.updateMist(elapsed);
      moths.update(elapsed);
    },
    resize: ground.resize,
  };
}
