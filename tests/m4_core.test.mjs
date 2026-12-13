// Phase C acceptance A82, A83, A84 (plus A94/A95 C1 sub-checks). Plan: docs/specs/phase-c-test-plan.md. Run: node tests/m4_core.test.mjs
import { readFileSync } from 'node:fs';
import { createRunner, assert, GAME, SPEC } from './m4_harness.mjs';
import { NMBEngine } from '../src/sim.js';
import { replayStateHash } from '../src/ux/replay.js';

const { test, run } = createRunner('tests/m4_core.test.mjs');
const GOLDEN = JSON.parse(readFileSync(new URL('./fixtures/m4_pre_phase_c_golden.json', import.meta.url), 'utf8'));

function hashAfter(config, seed = 771122, steps = 40) {
  const e = new NMBEngine(seed, config);
  e.phase = 'accumulation';
  for (let i = 0; i < steps; i++) e.step(0.1);
  return replayStateHash(e);
}

// ---- A82: flag-off Golden Hash and m4Version 1 migration (R93, R102, E103) -> wave C1
test('A82-01', 'flag-off: GAME.m4 is not true and config.m4=false matches pinned Pre-Phase-C Golden Hash (R93, Q1)', 'C1', null, () => {
  assert.notEqual(GAME.m4, true, 'GAME.m4 stays false until Wave C6 passes');
  for (const seed of [771122, 20261209, 5]) {
    const expected = GOLDEN.hashes[String(seed)];
    assert.equal(typeof expected, 'number', `pinned golden hash exists for seed ${seed}`);
    assert.equal(hashAfter({ m4: false }, seed, GOLDEN.steps), expected, `m4:false matches pinned golden hash for seed ${seed}`);
    assert.equal(hashAfter({}, seed, GOLDEN.steps), expected, `no-flag matches pinned golden hash for seed ${seed}`);
  }
});

test('A82-02', 'legacy v2 save migrates improvisation/Architect/Balanced with 0 loss using real v2 keys (E103, Q2)', 'C1', ['migrateM4Save', 'M4_VERSION'], (M4) => {
  assert.equal(M4.M4_VERSION, 1);
  const probeHist = new Array(30).fill(0);
  probeHist[2 * 5 + 0] = 10; // CAT_LOGISTIC MK-I
  probeHist[4 * 5 + 0] = 14; // CAT_ARCHITECT MK-I -> folds into CAT_LOGISTIC MK-I
  probeHist[4 * 5 + 2] = 6;  // CAT_ARCHITECT MK-III -> folds into CAT_LOGISTIC MK-III
  probeHist[0 * 5 + 0] = 870; // CAT_COLLECTOR MK-I (total 900 probes -> swarm)
  const legacy = {
    v: 2,
    seed: 20261209,
    windowDirective: 'improvisation',
    directiveMastery: { collection: 10, expansion: 0, aggression: 0, consolidation: 15, improvisation: 120 },
    probeHist,
    scaleTier: 1,
    m2: { playerPeakProbes: 900 },
    rivals: [{ id: 1, personality: 'erratic' }]
  };
  const out = M4.migrateM4Save(JSON.parse(JSON.stringify(legacy)));
  assert.equal(out.m4.m4Version, 1);
  assert.equal(out.windowDirective, 'consolidation');
  assert.equal(out.directiveMastery.consolidation, 135, 'Mastery XP kept (15 + 120 = 135)');
  assert.equal(out.directiveMastery.improvisation, undefined, 'improvisation mastery folded away');
  assert.equal(out.probeHist[2 * 5 + 0], 24, 'Architect MK-I folded into Logistic MK-I');
  assert.equal(out.probeHist[2 * 5 + 2], 6, 'Architect MK-III folded into Logistic MK-III');
  assert.equal(out.probeHist[4 * 5 + 0], 0, 'Architect slot cleared');
  assert.equal(out.probeHist[4 * 5 + 2], 0, 'Architect slot cleared');
  assert.ok(SPEC.scales.includes(out.m4.swarmScale));
  assert.equal(out.m4.swarmScale, 'swarm', 'high headcount -> swarm');
  assert.equal(out.m4.policyGenomes[0].length, SPEC.genomeAxes);
  assert.ok(out.m4.policyGenomes[0] instanceof Int16Array);
  assert.equal(out.m4.policyGenomes[1].length, SPEC.genomeAxes);
  assert.ok(out.m4.intelMatrix);
  assert.ok(SPEC.maxProbes.includes(out.m4.maxProbesHeader), 'maxProbes is a header constant');
  const lowHist = new Array(30).fill(0);
  lowHist[0] = 12;
  const low = M4.migrateM4Save({ ...legacy, probeHist: lowHist, m2: { playerPeakProbes: 12 } });
  assert.equal(low.m4.swarmScale, 'condensed', 'low headcount -> condensed');
  // clamp: out-of-range m4 fields never survive a load
  const dirty = M4.migrateM4Save({ ...legacy, m4: { m4Version: 1, maxProbesHeader: 999999, swarmScale: 'x' } });
  assert.ok(SPEC.maxProbes.includes(dirty.m4.maxProbesHeader));
  assert.ok(SPEC.scales.includes(dirty.m4.swarmScale));
  assert.equal(M4.migrateM4Save(JSON.parse(JSON.stringify(out))).m4.m4Version, 1, 'idempotent');
});

