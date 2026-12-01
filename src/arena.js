import * as THREE from 'three';
import {
  createAnimeToonMaterial,
  makeOutlinedMesh,
  computeSmoothOutlineNormals,
  createOutlineMaterial,
  registerOutlineMesh,
  disposeHierarchy,
} from './toon.js';
import {
  createBiomeGroundTexture,
  createCityBuildingTexture,
  createCraterTexture,
  createHazardStripeTexture,
  createHangarFloorTexture,
} from './textures.js';
import { createContactShadow, mergeStaticGeometries } from './geoUtils.js';
import {
  TRAINING_COURSE,
  evaluateFairwayPoint,
  clampPositionToFairway,
  getCourseBounds,
} from './missions.js';

export function getGroundHeight(_x, _z) {
  return 0;
}

export function getGroundNormal(_x, _z, out = new THREE.Vector3()) {
  return out.set(0, 1, 0);
}

const _mObj = new THREE.Object3D();
function makeMat4(px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _mObj.position.set(px, py, pz);
  _mObj.rotation.set(rx, ry, rz);
  _mObj.scale.set(sx, sy, sz);
  _mObj.updateMatrix();
  return _mObj.matrix.clone();
}

function buildInstancedBatch(geometry, material, transforms, {
  colors = null,
  outline = 0,
  outlineColor = 0x171b16,
} = {}) {
  const count = transforms.length;
  const group = new THREE.Group();
  if (count === 0) return group;

  if (outline > 0 && !geometry.attributes.aOutlineNormal) {
    computeSmoothOutlineNormals(geometry);
  }

  const inst = new THREE.InstancedMesh(geometry, material, count);
  const outlineInst = outline > 0
    ? new THREE.InstancedMesh(geometry, createOutlineMaterial(outline, outlineColor), count)
    : null;

  for (let i = 0; i < count; i++) {
    inst.setMatrixAt(i, transforms[i]);
    if (colors && colors[i]) inst.setColorAt(i, colors[i]);
    if (outlineInst) outlineInst.setMatrixAt(i, transforms[i]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  group.add(inst);

  if (outlineInst) {
    outlineInst.instanceMatrix.needsUpdate = true;
    outlineInst.userData.sharedMaterial = true;
    outlineInst.userData.sharedGeometry = true;
    registerOutlineMesh(outlineInst);
    group.add(outlineInst);
  }
  return group;
}

/**
 * Diegetic Ground Runway Chevrons leading from spawn to key Base Landmarks (VTOL Pad / Hangar Bay)!
 */
function buildLeadingLane(fromX, fromZ, toX, toZ, colorHex) {
  const grp = new THREE.Group();
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const steps = Math.max(3, Math.floor(len / 7.5));

  const gBar = new THREE.PlaneGeometry(2.2, 0.48);
  gBar.rotateX(-Math.PI * 0.5);
  const parts = [];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = fromX + dx * t;
    const pz = fromZ + dz * t;
    // Left & right arms forming a forward-pointing chevron arrow on the ground!
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    parts.push({
      geo: gBar,
      matrix: makeMat4(px + cos * 0.75 - sin * 0.3, 0.036, pz - sin * 0.75 - cos * 0.3, 0, yaw - 0.55, 0),
    });
    parts.push({
      geo: gBar,
      matrix: makeMat4(px - cos * 0.75 - sin * 0.3, 0.036, pz + sin * 0.75 - cos * 0.3, 0, yaw + 0.55, 0),
    });
  }
  gBar.dispose();
  if (parts.length > 0) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.74, depthWrite: false });
    grp.add(new THREE.Mesh(mergeStaticGeometries(parts), mat));
  }
  return grp;
}

/**
 * Physical 3D Drive-In Military Hangar Bay Building in Forward Base HQ-00 (~5 draw calls!)
 * Drive onto its concrete bay apron to enter the full 3D Hangar & inspect all 5 commanders + 4 tanks!
 */
function buildPhysicalHangarBuilding(padSpec) {
  const grp = new THREE.Group();
  grp.position.set(padSpec.x, 0, padSpec.z);
  grp.rotation.y = Math.PI - 0.52; // Open glowing bay mouth & hazard lintel face directly toward spawn!

  const concreteTex = createHangarFloorTexture();
  const hazardTex = createHazardStripeTexture();

  // Concrete apron pad
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 0.14, 15.5),
    new THREE.MeshLambertMaterial({ map: concreteTex, color: 0x868c94 })
  );
  apron.position.set(0, 0.07, 1.5);
  grp.add(apron);

  // Pulsing brass entry frame right in front of the open bay doors
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xdfaa42, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
  const entryRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.7, 4), beaconMat);
  entryRing.rotation.x = -Math.PI * 0.5;
  entryRing.rotation.z = Math.PI * 0.25;
  entryRing.position.set(0, 0.17, 3.6);
  grp.add(entryRing);

  // Towering arched industrial Hangar Shell (merged walls + pitched roof + side doors -> 1 outlined mesh!)
  const steelMat = createAnimeToonMaterial({ color: 0x4b524d, gradient: 'darkArmor' });
  const trimMat = createAnimeToonMaterial({ color: 0x2c302e, gradient: 'darkArmor' });
  const bayGlowMat = new THREE.MeshBasicMaterial({ color: 0xffdf9e });

  const gSide = new THREE.BoxGeometry(1.4, 7.2, 10.5);
  const gBack = new THREE.BoxGeometry(13.8, 7.4, 1.2);
  const gRoof = new THREE.BoxGeometry(14.6, 1.2, 11.4);
  const gDoor = new THREE.BoxGeometry(2.4, 6.2, 0.45);
  const gArchTop = new THREE.BoxGeometry(13.8, 1.6, 1.0);

  const shellGeo = computeSmoothOutlineNormals(mergeStaticGeometries([
    { geo: gSide, matrix: makeMat4(-6.2, 3.6, -2.5) },
    { geo: gSide, matrix: makeMat4(+6.2, 3.6, -2.5) },
    { geo: gBack, matrix: makeMat4(0, 3.7, -7.4) },
    { geo: gRoof, matrix: makeMat4(0, 7.7, -2.5) },
    { geo: gArchTop, matrix: makeMat4(0, 6.4, 2.5) },
    { geo: gDoor, matrix: makeMat4(-5.4, 3.1, 2.8, 0, 0.25, 0) },
    { geo: gDoor, matrix: makeMat4(+5.4, 3.1, 2.8, 0, -0.25, 0) },
  ]));
  gSide.dispose(); gBack.dispose(); gRoof.dispose(); gDoor.dispose(); gArchTop.dispose();
  grp.add(makeOutlinedMesh(shellGeo, steelMat, { outline: 0.038, outlineColor: 0x151814 }));

  // Hazard lintel banner across the open hangar mouth + warm glowing interior workshop bay!
  const hazardLintel = new THREE.Mesh(
    new THREE.PlaneGeometry(11.4, 0.72),
    new THREE.MeshBasicMaterial({ map: hazardTex })
  );
  hazardLintel.position.set(0, 5.75, 3.04);
  grp.add(hazardLintel);

  const innerLight = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.2), bayGlowMat);
  innerLight.position.set(0, 2.9, -6.5);
  grp.add(innerLight);

  const crane = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.35, 0.55), trimMat);
  crane.position.set(0, 5.1, 1.2);
  grp.add(crane);

  return { group: grp, beaconMat, entryRing };
}

