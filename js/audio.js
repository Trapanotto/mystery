/**
 * Procedural Web Audio API soundscape matching the video:
 * rain ambience, moody ambient bass drone, passing car Doppler,
 * lightning/thunder, UFO FM hum, tractor beam + cow moo, departure whoosh, glitch.
 */
export function createAudioSystem() {
  let ctx = null;
  let masterGain = null;
  let analyserL = null;
  let analyserR = null;
  let dataL = null;
  let dataR = null;
  let enabled = false;

  // Continuous sound nodes
  let rainGain = null;
  let droneGain = null;
  let droneOsc1 = null;
  let droneOsc2 = null;
  let ufoOsc = null;
  let ufoMod = null;
  let ufoGain = null;
  let beamOsc = null;
  let beamGain = null;

  // One-shot trigger tracking per timeline playthrough
  let prevT = -1;
  let carTriggered = false;
  let thunderTriggered = false;
  let cowTriggered = false;
  let exitTriggered = false;
  let glitchTriggered = false;

  function makeNoiseBuffer(durationSec = 3) {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 0.5;
      }
    }
    return buffer;
  }

  function init() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;

    const splitter = ctx.createChannelSplitter(2);
    analyserL = ctx.createAnalyser();
    analyserR = ctx.createAnalyser();
    analyserL.fftSize = 128;
    analyserR.fftSize = 128;
    dataL = new Uint8Array(analyserL.frequencyBinCount);
    dataR = new Uint8Array(analyserR.frequencyBinCount);

    masterGain.connect(splitter);
    splitter.connect(analyserL, 0);
    splitter.connect(analyserR, 1);
    masterGain.connect(ctx.destination);

    // 1. Looping Rain Noise
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = makeNoiseBuffer(4);
    noiseSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1450;
    rainFilter.Q.value = 0.6;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0.24;
    noiseSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(masterGain);
    noiseSrc.start();

    // 2. Moody Low Ambient Drone (A1 + E2)
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 240;
    droneGain = ctx.createGain();
    droneGain.gain.value = 0.14;
    droneOsc1 = ctx.createOscillator();
    droneOsc1.type = 'sawtooth';
    droneOsc1.frequency.value = 55;
    droneOsc2 = ctx.createOscillator();
    droneOsc2.type = 'triangle';
    droneOsc2.frequency.value = 82.41;
    droneOsc1.connect(droneFilter);
    droneOsc2.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(masterGain);
    droneOsc1.start();
    droneOsc2.start();

    // 3. UFO FM Hum (continuous oscillator gated by timeline)
    ufoOsc = ctx.createOscillator();
    ufoOsc.type = 'sine';
    ufoOsc.frequency.value = 118;
    ufoMod = ctx.createOscillator();
    ufoMod.type = 'sine';
    ufoMod.frequency.value = 6.5;
    const ufoModGain = ctx.createGain();
    ufoModGain.gain.value = 24;
    ufoGain = ctx.createGain();
    ufoGain.gain.value = 0.0;
    ufoMod.connect(ufoModGain);
    ufoModGain.connect(ufoOsc.frequency);
    ufoOsc.connect(ufoGain);
    ufoGain.connect(masterGain);
    ufoOsc.start();
    ufoMod.start();

    // 4. Tractor Beam Shimmer
    beamOsc = ctx.createOscillator();
    beamOsc.type = 'triangle';
    beamOsc.frequency.value = 246;
    beamGain = ctx.createGain();
    beamGain.gain.value = 0.0;
    beamOsc.connect(beamGain);
    beamGain.connect(masterGain);
    beamOsc.start();
  }

  function triggerCarPass() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(3.2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(950, now + 1.4);
    filter.frequency.exponentialRampToValueAtTime(140, now + 3.0);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.32, now + 1.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 3.1);
  }

  function triggerThunder() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(4.0);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + 2.8);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.65, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.6);

    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 3.8);
  }

  function triggerCowMoo() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(148, now);
    osc.frequency.linearRampToValueAtTime(168, now + 0.45);
    osc.frequency.linearRampToValueAtTime(118, now + 1.85);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = 380;
    formant.Q.value = 2.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.9);

    osc.connect(formant);
    formant.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 2.0);
  }

  function triggerDepartureWhoosh() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(2.4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.9);
    filter.frequency.exponentialRampToValueAtTime(180, now + 2.2);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.36, now + 0.65);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);

    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 2.4);
  }

  function triggerGlitchStatic() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.9);
  }

  function setEnabled(nextState) {
    enabled = nextState;
    if (enabled) {
      init();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume();
      }
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(0.75, ctx.currentTime, 0.08);
      }
    } else if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.08);
    }
    return enabled;
  }

  function resetTriggers() {
    carTriggered = false;
    thunderTriggered = false;
    cowTriggered = false;
    exitTriggered = false;
    glitchTriggered = false;
  }

  function update(t, isPlaying) {
    if (Math.abs(t - prevT) > 0.6 || t < prevT) {
      resetTriggers();
    }
    prevT = t;

    if (!ctx || !enabled) return;

    const now = ctx.currentTime;
    if (!isPlaying) {
      ufoGain.gain.setTargetAtTime(0, now, 0.08);
      beamGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    // Continuous UFO & Tractor Beam modulation
    const ufoActive = t >= 45.5 && t <= 64.5;
    ufoGain.gain.setTargetAtTime(ufoActive ? 0.14 : 0.0, now, 0.25);

    const beamActive = t >= 53.3 && t <= 58.9;
    beamGain.gain.setTargetAtTime(beamActive ? 0.11 : 0.0, now, 0.15);

    // One-shot cues
    if (!carTriggered && t >= 17.6 && t < 18.4) {
      carTriggered = true;
      triggerCarPass();
    }
    if (!thunderTriggered && t >= 41.7 && t < 42.3) {
      thunderTriggered = true;
      triggerThunder();
    }
    if (!cowTriggered && t >= 55.0 && t < 55.6) {
      cowTriggered = true;
      triggerCowMoo();
    }
    if (!exitTriggered && t >= 59.8 && t < 60.4) {
      exitTriggered = true;
      triggerDepartureWhoosh();
    }
    if (!glitchTriggered && t >= 70.6 && t < 71.2) {
      glitchTriggered = true;
      triggerGlitchStatic();
    }
  }

  function getLevels(t) {
    if (ctx && enabled && analyserL && analyserR) {
      analyserL.getByteFrequencyData(dataL);
      analyserR.getByteFrequencyData(dataR);
      let sumL = 0, sumR = 0;
      for (let i = 0; i < dataL.length; i++) {
        sumL += dataL[i];
        sumR += dataR[i];
      }
      const l = Math.min(1, (sumL / (dataL.length * 140)));
      const r = Math.min(1, (sumR / (dataR.length * 140)));
      return { left: l, right: r };
    }

    // Subtle procedural fallback visualization when muted so HUD meters look alive
    const base = 0.22 + Math.sin(t * 7.3) * 0.08 + Math.cos(t * 13.1) * 0.05;
    const carBoost = t > 17.5 && t < 21.5 ? 0.35 * Math.sin(((t - 17.5) / 4) * Math.PI) : 0;
    const thunderBoost = t > 41.7 && t < 44.5 ? 0.45 * Math.exp(-(t - 41.7) * 0.9) : 0;
    const beamBoost = t > 53.5 && t < 59.0 ? 0.32 : 0;
    const level = Math.min(0.95, base + carBoost + thunderBoost + beamBoost);
    return {
      left: Math.max(0.1, level + Math.sin(t * 19.0) * 0.06),
      right: Math.max(0.1, level + Math.cos(t * 17.0) * 0.06),
    };
  }

  let radioPlaying = false;
  let radioGainNode = null;
  let radioStaticSrc = null;
  let radioToneOsc = null;
  let radioLfo = null;

  function playClick() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  function playBreaker() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  function playFootstep(sprinting = false) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = sprinting ? 780 : 620;
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(sprinting ? 0.12 : 0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.09);
  }

  function playPhonePickup() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sine';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(350, now);
    oscA.frequency.linearRampToValueAtTime(295, now + 1.2);
    oscB.frequency.setValueAtTime(440, now);
    oscB.frequency.linearRampToValueAtTime(610, now + 1.2);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.06);
    g.gain.setValueAtTime(0.1, now + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    oscA.connect(g);
    oscB.connect(g);
    g.connect(masterGain);
    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 1.55);
    oscB.stop(now + 1.55);
  }

  function toggleRadio() {
    radioPlaying = !radioPlaying;
    if (!ctx || !enabled) return radioPlaying;
    const now = ctx.currentTime;

    if (radioPlaying) {
      radioGainNode = ctx.createGain();
      radioGainNode.gain.setValueAtTime(0.001, now);
      radioGainNode.gain.linearRampToValueAtTime(0.16, now + 0.12);
      radioGainNode.connect(masterGain);

      radioStaticSrc = ctx.createBufferSource();
      radioStaticSrc.buffer = makeNoiseBuffer(3);
      radioStaticSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 2.8;
      radioStaticSrc.connect(bp);
      bp.connect(radioGainNode);
      radioStaticSrc.start(now);

      radioToneOsc = ctx.createOscillator();
      radioToneOsc.type = 'sine';
      radioToneOsc.frequency.value = 720;
      radioLfo = ctx.createOscillator();
      radioLfo.type = 'square';
      radioLfo.frequency.value = 3.2;
      const toneGate = ctx.createGain();
      toneGate.gain.value = 0.0;
      const lfoScale = ctx.createGain();
      lfoScale.gain.value = 0.06;
      radioLfo.connect(lfoScale);
      lfoScale.connect(toneGate.gain);
      radioToneOsc.connect(toneGate);
      toneGate.connect(radioGainNode);
      radioToneOsc.start(now);
      radioLfo.start(now);
    } else if (radioGainNode) {
      radioGainNode.gain.setTargetAtTime(0.0001, now, 0.06);
      const oldSrc = radioStaticSrc;
      const oldOsc = radioToneOsc;
      const oldLfo = radioLfo;
      setTimeout(() => {
        try { oldSrc?.stop(); } catch {}
        try { oldOsc?.stop(); } catch {}
        try { oldLfo?.stop(); } catch {}
      }, 220);
      radioStaticSrc = null;
      radioToneOsc = null;
      radioLfo = null;
      radioGainNode = null;
    }
    return radioPlaying;
  }

  function playCashRegister() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    // Metallic drawer slide + bell ding
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(0.18);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    const gSlide = ctx.createGain();
    gSlide.gain.setValueAtTime(0.14, now);
    gSlide.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(bp);
    bp.connect(gSlide);
    gSlide.connect(masterGain);
    src.start(now);
    src.stop(now + 0.16);

    const bell = ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(2150, now + 0.05);
    const gBell = ctx.createGain();
    gBell.gain.setValueAtTime(0.001, now);
    gBell.gain.linearRampToValueAtTime(0.18, now + 0.06);
    gBell.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    bell.connect(gBell);
    gBell.connect(masterGain);
    bell.start(now + 0.05);
    bell.stop(now + 0.58);
  }

  function playShutter() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(0.08);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(hp);
    hp.connect(g);
    g.connect(masterGain);
    src.start(now);
    src.stop(now + 0.06);
  }

  function playHazardTick() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  return {
    setEnabled,
    isEnabled: () => enabled,
    triggerThunder,
    triggerCowMoo,
    playClick,
    playBreaker,
    playFootstep,
    playPhonePickup,
    playCashRegister,
    playShutter,
    playHazardTick,
    toggleRadio,
    isRadioPlaying: () => radioPlaying,
    update,
    getLevels,
  };
}
