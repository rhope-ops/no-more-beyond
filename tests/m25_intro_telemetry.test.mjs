#!/usr/bin/env node
/**
 * M2.5 R58 / A47: Introspection causal telemetry counters (headless).
 *
 * Usage: node tests/m25_intro_telemetry.test.mjs
 *
 * Checks: counters rise on the real events (Focal Coherence duty and drift, Choirs done and timed out,
 * Endospore launches, Avatar presence and imprint), reset when a new window starts, survive serialize and
 * safeLoad, hold no NaN, and the 4 text lines are ALL CAPS, one line each. Flag-off worlds carry no telemetry.
 */
import assert from 'node:assert/strict';
import { NMBEngine, openCooperativeAssembly, contributeAssemblyHelper, resolveAssemblyTimeout, reabsorbAvatar } from '../src/sim.js';
import { GAME } from '../src/catalog.js';
import { TEL } from '../src/sim/m25.js';
import { buildIntroTelemetryLines } from '../src/ux/intro_telemetry.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  console.log(`[PASS] ${name} (${(performance.now() - t0).toFixed(1)}ms)`);
  passed++;
}

function startRun(seed, m25 = true) {
  const e = new NMBEngine(seed, { ...GAME.presets.standard, m25 });
  for (let i = 0; i < 40 && e.phase === 'intro'; i++) {
    e.step(0.1);
    if (e.phaseTime >= GAME.pacing.introSkipAfter) e.skipIntro();
  }
  e.chooseDirective('expansion');
  for (let i = 0; i < 60 && e.phase !== 'accumulation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation');
  return e;
}

const V = (e) => e.m25.telemetry.v;

test('flag-off world has no telemetry and no m25 sub-block', () => {
  const e = startRun(77, false);
  for (let i = 0; i < 20; i++) e.step(0.1);
  assert.ok(!e.m25 || !e.m25.enabled);
  assert.ok(!e.m25 || !e.m25.telemetry);
});

test('Focal Coherence duty and drift count window ticks', () => {
  const e = startRun(20261212);
  for (let i = 0; i < 10; i++) e.step(0.1);
  const v = V(e);
  assert.ok(v[TEL.TICKS] >= 10, `ticks ${v[TEL.TICKS]}`);
  assert.equal(v[TEL.FC_ACTIVE], 0);
  const pr = e.m25.presence;
  pr.fcActive[0] = 1; pr.fcQ[0] = 600; pr.fcRadius[0] = 0.11;
  for (let i = 0; i < 20; i++) e.step(0.1);
  assert.ok(v[TEL.FC_ACTIVE] >= 15, `duty ticks ${v[TEL.FC_ACTIVE]}`);
  assert.ok(v[TEL.FC_ACTIVE] <= v[TEL.TICKS]);
  // Drift: a large Delegation ping load pushes U above 0.5 so lambda > 0
  const before = v[TEL.DRIFT];
  e.getGlobalAttentionUsed = () => 0.9;
  for (let i = 0; i < 10; i++) e.step(0.1);
  assert.ok(v[TEL.DRIFT] >= before + 8, `drift ticks ${v[TEL.DRIFT]}`);
});

test('Choirs completed and timed out count on the real events', () => {
  const e = startRun(31337);
  e.step(0.1);
  const coop = e.m25.coop, v = V(e);
  const s1 = openCooperativeAssembly(coop, 0, 100, 3, 0, 10);
  contributeAssemblyHelper(coop, s1, 1, true);
  assert.equal(v[TEL.CHOIR_DONE], 1);
  openCooperativeAssembly(coop, 0, 101, 1, 0, 10); // MK-I needs 0 helpers: done at once
  assert.equal(v[TEL.CHOIR_DONE], 2);
  const s3 = openCooperativeAssembly(coop, 0, 102, 4, 2, 10);
  assert.equal(resolveAssemblyTimeout(coop, s3, 5).action, 'none');
  assert.equal(v[TEL.CHOIR_TIMEOUT], 0, 'before the deadline nothing counts');
  resolveAssemblyTimeout(coop, s3, 100000);
  assert.equal(v[TEL.CHOIR_TIMEOUT], 1);
  // a rival faction (f = 1) never counts toward the player's telemetry
  const r1 = openCooperativeAssembly(coop, 1, 200, 4, 2, 10);
  resolveAssemblyTimeout(coop, r1, 100000);
  assert.equal(v[TEL.CHOIR_TIMEOUT], 1);
});

