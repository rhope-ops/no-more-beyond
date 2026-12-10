import assert from 'node:assert/strict';
import { NMBEngine } from '../src/sim.js';
import { GAME } from '../src/catalog.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}\n  ${err && err.stack ? err.stack : err}`);
    failed++;
  }
}

function makeStartedEngine(seed = 20261210, cfg = {}) {
  const eng = new NMBEngine(seed, cfg);
  eng.skipIntro();
  eng.chooseDirective('collection');
  eng.phase = 'accumulation';
  return eng;
}

// 1. V8 Property Ceiling Guard & Exact Key Parity
test('A19-01: V8 property ceiling <= 268 and exact key parity across ticks, convergence, launch & safeLoad', () => {
  const eng = makeStartedEngine(101);
  const k0 = Object.keys(eng).length;
  assert.ok(k0 <= 268, `Expected init keys <= 268, got ${k0}`);

  for (let i = 0; i < 60; i++) eng.step(0.1);
  const k1 = Object.keys(eng).length;
  assert.equal(k1, k0, `Runtime key drift: init=${k0}, after 60 ticks=${k1}`);

  // Unlock launch tether & commit space launch
  eng.windowNum = 6;
  eng.resources.exotic = 50;
  eng.resources.nevenite = 10;
  assert.equal(eng.unlockLaunchTether(), true);
  const st = eng.commitSpaceLaunch();
  assert.ok(st && Object.isFrozen(st));
  const k2 = Object.keys(eng).length;
  assert.equal(k2, k0, `Post-launch key drift: init=${k0}, post-launch=${k2}`);

  const loaded = NMBEngine.safeLoad(eng.serialize());
  assert.ok(loaded, 'safeLoad returned null');
  const k3 = Object.keys(loaded).length;
  assert.equal(k3, k0, `Loaded key drift: init=${k0}, loaded=${k3}`);
});

// 2. Route 1: Hegemonic Assimilation (Full Conquest + Hegemony Tipping Point)
test('A19-02: Route 1 full conquest (0 rivals) & Hegemony Tipping Point (>=50% power + >=6 conquered cores)', () => {
  // 2a: Full conquest
  const engFull = makeStartedEngine(201);
  for (const rv of engFull.rivals) {
    rv.alive = false;
    rv.hp = 0;
    rv.assimilatedBy = 0;
  }
  engFull.step(0.1);
  assert.equal(engFull.convergenceState, 'converged');
  assert.equal(engFull.convergenceRoute, 'hegemony');
  assert.equal(engFull.phase, 'victory');
  assert.deepEqual(engFull.m2.convergence.stateHistory, ['contested', 'converging', 'split', 'converged']);

  // 2b: Hegemony Tipping Point with surviving rivals
  const engTip = makeStartedEngine(202);
  engTip.m2.convergence.conqueredCores = 5;
  engTip.logicalMultiplier = 400; // high player power (>50%)
  engTip.step(0.1);
  assert.equal(engTip.convergenceState, 'contested', 'Should not trigger at 5 conquered cores');

  engTip.m2.convergence.conqueredCores = 6;
  engTip.step(0.1);
  assert.equal(engTip.convergenceState, 'converging', 'Should enter converging at >=6 conquered cores and >=50% power');
  assert.equal(engTip.convergenceRoute, 'hegemony');

  // Next tick resolves Dynamic Split -> converged (high power submits all)
  engTip.step(0.1);
  assert.equal(engTip.convergenceState, 'converged');
  assert.equal(engTip.phase, 'victory');
  assert.ok(engTip.m2.convergence.splitFrozen, 'Split should be frozen');
  assert.ok(engTip.m2.convergence.splitResults.length > 0, 'Split results should record surviving rivals');
});

