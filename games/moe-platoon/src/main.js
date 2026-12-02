import * as THREE from 'three';
import { COMMANDERS, TANKS, getCommanderById, getTankById } from './roster.js';
import { createChibiTank } from './tankModel.js';
import { createCourseEnvironment, getGroundHeight, getGroundNormal } from './arena.js';
import { createGarageScene } from './garageScene.js';
import { BugLegionManager } from './enemies.js';
import { VfxManager } from './vfx.js';
import { TankAudio } from './audio.js';
import { setOutlinesEnabled } from './toon.js';
import {
  TRAINING_COURSE,
  CAMPAIGNS,
  MISSIONS,
  getMissionById,
  getNextMissionAfter,
  clampPositionToFairway,
  buildCourseMiniSvg,
} from './missions.js';
import { ProgressionManager, TANK_SKILL_TREE, COMMANDER_SKILL_TREE } from './progression.js';
import { TacticalRadar } from './radar.js';

// Crisp inline SVG ability icons (zero emojis!)
const ABILITY_SVGS = {
  bolt: '<svg viewBox="0 0 16 16"><polygon points="9,1 3,9 7.5,9 6.5,15 13,7 8.5,7" fill="currentColor"/></svg>',
  blast: '<svg viewBox="0 0 16 16"><polygon points="8,1 10,5.5 15,5.5 11,9 12.5,14 8,11 3.5,14 5,9 1,5.5 6,5.5" fill="currentColor"/></svg>',
  turbo: '<svg viewBox="0 0 16 16"><path d="M2 5h8l-2-2.5M1 8.5h12l-2-2.5M3 12h7l-2 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/></svg>',
  crosshair: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3" stroke="currentColor" stroke-width="1.6"/></svg>',
  seeker: '<svg viewBox="0 0 16 16"><path d="M14 2L9.5 13.5 7.5 8.5 2.5 6.5 14 2z" fill="currentColor"/><circle cx="12.5" cy="3.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
};

// ============================================================================
// 1. POTATO-FRIENDLY RENDERER & HARDWARE QUALITY TIERS
// ============================================================================
const container = document.getElementById('canvas-wrap');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
container.appendChild(renderer.domElement);

const battleScene = new THREE.Scene();
battleScene.background = new THREE.Color(0xb0bec5);
battleScene.fog = new THREE.Fog(0xb4c0c4, 78, 225);

const battleCamera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.3, 280);

const hemiLight = new THREE.HemisphereLight(0xf2f5f7, 0x585f44, 1.15);
battleScene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffe8c6, 1.48);
sunLight.position.set(18, 28, 12);
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 4;
sunLight.shadow.camera.far = 75;
const shadowBound = 24;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0006;
battleScene.add(sunLight);
battleScene.add(sunLight.target);

function applyQualityTier(tier) {
  const dpr = window.devicePixelRatio || 1;
  if (tier === 'potato') {
    renderer.setPixelRatio(Math.min(dpr, 0.9));
    renderer.shadowMap.enabled = false;
    sunLight.castShadow = false;
    setOutlinesEnabled(false);
    document.getElementById('opt-outlines').checked = false;
  } else if (tier === 'high') {
    renderer.setPixelRatio(Math.min(dpr, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sunLight.castShadow = true;
    setOutlinesEnabled(true);
    document.getElementById('opt-outlines').checked = true;
  } else {
    renderer.setPixelRatio(Math.min(dpr, 1.15));
    renderer.shadowMap.enabled = false;
    sunLight.castShadow = false;
    setOutlinesEnabled(true);
    document.getElementById('opt-outlines').checked = true;
  }
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ============================================================================
// 2. CORE SYSTEMS
// ============================================================================
const progression = new ProgressionManager();
const radar = new TacticalRadar(document.getElementById('radar-canvas'));
const vfx = new VfxManager(battleScene);
const audio = new TankAudio();
const legion = new BugLegionManager(battleScene, vfx, audio);

let activeCourse = TRAINING_COURSE;
let arena = null;

let activeTankDef = TANKS[0];
let activeCommanderDef = COMMANDERS[0];
let tank = createChibiTank(activeTankDef, activeCommanderDef);
battleScene.add(tank.root);

let appMode = 'title'; // 'title' | 'battle' | 'garage' | 'missions'
let activeCampaignIdx = 0;
let activeSkillTab = 'tank'; // 'tank' | 'cmd'
let titleOrbitTime = 0;

const garage = createGarageScene({
  initialCommanderId: activeCommanderDef.id,
  initialTankId: activeTankDef.id,
  onSelectCommander: (id) => selectCommander(id),
  onSelectTank: (id) => selectTank(id),
});

function createGroundReticle() {
  const group = new THREE.Group();

  const cursorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.56, 16),
    new THREE.MeshBasicMaterial({ color: 0xebe3cf, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
  );
  cursorRing.rotation.x = -Math.PI * 0.5;
  battleScene.add(cursorRing);

  const gunRingOuter = new THREE.Mesh(
    new THREE.RingGeometry(0.60, 0.74, 18),
    new THREE.MeshBasicMaterial({ color: 0x1b1f18, transparent: true, opacity: 0.80, side: THREE.DoubleSide, depthWrite: false })
  );
  gunRingOuter.rotation.x = -Math.PI * 0.5;
  group.add(gunRingOuter);

  const gunRingFill = new THREE.Mesh(
    new THREE.RingGeometry(0.50, 0.62, 18),
    new THREE.MeshBasicMaterial({ color: 0xd9a438, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false })
  );
  gunRingFill.rotation.x = -Math.PI * 0.5;
  gunRingFill.position.y = 0.01;
  group.add(gunRingFill);

  const centerDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.12, 10),
    new THREE.MeshBasicMaterial({ color: 0xc84231, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false })
  );
  centerDot.rotation.x = -Math.PI * 0.5;
  centerDot.position.y = 0.02;
  group.add(centerDot);

  battleScene.add(group);
  return { cursorRing, gunGroup: group, gunRingFill };
}

const reticle = createGroundReticle();

// ============================================================================
// 3. HEAVY TANK PHYSICS, HULL-COUPLED VIEW TURNING & PITCH-LOB TECH
// ============================================================================
const SUSPENSION_SCALES = {
  crisp:    { kMul: 1.38, cMul: 1.45, recoilMul: 0.72 },
  balanced: { kMul: 1.00, cMul: 1.00, recoilMul: 1.00 },
  bouncy:   { kMul: 0.68, cMul: 0.68, recoilMul: 1.28 },
};
let suspScale = SUSPENSION_SCALES.balanced;

const detectedTouchDevice =
  window.matchMedia('(pointer: coarse)').matches ||
  'ontouchstart' in window ||
  navigator.maxTouchPoints > 0;

let touchControlsEnabled = detectedTouchDevice;
let touchManuallySet = false;

const savedControlMode = (() => {
  try {
    const stored = localStorage.getItem('chibi_tank_ctrl_mode');
    if (stored === 'keyboard' || stored === 'mouse') return stored;
    return detectedTouchDevice ? 'keyboard' : 'mouse';
  } catch {
    return detectedTouchDevice ? 'keyboard' : 'mouse';
  }
})();

const camState = {
  controlMode: savedControlMode,
  inspectMode: false,
  mouseZoom: 1.0,
  kbZoom: 1.0,
  kbAimRange: 28.0,
  shake: 0,
  shakePos: new THREE.Vector3(),
  pos: new THREE.Vector3(14.0, 15.2, -8.0),
  lookAt: new THREE.Vector3(0, 1.0, -22),
  orbitYaw: Math.PI * 0.25,
  orbitPitch: 0.34,
  orbitDist: 8.6,
  dragging: false,
  lastPointerX: 0,
  lastPointerY: 0,
};

function getEffectiveMaxHp() {
  return activeTankDef.combat.maxHp + progression.getTankModifiers(activeTankDef.id).bonusHp;
}

function getEffectiveLockRange() {
  return 58 + progression.getCommanderModifiers(activeCommanderDef.id).lockRangeBonus;
}

const phys = {
  pos: new THREE.Vector3(0, 0, -22),
  vel: new THREE.Vector3(0, 0, 0),
  yaw: 0,
  yawVel: 0,
  turretWorldYaw: 0,
  turretLocalYaw: 0,
  turretYawVel: 0,
  kbAimHoldTime: 0,
  kbAimLastDir: 0,
  recenterTurret: false,
  gunPitch: -0.02,

  pitch: 0, pitchVel: 0,
  roll: 0,  rollVel: 0,
  heave: 0, heaveVel: 0,
  lastLocalVelZ: 0,
  lastLocalVelX: 0,

  hp: getEffectiveMaxHp(),
  maxHp: getEffectiveMaxHp(),
  invulnTimer: 0,
  defeated: false,
  outcomeOpen: false,

  reloadTimer: 0,
  boostFuel: 1.0,
  boostCooldownDelay: 0,
  boostOverheated: false,
  isDrifting: false,
  wasDrifting: false,

  abilityCooldown: 0,
  abilityActiveTimer: 0,
  abilityArmed: null,

  treadAccumL: 0,
  treadAccumR: 0,
  dustTimer: 0,
  exhaustTimer: 0,

  onVtolPad: false,
  vtolDwellTimer: 0,
  vtolAutoDismissed: false,
  onHangarPad: false,
  hangarDwellTimer: 0,
  hangarAutoDismissed: false,
  autoTurretWorldYaw: 0,
  autoTurretPitch: 0,
  autoTurretCooldown: 0,
  autoTurretTracking: false,
};

let toastTimer = 0;

// ============================================================================
// 4. INPUT HANDLING
// ============================================================================
const keys = new Set();
const pointerNDC = new THREE.Vector2(0, 0);
let pointerActive = false;
let mouseDownLeft = false;

const touchInput = {
  drivePointerId: null,
  driveCenterX: 0,
  driveCenterY: 0,
  forward: 0,
  turn: 0,
  firePointerId: null,
  fireLastX: 0,
  firing: false,
  drifting: false,
  turretSwipeDelta: 0,
  aimPointerId: null,
  aimLastX: 0,
  aimLastY: 0,
  pinchPointers: new Map(),
  lastPinchDist: 0,
};

function clearTouchControls() {
  touchInput.drivePointerId = null;
  touchInput.forward = 0;
  touchInput.turn = 0;
  touchInput.firePointerId = null;
  touchInput.firing = false;
  touchInput.drifting = false;
  touchInput.turretSwipeDelta = 0;
  touchInput.aimPointerId = null;
  touchInput.pinchPointers.clear();
  touchInput.lastPinchDist = 0;
  const knob = document.getElementById('touch-drive-knob');
  const base = document.getElementById('touch-drive-base');
  if (knob) knob.style.transform = 'translate3d(-50%, -50%, 0)';
  if (base) base.classList.remove('active');
  document.getElementById('touch-fire-btn')?.classList.remove('pressed');
  document.getElementById('touch-drift-btn')?.classList.remove('pressed');
}

const raycaster = new THREE.Raycaster();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9);
const aimWorldPoint = new THREE.Vector3(0, 0.9, 26);

window.addEventListener('keydown', (e) => {
  audio.unlock();
  const code = e.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) e.preventDefault();
  if (!e.repeat) {
    if (appMode === 'title') {
      if (code === 'Enter' || code === 'Space') startFromTitle();
      return;
    }
    if (code === 'Escape') {
      if (appMode === 'missions') {
        phys.vtolAutoDismissed = true;
        setAppMode('battle');
      } else if (appMode === 'garage') {
        if (!skillTreePanel.classList.contains('hidden')) {
          skillTreePanel.classList.add('hidden');
        } else {
          phys.hangarAutoDismissed = true;
          setAppMode('battle');
        }
      }
      studioDrawer.classList.add('hidden');
      studioBtn.classList.remove('active');
    } else if ((code === 'KeyG' || code === 'Tab') && (appMode === 'garage' || activeCourse.objectiveType === 'training')) {
      if (appMode === 'garage') {
        phys.hangarAutoDismissed = true;
        setAppMode('battle');
      } else {
        setAppMode('garage');
      }
    } else if (code === 'KeyT' && appMode === 'garage') {
      toggleSkillTreePanel();
    } else if (code === 'KeyF' && appMode === 'battle') {
      if (phys.onVtolPad) setAppMode('missions');
      else if (phys.onHangarPad) setAppMode('garage');
    } else if ((phys.defeated || phys.outcomeOpen) && code === 'KeyR') {
      const nextId = btnRetryMission.dataset.nextId;
      loadCourse(nextId && nextId !== 'training_base' ? getMissionById(nextId) : activeCourse);
    } else if (appMode === 'battle' && !phys.defeated && !phys.outcomeOpen) {
      if (code === 'KeyM') setControlMode(camState.controlMode === 'mouse' ? 'keyboard' : 'mouse');
      else if (code === 'KeyC') setInspectMode(!camState.inspectMode);
      else if (code === 'KeyE') triggerCommanderAbility();
      else if (code === 'KeyQ') triggerLockCycle();
      else if (code === 'KeyX') { legion.clearLock(); audio.playLockAcquire(false); }
      else if (code === 'KeyZ') { legion.clearLock(); phys.recenterTurret = true; }
    } else if (appMode === 'garage') {
      const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(code);
      if (idx !== -1 && COMMANDERS[idx]) selectCommander(COMMANDERS[idx].id);
    }
  }
  keys.add(code);
});

window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); mouseDownLeft = false; camState.dragging = false; clearTouchControls(); });

