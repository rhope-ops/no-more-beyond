// Tests for bg-theater.js (Tier-3 procgen dynamic background battle theater).
// Run: node --expose-gc --test previews/westerlund/bg-theater.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASS_NAMES,
  FACTION_STYLES,
  THEATER_SCALES,
  STREAK_KIND,
  DEFAULTS,
  createBackgroundTheater,
  extractMacroSignal,
  stepBackgroundTheater,
  drainReinforcements,
  absorbRetreat,
  exportTheaterSnapshot,
  saveBackgroundTheater,
  loadBackgroundTheater,
  listAdvanceTargets,
  recenterTheater,
  demotePocketToTheater,
  promoteSectorToMacro,
  beginSectorTransit,
  stepSectorTransit,
} from './bg-theater.js';
import { createScaleBattle, addShip, stepScaleBattle } from './scale-battle.js';

test('bg-theater: procgen shell geometry, zero intrusion inside innerRadius, and faction combat signatures', () => {
  const thGfd = createBackgroundTheater({
    seed: 101, scale: 'fleet', team0Faction: 'gfd', team1Faction: 'xft',
    innerRadius: 20000, outerRadius: 160000, anchorPos: [500, -200, 100],
  });
  assert.equal(thGfd.sectors.length, THEATER_SCALES.fleet);
  assert.ok(FACTION_STYLES.gfd.lanceShare > 0.5);
  assert.ok(FACTION_STYLES.xft.foldShare > 0.5);
  assert.ok(FACTION_STYLES.cng.agility > FACTION_STYLES.exu.agility);

  for (const sec of thGfd.sectors) {
    const d = Math.hypot(sec.p[0] - 500, sec.p[1] + 200, sec.p[2] - 100);
    assert.ok(d >= 20000 + 1000, `sector ${sec.id} intruded inside innerRadius (${d})`);
    assert.ok(d <= 160000, `sector ${sec.id} exceeded outerRadius (${d})`);
    assert.ok(sec.p.every(Number.isFinite) && sec.v.every(Number.isFinite));
  }

  for (let i = 0; i < 200; i++) stepBackgroundTheater(thGfd, 0.2);
  const snap = exportTheaterSnapshot(thGfd);
  assert.ok(snap.summary.stats.lancesFired > 0, 'GFD must fire distant lances');
  assert.ok(snap.summary.stats.foldsFired > 0, 'XFT must emit distant fold streaks');
  assert.ok(snap.streaks.alive instanceof Uint8Array);
  assert.ok(snap.flashes.temp instanceof Float32Array);
  assert.ok(snap.hulks.heat instanceof Float32Array);
});

test('bg-theater: 600-step dynamic battle arc drives kills, drifting hulks, reactor blooms, and sector clearances', () => {
  const th = createBackgroundTheater({ seed: 202, scale: 'siege', team0Faction: 'cng', team1Faction: 'exu' });
  const statesSeen = new Set(th.sectors.map((s) => s.state));
  for (let i = 0; i < 600; i++) {
    stepBackgroundTheater(th, 0.25);
    if (i % 50 === 0) for (const s of th.sectors) statesSeen.add(s.state);
  }
  const snap = exportTheaterSnapshot(th);
  assert.ok(statesSeen.has('engaged'), 'sectors must engage');
  assert.ok(snap.summary.stats.streaksSpawned > 100);
  assert.ok(snap.summary.stats.flashesSpawned > 50);
  assert.ok(snap.summary.stats.kills > 0, 'battles must produce kills');
  assert.ok(snap.summary.stats.hulksSpawned > 0, 'kills must leave drifting hulks');
  assert.ok(snap.summary.stats.reactorBlooms > 0, 'capital kills must emit reactor blooms');
  assert.ok(snap.summary.activeCraft <= th.maxCraft);
  assert.ok(snap.summary.activeStreaks <= th.maxStreaks);
  assert.ok(snap.summary.activeFlashes <= th.maxFlashes);
  assert.ok(snap.summary.activeHulks <= th.maxHulks);
});