/**
 * Low-poly 3D Military VTOL Tilt-Rotor Dropship, Hazard Pad & Rotating Base Radar Tower!
 */
function buildVtolPadAndDropship(vtolSpec) {
  const grp = new THREE.Group();
  grp.position.set(vtolSpec.x, 0, vtolSpec.z);

  const hazardTex = createHazardStripeTexture();
  const concreteTex = createHangarFloorTexture();

  const padBase = new THREE.Mesh(
    new THREE.CylinderGeometry(vtolSpec.radius, vtolSpec.radius + 0.4, 0.16, 16),
    new THREE.MeshLambertMaterial({ map: concreteTex, color: 0x7c828a })
  );
  padBase.position.y = 0.08;
  grp.add(padBase);

  const hazardRing = new THREE.Mesh(
    new THREE.RingGeometry(vtolSpec.radius - 1.15, vtolSpec.radius + 0.05, 24),
    new THREE.MeshBasicMaterial({ map: hazardTex, side: THREE.DoubleSide })
  );
  hazardRing.rotation.x = -Math.PI * 0.5;
  hazardRing.position.y = 0.18;
  grp.add(hazardRing);

  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xdfaa42,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(vtolSpec.radius - 2.3, vtolSpec.radius - 1.75, 24),
    beaconMat
  );
  beaconRing.rotation.x = -Math.PI * 0.5;
  beaconRing.position.y = 0.20;
  grp.add(beaconRing);

  // Towering Base ATC Radar Dish beside the VTOL pad for strong silhouette & scale!
  const towerMat = createAnimeToonMaterial({ color: 0x525852, gradient: 'darkArmor' });
  const gLeg = new THREE.BoxGeometry(0.45, 9.5, 0.45);
  const gCab = new THREE.BoxGeometry(3.2, 2.2, 3.2);
  const towerGeo = computeSmoothOutlineNormals(mergeStaticGeometries([
    { geo: gLeg, matrix: makeMat4(-1.2, 4.75, -1.2) },
    { geo: gLeg, matrix: makeMat4(+1.2, 4.75, -1.2) },
    { geo: gLeg, matrix: makeMat4(-1.2, 4.75, +1.2) },
    { geo: gLeg, matrix: makeMat4(+1.2, 4.75, +1.2) },
    { geo: gCab, matrix: makeMat4(0, 9.8, 0) },
  ]));
  gLeg.dispose(); gCab.dispose();
  const atcTower = makeOutlinedMesh(towerGeo, towerMat, { outline: 0.03, outlineColor: 0x151814 });
  atcTower.position.set(11.5, 0, 5.5);
  grp.add(atcTower);

  const radarPivot = new THREE.Group();
  radarPivot.position.set(11.5, 11.4, 5.5);
  const dish = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 0.25), createAnimeToonMaterial({ color: 0xd9d2be, gradient: 'armor' }));
  radarPivot.add(dish);
  grp.add(radarPivot);

  // Twin-rotor VTOL Dropship angled toward the approaching tank
  const shipGrp = new THREE.Group();
  shipGrp.position.set(2.2, 0.20, 2.2);
  shipGrp.rotation.y = -Math.PI * 0.72;
  grp.add(shipGrp);

  const hullMat = createAnimeToonMaterial({ color: 0x525d4c, gradient: 'darkArmor' });
  const darkMat = createAnimeToonMaterial({ color: 0x2a2f2b, gradient: 'darkArmor' });
  const glassMat = createAnimeToonMaterial({ color: 0x6ec7e8, emissive: 0x1e6080, emissiveIntensity: 0.35, gradient: 'skin' });
  const stripeMat = createAnimeToonMaterial({ color: 0xc9922a, gradient: 'armor' });

  const gBody = new THREE.BoxGeometry(2.6, 1.55, 5.4);
  const gNose = new THREE.BoxGeometry(2.1, 1.05, 1.6);
  const gWing = new THREE.BoxGeometry(8.2, 0.28, 1.65);
  const gTailBoom = new THREE.BoxGeometry(0.95, 0.75, 3.0);
  const gTailFin = new THREE.BoxGeometry(0.24, 1.75, 1.35);
  const gTailH = new THREE.BoxGeometry(3.4, 0.18, 0.95);

  const hullGeo = computeSmoothOutlineNormals(mergeStaticGeometries([
    { geo: gBody, matrix: makeMat4(0, 1.45, 0) },
    { geo: gNose, matrix: makeMat4(0, 1.15, 3.1, 0.18, 0, 0) },
    { geo: gWing, matrix: makeMat4(0, 2.15, 0.35) },
    { geo: gTailBoom, matrix: makeMat4(0, 1.75, -3.6) },
    { geo: gTailFin, matrix: makeMat4(-1.45, 2.45, -4.6) },
    { geo: gTailFin, matrix: makeMat4(+1.45, 2.45, -4.6) },
    { geo: gTailH, matrix: makeMat4(0, 2.85, -4.7) },
  ]));
  gBody.dispose(); gNose.dispose(); gWing.dispose(); gTailBoom.dispose(); gTailFin.dispose(); gTailH.dispose();
  shipGrp.add(makeOutlinedMesh(hullGeo, hullMat, { outline: 0.032, outlineColor: 0x151814 }));

  const gNacelle = new THREE.CylinderGeometry(0.55, 0.62, 1.85, 10);
  const gSkid = new THREE.BoxGeometry(0.22, 0.20, 4.4);
  const gStrut = new THREE.BoxGeometry(0.18, 0.75, 0.18);
  const gRamp = new THREE.BoxGeometry(2.1, 0.14, 2.2);
  const darkGeo = computeSmoothOutlineNormals(mergeStaticGeometries([
    { geo: gNacelle, matrix: makeMat4(-4.1, 2.45, 0.35) },
    { geo: gNacelle, matrix: makeMat4(+4.1, 2.45, 0.35) },
    { geo: gSkid, matrix: makeMat4(-1.35, 0.12, 0.2) },
    { geo: gSkid, matrix: makeMat4(+1.35, 0.12, 0.2) },
    { geo: gStrut, matrix: makeMat4(-1.25, 0.55, 1.5, 0, 0, 0.22) },
    { geo: gStrut, matrix: makeMat4(+1.25, 0.55, 1.5, 0, 0, -0.22) },
    { geo: gStrut, matrix: makeMat4(-1.25, 0.55, -1.2, 0, 0, 0.22) },
    { geo: gStrut, matrix: makeMat4(+1.25, 0.55, -1.2, 0, 0, -0.22) },
    { geo: gRamp, matrix: makeMat4(0, 0.42, -3.55, -0.34, 0, 0) },
  ]));
  gNacelle.dispose(); gSkid.dispose(); gStrut.dispose(); gRamp.dispose();
  shipGrp.add(makeOutlinedMesh(darkGeo, darkMat, { outline: 0.022, outlineColor: 0x121412 }));

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.68, 1.35), glassMat);
  canopy.position.set(0, 1.72, 2.55);
  canopy.rotation.x = 0.28;
  shipGrp.add(canopy);

  const stripes = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.24, 3.6), stripeMat);
  stripes.position.set(0, 1.65, -0.2);
  shipGrp.add(stripes);

  const bladeGeo = new THREE.BoxGeometry(4.4, 0.06, 0.26);
  const crossRotorGeo = mergeStaticGeometries([
    { geo: bladeGeo, matrix: makeMat4(0, 0, 0, 0, 0, 0) },
    { geo: bladeGeo, matrix: makeMat4(0, 0, 0, 0, Math.PI * 0.5, 0) },
  ]);
  bladeGeo.dispose();
  const rotorMat = new THREE.MeshBasicMaterial({ color: 0x222624 });
  const rotorBlurMat = new THREE.MeshBasicMaterial({ color: 0xd9dec8, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
  const discGeo = new THREE.CircleGeometry(2.2, 16);
  discGeo.rotateX(-Math.PI * 0.5);

  const rotors = [];
  for (const side of [-1, 1]) {
    const rPivot = new THREE.Group();
    rPivot.position.set(side * 4.1, 3.48, 0.35);
    const blades = new THREE.Mesh(crossRotorGeo, rotorMat);
    blades.userData.sharedGeometry = true;
    const disc = new THREE.Mesh(discGeo, rotorBlurMat);
    disc.userData.sharedGeometry = true;
    rPivot.add(blades, disc);
    shipGrp.add(rPivot);
    rotors.push({ pivot: rPivot, dir: side });
  }

  shipGrp.add(createContactShadow(8.5, 9.2, 0.72));
  return { group: grp, rotors, radarPivot, beaconRing, beaconMat };
}

/**
 * 3D Amphibious Landing Craft (LCVP) + Foaming Ocean Surf for OP-03 Seawall Landing!
 */
function buildAmphibiousBeachheadLanding() {
  const grp = new THREE.Group();

  // Wide slate-turquoise coastal ocean behind the beachhead!
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x356475 });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(420, 180), waterMat);
  ocean.rotation.x = -Math.PI * 0.5;
  ocean.position.set(0, 0.05, -94);
  grp.add(ocean);

  // White surf foam band pulsing along the shoreline
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xe6f2f5, transparent: true, opacity: 0.72, depthWrite: false });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(240, 4.5), foamMat);
  foam.rotation.x = -Math.PI * 0.5;
  foam.position.set(0, 0.08, -6.5);
  grp.add(foam);

  // 3 LCVP Steel Landing Boats beached at the water's edge (center boat has open ramp right behind spawn!)
  const boatMat = createAnimeToonMaterial({ color: 0x566066, gradient: 'darkArmor' });
  const gHull = new THREE.BoxGeometry(4.4, 1.5, 9.0);
  const gCab = new THREE.BoxGeometry(3.8, 1.4, 2.2);
  const gRamp = new THREE.BoxGeometry(3.4, 0.16, 3.2);
  const boatGeo = computeSmoothOutlineNormals(mergeStaticGeometries([
    { geo: gHull, matrix: makeMat4(0, 0.75, -5.2) },
    { geo: gCab, matrix: makeMat4(0, 1.9, -8.5) },
    { geo: gRamp, matrix: makeMat4(0, 0.25, 0.5, 0.12, 0, 0) },
  ]));
  gHull.dispose(); gCab.dispose(); gRamp.dispose();

  for (const [bx, bz, ry] of [[0, -10.5, 0], [-18, -13, 0.18], [18, -12, -0.15]]) {
    const boat = makeOutlinedMesh(boatGeo, boatMat, { outline: 0.03, outlineColor: 0x161a1e });
    boat.position.set(bx, 0, bz);
    boat.rotation.y = ry;
    boat.userData.sharedGeometry = true;
    boat.userData.sharedMaterial = true;
    grp.add(boat);
  }

  return { group: grp, foam, foamMat };
}