// ---- A83: 4 Directions, Binary Scale, 5 Castes, quotas (R94, R95, R103, E96) -> wave C1
test('A83-01', '4 Directions, 2 Scales, 5 Castes; Improvisation, Balanced and Architect are gone', 'C1', ['DIRECTIONS', 'SCALES', 'CASTES'], (M4) => {
  assert.deepEqual([...M4.DIRECTIONS], SPEC.directions);
  assert.deepEqual([...M4.SCALES], SPEC.scales);
  assert.equal(M4.CASTES.length, SPEC.castes);
  for (const gone of ['architect', 'balanced', 'improvisation']) {
    assert.ok(!M4.CASTES.includes(gone) && !M4.DIRECTIONS.includes(gone) && !M4.SCALES.includes(gone), gone);
  }
  assert.ok(M4.CASTES.includes('logistic') && M4.CASTES.includes('director') && M4.CASTES.includes('explorer'));
  assert.equal(M4.CASTES.length * 5, 25, '5 castes x 5 tiers = 25 cells (was 30)');
});

test('A83-02', 'Director is a mobile coherenceCapacity source that moves the Regional Tax', 'C1', ['coherenceCapacityAt', 'spawnTestProbe', 'moveTestProbe'], (M4) => {
  const eng = new NMBEngine(31337, { m4: true });
  const region = 7;
  const before = M4.coherenceCapacityAt(eng, region);
  const dir = M4.spawnTestProbe(eng, { caste: 'director', region });
  assert.ok(M4.coherenceCapacityAt(eng, region) > before, 'Director adds capacity where it stands');
  M4.moveTestProbe(eng, dir, { region: 8 });
  assert.equal(M4.coherenceCapacityAt(eng, region), before, 'capacity leaves with the Director');
  assert.ok(M4.coherenceCapacityAt(eng, 8) > 0);
});

test('A83-03', 'merge conserves mass 1:1 and carries mass-weighted HP, cargo, XP (0 free heal)', 'C1', ['mergeProbes'], (M4) => {
  const a = { mass: 3, hp: 30, hpMax: 60, cargo: 6, xp: 12 };
  const b = { mass: 1, hp: 10, hpMax: 20, cargo: 2, xp: 4 };
  const m = M4.mergeProbes(a, b);
  assert.equal(m.mass, 4, 'mass conserved 1:1');
  assert.equal(m.cargo, 8);
  assert.equal(m.xp, 16);
  assert.equal(m.hp, 40, 'HP is the sum of carried HP: no free heal');
  assert.ok(m.hp / m.hpMax <= (a.hp + b.hp) / (a.hpMax + b.hpMax) + 1e-9, 'HP fraction never rises on merge');
});

