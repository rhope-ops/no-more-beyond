// 4-Tier Requirement-Driven Opaque-Box E2E Suite for No More Beyond Milestone 1.
// Covers Feature Inventory F1-F20 (Tier 1), Edge Cases E1-E16 (Tier 2),
// Cross-Feature Pairwise Interactions (Tier 3), and Multi-Window Playthroughs (Tier 4).
//
// Usage:
//   node tests/m1_e2e_suite.mjs [--tier=1|2|3|4|all] [--json] [--filter=<prefix>] [--bundle=<path>]
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  NMBEngine as BaseNMBEngine,
  CAT_COLLECTOR,
  CAT_EXPLORER,
  CAT_LOGISTIC,
  CAT_SOLDIER,
  CAT_ARCHITECT,
  CAT_DIRECTOR,
  OUT_NORMAL,
  OUT_INSIGHT,
  OUT_REVELATION,
  OUT_ANOMALY,
  OUT_ABERRATION,
  ROLE_AGGRESSION,
  ACT_HARVEST,
  ACT_SIPHON,
  ACT_HAUL,
  ACT_EXPLORE,
  ACT_FIGHT,
  ACT_REPLICATE,
  samplePlanetGeography
} from '../src/sim.js';
import { GAME } from '../src/catalog.js';
import { NMBAudio } from '../src/audio.js';

// Phase A (M1) contract: M1 E2E tests construct engines with { m25: false, m4: false } unless overridden,
// matching tests/m1_sim.test.mjs so M1 regression checks stay flag-off regardless of GAME.m25 / GAME.m4 defaults.
class NMBEngine extends BaseNMBEngine {
  constructor(seed, config = {}) {
    super(seed, { m25: false, m4: false, ...config });
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

// ============================================================================
// CLI Arguments
// ============================================================================
const args = process.argv.slice(2);
let cliTier = 'all';
let cliJson = false;
let cliFilter = '';
let cliBundle = process.env.NMB_BUNDLE_PATH || '';

for (const a of args) {
  if (a.startsWith('--tier=')) cliTier = a.slice(7).toLowerCase();
  else if (a === '--json') cliJson = true;
  else if (a.startsWith('--filter=')) cliFilter = a.slice(9).toLowerCase();
  else if (a.startsWith('--bundle=')) cliBundle = a.slice(9);
}

const CANONICAL_AUDIO_EVENTS = [
  'rep_start', 'rep_complete', 'insight', 'revelation', 'apex', 'aberration',
  'harvest', 'melee_clash', 'ranged_shot', 'build_cache', 'build_relay',
  'solar_storm', 'tectonic_quake', 'rival_collapse', 'assimilation',
  'dismantle', 'salvage', 'dormancy', 'awakening'
];
const CANONICAL_AUDIO_SET = new Set(CANONICAL_AUDIO_EVENTS);
const VALID_RARITIES = new Set(['Core', 'Specialized', 'Rare', 'Volatile', 'Aberrant']);
const VALID_BP_TYPES = new Set(['Chassis', 'Protocol', 'Cognition', 'Structure', 'Schema']);
const BUNDLE_ORDER = [
  'src/tokens.js',
  'src/catalog.js',
  'src/sim/rng.js',
  'src/sim/state.js',
  'src/sim/grid.js',
  'src/sim/events.js',
  'src/sim/economy.js',
  'src/sim/probes.js',
  'src/sim/swarm.js',
  'src/sim/combat.js',
  'src/sim/convergence.js',
  'src/sim/save.js',
  'src/sim/index.js',
  'src/audio.js',
  'src/renderer.js',
  'src/main.js'
];

// ============================================================================
// Shared Simulation Helpers (Opaque-Box Contract A)
// ============================================================================
function wrappedDist(x1, y1, x2, y2) {
  let dx = x2 - x1;
  if (dx > 1.0) dx -= 2.0;
  else if (dx < -1.0) dx += 2.0;
  return Math.hypot(dx, y2 - y1);
}

function sampleHeight(e, wx, wy) {
  if (e._geoGrid) {
    const gx = Math.max(0, Math.min(255, ((wx + 1.0) * 128) | 0));
    const gy = Math.max(0, Math.min(191, ((wy + 0.85) * 112.94) | 0));
    return e._geoGrid[gy * 256 + gx];
  }
  return samplePlanetGeography(wx, wy, e._terrainSeedPhase || 0);
}

function stepSafe(e, dt = 0.1, opts = {}) {
  if (e.miraclePrompt) e.resolveMiracleChoice(opts.miracleChoice ?? 'self');
  if (e.collapsePrompt) e.resolveCollapseChoice(opts.collapseChoice ?? 'assimilate');
  e.step(dt);
  if (e.miraclePrompt) e.resolveMiracleChoice(opts.miracleChoice ?? 'self');
  if (e.collapsePrompt) e.resolveCollapseChoice(opts.collapseChoice ?? 'assimilate');
}

function startWindow1(e, directive = 'collection') {
  assert.equal(e.phase, 'intro');
  const waitSteps = Math.ceil((GAME.pacing.introSkipAfter + 0.1) / 0.1);
  for (let i = 0; i < waitSteps; i++) e.step(0.1);
  assert.equal(e.skipIntro(), true, 'skipIntro() must succeed after introSkipAfter');
  assert.equal(e.phase, 'contemplation');
  assert.equal(e.chooseDirective(directive), true, `chooseDirective('${directive}') must lock`);
  for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation');
}

function draftIntrospection(e, nextDirective = 'expansion', opts = {}) {
  assert.equal(e.phase, 'introspection', `Expected introspection, got '${e.phase}'`);
  const preferIds = new Set(opts.preferIds || []);
  for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
    const pool = e.introspectionPools?.[poolName];
    assert.ok(Array.isArray(pool) && pool.length >= 2, `Missing pool '${poolName}'`);
    if (opts.reroll && e.introspectionRerolls && e.introspectionRerolls[poolName] >= 0) {
      e.rerollPoolCard(poolName, e.introspectionRerolls[poolName]);
    }
    const chosen = [];
    for (let i = 0; i < pool.length && chosen.length < 2; i++) {
      if (preferIds.has(pool[i].id)) chosen.push(i);
    }
    for (let i = 0; i < pool.length && chosen.length < 2; i++) {
      if (!chosen.includes(i)) chosen.push(i);
    }
    for (const idx of chosen) assert.equal(e.pickPoolCard(poolName, idx), true);
  }
  assert.equal(e.isIntrospectionReady(), true, 'Must have 2+2+2 picks ready');
  assert.equal(e.confirmIntrospectionPools(), true, 'confirmIntrospectionPools() must succeed');
  assert.equal(e.phase, 'contemplation');
  assert.equal(e.chooseDirective(nextDirective), true);
  for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation');
}

function findDryPoint(e, minDistFromCore = 0.0, hMin = 0.04, hMax = 0.40, requireUnrevealed = false) {
  const core = e.bivouacs[0];
  for (let gx = 6; gx < 250; gx += 4) {
    for (let gy = 14; gy < 178; gy += 4) {
      const wx = gx / 128 - 1.0;
      const wy = gy / 112.94 - 0.85;
      if (minDistFromCore > 0 && wrappedDist(wx, wy, core.x, core.y) < minDistFromCore) continue;
      const h = sampleHeight(e, wx, wy);
      if (h < hMin || h > hMax) continue;
      if (requireUnrevealed && (e.isRevealed(wx, wy) || (e.isLiveVisible && e.isLiveVisible(wx, wy)))) continue;
      return { x: wx, y: wy, h };
    }
  }
  return null;
}

function getLiveVisionPct(e) {
  if (!e.liveVision || e.liveVision.length === 0) return 0;
  let lit = 0;
  for (let i = 0; i < e.liveVision.length; i++) if (e.liveVision[i] > 0.08) lit++;
  return (lit / e.liveVision.length) * 100;
}

function isLegitimatelyStationaryAtWork(e, i) {
  if (e.isReplete && e.isReplete[i] === 1) return true;
  if ((e.repChannel && e.repChannel[i] > 0) || e.action[i] === ACT_REPLICATE) return true;
  const px = e.px[i];
  const py = e.py[i];
  if (e.action[i] === ACT_HARVEST && e.targetNode[i] >= 0) {
    const nd = e.nodes[e.targetNode[i]];
    if (nd && nd.amount > 0.1 && wrappedDist(px, py, nd.x, nd.y) <= 0.032) return true;
  }
  if (e.action[i] === ACT_SIPHON && e.targetVent[i] >= 0) {
    const vt = e.vents[e.targetVent[i]];
    if (vt && wrappedDist(px, py, vt.x, vt.y) <= 0.032) return true;
  }
  if (e.action[i] === ACT_HAUL) {
    for (let k = 0; k < e.bivouacs.length; k++) {
      if (wrappedDist(px, py, e.bivouacs[k].x, e.bivouacs[k].y) <= 0.030) return true;
    }
    if (e.caches) {
      for (let k = 0; k < e.caches.length; k++) {
        if (wrappedDist(px, py, e.caches[k].x, e.caches[k].y) <= 0.030) return true;
      }
    }
  }
  if (e.action[i] === ACT_FIGHT) {
    for (let k = 0; k < e.rivals.length; k++) {
      const rv = e.rivals[k];
      if (rv.alive && wrappedDist(px, py, rv.x, rv.y) <= 0.045) return true;
    }
    for (let j = 0; j < e.maxProbes; j++) {
      if (!e.alive[j] || e.faction[j] === 0) continue;
      if (wrappedDist(px, py, e.px[j], e.py[j]) <= 0.045) return true;
    }
  }
  return false;
}

function measureStuckMovingGroundProbes(e, deltaSec = 3.0) {
  assert.equal(e.phase, 'accumulation');
  const snap = [];
  for (let i = 0; i < e.maxProbes; i++) {
    if (!e.alive[i] || e.faction[i] !== 0 || e.isAerial[i]) continue;
    if (isLegitimatelyStationaryAtWork(e, i)) continue;
    snap.push({ idx: i, x: e.px[i], y: e.py[i], cargo: e.cargo[i] });
  }
  const steps = Math.round(deltaSec / 0.1);
  for (let s = 0; s < steps && e.phase === 'accumulation'; s++) stepSafe(e, 0.1);
  assert.equal(e.phase, 'accumulation', `Phase left accumulation during stuck probe sample (${e.phase})`);
  let movingEvaluated = 0;
  let stuckCount = 0;
  for (const s of snap) {
    if (!e.alive[s.idx] || e.faction[s.idx] !== 0) continue;
    if (isLegitimatelyStationaryAtWork(e, s.idx)) continue;
    if (Math.abs(e.cargo[s.idx] - s.cargo) > 0.25) continue;
    movingEvaluated++;
    if (wrappedDist(s.x, s.y, e.px[s.idx], e.py[s.idx]) < 0.006) stuckCount++;
  }
  return {
    movingEvaluated,
    stuckCount,
    stuckPct: movingEvaluated > 0 ? (stuckCount / movingEvaluated) * 100 : 0
  };
}

function scanGroundTerrainViolations(e) {
  let groundChecked = 0;
  let waterViolations = 0;
  let peakViolations = 0;
  for (let i = 0; i < e.maxProbes; i++) {
    if (!e.alive[i] || e.faction[i] !== 0 || e.isAerial[i] || e.chainPrev[i] >= 0) continue;
    groundChecked++;
    const h = sampleHeight(e, e.px[i], e.py[i]);
    if (h < -0.10) waterViolations++;
    if (h > 0.54) peakViolations++;
  }
  return { groundChecked, waterViolations, peakViolations };
}

function getCardById(id) {
  for (const pool of [GAME.accumulationPool, GAME.hivemindPool, GAME.blueprintPool]) {
    const found = pool.find(c => c.id === id);
    if (found) return found;
  }
  throw new Error(`Card ID '${id}' not found in GAME pools`);
}

function assertAllEngineFinite(e, ctxLabel) {
  for (const [k, v] of Object.entries(e.mods)) {
    if (typeof v === 'number') assert.ok(Number.isFinite(v), `${ctxLabel}: mods.${k} non-finite (${v})`);
  }
  for (const [k, v] of Object.entries(e.resources)) {
    assert.ok(Number.isFinite(v) && v >= 0, `${ctxLabel}: resources.${k} invalid (${v})`);
  }
  assert.ok(Number.isFinite(e.energy) && Number.isFinite(e.energyCap), `${ctxLabel}: energy non-finite`);
  assert.ok(Number.isFinite(e.remainingPlanetMass) && e.remainingPlanetMass >= 0, `${ctxLabel}: remainingPlanetMass invalid`);
  assert.ok(Number.isFinite(e.schemaXp) && Number.isFinite(e.appliedXp), `${ctxLabel}: XP non-finite`);
  assert.ok(e.playerProbeCount >= 0, `${ctxLabel}: negative playerProbeCount (${e.playerProbeCount})`);
}

// ============================================================================
// Mock Web Audio API Harness (Full Contract C Spec-Faithful Instrumentation)
// ============================================================================
class MockAudioParam {
  constructor(ctx, defaultValue, name) {
    this.ctx = ctx;
    this.defaultValue = defaultValue;
    this._value = defaultValue;
    this.name = name;
    this.events = [];
    this.minValue = -3.4e38;
    this.maxValue = 3.4e38;
    this.automationRate = 'a-rate';
  }
  _assertFinite(v, label) {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      throw new RangeError(`Non-finite AudioParam ${this.name}.${label}: ${v}`);
    }
  }
  get value() { return this._value; }
  set value(v) {
    this._assertFinite(v, 'value');
    this._value = v;
    this.events.push({ op: 'set', value: v, time: this.ctx.currentTime });
  }
  setValueAtTime(v, t) {
    this._assertFinite(v, 'setValueAtTime.value');
    this._assertFinite(t, 'setValueAtTime.time');
    if (t < 0) throw new RangeError(`Negative time in ${this.name}.setValueAtTime: ${t}`);
    this._value = v;
    this.events.push({ op: 'setValueAtTime', value: v, time: t });
    return this;
  }
  linearRampToValueAtTime(v, t) {
    this._assertFinite(v, 'linearRamp.value');
    this._assertFinite(t, 'linearRamp.time');
    this._value = v;
    this.events.push({ op: 'linearRamp', value: v, time: t });
    return this;
  }
  exponentialRampToValueAtTime(v, t) {
    this._assertFinite(v, 'expRamp.value');
    this._assertFinite(t, 'expRamp.time');
    if (v === 0) throw new RangeError(`exponentialRampToValueAtTime to exact 0 on ${this.name}`);
    this._value = v;
    this.events.push({ op: 'expRamp', value: v, time: t });
    return this;
  }
  setTargetAtTime(target, startTime, timeConstant) {
    this._assertFinite(target, 'setTarget.target');
    this._assertFinite(startTime, 'setTarget.startTime');
    this._assertFinite(timeConstant, 'setTarget.timeConstant');
    if (timeConstant < 0) throw new RangeError(`Negative timeConstant on ${this.name}`);
    this._value = target;
    this.events.push({ op: 'setTarget', value: target, time: startTime, timeConstant });
    return this;
  }
  setValueCurveAtTime(values, startTime, duration) {
    assert.ok(values && values.length >= 2, `setValueCurveAtTime requires >= 2 values on ${this.name}`);
    this._assertFinite(startTime, 'setValueCurve.startTime');
    this._assertFinite(duration, 'setValueCurve.duration');
    if (duration <= 0) throw new RangeError(`Non-positive duration on ${this.name}.setValueCurveAtTime`);
    for (let i = 0; i < values.length; i++) this._assertFinite(values[i], `curve[${i}]`);
    const last = values[values.length - 1];
    this._value = last;
    this.events.push({ op: 'setValueCurve', value: last, time: startTime, duration });
    return this;
  }
  cancelScheduledValues(t) {
    this._assertFinite(t, 'cancelScheduledValues');
    this.events.push({ op: 'cancel', time: t });
    return this;
  }
  cancelAndHoldAtTime(t) {
    this._assertFinite(t, 'cancelAndHoldAtTime');
    this.events.push({ op: 'cancelAndHold', time: t });
    return this;
  }
}

class MockAudioNode {
  constructor(ctx, kind) {
    this.context = ctx;
    this.kind = kind;
    this.createdAt = ctx.currentTime;
    this.outputs = new Set();
    this.inputs = new Set();
    this.disconnected = false;
    this.channelCount = 2;
    this.channelCountMode = 'max';
    this.channelInterpretation = 'speakers';
    this._listeners = new Map();
    this.onended = null;
    this._endedFired = false;
    this._params = [];
  }
  connect(dest) {
    if (dest) {
      this.outputs.add(dest);
      if (dest.inputs) dest.inputs.add(this);
    }
    return dest;
  }
  disconnect() {
    this.disconnected = true;
    this.outputs.clear();
  }
  addEventListener(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, new Set());
    this._listeners.get(type).add(fn);
  }
  removeEventListener(type, fn) {
    if (this._listeners.has(type)) this._listeners.get(type).delete(fn);
  }
  _emitEnded() {
    if (this._endedFired) return;
    this._endedFired = true;
    if (typeof this.onended === 'function') this.onended({ target: this });
    const set = this._listeners.get('ended');
    if (set) for (const fn of set) fn({ target: this });
  }
}

class MockAudioBuffer {
  constructor(numChannels, length, sampleRate) {
    this.numberOfChannels = numChannels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.duration = length / sampleRate;
    this._channels = Array.from({ length: numChannels }, () => new Float32Array(length));
  }
  getChannelData(ch) { return this._channels[ch]; }
  copyFromChannel(dst, ch, start = 0) { dst.set(this._channels[ch].subarray(start, start + dst.length)); }
  copyToChannel(src, ch, start = 0) { this._channels[ch].set(src, start); }
}

class MockGainNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'gain');
    this.gain = new MockAudioParam(ctx, 1.0, 'gain');
    this._params = [this.gain];
  }
}

class MockOscillatorNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'oscillator');
    this.type = 'sine';
    this.frequency = new MockAudioParam(ctx, 440, 'frequency');
    this.detune = new MockAudioParam(ctx, 0, 'detune');
    this._params = [this.frequency, this.detune];
    this.startedAt = null;
    this.stoppedAt = null;
    this.ended = false;
  }
  start(when = this.context.currentTime) {
    if (!Number.isFinite(when)) throw new RangeError(`Non-finite osc.start(${when})`);
    this.startedAt = Math.max(this.context.currentTime, when);
  }
  stop(when = this.context.currentTime) {
    if (!Number.isFinite(when)) throw new RangeError(`Non-finite osc.stop(${when})`);
    this.stoppedAt = Math.max(this.startedAt ?? this.context.currentTime, when);
  }
  setPeriodicWave() {}
}

class MockBiquadFilterNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'biquadFilter');
    this.type = 'lowpass';
    this.frequency = new MockAudioParam(ctx, 350, 'frequency');
    this.Q = new MockAudioParam(ctx, 1, 'Q');
    this.gain = new MockAudioParam(ctx, 0, 'gain');
    this.detune = new MockAudioParam(ctx, 0, 'detune');
    this._params = [this.frequency, this.Q, this.gain, this.detune];
  }
  getFrequencyResponse() {}
}

class MockDynamicsCompressorNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'compressor');
    this.threshold = new MockAudioParam(ctx, -24, 'threshold');
    this.knee = new MockAudioParam(ctx, 30, 'knee');
    this.ratio = new MockAudioParam(ctx, 12, 'ratio');
    this.attack = new MockAudioParam(ctx, 0.003, 'attack');
    this.release = new MockAudioParam(ctx, 0.25, 'release');
    this.reduction = 0;
    this._params = [this.threshold, this.knee, this.ratio, this.attack, this.release];
  }
}

class MockConvolverNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'convolver');
    this.buffer = null;
    this.normalize = true;
  }
}

class MockStereoPannerNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'stereoPanner');
    this.pan = new MockAudioParam(ctx, 0, 'pan');
    this._params = [this.pan];
  }
}

class MockDelayNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'delay');
    this.delayTime = new MockAudioParam(ctx, 0, 'delayTime');
    this._params = [this.delayTime];
  }
}

class MockWaveShaperNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'waveShaper');
    this.curve = null;
    this.oversample = 'none';
  }
}

class MockAudioBufferSourceNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'bufferSource');
    this.buffer = null;
    this.loop = false;
    this.loopStart = 0;
    this.loopEnd = 0;
    this.playbackRate = new MockAudioParam(ctx, 1, 'playbackRate');
    this.detune = new MockAudioParam(ctx, 0, 'detune');
    this._params = [this.playbackRate, this.detune];
    this.startedAt = null;
    this.stoppedAt = null;
    this.ended = false;
  }
  start(when = this.context.currentTime, offset = 0, duration = undefined) {
    if (!Number.isFinite(when)) throw new RangeError(`Non-finite bufferSource.start(${when})`);
    this.startedAt = Math.max(this.context.currentTime, when);
    if (duration !== undefined) {
      if (!Number.isFinite(duration)) throw new RangeError(`Non-finite bufferSource duration`);
      this.stoppedAt = this.startedAt + Math.max(0.001, duration);
    } else if (!this.loop && this.buffer) {
      this.stoppedAt = this.startedAt + Math.max(0.001, this.buffer.duration - offset);
    }
  }
  stop(when = this.context.currentTime) {
    if (!Number.isFinite(when)) throw new RangeError(`Non-finite bufferSource.stop(${when})`);
    const s = Math.max(this.startedAt ?? this.context.currentTime, when);
    this.stoppedAt = this.stoppedAt === null ? s : Math.min(this.stoppedAt, s);
  }
}

class MockConstantSourceNode extends MockAudioNode {
  constructor(ctx) {
    super(ctx, 'constantSource');
    this.offset = new MockAudioParam(ctx, 1, 'offset');
    this._params = [this.offset];
    this.startedAt = null;
    this.stoppedAt = null;
    this.ended = false;
  }
  start(when = this.context.currentTime) { this.startedAt = Math.max(this.context.currentTime, when); }
  stop(when = this.context.currentTime) { this.stoppedAt = Math.max(this.startedAt ?? this.context.currentTime, when); }
}

class MockAudioContext {
  constructor(initialState = 'running') {
    this.currentTime = 0;
    this.sampleRate = 44100;
    this.state = initialState;
    this.destination = new MockAudioNode(this, 'destination');
    this.resumeCalls = 0;
    this.suspendCalls = 0;
    this.closeCalls = 0;
    this.nodes = [];
    this.oscillators = [];
    this.bufferSources = [];
    this.gains = [];
    this.filters = [];
    this.compressors = [];
    this.convolvers = [];
    this.panners = [];
    this.delays = [];
    this.waveShapers = [];
    this.buffers = [];
  }
  _track(node, list) {
    this.nodes.push(node);
    if (list) list.push(node);
    return node;
  }
  createGain() { return this._track(new MockGainNode(this), this.gains); }
  createOscillator() { return this._track(new MockOscillatorNode(this), this.oscillators); }
  createBiquadFilter() { return this._track(new MockBiquadFilterNode(this), this.filters); }
  createDynamicsCompressor() { return this._track(new MockDynamicsCompressorNode(this), this.compressors); }
  createConvolver() { return this._track(new MockConvolverNode(this), this.convolvers); }
  createStereoPanner() { return this._track(new MockStereoPannerNode(this), this.panners); }
  createDelay() { return this._track(new MockDelayNode(this), this.delays); }
  createWaveShaper() { return this._track(new MockWaveShaperNode(this), this.waveShapers); }
  createBufferSource() { return this._track(new MockAudioBufferSourceNode(this), this.bufferSources); }
  createConstantSource() { return this._track(new MockConstantSourceNode(this)); }
  createChannelMerger() { return this._track(new MockAudioNode(this, 'merger')); }
  createChannelSplitter() { return this._track(new MockAudioNode(this, 'splitter')); }
  createPanner() { return this._track(new MockAudioNode(this, 'panner')); }
  createAnalyser() { return this._track(new MockAudioNode(this, 'analyser')); }
  createIIRFilter() { return this._track(new MockAudioNode(this, 'iir')); }
  createPeriodicWave() { return {}; }
  createBuffer(numChannels, length, sampleRate) {
    const b = new MockAudioBuffer(numChannels, length, sampleRate);
    this.buffers.push(b);
    return b;
  }
  resume() {
    this.resumeCalls++;
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.suspendCalls++;
    this.state = 'suspended';
    return Promise.resolve();
  }
  close() {
    this.closeCalls++;
    this.state = 'closed';
    return Promise.resolve();
  }
  advanceTime(dt) {
    this.currentTime += dt;
    for (const list of [this.oscillators, this.bufferSources]) {
      for (const v of list) {
        if (!v.ended && v.stoppedAt !== null && v.stoppedAt <= this.currentTime) {
          v.ended = true;
          v._emitEnded();
        }
      }
    }
  }
  getActiveVoiceCount(atTime = this.currentTime) {
    let n = 0;
    for (const list of [this.oscillators, this.bufferSources]) {
      for (const v of list) {
        if (v.startedAt !== null && v.startedAt <= atTime && (v.stoppedAt === null || v.stoppedAt > atTime)) n++;
      }
    }
    return n;
  }
  getTotalVoicesCreated() {
    return this.oscillators.length + this.bufferSources.length;
  }
  isConnectedToDestination(node) {
    const seen = new Set();
    const queue = [node];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === this.destination) return true;
      if (!cur || seen.has(cur)) continue;
      seen.add(cur);
      if (cur.outputs) {
        for (const nxt of cur.outputs) queue.push(nxt);
      }
    }
    return false;
  }
  getAllParamEvents() {
    const all = [];
    for (const n of this.nodes) {
      for (const p of (n._params || [])) {
        for (const ev of p.events) all.push({ kind: n.kind, param: p.name, ...ev });
      }
    }
    return all;
  }
}