/**
 * Grand-Scale Horizon Ring (Alpine Mountains / Sahara Mesas / Coastal Cliffs) — 1 single InstancedMesh draw call!
 */
function buildHorizonRing(biome, bounds) {
  const grp = new THREE.Group();
  const mats = [];
  const count = 28;
  const rx = Math.max(bounds.width * 0.58, 130);
  const rz = Math.max(bounds.depth * 0.58, 140);

  let s = 881;
  const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = bounds.cx + Math.cos(a) * rx;
    const z = bounds.cz + Math.sin(a) * rz;
    if (biome === 'beachhead' && z < -25) continue; // Keep ocean horizon wide open!
    const w = 26 + rand() * 28;
    const h = biome === 'desert' ? (18 + rand() * 22) : biome === 'city' ? (24 + rand() * 34) : (22 + rand() * 30);
    mats.push(makeMat4(x, h * 0.45, z, 0, rand() * Math.PI, 0, w, h, w * (0.7 + rand() * 0.5)));
  }

  if (mats.length === 0) return grp;

  if (biome === 'desert') {
    // Monumental flat-top red sandstone mesas!
    const mesaGeo = new THREE.CylinderGeometry(0.55, 0.95, 1.0, 6);
    const mesaMat = new THREE.MeshLambertMaterial({ color: 0xb07549 });
    grp.add(buildInstancedBatch(mesaGeo, mesaMat, mats));
  } else if (biome === 'city') {
    // Towering smoky background skyline silhouettes!
    const skyGeo = new THREE.BoxGeometry(1, 1, 1);
    const skyMat = new THREE.MeshLambertMaterial({ color: 0x52575e });
    grp.add(buildInstancedBatch(skyGeo, skyMat, mats));
  } else {
    // Misty alpine ridges / glacial peaks / coastal headland cliffs
    const peakGeo = new THREE.ConeGeometry(0.95, 1.0, 5);
    const peakCol = biome === 'snow' ? 0xb4c7d6 : biome === 'beachhead' ? 0x62706c : 0x5e6f68;
    const peakMat = new THREE.MeshLambertMaterial({ color: peakCol });
    grp.add(buildInstancedBatch(peakGeo, peakMat, mats));
  }
  return grp;
}

