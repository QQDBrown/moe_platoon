// Survivor.io-inspired Modular Active Weapons, Passive Supply Cores,
// Cross-Synergy Red-Star Evolutions (EVO), Dual-Drone Fusion, and Infinite Astral Overclocks!

export const MAX_WEAPON_SLOTS = 6;
export const MAX_PASSIVE_SLOTS = 6;
export const MAX_BASE_TIER = 4;

export const WEAPON_DEFS = {
  katana: {
    id: 'katana',
    kind: 'weapon',
    icon: '⚔',
    color: '#00f5ff',
    name: 'PLASMA KATANA',
    pairPassive: 'ronin_armor',
    evoName: 'DEMON BLADE: MURAMASA',
    evoDesc: 'Crimson-gold blade unleashes massive crescent waves on EVERY slash & heals +3 HP per wave kill!',
    tierDescs: [
      '4-hit laser katana combo & bullet deflect.',
      '+28% Katana DMG, +14% blade reach & faster combos.',
      '+32% Katana DMG, +16% reach & stronger Zantetsuken waves.',
      '+35% Katana DMG & crescent waves launch on EVERY slash!',
    ],
  },
  turrets: {
    id: 'turrets',
    kind: 'weapon',
    icon: '◎',
    color: '#ff4d88',
    name: 'TWIN RAIL-PODS',
    pairPassive: 'energy_cube',
    evoName: 'HYPERION GATLING RAIL',
    evoDesc: 'Non-stop hyper-velocity piercing golden railgun stream with explosive impact shocks!',
    tierDescs: [
      'Dual shoulder auto-turrets locking nearby threats.',
      '+30% Turret fire rate & +25% bolt damage.',
      'Upgrades pods to piercing Rail-Beams (+35% DMG, +1.5m range).',
      '+35% Rail fire rate & +35% Rail DMG (+1.5m range).',
    ],
  },
  guardian: {
    id: 'guardian',
    kind: 'weapon',
    icon: '✺',
    color: '#38bdf8',
    name: 'ORBITAL SHURIKEN',
    pairPassive: 'exo_bracer',
    evoName: 'SHOGUN AEGIS RING',
    evoDesc: '6 permanent blazing plasma chakrams spin at hyper-speed, shredding mobs & erasing bullets!',
    tierDescs: [
      '2 spinning plasma blades orbit you, slicing mobs & blocking bullets.',
      '3 orbiting blades with faster rotation & +30% blade DMG.',
      '4 orbiting blades with wider protective ring & +35% DMG.',
      '5 orbiting blades with heavy knockback & +35% DMG.',
    ],
  },
  lightning: {
    id: 'lightning',
    kind: 'weapon',
    icon: '⚡',
    color: '#c084fc',
    name: 'THUNDER COIL',
    pairPassive: 'energy_cube',
    evoName: 'RAIJIN TEMPEST',
    evoDesc: 'Relentless sky-lightning barrages strike hordes and arc high-voltage chains across 3 foes!',
    tierDescs: [
      'Calls down vertical sky-lightning bolts onto nearby foes.',
      '2 simultaneous sky-bolts with faster strike cadence.',
      '3 sky-bolts that chain lightning to nearby enemies.',
      '4 high-voltage sky-bolts with huge shockwave AoE.',
    ],
  },
  drone_a: {
    id: 'drone_a',
    kind: 'weapon',
    icon: '▲',
    color: '#ffb703',
    name: 'SEEKER POD-A',
    dualPairWeapon: 'drone_b',
    evoName: 'DESTROYER // OMEGA WING',
    evoDesc: 'FUSES POD-A + POD-B into an unstoppable battle wing firing rapid missile salvos + twin lasers! (Frees 1 slot!)',
    tierDescs: [
      'Autonomous left-flank cyber drone firing homing pixel rockets.',
      'Fires twin homing missiles with +30% splash DMG.',
      'Fires 3-rocket salvos with faster reload.',
      'Fires 4-rocket explosive barrages (+35% blast radius).',
    ],
  },
  drone_b: {
    id: 'drone_b',
    kind: 'weapon',
    icon: '◆',
    color: '#10ffb0',
    name: 'VENOM POD-B',
    dualPairWeapon: 'drone_a',
    evoName: 'DESTROYER // OMEGA WING',
    evoDesc: 'FUSES POD-A + POD-B into an unstoppable battle wing firing rapid missile salvos + twin lasers! (Frees 1 slot!)',
    tierDescs: [
      'Autonomous right-flank cryo-acid drone chilling & slowing packs.',
      'Fires dual piercing frost-venom bolts (+30% DMG).',
      'Rapid 3-bolt cryo-venom spreads slowing hordes by 45%.',
      'Heavy 4-bolt cryo-venom volley shredding armored elites.',
    ],
  },
  void_pulse: {
    id: 'void_pulse',
    kind: 'weapon',
    icon: '◉',
    color: '#a855f7',
    name: 'VOID SINGULARITY',
    pairPassive: 'thrusters',
    evoName: 'EVENT HORIZON',
    evoDesc: 'Launches twin massive black holes that suck entire swarms inward and detonate in supernovas!',
    tierDescs: [
      'Fires a dark gravity rift that pulls enemies in and explodes.',
      'Larger singularity vortex with stronger pull & +35% DMG.',
      'Faster cooldown & lingering gravity crush damage.',
      'Massive gravity rift pulling elites & crushing crowds.',
    ],
  },
};