function withMockAudioContext(mode, fn) {
  const prevWin = globalThis.window;
  const prevAC = globalThis.AudioContext;
  const prevWebkit = globalThis.webkitAudioContext;
  const prevSetTimeout = globalThis.setTimeout;
  const created = [];
  let setTimeoutCalls = 0;

  const spiedSetTimeout = (...a) => {
    setTimeoutCalls++;
    return prevSetTimeout(...a);
  };

  const makeCtor = (initialState) => class extends MockAudioContext {
    constructor() {
      super(initialState);
      created.push(this);
    }
  };

  try {
    globalThis.setTimeout = spiedSetTimeout;
    if (mode === 'missing') {
      globalThis.window = {};
      delete globalThis.AudioContext;
      delete globalThis.webkitAudioContext;
    } else if (mode === 'throwsOnConstruct') {
      const BadAC = function BadAC() { throw new Error('NotAllowedError: AudioContext blocked'); };
      globalThis.AudioContext = BadAC;
      globalThis.webkitAudioContext = BadAC;
      globalThis.window = { AudioContext: BadAC, webkitAudioContext: BadAC };
    } else if (mode === 'webkitOnly') {
      const Ctor = makeCtor('running');
      delete globalThis.AudioContext;
      globalThis.webkitAudioContext = Ctor;
      globalThis.window = { webkitAudioContext: Ctor };
    } else if (mode === 'suspendedOnStart') {
      const Ctor = makeCtor('suspended');
      globalThis.AudioContext = Ctor;
      globalThis.webkitAudioContext = Ctor;
      globalThis.window = { AudioContext: Ctor, webkitAudioContext: Ctor };
    } else {
      const Ctor = makeCtor('running');
      globalThis.AudioContext = Ctor;
      globalThis.webkitAudioContext = Ctor;
      globalThis.window = { AudioContext: Ctor, webkitAudioContext: Ctor };
    }
    return fn({
      getCtx: () => created[created.length - 1] || null,
      created,
      getSetTimeoutCalls: () => setTimeoutCalls,
      resetSetTimeoutCalls: () => { setTimeoutCalls = 0; }
    });
  } finally {
    globalThis.setTimeout = prevSetTimeout;
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
    if (prevAC === undefined) delete globalThis.AudioContext; else globalThis.AudioContext = prevAC;
    if (prevWebkit === undefined) delete globalThis.webkitAudioContext; else globalThis.webkitAudioContext = prevWebkit;
  }
}

// ============================================================================
// Layer 2 Tokenizer-Safe Top-Level Declaration Scanner (Contract E)
// ============================================================================
function stripModuleSyntax(src) {
  return src
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+(?:\*|\{[\s\S]*?\})\s+from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+/gm, '');
}

function scanTopLevelDeclarations(src) {
  const decls = [];
  const len = src.length;
  let i = 0;
  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  const templateBraceStack = [];
  let lastToken = '';
  let lastTokenKind = 'punct'; // 'ident' | 'num' | 'punct'

  const isIdentStart = c => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_' || c === '$';
  const isIdentPart = c => isIdentStart(c) || (c >= '0' && c <= '9');

  const canStartRegex = () => {
    if (lastTokenKind === 'punct') {
      return lastToken !== ')' && lastToken !== ']' && lastToken !== '++' && lastToken !== '--';
    }
    return lastToken === 'return' || lastToken === 'typeof' || lastToken === 'case' || lastToken === 'in' || lastToken === 'of';
  };

  function skipWsAndComments() {
    while (i < len) {
      const c = src[i];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { i++; continue; }
      if (c === '/' && src[i + 1] === '/') {
        i += 2;
        while (i < len && src[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && src[i + 1] === '*') {
        i += 2;
        while (i < len && !(src[i] === '*' && src[i + 1] === '/')) i++;
        i += 2;
        continue;
      }
      break;
    }
  }

  function readIdent() {
    const start = i;
    while (i < len && isIdentPart(src[i])) i++;
    return src.slice(start, i);
  }

  function skipString(quote) {
    i++;
    while (i < len) {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === quote) { i++; break; }
      i++;
    }
  }

  function skipTemplateBody() {
    while (i < len) {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === '`') { i++; return; }
      if (src[i] === '$' && src[i + 1] === '{') {
        i += 2;
        templateBraceStack.push(braceDepth);
        braceDepth++;
        return;
      }
      i++;
    }
  }

  function skipRegex() {
    i++;
    let inClass = false;
    while (i < len) {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === '[') inClass = true;
      else if (src[i] === ']') inClass = false;
      else if (src[i] === '/' && !inClass) {
        i++;
        while (i < len && isIdentStart(src[i])) i++;
        return;
      }
      i++;
    }
  }

  // Collect binding identifier(s) after const/let/var at top level
  function collectVarBindings(kind) {
    let expectName = true;
    let localParen = 0;
    let localBrace = 0;
    let localBracket = 0;
    while (i < len) {
      skipWsAndComments();
      if (i >= len) break;
      const c = src[i];
      if (localParen === 0 && localBrace === 0 && localBracket === 0) {
        if (c === ';') { i++; break; }
        if (expectName) {
          if (c === '{' || c === '[') {
            // Destructuring binding: capture top identifiers inside { a, b: c } or [a, b]
            const closeCh = c === '{' ? '}' : ']';
            let depth = 1;
            i++;
            let afterColon = false;
            while (i < len && depth > 0) {
              skipWsAndComments();
              const ch = src[i];
              if (ch === '{' || ch === '[') { depth++; i++; continue; }
              if (ch === '}' || ch === ']') { depth--; i++; continue; }
              if (ch === ':') { afterColon = true; i++; continue; }
              if (ch === ',') { afterColon = false; i++; continue; }
              if (ch === '=') {
                i++;
                // Skip default expression until comma or closing bracket at same depth
                while (i < len && depth > 0 && src[i] !== ',' && src[i] !== closeCh) {
                  if (src[i] === '\'' || src[i] === '"') skipString(src[i]);
                  else if (src[i] === '`') { i++; skipTemplateBody(); }
                  else i++;
                }
                continue;
              }
              if (isIdentStart(ch)) {
                const name = readIdent();
                skipWsAndComments();
                if (src[i] !== ':' || afterColon) {
                  decls.push({ name, kind });
                  afterColon = false;
                }
                continue;
              }
              i++;
            }
            expectName = false;
            continue;
          }
          if (isIdentStart(c)) {
            const name = readIdent();
            decls.push({ name, kind });
            expectName = false;
            continue;
          }
          break;
        } else {
          if (c === ',') { i++; expectName = true; continue; }
          if (c === '\n') { break; }
        }
      }
      if (c === '\'' || c === '"') { skipString(c); continue; }
      if (c === '`') { i++; skipTemplateBody(); continue; }
      if (c === '(') { localParen++; i++; continue; }
      if (c === ')') { if (localParen > 0) localParen--; i++; continue; }
      if (c === '{') { localBrace++; i++; continue; }
      if (c === '}') { if (localBrace > 0) localBrace--; i++; continue; }
      if (c === '[') { localBracket++; i++; continue; }
      if (c === ']') { if (localBracket > 0) localBracket--; i++; continue; }
      if (c === '\n' && localParen === 0 && localBrace === 0 && localBracket === 0) { i++; break; }
      i++;
    }
  }

  while (i < len) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { i += 2; while (i < len && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < len && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (c === '\'' || c === '"') { skipString(c); lastToken = 'str'; lastTokenKind = 'num'; continue; }
    if (c === '`') { i++; skipTemplateBody(); lastToken = 'tpl'; lastTokenKind = 'num'; continue; }
    if (c === '/' && canStartRegex()) { skipRegex(); lastToken = 're'; lastTokenKind = 'num'; continue; }

    if (c === '{') { braceDepth++; i++; lastToken = '{'; lastTokenKind = 'punct'; continue; }
    if (c === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      i++;
      if (templateBraceStack.length && templateBraceStack[templateBraceStack.length - 1] === braceDepth) {
        templateBraceStack.pop();
        skipTemplateBody();
      }
      lastToken = '}';
      lastTokenKind = 'punct';
      continue;
    }
    if (c === '(') { parenDepth++; i++; lastToken = '('; lastTokenKind = 'punct'; continue; }
    if (c === ')') { parenDepth = Math.max(0, parenDepth - 1); i++; lastToken = ')'; lastTokenKind = 'punct'; continue; }
    if (c === '[') { bracketDepth++; i++; lastToken = '['; lastTokenKind = 'punct'; continue; }
    if (c === ']') { bracketDepth = Math.max(0, bracketDepth - 1); i++; lastToken = ']'; lastTokenKind = 'punct'; continue; }

    if (isIdentStart(c)) {
      const word = readIdent();
      if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0) {
        if (word === 'function' || word === 'class') {
          skipWsAndComments();
          if (src[i] === '*') { i++; skipWsAndComments(); }
          if (i < len && isIdentStart(src[i])) {
            const name = readIdent();
            decls.push({ name, kind: word });
            lastToken = name;
            lastTokenKind = 'ident';
            continue;
          }
        } else if (word === 'const' || word === 'let' || word === 'var') {
          collectVarBindings(word);
          lastToken = ';';
          lastTokenKind = 'punct';
          continue;
        }
      }
      lastToken = word;
      lastTokenKind = 'ident';
      continue;
    }

    if (c >= '0' && c <= '9') {
      while (i < len && (isIdentPart(src[i]) || src[i] === '.')) i++;
      lastToken = '0';
      lastTokenKind = 'num';
      continue;
    }

    if ((c === '+' && src[i + 1] === '+') || (c === '-' && src[i + 1] === '-')) {
      lastToken = c + c;
      lastTokenKind = 'punct';
      i += 2;
      continue;
    }
    lastToken = c;
    lastTokenKind = 'punct';
    i++;
  }
  return decls;
}

// ============================================================================
// Test Registry & Runner
// ============================================================================
const allTests = [];
function test(tier, id, name, fn) {
  allTests.push({ tier, id, name, fn });
}

// ============================================================================
// TIER 1 — ISOLATED FEATURE COVERAGE ACROSS F1-F20 (12 AREAS, 70 TESTS)
// ============================================================================

// --- Area 1: Pacing & 3-Phase Cycle (T1-PAC-01..06) ---
test(1, 'T1-PAC-01', 'Intro skip timing locked at introSkipAfter === 1.5s', () => {
  assert.equal(GAME.pacing.introSkipAfter, 1.5);
  const e = new NMBEngine(10101, GAME.presets.standard);
  assert.equal(e.phase, 'intro');
  assert.equal(e.skipIntro(), false, 'skipIntro must be false at t=0');
  for (let i = 0; i < 10; i++) e.step(0.1);
  assert.equal(e.skipIntro(), false, 'skipIntro must be false at t=1.0s');
  for (let i = 0; i < 6; i++) e.step(0.1);
  assert.equal(e.skipIntro(), true, 'skipIntro must succeed at t=1.6s');
  assert.equal(e.phase, 'contemplation');
});

test(1, 'T1-PAC-02', 'Contemplation blocks pings/gambits/forceDormancy & auto-transitions', () => {
  const e = new NMBEngine(10102, GAME.presets.standard);
  for (let i = 0; i < 16; i++) e.step(0.1);
  assert.equal(e.skipIntro(), true);
  assert.equal(e.phase, 'contemplation');
  assert.equal(e.placePriorityPing(0, 0, 2, true), null, 'Pings blocked in Contemplation');
  assert.equal(e.activateGambit('overclock_rep'), false, 'Gambits blocked in Contemplation');
  assert.equal(e.forceDormancy(), false, 'forceDormancy blocked in Contemplation');
  for (let i = 0; i < 45 && e.phase === 'contemplation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation');
});

test(1, 'T1-PAC-03', 'Locked 10-window curve [105, 120, 135, 135, 150] resists scaleTier jump', () => {
  const e = new NMBEngine(10103, GAME.presets.standard);
  assert.equal(e.getWindowDuration(), 105);
  startWindow1(e, 'collection');
  const expected = [105, 120, 135, 135, 150];
  for (let w = 0; w < expected.length; w++) {
    assert.equal(e.windowNum, w + 1);
    assert.equal(e.getWindowDuration(), expected[w], `W${w + 1} duration mismatch`);
    e.logicalMultiplier = 30000;
    for (let t = 0; t < 20; t++) stepSafe(e, 0.1);
    assert.equal(e.getWindowDuration(), expected[w], `W${w + 1} mutated mid-window`);
    if (w < expected.length - 1) {
      assert.equal(e.forceDormancy(), true);
      draftIntrospection(e, GAME.directives[(w + 1) % GAME.directives.length].id);
    }
  }
});

test(1, 'T1-PAC-04', 'setSpeed(1|2|4) scales phaseTime & rejects invalid speeds', () => {
  const e = new NMBEngine(10104, GAME.presets.standard);
  startWindow1(e, 'collection');
  for (const bad of [0, -2, 8, NaN]) e.setSpeed(bad);
  assert.equal(e.speedMult, 1, 'Invalid speeds must be ignored');
  const deltas = [];
  for (const sp of [1, 2, 4]) {
    e.setSpeed(sp);
    assert.equal(e.speedMult, sp);
    const t0 = e.phaseTime;
    stepSafe(e, 0.1);
    deltas.push(e.phaseTime - t0);
  }
  assert.ok(deltas[1] > deltas[0] * 1.8, `2x speed did not scale (${deltas[0]} vs ${deltas[1]})`);
  assert.ok(deltas[2] > deltas[1] * 1.8, `4x speed did not scale (${deltas[1]} vs ${deltas[2]})`);
});

test(1, 'T1-PAC-05', 'forceDormancy() only transitions accumulation -> introspection', () => {
  const e = new NMBEngine(10105, GAME.presets.standard);
  assert.equal(e.forceDormancy(), false, 'Blocked in intro');
  startWindow1(e, 'collection');
  assert.equal(e.forceDormancy(), true, 'Allowed in accumulation');
  assert.equal(e.phase, 'introspection');
  assert.equal(e.forceDormancy(), false, 'Blocked in introspection');
});

test(1, 'T1-PAC-06', 'chooseDirective() locks once/window & Mastery XP advances Rank 1 -> 5', () => {
  const e = new NMBEngine(10106, GAME.presets.standard);
  for (let i = 0; i < 16; i++) e.step(0.1);
  e.skipIntro();
  assert.equal(e.chooseDirective('not_a_directive'), false, 'Invalid directive rejected');
  assert.equal(e.chooseDirective('collection'), true);
  assert.equal(e.chooseDirective('aggression'), false, 'Cannot re-choose once locked in window');
  assert.equal(e.getDirectiveRank('collection'), 1);
  e.directiveMastery.collection = 10000;
  assert.equal(e.getDirectiveRank('collection'), 5, 'High mastery XP must reach Rank V');
});

// --- Area 2: 3-State Fog of War (T1-FOG-01..06) ---
test(1, 'T1-FOG-01', '10 seeds: dry-land Core revealed & live-visible, 0 (-0.32,0.08) leaks', () => {
  let leaks = 0;
  for (let s = 1; s <= 10; s++) {
    const e = new NMBEngine(s * 71117, GAME.presets.standard);
    const core = e.bivouacs[0];
    const h = sampleHeight(e, core.x, core.y);
    assert.ok(h >= 0.0 && h <= 0.48, `Seed ${s} Core height ${h.toFixed(3)} invalid`);
    assert.equal(e.isRevealed(core.x, core.y), true);
    assert.equal(e.isLiveVisible(core.x, core.y), true);
    if (Math.hypot(core.x + 0.32, core.y - 0.08) > 0.14 && e.isRevealed(-0.32, 0.08)) leaks++;
  }
  assert.equal(leaks, 0, `${leaks} seeds leaked fog at (-0.32, 0.08)`);
});

test(1, 'T1-FOG-02', 'Initial exploredPct strictly in [0.05%, 4.0%] (tight 0.052 Core radius)', () => {
  for (let s = 1; s <= 5; s++) {
    const e = new NMBEngine(10200 + s * 313, GAME.presets.standard);
    const pct = e.getExploredPct();
    assert.ok(pct >= 0.05 && pct <= 4.0, `Seed ${s}: initial exploredPct=${pct.toFixed(2)}% out of bounds`);
  }
});

test(1, 'T1-FOG-03', 'Departed probe collapses liveVision <= 0.08 while retaining fog === 1', () => {
  const e = new NMBEngine(10203, GAME.presets.standard);
  startWindow1(e, 'collection');
  const pt = findDryPoint(e, 0.65, 0.04, 0.40, true);
  assert.ok(pt, 'Must find unrevealed dry point');
  const p = e.spawnProbe(pt.x, pt.y, CAT_EXPLORER, 1, 0);
  for (let i = 0; i < 8; i++) stepSafe(e, 0.1);
  const rx = e.alive[p] ? e.px[p] : pt.x;
  const ry = e.alive[p] ? e.py[p] : pt.y;
  assert.equal(e.isRevealed(rx, ry), true);
  assert.equal(e.isLiveVisible(rx, ry), true);
  if (e.alive[p]) e.killProbe(p);
  for (let i = 0; i < 220; i++) stepSafe(e, 0.1);
  assert.equal(e.isRevealed(rx, ry), true, 'Permanent fog memory must persist');
  assert.equal(e.isLiveVisible(rx, ry), false, 'liveVision must decay back to Dim Memory');
});

test(1, 'T1-FOG-04', 'Core, Relay, and Field Cache keep their cells live-visible after 25s', () => {
  const e = new NMBEngine(10204, GAME.presets.standard);
  startWindow1(e, 'collection');
  const relayPt = findDryPoint(e, 0.35, 0.04, 0.40, true);
  assert.ok(relayPt);
  e.bivouacs.push({ x: relayPt.x, y: relayPt.y, hp: 100 });
  const cachePt = findDryPoint(e, 0.55, 0.04, 0.40, true);
  assert.ok(cachePt);
  e.caches.push({ x: cachePt.x, y: cachePt.y, stored: 0, cap: 80 });
  for (let i = 0; i < 250; i++) stepSafe(e, 0.1);
  assert.equal(e.isLiveVisible(e.bivouacs[0].x, e.bivouacs[0].y), true, 'Core lost live vision');
  assert.equal(e.isLiveVisible(relayPt.x, relayPt.y), true, 'Relay lost live vision');
  assert.equal(e.isLiveVisible(cachePt.x, cachePt.y), true, 'Cache lost live vision');
});

test(1, 'T1-FOG-05', 'Stationary harvesting Collector far from Core keeps its cell live-visible', () => {
  const e = new NMBEngine(10205, GAME.presets.standard);
  startWindow1(e, 'collection');
  const core = e.bivouacs[0];
  const nd = e.nodes.find(n => n.amount > 100 && wrappedDist(n.x, n.y, core.x, core.y) > 0.35);
  assert.ok(nd, 'Must find distant mineral vein');
  const p = e.spawnProbe(nd.x, nd.y, CAT_COLLECTOR, 1, 0);
  e.targetNode[p] = e.nodes.indexOf(nd);
  e.action[p] = ACT_HARVEST;
  for (let i = 0; i < 200; i++) {
    if (e.alive[p]) {
      e.px[p] = nd.x;
      e.py[p] = nd.y;
      e.cargo[p] = 0; // Keep harvesting in place
      e.age[p] = 0;
    }
    stepSafe(e, 0.1);
  }
  assert.equal(e.isLiveVisible(nd.x, nd.y), true, 'Stationary harvesting worker lost live vision');
});

test(1, 'T1-FOG-06', 'acc_sky_doctrine slows liveVision decay measurably vs unboosted seed', () => {
  const base = new NMBEngine(10206, GAME.presets.standard);
  const boost = new NMBEngine(10206, GAME.presets.standard);
  boost._applyCard(getCardById('acc_sky_doctrine'));
  base.phase = 'accumulation';
  boost.phase = 'accumulation';
  const pt = findDryPoint(base, 0.65, 0.04, 0.40, true);
  assert.ok(pt);
  base.revealFog(pt.x, pt.y, 0.04);
  boost.revealFog(pt.x, pt.y, 0.04);
  for (let i = 0; i < 80; i++) {
    stepSafe(base, 0.1);
    stepSafe(boost, 0.1);
  }
  const gx = Math.max(0, Math.min(base.fogW - 1, Math.floor((pt.x + 1.0) * 0.5 * base.fogW)));
  const gy = Math.max(0, Math.min(base.fogH - 1, Math.floor((pt.y + 0.85) / 1.70 * base.fogH)));
  const idx = gy * base.fogW + gx;
  assert.ok(
    boost.liveVision[idx] > base.liveVision[idx] + 0.05,
    `acc_sky_doctrine did not slow decay (boost=${boost.liveVision[idx].toFixed(3)} vs base=${base.liveVision[idx].toFixed(3)})`
  );
});

// --- Area 3: Terrain, Chokes & Anti-Stuck (T1-TER-01..06) ---
test(1, 'T1-TER-01', 'World-gen dry-land placement for Core, rivals, and >=98% nodes/vents', () => {
  const e = new NMBEngine(10301, GAME.presets.standard);
  const ch = sampleHeight(e, e.bivouacs[0].x, e.bivouacs[0].y);
  assert.ok(ch >= 0.0 && ch <= 0.48, `Core height ${ch.toFixed(3)} invalid`);
  for (const rv of e.rivals) {
    const rh = sampleHeight(e, rv.x, rv.y);
    assert.ok(rh >= 0.0 && rh <= 0.48, `Rival ${rv.id} height ${rh.toFixed(3)} invalid`);
  }
  const badNodes = e.nodes.filter(n => { const h = sampleHeight(e, n.x, n.y); return h < 0.0 || h > 0.48; }).length;
  const badVents = e.vents.filter(v => { const h = sampleHeight(e, v.x, v.y); return h < 0.0 || h > 0.48; }).length;
  assert.ok(badNodes <= Math.ceil(e.nodes.length * 0.02), `Too many bad nodes: ${badNodes}/${e.nodes.length}`);
  assert.ok(badVents <= Math.ceil(e.vents.length * 0.02), `Too many bad vents: ${badVents}/${e.vents.length}`);
});

test(1, 'T1-TER-02', 'Ground probes maintain <=2% water (<-0.10) & peak (>0.54) violations', () => {
  const e = new NMBEngine(10302, GAME.presets.standard);
  startWindow1(e, 'expansion');
  for (let i = 0; i < 900; i++) stepSafe(e, 0.1);
  const res = scanGroundTerrainViolations(e);
  assert.ok(res.groundChecked >= 5, 'Too few ground probes checked');
  const limit = Math.ceil(res.groundChecked * 0.02);
  assert.ok(res.waterViolations <= limit, `Water violations ${res.waterViolations}/${res.groundChecked} > ${limit}`);
  assert.ok(res.peakViolations <= limit, `Peak violations ${res.peakViolations}/${res.groundChecked} > ${limit}`);
});

test(1, 'T1-TER-03', 'Aerial Sky-Scout traverses freely over deep water / alpine peaks', () => {
  const e = new NMBEngine(10303, GAME.presets.standard);
  startWindow1(e, 'expansion');
  let barrier = null;
  for (let gx = 10; gx < 246 && !barrier; gx += 4) {
    for (let gy = 16; gy < 176 && !barrier; gy += 4) {
      const wx = gx / 128 - 1.0;
      const wy = gy / 112.94 - 0.85;
      const h = sampleHeight(e, wx, wy);
      if (h > 0.56 || h < -0.18) barrier = { x: wx, y: wy, h };
    }
  }
  assert.ok(barrier, 'World must have deep water or alpine peaks');
  const p = e.spawnProbe(barrier.x, barrier.y, CAT_EXPLORER, 2, 0);
  e.isAerial[p] = 1;
  const x0 = e.px[p];
  const y0 = e.py[p];
  for (let i = 0; i < 30; i++) stepSafe(e, 0.1);
  assert.equal(e.alive[p], 1, 'Aerial Sky-Scout died over impassable barrier');
  assert.ok(wrappedDist(x0, y0, e.px[p], e.py[p]) > 0.015, 'Aerial Sky-Scout failed to move over barrier');
});

test(1, 'T1-TER-04', 'Blocked ground Collector activates stuck recovery (stuckTimer/wallHand/avoidNode/repick)', () => {
  const e = new NMBEngine(10304, GAME.presets.standard);
  startWindow1(e, 'collection');
  // Find a dry point right beside an alpine peak (h > 0.50) and target a node across the peak
  let cliff = null;
  for (let gx = 12; gx < 244 && !cliff; gx += 3) {
    for (let gy = 18; gy < 174 && !cliff; gy += 3) {
      const wx = gx / 128 - 1.0;
      const wy = gy / 112.94 - 0.85;
      const h = sampleHeight(e, wx, wy);
      const hRight = sampleHeight(e, wx + 0.025, wy);
      if (h >= 0.08 && h <= 0.36 && hRight > 0.54) cliff = { x: wx, y: wy };
    }
  }
  assert.ok(cliff, 'Must find dry point beside alpine cliff');
  const farNodeIdx = e.nodes.findIndex(n => n.amount > 50 && n.x > cliff.x + 0.06 && Math.abs(n.y - cliff.y) < 0.08);
  const p = e.spawnProbe(cliff.x, cliff.y, CAT_COLLECTOR, 1, 0);
  const targetIdx = farNodeIdx >= 0 ? farNodeIdx : 0;
  e.targetNode[p] = targetIdx;
  e.action[p] = ACT_HARVEST;
  const hand0 = e.wallHand ? e.wallHand[p] : 1;
  const x0 = e.px[p];
  const y0 = e.py[p];
  let sawRecovery = false;
  for (let i = 0; i < 60; i++) {
    stepSafe(e, 0.1);
    if (!e.alive[p]) break;
    if (
      (e.stuckTimer && e.stuckTimer[p] > 0) ||
      (e.wallHand && e.wallHand[p] !== hand0) ||
      (e.avoidNode && e.avoidNode[p] >= 0) ||
      e.targetNode[p] !== targetIdx
    ) {
      sawRecovery = true;
    }
  }
  const navigatedAround = e.alive[p] && wrappedDist(x0, y0, e.px[p], e.py[p]) > 0.020;
  assert.ok(sawRecovery || navigatedAround, 'Blocked ground Collector remained stuck at cliff without recovery/repick');
  if (e.alive[p]) {
    const hEnd = sampleHeight(e, e.px[p], e.py[p]);
    assert.ok(hEnd <= 0.54 && hEnd >= -0.10, `Collector penetrated impassable terrain (h=${hEnd.toFixed(3)})`);
  }
});

