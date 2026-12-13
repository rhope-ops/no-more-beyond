// Phase C acceptance A85 and A90. Plan: docs/specs/phase-c-test-plan.md. Run: node tests/m4_solar.test.mjs
import { createRunner, assert, SPEC } from './m4_harness.mjs';
import { NMBEngine } from '../src/sim.js';

const { test, run } = createRunner('tests/m4_solar.test.mjs');
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// ---- A85: Seeded Sky, Flux, Relays, Quakes, Rolling Recession (R97, R98, R103, E97, E99) -> wave C2
test('A85-01', 'Seeded Sky: tilt 0-28 deg, same seed same sky, eclipse substream leaves rng.world untouched', 'C2', ['seedSky'], (M4) => {
  const a = M4.seedSky(2026), b = M4.seedSky(2026), c = M4.seedSky(2027);
  assert.deepEqual(a, b, 'deterministic');
  assert.notDeepEqual(a, c);
  for (let s = 1; s <= 200; s++) {
    const sky = M4.seedSky(s);
    assert.ok(sky.axialTiltDeg >= 0 && sky.axialTiltDeg <= 28, `tilt ${sky.axialTiltDeg}`);
    assert.ok(sky.eclipses.length >= 1 && sky.eclipses.length <= 2, '1-2 eclipses per run');
    for (const e of sky.eclipses) assert.ok(e.transitSec >= 20 && e.transitSec <= 30);
  }
  const eng = new NMBEngine(2026, { m4: true });
  const world0 = eng.rng.world.getState();
  M4.seedSky(2026, eng);
  assert.deepEqual(eng.rng.world.getState(), world0, 'sky seeding draws no rng.world');
});

test('A85-02', 'General Flux: formula, -70% local solar at Flux 0, never negative, Core floor 1.0+0.5*(tier-1)', 'C2', ['fluxAt', 'solarGeneration', 'coreSolarFloor'], (M4) => {
  const f = M4.fluxAt({ lStar: 1, sysOcclusion: 0.2, sunGeom: 0.9, occluders: [0.1, 0.2], reflectors: [0.05] });
  assert.ok(near(f, 1 * (1 - 0.2) * 0.9 * (1 - 0.3) + 0.05));
  assert.ok(near(M4.solarGeneration({ flux: 0, base: 10 }), 3), '-70% at Flux 0');
  assert.ok(near(M4.solarGeneration({ flux: 1, base: 10 }), 10));
  assert.ok(M4.fluxAt({ lStar: 1, sysOcclusion: 0, sunGeom: 1, occluders: [0.7, 0.7], reflectors: [] }) >= 0, 'E98: clamps at 0');
  for (let tier = 1; tier <= 5; tier++) assert.ok(M4.coreSolarFloor(tier) >= 1.0 + 0.5 * (tier - 1));
});

test('A85-03', 'Rolling Recession: every longitude settles (fac >= 0), 15 s Twilight, no single-tick spike at full pool', 'C2', ['recessionSchedule', 'settleStep'], (M4) => {
  const eng = new NMBEngine(55, { m4: true });
  const sched = M4.recessionSchedule(eng);
  assert.equal(sched.twilightSec, SPEC.twilightSec);
  const settledPerStep = [];
  let seenLon = new Set();
  for (let i = 0; i < 6000; i++) {
    const r = M4.settleStep(eng, 0.1);
    assert.ok(r.fac >= 0, 'fac never negative');
    settledPerStep.push(r.settled);
    for (const lon of r.longitudes) seenLon.add(lon);
  }
  assert.equal(seenLon.size, sched.longitudeBuckets, 'equal parity: all longitudes settle');
  const max = Math.max(...settledPerStep), mean = settledPerStep.reduce((a, b) => a + b, 0) / settledPerStep.length;
  assert.ok(max <= 8 * Math.max(mean, 1), 'staggered stride: no single-tick spike');
});