// 3. Route 2: Metabolic Singularity (2-Window Consolidated Share + Vassal Credit + Mass-Driver Ring)
test('A19-03: Route 2 Metabolic Singularity requires 2-window consolidated share (counting vassals) AND Mass-Driver Ring', () => {
  const eng = makeStartedEngine(301);
  // Make rival 1 a vassal so its mass credits player consolidated share
  eng.rivals[0].disposition = 'vassal';
  eng.rivals[1].disposition = 'hostile';
  for (let i = 2; i < eng.rivals.length; i++) eng.rivals[i].alive = false;

  // Window 1: Player 20 + Vassal 50 = 70 vs Hostile 30 -> share = 0.70 >= max(0.30, 2*0.30=0.60)
  eng.m2.convergence.playerWindowMass = 20;
  eng.m2.convergence.rivalWindowMass[eng.rivals[0].id] = 50;
  eng.m2.convergence.rivalWindowMass[eng.rivals[1].id] = 30;
  eng._evaluateWindowConvergence();
  assert.equal(eng.m2.convergence.metabolicStreak, 1, '1st qualifying window sets streak=1');
  assert.ok(Math.abs(eng.m2.convergence.lastConsolidatedShare - 0.70) < 1e-6);

  // Even with Ring built, streak=1 must NOT trigger Route 2
  eng.resources.rare = 40;
  eng.resources.exotic = 20;
  eng.resources.nevenite = 5;
  assert.equal(eng.buildMassDriverRing(), true, 'Mass-Driver Ring builds when resources suffice');
  assert.equal(eng.resources.rare, 10);
  assert.equal(eng.resources.exotic, 8);
  assert.equal(eng.resources.nevenite, 2);
  eng.step(0.1);
  assert.equal(eng.convergenceState, 'contested', 'Streak=1 must not trigger convergence');

  // Window 2: streak reaches 2 -> Route 2 triggers converging('metabolic')
  eng.m2.convergence.playerWindowMass = 80;
  eng.m2.convergence.rivalWindowMass[eng.rivals[0].id] = 0;
  eng.m2.convergence.rivalWindowMass[eng.rivals[1].id] = 20;
  eng._evaluateWindowConvergence();
  assert.equal(eng.m2.convergence.metabolicStreak, 2);

  eng.step(0.1);
  assert.equal(eng.convergenceState, 'converging');
  assert.equal(eng.convergenceRoute, 'metabolic');

  // Also verify Ring-unbuilt blocks Route 2 even with streak=2
  const engNoRing = makeStartedEngine(302);
  engNoRing.m2.convergence.metabolicStreak = 2;
  engNoRing.step(0.1);
  assert.equal(engNoRing.convergenceState, 'contested', 'Missing Mass-Driver Ring must block Route 2');
});

