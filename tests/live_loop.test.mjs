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
 * sub-step remainder and caps at GAME.pacing.maxSimStepsPerFrame. (4) Render interpolation: the drawn probe position
 * moves on screen frames between sim steps at 1x and at the 0.10x birth focus, the swarm64k sub-tick grows, and the
 * sim state stays bit-identical to plain 0.1 s steps. (5) Next World keeps the finished world's M2.5 state.
 * (6) Lag fix 2026-12-12: a low FPS keeps 10 steps/s at 1x (frame time capped at GAME.pacing.maxFrameDtSec), and the
 * adaptive render scale (src/ux/render_scale.js) starts at the GAME.render pixel budget and stays within its bounds.
 */
import assert from 'node:assert/strict';
import { NMBEngine } from '../src/sim.js';
import { GAME } from '../src/catalog.js';
import { liveWorldConfig, nextWorldConfig, archiveM25SaveIfDisabled, createSimClock, planSimSteps, stepLiveEngine } from '../src/live_loop.js';
import { HW_TIERS } from '../src/hw_probe.js';
import { renderStartScale, readScaleOverride, adaptRenderScaleState } from '../src/ux/render_scale.js';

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

test('live config: M2.5 is on in the live game (GAME.m25Live, the Administrator 2026-12-12); an explicit config.m25 still wins', () => {
  assert.equal(GAME.m25Live, true);
  assert.equal(liveWorldConfig({ ...GAME.presets.standard, m25: false }).m25, false);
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
  const off = liveWorldConfig({ ...GAME.presets.standard, m25: false }, { hwProfile: { tier: 'Low' }, storage: memStorage() });
  assert.equal(off.m25, false);
  const auto = liveWorldConfig({ ...GAME.presets.standard, m25: true }, { hwProfile: { tier: 'Low' }, storage: memStorage() });
  assert.equal(auto.m25, true);
  assert.equal(auto.maxProbes, HW_TIERS.Low);
  assert.equal(auto.hwTier, 'Low');
  assert.equal(new NMBEngine(7, auto).m25.enabled, true);
  const picked = liveWorldConfig({ ...GAME.presets.standard, m25: true }, { hwProfile: { tier: 'Low' }, storage: memStorage({ 'nmb-hw-tier-v1': 'High' }), reducedMotion: true });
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

test('Next World keeps the M2.5 state of the finished world', () => {
  const off = new NMBEngine(31, { ...GAME.presets.standard });
  assert.equal(nextWorldConfig(off).m25, false, 'an old flag-off world stays flag-off');
  assert.equal(new NMBEngine(32, liveWorldConfig(nextWorldConfig(off))).m25.enabled, false);
  const on = new NMBEngine(33, liveWorldConfig({ ...GAME.presets.standard, m25: true }));
  assert.equal(nextWorldConfig(on).m25, true);
});

// Frames at 60 Hz with the given sim rate scale: for each frame with no sim step, does the drawn position of a
// moving regular probe change? Returns { eligible, moved, subTickGrew, stepFrames }.
function interpRun(scale, frames) {
  const e = toAccumulation(new NMBEngine(20261214, liveWorldConfig(GAME.presets.standard)));
  const clock = createSimClock();
  for (let f = 0; f < 120; f++) stepLiveEngine(e, clock, 1 / 60, 1, 1); // warm-up at 1x
  const ip = clock.interp;
  let eligible = 0, moved = 0, subTickGrew = 0, stepFrames = 0;
  let prevDraw = null, prevSub = ip.subTick;
  for (let f = 0; f < frames; f++) {
    const n = stepLiveEngine(e, clock, 1 / 60, 1, scale);
    const ids = e._activeIds, len = e._internal.activeLen;
    // the drawn positions of every live regular probe this frame
    const draw = new Float64Array(e.px.length * 2).fill(NaN);
    for (let k = 0; k < len; k++) {
      const i = ids[k];
      const q = ip.at(e, i);
      draw[i * 2] = q[0]; draw[i * 2 + 1] = q[1];
    }
    if (n > 0) stepFrames++;
    if (n === 0 && prevDraw) {
      if (ip.subTick > prevSub) subTickGrew++;
      for (let k = 0; k < len; k++) {
        const i = ids[k];
        // a probe that moved in the last step and has a snapshot is "moving between steps"
        if (ip.stamp[i] !== ip.seq) continue;
        const dx = e.px[i] - ip.px[i], dy = e.py[i] - ip.py[i];
        if (dx * dx + dy * dy < 1e-12 || dx * dx + dy * dy > GAME.pacing.interpMaxJump ** 2) continue;
        eligible++;
        if (draw[i * 2] !== prevDraw[i * 2] || draw[i * 2 + 1] !== prevDraw[i * 2 + 1]) moved++;
      }
    }
    prevDraw = draw;
    prevSub = ip.subTick;
  }
  return { eligible, moved, subTickGrew, stepFrames };
}

for (const scale of [1, 0.1, 4]) {
  test(`render interpolation at ${scale}x: the drawn probe moves on frames between sim steps`, () => {
    const r = interpRun(scale, scale === 0.1 ? 240 : 60);
    console.log(`  ${scale}x: stepFrames=${r.stepFrames} eligible=${r.eligible} moved=${r.moved} subTickGrew=${r.subTickGrew}`);
    assert.ok(r.stepFrames > 0, 'some frames step');
    assert.ok(r.eligible > 50, `eligible=${r.eligible}`);
    assert.equal(r.moved, r.eligible, 'every moving probe changes its drawn position between steps');
    assert.ok(r.subTickGrew > 0, 'the swarm64k sub-tick grows between steps');
  });
}

test('render interpolation does not change the sim: state equals plain 0.1 s steps', () => {
  const a = toAccumulation(new NMBEngine(20261215, liveWorldConfig(GAME.presets.standard)));
  const b = toAccumulation(new NMBEngine(20261215, liveWorldConfig(GAME.presets.standard)));
  const clock = createSimClock();
  let steps = 0;
  for (let f = 0; f < 600; f++) {
    steps += stepLiveEngine(a, clock, 1 / 60, 1, 1);
    clock.interp.at(a, a._activeIds[0]);
  }
  for (let k = 0; k < steps; k++) b.step(0.1, 0);
  assert.equal(a._tickSeq, b._tickSeq);
  const strip = (e) => { const o = JSON.parse(e.serialize()); delete o.savedAt; return JSON.stringify(o); };
  assert.ok(strip(a) === strip(b), 'serialized state (without savedAt) is identical');
  assert.ok(Buffer.from(a.px.buffer).equals(Buffer.from(b.px.buffer)) && Buffer.from(a.py.buffer).equals(Buffer.from(b.py.buffer)), 'px/py bit-identical');
});

test('lag fix: at 5 FPS the sim keeps 10 steps/s at 1x; a 3 s frame adds at most maxFrameDtSec', () => {
  assert.equal(GAME.pacing.maxFrameDtSec, 0.25);
  const e = toAccumulation(new NMBEngine(20261212, liveWorldConfig(GAME.presets.standard)));
  e.speedMult = 1;
  const clock = createSimClock();
  let steps = 0;
  for (let f = 0; f < 50; f++) steps += stepLiveEngine(e, clock, 0.2, 1, 1); // 10 s at 5 FPS
  assert.ok(steps >= 99 && steps <= 100, `steps=${steps}`);
  const c2 = createSimClock();
  const e2 = toAccumulation(new NMBEngine(20261213, liveWorldConfig(GAME.presets.standard)));
  e2.speedMult = 1;
  assert.equal(stepLiveEngine(e2, c2, 3.0, 1, 1), 2, 'a 3 s stall adds 0.25 s: 2 steps, remainder carries');
  assert.ok(Math.abs(c2.acc - 0.05) < 1e-6, `acc=${c2.acc}`);
});

test('lag fix: render scale starts at the 1920x1080 pixel budget and adapts in steps', () => {
  const cfg = GAME.render;
  assert.equal(renderStartScale(1920, 1080, 1, cfg), 1);
  assert.equal(renderStartScale(2560, 1440, 1, cfg), 0.75);
  assert.equal(renderStartScale(2560, 1440, 2, cfg), cfg.minScale);
  const st = { scale: 0.75, cap: 0.75, ema: 0, slowT: 0, fastT: 0, bad: Infinity, badT: 0 };
  let changed = 0;
  for (let f = 0; f < 60; f++) changed += adaptRenderScaleState(st, 50, cfg) ? 1 : 0; // 3 s at 20 FPS
  assert.ok(changed >= 1 && st.scale < 0.75, `scale=${st.scale}`);
  for (let f = 0; f < 2000; f++) adaptRenderScaleState(st, 50, cfg);
  assert.equal(st.scale, cfg.minScale, 'never below minScale');
  for (let f = 0; f < 4000; f++) adaptRenderScaleState(st, 16.7, cfg); // 66 s at 60 Hz vsync
  assert.equal(st.scale, 0.75, 'vsync-rate frames raise it back to the cap after the slow scale is forgotten, not above');
  // no oscillation: slow at 0.75, fast at 0.65 -> it stays at 0.65 until the bad scale is forgotten
  const s2 = { scale: 0.75, cap: 0.75, ema: 0, slowT: 0, fastT: 0, bad: Infinity, badT: 0 };
  for (let f = 0; f < 60; f++) adaptRenderScaleState(s2, 50, cfg);
  const lowered = s2.scale;
  assert.ok(lowered < 0.75);
  for (let f = 0; f < 600; f++) adaptRenderScaleState(s2, 16.7, cfg); // 10 s
  assert.equal(s2.scale, lowered, 'does not climb back to the scale that was too slow within badForgetSec');
  assert.equal(adaptRenderScaleState(st, 5000, cfg), false, 'a stall frame is ignored');
  const store = (v) => ({ getItem: () => v });
  assert.equal(readScaleOverride(store('1')), 1);
  assert.equal(readScaleOverride(store('0.1')), null);
  assert.equal(readScaleOverride(store(null)), null);
});

test('M1 boot backup: archives M2.5 save when m25Live=false, keeps original on write failure, leaves untouched when m25Live=true', () => {
  const m25Eng = new NMBEngine(20261216, { ...GAME.presets.standard, m25: true });
  const rawM25 = m25Eng.serialize();
  const loadRes = { engine: m25Eng, status: 'loaded', raw: rawM25, backupKey: null };

  // (a) m25Live=false + M2.5 save -> backs up to <saveKey>.m25-backup-<ts> and starts fresh M2.5-off world
  const st1 = memStorage({ [GAME.saveKey]: rawM25 });
  const r1 = archiveM25SaveIfDisabled(loadRes, st1, {
    saveKey: GAME.saveKey,
    createFresh: () => new NMBEngine(20261217, { ...GAME.presets.standard, m25: false }),
    m25Live: false,
    now: () => 1700000000000
  });
  assert.equal(r1.archived, true);
  assert.equal(r1.backupKey, `${GAME.saveKey}.m25-backup-1700000000000`);
  assert.equal(st1.getItem(r1.backupKey), rawM25, 'backup key holds exact original raw M2.5 save');
  assert.equal(r1.engine.m25.enabled, false, 'fresh world starts with M2.5 off');
  assert.ok(st1.getItem(GAME.saveKey) !== rawM25, 'main save key replaced with fresh M2.5-off save');

  // (b) storage.setItem throws -> keeps original engine with zero data loss
  const throwStorage = {
    getItem: () => rawM25,
    setItem: () => { throw new Error('QuotaExceededError'); }
  };
  const r2 = archiveM25SaveIfDisabled(loadRes, throwStorage, {
    saveKey: GAME.saveKey,
    createFresh: () => new NMBEngine(20261217, { ...GAME.presets.standard, m25: false }),
    m25Live: false,
    now: () => 1700000000001
  });
  assert.equal(r2.archived, false);
  assert.equal(r2.backupKey, null);
  assert.equal(r2.engine, m25Eng, 'original M2.5 engine preserved when backup write throws');

  // (c) m25Live=true -> loads M2.5 save untouched
  const st3 = memStorage({ [GAME.saveKey]: rawM25 });
  const r3 = archiveM25SaveIfDisabled(loadRes, st3, {
    saveKey: GAME.saveKey,
    createFresh: () => new NMBEngine(20261217, { ...GAME.presets.standard, m25: false }),
    m25Live: true,
    now: () => 1700000000002
  });
  assert.equal(r3.archived, false);
  assert.equal(r3.backupKey, null);
  assert.equal(r3.engine, m25Eng);
  assert.equal(st3.getItem(GAME.saveKey), rawM25);
});

console.log(`\n${passed} passed`);
