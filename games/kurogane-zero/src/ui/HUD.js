import * as THREE from 'three';
import { WEAPON_DEFS, PASSIVE_DEFS, MAX_WEAPON_SLOTS, MAX_PASSIVE_SLOTS, MAX_BASE_TIER } from '../combat/Upgrades.js';
import { WAVES_PER_REALM, getRealmPhase } from '../world/Realms.js';

const COMBO_RANKS = [
  { min: 0, label: 'D', color: '#8b95b3' },
  { min: 6, label: 'C', color: '#38bdf8' },
  { min: 14, label: 'B', color: '#10ffb0' },
  { min: 24, label: 'A', color: '#ffd166' },
  { min: 38, label: 'S', color: '#ff7b00' },
  { min: 55, label: 'SS', color: '#ff2e63' },
  { min: 80, label: 'ZERO', color: '#00f5ff' },
];

export class HUD {
  constructor() {
    this.el = {
      hudRoot: document.getElementById('hud'),
      hpBar: document.getElementById('hp-bar'),
      hpText: document.getElementById('hp-text'),
      shieldBar: document.getElementById('shield-bar'),
      shieldText: document.getElementById('shield-text'),
      odBar: document.getElementById('od-bar'),
      odText: document.getElementById('od-text'),
      odWrap: document.getElementById('od-wrap'),
      xpBar: document.getElementById('xp-bar'),
      lvlText: document.getElementById('lvl-text'),
      dashPips: document.getElementById('dash-pips'),
      waveLabel: document.getElementById('wave-label'),
      remainLabel: document.getElementById('remain-label'),
      biomeLabel: document.getElementById('biome-label'),
      bossBarWrap: document.getElementById('boss-bar-wrap'),
      bossName: document.getElementById('boss-name'),
      bossBar: document.getElementById('boss-bar'),
      scoreVal: document.getElementById('score-val'),
      comboBox: document.getElementById('combo-box'),
      comboRank: document.getElementById('combo-rank'),
      comboCount: document.getElementById('combo-count'),
      comboMove: document.getElementById('combo-move'),
      leftTurretStat: document.getElementById('turret-left-stat'),
      rightTurretStat: document.getElementById('turret-right-stat'),
      modCount: document.getElementById('mod-count'),
      fpsBadge: document.getElementById('fps-badge'),
      resBadge: document.getElementById('res-badge'),
      muteBtn: document.getElementById('btn-mute'),
      loadoutWeapons: document.getElementById('loadout-weapons'),
      loadoutPassives: document.getElementById('loadout-passives'),
      banner: document.getElementById('center-banner'),
      bannerMain: document.getElementById('banner-main'),
      bannerSub: document.getElementById('banner-sub'),
      popupLayer: document.getElementById('popup-layer'),
      radarCanvas: document.getElementById('radar-canvas'),
      titleScreen: document.getElementById('title-screen'),
      upgradeModal: document.getElementById('upgrade-modal'),
      upgradeTitle: document.getElementById('upgrade-title'),
      upgradeCards: document.getElementById('upgrade-cards'),
      upgradeSubtitle: document.getElementById('upgrade-subtitle'),
      modalLoadout: document.getElementById('modal-loadout'),
      pauseOverlay: document.getElementById('pause-overlay'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      goStats: document.getElementById('go-stats'),
      seedDisplay: document.getElementById('seed-display'),
      touchDashBtn: document.getElementById('kuro-btn-dash'),
      touchDashSub: document.getElementById('kuro-dash-sub'),
      touchStormBtn: document.getElementById('kuro-btn-storm'),
      touchStormSub: document.getElementById('kuro-storm-sub'),
    };

    this.radarCtx = this.el.radarCanvas.getContext('2d');
    this.radarCtx.imageSmoothingEnabled = false;

    this.popups = [];
    this.bannerTimer = 0;
    this._projVec = new THREE.Vector3();
    this._lastLoadoutSig = '';
    this._lastDashSig = '';
  }

  setScreen(state) {
    this.el.titleScreen.classList.toggle('hidden', state !== 'title');
    this.el.hudRoot.classList.toggle('hidden', state === 'title');
    this.el.upgradeModal.classList.toggle('hidden', state !== 'upgrade');
    this.el.pauseOverlay.classList.toggle('hidden', state !== 'paused');
    this.el.gameoverOverlay.classList.toggle('hidden', state !== 'gameover');
  }

  setSeedAndRealm(seed, realm) {
    if (this.el.seedDisplay) {
      this.el.seedDisplay.textContent = `REALM ${realm.roman} // ${realm.name} — SEED #${seed}`;
      this.el.seedDisplay.style.color = realm.accentHex;
    }
  }

  setResBadge(label) {
    if (this.el.resBadge) this.el.resBadge.textContent = label;
  }

  setFps(fps) {
    if (this.el.fpsBadge) this.el.fpsBadge.textContent = `${fps} FPS`;
  }

  setMuted(muted) {
    if (this.el.muteBtn) this.el.muteBtn.textContent = muted ? 'SFX: OFF [M]' : 'SFX: ON [M]';
  }

  showBanner(title, subtitle = '', duration = 2.2, accentColor = '#00f5ff') {
    this.el.bannerMain.textContent = title;
    this.el.bannerMain.style.color = accentColor;
    this.el.bannerSub.textContent = subtitle;
    this.el.banner.classList.remove('hidden');
    this.bannerTimer = duration;
  }

  spawnWorldPopup(worldX, worldY, worldZ, text, color = '#00f5ff', big = false) {
    if (this.popups.length > 24) {
      const oldest = this.popups.shift();
      oldest.el.remove();
    }
    const div = document.createElement('div');
    div.className = big ? 'world-popup big' : 'world-popup';
    div.textContent = text;
    div.style.color = color;
    this.el.popupLayer.appendChild(div);

    this.popups.push({
      el: div,
      x: worldX + (Math.random() - 0.5) * 0.5,
      y: worldY,
      z: worldZ + (Math.random() - 0.5) * 0.5,
      life: big ? 0.95 : 0.6,
      maxLife: big ? 0.95 : 0.6,
    });
  }

  showUpgrades(choices, player, titleText, reasonText, onPick) {
    this.el.upgradeTitle.textContent = titleText;
    this.el.upgradeSubtitle.textContent = reasonText;
    this.el.upgradeCards.innerHTML = '';

    choices.forEach((upg, index) => {
      const card = document.createElement('button');
      card.className = upg.isEvo ? 'upgrade-card is-evo' : 'upgrade-card';
      card.style.setProperty('--accent', upg.color);
      card.innerHTML = `
        <div class="upg-top">
          <span>${upg.category}</span>
          <span>[${index + 1}]</span>
        </div>
        <div class="upg-head">
          <span class="upg-icon">${upg.icon || '✦'}</span>
          <div class="upg-name">${upg.name}</div>
        </div>
        <div class="upg-desc">${upg.desc}</div>
        ${upg.synergyBadge ? `<div class="upg-synergy ${upg.synergyActive ? 'active' : ''}">${upg.synergyBadge}</div>` : ''}
        <div class="upg-stack">${upg.tierText || ''}</div>
      `;
      card.addEventListener('click', () => onPick(index));
      this.el.upgradeCards.appendChild(card);
    });

    // Show active build summary below cards so player can plan synergies!
    const chips = [];
    for (const [wid, lv] of Object.entries(player.weapons)) {
      const def = WEAPON_DEFS[wid];
      if (!def) continue;
      const isEvo = player.evolutions.has(wid) || (wid === 'drone_a' && player.evolutions.has('destroyer'));
      const label = isEvo ? `★ ${def.evoName.split(':')[0]}` : `${def.icon} ${def.name.split(' ')[0]} L${lv}`;
      chips.push(`<span class="ml-chip ${isEvo ? 'evo' : ''}" style="--chip-col:${def.color}">${label}</span>`);
    }
    for (const [pid, lv] of Object.entries(player.passives)) {
      const def = PASSIVE_DEFS[pid];
      if (!def) continue;
      chips.push(`<span class="ml-chip" style="--chip-col:${def.color}">${def.icon} ${def.name.split(' ')[0]} L${lv}</span>`);
    }
    this.el.modalLoadout.innerHTML = chips.join('');
  }

  _renderLoadoutBar(player) {
    const sig =
      JSON.stringify(player.weapons) +
      '|' +
      JSON.stringify(player.passives) +
      '|' +
      Array.from(player.evolutions).join(',');
    if (sig === this._lastLoadoutSig) return;
    this._lastLoadoutSig = sig;

    // Weapons Row (6 slots)
    const wEntries = Object.entries(player.weapons);
    let wHtml = '';
    for (let i = 0; i < MAX_WEAPON_SLOTS; i++) {
      if (i < wEntries.length) {
        const [wid, lv] = wEntries[i];
        const def = WEAPON_DEFS[wid];
        const isEvo = player.evolutions.has(wid) || (wid === 'drone_a' && player.evolutions.has('destroyer'));
        let pips = '';
        if (isEvo) {
          pips = '<span class="slot-evo-star">★EVO</span>';
        } else {
          pips = '<div class="slot-pips">';
          for (let p = 0; p < MAX_BASE_TIER; p++) {
            pips += `<span class="slot-pip ${p < lv ? 'on' : ''}"></span>`;
          }
          pips += '</div>';
        }
        wHtml += `<div class="slot-cell filled ${isEvo ? 'evo' : ''}" style="--slot-col:${def.color}" title="${isEvo ? def.evoName : def.name}"><span class="slot-icon">${def.icon}</span>${pips}</div>`;
      } else {
        wHtml += '<div class="slot-cell"></div>';
      }
    }
    this.el.loadoutWeapons.innerHTML = wHtml;

    // Passives Row (6 slots)
    const pEntries = Object.entries(player.passives);
    let pHtml = '';
    for (let i = 0; i < MAX_PASSIVE_SLOTS; i++) {
      if (i < pEntries.length) {
        const [pid, lv] = pEntries[i];
        const def = PASSIVE_DEFS[pid];
        let pips = '<div class="slot-pips">';
        for (let p = 0; p < MAX_BASE_TIER; p++) {
          pips += `<span class="slot-pip ${p < lv ? 'on' : ''}"></span>`;
        }
        pips += '</div>';
        pHtml += `<div class="slot-cell filled" style="--slot-col:${def.color}" title="${def.name}"><span class="slot-icon">${def.icon}</span>${pips}</div>`;
      } else {
        pHtml += '<div class="slot-cell"></div>';
      }
    }
    this.el.loadoutPassives.innerHTML = pHtml;
  }

  showGameOver({ wave, realm, kills, score, level, maxCombo, evoCount }) {
    this.el.goStats.innerHTML = `
      <div><span>REALM REACHED</span><strong>${realm.roman} // ${realm.name}</strong></div>
      <div><span>WAVE REACHED</span><strong>WAVE ${wave}</strong></div>
      <div><span>HOSTILES SLAIN</span><strong>${kills}</strong></div>
      <div><span>EVOLUTIONS UNLOCKED</span><strong>★ ${evoCount}</strong></div>
      <div><span>PEAK COMBO</span><strong>${maxCombo}x</strong></div>
      <div><span>UNIT LEVEL</span><strong>LV.${level}</strong></div>
      <div><span>FINAL SCORE</span><strong>${score.toLocaleString()}</strong></div>
    `;
  }

  update(dt, { player, enemies, world, combat, score, combo, lastMoveName, camera }) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.el.banner.classList.add('hidden');
    }

    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    this.el.hpBar.style.width = `${hpPct}%`;
    this.el.hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    const shPct = player.maxShield > 0 ? Math.max(0, Math.min(100, (player.shield / player.maxShield) * 100)) : 0;
    this.el.shieldBar.style.width = `${shPct}%`;
    this.el.shieldText.textContent = `${Math.floor(player.shield)} / ${player.maxShield}`;

