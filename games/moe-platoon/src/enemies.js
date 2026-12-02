import * as THREE from 'three';
import { createAnimeToonMaterial, makeOutlinedMesh, computeSmoothOutlineNormals, toonConfig } from './toon.js';
import { mergeStaticGeometries, getBlobShadowTexture } from './geoUtils.js';
import { clampPositionToFairway } from './missions.js';

/**
 * THE BUG LEGION — Tuned Tactical Pacing, Golf-Course Encounter Director,
 * Destructible Hive Spires, Broodlord Boss, Training Drones & Lock-On Targeting!
 */
export const BUG_SPECS = {
  shock: {
    label: 'SHOCK BUG',
    maxHp: 34,
    speed: 3.9,
    radius: 0.95,
    hoverY: 0,
    contactDmg: 9,
    score: 100,
  },
  swarmer: {
    label: 'CHITIN SWARMER',
    maxHp: 18,
    speed: 5.0,
    radius: 0.68,
    hoverY: 0,
    contactDmg: 5,
    score: 50,
  },
  spitter: {
    label: 'VENOM SPITTER',
    maxHp: 46,
    speed: 2.35,
    radius: 1.05,
    hoverY: 0,
    contactDmg: 8,
    score: 160,
  },
  bomber: {
    label: 'VOLATILE BOMBER',
    maxHp: 42,
    speed: 4.35,
    radius: 1.15,
    hoverY: 0,
    contactDmg: 22,
    score: 190,
  },
  heavy: {
    label: 'GOLIATH HEAVY',
    maxHp: 145,
    speed: 2.1,
    radius: 1.65,
    hoverY: 0,
    contactDmg: 20,
    score: 300,
  },
  artillery: {
    label: 'MORTAR TICK',
    maxHp: 68,
    speed: 1.75,
    radius: 1.25,
    hoverY: 0,
    contactDmg: 10,
    score: 220,
  },
  flier: {
    label: 'WASP FLIER',
    maxHp: 40,
    speed: 4.6,
    radius: 1.20,
    hoverY: 3.2,
    contactDmg: 10,
    score: 180,
  },
  stalker: {
    label: 'STALKER MANTIS',
    maxHp: 54,
    speed: 4.7,
    radius: 1.15,
    hoverY: 0,
    contactDmg: 15,
    score: 260,
  },
  boss: {
    label: 'BROODLORD GOLIATH',
    maxHp: 460,
    speed: 2.15,
    radius: 2.65,
    hoverY: 0,
    contactDmg: 26,
    score: 1000,
  },
  hive: {
    label: 'CHITIN HIVE SPIRE',
    maxHp: 170,
    speed: 0,
    radius: 2.1,
    hoverY: 0,
    contactDmg: 0,
    score: 400,
  },
  drone: {
    label: 'TARGET DRONE',
    maxHp: 28,
    speed: 2.4,
    radius: 1.15,
    hoverY: 3.2,
    contactDmg: 0,
    score: 0,
  },
  dummy: {
    label: 'RANGE TARGET',
    maxHp: 30,
    speed: 0,
    radius: 1.05,
    hoverY: 0,
    contactDmg: 0,
    score: 0,
  },
};