test('A83-04', 'quotas: 50% equal per-hive reserve + 50% commons, header maxProbes, Schism carved from parent', 'C1', ['computeQuotas', 'carveSchismQuota'], (M4) => {
  for (const maxProbes of SPEC.maxProbes) {
    const hives = 5;
    const q = M4.computeQuotas({ maxProbes, activeHives: hives });
    const reserve = Math.floor(0.5 * maxProbes / hives);
    assert.equal(q.reservePerHive, reserve);
    assert.equal(q.commons, maxProbes - reserve * hives, 'commons take the rest');
    assert.ok(reserve * hives + q.commons <= maxProbes);
  }
  const q0 = M4.computeQuotas({ maxProbes: 524288, activeHives: 4 });
  assert.equal(q0.reservePerHive, 65536);
  const q1 = M4.carveSchismQuota(q0, { parent: 2 });
  assert.equal(q1.reserve[2] + q1.reserve[q1.childIndex], q0.reserve[2], 'child slots come from the parent hive only');
  for (const h of [0, 1, 3]) assert.equal(q1.reserve[h], q0.reserve[h], `hive ${h} unchanged (no cascade)`);
  assert.equal(q1.commons, q0.commons);
});

test('A83-05', 'Named-Sink Condensation at cap: Condensed 100% hull; Swarm 75% hull + 25% Slag + 0.08 drift; mass conserved', 'C1', ['condenseAtCap', 'FLAG_CORRUPT'], (M4) => {
  const c = M4.condenseAtCap({ scale: 'condensed', mass: 100 });
  assert.equal(c.hull, 100); assert.equal(c.slag, 0);
  const s = M4.condenseAtCap({ scale: 'swarm', mass: 100 });
  assert.equal(s.hull, 75); assert.equal(s.slag, 25);
  assert.equal(s.slagFlags & M4.FLAG_CORRUPT, M4.FLAG_CORRUPT);
  assert.ok(Math.abs(s.drift - SPEC.driftSwarmCap) < 1e-9);
  assert.equal(s.hull + s.slag, 100, 'zero mass deleted');
});

test('A83-06', 'Regional Coherence Tax matches the closed form on the 5-tier histogram (gamma 1.35)', 'C1', ['regionalTax', 'massWeightedHeadcount'], (M4) => {
  const tierCount = [40, 20, 10, 4, 1];
  const mwh = M4.massWeightedHeadcount(tierCount);
  assert.ok(mwh >= 75, 'mass-weighted headcount is at least the raw headcount');
  const kappa = 0.5, quota = 60, cap = 3;
  const want = Math.pow((mwh / quota) / (1 + kappa * cap), SPEC.gamma);
  const got = M4.regionalTax({ tierCount, quota, coherenceCapacity: cap, kappa, gamma: SPEC.gamma });
  assert.ok(Math.abs(got - want) < 1e-9);
  assert.ok(M4.regionalTax({ tierCount, quota, coherenceCapacity: cap + 1, kappa, gamma: SPEC.gamma }) < got, 'more capacity, less tax');
  assert.equal(M4.regionalTax({ tierCount: [0, 0, 0, 0, 0], quota, coherenceCapacity: 0, kappa, gamma: SPEC.gamma }), 0);
});

test('A83-07', 'E96 + no-split: Swarm to Condensed deletes 0 probes; Condensed to Swarm keeps elite tiers', 'C1', ['setScale', 'totalMass', 'liveCount', 'massIncome', 'tierHistogram'], (M4) => {
  const eng = new NMBEngine(4242, { m4: true });
  const mass0 = M4.totalMass(eng);
  const n0 = M4.liveCount(eng);
  M4.setScale(eng, 0, 'condensed');
  assert.equal(M4.liveCount(eng), n0, 'no probe deleted on the switch');
  for (let i = 0; i < 600; i++) eng.step(0.1);
  assert.equal(M4.totalMass(eng), mass0 + M4.massIncome(eng), 'finite mass ledger holds while probes merge');
  const elites = M4.tierHistogram(eng, 0).slice(1).reduce((x, y) => x + y, 0);
  M4.setScale(eng, 0, 'swarm');
  assert.ok(M4.tierHistogram(eng, 0).slice(1).reduce((x, y) => x + y, 0) >= elites, 'no-split: existing elites stay');
});

