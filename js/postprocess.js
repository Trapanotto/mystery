import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const BodycamShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGlitch: { value: 0 },
    uFade: { value: 0 },
    uBarrel: { value: -0.055 },
    uAspect: { value: 1.777 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGlitch;
    uniform float uFade;
    uniform float uBarrel;
    uniform float uAspect;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    vec2 barrelDistort(vec2 uv, float k) {
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      return 0.5 + c * (1.0 + k * r2);
    }

    // Sparse, subtle lens raindrops along the outer border (keeping center crisp)
    vec3 lensDropletOffset(vec2 uv, float t) {
      float edgeMask = smoothstep(0.30, 0.52, length(uv - 0.5));
      if (edgeMask <= 0.01) return vec3(0.0);

      vec2 grid = vec2(9.0 * uAspect, 9.0);
      vec2 st = uv * grid;
      st.y += t * 0.22;

      vec2 cell = floor(st);
      vec2 local = fract(st) - 0.5;
      float h = rand(cell);
      if (h < 0.72) return vec3(0.0);

      vec2 dropCenter = vec2((rand(cell + 1.3) - 0.5) * 0.45, (rand(cell + 4.7) - 0.5) * 0.35);
      vec2 d = local - dropCenter;
      d.y *= 0.72; // Slightly vertical teardrop shape
      float r = 0.09 + rand(cell + 7.1) * 0.07;
      float dist = length(d);
      if (dist > r) return vec3(0.0);

      float mask = smoothstep(r, r * 0.35, dist) * edgeMask;
      vec2 refr = normalize(d + 0.0001) * (dist / r) * mask * 0.014;
      float glint = pow(max(0.0, 1.0 - dist / r), 2.5) * mask * 0.04;
      return vec3(refr, glint);
    }

    void main() {
      vec2 uv = barrelDistort(vUv, uBarrel);

      // Subtle horizontal scan tearing during glitch moments
      float slice = floor(uv.y * 42.0 + uTime * 19.0);
      float tearChance = step(1.0 - uGlitch * 0.65, rand(vec2(slice, floor(uTime * 28.0))));
      float tearOffset = (rand(vec2(slice * 3.1, uTime)) - 0.5) * 0.08 * uGlitch * tearChance;
      uv.x += tearOffset;

      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      vec3 drop = lensDropletOffset(uv, uTime);
      vec2 sampleUv = clamp(uv - drop.xy, 0.0, 1.0);

      // Edge + glitch chromatic aberration
      vec2 centered = sampleUv - 0.5;
      float radial = dot(centered, centered);
      float chroma = 0.0014 * radial + uGlitch * 0.011;

      float r = texture2D(tDiffuse, clamp(sampleUv + vec2(chroma, 0.0), 0.0, 1.0)).r;
      float g = texture2D(tDiffuse, sampleUv).g;
      float b = texture2D(tDiffuse, clamp(sampleUv - vec2(chroma, 0.0), 0.0, 1.0)).b;
      vec3 col = vec3(r, g, b) + drop.z;

      // Subtle horizontal anamorphic lens halation on bright emissive highlights
      vec3 h1 = texture2D(tDiffuse, clamp(sampleUv + vec2(0.012, 0.0), 0.0, 1.0)).rgb
              + texture2D(tDiffuse, clamp(sampleUv - vec2(0.012, 0.0), 0.0, 1.0)).rgb;
      vec3 h2 = texture2D(tDiffuse, clamp(sampleUv + vec2(0.026, 0.0), 0.0, 1.0)).rgb
              + texture2D(tDiffuse, clamp(sampleUv - vec2(0.026, 0.0), 0.0, 1.0)).rgb;
      vec3 brightStreak = max(h1 * 0.5 - 0.72, 0.0) * 0.16 + max(h2 * 0.5 - 0.76, 0.0) * 0.11;
      col += brightStreak * vec3(0.88, 0.94, 1.08);

      // Subtle filmic split-tone grading (cool slate shadows, warm amber highlights) & soft S-curve
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.94, 0.98, 1.05);
      vec3 highlightTint = vec3(1.03, 1.0, 0.94);
      col *= mix(shadowTint, highlightTint, smoothstep(0.08, 0.72, lum));
      vec3 scurve = col * col * (3.0 - 2.0 * col);
      col = mix(col, scurve, 0.14);

      // Subtle bodycam sensor grain + very fine scanlines
      float grain = (rand(sampleUv * 320.0 + fract(uTime * 17.3)) - 0.5) * (0.02 + uGlitch * 0.14);
      float scan = sin(sampleUv.y * 920.0) * 0.0035;
      col += grain - scan;

      // Subtle corner vignette
      float vig = smoothstep(0.95, 0.34, length(uv - 0.5));
      col *= mix(0.68, 1.0, vig);

      // End sequence blackout fade
      col *= (1.0 - clamp(uFade, 0.0, 1.0));

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export function createPostProcessing(renderer, scene, camera) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = renderer.getPixelRatio();

  // 4x WebGL2 MSAA render target eliminates jagged aliasing on wires, fences, poles, and edges
  const msaaTarget = new THREE.WebGLRenderTarget(
    Math.floor(width * dpr),
    Math.floor(height * dpr),
    {
      type: THREE.HalfFloatType,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0,
    }
  );

  const composer = new EffectComposer(renderer, msaaTarget);
  composer.setPixelRatio(dpr);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const gtaoPass = new GTAOPass(scene, camera, width, height);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = 0.78;
  gtaoPass.updateGtaoMaterial({
    radius: 0.42,
    distanceExponent: 1.8,
    thickness: 1.0,
    scale: 1.1,
    samples: 12,
    distanceFallOff: 1.0,
    screenSpaceRadius: false,
  });
  gtaoPass.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 4,
    radiusExponent: 1,
    rings: 2,
    samples: 12,
  });
  composer.addPass(gtaoPass);

  // Restrict GTAO depth/normal pass strictly to opaque solid world geometry so
  // additive glow sprites, mist billboards, rain, beams, glass & sky never cast AO boxes
  const origRenderOverride = gtaoPass.renderOverride.bind(gtaoPass);
  gtaoPass.renderOverride = (r, overrideMaterial, renderTarget, clearColor, clearAlpha) => {
    const hidden = [];
    scene.traverse((obj) => {
      if (!obj.visible) return;
      if (
        obj.isSprite ||
        obj.isPoints ||
        obj.isLine ||
        (obj.isMesh && obj.material && !Array.isArray(obj.material) && (
          obj.material.transparent ||
          obj.material.alphaTest > 0 ||
          obj.material.depthWrite === false ||
          obj.material.side === THREE.BackSide
        ))
      ) {
        obj.visible = false;
        hidden.push(obj);
      }
    });
    origRenderOverride(r, overrideMaterial, renderTarget, clearColor, clearAlpha);
    for (let i = 0; i < hidden.length; i++) {
      hidden[i].visible = true;
    }
  };

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.4,  // strength
    0.65, // radius
    0.74  // threshold
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const bodycamPass = new ShaderPass(BodycamShader);
  bodycamPass.uniforms.uAspect.value = width / Math.max(1, height);
  composer.addPass(bodycamPass);
  composer.setSize(width, height);

  let extraGlitch = 0;

  function setExtraGlitch(val) {
    extraGlitch = THREE.MathUtils.clamp(val, 0, 1);
  }

  function update(t, elapsed) {
    bodycamPass.uniforms.uTime.value = elapsed;

    let glitch = extraGlitch;
    if (t >= 54.0 && t <= 58.6) {
      glitch = Math.max(glitch, 0.08 + Math.max(0, Math.sin(t * 21.0)) * 0.14);
    }
    if (t >= 70.3 && t <= 72.0) {
      const u = (t - 70.3) / 1.7;
      glitch = Math.max(glitch, 0.25 + u * 0.85);
    }
    bodycamPass.uniforms.uGlitch.value = glitch;

    const fade = t > 71.15 ? THREE.MathUtils.clamp((t - 71.15) / 0.7, 0, 1) : 0;
    bodycamPass.uniforms.uFade.value = fade;
  }

  function resize(w, h) {
    composer.setSize(w, h);
    gtaoPass.setSize(w, h);
    bloomPass.setSize(w, h);
    bodycamPass.uniforms.uAspect.value = w / Math.max(1, h);
  }

  return { composer, update, setExtraGlitch, resize };
}
