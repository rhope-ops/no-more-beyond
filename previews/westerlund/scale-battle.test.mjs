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
  HERO_TIERS,
  SHIP_CLASSES,
  CLASS_NAMES,
  createScaleBattle,
  addShip,
  populateFleet,
  issueFlagshipOrder,
  openFlagshipSolution,
  clickFlagshipSolution,
  triggerShipEmergencyEvade,
  triggerShipVtolSnap,
  selectHeroTier,
  promoteToDetailSim,
  releaseFromDetailSim,
  syncFromDetailSim,
  drainHeroHits,
  drainShieldEvents,
  drainSpillEvents,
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
  if (!sim.pAlive[0]) sim.activeProj++;
  sim.pAlive[0] = 1; sim.pTeam[0] = 1; sim.pKind[0] = 0; sim.pOwner[0] = f1;
  sim.pX[0] = sim.px[f0] - 40; sim.pY[0] = sim.py[f0]; sim.pZ[0] = sim.pz[f0];
  sim.pVX[0] = 4000; sim.pVY[0] = 0; sim.pVZ[0] = 0;
  sim.pDmg[0] = 500; sim.pRadius[0] = 10; sim.pLife[0] = 1;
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

  // R4 corrupt-payload checks per group: NaN maxAccel, NaN ax, bad pendingOrder.oid, corrupt activeWindow, out-of-range targetIdx, NaN mAccel, NaN dWX.
  const corruptFloat = (key, len, idx, val) => {
    const bad = JSON.parse(saved);
    const buf = new Float32Array(len);
    buf.set(s2[key]);
    buf[idx] = val;
    bad.arrays[key] = Buffer.from(buf.buffer).toString('base64');
    return bad;
  };
  assert.throws(() => loadScaleBattle(corruptFloat('maxAccel', s2.maxShips, 0, NaN)), 'NaN maxAccel must fail');
  assert.throws(() => loadScaleBattle(corruptFloat('ax', s2.maxShips, 0, NaN)), 'NaN ax must fail');
  assert.throws(() => loadScaleBattle(corruptFloat('mAccel', s2.maxMissiles, 0, NaN)), 'NaN mAccel must fail');
  assert.throws(() => loadScaleBattle(corruptFloat('dWX', s2.maxDebris, 0, NaN)), 'NaN dWX must fail');

  const badIdx = JSON.parse(saved);
  const tBuf = new Int32Array(s2.maxShips);
  tBuf.set(s2.targetIdx);
  tBuf[0] = s2.shipCount + 5;
  badIdx.arrays.targetIdx = Buffer.from(tBuf.buffer).toString('base64');
  assert.throws(() => loadScaleBattle(badIdx), 'out-of-range targetIdx must fail');

  const badOid = JSON.parse(saved);
  badOid.divisions[0].pendingOrder = { order: 'flank', oid: 200, targetIdx: -1, hasPoint: false, point: [0, 0, 0] };
  assert.throws(() => loadScaleBattle(badOid), 'mismatched pendingOrder.oid must fail');

  const badWin = JSON.parse(saved);
  badWin.activeWindow[0] = { ok: true, trackLock: 5 };
  assert.throws(() => loadScaleBattle(badWin), 'corrupt activeWindow must fail');

  // R7 unbounded query-radius & config checks.
  const badMSR = JSON.parse(saved); badMSR.maxShipRadius = 1e30; assert.throws(() => loadScaleBattle(badMSR));
  const badMDR = JSON.parse(saved); badMDR.maxDebrisRadius = 1e12; assert.throws(() => loadScaleBattle(badMDR));
  const badFlakR = JSON.parse(saved); badFlakR.cfg.flakRadius = 1e9; assert.throws(() => loadScaleBattle(badFlakR));
  const badMisBR = JSON.parse(saved); badMisBR.cfg.missileBlastR = 1e9; assert.throws(() => loadScaleBattle(badMisBR));
  const badPR = corruptFloat('pRadius', s2.maxProj, pIdx, 1e9); assert.throws(() => loadScaleBattle(badPR));
  const mIdx = s2.mAlive.findIndex((v) => v === 1);
  if (mIdx >= 0) {
    const badMR = corruptFloat('mBlastR', s2.maxMissiles, mIdx, 1e9);
    assert.throws(() => loadScaleBattle(badMR));
  }
  const badFs = JSON.parse(saved); badFs.fsCfg.screenBoostMax = 'bad'; assert.throws(() => loadScaleBattle(badFs));
  const badId = JSON.parse(saved); badId.shipIds[0] = 123; assert.throws(() => loadScaleBattle(badId));

  // R8: Float64->Float32 radius rounding (130.1 rounds up to ~130.100006 in Float32) must still round-trip cleanly.
  const simR = createScaleBattle({ seed: 411, maxShips: 16 });
  addShip(simR, { team: 0, cls: 'flagship', radius: 130.1, isFlagship: true });
  assert.ok(simR.radius[0] > 130.1 && simR.maxShipRadius === simR.radius[0]);
  assert.doesNotThrow(() => loadScaleBattle(saveScaleBattle(simR)), 'Float32-rounded ship radius save must reload');
  const bigShip = addShip(simR, { team: 1, cls: 'flagship', radius: 400, p: [100, 0, 0], shieldFace: 0 });
  simR.dAlive[0] = 1; simR.dRadius[0] = 30.1; simR.dMass[0] = 50; simR.dLife[0] = 20;
  simR.maxDebrisRadius = simR.dRadius[0]; simR.activeDebris = 1;
  assert.doesNotThrow(() => loadScaleBattle(saveScaleBattle(simR)), 'Float32-rounded ship/debris radius save must reload');
  assert.ok(bigShip >= 1);
});

