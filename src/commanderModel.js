import * as THREE from 'three';
import { createAnimeToonMaterial, makeOutlinedMesh, computeSmoothOutlineNormals, disposeHierarchy } from './toon.js';
import { mergeStaticGeometries } from './geoUtils.js';
import {
  AnimeFaceRenderer,
  createHairTexture,
  createUniformTexture,
  createBeretBadgeTexture,
} from './textures.js';
import { COMMANDERS } from './roster.js';

const _cmObj = new THREE.Object3D();
function cmMat4(px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _cmObj.position.set(px, py, pz);
  _cmObj.rotation.set(rx, ry, rz);
  _cmObj.scale.set(sx, sy, sz);
  _cmObj.updateMatrix();
  return _cmObj.matrix.clone();
}

/**
 * Low-poly (~760 tris!) Nendoroid Chibi Anime Head with gentle FLATTER faceplate curvature!
 * Flattening the front face slightly prevents spherical eye foreshortening ("derp eye" look)
 * and keeps her wide-spaced anime eyes aligned and adorable from every 3/4 angle!
 */
function createNendoroidHeadGeometry(radius = 0.45) {
  const geo = new THREE.SphereGeometry(radius, 24, 16);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ny = y / radius;
    const nz = z / radius;

    // Soft cute Nendoroid cheeks
    const cheek = Math.exp(-Math.pow((ny + 0.16) * 2.4, 2));
    x *= 1.03 + cheek * 0.04;

    // Flatter front Nendoroid faceplate so both wide-spaced eyes face cleanly forward!
    if (nz > 0.18) {
      const flatBlend = (nz - 0.18) / 0.82;
      z *= 1.0 - flatBlend * 0.12;
    }

    // Soft petite chin taper
    if (ny < -0.26) {
      const t = (-ny - 0.26) / 0.74;
      x *= 1.0 - t * 0.28;
      z *= 1.0 - t * 0.12;
      y += t * radius * 0.09;
    }

    if (ny > 0.15) y *= 1.02;

    pos.setXYZ(i, x, y, z);

    // Wide, distortion-free frontal planar-blended UV mapping (matches wide-spaced 512px face!)
    if (z > -0.05) {
      const planarU = 0.5 + (x / (radius * 1.92));
      const angleU = 0.5 + Math.atan2(x, Math.max(0.08, z)) / (Math.PI * 0.96);
      const u = THREE.MathUtils.lerp(planarU, angleU, 0.35);
      const v = 0.5 + y / (radius * 1.82);
      uv.setXY(i, THREE.MathUtils.clamp(u, 0.02, 0.98), THREE.MathUtils.clamp(v, 0.02, 0.98));
    } else {
      uv.setXY(i, 0.04, 0.04);
    }
  }

  geo.computeVertexNormals();
  computeSmoothOutlineNormals(geo);
  return geo;
}

/**
 * Low-poly (~570 tris) lush Nendoroid outer hair dome lifting cleanly above her brows!
 */
function createPlushHairDomeGeometry(radius = 0.505, bobLength = 0.78) {
  const uSegs = 24;
  const vSegs = 12;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const tv = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const tu = iu / uSegs;
      const phi = tu * Math.PI * 2;

      const cosPhi = Math.cos(phi);
      const frontBlend = Math.pow(Math.max(0, cosPhi), 1.45);
      const backBlend = Math.max(0, -cosPhi);
      const maxTheta =
        THREE.MathUtils.lerp(Math.PI * 0.62, Math.PI * 0.32, frontBlend) +
        backBlend * Math.PI * (bobLength - 0.56);

      const theta = tv * maxTheta;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const puff = 1.03 + Math.sin(tv * Math.PI) * 0.065 * (1 - frontBlend * 0.65);
      const tuck = tv > 0.75 ? 1.0 - (tv - 0.75) * 0.16 * (1 - frontBlend) : 1.0;
      const r = radius * puff * tuck;

      positions.push(
        Math.sin(phi) * sinT * r * 1.04,
        cosT * radius * 1.05 + 0.035,
        Math.cos(phi) * sinT * r * 1.04 - 0.035
      );
      uvs.push(tu, 1.0 - tv * 0.85);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = a + 1;
      const c = a + (uSegs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  computeSmoothOutlineNormals(geo);
  return geo;
}

/**
 * Slim, low-poly (120 tris!) curved anime hair strand/lock along a 3D spline.
 */
function createPlushHairLock(points, {
  width = 0.12,
  thickness = 0.055,
  segments = 9,
  taperStart = 0.52,
  taperEnd = 0.04,
  peakAt = 0.32,
} = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segments, false);
  const ringSides = 6;

  const positions = [];
  const uvs = [];
  const indices = [];

  const upRef = new THREE.Vector3(0, 1, 0);
  const sideVec = new THREE.Vector3();
  const outVec = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPoint(t);
    const tangent = frames.tangents[i].clone().normalize();

    let profile;
    if (t < peakAt) {
      profile = THREE.MathUtils.lerp(taperStart, 1.0, Math.sin((t / peakAt) * Math.PI * 0.5));
    } else {
      profile = THREE.MathUtils.lerp(1.0, taperEnd, Math.pow((t - peakAt) / (1 - peakAt), 1.3));
    }

    const w = width * profile;
    const th = thickness * profile;

    sideVec.crossVectors(tangent, upRef);
    if (sideVec.lengthSq() < 0.001) sideVec.set(1, 0, 0);
    sideVec.normalize();
    outVec.crossVectors(sideVec, tangent).normalize();

    for (let j = 0; j < ringSides; j++) {
      const a = (j / ringSides) * Math.PI * 2;
      const cx = Math.cos(a) * w;
      const cy = Math.sin(a) * th;
      positions.push(
        center.x + sideVec.x * cx + outVec.x * cy,
        center.y + sideVec.y * cx + outVec.y * cy,
        center.z + sideVec.z * cx + outVec.z * cy
      );
      uvs.push(j / ringSides, 1.0 - t);
    }
  }

  for (let i = 0; i < segments; i++) {
    const a0 = i * ringSides;
    const b0 = (i + 1) * ringSides;
    for (let j = 0; j < ringSides; j++) {
      const jn = (j + 1) % ringSides;
      indices.push(a0 + j, b0 + j, b0 + jn, a0 + j, b0 + jn, a0 + jn);
    }
  }

  const tipIdx = positions.length / 3;
  const endPt = curve.getPoint(1);
  positions.push(endPt.x, endPt.y, endPt.z);
  uvs.push(0.5, 0);
  const lastRing = segments * ringSides;
  for (let j = 0; j < ringSides; j++) {
    indices.push(lastRing + j, tipIdx, lastRing + ((j + 1) % ringSides));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  computeSmoothOutlineNormals(geo);
  return geo;
}

