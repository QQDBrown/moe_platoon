/* ==========================================================================
   CAIRN & CROWN — Top-Down Isometric 2.5D Woodblock & Vellum Renderer
   Hand-inked strata slabs, bespoke procedural fantasy figures, 90° rotation,
   crisp tactical overlays & deterministic combat forecast banners.
   ========================================================================== */
window.CC = window.CC || {};

(function (CC) {
  'use strict';

  const INK = '#231A13';
  const INK_SOFT = 'rgba(35, 26, 19, 0.32)';

  const TILE_W = 86;   // Diamond full width
  const TILE_H = 44;   // Diamond full height
  const ELEV_PX = 16;  // Vertical rise per elevation level
  const BASE_THICK = 18;

  class IsoRenderer {
    constructor(canvas, engine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.engine = engine;

      this.rotation = 0; // 0, 1, 2, 3 (90-degree increments)
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;

      this.hoverTile = null;      // { x, y }
      this.selectedUnitId = null;
      this.reachable = new Map();
      this.attackTargets = [];
      this.raiseTargets = [];

      // Animations & FX
      this.time = 0;
      this.unitVisuals = new Map(); // unitId -> { vx, vy, vz, lungeX, lungeY, hitFlash, scale }
      this.activeAnims = [];
      this.floatTexts = [];
      this.particles = [];
      this.projectiles = [];
      this.shakeTime = 0;
      this.shakeMag = 0;

      // Hit-testing cache: array of { x, y, poly: [[px,py],...] } in front-to-back order
      this.tilePolys = [];

      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = Math.max(320, rect.width);
      this.height = Math.max(320, rect.height);
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Auto-fit zoom gently on small viewports
      const ideal = Math.min(this.width / 820, this.height / 580);
      this.baseScale = Math.max(0.68, Math.min(1.18, ideal));
    }

    rotate(delta) {
      this.rotation = (this.rotation + delta + 4) % 4;
    }

    resetCamera() {
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;
    }

    // Rotate grid coords (x,y) into view-space (rx, ry)
    toViewGrid(x, y) {
      const n = this.engine.size - 1;
      switch (this.rotation) {
        case 1: return { rx: n - y, ry: x };
        case 2: return { rx: n - x, ry: n - y };
        case 3: return { rx: y,     ry: n - x };
        default: return { rx: x,    ry: y };
      }
    }

    // Project grid (x, y, elev) to screen pixels (center of tile top diamond)
    gridToScreen(x, y, elev = 1) {
      const { rx, ry } = this.toViewGrid(x, y);
      const s = this.baseScale * this.zoom;
      const cx = this.width * 0.5 + this.panX;
      const cy = this.height * 0.52 + this.panY - (this.engine.size * TILE_H * 0.5 * s) + 28 * s;

      const isoX = (rx - ry) * (TILE_W * 0.5) * s;
      const isoY = (rx + ry) * (TILE_H * 0.5) * s - elev * ELEV_PX * s;
      return { sx: cx + isoX, sy: cy + isoY, s };
    }

    // Pixel-accurate picking using front-to-back cached tile top polygons
    pickTile(px, py) {
      for (let i = this.tilePolys.length - 1; i >= 0; i--) {
        const tp = this.tilePolys[i];
        if (pointInPoly(px, py, tp.poly)) {
          return { x: tp.x, y: tp.y };
        }
      }
      return null;
    }

    setSelection(unitId, reachable, attackTargets, raiseTargets) {
      this.selectedUnitId = unitId;
      this.reachable = reachable || new Map();
      this.attackTargets = attackTargets || [];
      this.raiseTargets = raiseTargets || [];
    }

    // Trigger animations from engine.events
    consumeEvents(events) {
      for (const ev of events) {
        if (ev.type === 'move') {
          CC.audio.playStep();
          this.activeAnims.push({
            kind: 'move',
            unitId: ev.unitId,
            path: ev.path,
            t: 0,
            dur: Math.max(0.22, (ev.path.length - 1) * 0.12)
          });
          const last = ev.path[ev.path.length - 1];
          this.spawnParticles(last.x, last.y, '#B7A78A', 6, 'dust');
        } else if (ev.type === 'attack') {
          if (ev.isRanged) {
            CC.audio.playBow();
            this.projectiles.push({
              from: ev.from,
              to: ev.to,
              t: 0,
              dur: 0.24
            });
          } else {
            CC.audio.playStrike(ev.dmg >= 3);
            this.activeAnims.push({
              kind: 'lunge',
              unitId: ev.attackerId,
              from: ev.from,
              to: ev.to,
              t: 0,
              dur: 0.24
            });
          }
          this.activeAnims.push({ kind: 'hit', unitId: ev.targetId, t: 0, dur: 0.28 });
          this.spawnParticles(ev.to.x, ev.to.y, '#B43E27', 8, 'spark');
        } else if (ev.type === 'shove') {
          this.activeAnims.push({
            kind: 'slide',
            unitId: ev.unitId,
            from: ev.from,
            to: ev.to,
            t: 0,
            dur: 0.22
          });
          this.spawnParticles(ev.to.x, ev.to.y, '#B7A78A', 7, 'dust');
        } else if (ev.type === 'crunch') {
          CC.audio.playCrunch();
          this.shakeTime = 0.22;
          this.shakeMag = 6;
          this.spawnParticles(ev.x, ev.y, '#8B7D6B', 12, 'stone');
        } else if (ev.type === 'drown') {
          CC.audio.playSplash();
          this.shakeTime = 0.24;
          this.shakeMag = 5;
          this.spawnParticles(ev.x, ev.y, '#DDE9EC', 16, 'splash');
        } else if (ev.type === 'cairn') {
          CC.audio.playCairn();
          this.spawnParticles(ev.x, ev.y, '#D4A544', 10, 'dust');
        } else if (ev.type === 'death') {
          this.shakeTime = 0.18;
          this.shakeMag = 5;
          this.spawnParticles(ev.x, ev.y, '#3A2E25', 14, 'dust');
        } else if (ev.type === 'raise') {
          CC.audio.playCairn();
          this.spawnParticles(ev.x, ev.y, '#69A390', 12, 'dust');
        } else if (ev.type === 'floatText') {
          this.floatTexts.push({
            x: ev.x,
            y: ev.y,
            text: ev.text,
            color: ev.color || INK,
            t: 0,
            dur: 1.25,
            offsetY: this.floatTexts.filter(f => f.x === ev.x && f.y === ev.y && f.t < 0.4).length * 20
          });
        }
      }
    }

    spawnParticles(gx, gy, color, count, style) {
      const tile = this.engine.getTile(gx, gy);
      const elev = tile ? tile.elev : 1;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 24 + Math.random() * 54;
        this.particles.push({
          gx, gy, elev,
          ox: (Math.random() - 0.5) * 14,
          oy: (Math.random() - 0.5) * 8,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.5 - (style === 'splash' ? 55 : 32),
          color,
          size: 2.5 + Math.random() * 3.5,
          t: 0,
          dur: 0.4 + Math.random() * 0.25
        });
      }
    }

    update(dt) {
      this.time += dt;
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

      // Reset transient visual offsets
      for (const u of this.engine.units) {
        if (!this.unitVisuals.has(u.id)) {
          this.unitVisuals.set(u.id, { vx: u.x, vy: u.y, vz: 0, lungeX: 0, lungeY: 0, hitFlash: 0 });
        }
        const v = this.unitVisuals.get(u.id);
        v.vx = u.x;
        v.vy = u.y;
        v.vz = 0;
        v.lungeX = 0;
        v.lungeY = 0;
        v.hitFlash = 0;
      }

      // Advance active animations
      for (let i = this.activeAnims.length - 1; i >= 0; i--) {
        const a = this.activeAnims[i];
        a.t += dt;
        const p = Math.min(1, a.t / a.dur);
        const v = this.unitVisuals.get(a.unitId);

        if (v) {
          if (a.kind === 'move' && a.path.length >= 2) {
            const segs = a.path.length - 1;
            const scaled = p * segs;
            const idx = Math.min(segs - 1, Math.floor(scaled));
            const localP = scaled - idx;
            const p0 = a.path[idx];
            const p1 = a.path[idx + 1];
            v.vx = p0.x + (p1.x - p0.x) * localP;
            v.vy = p0.y + (p1.y - p0.y) * localP;
            v.vz = Math.sin(localP * Math.PI) * 14;
          } else if (a.kind === 'slide') {
            const ease = 1 - Math.pow(1 - p, 3);
            v.vx = a.from.x + (a.to.x - a.from.x) * ease;
            v.vy = a.from.y + (a.to.y - a.from.y) * ease;
          } else if (a.kind === 'lunge') {
            const bump = Math.sin(p * Math.PI);
            v.lungeX = (a.to.x - a.from.x) * 0.36 * bump;
            v.lungeY = (a.to.y - a.from.y) * 0.36 * bump;
          } else if (a.kind === 'hit') {
            v.hitFlash = 1 - p;
          }
        }

        if (p >= 1) this.activeAnims.splice(i, 1);
      }

      // Projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        this.projectiles[i].t += dt;
        if (this.projectiles[i].t >= this.projectiles[i].dur) this.projectiles.splice(i, 1);
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.t += dt;
        pt.ox += pt.vx * dt;
        pt.oy += pt.vy * dt;
        pt.vy += 150 * dt;
        if (pt.t >= pt.dur) this.particles.splice(i, 1);
      }

      // Floating texts
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        this.floatTexts[i].t += dt;
        if (this.floatTexts[i].t >= this.floatTexts[i].dur) this.floatTexts.splice(i, 1);
      }
    }

    render() {
      const ctx = this.ctx;
      ctx.save();

      // Warm parchment tabletop background
      this.drawTabletopBackdrop(ctx);

      // Apply subtle camera shake on crunch/drown
      if (this.shakeTime > 0) {
        const m = this.shakeMag * (this.shakeTime / 0.24);
        ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
      }

      // Build painter's-order list of tiles (back to front by rx + ry)
      const order = [];
      for (let y = 0; y < this.engine.size; y++) {
        for (let x = 0; x < this.engine.size; x++) {
          const { rx, ry } = this.toViewGrid(x, y);
          order.push({ x, y, rx, ry, depth: rx + ry });
        }
      }
      order.sort((a, b) => a.depth - b.depth || a.rx - b.rx);

      this.tilePolys = [];

      // Draw board drop shadow plinth
      this.drawBoardShadow(ctx);

      // Draw each tile & its standing props / units in painter's order
      for (const item of order) {
        const tile = this.engine.getTile(item.x, item.y);
        this.drawTile(ctx, tile);

        // Tactical highlight overlays on top of tile face
        this.drawTileOverlays(ctx, tile);

        // Tile props (trees, walls, cairns, bone piles)
        if (tile.type === 'forest') this.drawForest(ctx, tile);
        else if (tile.type === 'wall') this.drawWallPillar(ctx, tile);
        else if (tile.type === 'cairn') this.drawCairn(ctx, tile);

        if (tile.bonePile) this.drawBonePile(ctx, tile);

        // Draw any living unit currently centered on this tile
        const unit = this.engine.getUnitAt(tile.x, tile.y);
        if (unit) {
          this.drawUnit(ctx, unit);
        }
      }

      // Draw hovered movement path (dashed ink line)
      this.drawHoveredPath(ctx);

      // Draw projectiles
      this.drawProjectiles(ctx);

      // Draw particles
      this.drawParticles(ctx);

      // Draw floating combat stamps
      this.drawFloatTexts(ctx);

      // Draw deterministic combat forecast banner when hovering an attack target
      this.drawCombatForecast(ctx);

      ctx.restore();
    }

    drawTabletopBackdrop(ctx) {
      // Warm sunlit linen paper base
      const grad = ctx.createRadialGradient(
        this.width * 0.5, this.height * 0.45, 60,
        this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.72
      );
      grad.addColorStop(0, '#F3EBDA');
      grad.addColorStop(0.65, '#EAE0C9');
      grad.addColorStop(1, '#DDD0B4');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle cartographic rhumb lines radiating from corners (inked compass engraving)
      ctx.save();
      ctx.strokeStyle = 'rgba(35, 26, 19, 0.055)';
      ctx.lineWidth = 1;
      const cx = this.width * 0.5 + this.panX * 0.25;
      const cy = this.height * 0.52 + this.panY * 0.25;
      for (let i = 0; i < 16; i++) {
        const ang = (i * Math.PI) / 8;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * 900, cy + Math.sin(ang) * 900);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 310 * this.baseScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 322 * this.baseScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawBoardShadow(ctx) {
      const n = this.engine.size - 1;
      const pTop = this.gridToScreen(0, 0, 0);
      const pRight = this.gridToScreen(n, 0, 0);
      const pBot = this.gridToScreen(n, n, 0);
      const pLeft = this.gridToScreen(0, n, 0);
      const s = pTop.s;
      const drop = (BASE_THICK + 14) * s;

      // Sort 4 corners by angle around center to form exact outer diamond regardless of rotation
      const corners = [pTop, pRight, pBot, pLeft];
      const avgX = corners.reduce((a, c) => a + c.sx, 0) / 4;
      const avgY = corners.reduce((a, c) => a + c.sy, 0) / 4;
      corners.sort((a, b) => Math.atan2(a.sy - avgY, a.sx - avgX) - Math.atan2(b.sy - avgY, b.sx - avgX));

      ctx.save();
      ctx.fillStyle = 'rgba(35, 26, 19, 0.14)';
      ctx.beginPath();
      corners.forEach((c, idx) => {
        const ox = c.sx + (c.sx - avgX) * 0.12 + 8 * s;
        const oy = c.sy + (c.sy - avgY) * 0.12 + drop;
        if (idx === 0) ctx.moveTo(ox, oy);
        else ctx.lineTo(ox, oy);
      });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawTile(ctx, tile) {
      const { sx, sy, s } = this.gridToScreen(tile.x, tile.y, tile.elev);
      const hw = TILE_W * 0.5 * s;
      const hh = TILE_H * 0.5 * s;
      const slabH = (tile.elev * ELEV_PX + BASE_THICK) * s;

      // Top diamond vertices: Top, Right, Bottom, Left
      const top   = [sx,      sy - hh];
      const right = [sx + hw, sy];
      const bot   = [sx,      sy + hh];
      const left  = [sx - hw, sy];

      // Store polygon for accurate pointer hit-testing
      this.tilePolys.push({ x: tile.x, y: tile.y, poly: [top, right, bot, left] });

      // Color palette per terrain (checkerboard subtle variation for readability)
      const alt = (tile.x + tile.y) % 2 === 0;
      let topColor = alt ? '#A8B67A' : '#9EAC70';
      let leftSide = '#8B7356';
      let rightSide = '#6E5840';
      let lipColor = '#798A52';

      if (tile.type === 'road') {
        topColor = alt ? '#D9CCB0' : '#CFC1A2';
        lipColor = '#B0A081';
      } else if (tile.type === 'forest') {
        topColor = alt ? '#7E9660' : '#738C56';
        lipColor = '#566C3E';
      } else if (tile.type === 'hill') {
        topColor = alt ? '#C8BB99' : '#BEB08D';
        leftSide = '#9D8E75';
        rightSide = '#7E705A';
        lipColor = '#A79977';
      } else if (tile.type === 'ridge') {
        topColor = alt ? '#BEB5A2' : '#B3AA96';
        leftSide = '#8D8475';
        rightSide = '#6D6559';
        lipColor = '#938A78';
      } else if (tile.type === 'wall') {
        topColor = '#B5AB99';
        leftSide = '#8B8273';
        rightSide = '#6C6458';
        lipColor = '#938A78';
      } else if (tile.type === 'water') {
        topColor = alt ? '#5D8790' : '#567F88';
        leftSide = '#466972';
        rightSide = '#36535B';
        lipColor = '#4B727B';
      } else if (tile.type === 'ford') {
        topColor = '#73989D';
        leftSide = '#5B7A80';
        rightSide = '#466166';
        lipColor = '#5E8085';
      } else if (tile.type === 'cairn') {
        topColor = tile.elev >= 2 ? '#CFC2A1' : '#B9B58C';
        leftSide = '#96866B';
        rightSide = '#786952';
        lipColor = '#9A8F6B';
      }

      // 1. Left cutaway face (sunlit soil/stone strata)
      ctx.beginPath();
      ctx.moveTo(left[0], left[1]);
      ctx.lineTo(bot[0], bot[1]);
      ctx.lineTo(bot[0], bot[1] + slabH);
      ctx.lineTo(left[0], left[1] + slabH);
      ctx.closePath();
      ctx.fillStyle = leftSide;
      ctx.fill();

      // Grass/turf lip along top of left face
      const lipH = Math.min(slabH, 5 * s);
      ctx.beginPath();
      ctx.moveTo(left[0], left[1]);
      ctx.lineTo(bot[0], bot[1]);
      ctx.lineTo(bot[0], bot[1] + lipH);
      ctx.lineTo(left[0], left[1] + lipH);
      ctx.closePath();
      ctx.fillStyle = lipColor;
      ctx.fill();

      // 2. Right cutaway face (shaded + woodcut cross-hatching!)
      ctx.beginPath();
      ctx.moveTo(bot[0], bot[1]);
      ctx.lineTo(right[0], right[1]);
      ctx.lineTo(right[0], right[1] + slabH);
      ctx.lineTo(bot[0], bot[1] + slabH);
      ctx.closePath();
      ctx.fillStyle = rightSide;
      ctx.fill();

      // Woodcut hatching lines on shaded right face
      if (tile.elev >= 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(35, 26, 19, 0.22)';
        ctx.lineWidth = 1;
        const hatchSteps = Math.max(3, Math.floor(slabH / (6 * s)));
        for (let i = 1; i < hatchSteps; i++) {
          const fy = (i / hatchSteps) * slabH;
          ctx.beginPath();
          ctx.moveTo(bot[0] + 3 * s, bot[1] + fy);
          ctx.lineTo(right[0] - 3 * s, right[1] + fy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Top diamond face
      ctx.beginPath();
      ctx.moveTo(top[0], top[1]);
      ctx.lineTo(right[0], right[1]);
      ctx.lineTo(bot[0], bot[1]);
      ctx.lineTo(left[0], left[1]);
      ctx.closePath();
      ctx.fillStyle = topColor;
      ctx.fill();

      // Crisp walnut-ink tile outline
      ctx.strokeStyle = 'rgba(35, 26, 19, 0.42)';
      ctx.lineWidth = Math.max(1, 1.15 * s);
      ctx.stroke();

      // Subtle inner highlight bevel on elevated tiles
      if (tile.elev >= 2) {
        ctx.beginPath();
        ctx.moveTo(left[0] + 3 * s, left[1]);
        ctx.lineTo(top[0], top[1] + 2 * s);
        ctx.lineTo(right[0] - 3 * s, right[1]);
        ctx.strokeStyle = 'rgba(255, 248, 232, 0.35)';
        ctx.lineWidth = 1.2 * s;
        ctx.stroke();
      }

      // Terrain micro-details
      this.drawTerrainDetails(ctx, tile, sx, sy, s);
    }

    drawTerrainDetails(ctx, tile, sx, sy, s) {
      ctx.save();
      if (tile.type === 'water') {
        const wave = Math.sin(this.time * 2.1 + tile.x * 1.3 + tile.y * 0.9) * 3 * s;
        ctx.strokeStyle = 'rgba(235, 245, 246, 0.45)';
        ctx.lineWidth = 1.2 * s;
        ctx.beginPath();
        ctx.moveTo(sx - 14 * s + wave, sy - 3 * s);
        ctx.quadraticCurveTo(sx - 4 * s + wave, sy - 7 * s, sx + 6 * s + wave, sy - 3 * s);
        ctx.moveTo(sx - 6 * s - wave, sy + 5 * s);
        ctx.quadraticCurveTo(sx + 4 * s - wave, sy + 2 * s, sx + 14 * s - wave, sy + 5 * s);
        ctx.stroke();
      } else if (tile.type === 'ford') {
        // Stepping flagstones across the shallow ford
        ctx.fillStyle = '#CFC3A6';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1 * s;
        const stones = [[-12, -2, 8, 4], [2, -5, 9, 4.5], [10, 3, 7, 3.5], [-4, 6, 8, 4]];
        for (const [ox, oy, rx, ry] of stones) {
          ctx.beginPath();
          ctx.ellipse(sx + ox * s, sy + oy * s, rx * s, ry * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (tile.type === 'road') {
        ctx.strokeStyle = 'rgba(35, 26, 19, 0.16)';
        ctx.lineWidth = 1 * s;
        ctx.beginPath();
        ctx.moveTo(sx - 10 * s, sy - 4 * s);
        ctx.lineTo(sx + 4 * s, sy + 2 * s);
        ctx.moveTo(sx + 2 * s, sy - 6 * s);
        ctx.lineTo(sx + 12 * s, sy - 1 * s);
        ctx.moveTo(sx - 14 * s, sy + 3 * s);
        ctx.lineTo(sx - 4 * s, sy + 8 * s);
        ctx.stroke();
      } else if (tile.type === 'meadow' && ((tile.x * 7 + tile.y * 13) % 3 === 0)) {
        // Hand-inked grass tuft
        ctx.strokeStyle = 'rgba(46, 70, 34, 0.45)';
        ctx.lineWidth = 1.1 * s;
        const gx = sx + ((tile.x % 2) ? 8 : -9) * s;
        const gy = sy + 2 * s;
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx - 3 * s, gy - 5 * s);
        ctx.moveTo(gx, gy); ctx.lineTo(gx + 0.5 * s, gy - 6 * s);
        ctx.moveTo(gx, gy); ctx.lineTo(gx + 3.5 * s, gy - 4.5 * s);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawTileOverlays(ctx, tile) {
      const { sx, sy, s } = this.gridToScreen(tile.x, tile.y, tile.elev);
      const hw = TILE_W * 0.5 * s;
      const hh = TILE_H * 0.5 * s;
      const key = `${tile.x},${tile.y}`;

      const isReach = this.reachable.has(key);
      const isAtk = this.attackTargets.some(u => u.x === tile.x && u.y === tile.y);
      const isRaise = this.raiseTargets.some(t => t.x === tile.x && t.y === tile.y);
      const isHover = this.hoverTile && this.hoverTile.x === tile.x && this.hoverTile.y === tile.y;
      const selUnit = this.selectedUnitId ? this.engine.getUnitById(this.selectedUnitId) : null;
      const isSelTile = selUnit && selUnit.x === tile.x && selUnit.y === tile.y;

      const traceDiamond = (inset = 0) => {
        ctx.beginPath();
        ctx.moveTo(sx, sy - hh + inset);
        ctx.lineTo(sx + hw - inset * 1.8, sy);
        ctx.lineTo(sx, sy + hh - inset);
        ctx.lineTo(sx - hw + inset * 1.8, sy);
        ctx.closePath();
      };

      if (isReach) {
        traceDiamond(2 * s);
        ctx.fillStyle = isHover ? 'rgba(46, 90, 68, 0.34)' : 'rgba(46, 90, 68, 0.20)';
        ctx.fill();
        ctx.strokeStyle = '#2E5A44';
        ctx.lineWidth = (isHover ? 2.4 : 1.5) * s;
        ctx.stroke();
      }

      if (isAtk) {
        traceDiamond(2 * s);
        ctx.fillStyle = isHover ? 'rgba(180, 62, 39, 0.42)' : 'rgba(180, 62, 39, 0.24)';
        ctx.fill();
        ctx.strokeStyle = '#B43E27';
        ctx.lineWidth = (isHover ? 2.6 : 1.8) * s;
        ctx.stroke();
      }

      if (isRaise) {
        traceDiamond(2 * s);
        ctx.fillStyle = isHover ? 'rgba(105, 163, 144, 0.45)' : 'rgba(105, 163, 144, 0.26)';
        ctx.fill();
        ctx.strokeStyle = '#2E5A44';
        ctx.lineWidth = 2 * s;
        ctx.stroke();
      }

      if (isSelTile) {
        traceDiamond(1.5 * s);
        ctx.strokeStyle = '#C89234';
        ctx.lineWidth = 2.6 * s;
        ctx.stroke();
      } else if (isHover && !isReach && !isAtk && !isRaise) {
        traceDiamond(1.5 * s);
        ctx.strokeStyle = 'rgba(35, 26, 19, 0.65)';
        ctx.lineWidth = 1.8 * s;
        ctx.stroke();
      }
    }

    drawForest(ctx, tile) {
      const { sx, sy, s } = this.gridToScreen(tile.x, tile.y, tile.elev);
      // If a unit stands in this forest, part the trees slightly to the back edges so unit stays super readable
      const hasUnit = Boolean(this.engine.getUnitAt(tile.x, tile.y));
      const trees = hasUnit
        ? [[-18, -6, 0.85], [16, -7, 0.8]]
        : [[-13, -7, 0.95], [12, -4, 0.9], [-2, 3, 1.05]];

      for (const [ox, oy, sc] of trees) {
        const tx = sx + ox * s;
        const ty = sy + oy * s;
        const ts = s * sc;

        // Cast shadow
        ctx.fillStyle = 'rgba(35, 26, 19, 0.18)';
        ctx.beginPath();
        ctx.ellipse(tx + 4 * ts, ty + 2 * ts, 10 * ts, 4.5 * ts, 0, 0, Math.PI * 2);
        ctx.fill();

        // Trunk
        ctx.fillStyle = '#5C4330';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2 * ts;
        ctx.fillRect(tx - 2.5 * ts, ty - 9 * ts, 5 * ts, 10 * ts);
        ctx.strokeRect(tx - 2.5 * ts, ty - 9 * ts, 5 * ts, 10 * ts);

        // Two-tiered hand-inked pine canopy
        const tiers = [
          { y: -8, w: 12, h: 14, col: '#3B6141' },
          { y: -16, w: 9.5, h: 13, col: '#4C7650' }
        ];
        for (const tr of tiers) {
          ctx.beginPath();
          ctx.moveTo(tx, ty + (tr.y - tr.h) * ts);
          ctx.lineTo(tx + tr.w * ts, ty + tr.y * ts);
          ctx.lineTo(tx - tr.w * ts, ty + tr.y * ts);
          ctx.closePath();
          ctx.fillStyle = tr.col;
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.3 * ts;
          ctx.stroke();
        }
      }
    }

    drawWallPillar(ctx, tile) {
      const { sx, sy, s } = this.gridToScreen(tile.x, tile.y, tile.elev);
      const w = 16 * s;
      const h = 28 * s;

      // Shadow
      ctx.fillStyle = 'rgba(35, 26, 19, 0.22)';
      ctx.beginPath();
      ctx.ellipse(sx + 6 * s, sy + 2 * s, 18 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Isometric stone block pillar
      // Left face
      ctx.beginPath();
      ctx.moveTo(sx - w, sy - 2 * s);
      ctx.lineTo(sx, sy + 6 * s);
      ctx.lineTo(sx, sy + 6 * s - h);
      ctx.lineTo(sx - w, sy - 2 * s - h);
      ctx.closePath();
      ctx.fillStyle = '#C4BAA5';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();

      // Right face
      ctx.beginPath();
      ctx.moveTo(sx, sy + 6 * s);
      ctx.lineTo(sx + w, sy - 2 * s);
      ctx.lineTo(sx + w, sy - 2 * s - h);
      ctx.lineTo(sx, sy + 6 * s - h);
      ctx.closePath();
      ctx.fillStyle = '#9D937E';
      ctx.fill();
      ctx.stroke();

      // Top broken cap
      ctx.beginPath();
      ctx.moveTo(sx, sy - 10 * s - h);
      ctx.lineTo(sx + w, sy - 2 * s - h);
      ctx.lineTo(sx, sy + 6 * s - h);
      ctx.lineTo(sx - w, sy - 2 * s - h);
      ctx.closePath();
      ctx.fillStyle = '#D7CEBB';
      ctx.fill();
      ctx.stroke();

      // Masonry crack line
      ctx.beginPath();
      ctx.moveTo(sx - w, sy - 2 * s - h * 0.45);
      ctx.lineTo(sx, sy + 6 * s - h * 0.45);
      ctx.lineTo(sx + w, sy - 2 * s - h * 0.45);
      ctx.strokeStyle = 'rgba(35, 26, 19, 0.45)';
      ctx.lineWidth = 1 * s;
      ctx.stroke();
    }

    drawCairn(ctx, tile) {
      const { sx, sy, s } = this.gridToScreen(tile.x, tile.y, tile.elev);
      const hasUnit = Boolean(this.engine.getUnitAt(tile.x, tile.y));
      const ox = hasUnit ? -18 * s : 0;
      const oy = hasUnit ? -8 * s : 0;
      const cx = sx + ox;
      const cy = sy + oy;

      // Owner faction color
      let bannerCol = '#EFE6D2';
      if (tile.cairnOwner === 0) bannerCol = CC.FACTIONS[this.engine.factions[0]].color;
      else if (tile.cairnOwner === 1) bannerCol = CC.FACTIONS[this.engine.factions[1]].color;

      // Carved stone ring around cairn tile
      ctx.save();
      ctx.strokeStyle = tile.cairnOwner === -1 ? 'rgba(35, 26, 19, 0.35)' : bannerCol;
      ctx.lineWidth = 2 * s;
      ctx.setLineDash([4 * s, 3 * s]);
      ctx.beginPath();
      ctx.ellipse(sx, sy, 23 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Stacked river-stones (3 balanced stones)
      const stones = [
        { y: 0, rx: 10, ry: 5, col: '#A89E8B' },
        { y: -6, rx: 7.5, ry: 4, col: '#BEB5A2' },
        { y: -11, rx: 5, ry: 3, col: '#D2C9B6' }
      ];
      for (const st of stones) {
        ctx.beginPath();
        ctx.ellipse(cx, cy + st.y * s, st.rx * s, st.ry * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = st.col;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2 * s;
        ctx.stroke();
      }

      // Banner staff & fluttering cloth pennant
      const flutter = Math.sin(this.time * 4.2 + tile.x + tile.y) * 2.5 * s;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 12 * s);
      ctx.lineTo(cx, cy - 34 * s);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy - 33 * s);
      ctx.lineTo(cx + 16 * s, cy - 29 * s + flutter);
      ctx.lineTo(cx + 12 * s, cy - 24 * s + flutter * 0.6);
      ctx.lineTo(cx, cy - 22 * s);
      ctx.closePath();
      ctx.fillStyle = bannerCol;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();
    }

    drawBonePile(ctx, tile) {
      const { sx, sy, s } = this.gridToScreen(tile.x, tile.y, tile.elev);
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.fillStyle = '#E9E2D0';
      ctx.lineWidth = 1.2 * s;

      // Crossed bones
      ctx.beginPath();
      ctx.moveTo(sx - 10 * s, sy - 2 * s);
      ctx.lineTo(sx + 10 * s, sy + 4 * s);
      ctx.moveTo(sx + 9 * s, sy - 3 * s);
      ctx.lineTo(sx - 9 * s, sy + 5 * s);
      ctx.lineWidth = 3.2 * s;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 1.8 * s;
      ctx.strokeStyle = '#EFE9D8';
      ctx.stroke();

      // Tiny skull
      ctx.beginPath();
      ctx.arc(sx, sy - 3 * s, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1 * s;
      ctx.stroke();
      ctx.restore();
    }

    drawUnit(ctx, unit) {
      const v = this.unitVisuals.get(unit.id) || { vx: unit.x, vy: unit.y, vz: 0, lungeX: 0, lungeY: 0, hitFlash: 0 };
      const drawGx = v.vx + v.lungeX;
      const drawGy = v.vy + v.lungeY;
      const tile = this.engine.getTile(Math.round(v.vx), Math.round(v.vy)) || this.engine.getTile(unit.x, unit.y);
      const elev = tile ? tile.elev : 1;

      const { sx, sy, s } = this.gridToScreen(drawGx, drawGy, elev);
      const fac = CC.FACTIONS[unit.faction];
      const def = this.engine.getDef(unit);
      const isSelected = this.selectedUnitId === unit.id;
      const isMyTurn = unit.team === this.engine.currentTeam;
      const isReady = isMyTurn && !unit.activated && this.engine.ordersLeft > 0;
      const bob = Math.sin(this.time * 3.1 + unit.id * 1.7) * 1.3 * s;
      const yBase = sy - v.vz * s;

      ctx.save();

      // 1. Cast shadow
      ctx.fillStyle = 'rgba(35, 26, 19, 0.28)';
      ctx.beginPath();
      ctx.ellipse(sx + 2 * s, sy + 2 * s, 16 * s, 7.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Carved wooden tabletop piece plinth (shows team affiliation clearly!)
      const rimColor = unit.team === 0 ? '#F3EBDA' : '#2C241E';
      ctx.beginPath();
      ctx.ellipse(sx, yBase + 1 * s, 16 * s, 7.5 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = fac.color;
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#D9A436' : INK;
      ctx.lineWidth = (isSelected ? 2.6 : 1.6) * s;
      ctx.stroke();

      // Inner team ring on base (Ivory ring = Player 1, Dark Walnut = Player 2)
      ctx.beginPath();
      ctx.ellipse(sx, yBase - 0.5 * s, 12.5 * s, 5.5 * s, 0, 0, Math.PI * 2);
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.5 * s;
      ctx.stroke();

      // Subtle ready pulse ring on active side's ready units
      if (isReady && !unit.activated && !this.engine.winner) {
        const pulse = 0.45 + Math.sin(this.time * 4 + unit.id) * 0.25;
        ctx.beginPath();
        ctx.ellipse(sx, yBase + 1 * s, 18.5 * s, 9 * s, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(217, 164, 54, ${pulse})`;
        ctx.lineWidth = 1.4 * s;
        ctx.stroke();
      }

      // Dim slightly if already activated this turn
      if (unit.activated && isMyTurn) {
        ctx.globalAlpha = 0.72;
      }

      // 3. Draw bespoke hand-inked fantasy figure!
      ctx.save();
      ctx.translate(sx, yBase - 2 * s + bob);
      if (v.hitFlash > 0) {
        ctx.translate((Math.random() - 0.5) * 4 * s, 0);
      }
      this.drawFantasyFigure(ctx, unit, def, fac, s, v.hitFlash > 0.2);
      ctx.restore();

      ctx.globalAlpha = 1;

      // 4. Compact overhead HP notches + Sovereign Crown + Armor Pip
      this.drawUnitBadge(ctx, unit, def, sx, yBase - 42 * s, s);

      ctx.restore();
    }

    drawFantasyFigure(ctx, unit, def, fac, s, flash) {
      const col = flash ? '#F8F2E4' : fac.color;
      const light = flash ? '#FFFFFF' : fac.colorLight;
      const accent = flash ? '#FFFFFF' : fac.colorAccent;
      const f = unit.faction;

      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5 * s;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (f === 'dwarves') {
        // Stout armored body & cape
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(-10 * s, -22 * s, 20 * s, 18 * s, 5 * s);
        ctx.fill();
        ctx.stroke();

        // Braided beard
        ctx.fillStyle = def.isSovereign ? '#D9C7A6' : '#8C4E27';
        ctx.beginPath();
        ctx.moveTo(-6 * s, -20 * s);
        ctx.lineTo(6 * s, -20 * s);
        ctx.lineTo(3 * s, -8 * s);
        ctx.lineTo(-3 * s, -8 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Iron helm
        ctx.fillStyle = '#9EA3A6';
        ctx.beginPath();
        ctx.arc(0, -24 * s, 7.5 * s, Math.PI, 0);
        ctx.lineTo(8 * s, -20 * s);
        ctx.lineTo(-8 * s, -20 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Weapon/shield by role
        if (def.sprite === 'dwarf_shield' || def.isSovereign) {
          // Round bossed shield
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(-11 * s, -13 * s, 7 * s, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(-11 * s, -13 * s, 2.5 * s, 0, Math.PI * 2);
          ctx.fill();
        }
        if (def.sprite === 'dwarf_arbalest') {
          ctx.strokeStyle = '#5C3A21';
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.moveTo(6 * s, -14 * s);
          ctx.lineTo(17 * s, -16 * s);
          ctx.moveTo(13 * s, -22 * s);
          ctx.lineTo(15 * s, -10 * s);
          ctx.stroke();
        } else if (def.sprite === 'dwarf_sapper') {
          // Powder keg
          ctx.fillStyle = '#6E472B';
          ctx.beginPath();
          ctx.roundRect(7 * s, -18 * s, 9 * s, 11 * s, 3 * s);
          ctx.fill();
          ctx.stroke();
        } else {
          // Heavy warhammer
          ctx.strokeStyle = '#5C3A21';
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.moveTo(10 * s, -4 * s);
          ctx.lineTo(12 * s, -26 * s);
          ctx.stroke();
          ctx.fillStyle = '#8F9699';
          ctx.fillRect(7 * s, -30 * s, 10 * s, 6 * s);
          ctx.strokeRect(7 * s, -30 * s, 10 * s, 6 * s);
        }

        if (def.isSovereign) {
          // Brass horned crest
          ctx.strokeStyle = '#D9A436';
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.moveTo(-7 * s, -26 * s); ctx.quadraticCurveTo(-13 * s, -31 * s, -9 * s, -36 * s);
          ctx.moveTo(7 * s, -26 * s);  ctx.quadraticCurveTo(13 * s, -31 * s, 9 * s, -36 * s);
          ctx.stroke();
        }
      } else if (f === 'elves') {
        // Tall slender cloak
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-9 * s, -3 * s);
        ctx.lineTo(-6 * s, -26 * s);
        ctx.lineTo(6 * s, -26 * s);
        ctx.lineTo(9 * s, -3 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner sash
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(-3 * s, -25 * s);
        ctx.lineTo(3 * s, -25 * s);
        ctx.lineTo(5 * s, -4 * s);
        ctx.lineTo(-5 * s, -4 * s);
        ctx.closePath();
        ctx.fill();

        // Head & hooded brow
        ctx.fillStyle = '#EFE0C9';
        ctx.beginPath();
        ctx.arc(0, -29 * s, 6 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(0, -30 * s, 6.5 * s, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (def.sprite === 'elf_archer') {
          // Tall curved yew longbow
          ctx.strokeStyle = '#7A4F2A';
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.arc(9 * s, -18 * s, 13 * s, -Math.PI * 0.42, Math.PI * 0.42);
          ctx.stroke();
          ctx.strokeStyle = '#EFE6D2';
          ctx.lineWidth = 1 * s;
          ctx.beginPath();
          ctx.moveTo(12 * s, -30 * s);
          ctx.lineTo(12 * s, -6 * s);
          ctx.stroke();
        } else if (def.sprite === 'elf_warden') {
          // Living vine-staff
          ctx.strokeStyle = '#4B3A26';
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.moveTo(10 * s, -3 * s);
          ctx.lineTo(11 * s, -33 * s);
          ctx.stroke();
          ctx.fillStyle = '#6A9A58';
          ctx.beginPath();
          ctx.arc(11 * s, -33 * s, 4 * s, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // Curved leaf-blade
          ctx.strokeStyle = '#D8DDE0';
          ctx.lineWidth = 2.4 * s;
          ctx.beginPath();
          ctx.moveTo(9 * s, -11 * s);
          ctx.quadraticCurveTo(16 * s, -22 * s, 11 * s, -33 * s);
          ctx.stroke();
        }

        if (def.isSovereign) {
          // Gilded Stag Antler Crown
          ctx.strokeStyle = '#D9A436';
          ctx.lineWidth = 1.9 * s;
          ctx.beginPath();
          ctx.moveTo(-4 * s, -34 * s); ctx.lineTo(-10 * s, -42 * s);
          ctx.moveTo(-7 * s, -38 * s); ctx.lineTo(-4 * s, -42 * s);
          ctx.moveTo(4 * s, -34 * s);  ctx.lineTo(10 * s, -42 * s);
          ctx.moveTo(7 * s, -38 * s);  ctx.lineTo(4 * s, -42 * s);
          ctx.stroke();
        }
      } else if (f === 'men') {
        // Surcoat & shoulders
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(-8.5 * s, -25 * s, 17 * s, 21 * s, 4 * s);
        ctx.fill();
        ctx.stroke();

        // Vermilion sash
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(-8 * s, -23 * s);
        ctx.lineTo(8 * s, -10 * s);
        ctx.lineTo(8 * s, -6 * s);
        ctx.lineTo(-8 * s, -19 * s);
        ctx.closePath();
        ctx.fill();

        // Kettle / Knight helm
        ctx.fillStyle = '#AEB5B8';
        ctx.beginPath();
        ctx.arc(0, -28 * s, 6.5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Helm brim
        ctx.beginPath();
        ctx.moveTo(-9 * s, -27 * s);
        ctx.lineTo(9 * s, -27 * s);
        ctx.stroke();

        if (def.sprite === 'men_lancer') {
          // Tall lance with fluttering vermilion pennon
          ctx.strokeStyle = '#6B4828';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.moveTo(10 * s, -3 * s);
          ctx.lineTo(12 * s, -39 * s);
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.moveTo(12 * s, -37 * s);
          ctx.lineTo(22 * s, -33 * s);
          ctx.lineTo(12 * s, -29 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (def.sprite === 'men_halberd') {
          ctx.strokeStyle = '#6B4828';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.moveTo(10 * s, -3 * s);
          ctx.lineTo(10 * s, -36 * s);
          ctx.stroke();
          ctx.fillStyle = '#CFD5D8';
          ctx.beginPath();
          ctx.moveTo(10 * s, -36 * s);
          ctx.lineTo(17 * s, -30 * s);
          ctx.lineTo(10 * s, -25 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (def.sprite === 'men_crossbow') {
          ctx.strokeStyle = '#6B4828';
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.moveTo(6 * s, -16 * s); ctx.lineTo(17 * s, -18 * s);
          ctx.moveTo(13 * s, -23 * s); ctx.lineTo(14 * s, -12 * s);
          ctx.stroke();
        } else {
          // High Marshal kite shield & crown
          ctx.fillStyle = '#F3EBDA';
          ctx.beginPath();
          ctx.moveTo(-14 * s, -22 * s);
          ctx.lineTo(-5 * s, -22 * s);
          ctx.lineTo(-6 * s, -11 * s);
          ctx.lineTo(-9.5 * s, -6 * s);
          ctx.lineTo(-13 * s, -11 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Gold crown
          ctx.fillStyle = '#D9A436';
          ctx.beginPath();
          ctx.moveTo(-6 * s, -33 * s);
          ctx.lineTo(-4 * s, -39 * s);
          ctx.lineTo(0, -35 * s);
          ctx.lineTo(4 * s, -39 * s);
          ctx.lineTo(6 * s, -33 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (f === 'orcs') {
        // Broad hunched torso
        ctx.fillStyle = flash ? '#FFFFFF' : '#6F7D4C'; // Olive orc skin
        ctx.beginPath();
        ctx.roundRect(-11 * s, -26 * s, 22 * s, 21 * s, 6 * s);
        ctx.fill();
        ctx.stroke();

        // Red Tusk harness & spiked shoulder
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(-10 * s, -18 * s, 20 * s, 12 * s, 3 * s);
        ctx.fill();
        ctx.stroke();

        // Head & tusks
        ctx.fillStyle = flash ? '#FFFFFF' : '#7C8A56';
        ctx.beginPath();
        ctx.arc(0, -28 * s, 7 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Ivory tusks
        ctx.fillStyle = '#F2EAD8';
        ctx.beginPath();
        ctx.moveTo(-5 * s, -25 * s); ctx.lineTo(-7 * s, -30 * s); ctx.lineTo(-2 * s, -26 * s);
        ctx.moveTo(5 * s, -25 * s);  ctx.lineTo(7 * s, -30 * s);  ctx.lineTo(2 * s, -26 * s);
        ctx.fill();
        ctx.stroke();

        if (def.sprite === 'orc_boar') {
          // Tusked boar snout peeking out front
          ctx.fillStyle = '#6B5240';
          ctx.beginPath();
          ctx.ellipse(-9 * s, -8 * s, 8 * s, 5.5 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Jagged cleaver or sling
        if (def.sprite === 'orc_slinger') {
          ctx.strokeStyle = '#7A5434';
          ctx.lineWidth = 1.8 * s;
          ctx.beginPath();
          ctx.arc(12 * s, -22 * s, 6 * s, 0, Math.PI * 1.5);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#9EA4A8';
          ctx.beginPath();
          ctx.moveTo(9 * s, -12 * s);
          ctx.lineTo(18 * s, -28 * s);
          ctx.lineTo(12 * s, -32 * s);
          ctx.lineTo(7 * s, -16 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        if (def.isSovereign) {
          // Iron war-crest
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(-7 * s, -34 * s);
          ctx.lineTo(0, -43 * s);
          ctx.lineTo(7 * s, -34 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else {
        // SKELETONS — tattered shroud, articulated ribcage, skull
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-8 * s, -3 * s);
        ctx.lineTo(-6 * s, -24 * s);
        ctx.lineTo(6 * s, -24 * s);
        ctx.lineTo(8 * s, -3 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Ivory ribs
        ctx.strokeStyle = '#EDE6D4';
        ctx.lineWidth = 1.8 * s;
        for (let r = 0; r < 3; r++) {
          const ry = (-20 + r * 4) * s;
          ctx.beginPath();
          ctx.moveTo(-4.5 * s, ry);
          ctx.lineTo(4.5 * s, ry);
          ctx.stroke();
        }

        // Skull
        ctx.fillStyle = '#EFE9D8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4 * s;
        ctx.beginPath();
        ctx.arc(0, -28 * s, 6.2 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Eye sockets
        ctx.fillStyle = def.isSovereign ? accent : INK;
        ctx.beginPath();
        ctx.arc(-2.3 * s, -28 * s, 1.3 * s, 0, Math.PI * 2);
        ctx.arc(2.3 * s, -28 * s, 1.3 * s, 0, Math.PI * 2);
        ctx.fill();

        if (def.isSovereign) {
          // Tall Lich hood & lantern crook
          ctx.strokeStyle = INK;
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.moveTo(-8 * s, -27 * s);
          ctx.lineTo(0, -41 * s);
          ctx.lineTo(8 * s, -27 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = '#4A3C31';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.moveTo(10 * s, -3 * s);
          ctx.lineTo(11 * s, -36 * s);
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(11 * s, -36 * s, 3.8 * s, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (def.sprite === 'skel_reaper') {
          // Curved Scythe
          ctx.strokeStyle = '#5C4330';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.moveTo(9 * s, -3 * s);
          ctx.lineTo(11 * s, -35 * s);
          ctx.stroke();
          ctx.strokeStyle = '#C9CFD2';
          ctx.lineWidth = 2.6 * s;
          ctx.beginPath();
          ctx.moveTo(11 * s, -35 * s);
          ctx.quadraticCurveTo(21 * s, -33 * s, 18 * s, -22 * s);
          ctx.stroke();
        } else if (def.sprite === 'skel_archer') {
          ctx.strokeStyle = '#D9D0BC';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.arc(9 * s, -18 * s, 11 * s, -Math.PI * 0.4, Math.PI * 0.4);
          ctx.stroke();
        } else {
          // Rusty blade
          ctx.strokeStyle = '#9EA4A6';
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.moveTo(9 * s, -10 * s);
          ctx.lineTo(13 * s, -25 * s);
          ctx.stroke();
        }
      }
    }

    drawUnitBadge(ctx, unit, def, sx, by, s) {
      const armor = this.engine.getEffectiveArmor(unit);
      const pipCount = unit.maxHp;
      const pipW = Math.max(3.5, Math.min(5.5, 34 / pipCount)) * s;
      const gap = 1.2 * s;
      const totalW = pipCount * pipW + (pipCount - 1) * gap;
      const startX = sx - totalW * 0.5;
      const barH = 5.5 * s;

      // Backing plate
      ctx.fillStyle = '#231A13';
      ctx.fillRect(startX - 2 * s, by - 2 * s, totalW + 4 * s, barH + 4 * s);

      for (let i = 0; i < pipCount; i++) {
        ctx.fillStyle = i < unit.hp
          ? (unit.team === 0 ? '#5C9468' : '#C8523B')
          : '#473B32';
        ctx.fillRect(startX + i * (pipW + gap), by, pipW, barH);
      }

      // Sovereign crown marker above HP bar
      if (def.isSovereign) {
        ctx.fillStyle = '#D9A436';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.1 * s;
        const cy = by - 5 * s;
        ctx.beginPath();
        ctx.moveTo(sx - 6 * s, cy);
        ctx.lineTo(sx - 7 * s, cy - 6 * s);
        ctx.lineTo(sx - 2.5 * s, cy - 3 * s);
        ctx.lineTo(sx, cy - 7.5 * s);
        ctx.lineTo(sx + 2.5 * s, cy - 3 * s);
        ctx.lineTo(sx + 7 * s, cy - 6 * s);
        ctx.lineTo(sx + 6 * s, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Small armor shield pip to the right of HP bar
      if (armor > 0) {
        const ax = startX + totalW + 7 * s;
        const ay = by + barH * 0.5;
        ctx.fillStyle = '#C9B99B';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.1 * s;
        ctx.beginPath();
        ctx.arc(ax, ay, 4.8 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = `700 ${Math.round(7.5 * s)}px "JetBrains Mono", Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(armor), ax, ay + 0.5);
      }
    }

    drawHoveredPath(ctx) {
      if (!this.hoverTile || !this.selectedUnitId) return;
      const key = `${this.hoverTile.x},${this.hoverTile.y}`;
      const entry = this.reachable.get(key);
      if (!entry || entry.path.length < 2) return;

      ctx.save();
      ctx.strokeStyle = '#2E5A44';
      ctx.lineWidth = 3 * this.baseScale * this.zoom;
      ctx.setLineDash([6, 5]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      entry.path.forEach((pt, idx) => {
        const t = this.engine.getTile(pt.x, pt.y);
        const pos = this.gridToScreen(pt.x, pt.y, t ? t.elev : 1);
        if (idx === 0) ctx.moveTo(pos.sx, pos.sy);
        else ctx.lineTo(pos.sx, pos.sy);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      // Destination ink dot
      const last = entry.path[entry.path.length - 1];
      const lt = this.engine.getTile(last.x, last.y);
      const lp = this.gridToScreen(last.x, last.y, lt ? lt.elev : 1);
      ctx.fillStyle = '#2E5A44';
      ctx.beginPath();
      ctx.arc(lp.sx, lp.sy, 4.5 * lp.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawProjectiles(ctx) {
      for (const pr of this.projectiles) {
        const p = Math.min(1, pr.t / pr.dur);
        const t0 = this.engine.getTile(pr.from.x, pr.from.y);
        const t1 = this.engine.getTile(pr.to.x, pr.to.y);
        const a = this.gridToScreen(pr.from.x, pr.from.y, t0 ? t0.elev : 1);
        const b = this.gridToScreen(pr.to.x, pr.to.y, t1 ? t1.elev : 1);
        const x = a.sx + (b.sx - a.sx) * p;
        const y = a.sy - 20 * a.s + (b.sy - a.sy) * p - Math.sin(p * Math.PI) * 34 * a.s;

        ctx.save();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(x, y, 3.5 * a.s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawParticles(ctx) {
      for (const pt of this.particles) {
        const p = pt.t / pt.dur;
        const pos = this.gridToScreen(pt.gx, pt.gy, pt.elev);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(pos.sx + pt.ox * pos.s, pos.sy - 10 * pos.s + pt.oy * pos.s, pt.size * pos.s * (1 - p * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    drawFloatTexts(ctx) {
      for (const ft of this.floatTexts) {
        const p = ft.t / ft.dur;
        const t = this.engine.getTile(ft.x, ft.y);
        const pos = this.gridToScreen(ft.x, ft.y, t ? t.elev : 1);
        const y = pos.sy - 48 * pos.s - ft.offsetY - p * 34;

        ctx.save();
        ctx.globalAlpha = p < 0.7 ? 1 : Math.max(0, (1 - p) / 0.3);
        ctx.font = `700 ${Math.round(14 * pos.s)}px "Fraunces", Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#F6F0E1';
        ctx.strokeText(ft.text, pos.sx, y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, pos.sx, y);
        ctx.restore();
      }
    }

    drawCombatForecast(ctx) {
      if (!this.hoverTile || !this.selectedUnitId) return;
      const attacker = this.engine.getUnitById(this.selectedUnitId);
      if (!attacker) return;
      const target = this.attackTargets.find(u => u.x === this.hoverTile.x && u.y === this.hoverTile.y);
      if (!target) return;

      const pv = this.engine.previewAttack(attacker, target);
      const tTile = this.engine.getTile(target.x, target.y);
      const pos = this.gridToScreen(target.x, target.y, tTile ? tTile.elev : 1);

      // Draw Shove/Pull directional arrow on the board!
      if (pv.shoveDir && pv.shoveResult !== 'none' && pv.shoveResult !== 'immune') {
        const dx = target.x + pv.shoveDir.dx;
        const dy = target.y + pv.shoveDir.dy;
        const destTile = this.engine.getTile(dx, dy);
        const destPos = this.gridToScreen(dx, dy, destTile ? destTile.elev : tTile.elev);

        ctx.save();
        ctx.strokeStyle = pv.shoveResult === 'drown' ? '#2B4B6F' : '#B43E27';
        ctx.lineWidth = 3 * pos.s;
        ctx.beginPath();
        ctx.moveTo(pos.sx, pos.sy);
        ctx.lineTo(destPos.sx, destPos.sy);
        ctx.stroke();

        // Arrowhead
        const ang = Math.atan2(destPos.sy - pos.sy, destPos.sx - pos.sx);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.moveTo(destPos.sx, destPos.sy);
        ctx.lineTo(destPos.sx - Math.cos(ang - 0.5) * 10 * pos.s, destPos.sy - Math.sin(ang - 0.5) * 10 * pos.s);
        ctx.lineTo(destPos.sx - Math.cos(ang + 0.5) * 10 * pos.s, destPos.sy - Math.sin(ang + 0.5) * 10 * pos.s);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Crisp Woodblock Forecast Plate above target
      const tags = [];
      if (pv.highGroundBonus) tags.push('+1 High');
      if (pv.flankBonus) tags.push('+1 Flank');
      if (pv.chargeBonus) tags.push('+1 Charge');
      if (pv.bannerBonus) tags.push('+1 Banner');
      if (pv.armorMitigation) tags.push(`-${pv.armorMitigation} Armor`);
      if (pv.shoveResult === 'drown') tags.push('DROWN +2');
      else if (pv.shoveResult === 'crunch_wall' || pv.shoveResult === 'crunch_unit') tags.push('CRUNCH +1');
      else if (pv.shoveResult === 'move') tags.push(pv.displaceType === 'pull' ? 'PULL' : 'SHOVE');
      else if (pv.shoveResult === 'immune') tags.push('ROOTED');
      if (pv.splashTargets.length) tags.push(`SPLASH ×${pv.splashTargets.length}`);

      const headline = `${pv.totalTargetDmg} DMG${pv.isLethal ? ' · LETHAL!' : ''}`;
      const subline = tags.length ? tags.join(' · ') : 'Direct Strike';

      ctx.save();
      ctx.font = `700 13px "Fraunces", Georgia, serif`;
      const w1 = ctx.measureText(headline).width;
      ctx.font = `600 10.5px "JetBrains Mono", Consolas, monospace`;
      const w2 = ctx.measureText(subline).width;
      const bw = Math.max(w1, w2) + 22;
      const bh = 40;
      const bx = Math.max(12, Math.min(this.width - bw - 12, pos.sx - bw * 0.5));
      const by = Math.max(58, pos.sy - 88 * pos.s);

      // Hard woodblock offset shadow
      ctx.fillStyle = INK;
      ctx.fillRect(bx + 3, by + 3, bw, bh);

      // Cardstock plate
      ctx.fillStyle = pv.isLethal ? '#B43E27' : '#F6F0E1';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.textAlign = 'center';
      ctx.fillStyle = pv.isLethal ? '#F6F0E1' : '#B43E27';
      ctx.font = `700 13px "Fraunces", Georgia, serif`;
      ctx.fillText(headline, bx + bw * 0.5, by + 16);

      ctx.fillStyle = pv.isLethal ? '#F3DEC9' : '#4E4136';
      ctx.font = `600 10.5px "JetBrains Mono", Consolas, monospace`;
      ctx.fillText(subline, bx + bw * 0.5, by + 31);
      ctx.restore();
    }
  }

  function pointInPoly(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < (xj - xi) * (py - yi) / ((yj - yi) || 0.0001) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  CC.IsoRenderer = IsoRenderer;
})(window.CC);
