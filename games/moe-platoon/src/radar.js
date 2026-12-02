/**
 * ULTRA-FAST TACTICAL FIELD RADAR MINIMAP
 * Renders the sculpted golf-course fairway, player tank heading + turret cone,
 * VTOL helipad, objectives (Hives / Relays / Broodlord Boss), repair crates,
 * color-coded Bug Legion blips, and the active Lock-On target ring at ~20Hz!
 */

export class TacticalRadar {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.w = canvasEl.width;
    this.h = canvasEl.height;
    this.accum = 0;
    this.pulse = 0;
  }

  render(dt, state) {
    this.pulse += dt * 5.0;
    this.accum += dt;
    // Update at ~20fps so radar costs virtually zero CPU on low-end laptops!
    if (this.accum < 0.05) return;
    this.accum = 0;

    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const cx = w * 0.5;
    const cy = h * 0.5;

    const { course, playerPos, playerYaw, turretYaw, bugs, hives, relays, pickups, encounters, lockedTarget } = state;

    // Radar scale: shows ~110m radius around tank (north-up tactical map)
    const rangeMeters = 108;
    const pxPerMeter = (w * 0.46) / rangeMeters;

    // World -> radar canvas (+Z is NORTH / UP on radar, +X is LEFT in right-handed +Z forward view!)
    // Wait: when tank faces +Z (north), local right is -X in Three.js (+Y up, +Z fwd -> cross(fwd, up) = (-1,0,0)).
    // So map screen-right to -X and screen-up to +Z so steering RIGHT turns right on the radar!!
    const toRadar = (wx, wz) => [
      cx - (wx - playerPos.x) * pxPerMeter,
      cy - (wz - playerPos.z) * pxPerMeter,
    ];

    // 1. Biome-aware dark tactical scope background
    const bgCol = (course && course.atmosphere && course.atmosphere.radarBg) || '#1b221a';
    const fwCol = (course && course.atmosphere && course.atmosphere.radarFairway) || '#4e5d3e';
    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, w, h);

    // 2. Sculpted Golf-Course Fairway Corridor silhouette
    if (course && course.spine && course.spine.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      course.spine.forEach((pt, idx) => {
        const [rx, ry] = toRadar(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      });
      const avgW = course.spine[0].halfW * 2 * pxPerMeter;
      ctx.strokeStyle = 'rgba(18, 22, 16, 0.85)';
      ctx.lineWidth = avgW + 3;
      ctx.stroke();
      ctx.strokeStyle = fwCol;
      ctx.lineWidth = avgW;
      ctx.stroke();

      // Subtle center fairway line
      ctx.strokeStyle = 'rgba(215, 204, 178, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. Subtle concentric range rings & compass hairlines
    ctx.strokeStyle = 'rgba(235, 227, 207, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.24, 0, Math.PI * 2);
    ctx.arc(cx, cy, w * 0.44, 0, Math.PI * 2);
    ctx.moveTo(cx, 6); ctx.lineTo(cx, h - 6);
    ctx.moveTo(6, cy); ctx.lineTo(w - 6, cy);
    ctx.stroke();

    // 4. Training Base VTOL Helipad ('H')
    if (course && course.vtolPad) {
      const [vx, vy] = toRadar(course.vtolPad.x, course.vtolPad.z);
      const r = Math.max(7, course.vtolPad.radius * pxPerMeter);
      ctx.fillStyle = 'rgba(201, 146, 42, 0.28)';
      ctx.strokeStyle = '#dfaa42';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(vx, vy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ebe3cf';
      ctx.font = 'bold 9px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('V', vx, vy + 0.5);
    }

    // 4b. Physical Hangar Bay Building ('H') in Base HQ-00
    if (course && course.hangarPad) {
      const [hx, hy] = toRadar(course.hangarPad.x, course.hangarPad.z);
      const sz = Math.max(10, course.hangarPad.radius * 1.4 * pxPerMeter);
      ctx.fillStyle = 'rgba(130, 178, 122, 0.25)';
      ctx.strokeStyle = '#99c48b';
      ctx.lineWidth = 1.5;
      ctx.fillRect(hx - sz * 0.5, hy - sz * 0.5, sz, sz);
      ctx.strokeRect(hx - sz * 0.5, hy - sz * 0.5, sz, sz);

      ctx.fillStyle = '#ebe3cf';
      ctx.font = 'bold 9px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('H', hx, hy + 0.5);
    }

    // 5. Radio Relay Capture Zones (OP-03)
    if (relays) {
      for (const rl of relays) {
        const [rx, ry] = toRadar(rl.x, rl.z);
        const rad = Math.max(5.5, rl.radius * pxPerMeter);
        ctx.strokeStyle = rl.captured ? '#67b85a' : '#dfaa42';
        ctx.fillStyle = rl.captured ? 'rgba(103, 184, 90, 0.22)' : 'rgba(223, 170, 66, 0.20)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 6. Bug Hive Spires (OP-02)
    if (hives) {
      for (const hv of hives) {
        if (!hv.alive) continue;
        const [hx, hy] = toRadar(hv.x, hv.z);
        ctx.fillStyle = '#e04f3d';
        ctx.strokeStyle = '#ffd56b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(hx, hy - 5);
        ctx.lineTo(hx + 5, hy);
        ctx.lineTo(hx, hy + 5);
        ctx.lineTo(hx - 5, hy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 7. Repair Pickups (green '+')
    if (pickups) {
      ctx.strokeStyle = '#6fe06e';
      ctx.lineWidth = 1.8;
      for (const p of pickups) {
        const [px, py] = toRadar(p.pos.x, p.pos.z);
        ctx.beginPath();
        ctx.moveTo(px - 3, py); ctx.lineTo(px + 3, py);
        ctx.moveTo(px, py - 3); ctx.lineTo(px, py + 3);
        ctx.stroke();
      }
    }

    // 7b. Subterranean Seismic Blips for Untriggered Burrowed Bug Nests!
    if (encounters) {
      for (const enc of encounters) {
        if (enc.triggered) continue;
        const [ex, ey] = toRadar(enc.triggerX, enc.triggerZ);
        if (ex < -10 || ex > w + 10 || ey < -10 || ey > h + 10) continue;
        const wave = 5.5 + ((this.pulse * 1.4) % 6.5);
        const alpha = Math.max(0.12, 0.52 - ((this.pulse * 1.4) % 6.5) * 0.06);
        ctx.strokeStyle = `rgba(224, 148, 56, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ex, ey, wave, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(224, 118, 56, 0.55)';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 8. Bug Legion & Practice Drone Blips!
    if (bugs) {
      for (const b of bugs) {
        if (!b.alive || b.burrowState === 'burrowed') continue;
        const [bx, by] = toRadar(b.pos.x, b.pos.z);
        // Clamp off-radar boss/objectives to edge rim so you always know which way down the fairway!
        const edgePad = 6;
        const isEdgePinned = b.type === 'boss';
        const rx = isEdgePinned ? Math.max(edgePad, Math.min(w - edgePad, bx)) : bx;
        const ry = isEdgePinned ? Math.max(edgePad, Math.min(h - edgePad, by)) : by;
        if (!isEdgePinned && (bx < -4 || bx > w + 4 || by < -4 || by > h + 4)) continue;

        if (b.type === 'boss') {
          ctx.fillStyle = '#ff4438';
          ctx.strokeStyle = '#ffd659';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(rx, ry, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (b.type === 'flier' || b.type === 'drone') {
          // Sky-blue chevron for airborne targets!
          ctx.fillStyle = b.type === 'drone' ? '#a6e4ff' : '#57d4ff';
          ctx.beginPath();
          ctx.moveTo(rx, ry - 4.2);
          ctx.lineTo(rx + 3.6, ry + 3.0);
          ctx.lineTo(rx - 3.6, ry + 3.0);
          ctx.closePath();
          ctx.fill();
        } else if (b.type === 'heavy') {
          ctx.fillStyle = '#f29a2e';
          ctx.fillRect(rx - 3.6, ry - 3.6, 7.2, 7.2);
        } else if (b.type === 'artillery') {
          ctx.fillStyle = '#99f042';
          ctx.beginPath();
          ctx.moveTo(rx, ry - 3.8);
          ctx.lineTo(rx + 3.8, ry);
          ctx.lineTo(rx, ry + 3.8);
          ctx.lineTo(rx - 3.8, ry);
          ctx.closePath();
          ctx.fill();
        } else if (b.type === 'bomber') {
          ctx.fillStyle = '#ff6b2b';
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(rx, ry, 3.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (b.type === 'spitter') {
          ctx.fillStyle = '#d95eff';
          ctx.beginPath();
          ctx.arc(rx, ry, 2.9, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.type === 'swarmer') {
          ctx.fillStyle = '#b4e058';
          ctx.fillRect(rx - 1.8, ry - 1.8, 3.6, 3.6);
        } else if (b.type === 'stalker') {
          ctx.fillStyle = '#ff6b9d';
          ctx.beginPath();
          ctx.moveTo(rx, ry - 4.2);
          ctx.lineTo(rx + 3.4, ry + 3.2);
          ctx.lineTo(rx, ry + 1.4);
          ctx.lineTo(rx - 3.4, ry + 3.2);
          ctx.closePath();
          ctx.fill();
        } else if (b.type === 'dummy') {
          ctx.fillStyle = '#dfaa42';
          ctx.fillRect(rx - 2.4, ry - 2.4, 4.8, 4.8);
        } else {
          // Shock bug
          ctx.fillStyle = '#e04848';
          ctx.beginPath();
          ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Pulsing lock-on diamond around locked target!
        if (lockedTarget && lockedTarget === b) {
          const rLock = 6.5 + Math.sin(this.pulse * 2.2) * 1.4;
          ctx.strokeStyle = '#ffe169';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rx - rLock, ry - rLock, rLock * 2, rLock * 2);
        }
      }
    }

    // 9. Off-radar gold arrow pointing toward primary uncompleted objective!
    const nextObj = this._findNextObjective(course, hives, relays, bugs);
    if (nextObj) {
      const [ox, oy] = toRadar(nextObj.x, nextObj.z);
      const dx = ox - cx;
      const dy = oy - cy;
      const d = Math.hypot(dx, dy);
      if (d > w * 0.44) {
        const ang = Math.atan2(dy, dx);
        const ex = cx + Math.cos(ang) * (w * 0.44);
        const ey = cy + Math.sin(ang) * (h * 0.44);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = '#dfaa42';
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-4, -3.5);
        ctx.lineTo(-4, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 10. Player Turret Vision Cone + Hull Arrow
    // In screen coords: fwd=( -sin(yaw), -cos(yaw) ) -> angle from +X is atan2(-cos(yaw), -sin(yaw))
    const turretAng = Math.atan2(-Math.cos(turretYaw), -Math.sin(turretYaw));
    ctx.fillStyle = 'rgba(235, 227, 207, 0.14)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, w * 0.34, turretAng - 0.34, turretAng + 0.34);
    ctx.closePath();
    ctx.fill();

    // Turret aim line
    ctx.strokeStyle = 'rgba(235, 227, 207, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(turretAng) * 18, cy + Math.sin(turretAng) * 18);
    ctx.stroke();

    // Player tank triangle
    const hullAng = Math.atan2(-Math.cos(playerYaw), -Math.sin(playerYaw));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(hullAng);
    ctx.fillStyle = '#ebe3cf';
    ctx.strokeStyle = '#1b1f18';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(6.0, 0);
    ctx.lineTo(-4.5, -4.0);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4.5, 4.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Crisp N indicator at top center
    ctx.fillStyle = 'rgba(235, 227, 207, 0.65)';
    ctx.font = 'bold 8.5px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('N', cx, 3);
  }

  _findNextObjective(course, hives, relays, bugs) {
    if (course && course.vtolPad) return course.vtolPad;
    if (hives) {
      const hv = hives.find((h) => h.alive);
      if (hv) return hv;
    }
    if (relays) {
      const rl = relays.find((r) => !r.captured);
      if (rl) return rl;
    }
    if (bugs) {
      const boss = bugs.find((b) => b.alive && b.type === 'boss');
      if (boss) return boss.pos;
      const anyBug = bugs.find((b) => b.alive);
      if (anyBug) return anyBug.pos;
    }
    return null;
  }
}
