import * as THREE from 'three';
import { createAnimeToonMaterial, makeOutlinedMesh, computeSmoothOutlineNormals, disposeHierarchy } from './toon.js';
import { createContactShadow, mergeStaticGeometries } from './geoUtils.js';
import {
  createArmorTexture,
  createEngineDeckTexture,
  createEmblemTexture,
  createTrackTexture,
  createRoadWheelTexture,
} from './textures.js';
import { createChibiCommander } from './commanderModel.js';
import { TANKS, COMMANDERS } from './roster.js';

function createTrackBeltGeometry(length = 2.44, height = 0.56, width = 0.44) {
  const r = height * 0.5;
  const halfStraight = length * 0.5 - r;

  const pts = [];
  const arcSteps = 6; // Slimmed from 10 -> 6 (smooth silhouette, 40% fewer tris!)
  for (let i = 0; i <= arcSteps; i++) {
    const a = Math.PI * 0.5 - (i / arcSteps) * Math.PI;
    pts.push(new THREE.Vector2(halfStraight + Math.cos(a) * r, Math.sin(a) * r));
  }
  for (let i = 0; i <= arcSteps; i++) {
    const a = -Math.PI * 0.5 - (i / arcSteps) * Math.PI;
    pts.push(new THREE.Vector2(-halfStraight + Math.cos(a) * r, Math.sin(a) * r));
  }

  const positions = [];
  const uvs = [];
  const indices = [];

  const cumLen = [0];
  let totalLen = 0;
  for (let i = 1; i < pts.length; i++) {
    totalLen += pts[i].distanceTo(pts[i - 1]);
    cumLen.push(totalLen);
  }

  const halfW = width * 0.5;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const v = cumLen[i] / totalLen;
    positions.push(-halfW, p.y, p.x); uvs.push(0, v);
    positions.push(halfW, p.y, p.x);  uvs.push(1, v);
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const addCap = (xPos, flip) => {
    const centerIdx = positions.length / 3;
    positions.push(xPos, 0, 0); uvs.push(0.5, 0.5);
    const startIdx = positions.length / 3;
    for (let i = 0; i < pts.length; i++) {
      positions.push(xPos, pts[i].y, pts[i].x); uvs.push(0.5, 0.5);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      if (flip) indices.push(centerIdx, startIdx + i, startIdx + i + 1);
      else indices.push(centerIdx, startIdx + i + 1, startIdx + i);
    }
  };

  addCap(halfW * 0.96, false);
  addCap(-halfW * 0.96, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  computeSmoothOutlineNormals(geo);
  return geo;
}

function createHullGeometry(chassisType) {
  const shape = new THREE.Shape();
  let width = 1.52;

  if (chassisType === 'tiger') {
    width = 1.78;
    shape.moveTo(-1.32, 0.24); shape.lineTo(1.22, 0.24); shape.lineTo(1.36, 0.48);
    shape.lineTo(1.24, 0.86); shape.lineTo(-1.32, 0.86); shape.lineTo(-1.36, 0.36);
  } else if (chassisType === 'chaffee') {
    width = 1.38;
    shape.moveTo(-1.02, 0.24); shape.lineTo(0.82, 0.24); shape.lineTo(1.12, 0.46);
    shape.lineTo(0.76, 0.72); shape.lineTo(-0.78, 0.72); shape.lineTo(-1.08, 0.60); shape.lineTo(-1.08, 0.34);
  } else if (chassisType === 'panther') {
    width = 1.58;
    shape.moveTo(-1.26, 0.22); shape.lineTo(0.92, 0.22); shape.lineTo(1.42, 0.44);
    shape.lineTo(0.72, 0.84); shape.lineTo(-0.84, 0.84); shape.lineTo(-1.34, 0.72); shape.lineTo(-1.30, 0.34);
  } else {
    width = 1.52;
    shape.moveTo(-1.18, 0.22); shape.lineTo(0.86, 0.22); shape.lineTo(1.26, 0.44);
    shape.lineTo(0.80, 0.78); shape.lineTo(-0.74, 0.78); shape.lineTo(-1.26, 0.68); shape.lineTo(-1.26, 0.34);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.038,
    bevelSize: 0.032,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  computeSmoothOutlineNormals(geo);
  return geo;
}

function createTurretGeometry(chassisType) {
  const shape = new THREE.Shape();
  let depth = 0.62, taperTop = 0.14;

  if (chassisType === 'tiger') {
    depth = 0.68; taperTop = 0.05;
    shape.moveTo(-0.56, -0.72); shape.lineTo(-0.82, -0.28); shape.lineTo(-0.84, 0.35);
    shape.quadraticCurveTo(-0.72, 0.86, 0, 0.90); shape.quadraticCurveTo(0.72, 0.86, 0.84, 0.35);
    shape.lineTo(0.82, -0.28); shape.lineTo(0.56, -0.72);
  } else if (chassisType === 'chaffee') {
    depth = 0.56; taperTop = 0.18;
    shape.moveTo(-0.46, -0.58);
    shape.quadraticCurveTo(-0.72, -0.25, -0.64, 0.35);
    shape.quadraticCurveTo(-0.48, 0.74, 0, 0.76);
    shape.quadraticCurveTo(0.48, 0.74, 0.64, 0.35);
    shape.quadraticCurveTo(0.72, -0.25, 0.46, -0.58);
  } else if (chassisType === 'panther') {
    depth = 0.64; taperTop = 0.24;
    shape.moveTo(-0.48, -0.72); shape.lineTo(-0.74, -0.05); shape.lineTo(-0.62, 0.82);
    shape.lineTo(0.62, 0.82); shape.lineTo(0.74, -0.05); shape.lineTo(0.48, -0.72);
  } else {
    shape.moveTo(-0.52, -0.68); shape.lineTo(-0.76, -0.20); shape.lineTo(-0.68, 0.62);
    shape.lineTo(-0.48, 0.84); shape.lineTo(0.48, 0.84); shape.lineTo(0.68, 0.62);
    shape.lineTo(0.76, -0.20); shape.lineTo(0.52, -0.68);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.042,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geo.rotateX(-Math.PI * 0.5);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) + 0.06) / (depth + 0.12), 0, 1);
    pos.setX(i, pos.getX(i) * (1.0 - t * taperTop));
    pos.setZ(i, pos.getZ(i) * (1.0 - t * (taperTop * 0.55)));
  }

  geo.computeVertexNormals();
  computeSmoothOutlineNormals(geo);
  return geo;
}