test('bg-theater: extractMacroSignal couples scale-battle tide and flagship death morale shock deterministically', () => {
  const sim = createScaleBattle({ seed: 303, maxShips: 32 });
  const f0 = addShip(sim, { team: 0, cls: 'flagship', isFlagship: true, p: [0, 0, 0] });
  addShip(sim, { team: 0, cls: 'cruiser', p: [300, 0, 0] });
  addShip(sim, { team: 1, cls: 'flagship', isFlagship: true, p: [1200, 0, 0] });
  addShip(sim, { team: 1, cls: 'cruiser', p: [1400, 0, 0] });
  addShip(sim, { team: 1, cls: 'destroyer', p: [1500, 100, 0] });
  addShip(sim, { team: 1, cls: 'corvette', p: [1500, -100, 0] });

  const th = createBackgroundTheater({ seed: 304, scale: 'skirmish', team0Faction: 'exu', team1Faction: 'mma' });
  const sig0 = extractMacroSignal(sim);
  assert.deepEqual(sig0.flagshipAlive, [true, true]);
  for (let i = 0; i < 20; i++) {
    stepScaleBattle(sim, 0.1);
    stepBackgroundTheater(th, 0.1, extractMacroSignal(sim));
  }
  assert.ok(th.tide < 0, `expected negative tide when team 1 outnumbers team 0 (got ${th.tide})`);

  const moraleBefore = th.sectors.map((s) => s.morale[0]);
  sim.alive[f0] = 0;
  sim.teamAlive[0] = Math.max(0, sim.teamAlive[0] - 1);
  stepBackgroundTheater(th, 0.1, extractMacroSignal(sim));
  assert.equal(th.stats.flagshipShocks, 1);
  for (let i = 0; i < th.sectors.length; i++) {
    if (th.sectors[i].state !== 'wreck-field') {
      assert.ok(th.sectors[i].morale[0] < moraleBefore[i], 'flagship death must drop team 0 background morale');
    }
  }
  // No repeated shock on subsequent ticks.
  stepBackgroundTheater(th, 0.1, extractMacroSignal(sim));
  assert.equal(th.stats.flagshipShocks, 1);
});

test('bg-theater: drainReinforcements spawns inward-facing wings on innerRadius and absorbRetreat validates input', () => {
  const th = createBackgroundTheater({
    seed: 404, scale: 'skirmish', team0Faction: 'nmb', team1Faction: 'exu',
    innerRadius: 18000, outerRadius: 120000, anchorPos: [0, 0, 0],
  });
  // Push sector 0 cleanly to cleared0.
  const sec0 = th.sectors[0];
  sec0.state = 'engaged';
  sec0.strength = [10, 0];
  sec0.capitals = [1, 0];
  stepBackgroundTheater(th, 0.1);
  assert.equal(sec0.state, 'cleared0');

  const wings = drainReinforcements(th);
  assert.equal(wings.length, 1);
  assert.equal(drainReinforcements(th).length, 0);
  const w = wings[0];
  assert.equal(w.team, 0);
  assert.equal(w.faction, 'nmb');
  const spawnDist = Math.hypot(...w.spawnPos);
  assert.ok(Math.abs(spawnDist - 18000) < 1e-2, `spawnPos must lie on innerRadius (${spawnDist})`);
  // Heading points inward toward anchorPos.
  const dot = w.spawnPos[0] * w.heading[0] + w.spawnPos[1] * w.heading[1] + w.spawnPos[2] * w.heading[2];
  assert.ok(dot < 0, 'reinforcement heading must point inward');
  assert.ok(w.ships.length >= 1 && w.etaSec >= 8);

  // absorbRetreat accepts valid fleeing ship and rejects bad inputs.
  assert.equal(absorbRetreat(th, null).ok, false);
  assert.equal(absorbRetreat(th, { team: 2, cls: 'cruiser', hullFrac: 0.5, p: [20000, 0, 0], v: [100, 0, 0] }).ok, false);
  assert.equal(absorbRetreat(th, { team: 0, cls: 'cruiser', hullFrac: 0, p: [20000, 0, 0], v: [100, 0, 0] }).ok, false);
  assert.equal(absorbRetreat(th, { team: 0, cls: 'cruiser', hullFrac: 0.4, p: [NaN, 0, 0], v: [0, 0, 0] }).ok, false);

  const absRes = absorbRetreat(th, { team: 0, cls: 'cruiser', hullFrac: 0.42, p: [26000, 0, 0], v: [120, 0, 0] });
  assert.equal(absRes.ok, true);
  assert.equal(th.stats.retreatsAbsorbed, 1);
});

