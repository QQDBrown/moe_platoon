import { EPOCHS, TOTAL_DISTANCE_LY } from '../data/epochs.js';
import { DISTRICTS } from '../data/districts.js';

const VITAL_DEFS = [
  { key: 'hull', label: 'HULL', color: '#C98A5B' },
  { key: 'biosphere', label: 'BIOSPHERE', color: '#78B88A' },
  { key: 'energy', label: 'ENERGY', color: '#E2B466' },
  { key: 'cohesion', label: 'COHESION', color: '#D4A359' },
  { key: 'archive', label: 'ARCHIVE', color: '#78ACC9' },
];

const ETHOS_DEFS = [
  { key: 'memory', left: 'REINVENT', right: 'MEMORY' },
  { key: 'wonder', left: 'ORDER', right: 'WONDER' },
  { key: 'openness', left: 'GUARD', right: 'REACH' },
];

function formatEffectsPreview(effects = {}) {
  const parts = [];
  const map = {
    hull: 'HULL',
    biosphere: 'BIO',
    energy: 'ENR',
    cohesion: 'COH',
    archive: 'ARC',
    distanceLy: 'LY',
    awakePop: 'AWAKE',
  };
  for (const [k, label] of Object.entries(map)) {
    if (effects[k]) {
      const sign = effects[k] > 0 ? '+' : '';
      parts.push(`${sign}${effects[k]} ${label}`);
    }
  }
  return parts.join(' · ');
}

export class HudController {
  constructor(sim, cosmos, sound, actions = {}) {
    this.sim = sim;
    this.cosmos = cosmos;
    this.sound = sound;
    this.actions = actions;

    this.selectedMode = 'contemplative';
    this.viewMode = '3d'; // '3d' | 'sim' | 'split'
    this.toastTimer = null;
    this.epochBannerTimer = null;

    this._cacheElements();
    this._buildStaticMarkup();
    this._bindInteractions();
    this.syncAll();
  }

  _cacheElements() {
    this.app = document.getElementById('app');
    this.hudEpochLabel = document.getElementById('hud-epoch-label');
    this.hudDistance = document.getElementById('hud-distance');
    this.hudYear = document.getElementById('hud-year');
    this.hudGen = document.getElementById('hud-gen');
    this.hudChronicleCount = document.getElementById('hud-chronicle-count');
    this.hudAudioState = document.getElementById('hud-audio-state');
    this.hudPopSummary = document.getElementById('hud-pop-summary');
    this.hudVelocity = document.getElementById('hud-velocity');
    this.hudGridBudget = document.getElementById('hud-grid-budget');

    this.vpEpochSub = document.getElementById('vp-epoch-sub');
    this.vpEpochDesc = document.getElementById('vp-epoch-desc');

    this.vitalsGrid = document.getElementById('vitals-grid');
    this.starRailFill = document.getElementById('star-rail-fill');
    this.starRailShip = document.getElementById('star-rail-ship');
    this.starRailEpochs = document.getElementById('star-rail-epochs');
    this.ethosStrip = document.getElementById('ethos-strip');

    this.sectorTabs = document.getElementById('sector-tabs');
    this.sectorInspector = document.getElementById('sector-inspector');
    this.inspName = document.getElementById('insp-name');
    this.inspSub = document.getElementById('insp-sub');
    this.inspPips = document.getElementById('insp-pips');
    this.inspEffect = document.getElementById('insp-effect');
    this.btnDirective = document.getElementById('btn-directive');
    this.dirLabel = document.getElementById('dir-label');
    this.dirMeta = document.getElementById('dir-meta');

    this.btnPace0 = document.getElementById('btn-pace-0');
    this.btnPace1 = document.getElementById('btn-pace-1');
    this.btnPace3 = document.getElementById('btn-pace-3');
    this.btnPace8 = document.getElementById('btn-pace-8');
    this.btnView3d = document.getElementById('btn-view-3d');
    this.btnViewSim = document.getElementById('btn-view-sim');
    this.btnViewSplit = document.getElementById('btn-view-split');
    this.btnChronicle = document.getElementById('btn-chronicle');
    this.btnAudio = document.getElementById('btn-audio');

    this.whisperToast = document.getElementById('whisper-toast');
    this.epochBanner = document.getElementById('epoch-banner');
    this.ebRoman = document.getElementById('eb-roman');
    this.ebTitle = document.getElementById('eb-title');
    this.ebQuote = document.getElementById('eb-quote');

    this.dispatchSlate = document.getElementById('dispatch-slate');
    this.evTag = document.getElementById('ev-tag');
    this.evStamp = document.getElementById('ev-stamp');
    this.evTitle = document.getElementById('ev-title');
    this.evBody = document.getElementById('ev-body');
    this.evChoices = document.getElementById('ev-choices');

    this.chronicleDrawer = document.getElementById('chronicle-drawer');
    this.chronicleList = document.getElementById('chronicle-list');
    this.btnCloseChronicle = document.getElementById('btn-close-chronicle');

    this.preludeOverlay = document.getElementById('prelude-overlay');
    this.btnEmbark = document.getElementById('btn-embark');

    this.epilogueOverlay = document.getElementById('epilogue-overlay');
    this.epiEpithet = document.getElementById('epi-epithet');
    this.epiTitle = document.getElementById('epi-title');
    this.epiSubtitle = document.getElementById('epi-subtitle');
    this.epiBody = document.getElementById('epi-body');
    this.epiStats = document.getElementById('epi-stats');
    this.btnRestart = document.getElementById('btn-restart');
  }

