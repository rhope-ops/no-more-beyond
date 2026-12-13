// M2.5 Milestone M4 (Wave A5.3d) headless UX tests: DOM / camera / audio layer logic + R62-HW tier selector.
// Covers the logic of A42, A47, A61, A62, A69, A73, A75, A76, A77 (F9), A80 (phylogeny), A81.
// The browser parts of the same rows are in tests/m25_visual_e2e.py (Playwright).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAME } from '../src/catalog.js';
import { NMBEngine } from '../src/sim.js';
import { M25_FLOW_CELLS, worldToFlowCell } from '../src/sim/m25.js';
import { ASM_GATHER } from '../src/sim/m25_coop_avatar.js';
import { NMBAudio } from '../src/audio.js';
import * as TL from '../src/ux/timelapse.js';
import * as CC from '../src/ux/chase_cam.js';
import * as HS from '../src/ux/hud_state.js';
import * as CH from '../src/ux/chronicle.js';
import * as CX from '../src/ux/codex.js';
import * as RP from '../src/ux/replay.js';
import * as HT from '../src/ux/hw_tier_pref.js';
import * as AC from '../src/ux/acoustics.js';
import * as PF from '../src/ux/profiler.js';
import * as SJ from '../src/ux/surface_juice.js';
import { createM25Hud, m25UxActive } from '../src/m25_hud.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readSource = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const srcHas = (src, re, msg = '') => assert.ok(re.test(src), `source must match ${re} ${msg}`);

let passed = 0;
function test(name, fn) {
  const t0 = performance.now();
  fn();
  console.log(`[PASS] ${name} (${(performance.now() - t0).toFixed(1)}ms)`);
  passed++;
}

// ---------------------------------------------------------------- Web Audio mock (copied from tests/m25_e2e_suite.mjs)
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
  globalThis.window = { ...(prevWin || {}), AudioContext: TrackedAudioContext, webkitAudioContext: TrackedAudioContext };
  try {
    return fn(ctxs);
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
    if (prevAC === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = prevAC;
  }
}

function m25Engine(seed = 20261211) {
  return new NMBEngine(seed, { m25: true });
}

