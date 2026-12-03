/* ==========================================================================
   CAIRN & CROWN — Main Controller, UI Wiring & Game Loops
   ========================================================================== */
(function (CC) {
  'use strict';

  const engine = new CC.GameEngine();
  const canvas = document.getElementById('boardCanvas');
  const renderer = new CC.IsoRenderer(canvas, engine);

  // Setup state
  const config = {
    mode: 'ai',
    p1Faction: 'men',
    p2Faction: 'orcs',
    mapIndex: 0,
    trialIndex: 0,
    difficulty: 'captain'
  };

  let matchStarted = false;
  let aiBusy = false;
  let aiTimerIds = [];
  let selectedUnitId = null;

  // Camera drag state
  let isPanning = false;
  let panStart = { x: 0, y: 0, px: 0, py: 0 };

  // --- DOM References ---
  const el = {
    setupModal: document.getElementById('setupModal'),
    rulesModal: document.getElementById('rulesModal'),
    handoffModal: document.getElementById('handoffModal'),
    victoryModal: document.getElementById('victoryModal'),

    modeList: document.getElementById('modeList'),
    standardConfig: document.getElementById('standardConfig'),
    trialConfig: document.getElementById('trialConfig'),
    difficultyBlock: document.getElementById('difficultyBlock'),
    p1PickerLabel: document.getElementById('p1PickerLabel'),
    p2PickerLabel: document.getElementById('p2PickerLabel'),
    p1FactionGrid: document.getElementById('p1FactionGrid'),
    p2FactionGrid: document.getElementById('p2FactionGrid'),
    p1FactionDetail: document.getElementById('p1FactionDetail'),
    p2FactionDetail: document.getElementById('p2FactionDetail'),
    mapGrid: document.getElementById('mapGrid'),
    trialGrid: document.getElementById('trialGrid'),
    diffRow: document.getElementById('diffRow'),

    btnStartMatch: document.getElementById('btnStartMatch'),
    btnResumeMatch: document.getElementById('btnResumeMatch'),
    btnOpenRulesFromMenu: document.getElementById('btnOpenRulesFromMenu'),
    btnCloseRules: document.getElementById('btnCloseRules'),
    btnHandoffReady: document.getElementById('btnHandoffReady'),
    handoffTitle: document.getElementById('handoffTitle'),
    handoffSub: document.getElementById('handoffSub'),

    p1Swatch: document.getElementById('p1Swatch'),
    p1Name: document.getElementById('p1Name'),
    p1Sub: document.getElementById('p1Sub'),
    p1Seals: document.getElementById('p1Seals'),
    p2Swatch: document.getElementById('p2Swatch'),
    p2Name: document.getElementById('p2Name'),
    p2Sub: document.getElementById('p2Sub'),
    p2Seals: document.getElementById('p2Seals'),
    turnDot: document.getElementById('turnDot'),
    turnLabel: document.getElementById('turnLabel'),
    orderTokens: document.getElementById('orderTokens'),

    trialStrip: document.getElementById('trialStrip'),
    trialTag: document.getElementById('trialTag'),
    trialObj: document.getElementById('trialObj'),
    trialHint: document.getElementById('trialHint'),

    inspTitle: document.getElementById('inspTitle'),
    inspRole: document.getElementById('inspRole'),
    inspStats: document.getElementById('inspStats'),
    inspBody: document.getElementById('inspBody'),
    inspOath: document.getElementById('inspOath'),
    inspTerrainName: document.getElementById('inspTerrainName'),
    inspTerrainElev: document.getElementById('inspTerrainElev'),

    chronicleBox: document.getElementById('chronicleBox'),
    btnLog: document.getElementById('btnLog'),
    btnSkipSidestep: document.getElementById('btnSkipSidestep'),
    btnRetryTrial: document.getElementById('btnRetryTrial'),
    btnEndTurn: document.getElementById('btnEndTurn'),

    btnRotateL: document.getElementById('btnRotateL'),
    btnRotateR: document.getElementById('btnRotateR'),
    btnUndo: document.getElementById('btnUndo'),
    btnRules: document.getElementById('btnRules'),
    btnMute: document.getElementById('btnMute'),
    btnMenu: document.getElementById('btnMenu'),

    victoryKicker: document.getElementById('victoryKicker'),
    victoryTitle: document.getElementById('victoryTitle'),
    victoryDesc: document.getElementById('victoryDesc'),
    btnVicUndo: document.getElementById('btnVicUndo'),
    btnVicMenu: document.getElementById('btnVicMenu'),
    btnVicRematch: document.getElementById('btnVicRematch')
  };

  // --- Setup Folio Rendering ---
  function renderSetupUI() {
    // Mode buttons
    el.modeList.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === config.mode);
    });

    const isTrial = config.mode === 'trial';
    el.standardConfig.style.display = isTrial ? 'none' : 'block';
    el.trialConfig.style.display = isTrial ? 'block' : 'none';
    el.difficultyBlock.style.display = (config.mode === 'ai' || config.mode === 'spectator') ? 'block' : 'none';

    if (config.mode === 'otb') {
      el.p1PickerLabel.textContent = 'South Warband (Player 1)';
      el.p2PickerLabel.textContent = 'North Warband (Player 2)';
    } else if (config.mode === 'spectator') {
      el.p1PickerLabel.textContent = 'South Warband (Automaton I)';
      el.p2PickerLabel.textContent = 'North Warband (Automaton II)';
    } else {
      el.p1PickerLabel.textContent = 'South Warband (You)';
      el.p2PickerLabel.textContent = 'North Warband (Automaton)';
    }

    // Faction grids
    renderFactionGrid(el.p1FactionGrid, config.p1Faction, (fid) => {
      config.p1Faction = fid;
      renderSetupUI();
    });
    renderFactionGrid(el.p2FactionGrid, config.p2Faction, (fid) => {
      config.p2Faction = fid;
      renderSetupUI();
    });

    const f1 = CC.FACTIONS[config.p1Faction];
    const f2 = CC.FACTIONS[config.p2Faction];
    el.p1FactionDetail.innerHTML = `<strong>${f1.banner}</strong> — <em>${f1.oathName}:</em> ${f1.oathDesc}`;
    el.p2FactionDetail.innerHTML = `<strong>${f2.banner}</strong> — <em>${f2.oathName}:</em> ${f2.oathDesc}`;

    // Map grid
    el.mapGrid.innerHTML = '';
    CC.MAPS.forEach((m, idx) => {
      const card = document.createElement('button');
      card.className = 'choice-card' + (idx === config.mapIndex ? ' selected' : '');
      card.innerHTML = `<strong>${m.name}</strong><span>${m.subtitle}</span>`;
      card.onclick = () => { config.mapIndex = idx; renderSetupUI(); };
      el.mapGrid.appendChild(card);
    });

    // Trial grid
    el.trialGrid.innerHTML = '';
    CC.TRIALS.forEach((tr, idx) => {
      const card = document.createElement('button');
      card.className = 'choice-card' + (idx === config.trialIndex ? ' selected' : '');
      card.innerHTML = `<strong>${tr.name} (${tr.difficulty})</strong><span>${tr.objective}</span>`;
      card.onclick = () => { config.trialIndex = idx; renderSetupUI(); };
      el.trialGrid.appendChild(card);
    });

    // Difficulty buttons
    el.diffRow.querySelectorAll('.choice-card').forEach(btn => {
      btn.classList.toggle('selected', btn.dataset.diff === config.difficulty);
    });

    el.btnResumeMatch.style.display = matchStarted ? 'inline-flex' : 'none';
  }

  function renderFactionGrid(container, selectedId, onPick) {
    container.innerHTML = '';
    for (const fid of CC.FACTION_ORDER) {
      const f = CC.FACTIONS[fid];
      const chip = document.createElement('button');
      chip.className = 'faction-chip' + (fid === selectedId ? ' selected' : '');
      chip.innerHTML = `<div class="faction-bar" style="background:${f.color}"></div><span class="faction-chip-name">${f.name}</span>`;
      chip.onclick = () => onPick(fid);
      container.appendChild(chip);
    }
  }

  // --- Match Initialization ---
  function clearAITimers() {
    aiTimerIds.forEach(id => clearTimeout(id));
    aiTimerIds = [];
    aiBusy = false;
  }

  function startMatch() {
    clearAITimers();
    el.setupModal.classList.add('hidden');
    el.victoryModal.classList.add('hidden');
    el.handoffModal.classList.add('hidden');

    if (config.mode === 'trial') {
      const tr = CC.TRIALS[config.trialIndex];
      engine.initMatch({ mode: 'trial', trial: tr });
    } else {
      engine.initMatch({
        mode: config.mode,
        p1Faction: config.p1Faction,
        p2Faction: config.p2Faction,
        map: CC.MAPS[config.mapIndex],
        aiDifficulty: config.difficulty
      });
    }

    matchStarted = true;
    selectedUnitId = null;
    renderer.resetCamera();
    renderer.rotation = 0;
    syncSelection();
    syncHUD();

    if (engine.mode === 'spectator') {
      scheduleAITurn();
    }
  }

  // --- Selection & Board Interaction ---
  function isHumanTurn() {
    if (engine.winner || aiBusy) return false;
    if (engine.mode === 'spectator') return false;
    if (engine.mode === 'ai' && engine.currentTeam === 1) return false;
    return true;
  }

  function syncSelection() {
    // If an active unit or sidestep unit exists, lock selection onto it
    if (engine.sidestepUnitId !== null) {
      selectedUnitId = engine.sidestepUnitId;
    } else if (engine.activeUnitId !== null) {
      selectedUnitId = engine.activeUnitId;
    }

    const u = selectedUnitId ? engine.getUnitById(selectedUnitId) : null;
    if (u && engine.canUnitBeActivated(u) && isHumanTurn()) {
      const reach = engine.getReachableTiles(u);
      const atks = engine.getAttackableUnits(u);
      const raises = engine.getRaiseTargets(u);
      renderer.setSelection(u.id, reach, atks, raises);
    } else {
      renderer.setSelection(u ? u.id : null, new Map(), [], []);
    }

    updateInspector(u, renderer.hoverTile);
  }

  function handleTileClick(tx, ty) {
    if (!isHumanTurn()) return;

    const clickedUnit = engine.getUnitAt(tx, ty);
    const selUnit = selectedUnitId ? engine.getUnitById(selectedUnitId) : null;

    // 1. If a unit is selected and can act on clicked tile:
    if (selUnit && engine.canUnitBeActivated(selUnit)) {
      // Attack target?
      const atks = engine.getAttackableUnits(selUnit);
      if (clickedUnit && atks.some(u => u.id === clickedUnit.id)) {
        if (engine.attackUnit(selUnit.id, clickedUnit.id, true)) {
          afterAction();
          return;
        }
      }

      // Raise target?
      const raises = engine.getRaiseTargets(selUnit);
      if (raises.some(t => t.x === tx && t.y === ty)) {
        if (engine.raiseSkeleton(selUnit.id, tx, ty, true)) {
          afterAction();
          return;
        }
      }

      // Move target?
      const reach = engine.getReachableTiles(selUnit);
      if (reach.has(`${tx},${ty}`)) {
        if (engine.moveUnit(selUnit.id, tx, ty, true)) {
          afterAction();
          return;
        }
      }
    }

    // 2. Otherwise, if clicking a unit:
    if (clickedUnit) {
      // If we had an active unit that already spent its order and we click another ready friendly unit, finish the old one cleanly
      if (engine.activeUnitId !== null && engine.activeUnitId !== clickedUnit.id && clickedUnit.team === engine.currentTeam && !clickedUnit.activated && engine.ordersLeft > 0) {
        engine.finishActiveUnit();
      }
      if (engine.sidestepUnitId !== null && clickedUnit.id !== engine.sidestepUnitId) {
        engine.finishActiveUnit();
      }
      selectedUnitId = clickedUnit.id;
      CC.audio.playSelect();
      syncSelection();
      syncHUD();
      return;
    }

    // 3. Clicking empty non-reachable tile deselects (unless mid-sidestep)
    if (engine.activeUnitId === null && engine.sidestepUnitId === null) {
      selectedUnitId = null;
      syncSelection();
    }
  }

  function afterAction() {
    renderer.consumeEvents(engine.events);

    // If active unit finished, clear selection unless it still has a move or attack
    if (engine.activeUnitId === null && engine.sidestepUnitId === null) {
      selectedUnitId = null;
    }

    syncSelection();
    syncHUD();

    if (engine.winner) {
      showVictoryModal();
      return;
    }

    // Auto-hint: if 0 orders left and no active/sidestep unit remains, highlight End Turn
    // (Player can still click Undo or End Turn!)
  }

  function handleEndTurn() {
    if (!isHumanTurn()) return;
    if (engine.winner) return;

    CC.audio.playEndTurn();
    engine.endTurn(true);
    renderer.consumeEvents(engine.events);
    selectedUnitId = null;
    syncSelection();
    syncHUD();

    if (engine.winner) {
      showVictoryModal();
      return;
    }

    if (engine.mode === 'otb') {
      const f = CC.FACTIONS[engine.factions[engine.currentTeam]];
      el.handoffTitle.textContent = `${f.banner} — Turn ${engine.turn}`;
      el.handoffSub.textContent = `Pass control to ${engine.currentTeam === 0 ? 'South (Player 1)' : 'North (Player 2)'}.`;
      el.handoffModal.classList.remove('hidden');
    } else if (engine.mode === 'ai' && engine.currentTeam === 1) {
      scheduleAITurn();
    }
  }

  // --- AI Turn Execution Loop ---
  function scheduleAITurn() {
    if (engine.winner) return;
    aiBusy = true;
    syncHUD();

    const stepAI = () => {
      if (engine.winner) {
        aiBusy = false;
        showVictoryModal();
        return;
      }

      if (engine.ordersLeft <= 0) {
        const tid = setTimeout(() => {
          CC.audio.playEndTurn();
          engine.endTurn(false);
          renderer.consumeEvents(engine.events);
          selectedUnitId = null;
          syncSelection();
          syncHUD();

          if (engine.winner) {
            aiBusy = false;
            showVictoryModal();
            return;
          }
          if (engine.mode === 'spectator') {
            scheduleAITurn();
          } else {
            aiBusy = false;
            syncSelection();
            syncHUD();
          }
        }, 520);
        aiTimerIds.push(tid);
        return;
      }

      const plan = CC.AI.chooseNextOrder(engine, engine.aiDifficulty);
      if (!plan || plan.length === 0) {
        engine.ordersLeft = 0;
        stepAI();
        return;
      }

      // Execute each atomic step in the plan with clean pacing
      let idx = 0;
      const runStep = () => {
        if (engine.winner) {
          aiBusy = false;
          showVictoryModal();
          return;
        }
        if (idx >= plan.length) {
          engine.finishActiveUnit();
          syncSelection();
          syncHUD();
          const tid = setTimeout(stepAI, 460);
          aiTimerIds.push(tid);
          return;
        }

        const st = plan[idx++];
        selectedUnitId = st.unitId;
        if (st.type === 'move') {
          engine.moveUnit(st.unitId, st.x, st.y, false);
        } else if (st.type === 'attack') {
          engine.attackUnit(st.unitId, st.targetId, false);
          if (engine.sidestepUnitId === st.unitId) engine.finishActiveUnit();
        } else if (st.type === 'raise') {
          engine.raiseSkeleton(st.unitId, st.x, st.y, false);
        }

        renderer.consumeEvents(engine.events);
        syncSelection();
        syncHUD();

        const tid = setTimeout(runStep, 480);
        aiTimerIds.push(tid);
      };

      const tid = setTimeout(runStep, 360);
      aiTimerIds.push(tid);
    };

    const startId = setTimeout(stepAI, 450);
    aiTimerIds.push(startId);
  }

  // --- HUD & Inspector Synchronization ---
  function syncHUD() {
    const f0 = CC.FACTIONS[engine.factions[0]];
    const f1 = CC.FACTIONS[engine.factions[1]];

    el.p1Swatch.style.background = f0.color;
    el.p1Name.textContent = f0.banner;
    el.p1Sub.textContent = engine.mode === 'spectator' ? 'South · Automaton' : 'South · Player 1';

    el.p2Swatch.style.background = f1.color;
    el.p2Name.textContent = f1.banner;
    el.p2Sub.textContent = engine.mode === 'otb' ? 'North · Player 2' : 'North · Automaton';

    renderSeals(el.p1Seals, engine.seals[0], engine.sealsToWin);
    renderSeals(el.p2Seals, engine.seals[1], engine.sealsToWin);

    const activeFac = CC.FACTIONS[engine.factions[engine.currentTeam]];
    el.turnDot.style.background = activeFac.color;
    const sideStr = engine.currentTeam === 0 ? 'South' : 'North';
    el.turnLabel.textContent = engine.trial
      ? `${engine.trial.name}`
      : (aiBusy ? `Turn ${engine.turn} · ${sideStr} thinking…` : `Turn ${engine.turn} · ${sideStr}`);

    // Order tokens
    el.orderTokens.innerHTML = '';
    const totalTokens = Math.max(engine.maxOrders, engine.ordersLeft);
    for (let i = 0; i < totalTokens; i++) {
      const tok = document.createElement('span');
      tok.className = 'order-token' + (i < engine.ordersLeft ? ' ready' : '');
      el.orderTokens.appendChild(tok);
    }

    // Trial strip
    if (engine.trial) {
      el.trialStrip.classList.remove('hidden');
      el.trialTag.textContent = engine.trial.difficulty;
      el.trialObj.textContent = engine.trial.objective;
      el.trialHint.textContent = `Hint: ${engine.trial.hint}`;
      el.btnRetryTrial.style.display = 'inline-flex';
      el.p1Seals.style.display = 'none';
      el.p2Seals.style.display = 'none';
    } else {
      el.trialStrip.classList.add('hidden');
      el.btnRetryTrial.style.display = 'none';
      el.p1Seals.style.display = 'flex';
      el.p2Seals.style.display = 'flex';
    }

    // Buttons
    el.btnUndo.disabled = !engine.canUndo() || aiBusy;
    el.btnSkipSidestep.style.display = (engine.sidestepUnitId !== null && isHumanTurn()) ? 'inline-flex' : 'none';
    el.btnEndTurn.disabled = !isHumanTurn() || Boolean(engine.winner);
    el.btnEndTurn.textContent = engine.ordersLeft === 0 && engine.activeUnitId === null && engine.sidestepUnitId === null
      ? 'End Turn ✓'
      : 'End Turn';

    // Chronicle log
    el.chronicleBox.innerHTML = engine.log
      .map(entry => `<div class="chronicle-entry">[T${entry.turn}] ${entry.text}</div>`)
      .join('');
  }

  function renderSeals(container, count, max) {
    container.innerHTML = '';
    for (let i = 0; i < max; i++) {
      const pip = document.createElement('span');
      pip.className = 'seal-pip' + (i < count ? ' filled' : '');
      container.appendChild(pip);
    }
  }

  function updateInspector(selectedUnit, hoverCoords) {
    const hoverUnit = hoverCoords ? engine.getUnitAt(hoverCoords.x, hoverCoords.y) : null;
    const u = hoverUnit || selectedUnit;
    const tile = hoverCoords ? engine.getTile(hoverCoords.x, hoverCoords.y) : (u ? engine.getTile(u.x, u.y) : null);

    if (u) {
      const def = engine.getDef(u);
      const fac = CC.FACTIONS[u.faction];
      const armor = engine.getEffectiveArmor(u);
      const rng = engine.getEffectiveRange(u);
      const mv = engine.getEffectiveMove(u);

      el.inspTitle.textContent = def.name;
      el.inspRole.textContent = `${fac.name} · ${def.role}`;
      el.inspStats.style.display = 'flex';
      el.inspStats.innerHTML = `
        <span class="stat-cell">HP <strong>${u.hp}/${u.maxHp}</strong></span>
        <span class="stat-cell">ATK <strong>${def.atk}</strong></span>
        <span class="stat-cell">MV <strong>${mv}</strong></span>
        <span class="stat-cell">RNG <strong>${rng.min === rng.max ? rng.max : rng.min + '–' + rng.max}</strong></span>
        ${armor > 0 ? `<span class="stat-cell">ARM <strong>${armor}</strong></span>` : ''}
      `;
      el.inspBody.innerHTML = `<strong>${def.traitName}:</strong> ${def.traitDesc}`;
      el.inspOath.style.display = 'block';
      el.inspOath.innerHTML = `<em>${fac.oathName}:</em> ${fac.oathDesc}`;
    } else if (tile) {
      const info = CC.TERRAIN_INFO[tile.type];
      el.inspTitle.textContent = info.name;
      el.inspRole.textContent = `Elevation ${tile.elev}`;
      el.inspStats.style.display = 'none';
      el.inspBody.textContent = info.desc + (tile.bonePile ? ' Contains a Bone Pile (Lich may Raise a Thrall here).' : '');
      el.inspOath.style.display = 'none';
    } else {
      el.inspTitle.textContent = 'Select a Figure';
      el.inspRole.textContent = 'Tabletop';
      el.inspStats.style.display = 'none';
      el.inspBody.textContent = 'Click any ready figure on your side to move or strike. Hover an enemy to see exact damage & shove forecasts.';
      el.inspOath.style.display = 'none';
    }

    if (tile) {
      const info = CC.TERRAIN_INFO[tile.type];
      el.inspTerrainName.textContent = `${info.name}${tile.bonePile ? ' · Bone Pile' : ''}`;
      el.inspTerrainElev.textContent = `Elev ${tile.elev}`;
    } else {
      el.inspTerrainName.textContent = 'Terrain: —';
      el.inspTerrainElev.textContent = 'Elev —';
    }
  }

  function showVictoryModal() {
    clearAITimers();
    const w = engine.winner;
    if (!w) return;

    if (w.reason === 'trial_fail') {
      el.victoryKicker.textContent = 'Tactical Trial Incomplete';
      el.victoryTitle.textContent = 'Orders Exhausted';
      el.victoryDesc.textContent = 'The enemy Sovereign still stands. Rewind your last move or retry the Trial from the start!';
      el.btnVicUndo.style.display = 'inline-flex';
      el.btnVicRematch.textContent = 'Retry Trial';
    } else if (engine.trial) {
      CC.audio.playVictory();
      el.victoryKicker.textContent = 'Tactical Trial Mastered';
      el.victoryTitle.textContent = `${engine.trial.name} Solved!`;
      el.victoryDesc.textContent = 'Crisp execution. Ready for the next puzzle?';
      el.btnVicUndo.style.display = 'none';
      el.btnVicRematch.textContent = config.trialIndex < CC.TRIALS.length - 1 ? 'Next Trial →' : 'Replay Trial';
    } else {
      CC.audio.playVictory();
      const winFac = CC.FACTIONS[engine.factions[w.team]];
      const side = w.team === 0 ? 'South' : 'North';
      el.victoryKicker.textContent = `Victory on Turn ${engine.turn}`;
      el.victoryTitle.textContent = `${winFac.banner} Triumphs!`;
      el.victoryDesc.textContent = w.reason === 'cairns'
        ? `${side} claimed 5 Sacred Cairn Seals and secured the field.`
        : `${side} slew the rival Sovereign and broke the enemy line.`;
      el.btnVicUndo.style.display = 'none';
      el.btnVicRematch.textContent = 'Rematch';
    }

    el.victoryModal.classList.remove('hidden');
  }

  // --- Event Listeners ---
  el.modeList.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-btn');
    if (!btn) return;
    config.mode = btn.dataset.mode;
    renderSetupUI();
  });

  el.diffRow.addEventListener('click', (e) => {
    const btn = e.target.closest('.choice-card');
    if (!btn) return;
    config.difficulty = btn.dataset.diff;
    renderSetupUI();
  });

  el.btnStartMatch.onclick = () => startMatch();
  el.btnResumeMatch.onclick = () => el.setupModal.classList.add('hidden');
  el.btnMenu.onclick = () => {
    renderSetupUI();
    el.setupModal.classList.remove('hidden');
  };

  el.btnRules.onclick = () => el.rulesModal.classList.remove('hidden');
  el.btnOpenRulesFromMenu.onclick = () => el.rulesModal.classList.remove('hidden');
  el.btnCloseRules.onclick = () => el.rulesModal.classList.add('hidden');

  el.btnHandoffReady.onclick = () => el.handoffModal.classList.add('hidden');
  el.btnEndTurn.onclick = () => handleEndTurn();

  el.btnSkipSidestep.onclick = () => {
    if (!isHumanTurn()) return;
    engine.finishActiveUnit();
    selectedUnitId = null;
    syncSelection();
    syncHUD();
  };

  el.btnRetryTrial.onclick = () => startMatch();

  el.btnUndo.onclick = () => {
    if (aiBusy) return;
    if (engine.undo()) {
      el.victoryModal.classList.add('hidden');
      selectedUnitId = engine.activeUnitId || engine.sidestepUnitId || null;
      syncSelection();
      syncHUD();
    }
  };

  el.btnRotateL.onclick = () => { renderer.rotate(-1); CC.audio.playSelect(); };
  el.btnRotateR.onclick = () => { renderer.rotate(1); CC.audio.playSelect(); };

  el.btnMute.onclick = () => {
    const muted = CC.audio.toggleMute();
    el.btnMute.textContent = muted ? 'Muted' : 'SFX';
  };

  el.btnLog.onclick = () => {
    el.chronicleBox.classList.toggle('collapsed');
  };

  el.btnVicUndo.onclick = () => {
    if (engine.undo()) {
      el.victoryModal.classList.add('hidden');
      selectedUnitId = engine.activeUnitId || engine.sidestepUnitId || null;
      syncSelection();
      syncHUD();
    }
  };

  el.btnVicMenu.onclick = () => {
    el.victoryModal.classList.add('hidden');
    renderSetupUI();
    el.setupModal.classList.remove('hidden');
  };

  el.btnVicRematch.onclick = () => {
    if (engine.trial && engine.winner && engine.winner.reason !== 'trial_fail' && config.trialIndex < CC.TRIALS.length - 1) {
      config.trialIndex++;
    }
    startMatch();
  };

  // --- Canvas Pointer & Keyboard Controls ---
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2 || e.button === 1) {
      isPanning = true;
      panStart = { x: e.clientX, y: e.clientY, px: renderer.panX, py: renderer.panY };
      canvas.style.cursor = 'grabbing';
    } else if (e.button === 0) {
      const rect = canvas.getBoundingClientRect();
      const tile = renderer.pickTile(e.clientX - rect.left, e.clientY - rect.top);
      if (tile) handleTileClick(tile.x, tile.y);
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (isPanning) {
      renderer.panX = panStart.px + (e.clientX - panStart.x);
      renderer.panY = panStart.py + (e.clientY - panStart.y);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const picked = renderer.pickTile(px, py);
    const changed = (picked?.x !== renderer.hoverTile?.x) || (picked?.y !== renderer.hoverTile?.y);
    renderer.hoverTile = picked;
    if (changed) {
      const selUnit = selectedUnitId ? engine.getUnitById(selectedUnitId) : null;
      updateInspector(selUnit, picked);
    }
    canvas.style.cursor = picked ? 'pointer' : 'default';
  });

  window.addEventListener('mouseup', () => {
    if (isPanning) {
      isPanning = false;
      canvas.style.cursor = 'default';
    }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    renderer.zoom = Math.max(0.55, Math.min(1.8, renderer.zoom + delta));
  }, { passive: false });

  // Mobile Touch Controls: 1-finger tap to select/act, 1-finger drag to pan, 2-finger pinch to zoom
  let touchState = { active: false, panning: false, pinching: false, startX: 0, startY: 0, panX: 0, panY: 0, pinchDist: 0, startZoom: 1 };

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      touchState = {
        active: true,
        panning: false,
        pinching: false,
        startX: t.clientX,
        startY: t.clientY,
        panX: renderer.panX,
        panY: renderer.panY,
        pinchDist: 0,
        startZoom: renderer.zoom,
      };
    } else if (e.touches.length === 2) {
      e.preventDefault();
      const [a, b] = e.touches;
      touchState.pinching = true;
      touchState.panning = true;
      touchState.pinchDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      touchState.startZoom = renderer.zoom;
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    if (!touchState.active) return;
    if (e.touches.length === 2 && touchState.pinching) {
      e.preventDefault();
      const [a, b] = e.touches;
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (touchState.pinchDist > 10) {
        renderer.zoom = Math.max(0.55, Math.min(1.8, touchState.startZoom * (dist / touchState.pinchDist)));
      }
      return;
    }
    if (e.touches.length === 1 && !touchState.pinching) {
      const t = e.touches[0];
      const dx = t.clientX - touchState.startX;
      const dy = t.clientY - touchState.startY;
      if (!touchState.panning && Math.hypot(dx, dy) > 10) {
        touchState.panning = true;
      }
      if (touchState.panning) {
        e.preventDefault();
        renderer.panX = touchState.panX + dx;
        renderer.panY = touchState.panY + dy;
      }
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    if (!touchState.active) return;
    if (e.touches.length === 0) {
      if (!touchState.panning && !touchState.pinching && e.changedTouches.length === 1) {
        e.preventDefault();
        const t = e.changedTouches[0];
        const rect = canvas.getBoundingClientRect();
        const tile = renderer.pickTile(t.clientX - rect.left, t.clientY - rect.top);
        renderer.hoverTile = tile;
        if (tile) handleTileClick(tile.x, tile.y);
      }
      touchState.active = false;
      touchState.panning = false;
      touchState.pinching = false;
    }
  }, { passive: false });

  canvas.addEventListener('touchcancel', () => {
    touchState.active = false;
    touchState.panning = false;
    touchState.pinching = false;
  });

  window.addEventListener('keydown', (e) => {
    if (!el.setupModal.classList.contains('hidden') || !el.rulesModal.classList.contains('hidden')) {
      if (e.key === 'Escape') {
        el.rulesModal.classList.add('hidden');
        if (matchStarted) el.setupModal.classList.add('hidden');
      }
      return;
    }
    if (e.key === 'q' || e.key === 'Q') renderer.rotate(-1);
    else if (e.key === 'e' || e.key === 'E') renderer.rotate(1);
    else if (e.key === 'z' || e.key === 'Z') el.btnUndo.click();
    else if (e.key === ' ') { e.preventDefault(); handleEndTurn(); }
    else if (e.key === 'r' || e.key === 'R') renderer.resetCamera();
  });

  // --- Main Render Loop ---
  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    renderer.update(dt);
    renderer.render();
    requestAnimationFrame(frame);
  }

  // Boot with a live preview diorama rendered behind the Setup Folio!
  engine.initMatch({
    mode: 'ai',
    p1Faction: 'men',
    p2Faction: 'orcs',
    map: CC.MAPS[0],
    aiDifficulty: 'captain'
  });
  renderSetupUI();
  syncHUD();
  requestAnimationFrame(frame);
})(window.CC);
