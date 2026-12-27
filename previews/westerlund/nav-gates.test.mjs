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
      gSecretExu: { system: 'vault', hex: [4, -2, -2], owner: 'exu', secret: true },
      gSecretGfd: { system: 'crown', hex: [5, -3, -2], owner: 'gfd', secret: true },
      gSecretAsi: { system: 'node', hex: [3, 0, -3], owner: 'asi', secret: true },
      gAsiBlind: { system: 'blind', hex: [6, -1, -5], owner: 'asi', secret: true, asiBlind: true },
      gGlimpse: { system: 'rift', hex: [3, -2, -1], owner: 'nmb', secret: true },
      gLost: { system: 'lost', hex: [8, -4, -4], owner: null, lost: true },
      gDemi: { system: 'demi', hex: [10, -5, -5], owner: null, secret: true, lost: true },
    },
    navigators: {
      nMain: { name: 'Vea', faction: 'exu', level: 5, seenGates: ['gHome', 'gAlpha'] },
      nApp: { name: 'Koi', faction: 'exu', level: 1, isApprentice: true, seenGates: ['gHome'] },
      nElite: { name: 'Sor', faction: 'exu', level: 10, seenGates: ['gHome'], glimpsedGates: ['gGlimpse'] },
      nGreen: { name: 'Ren', faction: 'exu', level: 3, seenGates: ['gHome'], glimpsedGates: ['gGlimpse'] },
      nCap: { name: 'Capt', faction: 'exu', level: 6, isCaptain: true, seenGates: ['gHome', 'gAlpha'] },
      nFleet2: { name: 'Dax', faction: 'exu', level: 4, seenGates: ['gHome', 'gAlpha'] },
    },
    ships: {
      sLead: { name: 'Lead', faction: 'exu', massTonnes: 30000, hasFolder: true, neveniteKg: 500, gateId: 'gHome', navigatorIds: ['nMain', 'nApp'], captainId: 'nCap' },
      sFollow: { name: 'Follow', faction: 'exu', massTonnes: 30000, hasFolder: true, neveniteKg: 500, gateId: 'gHome', navigatorIds: ['nFleet2'] },
      sDry: { name: 'Dry', faction: 'exu', massTonnes: 10000, hasFolder: true, neveniteKg: 0, gateId: 'gHome', navigatorIds: ['nFleet2'] },
      sNoFolder: { name: 'Local', faction: 'exu', massTonnes: 5000, isFirstShip: true, background: 'custom', gateId: 'gHome', navigatorIds: [] },
      sOfficer: { name: 'Officer', faction: 'exu', massTonnes: 5000, isFirstShip: true, background: 'officer', gateId: 'gHome', navigatorIds: ['nMain'] },
      sReachCap: { name: 'Capital', faction: 'mma', role: 'capital', massTonnes: 40000, hasFolder: true, neveniteKg: 999, gateId: 'gHome', navigatorIds: ['nMain'] },
      sMother: { name: 'Mother', faction: 'mma', role: 'mothership', massTonnes: 48000, hasFolder: true, neveniteKg: 999, gateId: 'gHome', navigatorIds: ['nMain'] },
      sEnemy: { name: 'Raider', owner: 'enemy', faction: 'pir', massTonnes: 8000, hasFolder: true, neveniteKg: 100, gateId: 'gHome', navigatorIds: [] },
    },
    relics: {
      rDemi: { name: 'Insol Shard', gateId: 'gDemi', demiurge: true },
    },
  });
}

test('nav-gates: gate takes ship near another gate only if seen, consumes nevenite and gate mass, and recharges', () => {
  const s0 = makeFixture();
  assert.equal(canFold(s0, 'sLead', 'gHome', 'gSecretExu').ok, false);
  assert.match(canFold(s0, 'sLead', 'gHome', 'gSecretExu').reason, /seen or glimpsed/i);

  const cost = neveniteCost(s0.ships.sLead, s0.gates.gHome, s0.gates.gAlpha, s0.settings);
  const r = executeFold(s0, 'sLead', 'gHome', 'gAlpha', 1);
  assert.ok(r.ok);
  assert.equal(r.arrivalMode, 'near-gate');
  assert.equal(r.arrivalOffsetKm, DEFAULT_SETTINGS.arrivalDistanceKm);
  assert.equal(r.state.ships.sLead.gateId, 'gAlpha');
  assert.equal(r.state.ships.sLead.neveniteKg, 500 - cost);
  assert.equal(r.state.gates.gHome.chargeTonnes, 20000);
  assert.equal(canFold(r.state, 'sFollow', 'gHome', 'gAlpha').ok, false);
  assert.match(canFold(r.state, 'sFollow', 'gHome', 'gAlpha').reason, /recharging/i);

  const recharged = tickGates(r.state, 12);
  assert.equal(recharged.gates.gHome.chargeTonnes, 50000);
  assert.equal(canFold(recharged, 'sFollow', 'gHome', 'gAlpha').ok, true);

  // Nevenite shortage blocks folding.
  assert.equal(canFold(recharged, 'sDry', 'gHome', 'gAlpha').ok, false);
  assert.match(canFold(recharged, 'sDry', 'gHome', 'gAlpha').reason, /nevenite/i);
});

