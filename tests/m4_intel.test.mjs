// Phase C acceptance A93 (logic half; the DOM/GPU half is tests/m4_visual_e2e.py). Plan: docs/specs/phase-c-test-plan.md.
// Run: node tests/m4_intel.test.mjs
import { createRunner, assert, SPEC } from './m4_harness.mjs';
import { NMBEngine } from '../src/sim.js';

const { test, run } = createRunner('tests/m4_intel.test.mjs');

test('A93-01', 'Explorer shadowing raises intelPct continuously within [0, 100]; Expansion gives +35%', 'C4', ['stepIntel', 'newIntelMatrix'], (M4) => {
  const eng = new NMBEngine(93, { m4: true });
  const m = M4.newIntelMatrix(eng);
  let prev = 0;
  for (let i = 0; i < 300; i++) {
    M4.stepIntel(m, 0, 1, { explorersWatching: 3, sectorDensity: 0.5, dt: 0.1 });
    const v = m.get(0, 1);
    assert.ok(v >= prev, 'rises while shadowing');
    assert.ok(v >= 0 && v <= 100);
    prev = v;
  }
  const a = M4.newIntelMatrix(eng), b = M4.newIntelMatrix(eng);
  for (let i = 0; i < 20; i++) {
    M4.stepIntel(a, 0, 1, { explorersWatching: 2, sectorDensity: 0.5, dt: 0.1 });
    M4.stepIntel(b, 0, 1, { explorersWatching: 2, sectorDensity: 0.5, dt: 0.1, direction: 'expansion' });
  }
  assert.ok(Math.abs(b.get(0, 1) / a.get(0, 1) - 1.35) < 1e-6, 'Expansion = +35% gain rate');
});

test('A93-02', 'killing scouts drops intelPct -20% per lost cluster (clamped >= 0), then -8%/s unmonitored, then STALE (E108)', 'C4', ['stepIntel', 'newIntelMatrix', 'killScouts', 'intelState'], (M4) => {
  const eng = new NMBEngine(94, { m4: true });
  const m = M4.newIntelMatrix(eng);
  m.set(0, 1, 90);
  M4.killScouts(m, 0, 1, { clusters: 1 });
  assert.equal(m.get(0, 1), 70, '-20% for one cluster');
  M4.stepIntel(m, 0, 1, { explorersWatching: 0, sectorDensity: 0, dt: 1 });
  assert.ok(Math.abs(m.get(0, 1) - 62) < 1e-6, '-8%/s while unmonitored');
  M4.killScouts(m, 0, 1, { clusters: 9 });
  assert.equal(m.get(0, 1), 0, 'clamped >= 0');
  assert.equal(M4.intelState(m.get(0, 1), { recentlyLostScouts: true }), 'STALE');
  // TODO(open question Q8): "-20%" and "-8%/s" are read as percentage points of the 0-100 scale, not relative. Maintainer to confirm.
});

test('A93-03', 'overlay tier by intelPct: >=70 LIVE, 35-69 PARTIAL, <35 STALE; uncontacted rivals hidden (E105)', 'C4', ['overlayLine'], (M4) => {
  assert.match(M4.overlayLine({ rival: 'ECITON-02', intelPct: 86, contacted: true }), /INTEL 86% . LIVE/);
  assert.match(M4.overlayLine({ rival: 'MELIPONA-04', intelPct: 52, contacted: true }), /PARTIAL/);
  assert.match(M4.overlayLine({ rival: 'POLYERGUS-01', intelPct: 18, contacted: true }), /STALE/);
  assert.equal(M4.overlayLine({ rival: 'X', intelPct: 99, contacted: false }), null, 'hidden until first contact');
  // TODO(open question Q9): the spec gives LIVE >=70, PARTIAL 35-69, STALE <35 for the overlay, but STALE also means "compromised"; boundary at 70 exact assumed LIVE.
});

test('A93-04', 'matchup tags appear iff intelPct >= 50 on a top rival; below shows INTEL INSUFFICIENT', 'C4', ['matchupTagFor'], (M4) => {
  for (const pct of [0, 20, 49.99]) assert.equal(M4.matchupTagFor({ intelPct: pct, scale: 'swarm' }).text, 'INTEL INSUFFICIENT');
  for (const pct of [50, 75, 100]) assert.notEqual(M4.matchupTagFor({ intelPct: pct, scale: 'swarm', rival: 'ECITON' }).text, 'INTEL INSUFFICIENT');
  assert.match(M4.matchupTagFor({ intelPct: 80, scale: 'swarm', rival: 'ECITON', cardCounters: 'swarm' }).text, /^EFFECTIVE VS ECITON \(SWARM\)$/);
  assert.match(M4.matchupTagFor({ intelPct: 80, scale: 'condensed', rival: 'MELIPONA', cardCounters: 'swarm' }).text, /^INEFFECTIVE VS MELIPONA \(CONDENSED\)$/);
});

test('A93-05', 'equal parity: rivals use the same intel and spoof rules; Signal Spoof 1 per window, pierced at intelPct >= 85', 'C4', ['spoofRead', 'spoofUsesLeft'], (M4) => {
  const eng = new NMBEngine(95, { m4: true });
  const spoof = { realScale: 'condensed', realDirection: 'aggression', shownDirection: 'collection' };
  assert.equal(M4.spoofRead(spoof, { intelPct: 84.9, contact: false }).direction, 'collection');
  assert.equal(M4.spoofRead(spoof, { intelPct: 85, contact: false }).direction, 'aggression', 'pierced at 85');
  assert.equal(M4.spoofRead(spoof, { intelPct: 10, contact: true }).direction, 'aggression', 'pierced by combat contact');
  assert.equal(M4.spoofUsesLeft(eng, 0), 1);
  assert.equal(M4.spoofUsesLeft(eng, 1), 1, 'rival hive has the same allowance');
  // TODO(open question Q10): "Signal Spoof is broadcast by a Director or Phage Relay"; the unlock window (W4+) vs Window 2+ is assumed W4+.
});

run();