  _buildStaticMarkup() {
    // 1. Vitals rows
    this.vitalEls = {};
    this.vitalsGrid.innerHTML = '';
    VITAL_DEFS.forEach((v) => {
      const row = document.createElement('div');
      row.className = 'vital-row';
      row.innerHTML = `
        <span class="vital-name">${v.label}</span>
        <div class="vital-track"><div class="vital-fill" style="background:${v.color}; width:80%"></div></div>
        <span class="vital-val">80</span>
        <span class="vital-rate">+0.0</span>
      `;
      this.vitalsGrid.appendChild(row);
      this.vitalEls[v.key] = {
        row,
        fill: row.querySelector('.vital-fill'),
        val: row.querySelector('.vital-val'),
        rate: row.querySelector('.vital-rate'),
        baseColor: v.color,
      };
    });

    // 2. Epoch ticks on 180 LY Star-Rail
    this.epochTickEls = {};
    this.starRailEpochs.innerHTML = '';
    EPOCHS.forEach((ep) => {
      const pct = (ep.startLy / TOTAL_DISTANCE_LY) * 100;
      const el = document.createElement('div');
      el.className = 'epoch-tick';
      el.style.left = `${Math.max(2, Math.min(97, pct))}%`;
      el.title = `Epoch ${ep.roman}: ${ep.name} (${ep.startLy}–${ep.endLy} LY)`;
      el.innerHTML = `<span class="epoch-tick-mark"></span><span class="epoch-tick-label">${ep.roman}</span>`;
      this.starRailEpochs.appendChild(el);
      this.epochTickEls[ep.id] = el;
    });
    // Destination Aurelia marker at 100%
    const dest = document.createElement('div');
    dest.className = 'epoch-tick';
    dest.style.left = '99%';
    dest.title = 'Aurelia Orbit — 180.0 LY';
    dest.innerHTML = `<span class="epoch-tick-mark"></span><span class="epoch-tick-label" style="color:#ecc17a">✦</span>`;
    this.starRailEpochs.appendChild(dest);

    // 3. Civilizational Ethos Bars
    this.ethosDots = {};
    this.ethosStrip.innerHTML = '';
    ETHOS_DEFS.forEach((ed) => {
      const item = document.createElement('div');
      item.className = 'ethos-item';
      item.innerHTML = `
        <div class="ethos-labels"><span>${ed.left}</span><span>${ed.right}</span></div>
        <div class="ethos-bar"><span class="ethos-mid"></span><span class="ethos-dot" style="left:50%"></span></div>
      `;
      this.ethosStrip.appendChild(item);
      this.ethosDots[ed.key] = item.querySelector('.ethos-dot');
    });

    // 4. Ring Sector Quick Tabs
    this.sectorTabEls = {};
    this.sectorTabs.innerHTML = '';
    DISTRICTS.forEach((d) => {
      const btn = document.createElement('button');
      btn.className = 'sector-tab';
      btn.style.setProperty('--sector-accent', d.accent);
      btn.title = `${d.roman} · ${d.name} — ${d.subtitle}`;
      btn.innerHTML = `
        <span class="st-code">${d.shortName}</span>
        <span class="st-pips">
          <span class="st-pip"></span><span class="st-pip"></span><span class="st-pip"></span>
        </span>
      `;
      btn.addEventListener('click', () => {
        this.sound.playClick(740);
        this.sim.selectDistrict(d.id);
      });
      this.sectorTabs.appendChild(btn);
      this.sectorTabEls[d.id] = btn;
    });
  }

