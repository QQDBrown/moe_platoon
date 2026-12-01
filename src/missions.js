import * as THREE from 'three';

/**
 * MOE PLATOON — FORWARD BASE IRONWOOD & 5 MULTI-MISSION CAMPAIGNS (15 OPERATIONS!)
 *
 * Campaign I:   WOODLAND FRONT       (3 missions — clears unlock Commander Sora + Desert!)
 * Campaign II:  AFRIKA KORPS DESERT  (3 missions — Sahara mesas & palm doglegs)
 * Campaign III: FROSTBOUND TUNDRA    (3 missions — NEW Snowy Glacial Theater w/ falling snow!)
 * Campaign IV:  SEAWALL LANDING      (3 missions — Amphibious LCVP coastal beachhead)
 * Campaign V:   ASHEN CITADEL        (3 missions — Towering ruined urban cityscape)
 */

const ATMOSPHERES = {
  woodland: {
    sky: 0xa6b4ba, fog: 0xabb6ba, fogNear: 72, fogFar: 215,
    sunColor: 0xffe4be, hemiSky: 0xe6edf2, hemiGround: 0x4f573d,
    radarBg: '#1b221a', radarFairway: '#4e5d3e',
  },
  desert: {
    sky: 0xe3c28d, fog: 0xdec090, fogNear: 78, fogFar: 230,
    sunColor: 0xfff0c8, hemiSky: 0xffeacc, hemiGround: 0x997444,
    radarBg: '#2b2216', radarFairway: '#8f7245',
  },
  snow: {
    sky: 0xcbd8e3, fog: 0xd0dce6, fogNear: 68, fogFar: 210,
    sunColor: 0xfff8f0, hemiSky: 0xeaf4ff, hemiGround: 0x869bb0,
    radarBg: '#18242e', radarFairway: '#94acc0',
  },
  beachhead: {
    sky: 0x9ab3bf, fog: 0xa2b8c2, fogNear: 74, fogFar: 225,
    sunColor: 0xfff2dc, hemiSky: 0xdcebf2, hemiGround: 0x6b6b56,
    radarBg: '#16262e', radarFairway: '#7a7558',
  },
  city: {
    sky: 0x858b92, fog: 0x8a9096, fogNear: 70, fogFar: 220,
    sunColor: 0xffd9b3, hemiSky: 0xcfd6de, hemiGround: 0x3b3d40,
    radarBg: '#1c1f22', radarFairway: '#555b60',
  },
};

export const TRAINING_COURSE = {
  id: 'training_base',
  code: 'HQ-00',
  name: 'FORWARD BASE IRONWOOD',
  subtitle: 'ARMORED COMPOUND // VTOL · RANGE · HANGAR',
  biome: 'woodland',
  par: 'BASE',
  lengthLabel: '140M',
  objectiveType: 'training',
  objectiveTitle: 'VTOL PAD (LEFT) · LIVE RANGE (AHEAD) · HANGAR BAY (RIGHT)',
  atmosphere: ATMOSPHERES.woodland,
  spawn: { x: 0, z: -22, yaw: 0 },
  vtolPad: { x: 22, z: 28, radius: 9.2 },
  hangarPad: { x: -24, z: 22, radius: 9.0 },
  spine: [
    { x: 0, z: -42, halfW: 40 },
    { x: 0, z: 22, halfW: 44 },
    { x: 0, z: 76, halfW: 40 },
  ],
  barrels: [[-4, 42], [6, 48], [-6, 60], [5, 64]],
  crates: [[-12, 48], [13, 52], [-16, -4], [18, -4]],
  practiceTargets: [
    { kind: 'drone', x: -3, z: 54 },
    { kind: 'drone', x: 7, z: 66 },
    { kind: 'dummy', x: -5, z: 46 },
    { kind: 'dummy', x: 2, z: 58 },
    { kind: 'dummy', x: 8, z: 50 },
  ],
};

// Reusable golf-course spine archetypes so every campaign has 3 distinct, memorable courses!
function makeStraightValley() {
  return [
    { x: 0, z: -14, halfW: 25 },
    { x: 0, z: 105, halfW: 25 },
    { x: 22, z: 215, halfW: 27 },
    { x: 10, z: 325, halfW: 32 },
  ];
}
function makeDoglegRight() {
  return [
    { x: 0, z: -14, halfW: 25 },
    { x: 0, z: 126, halfW: 26 },
    { x: 104, z: 174, halfW: 28 },
    { x: 178, z: 286, halfW: 34 },
  ];
}
function makeSCurve() {
  return [
    { x: 0, z: -14, halfW: 28 },
    { x: -48, z: 114, halfW: 29 },
    { x: 48, z: 226, halfW: 29 },
    { x: 10, z: 344, halfW: 34 },
  ];
}
function makeLongBossFairway() {
  return [
    { x: 0, z: -14, halfW: 26 },
    { x: 0, z: 132, halfW: 26 },
    { x: -38, z: 258, halfW: 28 },
    { x: 0, z: 402, halfW: 44 },
  ];
}

// Helper to scatter dense, terrifying bug packs around a fairway waypoint with wide aggro!
function packSquad(cx, cz, specs) {
  const bugs = [];
  let idx = 0;
  for (const [type, count, spread] of specs) {
    for (let i = 0; i < count; i++) {
      const a = (idx++ * 2.39996); // golden angle spiral so bugs never stack on top of each other
      const r = count === 1 ? 0 : (3.5 + (i / Math.max(1, count)) * spread);
      bugs.push([type, Math.round(cx + Math.cos(a) * r), Math.round(cz + Math.sin(a) * r)]);
    }
  }
  return bugs;
}

