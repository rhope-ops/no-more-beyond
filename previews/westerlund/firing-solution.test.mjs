// Tests for firing-solution.js (Option 1 REC):
// Track Lock mapped to gate.js read (0..3), physics-based tracking difficulty,
// real intercept residuals & receding unreachable targets, subsystem precision bonus,
// call-rate-independent maneuver energy (60/10/1 Hz sustained turn equivalence),
// diminishing tactic-toggle bleed & grace, resolved target lists & side-scoped screening,
// deterministic Cradle / Emergency Evasive, and 1,000-seed determinism + strict loadState.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS,
  trackingDifficulty,
  createTracker,
  stepTracking,
  getTrackLock,
  getGateRead,
  maxIncomingTrack,
  trackArcMetrics,
  projectTarget,
  openFiringSolution,
  evaluateSolution,
  canEmergencyEvade,
  triggerEmergencyEvade,
  applyCare,
  saveState,
  loadState,
} from './firing-solution.js';

function assertFinite(v, path = 'root') {
  if (typeof v === 'number') {
    assert.ok(Number.isFinite(v), `${path} is non-finite: ${v}`);
    return;
  }
  if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) assertFinite(x, `${path}.${k}`);
  }
}

test('firing-solution: gate.js read mapping, real intercept residuals, receding unreachable, and subsystem precision', () => {
  const shooter = { p: [0, 0, 0], v: [0, 500, 0] };
  const target = { p: [8000, 1000, 0], v: [200, -100, 50], a: [10, -25, 12], radius: 40 };
  const low = projectTarget(shooter, target, 4000, 0.0);
  const high = projectTarget(shooter, target, 4000, 1.0);
  assert.ok(high.reachable && low.reachable);
  assert.ok(high.leadError < low.leadError);
  assert.equal(high.leadError, 0);
  assert.ok(high.precisionFactor > low.precisionFactor);
  assert.equal(high.projectedPath.length, DEFAULTS.leadPathSamples + 1);

  // Receding target outrunning the projectile MUST be flagged unreachable even below the time clamp.
  const receding = projectTarget(
    { p: [0, 0, 0], v: [0, 0, 0] },
    { p: [4000, 0, 0], v: [4500, 0, 0], a: [0, 0, 0] },
    4000,
    1.0,
  );
  assert.equal(receding.reachable, false, `receding target must be unreachable (res=${receding.interceptResidual})`);
  assert.equal(receding.precisionFactor, 0);

  // Distant static target hitting time clamp is also unreachable.
  const far = projectTarget({ p: [0, 0, 0] }, { p: [400000, 0, 0], v: [0, 0, 0], a: [0, 0, 0] }, 4000, 1.0);
  assert.equal(far.reachable, false);
  assert.equal(far.precisionFactor, 0);

  const worldFrame = projectTarget(shooter, target, 4000, 1.0, DEFAULTS, { inheritVelocity: false });
  assert.ok(Math.hypot(
    high.aimPoint[0] - worldFrame.aimPoint[0],
    high.aimPoint[1] - worldFrame.aimPoint[1],
    high.aimPoint[2] - worldFrame.aimPoint[2],
  ) > 500);

  const st = createTracker([
    { id: 'me', side: 0, cls: 2, tonnes: 28000, p: [0, 0, 0], captainSkill: 3 },
    { id: 'foe', side: 1, cls: 3, tonnes: 120000, p: [8000, 0, 0], v: [80, 20, 0], a: [2, -4, 0], captainSkill: 1 },
    { id: 'ally', side: 0, cls: 1, tonnes: 3500, p: [100, 0, 0] },
    { id: 'fast', side: 1, cls: 0, tonnes: 180, p: [4000, 0, 0], v: [4500, 0, 0] },
  ], { seed: 7 });
  for (let i = 0; i < 15; i++) stepTracking(st, 1, {});
  const lock = getTrackLock(st, 'me', 'foe');
  const gr = getGateRead(st, 'me', 'foe');
  assert.ok(lock > 0.4);
  assert.equal(gr.readLevel, lock * 3);
  assert.ok(gr.gateRead >= 1 && gr.gateRead <= 3);

  const arcs = trackArcMetrics(lock, 0.8, true);
  assert.ok(arcs.arcRadius < DEFAULTS.readArcOuterRadius);
  assert.ok(arcs.arcRadius >= DEFAULTS.readArcInnerRadius);
  assert.equal(arcs.threatGateRead, Math.round(0.8 * 3));

  assert.equal(openFiringSolution(st, 'me', 'me').ok, false);
  assert.equal(openFiringSolution(st, 'me', 'ally').ok, false);

  const wA = openFiringSolution(st, 'me', 'foe', [
    null,
    { id: 'beam1', harm: 1, speed: 200000 },
    { id: 'rail1', harm: 2, speed: 8000 },
    { id: 'marker', harm: 0, speed: 50000 },
  ]);
  const wB = openFiringSolution(st, 'me', 'foe', [
    { id: 'rail1', harm: 2, speed: 8000 },
    { id: 'beam1', harm: 1, speed: 200000 },
    { id: 'marker', harm: 0, speed: 50000 },
  ]);
  assert.ok(wA.ok && wB.ok);
  assert.equal(wA.n, 3);
  assert.equal(wA.weapons[2].harm, 0);
  assert.equal(wA.lead.tFlight, wB.lead.tFlight);
  assert.ok(wA.weaponLeads[0].tFlight < wA.weaponLeads[1].tFlight);

  st.trackLock.me.fast = 0.9;
  const wFast = openFiringSolution(st, 'me', 'fast', [{ id: 'g', harm: 1, speed: 4000 }]);
  const eFast = evaluateSolution(wFast, wFast.idealT);
  assert.equal(eFast.reachable, false);
  assert.equal(eFast.hitBonus, 0);
  assert.equal(eFast.subsystemPrecisionBonus, 0);

  const stPrec = createTracker([
    { id: 'me', side: 0, cls: 1, tonnes: 3500, p: [0, 0, 0], captainSkill: 2 },
    { id: 'calm', side: 1, cls: 2, tonnes: 20000, p: [4000, 0, 0], v: [0, 0, 0], a: [0, 0, 0] },
    { id: 'acc', side: 1, cls: 2, tonnes: 20000, p: [28000, 0, 0], v: [0, 0, 0], a: [0, 35, 0] },
  ], { seed: 9 });
  stPrec.trackLock.me.calm = 0.6;
  stPrec.trackLock.me.acc = 0.6;
  const eCalm = evaluateSolution(openFiringSolution(stPrec, 'me', 'calm', [{ id: 'g', harm: 1, speed: 4000 }]), 1.3);
  const wCalm = openFiringSolution(stPrec, 'me', 'calm', [{ id: 'g', harm: 1, speed: 4000 }]);
  const wAcc = openFiringSolution(stPrec, 'me', 'acc', [{ id: 'g', harm: 1, speed: 4000 }]);
  const rCalm = evaluateSolution(wCalm, wCalm.idealT);
  const rAcc = evaluateSolution(wAcc, wAcc.idealT);
  assert.ok(eCalm.ok && rCalm.perfect && rAcc.perfect);
  assert.equal('armorPenBonus' in rCalm, false);
  assert.ok(rCalm.subsystemPrecisionBonus > rAcc.subsystemPrecisionBonus * 1.5);

  assert.equal(evaluateSolution(wA, -0.5).share, 0);
  assert.equal(evaluateSolution(wA, wA.end + 1.0).share, 0);

  // Invalid settings ignored safely in createTracker.
  const stSafe = createTracker([{ id: 'a', side: 0 }, { id: 'b', side: 1 }], { settings: { windowPassSec: 0, trackBaseRate: NaN } });
  assert.equal(stSafe.cfg.windowPassSec, DEFAULTS.windowPassSec);
  assert.equal(stSafe.cfg.trackBaseRate, DEFAULTS.trackBaseRate);
});