export class BugLegionManager {
  constructor(scene, vfx, audio) {
    this.scene = scene;
    this.vfx = vfx;
    this.audio = audio;

    this.root = new THREE.Group();
    this.root.name = 'BugLegion';
    scene.add(this.root);

    this.course = null;
    this.spine = null;
    this.bugs = [];
    this.hives = [];
    this.encounters = [];
    this.burrowMounds = [];
    this.respawnQueue = []; // For Training Base practice drones & targets
    this.enemyShots = [];
    this.telegraphs = [];
    this.pickups = [];

    this.lockedTarget = null;
    this.kills = 0;
    this.missionElapsed = 0;
    this.missionCleared = false;
    this.bannerText = '';
    this.bannerSub = '';
    this.bannerTimer = 0;

    // Pre-merged ultra-low-poly shared geometries (cuts bug draw calls by 60%+!)
    const _mObj = new THREE.Object3D();
    const m4 = (px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
      _mObj.position.set(px, py, pz);
      _mObj.rotation.set(rx, ry, rz);
      _mObj.scale.set(sx, sy, sz);
      _mObj.updateMatrix();
      return _mObj.matrix.clone();
    };

    const gShockBody = new THREE.DodecahedronGeometry(0.62, 0);
    const gShockAbd = new THREE.ConeGeometry(0.58, 1.28, 6);
    gShockAbd.rotateX(-Math.PI * 0.5);
    const gPincer = new THREE.ConeGeometry(0.14, 0.92, 5);
    gPincer.rotateX(Math.PI * 0.5);
    const gSpike = new THREE.ConeGeometry(0.11, 0.56, 4);
    const gLeg = new THREE.BoxGeometry(0.11, 0.68, 0.11);
    const gEye = new THREE.BoxGeometry(0.11, 0.09, 0.11);

    const gHeavyShield = new THREE.BoxGeometry(1.78, 1.08, 0.48);
    const gHeavyHorn = new THREE.ConeGeometry(0.24, 1.25, 6);
    gHeavyHorn.rotateX(Math.PI * 0.35);

    const gStalkerTorso = new THREE.ConeGeometry(0.46, 1.65, 5);
    const gScythe = new THREE.ConeGeometry(0.13, 1.35, 4);
    gScythe.rotateX(Math.PI * 0.42);

    const gHiveBase = new THREE.ConeGeometry(1.85, 4.2, 7);
    const gHivePod = new THREE.DodecahedronGeometry(0.75, 0);
    const gDummyBoard = new THREE.BoxGeometry(1.35, 1.65, 0.24);
    const gDummyPost = new THREE.BoxGeometry(0.22, 0.8, 0.22);

    const gRepairCrossA = new THREE.BoxGeometry(0.46, 0.16, 0.88);
    const gRepairCrossB = new THREE.BoxGeometry(0.16, 0.46, 0.88);

    this.geos = {
      shockBody: gShockBody,
      // Terrifying serrated dorsal spikes + oversized scythe mandibles merged into 1 draw call!
      shockRed: mergeStaticGeometries([
        { geo: gShockAbd, matrix: m4(0, 0.62, -0.74) },
        { geo: gPincer, matrix: m4(-0.36, 0.48, 0.98, 0.1, 0.32, 0) },
        { geo: gPincer, matrix: m4(+0.36, 0.48, 0.98, 0.1, -0.32, 0) },
        { geo: gSpike, matrix: m4(0, 1.06, 0.12, -0.32, 0, 0) },
        { geo: gSpike, matrix: m4(0, 0.98, -0.36, -0.45, 0, 0) },
      ]),
      // Creepy 4-eye arachnid cluster!
      shockEyes: mergeStaticGeometries([
        { geo: gEye, matrix: m4(-0.18, 0.74, 0.66) },
        { geo: gEye, matrix: m4(+0.18, 0.74, 0.66) },
        { geo: gEye, matrix: m4(-0.32, 0.68, 0.58, 0, 0, 0, 0.75, 0.75, 0.75) },
        { geo: gEye, matrix: m4(+0.32, 0.68, 0.58, 0, 0, 0, 0.75, 0.75, 0.75) },
      ]),
      shockLegs: mergeStaticGeometries([
        { geo: gLeg, matrix: m4(-0.74, 0.34, -0.34, 0, 0, -0.62) },
        { geo: gLeg, matrix: m4(-0.78, 0.34, +0.04, 0, 0, -0.58) },
        { geo: gLeg, matrix: m4(-0.72, 0.34, +0.38, 0, 0, -0.52) },
        { geo: gLeg, matrix: m4(+0.74, 0.34, -0.34, 0, 0, +0.62) },
        { geo: gLeg, matrix: m4(+0.78, 0.34, +0.04, 0, 0, +0.58) },
        { geo: gLeg, matrix: m4(+0.72, 0.34, +0.38, 0, 0, +0.52) },
      ]),

      heavyShell: computeSmoothOutlineNormals(new THREE.DodecahedronGeometry(1.18, 0)),
      heavyArmor: computeSmoothOutlineNormals(mergeStaticGeometries([
        { geo: gHeavyShield, matrix: m4(0, 0.86, 1.25, 0.26, 0, 0) },
        { geo: gHeavyHorn, matrix: m4(0, 1.12, 1.78) },
        { geo: gSpike, matrix: m4(-0.55, 1.85, 0.1, -0.2, 0, 0.28, 1.5, 1.6, 1.5) },
        { geo: gSpike, matrix: m4(+0.55, 1.85, 0.1, -0.2, 0, -0.28, 1.5, 1.6, 1.5) },
      ])),
      heavyWeak: new THREE.SphereGeometry(0.68, 8, 6),
      heavyEyes: mergeStaticGeometries([
        { geo: gEye, matrix: m4(-0.48, 1.06, 1.38, 0, 0, 0, 1.2, 1.1, 1.1) },
        { geo: gEye, matrix: m4(+0.48, 1.06, 1.38, 0, 0, 0, 1.2, 1.1, 1.1) },
        { geo: gEye, matrix: m4(-0.72, 0.98, 1.32, 0, 0, 0, 0.85, 0.85, 0.85) },
        { geo: gEye, matrix: m4(+0.72, 0.98, 1.32, 0, 0, 0, 0.85, 0.85, 0.85) },
      ]),
      heavyLegs: mergeStaticGeometries([
        { geo: gLeg, matrix: m4(-1.28, 0.42, -0.65, 0, 0, -0.42, 1.8, 1.45, 1.8) },
        { geo: gLeg, matrix: m4(-1.28, 0.42, +0.10, 0, 0, -0.42, 1.8, 1.45, 1.8) },
        { geo: gLeg, matrix: m4(-1.28, 0.42, +0.75, 0, 0, -0.42, 1.8, 1.45, 1.8) },
        { geo: gLeg, matrix: m4(+1.28, 0.42, -0.65, 0, 0, +0.42, 1.8, 1.45, 1.8) },
        { geo: gLeg, matrix: m4(+1.28, 0.42, +0.10, 0, 0, +0.42, 1.8, 1.45, 1.8) },
        { geo: gLeg, matrix: m4(+1.28, 0.42, +0.75, 0, 0, +0.42, 1.8, 1.45, 1.8) },
      ]),

      // Terrifying Pale-Bone & Crimson Scythe STALKER MANTIS!
      stalkerBody: computeSmoothOutlineNormals(mergeStaticGeometries([
        { geo: gStalkerTorso, matrix: m4(0, 1.35, 0.1, 0.35, 0, 0) },
        { geo: gShockAbd, matrix: m4(0, 0.92, -0.85, 0.25, 0, 0, 0.85, 0.85, 1.2) },
      ])),
      stalkerBlades: computeSmoothOutlineNormals(mergeStaticGeometries([
        { geo: gScythe, matrix: m4(-0.68, 1.15, 0.88, 0.2, 0.25, 0.28) },
        { geo: gScythe, matrix: m4(+0.68, 1.15, 0.88, 0.2, -0.25, -0.28) },
        { geo: gSpike, matrix: m4(0, 2.08, 0.35, -0.25, 0, 0, 1.1, 1.3, 1.1) },
      ])),
      stalkerEyes: mergeStaticGeometries([
        { geo: gEye, matrix: m4(-0.18, 1.88, 0.56) },
        { geo: gEye, matrix: m4(+0.18, 1.88, 0.56) },
        { geo: gEye, matrix: m4(-0.28, 1.80, 0.52, 0, 0, 0, 0.75, 0.75, 0.75) },
        { geo: gEye, matrix: m4(+0.28, 1.80, 0.52, 0, 0, 0, 0.75, 0.75, 0.75) },
      ]),
      stalkerLegs: mergeStaticGeometries([
        { geo: gLeg, matrix: m4(-0.78, 0.55, -0.25, 0, 0, -0.45, 1.0, 1.75, 1.0) },
        { geo: gLeg, matrix: m4(-0.75, 0.55, +0.35, 0, 0, -0.40, 1.0, 1.75, 1.0) },
        { geo: gLeg, matrix: m4(+0.78, 0.55, -0.25, 0, 0, +0.45, 1.0, 1.75, 1.0) },
        { geo: gLeg, matrix: m4(+0.75, 0.55, +0.35, 0, 0, +0.40, 1.0, 1.75, 1.0) },
      ]),

      bossCrown: computeSmoothOutlineNormals(mergeStaticGeometries([
        { geo: gHeavyHorn, matrix: m4(-0.75, 1.48, 0.95, 0.2, -0.35, 0.45, 1.1, 1.2, 1.1) },
        { geo: gHeavyHorn, matrix: m4(+0.75, 1.48, 0.95, 0.2, +0.35, -0.45, 1.1, 1.2, 1.1) },
        { geo: gHeavyHorn, matrix: m4(0, 1.62, 1.45, 0.15, 0, 0, 1.3, 1.45, 1.3) },
      ])),

      artBody: computeSmoothOutlineNormals(new THREE.BoxGeometry(1.35, 0.65, 1.45)),
      artSac: computeSmoothOutlineNormals(new THREE.DodecahedronGeometry(0.86, 0)),
      artEyes: mergeStaticGeometries([
        { geo: gEye, matrix: m4(-0.36, 0.72, 0.75) },
        { geo: gEye, matrix: m4(+0.36, 0.72, 0.75) },
      ]),
      artLegs: mergeStaticGeometries([
        { geo: gLeg, matrix: m4(-0.92, 0.34, -0.55, 0, 0, -0.68, 1.5, 1.3, 1.5) },
        { geo: gLeg, matrix: m4(-0.92, 0.34, +0.55, 0, 0, -0.68, 1.5, 1.3, 1.5) },
        { geo: gLeg, matrix: m4(+0.92, 0.34, -0.55, 0, 0, +0.68, 1.5, 1.3, 1.5) },
        { geo: gLeg, matrix: m4(+0.92, 0.34, +0.55, 0, 0, +0.68, 1.5, 1.3, 1.5) },
      ]),

      flierBody: new THREE.ConeGeometry(0.42, 1.55, 6),
      flierTail: gShockAbd,
      flierWing: new THREE.PlaneGeometry(1.65, 0.58),

      hiveSpire: computeSmoothOutlineNormals(mergeStaticGeometries([
        { geo: gHiveBase, matrix: m4(0, 2.1, 0) },
        { geo: gHiveBase, matrix: m4(-1.05, 1.35, 0.4, 0.15, 0, 0.32, 0.55, 0.62, 0.55) },
        { geo: gHiveBase, matrix: m4(+1.05, 1.40, -0.35, -0.12, 0, -0.28, 0.52, 0.68, 0.52) },
      ])),
      hiveSacs: mergeStaticGeometries([
        { geo: gHivePod, matrix: m4(0, 2.3, 0.92, 0, 0, 0, 0.9, 1.15, 0.85) },
        { geo: gHivePod, matrix: m4(-0.85, 1.55, -0.65, 0, 0, 0, 0.8, 0.95, 0.8) },
        { geo: gHivePod, matrix: m4(+0.85, 1.75, 0.45, 0, 0, 0, 0.78, 0.92, 0.78) },
      ]),

      droneCore: computeSmoothOutlineNormals(new THREE.OctahedronGeometry(0.68, 0)),
      droneRing: new THREE.TorusGeometry(0.96, 0.08, 6, 14),
      dummyMesh: computeSmoothOutlineNormals(mergeStaticGeometries([
        { geo: gDummyPost, matrix: m4(0, 0.4, 0) },
        { geo: gDummyBoard, matrix: m4(0, 1.38, 0) },
      ])),

      hpBg: new THREE.PlaneGeometry(1.5, 0.17),
      hpFill: new THREE.PlaneGeometry(1.42, 0.11),

      acidGlob: new THREE.DodecahedronGeometry(0.32, 0),
      venomBolt: new THREE.ConeGeometry(0.18, 0.95, 5),
      dart: new THREE.ConeGeometry(0.14, 0.85, 5),
      dangerRing: new THREE.RingGeometry(0.82, 1.0, 18),
      dangerFill: new THREE.CircleGeometry(0.95, 18),

      bomberSac: new THREE.DodecahedronGeometry(0.92, 0),
      spitterHood: computeSmoothOutlineNormals(new THREE.ConeGeometry(0.75, 1.25, 6)),

      repairBox: new THREE.BoxGeometry(0.82, 0.62, 0.82),
      repairCross: mergeStaticGeometries([{ geo: gRepairCrossA }, { geo: gRepairCrossB }]),
    };
    this.geos.flierBody.rotateX(-Math.PI * 0.5);
    this.geos.droneRing.rotateX(Math.PI * 0.5);
    this.geos.venomBolt.rotateX(Math.PI * 0.5);
    this.geos.dart.rotateX(Math.PI * 0.5);
    this.geos.spitterHood.rotateX(Math.PI * 0.28);
    this.geos.dangerRing.rotateX(-Math.PI * 0.5);
    this.geos.dangerFill.rotateX(-Math.PI * 0.5);

    gPincer.dispose(); gSpike.dispose(); gLeg.dispose(); gEye.dispose(); gHeavyShield.dispose(); gHeavyHorn.dispose();
    gStalkerTorso.dispose(); gScythe.dispose();
    gHiveBase.dispose(); gHivePod.dispose(); gDummyBoard.dispose(); gDummyPost.dispose();
    gRepairCrossA.dispose(); gRepairCrossB.dispose();

    // Shared cel-shaded materials (Stark dark predator palettes!)
    this.mats = {
      hitFlash: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      shockChitin: createAnimeToonMaterial({ color: 0x201824, gradient: 'darkArmor' }),
      shockAccent: createAnimeToonMaterial({ color: 0xc92836, gradient: 'armor' }),
      eyeGlow: new THREE.MeshBasicMaterial({ color: 0xffc83d }),
      stalkerEye: new THREE.MeshBasicMaterial({ color: 0xff3b4e }),

      stalkerBone: createAnimeToonMaterial({ color: 0xcec4b4, gradient: 'armor' }),
      stalkerBlade: createAnimeToonMaterial({ color: 0xb52438, gradient: 'darkArmor' }),

      swarmerShell: createAnimeToonMaterial({ color: 0x3b4a2b, gradient: 'darkArmor' }),
      swarmerAccent: createAnimeToonMaterial({ color: 0xb2d959, gradient: 'armor' }),

      spitterChitin: createAnimeToonMaterial({ color: 0x2c1f3a, gradient: 'darkArmor' }),
      spitterVenom: createAnimeToonMaterial({ color: 0xd93be8, emissive: 0x8c1ca0, emissiveIntensity: 0.55, gradient: 'skin' }),
      venomBolt: new THREE.MeshBasicMaterial({ color: 0xf06bff }),

      bomberChitin: createAnimeToonMaterial({ color: 0x2a1c19, gradient: 'darkArmor' }),
      bomberSac: createAnimeToonMaterial({ color: 0xff6224, emissive: 0xd6360a, emissiveIntensity: 0.65, gradient: 'skin' }),

      heavyArmor: createAnimeToonMaterial({ color: 0x4a392d, gradient: 'darkArmor' }),
      heavyPlate: createAnimeToonMaterial({ color: 0x352920, gradient: 'darkArmor' }),
      heavyWeak: createAnimeToonMaterial({ color: 0xf29a2e, emissive: 0xc96210, emissiveIntensity: 0.45, gradient: 'skin' }),

      bossShell: createAnimeToonMaterial({ color: 0x331d22, gradient: 'darkArmor' }),
      bossCrown: createAnimeToonMaterial({ color: 0xdba030, gradient: 'armor' }),

      artChitin: createAnimeToonMaterial({ color: 0x37402f, gradient: 'darkArmor' }),
      artSac: createAnimeToonMaterial({ color: 0x8de835, emissive: 0x4ca614, emissiveIntensity: 0.42, gradient: 'skin' }),

      flierBody: createAnimeToonMaterial({ color: 0x3e2f56, gradient: 'darkArmor' }),
      flierStripe: createAnimeToonMaterial({ color: 0xf2ba32, gradient: 'skin' }),
      flierWing: new THREE.MeshBasicMaterial({ color: 0xdceeff, transparent: true, opacity: 0.62, side: THREE.DoubleSide }),

      hiveChitin: createAnimeToonMaterial({ color: 0x3b2636, gradient: 'darkArmor' }),
      hiveGlow: createAnimeToonMaterial({ color: 0xf25b44, emissive: 0xb8271a, emissiveIntensity: 0.55, gradient: 'skin' }),

      droneOrange: createAnimeToonMaterial({ color: 0xd97d2b, gradient: 'armor' }),
      droneTrim: createAnimeToonMaterial({ color: 0xebe3cf, gradient: 'skin' }),
      dummyMat: createAnimeToonMaterial({ color: 0xd4c6a8, gradient: 'armor' }),

      acidGlob: new THREE.MeshBasicMaterial({ color: 0xa6ff47 }),
      dart: new THREE.MeshBasicMaterial({ color: 0xffdc5e }),

      hpBg: new THREE.MeshBasicMaterial({ color: 0x16181c, side: THREE.DoubleSide }),
      hpFill: new THREE.MeshBasicMaterial({ color: 0xd94436, side: THREE.DoubleSide }),

      repairGreen: createAnimeToonMaterial({ color: 0x4b8f4c, gradient: 'armor' }),
      repairWhite: new THREE.MeshBasicMaterial({ color: 0xf4f2e8 }),
    };

    // Single InstancedMesh for ALL bug/drone/hive contact shadows (1 draw call for up to 72 units!)
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    shadowGeo.rotateX(-Math.PI * 0.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: getBlobShadowTexture(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.maxShadows = 128;
    this.shadowBatch = new THREE.InstancedMesh(shadowGeo, shadowMat, this.maxShadows);
    this.shadowBatch.count = 0;
    this.shadowBatch.frustumCulled = false;
    this.root.add(this.shadowBatch);
    this._shadowDummy = new THREE.Object3D();

    // Batched Subterranean Burrow Mounds (2 draw calls total for up to 128 burrow holes!)
    const moundGeo = new THREE.CylinderGeometry(0.68, 1.32, 0.36, 7);
    const pitGeo = new THREE.CircleGeometry(0.66, 7);
    pitGeo.rotateX(-Math.PI * 0.5);
    this.burrowMoundMat = createAnimeToonMaterial({ color: 0x52412c, gradient: 'darkArmor' });
    const pitMat = new THREE.MeshBasicMaterial({ color: 0x120f0d, polygonOffset: true, polygonOffsetFactor: -2 });
    this.maxBurrows = 128;
    this.burrowRingBatch = new THREE.InstancedMesh(moundGeo, this.burrowMoundMat, this.maxBurrows);
    this.burrowPitBatch = new THREE.InstancedMesh(pitGeo, pitMat, this.maxBurrows);
    this.burrowRingBatch.count = 0;
    this.burrowPitBatch.count = 0;
    this.burrowRingBatch.frustumCulled = false;
    this.burrowPitBatch.frustumCulled = false;
    this.root.add(this.burrowRingBatch, this.burrowPitBatch);

    this._seg = new THREE.Line3();
    this._closest = new THREE.Vector3();
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
  }

  _buildBugMesh(type) {
    const root = new THREE.Group();
    const bodyGrp = new THREE.Group();
    root.add(bodyGrp);

    const flashMeshes = [];
    const track = (mesh) => {
      flashMeshes.push({ mesh, origMat: mesh.material });
      return mesh;
    };

    let legMesh = null;
    let wings = null;
    let pulseMesh = null;
    let shadowScaleX = 2.0, shadowScaleZ = 2.2;

    if (type === 'shock' || type === 'swarmer') {
      const isSwarm = type === 'swarmer';
      const thorax = track(new THREE.Mesh(this.geos.shockBody, isSwarm ? this.mats.swarmerShell : this.mats.shockChitin));
      thorax.scale.set(1.0, 0.72, 1.15);
      thorax.position.set(0, 0.56, 0.15);
      bodyGrp.add(thorax);

      bodyGrp.add(track(new THREE.Mesh(this.geos.shockRed, isSwarm ? this.mats.swarmerAccent : this.mats.shockAccent)));
      bodyGrp.add(new THREE.Mesh(this.geos.shockEyes, this.mats.eyeGlow));

      legMesh = track(new THREE.Mesh(this.geos.shockLegs, isSwarm ? this.mats.swarmerShell : this.mats.shockChitin));
      bodyGrp.add(legMesh);
      if (isSwarm) bodyGrp.scale.setScalar(0.68);
      shadowScaleX = isSwarm ? 1.25 : 1.9;
      shadowScaleZ = isSwarm ? 1.45 : 2.2;
    } else if (type === 'spitter') {
      const hood = track(makeOutlinedMesh(this.geos.spitterHood, this.mats.spitterChitin, { outline: 0.022, outlineColor: 0x15101c }));
      hood.position.set(0, 0.96, 0.25);
      bodyGrp.add(hood);

      const sac = track(new THREE.Mesh(this.geos.heavyWeak, this.mats.spitterVenom));
      sac.scale.set(0.78, 0.78, 0.92);
      sac.position.set(0, 0.88, -0.55);
      bodyGrp.add(sac);
      pulseMesh = sac;

      bodyGrp.add(new THREE.Mesh(this.geos.shockEyes, this.mats.stalkerEye));
      legMesh = track(new THREE.Mesh(this.geos.shockLegs, this.mats.spitterChitin));
      bodyGrp.add(legMesh);
      shadowScaleX = 2.1; shadowScaleZ = 2.4;
    } else if (type === 'bomber') {
      const thorax = track(new THREE.Mesh(this.geos.shockBody, this.mats.bomberChitin));
      thorax.scale.set(1.05, 0.80, 1.1);
      thorax.position.set(0, 0.58, 0.35);
      bodyGrp.add(thorax);

      const bombSac = track(makeOutlinedMesh(this.geos.bomberSac, this.mats.bomberSac, { outline: 0.026, outlineColor: 0x260c05 }));
      bombSac.scale.set(1.15, 1.05, 1.25);
      bombSac.position.set(0, 1.05, -0.58);
      bodyGrp.add(bombSac);
      pulseMesh = bombSac;

      bodyGrp.add(new THREE.Mesh(this.geos.shockEyes, this.mats.eyeGlow));
      legMesh = track(new THREE.Mesh(this.geos.shockLegs, this.mats.bomberChitin));
      legMesh.scale.set(1.2, 1.15, 1.2);
      bodyGrp.add(legMesh);
      shadowScaleX = 2.4; shadowScaleZ = 2.7;
    } else if (type === 'heavy' || type === 'boss') {
      const isBoss = type === 'boss';
      const shell = track(makeOutlinedMesh(this.geos.heavyShell, isBoss ? this.mats.bossShell : this.mats.heavyArmor, { outline: 0.032, outlineColor: 0x161210 }));
      shell.scale.set(1.15, 0.85, 1.35);
      shell.position.set(0, 0.98, 0.05);
      bodyGrp.add(shell);

      bodyGrp.add(track(makeOutlinedMesh(this.geos.heavyArmor, this.mats.heavyPlate, { outline: 0.025, outlineColor: 0x161210 })));

      if (isBoss) {
        bodyGrp.add(track(makeOutlinedMesh(this.geos.bossCrown, this.mats.bossCrown, { outline: 0.024, outlineColor: 0x161210 })));
        bodyGrp.scale.setScalar(1.62);
      }

      const weak = track(new THREE.Mesh(this.geos.heavyWeak, this.mats.heavyWeak));
      weak.scale.set(1.15, 0.90, 1.1);
      weak.position.set(0, 0.88, -1.28);
      bodyGrp.add(weak);
      pulseMesh = weak;

      bodyGrp.add(new THREE.Mesh(this.geos.heavyEyes, this.mats.eyeGlow));
      legMesh = track(new THREE.Mesh(this.geos.heavyLegs, this.mats.heavyPlate));
      bodyGrp.add(legMesh);
      shadowScaleX = isBoss ? 5.6 : 3.5;
      shadowScaleZ = isBoss ? 6.4 : 4.0;
    } else if (type === 'artillery') {
      const base = track(makeOutlinedMesh(this.geos.artBody, this.mats.artChitin, { outline: 0.024, outlineColor: 0x161a14 }));
      base.position.set(0, 0.55, 0);
      bodyGrp.add(base);

      const sac = track(makeOutlinedMesh(this.geos.artSac, this.mats.artSac, { outline: 0.022, outlineColor: 0x1f3014 }));
      sac.scale.set(1.05, 0.92, 1.25);
      sac.position.set(0, 1.22, -0.25);
      bodyGrp.add(sac);
      pulseMesh = sac;

      bodyGrp.add(new THREE.Mesh(this.geos.artEyes, this.mats.eyeGlow));
      legMesh = track(new THREE.Mesh(this.geos.artLegs, this.mats.artChitin));
      bodyGrp.add(legMesh);
      shadowScaleX = 2.7; shadowScaleZ = 2.9;
    } else if (type === 'stalker') {
      bodyGrp.add(track(makeOutlinedMesh(this.geos.stalkerBody, this.mats.stalkerBone, { outline: 0.024, outlineColor: 0x161214 })));
      bodyGrp.add(track(makeOutlinedMesh(this.geos.stalkerBlades, this.mats.stalkerBlade, { outline: 0.022, outlineColor: 0x161214 })));
      bodyGrp.add(new THREE.Mesh(this.geos.stalkerEyes, this.mats.stalkerEye));
      legMesh = track(new THREE.Mesh(this.geos.stalkerLegs, this.mats.shockChitin));
      bodyGrp.add(legMesh);
      shadowScaleX = 2.3; shadowScaleZ = 2.5;
    } else if (type === 'hive') {
      bodyGrp.add(track(makeOutlinedMesh(this.geos.hiveSpire, this.mats.hiveChitin, { outline: 0.032, outlineColor: 0x181216 })));
      const sacs = track(new THREE.Mesh(this.geos.hiveSacs, this.mats.hiveGlow));
      bodyGrp.add(sacs);
      pulseMesh = sacs;
      shadowScaleX = 4.6; shadowScaleZ = 4.6;
    } else if (type === 'drone') {
      bodyGrp.add(track(makeOutlinedMesh(this.geos.droneCore, this.mats.droneOrange, { outline: 0.022, outlineColor: 0x181915 })));
      bodyGrp.add(track(new THREE.Mesh(this.geos.droneRing, this.mats.droneTrim)));
      shadowScaleX = 2.0; shadowScaleZ = 2.0;
    } else if (type === 'dummy') {
      bodyGrp.add(track(makeOutlinedMesh(this.geos.dummyMesh, this.mats.dummyMat, { outline: 0.022, outlineColor: 0x1b1f18 })));
      const bullseye = new THREE.Mesh(new THREE.CircleGeometry(0.45, 12), this.mats.shockAccent);
      bullseye.position.set(0, 1.38, -0.14);
      bullseye.rotation.y = Math.PI;
      const bullseyeF = bullseye.clone();
      bullseyeF.position.z = 0.14;
      bullseyeF.rotation.y = 0;
      bodyGrp.add(bullseye, bullseyeF);
      shadowScaleX = 1.8; shadowScaleZ = 1.4;
    } else {
      bodyGrp.add(track(new THREE.Mesh(this.geos.flierBody, this.mats.flierBody)));
      const tail = track(new THREE.Mesh(this.geos.flierTail, this.mats.flierStripe));
      tail.scale.set(0.62, 0.62, 0.85);
      tail.position.set(0, -0.1, -0.72);
      bodyGrp.add(tail);

      wings = [];
      for (const s of [-1, 1]) {
        const wPivot = new THREE.Group();
        wPivot.position.set(s * 0.25, 0.22, 0.15);
        const wing = new THREE.Mesh(this.geos.flierWing, this.mats.flierWing);
        wing.position.set(s * 0.82, 0, 0);
        wing.rotation.x = -Math.PI * 0.44;
        wPivot.add(wing);
        bodyGrp.add(wPivot);
        wings.push({ pivot: wPivot, side: s });
      }
      shadowScaleX = 2.2; shadowScaleZ = 2.2;
    }

    const hpGroup = new THREE.Group();
    const hpBg = new THREE.Mesh(this.geos.hpBg, this.mats.hpBg);
    const hpFill = new THREE.Mesh(this.geos.hpFill, this.mats.hpFill);
    hpFill.position.z = 0.01;
    hpGroup.add(hpBg, hpFill);
    hpGroup.visible = false;
    root.add(hpGroup);

    return { root, bodyGrp, flashMeshes, isFlashing: false, legMesh, wings, pulseMesh, hpGroup, hpFill, shadowScaleX, shadowScaleZ };
  }

  spawnBug(type, x, z, { maxHpOverride = null, awake = false, burrowed = false, labelOverride = null } = {}) {
    const spec = BUG_SPECS[type];
    const rig = this._buildBugMesh(type);
    rig.root.position.set(x, 0, z);
    const startBurrowed = burrowed && type !== 'hive' && type !== 'drone' && type !== 'dummy';
    rig.bodyGrp.position.y = startBurrowed ? -2.6 : spec.hoverY;
    rig.root.visible = !startBurrowed;
    this.root.add(rig.root);

    const hp = maxHpOverride || spec.maxHp;
    const bug = {
      type,
      label: labelOverride || spec.label,
      spec,
      rig,
      homeX: x,
      homeZ: z,
      pos: new THREE.Vector3(x, spec.hoverY, z),
      vel: new THREE.Vector3(),
      yaw: Math.PI,
      hp,
      maxHp: hp,
      alive: true,
      awake: awake && !startBurrowed,
      burrowState: startBurrowed ? 'burrowed' : 'surface',
      emergeDelay: 0,
      emergeElapsed: 0,
      emergeDuration: type === 'boss' ? 1.35 : type === 'heavy' ? 1.05 : 0.78,
      eruptedVfx: !startBurrowed,
      midEruptVfx: !startBurrowed,
      hitFlash: 0,
      animPhase: Math.random() * 6.28,
      strafeSign: Math.random() > 0.5 ? 1 : -1,
      attackTimer: 1.8 + Math.random() * 1.8,
      telegraphTimer: 0,
      telegraphActive: false,
      lungeDir: new THREE.Vector3(),
      isPractice: type === 'drone' || type === 'dummy',
      isAirborne: type === 'flier' || type === 'drone',
    };
    this.bugs.push(bug);
    return bug;
  }

  _addBurrowMound(x, z, scale = 1.0) {
    if (this.burrowMounds.length >= this.maxBurrows) return;
    const idx = this.burrowMounds.length;
    const rot = Math.random() * Math.PI * 2;
    this.burrowMounds.push({ x, z, scale, rot });

    this._shadowDummy.position.set(x, 0.14 * scale, z);
    this._shadowDummy.rotation.set(0, rot, 0);
    this._shadowDummy.scale.set(scale, scale, scale);
    this._shadowDummy.updateMatrix();
    this.burrowRingBatch.setMatrixAt(idx, this._shadowDummy.matrix);

    this._shadowDummy.position.set(x, 0.31 * scale, z);
    this._shadowDummy.scale.set(scale, 1, scale);
    this._shadowDummy.updateMatrix();
    this.burrowPitBatch.setMatrixAt(idx, this._shadowDummy.matrix);

    this.burrowRingBatch.count = this.burrowMounds.length;
    this.burrowPitBatch.count = this.burrowMounds.length;
    this.burrowRingBatch.instanceMatrix.needsUpdate = true;
    this.burrowPitBatch.instanceMatrix.needsUpdate = true;
  }

  _triggerEncounter(enc, playerPos = null) {
    if (enc.triggered) return;
    enc.triggered = true;
    let hasBoss = false;

    // Stagger ground-burst emergence so bugs crawl up in terrifying waves instead of popping simultaneously!
    enc.bugs.forEach((eb, i) => {
      if (!eb.alive) return;
      if (eb.type === 'boss') hasBoss = true;
      if (eb.burrowState === 'burrowed') {
        const tierBase = eb.type === 'boss' ? 0.95
          : eb.type === 'heavy' ? 0.55
          : (eb.type === 'artillery' || eb.type === 'spitter') ? 0.35
          : 0.05;
        eb.burrowState = 'emerging';
        eb.emergeDelay = tierBase + (i % 6) * 0.14 + Math.random() * 0.14;
        eb.emergeElapsed = 0;
        eb.eruptedVfx = false;
        eb.midEruptVfx = false;
        if (playerPos) {
          eb.yaw = Math.atan2(playerPos.x - eb.pos.x, playerPos.z - eb.pos.z);
        }
      } else {
        eb.awake = true;
      }
    });

    if (this.audio && this.audio.playBurrowRumble) this.audio.playBurrowRumble(hasBoss);
    if (this.audio && this.audio.playBugScreech) this.audio.playBugScreech(hasBoss);
    if (enc.label) {
      this.bannerText = enc.label;
      this.bannerSub = hasBoss ? 'SEISMIC BREACH // APEX CHITIN EMERGING' : 'GROUND BREACH // BUG WAVE SURFACING';
      this.bannerTimer = 2.2;
    }
  }

  _wakeNearbyEncounters(origin, radius = 36, playerPos = null) {
    for (const enc of this.encounters) {
      if (enc.triggered) continue;
      if (Math.hypot(enc.triggerX - origin.x, enc.triggerZ - origin.z) <= radius) {
        this._triggerEncounter(enc, playerPos || origin);
      }
    }
  }

  clearAll() {
    for (const b of this.bugs) this._removeBugVisual(b);
    this.bugs.length = 0;
    this.hives.length = 0;
    this.encounters.length = 0;
    this.burrowMounds.length = 0;
    this.respawnQueue.length = 0;

    for (const s of this.enemyShots) {
      this.root.remove(s.mesh);
      if (s.telegraph) {
        this.root.remove(s.telegraph.group);
        s.telegraph.ringMat.dispose();
        s.telegraph.fillMat.dispose();
      }
    }
    this.enemyShots.length = 0;
    this.telegraphs.length = 0;

    for (const p of this.pickups) this.root.remove(p.mesh);
    this.pickups.length = 0;

    this.lockedTarget = null;
    this.shadowBatch.count = 0;
    this.shadowBatch.instanceMatrix.needsUpdate = true;
    this.burrowRingBatch.count = 0;
    this.burrowPitBatch.count = 0;
    this.burrowRingBatch.instanceMatrix.needsUpdate = true;
    this.burrowPitBatch.instanceMatrix.needsUpdate = true;
  }

  loadCourse(course) {
    this.clearAll();
    this.course = course;
    this.spine = course.spine;
    this.kills = 0;
    this.missionElapsed = 0;
    this.missionCleared = false;

    const biome = course.biome || 'woodland';
    const moundTint = biome === 'snow' ? 0x8a9aa8
      : biome === 'desert' ? 0xa37e4a
      : biome === 'beachhead' ? 0x998661
      : biome === 'city' ? 0x5c6066
      : 0x54422c;
    this.burrowMoundMat.color.setHex(moundTint);

    // 1. Proving Grounds practice drones & range targets!
    for (const pt of (course.practiceTargets || [])) {
      this.spawnBug(pt.kind, pt.x, pt.z, { awake: true });
    }

    // 2. Destructible Bug Hive Spires
    for (const hv of (course.hives || [])) {
      const b = this.spawnBug('hive', hv.x, hv.z, { maxHpOverride: hv.maxHp, awake: true, labelOverride: hv.label });
      this.hives.push(b);
    }

    // 3. Staged Golf-Course Encounter Waves (BURROWED underground — burst up out of the earth on contact!)
    for (const enc of (course.encounters || [])) {
      const spawned = [];
      for (const [type, bx, bz] of enc.bugs) {
        spawned.push(this.spawnBug(type, bx, bz, { awake: false, burrowed: true }));
      }
      // Diegetic disturbed-earth hint mounds at the ambush center so perceptive drivers read buried nests!
      this._addBurrowMound(enc.triggerX, enc.triggerZ, 1.15);
      if (enc.bugs.length >= 6) {
        this._addBurrowMound(enc.triggerX - 5.2, enc.triggerZ + 3.5, 0.85);
        this._addBurrowMound(enc.triggerX + 5.0, enc.triggerZ - 3.2, 0.85);
      }
      this.encounters.push({
        triggerX: enc.triggerX,
        triggerZ: enc.triggerZ,
        triggerRadius: enc.triggerRadius || 76,
        label: enc.label || '',
        triggered: false,
        bugs: spawned,
      });
    }

    this.bannerText = `${course.code}: ${course.name}`;
    this.bannerSub = course.objectiveTitle;
    this.bannerTimer = 3.4;
  }

  _removeBugVisual(b) {
    b.rig.root.traverse((ch) => {
      if (ch.userData && ch.userData.isOutline) toonConfig.outlineMeshes.delete(ch);
    });
    this.root.remove(b.rig.root);
    if (this.lockedTarget === b) this.lockedTarget = null;
  }

  _spawnRepairPickup(x, z) {
    const grp = new THREE.Group();
    grp.position.set(x, 0.45, z);
    const box = new THREE.Mesh(this.geos.repairBox, this.mats.repairGreen);
    const cross = new THREE.Mesh(this.geos.repairCross, this.mats.repairWhite);
    grp.add(box, cross);
    this.root.add(grp);
    this.pickups.push({ mesh: grp, pos: new THREE.Vector3(x, 0.45, z), age: 0, life: 28 });
  }

  _spawnArtilleryMortar(originPos, targetPos) {
    const tGroup = new THREE.Group();
    tGroup.position.set(targetPos.x, 0.06, targetPos.z);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xde3b3b, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const fillMat = new THREE.MeshBasicMaterial({ color: 0x9eff3b, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    const outer = new THREE.Mesh(this.geos.dangerRing, ringMat);
    const inner = new THREE.Mesh(this.geos.dangerFill, fillMat);
    const blastR = 4.2;
    outer.scale.setScalar(blastR);
    inner.scale.setScalar(0.2);
    tGroup.add(outer, inner);
    this.root.add(tGroup);

    const dist = Math.hypot(targetPos.x - originPos.x, targetPos.z - originPos.z);
    const flightTime = THREE.MathUtils.clamp(1.85 + dist * 0.0115, 2.0, 3.35);
    const gravity = 15.0;
    const vx = (targetPos.x - originPos.x) / flightTime;
    const vz = (targetPos.z - originPos.z) / flightTime;
    const vy = (0.2 - originPos.y + 0.5 * gravity * flightTime * flightTime) / flightTime;

    const glob = new THREE.Mesh(this.geos.acidGlob, this.mats.acidGlob);
    glob.position.copy(originPos);
    this.root.add(glob);

    this.enemyShots.push({
      kind: 'mortar',
      mesh: glob,
      pos: originPos.clone(),
      vel: new THREE.Vector3(vx, vy, vz),
      gravity,
      blastRadius: blastR,
      damage: 16,
      age: 0,
      maxAge: flightTime + 0.18,
      telegraph: { group: tGroup, inner, ringMat, fillMat, blastR, duration: flightTime },
    });
  }

  _spawnFlierDart(originPos, targetPos) {
    const dir = targetPos.clone().sub(originPos).normalize();
    const dart = new THREE.Mesh(this.geos.dart, this.mats.dart);
    dart.position.copy(originPos);
    dart.lookAt(targetPos);
    this.root.add(dart);

    this.enemyShots.push({
      kind: 'dart',
      mesh: dart,
      pos: originPos.clone(),
      vel: dir.multiplyScalar(17.5),
      gravity: 0,
      blastRadius: 1.35,
      damage: 9,
      age: 0,
      maxAge: 2.6,
      telegraph: null,
    });
  }

  _spawnVenomBolt(originPos, targetPos) {
    const dx = targetPos.x - originPos.x;
    const dz = targetPos.z - originPos.z;
    const horiz = Math.hypot(dx, dz) || 1;
    const speed = 27.5;
    const gravity = 0.85;
    const tFlight = Math.min(4.6, horiz / speed);
    const vx = (dx / horiz) * speed;
    const vz = (dz / horiz) * speed;
    const vy = (targetPos.y - originPos.y + 0.5 * gravity * tFlight * tFlight) / Math.max(0.15, tFlight);

    const bolt = new THREE.Mesh(this.geos.venomBolt, this.mats.venomBolt);
    bolt.position.copy(originPos);
    bolt.lookAt(targetPos);
    this.root.add(bolt);

    this.enemyShots.push({
      kind: 'venom',
      mesh: bolt,
      pos: originPos.clone(),
      vel: new THREE.Vector3(vx, vy, vz),
      gravity,
      blastRadius: 1.5,
      damage: 12,
      age: 0,
      maxAge: 4.8,
      telegraph: null,
    });
  }

  // =========================================================================
  // BALLISTIC SIGHT LOCK, POINT-BLANK ASSIST & AUTOMATED POINT-DEFENSE SCAN
  // =========================================================================
  cycleLock(playerPos, turretWorldYaw, maxRange = 58) {
    const fx = Math.sin(turretWorldYaw);
    const fz = Math.cos(turretWorldYaw);

    const candidates = [];
    for (const b of this.bugs) {
      if (!b.alive || b.burrowState === 'burrowed') continue;
      const dx = b.pos.x - playerPos.x;
      const dz = b.pos.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxRange || dist < 0.8) continue;
      const dot = (dx * fx + dz * fz) / Math.max(0.01, dist);
      // Score prefers close urgent threats (<15m), airborne targets, and targets near reticle!
      let score = dist - dot * 26;
      if (dist < 15.0) score -= 26;
      if (b.isAirborne) score -= 22;
      if (b.type === 'boss') score -= 18;
      if (b.type === 'hive') score -= 10;
      candidates.push({ bug: b, score });
    }

    if (candidates.length === 0) {
      this.lockedTarget = null;
      return null;
    }

    candidates.sort((a, b) => a.score - b.score);
    if (!this.lockedTarget || !this.lockedTarget.alive) {
      this.lockedTarget = candidates[0].bug;
      return this.lockedTarget;
    }

    const curIdx = candidates.findIndex((c) => c.bug === this.lockedTarget);
    if (curIdx === -1) {
      this.lockedTarget = candidates[0].bug;
    } else if (candidates.length === 1) {
      // Pressing Q again when only 1 target toggles lock cleanly off
      this.lockedTarget = null;
    } else {
      this.lockedTarget = candidates[(curIdx + 1) % candidates.length].bug;
    }
    return this.lockedTarget;
  }

  clearLock() {
    this.lockedTarget = null;
  }

  /**
   * Computes exact 3D predictive aim yaw, elevation pitch & target lead world point for a Locked Target!
   */
  getLockAimSolution(muzzlePos, shellSpeed = 48, shellGravity = 8.4) {
    const b = this.lockedTarget;
    if (!b || !b.alive) return null;

    const targetY = b.pos.y + (b.isAirborne ? 0.0 : b.type === 'hive' ? 2.0 : b.type === 'boss' ? 1.5 : 0.85);
    const dx0 = b.pos.x - muzzlePos.x;
    const dy0 = targetY - muzzlePos.y;
    const dz0 = b.pos.z - muzzlePos.z;
    const dist = Math.hypot(dx0, dy0, dz0) || 1;
    const tFlight = Math.min(1.6, dist / Math.max(20, shellSpeed));

    // Lead moving target + compensate slight ballistic gravity drop!
    const leadX = b.pos.x + b.vel.x * tFlight * 0.78;
    const leadZ = b.pos.z + b.vel.z * tFlight * 0.78;
    const leadY = targetY + 0.5 * shellGravity * tFlight * tFlight * 0.55;

    const rx = leadX - muzzlePos.x;
    const ry = leadY - muzzlePos.y;
    const rz = leadZ - muzzlePos.z;
    const horiz = Math.hypot(rx, rz) || 0.01;

    return {
      bug: b,
      dist,
      yaw: Math.atan2(rx, rz),
      pitch: Math.atan2(ry, horiz),
      leadPoint: new THREE.Vector3(leadX, targetY, leadZ),
    };
  }

  getAntiAirPitch(muzzlePos, turretWorldYaw) {
    // If locked onto an airborne target, return exact 3D elevation!
    if (this.lockedTarget && this.lockedTarget.alive && this.lockedTarget.isAirborne) {
      const sol = this.getLockAimSolution(muzzlePos, 48, 8.4);
      if (sol) return sol.pitch;
    }

    const fx = Math.sin(turretWorldYaw);
    const fz = Math.cos(turretWorldYaw);
    let bestPitch = 0;
    let bestDist = Infinity;

    for (const b of this.bugs) {
      if (!b.alive || !b.isAirborne || b.burrowState === 'burrowed') continue;
      const dx = b.pos.x - muzzlePos.x;
      const dz = b.pos.z - muzzlePos.z;
      const along = dx * fx + dz * fz;
      if (along < 3 || along > 82) continue;
      const perp = Math.abs(dx * fz - dz * fx);
      if (perp < 4.4 && along < bestDist) {
        bestDist = along;
        bestPitch = Math.atan2(b.pos.y - muzzlePos.y, along);
      }
    }
    return bestPitch;
  }

  /**
   * Finds the closest emerged ground bug directly along the tank's firing cone inside maxDist
   * so close-in cannon shots depress cleanly into point-blank threats instead of sailing overhead!
   */
  getPointBlankTarget(playerPos, turretWorldYaw, maxDist = 16.0) {
    const fx = Math.sin(turretWorldYaw);
    const fz = Math.cos(turretWorldYaw);
    let best = null;
    let bestDist = Infinity;

    for (const b of this.bugs) {
      if (!b.alive || b.burrowState === 'burrowed' || b.isAirborne) continue;
      const dx = b.pos.x - playerPos.x;
      const dz = b.pos.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.5 || dist > maxDist) continue;
      const along = dx * fx + dz * fz;
      if (along <= 0) continue;
      const perp = Math.abs(dx * fz - dz * fx);
      const coneW = Math.max(b.spec.radius + 1.15, along * 0.34);
      if (perp <= coneW && dist < bestDist) {
        bestDist = dist;
        best = b;
      }
    }
    return best;
  }

  /**
   * Selects the highest-priority close threat for Tiger I's Automated Cupola Defense MG!
   */
  getAutoTurretTarget(playerPos, maxRange = 22.0) {
    let best = null;
    let bestScore = Infinity;

    for (const b of this.bugs) {
      if (!b.alive || b.burrowState === 'burrowed' || b.type === 'dummy' || b.type === 'hive') continue;
      const dist = Math.hypot(b.pos.x - playerPos.x, b.pos.z - playerPos.z);
      if (dist > maxRange) continue;
      let score = dist;
      // Prioritize suicide Bombers, fast Swarmers, Shock bugs & Stalkers trying to swarm the heavy tank!
      if (b.type === 'bomber') score -= 9.5;
      else if (b.type === 'swarmer') score -= 6.5;
      else if (b.type === 'shock' || b.type === 'stalker') score -= 4.5;
      else if (b.isAirborne) score -= 3.0;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    return best;
  }

  damageBug(bug, rawDamage, hitPos, { ignoreArmor = false, knockback = 4.0, onKillCallback = null } = {}) {
    if (!bug.alive || bug.burrowState === 'burrowed') return { killed: false, armored: false, crit: false };

    // Damaging a Hive Spire or active unit wakes nearby burrowed ambush nests!
    this._wakeNearbyEncounters(bug.pos, 40);
    if (!bug.awake && bug.burrowState === 'surface') {
      bug.awake = true;
    }

    let dmg = rawDamage;
    let armored = false;
    let crit = false;

    if ((bug.type === 'heavy' || bug.type === 'boss') && !ignoreArmor) {
      const bFwdX = Math.sin(bug.yaw);
      const bFwdZ = Math.cos(bug.yaw);
      const toHitX = hitPos.x - bug.pos.x;
      const toHitZ = hitPos.z - bug.pos.z;
      const len = Math.hypot(toHitX, toHitZ) || 1;
      const dot = (toHitX / len) * bFwdX + (toHitZ / len) * bFwdZ;

      if (dot > 0.42) {
        dmg *= 0.45;
        armored = true;
      } else if (dot < -0.22) {
        dmg *= 1.55;
        crit = true;
      }
    }

    bug.hp -= dmg;
    bug.hitFlash = 0.11;

    if (bug.type !== 'hive' && bug.type !== 'dummy') {
      const kx = bug.pos.x - hitPos.x;
      const kz = bug.pos.z - hitPos.z;
      const kl = Math.hypot(kx, kz) || 1;
      const kbScale = bug.type === 'boss' ? 0.15 : bug.type === 'heavy' ? 0.35 : 1.0;
      bug.vel.x += (kx / kl) * knockback * kbScale;
      bug.vel.z += (kz / kl) * knockback * kbScale;
    }

    if (bug.hp <= 0) {
      bug.alive = false;
      if (!bug.isPractice) this.kills++;
      const deathPos = bug.pos.clone();
      const wasBomber = bug.type === 'bomber';
      this.vfx.spawnExplosion(deathPos, {
        isTarget: true,
        variant: wasBomber || bug.type === 'boss' ? 'mega_he' : bug.type === 'artillery' || bug.type === 'hive' ? 'rail' : 'normal',
        blastScale: bug.type === 'boss' ? 2.4 : bug.type === 'hive' ? 1.85 : wasBomber ? 1.75 : bug.type === 'heavy' ? 1.5 : 1.0,
      });
      if (bug.type === 'heavy' || bug.type === 'hive' || bug.type === 'boss' || (bug.type === 'artillery' && Math.random() > 0.4)) {
        this._spawnRepairPickup(deathPos.x, deathPos.z);
      }
      if (bug.isPractice) {
        this.respawnQueue.push({ kind: bug.type, x: bug.homeX, z: bug.homeZ, timer: 4.5 });
      }
      if (onKillCallback && !bug.isPractice) onKillCallback(bug);
      this._removeBugVisual(bug);

      // Volatile Bomber chain-detonates nearby bugs when shot! (Awesome tactical counterplay!)
      if (wasBomber) {
        this.applyExplosionDamage(deathPos, 7.6, 68, { ignoreArmor: true, onKillCallback });
      }
      return { killed: true, armored, crit, bugType: bug.type };
    }

    return { killed: false, armored, crit, bugType: bug.type };
  }

  checkShellHit(prevPos, currPos, {
    directDamage = 46,
    splashDamage = 24,
    blastRadius = 4.6,
    variant = 'normal',
    piercing = false,
    homingTarget = null,
    flakRadius = 2.0,
    onKillCallback = null,
  } = {}) {
    this._seg.set(prevPos, currPos);
    const ignoreArmor = variant === 'rail' || variant === 'mega_he';

    let hitAny = false;
    let firstPoint = null;
    let killedCount = 0;
    let armoredClank = false;

    for (const b of this.bugs) {
      if (!b.alive || b.burrowState === 'burrowed') continue;
      const targetCenter = this._v1.set(
        b.pos.x,
        b.pos.y + (b.isAirborne ? 0 : b.type === 'hive' ? 1.8 : b.type === 'boss' ? 1.3 : 0.78),
        b.pos.z
      );
      this._seg.closestPointToPoint(targetCenter, true, this._closest);

      // Generous flak airburst proximity fuse for airborne Fliers & Drones (extra wide when locked!)
      let hitR = b.spec.radius + 0.35;
      if (b.isAirborne) {
        hitR = b.spec.radius + (homingTarget === b ? flakRadius : 1.15);
      }

      if (this._closest.distanceTo(targetCenter) <= hitR) {
        hitAny = true;
        if (!firstPoint) firstPoint = this._closest.clone();
        const dmg = variant === 'mega_he' ? directDamage * 1.85 : variant === 'rail' ? directDamage * 1.65 : directDamage;
        const res = this.damageBug(b, dmg, this._closest, { ignoreArmor, knockback: 6.5, onKillCallback });
        if (res.killed) killedCount++;
        if (res.armored) armoredClank = true;
        if (!piercing) break;
      }
    }

    if (hitAny && !piercing && firstPoint) {
      killedCount += this.applyExplosionDamage(firstPoint, blastRadius, splashDamage, { ignoreArmor, onKillCallback });
    }

    if (!hitAny) return null;
    return { hit: true, point: firstPoint, killedCount, armoredClank, pierced: piercing };
  }

  applyExplosionDamage(origin, radius, maxDamage, { ignoreArmor = false, onKillCallback = null } = {}) {
    // Shell detonations near buried nests shake the ground and trigger emergence!
    this._wakeNearbyEncounters(origin, 32);

    let killedCount = 0;
    for (const b of this.bugs) {
      if (!b.alive || b.burrowState === 'burrowed') continue;
      const dist = Math.hypot(b.pos.x - origin.x, b.pos.z - origin.z);
      const yDist = Math.abs(b.pos.y - origin.y);
      if (dist <= radius + b.spec.radius && yDist < 4.8) {
        const falloff = Math.max(0.35, 1 - dist / (radius + b.spec.radius));
        const res = this.damageBug(b, maxDamage * falloff, origin, { ignoreArmor, knockback: 7.5 * falloff, onKillCallback });
        if (res.killed) killedCount++;
      }
    }
    return killedCount;
  }

  getObjectiveStatus(relays = []) {
    if (!this.course) return { code: 'HQ-00', label: 'STANDBY', done: false, remaining: 0, total: 0 };
    const type = this.course.objectiveType;

    if (type === 'training') {
      return { code: 'HQ-00', counter: 'BASE', unit: 'VTOL READY', done: false };
    }
    if (type === 'destroy_hives') {
      const aliveHives = this.hives.filter((h) => h.alive).length;
      const total = this.hives.length;
      return {
        code: this.course.code,
        counter: `${total - aliveHives}/${total}`,
        unit: 'HIVES',
        done: total > 0 && aliveHives === 0,
      };
    }
    if (type === 'capture_relays') {
      const doneCount = relays.filter((r) => r.captured).length;
      const total = relays.length;
      return {
        code: this.course.code,
        counter: `${doneCount}/${total}`,
        unit: 'RELAYS',
        done: total > 0 && doneCount === total,
      };
    }
    if (type === 'defeat_boss') {
      const boss = this.bugs.find((b) => b.type === 'boss');
      const bossAlive = !!(boss && boss.alive);
      const bossHpPct = bossAlive ? Math.max(1, Math.round((boss.hp / boss.maxHp) * 100)) : 0;
      return {
        code: this.course.code,
        counter: bossAlive ? `${bossHpPct}%` : 'KIA',
        unit: 'BOSS',
        done: !bossAlive,
        boss: bossAlive ? boss : null,
      };
    }
    // clear_outposts
    const aliveBugs = this.bugs.filter((b) => b.alive && !b.isPractice).length;
    return {
      code: this.course.code,
      counter: String(aliveBugs).padStart(2, '0'),
      unit: 'HOSTILES',
      done: aliveBugs === 0,
    };
  }

  update(dt, { playerPos, playerVel, playerDrifting, camera, relays = [], maxLockRange = 58, onDamagePlayer, onHealPlayer, onKillCallback, onMissionComplete }) {
    const step = Math.min(dt, 0.05);

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - step);
    if (this.course && this.course.objectiveType !== 'training' && !this.missionCleared) {
      this.missionElapsed += step;
    }

    // Practice target respawn in Training Base
    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      this.respawnQueue[i].timer -= step;
      if (this.respawnQueue[i].timer <= 0) {
        const rq = this.respawnQueue[i];
        this.spawnBug(rq.kind, rq.x, rq.z, { awake: true });
        this.respawnQueue.splice(i, 1);
      }
    }

    // Clean dead bugs
    for (let i = this.bugs.length - 1; i >= 0; i--) {
      if (!this.bugs[i].alive) this.bugs.splice(i, 1);
    }

    // Clear lock if target drifted past maxLockRange + 12m or died
    const breakRange = maxLockRange + 12;
    if (this.lockedTarget) {
      if (!this.lockedTarget.alive || Math.hypot(this.lockedTarget.pos.x - playerPos.x, this.lockedTarget.pos.z - playerPos.z) > breakRange) {
        this.lockedTarget = null;
      }
    }

    // Check staged fairway encounter activation triggers (triggers subterranean ground-burst waves in clear view!)
    if (this.missionElapsed > 0.45) {
      for (const enc of this.encounters) {
        if (enc.triggered) continue;
        const trigR = Math.min(enc.triggerRadius || 94, 96);
        if (Math.hypot(playerPos.x - enc.triggerX, playerPos.z - enc.triggerZ) <= trigR) {
          this._triggerEncounter(enc, playerPos);
        }
      }
    }

    // Check mission completion!
    if (this.course && this.course.objectiveType !== 'training' && !this.missionCleared) {
      const obj = this.getObjectiveStatus(relays);
      if (obj.done) {
        this.missionCleared = true;
        if (onMissionComplete) onMissionComplete(this.course, this.missionElapsed, this.kills);
      }
    }

    // Update each active unit + pack ALL contact shadows into 1 batched draw call!
    const biome = (this.course && this.course.biome) || 'woodland';
    let shadowIdx = 0;
    for (const b of this.bugs) {
      // Burrowed ambush bugs remain completely hidden beneath the earth until triggered!
      if (b.burrowState === 'burrowed') continue;

      b.animPhase += step * (b.isAirborne ? 18 : Math.max(2.0, b.spec.speed * 2.2));

      // Zero-clone material swap hit-flash!
      const shouldFlash = b.hitFlash > 0;
      if (shouldFlash) b.hitFlash = Math.max(0, b.hitFlash - step);
      const nowFlash = b.hitFlash > 0;
      if (nowFlash !== b.rig.isFlashing) {
        b.rig.isFlashing = nowFlash;
        for (const f of b.rig.flashMeshes) {
          f.mesh.material = nowFlash ? this.mats.hitFlash : f.origMat;
        }
      }

      // Dramatic Subterranean Ground-Bursting Emergence Animation!
      if (b.burrowState === 'emerging') {
        if (b.emergeDelay > 0) {
          b.emergeDelay -= step;
          continue;
        }
        const sc = b.type === 'boss' ? 1.85 : b.type === 'heavy' ? 1.3 : b.type === 'swarmer' ? 0.65 : 1.0;
        if (!b.eruptedVfx) {
          b.eruptedVfx = true;
          b.rig.root.visible = true;
          this.vfx.spawnBurrowEruption(b.pos, { biome, scale: sc });
          this._addBurrowMound(b.pos.x, b.pos.z, Math.min(1.8, sc * 0.92));
        }

        b.emergeElapsed += step;
        const u = Math.min(1, b.emergeElapsed / b.emergeDuration);
        const ease = 1 - Math.pow(1 - u, 3);
        if (!b.midEruptVfx && u >= 0.45) {
          b.midEruptVfx = true;
          this.vfx.spawnBurrowEruption(b.pos, { biome, scale: sc * 0.72 });
        }

        const startY = b.isAirborne ? -1.6 : -2.2 * (b.type === 'boss' ? 1.5 : 1.0);
        const endY = b.spec.hoverY;
        const curY = THREE.MathUtils.lerp(startY, endY, ease);
        b.pos.y = b.isAirborne ? Math.max(0.2, curY) : 0;
        b.rig.root.position.set(b.pos.x + Math.sin(u * 20) * (1 - u) * 0.16, 0, b.pos.z + Math.cos(u * 20) * (1 - u) * 0.16);
        b.rig.bodyGrp.position.y = curY;
        b.rig.bodyGrp.rotation.y = b.yaw;
        b.rig.bodyGrp.rotation.x = b.isAirborne ? -(1 - ease) * 0.45 : -(1 - ease) * 0.68;

        if (b.rig.legMesh) {
          b.rig.legMesh.rotation.x = Math.sin(u * 28) * 0.52;
          b.rig.legMesh.rotation.z = Math.cos(u * 24) * 0.24;
        }
        if (b.rig.wings) {
          const flap = Math.sin(u * 36) * 0.75;
          for (const w of b.rig.wings) w.pivot.rotation.z = w.side * flap;
        }

        if (shadowIdx < this.maxShadows) {
          this._shadowDummy.position.set(b.pos.x, 0.04, b.pos.z);
          this._shadowDummy.rotation.set(0, b.yaw, 0);
          this._shadowDummy.scale.set(b.rig.shadowScaleX * (0.35 + 0.65 * ease), 1, b.rig.shadowScaleZ * (0.35 + 0.65 * ease));
          this._shadowDummy.updateMatrix();
          this.shadowBatch.setMatrixAt(shadowIdx++, this._shadowDummy.matrix);
        }

        if (u >= 1) {
          b.burrowState = 'surface';
          b.awake = true;
          b.pos.y = b.spec.hoverY;
          b.rig.bodyGrp.position.y = b.spec.hoverY;
          b.rig.bodyGrp.rotation.x = 0;
          b.attackTimer = (b.type === 'artillery' ? 3.2 : b.type === 'spitter' ? 2.4 : 1.4) + Math.random() * 1.8;
        }
        continue;
      }

      if (b.type === 'hive') {
        if (b.rig.pulseMesh) {
          const sc = 1.0 + Math.sin(b.animPhase * 1.4) * 0.08;
          b.rig.pulseMesh.scale.setScalar(sc);
        }
      } else if (b.type === 'drone') {
        // Gentle figure-8 training drone orbit for Lock-On practice!
        const t = b.animPhase * 0.07;
        const tx = b.homeX + Math.sin(t) * 6.5;
        const tz = b.homeZ + Math.cos(t * 0.7) * 4.5;
        b.vel.set((tx - b.pos.x) * 2.2, 0, (tz - b.pos.z) * 2.2);
        b.pos.x += b.vel.x * step;
        b.pos.z += b.vel.z * step;
        b.pos.y = b.spec.hoverY + Math.sin(b.animPhase * 0.25) * 0.35;
        b.rig.bodyGrp.position.y = b.pos.y;
        b.rig.bodyGrp.rotation.y += step * 1.8;
      } else if (b.type === 'dummy') {
        // Stationary practice target
        b.rig.bodyGrp.rotation.y = Math.sin(b.animPhase * 0.3) * 0.06;
      } else if (!b.awake) {
        // Idle standby patrol at outpost until player advances into fairway range!
        b.vel.multiplyScalar(Math.exp(-6 * step));
        if (b.isAirborne) {
          b.pos.y = b.spec.hoverY + Math.sin(b.animPhase * 0.16) * 0.4;
          b.rig.bodyGrp.position.y = b.pos.y;
          b.yaw += step * 0.7 * b.strafeSign;
        }
      } else {
        // AWAKE COMBAT AI!
        const dx = playerPos.x - b.pos.x;
        const dz = playerPos.z - b.pos.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const dirX = dx / dist;
        const dirZ = dz / dist;

        let sepX = 0, sepZ = 0;
        for (const o of this.bugs) {
          if (o === b || !o.alive || o.isPractice) continue;
          const sx = b.pos.x - o.pos.x;
          const sz = b.pos.z - o.pos.z;
          const minSep = b.spec.radius + o.spec.radius + 0.75;
          const d2 = sx * sx + sz * sz;
          if (d2 < minSep * minSep && d2 > 0.001) {
            const d = Math.sqrt(d2);
            const push = (minSep - d) * 3.0;
            sepX += (sx / d) * push;
            sepZ += (sz / d) * push;
          }
        }

        const desiredYaw = Math.atan2(dirX, dirZ);
        let yawDiff = desiredYaw - b.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        b.yaw += yawDiff * (1 - Math.exp(-(b.type === 'heavy' || b.type === 'boss' ? 2.6 : 5.5) * step));

        if (b.type === 'shock' || b.type === 'swarmer') {
          if (b.telegraphActive) {
            b.telegraphTimer -= step;
            b.rig.bodyGrp.position.y = Math.abs(Math.sin(b.telegraphTimer * 24)) * 0.22;
            if (b.telegraphTimer <= 0) {
              b.telegraphActive = false;
              b.vel.x += b.lungeDir.x * 9.2;
              b.vel.z += b.lungeDir.z * 9.2;
              b.attackTimer = 2.2;
            }
          } else {
            const weave = Math.sin(b.animPhase * (b.type === 'swarmer' ? 0.34 : 0.20)) * (b.type === 'swarmer' ? 0.62 : 0.42) * b.strafeSign;
            const moveX = dirX - dirZ * weave;
            const moveZ = dirZ + dirX * weave;
            b.vel.x = THREE.MathUtils.lerp(b.vel.x, moveX * b.spec.speed + sepX, 1 - Math.exp(-5 * step));
            b.vel.z = THREE.MathUtils.lerp(b.vel.z, moveZ * b.spec.speed + sepZ, 1 - Math.exp(-5 * step));
            b.rig.bodyGrp.position.y = Math.abs(Math.sin(b.animPhase)) * 0.08;

            b.attackTimer -= step;
            if (b.type === 'shock' && dist < 7.0 && b.attackTimer <= 0) {
              b.telegraphActive = true;
              b.telegraphTimer = 0.42;
              b.lungeDir.set(dirX, 0, dirZ);
              b.vel.multiplyScalar(0.2);
            }
          }
        } else if (b.type === 'spitter') {
          // Venom Spitter holds long mid-range (72..88m) & fires slower, deliberate long-range bolts up to 114m!
          if (dist > 84) {
            b.vel.x = THREE.MathUtils.lerp(b.vel.x, dirX * b.spec.speed + sepX, 1 - Math.exp(-4 * step));
            b.vel.z = THREE.MathUtils.lerp(b.vel.z, dirZ * b.spec.speed + sepZ, 1 - Math.exp(-4 * step));
          } else {
            const strafe = Math.sin(b.animPhase * 0.14) * 0.50 * b.strafeSign;
            b.vel.x = THREE.MathUtils.lerp(b.vel.x, -dirZ * strafe * b.spec.speed + sepX, 1 - Math.exp(-4 * step));
            b.vel.z = THREE.MathUtils.lerp(b.vel.z, dirX * strafe * b.spec.speed + sepZ, 1 - Math.exp(-4 * step));
          }
          b.attackTimer -= step;
          if (b.attackTimer <= 0 && dist < 114) {
            b.attackTimer = 4.6 + Math.random() * 1.4;
            const leadT = Math.min(1.1, dist / 46);
            const aimPos = new THREE.Vector3(
              playerPos.x + playerVel.x * leadT * 0.35,
              1.05,
              playerPos.z + playerVel.z * leadT * 0.35
            );
            this._spawnVenomBolt(new THREE.Vector3(b.pos.x, 1.15, b.pos.z), aimPos);
          }
          if (b.rig.pulseMesh) {
            const charge = b.attackTimer < 0.9 ? (1 - b.attackTimer / 0.9) * 0.34 : 0;
            const s = 1.0 + Math.sin(b.animPhase * 1.2) * 0.08 + charge;
            b.rig.pulseMesh.scale.set(0.78 * s, 0.78 * s, 0.92 * s);
          }
        } else if (b.type === 'bomber') {
          // Volatile Bomber sprints directly in with violently pulsing amber-red sac — detonates on contact!
          b.vel.x = THREE.MathUtils.lerp(b.vel.x, dirX * b.spec.speed + sepX * 0.6, 1 - Math.exp(-5 * step));
          b.vel.z = THREE.MathUtils.lerp(b.vel.z, dirZ * b.spec.speed + sepZ * 0.6, 1 - Math.exp(-5 * step));
          if (b.rig.pulseMesh) {
            const s = 1.0 + Math.sin(b.animPhase * 2.8) * 0.18;
            b.rig.pulseMesh.scale.set(1.15 * s, 1.05 * s, 1.25 * s);
          }
          if (dist < 3.6) {
            // Self-detonate next to player!
            if (onDamagePlayer) onDamagePlayer(b.spec.contactDmg, b.pos);
            this.damageBug(b, 999, b.pos, { ignoreArmor: true, onKillCallback });
            continue;
          }
        } else if (b.type === 'stalker') {
          // Terrifying Stalker Mantis: darts sideways in bursts, hunches low to telegraph a slashing leap!
          if (b.telegraphActive) {
            b.telegraphTimer -= step;
            b.rig.bodyGrp.position.y = -0.25 * Math.sin((1 - b.telegraphTimer / 0.48) * Math.PI);
            b.rig.bodyGrp.rotation.x = 0.34;
            if (b.telegraphTimer <= 0) {
              b.telegraphActive = false;
              b.rig.bodyGrp.position.y = 0;
              b.rig.bodyGrp.rotation.x = 0;
              b.vel.x += b.lungeDir.x * 11.5;
              b.vel.z += b.lungeDir.z * 11.5;
              b.attackTimer = 2.4;
              b.strafeSign *= -1;
            }
          } else {
            const flank = Math.sin(b.animPhase * 0.28) * 0.65 * b.strafeSign;
            const moveX = dirX - dirZ * flank;
            const moveZ = dirZ + dirX * flank;
            b.vel.x = THREE.MathUtils.lerp(b.vel.x, moveX * b.spec.speed + sepX, 1 - Math.exp(-5.5 * step));
            b.vel.z = THREE.MathUtils.lerp(b.vel.z, moveZ * b.spec.speed + sepZ, 1 - Math.exp(-5.5 * step));
            b.attackTimer -= step;
            if (dist < 10.5 && b.attackTimer <= 0) {
              b.telegraphActive = true;
              b.telegraphTimer = 0.48;
              b.lungeDir.set(dirX, 0, dirZ);
              b.vel.multiplyScalar(0.15);
            }
          }
        } else if (b.type === 'heavy' || b.type === 'boss') {
          const isBoss = b.type === 'boss';
          if (b.telegraphActive) {
            b.telegraphTimer -= step;
            b.rig.bodyGrp.rotation.x = -0.30 * Math.sin((1 - b.telegraphTimer / 0.65) * Math.PI);
            if (b.telegraphTimer <= 0) {
              b.telegraphActive = false;
              b.rig.bodyGrp.rotation.x = 0;
              b.attackTimer = isBoss ? 2.6 : 2.8;
              this.vfx.spawnExplosion(b.pos, { variant: 'normal', blastScale: isBoss ? 1.5 : 0.9 });
              if (dist < (isBoss ? 7.2 : 5.2) && onDamagePlayer) onDamagePlayer(b.spec.contactDmg, b.pos);
            }
          } else {
            b.vel.x = THREE.MathUtils.lerp(b.vel.x, dirX * b.spec.speed + sepX * 0.4, 1 - Math.exp(-3.5 * step));
            b.vel.z = THREE.MathUtils.lerp(b.vel.z, dirZ * b.spec.speed + sepZ * 0.4, 1 - Math.exp(-3.5 * step));
            b.attackTimer -= step;
            if (dist < (isBoss ? 6.4 : 4.5) && b.attackTimer <= 0) {
              b.telegraphActive = true;
              b.telegraphTimer = 0.65;
              b.vel.multiplyScalar(0.15);
            } else if (isBoss && dist > 16 && dist < 108 && b.attackTimer <= 0) {
              // Broodlord Boss fires a 2-round telegraphed mortar salvo at long range (slower cadence)!
              b.attackTimer = 5.8;
              for (const off of [-4.8, 4.8]) {
                const target = new THREE.Vector3(
                  playerPos.x + playerVel.x * 0.5 + off,
                  0,
                  playerPos.z + playerVel.z * 0.5 + (Math.random() - 0.5) * 4
                );
                this._spawnArtilleryMortar(new THREE.Vector3(b.pos.x, 2.8, b.pos.z), target);
              }
            }
          }
        } else if (b.type === 'artillery') {
          // Mortar Tick anchors far downrange (86..96m) & fires slow, long-range (136m) high-arc lobs!
          const idealDist = 86;
          if (dist > idealDist + 10) {
            b.vel.x = THREE.MathUtils.lerp(b.vel.x, dirX * b.spec.speed + sepX, 1 - Math.exp(-4 * step));
            b.vel.z = THREE.MathUtils.lerp(b.vel.z, dirZ * b.spec.speed + sepZ, 1 - Math.exp(-4 * step));
          } else {
            b.vel.multiplyScalar(Math.exp(-8 * step));
            b.attackTimer -= step;
            if (b.attackTimer <= 0 && dist < 136) {
              b.attackTimer = 6.8 + Math.random() * 1.8;
              const target = new THREE.Vector3(
                playerPos.x + playerVel.x * 0.55 + (Math.random() - 0.5) * 3.8,
                0,
                playerPos.z + playerVel.z * 0.55 + (Math.random() - 0.5) * 3.8
              );
              this._spawnArtilleryMortar(new THREE.Vector3(b.pos.x, 1.75, b.pos.z), target);
            }
          }
          if (b.rig.pulseMesh) {
            const charge = b.attackTimer < 1.1 ? (1 - b.attackTimer / 1.1) * 0.30 : 0;
            const swell = 1.0 + Math.sin(b.animPhase * 0.7) * 0.07 + charge;
            b.rig.pulseMesh.scale.set(1.05 * swell, 0.92 * swell, 1.25 * swell);
          }
        } else if (b.type === 'flier') {
          const orbitDist = 25;
          const radial = THREE.MathUtils.clamp((dist - orbitDist) * 0.12, -1, 1);
          const tx = dirX * radial - dirZ * b.strafeSign * 0.78;
          const tz = dirZ * radial + dirX * b.strafeSign * 0.78;
          b.vel.x = THREE.MathUtils.lerp(b.vel.x, tx * b.spec.speed + sepX, 1 - Math.exp(-3.2 * step));
          b.vel.z = THREE.MathUtils.lerp(b.vel.z, tz * b.spec.speed + sepZ, 1 - Math.exp(-3.2 * step));
          b.pos.y = b.spec.hoverY + Math.sin(b.animPhase * 0.16) * 0.40;
          b.rig.bodyGrp.position.y = b.pos.y;

          b.attackTimer -= step;
          if (b.attackTimer <= 0 && dist < 48) {
            b.attackTimer = 3.1 + Math.random() * 1.2;
            this._spawnFlierDart(b.pos.clone(), new THREE.Vector3(playerPos.x, 0.9, playerPos.z));
          }
        }

        // Integrate & clamp cleanly inside the golf-course fairway!
        b.pos.x += b.vel.x * step;
        b.pos.z += b.vel.z * step;
        if (this.spine && !b.isAirborne) {
          clampPositionToFairway(b.pos, this.spine, 1.4);
        }

        // Tank <-> Ground Bug melee & Drift-Ram collision!
        if (!b.isAirborne) {
          const minC = 1.52 + b.spec.radius;
          if (dist < minC) {
            if (playerDrifting && playerVel.length() > 6.0 && (b.type === 'shock' || b.type === 'swarmer')) {
              this.damageBug(b, 42, playerPos, { ignoreArmor: true, knockback: 14, onKillCallback });
              if (this.audio.playImpact) this.audio.playImpact(true, false);
            } else {
              const push = minC - dist;
              b.pos.x -= dirX * push;
              b.pos.z -= dirZ * push;
              b.vel.x -= dirX * 4.5;
              b.vel.z -= dirZ * 4.5;
              if (onDamagePlayer) onDamagePlayer(b.spec.contactDmg, b.pos);
            }
          }
        }
      }

      b.rig.root.position.set(b.pos.x, 0, b.pos.z);
      if (b.type !== 'drone' && b.type !== 'dummy' && b.type !== 'hive') {
        b.rig.bodyGrp.rotation.y = b.yaw;
      }

      if (b.rig.legMesh && b.awake) {
        b.rig.legMesh.rotation.x = Math.sin(b.animPhase) * 0.22;
        b.rig.legMesh.rotation.z = Math.cos(b.animPhase) * 0.10;
      }
      if (b.rig.wings) {
        const flap = Math.sin(b.animPhase * 1.4) * 0.55;
        for (const w of b.rig.wings) w.pivot.rotation.z = w.side * flap;
      }

      if (shadowIdx < this.maxShadows) {
        this._shadowDummy.position.set(b.pos.x, 0.04, b.pos.z);
        this._shadowDummy.rotation.set(0, b.yaw, 0);
        this._shadowDummy.scale.set(b.rig.shadowScaleX, 1, b.rig.shadowScaleZ);
        this._shadowDummy.updateMatrix();
        this.shadowBatch.setMatrixAt(shadowIdx++, this._shadowDummy.matrix);
      }

      if (b.hp < b.maxHp) {
        b.rig.hpGroup.visible = true;
        const barY = b.type === 'boss' ? 4.2 : b.type === 'hive' ? 4.4 : b.type === 'heavy' ? 2.45 : b.pos.y + 1.65;
        b.rig.hpGroup.position.set(0, barY, 0);
        b.rig.hpGroup.lookAt(camera.position);
        const pct = Math.max(0.02, b.hp / b.maxHp);
        b.rig.hpFill.scale.x = pct;
        b.rig.hpFill.position.x = -(1 - pct) * 0.71;
      }
    }

    this.shadowBatch.count = shadowIdx;
    this.shadowBatch.instanceMatrix.needsUpdate = true;

    // Update enemy projectiles (Acid Mortars & Wasp Darts)
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i];
      s.age += step;
      s.vel.y -= s.gravity * step;
      s.pos.addScaledVector(s.vel, step);
      s.mesh.position.copy(s.pos);

      if (s.telegraph) {
        const t = Math.min(1, s.age / s.telegraph.duration);
        s.telegraph.inner.scale.setScalar(s.telegraph.blastR * t);
        s.telegraph.fillMat.opacity = 0.18 + t * 0.36;
      }

      let done = false;
      if (Math.hypot(s.pos.x - playerPos.x, s.pos.z - playerPos.z) < 1.65 && s.pos.y < 2.2) {
        done = true;
        if (onDamagePlayer) onDamagePlayer(s.damage, s.pos);
      }

      if (!done && s.pos.y <= 0.1) {
        done = true;
        if (s.kind === 'mortar') {
          this.vfx.spawnExplosion(new THREE.Vector3(s.pos.x, 0.2, s.pos.z), { variant: 'rail', blastScale: 1.1 });
          if (Math.hypot(s.pos.x - playerPos.x, s.pos.z - playerPos.z) <= s.blastRadius && onDamagePlayer) {
            onDamagePlayer(s.damage, s.pos);
          }
        }
      }

      if (done || s.age >= s.maxAge) {
        this.root.remove(s.mesh);
        if (s.telegraph) {
          this.root.remove(s.telegraph.group);
          s.telegraph.ringMat.dispose();
          s.telegraph.fillMat.dispose();
        }
        this.enemyShots.splice(i, 1);
      }
    }

    // Update spinning Field Repair Crates
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += step;
      p.mesh.rotation.y += step * 2.2;
      p.mesh.position.y = 0.45 + Math.sin(p.age * 4.0) * 0.10;

      if (Math.hypot(p.pos.x - playerPos.x, p.pos.z - playerPos.z) < 2.4) {
        if (onHealPlayer) onHealPlayer(35);
        this.vfx.spawnAbilityBurst(p.pos, '#68e878');
        this.root.remove(p.mesh);
        this.pickups.splice(i, 1);
        continue;
      }
      if (p.age >= p.life) {
        this.root.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }
}