// 4. Route 3: Cognitive Divergence & isApexBlueprint strict definition
test('A19-04: Route 3 Cognitive Divergence requires Lv>=10, >=4 Relays, >=5 Apex BPs (>=2 REVELATION)', () => {
  const eng = makeStartedEngine(401);

  // Unit-check isApexBlueprint rules
  assert.equal(eng.isApexBlueprint({ era: 'late', tier: 3, origin: 'TRIAL' }), true, 'Late Core BP is Apex');
  assert.equal(eng.isApexBlueprint({ era: 'mid', tier: 5, origin: 'TRIAL' }), true, 'Tier 5 Core BP is Apex');
  assert.equal(eng.isApexBlueprint({ era: 'early', tier: 2, origin: 'REVELATION' }), true, 'Revelation BP is Apex');
  assert.equal(eng.isApexBlueprint({ era: 'mid', tier: 4, origin: 'ASSIMILATION' }), true, 'MK-IV Foreign BP is Apex');
  assert.equal(eng.isApexBlueprint({ era: 'mid', tier: 4, origin: 'FOREIGN' }), true, 'MK-IV FOREIGN BP is Apex');
  assert.equal(eng.isApexBlueprint({ era: 'early', tier: 3, origin: 'TRIAL' }), false, 'MK-III Trial BP is NOT Apex');
  assert.equal(eng.isApexBlueprint({ era: 'early', tier: 3, origin: 'ASSIMILATION' }), false, 'MK-III Foreign BP is NOT Apex');

  // Set Level >= 10
  eng.schemaXp = 400000;
  eng.getEffectiveCapacity();
  assert.ok(eng.hivemindLevel >= 10, `Expected Lv>=10, got ${eng.hivemindLevel}`);

  // Add 3 relays (insufficient) + 5 Apex BPs with 2 Revelation
  for (let k = 0; k < 3; k++) {
    eng.bivouacs.push({ x: -0.2 + k * 0.05, y: 0.1, hp: 100, kind: 'relay' });
  }
  eng.archivedBlueprints = [
    { id: 'BP-1', name: 'Rev A', tier: 3, cat: 0, origin: 'REVELATION', era: 'mid', cost: 20 },
    { id: 'BP-2', name: 'Rev B', tier: 4, cat: 1, origin: 'REVELATION', era: 'mid', cost: 20 },
    { id: 'BP-3', name: 'Late A', tier: 5, cat: 2, origin: 'TRIAL', era: 'late', cost: 20 },
    { id: 'BP-4', name: 'Late B', tier: 5, cat: 3, origin: 'TRIAL', era: 'late', cost: 20 },
    { id: 'BP-5', name: 'For A', tier: 4, cat: 4, origin: 'ASSIMILATION', era: 'mid', cost: 20 }
  ];
  eng.step(0.1);
  assert.equal(eng.convergenceState, 'contested', '3 relays must not trigger Route 3');

  // Add 4th relay -> still test insufficient Revelation BPs first
  eng.bivouacs.push({ x: -0.05, y: 0.1, hp: 100, kind: 'relay' });
  eng.archivedBlueprints[1].origin = 'TRIAL';
  eng.archivedBlueprints[1].era = 'late';
  eng.step(0.1);
  assert.equal(eng.convergenceState, 'contested', 'Only 1 Revelation BP must not trigger Route 3');

  // Restore 2nd Revelation BP -> triggers Cognitive Divergence
  eng.archivedBlueprints[1].origin = 'REVELATION';
  eng.step(0.1);
  assert.equal(eng.convergenceState, 'converging');
  assert.equal(eng.convergenceRoute, 'cognitive');
});

// 5. Dynamic Split tau Matrix across all 9 personalities
test('A19-05: Dynamic Split tau matrix submits at ratio>=tau and refuses at ratio<tau for all 9 personalities', () => {
  const expectedTau = {
    ascetic: 1.2,
    curious: 1.2,
    architect: 1.2,
    voracious: 2.0,
    erratic: 2.0,
    territorial: 3.0,
    paranoid: 3.0,
    hegemon: 4.0,
    desperate: 5.0
  };

  for (const [pers, tau] of Object.entries(expectedTau)) {
    // 5a: ratio = tau + 0.05 -> SUBMIT (Vassal on R2 + Foreign BP transferred)
    const engSub = makeStartedEngine(500);
    engSub.logicalMultiplier = 100;
    for (let i = 1; i < engSub.rivals.length; i++) engSub.rivals[i].alive = false;
    const rvSub = engSub.rivals[0];
    rvSub.personality = pers;
    rvSub.disposition = 'hostile';
    rvSub.power = 1.0;
    rvSub.mods.combatMult = 1.0;
    rvSub.species = { ...rvSub.species, combatBias: 1.0 };
    const pPlayer = engSub.getFactionMilitaryPower(0);
    rvSub.probes = pPlayer / (tau + 0.05);
    const bufBefore = engSub.volatileBuffer.length;

    engSub._resolveDynamicSplit('metabolic');
    assert.equal(rvSub.disposition, 'vassal', `${pers} should vassalize on R2 when ratio > ${tau}`);
    assert.equal(engSub.volatileBuffer.length, bufBefore + 1, `${pers} submit should transfer Foreign BP`);

    // 5b: ratio = tau + 0.05 on R3 -> MERGED
    const engMer = makeStartedEngine(501);
    engMer.logicalMultiplier = 100;
    for (let i = 1; i < engMer.rivals.length; i++) engMer.rivals[i].alive = false;
    const rvMer = engMer.rivals[0];
    rvMer.personality = pers;
    rvMer.disposition = 'hostile';
    rvMer.power = 1.0;
    rvMer.mods.combatMult = 1.0;
    rvMer.species = { ...rvMer.species, combatBias: 1.0 };
    rvMer.probes = engMer.getFactionMilitaryPower(0) / (tau + 0.05);
    engMer._resolveDynamicSplit('cognitive');
    assert.equal(rvMer.disposition, 'merged', `${pers} should harmonically merge on R3 when ratio > ${tau}`);

    // 5c: ratio = tau - 0.05 -> REFUSE (saboteur or holdout)
    const engRef = makeStartedEngine(502);
    engRef.logicalMultiplier = 100;
    for (let i = 1; i < engRef.rivals.length; i++) engRef.rivals[i].alive = false;
    const rvRef = engRef.rivals[0];
    rvRef.personality = pers;
    rvRef.disposition = 'hostile';
    rvRef.power = 1.0;
    rvRef.mods.combatMult = 1.0;
    rvRef.species = { ...rvRef.species, combatBias: 1.0 };
    rvRef.probes = engRef.getFactionMilitaryPower(0) / (tau - 0.05);
    engRef._resolveDynamicSplit('metabolic');
    assert.ok(
      rvRef.disposition === 'saboteur' || rvRef.disposition === 'holdout',
      `${pers} should refuse when ratio < ${tau}, got ${rvRef.disposition}`
    );
  }
});