test('firing-solution: physics tracking, 60/10/1 Hz sustained turn equivalence, agile bleed, and diminishing toggle bleed', () => {
  const cap = { id: 'cap', cls: 3, tonnes: 120000, radius: 110, p: [0, 0, 0], v: [0, 0, 0] };
  const fgt = { id: 'fgt', cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [0, 0, 0], v: [0, 0, 0] };
  const slowTarget = { id: 'slow', cls: 3, tonnes: 120000, radius: 110, p: [5000, 0, 0], v: [10, 0, 0], a: [0, 0, 0] };
  const agileTarget = { id: 'ag', cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [2000, 0, 0], v: [0, 320, 0], a: [0, 0, 60] };
  assert.ok(trackingDifficulty(cap, slowTarget) > trackingDifficulty(fgt, slowTarget));
  assert.ok(trackingDifficulty(cap, slowTarget) > trackingDifficulty(cap, agileTarget) * 2.5);
  assert.ok(trackingDifficulty(cap, slowTarget, DEFAULTS, 16000) > trackingDifficulty(cap, slowTarget, DEFAULTS, 2000));

  // dt=0 applies alive/hull updates and guards non-finite vectors.
  const st0 = createTracker([{ id: 'a', side: 0, p: [5, 6, 7] }, { id: 'b', side: 1 }], { seed: 4 });
  stepTracking(st0, 0, { a: { targets: ['b'], p: [NaN, 0, 0] }, b: { alive: false, hull: 0 } });
  assert.equal(st0.ships.b.alive, false);
  assert.equal(st0.ships.b.hull, 0);
  assert.deepEqual(st0.ships.a.p, [5, 6, 7], 'NaN vector update must be ignored');
  assert.deepEqual(st0.engaged.a, []);

  // Sustained 1 s turn at 60 Hz, 10 Hz, and 1 Hz MUST all shed Track Lock and agree closely!
  const runSustainedTurn = (hz) => {
    const s = createTracker([
      { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
      { id: 'tgt', side: 1, cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [4000, 0, 0], n: [1, 0, 0], predictability: 0.9 },
    ], { seed: 13 });
    s.trackLock.obs.tgt = 0.85;
    let ang = 0;
    const dt = 1 / hz;
    for (let i = 0; i < hz; i++) {
      ang += 2.8 * dt;
      stepTracking(s, dt, { tgt: { n: [Math.cos(ang), Math.sin(ang), 0] } });
    }
    return getTrackLock(s, 'obs', 'tgt');
  };
  const l60 = runSustainedTurn(60);
  const l10 = runSustainedTurn(10);
  const l1 = runSustainedTurn(1);
  assert.ok(l60 < 0.65 && l10 < 0.65 && l1 < 0.65, `all rates must drop sharply (${l60}, ${l10}, ${l1})`);
  assert.ok(Math.abs(l60 - l10) < 0.08 && Math.abs(l60 - l1) < 0.12,
    `60/10/1 Hz sustained turns must agree closely (${l60.toFixed(3)}, ${l10.toFixed(3)}, ${l1.toFixed(3)})`);

  // Short grace boundary (0.05 s) is respected at start of coarse dt=0.5 step.
  const stB = createTracker([{ id: 'o', side: 0 }, { id: 't', side: 1, graceTimer: 0.05 }], { seed: 1 });
  stB.trackLock.o.t = 0.8;
  stepTracking(stB, 0.05, {});
  assert.ok(getTrackLock(stB, 'o', 't') < 0.8, 'short grace substep must suppress growth before expiring');

  // Agile small ship sheds Track Lock faster than huge ship.
  const stSize = createTracker([
    { id: 'cap', side: 0, cls: 3, tonnes: 120000, p: [0, 0, 0] },
    { id: 'tiny', side: 1, cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [4000, 0, 0], predictability: 0.1, maneuverHoldTimer: 1.5 },
    { id: 'huge', side: 1, cls: 3, tonnes: 120000, radius: 110, p: [4000, 0, 0], predictability: 0.1, maneuverHoldTimer: 1.5 },
  ], { seed: 14 });
  stSize.trackLock.cap.tiny = 0.8;
  stSize.trackLock.cap.huge = 0.8;
  stepTracking(stSize, 0.6, {});
  assert.ok(getTrackLock(stSize, 'cap', 'tiny') < getTrackLock(stSize, 'cap', 'huge'));
  assert.ok(getTrackLock(stSize, 'cap', 'huge') < 0.8);

  // Repeated A/B/A/B tactic toggling diminishes grace AND bleed so Track Lock still progresses past 0.6!
  const stTog = createTracker([
    { id: 'obs', side: 0, cls: 2, tonnes: 30000, captainSkill: 1 },
    { id: 'tog', side: 1, cls: 2, tonnes: 30000, tactic: 'a', captainSkill: 5 },
  ], { seed: 15 });
  for (let i = 0; i < 14; i++) {
    stepTracking(stTog, 2.1, { tog: { tactic: (i & 1) ? 'a' : 'b' } });
  }
  assert.ok(getTrackLock(stTog, 'obs', 'tog') > 0.6,
    `repeated tactic toggling must not permanently stall lock (got ${getTrackLock(stTog, 'obs', 'tog')})`);
});

test('firing-solution: resolved target lists, side-scoped screening, and no third-party leak', () => {
  const stDis = createTracker([
    { id: 'cap', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0] },
    { id: 'sw0', side: 0, cls: 0, tonnes: 900, p: [4000, 0, 0] },
    ...Array.from({ length: 5 }, (_, i) => ({ id: `idle${i}`, side: 0, cls: 0, tonnes: 900, p: [5000, i * 200, 0] })),
  ], { seed: 17 });
  const stOne = createTracker([
    { id: 'cap', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0] },
    { id: 'sw0', side: 0, cls: 0, tonnes: 900, p: [4000, 0, 0] },
  ], { seed: 17 });
  const uDis = { cap: { targets: ['sw0'] }, sw0: { targets: ['cap', 'cap'] } };
  for (let i = 0; i < 5; i++) uDis[`idle${i}`] = { targets: [] };
  for (let t = 0; t < 10; t++) {
    stepTracking(stDis, 0.5, uDis);
    stepTracking(stOne, 0.5, { cap: { targets: ['sw0'] }, sw0: { targets: ['cap'] } });
  }
  assert.ok(Math.abs(getTrackLock(stDis, 'cap', 'sw0') - getTrackLock(stOne, 'cap', 'sw0')) < 1e-6);

  // 3-party screen scoping: side 2 MUST NOT gain side 1's fighter screen boost against side 0!
  const sim3 = (withScreen) => {
    const ships = [
      { id: 'cap1', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0] },
      { id: 'att0', side: 0, cls: 0, tonnes: 900, p: [4000, 0, 0] },
      { id: 'obs2', side: 2, cls: 2, tonnes: 28000, p: [2000, 3000, 0] },
      ...Array.from({ length: 4 }, (_, i) => ({
        id: `fg${i}`, side: 1, cls: 0, tonnes: 180, isFighter: true,
        screeningFor: withScreen ? 'cap1' : null, p: [1500, i * 200, 0],
      })),
    ];
    const st = createTracker(ships, { seed: 42 });
    for (let t = 0; t < 8; t++) {
      stepTracking(st, 0.5, {
        cap1: { targets: ['att0'] },
        att0: { targets: ['cap1'] },
        obs2: { targets: ['att0'] },
      });
    }
    return { cap1: getTrackLock(st, 'cap1', 'att0'), obs2: getTrackLock(st, 'obs2', 'att0') };
  };
  const sOff = sim3(false);
  const sOn = sim3(true);
  assert.ok(sOn.cap1 > sOff.cap1 * 1.35);
  assert.ok(Math.abs(sOn.obs2 - sOff.obs2) < 1e-6, 'third-party side must not inherit another side screen boost');
});

