// Tests for scale-battle.js (Option 1 REC macro LOD fleet combat engine):
// - 300-ship (150v150) dynamic battle: directional 6-arc shields, swept projectiles/beams,
//   proportional-navigation homing missiles, PD flak intercepts, chaff spoofing, tumbling debris physics
// - Explicit Two-Tier LOD handoff: selectHeroTier cap/priority, promoteToDetailSim, syncFromDetailSim
// - Flagship direct helm/lock/Firing Solution click & subordinate delegation (skill/bridge latency)
// - Physics-based tracking, fighter screening, deterministic Cradle/Emergency Evasive (drone/digital exempt)
// - Exact mid-battle save/load determinism & corrupt payload validation
// - 300-ship CPU step-time benchmark (median/p99/worst ms) & 1,800-step heap stability (no FPS claims)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createScaleBattle,
  addShip,
  populateFleet,
  issueFlagshipOrder,
  openFlagshipSolution,
  clickFlagshipSolution,
  triggerShipEmergencyEvade,
  selectHeroTier,
  promoteToDetailSim,
  syncFromDetailSim,
  exportRenderSnapshot,
  exportFlagshipHud,
  stepScaleBattle,
  saveScaleBattle,
  loadScaleBattle,
} from './scale-battle.js';

function assertFiniteArray(arr, name, limit = arr.length) {
  for (let i = 0; i < limit; i++) {
    assert.ok(Number.isFinite(arr[i]), `${name}[${i}] is non-finite: ${arr[i]}`);
  }
}

function build300Fleet(seed = 101) {
  const sim = createScaleBattle({ seed, maxShips: 320, maxProj: 4096, maxMissiles: 2048, maxChaff: 512, maxDebris: 4096 });
  populateFleet(sim, 0, { flagship: 1, capital: 4, cruiser: 10, destroyer: 20, corvette: 25, fighter: 90 }, { commanderSkill: 3.5, subSkill: 3.2, screenFighterShare: 0.25 });
  populateFleet(sim, 1, { flagship: 1, capital: 4, cruiser: 10, destroyer: 20, corvette: 25, fighter: 90 }, { commanderSkill: 2.2, subSkill: 2.0, screenFighterShare: 0.25 });
  return sim;
}

test('scale-battle: 300-ship (150v150) dynamic battle exercises shields, projectiles, missiles, PD/chaff, and debris physics', () => {
  const sim = build300Fleet(77);
  assert.equal(sim.shipCount, 300);
  assert.deepEqual(sim.teamAlive, [150, 150]);

  for (let step = 0; step < 360; step++) {
    stepScaleBattle(sim, 0.1);
  }
  const st = sim.stats;
  assert.ok(st.shotsFired > 200, `expected >200 shotsFired, got ${st.shotsFired}`);
  assert.ok(st.beamsFired > 40, `expected >40 beamsFired, got ${st.beamsFired}`);
  assert.ok(st.missilesFired > 60, `expected >60 missilesFired, got ${st.missilesFired}`);
  assert.ok(st.shieldHits > 100, `expected >100 shieldHits, got ${st.shieldHits}`);
  assert.ok(st.hullHits > 20, `expected >20 hullHits, got ${st.hullHits}`);
  assert.ok(st.debrisSpawned > 10, `expected >10 debrisSpawned, got ${st.debrisSpawned}`);
  assert.ok(st.kills >= 1, `expected at least 1 kill, got ${st.kills}`);
  assert.ok(st.flakFired > 0 || st.missileIntercepts > 0 || st.chaffDeployed > 0, `expected active missile defense: ${JSON.stringify(st)}`);

  // Assert finite typed arrays
  assertFiniteArray(sim.px, 'px', sim.shipCount);
  assertFiniteArray(sim.py, 'py', sim.shipCount);
  assertFiniteArray(sim.pz, 'pz', sim.shipCount);
  assertFiniteArray(sim.vx, 'vx', sim.shipCount);
  assertFiniteArray(sim.hull, 'hull', sim.shipCount);
  assertFiniteArray(sim.shield, 'shield', sim.shipCount * 6);
  assertFiniteArray(sim.trackLock, 'trackLock', 320 * 2);

  const snap = exportRenderSnapshot(sim);
  assert.equal(snap.ships.count, 300);
  assert.ok(snap.activeShips < 300);
});

