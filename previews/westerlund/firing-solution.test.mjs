// Tests for firing-solution.js (Option 1 REC):
// Track Lock mapped to gate.js read (0..3), physics-based tracking difficulty,
// real intercept residuals & receding unreachable targets, subsystem precision bonus,
// call-rate-independent maneuver energy (60/10/1 Hz sustained turn equivalence),
// diminishing tactic-toggle bleed & grace, resolved target lists & side-scoped screening,
// deterministic Cradle / Emergency Evasive, and 1,000-seed determinism + strict loadState.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SOLUTION_LABELS,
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
  windowWidthAt,
  needleAngleAt,
  evaluateSolution,
  canEmergencyEvade,
  triggerEmergencyEvade,
  applyCare,
  canVtolSnap,
  triggerVtolSnap,
  saveState,
  loadState,
} from './firing-solution.js';
import { PASS, PASSES, LEAD, NARROW, READ, gate as gateMake, width as gateWidth } from './gate.js';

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

  // Fast closing target (p=8000, v=-4500, proj=4000) has true intercept at ~0.94 s.
  const closing = projectTarget(
    { p: [0, 0, 0], v: [0, 0, 0] },
    { p: [8000, 0, 0], v: [-4500, 0, 0], a: [0, 0, 0], radius: 40 },
    4000,
    1.0,
  );
  assert.equal(closing.reachable, true, `fast closing target must be reachable (res=${closing.interceptResidual})`);
  assert.ok(Math.abs(closing.tFlight - 8000 / 8500) < 0.05, `closing tFlight=${closing.tFlight}`);
  assert.ok(closing.precisionFactor > 0.9, `closing precisionFactor=${closing.precisionFactor}`);

  // Very short intercept window (100 m range, closing 4500 m/s, proj 4000 m/s, r=14).
  const shortClose = projectTarget(
    { p: [0, 0, 0], v: [0, 0, 0] },
    { p: [100, 0, 0], v: [-4500, 0, 0], a: [0, 0, 0], radius: 14 },
    4000,
    1.0,
  );
  assert.equal(shortClose.reachable, true, `short closing window must be reachable (res=${shortClose.interceptResidual})`);
  assert.ok(Math.abs(shortClose.tFlight - 100 / 8500) < 0.005, `shortClose tFlight=${shortClose.tFlight}`);
  assert.ok(shortClose.precisionFactor > 0.9, `shortClose precisionFactor=${shortClose.precisionFactor}`);

  // Fast receding reachable target (p=8000, v=+3200, proj=4000) has true intercept at 10 s.
  const recReach = projectTarget(
    { p: [0, 0, 0], v: [0, 0, 0] },
    { p: [8000, 0, 0], v: [3200, 0, 0], a: [0, 0, 0], radius: 40 },
    4000,
    1.0,
  );
  assert.equal(recReach.reachable, true, `fast receding reachable target failed (res=${recReach.interceptResidual})`);
  assert.ok(Math.abs(recReach.tFlight - 10) < 0.05, `receding reachable tFlight=${recReach.tFlight}`);

  // Short-range outrunning target (p=300, v=+4000, proj=4000, r=14) can never be hit.
  const shortOutrun = projectTarget(
    { p: [0, 0, 0], v: [0, 0, 0] },
    { p: [300, 0, 0], v: [4000, 0, 0], a: [0, 0, 0], radius: 14 },
    4000,
    1.0,
  );
  assert.equal(shortOutrun.reachable, false, `short-range outrunning target must be unreachable (res=${shortOutrun.interceptResidual})`);
  assert.equal(shortOutrun.precisionFactor, 0);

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

  // Target accelerating out of reach must report reachable=false even at lock=0 (accelBlend=0.15).
  const accelOut = projectTarget(
    { p: [0, 0, 0], v: [0, 0, 0] },
    { p: [12000, 0, 0], v: [1500, 0, 0], a: [1000, 0, 0], radius: 40 },
    4000,
    0.0,
  );
  assert.equal(accelOut.reachable, false, 'target accelerating out of reach must be unreachable even at lock=0');
  assert.equal(accelOut.precisionFactor, 0);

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
  assert.equal(openFiringSolution(st, 'me', 'foe', []).ok, false, 'empty weapon list must be refused');
  assert.equal(openFiringSolution(st, 'me', 'foe', [null]).ok, false, 'all-invalid weapon list must be refused');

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
  assert.equal(eFast.perfect, false);
  assert.equal(eFast.hitCount, 0);
  assert.equal(eFast.share, 0);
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
  assert.ok(rCalm.subsystemPrecisionBonus <= DEFAULTS.windowSubsystemBonusMax + 1e-12);
  assert.ok(rAcc.subsystemPrecisionBonus <= DEFAULTS.windowSubsystemBonusMax + 1e-12);

  assert.equal(evaluateSolution(wA, -0.5).share, 0);
  assert.equal(evaluateSolution(wA, wA.end + 1.0).share, 0);

  // Invalid settings ignored safely in createTracker.
  const stSafe = createTracker([{ id: 'a', side: 0 }, { id: 'b', side: 1 }], {
    settings: { windowPassSec: 0, trackBaseRate: NaN, tacticGraceRepeatDecay: -0.5, maneuverSubstepMaxSec: 10 },
  });
  assert.equal(stSafe.cfg.windowPassSec, DEFAULTS.windowPassSec);
  assert.equal(stSafe.cfg.trackBaseRate, DEFAULTS.trackBaseRate);
  assert.equal(stSafe.cfg.tacticGraceRepeatDecay, DEFAULTS.tacticGraceRepeatDecay);
  assert.equal(stSafe.cfg.maneuverSubstepMaxSec, DEFAULTS.maneuverSubstepMaxSec);

  // Read-only parity check against gate.js constants and width narrowing across reads 0..3.
  assert.equal(DEFAULTS.windowPassSec, PASS);
  assert.equal(DEFAULTS.windowPasses, PASSES);
  assert.equal(DEFAULTS.windowLeadSec, LEAD);
  assert.equal(DEFAULTS.windowNarrowPerPass, NARROW);
  assert.equal(DEFAULTS.windowReadShrink, READ);
  for (let r = 0; r <= 3; r++) {
    const g = gateMake(2, DEFAULTS.windowBaseHalf, { seed: 7, read: r });
    const stP = createTracker([
      { id: 'me', side: 0, captainSkill: 0 },
      { id: 'foe', side: 1 },
    ], { seed: 7 });
    stP.trackLock.foe.me = r / 3;
    const wP = openFiringSolution(stP, 'me', 'foe', [{ id: 'a', harm: 1, speed: 8000 }, { id: 'b', harm: 1, speed: 8000 }]);
    assert.ok(Math.abs(wP.wide - g.wide) < 1e-9, `read ${r}: wide ${wP.wide} vs gate ${g.wide}`);
    for (const T of [LEAD, LEAD + PASS, LEAD + 2 * PASS]) {
      assert.ok(Math.abs(windowWidthAt(wP, T) - gateWidth(g, T)) < 1e-9, `read ${r} T=${T} width mismatch`);
    }
  }
});