container.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') {
    if (touchInput.pinchPointers.has(e.pointerId)) {
      touchInput.pinchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchInput.pinchPointers.size === 2) {
        const pts = Array.from(touchInput.pinchPointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (touchInput.lastPinchDist > 0) {
          const deltaY = (touchInput.lastPinchDist - dist) * 2.2;
          if (appMode === 'garage') garage.onWheel(deltaY);
          else if (camState.inspectMode) camState.orbitDist = THREE.MathUtils.clamp(camState.orbitDist + deltaY * 0.008, 3.2, 14.0);
          else if (camState.controlMode === 'mouse') camState.mouseZoom = THREE.MathUtils.clamp(camState.mouseZoom + deltaY * 0.0014, 0.55, 1.65);
          else camState.kbZoom = THREE.MathUtils.clamp(camState.kbZoom + deltaY * 0.0014, 0.65, 1.55);
        }
        touchInput.lastPinchDist = dist;
        return;
      }
    }
    if (appMode === 'garage') { garage.onPointerMove(e.clientX, e.clientY); return; }
    if (appMode !== 'battle') return;
    if (camState.inspectMode && camState.dragging && touchInput.aimPointerId === e.pointerId) {
      camState.orbitYaw -= (e.clientX - camState.lastPointerX) * 0.0095;
      camState.orbitPitch = THREE.MathUtils.clamp(camState.orbitPitch + (e.clientY - camState.lastPointerY) * 0.0075, 0.08, 1.25);
      camState.lastPointerX = e.clientX;
      camState.lastPointerY = e.clientY;
      return;
    }
    if (touchInput.aimPointerId === e.pointerId) {
      const dx = e.clientX - touchInput.aimLastX;
      touchInput.aimLastX = e.clientX;
      touchInput.aimLastY = e.clientY;
      if (camState.controlMode === 'keyboard') {
        touchInput.turretSwipeDelta -= dx * 0.0065;
        if (Math.abs(dx) > 4 && legion.lockedTarget) legion.clearLock();
      } else {
        pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
        pointerActive = true;
      }
    }
    return;
  }

  if (appMode === 'garage') { garage.onPointerMove(e.clientX, e.clientY); return; }
  if (appMode !== 'battle') return;
  if (camState.inspectMode && camState.dragging) {
    camState.orbitYaw -= (e.clientX - camState.lastPointerX) * 0.0085;
    camState.orbitPitch = THREE.MathUtils.clamp(camState.orbitPitch + (e.clientY - camState.lastPointerY) * 0.0065, 0.08, 1.25);
    camState.lastPointerX = e.clientX;
    camState.lastPointerY = e.clientY;
    return;
  }
  if (camState.controlMode !== 'mouse') return;
  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  pointerActive = true;
});

container.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.pointerType === 'touch') {
    if (!touchManuallySet && !touchControlsEnabled) setTouchControlsEnabled(true);
    touchInput.pinchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touchInput.pinchPointers.size === 2) {
      const pts = Array.from(touchInput.pinchPointers.values());
      touchInput.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      return;
    }
    if (appMode === 'garage') { garage.onPointerDown(e.clientX, e.clientY); return; }
    if (appMode !== 'battle' || phys.defeated || phys.outcomeOpen) return;
    touchInput.aimPointerId = e.pointerId;
    touchInput.aimLastX = e.clientX;
    touchInput.aimLastY = e.clientY;
    if (camState.inspectMode) {
      camState.dragging = true; camState.lastPointerX = e.clientX; camState.lastPointerY = e.clientY;
    } else if (camState.controlMode === 'mouse') {
      pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
      pointerActive = true;
    }
    return;
  }

  if (appMode === 'garage') { if (e.button === 0) garage.onPointerDown(e.clientX, e.clientY); return; }
  if (appMode !== 'battle' || phys.defeated || phys.outcomeOpen) return;
  if (camState.inspectMode && e.button === 0) {
    camState.dragging = true; camState.lastPointerX = e.clientX; camState.lastPointerY = e.clientY; return;
  }
  if (camState.controlMode === 'mouse') {
    if (e.button === 0) { mouseDownLeft = true; tryFireCannon(); }
    else if (e.button === 2) triggerLockCycle();
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'touch') {
    touchInput.pinchPointers.delete(e.pointerId);
    if (touchInput.pinchPointers.size < 2) touchInput.lastPinchDist = 0;
    if (touchInput.aimPointerId === e.pointerId) {
      touchInput.aimPointerId = null;
      camState.dragging = false;
    }
    if (appMode === 'garage') { garage.onPointerUp(e.clientX, e.clientY, window.innerWidth, window.innerHeight); }
    return;
  }
  if (appMode === 'garage' && e.button === 0) { garage.onPointerUp(e.clientX, e.clientY, window.innerWidth, window.innerHeight); return; }
  if (e.button === 0) { mouseDownLeft = false; camState.dragging = false; }
});

window.addEventListener('pointercancel', (e) => {
  if (e.pointerType === 'touch') {
    touchInput.pinchPointers.delete(e.pointerId);
    if (touchInput.pinchPointers.size < 2) touchInput.lastPinchDist = 0;
    if (touchInput.aimPointerId === e.pointerId) {
      touchInput.aimPointerId = null;
      camState.dragging = false;
    }
  }
});

container.addEventListener('contextmenu', (e) => e.preventDefault());

container.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (appMode === 'garage') garage.onWheel(e.deltaY);
  else if (appMode !== 'battle') return;
  else if (camState.inspectMode) camState.orbitDist = THREE.MathUtils.clamp(camState.orbitDist + e.deltaY * 0.004, 3.2, 14.0);
  else if (camState.controlMode === 'mouse') camState.mouseZoom = THREE.MathUtils.clamp(camState.mouseZoom + e.deltaY * 0.0007, 0.55, 1.65);
  else camState.kbZoom = THREE.MathUtils.clamp(camState.kbZoom + e.deltaY * 0.0007, 0.65, 1.55);
}, { passive: false });

// ============================================================================
// 5. DOM REFERENCES, TITLE SCREEN, CAMPAIGN DISPATCH & HANGAR SKILL TREES
// ============================================================================
const titleOverlayEl = document.getElementById('title-overlay');
const btnTitleStart = document.getElementById('btn-title-start');
const titleStartLbl = document.getElementById('title-start-lbl');
const btnTitleReset = document.getElementById('btn-title-reset');

const battleHudEl = document.getElementById('hud-root');
const garageHudEl = document.getElementById('garage-hud');
const missionModalEl = document.getElementById('mission-modal');
const campaignTabsEl = document.getElementById('campaign-tabs');
const campaignRewardNoteEl = document.getElementById('campaign-reward-note');
const missionGridEl = document.getElementById('mission-grid');
const dossierLoadoutEl = document.getElementById('dossier-loadout');

const damageFlashEl = document.getElementById('damage-flash');
const lockReticleEl = document.getElementById('lock-reticle');
const lockTagEl = document.getElementById('lock-tag');
const leadPipEl = document.getElementById('lead-pip');
const lockToggleBtn = document.getElementById('lock-toggle-btn');
const lockBtnSub = document.getElementById('lock-btn-sub');

const bossBarWrap = document.getElementById('boss-bar-wrap');
const bossBarName = document.getElementById('boss-bar-name');
const bossBarHp = document.getElementById('boss-bar-hp');
const bossBarFill = document.getElementById('boss-bar-fill');

const commToastEl = document.getElementById('commendation-toast');
const commStampEl = document.getElementById('comm-stamp');
const commTitleEl = document.getElementById('comm-title');
const commDetailEl = document.getElementById('comm-detail');
const vtolPromptEl = document.getElementById('vtol-prompt');
const hangarPromptEl = document.getElementById('hangar-prompt');
const hangarPromptLbl = document.getElementById('hangar-prompt-lbl');

const defeatOverlayEl = document.getElementById('defeat-overlay');
const outcomeStampEl = document.getElementById('outcome-stamp');
const defeatStatsEl = document.getElementById('defeat-stats');
const btnRetryMission = document.getElementById('btn-retry-mission');

const hudTankName = document.getElementById('hud-tank-name');
const hudCommanderSub = document.getElementById('hud-commander-sub');
const hudCommanderDot = document.getElementById('hud-commander-dot');
const waveLabelEl = document.getElementById('wave-label');
const bugsRemainingEl = document.getElementById('bugs-remaining');
const objUnitEl = document.getElementById('obj-unit');
const radarFootEl = document.getElementById('radar-foot');

const waveBannerEl = document.getElementById('wave-banner');
const waveBannerTitle = document.getElementById('wave-banner-title');
const waveBannerSub = document.getElementById('wave-banner-sub');
const hullBar = document.getElementById('hull-bar');
const hullNum = document.getElementById('hull-num');
const reloadBar = document.getElementById('reload-bar');
const boostBar = document.getElementById('boost-bar');
const driftLabel = document.getElementById('drift-label');
const abilityBtn = document.getElementById('ability-btn');
const abilityIcon = document.getElementById('ability-icon');
const abilityName = document.getElementById('ability-name');
const abilityStatus = document.getElementById('ability-status');
const abilityBar = document.getElementById('ability-bar');
const controlsStrip = document.getElementById('controls-strip');
const helpToggleBtn = document.getElementById('help-toggle');
const modeButtons = document.querySelectorAll('.switch-btn');
const inspectToggleBtn = document.getElementById('inspect-toggle');
const soundBtn = document.getElementById('sound-toggle');
const icoSoundOn = document.getElementById('ico-sound-on');
const icoSoundOff = document.getElementById('ico-sound-off');
const studioBtn = document.getElementById('studio-toggle');
const studioCloseBtn = document.getElementById('studio-close');
const studioDrawer = document.getElementById('studio-drawer');
const perfReadout = document.getElementById('perf-readout');

const garageDeployBtn = document.getElementById('garage-deploy');
const btnToggleSkills = document.getElementById('btn-toggle-skills');
const btnSkillsLbl = document.getElementById('btn-skills-lbl');
const skillTreePanel = document.getElementById('skill-tree-panel');
const stTabTank = document.getElementById('st-tab-tank');
const stTabCmd = document.getElementById('st-tab-cmd');
const stSpBadge = document.getElementById('st-sp-badge');
const stUnitName = document.getElementById('st-unit-name');
const stDiagram = document.getElementById('st-diagram');

const garageCmdChips = document.getElementById('garage-cmd-chips');
const garageTankChips = document.getElementById('garage-tank-chips');
const dockCmdRank = document.getElementById('dock-cmd-rank');
const dockCmdAbility = document.getElementById('dock-cmd-ability');
const dockCmdMastery = document.getElementById('dock-cmd-mastery');
const dockCmdBar = document.getElementById('dock-cmd-bar');
const dockTankRank = document.getElementById('dock-tank-rank');
const dockTankStats = document.getElementById('dock-tank-stats');
const dockTankMastery = document.getElementById('dock-tank-mastery');
const dockTankBar = document.getElementById('dock-tank-bar');

function applyAtmosphere(atm) {
  if (!atm) return;
  battleScene.background.setHex(atm.sky);
  battleScene.fog.color.setHex(atm.fog);
  battleScene.fog.near = atm.fogNear;
  battleScene.fog.far = atm.fogFar;
  sunLight.color.setHex(atm.sunColor);
  hemiLight.color.setHex(atm.hemiSky);
  hemiLight.groundColor.setHex(atm.hemiGround);
}

function loadCourse(course, keepTitleMode = false) {
  activeCourse = course;
  if (arena) arena.dispose();
  applyAtmosphere(course.atmosphere);
  arena = createCourseEnvironment(battleScene, course);
  legion.loadCourse(course);

  phys.defeated = false;
  phys.outcomeOpen = false;
  phys.maxHp = getEffectiveMaxHp();
  phys.hp = phys.maxHp;
  phys.pos.set(course.spawn.x, 0, course.spawn.z);
  phys.vel.set(0, 0, 0);
  phys.yaw = course.spawn.yaw || 0;
  phys.yawVel = 0;
  phys.turretWorldYaw = phys.yaw;
  phys.turretLocalYaw = 0;
  phys.turretYawVel = 0;
  phys.recenterTurret = false;
  phys.gunPitch = -0.02;
  phys.abilityCooldown = 0;
  phys.abilityActiveTimer = 0;
  phys.abilityArmed = null;
  phys.boostFuel = 1.0;
  phys.boostOverheated = false;
  phys.onVtolPad = false;
  phys.vtolDwellTimer = 0;
  phys.vtolAutoDismissed = false;
  phys.onHangarPad = false;
  phys.hangarDwellTimer = 0;
  phys.hangarAutoDismissed = false;

  tank.root.position.copy(phys.pos);
  tank.root.rotation.set(0, phys.yaw, 0);

  if (!keepTitleMode) {
    if (camState.controlMode === 'keyboard') {
      camState.lookAt.set(phys.pos.x + Math.sin(phys.yaw) * 8.5, 1.35, phys.pos.z + Math.cos(phys.yaw) * 8.5);
      camState.pos.set(phys.pos.x - Math.sin(phys.yaw) * 15.8, 7.6, phys.pos.z - Math.cos(phys.yaw) * 15.8);
    } else {
      camState.lookAt.set(phys.pos.x, 1.0, phys.pos.z);
      camState.pos.set(phys.pos.x + 14.0, 15.6, phys.pos.z + 14.0);
    }
  }

  defeatOverlayEl.classList.add('hidden');
  vtolPromptEl.classList.add('hidden');
  hangarPromptEl.classList.add('hidden');
  bossBarWrap.classList.add('hidden');
  lockReticleEl.classList.add('hidden');
  leadPipEl.classList.add('hidden');

  radarFootEl.textContent = course.code;

  setAppMode(keepTitleMode ? 'title' : 'battle');
  refreshHudLabels();
}

function startFromTitle() {
  audio.unlock();
  audio.playAbilityActivate();
  progression.markPlayed();
  // Smooth swoop from title diorama right behind your tank!
  setAppMode('battle');
  legion.bannerText = 'HQ-00: FORWARD BASE IRONWOOD';
  legion.bannerSub = 'VTOL PAD (LEFT) · LIVE RANGE (AHEAD) · HANGAR BAY (RIGHT)';
  legion.bannerTimer = 3.2;
}

function refreshTitleOverlay() {
  const hasSave = progression.hasExistingSave();
  titleStartLbl.textContent = hasSave ? 'CONTINUE' : 'ROLL OUT';
  btnTitleReset.classList.toggle('hidden', !hasSave);
}

