import * as THREE from 'three';

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

// 4-stage fluid laser katana combo definitions
export const COMBO_MOVES = [
  {
    name: 'KESAGIRI',
    slashType: 'right',
    duration: 0.25,
    hitWindowStart: 0.16,
    hitWindowEnd: 0.58,
    range: 3.7,
    arcHalf: 1.35,
    damageMult: 1.0,
    knockback: 6.5,
    lungeSpeed: 10.5,
    hitStop: 0.02,
  },
  {
    name: 'GYAKU-KESA',
    slashType: 'left',
    duration: 0.24,
    hitWindowStart: 0.16,
    hitWindowEnd: 0.58,
    range: 3.85,
    arcHalf: 1.4,
    damageMult: 1.15,
    knockback: 7.5,
    lungeSpeed: 11.5,
    hitStop: 0.024,
  },
  {
    name: 'KAITEN-GIRI',
    slashType: 'spin',
    duration: 0.34,
    hitWindowStart: 0.15,
    hitWindowEnd: 0.72,
    range: 4.15,
    arcHalf: Math.PI,
    damageMult: 1.35,
    knockback: 9.5,
    lungeSpeed: 8.5,
    hitStop: 0.032,
  },
  {
    name: 'ZANTETSUKEN',
    slashType: 'overhead',
    duration: 0.37,
    hitWindowStart: 0.24,
    hitWindowEnd: 0.65,
    range: 4.45,
    arcHalf: 1.25,
    damageMult: 1.85,
    knockback: 13.0,
    lungeSpeed: 14.5,
    hitStop: 0.045,
    launchesWave: true,
    groundSlam: true,
  },
];

export const IAI_MOVE = {
  name: 'IAI FLASH-CUT',
  slashType: 'iai',
  duration: 0.26,
  hitWindowStart: 0.08,
  hitWindowEnd: 0.62,
  range: 5.5,
  arcHalf: 1.15,
  damageMult: 2.0,
  knockback: 12.5,
  lungeSpeed: 16.5,
  hitStop: 0.042,
  launchesWave: true,
};

export class SamuraiCharacter {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;

    this.x = 0;
    this.z = 0;
    this.vx = 0;
    this.vz = 0;
    this.facingYaw = 0;
    this.aimYaw = 0;
    this.radius = 0.62;

    this.resetStats();

    // Animation & Action state
    this.animTime = 0;
    this.runCycle = 0;
    this.currentAttack = null;
    this.comboIndex = 0;
    this.comboResetTimer = 0;
    this.attackQueued = false;

    // Dash state (protected against attack-spam cancellation!)
    this.dashTimer = 0;
    this.dashDuration = 0.21;
    this.dashDirX = 0;
    this.dashDirZ = 1;
    this.dashCharges = 2;
    this.dashCooldownTimer = 0;
    this.dashAttackBuffered = false;
    this.iaiWindowTimer = 0;
    this.invulnTimer = 0;
    this.afterimageSpawnTimer = 0;

    this.overdrive = 0;
    this.overdriveActiveTimer = 0;
    this.hurtFlashTimer = 0;
    this.shieldRegenDelay = 0;

    this.ghosts = [];
    this.scarfPoints = [];
    for (let i = 0; i < 6; i++) {
      this.scarfPoints.push(new THREE.Vector3(0, 1.55, -i * 0.22));
    }

