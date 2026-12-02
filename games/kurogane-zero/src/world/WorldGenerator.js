import * as THREE from 'three';
import { hash2D, mulberry32 } from '../utils/noise.js';
import { REALMS } from './Realms.js';

export const CHUNK_SIZE = 42;
const VIEW_RADIUS = 1; // 3x3 = 9 chunks (126x126m) -> wide horizon for zoomed-out camera at minimal draw calls!

export class WorldGenerator {
  constructor(scene, textures, seed = 2077, initialRealm = REALMS[0]) {
    this.scene = scene;
    this.textures = textures;
    this.seed = seed;
    this.realm = initialRealm;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.chunks = new Map();
    this.destructibles = [];
    this.animatedProps = [];

    this._initSharedAssets();
    this._initAtmosphere();
    this.applyRealmVisuals(initialRealm);
    this.update(0, 0, 0, 0.016);
  }

  _initSharedAssets() {
    // Lightweight MeshLambertMaterial + MeshBasicMaterial for blazing GPU performance!
    this.mats = {
      groundShrine: new THREE.MeshLambertMaterial({ map: this.textures.groundShrine }),
      groundDragon: new THREE.MeshLambertMaterial({ map: this.textures.groundDragon }),
      groundFrost: new THREE.MeshLambertMaterial({ map: this.textures.groundFrost }),
      groundVerdant: new THREE.MeshLambertMaterial({ map: this.textures.groundVerdant }),

      toriiWood: new THREE.MeshLambertMaterial({ map: this.textures.toriiWood }),
      dragonPillar: new THREE.MeshLambertMaterial({ map: this.textures.dragonPillar }),
      iceCrystal: new THREE.MeshLambertMaterial({
        map: this.textures.iceCrystal,
        emissive: 0x0c3452,
        emissiveIntensity: 0.45,
      }),
      bambooStalk: new THREE.MeshLambertMaterial({
        map: this.textures.bambooStalk,
        emissive: 0x064f3b,
        emissiveIntensity: 0.55,
      }),

      darkMetal: new THREE.MeshLambertMaterial({ color: 0x1a1e33 }),
      goldTrim: new THREE.MeshLambertMaterial({ color: 0xd49617, emissive: 0x452800 }),
      snowWhite: new THREE.MeshLambertMaterial({ color: 0xdff5ff, emissive: 0x1b3b59 }),
      stoneDark: new THREE.MeshLambertMaterial({ color: 0x2c324c }),
      chitinIce: new THREE.MeshLambertMaterial({ color: 0x1b3352, emissive: 0x0a223d }),
      mossStone: new THREE.MeshLambertMaterial({ color: 0x1a382c }),

      neonCrimson: new THREE.MeshBasicMaterial({ color: 0xff2e63 }),
      neonCyan: new THREE.MeshBasicMaterial({ color: 0x00f5ff }),
      neonGold: new THREE.MeshBasicMaterial({ color: 0xffcf33 }),
      neonFire: new THREE.MeshBasicMaterial({ color: 0xff5400 }),
      neonIce: new THREE.MeshBasicMaterial({ color: 0x80f0ff }),
      neonEmerald: new THREE.MeshBasicMaterial({ color: 0x10ffb0 }),
      neonLime: new THREE.MeshBasicMaterial({ color: 0xc8ff4d }),
      neonAmber: new THREE.MeshBasicMaterial({ color: 0xffb703 }),

      sakuraBlossom: new THREE.MeshLambertMaterial({ color: 0xff5e9c, emissive: 0x8f1045 }),
      sakuraBlossomLight: new THREE.MeshLambertMaterial({ color: 0xff9ec7, emissive: 0x9e1a58 }),
      sakuraFaded: new THREE.MeshBasicMaterial({
        color: 0xff7eb3,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),

      mushroomCap: new THREE.MeshLambertMaterial({ color: 0x12d68f, emissive: 0x075c3e }),
      mushroomCapFaded: new THREE.MeshBasicMaterial({
        color: 0x12d68f,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),

      dataCrate: new THREE.MeshLambertMaterial({
        map: this.textures.dataCrate,
        emissive: 0x1c2842,
      }),
      banners: this.textures.banners.map(
        (tex) =>
          new THREE.MeshBasicMaterial({
            map: tex,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
          })
      ),
    };

    // Shared geometries (zero per-chunk geometry allocations!)
    this.geos = {
      ground: new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE),
      toriiPillar: new THREE.BoxGeometry(0.75, 6.2, 0.75),
      toriiBase: new THREE.BoxGeometry(1.2, 0.6, 1.2),
      toriiTopBeam: new THREE.BoxGeometry(7.4, 0.58, 0.95),
      toriiMidBeam: new THREE.BoxGeometry(5.9, 0.42, 0.62),
      toriiNeonStrip: new THREE.BoxGeometry(6.2, 0.16, 0.18),
      lanternBase: new THREE.BoxGeometry(0.9, 0.35, 0.9),
      lanternPost: new THREE.BoxGeometry(0.45, 1.7, 0.45),
      lanternCore: new THREE.BoxGeometry(0.58, 0.72, 0.58),
      lanternRoof: new THREE.ConeGeometry(0.95, 0.58, 4),
      trunk: new THREE.BoxGeometry(0.7, 3.6, 0.7),
      canopyLg: new THREE.BoxGeometry(3.3, 1.15, 3.3),
      canopyMd: new THREE.BoxGeometry(2.2, 0.95, 2.2),
      // Realm II Dragon Citadel
      dragonPillar: new THREE.CylinderGeometry(0.72, 0.92, 6.8, 6),
      dragonRoof: new THREE.ConeGeometry(2.1, 1.1, 4),
      brazierBowl: new THREE.CylinderGeometry(0.95, 0.55, 0.8, 6),
      brazierFlame: new THREE.OctahedronGeometry(0.62, 0),
      // Realm III Frost Hive
      iceSpire: new THREE.ConeGeometry(1.25, 6.5, 5),
      iceShardSm: new THREE.ConeGeometry(0.65, 3.4, 5),
      hiveCocoon: new THREE.DodecahedronGeometry(1.15, 0),
      snowMound: new THREE.CylinderGeometry(1.6, 2.2, 0.45, 6),
      // Realm IV Verdant Bio-Grid
      bambooSeg: new THREE.CylinderGeometry(0.16, 0.21, 5.6, 5),
      mushStem: new THREE.CylinderGeometry(0.45, 0.62, 3.5, 6),
      mushCap: new THREE.ConeGeometry(2.35, 1.3, 7),
      runePillar: new THREE.BoxGeometry(1.6, 5.8, 1.6),
      runeRing: new THREE.TorusGeometry(1.35, 0.09, 4, 8),
      // Common
      crate: new THREE.BoxGeometry(1.15, 1.15, 1.15),
      crateRing: new THREE.BoxGeometry(1.32, 0.14, 1.32),
      banner: new THREE.PlaneGeometry(1.5, 2.5),
      bannerPole: new THREE.BoxGeometry(0.18, 4.5, 0.18),
      pad: new THREE.BoxGeometry(3.8, 0.14, 3.8),
      padEdge: new THREE.BoxGeometry(4.1, 0.08, 4.1),
    };
    this.geos.ground.rotateX(-Math.PI / 2);
  }

  _initAtmosphere() {
    // Distant Celestial Skybox (changes colors cleanly per Realm!)
    this.skyGroup = new THREE.Group();
    this.moonMat = new THREE.MeshBasicMaterial({ color: 0xff3b6f, fog: false });
    const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 14), this.moonMat);
    moon.position.set(-26, 34, -64);
    this.skyGroup.add(moon);