// ---- A84: Orientation-First, Pick 2 of 5, Doctrine Routing, Sited Trials (R96, R104, E105)
test('A84-01', 'window cycle runs Orientation -> Introspection -> Accumulation; window 1 leaks no rival intel (E105)', 'C4', ['PHASE_ORDER', 'orientationBrief'], (M4) => {
  assert.deepEqual([...M4.PHASE_ORDER], ['orientation', 'introspection', 'accumulation']);
  const eng = new NMBEngine(99, { m4: true });
  const seen = [];
  for (let i = 0; i < 4000 && seen.length < 6; i++) {
    eng.step(0.1);
    if (seen[seen.length - 1] !== eng.phase) seen.push(eng.phase);
  }
  assert.deepEqual(seen.slice(0, 3), ['orientation', 'introspection', 'accumulation']);
  if (eng.windowNum === 1) assert.deepEqual(M4.orientationBrief(eng).rivals, [], 'W1: no rival fog intel');
});

test('A84-02', 'Pick 2 of 5 per pool: 3 pools, 6 picks, 1 reroll per pool, 4 weighted slots + 1 off-Direction at +1 rarity', 'C4', ['buildDraftPool', 'PICKS_PER_WINDOW'], (M4) => {
  const eng = new NMBEngine(1234, { m4: true });
  const pool = M4.buildDraftPool(eng, 'accumulation', { direction: 'collection', scale: 'swarm' });
  assert.equal(pool.offered.length, 5);
  assert.equal(pool.picksAllowed, 2);
  assert.equal(pool.rerollsLeft, 1);
  assert.equal(pool.offered.filter((c) => c.offDirection).length, 1);
  const off = pool.offered.find((c) => c.offDirection);
  assert.equal(off.rarity, off.baseRarity + 1);
  assert.equal(pool.offered.filter((c) => c.weighted).length, 4);
  assert.equal(M4.PICKS_PER_WINDOW, 6, '3 pools x 2 picks');
  // TODO(open question Q3): "weight 4 slots modestly" has no number; only the 4/1 split is asserted.
});

test('A84-03', 'Doctrine Priority routes XP physically: Archive at Core, Field at powered Relay, Autonomy in place', 'C3', ['routeXp'], (M4) => {
  const eng = new NMBEngine(77, { m4: true });
  const probe = { id: 1, xp: 10, x: 0.3, y: 0.3 };
  assert.equal(M4.routeXp(eng, probe, 'archive').bankAt, 'core');
  assert.equal(M4.routeXp(eng, probe, 'field', { poweredRelayNear: true }).bankAt, 'relay');
  assert.equal(M4.routeXp(eng, probe, 'field', { poweredRelayNear: false }).bankAt, 'core', 'no powered Relay: falls back to the Core haul');
  const a = M4.routeXp(eng, probe, 'autonomy');
  assert.equal(a.bankAt, 'inPlace');
  assert.equal(a.volatile, true, 'Autonomy XP stays Volatile longer');
  // TODO(open question Q4): fallback when Field has no powered Relay is not stated; asserted as Core. Maintainer to confirm.
});