test('scale-battle: R4 hero demotion/death/overflow, vacuum drift & flak intercept momentum, missile sweep, chaff radius, nearest debris, maneuver validation, snapshot', () => {
  // 1. Hero demotion via selectHeroTier applies pending hits; hero death purges hits; >512 hits merge with no damage loss.
  const simH = createScaleBattle({ seed: 401, maxShips: 16 });
  const h0 = addShip(simH, { team: 0, cls: 'flagship', isFlagship: true, p: [0, 0, 0], shieldFace: 0 });
  const f1 = addShip(simH, { team: 1, cls: 'cruiser', p: [200, 0, 0], shieldFace: 0 });
  simH.heroFlag[h0] = 1;
  simH.heroIncomingHits.push({ targetIdx: h0, dmg: 120, subBonus: 0.1, src: [200, 0, 0], attackerIdx: f1, t: 0 });
  const hullBeforeDemote = simH.hull[h0];
  selectHeroTier(simH, [0, 0, 0], { maxHero: 0 });
  assert.ok(simH.hull[h0] < hullBeforeDemote, 'demoted hero must receive pending macro hits');
  assert.equal(simH.heroIncomingHits.length, 0);

  // Death purges orphaned hits.
  simH.heroFlag[f1] = 1;
  simH.heroIncomingHits.push({ targetIdx: f1, dmg: 50, subBonus: 0, src: [0, 0, 0], attackerIdx: h0, t: 0 });
  syncFromDetailSim(simH, f1, { alive: false, hull: 0, spawnMacroDebris: false });
  assert.equal(simH.heroIncomingHits.length, 0, 'dead hero pending hits must be purged');

  // >512 incoming hero hits merge cleanly without losing damage.
  simH.heroFlag[h0] = 1;
  simH.hull[h0] = simH.maxHull[h0];
  for (let k = 0; k < 600; k++) {
    simH.pAlive[0] = 1; simH.pTeam[0] = 1; simH.pKind[0] = 0; simH.pOwner[0] = -1;
    simH.pX[0] = 10; simH.pY[0] = 0; simH.pZ[0] = 0;
    simH.pVX[0] = -500; simH.pVY[0] = 0; simH.pVZ[0] = 0;
    simH.pDmg[0] = 1; simH.pRadius[0] = 6; simH.pLife[0] = 1;
    if (k === 0) simH.activeProj++;
    // Directly invoke step via queued hits using debris/slug overflow simulation
    if (simH.heroIncomingHits.length < 512) {
      simH.heroIncomingHits.push({ targetIdx: h0, dmg: 1, subBonus: 0, src: [10, 0, 0], attackerIdx: -1, t: simH.t });
    } else {
      simH.pAlive[0] = 1; simH.pTeam[0] = 1; simH.pKind[0] = 0; simH.pOwner[0] = -1;
      simH.pX[0] = 20; simH.pY[0] = 0; simH.pZ[0] = 0;
      simH.pVX[0] = -500; simH.pVY[0] = 0; simH.pVZ[0] = 0;
      simH.pDmg[0] = 2; simH.pRadius[0] = 10; simH.pLife[0] = 1;
      stepScaleBattle(simH, 0.1);
      break;
    }
  }
  const mergedSum = simH.heroIncomingHits.filter((h) => h.targetIdx === h0).reduce((a, b) => a + b.dmg, 0);
  assert.equal(mergedSum, 514, 'overflow hero hit must merge instead of being silently dropped');

  // 2. Hero ship queues emergency evade without mutating macro state, and debris hit queues impulse without mutating velocity.
  simH.maxThreatTrack[h0] = 0.95;
  const evQ = triggerShipEmergencyEvade(simH, h0);
  assert.ok(evQ.ok && evQ.queued && evQ.hero, 'hero ship must queue emergency evade for detail sim');
  assert.equal(simH.heroPendingEvade[h0], 1);
  assert.equal(simH.evadeUses[h0], 0, 'queued hero evade must not mutate macro evadeUses');
  simH.vx[h0] = 0; simH.vy[h0] = 0; simH.vz[h0] = 0;
  simH.heroIncomingHits = [];
  simH.dAlive[0] = 1; simH.dOrigin[0] = -1; simH.dX[0] = simH.radius[h0] + 5; simH.dY[0] = 0; simH.dZ[0] = 0;
  simH.dVX[0] = -200; simH.dVY[0] = 0; simH.dVZ[0] = 0; simH.dMass[0] = 500; simH.dRadius[0] = 10; simH.dLife[0] = 30;
  simH.activeDebris = 1;
  stepScaleBattle(simH, 0.1);
  assert.equal(simH.vx[h0], 0, 'hero macro velocity must not be mutated by debris collision');
  assert.ok(simH.heroIncomingHits.some((h) => h.targetIdx === h0 && Array.isArray(h.impulse) && h.impulse[0] < 0),
    'hero debris collision must queue velocity impulse');

  // 3. Free-drifting debris conserves momentum over 300 steps (debrisDrag=0).
  const simD = createScaleBattle({ seed: 402, maxShips: 16 });
  simD.dAlive[0] = 1; simD.dX[0] = 0; simD.dY[0] = 0; simD.dZ[0] = 0;
  simD.dVX[0] = 40; simD.dVY[0] = -15; simD.dVZ[0] = 22;
  simD.dMass[0] = 25; simD.dRadius[0] = 5; simD.dLife[0] = 60; simD.activeDebris = 1;
  const pD0 = [25 * 40, 25 * -15, 25 * 22];
  for (let k = 0; k < 300; k++) stepScaleBattle(simD, 0.1);
  assert.ok(Math.abs(simD.dMass[0] * simD.dVX[0] - pD0[0]) < 1e-4);
  assert.ok(Math.abs(simD.dMass[0] * simD.dVY[0] - pD0[1]) < 1e-4);
  assert.ok(Math.abs(simD.dMass[0] * simD.dVZ[0] - pD0[2]) < 1e-4);

  // 4. Flak intercept conserves total linear momentum (mMass=2.5, fMass=0.25).
  const simI = createScaleBattle({ seed: 403, maxShips: 16 });
  simI.mAlive[0] = 1; simI.mTeam[0] = 1; simI.mOwner[0] = -1; simI.mTarget[0] = -1; simI.mDecoy[0] = -1;
  simI.mX[0] = 100; simI.mY[0] = 0; simI.mZ[0] = 0;
  simI.mVX[0] = -300; simI.mVY[0] = 40; simI.mVZ[0] = 0; simI.mLife[0] = 5; simI.mFuel[0] = 0; simI.activeMissiles = 1;
  simI.pAlive[0] = 1; simI.pTeam[0] = 0; simI.pKind[0] = 2; simI.pOwner[0] = -1;
  simI.pX[0] = 0; simI.pY[0] = 0; simI.pZ[0] = 0;
  simI.pVX[0] = 2000; simI.pVY[0] = -100; simI.pVZ[0] = 50; simI.pRadius[0] = 42; simI.pLife[0] = 2; simI.activeProj = 1;
  const expPx = 2.5 * -300 + 0.25 * 2000;
  const expPy = 2.5 * 40 + 0.25 * -100;
  const expPz = 0.25 * 50;
  stepScaleBattle(simI, 0.1);
  assert.equal(simI.stats.flakIntercepts, 1);
  const di = simI.dAlive.findIndex((v) => v === 1);
  assert.ok(di >= 0);
  assert.ok(Math.abs(simI.dMass[di] * simI.dVX[di] - expPx) < 1e-2);
  assert.ok(Math.abs(simI.dMass[di] * simI.dVY[di] - expPy) < 1e-2);
  assert.ok(Math.abs(simI.dMass[di] * simI.dVZ[di] - expPz) < 1e-2);

  // 5. Missile hits intervening enemy ship along path (not only mTarget).
  const simM = createScaleBattle({ seed: 404, maxShips: 16 });
  const blocker = addShip(simM, { team: 1, cls: 'cruiser', p: [150, 0, 0], shieldFace: 0 });
  const farTgt = addShip(simM, { team: 1, cls: 'cruiser', p: [1500, 0, 0], shieldFace: 0 });
  simM.mAlive[0] = 1; simM.mTeam[0] = 0; simM.mOwner[0] = -1; simM.mTarget[0] = farTgt; simM.mDecoy[0] = -1;
  simM.mX[0] = 0; simM.mY[0] = 0; simM.mZ[0] = 0;
  simM.mVX[0] = 3000; simM.mVY[0] = 0; simM.mVZ[0] = 0; simM.mBlastR[0] = 34; simM.mDmg[0] = 90; simM.mLife[0] = 4; simM.mFuel[0] = 0; simM.activeMissiles = 1;
  const bHull0 = simM.hull[blocker];
  stepScaleBattle(simM, 0.1);
  assert.ok(simM.hull[blocker] < bHull0, 'missile must hit intervening enemy ship');

  // 6. Chaff search radius scales with small gridCellSize (100 units, chaff at 500 units away < 650).
  const simC = createScaleBattle({ seed: 405, maxShips: 16, settings: { gridCellSize: 100 } });
  simC.cAlive[0] = 1; simC.cTeam[0] = 1; simC.cGen[0] = 1; simC.cX[0] = 500; simC.cY[0] = 0; simC.cZ[0] = 0; simC.cLife[0] = 5; simC.cStrength[0] = 1; simC.activeChaff = 1;
  simC.mAlive[0] = 1; simC.mTeam[0] = 0; simC.mOwner[0] = -1; simC.mTarget[0] = -1; simC.mDecoy[0] = -1;
  simC.mX[0] = 0; simC.mY[0] = 0; simC.mZ[0] = 0; simC.mVX[0] = 100; simC.mVY[0] = 0; simC.mVZ[0] = 0; simC.mLife[0] = 5; simC.mFuel[0] = 1; simC.activeMissiles = 1;
  stepScaleBattle(simC, 0.1);
  assert.equal(simC.stats.missileSpoofs, 1, 'chaff within 650 units must spoof missile even at gridCellSize=100');

  // 7. promoteToDetailSim returns nearest 64 debris sorted by distance with id.
  const simP = createScaleBattle({ seed: 406, maxShips: 16, maxDebris: 128 });
  const ps = addShip(simP, { team: 0, cls: 'cruiser', p: [0, 0, 0] });
  for (let d = 0; d < 80; d++) {
    simP.dAlive[d] = 1; simP.dX[d] = 400 - d * 4; simP.dY[d] = 0; simP.dZ[d] = 0;
    simP.dMass[d] = 5; simP.dRadius[d] = 3; simP.dLife[d] = 30;
  }
  simP.activeDebris = 80;
  const pkg = promoteToDetailSim(simP, ps, 500);
  assert.equal(pkg.nearbyDebris.length, 64);
  assert.equal(pkg.nearbyDebris[0].id, 79, 'nearest debris must come first');

  // 8. issueFlagshipOrder('maneuver') rejects invalid/zero/missing initial heading without changing manualThrust or ordersIssued.
  const simO = createScaleBattle({ seed: 407, maxShips: 16 });
  addShip(simO, { team: 0, cls: 'flagship', isFlagship: true });
  assert.equal(issueFlagshipOrder(simO, 0, { type: 'maneuver', heading: [0, 0, 0], thrust: 1 }).ok, false);
  assert.equal(issueFlagshipOrder(simO, 0, { type: 'maneuver', heading: [NaN, 0, 1], thrust: 1 }).ok, false);
  assert.equal(issueFlagshipOrder(simO, 0, { type: 'maneuver', thrust: 1 }).ok, false);
  assert.equal(simO.manualThrust[0], 0);
  assert.equal(simO.stats.ordersIssued, 0, 'rejected orders must not increment ordersIssued');

  // 9. exportRenderSnapshot exposes ship up vectors and chaff arrays; promoteToDetailSim rejects dead ships.
  const snap = exportRenderSnapshot(simC);
  assert.ok(snap.ships.ux instanceof Float32Array);
  assert.ok(snap.ships.uy instanceof Float32Array);
  assert.ok(snap.ships.uz instanceof Float32Array);
  assert.ok(snap.chaff && snap.chaff.strength instanceof Float32Array);
  assert.equal(promoteToDetailSim(simH, f1).ok, false, 'dead ship must be rejected by promoteToDetailSim');

  // 10. Projectile->debris and missile->debris inelastic merges conserve mass and linear momentum exactly.
  const simPD = createScaleBattle({ seed: 408, maxShips: 16 });
  simPD.dAlive[0] = 1; simPD.dX[0] = 100; simPD.dY[0] = 0; simPD.dZ[0] = 0;
  simPD.dVX[0] = 20; simPD.dVY[0] = -10; simPD.dVZ[0] = 5; simPD.dMass[0] = 1.0; simPD.dRadius[0] = 20; simPD.dLife[0] = 30;
  simPD.activeDebris = 1;
  simPD.pAlive[0] = 1; simPD.pTeam[0] = 0; simPD.pKind[0] = 0; simPD.pOwner[0] = -1;
  simPD.pX[0] = 0; simPD.pY[0] = 0; simPD.pZ[0] = 0;
  simPD.pVX[0] = 2000; simPD.pVY[0] = 100; simPD.pVZ[0] = -40; simPD.pDmg[0] = 100; simPD.pRadius[0] = 6; simPD.pLife[0] = 1;
  simPD.activeProj = 1;
  const pImpM = 1.0; // pDmg * 0.01
  const pdP0 = [1.0 * 20 + pImpM * 2000, 1.0 * -10 + pImpM * 100, 1.0 * 5 + pImpM * -40];
  stepScaleBattle(simPD, 0.1);
  assert.equal(simPD.stats.projDebrisHits, 1);
  assert.ok(Math.abs(simPD.dMass[0] - 2.0) < 1e-5, `dMass must include impMass (${simPD.dMass[0]})`);
  assert.ok(Math.abs(simPD.dMass[0] * simPD.dVX[0] - pdP0[0]) < 1e-2);
  assert.ok(Math.abs(simPD.dMass[0] * simPD.dVY[0] - pdP0[1]) < 1e-2);
  assert.ok(Math.abs(simPD.dMass[0] * simPD.dVZ[0] - pdP0[2]) < 1e-2);

  const simMD = createScaleBattle({ seed: 409, maxShips: 16 });
  simMD.dAlive[0] = 1; simMD.dX[0] = 120; simMD.dY[0] = 0; simMD.dZ[0] = 0;
  simMD.dVX[0] = -30; simMD.dVY[0] = 12; simMD.dVZ[0] = 0; simMD.dMass[0] = 5.0; simMD.dRadius[0] = 20; simMD.dLife[0] = 30;
  simMD.activeDebris = 1;
  simMD.mAlive[0] = 1; simMD.mTeam[0] = 0; simMD.mOwner[0] = -1; simMD.mTarget[0] = -1; simMD.mDecoy[0] = -1;
  simMD.mX[0] = 0; simMD.mY[0] = 0; simMD.mZ[0] = 0;
  simMD.mVX[0] = 2500; simMD.mVY[0] = -200; simMD.mVZ[0] = 80; simMD.mLife[0] = 4; simMD.mFuel[0] = 0;
  simMD.activeMissiles = 1;
  const mImpM = 2.5; // shared MISSILE_MASS
  const mdP0 = [5.0 * -30 + mImpM * 2500, 5.0 * 12 + mImpM * -200, 5.0 * 0 + mImpM * 80];
  stepScaleBattle(simMD, 0.1);
  assert.equal(simMD.stats.missileIntercepts, 1);
  assert.ok(Math.abs(simMD.dMass[0] - 7.5) < 1e-5, `dMass must include MISSILE_MASS (${simMD.dMass[0]})`);
  assert.ok(Math.abs(simMD.dMass[0] * simMD.dVX[0] - mdP0[0]) < 1e-2);
  assert.ok(Math.abs(simMD.dMass[0] * simMD.dVY[0] - mdP0[1]) < 1e-2);
  assert.ok(Math.abs(simMD.dMass[0] * simMD.dVZ[0] - mdP0[2]) < 1e-2);

  // 11. Promoted flagship still fires macro weapons, consumes clickFlagshipSolution bonus, keeps heat untouched,
  //     exports pending commands, syncs tonnes/evadeConsumed, and rejects null orders.
  const simHF = createScaleBattle({ seed: 410, maxShips: 16 });
  const hf0 = addShip(simHF, { team: 0, cls: 'flagship', isFlagship: true, p: [0, 0, 0] });
  const hft = addShip(simHF, { team: 1, cls: 'cruiser', p: [1800, 0, 0] });
  simHF.heroFlag[hf0] = 1;
  simHF.trackLock[hf0 * simHF.maxShips + hft] = 0.8;
  simHF.maxThreatTrack[hf0] = 0.95;
  assert.equal(issueFlagshipOrder(simHF, 0, null).ok, false, 'null order must be rejected without throwing');
  assert.equal(issueFlagshipOrder(simHF, 0, { type: 'lock', targetIdx: hft }).ok, true);
  assert.equal(issueFlagshipOrder(simHF, 0, { type: 'maneuver', heading: [1, 0, 0], thrust: 0.75 }).ok, true);
  assert.equal(issueFlagshipOrder(simHF, 0, { type: 'evasive' }).queued, true);
  const wOpen = openFlagshipSolution(simHF, 0);
  assert.ok(wOpen.ok);
  // Save/load round-trip with valid open Firing Solution + queued hero hit with impulse (no aliasing).
  simHF.heroIncomingHits.push({ targetIdx: hf0, dmg: 12, subBonus: 0.1, src: [100, 0, 0], attackerIdx: hft, t: simHF.t, impulse: [-1, 0, 0] });
  const objSave = JSON.parse(saveScaleBattle(simHF));
  const reloadedHF = loadScaleBattle(objSave);
  reloadedHF.heroIncomingHits[0].impulse[0] = -999;
  assert.equal(objSave.heroIncomingHits[0].impulse[0], -1, 'loadScaleBattle must not alias caller impulse array');
  assert.ok(reloadedHF.activeWindow[0] && reloadedHF.activeWindow[0].ok);
  const wClick = clickFlagshipSolution(reloadedHF, 0, reloadedHF.activeWindow[0].idealT);
  assert.ok(wClick.ok && wClick.perfect);
  const pkgHF = promoteToDetailSim(reloadedHF, hf0);
  assert.ok(pkgHF.pendingEvade && pkgHF.manualThrust === 0.75 && pkgHF.nextFireBonus.perfect);
  const shotsBefore = reloadedHF.stats.shotsFired;
  const heatBefore = reloadedHF.heat[hf0];
  reloadedHF.gunCooldown[hf0] = 0;
  stepScaleBattle(reloadedHF, 0.1);
  assert.ok(reloadedHF.stats.shotsFired > shotsBefore, 'promoted flagship must still fire macro weapons');
  assert.equal(reloadedHF.heat[hf0], heatBefore, 'macro fire must not mutate hero ship heat');
  assert.equal(reloadedHF.nextFireBonus[0].expiresAt, -1, 'promoted flagship must consume Firing Solution bonus');
  assert.equal(syncFromDetailSim(reloadedHF, hf0, { tonnes: reloadedHF.initTonnes[hf0] * 0.85, evadeConsumed: true }).ok, true);
  assert.ok(Math.abs(reloadedHF.tonnes[hf0] - reloadedHF.initTonnes[hf0] * 0.85) < 1e-1);
  assert.equal(reloadedHF.heroPendingEvade[hf0], 0);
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
  assert.ok(sim.shieldEvents.length <= sim.cfg.maxShieldEvents);
  assert.ok(sim.spillEvents.length <= sim.cfg.maxSpillEvents);
});