test('scale-battle: two-tier LOD selectHeroTier, promoteToDetailSim, and syncFromDetailSim handoff', () => {
  const sim = build300Fleet(19);
  for (let i = 0; i < 40; i++) stepScaleBattle(sim, 0.1);
  const f0 = sim.flagshipIdx[0];
  const f1 = sim.flagshipIdx[1];
  assert.equal(issueFlagshipOrder(sim, 0, { type: 'lock', targetIdx: f1 }).ok, true);

  const hero = selectHeroTier(sim, [sim.px[f0], sim.py[f0], sim.pz[f0]], { maxHero: 12, radius: 2200 });
  assert.ok(hero.length >= 2 && hero.length <= 12, `hero cap respected (got ${hero.length})`);
  assert.ok(hero.includes(f0), 'flagship must be promoted to hero tier');
  assert.ok(hero.includes(f1), 'locked target must be promoted to hero tier');

  const pkg = promoteToDetailSim(sim, f0, 600);
  assert.ok(pkg.ok);
  assert.equal(pkg.id, sim.shipIds[f0]);
  assert.equal(pkg.shields.length, 6);
  assert.equal(pkg.momentum.length, 3);
  assert.ok(Math.abs(pkg.momentum[0] - pkg.tonnes * pkg.v[0]) < 1e-2);

  // Sync partial hero damage & kill back with spawnMacroDebris=false so debris is not doubled.
  const debrisBefore = sim.stats.debrisSpawned;
  const sRes = syncFromDetailSim(sim, f0, { hull: pkg.maxHull * 0.5, heat: 95, shields: [1, 2, 3, 4, 5, 6] });
  assert.ok(sRes.ok && sRes.alive);
  assert.ok(Math.abs(sim.hull[f0] - pkg.maxHull * 0.5) < 1e-2);
  assert.equal(sim.shield[f0 * 6], 1);

  const kRes = syncFromDetailSim(sim, f1, { alive: false, hull: 0, spawnMacroDebris: false });
  assert.ok(kRes.ok && !kRes.alive);
  assert.equal(sim.stats.debrisSpawned, debrisBefore, 'hero-handled kill must not double-spawn macro debris');
});

test('scale-battle: flagship control, Firing Solution click, command latency, and broken bridge', () => {
  const simHi = createScaleBattle({ seed: 31, maxShips: 64 });
  const simLo = createScaleBattle({ seed: 31, maxShips: 64 });
  populateFleet(simHi, 0, { flagship: 1, cruiser: 4, destroyer: 6 }, { commanderSkill: 5.0, subSkill: 4.8, loyalty: 1.0 });
  populateFleet(simHi, 1, { flagship: 1, cruiser: 4 }, { commanderSkill: 2.0 });
  populateFleet(simLo, 0, { flagship: 1, cruiser: 4, destroyer: 6 }, { commanderSkill: 0.2, subSkill: 0.4, loyalty: 0.3 });
  populateFleet(simLo, 1, { flagship: 1, cruiser: 4 }, { commanderSkill: 2.0 });

  const oHi = issueFlagshipOrder(simHi, 0, { order: 'flank', role: 'flank' });
  const oLo = issueFlagshipOrder(simLo, 0, { order: 'flank', role: 'flank' });
  assert.ok(oHi.ok && oLo.ok);
  const dHi = simHi.divisions.find((d) => d.team === 0 && d.role === 'flank');
  const dLo = simLo.divisions.find((d) => d.team === 0 && d.role === 'flank');
  assert.ok(dHi.pendingTimer < dLo.pendingTimer, `high-skill order latency (${dHi.pendingTimer}) must beat low (${dLo.pendingTimer})`);

  // Damage flagship bridge/comms below commsBreakThreshold -> orders drop!
  const f0 = simHi.flagshipIdx[0];
  simHi.bridgeHealth[f0] = 0.05;
  const dropped = issueFlagshipOrder(simHi, 0, { order: 'regroup', role: 'line' });
  assert.equal(dropped.ok, false);
  assert.ok(dropped.dropped > 0);
  simHi.bridgeHealth[f0] = 1.0;

  // Flagship direct maneuver + lock + Firing Solution open/click + HUD export
  stepScaleBattle(simHi, 0.2);
  const foeF = simHi.flagshipIdx[1];
  assert.ok(issueFlagshipOrder(simHi, 0, { type: 'maneuver', heading: [1, 0.2, 0], thrust: 1.0 }).ok);
  assert.ok(issueFlagshipOrder(simHi, 0, { type: 'lock', targetIdx: foeF }).ok);
  simHi.trackLock[f0 * simHi.maxShips + foeF] = 0.72;
  const open = openFlagshipSolution(simHi, 0);
  assert.ok(open.ok);
  const click = clickFlagshipSolution(simHi, 0, open.window.idealT);
  assert.ok(click.ok && click.perfect);
  assert.ok(simHi.nextFireBonus[0].subsystemPrecisionBonus > 0);
  const hud = exportFlagshipHud(simHi, 0);
  assert.ok(hud.ok && hud.gateRead >= 2 && hud.readArcs.threatGateRead >= 0);
  assert.equal('yomiRing' in hud, false, 'HUD must use readArcs/gateRead instead of yomi jargon');
});