test('nav-gates: apprentice learns gate by riding along; relic imprints Demiurge gate', () => {
  const s0 = makeFixture({ apprenticeTripsToQualify: 2 });
  const r1 = executeFold(s0, 'sLead', 'gHome', 'gAlpha', 1);
  assert.ok(r1.ok);
  assert.equal(r1.state.navigators.nApp.isApprentice, true);
  assert.equal(r1.state.navigators.nApp.seenGates.includes('gAlpha'), false);

  const r2 = executeFold(tickGates(r1.state, 12), 'sLead', 'gAlpha', 'gHome', 2);
  const r3 = executeFold(tickGates(r2.state, 12), 'sLead', 'gHome', 'gAlpha', 3);
  assert.ok(r3.ok);
  assert.ok(r3.learned.includes('nApp'));
  assert.equal(r3.state.navigators.nApp.isApprentice, false);
  assert.ok(r3.state.navigators.nApp.seenGates.includes('gAlpha'));

  // Relic imprints sight of Demiurge gate on navigator; single-use prevents second use.
  const rel = useRelic(r3.state, 'nMain', 'rDemi');
  assert.ok(rel.ok);
  assert.ok(rel.state.navigators.nMain.seenGates.includes('gDemi'));
  assert.equal(useRelic(rel.state, 'nFleet2', 'rDemi').ok, false);
  assert.equal(canFold(tickGates(rel.state, 12), 'sLead', 'gAlpha', 'gDemi').ok, true);
});

test('nav-gates: glimpsed gates require near-max/max navigator and cause disasters on failure', () => {
  const base = makeFixture();
  const sLow = createGateState({
    ...base,
    ships: { ...base.ships, sLow: { name: 'Low', faction: 'exu', massTonnes: 5000, hasFolder: true, neveniteKg: 500, gateId: 'gHome', navigatorIds: ['nGreen'] } },
  });
  assert.equal(canFold(sLow, 'sLow', 'gHome', 'gGlimpse').ok, false);
  assert.match(canFold(sLow, 'sLow', 'gHome', 'gGlimpse').reason, /close enough to max level/i);

  const sElite = createGateState({
    ...base,
    ships: { ...base.ships, sElite: { name: 'Elite', faction: 'exu', massTonnes: 5000, hasFolder: true, neveniteKg: 500, gateId: 'gHome', navigatorIds: ['nElite'] } },
  });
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
});

test('nav-gates: secret gates respect loyalty, growth, 4 faction openness tiers, mixed crews, and ASI shard twist', () => {
  const s0 = makeFixture();

  // Judged faction (exu): loyal + clean crew -> gets secret gate.
  const okExu = evaluateSecretGates(s0, { id: 'c1', faction: 'exu', loyalty: 60, growth: 3, outsiderShare: 0.1 }, { navigatorId: 'nMain' });
  assert.deepEqual(okExu.revealed, ['gSecretExu']);
  assert.ok(okExu.state.navigators.nMain.seenGates.includes('gSecretExu'));

  // Disloyal or mixed crew denied secret gates, must work out via clues.
  const mixedGfd = evaluateSecretGates(s0, { id: 'c2', faction: 'gfd', loyalty: 95, growth: 5, outsiderShare: 0.05 });
  assert.deepEqual(mixedGfd.revealed, []);
  assert.equal(mixedGfd.mixedDenied, true);
  assert.equal(mixedGfd.trustPenalty, 1.0);

  let clueState = mixedGfd.state;
  for (let i = 0; i < 3; i++) clueState = recordMixedCrewClue(clueState, 'c2', 'gSecretGfd', 'rumor').state;
  const solved = evaluateSecretGates(clueState, { id: 'c2', faction: 'gfd', loyalty: 95, growth: 5, outsiderShare: 0.05 });
  assert.deepEqual(solved.clueRevealed, ['gSecretGfd']);

  // ASI apart tier: grants only when odds >= minGoodUseOdds; ASI shard perceives asiBlind gate.
  const asiDeny = evaluateSecretGates(s0, { id: 'c3', faction: 'asi', goodUseOdds: 0.4 });
  assert.deepEqual(asiDeny.revealed, []);
  const asiGrant = evaluateSecretGates(s0, { id: 'c4', faction: 'asi', goodUseOdds: 0.9, isAsiShard: true });
  assert.deepEqual(asiGrant.revealed, ['gSecretAsi']);
  assert.deepEqual(asiGrant.shardRevealed, ['gAsiBlind']);

  // Federation recruits only own stations; Reach never recruits.
  assert.equal(canRecruitAt(s0, 'gfd', 'gfd').ok, true);
  assert.equal(canRecruitAt(s0, 'gfd', 'exu').ok, false);
  assert.equal(canRecruitAt(s0, 'mma', 'mma').ok, false);
  assert.equal(canRecruitAt(s0, 'mma', 'mma').mode, 'award-only');
});