test('shieldEvents and spillEvents rings: 6-arc ripples, crew breaches/kills, exemptions, and save/load validation', () => {
  // 1. 6-arc shield ripples and collapse flag + bounded cap + drain.
  const simS = createScaleBattle({ seed: 701, maxShips: 16, settings: { maxShieldEvents: 4, maxSpillEvents: 4 } });
  const a = addShip(simS, { team: 0, cls: 'cruiser', p: [0, 0, 0], crewKind: 'human', crewCount: 120 });
  const b = addShip(simS, { team: 1, cls: 'cruiser', p: [300, 0, 0], crewKind: 'human', crewCount: 120 });
  // Fire 6 heavy projectiles at target b from team 0 so shield drops & breaks, then hull breaches.
  for (let k = 0; k < 6; k++) {
    simS.pAlive[k] = 1; simS.pTeam[k] = 0; simS.pKind[k] = 0; simS.pOwner[k] = a;
    simS.pX[k] = 200; simS.pY[k] = (k % 3) * 2; simS.pZ[k] = 0;
    simS.pVX[k] = 2000; simS.pVY[k] = 0; simS.pVZ[k] = 0;
    simS.pDmg[k] = 260; simS.pSubPen[k] = 0.2; simS.pRadius[k] = 8; simS.pLife[k] = 1;
  }
  simS.activeProj = 6;
  simS.shield[b * 6 + 1] = 220;
  stepScaleBattle(simS, 0.1);
  const snap = exportRenderSnapshot(simS);
  assert.equal(snap.shieldEventCount, simS.shieldEvents.length);
  assert.equal(snap.spillEventCount, simS.spillEvents.length);
  assert.ok(simS.shieldEvents.length >= 1 && simS.shieldEvents.length <= 4);
  for (const ev of simS.shieldEvents) {
    assert.ok(ev.arc >= 0 && ev.arc <= 5);
    assert.ok(ev.normal.every(Number.isFinite));
    assert.ok(ev.load >= 0 && ev.load <= 1 && ev.energy >= 0);
    assert.equal(typeof ev.broke, 'boolean');
  }
  const drainedS = drainShieldEvents(simS);
  assert.ok(drainedS.length >= 1);
  assert.equal(simS.shieldEvents.length, 0);

  // 2. Crew spill: non-fatal breach and fatal kill spill crew; 1-pilot fighter holds until kill; drone/digital/hero never spill.
  const simC = createScaleBattle({ seed: 702, maxShips: 16 });
  const humCr = addShip(simC, { team: 1, cls: 'cruiser', p: [300, 0, 0], crewKind: 'human', crewCount: 100 });
  const bioCr = addShip(simC, { team: 1, cls: 'cruiser', p: [300, 200, 0], crewKind: 'bio', crewCount: 80 });
  const ftr = addShip(simC, { team: 1, cls: 'fighter', p: [300, 400, 0], crewKind: 'human', crewCount: 1 });
  const drone = addShip(simC, { team: 1, cls: 'cruiser', p: [300, 600, 0], crewKind: 'drone', crewCount: 50 });
  const digi = addShip(simC, { team: 1, cls: 'cruiser', p: [300, 800, 0], crewKind: 'digital', crewCount: 50 });
  const hero = addShip(simC, { team: 1, cls: 'cruiser', p: [300, 1000, 0], crewKind: 'human', crewCount: 100 });
  simC.heroFlag[hero] = 1;
  for (const s of [humCr, bioCr, ftr, drone, digi, hero]) {
    simC.shield.fill(0, s * 6, s * 6 + 6);
    simC.hull[s] = simC.maxHull[s] * 0.6;
  }
  // Fire one breaching shot (non-fatal) at each ship.
  const targets = [humCr, bioCr, ftr, drone, digi, hero];
  targets.forEach((s, k) => {
    simC.pAlive[k] = 1; simC.pTeam[k] = 0; simC.pKind[k] = 0; simC.pOwner[k] = -1;
    simC.pX[k] = 200; simC.pY[k] = simC.py[s]; simC.pZ[k] = 0;
    simC.pVX[k] = 2000; simC.pVY[k] = 0; simC.pVZ[k] = 0;
    simC.pDmg[k] = s === ftr ? 22 : 120; simC.pRadius[k] = 8; simC.pLife[k] = 1;
  });
  simC.activeProj = targets.length;
  stepScaleBattle(simC, 0.1);
  assert.ok(simC.alive[ftr] === 1, `1-pilot fighter breach shot must be non-fatal (hull=${simC.hull[ftr]}/${simC.maxHull[ftr]})`);
  assert.ok(simC.crewCount[humCr] < 100, 'human cruiser breach spills crew');
  assert.ok(simC.crewCount[bioCr] < 80, 'bio cruiser breach spills crew');
  assert.equal(simC.crewCount[ftr], 1, '1-pilot fighter must stay crewed on non-fatal breach');
  assert.equal(simC.crewCount[drone], 50, 'drone must not spill');
  assert.equal(simC.crewCount[digi], 50, 'digital must not spill');
  assert.equal(simC.crewCount[hero], 100, 'hero ship must not macro-spill');
  assert.ok(simC.stats.crewSpilled > 0);
  const breachSpills = simC.spillEvents.slice();
  assert.ok(breachSpills.length === 2);
  for (const ev of breachSpills) {
    assert.equal(ev.fatal, false);
    assert.ok(ev.count >= 1 && ev.suited <= ev.count && ev.alive <= ev.count);
    assert.ok(ev.p.every(Number.isFinite) && ev.v.every(Number.isFinite) && ev.dir.every(Number.isFinite));
  }
  // Save & load round-trip preserves event rings identically.
  const saved = saveScaleBattle(simC);
  const loaded = loadScaleBattle(saved);
  assert.deepEqual(loaded.spillEvents, simC.spillEvents);
  assert.deepEqual(loaded.shieldEvents, simC.shieldEvents);
  // Corrupt event payloads rejected.
  const badShield = JSON.parse(saved);
  badShield.shieldEvents = [{ t: 0, targetIdx: 0, attackerIdx: -1, arc: 6, normal: [1, 0, 0], energy: 10, load: 0.5, broke: false }];
  assert.throws(() => loadScaleBattle(badShield));
  const badSpill = JSON.parse(saved);
  badSpill.spillEvents = [{ t: 0, shipIdx: 0, team: 0, crewKind: 0, count: 2, suited: 3, alive: 1, p: [0, 0, 0], v: [0, 0, 0], dir: [1, 0, 0], radius: 10, fatal: false }];
  assert.throws(() => loadScaleBattle(badSpill));
  // Now drain and confirm fighter spills on fatal kill.
  assert.equal(drainSpillEvents(simC).length, 2);
  assert.equal(simC.spillEvents.length, 0);
  simC.dAlive.fill(0); simC.activeDebris = 0;
  simC.vx[ftr] = 0; simC.vy[ftr] = 0; simC.vz[ftr] = 0;
  simC.shield.fill(0, ftr * 6, ftr * 6 + 6);
  simC.shieldDelay.fill(10, ftr * 6, ftr * 6 + 6);
  simC.hull[ftr] = 10;
  simC.pAlive[0] = 1; simC.pTeam[0] = 0; simC.pKind[0] = 0; simC.pOwner[0] = -1;
  simC.pX[0] = simC.px[ftr] - 50; simC.pY[0] = simC.py[ftr]; simC.pZ[0] = simC.pz[ftr];
  simC.pVX[0] = 1000; simC.pVY[0] = 0; simC.pVZ[0] = 0;
  simC.pDmg[0] = 200; simC.pRadius[0] = 15; simC.pLife[0] = 1;
  simC.activeProj = Math.max(simC.activeProj, 1);
  stepScaleBattle(simC, 0.1);
  assert.equal(simC.alive[ftr], 0);
  assert.equal(simC.crewCount[ftr], 0);
  assert.equal(simC.spillEvents.length, 1);
  assert.equal(simC.spillEvents[0].fatal, true);
});