    this._buildRig();
  }

  resetStats() {
    // Base vitals
    this.maxHp = 100;
    this.hp = 100;
    this.maxShield = 30;
    this.shield = 30;
    this.shieldRegenRate = 6;
    this.hpRegen = 0;
    this.damageReduction = 0;
    this.moveSpeed = 10.8;
    this.dashMaxCharges = 2;
    this.dashCooldown = 1.55;
    this.dashSpeed = 32.0;

    // Modular Survivor.io-style Loadout State!
    this.weapons = { katana: 1, turrets: 1 }; // id -> level (1..4, 5 = EVO!)
    this.passives = {}; // id -> level (1..4)
    this.evolutions = new Set(); // evolved weapon ids
    this.astralLevel = 0;

    // Derived combat multipliers (recomputed cleanly whenever any upgrade/evolution applies!)
    this.globalDmgMult = 1.0;
    this.cooldownMult = 1.0;
    this.aoeMult = 1.0;
    this.xpMult = 1.0;
    this.overdriveGainMult = 1.0;

    // Katana stats
    this.katanaDamage = 28;
    this.katanaRangeMult = 1.0;
    this.katanaSpeedMult = 1.0;
    this.katanaWaveEverySwing = false;
    this.katanaLifesteal = 0;
    this.katanaEvolved = false;
    this.deflectBonusMult = 2.4;
    this.dashShockTrail = 0;

    // Shoulder Turret stats (tight 9.5m defensive perimeter)
    this.turretDamage = 11;
    this.turretFireInterval = 0.42;
    this.turretRange = 9.5;
    this.turretPiercing = false;
    this.turretEvolved = false;
    this.turretCryoSlow = false;

    // Utility & XP (deliberate long-arc progression!)
    this.pickupRadius = 5.4;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 420;

    this.dashCharges = this.dashMaxCharges;
    this.dashTimer = 0;
    this.dashAttackBuffered = false;
    this.overdrive = 35;
    this.overdriveActiveTimer = 0;
    this.currentAttack = null;
    this.comboIndex = 0;
    this.comboResetTimer = 0;
    this.invulnTimer = 0;
    this.hurtFlashTimer = 0;
  }

  _buildRig() {
    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Performance-friendly Lambert + Basic materials
    this.matArmor = new THREE.MeshLambertMaterial({ map: this.textures.samuraiArmor });
    this.matDark = new THREE.MeshLambertMaterial({ color: 0x181c2e });
    this.matCrimson = new THREE.MeshLambertMaterial({ color: 0xd91e48, emissive: 0x450618 });
    this.matAccent = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
    this.matGold = new THREE.MeshBasicMaterial({ color: 0xffc83d });
    this.matTurret = new THREE.MeshLambertMaterial({ color: 0x2e3859 });
    this.matBladeCore = new THREE.MeshBasicMaterial({ color: 0xf0ffff });
    this.matBladeAura = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const ringGeo = new THREE.RingGeometry(0.62, 0.78, 14);
    ringGeo.rotateX(-Math.PI / 2);
    this.groundRingMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.groundRing = new THREE.Mesh(ringGeo, this.groundRingMat);
    this.groundRing.position.y = 0.05;
    this.root.add(this.groundRing);

    // Lightweight point light around the samurai
    this.heroLight = new THREE.PointLight(0x00eaff, 1.8, 10, 1.5);
    this.heroLight.position.set(0, 2.0, 0.5);
    this.root.add(this.heroLight);

    // Pelvis / Hips
    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 0.88;
    this.root.add(this.pelvis);

    this.pelvis.add(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.46), this.matDark));
    const obi = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.54), this.matCrimson);
    obi.position.y = 0.1;
    this.pelvis.add(obi);

    for (const side of [-1, 1]) {
      const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.46), this.matArmor);
      tasset.position.set(side * 0.36, -0.14, 0);
      tasset.rotation.z = side * -0.18;
      this.pelvis.add(tasset);
    }

    const saya = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 1.55), this.matDark);
    saya.position.set(-0.46, 0.04, -0.12);
    saya.rotation.set(0.36, 0.16, 0);
    this.pelvis.add(saya);
    const sayaStrip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 1.4), this.matAccent);
    sayaStrip.position.copy(saya.position);
    sayaStrip.rotation.copy(saya.rotation);
    this.pelvis.add(sayaStrip);

    // Legs
    this.leftLeg = this._makeLeg(-0.2);
    this.rightLeg = this._makeLeg(0.2);
    this.pelvis.add(this.leftLeg, this.rightLeg);

    // Torso
    this.torso = new THREE.Group();
    this.torso.position.y = 0.2;
    this.pelvis.add(this.torso);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.54), this.matArmor);
    chest.position.y = 0.36;
    this.torso.add(chest);

    this.spineCore = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.18), this.matAccent);
    this.spineCore.position.set(0, 0.38, -0.3);
    this.torso.add(this.spineCore);

    for (const side of [-1, 1]) {
      const sode = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.52), this.matArmor);
      sode.position.set(side * 0.56, 0.56, 0);
      sode.rotation.z = side * -0.22;
      this.torso.add(sode);
    }

    // Head: Cyber-Kasa + Glowing Visor + Golden Kabuto V-Crest
    this.head = new THREE.Group();
    this.head.position.y = 0.82;
    this.torso.add(this.head);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.5), this.matDark);
    skull.position.y = 0.2;
    this.head.add(skull);

    this.visor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.11, 0.18), this.matAccent);
    this.visor.position.set(0, 0.22, 0.22);
    this.head.add(this.visor);

    const kasaBrim = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.34, 8), this.matDark);
    kasaBrim.position.y = 0.5;
    kasaBrim.rotation.y = Math.PI / 8;
    this.head.add(kasaBrim);

    const kasaRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.035, 4, 8), this.matCrimson);
    kasaRing.position.y = 0.36;
    kasaRing.rotation.set(Math.PI / 2, 0, Math.PI / 8);
    this.head.add(kasaRing);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.06), this.matGold);
      horn.position.set(side * 0.18, 0.55, 0.36);
      horn.rotation.set(0.22, 0, side * -0.48);
      this.head.add(horn);
    }

    // Arms + Laser Katana
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.56, 0.58, 0);
    this.torso.add(this.leftArm);
    const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 0.24), this.matArmor);
    lUpper.position.y = -0.26;
    this.leftArm.add(lUpper);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.56, 0.58, 0);
    this.torso.add(this.rightArm);
    const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 0.24), this.matArmor);
    rUpper.position.y = -0.26;
    this.rightArm.add(rUpper);

    this.katanaPivot = new THREE.Group();
    this.katanaPivot.position.set(0, -0.52, 0.14);
    this.rightArm.add(this.katanaPivot);

    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.56), this.matDark);
    hilt.position.z = -0.14;
    this.katanaPivot.add(hilt);

    const tsuba = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.06), this.matGold);
    tsuba.position.z = 0.16;
    this.katanaPivot.add(tsuba);

    this.bladeGroup = new THREE.Group();
    this.bladeGroup.position.z = 0.2;
    this.katanaPivot.add(this.bladeGroup);

    const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 2.35), this.matBladeCore);
    bladeCore.position.z = 1.18;
    this.bladeGroup.add(bladeCore);

    const bladeAura = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.21, 2.46), this.matBladeAura);
    bladeAura.position.z = 1.2;
    this.bladeGroup.add(bladeAura);

    // Dual Shoulder-Mounted Auto-Turrets
    this.turrets = [this._buildShoulderTurret(-1), this._buildShoulderTurret(1)];

    // Segmented Flowing Scarf
    this.scarfGroup = new THREE.Group();
    this.scene.add(this.scarfGroup);
    this.scarfMeshes = [];
    this.scarfMat = new THREE.MeshBasicMaterial({ color: 0xff2e63 });
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.34 - i * 0.04, 0.07, 0.34), this.scarfMat);
      this.scarfGroup.add(seg);
      this.scarfMeshes.push(seg);
    }
  }

  _makeLeg(offsetX) {
    const leg = new THREE.Group();
    leg.position.set(offsetX, -0.1, 0);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.78, 0.26), this.matArmor);
    limb.position.y = -0.4;
    leg.add(limb);
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.12), this.matAccent);
    knee.position.set(0, -0.42, 0.13);
    leg.add(knee);
    return leg;
  }

  _buildShoulderTurret(side) {
    const mount = new THREE.Group();
    mount.position.set(side * 0.68, 0.86, -0.24);
    this.torso.add(mount);

    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.14), this.matDark);
    strut.position.set(-side * 0.16, -0.18, 0.04);
    strut.rotation.z = side * -0.48;
    mount.add(strut);

    const yawPivot = new THREE.Group();
    yawPivot.position.set(0, 0.12, 0);
    mount.add(yawPivot);

    const pitchPivot = new THREE.Group();
    pitchPivot.position.y = 0.12;
    yawPivot.add(pitchPivot);

    const barrelGroup = new THREE.Group();
    pitchPivot.add(barrelGroup);

    barrelGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.46), this.matTurret));

    const eyeMat = new THREE.MeshBasicMaterial({ color: side < 0 ? 0x00f5ff : 0xff2e63 });
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.08), eyeMat);
    eye.position.set(0, 0.06, 0.24);
    barrelGroup.add(eye);

    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.42), this.matDark);
    barrel.position.set(0, -0.04, 0.34);
    barrelGroup.add(barrel);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xaaffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), flashMat);
    flash.position.set(0, -0.04, 0.62);
    barrelGroup.add(flash);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)]);
    const lineMat = new THREE.LineBasicMaterial({
      color: side < 0 ? 0x00f5ff : 0xff4d88,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const laserLine = new THREE.Line(lineGeo, lineMat);
    laserLine.visible = false;
    laserLine.frustumCulled = false;
    this.scene.add(laserLine);

    return {
      side,
      mount,
      yawPivot,
      pitchPivot,
      barrelGroup,
      flash,
      flashMat,
      eyeMat,
      laserLine,
      worldYaw: 0,
      cooldown: side < 0 ? 0.08 : 0.24,
      recoil: 0,
      flashTimer: 0,
      target: null,
      worldPos: new THREE.Vector3(),
    };
  }

  getMuzzleWorldPosition(turret, outVec = new THREE.Vector3()) {
    turret.flash.getWorldPosition(outVec);
    return outVec;
  }

  isOverdriveActive() {
    return this.overdriveActiveTimer > 0;
  }

  isDashing() {
    return this.dashTimer > 0;
  }

  triggerOverdrive() {
    if (this.overdrive < 100 || this.overdriveActiveTimer > 0) return false;
    this.overdrive = 0;
    this.overdriveActiveTimer = 7.5;
    this.invulnTimer = Math.max(this.invulnTimer, 0.6);
    return true;
  }

  addOverdrive(amount) {
    if (this.overdriveActiveTimer > 0) return;
    this.overdrive = Math.min(100, this.overdrive + amount * this.overdriveGainMult);
  }

  triggerDash(moveX, moveZ, aimYaw) {
    if (this.dashCharges <= 0 || this.dashTimer > 0) return false;

    this.dashCharges--;
    this.dashTimer = this.dashDuration;
    this.invulnTimer = Math.max(this.invulnTimer, this.dashDuration + 0.16);
    this.iaiWindowTimer = this.dashDuration + 0.34;
    this.afterimageSpawnTimer = 0;

    // Cancel any active slash cleanly & clear queued swings so attack-spam NEVER interrupts the dash!
    this.currentAttack = null;
    this.attackQueued = false;
    this.dashAttackBuffered = false;

    if (Math.hypot(moveX, moveZ) > 0.1) {
      const len = Math.hypot(moveX, moveZ);
      this.dashDirX = moveX / len;
      this.dashDirZ = moveZ / len;
    } else {
      this.dashDirX = Math.sin(aimYaw);
      this.dashDirZ = Math.cos(aimYaw);
    }
    this.facingYaw = Math.atan2(this.dashDirX, this.dashDirZ);
    return true;
  }

  requestAttack(aimYaw) {
    this.aimYaw = aimYaw;
    // BUG FIX: While dashing, NEVER cancel the dash! Buffer an automatic Iai Flash-Cut at dash completion!
    if (this.dashTimer > 0) {
      this.dashAttackBuffered = true;
      return null;
    }
    if (this.currentAttack) {
      if (this.currentAttack.elapsed / this.currentAttack.duration >= 0.32) {
        this.attackQueued = true;
      }
      return null;
    }
    return this._startSwing(aimYaw);
  }

  _startSwing(aimYaw) {
    this.attackQueued = false;
    this.dashAttackBuffered = false;
    const isIai = this.iaiWindowTimer > 0;
    let move;
    if (isIai) {
      move = IAI_MOVE;
      this.iaiWindowTimer = 0;
      this.comboIndex = 1;
    } else {
      move = COMBO_MOVES[this.comboIndex % COMBO_MOVES.length];
      this.comboIndex = (this.comboIndex + 1) % COMBO_MOVES.length;
    }

    const speedBonus =
      this.katanaSpeedMult *
      (1 / Math.max(0.45, this.cooldownMult)) *
      (this.isOverdriveActive() ? 1.3 : 1.0);
    const duration = Math.max(0.11, move.duration / speedBonus);

    this.comboResetTimer = 0.92;
    this.facingYaw = aimYaw;

    this.currentAttack = {
      move,
      isIai,
      elapsed: 0,
      duration,
      aimYaw,
      slashSpawned: false,
      waveSpawned: false,
      hitSet: new Set(),
    };

    return this.currentAttack;
  }

  takeDamage(amount) {
    if (this.invulnTimer > 0 || this.hp <= 0) return 0;

    const mitigated = Math.max(1, Math.round(amount * (1 - Math.min(0.65, this.damageReduction))));
    this.shieldRegenDelay = 3.0;
    this.hurtFlashTimer = 0.26;
    this.invulnTimer = 0.42;

    let remaining = mitigated;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      this.hp = Math.max(0, this.hp - remaining);
    }
    return mitigated;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  spawnGhost() {
    const mat = new THREE.MeshBasicMaterial({
      color: this.katanaEvolved ? 0xff2e63 : this.isOverdriveActive() ? 0xffd166 : 0x00f5ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ghost = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.45, 0.52), mat);
    body.position.y = 1.05;
    ghost.add(body);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.34, 8), mat);
    hat.position.y = 2.15;
    ghost.add(hat);

    ghost.position.set(this.x, 0, this.z);
    ghost.rotation.y = this.facingYaw;
    this.scene.add(ghost);
    this.ghosts.push({ mesh: ghost, mat, life: 0.22, maxLife: 0.22 });
  }

  update(dt, input, world, slashEffects, onSwingEvent) {
    this.animTime += dt;

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer -= dt;
    if (this.iaiWindowTimer > 0) this.iaiWindowTimer -= dt;
    if (this.overdriveActiveTimer > 0) {
      this.overdriveActiveTimer = Math.max(0, this.overdriveActiveTimer - dt);
    }

    // Passive HP & Shield regen
    if (this.hpRegen > 0 && this.hp > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + this.hpRegen * dt);
    }
    if (this.shieldRegenDelay > 0) {
      this.shieldRegenDelay -= dt;
    } else if (this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + this.shieldRegenRate * dt);
    }

    // Dash charge recharge
    if (this.dashCharges < this.dashMaxCharges) {
      this.dashCooldownTimer += dt;
      const effCd = Math.max(0.55, this.dashCooldown * this.cooldownMult);
      if (this.dashCooldownTimer >= effCd) {
        this.dashCooldownTimer -= effCd;
        this.dashCharges++;
      }
    } else {
      this.dashCooldownTimer = 0;
    }

    if (!this.currentAttack && this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboIndex = 0;
    }

    // Track dash completion cleanly so full dash ALWAYS finishes before buffered Iai Flash-Cut fires!
    const wasDashing = this.dashTimer > 0;
    const odSpeedMult = this.isOverdriveActive() ? 1.2 : 1.0;

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.vx = this.dashDirX * this.dashSpeed;
      this.vz = this.dashDirZ * this.dashSpeed;

      this.afterimageSpawnTimer -= dt;
      if (this.afterimageSpawnTimer <= 0) {
        this.afterimageSpawnTimer = 0.042;
        this.spawnGhost();
      }
    } else if (this.currentAttack) {
      const atk = this.currentAttack;
      const p = atk.elapsed / atk.duration;
      const lungeEnvelope = p < 0.45 ? Math.sin((p / 0.45) * Math.PI) : 0;
      const lunge = atk.move.lungeSpeed * lungeEnvelope;
      const targetVx = Math.sin(atk.aimYaw) * lunge + input.moveX * this.moveSpeed * 0.45;
      const targetVz = Math.cos(atk.aimYaw) * lunge + input.moveZ * this.moveSpeed * 0.45;
      this.vx += (targetVx - this.vx) * Math.min(1, dt * 20);
      this.vz += (targetVz - this.vz) * Math.min(1, dt * 20);
    } else {
      const targetVx = input.moveX * this.moveSpeed * odSpeedMult;
      const targetVz = input.moveZ * this.moveSpeed * odSpeedMult;
      this.vx += (targetVx - this.vx) * Math.min(1, dt * 16);
      this.vz += (targetVz - this.vz) * Math.min(1, dt * 16);
    }

    // Integrate & resolve world obstacle collision
    const resolved = world.resolveCircleCollision(this.x + this.vx * dt, this.z + this.vz * dt, this.radius);
    this.x = resolved.x;
    this.z = resolved.z;

    // Facing yaw
    if (this.dashTimer > 0) {
      this.facingYaw = Math.atan2(this.dashDirX, this.dashDirZ);
    } else if (this.currentAttack) {
      this.facingYaw = lerpAngle(this.facingYaw, this.currentAttack.aimYaw, Math.min(1, dt * 24));
    } else if (input.hasAim) {
      this.facingYaw = lerpAngle(this.facingYaw, input.aimYaw, Math.min(1, dt * 14));
    } else if (Math.hypot(this.vx, this.vz) > 0.5) {
      this.facingYaw = lerpAngle(this.facingYaw, Math.atan2(this.vx, this.vz), Math.min(1, dt * 14));
    }

    // Only start/continue swings when NOT mid-dash!
    if (this.dashTimer <= 0) {
      if (wasDashing && (this.dashAttackBuffered || input.attackHeld)) {
        // Full dash just completed -> unleash buffered IAI FLASH-CUT immediately!
        this._startSwing(input.aimYaw);
      } else if (this.currentAttack) {
        const atk = this.currentAttack;
        atk.elapsed += dt;
        const p = atk.elapsed / atk.duration;

        if (!atk.slashSpawned && p >= atk.move.hitWindowStart) {
          atk.slashSpawned = true;
          const scale =
            this.katanaRangeMult * this.aoeMult * (this.isOverdriveActive() ? 1.2 : 1.0);
          slashEffects.spawnSlash({
            x: this.x + Math.sin(atk.aimYaw) * 0.35,
            y: 1.28,
            z: this.z + Math.cos(atk.aimYaw) * 0.35,
            yaw: atk.aimYaw,
            type: atk.move.slashType,
            scale,
            overdrive: this.isOverdriveActive() || this.katanaEvolved,
          });
          if (onSwingEvent) onSwingEvent('slashStart', atk);
        }

        if (p >= atk.move.hitWindowStart && p <= atk.move.hitWindowEnd) {
          if (onSwingEvent) onSwingEvent('hitCheck', atk);
        }

        if (!atk.waveSpawned && p >= 0.36) {
          const shouldWave =
            atk.move.launchesWave ||
            this.isOverdriveActive() ||
            this.katanaWaveEverySwing ||
            this.katanaEvolved;
          if (shouldWave) {
            atk.waveSpawned = true;
            const waveDmg =
              this.katanaDamage *
              this.globalDmgMult *
              (this.katanaEvolved ? 1.35 : atk.move.launchesWave ? 1.2 : 0.72);
            slashEffects.spawnCrescentWave({
              x: this.x + Math.sin(atk.aimYaw) * 1.1,
              z: this.z + Math.cos(atk.aimYaw) * 1.1,
              yaw: atk.aimYaw,
              damage: waveDmg,
              speed: atk.isIai ? 30 : 24,
              range: (atk.isIai ? 18 : 14.5) * this.aoeMult,
              scale:
                this.katanaRangeMult *
                this.aoeMult *
                (this.katanaEvolved ? 1.35 : this.isOverdriveActive() ? 1.22 : 1.0),
              color: this.katanaEvolved ? 0xff2e63 : atk.isIai ? 0xffffff : 0x00f5ff,
              overdrive: this.isOverdriveActive() || this.katanaEvolved,
            });
            if (atk.move.groundSlam) {
              slashEffects.spawnShockRing(
                this.x + Math.sin(atk.aimYaw) * 2.1,
                this.z + Math.cos(atk.aimYaw) * 2.1,
                4.6 * this.katanaRangeMult * this.aoeMult,
                this.katanaEvolved || this.isOverdriveActive() ? 0xffd166 : 0x00f5ff,
                0.34
              );
            }
          }
        }

        if (p >= 1) {
          this.currentAttack = null;
          if (this.attackQueued || input.attackHeld) {
            this._startSwing(input.aimYaw);
          }
        }
      } else if (input.attackHeld) {
        this._startSwing(input.aimYaw);
      }
    }

    this._updateAnimation(dt);
    this._updateScarf(dt);
    this._updateGhosts(dt);
  }

  _updateAnimation(dt) {
    const speed = Math.hypot(this.vx, this.vz);
    const runBlend = Math.min(1, speed / 9.0);
    if (runBlend > 0.08) this.runCycle += dt * (8.5 + speed * 0.55);

    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.y = this.facingYaw;

    const od = this.isOverdriveActive();
    const evo = this.katanaEvolved;
    const bladeScale = this.katanaRangeMult * Math.min(1.5, this.aoeMult) * (od ? 1.22 : 1.0);
    this.bladeGroup.scale.set(od || evo ? 1.35 : 1.0, od || evo ? 1.28 : 1.0, bladeScale);
    this.matBladeAura.color.setHex(od ? 0xffbe0b : evo ? 0xff2e63 : 0x00f0ff);
    this.matAccent.color.setHex(od ? 0xffd166 : evo ? 0xff4d88 : 0x00f5ff);
    this.scarfMat.color.setHex(od ? 0xffbe0b : 0xff2e63);
    this.heroLight.color.setHex(od ? 0xffb703 : evo ? 0xff2e63 : 0x00eaff);
    this.heroLight.intensity = od ? 2.8 : 1.9;
    this.groundRingMat.color.setHex(od ? 0xffd166 : evo ? 0xff2e63 : this.shield > 0 ? 0x00f5ff : 0xff2e63);

    const stride = Math.sin(this.runCycle) * 0.72 * runBlend;
    this.leftLeg.rotation.x = stride;
    this.rightLeg.rotation.x = -stride;

    const bob = Math.abs(Math.cos(this.runCycle)) * 0.1 * runBlend + Math.sin(this.animTime * 3.0) * 0.025;
    this.pelvis.position.y = 0.88 + bob;
    this.pelvis.rotation.set(0.18 * runBlend, 0, 0);

    let torsoYaw = -0.22;
    let torsoPitch = 0.14 * runBlend;
    let rArmX = -0.62 + Math.sin(this.animTime * 2.8) * 0.04;
    let rArmY = -0.35;
    let rArmZ = -0.28;
    let lArmX = 0.35 - stride * 0.5;
    let lArmZ = 0.25;
    let katanaX = 0.25;
    let katanaY = -0.18;
    let katanaZ = 0;

    if (this.dashTimer > 0) {
      this.pelvis.position.y = 0.68;
      torsoPitch = 0.5;
      torsoYaw = -0.58;
      rArmX = 0.2;
      rArmY = -0.85;
      rArmZ = -0.3;
      katanaX = -0.2;
      katanaY = -1.1;
      lArmX = 0.75;
    } else if (this.currentAttack) {
      const atk = this.currentAttack;
      const t = Math.min(1, atk.elapsed / atk.duration);
      const swing = easeOutCubic(Math.min(1, Math.max(0, (t - 0.12) / 0.56)));
      const type = atk.move.slashType;

      if (type === 'right') {
        torsoYaw = -0.95 + swing * 2.05;
        torsoPitch = 0.22;
        rArmX = -1.35 + swing * 1.65;
        rArmY = -1.15 + swing * 2.35;
        rArmZ = -0.55 + swing * 0.4;
        katanaX = 0.35;
        katanaY = -0.35 + swing * 0.85;
        lArmX = 0.55 - swing * 0.8;
      } else if (type === 'left') {
        torsoYaw = 1.05 - swing * 2.15;
        torsoPitch = 0.15;
        rArmX = 0.35 - swing * 1.75;
        rArmY = 1.25 - swing * 2.45;
        rArmZ = 0.2 - swing * 0.75;
        katanaX = -0.25 + swing * 0.6;
        katanaY = 0.65 - swing * 1.2;
        lArmX = -0.4 + swing * 0.9;
      } else if (type === 'spin') {
        torsoYaw = easeOutCubic(t) * Math.PI * 2;
        torsoPitch = 0.24;
        rArmX = -0.22;
        rArmY = -1.35;
        rArmZ = -1.25;
        katanaX = 0.05;
        katanaY = -0.65;
        katanaZ = 0.2;
        lArmZ = 1.1;
      } else if (type === 'overhead') {
        this.pelvis.position.y = 0.88 + Math.sin(t * Math.PI) * 0.75;
        torsoYaw = -0.15;
        torsoPitch = -0.28 + swing * 0.88;
        rArmX = -2.55 + swing * 2.95;
        rArmY = -0.15;
        rArmZ = -0.12;
        katanaX = -0.4 + swing * 0.95;
        lArmX = -1.8 + swing * 2.2;
      } else if (type === 'iai') {
        this.pelvis.position.y = 0.72;
        torsoPitch = 0.38;
        torsoYaw = -1.2 + swing * 2.6;
        rArmX = -0.25;
        rArmY = -1.4 + swing * 2.9;
        rArmZ = -0.95;
        katanaX = 0.12;
        katanaY = -0.4 + swing * 0.9;
      }
    }

    const blend = Math.min(1, dt * 26);
    this.torso.rotation.y += (torsoYaw - this.torso.rotation.y) * blend;
    this.torso.rotation.x += (torsoPitch - this.torso.rotation.x) * blend;
    this.rightArm.rotation.x += (rArmX - this.rightArm.rotation.x) * blend;
    this.rightArm.rotation.y += (rArmY - this.rightArm.rotation.y) * blend;
    this.rightArm.rotation.z += (rArmZ - this.rightArm.rotation.z) * blend;
    this.leftArm.rotation.x += (lArmX - this.leftArm.rotation.x) * blend;
    this.leftArm.rotation.z += (lArmZ - this.leftArm.rotation.z) * blend;
    this.katanaPivot.rotation.set(katanaX, katanaY, katanaZ);
    this.head.rotation.y = -this.torso.rotation.y * 0.68;

    if (this.hurtFlashTimer > 0) {
      const blink = Math.floor(this.hurtFlashTimer * 35) % 2 === 0;
      this.matArmor.emissive.setHex(blink ? 0xff2244 : 0x000000);
    } else {
      this.matArmor.emissive.setHex(0x000000);
    }

    for (const t of this.turrets) {
      t.recoil = Math.max(0, t.recoil - dt * 5.5);
      t.barrelGroup.position.z = -t.recoil * 0.24;
      if (t.flashTimer > 0) {
        t.flashTimer -= dt;
        t.flashMat.opacity = Math.max(0, t.flashTimer / 0.055);
        t.flash.rotation.z += dt * 35;
      } else {
        t.flashMat.opacity = 0;
      }
    }
  }

  _updateScarf(dt) {
    const sin = Math.sin(this.facingYaw);
    const cos = Math.cos(this.facingYaw);
    const anchorX = this.x - sin * 0.34;
    const anchorY = this.pelvis.position.y + 0.72;
    const anchorZ = this.z - cos * 0.34;
    this.scarfPoints[0].set(anchorX, anchorY, anchorZ);

    const segLen = 0.28;
    const windX = -sin * 2.2 + Math.sin(this.animTime * 7.0) * 0.5;
    const windZ = -cos * 2.2 + Math.cos(this.animTime * 6.0) * 0.5;

    for (let i = 1; i < this.scarfPoints.length; i++) {
      const prev = this.scarfPoints[i - 1];
      const cur = this.scarfPoints[i];
      cur.x += windX * dt * 1.4;
      cur.z += windZ * dt * 1.4;
      cur.y += (anchorY - 0.12 * i - cur.y) * Math.min(1, dt * 8);

      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dz = cur.z - prev.z;
      const dist = Math.hypot(dx, dy, dz) || 0.001;
      cur.x = prev.x + (dx / dist) * segLen;
      cur.y = prev.y + (dy / dist) * segLen;
      cur.z = prev.z + (dz / dist) * segLen;

      const mesh = this.scarfMeshes[i - 1];
      mesh.position.set((prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5, (prev.z + cur.z) * 0.5);
      mesh.lookAt(prev.x, prev.y, prev.z);
    }
  }

  _updateGhosts(dt) {
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.scene.remove(g.mesh);
        g.mat.dispose();
        this.ghosts.splice(i, 1);
      } else {
        g.mat.opacity = (g.life / g.maxLife) * 0.55;
      }
    }
  }

  aimTurretAt(turret, targetPos, dt) {
    turret.yawPivot.getWorldPosition(turret.worldPos);
    const parentWorldYaw = this.facingYaw + this.torso.rotation.y;

    let desiredWorldYaw = this.facingYaw;
    let desiredPitch = 0;

    if (targetPos) {
      const dx = targetPos.x - turret.worldPos.x;
      const dy = targetPos.y - turret.worldPos.y;
      const dz = targetPos.z - turret.worldPos.z;
      desiredWorldYaw = Math.atan2(dx, dz);
      const horiz = Math.hypot(dx, dz) || 0.01;
      desiredPitch = Math.max(-0.55, Math.min(0.45, -Math.atan2(dy, horiz)));

      turret.laserLine.visible = true;
      const posAttr = turret.laserLine.geometry.attributes.position;
      const muzzle = this.getMuzzleWorldPosition(turret);
      posAttr.setXYZ(0, muzzle.x, muzzle.y, muzzle.z);
      posAttr.setXYZ(1, targetPos.x, targetPos.y, targetPos.z);
      posAttr.needsUpdate = true;
    } else {
      turret.laserLine.visible = false;
    }

    turret.worldYaw = lerpAngle(turret.worldYaw, desiredWorldYaw, Math.min(1, dt * 16));
    turret.yawPivot.rotation.y = turret.worldYaw - parentWorldYaw;
    turret.pitchPivot.rotation.x += (desiredPitch - turret.pitchPivot.rotation.x) * Math.min(1, dt * 14);
  }
}
