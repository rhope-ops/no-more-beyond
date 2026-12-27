// Tests for pure standalone gate and navigator rules (nav-gates.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  createGateState,
  serializeGateState,
  restoreGateState,
  hexDistance,
  neveniteCost,
  effectiveNavigators,
  canFold,
  executeFold,
  graduateApprentice,
  foldFleet,
  useRelic,
  recordMixedCrewClue,
  evaluateSecretGates,
  canRecruitAt,
  discoverTether,
  growMothership,
  tickGates,
} from './nav-gates.js';

function makeFixture(settings = {}) {
  return createGateState({
    settings,
    gates: {
      gHome: { system: 'sol', hex: [0, 0, 0], owner: 'exu', defenses: 9 },
      gAlpha: { system: 'alpha', hex: [2, -1, -1], owner: 'exu', defenses: 7 },
      gBeta: { system: 'beta', hex: [1, 1, -2], owner: 'exu', defenses: 6 },
      gSecretExu: { system: 'vault', hex: [4, -2, -2], owner: 'exu', secret: true },
      gSecretGfd: { system: 'crown', hex: [5, -3, -2], owner: 'gfd', secret: true },
      gSecretAsi: { system: 'node', hex: [3, 0, -3], owner: 'asi', secret: true },
      gAsiBlind: { system: 'blind', hex: [6, -1, -5], owner: 'asi', secret: true, asiBlind: true },
      gGlimpse: { system: 'rift', hex: [3, -2, -1], owner: 'nmb', secret: true },
      gLost: { system: 'lost', hex: [8, -4, -4], owner: null, lost: true },
      gLost2: { system: 'lost2', hex: [9, -4, -5], owner: null, lost: true },
      gDemi: { system: 'demi', hex: [10, -5, -5], owner: null, secret: true, lost: true },
    },
    navigators: {
      nMain: { name: 'Vea', faction: 'exu', level: 5, seenGates: ['gHome', 'gAlpha', 'gBeta'] },
      nApp: { name: 'Koi', faction: 'exu', level: 1, isApprentice: true, seenGates: ['gHome'] },
      nElite: { name: 'Sor', faction: 'exu', level: 10, seenGates: ['gHome'], glimpsedGates: ['gGlimpse'] },
      nGreen: { name: 'Ren', faction: 'exu', level: 3, seenGates: ['gHome'], glimpsedGates: ['gGlimpse'] },
      nCap: { name: 'Capt', faction: 'exu', level: 6, isCaptain: true, seenGates: ['gHome', 'gAlpha'] },
      nFleet2: { name: 'Dax', faction: 'exu', level: 4, seenGates: ['gHome', 'gAlpha'] },
      nEmpty: { name: 'Nil', faction: 'exu', level: 4, seenGates: ['gHome'] },
    },
    ships: {
      sLead: { name: 'Lead', faction: 'exu', massTonnes: 30000, hasFolder: true, neveniteKg: 500, gateId: 'gHome', navigatorIds: ['nMain', 'nApp'], captainId: 'nCap', hasXenoRecord: true },
      sFollow: { name: 'Follow', faction: 'exu', massTonnes: 30000, hasFolder: true, neveniteKg: 500, gateId: 'gHome', navigatorIds: ['nFleet2'] },
      sDry: { name: 'Dry', faction: 'exu', massTonnes: 10000, hasFolder: true, neveniteKg: 0, gateId: 'gHome', navigatorIds: ['nFleet2'] },
      sDeep: { name: 'Deep', faction: 'exu', massTonnes: 5000, hasFolder: true, neveniteKg: 200, gateId: null, navigatorIds: ['nMain'] },
      sRemote: { name: 'Remote', faction: 'exu', massTonnes: 5000, hasFolder: true, neveniteKg: 200, gateId: 'gAlpha', navigatorIds: ['nMain'] },
      sNoFolder: { name: 'Local', faction: 'exu', massTonnes: 5000, isFirstShip: true, background: 'custom', gateId: 'gHome', navigatorIds: [] },
      sOfficer: { name: 'Officer', faction: 'exu', massTonnes: 5000, isFirstShip: true, background: 'officer', gateId: 'gHome', navigatorIds: ['nMain'] },
      sReachCap: { name: 'Capital', faction: 'mma', role: 'capital', massTonnes: 40000, hasFolder: true, neveniteKg: 999, gateId: 'gHome', navigatorIds: ['nMain'] },
      sMother: { name: 'Mother', faction: 'mma', role: 'mothership', massTonnes: 48000, hasFolder: true, neveniteKg: 999, gateId: 'gHome', navigatorIds: ['nMain'] },
      sEnemy: { name: 'Raider', owner: 'enemy', faction: 'pir', massTonnes: 8000, hasFolder: true, neveniteKg: 100, gateId: 'gHome', navigatorIds: [] },
      sFaction: { name: 'Npc', owner: 'exu', faction: 'exu', massTonnes: 5000, hasFolder: true, neveniteKg: 500, gateId: 'gHome', navigatorIds: ['nMain'] },
    },
    relics: {
      rDemi: { name: 'Insol Shard', gateId: 'gDemi', demiurge: true },
    },
  });
}

