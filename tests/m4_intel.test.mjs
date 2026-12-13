// Phase C acceptance A93 (logic half; the DOM/GPU half is tests/m4_visual_e2e.py). Plan: docs/specs/phase-c-test-plan.md.
// Run: node tests/m4_intel.test.mjs
import { createRunner, assert, SPEC } from './m4_harness.mjs';
import { NMBEngine } from '../src/sim.js';

const { test, run } = createRunner('tests/m4_intel.test.mjs');

test('A93-01', 'Explorer shadowing raises intelPct continuously within [0, 100]; Expansion gives +35%', 'C4', ['stepIntel', 'newIntelMatrix'], (M4) => {
  const eng = new NMBEngine(93, { m4: true });
  const m = M4.newIntelMatrix(eng);
  let prev = 0;
  for (let i = 0; i < 300; i++) {
    M4.stepIntel(m, 0, 1, { explorersWatching: 3, sectorDensity: 0.5, dt: 0.1 });
    const v = m.get(0, 1);
    assert.ok(v >= prev, 'rises while shadowing');
    assert.ok(v >= 0 && v <= 100);
    prev = v;
  }
  const a = M4.newIntelMatrix(eng), b = M4.newIntelMatrix(eng);
  for (let i = 0; i < 20; i++) {
    M4.stepIntel(a, 0, 1, { explorersWatching: 2, sectorDensity: 0.5, dt: 0.1 });
    M4.stepIntel(b, 0, 1, { explorersWatching: 2, sectorDensity: 0.5, dt: 0.1, direction: 'expansion' });
  }
  assert.ok(Math.abs(b.get(0, 1) / a.get(0, 1) - 1.35) < 1e-6, 'Expansion = +35% gain rate');
});

test('A93-02', 'killing scouts drops intelPct -20% per lost cluster (clamped >= 0), then -8%/s unmonitored, then STALE (E108)', 'C4', ['stepIntel', 'newIntelMatrix', 'killScouts', 'intelState'], (M4) => {
  const eng = new NMBEngine(94, { m4: true });
  const m = M4.newIntelMatrix(eng);
  m.set(0, 1, 90);
  M4.killScouts(m, 0, 1, { clusters: 1 });
  assert.equal(m.get(0, 1), 70, '-20% for one cluster');
  M4.stepIntel(m, 0, 1, { explorersWatching: 0, sectorDensity: 0, dt: 1 });
  assert.ok(Math.abs(m.get(0, 1) - 62) < 1e-6, '-8%/s while unmonitored');
  M4.killScouts(m, 0, 1, { clusters: 9 });
  assert.equal(m.get(0, 1), 0, 'clamped >= 0');
  assert.equal(M4.intelState(m.get(0, 1), { recentlyLostScouts: true }), 'SPOOFED', 'Q9: compromised uses SPOOFED');
  assert.equal(M4.intelState(m.get(0, 1), { recentlyLostScouts: false }), 'STALE', 'low uncompromised intel is STALE');
});

test('A93-03', 'overlay tier by intelPct: >=70 LIVE, 35-69 PARTIAL, <35 STALE; uncontacted rivals hidden (E105)', 'C4', ['overlayLine'], (M4) => {
  assert.match(M4.overlayLine({ rival: 'ECITON-02', intelPct: 86, contacted: true }), /INTEL 86% . LIVE/);
  assert.match(M4.overlayLine({ rival: 'MELIPONA-04', intelPct: 52, contacted: true }), /PARTIAL/);
  assert.match(M4.overlayLine({ rival: 'POLYERGUS-01', intelPct: 18, contacted: true }), /STALE/);
  assert.equal(M4.overlayLine({ rival: 'X', intelPct: 99, contacted: false }), null, 'hidden until first contact');
});