test('firing-solution: physics tracking, 60/10/1 Hz sustained turn equivalence, agile bleed, and diminishing toggle bleed', () => {
  const cap = { id: 'cap', cls: 3, tonnes: 120000, radius: 110, p: [0, 0, 0], v: [0, 0, 0] };
  const fgt = { id: 'fgt', cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [0, 0, 0], v: [0, 0, 0] };
  const slowTarget = { id: 'slow', cls: 3, tonnes: 120000, radius: 110, p: [5000, 0, 0], v: [10, 0, 0], a: [0, 0, 0] };
  const agileTarget = { id: 'ag', cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [2000, 0, 0], v: [0, 320, 0], a: [0, 0, 60] };
  assert.ok(trackingDifficulty(cap, slowTarget) > trackingDifficulty(fgt, slowTarget));
  assert.ok(trackingDifficulty(cap, slowTarget) > trackingDifficulty(cap, agileTarget) * 2.5);
  assert.ok(trackingDifficulty(cap, slowTarget, DEFAULTS, 16000) > trackingDifficulty(cap, slowTarget, DEFAULTS, 2000));

  // dt=0 applies alive/hull updates (including revival with hull>0), String() ID normalization, and guards non-finite vectors.
  const st0 = createTracker([{ id: 'a', side: 0, p: [5, 6, 7] }, { id: 'b', side: 1 }, { id: '5', side: 0 }], { seed: 4 });
  stepTracking(st0, 0, {
    a: { targets: ['b'], p: [NaN, 0, 0] },
    b: { alive: false, hull: 0 },
    5: { screeningFor: 5, targets: [5, '5', 'b', 'b'] },
  });
  assert.equal(st0.ships.b.alive, false);
  assert.equal(st0.ships.b.hull, 0);
  assert.deepEqual(st0.ships.a.p, [5, 6, 7], 'NaN vector update must be ignored');
  assert.deepEqual(st0.engaged.a, []);
  assert.equal(st0.ships['5'].screeningFor, null, 'numeric self screeningFor must be rejected');
  assert.deepEqual(st0.engaged['5'], []);
  stepTracking(st0, 0, { b: { alive: true, hull: 1 } });
  assert.equal(st0.ships.b.alive, true, 'alive:true with hull>0 must revive ship');
  assert.equal(st0.ships.b.hull, 1);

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
    return { lock: getTrackLock(s, 'obs', 'tgt'), hold: s.ships.tgt.maneuverHoldTimer, pred: s.ships.tgt.predictability };
  };
  const l60 = runSustainedTurn(60);
  const l10 = runSustainedTurn(10);
  const l1 = runSustainedTurn(1);
  assert.ok(l60.lock < 0.65 && l10.lock < 0.65 && l1.lock < 0.65, `all rates must drop sharply (${l60.lock}, ${l10.lock}, ${l1.lock})`);
  assert.ok(Math.abs(l60.lock - l10.lock) < 0.04 && Math.abs(l60.lock - l1.lock) < 0.04,
    `60/10/1 Hz sustained turns must agree closely (${l60.lock.toFixed(3)}, ${l10.lock.toFixed(3)}, ${l1.lock.toFixed(3)})`);
  assert.ok(Math.abs(l60.hold - l10.hold) < 0.15 && Math.abs(l60.hold - l1.hold) < 0.15,
    `sustained turn hold timers must agree (${l60.hold.toFixed(3)}, ${l10.hold.toFixed(3)}, ${l1.hold.toFixed(3)})`);
  assert.ok(Math.abs(l60.pred - l10.pred) < 0.01 && Math.abs(l60.pred - l1.pred) < 0.01);

  // Sustained 1 s lateral acceleration ramp at 60 Hz vs 10 Hz vs 1 Hz MUST all shed Track Lock and agree closely.
  const runAccelRamp = (hz) => {
    const s = createTracker([
      { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
      { id: 'tgt', side: 1, cls: 2, tonnes: 28000, radius: 40, p: [4000, 0, 0], a: [0, 0, 0], predictability: 0.9 },
    ], { seed: 16 });
    s.trackLock.obs.tgt = 0.85;
    const dt = 1 / hz;
    for (let i = 1; i <= hz; i++) {
      const frac = i / hz;
      stepTracking(s, dt, { tgt: { a: [0, 60 * frac, 0] } });
    }
    return { lock: getTrackLock(s, 'obs', 'tgt'), hold: s.ships.tgt.maneuverHoldTimer, pred: s.ships.tgt.predictability };
  };
  const a60 = runAccelRamp(60);
  const a10 = runAccelRamp(10);
  const a1 = runAccelRamp(1);
  assert.ok(a60.lock < 0.7 && a10.lock < 0.7 && a1.lock < 0.7, `60/10/1 Hz accel ramps must shed lock (${a60.lock}, ${a10.lock}, ${a1.lock})`);
  assert.ok(Math.abs(a60.lock - a10.lock) < 0.03 && Math.abs(a60.lock - a1.lock) < 0.13,
    `60/10/1 Hz accel ramps must agree closely (${a60.lock.toFixed(3)}, ${a10.lock.toFixed(3)}, ${a1.lock.toFixed(3)})`);
  assert.ok(a60.hold > 0 && a10.hold > 0 && a1.hold > 0);
  assert.ok(Math.abs(a60.pred - a10.pred) < 0.01 && Math.abs(a60.pred - a1.pred) < 0.01);

  // Pure longitudinal throttle change along velocity must cause ZERO maneuver bleed,
  // while an equal lateral acceleration change must shed lock and trigger maneuverHoldTimer.
  const mkLongLat = () => {
    const s = createTracker([
      { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
      { id: 'tgt', side: 1, cls: 2, tonnes: 30000, p: [4000, 0, 0], v: [300, 0, 0], n: [1, 0, 0], a: [0, 0, 0], predictability: 1.0 },
    ], { seed: 18 });
    s.trackLock.obs.tgt = 0.8;
    return s;
  };
  const sLong = mkLongLat();
  const sLat = mkLongLat();
  stepTracking(sLong, 0.5, { tgt: { a: [26, 0, 0] } });
  stepTracking(sLat, 0.5, { tgt: { a: [0, 26, 0] } });
  assert.equal(sLong.ships.tgt.maneuverHoldTimer, 0, 'pure longitudinal throttle change must not trigger hold');
  assert.equal(sLong.ships.tgt.maneuverEnergy, 0, 'pure longitudinal throttle change must add zero maneuver energy');
  assert.ok(sLat.ships.tgt.maneuverHoldTimer > 0, 'lateral accel change must trigger hold timer');
  assert.ok(getTrackLock(sLat, 'obs', 'tgt') < getTrackLock(sLong, 'obs', 'tgt') - 0.1,
    `lateral Δa (${getTrackLock(sLat, 'obs', 'tgt')}) must bleed lock sharply vs longitudinal (${getTrackLock(sLong, 'obs', 'tgt')})`);

  // Near-stationary capital ship velocity reversals (1.1 <-> -1.1 m/s at 60 Hz) must cause negligible bleed and no hold.
  const stRev = createTracker([
    { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
    { id: 'cap', side: 1, cls: 3, tonnes: 120000, p: [5000, 0, 0], v: [1.1, 0, 0], n: [1, 0, 0], predictability: 0.95 },
  ], { seed: 28 });
  stRev.trackLock.obs.cap = 0.7;
  for (let i = 0; i < 60; i++) {
    const vx = (i & 1) === 0 ? -1.1 : 1.1;
    stepTracking(stRev, 1 / 60, { cap: { v: [vx, 0, 0] } });
  }
  assert.equal(stRev.ships.cap.maneuverHoldTimer, 0, 'low-speed reversal must not trigger hold timer');
  assert.ok(getTrackLock(stRev, 'obs', 'cap') >= 0.7, `low-speed reversal must not bleed lock (${getTrackLock(stRev, 'obs', 'cap')})`);

  // 60 Hz +/-0.5 m/s^2 acceleration dither over 2 s (combined AND split dt=0 + dt=1/60) must NOT cross maneuver threshold.
  const mkDit = () => {
    const s = createTracker([
      { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
      { id: 'tgt', side: 1, cls: 2, tonnes: 30000, p: [4000, 0, 0], v: [200, 0, 0], a: [0, 0, 0], n: [1, 0, 0], predictability: 0.95 },
    ], { seed: 28 });
    s.trackLock.obs.tgt = 0.7;
    return s;
  };
  const stDit = mkDit();
  const stDitSplit = mkDit();
  for (let i = 0; i < 120; i++) {
    const ay = (i & 1) === 0 ? 0.5 : -0.5;
    stepTracking(stDit, 1 / 60, { tgt: { a: [0, ay, 0] } });
    stepTracking(stDitSplit, 0, { tgt: { a: [0, ay, 0] } });
    stepTracking(stDitSplit, 1 / 60, {});
  }
  assert.equal(stDit.ships.tgt.maneuverHoldTimer, 0, '60 Hz accel dither must not trigger hold timer');
  assert.ok(getTrackLock(stDit, 'obs', 'tgt') >= 0.7, `60 Hz accel dither must not bleed lock (${getTrackLock(stDit, 'obs', 'tgt')})`);
  assert.equal(stDitSplit.ships.tgt.maneuverHoldTimer, 0, 'split dt=0 + dt=1/60 dither must not trigger hold timer');
  assert.ok(Math.abs(getTrackLock(stDitSplit, 'obs', 'tgt') - getTrackLock(stDit, 'obs', 'tgt')) < 1e-12,
    'split dt=0 + dt=1/60 dither must match combined calls exactly');

  // Event-style single u.a update followed by empty {} updates MUST cross threshold & agree closely (non-saturated).
  const mkEvt = () => {
    const s = createTracker([
      { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
      { id: 'tgt', side: 1, cls: 2, tonnes: 28000, radius: 40, p: [4000, 0, 0], v: [0, 0, 0], a: [0, 0, 0], n: [1, 0, 0], predictability: 0.9 },
    ], { seed: 41 });
    s.trackLock.obs.tgt = 0.8;
    return s;
  };
  const e60 = mkEvt();
  stepTracking(e60, 1 / 60, { tgt: { a: [0, 35, 0] } });
  for (let i = 1; i < 60; i++) stepTracking(e60, 1 / 60, {});
  const e1 = mkEvt();
  stepTracking(e1, 1.0, { tgt: { a: [0, 35, 0] } });
  const e0 = mkEvt();
  stepTracking(e0, 0, { tgt: { a: [0, 35, 0] } });
  stepTracking(e0, 1.0, {});
  assert.ok(e60.ships.tgt.maneuverHoldTimer > 0 && e1.ships.tgt.maneuverHoldTimer > 0 && e0.ships.tgt.maneuverHoldTimer > 0,
    `all event-style rates must set hold timer (${e60.ships.tgt.maneuverHoldTimer}, ${e1.ships.tgt.maneuverHoldTimer}, ${e0.ships.tgt.maneuverHoldTimer})`);
  assert.ok(getTrackLock(e60, 'obs', 'tgt') < 0.6 && getTrackLock(e1, 'obs', 'tgt') < 0.6 && getTrackLock(e0, 'obs', 'tgt') < 0.6,
    `all event-style rates must shed lock (${getTrackLock(e60, 'obs', 'tgt')}, ${getTrackLock(e1, 'obs', 'tgt')}, ${getTrackLock(e0, 'obs', 'tgt')})`);
  assert.ok(Math.abs(getTrackLock(e60, 'obs', 'tgt') - getTrackLock(e1, 'obs', 'tgt')) < 0.04
    && Math.abs(getTrackLock(e60, 'obs', 'tgt') - getTrackLock(e0, 'obs', 'tgt')) < 0.04,
    `event-style 60/1/0 must agree closely (${getTrackLock(e60, 'obs', 'tgt').toFixed(3)}, ${getTrackLock(e1, 'obs', 'tgt').toFixed(3)}, ${getTrackLock(e0, 'obs', 'tgt').toFixed(3)})`);

  // Drifting across the 5 m/s axis threshold with constant acceleration must NOT cause a false spike.
  const stCross = createTracker([
    { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
    { id: 'tgt', side: 1, cls: 2, tonnes: 30000, p: [4000, 0, 0], v: [0, 4.9, 0], a: [0, 30, 0], n: [1, 0, 0], predictability: 0.95 },
  ], { seed: 42 });
  stCross.trackLock.obs.tgt = 0.7;
  stepTracking(stCross, 0.2, { tgt: { v: [0, 5.5, 0], a: [0, 30, 0] } });
  assert.equal(stCross.ships.tgt.maneuverHoldTimer, 0, 'crossing 5 m/s with constant accel must not trigger false hold');
  assert.ok(getTrackLock(stCross, 'obs', 'tgt') >= 0.69);

  // Coordinated steady turn (v, a, n all rotating together at speed=100, A=60, omega=0.6 rad/s for 3 s):
  // rotating oldALat into new velocity frame removes false latDa so 60/10/1 Hz agree on lock AND hold timer.
  const runCoordTurn = (hz) => {
    const V = 100, A = 60, w = 0.6;
    const s = createTracker([
      { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
      { id: 'tgt', side: 1, cls: 2, tonnes: 30000, p: [4000, 0, 0], v: [V, 0, 0], a: [0, A, 0], n: [1, 0, 0], predictability: 0.9 },
    ], { seed: 29 });
    s.trackLock.obs.tgt = 0.8;
    const dt = 1 / hz;
    const steps = 3 * hz;
    for (let i = 1; i <= steps; i++) {
      const ang = w * i * dt;
      const c = Math.cos(ang), sn = Math.sin(ang);
      stepTracking(s, dt, { tgt: { v: [V * c, V * sn, 0], a: [-A * sn, A * c, 0], n: [c, sn, 0] } });
    }
    return { lock: getTrackLock(s, 'obs', 'tgt'), hold: s.ships.tgt.maneuverHoldTimer, energy: s.ships.tgt.maneuverEnergy };
  };
  const ct60 = runCoordTurn(60);
  const ct10 = runCoordTurn(10);
  const ct1 = runCoordTurn(1);
  assert.ok(Math.abs(ct60.lock - ct10.lock) < 0.05 && Math.abs(ct60.lock - ct1.lock) < 0.08,
    `60/10/1 Hz coordinated turns must agree on lock (${ct60.lock.toFixed(3)}, ${ct10.lock.toFixed(3)}, ${ct1.lock.toFixed(3)})`);
  assert.equal(ct60.hold, 0, `60 Hz steady turn should not trigger hold (got ${ct60.hold})`);
  assert.equal(ct10.hold, 0, `10 Hz steady turn should not trigger hold (got ${ct10.hold})`);
  assert.equal(ct1.hold, 0, `1 Hz steady turn must not trigger false hold (got ${ct1.hold})`);

  // Velocity-only turn (no u.n provided) must still register turn energy and shed lock consistently.
  const runVelTurn = (hz) => {
    const V = 200;
    const s = createTracker([
      { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
      { id: 'tgt', side: 1, cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [4000, 0, 0], v: [V, 0, 0], n: [1, 0, 0], predictability: 0.9 },
    ], { seed: 30 });
    s.trackLock.obs.tgt = 0.85;
    const dt = 1 / hz;
    let ang = 0;
    for (let i = 0; i < hz; i++) {
      ang += 2.8 * dt;
      stepTracking(s, dt, { tgt: { v: [V * Math.cos(ang), V * Math.sin(ang), 0] } });
    }
    return { lock: getTrackLock(s, 'obs', 'tgt'), hold: s.ships.tgt.maneuverHoldTimer, pred: s.ships.tgt.predictability };
  };
  const v60 = runVelTurn(60);
  const v1 = runVelTurn(1);
  assert.ok(v60.lock < 0.65 && v1.lock < 0.65, `velocity-only turn must shed lock (${v60.lock}, ${v1.lock})`);
  assert.ok(Math.abs(v60.lock - v1.lock) < 0.04, `60/1 Hz velocity-only turns must agree (${v60.lock.toFixed(3)}, ${v1.lock.toFixed(3)})`);
  assert.ok(Math.abs(v60.hold - v1.hold) < 0.15 && Math.abs(v60.pred - v1.pred) < 0.01);

  // Fixed-nose velocity turn (constant u.n=[1,0,0], rotating u.v and u.a): must still register turn energy.
  const runFixedNoseTurn = (hz) => {
    const V = 200, A = 40;
    const s = createTracker([
      { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
      { id: 'tgt', side: 1, cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [4000, 0, 0], v: [V, 0, 0], a: [0, A, 0], n: [1, 0, 0], predictability: 0.9 },
    ], { seed: 34 });
    s.trackLock.obs.tgt = 0.85;
    const dt = 1 / hz;
    let ang = 0;
    for (let i = 0; i < hz; i++) {
      ang += 2.8 * dt;
      stepTracking(s, dt, { tgt: { v: [V * Math.cos(ang), V * Math.sin(ang), 0], a: [-A * Math.sin(ang), A * Math.cos(ang), 0], n: [1, 0, 0] } });
    }
    return { lock: getTrackLock(s, 'obs', 'tgt'), hold: s.ships.tgt.maneuverHoldTimer, pred: s.ships.tgt.predictability };
  };
  const fn60 = runFixedNoseTurn(60);
  const fn1 = runFixedNoseTurn(1);
  assert.ok(fn60.lock < 0.65 && fn1.lock < 0.65, `fixed-nose turn must shed lock (${fn60.lock}, ${fn1.lock})`);
  assert.ok(Math.abs(fn60.lock - fn1.lock) < 0.04, `60/1 Hz fixed-nose turns must agree (${fn60.lock.toFixed(3)}, ${fn1.lock.toFixed(3)})`);
  assert.ok(Math.abs(fn60.hold - fn1.hold) < 0.15 && Math.abs(fn60.pred - fn1.pred) < 0.01);

  // Infinity vectors in createTracker and projectTarget must be sanitized to finite fallbacks.
  const stInf = createTracker([
    { id: 'a', side: 0, p: [Infinity, 0, -Infinity], v: [0, Infinity, 0] },
    { id: 'b', side: 1, p: [4000, 0, 0] },
  ], { seed: 35 });
  assert.equal(stInf.ships.a.p[0], 0);
  assert.equal(stInf.ships.a.p[2], 0);
  assert.equal(stInf.ships.a.v[1], 0);
  stepTracking(stInf, 0.5, {});
  assert.equal(loadState(saveState(stInf)).ok, true);
  assertFinite(projectTarget({ p: [Infinity, 0, 0] }, { p: [4000, 0, 0], v: [0, 0, 0] }, 4000, 0.5));

  // hull: NaN normalizes hull=1 AND alive=true consistently.
  const stNan = createTracker([{ id: 'a', side: 0, hull: NaN }, { id: 'b', side: 1 }], { seed: 31 });
  assert.equal(stNan.ships.a.hull, 1);
  assert.equal(stNan.ships.a.alive, true);

  // Full finite dt=120 matches two dt=60 calls (no silent 60 s truncation).
  const st120 = createTracker([{ id: 'a', side: 0 }, { id: 'b', side: 1 }], { seed: 32 });
  const st60x2 = createTracker([{ id: 'a', side: 0 }, { id: 'b', side: 1 }], { seed: 32 });
  stepTracking(st120, 120, {});
  stepTracking(st60x2, 60, {});
  stepTracking(st60x2, 60, {});
  assert.ok(Math.abs(st120.t - 120) < 1e-9, `st120.t=${st120.t}`);
  assert.ok(Math.abs(st120.t - st60x2.t) < 1e-9, `t drift ${st120.t} vs ${st60x2.t}`);
  assert.ok(Math.abs(getTrackLock(st120, 'a', 'b') - getTrackLock(st60x2, 'a', 'b')) < 1e-9);
  assert.ok(Math.abs(getTrackLock(st120, 'b', 'a') - getTrackLock(st60x2, 'b', 'a')) < 1e-9);

  // Short grace boundary (0.05 s): single 0.5 s step must match 0.05 s + 0.45 s closely, and timers snap to 0.
  const stB1 = createTracker([{ id: 'o', side: 0 }, { id: 't', side: 1, graceTimer: 0.05, evasiveCooldown: 0.2 }], { seed: 1 });
  const stB2 = createTracker([{ id: 'o', side: 0 }, { id: 't', side: 1, graceTimer: 0.05, evasiveCooldown: 0.2 }], { seed: 1 });
  stB1.trackLock.o.t = 0.8;
  stB2.trackLock.o.t = 0.8;
  stepTracking(stB1, 0.5, {});
  stepTracking(stB2, 0.05, {});
  assert.ok(getTrackLock(stB2, 'o', 't') < 0.8, 'short grace substep must suppress growth before expiring');
  assert.equal(stB2.ships.t.graceTimer, 0, 'expired graceTimer must snap to exact 0');
  stepTracking(stB2, 0.45, {});
  assert.ok(Math.abs(getTrackLock(stB1, 'o', 't') - getTrackLock(stB2, 'o', 't')) < 1e-4,
    `0.5 s step (${getTrackLock(stB1, 'o', 't')}) must match 0.05+0.45 s (${getTrackLock(stB2, 'o', 't')})`);
  assert.equal(stB1.ships.t.evasiveCooldown, 0, 'expired evasiveCooldown must snap to exact 0');
  const stSnap = createTracker([{ id: 'o', side: 0 }, { id: 't', side: 1, evasiveCooldown: 0.2 }], { seed: 1 });
  stepTracking(stSnap, 0.2, {});
  assert.equal(stSnap.ships.t.evasiveCooldown, 0, 'evasiveCooldown at exact expiry must equal 0');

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
  assert.equal(getTrackLock(stDis, 'idle0', 'cap'), 0, 'explicit targets:[] observer must not build lock');
  stDis.trackLock.idle0.cap = 0.5;
  stepTracking(stDis, 1.0, uDis);
  assert.ok(getTrackLock(stDis, 'idle0', 'cap') < 0.5, 'explicit targets:[] observer must decay pre-existing lock');

  // Disengaged observer during target evasiveGrace must decay at least as fast as active suppression.
  const stSup = createTracker([
    { id: 'act', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
    { id: 'dis', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
    { id: 'inc', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0], crewIncapacitated: true },
    { id: 'tgt', side: 1, cls: 2, tonnes: 30000, p: [4000, 0, 0], evasiveGrace: 3.0 },
  ], { seed: 45 });
  stSup.trackLock.act.tgt = 0.8;
  stSup.trackLock.dis.tgt = 0.8;
  stSup.trackLock.inc.tgt = 0.9;
  assert.equal(maxIncomingTrack(stSup, 'tgt').by, 'act', 'incapacitated observer must be excluded from maxIncomingTrack');
  stepTracking(stSup, 0.5, { act: { targets: ['tgt'] }, dis: { targets: [] }, inc: { targets: ['tgt'] } });
  assert.ok(getTrackLock(stSup, 'dis', 'tgt') <= getTrackLock(stSup, 'act', 'tgt') + 1e-12,
    'disengaged observer must decay at least as fast as active suppression during evasiveGrace');
  assert.ok(getTrackLock(stSup, 'inc', 'tgt') < 0.9, 'incapacitated observer must decay lock');
  const stInc = createTracker([
    { id: 'inc', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0], crewIncapacitated: true },
    { id: 'tgt', side: 1, cls: 2, tonnes: 30000, p: [4000, 0, 0] },
  ], { seed: 46 });
  stepTracking(stInc, 2.0, {});
  assert.equal(getTrackLock(stInc, 'inc', 'tgt'), 0, 'incapacitated observer must never grow Track Lock');

  // Incapacitated ship must NOT provide screen boost or saturate hostile fire control.
  const runIncapScreen = (incap) => {
    const s = createTracker([
      { id: 'c', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0] },
      { id: 'f', side: 0, cls: 0, tonnes: 900, p: [4000, 0, 0] },
      { id: 'scr', side: 1, cls: 0, tonnes: 180, isFighter: true, screeningFor: 'c', crewIncapacitated: incap, p: [1500, 0, 0] },
    ], { seed: 47 });
    stepTracking(s, 2.0, { c: { targets: ['f'] }, f: { targets: ['c'] }, scr: { targets: ['f'] } });
    return getTrackLock(s, 'c', 'f');
  };
  const sNoScr = createTracker([
    { id: 'c', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0] },
    { id: 'f', side: 0, cls: 0, tonnes: 900, p: [4000, 0, 0] },
  ], { seed: 47 });
  stepTracking(sNoScr, 2.0, { c: { targets: ['f'] }, f: { targets: ['c'] } });
  assert.ok(Math.abs(runIncapScreen(true) - getTrackLock(sNoScr, 'c', 'f')) < 1e-9,
    'incapacitated screener must behave identically to no screener');
  assert.ok(runIncapScreen(false) > runIncapScreen(true) * 1.1);

  // Dead ship with tiny leftover maneuverHoldTimer (1e-6) must NOT hang or alter surviving ships.
  const stDeadCtrl = createTracker([
    { id: 'a', side: 0, p: [0, 0, 0] },
    { id: 'b', side: 1, p: [4000, 0, 0] },
  ], { seed: 48 });
  const stDeadTiny = createTracker([
    { id: 'a', side: 0, p: [0, 0, 0] },
    { id: 'b', side: 1, p: [4000, 0, 0] },
    { id: 'dead', side: 1, p: [9000, 0, 0], alive: false, hull: 0, maneuverHoldTimer: 1e-6 },
  ], { seed: 48 });
  stepTracking(stDeadCtrl, 1.0, {});
  stepTracking(stDeadTiny, 1.0, {});
  assert.equal(stDeadTiny.ships.dead.maneuverHoldTimer, 0, 'dead ship hold timer must be cleared');
  assert.ok(Math.abs(getTrackLock(stDeadTiny, 'a', 'b') - getTrackLock(stDeadCtrl, 'a', 'b')) < 1e-9,
    'dead ship leftover hold timer must not alter surviving ships');

  // Dying ship clears its trackLock row and column; reviving starts cleanly at 0.
  const stDie = createTracker([{ id: 'a', side: 0 }, { id: 'b', side: 1 }], { seed: 49 });
  stDie.trackLock.a.b = 0.85;
  stDie.trackLock.b.a = 0.75;
  stepTracking(stDie, 0, { b: { alive: false, hull: 0 } });
  assert.equal(getTrackLock(stDie, 'a', 'b'), 0);
  assert.equal(getTrackLock(stDie, 'b', 'a'), 0);
  stepTracking(stDie, 0, { b: { alive: true, hull: 1 } });
  assert.equal(getTrackLock(stDie, 'a', 'b'), 0);
  assert.equal(getTrackLock(stDie, 'b', 'a'), 0);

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

  // Unknown screeningFor references must normalize to null in both createTracker and stepTracking so saves load cleanly.
  const stGhost = createTracker([
    { id: 'a', side: 0, screeningFor: 'ghost' },
    { id: 'b', side: 1 },
  ], { seed: 43 });
  assert.equal(stGhost.ships.a.screeningFor, null);
  assert.equal(loadState(saveState(stGhost)).ok, true);
  stepTracking(stGhost, 0, { a: { screeningFor: 'not-in-this-fight' } });
  assert.equal(stGhost.ships.a.screeningFor, null);
  assert.equal(loadState(saveState(stGhost)).ok, true);

  // Side 1 and side '1' are distinct under === hostility and must NOT share screen boosts.
  const runSideType = (withScreen) => {
    const stT = createTracker([
      { id: 'c1', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0] },
      { id: 'cs', side: '1', cls: 2, tonnes: 28000, p: [2000, 3000, 0] },
      { id: 'att', side: 0, cls: 0, tonnes: 900, p: [4000, 0, 0] },
      ...Array.from({ length: 4 }, (_, i) => ({
        id: `sfg${i}`, side: 1, cls: 0, tonnes: 180, isFighter: true,
        screeningFor: withScreen ? 'c1' : null, p: [1500, i * 200, 0],
      })),
    ], { seed: 44 });
    for (let t = 0; t < 8; t++) {
      stepTracking(stT, 0.5, { c1: { targets: ['att'] }, att: { targets: ['c1'] }, cs: { targets: ['att'] } });
    }
    return { c1: getTrackLock(stT, 'c1', 'att'), cs: getTrackLock(stT, 'cs', 'att') };
  };
  const stOff = runSideType(false);
  const stOn = runSideType(true);
  assert.ok(stOn.c1 > stOff.c1 * 1.25);
  assert.ok(Math.abs(stOn.cs - stOff.cs) < 1e-6, 'side 1 and side "1" must not share screen boost');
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

  // Partial repair above driveFailStrain (strain=3 -> 2 >= 1.5) must NOT restore driveOk or clear needsRepair.
  st.ships.hum.structuralStrain = 3.0;
  st.ships.hum.driveHeat = 1.2;
  applyCare(st, 'hum', { repaired: true, medical: false });
  assert.equal(st.ships.hum.driveOk, false, 'drive must remain offline while strain >= driveFailStrain');
  assert.equal(st.ships.hum.needsRepair, true, 'needsRepair must stay true while strain >= driveFailStrain');
  assert.equal(st.ships.hum.crewIncapacitated, true, 'repair must NOT cure crewIncapacitated');
  assert.ok(st.ships.hum.crewGLoad > 0, 'repair must NOT lower crewGLoad');
  const effAfterRepair = st.ships.hum.stationEfficiency;
  const gAfterRepair = st.ships.hum.crewGLoad;

  const heatAfterRepair = st.ships.hum.driveHeat;
  // Medical-only care must NOT repair drive, structuralStrain, or driveHeat.
  applyCare(st, 'hum', { repaired: false, medical: true });
  assert.equal(st.ships.hum.driveOk, false, 'medical must NOT restore driveOk');
  assert.equal(st.ships.hum.structuralStrain, 2.0, 'medical must NOT reduce structuralStrain');
  assert.equal(st.ships.hum.driveHeat, heatAfterRepair, 'medical must NOT reduce driveHeat');
  assert.ok(Math.abs(heatAfterRepair - 0.4) < 1e-12);
  assert.ok(st.ships.hum.crewGLoad < gAfterRepair, 'medical must reduce crewGLoad');
  assert.ok(st.ships.hum.stationEfficiency >= effAfterRepair, 'medical must not worsen stationEfficiency');

  // Strict separation: medical on combat-disabled drive (needsRepair=false, driveOk=false) must NOT fix drive.
  const stSep = createTracker([
    { id: 'f', side: 1, cls: 2, tonnes: 28000, p: [4000, 0, 0] },
    { id: 's1', side: 0, cls: 2, tonnes: 28000, crewCount: 20, evasiveUses: 2, driveOk: false, structuralStrain: 2.0, driveHeat: 1.0, needsRepair: false },
    { id: 's2', side: 0, cls: 2, tonnes: 28000, crewCount: 20, evasiveUses: 2, crewIncapacitated: true, crewGLoad: 1.4, stationEfficiency: 0.4, needsMedical: false },
    { id: 'm1', side: 0, cls: 2, tonnes: 28000, crewCount: 20, evasiveUses: 2, driveOk: false, structuralStrain: 2.0, needsRepair: true, crewIncapacitated: true, crewGLoad: 1.8, needsMedical: true },
    { id: 'm2', side: 0, cls: 2, tonnes: 28000, crewCount: 20, evasiveUses: 2, driveOk: false, structuralStrain: 2.0, needsRepair: true, crewIncapacitated: true, crewGLoad: 1.8, needsMedical: true },
    { id: 'nocrew', side: 0, cls: 2, tonnes: 28000, crewCount: 0, isDrone: false, crewKind: 'human' },
  ], { seed: 22 });

  // Routine snapshot update driveOk:true must NOT undo deterministic drive failure while strained.
  stepTracking(stSep, 0, { s1: { driveOk: true } });
  assert.equal(stSep.ships.s1.driveOk, false, 'driveOk:true must be ignored while structuralStrain >= driveFailStrain');

  // Order 1: medical alone cannot fix drive; repair alone cannot cure crew.
  applyCare(stSep, 's1', { medical: true });
  assert.equal(stSep.ships.s1.driveOk, false);
  assert.equal(stSep.ships.s1.structuralStrain, 2.0);
  assert.equal(stSep.ships.s1.driveHeat, 1.0);
  assert.equal(stSep.ships.s1.evasiveUses, 2, 'evasiveUses must not reset while drive is offline');

  applyCare(stSep, 's2', { repaired: true });
  assert.equal(stSep.ships.s2.crewIncapacitated, true);
  assert.equal(stSep.ships.s2.crewGLoad, 1.4);
  assert.equal(stSep.ships.s2.stationEfficiency, 0.4);
  assert.equal(stSep.ships.s2.evasiveUses, 2, 'evasiveUses must not reset while crew is incapacitated');

  // Both care orders reset evasiveUses ONLY once both repair and medical clear.
  applyCare(stSep, 'm1', { repaired: true });
  assert.equal(stSep.ships.m1.evasiveUses, 2);
  applyCare(stSep, 'm1', { medical: true });
  assert.equal(stSep.ships.m1.evasiveUses, 0);

  applyCare(stSep, 'm2', { medical: true });
  assert.equal(stSep.ships.m2.evasiveUses, 2);
  applyCare(stSep, 'm2', { repaired: true });
  assert.equal(stSep.ships.m2.evasiveUses, 0);

  // maxIncomingTrack and ALL canEmergencyEvade rejection gates.
  stSep.trackLock.f.nocrew = 0.95;
  const inc = maxIncomingTrack(stSep, 'nocrew');
  assert.equal(inc.trackLock, 0.95);
  assert.equal(inc.gateRead, 3);
  assert.equal(inc.by, 'f');
  assert.equal(canEmergencyEvade(stSep, 'nocrew').ok, false, 'zero-crew non-drone must be rejected');
  assert.equal(canEmergencyEvade(stSep, 's1').ok, false, 'low incoming track must be rejected');
  stSep.trackLock.f.s1 = 0.95;
  assert.equal(canEmergencyEvade(stSep, 's1').ok, false, 'offline drive must be rejected');
  stSep.ships.s1.driveOk = true;
  stSep.ships.s1.evasiveCooldown = 1.0;
  assert.equal(canEmergencyEvade(stSep, 's1').ok, false, 'active cooldown must be rejected');
  stSep.ships.s1.evasiveCooldown = 0;
  stSep.ships.s1.alive = false;
  assert.equal(canEmergencyEvade(stSep, 's1').ok, false, 'dead ship must be rejected');
  stSep.ships.s1.alive = true;
  assert.equal(canEmergencyEvade(stSep, 's1').ok, true);

  const bioRes = triggerEmergencyEvade(st, 'bio');
  assert.ok(bioRes.crewGLoad < ev1.crewGLoad);
  assert.equal(bioRes.bioStress, bioRes.crewGLoad);
  assert.ok(bioRes.bioStress > 0);
  const bioCare = applyCare(st, 'bio', { medical: true });
  assert.equal(bioCare.bioStress, 0);

  // Initial crewGLoad: 2.0 derives crewIncapacitated=true and capped stationEfficiency.
  const stInitG = createTracker([
    { id: 'f', side: 1, cls: 2, tonnes: 28000, p: [4000, 0, 0] },
    { id: 'hg', side: 0, cls: 2, tonnes: 28000, crewGLoad: 2.0 },
    { id: 'str', side: 0, cls: 2, tonnes: 28000, structuralStrain: 2.0 },
    { id: 'dead', side: 0, cls: 2, tonnes: 28000, alive: false, hull: 0, p: [1, 2, 3] },
  ], { seed: 39 });
  assert.equal(stInitG.ships.hg.crewIncapacitated, true);
  assert.equal(stInitG.ships.str.driveOk, false, 'normShip must derive driveOk=false when structuralStrain >= driveFailStrain');
  assert.ok(stInitG.ships.hg.stationEfficiency < 1);
  // Routine crewIncapacitated:false snapshot must NOT revive an incapacitated crew while crewGLoad >= gIncapThreshold.
  stepTracking(stInitG, 0, {
    hg: { crewCount: 0, captainSkill: 4, crewIncapacitated: false },
    dead: { p: [9, 8, 7], v: [10, 20, 30] },
  });
  assert.equal(stInitG.ships.hg.crewCount, 0);
  assert.equal(stInitG.ships.hg.captainSkill, 4);
  assert.equal(stInitG.ships.hg.crewIncapacitated, true, 'routine update must not clear G-load incapacitation');
  assert.deepEqual(stInitG.ships.dead.p, [9, 8, 7]);
  assert.deepEqual(stInitG.ships.dead.v, [10, 20, 30]);
  applyCare(stInitG, 'hg', { medical: true });
  assert.ok(stInitG.ships.hg.crewGLoad < DEFAULTS.gIncapThreshold);
  assert.equal(stInitG.ships.hg.crewIncapacitated, false, 'medical care below threshold must clear incapacitation');
  for (const id of ['dig', 'drn']) {
    const r = triggerEmergencyEvade(st, id);
    assert.ok(r.ok && !r.cradleLinted && r.crewGLoad === 0 && !r.incapacitated);
    assert.equal(st.ships[id].needsMedical, false);
    // Repeat burn on drone/digital must deal 0 hull damage (heat + strain only) while still failing drive at threshold.
    st.ships[id].evasiveCooldown = 0;
    st.trackLock.foe[id] = 0.95;
    const hullBefore = st.ships[id].hull;
    const r2 = triggerEmergencyEvade(st, id);
    assert.ok(r2.ok && r2.hullDamage === 0 && st.ships[id].hull === hullBefore, `${id} repeat burn must not shear hull`);
    // Partial repair on drone/digital at strain=3.0 must NOT bypass driveFailStrain.
    st.ships[id].structuralStrain = 3.0;
    st.ships[id].driveOk = false;
    st.ships[id].needsRepair = true;
    const p1 = applyCare(st, id, { repaired: true });
    assert.equal(st.ships[id].driveOk, false, `${id} partial repair must keep driveOk=false`);
    assert.equal(st.ships[id].needsRepair, true, `${id} partial repair must keep needsRepair=true`);
    assert.ok(p1.evasiveUses > 0, `${id} partial repair must not reset evasiveUses`);
    const p2 = applyCare(st, id, { repaired: true });
    assert.equal(st.ships[id].driveOk, true, `${id} second repair must restore driveOk`);
    assert.equal(st.ships[id].needsRepair, false, `${id} second repair must clear needsRepair`);
    assert.equal(p2.evasiveUses, 0, `${id} cleared repair must reset evasiveUses`);
  }

  // Passive driveHeat cooling and overheat gate (>= 1.8).
  const stHeat = createTracker([
    { id: 'foe', side: 1, cls: 2, tonnes: 28000, p: [4000, 0, 0] },
    { id: 'hot', side: 0, cls: 2, tonnes: 28000, driveHeat: 1.9 },
  ], { seed: 40 });
  stHeat.trackLock.foe.hot = 0.95;
  assert.equal(canEmergencyEvade(stHeat, 'hot').ok, false, 'overheated drive must reject evade');
  stepTracking(stHeat, 4.0, {});
  assert.ok(stHeat.ships.hot.driveHeat < 1.8, `driveHeat must passively cool (${stHeat.ships.hot.driveHeat})`);
  assert.equal(canEmergencyEvade(stHeat, 'hot').ok, true, 'cooled drive must allow evade');

  // Residual strain after repair: 3 un-cared drone burns (~2.50) -> 1 repair leaves ~1.50
  // which cannot absorb one more normal burn (+0.45 >= 1.5), so needsRepair stays true and evasiveUses > 0.
  const stRes = createTracker([
    { id: 'foe', side: 1, cls: 2, tonnes: 28000, p: [4000, 0, 0] },
    { id: 'd3', side: 0, cls: 0, tonnes: 180, crewCount: 0, isDrone: true, p: [0, 0, 0], v: [0, 0, 300] },
  ], { seed: 31 });
  for (let i = 0; i < 3; i++) {
    stRes.ships.d3.evasiveCooldown = 0;
    stRes.trackLock.foe.d3 = 0.95;
    assert.ok(triggerEmergencyEvade(stRes, 'd3').ok);
  }
  assert.ok(stRes.ships.d3.structuralStrain > 2.4 && stRes.ships.d3.structuralStrain < 2.6);
  assert.equal(stRes.ships.d3.hull, 1, 'drone repeat burns must deal 0 hull shear');
  assert.equal(stRes.ships.d3.driveOk, false, 'drone drive must still fail at driveFailStrain');
  const rc1 = applyCare(stRes, 'd3', { repaired: true });
  assert.equal(rc1.needsRepair, true, '1 repair after 3 drone burns must keep needsRepair=true');
  assert.ok(rc1.evasiveUses > 0, '1 repair after 3 drone burns must not reset evasiveUses');
  const rc2 = applyCare(stRes, 'd3', { repaired: true });
  assert.equal(rc2.needsRepair, false, '2nd repair must clear needsRepair');
  assert.equal(rc2.evasiveUses, 0, '2nd repair must reset evasiveUses');
  stRes.ships.d3.evasiveCooldown = 0;
  stRes.trackLock.foe.d3 = 0.95;
  assert.equal(triggerEmergencyEvade(stRes, 'd3').hazardous, false);
  assert.equal(stRes.ships.d3.driveOk, true, 'next normal burn after cleared care must not fail drive');

  // Pre-existing low stationEfficiency (0.4) must NOT be raised by a burn or medical care.
  const stEff = createTracker([
    { id: 'foe', side: 1, cls: 2, tonnes: 28000, p: [4000, 0, 0] },
    { id: 'low', side: 0, cls: 2, tonnes: 28000, crewCount: 20, stationEfficiency: 0.4, crewGLoad: 0.5 },
    { id: 'drnI', side: 0, cls: 0, tonnes: 180, isDrone: true, crewIncapacitated: true },
    { id: 'digI', side: 0, cls: 2, tonnes: 28000, crewKind: 'digital', crewIncapacitated: true },
  ], { seed: 33 });
  stEff.trackLock.foe.low = 0.95;
  stEff.trackLock.foe.drnI = 0.95;
  stEff.trackLock.foe.digI = 0.95;
  assert.ok(triggerEmergencyEvade(stEff, 'low').ok);
  assert.ok(stEff.ships.low.stationEfficiency <= 0.4, `burn must not raise efficiency (${stEff.ships.low.stationEfficiency})`);
  applyCare(stEff, 'low', { medical: true });
  assert.ok(stEff.ships.low.stationEfficiency <= 0.4, `medical care must not raise base efficiency (${stEff.ships.low.stationEfficiency})`);
  assert.equal(stEff.ships.drnI.crewIncapacitated, false);
  assert.equal(stEff.ships.digI.crewIncapacitated, false);
  assert.equal(canEmergencyEvade(stEff, 'drnI').ok, true);
  assert.equal(canEmergencyEvade(stEff, 'digI').ok, true);

  // Injured ship whose stationEfficiency (0.4) does NOT match G-derived (0.805) keeps base 0.4.
  const stInj = createTracker([
    { id: 'foe', side: 1, cls: 2, tonnes: 28000, p: [4000, 0, 0] },
    { id: 'inj', side: 0, cls: 2, tonnes: 28000, crewCount: 20, crewGLoad: 0.8, stationEfficiency: 0.4 },
    { id: 'haz', side: 0, cls: 2, tonnes: 28000, crewCount: 20, evasiveUses: 2, hull: 0.3, needsRepair: false, needsMedical: false },
  ], { seed: 34 });
  assert.equal(stInj.ships.inj.baseStationEfficiency, 0.4);
  applyCare(stInj, 'inj', { medical: true });
  assert.equal(stInj.ships.inj.stationEfficiency, 0.4);

  // canEmergencyEvade.hazardous must match triggerEmergencyEvade even when care flags are false,
  // and fatal repeat hull shear must report hull=0 and destroyed=true.
  stInj.trackLock.foe.haz = 0.95;
  const hChk = canEmergencyEvade(stInj, 'haz');
  assert.equal(hChk.ok, true);
  assert.equal(hChk.hazardous, true, 'pre-check hazardous must match evasiveUses + 1 > evasiveSafeUses');
  const hRes = triggerEmergencyEvade(stInj, 'haz');
  assert.equal(hRes.hazardous, true);
  assert.equal(hRes.hull, 0);
  assert.equal(hRes.destroyed, true);
  assert.equal(getTrackLock(stInj, 'foe', 'haz'), 0, 'destroyed ship locks must be cleared');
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
  const badCycles = JSON.parse(saveState(base)); delete badCycles.ships.a.tacticCycles;
  assert.equal(loadState(badCycles).ok, false);
  const badAccel = JSON.parse(saveState(base)); delete badAccel.ships.a.maxAccel;
  assert.equal(loadState(badAccel).ok, false);
  const badId = JSON.parse(saveState(base)); badId.ships.a.id = 'wrong';
  assert.equal(loadState(badId).ok, false);
  const badSelfScreen = JSON.parse(saveState(base)); badSelfScreen.ships.a.screeningFor = 'a';
  assert.equal(loadState(badSelfScreen).ok, false);
  const badEng = JSON.parse(saveState(base)); badEng.engaged.a = ['missing'];
  assert.equal(loadState(badEng).ok, false);
  const badEngSelf = JSON.parse(saveState(base)); badEngSelf.engaged.a = ['a'];
  assert.equal(loadState(badEngSelf).ok, false);
  const badLeadBool = JSON.parse(saveState(base)); delete badLeadBool.cfg.leadInheritVelocity;
  assert.equal(loadState(badLeadBool).ok, false);
  const badEvadeCount = JSON.parse(saveState(base)); badEvadeCount.evadeCount = 1.5;
  assert.equal(loadState(badEvadeCount).ok, false);
  const badMaxTurn = JSON.parse(saveState(base)); delete badMaxTurn.ships.a.maxTurn;
  assert.equal(loadState(badMaxTurn).ok, false);
  const badEvadeDir = JSON.parse(saveState(base)); badEvadeDir.ships.a.lastEvasiveDir = [1, 2];
  assert.equal(loadState(badEvadeDir).ok, false);
  const badSkill = JSON.parse(saveState(base)); badSkill.ships.a.captainSkill = 15;
  assert.equal(loadState(badSkill).ok, false);
  const badProtoScreen = JSON.parse(saveState(base)); badProtoScreen.ships.a.screeningFor = 'constructor';
  assert.equal(loadState(badProtoScreen).ok, false);
  const badProtoEng = JSON.parse(saveState(base)); badProtoEng.engaged.a = ['constructor'];
  assert.equal(loadState(badProtoEng).ok, false);
  const badDiffRange = JSON.parse(saveState(base)); badDiffRange.cfg.difficultyMin = 3; badDiffRange.cfg.difficultyMax = 1;
  assert.equal(loadState(badDiffRange).ok, false);
  const badDeadAlive = JSON.parse(saveState(base)); badDeadAlive.ships.a.alive = true; badDeadAlive.ships.a.hull = 0;
  assert.equal(loadState(badDeadAlive).ok, false);
  const badSkill6 = JSON.parse(saveState(base)); badSkill6.ships.a.captainSkill = 6;
  assert.equal(loadState(badSkill6).ok, false);
  const badCrewKind = JSON.parse(saveState(base)); badCrewKind.ships.a.crewKind = 'bogus';
  assert.equal(loadState(badCrewKind).ok, false);
  const badDrnIncap = JSON.parse(saveState(createTracker([{ id: 'd', side: 0, isDrone: true }, { id: 'b', side: 1 }], { seed: 1 })));
  badDrnIncap.ships.d.crewIncapacitated = true;
  assert.equal(loadState(badDrnIncap).ok, false);
  const badBaseEff = JSON.parse(saveState(base)); badBaseEff.ships.a.baseStationEfficiency = 2;
  assert.equal(loadState(badBaseEff).ok, false);
  assert.throws(() => createTracker([{ id: '__proto__', side: 0 }, { id: 'b', side: 1 }]), /unsafe ship id/);
  assert.throws(() => createTracker([{ id: 'toString', side: 0 }, { id: 'b', side: 1 }]), /unsafe ship id/);
  const stNorm = createTracker([
    { id: 'n1', side: NaN, cls: -2, lastEvasiveAccel: -10, role: 123 },
    { id: 'n2', side: 1 },
  ], { seed: 55 });
  assert.equal(stNorm.ships.n1.side, 0);
  assert.equal(stNorm.ships.n1.cls, 1);
  assert.equal(stNorm.ships.n1.lastEvasiveAccel, 0);
  assert.equal(typeof stNorm.ships.n1.role, 'string');
  assert.equal(loadState(saveState(stNorm)).ok, true);
  assert.throws(() => stepTracking(stNorm, 1e9, {}), RangeError);
  const badLastAcc = JSON.parse(saveState(base)); delete badLastAcc.ships.a.lastEvasiveAccel;
  assert.equal(loadState(badLastAcc).ok, false);
  const badSelfLock = JSON.parse(saveState(base)); badSelfLock.trackLock.a.a = 0.2;
  assert.equal(loadState(badSelfLock).ok, false);
  const badExtraRow = JSON.parse(saveState(base)); badExtraRow.trackLock.extra = {};
  assert.equal(loadState(badExtraRow).ok, false);
  const badExtraEng = JSON.parse(saveState(base)); badExtraEng.engaged.extra = null;
  assert.equal(loadState(badExtraEng).ok, false);
  const badStrainCap = JSON.parse(saveState(base)); badStrainCap.ships.a.structuralStrain = 5;
  assert.equal(loadState(badStrainCap).ok, false);
  const badDriveStrain = JSON.parse(saveState(base)); badDriveStrain.ships.a.structuralStrain = 2.0; badDriveStrain.ships.a.driveOk = true;
  assert.equal(loadState(badDriveStrain).ok, false);
  const badGIncap = JSON.parse(saveState(base)); badGIncap.ships.a.crewGLoad = 2.0; badGIncap.ships.a.crewIncapacitated = false;
  assert.equal(loadState(badGIncap).ok, false);
  const badVtolFlag = JSON.parse(saveState(base)); badVtolFlag.ships.a.hasVtol = 'yes';
  assert.equal(loadState(badVtolFlag).ok, false);
  const badVtolCd = JSON.parse(saveState(base)); badVtolCd.ships.a.vtolCooldown = -1;
  assert.equal(loadState(badVtolCd).ok, false);
  assert.equal(loadState('bad').ok, false);
});

test('firing-solution: Firing Solution / SOLUTION FOUND labels and VTOL lateral vector-snap rules', () => {
  assert.equal(SOLUTION_LABELS.meterName, 'Firing Solution');
  assert.equal(SOLUTION_LABELS.lockedText, 'SOLUTION FOUND');

  const mLow = trackArcMetrics(0.4, 0.2, false);
  assert.equal(mLow.label, 'Firing Solution');
  assert.equal(mLow.solutionFound, false);
  assert.equal(mLow.statusText, 'Firing Solution');
  assert.equal(mLow.enemySolutionFound, false);

  const mHigh = trackArcMetrics(0.9, 0.88, true);
  assert.equal(mHigh.solutionFound, true);
  assert.equal(mHigh.statusText, 'SOLUTION FOUND');
  assert.equal(mHigh.enemySolutionFound, true);

  const st = createTracker([
    { id: 'foe', side: 1, cls: 2, tonnes: 22000, p: [6000, 0, 0], n: [-1, 0, 0] },
    { id: 'vtol', side: 0, cls: 1, tonnes: 1400, radius: 75, maxAccel: 38, hasVtol: true, p: [0, 0, 0], v: [100, 0, 0], n: [1, 0, 0], up: [0, 1, 0] },
    { id: 'fixed', side: 0, cls: 1, tonnes: 1400, radius: 75, maxAccel: 38, hasVtol: false, p: [0, 200, 0], v: [100, 0, 0], n: [1, 0, 0], up: [0, 1, 0] },
    { id: 'digVtol', side: 0, cls: 2, tonnes: 5500, crewKind: 'digital', hasVtol: true, p: [0, -200, 0], n: [1, 0, 0], up: [0, 1, 0] },
  ], { seed: 77 });

  // openFiringSolution / evaluateSolution report SOLUTION FOUND once trackLock >= threshold.
  st.trackLock.vtol.foe = 0.5;
  const wAcq = openFiringSolution(st, 'vtol', 'foe');
  assert.equal(wAcq.ok, true);
  assert.equal(wAcq.label, 'Firing Solution');
  assert.equal(wAcq.solutionFound, false);
  assert.equal(wAcq.statusText, 'Firing Solution');
  assert.equal(evaluateSolution(wAcq, wAcq.idealT).statusText, 'Firing Solution');

  st.trackLock.vtol.foe = 0.92;
  const wLock = openFiringSolution(st, 'vtol', 'foe');
  assert.equal(wLock.solutionFound, true);
  assert.equal(wLock.statusText, 'SOLUTION FOUND');
  assert.equal(evaluateSolution(wLock, wLock.idealT).solutionFound, true);
  assert.equal(evaluateSolution(wLock, wLock.idealT).statusText, 'SOLUTION FOUND');

  // Non-VTOL ship must be rejected.
  assert.equal(canVtolSnap(st, 'fixed').ok, false);
  assert.equal(triggerVtolSnap(st, 'fixed', 'port').ok, false);

  // VTOL port snap preserves bow heading exactly while applying perpendicular velocity impulse
  // and bleeding hostile Track Lock at 1.6x normal maneuver bleed.
  st.trackLock.foe.vtol = 0.80;
  const bowBefore = st.ships.vtol.n.slice();
  const snap = triggerVtolSnap(st, 'vtol', 'port');
  assert.equal(snap.ok, true);
  assert.equal(snap.bowLocked, true);
  assert.deepEqual(st.ships.vtol.n, bowBefore, 'bow heading must stay strictly locked on target');
  // Port of bow=[1,0,0], up=[0,1,0] is up x bow = [0,0,-1].
  assert.ok(Math.abs(snap.snapDir[0]) < 1e-6 && Math.abs(Math.abs(snap.snapDir[2]) - 1) < 1e-6);
  assert.ok(Math.abs(st.ships.vtol.v[2]) > 20, 'lateral deltaV must be applied');
  assert.equal(st.ships.vtol.v[0], 100, 'forward velocity must remain intact on port snap');
  const expectedBleed = DEFAULTS.maneuverBleedFrac * DEFAULTS.vtolSnapBleedMul;
  assert.ok(Math.abs(snap.bleedFrac - expectedBleed) < 1e-9);
  assert.ok(st.trackLock.foe.vtol < 0.80 * (1 - DEFAULTS.maneuverBleedFrac), 'VTOL snap must bleed enemy lock faster than normal jink');
  assert.ok(st.ships.vtol.driveHeat > 0 && st.ships.vtol.structuralStrain > 0 && st.ships.vtol.crewGLoad > 0);
  // Cooldown blocks immediate second snap.
  assert.equal(canVtolSnap(st, 'vtol').ok, false);

  // Digital Congress VTOL ship takes zero crewGLoad (heat & gimbal strain still apply).
  const digSnap = triggerVtolSnap(st, 'digVtol', 'brake');
  assert.equal(digSnap.ok, true);
  assert.equal(digSnap.crewGLoad, 0);
  assert.ok(digSnap.driveHeat > 0 && digSnap.structuralStrain > 0);
  assert.deepEqual(digSnap.snapDir, [-1, 0, 0], 'reverse vector brake fires along -bow while keeping bow locked');
  assert.deepEqual(st.ships.digVtol.n, [1, 0, 0]);

  // Save/load round-trip preserves hasVtol & vtolCooldown and advances cooldown deterministically.
  const loaded = loadState(saveState(st));
  assert.equal(loaded.ok, true, loaded.reason);
  assert.equal(loaded.state.ships.vtol.hasVtol, true);
  assert.equal(loaded.state.ships.vtol.vtolCooldown, st.ships.vtol.vtolCooldown);
  stepTracking(st, DEFAULTS.vtolSnapCooldownSec, {});
  stepTracking(loaded.state, DEFAULTS.vtolSnapCooldownSec, {});
  assert.equal(st.ships.vtol.vtolCooldown, 0);
  assert.equal(canVtolSnap(st, 'vtol').ok, true);
  assert.equal(saveState(st), saveState(loaded.state));

  // Random window bearing regeneration: consecutive windows jump >= 1.1 rad around the circle and needles converge only at idealT.
  const weapons = [
    { id: 'rail', harm: 1.35, speed: 9000 },
    { id: 'lance', harm: 1.25, speed: 12000 },
    { id: 'beam', harm: 1.0, speed: 14000 },
    { id: 'missiles', harm: 1.15, speed: 3500 },
  ];
  let prevZ = null;
  for (let k = 0; k < 8; k++) {
    const win = openFiringSolution(st, 'vtol', 'foe', weapons);
    assert.equal(win.ok, true);
    assert.equal(win.windowAngle, win.zone);
    assert.ok(win.zone >= 0 && win.zone < Math.PI * 2);
    if (prevZ !== null) {
      let d = win.zone - prevZ;
      d -= Math.PI * 2 * Math.round(d / (Math.PI * 2));
      assert.ok(Math.abs(d) >= 1.1 - 1e-6, `window bearing jump too small: ${Math.abs(d)}`);
    }
    prevZ = win.zone;
    // All 4 weapons have distinct angular speeds (differential Vernier, never equidistant locked ticks).
    assert.equal(new Set(win.speed.map((s) => s.toFixed(6))).size, 4);
    // At idealT, every needle sits at win.zone and is inside the caliper gate.
    for (let i = 0; i < 4; i++) {
      const atBest = needleAngleAt(win, i, win.idealT);
      assert.equal(atBest.inside, true);
      assert.ok(Math.abs(atBest.offset) < 1e-9);
    }
    // Full sweep over [0, win.end]: all 4 needles sit inside together ONLY near idealT.
    for (let t = 0; t <= win.end + 1e-9; t += 0.1) {
      const allIn = weapons.every((_, i) => needleAngleAt(win, i, t).inside);
      if (Math.abs(t - win.idealT) > 0.45) {
        assert.equal(allIn, false, `all needles converged away from idealT at t=${t.toFixed(2)} vs idealT=${win.idealT.toFixed(2)}`);
      }
    }
    assert.equal(needleAngleAt(win, 0, NaN), null, 'non-finite T must return null');
    assert.equal(needleAngleAt(win, 0, undefined), null, 'undefined T must return null');
  }
  // Explicit lower opts.windowSeq must not rewind state.windowSeq.
  const seqBefore = st.windowSeq;
  openFiringSolution(st, 'vtol', 'foe', weapons, { windowSeq: 1 });
  assert.equal(st.windowSeq, seqBefore, 'explicit lower opts.windowSeq must not rewind state.windowSeq');

  // Post-open save/load round-trip preserves windowSeq & lastWindowAngle and matches uninterrupted continuation.
  const savedAfter = saveState(st);
  const reloadedAfter = loadState(savedAfter);
  assert.equal(reloadedAfter.ok, true, reloadedAfter.reason);
  assert.equal(reloadedAfter.state.windowSeq, st.windowSeq);
  assert.equal(reloadedAfter.state.ships.vtol.lastWindowAngle, st.ships.vtol.lastWindowAngle);
  const nextOrig = openFiringSolution(st, 'vtol', 'foe', weapons);
  const nextReload = openFiringSolution(reloadedAfter.state, 'vtol', 'foe', weapons);
  assert.equal(nextReload.zone, nextOrig.zone);
  assert.equal(nextReload.windowSeq, nextOrig.windowSeq);
  assert.deepEqual(nextReload.speed, nextOrig.speed);

  const badZ = JSON.parse(savedAfter);
  badZ.ships.vtol.lastWindowAngle = 9.5;
  const badZRes = loadState(badZ);
  assert.equal(badZRes.ok, false);
  assert.match(badZRes.reason, /lastWindowAngle/);
  const badSeq = JSON.parse(savedAfter);
  badSeq.windowSeq = -1;
  const badSeqRes = loadState(badSeq);
  assert.equal(badSeqRes.ok, false);
  assert.match(badSeqRes.reason, /windowSeq/);
  const hugeSeq = JSON.parse(savedAfter);
  hugeSeq.windowSeq = 2147483648;
  const hugeSeqRes = loadState(hugeSeq);
  assert.equal(hugeSeqRes.ok, false);
  assert.match(hugeSeqRes.reason, /windowSeq/);
});