test('A85-04', 'Bloat collapses: 1 Relay chassis with 4 Modules, 1 Deposit pool with 4 flags, 1 Terminator XP decay', 'C1', ['RELAY_MODULES', 'RELAY_TYPES', 'DEPOSIT_FLAGS', 'terminatorXpDecay'], (M4) => {
  assert.deepEqual([...M4.RELAY_MODULES].sort(), ['capacitor bank', 'heliostat mirror', 'lagrange optics', 'signal amplifier']);
  assert.equal(M4.RELAY_TYPES.length, 1, 'Forward/Heliostat/Capacitor/Route-3/Lagrange folded into one chassis');
  assert.deepEqual(Object.keys(M4.DEPOSIT_FLAGS).sort(), ['FLAG_BLACKBOX', 'FLAG_CORRUPT', 'FLAG_FROST', 'FLAG_WRECK']);
  assert.equal(new Set(Object.values(M4.DEPOSIT_FLAGS)).size, 4, 'distinct bits');
  const eng = new NMBEngine(3, { m4: true });
  const xp = 100;
  const once = M4.terminatorXpDecay(eng, { fieldXp: xp, crossings: 1, windowBoundary: true, volatileBuffer: true });
  assert.equal(once.fieldXp, 50, 'decays once; window boundary and Volatile Buffer add no second halving');
});
// TODO(open question Q5): A85 wave. Spec puts R103 bloat cuts in C1 but A85 gate in C2; A85-04 is tagged C1 here.

test('A85-05', 'Heliostat: sunlit source node, faction-neutral light, <= 8 per faction, 3 beams = Solar Burning', 'C2', ['placeHeliostat', 'beamsOnSector', 'solarBurning'], (M4) => {
  const eng = new NMBEngine(12, { m4: true });
  assert.throws(() => M4.placeHeliostat(eng, { faction: 0, sourceSunlit: false }), /sunlit/i);
  for (let i = 0; i < 8; i++) M4.placeHeliostat(eng, { faction: 0, sourceSunlit: true });
  assert.throws(() => M4.placeHeliostat(eng, { faction: 0, sourceSunlit: true }), /8|limit|cap/i);
  assert.equal(M4.beamsOnSector(eng, 5, { factions: [0, 1] }), 2);
  assert.equal(M4.solarBurning(eng, 5, 2).active, false);
  assert.equal(M4.solarBurning(eng, 5, 3).active, true);
  assert.equal(M4.solarBurning(eng, 5, 3, { factionAgnostic: true }).active, true, 'beams of any faction count');
});

test('A85-06', 'Weather wires into Flux/Coherence: Dust occludes, Solar Storm +40% L_star, Ion Storm zeroes local coherenceCapacity', 'C2', ['applyWeatherToFlux', 'coherenceCapacityAt'], (M4) => {
  const eng = new NMBEngine(21, { m4: true });
  const base = M4.applyWeatherToFlux(eng, 4, null);
  assert.ok(M4.applyWeatherToFlux(eng, 4, 'dust') < base, 'Dust Storm is a moving occluder');
  assert.ok(near(M4.applyWeatherToFlux(eng, 4, 'solar'), base * 1.4, 1e-6), 'Solar Storm = +40% L_star');
  M4.applyWeatherToFlux(eng, 4, 'ion');
  assert.equal(M4.coherenceCapacityAt(eng, 4), 0, 'Ion Storm: local coherenceCapacity 0');
});

test('A85-07', 'Fault Quake moves existing crust mass (0 minted) and severs Arteries and Chains that cross the fault', 'C2', ['faultQuake', 'totalMass'], (M4) => {
  const eng = new NMBEngine(808, { m4: true });
  const mass0 = M4.totalMass(eng);
  const r = M4.faultQuake(eng, { seedFault: true });
  assert.equal(M4.totalMass(eng), mass0, 'exact finite mass: 0 minted (old Tectonic Quake minted 960-1180)');
  assert.equal(r.minted, 0);
  assert.ok(r.severed.arteries >= 0 && r.severed.chains >= 0);
  for (const link of r.crossing) assert.ok(r.severedIds.includes(link), 'every crossing link is severed');
  assert.ok(r.forecastInBrief, 'forecast appears in the Orientation Intel Brief');
});

