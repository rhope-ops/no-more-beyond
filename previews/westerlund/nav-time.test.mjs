// Tests for pure time dilation controller (nav-time.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, createTimeState, stepTime, acknowledge, setCruiseScale, setPaused, serialize, restore } from './nav-time.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function countSlopeFlips(scales, eps = 1e-4) {
  let flips = 0;
  let lastDir = 0;
  for (let i = 1; i < scales.length; i++) {
    const d = Math.log(scales[i]) - Math.log(scales[i - 1]);
    if (Math.abs(d) < eps) continue;
    const dir = d > 0 ? 1 : -1;
    if (lastDir !== 0 && dir !== lastDir) flips++;
    lastDir = dir;
  }
  return flips;
}

test('nav-time: quiet flight ramps smoothly to cruise scale and ignores familiar objects', () => {
  let st = createTimeState({ cruiseScale: 600, initialScale: 1 });
  const scales = [st.scale];
  for (let i = 0; i < 80; i++) {
    const r = stepTime(st, 0.05, [{ id: 'buoy-home', kind: 'familiar' }]);
    assert.ok(r.simDt >= 0 && r.state.simTime > st.simTime);
    const dLog = Math.abs(Math.log(r.scale / st.scale)) / 0.05;
    assert.ok(dLog <= DEFAULTS.speedUpRate + 1e-5, `jump up: ${dLog}`);
    st = r.state;
    scales.push(st.scale);
  }
  assert.ok(Math.abs(st.scale - 600) < 1e-3, `did not reach cruise: ${st.scale}`);
  assert.equal(countSlopeFlips(scales), 0);
});

test('nav-time: single anomaly slows smoothly, never traps forever, and speeds back up', () => {
  let st = createTimeState({ cruiseScale: 600 });
  const anomaly = [{ id: 'anom-1', kind: 'anomaly' }];
  let minSeen = Infinity;
  let sawExpired = false;
  const scales = [st.scale];

  for (let i = 0; i < 360; i++) {
    const r = stepTime(st, 0.05, anomaly);
    assert.ok(r.simDt > 0 && Number.isFinite(r.simDt));
    const maxAllowedRate = r.scale < st.scale ? DEFAULTS.slowDownRate : DEFAULTS.speedUpRate;
    const dLog = Math.abs(Math.log(r.scale / st.scale)) / 0.05;
    assert.ok(dLog <= maxAllowedRate + 1e-4, `rate exceeded: ${dLog} > ${maxAllowedRate}`);
    minSeen = Math.min(minSeen, r.scale);
    if (r.expired.includes('anom-1')) sawExpired = true;
    st = r.state;
    scales.push(st.scale);
  }

  assert.ok(minSeen <= 1.6, `expected slow-down near 1.5x, saw ${minSeen}`);
  assert.ok(sawExpired, 'object must auto-expire after maxHoldRealSec');
  assert.ok(Math.abs(st.scale - 600) < 1e-2, `must recover to cruise after expiry, got ${st.scale}`);
  // Down once, then back up once -> at most 1 slope flip!
  assert.ok(countSlopeFlips(scales) <= 1, `unexpected oscillation: ${countSlopeFlips(scales)} flips`);
});

test('nav-time: acknowledge immediately releases hold smoothly, and escalation re-triggers cleanly (capped)', () => {
  let st = createTimeState({ cruiseScale: 600, maxEscalations: 2 });
  for (let i = 0; i < 20; i++) st = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'signal' }]).state;
  assert.ok(st.scale < 5);

  st = acknowledge(st, 'sig-1');
  for (let i = 0; i < 120; i++) st = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'signal' }]).state;
  assert.ok(st.scale > 590, `did not ramp up after ack: ${st.scale}`);

  // Escalation 1: signal (rank 3) -> anomaly (rank 4).
  let minEsc = Infinity;
  for (let i = 0; i < 30; i++) {
    const r = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'anomaly' }]);
    minEsc = Math.min(minEsc, r.scale);
    st = r.state;
  }
  assert.ok(minEsc < 2, `escalation 1 did not slow down: ${minEsc}`);
  st = acknowledge(st, 'sig-1');
  for (let i = 0; i < 120; i++) st = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'anomaly' }]).state;
  assert.ok(st.scale > 590);

  // Escalation 2: anomaly (rank 4) -> hostile (rank 6).
  minEsc = Infinity;
  for (let i = 0; i < 30; i++) {
    const r = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'hostile' }]);
    minEsc = Math.min(minEsc, r.scale);
    st = r.state;
  }
  assert.ok(minEsc < 2, `escalation 2 did not slow down: ${minEsc}`);
  assert.equal(st.known['sig-1'].escalations, 2);
  st = acknowledge(st, 'sig-1');
  for (let i = 0; i < 120; i++) st = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'hostile' }]).state;
  assert.ok(st.scale > 590);

  // Escalation 3 (past cap maxEscalations = 2): hostile (rank 6) -> hazard (rank 7) must NOT re-trigger.
  for (let i = 0; i < 20; i++) {
    const r = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'hazard' }]);
    assert.ok(r.scale > 590, `escalation past cap slowed time: ${r.scale}`);
    st = r.state;
  }
});