export const PASSIVE_DEFS = {
  ronin_armor: {
    id: 'ronin_armor',
    kind: 'passive',
    icon: '❖',
    color: '#ff2e63',
    name: 'RONIN ARMOR',
    synergyLabel: 'EVOLVES: PLASMA KATANA',
    desc: '+25 Max HP, +18 Max Shield, +10% Armor DR & heals +30 HP.',
  },
  energy_cube: {
    id: 'energy_cube',
    kind: 'passive',
    icon: '◈',
    color: '#00f5ff',
    name: 'ENERGY CUBE',
    synergyLabel: 'EVOLVES: RAIL-PODS & THUNDER',
    desc: '-11% All Cooldowns & +14% Katana / Turret / Skill Fire Speed.',
  },
  exo_bracer: {
    id: 'exo_bracer',
    kind: 'passive',
    icon: '⬡',
    color: '#38bdf8',
    name: 'EXO-BRACER',
    synergyLabel: 'EVOLVES: ORBITAL SHURIKEN',
    desc: '+16% Katana Reach, Orbital Radius, Blast AoE & Wave Size.',
  },
  thrusters: {
    id: 'thrusters',
    kind: 'passive',
    icon: '»',
    color: '#10ffb0',
    name: 'THRUSTER BOOTS',
    synergyLabel: 'EVOLVES: VOID SINGULARITY',
    desc: '+11% Move Speed, Dash Shock-Cut Lightning & +1 Dash Charge (Lv1/3).',
  },
  hi_power: {
    id: 'hi_power',
    kind: 'passive',
    icon: '★',
    color: '#ffd166',
    name: 'HI-POWER CORE',
    synergyLabel: 'AMPLIFIES ALL WEAPONS & OD',
    desc: '+18% Global Damage across ALL weapons & +18% Overdrive Charge.',
  },
  magnet: {
    id: 'magnet',
    kind: 'passive',
    icon: '⊗',
    color: '#7dd3fc',
    name: 'MAGNET MATRIX',
    synergyLabel: 'UTILITY & SUSTAIN',
    desc: '+32% Pickup Pull Range, +15% XP Gain & +2.2 HP/sec Nano-Regen.',
  },
};