test('bg-theater: exact seed determinism, save/load parity, and corrupt payload rejection', () => {
  const a = createBackgroundTheater({ seed: 505, scale: 'fleet', team0Faction: 'gfd', team1Faction: 'asi' });
  const b = createBackgroundTheater({ seed: 505, scale: 'fleet', team0Faction: 'gfd', team1Faction: 'asi' });
  for (let i = 0; i < 60; i++) {
    stepBackgroundTheater(a, 0.15);
    stepBackgroundTheater(b, 0.15);
  }
  assert.equal(saveBackgroundTheater(a), saveBackgroundTheater(b));

  const saved = saveBackgroundTheater(a);
  const loaded = loadBackgroundTheater(saved);
  for (let i = 0; i < 60; i++) {
    stepBackgroundTheater(a, 0.15);
    stepBackgroundTheater(loaded, 0.15);
  }
  assert.equal(saveBackgroundTheater(a), saveBackgroundTheater(loaded));

  // Corrupt payload checks.
  assert.throws(() => loadBackgroundTheater('not-json'));
  const badVer = JSON.parse(saved); badVer.v = 2;
  assert.throws(() => loadBackgroundTheater(badVer));
  const badTide = JSON.parse(saved); badTide.tide = 1.5;
  assert.throws(() => loadBackgroundTheater(badTide));
  const badSec = JSON.parse(saved); badSec.sectors[0].state = 'invalid';
  assert.throws(() => loadBackgroundTheater(badSec));
  const badCfg = JSON.parse(saved); badCfg.cfg.outerRadius = badCfg.cfg.innerRadius;
  assert.throws(() => loadBackgroundTheater(badCfg));
  const badCfgMax = JSON.parse(saved); badCfgMax.cfg.maxCraft = badCfgMax.maxCraft + 1;
  assert.throws(() => loadBackgroundTheater(badCfgMax));
  const badStats = JSON.parse(saved); badStats.stats.kills = -1;
  assert.throws(() => loadBackgroundTheater(badStats));
  const badArr = JSON.parse(saved); badArr.arrays.cX = 'AAAA';
  assert.throws(() => loadBackgroundTheater(badArr));
  const badReinf = JSON.parse(saved);
  badReinf.reinforcements = [{ team: 0, faction: 'gfd', sourceSectorId: badReinf.sectors.length, spawnPos: [18000, 0, 0], heading: [-1, 0, 0], etaSec: 10, ships: [{ cls: 'corvette', hullFrac: 0.8 }] }];
  assert.throws(() => loadBackgroundTheater(badReinf));
  assert.equal(DEFAULTS.innerRadius, 18000);
});