test('scale-battle: deterministic Cradle / Emergency Evasive strain & drone/digital exemption', () => {
  const sim = createScaleBattle({ seed: 55, maxShips: 32 });
  const foe = addShip(sim, { team: 1, cls: 'capital', p: [3000, 0, 0] });
  const hum = addShip(sim, { team: 0, cls: 'cruiser', crewKind: 'human', p: [0, 0, 0], v: [0, 0, 100] });
  const dig = addShip(sim, { team: 0, cls: 'cruiser', crewKind: 'digital', p: [0, 200, 0], v: [0, 0, 100] });
  const drn = addShip(sim, { team: 0, cls: 'fighter', isDrone: true, p: [0, -200, 0], v: [0, 0, 100] });

  for (const idx of [hum, dig, drn]) {
    sim.maxThreatTrack[idx] = 0.9;
    sim.maxThreatBy[idx] = foe;
  }
  const h1 = triggerShipEmergencyEvade(sim, hum);
  assert.ok(h1.ok && h1.cradleLinted && !h1.driveFailed && !h1.incapacitated);
  assert.equal(sim.ax[hum], 0);
  sim.evadeCooldown[hum] = 0; sim.maxThreatTrack[hum] = 0.92;
  const h2 = triggerShipEmergencyEvade(sim, hum);
  assert.ok(h2.ok && sim.stationEfficiency[hum] < 1);
  sim.evadeCooldown[hum] = 0; sim.maxThreatTrack[hum] = 0.92;
  const h3 = triggerShipEmergencyEvade(sim, hum);
  assert.ok(h3.driveFailed && h3.incapacitated);

  for (const idx of [dig, drn]) {
    const r = triggerShipEmergencyEvade(sim, idx);
    assert.ok(r.ok && !r.cradleLinted && r.crewGLoad === 0 && !r.incapacitated);
    assert.equal(sim.needsMedical[idx], 0);
  }
});

test('scale-battle: mid-battle save/load exact determinism and corrupt payload rejection', () => {
  const s1 = build300Fleet(123);
  const s2 = build300Fleet(123);
  for (let i = 0; i < 60; i++) {
    stepScaleBattle(s1, 0.1);
    stepScaleBattle(s2, 0.1);
  }
  const saved = saveScaleBattle(s2);
  const s2r = loadScaleBattle(saved);
  for (let i = 0; i < 60; i++) {
    stepScaleBattle(s1, 0.1);
    stepScaleBattle(s2r, 0.1);
  }
  assert.equal(saveScaleBattle(s1), saveScaleBattle(s2r), 'save/load round-trip must be bit-for-bit deterministic');

  assert.throws(() => loadScaleBattle('not json'));
  assert.throws(() => loadScaleBattle({ v: 99, arrays: {} }));
  const bad = JSON.parse(saved);
  bad.arrays.alive = 'AAAA';
  assert.throws(() => loadScaleBattle(bad));
});

test('scale-battle: 300-ship CPU step-time benchmark and 1,800-step heap stability (no FPS claim)', () => {
  const sim = build300Fleet(2026);
  const times = [];
  const memStart = process.memoryUsage().heapUsed;
  const STEPS = 1800;
  for (let i = 0; i < STEPS; i++) {
    const t0 = performance.now();
    stepScaleBattle(sim, 0.1);
    times.push(performance.now() - t0);
  }
  const memEnd = process.memoryUsage().heapUsed;
  times.sort((a, b) => a - b);
  const med = times[Math.floor(times.length * 0.5)];
  const p99 = times[Math.floor(times.length * 0.99)];
  const worst = times[times.length - 1];
  const heapDeltaMB = (memEnd - memStart) / (1024 * 1024);
  console.log(`# scale-battle 300 ships x ${STEPS} steps: med=${med.toFixed(3)}ms p99=${p99.toFixed(3)}ms worst=${worst.toFixed(3)}ms heapDelta=${heapDeltaMB.toFixed(2)}MB stats=${JSON.stringify(sim.stats)}`);
  assert.ok(med < 12, `median step too slow: ${med.toFixed(3)}ms`);
  assert.ok(heapDeltaMB < 40, `unexpected heap growth: ${heapDeltaMB.toFixed(2)}MB`);
});