test('nav-time: same-rank re-encounter cooldown, hold reset after absence, and continuous presence', () => {
  const cfg = { cruiseScale: 600, maxHoldRealSec: 8, retriggerCooldownSimSec: 1800 };
  let st = createTimeState(cfg);
  // Hold hostile contact for 7.5 s (nearly expired), then leave.
  for (let i = 0; i < 150; i++) st = stepTime(st, 0.05, [{ id: 'p1', kind: 'hostile' }]).state;
  assert.ok(st.scale < 1.2);
  assert.ok(st.known.p1.holdRealUsed >= 7.4);

  // Leave range, then absence of 600 sim sec (< 1800 cooldown): hold budget must NOT reset yet.
  st = stepTime(st, 0.05, []).state;
  st = { ...st, simTime: st.simTime + 600, scale: 600, targetScale: 600 };
  const earlyReturn = stepTime(st, 0.05, [{ id: 'p1', kind: 'hostile' }]);
  assert.ok(earlyReturn.state.known.p1.holdRealUsed >= 7.4, 'hold should not reset before cooldown');
  assert.equal(earlyReturn.newlyDetected.length, 0);

  // Let it expire, leave sensor range, then wait past cooldown (1900 sim sec absent) and return at SAME rank.
  let st2 = earlyReturn.state;
  for (let i = 0; i < 20; i++) st2 = stepTime(st2, 0.05, [{ id: 'p1', kind: 'hostile' }]).state;
  assert.equal(st2.known.p1.expired, true);

  st2 = stepTime(st2, 0.05, []).state;
  st2 = { ...st2, simTime: st2.simTime + 1900, scale: 600, targetScale: 600 };
  const lateReturn = stepTime(st2, 0.05, [{ id: 'p1', kind: 'hostile' }]);
  assert.ok(lateReturn.newlyDetected.includes('p1'), 'same-rank re-encounter after cooldown must re-trigger');
  assert.equal(lateReturn.state.known.p1.expired, false);
  assert.ok(lateReturn.state.known.p1.holdRealUsed < 0.1, `hold should reset on cooldown, got ${lateReturn.state.known.p1.holdRealUsed}`);
  assert.ok(lateReturn.state.targetScale <= 1.01);

  // Continuously present cleared contact must NOT falsely trigger cooldown even when substep simDt > cooldown.
  let st3 = createTimeState({ cruiseScale: 3600, retriggerCooldownSimSec: 100 });
  st3 = stepTime(st3, 0.05, [{ id: 'stay-1', kind: 'signal' }]).state;
  st3 = acknowledge(st3, 'stay-1');
  for (let i = 0; i < 40; i++) {
    const r = stepTime(st3, 0.05, [{ id: 'stay-1', kind: 'signal' }]);
    assert.equal(r.newlyDetected.length, 0, 'continuously present acked contact re-triggered');
    st3 = r.state;
  }
});