function setAppMode(mode) {
  appMode = mode;
  clearTouchControls();
  const inTitle = appMode === 'title';
  const inGarage = appMode === 'garage';
  const inMissions = appMode === 'missions';

  titleOverlayEl.classList.toggle('hidden', !inTitle);
  battleHudEl.classList.toggle('hidden', inTitle || inGarage);
  garageHudEl.classList.toggle('hidden', !inGarage);
  missionModalEl.classList.toggle('hidden', !inMissions);
  document.getElementById('mobile-touch-hud')?.classList.toggle('hidden', appMode !== 'battle' || camState.inspectMode);

  if (inTitle) {
    defeatOverlayEl.classList.add('hidden');
    studioDrawer.classList.add('hidden');
    studioBtn.classList.remove('active');
    lockReticleEl.classList.add('hidden');
    leadPipEl.classList.add('hidden');
    keys.clear();
    mouseDownLeft = false;
    refreshTitleOverlay();
    audio.updateContinuous({ speedNorm: 0, throttle: 0, isDrifting: false, turretVel: 0, basePitch: 36 });
  } else if (inGarage) {
    defeatOverlayEl.classList.add('hidden');
    studioDrawer.classList.add('hidden');
    studioBtn.classList.remove('active');
    lockReticleEl.classList.add('hidden');
    leadPipEl.classList.add('hidden');
    syncGarageLockedStates();
    garage.setSelection(activeCommanderDef.id, activeTankDef.id);
    renderGarageDock();
    renderSkillTreePanel();
    audio.updateContinuous({ speedNorm: 0, throttle: 0, isDrifting: false, turretVel: 0, basePitch: 36 });
  } else if (inMissions) {
    studioDrawer.classList.add('hidden');
    studioBtn.classList.remove('active');
    lockReticleEl.classList.add('hidden');
    leadPipEl.classList.add('hidden');
    keys.clear();
    mouseDownLeft = false;
    renderMissionDossier();
    audio.updateContinuous({ speedNorm: 0, throttle: 0, isDrifting: false, turretVel: 0, basePitch: 36 });
  }
  updateCursorAndReticles();
}

function syncGarageLockedStates() {
  const locked = COMMANDERS
    .filter((c) => !progression.isCommanderUnlocked(c.id, CAMPAIGNS))
    .map((c) => c.id);
  garage.setLockedCommanders(locked);
  // If Sora got re-locked via reset/toggle, step back cleanly to Alice
  if (locked.includes(activeCommanderDef.id)) {
    selectCommander(COMMANDERS[0].id);
  }
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function renderMissionDossier() {
  // 1. Render 5 Campaign Selector Tabs
  campaignTabsEl.innerHTML = '';
  CAMPAIGNS.forEach((camp, cIdx) => {
    const unlocked = progression.isCampaignUnlocked(cIdx, CAMPAIGNS);
    const cleared = progression.isCampaignCleared(camp);
    const tab = document.createElement('button');
    tab.className = `camp-tab${cIdx === activeCampaignIdx ? ' active' : ''}${unlocked ? '' : ' locked'}`;
    tab.dataset.campaignIdx = String(cIdx);
    tab.textContent = `${camp.shortName}${cleared ? ' ✓' : unlocked ? '' : ' [X]'}`;
    tab.addEventListener('click', () => {
      activeCampaignIdx = cIdx;
      renderMissionDossier();
    });
    campaignTabsEl.appendChild(tab);
  });

  const camp = CAMPAIGNS[activeCampaignIdx] || CAMPAIGNS[0];
  const campUnlocked = progression.isCampaignUnlocked(activeCampaignIdx, CAMPAIGNS);
  campaignRewardNoteEl.textContent = campUnlocked
    ? `${camp.name} // ${camp.rewardNote}`
    : `CAMPAIGN ${camp.numeral} LOCKED // CLEAR CAMPAIGN ${CAMPAIGNS[activeCampaignIdx - 1].numeral} TO DEPLOY`;

  // 2. Render the 3 Operations inside the Selected Campaign
  missionGridEl.innerHTML = '';
  camp.missions.forEach((m, mIdx) => {
    const rec = progression.getMissionRec(m.id);
    const unlocked = progression.isMissionUnlocked(m, activeCampaignIdx, mIdx, CAMPAIGNS);
    const prevCode = mIdx > 0 ? camp.missions[mIdx - 1].code : (activeCampaignIdx > 0 ? CAMPAIGNS[activeCampaignIdx - 1].missions[2].code : '');

    const card = document.createElement('button');
    card.className = `mission-card${unlocked ? '' : ' locked'}`;
    card.dataset.missionId = m.id;
    card.disabled = !unlocked;

    const statusTag = !unlocked
      ? `<span class="mc-locked-tag">LOCKED · CLEAR ${prevCode}</span>`
      : rec.cleared
        ? `<span class="mc-cleared">CLEARED${rec.bestTime !== null ? ' · ' + formatTime(rec.bestTime) : ''}</span>`
        : `<span class="mc-par">${m.par} · ${m.lengthLabel}</span>`;

    card.innerHTML = `
      <div class="mc-top">
        <span class="mc-code">${m.code} · ${m.theater}</span>
        ${statusTag}
      </div>
      <div class="mc-body">
        ${buildCourseMiniSvg(m)}
        <div class="mc-info">
          <div class="mc-name">${m.name}</div>
          <div class="mc-sub">${m.par} // ${m.lengthLabel}</div>
          <div class="mc-obj">${unlocked ? m.objectiveTitle : `CLASSIFIED — COMPLETE ${prevCode} TO DECRYPT`}</div>
        </div>
      </div>
    `;
    if (unlocked) {
      card.addEventListener('click', () => {
        audio.unlock();
        audio.playAbilityActivate();
        loadCourse(m);
      });
    }
    missionGridEl.appendChild(card);
  });

  const tkProg = progression.getUnitProgressSummary('tank', activeTankDef.id);
  const cmProg = progression.getUnitProgressSummary('cmd', activeCommanderDef.id);
  dossierLoadoutEl.textContent = `UNIT: ${activeTankDef.name} [${tkProg.rankTag}] // ${activeCommanderDef.name.toUpperCase()} [${cmProg.rankTag}]`;
}

function toggleSkillTreePanel() {
  const hidden = skillTreePanel.classList.toggle('hidden');
  if (!hidden) renderSkillTreePanel();
}

function renderSkillTreePanel() {
  const isTank = activeSkillTab === 'tank';
  stTabTank.classList.toggle('active', isTank);
  stTabCmd.classList.toggle('active', !isTank);

  const unitId = isTank ? activeTankDef.id : activeCommanderDef.id;
  const unitLabel = isTank ? activeTankDef.name : activeCommanderDef.name.toUpperCase();
  const tree = isTank ? TANK_SKILL_TREE : COMMANDER_SKILL_TREE;
  const prog = progression.getUnitProgressSummary(isTank ? 'tank' : 'cmd', unitId);

  stSpBadge.textContent = `${prog.sp} SP`;
  stUnitName.textContent = `${unitLabel} · ${prog.xpText}`;

  const renderNode = (node) => {
    const owned = prog.rec.skills.includes(node.id);
    const canBuy = progression.canUnlockSkill(isTank ? 'tank' : 'cmd', unitId, node.id);
    const status = owned ? 'ACTIVE' : canBuy ? 'UNLOCK (1 SP)' : 'LOCKED';
    return `
      <button class="st-node${owned ? ' unlocked' : canBuy ? ' can-buy' : ''}" data-skill-id="${node.id}" ${owned || !canBuy ? 'disabled' : ''}>
        <div class="st-node-top"><span>${node.tag}</span><span>${status}</span></div>
        <div class="st-node-name">${node.name}</div>
        <div class="st-node-desc">${node.desc}</div>
      </button>
    `;
  };

  const r0 = tree.filter((n) => n.row === 0);
  const r1 = tree.filter((n) => n.row === 1);
  const r2 = tree.filter((n) => n.row === 2);

  stDiagram.innerHTML = `
    <div class="st-tier-row root-row">${r0.map(renderNode).join('')}</div>
    <div class="st-tier-row">${r1.map(renderNode).join('')}</div>
    <div class="st-tier-row">${r2.map(renderNode).join('')}</div>
  `;

  stDiagram.querySelectorAll('.st-node.can-buy').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      if (progression.unlockSkill(isTank ? 'tank' : 'cmd', unitId, btn.dataset.skillId)) {
        audio.playCommendation();
        phys.maxHp = getEffectiveMaxHp();
        phys.hp = Math.min(phys.maxHp, phys.hp + 30);
        renderSkillTreePanel();
        renderGarageDock();
        refreshHudLabels();
      }
    });
  });
}

function renderGarageDock() {
  const cmProg = progression.getUnitProgressSummary('cmd', activeCommanderDef.id);
  const tkProg = progression.getUnitProgressSummary('tank', activeTankDef.id);

  const totalSp = cmProg.sp + tkProg.sp;
  btnSkillsLbl.textContent = totalSp > 0 ? `SKILL TREES (${totalSp} SP)` : 'SKILL TREES';

  dockCmdRank.textContent = `COMMANDER [${cmProg.rankTag}]`;
  dockCmdMastery.textContent = cmProg.xpText;
  dockCmdBar.style.width = `${cmProg.pct}%`;

  garageCmdChips.innerHTML = '';
  for (const cmd of COMMANDERS) {
    const unlocked = progression.isCommanderUnlocked(cmd.id, CAMPAIGNS);
    const p = progression.getUnitProgressSummary('cmd', cmd.id);
    const btn = document.createElement('button');
    btn.className = `dock-chip${cmd.id === activeCommanderDef.id ? ' active' : ''}${unlocked ? '' : ' locked-chip'}`;
    btn.title = unlocked ? cmd.name : 'Clear Campaign I (Woodland Front) to unlock Sora';
    btn.innerHTML = `<span class="chip-bar" style="background:${cmd.colors.hairMid}"></span><span>${cmd.name.toUpperCase()}${!unlocked ? ' [X]' : p.sp > 0 ? ' +' : ''}</span>`;
    btn.addEventListener('click', () => selectCommander(cmd.id));
    garageCmdChips.appendChild(btn);
  }
  const ab = activeCommanderDef.ability;
  const cdEff = Math.round(ab.cooldown * progression.getCommanderModifiers(activeCommanderDef.id).cdMul);
  dockCmdAbility.textContent = `${ab.name} (${cdEff}s) // ${ab.shortDesc}`;

  dockTankRank.textContent = `ARMORED UNIT [${tkProg.rankTag}]`;
  dockTankMastery.textContent = tkProg.xpText;
  dockTankBar.style.width = `${tkProg.pct}%`;

  garageTankChips.innerHTML = '';
  for (const tk of TANKS) {
    const p = progression.getUnitProgressSummary('tank', tk.id);
    const btn = document.createElement('button');
    btn.className = `dock-chip${tk.id === activeTankDef.id ? ' active' : ''}`;
    btn.innerHTML = `<span class="chip-bar" style="background:${tk.colors.armor}"></span><span>${tk.shortName}${p.sp > 0 ? ' +' : ''}</span>`;
    btn.addEventListener('click', () => selectTank(tk.id));
    garageTankChips.appendChild(btn);
  }

  const pips = (n) => Array.from({ length: 5 }, (_, i) => `<span class="mini-pip${i < n ? ' on' : ''}"></span>`).join('');
  const st = activeTankDef.stats;
  const featHtml = activeTankDef.autoTurret
    ? `<span class="mini-feat-badge">${activeTankDef.autoTurret.label}</span>`
    : '';
  dockTankStats.innerHTML = `
    ${featHtml}
    <span class="mini-stat">SPD <span class="mini-pips">${pips(st.speed)}</span></span>
    <span class="mini-stat">ARM <span class="mini-pips">${pips(st.armor)}</span></span>
    <span class="mini-stat">PWR <span class="mini-pips">${pips(st.power)}</span></span>
    <span class="mini-stat">RLD <span class="mini-pips">${pips(st.reload)}</span></span>
  `;
}

function refreshControlHintText() {
  if (camState.inspectMode) {
    controlsStrip.innerHTML = camState.controlMode === 'keyboard'
      ? `<span>INSPECT: <kbd>←</kbd><kbd>→</kbd> ORBIT</span><span><kbd>↑</kbd><kbd>↓</kbd> ZOOM</span><span><kbd>C</kbd> EXIT</span>`
      : `<span>INSPECT: <kbd>DRAG</kbd> ORBIT</span><span><kbd>SCROLL</kbd> ZOOM</span><span><kbd>C</kbd> EXIT</span>`;
  } else if (camState.controlMode === 'keyboard') {
    controlsStrip.innerHTML =
      `<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> DRIVE</span>` +
      `<span><kbd>←</kbd><kbd>→</kbd> TRAVERSE</span>` +
      `<span><kbd>Z</kbd> CENTER</span>` +
      `<span><kbd>Q</kbd> SIGHT</span>` +
      `<span><kbd>SPACE</kbd> FIRE</span>`;
  } else {
    controlsStrip.innerHTML =
      `<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> DRIVE</span>` +
      `<span><kbd>CLICK</kbd> FIRE</span>` +
      `<span><kbd>Q</kbd>/<kbd>RMB</kbd> SIGHT</span>` +
      `<span><kbd>E</kbd> SKILL</span>` +
      `<span><kbd>SHIFT</kbd> DRIFT</span>`;
  }
}

function setControlMode(mode) {
  camState.controlMode = mode === 'keyboard' ? 'keyboard' : 'mouse';
  try { localStorage.setItem('chibi_tank_ctrl_mode', camState.controlMode); } catch {}
  modeButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === camState.controlMode));
  if (camState.inspectMode) setInspectMode(false);
  else updateCursorAndReticles();
  refreshControlHintText();
}

function setInspectMode(enabled) {
  camState.inspectMode = enabled;
  inspectToggleBtn.classList.toggle('active', enabled);
  if (enabled) clearTouchControls();
  document.getElementById('mobile-touch-hud')?.classList.toggle('hidden', appMode !== 'battle' || camState.inspectMode);
  updateCursorAndReticles();
  refreshControlHintText();
}

function updateCursorAndReticles() {
  const inBattle = appMode === 'battle';
  container.classList.toggle('garage-cursor', appMode === 'garage');
  container.classList.toggle('inspect-cursor', inBattle && camState.inspectMode);
  container.classList.toggle('keyboard-cursor', inBattle && !camState.inspectMode && camState.controlMode === 'keyboard');
  reticle.cursorRing.visible = inBattle && !camState.inspectMode && camState.controlMode === 'mouse';
  reticle.gunGroup.visible = inBattle && !camState.inspectMode;
}

