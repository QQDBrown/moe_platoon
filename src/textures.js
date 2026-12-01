import * as THREE from 'three';

// Shared texture cache so swapping commanders/tanks reuses compact GPU textures with zero leaks!
const textureCache = new Map();

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX !== 1 || repeatY !== 1) tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Compact, Razor-Sharp 512x512 Chibi Anime Face Renderer!
 * FIXED proportions (zero derp!):
 * - Wide, harmonious anime eye spacing (1.2x eye-width bridge gap!)
 * - Sleek, modern almond-shaped anime eyes (not round bug eyes!) with crisp flat-arched upper lashes
 * - Coherent subtle pupil gaze tracking + rosy cheek blush right under outer eye corners + sweet dainty smile!
 */
export class AnimeFaceRenderer {
  constructor(palette) {
    this.palette = palette;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d');
    this.texture = finalizeTexture(this.canvas);

    this.state = {
      expression: 'cool',
      blink: 0,
      lookX: 0,
      lookY: 0,
    };
    this._lastKey = '';
    this.redraw();
  }

  update({ expression, blink, lookX, lookY }) {
    const q = (v) => Math.round(v * 14) / 14;
    const key = `${expression}_${q(blink)}_${q(lookX)}_${q(lookY)}`;
    if (key === this._lastKey) return;
    this._lastKey = key;
    this.state.expression = expression;
    this.state.blink = blink;
    this.state.lookX = lookX;
    this.state.lookY = lookY;
    this.redraw();
  }

  dispose() {
    this.texture.dispose();
  }