test('nav-time: escalation while active renews hold budget and respects maxEscalations', () => {
  let st = createTimeState({ cruiseScale: 600, maxHoldRealSec: 8, maxEscalations: 1 });
  // Hold signal for 7.5 s (0.5 s left).
  for (let i = 0; i < 150; i++) st = stepTime(st, 0.05, [{ id: 'esc-1', kind: 'signal' }]).state;
  assert.ok(st.known['esc-1'].holdRealUsed >= 7.4);
  assert.equal(st.known['esc-1'].expired, false);

  // Escalate to hostile right before expiry: hold must renew to ~0 and stay active well past 1 s.
  const rEsc = stepTime(st, 0.05, [{ id: 'esc-1', kind: 'hostile' }]);
  assert.ok(rEsc.newlyDetected.includes('esc-1'));
  assert.ok(rEsc.state.known['esc-1'].holdRealUsed < 0.1);
  assert.equal(rEsc.state.known['esc-1'].escalations, 1);
  st = rEsc.state;
  for (let i = 0; i < 40; i++) st = stepTime(st, 0.05, [{ id: 'esc-1', kind: 'hostile' }]).state;
  assert.equal(st.known['esc-1'].expired, false, 'renewed hold expired too soon');
  assert.ok(st.scale < 1.2);

  // Second escalation past maxEscalations=1 while active must NOT renew hold.
  for (let i = 0; i < 100; i++) st = stepTime(st, 0.05, [{ id: 'esc-1', kind: 'hostile' }]).state;
  const usedBefore = st.known['esc-1'].holdRealUsed;
  const rCapped = stepTime(st, 0.05, [{ id: 'esc-1', kind: 'hazard' }]);
  assert.ok(rCapped.state.known['esc-1'].holdRealUsed > usedBefore, 'capped escalation wrongly reset hold');
});

test('nav-time: two close events do not fight or oscillate', () => {
  let st = createTimeState({ cruiseScale: 600 });
  const scales = [st.scale];

  // Event A enters, runs 1 s, leaves; 0.3 s later (inside 0.8 s hysteresis) Event B enters!
  for (let i = 0; i < 20; i++) {
    st = stepTime(st, 0.05, [{ id: 'ev-a', kind: 'wreck' }]).state;
    scales.push(st.scale);
  }
  for (let i = 0; i < 6; i++) {
    st = stepTime(st, 0.05, []).state;
    scales.push(st.scale);
  }
  for (let i = 0; i < 30; i++) {
    const r = stepTime(st, 0.05, [{ id: 'ev-b', kind: 'hostile' }]);
    st = r.state;
    scales.push(st.scale);
  }
  // Event B ends; wait through hysteresis + recovery.
  for (let i = 0; i < 120; i++) {
    st = stepTime(st, 0.05, []).state;
    scales.push(st.scale);
  }

  assert.ok(countSlopeFlips(scales) <= 2, `events fought each other: ${countSlopeFlips(scales)} flips`);
  assert.ok(st.scale > 590, `did not recover after both cleared: ${st.scale}`);

  // Simultaneous overlapping events with different severities: acknowledging lower keeps stronger active.
  let st2 = createTimeState({ cruiseScale: 600 });
  for (let i = 0; i < 25; i++) {
    st2 = stepTime(st2, 0.05, [{ id: 'ship-1', kind: 'ship' }, { id: 'haz-1', kind: 'hazard' }]).state;
  }
  assert.equal(st2.primaryId, 'haz-1');
  assert.ok(st2.scale <= 1.2);
  st2 = acknowledge(st2, 'ship-1');
  for (let i = 0; i < 10; i++) {
    st2 = stepTime(st2, 0.05, [{ id: 'ship-1', kind: 'ship' }, { id: 'haz-1', kind: 'hazard' }]).state;
  }
  assert.ok(st2.scale <= 1.2, 'stronger event must continue holding time');
  st2 = acknowledge(st2, 'haz-1');
  for (let i = 0; i < 120; i++) st2 = stepTime(st2, 0.05, [{ id: 'ship-1', kind: 'ship' }, { id: 'haz-1', kind: 'hazard' }]).state;
  assert.ok(st2.scale > 590, 'both acked must recover to cruise');
});

