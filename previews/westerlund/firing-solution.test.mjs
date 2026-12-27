// Tests for firing-solution.js (Option 1 REC):
// Track Lock mapped to gate.js read (0..3), physics-based tracking difficulty,
// per-weapon shooter-frame intercept lead with reachability & subsystem precision bonus,
// dt-independent maneuver energy accumulation & hold (60 Hz vs 1 s equivalence),
// explicit targets: [] vs null, fighter screening control, deterministic Cradle / Emergency Evasive
// (zero RNG fatality, drone/digital exemption, bio G tolerance, applyCare),
// and 1,000-seed determinism + strict loadState validation.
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

test('firing-solution: gate.js read mapping, per-weapon lead, unreachable withholding, and subsystem precision', () => {
  const shooter = { p: [0, 0, 0], v: [0, 500, 0] };
  const target = { p: [8000, 1000, 0], v: [200, -100, 50], a: [10, -25, 12], radius: 40 };
  const low = projectTarget(shooter, target, 4000, 0.0);
  const high = projectTarget(shooter, target, 4000, 1.0);
  assert.ok(high.reachable && low.reachable);
  assert.ok(high.leadError < low.leadError);
  assert.equal(high.leadError, 0);
  assert.ok(high.precisionFactor > low.precisionFactor);
  assert.equal(high.projectedPath.length, DEFAULTS.leadPathSamples + 1);

  // Unreachable target sets reachable=false and precisionFactor=0.
  const far = projectTarget({ p: [0, 0, 0] }, { p: [400000, 0, 0], v: [0, 0, 0], a: [0, 0, 0] }, 4000, 1.0);
  assert.equal(far.reachable, false);
  assert.equal(far.precisionFactor, 0);

  // Shooter velocity shifts aimPoint when inheritVelocity is true.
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
    { id: 'far', side: 1, cls: 3, tonnes: 120000, p: [400000, 0, 0] },
  ], { seed: 7 });
  for (let i = 0; i < 15; i++) stepTracking(st, 1, {});
  const lock = getTrackLock(st, 'me', 'foe');
  const gr = getGateRead(st, 'me', 'foe');
  assert.ok(lock > 0.4, `expected Track Lock > 0.4, got ${lock}`);
  assert.equal(gr.readLevel, lock * 3);
  assert.ok(gr.gateRead >= 1 && gr.gateRead <= 3);

  // trackArcMetrics reflects closing read arcs around the ship.
  const arcs = trackArcMetrics(lock, 0.8, true);
  assert.ok(arcs.arcRadius < DEFAULTS.readArcOuterRadius);
  assert.ok(arcs.arcRadius >= DEFAULTS.readArcInnerRadius);
  assert.equal(arcs.threatGateRead, Math.round(0.8 * 3));

  // Reject self/friendly targets.
  assert.equal(openFiringSolution(st, 'me', 'me').ok, false);
  assert.equal(openFiringSolution(st, 'me', 'ally').ok, false);

  // Mixed weapons filter null entries, preserve harm: 0, and compute per-weapon leads.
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
  assert.equal(wA.weapons[2].harm, 0, 'explicit harm: 0 must be preserved');
  assert.equal(wA.lead.tFlight, wB.lead.tFlight);
  assert.ok(wA.weaponLeads[0].tFlight < wA.weaponLeads[1].tFlight);

  // Unreachable window withholds hitBonus and subsystemPrecisionBonus.
  st.trackLock.me.far = 0.9;
  const wFar = openFiringSolution(st, 'me', 'far', [{ id: 'g', harm: 1, speed: 4000 }]);
  const eFar = evaluateSolution(wFar, wFar.idealT);
  assert.equal(eFar.reachable, false);
  assert.equal(eFar.hitBonus, 0);
  assert.equal(eFar.subsystemPrecisionBonus, 0);

  // Precision controls subsystemPrecisionBonus at equal Track Lock (no magic armor pen).
  const stPrec = createTracker([
    { id: 'me', side: 0, cls: 1, tonnes: 3500, p: [0, 0, 0], captainSkill: 2 },
    { id: 'calm', side: 1, cls: 2, tonnes: 20000, p: [4000, 0, 0], v: [0, 0, 0], a: [0, 0, 0] },
    { id: 'acc', side: 1, cls: 2, tonnes: 20000, p: [28000, 0, 0], v: [0, 0, 0], a: [0, 35, 0] },
  ], { seed: 9 });
  stPrec.trackLock.me.calm = 0.6;
  stPrec.trackLock.me.acc = 0.6;
  const wCalm = openFiringSolution(stPrec, 'me', 'calm', [{ id: 'g', harm: 1, speed: 4000 }]);
  const wAcc = openFiringSolution(stPrec, 'me', 'acc', [{ id: 'g', harm: 1, speed: 4000 }]);
  const eCalm = evaluateSolution(wCalm, wCalm.idealT);
  const eAcc = evaluateSolution(wAcc, wAcc.idealT);
  assert.ok(eCalm.perfect && eAcc.perfect);
  assert.equal('armorPenBonus' in eCalm, false, 'no magic armorPenBonus through continuous plate');
  assert.ok(eCalm.subsystemPrecisionBonus > eAcc.subsystemPrecisionBonus * 1.5);

  // Out-of-bounds clicks score zero.
  const early = evaluateSolution(wA, -0.5);
  const late = evaluateSolution(wA, wA.end + 1.0);
  assert.equal(early.outOfBounds, true);
  assert.equal(early.share, 0);
  assert.equal(late.outOfBounds, true);
  assert.equal(late.share, 0);

  // bestPass clamps to windowPasses - 1; distinct same-length ids produce distinct seeds.
  const st1 = createTracker([
    { id: 'me', side: 0, cls: 1, tonnes: 3500 },
    { id: 'foe', side: 1, cls: 2, tonnes: 20000 },
  ], { seed: 3, settings: { windowPasses: 1 } });
  const w1 = openFiringSolution(st1, 'me', 'foe', [{ id: 'g', harm: 1, speed: 8000 }]);
  assert.equal(w1.bestPass, 0);
  assert.ok(w1.idealT <= w1.end);

  const stIds = createTracker([
    { id: 'sw0', side: 0, cls: 0, tonnes: 900 },
    { id: 'sw1', side: 0, cls: 0, tonnes: 900 },
    { id: 'cap', side: 1, cls: 3, tonnes: 120000 },
  ], { seed: 5 });
  const ws0 = openFiringSolution(stIds, 'sw0', 'cap', [{ id: 'a', harm: 1, speed: 5000 }, { id: 'b', harm: 1, speed: 7000 }, { id: 'c', harm: 1, speed: 9000 }]);
  const ws1 = openFiringSolution(stIds, 'sw1', 'cap', [{ id: 'a', harm: 1, speed: 5000 }, { id: 'b', harm: 1, speed: 7000 }, { id: 'c', harm: 1, speed: 9000 }]);
  assert.ok(ws0.idealT !== ws1.idealT || ws0.speed.some((v, idx) => v !== ws1.speed[idx]));
});

