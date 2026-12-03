import { DISTRICTS } from '../data/districts.js';

/**
 * Interactive 2D Canvas Colony Simulation View
 * Renders Ark Vespera's rotating radial Habitat Ring, internal architectural schematics,
 * live autonomous citizen transit motes, oxygen/water circulation, and reactor power pulses.
 */
export class ColonySimView {
  constructor(canvas, onSelectDistrict) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectDistrict = onSelectDistrict;

    this.rotation = -0.35;
    this.hoveredDistrictId = null;
    this.time = 0;

    // Autonomous simulated interior particles
    this.citizens = Array.from({ length: 165 }, (_, i) => ({
      angle: (i / 165) * Math.PI * 2 + Math.random() * 0.2,
      lane: 0.72 + Math.random() * 0.18, // normalized radius within ring deck
      speed: (Math.random() < 0.5 ? 1 : -1) * (0.04 + Math.random() * 0.09),
      size: 1.0 + Math.random() * 1.4,
      warm: Math.random() < 0.72,
    }));

    // Power pulses streaming from central Fusion Core along the 6 radial spokes
    this.powerPulses = Array.from({ length: 36 }, (_, i) => ({
      sectorIdx: i % 6,
      progress: Math.random(),
      speed: 0.22 + Math.random() * 0.18,
    }));

    // Oxygen / biosphere drift particles circulating smoothly from Conservatory
    this.bioWisps = Array.from({ length: 52 }, () => ({
      angle: Math.random() * Math.PI * 2,
      lane: 0.68 + Math.random() * 0.24,
      speed: 0.03 + Math.random() * 0.05,
      phase: Math.random() * Math.PI * 2,
    }));

