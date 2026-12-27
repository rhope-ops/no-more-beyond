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
  let st = createTimeState({ cruiseScale: 600 });
  for (let i = 0; i < 20; i++) st = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'signal' }]).state;
  assert.ok(st.scale < 5);

  st = acknowledge(st, 'sig-1');
  for (let i = 0; i < 120; i++) st = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'signal' }]).state;
  assert.ok(st.scale > 590, `did not ramp up after ack: ${st.scale}`);

  // Escalating same id from signal -> hostile triggers a new slow-down.
  let minEsc = Infinity;
  for (let i = 0; i < 30; i++) {
    const r = stepTime(st, 0.05, [{ id: 'sig-1', kind: 'hostile' }]);
    minEsc = Math.min(minEsc, r.scale);
    st = r.state;
  }
  assert.ok(minEsc < 2, `escalation did not slow down: ${minEsc}`);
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

test('nav-time: anti-tunneling splits step at high cruise scale when contact enters mid-step', () => {
  const st = createTimeState({ cruiseScale: 3600 });
  const r = stepTime(st, 0.5, [{ id: 'surprise', kind: 'anomaly', timeToEnter: 300 }]);
  assert.ok(r.splitCount >= 1, 'expected mid-step crossing split');
  assert.ok(r.simDt < 1800, `should have slowed instead of jumping full 1800 s: ${r.simDt}`);
  assert.ok(r.scale < 50, `expected strong slow-down after entry, got ${r.scale}`);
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