test('firing-solution: physics-based tracking difficulty, dt-independent maneuver bleed, and dt=0 updates', () => {
  // Large sensor-equipped capital tracks BETTER than a tiny fighter at identical kinematics.
  const cap = { id: 'cap', cls: 3, tonnes: 120000, radius: 110, p: [0, 0, 0], v: [0, 0, 0] };
  const fgt = { id: 'fgt', cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [0, 0, 0], v: [0, 0, 0] };
  const slowTarget = { id: 'slow', cls: 3, tonnes: 120000, radius: 110, p: [5000, 0, 0], v: [10, 0, 0], a: [0, 0, 0] };
  const agileTarget = { id: 'ag', cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [2000, 0, 0], v: [0, 320, 0], a: [0, 0, 60] };
  assert.ok(trackingDifficulty(cap, slowTarget) > trackingDifficulty(fgt, slowTarget), 'larger sensor ship tracks better');
  assert.ok(trackingDifficulty(cap, slowTarget) > trackingDifficulty(cap, agileTarget) * 2.5, 'high omega/lat-accel/small radius is harder to track');

  // dt=0 still applies immediate state updates (alive, hull, targets).
  const st0 = createTracker([
    { id: 'a', side: 0, cls: 1, tonnes: 3500 },
    { id: 'b', side: 1, cls: 1, tonnes: 3500 },
  ], { seed: 4 });
  stepTracking(st0, 0, { a: { targets: ['b'] }, b: { alive: false, hull: 0 } });
  assert.equal(st0.ships.b.alive, false);
  assert.equal(st0.ships.b.hull, 0);
  assert.deepEqual(st0.engaged.a, []); // b died so filtered out

  // Coarse (dt=1.0) vs fine (60 Hz) abrupt jink BOTH shed Track Lock below 0.8 and agree closely.
  const mk = () => {
    const s = createTracker([
      { id: 'obs', side: 0, cls: 2, tonnes: 30000, p: [0, 0, 0] },
      { id: 'tgt', side: 1, cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [4000, 0, 0], a: [0, 0, 0], predictability: 0.9 },
    ], { seed: 13 });
    s.trackLock.obs.tgt = 0.8;
    return s;
  };
  const sCoarse = mk();
  const sFine = mk();
  stepTracking(sCoarse, 1.0, { tgt: { a: [0, 25, 0] } });
  stepTracking(sFine, 1 / 60, { tgt: { a: [0, 25, 0] } });
  for (let i = 1; i < 60; i++) stepTracking(sFine, 1 / 60, {});
  assert.ok(getTrackLock(sCoarse, 'obs', 'tgt') < 0.8, `coarse jink must drop Track Lock (got ${getTrackLock(sCoarse, 'obs', 'tgt')})`);
  assert.ok(getTrackLock(sFine, 'obs', 'tgt') < 0.8, `fine jink must drop Track Lock (got ${getTrackLock(sFine, 'obs', 'tgt')})`);
  assert.ok(Math.abs(getTrackLock(sCoarse, 'obs', 'tgt') - getTrackLock(sFine, 'obs', 'tgt')) < 0.08,
    `coarse (${getTrackLock(sCoarse, 'obs', 'tgt')}) and fine (${getTrackLock(sFine, 'obs', 'tgt')}) must match within 0.08`);

  // Sustained 60 Hz turn (fighter maxTurn=2.8 rad/s -> 0.047 rad/frame) MUST shed Track Lock (no dead zone).
  const sTurn = mk();
  let ang = 0;
  for (let i = 0; i < 60; i++) {
    ang += 2.8 / 60;
    stepTracking(sTurn, 1 / 60, { tgt: { n: [Math.cos(ang), Math.sin(ang), 0] } });
  }
  assert.ok(getTrackLock(sTurn, 'obs', 'tgt') < 0.65, `sustained 60 Hz turn must shed Track Lock (got ${getTrackLock(sTurn, 'obs', 'tgt')})`);

  // Agile small ship sheds Track Lock faster than equally erratic large ship (both drop below 0.8!).
  const stSize = createTracker([
    { id: 'cap', side: 0, cls: 3, tonnes: 120000, p: [0, 0, 0] },
    { id: 'tiny', side: 1, cls: 0, tonnes: 180, radius: 14, isFighter: true, p: [4000, 0, 0], predictability: 0.1, maneuverHoldTimer: 1.5 },
    { id: 'huge', side: 1, cls: 3, tonnes: 120000, radius: 110, p: [4000, 0, 0], predictability: 0.1, maneuverHoldTimer: 1.5 },
  ], { seed: 14 });
  stSize.trackLock.cap.tiny = 0.8;
  stSize.trackLock.cap.huge = 0.8;
  stepTracking(stSize, 0.6, {});
  const lTiny = getTrackLock(stSize, 'cap', 'tiny');
  const lHuge = getTrackLock(stSize, 'cap', 'huge');
  assert.ok(lTiny < 0.8 && lHuge < 0.8, `both erratic targets must bleed below 0.8 (${lTiny}, ${lHuge})`);
  assert.ok(lTiny < lHuge, `tiny agile ship must shed lock faster than huge ship (${lTiny} < ${lHuge})`);

  // Rapid A/B/A/B tactic toggling yields diminishing grace so lock cannot be stalled forever.
  const stTog = createTracker([
    { id: 'obs', side: 0, cls: 2, tonnes: 30000 },
    { id: 'tog', side: 1, cls: 2, tonnes: 30000, tactic: 'a', captainSkill: 1 },
  ], { seed: 15 });
  stepTracking(stTog, 0.1, { tog: { tactic: 'b' } });
  const g1 = stTog.ships.tog.graceTimer;
  stepTracking(stTog, 2.2, { tog: { tactic: 'a' } });
  const g2 = stTog.ships.tog.graceTimer;
  stepTracking(stTog, 2.2, { tog: { tactic: 'b' } });
  const g3 = stTog.ships.tog.graceTimer;
  assert.ok(g2 < g1 && g3 < g2, `repeated tactic toggling must diminish grace (${g1} > ${g2} > ${g3})`);
});