test('nav-time: anti-tunneling handles present hazard + future crossing, acceleration entry, and latching', () => {
  // High cruise mid-step crossing.
  const st = createTimeState({ cruiseScale: 3600 });
  const r = stepTime(st, 0.5, [{ id: 'surprise', kind: 'anomaly', timeToEnter: 300 }]);
  assert.ok(r.splitCount >= 1, 'expected mid-step crossing split');
  assert.ok(r.simDt < 1800, `should have slowed instead of jumping full 1800 s: ${r.simDt}`);
  assert.ok(r.scale < 50, `expected strong slow-down after entry, got ${r.scale}`);

  // Present hazard plus a future contact must react to the present hazard immediately (never fly 290 sim s at cruise).
  const st2 = createTimeState({ cruiseScale: 600 });
  const r2 = stepTime(st2, 0.5, [
    { id: 'haz-now', kind: 'hazard' },
    { id: 'later', kind: 'ship', timeToEnter: 290 },
  ]);
  assert.ok(r2.newlyDetected.includes('haz-now'));
  assert.ok(r2.simDt < 80, `present hazard was bypassed by future contact: simDt=${r2.simDt}`);
  assert.ok(r2.scale < 2, `present hazard did not slow time immediately: ${r2.scale}`);

  // Entry while accelerating from scale 2 toward cruise 600 must split accurately near timeToEnter = 2.
  const st3 = createTimeState({ cruiseScale: 600, initialScale: 2 });
  const r3 = stepTime(st3, 2, [{ id: 'acc-hit', kind: 'hazard', timeToEnter: 2 }]);
  assert.ok(r3.splitCount >= 1, 'expected split during acceleration');
  assert.ok(r3.newlyDetected.includes('acc-hit'));
  assert.ok(r3.simDt < 6, `overshot entry while accelerating: simDt=${r3.simDt}`);
  assert.ok(r3.scale < 2, `did not slow down after accelerating entry: ${r3.scale}`);

  // Early-crossing latch stays active even if caller later reports larger timeToEnter.
  const rLatch = stepTime(r.state, 0.05, [{ id: 'surprise', kind: 'anomaly', timeToEnter: 500 }]);
  assert.ok(rLatch.active.some((c) => c.id === 'surprise'), 'latched contact dropped out');

  // Approaching contact that cooled down while absent must still split at entry.
  let stCool = createTimeState({ cruiseScale: 3600, retriggerCooldownSimSec: 1800 });
  stCool = stepTime(stCool, 0.05, [{ id: 'ret-1', kind: 'hazard' }]).state;
  stCool = acknowledge(stCool, 'ret-1');
  stCool = { ...stCool, simTime: stCool.simTime + 2000, scale: 3600, targetScale: 3600 };
  const rCool = stepTime(stCool, 0.5, [{ id: 'ret-1', kind: 'hazard', timeToEnter: 300 }]);
  assert.ok(rCool.splitCount >= 1 && rCool.newlyDetected.includes('ret-1'));
  assert.ok(rCool.simDt < 600);
});

test('nav-time: unsafe IDs, invalid config/restore, paused state view, and cleared-first pruning', () => {
  // Unsafe IDs ("constructor", "__proto__") must not pollute Object.prototype or produce NaN.
  let st = createTimeState({ cruiseScale: 600, maxHoldRealSec: 1 });
  for (let i = 0; i < 30; i++) {
    const r = stepTime(st, 0.05, [{ id: 'constructor', kind: 'hazard' }, { id: '__proto__', kind: 'anomaly' }]);
    assert.ok(Number.isFinite(r.scale) && Number.isFinite(r.simDt));
    st = r.state;
  }
  assert.equal(({}).holdRealUsed, undefined, 'Object.prototype polluted');
  assert.equal(st.known.constructor.expired, true);
  assert.equal(st.known.__proto__.expired, true);
  const rt = restore(serialize(st));
  assert.equal(rt.known.constructor.expired, true);
  assert.equal(rt.known.__proto__.expired, true);

  // Invalid config numbers fall back cleanly without NaN/Infinity poisoning.
  const bad = createTimeState({ cruiseScale: NaN, minScale: 0, maxScale: Infinity, slowDownRate: 0, speedUpRate: -5 });
  assert.ok(Number.isFinite(bad.scale) && bad.scale >= 1);
  assert.ok(Number.isFinite(bad.config.slowDownRate) && bad.config.slowDownRate > 0);
  assert.ok(Number.isFinite(bad.config.speedUpRate) && bad.config.speedUpRate > 0);
  assert.throws(() => restore(null));
  assert.throws(() => restore('[]'));

  // Paused step keeps active and primary contacts visible without advancing time.
  let sp = createTimeState({ cruiseScale: 600 });
  sp = stepTime(sp, 0.1, [{ id: 'vis-1', kind: 'hazard' }]).state;
  sp = setPaused(sp, true);
  const rp = stepTime(sp, 1.0, [{ id: 'vis-1', kind: 'hazard' }]);
  assert.equal(rp.simDt, 0);
  assert.equal(rp.active.length, 1);
  assert.equal(rp.primary.id, 'vis-1');
  // Cleared-first eviction: cleared older record is dropped before uncleared older record.
  let pr = createTimeState({ maxKnownEntries: 2, retriggerCooldownSimSec: 99999 });
  pr = stepTime(pr, 0.05, [{ id: 'uncleared-old', kind: 'hazard' }]).state;
  pr = { ...pr, simTime: pr.simTime + 10 };
  pr = stepTime(pr, 0.05, [{ id: 'cleared-mid', kind: 'ship' }]).state;
  pr = acknowledge(pr, 'cleared-mid');
  pr = { ...pr, simTime: pr.simTime + 10 };
  pr = stepTime(pr, 0.05, [{ id: 'new-3', kind: 'anomaly' }]).state;
  assert.ok(pr.known['uncleared-old'], 'uncleared record was evicted before cleared record');
  assert.equal(pr.known['cleared-mid'], undefined, 'cleared record should have been evicted first');
});

