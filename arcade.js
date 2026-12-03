/**
 * QQDBROWN ARCADE — Multi-Cabinet Hub Controller
 * - Reactive synth perspective floor grid (shifts tint toward focused cabinet)
 * - Crisp Web Audio retro micro-switch & coin-insert SFX (zero external audio files)
 * - Full keyboard navigation (Arrows/A-D, Enter/Space, 1/2 quick boot, V reel swap, M mute)
 * - Dual-frame live preview reel per cabinet + read-only Moe Platoon localStorage telemetry
 */

const CABINETS = {
  moe: {
    id: 'moe',
    title: 'MOE PLATOON',
    kicker: 'CAB-01 // ROLLING OUT FROM HQ-00',
    href: './games/moe-platoon/',
    color: '#dfaa42',
    glow: 'rgba(223, 170, 66, 0.36)',
    rgb: [223, 170, 66],
    accentRgb: [200, 66, 49],
    labels: ['LIVE // HANGAR BAY', 'LIVE // WOODLAND COMBAT'],
  },
  kurogane: {
    id: 'kurogane',
    title: 'KUROGANE // ZERO',
    kicker: 'CAB-02 // NEURAL LINK INITIALIZING',
    href: './games/kurogane-zero/',
    color: '#00f5ff',
    glow: 'rgba(0, 245, 255, 0.38)',
    rgb: [0, 245, 255],
    accentRgb: [255, 46, 99],
    labels: ['LIVE // NEON SHRINE', 'LIVE // EMPEROR INFERNO'],
  },
  vespera: {
    id: 'vespera',
    title: 'VESPERA',
    kicker: 'CAB-03 // CSV-04 DRIFT VECTOR LOCKED',
    href: './games/vespera/',
    color: '#78acc9',
    glow: 'rgba(120, 172, 201, 0.38)',
    rgb: [120, 172, 201],
    accentRgb: [212, 163, 89],
    labels: ['LIVE // ANTARES RIM', 'LIVE // RING SCHEMATIC'],
  },
  cairn: {
    id: 'cairn',
    title: 'CAIRN & CROWN',
    kicker: 'CAB-04 // SETTING THE HIGH TABLE',
    href: './games/cairn-and-crown/',
    color: '#5ab885',
    glow: 'rgba(90, 184, 133, 0.38)',
    rgb: [90, 184, 133],
    accentRgb: [217, 88, 63],
    labels: ['LIVE // TABLETOP BOARD'],
  },
};

const CAB_ORDER = ['moe', 'kurogane', 'vespera', 'cairn'];
let activeCab = 'moe';
let launching = false;
let sfxEnabled = (() => {
  try {
    return localStorage.getItem('qqdbrown_arcade_sfx') !== 'off';
  } catch {
    return true;
  }
})();

// ============================================================================
// RETRO WEB AUDIO SYNTH (Micro-Switch Click, Reel Tick, Coin-Insert Chime)
// ============================================================================
let audioCtx = null;

function ensureAudio() {
  if (!sfxEnabled) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playSwitchSfx(cabId) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = cabId === 'vespera' || cabId === 'cairn' ? 'triangle' : 'square';
  const base = cabId === 'moe' ? 392 : cabId === 'kurogane' ? 523.25 : cabId === 'vespera' ? 587.33 : 440;
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.045);
  gain.gain.setValueAtTime(0.05, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.06);
}

function playTickSfx() {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.035);
  gain.gain.setValueAtTime(0.045, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.045);
}

function playCoinLaunchSfx() {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [987.77, 1318.51]; // Classic B5 -> E6 arcade coin chime
  notes.forEach((freq, idx) => {
    const t = now + idx * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.065, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  });
}

// ============================================================================
// CABINET SELECTION, REEL SWAP & LAUNCH TRANSITION
// ============================================================================
const cabEls = {
  moe: document.querySelector('.cabinet[data-cab="moe"]'),
  kurogane: document.querySelector('.cabinet[data-cab="kurogane"]'),
  vespera: document.querySelector('.cabinet[data-cab="vespera"]'),
  cairn: document.querySelector('.cabinet[data-cab="cairn"]'),
};

const launchFlash = document.getElementById('launch-flash');
const launchKicker = document.getElementById('launch-kicker');
const launchTitle = document.getElementById('launch-title');
const sfxBtn = document.getElementById('btn-sfx');
const sfxLabel = document.getElementById('sfx-label');

function syncSfxButton() {
  sfxLabel.textContent = sfxEnabled ? 'SFX: ON' : 'SFX: OFF';
  sfxBtn.classList.toggle('muted', !sfxEnabled);
}

function selectCabinet(cabId, { silent = false } = {}) {
  if (!CABINETS[cabId]) return;
  const changed = activeCab !== cabId;
  activeCab = cabId;
  document.body.dataset.activeCab = cabId;

  CAB_ORDER.forEach((id) => {
    cabEls[id]?.classList.toggle('is-selected', id === cabId);
  });

  if (changed && !silent) {
    playSwitchSfx(cabId);
  }
}