test('firing-solution: resolved target lists (empty vs null, dedup), saturation, and screening control', () => {
  // Explicit targets: [] means disengaged (does NOT split observer attention); duplicates deduplicated.
  const stDis = createTracker([
    { id: 'cap', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0] },
    { id: 'sw0', side: 0, cls: 0, tonnes: 900, p: [4000, 0, 0] },
    ...Array.from({ length: 5 }, (_, i) => ({ id: `idle${i}`, side: 0, cls: 0, tonnes: 900, p: [5000, i * 200, 0] })),
  ], { seed: 17 });
  const stOne = createTracker([
    { id: 'cap', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0] },
    { id: 'sw0', side: 0, cls: 0, tonnes: 900, p: [4000, 0, 0] },
  ], { seed: 17 });
  const uDis = { cap: { targets: ['sw0'] }, sw0: { targets: ['cap', 'cap', 'cap'] } };
  for (let i = 0; i < 5; i++) uDis[`idle${i}`] = { targets: [] };
  for (let t = 0; t < 10; t++) {
    stepTracking(stDis, 0.5, uDis);
    stepTracking(stOne, 0.5, { cap: { targets: ['sw0'] }, sw0: { targets: ['cap'] } });
  }
  assert.ok(Math.abs(getTrackLock(stDis, 'cap', 'sw0') - getTrackLock(stOne, 'cap', 'sw0')) < 1e-6,
    'disengaged hostiles and duplicate target ids must not split observer lock');

  // Active 6 attackers targeting cap DO split cap's fire control even when cap targets only sw0.
  const stSix = createTracker([
    { id: 'cap', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0] },
    ...Array.from({ length: 6 }, (_, i) => ({ id: `sw${i}`, side: 0, cls: 0, tonnes: 900, p: [4000, i * 200, 0] })),
  ], { seed: 18 });
  const uSix = { cap: { targets: ['sw0'] } };
  for (let i = 0; i < 6; i++) uSix[`sw${i}`] = { targets: ['cap'] };
  for (let t = 0; t < 10; t++) stepTracking(stSix, 0.5, uSix);
  assert.ok(getTrackLock(stSix, 'cap', 'sw0') < getTrackLock(stOne, 'cap', 'sw0') * 0.72);

  // Screening boost applies ONLY against hostiles engaging the screened ship (not disengaged hostiles).
  const simScr = (mode, targetCap) => {
    const ships = [
      { id: 'cap', side: 1, cls: 3, tonnes: 120000, p: [0, 0, 0], captainSkill: 2 },
      { id: 'sw0', side: 0, cls: 0, tonnes: 900, p: [4000, 0, 0], captainSkill: 2 },
      ...Array.from({ length: 4 }, (_, i) => ({
        id: `fg${i}`, side: 1, cls: 0, tonnes: 180, isFighter: true,
        screeningFor: mode === 'screen' ? 'cap' : (mode === 'self' ? `fg${i}` : null),
        p: [1500, i * 200, 0],
      })),
    ];
    const st = createTracker(ships, { seed: 42 });
    for (let t = 0; t < 8; t++) {
      stepTracking(st, 0.5, {
        cap: { targets: ['sw0'] },
        sw0: { targets: targetCap ? ['cap'] : [] },
      });
    }
    return {
      capOnSw: getTrackLock(st, 'cap', 'sw0'),
      swOnCap: getTrackLock(st, 'sw0', 'cap'),
    };
  };
  const ctrl = simScr('control', true);
  const scr = simScr('screen', true);
  const selfScr = simScr('self', true);
  const dis = simScr('screen', false);
  assert.ok(scr.capOnSw > ctrl.capOnSw * 1.35, 'screening must boost lock vs attacking hostile');
  assert.ok(scr.swOnCap < ctrl.swOnCap, 'screening must reduce incoming lock on screened ship');
  assert.ok(Math.abs(selfScr.capOnSw - ctrl.capOnSw) < 1e-6, 'self-screening must be rejected');
  assert.ok(Math.abs(dis.capOnSw - simScr('control', false).capOnSw) < 1e-6, 'screen boost must not apply to disengaged hostile');
});