export const CAMPAIGNS = [
  // =========================================================================
  // CAMPAIGN I — WOODLAND FRONT (Unlocks Commander SORA + Campaign II!)
  // =========================================================================
  {
    id: 'camp_woodland',
    numeral: 'I',
    name: 'WOODLAND FRONT',
    shortName: 'I. WOODLAND',
    biome: 'woodland',
    rewardNote: 'CLEARING UNLOCKS COMMANDER SORA & DESERT CAMPAIGN',
    missions: [
      {
        id: 'c1_m1_timberland',
        campaignId: 'camp_woodland',
        code: 'C1-1',
        name: 'IRON TIMBERLAND',
        theater: 'WOODLAND FRONT',
        biome: 'woodland',
        atmosphere: ATMOSPHERES.woodland,
        par: 'PAR 3',
        lengthLabel: '340M',
        objectiveType: 'clear_outposts',
        objectiveTitle: 'PUSH DOWN THE TIMBER VALLEY & CLEAR ALL 3 BUG OUTPOSTS',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeStraightValley(),
        barrels: [[-8, 72], [8, 98], [4, 162], [28, 202], [14, 266], [-4, 298], [20, 304]],
        crates: [[-14, 46], [14, 134], [6, 240]],
        encounters: [
          {
            triggerX: 0, triggerZ: 102, triggerRadius: 108,
            label: 'TIMBER OUTPOST ALPHA',
            bugs: packSquad(0, 102, [['shock', 4, 12], ['swarmer', 5, 14], ['spitter', 2, 10]]),
          },
          {
            triggerX: 20, triggerZ: 210, triggerRadius: 112,
            label: 'MORTAR CLEARING BRAVO',
            bugs: packSquad(20, 210, [['shock', 4, 12], ['swarmer', 4, 15], ['spitter', 2, 11], ['artillery', 2, 14], ['flier', 1, 10]]),
          },
          {
            triggerX: 10, triggerZ: 310, triggerRadius: 118,
            label: 'VALLEY END GARRISON',
            bugs: packSquad(10, 310, [['shock', 5, 14], ['bomber', 2, 12], ['spitter', 2, 12], ['artillery', 2, 14], ['flier', 2, 14]]),
          },
        ],
        hives: [], relays: [], boss: null,
      },
      {
        id: 'c1_m2_pine_hives',
        campaignId: 'camp_woodland',
        code: 'C1-2',
        name: 'PINE HIVE RIDGE',
        theater: 'WOODLAND FRONT',
        biome: 'woodland',
        atmosphere: ATMOSPHERES.woodland,
        par: 'PAR 4',
        lengthLabel: '390M',
        objectiveType: 'destroy_hives',
        objectiveTitle: 'DEMOLISH 3 WOODLAND HIVE SPIRES ALONG THE DOGLEG',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeDoglegRight(),
        barrels: [[-8, 80], [10, 114], [54, 146], [92, 164], [138, 220], [166, 268], [188, 280]],
        crates: [[14, 56], [36, 142], [126, 200]],
        hives: [
          { id: 'c1_h1', label: 'PINE HIVE ALPHA', x: -4, z: 120, maxHp: 165 },
          { id: 'c1_h2', label: 'RIDGE HIVE BRAVO', x: 104, z: 176, maxHp: 190 },
          { id: 'c1_h3', label: 'BROOD HIVE OMEGA', x: 178, z: 284, maxHp: 220 },
        ],
        encounters: [
          {
            triggerX: 0, triggerZ: 118, triggerRadius: 110,
            label: 'HIVE PERIMETER ALPHA',
            bugs: packSquad(0, 118, [['shock', 4, 14], ['swarmer', 5, 15], ['spitter', 2, 12], ['bomber', 1, 10]]),
          },
          {
            triggerX: 102, triggerZ: 174, triggerRadius: 114,
            label: 'HEAVY GUARD BEND',
            bugs: packSquad(102, 174, [['shock', 4, 14], ['heavy', 1, 8], ['spitter', 2, 13], ['artillery', 2, 15], ['flier', 2, 12]]),
          },
          {
            triggerX: 178, triggerZ: 280, triggerRadius: 122,
            label: 'OMEGA NEST DEFENSES',
            bugs: packSquad(178, 280, [['shock', 5, 15], ['swarmer', 5, 16], ['heavy', 2, 12], ['bomber', 2, 14], ['flier', 2, 14]]),
          },
        ],
        relays: [], boss: null,
      },
      {
        id: 'c1_m3_forest_bastion',
        campaignId: 'camp_woodland',
        code: 'C1-3',
        name: 'LUMBER BASTION',
        theater: 'WOODLAND FRONT',
        biome: 'woodland',
        atmosphere: ATMOSPHERES.woodland,
        par: 'PAR 5',
        lengthLabel: '440M',
        objectiveType: 'defeat_boss',
        objectiveTitle: 'BREACH THE TIMBER BASIN & DEFEAT THE TIMBER BROODLORD',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeLongBossFairway(),
        barrels: [[-10, 88], [10, 112], [-18, 190], [-44, 246], [-20, 314], [-18, 382], [18, 382], [0, 414]],
        crates: [[12, 70], [-28, 208], [-18, 352]],
        encounters: [
          {
            triggerX: 0, triggerZ: 120, triggerRadius: 112,
            label: 'OUTER TIMBER BLOCKADE',
            bugs: packSquad(0, 120, [['shock', 5, 14], ['swarmer', 6, 16], ['spitter', 2, 12], ['heavy', 1, 10]]),
          },
          {
            triggerX: -36, triggerZ: 252, triggerRadius: 116,
            label: 'MILLYARD AMBUSH',
            bugs: packSquad(-36, 252, [['shock', 4, 14], ['bomber', 3, 14], ['artillery', 2, 15], ['heavy', 1, 10], ['flier', 2, 14]]),
          },
          {
            triggerX: 0, triggerZ: 392, triggerRadius: 126,
            label: 'TIMBER BROODLORD DETECTED',
            bugs: [
              ['boss', 0, 404],
              ...packSquad(0, 388, [['shock', 4, 16], ['swarmer', 5, 18], ['flier', 2, 18]]),
            ],
          },
        ],
        hives: [], relays: [], boss: { label: 'TIMBER BROODLORD', x: 0, z: 404 },
      },
    ],
  },

  // =========================================================================
  // CAMPAIGN II — AFRIKA KORPS DESERT
  // =========================================================================
  {
    id: 'camp_desert',
    numeral: 'II',
    name: 'AFRIKA KORPS DESERT',
    shortName: 'II. DESERT',
    biome: 'desert',
    rewardNote: 'CLEARING UNLOCKS CAMPAIGN III: FROSTBOUND TUNDRA',
    missions: [
      {
        id: 'c2_m1_dune_corridor',
        campaignId: 'camp_desert',
        code: 'C2-1',
        name: 'DUNE CORRIDOR',
        theater: 'AFRIKA KORPS DESERT',
        biome: 'desert',
        atmosphere: ATMOSPHERES.desert,
        par: 'PAR 3',
        lengthLabel: '340M',
        objectiveType: 'clear_outposts',
        objectiveTitle: 'SWEEP THE SUN-BAKED DUNES & CLEAR 3 DESERT OUTPOSTS',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeStraightValley(),
        barrels: [[-8, 74], [8, 98], [4, 164], [28, 204], [14, 268], [-4, 300], [20, 306]],
        crates: [[-14, 48], [14, 136], [6, 244]],
        encounters: [
          {
            triggerX: 0, triggerZ: 102, triggerRadius: 112,
            label: 'SAND REDOUBT ALPHA',
            bugs: packSquad(0, 102, [['shock', 5, 14], ['swarmer', 6, 16], ['spitter', 3, 13], ['bomber', 2, 12]]),
          },
          {
            triggerX: 20, triggerZ: 212, triggerRadius: 116,
            label: 'OASIS ARTILLERY NEST',
            bugs: packSquad(20, 212, [['shock', 4, 14], ['heavy', 2, 12], ['artillery', 2, 16], ['flier', 2, 15]]),
          },
          {
            triggerX: 10, triggerZ: 312, triggerRadius: 120,
            label: 'MESA GATEWAY',
            bugs: packSquad(10, 312, [['shock', 5, 15], ['stalker', 2, 14], ['bomber', 2, 14], ['heavy', 2, 14], ['flier', 2, 16]]),
          },
        ],
        hives: [], relays: [], boss: null,
      },
      {
        id: 'c2_m2_red_canyon',
        campaignId: 'camp_desert',
        code: 'C2-2',
        name: 'RED CANYON HIVES',
        theater: 'AFRIKA KORPS DESERT',
        biome: 'desert',
        atmosphere: ATMOSPHERES.desert,
        par: 'PAR 4',
        lengthLabel: '390M',
        objectiveType: 'destroy_hives',
        objectiveTitle: 'DEMOLISH 3 SAHARA HIVE SPIRES ALONG THE CANYON BEND',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeDoglegRight(),
        barrels: [[-8, 80], [10, 114], [54, 146], [92, 164], [138, 220], [166, 268], [188, 280]],
        crates: [[14, 56], [36, 142], [126, 200]],
        hives: [
          { id: 'c2_h1', label: 'DUNE HIVE ALPHA', x: -4, z: 120, maxHp: 175 },
          { id: 'c2_h2', label: 'OASIS HIVE BRAVO', x: 104, z: 176, maxHp: 200 },
          { id: 'c2_h3', label: 'MESA HIVE OMEGA', x: 178, z: 284, maxHp: 235 },
        ],
        encounters: [
          {
            triggerX: 0, triggerZ: 118, triggerRadius: 112,
            label: 'DUNE NEST ALPHA',
            bugs: packSquad(0, 118, [['shock', 4, 14], ['swarmer', 6, 16], ['heavy', 1, 10], ['spitter', 3, 14]]),
          },
          {
            triggerX: 102, triggerZ: 174, triggerRadius: 116,
            label: 'RED CANYON BEND',
            bugs: packSquad(102, 174, [['stalker', 2, 14], ['bomber', 2, 14], ['heavy', 2, 12], ['artillery', 2, 16], ['flier', 2, 15]]),
          },
          {
            triggerX: 178, triggerZ: 280, triggerRadius: 122,
            label: 'MESA HIVE CITADEL',
            bugs: packSquad(178, 280, [['shock', 5, 16], ['swarmer', 6, 18], ['heavy', 2, 14], ['artillery', 2, 16], ['flier', 3, 16]]),
          },
        ],
        relays: [], boss: null,
      },
      {
        id: 'c2_m3_scorpion_oasis',
        campaignId: 'camp_desert',
        code: 'C2-3',
        name: 'SCORPION OASIS',
        theater: 'AFRIKA KORPS DESERT',
        biome: 'desert',
        atmosphere: ATMOSPHERES.desert,
        par: 'PAR 5',
        lengthLabel: '440M',
        objectiveType: 'defeat_boss',
        objectiveTitle: 'STORM THE PALM BASIN & SLAY THE SAND-KING BROODLORD',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeLongBossFairway(),
        barrels: [[-10, 88], [10, 112], [-18, 190], [-44, 246], [-20, 314], [-18, 382], [18, 382], [0, 414]],
        crates: [[12, 70], [-28, 208], [-18, 352]],
        encounters: [
          {
            triggerX: 0, triggerZ: 120, triggerRadius: 114,
            label: 'DESERT FORWARD SCREEN',
            bugs: packSquad(0, 120, [['shock', 5, 15], ['spitter', 3, 14], ['bomber', 2, 13], ['heavy', 1, 10]]),
          },
          {
            triggerX: -36, triggerZ: 252, triggerRadius: 118,
            label: 'CANYON KILLBOX',
            bugs: packSquad(-36, 252, [['stalker', 3, 15], ['artillery', 3, 16], ['heavy', 2, 14], ['flier', 2, 16]]),
          },
          {
            triggerX: 0, triggerZ: 392, triggerRadius: 126,
            label: 'SAND-KING BROODLORD',
            bugs: [
              ['boss', 0, 404],
              ...packSquad(0, 388, [['stalker', 2, 16], ['bomber', 3, 18], ['flier', 3, 18]]),
            ],
          },
        ],
        hives: [], relays: [], boss: { label: 'SAND-KING BROODLORD', x: 0, z: 404 },
      },
    ],
  },

  // =========================================================================
  // CAMPAIGN III — FROSTBOUND TUNDRA (NEW SNOWY COMBAT THEATER!)
  // =========================================================================
  {
    id: 'camp_snow',
    numeral: 'III',
    name: 'FROSTBOUND TUNDRA',
    shortName: 'III. SNOW',
    biome: 'snow',
    rewardNote: 'CLEARING UNLOCKS CAMPAIGN IV: SEAWALL LANDING',
    missions: [
      {
        id: 'c3_m1_whitewash',
        campaignId: 'camp_snow',
        code: 'C3-1',
        name: 'WHITEWASH RELAYS',
        theater: 'FROSTBOUND TUNDRA',
        biome: 'snow',
        atmosphere: ATMOSPHERES.snow,
        par: 'PAR 4',
        lengthLabel: '400M',
        objectiveType: 'capture_relays',
        objectiveTitle: 'CAPTURE 2 FROZEN SIGNAL RELAYS IN THE BLIZZARD VALLEY',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeSCurve(),
        barrels: [[-16, 66], [-54, 106], [-34, 132], [8, 178], [54, 218], [28, 280], [4, 326]],
        crates: [[-24, 92], [32, 202], [22, 300]],
        relays: [
          { id: 'c3_r1', label: 'TUNDRA RELAY NORTH', x: -46, z: 118, radius: 11.2, captureTime: 10.0 },
          { id: 'c3_r2', label: 'GLACIER PEAK RELAY', x: 12, z: 328, radius: 11.8, captureTime: 12.0 },
        ],
        encounters: [
          {
            triggerX: -44, triggerZ: 118, triggerRadius: 114,
            label: 'SNOWDRIFT INTERCEPT',
            bugs: packSquad(-44, 118, [['swarmer', 6, 16], ['shock', 4, 14], ['flier', 3, 16], ['spitter', 2, 14]]),
          },
          {
            triggerX: 46, triggerZ: 222, triggerRadius: 118,
            label: 'FROST RIDGE AMBUSH',
            bugs: packSquad(46, 222, [['stalker', 3, 15], ['bomber', 3, 14], ['heavy', 2, 14], ['flier', 3, 16]]),
          },
          {
            triggerX: 12, triggerZ: 326, triggerRadius: 124,
            label: 'SUMMIT BLIZZARD SWARM',
            bugs: packSquad(12, 326, [['swarmer', 7, 17], ['stalker', 2, 16], ['artillery', 2, 16], ['heavy', 2, 15], ['flier', 3, 18]]),
          },
        ],
        hives: [], boss: null,
      },
      {
        id: 'c3_m2_glacier_dogleg',
        campaignId: 'camp_snow',
        code: 'C3-2',
        name: 'GLACIER DOGLEG',
        theater: 'FROSTBOUND TUNDRA',
        biome: 'snow',
        atmosphere: ATMOSPHERES.snow,
        par: 'PAR 4',
        lengthLabel: '390M',
        objectiveType: 'destroy_hives',
        objectiveTitle: 'SHATTER 3 FROST-ENCRUSTED HIVE SPIRES ALONG THE GLACIER',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeDoglegRight(),
        barrels: [[-8, 80], [10, 114], [54, 146], [92, 164], [138, 220], [166, 268], [188, 280]],
        crates: [[14, 56], [36, 142], [126, 200]],
        hives: [
          { id: 'c3_h1', label: 'FROST HIVE ALPHA', x: -4, z: 120, maxHp: 190 },
          { id: 'c3_h2', label: 'GLACIER HIVE BRAVO', x: 104, z: 176, maxHp: 215 },
          { id: 'c3_h3', label: 'ICEFLOW HIVE OMEGA', x: 178, z: 284, maxHp: 250 },
        ],
        encounters: [
          {
            triggerX: 0, triggerZ: 118, triggerRadius: 114,
            label: 'FROST HIVE GUARD',
            bugs: packSquad(0, 118, [['shock', 5, 15], ['swarmer', 6, 16], ['bomber', 2, 14], ['spitter', 3, 14]]),
          },
          {
            triggerX: 102, triggerZ: 174, triggerRadius: 118,
            label: 'ICE BEND PACK',
            bugs: packSquad(102, 174, [['stalker', 3, 15], ['heavy', 2, 13], ['artillery', 2, 16], ['flier', 3, 16]]),
          },
          {
            triggerX: 178, triggerZ: 280, triggerRadius: 124,
            label: 'GLACIER BROOD CORE',
            bugs: packSquad(178, 280, [['shock', 5, 16], ['bomber', 3, 15], ['stalker', 2, 16], ['heavy', 2, 14], ['flier', 3, 16]]),
          },
        ],
        relays: [], boss: null,
      },
      {
        id: 'c3_m3_permafrost',
        campaignId: 'camp_snow',
        code: 'C3-3',
        name: 'PERMAFROST BASTION',
        theater: 'FROSTBOUND TUNDRA',
        biome: 'snow',
        atmosphere: ATMOSPHERES.snow,
        par: 'PAR 5',
        lengthLabel: '440M',
        objectiveType: 'defeat_boss',
        objectiveTitle: 'CARVE THROUGH THE SNOWFIELD & DESTROY THE FROST BROODLORD',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeLongBossFairway(),
        barrels: [[-10, 88], [10, 112], [-18, 190], [-44, 246], [-20, 314], [-18, 382], [18, 382], [0, 414]],
        crates: [[12, 70], [-28, 208], [-18, 352]],
        encounters: [
          {
            triggerX: 0, triggerZ: 120, triggerRadius: 116,
            label: 'FROZEN LINE ALPHA',
            bugs: packSquad(0, 120, [['swarmer', 7, 16], ['shock', 4, 15], ['spitter', 3, 14], ['heavy', 2, 12]]),
          },
          {
            triggerX: -36, triggerZ: 252, triggerRadius: 120,
            label: 'ICE CANYON BATTERY',
            bugs: packSquad(-36, 252, [['stalker', 3, 15], ['bomber', 3, 15], ['artillery', 3, 16], ['heavy', 2, 14], ['flier', 3, 16]]),
          },
          {
            triggerX: 0, triggerZ: 392, triggerRadius: 128,
            label: 'FROST BROODLORD AWAKENS',
            bugs: [
              ['boss', 0, 404],
              ...packSquad(0, 388, [['stalker', 3, 17], ['swarmer', 6, 18], ['flier', 3, 18]]),
            ],
          },
        ],
        hives: [], relays: [], boss: { label: 'FROST BROODLORD', x: 0, z: 404 },
      },
    ],
  },

  // =========================================================================
  // CAMPAIGN IV — SEAWALL LANDING (AMPHIBIOUS ASSAULT!)
  // =========================================================================
  {
    id: 'camp_beachhead',
    numeral: 'IV',
    name: 'SEAWALL LANDING',
    shortName: 'IV. BEACH',
    biome: 'beachhead',
    rewardNote: 'CLEARING UNLOCKS CAMPAIGN V: ASHEN CITADEL',
    missions: [
      {
        id: 'c4_m1_omaha',
        campaignId: 'camp_beachhead',
        code: 'C4-1',
        name: 'SEAWALL BREACH',
        theater: 'AMPHIBIOUS ASSAULT',
        biome: 'beachhead',
        atmosphere: ATMOSPHERES.beachhead,
        landingCraft: true,
        par: 'PAR 3',
        lengthLabel: '340M',
        objectiveType: 'clear_outposts',
        objectiveTitle: 'ROLL OFF THE LANDING CRAFT & CLEAR 3 SEAWALL GARRISONS',
        spawn: { x: 0, z: -2, yaw: 0 },
        spine: makeStraightValley(),
        barrels: [[-8, 72], [8, 98], [4, 162], [28, 202], [14, 266], [-4, 298], [20, 304]],
        crates: [[-14, 46], [14, 134], [6, 240]],
        encounters: [
          {
            triggerX: 0, triggerZ: 102, triggerRadius: 114,
            label: 'BEACHHEAD BUNKER LINE',
            bugs: packSquad(0, 102, [['shock', 5, 15], ['swarmer', 6, 16], ['spitter', 3, 14], ['bomber', 2, 13], ['flier', 2, 15]]),
          },
          {
            triggerX: 20, triggerZ: 210, triggerRadius: 118,
            label: 'CLIFF MORTAR LINE',
            bugs: packSquad(20, 210, [['stalker', 3, 15], ['artillery', 3, 16], ['heavy', 2, 14], ['flier', 3, 16]]),
          },
          {
            triggerX: 10, triggerZ: 310, triggerRadius: 122,
            label: 'COASTAL HEADLAND',
            bugs: packSquad(10, 310, [['shock', 5, 15], ['stalker', 3, 16], ['bomber', 3, 15], ['heavy', 2, 14], ['flier', 3, 16]]),
          },
        ],
        hives: [], relays: [], boss: null,
      },
      {
        id: 'c4_m2_cliff_relays',
        campaignId: 'camp_beachhead',
        code: 'C4-2',
        name: 'CLIFFSIDE RELAYS',
        theater: 'AMPHIBIOUS ASSAULT',
        biome: 'beachhead',
        atmosphere: ATMOSPHERES.beachhead,
        landingCraft: true,
        par: 'PAR 4',
        lengthLabel: '400M',
        objectiveType: 'capture_relays',
        objectiveTitle: 'STORM THE S-BEND & SECURE 2 COASTAL RADAR RELAYS',
        spawn: { x: 0, z: -2, yaw: 0 },
        spine: makeSCurve(),
        barrels: [[-16, 66], [-54, 106], [-34, 132], [8, 178], [54, 218], [28, 280], [4, 326]],
        crates: [[-24, 92], [32, 202], [22, 300]],
        relays: [
          { id: 'c4_r1', label: 'SEAWALL RELAY WEST', x: -46, z: 118, radius: 11.2, captureTime: 10.0 },
          { id: 'c4_r2', label: 'CLIFFTOP RADAR POST', x: 12, z: 328, radius: 11.8, captureTime: 12.0 },
        ],
        encounters: [
          {
            triggerX: -44, triggerZ: 118, triggerRadius: 114,
            label: 'COASTAL INTERCEPTORS',
            bugs: packSquad(-44, 118, [['flier', 3, 16], ['stalker', 2, 15], ['shock', 4, 15], ['spitter', 3, 14], ['artillery', 2, 16]]),
          },
          {
            triggerX: 46, triggerZ: 222, triggerRadius: 118,
            label: 'BLUFF AMBUSH',
            bugs: packSquad(46, 222, [['stalker', 3, 15], ['bomber', 3, 15], ['heavy', 2, 14], ['flier', 3, 16]]),
          },
          {
            triggerX: 12, triggerZ: 326, triggerRadius: 124,
            label: 'SUMMIT COUNTERATTACK',
            bugs: packSquad(12, 326, [['flier', 4, 18], ['stalker', 3, 16], ['swarmer', 6, 18], ['heavy', 2, 15], ['artillery', 2, 16]]),
          },
        ],
        hives: [], boss: null,
      },
      {
        id: 'c4_m3_atlantic',
        campaignId: 'camp_beachhead',
        code: 'C4-3',
        name: 'ATLANTIC REDOUBT',
        theater: 'AMPHIBIOUS ASSAULT',
        biome: 'beachhead',
        atmosphere: ATMOSPHERES.beachhead,
        landingCraft: true,
        par: 'PAR 5',
        lengthLabel: '440M',
        objectiveType: 'defeat_boss',
        objectiveTitle: 'PUSH OFF THE SURF & DESTROY THE TIDAL BROODLORD',
        spawn: { x: 0, z: -2, yaw: 0 },
        spine: makeLongBossFairway(),
        barrels: [[-10, 88], [10, 112], [-18, 190], [-44, 246], [-20, 314], [-18, 382], [18, 382], [0, 414]],
        crates: [[12, 70], [-28, 208], [-18, 352]],
        encounters: [
          {
            triggerX: 0, triggerZ: 120, triggerRadius: 116,
            label: 'SHORELINE KILLZONE',
            bugs: packSquad(0, 120, [['shock', 5, 16], ['swarmer', 6, 17], ['spitter', 3, 15], ['heavy', 2, 14], ['flier', 2, 16]]),
          },
          {
            triggerX: -36, triggerZ: 252, triggerRadius: 120,
            label: 'SEA-CLIFF GARRISON',
            bugs: packSquad(-36, 252, [['stalker', 3, 16], ['bomber', 3, 15], ['artillery', 3, 16], ['heavy', 2, 14], ['flier', 3, 16]]),
          },
          {
            triggerX: 0, triggerZ: 392, triggerRadius: 128,
            label: 'TIDAL BROODLORD DETECTED',
            bugs: [
              ['boss', 0, 404],
              ...packSquad(0, 388, [['stalker', 3, 18], ['bomber', 3, 18], ['flier', 4, 20]]),
            ],
          },
        ],
        hives: [], relays: [], boss: { label: 'TIDAL BROODLORD', x: 0, z: 404 },
      },
    ],
  },

  // =========================================================================
  // CAMPAIGN V — ASHEN CITADEL (RUINED URBAN CITYSCAPE!)
  // =========================================================================
  {
    id: 'camp_city',
    numeral: 'V',
    name: 'ASHEN CITADEL',
    shortName: 'V. CITY',
    biome: 'city',
    rewardNote: 'FINAL THEATER — LIBERATE THE CITADEL METROPOLIS',
    missions: [
      {
        id: 'c5_m1_avenue',
        campaignId: 'camp_city',
        code: 'C5-1',
        name: 'AVENUE OF ASH',
        theater: 'RUINED URBAN CITYSCAPE',
        biome: 'city',
        atmosphere: ATMOSPHERES.city,
        par: 'PAR 3',
        lengthLabel: '340M',
        objectiveType: 'clear_outposts',
        objectiveTitle: 'FIGHT BLOCK BY BLOCK DOWN THE RUINED BOULEVARD',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeStraightValley(),
        barrels: [[-8, 72], [8, 98], [4, 162], [28, 202], [14, 266], [-4, 298], [20, 304]],
        crates: [[-14, 46], [14, 134], [6, 240]],
        encounters: [
          {
            triggerX: 0, triggerZ: 102, triggerRadius: 116,
            label: 'INTERSECTION ALPHA',
            bugs: packSquad(0, 102, [['shock', 5, 15], ['swarmer', 7, 17], ['stalker', 2, 14], ['spitter', 3, 14], ['bomber', 2, 13]]),
          },
          {
            triggerX: 20, triggerZ: 210, triggerRadius: 120,
            label: 'CIVIC OVERPASS',
            bugs: packSquad(20, 210, [['stalker', 3, 15], ['heavy', 2, 14], ['artillery', 3, 16], ['flier', 3, 16], ['bomber', 2, 15]]),
          },
          {
            triggerX: 10, triggerZ: 310, triggerRadius: 124,
            label: 'DOWNTOWN BARRICADE',
            bugs: packSquad(10, 310, [['shock', 5, 16], ['stalker', 3, 16], ['swarmer', 6, 17], ['heavy', 3, 15], ['flier', 3, 17]]),
          },
        ],
        hives: [], relays: [], boss: null,
      },
      {
        id: 'c5_m2_metro',
        campaignId: 'camp_city',
        code: 'C5-2',
        name: 'METRO HIVE SQUARE',
        theater: 'RUINED URBAN CITYSCAPE',
        biome: 'city',
        atmosphere: ATMOSPHERES.city,
        par: 'PAR 4',
        lengthLabel: '390M',
        objectiveType: 'destroy_hives',
        objectiveTitle: 'PURGE 3 URBAN HIVE SPIRES INFESTING THE TRANSIT DISTRICT',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeDoglegRight(),
        barrels: [[-8, 80], [10, 114], [54, 146], [92, 164], [138, 220], [166, 268], [188, 280]],
        crates: [[14, 56], [36, 142], [126, 200]],
        hives: [
          { id: 'c5_h1', label: 'STATION HIVE ALPHA', x: -4, z: 120, maxHp: 210 },
          { id: 'c5_h2', label: 'MARKET HIVE BRAVO', x: 104, z: 176, maxHp: 240 },
          { id: 'c5_h3', label: 'PLAZA HIVE OMEGA', x: 178, z: 284, maxHp: 270 },
        ],
        encounters: [
          {
            triggerX: 0, triggerZ: 118, triggerRadius: 116,
            label: 'TRANSIT ENTRANCE',
            bugs: packSquad(0, 118, [['swarmer', 7, 17], ['stalker', 3, 15], ['bomber', 3, 14], ['spitter', 3, 15]]),
          },
          {
            triggerX: 102, triggerZ: 174, triggerRadius: 120,
            label: 'MIDTOWN KILLBOX',
            bugs: packSquad(102, 174, [['stalker', 3, 16], ['heavy', 3, 14], ['artillery', 3, 16], ['flier', 3, 16]]),
          },
          {
            triggerX: 178, triggerZ: 280, triggerRadius: 126,
            label: 'CITADEL GATE SWARM',
            bugs: packSquad(178, 280, [['shock', 6, 16], ['bomber', 4, 16], ['stalker', 3, 16], ['heavy', 3, 15], ['flier', 4, 18]]),
          },
        ],
        relays: [], boss: null,
      },
      {
        id: 'c5_m3_citadel_plaza',
        campaignId: 'camp_city',
        code: 'C5-3',
        name: 'GRAND CITADEL PLAZA',
        theater: 'RUINED URBAN CITYSCAPE',
        biome: 'city',
        atmosphere: ATMOSPHERES.city,
        par: 'PAR 5',
        lengthLabel: '440M',
        objectiveType: 'defeat_boss',
        objectiveTitle: 'ASSAULT THE GRAND AVENUE & DESTROY THE APEX OVERLORD',
        spawn: { x: 0, z: 0, yaw: 0 },
        spine: makeLongBossFairway(),
        barrels: [[-10, 88], [10, 112], [-18, 190], [-44, 246], [-20, 314], [-18, 382], [18, 382], [0, 414]],
        crates: [[12, 70], [-28, 208], [-18, 352]],
        encounters: [
          {
            triggerX: 0, triggerZ: 120, triggerRadius: 118,
            label: 'BOULEVARD VANGUARD',
            bugs: packSquad(0, 120, [['shock', 5, 16], ['swarmer', 7, 18], ['stalker', 3, 15], ['spitter', 3, 15], ['heavy', 2, 14]]),
          },
          {
            triggerX: -36, triggerZ: 252, triggerRadius: 122,
            label: 'CENTRAL SQUARE SIEGE',
            bugs: packSquad(-36, 252, [['stalker', 4, 16], ['bomber', 4, 16], ['artillery', 3, 17], ['heavy', 3, 15], ['flier', 4, 18]]),
          },
          {
            triggerX: 0, triggerZ: 392, triggerRadius: 132,
            label: 'APEX OVERLORD DETECTED',
            bugs: [
              ['boss', 0, 404],
              ...packSquad(0, 388, [['stalker', 3, 18], ['bomber', 3, 18], ['swarmer', 7, 20], ['flier', 4, 20]]),
            ],
          },
        ],
        hives: [], relays: [], boss: { label: 'APEX OVERLORD GOLIATH', x: 0, z: 404 },
      },
    ],
  },
];