/**
 * Ultra-fast 1-draw-call 3D Falling Snowfall Particle Volume for the Frostbound Tundra theater!
 */
function buildSnowfallSystem() {
  const count = 320;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3 + 0] = (Math.random() - 0.5) * 76;
    pos[i * 3 + 1] = Math.random() * 22;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 76;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xf4f9ff,
    size: 0.32,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return { points: pts, geo, mat, count };
}

function buildRelayStation(spec) {
  const grp = new THREE.Group();
  grp.position.set(spec.x, 0, spec.z);

  const steelMat = createAnimeToonMaterial({ color: 0x4b5348, gradient: 'darkArmor' });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xdfaa42 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xdfaa42, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xdfaa42, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });

  const gBase = new THREE.BoxGeometry(1.7, 0.9, 1.7);
  const gMast = new THREE.CylinderGeometry(0.14, 0.22, 4.8, 7);
  const gDish = new THREE.ConeGeometry(0.95, 0.55, 8);
  const towerGeo = computeSmoothOutlineNormals(mergeStaticGeometries([
    { geo: gBase, matrix: makeMat4(0, 0.45, 0) },
    { geo: gMast, matrix: makeMat4(0, 2.8, 0) },
    { geo: gDish, matrix: makeMat4(0, 4.4, 0.35, -0.9, 0, 0) },
  ]));
  gBase.dispose(); gMast.dispose(); gDish.dispose();
  grp.add(makeOutlinedMesh(towerGeo, steelMat, { outline: 0.022, outlineColor: 0x161914 }));

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), beaconMat);
  orb.position.set(0, 5.45, 0);
  grp.add(orb);

  const outerRing = new THREE.Mesh(new THREE.RingGeometry(spec.radius - 0.38, spec.radius, 28), ringMat);
  outerRing.rotation.x = -Math.PI * 0.5;
  outerRing.position.y = 0.06;
  grp.add(outerRing);

  const progDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 24), fillMat);
  progDisc.rotation.x = -Math.PI * 0.5;
  progDisc.position.y = 0.05;
  progDisc.scale.setScalar(0.1);
  grp.add(progDisc);

  return {
    id: spec.id, label: spec.label, x: spec.x, z: spec.z, radius: spec.radius,
    captureTime: spec.captureTime, progress: 0, captured: false,
    group: grp, orb, beaconMat, ringMat, fillMat, progDisc,
  };
}

/**
 * Dynamic 4-Biome Golf-Course & Physical Forward Base Builder!
 * Supports: 'woodland', 'desert', 'beachhead', 'city' + HQ-00 Physical Base landmarks!
 */