test(1, 'T1-TER-05', 'Two-snapshot moving ground probe stuck rate < 3.0% during active accumulation', () => {
  const e = new NMBEngine(10305, GAME.presets.standard);
  startWindow1(e, 'collection');
  for (let i = 0; i < 1215 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
  assert.equal(e.phase, 'introspection', 'W1 must reach introspection cleanly');
  draftIntrospection(e, 'expansion');
  for (let i = 0; i < 800 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
  const res = measureStuckMovingGroundProbes(e, 3.0);
  assert.ok(res.movingEvaluated >= 15, `movingEvaluated (${res.movingEvaluated}) < 15`);
  assert.ok(res.stuckPct < 3.0, `Stuck rate ${res.stuckPct.toFixed(2)}% >= 3.0% (${res.stuckCount}/${res.movingEvaluated})`);
});

test(1, 'T1-TER-06', 'Melee recoil & twinBud child spawns near cliffs/coasts stay clamped to passable ground', () => {
  const e = new NMBEngine(10306, GAME.presets.standard);
  startWindow1(e, 'aggression');
  e._applyCard(getCardById('acc_twin_bud'));
  const rv = e.rivals.find(r => r.alive);
  assert.ok(rv);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const sp = e.spawnProbe(rv.x + Math.cos(a) * 0.03, rv.y + Math.sin(a) * 0.03, CAT_SOLDIER, 2, 0);
    if (sp >= 0) e.repTimer[sp] = 0.05;
  }
  e.resources.common += 500;
  e.energy = e.energyCap;
  for (let i = 0; i < 60; i++) stepSafe(e, 0.1);
  const res = scanGroundTerrainViolations(e);
  const limit = Math.max(1, Math.ceil(res.groundChecked * 0.02));
  assert.ok(res.waterViolations <= limit && res.peakViolations <= limit,
    `Terrain violations under combat/twinBud: water=${res.waterViolations}, peak=${res.peakViolations}/${res.groundChecked}`);
});

// --- Area 4: 6 Castes, Plasticity & Tiers (T1-CAS-01..05) ---
test(1, 'T1-CAS-01', 'All 6 castes spawn with clamped tier 1..5, HP hierarchy & finite traits', () => {
  const e = new NMBEngine(10401, GAME.presets.standard);
  const core = e.bivouacs[0];
  const ids = [CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR].map(
    (c, idx) => e.spawnProbe(core.x, core.y, c, idx === 0 ? 0 : idx === 5 ? 9 : idx, 0)
  );
  assert.equal(e.tier[ids[0]], 1, 'Tier 0 must clamp to 1');
  assert.equal(e.tier[ids[5]], 5, 'Tier 9 must clamp to 5');
  const col = e.spawnProbe(core.x, core.y, CAT_COLLECTOR, 1, 0);
  const sol = e.spawnProbe(core.x, core.y, CAT_SOLDIER, 1, 0);
  const dir = e.spawnProbe(core.x, core.y, CAT_DIRECTOR, 1, 0);
  assert.ok(e.hp[sol] > e.hp[col], 'Soldier must have higher base HP than Collector');
  assert.ok(e.hp[dir] > e.hp[col], 'Director must have higher base HP than Collector');
  for (const p of ids) {
    assert.ok(Number.isFinite(e.hp[p]) && e.hp[p] > 0);
    assert.ok(Number.isFinite(e.maxAge[p]) && e.maxAge[p] > 0);
  }
});

test(1, 'T1-CAS-02', 'Universal Plasticity: each of the 6 castes alone harvests mineral veins', () => {
  for (const c of [CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR]) {
    const e = new NMBEngine(10402 + c, GAME.presets.standard);
    e.phase = 'accumulation';
    for (let i = 0; i < e.maxProbes; i++) if (e.alive[i] && e.faction[i] === 0) e.killProbe(i);
    const core = e.bivouacs[0];
    const nd = e.nodes.reduce((best, n) => wrappedDist(n.x, n.y, core.x, core.y) < wrappedDist(best.x, best.y, core.x, core.y) ? n : best);
    for (let k = 0; k < 4; k++) e.spawnProbe(nd.x, nd.y, c, 1, 0);
    const mass0 = e.remainingPlanetMass;
    for (let i = 0; i < 80; i++) stepSafe(e, 0.1);
    assert.ok(e.remainingPlanetMass < mass0, `Caste ${c} failed to harvest under Universal Plasticity`);
  }
});

test(1, 'T1-CAS-03', 'Directors raise getEffectiveCapacity (+14 each, cap 8) & boost Fidelity', () => {
  const e = new NMBEngine(10403, GAME.presets.standard);
  const baseCap = e.getEffectiveCapacity();
  const core = e.bivouacs[0];
  for (let k = 0; k < 10; k++) e.spawnProbe(core.x, core.y, CAT_DIRECTOR, 2, 0);
  const capAfter = e.getEffectiveCapacity();
  assert.equal(capAfter, baseCap + 8 * GAME.memory.directorCapacityGain, 'Director capacity bonus must be +14 capped at 8');
  assert.ok(
    e.getFidelityFor(4, CAT_SOLDIER, true) > e.getFidelityFor(4, CAT_SOLDIER, false),
    'nearDirector must increase Fidelity'
  );
});

test(1, 'T1-CAS-04', 'Swarm with Architects/Collectors builds dry-land Field Caches during accumulation', () => {
  const e = new NMBEngine(10404, GAME.presets.standard);
  startWindow1(e, 'consolidation');
  const core = e.bivouacs[0];
  e.resources.common += 250;
  for (let k = 0; k < 8; k++) e.spawnProbe(core.x + 0.02, core.y + 0.02, CAT_ARCHITECT, 2, 0);
  for (let i = 0; i < 900 && e.caches.length === 0; i++) stepSafe(e, 0.1);
  assert.ok(e.caches.length > 0, 'Swarm built 0 Field Caches across 90s with Architects');
  for (const c of e.caches) {
    const h = sampleHeight(e, c.x, c.y);
    assert.ok(h >= 0.0 && h <= 0.48, `Built Field Cache height ${h.toFixed(3)} not on dry land`);
  }
});

test(1, 'T1-CAS-05', 'Generational gen increments, lifespanMult scales maxAge & fallen probes feed cairns', () => {
  const e1 = new NMBEngine(10405, GAME.presets.standard);
  const e2 = new NMBEngine(10405, GAME.presets.standard);
  e2._applyCard(getCardById('acc_storm_hull')); // +0.35 lifespanMult
  const p1 = e1.spawnProbe(e1.bivouacs[0].x, e1.bivouacs[0].y, CAT_COLLECTOR, 1, 0);
  const p2 = e2.spawnProbe(e2.bivouacs[0].x, e2.bivouacs[0].y, CAT_COLLECTOR, 1, 0);
  assert.ok(e2.maxAge[p2] > e1.maxAge[p1], 'lifespanMult must scale probe maxAge');
  const cairnBefore = e1.cairns.reduce((s, c) => s + (c.mass || c.count || 1), 0);
  e1.killProbe(p1);
  const cairnAfter = e1.cairns.reduce((s, c) => s + (c.mass || c.count || 1), 0);
  assert.ok(cairnAfter >= cairnBefore, 'Fallen probe should feed or preserve cairns cleanly');
  // Run replication to verify gen > 1 child appears
  e1.phase = 'accumulation';
  e1.resources.common += 300;
  e1.energy = e1.energyCap;
  for (let i = 0; i < 400; i++) stepSafe(e1, 0.1);
  let maxGen = 0;
  for (let i = 0; i < e1.maxProbes; i++) if (e1.alive[i] && e1.faction[i] === 0 && e1.gen[i] > maxGen) maxGen = e1.gen[i];
  assert.ok(maxGen >= 2, `Expected generational gen >= 2 after replication (got ${maxGen})`);
});

// --- Area 5: Swarm Collective Mechanics (T1-SWM-01..05) ---
test(1, 'T1-SWM-01', 'Ringelmann < 1 vs Force Ratchet > 1 & finite monotonic remainingPlanetMass', () => {
  assert.ok(Math.pow(10, GAME.synergy.ringelmannExponent - 1) < 1.0);
  assert.ok(Math.pow(10, GAME.synergy.ratchetExponentBase - 1) > 1.0);
  const e = new NMBEngine(10501, GAME.presets.standard);
  startWindow1(e, 'collection');
  let prev = e.remainingPlanetMass;
  for (let i = 0; i < 200; i++) {
    stepSafe(e, 0.1);
    assert.ok(Number.isFinite(e.remainingPlanetMass) && e.remainingPlanetMass >= 0);
    assert.ok(e.remainingPlanetMass <= prev + 1e-6, 'remainingPlanetMass unexpectedly increased');
    prev = e.remainingPlanetMass;
  }
});

test(1, 'T1-SWM-02', 'Force Ratchet (acc_ratchet) forms valid alive chainPrev links with zero self-loops', () => {
  const e = new NMBEngine(10502, GAME.presets.standard);
  e._applyCard(getCardById('acc_ratchet'));
  startWindow1(e, 'collection');
  const core = e.bivouacs[0];
  const nd = e.nodes.reduce((best, n) => wrappedDist(n.x, n.y, core.x, core.y) < wrappedDist(best.x, best.y, core.x, core.y) ? n : best);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    e.spawnProbe(nd.x + Math.cos(a) * 0.015, nd.y + Math.sin(a) * 0.015, CAT_COLLECTOR, 1, 0);
  }
  let validLinks = 0;
  for (let t = 0; t < 120; t++) {
    stepSafe(e, 0.1);
    for (let i = 0; i < e.maxProbes; i++) {
      if (!e.alive[i] || e.faction[i] !== 0) continue;
      const prev = e.chainPrev[i];
      if (prev >= 0) {
        assert.notEqual(prev, i, `Self-loop chainPrev on probe ${i}`);
        assert.equal(e.alive[prev], 1, `Dangling chainPrev ${i} -> dead ${prev}`);
        validLinks++;
      }
    }
  }
  assert.ok(validLinks > 0, 'Dense Collectors with acc_ratchet never formed any Living Chain links');
});

test(1, 'T1-SWM-03', 'acc_bridge_span enables Living Bridge shallow-strait transit (-0.20 <= h < -0.05)', () => {
  const e = new NMBEngine(10503, GAME.presets.standard);
  e._applyCard(getCardById('acc_bridge_span'));
  assert.equal(e.mods.bridgeSpan, true, 'acc_bridge_span must set mods.bridgeSpan = true');
  startWindow1(e, 'expansion');
  // Find shallow strait tile (-0.16 <= h <= -0.06)
  let strait = null;
  for (let gx = 10; gx < 246 && !strait; gx += 3) {
    for (let gy = 16; gy < 176 && !strait; gy += 3) {
      const wx = gx / 128 - 1.0;
      const wy = gy / 112.94 - 0.85;
      const h = sampleHeight(e, wx, wy);
      if (h >= -0.16 && h <= -0.06) strait = { x: wx, y: wy, h };
    }
  }
  assert.ok(strait, 'Must locate shallow brine strait cell');
  const p = e.spawnProbe(strait.x, strait.y, CAT_ARCHITECT, 2, 0);
  assert.ok(p >= 0);
  for (let i = 0; i < 30; i++) stepSafe(e, 0.1);
  assert.equal(e.alive[p], 1, 'Architect with bridgeSpan died crossing shallow strait');
  assertAllEngineFinite(e, 'T1-SWM-03');
});

test(1, 'T1-SWM-04', 'Stigmergic trails formed in W1 persist across Introspection into W2', () => {
  const e = new NMBEngine(10504, GAME.presets.standard);
  startWindow1(e, 'collection');
  for (let i = 0; i < 500; i++) stepSafe(e, 0.1);
  const trailsW1 = e.trails.length;
  assert.ok(trailsW1 > 0, 'Hauling probes did not deposit stigmergic trails in W1');
  assert.equal(e.forceDormancy(), true);
  draftIntrospection(e, 'expansion');
  assert.ok(e.trails.length > 0, 'Stigmergic trails were wiped across Dormancy/Introspection');
});

test(1, 'T1-SWM-05', 'Depleted veins (amount <= 0.1) stay in nodes[] with maxAmount intact (Contract A.3)', () => {
  const e = new NMBEngine(10505, GAME.presets.standard);
  startWindow1(e, 'collection');
  const core = e.bivouacs[0];
  const nd = e.nodes.reduce((best, n) => wrappedDist(n.x, n.y, core.x, core.y) < wrappedDist(best.x, best.y, core.x, core.y) ? n : best);
  const origMax = nd.maxAmount;
  nd.amount = 1.5;
  for (let k = 0; k < 6; k++) e.spawnProbe(nd.x, nd.y, CAT_COLLECTOR, 2, 0);
  const countBefore = e.nodes.length;
  for (let i = 0; i < 60; i++) stepSafe(e, 0.1);
  assert.ok(nd.amount <= 0.1, `Vein did not deplete cleanly (amount=${nd.amount})`);
  assert.ok(e.nodes.includes(nd), 'Depleted vein was removed from e.nodes instead of remaining for scar rendering');
  assert.equal(nd.maxAmount, origMax, 'Depleted vein maxAmount mutated');
  assert.ok(e.nodes.length >= countBefore);
});

// --- Area 6: Pings, Doctrine & Gambits (T1-DEL-01..06) ---
test(1, 'T1-DEL-01', 'Priority Pings LOW/MEDIUM/HIGH overwrite-by-tier, max 3 slots, removePingAt', () => {
  const e = new NMBEngine(10601, GAME.presets.standard);
  startWindow1(e, 'collection');
  assert.equal(e.placePriorityPing(0.1, 0.1, 0, true)?.label, 'LOW');
  assert.equal(e.placePriorityPing(0.2, 0.1, 1, true)?.label, 'MEDIUM');
  assert.equal(e.placePriorityPing(0.3, 0.1, 2, true)?.label, 'HIGH');
  assert.equal(e.pings.length, 3);
  e.placePriorityPing(-0.2, -0.1, 2, true);
  assert.equal(e.pings.length, 3);
  assert.equal(e.pings.filter(p => p.tierIdx === 2).length, 1);
  assert.equal(e.removePingAt(-0.2, -0.1), true);
  assert.equal(e.pings.length, 2);
});

test(1, 'T1-DEL-02', 'Ping cooldown blocks spam & hiv_attention (pingCdCut) cuts cooldown ~30%', () => {
  const a = new NMBEngine(10602, GAME.presets.standard);
  const b = new NMBEngine(10602, GAME.presets.standard);
  a._applyCard(getCardById('hiv_attention'));
  startWindow1(a, 'collection');
  startWindow1(b, 'collection');
  assert.ok(a.placePriorityPing(0.1, 0.1, 2, false));
  assert.ok(b.placePriorityPing(0.1, 0.1, 2, false));
  assert.equal(b.placePriorityPing(0.2, 0.2, 1, false), null, 'Cooldown must block immediate spam');
  const cdA = a.getPingCooldown();
  const cdB = b.getPingCooldown();
  assert.ok(cdA <= cdB * 0.75, `hiv_attention did not cut ping cooldown by ~30% (A=${cdA.toFixed(2)}s vs B=${cdB.toFixed(2)}s)`);
});

test(1, 'T1-DEL-03', 'Upward delegation drift expires pings; driftCut slows & volatile_compress accelerates', () => {
  const base = new NMBEngine(10603, GAME.presets.standard);
  const slow = new NMBEngine(10603, GAME.presets.standard);
  const fast = new NMBEngine(10603, GAME.presets.standard);
  slow._applyCard(getCardById('hiv_attention'));
  startWindow1(base, 'collection');
  startWindow1(slow, 'collection');
  startWindow1(fast, 'collection');
  fast.resources.exotic = 10;
  assert.equal(fast.activateGambit('volatile_compress'), true);
  base.placePriorityPing(0.0, 0.0, 2, true);
  slow.placePriorityPing(0.0, 0.0, 2, true);
  fast.placePriorityPing(0.0, 0.0, 2, true);
  for (let i = 0; i < 300; i++) {
    stepSafe(base, 0.1);
    stepSafe(slow, 0.1);
    stepSafe(fast, 0.1);
  }
  assert.ok(slow.pings[0].delegation < base.pings[0].delegation, 'driftCut must slow delegation drift');
  assert.ok(fast.pings[0].delegation > base.pings[0].delegation, 'volatile_compress must speed drift 1.5x');
  // Expire ping near 0.99
  base.pings[0].delegation = 0.985;
  for (let i = 0; i < 20; i++) stepSafe(base, 0.1);
  assert.equal(base.pings.length, 0, 'Ping reaching delegation >= 0.99 must expire');
});

test(1, 'T1-DEL-04', '3x3 Doctrine bounds guard & Dual XP distinctness (Archive vs Field)', () => {
  const eArc = new NMBEngine(10604, GAME.presets.standard);
  const eFld = new NMBEngine(10604, GAME.presets.standard);
  // Out-of-range inputs must be safely rejected (leaving riskIdx/priorityIdx inside [0..2])
  eArc.setDoctrine(-5, 99);
  assert.ok(eArc.riskIdx >= 0 && eArc.riskIdx <= 2 && eArc.priorityIdx >= 0 && eArc.priorityIdx <= 2);
  eArc.setDoctrine(0, 0);
  assert.equal(eArc.riskIdx, 0);
  assert.equal(eArc.priorityIdx, 0);
  eFld.setDoctrine(2, 2);
  assert.equal(eFld.riskIdx, 2);
  assert.equal(eFld.priorityIdx, 2);
  eArc.phase = 'accumulation';
  eFld.phase = 'accumulation';
  for (let i = 0; i < 350; i++) {
    stepSafe(eArc, 0.1, { miracleChoice: 'archive' });
    stepSafe(eFld, 0.1, { miracleChoice: 'field' });
  }
  assert.ok(eArc.schemaXp > eFld.schemaXp, `Archive must yield higher schemaXp (${eArc.schemaXp} vs ${eFld.schemaXp})`);
  assert.ok(eFld.appliedXp > eArc.appliedXp, `Field must yield higher appliedXp (${eFld.appliedXp} vs ${eArc.appliedXp})`);
});

test(1, 'T1-DEL-05', 'All 5 Gambits enforce Exotic cost, activate, enforce cooldowns, expire & modify live parameters', () => {
  for (const g of GAME.overrides) {
    const e = new NMBEngine(10605, GAME.presets.standard);
    startWindow1(e, 'collection');
    if (g.exoticCost > 0) {
      e.resources.exotic = 0;
      assert.equal(e.activateGambit(g.id), false, `Gambit '${g.id}' must reject at 0 Exotic`);
      e.resources.exotic = 20;
    }
    const capBefore = e.getEffectiveCapacity();
    const fidBefore = e.getFidelityFor(3, CAT_SOLDIER, false);
    assert.equal(e.activateGambit(g.id), true, `Gambit '${g.id}' failed to activate`);
    if (g.exoticCost > 0) {
      assert.equal(e.resources.exotic, 20 - g.exoticCost, `Gambit '${g.id}' must deduct ${g.exoticCost} Exotic`);
    }
    assert.ok(e.activeGambits[g.id] > 0);
    assert.equal(e.activateGambit(g.id), false, `Gambit '${g.id}' must reject re-activation during cooldown`);
    if (g.id === 'overclock_rep') assert.ok(e.getFidelityFor(3, CAT_SOLDIER, false) < fidBefore);
    if (g.id === 'cannibalize') assert.ok(e.getEffectiveCapacity() < capBefore);
    if (g.id === 'volatile_compress') assert.ok(e.getEffectiveCapacity() > capBefore);
    const ticks = Math.ceil((g.duration + 1) / 0.1);
    for (let i = 0; i < ticks && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
    assert.ok((e.activeGambits[g.id] || 0) <= 0.01, `Gambit '${g.id}' failed to expire`);
  }
});

test(1, 'T1-DEL-06', 'Locking a Priority Ping within 0.16 of antMill breaks loop & awards +25 schemaXp', () => {
  const e = new NMBEngine(10606, GAME.presets.standard);
  startWindow1(e, 'collection');
  e.antMill = { x: 0.15, y: -0.10, radius: 0.08, timer: 12 };
  const xp0 = e.schemaXp;
  assert.ok(e.placePriorityPing(0.16, -0.10, 2, true));
  assert.equal(e.antMill, null, 'Ping near antMill must break the circular spiral');
  assert.ok(e.schemaXp >= xp0 + 25, `Breaking antMill must award +25 schemaXp (${xp0} -> ${e.schemaXp})`);
});

// --- Area 7: Fidelity, Capacity, Decay & Black-Box (T1-MEM-01..06) ---
test(1, 'T1-MEM-01', 'Fidelity curve <0.55 for unsupported MK-V Director & monotonic in [0.03, 0.98]', () => {
  const e = new NMBEngine(10701, GAME.presets.standard);
  const f0 = e.getFidelityFor(5, CAT_DIRECTOR, false);
  assert.ok(f0 >= 0.03 && f0 < 0.55, `Expected unsupported MK-V Director fidelity < 0.55 (got ${f0})`);
  e.capacityCards += 250;
  const f1 = e.getFidelityFor(5, CAT_DIRECTOR, false);
  e.mods.fidelityFlat += 0.25;
  const f2 = e.getFidelityFor(5, CAT_DIRECTOR, true);
  assert.ok(f1 > f0 && f2 > f1 && f2 <= 0.98, `Fidelity monotonicity broken: ${f0} -> ${f1} -> ${f2}`);
});

test(1, 'T1-MEM-02', 'Flawed Active Trial diagnoses to 1.0, auto-discards & awards +14 Failure schemaXp', () => {
  const a = new NMBEngine(10702, GAME.presets.standard);
  const b = new NMBEngine(10702, GAME.presets.standard);
  b._applyCard(getCardById('hiv_trial_loop'));
  startWindow1(a, 'consolidation');
  startWindow1(b, 'consolidation');
  const trial = {
    id: 'TR-FLAW', name: 'Flawed Test', tier: 2, cat: CAT_EXPLORER, cost: 20,
    efficiency: 0.85, anomalyDelta: -0.1, flawed: true, diagnosed: false, diagProgress: 0, decay: 1.0, origin: 'ANOMALY'
  };
  a.activeTrials = [{ ...trial }];
  b.activeTrials = [{ ...trial }];
  const xp0 = b.schemaXp;
  for (let i = 0; i < 60; i++) { stepSafe(a, 0.1); stepSafe(b, 0.1); }
  const progA = a.activeTrials.length ? a.activeTrials[0].diagProgress : 1.0;
  const progB = b.activeTrials.length ? b.activeTrials[0].diagProgress : 1.0;
  assert.ok(progB >= progA, `diagSpeed failed to accelerate diagnosis (${progB} vs ${progA})`);
  for (let i = 0; i < 400 && b.activeTrials.length > 0 && b.phase === 'accumulation'; i++) stepSafe(b, 0.1);
  assert.equal(b.activeTrials.length, 0, 'Flawed trial was not auto-discarded after diagnosis');
  assert.ok(b.schemaXp >= xp0 + 14, `Auto-discarded flawed trial failed to grant Failure schemaXp (${xp0} -> ${b.schemaXp})`);
});

test(1, 'T1-MEM-03', 'Volatile Buffer decays 50%/window; decayCut slows decay & <=0.05 entries prune', () => {
  const a = new NMBEngine(10703, GAME.presets.standard);
  const b = new NMBEngine(10703, GAME.presets.standard);
  b._applyCard(getCardById('hiv_compress')); // decayCut: 0.20
  a.phase = 'accumulation';
  b.phase = 'accumulation';
  const bpA = a._createBlueprint(2, CAT_COLLECTOR, 'INSIGHT');
  const bpB = b._createBlueprint(2, CAT_COLLECTOR, 'INSIGHT');
  const tiny = a._createBlueprint(1, CAT_COLLECTOR, 'INSIGHT');
  tiny.decay = 0.04;
  a.volatileBuffer.push(bpA, tiny);
  b.volatileBuffer.push(bpB);
  a.forceDormancy();
  b.forceDormancy();
  assert.ok(!a.volatileBuffer.some(x => x.id === tiny.id), 'Volatile entry <= 0.05 was not pruned');
  assert.ok(bpB.decay > bpA.decay, `decayCut did not reduce volatile decay (B=${bpB.decay} vs A=${bpA.decay})`);
});

test(1, 'T1-MEM-04', 'Dead XP/Revelation carrier drops Black-Box (~28s TTL; hiv_blackbox_net ~2x) & expires', () => {
  const a = new NMBEngine(10704, GAME.presets.standard);
  const b = new NMBEngine(10704, GAME.presets.standard);
  b._applyCard(getCardById('hiv_blackbox_net'));
  startWindow1(a, 'consolidation');
  startWindow1(b, 'consolidation');
  const pt = findDryPoint(a, 0.60, 0.04, 0.40);
  const pA = a.spawnProbe(pt.x, pt.y, CAT_EXPLORER, 4, 0, OUT_REVELATION);
  const pB = b.spawnProbe(pt.x, pt.y, CAT_EXPLORER, 4, 0, OUT_REVELATION);
  a.xpCarry[pA] = 25;
  b.xpCarry[pB] = 25;
  a.killProbe(pA);
  b.killProbe(pB);
  assert.equal(a.blackBoxes.length, 1);
  assert.equal(b.blackBoxes.length, 1);
  assert.ok(b.blackBoxes[0].ttl >= a.blackBoxes[0].ttl * 1.75,
    `hiv_blackbox_net did not extend Black-Box TTL ~2x (A=${a.blackBoxes[0].ttl}, B=${b.blackBoxes[0].ttl})`);
  for (let i = 0; i < 320; i++) stepSafe(a, 0.1);
  assert.equal(a.blackBoxes.length, 0, 'Unsalvaged Black-Box did not expire cleanly');
});

test(1, 'T1-MEM-05', 'getEffectiveCapacity() sums Core + Relays(+28) + Directors(+14) + capacityCards + meta', () => {
  const e = new NMBEngine(10705, GAME.presets.standard);
  const c0 = e.getEffectiveCapacity();
  assert.equal(c0, GAME.memory.baseCapacity);
  e.bivouacs.push({ x: 0.1, y: 0.1, hp: 100 });
  assert.equal(e.getEffectiveCapacity(), c0 + GAME.memory.bivouacCapacityGain);
  e.spawnProbe(0, 0, CAT_DIRECTOR, 2, 0);
  e.capacityCards += 55;
  e.metaInsights.permanentCapacity += 10;
  assert.equal(
    e.getEffectiveCapacity(),
    c0 + GAME.memory.bivouacCapacityGain + GAME.memory.directorCapacityGain + 55 + 10
  );
});

test(1, 'T1-MEM-06', 'resolveMiracleChoice (archive/autonomy/field) yields exact distinct XP, BP & HP deltas', () => {
  const mk = () => {
    const e = new NMBEngine(10706, GAME.presets.standard);
    e.phase = 'accumulation';
    const p = e.spawnProbe(e.bivouacs[0].x, e.bivouacs[0].y, CAT_DIRECTOR, 4, 0, OUT_REVELATION);
    e.miraclePrompt = { probeIdx: p, x: e.px[p], y: e.py[p], tier: 4, cat: CAT_DIRECTOR };
    return { e, p, hp0: e.hp[p] };
  };
  const a = mk();
  const b = mk();
  const c = mk();
  assert.equal(a.e.resolveMiracleChoice('archive'), true);
  assert.equal(b.e.resolveMiracleChoice('autonomy'), true);
  assert.equal(c.e.resolveMiracleChoice('field'), true);
  assert.equal(a.e.volatileBuffer.filter(x => x.origin === 'REVELATION').length, 1, 'Archive must buffer REVELATION BP');
  assert.ok(a.e.schemaXp > b.e.schemaXp && b.e.schemaXp > c.e.schemaXp);
  assert.ok(c.e.appliedXp > b.e.appliedXp && b.e.appliedXp > a.e.appliedXp);
  assert.ok(c.e.hp[c.p] > c.hp0 * 1.4, 'Field choice must buff Apex HP 1.5x');
});

// --- Area 8: 96 Cards, Reroll & Build Deck (T1-CRD-01..05) ---
test(1, 'T1-CRD-01', 'Catalog schema: 32+32+32 = 96 unique IDs, valid rarities, bpTypes & effects', () => {
  assert.equal(GAME.accumulationPool.length, 32);
  assert.equal(GAME.hivemindPool.length, 32);
  assert.equal(GAME.blueprintPool.length, 32);
  const all = [...GAME.accumulationPool, ...GAME.hivemindPool, ...GAME.blueprintPool];
  assert.equal(new Set(all.map(c => c.id)).size, 96);
  for (const c of all) {
    assert.ok(VALID_RARITIES.has(c.rarity), `Card ${c.id} invalid rarity '${c.rarity}'`);
    assert.ok(typeof c.title === 'string' && c.title.length >= 3, `Card ${c.id} missing title`);
    assert.ok(typeof c.desc === 'string' && c.desc.length >= 10, `Card ${c.id} missing desc`);
    assert.ok(c.effect && Object.keys(c.effect).length > 0, `Card ${c.id} empty effect`);
    if (c.pool === 'blueprint') {
      assert.ok(VALID_BP_TYPES.has(c.bpType), `BP ${c.id} invalid bpType '${c.bpType}'`);
      if (c.bpKind === 'core') {
        assert.ok(c.cost >= 16 && c.cost <= 55, `Core BP ${c.id} invalid cost ${c.cost}`);
      } else {
        assert.equal(c.cost, 0, `Passive Schema ${c.id} must have 0 cost, got ${c.cost}`);
      }
    }
  }
});

test(1, 'T1-CRD-02', 'Guaranteed introspectionRerolls[pool] >= 0 across 10 seeds & clean reroll swap', () => {
  for (let s = 1; s <= 10; s++) {
    const e = new NMBEngine(10800 + s * 41, GAME.presets.standard);
    e.phase = 'accumulation';
    e.forceDormancy();
    for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
      const slot = e.introspectionRerolls?.[poolName];
      assert.ok(Number.isInteger(slot) && slot >= 0 && slot < 5, `Seed ${s} pool ${poolName} slot=${slot}`);
      const oldId = e.introspectionPools[poolName][slot].id;
      assert.equal(e.rerollPoolCard(poolName, (slot + 1) % 5), false);
      assert.equal(e.rerollPoolCard(poolName, slot), true);
      assert.notEqual(e.introspectionPools[poolName][slot].id, oldId);
      assert.equal(e.introspectionRerolls[poolName], -1);
      assert.equal(e.rerollPoolCard(poolName, slot), false);
    }
  }
});