function refreshHudLabels() {
  const tkProg = progression.getUnitProgressSummary('tank', activeTankDef.id);
  const cmProg = progression.getUnitProgressSummary('cmd', activeCommanderDef.id);
  hudTankName.textContent = `${activeTankDef.name} [${tkProg.rankTag}]`;
  const autoTag = activeTankDef.autoTurret ? ` // ${activeTankDef.autoTurret.label}` : '';
  hudCommanderSub.textContent = `${activeCommanderDef.name.toUpperCase()} [${cmProg.rankTag}]${autoTag || ' // ' + activeCommanderDef.callsign}`;
  hudCommanderDot.style.background = activeCommanderDef.ability.accentHex;
  abilityIcon.innerHTML = ABILITY_SVGS[activeCommanderDef.ability.svgKey] || ABILITY_SVGS.bolt;
  abilityName.textContent = activeCommanderDef.ability.name;
  abilityBar.style.background = activeCommanderDef.ability.accentHex;
}

function selectCommander(id) {
  audio.unlock();
  if (!progression.isCommanderUnlocked(id, CAMPAIGNS)) {
    audio.playOverheatBeep();
    dockCmdAbility.textContent = 'LOCKED // CLEAR CAMPAIGN I (WOODLAND FRONT) TO UNLOCK SORA';
    return;
  }
  const next = getCommanderById(id);
  if (next.id === activeCommanderDef.id) return;
  activeCommanderDef = next;
  tank.swapCommander(activeCommanderDef);
  if (tank.commander) tank.commander.setTimedExpression('happy', 1.1, true);
  phys.abilityCooldown = 0;
  phys.abilityActiveTimer = 0;
  phys.abilityArmed = null;
  garage.setSelection(activeCommanderDef.id, activeTankDef.id);
  audio.playAbilityActivate();
  refreshHudLabels();
  renderGarageDock();
  if (!skillTreePanel.classList.contains('hidden')) renderSkillTreePanel();
}

function selectTank(id) {
  audio.unlock();
  const next = getTankById(id);
  if (next.id === activeTankDef.id) return;
  const hpRatio = phys.hp / Math.max(1, phys.maxHp);
  activeTankDef = next;

  battleScene.remove(tank.root);
  tank.dispose();
  tank = createChibiTank(activeTankDef, activeCommanderDef);
  tank.root.position.copy(phys.pos);
  tank.root.rotation.y = phys.yaw;
  battleScene.add(tank.root);

  phys.maxHp = getEffectiveMaxHp();
  phys.hp = Math.max(20, Math.round(phys.maxHp * hpRatio));
  phys.heaveVel -= 0.7;
  phys.reloadTimer = 0;

  garage.setSelection(activeCommanderDef.id, activeTankDef.id);
  audio.playAbilityActivate();
  refreshHudLabels();
  renderGarageDock();
  if (!skillTreePanel.classList.contains('hidden')) renderSkillTreePanel();
}

function triggerLockCycle() {
  const locked = legion.cycleLock(phys.pos, phys.turretWorldYaw, getEffectiveLockRange());
  audio.playLockAcquire(!!locked);
}

function onBugEliminated(bug) {
  progression.recordKill(activeTankDef.id, activeTankDef.shortName, activeCommanderDef.id, activeCommanderDef.name, bug.type);
  refreshHudLabels();
}

function handleMissionComplete(course, elapsedSec, kills) {
  phys.outcomeOpen = true;
  audio.playCommendation();
  progression.recordMissionClear(course, elapsedSec, activeTankDef.id, activeTankDef.shortName, activeCommanderDef.id, activeCommanderDef.name, CAMPAIGNS);
  refreshHudLabels();
  if (tank.commander) tank.commander.setTimedExpression('happy', 2.5, true);

  outcomeStampEl.textContent = `${course.code} SORTIE CLEARED`;
  outcomeStampEl.classList.add('victory');

  const nextMission = getNextMissionAfter(course.id);
  const unlockNote = nextMission ? ` // ${nextMission.code} READY` : ' // ALL 5 CAMPAIGNS CLEARED';
  defeatStatsEl.textContent = `${course.name} · ${formatTime(elapsedSec)} · ${String(kills).padStart(2, '0')} BUGS${unlockNote}`;

  btnRetryMission.textContent = nextMission ? `NEXT: ${nextMission.code} [R]` : 'REPLAY [R]';
  btnRetryMission.dataset.nextId = nextMission ? nextMission.id : course.id;
  defeatOverlayEl.classList.remove('hidden');
}

function damagePlayer(amount, sourcePos) {
  if (phys.defeated || phys.outcomeOpen || phys.invulnTimer > 0) return;
  if (activeCourse.objectiveType === 'training') return;
  phys.invulnTimer = 0.55;
  phys.hp = Math.max(0, phys.hp - amount);
  audio.playPlayerHit();
  camState.shake = Math.min(1.0, camState.shake + 0.52);

  damageFlashEl.classList.add('hit');
  setTimeout(() => damageFlashEl.classList.remove('hit'), 150);

  if (sourcePos) {
    const dx = phys.pos.x - sourcePos.x;
    const dz = phys.pos.z - sourcePos.z;
    const len = Math.hypot(dx, dz) || 1;
    phys.vel.x += (dx / len) * 2.0;
    phys.vel.z += (dz / len) * 2.0;
  }

  if (phys.hp <= 0) {
    phys.defeated = true;
    phys.outcomeOpen = true;
    vfx.spawnExplosion(phys.pos, { variant: 'mega_he', blastScale: 1.4 });
    outcomeStampEl.textContent = 'HULL DISABLED';
    outcomeStampEl.classList.remove('victory');
    defeatStatsEl.textContent = `${activeCourse.code}: ${activeCourse.name} // ${String(legion.kills).padStart(2, '0')} BUGS ELIMINATED`;
    btnRetryMission.textContent = 'RETRY SORTIE [R]';
    btnRetryMission.dataset.nextId = activeCourse.id;
    defeatOverlayEl.classList.remove('hidden');
  }
}

function healPlayer(baseAmount) {
  if (phys.defeated) return;
  const bonus = progression.getCommanderModifiers(activeCommanderDef.id).healBonus;
  phys.hp = Math.min(phys.maxHp, phys.hp + baseAmount + bonus);
  audio.playRepairPickup();
  if (tank.commander) tank.commander.setTimedExpression('happy', 1.1, true);
}

// UI Button Bindings
btnTitleStart.addEventListener('click', startFromTitle);
btnTitleReset.addEventListener('click', () => {
  audio.unlock();
  progression.resetSave();
  activeCommanderDef = COMMANDERS[0];
  activeTankDef = TANKS[0];
  selectTank(TANKS[0].id);
  selectCommander(COMMANDERS[0].id);
  syncGarageLockedStates();
  refreshTitleOverlay();
  startFromTitle();
});

garageDeployBtn.addEventListener('click', () => { audio.unlock(); phys.hangarAutoDismissed = true; setAppMode('battle'); });
btnToggleSkills.addEventListener('click', () => { audio.unlock(); toggleSkillTreePanel(); });
document.getElementById('st-close').addEventListener('click', () => skillTreePanel.classList.add('hidden'));
stTabTank.addEventListener('click', () => { activeSkillTab = 'tank'; renderSkillTreePanel(); });
stTabCmd.addEventListener('click', () => { activeSkillTab = 'cmd'; renderSkillTreePanel(); });
document.getElementById('st-respec').addEventListener('click', () => {
  audio.unlock();
  const isTank = activeSkillTab === 'tank';
  if (progression.respecSkills(isTank ? 'tank' : 'cmd', isTank ? activeTankDef.id : activeCommanderDef.id)) {
    audio.playAbilityActivate();
    phys.maxHp = getEffectiveMaxHp();
    phys.hp = Math.min(phys.hp, phys.maxHp);
    renderSkillTreePanel();
    renderGarageDock();
    refreshHudLabels();
  }
});

vtolPromptEl.addEventListener('click', () => { audio.unlock(); setAppMode('missions'); });
hangarPromptEl.addEventListener('click', () => { audio.unlock(); setAppMode('garage'); });
lockToggleBtn.addEventListener('click', () => { audio.unlock(); triggerLockCycle(); });

document.getElementById('mission-close').addEventListener('click', () => {
  phys.vtolAutoDismissed = true;
  setAppMode('battle');
});

btnRetryMission.addEventListener('click', () => {
  audio.unlock();
  const nextId = btnRetryMission.dataset.nextId;
  loadCourse(nextId && nextId !== 'training_base' ? getMissionById(nextId) : activeCourse);
});
document.getElementById('btn-outcome-base').addEventListener('click', () => {
  audio.unlock();
  loadCourse(TRAINING_COURSE);
});
document.getElementById('btn-cfg-base').addEventListener('click', () => {
  audio.unlock();
  studioDrawer.classList.add('hidden');
  studioBtn.classList.remove('active');
  loadCourse(TRAINING_COURSE);
});
document.getElementById('btn-cfg-title').addEventListener('click', () => {
  audio.unlock();
  studioDrawer.classList.add('hidden');
  studioBtn.classList.remove('active');
  loadCourse(TRAINING_COURSE, true);
});
document.getElementById('opt-beta-unlock').addEventListener('change', (e) => {
  progression.setBetaUnlockAll(e.target.checked);
  syncGarageLockedStates();
  if (appMode === 'missions') renderMissionDossier();
  if (appMode === 'garage') renderGarageDock();
});

modeButtons.forEach((btn) => btn.addEventListener('click', () => { audio.unlock(); setControlMode(btn.dataset.mode); }));
inspectToggleBtn.addEventListener('click', () => { audio.unlock(); setInspectMode(!camState.inspectMode); });
helpToggleBtn.addEventListener('click', () => controlsStrip.classList.toggle('force-open'));
abilityBtn.addEventListener('click', () => { audio.unlock(); triggerCommanderAbility(); });

soundBtn.addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  icoSoundOn.classList.toggle('hidden', audio.muted);
  icoSoundOff.classList.toggle('hidden', !audio.muted);
});

studioBtn.addEventListener('click', () => {
  const hidden = studioDrawer.classList.toggle('hidden');
  studioBtn.classList.toggle('active', !hidden);
});
studioCloseBtn.addEventListener('click', () => {
  studioDrawer.classList.add('hidden');
  studioBtn.classList.remove('active');
});

document.getElementById('opt-outlines').addEventListener('change', (e) => setOutlinesEnabled(e.target.checked));

const optTouchControls = document.getElementById('opt-touch-controls');
const touchDriveZone = document.getElementById('touch-drive-zone');
const touchDriveBase = document.getElementById('touch-drive-base');
const touchDriveKnob = document.getElementById('touch-drive-knob');
const touchFireBtn = document.getElementById('touch-fire-btn');
const touchDriftBtn = document.getElementById('touch-drift-btn');
const touchDriftSub = document.getElementById('touch-drift-sub');
const touchLockBtn = document.getElementById('touch-lock-btn');
const touchLockSub = document.getElementById('touch-lock-sub');
const touchSkillBtn = document.getElementById('touch-skill-btn');
const touchSkillName = document.getElementById('touch-skill-name');
const touchSkillSub = document.getElementById('touch-skill-sub');

function setTouchControlsEnabled(enabled) {
  touchControlsEnabled = !!enabled;
  document.body.classList.toggle('touch-active', touchControlsEnabled);
  if (optTouchControls) optTouchControls.checked = touchControlsEnabled;
  if (!touchControlsEnabled) clearTouchControls();
}

if (optTouchControls) {
  optTouchControls.addEventListener('change', (e) => {
    touchManuallySet = true;
    setTouchControlsEnabled(e.target.checked);
  });
}

// Left Analog Virtual Drive Stick
if (touchDriveZone && touchDriveBase && touchDriveKnob) {
  const maxStickRadius = 42;
  const updateDriveStick = (clientX, clientY) => {
    const dx = clientX - touchInput.driveCenterX;
    const dy = clientY - touchInput.driveCenterY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxStickRadius);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clampedDist;
    const oy = Math.sin(angle) * clampedDist;
    touchDriveKnob.style.transform = `translate3d(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px), 0)`;

    const norm = clampedDist / maxStickRadius;
    if (norm < 0.14) {
      touchInput.forward = 0;
      touchInput.turn = 0;
    } else {
      const scaled = (norm - 0.14) / 0.86;
      const nx = (ox / maxStickRadius) * (scaled / Math.max(0.001, norm));
      const ny = (oy / maxStickRadius) * (scaled / Math.max(0.001, norm));
      touchInput.forward = THREE.MathUtils.clamp(-ny, -1, 1);
      touchInput.turn = THREE.MathUtils.clamp(-nx, -1, 1);
    }
  };

  touchDriveZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    if (touchInput.drivePointerId !== null) return;
    touchInput.drivePointerId = e.pointerId;
    touchDriveZone.setPointerCapture?.(e.pointerId);
    const rect = touchDriveBase.getBoundingClientRect();
    touchInput.driveCenterX = rect.left + rect.width * 0.5;
    touchInput.driveCenterY = rect.top + rect.height * 0.5;
    touchDriveBase.classList.add('active');
    updateDriveStick(e.clientX, e.clientY);
  });

  touchDriveZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== touchInput.drivePointerId) return;
    e.preventDefault();
    updateDriveStick(e.clientX, e.clientY);
  });

  const endDrive = (e) => {
    if (e.pointerId !== touchInput.drivePointerId) return;
    touchInput.drivePointerId = null;
    touchInput.forward = 0;
    touchInput.turn = 0;
    touchDriveBase.classList.remove('active');
    touchDriveKnob.style.transform = 'translate3d(-50%, -50%, 0)';
  };
  touchDriveZone.addEventListener('pointerup', endDrive);
  touchDriveZone.addEventListener('pointercancel', endDrive);
}