test('bg-theater: 48-sector armada 1,800-step CPU benchmark and heap stability (no FPS claim)', () => {
  const th = createBackgroundTheater({ seed: 2026, scale: 'armada', team0Faction: 'gfd', team1Faction: 'xft' });
  for (let i = 0; i < 20; i++) stepBackgroundTheater(th, 0.1);
  if (globalThis.gc) globalThis.gc();
  const memStart = process.memoryUsage().heapUsed;
  const times = [];
  const STEPS = 1800;
  for (let i = 0; i < STEPS; i++) {
    const t0 = performance.now();
    stepBackgroundTheater(th, 0.1);
    times.push(performance.now() - t0);
  }
  if (globalThis.gc) globalThis.gc();
  const memEnd = process.memoryUsage().heapUsed;
  times.sort((a, b) => a - b);
  const med = times[Math.floor(times.length * 0.5)];
  const p99 = times[Math.floor(times.length * 0.99)];
  const worst = times[times.length - 1];
  const heapDeltaMB = (memEnd - memStart) / (1048576);
  console.log(`# bg-theater armada (48 sectors) x ${STEPS} steps: med=${med.toFixed(3)}ms p99=${p99.toFixed(3)}ms worst=${worst.toFixed(3)}ms heapDelta=${heapDeltaMB.toFixed(2)}MB stats=${JSON.stringify(th.stats)}`);
  assert.ok(med < 3.0, `median step too slow: ${med.toFixed(3)}ms`);
  assert.ok(heapDeltaMB < 10.0, `unexpected heap growth: ${heapDeltaMB.toFixed(2)}MB`);
  assert.ok(STREAK_KIND.fold === 5);
});

test('bg-theater: listAdvanceTargets urgency ranking and nav-path + nav-time sector transit burn', () => {
  const th = createBackgroundTheater({
    seed: 707, scale: 'fleet', team0Faction: 'exu', team1Faction: 'gfd',
    innerRadius: 18000, outerRadius: 90000, anchorPos: [0, 0, 0],
  });
  // Force one sector into breaking0 so it ranks first.
  const urgentSec = th.sectors.find((s) => s.state !== 'wreck-field');
  urgentSec.state = 'breaking0';
  urgentSec.morale[0] = 0.1;
  urgentSec.strength = [4, 9];

  const targets = listAdvanceTargets(th);
  assert.ok(targets.length > 0);
  assert.equal(targets[0].sectorId, urgentSec.id, 'breaking0 allied flank must rank highest');
  assert.ok(targets[0].bearing.every(Number.isFinite));

  const startSecPos = [...urgentSec.p];
  const sim = createScaleBattle({ seed: 708, maxShips: 16 });
  addShip(sim, { id: 'flag-0', team: 0, cls: 'flagship', isFlagship: true, p: [0, 0, 0], v: [20, 0, 0], h: [1, 0, 0] });

  const transit = beginSectorTransit(th, sim, urgentSec.id, { cruiseScale: 40, arrivalRange: 3500 });
  assert.equal(transit.ok, true, transit.reason || 'transit must plan cleanly');
  assert.ok(transit.duration > 0);

  const thTimeStart = th.t;
  let maxScale = 0;
  let endScale = 0;
  let steps = 0;
  let res = null;
  let prevReplan = 0;
  while (steps < 4000) {
    res = stepSectorTransit(th, transit, 0.05);
    assert.equal(res.ok, true);
    assert.ok(res.pose.p.every(Number.isFinite) && res.pose.v.every(Number.isFinite) && res.pose.a.every(Number.isFinite));
    if (res.replanCount > prevReplan) {
      const post = transit.path.at(transit.t);
      const dp = Math.hypot(post.p[0] - res.pose.p[0], post.p[1] - res.pose.p[1], post.p[2] - res.pose.p[2]);
      const dv = Math.hypot(post.v[0] - res.pose.v[0], post.v[1] - res.pose.v[1], post.v[2] - res.pose.v[2]);
      const dn = Math.hypot(post.n[0] - res.pose.n[0], post.n[1] - res.pose.n[1], post.n[2] - res.pose.n[2]);
      assert.ok(dp < 1e-3, `replan position jump too large: ${dp}`);
      assert.ok(dv < 1e-3, `replan velocity jump too large: ${dv}`);
      assert.ok(dn < 1e-3, `replan heading jump too large: ${dn}`);
      prevReplan = res.replanCount;
    }
    if (res.scale > maxScale) maxScale = res.scale;
    endScale = res.scale;
    steps++;
    if (res.arrived) break;
  }
  const driftedDist = Math.hypot(
    urgentSec.p[0] - startSecPos[0],
    urgentSec.p[1] - startSecPos[1],
    urgentSec.p[2] - startSecPos[2],
  );
  assert.equal(res.arrived, true, `transit must arrive within step budget (t=${transit.t}/${transit.endT})`);
  assert.ok(th.t > thTimeStart, 'background theater must advance in lockstep during transit burn');
  assert.ok(maxScale > 5, `time dilation should speed up in open cruise (maxScale=${maxScale})`);
  assert.ok(endScale < maxScale, `time dilation should slow down on approach (${endScale} < ${maxScale})`);
  assert.ok(driftedDist > 1200, `expected breaking0 sector to drift during transit (drifted ${driftedDist.toFixed(1)}m)`);
  assert.ok(transit.replanCount >= 1, `expected smooth replan on drifting sector (got ${transit.replanCount})`);
  assert.ok(Math.abs(res.distRemaining - 3500) < 1000, `live standoff should converge near 3500m (got ${res.distRemaining})`);
});