test('firing-solution: deterministic Cradle / Emergency Evasive, incapacitated fire block, and applyCare rules', () => {
  const st = createTracker([
    { id: 'foe', side: 1, cls: 2, tonnes: 28000, p: [5000, 0, 0] },
    { id: 'hum', side: 0, cls: 2, tonnes: 28000, crewCount: 40, crewKind: 'human', p: [0, 0, 0], v: [0, 0, 300] },
    { id: 'bio', side: 0, cls: 2, tonnes: 28000, crewCount: 1, crewKind: 'bio', p: [0, 0, 0], v: [0, 0, 300] },
    { id: 'dig', side: 0, cls: 2, tonnes: 28000, crewCount: 1, crewKind: 'digital', p: [0, 0, 0], v: [0, 0, 300] },
    { id: 'drn', side: 0, cls: 0, tonnes: 180, crewCount: 0, isDrone: true, p: [0, 0, 0], v: [0, 0, 300] },
    { id: 'pre', side: 0, cls: 2, tonnes: 28000, structuralStrain: 0.7 },
  ], { seed: 21 });

  // No-op applyCare must NOT wipe pre-existing structuralStrain.
  applyCare(st, 'pre', {});
  assert.equal(st.ships.pre.structuralStrain, 0.7);

  for (const id of ['hum', 'bio', 'dig', 'drn']) st.trackLock.foe[id] = 0.9;
  const p0 = st.ships.hum.p.slice();
  const ev1 = triggerEmergencyEvade(st, 'hum');
  assert.ok(ev1.ok && ev1.cradleLinted && !ev1.hazardous && !ev1.driveFailed && !ev1.incapacitated);
  assert.ok(Math.abs(ev1.evadeDir[2]) < 1e-6);
  assert.deepEqual(st.ships.hum.p, p0);
  assert.deepEqual(st.ships.hum.a, [0, 0, 0]);
  assert.equal(openFiringSolution(st, 'hum', 'foe').ok, false);

  st.ships.hum.evasiveCooldown = 0; st.trackLock.foe.hum = 0.95;
  const ev2 = triggerEmergencyEvade(st, 'hum');
  assert.ok(ev2.hazardous && ev2.hullDamage > 0 && ev2.crewInjured);
  st.ships.hum.evasiveCooldown = 0; st.trackLock.foe.hum = 0.95;
  const ev3 = triggerEmergencyEvade(st, 'hum');
  assert.ok(ev3.driveFailed && ev3.incapacitated);
  // Incapacitated crew CANNOT open a firing solution even after cradleLintedTimer expires.
  st.ships.hum.cradleLintedTimer = 0;
  assert.equal(openFiringSolution(st, 'hum', 'foe').ok, false);

  // Partial repair above driveFailStrain (strain=3 -> 2 >= 1.5) must NOT restore driveOk yet.
  st.ships.hum.structuralStrain = 3.0;
  applyCare(st, 'hum', { repaired: true, medical: false });
  assert.equal(st.ships.hum.driveOk, false, 'drive must remain offline while strain >= driveFailStrain');

  assert.ok(triggerEmergencyEvade(st, 'bio').crewGLoad < ev1.crewGLoad);
  for (const id of ['dig', 'drn']) {
    const r = triggerEmergencyEvade(st, id);
    assert.ok(r.ok && !r.cradleLinted && r.crewGLoad === 0 && !r.incapacitated);
    assert.equal(st.ships[id].needsMedical, false);
    assert.equal(applyCare(st, id, { repaired: true }).evasiveUses, 0);
  }
});