// Right Primary FIRE Pad (Hold to Fire + Horizontal Drag to Traverse Turret)
if (touchFireBtn) {
  touchFireBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    touchInput.firePointerId = e.pointerId;
    touchInput.fireLastX = e.clientX;
    touchInput.firing = true;
    touchFireBtn.setPointerCapture?.(e.pointerId);
    touchFireBtn.classList.add('pressed');
    if (appMode === 'battle' && !camState.inspectMode && !phys.defeated && !phys.outcomeOpen) {
      tryFireCannon();
    }
  });
  touchFireBtn.addEventListener('pointermove', (e) => {
    if (e.pointerId !== touchInput.firePointerId) return;
    e.preventDefault();
    const dx = e.clientX - touchInput.fireLastX;
    touchInput.fireLastX = e.clientX;
    if (Math.abs(dx) > 0.5) {
      touchInput.turretSwipeDelta -= dx * 0.0085;
      if (Math.abs(dx) > 4 && legion.lockedTarget) legion.clearLock();
    }
  });
  const endFire = (e) => {
    if (e.pointerId !== touchInput.firePointerId) return;
    touchInput.firePointerId = null;
    touchInput.firing = false;
    touchFireBtn.classList.remove('pressed');
  };
  touchFireBtn.addEventListener('pointerup', endFire);
  touchFireBtn.addEventListener('pointercancel', endFire);
}

// DRIFT Hold Button
if (touchDriftBtn) {
  touchDriftBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    touchInput.drifting = true;
    touchDriftBtn.setPointerCapture?.(e.pointerId);
    touchDriftBtn.classList.add('pressed');
  });
  const endDrift = () => {
    touchInput.drifting = false;
    touchDriftBtn.classList.remove('pressed');
  };
  touchDriftBtn.addEventListener('pointerup', endDrift);
  touchDriftBtn.addEventListener('pointercancel', endDrift);
}

// SIGHT LOCK & COMMANDER SKILL Tap Buttons
if (touchLockBtn) {
  touchLockBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    if (appMode === 'battle' && !phys.defeated && !phys.outcomeOpen) triggerLockCycle();
  });
}
if (touchSkillBtn) {
  touchSkillBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    if (appMode === 'battle' && !phys.defeated && !phys.outcomeOpen) triggerCommanderAbility();
  });
}

document.querySelectorAll('#opt-quality .seg-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#opt-quality .seg-opt').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    applyQualityTier(btn.dataset.val);
  });
});

document.querySelectorAll('#opt-susp .seg-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#opt-susp .seg-opt').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    suspScale = SUSPENSION_SCALES[btn.dataset.val] || SUSPENSION_SCALES.balanced;
  });
});

// ============================================================================
// 6. ABILITIES & BALLISTIC + PITCH-LOB + SEEKER FIRING
// ============================================================================
function triggerCommanderAbility() {
  if (phys.defeated || phys.outcomeOpen || phys.abilityCooldown > 0 || phys.abilityArmed || phys.abilityActiveTimer > 0) return;

  const ab = activeCommanderDef.ability;
  const cmMods = progression.getCommanderModifiers(activeCommanderDef.id);

  audio.playAbilityActivate();
  vfx.spawnAbilityBurst(phys.pos.clone().add(new THREE.Vector3(0, 1.9, 0)), ab.vfxHex);
  if (tank.commander) tank.commander.setTimedExpression('ability', 1.5, true);

  const effCd = ab.cooldown * cmMods.cdMul;
  const effDur = (ab.duration || 0) * cmMods.durMul;

  if (ab.id === 'rapid_volley') {
    phys.abilityActiveTimer = effDur;
    phys.abilityCooldown = effCd;
    phys.reloadTimer = 0;
  } else if (ab.id === 'nitro_overdrift') {
    phys.boostFuel = 1.0;
    phys.boostOverheated = false;
    phys.boostCooldownDelay = 0;
    phys.abilityActiveTimer = effDur;
    phys.abilityCooldown = effCd;
    phys.pitchVel -= 0.9;
  } else if (ab.id === 'seeker_salvo') {
    phys.abilityActiveTimer = effDur;
    phys.abilityCooldown = effCd;
    phys.reloadTimer = 0;
    if (!legion.lockedTarget || !legion.lockedTarget.alive) {
      legion.cycleLock(phys.pos, phys.turretWorldYaw, getEffectiveLockRange());
    }
  } else if (ab.id === 'mega_he') {
    phys.abilityArmed = 'mega_he';
    phys.reloadTimer = 0;
  } else if (ab.id === 'rail_piercer') {
    phys.abilityArmed = 'rail';
    phys.reloadTimer = 0;
  }
}

const _muzzleWorldPos = new THREE.Vector3();
const _breechWorldPos = new THREE.Vector3();
const _muzzleQuat = new THREE.Quaternion();
const _muzzleDir = new THREE.Vector3();
const _autoMuzzlePos = new THREE.Vector3();
const _autoTgtPos = new THREE.Vector3();

