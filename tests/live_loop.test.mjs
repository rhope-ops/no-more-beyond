#!/usr/bin/env node
/**
 * S1 Foundations: the live page (src/main.js) runs M2.5 and steps the engine at a fixed 10 Hz.
 *
 * Usage: node tests/live_loop.test.mjs
 *
 * Checks: (1) a fresh world from the live config (src/live_loop.js liveWorldConfig, as main.js boots it) has
 * engine.m25.enabled true, keeps it through a save and reload, and gets the R62-HW tier cap at boot; a config
 * without m25 (an old save) and config.m25 === false stay flag-off. (2) The live frame scheduler
 * (stepLiveEngine, the code main.js runs each screen frame) runs the 0.5 s swarm systems 20 +/- 2 times over
 * 10 s of real time at 1x (60 Hz and 144 Hz screens) and about 80 times at 4x. (3) planSimSteps carries the
 * sub-step remainder and caps at GAME.pacing.maxSimStepsPerFrame.
 */
import assert from 'node:assert/strict';
import { NMBEngine } from '../src/sim.js';
import { GAME } from '../src/catalog.js';
import { liveWorldConfig, createSimClock, planSimSteps, stepLiveEngine } from '../src/live_loop.js';
import { HW_TIERS } from '../src/hw_probe.js';

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  console.log(`[PASS] ${name} (${(performance.now() - t0).toFixed(1)}ms)`);
  passed++;
}

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

function toAccumulation(e) {
  for (let i = 0; i < 40 && e.phase === 'intro'; i++) {
    e.step(0.1);
    if (e.phaseTime >= GAME.pacing.introSkipAfter) e.skipIntro();
  }
  e.chooseDirective('collection');
  for (let i = 0; i < 60 && e.phase !== 'accumulation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation');
  return e;
}

test('live config: a fresh world runs M2.5 (GAME.m25Live) and keeps it through a reload', () => {
  assert.equal(GAME.m25Live, true);
  const cfg = liveWorldConfig(GAME.presets.standard);
  assert.equal(cfg.m25, true);
  const e = toAccumulation(new NMBEngine(20261212, cfg));
  assert.equal(e.m25.enabled, true, 'engine.m25.enabled');
  for (let i = 0; i < 20; i++) e.step(0.1);
  const r = NMBEngine.safeLoad(e.serialize());
  assert.ok(r, 'reload');
  assert.equal(r.config.m25, true);
  assert.equal(r.m25.enabled, true, 'reloaded engine.m25.enabled');
});

test('live config at boot: the R62-HW tier cap and reduced motion apply to the first world', () => {
  const auto = liveWorldConfig(GAME.presets.standard, { hwProfile: { tier: 'Low' }, storage: memStorage() });
  assert.equal(auto.m25, true);
  assert.equal(auto.maxProbes, HW_TIERS.Low);
  assert.equal(auto.hwTier, 'Low');
  assert.equal(new NMBEngine(7, auto).m25.enabled, true);
  const picked = liveWorldConfig(GAME.presets.standard, { hwProfile: { tier: 'Low' }, storage: memStorage({ 'nmb-hw-tier-v1': 'High' }), reducedMotion: true });
  assert.equal(picked.maxProbes, HW_TIERS.High);
  assert.equal(picked.reducedMotion, true);
});

test('flag-off worlds stay flag-off: no m25 key (old saves) and an explicit m25: false', () => {
  assert.equal(GAME.m25, false, 'GAME.m25 stays the fallback for configs without m25');
  const old = new NMBEngine(11, { ...GAME.presets.standard });
  assert.equal(old.m25.enabled, false);
  const raw = JSON.parse(old.serialize());
  delete raw.m25;
  const r = NMBEngine.safeLoad(JSON.stringify(raw));
  assert.ok(r && r.m25.enabled === false, 'an old save without an m25 block loads flag-off');
  const off = liveWorldConfig({ ...GAME.presets.standard, m25: false });
  assert.equal(off.m25, false);
  assert.equal(new NMBEngine(12, off).m25.enabled, false);
  assert.equal(liveWorldConfig({ m25: false }, { hwProfile: { tier: 'Low' } }).maxProbes, undefined, 'no tier on a flag-off world');
});