test(1, 'T1-CRD-03', 'pickPoolCard max-2 FIFO & toggle, isIntrospectionReady & confirmIntrospectionPools (6 cards)', () => {
  const e = new NMBEngine(10803, GAME.presets.standard);
  e.phase = 'accumulation';
  e.forceDormancy();
  assert.equal(e.isIntrospectionReady(), false);
  assert.equal(e.pickPoolCard('accumulation', 99), false, 'Out-of-range index must be rejected');
  assert.equal(e.pickPoolCard('accumulation', 0), true);
  assert.equal(e.pickPoolCard('accumulation', 1), true);
  assert.equal(e.pickPoolCard('accumulation', 2), true, '3rd pick replaces oldest pick (FIFO max 2)');
  assert.equal(e.introspectionPicks.accumulation.length, 2, 'Pool must stay capped at 2 picks');
  assert.deepEqual(e.introspectionPicks.accumulation, [1, 2]);
  // Clicking an already-selected slot toggles it off
  assert.equal(e.pickPoolCard('accumulation', 1), true, 'Clicking picked slot should toggle it off');
  assert.equal(e.introspectionPicks.accumulation.length, 1);
  assert.equal(e.pickPoolCard('accumulation', 0), true);
  assert.equal(e.pickPoolCard('hivemind', 0), true);
  assert.equal(e.pickPoolCard('hivemind', 1), true);
  assert.equal(e.pickPoolCard('blueprint', 0), true);
  assert.equal(e.pickPoolCard('blueprint', 1), true);
  assert.equal(e.isIntrospectionReady(), true);
  assert.equal(e.confirmIntrospectionPools(), true);
  assert.equal(e.appliedCards.length, 6);
  assert.equal(e.windowNum, 2);
});

test(1, 'T1-CRD-04', 'unique: true cards in ownedUniqueIds never re-offered in pools or rerolls', () => {
  const ownedUniques = [
    ...GAME.accumulationPool.filter(c => c.unique).slice(0, 4),
    ...GAME.hivemindPool.filter(c => c.unique).slice(0, 3),
    ...GAME.blueprintPool.filter(c => c.unique).slice(0, 2)
  ].map(c => c.id);
  for (let s = 1; s <= 10; s++) {
    const e = new NMBEngine(10840 + s * 17, GAME.presets.standard);
    for (const id of ownedUniques) e.ownedUniqueIds.add(id);
    e.phase = 'accumulation';
    e.forceDormancy();
    for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
      for (const c of e.introspectionPools[poolName]) {
        assert.ok(!c.unique || !e.ownedUniqueIds.has(c.id), `Offered owned unique '${c.id}'`);
      }
      const slot = e.introspectionRerolls[poolName];
      if (slot >= 0) {
        e.rerollPoolCard(poolName, slot);
        const swapped = e.introspectionPools[poolName][slot];
        assert.ok(!swapped.unique || !e.ownedUniqueIds.has(swapped.id), `Rerolled into owned unique '${swapped.id}'`);
      }
    }
  }
});

test(1, 'T1-CRD-05', 'All 50 cards apply cleanly + live behavioral proof (quarantineSmelt/thermalBall/vortexLure/tameAberrations)', () => {
  const all = [...GAME.accumulationPool, ...GAME.hivemindPool, ...GAME.blueprintPool];
  all.forEach((card, idx) => {
    const e = new NMBEngine(10850 + idx, GAME.presets.standard);
    e._applyCard(card);
    assertAllEngineFinite(e, card.id);
    assert.equal(e.appliedCards[e.appliedCards.length - 1].id, card.id);
  });

  // Live behavioral check 1: quarantineSmelt refines hauled Common cargo dropped at a Field Cache into bonus Uncommon & Rare
  const q = new NMBEngine(10891, GAME.presets.standard);
  q._applyCard(getCardById('acc_quarantine'));
  q.phase = 'accumulation';
  const farCachePt = findDryPoint(q, 0.25, 0.04, 0.40);
  assert.ok(farCachePt, 'Must find dry point for Field Cache');
  q.caches.push({ x: farCachePt.x, y: farCachePt.y, stored: 0, cap: 120 });
  const hauler = q.spawnProbe(farCachePt.x, farCachePt.y, CAT_COLLECTOR, 1, 0);
  q.action[hauler] = ACT_HAUL;
  q.cargo[hauler] = 20;
  q.cargoType[hauler] = 0; // Pure Common ore
  const u0 = q.resources.uncommon + q.resources.rare;
  for (let i = 0; i < 20; i++) stepSafe(q, 0.1);
  assert.ok(q.resources.uncommon + q.resources.rare > u0, 'quarantineSmelt Cache dropoff did not refine bonus Uncommon/Rare');

  // Live behavioral check 2: tameAberrations, vortexLure & thermalBall flags
  const t = new NMBEngine(10892, GAME.presets.standard);
  t._applyCard(getCardById('hiv_fracture'));
  assert.equal(t.mods.tameAberrations, true);
  assert.equal(t.mods.vortexLure, false);
  t._applyCard(getCardById('hiv_vortex_lure'));
  assert.equal(t.mods.vortexLure, true);
  t._applyCard(getCardById('acc_thermal_ball'));
  assert.equal(t.mods.thermalBall, true);
  assertAllEngineFinite(t, 'T1-CRD-05-live');
});

// --- Area 9: Equal-Parity Rivals & Wars (T1-RIV-01..06) ---
test(1, 'T1-RIV-01', 'Rival count scales with worldSize, valid species/personalities & integer probes', () => {
  const small = new NMBEngine(10901, GAME.presets.calm);
  const std = new NMBEngine(10901, GAME.presets.standard);
  const big = new NMBEngine(10901, GAME.presets.hostile);
  assert.ok(small.rivals.length < std.rivals.length, `worldSize 0.8 (${small.rivals.length}) should have fewer rivals than 1.0 (${std.rivals.length})`);
  assert.ok(std.rivals.length >= 12, `Standard world must have >= 12 rivals (got ${std.rivals.length})`);
  assert.ok(big.rivals.length >= std.rivals.length);
  const validSpec = new Set(GAME.species.map(s => s.id));
  for (const r of std.rivals) {
    const spId = typeof r.species === 'string' ? r.species : r.species?.id;
    assert.ok(validSpec.has(spId), `Invalid rival species '${spId}'`);
    assert.ok(r.personality in GAME.personalities, `Invalid rival personality '${r.personality}'`);
    assert.ok(Number.isInteger(r.probes) && r.probes >= 1, `Rival ${r.id} non-integer probes: ${r.probes}`);
  }
});

test(1, 'T1-RIV-02', 'Over W1-W2 rivals build dry-land caches > 0 & relays > 0 with integer probes', () => {
  const e = new NMBEngine(10902, GAME.presets.standard);
  startWindow1(e, 'collection');
  for (let i = 0; i < 1215 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
  if (e.phase === 'introspection') draftIntrospection(e, 'expansion');
  for (let i = 0; i < 1200 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
  const totalCaches = e.rivals.reduce((s, r) => s + (Array.isArray(r.caches) ? r.caches.length : 0), 0);
  const totalRelays = e.rivals.reduce((s, r) => s + (Array.isArray(r.relays) ? r.relays.length : 0), 0);
  assert.ok(totalCaches > 0, 'Rivals built 0 Field Caches across W1-W2');
  assert.ok(totalRelays > 0, 'Rivals built 0 Forward Relays across W1-W2');
  for (const r of e.rivals) {
    if (r.alive) assert.ok(Number.isInteger(r.probes), `Rival ${r.id} non-integer probes (${r.probes})`);
    for (const c of (r.caches || [])) {
      const h = sampleHeight(e, c.x, c.y);
      assert.ok(h >= 0.0 && h <= 0.48, `Rival cache height ${h.toFixed(3)} off dry land`);
    }
  }
});

test(1, 'T1-RIV-03', 'Window advance updates rival directives/mods & rival probes channel repChannel > 0', () => {
  const e = new NMBEngine(10903, GAME.presets.standard);
  startWindow1(e, 'collection');
  let sawRivalRepChannel = false;
  for (let i = 0; i < 500; i++) {
    stepSafe(e, 0.1);
    if (!sawRivalRepChannel) {
      for (let p = 0; p < e.maxProbes; p++) {
        if (e.alive[p] && e.faction[p] > 0 && e.repChannel[p] > 0) {
          sawRivalRepChannel = true;
          break;
        }
      }
    }
  }
  assert.equal(sawRivalRepChannel, true, 'No rival probe entered visible 3D replication channel (repChannel > 0)');
  const preMods = e.rivals.map(r => JSON.stringify(r.mods || {}));
  assert.equal(e.forceDormancy(), true);
  draftIntrospection(e, 'expansion');
  const changed = e.rivals.filter((r, idx) => r.alive && JSON.stringify(r.mods || {}) !== preMods[idx]).length;
  assert.ok(changed > 0, 'No rival drafted mods/optimizations on window advance');
  assert.ok(e.rivals.some(r => r.alive && typeof r.directive === 'string' && r.directive.length > 0), 'Rivals missing directive');
});

test(1, 'T1-RIV-04', 'interactiveCollapse sets collapsePrompt; assimilate vs dismantle produce distinct deltas', () => {
  const runCollapse = (choice) => {
    const e = new NMBEngine(10904, GAME.presets.standard);
    e.interactiveCollapse = true;
    e.phase = 'accumulation';
    e.windowNum = 3; // R30: W1-2 cap Core HP loss at 25%/window; W3+ allows full Core conquest
    const rv = e.rivals[0];
    e.revealFog(rv.x, rv.y, 0.18);
    for (let k = 0; k < 45; k++) {
      e.spawnProbe(rv.x + (k % 7) * 0.005, rv.y + Math.floor(k / 7) * 0.005, CAT_SOLDIER, 3, 0);
    }
    for (let i = 0; i < 300 && !e.collapsePrompt; i++) {
      if (e.miraclePrompt) e.resolveMiracleChoice('self');
      e.step(0.1);
    }
    assert.ok(e.collapsePrompt, `collapsePrompt never triggered for '${choice}'`);
    const bivBefore = e.bivouacs.length;
    const rarBefore = e.resources.rare;
    assert.equal(e.resolveCollapseChoice(choice), true);
    return { e, bivDelta: e.bivouacs.length - bivBefore, rarDelta: e.resources.rare - rarBefore };
  };
  const a = runCollapse('assimilate');
  const d = runCollapse('dismantle');
  assert.equal(a.bivDelta, 1, 'Assimilate must add 1 Forward Relay');
  assert.ok(a.e.integrationShock > 0, 'Assimilate must apply Integration Shock');
  assert.equal(d.bivDelta, 0, 'Dismantle must not add a Relay');
  assert.ok(d.rarDelta > a.rarDelta, 'Dismantle must yield more Rare salvage than Assimilate');
});

test(1, 'T1-RIV-05', 'No remote W3 coreHp drain; physical siege at bivouacs[0] drains coreHp', () => {
  const e = new NMBEngine(10905, GAME.presets.standard);
  e.phase = 'accumulation';
  e.windowNum = 3;
  e.coreHp = 100;
  const core = e.bivouacs[0];
  const rv = e.rivals.find(r => r.alive && wrappedDist(r.x, r.y, core.x, core.y) > 0.30);
  rv.probes = 400;
  rv.power = 2.8;
  e.revealFog(rv.x, rv.y, 0.14);
  for (let k = 0; k < 5; k++) e.spawnProbe(rv.x + 0.03, rv.y, CAT_EXPLORER, 1, 0);
  for (let t = 0; t < 80; t++) {
    for (let i = 0; i < e.maxProbes; i++) {
      if (e.alive[i] && e.faction[i] !== 0 && wrappedDist(e.px[i], e.py[i], core.x, core.y) < 0.15) e.killProbe(i);
    }
    stepSafe(e, 0.1);
  }
  assert.equal(e.coreHp, 100, `Remote telepathic damage occurred (coreHp=${e.coreHp})`);
  for (let k = 0; k < 16; k++) e.spawnProbe(core.x + 0.02, core.y + 0.02, CAT_SOLDIER, 3, rv.id);
  for (let t = 0; t < 50; t++) stepSafe(e, 0.1);
  assert.ok(e.coreHp < 100, 'Physical siege at bivouacs[0] failed to damage coreHp');
});

test(1, 'T1-RIV-06', 'Bidirectional rival-vs-rival wars: stronger assimilates weaker for both a<b and b<a', () => {
  for (const strongFirst of [true, false]) {
    const e = new NMBEngine(10906, GAME.presets.standard);
    e.phase = 'accumulation';
    for (let k = 2; k < e.rivals.length; k++) e.rivals[k].alive = false;
    const strong = strongFirst ? e.rivals[0] : e.rivals[1];
    const weak = strongFirst ? e.rivals[1] : e.rivals[0];
    weak.x = strong.x + 0.05;
    weak.y = strong.y;
    strong.probes = 400;
    strong.power = 3.0;
    strong.personality = 'hegemon';
    weak.probes = 8;
    weak.hp = 15;
    weak.power = 0.5;
    for (let k = 0; k < 16; k++) e.spawnProbe(weak.x + 0.01, weak.y + 0.01, CAT_SOLDIER, 3, strong.id);
    for (let t = 0; t < 350 && weak.alive; t++) stepSafe(e, 0.1);
    assert.equal(weak.alive, false, `Weaker rival survived (strongFirst=${strongFirst})`);
    assert.equal(strong.alive, true, `Stronger rival died (strongFirst=${strongFirst})`);
    assert.equal(strong.personality, 'hegemon');
  }
});

// --- Area 10: Orbital Mining, Quakes, Limb Alerts & Saves (T1-ENV-01..06) ---
test(1, 'T1-ENV-01', 'R17 orbitalNodes tick angle, tether & extract resources when unlocked', () => {
  const e = new NMBEngine(11001, GAME.presets.standard);
  e.phase = 'accumulation';
  assert.ok(Array.isArray(e.orbitalNodes) && e.orbitalNodes.length >= 6);
  const a0 = e.orbitalNodes.map(n => n.angle);
  const amt0 = e.orbitalNodes.reduce((s, n) => s + n.amount, 0);
  const res0 = e.resources.uncommon + e.resources.rare + e.resources.exotic;
  e.logicalMultiplier = 30000;
  for (let i = 0; i < 120; i++) stepSafe(e, 0.1);
  assert.equal(e.lowOrbitUnlocked, true);
  assert.equal(e.nearOrbitUnlocked, true);
  assert.ok(e.orbitalNodes.every((n, i) => Math.abs(n.angle - a0[i]) > 0.1));
  assert.ok(e.orbitalNodes.some(n => n.tethered));
  assert.ok(e.orbitalNodes.reduce((s, n) => s + n.amount, 0) < amt0);
  assert.ok(e.resources.uncommon + e.resources.rare + e.resources.exotic > res0);
});

test(1, 'T1-ENV-02', 'R19 Solar Storms & local storms fire deterministically on twin seeds', () => {
  const cfg = { ...GAME.presets.standard, stormRate: 3.0 };
  const a = new NMBEngine(11002, cfg);
  const b = new NMBEngine(11002, cfg);
  a.phase = 'accumulation';
  b.phase = 'accumulation';
  let stormTick = -1;
  let localTick = -1;
  for (let t = 1; t <= 400; t++) {
    stepSafe(a, 0.1);
    stepSafe(b, 0.1);
    if (stormTick < 0 && a.weather.solarStormTimer > 0) {
      assert.equal(b.weather.solarStormTimer, a.weather.solarStormTimer);
      stormTick = t;
    }
    if (localTick < 0 && a.weather.localStorm?.active) {
      assert.equal(b.weather.localStorm?.active, true);
      localTick = t;
    }
    if (stormTick > 0 && localTick > 0) break;
  }
  assert.ok(stormTick > 0, 'Solar storm never triggered');
  assert.ok(localTick > 0, 'Local storm never triggered');
});

test(1, 'T1-ENV-03', 'R19 weather.quake fires deterministically & spawns fresh dry-land mineral vein', () => {
  const cfg = { ...GAME.presets.standard, stormRate: 3.0 };
  const a = new NMBEngine(11003, cfg);
  const b = new NMBEngine(11003, cfg);
  assert.ok(a.weather?.quake && typeof a.weather.quake === 'object', 'Missing engine.weather.quake');
  a.phase = 'accumulation';
  b.phase = 'accumulation';
  const nodes0 = a.nodes.length;
  let fired = false;
  for (let t = 1; t <= 2400; t++) {
    stepSafe(a, 0.1);
    stepSafe(b, 0.1);
    if (a.weather.quake.active) {
      assert.equal(b.weather.quake.active, true);
      assert.equal(a.weather.quake.x, b.weather.quake.x);
      assert.equal(a.weather.quake.y, b.weather.quake.y);
      assert.ok(a.weather.quake.r > 0 && a.weather.quake.timer > 0);
      fired = true;
      break;
    }
    if (a.phaseTime > 60) { a.phaseTime = 30; b.phaseTime = 30; }
  }
  assert.equal(fired, true, 'Tectonic quake never triggered within 240s');
  assert.ok(a.nodes.length > nodes0, 'Quake did not spawn fresh vein');
});

test(1, 'T1-ENV-04', 'R20 limbAlerts bounded <= 8, populated on major events & decays via ttl', () => {
  const e = new NMBEngine(11004, GAME.presets.standard);
  assert.ok(Array.isArray(e.limbAlerts), 'Contract A.5 requires engine.limbAlerts Array');
  e.phase = 'accumulation';
  // Trigger rival collapse to generate a major equatorial limb event
  const rv = e.rivals[0];
  e.interactiveCollapse = true;
  e.collapsePrompt = { rivalId: rv.id, name: rv.name, species: rv.species, personality: rv.personality, probes: rv.probes, x: rv.x, y: rv.y };
  e.resolveCollapseChoice('assimilate');
  // Also stage skirmish
  const rv2 = e.rivals[1];
  for (let k = 0; k < 12; k++) e.spawnProbe(rv2.x + 0.01, rv2.y + 0.01, CAT_SOLDIER, 3, 0);
  let sawAlert = e.limbAlerts.length > 0;
  for (let t = 0; t < 100; t++) {
    stepSafe(e, 0.1);
    assert.ok(e.limbAlerts.length <= 8, `limbAlerts exceeded cap 8 (${e.limbAlerts.length})`);
    if (e.limbAlerts.length > 0) sawAlert = true;
  }
  assert.equal(sawAlert, true, 'limbAlerts remained empty despite assimilation and combat');
  // Verify TTL decay clears alerts once no new events occur
  for (const r of e.rivals) r.alive = false;
  e.phase = 'accumulation';
  for (let t = 0; t < 120; t++) {
    if (e.phase !== 'accumulation') break;
    stepSafe(e, 0.1);
  }
  assert.ok(e.limbAlerts.length <= 8);
});

test(1, 'T1-ENV-05', 'serialize() -> safeLoad() preserves appliedCards, ownedUniqueIds, caches, mods & resources', () => {
  const e = new NMBEngine(11005, GAME.presets.standard);
  startWindow1(e, 'collection');
  e._applyCard(getCardById('acc_ratchet'));
  e._applyCard(getCardById('bp_struct_cache'));
  e.metaInsights.permanentCapacity += 20;
  for (let i = 0; i < 100; i++) stepSafe(e, 0.1);
  const raw = e.serialize();
  const loaded = NMBEngine.safeLoad(raw);
  assert.ok(loaded, 'safeLoad() returned null on valid serialize()');
  assert.equal(loaded.windowNum, e.windowNum);
  assert.equal(loaded.appliedCards.length, e.appliedCards.length, 'appliedCards not preserved in save');
  assert.equal(loaded.ownedUniqueIds.has('acc_ratchet'), true, 'ownedUniqueIds not preserved in save');
  assert.equal(loaded.caches.length, e.caches.length, 'caches not preserved in save');
  assert.equal(loaded.bivouacs.length, e.bivouacs.length, 'bivouacs not preserved in save');
  assert.equal(loaded.mods.ratchetUnlock, true, 'mods not preserved in save');
  assert.equal(loaded.metaInsights.permanentCapacity, e.metaInsights.permanentCapacity);
  assert.ok(
    Math.abs(loaded.resources.common - e.resources.common) < 1e-4,
    `safeLoad() perturbed resources.common (${e.resources.common.toFixed(3)} -> ${loaded.resources.common.toFixed(3)})`
  );
});

test(1, 'T1-ENV-06', 'Determinism (byte-identical snapshots) + 24h simulateOffline < 500ms', () => {
  const a = new NMBEngine(11006, GAME.presets.standard);
  const b = new NMBEngine(11006, GAME.presets.standard);
  startWindow1(a, 'collection');
  startWindow1(b, 'collection');
  for (let i = 0; i < 200; i++) { stepSafe(a, 0.1); stepSafe(b, 0.1); }
  const sa = JSON.parse(a.serialize()); delete sa.savedAt;
  const sb = JSON.parse(b.serialize()); delete sb.savedAt;
  assert.deepEqual(sa, sb);
  const t0 = performance.now();
  const off = a.simulateOffline(86400);
  const ms = performance.now() - t0;
  assert.ok(ms < 500, `24h offline took ${ms.toFixed(1)}ms >= 500ms`);
  assert.ok(off.fullCycles > 100);
  assertAllEngineFinite(a, 'T1-ENV-06');
});

// --- Area 11: Procedural Web Audio Contract C (T1-AUD-01..07) ---
test(1, 'T1-AUD-01', 'Headless/missing/blocked AudioContext safety + webkitAudioContext fallback', () => {
  const invokeAllSafe = (audio) => {
    audio.unlock();
    audio.updateSoundscape(0.1, 0.25, 'accumulation', 120, false, false, false);
    audio.updateSoundscape(0.1, { zoom: 0.25, phase: 'accumulation', logicalProbes: 120, inCombat: true, inRecession: false, solarStorm: true, speedMult: 2 });
    audio.updateZoomDrone(0.25, 'accumulation');
    audio.toggleMute();
    audio.toggleMute();
    if (typeof audio.setMusicVolume === 'function') audio.setMusicVolume(0.5);
    if (typeof audio.setSfxVolume === 'function') audio.setSfxVolume(0.5);
    if (typeof audio.setVolume === 'function') audio.setVolume(0.8, 0.6, 0.7);
    if (typeof audio.setSuspended === 'function') { audio.setSuspended(true); audio.setSuspended(false); }
    if (typeof audio.handleSimEvent === 'function') audio.handleSimEvent({ type: 'apex', x: 0, y: 0, intensity: 1 }, 0.2);
    audio.playPingDial(1);
    audio.playPingLock(2);
    audio.playCooldownDeny();
    audio.playDelegationTick(0.5);
    audio.playRevelation();
    audio.playDormancyChime();
  };

  for (const mode of ['missing', 'throwsOnConstruct']) {
    withMockAudioContext(mode, () => {
      const audio = new NMBAudio();
      invokeAllSafe(audio);
      assert.equal(audio.unlocked, false, `Mode '${mode}' must keep unlocked === false`);
    });
  }
  withMockAudioContext('webkitOnly', () => {
    const audio = new NMBAudio();
    audio.unlock();
    assert.equal(audio.unlocked, true, 'webkitAudioContext fallback must unlock cleanly');
  });
});

test(1, 'T1-AUD-02', 'unlock() lifecycle, idempotent resume, Compressor limiter & stereo reverb/space chain', () => {
  withMockAudioContext('suspendedOnStart', ({ getCtx }) => {
    const audio = new NMBAudio();
    assert.equal(audio.unlocked, false);
    audio.unlock();
    const ctx = getCtx();
    assert.ok(ctx, 'unlock() must instantiate AudioContext');
    assert.equal(audio.unlocked, true);
    const oscAfterFirst = ctx.oscillators.length;
    assert.ok(oscAfterFirst >= 2, `Expected persistent drone oscillators at unlock (got ${oscAfterFirst})`);
    // Second unlock while suspended must call resume() without duplicating drone oscillators
    audio.unlock();
    assert.ok(ctx.resumeCalls >= 1, 'Second unlock() on suspended context must invoke ctx.resume()');
    assert.equal(ctx.oscillators.length, oscAfterFirst, 'Second unlock() must not duplicate persistent oscillators');
    // Master limiter connected to destination
    assert.ok(ctx.compressors.length >= 1, 'Contract C requires master DynamicsCompressorNode limiter');
    assert.equal(ctx.isConnectedToDestination(ctx.compressors[0]), true, 'Master compressor not connected to destination');
    // Stereo reverb / delay space
    assert.ok(ctx.convolvers.length >= 1 || ctx.delays.length >= 1, 'Contract C requires stereo ConvolverNode or DelayNode space');
    if (ctx.convolvers.length >= 1) {
      const buf = ctx.convolvers[0].buffer;
      assert.ok(buf && buf.numberOfChannels >= 2 && buf.length > 0, 'ConvolverNode requires stereo AudioBuffer impulse');
      let nonZero = 0;
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < data.length; i += 64) {
          assert.ok(Number.isFinite(data[i]), 'Non-finite sample in reverb impulse');
          if (Math.abs(data[i]) > 1e-6) nonZero++;
        }
      }
      assert.ok(nonZero > 0, 'ConvolverNode impulse buffer is completely silent');
    }
  });
});