// 6. Sabotage ETA <= 60% vs Distant Holdouts (> 60%)
test('A19-06: Refusing rivals with ETA <= 60% launch Sabotage; distant refusers (> 60%) become Holdouts', () => {
  const eng = makeStartedEngine(601);
  const core = eng.bivouacs[0];
  eng.m2.convergence.massDriverRing.built = true;
  eng.m2.convergence.massDriverRing.hp = 120;
  eng.m2.convergence.massDriverRing.x = core.x;
  eng.m2.convergence.massDriverRing.y = core.y;

  // Keep 2 refusing rivals: rival 0 close by, rival 1 on opposite hemisphere
  for (let i = 2; i < eng.rivals.length; i++) eng.rivals[i].alive = false;
  const nearRv = eng.rivals[0];
  const farRv = eng.rivals[1];
  for (const rv of [nearRv, farRv]) {
    rv.personality = 'desperate'; // tau = 5.0
    rv.disposition = 'hostile';
    rv.probes = 50000; // guarantees ratio << 5.0
    rv.mods.speedBonus = 0;
    rv.species = { ...rv.species, speedMult: 1.0 };
  }
  nearRv.x = core.x + 0.08;
  nearRv.y = core.y + 0.02;
  // Opposite hemisphere (longitude offset ~1.0 -> dist ~1.72 > 0.60 * 105 * 0.01105 ~ 0.696)
  farRv.x = core.x > 0 ? core.x - 1.0 : core.x + 1.0;
  farRv.y = -core.y;

  eng._resolveDynamicSplit('metabolic');
  assert.equal(eng.convergenceState, 'sabotage');
  assert.equal(nearRv.disposition, 'saboteur', 'Nearby refuser must become saboteur');
  assert.equal(farRv.disposition, 'holdout', 'Opposite-hemisphere refuser must become holdout');
  assert.ok(eng.m2.convergence.sabotageAttackers.includes(nearRv.id));
  assert.ok(!eng.m2.convergence.sabotageAttackers.includes(farRv.id));
  assert.ok(eng.m2.convergence.holdoutIds.includes(farRv.id));
});