    this._bindEvents();
  }

  _bindEvents() {
    this.canvas.addEventListener('pointermove', (e) => {
      const id = this._hitTestDistrict(e.clientX, e.clientY);
      this.hoveredDistrictId = id;
      this.canvas.style.cursor = id ? 'pointer' : 'default';
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.hoveredDistrictId = null;
    });

    this.canvas.addEventListener('click', (e) => {
      const id = this._hitTestDistrict(e.clientX, e.clientY);
      if (id && this.onSelectDistrict) {
        this.onSelectDistrict(id);
      }
    });
  }

  _getGeometry() {
    const rect = this.canvas.getBoundingClientRect();
    const compact = rect.width < 520;
    const cx = rect.width * 0.5;
    const cy = rect.height * (compact ? 0.52 : 0.53);
    const outerR = compact
      ? Math.max(66, Math.min(rect.width * 0.24, (rect.height - 96) * 0.29))
      : Math.max(76, Math.min(rect.width * 0.32, (rect.height - 56) * 0.34));
    const innerR = outerR * 0.67;
    const hubR = outerR * 0.20;
    return { rect, cx, cy, outerR, innerR, hubR, compact };
  }

  _hitTestDistrict(clientX, clientY) {
    const { rect, cx, cy, outerR, innerR } = this._getGeometry();
    const x = clientX - rect.left - cx;
    const y = clientY - rect.top - cy;
    const dist = Math.hypot(x, y);
    if (dist < innerR * 0.62 || dist > outerR * 1.24) return null;

    let angle = Math.atan2(y, x) - this.rotation;
    // Normalize to [-PI/6, 11*PI/6) matching DISTRICTS definitions
    const startBase = -Math.PI / 6;
    while (angle < startBase) angle += Math.PI * 2;
    while (angle >= startBase + Math.PI * 2) angle -= Math.PI * 2;

    for (const d of DISTRICTS) {
      if (angle >= d.angleStart && angle < d.angleEnd) {
        return d.id;
      }
    }
    return null;
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(200, parent.clientWidth);
    const h = Math.max(200, parent.clientHeight);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
  }

  render(sim, dt) {
    this.resize();
    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;

    this.time += dt;
    const rotRate = sim.paused ? 0.025 : sim.speedMult >= 8 ? 0.22 : sim.speedMult >= 3 ? 0.13 : 0.065;
    this.rotation += dt * rotRate;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background deep blueprint obsidian radial gradient
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bgGrad.addColorStop(0, 'rgba(16, 20, 28, 0.94)');
    bgGrad.addColorStop(0.65, 'rgba(7, 9, 14, 0.96)');
    bgGrad.addColorStop(1, 'rgba(4, 5, 8, 0.98)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const compact = w < 520;
    const cx = w * 0.5;
    const cy = h * (compact ? 0.52 : 0.53);
    const outerR = compact
      ? Math.max(66, Math.min(w * 0.24, (h - 96) * 0.29))
      : Math.max(76, Math.min(w * 0.32, (h - 56) * 0.34));
    const innerR = outerR * 0.67;
    const hubR = outerR * 0.20;

    // 1. Subtle Astronomical Calibration Reticle (Static architectural frame)
    this._drawCalibrationFrame(ctx, cx, cy, outerR, w, h);

    // 2. Rotating Habitat Ring & 6 Architectural Sectors
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.rotation);

    // Radial Structural Spokes & Animated Power Flux Pulses
    DISTRICTS.forEach((d, idx) => {
      const midA = (d.angleStart + d.angleEnd) * 0.5;
      const pwr = sim.districtPower[d.id] ?? 0;

      // Twin hairline elevator rails
      ctx.save();
      ctx.rotate(midA);
      ctx.strokeStyle = 'rgba(226, 219, 204, 0.13)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hubR, -3.5);
      ctx.lineTo(innerR, -3.5);
      ctx.moveTo(hubR, 3.5);
      ctx.lineTo(innerR, 3.5);
      ctx.stroke();

      // Active power conduit core
      if (pwr > 0) {
        ctx.strokeStyle = d.accent;
        ctx.globalAlpha = 0.15 + pwr * 0.14;
        ctx.lineWidth = 1 + pwr * 0.55;
        ctx.beginPath();
        ctx.moveTo(hubR, 0);
        ctx.lineTo(innerR, 0);
        ctx.stroke();
      }
      ctx.restore();
    });

    // Power flux pulses travelling out from Fusion Hearth along each powered spoke
    this.powerPulses.forEach((p) => {
      const d = DISTRICTS[p.sectorIdx];
      const pwr = sim.districtPower[d.id] ?? 0;
      if (pwr <= 0) return;
      p.progress = (p.progress + dt * p.speed * (0.65 + pwr * 0.35)) % 1;
      const midA = (d.angleStart + d.angleEnd) * 0.5;
      const r = hubR + p.progress * (innerR - hubR);
      const x = Math.cos(midA) * r;
      const y = Math.sin(midA) * r;

      ctx.fillStyle = d.accent;
      ctx.globalAlpha = 0.35 + pwr * 0.2;
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + pwr * 0.45, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Six Radial Habitat Sectors
    DISTRICTS.forEach((d) => {
      const pwr = sim.districtPower[d.id] ?? 0;
      const isSelected = sim.selectedDistrictId === d.id;
      const isHovered = this.hoveredDistrictId === d.id;
      const gap = 0.032;
      const a0 = d.angleStart + gap;
      const a1 = d.angleEnd - gap;

      // Sector fill backdrop
      ctx.beginPath();
      ctx.arc(0, 0, outerR, a0, a1);
      ctx.arc(0, 0, innerR, a1, a0, true);
      ctx.closePath();

      const baseAlpha = pwr === 0 ? 0.04 : 0.07 + pwr * 0.055;
      ctx.fillStyle = d.accent;
      ctx.globalAlpha = isSelected ? baseAlpha + 0.12 : isHovered ? baseAlpha + 0.07 : baseAlpha;
      ctx.fill();

      // Architectural interior deck arcs inside each sector
      ctx.globalAlpha = pwr === 0 ? 0.10 : 0.22 + pwr * 0.10;
      ctx.strokeStyle = d.accent;
      ctx.lineWidth = 0.9;
      for (let deck = 1; deck <= 3; deck++) {
        const dr = innerR + ((outerR - innerR) * deck) / 4;
        ctx.beginPath();
        ctx.arc(0, 0, dr, a0 + 0.02, a1 - 0.02);
        ctx.stroke();
      }

      // Sector outer/inner crisp boundary stroke
      ctx.globalAlpha = isSelected ? 0.95 : isHovered ? 0.72 : pwr > 0 ? 0.42 : 0.18;
      ctx.strokeStyle = isSelected ? '#F2EAD9' : d.accent;
      ctx.lineWidth = isSelected ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, a0, a1);
      ctx.arc(0, 0, innerR, a1, a0, true);
      ctx.closePath();
      ctx.stroke();

      // Three Power Pip Indicators nested along outer rim of each sector
      const midA = (a0 + a1) * 0.5;
      for (let pip = 0; pip < 3; pip++) {
        const pa = midA + (pip - 1) * 0.095;
        const pr = outerR + 10;
        const px = Math.cos(pa) * pr;
        const py = Math.sin(pa) * pr;

        ctx.globalAlpha = pip < pwr ? 0.95 : 0.22;
        ctx.fillStyle = pip < pwr ? d.accent : '#9DA6B4';
        ctx.beginPath();
        ctx.arc(px, py, pip < pwr ? 3.2 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hull stress tick marks if hull is low
      if (sim.resources.hull < 45) {
        const pulse = 0.35 + 0.5 * Math.sin(this.time * 5 + d.angleStart * 4);
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = '#D45B4B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, outerR + 3, a0 + 0.12, a0 + 0.24);
        ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;

    // 3. Autonomous Citizen Transit Motes circulating inside the Habitat Ring
    const bioHealth = sim.resources.biosphere / 100;
    const popScale = Math.min(1, Math.max(0.25, sim.awakePop / 2200));
    const activeCitizenCount = Math.floor(this.citizens.length * popScale);

    for (let i = 0; i < activeCitizenCount; i++) {
      const c = this.citizens[i];
      c.angle += dt * c.speed * (sim.paused ? 0.25 : 1.0);
      const r = outerR * c.lane;
      const x = Math.cos(c.angle) * r;
      const y = Math.sin(c.angle) * r;

      ctx.fillStyle = c.warm ? '#F5D491' : '#C9DDF0';
      ctx.globalAlpha = 0.35 + 0.45 * bioHealth;
      ctx.beginPath();
      ctx.arc(x, y, c.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Biosphere Oxygen Circulation Wisps (soft emerald drift)
    const bioPower = sim.districtPower.conservatory || 0;
    if (bioPower > 0) {
      for (const wisp of this.bioWisps) {
        wisp.angle += dt * wisp.speed * (0.5 + bioPower * 0.35);
        const r = outerR * wisp.lane + Math.sin(this.time * 1.4 + wisp.phase) * 3;
        ctx.fillStyle = '#78B88A';
        ctx.globalAlpha = 0.14 + bioPower * 0.08;
        ctx.beginPath();
        ctx.arc(Math.cos(wisp.angle) * r, Math.sin(wisp.angle) * r, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 5. Central Axial Fusion Hearth Hub
    const energyRatio = sim.resources.energy / 100;
    const corePulse = 0.88 + 0.12 * Math.sin(this.time * 2.6);
    const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, hubR * 1.45);
    coreGlow.addColorStop(0, `rgba(242, 180, 102, ${(0.42 + energyRatio * 0.38) * corePulse})`);
    coreGlow.addColorStop(0.55, `rgba(216, 120, 74, ${0.16 * energyRatio})`);
    coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, 0, hubR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(230, 223, 209, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, hubR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(212, 163, 89, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, hubR * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore(); // End rotating coordinate frame

    // 6. Upright Sector Labels & Architectural Leader Callouts (always readable horizontally!)
    DISTRICTS.forEach((d) => {
      const midA = (d.angleStart + d.angleEnd) * 0.5 + this.rotation;
      const isSelected = sim.selectedDistrictId === d.id;
      const isHovered = this.hoveredDistrictId === d.id;
      const pwr = sim.districtPower[d.id] ?? 0;

      const labelR = outerR + (compact ? 32 : 30);
      const lx = cx + Math.cos(midA) * labelR;
      const ly = cy + Math.sin(midA) * labelR;

      // Keep labels strictly below the top schematic header and well within canvas margins
      const padX = compact ? 52 : 72;
      const clampedX = Math.max(padX, Math.min(w - padX, lx));
      const clampedY = Math.max(66, Math.min(h - (compact ? 34 : 24), ly));

      ctx.font = compact ? '500 8.5px "Inter", system-ui, sans-serif' : '500 10px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isSelected ? '#F6EFE2' : isHovered ? '#E6DFD1' : 'rgba(230, 223, 209, 0.68)';
      ctx.fillText(`${d.roman} · ${d.name}`, clampedX, clampedY - 5);

      ctx.font = compact ? '400 8px "JetBrains Mono", Consolas, monospace' : '400 9px "JetBrains Mono", Consolas, monospace';
      ctx.fillStyle = pwr > 0 ? d.accent : 'rgba(180, 185, 195, 0.42)';
      ctx.fillText(`PWR ${pwr}/3`, clampedX, clampedY + 7);
    });

    // 7. Central Axial Readout
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 10px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = '#E6DFD1';
    ctx.fillText(`${sim.getUsedPower()}/${sim.getPowerBudget()}`, cx, cy - 5);
    ctx.font = '400 8px "Inter", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(212, 163, 89, 0.85)';
    ctx.fillText('GRID', cx, cy + 7);

    // 8. Corner Architectural Schematic Legend
    ctx.textAlign = 'left';
    ctx.font = compact ? '500 9px "Inter", system-ui, sans-serif' : '500 10px "Inter", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(230, 223, 209, 0.56)';
    ctx.fillText('HABITAT RING SCHEMATIC // AXIAL VIEW', compact ? 14 : 20, 24);

    ctx.font = compact ? '400 9px "JetBrains Mono", Consolas, monospace' : '400 10px "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = 'rgba(212, 163, 89, 0.72)';
    ctx.fillText(
      `SPIN 0.72G · AWAKE ${Math.round(sim.awakePop).toLocaleString()} · CRYO ${Math.round(sim.cryoPop).toLocaleString()}`,
      compact ? 14 : 20,
      40
    );

    if (compact) {
      ctx.textAlign = 'center';
      ctx.font = '400 8.5px "Inter", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(230, 223, 209, 0.44)';
      ctx.fillText('TAP ANY SECTOR TO INSPECT & ALLOCATE POWER', cx, h - 12);
    } else {
      ctx.textAlign = 'right';
      ctx.font = '400 9px "Inter", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(230, 223, 209, 0.44)';
      ctx.fillText('CLICK ANY SECTOR TO INSPECT & ALLOCATE POWER', w - 20, 26);
    }

    ctx.restore();
  }

  _drawCalibrationFrame(ctx, cx, cy, outerR, w, h) {
    // Faint orbital crosshair & concentric calibration rings
    ctx.strokeStyle = 'rgba(226, 219, 204, 0.06)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 1.18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 1.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Degree tick marks around outer calibration ring
    const tickR = outerR * 1.18;
    for (let deg = 0; deg < 360; deg += 10) {
      const rad = (deg * Math.PI) / 180;
      const len = deg % 30 === 0 ? 7 : 3;
      ctx.strokeStyle = deg % 90 === 0 ? 'rgba(212, 163, 89, 0.30)' : 'rgba(226, 219, 204, 0.12)';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * tickR, cy + Math.sin(rad) * tickR);
      ctx.lineTo(cx + Math.cos(rad) * (tickR + len), cy + Math.sin(rad) * (tickR + len));
      ctx.stroke();
    }

    // Subtle orthogonal axes
    ctx.strokeStyle = 'rgba(226, 219, 204, 0.04)';
    ctx.beginPath();
    ctx.moveTo(cx - outerR * 1.5, cy);
    ctx.lineTo(cx + outerR * 1.5, cy);
    ctx.moveTo(cx, cy - outerR * 1.5);
    ctx.lineTo(cx, cy + outerR * 1.5);
    ctx.stroke();
  }
}