    const odActive = player.isOverdriveActive();
    const odPct = odActive ? (player.overdriveActiveTimer / 7.5) * 100 : player.overdrive;
    this.el.odBar.style.width = `${Math.max(0, Math.min(100, odPct))}%`;
    this.el.odWrap.classList.toggle('ready', player.overdrive >= 100 || odActive);
    this.el.odText.textContent = odActive
      ? `BLADE STORM ${player.overdriveActiveTimer.toFixed(1)}s`
      : player.overdrive >= 100
        ? 'OVERDRIVE READY [SPACE]'
        : `OVERDRIVE ${Math.floor(player.overdrive)}%`;

    if (this.el.touchStormBtn && this.el.touchStormSub) {
      const ready = player.overdrive >= 100 && !odActive;
      this.el.touchStormBtn.classList.toggle('ready', ready);
      this.el.touchStormBtn.classList.toggle('active-state', odActive);
      this.el.touchStormSub.textContent = odActive
        ? `${player.overdriveActiveTimer.toFixed(1)}S`
        : ready
          ? 'READY!'
          : `${Math.floor(player.overdrive)}%`;
    }
    if (this.el.touchDashBtn && this.el.touchDashSub) {
      this.el.touchDashBtn.classList.toggle('empty', player.dashCharges <= 0);
      this.el.touchDashSub.textContent = `${player.dashCharges}/${player.dashMaxCharges}`;
    }

