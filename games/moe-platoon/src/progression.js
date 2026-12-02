/**
 * MOE PLATOON — PERSISTENT XP, SKILL POINTS, HANGAR SKILL TREES & CAMPAIGN UNLOCKS
 *
 * Design Philosophy (Conveyance & Meaningful Choice):
 * - No fast passive stat handouts! Combat kills & mission clears grant unit-specific XP.
 * - Leveling up a Tank or Commander awards Skill Points (SP) spent manually inside the
 *   3D Hangar's interactive branching Skill Tree (with free Respec!).
 * - Commander Sora (Seeker Salvo) is LOCKED until Campaign I (Woodland Front) is cleared.
 * - Campaigns II..V unlock progressively as you clear the final sortie of each previous campaign.
 */

const SAVE_KEY = 'moe_platoon_save_v2';

// Deliberate, rewarding XP curve (levels feel genuinely earned across sorties!)
export const LEVEL_XP_THRESHOLDS = [0, 220, 520, 940, 1480, 2150]; // Lv 1..6 (5 SP total)

export const TANK_SKILL_TREE = [
  {
    id: 'root_susp',
    col: 1, row: 0, requires: [],
    name: 'TORSION TUNING',
    tag: 'CORE',
    desc: '+10% acceleration & crisper pitch-lob elevation boost',
    mods: { accelMul: 1.10, lobBonus: 0.25 },
  },
  {
    id: 'mob_1',
    col: 0, row: 1, requires: ['root_susp'],
    name: 'SUPERCHARGER',
    tag: 'MOBILITY',
    desc: '+12% top speed & +18% drift capacity',
    mods: { speedMul: 1.12, driftMul: 1.18 },
  },
  {
    id: 'mob_2',
    col: 0, row: 2, requires: ['mob_1'],
    name: 'GYRO TRAVERSE',
    tag: 'MOBILITY',
    desc: '+20% turret traverse speed & +12% reload speed',
    mods: { turretMul: 1.20, reloadMul: 0.88 },
  },
  {
    id: 'arm_1',
    col: 2, row: 1, requires: ['root_susp'],
    name: 'COMPOSITE SKIRTS',
    tag: 'ARMOR',
    desc: '+30 max hull HP & tighter recoil recovery',
    mods: { bonusHp: 30 },
  },
  {
    id: 'arm_2',
    col: 2, row: 2, requires: ['arm_1'],
    name: 'HEAVY ORDNANCE',
    tag: 'ORDNANCE',
    desc: '+18% shell damage & +18% splash blast radius',
    mods: { dmgMul: 1.18, blastMul: 1.18 },
  },
];

export const COMMANDER_SKILL_TREE = [
  {
    id: 'cmd_root',
    col: 1, row: 0, requires: [],
    name: 'CADENCE DRILLS',
    tag: 'CORE',
    desc: '-12% special ability cooldown',
    mods: { cdMul: 0.88 },
  },
  {
    id: 'cmd_off_1',
    col: 0, row: 1, requires: ['cmd_root'],
    name: 'FLAK OPTICS',
    tag: 'GUNNERY',
    desc: '+10m sight lock range & +22% flak airburst radius',
    mods: { lockRangeBonus: 10, flakMul: 1.22 },
  },
  {
    id: 'cmd_off_2',
    col: 0, row: 2, requires: ['cmd_off_1'],
    name: 'SIGNATURE OVERCLOCK',
    tag: 'SKILL',
    desc: '+25% special ability duration & payload power',
    mods: { durMul: 1.25, powerMul: 1.22 },
  },
  {
    id: 'cmd_sup_1',
    col: 2, row: 1, requires: ['cmd_root'],
    name: 'FIELD MECHANIC',
    tag: 'SURVIVAL',
    desc: '+20 bonus HP from field repair crates & wave heals',
    mods: { healBonus: 20 },
  },
  {
    id: 'cmd_sup_2',
    col: 2, row: 2, requires: ['cmd_sup_1'],
    name: 'PLATOON ACE',
    tag: 'COMMAND',
    desc: '-15% extra cooldown & +10% breech reload speed',
    mods: { cdMul: 0.85, reloadMul: 0.90 },
  },
];

function defaultUnitSave() {
  return { xp: 0, kills: 0, sorties: 0, skills: [] };
}

export class ProgressionManager {
  constructor() {
    this.data = this._load();
    this.toastQueue = [];
    this._saveDirty = false;
    this._saveTimer = 0;
    this.betaUnlockAll = false;
  }