test('firing-solution: 1,000-seed determinism with cradle burns, firing windows, and strict loadState', () => {
  for (let seed = 1; seed <= 1000; seed++) {
    const build = () => createTracker([
      { id: 'a', side: 0, cls: 2, tonnes: 28000, crewCount: 40, p: [0, 0, 0], v: [seed % 50, 10, -5], a: [2, -1, 0.5], captainSkill: seed % 6 },
      { id: 'b', side: 1, cls: 3, tonnes: 90000, crewCount: 120, p: [6000, 200, 0], v: [-20, 5, 3], a: [-0.5, 0.4, 0], captainSkill: (seed + 2) % 6 },
    ], { seed });
    const s1 = build();
    const s2 = build();
    for (let k = 0; k < 5; k++) {
      stepTracking(s1, 0.6, { a: { tactic: k === 3 ? 'flank' : 'approach' } });
      stepTracking(s2, 0.6, { a: { tactic: k === 3 ? 'flank' : 'approach' } });
    }
    if (seed % 4 === 0) {
      s1.trackLock.b.a = 0.9; s2.trackLock.b.a = 0.9;
      triggerEmergencyEvade(s1, 'a'); triggerEmergencyEvade(s2, 'a');
    }
    const mid = loadState(saveState(s2));
    assert.ok(mid.ok, mid.reason);
    const s2r = mid.state;
    stepTracking(s1, 0.8, {});
    stepTracking(s2r, 0.8, {});
    assert.equal(saveState(s1), saveState(s2r), `seed ${seed} diverged after save/load`);
    if (seed % 10 === 0) {
      const w1 = openFiringSolution(s1, 'b', 'a', [{ id: 'r1', harm: 2, speed: 6000 }, { id: 'r2', harm: 1, speed: 12000 }]);
      const w2 = openFiringSolution(s2r, 'b', 'a', [{ id: 'r1', harm: 2, speed: 6000 }, { id: 'r2', harm: 1, speed: 12000 }]);
      assert.deepEqual(w1, w2);
      assert.deepEqual(evaluateSolution(w1, w1.idealT), evaluateSolution(w2, w2.idealT));
    }
    if (seed <= 50) assertFinite(s1, `seed${seed}`);
  }
  const base = createTracker([{ id: 'a', side: 0 }, { id: 'b', side: 1 }], { seed: 1 });
  const badCfg = JSON.parse(saveState(base)); delete badCfg.cfg.saturationExp;
  assert.equal(loadState(badCfg).ok, false);
  const badDup = JSON.parse(saveState(base)); badDup.order = ['a', 'a'];
  assert.equal(loadState(badDup).ok, false);
  const badRange = JSON.parse(saveState(base)); badRange.trackLock.a.b = 1.5;
  assert.equal(loadState(badRange).ok, false);
  assert.equal(loadState('bad').ok, false);
});