// Infinite endgame scaling when all weapon + passive slots are fully maxed & evolved!
export const ASTRAL_OVERCLOCKS = [
  {
    id: 'astral_fury',
    kind: 'astral',
    icon: '✦',
    color: '#ffd166',
    name: 'ASTRAL FORGE: FURY',
    desc: 'ENDGAME OVERCLOCK: +22% Global Damage & instant +50% Overdrive charge!',
    apply(player) {
      player.astralLevel++;
      player.globalDmgMult *= 1.22;
      player.addOverdrive(50);
    },
  },
  {
    id: 'astral_haste',
    kind: 'astral',
    icon: '✦',
    color: '#00f5ff',
    name: 'ASTRAL FORGE: HYPER-HASTE',
    desc: 'ENDGAME OVERCLOCK: +15% Fire/Swing Speed, +8% Move Speed & +15% AoE!',
    apply(player) {
      player.astralLevel++;
      player.cooldownMult = Math.max(0.35, player.cooldownMult * 0.88);
      player.moveSpeed = Math.min(20, player.moveSpeed * 1.07);
      player.aoeMult *= 1.12;
    },
  },
  {
    id: 'astral_aegis',
    kind: 'astral',
    icon: '✦',
    color: '#10ffb0',
    name: 'ASTRAL FORGE: IMMORTAL',
    desc: 'ENDGAME OVERCLOCK: +45 Max HP, +35 Max Shield & FULL HULL RESTORE!',
    apply(player) {
      player.astralLevel++;
      player.maxHp += 45;
      player.maxShield += 35;
      player.hp = player.maxHp;
      player.shield = player.maxShield;
    },
  },
];

export function canEvolveWeapon(player, weaponId) {
  const def = WEAPON_DEFS[weaponId];
  if (!def) return false;
  if (player.evolutions.has(weaponId)) return false;
  if ((player.weapons[weaponId] || 0) < MAX_BASE_TIER) return false;

  if (def.dualPairWeapon) {
    // Dual-Drone Fusion (Type A + Type B -> DESTROYER!)
    return (
      !player.evolutions.has('destroyer') &&
      (player.weapons[def.dualPairWeapon] || 0) >= MAX_BASE_TIER
    );
  }
  return (player.passives[def.pairPassive] || 0) >= 1;
}

export function syncPlayerStats(player) {
  const w = player.weapons;
  const p = player.passives;

  // Base passive contributions
  const armorLv = p.ronin_armor || 0;
  const cubeLv = p.energy_cube || 0;
  const bracerLv = p.exo_bracer || 0;
  const bootLv = p.thrusters || 0;
  const powerLv = p.hi_power || 0;
  const magLv = p.magnet || 0;

  player.damageReduction = armorLv * 0.08;
  player.cooldownMult = Math.max(0.5, Math.pow(0.92, cubeLv)) * Math.pow(0.96, player.astralLevel);
  player.aoeMult = (1 + bracerLv * 0.12) * (1 + player.astralLevel * 0.04);
  player.moveSpeed = 10.8 * (1 + bootLv * 0.09);
  player.dashMaxCharges = 2 + (bootLv >= 1 ? 1 : 0) + (bootLv >= 3 ? 1 : 0);
  player.dashShockTrail = bootLv;
  player.globalDmgMult = (1 + powerLv * 0.12) * Math.pow(1.12, player.astralLevel);
  player.overdriveGainMult = 1 + powerLv * 0.14;
  player.pickupRadius = 5.4 * (1 + magLv * 0.28);
  player.xpMult = 1 + magLv * 0.1;
  player.hpRegen = magLv * 1.6;

  // Plasma Katana scaling (measured, satisfying arc instead of instant OP!)
  const kLv = w.katana || 1;
  const kEvo = player.evolutions.has('katana');
  player.katanaEvolved = kEvo;
  player.katanaDamage = Math.round(26 * Math.pow(1.18, kLv - 1) * (kEvo ? 1.28 : 1.0));
  player.katanaRangeMult = 1 + (kLv - 1) * 0.1 + (kEvo ? 0.24 : 0);
  player.katanaSpeedMult = 1 + (kLv - 1) * 0.08 + (kEvo ? 0.16 : 0);
  player.katanaWaveEverySwing = kLv >= 4 || kEvo;
  player.katanaLifesteal = kEvo ? 2 : 0;

  // Twin Rail-Pods (Shoulder Auto-Turrets) scaling
  const tLv = w.turrets || 1;
  const tEvo = player.evolutions.has('turrets');
  player.turretEvolved = tEvo;
  player.turretDamage = Math.round(10 * Math.pow(1.18, tLv - 1) * (tEvo ? 1.3 : 1.0));
  player.turretFireInterval = Math.max(
    0.13,
    0.44 * Math.pow(0.88, tLv - 1) * (tEvo ? 0.68 : 1.0)
  );
  player.turretPiercing = tLv >= 3 || tEvo;
  player.turretRange = 9.5 + (tLv >= 3 ? 1.2 : 0) + (tLv >= 4 ? 1.2 : 0) + (tEvo ? 1.6 : 0);
  player.turretCryoSlow = (w.drone_b || 0) >= 1 || player.evolutions.has('destroyer');
}