  _bindInteractions() {
    // Prelude difficulty selector
    document.querySelectorAll('.mode-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedMode = btn.dataset.mode;
      });
    });

    // Embark Button
    this.btnEmbark.addEventListener('click', () => {
      this.sound.init();
      this.sound.setEpochChord(this.sim.currentEpoch.visuals.audioChord);
      this.sound.playEpochFanfare();
      this._updateAudioBadge();

      this.preludeOverlay.classList.add('hidden');
      this.app.classList.remove('is-prelude');
      this.cosmos.setCameraPreset('grand');
      this.sim.startVoyage(this.selectedMode);
      this.showEpochBanner(this.sim.currentEpoch);
      this.syncAll();
      setTimeout(() => {
        if (this.actions.onLayoutChange) this.actions.onLayoutChange();
      }, 60);
    });

    // Restart Button on Epilogue
    this.btnRestart.addEventListener('click', () => {
      this.sound.playClick(620);
      this.epilogueOverlay.classList.remove('open');
      this.epilogueOverlay.setAttribute('aria-hidden', 'true');
      this.sim.startVoyage(this.selectedMode);
      this.cosmos.setEpoch(this.sim.currentEpoch, false);
      this.cosmos.setCameraPreset('grand');
      this.sound.setEpochChord(this.sim.currentEpoch.visuals.audioChord);
      this.showEpochBanner(this.sim.currentEpoch);
      this.syncAll();
    });

    // Pace buttons
    this.btnPace0.addEventListener('click', () => {
      this.sound.playClick(520);
      this.sim.setSpeed(0);
      this.syncPace();
    });
    this.btnPace1.addEventListener('click', () => {
      this.sound.playClick(660);
      this.sim.setSpeed(1);
      this.syncPace();
    });
    this.btnPace3.addEventListener('click', () => {
      this.sound.playClick(820);
      this.sim.setSpeed(3);
      this.syncPace();
    });
    this.btnPace8.addEventListener('click', () => {
      this.sound.playClick(960);
      this.sim.setSpeed(8);
      this.syncPace();
    });

    // View mode switcher
    this.btnView3d.addEventListener('click', () => this.setViewMode('3d'));
    this.btnViewSim.addEventListener('click', () => this.setViewMode('sim'));
    this.btnViewSplit.addEventListener('click', () => this.setViewMode('split'));

    // Camera preset buttons
    document.querySelectorAll('.cam-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick(700);
        document.querySelectorAll('.cam-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.cosmos.setCameraPreset(btn.dataset.cam);
      });
    });

    // Flight Posture buttons
    document.querySelectorAll('.posture-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick(600);
        this.sim.setPosture(btn.dataset.posture);
        this.syncPosture();
      });
    });

    // Sector Directive Action
    this.btnDirective.addEventListener('click', () => {
      const id = this.sim.selectedDistrictId;
      if (this.sim.executeDirective(id)) {
        if (id === 'archive') this.sound.playProbePing();
        else this.sound.playChime(587.33, 2.2);
        this.syncAll();
      }
    });

    // Chronicle drawer
    this.btnChronicle.addEventListener('click', () => this.toggleChronicle());
    this.btnCloseChronicle.addEventListener('click', () => this.toggleChronicle(false));

    // Audio toggle
    this.btnAudio.addEventListener('click', () => {
      this.sound.toggleMute();
      this._updateAudioBadge();
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (!this.sim.started || this.sim.ending) return;
      if (e.key === ' ' && !this.sim.activeEvent) {
        e.preventDefault();
        this.sim.togglePause();
        this.syncPace();
      } else if (e.key === '1' && !this.sim.activeEvent) {
        this.sim.setSpeed(1);
        this.syncPace();
      } else if (e.key === '2' && !this.sim.activeEvent) {
        this.sim.setSpeed(3);
        this.syncPace();
      } else if (e.key === '3' && !this.sim.activeEvent) {
        this.sim.setSpeed(8);
        this.syncPace();
      } else if (e.key.toLowerCase() === 'c') {
        this.toggleChronicle();
      } else if (e.key.toLowerCase() === 'm') {
        this.sound.toggleMute();
        this._updateAudioBadge();
      } else if (e.key.toLowerCase() === 'v') {
        const next = this.viewMode === '3d' ? 'split' : this.viewMode === 'split' ? 'sim' : '3d';
        this.setViewMode(next);
      } else if (e.key === 'Escape') {
        this.toggleChronicle(false);
      }
    });
  }

  _updateAudioBadge() {
    const on = this.sound.isEnabled();
    this.hudAudioState.textContent = on ? 'ON' : 'OFF';
    this.btnAudio.classList.toggle('active', on);
  }

  setViewMode(mode) {
    this.sound.playClick(710);
    this.viewMode = mode;
    this.app.classList.remove('mode-3d', 'mode-sim', 'mode-split');
    this.app.classList.add(`mode-${mode}`);

    this.btnView3d.classList.toggle('active', mode === '3d');
    this.btnViewSim.classList.toggle('active', mode === 'sim');
    this.btnViewSplit.classList.toggle('active', mode === 'split');

    // Trigger canvas resize after CSS flex layout settles
    setTimeout(() => {
      if (this.actions.onLayoutChange) this.actions.onLayoutChange();
    }, 60);
    setTimeout(() => {
      if (this.actions.onLayoutChange) this.actions.onLayoutChange();
    }, 480);
  }

  toggleChronicle(forceState) {
    const isOpen = this.chronicleDrawer.classList.contains('open');
    const next = typeof forceState === 'boolean' ? forceState : !isOpen;
    this.sound.playClick(640);
    this.chronicleDrawer.classList.toggle('open', next);
    this.chronicleDrawer.setAttribute('aria-hidden', String(!next));
    this.btnChronicle.classList.toggle('active', next);
    if (next) this.renderChronicle();
  }

  showWhisper(message) {
    this.whisperToast.textContent = message;
    this.whisperToast.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.whisperToast.classList.remove('visible');
    }, 4400);
  }

  showEpochBanner(epoch) {
    this.ebRoman.textContent = `EPOCH ${epoch.roman}`;
    this.ebTitle.textContent = epoch.name;
    this.ebQuote.textContent = `“${epoch.epigraph}”`;
    this.epochBanner.classList.add('visible');
    clearTimeout(this.epochBannerTimer);
    this.epochBannerTimer = setTimeout(() => {
      this.epochBanner.classList.remove('visible');
    }, 6200);
  }

  showEvent(ev) {
    this.evTag.textContent = ev.tag;
    this.evStamp.textContent = `YEAR ${String(Math.floor(this.sim.year)).padStart(3, '0')} · ${this.sim.distanceLy.toFixed(1)} LY`;
    this.evTitle.textContent = ev.title;
    this.evBody.innerHTML = ev.body.map((p) => `<p>${p}</p>`).join('');

    this.evChoices.innerHTML = '';
    ev.choices.forEach((choice, idx) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      const fxText = formatEffectsPreview(choice.effects);
      btn.innerHTML = `
        <span class="choice-label">${choice.label}</span>
        <span class="choice-footer">
          <span class="choice-tone">${choice.tone || ''}</span>
          <span class="choice-effects">${fxText}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        this.sound.playChime(choice.fx === 'vigil' ? 392 : 523.25, 2.4);
        this.hideEvent();
        this.sim.resolveEventChoice(idx);
        this.syncAll();
      });
      this.evChoices.appendChild(btn);
    });

    this.dispatchSlate.classList.add('open');
    this.dispatchSlate.setAttribute('aria-hidden', 'false');
    this.syncPace();
  }

  hideEvent() {
    this.dispatchSlate.classList.remove('open');
    this.dispatchSlate.setAttribute('aria-hidden', 'true');
  }

  showEnding(ending) {
    this.hideEvent();
    this.epiEpithet.textContent = ending.epithet;
    this.epiTitle.textContent = ending.title;
    this.epiSubtitle.textContent = ending.subtitle;
    this.epiBody.innerHTML = ending.paragraphs.map((p) => `<p>${p}</p>`).join('');
    this.epiStats.innerHTML = `
      <div class="stat-cell"><span class="stat-k">DURATION</span><span class="stat-v">${ending.stats.years} YEARS</span></div>
      <div class="stat-cell"><span class="stat-k">GENERATIONS</span><span class="stat-v">${ending.stats.generations}</span></div>
      <div class="stat-cell"><span class="stat-k">DISTANCE</span><span class="stat-v">${ending.stats.distance}</span></div>
      <div class="stat-cell"><span class="stat-k">SOULS CARRIED</span><span class="stat-v">${ending.stats.survivors}</span></div>
      <div class="stat-cell"><span class="stat-k">ARCHIVE INTEGRITY</span><span class="stat-v">${ending.stats.archive}</span></div>
      <div class="stat-cell"><span class="stat-k">PROBES LAUNCHED</span><span class="stat-v">${this.sim.probesLaunched}</span></div>
    `;
    this.epilogueOverlay.classList.add('open');
    this.epilogueOverlay.setAttribute('aria-hidden', 'false');
  }

  renderChronicle() {
    this.chronicleList.innerHTML = this.sim.chronicle
      .map(
        (entry) => `
        <article class="chron-entry">
          <div class="chron-meta">
            <span>${entry.category} · EPOCH ${entry.epoch}</span>
            <span>YR ${String(entry.year).padStart(3, '0')} · ${entry.ly.toFixed(1)} LY</span>
          </div>
          <h4 class="chron-title">${entry.title}</h4>
          <p class="chron-text">${entry.text}</p>
        </article>
      `
      )
      .join('');
  }

  syncPace() {
    const isPaused = this.sim.paused || Boolean(this.sim.activeEvent);
    this.btnPace0.classList.toggle('active', isPaused);
    this.btnPace1.classList.toggle('active', !isPaused && this.sim.speedMult === 1);
    this.btnPace3.classList.toggle('active', !isPaused && this.sim.speedMult === 3);
    this.btnPace8.classList.toggle('active', !isPaused && this.sim.speedMult === 8);
  }

  syncPosture() {
    document.querySelectorAll('.posture-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.posture === this.sim.postureId);
    });
  }

  syncSectorInspector() {
    const id = this.sim.selectedDistrictId;
    const d = DISTRICTS.find((x) => x.id === id) || DISTRICTS[0];
    const pwr = this.sim.districtPower[d.id] ?? 0;

    this.cosmos.setSelectedDistrict(d.id);
    this.sectorInspector.style.setProperty('--sector-accent', d.accent);
    this.hudGridBudget.textContent = `GRID ${this.sim.getUsedPower()} / ${this.sim.getPowerBudget()}`;

    // Tabs active + pip dots
    DISTRICTS.forEach((sec) => {
      const tab = this.sectorTabEls[sec.id];
      const sp = this.sim.districtPower[sec.id] ?? 0;
      tab.classList.toggle('active', sec.id === d.id);
      const dots = tab.querySelectorAll('.st-pip');
      dots.forEach((dot, idx) => dot.classList.toggle('on', idx < sp));
    });

    this.inspName.textContent = `${d.roman} · ${d.name}`;
    this.inspSub.textContent = d.subtitle;

    // 3 clickable power level pips (clicking active top pip lowers by 1 so 0 is easily reachable)
    this.inspPips.innerHTML = '';
    for (let lvl = 1; lvl <= 3; lvl++) {
      const pip = document.createElement('button');
      pip.className = 'pip-btn' + (lvl <= pwr ? ' active' : '');
      pip.title = lvl === pwr ? `Reduce power to ${lvl - 1}` : `Set power to ${lvl}`;
      pip.addEventListener('click', () => {
        const targetLvl = lvl === pwr ? lvl - 1 : lvl;
        if (this.sim.setPower(d.id, targetLvl)) {
          this.sound.playClick(560 + targetLvl * 95);
          this.syncSectorInspector();
          this.syncTelemetry();
        } else {
          this.sound.playClick(260);
          this.showWhisper('REACTOR GRID AT CAPACITY — REDUCE ANOTHER SECTOR FIRST');
        }
      });
      this.inspPips.appendChild(pip);
    }

    // Current active output summary
    const fxLines = [];
    for (const [k, perPip] of Object.entries(d.effectsPerPip)) {
      if (k === 'cryoSafety') {
        fxLines.push(pwr > 0 ? 'CRYO STASIS SECURE' : 'CRYO UNPOWERED (!)');
        continue;
      }
      const total = perPip * pwr;
      if (Math.abs(total) > 0.01) {
        const sign = total > 0 ? '+' : '';
        fxLines.push(`${sign}${total.toFixed(1)} ${k.toUpperCase().slice(0, 3)}/YR`);
      }
    }
    this.inspEffect.textContent = fxLines.length ? fxLines.join(' · ') : 'SECTOR ON STANDBY';

    // Directive button state
    const check = this.sim.canRunDirective(d.id);
    this.dirLabel.textContent = d.directive.label;
    this.dirMeta.textContent = check.ok ? d.directive.costText : check.reason.toUpperCase();
    this.btnDirective.disabled = !check.ok;
    this.btnDirective.title = `${d.directive.effectText} (${d.directive.costText})`;
  }

  syncTelemetry() {
    const ep = this.sim.currentEpoch;
    this.hudEpochLabel.textContent = `EPOCH ${ep.roman} · ${ep.name}`;
    this.vpEpochSub.textContent = ep.subtitle.toUpperCase();
    this.vpEpochDesc.textContent = ep.description;

    this.hudDistance.innerHTML = `${this.sim.distanceLy.toFixed(1).padStart(5, '0')} <span class="unit">/ ${TOTAL_DISTANCE_LY.toFixed(1)} LY</span>`;
    this.hudYear.textContent = `YEAR ${String(Math.floor(this.sim.year)).padStart(3, '0')}`;
    this.hudGen.textContent = `GEN ${this.sim.generation} · ${this.sim.getGenerationTitle().toUpperCase()}`;
    this.hudChronicleCount.textContent = String(this.sim.chronicle.length);

    this.hudPopSummary.textContent = `${Math.round(this.sim.awakePop).toLocaleString()} AWAKE · ${Math.round(this.sim.cryoPop).toLocaleString()} CRYO`;
    this.hudVelocity.textContent = `+${this.sim.rates.lyPerYear.toFixed(2)} LY / YR`;

    // Vitals bars
    VITAL_DEFS.forEach((v) => {
      const val = this.sim.resources[v.key];
      const rate = this.sim.rates[v.key];
      const els = this.vitalEls[v.key];
      const critical = val < 25;

      els.row.classList.toggle('critical', critical);
      els.fill.style.width = `${Math.max(0, Math.min(100, val))}%`;
      els.fill.style.backgroundColor = critical ? '#CF5E4E' : els.baseColor;
      els.val.textContent = String(Math.round(val));

      const sign = rate > 0.04 ? '+' : '';
      els.rate.textContent = `${sign}${rate.toFixed(1)}/y`;
      els.rate.classList.toggle('pos', rate > 0.04);
      els.rate.classList.toggle('neg', rate < -0.04);
    });

    // Star-Rail progress
    const pct = Math.max(0, Math.min(100, (this.sim.distanceLy / TOTAL_DISTANCE_LY) * 100));
    this.starRailFill.style.width = `${pct}%`;
    this.starRailShip.style.left = `${pct}%`;

    EPOCHS.forEach((e) => {
      const el = this.epochTickEls[e.id];
      el.classList.toggle('reached', this.sim.distanceLy >= e.startLy);
      el.classList.toggle('current', e.id === ep.id);
    });

    // Ethos needles
    ETHOS_DEFS.forEach((ed) => {
      const raw = this.sim.ethos[ed.key] || 0;
      const pctPos = 50 + (raw / 100) * 46;
      this.ethosDots[ed.key].style.left = `${pctPos}%`;
    });

    // Keep directive cooldown live without rebuilding pips every frame
    const d = DISTRICTS.find((x) => x.id === this.sim.selectedDistrictId);
    if (d) {
      const check = this.sim.canRunDirective(d.id);
      this.dirMeta.textContent = check.ok ? d.directive.costText : check.reason.toUpperCase();
      this.btnDirective.disabled = !check.ok;
      this.hudGridBudget.textContent = `GRID ${this.sim.getUsedPower()} / ${this.sim.getPowerBudget()}`;
    }
  }

  syncAll() {
    this.syncPace();
    this.syncPosture();
    this.syncSectorInspector();
    this.syncTelemetry();
  }
}