function noNaN(obj, label) {
  const walk = (v, p) => {
    if (typeof v === 'number') assert.ok(Number.isFinite(v), `${label}: ${p} must be finite (got ${v})`);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${p}.${k}`);
  };
  walk(obj, label);
}

// ---------------------------------------------------------------- flags & invariants
test('M4-00 Flags: GAME.m25 stays false, GAME.m25x.ux/acoustics gate M4, tunables frozen in catalog', () => {
  assert.equal(GAME.m25, false);
  assert.equal(GAME.m25x.ux, true);
  assert.equal(GAME.m25x.acoustics, true);
  assert.ok(Object.isFrozen(GAME.m25Ux));
  assert.equal(GAME.m25Ux.timelapse.capBytes, 512 * 1024);
  assert.equal(GAME.m25Ux.chaseCam.releaseSec, 1.2);
  assert.equal(GAME.m25Ux.hud.tickerMax, 3);
  assert.deepEqual([...GAME.m25Ux.replay.speeds], [1, 2, 4, 8]);
  assert.equal(GAME.m25Ux.acoustics.rampSec, 0.03);
});

test('M4-01 Invariants: 0 circular imports in src/, NMBEngine own props <= 268', () => {
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.js')) files.push(p);
    }
  };
  walk(path.join(ROOT, 'src'));
  const graph = new Map();
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    const deps = [];
    for (const m of src.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]/gm)) {
      deps.push(path.resolve(path.dirname(f), m[1]));
    }
    graph.set(f, deps.filter((d) => graph.has(d) || files.includes(d)));
  }
  const state = new Map();
  const cycles = [];
  const dfs = (n, stack) => {
    state.set(n, 1);
    for (const d of graph.get(n) || []) {
      if (state.get(d) === 1) cycles.push([...stack, d].map((x) => path.relative(ROOT, x)).join(' -> '));
      else if (!state.get(d)) dfs(d, [...stack, d]);
    }
    state.set(n, 2);
  };
  for (const f of files) if (!state.get(f)) dfs(f, [f]);
  assert.deepEqual(cycles, [], `circular imports: ${cycles.join('; ')}`);
  for (const eng of [new NMBEngine(7, { m25: false }), m25Engine(7)]) {
    const n = Object.getOwnPropertyNames(eng).length;
    assert.ok(n <= 268, `NMBEngine own props ${n} > 268`);
  }
});

// ---------------------------------------------------------------- A61 / R72 time-lapse + chase cam
test('A61 / E69 RLE uTerrTex history: round-trip exact, <= 512 KB over a 60-min worst-case soak', () => {
  const terr = new Uint8Array(M25_FLOW_CELLS * 2).fill(0);
  for (let c = 0; c < M25_FLOW_CELLS; c++) terr[c * 2] = 255;
  const packed = TL.packTerrTex(terr);
  const rle = TL.rleEncode(packed);
  assert.deepEqual(Array.from(TL.rleDecode(rle)), Array.from(packed));
  assert.equal(TL.unpackTerrCell(TL.packTerrCell(0x83, 200)).owner, 3);
  assert.equal(TL.unpackTerrCell(TL.packTerrCell(0x83, 200)).truce, true);
  assert.equal(TL.packTerrCell(255, 9), TL.TL_NONE);
  // Worst case: random noise every frame (no runs) for 60 min at one frame / 15 s.
  const ring = TL.createHistoryRing();
  let s = 12345;
  for (let t = 0; t <= 3600; t += 1) {
    if (t % 15 === 0) {
      for (let c = 0; c < M25_FLOW_CELLS; c++) {
        s = (Math.imul(s, 1103515245) + 12345) >>> 0;
        terr[c * 2] = (s >>> 16) & 0x8F;
        terr[c * 2 + 1] = (s >>> 8) & 0xFF;
      }
    }
    TL.maybeSnapshot(ring, t, terr);
    assert.ok(TL.historyBytes(ring) <= GAME.m25Ux.timelapse.capBytes, `history ${TL.historyBytes(ring)} B > cap at t=${t}`);
  }
  assert.ok(ring.frames.length >= 2 && ring.frames[0].t === 0, 'first frame kept');
  assert.equal(ring.frames[ring.frames.length - 1].t, 3600, 'last frame kept');
  assert.ok(ring.decimations > 0, 'stride decimation ran');
  for (let i = 1; i < ring.frames.length; i++) assert.ok(ring.frames[i].t > ring.frames[i - 1].t, 'frames stay in time order');
  // 10 s playback maps elapsed time monotonically, no NaN, empty -> -1.
  assert.equal(TL.timelapseFrameAt(0, 3), -1);
  assert.equal(TL.timelapseFrameAt(5, NaN), 0);
  let prev = -1;
  for (let e = 0; e <= 10; e += 0.25) {
    const f = TL.timelapseFrameAt(ring.frames.length, e);
    assert.ok(f >= prev && f < ring.frames.length);
    prev = f;
  }
  assert.equal(TL.timelapseFrameAt(ring.frames.length, 10), ring.frames.length - 1);
  // Live engine path: a real m25 terrTex packs.
  const eng = m25Engine();
  for (let i = 0; i < 30; i++) eng.step(0.1, 0);
  assert.ok(TL.packTerrTex(eng.m25.terrTex), 'engine terrTex packs');
});

test('A61 / E70 Probe-Eye Chase Cam: lock, death -> 1.2 s hold -> smooth release, no jump, chain retraction', () => {
  const eng = m25Engine();
  for (let i = 0; i < 20; i++) eng.step(0.1, 0);
  const target = CC.pickChaseTarget(eng, -1);
  assert.ok(target, 'a player target exists');
  const cam = CC.createChaseCam();
  const parent = { zoom: 0.3, tilt: 0.7 };
  assert.ok(CC.engageChaseCam(cam, target, CC.resolveChaseTarget(eng, target), parent));
  let o = CC.stepChaseCam(cam, 0.016, CC.resolveChaseTarget(eng, target));
  assert.equal(o.mode, CC.CHASE_TRACK);
  assert.equal(o.zoom, GAME.m25Ux.chaseCam.zoom);
  // Target dies.
  const dead = { alive: false, x: NaN, y: NaN };
  const lastX = cam.x;
  let t = 0;
  let prevZoom = o.zoom;
  while (cam.mode !== CC.CHASE_OFF && t < 5) {
    o = CC.stepChaseCam(cam, 0.016, dead);
    t += 0.016;
    noNaN(o, 'chase');
    assert.equal(o.x, lastX, 'position holds on the last vector (no jump)');
    assert.ok(Math.abs(o.zoom - prevZoom) < 0.05, 'zoom eases without a jump');
    prevZoom = o.zoom;
    if (t < GAME.m25Ux.chaseCam.releaseSec - 0.02) assert.equal(o.mode, CC.CHASE_HOLD);
  }
  assert.equal(cam.mode, CC.CHASE_OFF);
  assert.ok(Math.abs(o.zoom - parent.zoom) < 1e-9 && Math.abs(o.tilt - parent.tilt) < 1e-9, 'returns to parent orbit');
  assert.ok(t >= 1.2 && t <= 1.2 + GAME.m25Ux.chaseCam.easeSec + 0.05);
  // Reduced motion: release is a snap.
  const cam2 = CC.createChaseCam();
  cam2.reducedMotion = true;
  CC.engageChaseCam(cam2, target, CC.resolveChaseTarget(eng, target), parent);
  CC.releaseChaseCam(cam2);
  assert.equal(CC.stepChaseCam(cam2, 0.016, null).mode, CC.CHASE_OFF);
  // Chain link past linkCount (retraction) resolves dead, never NaN.
  const fake = { m25: { chains: { active: [1], linkCount: [2], linkProbes: new Int32Array(192), faction: [0] }, swarm64k: { activeCount: 0, vboFloat: new Float32Array(4) } } };
  assert.equal(CC.resolveChaseTarget(fake, { kind: 'chain', slot: 0, link: 5 }).alive, false);
  assert.equal(CC.resolveChaseTarget(fake, { kind: 'avatar', faction: 0 }).alive, false);
  // Source wiring: hotkey and time-lapse in main.js.
  const main = readSource('src/main.js');
  srcHas(main, /chaseCam/);
  srcHas(main, /timeLapse/);
});

// ---------------------------------------------------------------- A69 / R80 glass HUD, theater, ticker
test('A69 Glass HUD >= 88% unobstructed at 1280x720 .. 1440 px with 3 chips + PiP', () => {
  for (const [w, h] of [[1280, 720], [1366, 768], [1440, 900], [1440, 720]]) {
    const f = HS.unobstructedFraction(w, h, HS.glassHudRects(w, h, { tickerChips: 3, pip: true, codexButton: true }));
    assert.ok(f >= 0.88, `${w}x${h}: ${f.toFixed(4)} < 0.88`);
  }
  // Union math: overlapping rects are not double-counted.
  assert.equal(HS.unobstructedFraction(100, 100, [{ x: 0, y: 0, w: 50, h: 100 }, { x: 25, y: 0, w: 50, h: 100 }]), 0.25);
  assert.equal(HS.unobstructedFraction(100, 100, []), 1);
  assert.equal(HS.unobstructedFraction(0, 0, []), 0);
});

test('A69 / E79 / E95 Theater Mode: H toggles, modal restores chrome, alert dot stays, PiP hides', () => {
  const th = HS.createTheater();
  assert.equal(HS.toggleTheater(th), true);
  let v = HS.theaterView(th, false, true);
  assert.equal(v.chromeHidden, true);
  assert.equal(v.pipHidden, true);
  assert.equal(v.alertDot, true);
  assert.equal(v.alertCritical, true);
  v = HS.theaterView(th, true, true); // blocking modal open
  assert.equal(v.chromeHidden, false, 'E79: modal restores HUD');
  assert.equal(v.alertDot, false);
  v = HS.theaterView(th, false, false);
  assert.equal(v.chromeHidden, true, 'theater returns after the modal closes');
  assert.equal(HS.toggleTheater(th), false);
  assert.equal(HS.theaterView(th, false).chromeHidden, false);
  assert.equal(SJ.pipVisible(0.05, true, 'on'), false, 'E95: PiP hidden in theater');
});

test('A69 Threat Ticker: <= 3 chips, severity order, dedupe, finite camera snap targets from live state', () => {
  const cands = [
    { kind: 'choir', key: 'c1', x: 0.1, y: 0, sev: 1 },
    { kind: 'bolide', key: 'b1', x: 0.2, y: 0.1, sev: 4 },
    { kind: 'chain', key: 'h1', x: -0.2, y: 0.1, sev: 3 },
    { kind: 'phage', key: 'p1', x: 0.3, y: 0.3, sev: 2 },
    { kind: 'bolide', key: 'b1', x: 0.2, y: 0.1, sev: 4 },
    { kind: 'phage', key: 'bad', x: NaN, y: 0, sev: 2 }
  ];
  const chips = HS.selectTickerChips(cands);
  assert.equal(chips.length, 3);
  assert.deepEqual(chips.map((c) => c.key), ['b1', 'h1', 'p1']);
  assert.equal(HS.selectTickerChips(cands, 99).length, 3, 'hard cap 3');
  const tgt = HS.tickerCameraTarget(chips[0]);
  noNaN(tgt, 'ticker target');
  assert.equal(tgt.zoom, GAME.m25Ux.hud.tickerZoom);
  assert.equal(HS.tickerCameraTarget({ x: NaN, y: 0 }), null);
  // Live snapshot: bolide hint + phage + stalled choir.
  const eng = m25Engine();
  for (let i = 0; i < 10; i++) eng.step(0.1, 0);
  const coop = eng.m25.coop;
  coop.lastBolideCell = 1000;
  coop.lastBolideTick = eng.m25.tick;
  coop.crisprUntil[0] = eng.m25.tick + 1800;
  coop.asmState[0] = ASM_GATHER;
  coop.asmHave[0] = 1;
  coop.asmNeed[0] = 3;
  coop.asmDeadline[0] = eng.m25.tick + 50;
  coop.asmCell[0] = 500;
  const snap = HS.snapshotThreats(eng);
  const kinds = snap.map((c) => c.kind).sort();
  assert.ok(kinds.includes('bolide') && kinds.includes('phage') && kinds.includes('choir'), kinds.join(','));
  for (const c of snap) noNaN(c, 'threat');
  assert.deepEqual(HS.snapshotThreats(new NMBEngine(1, { m25: false })), [], 'flag-off: no threats');
  const main = readSource('src/main.js');
  srcHas(main, /theaterMode|threatTicker/);
});

// ---------------------------------------------------------------- A47 / R58 disclosure, LOD, birth focus
test('A47 Progressive Disclosure ladder W1..W4 and 3-tier zoom LOD', () => {
  const base = { windowNum: 1, veinsHeld: 0, probes: 5, level: 1, exoticFound: false, lowOrbit: false, conquest: false };
  let d = HS.computeM25Disclosure(base);
  assert.equal(d.quorum, true);
  assert.equal(d.fc, false);
  assert.equal(d.avatar, false);
  d = HS.computeM25Disclosure({ ...base, windowNum: 2, veinsHeld: 2 });
  assert.equal(d.fc, true);
  d = HS.computeM25Disclosure({ ...base, windowNum: 2, probes: 25 });
  assert.equal(d.fc, true);
  d = HS.computeM25Disclosure({ ...base, windowNum: 2, probes: 24, veinsHeld: 1 });
  assert.equal(d.fc, false);
  assert.equal(HS.computeM25Disclosure({ ...base, windowNum: 3, level: 4 }).avatar, true);
  assert.equal(HS.computeM25Disclosure({ ...base, windowNum: 3, exoticFound: true }).avatar, true);
  assert.equal(HS.computeM25Disclosure({ ...base, windowNum: 2, level: 9 }).avatar, false);
  assert.equal(HS.computeM25Disclosure({ ...base, windowNum: 4 }).engines, true);
  const inp = HS.deriveDisclosureInputs(m25Engine());
  noNaN(inp, 'disclosure inputs');
  assert.equal(HS.zoomLodTier(0.1), HS.LOD_SURFACE);
  assert.equal(HS.zoomLodTier(0.5), HS.LOD_REGION);
  assert.equal(HS.zoomLodTier(0.9), HS.LOD_ORBIT);
  assert.equal(HS.zoomLodTier(NaN), HS.LOD_SURFACE);
  assert.equal(HS.lodAllows(HS.LOD_ORBIT).fineRings, false, 'fine rings culled at Orbit zoom');
  assert.equal(HS.lodAllows(HS.LOD_REGION).fineRings, true);
  assert.equal(HS.lodAllows(HS.LOD_ORBIT).dust, false);
});

test('A47 / E55 First-Avatar 0.10x Birth Focus defers behind modals and never sticks at 0.10x', () => {
  const bf = HS.createBirthFocus();
  assert.equal(HS.requestBirthFocus(bf), true);
  assert.equal(HS.requestBirthFocus(bf), false, 'one request at a time');
  let r = HS.stepBirthFocus(bf, 0.1, true);
  assert.equal(r.scale, 1, 'deferred behind a modal at full speed');
  assert.equal(r.deferred, true);
  r = HS.stepBirthFocus(bf, 0.1, false);
  assert.equal(r.scale, 0.1);
  assert.equal(r.banner, true);
  let t = 0;
  while (bf.state !== 'done' && t < 10) {
    r = HS.stepBirthFocus(bf, 0.1, false);
    t += 0.1;
  }
  assert.equal(bf.state, 'done');
  assert.equal(HS.stepBirthFocus(bf, 0.1, false).scale, 1);
  assert.ok(t <= GAME.m25Ux.birthFocus.holdSec + 0.11);
  // Modal opening mid-focus ends it at 1.0x.
  const bf2 = HS.createBirthFocus();
  HS.requestBirthFocus(bf2);
  HS.stepBirthFocus(bf2, 0.1, false);
  assert.equal(HS.stepBirthFocus(bf2, 0.1, true).scale, 1);
  assert.equal(bf2.state, 'done');
  // Endless modal: max defer gives up cleanly.
  const bf3 = HS.createBirthFocus();
  HS.requestBirthFocus(bf3);
  for (let i = 0; i < 2000 && bf3.state !== 'done'; i++) HS.stepBirthFocus(bf3, 0.1, true);
  assert.equal(bf3.state, 'done');
  // NaN dt is safe.
  noNaN(HS.stepBirthFocus(HS.createBirthFocus(), NaN, false), 'birth focus');
});

test('A47 Audio voice cap holds at 4x event load with M2.5 acoustic cues (<= 14 SFX voices)', () => {
  withMockAudioContext((ctxs) => {
    const audio = new NMBAudio();
    audio.unlock();
    const ctx = ctxs[0];
    for (let i = 0; i < 400; i++) {
      audio.handleSimEvent({ type: ['melee_clash', 'harvest', 'replicate', 'ping'][i % 4], x: (i % 9) / 9 - 0.5, intensity: 0.9 });
      audio.updateSpatialAcoustics({
        wetMult: 0.6,
        cues: [
          { kind: 'quarry', freq: 1000, gain: 0.02, dur: 0.2, pan: 0 },
          { kind: 'tension', freq: 220, chord: [220, 277, 330], gain: 0.02, dur: 0.6, pan: 0.3 },
          { kind: 'quorum', freq: 660, gain: 0.02, dur: 0.12, pan: 0 }
        ]
      });
      assert.ok(audio.activeSfxVoices <= 14, `voices ${audio.activeSfxVoices} > 14`);
      ctx.currentTime += 0.025; // 4x speed burst: 40 events / s
    }
  });
});

// ---------------------------------------------------------------- A42 reduced motion
test('A42 prefers-reduced-motion policy: no camera anim > 600 ms, conquest in 0.25 steps, sway 0, static toast', () => {
  const rm = HS.reducedMotionPolicy(true);
  assert.equal(rm.camSnap, true);
  assert.ok(rm.maxCamAnimMs <= 600);
  assert.equal(rm.chaseEaseSec, 0);
  assert.equal(rm.chainSway, 0);
  assert.equal(rm.staticSlingRing, true);
  assert.equal(rm.staticToast, true);
  assert.equal(rm.staticStorms, true);
  for (let v = 0; v <= 1.0001; v += 0.013) {
    const q = HS.quantizeConquest(v, true);
    assert.equal(Math.round(q * 4), q * 4, `uConquest ${q} not on a 0.25 step`);
  }
  assert.equal(HS.quantizeConquest(0.37, false), 0.37);
  assert.equal(HS.quantizeConquest(NaN, true), 0);
  const off = HS.reducedMotionPolicy(false);
  assert.equal(off.camSnap, false);
  const rend = readSource('src/renderer.js');
  srcHas(rend, /quantizeConquest/, 'renderer quantizes uConquest under reduced motion');
});

// ---------------------------------------------------------------- A62 / R73 spatial acoustics
test('A62 Spatial acoustics map FC focus, quarry depth 0..15 and chain tension/release to finite params', () => {
  const eng = m25Engine();
  for (let i = 0; i < 10; i++) eng.step(0.1, 0);
  const tr = AC.createAcousticTracker();
  const pres = eng.m25.presence;
  pres.fcActive[0] = 1;
  pres.fcRadius[0] = 0.06;
  const cx = -0.32;
  const cy = 0.08;
  pres.quarryDepth[worldToFlowCell(cx, cy)] = 9;
  let o = AC.stepAcoustics(tr, eng, { camX: cx, camY: cy, zoom: 0.1 }, 0.016);
  noNaN(o, 'acoustics');
  assert.ok(o.fcFocus > 0.9 && o.wetMult < 0.6, 'tight FC radius gives a dry room');
  assert.ok(o.cues.some((c) => c.kind === 'overtone'));
  const q = o.cues.find((c) => c.kind === 'quarry');
  assert.ok(q && q.depth === 9);
  for (let d = 1; d <= 15; d++) assert.ok(AC.quarryChimeHz(d) < AC.quarryChimeHz(d - 1), 'chime falls with depth');
  assert.ok(Math.abs(AC.quarryChimeHz(15) * 2 - AC.quarryChimeHz(0)) < 1e-6, '15 levels = one octave');
  assert.ok(Number.isFinite(AC.quarryChimeHz(NaN)));
  // Rate limit: immediate second step emits no overtone/quarry.
  o = AC.stepAcoustics(tr, eng, { camX: cx, camY: cy, zoom: 0.1 }, 0.016);
  assert.equal(o.cues.filter((c) => c.kind === 'overtone' || c.kind === 'quarry').length, 0);
  // Region zoom: no quarry chime.
  const tr2 = AC.createAcousticTracker();
  assert.ok(!AC.stepAcoustics(tr2, eng, { camX: cx, camY: cy, zoom: 0.5 }, 0.016).cues.some((c) => c.kind === 'quarry'));
  // Chain tension rises with charge; launch stops tension.
  const ch = eng.m25.chains;
  ch.active[0] = 1;
  ch.faction[0] = 0;
  ch.slingCharging[0] = 1;
  ch.slingChargeT[0] = 0.3;
  const tr3 = AC.createAcousticTracker();
  const lo = AC.stepAcoustics(tr3, eng, { camX: 0, camY: 0, zoom: 0.5 }, 0.016).cues.find((c) => c.kind === 'tension');
  ch.slingChargeT[0] = 2.9;
  assert.equal(AC.stepAcoustics(tr3, eng, { camX: 0, camY: 0, zoom: 0.5 }, 0.25).cues.length, 0, 'tension rate limit');
  const hi = AC.stepAcoustics(tr3, eng, { camX: 0, camY: 0, zoom: 0.5 }, 0.25).cues.find((c) => c.kind === 'tension');
  assert.ok(lo && hi && hi.freq > lo.freq, 'chord rises with charge');
  ch.lastLaunchEvent = { chainId: 0, faction: 0, launched: 10, tick: eng.m25.tick };
  o = AC.stepAcoustics(tr3, eng, { camX: 0, camY: 0, zoom: 0.5 }, 0.016);
  assert.equal(o.stopTension, true);
  assert.ok(o.cues.some((c) => c.kind === 'release'));
  assert.equal(AC.stepAcoustics(tr3, eng, { camX: 0, camY: 0, zoom: 0.5 }, 0.016).stopTension, false, 'one release per launch');
  // Flag-off engine: neutral params.
  assert.deepEqual(AC.stepAcoustics(AC.createAcousticTracker(), new NMBEngine(1, { m25: false }), {}, 0.016), { wetMult: 1, fcFocus: 0, cues: [], stopTension: false });
});

test('A62 / E71 audio.js acoustics: 14-voice cap, no NaN gains, mute & tab-blur recovery with 30 ms ramps', () => {
  withMockAudioContext((ctxs) => {
    const audio = new NMBAudio();
    audio.unlock();
    const ctx = ctxs[0];
    // NaN / junk params are clamped, never scheduled as NaN (MockAudioParam asserts finite values).
    audio.updateSpatialAcoustics({ wetMult: NaN, cues: [{ kind: 'quarry', freq: NaN, gain: NaN, dur: NaN, pan: NaN }, null, { kind: 5 }] });
    assert.ok(audio._acousticWetMult >= 0.1 && audio._acousticWetMult <= 1);
    audio.updateSoundscape?.(0, 0.5, {});
    // Tension voices, then mute stops them and blocks new ones.
    audio.updateSpatialAcoustics({ wetMult: 0.8, cues: [{ kind: 'tension', freq: 220, chord: [220, 277], gain: 0.02, dur: 1, pan: 0 }] });
    assert.ok(audio._activeVoices.some((v) => v.cat === 'm25_tension'));
    audio.setMuted(true);
    assert.ok(!audio._activeVoices.some((v) => v.cat === 'm25_tension'), 'mute stops tension voices');
    const atMute = ctx.activeVoices;
    assert.equal(audio.updateSpatialAcoustics({ wetMult: 1, cues: [{ kind: 'quorum', freq: 660, gain: 0.02, dur: 0.1, pan: 0 }] }), 0);
    assert.ok(ctx.activeVoices <= atMute, 'no leaked voices while muted');
    audio.setMuted(false);
    assert.ok(audio.updateSpatialAcoustics({ wetMult: 1, cues: [{ kind: 'quorum', freq: 660, gain: 0.02, dur: 0.1, pan: 0 }] }) >= 1, 'recovers after unmute');
    // Tab blur: >= 30 ms ramp to 0 on master, then resume.
    ctx.currentTime += 1;
    audio.setSuspended(true);
    const ramps = audio.masterGain.gain.ramps;
    const last = ramps[ramps.length - 1];
    assert.equal(last.v, 0);
    assert.ok(last.op === 'target' && last.tc >= 0.03, `blur ramp tc ${last.tc}`);
    assert.equal(audio.updateSpatialAcoustics({ wetMult: 1, cues: [{ kind: 'quorum', freq: 660, gain: 0.02, dur: 0.1, pan: 0 }] }), 0);
    audio.setSuspended(false);
    assert.ok(audio.masterGain.gain.value > 0, 'master recovers after focus');
    // Null params return to legacy behavior.
    audio.updateSpatialAcoustics(null);
    assert.equal(audio._acousticsActive, false);
    assert.equal(audio._acousticWetMult, 1);
  });
  // Flag-off: legacy blur tau stays 0.025.
  withMockAudioContext(() => {
    const audio = new NMBAudio();
    audio.unlock();
    audio.setSuspended(true);
    const ramps = audio.masterGain.gain.ramps;
    assert.equal(ramps[ramps.length - 1].tc, 0.025);
  });
});

// ---------------------------------------------------------------- A73 / R84 chronicle
test('A73 / E84 Mission Chronicle: pure-SVG sparklines, JSON card with no personal data, short runs safe', () => {
  const empty = CH.createChronicle();
  const svg0 = CH.buildChronicleSvg(empty);
  assert.match(svg0, /^<svg[\s\S]*<polyline[\s\S]*<\/svg>$/);
  assert.ok(!/NaN|Infinity|undefined/.test(svg0), 'no NaN axes on an empty run');
  assert.ok(!/href|<script|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i.test(svg0), '0 external assets');
  const one = CH.createChronicle();
  CH.maybeSampleChronicle(one, 0, () => ({ t: 0, probes: 3, planetMass: NaN, territory: Infinity }));
  const svg1 = CH.buildChronicleSvg(one);
  assert.ok(!/NaN|Infinity/.test(svg1), 'single sample, bad values -> flat baseline');
  assert.ok(!/NaN/.test(CH.buildSparklinePoints([5, 5, 5], 100, 20)), 'flat series');
  assert.ok(!/NaN/.test(CH.buildSparklinePoints([], NaN, NaN)));
  // Real early-abort run.
  const eng = m25Engine();
  const ch = CH.createChronicle();
  for (let i = 0; i < 40; i++) {
    eng.step(0.1, 0);
    CH.maybeSampleChronicle(ch, eng.totalTime, () => CH.sampleChronicleFromEngine(eng));
  }
  CH.addChronicleMilestone(ch, eng.totalTime, 'first relay');
  const card = CH.buildChronicleCard(ch, eng);
  const json = JSON.stringify(card);
  JSON.parse(json);
  assert.ok(!/NaN|null/.test(json));
  assert.equal(card.kind, 'nmb-mission-chronicle');
  assert.equal(card.seed, eng.seed);
  const banned = ['name', 'user', 'email', 'date', 'time', 'timestamp', 'device', 'userAgent', 'locale', 'ip'];
  for (const k of Object.keys(card)) assert.ok(!banned.includes(k), `card key ${k} is personal or wall-clock data`);
  assert.equal(card.milestones[0].label, 'FIRST RELAY');
  // Cap: samples stay bounded.
  const big = CH.createChronicle(1);
  for (let t = 0; t < 3000; t++) CH.maybeSampleChronicle(big, t, () => ({ t, probes: t, planetMass: 1, territory: 0.1 }));
  assert.ok(big.samples.length <= CH.CHRONICLE_MAX_SAMPLES);
  assert.equal(big.samples[0].t, 0);
  const main = readSource('src/main.js');
  srcHas(main, /buildChronicleSvg|missionChronicle/);
});

// ---------------------------------------------------------------- A80 phylogeny (SVG part)
test('A80 Live pure-SVG Phylogeny Tree from 2-bit ecotypes in the packed probe word', () => {
  const pool = { activeCount: 6, vboPacked: new Uint32Array(6) };
  const word = (fac, eco) => ((fac & 15) << 6) | ((eco & 3) << 14);
  pool.vboPacked.set([word(0, 0), word(0, 1), word(0, 1), word(0, 3), word(2, 2), word(0, 2)]);
  assert.deepEqual(CH.countEcotypes(pool, 0), [1, 2, 1, 1]);
  assert.deepEqual(CH.countEcotypes(pool, 2), [0, 0, 1, 0]);
  const svg = CH.buildPhylogenySvg(CH.countEcotypes(pool, 0));
  assert.match(svg, /^<svg[\s\S]*<\/svg>$/);
  for (const n of CH.ECOTYPE_NAMES) assert.ok(svg.includes(n), n);
  assert.ok(svg.includes('DEEP-EXCAVATOR 40%'));
  assert.ok(!/NaN/.test(CH.buildPhylogenySvg([0, 0, 0, 0])), 'empty swarm is safe');
  assert.ok(!/NaN/.test(CH.buildPhylogenySvg(null)));
});

// ---------------------------------------------------------------- A75 / R86 codex
test('A75 / E86 Field Codex: first-encounter unlocks, ASD-STE100 ALL CAPS entries with inline SVG, silent during modals', () => {
  const ids = ['quorum', 'quarry', 'bolide', 'launch', 'reef'];
  for (const id of ids) assert.ok(CX.getCodexEntry(id), `entry ${id}`);
  for (const e of CX.CODEX_ENTRIES) {
    assert.equal(e.title, e.title.toUpperCase());
    assert.equal(e.rule, e.rule.toUpperCase());
    assert.match(e.svg, /^<svg[\s\S]*<\/svg>$/);
    assert.ok(!/href|<script|https?:\/\/(?!www\.w3\.org)/i.test(e.svg));
    for (const s of e.rule.split(/\.\s*/).filter(Boolean)) {
      assert.ok(s.split(/\s+/).length <= 20, `STE sentence > 20 words: ${s}`);
    }
    assert.ok(!/\b(SHOULD|MIGHT|SOME|APPROPRIATE|SOON)\b/.test(e.rule), `vague word in ${e.id}`);
    assert.ok(!/N'T\b|'RE\b|'S\b/.test(e.rule), `contraction in ${e.id}`);
  }
  const eng = m25Engine();
  for (let i = 0; i < 10; i++) eng.step(0.1, 0);
  assert.deepEqual(CX.detectCodexEncounters(new NMBEngine(1, { m25: false })), [], 'flag-off: nothing');
  const tr = CX.createCodexTracker();
  eng.m25.coop.bolideCount = 1;
  eng.m25.presence.quarryDepth[100] = 2;
  eng.m25.chains.lastLaunchEvent = { chainId: 0, faction: 0, tick: 1 };
  eng.m25.coop.asmState[0] = ASM_GATHER;
  let r = CX.updateCodexTracker(tr, CX.detectCodexEncounters(eng), true);
  assert.deepEqual(r.newIds.sort(), ['bolide', 'launch', 'quarry', 'quorum']);
  assert.equal(r.toast, null, 'E86: no toast while a modal is open');
  assert.equal(tr.badge, 4);
  r = CX.updateCodexTracker(tr, CX.detectCodexEncounters(eng), false);
  assert.equal(r.newIds.length, 0, 'unlock once');
  eng.space = { unlocked: true, feralReef: { active: true } };
  r = CX.updateCodexTracker(tr, CX.detectCodexEncounters(eng), false);
  assert.deepEqual(r.newIds, ['reef']);
  assert.match(r.toast, /^FIELD ENTRY ADDED: FERAL BERSERKER REEF$/);
  const html = CX.buildCodexHtml(tr);
  assert.ok(html.includes('m25-codex-new') && html.includes('<svg'));
  CX.markCodexSeen(tr);
  assert.equal(tr.badge, 0);
  assert.ok(CX.buildCodexHtml(CX.createCodexTracker()).includes('NO FIELD ENTRIES YET'));
  assert.deepEqual(CX.createCodexTracker(['reef', 'bogus', 'reef']).unlocked, ['reef']);
  srcHas(readSource('src/main.js'), /codex/i);
});

// ---------------------------------------------------------------- A76 / R87 replay
function makeReplayEngine(seed, cfg) {
  return new NMBEngine(seed, { ...cfg });
}

test('A76 / E87 / E88 Replay: <= 25 KB, bit-identical final hash at 1x/2x/4x/8x, version notice, no storage', () => {
  const live = m25Engine(4242);
  const cap = RP.createReplayCapture(live, { hwTier: 'High', maxProbes: 131071 });
  assert.equal(cap.rec.config.m25, true);
  assert.equal(cap.rec.hwTier, 'High');
  for (let i = 0; i < 600; i++) {
    live.step(0.1, 0);
    if (live.phase === 'contemplation' && live.directivePrompt && !live.directiveLocked) {
      RP.captureInput(cap, live, RP.RI.DIRECTIVE, 1, 0);
      live.chooseDirective(GAME.directives[1].id);
    }
    if (i === 300) {
      const { a, b } = RP.encodeXY(0.12, -0.2);
      RP.captureInput(cap, live, RP.RI.PING, a, (b << 2) | 2);
      RP.captureInput(cap, live, RP.RI.RISK, 2, 0);
    }
  }
  const json = RP.exportReplayJson(cap);
  assert.ok(json.length <= 25600);
  const imp = RP.importReplay(json);
  assert.equal(imp.ok, true);
  assert.equal(imp.data.hwTier, 'High');
  assert.equal(imp.data.maxProbes, 131071);
  const end = 900;
  const hashes = [];
  for (const sp of [1, 2, 4, 8]) {
    const pl = RP.createReplayPlayer(imp.data, makeReplayEngine);
    assert.equal(RP.setReplaySpeed(pl, sp), sp);
    while (!pl.done) RP.advanceReplay(pl, end);
    assert.equal(pl.steps, end);
    hashes.push(RP.replayStateHash(pl.engine));
    assert.ok(pl.engine.m25 && pl.engine.m25.enabled, 'replay config carries m25');
  }
  assert.equal(new Set(hashes).size, 1, `hash differs across speeds: ${hashes}`);
  assert.equal(RP.setReplaySpeed({}, 3), 1, 'unknown speed falls back to 1x');
  // A 60-min input log at a busy click rate stays <= 25 KB (capture stops cleanly at the cap).
  const cap2 = RP.createReplayCapture(live);
  const fake = { totalTime: 0 };
  let accepted = 0;
  for (let t = 0; t < 3600; t += 2) {
    fake.totalTime = t;
    const { a, b } = RP.encodeXY(Math.sin(t), Math.cos(t) * 0.8);
    if (RP.captureInput(cap2, fake, RP.RI.PING, a, (b << 2) | 1)) accepted++;
  }
  assert.ok(RP.exportReplayJson(cap2).length <= 25600);
  assert.ok(accepted > 500);
  assert.ok(RP.importReplay(RP.exportReplayJson(cap2)).ok);
  // E87 notices.
  const bad = RP.importReplay(JSON.stringify({ ...JSON.parse(json), m25Version: 0 }));
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'version_mismatch');
  assert.equal(bad.notice, bad.notice.toUpperCase());
  assert.equal(RP.importReplay('{oops').reason, 'parse_error');
  assert.equal(RP.importReplay('x'.repeat(30000)).reason, 'too_large');
  // E88: replay module never touches storage.
  const src = readSource('src/ux/replay.js');
  assert.ok(!/localStorage|sessionStorage|indexedDB/.test(src.replace(/^\/\/.*$/gm, '')));
  const main = readSource('src/main.js');
  srcHas(main, /replayActive/);
  srcHas(main, /if \(!replayActive\(\)\)[\s\S]{0,80}saveNow|saveNow[\s\S]{0,200}replayActive/, 'saveNow is skipped during replay');
  // Pings round-trip through the encoder.
  const { a, b } = RP.encodeXY(-0.5, 0.33);
  const p = RP.decodeXY(a, ((b << 2) | 3) >> 2);
  assert.ok(Math.abs(p.x + 0.5) < 1e-4 && Math.abs(p.y - 0.33) < 1e-4);
});

// ---------------------------------------------------------------- R62-HW tier selector
test('R87 replay: S2 inputs and gambits record, export and replay through the engine methods', () => {
  const live = m25Engine(4242);
  const cap = RP.createReplayCapture(live);
  const fake = { totalTime: 0 };
  const xy = [[0.12, -0.2], [-0.33, 0.41], [0.5, 0.05], [-0.07, -0.6]];
  const xyTypes = [RP.RI.FOCAL, RP.RI.QUORUM, RP.RI.AVATAR, RP.RI.CHAIN];
  xyTypes.forEach((ty, i) => {
    fake.totalTime = 1 + i;
    const { a, b } = RP.encodeXY(xy[i][0], xy[i][1]);
    assert.ok(RP.captureInput(cap, fake, ty, a, b));
  });
  fake.totalTime = 6; assert.ok(RP.captureInput(cap, fake, RP.RI.REABSORB, 0, 0));
  fake.totalTime = 7; assert.ok(RP.captureInput(cap, fake, RP.RI.SLING, 0, 0));
  const gi = GAME.gambits.length - 1;
  assert.equal(RP.gambitIndex(GAME.gambits[gi].id), gi);
  assert.equal(RP.gambitIndex('no-such-gambit'), -1);
  fake.totalTime = 8; assert.ok(RP.captureInput(cap, fake, RP.RI.GAMBIT, gi, 0));
  const imp = RP.importReplay(RP.exportReplayJson(cap));
  assert.equal(imp.ok, true);
  // Spy engine: the real engine plus recording stubs for the S2 methods.
  const calls = [];
  const spyEngine = (seed, cfg) => {
    const e = new NMBEngine(seed, { ...cfg });
    for (const m of ['toggleFocalCoherence', 'openQuorumCall', 'manifestAvatar', 'growLivingChain']) e[m] = (x, y) => calls.push([m, x, y]);
    e.reabsorbPlayerAvatar = () => calls.push(['reabsorbPlayerAvatar']);
    e.triggerPlayerWhipSling = () => calls.push(['triggerPlayerWhipSling']);
    e.activateGambit = (id) => calls.push(['activateGambit', id]);
    return e;
  };
  const pl = RP.createReplayPlayer(imp.data, spyEngine);
  RP.setReplaySpeed(pl, 8);
  while (!pl.done) RP.advanceReplay(pl, 120);
  const names = calls.map((c) => c[0]);
  assert.deepEqual(names, ['toggleFocalCoherence', 'openQuorumCall', 'manifestAvatar', 'growLivingChain',
    'reabsorbPlayerAvatar', 'triggerPlayerWhipSling', 'activateGambit']);
  calls.slice(0, 4).forEach((c, i) => {
    assert.ok(Math.abs(c[1] - xy[i][0]) < 1e-4 && Math.abs(c[2] - xy[i][1]) < 1e-4, `${c[0]} coords`);
  });
  assert.equal(calls[6][1], GAME.gambits[gi].id);
  // An engine without the S2 methods skips those rows and does not throw.
  const bare = (seed, cfg) => {
    const e = new NMBEngine(seed, { ...cfg });
    for (const m of ['toggleFocalCoherence', 'openQuorumCall', 'manifestAvatar', 'growLivingChain', 'reabsorbPlayerAvatar', 'triggerPlayerWhipSling']) e[m] = undefined;
    return e;
  };
  const pl2 = RP.createReplayPlayer(imp.data, bare);
  assert.doesNotThrow(() => { while (!pl2.done) RP.advanceReplay(pl2, 120); });
  // The HUD maps the recordInput kinds to these codes.
  const hudSrc = readSource('src/m25_hud.js');
  for (const k of ['focal: RP.RI.FOCAL', 'quorum: RP.RI.QUORUM', 'manifestAvatar: RP.RI.AVATAR', 'reabsorbAvatar: RP.RI.REABSORB',
    'livingChain: RP.RI.CHAIN', 'whipSling: RP.RI.SLING', 'gambit: RP.RI.GAMBIT']) assert.ok(hudSrc.includes(k), `m25_hud.js maps ${k}`);
});

test('R62-HW 5-tier selector: resolve, persist in config, save and replay header', () => {
  const store = new Map();
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  assert.equal(HT.loadTierChoice(storage), HT.HW_TIER_AUTO);
  assert.equal(HT.saveTierChoice(storage, 'ultra'), 'Ultra');
  assert.equal(HT.loadTierChoice(storage), 'Ultra');
  assert.equal(HT.loadTierChoice({ getItem: () => { throw new Error('blocked'); } }), HT.HW_TIER_AUTO);
  const expect = { Low: 16384, Mid: 65535, High: 131071, Ultra: 262144, Max: 524288 };
  for (const [k, n] of Object.entries(expect)) {
    const a = HT.resolveActiveTier({ tier: 'Mid' }, k);
    assert.equal(a.tier, k);
    assert.equal(a.maxProbes, n);
    assert.equal(a.source, 'override');
    assert.equal(HT.tierFromMaxProbes(n), k);
  }
  assert.deepEqual(HT.resolveActiveTier({ tier: 'High' }, 'AUTO'), { tier: 'High', maxProbes: 131071, source: 'auto' });
  assert.equal(HT.resolveActiveTier(null, 'bogus').tier, 'Mid');
  assert.equal(HT.tierOptions().length, 6);
  const cfg = HT.applyTierToConfig({ m25: true }, HT.resolveActiveTier('Mid', 'Low'));
  assert.equal(cfg.maxProbes, 16384);
  assert.equal(cfg.hwTier, 'Low');
  // Save round-trip keeps maxProbes + hwTier; a bad label is dropped.
  const eng = new NMBEngine(99, cfg);
  const back = NMBEngine.safeLoad(eng.serialize());
  assert.ok(back, 'save loads');
  assert.equal(back.config.maxProbes, 16384);
  assert.equal(back.config.hwTier, 'Low');
  const raw = JSON.parse(eng.serialize());
  raw.config.hwTier = 'Turbo';
  assert.equal(NMBEngine.safeLoad(JSON.stringify(raw)).config.hwTier, undefined, 'bad tier label dropped');
  // Replay header carries the tier.
  const cap = RP.createReplayCapture(eng, { hwTier: cfg.hwTier, maxProbes: cfg.maxProbes });
  const imp = RP.importReplay(RP.exportReplayJson(cap));
  assert.equal(imp.data.hwTier, 'Low');
  assert.equal(imp.data.config.maxProbes, 16384);
});

// ---------------------------------------------------------------- A77 F9 profiler
test('A77 / E89 F9 profiler lines: active tier, p50/p95/p99, audio voices, GPU: N/A fallback', () => {
  const ring = PF.createSampleRing(60);
  for (let i = 1; i <= 100; i++) PF.pushSample(ring, i);
  const p = PF.percentilesOf(ring.buf, ring.count);
  assert.ok(p.p50 <= p.p95 && p.p95 <= p.p99);
  assert.deepEqual(PF.percentilesOf(new Float32Array(4), 0), { p50: 0, p95: 0, p99: 0 });
  PF.pushSample(ring, NaN);
  noNaN(PF.percentilesOf(ring.buf, ring.count), 'pct');
  const lines = PF.buildProfilerLines({ drawCalls: 17, maxDraws: 20, probes: 65536, frame: p, sim: p, tier: 'Ultra', tierSource: 'override', cap: 262144, voices: 9, maxVoices: 14, gpu: { supported: false }, fogMs: 0.1, terrMs: 0.2, lens: 'none', violations: 0 });
  const text = lines.join('\n');
  assert.match(text, /F9 PROFILER/);
  assert.match(text, /TIER ULTRA \(SET\)/);
  assert.match(text, /GPU: N\/A/);
  assert.match(text, /AUDIO 9\/14 VOICES/);
  assert.match(text, /PROBES 65536/);
  assert.ok(!/NaN|undefined/.test(PF.buildProfilerLines({}).join('')));
  assert.equal(PF.formatGpuLine({ supported: true, ms: 1.234 }), 'GPU: 1.23 ms');
  assert.equal(PF.formatGpuLine({ supported: true, ms: NaN }), 'GPU: WAIT');
  const rend = readSource('src/renderer.js');
  srcHas(rend, /buildProfilerLines/);
  srcHas(rend, /if \(this\.showProfiler/, 'profiler draws only when open (0 draws closed)');
});

// ---------------------------------------------------------------- A81 / R92 surface wonders
test('A81 / E95 Equatorial rail 30-90 deg in line batch, ripples, dust caps, PiP projection', () => {
  const segs = SJ.railSegments();
  assert.equal(segs.length, GAME.m25Ux.juice.railSegs);
  assert.ok(Math.abs(segs[0][0] - 30 / 180) < 1e-9 && Math.abs(segs[segs.length - 1][2] - 90 / 180) < 1e-9);
  for (const s of segs) assert.ok(s[1] === 0 && s[3] === 0, 'on the equator');
  const eng = m25Engine();
  assert.equal(SJ.railBuilt(eng), false);
  eng._getConv().massDriverRing.built = true;
  eng._getConv().massDriverRing.hp = 10;
  assert.equal(SJ.railBuilt(eng), true);
  const rip = SJ.activeRipples([{ x: 0.1, y: 0.1, placedAt: 10 }, { x: 0, y: 0, placedAt: 0 }, { x: NaN, y: 0, placedAt: 10 }], 10.8);
  assert.equal(rip.length, 1);
  noNaN(rip, 'ripple');
  const qd = new Uint8Array(M25_FLOW_CELLS);
  for (let i = 0; i < 200; i++) qd[(i * 37) % M25_FLOW_CELLS] = 1 + (i % 15);
  const dust = SJ.quarryDustMotes(qd, 3.3);
  assert.equal(dust.length, GAME.m25Ux.juice.dustMax);
  noNaN(dust, 'dust');
  assert.deepEqual(SJ.quarryDustMotes(qd, 3.3), dust, 'deterministic');
  assert.deepEqual(SJ.quarryDustMotes(new Uint8Array(M25_FLOW_CELLS), 0), []);
  const pr = SJ.projectGlobe(0, 0, 0, 50, 50, 40);
  assert.ok(pr.visible && pr.x === 50 && pr.y === 50);
  assert.equal(SJ.projectGlobe(1, 0, 0, 50, 50, 40).visible, false, 'far side hidden');
  const packed = TL.packTerrTex(eng.m25.terrTex);
  for (const d of SJ.globeDots(packed, 0, 52, 52, 48)) noNaN({ x: d.x, y: d.y, a: d.a }, 'dot');
  assert.equal(SJ.pipVisible(0.05, false), true);
  assert.equal(SJ.pipVisible(0.5, false), false);
  assert.equal(SJ.pipVisible(0.05, false, 'off'), false);
  assert.equal(SJ.pipVisible(0.05, true), false, 'E95');
  const rend = readSource('src/renderer.js');
  srcHas(rend, /railSegments\(\)[\s\S]{0,600}pushLine/, 'rail pushes into the existing line batch');
  srcHas(readSource('src/main.js') + readSource('v2.html'), /pipCanvas|miniGlobe|equatorialRail/i);
});

test('M4-99 Flag-off parity: m25 off engine runs the same; M4 DOM wiring is gated on GAME.m25x.ux && m25.enabled', () => {
  const a = new NMBEngine(31337, { m25: false });
  const b = new NMBEngine(31337, { m25: false });
  for (let i = 0; i < 300; i++) {
    a.step(0.1, 0);
    b.step(0.1, 0);
  }
  assert.equal(RP.replayStateHash(a), RP.replayStateHash(b));
  assert.equal(a.m25.enabled, false);
  const main = readSource('src/main.js');
  srcHas(main, /GAME\.m25x\.ux/);
  const hud = readSource('src/m25_hud.js');
  srcHas(hud, /m25\.enabled/);
});

// ---------------------------------------------------------------- m25_hud.js glue with a minimal fake DOM
class FakeClassList {
  constructor() { this.s = new Set(); }
  toggle(c, on) { const v = on === undefined ? !this.s.has(c) : Boolean(on); if (v) this.s.add(c); else this.s.delete(c); return v; }
  add(c) { this.s.add(c); }
  remove(c) { this.s.delete(c); }
  contains(c) { return this.s.has(c); }
}
class FakeEl {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.attrs = {};
    this.children = [];
    this.classList = new FakeClassList();
    this.listeners = {};
    this.hidden = false;
    this._html = '';
    this.textContent = '';
    this.width = 0;
    this.height = 0;
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); if (k === 'hidden') this.hidden = true; if (k === 'width') this.width = Number(v); if (k === 'height') this.height = Number(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  hasAttribute(k) { return k in this.attrs; }
  appendChild(c) { this.children.push(c); c.parentNode = this; return c; }
  insertBefore(c) { return this.appendChild(c); }
  remove() {}
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  click() { for (const fn of this.listeners.click || []) fn({ target: this }); }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return null; }
  getContext() { return null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 104, height: 104 }; }
  set innerHTML(v) { this._html = String(v); this.children = []; }
  get innerHTML() { return this._html; }
}
function withFakeDom(fn) {
  const prevDoc = globalThis.document;
  const body = new FakeEl('body');
  const byId = new Map();
  globalThis.document = {
    body,
    createElement: (t) => new FakeEl(t),
    getElementById: (id) => {
      const walk = (n) => { if (n.id === id) return n; for (const c of n.children) { const r = walk(c); if (r) return r; } return null; };
      return walk(body) || byId.get(id) || null;
    }
  };
  try {
    return fn(body);
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
}
function fakeRenderer() {
  return {
    m25ux: {}, hwProfile: { tier: 'High' }, zoom: 0.1, targetZoom: 0.1, targetTilt: 0.72, camLon: 0, camLat: 0,
    followedProbeIdx: -1, hoveredProbeIdx: -1, theaterMode: false, pans: [],
    panToWorld(x, y, z) { this.pans.push([x, y, z]); }, focusWorld(x, y, z, t) { this.pans.push([x, y, z, t]); }, draw() { this.draws = (this.draws || 0) + 1; }
  };
}
function fakeAudio() {
  return { calls: [], activeSfxVoices: 3, updateSpatialAcoustics(p) { this.calls.push(p); return 0; }, playUiClick() {} };
}

test('M4-HUD m25_hud.js glue: flag-off inert, theater H + E79, ticker <= 3 chips, codex silent in modals, birth focus, replay isolation', () => {
  withFakeDom((body) => {
    let modalOpen = false;
    const store = new Map();
    const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
    let engine = new NMBEngine(5, { m25: false, m4: false });
    const renderer = fakeRenderer();
    const audio = fakeAudio();
    const hud = createM25Hud({
      renderer, audio, getEngine: () => engine,
      makeEngine: (seed, cfg) => { const e = new NMBEngine(seed, cfg); e.resetWorld(true); return e; },
      openDialog() {}, closeDialog() {}, isBlockingModalOpen: () => modalOpen,
      modalWorld: null, modalIntro: null, modalEnd: null, storage
    });
    assert.equal(renderer.m25ux.activeTier.tier, 'High', 'AUTO tier follows the detected profile');
    // Flag-off: nothing built, nothing toggled, sim scale 1.
    assert.equal(m25UxActive(engine), false);
    hud.frame(1000, 0.016);
    assert.equal(body.children.length, 0, 'flag-off: no M4 DOM');
    assert.equal(body.classList.contains('m25-glass'), false);
    assert.equal(hud.simScale(), 1);
    assert.equal(hud.onKey({ key: 'h' }), false, 'flag-off: H stays Home');
    assert.equal(audio.calls[audio.calls.length - 1], null, 'flag-off: legacy audio');
    // Flag-on fresh world.
    engine = new NMBEngine(77, { m25: true });
    engine.resetWorld(true);
    hud.markFreshWorld(engine, true);
    assert.equal(m25UxActive(engine), true);
    hud.frame(1016, 0.016);
    assert.ok(body.classList.contains('m25-glass'));
    assert.ok(document.getElementById('pipCanvas'), '#pipCanvas exists');
    assert.ok(document.getElementById('m25Ticker'));
    assert.equal(renderer.m25ux.audioVoices, 3, 'F9 audio voices fed');
    assert.ok(audio.calls[audio.calls.length - 1] && Number.isFinite(audio.calls[audio.calls.length - 1].wetMult));
    // Theater (H) + E79 + E95.
    assert.equal(hud.onKey({ key: 'h' }), true);
    assert.ok(body.classList.contains('theater-mode'));
    assert.equal(renderer.theaterMode, true);
    assert.equal(document.getElementById('m25AlertDot').hidden, false, 'critical-alert dot visible in theater');
    modalOpen = true;
    hud.frame(1032, 0.016);
    assert.equal(body.classList.contains('theater-mode'), false, 'E79: modal restores HUD');
    modalOpen = false;
    hud.frame(1048, 0.016);
    assert.ok(body.classList.contains('theater-mode'));
    hud.frame(1300, 0.2);
    assert.equal(document.getElementById('pipCanvas').hidden, true, 'E95: PiP hidden in theater');
    hud.onKey({ key: 'H' });
    assert.equal(body.classList.contains('theater-mode'), false);
    // Ticker: 5 threats -> <= 3 chips, chip click moves the camera.
    const coop = engine.m25.coop;
    coop.lastBolideCell = 900; coop.lastBolideTick = engine.m25.tick;
    coop.crisprUntil[0] = engine.m25.tick + 1800;
    for (let s = 0; s < 3; s++) { coop.asmState[s] = ASM_GATHER; coop.asmHave[s] = 0; coop.asmNeed[s] = 3; coop.asmDeadline[s] = engine.m25.tick + 10; coop.asmCell[s] = 100 + s; }
    hud.frame(1400, 0.3);
    const ticker = document.getElementById('m25Ticker');
    assert.ok(ticker.children.length > 0 && ticker.children.length <= 3, `chips ${ticker.children.length}`);
    renderer.pans.length = 0;
    ticker.children[0].click();
    assert.equal(renderer.pans.length, 1, 'chip click snaps the camera');
    // Codex: unlock during a modal shows no toast.
    hud.frame(9000, 0.3); // earlier unlock toasts (phage, chain) expire
    hud.frame(9300, 0.3);
    assert.equal(document.getElementById('m25Toast').hidden, true);
    assert.ok(!hud.state.codex.unlocked.includes('quarry'));
    modalOpen = true;
    engine.m25.presence.quarryDepth[50] = 3;
    hud.frame(9600, 0.3);
    assert.equal(document.getElementById('m25Toast').hidden, true, 'E86: silent unlock during a modal');
    assert.ok(hud.state.codex.unlocked.includes('quarry'));
    modalOpen = false;
    // Birth focus: first Avatar -> 0.10x, then back to 1.0x.
    coop.avAlive[0] = 1;
    hud.frame(9900, 0.05);
    assert.equal(hud.simScale(), GAME.m25Ux.birthFocus.scale);
    for (let i = 0; i < 80; i++) hud.frame(10000 + i * 50, 0.05);
    assert.equal(hud.simScale(), 1, 'never stuck at 0.10x');
    // Recording on a fresh world, then isolated playback that never touches storage.
    assert.ok(hud.recordInput('speed', 2));
    assert.ok(hud.recordInput('ping', 0.1, 0.2, 2));
    const before = new Map(store);
    const json = RP.exportReplayJson(hud.state.capture);
    assert.equal(hud.startReplay(json), true);
    assert.equal(hud.replayActive(), true);
    assert.equal(renderer.theaterMode, true, 'theater auto-on during replay');
    for (let i = 0; i < 5; i++) hud.replayFrame(20000 + i * 16, 0.016);
    assert.ok(renderer.draws >= 5, 'replay renders its own engine');
    assert.equal(engine.m25.enabled, true);
    assert.equal(hud.recordInput('speed', 4), false, 'no recording while a replay plays');
    hud.exitReplay();
    assert.equal(hud.replayActive(), false);
    assert.deepEqual([...store.keys()].filter((k) => k !== HT.HW_TIER_PREF_KEY), [...before.keys()].filter((k) => k !== HT.HW_TIER_PREF_KEY), 'E88: storage untouched');
    assert.equal(hud.startReplay(JSON.stringify({ m25Version: 99, seed: 1, inputs: [] })), false, 'E87: version mismatch refused');
    // Chase cam hotkey engages and Escape releases.
    for (let i = 0; i < 20; i++) engine.step(0.1, 0);
    assert.equal(hud.onKey({ key: 'v' }), true);
    assert.notEqual(hud.state.chaseCam.mode, CC.CHASE_OFF);
    hud.onEscape();
    assert.equal(hud.state.chaseCam.mode, CC.CHASE_RELEASE);
  });
});

console.log(`ALL_M25_M4_UX_TESTS_PASS (${passed}/${passed})`);