test('nav-gates: gate requires origin presence, seen destination, nevenite, and recharge', () => {
  const s0 = makeFixture({ gateRechargeHours: 0 });
  assert.equal(s0.settings.gateRechargeHours, DEFAULT_SETTINGS.gateRechargeHours);
  assert.equal(canFold(s0, 'sDeep', 'gHome', 'gAlpha').ok, false);
  assert.equal(canFold(s0, 'sDeep', 'gHome', 'gAlpha').code, 'not_at_gate');
  assert.equal(canFold(s0, 'sLead', 'gHome', 'gSecretExu').ok, false);
  assert.equal(canFold(s0, 'sLead', 'gHome', 'gSecretExu').code, 'no_sight');

  const cost = neveniteCost(s0.ships.sLead, s0.gates.gHome, s0.gates.gAlpha, s0.settings);
  const r = executeFold(s0, 'sLead', 'gHome', 'gAlpha', 1);
  assert.ok(r.ok);
  assert.equal(r.arrivalMode, 'near-gate');
  assert.equal(r.arrivalOffsetKm, DEFAULT_SETTINGS.arrivalDistanceKm);
  assert.equal(r.state.ships.sLead.gateId, 'gAlpha');
  assert.equal(r.state.ships.sLead.neveniteKg, 500 - cost);
  assert.equal(r.state.gates.gHome.chargeTonnes, 20000);

  const blocked = canFold(r.state, 'sFollow', 'gHome', 'gAlpha');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'recharging');

  const recharged = tickGates(r.state, 12);
  assert.equal(recharged.gates.gHome.chargeTonnes, 50000);
  assert.equal(canFold(recharged, 'sFollow', 'gHome', 'gAlpha').ok, true);

  // Nevenite shortage checked BEFORE recharge so dry ships fail immediately with no_nevenite.
  const dryCheck = canFold(r.state, 'sDry', 'gHome', 'gAlpha');
  assert.equal(dryCheck.ok, false);
  assert.equal(dryCheck.code, 'no_nevenite');
});

