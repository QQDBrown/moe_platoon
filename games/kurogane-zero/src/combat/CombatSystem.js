import * as THREE from 'three';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const PARTICLE_HEX = {
  cyan: 0x00f5ff,
  crimson: 0xff2e63,
  gold: 0xffd166,
  orange: 0xff7b00,
  violet: 0xc084fc,
  white: 0xffffff,
  emerald: 0x10ffb0,
};

export class CombatSystem {
  constructor(scene, audio, slashEffects) {
    this.scene = scene;
    this.audio = audio;
    this.slashEffects = slashEffects;

    this.projectiles = [];
    this.beams = [];
    this.voidZones = [];

    // Modular Active Skill timers
    this.lightningTimer = 1.6;
    this.droneATimer = 1.4;
    this.droneBTimer = 1.0;
    this.voidTimer = 3.2;
    this.dashShockCooldown = 0;
    this.orbitalAngle = 0;

    this._initSharedAssets();
    this._initInstancedParticles();
    this._initInstancedPickups();
    this._initModularVisuals();

    this._tmpVec = new THREE.Vector3();
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
  }

  _initSharedAssets() {
    this.geoBolt = new THREE.BoxGeometry(0.16, 0.16, 0.72);
    this.geoEnemyCore = new THREE.OctahedronGeometry(0.27, 0);
    this.geoEnemyShell = new THREE.OctahedronGeometry(0.46, 0);
    this.geoEnemyRing = new THREE.TorusGeometry(0.52, 0.085, 5, 10);
    this.geoEnemyGround = new THREE.RingGeometry(0.24, 0.46, 12);
    this.geoEnemyGround.rotateX(-Math.PI / 2);
    this.geoMissile = new THREE.ConeGeometry(0.18, 0.65, 5);
    this.geoMissile.rotateX(Math.PI / 2);

    this.matPlayerBolt = new THREE.MeshBasicMaterial({ color: 0x38f6ff });
    this.matCryoBolt = new THREE.MeshBasicMaterial({ color: 0x93e6ff });
    this.matVenomBolt = new THREE.MeshBasicMaterial({ color: 0x10ffb0 });
    this.matMissile = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    this.matEnemyCore = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.matEnemyRing = new THREE.MeshBasicMaterial({ color: 0xffee32 });
    this.matEnemyGround = new THREE.MeshBasicMaterial({
      color: 0xffee32,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.matDeflectedRing = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
    this.matDeflectedShell = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.geoVoidCore = new THREE.OctahedronGeometry(0.65, 0);
    this.geoVoidRing = new THREE.RingGeometry(0.75, 1.0, 20);
    this.geoVoidRing.rotateX(-Math.PI / 2);
  }

  // SINGLE GPU-INSTANCED DRAW CALL FOR ALL 300 PARTICLES!
  _initInstancedParticles() {
    this.maxParticles = 300;
    this.particles = [];
    const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, this.maxParticles);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.scene.add(this.particleMesh);
  }

  // SINGLE GPU-INSTANCED DRAW CALL FOR ALL 240 PICKUPS (XP, HP, OD, TECH CHESTS)!
  _initInstancedPickups() {
    this.maxPickups = 240;
    this.pickups = [];
    const geo = new THREE.OctahedronGeometry(0.3, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.pickupMesh = new THREE.InstancedMesh(geo, mat, this.maxPickups);
    this.pickupMesh.frustumCulled = false;
    this.pickupMesh.count = 0;
    this.scene.add(this.pickupMesh);
  }

  // Visuals for Orbital Shurikens & Autonomous Cyber-Drones (Pod-A, Pod-B, Omega Destroyer!)
  _initModularVisuals() {
    // Up to 6 orbital spinning plasma shuriken blades
    this.orbitalGroup = new THREE.Group();
    this.scene.add(this.orbitalGroup);
    this.orbitalMeshes = [];
    this.matOrbitalCyan = new THREE.MeshBasicMaterial({ color: 0x38f6ff });
    this.matOrbitalEvo = new THREE.MeshBasicMaterial({ color: 0xffcf33 });
    const shurikenGeo = new THREE.OctahedronGeometry(0.42, 0);

    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(shurikenGeo, this.matOrbitalCyan);
      m.scale.set(1.25, 0.28, 1.25);
      m.visible = false;
      this.orbitalGroup.add(m);
      this.orbitalMeshes.push({ mesh: m, hitCooldowns: new Map(), x: 0, z: 0 });
    }

    // Autonomous Flank Cyber-Drones (Pod-A, Pod-B, and Fused Destroyer Omega Wing!)
    const makeDrone = (colorHex, scale = 1.0) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.46 * scale, 0.24 * scale, 0.56 * scale),
        new THREE.MeshLambertMaterial({ color: 0x222942 })
      );
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(0.95 * scale, 0.08 * scale, 0.28 * scale),
        new THREE.MeshBasicMaterial({ color: colorHex })
      );
      g.add(body, wing);
      g.visible = false;
      this.scene.add(g);
      return g;
    };

    this.droneAMesh = makeDrone(0xffb703, 1.0);
    this.droneBMesh = makeDrone(0x10ffb0, 1.0);
    this.destroyerMesh = makeDrone(0xff2e63, 1.55);
  }

  clear() {
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
      if (p.ownedMat) p.ownedMat.dispose();
    }
    for (const b of this.beams) {
      this.scene.remove(b.line);
      b.line.geometry.dispose();
      b.line.material.dispose();
    }
    for (const vz of this.voidZones) {
      this.scene.remove(vz.group);
      vz.ringMat.dispose();
    }
    for (const om of this.orbitalMeshes) {
      om.mesh.visible = false;
      om.hitCooldowns.clear();
    }
    this.droneAMesh.visible = false;
    this.droneBMesh.visible = false;
    this.destroyerMesh.visible = false;

    this.projectiles = [];
    this.particles = [];
    this.particleMesh.count = 0;
    this.pickups = [];
    this.pickupMesh.count = 0;
    this.beams = [];
    this.voidZones = [];
  }

  spawnParticles(x, y, z, count, colorKey = 'cyan', speed = 9, life = 0.42) {
    const hex = PARTICLE_HEX[colorKey] || 0x00f5ff;
    if (this.particles.length > this.maxParticles - 25) count = Math.min(count, 3);

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: 2.5 + Math.random() * speed * 0.72,
        vz: Math.sin(ang) * spd,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
        life: life * (0.6 + Math.random() * 0.55),
        maxLife: life,
        scale: 0.55 + Math.random() * 0.9,
        hex,
      });
    }
  }

  spawnBeam(points, color = 0x00f5ff, duration = 0.14) {
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.beams.push({ line, mat, life: duration, maxLife: duration });
  }

  spawnLightning(fromX, fromY, fromZ, toX, toY, toZ, color = 0xc084fc) {
    const pts = [];
    const segs = 5;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 0.45;
      pts.push(
        new THREE.Vector3(
          fromX + (toX - fromX) * t + (Math.random() - 0.5) * jitter,
          fromY + (toY - fromY) * t + (Math.random() - 0.5) * jitter,
          fromZ + (toZ - fromZ) * t + (Math.random() - 0.5) * jitter
        )
      );
    }
    this.spawnBeam(pts, color, 0.18);
  }

  spawnPickup(x, z, type, value) {
    if (this.pickups.length >= this.maxPickups) {
      this.pickups.shift();
    }
    const ang = Math.random() * Math.PI * 2;
    const hex =
      type === 'chest' ? 0xffe600 : type === 'hp' ? 0x10ffb0 : type === 'od' ? 0xff9e00 : 0x00f5ff;
    this.pickups.push({
      type,
      value,
      hex,
      x,
      z,
      vx: Math.cos(ang) * 3.2,
      vz: Math.sin(ang) * 3.2,
      life: type === 'chest' ? 45 : 24,
      phase: Math.random() * Math.PI * 2,
    });
  }

  spawnEnemyProjectile({ x, z, vx, vz, damage, color = 0xffae00, radius = 0.42 }) {
    const group = new THREE.Group();
    const orbBody = new THREE.Group();
    const scale = radius / 0.42;

    const core = new THREE.Mesh(this.geoEnemyCore, this.matEnemyCore);
    const shellMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shell = new THREE.Mesh(this.geoEnemyShell, shellMat);
    const ring = new THREE.Mesh(this.geoEnemyRing, this.matEnemyRing);
    orbBody.add(core, shell, ring);
    orbBody.scale.setScalar(scale);

    const groundMarker = new THREE.Mesh(this.geoEnemyGround, this.matEnemyGround);
    groundMarker.position.y = -1.16;
    groundMarker.scale.setScalar(scale);

    group.add(orbBody, groundMarker);
    group.position.set(x, 1.25, z);
    this.scene.add(group);

    this.projectiles.push({
      team: 'enemy',
      kind: 'orb',
      mesh: group,
      orbBody,
      shell,
      ring,
      groundMarker,
      ownedMat: shellMat,
      x,
      y: 1.25,
      z,
      vx,
      vz,
      damage,
      radius,
      life: 5.6,
      pierce: 0,
      hitIds: new Set(),
      phase: Math.random() * Math.PI * 2,
    });
  }

  damageEnemy(enemy, amount, knockX, knockZ, knockForce, source, hooks) {
    if (!enemy.alive) return false;
    const dmg = Math.max(1, Math.round(amount));
    enemy.hp -= dmg;
    enemy.hitFlash = 0.08;

    const resist = enemy.isBoss ? 0.12 : enemy.type === 'heavy' ? 0.38 : 1.0;
    enemy.kx += knockX * knockForce * resist;
    enemy.kz += knockZ * knockForce * resist;

    if (hooks.onDamagePopup) {
      hooks.onDamagePopup(
        enemy.x,
        enemy.height + 0.35,
        enemy.z,
        `${dmg}`,
        source === 'katana'
          ? '#00f5ff'
          : source === 'deflect'
            ? '#ffd166'
            : source === 'skill'
              ? '#c084fc'
              : '#ff6fa8'
      );
    }

    const sparkCol = source === 'katana' ? 'cyan' : source === 'deflect' ? 'gold' : 'crimson';
    this.spawnParticles(enemy.x, enemy.height * 0.6, enemy.z, source === 'katana' ? 6 : 3, sparkCol, 8, 0.28);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.audio.playEnemyDeath(enemy.isBoss || enemy.isElite);
      this.spawnParticles(
        enemy.x,
        enemy.height * 0.55,
        enemy.z,
        enemy.isBoss ? 28 : enemy.isElite ? 14 : 9,
        enemy.type === 'heavy' ? 'orange' : enemy.type === 'ranged' ? 'violet' : 'crimson',
        enemy.isBoss ? 14 : 10,
        0.5
      );
      this.slashEffects.spawnShockRing(
        enemy.x,
        enemy.z,
        enemy.isBoss ? 6.5 : enemy.isElite ? 3.0 : 1.8,
        enemy.color,
        0.3
      );

      // XP shards + Tech Chest drops ONLY from Bosses (guaranteed) or rare 6% Heavy/Elite drop!
      const shardCount = enemy.isBoss ? 6 : enemy.isElite ? 2 : 1;
      const xpPerShard = Math.max(4, Math.round(enemy.xp / shardCount));
      for (let i = 0; i < shardCount; i++) {
        this.spawnPickup(enemy.x, enemy.z, 'xp', xpPerShard);
      }
      if (enemy.isBoss || (enemy.type === 'heavy' && Math.random() < 0.06)) {
        this.spawnPickup(enemy.x, enemy.z, 'chest', 1);
      }
      if (enemy.isBoss || Math.random() < (enemy.isElite ? 0.3 : 0.06)) {
        this.spawnPickup(enemy.x, enemy.z, 'hp', enemy.isBoss ? 35 : 16);
      }
      if (Math.random() < (enemy.isElite ? 0.3 : 0.07)) {
        this.spawnPickup(enemy.x, enemy.z, 'od', 16);
      }

      if (hooks.onEnemyKilled) hooks.onEnemyKilled(enemy, source);
      return true;
    }
    return false;
  }

  performKatanaHitCheck(player, attack, enemies, world, hooks) {
    const move = attack.move;
    const od = player.isOverdriveActive();
    const reach = move.range * player.katanaRangeMult * player.aoeMult * (od ? 1.2 : 1.0);
    const damage = player.katanaDamage * player.globalDmgMult * move.damageMult * (od ? 1.3 : 1.0);

    let hitAny = false;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || attack.hitSet.has(e.id)) continue;

      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + e.radius) continue;

      const angToEnemy = Math.atan2(dx, dz);
      const diff = Math.abs(normalizeAngle(angToEnemy - attack.aimYaw));
      if (diff <= move.arcHalf || dist < 1.35) {
        attack.hitSet.add(e.id);
        hitAny = true;
        const nx = dist > 0.001 ? dx / dist : Math.sin(attack.aimYaw);
        const nz = dist > 0.001 ? dz / dist : Math.cos(attack.aimYaw);

        const killed = this.damageEnemy(e, damage, nx, nz, move.knockback, 'katana', hooks);
        player.addOverdrive(killed ? 6.5 : 2.8);
        if (killed && player.katanaLifesteal > 0) player.heal(player.katanaLifesteal);
      }
    }

    // DEFLECT enemy hazard orbs!
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.team !== 'enemy') continue;
      const dx = p.x - player.x;
      const dz = p.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + p.radius + 0.65) continue;

      const angToProj = Math.atan2(dx, dz);
      const diff = Math.abs(normalizeAngle(angToProj - attack.aimYaw));
      if (diff <= move.arcHalf + 0.25 || dist < 1.8) {
        p.team = 'player';
        p.kind = 'deflected';
        p.damage = Math.max(50, (p.damage * player.deflectBonusMult + player.katanaDamage) * player.globalDmgMult);
        p.life = 2.6;
        p.pierce = 1;
        if (p.shell) p.shell.material = this.matDeflectedShell;
        if (p.ring) p.ring.material = this.matDeflectedRing;
        if (p.groundMarker) p.groundMarker.material = this.matDeflectedRing;

        let dirX = Math.sin(attack.aimYaw);
        let dirZ = Math.cos(attack.aimYaw);
        let bestD = 22;
        for (const e of enemies) {
          if (!e.alive) continue;
          const ed = Math.hypot(e.x - p.x, e.z - p.z);
          if (ed < bestD) {
            bestD = ed;
            dirX = (e.x - p.x) / (ed || 1);
            dirZ = (e.z - p.z) / (ed || 1);
          }
        }
        p.vx = dirX * 28;
        p.vz = dirZ * 28;

        this.audio.playDeflect();
        this.spawnParticles(p.x, 1.25, p.z, 10, 'gold', 11, 0.32);
        this.slashEffects.spawnShockRing(p.x, p.z, 2.2, 0xffd166, 0.24);
        player.addOverdrive(10);
        if (hooks.onCallout) hooks.onCallout(p.x, 2.1, p.z, 'DEFLECT!', '#ffd166');
        if (hooks.onHitImpact) hooks.onHitImpact(0.04, 0.25);
      }
    }

    for (let i = 0; i < world.destructibles.length; i++) {
      const c = world.destructibles[i];
      if (!c.alive) continue;
      if (Math.hypot(c.x - player.x, c.z - player.z) <= reach + c.radius) {
        this._destroyCrate(c);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.audio.playKatanaHit(move.groundSlam || attack.isIai);
      if (hooks.onHitImpact) {
        hooks.onHitImpact(move.hitStop, move.groundSlam || attack.isIai ? 0.34 : 0.14);
      }
    }
  }

  _destroyCrate(crate) {
    crate.alive = false;
    crate.mesh.visible = false;
    this.audio.playEnemyDeath(false);
    this.spawnParticles(crate.x, 0.8, crate.z, 14, 'gold', 9, 0.45);
    this.slashEffects.spawnShockRing(crate.x, crate.z, 2.4, 0xffb703, 0.26);
    this.spawnPickup(crate.x, crate.z, 'hp', 20);
    this.spawnPickup(crate.x, crate.z, 'od', 16);
    this.spawnPickup(crate.x, crate.z, 'xp', 6);
  }

  handleCrescentWaveTick(wave, enemies, world, hooks, player) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || wave.hitIds.has(e.id)) continue;
      if (Math.hypot(e.x - wave.x, e.z - wave.z) < wave.radius + e.radius) {
        wave.hitIds.add(e.id);
        const spd = Math.hypot(wave.vx, wave.vz) || 1;
        const killed = this.damageEnemy(e, wave.damage, wave.vx / spd, wave.vz / spd, 7.5, 'katana', hooks);
        if (killed && player && player.katanaLifesteal > 0) player.heal(player.katanaLifesteal);
      }
    }
    for (let i = 0; i < world.destructibles.length; i++) {
      const c = world.destructibles[i];
      if (!c.alive) continue;
      if (Math.hypot(c.x - wave.x, c.z - wave.z) < wave.radius + c.radius) {
        this._destroyCrate(c);
      }
    }
  }

  // =========================================================================
  // SHOULDER TURRETS + ALL MODULAR ACTIVE WEAPON MODULES & EVOLUTIONS!
  // =========================================================================
  updateShoulderTurrets(dt, time, player, enemies, hooks) {
    const od = player.isOverdriveActive();
    const fireInterval = (player.turretFireInterval * player.cooldownMult) / (od ? 1.7 : 1.0);
    const range = player.turretRange;
    const rangeSq = range * range;

    const candidates = [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      const dSq = (e.x - player.x) ** 2 + (e.z - player.z) ** 2;
      if (dSq <= rangeSq) candidates.push({ enemy: e, distSq: dSq });
    }
    candidates.sort((a, b) => a.distSq - b.distSq);

    const usedIds = new Set();
    for (let ti = 0; ti < player.turrets.length; ti++) {
      const turret = player.turrets[ti];
      turret.cooldown = Math.max(0, turret.cooldown - dt);

      let picked = null;
      if (candidates.length > 0) {
        if (ti === 0) {
          picked = candidates[0].enemy;
        } else {
          const alt = candidates.find(
            (c) => !usedIds.has(c.enemy.id) && (c.enemy.type === 'ranged' || c.enemy.isElite)
          );
          const second = candidates.find((c) => !usedIds.has(c.enemy.id));
          picked = (alt || second || candidates[0]).enemy;
        }
      }

      turret.target = picked;
      if (picked) {
        usedIds.add(picked.id);
        this._tmpVec.set(picked.x, picked.height * 0.58, picked.z);
        player.aimTurretAt(turret, this._tmpVec, dt);

        if (turret.cooldown <= 0) {
          turret.cooldown = fireInterval;
          turret.recoil = 1.0;
          turret.flashTimer = 0.055;
          this._fireTurretShot(player, turret, picked, enemies, hooks);
        }
      } else {
        player.aimTurretAt(turret, null, dt);
      }
    }

    // Dash Thunderstep passive (Thruster Boots!)
    if (player.dashShockTrail > 0 && player.isDashing()) {
      this.dashShockCooldown -= dt;
      if (this.dashShockCooldown <= 0) {
        this.dashShockCooldown = 0.06;
        for (const e of enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - player.x, e.z - player.z);
          if (d < 4.6 * player.aoeMult) {
            this.spawnLightning(player.x, 1.2, player.z, e.x, e.height * 0.6, e.z, 0x38f6ff);
            this.damageEnemy(
              e,
              player.katanaDamage * player.globalDmgMult * (0.45 + player.dashShockTrail * 0.2),
              (e.x - player.x) / (d || 1),
              (e.z - player.z) / (d || 1),
              4.0,
              'skill',
              hooks
            );
          }
        }
      }
    }

    // Update all modular weapons (Orbital Shuriken, Thunder Coil, Cyber-Drones / Destroyer, Void Singularity!)
    this._updateOrbitalShurikens(dt, player, enemies, hooks);
    this._updateThunderCoil(dt, player, enemies, hooks);
    this._updateCyberDrones(dt, time, player, enemies, hooks);
    this._updateVoidSingularity(dt, time, player, enemies, hooks);
  }

  _updateOrbitalShurikens(dt, player, enemies, hooks) {
    const lv = player.weapons.guardian || 0;
    const evo = player.evolutions.has('guardian');
    if (lv <= 0) {
      for (const om of this.orbitalMeshes) om.mesh.visible = false;
      return;
    }

    const bladeCount = evo ? 6 : Math.min(5, lv + 1);
    const orbitR = (evo ? 3.85 : 2.9 + lv * 0.16) * player.aoeMult;
    const speed = (evo ? 5.6 : 3.2 + lv * 0.35) / Math.max(0.55, player.cooldownMult);
    const dmg = (18 + lv * 8) * (evo ? 1.55 : 1.0) * player.globalDmgMult;
    this.orbitalAngle += dt * speed;

    for (let i = 0; i < this.orbitalMeshes.length; i++) {
      const om = this.orbitalMeshes[i];
      if (i >= bladeCount) {
        om.mesh.visible = false;
        continue;
      }
      om.mesh.visible = true;
      om.mesh.material = evo ? this.matOrbitalEvo : this.matOrbitalCyan;
      const a = this.orbitalAngle + (i / bladeCount) * Math.PI * 2;
      om.x = player.x + Math.cos(a) * orbitR;
      om.z = player.z + Math.sin(a) * orbitR;
      om.mesh.position.set(om.x, 1.15, om.z);
      om.mesh.rotation.y = -a * 3;
      const s = (evo ? 1.45 : 1.1) * Math.min(1.5, player.aoeMult);
      om.mesh.scale.set(s, 0.28, s);

      // Decay per-enemy hit cooldowns cleanly
      for (const [eid, cd] of om.hitCooldowns.entries()) {
        if (cd - dt <= 0) om.hitCooldowns.delete(eid);
        else om.hitCooldowns.set(eid, cd - dt);
      }

      // Slice enemies!
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j];
        if (!e.alive || om.hitCooldowns.has(e.id)) continue;
        const dx = e.x - om.x;
        const dz = e.z - om.z;
        const hitR = e.radius + 0.72 * player.aoeMult;
        if (dx * dx + dz * dz <= hitR * hitR) {
          om.hitCooldowns.set(e.id, evo ? 0.24 : 0.38);
          const d = Math.hypot(e.x - player.x, e.z - player.z) || 1;
          this.damageEnemy(e, dmg, (e.x - player.x) / d, (e.z - player.z) / d, evo ? 9.5 : 6.0, 'skill', hooks);
        }
      }

      // Erase incoming enemy hazard orbs on contact (Survivor.io Defender signature perk!)
      for (let pIdx = this.projectiles.length - 1; pIdx >= 0; pIdx--) {
        const p = this.projectiles[pIdx];
        if (p.team !== 'enemy') continue;
        if (Math.hypot(p.x - om.x, p.z - om.z) < p.radius + 0.78 * player.aoeMult) {
          this.spawnParticles(p.x, 1.2, p.z, 5, 'cyan', 6, 0.22);
          this.scene.remove(p.mesh);
          if (p.ownedMat) p.ownedMat.dispose();
          this.projectiles.splice(pIdx, 1);
        }
      }
    }
  }

  _updateThunderCoil(dt, player, enemies, hooks) {
    const lv = player.weapons.lightning || 0;
    const evo = player.evolutions.has('lightning');
    if (lv <= 0 || enemies.length === 0) return;

    this.lightningTimer -= dt;
    if (this.lightningTimer > 0) return;

    const baseInterval = evo ? 0.65 : Math.max(0.95, 2.2 - lv * 0.28);
    this.lightningTimer = baseInterval * player.cooldownMult;

    const strikes = evo ? 4 : lv;
    const dmg = (36 + lv * 14) * (evo ? 1.55 : 1.0) * player.globalDmgMult;
    const aoeR = (evo ? 3.4 : 2.3) * player.aoeMult;

    const inRange = enemies.filter((e) => e.alive && Math.hypot(e.x - player.x, e.z - player.z) < 18);
    if (inRange.length === 0) return;

    this.audio.playTurretShot(true);
    for (let s = 0; s < strikes; s++) {
      const target = inRange[Math.floor(Math.random() * inRange.length)];
      if (!target || !target.alive) continue;
      // Vertical sky-bolt!
      this.spawnLightning(target.x, 15, target.z, target.x, 0.6, target.z, evo ? 0xffd166 : 0xc084fc);
      this.slashEffects.spawnShockRing(target.x, target.z, aoeR, evo ? 0xffd166 : 0xc084fc, 0.28);
      for (const e of enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - target.x, e.z - target.z) <= aoeR + e.radius) {
          this.damageEnemy(e, dmg, 0, 0, 3.0, 'skill', hooks);
        }
      }
      if (lv >= 3 || evo) {
        this._triggerChainLightning(target, dmg * 0.6, evo ? 3 : 2, enemies, hooks);
      }
    }
  }

  _updateCyberDrones(dt, time, player, enemies, hooks) {
    const hasDestroyer = player.evolutions.has('destroyer');
    const lvA = player.weapons.drone_a || 0;
    const lvB = player.weapons.drone_b || 0;

    // Position floating pixel drones gracefully around the samurai's flanks
    const cos = Math.cos(player.facingYaw);
    const sin = Math.sin(player.facingYaw);
    const bob = Math.sin(time * 4.5) * 0.22;

    if (hasDestroyer) {
      this.droneAMesh.visible = false;
      this.droneBMesh.visible = false;
      this.destroyerMesh.visible = true;
      const dx = player.x - sin * 1.45;
      const dz = player.z - cos * 1.45;
      this.destroyerMesh.position.set(dx, 2.85 + bob, dz);
      this.destroyerMesh.rotation.y = player.facingYaw + Math.sin(time * 2) * 0.25;

      // OMEGA WING: Relentless homing missile salvos + piercing crimson-gold lasers!
      this.droneATimer -= dt;
      if (this.droneATimer <= 0 && enemies.length > 0) {
        this.droneATimer = 0.72 * player.cooldownMult;
        const near = enemies
          .filter((e) => e.alive && Math.hypot(e.x - player.x, e.z - player.z) < 20)
          .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
        if (near.length > 0) {
          for (let m = 0; m < 4; m++) {
            this._spawnMissile(dx, 2.8, dz, near[m % near.length], 48 * player.globalDmgMult, player.aoeMult, m);
          }
          // Twin crimson-gold lasers from Omega Wing!
          const tgt = near[0];
          this.spawnBeam([new THREE.Vector3(dx, 2.8, dz), new THREE.Vector3(tgt.x, tgt.height * 0.6, tgt.z)], 0xff2e63, 0.14);
          this.damageEnemy(tgt, 42 * player.globalDmgMult, 0, 0, 3.0, 'skill', hooks);
          this.audio.playMissileLaunch();
        }
      }
      return;
    }

    this.destroyerMesh.visible = false;

    // SEEKER POD-A (Left flank homing missile drone)
    if (lvA > 0) {
      this.droneAMesh.visible = true;
      const ax = player.x - cos * 1.65;
      const az = player.z + sin * 1.65;
      this.droneAMesh.position.set(ax, 2.35 + bob, az);
      this.droneAMesh.rotation.y = time * 2.2;

      this.droneATimer -= dt;
      if (this.droneATimer <= 0 && enemies.length > 0) {
        this.droneATimer = Math.max(0.85, 2.1 - lvA * 0.25) * player.cooldownMult;
        const near = enemies.filter((e) => e.alive && Math.hypot(e.x - player.x, e.z - player.z) < 17);
        if (near.length > 0) {
          const dmg = (26 + lvA * 10) * player.globalDmgMult;
          for (let m = 0; m < lvA; m++) {
            this._spawnMissile(ax, 2.35, az, near[m % near.length], dmg, player.aoeMult, m);
          }
          this.audio.playMissileLaunch();
        }
      }
    } else {
      this.droneAMesh.visible = false;
    }

    // VENOM POD-B (Right flank cryo-acid burst drone)
    if (lvB > 0) {
      this.droneBMesh.visible = true;
      const bx = player.x + cos * 1.65;
      const bz = player.z - sin * 1.65;
      this.droneBMesh.position.set(bx, 2.35 - bob, bz);
      this.droneBMesh.rotation.y = -time * 2.2;

      this.droneBTimer -= dt;
      if (this.droneBTimer <= 0 && enemies.length > 0) {
        this.droneBTimer = Math.max(0.55, 1.35 - lvB * 0.16) * player.cooldownMult;
        let closest = null;
        let bestD = 15;
        for (const e of enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - bx, e.z - bz);
          if (d < bestD) {
            bestD = d;
            closest = e;
          }
        }
        if (closest) {
          const baseAng = Math.atan2(closest.x - bx, closest.z - bz);
          const count = lvB;
          const dmg = (18 + lvB * 7) * player.globalDmgMult;
          for (let s = 0; s < count; s++) {
            const offset = count === 1 ? 0 : (s / (count - 1) - 0.5) * 0.42;
            const a = baseAng + offset;
            const mesh = new THREE.Mesh(this.geoBolt, this.matVenomBolt);
            mesh.position.set(bx, 2.1, bz);
            mesh.rotation.y = a;
            this.scene.add(mesh);
            this.projectiles.push({
              team: 'player',
              kind: 'bolt',
              mesh,
              x: bx,
              y: 2.1,
              z: bz,
              vx: Math.sin(a) * 24,
              vz: Math.cos(a) * 24,
              damage: dmg,
              cryo: true,
              radius: 0.34,
              life: 0.72,
              pierce: lvB >= 2 ? 1 : 0,
              hitIds: new Set(),
            });
          }
          this.audio.playTurretShot(false);
        }
      }
    } else {
      this.droneBMesh.visible = false;
    }
  }

  _spawnMissile(x, y, z, target, damage, aoeMult, idx) {
    const spreadAng = Math.atan2(target.x - x, target.z - z) + (idx % 2 === 0 ? -0.45 : 0.45);
    const mesh = new THREE.Mesh(this.geoMissile, this.matMissile);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    this.projectiles.push({
      team: 'player',
      kind: 'missile',
      mesh,
      x,
      y,
      z,
      vx: Math.sin(spreadAng) * 14,
      vz: Math.cos(spreadAng) * 14,
      speed: 21,
      target,
      damage,
      aoeMult,
      radius: 0.45,
      life: 2.4,
      pierce: 0,
      hitIds: new Set(),
    });
  }

  _updateVoidSingularity(dt, time, player, enemies, hooks) {
    const lv = player.weapons.void_pulse || 0;
    const evo = player.evolutions.has('void_pulse');

    if (lv > 0 && enemies.length > 0) {
      this.voidTimer -= dt;
      if (this.voidTimer <= 0) {
        this.voidTimer = (evo ? 2.6 : Math.max(2.6, 4.4 - lv * 0.4)) * player.cooldownMult;
        const targets = enemies.filter((e) => e.alive && Math.hypot(e.x - player.x, e.z - player.z) < 16);
        const spawns = evo ? 2 : 1;
        for (let s = 0; s < spawns && targets.length > 0; s++) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          const group = new THREE.Group();
          const core = new THREE.Mesh(
            this.geoVoidCore,
            new THREE.MeshBasicMaterial({ color: evo ? 0xffd166 : 0x1e0536 })
          );
          core.position.y = 0.85;
          const ringMat = new THREE.MeshBasicMaterial({
            color: evo ? 0xff2e63 : 0xa855f7,
            transparent: true,
            opacity: 0.82,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const ring = new THREE.Mesh(this.geoVoidRing, ringMat);
          ring.position.y = 0.1;
          group.add(core, ring);
          group.position.set(t.x, 0, t.z);
          this.scene.add(group);

          const radius = (evo ? 5.2 : 3.2 + lv * 0.4) * player.aoeMult;
          ring.scale.setScalar(radius);

          this.voidZones.push({
            group,
            core,
            ringMat,
            x: t.x,
            z: t.z,
            radius,
            evo,
            life: evo ? 2.4 : 1.9,
            tickTimer: 0.25,
            tickDmg: (14 + lv * 6) * (evo ? 1.5 : 1.0) * player.globalDmgMult,
            blastDmg: (55 + lv * 18) * (evo ? 1.7 : 1.0) * player.globalDmgMult,
          });
        }
      }
    }

    for (let i = this.voidZones.length - 1; i >= 0; i--) {
      const vz = this.voidZones[i];
      vz.life -= dt;
      vz.tickTimer -= dt;
      vz.core.rotation.y = time * 6;
      vz.core.rotation.x = time * 4;

      // Pull enemies inward toward singularity center!
      for (const e of enemies) {
        if (!e.alive || e.isBoss) continue;
        const dx = vz.x - e.x;
        const dz = vz.z - e.z;
        const d = Math.hypot(dx, dz);
        if (d < vz.radius * 1.15 && d > 0.4) {
          const pull = (vz.evo ? 8.5 : 5.8) * dt;
          e.x += (dx / d) * pull;
          e.z += (dz / d) * pull;
        }
      }

      if (vz.tickTimer <= 0) {
        vz.tickTimer = 0.35;
        for (const e of enemies) {
          if (!e.alive) continue;
          if (Math.hypot(e.x - vz.x, e.z - vz.z) <= vz.radius + e.radius) {
            this.damageEnemy(e, vz.tickDmg, 0, 0, 0.5, 'skill', hooks);
          }
        }
      }

      if (vz.life <= 0) {
        // Supernova Implosion Blast!
        this.audio.playEnemyDeath(true);
        this.slashEffects.spawnShockRing(vz.x, vz.z, vz.radius * 1.15, vz.evo ? 0xffd166 : 0xa855f7, 0.36);
        this.spawnParticles(vz.x, 1.0, vz.z, 16, vz.evo ? 'gold' : 'violet', 12, 0.44);
        for (const e of enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - vz.x, e.z - vz.z);
          if (d <= vz.radius + e.radius) {
            this.damageEnemy(e, vz.blastDmg, (e.x - vz.x) / (d || 1), (e.z - vz.z) / (d || 1), 8.0, 'skill', hooks);
          }
        }
        this.scene.remove(vz.group);
        vz.ringMat.dispose();
        vz.core.material.dispose();
        this.voidZones.splice(i, 1);
      }
    }
  }

  _fireTurretShot(player, turret, target, enemies, hooks) {
    const muzzle = player.getMuzzleWorldPosition(turret);
    const dx = target.x - muzzle.x;
    const dz = target.z - muzzle.z;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;

    const dmg = player.turretDamage * player.globalDmgMult * (player.isOverdriveActive() ? 1.25 : 1.0);

    if (player.turretPiercing) {
      const beamLen = player.turretRange + 2.5;
      const endX = muzzle.x + nx * beamLen;
      const endZ = muzzle.z + nz * beamLen;
      this.spawnBeam(
        [new THREE.Vector3(muzzle.x, muzzle.y, muzzle.z), new THREE.Vector3(endX, 1.15, endZ)],
        player.turretEvolved || player.isOverdriveActive() ? 0xffd166 : 0x38f6ff,
        0.11
      );
      this.audio.playTurretShot(true);

      for (const e of enemies) {
        if (!e.alive) continue;
        const ex = e.x - muzzle.x;
        const ez = e.z - muzzle.z;
        const proj = ex * nx + ez * nz;
        if (proj < 0 || proj > beamLen) continue;
        const perpSq = (ex - nx * proj) ** 2 + (ez - nz * proj) ** 2;
        if (perpSq <= (e.radius + 0.45) ** 2) {
          if (player.turretCryoSlow) e.slowTimer = Math.max(e.slowTimer, 2.0);
          this.damageEnemy(e, dmg, nx, nz, 3.2, 'turret', hooks);
          if (player.turretEvolved) {
            // HYPERION GATLING RAIL explosive spark splash!
            this.slashEffects.spawnShockRing(e.x, e.z, 2.0, 0xffd166, 0.2);
          }
        }
      }
      return;
    }

    const mat = player.turretCryoSlow ? this.matCryoBolt : this.matPlayerBolt;
    const mesh = new THREE.Mesh(this.geoBolt, mat);
    mesh.position.copy(muzzle);
    mesh.rotation.y = Math.atan2(nx, nz);
    this.scene.add(mesh);

    const spd = 34;
    this.projectiles.push({
      team: 'player',
      kind: 'bolt',
      mesh,
      x: muzzle.x,
      y: muzzle.y,
      z: muzzle.z,
      vx: nx * spd,
      vz: nz * spd,
      damage: dmg,
      cryo: player.turretCryoSlow,
      radius: 0.3,
      life: (player.turretRange + 3.5) / spd,
      pierce: 0,
      hitIds: new Set(),
    });
    this.audio.playTurretShot(false);
  }

  _triggerChainLightning(originEnemy, dmg, jumps, enemies, hooks) {
    let curr = originEnemy;
    const hit = new Set([originEnemy.id]);
    for (let j = 0; j < jumps; j++) {
      let best = null;
      let bestDist = 7.5;
      for (const e of enemies) {
        if (!e.alive || hit.has(e.id)) continue;
        const d = Math.hypot(e.x - curr.x, e.z - curr.z);
        if (d < bestDist) {
          bestDist = d;
          best = e;
        }
      }
      if (!best) break;
      hit.add(best.id);
      this.spawnLightning(curr.x, curr.height * 0.6, curr.z, best.x, best.height * 0.6, best.z, 0xc084fc);
      this.damageEnemy(best, dmg, 0, 0, 1.5, 'skill', hooks);
      curr = best;
    }
  }

  update(dt, time, player, enemies, world, hooks) {
    // 1. Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      if (p.kind === 'missile') {
        if (!p.target || !p.target.alive) {
          let best = null;
          let bestD = 20;
          for (const e of enemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.x - p.x, e.z - p.z);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          p.target = best;
        }
        if (p.target) {
          const dx = p.target.x - p.x;
          const dz = p.target.z - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.vx += ((dx / d) * p.speed - p.vx) * Math.min(1, dt * 8.5);
          p.vz += ((dz / d) * p.speed - p.vz) * Math.min(1, dt * 8.5);
        }
        p.mesh.rotation.y = Math.atan2(p.vx, p.vz);
        if (Math.random() < 0.35) this.spawnParticles(p.x, p.y, p.z, 1, 'gold', 2.0, 0.14);
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += (1.18 - p.y) * Math.min(1, dt * 5);
      p.mesh.position.set(p.x, p.y, p.z);

      if (p.orbBody) {
        p.orbBody.rotation.y += dt * 7.5;
        p.orbBody.rotation.x += dt * 4.5;
        const pulse = 1.0 + Math.sin(time * 18.0 + (p.phase || 0)) * 0.14;
        p.orbBody.scale.setScalar((p.radius / 0.42) * pulse);
        if (p.groundMarker) p.groundMarker.position.y = 0.08 - p.y;
        if (p.team === 'enemy' && Math.random() < 0.22) {
          this.spawnParticles(p.x, p.y, p.z, 1, 'gold', 1.8, 0.14);
        }
      }

      let dead = p.life <= 0;
      if (!dead && world.hitsCollider(p.x, p.z, p.radius * 0.6)) {
        dead = true;
        this.spawnParticles(p.x, p.y, p.z, 3, p.team === 'enemy' ? 'gold' : 'cyan', 5, 0.18);
      }

      if (!dead && p.team === 'player') {
        for (let j = 0; j < enemies.length; j++) {
          const e = enemies[j];
          if (!e.alive || p.hitIds.has(e.id)) continue;
          const dx = e.x - p.x;
          const dz = e.z - p.z;
          const rSum = e.radius + p.radius;
          if (dx * dx + dz * dz <= rSum * rSum) {
            p.hitIds.add(e.id);
            const spd = Math.hypot(p.vx, p.vz) || 1;
            if (p.kind === 'missile') {
              const blastR = 3.5 * (p.aoeMult || 1.0);
              this.audio.playEnemyDeath(false);
              this.spawnParticles(p.x, 1.1, p.z, 11, 'orange', 11, 0.35);
              this.slashEffects.spawnShockRing(p.x, p.z, blastR, 0xffbe0b, 0.28);
              for (const ae of enemies) {
                if (!ae.alive) continue;
                const ad = Math.hypot(ae.x - p.x, ae.z - p.z);
                if (ad < blastR + ae.radius) {
                  this.damageEnemy(
                    ae,
                    p.damage,
                    (ae.x - p.x) / (ad || 1),
                    (ae.z - p.z) / (ad || 1),
                    8.5,
                    'skill',
                    hooks
                  );
                }
              }
              dead = true;
              break;
            } else {
              if (p.cryo) e.slowTimer = Math.max(e.slowTimer, 2.2);
              this.damageEnemy(
                e,
                p.damage,
                p.vx / spd,
                p.vz / spd,
                p.kind === 'deflected' ? 9.0 : 2.8,
                p.kind === 'deflected' ? 'deflect' : 'turret',
                hooks
              );
              if (p.pierce > 0) p.pierce--;
              else {
                dead = true;
                break;
              }
            }
          }
        }
      } else if (!dead && p.team === 'enemy') {
        const dx = player.x - p.x;
        const dz = player.z - p.z;
        const rSum = player.radius + p.radius;
        if (dx * dx + dz * dz <= rSum * rSum) {
          dead = true;
          hooks.onPlayerHit(p.damage, p.x, p.z);
          this.spawnParticles(p.x, 1.2, p.z, 6, 'gold', 7, 0.22);
        }
      }

      if (dead) {
        this.scene.remove(p.mesh);
        if (p.ownedMat) p.ownedMat.dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // 2. Update GPU-Instanced Particles (1 draw call!)
    const d = this._dummy;
    const col = this._color;
    let pCount = 0;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 22 * dt;
      pt.x += pt.vx * dt;
      pt.y = Math.max(0.08, pt.y + pt.vy * dt);
      pt.z += pt.vz * dt;
      if (pt.y <= 0.09) {
        pt.vy = Math.abs(pt.vy) * 0.35;
        pt.vx *= 0.72;
        pt.vz *= 0.72;
      }
      pt.rx += 9 * dt;
      pt.ry += 11 * dt;
      d.position.set(pt.x, pt.y, pt.z);
      d.rotation.set(pt.rx, pt.ry, 0);
      d.scale.setScalar(pt.scale * Math.max(0.08, pt.life / pt.maxLife));
      d.updateMatrix();
      this.particleMesh.setMatrixAt(pCount, d.matrix);
      col.setHex(pt.hex);
      this.particleMesh.setColorAt(pCount, col);
      pCount++;
    }
    this.particleMesh.count = pCount;
    if (pCount > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // 3. Update Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.line);
        b.line.geometry.dispose();
        b.line.material.dispose();
        this.beams.splice(i, 1);
      } else {
        b.mat.opacity = b.life / b.maxLife;
      }
    }

    // 4. Update GPU-Instanced Pickups (1 draw call!)
    const pullR = player.pickupRadius;
    let pkCount = 0;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      const dx = player.x - pk.x;
      const dz = player.z - pk.z;
      const dist = Math.hypot(dx, dz) || 0.001;

      if (dist < pullR) {
        const pull = 16 + (1 - dist / pullR) * 26;
        pk.vx += ((dx / dist) * pull - pk.vx) * Math.min(1, dt * 12);
        pk.vz += ((dz / dist) * pull - pk.vz) * Math.min(1, dt * 12);
      } else {
        pk.vx *= Math.pow(0.05, dt);
        pk.vz *= Math.pow(0.05, dt);
      }

      pk.x += pk.vx * dt;
      pk.z += pk.vz * dt;

      if (dist < 1.12) {
        this.pickups.splice(i, 1);
        hooks.onPickup(pk);
        continue;
      }

      const isChest = pk.type === 'chest';
      const sc = isChest ? 1.85 + Math.sin(time * 9) * 0.22 : pk.type === 'xp' ? 0.85 : 1.15;
      d.position.set(pk.x, (isChest ? 0.8 : 0.55) + Math.sin(time * 5 + pk.phase) * 0.16, pk.z);
      d.rotation.set(isChest ? 0.4 : 0, time * 3.5 + pk.phase, 0);
      d.scale.setScalar(sc);
      d.updateMatrix();
      this.pickupMesh.setMatrixAt(pkCount, d.matrix);
      col.setHex(pk.hex);
      this.pickupMesh.setColorAt(pkCount, col);
      pkCount++;
    }
    this.pickupMesh.count = pkCount;
    if (pkCount > 0) {
      this.pickupMesh.instanceMatrix.needsUpdate = true;
      if (this.pickupMesh.instanceColor) this.pickupMesh.instanceColor.needsUpdate = true;
    }
  }
}