test('A85-08', 'window-boundary mass delta === 0 (ledger)', 'C2', ['massLedger'], (M4) => {
  const eng = new NMBEngine(60606, { m4: true });
  eng.autoCycle = true;
  for (let w = 0; w < 3; w++) {
    const before = M4.massLedger(eng);
    let guard = 0;
    const w0 = eng.windowNum;
    while (eng.windowNum === w0 && guard++ < 20000) {
      if (eng.miraclePrompt) eng.resolveMiracleChoice('codify');
      if (eng.collapsePrompt) eng.resolveCollapseChoice('assimilate');
      eng.step(0.1);
    }
    const after = M4.massLedger(eng);
    assert.equal(after.total - before.total, after.income - before.income, `window ${w0}: delta === 0 once income is netted`);
    assert.equal(after.deleted, before.deleted, 'no mass deleted');
  }
});

// ---- A90: anti-exploit suite and ledger (R101) -> waves C1 (2,6), C2 (ledger, 4,5), C4 (1,7), C5 (3) and C6 (full suite)
const exploit = (n, name, wave, needs, fn) => test(`A90-0${n}`, `exploit ${n}: ${name}`, wave, needs, fn);

exploit(1, 'Orientation/Draft fishing: Direction and Scale lock for the window', 'C4', ['commitOrientation'], (M4) => {
  const eng = new NMBEngine(1, { m4: true });
  M4.commitOrientation(eng, 0, { direction: 'collection', scale: 'swarm' });
  assert.throws(() => M4.commitOrientation(eng, 0, { direction: 'aggression', scale: 'condensed' }), /lock/i);
});
exploit(2, 'Dusk-condense / dawn-split / merge-heal: no heal, no split', 'C1', ['mergeProbes', 'setScale', 'tierHistogram'], (M4) => {
  const m = M4.mergeProbes({ mass: 1, hp: 5, hpMax: 10, cargo: 0, xp: 0 }, { mass: 1, hp: 5, hpMax: 10, cargo: 0, xp: 0 });
  assert.ok(m.hp <= 10, 'merge gives no free heal');
  const eng = new NMBEngine(2, { m4: true });
  M4.setScale(eng, 0, 'condensed');
  const before = M4.tierHistogram(eng, 0).slice();
  M4.setScale(eng, 0, 'swarm');
  const after = M4.tierHistogram(eng, 0);
  for (let t = 1; t < 5; t++) assert.ok(after[t] >= before[t], `tier ${t + 1} elites never split back`);
});
exploit(3, '0.1x slow-mo APM farming: interrupt caps hold', 'C5', ['InterruptBus'], (M4) => {
  const bus = new M4.InterruptBus();
  let fired = 0;
  for (let step = 0; step < 5000; step++) if (bus.offer({ scope: 'planet', priority: 1, eventId: step, coord: 0 }, step)) fired++;
  assert.ok(fired <= SPEC.interruptsPerWindow, `${fired} > 3 per window`);
});
exploit(4, 'Dusk-edge cargo / T-1s escrow dodge: 50% to Frost Deposit, 0 deleted', 'C2', ['settleCargoAtTerminator'], (M4) => {
  for (const kind of ['carried', 'groundDropped', 'escrow']) {
    const r = M4.settleCargoAtTerminator({ kind, mass: 10, sheltered: false });
    assert.equal(r.frostDeposit.mass, 5, kind);
    assert.equal(r.remaining.mass + r.frostDeposit.mass, 10, `${kind}: mass conserved`);
    assert.equal(r.frostDeposit.flags & M4.FLAG_FROST, M4.FLAG_FROST);
  }
  assert.equal(M4.settleCargoAtTerminator({ kind: 'carried', mass: 10, sheltered: true }).frostDeposit.mass, 0);
});
exploit(5, 'Heliostat dark-lock: Core floor, 50% refund wreck, 10 s afterglow', 'C2', ['destroyHeliostat', 'coreSolarFloor'], (M4) => {
  const r = M4.destroyHeliostat({ cost: 100 });
  assert.equal(r.wreck.refundable, 50);
  assert.equal(r.afterglowSec, 10);
  assert.ok(M4.coreSolarFloor(1) >= 1.0);
});
exploit(6, '512k cap-camping / Schism cascade: quotas only at Orientation, Forced Condensation drops 25% Slag', 'C1', ['computeQuotas', 'condenseAtCap', 'quotaRecomputedAt'], (M4) => {
  const eng = new NMBEngine(6, { m4: true });
  for (let i = 0; i < 300; i++) eng.step(0.1);
  assert.ok(M4.quotaRecomputedAt(eng).every((p) => p === 'orientation'), 'quota recomputed only at Orientation');
  assert.equal(M4.condenseAtCap({ scale: 'swarm', mass: 8 }).slag, 2);
});
exploit(7, 'Zero-scout intel cheese: tags and tells need live intelPct >= 50', 'C4', ['matchupTagFor', 'tellsFor'], (M4) => {
  assert.equal(M4.matchupTagFor({ intelPct: 49.9 }).text, 'INTEL INSUFFICIENT');
  assert.notEqual(M4.matchupTagFor({ intelPct: 50 }).text, 'INTEL INSUFFICIENT');
  assert.equal(M4.tellsFor({ intelPct: 49.9 }).length, 0);
  assert.equal(M4.tellsFor({ intelPct: 50 }).length, 2, 'top 2 genome axes');
});

