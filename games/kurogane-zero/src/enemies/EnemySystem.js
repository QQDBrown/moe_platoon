import * as THREE from 'three';
import { REALMS, WAVES_PER_REALM } from '../world/Realms.js';

let NEXT_ENEMY_ID = 1;

const BASE_ROLES = {
  swarmer: { radius: 0.62, height: 1.5, hp: 36, speed: 6.4, damage: 11, xp: 5, score: 100, isElite: false },
  ranged: { radius: 0.65, height: 2.0, hp: 50, speed: 4.5, damage: 14, xp: 9, score: 180, isElite: false },
  dasher: { radius: 0.6, height: 1.75, hp: 64, speed: 7.8, damage: 16, xp: 11, score: 250, isElite: true },
  heavy: { radius: 1.05, height: 2.75, hp: 170, speed: 4.1, damage: 24, xp: 20, score: 420, isElite: true },
  boss: { radius: 1.6, height: 4.1, hp: 920, speed: 4.6, damage: 26, xp: 65, score: 2500, isElite: true, isBoss: true },
};

const FACTION_META = {
  cyber_oni: {
    swarmer: { name: 'ASHIGARU DRONE', color: 0xff2e63 },
    ranged: { name: 'TEPPO SNIPER', color: 0xc084fc },
    dasher: { name: 'KITSUNE STALKER', color: 0xf43f5e },
    heavy: { name: 'ONI JUGGERNAUT', color: 0xff7b00 },
    boss: { name: 'SHOGUN-00 MECH', color: 0xffbe0b },
  },
  dragon_demon: {
    swarmer: { name: 'IMP WYRMLING', color: 0xff5400 },
    ranged: { name: 'FLAME DRAKE', color: 0xffbe0b },
    dasher: { name: 'RYU FIEND', color: 0xff2a00 },
    heavy: { name: 'DEMON DRAGON', color: 0xff9e00 },
    boss: { name: 'KURO-RYU // DRAGON', color: 0xffd166 },
  },
  frost_bug: {
    swarmer: { name: 'FROST SCUTTLER', color: 0x38e8ff },
    ranged: { name: 'CRYO WASP', color: 0x99f6ff },
    dasher: { name: 'ICE MANTIS', color: 0x7dd3fc },
    heavy: { name: 'STAG BEETLE', color: 0x38bdf8 },
    boss: { name: 'SCARAB QUEEN', color: 0x80f0ff },
  },
  bio_jungle: {
    swarmer: { name: 'VINE HOUND', color: 0x10ffb0 },
    ranged: { name: 'CYBER ORCHID', color: 0xd946ef },
    dasher: { name: 'VIPER WRAITH', color: 0xc8ff4d },
    heavy: { name: 'MOSS GOLEM', color: 0x22c55e },
    boss: { name: 'KODAMA PRIME', color: 0x10ffb0 },
  },
};

export class EnemySystem {
  constructor(scene) {
    this.scene = scene;
    this.enemies = [];
    this.wave = 1;
    this.realm = REALMS[0];
    this.waveState = 'idle';
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.waveTotalCount = 0;
    this.waveKilledCount = 0;
    this.activeBoss = null;

    this._initSharedAssets();
    this._initShadowPool();
  }