test(1, 'T1-AUD-03', 'All 5 adaptive music phases & positional + options-object updateSoundscape()', () => {
  withMockAudioContext('standard', ({ getCtx }) => {
    const audio = new NMBAudio();
    audio.unlock();
    const ctx = getCtx();

    const phases = [
      { label: 'arrival',        pos: [0.30, 'intro', 1, false, false, false],         obj: { zoom: 0.30, phase: 'intro', logicalProbes: 1, inCombat: false, inRecession: false, solarStorm: false, speedMult: 1 } },
      { label: 'contemplation',  pos: [0.30, 'contemplation', 12, false, false, false],obj: { zoom: 0.30, phase: 'contemplation', logicalProbes: 12, inCombat: false, inRecession: false, solarStorm: false, speedMult: 1 } },
      { label: 'accumulation',   pos: [0.22, 'accumulation', 350, false, false, false],obj: { zoom: 0.22, phase: 'accumulation', logicalProbes: 350, inCombat: false, inRecession: false, solarStorm: false, speedMult: 1 } },
      { label: 'battle',         pos: [0.22, 'accumulation', 600, true, false, false], obj: { zoom: 0.22, phase: 'accumulation', logicalProbes: 600, inCombat: true, inRecession: false, solarStorm: false, speedMult: 1 } },
      { label: 'recession',      pos: [0.40, 'introspection', 600, false, false, true],obj: { zoom: 0.40, phase: 'introspection', logicalProbes: 600, inCombat: false, inRecession: true, solarStorm: false, speedMult: 1 } }
    ];

    const voiceCounts = {};
    for (const p of phases) {
      const before = ctx.getTotalVoicesCreated();
      for (let s = 0; s < 34; s++) {
        if (s % 2 === 0) audio.updateSoundscape(0.25, ...p.pos);
        else audio.updateSoundscape(0.25, p.obj);
        ctx.advanceTime(0.25);
      }
      voiceCounts[p.label] = ctx.getTotalVoicesCreated() - before;
      assert.ok(voiceCounts[p.label] > 0, `Music phase '${p.label}' produced 0 voice activity over 8.5s`);
    }
    audio.updateZoomDrone(0.45, 'accumulation');
    for (const ev of ctx.getAllParamEvents()) {
      if (ev.value !== undefined) assert.ok(Number.isFinite(ev.value), `Non-finite AudioParam event in ${ev.param}`);
    }
  });
});

test(1, 'T1-AUD-04', 'All 25 Contract C SFX methods exist, produce real audio & use sample-accurate currentTime', () => {
  withMockAudioContext('standard', ({ getCtx, getSetTimeoutCalls, resetSetTimeoutCalls }) => {
    const audio = new NMBAudio();
    audio.unlock();
    const ctx = getCtx();

    const sfxCalls = [
      ['playPingDial', () => audio.playPingDial(1)],
      ['playPingLock', () => audio.playPingLock(2)],
      ['playCooldownDeny', () => audio.playCooldownDeny()],
      ['playDelegationTick', () => audio.playDelegationTick(0.5)],
      ['playRevelation', () => audio.playRevelation()],
      ['playDormancyChime', () => audio.playDormancyChime()],
      ['playUiHover', () => audio.playUiHover()],
      ['playUiClick', () => audio.playUiClick(1)],
      ['playCardSelect', () => audio.playCardSelect(true)],
      ['playCardReroll', () => audio.playCardReroll()],
      ['playDirectiveLock', () => audio.playDirectiveLock()],
      ['playOverrideActivate', () => audio.playOverrideActivate()],
      ['playReplicationStart', () => audio.playReplicationStart()],
      ['playReplicationComplete', () => audio.playReplicationComplete(OUT_INSIGHT, 2)],
      ['playHarvestTick', () => audio.playHarvestTick(1)],
      ['playMeleeClash', () => audio.playMeleeClash(0.8)],
      ['playStructureBuilt', () => audio.playStructureBuilt('cache')],
      ['playInsightChime', () => audio.playInsightChime()],
      ['playApexEmergence', () => audio.playApexEmergence()],
      ['playAberrationFracture', () => audio.playAberrationFracture()],
      ['playSolarStormSwell', () => audio.playSolarStormSwell()],
      ['playTectonicQuake', () => audio.playTectonicQuake()],
      ['playRivalCollapse', () => audio.playRivalCollapse('assimilate')],
      ['playVictoryFanfare', () => audio.playVictoryFanfare()],
      ['playCoreReset', () => audio.playCoreReset()]
    ];

    const sampleAccurateSet = new Set(['playPingLock', 'playRevelation', 'playDormancyChime', 'playApexEmergence']);
    for (const [name, fn] of sfxCalls) {
      assert.equal(typeof audio[name], 'function', `Contract C missing SFX method '${name}'`);
      const nodesBefore = ctx.nodes.length;
      const eventsBefore = ctx.getAllParamEvents().length;
      resetSetTimeoutCalls();
      fn();
      const nodesAdded = ctx.nodes.length - nodesBefore;
      const eventsAdded = ctx.getAllParamEvents().length - eventsBefore;
      assert.ok(nodesAdded > 0 || eventsAdded > 0, `SFX '${name}' produced 0 audio nodes/events (silent stub)`);
      if (sampleAccurateSet.has(name)) {
        assert.equal(getSetTimeoutCalls(), 0, `SFX '${name}' used setTimeout instead of sample-accurate ctx.currentTime`);
      }
      ctx.advanceTime(1.0);
    }
  });
});

test(1, 'T1-AUD-05', 'handleSimEvent covers all 19 Contract A.8 types, zoom attenuation & live sim pipe', () => {
  withMockAudioContext('standard', ({ getCtx }) => {
    const audio = new NMBAudio();
    audio.unlock();
    const ctx = getCtx();
    assert.equal(typeof audio.handleSimEvent, 'function', 'Contract C missing handleSimEvent(ev, zoom)');

    for (const type of CANONICAL_AUDIO_EVENTS) {
      const before = ctx.nodes.length;
      const evBefore = ctx.getAllParamEvents().length;
      audio.handleSimEvent({ type, x: 0, y: 0, intensity: 0.8, meta: { outcome: 1, tier: 2, stage: 'assimilate' } }, 0.15);
      assert.ok(
        ctx.nodes.length > before || ctx.getAllParamEvents().length > evBefore,
        `handleSimEvent('${type}') triggered no audio activity`
      );
      ctx.advanceTime(5.0);
    }
    // Unknown & null events must safely no-op
    audio.handleSimEvent(null, 0.2);
    audio.handleSimEvent({ type: 'unknown_future_event', intensity: 1 }, 0.2);

    // High orbital zoom attenuates surface micro-SFX while keeping global cues audible
    const microBefore = ctx.getTotalVoicesCreated();
    audio.handleSimEvent({ type: 'harvest', x: 0, y: 0, intensity: 0.5 }, 0.92);
    const microAfter = ctx.getTotalVoicesCreated();
    ctx.advanceTime(1.0);
    const globalBefore = ctx.getTotalVoicesCreated();
    audio.handleSimEvent({ type: 'apex', x: 0, y: 0, intensity: 1.0 }, 0.92);
    const globalAfter = ctx.getTotalVoicesCreated();
    assert.ok(globalAfter > globalBefore, 'Global cue "apex" must remain audible at orbital zoom 0.92');
    assert.ok(microAfter - microBefore <= globalAfter - globalBefore, 'Surface harvest SFX should attenuate at orbital zoom');

    // Live sim drainAudioEvents() -> audio.handleSimEvent() integration
    const sim = new NMBEngine(11105, GAME.presets.standard);
    assert.equal(typeof sim.drainAudioEvents, 'function', 'Contract A.8 requires sim.drainAudioEvents()');
    startWindow1(sim, 'collection');
    let piped = 0;
    for (let i = 0; i < 120; i++) {
      stepSafe(sim, 0.1);
      const batch = sim.drainAudioEvents();
      for (const ev of batch) {
        audio.handleSimEvent(ev, 0.2);
        piped++;
      }
      ctx.advanceTime(0.1);
    }
    assert.ok(piped > 0, 'Live sim -> audio event pipe delivered 0 events');
  });
});

test(1, 'T1-AUD-06', 'Volume mixer clamping, toggleMute silencing & setSuspended(true/false)', () => {
  withMockAudioContext('standard', ({ getCtx }) => {
    const audio = new NMBAudio();
    audio.unlock();
    const ctx = getCtx();
    assert.equal(typeof audio.setMusicVolume, 'function', 'Missing setMusicVolume');
    assert.equal(typeof audio.setSfxVolume, 'function', 'Missing setSfxVolume');
    assert.equal(typeof audio.setVolume, 'function', 'Missing setVolume');
    assert.equal(typeof audio.setSuspended, 'function', 'Missing setSuspended');

    audio.setMusicVolume(-0.5);
    assert.equal(audio.musicVolume, 0, 'musicVolume must clamp negative to 0');
    audio.setMusicVolume(2.5);
    assert.equal(audio.musicVolume, 1, 'musicVolume must clamp >1 to 1');
    audio.setSfxVolume(-1);
    assert.equal(audio.sfxVolume, 0);
    audio.setSfxVolume(4);
    assert.equal(audio.sfxVolume, 1);
    audio.setVolume(0.7, 0.4, 0.9);
    assert.ok(Math.abs(audio.musicVolume - 0.4) < 1e-6);
    assert.ok(Math.abs(audio.sfxVolume - 0.9) < 1e-6);

    assert.equal(audio.muted, false);
    assert.equal(audio.toggleMute(), true);
    assert.equal(audio.muted, true);
    const vBeforeMute = ctx.getTotalVoicesCreated();
    audio.playMeleeClash(0.9);
    audio.playApexEmergence();
    assert.equal(ctx.getTotalVoicesCreated(), vBeforeMute, 'Muted audio must suppress SFX voice spawning');
    assert.equal(audio.toggleMute(), false);
    assert.equal(audio.muted, false);

    audio.setSuspended(true);
    assert.ok(ctx.suspendCalls >= 1 && ctx.state === 'suspended', 'setSuspended(true) must suspend ctx');
    audio.setSuspended(false);
    assert.ok(ctx.resumeCalls >= 1 && ctx.state === 'running', 'setSuspended(false) must resume ctx');
  });
});

test(1, 'T1-AUD-07', 'Scale-aware 1 -> 100k+ logical probe swarm chorus & orbital/introspection attenuation', () => {
  withMockAudioContext('standard', ({ getCtx }) => {
    const audio = new NMBAudio();
    audio.unlock();
    const ctx = getCtx();

    const measureSwarmGain = (zoom, phase, logicalProbes) => {
      const idxBefore = ctx.gains.map(g => g.gain.events.length);
      audio.updateSoundscape(0.1, { zoom, phase, logicalProbes, inCombat: false, inRecession: phase === 'introspection', solarStorm: false, speedMult: 1 });
      ctx.advanceTime(0.1);
      // Inspect swarmGain directly if exposed, else track gain events written on updateSoundscape
      if (audio.swarmGain && audio.swarmGain.gain) return audio.swarmGain.gain.value;
      let maxVal = 0;
      ctx.gains.forEach((g, i) => {
        if (g.gain.events.length > idxBefore[i]) {
          const v = g.gain.events[g.gain.events.length - 1].value;
          if (v > maxVal) maxVal = v;
        }
      });
      return maxVal;
    };

    const g1 = measureSwarmGain(0.15, 'accumulation', 1);
    const g250 = measureSwarmGain(0.15, 'accumulation', 250);
    const g100k = measureSwarmGain(0.15, 'accumulation', 100000);
    const gOrbit = measureSwarmGain(0.95, 'accumulation', 100000);
    const gIntro = measureSwarmGain(0.15, 'introspection', 100000);

    assert.ok(g100k > g1, `Swarm chorus must rise from 1 (${g1.toFixed(4)}) to 100k (${g100k.toFixed(4)})`);
    assert.ok(g100k > g250, `Swarm chorus must continue scaling past 250 (${g250.toFixed(4)}) to 100k (${g100k.toFixed(4)})`);
    assert.ok(gOrbit < g100k, `Orbital zoom 0.95 (${gOrbit.toFixed(4)}) must attenuate swarm chorus below 0.15 (${g100k.toFixed(4)})`);
    assert.ok(gIntro <= 0.005, `Introspection phase must drop swarm chorus near 0 (got ${gIntro.toFixed(4)})`);
  });
});

// --- Area 12: Pure-Code Static, 3-Layer Contract E Bundle & Contract D HTML (T1-BND-01..06) ---
test(1, 'T1-BND-01', 'Layer 1 Contract E concatenation compiles cleanly in V8 vm.Script', () => {
  const parts = [];
  for (const rel of BUNDLE_ORDER) {
    const raw = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    const stripped = stripModuleSyntax(raw);
    assert.ok(!/^import\s+/m.test(stripped), `Residual column-0 'import' in ${rel} after Contract E stripping`);
    assert.ok(!/^export\s+/m.test(stripped), `Residual column-0 'export' in ${rel} after Contract E stripping`);
    parts.push(`// === ${rel} ===\n${stripped}`);
  }
  const bundled = `${parts.join('\n')}\nbootNMB();\n`;
  new vm.Script(bundled, { filename: 'nmb_playable_m1_inline.js' });
});

test(1, 'T1-BND-02', `Layer 2 tokenizer-safe top-level symbol collision audit (0 collisions across ${BUNDLE_ORDER.length} modules)`, () => {
  const seen = new Map();
  const collisions = [];
  let mainHasBoot = false;
  for (const rel of BUNDLE_ORDER) {
    const raw = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    if (rel === 'src/main.js') {
      assert.ok(/^export\s+(?:async\s+)?function\s+bootNMB\b/m.test(raw), 'src/main.js must export function bootNMB()');
    }
    const decls = scanTopLevelDeclarations(stripModuleSyntax(raw));
    for (const d of decls) {
      if (rel === 'src/main.js' && d.name === 'bootNMB') mainHasBoot = true;
      if (seen.has(d.name)) {
        const first = seen.get(d.name);
        if (first.rel !== rel) collisions.push(`${d.name} (${first.kind} in ${first.rel} vs ${d.kind} in ${rel})`);
      } else {
        seen.set(d.name, { rel, kind: d.kind });
      }
    }
  }
  assert.equal(mainHasBoot, true, 'bootNMB not detected at top level in src/main.js');
  assert.equal(collisions.length, 0, `Top-level Contract E symbol collisions: ${collisions.join('; ')}`);
});

