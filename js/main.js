import * as THREE from 'three';
import { createEnvironment } from './environment.js';
import { createGasStation } from './gasStation.js';
import { createVehicles } from './vehicles.js';
import { createUfoAndCow } from './ufoAndCow.js';
import { createWeather } from './weather.js';
import { createPostProcessing } from './postprocess.js';
import { createAudioSystem } from './audio.js';
import { evaluateCinematicCamera, TIMELINE_DURATION } from './timeline.js';
import { createHudController } from './hud.js';
import { createWorldExpansion } from './worldExpansion.js';

const PLAYER_EYE_HEIGHT = 1.65;
const PLAYER_RADIUS = 0.36;
const BASE_FOV = 62;
const ZOOM_FOV = 26;

// Static AABB colliders (leaves shop doorway z = -7.25..-9.0 open when door is open!)
const COLLIDERS = [
  // Building outer walls & storefront glass
  { minX: -14.98, maxX: -14.62, minZ: -9.2, maxZ: 6.5 },   // Back wall
  { minX: -14.9,  maxX: -9.05,  minZ: 6.32, maxZ: 6.68 },  // Left wall
  { minX: -14.9,  maxX: -9.05,  minZ: -9.38, maxZ: -9.02 },// Right wall
  { minX: -9.38,  maxX: -9.02,  minZ: -1.25, maxZ: 6.55 }, // Front solid wall
  { minX: -9.35,  maxX: -9.05,  minZ: -7.25, maxZ: -1.25 },// Storefront glass bays
  // Shop interior furniture
  { minX: -11.78, maxX: -10.82, minZ: -6.3, maxZ: -1.9 },  // Counter
  { minX: -14.44, maxX: -13.96, minZ: -6.7, maxZ: -1.5 },  // Back shelves
  { minX: -14.51, maxX: -13.69, minZ: -8.52, maxZ: -7.08 },// Beverage cooler fridge
  { minX: -11.68, maxX: -11.12, minZ: -7.85, maxZ: -6.55 },// Wire rack
  // Forecourt props, landmarks & vehicles
  { minX: -9.0,   maxX: -8.04,  minZ: 1.81, maxZ: 3.29 },  // ICE cooler
  { minX: -8.95,  maxX: -8.25,  minZ: 0.25, maxZ: 0.98 },  // Stacked tires
  { minX: -8.2,   maxX: -7.0,   minZ: 6.2,  maxZ: 7.4 },   // Payphone booth
  { minX: 2.65,   maxX: 3.15,   minZ: 7.15, maxZ: 7.65 },  // Price pylon pole
  { minX: -5.88,  maxX: -3.82,  minZ: -6.12, maxZ: -1.52 },// NIGHT FREQUENCY van
  { minX: -0.98,  maxX: 0.38,   minZ: -7.65, maxZ: 2.15 }, // Pump island & pumps
  // Expanded map landmarks (Barn walls with open front gate, tractor, radio tower/shed, service yard, cruiser)
  { minX: 29.7,   maxX: 38.3,   minZ: -31.4, maxZ: -31.0 }, // Barn back wall
  { minX: 29.7,   maxX: 30.05,  minZ: -31.4, maxZ: -20.6 }, // Barn left wall
  { minX: 37.95,  maxX: 38.3,   minZ: -31.4, maxZ: -20.6 }, // Barn right wall
  { minX: 29.7,   maxX: 32.25,  minZ: -21.0, maxZ: -20.6 }, // Barn front left jamb
  { minX: 35.75,  maxX: 38.3,   minZ: -21.0, maxZ: -20.6 }, // Barn front right jamb
  { minX: 25.0,   maxX: 27.4,   minZ: -21.0, maxZ: -17.9 }, // Tractor
  { minX: -35.95, maxX: -32.05, minZ: -19.75, maxZ: -16.25 }, // Radio relay shed
  { minX: -38.0,  maxX: -35.6,  minZ: -19.2, maxZ: -16.8 }, // Radio lattice tower base
  { minX: -18.25, maxX: -16.55, minZ: 2.45,  maxZ: 4.75 },  // Dumpster
  { minX: -16.7,  maxX: -15.7,  minZ: -5.6,  maxZ: -3.4 },  // Propane cage
  { minX: -25.15, maxX: -21.85, minZ: -4.85, maxZ: -1.15 }, // Tool shed
  { minX: -25.0,  maxX: -22.0,  minZ: 9.8,   maxZ: 15.2 },  // Pickup truck
  { minX: 8.2,    maxX: 10.4,   minZ: -50.4, maxZ: -45.6 }, // Sheriff cruiser UNIT 4412
];

const DOOR_COLLIDER = { minX: -9.35, maxX: -9.05, minZ: -9.0, maxZ: -7.25 };