test('A84-04', 'Sited Trial odds read sector Flux/heat/Drift; E109 raid drops 50% escrow as FLAG_BLACKBOX, nothing deleted', 'C3', ['trialOutcomeOdds', 'abortTrialAtSector', 'FLAG_BLACKBOX'], (M4) => {
  const cold = M4.trialOutcomeOdds({ flux: 0.1, heat: 0.1, drift: 0.05, contested: false });
  const hot = M4.trialOutcomeOdds({ flux: 1.0, heat: 0.9, drift: 0.6, contested: true });
  assert.ok(cold.revelation > hot.revelation, 'cold low-Drift favors Revelation');
  assert.ok(hot.aberration > cold.aberration, 'hot contested favors Aberration');
  for (const o of [cold, hot]) assert.ok(Math.abs(o.revelation + o.insight + o.anomaly + o.aberration - 1) < 1e-9);
  const eng = new NMBEngine(8, { m4: true });
  const r = M4.abortTrialAtSector(eng, { escrowMass: 40, escrowXp: 20, reason: 'captured' });
  assert.equal(r.deposit.mass, 20);
  assert.equal(r.deposit.xp, 10);
  assert.equal(r.deposit.flags & M4.FLAG_BLACKBOX, M4.FLAG_BLACKBOX);
  assert.equal(r.refund.mass + r.deposit.mass, 40, 'zero mass deleted');
  assert.equal(r.refund.xp + r.deposit.xp, 20, 'zero XP deleted');
});

// ---- A94 / A95 C1 sub-checks (R94 Consolidation + Mycelia hubs, R103 3-source HUD cap)
test('A94-01', 'R94 Consolidation bonuses (fresh-inflow Archive, repair-only Exhaustion) and Mycelia Condensed hub thickening (0 deleted links)', 'C1', ['consolidationEffects', 'condenseMyceliaHubs'], (M4) => {
  const c = M4.consolidationEffects({
    buildRate: 10,
    capacitorChargeRate: 10,
    freshArchiveInflow: 20,
    existingArchiveStock: 500,
    repairWorkDone: 40
  });
  assert.ok(Math.abs(c.buildRate - 13.5) < 1e-9, '+35% build/repair');
  assert.ok(Math.abs(c.capacitorChargeRate - 13.0) < 1e-9, '+30% Capacitor charge');
  assert.ok(c.archiveBonus > 0, 'fresh inflow earns Archive bonus');
  assert.equal(c.existingStockBonus, 0, '0 bonus on existing archive stockpile');
  assert.ok(c.exhaustionRecovered > 0, 'completed repair work recovers Exhaustion');
  const idle = M4.consolidationEffects({ freshArchiveInflow: 0, existingArchiveStock: 500, repairWorkDone: 0 });
  assert.equal(idle.archiveBonus, 0, '0 fresh inflow -> 0 Archive bonus');
  assert.equal(idle.exhaustionRecovered, 0, '0 repair work -> 0 free Exhaustion halving');

  const net = {
    hubs: [{ id: 1, thickness: 1, capacity: 10 }, { id: 2, thickness: 2, capacity: 20 }],
    links: [{ from: 1, to: 2 }, { from: 2, to: 3 }]
  };
  const out = M4.condenseMyceliaHubs(net);
  assert.equal(out.deletedLinks, 0, '0 deleted links for sessile Mycelia');
  assert.equal(out.links.length, net.links.length);
  assert.ok(out.hubs[0].thickness > net.hubs[0].thickness && out.hubs[1].capacity > net.hubs[1].capacity, 'hubs thickened');
});

test('A95-01', 'R103 HUD Drift/Fidelity attribution caps at <= 3 named sources', 'C1', ['capAttributionSources'], (M4) => {
  const seven = [
    { name: 'Exhaustion', value: 0.12 },
    { name: 'Solar Storm', value: 0.30 },
    { name: 'Volatile Compress', value: 0.50 },
    { name: 'Regional Tax', value: 0.22 },
    { name: 'Drift Cut', value: -0.40 },
    { name: 'Ion Surge', value: 0.05 },
    { name: 'Ambient Noise', value: 0.01 }
  ];
  const capped = M4.capAttributionSources(seven);
  assert.equal(capped.length, 3, 'capped at 3 named sources');
  assert.deepEqual(capped.map((s) => s.name), ['Volatile Compress', 'Drift Cut', 'Solar Storm']);
  const eng = new NMBEngine(95, { m4: true });
  assert.ok(eng.m4.getDriftAttribution().length <= 3);
  assert.ok(eng.m4.getFidelityAttribution().length <= 3);
});

run();