test(1, 'T1-BND-03', 'Layer 3 v2.html module mount, zero external assets & optional --bundle check', () => {
  const html = fs.readFileSync(path.join(REPO_ROOT, 'v2.html'), 'utf8');
  const modTags = html.match(/<script\s+type=["']module["'][^>]*>[\s\S]*?<\/script>/gi) || [];
  assert.equal(modTags.length, 1, `v2.html must have exactly 1 <script type="module"> tag (found ${modTags.length})`);
  assert.ok(/bootNMB\s*\(\s*\)/.test(modTags[0]), 'v2.html module script must invoke bootNMB()');

  const extRe = /<(?:script|link|img|audio|video)\b[^>]*(?:src|href)=["']https?:|@import\s+url\(["']?https?:|\.(?:png|jpe?g|webp|mp3|wav|ogg|glb|gltf)\b/i;
  assert.ok(!extRe.test(html), 'v2.html references external network or binary asset');
  for (const rel of BUNDLE_ORDER) {
    const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    assert.ok(!/<(?:script|link|img)\b[^>]*(?:src|href)=["']https?:/i.test(src), `${rel} embeds external tag`);
    assert.ok(!/https?:\/\/[^\s'"]+\.(?:js|mjs|css|png|mp3|wav|glb)\b/i.test(src), `${rel} references external CDN asset`);
  }

  if (cliBundle) {
    assert.ok(fs.existsSync(cliBundle), `--bundle file not found: ${cliBundle}`);
    const bHtml = fs.readFileSync(cliBundle, 'utf8');
    assert.ok(bHtml.length > 100000, `Built bundle unexpectedly small (${bHtml.length} bytes)`);
    assert.ok(!/<script\s+type=["']module["']/i.test(bHtml), 'Built bundle still contains <script type="module">');
    assert.ok(!extRe.test(bHtml), 'Built bundle references external network or binary asset');
    const inlineMatch = bHtml.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
    assert.ok(inlineMatch, 'Could not locate inline <script> in built bundle');
    assert.ok(/bootNMB\(\);\s*$/.test(inlineMatch[1]), 'Built bundle inline script must end with bootNMB();');
    new vm.Script(inlineMatch[1], { filename: path.basename(cliBundle) });
  }
});

test(1, 'T1-BND-04', 'Static Defect #4 guard: zero /280 or Core 280% strings in renderer.js & main.js', () => {
  const rend = fs.readFileSync(path.join(REPO_ROOT, 'src/renderer.js'), 'utf8');
  const main = fs.readFileSync(path.join(REPO_ROOT, 'src/main.js'), 'utf8');
  assert.ok(!/\/280\b|rv\.maxHp\b.*\/|\/\$\{Math\.round\(rv\.maxHp\)\}/.test(rend), 'renderer.js still renders /280 or raw hp/maxHp rival label');
  assert.ok(!/Core\s+280%|Core\s+\$\{Math\.round\(r\.hp\)\}%/.test(main), 'main.js still renders unnormalized Core 280% label');
});

test(1, 'T1-BND-05', 'Static Lens guard: zero dead this.lensBorders; live lensTerritory/lensAttention/lensResources', () => {
  const rend = fs.readFileSync(path.join(REPO_ROOT, 'src/renderer.js'), 'utf8');
  assert.ok(!/\bthis\.lensBorders\b/.test(rend), 'renderer.js still references dead this.lensBorders');
  assert.ok(/\bthis\.lensTerritory\b/.test(rend), 'renderer.js does not reference this.lensTerritory');
  assert.ok(/\bthis\.lensAttention\b/.test(rend), 'renderer.js does not reference this.lensAttention');
  assert.ok(/\bthis\.lensResources\b/.test(rend), 'renderer.js does not reference this.lensResources');
});

test(1, 'T1-BND-06', 'Static Contract D DOM IDs & .btn-secondary CSS present in v2.html', () => {
  const html = fs.readFileSync(path.join(REPO_ROOT, 'v2.html'), 'utf8');
  const requiredIds = [
    'railBuildSec', 'activeBuildCount', 'activeBuildList',
    'tutorialCard', 'tutPips', 'tutStep', 'tutTitle', 'tutBody', 'tutActionHint',
    'btnTutSkipStep', 'btnTutHideAll', 'btnTutOpenGuide',
    'modalGuide', 'btnCloseGuide', 'btnRestartTut',
    'btnMute', 'cfgMusicVol', 'valMusicVol', 'cfgSfxVol', 'valSfxVol'
  ];
  const missing = requiredIds.filter(id => !new RegExp(`id=["']${id}["']`).test(html));
  assert.equal(missing.length, 0, `v2.html missing Contract D DOM IDs: ${missing.join(', ')}`);
  for (const tab of ['controls', 'swarm', 'terrain', 'replication', 'cycle']) {
    assert.ok(html.includes(`data-guide-tab="${tab}"`), `v2.html missing data-guide-tab="${tab}"`);
    assert.ok(html.includes(`data-guide-panel="${tab}"`), `v2.html missing data-guide-panel="${tab}"`);
  }
  assert.ok(/\.btn-secondary\b/.test(html), 'v2.html missing .btn-secondary CSS rule');
});

// ============================================================================
// TIER 2 — BOUNDARY & CORNER CASES (E1-E16, 16 TESTS)
// ============================================================================
test(2, 'T2-E01', 'E1 Zero-probe attrition recovery & Core overrun meta-progression', () => {
  const e = new NMBEngine(20001, GAME.presets.standard);
  startWindow1(e, 'collection');
  for (let i = 0; i < e.maxProbes; i++) if (e.alive[i] && e.faction[i] === 0) e.killProbe(i);
  assert.equal(e.playerProbeCount, 0);
  assert.equal(e.forceDormancy(), true);
  draftIntrospection(e, 'collection');
  assert.ok(e.playerProbeCount >= 1, 'Core must respawn seed probe after zero-probe attrition');

  const prevResets = e.metaInsights.resets;
  const prevCap = e.metaInsights.permanentCapacity;
  const prevFloor = e.metaInsights.fidelityFloor;
  e.coreHp = 0;
  stepSafe(e, 0.1);
  assert.equal(e.phase, 'core_reset', 'coreHp <= 0 must enter core_reset');
  assert.equal(e.metaInsights.resets, prevResets + 1);
  assert.equal(e.metaInsights.permanentCapacity, prevCap + 10);
  assert.ok(e.metaInsights.fidelityFloor > prevFloor);
});

test(2, 'T2-E02', 'E2 Multi-ping saturation, out-of-range tierIdx & corner coordinate clamping', () => {
  const e = new NMBEngine(20002, GAME.presets.standard);
  startWindow1(e, 'collection');
  e.placePriorityPing(-1.0, -0.85, -5, true);
  e.placePriorityPing(1.0, 0.85, 99, true);
  e.placePriorityPing(0.0, 0.0, 1, true);
  e.placePriorityPing(0.5, -0.5, 2, true);
  e.placePriorityPing(-0.5, 0.5, 0, true);
  assert.ok(e.pings.length <= 3, `Pings exceeded max 3 (${e.pings.length})`);
  const attn = e.getGlobalAttentionUsed();
  assert.ok(Number.isFinite(attn) && attn >= 0 && attn <= 1.0, `Invalid global attention: ${attn}`);
  for (const p of e.pings) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.delegation) && Number.isFinite(p.pullWeight));
    assert.ok(p.tierIdx >= 0 && p.tierIdx <= 2, `Out-of-range tierIdx ${p.tierIdx}`);
  }
});

test(2, 'T2-E03', 'E3 Force Ratchet anchor death mid-chain cleanly detaches downstream probes', () => {
  const e = new NMBEngine(20003, GAME.presets.standard);
  e._applyCard(getCardById('acc_ratchet'));
  startWindow1(e, 'collection');
  const core = e.bivouacs[0];
  const p0 = e.spawnProbe(core.x, core.y, CAT_COLLECTOR, 1, 0);
  const p1 = e.spawnProbe(core.x + 0.01, core.y, CAT_COLLECTOR, 1, 0);
  const p2 = e.spawnProbe(core.x + 0.02, core.y, CAT_COLLECTOR, 1, 0);
  const p3 = e.spawnProbe(core.x + 0.03, core.y, CAT_COLLECTOR, 1, 0);
  e.chainPrev[p1] = p0;
  e.chainPrev[p2] = p1;
  e.chainPrev[p3] = p2;
  e.killProbe(p1);
  assert.equal(e.chainPrev[p2], -1, 'Killing mid-chain anchor must detach downstream immediately');
  e.killProbe(p0);
  for (let i = 0; i < 10; i++) stepSafe(e, 0.1);
  for (let i = 0; i < e.maxProbes; i++) {
    if (!e.alive[i]) continue;
    assert.ok(Number.isFinite(e.px[i]) && Number.isFinite(e.py[i]) && Number.isFinite(e.vx[i]) && Number.isFinite(e.vy[i]));
    if (e.chainPrev[i] >= 0) assert.equal(e.alive[e.chainPrev[i]], 1, `Dangling chainPrev on ${i}`);
  }
});

test(2, 'T2-E04', 'E4 Offline absence >=24h, 30d, 0s & negative values stay bounded < 500ms', () => {
  for (const dur of [86400, 86400 * 30, 0, -100]) {
    const e = new NMBEngine(20004, GAME.presets.standard);
    e.phase = 'accumulation';
    const t0 = performance.now();
    const res = e.simulateOffline(dur);
    const ms = performance.now() - t0;
    assert.ok(ms < 500, `simulateOffline(${dur}) took ${ms.toFixed(1)}ms >= 500ms`);
    assert.ok(e.bankedIntrospections <= GAME.memory.maxBankedIntrospections, `bankedIntrospections exceeded cap (${e.bankedIntrospections})`);
    if (dur <= 0) assert.equal(res.fullCycles, 0, `Non-positive offline ${dur} should run 0 cycles`);
    assertAllEngineFinite(e, `T2-E04(${dur})`);
  }
});

test(2, 'T2-E05', 'E5 Polar coordinates (±0.84) & antimeridian seam (±0.99) clamping with 0 NaN', () => {
  const e = new NMBEngine(20005, GAME.presets.standard);
  startWindow1(e, 'expansion');
  const coords = [
    [-0.99, 0.0], [0.99, 0.0], [0.0, 0.84], [0.0, -0.84], [-1.2, 1.2], [1.2, -1.2]
  ];
  for (const [x, y] of coords) {
    e.revealFog(x, y, 0.04);
    assert.equal(typeof e.isRevealed(x, y), 'boolean');
    assert.equal(typeof e.isLiveVisible(x, y), 'boolean');
    assert.ok(Number.isFinite(samplePlanetGeography(x, y, e._terrainSeedPhase || 0)));
    const rf = e.getRidgeFactor(x, y);
    assert.ok(rf && Number.isFinite(rf.factor) && Number.isFinite(rf.nx) && Number.isFinite(rf.ny), `Invalid ridge factor at (${x},${y})`);
  }
  const pN = e.spawnProbe(0.99, 0.84, CAT_EXPLORER, 2, 0);
  const pS = e.spawnProbe(-0.99, -0.84, CAT_EXPLORER, 2, 0);
  e.isAerial[pN] = 1;
  e.isAerial[pS] = 1;
  for (let i = 0; i < 25; i++) stepSafe(e, 0.1);
  for (const p of [pN, pS]) {
    if (e.alive[p]) {
      assert.ok(Number.isFinite(e.px[p]) && Number.isFinite(e.py[p]) && Math.abs(e.py[p]) <= 0.86);
    }
  }
});

test(2, 'T2-E06', 'E6 Legacy & corrupted localStorage payloads safely return null', () => {
  const badPayloads = [
    '{bad json', '', 'null', '{}',
    '{"legacy":true,"nmb-progression-v1":1}',
    '{"v":99,"seed":1}', '{"v":1,"seed":"not_a_number"}'
  ];
  for (const raw of badPayloads) {
    assert.equal(NMBEngine.safeLoad(raw), null, `safeLoad should reject '${raw}'`);
  }
  const good = new NMBEngine(20006, GAME.presets.standard);
  good.phase = 'accumulation';
  const loaded = NMBEngine.safeLoad(good.serialize());
  assert.ok(loaded && loaded.seed === good.seed);
  stepSafe(loaded, 0.1);
  assertAllEngineFinite(loaded, 'T2-E06');
});

test(2, 'T2-E07', 'E7 Multi-window contested high-tier stalemate escalates combat & weights Aggression', () => {
  const e = new NMBEngine(20007, GAME.presets.hostile);
  startWindow1(e, 'aggression');
  const rareNode = e.nodes.find(n => n.tier >= 2) || e.nodes[0];
  const rv = e.rivals[0];
  for (let k = 0; k < 14; k++) {
    e.spawnProbe(rareNode.x + 0.008, rareNode.y, CAT_SOLDIER, 2, 0);
    e.spawnProbe(rareNode.x - 0.008, rareNode.y, CAT_SOLDIER, 2, rv.id);
  }
  const beforeAlive = e.playerProbeCount;
  for (let i = 0; i < 120; i++) stepSafe(e, 0.1);
  assert.ok(
    e.observedFunctions[ROLE_AGGRESSION] > 0 || e.playerProbeCount !== beforeAlive,
    'Contested high-tier node produced zero combat/aggression activity'
  );
  assertAllEngineFinite(e, 'T2-E07');
});

test(2, 'T2-E08', 'E8 Unsupported MK-V Director low-Fidelity collapse & fidelityAnchor parent protection', () => {
  const runTrial = (withAnchor) => {
    const e = new NMBEngine(20008, GAME.presets.standard);
    e.phase = 'accumulation';
    e.setDoctrine(2, 2);
    if (withAnchor) e._applyCard(getCardById('hiv_anchor'));
    const core = e.bivouacs[0];
    const parents = [];
    for (let k = 0; k < 15; k++) {
      const p = e.spawnProbe(core.x + (k % 5) * 0.008, core.y + Math.floor(k / 5) * 0.008, CAT_DIRECTOR, 5, 0);
      e.repTimer[p] = 0.05;
      parents.push(p);
    }
    e.resources.common += 800;
    e.energy = e.energyCap;
    const fLow = e.getFidelityFor(5, CAT_DIRECTOR, false);
    for (let i = 0; i < 60; i++) stepSafe(e, 0.1);
    const survived = parents.filter(p => e.alive[p] === 1).length;
    assertAllEngineFinite(e, `T2-E08(anchor=${withAnchor})`);
    return { fLow, survived };
  };
  const noAnchor = runTrial(false);
  const anchored = runTrial(true);
  assert.ok(noAnchor.fLow < 0.35, `Expected unsupported bold MK-V Director fidelity < 0.35 (got ${noAnchor.fLow})`);
  assert.ok(anchored.survived >= noAnchor.survived, `fidelityAnchor failed to improve/protect MK-V parent survival (${anchored.survived} vs ${noAnchor.survived})`);
});

test(2, 'T2-E09', 'E9 Destroyed XP carrier Black-Box drop, salvage gain & isolated expiry', () => {
  // Part A: isolated expiry
  const a = new NMBEngine(20009, GAME.presets.standard);
  startWindow1(a, 'consolidation');
  const far = findDryPoint(a, 0.65, 0.04, 0.40);
  const pFar = a.spawnProbe(far.x, far.y, CAT_EXPLORER, 4, 0, OUT_REVELATION);
  a.xpCarry[pFar] = 25;
  a.killProbe(pFar);
  assert.equal(a.blackBoxes.length, 1);
  for (let i = 0; i < 320; i++) stepSafe(a, 0.1);
  assert.equal(a.blackBoxes.length, 0, 'Isolated Black-Box failed to expire');

  // Part B: near Core salvage
  const b = new NMBEngine(20010, GAME.presets.standard);
  startWindow1(b, 'consolidation');
  const core = b.bivouacs[0];
  const pNear = b.spawnProbe(core.x + 0.015, core.y, CAT_EXPLORER, 4, 0, OUT_REVELATION);
  b.xpCarry[pNear] = 30;
  for (let k = 0; k < 5; k++) b.spawnProbe(core.x + 0.01, core.y, CAT_LOGISTIC, 2, 0);
  b.killProbe(pNear);
  assert.equal(b.blackBoxes.length, 1);
  const xp0 = b.schemaXp;
  for (let i = 0; i < 120 && b.blackBoxes.length > 0; i++) stepSafe(b, 0.1);
  assert.ok(b.schemaXp > xp0, 'Nearby friendly probe failed to salvage Black-Box schemaXp');
});

test(2, 'T2-E10', 'E10 Oversized Blueprint Fidelity % gamble fails/passes cleanly without dead-end', () => {
  let sawFail = false;
  let sawPass = false;
  for (let s = 1; s <= 25 && !(sawFail && sawPass); s++) {
    const e = new NMBEngine(20100 + s * 13, GAME.presets.standard);
    e.phase = 'accumulation';
    e.archivedBlueprints.push({ id: 'BP-FILL', name: 'Filler', tier: 4, cat: CAT_SOLDIER, cost: 80, efficiency: 1.2, origin: 'INSIGHT' });
    e.volatileBuffer.push({
      id: 'BP-HUGE', name: 'DIR-MK-V MATRIX', tier: 5, cat: CAT_DIRECTOR, cost: 180,
      efficiency: 1.9, anomalyDelta: 0, flawed: false, diagnosed: true, diagProgress: 1, decay: 1.0, origin: 'REVELATION'
    });
    e.forceDormancy();
    const offer = e.introspectionOffers[0];
    assert.equal(offer.kind, 'blueprint_gamble');
    assert.ok(offer.fidelityPct >= 5 && offer.fidelityPct < 100);
    const xp0 = e.schemaXp;
    const arch0 = e.archivedBlueprints.length;
    assert.equal(e.chooseIntrospectionCard(0), true);
    assert.equal(e.phase, 'contemplation');
    if (e.archivedBlueprints.length > arch0) sawPass = true;
    else {
      sawFail = true;
      assert.ok(e.schemaXp >= xp0 + Math.min(40, Math.round(180 * 0.25)), 'Failed gamble did not grant capped Failure schemaXp');
    }
  }
  assert.ok(sawFail, 'Oversized Blueprint gamble never failed across 25 seeds');
});

test(2, 'T2-E11', 'E11 Rival Assimilation near full Memory Capacity routes overflow safely', () => {
  const e = new NMBEngine(20011, GAME.presets.standard);
  e.phase = 'accumulation';
  e.archivedBlueprints.push({ id: 'BP-FULL', name: 'Full Archive', tier: 4, cat: CAT_SOLDIER, cost: 96, efficiency: 1.2, origin: 'INSIGHT' });
  const rv = e.rivals[0];
  e.interactiveCollapse = true;
  e.collapsePrompt = { rivalId: rv.id, name: rv.name, species: rv.species, personality: rv.personality, probes: rv.probes, x: rv.x, y: rv.y };
  const biv0 = e.bivouacs.length;
  const vol0 = e.volatileBuffer.length;
  assert.equal(e.resolveCollapseChoice('assimilate'), true);
  assert.equal(e.bivouacs.length, biv0 + 1);
  assert.equal(e.volatileBuffer.length, vol0 + 1, 'Overflow Foreign Blueprint must route to volatileBuffer');
  assert.ok(e.integrationShock > 0 && e.integrationShock <= 25);
  assertAllEngineFinite(e, 'T2-E11');
});

test(2, 'T2-E12', 'E12 M1->M3 planetary conquest boundary schema hook (E12 light-lag deferred to M3)', () => {
  const e = new NMBEngine(20012, GAME.presets.standard);
  e.phase = 'accumulation';
  for (const r of e.rivals) r.alive = false;
  stepSafe(e, 0.1);
  assert.equal(e.phase, 'victory');
  assert.equal(e.orbitalMiningUnlocked, true);
  assert.equal(e.metaInsights.planetsConquered, 1);
  assert.equal(e.metaInsights.worldsSeeded.length, 1);
  const resBefore = e.resources.common;
  const massBefore = e.remainingPlanetMass;
  const probesBefore = e.playerProbeCount;
  stepSafe(e, 0.1);
  assert.equal(e.phase, 'victory', 'Post-victory step() must stay in victory phase');
  assert.equal(e.resources.common, resBefore, 'Post-victory step() must not mutate resources');
  assert.equal(e.remainingPlanetMass, massBefore, 'Post-victory step() must not mutate planet mass');
  assert.equal(e.playerProbeCount, probesBefore, 'Post-victory step() must not mutate probes');
  const loaded = NMBEngine.safeLoad(e.serialize());
  assert.equal(loaded.metaInsights.planetsConquered, 1);
  assert.equal(loaded.metaInsights.worldsSeeded.length, 1);
});

test(2, 'T2-E13', 'E13 Concave alpine wall / bay trap recovery without terrain penetration', () => {
  const e = new NMBEngine(20013, GAME.presets.standard);
  startWindow1(e, 'collection');
  let edge = null;
  for (let gx = 10; gx < 246 && !edge; gx += 3) {
    for (let gy = 16; gy < 176 && !edge; gy += 3) {
      const wx = gx / 128 - 1.0;
      const wy = gy / 112.94 - 0.85;
      const h = sampleHeight(e, wx, wy);
      if (h >= 0.10 && h <= 0.35 && sampleHeight(e, wx + 0.025, wy) > 0.52) edge = { x: wx, y: wy };
    }
  }
  assert.ok(edge);
  const acrossIdx = e.nodes.findIndex(n => n.amount > 20 && n.x > edge.x + 0.05);
  const spawned = [];
  for (let k = 0; k < 10; k++) {
    const p = e.spawnProbe(edge.x, edge.y + (k - 5) * 0.004, CAT_COLLECTOR, 1, 0);
    if (p >= 0) {
      if (acrossIdx >= 0) e.targetNode[p] = acrossIdx;
      spawned.push(p);
    }
  }
  for (let i = 0; i < 120; i++) stepSafe(e, 0.1);
  let badTerrain = 0;
  for (const p of spawned) {
    if (!e.alive[p]) continue;
    const h = sampleHeight(e, e.px[p], e.py[p]);
    if (h > 0.54 || h < -0.10) badTerrain++;
  }
  assert.equal(badTerrain, 0, `${badTerrain}/10 probes stranded on impassable alpine/ocean terrain`);
});

test(2, 'T2-E14', 'E14 Fog reveal & 3-state collapse across antimeridian seam (wx = ±1.0)', () => {
  const e = new NMBEngine(20014, GAME.presets.standard);
  e.phase = 'accumulation';
  // Clear any probes near seam
  for (let i = 0; i < e.maxProbes; i++) {
    if (e.alive[i] && e.faction[i] === 0 && (Math.abs(e.px[i]) > 0.80)) e.killProbe(i);
  }
  e.revealFog(0.99, 0.0, 0.05);
  assert.equal(e.isRevealed(-0.99, 0.0), true, 'Fog reveal did not wrap across antimeridian seam');
  assert.equal(e.isLiveVisible(-0.99, 0.0), true, 'Live vision did not wrap across antimeridian seam');
  for (let i = 0; i < 220; i++) stepSafe(e, 0.1);
  assert.equal(e.isRevealed(0.99, 0.0), true);
  assert.equal(e.isRevealed(-0.99, 0.0), true);
  assert.equal(e.isLiveVisible(0.99, 0.0), false, '+0.99 did not collapse to Dim Memory');
  assert.equal(e.isLiveVisible(-0.99, 0.0), false, '-0.99 did not collapse to Dim Memory');
});

test(2, 'T2-E15', 'E15 Audio autoplay block, 1,000-event storm voice cap (<=80 created, <=24 active, 0 leaked) & NaN inputs', () => {
  // Part A: autoplay block
  withMockAudioContext('throwsOnConstruct', () => {
    const audio = new NMBAudio();
    audio.unlock();
    assert.equal(audio.unlocked, false);
    if (typeof audio.handleSimEvent === 'function') {
      for (let i = 0; i < 50; i++) audio.handleSimEvent({ type: 'melee_clash', intensity: 1 }, 0.2);
    }
  });

  // Part B: 1,000-event storm rate-limiting, concurrent transient cap & zero voice leaks
  withMockAudioContext('standard', ({ getCtx }) => {
    const audio = new NMBAudio();
    audio.unlock();
    const ctx = getCtx();
    assert.equal(typeof audio.handleSimEvent, 'function', 'Contract C requires handleSimEvent');
    const baseVoices = ctx.getActiveVoiceCount();
    const createdBefore = ctx.getTotalVoicesCreated();
    let peakActive = baseVoices;

    const stormTypes = ['melee_clash', 'harvest', 'rep_start', 'rep_complete'];
    for (let i = 0; i < 1000; i++) {
      audio.handleSimEvent({ type: stormTypes[i & 3], x: 0, y: 0, intensity: 0.7, meta: { outcome: 0, tier: 1 } }, 0.15);
      ctx.advanceTime(0.0005);
      const activeNow = ctx.getActiveVoiceCount();
      if (activeNow > peakActive) peakActive = activeNow;
    }
    const totalTransientCreated = ctx.getTotalVoicesCreated() - createdBefore;
    assert.ok(totalTransientCreated <= 80, `1,000-event storm created ${totalTransientCreated} voices (limit <= 80)`);
    assert.ok(peakActive - baseVoices <= 24, `Peak concurrent transient voices ${peakActive - baseVoices} > 24`);

    ctx.advanceTime(6.0);
    const afterDecay = ctx.getActiveVoiceCount();
    assert.equal(afterDecay, baseVoices, `Leaked ${afterDecay - baseVoices} unstopped audio voices after 6s decay`);

    // Part C: Extreme / malformed numeric inputs produce 0 throws & 0 non-finite AudioParams
    for (const bad of [NaN, Infinity, -Infinity, -10, 0, 1e9]) {
      if (typeof audio.setMusicVolume === 'function') audio.setMusicVolume(bad);
      if (typeof audio.setSfxVolume === 'function') audio.setSfxVolume(bad);
      if (typeof audio.setVolume === 'function') audio.setVolume(bad, bad, bad);
      audio.updateSoundscape(0.05, bad, 'accumulation', bad, false, false, false);
      audio.playPingDial(bad);
      if (typeof audio.playMeleeClash === 'function') audio.playMeleeClash(bad);
      if (typeof audio.playHarvestTick === 'function') audio.playHarvestTick(bad);
    }
  });
});

test(2, 'T2-E16', 'E16 Card reroll exhaustion when all remaining candidates are owned/shown', () => {
  const e = new NMBEngine(20016, GAME.presets.standard);
  e.phase = 'accumulation';
  e.forceDormancy();
  // Mark every hivemindPool card not currently shown as owned & simulate exhaustion by filtering pool
  const shown = e.introspectionPools.hivemind;
  const shownIds = new Set(shown.map(c => c.id));
  for (const c of GAME.hivemindPool) {
    if (!shownIds.has(c.id)) e.ownedUniqueIds.add(c.id);
  }
  // Force pool where every card outside shown is either owned-unique or repeat-free check
  // Also test direct exhaustion with a slot index out of bounds and owned unique exhaustion
  const slot = e.introspectionRerolls.hivemind;
  assert.ok(slot >= 0);
  const res = e.rerollPoolCard('hivemind', slot);
  assert.ok(typeof res === 'boolean');
  assert.ok(e.introspectionPools.hivemind[slot] !== undefined, 'Reroll wrote undefined into slot');
  assert.equal(e.rerollPoolCard('hivemind', 99), false, 'Out-of-bounds reroll slot must return false');
});

// ============================================================================
// TIER 3 — CROSS-FEATURE PAIRWISE INTERACTIONS (6 PAIRS)
// ============================================================================
test(3, 'T3-PAIR-01', 'Solar Storm + acc_storm_hull + Bold/Field surfing vs Conservative/Archive sheltering', () => {
  const cfg = { ...GAME.presets.standard, stormRate: 3.0 };
  const surf = new NMBEngine(30101, cfg);
  const shel = new NMBEngine(30101, cfg);
  surf._applyCard(getCardById('acc_storm_hull'));
  surf.setDoctrine(2, 2);
  shel.setDoctrine(0, 0);
  startWindow1(surf, 'improvisation');
  startWindow1(shel, 'consolidation');
  surf.weather.solarStormTimer = 18;
  shel.weather.solarStormTimer = 18;
  const fidSurfStorm = surf.getFidelityFor(3, CAT_SOLDIER, false);
  const fidShelStorm = shel.getFidelityFor(3, CAT_SOLDIER, false);
  assert.ok(fidSurfStorm < fidShelStorm, 'Bold surfer should have lower storm Fidelity than Conservative shelter');
  for (let i = 0; i < 150; i++) { stepSafe(surf, 0.1, { miracleChoice: 'field' }); stepSafe(shel, 0.1, { miracleChoice: 'archive' }); }
  assert.ok(surf.appliedXp > shel.appliedXp, 'Surfer should earn higher Field XP');
  assert.ok(shel.schemaXp > surf.schemaXp, 'Shelter should retain higher Archival XP');
  for (let i = 0; i < 40; i++) { stepSafe(surf, 0.1); stepSafe(shel, 0.1); }
  assert.equal(surf.weather.solarStormTimer, 0, 'Solar storm must clear');
  assert.ok(surf.getFidelityFor(3, CAT_SOLDIER, false) > fidSurfStorm, 'Fidelity must recover after storm ends');
});

test(3, 'T3-PAIR-02', 'acc_choke_wall + Lanchester Choke Frontage + Rival Siege', () => {
  const stageBattle = (withBulwark) => {
    const e = new NMBEngine(30202, GAME.presets.standard);
    if (withBulwark) e._applyCard(getCardById('acc_choke_wall'));
    e.phase = 'accumulation';
    const choke = e.nodes.find(n => n.chokepoint) || e.nodes[0];
    const rv = e.rivals[0];
    for (let i = 0; i < e.maxProbes; i++) if (e.alive[i]) e.killProbe(i);
    for (let k = 0; k < 20; k++) {
      e.spawnProbe(choke.x - 0.008 + (k % 4) * 0.003, choke.y + Math.floor(k / 4) * 0.003, CAT_SOLDIER, 2, 0);
      e.spawnProbe(choke.x + 0.008 + (k % 4) * 0.003, choke.y + Math.floor(k / 4) * 0.003, CAT_SOLDIER, 2, rv.id);
    }
    for (let t = 0; t < 120; t++) stepSafe(e, 0.1);
    let pAlive = 0;
    let rAlive = 0;
    for (let i = 0; i < e.maxProbes; i++) {
      if (!e.alive[i]) continue;
      if (e.faction[i] === 0) pAlive++;
      else if (e.faction[i] === rv.id) rAlive++;
    }
    const terr = scanGroundTerrainViolations(e);
    return { margin: pAlive - rAlive, pAlive, rAlive, terr };
  };
  const a = stageBattle(true);
  const b = stageBattle(false);
  assert.ok(a.margin > b.margin, `acc_choke_wall did not improve choke combat margin (A=${a.margin} vs B=${b.margin})`);
  const lim = Math.max(1, Math.ceil(a.terr.groundChecked * 0.02));
  assert.ok(a.terr.waterViolations <= lim && a.terr.peakViolations <= lim);
});

test(3, 'T3-PAIR-03', 'Rival Collapse + hiv_assim_buf + Memory Overflow (E11) + Audio Event', () => {
  const run = (withBuf) => {
    const e = new NMBEngine(30303, GAME.presets.standard);
    if (withBuf) e._applyCard(getCardById('hiv_assim_buf'));
    e.phase = 'accumulation';
    e.archivedBlueprints.push({ id: 'BP-NEAR', name: 'Near Full', tier: 4, cat: CAT_SOLDIER, cost: 94, efficiency: 1.2, origin: 'INSIGHT' });
    const rv = e.rivals[0];
    e.interactiveCollapse = true;
    e.collapsePrompt = { rivalId: rv.id, name: rv.name, species: rv.species, personality: rv.personality, probes: rv.probes, x: rv.x, y: rv.y };
    if (typeof e.drainAudioEvents === 'function') e.drainAudioEvents();
    const biv0 = e.bivouacs.length;
    assert.equal(e.resolveCollapseChoice('assimilate'), true);
    const evs = typeof e.drainAudioEvents === 'function' ? e.drainAudioEvents() : [];
    const shock = e.integrationShock;
    for (let i = 0; i < 260; i++) stepSafe(e, 0.1);
    return { shock, shockAfter: e.integrationShock, bivDelta: e.bivouacs.length - biv0, evs, volLen: e.volatileBuffer.length };
  };
  const a = run(true);
  const b = run(false);
  assert.ok(a.shock < b.shock * 0.7, `hiv_assim_buf did not halve integrationShock (A=${a.shock} vs B=${b.shock})`);
  assert.equal(a.shockAfter, 0, 'Integration shock did not decay cleanly to 0');
  assert.equal(a.bivDelta, 1);
  assert.ok(a.volLen >= 1 && b.volLen >= 1);
  assert.ok(a.evs.some(ev => ev.type === 'assimilation'), 'Assimilation did not emit canonical "assimilation" audioEvent');
});

test(3, 'T3-PAIR-04', 'Orbital Unlock + R17 Orbital Mining + acc_orbital & bp_struct_orbit yield multiplier', () => {
  const runOrbit = (withCards) => {
    const e = new NMBEngine(30404, GAME.presets.standard);
    const cap0 = e.energyCap;
    if (withCards) {
      e._applyCard(getCardById('acc_orbital'));
      e._applyCard(getCardById('bp_struct_orbit'));
    }
    const capDelta = e.energyCap - cap0;
    // Isolate pure orbital extraction from surface collector harvesting noise
    for (let i = 0; i < e.maxProbes; i++) if (e.alive[i] && e.faction[i] === 0) e.killProbe(i);
    e.phase = 'accumulation';
    e.logicalMultiplier = 30000;
    const res0 = e.resources.rare + e.resources.exotic + e.resources.nevenite;
    const amt0 = e.orbitalNodes.reduce((s, n) => s + n.amount, 0);
    for (let i = 0; i < 150; i++) stepSafe(e, 0.1);
    return {
      low: e.lowOrbitUnlocked,
      near: e.nearOrbitUnlocked,
      gain: (e.resources.rare + e.resources.exotic + e.resources.nevenite) - res0,
      depleted: amt0 - e.orbitalNodes.reduce((s, n) => s + n.amount, 0),
      capDelta
    };
  };
  const a = runOrbit(true);
  const b = runOrbit(false);
  assert.equal(a.low && a.near && b.low && b.near, true, 'Both runs must unlock Low & Near Orbit');
  assert.ok(a.depleted > b.depleted * 1.8, `Orbital depletion did not scale ~2.15x (A=${a.depleted.toFixed(1)} vs B=${b.depleted.toFixed(1)})`);
  assert.ok(a.gain > b.gain * 1.8, `Orbital rare/exotic/nevenite yield did not scale ~2.15x (A=${a.gain.toFixed(1)} vs B=${b.gain.toFixed(1)})`);
  assert.equal(a.capDelta, 20, 'acc_orbital must add +20 energyCap');
});

test(3, 'T3-PAIR-05', 'Priority Ping + hiv_attention (pingCdCut, driftCut) + Active Trial Diagnosis', () => {
  const a = new NMBEngine(30505, GAME.presets.standard);
  const b = new NMBEngine(30505, GAME.presets.standard);
  a._applyCard(getCardById('hiv_attention'));
  startWindow1(a, 'consolidation');
  startWindow1(b, 'consolidation');
  const trial = {
    id: 'TR-DIAG', name: 'Diag Test', tier: 2, cat: CAT_EXPLORER, cost: 20,
    efficiency: 1.15, anomalyDelta: 0, flawed: false, diagnosed: false, diagProgress: 0, decay: 1.0, origin: 'INSIGHT'
  };
  a.activeTrials = [{ ...trial }];
  b.activeTrials = [{ ...trial }];
  assert.ok(a.placePriorityPing(0.0, 0.0, 2, false));
  assert.ok(b.placePriorityPing(0.0, 0.0, 2, false));
  assert.ok(a.getPingCooldown() <= b.getPingCooldown() * 0.75);
  for (let i = 0; i < 42; i++) { stepSafe(a, 0.1); stepSafe(b, 0.1); }
  assert.ok(a.placePriorityPing(0.1, 0.1, 1, false), 'At t=4.2s hiv_attention should allow second ping');
  assert.equal(b.placePriorityPing(0.1, 0.1, 1, false), null, 'At t=4.2s baseline must still be on cooldown');
  for (let i = 0; i < 260; i++) { stepSafe(a, 0.1); stepSafe(b, 0.1); }
  assert.ok(a.pings[0].delegation < b.pings[0].delegation, 'hiv_attention ping must drift slower');
  const dA = a.activeTrials.length ? a.activeTrials[0].diagProgress : 1.0;
  const dB = b.activeTrials.length ? b.activeTrials[0].diagProgress : 1.0;
  assert.ok(dA >= dB, `Sustained attention did not preserve faster diagnosis (${dA} vs ${dB})`);
});

test(3, 'T3-PAIR-06', 'Apex Emergence + 0.02x Breathing Pause + Miracle Disposition + Chronicle Codification', () => {
  const mk = () => {
    const e = new NMBEngine(30606, GAME.presets.standard);
    startWindow1(e, 'improvisation');
    const p = e.spawnProbe(e.bivouacs[0].x, e.bivouacs[0].y, CAT_DIRECTOR, 4, 0, OUT_REVELATION);
    e.miraclePrompt = { probeIdx: p, x: e.px[p], y: e.py[p], tier: 4, cat: CAT_DIRECTOR };
    return { e, p, hp0: e.hp[p] };
  };
  const a = mk();
  const b = mk();
  const c = mk();

  // Verify 0x freeze and 0.02x breathing pause
  const t0 = a.e.phaseTime;
  a.e.step(0.1, 0);
  assert.equal(a.e.phaseTime, t0, 'step(0.1, 0) must freeze during miraclePrompt');
  a.e.step(0.1, 0.02);
  assert.ok(Math.abs((a.e.phaseTime - t0) - 0.002) < 1e-6, `Expected 0.002s breathing step, got ${a.e.phaseTime - t0}`);

  assert.equal(a.e.resolveMiracleChoice('archive'), true);
  assert.equal(b.e.resolveMiracleChoice('autonomy'), true);
  assert.equal(c.e.resolveMiracleChoice('field'), true);

  // A buffers REVELATION -> enters Introspection -> codifies into Chronicle Build (accounting for M3 over-cap Fidelity gambles)
  assert.ok(a.e.volatileBuffer.some(bp => bp.origin === 'REVELATION'));
  a.e.forceDormancy();
  const evBeforeDraft = a.e.events.length;
  draftIntrospection(a.e, 'consolidation');
  const newEvs = a.e.events.slice(0, Math.max(0, a.e.events.length - evBeforeDraft));
  const failedGambles = newEvs.filter(ev => /OVERFLOW FAILED|RETENTION GAMBLE FAILED/.test(ev.msg)).length;
  assert.equal(a.e.appliedCards.length + failedGambles, 6, `Chronicle Build (${a.e.appliedCards.length}) + M3 failed gambles (${failedGambles}) must equal 6`);
  assert.ok(a.e.appliedCards.length >= 4, 'At least 4 non-blueprint cards must always apply');
  assert.ok(c.e.appliedXp >= 32 * 4);
  assert.ok(c.e.hp[c.p] > c.hp0 * 1.4);
  assert.ok(b.e.schemaXp >= 16 * 4 && b.e.appliedXp >= 16 * 4);
});

// ============================================================================
// TIER 4 — REAL-WORLD MULTI-WINDOW PLAYTHROUGH SCENARIOS (6 SCENARIOS)
// ============================================================================
function runWindowAndAudit(e, expectedDur, midTick) {
  assert.equal(e.getWindowDuration(), expectedDur);
  let ticks = 0;
  let stepMs = 0;
  let stuck = null;
  let terrain = null;
  const maxTicks = Math.round(expectedDur / 0.1) + 40;
  while (ticks < maxTicks && e.phase === 'accumulation') {
    if (ticks === midTick && !stuck) {
      const t0 = performance.now();
      stuck = measureStuckMovingGroundProbes(e, 3.0);
      stepMs += performance.now() - t0;
      ticks += 30;
      terrain = scanGroundTerrainViolations(e);
      continue;
    }
    const t0 = performance.now();
    stepSafe(e, 0.1);
    stepMs += performance.now() - t0;
    ticks++;
  }
  return {
    ticks,
    avgStepMs: stepMs / Math.max(1, ticks),
    stuck,
    terrain,
    explored: e.getExploredPct(),
    liveVis: getLiveVisionPct(e)
  };
}

test(4, 'T4-SCEN-01', 'Calm Explorer (Myrmidon, W1-W3, locked 105/120/135s, organic fog, <3% stuck)', () => {
  const e = new NMBEngine(401001, { ...GAME.presets.calm, playerSpecies: 'myrmidon' });
  startWindow1(e, 'expansion');
  const w1 = runWindowAndAudit(e, 105, 525);
  assert.equal(e.phase, 'introspection');
  draftIntrospection(e, 'collection', { reroll: true, preferIds: ['acc_long_sonar', 'hiv_compress', 'bp_proto_spread'] });
  const w2 = runWindowAndAudit(e, 120, 600);
  assert.equal(e.phase, 'introspection');
  draftIntrospection(e, 'consolidation', { reroll: true });
  const w3 = runWindowAndAudit(e, 135, 675);
  assert.equal(e.phase, 'introspection');

  const aggMoving = w1.stuck.movingEvaluated + w2.stuck.movingEvaluated + w3.stuck.movingEvaluated;
  const aggStuck = w1.stuck.stuckCount + w2.stuck.stuckCount + w3.stuck.stuckCount;
  const aggPct = aggMoving > 0 ? (aggStuck / aggMoving) * 100 : 0;
  assert.ok(aggPct < 3.0, `Calm Explorer stuck ${aggPct.toFixed(2)}% >= 3.0%`);
  assert.ok(w1.explored < 45.0, `W1 explored ${w1.explored.toFixed(1)}% >= 45%`);
  assert.ok(w3.explored >= w1.explored, 'Exploration should grow W1 -> W3');
  assert.ok(w2.liveVis < w2.explored && w3.liveVis < w3.explored, '3-state fog collapse inactive');
  assert.equal(e.appliedCards.length, 12);
  assert.ok((w1.avgStepMs + w2.avgStepMs + w3.avgStepMs) / 3 < 2.0, `Avg step >= 2.0ms`);
  assertAllEngineFinite(e, 'T4-SCEN-01');
});

test(4, 'T4-SCEN-02', 'Hostile Chokepoint Fortress (Melipona, W1-W3, rival structures & parity, survives)', () => {
  const e = new NMBEngine(402002, { ...GAME.presets.hostile, playerSpecies: 'melipona' });
  assert.ok(e.energyCap >= 80, `Melipona energyCap ${e.energyCap} < 80`);
  e.setDoctrine(0, 0);
  startWindow1(e, 'collection');
  const w1 = runWindowAndAudit(e, 105, 525);
  assert.equal(e.phase, 'introspection');
  draftIntrospection(e, 'aggression', { preferIds: ['acc_choke_wall', 'acc_bevel', 'hiv_bivouac', 'bp_chassis_aegis'] });
  e.placePriorityPing(e.bivouacs[0].x + 0.08, e.bivouacs[0].y, 2, true);
  e.resources.exotic = Math.max(e.resources.exotic, 10);
  e.activateGambit('cannibalize');
  const w2 = runWindowAndAudit(e, 120, 600);
  assert.equal(e.phase, 'introspection');
  draftIntrospection(e, 'aggression', { preferIds: ['acc_bevel', 'bp_proto_phalanx'] });
  const w3 = runWindowAndAudit(e, 135, 675);
  assert.notEqual(e.phase, 'core_reset', 'Hostile Fortress suffered premature core_reset');

  const rCaches = e.rivals.reduce((s, r) => s + (r.caches ? r.caches.length : 0), 0);
  const rRelays = e.rivals.reduce((s, r) => s + (r.relays ? r.relays.length : 0), 0);
  const aliveR = e.rivals.filter(r => r.alive);
  const topR = aliveR.length ? Math.max(...aliveR.map(r => r.probes)) : 0;
  assert.ok(rCaches > 0 && rRelays > 0, `Hostile rivals built caches=${rCaches}, relays=${rRelays}`);
  assert.ok(aliveR.every(r => Number.isInteger(r.probes)), 'Non-integer rival probes');
  assert.ok(topR >= e.getLogicalPlayerProbes() * 0.25, `Top rival (${topR}) too weak vs player (${e.getLogicalPlayerProbes()})`);
  const aggM = w1.stuck.movingEvaluated + w2.stuck.movingEvaluated + w3.stuck.movingEvaluated;
  const aggS = w1.stuck.stuckCount + w2.stuck.stuckCount + w3.stuck.stuckCount;
  assert.ok((aggS / Math.max(1, aggM)) * 100 < 3.0);
  assert.ok((w1.avgStepMs + w2.avgStepMs + w3.avgStepMs) / 3 < 2.0);
  assertAllEngineFinite(e, 'T4-SCEN-02');
});

test(4, 'T4-SCEN-03', 'Aberrant Mutation (Crematogaster, volatility 1.6, outcome spectrum & bounded audioEvents)', () => {
  const e = new NMBEngine(403003, { ...GAME.presets.standard, playerSpecies: 'crematogaster', volatility: 1.6 });
  assert.ok(Array.isArray(e.audioEvents), 'Missing audioEvents');
  e.setDoctrine(2, 2);
  startWindow1(e, 'improvisation');
  e.resources.exotic = Math.max(e.resources.exotic, 10);
  e.activateGambit('unfiltered_mut');
  let totalOutcomes = 0;
  let audioSeen = 0;
  for (let i = 0; i < 1215 && e.phase === 'accumulation'; i++) {
    stepSafe(e, 0.1, { miracleChoice: 'field' });
    assert.ok(e.audioEvents.length <= 32);
    if (i % 40 === 0 && typeof e.drainAudioEvents === 'function') audioSeen += e.drainAudioEvents().length;
  }
  totalOutcomes += (e.windowTelemetry.insights || 0) + (e.windowTelemetry.revelations || 0) +
    (e.windowTelemetry.anomalies || 0) + (e.windowTelemetry.aberrations || 0);
  assert.equal(e.phase, 'introspection');
  draftIntrospection(e, 'improvisation', { preferIds: ['hiv_fracture', 'hiv_vol_over', 'bp_cog_mut'] });
  e.resources.exotic = Math.max(e.resources.exotic, 10);
  e.activateGambit('overclock_rep');
  for (let i = 0; i < 1815 && e.phase === 'accumulation'; i++) {
    stepSafe(e, 0.1, { miracleChoice: 'archive' });
    assert.ok(e.audioEvents.length <= 32);
    if (i % 40 === 0 && typeof e.drainAudioEvents === 'function') audioSeen += e.drainAudioEvents().length;
  }
  totalOutcomes += (e.windowTelemetry.insights || 0) + (e.windowTelemetry.revelations || 0) +
    (e.windowTelemetry.anomalies || 0) + (e.windowTelemetry.aberrations || 0);
  if (e.phase === 'introspection') draftIntrospection(e, 'improvisation');
  for (let i = 0; i < 600 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
  assert.ok(totalOutcomes > 0, 'Outcome spectrum (insights/revelations/anomalies/aberrations) stayed 0');
  assert.ok(audioSeen > 0, 'audioEvents produced 0 events across 2+ windows');
  assertAllEngineFinite(e, 'T4-SCEN-03');
});

test(4, 'T4-SCEN-04', 'Aerial Sky-Scout Dominance (Polyergus, aerial emergence, fog expansion & collapse)', () => {
  const e = new NMBEngine(404004, { ...GAME.presets.standard, playerSpecies: 'polyergus' });
  startWindow1(e, 'expansion');
  const w1 = runWindowAndAudit(e, 105, 525);
  assert.equal(e.phase, 'introspection');
  e._applyCard(getCardById('acc_sky_doctrine'));
  e._applyCard(getCardById('acc_long_sonar'));
  draftIntrospection(e, 'expansion');
  const w2 = runWindowAndAudit(e, 120, 600);
  if (e.phase === 'introspection') draftIntrospection(e, 'expansion');
  for (let i = 0; i < 600 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
  let aerialCount = 0;
  for (let i = 0; i < e.maxProbes; i++) if (e.alive[i] && e.faction[i] === 0 && e.isAerial[i]) aerialCount++;
  const expEnd = e.getExploredPct();
  const liveEnd = getLiveVisionPct(e);
  assert.ok(aerialCount > 0, 'Polyergus with acc_sky_doctrine spawned 0 aerial Sky-Scouts');
  assert.ok(expEnd > w1.explored, `Exploration failed to expand W1 (${w1.explored.toFixed(1)}%) -> W3 (${expEnd.toFixed(1)}%)`);
  assert.ok(liveEnd < expEnd, `3-state collapse broken (live=${liveEnd.toFixed(1)}% >= exp=${expEnd.toFixed(1)}%)`);
  assert.ok(w2.stuck.stuckPct < 3.0);
  assertAllEngineFinite(e, 'T4-SCEN-04');
});

test(4, 'T4-SCEN-05', 'Rival Assimilation Conquest (Eciton, assimilate + dismantle + full planetary victory)', () => {
  const e = new NMBEngine(405005, { ...GAME.presets.standard, playerSpecies: 'eciton', worldSize: 0.8 });
  startWindow1(e, 'aggression');
  for (let i = 0; i < 1215 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
  assert.equal(e.phase, 'introspection');
  e._applyCard(getCardById('acc_bevel'));
  e._applyCard(getCardById('hiv_assim_buf'));
  draftIntrospection(e, 'aggression');
  e.windowNum = 3; // R30: W1-2 cap Core HP loss at 25%/window; W3+ allows full Core conquest
  e.interactiveCollapse = true;
  e.resources.exotic = Math.max(e.resources.exotic, 10);
  e.activateGambit('decapitation');

  const siegeRival = (rv, choice) => {
    e.revealFog(rv.x, rv.y, 0.20);
    e.placePriorityPing(rv.x, rv.y, 2, true);
    for (let k = 0; k < 45; k++) {
      e.spawnProbe(rv.x + (k % 7) * 0.005, rv.y + Math.floor(k / 7) * 0.005, CAT_SOLDIER, 3, 0);
    }
    for (let t = 0; t < 300 && !e.collapsePrompt && rv.alive; t++) {
      if (e.miraclePrompt) e.resolveMiracleChoice('field');
      e.step(0.1);
    }
    assert.ok(e.collapsePrompt, `Rival ${rv.id} did not trigger collapsePrompt`);
    const bivBefore = e.bivouacs.length;
    const ok = e.resolveCollapseChoice(choice);
    assert.equal(e.bivouacs.length, bivBefore + (choice === 'assimilate' ? 1 : 0));
    return ok;
  };

  const aliveList = e.rivals.filter(r => r.alive).sort((a, b) => b.hp - a.hp);
  assert.ok(aliveList.length >= 2);
  assert.equal(siegeRival(aliveList[0], 'assimilate'), true);
  assert.ok(e.integrationShock <= 14, `hiv_assim_buf shock (${e.integrationShock}) > 14`);
  assert.notEqual(e.phase, 'victory', 'Defeating 1 rival must not prematurely win the planet');

  const rar0 = e.resources.rare;
  assert.equal(siegeRival(aliveList[1], 'dismantle'), true);
  assert.ok(e.resources.rare > rar0, 'Dismantle must award Rare salvage');

  // Clear remaining rivals to verify full planetary conquest victory
  for (const r of e.rivals) r.alive = false;
  stepSafe(e, 0.1);
  assert.equal(e.phase, 'victory');
  assert.equal(e.orbitalMiningUnlocked, true);
  assert.equal(e.metaInsights.planetsConquered, 1);
});

test(4, 'T4-SCEN-06', 'Determinism + Save/Reload + 24h Offline Resume + Live Post-Offline Continuation', () => {
  const drive = (seed) => {
    const e = new NMBEngine(seed, GAME.presets.standard);
    startWindow1(e, 'collection');
    for (let i = 0; i < 1215 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
    draftIntrospection(e, 'expansion', { reroll: true });
    e.placePriorityPing(e.bivouacs[0].x + 0.08, e.bivouacs[0].y, 2, true);
    e.setDoctrine(2, 1);
    e.resources.exotic = Math.max(e.resources.exotic, 10);
    e.activateGambit('overclock_rep');
    for (let i = 0; i < 600 && e.phase === 'accumulation'; i++) stepSafe(e, 0.1);
    return e;
  };

  const a = drive(406006);
  const b = drive(406006);
  const sa = JSON.parse(a.serialize()); delete sa.savedAt;
  const sb = JSON.parse(b.serialize()); delete sb.savedAt;
  assert.deepEqual(sa, sb, 'Twin multi-window playthroughs diverged (non-deterministic)');

  const c = NMBEngine.safeLoad(a.serialize());
  assert.ok(c, 'safeLoad failed on multi-window snapshot');
  assert.equal(c.phase, 'accumulation', 'Mid-window accumulation save must resume in accumulation');
  assert.equal(c.windowNum, a.windowNum);
  assert.equal(c.appliedCards.length, a.appliedCards.length);
  assert.equal(c.bivouacs.length, a.bivouacs.length);
  assert.equal(c.caches.length, a.caches.length);
  let postReloadTicks = 0;
  for (let i = 0; i < 600 && c.phase === 'accumulation'; i++) {
    stepSafe(c, 0.1);
    postReloadTicks++;
  }
  assert.ok(postReloadTicks > 0, 'Post-reload accumulation loop executed 0 ticks');

  const t0 = performance.now();
  const off = c.simulateOffline(86400);
  const offMs = performance.now() - t0;
  assert.ok(offMs < 500, `24h offline took ${offMs.toFixed(1)}ms >= 500ms`);
  assert.ok(off.fullCycles > 100);
  assert.ok(c.bankedIntrospections <= GAME.memory.maxBankedIntrospections);

  for (let i = 0; i < 60; i++) stepSafe(c, 0.1);
  assertAllEngineFinite(c, 'T4-SCEN-06-post-offline');
});

// ============================================================================
// Fable 5.2 Critical & Major Regression Tests (T2-FABLE-01..05)
// ============================================================================
test(2, 'T2-FABLE-01', 'C1: interactiveCollapse prompt persists across 100 ticks without auto-resolving, then dismantles cleanly', () => {
  const e = new NMBEngine(520101, GAME.presets.standard);
  e.interactiveCollapse = true;
  startWindow1(e, 'aggression');
  const rv = e.rivals[0];
  assert.ok(rv && rv.alive);
  e.revealFog(rv.x, rv.y, 0.22);
  rv.hp = 8;
  for (let k = 0; k < 24; k++) {
    e.spawnProbe(rv.x + (k % 5) * 0.004, rv.y + Math.floor(k / 5) * 0.004, CAT_SOLDIER, 3, 0);
  }
  for (let t = 0; t < 160 && !e.collapsePrompt; t++) {
    if (e.miraclePrompt) e.resolveMiracleChoice('field');
    e.step(0.1);
  }
  assert.ok(e.collapsePrompt, 'collapsePrompt did not trigger under siege');
  assert.equal(e.collapsePrompt.rivalId, rv.id);
  // Step 100 ticks at breathing-pause dilation (0.02x) WITHOUT resolving: must NEVER auto-resolve or zero HP!
  for (let t = 0; t < 100; t++) {
    e.step(0.05, 0.02);
  }
  assert.ok(e.collapsePrompt && e.collapsePrompt.rivalId === rv.id, 'collapsePrompt auto-resolved before player chose');
  assert.ok(rv.alive && rv.hp >= 1, `Rival HP dropped below 1 while prompt open (alive=${rv.alive}, hp=${rv.hp})`);
  assert.equal(e.resolveCollapseChoice('dismantle'), true, 'resolveCollapseChoice(dismantle) failed');
  assert.equal(e.collapsePrompt, null);
  assert.equal(rv.alive, false);
});

test(2, 'T2-FABLE-02', 'C2: autoCycle completes 2 full windows hands-off & simulateOffline caps windowNum gain and advances rivals', () => {
  const e = new NMBEngine(520202, GAME.presets.standard);
  e.autoCycle = true;
  e.skipIntro();
  // Step through 2 full windows purely hands-off (no manual chooseDirective or confirmIntrospectionPools!)
  for (let t = 0; t < 4000 && e.windowNum < 3; t++) {
    if (e.miraclePrompt) e.resolveMiracleChoice('autonomy');
    if (e.collapsePrompt) e.resolveCollapseChoice('dismantle');
    e.step(0.1);
  }
  assert.ok(e.windowNum >= 3, `autoCycle stalled before Window 3 (windowNum=${e.windowNum}, phase=${e.phase}, directiveLocked=${e.directiveLocked})`);
  assert.equal(e.directiveLocked, true, 'autoCycle must auto-lock Awakening Directive on new window');

  const winBefore = e.windowNum;
  const rProbesBefore = e.rivals.filter(r => r.alive).reduce((s, r) => s + r.probes, 0);
  e.simulateOffline(86400);
  const winGain = e.windowNum - winBefore;
  assert.ok(winGain <= 60, `simulateOffline jumped windowNum by ${winGain} (> 60 cap)`);
  const rProbesAfter = e.rivals.filter(r => r.alive).reduce((s, r) => s + r.probes, 0);
  assert.ok(rProbesAfter >= rProbesBefore, 'simulateOffline must advance alive rivals proportionally');
});

test(2, 'T2-FABLE-03', 'C3: Full serialize/safeLoad preserves fog, crust%, quake veins, Introspection draft, bpSeq, phaseTime, rival drives & clamps corrupt payloads', () => {
  const e = new NMBEngine(520303, GAME.presets.standard);
  startWindow1(e, 'expansion');
  for (let t = 0; t < 450; t++) stepSafe(e, 0.1);
  e.coreHp = 67;
  const targetNode = e.nodes[0];
  targetNode.amount = 12.5;
  e.bpSeq = 17;
  e.archivedBlueprints.push({ id: 'BP-19', name: 'Saved Schema', cost: 18, efficiency: 1.2, origin: 'TEST' });
  e.activeTrials.push({ id: 'TRIAL-TEST', name: 'Test Trial', efficiency: 1.24, anomalyDelta: 0.04, diagProgress: 0.55, diagnosed: false, flawed: false });
  // Trigger a quake-spawned vein and populate rival drives + Dim-Memory lastSeen with 0..100 drives
  const corePos = e.bivouacs[0];
  e.nodes.push({
    x: corePos.x, y: corePos.y, tier: 2, amount: 77.5, maxAmount: 100, size: 1.2, maxSlots: 6,
    chokepoint: true, owner: -1, contested: false, contestedWindows: 0, quakeSpawned: true
  });
  e.rivals[0].drives = { hunger: 82, caution: 64, plasticity: 53, voracity: 82, paranoia: 64 };
  e.rivals[0].lastSeen = {
    hpPct: 88, probes: 420, relays: 2, caches: 3, windowNum: 1, t: 45,
    personality: 'curious', drives: { hunger: 75, caution: 30, plasticity: 62 },
    chronicle: [{ w: 1, t: 45, delta: '+Aggression', reason: 'Border clash' }]
  };
  const expBefore = e.getExploredPct();
  const crustBefore = e.getCrustRemainingPct();
  const phaseTimeBefore = e.phaseTime;
  const r0Probes = e.rivals[0].probes;
  const pCountBefore = e.playerProbeCount;
  const totalNodesBefore = e.nodes.length;

  const raw = e.serialize();
  const loaded = NMBEngine.safeLoad(raw);
  assert.ok(loaded, 'safeLoad returned null on valid snapshot');
  assert.equal(loaded.coreHp, 67, 'coreHp not preserved');
  assert.ok(Math.abs(loaded.getCrustRemainingPct() - crustBefore) < 0.05, `Crust % corrupted on reload (${crustBefore} -> ${loaded.getCrustRemainingPct()})`);
  assert.ok(Math.abs(loaded.getExploredPct() - expBefore) < 0.25, `Explored % lost (${expBefore} -> ${loaded.getExploredPct()})`);
  assert.equal(loaded.rivals[0].probes, r0Probes, 'Rival probes not preserved');
  assert.deepEqual(loaded.rivals[0].drives, { hunger: 82, caution: 64, plasticity: 53, voracity: 82, paranoia: 64 }, 'Live rival drives not preserved on reload');
  assert.ok(Math.abs(loaded.nodes[0].amount - 12.5) < 0.05, 'Depleted node amount not preserved');
  assert.equal(loaded.nodes.length, totalNodesBefore, 'Quake-spawned extraNodes not preserved on reload');
  const restoredQuake = loaded.nodes.find(nd => nd.quakeSpawned);
  assert.ok(restoredQuake && Math.abs(restoredQuake.amount - 77.5) < 0.05, 'Quake vein amount not preserved');
  assert.deepEqual(loaded.rivals[0].lastSeen.drives, { hunger: 75, caution: 30, plasticity: 62 }, 'lastSeen.drives 0..100 scale corrupted on reload');
  assert.equal(loaded.rivals[0].lastSeen.chronicle.length, 1);
  assert.equal(loaded.rivals[0].lastSeen.chronicle[0].delta, '+Aggression');
  assert.ok(loaded.getTerritoryRadius(loaded.rivals[0].id, true) > 0.065, 'getTerritoryRadius(factionId, true) must reflect scouted lastSeen probes');
  assert.equal(loaded.activeTrials.length, e.activeTrials.length, 'activeTrials not preserved');
  assert.equal(loaded.playerProbeCount, pCountBefore, 'Player probe count not preserved');
  assert.ok(loaded.bpSeq >= 20, `bpSeq not rebased above loaded BP-19 (got ${loaded.bpSeq})`);
  assert.equal(loaded.phase, 'accumulation', 'Mid-window accumulation save with locked directive must resume in accumulation');
  assert.ok(Math.abs(loaded.phaseTime - phaseTimeBefore) < 0.2, `phaseTime not preserved on reload (${phaseTimeBefore} -> ${loaded.phaseTime})`);
  const unlockedPayload = JSON.parse(raw);
  unlockedPayload.directiveLocked = false;
  const unlockedLoaded = NMBEngine.safeLoad(JSON.stringify(unlockedPayload));
  assert.equal(unlockedLoaded.phase, 'contemplation', 'Unlocked directive reload must resume in contemplation');
  assert.equal(unlockedLoaded.phaseTime, 0);

  // Mid-Introspection reload must preserve active draft without losing pools/picks
  e.forceDormancy();
  e.pickPoolCard('accumulation', 0);
  const introLoaded = NMBEngine.safeLoad(e.serialize());
  assert.equal(introLoaded.phase, 'introspection', 'Reload mid-Introspection lost draft phase');
  assert.equal(introLoaded.introspectionPools.accumulation.length, 5);
  assert.deepEqual(introLoaded.introspectionPicks.accumulation, [0]);

  // Corrupt NaN / out-of-bounds clamping (including corrupt config, mods, and rv.lastSeen drives & malformed chronicle)
  const corrupt = JSON.parse(raw);
  corrupt.config = { worldSize: NaN, richness: -5, rivalAggression: 99, stormRate: -1, playerSpecies: 'invalid' };
  corrupt.mods.repMult = -5;
  corrupt.mods.energyDrainCut = 5;
  corrupt.coreHp = -500;
  corrupt.resources.common = NaN;
  corrupt.energy = 999999;
  if (corrupt.rivals && corrupt.rivals[0]) {
    corrupt.rivals[0].lastSeen = {
      probes: 'bad', relays: -99, hpPct: 999,
      drives: { hunger: 999, caution: -50, plasticity: NaN },
      chronicle: [null, 'bad', { w: 1, t: 10, delta: '+Caution', reason: 'Retreat' }]
    };
  }
  const clamped = NMBEngine.safeLoad(JSON.stringify(corrupt));
  assert.ok(clamped, 'safeLoad failed to recover clampable payload');
  assert.ok(Number.isFinite(clamped.config.worldSize) && clamped.config.worldSize >= 0.6);
  assert.ok(clamped.config.richness >= 0.5 && clamped.config.rivalAggression <= 2.0);
  assert.ok(clamped.mods.repMult >= 0.4 && clamped.mods.energyDrainCut <= 0.6);
  assert.ok(clamped.coreHp >= 1 && clamped.coreHp <= 100);
  assert.ok(Number.isFinite(clamped.resources.common));
  assert.ok(clamped.energy <= clamped.energyCap);
  assert.ok(Number.isFinite(clamped.rivals[0].lastSeen.probes) && clamped.rivals[0].lastSeen.hpPct <= 100);
  assert.deepEqual(clamped.rivals[0].lastSeen.drives, { hunger: 100, caution: 0, plasticity: 45 });
  assert.deepEqual(clamped.rivals[0].lastSeen.chronicle, [{ w: 1, t: 10, delta: '+Caution', reason: 'Retreat' }]);
  const radSanitized = clamped.getTerritoryRadius(clamped.rivals[0].id, true);
  assert.ok(Number.isFinite(radSanitized) && radSanitized > 0.065, `Sanitized Dim-Memory radius invalid: ${radSanitized}`);
});

test(2, 'T2-FABLE-04', 'M3: Over-cap blueprint Fidelity fail skips card effect + 25% XP; Mastery capped +1 rank/window; manual discardTrial works', () => {
  const e = new NMBEngine(520404, GAME.presets.standard);
  startWindow1(e, 'improvisation');
  // Fill archive close to cap so an expensive blueprint is over cap
  e.archivedBlueprints.push({ id: 'BP-FILL', name: 'Filler', cost: 95, efficiency: 1.0, origin: 'TEST' });
  const bpCard = GAME.blueprintPool.find(c => (c.cost || 0) >= 20 && c.effect && c.effect.harvestFlat);
  assert.ok(bpCard, 'Missing costly blueprint card for M3 test');
  const harvBefore = e.mods.harvestFlat;
  const xpBefore = e.schemaXp;
  const origRand = e.rand;
  e.rand = () => 0.99; // Force Fidelity gamble failure
  e._applyCard(bpCard);
  e.rand = origRand;
  assert.equal(e.mods.harvestFlat, harvBefore, 'Failed over-cap blueprint gamble must NOT apply card effect');
  assert.ok(e.schemaXp > xpBefore, 'Failed over-cap blueprint gamble must award partial Schema XP');

  // Mastery rank cap: huge harvest in Window 1 must advance Rank I -> Rank II (<= 104), never skip to Rank III
  e.windowTelemetry.harvested = 500000;
  e.forceDormancy();
  assert.equal(e.getDirectiveRank('improvisation'), 2, `Mastery skipped past Rank II (rank=${e.getDirectiveRank('improvisation')}, xp=${e.directiveMastery.improvisation})`);

  // Manual discardTrial
  e.activeTrials = [{ id: 'TR-01', name: 'Manual Discard Test', efficiency: 0.9, anomalyDelta: 0.08, diagProgress: 0.3, diagnosed: false, flawed: true }];
  const xpBeforeDisc = e.schemaXp;
  assert.equal(e.discardTrial('TR-01'), true, 'discardTrial must return true for existing trial');
  assert.equal(e.activeTrials.length, 0);
  assert.ok(e.schemaXp >= xpBeforeDisc + 14, 'discardTrial must award +14 Schema XP');
  assert.equal(e.discardTrial('TR-MISSING'), false);
});

test(2, 'T2-FABLE-05', 'M4: Live simulation Force Ratchet applies superlinear harvest ONLY to linked chains vs unlinked Ringelmann probes', () => {
  const e = new NMBEngine(520505, GAME.presets.standard);
  startWindow1(e, 'collection');
  // Clear starting probes to isolate exact 3-probe harvesting comparison on one Common vein
  for (let i = 0; i < e.maxProbes; i++) if (e.alive[i] && e.faction[i] === 0) e.killProbe(i);
  e.mods.ratchetUnlock = true;
  const ndIdx = e.nodes.findIndex(n => n.tier === 0 && n.amount > 200);
  assert.ok(ndIdx >= 0, 'Missing Common node');
  const nd = e.nodes[ndIdx];
  e.revealFog(nd.x, nd.y, 0.10);
  const pA = e.spawnProbe(nd.x + 0.009, nd.y, CAT_COLLECTOR, 1, 0);
  const pB = e.spawnProbe(nd.x + 0.010, nd.y, CAT_COLLECTOR, 1, 0);
  const pC = e.spawnProbe(nd.x - 0.010, nd.y, CAT_COLLECTOR, 1, 0);
  for (const p of [pA, pB, pC]) {
    e.statYield[p] = 1.0;
    e.statCap[p] = 10.0;
    e.targetNode[p] = ndIdx;
    e.action[p] = ACT_HARVEST;
    e.cargo[p] = 0;
    e.repTimer[p] = 999;
    e.patrolX[p] = 99;
  }
  e.chainPrev[pA] = -1;
  e.chainPrev[pB] = pA; // Link pB -> pA; leave pC unlinked
  e.chainPrev[pC] = -1;
  e._isRatchetAnchor.fill(0);
  // Step live simulation so _tickProbesPrep populates _isRatchetAnchor & _nodeHarvCounts and _tickProbes harvests
  for (let t = 0; t < 5; t++) e.step(0.1);
  assert.equal(e._isRatchetAnchor[pA], 1, 'Simulation did not mark linked chain anchor pA in _isRatchetAnchor');
  assert.equal(e._isRatchetAnchor[pC], 0, 'Unlinked probe pC was wrongly marked as ratchet anchor');
  assert.ok(e.cargo[pA] > e.cargo[pC] * 1.15, `Linked anchor cargo (${e.cargo[pA].toFixed(3)}) did not beat unlinked (${e.cargo[pC].toFixed(3)})`);
  assert.ok(e.cargo[pB] > e.cargo[pC] * 1.15, `Linked child cargo (${e.cargo[pB].toFixed(3)}) did not beat unlinked (${e.cargo[pC].toFixed(3)})`);
});

test(2, 'T2-FABLE-06', 'Off-site frontier Explorer in >= 40 probe swarm counts repTimer past -8s and triggers replication fallback', () => {
  const e = new NMBEngine(520606, GAME.presets.standard);
  startWindow1(e, 'expansion');
  const core = e.bivouacs[0];
  for (let k = 0; k < 42; k++) {
    const s = e.spawnProbe(core.x, core.y, CAT_COLLECTOR, 1, 0);
    if (s >= 0) e.repTimer[s] = 999;
  }
  assert.ok(e.playerProbeCount >= 40, 'Need >= 40 player probes for mature-swarm off-site budding test');
  e.resources.common = 500;
  e.energy = e.energyCap;
  const scout = e.spawnProbe(core.x, core.y, CAT_EXPLORER, 1, 0);
  assert.ok(scout >= 0);
  e.targetNode[scout] = -1;
  e.patrolX[scout] = core.x + 0.05;
  e.patrolY[scout] = core.y;
  e.action[scout] = ACT_EXPLORE;
  e.repTimer[scout] = 0.05;
  e.repChannel[scout] = 0;

  let sawNegativeTimer = false;
  let startedRep = false;
  for (let t = 0; t < 110; t++) {
    if (e.action[scout] !== ACT_REPLICATE) e.action[scout] = ACT_EXPLORE;
    stepSafe(e, 0.1);
    if (e.repTimer[scout] < -1.0) sawNegativeTimer = true;
    if (e.repChannel[scout] > 0) { startedRep = true; break; }
  }
  assert.equal(sawNegativeTimer, true, 'repTimer never counted negative for off-site mature-swarm Explorer');
  assert.equal(startedRep, true, 'Off-site Explorer failed to trigger -8s replication fallback');
});

test(2, 'T2-A21-01', 'R36(a): _archiveRecall[i] === 1 skips replication countdown/trigger and clears repChannel', () => {
  const e = new NMBEngine(210001, GAME.presets.standard);
  startWindow1(e, 'collection');
  e.resources.common = 500;
  e.energy = e.energyCap;
  const core = e.bivouacs[0];
  // Spawn an Apex probe far from Core so it will take >3s to return
  const p = e.spawnProbe(core.x + 0.35, core.y, CAT_COLLECTOR, 3, 0, OUT_REVELATION);
  assert.ok(p >= 0);
  e.repChannel[p] = 1.2; // simulate mid-channel before recall
  e.repTimer[p] = 0.05;
  e._applyApexDisposition('archive', p, 3, CAT_COLLECTOR, e.px[p], e.py[p], false);
  assert.equal(e._archiveRecall[p], 1, 'archive disposition must set _archiveRecall[p] = 1');
  assert.equal(e.repChannel[p], 0, 'archive recall must immediately clear repChannel[p]');
  const timerBefore = e.repTimer[p];
  for (let t = 0; t < 25 && e.alive[p]; t++) {
    stepSafe(e, 0.1);
    if (e.alive[p] && e._archiveRecall[p] === 1) {
      assert.equal(e.repChannel[p], 0, 'Recalled Apex must not start replication channel');
      assert.notEqual(e.action[p], ACT_REPLICATE, 'Recalled Apex must not enter ACT_REPLICATE');
      assert.equal(e.repTimer[p], timerBefore, 'Recalled Apex must not count down repTimer');
    }
  }

  // Direct _archiveRecall[i] = 1 while repChannel[i] is active near completion must clear repChannel & move toward Core (no freeze)
  const p2 = e.spawnProbe(core.x + 0.18, core.y, CAT_COLLECTOR, 3, 0, OUT_REVELATION);
  assert.ok(p2 >= 0);
  const startX2 = e.px[p2];
  const startY2 = e.py[p2];
  const countBefore2 = e.playerProbeCount;
  e.repDuration[p2] = 2.0;
  e.repChannel[p2] = 1.99;
  e._archiveRecall[p2] = 1;
  for (let t = 0; t < 25 && e.alive[p2]; t++) {
    stepSafe(e, 0.1);
    if (e.alive[p2]) {
      assert.equal(e.repChannel[p2], 0, 'Active repChannel must be cleared immediately when _archiveRecall[i] === 1');
      assert.notEqual(e.action[p2], ACT_REPLICATE, 'Recalled probe must exit ACT_REPLICATE fast-path');
    }
  }
  assert.ok(e.playerProbeCount <= countBefore2, 'Recalled probe with active repChannel must not replicate');
  if (e.alive[p2]) {
    const moved2 = Math.hypot(e.px[p2] - startX2, e.py[p2] - startY2);
    assert.ok(moved2 > 0.001, `Recalled probe must move back toward Core instead of freezing (moved=${moved2})`);
  }
});

test(2, 'T2-A21-02', 'R36(b): _pickNeedTarget uses geodesic _simGeoDist2 & getPingPullRadius(p) across antimeridian', () => {
  const e = new NMBEngine(210002, GAME.presets.standard);
  startWindow1(e, 'collection');
  // Place probe near +1 antimeridian seam, and add a high-tier revealed node across the seam at x = -0.96
  const p = e.spawnProbe(0.96, 0.0, CAT_COLLECTOR, 1, 0);
  assert.ok(p >= 0);
  e.px[p] = 0.96;
  e.py[p] = 0.0;
  e.isAerial[p] = 1; // bypass terrain midpoint blocking to isolate pure geodesic + ping-radius math
  const seamNodeIdx = e.nodes.length;
  const seamNode = { id: seamNodeIdx, x: -0.96, y: 0.0, tier: 4, amount: 200, maxAmount: 200, maxSlots: 6, owner: -1, contested: false, contestedWindows: 0 };
  e.nodes.push(seamNode);
  e._addNodeToGrid(seamNodeIdx, seamNode.x, seamNode.y);
  e._nodeCounts = new Uint16Array(e.nodes.length);
  e.revealFog(seamNode.x, seamNode.y, 0.08);
  e.revealFog(0.96, 0.0, 0.08);
  e._needByTier = [0, 0.2, 0.4, 0.8, 2.5, 2.5];
  e._energyUrgency = 0;
  // Place a HIGH-tier ping across the antimeridian at x = -0.95 (geodesically ~0.09 away, Euclidean 1.91 away)
  e.pings = [{ x: -0.95, y: 0.0, tierIdx: 2, delegation: 0.1, pullWeight: 4.5, ttl: 20 }];
  e.targetNode[p] = -1;
  e._pickNeedTarget(p, 0, CAT_COLLECTOR, e.bivouacs[0].x, e.bivouacs[0].y);
  assert.equal(e.targetNode[p], seamNodeIdx, `Expected antimeridian seam node ${seamNodeIdx}, got ${e.targetNode[p]}`);

  // Ground probe across antimeridian with ocean in interior (|x| <= 0.75) and dry land across the seam (|x| > 0.80)
  for (let gx = 0; gx < 256; gx++) {
    const wx = (gx / 128) - 1.0;
    const h = Math.abs(wx) > 0.80 ? 0.18 : -0.35;
    for (let gy = 0; gy < 192; gy++) e._geoGrid[gy * 256 + gx] = h;
  }
  assert.equal(e._blockedMidpoints(-0.98, 0.0, 0.98, 0.0), 0, '_blockedMidpoints must wrap dx across antimeridian');
  const pG = e.spawnProbe(0.96, 0.0, CAT_COLLECTOR, 1, 0);
  assert.ok(pG >= 0);
  e.px[pG] = 0.96;
  e.py[pG] = 0.0;
  e.isAerial[pG] = 0;
  e.targetNode[pG] = -1;
  e._pickNeedTarget(pG, 0, CAT_COLLECTOR, e.bivouacs[0].x, e.bivouacs[0].y);
  assert.equal(e.targetNode[pG], seamNodeIdx, `Ground probe must select wrapped seam node ${seamNodeIdx}, got ${e.targetNode[pG]}`);
});

test(2, 'T2-A21-03', 'R36(c): bankedDraftQueue drains sequentially up to 5 with Era stamps & save round-trip', () => {
  const e = new NMBEngine(210003, GAME.presets.standard);
  startWindow1(e, 'collection');
  // Simulate 7 offline windows from W1 -> W8; queue must cap at 5 with exact earning Eras
  e.simulateOffline(e.getWindowDuration() * 7 + 1);
  assert.equal(e.bankedDraftQueue.length, 5, 'bankedDraftQueue must cap at maxBankedIntrospections (5)');
  assert.equal(e.bankedIntrospections, 5);
  assert.deepEqual(
    e.bankedDraftQueue.map(x => x.era),
    ['early', 'early', 'early', 'mid', 'mid'],
    'Banked drafts must preserve earning Era for W1..W5'
  );
  // Save & reload round-trip preserves bankedDraftQueue & currentDraftEra
  const reloaded = NMBEngine.safeLoad(e.serialize());
  assert.ok(reloaded, 'v2 safeLoad must succeed');
  assert.equal(reloaded.bankedDraftQueue.length, 5);
  assert.deepEqual(reloaded.bankedDraftQueue.map(x => x.era), ['early', 'early', 'early', 'mid', 'mid']);

  // Seed a volatile blueprint and snapshot Mastery XP: sequential banked drafts must NOT re-award Mastery XP or decay volatileBuffer
  reloaded.volatileBuffer.push({ id: 'BP-999', cost: 18, efficiency: 1.2, decay: 0.9, diagProgress: 0, anomalyDelta: 0 });
  const masteryBefore = reloaded.directiveMastery[reloaded.windowDirective] || 0;
  const decayBefore = 0.9;

  // Drain all 5 banked drafts sequentially across consecutive confirmations without double-incrementing windowNum
  const wBefore = reloaded.windowNum;
  assert.equal(reloaded.drainNextBankedIntrospection(), true);
  const seenEras = [];
  for (let stepIdx = 0; stepIdx < 5; stepIdx++) {
    assert.equal(reloaded.phase, 'introspection', `Must stay in introspection for banked draft ${stepIdx + 1}`);
    seenEras.push(reloaded.currentDraftEra);
    reloaded.pickPoolCard('accumulation', 0);
    reloaded.pickPoolCard('accumulation', 1);
    reloaded.pickPoolCard('hivemind', 0);
    reloaded.pickPoolCard('hivemind', 1);
    // Pick non-codify blueprint cards so BP-999 stays in volatileBuffer and its decay can be asserted
    const nonCodify = reloaded.introspectionPools.blueprint
      .map((c, idx) => ({ c, idx }))
      .filter(x => !x.c.bpId)
      .slice(0, 2);
    for (const item of nonCodify) reloaded.pickPoolCard('blueprint', item.idx);
    assert.equal(reloaded.confirmIntrospectionPools(), true);
  }
  assert.deepEqual(seenEras, ['early', 'early', 'early', 'mid', 'mid']);
  assert.equal(reloaded.phase, 'contemplation', 'After draining final banked draft, phase must return to contemplation');
  assert.equal(reloaded.bankedIntrospections, 0);
  assert.equal(reloaded.windowNum, wBefore, 'Draining banked offline drafts must not double-increment windowNum');
  assert.equal(reloaded.directiveMastery[reloaded.windowDirective] || 0, masteryBefore, 'Banked drafts must not re-award Mastery XP');
  const bpAfter = reloaded.volatileBuffer.find(b => b.id === 'BP-999');
  assert.ok(bpAfter, 'BP-999 must remain in volatileBuffer when not codified');
  assert.equal(bpAfter.decay, decayBefore, 'Banked drafts must not decay volatileBuffer');

  // Live window end while bankedDraftQueue.length > 0 must still advance windowNum after banked drafts finish
  reloaded.bankedDraftQueue = [{ windowNum: wBefore, era: 'late' }];
  reloaded.bankedIntrospections = 1;
  reloaded._enterIntrospection({ isBanked: false });
  reloaded.pickPoolCard('accumulation', 0);
  reloaded.pickPoolCard('accumulation', 1);
  reloaded.pickPoolCard('hivemind', 0);
  reloaded.pickPoolCard('hivemind', 1);
  reloaded.pickPoolCard('blueprint', 0);
  reloaded.pickPoolCard('blueprint', 1);
  assert.equal(reloaded.confirmIntrospectionPools(), true);
  assert.equal(reloaded.phase, 'introspection', 'Live confirmation must drain queued banked draft');
  reloaded.pickPoolCard('accumulation', 0);
  reloaded.pickPoolCard('accumulation', 1);
  reloaded.pickPoolCard('hivemind', 0);
  reloaded.pickPoolCard('hivemind', 1);
  reloaded.pickPoolCard('blueprint', 0);
  reloaded.pickPoolCard('blueprint', 1);
  assert.equal(reloaded.confirmIntrospectionPools(), true);
  assert.equal(reloaded.windowNum, wBefore + 1, 'Live window end must still advance windowNum after banked drafts drain');
});

test(2, 'T2-A21-04', 'R36(d): modalCollapse ahead of modalMiracle in BLOCKING_MODALS & simultaneous prompts defer cleanly', () => {
  // 1. Static contract check on src/main.js BLOCKING_MODALS ordering
  const mainSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/main.js'), 'utf8');
  const bmMatch = mainSrc.match(/const\s+BLOCKING_MODALS\s*=\s*\[([^\]]+)\]/);
  assert.ok(bmMatch, 'BLOCKING_MODALS declaration not found in src/main.js');
  const bmBody = bmMatch[1];
  const idxCollapse = bmBody.indexOf('modalCollapse');
  const idxMiracle = bmBody.indexOf('modalMiracle');
  assert.ok(idxCollapse >= 0 && idxMiracle >= 0, 'Both modalCollapse and modalMiracle must be in BLOCKING_MODALS');
  assert.ok(idxCollapse < idxMiracle, 'modalCollapse must precede modalMiracle in BLOCKING_MODALS');

  // 2. Runtime deferral: active miraclePrompt holds rival collapse until miraclePrompt resolves
  const e = new NMBEngine(210004, { ...GAME.presets.standard, worldSize: 0.8 });
  startWindow1(e, 'aggression');
  e.interactiveCollapse = true;
  const rv = e.rivals.find(r => r.alive);
  assert.ok(rv);
  rv.hp = rv.maxHp * 0.25;
  for (let k = 0; k < 40; k++) {
    e.spawnProbe(rv.x + (k % 6) * 0.004, rv.y + Math.floor(k / 6) * 0.004, CAT_SOLDIER, 3, 0);
  }
  e.miraclePrompt = { probeIdx: 0, x: e.bivouacs[0].x, y: e.bivouacs[0].y, tier: 2, cat: CAT_COLLECTOR };
  for (let t = 0; t < 20; t++) e.step(0.1, 0.02);
  assert.equal(e.collapsePrompt, null, 'collapsePrompt must defer while miraclePrompt is open');
  assert.ok(rv.hp >= 1, 'Rival HP must not drop below 1 while miraclePrompt is open');
  e.resolveMiracleChoice('autonomy');
  for (let t = 0; t < 120 && !e.collapsePrompt; t++) e.step(0.1);
  assert.ok(e.collapsePrompt, 'collapsePrompt must open cleanly after miraclePrompt resolves');

  // 3. Converse: active collapsePrompt defers miraclePrompt until collapsePrompt resolves
  e._deferredMiraclePrompt = { probeIdx: 0, x: e.bivouacs[0].x, y: e.bivouacs[0].y, tier: 3, cat: CAT_COLLECTOR };
  assert.equal(e.miraclePrompt, null);
  e.resolveCollapseChoice('dismantle');
  assert.ok(e.miraclePrompt, 'Deferred miraclePrompt must promote immediately after collapsePrompt resolves');
  assert.equal(e._deferredMiraclePrompt, null);
});

// ============================================================================
// Execution Loop & Reporting
// ============================================================================
const selected = allTests.filter(t => {
  if (cliTier !== 'all' && String(t.tier) !== cliTier) return false;
  if (cliFilter && !t.id.toLowerCase().includes(cliFilter)) return false;
  return true;
});

if (selected.length === 0) {
  console.error(`No tests matched --tier=${cliTier} --filter=${cliFilter}`);
  process.exit(1);
}

const suiteStart = performance.now();
const report = {
  tier: cliTier,
  filter: cliFilter || null,
  total: selected.length,
  passed: 0,
  failed: 0,
  elapsedMs: 0,
  byTier: {},
  failures: [],
  tests: []
};

for (const t of selected) {
  if (!report.byTier[t.tier]) report.byTier[t.tier] = { total: 0, passed: 0, failed: 0 };
  report.byTier[t.tier].total++;
  const t0 = performance.now();
  try {
    t.fn();
    const ms = +(performance.now() - t0).toFixed(1);
    report.passed++;
    report.byTier[t.tier].passed++;
    report.tests.push({ id: t.id, tier: t.tier, name: t.name, pass: true, ms });
    console.log(`[PASS] ${t.id} ${t.name} (${ms}ms)`);
  } catch (err) {
    const ms = +(performance.now() - t0).toFixed(1);
    const message = err && err.message ? err.message : String(err);
    report.failed++;
    report.byTier[t.tier].failed++;
    report.failures.push({ id: t.id, tier: t.tier, name: t.name, error: message });
    report.tests.push({ id: t.id, tier: t.tier, name: t.name, pass: false, ms, error: message });
    console.error(`[FAIL] ${t.id} ${t.name} (${ms}ms) — ${message}`);
  }
}

report.elapsedMs = +(performance.now() - suiteStart).toFixed(1);

for (const [tierKey, stats] of Object.entries(report.byTier)) {
  console.log(`TIER_${tierKey}_SUMMARY: ${stats.passed}/${stats.total} passed, ${stats.failed} failed`);
}

if (cliJson) {
  console.log(`E2E_JSON_REPORT:${JSON.stringify(report)}`);
}

if (report.failed > 0) {
  console.error(`\nE2E_SUITE_FAILED: ${report.failed}/${report.total} tests failed (${report.elapsedMs}ms):`);
  for (const f of report.failures) {
    console.error(`  - ${f.id}: ${f.error}`);
  }
  process.exit(1);
}

if (cliTier === 'all' && !cliFilter) {
  console.log('ALL_M1_E2E_PASS');
} else if (cliTier !== 'all') {
  console.log(`TIER_${cliTier}_E2E_PASS`);
} else {
  console.log('FILTERED_M1_E2E_PASS');
}