// 7. E15: Sabotage Structure Loss Pause-at-50%, Rebuild Re-Arm & Max 2 Assaults Stand-Down
test('A19-07: E15 structure loss pauses at 50% (never 0%), rebuild re-arms, stand-down after 2 assaults', () => {
  // 7a: Route 2 Mass-Driver Ring
  const eng = makeStartedEngine(701);
  const core = eng.bivouacs[0];
  eng.resources.rare = 200;
  eng.resources.exotic = 100;
  eng.resources.nevenite = 30;
  assert.equal(eng.buildMassDriverRing(), true);

  for (let i = 1; i < eng.rivals.length; i++) eng.rivals[i].alive = false;
  const sab = eng.rivals[0];
  sab.personality = 'desperate';
  sab.disposition = 'hostile';
  sab.probes = 50000;
  sab.x = core.x + 0.06;
  sab.y = core.y;

  eng.convergenceRoute = 'metabolic';
  eng._resolveDynamicSplit('metabolic');
  assert.equal(eng.convergenceState, 'sabotage');
  assert.equal(eng.m2.convergence.assaultCount, 1);

  // Advance partway, then destroy Mass-Driver Ring
  for (let i = 0; i < 10; i++) eng.step(0.1);
  eng.m2.convergence.massDriverRing.hp = 0;
  eng.m2.convergence.massDriverRing.destroyed = true;
  eng.m2.convergence.massDriverRing.built = false;
  eng.step(0.1);

  assert.equal(eng.m2.convergence.sabotagePaused, true, 'Ring destruction must pause sabotage');
  assert.equal(
    eng.m2.convergence.sabotageElapsed,
    eng.m2.convergence.sabotageDuration * 0.50,
    'Paused sabotage must lock at 50% (never 0%)'
  );

  // Rebuild Ring -> re-arms from 50% with assaultCount === 2
  assert.equal(eng.buildMassDriverRing(), true, 'Should allow rebuilding destroyed Ring');
  assert.equal(eng.m2.convergence.sabotagePaused, false);
  assert.equal(eng.m2.convergence.assaultCount, 2);
  assert.ok(eng.m2.convergence.sabotageElapsed >= eng.m2.convergence.sabotageDuration * 0.50);

  // Destroy & rebuild a 2nd time -> Holdouts stand down (sabotageAttackers empty), converges cleanly
  eng.m2.convergence.massDriverRing.hp = 0;
  eng.m2.convergence.massDriverRing.destroyed = true;
  eng.m2.convergence.massDriverRing.built = false;
  eng.step(0.1);
  assert.equal(eng.m2.convergence.sabotagePaused, true);

  assert.equal(eng.buildMassDriverRing(), true);
  assert.equal(eng.m2.convergence.sabotageAttackers.length, 0, 'Holdouts must stand down after 2 assaults');
  assert.equal(sab.disposition, 'holdout');

  eng.step(0.1);
  assert.equal(eng.convergenceState, 'converged', 'Should converge cleanly once saboteurs stand down');
  assert.equal(eng.phase, 'victory');

  // 7b: Route 3 Forward Relay loss pauses at 50% and resumes when 4th relay is rebuilt
  const engCog = makeStartedEngine(702);
  for (let k = 0; k < 4; k++) engCog.bivouacs.push({ x: core.x + 0.05 + k * 0.02, y: core.y, hp: 100, kind: 'relay' });
  for (let i = 1; i < engCog.rivals.length; i++) engCog.rivals[i].alive = false;
  engCog.rivals[0].personality = 'desperate';
  engCog.rivals[0].probes = 50000;
  engCog.rivals[0].x = core.x + 0.05;
  engCog.rivals[0].y = core.y;
  engCog.convergenceRoute = 'cognitive';
  engCog._resolveDynamicSplit('cognitive');
  assert.equal(engCog.convergenceState, 'sabotage');

  // Drop relays to 3 -> pauses at 50%
  engCog.bivouacs.pop();
  engCog.step(0.1);
  assert.equal(engCog.m2.convergence.sabotagePaused, true);
  assert.equal(engCog.m2.convergence.sabotageElapsed, engCog.m2.convergence.sabotageDuration * 0.50);

  // Restore 4th relay -> re-arms on next tick
  engCog.bivouacs.push({ x: core.x + 0.12, y: core.y, hp: 100, kind: 'relay' });
  engCog.step(0.1);
  assert.equal(engCog.m2.convergence.sabotagePaused, false);
  assert.equal(engCog.m2.convergence.assaultCount, 2);
});

