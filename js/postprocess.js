import {configureBuffers,directLens} from './frameBudget.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const BodycamShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSimpleLens: { value: false },
    uSceneInput: { value: false },
    uTime: { value: 0 },
    uGlitch: { value: 0 },
    uDepthTint: { value: 0 },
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
    uniform bool uSimpleLens;
    uniform bool uSceneInput;
    uniform float uTime;
    uniform float uGlitch;
    uniform float uDepthTint;
    uniform float uFade;
    uniform float uBarrel;
    uniform float uAspect;
    varying vec2 vUv;

    // In the lean profile, sample the HDR scene directly. Grade the
    // display colour just as in the separate OutputPass used with bloom.
    vec3 lensSample(vec2 uv) {
      vec4 pixel = texture2D(tDiffuse, uv);
      if (!uSceneInput) return pixel.rgb;
      #ifdef TONE_MAPPING
        pixel.rgb = toneMapping(pixel.rgb);
      #endif
      return linearToOutputTexel(pixel).rgb;
    }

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

      float mask = (1.0 - smoothstep(r * 0.35, r, dist)) * edgeMask;
      vec2 refr = normalize(d + 0.0001) * (dist / r) * mask * 0.014;
      float glint = pow(max(0.0, 1.0 - dist / r), 2.5) * mask * 0.04;
      return vec3(refr, glint);
    }

    void main() {
      vec2 uv = barrelDistort(vUv, uBarrel);

      // Subtle horizontal scan tearing during glitch moments
      if (uGlitch > 0.0) {
        float slice = floor(uv.y * 42.0 + uTime * 19.0);
        float tearChance = step(1.0 - uGlitch * 0.65, rand(vec2(slice, floor(uTime * 28.0))));
        float tearOffset = (rand(vec2(slice * 3.1, uTime)) - 0.5) * 0.08 * uGlitch * tearChance;
        uv.x += tearOffset;
      }

      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      if(uDepthTint>0.){
        uv+=uDepthTint*.0024*vec2(sin(uv.y*37.+uTime*1.7),cos(uv.x*31.+uTime));
      }
      vec3 drop = lensDropletOffset(uv, uTime)*(1.-uDepthTint);
      vec2 sampleUv = clamp(uv - drop.xy, 0.0, 1.0);

      // Uniform branches allow live profile changes without recompiling.
      // Keep the signal interference visible even on the speed profile.
      vec3 col = lensSample(sampleUv);
      if (!uSimpleLens || uGlitch > 0.0) {
        vec2 centered = sampleUv - 0.5;
        float chroma = 0.0014 * dot(centered, centered) + uGlitch * 0.011;
        col.r = lensSample(clamp(sampleUv + vec2(chroma, 0.0), 0.0, 1.0)).r;
        col.b = lensSample(clamp(sampleUv - vec2(chroma, 0.0), 0.0, 1.0)).b;
      }
      col += drop.z;

      if (!uSimpleLens) {
        // Subtle horizontal anamorphic lens halation on bright emissive highlights
        vec3 h1 = lensSample(clamp(sampleUv + vec2(0.012, 0.0), 0.0, 1.0))
                + lensSample(clamp(sampleUv - vec2(0.012, 0.0), 0.0, 1.0));
        vec3 h2 = lensSample(clamp(sampleUv + vec2(0.026, 0.0), 0.0, 1.0))
                + lensSample(clamp(sampleUv - vec2(0.026, 0.0), 0.0, 1.0));
        vec3 brightStreak = max(h1 * 0.5 - 0.72, 0.0) * 0.16 + max(h2 * 0.5 - 0.76, 0.0) * 0.11;
        col += brightStreak * vec3(0.88, 0.94, 1.08);
      }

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
      float vig = 1.0 - smoothstep(0.34, 0.95, length(uv - 0.5));
      col *= mix(0.68, 1.0, vig);

      if(uDepthTint>0.){
        float shafts=pow(.5+.5*sin(uv.x*41.+sin(uv.x*16.+uTime*.7)+uv.y*2.),4.);
        vec3 submerged=col*vec3(.49,.84,.88)+vec3(.015,.09,.11)*(1.+shafts*uv.y);
        col=mix(col,submerged,uDepthTint);
      }
      // End sequence blackout fade
      col *= (1.0 - clamp(uFade, 0.0, 1.0));

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export function createPostProcessing(renderer, scene, camera, initial) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = renderer.getPixelRatio();

  // 2x WebGL2 MSAA render target eliminates jagged aliasing on wires, fences, poles, and edges
  const msaaTarget = new THREE.WebGLRenderTarget(
    Math.floor(width * dpr),
    Math.floor(height * dpr),
    {
      type: THREE.HalfFloatType,
      samples: initial.samples,
    }
  );

  const composer = new EffectComposer(renderer, msaaTarget);
  // Pass physical pixels consistently so a density change only resizes once.
  composer.setPixelRatio(1);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const bodycamPass = new ShaderPass(BodycamShader);
  bodycamPass.uniforms.uAspect.value = width / Math.max(1, height);
  composer.addPass(bodycamPass);

  let extraGlitch = 0;

  function setExtraGlitch(val) {
    extraGlitch = THREE.MathUtils.clamp(val, 0, 1);
  }

  function update(t, elapsed, immersion=0) {
    bodycamPass.uniforms.uDepthTint.value=immersion;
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

  // Keep the output pass available for live switches back to full detail.
  // A later profile switch may happen while the detail modules are in flight.
  let ao=null,loading=false,current=initial,w=width,h=height;
  let buffers=configureBuffers(composer,null,null,initial);
  async function enableDetails(startup){
    loading=true;
    const manager=THREE.DefaultLoadingManager;
    if(startup)manager.itemStart('detailPasses.js');
    try{
      const {detailPasses}=await import('./detailPasses.js');
      if(!current.ao&&!current.bloom)return;
      const {gtaoPass,bloomPass}=detailPasses(scene,camera,w,h);
      buffers=configureBuffers(composer,gtaoPass,bloomPass,current);
      composer.insertPass(gtaoPass,1);
      composer.insertPass(bloomPass,2);
      ao=gtaoPass;
      buffers.resize(w,h,current);
    }catch(error){
      console.warn('Zusätzliche Grafikeffekte nicht verfügbar',error);
    }finally{
      loading=false;
      if(startup)manager.itemEnd('detailPasses.js');
    }
  }
  function resize(nextWidth,nextHeight,config,startup=false) {
    w=nextWidth;h=nextHeight;current=config;
    buffers.resize(w,h,config);
    if(!ao&&!loading&&(config.ao||config.bloom))enableDetails(startup);
    outputPass.enabled=!directLens(config);
    bodycamPass.uniforms.uSceneInput.value=!outputPass.enabled;
    bodycamPass.uniforms.uSimpleLens.value=!!config.simpleLens;
    bodycamPass.uniforms.uAspect.value=w/Math.max(1,h);
  }

  resize(width,height,initial,true);
  return {composer, update, setExtraGlitch, resize,prepare:()=>buffers.prepare(),get ao(){return ao}};
}