test('nav-gates: apprentice learns multiple gates in sequence before graduation; relic imprints gate', () => {
  const s0 = makeFixture({ apprenticeTripsToQualify: 2 });
  const r1 = executeFold(s0, 'sLead', 'gHome', 'gAlpha', 1);
  assert.ok(r1.ok);
  assert.equal(r1.state.navigators.nApp.isApprentice, true);
  assert.equal(r1.state.navigators.nApp.seenGates.includes('gAlpha'), false);

  const r2 = executeFold(tickGates(r1.state, 12), 'sLead', 'gAlpha', 'gHome', 2);
  const r3 = executeFold(tickGates(r2.state, 12), 'sLead', 'gHome', 'gAlpha', 3);
  assert.ok(r3.ok);
  assert.ok(r3.learned.includes('nApp'));
  assert.ok(r3.state.navigators.nApp.seenGates.includes('gAlpha'));
  // Still an apprentice after learning gAlpha so ride-along learning continues for gBeta.
  assert.equal(r3.state.navigators.nApp.isApprentice, true);

  const r4 = executeFold(tickGates(r3.state, 12), 'sLead', 'gAlpha', 'gBeta', 4);
  const r5 = executeFold(tickGates(r4.state, 12), 'sLead', 'gBeta', 'gHome', 5);
  const r6 = executeFold(tickGates(r5.state, 12), 'sLead', 'gHome', 'gBeta', 6);
  assert.ok(r6.learned.includes('nApp'));
  assert.ok(r6.state.navigators.nApp.seenGates.includes('gBeta'));

  const grad = graduateApprentice(r6.state, 'nApp');
  assert.ok(grad.ok);
  assert.equal(grad.state.navigators.nApp.isApprentice, false);

  // Relic imprints sight of Demiurge gate; single-use blocks second use.
  const rel = useRelic(grad.state, 'nMain', 'rDemi');
  assert.ok(rel.ok);
  assert.ok(rel.state.navigators.nMain.seenGates.includes('gDemi'));
  assert.equal(useRelic(rel.state, 'nFleet2', 'rDemi').ok, false);
  const fueled = createGateState({
    ...tickGates(rel.state, 12),
    ships: { ...rel.state.ships, sLead: { ...rel.state.ships.sLead, neveniteKg: 500 } },
  });
  assert.equal(canFold(fueled, 'sLead', 'gBeta', 'gDemi').ok, true);
});

test('nav-gates: glimpsed gates require elite navigator and every disaster has a real effect (no hull healing)', () => {
  const base = makeFixture();
  const sLow = createGateState({
    ...base,
    ships: { ...base.ships, sLow: { name: 'Low', faction: 'exu', massTonnes: 5000, hasFolder: true, neveniteKg: 500, gateId: 'gHome', navigatorIds: ['nGreen'] } },
  });
  assert.equal(canFold(sLow, 'sLow', 'gHome', 'gGlimpse').code, 'nav_level');

  const sElite = createGateState({
    ...base,
    ships: { ...base.ships, sElite: { name: 'Elite', faction: 'exu', massTonnes: 5000, hasFolder: true, neveniteKg: 500, gateId: 'gHome', hullIntegrity: 0.05, navigatorIds: ['nElite'] } },
  });

  // Check each disaster explicitly (including misjump excluding toGateId and hull_breach never repairing 0.05 -> 0.1).
  for (const kind of ['folder_burnout', 'hull_breach', 'misjump_lost', 'xeno_encounter']) {
    const sKind = createGateState({
      ...sElite,
      settings: { ...sElite.settings, glimpseBaseSuccess: 0, glimpseMaxLevelBonus: 0, glimpseDisasters: [kind] },
      gates: kind === 'misjump_lost' ? { ...sElite.gates, gGlimpse: { ...sElite.gates.gGlimpse, lost: true } } : sElite.gates,
    });
    const res = executeFold(sKind, 'sElite', 'gHome', 'gGlimpse', 7);
    assert.ok(res.ok);
    assert.equal(res.disaster, kind);
    assert.ok(res.state.ships.sElite.heat >= 60);
    if (kind === 'folder_burnout') assert.equal(res.state.ships.sElite.folderDamaged, true);
    if (kind === 'hull_breach') assert.ok(res.state.ships.sElite.hullIntegrity <= 0.05, `hull healed: ${res.state.ships.sElite.hullIntegrity}`);
    if (kind === 'misjump_lost') assert.notEqual(res.to, 'gGlimpse', 'misjump landed at intended lost gate');
    if (kind === 'xeno_encounter') assert.equal(res.state.pendingEvents[0]?.kind, 'xeno_encounter');
  }

  // Seed sweep proves both success (adds gGlimpse to seenGates) and disaster occur.
  let sawSuccess = false;
  let sawDisaster = false;
  for (let seed = 1; seed <= 40; seed++) {
    const res = executeFold(sElite, 'sElite', 'gHome', 'gGlimpse', seed);
    assert.ok(res.ok);
    if (res.disaster) sawDisaster = true;
    else {
      sawSuccess = true;
      assert.ok(res.state.navigators.nElite.seenGates.includes('gGlimpse'));
    }
  }
  assert.ok(sawSuccess && sawDisaster, `expected both success and disaster across seeds (${sawSuccess}, ${sawDisaster})`);

  // Determinism on glimpsed fold.
  const d1 = executeFold(sElite, 'sElite', 'gHome', 'gGlimpse', 19);
  const d2 = executeFold(restoreGateState(serializeGateState(sElite)), 'sElite', 'gHome', 'gGlimpse', 19);
  assert.deepEqual(d1, d2);
});