test('bg-theater: full pocket-to-pocket handoff (demotePocketToTheater -> promoteSectorToMacro + recenterTheater)', () => {
  const th = createBackgroundTheater({
    seed: 808, scale: 'fleet', team0Faction: 'exu', team1Faction: 'nmb',
    innerRadius: 18000, outerRadius: 120000, anchorPos: [0, 0, 0],
  });
  // Build a cleared pocket with a flagship, escort, and heavy debris chunks.
  const oldSim = createScaleBattle({ seed: 809, maxShips: 16 });
  const f0 = addShip(oldSim, { id: 'player-flag', team: 0, cls: 'flagship', isFlagship: true, p: [0, 0, 0] });
  addShip(oldSim, { id: 'escort-1', team: 0, cls: 'cruiser', p: [200, 0, 0] });
  oldSim.hull[f0] = 2400;
  oldSim.ammo[f0] = 420;
  oldSim.missiles[f0] = 31;
  oldSim.structuralStrain[f0] = 0.45;
  oldSim.dAlive[0] = 1; oldSim.dX[0] = 100; oldSim.dY[0] = 0; oldSim.dZ[0] = 0;
  oldSim.dMass[0] = 500; oldSim.dRadius[0] = 32; oldSim.dHeat[0] = 0.8; oldSim.dLife[0] = 40;
  oldSim.activeDebris = 1;

  const initHulks = th.activeHulks;
  const demoted = demotePocketToTheater(th, oldSim, { playerTeam: 0 });
  assert.equal(demoted.ok, true);
  assert.equal(demoted.kind, 'wreck-field');
  assert.equal(demoted.hulksCreated, 1);
  assert.equal(th.activeHulks, initHulks + 1);
  assert.equal(demoted.survivingPlayerShips.length, 2);

  // Pick a live engaged background sector and seed a hulk right at its center in a free slot.
  const tgt = th.sectors.find((s) => s.id !== demoted.sectorId && s.state === 'engaged' && s.strength[1] > 0);
  assert.ok(tgt, 'expected engaged background sector');
  const expectedShift = [...tgt.p];
  let hIdx = -1;
  for (let i = 0; i < th.maxHulks; i++) {
    if (!th.hAlive[i]) { hIdx = i; break; }
  }
  assert.ok(hIdx >= 0, 'expected free hulk slot');
  th.hAlive[hIdx] = 1; th.hTeam[hIdx] = 1; th.hCls[hIdx] = 4;
  th.hX[hIdx] = tgt.p[0]; th.hY[hIdx] = tgt.p[1]; th.hZ[hIdx] = tgt.p[2];
  th.hVX[hIdx] = 0; th.hVY[hIdx] = 0; th.hVZ[hIdx] = 0; th.hRadius[hIdx] = 60; th.hHeat[hIdx] = 0.7;
  th.activeHulks++;
  const hulksBefore = th.activeHulks;

  const promo = promoteSectorToMacro(th, tgt.id, demoted.survivingPlayerShips);
  assert.equal(promo.ok, true);
  assert.equal(promo.spawned.carrying, 2);
  assert.ok(promo.spawned.foes >= 1);
  assert.ok(promo.spawned.hulksTransferred >= 1);
  assert.equal(th.activeHulks, hulksBefore - promo.spawned.hulksTransferred);
  assert.equal(promo.macroSim.activeDebris, promo.spawned.hulksTransferred);
  // Theater re-centered around [0, 0, 0] and cleared pocket sits behind at [-shift].
  assert.ok(Math.hypot(...th.anchorPos) < 1e-3);
  assert.ok(Math.hypot(
    th.sectors[demoted.sectorId].p[0] + expectedShift[0],
    th.sectors[demoted.sectorId].p[1] + expectedShift[1],
    th.sectors[demoted.sectorId].p[2] + expectedShift[2],
  ) < 1e-2);
  // Promoted sector drained in Tier 3 to prevent double-simulation.
  assert.equal(th.sectors[tgt.id].state, 'wreck-field');
  assert.deepEqual(th.sectors[tgt.id].strength, [0, 0]);
  // Player flagship state preserved faithfully inside the new macroSim.
  const newSim = promo.macroSim;
  const nf0 = newSim.shipIds.indexOf('player-flag');
  assert.ok(nf0 >= 0);
  assert.equal(newSim.hull[nf0], 2400);
  assert.equal(newSim.ammo[nf0], 420);
  assert.equal(newSim.missiles[nf0], 31);
  assert.ok(Math.abs(newSim.structuralStrain[nf0] - 0.45) < 1e-5);
  // Step new macro battle cleanly.
  for (let i = 0; i < 30; i++) stepScaleBattle(newSim, 0.1);
  for (let i = 0; i < newSim.shipCount; i++) {
    assert.ok(Number.isFinite(newSim.px[i]) && Number.isFinite(newSim.hull[i]));
  }
  // Positive recenterTheater check: anchorPos, sector, and live hulk shift by exact -shift.
  const shiftVec = [150, -250, 400];
  const prevAnchor = [...th.anchorPos];
  const prevSec = [...th.sectors[0].p];
  const liveHulk = th.hAlive.findIndex((a) => a === 1);
  assert.ok(liveHulk >= 0, 'expected a live hulk for recenterTheater shift check');
  const prevHulk = [th.hX[liveHulk], th.hY[liveHulk], th.hZ[liveHulk]];
  assert.equal(recenterTheater(th, shiftVec).ok, true);
  assert.ok(Math.hypot(
    th.anchorPos[0] - (prevAnchor[0] - shiftVec[0]),
    th.anchorPos[1] - (prevAnchor[1] - shiftVec[1]),
    th.anchorPos[2] - (prevAnchor[2] - shiftVec[2]),
  ) < 1e-3);
  assert.ok(Math.hypot(
    th.sectors[0].p[0] - (prevSec[0] - shiftVec[0]),
    th.sectors[0].p[1] - (prevSec[1] - shiftVec[1]),
    th.sectors[0].p[2] - (prevSec[2] - shiftVec[2]),
  ) < 1e-2);
  assert.ok(Math.hypot(
    th.hX[liveHulk] - (prevHulk[0] - shiftVec[0]),
    th.hY[liveHulk] - (prevHulk[1] - shiftVec[1]),
    th.hZ[liveHulk] - (prevHulk[2] - shiftVec[2]),
  ) < 1e-1);
  assert.equal(recenterTheater(th, [NaN, 0, 0]).ok, false);
});