    this.el.xpBar.style.width = `${Math.min(100, (player.xp / player.xpToNext) * 100)}%`;
    this.el.lvlText.textContent = `LV.${player.level}`;

    // Dash pips (only update DOM when count changes!)
    const dashSig = `${player.dashCharges}/${player.dashMaxCharges}`;
    if (dashSig !== this._lastDashSig) {
      this._lastDashSig = dashSig;
      let pipsHtml = '';
      for (let i = 0; i < player.dashMaxCharges; i++) {
        pipsHtml += `<span class="dash-pip ${i < player.dashCharges ? 'filled' : ''}"></span>`;
      }
      this.el.dashPips.innerHTML = pipsHtml;
    }

    // Wave & Realm display with 4-phase progression indicator
    this.el.waveLabel.textContent = `WAVE ${String(enemies.wave).padStart(2, '0')}`;
    this.el.remainLabel.textContent = `${enemies.getRemainingCount()} HOSTILES`;
    const phase = getRealmPhase(enemies.wave);
    this.el.biomeLabel.textContent = `REALM ${world.realm.roman} // ${world.realm.name}  •  PHASE ${phase}/${WAVES_PER_REALM}`;
    this.el.biomeLabel.style.color = world.realm.accentHex;

    if (enemies.activeBoss && enemies.activeBoss.alive) {
      const b = enemies.activeBoss;
      this.el.bossBarWrap.classList.remove('hidden');
      this.el.bossName.textContent = b.name;
      this.el.bossBar.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
    } else {
      this.el.bossBarWrap.classList.add('hidden');
    }