test('nav-gates: secret gates sync across navigator assignment, enforce ASI blindness and shard faction', () => {
  const s0 = makeFixture();

  // First call WITHOUT navigatorId records reveal; second call WITH navigatorId still syncs it.
  const revNoNav = evaluateSecretGates(s0, { id: 'c1', faction: 'exu', loyalty: 60, growth: 3, outsiderShare: 0.1 });
  assert.deepEqual(revNoNav.revealed, ['gSecretExu']);
  const revWithNav = evaluateSecretGates(revNoNav.state, { id: 'c1', faction: 'exu', loyalty: 60, growth: 3, outsiderShare: 0.1 }, { navigatorId: 'nEmpty' });
  assert.deepEqual(revWithNav.revealed, []);
  assert.ok(revWithNav.state.navigators.nEmpty.seenGates.includes('gSecretExu'));

  // Low loyalty or growth denied for judged faction.
  assert.deepEqual(evaluateSecretGates(s0, { id: 'cLow', faction: 'exu', loyalty: 10, growth: 3, outsiderShare: 0 }).revealed, []);
  assert.deepEqual(evaluateSecretGates(s0, { id: 'cSmall', faction: 'exu', loyalty: 60, growth: 0, outsiderShare: 0 }).revealed, []);

  // Non-ASI captain claiming isAsiShard must NOT perceive asiBlind gates.
  const fakeShard = evaluateSecretGates(s0, { id: 'cX', faction: 'exu', loyalty: 90, growth: 5, isAsiShard: true });
  assert.deepEqual(fakeShard.shardRevealed, []);

  // Disloyal/mixed crew denied; clue threshold respects mixedDenied and ASI blindness.
  const mixedGfd = evaluateSecretGates(s0, { id: 'c2', faction: 'gfd', loyalty: 95, growth: 5, outsiderShare: 0.05 });
  assert.deepEqual(mixedGfd.revealed, []);
  assert.equal(mixedGfd.mixedDenied, true);
  assert.equal(mixedGfd.trustPenalty, 1.0);

  let cs = mixedGfd.state;
  for (let i = 0; i < 3; i++) cs = recordMixedCrewClue(cs, 'c2', 'gSecretGfd', 'rumor', { captain: { faction: 'gfd', outsiderShare: 0.05 } }).state;
  assert.deepEqual(evaluateSecretGates(cs, { id: 'c2', faction: 'gfd', loyalty: 95, growth: 5, outsiderShare: 0.05 }).clueRevealed, ['gSecretGfd']);

  // Non-mixed captain clue check reports discovered:false.
  let cClean = s0;
  let lastClue;
  for (let i = 0; i < 3; i++) {
    lastClue = recordMixedCrewClue(cClean, 'cClean', 'gSecretExu', 'rumor', { captain: { faction: 'exu', outsiderShare: 0 } });
    cClean = lastClue.state;
  }
  assert.equal(lastClue.thresholdMet, true);
  assert.equal(lastClue.discovered, false);

  // ASI apart tier: denies when odds < minGoodUseOdds; non-shard cannot bypass asiBlind via clues; shard sees asiBlind.
  const asiDeny = evaluateSecretGates(s0, { id: 'c3', faction: 'asi', goodUseOdds: 0.4 });
  assert.deepEqual(asiDeny.revealed, []);
  let cAsi = s0;
  for (let i = 0; i < 3; i++) cAsi = recordMixedCrewClue(cAsi, 'cAsi', 'gAsiBlind', 'rumor').state;
  const asiBlocked = evaluateSecretGates(cAsi, { id: 'cAsi', faction: 'asi', goodUseOdds: 0.9, outsiderShare: 0.5 });
  assert.deepEqual(asiBlocked.clueRevealed, []);

  const asiGrant = evaluateSecretGates(s0, { id: 'c4', faction: 'asi', goodUseOdds: 0.9, isAsiShard: true });
  assert.deepEqual(asiGrant.revealed, ['gSecretAsi']);
  assert.deepEqual(asiGrant.shardRevealed, ['gAsiBlind']);

  assert.equal(canRecruitAt(s0, 'gfd', 'gfd').ok, true);
  assert.equal(canRecruitAt(s0, 'gfd', 'exu').ok, false);
  assert.equal(canRecruitAt(s0, 'mma', 'mma').ok, false);
  assert.equal(canRecruitAt(s0, 'mma', 'mma').mode, 'award-only');
});