test('A90-08', 'finite mass ledger delta === 0 across every window boundary of a full soak', 'C2', ['massLedger'], (M4) => {
  const eng = new NMBEngine(90210, { m4: true });
  eng.autoCycle = true;
  let prev = M4.massLedger(eng), w = eng.windowNum, boundaries = 0;
  for (let i = 0; i < 30000 && boundaries < 10; i++) {
    if (eng.miraclePrompt) eng.resolveMiracleChoice('codify');
    if (eng.collapsePrompt) eng.resolveCollapseChoice('assimilate');
    eng.step(0.1);
    if (eng.windowNum !== w) {
      const cur = M4.massLedger(eng);
      assert.equal(cur.deleted, prev.deleted, `boundary ${boundaries}: nothing deleted`);
      assert.equal((cur.total - prev.total) - (cur.income - prev.income), 0, `boundary ${boundaries}: delta === 0`);
      prev = cur; w = eng.windowNum; boundaries++;
    }
  }
  assert.ok(boundaries >= 3, 'soak crossed window boundaries');
});

test('A85-05b', 'Heliostat & afterglow reflector flux stays constant across 12 staggered updateM4SolarGrid ticks (no 6x sawtooth)', 'C2', ['placeHeliostat', 'destroyHeliostat', 'updateM4SolarGrid'], (M4) => {
  const eng = new NMBEngine(42, { m4: true });
  // Prime full grid so directFluxGrid[1500] is initialized to its true nightside direct value (0)
  for (let t = 0; t < 6; t++) M4.updateM4SolarGrid(eng, 0);
  const targetSec = 1500;
  const baseDirect = eng.m4.directFluxGrid[targetSec];
  const relay = M4.placeHeliostat(eng, { faction: 0, sourceSunlit: true, sector: 100, targetSector: targetSec });
  const expected = Math.min(2.5, baseDirect + 0.35);
  for (let t = 0; t < 12; t++) {
    M4.updateM4SolarGrid(eng, 0.1);
    assert.ok(near(eng.m4.fluxGrid[targetSec], expected, 1e-5), `tick ${t}: expected ${expected}, got ${eng.m4.fluxGrid[targetSec]}`);
  }
  // Destroy Heliostat -> 10s capacitor afterglow adds +0.25 (constant, no over-accumulation), then resets to direct on expiry
  M4.destroyHeliostat(relay, eng);
  const expectedAfterglow = Math.min(2.5, baseDirect + 0.25);
  for (let t = 0; t < 8; t++) {
    M4.updateM4SolarGrid(eng, 0.1);
    assert.ok(near(eng.m4.fluxGrid[targetSec], expectedAfterglow, 1e-5), `afterglow tick ${t}: expected ${expectedAfterglow}, got ${eng.m4.fluxGrid[targetSec]}`);
  }
  // Advance past 10s afterglow expiry -> resets cleanly back to baseDirect
  M4.updateM4SolarGrid(eng, 11.0);
  assert.ok(near(eng.m4.fluxGrid[targetSec], baseDirect, 1e-5), `post-afterglow reset: expected ${baseDirect}, got ${eng.m4.fluxGrid[targetSec]}`);
});