    this.el.scoreVal.textContent = score.toLocaleString();
    if (combo > 1) {
      this.el.comboBox.classList.remove('dim');
      let rank = COMBO_RANKS[0];
      for (const r of COMBO_RANKS) if (combo >= r.min) rank = r;
      this.el.comboRank.textContent = rank.label;
      this.el.comboRank.style.color = rank.color;
      this.el.comboCount.textContent = `${combo} HIT`;
      this.el.comboMove.textContent = lastMoveName || 'PLASMA SLASH';
    } else {
      this.el.comboBox.classList.add('dim');
      this.el.comboRank.textContent = '-';
      this.el.comboRank.style.color = '#64748b';
      this.el.comboCount.textContent = '0 HIT';
      this.el.comboMove.textContent = 'READY';
    }

    const lt = player.turrets[0];
    const rt = player.turrets[1];
    const modeTag = player.turretEvolved ? '★HYPER' : player.turretPiercing ? 'RAIL' : 'PULSE';
    this.el.leftTurretStat.textContent = lt.target ? `L-POD [${modeTag}] LOCK` : `L-POD [${modeTag}] SCAN`;
    this.el.leftTurretStat.classList.toggle('locked', !!lt.target);
    this.el.rightTurretStat.textContent = rt.target ? `R-POD [${modeTag}] LOCK` : `R-POD [${modeTag}] SCAN`;
    this.el.rightTurretStat.classList.toggle('locked', !!rt.target);

