#!/usr/bin/env node
/**
 * 4-Tier Requirement-Driven Opaque-Box E2E Suite for No More Beyond M2.5 Expansion.
 * Covers Feature Inventory R44-R92 + Phase A/B Continuity (Tier 1),
 * Edge/Boundary/Negative Cases E34-E95 + P6 Mass + Structural Invariants (Tier 2),
 * Cross-Feature Integration Combinations (Tier 3), and Real-World Perf/Parity/Live-Loop Gates (Tier 4).
 *
 * Usage:
 *   node tests/m25_e2e_suite.mjs [--tier=1|2|3|4|all] [--json] [--filter=<substring>] [--bundle=<path>]
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';

import * as sim from '../src/sim.js';
import { GAME } from '../src/catalog.js';
import { NMBAudio } from '../src/audio.js';
import {
  NMBRenderer,
  BIOME_PALETTES,
  HIVE_BASE_PALETTE,
  LINEAGE_SCALES,
  COLORBLIND_MATRICES,
  normalizeColorblindMode,
  applyColorblindRGB,
  buildFogTexRGBA8,
  buildTerrTexRG8,
  buildLensTexRGBA8,
  buildProbeSilhouetteTable
} from '../src/renderer.js';
import {
  createHistoryRing,
  packTerrTex,
  rleEncode,
  rleDecode,
  maybeSnapshot,
  timelapseFrameAt,
  historyBytes,
  TL_CELLS
} from '../src/ux/timelapse.js';
import {
  createChaseCam,
  pickChaseTarget,
  resolveChaseTarget,
  engageChaseCam,
  stepChaseCam,
  releaseChaseCam,
  CHASE_TRACK
} from '../src/ux/chase_cam.js';
import {
  createTheater,
  toggleTheater,
  theaterView,
  snapshotThreats,
  selectTickerChips,
  tickerCameraTarget
} from '../src/ux/hud_state.js';
import {
  createChronicle,
  maybeSampleChronicle,
  sampleChronicleFromEngine,
  addChronicleMilestone,
  buildChronicleSvg,
  buildChronicleCard
} from '../src/ux/chronicle.js';
import {
  CODEX_ENTRIES,
  createCodexTracker,
  detectCodexEncounters,
  updateCodexTracker,
  buildCodexHtml
} from '../src/ux/codex.js';
import {
  railBuilt,
  railSegments,
  pipVisible,
  projectGlobe,
  globeDots
} from '../src/ux/surface_juice.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

// ============================================================================
// CLI Arguments
// ============================================================================
const cliArgs = process.argv.slice(2);
let cliTier = 'all';
let cliJson = false;
let cliFilter = '';
let cliBundle = process.env.NMB_M25_BUNDLE_PATH || '';

const VALID_TIERS = new Set(['1', '2', '3', '4', 'all']);
for (const a of cliArgs) {
  if (a.startsWith('--tier=')) cliTier = a.slice(7).toLowerCase();
  else if (a === '--json') cliJson = true;
  else if (a.startsWith('--filter=')) cliFilter = a.slice(9).toLowerCase();
  else if (a.startsWith('--bundle=')) cliBundle = a.slice(9);
}

if (!VALID_TIERS.has(cliTier)) {
  const errMsg = `Invalid --tier value '${cliTier}'. Expected one of: 1, 2, 3, 4, all.`;
  if (cliJson) {
    process.stdout.write(JSON.stringify({
      suite: 'm25_e2e_suite',
      tier: cliTier,
      error: errMsg,
      total: 0,
      passed: 0,
      failed: 0,
      elapsedMs: 0,
      results: []
    }, null, 2) + '\n');
  } else {
    console.error(`ERROR: ${errMsg}`);
  }
  process.exit(1);
}

// ============================================================================
// Defensive Dynamic Module Loader (for waves still landing in parallel)
// ============================================================================
async function tryLoadModule(relPath) {
  const absPath = path.join(REPO_ROOT, relPath);
  if (!fs.existsSync(absPath)) return null;
  try {
    return await import(pathToFileURL(absPath).href);
  } catch (err) {
    return { __loadError: String(err?.message || err) };
  }
}

const enginesMod = await tryLoadModule('src/sim/m25_engines.js');
const chainsMod = await tryLoadModule('src/sim/m25_chains.js');
const heartbeatMod = await tryLoadModule('src/sim/system/heartbeat.js');

function getExport(name, fallbackMod = null) {
  if (sim && name in sim && sim[name] !== undefined) return sim[name];
  if (fallbackMod && name in fallbackMod && fallbackMod[name] !== undefined) return fallbackMod[name];
  return undefined;
}

function readSource(relPath) {
  const abs = path.join(REPO_ROOT, relPath);
  if (!fs.existsSync(abs)) return '';
  return fs.readFileSync(abs, 'utf8');
}

function measureDehydratedScalars(rec) {
  if (!rec) return 0;
  if (ArrayBuffer.isView(rec) || Array.isArray(rec)) return rec.length;
  if (ArrayBuffer.isView(rec.scalars) || Array.isArray(rec.scalars)) return rec.scalars.length;
  return Object.keys(rec).length;
}

function resolveChainsApi(eng = null) {
  const engChains = eng?.m25?.chains || null;
  const initChains = getExport('initM25ChainsState', chainsMod);
  const createChain = getExport('createLivingChain', chainsMod);
  const attachProbe = getExport('attachProbeToChain', chainsMod);
  const breakChain = getExport('breakLivingChain', chainsMod);
  const triggerSling = getExport('triggerWhipSling', chainsMod);
  const markAnchorConquered = getExport('markChainAnchorConquered', chainsMod);
  const stepChains = getExport('stepM25Chains', chainsMod);
  const countOrphans = getExport('countOrphanChainProbes', chainsMod);
  return {
    engChains,
    initChains,
    createChain,
    attachProbe,
    breakChain,
    triggerSling,
    markAnchorConquered,
    stepChains,
    countOrphans
  };
}

function setupChainHarness(eng, api, probeCount = 120) {
  eng.m25.chains = eng.m25.chains || api.initChains(16);
  eng.m25.swarm64k = eng.m25.swarm64k || sim.createSwarm64kPool(Math.max(1024, probeCount * 2));
  const pool = eng.m25.swarm64k;
  const probes = [];
  for (let i = 0; i < probeCount; i++) {
    const px = ((i % 16) - 8) * 0.01;
    const py = (((i / 16) | 0) - 4) * 0.01;
    const idx = sim.spawnSwarm64kProbe(pool, px, py, 0, 0, 0, 0);
    assert.notEqual(idx, pool.nullSentinel, `spawnSwarm64kProbe(${i}) must succeed`);
    probes.push(idx);
  }
  return probes;
}

// ============================================================================
// Shared Simulation & Audio Helpers
// ============================================================================
const { NMBEngine } = sim;

function stepSafe(e, dt = 0.1, opts = {}) {
  if (e.miraclePrompt) e.resolveMiracleChoice(opts.miracleChoice ?? 'self');
  if (e.collapsePrompt) e.resolveCollapseChoice(opts.collapseChoice ?? 'assimilate');
  e.step(dt);
  if (e.miraclePrompt) e.resolveMiracleChoice(opts.miracleChoice ?? 'self');
  if (e.collapsePrompt) e.resolveCollapseChoice(opts.collapseChoice ?? 'assimilate');
}

function startWindow1(e, directive = 'collection') {
  const m4On = Boolean(e.m4 && e.m4.enabled);
  assert.equal(e.phase, m4On ? 'orientation' : 'intro');
  if (!m4On) {
    const waitSteps = Math.ceil((GAME.pacing.introSkipAfter + 0.1) / 0.1);
    for (let i = 0; i < waitSteps; i++) e.step(0.1);
  }
  assert.equal(e.skipIntro(), true, m4On
    ? 'skipIntro() must transition orientation -> contemplation'
    : 'skipIntro() must succeed after introSkipAfter');
  assert.equal(e.phase, 'contemplation');
  assert.equal(e.chooseDirective(directive), true, `chooseDirective('${directive}') must lock`);
  for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
  assert.equal(e.phase, 'accumulation');
}

function draftIntrospection(e, nextDirective = 'expansion') {
  assert.equal(e.phase, 'introspection', `Expected introspection, got '${e.phase}'`);
  for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
    const pool = e.introspectionPools?.[poolName];
    assert.ok(Array.isArray(pool) && pool.length >= 2, `Missing pool '${poolName}'`);
    e.pickPoolCard(poolName, 0);
    e.pickPoolCard(poolName, 1);
  }
  assert.equal(e.isIntrospectionReady(), true, 'Introspection must be ready after picking 2 per pool');
  assert.equal(e.confirmIntrospectionPools(), true, 'confirmIntrospectionPools() must succeed');
  if (e.phase === 'contemplation') {
    assert.equal(e.chooseDirective(nextDirective), true);
    for (let i = 0; i < 60 && e.phase === 'contemplation'; i++) e.step(0.1);
  }
}

function sumResources(res) {
  if (typeof res === 'number') return res;
  if (!res || typeof res !== 'object') return NaN;
  return (res.common || 0) + (res.uncommon || 0) + (res.rare || 0) + (res.exotic || 0) + (res.nevenite || 0);
}

function assertAllEngineFinite(e, ctxLabel) {
  assert.ok(e.resources && typeof e.resources === 'object', `${ctxLabel}: resources must be object`);
  for (const [k, v] of Object.entries(e.resources)) {
    assert.ok(Number.isFinite(v) && v >= 0, `${ctxLabel}: resources.${k} invalid (${v})`);
  }
  assert.ok(Number.isFinite(e.energy) && e.energy >= 0, `${ctxLabel}: energy invalid (${e.energy})`);
  assert.ok(Number.isFinite(e.remainingPlanetMass) && e.remainingPlanetMass >= 0, `${ctxLabel}: remainingPlanetMass invalid`);
  assert.ok(Number.isFinite(e.schemaXp) && e.schemaXp >= 0, `${ctxLabel}: schemaXp invalid`);
  assert.ok(Number.isFinite(e.playerProbeCount) && e.playerProbeCount >= 0, `${ctxLabel}: playerProbeCount invalid`);
}

function hashTypedArrays(f32, u32, count) {
  let h = 2166136261 >>> 0;
  const n = Math.min(count, u32.length);
  const step = Math.max(1, (n / 2048) | 0);
  for (let i = 0; i < n; i += step) {
    const fi = i * 4;
    const x = Math.round((f32[fi] || 0) * 10000) | 0;
    const y = Math.round((f32[fi + 1] || 0) * 10000) | 0;
    const w = u32[i] >>> 0;
    h = Math.imul(h ^ (x >>> 0), 16777619) >>> 0;
    h = Math.imul(h ^ (y >>> 0), 16777619) >>> 0;
    h = Math.imul(h ^ w, 16777619) >>> 0;
  }
  return h >>> 0;
}

class MockAudioParam {
  constructor(initial = 0) {
    this.value = initial;
    this.ramps = [];
  }
  setValueAtTime(v, t) {
    assert.ok(Number.isFinite(v) && Number.isFinite(t), 'AudioParam setValueAtTime must be finite');
    this.value = v;
    this.ramps.push({ op: 'set', v, t });
  }
  linearRampToValueAtTime(v, t) {
    assert.ok(Number.isFinite(v) && Number.isFinite(t), 'AudioParam linearRamp must be finite');
    this.value = v;
    this.ramps.push({ op: 'linear', v, t });
  }
  exponentialRampToValueAtTime(v, t) {
    assert.ok(Number.isFinite(v) && Number.isFinite(t) && v > 0, 'AudioParam expRamp must be > 0 and finite');
    this.value = v;
    this.ramps.push({ op: 'exp', v, t });
  }
  setTargetAtTime(v, t, tc) {
    assert.ok(Number.isFinite(v) && Number.isFinite(t) && Number.isFinite(tc), 'AudioParam setTarget must be finite');
    this.value = v;
    this.ramps.push({ op: 'target', v, t, tc });
  }
  cancelScheduledValues() {}
}

class MockAudioNode {
  constructor(ctx) {
    this.ctx = ctx;
    this.gain = new MockAudioParam(1);
    this.frequency = new MockAudioParam(440);
    this.Q = new MockAudioParam(1);
    this.pan = new MockAudioParam(0);
    this.playbackRate = new MockAudioParam(1);
    this.type = 'sine';
    this.loop = false;
    this.buffer = null;
    this._started = false;
    this._stopped = false;
  }
  connect(dest) { return dest; }
  disconnect() {}
  start() {
    this._started = true;
    this.ctx.activeVoices++;
    if (this.ctx.activeVoices > this.ctx.peakVoices) this.ctx.peakVoices = this.ctx.activeVoices;
  }
  stop() {
    if (!this._stopped) {
      this._stopped = true;
      this.ctx.activeVoices = Math.max(0, this.ctx.activeVoices - 1);
      if (typeof this.onended === 'function') this.onended();
    }
  }
}

class MockAudioContext {
  constructor() {
    this.currentTime = 1.0;
    this.sampleRate = 44100;
    this.state = 'running';
    this.destination = new MockAudioNode(this);
    this.activeVoices = 0;
    this.peakVoices = 0;
  }
  createGain() { return new MockAudioNode(this); }
  createOscillator() { return new MockAudioNode(this); }
  createBiquadFilter() { return new MockAudioNode(this); }
  createStereoPanner() { return new MockAudioNode(this); }
  createBufferSource() { return new MockAudioNode(this); }
  createDynamicsCompressor() { return new MockAudioNode(this); }
  createConvolver() { return new MockAudioNode(this); }
  createDelay() { const n = new MockAudioNode(this); n.delayTime = new MockAudioParam(0); return n; }
  createBuffer(ch, len, sr) {
    const data = Array.from({ length: ch }, () => new Float32Array(len));
    return {
      numberOfChannels: ch,
      length: len,
      sampleRate: sr,
      getChannelData: (i) => data[i] || data[0]
    };
  }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}

function withMockAudioContext(fn) {
  const prevWin = globalThis.window;
  const prevAC = globalThis.AudioContext;
  const ctxs = [];
  class TrackedAudioContext extends MockAudioContext {
    constructor() { super(); ctxs.push(this); }
  }
  globalThis.AudioContext = TrackedAudioContext;
  globalThis.window = {
    ...(prevWin || {}),
    AudioContext: TrackedAudioContext,
    webkitAudioContext: TrackedAudioContext
  };
  try {
    return fn(ctxs);
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
    if (prevAC === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = prevAC;
  }
}

function createMockWebGL2Context() {
  const uniforms = new Map();
  const textures = [];
  let nextId = 1;
  return new Proxy({
    RGBA: 6408, RGBA8: 32856, RG: 33319, RG8: 33323, UNSIGNED_BYTE: 5121,
    TEXTURE_2D: 3553, TEXTURE0: 33984,
    ARRAY_BUFFER: 34962, ELEMENT_ARRAY_BUFFER: 34963,
    STATIC_DRAW: 35044, DYNAMIC_DRAW: 35048,
    VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632,
    COMPILE_STATUS: 35713, LINK_STATUS: 35714,
    RENDERER: 7937, VENDOR: 7936, MAX_TEXTURE_SIZE: 3379,
    FLOAT: 5126, UNSIGNED_INT: 5125, UNSIGNED_SHORT: 5123,
    getParameter(p) { return p === 3379 ? 4096 : 'MockGL'; },
    getExtension() { return null; },
    createShader() { return { id: nextId++ }; },
    createProgram() { return { id: nextId++ }; },
    createBuffer() { return { id: nextId++ }; },
    createVertexArray() { return { id: nextId++ }; },
    createTexture() { return { id: nextId++ }; },
    getShaderParameter() { return true; },
    getProgramParameter() { return true; },
    getUniformLocation(prog, name) { return { prog, name }; },
    getAttribLocation() { return 0; },
    uniform1i(loc, v) { if (loc) uniforms.set(loc.name, v); },
    uniform1f(loc, v) { if (loc) uniforms.set(loc.name, v); },
    uniform1iv(loc, v) { if (loc) uniforms.set(loc.name, Array.from(v)); },
    uniform2f(loc, a, b) { if (loc) uniforms.set(loc.name, [a, b]); },
    uniform3f(loc, a, b, c) { if (loc) uniforms.set(loc.name, [a, b, c]); },
    uniform3fv(loc, v) { if (loc) uniforms.set(loc.name, Array.from(v)); },
    uniform4f(loc, a, b, c, d) { if (loc) uniforms.set(loc.name, [a, b, c, d]); },
    texImage2D(...args) { textures.push({ fn: 'texImage2D', args }); },
    texSubImage2D(...args) { textures.push({ fn: 'texSubImage2D', args }); },
    _uniforms: uniforms,
    _textures: textures
  }, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return () => {};
    }
  });
}

function withMockRenderer(fn) {
  const prevWin = globalThis.window;
  globalThis.window = { ...(prevWin || {}), devicePixelRatio: 1 };
  const gl = createMockWebGL2Context();
  const canvas = {
    width: 1280,
    height: 720,
    clientWidth: 1280,
    clientHeight: 720,
    getBoundingClientRect: () => ({ width: 1280, height: 720, left: 0, top: 0 }),
    getContext: () => gl
  };
  try {
    const renderer = new NMBRenderer(canvas);
    return fn({ renderer, gl, canvas });
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
}

// ============================================================================
// Test Registry & Runner
// ============================================================================
const tests = [];
function register(id, tier, req, fn) {
  tests.push({ id, tier, req, fn });
}

// ============================================================================
// TIER 1 — Feature Coverage (R1-R43 Continuity + R44-R92)
// ============================================================================

register('T1-PA-REG', 1, 'R1-R43', () => {
  const facade = readSource('src/sim.js').trim();
  assert.equal(facade, "export * from './sim/index.js';", 'src/sim.js must remain a 1-line facade');

  const baseCardCount = (GAME.accumulationPool?.length || 0)
    + (GAME.hivemindPool?.length || 0)
    + (GAME.blueprintPool?.length || 0);
  assert.equal(baseCardCount, 96, `Phase A catalog must keep 96 base cards (got ${baseCardCount})`);

  const e = new NMBEngine(20261209, { ...GAME.presets.standard, m25: false, m4: false });
  assert.equal(e.m25.enabled, false, 'Explicit m25:false must disable M2.5');
  assert.equal(e.m4.enabled, false, 'Explicit m4:false must disable M4 for Phase A continuity');
  startWindow1(e, 'collection');
  for (let i = 0; i < 40; i++) stepSafe(e, 0.1);
  assertAllEngineFinite(e, 'T1-PA-REG');
  const raw = JSON.parse(e.serialize());
  assert.equal(raw.m25, null, 'Flag-off serialize() must emit m25: null');
});

register('T1-R44', 1, 'R44', () => {
  assert.equal(typeof GAME.m25, 'boolean', 'GAME.m25 must be boolean');
  assert.ok(GAME.m25x && typeof GAME.m25x === 'object', 'GAME.m25x sub-flags must exist');
  assert.ok(GAME.m25Config && typeof GAME.m25Config === 'object', 'GAME.m25Config must exist');

  const eng = new NMBEngine(20261209, { m25: true });
  assert.equal(eng.m25.enabled, true);
  assert.ok(eng.m25.traceMu instanceof Int32Array && eng.m25.traceMu.length > 0, 'traceMu must be Int32Array');
  assert.ok(eng.m25.rockMassMu instanceof Int32Array && eng.m25.rockMassMu.length > 0, 'rockMassMu must be Int32Array');

  const before = {
    world: eng.rng.world.getState(),
    improv: eng.rng.improv.getState(),
    combat: eng.rng.combat.getState(),
    swarm: eng.rng.swarm.getState(),
    weather: eng.rng.weather.getState(),
    draft: eng.rng.draft.getState(),
    space: eng.rng.space.getState()
  };
  for (let i = 0; i < 32; i++) {
    eng.rng.myco();
    eng.rng.spore();
    eng.rng.plasmid();
  }
  for (const [k, v] of Object.entries(before)) {
    assert.equal(eng.rng[k].getState(), v, `Phase A RNG stream '${k}' shifted after M2.5 pulls`);
  }

  const stepLeach = getExport('stepMycelialLeachBlock', enginesMod);
  assert.equal(typeof stepLeach, 'function', 'stepMycelialLeachBlock must be exported');
  eng.m25.trace0Mu[0] = 10000;
  eng.m25.traceMu[0] = 10000;
  const take1 = stepLeach(eng, 0, 0, 0, 2, 1.0, 1.0, 0.5);
  eng.m25.traceMu[0] = 10000;
  const takeOver = stepLeach(eng, 0, 0, 0, 2, 5.0, 1.0, 0.5);
  assert.equal(takeOver, take1, 'Dc > 1.0 must clamp strictly to Dc <= 1.0');
});

register('T1-R45', 1, 'R45', () => {
  const { initM25PresenceState, rebuildDoctrineDistanceField, emitDoctrineWave, getEffectiveDoctrineAtCell, worldToFlowCell } = sim;
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = initM25PresenceState(65535);
  rebuildDoctrineDistanceField(eng, 0, [{ x: 0, y: 0 }]);

  const e1 = emitDoctrineWave(eng, 0, 8, 100);
  assert.equal(e1.emitted, true, 'Doctrine wave must emit');
  assert.equal(e1.T_ticks, 65, 'Base T_ticks must be 65');
  assert.equal(getEffectiveDoctrineAtCell(eng, 0, worldToFlowCell(0, 0), 100), 8, 'Core cell must receive doctrine immediately');
  assert.equal(getEffectiveDoctrineAtCell(eng, 0, worldToFlowCell(0.95, 0.8), 165), 8, 'Far cell must receive doctrine by t0 + T_ticks');
  assert.ok(eng.m25.presence.wvCount[0] <= 4, 'Wave ring buffer must stay <= 4 slots');
});

register('T1-R46', 1, 'R46', () => {
  const { M25_ACTIVE_OVERRIDES, M25_RETIRED_OVERRIDES, isOverrideAllowedM25, computeUnifiedBandwidth } = sim;
  assert.equal(M25_ACTIVE_OVERRIDES.length, 2, 'Exactly 2 active global overrides under M2.5');
  assert.equal(isOverrideAllowedM25('cannibalize'), true);
  assert.equal(isOverrideAllowedM25('decapitation'), true);
  assert.ok(M25_RETIRED_OVERRIDES.length >= 3, 'At least 3 overrides retired');
  for (const r of M25_RETIRED_OVERRIDES) {
    assert.equal(isOverrideAllowedM25(r), false, `Retired override '${r}' must be blocked`);
  }

  const bw = computeUnifiedBandwidth(0.30, true, 0.22, 0.15, true, false);
  assert.ok(bw.U >= 1.0, `Unified load U (${bw.U}) must be >= 1.0 when FC+Avatar active`);
  assert.ok(Math.abs(bw.s - (1 / bw.U)) < 1e-6, 's must equal 1/U');
  assert.ok(bw.A >= 0 && bw.A <= 1, 'Autonomy A must be in [0, 1]');
  assert.ok(bw.lambda >= 0, 'Cognitive drift lambda must be non-negative');
});

register('T1-R47', 1, 'R47', () => {
  const { initM25PresenceState, stepFocalCoherenceTick, CELLFX_FC } = sim;
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = initM25PresenceState(65535);
  const pr = eng.m25.presence;
  pr.fcActive[0] = 1;
  pr.fcRadius[0] = 0.22;
  pr.fcQ[0] = 100;

  const s1 = stepFocalCoherenceTick(eng, 0, 0, 0.02, false);
  assert.ok(s1.Q < 100, 'Active FC must drain Q');
  assert.equal(s1.combatOffCasteCap, 0.30, 'Combat off-caste cap must stay 0.30');
  assert.ok(s1.nonCombatOffCasteCap > 0.30 && s1.nonCombatOffCasteCap <= 0.60, 'Non-combat off-caste cap ramps up to 0.60');
  assert.ok(CELLFX_FC > 0 && pr.cellFx instanceof Uint8Array, 'cellFx bitmask must exist');
  assert.ok(pr.fcQ.length >= 16, 'Rival FC SoA must support 16 factions');
});

register('T1-R48', 1, 'R48', () => {
  const { getHelpersNeeded, initM25CoopState, openCooperativeAssembly, contributeAssemblyHelper, resolveAssemblyTimeout, ASM_GATHER, ASM_ASSEMBLE, ASM_SEED } = sim;
  assert.equal(getHelpersNeeded(1), 0);
  assert.equal(getHelpersNeeded(2), 1);
  assert.equal(getHelpersNeeded(5), 4);
  const coop = initM25CoopState(16);
  const slot = openCooperativeAssembly(coop, 0, 10, 3, 0, 100);
  assert.equal(coop.asmState[slot], ASM_GATHER);
  assert.equal(contributeAssemblyHelper(coop, slot, 1, true), 2, 'Architect helper contributes 2');
  assert.equal(coop.asmState[slot], ASM_ASSEMBLE);

  const slotSeed = openCooperativeAssembly(coop, 0, 11, 4, 0, 100);
  const out = resolveAssemblyTimeout(coop, slotSeed, 1000);
  assert.equal(out.action, 'seed');
  assert.equal(coop.asmState[slotSeed], ASM_SEED);
});

register('T1-R49', 1, 'R49', () => {
  const { AVATAR_ASPECTS, scoreAvatarImprint, getAvatarMemoryLock, initM25CoopState, reabsorbAvatar } = sim;
  assert.equal(AVATAR_ASPECTS.length, 5, 'Exactly 5 Contextual Avatar Aspects');
  assert.equal(getAvatarMemoryLock(1), 35);
  assert.equal(getAvatarMemoryLock(4), 50);

  const scored = scoreAvatarImprint([0, 0, 0, 10, 0, 0], [0, 1, 0, 0, 0]);
  assert.equal(scored.aspectIdx, 1);
  assert.equal(scored.aspect.id, 'vanguard_monolith');

  const coop = initM25CoopState(16);
  coop.avAlive[0] = 1;
  coop.avAspect[0] = 1;
  coop.avBornTick[0] = 0;
  const vol = reabsorbAvatar(coop, 0, 1800, false);
  assert.ok(vol.imprintGain > 0, 'Voluntary reabsorb after >= 60s must yield positive Imprint gain');
});

register('T1-R50', 1, 'R50', () => {
  const stepLeach = getExport('stepMycelialLeachBlock', enginesMod);
  const verifyLedger = getExport('verifyPlanetMassLedger', enginesMod);
  assert.equal(typeof stepLeach, 'function', 'stepMycelialLeachBlock must be exported');
  assert.equal(typeof verifyLedger, 'function', 'verifyPlanetMassLedger must be exported');

  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.trace0Mu[0] = 5000;
  eng.m25.traceMu[0] = 5000;
  const taken = stepLeach(eng, 0, 0, 0, 4, 1.0, 1.0, 1.0);
  assert.ok(taken > 0, 'Mycelial leach must extract positive traceMu');
  assert.equal(eng.m25.traceMu[0], 5000 - taken, 'traceMu must decrement by exact taken amount');
  const chk = verifyLedger({ M0: 5000, traceMu: eng.m25.traceMu[0], inventories: taken });
  assert.equal(chk.balanced, true, 'Exact integer mass conservation required');
});

register('T1-R51', 1, 'R51', () => {
  const initEng = getExport('initM25EnginesState', enginesMod);
  const launchSpore = getExport('launchEndospore', enginesMod);
  const claimRock = getExport('claimOrbitalRock', enginesMod);
  const ENDOSPORE_MAX = getExport('ENDOSPORE_MAX', enginesMod);
  assert.equal(ENDOSPORE_MAX, 256, 'Endospore SoA capacity must be 256');
  assert.equal(typeof initEng, 'function');
  assert.equal(typeof launchSpore, 'function');
  assert.equal(typeof claimRock, 'function');

  const es = initEng(16);
  const s = launchSpore(es, 0, 1, 0, 0, 0.3, 0.2, 0.5);
  assert.ok(s >= 0 && s < 256, 'Valid endospore launch must return slot in [0, 256)');
  assert.equal(launchSpore(es, 0, 3, 0, 0, 0.3, 0.2, 0.5), -1, 'Soldier caste must be forbidden in endospore');
  assert.equal(launchSpore(es, 0, 1, 0, 0, 0.3, 0.2, 0.05), -1, 'Hostile core proximity must block endospore');

  assert.equal(claimRock(es, 0, 0, 1), true);
  assert.equal(claimRock(es, 0, 1, 1), true);
  assert.equal(claimRock(es, 0, 2, 1), true);
  assert.equal(claimRock(es, 0, 3, 1), false, 'Max 3 orbital rock claims per faction');
});

register('T1-R52', 1, 'R52', () => {
  const { initM25PresenceState, stepQuorumLockdownNode, stepArchiveInterestWindow } = sim;
  const pr = initM25PresenceState(1024);
  assert.ok(pr.anPlate instanceof Uint8Array, 'Biofilm plate array anPlate must exist');

  const lk = stepQuorumLockdownNode(pr, 0, 12, 10);
  assert.equal(lk.locked, true);
  assert.equal(lk.defMult, 1.25);
  assert.equal(lk.repPaused, true);

  for (let w = 0; w < 150; w++) stepArchiveInterestWindow(pr, 0, 0.4, 'none');
  assert.ok(pr.archiveInterest[0] <= 0.200001 && pr.archiveInterest[0] > 0.18, 'Archive interest must saturate <= 0.20');
});

register('T1-R53', 1, 'R53', () => {
  const { initM25PresenceState, packPlasmid, unpackPlasmid, tryTransferPlasmid, clearPlasmidsOnRecession, initM25CoopState, attemptPhageInjection } = sim;
  const pr = initM25PresenceState(256);
  const p = packPlasmid(4, 0, 0);
  const u = unpackPlasmid(p);
  assert.equal(u.id, 4);
  assert.equal(u.gen, 0);
  pr.plas[1] = p;
  pr.plasTTL[1] = 60;
  assert.equal(tryTransferPlasmid(pr, 1, 2, 0, false, false, false, 0.01), true);
  assert.equal(unpackPlasmid(pr.plas[2]).gen, 1);
  clearPlasmidsOnRecession(pr);
  assert.equal(pr.plas[2], 0);

  const coop = initM25CoopState(16);
  const res = attemptPhageInjection(coop, 0, 1, 100, 150, false, false);
  assert.equal(res.ok, true);
  const blocked = attemptPhageInjection(coop, 2, 1, 500, 150, false, false);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'crispr_immune');
});

register('T1-R54', 1, 'R54', () => {
  const { M25_STRAIN_CARDS } = sim;
  const M25_LINEAGES = getExport('M25_LINEAGES', enginesMod);
  const initEng = getExport('initM25EnginesState', enginesMod);
  const attemptMig = getExport('attemptMyceliaMigration', enginesMod);

  assert.ok(Array.isArray(M25_STRAIN_CARDS) && M25_STRAIN_CARDS.length === 12, '12 Strain Cards S1-S12 required');
  assert.ok(Array.isArray(M25_LINEAGES) && M25_LINEAGES.some(l => l.id === 'mycelia') && M25_LINEAGES.some(l => l.id === 'myxococcus'), 'Mycelia & Myxococcus lineages required');
  const es = initEng(16);
  const bvs = [{ id: 1, contested: false, hasConduit: true, massShare: 0.30 }];
  assert.equal(attemptMig(es, 0, bvs, 0.10, false).migrated, true, '1st migration allowed');
  assert.equal(attemptMig(es, 0, bvs, 0.10, false).migrated, true, '2nd migration allowed');
  assert.equal(attemptMig(es, 0, bvs, 0.10, false).migrated, false, 'Max 2 migrations enforced');
});

register('T1-R55', 1, 'R55', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  const api = resolveChainsApi(eng);
  assert.ok(typeof api.initChains === 'function' || api.engChains,
    'R55 Living Probe Chains state (initM25ChainsState or engine.m25.chains) not yet implemented/exported');
  assert.equal(typeof api.createChain, 'function', 'R55 createLivingChain not yet implemented/exported');
  assert.equal(typeof api.attachProbe, 'function', 'R55 attachProbeToChain not yet implemented/exported');
  assert.equal(typeof api.triggerSling, 'function', 'R55 triggerWhipSling not yet implemented/exported');
  assert.equal(typeof api.breakChain, 'function', 'R55 breakLivingChain not yet implemented/exported');

  const probes = setupChainHarness(eng, api, 120);
  const slot = api.createChain(eng, 0, 0, 0, -1, 0, 1, -1);
  assert.ok(typeof slot === 'number' && slot >= 0, `Valid living chain slot >= 0 must be created, got ${slot}`);
  for (let i = 0; i < 100; i++) {
    assert.equal(api.attachProbe(eng, slot, probes[i]), true, `attachProbeToChain(${slot}, ${probes[i]}) must succeed`);
  }
  assert.ok(eng.m25.chains.linkCount[slot] >= 96, `Chain must have >= 96 links for Whip-Sling, got ${eng.m25.chains.linkCount[slot]}`);

  const sling = api.triggerSling(eng, slot);
  assert.equal(sling, true, 'Pilobolus Whip-Sling must start charging on chain >= 96 links');
  assert.equal(eng.m25.chains.slingCharging[slot], 1, 'slingCharging[slot] must be 1 after triggerWhipSling');

  const brk = api.breakChain(eng, slot, 0);
  assert.equal(brk?.broken, true, 'breakLivingChain at k=0 must report broken === true');
  assert.equal(eng.m25.chains.totalChainProbes, 0, 'totalChainProbes must drop to 0 after breakLivingChain');
  if (typeof api.countOrphans === 'function') {
    assert.equal(api.countOrphans(eng), 0, '0 orphan CHAIN probes allowed after breakLivingChain');
  }
});

register('T1-R56', 1, 'R56', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = sim.initM25PresenceState(65535);
  const wx = eng.bivouacs[0].x;
  const wy = eng.bivouacs[0].y;
  sim.excavateQuarryCell(eng, wx, wy, 4);

  const cell = sim.worldToFlowCell(wx, wy);
  const fx = (cell & 63) * 4 + 1;
  const fy = (cell >> 6) * 4 + 1;
  const fogIdx = fy * eng.fogW + fx;
  eng.fog.fill(0);
  eng.fog[fogIdx] = 1;

  const rgba = buildFogTexRGBA8(eng);
  assert.equal(rgba.length, eng.fogW * eng.fogH * 4, 'R56 uFogTex must be 256x192 RGBA8');
  const o = fogIdx * 4;
  assert.equal(rgba[o], 255, 'Explored fog pixel R channel must be 255');
  assert.ok(rgba[o + 2] > 0, 'Explored quarry pixel B channel (conversion) must be > 0');
  assert.ok((rgba[o + 3] & 0x0F) >= 4, 'Quarry depth low nibble must be encoded in fog A channel');
  const unexpIdx = fogIdx === 0 ? 1 : 0;
  assert.equal(rgba[unexpIdx * 4], 0, 'Unexplored fog pixel R channel must be 0');
  assert.equal(rgba[unexpIdx * 4 + 2], 0, 'Unexplored pixel conversion B channel must be masked to 0');

  withMockRenderer(({ renderer, gl }) => {
    renderer.setRouteStyle('hegemony', 0.75);
    renderer.draw(eng, 0.016);
    assert.deepEqual(gl._uniforms.get('uRouteStyle'), [1, 0, 0, 1], 'R56 hegemony route must upload [1,0,0,1]');
    assert.equal(gl._uniforms.get('uConquest'), 0.75, 'R56 uConquest uniform must upload 0.75');
    assert.ok(gl._uniforms.get('uFogTex') !== undefined, 'R56 uFogTex sampler uniform must be bound');
    assert.ok(gl._textures.some(t => t.args.includes(gl.RGBA) || t.args.includes(gl.RGBA8)),
      'R56 renderer must upload RGBA8 fog texture');

    renderer.setRouteStyle('cognitive', 0.4);
    renderer.draw(eng, 0.016);
    assert.deepEqual(gl._uniforms.get('uRouteStyle'), [0, 0, 1, 1], 'R56 cognitive route must upload [0,0,1,1]');
    assert.equal(gl._uniforms.get('uConquest'), 0.4, 'R56 uConquest uniform must update to 0.4');
  });
});

register('T1-R57', 1, 'R57', () => {
  const dehydrate = getExport('dehydratePlanet', heartbeatMod);
  const hydrate = getExport('hydratePlanet', heartbeatMod);
  assert.equal(typeof dehydrate, 'function', 'dehydratePlanet must be exported');
  assert.equal(typeof hydrate, 'function', 'hydratePlanet must be exported');

  const eng = new NMBEngine(20261209, { m25: true });
  const rec = dehydrate(eng, 0);
  const scalarCount = measureDehydratedScalars(rec);
  assert.ok(rec && scalarCount >= 64, `R57 dehydrated planet record must have >= 64 scalars (0..47 + 48..63), got ${scalarCount}`);
  assert.ok(eng.space && (eng.space.systemRecords || eng.space.transitPool || eng.m25?.space),
    'R57 SystemRecord[32] / TransitPool[16x8] M2.5 space structures not yet wired');
});

register('T1-R58', 1, 'R58', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  startWindow1(eng, 'collection');
  for (let i = 0; i < 10; i++) stepSafe(eng, 0.1);
  const raw = eng.serialize();
  const parsed = JSON.parse(raw);
  assert.equal(parsed.m25?.m25Version, sim.M25_VERSION, 'Save must include m25Version: 1');
  const loaded = NMBEngine.safeLoad(raw);
  assert.ok(loaded && loaded.m25.enabled === true, 'safeLoad must restore M2.5 state');
  assert.equal(loaded.m25.focalChargeQ, eng.m25.focalChargeQ, 'focalChargeQ must round-trip');
});

register('T1-R59', 1, 'R59', () => {
  const eng = new NMBEngine(991133, { m25: true });
  eng.phase = 'accumulation';
  eng.lowOrbitUnlocked = false;
  eng.nearOrbitUnlocked = false;
  eng.bivouacs[0].x = 0;
  eng.bivouacs[0].y = 0;
  eng._tickOrbitalNodes(0.1);
  for (const on of eng.orbitalNodes) assert.equal(on.tethered, false, 'Pre-1c rocks must never tether');

  eng.lowOrbitUnlocked = true;
  const low = eng.orbitalNodes.find(o => !o.isNearOrbit);
  assert.ok(low, 'Need low-orbit rock');
  low.speed = 0;
  low.inclination = 0;
  low.angle = Math.PI;
  eng._tickOrbitalNodes(0.2);
  assert.equal(low.tethered, true, '1c zenith rock must tether (dot >= 0.84)');

  eng.nearOrbitUnlocked = true;
  const near = eng.orbitalNodes.find(o => o.isNearOrbit);
  assert.ok(near, 'Need near-orbit rock');
  near.speed = 0;
  near.inclination = 0;
  near.angle = Math.PI + Math.acos(0.74);
  eng._tickOrbitalNodes(0.2);
  assert.equal(near.tethered, true, '1d near-orbit rock must tether at dot >= 0.72');
});

register('T1-R60', 1, 'R60', () => {
  const { requestM25FlowGoal, stepM25FlowField, sampleM25Flow, M25_FLOW_MAX_GOALS } = sim;
  const eng = new NMBEngine(20261209, { m25: true });
  const slot = requestM25FlowGoal(eng, 'vein:test', 0.25, 0.1, false);
  assert.ok(slot >= 16 && slot < M25_FLOW_MAX_GOALS);
  const processed = stepM25FlowField(eng, 256);
  assert.ok(processed <= 256, 'BFS budget must stay <= 256 cells/tick');
  const vec = sampleM25Flow(eng, 'vein:test', 0.2, 0.1, { dx: 0, dy: 0, dist: 0 });
  assert.ok(vec && Number.isFinite(vec.dx) && Number.isFinite(vec.dy), 'sampleM25Flow must return finite vector');

  // Exercise live probes.js flow steering method wired to sampleM25Flow
  assert.equal(typeof eng._m25SteerFlow, 'function', 'R60 _m25SteerFlow must be wired on NMBEngine from probes.js');
  eng._geoGrid.fill(0.2); // ensure passable land around core
  sim.buildM25Passability(eng);
  const coreSlot = requestM25FlowGoal(eng, 'core:0', eng.bivouacs[0].x, eng.bivouacs[0].y, false, 0);
  for (let i = 0; i < 16 && !eng.m25.flow.slots[coreSlot].ready; i++) stepM25FlowField(eng, 256);
  const steered = eng._m25SteerFlow(0, eng.bivouacs[0].x + 0.08, eng.bivouacs[0].y + 0.05);
  assert.equal(steered, true, 'R60 live _m25SteerFlow must resolve a valid steering vector to core:0');
});

register('T1-R61', 1, 'R61', () => {
  assert.equal(HIVE_BASE_PALETTE.length, 16, 'R61 HIVE_BASE_PALETTE must define 16 hive colors');
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.coop = sim.initM25CoopState(16);
  const cfc = eng.m25.swarm64k.cellFactionCounts;
  const c0 = 100;
  const c1 = 101;
  cfc[c0] = 12; // faction 0 owns cell 100
  cfc[(1 << 11) + (1 << 10) + c1] = 10; // faction 1 owns cell 101
  eng.m25.coop.truceActive[1] = 1;

  const terr = buildTerrTexRG8(eng);
  assert.equal(terr.length, 64 * 48 * 2, 'R61 uTerrTex must be 64x48 RG8 (6144 bytes)');
  assert.equal(terr[c0 * 2], 0, 'Faction 0 owned cell must encode owner byte 0');
  assert.ok(terr[c0 * 2 + 1] > 0, 'Faction 0 owned cell must have positive EMA strength');
  assert.equal(terr[c1 * 2], 1 | 0x80, 'Truce faction cell must set bit 7 (0x80)');
  assert.equal(terr[200 * 2], 255, 'Unclaimed cell must encode neutral owner 255');
  assert.equal(terr[200 * 2 + 1], 0, 'Unclaimed cell must have 0 strength');

  withMockRenderer(({ renderer, gl }) => {
    renderer.draw(eng, 0.016);
    assert.ok(gl._uniforms.get('uTerrTex') !== undefined, 'R61 uTerrTex sampler must be bound');
    assert.equal(gl._uniforms.get('uHivePal')?.length, 48, 'R61 uHivePal[16] must upload 48 floats (16 RGB)');
    assert.ok(gl._textures.some(t => t.args.includes(gl.RG) || t.args.includes(gl.RG8)),
      'R61 renderer must upload 64x48 RG8 territory texture');
  });
});

register('T1-R62', 1, 'R62', () => {
  const { SWARM64K_MAX, packProbeWord, unpackProbeWord, createSwarm64kPool, spawnSwarm64kProbe, stepSwarm64k, createBlobWorkerUrl } = sim;
  assert.ok(SWARM64K_MAX >= 65535, `SWARM64K_MAX (${SWARM64K_MAX}) must be >= 65535`);
  const w = packProbeWord(5, 4, 15, 9, 3, 6, 14, 1, 1, 1, 1, 1, 13);
  const u = unpackProbeWord(w);
  assert.equal(u.role, 5);
  assert.equal(u.tier, 4);
  assert.equal(u.faction, 15);
  assert.equal(u.heading16, 13);

  const pool = createSwarm64kPool();
  assert.equal(pool.vboFloat.byteLength + pool.vboPacked.byteLength, SWARM64K_MAX * 20, 'Exact 20 B/probe zero-pack VBO');
  const id = spawnSwarm64kProbe(pool, 0.1, 0.1, 0, 0, 1, 0);
  assert.notEqual(id, sim.M25_NULL_PROBE);
  const eng = new NMBEngine(20261209, { m25: true });
  const ms = stepSwarm64k(pool, eng.m25.flow.slots, 0.1);
  assert.ok(Number.isFinite(ms) && ms >= 0);
  assert.equal(typeof createBlobWorkerUrl, 'function', 'Blob-URL worker helper must be exported');
});

register('T1-R63-R64-R70', 1, 'R63,R64,R70', () => {
  const w = sim.packProbeWord(3, 2, 1, 5, 1, 2, 12, 0, 0, 1, 0, 0, 7);
  const u = sim.unpackProbeWord(w);
  assert.equal(u.repMorph, 12, 'repChannel/repMorph 4-bit field must round-trip');
  assert.equal(LINEAGE_SCALES.length, 7, 'R70 must define 7 species lineage scale vectors');
  const sil = buildProbeSilhouetteTable();
  assert.equal(sil.pts.length, 7 * 8 * 2, 'R63/R70 silhouette table must pack 7 lineages x 8 2D points');
  assert.equal(sil.centre.length, 7 * 2, 'R63/R70 silhouette table must pack 7 facet centres');
  for (let i = 0; i < sil.pts.length; i++) {
    assert.ok(Number.isFinite(sil.pts[i]), `Silhouette point[${i}] must be finite`);
  }

  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.swarm64k.lineageOfFaction[15] = 4;
  sim.spawnSwarm64kProbe(eng.m25.swarm64k, 0.0, 0.0, 15, 3, 2, 0);
  withMockRenderer(({ renderer, gl }) => {
    renderer.draw(eng, 0.016);
    const lineages = gl._uniforms.get('uLineageOfFaction');
    assert.equal(lineages?.length, 16, 'R70 uLineageOfFaction[16] uniform must upload 16 faction slots');
    assert.equal(lineages[15], 4, 'R70 uLineageOfFaction[15] must reflect faction 15 lineage assignment');
  });
});

register('T1-R65', 1, 'R65', () => {
  const { M25_CONTACT_HARVEST_R, canContactHarvest, getQuarryRimAngle, initM25PresenceState, excavateQuarryCell } = sim;
  assert.equal(M25_CONTACT_HARVEST_R, 0.0045);
  assert.equal(canContactHarvest(0.004, 0), true);
  assert.equal(canContactHarvest(0.012, 0), false);
  assert.notEqual(getQuarryRimAngle(1), getQuarryRimAngle(2));

  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = initM25PresenceState(65535);
  const res = excavateQuarryCell(eng, eng.bivouacs[0].x, eng.bivouacs[0].y, 2);
  assert.ok(res.depth >= 2 && res.floorH >= -0.015, 'Quarry excavation must deepen and keep floor >= -0.015');
});

register('T1-R66-R67-R68', 1, 'R66,R67,R68', () => {
  const { computeSunVector, isPointNightside, applyNightsideSolarTrim } = sim;
  const s0 = computeSunVector(0, false, false);
  const sHalf = computeSunVector(180, false, false);
  assert.ok(s0.x * sHalf.x + s0.z * sHalf.z < -0.5, 'Rotating sun must advance ~180 deg in 180s');
  assert.notEqual(isPointNightside(0.5, 0, s0), isPointNightside(-0.5, 0, s0));
  assert.equal(applyNightsideSolarTrim(4.0, true, false), 3.0, '-25% nightside solar trim');

  assert.ok(BIOME_PALETTES.length >= 6, `R67 requires >= 6 seeded alien biomes (got ${BIOME_PALETTES.length})`);
  for (const bp of BIOME_PALETTES) {
    assert.equal(bp.colors?.length, 8, `Biome '${bp.name}' must define 8 RGB palette colors`);
  }

  const eng = new NMBEngine(20261209, { m25: true });
  withMockRenderer(({ renderer, gl }) => {
    renderer.setBiome(0);
    renderer.setSunAngle(0.5);
    renderer.draw(eng, 0.016);
    const pal0 = gl._uniforms.get('uBiomePal')?.slice();
    const sun0 = gl._uniforms.get('uSun')?.slice();
    assert.equal(pal0?.length, 24, 'R67 uBiomePal[8] must upload 24 floats (8 RGB colors)');
    assert.equal(sun0?.length, 3, 'R68 uSun must upload a 3-component sun vector');
    assert.ok(sun0.every(Number.isFinite), 'uSun components must be finite');

    renderer.setBiome(2);
    renderer.setSunAngle(2.5);
    renderer.draw(eng, 0.016);
    const pal2 = gl._uniforms.get('uBiomePal');
    const sun2 = gl._uniforms.get('uSun');
    assert.notDeepEqual(pal2, pal0, 'R67 switching biome must update uBiomePal uniform');
    assert.notDeepEqual(sun2, sun0, 'R68 changing sun angle must update uSun uniform');
  });
});

register('T1-R69', 1, 'R69', () => {
  const { initM25CoopState, resolveBolideImpact, advancePrecursorSpireDecode } = sim;
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.coop = initM25CoopState(16);
  const wx = eng.bivouacs[0].x > 0 ? -0.5 : 0.5;
  const wy = 0.0;
  const c = ((Math.floor(((wy + 0.85) / 1.70) * 48)) * 64) + Math.floor(((wx + 1) * 0.5) * 64);
  const gIdx = Math.min(191, ((c / 64) | 0) * 4 + 2) * 256 + Math.min(255, (c % 64) * 4 + 2);
  eng._geoGrid[gIdx] = 0.15;
  eng.m25.rockMassMu[2] = 1000;

  const b = resolveBolideImpact(eng, wx, wy, 0, 300);
  assert.equal(b.ok, true);
  assert.equal(eng.m25.rockMassMu[2], 700, 'Bolide must debit unclaimed rockMassMu');

  advancePrecursorSpireDecode(eng.m25.coop, 0, 500);
  const fin = advancePrecursorSpireDecode(eng.m25.coop, 0, 600);
  assert.equal(fin.decoded, true, 'Precursor Spire decode must complete');
});

register('T1-R71', 1, 'R71', () => {
  const { initM25CoopState, updateTruceFrontier } = sim;
  const coop = initM25CoopState(16);
  assert.equal(updateTruceFrontier(coop, 1, false, 1), true, 'Peaceful window must establish Truce');
  assert.equal(updateTruceFrontier(coop, 1, true, 1), false, 'Raid must break Truce');
  assert.equal(coop.truceHostileLock[1], 2, 'Truce break must apply 2-window hostility lock');
});

register('T1-R72-R73', 1, 'R72,R73', () => {
  withMockAudioContext((ctxs) => {
    const audio = new NMBAudio();
    audio.unlock();
    const events = ['harvest', 'melee_clash', 'ranged_shot', 'rep_complete', 'insight', 'solar_storm'];
    let maxSfxActive = 0;
    for (let i = 0; i < 30; i++) {
      audio.handleSimEvent({ type: events[i % events.length], x: (i % 5) * 0.2 - 0.4, intensity: 0.8 });
      if (Array.isArray(audio._activeVoices)) {
        maxSfxActive = Math.max(maxSfxActive, audio._activeVoices.length);
      }
    }
    assert.ok(ctxs.length >= 1, 'MockAudioContext must be instantiated');
    assert.ok(ctxs[0].peakVoices <= 14, `R73 SFX voice cap exceeded: peakVoices=${ctxs[0].peakVoices} > 14`);
    assert.ok(maxSfxActive <= 14, `R73 _activeVoices exceeded 14 (got ${maxSfxActive})`);
  });

  // R72: RLE uTerrTex Time-Lapse round-trip & ring snapshots
  const eng = new NMBEngine(20261209, { m25: true });
  startWindow1(eng, 'collection');
  for (let i = 0; i < 10; i++) stepSafe(eng, 0.1);
  eng.m25.swarm64k.cellFactionCounts[42] = 10;
  const terr = buildTerrTexRG8(eng);
  const packed = packTerrTex(terr);
  assert.equal(packed.length, TL_CELLS, 'Packed timelapse frame must have TL_CELLS bytes');
  const encoded = rleEncode(packed);
  assert.ok(encoded.length < packed.length, 'RLE encoding must compress sparse territory map');
  const decoded = rleDecode(encoded, TL_CELLS);
  assert.deepEqual(decoded, packed, 'RLE decode(encode(packed)) must round-trip identically');

  const ring = createHistoryRing({ everySec: 10 });
  assert.equal(maybeSnapshot(ring, 0, terr), true, 'First timelapse snapshot at t=0 must record');
  assert.equal(maybeSnapshot(ring, 5, terr), false, 'Snapshot before interval must be skipped');
  assert.equal(maybeSnapshot(ring, 10, terr), true, 'Second timelapse snapshot at t=10 must record');
  assert.equal(ring.frames.length, 2, 'Ring must hold 2 snapshots');
  assert.ok(historyBytes(ring) > 0, 'History ring must report positive compressed byte size');
  assert.equal(timelapseFrameAt(2, 0, 10), 0);
  assert.equal(timelapseFrameAt(2, 10, 10), 1);

  // R72: Probe-Eye Chase Cam engage, step, and release
  const cam = createChaseCam();
  const target = pickChaseTarget(eng);
  assert.ok(target, 'pickChaseTarget must select an active probe target');
  const resolved = resolveChaseTarget(eng, target);
  assert.ok(resolved && Number.isFinite(resolved.x) && Number.isFinite(resolved.y),
    'resolveChaseTarget must return finite world coordinates');
  engageChaseCam(cam, target, resolved, { camLon: 0, camLat: 0, zoom: 0.2 });
  assert.equal(cam.mode, CHASE_TRACK, 'engageChaseCam must enter tracking mode');
  const stepped = stepChaseCam(cam, 0.05, resolved);
  assert.ok(stepped && Number.isFinite(stepped.x) && Number.isFinite(stepped.y),
    'stepChaseCam must return finite camera coordinates');
  releaseChaseCam(cam);
  assert.notEqual(cam.mode, CHASE_TRACK, 'releaseChaseCam must exit tracking mode');
});

register('T1-R74-R79', 1, 'R74-R79', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.unlockSpaceSystem();
  if (eng.space.ring) eng.space.ring.closureBonusActive = true;

  // R77 / Q12 (A92-04): Under M4, space extras (Lagrange jammers, feral reef, rogue visitor) are frozen
  // until spaceFluxGate is open; verify freeze first, then open gate to test R74-R79 live.
  if (eng.m4 && eng.m4.enabled) {
    const frozenJam = eng.deployLagrangeJammer({ x: 0.2, y: 0.0, radius: 0.5, jamLagSec: 30, faction: 1 });
    assert.equal(frozenJam.ok, false, 'Q12: deployLagrangeJammer must be frozen before spaceFluxGate opens');
    assert.equal(frozenJam.reason, 'space_extras_frozen', 'Q12: expected space_extras_frozen reason');
    eng.m4.spaceFluxGate = { dysonWiredToFlux: true, starLiftingWiredToFlux: true, waveC3Green: true };
  }
  const jam = eng.deployLagrangeJammer({ x: 0.2, y: 0.0, radius: 0.5, jamLagSec: 30, faction: 1 });
  assert.equal(jam.ok, true, 'R77 deployLagrangeJammer must succeed');
  assert.equal(jam.jammer.jamLagSec, 30, 'R77 jammer must carry configured jamLagSec');
  const jamDel = eng.destroyLagrangeJammer(jam.jammerId);
  assert.equal(jamDel.ok, true, 'R77 destroyLagrangeJammer must succeed');

  // R74: Route-Specific Megastructures
  const mg1 = eng.activateMegastructure('shkadov_foundry');
  assert.equal(mg1.ok, true, 'R74 shkadov_foundry activation must succeed');
  assert.equal(eng.space.megastructure.type, 'shkadov_foundry');
  const mg2 = eng.activateMegastructure('matrioshka_shells', -1, [1]);
  assert.equal(mg2.ok, true, 'R74 matrioshka_shells activation must succeed');
  assert.equal(eng.space.megastructure.transcendentUnlocked, true);

  // R75: Magnetic Star-Lifting & Gas Giant Skimming
  const sl = eng.setStarLiftFlux(0.5);
  assert.equal(sl.ok, true, 'R75 setStarLiftFlux must succeed when unquenched');
  assert.equal(eng.space.starLift.siphonFlux, 0.5);
  assert.ok(eng.space.starLift.gasGiants.length >= 1, 'R75 unlockSpaceSystem must seed at least one gas giant');
  const ggId = eng.space.starLift.gasGiants[0].bodyId;
  const skim = eng.skimGasGiant(ggId, 100);
  assert.equal(skim.ok, true, 'R75 skimGasGiant must skim finite exotic reservoir');
  assert.ok(skim.skimmed > 0, 'R75 skimGasGiant must return positive skimmed amount');

  // R78/R79: Feral Reef & Rogue Interstellar Visitor
  const reefH = eng.harvestFeralReef();
  assert.equal(reefH.ok, true, 'R78 harvestFeralReef must succeed on active reef');
  assert.equal(eng.space.feralReef.provoked, true);
  const reefS = eng.shatterFeralReef(200);
  assert.equal(reefS.ok, true, 'R78 shatterFeralReef must succeed');
  assert.equal(reefS.active, false, 'R78 shattering reef with lethal damage must deactivate it');

  const rv = eng.spawnRogueVisitor();
  assert.equal(rv.ok, true, 'R79 spawnRogueVisitor must launch hyperbolic visitor');
  assert.equal(eng.space.rogueVisitor.state, 'transiting');
});

register('T1-R80-R81-R84-R86', 1, 'R80,R81,R84,R86', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = sim.initM25PresenceState(65535);
  sim.excavateQuarryCell(eng, eng.bivouacs[0].x, eng.bivouacs[0].y, 5);
  eng.m25.swarm64k.cellTotalCounts[10] = 6;
  eng.m25.swarm64k.contestedCells[0] = 10;
  eng.m25.swarm64k.contestedCount = 1;

  // R81: 4 Shader Diagnostic Lenses (0=off, 1=flow, 2=quarry/vents, 3=combat/contested)
  const lens0 = buildLensTexRGBA8(eng, 0);
  const lens1 = buildLensTexRGBA8(eng, 1);
  const lens2 = buildLensTexRGBA8(eng, 2);
  const lens3 = buildLensTexRGBA8(eng, 3);
  assert.equal(lens0.length, 64 * 48 * 4, 'R81 uLensTex must be 64x48 RGBA8 (12288 bytes)');
  assert.equal(lens0.reduce((s, v) => s + v, 0), 0, 'Lens mode 0 must stay empty');
  assert.ok(lens1[10 * 4 + 2] > 0, 'Lens mode 1 must encode congestion in B channel');
  assert.ok(lens2.some(v => v > 0), 'Lens mode 2 must encode quarry/trace diagnostics');
  assert.equal(lens3[10 * 4 + 2], 255, 'Lens mode 3 must mark contested cells');

  withMockRenderer(({ renderer, gl }) => {
    assert.equal(renderer.cycleLensMode(), 1);
    assert.equal(renderer.cycleLensMode(), 2);
    assert.equal(renderer.cycleLensMode(), 3);
    assert.equal(renderer.cycleLensMode(), 0);
    renderer.setLensMode(1);
    renderer.draw(eng, 0.016);
    assert.equal(gl._uniforms.get('uLensMode'), 1, 'R81 uLensMode uniform must upload active lens');
    assert.ok(gl._uniforms.get('uLensTex') !== undefined, 'R81 uLensTex sampler must be bound');
  });

  // R80: Theater Mode & Threat Ticker
  const th = createTheater();
  assert.equal(theaterView(th, false, false).pipHidden, false);
  toggleTheater(th);
  assert.equal(theaterView(th, false, false).pipHidden, true, 'R80 Theater Mode must hide PiP/HUD');
  const threats = snapshotThreats(eng);
  const chips = selectTickerChips(threats);
  assert.ok(Array.isArray(chips), 'R80 selectTickerChips must return chip array');
  if (chips.length > 0) {
    const camTarget = tickerCameraTarget(chips[0]);
    assert.ok(camTarget && Number.isFinite(camTarget.x) && Number.isFinite(camTarget.y));
  }

  // R84: Mission Chronicle SVG sparkline exporter
  const ch = createChronicle(10);
  maybeSampleChronicle(ch, 0, () => sampleChronicleFromEngine(eng));
  maybeSampleChronicle(ch, 10, () => ({ t: 10, probes: 50, planetMass: 900, territory: 0.12 }));
  addChronicleMilestone(ch, 10, 'FIRST QUARRY');
  const svg = buildChronicleSvg(ch);
  assert.ok(svg.startsWith('<svg') && svg.includes('<polyline') && !svg.includes('NaN'),
    'R84 buildChronicleSvg must produce valid SVG with sparkline polylines');

  // R86: Field Codex
  assert.ok(CODEX_ENTRIES.length > 0, 'R86 Field Codex must define entries');
  const tracker = createCodexTracker();
  const enc = detectCodexEncounters(eng);
  assert.ok(enc.includes('quarry'), 'R86 detectCodexEncounters must detect quarry encounter');
  const upd = updateCodexTracker(tracker, enc, false);
  assert.ok(upd.newIds.includes('quarry') && typeof upd.toast === 'string',
    'R86 updateCodexTracker must unlock entry and produce toast when no modal is open');
  const codexHtml = buildCodexHtml(tracker);
  assert.ok(codexHtml.includes('data-codex="quarry"'), 'R86 buildCodexHtml must render unlocked entry');
});

register('T1-R82', 1, 'R82', () => {
  const fmt = getExport('formatMutatorSeed', enginesMod);
  const parse = getExport('parseMutatorSeed', enginesMod);
  assert.equal(typeof fmt, 'function');
  assert.equal(typeof parse, 'function');

  const code = fmt(123456, ['TIDAL', 'ARCH', 'BOMB']);
  assert.equal(code, 'NMB-123456-TIDAL-ARCH-BOMB');
  const parsed = parse(code);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.seed, 123456);
  assert.deepEqual(parsed.mutators, ['TIDAL', 'ARCH', 'BOMB']);
});

register('T1-R83', 1, 'R83', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  const hasNg = (eng.m25 && ('ngCycle' in eng.m25 || 'ngPlus' in eng.m25))
    || (eng.space && 'ngCycle' in eng.space)
    || typeof eng.startNewGamePlus === 'function';
  assert.ok(hasNg, 'R83 Endless Interstellar NG+ Loop (ngCycle / startNewGamePlus) must be wired on NMBEngine');
});

register('T1-R85', 1, 'R85', () => {
  const modes = ['deuteranopia', 'protanopia', 'tritanopia'];
  assert.equal(normalizeColorblindMode(1), 'deuteranopia');
  assert.equal(normalizeColorblindMode(2), 'protanopia');
  assert.equal(normalizeColorblindMode(3), 'tritanopia');
  assert.equal(normalizeColorblindMode('unknown'), 'normal');

  const sample = [0.9, 0.25, 0.15];
  const normalRgb = applyColorblindRGB(sample, 'normal');
  assert.deepEqual(normalRgb, sample, 'Normal mode must preserve RGB unchanged');
  for (const mode of modes) {
    assert.equal(COLORBLIND_MATRICES[mode]?.length, 9, `R85 ${mode} must define 3x3 matrix`);
    const out = applyColorblindRGB(sample, mode);
    assert.ok(out.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `R85 ${mode} output must stay in [0,1]`);
    assert.notDeepEqual(out, sample, `R85 ${mode} must transform RGB palette`);
  }

  withMockRenderer(({ renderer }) => {
    const base = Array.from(renderer.applyColorblindPalette('normal').hivePal);
    for (const mode of modes) {
      const res = renderer.applyColorblindPalette(mode);
      assert.equal(res.mode, mode, `applyColorblindPalette must switch renderer mode to ${mode}`);
      assert.notDeepEqual(Array.from(res.hivePal), base, `R85 ${mode} must transform renderer uHivePal buffer`);
    }
  });
});

register('T1-R87', 1, 'R87', () => {
  const createRec = getExport('createReplayRecorder', enginesMod);
  const recInput = getExport('recordReplayInput', enginesMod);
  const validate = getExport('validateReplayPayload', enginesMod);
  assert.equal(typeof createRec, 'function');
  assert.equal(typeof recInput, 'function');
  assert.equal(typeof validate, 'function');

  const rec = createRec(424242, ['TIDAL']);
  assert.equal(recInput(rec, 10, 1, 2, 0), true);
  const json = JSON.stringify(rec);
  const res = validate(json);
  assert.equal(res.ok, true);
  assert.equal(res.data.seed, 424242);
  assert.equal(res.data.inputs.length, 1);
});

register('T1-R88', 1, 'R88', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  startWindow1(eng, 'collection');
  for (let i = 0; i < 5; i++) stepSafe(eng, 0.1);
  assert.ok(eng.m25.perf && typeof eng.m25.perf.drawCalls === 'number', 'perf telemetry object must exist');
  assert.ok(eng.m25.perf.simMs > 0, `R88 engine.m25.perf.simMs must be > 0 after step() (got ${eng.m25.perf.simMs})`);
});

register('T1-R89', 1, 'R89', () => {
  const initEng = getExport('initM25EnginesState', enginesMod);
  const seedVents = getExport('seedAbyssalThermalVents', enginesMod);
  assert.equal(typeof initEng, 'function');
  assert.equal(typeof seedVents, 'function');

  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.engines = initEng(16);
  // Guarantee at least one deep ocean patch exists in _geoGrid
  eng._geoGrid.fill(-0.25, 0, 256 * 40);
  const cnt = seedVents(eng, 12);
  assert.ok(cnt > 0 && cnt <= 12, `Expected 1..12 abyssal vents, got ${cnt}`);
  assert.equal(eng.m25.ventMu[0], 4000, 'Each vent must have 4000 finite milli-units');
});

register('T1-R90', 1, 'R90', () => {
  const { initM25CoopState, triggerRiftSeismicQuake, attemptStormSteering } = sim;
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.coop = initM25CoopState(16);
  eng.m25.thermalMu.fill(500);

  const q = triggerRiftSeismicQuake(eng, 0, 4, 10, false);
  assert.equal(q.ok, true);
  assert.equal(eng.m25.thermalMu[0], 250);
  const st = attemptStormSteering(eng.m25.coop, 0, 100, 0.4, 0);
  assert.equal(st.ok, true);
});

register('T1-R91', 1, 'R91', () => {
  const resolveEco = getExport('resolveRegionalEcotype', enginesMod);
  const stepSchism = getExport('stepRogueSchismCheck', enginesMod);
  const initEng = getExport('initM25EnginesState', enginesMod);
  assert.equal(typeof resolveEco, 'function');
  assert.equal(typeof stepSchism, 'function');

  assert.equal(resolveEco(6, false, false), 1, 'Quarry depth >= 4 -> Deep Excavator (1)');
  assert.equal(resolveEco(0, true, false), 2, 'Night cryo -> Cryo-Hardened (2)');
  assert.equal(resolveEco(0, false, true), 3, 'Abyssal marine -> Abyssal Skimmer (3)');

  const es = initEng(16);
  const s1 = stepSchism(es, 0, 0.85, 0.50, true, 4);
  assert.equal(s1.status, 'telegraph');
});

register('T1-R92', 1, 'R92', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  assert.equal(railBuilt(eng), false, 'R92 Equatorial Mass-Driver Rail must be false before construction');
  eng.m2 = eng.m2 || {};
  eng.m2.convergence = eng.m2.convergence || {};
  eng.m2.convergence.massDriverRing = { built: true, destroyed: false, hp: 100 };
  assert.equal(railBuilt(eng), true, 'R92 Equatorial Mass-Driver Rail must report built when intact');

  const segs = railSegments();
  assert.ok(Array.isArray(segs) && segs.length > 0, 'R92 railSegments must return equatorial segments');
  for (const s of segs) {
    assert.equal(s.length, 4);
    assert.equal(s[1], 0, 'Equatorial rail y0 must lie on equator');
    assert.equal(s[3], 0, 'Equatorial rail y1 must lie on equator');
  }

  // Corner PiP visibility & orthographic globe projection
  const autoZoom = GAME.m25Ux.pip.autoBelowZoom;
  assert.equal(pipVisible(autoZoom * 0.5, false, 'auto'), true, 'R92 PiP must show when zoomed in');
  assert.equal(pipVisible(autoZoom * 2.0, false, 'auto'), false, 'R92 PiP must hide when zoomed out');
  assert.equal(pipVisible(autoZoom * 0.5, true, 'auto'), false, 'E95 PiP must hide in Theater Mode');
  assert.equal(pipVisible(autoZoom * 2.0, false, 'on'), true, 'PiP userPref=on must force visible');
  assert.equal(pipVisible(autoZoom * 0.5, false, 'off'), false, 'PiP userPref=off must force hidden');

  const pr = projectGlobe(0, 0, 0, 64, 64, 50);
  assert.equal(pr.visible, true);
  assert.ok(Math.abs(pr.x - 64) < 1e-6 && Math.abs(pr.y - 64) < 1e-6);

  eng.m25.swarm64k.cellFactionCounts[24 * 64 + 32] = 12; // equator center cell
  const packed = packTerrTex(buildTerrTexRG8(eng));
  const dots = globeDots(packed, 0, 64, 64, 50, 1);
  assert.ok(dots.length >= 1, 'R92 globeDots must project owned territory cells onto mini-globe');
});

// ============================================================================
// TIER 2 — Boundary & Corner Cases (E34-E95, P6, Hostile Saves, Invariants)
// ============================================================================

register('T2-STRUCT-KEYS', 2, 'R44', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  const keyCount = Object.keys(eng).length;
  assert.ok(keyCount <= 268, `V8 Fast Properties cap exceeded: ${keyCount} > 268`);
});

register('T2-STRUCT-CYCLES', 2, 'R44', () => {
  const srcDirs = [
    path.join(REPO_ROOT, 'src'),
    path.join(REPO_ROOT, 'src/sim'),
    path.join(REPO_ROOT, 'src/sim/system')
  ];
  const files = [];
  for (const d of srcDirs) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) {
      if (f.endsWith('.js')) files.push(path.join(d, f));
    }
  }
  const graph = new Map();
  const re = /^(?:import|export)\s+[\s\S]*?from\s+['"](\.[^'"]+)['"]/gm;
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    const deps = [];
    let m;
    while ((m = re.exec(src)) !== null) {
      deps.push(path.resolve(path.dirname(file), m[1]));
    }
    graph.set(file, deps);
  }
  const visited = new Set();
  const stack = new Set();
  const cycles = [];
  function dfs(node, trail) {
    visited.add(node);
    stack.add(node);
    for (const dep of (graph.get(node) || [])) {
      if (!graph.has(dep)) continue;
      if (stack.has(dep)) {
        cycles.push([...trail, dep].map(p => path.relative(REPO_ROOT, p)).join(' -> '));
      } else if (!visited.has(dep)) {
        dfs(dep, [...trail, dep]);
      }
    }
    stack.delete(node);
  }
  for (const f of files) if (!visited.has(f)) dfs(f, [f]);
  assert.equal(cycles.length, 0, `Circular imports detected: ${cycles.join('; ')}`);
});

register('T2-P6-MASS', 2, 'P6,R50,R65,R69,R89', () => {
  const stepLeach = getExport('stepMycelialLeachBlock', enginesMod);
  const verifyLedger = getExport('verifyPlanetMassLedger', enginesMod);
  assert.equal(typeof stepLeach, 'function');
  assert.equal(typeof verifyLedger, 'function');

  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = sim.initM25PresenceState(65535);
  eng.m25.coop = sim.initM25CoopState(16);

  const traceInit = eng.m25.traceMu.reduce((s, v) => s + v, 0);
  const rockInit = eng.m25.rockMassMu.reduce((s, v) => s + v, 0);
  const M0 = traceInit;

  let inv = 0;
  inv += stepLeach(eng, 0, 0, 0, 3, 1.0, 1.0, 0.5);
  inv += stepLeach(eng, 0, 1, 1, 2, 0.8, 1.0, 0.5);

  // Bolide debits rockMassMu into veins (counted as rockIn -> veins)
  const wx = eng.bivouacs[0].x > 0 ? -0.5 : 0.5;
  const c = ((Math.floor(((0 + 0.85) / 1.70) * 48)) * 64) + Math.floor(((wx + 1) * 0.5) * 64);
  eng._geoGrid[Math.min(191, ((c / 64) | 0) * 4 + 2) * 256 + Math.min(255, (c % 64) * 4 + 2)] = 0.2;
  eng.m25.rockMassMu[2] = Math.max(eng.m25.rockMassMu[2], 1000);
  const rockBeforeBolide = eng.m25.rockMassMu[2];
  const b = sim.resolveBolideImpact(eng, wx, 0, 0, 400);
  const rockIn = b.ok ? b.depositedMu : 0;
  assert.equal(eng.m25.rockMassMu[2], rockBeforeBolide - rockIn);

  const traceNow = eng.m25.traceMu.reduce((s, v) => s + v, 0);
  const ledger = verifyLedger({ M0, rockIn, veins: rockIn, traceMu: traceNow, inventories: inv });
  assert.equal(ledger.balanced, true, `P6 mass drift detected: delta=${ledger.delta}`);
  assert.ok(rockInit >= 0);
});

register('T2-SAVE-HOSTILE', 2, 'E54,R58', () => {
  const base = new NMBEngine(424242, { m25: false });
  base.phase = 'accumulation';
  for (let i = 0; i < 15; i++) stepSafe(base, 0.1);
  const raw = JSON.parse(base.serialize());
  raw.config = { ...(raw.config || {}), m25: true };
  delete raw.m25;

  const migrated = NMBEngine.safeLoad(JSON.stringify(raw));
  assert.ok(migrated && migrated.m25.enabled === true);
  assert.equal(migrated.m25.focalChargeQ, 300, 'E54: migrated Q must be 300');

  const hostile = JSON.parse(migrated.serialize());
  hostile.m25.focalChargeQ = 999999;
  hostile.m25.traceMu[0] = -12345;
  hostile.m25.rockMassMu[0] = -999;
  hostile.resources = { common: NaN, uncommon: -5, rare: Infinity, exotic: 0, nevenite: 0 };
  const clamped = NMBEngine.safeLoad(JSON.stringify(hostile));
  assert.ok(clamped, 'safeLoad must survive hostile fields');
  assert.equal(clamped.m25.focalChargeQ, 600);
  assert.equal(clamped.m25.traceMu[0], 0);
  assert.equal(clamped.m25.rockMassMu[0], 0);
  assertAllEngineFinite(clamped, 'T2-SAVE-HOSTILE');
});

register('T2-E34-E35-E48', 2, 'E34,E35,E48', () => {
  const coop = sim.initM25CoopState(16);
  // E34: Recession aborts with 50% refund and NO CRISPR immunity
  const rec = sim.attemptPhageInjection(coop, 0, 1, 100, 100, true, false);
  assert.equal(rec.ok, false);
  assert.equal(rec.reason, 'recession');
  assert.equal(rec.refundPct, 0.5);
  assert.equal(coop.crisprUntil[1], 0, 'E34: aborted phage must not grant CRISPR immunity');

  // E35: Second injection on same tick blocked after first succeeds
  const first = sim.attemptPhageInjection(coop, 0, 2, 200, 100, false, false);
  assert.equal(first.ok, true);
  const second = sim.attemptPhageInjection(coop, 3, 2, 200, 100, false, false);
  assert.equal(second.ok, false);

  // E48: Phage IDs 12-15
  const ph = sim.packPlasmid(12, 0, 0);
  assert.equal(sim.unpackPlasmid(ph).id, 12);
});

register('T2-E36-E37', 2, 'E36,E37', () => {
  const initEng = getExport('initM25EnginesState', enginesMod);
  const attemptMig = getExport('attemptMyceliaMigration', enginesMod);
  const es = initEng(16);

  // E36: Contested bivouac skipped in favor of uncontested eligible bivouac
  const res = attemptMig(es, 0, [
    { id: 1, contested: true, hasConduit: true, massShare: 0.45 },
    { id: 2, contested: false, hasConduit: true, massShare: 0.20 }
  ], 0.1, true);
  assert.equal(res.migrated, true);
  assert.equal(res.newCoreId, 2, 'E36: must skip contested bivouac');
  assert.equal(res.lockdownDropped, true, 'E37: migration must drop Quorum Lockdown');
  assert.equal(es.myceliaExposedTicks[0], 450, 'E37: migration must apply 45s (450 ticks) Exposed');
});

register('T2-E38-E39-E40', 2, 'E38,E39,E40', () => {
  // E40: No plasmid transfer while in CHAIN
  const pr = sim.initM25PresenceState(128);
  pr.plas[1] = sim.packPlasmid(2, 0, 0);
  pr.plasTTL[1] = 60;
  assert.equal(sim.tryTransferPlasmid(pr, 1, 2, 0, true, false, false, 0.01), false, 'E40: CHAIN blocks plasmid transfer');

  // E38/E39: Chain anchor conquest & same-tick break + Whip-Sling cancel
  const eng = new NMBEngine(20261209, { m25: true });
  const api = resolveChainsApi(eng);
  assert.ok(typeof api.initChains === 'function' || api.engChains, 'E38/E39 requires src/sim/m25_chains.js or engine.m25.chains');
  assert.equal(typeof api.createChain, 'function', 'E38/E39 requires createLivingChain');
  assert.equal(typeof api.attachProbe, 'function', 'E38/E39 requires attachProbeToChain');
  assert.equal(typeof api.breakChain, 'function', 'E38/E39 requires breakLivingChain');
  assert.equal(typeof api.triggerSling, 'function', 'E38/E39 requires triggerWhipSling');
  assert.equal(typeof api.markAnchorConquered, 'function', 'E38/E39 requires markChainAnchorConquered');
  assert.equal(typeof api.stepChains, 'function', 'E38/E39 requires stepM25Chains');

  const probes = setupChainHarness(eng, api, 220);

  // E38: Anchor conquest breaks chain at k=0 with 0 orphan CHAIN probes
  const slot1 = api.createChain(eng, 0, 0, 0, -1, 0, 1, -1);
  assert.ok(typeof slot1 === 'number' && slot1 >= 0, `E38: chain creation must return slot >= 0, got ${slot1}`);
  for (let i = 0; i < 100; i++) {
    assert.equal(api.attachProbe(eng, slot1, probes[i]), true, `E38: attachProbe(${slot1}, ${probes[i]}) must succeed`);
  }
  assert.equal(eng.m25.chains.totalChainProbes, 100, 'E38: 100 probes must be attached before break');
  const brk1 = api.breakChain(eng, slot1, 0);
  assert.equal(brk1?.broken, true, 'E38: anchor break at k=0 must return broken === true');
  assert.equal(eng.m25.chains.totalChainProbes, 0, 'E38: 0 totalChainProbes allowed after anchor conquest break');
  if (typeof api.countOrphans === 'function') {
    assert.equal(api.countOrphans(eng), 0, 'E38: 0 orphan CHAIN probes allowed after anchor conquest break');
  }

  // E39: Same-tick anchor break + Whip-Sling cancels sling with cooldown unspent
  const slot2 = api.createChain(eng, 0, 0.1, 0.1, -1, 0, 1, -1);
  assert.ok(typeof slot2 === 'number' && slot2 >= 0, `E39: second chain creation must return slot >= 0, got ${slot2}`);
  for (let i = 100; i < 200; i++) {
    assert.equal(api.attachProbe(eng, slot2, probes[i]), true, `E39: attachProbe(${slot2}, ${probes[i]}) must succeed`);
  }
  assert.ok(eng.m25.chains.linkCount[slot2] >= 96, `E39: slot2 must have >= 96 links, got ${eng.m25.chains.linkCount[slot2]}`);
  assert.equal(api.triggerSling(eng, slot2), true, 'E39: triggerWhipSling must start charging on >= 96 links');
  assert.equal(eng.m25.chains.slingCharging[slot2], 1, 'E39: slingCharging[slot2] must be 1 before same-tick anchor break');

  api.markAnchorConquered(eng.m25.chains, slot2);
  api.stepChains(eng, 0.1);
  assert.equal(eng.m25.chains.active[slot2], 0, 'E39: conquered anchor must break chain on same tick');
  assert.equal(eng.m25.chains.slingCharging[slot2], 0, 'E39: anchor break must cancel Whip-Sling charge');
  assert.equal(eng.m25.chains.slingCd[slot2], 0, 'E39: cancelled Whip-Sling must leave slingCd unspent');
  assert.equal(api.triggerSling(eng, slot2), false, 'E39: triggerWhipSling on broken chain must return false');
  assert.equal(eng.m25.chains.totalChainProbes, 0, 'E39: totalChainProbes must be 0 after break');
  if (typeof api.countOrphans === 'function') {
    assert.equal(api.countOrphans(eng), 0, 'E39: 0 orphan CHAIN probes allowed after break');
  }
});

register('T2-E42-E60-E61', 2, 'E42,E60,E61', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = sim.initM25PresenceState(65535);
  const wx = eng.bivouacs[0].x;
  const wy = eng.bivouacs[0].y;
  const c = sim.worldToFlowCell(wx, wy);
  const gIdx = Math.min(191, ((c / 64) | 0) * 4 + 2) * 256 + Math.min(255, (c % 64) * 4 + 2);
  eng._geoGrid[gIdx] = -0.01;

  let res;
  for (let i = 0; i < 25; i++) res = sim.excavateQuarryCell(eng, wx, wy, 1);
  assert.equal(res.depth, 15, 'E42: quarry nibble must clamp at 15');
  assert.ok(res.floorH >= -0.015, `E60: coastal quarry floor (${res.floorH}) must stay >= -0.015`);

  const angles = new Set();
  for (let i = 0; i < 16; i++) angles.add(sim.getQuarryRimAngle(i));
  assert.ok(angles.size >= 12, 'E61: hash rim angles must distribute probes around rim');
});

register('T2-E43-E47-E49', 2, 'E43,E45,E46,E47,E49', () => {
  // E49: Phage refused cleanly on dehydrated planet
  const coop = sim.initM25CoopState(16);
  const res = sim.attemptPhageInjection(coop, 0, 1, 100, 100, false, true);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'dehydrated');

  // E43/E45/E46/E47: Space Avatar transfer lag, Corsair ring cut, Cradle Consumed guard, Siege-Monolith ring guard
  const eng = new NMBEngine(20261209, { m25: true });
  eng.unlockSpaceSystem();

  // E43: Avatar transfer keeps bodyId on origin until arrivalTick with light-speed delay
  const otherBody = eng.space.bodies.find(b => b.id !== 0);
  assert.ok(otherBody, 'E43 requires at least one non-home body in space.bodies');
  const xfer = eng.avatarTransfer(otherBody.id);
  assert.equal(xfer.ok, true, 'E43 avatarTransfer must succeed');
  assert.equal(eng.space.avatar.bodyId, 0, 'E43 avatar.bodyId must stay on origin while in transit');
  assert.equal(eng.space.avatar.phase, 1, 'E43 avatar.phase must be 1 (in transit)');
  assert.ok(xfer.arrivalTick > xfer.departTick, 'E43 arrivalTick must exceed departTick');

  // E45: Severing Dyson Ring arc reduces arcFrac and drops closure bonus
  eng.space.ring.arcFrac = 0.90;
  eng.space.ring.closureBonusActive = true;
  eng.severDysonRingArc(0.05);
  assert.ok(eng.space.ring.arcFrac < 0.90, 'E45 severDysonRingArc must reduce arcFrac');
  assert.equal(eng.space.ring.closureBonusActive, false, 'E45 severDysonRingArc must drop closure bonus');

  // E46: Cradle 'consumed' blocked while Space Avatar is stationed on Home World (bodyId === 0)
  eng.space.ring.arcFrac = 0.60;
  eng.space.avatar.bodyId = 0;
  const cradleRes = eng.chooseCradleFate('consumed');
  assert.equal(cradleRes.ok, false, 'E46 chooseCradleFate("consumed") must fail while Avatar is on Home');
  assert.equal(cradleRes.reason, 'avatar_on_home');

  // E47: Siege-Monolith (aspect 3) blocked when active ringArc > 0, falling back cleanly to Pharos (2)
  const imp = eng.imprintOrbitalAspect(0, 3);
  assert.equal(imp.ok, true, 'E47 imprintOrbitalAspect must return ok:true with clean fallback');
  assert.equal(imp.blockedSiegeMonolith, true, 'E47 Siege-Monolith must be flagged blocked when ringArc > 0');
  assert.equal(imp.orbitalAspect, 2, 'E47 blocked Siege-Monolith must fall back to Pharos (2)');
});

register('T2-E50-E53', 2, 'E50,E51,E52,E53', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = sim.initM25PresenceState(65535);
  sim.rebuildDoctrineDistanceField(eng, 0, [{ x: 0, y: 0 }]);

  // E50: Rapid doctrine clicks overwrite docPending & wvCount <= 4
  sim.emitDoctrineWave(eng, 0, 8, 100);
  sim.emitDoctrineWave(eng, 0, 1, 105);
  sim.emitDoctrineWave(eng, 0, 2, 110);
  assert.equal(eng.m25.presence.docPending[0], 2, 'E50: rapid click overwrites docPending');
  assert.ok(eng.m25.presence.wvCount[0] <= 4);

  // E51: Over-cap Gamble loss force-reabsorbs Avatar with 0 Imprint
  const coop = sim.initM25CoopState(16);
  coop.avAlive[0] = 1;
  coop.avBornTick[0] = 0;
  assert.equal(sim.reabsorbAvatar(coop, 0, 5000, true).imprintGain, 0, 'E51: forced reabsorb yields 0 Imprint');

  // E52: Isolated MK-IV Conservative -> Seed, Bold -> Fidelity cliff
  const sC = sim.openCooperativeAssembly(coop, 0, 10, 4, 0, 10);
  assert.equal(sim.resolveAssemblyTimeout(coop, sC, 900).action, 'seed');
  const sB = sim.openCooperativeAssembly(coop, 0, 11, 4, 2, 10);
  const outB = sim.resolveAssemblyTimeout(coop, sB, 900);
  assert.equal(outB.action, 'bold_solo');
  assert.ok(outB.fidelityDelta < -0.4);

  // E53: Q == 0 forces FC release with 6s (60-tick) tail
  eng.m25.presence.fcActive[0] = 1;
  eng.m25.presence.fcQ[0] = 2;
  const t = sim.stepFocalCoherenceTick(eng, 0, 0, 0.01, false);
  assert.equal(t.Q, 0);
  assert.equal(eng.m25.presence.fcActive[0], 0);
  assert.equal(eng.m25.presence.fcTailTicks[0], 60);
});

register('T2-E56-E58', 2, 'E56,E57,E58', () => {
  const eng = new NMBEngine(991133, { m25: true });
  eng.phase = 'accumulation';
  eng.lowOrbitUnlocked = true;
  eng.bivouacs[0].x = 0;
  eng.bivouacs[0].y = 0;
  const rock = eng.orbitalNodes.find(o => !o.isNearOrbit);
  rock.speed = 0;
  rock.inclination = 0;
  rock.angle = Math.PI;
  eng._tickOrbitalNodes(0.1);
  assert.equal(rock.tethered, true);
  // E56 hysteresis: stays locked at dot = 0.82
  rock.angle = Math.PI + Math.acos(0.82);
  eng._tickOrbitalNodes(0.1);
  assert.equal(rock.tethered, true, 'E56: must remain tethered in hysteresis band');
  rock.angle = Math.PI + Math.acos(0.75);
  eng._tickOrbitalNodes(0.1);
  assert.equal(rock.tethered, false, 'E56: must detach below 0.80');

  // E57: Disconnected island marks M25_UNREACHABLE
  eng._geoGrid.fill(-0.2); // all ocean
  sim.buildM25Passability(eng);
  const slot = sim.requestM25FlowGoal(eng, 'island:test', 0.0, 0.0, false);
  for (let i = 0; i < 64 && !eng.m25.flow.slots[slot].ready; i++) sim.stepM25FlowField(eng, 256);
  const distArr = eng.m25.flow.slots[slot].dists;
  assert.equal(distArr[0], sim.M25_UNREACHABLE, 'E57: unreachable cell must be 0xFFFF');

  // E58: Unexplored fog R channel masks territory/conversion overlays and renderer binds both uFogTex & uTerrTex
  eng.m25.presence = sim.initM25PresenceState(65535);
  eng.m25.swarm64k.cellFactionCounts[0] = 12;
  eng.m25.swarm64k.cellTotalCounts[0] = 12;
  eng.fog.fill(0);
  const fogHidden = buildFogTexRGBA8(eng);
  assert.equal(fogHidden[0], 0, 'E58: unexplored cell fog R channel must be 0');
  assert.equal(fogHidden[2], 0, 'E58: unexplored cell conversion B channel must be masked to 0');
  const terrRaw = buildTerrTexRG8(eng);
  assert.equal(terrRaw[0], 0, 'E58: uTerrTex tracks raw faction ownership independently');
  eng.fog[0] = 1;
  const fogRevealed = buildFogTexRGBA8(eng);
  assert.equal(fogRevealed[0], 255, 'E58: explored cell fog R channel must be 255');
  assert.ok(fogRevealed[2] > 0, 'E58: explored cell reveals conversion B channel');
  withMockRenderer(({ renderer, gl }) => {
    renderer.draw(eng, 0.016);
    const fogUnit = gl._uniforms.get('uFogTex');
    const terrUnit = gl._uniforms.get('uTerrTex');
    assert.ok(typeof fogUnit === 'number' && typeof terrUnit === 'number' && fogUnit !== terrUnit,
      'E58: renderer must bind uFogTex and uTerrTex to distinct texture units');
  });
});

register('T2-E59-CAP', 2, 'E59,E1', () => {
  const pool = sim.createSwarm64kPool();
  pool.activeHives = 4;
  const quota = sim.getFactionSlotQuota(pool);
  for (let i = 0; i < quota + 50; i++) {
    sim.spawnSwarm64kProbe(pool, 0, 0, 0, 0, 0, 0);
  }
  assert.ok(pool.activeCount <= quota + (sim.SWARM64K_MAX % 4), 'Faction 0 must not exceed quota');

  // E59: Step two identical swarm64k pools (renderStride=1 vs renderStride=2) and assert identical sim output
  const eng = new NMBEngine(20261209, { m25: true });
  sim.requestM25FlowGoal(eng, 'core:0', 0, 0, false, 0);
  for (let i = 0; i < 8; i++) sim.stepM25FlowField(eng, 256);

  const poolA = sim.createSwarm64kPool();
  const poolB = sim.createSwarm64kPool();
  poolA.activeHives = 2;
  poolB.activeHives = 2;
  for (let i = 0; i < 512; i++) {
    const px = ((i * 0.6180339) % 1) * 1.8 - 0.9;
    const py = ((i * 0.3819660) % 1) * 1.4 - 0.7;
    sim.spawnSwarm64kProbe(poolA, px, py, i & 1, i % 6, i % 5, 0);
    sim.spawnSwarm64kProbe(poolB, px, py, i & 1, i % 6, i % 5, 0);
  }
  poolA.renderStride = 1;
  poolB.renderStride = 2;
  for (let t = 0; t < 5; t++) {
    sim.stepSwarm64k(poolA, eng.m25.flow.slots, 0.1);
    sim.stepSwarm64k(poolB, eng.m25.flow.slots, 0.1);
  }
  assert.equal(poolA.activeCount, poolB.activeCount, 'E59: renderStride=2 must not alter activeCount');
  const hashA = hashTypedArrays(poolA.vboFloat, poolA.vboPacked, poolA.activeCount);
  const hashB = hashTypedArrays(poolB.vboFloat, poolB.vboPacked, poolB.activeCount);
  assert.equal(hashA, hashB, `E59: renderStride=2 mutated sim output (${hashA} !== ${hashB})`);
});

register('T2-E64-E68', 2, 'E64,E65,E67', () => {
  assert.equal(sim.applyNightsideSolarTrim(1.05, true, false), 1.0, 'E64: Core Energy >= 1.0 E/s');
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.coop = sim.initM25CoopState(16);
  assert.equal(sim.resolveBolideImpact(eng, eng.bivouacs[0].x, eng.bivouacs[0].y, 0, 200).reason, 'core_excluded', 'E65: Core excluded');

  // Ocean rejection
  const wx = eng.bivouacs[0].x > 0 ? -0.5 : 0.5;
  const c = ((Math.floor(((0 + 0.85) / 1.70) * 48)) * 64) + Math.floor(((wx + 1) * 0.5) * 64);
  eng._geoGrid[Math.min(191, ((c / 64) | 0) * 4 + 2) * 256 + Math.min(255, (c % 64) * 4 + 2)] = -0.10;
  assert.equal(sim.resolveBolideImpact(eng, wx, 0, 0, 200).reason, 'ocean_excluded', 'E65: ocean rejected');

  // E67: Truce break locks 2 windows
  sim.updateTruceFrontier(eng.m25.coop, 1, false, 1);
  sim.updateTruceFrontier(eng.m25.coop, 1, true, 1);
  assert.equal(eng.m25.coop.truceHostileLock[1], 2);
});

register('T2-E71-E84', 2, 'E71,E80,E82,E84', () => {
  // E71: Audio mute/blur 30ms anti-click ramp & zero leaked voices while muted
  withMockAudioContext((ctxs) => {
    const audio = new NMBAudio();
    audio.unlock();
    audio.handleSimEvent({ type: 'harvest', x: 0, intensity: 0.6 });
    audio.setMuted(true);
    assert.ok(ctxs.length >= 1, 'MockAudioContext must be instantiated');
    const masterRamps = audio.masterGain?.gain?.ramps || [];
    const has30msMuteRamp = masterRamps.some(
      (r) => r.v === 0 && ((r.op === 'target' && r.tc >= 0.03) || (r.op === 'linear' && (r.t - ctxs[0].currentTime) >= 0.03))
    );
    assert.ok(has30msMuteRamp, 'E71: setMuted(true) must schedule >= 30ms anti-click ramp to 0 on masterGain');
    const voicesAtMute = ctxs[0].activeVoices;
    audio.handleSimEvent({ type: 'melee_clash', x: 0.1, intensity: 0.9 });
    assert.ok(ctxs[0].activeVoices <= voicesAtMute,
      `E71: zero leaked voices allowed when muted (${ctxs[0].activeVoices} > ${voicesAtMute})`);
    audio.setMuted(false);
  });

  // E80: Malformed mutator falls back cleanly
  const parse = getExport('parseMutatorSeed', enginesMod);
  assert.equal(typeof parse, 'function');
  const bad = parse('NMB-12345-BOGUS');
  assert.equal(bad.valid, false);
  assert.deepEqual(bad.mutators, []);

  // E82: NG+ Transit Drift clamped inside hardClampAbs
  const eng = new NMBEngine(20261209, { m25: true });
  const driftFn = getExport('computeNgPlusTransitDrift', enginesMod)
    || getExport('applyNgPlusTransitDrift', enginesMod)
    || (typeof eng.startNewGamePlus === 'function' ? eng.startNewGamePlus.bind(eng) : undefined);
  assert.equal(typeof driftFn, 'function',
    'E82: NG+ Transit Drift helper (computeNgPlusTransitDrift / startNewGamePlus) not yet wired');
  const driftRes = driftFn(20261209, 99);
  if (driftRes && typeof driftRes === 'object') {
    for (const [k, v] of Object.entries(driftRes)) {
      if (typeof v === 'number') {
        assert.ok(Number.isFinite(v), `E82: NG+ drift field '${k}' must remain finite`);
      }
    }
  }

  // E84: Short chronicle (0-sample and 1-sample) SVG sparkline exporter renders finite baseline without NaN
  const chEmpty = createChronicle(10);
  const svgEmpty = buildChronicleSvg(chEmpty);
  assert.ok(svgEmpty.startsWith('<svg') && svgEmpty.includes('<polyline') && !svgEmpty.includes('NaN'),
    'E84: 0-sample chronicle SVG must render flat baseline without NaN');
  maybeSampleChronicle(chEmpty, 0, () => sampleChronicleFromEngine(eng));
  const svgSingle = buildChronicleSvg(chEmpty);
  assert.ok(svgSingle.startsWith('<svg') && svgSingle.includes('<polyline') && !svgSingle.includes('NaN'),
    'E84: 1-sample short chronicle SVG must render valid sparklines without NaN');
  const card = buildChronicleCard(chEmpty, eng);
  assert.equal(card.kind, 'nmb-mission-chronicle');
  assert.equal(card.samples.length, 1);
});

register('T2-E87-E94', 2, 'E87,E90,E91,E92,E93,E94', () => {
  const validate = getExport('validateReplayPayload', enginesMod);
  const initEng = getExport('initM25EnginesState', enginesMod);
  const seedVents = getExport('seedAbyssalThermalVents', enginesMod);
  const stepSchism = getExport('stepRogueSchismCheck', enginesMod);

  // E87: Older m25Version rejected
  const badVer = validate(JSON.stringify({ m25Version: 0, seed: 1, inputs: [] }));
  assert.equal(badVer.ok, false);
  assert.equal(badVer.reason, 'version_mismatch');

  // E90: Dry/landlocked seed skips vents cleanly
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.engines = initEng(16);
  eng._geoGrid.fill(0.25);
  assert.equal(seedVents(eng, 12), 0, 'E90: dry seed must yield 0 vents without stalling');

  // E91 & E92: Rift quake Core guard & storm steering refractory
  eng.m25.coop = sim.initM25CoopState(16);
  eng.m25.thermalMu.fill(500);
  assert.equal(sim.triggerRiftSeismicQuake(eng, 0, 4, 10, true).reason, 'core_protected');
  assert.equal(sim.attemptStormSteering(eng.m25.coop, 0, 100, 0.4, 0).ok, true);
  assert.equal(sim.attemptStormSteering(eng.m25.coop, 0, 200, 0.4, 0).reason, 'refractory');

  // E93 & E94: Schism re-anchor cancels cleanly; 16-hive cap blocks split
  stepSchism(eng.m25.engines, 0, 0.85, 0.50, true, 4);
  assert.equal(stepSchism(eng.m25.engines, 0, 0.50, 0.80, true, 4).status, 'anchored', 'E93: re-anchor resets timer');
  eng.m25.engines.schismTimer[0] = 599;
  const capped = stepSchism(eng.m25.engines, 0, 0.85, 0.50, true, 16);
  assert.notEqual(capped.status, 'split', 'E94: 16-hive cap must block schism split');
});

// ============================================================================
// TIER 3 — Cross-Feature Combinations
// ============================================================================

register('T3-SWARM-FLOW-QUARRY', 3, 'R50,R60,R62,R65,P6', () => {
  const stepLeach = getExport('stepMycelialLeachBlock', enginesMod);
  const verifyLedger = getExport('verifyPlanetMassLedger', enginesMod);
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = sim.initM25PresenceState(sim.SWARM64K_MAX);
  sim.requestM25FlowGoal(eng, 'core:0', 0, 0, false, 0);
  for (let i = 0; i < 8; i++) sim.stepM25FlowField(eng, 256);

  const pool = sim.createSwarm64kPool();
  pool.activeHives = 2;
  for (let i = 0; i < 2000; i++) {
    sim.spawnSwarm64kProbe(pool, ((i * 0.618) % 1) * 2 - 1, ((i * 0.381) % 1) - 0.5, i & 1, i % 6, i % 5, 0);
  }
  const traceBefore = eng.m25.traceMu.reduce((s, v) => s + v, 0);
  const leached = stepLeach(eng, 0, 0, 0, 3, 1.0, 1.0, 0.5);
  sim.excavateQuarryCell(eng, eng.bivouacs[0].x, eng.bivouacs[0].y, 2);
  const ms = sim.stepSwarm64k(pool, eng.m25.flow.slots, 0.1);
  assert.ok(Number.isFinite(ms) && ms >= 0);

  const traceAfter = eng.m25.traceMu.reduce((s, v) => s + v, 0);
  const chk = verifyLedger({ M0: traceBefore, traceMu: traceAfter, inventories: leached });
  assert.equal(chk.balanced, true, `Combined flow+quarry+leach mass drift: ${chk.delta}`);
});

register('T3-DOCTRINE-FC-AVATAR', 3, 'R45,R46,R47,R49', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  eng.m25.presence = sim.initM25PresenceState(65535);
  sim.rebuildDoctrineDistanceField(eng, 0, [{ x: 0, y: 0 }]);
  const w = sim.emitDoctrineWave(eng, 0, 5, 100);
  assert.equal(w.emitted, true);

  eng.m25.presence.fcActive[0] = 1;
  eng.m25.presence.fcRadius[0] = 0.22;
  eng.m25.presence.fcQ[0] = 200;
  const fc = sim.stepFocalCoherenceTick(eng, 0, 0, 0.05, false);
  const bw = sim.computeUnifiedBandwidth(0.25, true, 0.22, 0.15, true, false);
  assert.ok(fc.Q < 200 && bw.U > 1.0 && Math.abs(bw.s - 1 / bw.U) < 1e-6);
});

register('T3-COOP-CHAIN-PHAGE', 3, 'R48,R52,R53,R55', () => {
  const eng = new NMBEngine(20261209, { m25: true });
  const api = resolveChainsApi(eng);
  assert.ok(typeof api.initChains === 'function' || api.engChains, 'T3-COOP-CHAIN-PHAGE requires src/sim/m25_chains.js or engine.m25.chains');
  assert.equal(typeof api.createChain, 'function', 'T3-COOP-CHAIN-PHAGE requires createLivingChain');
  assert.equal(typeof api.attachProbe, 'function', 'T3-COOP-CHAIN-PHAGE requires attachProbeToChain');
  assert.equal(typeof api.breakChain, 'function', 'T3-COOP-CHAIN-PHAGE requires breakLivingChain');

  const probes = setupChainHarness(eng, api, 120);
  const chainSlot = api.createChain(eng, 0, 0, 0, -1, 0, 1, -1);
  assert.ok(typeof chainSlot === 'number' && chainSlot >= 0, `Combined chain creation must return slot >= 0, got ${chainSlot}`);
  for (let i = 0; i < 100; i++) {
    assert.equal(api.attachProbe(eng, chainSlot, probes[i]), true, `Combined attachProbe(${chainSlot}, ${probes[i]}) must succeed`);
  }
  assert.ok(eng.m25.chains.totalChainProbes > 0, 'totalChainProbes must be > 0 after attaching probes');
  const brk = api.breakChain(eng, chainSlot, 0);
  assert.equal(brk?.broken, true, 'Combined breakLivingChain at k=0 must return broken === true');
  assert.equal(eng.m25.chains.totalChainProbes, 0, 'totalChainProbes must be 0 after break');
  if (typeof api.countOrphans === 'function') {
    assert.equal(api.countOrphans(eng), 0, '0 orphan chain probes after break');
  }

  const pr = sim.initM25PresenceState(1024);
  const coop = sim.initM25CoopState(16);
  const slot = sim.openCooperativeAssembly(coop, 0, 1, 3, 0, 10);
  sim.contributeAssemblyHelper(coop, slot, 2, true);
  sim.stepQuorumLockdownNode(pr, 0, 12, 10);
  pr.plas[1] = sim.packPlasmid(2, 0, 0);
  pr.plasTTL[1] = 60;
  assert.equal(sim.tryTransferPlasmid(pr, 1, 2, 0, true, false, false, 0.01), false, 'E40 in combined test');
});

register('T3-MUTATOR-OCEAN-ECOTYPE', 3, 'R68,R82,R89,R91', () => {
  const parse = getExport('parseMutatorSeed', enginesMod);
  const initEng = getExport('initM25EnginesState', enginesMod);
  const seedVents = getExport('seedAbyssalThermalVents', enginesMod);
  const resolveEco = getExport('resolveRegionalEcotype', enginesMod);

  const parsed = parse('NMB-777777-TIDAL-ARCH');
  assert.equal(parsed.valid, true);
  const eng = new NMBEngine(parsed.seed, { m25: true });
  eng.m25.engines = initEng(16);
  eng._geoGrid.fill(-0.22, 0, 256 * 30);
  const vents = seedVents(eng, 12);
  assert.ok(vents > 0);
  const sun = sim.computeSunVector(90, false, false);
  const night = sim.isPointNightside(-0.5, 0, sun);
  const eco = resolveEco(0, night, true);
  assert.equal(eco, 3, 'Abyssal marine ecotype takes precedence');
});

register('T3-SPACE-DEHYDRATE-NGPLUS', 3, 'R57,R74-R79,R83', () => {
  const dehydrate = getExport('dehydratePlanet', heartbeatMod);
  const eng = new NMBEngine(20261209, { m25: true });
  const rec = dehydrate(eng, 0);
  const scalarCount = measureDehydratedScalars(rec);
  assert.ok(rec && scalarCount >= 64, `Requires >= 64-scalar planet record (got ${scalarCount})`);
  assert.ok(typeof eng.startNewGamePlus === 'function' || (eng.m25 && 'ngCycle' in eng.m25),
    'Requires R83 NG+ transition wired on NMBEngine');
});

register('T3-REPLAY-DETERMINISM', 3, 'R87', () => {
  function runShort(seed) {
    const e = new NMBEngine(seed, { ...GAME.presets.standard, m25: true });
    startWindow1(e, 'collection');
    for (let i = 0; i < 60; i++) stepSafe(e, 0.1);
    return JSON.stringify({
      t: e.time,
      res: Math.round(sumResources(e.resources) * 1000),
      en: Math.round(e.energy * 1000),
      probes: e.playerProbeCount,
      q: e.m25.focalChargeQ,
      worldRng: e.rng.world.getState()
    });
  }
  const h1 = runShort(20261209);
  const h2 = runShort(20261209);
  assert.equal(h1, h2, 'Two identical M2.5 runs must be bit-identical');
});

register('T3-BUNDLE-CONTRACTE', 3, 'Contract-E', () => {
  if (!cliBundle) {
    // Verify build_v2_bundle.py BUNDLE_ORDER includes M2.5 sim modules when no --bundle path is supplied
    const builderSrc = readSource('tools/build_v2_bundle.py');
    assert.ok(/src\/sim\/m25\.js/.test(builderSrc) && /src\/sim\/swarm64k\.js/.test(builderSrc),
      'tools/build_v2_bundle.py BUNDLE_ORDER must include M2.5 modules (m25.js, swarm64k.js, etc.)');
    return;
  }
  assert.ok(fs.existsSync(cliBundle), `Bundle file not found: ${cliBundle}`);
  const html = fs.readFileSync(cliBundle, 'utf8');
  assert.ok(!/<script[^>]+type=["']module["']/i.test(html), 'Contract E: zero <script type="module"> allowed');
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/i.test(html), 'Contract E: zero external network URLs allowed');
});

// ============================================================================
// TIER 4 — Real-World Perf Gates, 5-Bot Parity & Live-Loop Playthrough
// ============================================================================

function runSwarmPerfGate(targetProbes) {
  const { SWARM64K_MAX, createSwarm64kPool, spawnSwarm64kProbe, stepSwarm64k, requestM25FlowGoal, stepM25FlowField } = sim;
  assert.ok(SWARM64K_MAX >= targetProbes, `SWARM64K_MAX (${SWARM64K_MAX}) < required ${targetProbes} probes`);

  function runOnce() {
    const eng = new NMBEngine(20261209, { m25: true });
    requestM25FlowGoal(eng, 'core:0', 0, 0, false, 0);
    for (let i = 0; i < 16; i++) stepM25FlowField(eng, 256);

    const pool = createSwarm64kPool();
    pool.activeHives = 2;
    if ('halfRateParity' in pool) pool.halfRateParity = true;

    const half = (targetProbes / 2) | 0;
    for (let i = 0; i < half; i++) {
      spawnSwarm64kProbe(pool, ((i * 0.6180339887) % 1) * 2 - 1, (((i * 0.3819660113) % 1) - 0.5) * 1.5, 0, i % 6, i % 5, 0);
    }
    for (let i = 0; i < half; i++) {
      spawnSwarm64kProbe(pool, ((i * 0.7548776662) % 1) * 2 - 1, (((i * 0.5698402910) % 1) - 0.5) * 1.5, 1, i % 6, i % 5, 0);
    }
    assert.ok(pool.activeCount >= targetProbes - 2, `Expected ~${targetProbes} probes, got ${pool.activeCount}`);

    // Warmup JIT
    for (let t = 0; t < 40; t++) stepSwarm64k(pool, eng.m25.flow.slots, 0.1);

    const verifyLedger = getExport('verifyPlanetMassLedger', enginesMod);
    const traceBefore = eng.m25.traceMu.reduce((s, v) => s + v, 0);
    const rockBefore = eng.m25.rockMassMu.reduce((s, v) => s + v, 0);

    const STEPS = 6000;
    const times = new Float64Array(STEPS);
    for (let t = 0; t < STEPS; t++) {
      times[t] = stepSwarm64k(pool, eng.m25.flow.slots, 0.1);
    }

    const traceAfter = eng.m25.traceMu.reduce((s, v) => s + v, 0);
    const rockAfter = eng.m25.rockMassMu.reduce((s, v) => s + v, 0);
    assert.equal(traceAfter, traceBefore, `P6: traceMu mass drift across ${STEPS} steps (${traceAfter - traceBefore})`);
    assert.equal(rockAfter, rockBefore, `P6: rockMassMu mass drift across ${STEPS} steps (${rockAfter - rockBefore})`);
    if (typeof verifyLedger === 'function') {
      const chk = verifyLedger({ M0: traceBefore, traceMu: traceAfter, inventories: 0 });
      assert.equal(chk.balanced, true, `P6: verifyPlanetMassLedger drift=${chk.delta}`);
    }

    times.sort();
    const p50 = times[(STEPS * 0.50) | 0];
    const p99 = times[(STEPS * 0.99) | 0];
    const hash = hashTypedArrays(pool.vboFloat, pool.vboPacked, pool.activeCount);
    return { p50, p99, hash, activeCount: pool.activeCount, casualties: pool.totalCasualties };
  }

  const r1 = runOnce();
  const r2 = runOnce();
  assert.equal(r1.hash, r2.hash, `Determinism mismatch across 2 runs (${r1.hash} !== ${r2.hash})`);
  assert.ok(r1.p50 < 1.6, `p50=${r1.p50.toFixed(3)}ms exceeds 1.6 ms budget`);
  assert.ok(r1.p99 < 2.0, `p99=${r1.p99.toFixed(3)}ms exceeds 2.0 ms budget`);
  return `probes=${r1.activeCount} p50=${r1.p50.toFixed(3)}ms p99=${r1.p99.toFixed(3)}ms massDrift=0 hash=${r1.hash}`;
}

register('T4-PERF-65K', 4, 'R62,A51', () => {
  return runSwarmPerfGate(65535);
});

register('T4-PERF-262K', 4, 'R62,ProbeMax', () => {
  return runSwarmPerfGate(262144);
});

// A45 option A: 4 reactive bots + B5 Hands-Off. Bots read only public engine state (threats, resources,
// phase, window) and choose directives, drafts, doctrine and pings from it. Score = mean of end-of-window
// snapshots over W7-W10 (R44); median over the pooled PARITY_SEEDS x PARITY_PHASES runs per bot. Bounds are A45's and are not tuned here.
const PARITY_SEEDS = [20261209, 20261211, 20261213, 20261217, 20261219];
const PARITY_BOTS = ['Aggro', 'Eco', 'Cog', 'Mixed', 'B5_HandsOff'];
// A45 (Administrator 2026-12-11): each seed runs at PARITY_PHASES action-phase offsets and the runs are pooled,
// so the APM comparison measures input rate, not which tick an input lands on. Bounds are unchanged.
const PARITY_PHASES = 4;
const PARITY_DRAFT_WEIGHTS = {
  Aggro: { combatMult: 38, soldierCombatMult: 42, surrenderBonus: 30, salvageBonus: 22, repMult: 22, speedBonus: 16, addBivouac: 20, energyDrainCut: 18 },
  Eco: { harvestFlat: 40, haulMult: 42, haulCapFlat: 30, bonusSlots: 26, orbitMult: 32, ventMult: 22, energyDrainCut: 24, repMult: 28, addCaches: 24 },
  Cog: { xpGainMult: 44, xpRelayMult: 40, revBonus: 40, capacityFlat: 34, fidelityFlat: 32, addBivouac: 32, improvBonus: 28, spawnDirectors: 30 },
  Mixed: { repMult: 24, haulMult: 22, harvestFlat: 22, combatMult: 20, xpGainMult: 22, capacityFlat: 20, fidelityFlat: 18, addBivouac: 22, energyDrainCut: 20 }
};

function parityDist(ax, ay, bx, by) {
  let dx = ax - bx;
  if (dx > 1.0) dx -= 2.0;
  else if (dx < -1.0) dx += 2.0;
  return Math.hypot(dx, ay - by);
}

function parityReadState(e) {
  const core = e.bivouacs[0] || { x: 0, y: 0 };
  let nearHostile = null;
  let nearD = 1e9;
  for (const rv of e.rivals) {
    if (!e.isRivalHostile(rv)) continue;
    const d = parityDist(rv.x, rv.y, core.x, core.y);
    if (d < nearD) { nearD = d; nearHostile = rv; }
  }
  let vein = null;
  let veinVal = -1;
  for (const nd of e.nodes) {
    if (!nd || !nd.revealed || nd.amount <= 4) continue;
    const val = (nd.tier + 1) * 25 + Math.min(80, nd.amount) - parityDist(nd.x, nd.y, core.x, core.y) * 60;
    if (val > veinVal) { veinVal = val; vein = nd; }
  }
  const probes = e.playerProbeCount + e.getM25SwarmExtraProbes();
  return {
    core,
    win: e.windowNum || 1,
    probes,
    res: sumResources(e.resources),
    lowEnergy: e.energy < e.energyCap * 0.40,
    exhausted: (e.exhaustion || 0) >= 0.65,
    threatened: Boolean(e.m2 && e.m2.playerCoreBesieged) || e.coreHp < 92 || e.convergenceState === 'sabotage',
    nearHostile,
    nearHostileD: nearD,
    vein
  };
}

function parityChooseDirective(botId, s) {
  if (s.win <= 1) return 'collection';
  if (s.win === 2) return 'expansion';
  if (botId === 'Aggro') return s.exhausted ? 'consolidation' : (s.probes >= 40 && !s.lowEnergy ? 'aggression' : 'collection');
  if (botId === 'Eco') return (s.threatened || s.lowEnergy) ? 'consolidation' : 'collection';
  if (botId === 'Cog') return s.lowEnergy ? 'consolidation' : 'improvisation';
  // Mixed: answer threats first, then the weakest economy lever
  if (s.threatened) return s.probes >= 40 ? 'aggression' : 'consolidation';
  if (s.lowEnergy || s.exhausted) return 'consolidation';
  if (s.res < 60) return 'collection';
  return s.nearHostileD < 0.45 && s.probes >= 60 ? 'aggression' : 'expansion';
}

function parityChooseDoctrine(botId, e, s) {
  // returns [riskIdx, priorityIdx]
  if (botId === 'Aggro') return s.threatened ? [0, 2] : [1, 2];
  if (botId === 'Eco') return [0, s.win <= 4 ? 0 : 1];
  if (botId === 'Cog') return [e.getFidelityFor(3, 0) >= 0.45 && !s.threatened ? 2 : 1, 0];
  if (s.threatened) return [0, 2];
  return s.lowEnergy ? [0, 1] : [1, 1];
}

function parityDraft(e, botId) {
  const w = PARITY_DRAFT_WEIGHTS[botId];
  for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
    const pool = e.introspectionPools?.[poolName] || [];
    const scored = pool.map((card, idx) => {
      let sc = card && card.era === 'late' ? 16 : (card && card.era === 'mid' ? 8 : 0);
      if (card && card.effect) {
        for (const [k, v] of Object.entries(card.effect)) {
          if (!w[k]) continue;
          sc += typeof v === 'number' ? w[k] * Math.min(2.5, Math.max(0.5, Math.abs(v) * 4)) : (v === true ? w[k] : 0);
        }
      }
      if (card && card.kind === 'blueprint_gamble' && Number(card.fidelityPct ?? 50) < 35) sc -= 120;
      return { idx, sc };
    });
    scored.sort((a, b) => b.sc - a.sc || a.idx - b.idx);
    for (let k = 0; k < Math.min(2, scored.length); k++) e.pickPoolCard(poolName, scored[k].idx);
  }
  if (!e.isIntrospectionReady()) {
    for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
      const pool = e.introspectionPools?.[poolName] || [];
      for (let idx = 0; idx < pool.length && (e.introspectionPicks[poolName]?.length || 0) < Math.min(2, pool.length); idx++) {
        if (!e.introspectionPicks[poolName].includes(idx)) e.pickPoolCard(poolName, idx);
      }
    }
  }
  e.confirmIntrospectionPools();
}

// One input per call at most (doctrine change, ring build or ping). Returns 1 if an input was made.
function parityAct(botId, e) {
  const s = parityReadState(e);
  const [rk, pr] = parityChooseDoctrine(botId, e, s);
  if (rk !== e.riskIdx || pr !== e.priorityIdx) {
    e.setDoctrine(rk, pr);
    return 1;
  }
  if ((botId === 'Eco' || botId === 'Mixed') && e.canBuildMassDriverRing()) {
    e.buildMassDriverRing();
    return 1;
  }
  if ((e.pingCooldown || 0) > 0) return 0;
  if (s.threatened) return e.placePriorityPing(s.core.x, s.core.y, 2) ? 1 : 0;
  if ((botId === 'Aggro' || (botId === 'Mixed' && e.windowDirective === 'aggression')) && s.probes >= 40 && s.nearHostile) {
    return e.placePriorityPing(s.nearHostile.x, s.nearHostile.y, 2) ? 1 : 0;
  }
  if (s.vein) return e.placePriorityPing(s.vein.x, s.vein.y, botId === 'Cog' ? 0 : 1) ? 1 : 0;
  return 0;
}

function parityScore(e) {
  const probes = e.playerProbeCount + e.getM25SwarmExtraProbes();
  return probes * 10 + sumResources(e.resources) + e.schemaXp * 2 + (e.windowNum || 1) * 500;
}

export function runParityBotJob({ botId, seed, apm, phase = 0 }) {
  const e = new NMBEngine(seed, { ...GAME.presets.standard, m25: true, m4: false });
  const handsOff = botId === 'B5_HandsOff';
  const period = apm > 0 ? Math.max(1, Math.round(600 / apm)) : 0; // 10 Hz -> 600 ticks/min
  // Action-phase offset: phase k of PARITY_PHASES acts on tick k*period/PARITY_PHASES of each period.
  const phaseTick = period > 0 ? Math.floor((phase * period) / PARITY_PHASES) : 0;
  const snaps = {};
  let inputs = 0;
  let activeTicks = 0;
  for (let i = 0; i < 40 && e.phase === 'intro'; i++) {
    e.step(0.1);
    if (e.phaseTime >= GAME.pacing.introSkipAfter) e.skipIntro();
  }
  if (handsOff) e.autoCycle = true; // R21 Hands-off Auto-Cycle: engine carries directive and default drafts
  let lastWin = e.windowNum || 1;
  const maxTicks = 12 * 2400;
  for (let t = 0; t < maxTicks; t++) {
    if (e.phase === 'victory' || e.phase === 'core_reset' || e.convergenceState === 'converged' || (e.windowNum || 1) > 10) break;
    if ((e.phase === 'contemplation' || e.phase === 'orientation') && !e.directiveLocked) {
      if (handsOff) e.chooseDirective(e.windowDirective || 'collection');
      else e.chooseDirective(parityChooseDirective(botId, parityReadState(e)));
    } else if (e.phase === 'introspection') {
      if (handsOff) {
        for (const poolName of ['accumulation', 'hivemind', 'blueprint']) {
          const n = Math.min(2, (e.introspectionPools?.[poolName] || []).length);
          for (let k = 0; k < n; k++) e.pickPoolCard(poolName, k);
        }
        e.confirmIntrospectionPools();
      } else {
        parityDraft(e, botId);
      }
    }
    if (e.miraclePrompt) e.resolveMiracleChoice(handsOff ? 'self' : (botId === 'Aggro' ? 'operate' : 'consolidate'));
    if (e.collapsePrompt) e.resolveCollapseChoice(handsOff ? 'assimilate' : (botId === 'Eco' || (e.exhaustion || 0) > 0.70 ? 'dismantle' : 'assimilate'));
    if (e.phase === 'accumulation') {
      activeTicks++;
      if (period > 0 && activeTicks % period === phaseTick) inputs += parityAct(botId, e);
    }
    e.step(0.1);
    const w = e.windowNum || 1;
    if (w !== lastWin) {
      snaps[lastWin] = parityScore(e);
      lastWin = w;
    }
  }
  const finalScore = parityScore(e);
  let sum = 0;
  for (let w = 7; w <= 10; w++) sum += (snaps[w] !== undefined ? snaps[w] : finalScore);
  return {
    botId, seed, apm,
    score: sum / 4,
    finalWindow: Math.min(10, e.windowNum || 1),
    ended: e.phase === 'victory' || e.convergenceState === 'converged' ? 'converged' : (e.phase === 'core_reset' ? 'core_reset' : 'w10'),
    inputs,
    inputsPerMin: activeTicks > 0 ? inputs / (activeTicks / 600) : 0
  };
}

async function runParityJobs(jobs) {
  const workerCount = Math.max(1, Math.min(jobs.length, os.availableParallelism ? os.availableParallelism() : 2));
  const out = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: workerCount }, () => new Promise((resolve, reject) => {
    const wk = new Worker(__filename, { argv: ['--parity-worker'] });
    let cur = -1;
    const dispatch = () => {
      if (next < jobs.length) { cur = next++; wk.postMessage(jobs[cur]); } else { wk.postMessage(null); }
    };
    wk.on('message', (msg) => {
      if (!msg.ok) { wk.terminate(); reject(new Error(msg.error)); return; }
      out[cur] = msg.result;
      dispatch();
    });
    wk.on('error', reject);
    wk.on('exit', () => resolve());
    dispatch();
  })));
  return out;
}

function medianOf(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  const n = s.length;
  return n === 0 ? 0 : (n % 2 ? s[(n - 1) >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2);
}

register('T4-PARITY-5BOT', 4, 'A19,A45', async () => {
  const jobs = [];
  for (const botId of PARITY_BOTS) {
    // B5 makes no timed inputs (apm 0), so its phase offsets would be identical runs: one run per seed.
    const phases = botId === 'B5_HandsOff' ? 1 : PARITY_PHASES;
    for (const seed of PARITY_SEEDS) {
      for (let phase = 0; phase < phases; phase++) jobs.push({ botId, seed, apm: botId === 'B5_HandsOff' ? 0 : 6, phase });
    }
  }
  for (const seed of PARITY_SEEDS) {
    for (let phase = 0; phase < PARITY_PHASES; phase++) jobs.push({ botId: 'Mixed', seed, apm: 60, phase });
  }
  const res = await runParityJobs(jobs);

  const med = {};
  const medWin = {};
  for (const botId of PARITY_BOTS) {
    const rs = res.filter(r => r.botId === botId && r.apm === (botId === 'B5_HandsOff' ? 0 : 6));
    med[botId] = medianOf(rs.map(r => r.score));
    medWin[botId] = medianOf(rs.map(r => r.finalWindow));
  }
  const active = ['Aggro', 'Eco', 'Cog', 'Mixed'];
  let best = active[0];
  for (const b of active) if (med[b] > med[best]) best = b;
  const b5Ratio = med[best] > 0 ? med.B5_HandsOff / med[best] : 0;
  const winGap = Math.abs(medWin[best] - medWin.B5_HandsOff);
  const lowApm = med.Mixed;
  const highApm = medianOf(res.filter(r => r.botId === 'Mixed' && r.apm === 60).map(r => r.score));
  // Spec A45: the 60 inputs/min bot "gains <= 3%" over 6 inputs/min. One-sided (the Administrator, 2026-12-11): a lower 60-APM score is no gain.
  const apmDelta = lowApm > 0 ? (highApm - lowApm) / lowApm : 0;
  const ipm = (apm) => medianOf(res.filter(r => r.botId === 'Mixed' && r.apm === apm).map(r => r.inputsPerMin));
  const detail = `medians ${active.concat('B5_HandsOff').map(b => `${b}=${med[b].toFixed(0)}/W${medWin[b]}`).join(' ')}` +
    ` runs/bot=${PARITY_SEEDS.length}x${PARITY_PHASES} best=${best} B5=${(b5Ratio * 100).toFixed(1)}% winGap=${winGap} apm60vs6=${(apmDelta * 100).toFixed(2)}%` +
    ` (Mixed inputs/min ${ipm(6).toFixed(2)} vs ${ipm(60).toFixed(2)}; scores ${lowApm.toFixed(0)} vs ${highApm.toFixed(0)})`;

  assert.ok(b5Ratio >= 0.60 && b5Ratio <= 0.90,
    `A45: B5 Hands-Off ratio ${(b5Ratio * 100).toFixed(1)}% outside hard bounds [60%, 90%] (${detail})`);
  assert.ok(winGap <= 1, `A45: B5 window gap ${winGap} > 1 (${detail})`);
  assert.ok(apmDelta <= 0.03, `A45: 60 vs 6 APM gain ${(apmDelta * 100).toFixed(2)}% exceeds 3% (${detail})`);
  return detail;
});

register('T4-LIVE-LOOP-W1-W4', 4, 'R44-R92,LiveLoop', () => {
  const eng = new NMBEngine(20261209, { ...GAME.presets.standard, m25: true });
  startWindow1(eng, 'collection');
  for (let i = 0; i < 80; i++) stepSafe(eng, 0.1);
  assertAllEngineFinite(eng, 'T4-LIVE-LOOP-W1');

  assert.ok(eng.m25.perf.simMs > 0, `Live loop must populate engine.m25.perf.simMs (got ${eng.m25.perf.simMs})`);
  assert.ok(eng.m25.presence && eng.m25.coop && eng.m25.engines && eng.m25.swarm64k,
    'Live loop must initialize & wire m25.presence, m25.coop, m25.engines, and m25.swarm64k on engine.m25');

  const saved = eng.serialize();
  const reloaded = NMBEngine.safeLoad(saved);
  assert.ok(reloaded && reloaded.m25.enabled === true, 'Mid-run save/reload must preserve M2.5');
  for (let i = 0; i < 40; i++) stepSafe(reloaded, 0.1);
  assertAllEngineFinite(reloaded, 'T4-LIVE-LOOP-RELOAD');
  return `simMs=${eng.m25.perf.simMs.toFixed(3)}ms probes=${reloaded.playerProbeCount}`;
});

// ============================================================================
// Execute Selected Tests (worker threads only serve T4-PARITY-5BOT jobs)
// ============================================================================
if (!isMainThread) {
  parentPort.on('message', (job) => {
    if (!job) { process.exit(0); }
    try {
      parentPort.postMessage({ ok: true, result: runParityBotJob(job) });
    } catch (err) {
      parentPort.postMessage({ ok: false, error: err && err.stack ? err.stack : String(err) });
    }
  });
} else {
const tStartAll = performance.now();
const selected = tests.filter((t) => {
  if (cliTier !== 'all' && String(t.tier) !== cliTier) return false;
  if (cliFilter && !t.id.toLowerCase().includes(cliFilter) && !t.req.toLowerCase().includes(cliFilter)) return false;
  return true;
});

const results = [];
let passed = 0;
let failed = 0;

for (const t of selected) {
  const t0 = performance.now();
  try {
    const maybeDetail = await t.fn();
    const ms = Number((performance.now() - t0).toFixed(2));
    results.push({
      id: t.id,
      tier: t.tier,
      req: t.req,
      status: 'PASS',
      ms,
      detail: typeof maybeDetail === 'string' ? maybeDetail : 'OK'
    });
    passed++;
    if (!cliJson) console.log(`[PASS] ${t.id} (${t.req}, ${ms}ms)${typeof maybeDetail === 'string' ? ' — ' + maybeDetail : ''}`);
  } catch (err) {
    const ms = Number((performance.now() - t0).toFixed(2));
    const detail = String(err?.message || err).replace(/\s+/g, ' ').slice(0, 240);
    results.push({
      id: t.id,
      tier: t.tier,
      req: t.req,
      status: 'FAIL',
      ms,
      detail
    });
    failed++;
    if (!cliJson) console.log(`[FAIL] ${t.id} (${t.req}, ${ms}ms) — ${detail}`);
  }
}

const elapsedMs = Number((performance.now() - tStartAll).toFixed(1));
const report = {
  suite: 'm25_e2e_suite',
  tier: cliTier,
  total: results.length,
  passed,
  failed,
  elapsedMs,
  results
};
if (results.length === 0) {
  report.error = 'No tests matched';
}

if (cliJson) {
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
} else {
  if (results.length === 0) {
    console.error(`ERROR: No tests matched (tier=${cliTier}, filter='${cliFilter}')`);
  }
  console.log(`\nM25_E2E_SUMMARY tier=${cliTier} passed=${passed}/${results.length} failed=${failed} elapsedMs=${elapsedMs}`);
}

process.exit(failed === 0 && results.length > 0 ? 0 : 1);
}