export function applyUpgradeChoice(player, choice) {
  if (choice.kind === 'astral') {
    choice.apply(player);
    return;
  }

  if (choice.kind === 'evo') {
    if (choice.evoId === 'destroyer') {
      // Dual-Drone Fusion: consumes drone_b slot into an Omega Destroyer Wing!
      player.evolutions.add('destroyer');
      player.evolutions.add('drone_a');
      player.evolutions.add('drone_b');
      player.weapons.drone_a = 5;
      delete player.weapons.drone_b; // Frees up an active weapon slot, just like Survivor.io!
    } else {
      player.evolutions.add(choice.weaponId);
      player.weapons[choice.weaponId] = 5;
    }
    syncPlayerStats(player);
    return;
  }

  if (choice.kind === 'weapon') {
    player.weapons[choice.id] = (player.weapons[choice.id] || 0) + 1;
    syncPlayerStats(player);
    return;
  }

  if (choice.kind === 'passive') {
    player.passives[choice.id] = (player.passives[choice.id] || 0) + 1;
    if (choice.id === 'ronin_armor') {
      player.maxHp += 25;
      player.maxShield += 18;
      player.shield = Math.min(player.maxShield, player.shield + 18);
      player.heal(30);
    }
    if (choice.id === 'thrusters') {
      syncPlayerStats(player);
      player.dashCharges = player.dashMaxCharges;
      return;
    }
    syncPlayerStats(player);
  }
}