test('nav-gates: Reach capital locked, mothership one-way growth, fleet wave follow, and player-only tether', () => {
  const s0 = makeFixture();
  assert.equal(canFold(s0, 'sReachCap', 'gHome', 'gAlpha').ok, false);
  assert.match(canFold(s0, 'sReachCap', 'gHome', 'gAlpha').reason, /confined/i);

  // Mothership under max limit folds once, then grows past limit and is locked forever.
  assert.equal(canFold(s0, 'sMother', 'gHome', 'gAlpha').ok, true);
  const grown = growMothership(s0, 'sMother', 55000);
  assert.ok(grown.ok && grown.lockedOutgrown);
  assert.equal(canFold(grown.state, 'sMother', 'gHome', 'gAlpha').ok, false);

  // Fleet ships follow independently across recharge waves (30k + 30k > 50k limit).
  const fl = foldFleet(s0, ['sLead', 'sFollow'], 'gHome', 'gAlpha', 5);
  assert.ok(fl.ok);
  assert.deepEqual(fl.moved, ['sLead', 'sFollow']);
  assert.ok(fl.waves >= 1 && fl.waitHours > 0);
  assert.equal(fl.state.ships.sLead.gateId, 'gAlpha');
  assert.equal(fl.state.ships.sFollow.gateId, 'gAlpha');

  // Factions cannot discover or use the folder tether; player can discover and rescue a dry ship.
  assert.equal(discoverTether(s0, 'exu').ok, false);
  assert.equal(foldFleet(s0, ['sLead', 'sDry'], 'gHome', 'gAlpha', 7, { useTether: true, actor: 'player' }).ok, false);
  const td = discoverTether(s0, 'player');
  assert.ok(td.ok);
  const pulled = foldFleet(td.state, ['sLead', 'sDry'], 'gHome', 'gAlpha', 7, { useTether: true, actor: 'player' });
  assert.ok(pulled.ok);
  assert.equal(pulled.state.ships.sDry.gateId, 'gAlpha');
  assert.ok(pulled.state.ships.sLead.heat > 0);
});

test('nav-gates: undecided settings (captainIsNavigator, hexSizeKm), background folder, determinism, and save/load', () => {
  const sNone = makeFixture({ captainIsNavigator: 'none', hexSizeKm: 2500000 });
  assert.equal(sNone.ships.sNoFolder.hasFolder, false);
  assert.equal(sNone.ships.sOfficer.hasFolder, true);
  assert.equal(hexDistance([0, 0, 0], [3, -1, -2], sNone.settings).km, 3 * 2500000);
  assert.equal(effectiveNavigators(sNone, 'sLead').some((n) => n.id === 'nCap'), false);

  const sSome = makeFixture({ captainIsNavigator: 'some', captainNavigatorFactions: ['exu'] });
  assert.equal(effectiveNavigators(sSome, 'sLead').some((n) => n.id === 'nCap'), true);

  const sAll = makeFixture({ captainIsNavigator: 'all' });
  assert.equal(effectiveNavigators(sAll, 'sLead').some((n) => n.id === 'nCap'), true);

  const a = executeFold(sAll, 'sLead', 'gHome', 'gAlpha', 99);
  const b = executeFold(restoreGateState(serializeGateState(sAll)), 'sLead', 'gHome', 'gAlpha', 99);
  assert.deepEqual(a, b);
});