export function createCourseEnvironment(scene, course = TRAINING_COURSE) {
  const arenaGroup = new THREE.Group();
  arenaGroup.name = `Course_${course.id}`;
  scene.add(arenaGroup);

  const biome = course.biome || 'woodland';
  const spine = course.spine;
  const bounds = getCourseBounds(spine, 68);

  // 1. Biome Ground Plane & Sculpted Fairway Roads
  const groundTex = createBiomeGroundTexture(biome).clone();
  groundTex.needsUpdate = true;
  groundTex.repeat.set(Math.max(10, Math.round(bounds.width / 12)), Math.max(10, Math.round(bounds.depth / 12)));
  groundTex.wrapS = THREE.RepeatWrapping;
  groundTex.wrapT = THREE.RepeatWrapping;

  const groundGeo = new THREE.PlaneGeometry(bounds.width, bounds.depth, 1, 1);
  groundGeo.rotateX(-Math.PI * 0.5);
  const groundMesh = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ map: groundTex }));
  groundMesh.position.set(bounds.cx, 0, bounds.cz);
  groundMesh.receiveShadow = true;
  arenaGroup.add(groundMesh);

  // Fairway tracks / desert ruts / urban boulevard stripes (1 merged draw call!)
  const roadParts = [];
  const laneUnitGeo = new THREE.PlaneGeometry(1, 1);
  laneUnitGeo.rotateX(-Math.PI * 0.5);
  for (let i = 0; i < spine.length - 1; i++) {
    const a = spine[i];
    const b = spine[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const midX = (a.x + b.x) * 0.5;
    const midZ = (a.z + b.z) * 0.5;
    const px = Math.cos(yaw);
    const pz = -Math.sin(yaw);

    if (biome === 'city') {
      // Wide dark avenue + center dashed yellow street stripe!
      roadParts.push({ geo: laneUnitGeo, matrix: makeMat4(midX, 0.02, midZ, 0, yaw, 0, 16.0, 1, segLen + 6.0) });
    } else {
      for (const off of [-5.8, 5.8]) {
        roadParts.push({
          geo: laneUnitGeo,
          matrix: makeMat4(midX + px * off, 0.022, midZ + pz * off, 0, yaw, 0, 4.0, 1, segLen + 5.0),
        });
      }
    }
  }
  laneUnitGeo.dispose();
  if (roadParts.length > 0) {
    const roadColor = biome === 'desert' ? 0x9c7946 : biome === 'snow' ? 0x7b8d9c : biome === 'beachhead' ? 0x877b5c : biome === 'city' ? 0x323539 : 0x5c513e;
    const mudRoadMat = new THREE.MeshLambertMaterial({ color: roadColor, transparent: true, opacity: biome === 'city' ? 0.85 : biome === 'snow' ? 0.50 : 0.60, depthWrite: false });
    arenaGroup.add(new THREE.Mesh(mergeStaticGeometries(roadParts), mudRoadMat));
  }

  // City dashed yellow road centerlines
  if (biome === 'city') {
    const dashGeo = new THREE.PlaneGeometry(0.42, 4.2);
    dashGeo.rotateX(-Math.PI * 0.5);
    const dashes = [];
    for (let i = 0; i < spine.length - 1; i++) {
      const a = spine[i], b = spine[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const n = Math.floor(len / 9.0);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        dashes.push({ geo: dashGeo, matrix: makeMat4(a.x + dx * t, 0.032, a.z + dz * t, 0, yaw, 0) });
      }
    }
    dashGeo.dispose();
    if (dashes.length > 0) {
      arenaGroup.add(new THREE.Mesh(mergeStaticGeometries(dashes), new THREE.MeshBasicMaterial({ color: 0xc9a84a, transparent: true, opacity: 0.72, depthWrite: false })));
    }
  }

  // 2. GRAND HORIZON RING (Mountains / Desert Mesas / Coastal Cliffs / Distant Skyline!)
  arenaGroup.add(buildHorizonRing(biome, bounds));

  // Deterministic PRNG seeded by course ID
  let seed = 4099;
  for (let i = 0; i < course.id.length; i++) seed = (seed * 31 + course.id.charCodeAt(i)) % 2147483647;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const pushM = (arr, px, py, pz, rx, ry, rz, sx, sy, sz) => arr.push(makeMat4(px, py, pz, rx, ry, rz, sx, sy, sz));

  // Shell craters
  const craterTex = createCraterTexture();
  const craterGeo = new THREE.PlaneGeometry(1, 1);
  craterGeo.rotateX(-Math.PI * 0.5);
  const craterMat = new THREE.MeshBasicMaterial({ map: craterTex, transparent: true, depthWrite: false, opacity: 0.76 });
  const craterMats = [];
  const targetCraters = course.objectiveType === 'training' ? 12 : 46;
  for (let i = 0; i < targetCraters * 3 && craterMats.length < targetCraters; i++) {
    const cx = bounds.minX + 30 + rand() * (bounds.width - 60);
    const cz = bounds.minZ + 30 + rand() * (bounds.depth - 60);
    if (evaluateFairwayPoint(cx, cz, spine).margin > -2.5) continue;
    if (Math.hypot(cx - course.spawn.x, cz - course.spawn.z) < 11) continue;
    if (course.vtolPad && Math.hypot(cx - course.vtolPad.x, cz - course.vtolPad.z) < course.vtolPad.radius + 4) continue;
    if (course.hangarPad && Math.hypot(cx - course.hangarPad.x, cz - course.hangarPad.z) < course.hangarPad.radius + 5) continue;
    const sz = 2.6 + rand() * 3.8;
    pushM(craterMats, cx, 0.032, cz, 0, rand() * Math.PI * 2, 0, sz, 1, sz * (0.85 + rand() * 0.3));
  }
  arenaGroup.add(buildInstancedBatch(craterGeo, craterMat, craterMats));

  // 3. BIOME-SPECIFIC INSTANCED ARCHITECTURE & NATURAL BORDER FRAMING!
  const trunkMats = [], trunkCols = [];
  const canopyMats = [], canopyCols = [];
  const buildingMats = [], buildingCols = [];
  const sandbagMats = [];
  const concreteMats = [];
  const steelMats = [];
  const rockMats = [];

  const colDarkPineA = new THREE.Color(0x2d4a32);
  const colDarkPineB = new THREE.Color(0x233b29);
  const colOlivePine = new THREE.Color(0x3a5434);
  const colSnowSpruce = new THREE.Color(0x2a4448);
  const colSnowCap = new THREE.Color(0xdbe8f2);
  const colPalmGreen = new THREE.Color(0x4b6e34);
  const colTrunkLive = new THREE.Color(0x523c2c);
  const colTrunkChar = new THREE.Color(0x2b2725);
  const colPalmTrunk = new THREE.Color(0x7c5c3e);

  let propIdx = 0;
  function queueHedgehog(x, z, yaw, sc = 1.0) {
    for (const [rx, ry, rz] of [[0.62, yaw, 0.42], [-0.62, yaw + 1.05, 0.42], [0.52, yaw + 2.1, -0.52]]) {
      pushM(steelMats, x, 0.72 * sc, z, rx, ry, rz, 0.16 * sc, 2.05 * sc, 0.16 * sc);
    }
  }
  function queueSandbagWall(x, z, yaw, count = 4) {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < count; i++) {
        const lx = (i - (count - 1) * 0.5) * 0.96 + (row === 1 ? 0.24 : 0);
        pushM(sandbagMats, x + lx * cos, 0.22 + row * 0.36, z - lx * sin, 0, yaw + (rand() - 0.5) * 0.12, 0, 0.95, 0.36, 0.52);
      }
    }
  }
  function queueBunkerRuin(x, z, yaw) {
    pushM(concreteMats, x, 1.05, z, 0, yaw, 0, 4.8, 2.2, 0.70);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    pushM(concreteMats, x + 2.2 * cos, 0.65, z - 2.2 * sin, 0.08, yaw + 0.3, -0.1, 1.6, 1.3, 0.75);
  }

  // Dense Amphibious Seawall Czech Hedgehogs along the water's edge in OP-03!
  if (biome === 'beachhead') {
    for (let hx = -26; hx <= 26; hx += 6.5) {
      if (Math.abs(hx) < 5.5) continue; // Leave center landing lane open!
      queueHedgehog(hx + (rand() - 0.5) * 1.5, 16 + (rand() - 0.5) * 4, rand() * Math.PI, 1.25);
    }
    queueBunkerRuin(-20, 38, 0.35);
    queueBunkerRuin(20, 44, -0.35);
  }

  const gridStep = biome === 'city' ? 14.5 : 10.5;
  for (let gx = bounds.minX + 16; gx <= bounds.maxX - 16; gx += gridStep) {
    for (let gz = bounds.minZ + 16; gz <= bounds.maxZ - 16; gz += gridStep) {
      if (biome === 'beachhead' && gz < 2) continue; // Keep ocean surf clear!
      const px = gx + (rand() - 0.5) * (biome === 'city' ? 2.6 : 5.2);
      const pz = gz + (rand() - 0.5) * (biome === 'city' ? 2.6 : 5.2);
      const ev = evaluateFairwayPoint(px, pz, spine);
      const s = propIdx++;

      if (ev.margin >= 3.2 && ev.margin <= 28.0) {
        if (biome === 'city') {
          // Towering multi-story ruined urban buildings lining the street canyon!
          const bw = 9.5 + rand() * 5.0;
          const bd = 9.5 + rand() * 5.0;
          const bh = 13.0 + rand() * 22.0;
          pushM(buildingMats, px, bh * 0.5, pz, 0, (s % 4) * Math.PI * 0.5, 0, bw, bh, bd);
          const shade = 0.78 + rand() * 0.28;
          buildingCols.push(new THREE.Color(shade, shade * 0.98, shade * 0.94));
        } else if (biome === 'desert') {
          if (s % 3 === 0) {
            // Desert sandstone rock pillars & boulders
            const sc = 2.4 + rand() * 3.2;
            pushM(rockMats, px, sc * 0.55, pz, rand() * 0.3, rand() * 6, rand() * 0.3, sc * 1.1, sc * 0.85, sc);
          } else if (s % 2 === 0) {
            // Desert oasis palm trees!
            const sc = 1.0 + rand() * 0.45;
            pushM(trunkMats, px, 2.4 * sc, pz, (rand() - 0.5) * 0.16, s, (rand() - 0.5) * 0.16, 0.65 * sc, 1.9 * sc, 0.65 * sc);
            trunkCols.push(colPalmTrunk);
            pushM(canopyMats, px, 4.9 * sc, pz, 0, s, 0, 2.8 * sc, 1.15 * sc, 2.8 * sc);
            canopyCols.push(colPalmGreen);
          }
        } else {
          // Woodland & Beachhead cliffs: towering dark pines & coastal rocks
          const sc = 1.05 + rand() * 0.58;
          if (biome === 'beachhead' && gz < 52) {
            pushM(rockMats, px, 1.8 * sc, pz, rand() * 0.3, rand() * 6, rand() * 0.3, 2.8 * sc, 2.2 * sc, 2.6 * sc);
          } else if (s % 7 === 0 && course.objectiveType !== 'training') {
            pushM(trunkMats, px, 1.8 * sc, pz, (rand() - 0.5) * 0.25, s, (rand() - 0.5) * 0.25, 0.85 * sc, 1.5 * sc, 0.85 * sc);
            trunkCols.push(colTrunkChar);
          } else {
            pushM(trunkMats, px, 1.5 * sc, pz, 0, s, 0, sc, sc * 1.15, sc);
            trunkCols.push(colTrunkLive);
            if (biome === 'snow') {
              pushM(canopyMats, px, 4.0 * sc, pz, 0, s, 0, 2.45 * sc, 3.1 * sc, 2.45 * sc);
              canopyCols.push(colSnowSpruce);
              pushM(canopyMats, px, 6.4 * sc, pz, 0, s + 0.8, 0, 1.72 * sc, 2.6 * sc, 1.72 * sc);
              canopyCols.push(colSnowCap);
            } else {
              const col = s % 3 === 0 ? colOlivePine : s % 2 === 0 ? colDarkPineA : colDarkPineB;
              pushM(canopyMats, px, 4.0 * sc, pz, 0, s, 0, 2.45 * sc, 3.1 * sc, 2.45 * sc);
              canopyCols.push(col);
              pushM(canopyMats, px, 6.4 * sc, pz, 0, s + 0.8, 0, 1.65 * sc, 2.6 * sc, 1.65 * sc);
              canopyCols.push(colDarkPineA);
            }
          }
        }
      } else if (ev.margin > -2.5 && ev.margin < 1.8 && rand() < 0.28) {
        const angleToSpine = Math.atan2(ev.nearestX - px, ev.nearestZ - pz);
        const r = rand();
        if (r < 0.32) queueHedgehog(px, pz, rand() * Math.PI, 1.08);
        else if (r < 0.58) queueSandbagWall(px, pz, angleToSpine + Math.PI * 0.5, 4);
        else if (r < 0.80) queueBunkerRuin(px, pz, angleToSpine + Math.PI * 0.5);
        else pushM(rockMats, px, 0.45, pz, rand(), rand() * 6, rand(), 1.2 + rand() * 0.8, 0.7 + rand() * 0.4, 1.1 + rand() * 0.7);
      }
    }
  }

  // Training Base firing-range sandbag backstops + leading chevron lanes!
  if (course.objectiveType === 'training') {
    queueSandbagWall(2, 36, 0.0, 5);
    queueSandbagWall(2, 72, 0.0, 9);
    if (course.vtolPad) {
      arenaGroup.add(buildLeadingLane(course.spawn.x + 2, course.spawn.z + 6, course.vtolPad.x - 4, course.vtolPad.z - 6, 0xdfaa42));
    }
    if (course.hangarPad) {
      arenaGroup.add(buildLeadingLane(course.spawn.x - 2, course.spawn.z + 6, course.hangarPad.x + 4, course.hangarPad.z - 2, 0x99b88a));
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 2.6, 5);
  const canopyGeo = new THREE.ConeGeometry(1.0, 1.5, 5);
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  const whiteToon = createAnimeToonMaterial({ color: 0xffffff, gradient: 'foliage' });
  const sandbagMat = createAnimeToonMaterial({ color: biome === 'desert' ? 0xc2aa7c : biome === 'snow' ? 0xb5c2cc : 0xa69472, gradient: 'armor' });
  const concreteMat = createAnimeToonMaterial({ color: biome === 'desert' ? 0xa88f6c : biome === 'snow' ? 0x9aa9b5 : 0x7e8185, gradient: 'armor' });
  const steelMat = createAnimeToonMaterial({ color: 0x454952, gradient: 'darkArmor' });
  const rockMat = createAnimeToonMaterial({ color: biome === 'desert' ? 0xb57b4a : biome === 'snow' ? 0x9ab3c7 : 0x676b6d, gradient: 'armor' });

  arenaGroup.add(
    buildInstancedBatch(trunkGeo, whiteToon, trunkMats, { colors: trunkCols }),
    buildInstancedBatch(canopyGeo, whiteToon, canopyMats, { colors: canopyCols }),
    buildInstancedBatch(boxGeo, sandbagMat, sandbagMats, { outline: 0.015, outlineColor: 0x262119 }),
    buildInstancedBatch(boxGeo, concreteMat, concreteMats, { outline: 0.022, outlineColor: 0x222428 }),
    buildInstancedBatch(boxGeo, steelMat, steelMats, { outline: 0.012, outlineColor: 0x13151a }),
    buildInstancedBatch(rockGeo, rockMat, rockMats)
  );

  if (buildingMats.length > 0) {
    const cityTex = createCityBuildingTexture();
    const cityMat = createAnimeToonMaterial({ color: 0xffffff, map: cityTex, gradient: 'armor' });
    arenaGroup.add(buildInstancedBatch(boxGeo, cityMat, buildingMats, { colors: buildingCols, outline: 0.028, outlineColor: 0x181a1e }));
  }

  // 4. PHYSICAL BASE LANDMARKS (VTOL Pad, Physical Hangar Building) & AMPHIBIOUS LANDING CRAFT!
  let vtolRig = null;
  if (course.vtolPad) {
    vtolRig = buildVtolPadAndDropship(course.vtolPad);
    arenaGroup.add(vtolRig.group);
  }

  let hangarRig = null;
  if (course.hangarPad) {
    hangarRig = buildPhysicalHangarBuilding(course.hangarPad);
    arenaGroup.add(hangarRig.group);
  }

  let beachRig = null;
  if (course.landingCraft) {
    beachRig = buildAmphibiousBeachheadLanding();
    arenaGroup.add(beachRig.group);
  }

  let snowRig = null;
  if (biome === 'snow') {
    snowRig = buildSnowfallSystem();
    arenaGroup.add(snowRig.points);
  }

  // 5. RADIO RELAY CAPTURE STATIONS
  const relays = [];
  for (const rSpec of (course.relays || [])) {
    const r = buildRelayStation(rSpec);
    arenaGroup.add(r.group);
    relays.push(r);
  }

  // 6. EXPLOSIVE RED FUEL DRUMS & AMMO CRATES
  const barrelMat = createAnimeToonMaterial({ color: 0xc84231, gradient: 'armor' });
  const barrelBandMat = new THREE.MeshBasicMaterial({ color: 0xffe07d });
  const crateMat = createAnimeToonMaterial({ color: biome === 'desert' ? 0x998456 : 0x7a784e, gradient: 'armor' });

  const barrelGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.05, 8);
  const bandGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.16, 8);
  const crateGeo = new THREE.BoxGeometry(0.96, 0.96, 0.96);

  const props = [];
  function addProp(type, x, z) {
    const halfH = type === 'barrel' ? 0.525 : 0.48;
    const grp = new THREE.Group();
    grp.position.set(x, halfH, z);

    const body = makeOutlinedMesh(type === 'barrel' ? barrelGeo : crateGeo, type === 'barrel' ? barrelMat : crateMat, {
      outline: 0.016, outlineColor: 0x1b1917,
    });
    body.userData.sharedGeometry = true;
    body.userData.sharedMaterial = true;
    grp.add(body);

    if (type === 'barrel') {
      const stripe = new THREE.Mesh(bandGeo, barrelBandMat);
      stripe.userData.sharedGeometry = true;
      stripe.userData.sharedMaterial = true;
      grp.add(stripe);
    }

    const shadow = createContactShadow(1.3, 1.3, 0.65);
    shadow.position.y = -halfH + 0.04;
    grp.add(shadow);

    arenaGroup.add(grp);
    props.push({
      mesh: grp, type, explosive: type === 'barrel', alive: true, respawnTimer: 0,
      homeX: x, homeZ: z, radius: type === 'barrel' ? 0.52 : 0.60, halfH,
      vel: new THREE.Vector3(), angVel: new THREE.Vector3(),
    });
  }

  for (const [bx, bz] of (course.barrels || [])) addProp('barrel', bx, bz);
  for (const [cx, cz] of (course.crates || [])) addProp('crate', cx, cz);

  const _seg = new THREE.Line3();
  const _closest = new THREE.Vector3();
  const _delta = new THREE.Vector3();

  function detonateBarrel(p, onBarrelDetonate) {
    if (!p.alive) return;
    p.alive = false;
    p.respawnTimer = 20.0;
    p.mesh.visible = false;
    if (onBarrelDetonate) onBarrelDetonate(p.mesh.position.clone());
  }

  function applyBlastToProps(origin, radius, strength, onBarrelDetonate) {
    for (const p of props) {
      if (!p.alive) continue;
      _delta.copy(p.mesh.position).sub(origin);
      const dist = _delta.length();
      if (dist < radius) {
        if (p.explosive && dist < radius * 0.85) detonateBarrel(p, onBarrelDetonate);
        else {
          const falloff = 1 - dist / radius;
          _delta.y = 0.7; _delta.normalize();
          p.vel.addScaledVector(_delta, strength * falloff);
          p.vel.y += 5.0 * falloff;
          p.angVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14);
        }
      }
    }
  }

  function checkPropShellHit(prevPos, currPos, onBarrelDetonate) {
    _seg.set(prevPos, currPos);
    for (const p of props) {
      if (!p.alive) continue;
      _seg.closestPointToPoint(p.mesh.position, true, _closest);
      if (_closest.distanceTo(p.mesh.position) <= p.radius + 0.24) {
        if (p.explosive) {
          detonateBarrel(p, onBarrelDetonate);
          return { hit: true, barrelBlast: true, point: _closest.clone() };
        }
        applyBlastToProps(_closest, 4.5, 16, onBarrelDetonate);
        return { hit: true, barrelBlast: false, point: _closest.clone() };
      }
    }
    return null;
  }

  function collideTank(tankPos, tankVel, tankRadius = 1.48) {
    for (const p of props) {
      if (!p.alive) continue;
      const dx = p.mesh.position.x - tankPos.x;
      const dz = p.mesh.position.z - tankPos.z;
      const distSq = dx * dx + dz * dz;
      const minD = tankRadius + p.radius;
      if (distSq < minD * minD && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist, nz = dz / dist;
        p.mesh.position.x += nx * (minD - dist);
        p.mesh.position.z += nz * (minD - dist);
        const pushSpd = Math.max(4.2, tankVel.length() * 1.5);
        p.vel.x += nx * pushSpd;
        p.vel.z += nz * pushSpd;
        p.vel.y = Math.max(p.vel.y, 2.2);
      }
    }
  }

  function isPlayerOnVtolPad(playerPos) {
    if (!course.vtolPad) return false;
    return Math.hypot(playerPos.x - course.vtolPad.x, playerPos.z - course.vtolPad.z) <= course.vtolPad.radius;
  }

  function isPlayerOnHangarPad(playerPos) {
    if (!course.hangarPad) return false;
    return Math.hypot(playerPos.x - course.hangarPad.x, playerPos.z - course.hangarPad.z) <= course.hangarPad.radius;
  }

  let animTime = 0;

  function update(dt, { playerPos = null, onRelayCaptured = null } = {}) {
    const step = Math.min(dt, 0.05);
    animTime += step;

    if (vtolRig) {
      const onPad = playerPos ? isPlayerOnVtolPad(playerPos) : false;
      const spinSpd = onPad ? 24.0 : 14.5;
      for (const r of vtolRig.rotors) r.pivot.rotation.y += step * spinSpd * r.dir;
      vtolRig.radarPivot.rotation.y += step * 1.3;
      vtolRig.beaconMat.color.setHex(onPad ? 0x67d863 : 0xdfaa42);
      vtolRig.beaconMat.opacity = onPad ? 0.94 : (0.45 + Math.sin(animTime * 4.0) * 0.28);
      vtolRig.beaconRing.scale.setScalar(onPad ? 1.03 : 1.0 + Math.sin(animTime * 3.0) * 0.025);
    }

    if (hangarRig) {
      const onBay = playerPos ? isPlayerOnHangarPad(playerPos) : false;
      hangarRig.beaconMat.color.setHex(onBay ? 0x67d863 : 0xdfaa42);
      hangarRig.beaconMat.opacity = onBay ? 0.94 : (0.45 + Math.sin(animTime * 3.6 + 1.2) * 0.26);
    }

    if (beachRig) {
      beachRig.foam.position.z = -6.5 + Math.sin(animTime * 1.8) * 1.6;
      beachRig.foamMat.opacity = 0.56 + Math.sin(animTime * 1.8) * 0.22;
    }

    if (snowRig) {
      if (playerPos) snowRig.points.position.set(playerPos.x, 0, playerPos.z);
      const pArr = snowRig.geo.attributes.position.array;
      for (let i = 0; i < snowRig.count; i++) {
        pArr[i * 3 + 0] += Math.sin(animTime + i) * 1.1 * step;
        pArr[i * 3 + 1] -= (3.6 + (i % 5) * 0.55) * step;
        if (pArr[i * 3 + 1] < 0.2) pArr[i * 3 + 1] = 22.0;
      }
      snowRig.geo.attributes.position.needsUpdate = true;
    }

    for (const rl of relays) {
      rl.orb.rotation.y += step * 2.2;
      if (!rl.captured && playerPos) {
        const inZone = Math.hypot(playerPos.x - rl.x, playerPos.z - rl.z) <= rl.radius;
        if (inZone) {
          rl.progress = Math.min(1, rl.progress + step / rl.captureTime);
          rl.ringMat.color.setHex(0x88e06c);
          rl.fillMat.color.setHex(0x88e06c);
          rl.fillMat.opacity = 0.28;
          if (rl.progress >= 1) {
            rl.captured = true;
            rl.beaconMat.color.setHex(0x63d668);
            rl.ringMat.color.setHex(0x63d668);
            rl.fillMat.color.setHex(0x63d668);
            rl.fillMat.opacity = 0.22;
            if (onRelayCaptured) onRelayCaptured(rl);
          }
        } else {
          rl.ringMat.color.setHex(0xdfaa42);
          rl.fillMat.color.setHex(0xdfaa42);
          rl.fillMat.opacity = 0.16;
        }
      }
      rl.progDisc.scale.setScalar(Math.max(0.25, rl.radius * Math.max(0.06, rl.progress)));
    }

    for (const p of props) {
      if (!p.alive) {
        p.respawnTimer -= step;
        if (p.respawnTimer <= 0) {
          p.alive = true;
          p.mesh.visible = true;
          p.mesh.position.set(p.homeX, p.halfH, p.homeZ);
          p.mesh.rotation.set(0, 0, 0);
          p.vel.set(0, 0, 0);
          p.angVel.set(0, 0, 0);
        }
        continue;
      }
      if (p.vel.lengthSq() > 0.001 || p.mesh.position.y > p.halfH + 0.01) {
        p.vel.y -= 24 * step;
        p.mesh.position.addScaledVector(p.vel, step);
        p.mesh.rotation.x += p.angVel.x * step;
        p.mesh.rotation.y += p.angVel.y * step;
        p.mesh.rotation.z += p.angVel.z * step;
        if (p.mesh.position.y <= p.halfH) {
          p.mesh.position.y = p.halfH;
          p.vel.y = p.vel.y < -1.8 ? -p.vel.y * 0.34 : 0;
          p.vel.x *= Math.exp(-7.2 * step);
          p.vel.z *= Math.exp(-7.2 * step);
          p.angVel.multiplyScalar(Math.exp(-8.0 * step));
        }
        clampPositionToFairway(p.mesh.position, spine, 1.0);
      }
    }
  }

  function dispose() {
    scene.remove(arenaGroup);
    disposeHierarchy(arenaGroup);
    groundTex.dispose();
    barrelGeo.dispose(); bandGeo.dispose(); crateGeo.dispose();
    barrelMat.dispose(); barrelBandMat.dispose(); crateMat.dispose();
    trunkGeo.dispose(); canopyGeo.dispose(); rockGeo.dispose(); boxGeo.dispose();
    whiteToon.dispose(); sandbagMat.dispose(); concreteMat.dispose(); steelMat.dispose(); rockMat.dispose();
  }

  return {
    course, spine, arenaGroup, props, relays,
    isPlayerOnVtolPad, isPlayerOnHangarPad,
    applyBlastToProps, checkPropShellHit, collideTank, update, dispose,
  };
}
