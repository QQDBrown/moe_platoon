/* ==========================================================================
   CAIRN & CROWN — Tactical AI (Squire / Captain / Grandmaster)
   Simulates legal activations using the deterministic GameEngine.
   ========================================================================== */
window.CC = window.CC || {};

(function (CC) {
  'use strict';

  function evaluateBoard(engine, team) {
    const enemy = 1 - team;
    if (engine.winner) {
      if (engine.winner.team === team) return 100000;
      return -100000;
    }

    let score = 0;

    // 1. Cairn Seals & Cairn Control
    score += engine.seals[team] * 48;
    score -= engine.seals[enemy] * 52;
    const cairns = engine.getCairnCounts();
    score += cairns[team] * 34;
    score -= cairns[enemy] * 36;

    // 2. Unit material, HP, Sovereign safety, High Ground, Cairn proximity
    const myUnits = engine.units.filter(u => u.hp > 0 && u.team === team);
    const enemyUnits = engine.units.filter(u => u.hp > 0 && u.team === enemy);

    const cairnTiles = [];
    for (let y = 0; y < engine.size; y++) {
      for (let x = 0; x < engine.size; x++) {
        if (engine.grid[y][x].type === 'cairn') cairnTiles.push(engine.grid[y][x]);
      }
    }

    const enemySov = enemyUnits.find(u => engine.getDef(u).isSovereign);

    for (const u of myUnits) {
      const def = engine.getDef(u);
      const tile = engine.getTile(u.x, u.y);
      const baseVal = def.isSovereign ? 160 : 45;
      score += baseVal + u.hp * (def.isSovereign ? 16 : 9);

      // High ground bonus
      if (tile.elev >= 2) score += 9;
      if (tile.type === 'forest' && u.faction === 'elves') score += 7;
      if (tile.type === 'cairn') score += 14;

      // Danger check for Sovereign: penalize being next to water or heavily surrounded
      if (def.isSovereign) {
        const adjEnemies = engine.getAdjacentUnits(u.x, u.y, enemy).length;
        if (u.hp <= 4) score -= adjEnemies * 26;
        else score -= adjEnemies * 8;
      }

      // Distance toward nearest uncontrolled cairn or enemy sovereign
      let bestDist = 12;
      for (const ct of cairnTiles) {
        if (ct.cairnOwner !== team) {
          const d = engine.manhattan(u.x, u.y, ct.x, ct.y);
          if (d < bestDist) bestDist = d;
        }
      }
      if (enemySov) {
        const dSov = engine.manhattan(u.x, u.y, enemySov.x, enemySov.y);
        if (dSov < bestDist) bestDist = dSov;
      }
      score += Math.max(0, 8 - bestDist) * (def.isSovereign ? 1.5 : 3.2);
    }

    for (const u of enemyUnits) {
      const def = engine.getDef(u);
      const tile = engine.getTile(u.x, u.y);
      const baseVal = def.isSovereign ? 160 : 45;
      score -= baseVal + u.hp * (def.isSovereign ? 16 : 9);
      if (tile.elev >= 2) score -= 7;
      if (tile.type === 'cairn') score -= 12;
    }

    return score;
  }

  // Generate candidate single-Order plans for one ready unit:
  // Each plan is an array of atomic steps: { type: 'move'|'attack'|'raise', unitId, x, y, targetId }
  function generateUnitPlans(sim, unit) {
    const plans = [];
    const baseSnap = sim.cloneState();

    // Option A: Attack from current position (then optionally move)
    const immediateAttacks = sim.getAttackableUnits(unit);
    for (const target of immediateAttacks) {
      plans.push([{ type: 'attack', unitId: unit.id, targetId: target.id }]);
    }

    // Option B: Raise from current position
    const immediateRaises = sim.getRaiseTargets(unit);
    for (const bt of immediateRaises) {
      plans.push([{ type: 'raise', unitId: unit.id, x: bt.x, y: bt.y }]);
    }

    // Option C: Move to a reachable tile, then optionally Attack or Raise
    const reachable = sim.getReachableTiles(unit);
    // Prune move-only destinations slightly if huge, keeping high-value tiles (cairns, hills, near enemies)
    const reachList = Array.from(reachable.values());

    for (const dest of reachList) {
      // Simulate moving there
      sim.restoreState(baseSnap);
      if (!sim.moveUnit(unit.id, dest.x, dest.y, false)) continue;

      const movedUnit = sim.getUnitById(unit.id);
      if (!movedUnit) continue;

      const attacksAfter = sim.getAttackableUnits(movedUnit);
      for (const target of attacksAfter) {
        plans.push([
          { type: 'move', unitId: unit.id, x: dest.x, y: dest.y },
          { type: 'attack', unitId: unit.id, targetId: target.id }
        ]);
      }

      const raisesAfter = sim.getRaiseTargets(movedUnit);
      for (const bt of raisesAfter) {
        plans.push([
          { type: 'move', unitId: unit.id, x: dest.x, y: dest.y },
          { type: 'raise', unitId: unit.id, x: bt.x, y: bt.y }
        ]);
      }

      // Pure reposition move
      plans.push([{ type: 'move', unitId: unit.id, x: dest.x, y: dest.y }]);
    }

    sim.restoreState(baseSnap);
    return plans;
  }

  function applyPlan(sim, plan) {
    for (const step of plan) {
      if (sim.winner) break;
      if (step.type === 'move') {
        sim.moveUnit(step.unitId, step.x, step.y, false);
      } else if (step.type === 'attack') {
        sim.attackUnit(step.unitId, step.targetId, false);
        // Auto-finish sidestep if AI doesn't explicitly sidestep
        if (sim.sidestepUnitId === step.unitId) {
          sim.finishActiveUnit();
        }
      } else if (step.type === 'raise') {
        sim.raiseSkeleton(step.unitId, step.x, step.y, false);
      }
    }
    sim.finishActiveUnit();
  }

  function chooseNextOrder(liveEngine, difficulty = 'captain') {
    const team = liveEngine.currentTeam;
    if (liveEngine.ordersLeft <= 0 || liveEngine.winner) return null;

    const sim = new CC.GameEngine();
    sim.restoreState(liveEngine.cloneState());
    sim.finishActiveUnit();

    const readyUnits = sim.units.filter(u => u.hp > 0 && u.team === team && !u.activated);
    if (readyUnits.length === 0) return null;

    const snap0 = sim.cloneState();
    const candidates = [];

    for (const u of readyUnits) {
      const plans = generateUnitPlans(sim, u);
      for (const plan of plans) {
        sim.restoreState(snap0);
        applyPlan(sim, plan);
        let score = evaluateBoard(sim, team);

        // Slight bonus for actually dealing damage or taking cairns so AI is decisive
        if (plan.some(s => s.type === 'attack')) score += 6;
        if (plan.some(s => s.type === 'raise')) score += 18;

        candidates.push({ plan, score, stateAfter: sim.cloneState() });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);

    // Squire: pick randomly among top 5 with slight noise
    if (difficulty === 'squire') {
      const pool = candidates.slice(0, Math.min(5, candidates.length));
      return pool[Math.floor(Math.random() * pool.length)].plan;
    }

    // Grandmaster: if 2+ orders remain, beam-search top 8 first-orders + best follow-up second-order!
    if (difficulty === 'grandmaster' && liveEngine.ordersLeft >= 2) {
      const beam = candidates.slice(0, Math.min(8, candidates.length));
      let bestBeam = beam[0];
      let bestCombined = -Infinity;

      for (const item of beam) {
        sim.restoreState(item.stateAfter);
        if (sim.winner && sim.winner.team === team) {
          return item.plan;
        }
        if (sim.ordersLeft <= 0) {
          if (item.score > bestCombined) {
            bestCombined = item.score;
            bestBeam = item;
          }
          continue;
        }

        // Evaluate best 2nd order
        const nextReady = sim.units.filter(u => u.hp > 0 && u.team === team && !u.activated);
        const snap1 = sim.cloneState();
        let best2nd = item.score;

        for (const u2 of nextReady) {
          const plans2 = generateUnitPlans(sim, u2);
          // Limit inner loop slightly for speed
          for (let i = 0; i < plans2.length; i++) {
            sim.restoreState(snap1);
            applyPlan(sim, plans2[i]);
            const sc2 = evaluateBoard(sim, team);
            if (sc2 > best2nd) best2nd = sc2;
          }
        }

        if (best2nd > bestCombined) {
          bestCombined = best2nd;
          bestBeam = item;
        }
      }
      return bestBeam.plan;
    }

    // Captain: pick best (with tiny tie-break jitter among top 2 within 3 points)
    if (candidates.length > 1 && candidates[0].score - candidates[1].score <= 2.5) {
      return candidates[Math.random() < 0.7 ? 0 : 1].plan;
    }
    return candidates[0].plan;
  }

  CC.AI = {
    chooseNextOrder,
    evaluateBoard
  };
})(window.CC);
