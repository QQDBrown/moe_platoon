/* ==========================================================================
   CAIRN & CROWN — Deterministic Rules Engine
   ========================================================================== */
window.CC = window.CC || {};

(function (CC) {
  'use strict';

  const DIRS = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 }
  ];

  function charToTile(ch, x, y) {
    switch (ch) {
      case 'w': return { x, y, type: 'water',  elev: 0, cairnOwner: -1, bonePile: false };
      case 'd': return { x, y, type: 'ford',   elev: 0, cairnOwner: -1, bonePile: false };
      case 'r': return { x, y, type: 'road',   elev: 1, cairnOwner: -1, bonePile: false };
      case 'f': return { x, y, type: 'forest', elev: 1, cairnOwner: -1, bonePile: false };
      case 'h': return { x, y, type: 'hill',   elev: 2, cairnOwner: -1, bonePile: false };
      case 'R': return { x, y, type: 'ridge',  elev: 3, cairnOwner: -1, bonePile: false };
      case '#': return { x, y, type: 'wall',   elev: 2, cairnOwner: -1, bonePile: false };
      case 'C': return { x, y, type: 'cairn',  elev: 1, cairnOwner: -1, bonePile: false };
      case 'H': return { x, y, type: 'cairn',  elev: 2, cairnOwner: -1, bonePile: false };
      default:  return { x, y, type: 'meadow', elev: 1, cairnOwner: -1, bonePile: false };
    }
  }

  class GameEngine {
    constructor() {
      this.size = 8;
      this.grid = [];
      this.units = [];
      this.nextUnitId = 1;

      this.mode = 'ai'; // 'ai' | 'otb' | 'trial' | 'spectator'
      this.aiDifficulty = 'captain'; // 'squire' | 'captain' | 'grandmaster'
      this.trial = null;
      this.map = null;

      this.factions = ['men', 'orcs'];
      this.turn = 1;
      this.currentTeam = 0; // 0 = P1 (South), 1 = P2 (North)
      this.ordersLeft = 1;
      this.maxOrders = 2;
      this.bloodRushUsed = false;

      this.seals = [0, 0];
      this.sealsToWin = 5;

      this.activeUnitId = null;     // Unit currently spending an Order
      this.sidestepUnitId = null;   // Elf unit with pending 1-tile post-attack sidestep
      this.winner = null;           // null | { team: 0|1, reason: 'sovereign'|'cairns'|'trial_fail' }

      this.log = [];
      this.history = [];            // Undo stack of serialized states
      this.events = [];             // Visual/audio animation events emitted by last action
    }

    initMatch(opts) {
      this.mode = opts.mode || 'ai';
      this.aiDifficulty = opts.aiDifficulty || 'captain';
      this.trial = opts.trial || null;
      this.map = opts.map || CC.MAPS[0];
      this.factions = [opts.p1Faction || 'men', opts.p2Faction || 'orcs'];

      this.turn = 1;
      this.currentTeam = 0;
      this.seals = [0, 0];
      this.sealsToWin = 5;
      this.bloodRushUsed = false;
      this.activeUnitId = null;
      this.sidestepUnitId = null;
      this.winner = null;
      this.nextUnitId = 1;
      this.log = [];
      this.history = [];
      this.events = [];

      const rawGrid = this.trial ? this.trial.grid : this.map.grid;
      this.size = rawGrid.length;
      this.grid = [];
      for (let y = 0; y < this.size; y++) {
        const row = [];
        for (let x = 0; x < this.size; x++) {
          row.push(charToTile(rawGrid[y][x], x, y));
        }
        this.grid.push(row);
      }

      this.units = [];
      if (this.trial) {
        this.factions = [this.trial.p1Faction, this.trial.p2Faction];
        this.ordersLeft = this.trial.orders;
        this.maxOrders = this.trial.orders;
        for (const u of this.trial.units) {
          this.spawnUnit(u.team, u.defId, u.x, u.y, u.hp);
        }
        this.addLog(`Trial begun: ${this.trial.objective}`);
      } else {
        this.ordersLeft = 1; // P1 gets 1 Order on Turn 1 for fair tempo
        this.maxOrders = 2;
        this.spawnFactionRoster(0, this.factions[0], this.map.spawnsP1);
        this.spawnFactionRoster(1, this.factions[1], this.map.spawnsP2);
        this.addLog(`${CC.FACTIONS[this.factions[0]].banner} vs ${CC.FACTIONS[this.factions[1]].banner} at ${this.map.name}.`);
        this.addLog(`Turn 1: First side receives 1 Order to balance opening tempo.`);
      }

      this.applyTurnStartPassives(0);
    }

    spawnFactionRoster(team, factionId, spawns) {
      const roster = CC.FACTIONS[factionId].roster;
      for (let i = 0; i < roster.length && i < spawns.length; i++) {
        const [x, y] = spawns[i];
        this.spawnUnit(team, roster[i], x, y);
      }
    }

    spawnUnit(team, defId, x, y, hpOverride) {
      const def = CC.UNITS[defId];
      const unit = {
        id: this.nextUnitId++,
        team,
        defId,
        faction: def.faction,
        x,
        y,
        hp: hpOverride != null ? hpOverride : def.hp,
        maxHp: def.hp,
        facing: team === 0 ? -1 : 1, // -1 = NE/NW (up), 1 = SE/SW (down)
        activated: false,
        hasMoved: false,
        hasActed: false,
        movedDist: 0,
        bonusMove: 0
      };
      this.units.push(unit);
      // Claim cairn if spawned on one
      const tile = this.getTile(x, y);
      if (tile && tile.type === 'cairn') {
        tile.cairnOwner = team;
      }
      return unit;
    }

    // --- Serialization for Undo & AI Simulation ---
    cloneState() {
      return {
        size: this.size,
        grid: this.grid.map(row => row.map(t => ({ ...t }))),
        units: this.units.map(u => ({ ...u })),
        nextUnitId: this.nextUnitId,
        factions: [...this.factions],
        turn: this.turn,
        currentTeam: this.currentTeam,
        ordersLeft: this.ordersLeft,
        maxOrders: this.maxOrders,
        bloodRushUsed: this.bloodRushUsed,
        seals: [...this.seals],
        activeUnitId: this.activeUnitId,
        sidestepUnitId: this.sidestepUnitId,
        winner: this.winner ? { ...this.winner } : null
      };
    }

    restoreState(snap) {
      this.size = snap.size;
      this.grid = snap.grid.map(row => row.map(t => ({ ...t })));
      this.units = snap.units.map(u => ({ ...u }));
      this.nextUnitId = snap.nextUnitId;
      this.factions = [...snap.factions];
      this.turn = snap.turn;
      this.currentTeam = snap.currentTeam;
      this.ordersLeft = snap.ordersLeft;
      this.maxOrders = snap.maxOrders;
      this.bloodRushUsed = snap.bloodRushUsed;
      this.seals = [...snap.seals];
      this.activeUnitId = snap.activeUnitId;
      this.sidestepUnitId = snap.sidestepUnitId;
      this.winner = snap.winner ? { ...snap.winner } : null;
    }

    pushUndo() {
      this.history.push(this.cloneState());
      if (this.history.length > 40) this.history.shift();
    }

    canUndo() {
      return this.history.length > 0 && this.mode !== 'spectator';
    }

    undo() {
      if (!this.canUndo()) return false;
      const snap = this.history.pop();
      this.restoreState(snap);
      this.events = [];
      this.addLog('Rewound previous order.');
      return true;
    }

    addLog(text) {
      this.log.unshift({ turn: this.turn, team: this.currentTeam, text });
      if (this.log.length > 40) this.log.pop();
    }

    // --- Queries ---
    inBounds(x, y) {
      return x >= 0 && y >= 0 && x < this.size && y < this.size;
    }

    getTile(x, y) {
      if (!this.inBounds(x, y)) return null;
      return this.grid[y][x];
    }

    getUnitAt(x, y) {
      return this.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
    }

    getUnitById(id) {
      return this.units.find(u => u.id === id && u.hp > 0) || null;
    }

    getDef(unit) {
      return CC.UNITS[unit.defId];
    }

    getAdjacentUnits(x, y, teamFilter = null) {
      const res = [];
      for (const d of DIRS) {
        const u = this.getUnitAt(x + d.dx, y + d.dy);
        if (u && (teamFilter === null || u.team === teamFilter)) {
          res.push(u);
        }
      }
      return res;
    }

    manhattan(x1, y1, x2, y2) {
      return Math.abs(x1 - x2) + Math.abs(y1 - y2);
    }

    getEffectiveArmor(unit) {
      const def = this.getDef(unit);
      let armor = def.armor || 0;
      const tile = this.getTile(unit.x, unit.y);
      // Elf Oath of the Canopy: +1 Armor in Forest
      if (unit.faction === 'elves' && tile && tile.type === 'forest') {
        armor += 1;
      }
      // Dwarf Oath of the Anvil: +1 Armor when adjacent to another Dwarf
      if (unit.faction === 'dwarves') {
        const adjAllies = this.getAdjacentUnits(unit.x, unit.y, unit.team);
        if (adjAllies.some(a => a.id !== unit.id && a.faction === 'dwarves')) {
          armor += 1;
        }
      }
      return armor;
    }

    getEffectiveMove(unit) {
      return this.getDef(unit).move + (unit.bonusMove || 0);
    }

    getEffectiveRange(unit) {
      const def = this.getDef(unit);
      const tile = this.getTile(unit.x, unit.y);
      let maxR = def.maxRange;
      // High Ground gives +1 range to ranged units (maxRange >= 2 and not meleeReach)
      if (tile && tile.elev >= 2 && def.maxRange >= 2 && !def.meleeReach) {
        maxR += 1;
      }
      return { min: def.minRange, max: maxR };
    }

    canUnitBeActivated(unit) {
      if (!unit || unit.hp <= 0 || this.winner) return false;
      if (unit.team !== this.currentTeam) return false;
      if (this.sidestepUnitId !== null) return unit.id === this.sidestepUnitId;
      if (this.activeUnitId !== null) return unit.id === this.activeUnitId;
      return !unit.activated && this.ordersLeft > 0;
    }

    // --- Movement BFS ---
    getReachableTiles(unit) {
      if (!unit || unit.hp <= 0) return new Map();

      // Special case: Elf post-attack sidestep (1 open orthogonal tile)
      if (this.sidestepUnitId === unit.id) {
        const map = new Map();
        const curTile = this.getTile(unit.x, unit.y);
        for (const d of DIRS) {
          const nx = unit.x + d.dx;
          const ny = unit.y + d.dy;
          const nt = this.getTile(nx, ny);
          if (!nt || !CC.TERRAIN_INFO[nt.type].passable) continue;
          if (nt.elev - curTile.elev > 1) continue;
          if (this.getUnitAt(nx, ny)) continue;
          map.set(`${nx},${ny}`, { x: nx, y: ny, cost: 1, path: [{ x: unit.x, y: unit.y }, { x: nx, y: ny }] });
        }
        return map;
      }

      if (unit.hasMoved) return new Map();

      const maxMove = this.getEffectiveMove(unit);
      const bestCost = new Map();
      const parent = new Map();
      const startKey = `${unit.x},${unit.y}`;
      bestCost.set(startKey, 0);

      const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
      while (queue.length > 0) {
        queue.sort((a, b) => a.cost - b.cost);
        const cur = queue.shift();
        const curKey = `${cur.x},${cur.y}`;
        if (cur.cost > bestCost.get(curKey)) continue;

        const curTile = this.getTile(cur.x, cur.y);
        for (const d of DIRS) {
          const nx = cur.x + d.dx;
          const ny = cur.y + d.dy;
          const nt = this.getTile(nx, ny);
          if (!nt || !CC.TERRAIN_INFO[nt.type].passable) continue;
          if (nt.elev - curTile.elev > 1) continue; // Max climb 1 elevation

          const occ = this.getUnitAt(nx, ny);
          if (occ && occ.team !== unit.team) continue; // Cannot pass through enemies

          let stepCost = CC.TERRAIN_INFO[nt.type].moveCost;
          if (nt.type === 'forest' && unit.faction === 'elves') stepCost = 1;

          const nextCost = cur.cost + stepCost;
          if (nextCost > maxMove) continue;

          const nKey = `${nx},${ny}`;
          if (!bestCost.has(nKey) || nextCost < bestCost.get(nKey)) {
            bestCost.set(nKey, nextCost);
            parent.set(nKey, curKey);
            queue.push({ x: nx, y: ny, cost: nextCost });
          }
        }
      }

      const reachable = new Map();
      for (const [key, cost] of bestCost.entries()) {
        if (key === startKey) continue;
        const [x, y] = key.split(',').map(Number);
        if (this.getUnitAt(x, y)) continue; // Cannot end on ally
        // Reconstruct path
        const path = [];
        let ck = key;
        while (ck) {
          const [px, py] = ck.split(',').map(Number);
          path.unshift({ x: px, y: py });
          ck = parent.get(ck);
        }
        reachable.set(key, { x, y, cost, path });
      }
      return reachable;
    }

    // --- Attack & Raise Targets ---
    getAttackableUnits(unit) {
      if (!unit || unit.hp <= 0 || unit.hasActed || this.sidestepUnitId !== null) return [];
      const { min, max } = this.getEffectiveRange(unit);
      const targets = [];
      for (const other of this.units) {
        if (other.hp <= 0 || other.team === unit.team) continue;
        const dist = this.manhattan(unit.x, unit.y, other.x, other.y);
        if (dist >= min && dist <= max) {
          targets.push(other);
        }
      }
      return targets;
    }

    getRaiseTargets(unit) {
      if (!unit || unit.hp <= 0 || unit.hasActed || this.sidestepUnitId !== null) return [];
      const def = this.getDef(unit);
      if (!def.canRaise) return [];
      const res = [];
      for (let y = 0; y < this.size; y++) {
        for (let x = 0; x < this.size; x++) {
          const t = this.grid[y][x];
          if (t.bonePile && !this.getUnitAt(x, y)) {
            const dist = this.manhattan(unit.x, unit.y, x, y);
            if (dist >= 1 && dist <= 3) {
              res.push(t);
            }
          }
        }
      }
      return res;
    }

    // --- Deterministic Combat Preview ---
    previewAttack(attacker, target) {
      const aDef = this.getDef(attacker);
      const tDef = this.getDef(target);
      const aTile = this.getTile(attacker.x, attacker.y);
      const tTile = this.getTile(target.x, target.y);
      const dist = this.manhattan(attacker.x, attacker.y, target.x, target.y);

      let baseDmg = aDef.atk;
      let highGroundBonus = (aTile.elev > tTile.elev) ? 1 : 0;

      // Flank bonus: another friendly unit adjacent to target
      const adjAlliesToTarget = this.getAdjacentUnits(target.x, target.y, attacker.team)
        .filter(u => u.id !== attacker.id);
      const isMeleeOrFlankCapable = (aDef.maxRange === 1 || aDef.meleeReach || aDef.rangedFlank);
      let flankBonus = (isMeleeOrFlankCapable && adjAlliesToTarget.length > 0 && !tDef.noFlank) ? 1 : 0;

      // Men Sovereign Oath of the Banner: +1 ATK if adjacent to any ally
      let bannerBonus = 0;
      if (attacker.defId === 'men_sovereign') {
        const adjToMarshal = this.getAdjacentUnits(attacker.x, attacker.y, attacker.team);
        if (adjToMarshal.length > 0) bannerBonus = 1;
      }

      // Men Lancer Couch Lance: +1 ATK & Shove if moved 2+ tiles this activation
      let chargeBonus = (aDef.chargeBonus && attacker.movedDist >= 2) ? 1 : 0;

      // Armor mitigation
      const rawArmor = aDef.pierce ? 0 : this.getEffectiveArmor(target);
      const rawAttack = baseDmg + highGroundBonus + flankBonus + bannerBonus + chargeBonus;
      const directDmg = Math.max(1, rawAttack - rawArmor);

      // Displacement (Shove or Pull)
      const doesShove = Boolean(aDef.shove || (aDef.chargeBonus && attacker.movedDist >= 2));
      const doesPull = Boolean(aDef.pull && dist >= 2);
      let displaceType = doesShove ? 'shove' : (doesPull ? 'pull' : 'none');
      let shoveDir = null;
      let shoveResult = 'none';
      let shoveDest = null;
      let shoveBonusDmg = 0;
      let collidedUnit = null;

      if (displaceType !== 'none') {
        const dxRaw = target.x - attacker.x;
        const dyRaw = target.y - attacker.y;
        let dx = 0, dy = 0;
        if (Math.abs(dxRaw) >= Math.abs(dyRaw)) {
          dx = Math.sign(dxRaw);
        } else {
          dy = Math.sign(dyRaw);
        }
        if (displaceType === 'pull') {
          dx = -dx;
          dy = -dy;
        }
        shoveDir = { dx, dy };

        // Check Dwarf Oath of the Anvil immunity
        const dwarfRooted = (target.faction === 'dwarves' && (tTile.type === 'hill' || tTile.type === 'ridge' || tTile.type === 'cairn'));
        if (dwarfRooted) {
          shoveResult = 'immune';
        } else {
          const nx = target.x + dx;
          const ny = target.y + dy;
          const nt = this.getTile(nx, ny);
          if (!nt || nt.type === 'wall' || nt.elev > tTile.elev + 1) {
            shoveResult = 'crunch_wall';
            shoveBonusDmg = 1;
          } else if (nt.type === 'water') {
            shoveResult = 'drown';
            shoveBonusDmg = 2;
            shoveDest = { x: nx, y: ny };
          } else {
            const occ = this.getUnitAt(nx, ny);
            if (occ) {
              shoveResult = 'crunch_unit';
              shoveBonusDmg = 1;
              collidedUnit = occ;
            } else {
              shoveResult = 'move';
              shoveDest = { x: nx, y: ny };
            }
          }
        }
      }

      // Splash damage (Orc Cleaver / Dwarf Sapper)
      const splashTargets = [];
      if (aDef.splash) {
        const adjEnemies = this.getAdjacentUnits(target.x, target.y, target.team);
        for (const e of adjEnemies) {
          if (e.id !== target.id) {
            splashTargets.push({ unit: e, dmg: aDef.splash });
          }
        }
      }

      // Rally Heal (Men Sovereign)
      const healAllies = [];
      if (aDef.rallyHeal) {
        const adjAllies = this.getAdjacentUnits(attacker.x, attacker.y, attacker.team);
        for (const a of adjAllies) {
          if (a.hp < a.maxHp) {
            healAllies.push({ unit: a, amount: aDef.rallyHeal });
          }
        }
      }

      const totalTargetDmg = directDmg + shoveBonusDmg;
      const isLethal = target.hp - totalTargetDmg <= 0;

      return {
        attacker,
        target,
        baseDmg,
        highGroundBonus,
        flankBonus,
        bannerBonus,
        chargeBonus,
        armorMitigation: rawArmor,
        directDmg,
        displaceType,
        shoveDir,
        shoveResult,
        shoveDest,
        shoveBonusDmg,
        collidedUnit,
        splashTargets,
        healAllies,
        totalTargetDmg,
        isLethal
      };
    }

    // --- State Mutating Actions ---
    ensureOrderSpent(unit) {
      if (this.activeUnitId === unit.id) return;
      if (this.activeUnitId !== null) {
        this.finishActiveUnit();
      }
      this.activeUnitId = unit.id;
      this.ordersLeft = Math.max(0, this.ordersLeft - 1);
    }

    finishActiveUnit() {
      if (this.sidestepUnitId !== null) {
        const su = this.getUnitById(this.sidestepUnitId);
        if (su) su.activated = true;
        this.sidestepUnitId = null;
      }
      if (this.activeUnitId !== null) {
        const au = this.getUnitById(this.activeUnitId);
        if (au) au.activated = true;
        this.activeUnitId = null;
      }
    }

    moveUnit(unitId, tx, ty, recordUndo = true) {
      const unit = this.getUnitById(unitId);
      if (!unit || !this.canUnitBeActivated(unit)) return false;

      const reachable = this.getReachableTiles(unit);
      const entry = reachable.get(`${tx},${ty}`);
      if (!entry) return false;

      if (recordUndo) this.pushUndo();
      this.events = [];

      const isSidestep = (this.sidestepUnitId === unit.id);
      if (!isSidestep) {
        this.ensureOrderSpent(unit);
      }

      const fromX = unit.x;
      const fromY = unit.y;
      unit.x = tx;
      unit.y = ty;
      unit.facing = (tx - fromX) + (ty - fromY) >= 0 ? 1 : -1;

      this.events.push({ type: 'move', unitId: unit.id, path: entry.path });

      // Check Cairn capture
      const tile = this.getTile(tx, ty);
      if (tile && tile.type === 'cairn' && tile.cairnOwner !== unit.team) {
        tile.cairnOwner = unit.team;
        this.events.push({ type: 'cairn', x: tx, y: ty, team: unit.team });
        this.addLog(`${this.getDef(unit).name} claimed a Sacred Cairn!`);
      }

      if (isSidestep) {
        this.sidestepUnitId = null;
        unit.activated = true;
        this.activeUnitId = null;
      } else {
        unit.hasMoved = true;
        unit.movedDist = entry.path.length - 1;
        // If unit already acted, finish activation
        if (unit.hasActed) {
          this.finishActiveUnit();
        }
      }

      this.checkTrialFail();
      return true;
    }

    attackUnit(attackerId, targetId, recordUndo = true) {
      const attacker = this.getUnitById(attackerId);
      const target = this.getUnitById(targetId);
      if (!attacker || !target || !this.canUnitBeActivated(attacker)) return false;

      const validTargets = this.getAttackableUnits(attacker);
      if (!validTargets.some(u => u.id === target.id)) return false;

      if (recordUndo) this.pushUndo();
      this.events = [];

      this.ensureOrderSpent(attacker);
      const preview = this.previewAttack(attacker, target);
      const aDef = this.getDef(attacker);
      const tDef = this.getDef(target);

      attacker.facing = (target.x - attacker.x) + (target.y - attacker.y) >= 0 ? 1 : -1;
      attacker.hasActed = true;

      const isRanged = this.manhattan(attacker.x, attacker.y, target.x, target.y) > 1 && !aDef.meleeReach;
      this.events.push({
        type: 'attack',
        attackerId: attacker.id,
        targetId: target.id,
        from: { x: attacker.x, y: attacker.y },
        to: { x: target.x, y: target.y },
        isRanged,
        dmg: preview.directDmg
      });

      // Apply direct damage
      let killsThisAttack = 0;
      target.hp -= preview.directDmg;
      this.events.push({ type: 'floatText', x: target.x, y: target.y, text: `-${preview.directDmg}`, color: '#B43E27' });

      // Apply displacement if target still alive OR even on lethal for dramatic shove!
      if (preview.shoveResult === 'move' && preview.shoveDest) {
        const oldX = target.x, oldY = target.y;
        target.x = preview.shoveDest.x;
        target.y = preview.shoveDest.y;
        this.events.push({ type: 'shove', unitId: target.id, from: { x: oldX, y: oldY }, to: { x: target.x, y: target.y } });
        if (target.hp > 0) {
          const nt = this.getTile(target.x, target.y);
          if (nt && nt.type === 'cairn' && nt.cairnOwner !== target.team) {
            nt.cairnOwner = target.team;
            this.events.push({ type: 'cairn', x: target.x, y: target.y, team: target.team });
          }
        }
      } else if (preview.shoveResult === 'crunch_wall') {
        target.hp -= preview.shoveBonusDmg;
        this.events.push({ type: 'crunch', x: target.x, y: target.y, dir: preview.shoveDir });
        this.events.push({ type: 'floatText', x: target.x, y: target.y, text: `CRUNCH -${preview.shoveBonusDmg}`, color: '#8A2B18' });
      } else if (preview.shoveResult === 'crunch_unit' && preview.collidedUnit) {
        target.hp -= preview.shoveBonusDmg;
        preview.collidedUnit.hp -= 1;
        this.events.push({ type: 'crunch', x: target.x, y: target.y, dir: preview.shoveDir });
        this.events.push({ type: 'floatText', x: target.x, y: target.y, text: `CRUNCH -1`, color: '#8A2B18' });
        this.events.push({ type: 'floatText', x: preview.collidedUnit.x, y: preview.collidedUnit.y, text: `COLLIDE -1`, color: '#8A2B18' });
        if (preview.collidedUnit.hp <= 0) {
          this.handleUnitDeath(preview.collidedUnit);
          killsThisAttack++;
        }
      } else if (preview.shoveResult === 'drown') {
        target.hp -= preview.shoveBonusDmg;
        this.events.push({ type: 'drown', x: preview.shoveDest.x, y: preview.shoveDest.y, unitId: target.id });
        this.events.push({ type: 'floatText', x: target.x, y: target.y, text: `DROWN -${preview.shoveBonusDmg}`, color: '#2B4B6F' });
      } else if (preview.shoveResult === 'immune') {
        this.events.push({ type: 'floatText', x: target.x, y: target.y, text: `ROOTED`, color: '#A86428' });
      }

      // Splash targets
      for (const sp of preview.splashTargets) {
        if (sp.unit.hp > 0) {
          sp.unit.hp -= sp.dmg;
          this.events.push({ type: 'floatText', x: sp.unit.x, y: sp.unit.y, text: `SPLASH -${sp.dmg}`, color: '#B43E27' });
          if (sp.unit.hp <= 0) {
            this.handleUnitDeath(sp.unit);
            killsThisAttack++;
          }
        }
      }

      // Rally Heal
      for (const h of preview.healAllies) {
        h.unit.hp = Math.min(h.unit.maxHp, h.unit.hp + h.amount);
        this.events.push({ type: 'floatText', x: h.unit.x, y: h.unit.y, text: `+${h.amount} HP`, color: '#2E5A44' });
      }

      // Check main target death
      if (target.hp <= 0) {
        this.handleUnitDeath(target);
        killsThisAttack++;
        this.addLog(`${aDef.name} slew ${tDef.name} (${preview.totalTargetDmg} dmg)!`);
      } else {
        this.addLog(`${aDef.name} struck ${tDef.name} for ${preview.totalTargetDmg} dmg.`);
      }

      // Orc Oath of Blood-Rush: +1 Order on first kill each turn
      if (killsThisAttack > 0 && attacker.faction === 'orcs' && !this.bloodRushUsed && !this.winner) {
        this.bloodRushUsed = true;
        this.ordersLeft += 1;
        this.events.push({ type: 'floatText', x: attacker.x, y: attacker.y, text: `BLOOD-RUSH +1 ORDER!`, color: '#A63A26' });
        this.addLog(`Oath of Blood-Rush! Orcs regain +1 Order.`);
      }

      this.checkVictory();

      // Handle Elf Sidestep or activation completion
      if (!this.winner) {
        if (aDef.sidestep && !this.winner) {
          this.sidestepUnitId = attacker.id;
          // If no open sidestep tiles exist, finish immediately
          if (this.getReachableTiles(attacker).size === 0) {
            this.finishActiveUnit();
          }
        } else if (attacker.hasMoved) {
          this.finishActiveUnit();
        }
      }

      this.checkTrialFail();
      return true;
    }

    raiseSkeleton(lichId, tx, ty, recordUndo = true) {
      const lich = this.getUnitById(lichId);
      if (!lich || !this.canUnitBeActivated(lich)) return false;
      const targets = this.getRaiseTargets(lich);
      if (!targets.some(t => t.x === tx && t.y === ty)) return false;

      if (recordUndo) this.pushUndo();
      this.events = [];

      this.ensureOrderSpent(lich);
      lich.hasActed = true;
      const tile = this.getTile(tx, ty);
      tile.bonePile = false;
      const thrall = this.spawnUnit(lich.team, 'skel_thrall', tx, ty);
      thrall.activated = true; // Freshly raised thrall rests until next turn
      this.events.push({ type: 'raise', x: tx, y: ty, unitId: thrall.id });
      this.events.push({ type: 'floatText', x: tx, y: ty, text: `RAISED!`, color: '#2E5A44' });
      this.addLog(`Ossuary Lich raised a Bone Thrall!`);

      if (lich.hasMoved) {
        this.finishActiveUnit();
      }
      return true;
    }

    handleUnitDeath(unit) {
      unit.hp = 0;
      const tile = this.getTile(unit.x, unit.y);
      this.events.push({ type: 'death', unitId: unit.id, x: unit.x, y: unit.y, faction: unit.faction });
      // Skeleton Oath of the Ossuary: drop a Bone Pile
      if (unit.faction === 'skeletons' && tile && CC.TERRAIN_INFO[tile.type].passable) {
        tile.bonePile = true;
      }
    }

    applyTurnStartPassives(team) {
      for (const u of this.units) {
        if (u.hp <= 0) continue;
        u.activated = false;
        u.hasMoved = false;
        u.hasActed = false;
        u.movedDist = 0;
        u.bonusMove = 0;
        if (u.team === team && u.faction === 'men') {
          const adjAllies = this.getAdjacentUnits(u.x, u.y, team);
          if (adjAllies.length > 0) {
            u.bonusMove = 1;
          }
        }
      }
    }

    endTurn(recordUndo = true) {
      if (this.winner) return false;
      if (this.trial) {
        // Ending turn in a 1-turn trial without winning means trial failed
        this.winner = { team: 1, reason: 'trial_fail' };
        return true;
      }

      if (recordUndo) this.history = [];
      this.events = [];
      this.finishActiveUnit();

      this.currentTeam = 1 - this.currentTeam;
      if (this.currentTeam === 0) {
        this.turn += 1;
      }
      this.ordersLeft = 2;
      this.maxOrders = 2;
      this.bloodRushUsed = false;

      this.applyTurnStartPassives(this.currentTeam);

      // Score Cairns controlled by the incoming team!
      let controlled = 0;
      for (let y = 0; y < this.size; y++) {
        for (let x = 0; x < this.size; x++) {
          const t = this.grid[y][x];
          if (t.type === 'cairn' && t.cairnOwner === this.currentTeam) {
            controlled++;
          }
        }
      }
      if (controlled > 0) {
        this.seals[this.currentTeam] = Math.min(this.sealsToWin, this.seals[this.currentTeam] + controlled);
        this.events.push({ type: 'seals', team: this.currentTeam, gained: controlled });
        this.addLog(`${CC.FACTIONS[this.factions[this.currentTeam]].banner} earned +${controlled} Cairn Seal${controlled > 1 ? 's' : ''} (${this.seals[this.currentTeam]}/${this.sealsToWin}).`);
      }

      this.checkVictory();
      return true;
    }

    checkVictory() {
      if (this.winner) return;
      const p1Sov = this.units.find(u => u.team === 0 && u.hp > 0 && this.getDef(u).isSovereign);
      const p2Sov = this.units.find(u => u.team === 1 && u.hp > 0 && this.getDef(u).isSovereign);

      if (!p2Sov) {
        this.winner = { team: 0, reason: 'sovereign' };
        this.addLog(`${CC.FACTIONS[this.factions[0]].banner} won by slaying the enemy Sovereign!`);
        return;
      }
      if (!p1Sov) {
        this.winner = { team: 1, reason: 'sovereign' };
        this.addLog(`${CC.FACTIONS[this.factions[1]].banner} won by slaying the enemy Sovereign!`);
        return;
      }
      if (!this.trial) {
        if (this.seals[0] >= this.sealsToWin) {
          this.winner = { team: 0, reason: 'cairns' };
          this.addLog(`${CC.FACTIONS[this.factions[0]].banner} claimed 5 Cairn Seals and won the field!`);
        } else if (this.seals[1] >= this.sealsToWin) {
          this.winner = { team: 1, reason: 'cairns' };
          this.addLog(`${CC.FACTIONS[this.factions[1]].banner} claimed 5 Cairn Seals and won the field!`);
        }
      }
    }

    checkTrialFail() {
      if (!this.trial || this.winner) return;
      // If 0 orders left and no active unit can still act/move, trial failed
      if (this.ordersLeft > 0) return;
      if (this.sidestepUnitId !== null) return;
      if (this.activeUnitId !== null) {
        const au = this.getUnitById(this.activeUnitId);
        if (au && (!au.hasActed && (this.getAttackableUnits(au).length > 0 || this.getRaiseTargets(au).length > 0))) {
          return;
        }
      }
      this.winner = { team: 1, reason: 'trial_fail' };
    }

    getCairnCounts() {
      const counts = [0, 0, 0]; // [p0, p1, neutral]
      for (let y = 0; y < this.size; y++) {
        for (let x = 0; x < this.size; x++) {
          const t = this.grid[y][x];
          if (t.type === 'cairn') {
            if (t.cairnOwner === 0) counts[0]++;
            else if (t.cairnOwner === 1) counts[1]++;
            else counts[2]++;
          }
        }
      }
      return counts;
    }
  }

  CC.GameEngine = GameEngine;
})(window.CC);