test('A93-04', 'matchup tags appear iff intelPct >= 50 on a top rival; below shows INTEL INSUFFICIENT', 'C4', ['matchupTagFor'], (M4) => {
  for (const pct of [0, 20, 49.99]) assert.equal(M4.matchupTagFor({ intelPct: pct, scale: 'swarm' }).text, 'INTEL INSUFFICIENT');
  for (const pct of [50, 75, 100]) assert.notEqual(M4.matchupTagFor({ intelPct: pct, scale: 'swarm', rival: 'ECITON' }).text, 'INTEL INSUFFICIENT');
  assert.match(M4.matchupTagFor({ intelPct: 80, scale: 'swarm', rival: 'ECITON', cardCounters: 'swarm' }).text, /^EFFECTIVE VS ECITON \(SWARM\)$/);
  assert.match(M4.matchupTagFor({ intelPct: 80, scale: 'condensed', rival: 'MELIPONA', cardCounters: 'swarm' }).text, /^INEFFECTIVE VS MELIPONA \(CONDENSED\)$/);
});

test('A93-05', 'equal parity: rivals use the same intel and spoof rules; Signal Spoof 1 per window, pierced at intelPct >= 85', 'C4', ['spoofRead', 'spoofUsesLeft'], (M4) => {
  const eng = new NMBEngine(95, { m4: true });
  const spoof = { realScale: 'condensed', realDirection: 'aggression', shownDirection: 'collection' };
  assert.equal(M4.spoofRead(spoof, { intelPct: 84.9, contact: false }).direction, 'collection');
  assert.equal(M4.spoofRead(spoof, { intelPct: 85, contact: false }).direction, 'aggression', 'pierced at 85');
  assert.equal(M4.spoofRead(spoof, { intelPct: 10, contact: true }).direction, 'aggression', 'pierced by combat contact');
  assert.equal(M4.spoofUsesLeft(eng, 0), 1);
  assert.equal(M4.spoofUsesLeft(eng, 1), 1, 'rival hive has the same allowance');
});

test('A94-03', 'R105 Late-Game Domino Collapse: >=65% dominance + crippled rival for 1 window triggers R34 vassalage', 'C4', ['evaluateDominoCollapse'], (M4) => {
  const eng = new NMBEngine(9401, { m4: true });
  eng.playerProbeCount = 500;
  assert.ok(eng.rivals.length >= 1, 'engine has rivals');
  eng.rivals[0].alive = true;
  eng.rivals[0].probes = 10;
  eng.rivals[0].relays = [];
  eng.rivals[0].disposition = 'hostile';
  const low = M4.evaluateDominoCollapse(eng, { dominancePct: 60 });
  assert.equal(low.triggered, false, 'below 65% dominance does not trigger Domino Collapse');
  assert.equal(eng.rivals[0].disposition, 'hostile');
  const high = M4.evaluateDominoCollapse(eng, { dominancePct: 68 });
  assert.equal(high.triggered, true, '>= 65% dominance triggers Domino Collapse');
  assert.equal(eng.rivals[0].disposition, 'vassal', 'crippled rival enters R34 vassalage');
});

test('A95-02', 'R105 Progressive Disclosure Ladder (W1-W4+) & R96 card rewrite pass (0 bare +X% filler cards)', 'C4', ['progressiveDisclosureStage', 'auditCardCatalogForFiller'], (M4) => {
  const w1 = M4.progressiveDisclosureStage(1);
  const w2 = M4.progressiveDisclosureStage(2);
  const w3 = M4.progressiveDisclosureStage(3);
  const w4 = M4.progressiveDisclosureStage(4);
  assert.equal(w1.thinkingOverlay, false, 'W1: overlay hidden');
  assert.equal(w2.thinkingOverlay, true, 'W2: Thinking Overlay unlocks');
  assert.equal(w2.modularRelays, false, 'W2: Modular Relays still gated');
  assert.equal(w3.modularRelays, true, 'W3: Modular Relays unlock');
  assert.equal(w3.sitedTrials, true, 'W3: Sited Trials unlock');
  assert.equal(w3.signalSpoof, false, 'W3: Signal Spoof locked until W4+ (Q10)');
  assert.equal(w4.umbraEclipses, true, 'W4+: Umbra Eclipses unlock');
  assert.equal(w4.thermalSignatures, true, 'W4+: Thermal Signatures unlock');
  assert.equal(w4.signalSpoof, true, 'W4+: Signal Spoof unlocks');
  const audit = M4.auditCardCatalogForFiller();
  assert.ok(audit.checked >= 96, `checked ${audit.checked} catalog cards`);
  assert.equal(audit.fillerCount, 0, `0 bare +X% filler cards (offenders: ${JSON.stringify(audit.offenders)})`);
});