test('planSimSteps: fixed 0.1 s steps, carried remainder, cap of 4 per frame', () => {
  assert.equal(GAME.pacing.simStepSec, 0.1);
  assert.equal(GAME.pacing.maxSimStepsPerFrame, 4);
  const c = createSimClock();
  let n = 0;
  for (let f = 0; f < 60; f++) n += planSimSteps(c, 1 / 60, 1);
  assert.equal(n, 10, '1 s at 60 Hz, 1x');
  const c2 = createSimClock();
  assert.equal(planSimSteps(c2, 0.05, 1), 0);
  assert.equal(planSimSteps(c2, 0.05, 1), 1, 'the remainder carries');
  const c3 = createSimClock();
  assert.equal(planSimSteps(c3, 1.0, 1), 4, 'capped');
  assert.ok(c3.acc < 0.1, 'whole steps beyond the cap are dropped');
  assert.equal(planSimSteps(createSimClock(), 0.05, 0), 0, 'rate 0 never steps');
});

// 10 s of real time at `hz` screen frames per second through the live frame scheduler.
function runLive(hz, speed) {
  const e = toAccumulation(new NMBEngine(20261212, liveWorldConfig(GAME.presets.standard)));
  e.setSpeed(speed);
  const runs = { mills: 0, arteries: 0, smelters: 0 };
  const wrap = (name, key) => {
    const fn = e[name].bind(e);
    e[name] = (dt) => { runs[key]++; return fn(dt); };
  };
  wrap('_tickProbeMills', 'mills');
  wrap('_tickPhysarumArteries', 'arteries');
  wrap('_tickQuarantineSmelters', 'smelters');
  const clock = createSimClock();
  const t0 = e.totalTime;
  let steps = 0;
  const frames = Math.round(10 * hz);
  for (let f = 0; f < frames; f++) {
    steps += stepLiveEngine(e, clock, Math.min(0.05, 1 / hz), 1, 1);
    // A prompt from the run itself would switch to the 0.02x breathing step and spoil the count.
    if (e.miraclePrompt || e.collapsePrompt) assert.fail('unexpected decision prompt in a 10 s run');
  }
  assert.equal(e.phase, 'accumulation');
  return { runs, steps, gameSec: e.totalTime - t0 };
}

for (const hz of [60, 144]) {
  test(`1x at ${hz} Hz: 10 s real time runs each 0.5 s swarm system 20 +/- 2 times`, () => {
    const r = runLive(hz, 1);
    console.log(`  ${hz} Hz 1x: steps=${r.steps} game=${r.gameSec.toFixed(2)}s runs=${JSON.stringify(r.runs)}`);
    for (const [k, v] of Object.entries(r.runs)) assert.ok(Math.abs(v - 20) <= 2, `${k}=${v}`);
    assert.ok(Math.abs(r.gameSec - 10) < 0.15, `game time ${r.gameSec}`);
  });
  test(`4x at ${hz} Hz: 10 s real time runs each 0.5 s swarm system about 80 times`, () => {
    const r = runLive(hz, 4);
    console.log(`  ${hz} Hz 4x: steps=${r.steps} game=${r.gameSec.toFixed(2)}s runs=${JSON.stringify(r.runs)}`);
    for (const [k, v] of Object.entries(r.runs)) assert.ok(Math.abs(v - 80) <= 2, `${k}=${v}`);
    assert.ok(Math.abs(r.gameSec - 40) < 0.5, `game time ${r.gameSec}`);
  });
}

test('decision prompt: the 0.02x per-frame breathing step stays and the clock restarts', () => {
  const e = toAccumulation(new NMBEngine(20261213, liveWorldConfig(GAME.presets.standard)));
  const clock = createSimClock();
  clock.acc = 0.07;
  e.miraclePrompt = { kind: 'test' };
  let arg = null;
  const fn = e.step.bind(e);
  e.step = (dt, scale) => { arg = [dt, scale]; return fn(dt, scale); };
  assert.equal(stepLiveEngine(e, clock, 1 / 60, 0.02, 1), 1);
  assert.deepEqual(arg, [1 / 60, 0.02]);
  assert.equal(clock.acc, 0);
});

console.log(`\n${passed} passed`);