test('scale-battle: HERO_TIERS, true-scale Sovereign Two-Tier Broadphase, and pure-code VTOL lateral vector snaps', () => {
  // 1. True-scale ship ratios & Sovereign class (id 6).
  assert.equal(CLASS_NAMES[6], 'sovereign');
  assert.ok(SHIP_CLASSES.sovereign.lengthM / SHIP_CLASSES.fighter.lengthM > 150, 'Sovereign must dwarf fighters (>150x length)');
  assert.ok(SHIP_CLASSES.capital.lengthM / SHIP_CLASSES.fighter.lengthM > 80, 'Capital must dwarf fighters (>80x length)');
  assert.ok(SHIP_CLASSES.sovereign.radius > 400, 'Sovereign radius must engage Two-Tier Broadphase');
  assert.equal(SHIP_CLASSES.corvette.hasVtol, true);
  assert.equal(SHIP_CLASSES.destroyer.hasVtol, true);
  assert.equal(SHIP_CLASSES.capital.hasVtol, false);
  assert.equal(SHIP_CLASSES.sovereign.hasVtol, false);

  // 2. HERO_TIERS defaults, overrides, selectHeroTier tier caps, and corrupt tier rejection.
  assert.deepEqual(HERO_TIERS, { laptop: 12, balanced: 16, desktop: 36, ultra: 48 });
  const simTier = createScaleBattle({ seed: 901, hardwareTier: 'ultra', maxShips: 64 });
  assert.equal(simTier.cfg.maxHeroShips, 48);
  const simOverride = createScaleBattle({ seed: 901, hardwareTier: 'ultra', settings: { maxHeroShips: 20 }, maxShips: 64 });
  assert.equal(simOverride.cfg.maxHeroShips, 20);
  for (let k = 0; k < 44; k++) {
    addShip(simTier, { team: k & 1, cls: 'fighter', p: [(k - 22) * 40, (k % 5) * 40, 0] });
  }
  assert.equal(selectHeroTier(simTier, [0, 0, 0], { hardwareTier: 'laptop', heroTierRadius: 1e6 }).length, 12);
  assert.equal(selectHeroTier(simTier, [0, 0, 0], { hardwareTier: 'balanced', heroTierRadius: 1e6 }).length, 16);
  assert.equal(selectHeroTier(simTier, [0, 0, 0], { hardwareTier: 'desktop', heroTierRadius: 1e6 }).length, 36);
  const badTierSave = JSON.parse(saveScaleBattle(simTier));
  badTierSave.cfg.hardwareTier = 'quantum_toaster';
  assert.throws(() => loadScaleBattle(badTierSave), 'unknown hardwareTier must fail loadScaleBattle');

  // 3. Sovereign (radius 980 > gridCellSize 400) placed in Two-Tier Broadphase bigShipIdx & hit off-center by slug, missile, and debris.
  const simSov = createScaleBattle({ seed: 902, maxShips: 16 });
  const sov = addShip(simSov, { id: 'pax-solaris', team: 1, cls: 'sovereign', p: [2000, 0, 0], v: [0, 0, 0], shieldFace: 0 });
  const attacker = addShip(simSov, { team: 0, cls: 'destroyer', p: [0, 700, 0], v: [0, 0, 0] });
  simSov.driveOk[sov] = 0;
  stepScaleBattle(simSov, 0.1);
  assert.ok(simSov.bigShipCount >= 1 && Array.from(simSov.bigShipIdx.subarray(0, simSov.bigShipCount)).includes(sov),
    'Sovereign must be registered in bigShipIdx');

  // Fire projectile at y=700 (> gridCellSize=400 from sovereign center y=0, well inside radius=980).
  const h0 = simSov.hull[sov];
  simSov.pAlive.fill(0);
  simSov.pAlive[0] = 1; simSov.pTeam[0] = 0; simSov.pKind[0] = 0; simSov.pOwner[0] = attacker;
  simSov.pX[0] = 1200; simSov.pY[0] = 700; simSov.pZ[0] = 0;
  simSov.pVX[0] = 4000; simSov.pVY[0] = 0; simSov.pVZ[0] = 0;
  simSov.pDmg[0] = 220; simSov.pRadius[0] = 8; simSov.pLife[0] = 1; simSov.activeProj = 1;
  stepScaleBattle(simSov, 0.1);
  assert.ok(simSov.hull[sov] < h0, 'swept projectile at y=700 must hit Sovereign via Two-Tier Broadphase');

  // Fire missile at y=-700 into Sovereign outer envelope.
  const h1 = simSov.hull[sov];
  simSov.mAlive.fill(0);
  simSov.mAlive[0] = 1; simSov.mTeam[0] = 0; simSov.mPhase[0] = 1; simSov.mOwner[0] = attacker; simSov.mTarget[0] = sov; simSov.mDecoy[0] = -1;
  simSov.mX[0] = 1200; simSov.mY[0] = -700; simSov.mZ[0] = 0;
  simSov.mVX[0] = 4000; simSov.mVY[0] = 0; simSov.mVZ[0] = 0;
  simSov.mDmg[0] = 260; simSov.mBlastR[0] = 30; simSov.mLife[0] = 2; simSov.mFuel[0] = 0; simSov.activeMissiles = 1;
  stepScaleBattle(simSov, 0.1);
  assert.ok(simSov.hull[sov] < h1, 'swept missile at y=-700 must hit Sovereign via Two-Tier Broadphase');

  // Throw tumbling debris chunk at z=700 into Sovereign outer envelope.
  const h2 = simSov.hull[sov];
  simSov.dAlive.fill(0);
  simSov.dAlive[0] = 1; simSov.dOrigin[0] = -1;
  simSov.dX[0] = 1250; simSov.dY[0] = 0; simSov.dZ[0] = 700;
  simSov.dVX[0] = 3500; simSov.dVY[0] = 0; simSov.dVZ[0] = 0;
  simSov.dMass[0] = 400; simSov.dRadius[0] = 25; simSov.dLife[0] = 20; simSov.activeDebris = 1;
  simSov.maxDebrisRadius = Math.max(simSov.maxDebrisRadius, 25);
  stepScaleBattle(simSov, 0.1);
  assert.ok(simSov.hull[sov] < h2, 'tumbling debris at z=700 must hit Sovereign via Two-Tier Broadphase');

  // Sovereign save/load restores bigShipIdx immediately via rebuildShipGrid.
  const reloadedSov = loadScaleBattle(saveScaleBattle(simSov));
  assert.ok(reloadedSov.bigShipCount >= 1 && reloadedSov.clsId[sov] === 6);

  // 4. Pure-code VTOL lateral vector snaps: bow lock, 1.6x bleed, heat/strain/G-load, digital/drone exempt, HUD/snapshot, hero queue, corrupt save.
  const simV = createScaleBattle({ seed: 903, maxShips: 16 });
  const flag = addShip(simV, { team: 0, cls: 'destroyer', isFlagship: true, hasVtol: true, crewKind: 'human', p: [0, 0, 0], v: [0, 0, 0], h: [1, 0, 0], u: [0, 1, 0] });
  const digV = addShip(simV, { team: 0, cls: 'corvette', hasVtol: true, crewKind: 'digital', p: [0, 300, 0], v: [0, 0, 0], h: [1, 0, 0], u: [0, 1, 0] });
  const capNoVtol = addShip(simV, { team: 0, cls: 'capital', p: [-600, 0, 0] });
  const foe = addShip(simV, { team: 1, cls: 'cruiser', p: [2200, 0, 0] });

  assert.equal(triggerShipVtolSnap(simV, capNoVtol, 'port').ok, false, 'non-VTOL capital must reject VTOL snap');
  assert.equal(triggerShipVtolSnap(simV, flag, 'sideways_invalid').ok, false, 'invalid direction must be rejected');

  simV.trackLock[foe * simV.maxShips + flag] = 0.80;
  simV.trackLock[flag * simV.maxShips + foe] = 0.90;
  simV.lockedTarget[0] = foe;
  simV.targetIdx[flag] = foe;
  const bowBefore = [simV.hx[flag], simV.hy[flag], simV.hz[flag]];
  const vRes = issueFlagshipOrder(simV, 0, { type: 'vtol', dir: 'port' });
  assert.equal(vRes.ok, true);
  assert.equal(vRes.bowLocked, true);
  assert.deepEqual([simV.hx[flag], simV.hy[flag], simV.hz[flag]], bowBefore, 'bow heading must stay strictly locked on VTOL snap');
  const dvDotBow = simV.vx[flag] * bowBefore[0] + simV.vy[flag] * bowBefore[1] + simV.vz[flag] * bowBefore[2];
  assert.ok(Math.abs(dvDotBow) < 1e-4, 'port snap impulse must be perpendicular to bow');
  assert.ok(Math.hypot(simV.vx[flag], simV.vy[flag], simV.vz[flag]) > 1, 'port snap must impart lateral velocity');
  const expKeep = 1 - simV.fsCfg.maneuverBleedFrac * simV.fsCfg.vtolSnapBleedMul;
  assert.ok(Math.abs(simV.trackLock[foe * simV.maxShips + flag] - 0.80 * expKeep) < 1e-4, 'enemy lock must bleed at 1.6x rate');
  assert.ok(simV.driveHeat[flag] > 0 && simV.structuralStrain[flag] > 0 && simV.crewGLoad[flag] > 0);
  assert.equal(simV.stats.vtolSnaps, 1);

  // Digital VTOL crew incurs zero crewGLoad.
  const dRes = triggerShipVtolSnap(simV, digV, 'starboard');
  assert.equal(dRes.ok, true);
  assert.equal(simV.crewGLoad[digV], 0, 'digital crew must incur zero lateral G-load');

  // Render snapshot and Flagship HUD expose Firing Solution + SOLUTION FOUND + VTOL telemetry.
  const snap = exportRenderSnapshot(simV);
  assert.ok(snap.ships.radius instanceof Float32Array && snap.ships.hasVtol instanceof Uint8Array);
  assert.equal(snap.ships.hasVtol[flag], 1);
  assert.equal(snap.ships.vtolGimbal[flag], 1);
  const hud = exportFlagshipHud(simV, 0);
  assert.equal(hud.label, 'Firing Solution');
  assert.equal(hud.solutionFound, true);
  assert.equal(hud.statusText, 'SOLUTION FOUND');
  assert.equal(hud.hasVtol, true);
  assert.ok(hud.vtolCooldown > 0);

  // Hero-tier VTOL queuing: no macro mutation while heroFlag === 1; replays on releaseFromDetailSim.
  simV.vtolCooldown[flag] = 0;
  simV.heroFlag[flag] = 1;
  const vxBeforeHero = simV.vx[flag], heatBeforeHero = simV.driveHeat[flag], snapsBeforeHero = simV.stats.vtolSnaps;
  const qv = issueFlagshipOrder(simV, 0, { type: 'vtol', dir: 'brake' });
  assert.equal(qv.ok, true);
  assert.equal(qv.queued, true);
  assert.equal(qv.hero, true);
  assert.equal(simV.vx[flag], vxBeforeHero, 'hero VTOL queue must not mutate macro velocity');
  assert.equal(simV.driveHeat[flag], heatBeforeHero, 'hero VTOL queue must not mutate macro driveHeat');
  assert.equal(simV.stats.vtolSnaps, snapsBeforeHero);
  const pkgV = promoteToDetailSim(simV, flag);
  assert.equal(pkgV.hasVtol, true);
  assert.equal(pkgV.pendingVtol.dir, 'brake');
  const savedV = saveScaleBattle(simV);
  const reloadedV = loadScaleBattle(savedV);
  assert.equal(reloadedV.heroPendingVtol[flag], 3);
  const relV = releaseFromDetailSim(reloadedV, flag, { applyPendingHits: true });
  assert.equal(relV.ok, true);
  assert.equal(relV.vtolTriggered, true);
  assert.ok(reloadedV.vx[flag] < vxBeforeHero, 'replayed brake snap must decelerate along -bow');
  // Consumed by detail sim clears queue cleanly.
  assert.equal(syncFromDetailSim(simV, flag, { vtolConsumed: true, vtolCooldown: 2.5 }).ok, true);
  assert.equal(simV.heroPendingVtol[flag], 0);
  assert.equal(simV.vtolCooldown[flag], 2.5);

  // Corrupt VTOL fields in save payload rejected.
  const corruptByte = (key, idx, val) => {
    const bad = JSON.parse(savedV);
    const buf = new Uint8Array(simV.maxShips);
    buf.set(simV[key]);
    buf[idx] = val;
    bad.arrays[key] = Buffer.from(buf.buffer).toString('base64');
    return bad;
  };
  assert.throws(() => loadScaleBattle(corruptByte('hasVtol', flag, 2)), 'hasVtol > 1 must fail');
  assert.throws(() => loadScaleBattle(corruptByte('heroPendingVtol', flag, 5)), 'heroPendingVtol > 4 must fail');
  const badGimbal = JSON.parse(savedV);
  const gBuf = new Float32Array(simV.maxShips);
  gBuf.set(simV.vtolGimbal);
  gBuf[flag] = 1.5;
  badGimbal.arrays.vtolGimbal = Buffer.from(gBuf.buffer).toString('base64');
  assert.throws(() => loadScaleBattle(badGimbal), 'vtolGimbal > 1 must fail');

  // 5. Consecutive flagship Firing Solution windows regenerate at distinct random bearings (>= 1.1 rad apart) and round-trip cleanly.
  const simW = createScaleBattle({ seed: 904, maxShips: 16 });
  const wf = addShip(simW, { team: 0, cls: 'cruiser', isFlagship: true, p: [0, 0, 0] });
  const wt = addShip(simW, { team: 1, cls: 'cruiser', p: [2400, 0, 0] });
  simW.lockedTarget[0] = wt; simW.targetIdx[wf] = wt;
  const zones = [];
  for (let k = 0; k < 6; k++) {
    const o = openFlagshipSolution(simW, 0);
    assert.equal(o.ok, true);
    assert.ok(Number.isFinite(o.window.zone) && o.window.zone >= 0 && o.window.zone < Math.PI * 2);
    if (zones.length > 0) {
      const prev = zones[zones.length - 1];
      let d = o.window.zone - prev;
      d -= Math.PI * 2 * Math.round(d / (Math.PI * 2));
      assert.ok(Math.abs(d) >= 1.1 - 1e-6, `consecutive flagship gate bearings too close: ${Math.abs(d)}`);
    }
    zones.push(o.window.zone);
    assert.equal(clickFlagshipSolution(simW, 0, o.window.idealT).ok, true);
  }
  const openForSave = openFlagshipSolution(simW, 0);
  assert.equal(openForSave.ok, true);
  assert.equal(openForSave.window.windowAngle, openForSave.window.zone);
  const savedW = saveScaleBattle(simW);
  const reloadedW = loadScaleBattle(savedW);
  assert.deepEqual(reloadedW.windowSeq, simW.windowSeq);
  assert.deepEqual(reloadedW.lastWindowAngle, simW.lastWindowAngle);
  assert.equal(reloadedW.activeWindow[0].zone, openForSave.window.zone);
  assert.equal(reloadedW.activeWindow[0].windowAngle, openForSave.window.windowAngle);
  // Continuation parity after reload: next regenerated gate matches uninterrupted run identically.
  const nextOrigW = openFlagshipSolution(simW, 0);
  const nextReloadW = openFlagshipSolution(reloadedW, 0);
  assert.equal(nextReloadW.window.zone, nextOrigW.window.zone);
  assert.equal(nextReloadW.window.windowSeq, nextOrigW.window.windowSeq);

  // Strict activeWindow / windowSeq / lastWindowAngle corruption rejections (checking specific error messages).
  const badAng = JSON.parse(savedW); badAng.lastWindowAngle = [9.9, null];
  assert.throws(() => loadScaleBattle(badAng), /invalid lastWindowAngle/);
  const badSeq = JSON.parse(savedW); badSeq.windowSeq = [2147483648, 0];
  assert.throws(() => loadScaleBattle(badSeq), /invalid windowSeq/);
  const badWinAngRange = JSON.parse(savedW); badWinAngRange.activeWindow[0].windowAngle = 99;
  assert.throws(() => loadScaleBattle(badWinAngRange), /invalid activeWindow\[0\]/);
  const badWinAngType = JSON.parse(savedW); badWinAngType.activeWindow[0].windowAngle = 'x';
  assert.throws(() => loadScaleBattle(badWinAngType), /invalid activeWindow\[0\]/);
  const badWinAngMismatch = JSON.parse(savedW);
  badWinAngMismatch.activeWindow[0].windowAngle = (badWinAngMismatch.activeWindow[0].zone + 0.5) % (Math.PI * 2);
  assert.throws(() => loadScaleBattle(badWinAngMismatch), /invalid activeWindow\[0\]/);
  const badWinAngMissing = JSON.parse(savedW); delete badWinAngMissing.activeWindow[0].windowAngle;
  assert.throws(() => loadScaleBattle(badWinAngMissing), /invalid activeWindow\[0\]/);
  const badCrossZone = JSON.parse(savedW);
  badCrossZone.lastWindowAngle[0] = (badCrossZone.activeWindow[0].zone + 1.2) % (Math.PI * 2);
  assert.throws(() => loadScaleBattle(badCrossZone), /disagrees with lastWindowAngle/);
  const badCrossSeq = JSON.parse(savedW); badCrossSeq.windowSeq[0] = badCrossSeq.activeWindow[0].windowSeq + 1;
  assert.throws(() => loadScaleBattle(badCrossSeq), /disagrees with windowSeq/);

  // Legacy active window without zone/windowAngle/windowSeq/lastWindowAngle migrates cleanly and separates next gate >= 1.1 rad.
  const legacyW = JSON.parse(savedW);
  delete legacyW.windowSeq;
  delete legacyW.lastWindowAngle;
  delete legacyW.activeWindow[0].zone;
  delete legacyW.activeWindow[0].windowAngle;
  delete legacyW.activeWindow[0].windowSeq;
  const loadedLegacy = loadScaleBattle(legacyW);
  assert.equal(loadedLegacy.activeWindow[0].zone, 0);
  assert.equal(loadedLegacy.activeWindow[0].windowAngle, 0);
  assert.equal(loadedLegacy.lastWindowAngle[0], 0);
  const nextLegacy = openFlagshipSolution(loadedLegacy, 0);
  let legDiff = nextLegacy.window.zone - 0;
  legDiff -= Math.PI * 2 * Math.round(legDiff / (Math.PI * 2));
  assert.ok(Math.abs(legDiff) >= 1.1 - 1e-6, `legacy next gate must separate >= 1.1 rad from 0 (got ${Math.abs(legDiff)})`);
});


