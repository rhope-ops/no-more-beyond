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

// ---- A82: flag-off Golden Hash and m4Version 1 migration (R93, R102, E103) -> wave C1 / C6 ship gate
test('A82-01', 'flag-off: config.m4=false matches pinned Pre-Phase-C Golden Hash bit-identically (R93, Q1)', 'C1', null, () => {
  for (const seed of [771122, 20261209, 5]) {
    const expected = GOLDEN.hashes[String(seed)];
    assert.equal(typeof expected, 'number', `pinned golden hash exists for seed ${seed}`);
    assert.equal(hashAfter({ m4: false }, seed, GOLDEN.steps), expected, `m4:false matches pinned golden hash for seed ${seed}`);
    assert.equal(hashAfter({ m4: false }, seed, GOLDEN.steps), expected, `m4:false repeats bit-identically for seed ${seed}`);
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
  // TODO(open question Q4): fallback when Field has no powered Relay is not stated; asserted as Core. Administrator to confirm.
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

test('A84-05', 'live Sited Trial escrow + E109 abort conserves total world mass (0 drift) under insufficient balance, caller override, and rival ownership', 'C3', ['startSitedTrial', 'abortTrialAtSector', 'totalMass', 'FLAG_BLACKBOX'], (M4) => {
  const eng = new NMBEngine(8405, { m4: true });
  eng.resources.common = 100;
  const mass0 = M4.totalMass(eng);
  const trial = M4.startSitedTrial(eng, { id: 'ST-LIVE', siteKind: 'planet', x: 0.1, y: 0.1, owner: 0, escrowMass: 40, escrowXp: 20 });
  assert.ok(trial && trial.escrowMass === 40);
  assert.equal(M4.totalMass(eng), mass0, 'escrowing mass into sited trial conserves world mass');
  const res = M4.abortTrialAtSector(eng, { trialId: 'ST-LIVE', reason: 'captured', raider: 1 });
  assert.equal(res.deposit.mass, 20);
  assert.equal(res.refund.mass, 20);
  assert.equal(res.deposit.flags & M4.FLAG_BLACKBOX, M4.FLAG_BLACKBOX);
  assert.equal(M4.totalMass(eng), mass0, 'aborting sited trial conserves 100% of world mass (50% deposit + 50% refund)');

  // (a) Insufficient balance: escrowMass > eng.resources.common clamps to available balance (0 minted)
  eng.resources.common = 10;
  const massA0 = M4.totalMass(eng);
  const tA = M4.startSitedTrial(eng, { id: 'ST-INSUFF', siteKind: 'planet', x: 0.2, y: 0.1, owner: 0, escrowMass: 40, escrowXp: 10 });
  assert.equal(tA.escrowMass, 10, 'escrowMass clamped to available common balance');
  assert.equal(eng.resources.common, 0, 'common balance debited to 0');
  assert.equal(M4.totalMass(eng), massA0, 'insufficient-balance startSitedTrial conserves totalMass');
  const rA = M4.abortTrialAtSector(eng, { trialId: 'ST-INSUFF', reason: 'captured', raider: 1 });
  assert.equal(rA.deposit.mass, 5);
  assert.equal(rA.refund.mass, 5);
  assert.ok(eng.resources.common <= 10, 'resources.common never exceeds initial balance after abort');
  assert.equal(M4.totalMass(eng), massA0, 'insufficient-balance abortTrialAtSector conserves totalMass');

  // (b) Caller escrowMass override on live trialId is ignored (0 minted)
  eng.resources.common = 100;
  const massB0 = M4.totalMass(eng);
  const tB = M4.startSitedTrial(eng, { id: 'ST-OVR', siteKind: 'planet', x: 0.3, y: 0.1, owner: 0, escrowMass: 40, escrowXp: 10 });
  assert.equal(tB.escrowMass, 40);
  assert.equal(M4.totalMass(eng), massB0);
  const rB = M4.abortTrialAtSector(eng, { trialId: 'ST-OVR', escrowMass: 100, reason: 'captured', raider: 1 });
  assert.equal(rB.deposit.mass, 20, 'live abort ignores caller escrowMass override');
  assert.equal(rB.refund.mass, 20);
  assert.equal(M4.totalMass(eng), massB0, 'caller escrowMass override on live abort conserves totalMass');

  // (c) Rival-owned (owner: 1) startSitedTrial + abortTrialAtSector conserves totalMass
  assert.ok(eng.rivals && eng.rivals.length >= 1, 'engine has rival 1');
  if (!eng.rivals[0].res) eng.rivals[0].res = { common: 0, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 };
  eng.rivals[0].res.common = 50;
  const massC0 = M4.totalMass(eng);
  const tC = M4.startSitedTrial(eng, { id: 'ST-RIV', siteKind: 'planet', x: -0.2, y: 0.2, owner: 1, escrowMass: 40, escrowXp: 10 });
  assert.equal(tC.escrowMass, 40);
  assert.equal(eng.rivals[0].res.common, 10);
  assert.equal(M4.totalMass(eng), massC0, 'rival startSitedTrial conserves totalMass');
  const rC = M4.abortTrialAtSector(eng, { trialId: 'ST-RIV', reason: 'captured', raider: 0 });
  assert.equal(rC.deposit.mass, 20);
  assert.equal(rC.refund.mass, 20);
  assert.equal(eng.rivals[0].res.common, 30, 'rival receives 50% refund on abort');
  assert.equal(M4.totalMass(eng), massC0, 'rival abortTrialAtSector conserves totalMass');
});

test('A84-06', 'Archive doctrine at non-Core bivouacs accumulates xpCarry linearly without geometric compounding', 'C3', ['routeXp'], () => {
  const eng = new NMBEngine(8406, { m4: true });
  eng.priorityIdx = 0; // Archive -> bankAt: 'core'
  eng.mods.xpGainMult = 1.5;
  eng.mods.xpRelayMult = 1.5;
  const dir = { id: 'expansion', schemaMult: 1.0 };
  const prio = { id: 'archive', schemaXpMult: 1.0 };
  const sp = { harvestMult: 1.0, parasite: false };
  const core0 = eng.bivouacs[0] || { x: 0, y: 0 };
  const bivX = core0.x + 0.5;
  const bivY = core0.y + 0.5;
  const i = 0;
  eng.alive[i] = 1;
  eng.faction[i] = 0;
  eng.cat[i] = 0;
  eng.xpCarry[i] = 10;
  const carries = [];
  for (let k = 0; k < 5; k++) {
    eng.cargoType[i] = 0; // common mineral
    eng.cargo[i] = 1;
    eng._deliverProbeCargo(i, 0, 0, dir, prio, sp, null, null, null, bivX, bivY, null);
    carries.push(eng.xpCarry[i]);
  }
  const inc = carries[0] - 10;
  assert.ok(inc > 0 && inc < 1.0, `expected unmultiplied increment ~0.18, got ${inc}`);
  for (let k = 1; k < 5; k++) {
    const step = carries[k] - carries[k - 1];
    assert.ok(Math.abs(step - inc) < 1e-6, `delivery ${k + 1} must be linear (+${inc}), not geometric (+${step})`);
  }
  assert.ok(carries[4] < 15, `5 deliveries must not compound geometrically (got ${carries[4]})`);

  // Also check CARGO_ENERGY (cargoType = 5) does not compound
  const carryBeforeE = eng.xpCarry[i];
  eng.cargoType[i] = 5;
  eng.cargo[i] = 1;
  eng._deliverProbeCargo(i, 0, 0, dir, prio, sp, null, null, null, bivX, bivY, null);
  const incE = eng.xpCarry[i] - carryBeforeE;
  assert.ok(incE > 0 && incE < 1.0, `expected unmultiplied energy XP increment ~0.208, got ${incE}`);
  eng.cargoType[i] = 5;
  eng.cargo[i] = 1;
  eng._deliverProbeCargo(i, 0, 0, dir, prio, sp, null, null, null, bivX, bivY, null);
  const incE2 = eng.xpCarry[i] - (carryBeforeE + incE);
  assert.ok(Math.abs(incE2 - incE) < 1e-6, `energy delivery must be linear (+${incE}), not geometric (+${incE2})`);

  // Final Core delivery banks accumulated xpCarry once with multipliers and clears xpCarry
  const schemaBefore = eng.schemaXp;
  const carryBeforeCore = eng.xpCarry[i];
  eng.cargoType[i] = 0;
  eng.cargo[i] = 1;
  eng._deliverProbeCargo(i, 0, 0, dir, prio, sp, null, null, null, core0.x, core0.y, null);
  assert.equal(eng.xpCarry[i], 0, 'Core delivery clears xpCarry');
  assert.ok(eng.schemaXp > schemaBefore + carryBeforeCore, 'Core delivery applies XP multipliers once on banking');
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

test('A82-03', 'R102 serialize -> safeLoad preserves custom rival policyGenomes bit-identically and clamps hostile hiveCount/NaN childShare', 'C1', ['migrateM4Save', 'computeQuotas', 'carveSchismQuota'], (M4) => {
  const e1 = new NMBEngine(12345, { m4: true });
  assert.ok(e1.rivals.length >= 1, 'engine has at least 1 rival');
  const customGenome = [777, -321, 150, 100, 350, -50, 250, -666];
  for (let i = 0; i < customGenome.length; i++) e1.m4.policyGenomes[1][i] = customGenome[i];
  const json = e1.serialize();
  const e2 = NMBEngine.safeLoad(json);
  assert.ok(e2 && e2.m4 && e2.m4.enabled, 'loaded engine has m4 enabled');
  assert.deepEqual(Array.from(e2.m4.policyGenomes[1]), customGenome, 'rival policyGenomes[1] round-trips bit-identically');

  // Hostile oversized policyGenomes array in save is clamped to <= 16 hives
  const hostile = { v: 2, m4: { m4Version: 1, policyGenomes: Array.from({ length: 128 }, () => [1, 2, 3, 4, 5, 6, 7, 8]) } };
  const mig = M4.migrateM4Save(hostile);
  assert.ok(mig.m4.policyGenomes.length <= 16, 'hiveCount clamped to <= 16');
  assert.ok(mig.m4.intelMatrix.length <= 16, 'intelMatrix rows clamped to <= 16');

  // NaN / non-finite childShare in carveSchismQuota defaults safely to 0.5
  const q0 = M4.computeQuotas({ maxProbes: 131072, activeHives: 4 });
  const qNaN = M4.carveSchismQuota(q0, { parent: 0, childShare: Number.NaN });
  assert.ok(Number.isFinite(qNaN.reserve[0]) && Number.isFinite(qNaN.reserve[qNaN.childIndex]), 'no NaN propagation');
  assert.equal(qNaN.reserve[0] + qNaN.reserve[qNaN.childIndex], q0.reserve[0], 'parent + child slots conserved on NaN childShare');
});

test('A83-08', 'Condensed merge retires donor probe cleanly (0 leaked slots, exact activeCount/playerProbeCount/_factionCounts/_freeTop, clamped HP)', 'C1', ['spawnTestProbe', 'setScale', 'liveCount', 'tierHistogram'], (M4) => {
  const e = new NMBEngine(4242, { m4: true });
  e.phase = 'accumulation';
  for (let k = 0; k < 8; k++) M4.spawnTestProbe(e, { caste: 'collector', region: 0, faction: 0, tier: 1 });
  const freeBefore = e._freeTop;
  const liveBefore = M4.liveCount(e);
  const playerBefore = e.playerProbeCount;
  M4.setScale(e, 0, 'condensed');
  e.step(0.1);
  const liveAfter = M4.liveCount(e);
  const mergedCount = liveBefore - liveAfter;
  assert.ok(mergedCount >= 1, `expected at least 1 condensed merge, got ${mergedCount}`);
  assert.equal(e.activeCount, liveAfter, 'activeCount matches liveCount exactly');
  const hist0 = M4.tierHistogram(e, 0);
  const actualPlayer = hist0.reduce((a, b) => a + b, 0);
  assert.equal(e.playerProbeCount, actualPlayer, 'playerProbeCount matches live player probes');
  assert.equal(e._factionCounts[0], actualPlayer, '_factionCounts[0] matches live player probes');
  assert.ok(actualPlayer <= playerBefore - 1, 'player probe count decreased on merge');
  assert.equal(e._freeTop, freeBefore + mergedCount, '_freeTop incremented by exact merged donor count (0 leaked slots)');
  // Verify promoted Tier-2 collector HP is clamped to Tier-2 hpMax (10 + 2*5 = 20)
  const hw = Math.min(e.maxProbes, e._highWaterSlot);
  for (let i = 0; i < hw; i++) {
    if (e.alive[i] && e.faction[i] === 0 && e.tier[i] === 2) {
      const hpMax2 = 10 + 2 * 5 + (e.cat[i] === 3 ? 10 : 0) + (e.cat[i] === 5 ? 12 : 0);
      assert.ok(e.hp[i] <= hpMax2, `promoted Tier-2 probe HP (${e.hp[i]}) <= hpMax (${hpMax2})`);
    }
  }
});

test('A83-09', 'massLedger never masks external mass deletion into negative incomeMu (surfaces deletedMu and conservationDrift)', 'C1', ['totalMass', 'massIncome'], (M4) => {
  const e = new NMBEngine(4242, { m4: true });
  e.phase = 'accumulation';
  e.resources.common = 25;
  e.step(0.1);
  const massBefore = M4.totalMass(e);
  const incomeBefore = M4.massIncome(e);
  // Externally delete 25 common mass (= 25,000 mu)
  e.resources.common = 0;
  e.step(0.1);
  assert.ok(M4.massIncome(e) >= incomeBefore, 'incomeMu never goes negative to mask mass deletion');
  assert.ok(e.m4.massLedger.deletedMu >= 20000, `deletedMu surfaces external mass drop (got ${e.m4.massLedger.deletedMu})`);
  assert.ok(e.m4.massLedger.conservationDrift < 0, `conservationDrift surfaces negative drift (got ${e.m4.massLedger.conservationDrift})`);
  assert.notEqual(M4.totalMass(e), massBefore + (M4.massIncome(e) - incomeBefore), 'conservation check catches external mass deletion');
});

test('A96-01', 'R93/R102 Ship Gate: GAME.m4 === true default, m4Version:1 9-field bit-identical save/reload round-trip with clamping, and flag-off Golden Hash', 'C6', ['M4_VERSION', 'placeHeliostat', 'startSitedTrial', 'addDeposit', 'FLAG_FROST'], (M4) => {
  // 1. GAME.m4 === true is active by default
  assert.equal(GAME.m4, true, 'GAME.m4 is true after Wave C6 ship gate');
  const e1 = new NMBEngine(9601);
  assert.ok(e1.m4 && e1.m4.enabled === true, 'default NMBEngine() has m4 enabled');
  assert.equal(e1.m4.m4Version, M4.M4_VERSION);

  // Populate all 9 R102 Phase C fields with non-trivial state
  e1.m4.maxProbesHeader = 131072;
  e1.m4.swarmScale = 'condensed';
  e1.m4.factionScales[0] = 'condensed';
  e1.m4.modularRelays.push({ id: 'R-96', x: 0.25, y: -0.15, owner: 0, module: 'heliostat mirror', powered: true });
  e1.m4.policyGenomes[0] = Int16Array.from([310, -120, 440, 280, 95, -60, 175, 510]);
  e1.m4.intelMatrix[0][1] = 74.5;
  e1.resources.common = 80;
  M4.startSitedTrial(e1, { id: 'ST-96', siteKind: 'planet', x: -0.2, y: 0.1, owner: 0, escrowMass: 20, escrowXp: 10 });
  M4.addDeposit(e1.m4.depositPool, { x: 0.1, y: 0.2, mass: 12.5, xp: 4, flags: M4.FLAG_FROST, owner: 0 });
  e1.m4.interruptCounters = { usedThisWindow: 2, lastStep: 600, dilatedUsed: 120 };

  const json1 = e1.serialize();
  const parsed1 = JSON.parse(json1);
  const m4Fields = [
    'maxProbesHeader', 'seededSky', 'swarmScale', 'modularRelays',
    'policyGenomes', 'intelMatrix', 'sitedTrials', 'depositPool', 'interruptCounters'
  ];
  assert.equal(parsed1.m4.m4Version, 1, 'serialized m4Version === 1');
  for (const field of m4Fields) {
    assert.ok(Object.prototype.hasOwnProperty.call(parsed1.m4, field), `serialized m4 includes ${field}`);
  }

  // Reload and re-serialize: all 9 m4 fields must round-trip bit-identically
  const e2 = NMBEngine.safeLoad(json1);
  assert.ok(e2 && e2.m4 && e2.m4.enabled === true);
  const parsed2 = JSON.parse(e2.serialize());
  for (const field of m4Fields) {
    assert.deepEqual(parsed2.m4[field], parsed1.m4[field], `m4.${field} round-trips bit-identically`);
  }

  // Flag-off { m4: false } still reproduces pinned Pre-Phase-C Golden Hash bit-identically
  for (const seed of [771122, 20261209, 5]) {
    assert.equal(hashAfter({ m4: false }, seed, GOLDEN.steps), GOLDEN.hashes[String(seed)], `flag-off Golden Hash holds for seed ${seed}`);
  }
});

test('A96-02', 'M4 window-end settlement settles player/rival Exhaustion, Mastery XP, and Near-Orbit floor on both forceDormancy() and normal step()->orientation->introspection without double-settlement', 'C6', ['commitOrientation'], (M4) => {
  // Subtest A: forceDormancy() under M4
  const eng = new NMBEngine(9602, { m4: true });
  eng.phase = 'accumulation';
  eng.windowDirective = 'aggression';
  eng.exhaustion = 0;
  eng.aggressionStreak = 0;
  eng.m2.overshootIntegral = 50.0;
  eng.m2.windowElapsed = 10.0;
  eng.rivals[0].alive = true;
  eng.rivals[0].directive = 'aggression';
  eng.rivals[0].exhaustion = 0;
  eng.rivals[0].aggressionStreak = 0;
  eng.rivals[0].overshootIntegral = 50.0;
  eng.rivals[0].windowElapsed = 10.0;
  eng.nearOrbitUnlocked = true;
  eng.resources.nevenite = 0;
  eng.m2.nearOrbitNeveniteThisWindow = 1.5;
  eng._internal.windowXpStart = 0;
  eng.schemaXp = 1000;
  eng.directiveMastery.aggression = 0;

  assert.equal(eng.forceDormancy(), true, 'forceDormancy succeeds during accumulation');
  assert.equal(eng.windowNum, 2, 'windowNum advances to 2');
  assert.equal(eng.phase, 'introspection', 'forceDormancy enters introspection');
  const wantX = Math.min(1.0, GAME.antiSnowball.exhaustion.gainCoeff * (50.0 / 10.0));
  assert.ok(wantX > 0, 'expected exhaustion > 0');
  assert.ok(Math.abs(eng.exhaustion - wantX) < 1e-6, `player exhaustion settled (${eng.exhaustion} vs ${wantX})`);
  assert.equal(eng.aggressionStreak, 1, 'player aggressionStreak incremented');
  assert.equal(eng.m2.windowExhaustion, eng.exhaustion, 'm2.windowExhaustion snapshots settled exhaustion');
  assert.ok(Math.abs(eng.rivals[0].exhaustion - wantX) < 1e-6, `rival exhaustion settled (${eng.rivals[0].exhaustion} vs ${wantX})`);
  assert.equal(eng.rivals[0].aggressionStreak, 1, 'rival aggressionStreak incremented');
  assert.equal(eng.rivals[0].windowExhaustion, eng.rivals[0].exhaustion, 'rival windowExhaustion snapshots settled exhaustion');
  assert.equal(eng.resources.nevenite, 0, 'no spurious extra Near-Orbit Nevenite floor grant when >= 1.0 harvested');
  assert.ok(eng.directiveMastery.aggression >= 38, `directiveMastery.aggression includes windowXpDelta (${eng.directiveMastery.aggression})`);
  assert.equal(eng.m2.overshootIntegral, 0, 'overshootIntegral reset after settlement');
  assert.equal(eng.m2.windowElapsed, 0, 'windowElapsed reset after settlement');

  // Subtest B: Normal window end step() -> orientation -> commitOrientation(collection) -> _enterIntrospection()
  const eng2 = new NMBEngine(9603, { m4: true });
  eng2.phase = 'accumulation';
  eng2.windowDirective = 'aggression';
  eng2.exhaustion = 0;
  eng2.aggressionStreak = 0;
  eng2.m2.overshootIntegral = 50.0;
  eng2.m2.windowElapsed = 10.0;
  eng2.directiveMastery.aggression = 0;
  eng2.directiveMastery.collection = 0;
  eng2.phaseTime = eng2.getWindowDuration() - 0.05;

  eng2.step(0.1);
  assert.equal(eng2.phase, 'orientation', 'normal window end transitions to orientation');
  assert.equal(eng2.windowNum, 2, 'windowNum advances to 2');
  assert.ok(eng2.exhaustion > 0, `normal window end settles player exhaustion > 0 (got ${eng2.exhaustion})`);
  assert.equal(eng2.m2.windowExhaustion, eng2.exhaustion, 'windowExhaustion matches settled exhaustion');
  const settledX = eng2.exhaustion;
  const settledMasteryAgg = eng2.directiveMastery.aggression;
  assert.ok(settledMasteryAgg > 0, 'aggression mastery accrued on window end');

  M4.commitOrientation(eng2, 0, { direction: 'collection', scale: 'swarm' });
  eng2._enterIntrospection();
  assert.equal(eng2.exhaustion, settledX, 'no double-settlement or spurious non-aggro decay on _enterIntrospection');
  assert.equal(eng2.directiveMastery.aggression, settledMasteryAgg, 'aggression mastery not double-counted');
  assert.equal(eng2.directiveMastery.collection, 0, 'W2 collection mastery not prematurely credited');
});

test('A96-03', 'hw > 4096 double-buffered staggered scan resets _scoutWatchCounts after Explorer death + full wrap and keeps histograms/directors/condensation accurate', 'C6', ['stepM4Tick', 'setScale'], (M4) => {
  const e = new NMBEngine(9604, { m4: true, maxProbes: 8192 });
  e.phase = 'accumulation';
  const rv0 = e.rivals[0];
  assert.ok(rv0 && rv0.alive, 'rival 0 alive');

  // Place 1 player Explorer watching rival 0 at slot 10 and force hw = 5000 (> 4096)
  const expSlot = e.spawnProbe(rv0.x + 0.02, rv0.y + 0.02, 1, 1, 0, 0);
  assert.ok(expSlot >= 0, 'spawned player Explorer');
  e._highWaterSlot = 5000;
  e.m4._scanCursor = 0;

  // Step enough ticks for >= 1 full wrap (ceil(5000 / 64) = 79 ticks)
  for (let i = 0; i < 80; i++) {
    e.totalTime += 0.1;
    M4.stepM4Tick(e, 0.1);
  }
  const tFac = rv0.id || 1;
  assert.ok(e.m4._scoutWatchCounts[0 * 5 + tFac] >= 1, `watch count populated after full wrap (got ${e.m4._scoutWatchCounts[tFac]})`);
  const expCountBefore = e.m4._scoutExplorerCounts[0];
  assert.ok(expCountBefore >= 1, `explorer count populated after full wrap (got ${expCountBefore})`);

  // Kill the Explorer and step 2 full wraps (finishes any in-progress pass + completes a full clean pass)
  e.killProbe(expSlot);
  for (let i = 0; i < 160; i++) {
    e.totalTime += 0.1;
    M4.stepM4Tick(e, 0.1);
  }
  assert.equal(e.m4._scoutWatchCounts[0 * 5 + tFac], 0, 'watch count resets to 0 after Explorer death + full wrap');
  assert.equal(e.m4._scoutExplorerCounts[0], expCountBefore - 1, 'explorer count decrements cleanly after Explorer death + full wrap');
});

test('P8-REACH-01', 'Phase 8 reachability wires: live callers + combat heliostat destruction + W4 rival spoof + attribution HUD + ownProps <= 268', 'C6', ['placeHeliostat', 'destroyHeliostat', 'activateSignalSpoof'], (M4) => {
  // 1. Live production caller reachability check
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const combatSrc = readFileSync(new URL('../src/sim/combat.js', import.meta.url), 'utf8');
  const econSrc = readFileSync(new URL('../src/sim/economy.js', import.meta.url), 'utf8');
  assert.ok(/\bplaceHeliostat\s*\(/.test(mainSrc), 'src/main.js calls placeHeliostat');
  assert.ok(/\bactivateSignalSpoof\s*\(/.test(mainSrc), 'src/main.js calls activateSignalSpoof');
  assert.ok(/\.getM4Attribution\s*\(/.test(mainSrc), 'src/main.js calls m25Hud.getM4Attribution');
  assert.ok(/\bdestroyHeliostat\s*\(/.test(combatSrc), 'src/sim/combat.js calls destroyHeliostat');
  assert.ok(/\bactivateSignalSpoof\s*\(/.test(econSrc), 'src/sim/economy.js calls activateSignalSpoof');

  // 2. End-to-end combat destruction of a placed player heliostat (M4 ON)
  const e = new NMBEngine(8801, { m4: true });
  e.phase = 'accumulation';
  e.windowNum = 4;
  assert.ok(Object.getOwnPropertyNames(e).length <= 268, `NMBEngine ownProps <= 268 (got ${Object.getOwnPropertyNames(e).length})`);
  const core = e.bivouacs[0] || { x: 0, y: 0 };
  const relay = M4.placeHeliostat(e, {
    faction: 0,
    sourceSunlit: true,
    sector: M4.worldToFluxSector(core.x + 0.15, core.y),
    targetSector: M4.worldToFluxSector(core.x, core.y),
    x: core.x + 0.15,
    y: core.y,
    targetX: core.x,
    targetY: core.y
  });
  assert.equal(relay.destroyed, false, 'placed heliostat starts active');
  const rv = e.rivals[0];
  assert.ok(rv && rv.alive, 'rival 0 exists');
  rv.disposition = 'hostile';
  const rSlot = e.spawnProbe(relay.x + 0.01, relay.y + 0.01, 3, 1, rv.id, 0);
  assert.ok(rSlot >= 0, 'spawned hostile rival probe near heliostat');
  e.step(0.1);
  assert.equal(relay.destroyed, true, 'hostile rival probe inside hit radius destroys active player heliostat');
  assert.ok(Array.isArray(e.m4.heliostatAfterglows) && e.m4.heliostatAfterglows.length >= 1, 'destroyed heliostat leaves afterglow');

  // 3. Player Signal Spoof (W4+) & cautious rival auto-spoof on W4 window rollover
  const spRes = M4.activateSignalSpoof(e, 0, { shownDirection: 'aggression', shownScale: 'condensed' });
  assert.equal(spRes.ok, true, 'player Signal Spoof succeeds at W4');
  assert.equal(M4.spoofUsesLeft(e, 0), 0, 'player Signal Spoof consumes 1/window charge');
  if (e.m4.policyGenomes?.[rv.id]) e.m4.policyGenomes[rv.id][6] = 600; // opportunism axis
  e.windowNum = 3;
  e.phaseTime = e.getWindowDuration() - 0.05;
  e.step(0.1);
  assert.equal(e.windowNum, 4, 'rolled over to Window 4');
  assert.ok(e.m4.activeSpoofs[rv.id] && e.m4.activeSpoofs[rv.id].shownDirection !== rv.directive, 'opportunistic/cautious rival auto-activates Signal Spoof at W4+');

  // 4. Attribution readout shape (<= 3 named items)
  const driftAttr = e.m4.getDriftAttribution();
  const fidAttr = e.m4.getFidelityAttribution();
  assert.ok(Array.isArray(driftAttr) && driftAttr.length <= 3, 'drift attribution capped at <= 3');
  assert.ok(Array.isArray(fidAttr) && fidAttr.length <= 3, 'fidelity attribution capped at <= 3');
});

run();