/**
 * Low-poly optimized multi-chassis Chibi Tank builder with full VRAM disposal support!
 */
export function createChibiTank(tankDef = TANKS[0], commanderDef = COMMANDERS[0], { showCommander = true } = {}) {
  const ct = tankDef.chassisType;
  const col = tankDef.colors;

  const root = new THREE.Group();
  root.name = `Tank_${tankDef.id}`;

  const chassisPivot = new THREE.Group();
  chassisPivot.position.set(0, 0.34, 0);
  root.add(chassisPivot);

  // Ultra-fast grounded contact shadow (keeps tank planted even with real-time shadow maps OFF!)
  const contactShadow = createContactShadow(ct === 'tiger' ? 3.5 : 3.0, ct === 'tiger' ? 4.0 : 3.5, 0.85);
  root.add(contactShadow);

  const hullTex = createArmorTexture({ baseColor: col.armor, variant: 'hull', camo: col.camo });
  const skirtTex = createArmorTexture({ baseColor: col.skirt, variant: 'skirt', camo: col.camo });
  const engineTex = createEngineDeckTexture(col.trim);
  const emblemTex = createEmblemTexture(col.emblem);
  const leftTrackTex = createTrackTexture();
  const rightTrackTex = createTrackTexture();
  const hubColorHex = '#' + new THREE.Color(col.armor).lerp(new THREE.Color(0x9aa4b2), 0.25).getHexString();
  const wheelCapTex = createRoadWheelTexture(hubColorHex);

  const armorMat = createAnimeToonMaterial({ color: 0xffffff, map: hullTex, gradient: 'darkArmor' });
  const skirtMat = createAnimeToonMaterial({ color: 0xffffff, map: skirtTex, gradient: 'darkArmor' });
  const darkTrimMat = createAnimeToonMaterial({ color: new THREE.Color(col.trim).getHex(), gradient: 'darkArmor' });
  const gunMetalMat = createAnimeToonMaterial({ color: new THREE.Color(col.gun).getHex(), gradient: 'darkArmor' });
  const engineMat = createAnimeToonMaterial({ color: 0xffffff, map: engineTex, gradient: 'darkArmor' });
  const wheelCapMat = createAnimeToonMaterial({ color: 0xffffff, map: wheelCapTex, gradient: 'darkArmor' });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc });
  const emblemMat = new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true, alphaTest: 0.15, polygonOffset: true, polygonOffsetFactor: -2 });
  const leftTrackMat = createAnimeToonMaterial({ color: 0xffffff, map: leftTrackTex, gradient: 'darkArmor' });
  const rightTrackMat = createAnimeToonMaterial({ color: 0xffffff, map: rightTrackTex, gradient: 'darkArmor' });

  const tankInk = 0x14171c;

  const spec = {
    centurion: { trackX: 0.96, trackLen: 2.44, trackW: 0.44, fenderW: 0.50, fenderZ: 2.52, hasSkirt: true,  turretY: 0.58, barrelLen: 1.48, barrelR: 0.084, brakeScale: 1.0,  emblemX: 0.78, antennaCount: 2 },
    chaffee:   { trackX: 0.86, trackLen: 2.18, trackW: 0.38, fenderW: 0.42, fenderZ: 2.22, hasSkirt: false, turretY: 0.52, barrelLen: 1.18, barrelR: 0.072, brakeScale: 0.65, emblemX: 0.67, antennaCount: 1 },
    tiger:     { trackX: 1.10, trackLen: 2.66, trackW: 0.56, fenderW: 0.58, fenderZ: 2.74, hasSkirt: false, turretY: 0.66, barrelLen: 1.66, barrelR: 0.102, brakeScale: 1.38, emblemX: 0.86, antennaCount: 1 },
    panther:   { trackX: 0.98, trackLen: 2.62, trackW: 0.48, fenderW: 0.50, fenderZ: 2.68, hasSkirt: true,  turretY: 0.64, barrelLen: 1.92, barrelR: 0.076, brakeScale: 1.08, emblemX: 0.74, antennaCount: 2 },
  }[ct];

  // 1. Hull
  const hullGroup = new THREE.Group();
  hullGroup.position.set(0, -0.22, 0);
  chassisPivot.add(hullGroup);

  hullGroup.add(makeOutlinedMesh(createHullGeometry(ct), armorMat, { outline: 0.024, outlineColor: tankInk }));

  const engineDeck = makeOutlinedMesh(new THREE.BoxGeometry(ct === 'tiger' ? 1.45 : 1.24, 0.06, 0.62), engineMat, { outline: 0.012, outlineColor: tankInk });
  engineDeck.position.set(0, ct === 'tiger' ? 0.88 : ct === 'panther' ? 0.83 : 0.76, -0.88);
  engineDeck.rotation.x = ct === 'tiger' ? 0 : 0.12;
  hullGroup.add(engineDeck);

  // Helper to build local placement matrices for static geometry merging
  const _mObj = new THREE.Object3D();
  const makeMat4 = (px, py, pz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    _mObj.position.set(px, py, pz);
    _mObj.rotation.set(rx, ry, rz);
    _mObj.scale.set(sx, sy, sz);
    _mObj.updateMatrix();
    return _mObj.matrix.clone();
  };

  // Shared per-tank reusable geometries merged into minimal draw calls!
  const lampGeo = new THREE.CylinderGeometry(0.082, 0.092, 0.14, 10);
  lampGeo.rotateX(Math.PI * 0.5);
  const lensGeo = new THREE.CircleGeometry(0.066, 10);
  const fenderGeo = new THREE.BoxGeometry(spec.fenderW, 0.11, spec.fenderZ);
  const exhaustGeo = ct === 'tiger'
    ? new THREE.CylinderGeometry(0.085, 0.095, 0.48, 8)
    : new THREE.BoxGeometry(0.30, 0.15, 0.22);

  const darkTrimParts = [];
  const lampHousingParts = [];
  const lampLensParts = [];
  const skirtParts = [];

  let skirtGeo = null;
  if (spec.hasSkirt) {
    const halfL = spec.trackLen * 0.51;
    const skirtShape = new THREE.Shape();
    skirtShape.moveTo(-halfL, 0.36); skirtShape.lineTo(halfL, 0.36); skirtShape.lineTo(halfL - 0.04, 0.06);
    skirtShape.lineTo(halfL - 0.30, -0.03); skirtShape.lineTo(-halfL + 0.28, -0.03); skirtShape.lineTo(-halfL + 0.02, 0.08);
    skirtShape.closePath();
    skirtGeo = new THREE.ExtrudeGeometry(skirtShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
    skirtGeo.translate(0, 0, -0.035);
    skirtGeo.rotateY(-Math.PI * 0.5);
  }

  for (const side of [-1, 1]) {
    darkTrimParts.push({ geo: fenderGeo, matrix: makeMat4(side * spec.trackX, ct === 'tiger' ? 0.72 : 0.66, 0.02) });
    lampHousingParts.push({ geo: lampGeo, matrix: makeMat4(side * (spec.trackX - 0.08), ct === 'tiger' ? 0.84 : 0.78, spec.fenderZ * 0.42) });
    lampLensParts.push({ geo: lensGeo, matrix: makeMat4(side * (spec.trackX - 0.08), ct === 'tiger' ? 0.84 : 0.78, spec.fenderZ * 0.42 + 0.075) });

    if (skirtGeo) {
      skirtParts.push({ geo: skirtGeo, matrix: makeMat4(side * (spec.trackX + spec.trackW * 0.5 + 0.02), 0.34, 0) });
    }
    if (ct === 'tiger') {
      darkTrimParts.push({ geo: exhaustGeo, matrix: makeMat4(side * 0.54, 0.68, -1.42) });
    } else {
      darkTrimParts.push({ geo: exhaustGeo, matrix: makeMat4(side * 0.52, 0.62, -spec.fenderZ * 0.5) });
    }
  }

  if (ct === 'tiger') {
    const visorGeo = new THREE.BoxGeometry(0.42, 0.14, 0.12);
    darkTrimParts.push({ geo: visorGeo, matrix: makeMat4(-0.42, 0.72, 1.32) });
    const hullMg = makeOutlinedMesh(new THREE.CylinderGeometry(0.032, 0.04, 0.24, 8), gunMetalMat, { outline: 0.008, outlineColor: tankInk });
    hullMg.rotation.x = Math.PI * 0.5;
    hullMg.position.set(0.44, 0.72, 1.38);
    hullGroup.add(hullMg);
  }

  // Merged hull sub-assemblies (cuts 18+ hull draw calls down to 6!)
  const mergedTrimGeo = computeSmoothOutlineNormals(mergeStaticGeometries(darkTrimParts));
  hullGroup.add(makeOutlinedMesh(mergedTrimGeo, darkTrimMat, { outline: 0.016, outlineColor: tankInk }));

  const mergedLampsGeo = computeSmoothOutlineNormals(mergeStaticGeometries(lampHousingParts));
  hullGroup.add(makeOutlinedMesh(mergedLampsGeo, gunMetalMat, { outline: 0.010, outlineColor: tankInk }));
  hullGroup.add(new THREE.Mesh(mergeStaticGeometries(lampLensParts), headlightMat));

  if (skirtParts.length > 0) {
    const mergedSkirtGeo = computeSmoothOutlineNormals(mergeStaticGeometries(skirtParts));
    hullGroup.add(makeOutlinedMesh(mergedSkirtGeo, skirtMat, { outline: 0.018, outlineColor: tankInk }));
  }

  lampGeo.dispose(); lensGeo.dispose(); fenderGeo.dispose(); exhaustGeo.dispose();
  if (skirtGeo) skirtGeo.dispose();

  const exhaustLeft = new THREE.Object3D();
  exhaustLeft.position.set(0.54, 0.68, -spec.fenderZ * 0.54);
  hullGroup.add(exhaustLeft);
  const exhaustRight = new THREE.Object3D();
  exhaustRight.position.set(-0.54, 0.68, -spec.fenderZ * 0.54);
  hullGroup.add(exhaustRight);

  // 2. Running Gear — ALL 10-12 spinning road wheels in ONE SINGLE InstancedMesh draw call (was 36!)
  const trackBeltGeo = createTrackBeltGeometry(spec.trackLen, 0.56, spec.trackW);
  const wheelR = ct === 'tiger' ? 0.24 : 0.21;
  const roadWheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, spec.trackW * 0.88, 10);
  // Remap curved tire side UVs into the dark rubber corner of wheelCapTex so 1 material renders tire + spoked caps!
  const wNorm = roadWheelGeo.attributes.normal;
  const wUv = roadWheelGeo.attributes.uv;
  for (let i = 0; i < wUv.count; i++) {
    if (Math.abs(wNorm.getY(i)) < 0.5) wUv.setXY(i, 0.04, 0.04);
  }
  roadWheelGeo.clearGroups();
  roadWheelGeo.rotateZ(Math.PI * 0.5);

  const wheelCount = ct === 'chaffee' ? 5 : 6;
  const zSpan = spec.trackLen * 0.39;
  const wheelSpecs = [];

  for (const side of [-1, 1]) {
    const trackX = side * spec.trackX;
    const isLeft = side === 1;

    const beltMesh = makeOutlinedMesh(trackBeltGeo, isLeft ? leftTrackMat : rightTrackMat, { outline: 0.020, outlineColor: tankInk });
    beltMesh.position.set(trackX, 0.22, 0.0);
    hullGroup.add(beltMesh);

    for (let i = 0; i < wheelCount; i++) {
      const zPos = THREE.MathUtils.lerp(zSpan, -zSpan, i / (wheelCount - 1));
      const isEnd = i === 0 || i === wheelCount - 1;
      wheelSpecs.push({ x: trackX, y: isEnd ? 0.24 : 0.17, z: zPos, isLeft });
    }
  }

  const wheelsInstanced = new THREE.InstancedMesh(roadWheelGeo, wheelCapMat, wheelSpecs.length);
  const _wDummy = new THREE.Object3D();
  for (let i = 0; i < wheelSpecs.length; i++) {
    const ws = wheelSpecs[i];
    _wDummy.position.set(ws.x, ws.y, ws.z);
    _wDummy.rotation.set(0, 0, 0);
    _wDummy.updateMatrix();
    wheelsInstanced.setMatrixAt(i, _wDummy.matrix);
  }
  wheelsInstanced.instanceMatrix.needsUpdate = true;
  hullGroup.add(wheelsInstanced);

  // 3. Turret & Gun
  const turretPivot = new THREE.Group();
  turretPivot.position.set(0, spec.turretY, ct === 'panther' ? -0.06 : -0.02);
  chassisPivot.add(turretPivot);

  turretPivot.add(makeOutlinedMesh(new THREE.CylinderGeometry(0.66, 0.70, 0.12, 14), darkTrimMat, { outline: 0.013, outlineColor: tankInk }));

  const turretMesh = makeOutlinedMesh(createTurretGeometry(ct), armorMat, { outline: 0.024, outlineColor: tankInk });
  turretMesh.position.set(0, 0.04, 0);
  turretPivot.add(turretMesh);

  const bustleBox = makeOutlinedMesh(new THREE.BoxGeometry(ct === 'tiger' ? 1.02 : 0.86, 0.38, 0.32), darkTrimMat, { outline: 0.018, outlineColor: tankInk });
  bustleBox.position.set(0, 0.36, -0.92);
  turretPivot.add(bustleBox);

  const emblemGeo = new THREE.CircleGeometry(0.20, 14);
  const smokeTubeGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.21, 7);
  smokeTubeGeo.rotateX(Math.PI * 0.5);

  const emblemParts = [];
  const smokeParts = [];
  for (const side of [-1, 1]) {
    emblemParts.push({ geo: emblemGeo, matrix: makeMat4(side * spec.emblemX, 0.36, -0.14, 0, side * (Math.PI * 0.5 - 0.08), 0) });

    if (ct === 'centurion' || ct === 'tiger') {
      const parentM = makeMat4(side * (spec.emblemX - 0.14), 0.35, 0.48, -0.35, side * 0.36, 0);
      for (let k = -1; k <= 1; k++) {
        const localM = makeMat4(k * 0.065, Math.abs(k) * -0.02, 0);
        smokeParts.push({ geo: smokeTubeGeo, matrix: parentM.clone().multiply(localM) });
      }
    }
  }
  turretPivot.add(new THREE.Mesh(mergeStaticGeometries(emblemParts), emblemMat));
  if (smokeParts.length > 0) {
    turretPivot.add(new THREE.Mesh(mergeStaticGeometries(smokeParts), gunMetalMat));
  }
  emblemGeo.dispose();
  smokeTubeGeo.dispose();

  const gunElevationPivot = new THREE.Group();
  gunElevationPivot.position.set(0, 0.36, ct === 'chaffee' ? 0.54 : 0.66);
  turretPivot.add(gunElevationPivot);

  if (ct === 'tiger') {
    gunElevationPivot.add(makeOutlinedMesh(new THREE.BoxGeometry(1.06, 0.42, 0.26), gunMetalMat, { outline: 0.018, outlineColor: tankInk }));
  } else {
    const mantlet = makeOutlinedMesh(new THREE.CylinderGeometry(0.23, 0.23, ct === 'chaffee' ? 0.72 : 0.86, 12), gunMetalMat, { outline: 0.020, outlineColor: tankInk });
    mantlet.rotation.z = Math.PI * 0.5;
    mantlet.scale.set(1, 1, 0.88);
    gunElevationPivot.add(mantlet);
  }

  const barrelRecoilGroup = new THREE.Group();
  gunElevationPivot.add(barrelRecoilGroup);

  const bLen = spec.barrelLen, bRad = spec.barrelR;
  const muzzleZ = 0.38 + bLen + 0.14;
  const brakeLen = 0.28 * Math.max(0.85, spec.brakeScale * 0.9);
  const gBase = new THREE.CylinderGeometry(bRad * 1.35, bRad * 1.65, 0.34, 10);
  const gMain = new THREE.CylinderGeometry(bRad * 0.84, bRad * 1.12, bLen, 10);
  const gBrake = new THREE.CylinderGeometry(0.115 * spec.brakeScale, 0.095 * spec.brakeScale, brakeLen, 10);
  const mergedBarrelGeo = computeSmoothOutlineNormals(mergeStaticGeometries([
    { geo: gBase, matrix: makeMat4(0, 0, 0.26, Math.PI * 0.5, 0, 0) },
    { geo: gMain, matrix: makeMat4(0, 0, 0.38 + bLen * 0.5, Math.PI * 0.5, 0, 0) },
    { geo: gBrake, matrix: makeMat4(0, 0, muzzleZ, Math.PI * 0.5, 0, 0) },
  ]));
  gBase.dispose(); gMain.dispose(); gBrake.dispose();
  barrelRecoilGroup.add(makeOutlinedMesh(mergedBarrelGeo, gunMetalMat, { outline: 0.015, outlineColor: tankInk }));

  const boreDisk = new THREE.Mesh(new THREE.CircleGeometry(0.064 * spec.brakeScale, 10), new THREE.MeshBasicMaterial({ color: 0x0b0c0f }));
  boreDisk.position.set(0, 0, muzzleZ + brakeLen * 0.52);
  barrelRecoilGroup.add(boreDisk);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, muzzleZ + 0.22);
  barrelRecoilGroup.add(muzzlePoint);

  // 4. Open Cupola & Commander
  const cupolaGroup = new THREE.Group();
  cupolaGroup.position.set(0, ct === 'tiger' ? 0.72 : 0.66, 0.02);
  turretPivot.add(cupolaGroup);

  const cupolaRim = makeOutlinedMesh(new THREE.TorusGeometry(0.35, 0.056, 7, 16), darkTrimMat, { outline: 0.013, outlineColor: tankInk });
  cupolaRim.rotation.x = Math.PI * 0.5;
  cupolaGroup.add(cupolaRim);

  const hatchHole = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12), new THREE.MeshBasicMaterial({ color: 0x111317 }));
  hatchHole.rotation.x = -Math.PI * 0.5;
  hatchHole.position.y = -0.02;
  cupolaGroup.add(hatchHole);

  const hatchLid = makeOutlinedMesh(new THREE.CylinderGeometry(0.23, 0.24, 0.06, 12), gunMetalMat, { outline: 0.012, outlineColor: tankInk });
  hatchLid.position.set(0.32, 0.10, -0.28);
  hatchLid.rotation.set(-0.35, 0.25, -0.58);
  cupolaGroup.add(hatchLid);

  let commander = showCommander ? createChibiCommander(commanderDef) : null;
  if (commander) {
    commander.root.position.set(0, -0.06, -0.02);
    commander.root.scale.setScalar(1.08);
    cupolaGroup.add(commander.root);
  }

  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.026, 6, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(commanderDef.ability.vfxHex || '#ffd24c').getHex(), transparent: true, opacity: 0 })
  );
  auraRing.rotation.x = Math.PI * 0.5;
  auraRing.position.y = 0.08;
  cupolaGroup.add(auraRing);

  // 5. Whip Antennas (2 segments — smooth whip, lightweight!)
  const antennaMat = new THREE.MeshLambertMaterial({ color: 0x5c5347 });
  function createWhipAntenna(length, tiltBack, tiltOut) {
    const basePivot = new THREE.Group();
    const segs = [];
    let parent = basePivot;
    const segLen = length * 0.5;
    for (let i = 0; i < 2; i++) {
      const segPivot = new THREE.Group();
      segPivot.position.y = i === 0 ? 0.04 : segLen;
      if (i === 0) { segPivot.rotation.x = -tiltBack; segPivot.rotation.z = -tiltOut; }
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * (1 - (i + 1) * 0.3), 0.016 * (1 - i * 0.25), segLen, 5), antennaMat);
      rod.position.y = segLen * 0.5;
      segPivot.add(rod);
      parent.add(segPivot);
      segs.push(segPivot);
      parent = segPivot;
    }
    return { basePivot, segs, baseBack: -tiltBack, baseOut: -tiltOut };
  }

  const antennas = [];
  const antA = createWhipAntenna(1.34, 0.22, 0.12);
  antA.basePivot.position.set(0.46, ct === 'tiger' ? 0.72 : 0.66, -0.58);
  turretPivot.add(antA.basePivot);
  antennas.push(antA);

  if (spec.antennaCount >= 2) {
    const antB = createWhipAntenna(1.14, 0.32, 0.22);
    antB.basePivot.position.set(0.32, ct === 'tiger' ? 0.72 : 0.66, -0.66);
    turretPivot.add(antB.basePivot);
    antennas.push(antB);
  }

  // 6. Automated Close-Defense Roof Turret Pod (Exclusive to Tiger I Heavy!)
  let autoTurret = null;
  if (ct === 'tiger' || tankDef.autoTurret) {
    const mountGrp = new THREE.Group();
    mountGrp.position.set(-0.48, 0.72, -0.34);
    turretPivot.add(mountGrp);

    const pedGeo = new THREE.CylinderGeometry(0.15, 0.19, 0.12, 8);
    mountGrp.add(makeOutlinedMesh(pedGeo, darkTrimMat, { outline: 0.011, outlineColor: tankInk }));

    const yawPivot = new THREE.Group();
    yawPivot.position.set(0, 0.10, 0);
    mountGrp.add(yawPivot);

    const pitchPivot = new THREE.Group();
    pitchPivot.position.set(0, 0.11, 0);
    yawPivot.add(pitchPivot);

    const gPod = new THREE.BoxGeometry(0.26, 0.18, 0.34);
    const gDrum = new THREE.CylinderGeometry(0.095, 0.095, 0.12, 8);
    const gBarL = new THREE.CylinderGeometry(0.024, 0.028, 0.56, 6);
    const gBarR = new THREE.CylinderGeometry(0.024, 0.028, 0.56, 6);
    const podMerged = computeSmoothOutlineNormals(mergeStaticGeometries([
      { geo: gPod, matrix: makeMat4(0, 0, 0) },
      { geo: gDrum, matrix: makeMat4(-0.16, -0.02, -0.02, 0, 0, Math.PI * 0.5) },
      { geo: gBarL, matrix: makeMat4(-0.055, 0.01, 0.36, Math.PI * 0.5, 0, 0) },
      { geo: gBarR, matrix: makeMat4(+0.055, 0.01, 0.36, Math.PI * 0.5, 0, 0) },
    ]));
    gPod.dispose(); gDrum.dispose(); gBarL.dispose(); gBarR.dispose();

    const gunAssembly = new THREE.Group();
    gunAssembly.add(makeOutlinedMesh(podMerged, gunMetalMat, { outline: 0.012, outlineColor: tankInk }));

    // Amber optical tracker lens on top of the pintle gun pod
    const sensorMat = new THREE.MeshBasicMaterial({ color: 0xffc847 });
    const sensorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.055, 0.06), sensorMat);
    sensorMesh.position.set(0, 0.11, 0.14);
    gunAssembly.add(sensorMesh);
    pitchPivot.add(gunAssembly);

    const autoMuzzle = new THREE.Object3D();
    autoMuzzle.position.set(0, 0.01, 0.68);
    gunAssembly.add(autoMuzzle);

    autoTurret = { yawPivot, pitchPivot, gunAssembly, muzzlePoint: autoMuzzle, sensorMat, recoil: 0 };
  }

  const rig = { recoil: 0, antX: 0, antVX: 0, antZ: 0, antVZ: 0, leftTrackPos: 0, rightTrackPos: 0, time: 0 };

  function swapCommander(newCommanderDef) {
    if (commander) {
      commander.dispose();
      cupolaGroup.remove(commander.root);
    }
    commander = createChibiCommander(newCommanderDef);
    commander.root.position.set(0, -0.06, -0.02);
    commander.root.scale.setScalar(1.08);
    cupolaGroup.add(commander.root);
    auraRing.material.color.set(newCommanderDef.ability.vfxHex || '#ffd24c');
    return commander;
  }

  function triggerFireRecoil(extraPower = 1.0) {
    rig.recoil = Math.min(1.4, 1.0 * extraPower);
    rig.antVX -= 8.8 * extraPower;
    if (commander) commander.setTimedExpression('fire', 0.58, false);
  }

  function triggerAutoTurretRecoil() {
    if (autoTurret) autoTurret.recoil = 1.0;
  }

  function updateVisuals(dt, {
    leftSpeed = 0, rightSpeed = 0,
    suspensionPitch = 0, suspensionRoll = 0, suspensionHeave = 0,
    turretYaw = 0, turretYawVel = 0, gunPitch = 0,
    autoTurretYaw = 0, autoTurretPitch = 0, autoTurretTracking = false,
    localAccelZ = 0, localAccelX = 0, verticalVel = 0,
    aimOffsetYaw = 0, isDrifting = false, abilityActive = false,
  } = {}) {
    const step = Math.min(dt, 0.05);
    rig.time += step;

    chassisPivot.position.y = 0.34 + suspensionHeave;
    chassisPivot.rotation.x = suspensionPitch;
    chassisPivot.rotation.z = suspensionRoll;

    rig.leftTrackPos += leftSpeed * step;
    rig.rightTrackPos += rightSpeed * step;
    leftTrackTex.offset.y = -(rig.leftTrackPos * 0.28) % 1;
    rightTrackTex.offset.y = -(rig.rightTrackPos * 0.28) % 1;

    const leftAngle = rig.leftTrackPos / wheelR;
    const rightAngle = rig.rightTrackPos / wheelR;
    for (let i = 0; i < wheelSpecs.length; i++) {
      const ws = wheelSpecs[i];
      _wDummy.position.set(ws.x, ws.y, ws.z);
      _wDummy.rotation.set(ws.isLeft ? leftAngle : rightAngle, 0, 0);
      _wDummy.updateMatrix();
      wheelsInstanced.setMatrixAt(i, _wDummy.matrix);
    }
    wheelsInstanced.instanceMatrix.needsUpdate = true;

    turretPivot.rotation.y = turretYaw;
    gunElevationPivot.rotation.x = gunPitch;

    if (autoTurret) {
      autoTurret.yawPivot.rotation.y = autoTurretYaw;
      autoTurret.pitchPivot.rotation.x = autoTurretPitch;
      if (autoTurret.recoil > 0.001) autoTurret.recoil = Math.max(0, autoTurret.recoil - step * 9.5);
      autoTurret.gunAssembly.position.z = -autoTurret.recoil * 0.11;
      autoTurret.sensorMat.color.setHex(autoTurret.recoil > 0.25 ? 0xffffff : autoTurretTracking ? 0xff5a36 : 0xffc847);
    }

    if (rig.recoil > 0.001) rig.recoil = Math.max(0, rig.recoil - step * 3.4 * (0.35 + rig.recoil * 1.3));
    barrelRecoilGroup.position.z = -Math.sin(Math.min(1, rig.recoil) * Math.PI * 0.5) * 0.42;

    if (abilityActive) {
      auraRing.material.opacity = 0.65 + Math.sin(rig.time * 10) * 0.25;
      auraRing.scale.setScalar(1.0 + Math.sin(rig.time * 8) * 0.08);
      auraRing.position.y = 0.12 + Math.sin(rig.time * 6) * 0.05;
    } else {
      auraRing.material.opacity = THREE.MathUtils.lerp(auraRing.material.opacity, 0, 1 - Math.exp(-10 * step));
    }

    const cosT = Math.cos(turretYaw), sinT = Math.sin(turretYaw);
    const tAccelZ = localAccelZ * cosT + localAccelX * sinT;
    const tAccelX = -localAccelZ * sinT + localAccelX * cosT;

    const targetAntX = THREE.MathUtils.clamp(-tAccelZ * 0.05, -0.58, 0.58);
    const targetAntZ = THREE.MathUtils.clamp(tAccelX * 0.05 + turretYawVel * 0.18, -0.58, 0.58);
    rig.antVX += ((targetAntX - rig.antX) * 62 - rig.antVX * 4.8) * step;
    rig.antVZ += ((targetAntZ - rig.antZ) * 62 - rig.antVZ * 4.8) * step;
    rig.antX += rig.antVX * step;
    rig.antZ += rig.antVZ * step;

    antennas.forEach((ant, idx) => {
      const mult = 1.0 + idx * 0.18;
      for (let i = 0; i < ant.segs.length; i++) {
        const w = (0.5 + i * 0.42) * mult;
        ant.segs[i].rotation.x = (i === 0 ? ant.baseBack : 0) + rig.antX * w;
        ant.segs[i].rotation.z = (i === 0 ? ant.baseOut : 0) + rig.antZ * w;
      }
    });

    if (commander) {
      commander.update(step, {
        localAccelZ: tAccelZ, localAccelX: tAccelX, verticalVel,
        turretYawVel, aimOffsetYaw, isDrifting, abilityActive, recoilImpulse: rig.recoil,
      });
    }
  }

  function dispose() {
    if (commander) commander.dispose();
    leftTrackTex.dispose();
    rightTrackTex.dispose();
    disposeHierarchy(root);
  }

  return {
    root, chassisPivot, turretPivot, gunElevationPivot, muzzlePoint, exhaustLeft, exhaustRight, autoTurret,
    get commander() { return commander; },
    swapCommander, triggerFireRecoil, triggerAutoTurretRecoil, updateVisuals, dispose,
  };
}