  _initSharedAssets() {
    this.geos = {
      boxSm: new THREE.BoxGeometry(0.76, 0.88, 0.56),
      boxHead: new THREE.BoxGeometry(0.56, 0.42, 0.52),
      visor: new THREE.BoxGeometry(0.58, 0.14, 0.16),
      blade: new THREE.BoxGeometry(0.12, 0.14, 0.88),
      cylTall: new THREE.CylinderGeometry(0.32, 0.56, 1.45, 6),
      coneHat: new THREE.ConeGeometry(0.78, 0.42, 6),
      boxMed: new THREE.BoxGeometry(0.72, 1.15, 0.52),
      horn: new THREE.ConeGeometry(0.16, 0.65, 4),
      wing: new THREE.BoxGeometry(1.15, 0.12, 0.65),
      wingBig: new THREE.BoxGeometry(2.5, 0.16, 1.35),
      bugShell: new THREE.BoxGeometry(0.92, 0.52, 1.15),
      bugLeg: new THREE.BoxGeometry(0.55, 0.1, 0.12),
      bugThorax: new THREE.BoxGeometry(1.55, 0.95, 1.85),
      pincer: new THREE.ConeGeometry(0.18, 1.15, 4),
      heavyBody: new THREE.BoxGeometry(1.5, 1.65, 1.15),
      heavyHead: new THREE.BoxGeometry(0.85, 0.78, 0.8),
      bossTorso: new THREE.BoxGeometry(2.3, 2.2, 1.65),
      bossShoulder: new THREE.BoxGeometry(0.95, 1.15, 1.3),
      bossHead: new THREE.BoxGeometry(1.15, 0.95, 1.1),
      bossCrest: new THREE.BoxGeometry(0.2, 1.55, 0.16),
      bossCannon: new THREE.BoxGeometry(0.45, 0.45, 1.8),
      octa: new THREE.OctahedronGeometry(0.65, 0),
      ring: new THREE.RingGeometry(0.82, 1.0, 20),
    };
    this.geos.ring.rotateX(-Math.PI / 2);

    // Lightweight MeshLambertMaterial + Basic emissive accents (zero expensive PBR!)
    this.mats = {
      // Cyber-Oni
      oniSteel: new THREE.MeshLambertMaterial({ color: 0x343c5e, emissive: 0x10081c }),
      oniPurple: new THREE.MeshLambertMaterial({ color: 0x422d6b, emissive: 0x1a0a30 }),
      oniHeavy: new THREE.MeshLambertMaterial({ color: 0x632539, emissive: 0x260912 }),
      // Dragon-Demon (Red & Gold!)
      dragonRed: new THREE.MeshLambertMaterial({ color: 0x8f121d, emissive: 0x360509 }),
      dragonDark: new THREE.MeshLambertMaterial({ color: 0x4a0b12, emissive: 0x1c0305 }),
      dragonGold: new THREE.MeshLambertMaterial({ color: 0xdba018, emissive: 0x523100 }),
      // Frost-Bug (Snowy Ice Chitin!)
      bugChitin: new THREE.MeshLambertMaterial({ color: 0x244f78, emissive: 0x0a2138 }),
      bugPale: new THREE.MeshLambertMaterial({ color: 0x68a8cf, emissive: 0x133852 }),
      bugDeep: new THREE.MeshLambertMaterial({ color: 0x173152, emissive: 0x091a30 }),
      // Bio-Jungle (Emerald Overgrowth!)
      bioMoss: new THREE.MeshLambertMaterial({ color: 0x1a4f38, emissive: 0x062417 }),
      bioBark: new THREE.MeshLambertMaterial({ color: 0x294032, emissive: 0x0b1c12 }),
      bioViolet: new THREE.MeshLambertMaterial({ color: 0x4e1e66, emissive: 0x200a2e }),

      // Emissive highlights
      glowRed: new THREE.MeshBasicMaterial({ color: 0xff2e55 }),
      glowViolet: new THREE.MeshBasicMaterial({ color: 0xc084fc }),
      glowOrange: new THREE.MeshBasicMaterial({ color: 0xff7b00 }),
      glowMagenta: new THREE.MeshBasicMaterial({ color: 0xff3b9a }),
      glowGold: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
      glowCyan: new THREE.MeshBasicMaterial({ color: 0x4ef5ff }),
      glowIce: new THREE.MeshBasicMaterial({ color: 0xb8f8ff }),
      glowEmerald: new THREE.MeshBasicMaterial({ color: 0x10ffb0 }),
      glowLime: new THREE.MeshBasicMaterial({ color: 0xc8ff4d }),
      flashWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      cryoTint: new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e }),
    };
  }

  _initShadowPool() {
    // 1 single draw call for ALL character & enemy crisp pixel ground shadows!
    this.maxShadows = 72;
    const sGeo = new THREE.CircleGeometry(1, 10);
    sGeo.rotateX(-Math.PI / 2);
    const sMat = new THREE.MeshBasicMaterial({
      color: 0x020308,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.InstancedMesh(sGeo, sMat, this.maxShadows);
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.count = 0;
    this.scene.add(this.shadowMesh);
    this._shadowDummy = new THREE.Object3D();
  }

  setRealm(realm) {
    this.realm = realm;
  }

  reset() {
    for (const e of this.enemies) this._disposeEnemyVisuals(e);
    this.enemies = [];
    this.spawnQueue = [];
    this.activeBoss = null;
    this.wave = 1;
    this.waveState = 'idle';
  }

  startWave(waveNum, realm) {
    if (realm) this.realm = realm;
    this.wave = waveNum;
    this.waveState = 'active';
    this.spawnQueue = [];
    this.waveKilledCount = 0;

    // Realm Boss arrives on the final wave of each Realm (Waves 4, 8, 12, 16...)!
    const isBossWave = waveNum % WAVES_PER_REALM === 0;
    const baseCount = Math.round(16 + waveNum * 5.2);

    for (let i = 0; i < baseCount; i++) {
      const r = Math.random();
      if (waveNum >= 2 && r < Math.min(0.24, 0.12 + waveNum * 0.014)) {
        this.spawnQueue.push('ranged');
      } else if (waveNum >= 2 && r < Math.min(0.38, 0.18 + waveNum * 0.018)) {
        this.spawnQueue.push('dasher');
      } else if (waveNum >= 3 && r < Math.min(0.5, 0.24 + waveNum * 0.018)) {
        this.spawnQueue.push('heavy');
      } else {
        this.spawnQueue.push('swarmer');
      }
    }

    if (waveNum === 1) {
      this.spawnQueue.splice(6, 0, 'ranged');
      this.spawnQueue.splice(12, 0, 'ranged');
      this.spawnQueue.push('heavy');
    } else if (isBossWave) {
      this.spawnQueue.splice(5, 0, 'boss');
      this.spawnQueue.push('heavy', 'dasher');
    }

    this.waveTotalCount = this.spawnQueue.length;
    this.spawnTimer = 0.25;
  }

  getRemainingCount() {
    return this.enemies.length + this.spawnQueue.length;
  }

  _buildEnemyMesh(role, faction) {
    const g = new THREE.Group();
    const tintable = [];
    const addT = (mesh, mat) => {
      g.add(mesh);
      tintable.push({ mesh, baseMat: mat });
      return mesh;
    };

    if (faction === 'dragon_demon') {
      // RED & GOLD DRAGON-DEMON LEGION!
      if (role === 'swarmer') {
        // Winged Imp-Wyrmling
        const body = new THREE.Mesh(this.geos.boxSm, this.mats.dragonRed);
        body.position.y = 0.85;
        addT(body, this.mats.dragonRed);
        for (const s of [-1, 1]) {
          const w = new THREE.Mesh(this.geos.wing, this.mats.dragonGold);
          w.position.set(s * 0.72, 1.05, -0.15);
          w.rotation.z = s * 0.32;
          g.add(w);
          const h = new THREE.Mesh(this.geos.horn, this.mats.glowGold);
          h.scale.setScalar(0.65);
          h.position.set(s * 0.22, 1.52, 0.12);
          h.rotation.z = s * -0.35;
          g.add(h);
        }
        const eye = new THREE.Mesh(this.geos.visor, this.mats.glowGold);
        eye.position.set(0, 1.12, 0.32);
        g.add(eye);
      } else if (role === 'ranged') {
        // Floating Gilded Flame Drake
        const body = new THREE.Mesh(this.geos.cylTall, this.mats.dragonRed);
        body.position.y = 1.15;
        addT(body, this.mats.dragonRed);
        const crown = new THREE.Mesh(this.geos.octa, this.mats.glowGold);
        crown.position.y = 2.25;
        g.add(crown);
        for (const s of [-1, 1]) {
          const wing = new THREE.Mesh(this.geos.wing, this.mats.dragonGold);
          wing.position.set(s * 0.75, 1.55, -0.1);
          wing.rotation.z = s * 0.45;
          g.add(wing);
        }
      } else if (role === 'dasher') {
        // Sleek Molten-Gold Ryu-Fiend
        const body = new THREE.Mesh(this.geos.boxMed, this.mats.dragonDark);
        body.position.y = 0.95;
        addT(body, this.mats.dragonDark);
        const visor = new THREE.Mesh(this.geos.visor, this.mats.glowGold);
        visor.position.set(0, 1.48, 0.3);
        g.add(visor);
        for (const s of [-1, 1]) {
          const h = new THREE.Mesh(this.geos.horn, this.mats.glowGold);
          h.position.set(s * 0.25, 1.82, 0);
          h.rotation.z = s * -0.45;
          g.add(h);
          const b = new THREE.Mesh(this.geos.blade, this.mats.glowOrange);
          b.position.set(s * 0.52, 0.9, 0.48);
          g.add(b);
        }
      } else if (role === 'heavy') {
        // Horned Demon-Dragon Brute
        const body = new THREE.Mesh(this.geos.heavyBody, this.mats.dragonRed);
        body.position.y = 1.25;
        addT(body, this.mats.dragonRed);
        const head = new THREE.Mesh(this.geos.heavyHead, this.mats.dragonDark);
        head.position.set(0, 2.38, 0.12);
        addT(head, this.mats.dragonDark);
        const eye = new THREE.Mesh(this.geos.visor, this.mats.glowGold);
        eye.scale.set(1.3, 1.4, 1.2);
        eye.position.set(0, 2.4, 0.52);
        g.add(eye);
        for (const s of [-1, 1]) {
          const h = new THREE.Mesh(this.geos.horn, this.mats.glowGold);
          h.scale.set(1.3, 1.5, 1.3);
          h.position.set(s * 0.4, 3.05, 0.15);
          h.rotation.z = s * -0.4;
          g.add(h);
          const w = new THREE.Mesh(this.geos.wingBig, this.mats.dragonGold);
          w.scale.set(0.75, 1, 0.85);
          w.position.set(s * 1.45, 1.75, -0.35);
          w.rotation.z = s * 0.35;
          g.add(w);
        }
      } else {
        // BOSS: KURO-RYU // IMPERIAL DRAGON!
        const torso = new THREE.Mesh(this.geos.bossTorso, this.mats.dragonRed);
        torso.position.y = 1.85;
        addT(torso, this.mats.dragonRed);
        const core = new THREE.Mesh(this.geos.octa, this.mats.glowGold);
        core.position.set(0, 1.95, 0.96);
        g.add(core);
        const head = new THREE.Mesh(this.geos.bossHead, this.mats.dragonDark);
        head.position.set(0, 3.35, 0.35);
        addT(head, this.mats.dragonDark);
        const visor = new THREE.Mesh(this.geos.visor, this.mats.glowGold);
        visor.scale.set(1.9, 1.7, 1.4);
        visor.position.set(0, 3.35, 0.92);
        g.add(visor);
        for (const s of [-1, 1]) {
          const wing = new THREE.Mesh(this.geos.wingBig, this.mats.dragonGold);
          wing.position.set(s * 2.25, 2.55, -0.45);
          wing.rotation.z = s * 0.32;
          g.add(wing);
          const horn = new THREE.Mesh(this.geos.bossCrest, this.mats.glowGold);
          horn.position.set(s * 0.65, 4.35, 0.35);
          horn.rotation.z = s * -0.52;
          g.add(horn);
        }
      }
      return { group: g, tintableMeshes: tintable };
    }

    if (faction === 'frost_bug') {
      // SNOWY GLACIAL INSECTOID SWARM!
      if (role === 'swarmer') {
        // 6-legged Frost-Scuttler Beetle
        const shell = new THREE.Mesh(this.geos.bugShell, this.mats.bugChitin);
        shell.position.y = 0.55;
        addT(shell, this.mats.bugChitin);
        const stripe = new THREE.Mesh(this.geos.visor, this.mats.glowCyan);
        stripe.position.set(0, 0.62, 0.58);
        g.add(stripe);
        for (const s of [-1, 1]) {
          for (const lz of [-0.35, 0, 0.35]) {
            const leg = new THREE.Mesh(this.geos.bugLeg, this.mats.bugPale);
            leg.position.set(s * 0.65, 0.32, lz);
            leg.rotation.z = s * -0.4;
            g.add(leg);
          }
        }
      } else if (role === 'ranged') {
        // Hovering Cryo-Wasp
        const body = new THREE.Mesh(this.geos.bugShell, this.mats.bugDeep);
        body.scale.set(0.75, 0.85, 1.15);
        body.position.y = 1.45;
        addT(body, this.mats.bugDeep);
        const eye = new THREE.Mesh(this.geos.visor, this.mats.glowIce);
        eye.position.set(0, 1.5, 0.65);
        g.add(eye);
        for (const s of [-1, 1]) {
          const w = new THREE.Mesh(this.geos.wing, this.mats.glowIce);
          w.position.set(s * 0.82, 1.8, -0.05);
          w.rotation.z = s * 0.4;
          g.add(w);
        }
      } else if (role === 'dasher') {
        // Razor-Winged Frost Mantis
        const body = new THREE.Mesh(this.geos.boxMed, this.mats.bugPale);
        body.scale.set(0.8, 1.05, 0.8);
        body.position.y = 0.95;
        addT(body, this.mats.bugPale);
        const eye = new THREE.Mesh(this.geos.visor, this.mats.glowCyan);
        eye.position.set(0, 1.5, 0.28);
        g.add(eye);
        for (const s of [-1, 1]) {
          const scythe = new THREE.Mesh(this.geos.blade, this.mats.glowIce);
          scythe.position.set(s * 0.5, 1.0, 0.55);
          scythe.rotation.x = 0.35;
          g.add(scythe);
        }
      } else if (role === 'heavy') {
        // Goliath Armored Stag-Beetle
        const thorax = new THREE.Mesh(this.geos.bugThorax, this.mats.bugChitin);
        thorax.position.y = 1.05;
        addT(thorax, this.mats.bugChitin);
        const cap = new THREE.Mesh(this.geos.heavyHead, this.mats.bugPale);
        cap.position.set(0, 1.68, 0);
        addT(cap, this.mats.bugPale);
        for (const s of [-1, 1]) {
          const pincer = new THREE.Mesh(this.geos.pincer, this.mats.glowCyan);
          pincer.position.set(s * 0.45, 1.15, 1.35);
          pincer.rotation.x = Math.PI * 0.45;
          pincer.rotation.z = s * 0.25;
          g.add(pincer);
        }
      } else {
        // BOSS: HIVEMIND SCARAB QUEEN!
        const thorax = new THREE.Mesh(this.geos.bossTorso, this.mats.bugChitin);
        thorax.scale.set(1.15, 0.9, 1.3);
        thorax.position.y = 1.55;
        addT(thorax, this.mats.bugChitin);
        const crown = new THREE.Mesh(this.geos.octa, this.mats.glowIce);
        crown.scale.setScalar(1.3);
        crown.position.set(0, 2.9, 0.4);
        g.add(crown);
        for (const s of [-1, 1]) {
          const w = new THREE.Mesh(this.geos.wingBig, this.mats.glowCyan);
          w.position.set(s * 2.1, 2.35, -0.3);
          w.rotation.z = s * 0.28;
          g.add(w);
          const mand = new THREE.Mesh(this.geos.pincer, this.mats.glowIce);
          mand.scale.setScalar(1.5);
          mand.position.set(s * 0.78, 1.55, 1.85);
          mand.rotation.x = Math.PI * 0.48;
          g.add(mand);
        }
      }
      return { group: g, tintableMeshes: tintable };
    }

    if (faction === 'bio_jungle') {
      // VERDANT EMERALD BIO-MECHA HORDE!
      if (role === 'swarmer') {
        const body = new THREE.Mesh(this.geos.bugShell, this.mats.bioMoss);
        body.scale.set(0.8, 1.0, 1.05);
        body.position.y = 0.65;
        addT(body, this.mats.bioMoss);
        const eye = new THREE.Mesh(this.geos.visor, this.mats.glowLime);
        eye.position.set(0, 0.85, 0.6);
        g.add(eye);
      } else if (role === 'ranged') {
        // Floating Cyber-Orchid Spitter
        const core = new THREE.Mesh(this.geos.octa, this.mats.glowMagenta);
        core.position.y = 1.55;
        g.add(core);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          const petal = new THREE.Mesh(this.geos.horn, this.mats.bioViolet);
          petal.position.set(Math.cos(a) * 0.55, 1.55, Math.sin(a) * 0.55);
          petal.rotation.z = -Math.cos(a) * 0.8;
          petal.rotation.x = Math.sin(a) * 0.8;
          addT(petal, this.mats.bioViolet);
        }
      } else if (role === 'dasher') {
        // Neon Viper-Wraith
        const body = new THREE.Mesh(this.geos.cylTall, this.mats.bioMoss);
        body.position.y = 0.9;
        addT(body, this.mats.bioMoss);
        const eye = new THREE.Mesh(this.geos.visor, this.mats.glowLime);
        eye.position.set(0, 1.48, 0.35);
        g.add(eye);
        for (const s of [-1, 1]) {
          const fang = new THREE.Mesh(this.geos.blade, this.mats.glowEmerald);
          fang.position.set(s * 0.45, 0.95, 0.48);
          g.add(fang);
        }
      } else if (role === 'heavy') {
        // Overgrown Moss-Golem Titan
        const body = new THREE.Mesh(this.geos.heavyBody, this.mats.bioBark);
        body.position.y = 1.25;
        addT(body, this.mats.bioBark);
        const core = new THREE.Mesh(this.geos.octa, this.mats.glowEmerald);
        core.position.set(0, 1.45, 0.65);
        g.add(core);
        const head = new THREE.Mesh(this.geos.heavyHead, this.mats.bioMoss);
        head.position.set(0, 2.38, 0);
        addT(head, this.mats.bioMoss);
        const eye = new THREE.Mesh(this.geos.visor, this.mats.glowLime);
        eye.scale.set(1.2, 1.3, 1.2);
        eye.position.set(0, 2.4, 0.44);
        g.add(eye);
      } else {
        // BOSS: KODAMA PRIME // APEX!
        const torso = new THREE.Mesh(this.geos.bossTorso, this.mats.bioBark);
        torso.position.y = 1.8;
        addT(torso, this.mats.bioBark);
        const core = new THREE.Mesh(this.geos.octa, this.mats.glowEmerald);
        core.scale.setScalar(1.2);
        core.position.set(0, 1.9, 0.95);
        g.add(core);
        const head = new THREE.Mesh(this.geos.bossHead, this.mats.bioMoss);
        head.position.set(0, 3.3, 0.1);
        addT(head, this.mats.bioMoss);
        const eye = new THREE.Mesh(this.geos.visor, this.mats.glowLime);
        eye.scale.set(1.85, 1.7, 1.4);
        eye.position.set(0, 3.3, 0.68);
        g.add(eye);
        for (const s of [-1, 1]) {
          const antler = new THREE.Mesh(this.geos.bossCrest, this.mats.glowEmerald);
          antler.position.set(s * 0.72, 4.35, 0.15);
          antler.rotation.z = s * -0.45;
          g.add(antler);
          const sh = new THREE.Mesh(this.geos.bossShoulder, this.mats.bioMoss);
          sh.position.set(s * 1.65, 2.5, 0);
          addT(sh, this.mats.bioMoss);
        }
      }
      return { group: g, tintableMeshes: tintable };
    }

    // DEFAULT REALM I: CYBER-ONI HORDE
    if (role === 'swarmer') {
      const body = new THREE.Mesh(this.geos.boxSm, this.mats.oniSteel);
      body.position.y = 0.72;
      addT(body, this.mats.oniSteel);
      const head = new THREE.Mesh(this.geos.boxHead, this.mats.oniSteel);
      head.position.set(0, 1.35, 0.08);
      addT(head, this.mats.oniSteel);
      const visor = new THREE.Mesh(this.geos.visor, this.mats.glowRed);
      visor.position.set(0, 1.37, 0.34);
      g.add(visor);
      for (const s of [-1, 1]) {
        const b = new THREE.Mesh(this.geos.blade, this.mats.glowRed);
        b.position.set(s * 0.5, 0.72, 0.42);
        g.add(b);
      }
    } else if (role === 'ranged') {
      const body = new THREE.Mesh(this.geos.cylTall, this.mats.oniPurple);
      body.position.y = 0.9;
      addT(body, this.mats.oniPurple);
      const hat = new THREE.Mesh(this.geos.coneHat, this.mats.oniSteel);
      hat.position.y = 1.92;
      addT(hat, this.mats.oniSteel);
      const eye = new THREE.Mesh(this.geos.visor, this.mats.glowViolet);
      eye.scale.set(0.75, 1.1, 1.1);
      eye.position.set(0, 1.62, 0.36);
      g.add(eye);
      const rifle = new THREE.Mesh(this.geos.blade, this.mats.glowViolet);
      rifle.scale.set(1.1, 1.1, 1.4);
      rifle.position.set(0.42, 1.15, 0.58);
      g.add(rifle);
    } else if (role === 'dasher') {
      const body = new THREE.Mesh(this.geos.boxMed, this.mats.oniPurple);
      body.position.y = 0.92;
      addT(body, this.mats.oniPurple);
      const visor = new THREE.Mesh(this.geos.visor, this.mats.glowMagenta);
      visor.position.set(0, 1.48, 0.3);
      g.add(visor);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(this.geos.horn, this.mats.glowMagenta);
        ear.scale.setScalar(0.7);
        ear.position.set(s * 0.24, 1.82, 0);
        ear.rotation.z = s * -0.25;
        g.add(ear);
        const b = new THREE.Mesh(this.geos.blade, this.mats.glowMagenta);
        b.position.set(s * 0.48, 0.85, 0.48);
        g.add(b);
      }
    } else if (role === 'heavy') {
      const body = new THREE.Mesh(this.geos.heavyBody, this.mats.oniHeavy);
      body.position.y = 1.2;
      addT(body, this.mats.oniHeavy);
      const head = new THREE.Mesh(this.geos.heavyHead, this.mats.oniSteel);
      head.position.set(0, 2.35, 0.08);
      addT(head, this.mats.oniSteel);
      const eyes = new THREE.Mesh(this.geos.visor, this.mats.glowOrange);
      eyes.scale.set(1.3, 1.4, 1.2);
      eyes.position.set(0, 2.38, 0.46);
      g.add(eyes);
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(this.geos.horn, this.mats.glowOrange);
        horn.position.set(s * 0.34, 2.95, 0.16);
        horn.rotation.set(0.25, 0, s * -0.35);
        g.add(horn);
      }
    } else {
      const torso = new THREE.Mesh(this.geos.bossTorso, this.mats.oniSteel);
      torso.position.y = 1.75;
      addT(torso, this.mats.oniSteel);
      const core = new THREE.Mesh(this.geos.octa, this.mats.glowGold);
      core.position.set(0, 1.85, 0.92);
      g.add(core);
      const head = new THREE.Mesh(this.geos.bossHead, this.mats.oniSteel);
      head.position.set(0, 3.25, 0.1);
      addT(head, this.mats.oniSteel);
      const visor = new THREE.Mesh(this.geos.visor, this.mats.glowRed);
      visor.scale.set(1.85, 1.7, 1.4);
      visor.position.set(0, 3.25, 0.65);
      g.add(visor);
      for (const s of [-1, 1]) {
        const sh = new THREE.Mesh(this.geos.bossShoulder, this.mats.oniHeavy);
        sh.position.set(s * 1.6, 2.45, 0);
        addT(sh, this.mats.oniHeavy);
        const crest = new THREE.Mesh(this.geos.bossCrest, this.mats.glowGold);
        crest.position.set(s * 0.55, 4.15, 0.45);
        crest.rotation.z = s * -0.58;
        g.add(crest);
        const cannon = new THREE.Mesh(this.geos.bossCannon, this.mats.glowRed);
        cannon.position.set(s * 1.65, 2.95, 0.85);
        g.add(cannon);
      }
    }

    return { group: g, tintableMeshes: tintable };
  }

  _spawnEnemy(role, playerX, playerZ, world) {
    const spec = BASE_ROLES[role];
    const faction = this.realm.faction;
    const fMeta = (FACTION_META[faction] || FACTION_META.cyber_oni)[role];
    const waveScale = 1 + (this.wave - 1) * 0.34;

    // Spawn cleanly outside the zoomed-out camera perimeter (19..27m)
    let sx = playerX;
    let sz = playerZ;
    for (let attempt = 0; attempt < 8; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 19 + Math.random() * 8;
      sx = playerX + Math.cos(ang) * dist;
      sz = playerZ + Math.sin(ang) * dist;
      if (!world.hitsCollider(sx, sz, spec.radius + 0.5)) break;
    }

    const { group, tintableMeshes } = this._buildEnemyMesh(role, faction);
    group.position.set(sx, 0, sz);
    this.scene.add(group);

    let telegraphLine = null;
    if (role === 'ranged') {
      const lGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const lMat = new THREE.LineBasicMaterial({ color: 0xffee32, transparent: true, opacity: 0.92 });
      telegraphLine = new THREE.Line(lGeo, lMat);
      telegraphLine.visible = false;
      telegraphLine.frustumCulled = false;
      this.scene.add(telegraphLine);
    }

    let telegraphRing = null;
    if (role === 'heavy' || role === 'boss') {
      const rMat = new THREE.MeshBasicMaterial({
        color: role === 'boss' ? 0xffbe0b : 0xff7b00,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      telegraphRing = new THREE.Mesh(this.geos.ring, rMat);
      telegraphRing.position.set(sx, 0.08, sz);
      telegraphRing.visible = false;
      this.scene.add(telegraphRing);
    }

    const maxHp = Math.round(spec.hp * waveScale);
    const enemy = {
      id: NEXT_ENEMY_ID++,
      type: role,
      name: fMeta.name,
      isElite: spec.isElite,
      isBoss: !!spec.isBoss,
      mesh: group,
      tintableMeshes,
      telegraphLine,
      telegraphRing,
      x: sx,
      z: sz,
      vx: 0,
      vz: 0,
      kx: 0,
      kz: 0,
      yaw: 0,
      radius: spec.radius,
      height: spec.height,
      hp: maxHp,
      maxHp,
      speed: spec.speed * (1 + Math.min(0.45, (this.wave - 1) * 0.04)),
      damage: Math.round(spec.damage * (1 + (this.wave - 1) * 0.1)),
      xp: spec.xp,
      score: spec.score,
      color: fMeta.color,
      alive: true,
      hitFlash: 0,
      slowTimer: 0,
      aiTimer: 0.6 + Math.random() * 1.1,
      attackState: 'chase',
      windupTimer: 0,
      dashDirX: 0,
      dashDirZ: 0,
      meleeCooldown: 0,
      animPhase: Math.random() * Math.PI * 2,
      bossPhaseAngle: 0,
    };

    this.enemies.push(enemy);
    if (enemy.isBoss) this.activeBoss = enemy;
    return enemy;
  }

  _disposeEnemyVisuals(e) {
    this.scene.remove(e.mesh);
    if (e.telegraphLine) {
      this.scene.remove(e.telegraphLine);
      e.telegraphLine.geometry.dispose();
      e.telegraphLine.material.dispose();
    }
    if (e.telegraphRing) {
      this.scene.remove(e.telegraphRing);
      e.telegraphRing.material.dispose();
    }
  }

  removeDeadEnemies() {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        if (this.activeBoss === e) this.activeBoss = null;
        this._disposeEnemyVisuals(e);
        this.enemies.splice(i, 1);
        this.waveKilledCount++;
      }
    }
  }

  updateShadows(player) {
    let idx = 0;
    const d = this._shadowDummy;

    // Player shadow
    d.position.set(player.x, 0.03, player.z);
    d.rotation.set(0, 0, 0);
    d.scale.set(0.75, 1, 0.75);
    d.updateMatrix();
    this.shadowMesh.setMatrixAt(idx++, d.matrix);

    // All enemy shadows in the SAME single InstancedMesh draw call!
    for (let i = 0; i < this.enemies.length && idx < this.maxShadows; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      d.position.set(e.x, 0.03, e.z);
      d.scale.set(e.radius * 1.15, 1, e.radius * 1.15);
      d.updateMatrix();
      this.shadowMesh.setMatrixAt(idx++, d.matrix);
    }
    this.shadowMesh.count = idx;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, time, player, world, callbacks) {
    if (this.waveState === 'active' && this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      const maxSimultaneous = Math.min(42, 16 + this.wave * 3);
      if (this.spawnTimer <= 0 && this.enemies.length < maxSimultaneous) {
        const batch = Math.min(this.spawnQueue.length, this.wave >= 3 ? 3 : 2);
        for (let b = 0; b < batch; b++) {
          const nextRole = this.spawnQueue.shift();
          if (nextRole) {
            const spawned = this._spawnEnemy(nextRole, player.x, player.z, world);
            if (spawned.isBoss && callbacks.onBossSpawn) callbacks.onBossSpawn(spawned);
          }
        }
        this.spawnTimer = Math.max(0.38, 1.1 - this.wave * 0.06);
      }
    }

    const enemies = this.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.meleeCooldown > 0) e.meleeCooldown -= dt;

      for (let m = 0; m < e.tintableMeshes.length; m++) {
        const tm = e.tintableMeshes[m];
        tm.mesh.material =
          e.hitFlash > 0 ? this.mats.flashWhite : e.slowTimer > 0 ? this.mats.cryoTint : tm.baseMat;
      }

      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      if (dist > 44 && !e.isBoss) {
        const ang = Math.atan2(player.vz, player.vx) + (Math.random() - 0.5) * 2.2;
        e.x = player.x + Math.cos(ang) * 22;
        e.z = player.z + Math.sin(ang) * 22;
        continue;
      }

      const moveSpeed = e.speed * (e.slowTimer > 0 ? 0.56 : 1.0);
      let moveX = 0;
      let moveZ = 0;

      if (e.type === 'swarmer') {
        const weave = Math.sin(time * 4.5 + e.animPhase) * 0.35;
        moveX = (dirX - dirZ * weave) * moveSpeed;
        moveZ = (dirZ + dirX * weave) * moveSpeed;
        e.yaw = Math.atan2(dx, dz);
        if (dist < e.radius + player.radius + 0.42 && e.meleeCooldown <= 0) {
          e.meleeCooldown = 0.9;
          callbacks.onPlayerHit(e.damage, e.x, e.z);
        }
      } else if (e.type === 'ranged') {
        e.yaw = Math.atan2(dx, dz);
        e.aiTimer -= dt;
        if (e.attackState === 'windup') {
          e.windupTimer -= dt;
          if (e.telegraphLine) {
            e.telegraphLine.visible = true;
            const pAttr = e.telegraphLine.geometry.attributes.position;
            pAttr.setXYZ(0, e.x, 1.35, e.z);
            pAttr.setXYZ(1, player.x, 1.1, player.z);
            pAttr.needsUpdate = true;
          }
          if (e.windupTimer <= 0) {
            e.attackState = 'chase';
            e.aiTimer = 2.1 + Math.random() * 0.9;
            if (e.telegraphLine) e.telegraphLine.visible = false;
            callbacks.onEnemyShoot({
              x: e.x + dirX * 0.7,
              z: e.z + dirZ * 0.7,
              vx: dirX * 8.2,
              vz: dirZ * 8.2,
              damage: e.damage,
              color: 0xffae00,
              radius: 0.42,
            });
          }
        } else {
          if (e.telegraphLine) e.telegraphLine.visible = false;
          if (dist > 14.0) {
            moveX = dirX * moveSpeed;
            moveZ = dirZ * moveSpeed;
          } else if (dist < 7.5) {
            moveX = -dirX * moveSpeed * 0.85;
            moveZ = -dirZ * moveSpeed * 0.85;
          } else {
            const strafe = e.id % 2 === 0 ? 1 : -1;
            moveX = -dirZ * strafe * moveSpeed * 0.65;
            moveZ = dirX * strafe * moveSpeed * 0.65;
          }
          if (e.aiTimer <= 0 && dist < 20) {
            e.attackState = 'windup';
            e.windupTimer = 0.72;
          }
        }
      } else if (e.type === 'dasher') {
        e.aiTimer -= dt;
        if (e.attackState === 'windup') {
          e.windupTimer -= dt;
          e.yaw = Math.atan2(dx, dz);
          if (e.windupTimer <= 0) {
            e.attackState = 'dash';
            e.windupTimer = 0.34;
            e.dashDirX = dirX;
            e.dashDirZ = dirZ;
          }
        } else if (e.attackState === 'dash') {
          e.windupTimer -= dt;
          moveX = e.dashDirX * moveSpeed * 2.5;
          moveZ = e.dashDirZ * moveSpeed * 2.5;
          if (dist < e.radius + player.radius + 0.5 && e.meleeCooldown <= 0) {
            e.meleeCooldown = 0.8;
            callbacks.onPlayerHit(e.damage, e.x, e.z);
          }
          if (e.windupTimer <= 0) {
            e.attackState = 'chase';
            e.aiTimer = 1.6 + Math.random() * 0.8;
          }
        } else {
          const flank = (e.id % 2 === 0 ? 1 : -1) * 0.45;
          moveX = (dirX - dirZ * flank) * moveSpeed;
          moveZ = (dirZ + dirX * flank) * moveSpeed;
          e.yaw = Math.atan2(moveX, moveZ);
          if (e.aiTimer <= 0 && dist < 11.5) {
            e.attackState = 'windup';
            e.windupTimer = 0.42;
          }
        }
      } else if (e.type === 'heavy') {
        e.yaw = Math.atan2(dx, dz);
        e.aiTimer -= dt;
        if (e.attackState === 'windup') {
          e.windupTimer -= dt;
          const prog = 1 - Math.max(0, e.windupTimer / 0.8);
          if (e.telegraphRing) {
            e.telegraphRing.visible = true;
            e.telegraphRing.position.set(e.x, 0.08, e.z);
            e.telegraphRing.scale.setScalar(0.8 + prog * 3.4);
          }
          if (e.windupTimer <= 0) {
            e.attackState = 'chase';
            e.aiTimer = 2.4;
            if (e.telegraphRing) e.telegraphRing.visible = false;
            callbacks.onGroundSlam(e.x, e.z, 4.1, e.damage, 0xff7b00);
          }
        } else {
          if (e.telegraphRing) e.telegraphRing.visible = false;
          moveX = dirX * moveSpeed;
          moveZ = dirZ * moveSpeed;
          if (dist < 3.5 && e.aiTimer <= 0) {
            e.attackState = 'windup';
            e.windupTimer = 0.8;
          } else if (dist < e.radius + player.radius + 0.45 && e.meleeCooldown <= 0) {
            e.meleeCooldown = 1.1;
            callbacks.onPlayerHit(e.damage * 0.75, e.x, e.z);
          }
        }
      } else if (e.type === 'boss') {
        e.yaw = Math.atan2(dx, dz);
        e.aiTimer -= dt;
        if (e.attackState === 'windup') {
          e.windupTimer -= dt;
          const prog = 1 - Math.max(0, e.windupTimer / 0.92);
          if (e.telegraphRing) {
            e.telegraphRing.visible = true;
            e.telegraphRing.position.set(e.x, 0.09, e.z);
            e.telegraphRing.scale.setScalar(1.2 + prog * 4.8);
          }
          if (e.windupTimer <= 0) {
            e.attackState = 'chase';
            e.aiTimer = 2.2;
            if (e.telegraphRing) e.telegraphRing.visible = false;
            callbacks.onGroundSlam(e.x, e.z, 5.8, e.damage, e.color);
            const count = 10;
            for (let k = 0; k < count; k++) {
              const a = (k / count) * Math.PI * 2 + e.bossPhaseAngle;
              callbacks.onEnemyShoot({
                x: e.x + Math.cos(a) * 1.4,
                z: e.z + Math.sin(a) * 1.4,
                vx: Math.cos(a) * 6.8,
                vz: Math.sin(a) * 6.8,
                damage: Math.round(e.damage * 0.75),
                color: 0xffe600,
                radius: 0.46,
              });
            }
            e.bossPhaseAngle += 0.35;
          }
        } else {
          if (e.telegraphRing) e.telegraphRing.visible = false;
          moveX = dirX * moveSpeed;
          moveZ = dirZ * moveSpeed;
          if (e.aiTimer <= 0) {
            if (dist < 6.8) {
              e.attackState = 'windup';
              e.windupTimer = 0.92;
            } else {
              e.aiTimer = 2.0;
              const baseAng = Math.atan2(dz, dx);
              for (let s = -2; s <= 2; s++) {
                const a = baseAng + s * 0.24;
                callbacks.onEnemyShoot({
                  x: e.x + Math.cos(a) * 1.5,
                  z: e.z + Math.sin(a) * 1.5,
                  vx: Math.cos(a) * 8.0,
                  vz: Math.sin(a) * 8.0,
                  damage: Math.round(e.damage * 0.7),
                  color: 0xff6a00,
                  radius: 0.44,
                });
              }
            }
          }
          if (dist < e.radius + player.radius + 0.5 && e.meleeCooldown <= 0) {
            e.meleeCooldown = 1.0;
            callbacks.onPlayerHit(e.damage, e.x, e.z);
          }
        }
      }

      // Soft horde separation
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < enemies.length; j++) {
        if (i === j) continue;
        const o = enemies[j];
        if (!o.alive) continue;
        const sx = e.x - o.x;
        const sz = e.z - o.z;
        const minSep = e.radius + o.radius + 0.32;
        const dSq = sx * sx + sz * sz;
        if (dSq < minSep * minSep && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = ((minSep - d) / minSep) * 6.2;
          sepX += (sx / d) * push;
          sepZ += (sz / d) * push;
        }
      }

      e.kx *= Math.pow(0.001, dt);
      e.kz *= Math.pow(0.001, dt);

      const res = world.resolveCircleCollision(
        e.x + (moveX + sepX + e.kx) * dt,
        e.z + (moveZ + sepZ + e.kz) * dt,
        e.radius
      );
      e.x = res.x;
      e.z = res.z;

      const bob = Math.abs(Math.sin(time * (e.isBoss ? 5.2 : 9.5) + e.animPhase)) * (e.isBoss ? 0.16 : 0.12);
      e.mesh.position.set(e.x, bob, e.z);
      e.mesh.rotation.y = e.yaw;
      e.mesh.rotation.z =
        e.attackState === 'windup' ? Math.sin(time * 48) * 0.08 : Math.sin(time * 9.5 + e.animPhase) * 0.05;
    }

    this.removeDeadEnemies();
    this.updateShadows(player);

    if (this.waveState === 'active' && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveState = 'cleared';
      if (callbacks.onWaveCleared) callbacks.onWaveCleared(this.wave);
    }
  }
}