test('Endospore launches and Avatar presence and imprint count', () => {
  const e = startRun(4242);
  e.step(0.1);
  e.windowNum = 4; // mid era: engines step; the next tick rolls the window counters
  e.step(0.1);
  e.resources.common = 500; e.energy = 50;
  const v0 = () => V(e)[TEL.SPORES_LAUNCHED];
  for (let i = 0; i < 400 && v0() === 0; i++) { e.energy = Math.max(e.energy, 50); e.resources.common = Math.max(e.resources.common, 500); e.step(0.1); }
  assert.ok(v0() >= 1, `spores ${v0()}`);
  assert.equal(V(e)[TEL.SPORES_LAUNCHED], e.m25.engines.sporesLaunched, 'window counter equals the total on the first window');
  const coop = e.m25.coop;
  coop.avAlive[0] = 1; coop.avBornTick[0] = 0; coop.avAspect[0] = 0;
  const t0 = V(e)[TEL.AV_TICKS];
  for (let i = 0; i < 10; i++) e.step(0.1);
  assert.ok(V(e)[TEL.AV_TICKS] >= t0 + 9);
  e.m25.tick = 10000; // 999 s alive
  const r = reabsorbAvatar(coop, 0, 10000, false);
  assert.ok(r.imprintGain > 0);
  assert.equal(V(e)[TEL.AV_IMPRINT_PM], Math.round(r.imprintGain * 1000));
});

test('counters reset when a new window starts', () => {
  const e = startRun(555);
  for (let i = 0; i < 10; i++) e.step(0.1);
  const coop = e.m25.coop;
  contributeAssemblyHelper(coop, openCooperativeAssembly(coop, 0, 100, 3, 0, 10), 1, true);
  assert.ok(V(e)[TEL.TICKS] > 0 && V(e)[TEL.CHOIR_DONE] === 1);
  e.windowNum += 1;
  e.step(0.1);
  assert.equal(V(e)[TEL.TICKS], 1, 'new window starts counting from this tick');
  assert.equal(V(e)[TEL.CHOIR_DONE], 0);
  assert.equal(e.m25.telemetry.win, e.windowNum);
});

test('counters survive serialize and safeLoad, no NaN', () => {
  const e = startRun(9090);
  const pr = e.m25.presence;
  pr.fcActive[0] = 1; pr.fcQ[0] = 600; pr.fcRadius[0] = 0.11;
  for (let i = 0; i < 15; i++) e.step(0.1);
  const coop = e.m25.coop;
  contributeAssemblyHelper(coop, openCooperativeAssembly(coop, 0, 100, 3, 0, 10), 1, true);
  const snap = Array.from(V(e));
  const data = JSON.parse(e.serialize());
  assert.deepEqual(data.m25.telemetry.v, snap);
  const r = NMBEngine.safeLoad(JSON.stringify(data));
  assert.ok(r && r.m25.enabled);
  assert.deepEqual(Array.from(V(r)), snap);
  assert.equal(r.m25.telemetry.win, e.windowNum);
  r.step(0.1);
  assert.equal(V(r)[TEL.TICKS], snap[TEL.TICKS] + 1, 'a load does not reset the window');
  // malformed telemetry loads clamped, never NaN
  data.m25.telemetry = { win: 'x', v: [NaN, -5, 'q', null, 1e12, undefined] };
  const bad = NMBEngine.safeLoad(JSON.stringify(data));
  for (const x of V(bad)) assert.ok(Number.isFinite(x) && x >= 0 && x <= 0x3FFFFFFF);
  data.m25.telemetry = null;
  assert.ok(NMBEngine.safeLoad(JSON.stringify(data)));
});

test('text lines: 4, ALL CAPS, finite, with and without telemetry', () => {
  const e = startRun(808);
  for (let i = 0; i < 12; i++) e.step(0.1);
  for (const m25 of [e.m25, { enabled: true }, null]) {
    const lines = buildIntroTelemetryLines(m25);
    assert.equal(lines.length, 4);
    assert.deepEqual(lines.map((l) => l.id), ['coherence', 'choirs', 'engines', 'avatar']);
    for (const l of lines) {
      assert.equal(l.text, l.text.toUpperCase());
      assert.ok(!/NaN|undefined|Infinity/.test(l.text), l.text);
      assert.ok(l.text.length <= 60, l.text);
    }
  }
});

console.log(`m25_intro_telemetry: ${passed} passed`);