function resolveBox(pos, box) {
  const cx = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
  const cz = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const distSq = dx * dx + dz * dz;

  if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const push = PLAYER_RADIUS - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    } else {
      const dLeft = Math.abs(pos.x - box.minX);
      const dRight = Math.abs(box.maxX - pos.x);
      const dFront = Math.abs(pos.z - box.minZ);
      const dBack = Math.abs(box.maxZ - pos.z);
      const m = Math.min(dLeft, dRight, dFront, dBack);
      if (m === dLeft) pos.x = box.minX - PLAYER_RADIUS;
      else if (m === dRight) pos.x = box.maxX + PLAYER_RADIUS;
      else if (m === dFront) pos.z = box.minZ - PLAYER_RADIUS;
      else pos.z = box.maxZ + PLAYER_RADIUS;
    }
  }
}

function resolvePlayerCollisions(pos, doorOpen) {
  pos.x = THREE.MathUtils.clamp(pos.x, -56, 74);
  pos.z = THREE.MathUtils.clamp(pos.z, -112, 48);

  for (const box of COLLIDERS) {
    resolveBox(pos, box);
  }
  if (!doorOpen) {
    resolveBox(pos, DOOR_COLLIDER);
  }
}

function createNightStormEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c0e11);

  const domeGeo = new THREE.SphereGeometry(20, 16, 12);
  const domeMat = new THREE.MeshBasicMaterial({ color: 0x1a1e24, side: THREE.BackSide });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(dome);

  const coolCard = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 3),
    new THREE.MeshBasicMaterial({ color: 0x9ec4de, side: THREE.DoubleSide })
  );
  coolCard.position.set(-4, 5, 0);
  coolCard.rotation.x = Math.PI / 2;
  envScene.add(coolCard);

  const amberMat = new THREE.MeshBasicMaterial({ color: 0xd9863b, side: THREE.DoubleSide });
  const amberGeo = new THREE.PlaneGeometry(2.5, 2.5);
  [-2, -10, 6].forEach((zPos) => {
    const card = new THREE.Mesh(amberGeo, amberMat);
    card.position.set(6, 4.5, zPos);
    card.lookAt(0, 0, 0);
    envScene.add(card);
  });

  const envRT = pmrem.fromScene(envScene, 0.045);

  domeGeo.dispose();
  domeMat.dispose();
  coolCard.geometry.dispose();
  coolCard.material.dispose();
  amberGeo.dispose();
  amberMat.dispose();
  pmrem.dispose();

  return envRT.texture;
}