function setCabinetReel(cabId, reelIndex, { silent = false } = {}) {
  const el = cabEls[cabId];
  const cab = CABINETS[cabId];
  if (!el || !cab || cab.labels.length < 2) return;
  const screen = el.querySelector('.cab-screen');
  const next = reelIndex % cab.labels.length;
  screen.dataset.reel = String(next);

  const pips = el.querySelectorAll('.reel-pips .pip');
  pips.forEach((pip, idx) => pip.classList.toggle('active', idx === next));

  const badge = document.getElementById(`${cabId}-shot-badge`);
  if (badge) {
    badge.textContent = cab.labels[next];
  }

  if (!silent) {
    playTickSfx();
  }
}

function toggleCabinetReel(cabId, { silent = false } = {}) {
  const el = cabEls[cabId];
  if (!el) return;
  const screen = el.querySelector('.cab-screen');
  const cur = Number(screen.dataset.reel || 0);
  setCabinetReel(cabId, (cur + 1) % 2, { silent });
}

function launchCabinet(cabId) {
  const cab = CABINETS[cabId];
  if (!cab || launching) return;
  launching = true;
  selectCabinet(cabId, { silent: true });
  playCoinLaunchSfx();

  launchFlash.style.setProperty('--launch-color', cab.color);
  launchFlash.style.setProperty('--launch-glow', cab.glow);
  launchKicker.textContent = cab.kicker;
  launchTitle.textContent = cab.title;
  launchFlash.classList.add('active');

  window.setTimeout(() => {
    window.location.href = cab.href;
  }, 190);
}

// Reset launch overlay cleanly if user hits browser Back button (bfcache restore)
window.addEventListener('pageshow', () => {
  launching = false;
  launchFlash.classList.remove('active');
});

// ============================================================================
// READ-ONLY LOCAL SAVE TELEMETRY (Moe Platoon)
// ============================================================================
function hydrateSaveTelemetry() {
  try {
    const raw = localStorage.getItem('moe_platoon_save_v2');
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data || !data.hasPlayed) return;

    const cleared = Object.values(data.missions || {}).filter((m) => m && m.cleared).length;
    const badge = document.getElementById('moe-save-badge');
    if (badge) {
      badge.textContent = cleared > 0 ? `SAVE // ${cleared}/15 OPS CLEARED` : 'SAVE // ACTIVE PROFILE';
      badge.classList.remove('hidden');
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

// ============================================================================
// WIRE EVENTS (Hover, Click, Reel Swap, Keyboard Navigation)
// ============================================================================
let hoverReelTimers = {};

CAB_ORDER.forEach((cabId) => {
  const el = cabEls[cabId];
  if (!el) return;

  el.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    selectCabinet(cabId);
    // Gently crossfade to action frame after brief hover dwell
    clearTimeout(hoverReelTimers[cabId]);
    hoverReelTimers[cabId] = window.setTimeout(() => {
      setCabinetReel(cabId, 1, { silent: true });
    }, 850);
  });

  el.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    clearTimeout(hoverReelTimers[cabId]);
    setCabinetReel(cabId, 0, { silent: true });
  });

  el.addEventListener('focus', () => {
    selectCabinet(cabId, { silent: true });
  });

  // Clicking the cabinet card (outside controls) focuses or launches if already selected
  el.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    if (activeCab !== cabId) {
      selectCabinet(cabId);
    } else {
      launchCabinet(cabId);
    }
  });
});

document.querySelectorAll('[data-toggle-reel]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const cabId = btn.getAttribute('data-toggle-reel');
    clearTimeout(hoverReelTimers[cabId]);
    selectCabinet(cabId, { silent: true });
    toggleCabinetReel(cabId);
  });
});

document.querySelectorAll('[data-launch-cab]').forEach((link) => {
  link.addEventListener('click', (e) => {
    // Preserve native new-tab / modifier-click behavior
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    launchCabinet(link.getAttribute('data-launch-cab'));
  });
});

sfxBtn.addEventListener('click', () => {
  sfxEnabled = !sfxEnabled;
  try {
    localStorage.setItem('qqdbrown_arcade_sfx', sfxEnabled ? 'on' : 'off');
  } catch {}
  syncSfxButton();
  if (sfxEnabled) playTickSfx();
});