    const uniqueEvos = player.evolutions.has('destroyer')
      ? player.evolutions.size - 2
      : player.evolutions.size;
    this.el.modCount.textContent = `★EVO: ${uniqueEvos}`;

    this._renderLoadoutBar(player);

    // 3D-projected floating popups
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.y += dt * 1.85;
      if (p.life <= 0) {
        p.el.remove();
        this.popups.splice(i, 1);
        continue;
      }
      this._projVec.set(p.x, p.y, p.z).project(camera);
      if (this._projVec.z > 1) {
        p.el.style.opacity = '0';
      } else {
        const sx = (this._projVec.x * 0.5 + 0.5) * vw;
        const sy = (-this._projVec.y * 0.5 + 0.5) * vh;
        p.el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0)`;
        p.el.style.opacity = `${Math.min(1, (p.life / p.maxLife) * 1.6)}`;
      }
    }

    this._drawRadar(player, enemies.enemies, world.destructibles, combat.pickups);
  }

  _drawRadar(player, enemyList, crates, pickups) {
    const ctx = this.radarCtx;
    const w = this.el.radarCanvas.width;
    const h = this.el.radarCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = 1.65;

    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(0, 245, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, player.turretRange * scale, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.28)';
    ctx.stroke();

    // Tech Chests (bright pulsing gold squares on radar!)
    ctx.fillStyle = '#ffe600';
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      if (pk.type !== 'chest') continue;
      const rx = cx + (pk.x - player.x) * scale;
      const ry = cy + (pk.z - player.z) * scale;
      if (rx >= 3 && rx <= w - 3 && ry >= 3 && ry <= h - 3) {
        ctx.fillRect(Math.round(rx) - 2, Math.round(ry) - 2, 5, 5);
      }
    }

    // Crates
    ctx.fillStyle = '#ff9e00';
    for (let i = 0; i < crates.length; i++) {
      const c = crates[i];
      if (!c.alive) continue;
      const rx = cx + (c.x - player.x) * scale;
      const ry = cy + (c.z - player.z) * scale;
      if (rx >= 2 && rx <= w - 2 && ry >= 2 && ry <= h - 2) {
        ctx.fillRect(Math.round(rx) - 1, Math.round(ry) - 1, 3, 3);
      }
    }

    // Enemies
    for (let i = 0; i < enemyList.length; i++) {
      const e = enemyList[i];
      if (!e.alive) continue;
      let rx = cx + (e.x - player.x) * scale;
      let ry = cy + (e.z - player.z) * scale;
      const dx = rx - cx;
      const dy = ry - cy;
      const maxR = cx - 4;
      const d = Math.hypot(dx, dy);
      if (d > maxR) {
        rx = cx + (dx / d) * maxR;
        ry = cy + (dy / d) * maxR;
      }

      if (e.isBoss) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(Math.round(rx) - 3, Math.round(ry) - 3, 7, 7);
      } else if (e.type === 'heavy') {
        ctx.fillStyle = '#ff7b00';
        ctx.fillRect(Math.round(rx) - 2, Math.round(ry) - 2, 5, 5);
      } else if (e.type === 'ranged') {
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(Math.round(rx) - 1, Math.round(ry) - 1, 3, 3);
      } else {
        ctx.fillStyle = '#ff2e63';
        ctx.fillRect(Math.round(rx) - 1, Math.round(ry) - 1, 3, 3);
      }
    }

    // Player chevron
    ctx.fillStyle = '#00f5ff';
    ctx.fillRect(cx - 2, cy - 2, 5, 5);
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(player.facingYaw) * 8, cy + Math.cos(player.facingYaw) * 8);
    ctx.stroke();
  }
}