test('A93-08', 'M4 introspection confirm persists string rarity labels (non-numeric) into appliedCards and m2.passiveSchemas', 'C4', ['buildDraftPool'], () => {
  const eng = new NMBEngine(99, { m4: true });
  eng._enterIntrospection();
  assert.equal(eng.phase, 'introspection', 'entered M4 introspection');
  for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
    const list = eng.introspectionPools[poolName] || [];
    assert.equal(list.length, 5, `${poolName} pool offers 5 cards`);
    // Ensure at least one schema card in blueprint pool is picked if offered
    const schemaIdx = poolName === 'blueprint' ? list.findIndex((c) => c.bpKind === 'schema') : -1;
    if (schemaIdx >= 0) {
      eng.pickPoolCard(poolName, schemaIdx);
      const secondIdx = schemaIdx === 0 ? 1 : 0;
      eng.pickPoolCard(poolName, secondIdx);
    } else {
      eng.pickPoolCard(poolName, 0);
      eng.pickPoolCard(poolName, 1);
    }
  }
  assert.equal(eng.confirmIntrospectionPools(), true, 'confirmIntrospectionPools succeeds');
  assert.ok(eng.appliedCards.length > 0, 'appliedCards populated');
  for (const c of eng.appliedCards) {
    assert.equal(typeof c.rarity, 'string', `appliedCard ${c.id} rarity must be string`);
    assert.ok(!/^\d+$/.test(c.rarity), `appliedCard ${c.id} rarity "${c.rarity}" must not be numeric`);
  }
  // Explicitly verify passiveSchemas too (force a schema card if random draft had none)
  if (eng.m2.passiveSchemas.length === 0) {
    const schemaCard = eng.introspectionPools.blueprint.find((c) => c.bpKind === 'schema') || {
      id: 'bp_test_schema', pool: 'blueprint', bpKind: 'schema', title: 'Test Schema', era: 'early', rarity: 2, rarityLabel: 'Specialized', tag: 'Schema'
    };
    eng._applyCard(schemaCard);
  }
  assert.ok(eng.m2.passiveSchemas.length > 0, 'passiveSchemas populated');
  for (const s of eng.m2.passiveSchemas) {
    assert.equal(typeof s.rarity, 'string', `passiveSchema ${s.id} rarity must be string`);
    assert.ok(!/^\d+$/.test(s.rarity), `passiveSchema ${s.id} rarity "${s.rarity}" must not be numeric`);
  }
});