test('nav-time: cooldown=0 expiry/ack, Infinity/NaN timeToEnter, inRange latch, maxRealDt cap, dedup, and record sanitization', () => {
  // retriggerCooldownSimSec: 0 must NOT loop on a continuously present contact (expiry & ack must hold).
  let s0 = createTimeState({ cruiseScale: 600, maxHoldRealSec: 1, retriggerCooldownSimSec: 0 });
  for (let i = 0; i < 40; i++) {
    const r = stepTime(s0, 0.05, [{ id: 'stay', kind: 'hazard' }]);
    s0 = r.state;
    if (i > 0) assert.equal(r.newlyDetected.length, 0, 'cooldown=0 re-triggered while continuously present');
  }
  assert.equal(s0.known.stay.expired, true);
  assert.ok(s0.targetScale === 600, 'expired contact with cooldown=0 did not release');

  // After real absence of 1 step, cooldown=0 re-triggers immediately on return.
  s0 = stepTime(s0, 0.05, []).state;
  const rBack = stepTime(s0, 0.05, [{ id: 'stay', kind: 'hazard' }]);
  assert.ok(rBack.newlyDetected.includes('stay'));

  // Same for acknowledge with cooldown=0.
  let sa = createTimeState({ cruiseScale: 600, retriggerCooldownSimSec: 0 });
  sa = stepTime(sa, 0.05, [{ id: 'ack-0', kind: 'hostile' }]).state;
  sa = acknowledge(sa, 'ack-0');
  const ra = stepTime(sa, 0.05, [{ id: 'ack-0', kind: 'hostile' }]);
  assert.equal(ra.newlyDetected.length, 0);
  assert.equal(ra.active.length, 0);

  // Infinity and NaN timeToEnter are ignored (never treated as already present).
  const sInf = createTimeState({ cruiseScale: 600 });
  const rInf = stepTime(sInf, 0.5, [
    { id: 'never', kind: 'hazard', timeToEnter: Infinity },
    { id: 'broken', kind: 'hazard', timeToEnter: NaN },
  ]);
  assert.equal(rInf.newlyDetected.length, 0);
  assert.equal(rInf.active.length, 0);
  assert.equal(rInf.scale, 600);

  // inRange: false releases latch cleanly.
  let sl = createTimeState({ cruiseScale: 3600 });
  sl = stepTime(sl, 0.5, [{ id: 'latch-1', kind: 'anomaly', timeToEnter: 100 }]).state;
  assert.equal(sl.known['latch-1'].latched, true);
  sl = stepTime(sl, 0.05, [{ id: 'latch-1', kind: 'anomaly', inRange: false }]).state;
  assert.equal(sl.known['latch-1'].latched, false);

  // maxRealDtPerStep caps work and reports unusedRealDt.
  const rCap = stepTime(createTimeState({ cruiseScale: 600, maxRealDtPerStep: 2 }), 10, []);
  assert.equal(rCap.unusedRealDt, 8);
  assert.ok(Math.abs(rCap.state.realTime - 2) < 1e-6);

  // Duplicate with present + future keeps present contact.
  const rDup = stepTime(createTimeState({ cruiseScale: 600 }), 0.05, [
    { id: 'a', kind: 'hazard', timeToEnter: 300 },
    { id: 'a', kind: 'ship' },
  ]);
  assert.ok(rDup.active.some((c) => c.id === 'a' && c.kind === 'ship'));

  // acknowledge clears primaryId when primary is acked.
  let sk = createTimeState({ cruiseScale: 600 });
  sk = stepTime(sk, 0.1, [{ id: 'p-hi', kind: 'hazard' }, { id: 'p-lo', kind: 'ship' }]).state;
  assert.equal(sk.primaryId, 'p-hi');
  sk = acknowledge(sk, 'p-hi');
  assert.equal(sk.primaryId, null);

  // unusual: true overrides familiar null scale; unlisted kind defaults to unknown.
  const ru = stepTime(createTimeState({ cruiseScale: 600 }), 0.1, [
    { id: 'u1', kind: 'familiar', unusual: true },
    { id: 'u2', kind: 'pirate' },
  ]);
  assert.equal(ru.active.length, 2);

  // createTimeState(null) works; corrupted holdRealUsed sanitizes to finite 0 on restore.
  assert.equal(createTimeState(null).scale, DEFAULTS.cruiseScale);
  const corrupt = restore({
    scale: 1,
    targetScale: 1,
    cruiseScale: 600,
    known: { bad: { holdRealUsed: 'oops', acknowledged: 1, expired: 0, wasPresent: 'yes' } },
  });
  assert.equal(corrupt.known.bad.holdRealUsed, 0);
  assert.equal(corrupt.known.bad.acknowledged, true);
  assert.equal(corrupt.known.bad.expired, false);

  // future -> present (clears latch) -> future (no stale hold) -> re-entry after cooldown splits & triggers.
  let lf = createTimeState({ cruiseScale: 3600, retriggerCooldownSimSec: 1800 });
  lf = stepTime(lf, 0.5, [{ id: 'orbit-1', kind: 'anomaly', timeToEnter: 100 }]).state;
  assert.equal(lf.known['orbit-1'].latched, true);
  lf = stepTime(lf, 0.05, [{ id: 'orbit-1', kind: 'anomaly' }]).state;
  assert.equal(lf.known['orbit-1'].latched, false, 'confirmed presence must clear latch');
  lf = acknowledge(lf, 'orbit-1');
  const rLeave = stepTime(lf, 0.05, [{ id: 'orbit-1', kind: 'anomaly', timeToEnter: 9000 }]);
  assert.equal(rLeave.active.length, 0);
  assert.equal(rLeave.state.known['orbit-1'].latched, false);
  const rWait = { ...rLeave.state, simTime: rLeave.state.simTime + 2000, scale: 3600, targetScale: 3600 };
  const rReturn = stepTime(rWait, 0.5, [{ id: 'orbit-1', kind: 'anomaly', timeToEnter: 200 }]);
  assert.ok(rReturn.splitCount >= 1 && rReturn.newlyDetected.includes('orbit-1'), 'second real pass missed after latch');

  // Expired contact on final substep is excluded from activeIds and primaryId.
  let ex = createTimeState({ cruiseScale: 600, maxHoldRealSec: 0.1 });
  const rEx = stepTime(ex, 0.15, [{ id: 'exp-1', kind: 'hazard' }]);
  assert.ok(rEx.expired.includes('exp-1'));
  assert.equal(rEx.active.some((c) => c.id === 'exp-1'), false);
  assert.equal(rEx.state.activeIds.includes('exp-1'), false);

  // Flickering contact (1/60 s on, 0.7 s off < 0.8 s hysteresis) must still expire near maxHoldRealSec = 8 s.
  let fl = createTimeState({ cruiseScale: 600, maxHoldRealSec: 8, releaseHysteresisSec: 0.8 });
  let flickerExpiredAt = null;
  for (let cycle = 0; cycle < 30; cycle++) {
    const rOn = stepTime(fl, 1 / 60, [{ id: 'flick-1', kind: 'hazard' }]);
    fl = rOn.state;
    if (rOn.expired.includes('flick-1') && flickerExpiredAt == null) flickerExpiredAt = fl.realTime;
    const rOff = stepTime(fl, 0.7, []);
    fl = rOff.state;
    if (rOff.expired.includes('flick-1') && flickerExpiredAt == null) flickerExpiredAt = fl.realTime;
  }
  assert.ok(flickerExpiredAt != null && flickerExpiredAt <= 8.75, `flickering contact bypassed hold cap: expired at ${flickerExpiredAt} s`);
  assert.ok(fl.known['flick-1'].holdRealUsed <= 8 + 1e-6, `holdRealUsed exceeded cap: ${fl.known['flick-1'].holdRealUsed}`);
  assert.ok(fl.scale > 590, `flickering contact did not release to cruise: ${fl.scale}`);

  // Paused step always reports unusedRealDt === 0.
  const rPause = stepTime(setPaused(createTimeState({ maxRealDtPerStep: 5 }), true), 20, []);
  assert.equal(rPause.unusedRealDt, 0);

  // Absent contact isolation: A leaves after 0.1 s, B takes over inside hysteresis and holds 8 s; A must NOT expire.
  let ab = createTimeState({ cruiseScale: 600, maxHoldRealSec: 8, releaseHysteresisSec: 0.8 });
  ab = stepTime(ab, 0.1, [{ id: 'A', kind: 'hostile' }]).state;
  ab = stepTime(ab, 0.2, []).state;
  // B arrives with same scale (hostile): B takes over, A stops getting charged.
  for (let i = 0; i < 160; i++) ab = stepTime(ab, 0.05, [{ id: 'B', kind: 'hostile' }]).state;
  assert.equal(ab.known.B.expired, true, 'B should expire after holding 8 s');
  assert.equal(ab.known.A.expired, false, 'absent A was wrongly charged for B hold');
  assert.ok(ab.known.A.holdRealUsed < 1.0, `absent A holdRealUsed too high: ${ab.known.A.holdRealUsed}`);
  // A returns (even before cooldown): must trigger and slow time down again!
  const rARet = stepTime(ab, 0.2, [{ id: 'A', kind: 'hostile' }]);
  assert.ok(rARet.active.some((c) => c.id === 'A'), 'returning A was skipped as expired');
  assert.ok(rARet.scale < 50, `returning A did not slow time: ${rARet.scale}`);

  // Also when B is weaker (anomaly 1.5 vs hostile 1): A finishes at most its own 0.8 s release window, never B's 8 s.
  let ab2 = createTimeState({ cruiseScale: 600, maxHoldRealSec: 8, releaseHysteresisSec: 0.8 });
  ab2 = stepTime(ab2, 0.1, [{ id: 'A', kind: 'hostile' }]).state;
  ab2 = stepTime(ab2, 0.2, []).state;
  for (let i = 0; i < 165; i++) ab2 = stepTime(ab2, 0.05, [{ id: 'B', kind: 'anomaly' }]).state;
  assert.equal(ab2.known.B.expired, true);
  assert.equal(ab2.known.A.expired, false);
  assert.ok(ab2.known.A.holdRealUsed <= 1.0, `absent A holdRealUsed exceeded release window: ${ab2.known.A.holdRealUsed}`);

  // Distant future pass releases prediction latch directly without requiring an intermediate confirmed-present report.
  let lp = createTimeState({ cruiseScale: 3600, retriggerCooldownSimSec: 1800 });
  lp = stepTime(lp, 0.5, [{ id: 'fast-orbit', kind: 'anomaly', timeToEnter: 300 }]).state;
  assert.equal(lp.known['fast-orbit'].latched, true);
  const rDistant = stepTime(lp, 0.05, [{ id: 'fast-orbit', kind: 'anomaly', timeToEnter: 9000 }]);
  assert.equal(rDistant.state.known['fast-orbit'].latched, false, 'distant timeToEnter did not release latch');
  assert.equal(rDistant.active.length, 0, 'distant pass stayed falsely active');
  const lpAfter = { ...rDistant.state, simTime: rDistant.state.simTime + 8800, scale: 3600, targetScale: 3600 };
  const rRealEntry = stepTime(lpAfter, 0.5, [{ id: 'fast-orbit', kind: 'anomaly', timeToEnter: 200 }]);
  assert.ok(rRealEntry.splitCount >= 1 && rRealEntry.newlyDetected.includes('fast-orbit'), 'real second pass missed');
  assert.ok(rRealEntry.scale < 50);

  // Also test stale real-time latch expiry (repeated modest timeToEnter > maxLatchRealSec without confirmation).
  let ls = createTimeState({ cruiseScale: 3600, maxLatchRealSec: 1.5 });
  ls = stepTime(ls, 0.5, [{ id: 'stale-l', kind: 'anomaly', timeToEnter: 300 }]).state;
  assert.equal(ls.known['stale-l'].latched, true);
  for (let i = 0; i < 30; i++) ls = stepTime(ls, 0.05, [{ id: 'stale-l', kind: 'anomaly', timeToEnter: 500 }]).state;
  assert.equal(ls.known['stale-l'].latched, false, 'stale prediction latch stayed active past maxLatchRealSec');

  // Raising cruiseScale in quiet flight updates targetScale immediately without release hysteresis delay.
  let q = createTimeState({ cruiseScale: 600, releaseHysteresisSec: 0.8 });
  q = setCruiseScale(q, 1200);
  const rq = stepTime(q, 0.05, []);
  assert.equal(rq.state.targetScale, 1200);
  assert.ok(rq.scale > 600, 'cruise raise was delayed by hysteresis');

  // Tiny positive realDt <= EPS preserves activeIds/primaryId and reports unusedRealDt; null opts does not throw.
  const activeSt = stepTime(createTimeState({ cruiseScale: 600 }), 0.1, [{ id: 'tiny-1', kind: 'hazard' }]).state;
  const rTiny = stepTime(activeSt, 1e-12, [{ id: 'tiny-1', kind: 'hazard' }]);
  assert.deepEqual(rTiny.state.activeIds, ['tiny-1']);
  assert.equal(rTiny.state.primaryId, 'tiny-1');
  assert.equal(rTiny.unusedRealDt, 1e-12);
  assert.doesNotThrow(() => stepTime(activeSt, 0.05, [], null));
});
test('nav-time: pause, cruise change, serialize/restore, and 500 seeded flights are deterministic and bounded', () => {
  const paused = setPaused(createTimeState(), true);
  assert.equal(stepTime(paused, 1, [{ id: 'x', kind: 'hostile' }]).simDt, 0);

  const custom = setCruiseScale(createTimeState(), 99999);
  assert.equal(custom.cruiseScale, DEFAULTS.maxScale);

  const runFlight = (seed) => {
    const r = mulberry32(seed * 48271 + 11);
    let st = createTimeState({ cruiseScale: 300 + Math.floor(r() * 900) });
    const events = Array.from({ length: 4 }, (_, i) => ({
      id: `e${i}`,
      kind: ['ship', 'wreck', 'signal', 'anomaly', 'hostile', 'hazard'][Math.floor(r() * 6)],
      t0: Math.floor(r() * 80),
      dur: 5 + Math.floor(r() * 50),
    }));
    const scales = [];
    for (let tick = 0; tick < 160; tick++) {
      const contacts = events.filter((e) => tick >= e.t0 && tick < e.t0 + e.dur).map((e) => ({ id: e.id, kind: e.kind }));
      const dt = 0.03 + r() * 0.12;
      const out = stepTime(st, dt, contacts);
      assert.ok(Number.isFinite(out.simDt) && out.simDt >= 0);
      assert.ok(out.state.simTime >= st.simTime);
      assert.ok(out.scale >= DEFAULTS.minScale - 1e-9 && out.scale <= DEFAULTS.maxScale + 1e-9);
      const maxRate = out.scale < st.scale ? DEFAULTS.slowDownRate : DEFAULTS.speedUpRate;
      const dLog = Math.abs(Math.log(out.scale / st.scale)) / dt;
      assert.ok(dLog <= maxRate + 1e-3, `seed ${seed} tick ${tick}: rate ${dLog} > ${maxRate}`);
      for (const rec of Object.values(out.state.known)) {
        assert.ok(rec.holdRealUsed <= DEFAULTS.maxHoldRealSec + dt + 1e-6, `seed ${seed}: hold ${rec.holdRealUsed} exceeded cap`);
      }
      if (tick === 80) st = restore(serialize(out.state));
      else st = out.state;
      scales.push(st.scale);
    }
    return { simTime: st.simTime, scale: st.scale, json: serialize(st) };
  };

  for (let s = 1; s <= 500; s++) {
    const a = runFlight(s);
    if (s <= 20) {
      const b = runFlight(s);
      assert.equal(a.json, b.json, `non-determinism at seed ${s}`);
    }
  }
});