test('firing-solution: deterministic Cradle / Emergency Evasive (no RNG death, drone/digital exempt, bio tolerance)', () => {
  // Human ship: first burn safe + Lints modules; perpendicular to velocity; no teleport; no lingering s.a.
  const st = createTracker([
    { id: 'foe', side: 1, cls: 2, tonnes: 28000, p: [5000, 0, 0] },
    { id: 'hum', side: 0, cls: 2, tonnes: 28000, crewCount: 40, crewKind: 'human', p: [0, 0, 0], v: [0, 0, 300] },
    { id: 'bio', side: 0, cls: 2, tonnes: 28000, crewCount: 1, crewKind: 'bio', p: [0, 0, 0], v: [0, 0, 300] },
    { id: 'dig', side: 0, cls: 2, tonnes: 28000, crewCount: 1, crewKind: 'digital', p: [0, 0, 0], v: [0, 0, 300] },
    { id: 'drn', side: 0, cls: 0, tonnes: 180, crewCount: 0, isDrone: true, p: [0, 0, 0], v: [0, 0, 300] },
  ], { seed: 21 });

  assert.equal(canEmergencyEvade(st, 'hum').ok, false);
  for (const id of ['hum', 'bio', 'dig', 'drn']) st.trackLock.foe[id] = 0.9;

  const p0 = st.ships.hum.p.slice();
  const ev1 = triggerEmergencyEvade(st, 'hum');
  assert.ok(ev1.ok && ev1.cradleLinted && !ev1.hazardous && !ev1.driveFailed && !ev1.incapacitated);
  assert.ok(Math.abs(ev1.evadeDir[2]) < 1e-6, 'impulse must be perpendicular to velocity +Z');
  assert.deepEqual(st.ships.hum.p, p0, 'no position teleport');
  assert.deepEqual(st.ships.hum.a, [0, 0, 0], 'no lingering s.a to double-integrate');
  assert.equal(openFiringSolution(st, 'hum', 'foe').ok, false, 'Linted cradle blocks firing window during burn');
  assert.ok(maxIncomingTrack(st, 'hum').trackLock < 0.4);

  // Repeat un-cared burns on human ship deterministically injure crew, damage hull, fail drive, and incapacitate.
  st.ships.hum.evasiveCooldown = 0;
  st.trackLock.foe.hum = 0.95;
  const ev2 = triggerEmergencyEvade(st, 'hum');
  assert.ok(ev2.ok && ev2.hazardous && ev2.hullDamage > 0 && ev2.crewInjured && ev2.stationEfficiency < 1);
  st.ships.hum.evasiveCooldown = 0;
  st.trackLock.foe.hum = 0.95;
  const ev3 = triggerEmergencyEvade(st, 'hum');
  assert.ok(ev3.driveFailed && ev3.incapacitated);
  assert.equal(st.ships.hum.driveOk, false);
  assert.equal(st.ships.hum.crewIncapacitated, true);
  assert.equal(canEmergencyEvade(st, 'hum').ok, false);

  // Bio ship takes less G-load than human on first burn.
  const b1 = triggerEmergencyEvade(st, 'bio');
  assert.ok(b1.crewGLoad < ev1.crewGLoad);

  // Drone and digital Congress ships: ZERO crew G-load, zero medical need, never crew-incapacitated!
  for (const id of ['dig', 'drn']) {
    const r1 = triggerEmergencyEvade(st, id);
    assert.ok(r1.ok && !r1.cradleLinted && r1.crewGLoad === 0 && !r1.incapacitated);
    assert.equal(st.ships[id].needsMedical, false);
    assert.ok(r1.impulseAccel > ev1.impulseAccel * 1.2);
    // Repair alone clears drone/digital state completely.
    const c = applyCare(st, id, { repaired: true, medical: false });
    assert.equal(c.evasiveUses, 0);
    assert.equal(c.needsRepair, false);
  }

  // Human partial care does NOT reset evasiveUses; full care restores ship & crew.
  applyCare(st, 'hum', { repaired: true, medical: false });
  assert.equal(st.ships.hum.evasiveUses, 3);
  applyCare(st, 'hum', { repaired: true, medical: true });
  assert.equal(st.ships.hum.evasiveUses, 0);
  assert.equal(st.ships.hum.stationEfficiency, 1);
  assert.equal(st.ships.hum.crewIncapacitated, false);
  st.ships.hum.alive = false;
  assert.equal(applyCare(st, 'hum', { repaired: true, medical: true }).ok, false);
});