function tryFireCannon() {
  if (phys.defeated || phys.outcomeOpen || phys.reloadTimer > 0) return;

  const tp = activeTankDef.physics;
  const tkMods = progression.getTankModifiers(activeTankDef.id);
  const cmMods = progression.getCommanderModifiers(activeCommanderDef.id);
  const isRapid = activeCommanderDef.ability.id === 'rapid_volley' && phys.abilityActiveTimer > 0;
  const isSeeker = activeCommanderDef.ability.id === 'seeker_salvo' && phys.abilityActiveTimer > 0;
  phys.reloadTimer = tp.reloadDuration * tkMods.reloadMul * cmMods.reloadMul * (isRapid ? 0.45 : isSeeker ? 0.78 : 1.0);

  let variant = 'normal';
  let shellSpeed = tp.shellSpeed;
  let shellGravity = tp.shellGravity;
  let blastRadius = tp.blastRadius * tkMods.blastMul;
  let piercing = false;
  let recoilExtra = 1.0;

  if (phys.abilityArmed === 'mega_he') {
    variant = 'mega_he';
    blastRadius = tp.blastRadius * tkMods.blastMul * 2.35 * cmMods.powerMul;
    shellSpeed = tp.shellSpeed * 0.88;
    recoilExtra = 1.65;
    phys.abilityArmed = null;
    phys.abilityCooldown = activeCommanderDef.ability.cooldown * cmMods.cdMul;
  } else if (phys.abilityArmed === 'rail') {
    variant = 'rail';
    shellSpeed = tp.shellSpeed * 2.15;
    shellGravity = 1.0;
    piercing = true;
    recoilExtra = 1.35;
    phys.abilityArmed = null;
    phys.abilityCooldown = activeCommanderDef.ability.cooldown * cmMods.cdMul;
  } else if (isSeeker) {
    variant = 'seeker';
    shellSpeed = tp.shellSpeed * 1.15;
    shellGravity = 2.0;
  }

  tank.root.updateMatrixWorld(true);
  tank.muzzlePoint.getWorldPosition(_muzzleWorldPos);
  tank.muzzlePoint.getWorldQuaternion(_muzzleQuat);
  _muzzleDir.set(0, 0, 1).applyQuaternion(_muzzleQuat).normalize();
  _breechWorldPos.set(phys.pos.x, 0.95, phys.pos.z);

  // ZERO-BLINDSPOT POINT-BLANK SWEEP:
  // If a bug is hugging your hull right between the turret center and muzzle tip, blast it immediately!
  const directDamage = activeTankDef.combat.shellDamage * tkMods.dmgMul * (variant === 'mega_he' || variant === 'rail' ? cmMods.powerMul : 1.0);
  const splashDamage = activeTankDef.combat.splashDamage * tkMods.dmgMul;
  const pbHit = legion.checkShellHit(_breechWorldPos, _muzzleWorldPos, {
    directDamage,
    splashDamage,
    blastRadius: Math.max(blastRadius, 5.2),
    variant,
    piercing,
    onKillCallback: onBugEliminated,
  });

  if (pbHit && pbHit.hit) {
    vfx.spawnExplosion(pbHit.point, { isTarget: true, variant, blastScale: blastRadius / 4.5 });
    audio.playImpact(true, pbHit.armoredClank);
    if (pbHit.armoredClank) audio.playArmorClank();
    arena.applyBlastToProps(pbHit.point, blastRadius, 12, (bPos) => {
      vfx.spawnExplosion(bPos, { isTarget: true, variant: 'mega_he', blastScale: 1.5 });
      audio.playImpact(true, true);
      legion.applyExplosionDamage(bPos, 8.2, 110, { ignoreArmor: true, onKillCallback: onBugEliminated });
    });
  }
  if (!pbHit || !pbHit.hit || piercing) {
    const locked = legion.lockedTarget && legion.lockedTarget.alive ? legion.lockedTarget : null;
    let shellVel = _muzzleDir.clone().multiplyScalar(shellSpeed);
    let homingTarget = null;

    if (isSeeker && locked) {
      homingTarget = locked;
      const sol = legion.getLockAimSolution(_muzzleWorldPos, shellSpeed, shellGravity);
      if (sol) {
        shellVel = sol.leadPoint.clone().sub(_muzzleWorldPos).normalize().multiplyScalar(shellSpeed);
      }
    } else {
      // Check for close-in ground threats (<16m) so shells depress cleanly right onto point-blank bugs!
      const pbTarget = (locked && !locked.isAirborne && Math.hypot(locked.pos.x - phys.pos.x, locked.pos.z - phys.pos.z) < 16.5)
        ? locked
        : legion.getPointBlankTarget(phys.pos, phys.turretWorldYaw, 16.0);
      const mouseAimDist = camState.controlMode === 'mouse'
        ? Math.hypot(aimWorldPoint.x - phys.pos.x, aimWorldPoint.z - phys.pos.z)
        : Infinity;

      const aaPitch = legion.getAntiAirPitch(_muzzleWorldPos, phys.turretWorldYaw);
      if (aaPitch > 0.02) {
        shellVel.y = Math.sin(aaPitch) * shellSpeed + (variant === 'rail' ? 0.25 : 1.15);
      } else if (pbTarget) {
        // Direct close-quarters gun depression straight onto the bug's body!
        const tgtY = pbTarget.type === 'hive' ? 1.5 : pbTarget.type === 'boss' ? 1.2 : 0.45;
        const dx = pbTarget.pos.x - _muzzleWorldPos.x;
        const dz = pbTarget.pos.z - _muzzleWorldPos.z;
        const horiz = Math.max(0.6, Math.hypot(dx, dz));
        const tF = horiz / shellSpeed;
        const dy = (tgtY - _muzzleWorldPos.y) + 0.5 * shellGravity * tF * tF;
        shellVel.set((dx / horiz) * shellSpeed, dy / Math.max(0.05, tF), (dz / horiz) * shellSpeed);
      } else if (camState.controlMode === 'mouse' && mouseAimDist < 15.5) {
        // Mouse mode close-in ground click aims directly at your cursor ring!
        const dx = aimWorldPoint.x - _muzzleWorldPos.x;
        const dz = aimWorldPoint.z - _muzzleWorldPos.z;
        const horiz = Math.max(0.8, Math.hypot(dx, dz));
        const tF = horiz / shellSpeed;
        const dy = (0.35 - _muzzleWorldPos.y) + 0.5 * shellGravity * tF * tF;
        shellVel.set((dx / horiz) * shellSpeed, dy / Math.max(0.05, tF), (dz / horiz) * shellSpeed);
      } else {
        // Standard ballistic firing + INTENTIONAL GAS-TAP PITCH-LOB TECH!
        const pitchLift = Math.max(0, -phys.pitch) * (0.85 + tkMods.lobBonus);
        shellVel.y += (variant === 'rail' ? 0.25 : 1.30) + pitchLift * shellSpeed;
      }
    }

    vfx.spawnShell(_muzzleWorldPos, shellVel, {
      variant,
      gravity: shellGravity,
      blastRadius,
      piercing,
      homingTarget,
      flakRadius: (homingTarget ? 2.45 : 1.35) * cmMods.flakMul,
    });
  }
  vfx.spawnMuzzleBlast(_muzzleWorldPos, _muzzleDir, variant);

  tank.triggerFireRecoil(recoilExtra);
  audio.playCannonFire(variant === 'seeker' ? 'rail' : variant, tp.recoilKick);

  const relYaw = phys.turretLocalYaw;
  const k = tp.recoilKick * suspScale.recoilMul * recoilExtra;
  phys.pitchVel -= Math.cos(relYaw) * 1.65 * k;
  phys.rollVel += Math.sin(relYaw) * 1.45 * k;
  phys.heaveVel -= 0.52 * k;
  phys.vel.addScaledVector(_muzzleDir, -tp.chassisPushback * 0.72 * recoilExtra);

  camState.shake = Math.min(1.0, camState.shake + 0.44 * recoilExtra);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// ============================================================================
// 7. MAIN SIMULATION, WEIGHTY HANDLING & LIVE 3D TITLE CAMERA
// ============================================================================
const clock = new THREE.Clock();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _groundN = new THREE.Vector3();
const _qSlope = new THREE.Quaternion();
const _qYaw = new THREE.Quaternion();
const _worldTmp = new THREE.Vector3();
const _dustVel = new THREE.Vector3();
const _treadPos = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function updateTankPhysics(dt) {
  const step = Math.min(dt, 0.05);
  const tp = activeTankDef.physics;
  const tkMods = progression.getTankModifiers(activeTankDef.id);
  const cmMods = progression.getCommanderModifiers(activeCommanderDef.id);

  if (phys.invulnTimer > 0) phys.invulnTimer = Math.max(0, phys.invulnTimer - step);

  const lockedControls = camState.inspectMode || phys.defeated || phys.outcomeOpen;
  const allowArrowDrive = camState.controlMode === 'mouse';
  const kbForward = lockedControls ? 0 :
    ((keys.has('KeyW') || (allowArrowDrive && keys.has('ArrowUp'))) ? 1 : 0) -
    ((keys.has('KeyS') || (allowArrowDrive && keys.has('ArrowDown'))) ? 1 : 0);
  const kbTurn = lockedControls ? 0 :
    ((keys.has('KeyA') || (allowArrowDrive && keys.has('ArrowLeft'))) ? 1 : 0) -
    ((keys.has('KeyD') || (allowArrowDrive && keys.has('ArrowRight'))) ? 1 : 0);
  const forwardIn = lockedControls ? 0 : THREE.MathUtils.clamp(kbForward + touchInput.forward, -1, 1);
  const turnIn = lockedControls ? 0 : THREE.MathUtils.clamp(kbTurn + touchInput.turn, -1, 1);
  const wantsDrift = !lockedControls && (keys.has('ShiftLeft') || keys.has('ShiftRight') || touchInput.drifting);

  if (camState.inspectMode) {
    const orbitSpin = ((keys.has('ArrowLeft') || keys.has('KeyA') || keys.has('KeyJ')) ? 1 : 0) -
                      ((keys.has('ArrowRight') || keys.has('KeyD') || keys.has('KeyL')) ? 1 : 0);
    const orbitZoomIn = ((keys.has('ArrowUp') || keys.has('KeyW')) ? 1 : 0) -
                        ((keys.has('ArrowDown') || keys.has('KeyS')) ? 1 : 0);
    camState.orbitYaw += orbitSpin * 1.8 * step;
    camState.orbitDist = THREE.MathUtils.clamp(camState.orbitDist - orbitZoomIn * 4.5 * step, 3.2, 14.0);
  }

  if (phys.abilityActiveTimer > 0) phys.abilityActiveTimer = Math.max(0, phys.abilityActiveTimer - step);
  if (phys.abilityCooldown > 0) phys.abilityCooldown = Math.max(0, phys.abilityCooldown - step);

  const isNitroAbility = activeCommanderDef.ability.id === 'nitro_overdrift' && phys.abilityActiveTimer > 0;
  const isRapidAbility = activeCommanderDef.ability.id === 'rapid_volley' && phys.abilityActiveTimer > 0;
  const isSeekerAbility = activeCommanderDef.ability.id === 'seeker_salvo' && phys.abilityActiveTimer > 0;

  if (isNitroAbility) {
    phys.isDrifting = Math.abs(forwardIn) > 0;
    phys.boostOverheated = false;
    phys.boostFuel = 1.0;
  } else {
    const canDrift = !phys.boostOverheated && phys.boostFuel > 0.01 && Math.abs(forwardIn) > 0;
    if (wantsDrift && canDrift) {
      phys.isDrifting = true;
      phys.boostCooldownDelay = 0.85;
      phys.boostFuel = Math.max(0, phys.boostFuel - step * (0.58 / tkMods.driftMul));
      if (!phys.wasDrifting) { audio.playDriftBoost(); phys.pitchVel -= 0.65 * tp.recoilKick; }
      if (phys.boostFuel <= 0.001) {
        phys.boostFuel = 0; phys.boostOverheated = true; phys.isDrifting = false;
        phys.boostCooldownDelay = 1.1; audio.playOverheatBeep();
      }
    } else {
      phys.isDrifting = false;
      if (phys.boostCooldownDelay > 0) phys.boostCooldownDelay = Math.max(0, phys.boostCooldownDelay - step);
      else {
        phys.boostFuel = Math.min(1, phys.boostFuel + step * 0.22 * tkMods.driftMul);
        if (phys.boostOverheated && phys.boostFuel >= 0.35) phys.boostOverheated = false;
      }
    }
  }
  phys.wasDrifting = phys.isDrifting;

  if (phys.reloadTimer > 0) phys.reloadTimer = Math.max(0, phys.reloadTimer - step);
  if (!lockedControls && (keys.has('Space') || touchInput.firing || (mouseDownLeft && camState.controlMode === 'mouse'))) {
    tryFireCannon();
  }

  _fwd.set(Math.sin(phys.yaw), 0, Math.cos(phys.yaw));
  _right.set(Math.cos(phys.yaw), 0, -Math.sin(phys.yaw));

  // Heavy, decisive steering (no janky overshoot!)
  const activeTurnRate = (phys.isDrifting || isNitroAbility) ? tp.driftTurnRate : tp.turnRate;
  phys.yawVel = THREE.MathUtils.lerp(phys.yawVel, turnIn * activeTurnRate * (forwardIn < 0 ? -1 : 1), 1 - Math.exp(-9.5 * step));
  const yawDelta = phys.yawVel * step;
  phys.yaw = wrapAngle(phys.yaw + yawDelta);

  _fwd.set(Math.sin(phys.yaw), 0, Math.cos(phys.yaw));
  _right.set(Math.cos(phys.yaw), 0, -Math.sin(phys.yaw));

  let localVelZ = phys.vel.dot(_fwd);
  let localVelX = phys.vel.dot(_right);

  const nitroMult = isNitroAbility ? 1.42 : 1.0;
  const maxSpd = (tp.maxSpeed + (phys.isDrifting ? tp.driftBonusSpeed : 0)) * nitroMult * tkMods.speedMul;
  const targetSpeed = forwardIn > 0 ? maxSpd * forwardIn : forwardIn < 0 ? tp.maxRev * tkMods.speedMul * (-forwardIn) : 0;
  const isBraking = forwardIn !== 0 && Math.sign(forwardIn) !== Math.sign(localVelZ) && Math.abs(localVelZ) > 0.6;
  const accelRate = (isBraking ? tp.brakeAccel : forwardIn !== 0 ? (phys.isDrifting ? tp.accel * 1.4 : tp.accel) : 4.8) * tkMods.accelMul;

  localVelZ = THREE.MathUtils.lerp(localVelZ, targetSpeed, 1 - Math.exp(-accelRate * step));
  // Heavy biting track grip — eliminates soapy lateral sliding!
  localVelX *= Math.exp(-(isNitroAbility ? 3.2 : phys.isDrifting ? 4.2 : 12.8) * step);

  phys.vel.copy(_fwd).multiplyScalar(localVelZ).addScaledVector(_right, localVelX);
  phys.pos.addScaledVector(phys.vel, step);
  clampPositionToFairway(phys.pos, arena.spine, 1.8);
  phys.pos.y = getGroundHeight(phys.pos.x, phys.pos.z);
  getGroundNormal(phys.pos.x, phys.pos.z, _groundN);

  arena.collideTank(phys.pos, phys.vel);

  // Physical Base Landmarks (VTOL Pad & Armored Hangar Bay)
  const onVtolNow = arena.isPlayerOnVtolPad(phys.pos);
  phys.onVtolPad = onVtolNow;
  if (onVtolNow) {
    vtolPromptEl.classList.remove('hidden');
    if (!phys.vtolAutoDismissed && phys.vel.length() < 3.2) {
      phys.vtolDwellTimer += step;
      if (phys.vtolDwellTimer >= 0.65) {
        phys.vtolDwellTimer = 0;
        phys.vtolAutoDismissed = true;
        setAppMode('missions');
      }
    }
  } else {
    vtolPromptEl.classList.add('hidden');
    phys.vtolDwellTimer = 0;
    phys.vtolAutoDismissed = false;
  }

  const onHangarNow = arena.isPlayerOnHangarPad(phys.pos);
  phys.onHangarPad = onHangarNow;
  if (onHangarNow) {
    const unspent = progression.getTotalUnspentPoints();
    hangarPromptLbl.textContent = unspent > 0
      ? `ENTER HANGAR BAY — ${unspent} SKILL POINT${unspent > 1 ? 'S' : ''} READY`
      : 'ENTER HANGAR BAY — CREW & SKILL TREES';
    hangarPromptEl.classList.remove('hidden');
    if (!phys.hangarAutoDismissed && phys.vel.length() < 3.2) {
      phys.hangarDwellTimer += step;
      if (phys.hangarDwellTimer >= 0.65) {
        phys.hangarDwellTimer = 0;
        phys.hangarAutoDismissed = true;
        setAppMode('garage');
      }
    }
  } else {
    hangarPromptEl.classList.add('hidden');
    phys.hangarDwellTimer = 0;
    phys.hangarAutoDismissed = false;
  }

  // Heavy, Planted Damped Suspension (Preserves intentional Gas-Tap Pitch-Lob kick without flopping!)
  const localAccelZ = (localVelZ - phys.lastLocalVelZ) / Math.max(0.001, step);
  const localAccelX = (localVelX - phys.lastLocalVelX) / Math.max(0.001, step) + phys.yawVel * localVelZ * 0.45;
  phys.lastLocalVelZ = localVelZ;
  phys.lastLocalVelX = localVelX;

  const targetPitch = THREE.MathUtils.clamp(-localAccelZ * 0.011, -0.11, 0.12);
  const targetRoll = THREE.MathUtils.clamp(-localAccelX * 0.0085, -0.10, 0.10);
  const s = tp.suspension;
  phys.pitchVel += ((targetPitch - phys.pitch) * (s.kPitch * suspScale.kMul) - phys.pitchVel * (s.cPitch * suspScale.cMul)) * step;
  phys.rollVel += ((targetRoll - phys.roll) * (s.kRoll * suspScale.kMul) - phys.rollVel * (s.cRoll * suspScale.cMul)) * step;
  phys.heaveVel += ((-phys.heave) * (s.kHeave * suspScale.kMul) - phys.heaveVel * (s.cHeave * suspScale.cMul)) * step;
  phys.pitch = THREE.MathUtils.clamp(phys.pitch + phys.pitchVel * step, -0.15, 0.15);
  phys.roll = THREE.MathUtils.clamp(phys.roll + phys.rollVel * step, -0.13, 0.13);
  phys.heave = THREE.MathUtils.clamp(phys.heave + phys.heaveVel * step, -0.11, 0.11);

  tank.root.position.copy(phys.pos);
  _qSlope.setFromUnitVectors(_up, _groundN);
  _qYaw.setFromAxisAngle(_up, phys.yaw);
  tank.root.quaternion.slerp(_qSlope.multiply(_qYaw), 1 - Math.exp(-15 * step));

  // HULL-COUPLED TURRET & VIEW TURNING + FINE TRAVERSE!
  let aimOffsetYaw = 0;
  let desiredGunPitch = -0.02;
  const maxTurretRate = tp.turretRate * tkMods.turretMul * (isRapidAbility ? 1.38 : 1.0);
  const fineTurretRate = tp.turretFineRate * tkMods.turretMul * (isRapidAbility ? 1.20 : 1.0);
  const turretAccel = tp.turretAccel * (isRapidAbility ? 1.35 : 1.0);

  const locked = legion.lockedTarget && legion.lockedTarget.alive ? legion.lockedTarget : null;

  if (!lockedControls) {
    const kbAim = camState.controlMode === 'keyboard'
      ? (((keys.has('ArrowLeft') || keys.has('KeyJ')) ? 1 : 0) - ((keys.has('ArrowRight') || keys.has('KeyL')) ? 1 : 0))
      : 0;

    if (locked && kbAim === 0) {
      phys.recenterTurret = false;
      const sol = legion.getLockAimSolution(phys.pos, tp.shellSpeed, tp.shellGravity);
      if (sol) {
        const targetYaw = isSeekerAbility ? sol.yaw : Math.atan2(locked.pos.x - phys.pos.x, locked.pos.z - phys.pos.z);
        const diff = wrapAngle(targetYaw - phys.turretWorldYaw);
        aimOffsetYaw = diff;
        const trackRate = maxTurretRate * (isSeekerAbility ? 1.55 : 1.15);
        const desiredVel = THREE.MathUtils.clamp(diff * 4.2, -trackRate, trackRate);
        phys.turretYawVel = THREE.MathUtils.lerp(phys.turretYawVel, desiredVel, 1 - Math.exp(-11 * step));
        phys.turretWorldYaw = wrapAngle(phys.turretWorldYaw + phys.turretYawVel * step);
        if (locked.isAirborne) {
          desiredGunPitch = -THREE.MathUtils.clamp(sol.pitch * 0.85, 0.02, 0.34);
        }
        aimWorldPoint.copy(sol.leadPoint);
        aimWorldPoint.y = 0.08;
      }
    } else if (camState.controlMode === 'keyboard') {
      // HULL-COUPLED VIEW: turning hull (A/D) naturally rotates turret & chase camera together!
      // Pressing ArrowLeft/Right still traverses turret independently whenever you want!
      phys.turretWorldYaw = wrapAngle(phys.turretWorldYaw + yawDelta);

      const kbRangeIn = ((keys.has('ArrowUp') || keys.has('KeyI')) ? 1 : 0) -
                        ((keys.has('ArrowDown') || keys.has('KeyK')) ? 1 : 0);
      camState.kbAimRange = THREE.MathUtils.clamp(camState.kbAimRange + kbRangeIn * 16 * step, 4, 68);

      if (kbAim !== 0) {
        phys.recenterTurret = false;
        if (locked) legion.clearLock();
        if (kbAim !== phys.kbAimLastDir) { phys.kbAimHoldTime = 0; phys.turretYawVel = 0; }
        phys.kbAimLastDir = kbAim;
        phys.kbAimHoldTime += step;
        const rampT = THREE.MathUtils.clamp((phys.kbAimHoldTime - 0.18) / 0.50, 0, 1);
        const speed = THREE.MathUtils.lerp(fineTurretRate, maxTurretRate, rampT * rampT);
        phys.turretYawVel = THREE.MathUtils.lerp(phys.turretYawVel, kbAim * speed, 1 - Math.exp(-18 * step));
      } else if (phys.recenterTurret) {
        const diff = wrapAngle(phys.yaw - phys.turretWorldYaw);
        if (Math.abs(diff) < 0.02) {
          phys.turretWorldYaw = phys.yaw;
          phys.turretYawVel = 0;
          phys.recenterTurret = false;
        } else {
          phys.turretYawVel = THREE.MathUtils.clamp(diff * 6.0, -maxTurretRate * 1.4, maxTurretRate * 1.4);
        }
      } else {
        phys.kbAimHoldTime = 0;
        phys.kbAimLastDir = 0;
        phys.turretYawVel *= Math.exp(-28 * step);
        if (Math.abs(phys.turretYawVel) < 0.01) phys.turretYawVel = 0;
      }

      phys.turretWorldYaw = wrapAngle(phys.turretWorldYaw + phys.turretYawVel * step + touchInput.turretSwipeDelta);
      touchInput.turretSwipeDelta = 0;
      aimOffsetYaw = kbAim * 0.48;
      aimWorldPoint.set(
        phys.pos.x + Math.sin(phys.turretWorldYaw) * camState.kbAimRange,
        0.08,
        phys.pos.z + Math.cos(phys.turretWorldYaw) * camState.kbAimRange
      );
    } else if (pointerActive) {
      raycaster.setFromCamera(pointerNDC, battleCamera);
      aimPlane.constant = -0.9;
      if (raycaster.ray.intersectPlane(aimPlane, aimWorldPoint)) {
        const dx = aimWorldPoint.x - phys.pos.x;
        const dz = aimWorldPoint.z - phys.pos.z;
        if (Math.hypot(dx, dz) > 0.6) {
          const desiredWorldYaw = Math.atan2(dx, dz);
          const diff = wrapAngle(desiredWorldYaw - phys.turretWorldYaw);
          aimOffsetYaw = diff;
          const desiredVel = THREE.MathUtils.clamp(diff * 3.8, -maxTurretRate, maxTurretRate);
          phys.turretYawVel = THREE.MathUtils.lerp(phys.turretYawVel, desiredVel, 1 - Math.exp(-turretAccel * step));
          if (Math.abs(diff) < 0.003 && Math.abs(phys.turretYawVel) < 0.03) phys.turretYawVel = 0;
          else phys.turretWorldYaw = wrapAngle(phys.turretWorldYaw + phys.turretYawVel * step);
        }
        reticle.cursorRing.position.set(aimWorldPoint.x, 0.08, aimWorldPoint.z);
      }
    }
  } else {
    phys.turretYawVel *= Math.exp(-8 * step);
    const diff = wrapAngle(phys.yaw - phys.turretWorldYaw);
    phys.turretWorldYaw = wrapAngle(phys.turretWorldYaw + diff * (1 - Math.exp(-4 * step)));
  }

  // Visible close-range gun depression when aiming at nearby ground threats!
  if (!lockedControls && desiredGunPitch > -0.05) {
    const closeBug = legion.getPointBlankTarget(phys.pos, phys.turretWorldYaw, 15.0);
    if (closeBug) {
      const cDist = Math.max(2.0, Math.hypot(closeBug.pos.x - phys.pos.x, closeBug.pos.z - phys.pos.z));
      desiredGunPitch = THREE.MathUtils.clamp(Math.atan2(0.75, cDist), 0.02, 0.24);
    } else if (camState.controlMode === 'mouse') {
      const mDist = Math.hypot(aimWorldPoint.x - phys.pos.x, aimWorldPoint.z - phys.pos.z);
      if (mDist < 13.5) desiredGunPitch = THREE.MathUtils.clamp(Math.atan2(0.75, Math.max(2.2, mDist)), 0.02, 0.22);
    }
  }

  if (touchInput.turretSwipeDelta !== 0) {
    phys.turretWorldYaw = wrapAngle(phys.turretWorldYaw + touchInput.turretSwipeDelta);
    touchInput.turretSwipeDelta = 0;
  }
  phys.gunPitch = THREE.MathUtils.lerp(phys.gunPitch, desiredGunPitch, 1 - Math.exp(-10 * step));
  phys.turretLocalYaw = wrapAngle(phys.turretWorldYaw - phys.yaw);

  // TIGER I HEAVY AUTOMATED CLOSE-DEFENSE ROOF TURRET AI!
  if (activeTankDef.autoTurret && tank.autoTurret && !phys.defeated && !phys.outcomeOpen) {
    const atCfg = activeTankDef.autoTurret;
    if (phys.autoTurretCooldown > 0) phys.autoTurretCooldown = Math.max(0, phys.autoTurretCooldown - step);
    const autoTgt = legion.getAutoTurretTarget(phys.pos, atCfg.range);
    if (autoTgt) {
      phys.autoTurretTracking = true;
      const dx = autoTgt.pos.x - phys.pos.x;
      const dz = autoTgt.pos.z - phys.pos.z;
      const horiz = Math.max(0.5, Math.hypot(dx, dz));
      const tgtY = autoTgt.pos.y + (autoTgt.isAirborne ? 0 : autoTgt.type === 'boss' ? 1.3 : 0.65);
      const desYaw = Math.atan2(dx, dz);
      const desPitch = THREE.MathUtils.clamp(-Math.atan2(tgtY - 1.65, horiz), -0.58, 0.36);

      const yDiff = wrapAngle(desYaw - phys.autoTurretWorldYaw);
      const maxStepYaw = atCfg.turnRate * step;
      phys.autoTurretWorldYaw = wrapAngle(phys.autoTurretWorldYaw + THREE.MathUtils.clamp(yDiff, -maxStepYaw, maxStepYaw));
      phys.autoTurretPitch = THREE.MathUtils.lerp(phys.autoTurretPitch, desPitch, 1 - Math.exp(-12 * step));

      if (Math.abs(yDiff) < 0.32 && phys.autoTurretCooldown <= 0) {
        phys.autoTurretCooldown = atCfg.fireInterval;
        tank.root.updateMatrixWorld(true);
        tank.autoTurret.muzzlePoint.getWorldPosition(_autoMuzzlePos);
        _autoTgtPos.set(autoTgt.pos.x, tgtY, autoTgt.pos.z);
        vfx.spawnAutoTracer(_autoMuzzlePos, _autoTgtPos);
        audio.playAutoTurretShot();
        tank.triggerAutoTurretRecoil();
        legion.damageBug(autoTgt, atCfg.damage * tkMods.dmgMul, _autoTgtPos, {
          knockback: atCfg.knockback,
          onKillCallback: onBugEliminated,
        });
      }
    } else {
      phys.autoTurretTracking = false;
      const restDiff = wrapAngle(phys.turretWorldYaw - phys.autoTurretWorldYaw);
      phys.autoTurretWorldYaw = wrapAngle(phys.autoTurretWorldYaw + restDiff * (1 - Math.exp(-5 * step)));
      phys.autoTurretPitch = THREE.MathUtils.lerp(phys.autoTurretPitch, 0, 1 - Math.exp(-6 * step));
    }
  } else {
    phys.autoTurretTracking = false;
  }

  if (!camState.inspectMode) {
    const pitchLobExtra = Math.max(0, -phys.pitch) * 65; // Conveyance: ground reticle extends forward as you rock nose up!
    const baseDist = locked
      ? Math.hypot(locked.pos.x - phys.pos.x, locked.pos.z - phys.pos.z)
      : camState.controlMode === 'keyboard'
        ? camState.kbAimRange + pitchLobExtra
        : THREE.MathUtils.clamp(Math.hypot(aimWorldPoint.x - phys.pos.x, aimWorldPoint.z - phys.pos.z) + pitchLobExtra, 2.2, 74.0);
    reticle.gunGroup.position.set(
      phys.pos.x + Math.sin(phys.turretWorldYaw) * baseDist,
      0.09,
      phys.pos.z + Math.cos(phys.turretWorldYaw) * baseDist
    );
    const maxReload = tp.reloadDuration * tkMods.reloadMul * cmMods.reloadMul * (isRapidAbility ? 0.45 : isSeekerAbility ? 0.78 : 1.0);
    const reloadReady = 1 - phys.reloadTimer / maxReload;
    reticle.gunRingFill.scale.setScalar(0.55 + Math.min(1, reloadReady) * 0.45);
    const armedCol = phys.abilityArmed === 'mega_he' ? 0xd85c78 : phys.abilityArmed === 'rail' ? 0x5ca4d8 : isSeekerAbility ? 0xffbe4f : locked ? 0xffe066 : 0xd9a438;
    reticle.gunRingFill.material.color.setHex(reloadReady >= 0.99 ? armedCol : 0xc84231);
  }

  // Tracks, pooled tread marks, dust & exhaust
  const leftSpeed = localVelZ - phys.yawVel * 0.96;
  const rightSpeed = localVelZ + phys.yawVel * 0.96;
  phys.treadAccumL += Math.abs(leftSpeed) * step;
  phys.treadAccumR += Math.abs(rightSpeed) * step;

  if (phys.treadAccumL >= 0.72) {
    phys.treadAccumL = 0;
    _treadPos.set(phys.pos.x + _right.x * 0.96 - _fwd.x * 0.72, 0, phys.pos.z + _right.z * 0.96 - _fwd.z * 0.72);
    vfx.spawnTreadMark(_treadPos, _up, phys.yaw);
  }
  if (phys.treadAccumR >= 0.72) {
    phys.treadAccumR = 0;
    _treadPos.set(phys.pos.x - _right.x * 0.96 - _fwd.x * 0.72, 0, phys.pos.z - _right.z * 0.96 - _fwd.z * 0.72);
    vfx.spawnTreadMark(_treadPos, _up, phys.yaw);
  }

  const activity = Math.abs(localVelZ) + Math.abs(localVelX) * 1.8 + Math.abs(phys.yawVel) * 1.5;
  phys.dustTimer -= step;
  if (activity > 1.1 && phys.dustTimer <= 0) {
    phys.dustTimer = (phys.isDrifting || isNitroAbility) ? 0.065 : 0.16;
    const side = Math.random() > 0.5 ? 1 : -1;
    _treadPos.set(
      phys.pos.x + _right.x * (side * 0.96) - _fwd.x * (0.95 * Math.sign(localVelZ || 1)),
      0.14,
      phys.pos.z + _right.z * (side * 0.96) - _fwd.z * (0.95 * Math.sign(localVelZ || 1))
    );
    _dustVel.set(-_fwd.x * (localVelZ * 0.22) + (Math.random() - 0.5) * 1.2, 0.75 + Math.random() * 0.7, -_fwd.z * (localVelZ * 0.22) + (Math.random() - 0.5) * 1.2);
    vfx.spawnTrackDust(_treadPos, _dustVel, (phys.isDrifting || isNitroAbility) ? 0.82 : 0.55, isNitroAbility);
  }

  phys.exhaustTimer -= step;
  if (phys.exhaustTimer <= 0) {
    phys.exhaustTimer = isNitroAbility ? 0.065 : phys.isDrifting ? 0.12 : Math.abs(forwardIn) > 0 ? 0.26 : 0.55;
    const exObj = Math.random() > 0.5 ? tank.exhaustLeft : tank.exhaustRight;
    exObj.getWorldPosition(_worldTmp);
    _dustVel.set(-_fwd.x * (isNitroAbility ? 3.2 : 1.1), isNitroAbility ? 0.4 : 1.0, -_fwd.z * (isNitroAbility ? 3.2 : 1.1));
    vfx.spawnExhaustPuff(_worldTmp, _dustVel, isNitroAbility);
  }

  tank.updateVisuals(step, {
    leftSpeed, rightSpeed,
    suspensionPitch: phys.pitch, suspensionRoll: phys.roll, suspensionHeave: phys.heave,
    turretYaw: phys.turretLocalYaw, turretYawVel: phys.turretYawVel, gunPitch: phys.gunPitch,
    autoTurretYaw: wrapAngle(phys.autoTurretWorldYaw - phys.turretWorldYaw),
    autoTurretPitch: phys.autoTurretPitch,
    autoTurretTracking: phys.autoTurretTracking,
    localAccelZ, localAccelX, verticalVel: 0, aimOffsetYaw,
    isDrifting: phys.isDrifting || isNitroAbility,
    abilityActive: phys.abilityActiveTimer > 0 || !!phys.abilityArmed,
  });

  audio.updateContinuous({
    speedNorm: Math.min(1, phys.vel.length() / tp.maxSpeed),
    throttle: forwardIn,
    isDrifting: phys.isDrifting || isNitroAbility,
    turretVel: phys.turretYawVel,
    basePitch: tp.enginePitchBase,
  });

  // Update battlefield HUD gauges
  const hpPct = Math.round((phys.hp / Math.max(1, phys.maxHp)) * 100);
  hullBar.style.width = `${hpPct}%`;
  hullBar.classList.toggle('low', hpPct <= 30);
  hullNum.textContent = String(Math.ceil(phys.hp));

  const maxReload = tp.reloadDuration * tkMods.reloadMul * cmMods.reloadMul * (isRapidAbility ? 0.45 : isSeekerAbility ? 0.78 : 1.0);
  reloadBar.style.width = `${Math.round(Math.max(0, 1 - phys.reloadTimer / maxReload) * 100)}%`;

  boostBar.style.width = `${Math.round(phys.boostFuel * 100)}%`;
  boostBar.classList.toggle('overheat', phys.boostOverheated);
  driftLabel.classList.toggle('overheat', phys.boostOverheated);
  driftLabel.textContent = phys.boostOverheated ? 'COOL' : 'DRIFT';

  lockToggleBtn.classList.toggle('locked', !!locked);
  lockBtnSub.textContent = locked ? (isSeekerAbility ? 'SEEKER HOT' : locked.label.slice(0, 10)) : `[Q] ${getEffectiveLockRange()}M`;

  if (touchLockBtn) {
    touchLockBtn.classList.toggle('locked', !!locked);
    if (touchLockSub) touchLockSub.textContent = locked ? locked.label.slice(0, 8) : 'LOCK';
  }
  if (touchDriftBtn) {
    touchDriftBtn.classList.toggle('active-state', phys.isDrifting);
    touchDriftBtn.classList.toggle('overheat', phys.boostOverheated);
    if (touchDriftSub) touchDriftSub.textContent = phys.boostOverheated ? 'COOL' : `${Math.round(phys.boostFuel * 100)}%`;
  }
  if (touchFireBtn) {
    touchFireBtn.classList.toggle('reloading', phys.reloadTimer > 0.08);
  }

  const ab = activeCommanderDef.ability;
  const effCd = ab.cooldown * cmMods.cdMul;
  const effDur = (ab.duration || 1) * cmMods.durMul;
  if (phys.abilityArmed) {
    abilityStatus.textContent = 'ARMED // FIRE';
    abilityBar.style.width = '100%';
    abilityBtn.classList.add('active-state');
    abilityBtn.classList.remove('ready');
  } else if (phys.abilityActiveTimer > 0) {
    abilityStatus.textContent = `ACTIVE ${phys.abilityActiveTimer.toFixed(1)}S`;
    abilityBar.style.width = `${Math.round((phys.abilityActiveTimer / effDur) * 100)}%`;
    abilityBtn.classList.add('active-state');
    abilityBtn.classList.remove('ready');
  } else if (phys.abilityCooldown > 0) {
    abilityStatus.textContent = `WAIT ${phys.abilityCooldown.toFixed(1)}S`;
    abilityBar.style.width = `${Math.round((1 - phys.abilityCooldown / effCd) * 100)}%`;
    abilityBtn.classList.remove('active-state', 'ready');
  } else {
    abilityStatus.textContent = 'READY [E]';
    abilityBar.style.width = '100%';
    abilityBtn.classList.add('ready');
    abilityBtn.classList.remove('active-state');
  }

  if (touchSkillBtn) {
    touchSkillBtn.style.setProperty('--skill-accent', ab.accentHex);
    if (touchSkillName) touchSkillName.textContent = ab.name.split(' ')[0];
    if (phys.abilityArmed) {
      touchSkillBtn.classList.add('active-state');
      touchSkillBtn.classList.remove('ready');
      if (touchSkillSub) touchSkillSub.textContent = 'ARMED';
    } else if (phys.abilityActiveTimer > 0) {
      touchSkillBtn.classList.add('active-state');
      touchSkillBtn.classList.remove('ready');
      if (touchSkillSub) touchSkillSub.textContent = `${phys.abilityActiveTimer.toFixed(1)}S`;
    } else if (phys.abilityCooldown > 0) {
      touchSkillBtn.classList.remove('active-state', 'ready');
      if (touchSkillSub) touchSkillSub.textContent = `${Math.ceil(phys.abilityCooldown)}S`;
    } else {
      touchSkillBtn.classList.add('ready');
      touchSkillBtn.classList.remove('active-state');
      if (touchSkillSub) touchSkillSub.textContent = 'READY';
    }
  }

  const obj = legion.getObjectiveStatus(arena.relays);
  waveLabelEl.textContent = obj.code;
  bugsRemainingEl.textContent = obj.counter;
  objUnitEl.textContent = activeCourse.objectiveType === 'training' ? 'IRONWOOD' : obj.unit;

  if (obj.boss && obj.boss.awake) {
    bossBarWrap.classList.remove('hidden');
    bossBarName.textContent = obj.boss.label;
    bossBarHp.textContent = `${Math.ceil(obj.boss.hp)} / ${obj.boss.maxHp}`;
    bossBarFill.style.width = `${Math.max(1, Math.round((obj.boss.hp / obj.boss.maxHp) * 100))}%`;
  } else {
    bossBarWrap.classList.add('hidden');
  }

  if (legion.bannerTimer > 0) {
    waveBannerTitle.textContent = legion.bannerText;
    waveBannerSub.textContent = legion.bannerSub;
    waveBannerEl.classList.remove('hidden');
  } else {
    waveBannerEl.classList.add('hidden');
  }

  progression.tick(step);
  if (toastTimer > 0) {
    toastTimer -= step;
    if (toastTimer <= 0) commToastEl.classList.add('hidden');
  } else {
    const nextToast = progression.popToast();
    if (nextToast) {
      toastTimer = 4.0;
      commStampEl.textContent = nextToast.stamp;
      commTitleEl.textContent = nextToast.title;
      commDetailEl.textContent = nextToast.detail;
      commToastEl.classList.remove('hidden');
      audio.playCommendation();
    }
  }
}

function updateLockReticleOverlay() {
  const locked = appMode === 'battle' && !camState.inspectMode && legion.lockedTarget && legion.lockedTarget.alive
    ? legion.lockedTarget
    : null;
  if (!locked) {
    lockReticleEl.classList.add('hidden');
    leadPipEl.classList.add('hidden');
    return;
  }

  const isSeeker = activeCommanderDef.ability.id === 'seeker_salvo' && phys.abilityActiveTimer > 0;
  const targetY = locked.pos.y + (locked.isAirborne ? 0.1 : locked.type === 'hive' ? 2.1 : locked.type === 'boss' ? 1.8 : 0.9);
  _projVec.set(locked.pos.x, targetY, locked.pos.z).project(battleCamera);

  if (_projVec.z > 1) {
    lockReticleEl.classList.add('hidden');
    leadPipEl.classList.add('hidden');
    return;
  }
  const sx = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
  const distM = Math.round(Math.hypot(locked.pos.x - phys.pos.x, locked.pos.z - phys.pos.z));

  lockReticleEl.classList.remove('hidden');
  lockReticleEl.style.left = `${sx.toFixed(1)}px`;
  lockReticleEl.style.top = `${sy.toFixed(1)}px`;
  lockTagEl.textContent = `${isSeeker ? 'SEEKER' : 'SIGHT'} // ${locked.label} · ${distM}M`;

  const sol = legion.getLockAimSolution(phys.pos, activeTankDef.physics.shellSpeed, activeTankDef.physics.shellGravity);
  if (sol && locked.vel.lengthSq() > 0.4) {
    _projVec.copy(sol.leadPoint).project(battleCamera);
    if (_projVec.z <= 1) {
      const lx = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
      const ly = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
      leadPipEl.classList.remove('hidden');
      leadPipEl.classList.toggle('seeker-hot', isSeeker);
      leadPipEl.style.left = `${lx.toFixed(1)}px`;
      leadPipEl.style.top = `${ly.toFixed(1)}px`;
    } else {
      leadPipEl.classList.add('hidden');
    }
  } else {
    leadPipEl.classList.add('hidden');
  }
}

const _desPos = new THREE.Vector3();
const _desLook = new THREE.Vector3();

function updateBattleCamera(dt) {
  const step = Math.min(dt, 0.05);
  const viewAspect = window.innerWidth / Math.max(1, window.innerHeight);
  const portraitPull = viewAspect < 0.9 ? THREE.MathUtils.clamp(0.96 / viewAspect, 1.0, 1.48) : 1.0;

  if (camState.inspectMode) {
    const r = camState.orbitDist * portraitPull;
    const cy = Math.sin(camState.orbitPitch) * r;
    const horiz = Math.cos(camState.orbitPitch) * r;
    _desLook.set(phys.pos.x, phys.pos.y + 1.26, phys.pos.z);
    _desPos.set(_desLook.x + Math.sin(camState.orbitYaw) * horiz, _desLook.y + cy, _desLook.z + Math.cos(camState.orbitYaw) * horiz);
  } else if (camState.controlMode === 'keyboard') {
    const followYaw = phys.turretWorldYaw;
    const d = 15.8 * camState.kbZoom * portraitPull;
    const h = 7.6 * camState.kbZoom * (1 + (portraitPull - 1) * 0.72);
    _desLook.set(phys.pos.x + Math.sin(followYaw) * 9.0, phys.pos.y + 1.35, phys.pos.z + Math.cos(followYaw) * 9.0);
    _desPos.set(phys.pos.x - Math.sin(followYaw) * d, phys.pos.y + h, phys.pos.z - Math.cos(followYaw) * d);
  } else {
    const dist = 21.2 * camState.mouseZoom * portraitPull;
    let leadX = 0, leadZ = 0;
    if (pointerActive) {
      leadX = THREE.MathUtils.clamp((aimWorldPoint.x - phys.pos.x) * 0.14, -3.5, 3.5);
      leadZ = THREE.MathUtils.clamp((aimWorldPoint.z - phys.pos.z) * 0.14, -3.5, 3.5);
    }
    _desLook.set(phys.pos.x + leadX, phys.pos.y + 1.0, phys.pos.z + leadZ);
    _desPos.set(_desLook.x + dist * 0.68, _desLook.y + dist * 0.76, _desLook.z + dist * 0.68);
  }

  const smooth = camState.inspectMode ? 13 : camState.controlMode === 'keyboard' ? 7.5 : 7.5;
  camState.pos.lerp(_desPos, 1 - Math.exp(-smooth * step));
  camState.lookAt.lerp(_desLook, 1 - Math.exp(-smooth * step));

  if (camState.shake > 0.001) {
    camState.shake = Math.max(0, camState.shake - step * 3.8);
    const mag = camState.shake * camState.shake * 0.30;
    camState.shakePos.set((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  } else {
    camState.shakePos.set(0, 0, 0);
  }

  battleCamera.position.copy(camState.pos).add(camState.shakePos);
  battleCamera.lookAt(camState.lookAt);

  sunLight.position.set(phys.pos.x + 18, phys.pos.y + 28, phys.pos.z + 12);
  sunLight.target.position.copy(phys.pos);
}

function handleBarrelExplosion(origin) {
  vfx.spawnExplosion(origin, { variant: 'mega_he', blastScale: 1.85 });
  audio.playImpact(true, true);
  camState.shake = Math.min(1.0, camState.shake + 0.60);
  const killed = legion.applyExplosionDamage(origin, 9.5, 95, { ignoreArmor: true, onKillCallback: onBugEliminated });
  if (killed > 0 && tank.commander) tank.commander.setTimedExpression('happy', 1.25, true);
}

let perfFrames = 0;
let perfAccum = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (appMode === 'title') {
    // Live 3D Diorama Camera panning gently around Forward Base Ironwood (tank framed right of poster!)
    titleOrbitTime += Math.min(dt, 0.05);
    arena.update(dt, { playerPos: phys.pos });
    tank.updateVisuals(dt, { turretYaw: Math.sin(titleOrbitTime * 0.4) * 0.18 });
    const ang = -0.58 + Math.sin(titleOrbitTime * 0.18) * 0.22;
    camState.lookAt.set(phys.pos.x - 1.5, 1.8, phys.pos.z + 10.0);
    camState.pos.set(phys.pos.x + Math.sin(ang) * 14.5 - 4.0, 5.2 + Math.sin(titleOrbitTime * 0.25) * 0.4, phys.pos.z - Math.cos(ang) * 10.5);
    battleCamera.position.copy(camState.pos);
    battleCamera.lookAt(camState.lookAt);
    renderer.render(battleScene, battleCamera);
  } else if (appMode === 'garage') {
    garage.update(dt);
    renderer.render(garage.scene, garage.camera);
  } else if (appMode === 'missions') {
    arena.update(dt, { playerPos: phys.pos });
    renderer.render(battleScene, battleCamera);
  } else {
    updateTankPhysics(dt);
    arena.update(dt, {
      playerPos: phys.pos,
      onRelayCaptured: (rl) => {
        audio.playCommendation();
        vfx.spawnAbilityBurst(new THREE.Vector3(rl.x, 1.5, rl.z), '#63d668');
        legion.bannerText = `${rl.label} SECURED`;
        legion.bannerSub = 'SIGNAL LOCK CONFIRMED — PROCEED DOWN FAIRWAY';
        legion.bannerTimer = 2.4;
      },
    });

    if (!phys.defeated && !phys.outcomeOpen) {
      legion.update(dt, {
        playerPos: phys.pos,
        playerVel: phys.vel,
        playerDrifting: phys.isDrifting,
        camera: battleCamera,
        relays: arena.relays,
        maxLockRange: getEffectiveLockRange(),
        onDamagePlayer: damagePlayer,
        onHealPlayer: healPlayer,
        onKillCallback: onBugEliminated,
        onMissionComplete: handleMissionComplete,
      });
    }

    const tc = activeTankDef.combat;
    const tkMods = progression.getTankModifiers(activeTankDef.id);
    const cmMods = progression.getCommanderModifiers(activeCommanderDef.id);

    vfx.update(dt, {
      getGroundHeight,
      onShellImpact: (prevPos, currPos, opts) => {
        const directDmg = tc.shellDamage * tkMods.dmgMul * (opts.variant !== 'normal' ? cmMods.powerMul : 1.0);
        const splashDmg = tc.splashDamage * tkMods.dmgMul * (opts.variant === 'mega_he' ? 2.2 * cmMods.powerMul : 1.0);

        if (opts.isGroundBlast) {
          arena.applyBlastToProps(currPos, opts.blastRadius, 16, handleBarrelExplosion);
          const killed = legion.applyExplosionDamage(currPos, opts.blastRadius, splashDmg, {
            ignoreArmor: opts.variant === 'mega_he',
            onKillCallback: onBugEliminated,
          });
          audio.playImpact(killed > 0, opts.variant === 'mega_he');
          if (killed > 0 && tank.commander) tank.commander.setTimedExpression('happy', 1.2, true);
          return null;
        }

        const bugRes = legion.checkShellHit(prevPos, currPos, {
          directDamage: directDmg,
          splashDamage: splashDmg,
          blastRadius: opts.blastRadius,
          variant: opts.variant,
          piercing: opts.piercing,
          homingTarget: opts.homingTarget,
          flakRadius: opts.flakRadius,
          onKillCallback: onBugEliminated,
        });
        if (bugRes && bugRes.hit) {
          if (bugRes.armoredClank) audio.playArmorClank();
          else audio.playImpact(bugRes.killedCount > 0, opts.variant === 'mega_he');
          if (bugRes.killedCount > 0 && tank.commander) tank.commander.setTimedExpression('happy', 1.25, true);
          arena.applyBlastToProps(bugRes.point, opts.blastRadius * 0.85, 14, handleBarrelExplosion);
          return { hit: true, isTarget: bugRes.killedCount > 0, point: bugRes.point, pierced: bugRes.pierced };
        }

        const propRes = arena.checkPropShellHit(prevPos, currPos, handleBarrelExplosion);
        if (propRes && propRes.hit) {
          return { hit: true, isTarget: propRes.barrelBlast, point: propRes.point, pierced: opts.piercing };
        }
        return null;
      },
    });

    updateBattleCamera(dt);
    updateLockReticleOverlay();
    radar.render(dt, {
      course: activeCourse,
      playerPos: phys.pos,
      playerYaw: phys.yaw,
      turretYaw: phys.turretWorldYaw,
      bugs: legion.bugs,
      hives: legion.hives,
      relays: arena.relays,
      pickups: legion.pickups,
      encounters: legion.encounters,
      lockedTarget: legion.lockedTarget,
    });
    renderer.render(battleScene, battleCamera);
  }

  perfFrames++;
  perfAccum += dt;
  if (perfAccum >= 0.45) {
    const fps = Math.round(perfFrames / perfAccum);
    const info = renderer.info.render;
    perfReadout.textContent = `FPS ${fps} | CALLS ${info.calls} | TRIS ${(info.triangles / 1000).toFixed(1)}K`;
    perfFrames = 0;
    perfAccum = 0;
  }
}

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  battleCamera.aspect = w / h;
  battleCamera.updateProjectionMatrix();
  garage.onResize(w, h);
  renderer.setSize(w, h);
});

// Boot smoothly onto the Live 3D MOE PLATOON Title Diorama over Forward Base Ironwood!
applyQualityTier('fast');
setTouchControlsEnabled(touchControlsEnabled);
setControlMode(camState.controlMode);
syncGarageLockedStates();
loadCourse(TRAINING_COURSE, true);
renderGarageDock();
animate();
