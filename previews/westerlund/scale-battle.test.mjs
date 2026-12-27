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
  releaseFromDetailSim,
  syncFromDetailSim,
  drainHeroHits,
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
  assert.ok(st.flakFired > 0, `expected flakFired > 0, got ${st.flakFired}`);
  assert.ok(st.flakIntercepts > 0, `expected flakIntercepts > 0, got ${st.flakIntercepts}`);
  assert.ok(st.missileIntercepts > 0, `expected missileIntercepts > 0, got ${st.missileIntercepts}`);
  assert.ok(st.chaffDeployed > 0, `expected chaffDeployed > 0, got ${st.chaffDeployed}`);
  assert.ok(st.missileSpoofs > 0, `expected missileSpoofs > 0, got ${st.missileSpoofs}`);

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

  const hero = selectHeroTier(sim, [sim.px[f0], sim.py[f0], sim.pz[f0]], { maxHeroShips: 12, heroTierRadius: 2200 });
  assert.ok(hero.length >= 2 && hero.length <= 12, `hero cap respected (got ${hero.length})`);
  assert.ok(hero.includes(f0), 'flagship must be promoted to hero tier');
  assert.ok(hero.includes(f1), 'locked target must be promoted to hero tier');
  assert.equal(promoteToDetailSim(sim, NaN).ok, false, 'NaN shipIdx must be rejected');

  // Inject enemy slug aimed directly at hero f0 to prove damage is queued rather than applied in macro tier.
  sim.pAlive[0] = 1; sim.pTeam[0] = 1; sim.pKind[0] = 0; sim.pOwner[0] = f1;
  sim.pX[0] = sim.px[f0] - 40; sim.pY[0] = sim.py[f0]; sim.pZ[0] = sim.pz[f0];
  sim.pVX[0] = 4000; sim.pVY[0] = 0; sim.pVZ[0] = 0;
  sim.pDmg[0] = 500; sim.pRadius[0] = 10; sim.pLife[0] = 1; sim.activeProj = Math.max(1, sim.activeProj);
  const f0PosBefore = [sim.px[f0], sim.py[f0], sim.pz[f0]];
  const f0HullBefore = sim.hull[f0];
  stepScaleBattle(sim, 0.1);
  assert.deepEqual([sim.px[f0], sim.py[f0], sim.pz[f0]], f0PosBefore, 'hero ship must not drift in macro step');
  assert.equal(sim.hull[f0], f0HullBefore, 'hero ship macro hull must not mutate from macro hits');
  const hits = drainHeroHits(sim);
  assert.ok(hits.some((h) => h.targetIdx === f0), 'injected slug must queue hit for hero ship');

  // Release f0 back to macro tier and confirm it resumes moving; maxHero:0 clears all hero flags.
  const rel = releaseFromDetailSim(sim, f0, { applyPendingHits: false });
  assert.ok(rel.ok && !rel.hero);
  stepScaleBattle(sim, 0.1);
  assert.ok(Math.hypot(sim.px[f0] - f0PosBefore[0], sim.py[f0] - f0PosBefore[1], sim.pz[f0] - f0PosBefore[2]) > 0,
    'released ship must resume macro movement');
  assert.deepEqual(selectHeroTier(sim, [0, 0, 0], { maxHero: 0 }), []);
  assert.equal(sim.heroFlag[f1], 0, 'maxHero:0 must release all ships including flagships');

  const pkg = promoteToDetailSim(sim, f0, 600);
  assert.ok(pkg.ok);
  assert.equal(pkg.id, sim.shipIds[f0]);
  assert.equal(pkg.shields.length, 6);
  assert.equal(pkg.momentum.length, 3);
  assert.ok(Math.abs(pkg.momentum[0] - pkg.tonnes * pkg.v[0]) < 1e-2);

  // Full round-trip sync: a, u, h (orthogonalized), structuralStrain -> driveOk=0.
  const debrisBefore = sim.stats.debrisSpawned;
  const sRes = syncFromDetailSim(sim, f0, {
    hull: pkg.maxHull * 0.5, heat: 95, shields: [1, 2, 3, 4, 5, 6],
    a: [3, -2, 1], h: [0, 1, 0], u: [0, 1, 0], structuralStrain: 2.0, driveOk: true,
  });
  assert.ok(sRes.ok && sRes.alive);
  assert.ok(Math.abs(sim.hull[f0] - pkg.maxHull * 0.5) < 1e-2);
  assert.equal(sim.shield[f0 * 6], 1);
  assert.equal(sim.ax[f0], 3);
  assert.equal(sim.driveOk[f0], 0, 'driveOk must stay 0 when structuralStrain >= driveFailStrain');
  const dotHU = sim.hx[f0] * sim.ux[f0] + sim.hy[f0] * sim.uy[f0] + sim.hz[f0] * sim.uz[f0];
  assert.ok(Math.abs(dotHU) < 1e-5, `basis must stay orthogonal (dot=${dotHU})`);

  const kRes = syncFromDetailSim(sim, f1, { alive: false, hull: 0, spawnMacroDebris: false });
  assert.ok(kRes.ok && !kRes.alive);
  assert.equal(sim.stats.debrisSpawned, debrisBefore, 'hero-handled kill must not double-spawn macro debris');
  assert.equal(syncFromDetailSim(sim, f1, { hull: 500 }).ok, false, 'patch to destroyed ship must be rejected');
});