export function rollUpgradeChoices(player, { count = 3, preferEvo = false } = {}) {
  const readyEvos = [];
  const candidates = [];

  // 1. Check all READY RED-STAR EVOLUTIONS!
  const seenDestroyer = new Set();
  for (const weaponId of Object.keys(player.weapons)) {
    if (canEvolveWeapon(player, weaponId)) {
      const def = WEAPON_DEFS[weaponId];
      const isDestroyer = !!def.dualPairWeapon;
      if (isDestroyer) {
        if (seenDestroyer.has('destroyer')) continue;
        seenDestroyer.add('destroyer');
      }
      readyEvos.push({
        kind: 'evo',
        weaponId,
        evoId: isDestroyer ? 'destroyer' : weaponId,
        category: isDestroyer ? '★ DUAL FUSION EVO' : '★ RED-STAR EVO',
        icon: '★',
        color: '#ff2e63',
        name: def.evoName,
        desc: def.evoDesc,
        synergyBadge: isDestroyer
          ? 'FUSES SEEKER POD-A + VENOM POD-B'
          : `SYNERGY UNLOCKED: ${PASSIVE_DEFS[def.pairPassive].name}`,
        tierText: 'EVOLUTION ★',
        isEvo: true,
      });
    }
  }

  // 2. Build eligible Active Weapon upgrades
  const ownedWeaponCount = Object.keys(player.weapons).length;
  for (const def of Object.values(WEAPON_DEFS)) {
    // Skip drone_a / drone_b if already fused into Destroyer!
    if ((def.id === 'drone_a' || def.id === 'drone_b') && player.evolutions.has('destroyer')) continue;
    const curLv = player.weapons[def.id] || 0;
    if (curLv >= MAX_BASE_TIER || player.evolutions.has(def.id)) continue;
    if (curLv === 0 && ownedWeaponCount >= MAX_WEAPON_SLOTS) continue;

    let synText = '';
    let synActive = false;
    if (def.dualPairWeapon) {
      const partner = WEAPON_DEFS[def.dualPairWeapon];
      synActive = (player.weapons[def.dualPairWeapon] || 0) >= 1;
      synText = `FUSES W/ ${partner.name} → OMEGA WING`;
    } else if (def.pairPassive) {
      const partner = PASSIVE_DEFS[def.pairPassive];
      synActive = (player.passives[def.pairPassive] || 0) >= 1;
      synText = `PAIRS W/ ${partner.name} → ${def.evoName}`;
    }

    candidates.push({
      kind: 'weapon',
      id: def.id,
      category: curLv === 0 ? 'NEW WEAPON' : 'WEAPON UPGRADE',
      icon: def.icon,
      color: def.color,
      name: def.name,
      desc: def.tierDescs[Math.min(curLv, def.tierDescs.length - 1)],
      synergyBadge: synActive ? `${synText} ✓` : synText,
      synergyActive: synActive,
      tierText: `LV.${curLv + 1} / ${MAX_BASE_TIER}`,
      weight: curLv > 0 ? 1.55 : 1.0,
    });
  }

  // 3. Build eligible Passive Supply Core upgrades
  const ownedPassiveCount = Object.keys(player.passives).length;
  for (const def of Object.values(PASSIVE_DEFS)) {
    const curLv = player.passives[def.id] || 0;
    if (curLv >= MAX_BASE_TIER) continue;
    if (curLv === 0 && ownedPassiveCount >= MAX_PASSIVE_SLOTS) continue;

    // Boost weight if this passive unlocks an evolution for a weapon the player owns!
    const pairsOwnedWeapon = Object.values(WEAPON_DEFS).some(
      (w) => w.pairPassive === def.id && (player.weapons[w.id] || 0) >= 1 && !player.evolutions.has(w.id)
    );

    candidates.push({
      kind: 'passive',
      id: def.id,
      category: curLv === 0 ? 'NEW SUPPLY CORE' : 'SUPPLY CORE',
      icon: def.icon,
      color: def.color,
      name: def.name,
      desc: def.desc,
      synergyBadge: pairsOwnedWeapon ? `${def.synergyLabel} ✓` : def.synergyLabel,
      synergyActive: pairsOwnedWeapon,
      tierText: `LV.${curLv + 1} / ${MAX_BASE_TIER}`,
      weight: pairsOwnedWeapon ? 1.7 : 1.0,
    });
  }

  const picks = [];

  // Always surface ready Evolutions first! (Guarantees instant gratification when a synergy completes!)
  while (readyEvos.length > 0 && picks.length < (preferEvo ? count : Math.min(2, count))) {
    picks.push(readyEvos.shift());
  }

  // Weighted draw from remaining weapon/passive candidates
  const pool = [...candidates];
  while (picks.length < count && pool.length > 0) {
    let totalW = 0;
    for (const c of pool) totalW += c.weight || 1;
    let r = Math.random() * totalW;
    let pickedIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].weight || 1;
      if (r <= 0) {
        pickedIdx = i;
        break;
      }
    }
    picks.push(pool.splice(pickedIdx, 1)[0]);
  }

  // Infinite Endgame Astral Forge fallback if every slot is maxed & evolved!
  let astralIdx = 0;
  while (picks.length < count) {
    const a = ASTRAL_OVERCLOCKS[astralIdx++ % ASTRAL_OVERCLOCKS.length];
    picks.push({
      ...a,
      category: '✦ ASTRAL OVERCLOCK',
      synergyBadge: `ENDGAME FORGE +${player.astralLevel + 1}`,
      synergyActive: true,
      tierText: `∞ TIER ${player.astralLevel + 1}`,
    });
  }

  return picks;
}
