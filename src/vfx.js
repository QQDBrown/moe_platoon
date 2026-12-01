import * as THREE from 'three';
import { createTreadMarkTexture } from './textures.js';

/**
 * Production Zero-Allocation Pooled Anime VFX System!
 * Pre-allocates fixed object pools of low-poly clouds, sparks, shockwave rings, shells & tread marks.
 * ZERO runtime new Mesh(), ZERO runtime shader compilation, ZERO GC stutters during combat!
 */
export class VfxManager {
  constructor(scene) {
    this.scene = scene;

    // Low-poly stylized cel-shaded shapes (20 tris per puff instead of 80!)
    const puffGeo = new THREE.IcosahedronGeometry(0.24, 0);
    const sparkGeo = new THREE.OctahedronGeometry(0.085, 0);
    const ringGeo = new THREE.RingGeometry(0.22, 0.34, 16);
    const shellGeo = new THREE.CapsuleGeometry(0.08, 0.36, 4, 8);
    shellGeo.rotateX(Math.PI * 0.5);
    const tracerGeo = new THREE.ConeGeometry(0.072, 1.3, 6);
    tracerGeo.rotateX(-Math.PI * 0.5);
    tracerGeo.translate(0, 0, -0.75);
    const treadGeo = new THREE.PlaneGeometry(0.48, 0.56);
    treadGeo.rotateX(-Math.PI * 0.5);

    this.treadTex = createTreadMarkTexture();

    // 1. Pre-allocated Puff Pool (130 puffs)
    this.puffPool = [];
    this.puffCursor = 0;
    for (let i = 0; i < 130; i++) {
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
      const mesh = new THREE.Mesh(puffGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.puffPool.push({
        mesh, mat, active: false,
        vel: new THREE.Vector3(), age: 0, life: 0.5,
        startScale: 1, endScale: 2, gravity: 1, drag: 3, rotSpeed: 0,
      });
    }

    // 2. Pre-allocated Spark / Petal Pool (56 sparks)
    this.sparkPool = [];
    this.sparkCursor = 0;
    for (let i = 0; i < 56; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparkPool.push({
        mesh, mat, active: false,
        vel: new THREE.Vector3(), age: 0, life: 0.5,
        startScale: 1, endScale: 0.1, gravity: -12, drag: 1.8, rotSpeed: 8,
      });
    }

    // 3. Pre-allocated Shockwave Ring Pool (24 rings)
    this.ringPool = [];
    this.ringCursor = 0;
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.ringPool.push({ mesh, mat, active: false, age: 0, life: 0.25, startScale: 0.5, endScale: 4 });
    }

    // 4. Pre-allocated Flying Shell Pool (14 shells)
    this.shellPool = [];
    for (let i = 0; i < 14; i++) {
      const group = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff3b8 });
      const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85 });
      const core = new THREE.Mesh(shellGeo, coreMat);
      const tracer = new THREE.Mesh(tracerGeo, tracerMat);
      group.add(core, tracer);
      group.visible = false;
      this.scene.add(group);
      this.shellPool.push({
        group, core, tracer, coreMat, tracerMat, active: false,
        pos: new THREE.Vector3(), prevPos: new THREE.Vector3(), vel: new THREE.Vector3(),
        gravity: 8.8, blastRadius: 4.5, piercing: false, variant: 'normal',
        homingTarget: null, flakRadius: 2.0, trailTimer: 0, age: 0, maxAge: 2.8,
      });
    }

    // 5. Pre-allocated Tread Mark Pool (180 marks)
    this.treadPool = [];
    this.treadCursor = 0;
    for (let i = 0; i < 180; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.treadTex, transparent: true, opacity: 0.58,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      });
      const mesh = new THREE.Mesh(treadGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.treadPool.push({ mesh, mat, active: false, age: 0, life: 12.0 });
    }

    // 6. Pre-allocated Automated Point-Defense Tracer Pool (10 instant beams)
    const beamGeo = new THREE.BoxGeometry(0.055, 0.055, 1.0);
    beamGeo.translate(0, 0, 0.5);
    this.beamPool = [];
    this.beamCursor = 0;
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe478, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.beamPool.push({ mesh, mat, active: false, age: 0, life: 0.085 });
    }

    // Reusable scratch vectors (zero per-frame allocations!)
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._q1 = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();
  }

  _spawnPuff(x, y, z, vx, vy, vz, {
    color = 0xd3cf9d, startScale = 0.5, endScale = 2.0,
    life = 0.55, gravity = 1.2, drag = 3.2, emissive = false,
  } = {}) {
    const p = this.puffPool[this.puffCursor];
    this.puffCursor = (this.puffCursor + 1) % this.puffPool.length;
    p.active = true;
    p.age = 0;
    p.life = life;
    p.startScale = startScale;
    p.endScale = endScale;
    p.gravity = gravity;
    p.drag = drag;
    p.rotSpeed = (Math.random() - 0.5) * 4.5;
    p.vel.set(vx, vy, vz);
    p.mat.color.setHex(color);
    p.mat.emissive.setHex(emissive ? color : 0x000000);
    p.mat.emissiveIntensity = emissive ? 0.85 : 0;
    p.mat.opacity = 0.92;
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    p.mesh.scale.setScalar(startScale);
    p.mesh.visible = true;
  }

  _spawnSpark(x, y, z, vx, vy, vz, { color = 0xffd166, startScale = 1.0, life = 0.5, gravity = -14, drag = 1.6 } = {}) {
    const s = this.sparkPool[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % this.sparkPool.length;
    s.active = true;
    s.age = 0;
    s.life = life;
    s.startScale = startScale;
    s.endScale = 0.1;
    s.gravity = gravity;
    s.drag = drag;
    s.rotSpeed = (Math.random() - 0.5) * 14;
    s.vel.set(vx, vy, vz);
    s.mat.color.setHex(color);
    s.mat.opacity = 1;
    s.mesh.position.set(x, y, z);
    s.mesh.scale.setScalar(startScale);
    s.mesh.visible = true;
  }

  _spawnRing(pos, normalDir, { color = 0xfff5d6, startScale = 0.4, endScale = 3.8, life = 0.24 } = {}) {
    const r = this.ringPool[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.ringPool.length;
    r.active = true;
    r.age = 0;
    r.life = life;
    r.startScale = startScale;
    r.endScale = endScale;
    r.mat.color.setHex(color);
    r.mat.opacity = 0.9;
    r.mesh.position.copy(pos);
    this._v1.copy(pos).add(normalDir);
    r.mesh.lookAt(this._v1);
    r.mesh.scale.setScalar(startScale);
    r.mesh.visible = true;
  }

  spawnAbilityBurst(worldPos, badgeHex = '#ffd24c') {
    const col = new THREE.Color(badgeHex).getHex();
    this._v2.copy(worldPos);
    this._v2.y += 0.2;
    this._spawnRing(this._v2, this._up, { color: col, startScale: 0.5, endScale: 5.2, life: 0.40 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spd = 2.8 + Math.random() * 3.4;
      this._spawnSpark(worldPos.x, worldPos.y, worldPos.z, Math.cos(a) * spd, 2.6 + Math.random() * 3.0, Math.sin(a) * spd, {
        color: i % 2 === 0 ? col : 0xffffff, startScale: 1.25, life: 0.60, gravity: -4.5, drag: 2.2,
      });
    }
  }

  spawnMuzzleBlast(worldPos, forwardDir, variant = 'normal') {
    const fwd = this._v1.copy(forwardDir).normalize();
    const rx = -fwd.z, rz = fwd.x; // perpendicular in XZ!

    const coreCol = variant === 'mega_he' ? 0xffe0ef : variant === 'rail' ? 0xdff8ff : 0xfffbe0;
    const fire1 = variant === 'mega_he' ? 0xff7fa8 : variant === 'rail' ? 0x6ce0ff : 0xffd24c;
    const fire2 = variant === 'mega_he' ? 0xffc46b : variant === 'rail' ? 0xa3baff : 0xff8229;
    const sc = variant === 'mega_he' ? 1.45 : variant === 'rail' ? 1.2 : 1.0;

    this._spawnPuff(worldPos.x, worldPos.y, worldPos.z, fwd.x * 2.5, fwd.y * 2.5, fwd.z * 2.5, {
      color: coreCol, startScale: 1.8 * sc, endScale: 0.25, life: 0.18, gravity: 0, drag: 5, emissive: true,
    });

    for (let i = 0; i < 4; i++) {
      const sp = 5.2 + Math.random() * 4.0;
      this._spawnPuff(
        worldPos.x + fwd.x * 0.24, worldPos.y + fwd.y * 0.24, worldPos.z + fwd.z * 0.24,
        fwd.x * sp + (Math.random() - 0.5) * 2.2, fwd.y * sp + Math.random() * 1.6, fwd.z * sp + (Math.random() - 0.5) * 2.2,
        { color: i % 2 === 0 ? fire1 : fire2, startScale: 1.2 * sc, endScale: 0.2, life: 0.22, gravity: 0.4, drag: 6, emissive: true }
      );
    }

    this._v2.copy(worldPos).addScaledVector(fwd, 0.18);
    this._spawnRing(this._v2, fwd, { color: fire1, startScale: 0.7 * sc, endScale: 4.6 * sc, life: 0.28 });

    // Side-vented muzzle brake smoke clouds
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const sv = side * (3.8 + k * 1.4) * sc;
        this._spawnPuff(
          worldPos.x - fwd.x * 0.15, worldPos.y, worldPos.z - fwd.z * 0.15,
          rx * sv - fwd.x * 0.5, 0.8 + Math.random() * 0.9, rz * sv - fwd.z * 0.5,
          { color: variant === 'rail' ? 0xd9f4ff : k === 0 ? 0xf8f5ef : 0xded9cf, startScale: 0.62 * sc, endScale: (2.2 + k * 0.35) * sc, life: 0.65, gravity: 1.4, drag: 3.6 }
        );
      }
    }
  }

  spawnShell(worldPos, velocity, { variant = 'normal', gravity = 8.8, blastRadius = 4.5, piercing = false, homingTarget = null, flakRadius = 2.0 } = {}) {
    const s = this.shellPool.find((sh) => !sh.active) || this.shellPool[0];
    s.active = true;
    s.age = 0;
    s.trailTimer = 0;
    s.gravity = gravity;
    s.blastRadius = blastRadius;
    s.piercing = piercing;
    s.variant = variant;
    s.homingTarget = homingTarget;
    s.flakRadius = flakRadius;
    s.pos.copy(worldPos);
    s.prevPos.copy(worldPos);
    s.vel.copy(velocity);

    const coreCol = variant === 'mega_he' ? 0xff9ec0 : variant === 'rail' ? 0xb5f5ff : variant === 'seeker' ? 0xffe478 : 0xfff3b8;
    const tracerCol = variant === 'mega_he' ? 0xff5e99 : variant === 'rail' ? 0x4cc9ff : variant === 'seeker' ? 0xff8c2b : 0xffb347;
    s.coreMat.color.setHex(coreCol);
    s.tracerMat.color.setHex(tracerCol);

    if (variant === 'mega_he') {
      s.core.scale.setScalar(1.65); s.tracer.scale.set(1.6, 1.6, 1.5);
    } else if (variant === 'rail') {
      s.core.scale.set(1.15, 1.15, 2.2); s.tracer.scale.set(1.3, 1.3, 3.2);
    } else if (variant === 'seeker') {
      s.core.scale.set(1.25, 1.25, 1.6); s.tracer.scale.set(1.4, 1.4, 2.4);
    } else {
      s.core.scale.setScalar(1); s.tracer.scale.setScalar(1);
    }

    s.group.position.copy(worldPos);
    this._v1.copy(worldPos).add(velocity);
    s.group.lookAt(this._v1);
    s.group.visible = true;
  }

  spawnExplosion(worldPos, { isTarget = false, variant = 'normal', blastScale = 1.0 } = {}) {
    const sc = variant === 'mega_he' ? 2.1 : variant === 'rail' ? 1.25 : blastScale;
    const ringCol = variant === 'mega_he' ? 0xff82b2 : variant === 'rail' ? 0x7ae8ff : isTarget ? 0xffe46b : 0xfff0c2;
    const coreCol = variant === 'mega_he' ? 0xffeef6 : variant === 'rail' ? 0xe5fbff : 0xfff8d6;
    const fire1 = variant === 'mega_he' ? 0xff6e9e : variant === 'rail' ? 0x4ecbff : 0xffb338;
    const fire2 = variant === 'mega_he' ? 0xffb86b : variant === 'rail' ? 0xb3c7ff : 0xff6e2e;

    this._v2.set(worldPos.x, worldPos.y + 0.14, worldPos.z);
    this._spawnRing(this._v2, this._up, { color: ringCol, startScale: 0.65 * sc, endScale: (isTarget ? 6.2 : 5.0) * sc, life: 0.34 });

    this._spawnPuff(worldPos.x, worldPos.y, worldPos.z, 0, 1.6 * sc, 0, {
      color: coreCol, startScale: 1.85 * sc, endScale: 3.0 * sc, life: 0.20, gravity: 0, drag: 5, emissive: true,
    });

    const fireCount = variant === 'mega_he' ? 10 : 6;
    for (let i = 0; i < fireCount; i++) {
      const a = (i / fireCount) * Math.PI * 2 + Math.random() * 0.4;
      const spd = (2.8 + Math.random() * 3.8) * sc;
      this._spawnPuff(worldPos.x, worldPos.y, worldPos.z, Math.cos(a) * spd, (2.2 + Math.random() * 3.4) * sc, Math.sin(a) * spd, {
        color: i % 2 === 0 ? fire1 : fire2, startScale: 1.1 * sc, endScale: 0.2, life: 0.30, gravity: -2.2, drag: 4.2, emissive: true,
      });
    }

    const smokeCount = variant === 'mega_he' ? 10 : 7;
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (1.6 + Math.random() * 4.0) * sc;
      this._spawnPuff(worldPos.x, worldPos.y, worldPos.z, Math.cos(a) * spd, (2.0 + Math.random() * 3.8) * sc, Math.sin(a) * spd, {
        color: variant === 'mega_he' ? 0xffdce8 : variant === 'rail' ? 0xd9f5ff : i < 3 ? 0xd2d6ad : 0xeae7df,
        startScale: 0.72 * sc, endScale: 2.7 * sc, life: 0.65, gravity: 0.9, drag: 3.2,
      });
    }

    const sparkCount = variant === 'mega_he' ? 18 : isTarget ? 10 : 6;
    const palette = variant === 'mega_he'
      ? [0xff7fa8, 0xffb3cc, 0xffe49e, 0xffffff]
      : variant === 'rail'
        ? [0x70e4ff, 0xc2f6ff, 0xffffff, 0x99b3ff]
        : isTarget
          ? [0xff5964, 0xffe047, 0x4cc9f0, 0x7ae582, 0xffffff]
          : [0xffd166, 0x94c95b];

    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (4.5 + Math.random() * 6.2) * Math.min(1.5, sc);
      this._spawnSpark(worldPos.x, worldPos.y, worldPos.z, Math.cos(a) * spd, (4.2 + Math.random() * 4.8) * Math.min(1.4, sc), Math.sin(a) * spd, {
        color: palette[i % palette.length],
        startScale: variant === 'mega_he' ? 1.8 : isTarget ? 1.4 : 1.0,
        life: variant === 'mega_he' ? 0.90 : isTarget ? 0.68 : 0.42,
        gravity: variant === 'mega_he' ? -7.5 : -15.0,
        drag: variant === 'mega_he' ? 2.4 : 1.6,
      });
    }
  }

  spawnTrackDust(worldPos, vel, scale = 0.65, nitro = false) {
    this._spawnPuff(worldPos.x, worldPos.y, worldPos.z, vel.x, vel.y, vel.z, {
      color: nitro ? 0x68ffe0 : 0xd3cf9d,
      startScale: scale * 0.55, endScale: scale * 2.0,
      life: nitro ? 0.34 : 0.50, gravity: 0.9, drag: 3.2, emissive: nitro,
    });
  }

  spawnExhaustPuff(worldPos, vel, nitro = false) {
    this._spawnPuff(worldPos.x, worldPos.y, worldPos.z, vel.x, vel.y, vel.z, {
      color: nitro ? 0x56ffd8 : 0xdedad2,
      startScale: nitro ? 0.40 : 0.26, endScale: nitro ? 0.14 : 1.05,
      life: nitro ? 0.22 : 0.40, gravity: nitro ? 0.4 : 1.8, drag: 3.5, emissive: nitro,
    });
  }

  spawnBurrowEruption(worldPos, { biome = 'woodland', scale = 1.0 } = {}) {
    const dirtMap = {
      snow: [0xdce7f2, 0x8fa3b5, 0x62707d],
      desert: [0xd8b97c, 0xa88148, 0x6b4e2b],
      beachhead: [0xd6c396, 0x99845c, 0x5c503a],
      city: [0x8b8e92, 0x5d6166, 0x3b3e42],
      woodland: [0x6e593d, 0x4f412e, 0x362d20],
    };
    const pal = dirtMap[biome] || dirtMap.woodland;
    this._v2.set(worldPos.x, 0.08, worldPos.z);
    this._spawnRing(this._v2, this._up, { color: pal[1], startScale: 0.35 * scale, endScale: 2.6 * scale, life: 0.38 });

    const puffs = Math.max(3, Math.round(4 * scale));
    for (let i = 0; i < puffs; i++) {
      const a = (i / puffs) * Math.PI * 2 + Math.random() * 0.5;
      const spd = (1.1 + Math.random() * 1.9) * scale;
      this._spawnPuff(worldPos.x, 0.16, worldPos.z, Math.cos(a) * spd, (1.8 + Math.random() * 2.2) * scale, Math.sin(a) * spd, {
        color: pal[i % pal.length],
        startScale: 0.52 * scale,
        endScale: 1.55 * scale,
        life: 0.52,
        gravity: -4.2,
        drag: 2.4,
      });
    }
    const clods = Math.max(4, Math.round(5 * scale));
    for (let i = 0; i < clods; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (2.0 + Math.random() * 3.4) * scale;
      this._spawnSpark(worldPos.x, 0.15, worldPos.z, Math.cos(a) * spd, (3.2 + Math.random() * 3.6) * scale, Math.sin(a) * spd, {
        color: pal[i % pal.length],
        startScale: 1.15 * Math.min(1.5, scale),
        life: 0.55,
        gravity: -14.5,
        drag: 1.2,
      });
    }
  }

  spawnAutoTracer(fromPos, toPos) {
    const b = this.beamPool[this.beamCursor];
    this.beamCursor = (this.beamCursor + 1) % this.beamPool.length;
    const dist = fromPos.distanceTo(toPos);
    b.active = true;
    b.age = 0;
    b.life = 0.085;
    b.mat.opacity = 0.95;
    b.mesh.position.copy(fromPos);
    b.mesh.lookAt(toPos);
    b.mesh.scale.set(1, 1, Math.max(0.2, dist));
    b.mesh.visible = true;

    // Crisp muzzle flash + target hit spark!
    this._spawnPuff(fromPos.x, fromPos.y, fromPos.z, 0, 0.3, 0, {
      color: 0xfff0a6, startScale: 0.45, endScale: 0.12, life: 0.10, gravity: 0, drag: 5, emissive: true,
    });
    for (let i = 0; i < 3; i++) {
      this._spawnSpark(toPos.x, toPos.y, toPos.z, (Math.random() - 0.5) * 6, 1.8 + Math.random() * 3.2, (Math.random() - 0.5) * 6, {
        color: i === 0 ? 0xffffff : 0xffd24c, startScale: 0.85, life: 0.24, gravity: -12, drag: 2.0,
      });
    }
  }

  spawnTreadMark(pos, normal, yaw) {
    const entry = this.treadPool[this.treadCursor];
    this.treadCursor = (this.treadCursor + 1) % this.treadPool.length;
    entry.active = true;
    entry.age = 0;
    entry.mat.opacity = 0.58;
    entry.mesh.position.copy(pos).addScaledVector(normal, 0.032);
    this._q1.setFromUnitVectors(this._up, normal);
    this._q2.setFromAxisAngle(this._up, yaw);
    entry.mesh.quaternion.copy(this._q1).multiply(this._q2);
    entry.mesh.visible = true;
  }

  update(dt, { getGroundHeight, onShellImpact } = {}) {
    const step = Math.min(dt, 0.05);

    const updateParticles = (pool, isSpark) => {
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.age += step;
        if (p.age >= p.life) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }
        const t = p.age / p.life;
        p.vel.y += p.gravity * step;
        p.vel.multiplyScalar(Math.exp(-p.drag * step));
        p.mesh.position.addScaledVector(p.vel, step);
        p.mesh.rotation.x += p.rotSpeed * step;
        p.mesh.rotation.y += p.rotSpeed * 0.7 * step;
        p.mesh.scale.setScalar(Math.max(0.01, THREE.MathUtils.lerp(p.startScale, p.endScale, 1 - (1 - t) * (1 - t))));
        p.mat.opacity = (1 - t * t) * (isSpark ? 1.0 : 0.90);
      }
    };

    updateParticles(this.puffPool, false);
    updateParticles(this.sparkPool, true);

    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) continue;
      r.age += step;
      if (r.age >= r.life) { r.active = false; r.mesh.visible = false; continue; }
      const t = r.age / r.life;
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, 1 - Math.pow(1 - t, 3)));
      r.mat.opacity = (1 - t) * 0.88;
    }

    for (let i = 0; i < this.shellPool.length; i++) {
      const s = this.shellPool[i];
      if (!s.active) continue;
      s.age += step;
      s.prevPos.copy(s.pos);

      // ONLY Sora's SEEKER SALVO special move equips active mid-air homing guidance!
      if (s.homingTarget && s.homingTarget.alive) {
        const tgtY = s.homingTarget.pos.y + (s.homingTarget.isAirborne ? 0 : s.homingTarget.type === 'hive' ? 1.8 : 0.85);
        this._v1.set(s.homingTarget.pos.x - s.pos.x, tgtY - s.pos.y, s.homingTarget.pos.z - s.pos.z);
        const spd = s.vel.length() || 45;
        this._v1.normalize().multiplyScalar(spd);
        const turnRate = s.homingTarget.isAirborne ? 10.5 : 6.5;
        s.vel.lerp(this._v1, 1 - Math.exp(-turnRate * step));
      } else {
        s.vel.y -= s.gravity * step;
      }

      s.pos.addScaledVector(s.vel, step);
      s.group.position.copy(s.pos);
      this._v1.copy(s.pos).add(s.vel);
      s.group.lookAt(this._v1);

      if (s.variant === 'rail' || s.variant === 'seeker') {
        s.trailTimer -= step;
        if (s.trailTimer <= 0) {
          s.trailTimer = s.variant === 'seeker' ? 0.038 : 0.045;
          if (s.variant === 'seeker') {
            this._spawnPuff(s.pos.x, s.pos.y, s.pos.z, 0, 0.4, 0, {
              color: 0xffd27a, startScale: 0.32, endScale: 0.88, life: 0.28, gravity: 0.2, drag: 3, emissive: true,
            });
          } else {
            this._v1.copy(s.vel).normalize();
            this._spawnRing(s.pos, this._v1, { color: 0x8be9ff, startScale: 0.35, endScale: 1.5, life: 0.22 });
          }
        }
      }

      let destroyShell = false;
      if (onShellImpact) {
        const res = onShellImpact(s.prevPos, s.pos, {
          isGroundBlast: false,
          blastRadius: s.blastRadius,
          piercing: s.piercing,
          variant: s.variant,
          homingTarget: s.homingTarget,
          flakRadius: s.flakRadius,
        });
        if (res && res.hit) {
          this.spawnExplosion(res.point || s.pos, { isTarget: !!res.isTarget, variant: s.variant, blastScale: s.blastRadius / 4.5 });
          if (!res.pierced) destroyShell = true;
        }
      }

      if (!destroyShell && getGroundHeight) {
        const gh = getGroundHeight(s.pos.x, s.pos.z);
        if (s.pos.y <= gh + 0.05) {
          destroyShell = true;
          this._v2.set(s.pos.x, gh + 0.05, s.pos.z);
          this.spawnExplosion(this._v2, { isTarget: false, variant: s.variant, blastScale: s.blastRadius / 4.5 });
          if (onShellImpact) onShellImpact(s.prevPos, this._v2, { isGroundBlast: true, blastRadius: s.blastRadius, piercing: false, variant: s.variant });
        }
      }

      if (destroyShell || s.age >= s.maxAge) {
        s.active = false;
        s.group.visible = false;
      }
    }

    for (let i = 0; i < this.treadPool.length; i++) {
      const m = this.treadPool[i];
      if (!m.active) continue;
      m.age += step;
      if (m.age >= m.life) { m.active = false; m.mesh.visible = false; }
      else if (m.age > m.life * 0.55) {
        m.mat.opacity = 0.58 * (1 - (m.age - m.life * 0.55) / (m.life * 0.45));
      }
    }

    for (let i = 0; i < this.beamPool.length; i++) {
      const b = this.beamPool[i];
      if (!b.active) continue;
      b.age += step;
      if (b.age >= b.life) {
        b.active = false;
        b.mesh.visible = false;
      } else {
        b.mat.opacity = 0.95 * (1 - b.age / b.life);
      }
    }
  }
}