test('firing-solution: 1,000-seed determinism with cradle burns, finite JSON, and strict loadState validation', () => {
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
      s1.trackLock.b.a = 0.9;
      s2.trackLock.b.a = 0.9;
      triggerEmergencyEvade(s1, 'a');
      triggerEmergencyEvade(s2, 'a');
    }
    const mid = loadState(saveState(s2));
    assert.ok(mid.ok, mid.reason);
    const s2r = mid.state;
    stepTracking(s1, 0.8, {});
    stepTracking(s2r, 0.8, {});
    assert.equal(saveState(s1), saveState(s2r), `seed ${seed} diverged after save/load`);
    if (seed <= 50) assertFinite(s1, `seed${seed}`);
  }
  assert.equal(loadState('bad').ok, false);
  assert.equal(loadState({ v: 99 }).ok, false);
  assert.equal(loadState({ v: 1, t: 0, seed: 1, evadeCount: 0, ships: {}, order: [], trackLock: {}, cfg: {}, engaged: {} }).ok, false);
  assert.equal(loadState({
    v: 1, t: 0, seed: 1, evadeCount: 0,
    cfg: { ...DEFAULTS },
    ships: { a: { p: [NaN, 0, 0], v: [0, 0, 0], a: [0, 0, 0], n: [1, 0, 0], up: [0, 1, 0] } },
    order: ['a'], trackLock: { a: {} }, engaged: { a: null },
  }).ok, false);
  assert.equal(loadState({
    v: 1, t: 0, seed: 1, evadeCount: 0,
    cfg: { ...DEFAULTS },
    ships: { a: { p: [0, 0, 0], v: [0, 0, 0], a: [0, 0, 0], n: [1, 0, 0], up: [0, 1, 0] } },
    order: ['a'], trackLock: { a: { missing: 0.5 } }, engaged: { a: null },
  }).ok, false);
});
