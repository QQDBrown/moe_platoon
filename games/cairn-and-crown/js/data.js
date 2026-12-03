/* ==========================================================================
   CAIRN & CROWN — Game Data: Factions, Units, Maps & Tactical Trials
   ========================================================================== */
window.CC = window.CC || {};

(function (CC) {
  'use strict';

  // Terrain types:
  // 'water'  (elev 0, impassable; shoved units take +2 Drown dmg and bounce back or die)
  // 'ford'   (elev 0, shallow stone crossing, passable, costs 1)
  // 'meadow' (elev 1, standard grass)
  // 'road'   (elev 1, cobbled path)
  // 'forest' (elev 1, costs 2 to enter unless Elf; grants +1 Armor to Elves)
  // 'hill'   (elev 2, High Ground: +1 ATK downhill, +1 Range for ranged)
  // 'ridge'  (elev 3, Crag: High Ground; costs 2 from elev 1? Actually can only climb 1 elev per step!)
  // 'wall'   (elev 2, ruined masonry pillar — impassable, blocks line/shove -> Crunch!)
  // 'cairn'  (elev 1 or 2, Sacred Cairn — standing on it captures it; +1 Seal per controlled Cairn at turn start)

  CC.TERRAIN_INFO = {
    water:  { name: 'Deep Water',    elev: 0, passable: false, moveCost: 99, desc: 'Impassable. Shoving a foe into water deals +2 Drown damage.' },
    ford:   { name: 'Stone Ford',    elev: 0, passable: true,  moveCost: 1,  desc: 'Shallow river crossing. Low ground.' },
    meadow: { name: 'Meadow',        elev: 1, passable: true,  moveCost: 1,  desc: 'Open turf. Standard footing.' },
    road:   { name: 'Cobbled Road',  elev: 1, passable: true,  moveCost: 1,  desc: 'Old flagstones. Clear sightlines.' },
    forest: { name: 'Bramble Wood',  elev: 1, passable: true,  moveCost: 2,  desc: 'Dense timber (costs 2 Move). Elves move freely & gain +1 Armor here.' },
    hill:   { name: 'High Ground',   elev: 2, passable: true,  moveCost: 1,  desc: 'Elevated slab. +1 Attack downhill; +1 Range for ranged units.' },
    ridge:  { name: 'Stone Crag',    elev: 3, passable: true,  moveCost: 1,  desc: 'Commanding crag. Requires stepping from High Ground (max climb 1).' },
    wall:   { name: 'Ruined Pillar', elev: 2, passable: false, moveCost: 99, desc: 'Impassable stone. Shoving a foe into it deals +1 Crunch damage.' },
    cairn:  { name: 'Sacred Cairn',  elev: 1, passable: true,  moveCost: 1,  desc: 'Stand here to claim. Each claimed Cairn yields +1 Seal at turn start (5 wins).' }
  };

  // Five classic fantasy factions with grounded, tactile palettes & distinct playstyles
  CC.FACTIONS = {
    elves: {
      id: 'elves',
      name: 'Elves',
      banner: 'The Yew-Guard',
      motto: 'Swift of foot, keen of bow.',
      oathName: 'Oath of the Canopy',
      oathDesc: 'Elves pay only 1 Move in Woods and gain +1 Armor while standing in Woods.',
      color: '#2E5A44',      // Pine verdigris
      colorLight: '#5C8A6E',
      colorAccent: '#D8C48A', // Pale gold
      emblem: 'antler',
      roster: ['elf_sovereign', 'elf_longbow', 'elf_blade', 'elf_blade', 'elf_warden']
    },
    dwarves: {
      id: 'dwarves',
      name: 'Dwarves',
      banner: 'The Kiln-Hammers',
      motto: 'Rooted like bedrock, heavy as iron.',
      oathName: 'Oath of the Anvil',
      oathDesc: 'Immune to Shove/Pull on High Ground or Cairns. +1 Armor when adjacent to another Dwarf.',
      color: '#A86428',      // Burnished ochre/bronze
      colorLight: '#C98A4B',
      colorAccent: '#E8D5B0',
      emblem: 'hammer',
      roster: ['dwarf_sovereign', 'dwarf_shield', 'dwarf_shield', 'dwarf_sapper', 'dwarf_arbalest']
    },
    men: {
      id: 'men',
      name: 'Men',
      banner: 'The Crown Levy',
      motto: 'Shield to shield, the line holds.',
      oathName: 'Oath of the Banner',
      oathDesc: 'Units starting a turn adjacent to an ally gain +1 Move that turn. Allies next to the Marshal grant him +1 ATK.',
      color: '#2B4B6F',      // Cobalt slate
      colorLight: '#4D739B',
      colorAccent: '#D4523B', // Vermilion sash
      emblem: 'crown',
      roster: ['men_sovereign', 'men_lancer', 'men_halberd', 'men_halberd', 'men_crossbow']
    },
    orcs: {
      id: 'orcs',
      name: 'Orcs',
      banner: 'The Red Tusk',
      motto: 'Break the shield, take the ground.',
      oathName: 'Oath of Blood-Rush',
      oathDesc: 'Once per turn, slaying an enemy immediately refunds +1 Order.',
      color: '#A63A26',      // Terracotta vermilion
      colorLight: '#C85B44',
      colorAccent: '#E2C07A', // Bone tusk
      emblem: 'tusk',
      roster: ['orc_sovereign', 'orc_cleaver', 'orc_cleaver', 'orc_boar', 'orc_slinger']
    },
    skeletons: {
      id: 'skeletons',
      name: 'Skeletons',
      banner: 'The Bone Tithe',
      motto: 'What falls in mud rises in bone.',
      oathName: 'Oath of the Ossuary',
      oathDesc: 'Slain Skeletons drop a Bone Pile. The Ossuary Lich can Raise a Thrall (3 HP, 2 ATK) on any Bone Pile within 3 tiles.',
      color: '#524943',      // Aged charcoal bone
      colorLight: '#7A7068',
      colorAccent: '#69A390', // Tarnished verdigris
      emblem: 'skull',
      roster: ['skel_sovereign', 'skel_guard', 'skel_reaper', 'skel_archer', 'skel_thrall', 'skel_thrall']
    }
  };

  CC.FACTION_ORDER = ['men', 'elves', 'dwarves', 'orcs', 'skeletons'];

  // Unit definitions
  CC.UNITS = {
    // --- ELVES ---
    elf_sovereign: {
      id: 'elf_sovereign', faction: 'elves', name: 'Stag-Lord', role: 'Sovereign',
      isSovereign: true, hp: 7, move: 3, atk: 3, minRange: 1, maxRange: 1, armor: 0,
      traitName: 'Sidestep', traitDesc: 'After attacking, may step 1 tile onto an open square.',
      sprite: 'elf_king', sidestep: true
    },
    elf_longbow: {
      id: 'elf_longbow', faction: 'elves', name: 'Yew Longbow', role: 'Archer',
      isSovereign: false, hp: 4, move: 2, atk: 2, minRange: 2, maxRange: 3, armor: 0,
      traitName: 'Arcing Shot', traitDesc: 'Fires at Range 2–3 (up to 4 from High Ground).',
      sprite: 'elf_archer'
    },
    elf_blade: {
      id: 'elf_blade', faction: 'elves', name: 'Briar-Blade', role: 'Skirmisher',
      isSovereign: false, hp: 5, move: 3, atk: 2, minRange: 1, maxRange: 1, armor: 0,
      traitName: 'Hit & Fade', traitDesc: 'Swift 3-tile stride; may sidestep 1 tile after attacking.',
      sprite: 'elf_blade', sidestep: true
    },
    elf_warden: {
      id: 'elf_warden', faction: 'elves', name: 'Grove Warden', role: 'Vanguard',
      isSovereign: false, hp: 6, move: 2, atk: 2, minRange: 1, maxRange: 2, armor: 0,
      traitName: 'Vine Snare', traitDesc: 'Attacks up to Range 2 and Pulls the target 1 tile closer.',
      sprite: 'elf_warden', pull: 1
    },

    // --- DWARVES ---
    dwarf_sovereign: {
      id: 'dwarf_sovereign', faction: 'dwarves', name: 'Thane Ironhand', role: 'Sovereign',
      isSovereign: true, hp: 9, move: 2, atk: 3, minRange: 1, maxRange: 1, armor: 1,
      traitName: 'Anvil Blow', traitDesc: 'Base 1 Armor. Strikes Shove the target 1 tile back.',
      sprite: 'dwarf_king', shove: 1
    },
    dwarf_shield: {
      id: 'dwarf_shield', faction: 'dwarves', name: 'Shieldbearer', role: 'Bulwark',
      isSovereign: false, hp: 7, move: 2, atk: 2, minRange: 1, maxRange: 1, armor: 1,
      traitName: 'Iron Wall', traitDesc: 'Base 1 Armor. Attacks Shove the target 1 tile back.',
      sprite: 'dwarf_shield', shove: 1
    },
    dwarf_sapper: {
      id: 'dwarf_sapper', faction: 'dwarves', name: 'Kiln Sapper', role: 'Artillery',
      isSovereign: false, hp: 5, move: 2, atk: 2, minRange: 1, maxRange: 2, armor: 0,
      traitName: 'Blast Keg', traitDesc: 'Deals 2 dmg to target + 1 splash dmg to foes adjacent to target, and Shoves target 1 tile.',
      sprite: 'dwarf_sapper', shove: 1, splash: 1
    },
    dwarf_arbalest: {
      id: 'dwarf_arbalest', faction: 'dwarves', name: 'Quarrel Arbalest', role: 'Marksman',
      isSovereign: false, hp: 5, move: 2, atk: 3, minRange: 2, maxRange: 2, armor: 0,
      traitName: 'Armor-Piercer', traitDesc: 'Heavy bolt ignores Armor and Shoves target 1 tile.',
      sprite: 'dwarf_arbalest', shove: 1, pierce: true
    },

    // --- MEN ---
    men_sovereign: {
      id: 'men_sovereign', faction: 'men', name: 'High Marshal', role: 'Sovereign',
      isSovereign: true, hp: 8, move: 2, atk: 3, minRange: 1, maxRange: 1, armor: 1,
      traitName: 'Rallying Strike', traitDesc: 'Base 1 Armor. Attacking heals adjacent allies 1 HP.',
      sprite: 'men_king', rallyHeal: 1
    },
    men_lancer: {
      id: 'men_lancer', faction: 'men', name: 'Pennon Lancer', role: 'Cavalry',
      isSovereign: false, hp: 6, move: 3, atk: 2, minRange: 1, maxRange: 1, armor: 0,
      traitName: 'Couch Lance', traitDesc: 'Moving 2+ tiles before striking grants +1 ATK and Shoves target 1 tile.',
      sprite: 'men_lancer', chargeBonus: true
    },
    men_halberd: {
      id: 'men_halberd', faction: 'men', name: 'Halberdier', role: 'Polearm',
      isSovereign: false, hp: 6, move: 2, atk: 2, minRange: 1, maxRange: 2, armor: 0,
      traitName: 'Long Reach', traitDesc: 'Strikes foes 1 or 2 tiles away (counts as melee for Flanking).',
      sprite: 'men_halberd', meleeReach: true
    },
    men_crossbow: {
      id: 'men_crossbow', faction: 'men', name: 'Pavise Crossbow', role: 'Marksman',
      isSovereign: false, hp: 4, move: 2, atk: 2, minRange: 2, maxRange: 3, armor: 0,
      traitName: 'Pinning Bolt', traitDesc: '+1 ATK against targets that are adjacent to any of your allies.',
      sprite: 'men_crossbow', rangedFlank: true
    },

    // --- ORCS ---
    orc_sovereign: {
      id: 'orc_sovereign', faction: 'orcs', name: 'Warchief Grusk', role: 'Sovereign',
      isSovereign: true, hp: 9, move: 2, atk: 4, minRange: 1, maxRange: 1, armor: 0,
      traitName: 'Sundering Blow', traitDesc: 'Brutal 4 ATK that Shoves target 1 tile.',
      sprite: 'orc_king', shove: 1
    },
    orc_cleaver: {
      id: 'orc_cleaver', faction: 'orcs', name: 'Tusk Cleaver', role: 'Bruiser',
      isSovereign: false, hp: 6, move: 2, atk: 3, minRange: 1, maxRange: 1, armor: 0,
      traitName: 'Wild Sweep', traitDesc: 'Deals 1 splash damage to enemy units adjacent to the target.',
      sprite: 'orc_cleaver', splash: 1
    },
    orc_boar: {
      id: 'orc_boar', faction: 'orcs', name: 'Boar-Rider', role: 'Raider',
      isSovereign: false, hp: 6, move: 3, atk: 2, minRange: 1, maxRange: 1, armor: 0,
      traitName: 'Trample', traitDesc: 'Fast 3-tile charge; always Shoves target 1 tile.',
      sprite: 'orc_boar', shove: 1
    },
    orc_slinger: {
      id: 'orc_slinger', faction: 'orcs', name: 'Skull-Slinger', role: 'Skirmisher',
      isSovereign: false, hp: 4, move: 2, atk: 2, minRange: 2, maxRange: 2, armor: 0,
      traitName: 'Heavy Stone', traitDesc: 'Ranged hurl that Shoves target 1 tile.',
      sprite: 'orc_slinger', shove: 1
    },

    // --- SKELETONS ---
    skel_sovereign: {
      id: 'skel_sovereign', faction: 'skeletons', name: 'Ossuary Lich', role: 'Sovereign',
      isSovereign: true, hp: 7, move: 2, atk: 2, minRange: 1, maxRange: 2, armor: 0,
      traitName: 'Soul-Hook & Raise', traitDesc: 'Pulls target 1 tile on hit. May instead Raise a Bone Pile within 3 tiles into a Thrall.',
      sprite: 'skel_king', pull: 1, canRaise: true
    },
    skel_guard: {
      id: 'skel_guard', faction: 'skeletons', name: 'Bone Guard', role: 'Line',
      isSovereign: false, hp: 5, move: 2, atk: 2, minRange: 1, maxRange: 1, armor: 1,
      traitName: 'Hollow Ribs', traitDesc: 'Base 1 Armor. Immune to Flank bonus damage.',
      sprite: 'skel_guard', noFlank: true
    },
    skel_reaper: {
      id: 'skel_reaper', faction: 'skeletons', name: 'Scythe Reaper', role: 'Assassin',
      isSovereign: false, hp: 5, move: 3, atk: 3, minRange: 1, maxRange: 1, armor: 0,
      traitName: 'Hooked Blade', traitDesc: 'Deadly 3 ATK; Pulls target 1 tile.',
      sprite: 'skel_reaper', pull: 1
    },
    skel_archer: {
      id: 'skel_archer', faction: 'skeletons', name: 'Bone Archer', role: 'Archer',
      isSovereign: false, hp: 4, move: 2, atk: 2, minRange: 2, maxRange: 3, armor: 0,
      traitName: 'Dry Volley', traitDesc: 'Range 2–3 skeletal bowman.',
      sprite: 'skel_archer'
    },
    skel_thrall: {
      id: 'skel_thrall', faction: 'skeletons', name: 'Bone Thrall', role: 'Swarm',
      isSovereign: false, hp: 3, move: 2, atk: 2, minRange: 1, maxRange: 1, armor: 0,
      traitName: 'Clattering Tide', traitDesc: 'Expendable flanker. Drops a Bone Pile when slain.',
      sprite: 'skel_thrall'
    }
  };

  // Map legend:
  // '.' meadow | 'r' road | 'f' forest | 'h' hill | 'R' ridge | 'w' water | 'd' ford | '#' wall | 'C' cairn (elev 1) | 'H' cairn on hill (elev 2)
  CC.MAPS = [
    {
      id: 'three_fords',
      name: 'Three-Ford Crossing',
      subtitle: 'A braided creek splits two terraced meadows. Control the river cairns or drown foes in the current.',
      size: 8,
      grid: [
        '..f..h..',
        '.rrr.hh.',
        'f.rC..f.',
        'wwdwwdww',
        'wwdwwdww',
        '.f..Cr.f',
        '.hh.rrr.',
        '..h..f..'
      ],
      // Extra central cairn? Let's make sure every map has 3 Cairns!
      // Wait: let's adjust row 3/4 so there's a central island Cairn too!
      gridFixed: [
        '..f..h..',
        '.rrr.hh.',
        'f.rC..f.',
        'wwdw#dww',
        'wwdCwdww',
        '.f..Cr.f',
        '.hh.rrr.',
        '..h..f..'
      ],
      spawnsP1: [[1,6],[2,6],[3,6],[1,7],[4,7],[2,7]], // Bottom-left / South
      spawnsP2: [[6,1],[5,1],[4,1],[6,0],[3,0],[5,0]]  // Top-right / North
    },
    {
      id: 'salt_quarry',
      name: 'The Salt Quarry',
      subtitle: 'Stepped limestone terraces around a sunken central pit. High ground rules every lane.',
      size: 8,
      gridFixed: [
        'hh....ff',
        'h.r..r.f',
        '.rrH#rr.',
        '..h..h..',
        '..hC.h..',
        '.rr#Hrr.',
        'f.r..r.h',
        'ff....hh'
      ],
      spawnsP1: [[2,6],[3,6],[4,6],[1,6],[5,6],[3,7]],
      spawnsP2: [[5,1],[4,1],[3,1],[6,1],[2,1],[4,0]]
    },
    {
      id: 'bramble_steps',
      name: 'Bramble Steps',
      subtitle: 'Timbered flanks and a twin-ridge spine. Ambushers thrive in the woods; hammers hold the stones.',
      size: 8,
      gridFixed: [
        'ff.hh.ff',
        'f..h...f',
        '.fC#R.f.',
        '..h.hC..',
        '..Ch.h..',
        '.f.R#Cf.',
        'f...h..f',
        'ff.hh.ff'
      ],
      spawnsP1: [[2,7],[3,7],[4,7],[5,7],[3,6],[4,6]],
      spawnsP2: [[5,0],[4,0],[3,0],[2,0],[4,1],[3,1]]
    },
    {
      id: 'old_mill',
      name: 'Old Mill Causeway',
      subtitle: 'A narrow stone causeway over millponds. Every shove threatens a fatal plunge.',
      size: 8,
      gridFixed: [
        'ww.rr.ww',
        'w..rr..w',
        '.fCrrCf.',
        'ww.hr.ww',
        'ww.rh.ww',
        '.fCrrCf.',
        'w..rr..w',
        'ww.rr.ww'
      ],
      // Note: 4 cairns here — makes races extra tense!
      spawnsP1: [[3,7],[4,7],[2,6],[5,6],[3,6],[4,6]],
      spawnsP2: [[4,0],[3,0],[5,1],[2,1],[4,1],[3,1]]
    }
  ];

  // Clean up Three-Ford grid so all maps use `grid`
  CC.MAPS.forEach(m => {
    if (m.gridFixed) {
      m.grid = m.gridFixed;
      delete m.gridFixed;
    }
  });

  // Handcrafted Tactical Trials (Puzzles: Win in 1 Turn!)
  CC.TRIALS = [
    {
      id: 'trial_drown',
      name: 'Trial I: The Millpond Plunge',
      difficulty: 'Apprentice',
      objective: 'Slay the Orc Warchief in 1 Turn (2 Orders).',
      hint: 'Shoving a foe into Deep Water deals +2 Drown damage, and Flanking adds +1!',
      orders: 2,
      p1Faction: 'dwarves',
      p2Faction: 'orcs',
      grid: [
        'wwwwwwww',
        'ww....ww',
        'ww.hh.ww',
        'ww.rr.ww',
        'ww.rr.ww',
        'ww....ww',
        'wwwwwwww',
        'wwwwwwww'
      ],
      units: [
        { team: 0, defId: 'dwarf_sovereign', x: 3, y: 4, hp: 9 },
        { team: 0, defId: 'dwarf_shield',    x: 4, y: 3, hp: 7 },
        { team: 1, defId: 'orc_sovereign',   x: 2, y: 3, hp: 5 }
      ]
      // Solution: Shieldbearer steps to (3,3) or Thane steps to (3,3) -> Shove Orc west into water at (1,3)!
      // Thane from (3,3) attacks (2,3): 3 base + 1 Flank? Wait: if Shieldbearer moves to (2,4), Thane moves to (3,3) and attacks (2,3):
      // 3 Base + 1 Flank = 4 + 2 Drown (shoved to 1,3 water!) = 6 dmg >= 5 HP! Even just Thane moving to (3,3) and shoving deals 3 + 2 Drown = 5 dmg! Let's make Orc HP 6 so you MUST set up Flank OR High Ground!
    },
    {
      id: 'trial_crunch',
      name: 'Trial II: Between Rock and Hammer',
      difficulty: 'Tactician',
      objective: 'Slay the High Marshal in 1 Turn (2 Orders).',
      hint: 'Combine High Ground (+1), Flank (+1), and a Shove into the Ruined Pillar (+1 Crunch).',
      orders: 2,
      p1Faction: 'orcs',
      p2Faction: 'men',
      grid: [
        '........',
        '..####..',
        '..h..f..',
        '..r#r...',
        '..r.r...',
        '....h...',
        '........',
        '........'
      ],
      units: [
        { team: 0, defId: 'orc_sovereign', x: 2, y: 4, hp: 9 },
        { team: 0, defId: 'orc_boar',      x: 4, y: 5, hp: 6 },
        { team: 1, defId: 'men_sovereign', x: 3, y: 4, hp: 6 }
      ]
      // Note: Men Sovereign has 1 Armor!
      // Boar-Rider moves to (4,4) and attacks (3,4) -> 2 Base + 1 Flank - 1 Armor = 2 dmg, shoves (3,4) west into Orc Sovereign at (2,4) -> +1 Crunch! (3 dmg total, Marshal at 3 HP).
      // Then Warchief (from 2,4 or stepping to 2,3? Wait if Boar shoved Marshal into Warchief, Marshal stays at 3,4).
      // Then Warchief attacks (3,4) from (2,4): 4 Base + 1 Flank - 1 Armor = 4 dmg -> Kills Marshal!
      // Even cooler: if Warchief climbs to (2,2) hill? No, (3,3) is a pillar! If Warchief is at (3,5) and shoves north into pillar (3,3)! Let's place Marshal at (3,4), pillar at (3,3), Warchief at (2,5), Boar at (4,5)!
    },
    {
      id: 'trial_bloodrush',
      name: 'Trial III: Red Tusk Momentum',
      difficulty: 'Tactician',
      objective: 'Use Oath of Blood-Rush to slay the Elf Stag-Lord in 1 Turn (1 Starting Order!).',
      hint: 'Slaying the wounded Longbow refunds +1 Order via Blood-Rush—use it to finish the Stag-Lord!',
      orders: 1,
      p1Faction: 'orcs',
      p2Faction: 'elves',
      grid: [
        '........',
        '.ff..ff.',
        '.f.hh.f.',
        '...rr...',
        '...rr...',
        '..h..h..',
        '........',
        '........'
      ],
      units: [
        { team: 0, defId: 'orc_cleaver',   x: 3, y: 4, hp: 6 },
        { team: 0, defId: 'orc_sovereign', x: 4, y: 4, hp: 9 },
        { team: 1, defId: 'elf_longbow',   x: 3, y: 3, hp: 2 },
        { team: 1, defId: 'elf_sovereign', x: 4, y: 3, hp: 5 }
      ]
      // Solution: Cleaver strikes Longbow at (3,3): kills Longbow (2 HP) AND splashes 1 dmg onto Stag-Lord (5 -> 4 HP) AND triggers Blood-Rush (+1 Order)!
      // Then Warchief strikes Stag-Lord at (4,3): 4 Base + 1 Flank = 5 dmg -> Slays Stag-Lord!
    },
    {
      id: 'trial_cairn_pull',
      name: 'Trial IV: The Lich\'s Hook',
      difficulty: 'Grandmaster',
      objective: 'Slay the Dwarf Thane in 1 Turn (2 Orders).',
      hint: 'Dwarves cannot be pulled off High Ground, but the Thane stands on a Meadow! Pull him into your Reaper\'s Flank.',
      orders: 2,
      p1Faction: 'skeletons',
      p2Faction: 'dwarves',
      grid: [
        '........',
        '....w...',
        '..r.w...',
        '..r.#...',
        '..r.r...',
        '..h.r...',
        '........',
        '........'
      ],
      units: [
        { team: 0, defId: 'skel_sovereign', x: 2, y: 5, hp: 7 },
        { team: 0, defId: 'skel_reaper',    x: 4, y: 5, hp: 5 },
        { team: 1, defId: 'dwarf_sovereign',x: 2, y: 3, hp: 4 }
      ]
      // Thane at (2,3) has 4 HP and 1 Armor.
      // Lich at (2,5) is on Hill (elev 2)! Lich attacks Thane at (2,3) (range 2): 2 Base + 1 High Ground - 1 Armor = 2 dmg, AND Pulls Thane to (2,4)! (Thane now 2 HP at 2,4).
      // Reaper at (4,5) has Move 3: moves to (3,4) adjacent to Thane (2,4), attacks: 3 Base + 1 Flank (Lich is at 2,5!) - 1 Armor = 3 dmg -> Slays Thane!
    }
  ];

  // Refine Trial I HP to 6 so Flank + Drown is required!
  CC.TRIALS[0].units[2].hp = 6;
  // Refine Trial II positions so Pillar crunch works cleanly
  CC.TRIALS[1].units = [
    { team: 0, defId: 'orc_sovereign', x: 2, y: 5, hp: 9 },
    { team: 0, defId: 'orc_boar',      x: 4, y: 5, hp: 6 },
    { team: 1, defId: 'men_sovereign', x: 3, y: 4, hp: 7 }
  ];
  // Check Trial II math:
  // Order 1: Boar-Rider moves to (4,4), attacks Marshal (3,4): 2 Base - 1 Armor = 1 dmg, Shoves Marshal west to (2,4).
  // Wait — let's make it even cleaner:
  // Order 1: Boar-Rider moves to (4,4) (adjacent to 3,4). Wait if Boar attacks, it shoves Marshal away from pillar (3,3).
  // Better: Order 1: Warchief moves to (3,5), attacks Marshal (3,4) -> 4 Base - 1 Armor = 3 dmg, Shoves Marshal NORTH into Pillar (3,3) -> +1 Crunch! Marshal takes 4 dmg (7 -> 3 HP) and stays at (3,4).
  // Order 2: Boar-Rider moves to (4,4), attacks Marshal (3,4) -> 2 Base + 1 Flank (Warchief at 3,5) - 1 Armor = 2 dmg, Shoves Marshal west to (2,4). That's 6 dmg total. So set Marshal HP = 6!
  CC.TRIALS[1].units[2].hp = 6;

})(window.CC);