// Flat list of all 15 missions for easy lookup
export const MISSIONS = CAMPAIGNS.flatMap((c) => c.missions);

export function getMissionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}

export function getNextMissionAfter(id) {
  const idx = MISSIONS.findIndex((m) => m.id === id);
  return idx >= 0 && idx + 1 < MISSIONS.length ? MISSIONS[idx + 1] : null;
}

export function evaluateFairwayPoint(x, z, spine) {
  let bestMargin = Infinity;
  let bestNearestX = spine[0].x;
  let bestNearestZ = spine[0].z;
  let bestHalfW = spine[0].halfW;

  for (let i = 0; i < spine.length - 1; i++) {
    const a = spine[i];
    const b = spine[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz || 1;
    const t = THREE.MathUtils.clamp(((x - a.x) * abx + (z - a.z) * abz) / lenSq, 0, 1);
    const nx = a.x + abx * t;
    const nz = a.z + abz * t;
    const hw = THREE.MathUtils.lerp(a.halfW, b.halfW, t);
    const d = Math.hypot(x - nx, z - nz);
    const margin = d - hw;

    if (margin < bestMargin) {
      bestMargin = margin;
      bestNearestX = nx;
      bestNearestZ = nz;
      bestHalfW = hw;
    }
  }

  return {
    margin: bestMargin,
    inside: bestMargin <= 0,
    nearestX: bestNearestX,
    nearestZ: bestNearestZ,
    halfW: bestHalfW,
  };
}

export function clampPositionToFairway(pos, spine, inset = 1.8) {
  const info = evaluateFairwayPoint(pos.x, pos.z, spine);
  const maxR = Math.max(4, info.halfW - inset);
  const dx = pos.x - info.nearestX;
  const dz = pos.z - info.nearestZ;
  const d = Math.hypot(dx, dz);
  if (d > maxR && d > 0.0001) {
    pos.x = info.nearestX + (dx / d) * maxR;
    pos.z = info.nearestZ + (dz / d) * maxR;
    return true;
  }
  return false;
}

export function getCourseBounds(spine, pad = 28) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const pt of spine) {
    minX = Math.min(minX, pt.x - pt.halfW);
    maxX = Math.max(maxX, pt.x + pt.halfW);
    minZ = Math.min(minZ, pt.z - pt.halfW);
    maxZ = Math.max(maxZ, pt.z + pt.halfW);
  }
  return {
    minX: minX - pad, maxX: maxX + pad,
    minZ: minZ - pad, maxZ: maxZ + pad,
    width: (maxX - minX) + pad * 2,
    depth: (maxZ - minZ) + pad * 2,
    cx: (minX + maxX) * 0.5,
    cz: (minZ + maxZ) * 0.5,
  };
}