  redraw() {
    const ctx = this.ctx;
    const p = this.palette;
    const { expression, blink, lookX, lookY } = this.state;

    // 1. Creamy soft peach-porcelain skin
    ctx.fillStyle = p.skin || '#FFF0E6';
    ctx.fillRect(0, 0, 512, 512);

    // Gentle warm face lighting gradient (prevents pale flat grey look!)
    const grad = ctx.createRadialGradient(256, 286, 30, 256, 278, 210);
    grad.addColorStop(0, 'rgba(255, 252, 248, 0.55)');
    grad.addColorStop(0.65, 'rgba(255, 224, 208, 0.16)');
    grad.addColorStop(1, 'rgba(235, 186, 170, 0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // GOLDEN SWEET-SPOT ANIME CHIBI EYE SPACING (wide, balanced, zero edge-clipping!)
    const eyeY = 278;
    const eyeOffsetX = 96;
    const leftX = 256 - eyeOffsetX;
    const rightX = 256 + eyeOffsetX;

    // 2. Warm soft cheek blush nestled right beneath outer half of each eye
    const blushA = expression === 'happy' || expression === 'ability' ? 0.72 : expression === 'drift' ? 0.62 : 0.50;
    this._drawBlush(ctx, leftX - 10, eyeY + 42, 38, 19, blushA);
    this._drawBlush(ctx, rightX + 10, eyeY + 42, 38, 19, blushA);

    // 3. Sleek, super-cute modern chibi anime eyes
    if (expression === 'happy') {
      this._drawHappyEye(ctx, leftX, eyeY, -1);
      this._drawHappyEye(ctx, rightX, eyeY, 1);
    } else if (expression === 'ability') {
      this._drawOpenEye(ctx, leftX, eyeY, -1, 0, lookX, lookY, true, true);
      this._drawOpenEye(ctx, rightX, eyeY, 1, 0, lookX, lookY, true, true);
    } else if (expression === 'fire' && blink < 0.2) {
      this._drawOpenEye(ctx, leftX, eyeY, -1, 0.08, lookX, lookY, true, false);
      this._drawWinkEye(ctx, rightX, eyeY, 1);
    } else if (blink > 0.75) {
      this._drawClosedEye(ctx, leftX, eyeY);
      this._drawClosedEye(ctx, rightX, eyeY);
    } else {
      const sq = expression === 'drift' ? 0.08 : 0;
      this._drawOpenEye(ctx, leftX, eyeY, -1, Math.max(blink, sq), lookX, lookY, expression === 'drift', false);
      this._drawOpenEye(ctx, rightX, eyeY, 1, Math.max(blink, sq), lookX, lookY, expression === 'drift', false);
    }

    // 4. Delicate curved eyebrows aligned cleanly above wide eyes
    this._drawEyebrow(ctx, leftX, eyeY - 54, -1, expression, p.eyebrow);
    this._drawEyebrow(ctx, rightX, eyeY - 54, 1, expression, p.eyebrow);

    // 5. Tiny sweet nose dot
    ctx.fillStyle = '#D99E8E';
    ctx.beginPath();
    ctx.ellipse(256, eyeY + 30, 2.2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 6. Cute centered smile sitting snugly in chibi sweet-spot!
    this._drawMouth(ctx, 256, eyeY + 52, expression);

    this.texture.needsUpdate = true;
  }

  _drawBlush(ctx, cx, cy, rx, ry, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.save();
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, `rgba(255, 132, 152, ${alpha})`);
    g.addColorStop(0.65, `rgba(255, 154, 172, ${alpha * 0.42})`);
    g.addColorStop(1, 'rgba(255, 154, 172, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle delicate anime blush ticks
    ctx.strokeStyle = `rgba(238, 106, 132, ${alpha * 0.6})`;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const sx = i * 8;
      ctx.beginPath();
      ctx.moveTo(sx + 2.5, -4);
      ctx.lineTo(sx - 2.5, 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawOpenEye(ctx, cx, cy, side, closeAmt, lookX, lookY, sparkleBoost, starEyes) {
    const p = this.palette;
    // Generous, crisp, sparkling anime chibi eyes!
    const w = 50;
    const h = 54 * (1 - closeAmt * 0.80);
    // Subtle coherent gaze shift (never drifts/crosses!)
    const px = THREE.MathUtils.clamp(lookX, -1, 1) * 4.5;
    const py = THREE.MathUtils.clamp(lookY, -1, 1) * 2.2;

    ctx.save();
    ctx.translate(cx, cy);

    const traceEyeShape = () => {
      ctx.beginPath();
      ctx.moveTo(-w * 0.96, -h * 0.08);
      ctx.bezierCurveTo(-w * 0.55, -h * 0.98, w * 0.55, -h * 0.98, w * 0.96, -h * 0.04);
      ctx.bezierCurveTo(w * 0.78, h * 0.94, -w * 0.78, h * 0.94, -w * 0.96, -h * 0.08);
      ctx.closePath();
    };

    ctx.fillStyle = '#FFFFFF';
    traceEyeShape();
    ctx.fill();

    ctx.save();
    traceEyeShape();
    ctx.clip();

    ctx.fillStyle = 'rgba(176, 188, 212, 0.34)';
    ctx.fillRect(-w, -h, w * 2, h * 0.48);

    // Rich, wide-spaced jewel-gradient iris
    const ix = px;
    const iy = 1 + py;
    const irx = 34;
    const iry = 38;

    const irisGrad = ctx.createLinearGradient(0, iy - iry, 0, iy + iry);
    irisGrad.addColorStop(0.0, p.eyeTop);
    irisGrad.addColorStop(0.42, p.eyeMid);
    irisGrad.addColorStop(0.76, p.eyeLow);
    irisGrad.addColorStop(1.0, p.eyeGlow);

    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ix, iy, irx, iry, 0, 0, Math.PI * 2);
    ctx.fill();

    const topShade = ctx.createLinearGradient(0, iy - iry, 0, iy + 3);
    topShade.addColorStop(0, 'rgba(18, 14, 24, 0.70)');
    topShade.addColorStop(1, 'rgba(18, 14, 24, 0)');
    ctx.fillStyle = topShade;
    ctx.beginPath();
    ctx.ellipse(ix, iy - 7, irx * 0.96, iry * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = p.eyeTop;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.ellipse(ix, iy, irx, iry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = p.eyeGlow;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(ix, iy + 20, irx * 0.62, iry * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.fillStyle = p.eyeTop;
    ctx.beginPath();
    ctx.ellipse(ix, iy - 1, 14.5, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp consistent anime catchlights!
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(ix - 13, iy - 14, 11.5, 9.6, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ix + 14.5, iy + 13, sparkleBoost ? 6.4 : 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ix + 14, iy - 10.5, 3.6, 0, Math.PI * 2);
    ctx.fill();

    if (starEyes) {
      this._drawFourPointStar(ctx, ix, iy + 2, 12.5, 4.0, '#FFFDF0');
    }

    ctx.restore();

    // Bold stylish anime upper eyelash arch with cute outer wing!
    ctx.fillStyle = '#20191B';
    ctx.beginPath();
    ctx.moveTo(-w * 1.04, -h * 0.05);
    ctx.bezierCurveTo(-w * 0.55, -h * 1.15, w * 0.55, -h * 1.15, w * 1.04, -h * 0.02);
    ctx.bezierCurveTo(w * 0.52, -h * 0.80, -w * 0.52, -h * 0.80, -w * 1.04, -h * 0.05);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#20191B';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * w * 0.82, -h * 0.22);
    ctx.quadraticCurveTo(side * (w * 1.04), -h * 0.30, side * (w * 1.14), -h * 0.44);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 86, 78, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.56, -h * 1.06);
    ctx.quadraticCurveTo(0, -h * 1.24, w * 0.56, -h * 1.06);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(68, 46, 48, 0.72)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, h * 0.82);
    ctx.quadraticCurveTo(0, h * 0.94, w * 0.52, h * 0.82);
    ctx.stroke();

    ctx.restore();
  }

  _drawFourPointStar(ctx, x, y, outerR, innerR, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? outerR : innerR;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawClosedEye(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy + 6);
    ctx.strokeStyle = '#241C1D';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.quadraticCurveTo(0, 10, 30, 0);
    ctx.stroke();
    ctx.restore();
  }

  _drawWinkEye(ctx, cx, cy, side) {
    ctx.save();
    ctx.translate(cx, cy + 4);
    ctx.strokeStyle = '#241C1D';
    ctx.lineWidth = 6.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 28, -14);
    ctx.lineTo(-side * 20, 2);
    ctx.lineTo(side * 28, 16);
    ctx.stroke();
    ctx.restore();
  }

  _drawHappyEye(ctx, cx, cy, side) {
    ctx.save();
    ctx.translate(cx, cy + 8);
    ctx.strokeStyle = '#241C1D';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-32, 7);
    ctx.quadraticCurveTo(0, -21, 32, 7);
    ctx.stroke();
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(side * 26, 2);
    ctx.lineTo(side * 37, -5);
    ctx.stroke();
    ctx.restore();
  }

  _drawEyebrow(ctx, cx, cy, side, expression, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color || '#6E5E50';
    ctx.lineWidth = 4.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (expression === 'fire') {
      ctx.moveTo(-side * 22, 6);
      ctx.quadraticCurveTo(0, -4, side * 24, -7);
    } else if (expression === 'happy' || expression === 'ability') {
      ctx.moveTo(-side * 21, -2);
      ctx.quadraticCurveTo(0, -13, side * 23, -2);
    } else {
      ctx.moveTo(-side * 21, 2);
      ctx.quadraticCurveTo(0, -8, side * 23, -3);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawMouth(ctx, cx, cy, expression) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#8F4E50';
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (expression === 'happy' || expression === 'ability') {
      ctx.fillStyle = '#FF8C94';
      ctx.beginPath();
      ctx.moveTo(-13, -2);
      ctx.quadraticCurveTo(0, 17, 13, -2);
      ctx.quadraticCurveTo(0, 1.5, -13, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFB8BE';
      ctx.beginPath();
      ctx.ellipse(0, 6.5, 6.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expression === 'fire') {
      ctx.fillStyle = '#FF8B92';
      ctx.beginPath();
      ctx.ellipse(0, 3, 7, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expression === 'drift') {
      ctx.beginPath();
      ctx.moveTo(-11, -1);
      ctx.quadraticCurveTo(-5.5, 7, 0, 1);
      ctx.quadraticCurveTo(5.5, 7, 11, -1);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-9, -1);
      ctx.quadraticCurveTo(0, 6.5, 9, -1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Compact cached 256x256 silky anime hair texture
 */
export function createHairTexture({ hairTop, hairMid, hairTip }) {
  const key = `hair_${hairTop}_${hairMid}_${hairTip}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.0, hairTop);
  bg.addColorStop(0.50, hairMid);
  bg.addColorStop(1.0, hairTip);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 72; i++) {
    const x = (i / 72) * 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.22)' : 'rgba(40, 24, 30, 0.08)';
    ctx.lineWidth = 1.2 + (i % 2);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + Math.sin(i * 1.3) * 2, 256);
    ctx.stroke();
  }

  // Soft glossy anime halo highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
  ctx.beginPath();
  ctx.moveTo(0, 74);
  for (let x = 0; x <= 256; x += 16) {
    ctx.lineTo(x, 74 + ((x / 16) % 2 === 0 ? -7 : 5));
  }
  for (let x = 256; x >= 0; x -= 16) {
    ctx.lineTo(x, 98 + ((x / 16) % 2 === 0 ? 6 : -4));
  }
  ctx.closePath();
  ctx.fill();

  const tex = finalizeTexture(c);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Compact cached 256x256 uniform texture
 */
export function createUniformTexture({ uniform, lapel, accent }) {
  const key = `uni_${uniform}_${lapel}_${accent}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = uniform;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(15, 18, 25, 0.22)';
  ctx.fillRect(0, 178, 256, 78);

  ctx.fillStyle = '#F7F9FC';
  ctx.beginPath();
  ctx.moveTo(103, 0);
  ctx.lineTo(153, 0);
  ctx.lineTo(128, 103);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(122, 9);
  ctx.lineTo(134, 9);
  ctx.lineTo(138, 74);
  ctx.lineTo(128, 96);
  ctx.lineTo(118, 74);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = lapel;
  ctx.strokeStyle = '#1E2028';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(103, 0); ctx.lineTo(83, 18); ctx.lineTo(99, 62); ctx.lineTo(89, 76); ctx.lineTo(127, 107); ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(153, 0); ctx.lineTo(173, 18); ctx.lineTo(157, 62); ctx.lineTo(167, 76); ctx.lineTo(129, 107); ctx.closePath();
  ctx.fill(); ctx.stroke();

  const btns = [[112, 118], [144, 118], [113, 155], [143, 155], [114, 192], [142, 192]];
  for (const [bx, by] of btns) {
    ctx.fillStyle = '#FFE49E';
    ctx.beginPath();
    ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#242228';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const tex = finalizeTexture(c);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Compact cached 256x256 tank armor texture
 */
export function createArmorTexture({ baseColor = '#4A4F5A', variant = 'hull', camo = 'solid' } = {}) {
  const key = `armor_${baseColor}_${variant}_${camo}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  if (camo === 'woodland') {
    const patches = [
      [40, 45, 60, 32, 0.3, '#6C844B'],
      [170, 70, 70, 38, -0.4, '#6C844B'],
      [95, 170, 78, 35, 0.25, '#8A5B44'],
      [210, 195, 58, 38, -0.35, '#6C844B'],
      [30, 205, 55, 32, 0.5, '#8A5B44'],
    ];
    for (const [px, py, rx, ry, rot, col] of patches) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = 'rgba(20, 23, 28, 0.78)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(7, 7, 242, 242);

  if (variant === 'skirt') {
    for (let i = 1; i < 4; i++) {
      const x = i * 64;
      ctx.strokeStyle = 'rgba(18, 20, 24, 0.88)';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + 3, 6); ctx.lineTo(x + 3, 250); ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = 'rgba(220, 230, 245, 0.28)';
      ctx.beginPath(); ctx.arc(16 + i * 32, 22, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.strokeStyle = 'rgba(22, 25, 30, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(7, 128); ctx.lineTo(249, 128);
    ctx.moveTo(128, 7); ctx.lineTo(128, 249);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(10, 10, 236, 236);
  }

  const tex = finalizeTexture(c);
  textureCache.set(key, tex);
  return tex;
}

export function createEngineDeckTexture(baseColor = '#3E424B') {
  const key = `eng_${baseColor}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  for (const bx of [18, 138]) {
    ctx.fillStyle = '#202328';
    ctx.fillRect(bx, 30, 100, 195);
    for (let y = 39; y < 220; y += 14) {
      ctx.fillStyle = '#363A42';
      ctx.fillRect(bx + 5, y, 90, 6);
    }
  }

  const tex = finalizeTexture(c);
  textureCache.set(key, tex);
  return tex;
}

export function createEmblemTexture(kind = 'roundel') {
  const key = `emblem_${kind}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  if (kind === 'star') {
    ctx.fillStyle = '#1C2018'; drawStar(ctx, 64, 64, 5, 57, 23); ctx.fill();
    ctx.fillStyle = '#F7F8F3'; drawStar(ctx, 64, 64, 5, 50, 20); ctx.fill();
  } else if (kind === 'cross') {
    ctx.fillStyle = '#1A1C20'; ctx.fillRect(46, 11, 36, 106); ctx.fillRect(11, 46, 106, 36);
    ctx.fillStyle = '#F3F5F8'; ctx.fillRect(51, 16, 26, 96); ctx.fillRect(16, 51, 96, 26);
    ctx.fillStyle = '#2B2F36'; ctx.fillRect(57, 24, 14, 80); ctx.fillRect(24, 57, 80, 14);
  } else if (kind === 'stripe') {
    ctx.fillStyle = '#1A1C20';
    ctx.beginPath(); ctx.moveTo(64, 12); ctx.lineTo(111, 38); ctx.lineTo(96, 106); ctx.lineTo(64, 119); ctx.lineTo(32, 106); ctx.lineTo(17, 38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFF3D1';
    ctx.beginPath(); ctx.moveTo(64, 19); ctx.lineTo(104, 42); ctx.lineTo(91, 100); ctx.lineTo(64, 111); ctx.lineTo(37, 100); ctx.lineTo(24, 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#D9534F'; ctx.fillRect(49, 46, 30, 11); ctx.fillRect(58, 62, 12, 28);
  } else {
    ctx.fillStyle = '#1A1C21'; ctx.beginPath(); ctx.arc(64, 64, 57, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F2F4F7'; ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#C9CED6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(64, 64, 43, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#D7DCE3'; ctx.beginPath(); ctx.arc(64, 64, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F2F4F7'; ctx.beginPath(); ctx.arc(68, 61, 12, 0, Math.PI * 2); ctx.fill();
  }

  const tex = finalizeTexture(c);
  textureCache.set(key, tex);
  return tex;
}

function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

export function createBeretBadgeTexture() {
  if (textureCache.has('beret_badge')) return textureCache.get('beret_badge');
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#17191E'; ctx.beginPath(); ctx.arc(32, 32, 29, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F5F6F8'; ctx.beginPath(); ctx.arc(32, 32, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#23262D'; ctx.beginPath(); ctx.arc(32, 35, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#F5F6F8'; ctx.beginPath(); ctx.arc(32, 29, 4.5, 0, Math.PI * 2); ctx.fill();
  const tex = finalizeTexture(c);
  textureCache.set('beret_badge', tex);
  return tex;
}

export function createTrackTexture() {
  // Needs unique clone per left/right track since UV offset scrolls independently!
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1C1E22';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) {
    const y = i * 32;
    ctx.fillStyle = '#3A3E46'; ctx.fillRect(5, y + 3, 118, 23);
    ctx.fillStyle = '#292C33'; ctx.fillRect(12, y + 6, 46, 17); ctx.fillRect(70, y + 6, 46, 17);
    ctx.fillStyle = '#606773'; ctx.fillRect(7, y + 3, 114, 3);
    ctx.fillStyle = '#14161A'; ctx.fillRect(59, y + 4, 10, 21);
  }
  const tex = finalizeTexture(c, { repeatX: 1, repeatY: 10 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Compact 512x512 war-torn olive battlefield earth & grass texture!
 * Muted olive turf, churned dark mud patches, subtle scorched grit — makes tanks & girls POP!
 */
export function createBattlefieldGroundTexture() {
  if (textureCache.has('battlefield')) return textureCache.get('battlefield');

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Muted wartime olive-ochre meadow ground
  ctx.fillStyle = '#6E7A50';
  ctx.fillRect(0, 0, 512, 512);

  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const drawWrapped = (fn) => {
    for (let ox = -512; ox <= 512; ox += 512) {
      for (let oy = -512; oy <= 512; oy += 512) {
        ctx.save(); ctx.translate(ox, oy); fn(); ctx.restore();
      }
    }
  };

  // Churned mud, dry grass & shell-dusted blotches
  for (let i = 0; i < 62; i++) {
    const x = rand() * 512, y = rand() * 512;
    const rx = 24 + rand() * 68, ry = 18 + rand() * 50, rot = rand() * Math.PI;
    const r = rand();
    const col = r < 0.38
      ? 'rgba(92, 82, 58, 0.36)'    // damp earth / mud
      : r < 0.75
        ? 'rgba(130, 140, 86, 0.30)' // dry olive grass
        : 'rgba(66, 72, 48, 0.30)';  // dark damp turf
    drawWrapped(() => {
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    });
  }

  // Scattered dark pebbles, twigs & dry grass blades
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const x = rand() * 512, y = rand() * 512, h = 4 + rand() * 6;
    const col = rand() > 0.45 ? 'rgba(72, 84, 48, 0.50)' : 'rgba(154, 152, 98, 0.42)';
    drawWrapped(() => {
      ctx.strokeStyle = col;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - h); ctx.moveTo(x + 1, y); ctx.lineTo(x + 3, y - h * 0.8); ctx.stroke();
    });
  }

  for (let i = 0; i < 45; i++) {
    const x = rand() * 512, y = rand() * 512, r = 1.8 + rand() * 3.0;
    drawWrapped(() => {
      ctx.fillStyle = 'rgba(62, 56, 44, 0.48)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
  }

  const tex = finalizeTexture(c, { repeatX: 14, repeatY: 32 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set('battlefield', tex);
  return tex;
}

/**
 * Scorched artillery shell crater decal texture!
 */
export function createCraterTexture() {
  if (textureCache.has('crater')) return textureCache.get('crater');
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(32, 28, 24, 0.90)');
  g.addColorStop(0.45, 'rgba(66, 56, 44, 0.82)');
  g.addColorStop(0.72, 'rgba(116, 100, 74, 0.55)');
  g.addColorStop(1.0, 'rgba(116, 100, 74, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();

  const tex = finalizeTexture(c);
  textureCache.set('crater', tex);
  return tex;
}

/**
 * Military Hangar concrete floor tile texture for the 3D Garage!
 */
export function createHangarFloorTexture() {
  if (textureCache.has('hangar_floor')) return textureCache.get('hangar_floor');
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#535861';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle weathered concrete slabs & oil sheen
  for (let i = 0; i < 24; i++) {
    const x = (Math.sin(i * 31.7) * 0.5 + 0.5) * 256;
    const y = (Math.cos(i * 57.3) * 0.5 + 0.5) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(18,20,24,0.08)';
    ctx.beginPath(); ctx.arc(x, y, 24 + (i % 4) * 12, 0, Math.PI * 2); ctx.fill();
  }

  ctx.strokeStyle = 'rgba(26, 29, 35, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.beginPath();
  ctx.moveTo(128, 0); ctx.lineTo(128, 256);
  ctx.moveTo(0, 128); ctx.lineTo(256, 128);
  ctx.stroke();

  const tex = finalizeTexture(c, { repeatX: 10, repeatY: 10 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set('hangar_floor', tex);
  return tex;
}

/**
 * Yellow & charcoal safety hazard ring texture for the 3D Garage turntable!
 */
export function createHazardStripeTexture() {
  if (textureCache.has('hazard')) return textureCache.get('hazard');
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#E8B93C';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#24272E';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 56, 64);
    ctx.lineTo(x + 32, 64);
    ctx.closePath();
    ctx.fill();
  }

  const tex = finalizeTexture(c, { repeatX: 6, repeatY: 1 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set('hazard', tex);
  return tex;
}

export function createMeadowTexture() {
  return createBattlefieldGroundTexture();
}

/**
 * Single-draw-call painted tank road-wheel cap texture (eliminates 36 sub-meshes per tank!)
 */
export function createRoadWheelTexture(hubHex = '#626976') {
  const key = `wheel_${hubHex}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');

  // Dark rubber tire outer ring
  ctx.fillStyle = '#22252b';
  ctx.fillRect(0, 0, 64, 64);

  // Steel rim
  ctx.fillStyle = hubHex;
  ctx.beginPath(); ctx.arc(32, 32, 22, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#15181d';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Crisp cross-spokes so spinning reads clearly on low-end hardware!
  ctx.strokeStyle = '#262a32';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(14, 32); ctx.lineTo(50, 32);
  ctx.moveTo(32, 14); ctx.lineTo(32, 50);
  ctx.stroke();

  // Center bolt cap
  ctx.fillStyle = '#9aa3b2';
  ctx.beginPath(); ctx.arc(32, 32, 6, 0, Math.PI * 2); ctx.fill();

  const tex = finalizeTexture(c);
  textureCache.set(key, tex);
  return tex;
}

export function createTargetTexture() {
  if (textureCache.has('target')) return textureCache.get('target');
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#F7EFE0'; ctx.fillRect(0, 0, 128, 128);
  const rings = [[55, '#E34B4B'], [41, '#FAF7F0'], [27, '#E34B4B'], [13, '#FAF7F0'], [6, '#E34B4B']];
  for (const [r, col] of rings) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(64, 64, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2B2424'; ctx.lineWidth = 1.8; ctx.stroke();
  }
  const tex = finalizeTexture(c);
  textureCache.set('target', tex);
  return tex;
}

export function createTreadMarkTexture() {
  if (textureCache.has('tread_mark')) return textureCache.get('tread_mark');
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(72, 68, 52, 0.52)';
  for (let y = 5; y < 60; y += 15) {
    ctx.fillRect(8, y, 21, 8);
    ctx.fillRect(35, y, 21, 8);
  }
  const tex = finalizeTexture(c);
  textureCache.set('tread_mark', tex);
  return tex;
}

/**
 * Biome-specific seamlessly tileable ground textures (Woodland, Desert, Beachhead, Cityscape!)
 */
export function createBiomeGroundTexture(biome = 'woodland') {
  if (biome === 'woodland') return createBattlefieldGroundTexture();
  const key = `biome_ground_${biome}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  let seed = biome === 'desert' ? 911 : biome === 'beachhead' ? 2027 : 7717;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  if (biome === 'desert') {
    // Sun-baked Afrika Korps golden Sahara ochre sand with wind ripples!
    ctx.fillStyle = '#c9a66b';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 14) {
      ctx.fillStyle = y % 28 === 0 ? 'rgba(176, 134, 72, 0.28)' : 'rgba(232, 206, 152, 0.22)';
      ctx.fillRect(0, y, 256, 6);
    }
    for (let i = 0; i < 42; i++) {
      const x = rand() * 256, y = rand() * 256, r = 10 + rand() * 22;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(154, 114, 60, 0.16)' : 'rgba(240, 218, 170, 0.16)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = 'rgba(110, 78, 42, 0.40)';
      ctx.fillRect(rand() * 256, rand() * 256, 3, 2);
    }
  } else if (biome === 'snow') {
    // Crisp Frostbound Tundra snowpack with icy blue drift shadows & permafrost gravel!
    ctx.fillStyle = '#d7e3eb';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? 'rgba(154, 180, 202, 0.24)' : 'rgba(248, 252, 255, 0.32)';
      ctx.fillRect(0, y, 256, 7);
    }
    for (let i = 0; i < 40; i++) {
      const x = rand() * 256, y = rand() * 256, r = 12 + rand() * 24;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(136, 162, 184, 0.18)' : 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 55; i++) {
      ctx.fillStyle = 'rgba(92, 108, 122, 0.34)';
      ctx.fillRect(rand() * 256, rand() * 256, 2.5, 2.5);
    }
  } else if (biome === 'beachhead') {
    // Wet tidal coastal beach sand with shingle stones & damp streaks!
    ctx.fillStyle = '#b4a580';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 38; i++) {
      const x = rand() * 256, y = rand() * 256, r = 14 + rand() * 26;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(116, 110, 82, 0.20)' : 'rgba(218, 206, 174, 0.18)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(72, 70, 62, 0.42)' : 'rgba(225, 222, 208, 0.34)';
      ctx.beginPath(); ctx.arc(rand() * 256, rand() * 256, 1.5 + rand() * 2.0, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // War-torn urban cityscape cracked asphalt & rubble dust!
    ctx.fillStyle = '#4e5256';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(30, 33, 36, 0.38)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 256; g += 64) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 256); ctx.moveTo(0, g); ctx.lineTo(256, g); ctx.stroke();
    }
    for (let i = 0; i < 36; i++) {
      const x = rand() * 256, y = rand() * 256, r = 10 + rand() * 20;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(32, 34, 36, 0.22)' : 'rgba(128, 124, 114, 0.18)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Cracks & pebble grit
    ctx.strokeStyle = 'rgba(20, 22, 24, 0.48)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 18; i++) {
      const x = rand() * 256, y = rand() * 256;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 34, y + (rand() - 0.5) * 34); ctx.stroke();
    }
  }

  const tex = finalizeTexture(c, { repeatX: 16, repeatY: 32 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Multi-story war-torn urban apartment & factory facade texture (1 draw call for entire city skyline!)
 */
export function createCityBuildingTexture() {
  if (textureCache.has('city_building')) return textureCache.get('city_building');
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#757774';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal floor ledges & weathered concrete streaks
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = '#5c5e5c';
    ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = 'rgba(22, 24, 22, 0.14)';
    ctx.fillRect(0, y + 5, 256, 4);
  }

  // Dark broken office/apartment window grid + occasional eerie warm embers
  let s = 313;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      const wx = 12 + col * 40;
      const wy = 10 + row * 32;
      const lit = r() < 0.09;
      ctx.fillStyle = lit ? '#b88c4a' : '#22262a';
      ctx.fillRect(wx, wy, 22, 16);
      ctx.strokeStyle = '#3f4240';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, 22, 16);
    }
  }

  const tex = finalizeTexture(c, { repeatX: 1, repeatY: 2 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set('city_building', tex);
  return tex;
}