test('nav-gates: mothership crosses once, fleet splits into exact 2 waves, tether enforces discovery/locks/origin', () => {
  const s0 = makeFixture();
  assert.equal(canFold(s0, 'sReachCap', 'gHome', 'gAlpha').code, 'capital_locked');

  // Mothership crosses ONCE, then is permanently locked even after save/load and without growMothership().
  const m1 = executeFold(s0, 'sMother', 'gHome', 'gAlpha', 3);
  assert.ok(m1.ok);
  const mLoaded = restoreGateState(serializeGateState(tickGates(m1.state, 12)));
  assert.equal(canFold(mLoaded, 'sMother', 'gAlpha', 'gHome').ok, false);
  assert.equal(canFold(mLoaded, 'sMother', 'gAlpha', 'gHome').code, 'outgrown');

  const grown = growMothership(s0, 'sMother', 55000);
  assert.ok(grown.ok && grown.lockedOutgrown);
  assert.equal(canFold(grown.state, 'sMother', 'gHome', 'gAlpha').ok, false);

  // Fleet of two 30k t ships through 50k t gate must take exactly 2 waves and wait > 0 hours.
  const fl = foldFleet(s0, ['sLead', 'sFollow'], 'gHome', 'gAlpha', 5);
  assert.ok(fl.ok);
  assert.deepEqual(fl.moved, ['sLead', 'sFollow']);
  assert.equal(fl.waves, 2);
  assert.ok(fl.waitHours > 0);

  // Fleet with only ineligible ships returns unchanged state (no clock advance, 0 waves).
  const badFleet = foldFleet(tickGates(fl.state, 0), ['sDry', 'sNoFolder'], 'gHome', 'gAlpha', 5);
  assert.equal(badFleet.ok, false);
  assert.equal(badFleet.waves, 0);
  assert.equal(badFleet.state.clockHours, fl.state.clockHours);

  // Tether requires Xeno record when configured, and cannot be used by factions or via direct executeFold.
  const sNoXeno = createGateState({
    ...s0,
    ships: { ...s0.ships, sLead: { ...s0.ships.sLead, hasXenoRecord: false } },
  });
  assert.equal(discoverTether(sNoXeno, 'player').ok, false);
  assert.equal(discoverTether(s0, 'exu').ok, false);
  assert.equal(executeFold(s0, 'sFaction', 'gHome', 'gAlpha', 7, { pullShipIds: ['sDry'], actor: 'exu' }).code, 'tether_forbidden');

  const td = discoverTether(s0, 'player');
  assert.ok(td.ok);
  const sOutgrown = createGateState({
    ...td.state,
    gates: { ...td.state.gates, gHome: { ...td.state.gates.gHome, massLimitTonnes: 100000, chargeTonnes: 100000 } },
    ships: { ...td.state.ships, sOutMother: { name: 'OutMother', faction: 'exu', role: 'mothership', massTonnes: 55000, hasFolder: true, neveniteKg: 0, gateId: 'gHome', lockedOutgrown: true, navigatorIds: [] } },
  });
  // Direct executeFold blocks duplicates, self-pull, unknown id, remote ship, Reach capital, and outgrown mothership by exact code.
  assert.equal(executeFold(td.state, 'sLead', 'gHome', 'gAlpha', 7, { pullShipIds: ['sLead'], actor: 'player' }).code, 'tether_invalid');
  assert.equal(executeFold(td.state, 'sLead', 'gHome', 'gAlpha', 7, { pullShipIds: ['sDry', 'sDry'], actor: 'player' }).code, 'tether_invalid');
  assert.equal(executeFold(td.state, 'sLead', 'gHome', 'gAlpha', 7, { pullShipIds: ['missing'], actor: 'player' }).code, 'tether_invalid');
  assert.equal(executeFold(td.state, 'sLead', 'gHome', 'gAlpha', 7, { pullShipIds: ['sRemote'], actor: 'player' }).code, 'not_at_gate');
  assert.equal(executeFold(sOutgrown, 'sLead', 'gHome', 'gAlpha', 7, { pullShipIds: ['sReachCap'], actor: 'player' }).code, 'capital_locked');
  assert.equal(executeFold(sOutgrown, 'sLead', 'gHome', 'gAlpha', 7, { pullShipIds: ['sOutMother'], actor: 'player' }).code, 'outgrown');

  // Valid player tether pull is deterministic across save/load.
  const p1 = foldFleet(td.state, ['sLead', 'sDry'], 'gHome', 'gAlpha', 7, { useTether: true, actor: 'player' });
  const p2 = foldFleet(restoreGateState(serializeGateState(td.state)), ['sLead', 'sDry'], 'gHome', 'gAlpha', 7, { useTether: true, actor: 'player' });
  assert.ok(p1.ok);
  assert.deepEqual(p1, p2);
  assert.equal(p1.state.ships.sDry.gateId, 'gAlpha');
  assert.ok(p1.state.ships.sLead.heat > 0);
});