export function buildCourseMiniSvg(course) {
  const b = getCourseBounds(course.spine, 14);
  const w = 136, h = 76;
  const spanX = Math.max(1, b.width);
  const spanZ = Math.max(1, b.depth);
  const scale = Math.min((w - 16) / spanZ, (h - 14) / spanX);
  const toSvg = (wx, wz) => {
    const sx = w * 0.5 + (wz - b.cz) * scale;
    const sy = h * 0.5 - (wx - b.cx) * scale;
    return [sx.toFixed(1), sy.toFixed(1)];
  };

  const palette = {
    woodland:  { bg: '#232c20', fw: '#5d6a43' },
    desert:    { bg: '#3d2c1a', fw: '#c29958' },
    snow:      { bg: '#223342', fw: '#b8ccd9' },
    beachhead: { bg: '#1c3b4a', fw: '#a89c78' },
    city:      { bg: '#25282c', fw: '#585e64' },
  }[course.biome || 'woodland'];

  const pts = course.spine.map((p) => toSvg(p.x, p.z).join(',')).join(' ');
  const avgStroke = Math.max(9, Math.min(20, course.spine[0].halfW * 1.45 * scale));
  const [spX, spY] = toSvg(course.spawn.x, course.spawn.z);

  let markers = `<circle cx="${spX}" cy="${spY}" r="3.4" fill="#ebe3cf" stroke="#1b1f18" stroke-width="1.3"/>`;

  for (const hv of (course.hives || [])) {
    const [hx, hy] = toSvg(hv.x, hv.z);
    markers += `<polygon points="${hx},${(hy - 4).toFixed(1)} ${(Number(hx) + 4).toFixed(1)},${hy} ${hx},${(Number(hy) + 4).toFixed(1)} ${(Number(hx) - 4).toFixed(1)},${hy}" fill="#c84231" stroke="#1b1f18" stroke-width="1"/>`;
  }
  for (const rl of (course.relays || [])) {
    const [rx, ry] = toSvg(rl.x, rl.z);
    markers += `<circle cx="${rx}" cy="${ry}" r="4.5" fill="none" stroke="#dfaa42" stroke-width="1.8"/><circle cx="${rx}" cy="${ry}" r="1.8" fill="#dfaa42"/>`;
  }
  if (course.boss) {
    const [bx, by] = toSvg(course.boss.x, course.boss.z);
    markers += `<circle cx="${bx}" cy="${by}" r="5.2" fill="#c84231" stroke="#dfaa42" stroke-width="1.6"/>`;
  } else if (course.objectiveType === 'clear_outposts') {
    for (const enc of (course.encounters || [])) {
      const [ex, ey] = toSvg(enc.triggerX, enc.triggerZ);
      markers += `<rect x="${(ex - 2.6).toFixed(1)}" y="${(ey - 2.6).toFixed(1)}" width="5.2" height="5.2" fill="#c84231" stroke="#1b1f18" stroke-width="1"/>`;
    }
  }

  return `<svg viewBox="0 0 ${w} ${h}" class="course-svg" aria-hidden="true">
    <rect width="${w}" height="${h}" fill="${palette.bg}"/>
    <polyline points="${pts}" fill="none" stroke="#181e16" stroke-width="${(avgStroke + 4).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${pts}" fill="none" stroke="${palette.fw}" stroke-width="${avgStroke.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${pts}" fill="none" stroke="rgba(27,31,24,0.38)" stroke-width="1.4" stroke-dasharray="3,3" stroke-linecap="round"/>
    ${markers}
  </svg>`;
}
