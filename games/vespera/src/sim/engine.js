import { EPOCHS, TOTAL_DISTANCE_LY, getEpochForDistance } from '../data/epochs.js';
import { DISTRICTS, FLIGHT_POSTURES } from '../data/districts.js';
import { pickNextEvent, evaluateEnding } from '../data/events.js';

const GENERATION_TITLES = [
  'The Departed',
  'Children of the Wake',
  'The Ring-Born',
  'Keepers of the Glass',
  'Listeners of the Veil',
  'The Meridian Watch',
  'Bearers of Stillness',
  'The Horizon Wardens',
  'Pilgrims of the Long Dark',
  'Heirs of the Morning',
  'Architects of Dawn',
  'The Starward Lineage',
];

function clamp(v, min = 0, max = 100) {
  return Math.max(min, Math.min(max, v));
}

export class ColonySimulation {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.reset('contemplative');
  }

  reset(mode = 'contemplative') {
    this.mode = mode; // 'contemplative' | 'crucible'
    this.started = false;
    this.paused = true;
    this.speedMult = 1; // 1 or 3

    this.year = 1.0;
    this.distanceLy = 0.4;
    this.generation = 1;
    this.lastGenYear = 1;
    this.currentEpoch = EPOCHS[0];
    this.visitedEpochs = new Set([EPOCHS[0].id]);

    this.postureId = 'cruise';
    this.selectedDistrictId = 'commons';

    const startBonus = mode === 'contemplative' ? 8 : 0;
    this.resources = {
      hull: clamp(86 + startBonus),
      biosphere: clamp(84 + startBonus),
      energy: clamp(82 + startBonus),
      cohesion: clamp(80 + startBonus),
      archive: clamp(78 + startBonus),
    };

    this.rates = {
      hull: 0,
      biosphere: 0,
      energy: 0,
      cohesion: 0,
      archive: 0,
      lyPerYear: 0.52,
    };

    this.awakePop = 1850;
    this.cryoPop = 12000;
    this.probesLaunched = 0;

    // Civilizational Ethos (-100 .. +100)
    this.ethos = {
      memory: 15,    // - Reinvention <-> + Earth Memory
      wonder: 10,    // - Order/Austerity <-> + Cosmic Wonder
      openness: 0,   // - Containment <-> + Reach/Sacrifice
    };

    // Power allocation per district (0..3 pips)
    this.districtPower = {};
    DISTRICTS.forEach((d) => {
      this.districtPower[d.id] = d.basePower;
    });

    // Directive cooldowns (in years remaining)
    this.directiveCooldowns = {};
    DISTRICTS.forEach((d) => {
      this.directiveCooldowns[d.id] = 0;
    });

    // Narrative state
    this.seenEvents = new Set();
    this.flags = new Set();
    this.activeEvent = null;
    this.nextEventYear = 4.2;
    this.wasPausedBeforeEvent = false;
    this.pendingEpochBanner = null;
    this.ending = null;

    // Permanent Archival Ship's Chronicle
    this.chronicle = [
      {
        year: 1,
        ly: 0.4,
        epoch: EPOCHS[0].roman,
        category: 'EPOCH',
        title: 'Departure from the Heliopause',
        text: 'CSV-04 Vespera clears the outer Kuiper markers. Primary and secondary rings settle to 0.72g. One hundred and eighty light-years lie ahead.',
      },
    ];

    this._recomputeRates();
  }

  startVoyage(mode = this.mode) {
    if (!this.started) {
      this.reset(mode);
      this.started = true;
      this.paused = false;
      this._emit('start', this);
    }
  }

  getPosture() {
    return FLIGHT_POSTURES.find((p) => p.id === this.postureId) || FLIGHT_POSTURES[1];
  }

  getGenerationTitle() {
    const idx = Math.min(this.generation - 1, GENERATION_TITLES.length - 1);
    return GENERATION_TITLES[idx];
  }

  getPowerBudget() {
    let base = 11;
    if (this.districtPower.reactor >= 3) base += 1;
    if (this.resources.energy < 18) base -= 2;
    return base;
  }

  getUsedPower() {
    return Object.values(this.districtPower).reduce((a, b) => a + b, 0);
  }

  setPower(districtId, level) {
    if (this.ending) return false;
    const clamped = Math.max(0, Math.min(3, level));
    const current = this.districtPower[districtId] ?? 0;
    if (clamped === current) return false;

    const usedWithout = this.getUsedPower() - current;
    const budget = this.getPowerBudget();
    // Allow lowering always; when raising, check budget (note reactor->3 grants +1 budget)
    const prospectiveBudget =
      districtId === 'reactor' && clamped >= 3 ? Math.max(budget, 12 - (this.resources.energy < 18 ? 2 : 0)) : budget;

    if (clamped > current && usedWithout + clamped > prospectiveBudget) {
      return false;
    }

    this.districtPower[districtId] = clamped;
    this._enforcePowerBudget();
    this._recomputeRates();
    this._emit('powerChange', { districtId, level: this.districtPower[districtId] });
    return true;
  }

  _enforcePowerBudget() {
    let budget = this.getPowerBudget();
    let used = this.getUsedPower();
    if (used <= budget) return;

    // Gracefully shed power from non-reactor sectors if energy crisis lowers budget
    const shedOrder = ['archive', 'cryo', 'commons', 'foundry', 'conservatory', 'reactor'];
    for (const id of shedOrder) {
      while (used > budget && this.districtPower[id] > 0) {
        this.districtPower[id] -= 1;
        used -= 1;
      }
      if (used <= budget) break;
    }
  }

  setPosture(postureId) {
    if (this.ending) return;
    if (!FLIGHT_POSTURES.some((p) => p.id === postureId)) return;
    this.postureId = postureId;
    this._recomputeRates();
    this._emit('postureChange', postureId);
  }

  setSpeed(mult) {
    if (this.ending) return;
    if (mult === 0) {
      this.paused = true;
    } else {
      this.paused = false;
      this.speedMult = mult;
    }
    this._emit('paceChange', { paused: this.paused, speedMult: this.speedMult });
  }

  togglePause() {
    if (this.ending || this.activeEvent) return;
    this.paused = !this.paused;
    this._emit('paceChange', { paused: this.paused, speedMult: this.speedMult });
  }

  selectDistrict(districtId) {
    if (DISTRICTS.some((d) => d.id === districtId)) {
      this.selectedDistrictId = districtId;
      this._emit('districtSelect', districtId);
    }
  }

  canRunDirective(districtId) {
    if (this.ending || this.activeEvent) return { ok: false, reason: 'Paused for dispatch' };
    const cd = this.directiveCooldowns[districtId] || 0;
    if (cd > 0.05) return { ok: false, reason: `Recharging (${Math.ceil(cd)} yr)` };

    switch (districtId) {
      case 'conservatory':
        return this.resources.energy >= 8 ? { ok: true } : { ok: false, reason: 'Need 8 Energy' };
      case 'commons':
        return this.resources.energy >= 6 ? { ok: true } : { ok: false, reason: 'Need 6 Energy' };
      case 'archive':
        return this.resources.energy >= 7 && this.resources.hull >= 8
          ? { ok: true }
          : { ok: false, reason: 'Need 7 Energy & Hull' };
      case 'foundry':
        return this.resources.energy >= 9 ? { ok: true } : { ok: false, reason: 'Need 9 Energy' };
      case 'cryo':
        return this.cryoPop >= 240 && this.resources.biosphere >= 18 && this.resources.energy >= 4
          ? { ok: true }
          : { ok: false, reason: this.cryoPop < 240 ? 'Cryo vaults empty' : 'Need Biosphere & Energy' };
      case 'reactor':
        return this.resources.hull >= 10 ? { ok: true } : { ok: false, reason: 'Hull too fragile' };
      default:
        return { ok: false, reason: 'Unavailable' };
    }
  }

  executeDirective(districtId) {
    const check = this.canRunDirective(districtId);
    if (!check.ok) return false;

    const district = DISTRICTS.find((d) => d.id === districtId);
    if (!district) return false;

    this.directiveCooldowns[districtId] = district.directive.cooldownYears;
    let logTitle = district.directive.label;
    let logText = '';

    switch (districtId) {
      case 'conservatory':
        this.applyEffects({ energy: -8, biosphere: 12, cohesion: 4 });
        logTitle = 'New Arboretum Terrace Seeded';
        logText = 'Cedar saplings and misted kelp beds open across a newly lit Conservatory arc; the scent of wet earth drifts into the Commons.';
        break;
      case 'commons':
        this.applyEffects({ energy: -6, cohesion: 11, archive: 4 });
        this.shiftEthos({ wonder: 4 });
        logTitle = 'Ring-Wide Civic Assembly';
        logText = 'Delegates from every deck gather beneath the curved horizon plaza to renew the Charter of the Voyage.';
        break;
      case 'archive':
        this.applyEffects({ energy: -7, hull: -2, archive: 10 });
        this.distanceLy = Math.min(TOTAL_DISTANCE_LY - 0.1, this.distanceLy + 1.8);
        this.probesLaunched += 1;
        this.shiftEthos({ wonder: 6, openness: 5 });
        logTitle = `Beacon Probe #${this.probesLaunched} Launched`;
        logText = 'A gilded telemetry probe departs the forward spire, charting gravity lanes and illuminating the dark ahead.';
        this._emit('probeLaunch', { count: this.probesLaunched });
        break;
      case 'foundry':
        this.applyEffects({ energy: -9, hull: 13 });
        logTitle = 'Exterior Repair Spiders Deployed';
        logText = 'Swarms of carbon-weave spiders walk the outer titanium hull, sealing micrometeoroid pits and bracing ring bulkheads.';
        break;
      case 'cryo':
        this.applyEffects({ biosphere: -5, energy: -4, cohesion: 6, archive: 5 });
        this.cryoPop = Math.max(0, this.cryoPop - 240);
        this.awakePop += 240;
        this.shiftEthos({ memory: 6 });
        logTitle = 'Cryo-Berth Cohort Awakened';
        logText = 'Two hundred and forty sleepers wake to the quiet hum of Vespera—bringing living memories of Old Earth into a ship of younger voices.';
        break;
      case 'reactor':
        this.applyEffects({ hull: -3, energy: 14 });
        logTitle = 'Wide Magnetic Scoop Engaged';
        logText = 'Electromagnetic funnel fields flare miles ahead of the bow, drinking interstellar hydrogen to replenish the fusion hearth.';
        break;
    }

    this.addChronicle('DIRECTIVE', logTitle, logText);
    this._recomputeRates();
    this._emit('directive', { districtId, logTitle });
    return true;
  }

  applyEffects(effects = {}) {
    if (effects.hull) this.resources.hull = clamp(this.resources.hull + effects.hull);
    if (effects.biosphere) this.resources.biosphere = clamp(this.resources.biosphere + effects.biosphere);
    if (effects.energy) this.resources.energy = clamp(this.resources.energy + effects.energy);
    if (effects.cohesion) this.resources.cohesion = clamp(this.resources.cohesion + effects.cohesion);
    if (effects.archive) this.resources.archive = clamp(this.resources.archive + effects.archive);
    if (effects.awakePop) this.awakePop = Math.max(0, Math.round(this.awakePop + effects.awakePop));
    if (effects.cryoPop) this.cryoPop = Math.max(0, Math.round(this.cryoPop + effects.cryoPop));
    if (effects.distanceLy) {
      this.distanceLy = Math.max(0, Math.min(TOTAL_DISTANCE_LY, this.distanceLy + effects.distanceLy));
    }
  }

  shiftEthos(delta = {}) {
    if (delta.memory) this.ethos.memory = clamp(this.ethos.memory + delta.memory, -100, 100);
    if (delta.wonder) this.ethos.wonder = clamp(this.ethos.wonder + delta.wonder, -100, 100);
    if (delta.openness) this.ethos.openness = clamp(this.ethos.openness + delta.openness, -100, 100);
  }

  addChronicle(category, title, text) {
    this.chronicle.unshift({
      year: Math.floor(this.year),
      ly: Number(this.distanceLy.toFixed(1)),
      epoch: this.currentEpoch.roman,
      category,
      title,
      text,
    });
    if (this.chronicle.length > 90) this.chronicle.pop();
    this._emit('chronicle', this.chronicle[0]);
  }

  resolveEventChoice(choiceIndex) {
    if (!this.activeEvent) return;
    const ev = this.activeEvent;
    const choice = ev.choices[choiceIndex];
    if (!choice) return;

    this.applyEffects(choice.effects);
    this.shiftEthos(choice.ethos);

    if (choice.flag) this.flags.add(choice.flag);

    // Trigger bespoke 3D/Audio storytelling cues if declared by the choice
    if (choice.fx === 'probe') {
      this.probesLaunched += 1;
      this._emit('probeLaunch', { count: this.probesLaunched });
    } else if (choice.fx === 'vigil') {
      this._emit('vigil', { duration: 5.5 });
    } else if (choice.fx === 'surge') {
      this._emit('epochSurge', {});
    }

    this.addChronicle('DISPATCH', `${ev.title} — ${choice.shortLabel || choice.label}`, choice.outcome);

    this.activeEvent = null;
    this.paused = this.wasPausedBeforeEvent;
    this.nextEventYear = this.year + (this.mode === 'crucible' ? 11.5 : 13.5) + Math.random() * 4.5;

    this._recomputeRates();
    this._checkEpochAndEnding();
    this._emit('eventResolved', { event: ev, choice });
  }

  _recomputeRates() {
    const diffMult = this.mode === 'crucible' ? 1.34 : 0.98;
    const epochMod = this.currentEpoch.modifiers;
    const posture = this.getPosture();

    // Base passive entropy of a century-old generation ship
    let dHull = -0.82 * diffMult + epochMod.hullDelta * diffMult + posture.hullPerYear;
    let dBio = -0.78 * diffMult + epochMod.bioDelta * diffMult;
    let dEnergy = 0.20 + epochMod.energyDelta + posture.energyPerYear;
    let dCoh = -0.64 * diffMult + epochMod.cohesionDelta + posture.cohesionPerYear;
    let dArc = -0.44 * diffMult;

    // Population ecological load (larger awake population consumes slightly more biosphere)
    const popLoad = Math.max(0, (this.awakePop - 1800) / 2800) * 0.35;
    dBio -= popLoad;

    // District power contributions
    DISTRICTS.forEach((d) => {
      const p = this.districtPower[d.id] || 0;
      const fx = d.effectsPerPip;
      if (fx.hull) dHull += fx.hull * p;
      if (fx.biosphere) dBio += fx.biosphere * p;
      if (fx.energy) dEnergy += fx.energy * p;
      if (fx.cohesion) dCoh += fx.cohesion * p;
      if (fx.archive) dArc += fx.archive * p;
    });

    // Subtle civilizational ethos resonances
    if (this.ethos.memory > 30) dArc += 0.14;
    if (this.ethos.wonder > 30) dCoh += 0.14;
    if (this.ethos.wonder < -30) dHull += 0.14;

    // Cross-system feedback when vitals dip dangerously low
    if (this.resources.energy < 12) {
      dBio -= 0.65;
      dCoh -= 0.55;
    }
    if (this.resources.biosphere < 25) {
      dCoh -= 0.6;
    }
    if (this.resources.hull < 25) {
      dBio -= 0.4;
      dCoh -= 0.45;
    }

    // Speed in Light-Years per Year
    let lyPerYear = posture.speedLyPerYear * epochMod.speedMult;
    if (this.resources.energy <= 1) lyPerYear *= 0.35;

    this.rates = {
      hull: dHull,
      biosphere: dBio,
      energy: dEnergy,
      cohesion: dCoh,
      archive: dArc,
      lyPerYear,
    };
  }

  tick(dtSeconds) {
    if (!this.started || this.paused || this.activeEvent || this.ending) return;

    // Base contemplative pacing: 1x = 1 year / 6.5s; 3x = 1 year / 2.2s; 8x = 1 year / 0.8s
    const yearsPerSec = this.speedMult / 6.5;
    const dYears = dtSeconds * yearsPerSec;

    this._recomputeRates();

    this.year += dYears;
    this.distanceLy = Math.min(TOTAL_DISTANCE_LY, this.distanceLy + this.rates.lyPerYear * dYears);

    // Integrate resources
    this.resources.hull = clamp(this.resources.hull + this.rates.hull * dYears);
    this.resources.biosphere = clamp(this.resources.biosphere + this.rates.biosphere * dYears);
    this.resources.energy = clamp(this.resources.energy + this.rates.energy * dYears);
    this.resources.cohesion = clamp(this.resources.cohesion + this.rates.cohesion * dYears);
    this.resources.archive = clamp(this.resources.archive + this.rates.archive * dYears);

    this._enforcePowerBudget();

    // Population gentle generational evolution
    if (this.resources.biosphere > 55 && this.resources.cohesion > 45) {
      this.awakePop += dYears * 4.2;
    } else if (this.resources.biosphere < 20) {
      this.awakePop = Math.max(0, this.awakePop - dYears * 38);
    }

    // Unpowered Cryo-Crypt loses sleepers slowly
    if (this.districtPower.cryo === 0 && this.cryoPop > 0) {
      this.cryoPop = Math.max(0, this.cryoPop - dYears * 48);
    }

    // Cooldowns
    DISTRICTS.forEach((d) => {
      if (this.directiveCooldowns[d.id] > 0) {
        this.directiveCooldowns[d.id] = Math.max(0, this.directiveCooldowns[d.id] - dYears);
      }
    });

    // Generation Turnover (~every 28 years)
    if (this.year - this.lastGenYear >= 28) {
      this.generation += 1;
      this.lastGenYear = this.year;
      const genTitle = this.getGenerationTitle();
      this.addChronicle(
        'GENERATION',
        `Generation ${this.generation} — ${genTitle}`,
        `A new generation takes the watch across the rings. ${Math.round(this.awakePop).toLocaleString()} citizens wake beneath Vespera’s turning sky.`
      );
      this._emit('generationTurn', { generation: this.generation, title: genTitle });
    }

    // Epoch Transition & Ending checks
    this._checkEpochAndEnding();
    if (this.ending) return;

    // Trigger Narrative Dispatch when due
    if (this.year >= this.nextEventYear && this.distanceLy < TOTAL_DISTANCE_LY - 1.2) {
      const nextEv = pickNextEvent(this);
      if (nextEv) {
        this.seenEvents.add(nextEv.id);
        this.activeEvent = nextEv;
        this.wasPausedBeforeEvent = this.paused;
        this.paused = true;
        this._emit('eventTriggered', nextEv);
      } else {
        this.nextEventYear = this.year + 16;
      }
    }
  }

  _checkEpochAndEnding() {
    // Check Epoch Crossing
    const newEpoch = getEpochForDistance(this.distanceLy);
    if (newEpoch.id !== this.currentEpoch.id) {
      this.currentEpoch = newEpoch;
      if (!this.visitedEpochs.has(newEpoch.id)) {
        this.visitedEpochs.add(newEpoch.id);
        this.addChronicle('EPOCH', `Epoch ${newEpoch.roman} — ${newEpoch.name}`, newEpoch.epigraph);
        // Schedule an epoch-flavored narrative event soon after crossing
        this.nextEventYear = Math.min(this.nextEventYear, this.year + 4.5);
        this._emit('epochChange', newEpoch);
      }
    }

    // Check Failure Conditions
    if (this.resources.hull <= 0 || this.resources.biosphere <= 0 || this.awakePop <= 10) {
      this.ending = evaluateEnding(this, 'loss');
      this.paused = true;
      this._emit('ending', this.ending);
      return;
    }

    // Check Grand Arrival at Aurelia (180.0 LY)
    if (this.distanceLy >= TOTAL_DISTANCE_LY) {
      this.ending = evaluateEnding(this, 'arrival');
      this.paused = true;
      this._emit('ending', this.ending);
    }
  }

  _emit(type, payload) {
    if (this.callbacks && typeof this.callbacks[type] === 'function') {
      this.callbacks[type](payload);
    }
  }
}