  _load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          tanks: p.tanks || {},
          commanders: p.commanders || {},
          missions: p.missions || {},
          hasPlayed: !!p.hasPlayed,
        };
      }
    } catch {}
    return { tanks: {}, commanders: {}, missions: {}, hasPlayed: false };
  }

  saveNow() {
    this._saveDirty = false;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch {}
  }

  resetSave() {
    this.data = { tanks: {}, commanders: {}, missions: {}, hasPlayed: false };
    this.toastQueue.length = 0;
    this.saveNow();
  }

  markPlayed() {
    if (!this.data.hasPlayed) {
      this.data.hasPlayed = true;
      this.saveNow();
    }
  }

  hasExistingSave() {
    return this.data.hasPlayed || Object.keys(this.data.missions).length > 0;
  }

  tick(dt) {
    if (this._saveDirty) {
      this._saveTimer += dt;
      if (this._saveTimer >= 2.0) {
        this._saveTimer = 0;
        this.saveNow();
      }
    }
  }

  setBetaUnlockAll(enabled) {
    this.betaUnlockAll = !!enabled;
  }

  getTankRec(id) {
    if (!this.data.tanks[id]) this.data.tanks[id] = defaultUnitSave();
    return this.data.tanks[id];
  }

  getCmdRec(id) {
    if (!this.data.commanders[id]) this.data.commanders[id] = defaultUnitSave();
    return this.data.commanders[id];
  }

  getMissionRec(id) {
    if (!this.data.missions[id]) this.data.missions[id] = { cleared: false, clears: 0, bestTime: null };
    return this.data.missions[id];
  }

  getLevelFromXp(xp) {
    let lv = 1;
    for (let i = 1; i < LEVEL_XP_THRESHOLDS.length; i++) {
      if (xp >= LEVEL_XP_THRESHOLDS[i]) lv = i + 1;
    }
    return lv;
  }

  getAvailablePoints(kind, id) {
    const rec = kind === 'tank' ? this.getTankRec(id) : this.getCmdRec(id);
    const earned = this.getLevelFromXp(rec.xp) - 1;
    return Math.max(0, earned - rec.skills.length);
  }

  getTotalUnspentPoints() {
    let sum = 0;
    for (const id of Object.keys(this.data.tanks)) sum += this.getAvailablePoints('tank', id);
    for (const id of Object.keys(this.data.commanders)) sum += this.getAvailablePoints('cmd', id);
    return sum;
  }

  _awardXp(kind, id, label, amount) {
    const rec = kind === 'tank' ? this.getTankRec(id) : this.getCmdRec(id);
    const prevLv = this.getLevelFromXp(rec.xp);
    rec.xp += amount;
    const newLv = this.getLevelFromXp(rec.xp);
    this._saveDirty = true;
    if (newLv > prevLv) {
      this.toastQueue.push({
        stamp: `${label.toUpperCase()} // LEVEL ${newLv}`,
        title: `+1 SKILL POINT EARNED`,
        detail: 'ROLL INTO THE HANGAR BAY TO UPGRADE SKILL TREE',
      });
      this.saveNow();
    }
  }

  recordKill(tankId, tankName, cmdId, cmdName, bugType) {
    const xpTable = {
      swarmer: 8, shock: 14, spitter: 18, flier: 20,
      bomber: 18, artillery: 24, stalker: 28, heavy: 36, hive: 45, boss: 140,
    };
    const xp = xpTable[bugType] || 12;
    this.getTankRec(tankId).kills++;
    this.getCmdRec(cmdId).kills++;
    this._awardXp('tank', tankId, tankName, xp);
    this._awardXp('cmd', cmdId, cmdName, xp);
  }

  recordMissionClear(mission, timeSec, tankId, tankName, cmdId, cmdName, campaigns) {
    const wasCleared = this.getMissionRec(mission.id).cleared;
    const mr = this.getMissionRec(mission.id);
    mr.cleared = true;
    mr.clears++;
    if (mr.bestTime === null || timeSec < mr.bestTime) mr.bestTime = Math.round(timeSec);

    const tr = this.getTankRec(tankId);
    const cr = this.getCmdRec(cmdId);
    tr.sorties++;
    cr.sorties++;

    const bonusXp = wasCleared ? 55 : 110;
    this._awardXp('tank', tankId, tankName, bonusXp);
    this._awardXp('cmd', cmdId, cmdName, bonusXp);

    // Check if Campaign I just completed -> unlock Commander Sora!
    if (!wasCleared && campaigns && campaigns[0]) {
      const c1Final = campaigns[0].missions[campaigns[0].missions.length - 1];
      if (c1Final && c1Final.id === mission.id) {
        this.toastQueue.push({
          stamp: 'CAMPAIGN I CLEARED // NEW RECRUIT',
          title: 'COMMANDER SORA UNLOCKED',
          detail: 'VISIT THE HANGAR BAY TO DEPLOY SEEKER SALVO',
        });
      }
    }
    this.saveNow();
  }

  // =========================================================================
  // CAMPAIGN & COMMANDER UNLOCK GATES
  // =========================================================================
  isCampaignCleared(campaign) {
    if (!campaign || !campaign.missions.length) return false;
    const last = campaign.missions[campaign.missions.length - 1];
    return !!this.getMissionRec(last.id).cleared;
  }

  isCampaignUnlocked(campaignIndex, campaigns) {
    if (this.betaUnlockAll || campaignIndex <= 0) return true;
    return this.isCampaignCleared(campaigns[campaignIndex - 1]);
  }

  isMissionUnlocked(mission, campaignIndex, missionIndex, campaigns) {
    if (this.betaUnlockAll) return true;
    if (!this.isCampaignUnlocked(campaignIndex, campaigns)) return false;
    if (missionIndex <= 0) return true;
    const prev = campaigns[campaignIndex].missions[missionIndex - 1];
    return !!this.getMissionRec(prev.id).cleared;
  }

  isCommanderUnlocked(cmdId, campaigns) {
    if (this.betaUnlockAll) return true;
    if (cmdId !== 'sora') return true;
    return !!(campaigns && campaigns[0] && this.isCampaignCleared(campaigns[0]));
  }

  // =========================================================================
  // INTERACTIVE HANGAR SKILL TREE UNLOCKING & RESPEC
  // =========================================================================
  canUnlockSkill(kind, unitId, skillId) {
    const rec = kind === 'tank' ? this.getTankRec(unitId) : this.getCmdRec(unitId);
    const tree = kind === 'tank' ? TANK_SKILL_TREE : COMMANDER_SKILL_TREE;
    const node = tree.find((n) => n.id === skillId);
    if (!node) return false;
    if (rec.skills.includes(skillId)) return false;
    if (this.getAvailablePoints(kind, unitId) <= 0) return false;
    return node.requires.every((req) => rec.skills.includes(req));
  }

  unlockSkill(kind, unitId, skillId) {
    if (!this.canUnlockSkill(kind, unitId, skillId)) return false;
    const rec = kind === 'tank' ? this.getTankRec(unitId) : this.getCmdRec(unitId);
    rec.skills.push(skillId);
    this.saveNow();
    return true;
  }

  respecSkills(kind, unitId) {
    const rec = kind === 'tank' ? this.getTankRec(unitId) : this.getCmdRec(unitId);
    if (rec.skills.length === 0) return false;
    rec.skills = [];
    this.saveNow();
    return true;
  }

  popToast() {
    return this.toastQueue.shift() || null;
  }

  getTankModifiers(tankId) {
    const rec = this.getTankRec(tankId);
    const out = { bonusHp: 0, dmgMul: 1, reloadMul: 1, speedMul: 1, accelMul: 1, turretMul: 1, blastMul: 1, driftMul: 1, lobBonus: 0 };
    for (const node of TANK_SKILL_TREE) {
      if (!rec.skills.includes(node.id)) continue;
      if (node.mods.bonusHp) out.bonusHp += node.mods.bonusHp;
      if (node.mods.dmgMul) out.dmgMul *= node.mods.dmgMul;
      if (node.mods.reloadMul) out.reloadMul *= node.mods.reloadMul;
      if (node.mods.speedMul) out.speedMul *= node.mods.speedMul;
      if (node.mods.accelMul) out.accelMul *= node.mods.accelMul;
      if (node.mods.turretMul) out.turretMul *= node.mods.turretMul;
      if (node.mods.blastMul) out.blastMul *= node.mods.blastMul;
      if (node.mods.driftMul) out.driftMul *= node.mods.driftMul;
      if (node.mods.lobBonus) out.lobBonus += node.mods.lobBonus;
    }
    return out;
  }

  getCommanderModifiers(cmdId) {
    const rec = this.getCmdRec(cmdId);
    const out = { cdMul: 1, durMul: 1, powerMul: 1, flakMul: 1, reloadMul: 1, healBonus: 0, lockRangeBonus: 0 };
    for (const node of COMMANDER_SKILL_TREE) {
      if (!rec.skills.includes(node.id)) continue;
      if (node.mods.cdMul) out.cdMul *= node.mods.cdMul;
      if (node.mods.durMul) out.durMul *= node.mods.durMul;
      if (node.mods.powerMul) out.powerMul *= node.mods.powerMul;
      if (node.mods.flakMul) out.flakMul *= node.mods.flakMul;
      if (node.mods.reloadMul) out.reloadMul *= node.mods.reloadMul;
      if (node.mods.healBonus) out.healBonus += node.mods.healBonus;
      if (node.mods.lockRangeBonus) out.lockRangeBonus += node.mods.lockRangeBonus;
    }
    return out;
  }

  getUnitProgressSummary(kind, unitId) {
    const rec = kind === 'tank' ? this.getTankRec(unitId) : this.getCmdRec(unitId);
    const lv = this.getLevelFromXp(rec.xp);
    const sp = this.getAvailablePoints(kind, unitId);
    const curFloor = LEVEL_XP_THRESHOLDS[lv - 1] || 0;
    const nextCap = LEVEL_XP_THRESHOLDS[lv] || null;
    const pct = nextCap ? Math.min(100, Math.round(((rec.xp - curFloor) / (nextCap - curFloor)) * 100)) : 100;
    const xpText = nextCap
      ? `LV.${lv} (${rec.xp}/${nextCap} XP)${sp > 0 ? ` · ${sp} SP READY` : ''}`
      : `LV.${lv} MAX${sp > 0 ? ` · ${sp} SP READY` : ''}`;
    return { level: lv, sp, spent: rec.skills.length, pct, xpText, rankTag: `LV.${lv}`, rec };
  }
}