function init() {
  const container = document.getElementById('canvas-container');

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Scene & Atmospheric Exponential Fog
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x13120f);
  scene.fog = new THREE.FogExp2(0x181713, 0.022);
  scene.environment = createNightStormEnvMap(renderer);
  scene.environmentIntensity = 0.65;

  // Bodycam Wide-Angle Camera — start in walkable forecourt framing the gas station
  const camera = new THREE.PerspectiveCamera(
    BASE_FOV,
    window.innerWidth / window.innerHeight,
    0.1,
    260
  );
  camera.position.set(2.2, PLAYER_EYE_HEIGHT, 11.5);
  camera.lookAt(-3.2, 1.9, -2.5);

  // Base Ambient & Moonlight Fill
  const hemiLight = new THREE.HemisphereLight(0x4b5563, 0x221f19, 0.42);
  scene.add(hemiLight);

  const moonDir = new THREE.DirectionalLight(0x7c8ea6, 0.35);
  moonDir.position.set(-18, 28, 16);
  moonDir.castShadow = true;
  moonDir.shadow.mapSize.set(2048, 2048);
  moonDir.shadow.bias = -0.0004;
  moonDir.shadow.normalBias = 0.025;
  moonDir.shadow.camera.near = 2;
  moonDir.shadow.camera.far = 70;
  moonDir.shadow.camera.left = -25;
  moonDir.shadow.camera.right = 25;
  moonDir.shadow.camera.top = 25;
  moonDir.shadow.camera.bottom = -25;
  scene.add(moonDir);

  // Tactical Bodycam Flashlight (SpotLight following camera with subtle damping & dynamic shadows)
  const flashlight = new THREE.SpotLight(0xeef6ff, 0, 34, 0.44, 0.55, 1.3);
  flashlight.castShadow = false;
  flashlight.shadow.mapSize.set(512, 512);
  flashlight.shadow.bias = -0.0008;
  flashlight.shadow.normalBias = 0.02;
  flashlight.shadow.camera.near = 0.35;
  flashlight.shadow.camera.far = 32;
  const flashTarget = new THREE.Object3D();
  scene.add(flashlight, flashTarget);
  flashlight.target = flashTarget;
  let flashlightOn = false;

  // World Modules
  const env = createEnvironment(renderer, scene, camera);
  scene.add(env.group);

  const gasStation = createGasStation();
  scene.add(gasStation.group);

  const vehicles = createVehicles();
  scene.add(vehicles.group);

  const ufoAndCow = createUfoAndCow();
  scene.add(ufoAndCow.group);

  const weather = createWeather();
  scene.add(weather.group);

  const worldExpansion = createWorldExpansion();
  scene.add(worldExpansion.group);

  // Post-processing, Audio, HUD
  const post = createPostProcessing(renderer, scene, camera);
  const audio = createAudioSystem();
  const hud = createHudController();

  // Playback & Camera State (Free Explore enabled by default)
  let timelineTime = 0;
  let isPlaying = true;
  let exploreMode = true;
  let targetFov = BASE_FOV;
  let seatedOnBench = false;
  let capturePhotoRequested = false;

  // Investigation Evidence Log (12 key clues)
  const TOTAL_CLUES = 12;
  const discoveredClues = new Set();
  function logClue(id, message) {
    if (!discoveredClues.has(id)) {
      discoveredClues.add(id);
      hud.setEvidenceCount(discoveredClues.size, TOTAL_CLUES);
      hud.showToast(`LOG [${discoveredClues.size}/${TOTAL_CLUES}]: ${message}`);
    } else {
      hud.showToast(message);
    }
  }

  // Free Explore FPS State
  const keys = new Set();
  const playerPos = new THREE.Vector3(2.2, PLAYER_EYE_HEIGHT, 11.5);
  const velocity = new THREE.Vector3();
  let verticalVel = 0;
  let onGround = true;
  let landingDip = 0;
  let walkPhase = 0;
  let lastStepIndex = 0;
  let yaw = 0;
  let pitch = 0;
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  function syncYawPitchFromCamera() {
    const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    yaw = euler.y;
    pitch = euler.x;
  }
  syncYawPitchFromCamera();

  // UI Bindings
  const btnPlay = document.getElementById('btn-play');
  const btnReplay = document.getElementById('btn-replay');
  const btnAudio = document.getElementById('btn-audio');
  const btnMode = document.getElementById('btn-mode');
  const btnFlashlight = document.getElementById('btn-flashlight');
  const btnPhoto = document.getElementById('btn-photo');
  const btnLightning = document.getElementById('btn-lightning');
  const btnUfo = document.getElementById('btn-ufo');
  const btnHudToggle = document.getElementById('btn-hud-toggle');
  const sliderEl = document.getElementById('timeline-slider');
  const exploreHint = document.getElementById('explore-hint');
  const crosshair = document.getElementById('crosshair');

  function updatePlayButton() {
    btnPlay.textContent = isPlaying ? '❚❚ Pause' : '▶ Play';
  }

  function updateExploreUi() {
    btnMode.textContent = exploreMode ? '🕹 Frei begehbar' : '🎥 Cinematic';
    btnMode.classList.toggle('active', exploreMode);
    btnFlashlight.classList.toggle('hidden', !exploreMode);
    btnPhoto.classList.toggle('hidden', !exploreMode);
    btnLightning.classList.toggle('hidden', !exploreMode);
    btnUfo.classList.toggle('hidden', !exploreMode);
    exploreHint.classList.toggle('hidden', !exploreMode || document.pointerLockElement === renderer.domElement);
    crosshair.classList.toggle('hidden', !exploreMode || document.pointerLockElement !== renderer.domElement);
    if (!exploreMode) {
      hud.setInteractPrompt('');
    }
  }

  function toggleFlashlight() {
    flashlightOn = !flashlightOn;
    btnFlashlight.classList.toggle('active', flashlightOn);
    btnFlashlight.textContent = flashlightOn ? '🔦 Licht An' : '🔦 Licht';
    audio.playClick();
  }

  function requestPhoto() {
    capturePhotoRequested = true;
    audio.playShutter();
  }

  function triggerLightningNow() {
    weather.triggerManualLightning(performance.now() * 0.001);
    audio.triggerThunder();
  }

  function triggerUfoNow() {
    timelineTime = 45.5;
    isPlaying = true;
    updatePlayButton();
    hud.showToast('RADAR: UNBEKANNTES FLUGOBJEKT IM ANFLUG');
  }

  function standUpFromBench() {
    if (!seatedOnBench) return;
    seatedOnBench = false;
    playerPos.set(-7.65, PLAYER_EYE_HEIGHT, -3.7);
    velocity.set(0, 0, 0);
  }

  // Diegetic [E] World Interactions (13 interactive points across gas station, vehicles & pasture)
  const interactables = [
    {
      pos: new THREE.Vector3(-9.16, 1.4, -8.12),
      range: 2.8,
      getLabel: () => `[E] Shop-Tür ${gasStation.isDoorOpen() ? 'schließen' : 'öffnen'}`,
      onTrigger: () => {
        const next = !gasStation.isDoorOpen();
        gasStation.setDoorOpen(next);
        audio.playClick();
        hud.showToast(next ? 'SHOP-TÜR GEÖFFNET' : 'SHOP-TÜR GESCHLOSSEN');
      },
    },
    {
      pos: new THREE.Vector3(-8.96, 1.65, -0.65),
      range: 2.8,
      getLabel: () => `[E] Stromkreis ${gasStation.isPowerOn() ? 'ausschalten' : 'einschalten'}`,
      onTrigger: () => {
        const next = !gasStation.isPowerOn();
        gasStation.setPower(next);
        audio.playBreaker();
        hud.showToast(`HAUPTSCHALTER: STROM ${next ? 'EIN' : 'AUS'}`);
      },
    },
    {
      pos: new THREE.Vector3(-11.2, 1.15, -3.4),
      range: 1.95,
      getLabel: () => `[E] Funkscanner ${audio.isRadioPlaying() ? 'ausschalten' : 'einschalten'}`,
      onTrigger: () => {
        const on = audio.toggleRadio();
        gasStation.setRadioActive(on);
        audio.playClick();
        if (on) logClue('radio', '107.4 MHz — UNBEKANNTES KURZWELLENSIGNAL');
        else hud.showToast('FUNKSCANNER AUSGESCHALTET');
      },
    },
    {
      pos: new THREE.Vector3(-11.2, 1.25, -4.5),
      range: 1.95,
      getLabel: () => `[E] Kasse ${gasStation.isRegisterOpen() ? 'schließen' : 'öffnen'}`,
      onTrigger: () => {
        const next = !gasStation.isRegisterOpen();
        gasStation.setRegisterOpen(next);
        audio.playCashRegister();
        if (next) logClue('register', 'KASSENSCHUBLADE LEER — LETZTER BON 21:19');
        else hud.showToast('KASSE GESCHLOSSEN');
      },
    },
    {
      pos: new THREE.Vector3(-13.65, 1.3, -7.8),
      range: 2.25,
      getLabel: () => `[E] Kühlschrank ${gasStation.isFridgeOpen() ? 'schließen' : 'öffnen'}`,
      onTrigger: () => {
        const next = !gasStation.isFridgeOpen();
        gasStation.setFridgeOpen(next);
        audio.playClick();
        hud.showToast(next ? 'GETRÄNKEKÜHLSCHRANK GEÖFFNET' : 'GETRÄNKEKÜHLSCHRANK GESCHLOSSEN');
      },
    },
    {
      pos: new THREE.Vector3(-8.52, 0.95, 2.55),
      range: 2.7,
      getLabel: () => `[E] ICE-Truhe ${gasStation.isIceOpen() ? 'schließen' : 'öffnen'}`,
      onTrigger: () => {
        const next = !gasStation.isIceOpen();
        gasStation.setIceOpen(next);
        audio.playClick();
        hud.showToast(next ? 'EISBOX GEÖFFNET — EIS NOCH GEFROREN' : 'EISBOX GESCHLOSSEN');
      },
    },
    {
      pos: new THREE.Vector3(-8.45, 0.75, -3.7),
      range: 2.6,
      getLabel: () => (seatedOnBench ? '[E] Aufstehen' : '[E] Auf Bank hinsetzen'),
      onTrigger: () => {
        if (seatedOnBench) {
          standUpFromBench();
        } else {
          seatedOnBench = true;
          velocity.set(0, 0, 0);
          yaw = -Math.PI / 2;
          pitch = 0.04;
          hud.showToast('AUF HOLZBANK PLATZ GENOMMEN');
        }
        audio.playClick();
      },
    },
    {
      pos: new THREE.Vector3(-4.85, 1.15, -5.6),
      range: 3.1,
      getLabel: () => `[E] Van-Warnblinker & Licht ${vehicles.isVanLightsOn() ? 'aus' : 'ein'}`,
      onTrigger: () => {
        const next = !vehicles.isVanLightsOn();
        vehicles.setVanLights(next);
        audio.playClick();
        hud.showToast(next ? 'NIGHT FREQUENCY VAN: WARNBLINKER & LICHT EIN' : 'VAN-BELEUCHTUNG AUS');
      },
    },
    {
      pos: new THREE.Vector3(-4.85, 1.25, -1.6),
      range: 3.0,
      getLabel: () => `[E] Van-Hecktüren ${vehicles.isRearDoorsOpen() ? 'schließen' : 'öffnen'}`,
      onTrigger: () => {
        const next = !vehicles.isRearDoorsOpen();
        vehicles.setRearDoorsOpen(next);
        audio.playClick();
        if (next) logClue('van_cargo', 'TONBAND & OSZILLOSKOP AKTIV IM VAN');
        else hud.showToast('VAN-HECKTÜREN GESCHLOSSEN');
      },
    },
    {
      pos: new THREE.Vector3(-7.6, 1.4, 6.8),
      range: 2.9,
      getLabel: () => '[E] Münztelefon abheben',
      onTrigger: () => {
        audio.playPhonePickup();
        logClue('payphone', 'MÜNZTELEFON: LEITUNG TOT — STARKES STÖRSIGNAL');
      },
    },
    {
      pos: new THREE.Vector3(-0.3, 1.2, 0.15),
      range: 2.6,
      getLabel: () => '[E] Zapfsäule #1 inspizieren',
      onTrigger: () => {
        audio.playClick();
        logClue('pump1', 'ZAPFSÄULE #1 — MOTOR NOCH WARM (0.00 GAL)');
      },
    },
    {
      pos: new THREE.Vector3(-0.3, 1.2, -5.05),
      range: 2.6,
      getLabel: () => `[E] Zapfsäule #2 ${gasStation.isPump2Active() ? 'stoppen' : 'starten'}`,
      onTrigger: () => {
        const next = !gasStation.isPump2Active();
        gasStation.setPump2Active(next);
        audio.playClick();
        hud.showToast(next ? 'ZAPFSÄULE #2 AKTIVIERT' : 'ZAPFSÄULE #2 GESTOPPT');
      },
    },
    {
      pos: new THREE.Vector3(11.8, 1.6, 4.6),
      range: 3.6,
      getLabel: () => '[E] Ortsschild untersuchen',
      onTrigger: () => {
        audio.playClick();
        logClue('sign', 'SIGNAL RIDGE — "KEEP AN EYE ON THE SKY"');
      },
    },
    {
      pos: new THREE.Vector3(20.2, 1.1, -4.2),
      range: 3.8,
      getLabel: () => '[E] Kuh beruhigen',
      onTrigger: () => {
        audio.triggerCowMoo();
        logClue('cow', 'WEIDERIND UNRUHIG — BLICKT ZUM HIMMEL');
      },
    },
    {
      pos: new THREE.Vector3(45, 1.2, -6),
      range: 6.5,
      getLabel: () => '[E] EM-Kornkreis scannen',
      onTrigger: () => {
        audio.playClick();
        logClue('crop_circle', 'KORNKREIS — ERHÖHTE GAMMA- & EM-RESTSTRAHLUNG');
      },
    },
    {
      pos: new THREE.Vector3(30.5, 1.4, -21.2),
      range: 2.8,
      getLabel: () => `[E] Scheunenlicht ${worldExpansion.isBarnLightOn() ? 'ausschalten' : 'einschalten'}`,
      onTrigger: () => {
        const on = worldExpansion.toggleBarnLight();
        audio.playClick();
        if (!discoveredClues.has('barn_check')) {
          logClue('barn_check', 'ALTE SCHEUNE — FRISCHE STÖRSSPUREN AM HEU');
        } else {
          hud.showToast(on ? 'SCHEUNENLICHT EIN' : 'SCHEUNENLICHT AUS');
        }
      },
    },
    {
      pos: new THREE.Vector3(-31.5, 1.4, -18),
      range: 3.2,
      getLabel: () => `[E] Relais-Signal ${worldExpansion.isRelayBoosted() ? 'drosseln' : 'verstärken'}`,
      onTrigger: () => {
        const boost = worldExpansion.toggleRelayBoost();
        audio.playClick();
        if (!discoveredClues.has('relay_tower')) {
          logClue('relay_tower', 'SIGNAL RIDGE RELAIS — FUNKTRAFFIC AUF 4.8 GHz BLOCKIERT');
        } else {
          hud.showToast(boost ? 'RELAIS-LEISTUNG VERSTÄRKT' : 'RELAIS IM STANDBY');
        }
      },
    },
    {
      pos: new THREE.Vector3(9.3, 1.3, -48),
      range: 3.6,
      getLabel: () => '[E] UNIT 4412 Funk prüfen',
      onTrigger: () => {
        const strobe = worldExpansion.togglePoliceSiren();
        audio.playClick();
        if (!discoveredClues.has('unit_4412')) {
          logClue('unit_4412', 'SHERIFF UNIT 4412 — VERLASSEN MIT LAUFENDEM BALKEN');
        } else {
          hud.showToast(strobe ? 'WARNBLITZ AKTIV' : 'STANDLICHT AKTIV');
        }
      },
    },
  ];

  let activeInteractable = null;

  btnPlay.addEventListener('click', () => {
    if (timelineTime >= TIMELINE_DURATION) timelineTime = 0;
    isPlaying = !isPlaying;
    updatePlayButton();
  });

  btnReplay.addEventListener('click', () => {
    timelineTime = 0;
    isPlaying = true;
    updatePlayButton();
  });

  btnAudio.addEventListener('click', () => {
    const next = audio.setEnabled(!audio.isEnabled());
    btnAudio.textContent = next ? '🔊 Audio On' : '🔇 Audio Off';
    btnAudio.classList.toggle('active', next);
  });

  btnMode.addEventListener('click', () => {
    exploreMode = !exploreMode;
    if (!exploreMode && document.pointerLockElement === renderer.domElement) {
      document.exitPointerLock();
    }
    if (exploreMode) {
      playerPos.set(camera.position.x, PLAYER_EYE_HEIGHT, camera.position.z);
      resolvePlayerCollisions(playerPos, gasStation.isDoorOpen());
      velocity.set(0, 0, 0);
      verticalVel = 0;
      onGround = true;
      syncYawPitchFromCamera();
    } else {
      targetFov = BASE_FOV;
    }
    updateExploreUi();
  });

  btnFlashlight.addEventListener('click', toggleFlashlight);
  btnPhoto.addEventListener('click', requestPhoto);
  btnLightning.addEventListener('click', triggerLightningNow);
  btnUfo.addEventListener('click', triggerUfoNow);

  btnHudToggle.addEventListener('click', () => {
    hud.toggleVisibility();
  });

  sliderEl.addEventListener('input', (e) => {
    timelineTime = parseFloat(e.target.value);
  });

  document.querySelectorAll('.chapter-dot').forEach((btn) => {
    btn.addEventListener('click', () => {
      timelineTime = parseFloat(btn.dataset.time);
    });
  });

  // Keyboard shortcuts & Free Explore controls
  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'Space') {
      if (!exploreMode) {
        e.preventDefault();
        isPlaying = !isPlaying;
        updatePlayButton();
      } else if (seatedOnBench) {
        e.preventDefault();
        standUpFromBench();
      } else if (onGround) {
        e.preventDefault();
        verticalVel = 3.15;
        onGround = false;
      }
    } else if (e.code === 'KeyH') {
      hud.toggleVisibility();
    } else if (e.code === 'KeyF' && exploreMode) {
      toggleFlashlight();
    } else if (e.code === 'KeyP' && exploreMode) {
      requestPhoto();
    } else if (e.code === 'KeyL' && exploreMode) {
      triggerLightningNow();
    } else if (e.code === 'KeyU' && exploreMode) {
      triggerUfoNow();
    } else if (e.code === 'KeyE' && exploreMode && activeInteractable) {
      activeInteractable.onTrigger();
    } else if (
      seatedOnBench &&
      (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD')
    ) {
      standUpFromBench();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  // Optical Bodycam Zoom via Mouse Wheel or Right-Click hold
  window.addEventListener('wheel', (e) => {
    if (!exploreMode) return;
    targetFov = THREE.MathUtils.clamp(targetFov + e.deltaY * 0.03, ZOOM_FOV, BASE_FOV);
  }, { passive: true });

  renderer.domElement.addEventListener('contextmenu', (e) => {
    if (exploreMode) e.preventDefault();
  });

  // Pointer Lock + Mouse Drag Fallback for FPS Look
  renderer.domElement.addEventListener('click', (e) => {
    if (!exploreMode || e.button !== 0) return;
    if (document.pointerLockElement !== renderer.domElement) {
      try {
        const res = renderer.domElement.requestPointerLock();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Fallback drag look remains active
      }
    }
  });

  document.addEventListener('pointerlockchange', updateExploreUi);

  renderer.domElement.addEventListener('mousedown', (e) => {
    if (!exploreMode) return;
    if (e.button === 2) {
      targetFov = ZOOM_FOV;
      return;
    }
    if (document.pointerLockElement === renderer.domElement) return;
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2 && exploreMode) {
      targetFov = BASE_FOV;
    }
    isDragging = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (!exploreMode) return;
    if (document.pointerLockElement === renderer.domElement) {
      yaw -= e.movementX * 0.0022;
      pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0022, -1.38, 1.38);
    } else if (isDragging) {
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      yaw -= dx * 0.0032;
      pitch = THREE.MathUtils.clamp(pitch - dy * 0.0032, -1.38, 1.38);
    }
  });

  updateExploreUi();

  // Resize Handler
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    env.resize(w, h);
    post.resize(w, h);
  });

  // Expose debug helper on window for verification
  window.__ALIEN_SCENE__ = {
    seek(sec) {
      timelineTime = THREE.MathUtils.clamp(sec, 0, TIMELINE_DURATION);
    },
    setPaused(paused) {
      isPlaying = !paused;
      updatePlayButton();
    },
    setExplore(enabled) {
      exploreMode = Boolean(enabled);
      if (exploreMode) syncYawPitchFromCamera();
      updateExploreUi();
    },
    getState() {
      return {
        timelineTime,
        isPlaying,
        exploreMode,
        flashlightOn,
        powerOn: gasStation.isPowerOn(),
        doorOpen: gasStation.isDoorOpen(),
        position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
        yaw,
        pitch,
      };
    },
  };

  // Animation Loop
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const moveForward = new THREE.Vector3();
  const moveRight = new THREE.Vector3();
  const wishDir = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  const tmpDelta = new THREE.Vector3();
  const smoothFlashTarget = new THREE.Vector3();
  let lastFrame = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastFrame) * 0.001);
    lastFrame = now;
    const elapsed = now * 0.001;

    if (isPlaying) {
      timelineTime += dt;
      if (timelineTime >= TIMELINE_DURATION) {
        timelineTime = 0;
      }
    }

    const beam = ufoAndCow.getBeamState(timelineTime);
    let emLevel = 0;

    // Smooth optical zoom FOV interpolation
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-10 * dt));
      camera.updateProjectionMatrix();
    }

    // Update Camera
    if (!exploreMode) {
      evaluateCinematicCamera(timelineTime, camPos, camLook);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      emLevel = beam.ufoProximity * 0.35;
    } else {
      const euler = new THREE.Euler(pitch, yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(euler);

      if (seatedOnBench) {
        const seatTarget = new THREE.Vector3(-8.28, 1.16, -3.7);
        playerPos.lerp(seatTarget, 1 - Math.exp(-8 * dt));
        camera.position.copy(playerPos);
      } else {
        const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
        const maxSpeed = sprinting ? 8.5 : 4.2;
        moveForward.set(0, 0, -1).applyEuler(new THREE.Euler(0, yaw, 0)).normalize();
        moveRight.set(1, 0, 0).applyEuler(new THREE.Euler(0, yaw, 0)).normalize();

        wishDir.set(0, 0, 0);
        if (keys.has('KeyW') || keys.has('ArrowUp')) wishDir.add(moveForward);
        if (keys.has('KeyS') || keys.has('ArrowDown')) wishDir.sub(moveForward);
        if (keys.has('KeyD') || keys.has('ArrowRight')) wishDir.add(moveRight);
        if (keys.has('KeyA') || keys.has('ArrowLeft')) wishDir.sub(moveRight);

        if (wishDir.lengthSq() > 0) {
          wishDir.normalize().multiplyScalar(maxSpeed);
        }

        const accel = wishDir.lengthSq() > 0 ? 12.0 : 10.0;
        const blend = 1 - Math.exp(-accel * dt);
        velocity.x = THREE.MathUtils.lerp(velocity.x, wishDir.x, blend);
        velocity.z = THREE.MathUtils.lerp(velocity.z, wishDir.z, blend);

        playerPos.x += velocity.x * dt;
        playerPos.z += velocity.z * dt;
        resolvePlayerCollisions(playerPos, gasStation.isDoorOpen());

        // Check UFO tractor beam levitation & EM interference
        const distToBeam = Math.hypot(playerPos.x - beam.center.x, playerPos.z - beam.center.z);
        const inBeam = beam.active && distToBeam < beam.radius;
        const distToUfo = Math.hypot(playerPos.x - beam.center.x, playerPos.z - beam.center.z);
        const ufoProxFactor = THREE.MathUtils.clamp(1 - distToUfo / 32, 0, 1);
        emLevel = beam.ufoProximity * ufoProxFactor * 0.55 + (inBeam ? beam.intensity * 0.85 : 0);

        if (inBeam) {
          const targetLiftY = 4.25 + Math.sin(elapsed * 2.4) * 0.16;
          playerPos.y = THREE.MathUtils.lerp(playerPos.y, targetLiftY, 1 - Math.exp(-2.2 * dt));
          verticalVel = 0;
          onGround = false;
        } else if (!onGround) {
          verticalVel -= (playerPos.y > PLAYER_EYE_HEIGHT + 0.6 ? 6.5 : 14.5) * dt;
          playerPos.y += verticalVel * dt;
          if (playerPos.y <= PLAYER_EYE_HEIGHT) {
            const impact = Math.abs(verticalVel);
            playerPos.y = PLAYER_EYE_HEIGHT;
            verticalVel = 0;
            onGround = true;
            if (impact > 1.8) {
              landingDip = -THREE.MathUtils.clamp(impact * 0.016, 0.025, 0.075);
              audio.playFootstep(false);
            }
          }
        }
        landingDip = THREE.MathUtils.lerp(landingDip, 0, 1 - Math.exp(-14 * dt));

        // Subtle bodycam walking bob & footsteps
        const hSpeed = Math.hypot(velocity.x, velocity.z);
        walkPhase += dt * (hSpeed * 2.15);
        const stepIdx = Math.floor(walkPhase / Math.PI);
        if (onGround && hSpeed > 1.3 && stepIdx !== lastStepIndex) {
          lastStepIndex = stepIdx;
          audio.playFootstep(sprinting);
        }

        const bobAmp = onGround ? THREE.MathUtils.clamp(hSpeed / 8.5, 0, 1) * 0.036 : 0;
        const breathBob = Math.sin(elapsed * 1.4) * 0.008;

        camera.position.set(
          playerPos.x,
          playerPos.y + landingDip + Math.sin(walkPhase) * bobAmp + breathBob,
          playerPos.z
        );
      }

      // Update closest interactable prompt
      camera.getWorldDirection(camForward);
      let best = null;
      let bestScore = Infinity;
      for (const item of interactables) {
        tmpDelta.subVectors(item.pos, camera.position);
        const dist = tmpDelta.length();
        if (dist <= item.range) {
          const facing = tmpDelta.normalize().dot(camForward);
          if (facing > 0.3 && dist < bestScore) {
            bestScore = dist;
            best = item;
          }
        }
      }
      activeInteractable = best;
      hud.setInteractPrompt(best ? best.getLabel() : '');
    }

    // Tactical Flashlight transform, dynamic shadow state & flicker during intense EM
    if (exploreMode && flashlightOn) {
      camera.getWorldDirection(camForward);
      flashlight.position.copy(camera.position).addScaledVector(camForward, 0.25);
      flashlight.position.y -= 0.14;
      const targetAim = camera.position.clone().addScaledVector(camForward, 14);
      if (smoothFlashTarget.lengthSq() === 0) smoothFlashTarget.copy(targetAim);
      smoothFlashTarget.lerp(targetAim, 1 - Math.exp(-18 * dt));
      flashTarget.position.copy(smoothFlashTarget);
      const flashFlick = emLevel > 0.45 && Math.sin(elapsed * 47) > 0.3 ? 0.35 : 1.0;
      flashlight.intensity = 22 * flashFlick;
      flashlight.castShadow = true;
    } else {
      flashlight.intensity = 0;
      flashlight.castShadow = false;
    }

    // Update Dynamic World Modules
    env.skyUniforms.uTime.value = elapsed;
    env.updateMist(elapsed);
    gasStation.update(elapsed, dt, emLevel);
    const hazardTicked = vehicles.update(timelineTime, dt, elapsed);
    if (hazardTicked && camera.position.distanceTo(new THREE.Vector3(-4.85, 1.0, -3.7)) < 14) {
      audio.playHazardTick();
    }
    ufoAndCow.update(timelineTime, dt, env.skyUniforms);
    weather.update(timelineTime, elapsed, dt, camera.position, env.skyUniforms);
    worldExpansion.update(elapsed, dt);
    audio.update(timelineTime, isPlaying);

    // Render Planar Wet-Ground Reflection Pass, then Main Post-Processed Frame
    env.updateReflection(elapsed);
    post.setExtraGlitch(exploreMode ? emLevel * 0.65 : 0);
    post.update(exploreMode ? 0 : timelineTime, elapsed);
    post.composer.render();

    // Capture Bodycam Evidence Snapshot synchronously right after render
    if (capturePhotoRequested) {
      capturePhotoRequested = false;
      try {
        const dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.72);
        const ufoVisible = beam.ufoProximity > 0.05;
        if (ufoVisible) {
          logClue('ufo_photo', 'BEWEISFOTO: UNBEKANNTES FLUGOBJEKT ERFASST');
        }
        hud.showPhotoSnapshot(
          dataUrl,
          ufoVisible ? 'BEWEIS: UFO AUFGENOMMEN' : 'BEWEISFOTO GESPEICHERT'
        );
      } catch {
        hud.showToast('FOTO-AUFNAHME FEHLGESCHLAGEN');
      }
    }

    // Update Bodycam HUD
    const zoomFactor = BASE_FOV / camera.fov;
    hud.update(timelineTime, camera, audio.getLevels(timelineTime), zoomFactor, exploreMode && emLevel > 0.35);
  }

  requestAnimationFrame(animate);
}

init();