test('bg-theater: sovereign class (id 6) and VTOL preservation across retreat, demote, promote, and save/load', () => {
  assert.equal(CLASS_NAMES[6], 'sovereign');
  const th = createBackgroundTheater({
    seed: 910, scale: 'fleet', team0Faction: 'gfd', team1Faction: 'exu',
    innerRadius: 18000, outerRadius: 120000, anchorPos: [0, 0, 0],
  });

  // absorbRetreat accepts sovereign by name and by numeric class id 6.
  const rName = absorbRetreat(th, { team: 0, cls: 'sovereign', hullFrac: 0.72, p: [24000, 0, 0], v: [60, 0, 0] });
  const rId = absorbRetreat(th, { team: 1, cls: 6, hullFrac: 0.65, p: [-24000, 0, 0], v: [-50, 0, 0] });
  assert.equal(rName.ok, true);
  assert.equal(rId.ok, true);
  assert.equal(absorbRetreat(th, { team: 0, cls: 7, hullFrac: 0.5, p: [20000, 0, 0], v: [0, 0, 0] }).ok, false);

  // Build pocket with a Sovereign flagship, a VTOL corvette, and a non-VTOL destroyer, then demote & promote.
  const pocket = createScaleBattle({ seed: 911, maxShips: 16 });
  addShip(pocket, { id: 'pax-flag', team: 0, cls: 'sovereign', isFlagship: true, p: [0, 0, 0] });
  addShip(pocket, { id: 'jackal-vtol', team: 0, cls: 'corvette', hasVtol: true, p: [1800, 0, 0] });
  addShip(pocket, { id: 'plain-dd', team: 0, cls: 'destroyer', hasVtol: false, p: [-1800, 0, 0] });

  const dem = demotePocketToTheater(th, pocket, { playerTeam: 0 });
  assert.equal(dem.ok, true);
  assert.equal(dem.survivingPlayerShips.length, 3);
  const tgt = th.sectors.find((s) => s.id !== dem.sectorId && s.state === 'engaged' && s.strength[1] > 0);
  assert.ok(tgt, 'expected engaged sector to promote');

  const promo = promoteSectorToMacro(th, tgt.id, dem.survivingPlayerShips);
  assert.equal(promo.ok, true);
  const sim = promo.macroSim;
  const iSov = sim.shipIds.indexOf('pax-flag');
  const iVtol = sim.shipIds.indexOf('jackal-vtol');
  const iPlain = sim.shipIds.indexOf('plain-dd');
  assert.ok(iSov >= 0 && iVtol >= 0 && iPlain >= 0);
  assert.equal(sim.clsId[iSov], 6, 'Sovereign class id must survive demote->promote');
  assert.equal(sim.hasVtol[iSov], 0);
  assert.equal(sim.hasVtol[iVtol], 1, 'VTOL retrofit must survive demote->promote');
  assert.equal(sim.hasVtol[iPlain], 0, 'explicit hasVtol:false must survive demote->promote');

  // Verify carried Sovereign + escorts spawned without overlapping hull spheres.
  const carried = [iSov, iVtol, iPlain];
  for (let a = 0; a < carried.length; a++) {
    for (let b = a + 1; b < carried.length; b++) {
      const ia = carried[a], ib = carried[b];
      const d = Math.hypot(sim.px[ia] - sim.px[ib], sim.py[ia] - sim.py[ib], sim.pz[ia] - sim.pz[ib]);
      assert.ok(d > sim.radius[ia] + sim.radius[ib], `carried ships ${ia}/${ib} overlapped (d=${d.toFixed(1)}, rSum=${sim.radius[ia] + sim.radius[ib]})`);
    }
  }

  for (let k = 0; k < 20; k++) stepScaleBattle(sim, 0.1);
  assert.ok(sim.bigShipCount >= 1, 'promoted Sovereign must populate bigShipIdx');

  // Save/load round-trip after sovereign retreat + demote + promote.
  const saved = saveBackgroundTheater(th);
  const loaded = loadBackgroundTheater(saved);
  assert.equal(saveBackgroundTheater(loaded), saved);
});