window.addEventListener('keydown', (e) => {
  if (launching || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();

  if (key === 'arrowleft' || key === 'a') {
    e.preventDefault();
    const prevIdx = (CAB_ORDER.indexOf(activeCab) - 1 + CAB_ORDER.length) % CAB_ORDER.length;
    const prevId = CAB_ORDER[prevIdx];
    selectCabinet(prevId);
    cabEls[prevId]?.focus({ preventScroll: true });
  } else if (key === 'arrowright' || key === 'd') {
    e.preventDefault();
    const nextIdx = (CAB_ORDER.indexOf(activeCab) + 1) % CAB_ORDER.length;
    const nextId = CAB_ORDER[nextIdx];
    selectCabinet(nextId);
    cabEls[nextId]?.focus({ preventScroll: true });
  } else if (key === 'arrowup' || key === 'w' || key === 'arrowdown' || key === 's') {
    e.preventDefault();
    const idx = CAB_ORDER.indexOf(activeCab);
    const swapId = CAB_ORDER[(idx + 2) % CAB_ORDER.length];
    selectCabinet(swapId);
    cabEls[swapId]?.focus({ preventScroll: true });
  } else if (key === '1') {
    e.preventDefault();
    launchCabinet('moe');
  } else if (key === '2') {
    e.preventDefault();
    launchCabinet('kurogane');
  } else if (key === '3') {
    e.preventDefault();
    launchCabinet('vespera');
  } else if (key === '4') {
    e.preventDefault();
    launchCabinet('cairn');
  } else if (key === 'enter' || key === ' ') {
    // Let focused buttons handle their own Space/Enter clicks naturally
    if (document.activeElement?.tagName === 'BUTTON') return;
    e.preventDefault();
    launchCabinet(activeCab);
  } else if (key === 'v') {
    e.preventDefault();
    toggleCabinetReel(activeCab);
  } else if (key === 'm') {
    e.preventDefault();
    sfxBtn.click();
  }
});

// ============================================================================
// REACTIVE PERSPECTIVE ARCADE FLOOR GRID CANVAS
// ============================================================================
function initBackgroundGrid() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let scroll = 0;

  // Smoothly interpolated ambient tint RGB
  const curRgb = [...CABINETS.moe.rgb];
  const curAccent = [...CABINETS.moe.accentRgb];

  const motes = Array.from({ length: 28 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 1.8,
    speed: 0.008 + Math.random() * 0.018,
    phase: Math.random() * Math.PI * 2,
  }));

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  window.addEventListener('resize', resize);

  let lastTime = performance.now();

  function render(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    const target = CABINETS[activeCab];
    for (let i = 0; i < 3; i++) {
      curRgb[i] += (target.rgb[i] - curRgb[i]) * Math.min(1, dt * 5);
      curAccent[i] += (target.accentRgb[i] - curAccent[i]) * Math.min(1, dt * 5);
    }

    const r = Math.round(curRgb[0]);
    const g = Math.round(curRgb[1]);
    const b = Math.round(curRgb[2]);
    const ar = Math.round(curAccent[0]);
    const ag = Math.round(curAccent[1]);
    const ab = Math.round(curAccent[2]);

    // Deep obsidian floor backdrop with soft spotlight glow behind active cabinet
    ctx.fillStyle = '#080a10';
    ctx.fillRect(0, 0, w, h);

    const spotX = activeCab === 'moe' || activeCab === 'vespera' ? w * 0.26 : w * 0.74;
    const spotGrad = ctx.createRadialGradient(spotX, h * 0.42, 20, spotX, h * 0.42, Math.max(w, h) * 0.62);
    spotGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.13)`);
    spotGrad.addColorStop(0.55, `rgba(${ar}, ${ag}, ${ab}, 0.045)`);
    spotGrad.addColorStop(1, 'rgba(8, 10, 16, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(0, 0, w, h);

    // Horizon perspective synth grid on bottom half
    const horizonY = h * 0.56;
    const floorH = h - horizonY;

    if (!reducedMotion) {
      scroll = (scroll + dt * 0.45) % 1;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, w, floorH);
    ctx.clip();

    // Horizontal receding grid lines
    const rows = 11;
    for (let i = 0; i < rows; i++) {
      const t = (i + scroll) / rows;
      const y = horizonY + Math.pow(t, 1.85) * floorH;
      const alpha = 0.04 + t * 0.14;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Perspective vanishing rays
    const cx = w * 0.5;
    const cols = 14;
    for (let i = -cols; i <= cols; i++) {
      const spread = (i / cols) * w * 1.45;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.09)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + spread * 0.14, horizonY);
      ctx.lineTo(cx + spread, h);
      ctx.stroke();
    }
    ctx.restore();

    // Horizon glow seam
    const seamGrad = ctx.createLinearGradient(0, horizonY - 1, 0, horizonY + 18);
    seamGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.22)`);
    seamGrad.addColorStop(1, 'rgba(8, 10, 16, 0)');
    ctx.fillStyle = seamGrad;
    ctx.fillRect(0, horizonY, w, 18);

    // Subtle rising arcade ambient particles
    for (const m of motes) {
      if (!reducedMotion) {
        m.y -= m.speed * dt;
        if (m.y < -0.04) {
          m.y = 1.04;
          m.x = Math.random();
        }
      }
      const px = m.x * w + Math.sin(now * 0.001 + m.phase) * 8;
      const py = m.y * h;
      const a = 0.14 + 0.12 * Math.sin(now * 0.002 + m.phase);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
      ctx.fillRect(Math.round(px), Math.round(py), m.r, m.r);
    }

    if (!reducedMotion) {
      requestAnimationFrame(render);
    }
  }

  requestAnimationFrame(render);
}

// ============================================================================
// INIT
// ============================================================================
syncSfxButton();
hydrateSaveTelemetry();
selectCabinet('moe', { silent: true });
initBackgroundGrid();