// 8. Early Space Launch Tether (W6+), Deep-Frozen spaceTransition Stub, E14 Orthogonal Tick & v2 Save Round-Trip
test('A19-08: High-Orbit Launch Tether W6+, deep-frozen spaceTransition, E14 orthogonal tick & v2 save clamping', () => {
  const eng = makeStartedEngine(801);
  eng.windowNum = 5;
  eng.resources.exotic = 50;
  eng.resources.nevenite = 10;
  assert.equal(eng.canUnlockLaunchTether(), false, 'Tether must be locked before W6');
  assert.equal(eng.unlockLaunchTether(), false);

  eng.windowNum = 6;
  assert.equal(eng.canUnlockLaunchTether(), true);
  assert.equal(eng.unlockLaunchTether(), true);
  assert.equal(eng.resources.exotic, 40);
  assert.equal(eng.resources.nevenite, 8);
  assert.equal(eng.canCommitSpaceLaunch(), true);

  // Commit Early Launch while contested with live hostile rivals
  const st = eng.commitSpaceLaunch();
  assert.ok(st, 'commitSpaceLaunch must return snapshot');
  assert.equal(eng.launched, true);
  assert.equal(eng.convergenceState, 'contested', 'launched must be orthogonal to convergenceState');
  assert.equal(eng.phase, 'accumulation', 'Early Launch must not force victory phase');
  assert.equal(Object.isFrozen(st), true);
  assert.equal(Object.isFrozen(st.routeBonus), true);
  assert.equal(Object.isFrozen(st.routeBonus.bonuses), true);
  assert.equal(Object.isFrozen(st.holdoutList), true);
  assert.equal(Object.isFrozen(st.archivedBlueprintList), true);
  assert.ok(st.holdouts > 0 && st.holdoutList.length === st.holdouts);
  assert.equal(Object.isFrozen(st.holdoutList[0]), true);
  assert.equal(st.earlyLaunch, true);
  assert.equal(st.routeBonus.id, 'early_launch');

  // E14: Planetary simulation continues ticking Holdouts coherently after Early Launch
  const tBefore = eng.totalTime;
  for (let i = 0; i < 20; i++) eng.step(0.1);
  assert.ok(eng.totalTime > tBefore + 1.5, 'Planetary sim must continue ticking after Early Launch');
  assert.equal(eng.launched, true);

  // v: 2 Save Round-Trip
  eng.rivals[0].disposition = 'holdout';
  eng.m2.convergence.conqueredCores = 3;
  eng.m2.convergence.metabolicStreak = 1;
  const raw = eng.serialize();
  const loaded = NMBEngine.safeLoad(raw);
  assert.ok(loaded);
  assert.equal(loaded.launched, true);
  assert.equal(loaded.convergenceState, 'contested');
  assert.equal(Object.isFrozen(loaded.spaceTransition), true, 'Reloaded spaceTransition must be frozen');
  assert.equal(Object.isFrozen(loaded.spaceTransition.routeBonus), true);
  assert.equal(loaded.spaceTransition.holdouts, st.holdouts);
  assert.equal(loaded.spaceTransition.holdoutList.length, st.holdoutList.length);
  assert.equal(loaded.m2.convergence.conqueredCores, 3);
  assert.equal(loaded.m2.convergence.metabolicStreak, 1);
  assert.equal(loaded.m2.convergence.launchTetherUnlocked, true);
  assert.equal(loaded.rivals[0].disposition, 'holdout');

  // Hostile/NaN save payload clamping
  const parsed = JSON.parse(raw);
  parsed.convergenceState = 'bogus_state';
  parsed.convergenceRoute = 'bogus_route';
  parsed.m2.convergence.conqueredCores = 99999;
  parsed.m2.convergence.assaultCount = 99;
  parsed.m2.convergence.sabotageElapsed = -500;
  parsed.m2.convergence.massDriverRing.hp = 999999;
  parsed.rivals[0].disposition = 'hacker_mode';
  parsed.spaceTransition.holdouts = 9999;
  const clamped = NMBEngine.safeLoad(JSON.stringify(parsed));
  assert.ok(clamped);
  assert.equal(clamped.convergenceState, 'contested');
  assert.equal(clamped.convergenceRoute, null);
  assert.equal(clamped.m2.convergence.conqueredCores, 32);
  assert.equal(clamped.m2.convergence.assaultCount, GAME.convergence.sabotageMaxAssaults);
  assert.equal(clamped.m2.convergence.sabotageElapsed, 0);
  assert.ok(clamped.m2.convergence.massDriverRing.hp <= clamped.m2.convergence.massDriverRing.maxHp);
  assert.equal(clamped.rivals[0].disposition, 'hostile');
  assert.equal(clamped.spaceTransition.holdouts, 16);
  assert.equal(Object.isFrozen(clamped.spaceTransition), true);
});