test('nav-gates: undecided settings (captainIsNavigator, hexSizeKm), background folder, and log cap', () => {
  const sNone = makeFixture({ captainIsNavigator: 'none', hexSizeKm: 2500000, maxLogEntries: 15 });
  assert.equal(sNone.ships.sNoFolder.hasFolder, false);
  assert.equal(sNone.ships.sOfficer.hasFolder, true);
  assert.equal(hexDistance([0, 0, 0], [3, -1, -2], sNone.settings).km, 3 * 2500000);
  assert.equal(effectiveNavigators(sNone, 'sLead').some((n) => n.id === 'nCap'), false);
  assert.equal(effectiveNavigators(makeFixture({ captainIsNavigator: 'some', captainNavigatorFactions: ['exu'] }), 'sLead').some((n) => n.id === 'nCap'), true);
  assert.equal(effectiveNavigators(makeFixture({ captainIsNavigator: 'all' }), 'sLead').some((n) => n.id === 'nCap'), true);

  let st = createGateState({
    ...sNone,
    ships: { ...sNone.ships, sLead: { ...sNone.ships.sLead, neveniteKg: 5000 } },
  });
  for (let i = 0; i < 20; i++) {
    const from = i % 2 === 0 ? 'gHome' : 'gAlpha';
    const to = i % 2 === 0 ? 'gAlpha' : 'gHome';
    st = tickGates(st, 12);
    const res = executeFold(st, 'sLead', from, to, i + 1);
    assert.ok(res.ok, `fold ${i} failed: ${res.reason}`);
    st = res.state;
  }
  assert.equal(st.log.length, 15, `expected log capped strictly at 15, got ${st.log.length}`);
  assert.equal(st.log.at(-1).t, st.clockHours);
});
