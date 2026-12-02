import * as THREE from 'three';
import { COMMANDERS, TANKS } from './roster.js';
import { createChibiCommander } from './commanderModel.js';
import { createChibiTank } from './tankModel.js';
import { createAnimeToonMaterial, makeOutlinedMesh } from './toon.js';
import { createHangarFloorTexture, createHazardStripeTexture } from './textures.js';

/**
 * Dedicated Full-3D Military Tank Hangar / Garage Environment!
 * - Stylized cel-shaded concrete hangar bay with arched steel roof ribs, warm overhead spotlights,
 *   tool boxes, crates, and a rotating yellow-black hazard turntable!
 * - ALL 4 full-body chibi anime girl commanders standing proudly AT ATTENTION in formation!
 *   The selected commander steps slightly forward, snaps a cute salute, and glows under a spotlight!
 * - ALL 4 3D chibi tanks visibly displayed: the active tank spins on the center turntable while
 *   the other 3 sit parked in flanking maintenance bays!
 * - Interactive 3D click-to-select on any girl or tank + smooth drag-to-orbit!
 */
export function createGarageScene({ initialCommanderId, initialTankId, onSelectCommander, onSelectTank }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x282d36);
  scene.fog = new THREE.Fog(0x282d36, 18, 42);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.2, 80);

  // =========================================================================
  // 1. WARM DRAMATIC HANGAR LIGHTING
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0xdce8fa, 0x3b3d42, 0.95);
  scene.add(hemi);

  // Warm golden overhead hangar bay key light casting crisp shadows!
  const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.75);
  keyLight.position.set(5, 13, 8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 36;
  const sb = 13;
  keyLight.shadow.camera.left = -sb;
  keyLight.shadow.camera.right = sb;
  keyLight.shadow.camera.top = sb;
  keyLight.shadow.camera.bottom = -sb;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  // Cool blue hangar skylight rim from back-right so dark tanks sparkle!
  const rimLight = new THREE.DirectionalLight(0x9bc4ff, 0.72);
  rimLight.position.set(-8, 7, -9);
  scene.add(rimLight);

  // Focused warm point spotlight above the commander inspection podium!
  const commanderSpot = new THREE.PointLight(0xffe8b8, 1.6, 12);
  commanderSpot.position.set(-2.8, 4.2, 3.6);
  scene.add(commanderSpot);

  // =========================================================================
  // 2. 3D HANGAR BAY ARCHITECTURE, TURNTABLE & MAINTENANCE PROPS
  // =========================================================================
  const floorTex = createHangarFloorTexture();
  const hazardTex = createHazardStripeTexture();

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 32),
    new THREE.MeshLambertMaterial({ map: floorTex })
  );
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMat = createAnimeToonMaterial({ color: 0x3d434e, gradient: 'darkArmor', rimStrength: 0 });
  const beamMat = createAnimeToonMaterial({ color: 0x2a2e36, gradient: 'darkArmor', rimStrength: 0.14 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1 });
  const crateMat = createAnimeToonMaterial({ color: 0x6f734e, gradient: 'armor', rimStrength: 0 });
  const toolRedMat = createAnimeToonMaterial({ color: 0xc94942, gradient: 'armor', rimStrength: 0.15 });
  const drumMat = createAnimeToonMaterial({ color: 0x456078, gradient: 'armor', rimStrength: 0.12 });

  // Back hangar wall + side walls framing the bay cleanly (closer so skylights shine behind the tanks!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(34, 11, 0.5), wallMat);
  backWall.position.set(0, 5.5, -8.8);
  backWall.receiveShadow = true;
  scene.add(backWall);

  // Warm industrial hangar skylight windows & yellow bay stripe along back wall!
  const bayWindowMat = new THREE.MeshBasicMaterial({ color: 0x9bb2c2 });
  for (const wx of [-8.0, 0, 8.0]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.2), bayWindowMat);
    win.position.set(wx, 5.8, -8.52);
    scene.add(win);
  }
  const wallHazard = new THREE.Mesh(new THREE.PlaneGeometry(32, 0.42), new THREE.MeshBasicMaterial({ map: hazardTex }));
  wallHazard.position.set(0, 0.45, -8.52);
  scene.add(wallHazard);

  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 11, 26), wallMat);
    sideWall.position.set(side * 14.5, 5.5, 1.5);
    scene.add(sideWall);
  }

  // Steel industrial hangar pillars, overhead roof trusses & glowing shop lamps!
  for (const rz of [-9.6, -3.6, 2.4, 8.4]) {
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 10.5, 0.65), beamMat);
      pillar.position.set(side * 13.8, 5.25, rz);
      scene.add(pillar);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(28, 0.55, 0.55), beamMat);
    crossBeam.position.set(0, 9.8, rz);
    scene.add(crossBeam);

    // Overhead shop lamp fixtures
    for (const lx of [-5.5, 2.5]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.45), lampGlowMat);
      lamp.position.set(lx, 9.45, rz);
      scene.add(lamp);
    }
  }

  // Maintenance props: red mechanic tool chest, stacked ammo crates, oil drums
  const toolChest = makeOutlinedMesh(new THREE.BoxGeometry(1.4, 1.05, 0.72), toolRedMat, { outline: 0.018, outlineColor: 0x16181c });
  toolChest.position.set(7.6, 0.525, 1.8);
  toolChest.rotation.y = -0.35;
  scene.add(toolChest);

  for (const [cx, cy, cz, ry] of [
    [-9.2, 0.48, -2.5, 0.2], [-8.0, 0.48, -2.9, -0.15], [-8.6, 1.42, -2.7, 0.08],
    [8.8, 0.48, -3.8, -0.3], [9.9, 0.48, -3.4, 0.1],
  ]) {
    const cr = makeOutlinedMesh(new THREE.BoxGeometry(0.96, 0.96, 0.96), crateMat, { outline: 0.016, outlineColor: 0x181a18 });
    cr.position.set(cx, cy, cz);
    cr.rotation.y = ry;
    scene.add(cr);
  }
  for (const [dx, dz] of [[8.5, 0.2], [9.3, 0.6], [-8.6, 1.6]]) {
    const dr = makeOutlinedMesh(new THREE.CylinderGeometry(0.38, 0.38, 1.02, 10), drumMat, { outline: 0.015, outlineColor: 0x16181c });
    dr.position.set(dx, 0.51, dz);
    scene.add(dr);
  }

  // =========================================================================
  // 3. CENTRAL ROTATING TANK SHOWCASE TURNTABLE + FLANKING TANK BAYS!
  // =========================================================================
  const turntableCenter = new THREE.Vector3(2.85, 0, -0.45);
  const turntableGroup = new THREE.Group();
  turntableGroup.position.copy(turntableCenter);
  scene.add(turntableGroup);

  const deckMat = createAnimeToonMaterial({ color: 0x3b4049, gradient: 'darkArmor', rimStrength: 0.15 });
  const turntableDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.62, 0.18, 28), deckMat);
  turntableDeck.position.y = 0.09;
  turntableDeck.receiveShadow = true;
  turntableGroup.add(turntableDeck);

  // Yellow & black hazard safety ring wrapping the turntable rim!
  const hazardRing = new THREE.Mesh(
    new THREE.CylinderGeometry(2.64, 2.64, 0.16, 28, 1, true),
    new THREE.MeshBasicMaterial({ map: hazardTex })
  );
  hazardRing.position.y = 0.09;
  turntableGroup.add(hazardRing);

  // Build ALL 4 3D preview tanks (unmanned since all 4 girls stand proudly at attention beside them!)
  // Active tank sits on the center spinning turntable; other 3 park cleanly in back maintenance bays!
  const parkingBays = [
    { pos: new THREE.Vector3(-4.0, 0, -5.6), yaw: 0.30 },
    { pos: new THREE.Vector3(0.4, 0, -6.0),  yaw: 0.05 },
    { pos: new THREE.Vector3(4.8, 0, -5.5),  yaw: -0.28 },
  ];

  // Painted parking bay floor markings for the 3 back stalls
  const bayPadMat = new THREE.MeshBasicMaterial({ color: 0xe8b93c, transparent: true, opacity: 0.32 });
  for (const bay of parkingBays) {
    const outlineFrame = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.88, 4), bayPadMat);
    outlineFrame.rotation.x = -Math.PI * 0.5;
    outlineFrame.rotation.z = Math.PI * 0.25 + bay.yaw;
    outlineFrame.position.set(bay.pos.x, 0.02, bay.pos.z);
    scene.add(outlineFrame);
  }

  const tankSlots = [];
  const clickableTargets = [];

  for (const tankDef of TANKS) {
    const model = createChibiTank(tankDef, COMMANDERS[0], { showCommander: false });
    scene.add(model.root);

    // Invisible click hitbox sphere around each tank for effortless 3D selection!
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.2, 3.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 1.0;
    hitbox.userData = { kind: 'tank', id: tankDef.id };
    model.root.add(hitbox);
    clickableTargets.push(hitbox);

    tankSlots.push({
      def: tankDef,
      model,
      targetPos: new THREE.Vector3(),
      targetYaw: 0,
      isSelected: false,
    });
  }

  // =========================================================================
  // 4. ALL 5 FULL-BODY CHIBI COMMANDERS STANDING AT ATTENTION!
  // =========================================================================
  const podiumGroup = new THREE.Group();
  podiumGroup.position.set(-2.45, 0, 1.35);
  podiumGroup.rotation.y = 0.20;
  scene.add(podiumGroup);

  // Low steel inspection walkway platform sized cleanly for 5 standing commanders!
  const walkway = makeOutlinedMesh(new THREE.BoxGeometry(5.65, 0.14, 1.75), deckMat, { outline: 0.016, outlineColor: 0x16181c });
  walkway.position.y = 0.07;
  walkway.receiveShadow = true;
  podiumGroup.add(walkway);

  const commanderSlots = [];
  const halfSpan = (COMMANDERS.length - 1) * 0.5;
  COMMANDERS.forEach((cmdDef, idx) => {
    const xPos = (idx - halfSpan) * 1.05;
    const holder = new THREE.Group();
    holder.position.set(xPos, 0.14, 0);
    podiumGroup.add(holder);

    // Full-body adorable chibi anime girl standing cleanly AT ATTENTION!
    const model = createChibiCommander(cmdDef, { fullBody: true });
    model.root.scale.setScalar(1.06);
    holder.add(model.root);

    // Glowing floor indicator disc beneath each commander's boots!
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cmdDef.ability.vfxHex || '#ffd24c').getHex(),
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
    });
    const standRing = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.50, 20), ringMat);
    standRing.rotation.x = -Math.PI * 0.5;
    standRing.position.y = 0.015;
    holder.add(standRing);

    // Generous click hitbox for selecting any girl directly in 3D!
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.0, 1.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 0.95;
    hitbox.userData = { kind: 'commander', id: cmdDef.id };
    holder.add(hitbox);
    clickableTargets.push(hitbox);

    commanderSlots.push({
      def: cmdDef,
      holder,
      model,
      ringMat,
      standRing,
      baseX: xPos,
      isSelected: false,
      stepZ: 0,
    });
  });

  // =========================================================================
  // 5. SELECTION STATE, TURNTABLE SPIN & SMOOTH INTERACTIVE CAMERA
  // =========================================================================
  let selectedCommanderId = initialCommanderId;
  let selectedTankId = initialTankId;
  let lockedCommanderIds = new Set();
  let turntableAngle = 0.55;
  let camYawOffset = 0;
  let camPitch = 0.24;
  let camDist = 13.8;
  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;

  function applySelection(cmdId, tankId, snap = false) {
    selectedCommanderId = cmdId;
    selectedTankId = tankId;

    for (const cs of commanderSlots) {
      const was = cs.isSelected;
      cs.isSelected = cs.def.id === selectedCommanderId;
      if (cs.isSelected && !was && !snap) {
        cs.model.setTimedExpression('happy', 1.4, true);
      }
      if (snap) cs.stepZ = cs.isSelected ? 0.36 : 0;
    }

    let bayIdx = 0;
    for (const ts of tankSlots) {
      ts.isSelected = ts.def.id === selectedTankId;
      if (ts.isSelected) {
        ts.targetPos.set(turntableCenter.x, 0.18, turntableCenter.z);
        ts.targetYaw = turntableAngle;
      } else {
        const bay = parkingBays[bayIdx % parkingBays.length];
        bayIdx++;
        ts.targetPos.copy(bay.pos);
        ts.targetYaw = bay.yaw;
      }
      if (snap) {
        ts.model.root.position.copy(ts.targetPos);
        ts.model.root.rotation.y = ts.targetYaw;
      }
    }
  }

  applySelection(selectedCommanderId, selectedTankId, true);

  // Pointer orbit & 3D raycast click selection
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function onPointerDown(clientX, clientY) {
    dragging = true;
    dragMoved = false;
    lastX = clientX;
    lastY = clientY;
  }

  function onPointerMove(clientX, clientY) {
    if (!dragging) return;
    const dx = clientX - lastX;
    const dy = clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true;
    // Drag horizontally spins the showcase turntable & gently nudges camera angle!
    turntableAngle += dx * 0.010;
    camYawOffset = THREE.MathUtils.clamp(camYawOffset - dx * 0.0022, -0.52, 0.52);
    camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.004, 0.12, 0.62);
    lastX = clientX;
    lastY = clientY;
  }

  function onPointerUp(clientX, clientY, width, height) {
    if (!dragging) return;
    dragging = false;
    if (!dragMoved) {
      // Raycast direct 3D click on any commander standing at attention or any preview tank!
      ndc.x = (clientX / width) * 2 - 1;
      ndc.y = -(clientY / height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(clickableTargets, false);
      if (hits.length > 0) {
        const { kind, id } = hits[0].object.userData;
        if (kind === 'commander' && onSelectCommander) onSelectCommander(id);
        else if (kind === 'tank' && onSelectTank) onSelectTank(id);
      }
    }
  }

  function onWheel(deltaY) {
    camDist = THREE.MathUtils.clamp(camDist + deltaY * 0.005, 7.2, 16.0);
  }

  function onResize(width, height) {
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  const _lookTarget = new THREE.Vector3(-0.05, 1.15, -0.45);
  const _spotWorld = new THREE.Vector3();

  function update(dt) {
    const step = Math.min(dt, 0.05);

    // Gentle lazy showcase rotation of the central tank turntable when not dragging
    if (!dragging) {
      turntableAngle += step * 0.28;
    }
    turntableGroup.rotation.y = turntableAngle;

    // Smoothly glide selected tank onto center turntable & rotate others into bays!
    for (const ts of tankSlots) {
      if (ts.isSelected) {
        ts.targetYaw = turntableAngle;
      }
      ts.model.root.position.lerp(ts.targetPos, 1 - Math.exp(-8 * step));

      // Shortest angle lerp for tank yaw
      let diff = ts.targetYaw - ts.model.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ts.model.root.rotation.y += diff * (1 - Math.exp(-10 * step));

      ts.model.updateVisuals(step, { turretYaw: 0 });
    }

    // Update all 4 full-body chibi commanders standing at attention!
    for (const cs of commanderSlots) {
      const isLocked = lockedCommanderIds.has(cs.def.id);
      const targetZ = cs.isSelected && !isLocked ? 0.36 : isLocked ? -0.18 : 0;
      cs.stepZ = THREE.MathUtils.lerp(cs.stepZ, targetZ, 1 - Math.exp(-9 * step));
      cs.holder.position.z = cs.stepZ;
      cs.ringMat.opacity = THREE.MathUtils.lerp(cs.ringMat.opacity, isLocked ? 0.08 : cs.isSelected ? 0.92 : 0.22, 1 - Math.exp(-8 * step));
      cs.standRing.scale.setScalar(cs.isSelected && !isLocked ? 1.15 : 0.95);

      if (cs.isSelected) {
        cs.holder.getWorldPosition(_spotWorld);
        commanderSpot.position.set(_spotWorld.x, 4.0, _spotWorld.z + 1.1);
      }

      cs.model.update(step, {
        saluting: cs.isSelected && !isLocked,
        aimOffsetYaw: cs.isSelected ? 0 : (cs.baseX < 0 ? 0.18 : -0.18),
      });
    }

    // Adaptive distance scales smoothly with viewport aspect so ALL 4 girls + active turntable tank fit cleanly even in 520x620 half-browsers!
    const aspectPull = Math.max(1.0, 1.44 / Math.max(0.65, camera.aspect));
    const dist = camDist * aspectPull;
    const baseYaw = -0.05 + camYawOffset;
    const cy = Math.sin(camPitch) * dist;
    const horiz = Math.cos(camPitch) * dist;
    camera.position.set(
      _lookTarget.x + Math.sin(baseYaw) * horiz,
      _lookTarget.y + cy,
      _lookTarget.z + Math.cos(baseYaw) * horiz
    );
    camera.lookAt(_lookTarget);
  }

  return {
    scene,
    camera,
    setSelection: (cmdId, tankId) => applySelection(cmdId, tankId, false),
    setLockedCommanders: (ids) => { lockedCommanderIds = new Set(ids || []); },
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onWheel,
    onResize,
    update,
  };
}