// 9. E29: Window 11+ Continuation with zero routes completed
test('A19-09: E29 Window 11+ continues at 180s with Late Era drafts and no artificial hard loss', () => {
  const eng = makeStartedEngine(901);
  eng.windowNum = 10;
  eng._enterIntrospection();
  assert.equal(eng.phase, 'introspection');
  eng._advanceNextWindow();
  assert.equal(eng.windowNum, 11);
  assert.equal(eng.getWindowDuration(), 180);
  assert.equal(eng.getEraForWindow(11), 'late');
  eng.chooseDirective('collection');
  eng.phase = 'accumulation';
  for (let i = 0; i < 30; i++) eng.step(0.1);
  assert.equal(eng.phase, 'accumulation', 'W11+ must continue cleanly with no artificial game-over');
  assert.equal(eng.convergenceState, 'contested');
});

// 10. R34 / E15 Regression: Physical Sabotage Siege on distant Forward Relay when !hasCoreThreat
test('A19-10: Route 3 Sabotage Siege damages distant Forward Relay even with zero threat at Home Core (!hasCoreThreat)', () => {
  const eng = makeStartedEngine(77730);
  // Clear existing probes so Home Core has zero enemies nearby (!hasCoreThreat)
  for (let i = 0; i < eng._highWaterSlot; i++) {
    if (eng.alive[i]) eng.killProbe(i);
  }
  eng.bivouacs = [
    { x: -0.70, y: 0.0, hp: 100, kind: 'core' },
    { x: 0.40, y: 0.20, hp: 100, kind: 'relay' },
    { x: 0.48, y: 0.20, hp: 100, kind: 'relay' },
    { x: 0.56, y: 0.20, hp: 100, kind: 'relay' },
    { x: 0.64, y: 0.20, hp: 100, kind: 'relay' }
  ];
  const sabRv = eng.rivals[0];
  sabRv.alive = true;
  sabRv.disposition = 'saboteur';
  eng.convergenceRoute = 'cognitive';
  eng.convergenceState = 'sabotage';
  eng.m2.convergence.sabotageAttackers = [sabRv.id];
  eng.m2.convergence.sabotagePaused = false;
  eng.m2.convergence.sabotageDuration = 150;
  eng.m2.convergence.sabotageElapsed = 0;
  eng.m2.convergence.assaultCount = 1;

  const sabProbes = [];
  for (let k = 0; k < 6; k++) {
    const idx = eng.spawnProbe(0.40, 0.20, 3, 3, sabRv.id, 0);
    if (idx >= 0) sabProbes.push(idx);
  }
  assert.ok(sabProbes.length >= 6, 'Spawned 6 saboteur Soldiers on distant Forward Relay');

  const hpBefore = eng.bivouacs[1].hp;
  for (let t = 0; t < 20; t++) {
    for (const idx of sabProbes) {
      if (eng.alive[idx]) {
        eng.px[idx] = 0.40;
        eng.py[idx] = 0.20;
      }
    }
    eng.step(0.1);
  }
  const hpAfter = eng.bivouacs[1] ? eng.bivouacs[1].hp : 0;
  assert.ok(hpAfter < hpBefore - 1, `Expected distant Forward Relay to take physical sabotage damage with !hasCoreThreat (before=${hpBefore}, after=${hpAfter})`);
});

console.log(`\nWave A4 Victory Routes & Convergence Suite: ${passed}/${passed + failed} PASS`);
if (failed > 0) process.exit(1);