    this.sliceMats = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.MeshBasicMaterial({ color: 0x090b16, fog: false });
      this.sliceMats.push(m);
      const slice = new THREE.Mesh(new THREE.PlaneGeometry(30, 1.0 + i * 0.35), m);
      slice.position.set(-26, 27 + i * 2.8, -63.5);
      this.skyGroup.add(slice);
    }

    this.haloMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff, fog: false });
    this.skyHalo = new THREE.Mesh(new THREE.TorusGeometry(20, 0.4, 4, 20), this.haloMat);
    this.skyHalo.position.set(-26, 34, -64);
    this.skyHalo.rotation.set(1.22, 0.32, 0.25);
    this.skyGroup.add(this.skyHalo);
    this.scene.add(this.skyGroup);

    // Lightweight Instanced Weather Particles (2 draw calls total!)
    const rng = mulberry32(this.seed + 777);

    const pCount = 52;
    this.weatherA = [];
    this.weatherAMat = new THREE.MeshBasicMaterial({ color: 0xff6fa8 });
    this.weatherAMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.08, 0.18), this.weatherAMat, pCount);
    this.weatherAMesh.frustumCulled = false;
    for (let i = 0; i < pCount; i++) {
      this.weatherA.push({
        x: (rng() - 0.5) * 40,
        y: rng() * 14,
        z: (rng() - 0.5) * 40,
        vx: -0.9 - rng() * 1.0,
        vy: -0.9 - rng() * 0.8,
        vz: 0.4 + rng() * 0.7,
        phase: rng() * Math.PI * 2,
      });
    }
    this.scene.add(this.weatherAMesh);

    const rCount = 38;
    this.weatherB = [];
    this.weatherBMat = new THREE.MeshBasicMaterial({
      color: 0x38d9ff,
      transparent: true,
      opacity: 0.45,
    });
    this.weatherBMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), this.weatherBMat, rCount);
    this.weatherBMesh.frustumCulled = false;
    for (let i = 0; i < rCount; i++) {
      this.weatherB.push({
        x: (rng() - 0.5) * 38,
        y: rng() * 17,
        z: (rng() - 0.5) * 38,
        speed: 13 + rng() * 7,
      });
    }
    this.scene.add(this.weatherBMesh);

    this._dummy = new THREE.Object3D();
  }

  applyRealmVisuals(realm) {
    this.realm = realm;
    this.moonMat.color.setHex(realm.moonColor);
    this.haloMat.color.setHex(realm.haloColor);
    for (const m of this.sliceMats) m.color.setHex(realm.skyColor);
    this.weatherAMat.color.setHex(realm.petalColor);
    this.weatherBMat.color.setHex(realm.rainColor);
  }

  setRealm(realm, playerX, playerZ) {
    this.applyRealmVisuals(realm);
    for (const chunk of this.chunks.values()) {
      this.root.remove(chunk.group);
    }
    this.chunks.clear();
    this.destructibles = [];
    this.animatedProps = [];
    this.update(playerX, playerZ, 0, 0.016);
  }

  reset(newSeed, realm = REALMS[0]) {
    this.seed = newSeed;
    this.setRealm(realm, 0, 0);
  }

  _chunkKey(cx, cz) {
    return `${cx},${cz}`;
  }

  _buildChunk(cx, cz) {
    const group = new THREE.Group();
    const wx = cx * CHUNK_SIZE;
    const wz = cz * CHUNK_SIZE;
    group.position.set(wx, 0, wz);

    const realmId = this.realm.id;
    const chunkSeed =
      Math.floor(hash2D(cx, cz, this.seed + realmId.charCodeAt(0) * 31) * 1e9) ^
      (cx * 73856093) ^
      (cz * 19349663);
    const rng = mulberry32(chunkSeed);

    let groundMat = this.mats.groundShrine;
    if (realmId === 'dragon') groundMat = this.mats.groundDragon;
    else if (realmId === 'frost') groundMat = this.mats.groundFrost;
    else if (realmId === 'verdant') groundMat = this.mats.groundVerdant;

    const ground = new THREE.Mesh(this.geos.ground, groundMat);
    group.add(ground);

    const colliders = [];
    const chunkDestructibles = [];
    const chunkAnimated = [];

    const addCollider = (lx, lz, radius) => {
      colliders.push({ x: wx + lx, z: wz + lz, radius });
    };

    const isBlocked = (lx, lz, pad) => {
      const gx = wx + lx;
      const gz = wz + lz;
      if (gx * gx + gz * gz < 22) return true;
      for (let i = 0; i < colliders.length; i++) {
        const dx = gx - colliders[i].x;
        const dz = gz - colliders[i].z;
        const minD = colliders[i].radius + pad;
        if (dx * dx + dz * dz < minD * minD) return true;
      }
      return false;
    };

    // Heroic Spawn Landmark at chunk (0, 0) customized for EVERY Realm!
    if (cx === 0 && cz === 0) {
      const padEdgeMat =
        realmId === 'dragon'
          ? this.mats.neonGold
          : realmId === 'frost'
            ? this.mats.neonIce
            : realmId === 'verdant'
              ? this.mats.neonEmerald
              : this.mats.neonCyan;
      const padEdge = new THREE.Mesh(this.geos.padEdge, padEdgeMat);
      padEdge.position.set(0, 0.02, 0);
      group.add(padEdge);
      const pad = new THREE.Mesh(this.geos.pad, this.mats.darkMetal);
      pad.position.set(0, 0.06, 0);
      group.add(pad);

      if (realmId === 'shrine') {
        this._addToriiGate(group, 0, -7.0, 0, addCollider, false);
        this._addLantern(group, -5.5, -4.5, this.mats.neonAmber, addCollider);
        this._addLantern(group, 5.5, -4.5, this.mats.neonAmber, addCollider);
        this._addSakuraTree(group, -10.5, -8.5, wx, wz, rng, addCollider, chunkAnimated);
        this._addSakuraTree(group, 10.5, -7.5, wx, wz, rng, addCollider, chunkAnimated);
        this._addHoloBanner(group, -7.4, 4.5, 0, addCollider, chunkAnimated);
        this._addHoloBanner(group, 7.4, 4.5, 1, addCollider, chunkAnimated);
      } else if (realmId === 'dragon') {
        this._addToriiGate(group, 0, -7.2, 0, addCollider, true); // Gilded Crimson Imperial Arch!
        this._addDragonBrazier(group, -5.5, -4.2, addCollider, chunkAnimated);
        this._addDragonBrazier(group, 5.5, -4.2, addCollider, chunkAnimated);
        this._addDragonPillar(group, -10.0, -7.5, addCollider, chunkAnimated);
        this._addDragonPillar(group, 10.0, -7.5, addCollider, chunkAnimated);
        this._addHoloBanner(group, -7.4, 4.5, 2, addCollider, chunkAnimated);
        this._addHoloBanner(group, 7.4, 4.5, 2, addCollider, chunkAnimated);
      } else if (realmId === 'frost') {
        this._addIceSpireCluster(group, -8.8, -7.2, rng, addCollider);
        this._addIceSpireCluster(group, 8.8, -7.2, rng, addCollider);
        this._addFrostCocoon(group, -5.8, -3.5, addCollider, chunkAnimated);
        this._addFrostCocoon(group, 5.8, -3.5, addCollider, chunkAnimated);
        this._addIceSpireCluster(group, 0, -10.5, rng, addCollider);
      } else {
        this._addGiantMushroom(group, -8.8, -7.5, wx, wz, addCollider, chunkAnimated);
        this._addGiantMushroom(group, 8.8, -7.0, wx, wz, addCollider, chunkAnimated);
        this._addBambooCluster(group, -6.8, 5.0, rng, addCollider, chunkAnimated);
        this._addBambooCluster(group, 6.8, 5.0, rng, addCollider, chunkAnimated);
        this._addRuneMonolith(group, 0, -9.2, addCollider, chunkAnimated);
      }

      this._addDataCrate(group, -6.5, 1.5, wx, wz, chunkDestructibles, chunkAnimated);
      this._addDataCrate(group, 6.5, 1.5, wx, wz, chunkDestructibles, chunkAnimated);
    } else {
      // Procedural realm props (lean & readable for high FPS!)
      if (realmId === 'shrine') {
        if (rng() < 0.55) {
          const lx = (rng() - 0.5) * 16;
          const lz = (rng() - 0.5) * 16;
          if (!isBlocked(lx, lz, 4.2)) {
            this._addToriiGate(group, lx, lz, rng() < 0.5 ? 0 : Math.PI * 0.5, addCollider, false);
          }
        }
        for (let i = 0; i < 2; i++) {
          const lx = (rng() - 0.5) * 26;
          const lz = (rng() - 0.5) * 26;
          if (!isBlocked(lx, lz, 3.0)) {
            this._addSakuraTree(group, lx, lz, wx, wz, rng, addCollider, chunkAnimated);
          }
        }
        const lx = (rng() - 0.5) * 24;
        const lz = (rng() - 0.5) * 24;
        if (!isBlocked(lx, lz, 2.2)) {
          this._addLantern(group, lx, lz, rng() < 0.6 ? this.mats.neonAmber : this.mats.neonCrimson, addCollider);
        }
      } else if (realmId === 'dragon') {
        // RED & GOLD IMPERIAL DRAGON CITADEL
        if (rng() < 0.55) {
          const lx = (rng() - 0.5) * 16;
          const lz = (rng() - 0.5) * 16;
          if (!isBlocked(lx, lz, 4.2)) {
            this._addToriiGate(group, lx, lz, rng() < 0.5 ? 0 : Math.PI * 0.5, addCollider, true);
          }
        }
        for (let i = 0; i < 2; i++) {
          const lx = (rng() - 0.5) * 26;
          const lz = (rng() - 0.5) * 26;
          if (!isBlocked(lx, lz, 3.0)) {
            this._addDragonPillar(group, lx, lz, addCollider, chunkAnimated);
          }
        }
        for (let i = 0; i < 2; i++) {
          const lx = (rng() - 0.5) * 26;
          const lz = (rng() - 0.5) * 26;
          if (!isBlocked(lx, lz, 2.2)) {
            this._addDragonBrazier(group, lx, lz, addCollider, chunkAnimated);
          }
        }
      } else if (realmId === 'frost') {
        // SNOWY GLACIAL HIVE
        for (let i = 0; i < 3; i++) {
          const lx = (rng() - 0.5) * 26;
          const lz = (rng() - 0.5) * 26;
          if (!isBlocked(lx, lz, 3.2)) {
            this._addIceSpireCluster(group, lx, lz, rng, addCollider);
          }
        }
        for (let i = 0; i < 2; i++) {
          const lx = (rng() - 0.5) * 25;
          const lz = (rng() - 0.5) * 25;
          if (!isBlocked(lx, lz, 2.5)) {
            this._addFrostCocoon(group, lx, lz, addCollider, chunkAnimated);
          }
        }
      } else {
        // VERDANT EMERALD BIO-GRID
        for (let i = 0; i < 2; i++) {
          const lx = (rng() - 0.5) * 26;
          const lz = (rng() - 0.5) * 26;
          if (!isBlocked(lx, lz, 3.2)) {
            this._addGiantMushroom(group, lx, lz, wx, wz, addCollider, chunkAnimated);
          }
        }
        for (let i = 0; i < 2; i++) {
          const lx = (rng() - 0.5) * 26;
          const lz = (rng() - 0.5) * 26;
          if (!isBlocked(lx, lz, 2.8)) {
            this._addBambooCluster(group, lx, lz, rng, addCollider, chunkAnimated);
          }
        }
        if (rng() < 0.65) {
          const lx = (rng() - 0.5) * 24;
          const lz = (rng() - 0.5) * 24;
          if (!isBlocked(lx, lz, 3.0)) {
            this._addRuneMonolith(group, lx, lz, addCollider, chunkAnimated);
          }
        }
      }

      // 1-2 Supply Crates per chunk
      const crates = rng() < 0.72 ? 1 : 0;
      for (let i = 0; i < crates; i++) {
        const lx = (rng() - 0.5) * 26;
        const lz = (rng() - 0.5) * 26;
        if (!isBlocked(lx, lz, 2.0)) {
          this._addDataCrate(group, lx, lz, wx, wz, chunkDestructibles, chunkAnimated);
        }
      }
    }

    this.root.add(group);
    const chunkData = {
      key: this._chunkKey(cx, cz),
      cx,
      cz,
      group,
      colliders,
      destructibles: chunkDestructibles,
      animated: chunkAnimated,
    };

    for (const d of chunkDestructibles) this.destructibles.push(d);
    for (const a of chunkAnimated) this.animatedProps.push(a);

    return chunkData;
  }

  _addToriiGate(parent, lx, lz, rotY, addCollider, gilded = false) {
    const torii = new THREE.Group();
    torii.position.set(lx, 0, lz);
    torii.rotation.y = rotY;
    const span = 2.5;
    const pillarMat = gilded ? this.mats.dragonPillar : this.mats.toriiWood;
    const capMat = gilded ? this.mats.goldTrim : this.mats.darkMetal;
    const glowMat = gilded ? this.mats.neonGold : this.mats.neonCrimson;

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(this.geos.toriiPillar, pillarMat);
      pillar.position.set(side * span, 3.1, 0);
      torii.add(pillar);
    }

    const topBeam = new THREE.Mesh(this.geos.toriiTopBeam, capMat);
    topBeam.position.set(0, 6.25, 0);
    torii.add(topBeam);

    const midBeam = new THREE.Mesh(this.geos.toriiMidBeam, pillarMat);
    midBeam.position.set(0, 4.95, 0);
    torii.add(midBeam);

    const neon = new THREE.Mesh(this.geos.toriiNeonStrip, glowMat);
    neon.position.set(0, 5.65, 0);
    torii.add(neon);

    parent.add(torii);
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    addCollider(lx - span * cos, lz + span * sin, 0.65);
    addCollider(lx + span * cos, lz - span * sin, 0.65);
  }

  _addLantern(parent, lx, lz, glowMat, addCollider) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    const post = new THREE.Mesh(this.geos.lanternPost, this.mats.stoneDark);
    post.position.y = 0.95;
    g.add(post);
    const core = new THREE.Mesh(this.geos.lanternCore, glowMat);
    core.position.y = 2.1;
    g.add(core);
    const roof = new THREE.Mesh(this.geos.lanternRoof, this.mats.darkMetal);
    roof.position.y = 2.75;
    roof.rotation.y = Math.PI * 0.25;
    g.add(roof);
    parent.add(g);
    addCollider(lx, lz, 0.6);
  }

  _addSakuraTree(parent, lx, lz, wx, wz, rng, addCollider, animatedList) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    g.rotation.y = rng() * Math.PI * 2;
    const trunk = new THREE.Mesh(this.geos.trunk, this.mats.darkMetal);
    trunk.position.y = 1.8;
    g.add(trunk);
    const c1 = new THREE.Mesh(this.geos.canopyLg, this.mats.sakuraBlossom);
    c1.position.set(0, 3.85, 0);
    g.add(c1);
    const c2 = new THREE.Mesh(this.geos.canopyMd, this.mats.sakuraBlossomLight);
    c2.position.set(0.6, 4.65, 0.35);
    g.add(c2);
    animatedList.push({
      type: 'canopyFade',
      worldX: wx + lx,
      worldZ: wz + lz,
      fadedMat: this.mats.sakuraFaded,
      meshes: [
        { mesh: c1, baseMat: this.mats.sakuraBlossom },
        { mesh: c2, baseMat: this.mats.sakuraBlossomLight },
      ],
    });
    parent.add(g);
    addCollider(lx, lz, 0.62);
  }

  _addDragonPillar(parent, lx, lz, addCollider, animatedList) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    const col = new THREE.Mesh(this.geos.dragonPillar, this.mats.dragonPillar);
    col.position.y = 3.4;
    g.add(col);
    const roof = new THREE.Mesh(this.geos.dragonRoof, this.mats.goldTrim);
    roof.position.y = 7.2;
    roof.rotation.y = Math.PI * 0.25;
    g.add(roof);
    const crown = new THREE.Mesh(this.geos.brazierFlame, this.mats.neonGold);
    crown.position.y = 8.15;
    g.add(crown);
    animatedList.push({ type: 'floatSpin', mesh: crown, baseY: 8.15, phase: lx + lz });
    parent.add(g);
    addCollider(lx, lz, 1.0);
  }

  _addDragonBrazier(parent, lx, lz, addCollider, animatedList) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    const bowl = new THREE.Mesh(this.geos.brazierBowl, this.mats.goldTrim);
    bowl.position.y = 0.55;
    g.add(bowl);
    const flame = new THREE.Mesh(this.geos.brazierFlame, this.mats.neonFire);
    flame.position.y = 1.45;
    g.add(flame);
    animatedList.push({ type: 'floatSpin', mesh: flame, baseY: 1.45, phase: lx * 0.7 - lz });
    parent.add(g);
    addCollider(lx, lz, 0.85);
  }

  _addIceSpireCluster(parent, lx, lz, rng, addCollider) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    g.rotation.y = rng() * Math.PI * 2;
    const mound = new THREE.Mesh(this.geos.snowMound, this.mats.snowWhite);
    mound.position.y = 0.22;
    g.add(mound);
    const main = new THREE.Mesh(this.geos.iceSpire, this.mats.iceCrystal);
    main.position.y = 3.2;
    main.rotation.z = (rng() - 0.5) * 0.22;
    g.add(main);
    const sub = new THREE.Mesh(this.geos.iceShardSm, this.mats.neonIce);
    sub.position.set(0.95, 1.5, 0.45);
    sub.rotation.z = -0.35;
    g.add(sub);
    parent.add(g);
    addCollider(lx, lz, 1.35);
  }

  _addFrostCocoon(parent, lx, lz, addCollider, animatedList) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    const pod = new THREE.Mesh(this.geos.hiveCocoon, this.mats.chitinIce);
    pod.position.y = 1.25;
    pod.scale.set(0.9, 1.4, 0.9);
    g.add(pod);
    const glow = new THREE.Mesh(this.geos.brazierFlame, this.mats.neonIce);
    glow.position.y = 2.95;
    g.add(glow);
    animatedList.push({ type: 'floatSpin', mesh: glow, baseY: 2.95, phase: lx + lz });
    parent.add(g);
    addCollider(lx, lz, 1.0);
  }

  _addGiantMushroom(parent, lx, lz, wx, wz, addCollider, animatedList) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    const stem = new THREE.Mesh(this.geos.mushStem, this.mats.mossStone);
    stem.position.y = 1.75;
    g.add(stem);
    const cap = new THREE.Mesh(this.geos.mushCap, this.mats.mushroomCap);
    cap.position.y = 3.85;
    g.add(cap);
    const topGlow = new THREE.Mesh(this.geos.brazierFlame, this.mats.neonLime);
    topGlow.scale.setScalar(0.75);
    topGlow.position.y = 4.75;
    g.add(topGlow);
    animatedList.push({
      type: 'canopyFade',
      worldX: wx + lx,
      worldZ: wz + lz,
      fadedMat: this.mats.mushroomCapFaded,
      meshes: [{ mesh: cap, baseMat: this.mats.mushroomCap }],
    });
    parent.add(g);
    addCollider(lx, lz, 0.72);
  }

  _addBambooCluster(parent, lx, lz, rng, addCollider, animatedList) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + rng() * 0.4;
      const d = 0.3 + rng() * 0.55;
      const stalk = new THREE.Mesh(this.geos.bambooSeg, this.mats.bambooStalk);
      const h = 0.8 + rng() * 0.55;
      stalk.scale.set(1, h, 1);
      stalk.position.set(Math.cos(ang) * d, 2.8 * h, Math.sin(ang) * d);
      g.add(stalk);
    }
    animatedList.push({ type: 'sway', mesh: g, phase: rng() * Math.PI * 2 });
    parent.add(g);
    addCollider(lx, lz, 1.0);
  }

  _addRuneMonolith(parent, lx, lz, addCollider, animatedList) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    const pillar = new THREE.Mesh(this.geos.runePillar, this.mats.mossStone);
    pillar.position.y = 2.9;
    g.add(pillar);
    const ring = new THREE.Mesh(this.geos.runeRing, this.mats.neonEmerald);
    ring.position.y = 6.2;
    ring.rotation.x = Math.PI * 0.5;
    g.add(ring);
    animatedList.push({ type: 'floatSpin', mesh: ring, baseY: 6.2, phase: lx });
    parent.add(g);
    addCollider(lx, lz, 1.15);
  }

  _addHoloBanner(parent, lx, lz, bannerIdx, addCollider, animatedList) {
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(this.geos.bannerPole, this.mats.darkMetal);
    pole.position.y = 2.25;
    g.add(pole);
    const banner = new THREE.Mesh(this.geos.banner, this.mats.banners[bannerIdx % this.mats.banners.length]);
    banner.position.set(0.88, 3.0, 0);
    g.add(banner);
    animatedList.push({ type: 'bannerBob', mesh: banner, baseY: 3.0, phase: lx + lz });
    parent.add(g);
    addCollider(lx, lz, 0.38);
  }

  _addDataCrate(parent, lx, lz, wx, wz, crateList, animatedList) {
    const g = new THREE.Group();
    g.position.set(lx, 0.58, lz);
    g.add(new THREE.Mesh(this.geos.crate, this.mats.dataCrate));
    const ring = new THREE.Mesh(this.geos.crateRing, this.mats.neonAmber);
    g.add(ring);
    parent.add(g);

    const crate = { mesh: g, x: wx + lx, z: wz + lz, radius: 0.9, hp: 24, alive: true };
    crateList.push(crate);
    animatedList.push({ type: 'cratePulse', mesh: ring, owner: crate, phase: lx + lz });
  }

  update(playerX, playerZ, time, dt = 0.016) {
    const pcx = Math.floor((playerX + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const pcz = Math.floor((playerZ + CHUNK_SIZE * 0.5) / CHUNK_SIZE);

    const needed = new Set();
    for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
      for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = this._chunkKey(cx, cz);
        needed.add(key);
        if (!this.chunks.has(key)) {
          this.chunks.set(key, this._buildChunk(cx, cz));
        }
      }
    }

    let pruned = false;
    for (const [key, chunk] of this.chunks.entries()) {
      if (!needed.has(key)) {
        this.root.remove(chunk.group);
        this.chunks.delete(key);
        pruned = true;
      }
    }

    if (pruned) {
      this.destructibles = [];
      this.animatedProps = [];
      for (const chunk of this.chunks.values()) {
        for (const d of chunk.destructibles) if (d.alive) this.destructibles.push(d);
        for (const a of chunk.animated) this.animatedProps.push(a);
      }
    }

    for (let i = 0; i < this.animatedProps.length; i++) {
      const item = this.animatedProps[i];
      if (item.type === 'floatSpin') {
        item.mesh.position.y = item.baseY + Math.sin(time * 2.4 + item.phase) * 0.22;
        item.mesh.rotation.y = time * 1.5 + item.phase;
      } else if (item.type === 'sway') {
        item.mesh.rotation.z = Math.sin(time * 1.6 + item.phase) * 0.035;
      } else if (item.type === 'bannerBob') {
        item.mesh.position.y = item.baseY + Math.sin(time * 3.0 + item.phase) * 0.08;
      } else if (item.type === 'cratePulse' && item.owner.alive) {
        item.mesh.rotation.y = time * 1.8 + item.phase;
      } else if (item.type === 'canopyFade') {
        const dz = item.worldZ - playerZ;
        const dx = Math.abs(item.worldX - playerX);
        const occluding = dz > -0.6 && dz < 6.4 && dx < 3.4;
        for (let m = 0; m < item.meshes.length; m++) {
          item.meshes[m].mesh.material = occluding ? item.fadedMat : item.meshes[m].baseMat;
        }
      }
    }

    // Skybox & Realm-Themed Ambient Weather!
    this.skyGroup.position.set(playerX, 0, playerZ);
    this.skyHalo.rotation.z = 0.25 + time * 0.08;

    const halfSpan = 28;
    const span = halfSpan * 2;
    const isEmbers = this.realm.weatherPrimary === 'embers';
    const isFireflies = this.realm.weatherPrimary === 'fireflies';
    const isSnow = this.realm.weatherPrimary === 'snow';

    for (let i = 0; i < this.weatherA.length; i++) {
      const p = this.weatherA[i];
      if (isEmbers) {
        p.x += Math.sin(time * 2.2 + p.phase) * 0.9 * dt;
        p.y += (1.9 + (i % 3) * 0.5) * dt;
        p.z += Math.cos(time * 1.8 + p.phase) * 0.7 * dt;
        if (p.y > 14) p.y = 0.2;
      } else if (isFireflies) {
        p.x += Math.sin(time * 1.6 + p.phase) * 1.2 * dt;
        p.y += Math.sin(time * 2.5 + p.phase * 1.7) * 0.8 * dt;
        p.z += Math.cos(time * 1.4 + p.phase) * 1.2 * dt;
        if (p.y < 0.5) p.y = 2.0;
        if (p.y > 10) p.y = 4.0;
      } else {
        // Petals or Snowflakes falling cleanly!
        p.x += (p.vx + Math.sin(time * 1.8 + p.phase) * 0.7) * dt;
        p.y += (isSnow ? p.vy * 1.6 : p.vy) * dt;
        p.z += (p.vz + Math.cos(time * 1.5 + p.phase) * 0.5) * dt;
        if (p.y < 0.1) p.y += 14;
      }

      p.x = ((((p.x - playerX + halfSpan) % span) + span) % span) - halfSpan + playerX;
      p.z = ((((p.z - playerZ + halfSpan) % span) + span) % span) - halfSpan + playerZ;

      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(time * 2 + p.phase, time * 1.5, 0);
      this._dummy.scale.setScalar(isSnow ? 1.15 : 1.0);
      this._dummy.updateMatrix();
      this.weatherAMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.weatherAMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.weatherB.length; i++) {
      const r = this.weatherB[i];
      if (isEmbers || isFireflies) {
        r.y += r.speed * 0.16 * dt;
        if (r.y > 16) r.y = 0.2;
      } else {
        r.y -= r.speed * (isSnow ? 0.55 : 1.0) * dt;
        if (r.y < 0) r.y += 17;
      }
      r.x = ((((r.x - playerX + halfSpan) % span) + span) % span) - halfSpan + playerX;
      r.z = ((((r.z - playerZ + halfSpan) % span) + span) % span) - halfSpan + playerZ;

      this._dummy.position.set(r.x, r.y, r.z);
      this._dummy.rotation.set(0, 0, isSnow ? 0.22 : 0.08);
      this._dummy.scale.set(1, isEmbers || isFireflies || isSnow ? 0.22 : 1.0, 1);
      this._dummy.updateMatrix();
      this.weatherBMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.weatherBMesh.instanceMatrix.needsUpdate = true;
  }

  resolveCircleCollision(x, z, radius) {
    const pcx = Math.floor((x + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const pcz = Math.floor((z + CHUNK_SIZE * 0.5) / CHUNK_SIZE);

    let rx = x;
    let rz = z;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const chunk = this.chunks.get(this._chunkKey(pcx + dx, pcz + dz));
        if (!chunk) continue;
        const cols = chunk.colliders;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          const ox = rx - c.x;
          const oz = rz - c.z;
          const minDist = radius + c.radius;
          const distSq = ox * ox + oz * oz;
          if (distSq < minDist * minDist && distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = minDist - dist;
            rx += (ox / dist) * push;
            rz += (oz / dist) * push;
          }
        }
      }
    }
    return { x: rx, z: rz };
  }

  hitsCollider(x, z, radius = 0.25) {
    const pcx = Math.floor((x + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const pcz = Math.floor((z + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const chunk = this.chunks.get(this._chunkKey(pcx + dx, pcz + dz));
        if (!chunk) continue;
        const cols = chunk.colliders;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          const ox = x - c.x;
          const oz = z - c.z;
          const minDist = radius + c.radius;
          if (ox * ox + oz * oz < minDist * minDist) return true;
        }
      }
    }
    return false;
  }
}
