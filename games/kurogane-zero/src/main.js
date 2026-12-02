import * as THREE from 'three';
import { createPixelTextures } from './engine/PixelTextures.js';
import { PixelRenderer } from './engine/PixelRenderer.js';
import { REALMS, WAVES_PER_REALM, getRealmForWave, getRealmPhase } from './world/Realms.js';
import { WorldGenerator } from './world/WorldGenerator.js';
import { SamuraiCharacter } from './player/SamuraiCharacter.js';
import { SlashEffectManager } from './combat/SlashEffect.js';
import { CombatSystem } from './combat/CombatSystem.js';
import { EnemySystem } from './enemies/EnemySystem.js';
import { rollUpgradeChoices, applyUpgradeChoice, syncPlayerStats } from './combat/Upgrades.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { HUD } from './ui/HUD.js';

class NeonRoninGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.pixelRenderer = new PixelRenderer(this.canvas);
    this.audio = new AudioEngine();
    this.hud = new HUD();

    this.startRealmOffset = 0;
    this.currentRealm = REALMS[0];

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.currentRealm.skyColor);
    this.scene.fog = new THREE.FogExp2(this.currentRealm.fogColor, this.currentRealm.fogDensity);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 145);
    this.cameraOffset = new THREE.Vector3(0, 24.5, 22.5);
    this.camPos = new THREE.Vector3(0, 24.5, 22.5);
    this.camLook = new THREE.Vector3(0, 1.0, 0);

    this._setupLighting();

    this.textures = createPixelTextures();
    this.seed = Math.floor(1000 + Math.random() * 8999);
    this.world = new WorldGenerator(this.scene, this.textures, this.seed, this.currentRealm);
    this.slashEffects = new SlashEffectManager(this.scene);
    this.player = new SamuraiCharacter(this.scene, this.textures);
    this.enemies = new EnemySystem(this.scene);
    this.combat = new CombatSystem(this.scene, this.audio, this.slashEffects);

    this._createAimReticle();

    this.state = 'title';
    this.time = 0;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboDecayTimer = 0;
    this.lastMoveName = '';
    this.hitStopTimer = 0;
    this.screenShake = 0;
    this.damageFlash = 0;
    this.hitFlash = 0;
    this.warpFlash = 0;
    this.waveClearDelay = 0;

    this.pendingUpgradeChoices = [];
    this.pendingUpgradeSource = 'wave';

    // FPS tracking
    this._fpsFrames = 0;
    this._fpsAccum = 0;

    this.keys = new Set();
    this.mouseNdc = new THREE.Vector2(0, 0);
    this.mouseWorld = new THREE.Vector3(0, 0, 5);
    this.hasMouseMoved = false;
    this.attackHeld = false;
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Mobile Touch State
    this.touchManuallySet = false;
    this.touchControlsEnabled =
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;
    this.touchMove = { pointerId: null, cx: 0, cy: 0, x: 0, z: 0 };
    this.touchSlash = { pointerId: null, held: false, cx: 0, cy: 0, aimActive: false, aimYaw: 0 };

    this._updateCameraForAspect(window.innerWidth / Math.max(1, window.innerHeight));
    this.hud.setSeedAndRealm(this.seed, this.currentRealm);
    this.hud.setResBadge(this.pixelRenderer.getPreset().label);
    this.hud.setScreen('title');

    this._bindEvents();
    this._setTouchControlsEnabled(this.touchControlsEnabled);

    this.lastFrameTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(
      this.currentRealm.hemiSky,
      this.currentRealm.hemiGround,
      this.currentRealm.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(this.currentRealm.dirColor, this.currentRealm.dirIntensity);
    this.dirLight.position.set(16, 28, 12);
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight(this.currentRealm.rimColor, this.currentRealm.rimIntensity);
    this.rimLight.position.set(-18, 12, -16);
    this.scene.add(this.rimLight);
  }

  _applyRealmLightingAndWorld(realm, rebuildWorld = true) {
    this.currentRealm = realm;
    this.scene.background.setHex(realm.skyColor);
    this.scene.fog.color.setHex(realm.fogColor);
    this.scene.fog.density = realm.fogDensity;

    this.hemiLight.color.setHex(realm.hemiSky);
    this.hemiLight.groundColor.setHex(realm.hemiGround);
    this.hemiLight.intensity = realm.hemiIntensity;
    this.dirLight.color.setHex(realm.dirColor);
    this.dirLight.intensity = realm.dirIntensity;
    this.rimLight.color.setHex(realm.rimColor);
    this.rimLight.intensity = realm.rimIntensity;

    this.enemies.setRealm(realm);
    if (rebuildWorld) {
      this.world.setRealm(realm, this.player.x, this.player.z);
    }
  }

  _createAimReticle() {
    const g = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.45, 0.58, 12);
    ringGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.y = 0.06;
    g.add(ring);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.14), mat);
    dot.position.y = 0.07;
    g.add(dot);
    g.visible = false;
    this.scene.add(g);
    this.aimReticle = g;
  }

  _updateCameraForAspect(aspect) {
    this.camera.aspect = aspect;
    // Widen vertical FOV cleanly in portrait phone view so flanking hordes stay visible
    this.camera.fov = aspect < 0.9 ? Math.min(62, Math.max(45, 45 / Math.pow(aspect, 0.36))) : 45;
    this.camera.updateProjectionMatrix();
  }

  _setTouchControlsEnabled(enabled) {
    this.touchControlsEnabled = !!enabled;
    document.body.classList.toggle('touch-active', this.touchControlsEnabled);
    const btn = document.getElementById('btn-toggle-touch');
    if (btn) btn.textContent = this.touchControlsEnabled ? 'TOUCH PAD: ON' : 'TOUCH PAD: OFF';
    if (!this.touchControlsEnabled) this._clearTouchControls();
  }

  _clearTouchControls() {
    this.touchMove.pointerId = null;
    this.touchMove.x = 0;
    this.touchMove.z = 0;
    this.touchSlash.pointerId = null;
    this.touchSlash.held = false;
    this.touchSlash.aimActive = false;
    const base = document.getElementById('kuro-move-base');
    const knob = document.getElementById('kuro-move-knob');
    if (base) {
      base.classList.remove('active');
      base.style.left = '';
      base.style.top = '';
    }
    if (knob) knob.style.transform = 'translate3d(-50%, -50%, 0)';
    document.getElementById('kuro-btn-slash')?.classList.remove('pressed');
    document.getElementById('kuro-btn-dash')?.classList.remove('pressed');
    document.getElementById('kuro-btn-storm')?.classList.remove('pressed');
  }

  _togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.attackHeld = false;
      this._clearTouchControls();
      this.hud.setScreen('paused');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.hud.setScreen('playing');
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      const aspect = this.pixelRenderer.resize(window.innerWidth, window.innerHeight);
      this._updateCameraForAspect(aspect);
    });

    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !this.touchManuallySet && !this.touchControlsEnabled) {
        this._setTouchControlsEnabled(true);
      }
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);

      if (code === 'KeyM') {
        this.audio.unlock();
        this.hud.setMuted(this.audio.toggleMute());
        return;
      }
      if (code === 'BracketLeft') {
        const preset = this.pixelRenderer.setPreset(this.pixelRenderer.presetIndex - 1);
        this.hud.setResBadge(preset.label);
        return;
      }
      if (code === 'BracketRight') {
        const preset = this.pixelRenderer.setPreset(this.pixelRenderer.presetIndex + 1);
        this.hud.setResBadge(preset.label);
        return;
      }

      if (this.state === 'upgrade') {
        if (code === 'Digit1') this.pickUpgrade(0);
        if (code === 'Digit2') this.pickUpgrade(1);
        if (code === 'Digit3') this.pickUpgrade(2);
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        this._togglePause();
        return;
      }

      if (this.state === 'playing') {
        if (code === 'ShiftLeft' || code === 'ShiftRight') {
          this._doDash();
        } else if (code === 'Space' || code === 'KeyE' || code === 'KeyQ') {
          e.preventDefault();
          this._doOverdrive();
        }
      }
    });

    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.attackHeld = false;
      this._clearTouchControls();
    });

    this.canvas.addEventListener('mousemove', (e) => {
      this.mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this.hasMouseMoved = true;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this.audio.unlock();
      if (this.state !== 'playing') return;
      if (e.button === 0) {
        this.attackHeld = true;
        this._updateMouseWorld();
        this.player.requestAttack(this._getAimYaw());
      } else if (e.button === 2) {
        this._doDash();
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.attackHeld = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Title & Overlay Buttons
    document.getElementById('btn-play').addEventListener('click', () => {
      this.audio.unlock();
      this.startNewRun();
    });

    const realmBtn = document.getElementById('btn-cycle-realm');
    realmBtn.addEventListener('click', () => {
      this.audio.unlock();
      this.startRealmOffset = (this.startRealmOffset + 1) % REALMS.length;
      const r = REALMS[this.startRealmOffset];
      this.warpFlash = 0.65;
      this._applyRealmLightingAndWorld(r, true);
      this.hud.setSeedAndRealm(this.seed, r);
      realmBtn.textContent = `START REALM: ${r.roman}. ${r.name.split(' ')[0]}`;
      this.audio.playPickup('xp');
    });

    document.getElementById('btn-reroll-seed').addEventListener('click', () => {
      this.audio.unlock();
      this.seed = Math.floor(1000 + Math.random() * 8999);
      this.world.reset(this.seed, this.currentRealm);
      this.hud.setSeedAndRealm(this.seed, this.currentRealm);
      this.audio.playPickup('xp');
    });

    document.getElementById('btn-cycle-res').addEventListener('click', () => {
      const preset = this.pixelRenderer.setPreset(this.pixelRenderer.presetIndex + 1);
      this.hud.setResBadge(preset.label);
      document.getElementById('btn-cycle-res').textContent = `PIXEL RES: ${preset.label}`;
    });

    document.getElementById('btn-resume').addEventListener('click', () => {
      this.state = 'playing';
      this.hud.setScreen('playing');
    });
    document.getElementById('btn-restart-pause').addEventListener('click', () => this.startNewRun());
    document.getElementById('btn-retry').addEventListener('click', () => this.startNewRun());
    document.getElementById('btn-mute').addEventListener('click', () => {
      this.audio.unlock();
      this.hud.setMuted(this.audio.toggleMute());
    });
    document.getElementById('res-badge').addEventListener('click', () => {
      const preset = this.pixelRenderer.setPreset(this.pixelRenderer.presetIndex + 1);
      this.hud.setResBadge(preset.label);
    });

    document.getElementById('btn-pause')?.addEventListener('click', () => {
      this.audio.unlock();
      this._togglePause();
    });

    document.getElementById('btn-toggle-touch')?.addEventListener('click', () => {
      this.touchManuallySet = true;
      this._setTouchControlsEnabled(!this.touchControlsEnabled);
    });

    // ---- MOBILE VIRTUAL JOYSTICK (Left Dynamic Pad) ----
    const moveZone = document.getElementById('kuro-move-zone');
    const moveBase = document.getElementById('kuro-move-base');
    const moveKnob = document.getElementById('kuro-move-knob');
    if (moveZone && moveBase && moveKnob) {
      const maxR = 44;
      const updateMoveStick = (clientX, clientY) => {
        const dx = clientX - this.touchMove.cx;
        const dy = clientY - this.touchMove.cy;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, maxR);
        const ang = Math.atan2(dy, dx);
        const ox = Math.cos(ang) * clamped;
        const oy = Math.sin(ang) * clamped;
        moveKnob.style.transform = `translate3d(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px), 0)`;

        const norm = clamped / maxR;
        if (norm < 0.12) {
          this.touchMove.x = 0;
          this.touchMove.z = 0;
        } else {
          const scaled = (norm - 0.12) / 0.88;
          this.touchMove.x = (ox / maxR) * (scaled / Math.max(0.001, norm));
          this.touchMove.z = (oy / maxR) * (scaled / Math.max(0.001, norm));
        }
      };

      moveZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.audio.unlock();
        if (this.state !== 'playing' || this.touchMove.pointerId !== null) return;
        this.touchMove.pointerId = e.pointerId;
        moveZone.setPointerCapture?.(e.pointerId);

        const zRect = moveZone.getBoundingClientRect();
        const pad = 54;
        const localX = Math.max(pad, Math.min(zRect.width - pad, e.clientX - zRect.left));
        const localY = Math.max(pad, Math.min(zRect.height - pad, e.clientY - zRect.top));
        moveBase.style.left = `${localX}px`;
        moveBase.style.top = `${localY}px`;
        moveBase.classList.add('active');

        this.touchMove.cx = zRect.left + localX;
        this.touchMove.cy = zRect.top + localY;
        updateMoveStick(e.clientX, e.clientY);
      });

      moveZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.touchMove.pointerId) return;
        e.preventDefault();
        updateMoveStick(e.clientX, e.clientY);
      });

      const endMove = (e) => {
        if (e.pointerId !== this.touchMove.pointerId) return;
        this.touchMove.pointerId = null;
        this.touchMove.x = 0;
        this.touchMove.z = 0;
        moveBase.classList.remove('active');
        moveBase.style.left = '';
        moveBase.style.top = '';
        moveKnob.style.transform = 'translate3d(-50%, -50%, 0)';
      };
      moveZone.addEventListener('pointerup', endMove);
      moveZone.addEventListener('pointercancel', endMove);
    }

    // ---- MOBILE SLASH PAD (Hold for 4-Hit Combo + Drag to Aim Manually) ----
    const slashBtn = document.getElementById('kuro-btn-slash');
    if (slashBtn) {
      slashBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.audio.unlock();
        if (this.state !== 'playing') return;
        this.touchSlash.pointerId = e.pointerId;
        this.touchSlash.held = true;
        this.touchSlash.aimActive = false;
        this.touchSlash.cx = e.clientX;
        this.touchSlash.cy = e.clientY;
        slashBtn.setPointerCapture?.(e.pointerId);
        slashBtn.classList.add('pressed');
        this.player.requestAttack(this._getAimYaw());
      });
      slashBtn.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.touchSlash.pointerId) return;
        e.preventDefault();
        const dx = e.clientX - this.touchSlash.cx;
        const dy = e.clientY - this.touchSlash.cy;
        if (Math.hypot(dx, dy) > 14) {
          this.touchSlash.aimActive = true;
          this.touchSlash.aimYaw = Math.atan2(dx, dy);
        }
      });
      const endSlash = (e) => {
        if (e.pointerId !== this.touchSlash.pointerId) return;
        this.touchSlash.pointerId = null;
        this.touchSlash.held = false;
        this.touchSlash.aimActive = false;
        slashBtn.classList.remove('pressed');
      };
      slashBtn.addEventListener('pointerup', endSlash);
      slashBtn.addEventListener('pointercancel', endSlash);
    }

    // ---- MOBILE IAI DASH & BLADE STORM BUTTONS ----
    const dashBtn = document.getElementById('kuro-btn-dash');
    if (dashBtn) {
      dashBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.audio.unlock();
        dashBtn.classList.add('pressed');
        if (this.state === 'playing') this._doDash();
      });
      const endDash = () => dashBtn.classList.remove('pressed');
      dashBtn.addEventListener('pointerup', endDash);
      dashBtn.addEventListener('pointercancel', endDash);
    }

    const stormBtn = document.getElementById('kuro-btn-storm');
    if (stormBtn) {
      stormBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.audio.unlock();
        stormBtn.classList.add('pressed');
        if (this.state === 'playing') this._doOverdrive();
      });
      const endStorm = () => stormBtn.classList.remove('pressed');
      stormBtn.addEventListener('pointerup', endStorm);
      stormBtn.addEventListener('pointercancel', endStorm);
    }
  }

  startNewRun() {
    this.audio.unlock();
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboDecayTimer = 0;
    this.lastMoveName = '';
    this.hitStopTimer = 0;
    this.screenShake = 0;
    this.damageFlash = 0;
    this.hitFlash = 0;
    this.warpFlash = 0.55;
    this.waveClearDelay = 0;
    this.attackHeld = false;
    this._clearTouchControls();

    this.slashEffects.clear();
    this.combat.clear();
    this.enemies.reset();

    this.player.resetStats();
    syncPlayerStats(this.player);
    this.player.x = 0;
    this.player.z = 0;
    this.player.vx = 0;
    this.player.vz = 0;
    this.player.facingYaw = 0;

    const startRealm = getRealmForWave(1, this.startRealmOffset);
    this._applyRealmLightingAndWorld(startRealm, true);

    this.state = 'playing';
    this.hud.setScreen('playing');
    this.aimReticle.visible = true;

    this.enemies.startWave(1, startRealm);
    this.hud.showBanner(
      `REALM ${startRealm.roman} // WAVE 01`,
      startRealm.subtitle,
      2.5,
      startRealm.accentHex
    );
    this.audio.playWaveClear();
  }

  _getMoveInput() {
    let mx = this.touchMove.x;
    let mz = this.touchMove.z;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    return { mx, mz };
  }

  _updateMouseWorld() {
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    this.raycaster.ray.intersectPlane(this.groundPlane, this.mouseWorld);
  }

  _getSmartTouchAimYaw() {
    if (this.touchSlash.aimActive) return this.touchSlash.aimYaw;

    // 1. Prioritize deflecting very close incoming enemy bolts!
    let bestProjDist = 6.2;
    let projYaw = null;
    const projs = this.combat.projectiles;
    for (let i = 0; i < projs.length; i++) {
      const p = projs[i];
      if (p.team !== 'enemy') continue;
      const d = Math.hypot(p.x - this.player.x, p.z - this.player.z);
      if (d < bestProjDist) {
        bestProjDist = d;
        projYaw = Math.atan2(p.x - this.player.x, p.z - this.player.z);
      }
    }
    if (projYaw !== null) return projYaw;

    // 2. Auto-face nearest live hostile within melee / crescent strike envelope
    let bestDist = 13.5;
    let targetYaw = null;
    const list = this.enemies.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive) continue;
      const d = Math.hypot(e.x - this.player.x, e.z - this.player.z);
      if (d < bestDist) {
        bestDist = d;
        targetYaw = Math.atan2(e.x - this.player.x, e.z - this.player.z);
      }
    }
    if (targetYaw !== null) return targetYaw;

    // 3. Otherwise face current joystick direction
    if (Math.hypot(this.touchMove.x, this.touchMove.z) > 0.12) {
      return Math.atan2(this.touchMove.x, this.touchMove.z);
    }
    return this.player.facingYaw;
  }

  _getAimYaw() {
    if (this.touchControlsEnabled && (this.touchSlash.held || !this.hasMouseMoved)) {
      return this._getSmartTouchAimYaw();
    }
    if (!this.hasMouseMoved) return this.player.facingYaw;
    const dx = this.mouseWorld.x - this.player.x;
    const dz = this.mouseWorld.z - this.player.z;
    if (dx * dx + dz * dz < 0.04) return this.player.facingYaw;
    return Math.atan2(dx, dz);
  }

  _doDash() {
    const { mx, mz } = this._getMoveInput();
    const aimYaw = this._getAimYaw();
    if (this.player.triggerDash(mx, mz, aimYaw)) {
      this.audio.playDash();
      this.combat.spawnParticles(this.player.x, 1.0, this.player.z, 9, 'cyan', 8, 0.25);
      this.slashEffects.spawnShockRing(this.player.x, this.player.z, 2.0, 0x00f5ff, 0.24);
    }
  }

  _doOverdrive() {
    if (this.player.triggerOverdrive()) {
      this.audio.playOverdrive();
      this.screenShake = Math.max(this.screenShake, 0.45);
      this.hitFlash = 0.65;
      this.slashEffects.spawnShockRing(this.player.x, this.player.z, 7.5, 0xffd166, 0.45);
      this.combat.spawnParticles(this.player.x, 1.2, this.player.z, 24, 'gold', 13, 0.52);
      this.hud.spawnWorldPopup(this.player.x, 2.6, this.player.z, 'BLADE STORM!', '#ffd166', true);
      this.hud.showBanner('OVERCLOCK: BLADE STORM', 'MAX PLASMA OUTPUT + HYPER TURRETS', 1.7, '#ffd166');
    }
  }

  _openUpgradeModal(source, title, subtitle, preferEvo = false) {
    this.pendingUpgradeSource = source;
    this.pendingUpgradeChoices = rollUpgradeChoices(this.player, { count: 3, preferEvo });
    this.state = 'upgrade';
    this.attackHeld = false;
    this._clearTouchControls();
    this.hud.showUpgrades(this.pendingUpgradeChoices, this.player, title, subtitle, (idx) => {
      this.pickUpgrade(idx);
    });
    this.hud.setScreen('upgrade');
  }

  pickUpgrade(index) {
    const choice = this.pendingUpgradeChoices[index];
    if (!choice) return;

    applyUpgradeChoice(this.player, choice);

    this.audio.playOverdrive();
    this.slashEffects.spawnShockRing(
      this.player.x,
      this.player.z,
      choice.isEvo ? 7.8 : 5.0,
      choice.isEvo ? 0xff2e63 : 0x10ffb0,
      0.4
    );
    this.hud.spawnWorldPopup(
      this.player.x,
      2.6,
      this.player.z,
      choice.isEvo ? `★ EVO: ${choice.name}!` : `${choice.name}!`,
      choice.isEvo ? '#ffd166' : choice.color,
      true
    );

    this.state = 'playing';
    this.hud.setScreen('playing');

    if (this.pendingUpgradeSource === 'wave') {
      this._advanceToNextWave();
    }
  }

  _advanceToNextWave() {
    const nextWave = this.enemies.wave + 1;
    const nextRealm = getRealmForWave(nextWave, this.startRealmOffset);
    const realmChanged = nextRealm.id !== this.currentRealm.id;

    if (realmChanged) {
      // DRAMATIC REALM SHIFT!! New palette, world architecture, weather & enemy faction!
      this.warpFlash = 1.0;
      this.screenShake = 0.55;
      this.audio.playWaveClear();
      this._applyRealmLightingAndWorld(nextRealm, true);
      this.enemies.startWave(nextWave, nextRealm);
      this.hud.showBanner(
        `REALM ${nextRealm.roman} // ${nextRealm.name}`,
        nextRealm.subtitle,
        3.0,
        nextRealm.accentHex
      );
    } else {
      const isBoss = nextWave % WAVES_PER_REALM === 0;
      const phase = getRealmPhase(nextWave);
      this.enemies.startWave(nextWave, nextRealm);
      this.hud.showBanner(
        isBoss
          ? `WAVE ${String(nextWave).padStart(2, '0')} // REALM BOSS`
          : `WAVE ${String(nextWave).padStart(2, '0')} // PHASE ${phase}/${WAVES_PER_REALM}`,
        isBoss ? `WARNING: ${nextRealm.bossName} APPROACHING!` : nextRealm.subtitle,
        2.4,
        isBoss ? '#ffbe0b' : nextRealm.accentHex
      );
    }
  }

  _handlePlayerHit(amount, srcX, srcZ) {
    const took = this.player.takeDamage(amount);
    if (took <= 0) return;

    this.audio.playPlayerHurt();
    this.damageFlash = 1.0;
    this.screenShake = Math.max(this.screenShake, 0.4);
    this.combo = Math.floor(this.combo * 0.5);

    const dx = this.player.x - srcX;
    const dz = this.player.z - srcZ;
    const d = Math.hypot(dx, dz) || 1;
    this.player.vx += (dx / d) * 10;
    this.player.vz += (dz / d) * 10;

    this.hud.spawnWorldPopup(this.player.x, 2.2, this.player.z, `-${Math.round(took)}`, '#ff2e63', true);

    if (this.player.hp <= 0) {
      this.state = 'gameover';
      this.attackHeld = false;
      this._clearTouchControls();
      this.aimReticle.visible = false;
      const evoCount = this.player.evolutions.has('destroyer')
        ? this.player.evolutions.size - 2
        : this.player.evolutions.size;
      this.hud.showGameOver({
        wave: this.enemies.wave,
        realm: this.currentRealm,
        kills: this.kills,
        score: this.score,
        level: this.player.level,
        maxCombo: this.maxCombo,
        evoCount,
      });
      this.hud.setScreen('gameover');
    }
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    // Live FPS readout update every 0.4s
    this._fpsFrames++;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.4) {
      this.hud.setFps(Math.round(this._fpsFrames / this._fpsAccum));
      this._fpsFrames = 0;
      this._fpsAccum = 0;
    }

    this.damageFlash = Math.max(0, this.damageFlash - rawDt * 2.8);
    this.hitFlash = Math.max(0, this.hitFlash - rawDt * 4.5);
    this.warpFlash = Math.max(0, this.warpFlash - rawDt * 1.9);
    this.screenShake = Math.max(0, this.screenShake - rawDt * 2.8);

    if (this.state === 'title') {
      this.time += rawDt;
      this.world.update(0, 0, this.time, rawDt);
      this.player.update(
        rawDt,
        { moveX: 0, moveZ: 0, aimYaw: Math.sin(this.time * 0.4) * 0.35, hasAim: true, attackHeld: false },
        this.world,
        this.slashEffects,
        null
      );
      this.enemies.updateShadows(this.player);
      this.aimReticle.visible = false;

      const orbit = this.time * 0.24;
      this.camera.position.set(Math.sin(orbit) * 10.5, 5.4, Math.cos(orbit) * 10.5 + 1.0);
      this.camera.lookAt(0, 1.9, -1.6);

      this.pixelRenderer.render(this.scene, this.camera, {
        time: this.time,
        damageFlash: 0,
        overdrive: 0,
        hitFlash: 0,
        warpFlash: this.warpFlash,
      });
      return;
    }

    if (this.state === 'playing') {
      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= rawDt;
      } else {
        this._stepPlaying(rawDt);
      }
    }

    this.pixelRenderer.render(this.scene, this.camera, {
      time: this.time,
      damageFlash: this.damageFlash,
      overdrive: this.player.isOverdriveActive() ? 1.0 : 0.0,
      hitFlash: this.hitFlash,
      warpFlash: this.warpFlash,
    });
  }

  _stepPlaying(dt) {
    this.time += dt;
    this.audio.updateMusic(dt, true, this.player.isOverdriveActive());

    if (this.combo > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.combo = 0;
    }

    this._updateMouseWorld();
    const { mx, mz } = this._getMoveInput();
    const aimYaw = this._getAimYaw();

    if (this.hasMouseMoved && !this.touchControlsEnabled) {
      this.aimReticle.visible = true;
      this.aimReticle.position.set(this.mouseWorld.x, 0, this.mouseWorld.z);
      this.aimReticle.rotation.y = this.time * 2.5;
    } else {
      this.aimReticle.visible = false;
    }

    const combatHooks = {
      onDamagePopup: (x, y, z, txt, col) => this.hud.spawnWorldPopup(x, y, z, txt, col, false),
      onCallout: (x, y, z, txt, col) => this.hud.spawnWorldPopup(x, y, z, txt, col, true),
      onHitImpact: (hitStop, shake) => {
        this.hitStopTimer = Math.max(this.hitStopTimer, hitStop);
        this.screenShake = Math.max(this.screenShake, shake);
        this.hitFlash = Math.max(this.hitFlash, 0.4);
      },
      onEnemyKilled: (enemy, source) => {
        this.kills++;
        this.combo++;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboDecayTimer = 3.2;
        const mult = 1 + Math.floor(this.combo / 10) * 0.25;
        this.score += Math.round(enemy.score * mult);
        if (source === 'katana' && this.player.currentAttack) {
          this.lastMoveName = this.player.currentAttack.move.name;
        }
      },
      onPlayerHit: (dmg, sx, sz) => this._handlePlayerHit(dmg, sx, sz),
      onPickup: (pk) => {
        this.audio.playPickup(pk.type === 'chest' ? 'od' : pk.type);
        if (pk.type === 'chest') {
          this.hud.spawnWorldPopup(this.player.x, 2.7, this.player.z, '★ EVO TECH CHEST!', '#ffe600', true);
          this.player.heal(20);
          if (this.state === 'playing') {
            this._openUpgradeModal(
              'chest',
              '★ EVO TECH CHEST OPENED',
              'PRIORITY EVOLUTION & MOD CACHE — SELECT 1 OF 3 [1 / 2 / 3]',
              true
            );
          }
        } else if (pk.type === 'hp') {
          this.player.heal(pk.value);
          this.hud.spawnWorldPopup(this.player.x, 2.1, this.player.z, `+${pk.value} HP`, '#10ffb0');
        } else if (pk.type === 'od') {
          this.player.addOverdrive(pk.value);
          this.hud.spawnWorldPopup(this.player.x, 2.1, this.player.z, `+${pk.value}% OD`, '#ffd166');
        } else {
          this.player.xp += Math.round(pk.value * this.player.xpMult);
          if (this.player.xp >= this.player.xpToNext && this.state === 'playing') {
            this.player.xp -= this.player.xpToNext;
            this.player.level++;
            this.player.xpToNext = Math.round(this.player.xpToNext * 1.48 + 180);
            this.player.heal(16);
            this.hud.spawnWorldPopup(this.player.x, 2.6, this.player.z, 'LEVEL UP!', '#00f5ff', true);
            this._openUpgradeModal(
              'level',
              'CYBER-MOD INSTALLATION',
              `UNIT LEVEL ${this.player.level} // PAIR WEAPONS + CORES FOR ★ EVOLUTIONS`,
              false
            );
          }
        }
      },
    };

    const effectiveAttackHeld = this.attackHeld || this.touchSlash.held;
    const effectiveHasAim = (this.hasMouseMoved && !this.touchControlsEnabled) || this.touchSlash.held || this.touchSlash.aimActive;

    this.player.update(
      dt,
      { moveX: mx, moveZ: mz, aimYaw, hasAim: effectiveHasAim, attackHeld: effectiveAttackHeld },
      this.world,
      this.slashEffects,
      (evt, atk) => {
        if (evt === 'slashStart') {
          this.lastMoveName = atk.move.name;
          this.audio.playKatanaSwing(atk.move.slashType, this.player.isOverdriveActive() || this.player.katanaEvolved);
          if (atk.isIai) {
            this.hud.spawnWorldPopup(this.player.x, 2.3, this.player.z, 'IAI FLASH-CUT!', '#00f5ff', true);
          }
        } else if (evt === 'hitCheck') {
          this.combat.performKatanaHitCheck(this.player, atk, this.enemies.enemies, this.world, combatHooks);
        }
      }
    );

    this.world.update(this.player.x, this.player.z, this.time, dt);
    this.combat.updateShoulderTurrets(dt, this.time, this.player, this.enemies.enemies, combatHooks);

    this.slashEffects.update(dt, (wave) => {
      this.combat.handleCrescentWaveTick(wave, this.enemies.enemies, this.world, combatHooks, this.player);
    });

    this.enemies.update(dt, this.time, this.player, this.world, {
      onPlayerHit: (dmg, sx, sz) => this._handlePlayerHit(dmg, sx, sz),
      onEnemyShoot: (projSpec) => this.combat.spawnEnemyProjectile(projSpec),
      onGroundSlam: (x, z, radius, dmg, color) => {
        this.slashEffects.spawnShockRing(x, z, radius, color, 0.36);
        this.combat.spawnParticles(x, 0.4, z, 12, 'orange', 9, 0.38);
        this.audio.playEnemyDeath(false);
        this.screenShake = Math.max(this.screenShake, 0.25);
        if (Math.hypot(this.player.x - x, this.player.z - z) <= radius + this.player.radius) {
          this._handlePlayerHit(dmg, x, z);
        }
      },
      onBossSpawn: (boss) => {
        this.audio.playOverdrive();
        this.screenShake = 0.5;
        this.hud.showBanner(`${boss.name} DETECTED`, 'DEFEAT BOSS TO OPEN REALM RIFT!', 2.8, '#ffbe0b');
      },
      onWaveCleared: (clearedWave) => {
        this.audio.playWaveClear();
        const isBossClear = clearedWave % WAVES_PER_REALM === 0;
        this.player.heal(isBossClear ? 32 : 12);
        this.player.shield = this.player.maxShield;
        this.hud.showBanner(
          `WAVE ${String(clearedWave).padStart(2, '0')} CLEARED!`,
          isBossClear
            ? 'REALM BOSS VANQUISHED // RIFT OPENING'
            : `NEXT PHASE INBOUND — PHASE ${getRealmPhase(clearedWave + 1)}/${WAVES_PER_REALM}`,
          1.6,
          '#10ffb0'
        );
        this.waveClearDelay = 1.4;
      },
    });

    if (this.waveClearDelay > 0 && this.state === 'playing') {
      this.waveClearDelay -= dt;
      if (this.waveClearDelay <= 0) {
        const isBossClear = this.enemies.wave % WAVES_PER_REALM === 0;
        if (isBossClear) {
          // Only Boss Waves grant a guaranteed Realm-Clear Upgrade Cache before warping!
          this._openUpgradeModal(
            'wave',
            '★ REALM BOSS VANQUISHED',
            'INSTALL MODULE BEFORE WARPING TO NEXT REALM [1 / 2 / 3]',
            true
          );
        } else {
          // Normal waves flow directly into the next wave without interrupting combat!
          this._advanceToNextWave();
        }
      }
    }

    this.combat.update(dt, this.time, this.player, this.enemies.enemies, this.world, combatHooks);

    // Smooth Action Camera Follow
    const useMouseLead = this.hasMouseMoved && !this.touchControlsEnabled;
    const leadX = useMouseLead
      ? Math.max(-2.6, Math.min(2.6, (this.mouseWorld.x - this.player.x) * 0.16))
      : this.touchMove.x * 1.35;
    const leadZ = useMouseLead
      ? Math.max(-2.2, Math.min(2.2, (this.mouseWorld.z - this.player.z) * 0.16))
      : this.touchMove.z * 1.15;

    const desiredX = this.player.x + this.cameraOffset.x + leadX;
    const desiredZ = this.player.z + this.cameraOffset.z + leadZ;
    this.camPos.x += (desiredX - this.camPos.x) * Math.min(1, dt * 7.5);
    this.camPos.z += (desiredZ - this.camPos.z) * Math.min(1, dt * 7.5);

    const shakeMag = this.screenShake * 0.72;
    const sx = shakeMag > 0.01 ? (Math.random() - 0.5) * shakeMag : 0;
    const sy = shakeMag > 0.01 ? (Math.random() - 0.5) * shakeMag : 0;

    this.camera.position.set(this.camPos.x + sx, this.cameraOffset.y + sy, this.camPos.z);
    this.camLook.set(this.player.x + leadX * 0.55, 1.0, this.player.z + leadZ * 0.55);
    this.camera.lookAt(this.camLook);

    this.hud.update(dt, {
      player: this.player,
      enemies: this.enemies,
      world: this.world,
      combat: this.combat,
      score: this.score,
      combo: this.combo,
      lastMoveName: this.lastMoveName,
      camera: this.camera,
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__game = new NeonRoninGame();
});