test('scale-battle: flagship control, single-use Firing Solution click, command latency, screen/point orders, and broken bridge', () => {
  const simHi = createScaleBattle({ seed: 31, maxShips: 64 });
  const simLo = createScaleBattle({ seed: 31, maxShips: 64 });
  populateFleet(simHi, 0, { flagship: 1, cruiser: 4, destroyer: 6, corvette: 2 }, { commanderSkill: 5.0, subSkill: 4.8, loyalty: 1.0 });
  populateFleet(simHi, 1, { flagship: 1, cruiser: 4 }, { commanderSkill: 2.0 });
  populateFleet(simLo, 0, { flagship: 1, cruiser: 4, destroyer: 6, corvette: 2 }, { commanderSkill: 0.2, subSkill: 0.4, loyalty: 0.3 });
  populateFleet(simLo, 1, { flagship: 1, cruiser: 4 }, { commanderSkill: 2.0 });

  const oHi = issueFlagshipOrder(simHi, 0, { order: 'flank', role: 'flank', point: [0, 0, 1800] });
  const oLo = issueFlagshipOrder(simLo, 0, { order: 'flank', role: 'flank' });
  assert.ok(oHi.ok && oLo.ok);
  const dHi = simHi.divisions.find((d) => d.team === 0 && d.role === 'flank');
  const dLo = simLo.divisions.find((d) => d.team === 0 && d.role === 'flank');
  assert.ok(dHi.pendingTimer < dLo.pendingTimer, `high-skill order latency (${dHi.pendingTimer}) must beat low (${dLo.pendingTimer})`);

  // Screen order assigns screenTargetIdx on delivery; invalid targetIdx rejected.
  const f0 = simHi.flagshipIdx[0];
  const foeF = simHi.flagshipIdx[1];
  const ward = simHi.divisions.find((d) => d.team === 0 && d.role === 'line').shipIndices[1];
  assert.equal(issueFlagshipOrder(simHi, 0, { order: 'screen', role: 'screen', targetIdx: foeF }).ok, false);
  assert.equal(issueFlagshipOrder(simHi, 0, { order: 'screen', role: 'screen', targetIdx: ward }).ok, true);
  for (let i = 0; i < 40; i++) stepScaleBattle(simHi, 0.1);
  const screenShip = simHi.divisions.find((d) => d.team === 0 && d.role === 'screen').shipIndices[0];
  assert.equal(simHi.screenTargetIdx[screenShip], ward, 'screen order must update screenTargetIdx on delivery');

  // Damage flagship bridge/comms below commsBreakThreshold -> orders drop!
  simHi.bridgeHealth[f0] = 0.05;
  const dropped = issueFlagshipOrder(simHi, 0, { order: 'regroup', role: 'line' });
  assert.equal(dropped.ok, false);
  assert.ok(dropped.dropped > 0);
  simHi.bridgeHealth[f0] = 1.0;

  // Flagship direct maneuver + lock + single-use Firing Solution open/click + HUD export
  stepScaleBattle(simHi, 0.2);
  assert.ok(issueFlagshipOrder(simHi, 0, { type: 'maneuver', heading: [1, 0.2, 0], thrust: 1.0 }).ok);
  assert.ok(issueFlagshipOrder(simHi, 0, { type: 'lock', targetIdx: foeF }).ok);
  simHi.trackLock[f0 * simHi.maxShips + foeF] = 0.72;
  const open = openFlagshipSolution(simHi, 0);
  assert.ok(open.ok);
  const click = clickFlagshipSolution(simHi, 0, open.window.idealT);
  assert.ok(click.ok && click.perfect);
  assert.equal(clickFlagshipSolution(simHi, 0, open.window.idealT).ok, false, 'Firing Solution window must be single-use');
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

test('scale-battle: cell-border hit, long +x/-x beams, debris blocking ship, hold braking, dead-drive helm, and momentum conservation', () => {
  // 1. Cell-border hit: flagship centered at x=319, slug traveling along +z at x=321.
  const simB = createScaleBattle({ seed: 1, maxShips: 16 });
  const tgtB = addShip(simB, { team: 1, cls: 'flagship', p: [319, 0, 100], v: [0, 0, 0], shieldFace: 0 });
  simB.pAlive[0] = 1; simB.pTeam[0] = 0; simB.pKind[0] = 0; simB.pOwner[0] = -1;
  simB.pX[0] = 321; simB.pY[0] = 0; simB.pZ[0] = 0;
  simB.pVX[0] = 0; simB.pVY[0] = 0; simB.pVZ[0] = 2000;
  simB.pDmg[0] = 120; simB.pRadius[0] = 6; simB.pLife[0] = 2; simB.activeProj = 1;
  const hullB0 = simB.hull[tgtB];
  stepScaleBattle(simB, 0.1);
  assert.ok(simB.hull[tgtB] < hullB0, 'slug across cell boundary must hit flagship');

  // 2. Long beams in both +x and -x directions hit beyond 3 cells (>960 units).
  for (const dir of [1, -1]) {
    const simL = createScaleBattle({ seed: 2, maxShips: 16 });
    const sL = addShip(simL, { team: 1, cls: 'cruiser', p: [dir * 1900, 0, 0], v: [0, 0, 0], shieldFace: 0 });
    simL.pAlive[0] = 1; simL.pTeam[0] = 0; simL.pKind[0] = 1; simL.pOwner[0] = -1;
    simL.pX[0] = 0; simL.pY[0] = 0; simL.pZ[0] = 0;
    simL.pVX[0] = dir * 11000; simL.pVY[0] = 0; simL.pVZ[0] = 0;
    simL.pDmg[0] = 100; simL.pRadius[0] = 9; simL.pLife[0] = 1; simL.activeProj = 1;
    const h0 = simL.hull[sL];
    stepScaleBattle(simL, 0.2);
    assert.ok(simL.hull[sL] < h0, `long beam dir=${dir} must hit target at 1900 units`);
  }

  // 3. Earliest hit: debris in front of ship blocks incoming slug.
  const simE = createScaleBattle({ seed: 3, maxShips: 16 });
  const tgtE = addShip(simE, { team: 1, cls: 'cruiser', p: [500, 0, 0], v: [0, 0, 0], shieldFace: 0 });
  simE.dAlive[0] = 1; simE.dX[0] = 200; simE.dY[0] = 0; simE.dZ[0] = 0;
  simE.dMass[0] = 100; simE.dRadius[0] = 30; simE.dLife[0] = 20; simE.activeDebris = 1;
  simE.pAlive[0] = 1; simE.pTeam[0] = 0; simE.pKind[0] = 0; simE.pOwner[0] = -1;
  simE.pX[0] = 0; simE.pY[0] = 0; simE.pZ[0] = 0;
  simE.pVX[0] = 6000; simE.pVY[0] = 0; simE.pVZ[0] = 0;
  simE.pDmg[0] = 80; simE.pRadius[0] = 6; simE.pLife[0] = 1; simE.activeProj = 1;
  const hE0 = simE.hull[tgtE];
  stepScaleBattle(simE, 0.1);
  assert.equal(simE.hull[tgtE], hE0, 'debris in front must block slug from hitting ship behind');
  assert.equal(simE.stats.projDebrisHits, 1);

  // 4. Hold 180-degree braking reduces speed instead of thrusting forward.
  const simH = createScaleBattle({ seed: 4, maxShips: 16 });
  const sh = addShip(simH, { team: 0, cls: 'fighter', p: [0, 0, 0], v: [120, 0, 0], h: [1, 0, 0] });
  simH.orderKind[sh] = 4; // hold
  for (let k = 0; k < 40; k++) stepScaleBattle(simH, 0.1);
  assert.ok(Math.hypot(simH.vx[sh], simH.vy[sh], simH.vz[sh]) < 40, `hold must brake ship (vx=${simH.vx[sh]})`);

  // 5. Dead drive ignores manual helm order.
  const simD = createScaleBattle({ seed: 5, maxShips: 16 });
  const fd = addShip(simD, { team: 0, cls: 'flagship', isFlagship: true, p: [0, 0, 0], v: [0, 0, 0], h: [1, 0, 0] });
  simD.driveOk[fd] = 0;
  issueFlagshipOrder(simD, 0, { type: 'maneuver', heading: [0, 0, 1], thrust: 1 });
  stepScaleBattle(simD, 0.2);
  assert.equal(simD.vx[fd], 0);
  assert.equal(simD.vz[fd], 0);

  // 6. Spall conserves total mass and linear momentum.
  const simM = createScaleBattle({ seed: 6, maxShips: 16 });
  const tm = addShip(simM, { team: 1, cls: 'flagship', p: [100, 0, 0], v: [20, -5, 3], shieldFace: 0 });
  const m0 = simM.tonnes[tm];
  const p0 = [m0 * simM.vx[tm], m0 * simM.vy[tm], m0 * simM.vz[tm]];
  simM.pAlive[0] = 1; simM.pTeam[0] = 0; simM.pKind[0] = 0; simM.pOwner[0] = -1;
  simM.pX[0] = 0; simM.pY[0] = 0; simM.pZ[0] = 0;
  simM.pVX[0] = 2000; simM.pVY[0] = 0; simM.pVZ[0] = 0;
  simM.pDmg[0] = 250; simM.pRadius[0] = 6; simM.pLife[0] = 1; simM.activeProj = 1;
  // Zero thrust so only spall changes velocity/mass
  simM.driveOk[tm] = 0;
  stepScaleBattle(simM, 0.1);
  let totM = simM.tonnes[tm];
  const totP = [totM * simM.vx[tm], totM * simM.vy[tm], totM * simM.vz[tm]];
  for (let d = 0; d < simM.maxDebris; d++) {
    if (!simM.dAlive[d]) continue;
    totM += simM.dMass[d];
    totP[0] += simM.dMass[d] * simM.dVX[d];
    totP[1] += simM.dMass[d] * simM.dVY[d];
    totP[2] += simM.dMass[d] * simM.dVZ[d];
  }
  assert.ok(simM.activeDebris >= 1, 'high-damage hull hit must spawn spall');
  assert.ok(Math.abs(totM - m0) / m0 < 1e-5, `mass must be conserved (${totM} vs ${m0})`);
  assert.ok(Math.abs(totP[0] - p0[0]) / Math.max(1, Math.abs(p0[0])) < 1e-4, `px momentum drift (${totP[0]} vs ${p0[0]})`);
  assert.ok(Math.abs(totP[1] - p0[1]) / Math.max(1, Math.abs(p0[1])) < 1e-4, `py momentum drift (${totP[1]} vs ${p0[1]})`);
  assert.ok(Math.abs(totP[2] - p0[2]) / Math.max(1, Math.abs(p0[2])) < 1e-4, `pz momentum drift (${totP[2]} vs ${p0[2]})`);
});

test('scale-battle: mid-battle save/load exact determinism and strict corrupt payload rejection', () => {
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
  const bad1 = JSON.parse(saved); bad1.arrays.alive = 'AAAA'; assert.throws(() => loadScaleBattle(bad1));
  const bad2 = JSON.parse(saved); bad2.shipCount = 10.5; assert.throws(() => loadScaleBattle(bad2));
  const bad3 = JSON.parse(saved); bad3.projCursor = bad3.maxProj + 5; assert.throws(() => loadScaleBattle(bad3));
  const bad4 = JSON.parse(saved); bad4.cfg.gridCellSize = 0; assert.throws(() => loadScaleBattle(bad4));
  const bad5 = JSON.parse(saved); bad5.arrays.alive = 'é' + bad5.arrays.alive.slice(1); assert.throws(() => loadScaleBattle(bad5));
  const bad6 = JSON.parse(saved); bad6.arrays.alive = 'AA==AAAA'; assert.throws(() => loadScaleBattle(bad6));
  const bad7 = JSON.parse(saved); bad7.nextFireBonus = [null, null]; assert.throws(() => loadScaleBattle(bad7));
  const bad8 = JSON.parse(saved); delete bad8.divisions[0].skill; assert.throws(() => loadScaleBattle(bad8));
  const bad9 = JSON.parse(saved); bad9.stats.kills = -1; assert.throws(() => loadScaleBattle(bad9));
  const bad10 = JSON.parse(saved);
  const pBuf = new Float32Array(s2.maxProj);
  pBuf.set(s2.pVX);
  const pIdx = s2.pAlive.findIndex((v) => v === 1);
  assert.ok(pIdx >= 0, 'saved battle must have at least one active projectile');
  pBuf[pIdx] = 1e9;
  bad10.arrays.pVX = Buffer.from(pBuf.buffer).toString('base64');
  assert.throws(() => loadScaleBattle(bad10));
});

test('scale-battle: fixed 300-alive + 1,800-step CPU benchmark and heap stability (no FPS claim)', () => {
  // Fixed 300-alive window: high hull/shields prevent deaths across 120 measured steps after warmup.
  const simFix = createScaleBattle({ seed: 2025, maxShips: 320, maxProj: 4096, maxMissiles: 2048, maxChaff: 512, maxDebris: 4096 });
  populateFleet(simFix, 0, { flagship: 1, capital: 4, cruiser: 10, destroyer: 20, corvette: 25, fighter: 90 }, { commanderSkill: 3.5, subSkill: 3.2, screenFighterShare: 0.25 });
  populateFleet(simFix, 1, { flagship: 1, capital: 4, cruiser: 10, destroyer: 20, corvette: 25, fighter: 90 }, { commanderSkill: 2.2, subSkill: 2.0, screenFighterShare: 0.25 });
  for (let i = 0; i < simFix.shipCount; i++) { simFix.maxHull[i] *= 100; simFix.hull[i] = simFix.maxHull[i]; }
  for (let i = 0; i < 20; i++) stepScaleBattle(simFix, 0.1);
  const fixTimes = [];
  for (let i = 0; i < 120; i++) {
    const t0 = performance.now();
    stepScaleBattle(simFix, 0.1);
    fixTimes.push(performance.now() - t0);
  }
  assert.equal(simFix.activeShips, 300, 'fixed benchmark must keep all 300 ships alive');
  fixTimes.sort((a, b) => a - b);
  const fMed = fixTimes[Math.floor(fixTimes.length * 0.5)];
  const fP99 = fixTimes[Math.floor(fixTimes.length * 0.99)];
  const fWorst = fixTimes[fixTimes.length - 1];
  console.log(`# scale-battle FIXED 300-alive x 120 steps: med=${fMed.toFixed(3)}ms p99=${fP99.toFixed(3)}ms worst=${fWorst.toFixed(3)}ms`);
  assert.ok(fMed < 12, `fixed 300-alive median too slow: ${fMed.toFixed(3)}ms`);

  // Full 1,800-step live battle with attrition and warm-up heap measurement.
  const sim = build300Fleet(2026);
  for (let i = 0; i < 20; i++) stepScaleBattle(sim, 0.1);
  const times = [];
  if (globalThis.gc) globalThis.gc();
  const memStart = process.memoryUsage().heapUsed;
  const STEPS = 1800;
  for (let i = 0; i < STEPS; i++) {
    const t0 = performance.now();
    stepScaleBattle(sim, 0.1);
    times.push(performance.now() - t0);
  }
  if (globalThis.gc) globalThis.gc();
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
