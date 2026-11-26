import * as THREE from 'three';

function pad2(n) {
  return String(Math.floor(n)).padStart(2, '0');
}

export function createHudController() {
  const hudEl = document.getElementById('bodycam-hud');
  const timestampEl = document.getElementById('hud-timestamp');
  const evidenceEl = document.getElementById('hud-evidence');
  const posEl = document.getElementById('hud-pos');
  const zoomEl = document.getElementById('hud-zoom');
  const emWarnEl = document.getElementById('em-warning');
  const interactEl = document.getElementById('interact-prompt');
  const toastEl = document.getElementById('event-toast');
  const shutterEl = document.getElementById('shutter-flash');
  const photoPreviewEl = document.getElementById('photo-preview');
  const photoImgEl = document.getElementById('photo-img');
  const photoCaptionEl = document.getElementById('photo-caption');
  const barsL = Array.from(document.querySelectorAll('#audio-bars-l i'));
  const barsR = Array.from(document.querySelectorAll('#audio-bars-r i'));
  const timeReadoutEl = document.getElementById('time-readout');
  const sliderEl = document.getElementById('timeline-slider');

  let toastTimer = null;
  let photoTimer = null;

  function showToast(text, durationMs = 3400) {
    toastEl.textContent = text;
    toastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, durationMs);
  }

  function setInteractPrompt(text) {
    if (text) {
      interactEl.textContent = text;
      interactEl.classList.remove('hidden');
    } else {
      interactEl.classList.add('hidden');
    }
  }

  function setEvidenceCount(found, total) {
    evidenceEl.textContent = `LOG ${found}/${total}`;
  }

  function showPhotoSnapshot(dataUrl, caption = 'BEWEISFOTO GESPEICHERT') {
    shutterEl.classList.remove('hidden');
    shutterEl.style.animation = 'none';
    void shutterEl.offsetWidth;
    shutterEl.style.animation = '';
    setTimeout(() => shutterEl.classList.add('hidden'), 260);

    photoImgEl.src = dataUrl;
    photoCaptionEl.textContent = caption;
    photoPreviewEl.classList.remove('hidden');
    if (photoTimer) clearTimeout(photoTimer);
    photoTimer = setTimeout(() => {
      photoPreviewEl.classList.add('hidden');
    }, 3600);
  }

  function update(t, camera, audioLevels, zoomFactor = 1.0, emWarning = false) {
    // Timestamp ticks 2026-11-25 21:44:01 -> 21:45:13
    const totalSec = 1 + Math.floor(t);
    const min = 44 + Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    timestampEl.textContent = `2026-11-25 21:${pad2(min)}:${pad2(sec)}`;

    // Compass yaw angle (0-360 deg)
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    let deg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(dir.x, -dir.z)));
    if (deg < 0) deg += 360;
    posEl.textContent = `POS ${deg}°`;

    // Optical zoom readout
    zoomEl.textContent = `ZOOM ${zoomFactor.toFixed(1)}x`;

    // EM interference warning banner
    emWarnEl.classList.toggle('hidden', !emWarning);

    // Stereo Audio Bar Meters
    const activeL = Math.round(audioLevels.left * barsL.length);
    const activeR = Math.round(audioLevels.right * barsR.length);
    barsL.forEach((bar, i) => {
      bar.classList.toggle('active', i < activeL);
      bar.classList.toggle('peak', i >= barsL.length - 2);
    });
    barsR.forEach((bar, i) => {
      bar.classList.toggle('active', i < activeR);
      bar.classList.toggle('peak', i >= barsR.length - 2);
    });

    // Control bar time readout & scrubber
    const curMin = Math.floor(t / 60);
    const curSec = Math.floor(t % 60);
    timeReadoutEl.textContent = `${pad2(curMin)}:${pad2(curSec)} / 01:12`;
    if (document.activeElement !== sliderEl) {
      sliderEl.value = t.toFixed(2);
    }
  }

  function toggleVisibility() {
    hudEl.classList.toggle('hud-hidden');
  }

  return {
    update,
    toggleVisibility,
    showToast,
    setInteractPrompt,
    setEvidenceCount,
    showPhotoSnapshot,
  };
}