function createCuteBow(material, outlineColor, scale = 1.0) {
  const gKnot = new THREE.SphereGeometry(0.05 * scale, 8, 6);
  const gLoop = new THREE.SphereGeometry(0.085 * scale, 10, 8);
  const gTail = new THREE.ConeGeometry(0.04 * scale, 0.15 * scale, 6);
  const parts = [{ geo: gKnot, matrix: cmMat4() }];
  for (const s of [-1, 1]) {
    parts.push({ geo: gLoop, matrix: cmMat4(s * 0.082 * scale, 0.015 * scale, 0, 0, 0, s * 0.22, 1.22, 0.72, 0.48) });
    parts.push({ geo: gTail, matrix: cmMat4(s * 0.052 * scale, -0.09 * scale, 0.01 * scale, 0, 0, s * -0.26) });
  }
  const merged = computeSmoothOutlineNormals(mergeStaticGeometries(parts));
  gKnot.dispose(); gLoop.dispose(); gTail.dispose();
  return makeOutlinedMesh(merged, material, { outline: 0.006 * scale, outlineColor });
}

export function createChibiCommander(commanderDef = COMMANDERS[0], { fullBody = false } = {}) {
  const c = commanderDef.colors;
  const root = new THREE.Group();
  root.name = `Commander_${commanderDef.id}`;

  const faceRenderer = new AnimeFaceRenderer(c);
  const hairTex = createHairTexture(c);
  const uniformTex = createUniformTexture(c);
  const badgeTex = createBeretBadgeTexture();

  const hairInk = new THREE.Color(c.hairInk).getHex();
  const bodyInk = 0x261f22;

  const skinFaceMat = createAnimeToonMaterial({
    color: 0xffffff,
    map: faceRenderer.texture,
    gradient: 'skin',
    rimColor: 0xfff5ee,
    rimStrength: 0.08,
    rimPower: 4.5,
  });

  const skinMat = createAnimeToonMaterial({
    color: new THREE.Color(c.skin).getHex(),
    gradient: 'skin',
    rimStrength: 0,
  });

  const hairMat = createAnimeToonMaterial({
    color: 0xffffff,
    map: hairTex,
    gradient: 'hair',
    rimColor: 0xffffff,
    rimStrength: 0.26,
    rimPower: 2.8,
  });

  const uniformMat = createAnimeToonMaterial({
    color: 0xffffff,
    map: uniformTex,
    gradient: 'darkArmor',
    rimColor: 0xd0dcf0,
    rimStrength: 0.22,
  });

  const jacketSolidMat = createAnimeToonMaterial({
    color: new THREE.Color(c.uniform).getHex(),
    gradient: 'darkArmor',
    rimColor: 0xcbd8ee,
    rimStrength: 0.20,
  });

  const skirtMat = createAnimeToonMaterial({
    color: new THREE.Color(c.skirt || c.uniform).getHex(),
    gradient: 'darkArmor',
    rimColor: 0xc2cfe4,
    rimStrength: 0.20,
  });

  const socksMat = createAnimeToonMaterial({
    color: new THREE.Color(c.socks || '#F4F5F8').getHex(),
    gradient: 'skin',
    rimStrength: 0,
  });

  const bootsMat = createAnimeToonMaterial({
    color: new THREE.Color(c.boots || '#212329').getHex(),
    gradient: 'darkArmor',
    rimColor: 0xaab8cf,
    rimStrength: 0.24,
  });

  const lapelMat = createAnimeToonMaterial({ color: new THREE.Color(c.lapel).getHex(), gradient: 'skin', rimStrength: 0 });
  const accentMat = createAnimeToonMaterial({ color: new THREE.Color(c.accent).getHex(), gradient: 'hair', rimStrength: 0.16 });
  const ribbonMat = createAnimeToonMaterial({ color: new THREE.Color(c.ribbon).getHex(), gradient: 'hair', rimStrength: 0.18 });
  const headwearMat = createAnimeToonMaterial({ color: new THREE.Color(c.beret).getHex(), gradient: 'darkArmor', rimColor: 0xd0dcf0, rimStrength: 0.28 });
  const whiteMat = createAnimeToonMaterial({ color: 0xf8f9fc, gradient: 'skin', rimStrength: 0 });

  // =========================================================================
  // 1. TORSO, OPTIONAL FULL-BODY STANDING LEGS & EXPRESSIVE ARMS
  // =========================================================================
  const bodyPivot = new THREE.Group();
  // When fullBody=true (standing at attention in 3D Garage!), lift torso cleanly atop skirt + boots!
  const standLiftY = fullBody ? 0.56 : 0;
  bodyPivot.position.y = standLiftY;
  root.add(bodyPivot);

  if (fullBody) {
    // Cute pleated chibi military skirt flaring neatly from waist!
    const skirt = makeOutlinedMesh(
      new THREE.CylinderGeometry(0.18, 0.30, 0.26, 14),
      skirtMat,
      { outline: 0.011, outlineColor: bodyInk }
    );
    skirt.position.set(0, -0.06, 0);
    bodyPivot.add(skirt);

    // Subtle crisp skirt hem trim stripe
    const hemTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.285, 0.015, 6, 16),
      lapelMat
    );
    hemTrim.rotation.x = Math.PI * 0.5;
    hemTrim.position.set(0, -0.175, 0);
    bodyPivot.add(hemTrim);

    // Petite chibi legs merged by material (cuts 16 draw calls -> 6 per Hangar commander!)
    const gThigh = new THREE.CylinderGeometry(0.064, 0.056, 0.20, 10);
    const gSock = new THREE.CylinderGeometry(0.058, 0.052, 0.16, 10);
    const gBootShaft = new THREE.CylinderGeometry(0.060, 0.064, 0.15, 10);
    const gBootToe = new THREE.SphereGeometry(0.068, 10, 8);
    const thighParts = [], sockParts = [], bootParts = [];
    for (const side of [-1, 1]) {
      const legX = side * 0.115;
      thighParts.push({ geo: gThigh, matrix: cmMat4(legX, -0.22, 0) });
      sockParts.push({ geo: gSock, matrix: cmMat4(legX, -0.36, 0) });
      bootParts.push({ geo: gBootShaft, matrix: cmMat4(legX, -0.47, 0) });
      bootParts.push({ geo: gBootToe, matrix: cmMat4(legX, -0.52, 0.055, 0, 0, 0, 0.95, 0.72, 1.38) });
    }
    bodyPivot.add(
      makeOutlinedMesh(computeSmoothOutlineNormals(mergeStaticGeometries(thighParts)), skinMat, { outline: 0.008, outlineColor: bodyInk }),
      makeOutlinedMesh(computeSmoothOutlineNormals(mergeStaticGeometries(sockParts)), socksMat, { outline: 0.008, outlineColor: bodyInk }),
      makeOutlinedMesh(computeSmoothOutlineNormals(mergeStaticGeometries(bootParts)), bootsMat, { outline: 0.009, outlineColor: bodyInk })
    );
    gThigh.dispose(); gSock.dispose(); gBootShaft.dispose(); gBootToe.dispose();
  }

  const torsoGeo = new THREE.CylinderGeometry(0.155, fullBody ? 0.205 : 0.245, 0.42, 14);
  const tUv = torsoGeo.attributes.uv;
  for (let i = 0; i < tUv.count; i++) tUv.setX(i, (tUv.getX(i) + 0.5) % 1.0);
  const torso = makeOutlinedMesh(torsoGeo, uniformMat, { outline: 0.012, outlineColor: bodyInk });
  torso.position.set(0, 0.21, 0);
  bodyPivot.add(torso);

  const collarMantle = makeOutlinedMesh(new THREE.CylinderGeometry(0.175, 0.235, 0.10, 14), lapelMat, { outline: 0.009, outlineColor: bodyInk });
  collarMantle.position.set(0, 0.38, -0.01);
  bodyPivot.add(collarMantle);

  const chestBow = createCuteBow(accentMat, bodyInk, 0.70);
  chestBow.position.set(0, 0.34, 0.185);
  bodyPivot.add(chestBow);

  const neck = makeOutlinedMesh(new THREE.CylinderGeometry(0.072, 0.082, 0.13, 10), skinMat, { outline: 0.007, outlineColor: bodyInk });
  neck.position.set(0, 0.45, 0);
  bodyPivot.add(neck);

  const leftArmPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();

  for (const side of [-1, 1]) {
    const armPivot = side === 1 ? leftArmPivot : rightArmPivot;
    armPivot.position.set(side * 0.195, 0.35, 0.02);

    const gShoulder = new THREE.SphereGeometry(0.076, 10, 8);
    const gSleeve = new THREE.CapsuleGeometry(0.062, 0.18, 4, 8);
    const sleeveM = fullBody
      ? cmMat4(side * 0.045, -0.15, 0.0, 0, 0, side * 0.16)
      : cmMat4(side * 0.02, -0.125, 0.11, -0.68, 0, side * 0.14);
    const mergedArmGeo = computeSmoothOutlineNormals(mergeStaticGeometries([
      { geo: gShoulder, matrix: cmMat4() },
      { geo: gSleeve, matrix: sleeveM },
    ]));
    gShoulder.dispose(); gSleeve.dispose();
    armPivot.add(makeOutlinedMesh(mergedArmGeo, jacketSolidMat, { outline: 0.009, outlineColor: bodyInk }));

    const cuff = makeOutlinedMesh(new THREE.CylinderGeometry(0.066, 0.066, 0.032, 10), lapelMat, { outline: 0.006, outlineColor: bodyInk });
    const hand = makeOutlinedMesh(new THREE.SphereGeometry(0.058, 10, 8), skinMat, { outline: 0.008, outlineColor: bodyInk });

    if (fullBody) {
      cuff.position.set(side * 0.065, -0.25, 0.0);
      cuff.rotation.z = side * 0.16;
      hand.scale.set(0.95, 1.0, 0.95);
      hand.position.set(side * 0.072, -0.30, 0.01);
    } else {
      cuff.position.set(side * 0.03, -0.20, 0.18);
      cuff.rotation.x = Math.PI * 0.5 - 0.68;
      hand.scale.set(1.02, 0.88, 1.12);
      hand.position.set(side * 0.035, -0.235, 0.235);
    }
    armPivot.add(cuff, hand);

    if (side === 1) {
      const armPatch = makeOutlinedMesh(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 10), whiteMat, { outline: 0.004, outlineColor: bodyInk });
      armPatch.rotation.z = Math.PI * 0.5;
      armPatch.position.set(fullBody ? 0.10 : 0.084, -0.09, fullBody ? 0.0 : 0.075);
      armPivot.add(armPatch);
    }

    bodyPivot.add(armPivot);
  }

  // =========================================================================
  // 2. NENDOROID HEAD + WIDE-SPACED ADORABLE FACE
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.49, 0.01);
  bodyPivot.add(headPivot);

  const headRadius = 0.46;
  const headCenterY = 0.43;

  const headMesh = makeOutlinedMesh(createNendoroidHeadGeometry(headRadius), skinFaceMat, { outline: 0.012, outlineColor: bodyInk });
  headMesh.position.set(0, headCenterY, 0);
  headPivot.add(headMesh);

  const gEar = new THREE.SphereGeometry(0.07, 8, 6);
  const mergedEars = computeSmoothOutlineNormals(mergeStaticGeometries([
    { geo: gEar, matrix: cmMat4(-(headRadius * 0.96), headCenterY - 0.05, -0.04, 0, 0, 0, 0.5, 0.9, 0.75) },
    { geo: gEar, matrix: cmMat4(+(headRadius * 0.96), headCenterY - 0.05, -0.04, 0, 0, 0, 0.5, 0.9, 0.75) },
  ]));
  gEar.dispose();
  headPivot.add(makeOutlinedMesh(mergedEars, skinMat, { outline: 0.007, outlineColor: bodyInk }));

  // =========================================================================
  // 3. SLEEK HUGGING ANIME HAIR DOME + SOFT BANGS + SIDE LOCKS (MERGED: 16 -> 2 CALLS!)
  // =========================================================================
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, headCenterY, 0);
  headPivot.add(hairGroup);

  const bobLen = commanderDef.hairStyle === 'cat_bob' ? 0.90 : 0.88;
  const staticHairGeos = [{ geo: createPlushHairDomeGeometry(headRadius * 1.08, bobLen) }];

  // Sleek forehead-hugging anime bangs (clean arch right above wide-spaced eyes!)
  const bangDefs = [
    {
      pts: [
        new THREE.Vector3(-0.04, 0.44, 0.22),
        new THREE.Vector3(-0.01, 0.34, 0.41),
        new THREE.Vector3(0.02, 0.22, 0.44),
        new THREE.Vector3(0.04, 0.12, 0.42),
      ],
      width: 0.092, thickness: 0.028,
    },
    {
      pts: [
        new THREE.Vector3(-0.16, 0.41, 0.19),
        new THREE.Vector3(-0.15, 0.31, 0.40),
        new THREE.Vector3(-0.13, 0.20, 0.43),
        new THREE.Vector3(-0.10, 0.12, 0.41),
      ],
      width: 0.090, thickness: 0.027,
    },
    {
      pts: [
        new THREE.Vector3(0.11, 0.42, 0.20),
        new THREE.Vector3(0.16, 0.31, 0.39),
        new THREE.Vector3(0.18, 0.20, 0.42),
        new THREE.Vector3(0.19, 0.12, 0.40),
      ],
      width: 0.090, thickness: 0.027,
    },
    {
      pts: [
        new THREE.Vector3(-0.27, 0.35, 0.14),
        new THREE.Vector3(-0.34, 0.22, 0.34),
        new THREE.Vector3(-0.37, 0.05, 0.35),
        new THREE.Vector3(-0.35, -0.09, 0.32),
      ],
      width: 0.092, thickness: 0.032,
    },
    {
      pts: [
        new THREE.Vector3(0.26, 0.36, 0.14),
        new THREE.Vector3(0.34, 0.23, 0.33),
        new THREE.Vector3(0.37, 0.05, 0.34),
        new THREE.Vector3(0.35, -0.09, 0.31),
      ],
      width: 0.092, thickness: 0.032,
    },
  ];

  for (const b of bangDefs) {
    staticHairGeos.push({ geo: createPlushHairLock(b.pts, { width: b.width, thickness: b.thickness, segments: 8, taperStart: 0.62, taperEnd: 0.03 }) });
  }

  // Cheek-hugging inward-curving side locks framing her chin cleanly
  for (const side of [-1, 1]) {
    const lockPts = [
      new THREE.Vector3(side * 0.38, 0.26, 0.04),
      new THREE.Vector3(side * 0.49, 0.05, 0.16),
      new THREE.Vector3(side * 0.48, -0.18, 0.17),
      new THREE.Vector3(side * 0.38, -0.37, 0.15),
      new THREE.Vector3(side * 0.29, -0.45, 0.13),
    ];
    staticHairGeos.push({ geo: createPlushHairLock(lockPts, { width: 0.11, thickness: 0.048, segments: 10, taperStart: 0.65, taperEnd: 0.07 }) });
  }

  const mergedStaticHair = computeSmoothOutlineNormals(mergeStaticGeometries(staticHairGeos));
  for (const e of staticHairGeos) e.geo.dispose();
  hairGroup.add(makeOutlinedMesh(mergedStaticHair, hairMat, { outline: 0.0085, outlineColor: hairInk }));

  // Bouncy ahoge
  const ahogePivot = new THREE.Group();
  ahogePivot.position.set(0.06, 0.49, 0.04);
  hairGroup.add(ahogePivot);
  ahogePivot.add(makeOutlinedMesh(
    createPlushHairLock(
      [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0.13, 0.02), new THREE.Vector3(0.14, 0.18, 0), new THREE.Vector3(0.21, 0.12, -0.02)],
      { width: 0.032, thickness: 0.020, segments: 7, taperStart: 0.55, taperEnd: 0.08 }
    ),
    hairMat,
    { outline: 0.0045, outlineColor: hairInk }
  ));

  // =========================================================================
  // 4. SIGNATURE SPRING-PHYSICS HAIRSTYLE PER COMMANDER
  // =========================================================================
  const springHairPivots = [];
  const backHairPivot = new THREE.Group();
  backHairPivot.position.set(0, -0.08, -0.34);
  hairGroup.add(backHairPivot);

  function buildPlushTail(sideSign, length = 0.86, puffScale = 1.0) {
    const gMain = createPlushHairLock(
      [
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(sideSign * 0.22 * puffScale, 0.06, -0.02),
        new THREE.Vector3(sideSign * 0.33 * puffScale, -0.22 * length, -0.02),
        new THREE.Vector3(sideSign * 0.27 * puffScale, -0.62 * length, 0.02),
        new THREE.Vector3(sideSign * 0.14 * puffScale, -0.92 * length, 0.05),
      ],
      { width: 0.18 * puffScale, thickness: 0.125 * puffScale, segments: 10, taperStart: 0.42, taperEnd: 0.07, peakAt: 0.38 }
    );
    const gWisp = createPlushHairLock(
      [
        new THREE.Vector3(sideSign * 0.04, 0.04, 0.03),
        new THREE.Vector3(sideSign * 0.25 * puffScale, 0.01, 0.10),
        new THREE.Vector3(sideSign * 0.35 * puffScale, -0.32 * length, 0.11),
        new THREE.Vector3(sideSign * 0.38 * puffScale, -0.60 * length, 0.08),
      ],
      { width: 0.088 * puffScale, thickness: 0.056 * puffScale, segments: 8, taperStart: 0.48, taperEnd: 0.06 }
    );
    const merged = computeSmoothOutlineNormals(mergeStaticGeometries([{ geo: gMain }, { geo: gWisp }]));
    gMain.dispose(); gWisp.dispose();
    return makeOutlinedMesh(merged, hairMat, { outline: 0.0075, outlineColor: hairInk });
  }

  if (commanderDef.hairStyle === 'side_ponytail') {
    const strap = makeOutlinedMesh(new THREE.TorusGeometry(headRadius * 1.10, 0.026, 6, 18, Math.PI * 1.05), ribbonMat, { outline: 0.005, outlineColor: 0x131518 });
    strap.position.set(0.02, 0.14, 0.0);
    strap.rotation.set(0.34, 0.22, -0.36);
    hairGroup.add(strap);

    const ponyPivot = new THREE.Group();
    ponyPivot.position.set(0.46, 0.24, -0.08);
    hairGroup.add(ponyPivot);
    ponyPivot.add(buildPlushTail(1, 0.94, 1.02));
    const bow = createCuteBow(ribbonMat, 0x121417, 1.04);
    bow.position.set(0.03, 0.02, 0.08);
    bow.rotation.y = 0.65;
    ponyPivot.add(bow);
    springHairPivots.push({ pivot: ponyPivot, side: 1 });
  } else if (commanderDef.hairStyle === 'twin_tails') {
    for (const side of [-1, 1]) {
      const twinPivot = new THREE.Group();
      twinPivot.position.set(side * 0.45, 0.20, -0.08);
      hairGroup.add(twinPivot);
      twinPivot.add(buildPlushTail(side, 0.90, 0.94));
      const bow = createCuteBow(ribbonMat, hairInk, 0.92);
      bow.position.set(side * 0.04, 0.03, 0.08);
      bow.rotation.y = side * 0.55;
      twinPivot.add(bow);
      springHairPivots.push({ pivot: twinPivot, side });
    }
  } else if (commanderDef.hairStyle === 'side_braid') {
    const braidPivot = new THREE.Group();
    braidPivot.position.set(0.39, -0.05, 0.04);
    hairGroup.add(braidPivot);
    const braidParts = [];
    for (let k = 0; k < 5; k++) {
      const gP = new THREE.SphereGeometry(0.092 - k * 0.007, 8, 6);
      braidParts.push({ geo: gP, matrix: cmMat4(0.04 + (k % 2 === 0 ? 0.022 : -0.015), -k * 0.115, 0.05 + k * 0.02, 0, 0, 0, 0.95, 1.15, 0.85) });
    }
    const gTip = new THREE.ConeGeometry(0.068, 0.17, 7);
    braidParts.push({ geo: gTip, matrix: cmMat4(0.04, -0.59, 0.14, Math.PI, 0, 0) });
    const mergedBraid = computeSmoothOutlineNormals(mergeStaticGeometries(braidParts));
    for (const bp of braidParts) bp.geo.dispose();
    braidPivot.add(makeOutlinedMesh(mergedBraid, hairMat, { outline: 0.006, outlineColor: hairInk }));
    const braidBow = createCuteBow(ribbonMat, hairInk, 0.74);
    braidBow.position.set(0.04, -0.50, 0.18);
    braidPivot.add(braidBow);
    springHairPivots.push({ pivot: braidPivot, side: 1 });
  } else if (commanderDef.hairStyle === 'high_ponytail') {
    const highPivot = new THREE.Group();
    highPivot.position.set(0, 0.34, -0.40);
    hairGroup.add(highPivot);
    const gHighA = createPlushHairLock(
      [
        new THREE.Vector3(0, 0.04, 0),
        new THREE.Vector3(0, 0.14, -0.22),
        new THREE.Vector3(0.04, -0.18, -0.36),
        new THREE.Vector3(0.02, -0.58, -0.32),
        new THREE.Vector3(0, -0.92, -0.22),
      ],
      { width: 0.19, thickness: 0.13, segments: 10, taperStart: 0.44, taperEnd: 0.06, peakAt: 0.36 }
    );
    const gHighB = createPlushHairLock(
      [
        new THREE.Vector3(-0.04, 0.06, -0.02),
        new THREE.Vector3(-0.18, 0.08, -0.24),
        new THREE.Vector3(-0.22, -0.28, -0.34),
        new THREE.Vector3(-0.16, -0.62, -0.28),
      ],
      { width: 0.095, thickness: 0.065, segments: 8, taperStart: 0.48, taperEnd: 0.06 }
    );
    const mergedHigh = computeSmoothOutlineNormals(mergeStaticGeometries([{ geo: gHighA }, { geo: gHighB }]));
    gHighA.dispose(); gHighB.dispose();
    highPivot.add(makeOutlinedMesh(mergedHigh, hairMat, { outline: 0.0075, outlineColor: hairInk }));
    const highBow = createCuteBow(ribbonMat, hairInk, 0.95);
    highBow.position.set(0, 0.04, -0.06);
    highBow.rotation.y = Math.PI;
    highPivot.add(highBow);
    springHairPivots.push({ pivot: highPivot, side: 1 });
  } else {
    for (const side of [-1, 1]) {
      const curlPivot = new THREE.Group();
      curlPivot.position.set(side * 0.44, -0.10, -0.04);
      hairGroup.add(curlPivot);
      curlPivot.add(makeOutlinedMesh(
        createPlushHairLock(
          [new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(side * 0.08, -0.08, 0.02), new THREE.Vector3(side * 0.02, -0.32, 0.08), new THREE.Vector3(-side * 0.08, -0.40, 0.12)],
          { width: 0.125, thickness: 0.068, segments: 8, taperStart: 0.68, taperEnd: 0.14 }
        ),
        hairMat,
        { outline: 0.007, outlineColor: hairInk }
      ));
      springHairPivots.push({ pivot: curlPivot, side });
    }
  }

  // =========================================================================
  // 5. SIGNATURE HEADWEAR PER COMMANDER (Low-Poly Smooth!)
  // =========================================================================
  if (commanderDef.headwear === 'beret') {
    const beretGrp = new THREE.Group();
    beretGrp.position.set(-0.14, 0.47, 0.03);
    beretGrp.rotation.set(0.12, 0.14, 0.34);
    hairGroup.add(beretGrp);

    const bGeo = new THREE.SphereGeometry(0.39, 16, 12);
    const bp = bGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      let x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
      y *= 0.42;
      if (y > 0) { x -= y * 0.36; z -= y * 0.08; } else { x *= 0.84; z *= 0.84; }
      bp.setXYZ(i, x, y, z);
    }
    bGeo.computeVertexNormals();
    computeSmoothOutlineNormals(bGeo);
    beretGrp.add(makeOutlinedMesh(bGeo, headwearMat, { outline: 0.012, outlineColor: 0x14161a }));

    const badge = new THREE.Mesh(
      new THREE.CircleGeometry(0.092, 14),
      new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide })
    );
    badge.position.set(-0.02, 0.04, 0.385);
    badge.rotation.x = -0.26;
    beretGrp.add(badge);
  } else if (commanderDef.headwear === 'goggles') {
    const gogGrp = new THREE.Group();
    gogGrp.position.set(0, 0.36, 0.17);
    gogGrp.rotation.x = -0.34;
    hairGroup.add(gogGrp);

    const strap = makeOutlinedMesh(new THREE.TorusGeometry(headRadius * 1.07, 0.034, 6, 18), accentMat, { outline: 0.006, outlineColor: bodyInk });
    strap.rotation.x = Math.PI * 0.5;
    strap.position.set(0, -0.02, -0.19);
    gogGrp.add(strap);

    const lensMat = createAnimeToonMaterial({ color: 0x7ae2ff, emissive: 0x3bb8e8, emissiveIntensity: 0.35, gradient: 'skin' });
    const gFrame = new THREE.CylinderGeometry(0.135, 0.135, 0.085, 12);
    const gLens = new THREE.CircleGeometry(0.10, 12);
    const mergedFrames = computeSmoothOutlineNormals(mergeStaticGeometries([
      { geo: gFrame, matrix: cmMat4(-0.165, 0.02, 0.27, Math.PI * 0.5, 0, 0) },
      { geo: gFrame, matrix: cmMat4(+0.165, 0.02, 0.27, Math.PI * 0.5, 0, 0) },
    ]));
    const mergedLenses = mergeStaticGeometries([
      { geo: gLens, matrix: cmMat4(-0.165, 0.02, 0.316) },
      { geo: gLens, matrix: cmMat4(+0.165, 0.02, 0.316) },
    ]);
    gFrame.dispose(); gLens.dispose();
    gogGrp.add(makeOutlinedMesh(mergedFrames, whiteMat, { outline: 0.008, outlineColor: bodyInk }));
    gogGrp.add(new THREE.Mesh(mergedLenses, lensMat));
  } else if (commanderDef.headwear === 'cat_headset') {
    const hsGrp = new THREE.Group();
    hsGrp.position.set(0, 0.05, 0);
    hairGroup.add(hsGrp);

    const mintGlow = new THREE.MeshBasicMaterial({ color: 0x56ffd4 });
    const gBand = new THREE.TorusGeometry(headRadius * 1.15, 0.036, 6, 18, Math.PI);
    const gCup = new THREE.CylinderGeometry(0.115, 0.125, 0.075, 12);
    const gEar = new THREE.ConeGeometry(0.12, 0.23, 4);
    const gRing = new THREE.TorusGeometry(0.082, 0.015, 6, 14);
    const gInner = new THREE.ConeGeometry(0.068, 0.13, 4);

    const darkParts = [{ geo: gBand, matrix: cmMat4() }];
    const glowParts = [];
    for (const side of [-1, 1]) {
      darkParts.push({ geo: gCup, matrix: cmMat4(side * (headRadius * 1.13), -0.02, 0, 0, 0, Math.PI * 0.5) });
      darkParts.push({ geo: gEar, matrix: cmMat4(side * 0.28, 0.51, 0.02, 0, Math.PI * 0.25, side * -0.28) });
      glowParts.push({ geo: gRing, matrix: cmMat4(side * (headRadius * 1.21), -0.02, 0, 0, Math.PI * 0.5, 0) });
      glowParts.push({ geo: gInner, matrix: cmMat4(side * 0.28, 0.49, 0.07, 0, Math.PI * 0.25, side * -0.28) });
    }
    hsGrp.add(makeOutlinedMesh(computeSmoothOutlineNormals(mergeStaticGeometries(darkParts)), headwearMat, { outline: 0.008, outlineColor: 0x111318 }));
    hsGrp.add(new THREE.Mesh(mergeStaticGeometries(glowParts), mintGlow));
    gBand.dispose(); gCup.dispose(); gEar.dispose(); gRing.dispose(); gInner.dispose();
  } else if (commanderDef.headwear === 'ushanka') {
    const hatGrp = new THREE.Group();
    hatGrp.position.set(0, 0.39, -0.02);
    hatGrp.rotation.x = -0.10;
    hairGroup.add(hatGrp);

    const gCrown = new THREE.CylinderGeometry(0.35, 0.42, 0.27, 14);
    const gFront = new THREE.BoxGeometry(0.45, 0.21, 0.11);
    const gFlap = new THREE.CapsuleGeometry(0.08, 0.15, 4, 8);
    const mergedHat = computeSmoothOutlineNormals(mergeStaticGeometries([
      { geo: gCrown, matrix: cmMat4(0, 0.08, 0) },
      { geo: gFront, matrix: cmMat4(0, 0.06, 0.35) },
      { geo: gFlap, matrix: cmMat4(-0.42, -0.08, -0.04, 0, 0, -0.25) },
      { geo: gFlap, matrix: cmMat4(+0.42, -0.08, -0.04, 0, 0, +0.25) },
    ]));
    gCrown.dispose(); gFront.dispose(); gFlap.dispose();
    hatGrp.add(makeOutlinedMesh(mergedHat, headwearMat, { outline: 0.010, outlineColor: bodyInk }));

    const pin = makeOutlinedMesh(new THREE.OctahedronGeometry(0.06, 0), accentMat, { outline: 0.005, outlineColor: bodyInk });
    pin.position.set(0, 0.07, 0.43);
    hatGrp.add(pin);
  } else if (commanderDef.headwear === 'visor_cap') {
    const capGrp = new THREE.Group();
    capGrp.position.set(0, 0.44, 0.02);
    capGrp.rotation.x = -0.14;
    hairGroup.add(capGrp);

    const gCapTop = new THREE.CylinderGeometry(0.41, 0.34, 0.16, 14);
    const gCapBand = new THREE.CylinderGeometry(0.35, 0.36, 0.10, 14);
    const mergedCap = computeSmoothOutlineNormals(mergeStaticGeometries([
      { geo: gCapTop, matrix: cmMat4(0, 0.11, -0.02) },
      { geo: gCapBand, matrix: cmMat4(0, 0.01, 0) },
    ]));
    gCapTop.dispose(); gCapBand.dispose();
    capGrp.add(makeOutlinedMesh(mergedCap, headwearMat, { outline: 0.010, outlineColor: 0x111520 }));

    // Glossy dark officer visor bill + golden wing crest!
    const brimMat = createAnimeToonMaterial({ color: 0x181c24, gradient: 'darkArmor' });
    const brim = makeOutlinedMesh(new THREE.BoxGeometry(0.46, 0.045, 0.26), brimMat, { outline: 0.007, outlineColor: 0x0e1014 });
    brim.position.set(0, -0.03, 0.36);
    brim.rotation.x = 0.24;
    capGrp.add(brim);

    const wingCrest = makeOutlinedMesh(new THREE.BoxGeometry(0.24, 0.07, 0.04), accentMat, { outline: 0.005, outlineColor: bodyInk });
    wingCrest.position.set(0, 0.08, 0.35);
    capGrp.add(wingCrest);
  }

  // =========================================================================
  // 6. SECONDARY SPRING PHYSICS, BLINKING, CHEER ARM & CLEAN DISPOSE
  // =========================================================================
  const state = {
    hairX: 0, hairVX: 0,
    hairZ: 0, hairVZ: 0,
    ahogeZ: 0, ahogeVZ: 0,
    bodyPitch: 0, bodyRoll: 0,
    headYaw: 0, headPitch: 0,
    cheerTimer: 0,
    cheerBlend: 0,
    blinkTimer: 2.2,
    blinkProgress: 0,
    blinking: false,
    exprOverride: null,
    exprTimed: null,
    exprTimer: 0,
    time: 0,
  };

  function setTimedExpression(expr, duration = 0.75, withCheer = false) {
    state.exprTimed = expr;
    state.exprTimer = duration;
    if (withCheer) state.cheerTimer = Math.max(state.cheerTimer, duration);
  }

  function setExpressionOverride(expr) {
    state.exprOverride = expr;
  }

  function update(dt, {
    localAccelZ = 0,
    localAccelX = 0,
    verticalVel = 0,
    turretYawVel = 0,
    aimOffsetYaw = 0,
    isDrifting = false,
    abilityActive = false,
    saluting = false,
    recoilImpulse = 0,
  } = {}) {
    const step = Math.min(dt, 0.05);
    state.time += step;

    const cheering = state.cheerTimer > 0 || abilityActive || saluting;
    if (state.cheerTimer > 0) state.cheerTimer = Math.max(0, state.cheerTimer - step);
    state.cheerBlend = THREE.MathUtils.lerp(state.cheerBlend, cheering ? 1 : 0, 1 - Math.exp(-10 * step));

    // Gentle standing-at-attention breathing (keeps feet firmly planted on hangar floor!)
    const bobAmp = fullBody ? (cheering ? 0.014 : 0.004) : (cheering ? 0.024 : 0.011);
    bodyPivot.position.y = standLiftY + Math.sin(state.time * (cheering ? 7.5 : 2.6)) * bobAmp;

    if (fullBody) {
      // Crisp cute military salute up to her brow when selected at attention!
      rightArmPivot.rotation.x = THREE.MathUtils.lerp(0, -2.25, state.cheerBlend);
      rightArmPivot.rotation.z = THREE.MathUtils.lerp(0, 0.42, state.cheerBlend);
    } else {
      rightArmPivot.rotation.x = THREE.MathUtils.lerp(0, -1.62 + Math.sin(state.time * 12) * 0.14, state.cheerBlend);
      rightArmPivot.rotation.z = THREE.MathUtils.lerp(0, -0.34, state.cheerBlend);
    }

    const targetBodyPitch = THREE.MathUtils.clamp(-localAccelZ * 0.015 - recoilImpulse * 0.12, -0.18, 0.18);
    const targetBodyRoll = THREE.MathUtils.clamp(-localAccelX * 0.016, -0.16, 0.16);
    state.bodyPitch = THREE.MathUtils.lerp(state.bodyPitch, targetBodyPitch, 1 - Math.exp(-10 * step));
    state.bodyRoll = THREE.MathUtils.lerp(state.bodyRoll, targetBodyRoll, 1 - Math.exp(-10 * step));
    bodyPivot.rotation.x = state.bodyPitch;
    bodyPivot.rotation.z = state.bodyRoll;

    const desiredHeadYaw = THREE.MathUtils.clamp(aimOffsetYaw * 0.45, -0.46, 0.46);
    const desiredHeadPitch = THREE.MathUtils.clamp(Math.sin(state.time * 1.5) * 0.025 - recoilImpulse * 0.09, -0.16, 0.14);
    state.headYaw = THREE.MathUtils.lerp(state.headYaw, desiredHeadYaw, 1 - Math.exp(-8 * step));
    state.headPitch = THREE.MathUtils.lerp(state.headPitch, desiredHeadPitch, 1 - Math.exp(-8 * step));
    headPivot.rotation.y = state.headYaw;
    headPivot.rotation.x = state.headPitch;
    headPivot.rotation.z = Math.sin(state.time * 2.1) * 0.03 + state.cheerBlend * 0.07;

    const targetHX = THREE.MathUtils.clamp(0.05 + localAccelZ * 0.035 + verticalVel * 0.07 + recoilImpulse * 0.42 + Math.sin(state.time * 3.1) * 0.03, -0.40, 0.68);
    const targetHZ = THREE.MathUtils.clamp(-localAccelX * 0.035 - turretYawVel * 0.15 + Math.cos(state.time * 2.5) * 0.025, -0.40, 0.60);
    state.hairVX += ((targetHX - state.hairX) * 44 - state.hairVX * 6.0) * step;
    state.hairVZ += ((targetHZ - state.hairZ) * 44 - state.hairVZ * 6.0) * step;
    state.hairX = THREE.MathUtils.clamp(state.hairX + state.hairVX * step, -0.48, 0.78);
    state.hairZ = THREE.MathUtils.clamp(state.hairZ + state.hairVZ * step, -0.48, 0.70);

    for (const item of springHairPivots) {
      item.pivot.rotation.x = state.hairX;
      item.pivot.rotation.z = state.hairZ * (item.side >= 0 ? 1 : 0.75);
    }
    backHairPivot.rotation.x = state.hairX * 0.52;

    const ahogeTarget = -localAccelX * 0.04 + recoilImpulse * 0.38 + Math.sin(state.time * 4.5) * 0.08;
    state.ahogeVZ += ((ahogeTarget - state.ahogeZ) * 75 - state.ahogeVZ * 5.2) * step;
    state.ahogeZ += state.ahogeVZ * step;
    ahogePivot.rotation.z = THREE.MathUtils.clamp(state.ahogeZ, -0.42, 0.42);
    ahogePivot.rotation.x = state.hairX * 0.4;

    state.blinkTimer -= step;
    if (!state.blinking && state.blinkTimer <= 0) {
      state.blinking = true;
      state.blinkProgress = 0;
    }
    let blinkAmt = 0;
    if (state.blinking) {
      state.blinkProgress += step * 8.5;
      if (state.blinkProgress >= Math.PI) {
        state.blinking = false;
        state.blinkTimer = 2.4 + Math.random() * 2.8;
      } else {
        blinkAmt = Math.sin(state.blinkProgress);
      }
    }

    if (state.exprTimer > 0) {
      state.exprTimer -= step;
      if (state.exprTimer <= 0) state.exprTimed = null;
    }
    const activeExpr = state.exprOverride || state.exprTimed || (abilityActive ? 'ability' : isDrifting ? 'drift' : 'cool');

    faceRenderer.update({
      expression: activeExpr,
      blink: blinkAmt,
      lookX: THREE.MathUtils.clamp(aimOffsetYaw * 0.65, -0.85, 0.85),
      lookY: THREE.MathUtils.clamp(-state.headPitch * 0.8, -0.5, 0.5),
    });
  }

  function dispose() {
    faceRenderer.dispose();
    disposeHierarchy(root);
  }

  return {
    root,
    update,
    dispose,
    setTimedExpression,
    setExpressionOverride,
  };
}