test('A93-09', 'M4 autoCycle hands-off completes 2+ full windows with directiveLocked and orientationLocked[0] === windowNum', 'C4', ['commitOrientation'], () => {
  const eng = new NMBEngine(9309, { m4: true });
  eng.autoCycle = true;
  assert.equal(eng.phase, 'orientation', 'M4 starts in orientation');
  // Advance Window 1 -> Window 2 -> Window 3 completely hands-off via _advanceNextWindow / step
  for (let i = 0; i < 60 && eng.phase !== 'accumulation'; i++) eng.step(0.1);
  assert.equal(eng.phase, 'accumulation', 'autoCycle exits W1 orientation/introspection into accumulation');
  assert.equal(eng.directiveLocked, true, 'W1 directiveLocked must be true');
  assert.equal(eng.m4.orientationLocked[0], eng.windowNum, 'W1 orientationLocked[0] === windowNum');

  // Force Window 1 -> Window 2 advance
  assert.equal(eng._advanceNextWindow(), true, 'W1 -> W2 advance succeeds');
  assert.equal(eng.windowNum, 2, 'advanced to window 2');
  assert.equal(eng.directiveLocked, true, 'W2 autoCycle must auto-lock directive on new window');
  assert.equal(eng.m4.orientationLocked[0], 2, 'W2 orientationLocked[0] === 2');
  assert.equal(eng.phase, 'accumulation', 'W2 autoCycle flows through orientation + introspection into accumulation');

  // Force Window 2 -> Window 3 advance
  assert.equal(eng._advanceNextWindow(), true, 'W2 -> W3 advance succeeds');
  assert.equal(eng.windowNum, 3, 'advanced to window 3');
  assert.equal(eng.directiveLocked, true, 'W3 autoCycle must auto-lock directive on new window');
  assert.equal(eng.m4.orientationLocked[0], 3, 'W3 orientationLocked[0] === 3');
  assert.equal(eng.phase, 'accumulation', 'W3 autoCycle flows through orientation + introspection into accumulation');
});

test('A93-10', 'M4 introspection preserves volatileBuffer blueprint_gamble offers (length 5, 5th offDirection pivot) and codifies/fails cleanly', 'C4', ['buildDraftPool'], () => {
  let sawPass = false;
  let sawFail = false;
  for (let s = 1; s <= 25 && !(sawPass && sawFail); s++) {
    const eng = new NMBEngine(20100 + s * 13, { m4: true });
    eng.phase = 'accumulation';
    eng.archivedBlueprints.push({ id: 'BP-FILL', name: 'Filler', tier: 4, cat: 3, cost: 80, efficiency: 1.2, origin: 'INSIGHT' });
    eng.volatileBuffer.push({
      id: 'BP-HUGE', name: 'DIR-MK-V MATRIX', tier: 5, cat: 5, cost: 180,
      efficiency: 1.9, anomalyDelta: 0, flawed: false, diagnosed: true, diagProgress: 1, decay: 1.0, origin: 'REVELATION'
    });
    eng._enterIntrospection();
    assert.equal(eng.phase, 'introspection', 'entered M4 introspection');
    const bpPool = eng.introspectionPools.blueprint;
    assert.equal(bpPool.length, 5, 'M4 blueprint pool must remain length 5 with volatile offer');
    assert.equal(bpPool[0].kind, 'blueprint_gamble', 'volatileBuffer blueprint must appear as blueprint_gamble at slot 0');
    assert.equal(bpPool[0].rarity, 'Volatile', 'volatile blueprint keeps string rarity Volatile');
    assert.equal(bpPool[4].offDirection, true, '5th card must remain the offDirection pivot card');
    assert.equal(eng.introspectionOffers[0].kind, 'blueprint_gamble', 'introspectionOffers[0] mirrors blueprint_gamble');
    assert.ok(bpPool[0].fidelityPct >= 5 && bpPool[0].fidelityPct < 100, 'fidelityPct is a partial gamble');

    const xp0 = eng.schemaXp;
    const arch0 = eng.archivedBlueprints.length;
    assert.equal(eng.chooseIntrospectionCard(0), true, 'chooseIntrospectionCard(0) succeeds under M4');
    assert.equal(eng.phase, 'accumulation', 'M4 introspection confirm transitions to accumulation');
    if (eng.archivedBlueprints.length > arch0) sawPass = true;
    else {
      sawFail = true;
      assert.ok(eng.schemaXp >= xp0 + Math.min(40, Math.round(180 * 0.25)), 'failed M4 gamble grants failure schemaXp');
    }
  }
  assert.ok(sawFail, 'M4 volatile blueprint gamble must exercise failure path across seeds');
  assert.ok(sawPass, 'M4 volatile blueprint gamble must exercise codification pass path across seeds');
});

run();