// ---- A94 C2 sub-checks: E102 lone-probe dusk survival + R98 Cold-as-Cognition ----
test('A94-02', 'E102 lone 1-probe full-HP hive survives dusk; R98 Cold-as-Cognition (Flux < 0.25 -> -20% Drift, +25% Rev/Archive live)', 'C2', ['settleDuskAttrition', 'coldCognitionAt', 'worldToFluxSector'], (M4) => {
  const lone = M4.settleDuskAttrition({ hp: 15, hpMax: 15, scale: 'swarm', sheltered: false, exempt: false, hiveLiveCount: 1 });
  assert.ok(lone.survived && lone.hp > 0, 'E102: lone full-HP probe survives dusk');
  const lowLone = M4.settleDuskAttrition({ hp: 2, hpMax: 15, scale: 'swarm', sheltered: false, exempt: false, hiveLiveCount: 1 });
  assert.ok(lowLone.survived && lowLone.hp > 0, 'E102: lone 1-probe hive never killed by dusk attrition');
  const exempt = M4.settleDuskAttrition({ hp: 15, hpMax: 15, scale: 'swarm', sheltered: false, exempt: true, hiveLiveCount: 20 });
  assert.equal(exempt.damage, 0, 'E97: stationed MAT/CHAIN exempt from dusk attrition');
  const cond = M4.settleDuskAttrition({ hp: 20, hpMax: 20, scale: 'condensed', sheltered: false, exempt: false, hiveLiveCount: 20 });
  const swrm = M4.settleDuskAttrition({ hp: 20, hpMax: 20, scale: 'swarm', sheltered: false, exempt: false, hiveLiveCount: 20 });
  assert.ok(near(cond.damage, swrm.damage * 0.5, 1e-9), 'Condensed takes half dusk attrition');

  const cold = M4.coldCognitionAt(0.10);
  assert.equal(cold.cold, true);
  assert.ok(near(cold.driftMult, 0.80, 1e-9), '-20% Drift when Flux < 0.25');
  assert.ok(near(cold.revelationBonus, 0.25, 1e-9), '+25% Revelation odds when Flux < 0.25');
  assert.ok(near(cold.archiveBonus, 0.25, 1e-9), '+25% Archive consolidation when Flux < 0.25');
  const warm = M4.coldCognitionAt(0.50);
  assert.equal(warm.cold, false);
  assert.equal(warm.driftMult, 1.0);
  assert.equal(warm.revelationBonus, 0);

  // Live-engine Archive consolidation verification (+25% schemaXp in cold sector vs warm & flag-off)
  const runDelivery = (m4On, fluxVal) => {
    const e = new NMBEngine(77, { m4: m4On });
    if (m4On) {
      e.m4.fluxGrid.fill(fluxVal);
      if (e.m4.directFluxGrid) e.m4.directFluxGrid.fill(fluxVal);
    }
    const core = e.bivouacs[0];
    const pIdx = 0;
    e.alive[pIdx] = 1;
    e.faction[pIdx] = 0;
    e.cargoType[pIdx] = 0;
    e.cargo[pIdx] = 10;
    e.xpCarry[pIdx] = 20;
    const beforeXp = e.schemaXp;
    const dir = { id: 'consolidation', schemaMult: 1.0, salvageMult: 1.0 };
    const prio = { schemaXpMult: 1.0 };
    e._deliverProbeCargo(pIdx, 0, 0, dir, prio, {}, null, null, null, core.x, core.y, null);
    return e.schemaXp - beforeXp;
  };
  const xpWarm = runDelivery(true, 0.80);
  const xpCold = runDelivery(true, 0.10);
  const xpOff = runDelivery(false, 0.10);
  assert.ok(xpWarm > 0, 'warm delivery grants schemaXp');
  assert.ok(near(xpCold, xpWarm * 1.25, 1e-6), `cold sector live archive consolidation +25% (${xpCold} vs ${xpWarm * 1.25})`);
  assert.ok(near(xpOff, xpWarm, 1e-6), 'flag-off archive consolidation untouched');

  // Live-engine Revelation odds verification (+25% revMult in cold sector vs warm & flag-off)
  const countRevs = (m4On, fluxVal) => {
    let revs = 0;
    const e = new NMBEngine(1234, { m4: m4On });
    if (m4On) {
      e.m4.fluxGrid.fill(fluxVal);
      if (e.m4.directFluxGrid) e.m4.directFluxGrid.fill(fluxVal);
    }
    e.windowNum = 2; // apexUnlocked = true
    e.resources.common = 500000;
    e.resources.uncommon = 500000;
    e.resources.rare = 500000;
    e.energy = e.energyCap;
    const pIdx = 0;
    e.alive[pIdx] = 1;
    e.faction[pIdx] = 0;
    const dir = { id: 'consolidation', schemaMult: 1.0, improvMult: 2.0 };
    const risk = { fidelityMod: 1.0, aberrMod: 1.0, improvMod: 2.0 };
    const prio = { id: 'consolidate', schemaXpMult: 1.0, emergenceMod: 2.0 };
    for (let trial = 0; trial < 1200; trial++) {
      e.repChannel[pIdx] = 0;
      e.repDuration[pIdx] = 0;
      e.repTimer[pIdx] = 0;
      e.repPendingOut[pIdx] = 0;
      e.energy = e.energyCap;
      e._tickPlayerReplication(pIdx, 0.1, 0, 1, false, 0, dir, risk, prio, 1.0);
      if (e.repPendingOut[pIdx] === 2) revs++;
    }
    return revs;
  };
  const rWarm = countRevs(true, 0.80);
  const rCold = countRevs(true, 0.10);
  const rOff = countRevs(false, 0.10);
  assert.ok(rWarm > 0, `warm sector produces live revelations (${rWarm})`);
  assert.ok(rCold > rWarm, `cold sector live revelations (${rCold}) > warm (${rWarm})`);
  assert.equal(rOff, rWarm, `flag-off live revelations (${rOff}) identical to warm (${rWarm})`);

  // Live-engine Archive Interest window step verification (+25% gain in cold sector vs warm)
  const stepArchInt = (m4On, fluxVal) => {
    const e = new NMBEngine(88, { m25: true, m4: m4On });
    if (m4On) {
      e.m4.fluxGrid.fill(fluxVal);
      if (e.m4.directFluxGrid) e.m4.directFluxGrid.fill(fluxVal);
    }
    if (e.m25?.presence) e.m25.presence.archiveInterest[0] = 0;
    e._enterIntrospection({ isBanked: false });
    return e.m25?.presence ? e.m25.presence.archiveInterest[0] : 0;
  };
  const aWarm = stepArchInt(true, 0.80);
  const aCold = stepArchInt(true, 0.10);
  const aOff = stepArchInt(false, 0.10);
  assert.ok(aWarm > 0, `warm archiveInterest gain (${aWarm}) > 0`);
  assert.ok(near(aCold, aWarm * 1.25, 1e-6), `cold archiveInterest gain +25% (${aCold} vs ${aWarm * 1.25})`);
  assert.ok(near(aOff, aWarm, 1e-6), `flag-off archiveInterest untouched (${aOff} vs ${aWarm})`);
});

run();
