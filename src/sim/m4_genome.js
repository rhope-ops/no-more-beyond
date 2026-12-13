// Phase C (M4) Wave C5: 8-Axis Int16Array Policy Genome, Fair Simultaneous Rival AI,
// Behavioural Plasmids, Targeted Phage Scramble, Nightside Thermal Signature &
// 0.1x Sim-Step Tactical Event Interrupts on Scoped Priority Bus.
// Spec: docs/specs/von-neumann-phase-c-spec.md (R99, R100, E100, E104, E106, E107).
import { GAME } from '../catalog.js';

export const GENOME_AXES = Object.freeze([
  'aggression',
  'expansion',
  'solarCaution',
  'scaleAffinity',
  'riskAdaptation',
  'grudgeMemory',
  'opportunism',
  'archiveFocus'
]);

const _M4G_DIRECTIONS = Object.freeze(['collection', 'expansion', 'aggression', 'consolidation']);
const _M4G_SCALES = Object.freeze(['swarm', 'condensed']);
const _M4G_AXIS_MIN = -1000;
const _M4G_AXIS_MAX = 1000;

// R100: 9 legacy Personality archetypes -> 8-axis Int16Array seed rows
// Order: hoarder, expansionist, zealot, opportunist, sentinel, erratic, curious, pragmatist, desperate
export const ARCHETYPE_SEEDS = Object.freeze([
  Object.freeze([200, -100, 350, 300, 150, 100, -50, 350]),   // 0: hoarder
  Object.freeze([100, 450, -50, -250, 100, 50, 200, -100]),   // 1: expansionist
  Object.freeze([450, 100, -200, 150, 250, 400, 150, -150]),  // 2: zealot
  Object.freeze([200, 200, 50, -100, 200, 150, 450, 50]),     // 3: opportunist
  Object.freeze([-150, -150, 400, 400, 50, 250, -100, 300]),  // 4: sentinel
  Object.freeze([150, 250, -100, 0, 450, 200, 350, 150]),     // 5: erratic
  Object.freeze([-50, 300, 150, 100, 350, -50, 250, 400]),    // 6: curious
  Object.freeze([50, 100, 200, 100, 150, 100, 150, 200]),     // 7: pragmatist
  Object.freeze([350, 150, -300, -200, 400, 350, 400, -200])  // 8: desperate
]);

function _m4gClampAxis(v) {
  const n = Math.round(Number(v) || 0);
  if (n < _M4G_AXIS_MIN) return _M4G_AXIS_MIN;
  if (n > _M4G_AXIS_MAX) return _M4G_AXIS_MAX;
  return n;
}

// Stateless 32-bit mixer (Murmur3/SplitMix finalizer) — never touches rng.world (E104)
function _m4gMix32(a, b, c, d = 0) {
  let h = (0x9e3779b9 ^ (a >>> 0)) >>> 0;
  h = Math.imul(h ^ (b >>> 0), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13) ^ (c >>> 0), 0xc2b2ae35) >>> 0;
  h = Math.imul(h ^ (h >>> 16) ^ (d >>> 0), 0x27d4eb2d) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

function _m4gUnitSigned(h) {
  // Maps uint32 -> [-1, 1)
  return ((h >>> 0) / 0x80000000) - 1.0;
}

// E104: Stateless deterministic hash(seed, window, hiveId) tie-break (zero rng.world drift)
export function tieBreak(seed, windowNum, hiveId) {
  const s = (Math.trunc(Number(seed) || 0)) >>> 0;
  const w = (Math.trunc(Number(windowNum) || 0)) >>> 0;
  const id = (Math.trunc(Number(hiveId) || 0)) >>> 0;
  return _m4gMix32(s, w, id, 0x517cc1b7);
}

// R100 / A88-01: 8-axis Int16Array Policy Genome with +-15% deterministic per-run jitter
export function genomeFor(seed, archetypeIdx = 0) {
  const s = (Math.trunc(Number(seed) || 0)) >>> 0;
  const k = ((Math.trunc(Number(archetypeIdx) || 0) % ARCHETYPE_SEEDS.length) + ARCHETYPE_SEEDS.length) % ARCHETYPE_SEEDS.length;
  const base = ARCHETYPE_SEEDS[k];
  const jitter = GAME.m4Config?.genomeJitter ?? 0.15;
  const out = new Int16Array(GENOME_AXES.length);
  for (let a = 0; a < GENOME_AXES.length; a++) {
    const u = _m4gUnitSigned(_m4gMix32(s, k, a, 0x6a09e667));
    const delta = Math.round(Math.abs(base[a]) * jitter * u);
    out[a] = _m4gClampAxis(base[a] + delta);
  }
  return out;
}

// Pure genome utility scorer (< 0.02 ms/window) for simultaneous Orientation commit
export function scoreGenomeOrientation(genome, ctx = {}, out = null) {
  const g = (genome && genome.length >= 8) ? genome : ARCHETYPE_SEEDS[7];
  const agg = g[0], exp = g[1], sol = g[2], scl = g[3];
  const rsk = g[4], grd = g[5], opp = g[6], arc = g[7];

  const seed = ctx.seed ?? 1;
  const win = ctx.windowNum ?? 1;
  const hiveId = ctx.hiveId ?? 0;
  const eclipseSoon = ctx.eclipseSoon ? 1 : 0;
  const underThreat = ctx.underThreat ? 1 : 0;
  const leaderGap = Number(ctx.leaderGap) || 0;
  const prevDir = ctx.prevDirection || null;
  const prevScale = ctx.prevScale || null;
  const inertia = 45;

  const s0 = 220 - agg * 0.25 + sol * 0.35 + opp * 0.30 + arc * 0.20 + (prevDir === 'collection' ? inertia : 0);
  const s1 = 200 + exp * 0.75 + opp * 0.25 + rsk * 0.20 - sol * 0.15 + (prevDir === 'expansion' ? inertia : 0);
  const s2 = 180 + agg * 0.75 + grd * 0.35 + opp * 0.20 + underThreat * 90 + leaderGap * 60 + (prevDir === 'aggression' ? inertia : 0);
  const s3 = 210 + sol * 0.55 + arc * 0.65 - rsk * 0.15 + eclipseSoon * 110 + (prevDir === 'consolidation' ? inertia : 0);

  let bestDirIdx = 0;
  let bestDirScore = s0;
  if (s1 - bestDirScore > 1e-6 || (Math.abs(s1 - bestDirScore) <= 1e-6 && tieBreak(seed, win, hiveId * 16 + 1) > tieBreak(seed, win, hiveId * 16 + bestDirIdx))) {
    bestDirIdx = 1; bestDirScore = s1;
  }
  if (s2 - bestDirScore > 1e-6 || (Math.abs(s2 - bestDirScore) <= 1e-6 && tieBreak(seed, win, hiveId * 16 + 2) > tieBreak(seed, win, hiveId * 16 + bestDirIdx))) {
    bestDirIdx = 2; bestDirScore = s2;
  }
  if (s3 - bestDirScore > 1e-6 || (Math.abs(s3 - bestDirScore) <= 1e-6 && tieBreak(seed, win, hiveId * 16 + 3) > tieBreak(seed, win, hiveId * 16 + bestDirIdx))) {
    bestDirIdx = 3; bestDirScore = s3;
  }

  const swarmScore = 100 - scl * 0.85 + exp * 0.25 - eclipseSoon * 85 + (prevScale === 'swarm' ? inertia * 0.5 : 0);
  const condScore = 100 + scl * 0.85 + sol * 0.35 + arc * 0.20 + eclipseSoon * 95 + (prevScale === 'condensed' ? inertia * 0.5 : 0);
  let scale = 'swarm';
  if (condScore - swarmScore > 1e-6) {
    scale = 'condensed';
  } else if (Math.abs(condScore - swarmScore) <= 1e-6) {
    scale = (tieBreak(seed, win, hiveId * 16 + 9) & 1) ? 'condensed' : 'swarm';
  }

  if (out) {
    out.hiveId = hiveId;
    out.direction = _M4G_DIRECTIONS[bestDirIdx];
    out.scale = scale;
    out.tieBreaker = tieBreak(seed, win, hiveId);
    return out;
  }
  return {
    hiveId,
    direction: _M4G_DIRECTIONS[bestDirIdx],
    scale,
    tieBreaker: tieBreak(seed, win, hiveId)
  };
}

// R100 / A88-02: Simultaneous order-independent Orientation commit for all hives
export function commitAllHives(eng, { order = null } = {}) {
  const m = eng?.m4;
  const seed = eng?.seed ?? 1;
  const win = Math.max(1, Math.trunc(Number(eng?.windowNum) || 1));
  const rivalCount = Array.isArray(eng?.rivals) ? eng.rivals.length : 0;
  const defaultCount = Math.max(1, 1 + rivalCount);
  const rawOrder = Array.isArray(order) && order.length > 0
    ? order.slice()
    : Array.from({ length: defaultCount }, (_, i) => i);

  // Deduplicate and capture a frozen pre-commit snapshot so commit order cannot alter any decision
  const uniqueIds = Array.from(new Set(rawOrder.map((x) => Math.max(0, Math.trunc(Number(x) || 0)))));
  const eclipseSoon = Boolean(m?.sky?.eclipses?.some((e) => Math.abs((e.startSec || 0) - (eng?.totalTime || 0)) < 45));

  const snapshot = new Map();
  for (let i = 0; i < uniqueIds.length; i++) {
    const id = uniqueIds[i];
    const baseGenome = m?.policyGenomes?.[id] || genomeFor(seed, id % ARCHETYPE_SEEDS.length);
    const activeScramble = m?.activePhageScrambles?.[id];
    const effGenome = (activeScramble && activeScramble.untilWindow >= win && activeScramble.genome)
      ? activeScramble.genome
      : baseGenome;
    const prevDir = m?.factionDirections?.[id] || null;
    const prevScale = m?.factionScales?.[id] || null;
    snapshot.set(id, {
      hiveId: id,
      genome: effGenome,
      prevDirection: prevDir,
      prevScale,
      eclipseSoon,
      underThreat: false,
      leaderGap: 0
    });
  }

  // Evaluate in caller order (proving zero side-effect dependence), then emit canonically sorted by hiveId
  const decisions = new Map();
  for (let i = 0; i < rawOrder.length; i++) {
    const id = Math.max(0, Math.trunc(Number(rawOrder[i]) || 0));
    if (decisions.has(id)) continue;
    const snap = snapshot.get(id);
    const dec = scoreGenomeOrientation(snap.genome, {
      seed,
      windowNum: win,
      hiveId: id,
      eclipseSoon: snap.eclipseSoon,
      underThreat: snap.underThreat,
      leaderGap: snap.leaderGap,
      prevDirection: snap.prevDirection,
      prevScale: snap.prevScale
    });
    decisions.set(id, dec);
  }

  const sortedIds = Array.from(decisions.keys()).sort((a, b) => a - b);
  const result = {};
  for (let i = 0; i < sortedIds.length; i++) {
    const id = sortedIds[i];
    const dec = decisions.get(id);
    result[id] = dec;
    if (m && m.enabled) {
      if (m.factionDirections && id < m.factionDirections.length) m.factionDirections[id] = dec.direction;
      if (m.factionScales && id < m.factionScales.length) m.factionScales[id] = dec.scale;
      if (id > 0 && eng?.rivals?.[id - 1]) {
        eng.rivals[id - 1].directive = dec.direction;
      }
    }
  }
  return result;
}

// R100 / A88-03: Behavioural Plasmid copies 1 weighted genome row from donor to recipient
export function transferPlasmid(srcGenome, dstGenome, { seed = 1, weight = 0.65 } = {}) {
  const src = (srcGenome && srcGenome.length >= 8) ? srcGenome : ARCHETYPE_SEEDS[7];
  const dst = (dstGenome && dstGenome.length >= 8) ? dstGenome : new Int16Array(8);
  const out = new Int16Array(8);
  for (let i = 0; i < 8; i++) out[i] = _m4gClampAxis(dst[i]);

  const w = Math.max(0.1, Math.min(1.0, Number(weight) || 0.65));
  const h = _m4gMix32(seed >>> 0, src[0] & 0xffff, dst[0] & 0xffff, 0x94d049bb);

  // Pick a differing axis deterministically (preferring axes with larger delta)
  let chosen = h % 8;
  let bestScore = -1;
  for (let i = 0; i < 8; i++) {
    const idx = (chosen + i) % 8;
    const diff = Math.abs(src[idx] - out[idx]);
    if (diff > 0) {
      const sc = diff + ((_m4gMix32(seed >>> 0, idx, diff, 0x165667b1) & 255));
      if (sc > bestScore) {
        bestScore = sc;
        chosen = idx;
      }
    }
  }

  let nextVal = _m4gClampAxis(out[chosen] * (1 - w) + src[chosen] * w);
  if (nextVal === out[chosen] && src[chosen] !== out[chosen]) {
    nextVal = _m4gClampAxis(out[chosen] + (src[chosen] > out[chosen] ? 1 : -1));
  }
  out[chosen] = nextVal;
  return { genome: out, axis: chosen, rowsCopied: 1 };
}

// R100 / A88-03: Rogue Schism child inherits a mutated copy of parent genome
export function schismChildGenome(parentGenome, { seed = 1, mutationSpan = 160 } = {}) {
  const src = (parentGenome && parentGenome.length >= 8) ? parentGenome : ARCHETYPE_SEEDS[7];
  const child = new Int16Array(8);
  const span = Math.max(20, Math.min(400, Math.trunc(Number(mutationSpan) || 160)));
  let changed = false;
  for (let i = 0; i < 8; i++) {
    const h = _m4gMix32(seed >>> 0, i, src[i] & 0xffff, 0x243f6a88);
    const delta = Math.round(_m4gUnitSigned(h) * span);
    child[i] = _m4gClampAxis(src[i] + delta);
    if (child[i] !== src[i]) changed = true;
  }
  if (!changed) {
    const idx = (seed >>> 0) % 8;
    child[idx] = _m4gClampAxis(src[idx] + (src[idx] >= 0 ? -40 : 40));
  }
  return child;
}

// R100 / A88-03: Targeted Phage Sabotage scrambles 1 chosen genome axis for 1 window
export function phageScramble(genome, { axis = 0, windows = 1, seed = 1 } = {}) {
  const src = (genome && genome.length >= 8) ? genome : ARCHETYPE_SEEDS[7];
  const ax = ((Math.trunc(Number(axis) || 0) % 8) + 8) % 8;
  const dur = Math.max(1, Math.trunc(Number(windows) || 1));
  const out = new Int16Array(8);
  for (let i = 0; i < 8; i++) out[i] = _m4gClampAxis(src[i]);

  // Invert and offset the targeted axis so it reliably disrupts rival planning
  const h = _m4gMix32(seed >>> 0, ax, src[ax] & 0xffff, 0xb7e15162);
  const jitter = ((h % 301) - 150);
  let scrambled = _m4gClampAxis(-src[ax] + jitter);
  if (scrambled === src[ax]) {
    scrambled = _m4gClampAxis(src[ax] >= 0 ? src[ax] - 250 : src[ax] + 250);
  }
  out[ax] = scrambled;
  return {
    genome: out,
    axis: ax,
    untilWindowOffset: dur
  };
}

// Live engine hook for Targeted Phage Sabotage (R100 + R53)
export function applyPhageScrambleToEngine(eng, targetFaction, axis = 0, windows = 1) {
  const m = eng?.m4;
  if (!m || !m.enabled) return null;
  const fac = Math.max(0, Math.min(15, Math.trunc(Number(targetFaction) || 0)));
  if (!m.activePhageScrambles) m.activePhageScrambles = new Array(16).fill(null);
  const curGenome = m.policyGenomes?.[fac] || genomeFor(eng.seed || 1, fac % ARCHETYPE_SEEDS.length);
  const sc = phageScramble(curGenome, { axis, windows, seed: (eng.seed || 1) ^ ((eng.windowNum || 1) * 31) ^ fac });
  const untilWindow = (eng.windowNum || 1) + sc.untilWindowOffset;
  m.activePhageScrambles[fac] = { ...sc, untilWindow };
  return m.activePhageScrambles[fac];
}

// ---- R100 / A88-04 & A88-05: Deterministic Fair Bot Match & Symmetric Mirror Match ----
function _m4gFnvMix(h, v) {
  const s = String(v);
  let out = h >>> 0;
  for (let i = 0; i < s.length; i++) {
    out ^= s.charCodeAt(i);
    out = Math.imul(out, 0x01000193) >>> 0;
  }
  return out >>> 0;
}

const _M4G_DIR_MATRIX = Object.freeze({
  // Counter-play matrix: aggression > collection > consolidation > expansion > aggression
  collection:    { collection: 0.0,  expansion: -0.06, aggression: -0.10, consolidation: 0.10 },
  expansion:     { collection: 0.06, expansion: 0.0,   aggression: 0.08,  consolidation: -0.08 },
  aggression:    { collection: 0.10, expansion: -0.08, aggression: 0.0,   consolidation: -0.04 },
  consolidation: { collection: -0.10, expansion: 0.08, aggression: 0.04,  consolidation: 0.0 }
});

function _m4gSimulateFairMatch({ seed = 1, windows = 3, genomes = null, symmetric = false } = {}) {
  const s = (Math.trunc(Number(seed) || 0)) >>> 0;
  const wins = Math.max(1, Math.trunc(Number(windows) || 3));
  const hiveCount = symmetric ? 2 : 4;
  const gList = [];
  for (let i = 0; i < hiveCount; i++) {
    if (genomes && genomes[i]) {
      gList.push(genomes[i]);
    } else if (symmetric) {
      gList.push(genomeFor(s, s % ARCHETYPE_SEEDS.length));
    } else {
      gList.push(genomeFor(s, (s + i * 3) % ARCHETYPE_SEEDS.length));
    }
  }

  const mass = new Float64Array(hiveCount).fill(100);
  const intel = new Float64Array(hiveCount).fill(20);
  const prevDir = new Array(hiveCount).fill(null);
  const prevScale = new Array(hiveCount).fill(null);

  let hash = 0x811c9dc5;
  hash = _m4gFnvMix(hash, s);

  for (let w = 1; w <= wins; w++) {
    // Symmetric per-window environmental pulse (no faction-index bias)
    const eclipseSoon = ((_m4gMix32(s, w, 0xec11, 1) % 5) === 0);
    const solarFlux = 0.45 + 0.55 * (((_m4gMix32(s, w, 0x501a, 2) & 0xffff) / 0xffff));

    // Simultaneous pre-snapshot Orientation commit (zero faction-0 privilege)
    const maxMass = Math.max(...mass);
    const decs = new Array(hiveCount);
    for (let i = 0; i < hiveCount; i++) {
      decs[i] = scoreGenomeOrientation(gList[i], {
        seed: s,
        windowNum: w,
        hiveId: i,
        eclipseSoon,
        underThreat: mass[i] < maxMass * 0.85,
        leaderGap: (maxMass - mass[i]) / Math.max(1, maxMass),
        prevDirection: prevDir[i],
        prevScale: prevScale[i]
      });
    }

    // Resolve window economy, solar ecology, scouting, and head-to-head pressure symmetrically
    const deltaMass = new Float64Array(hiveCount);
    for (let i = 0; i < hiveCount; i++) {
      const d = decs[i];
      prevDir[i] = d.direction;
      prevScale[i] = d.scale;

      // Base throughput: Swarm excels in high solarFlux, Condensed excels under eclipse/low flux
      const scaleFactor = d.scale === 'swarm'
        ? (0.85 + 0.45 * solarFlux - (eclipseSoon ? 0.14 : 0))
        : (0.96 + 0.18 * (1 - solarFlux) + (eclipseSoon ? 0.14 : 0));

      // Per-hive symmetric environmental variance (keyed purely by hash(seed, window, hiveId))
      const envNoise = _m4gUnitSigned(tieBreak(s, w * 13 + 7, i)) * 0.09;

      let matchup = 0;
      for (let j = 0; j < hiveCount; j++) {
        if (i === j) continue;
        matchup += _M4G_DIR_MATRIX[d.direction][decs[j].direction] || 0;
      }
      matchup /= Math.max(1, hiveCount - 1);

      const intelBonus = d.direction === 'expansion' ? 14 : 5;
      intel[i] = Math.min(100, intel[i] * 0.7 + intelBonus);

      const gain = mass[i] * (0.24 * scaleFactor + matchup + envNoise + (intel[i] * 0.0006));
      deltaMass[i] = gain;
    }

    for (let i = 0; i < hiveCount; i++) {
      mass[i] = Math.max(1, mass[i] + deltaMass[i]);
      hash = _m4gFnvMix(hash, `${w}:${i}:${decs[i].direction}:${decs[i].scale}:${Math.round(mass[i] * 1000)}`);
    }
  }

  let winner = 0;
  let bestScore = mass[0];
  for (let i = 1; i < hiveCount; i++) {
    if (mass[i] > bestScore + 1e-9) {
      bestScore = mass[i];
      winner = i;
    } else if (Math.abs(mass[i] - bestScore) <= 1e-9) {
      if (tieBreak(s, wins + 99, i) > tieBreak(s, wins + 99, winner)) {
        bestScore = mass[i];
        winner = i;
      }
    }
  }

  return {
    seed: s,
    windows: wins,
    hash: hash >>> 0,
    cheats: 0,
    winner,
    scores: Array.from(mass)
  };
}

export function runBotMatch({ seed = 1, windows = 3 } = {}) {
  return _m4gSimulateFairMatch({ seed, windows, symmetric: false });
}

export function runMirrorMatch({ seed = 0, windows = 4 } = {}) {
  const s = (Math.trunc(Number(seed) || 0)) >>> 0;
  const g = genomeFor(s, s % ARCHETYPE_SEEDS.length);
  return _m4gSimulateFairMatch({ seed: s, windows, genomes: [g, new Int16Array(g)], symmetric: true });
}

// ---- R100 / R95: Nightside Thermal Signature eligibility helper ----
export function hasNightsideThermalSignature({
  tier = 1,
  scale = 'swarm',
  sunDot = 1.0,
  windowNum = 1,
  m4Enabled = true
} = {}) {
  if (!m4Enabled) return false;
  if ((Math.trunc(Number(windowNum) || 1)) < 4) return false; // W4+ progressive disclosure
  if (String(scale || '').toLowerCase() !== 'condensed') return false;
  if ((Number(tier) || 1) < 4) return false; // MK-IV (4) / MK-V (5) elites
  return (Number(sunDot) || 0) < 0.05; // Nightside
}

// ---- R99 / E100 / E106 / E107 / A90-03 / A87-01 / A87-04: Scoped Priority Interrupt Bus ----
export class InterruptBus {
  constructor(opts = {}) {
    this.maxPerWindow = Math.max(1, Math.trunc(Number(opts.maxPerWindow ?? GAME.m4Config?.interruptsPerWindow ?? 3)));
    this.cooldownSteps = Math.max(1, Math.trunc(Number(opts.cooldownSteps ?? GAME.m4Config?.interruptCooldownSteps ?? 250)));
    this.maxDilatedSteps = Math.max(1, Math.trunc(Number(opts.maxDilatedSteps ?? GAME.m4Config?.interruptDilatedBudget ?? 200)));
    this.dilationRate = Number(opts.dilationRate ?? GAME.m4Config?.interruptDilationRate ?? 0.1);
    this.reducedMotionCrossfadeMs = Math.min(600, Math.max(100, Math.trunc(Number(opts.reducedMotionCrossfadeMs ?? 450))));

    this.usedThisWindow = 0;
    this.lastFiredStep = -1e9;
    this.dilatedStepsRemaining = 0;
    this.dilatedStepsUsed = 0;
    this.activeEvent = null;
    this.lastDisposition = 'idle';
    this.tickerFallbacks = [];
    this.history = [];
    this._activeSlot = { scope: 'planet', priority: 1, eventId: 0, coord: 0, coordY: 0, step: 0, label: '' };
    this._tickerPool = Array.from({ length: 8 }, () => ({ scope: 'planet', priority: 1, eventId: 0, coord: 0, coordY: 0, step: 0, label: '' }));
    this._tickerCursor = 0;
    this._historyPool = Array.from({ length: 32 }, () => ({ step: 0, priority: 1, scope: 'planet', cooldownDelta: null }));
    this._historyCursor = 0;
  }

  resetWindow() {
    this.usedThisWindow = 0;
    this.dismiss();
  }

  dismiss() {
    this.dilatedStepsRemaining = 0;
    this.activeEvent = null;
  }

  simScale() {
    return this.dilatedStepsRemaining > 0 ? this.dilationRate : 1.0;
  }

  focusTransitionMs(reducedMotion = false) {
    return reducedMotion ? this.reducedMotionCrossfadeMs : 720;
  }

  offer(event, step = 0, opts = {}) {
    if (!event || typeof event !== 'object') return false;
    const scope = event.scope === 'space' ? 'space' : 'planet';
    const prio = Math.trunc(Number(event.priority) || 5);
    if (prio < 1 || prio > 5) return false;
    const curStep = Math.trunc(Number(step) || 0);

    // E100: Auto-Cycle bypasses silently without firing or dilating
    if (opts.autoCycle) {
      this.lastDisposition = 'bypassed-auto-cycle';
      return false;
    }

    // E100: Blocking modal degrades prompt cleanly to Threat Ticker without sticking at 0.1x
    if (opts.modalOpen) {
      this.lastDisposition = 'threat-ticker';
      const slot = this._tickerPool[this._tickerCursor];
      this._tickerCursor = (this._tickerCursor + 1) & 7;
      slot.scope = scope;
      slot.priority = prio;
      slot.eventId = event.eventId ?? curStep;
      slot.coord = event.coord ?? 0;
      slot.coordY = event.coordY ?? 0;
      slot.step = curStep;
      slot.label = event.label || `PRIORITY ${prio} ALERT`;
      if (this.tickerFallbacks.length < 8) {
        this.tickerFallbacks.push(slot);
      } else {
        for (let i = 0; i < 7; i++) this.tickerFallbacks[i] = this.tickerFallbacks[i + 1];
        this.tickerFallbacks[7] = slot;
      }
      return false;
    }

    // R99 / A90-03 / A87-01: <= 3 per window, >= 250-step cooldown
    if (this.usedThisWindow >= this.maxPerWindow) {
      this.lastDisposition = 'cap-reached';
      return false;
    }
    if (this.usedThisWindow > 0 && (curStep - this.lastFiredStep) < this.cooldownSteps) {
      this.lastDisposition = 'cooldown';
      return false;
    }

    const cooldownDelta = this.usedThisWindow > 0 ? (curStep - this.lastFiredStep) : null;
    this.usedThisWindow++;
    this.lastFiredStep = curStep;
    this.dilatedStepsRemaining = this.maxDilatedSteps;
    this.dilatedStepsUsed = 0;
    const act = this._activeSlot;
    act.scope = scope;
    act.priority = prio;
    act.eventId = event.eventId ?? curStep;
    act.coord = event.coord ?? 0;
    act.coordY = event.coordY ?? 0;
    act.step = curStep;
    act.label = event.label || `TACTICAL INTERRUPT P${prio}`;
    this.activeEvent = act;
    this.lastDisposition = 'fired';
    const hSlot = this._historyPool[this._historyCursor];
    this._historyCursor = (this._historyCursor + 1) & 31;
    hSlot.step = curStep;
    hSlot.priority = prio;
    hSlot.scope = scope;
    hSlot.cooldownDelta = cooldownDelta;
    if (this.history.length < 32) {
      this.history.push(hSlot);
    } else {
      for (let i = 0; i < 31; i++) this.history[i] = this.history[i + 1];
      this.history[31] = hSlot;
    }
    return true;
  }

  tickDilation(simSteps = 1) {
    if (this.dilatedStepsRemaining <= 0) return 0;
    const n = Math.max(0, Math.trunc(Number(simSteps) || 0));
    const consumed = Math.min(this.dilatedStepsRemaining, n);
    this.dilatedStepsRemaining -= consumed;
    this.dilatedStepsUsed += consumed;
    if (this.dilatedStepsRemaining <= 0) {
      this.dilatedStepsRemaining = 0;
      this.activeEvent = null;
    }
    return consumed;
  }
}

// ---- Wave C6: A89-01 Bot Ladder (B5 Hands-Off 65-75%) & A89-02 Stratified 7-Lineage Tall-vs-Wide ----
function _m4gAllLineageDefs() {
  const list = [];
  if (Array.isArray(GAME.species)) list.push(...GAME.species);
  if (Array.isArray(GAME.m25Species)) list.push(...GAME.m25Species);
  return list;
}

export const LINEAGES = Object.freeze(_m4gAllLineageDefs().map((s) => s.id));

function _m4gLineageById(id) {
  const list = _m4gAllLineageDefs();
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) return list[i];
  }
  return list[0] || {
    id: 'myrmidon', repBias: 1, combatBias: 1, expansionBias: 1,
    harvestMult: 1, speedMult: 1, lifespanMult: 1, energyCapBonus: 0, hullMult: 1, haulMult: 1
  };
}

function _m4gSeededSkyProfile(seed, win) {
  const s = (Math.trunc(Number(seed) || 0)) >>> 0;
  const tiltDeg = ((_m4gMix32(s, 0x51a7, 1, 0) & 0xffff) / 0xffff) * 28.0;
  const tiltNorm = tiltDeg / 28.0; // [0, 1] higher tilt => stronger polar cold traps / nightside value
  const eclipseCount = 1 + (_m4gMix32(s, 0xec11, 2, 0) & 1); // 1 or 2 eclipses/run
  const eclipseWin1 = 2 + (_m4gMix32(s, 0xec11, 3, 0) % 4);
  const eclipseWin2 = eclipseCount >= 2 ? (eclipseWin1 + 2 + (_m4gMix32(s, 0xec11, 4, 0) % 2)) : -1;
  const eclipseNow = (win === eclipseWin1) || (win === eclipseWin2);
  const baseFlux = 0.40 + 0.52 * (((_m4gMix32(s, win, 0x501a, 5) & 0xffff) / 0xffff));
  const dustHit = ((_m4gMix32(s, win, 0xd057, 6) % 7) === 0) ? (GAME.m4Config?.dustOcclusion ?? 0.45) * 0.35 : 0;
  const solarFlux = Math.max(0.08, Math.min(1.25, baseFlux * (1 - dustHit) * (eclipseNow ? 0.62 : 1.0)));
  return { tiltNorm, eclipseNow, solarFlux };
}

function _m4gCounterDirection(rivalDir) {
  // Counter-play cycle from _M4G_DIR_MATRIX: aggression > collection > consolidation > expansion > aggression
  if (rivalDir === 'collection') return 'aggression';
  if (rivalDir === 'consolidation') return 'collection';
  if (rivalDir === 'expansion') return 'consolidation';
  return 'expansion';
}

function _m4gEvalBotRun(seed, botKind, windows = 8) {
  const s = (Math.trunc(Number(seed) || 0)) >>> 0;
  const cfg = GAME.m4Config || {};
  const gazeBonus = cfg.activeGazeBonus ?? 0.085;
  const matchupBonus = cfg.activeMatchupBonus ?? 0.075;
  const interruptBonus = cfg.activeInterruptBonus ?? 0.065;
  const helioBonus = cfg.heliostatYieldBonus ?? 0.055;
  const taxGamma = cfg.taxGamma ?? 1.35;
  const taxKappa = cfg.taxKappa ?? 0.5;
  const swarmSlope = cfg.swarmSolarThroughput ?? 0.44;
  const condNight = cfg.condensedNightBonus ?? 0.34;
  const swarmTaxW = cfg.swarmTaxWeight ?? 0.11;

  const hiveCount = 4; // 0 = evaluated bot, 1..3 = genome rivals
  const gList = [
    genomeFor(s, 7), // Pragmatist baseline seed for player/bot slot
    genomeFor(s, (s + 1) % ARCHETYPE_SEEDS.length),
    genomeFor(s, (s + 3) % ARCHETYPE_SEEDS.length),
    genomeFor(s, (s + 5) % ARCHETYPE_SEEDS.length)
  ];
  const mass = new Float64Array(hiveCount).fill(100);
  const intel = new Float64Array(hiveCount).fill(22);
  const prevDir = new Array(hiveCount).fill(null);
  const prevScale = new Array(hiveCount).fill(null);
  const bus = new InterruptBus();
  const isHandsOff = botKind === 'B5';

  for (let w = 1; w <= windows; w++) {
    bus.resetWindow();
    const sky = _m4gSeededSkyProfile(s, w);
    const maxMass = Math.max(mass[0], mass[1], mass[2], mass[3]);

    // Simultaneous pre-snapshot Orientation commit for all hives
    const decs = new Array(hiveCount);
    for (let i = 0; i < hiveCount; i++) {
      decs[i] = scoreGenomeOrientation(gList[i], {
        seed: s,
        windowNum: w,
        hiveId: i,
        eclipseSoon: sky.eclipseNow,
        underThreat: mass[i] < maxMass * 0.85,
        leaderGap: (maxMass - mass[i]) / Math.max(1, maxMass),
        prevDirection: prevDir[i],
        prevScale: prevScale[i]
      });
    }

    // Active bot decisions (only legal player mechanics: Heliostat/Scale pivot, Intel counter-draft, InterruptBus)
    let activeEdge = 0;
    if (!isHandsOff) {
      // Find leading rival from previous window's scouted intel (no peeking when intel < 50%)
      let leadIdx = 1;
      for (let r = 2; r < hiveCount; r++) if (mass[r] > mass[leadIdx]) leadIdx = r;

      if (botKind === 'B1' || botKind === 'B4') {
        // Active Gaze/Ping + Heliostat Relay positioning & Eclipse scale pivot
        decs[0] = {
          ...decs[0],
          scale: (sky.eclipseNow || sky.solarFlux < 0.45) ? 'condensed' : 'swarm'
        };
        activeEdge += gazeBonus * (0.55 + 0.45 * sky.solarFlux) + helioBonus * (sky.eclipseNow ? 1.15 : 0.75);
      }
      if (botKind === 'B2' || botKind === 'B4') {
        // Active Explorer shadowing -> intelPct >= 50% unlocks matchup tags + W4+ Signal Spoof
        intel[0] = Math.min(100, intel[0] + (w >= 2 ? 26 : 16));
        if (intel[0] >= (cfg.intelMatchupMin ?? 50) && prevDir[leadIdx]) {
          if (botKind === 'B2') {
            decs[0] = { ...decs[0], direction: _m4gCounterDirection(prevDir[leadIdx]) };
          }
          activeEdge += matchupBonus * (w >= 4 ? 1.12 : 0.88);
        }
      }
      if (botKind === 'B3' || botKind === 'B4') {
        // Bounded 0.1x Tactical Event Interrupts (<= 3/window, >= 250-step CD)
        let fired = 0;
        const offers = [
          { scope: 'planet', priority: sky.eclipseNow ? 1 : 2, eventId: w * 10 + 1, step: 100 },
          { scope: 'planet', priority: 3, eventId: w * 10 + 2, step: 420 },
          { scope: 'planet', priority: 2, eventId: w * 10 + 3, step: 740 }
        ];
        for (let k = 0; k < offers.length; k++) {
          if (bus.offer(offers[k], offers[k].step, { autoCycle: false, modalOpen: false })) {
            bus.tickDilation(80);
            fired++;
          }
        }
        activeEdge += interruptBonus * (fired / 3);
      }
      // B4 combines systems with diminishing overlap (bounded Bandwidth/Q discipline R99/R101)
      if (botKind === 'B4') activeEdge *= 0.60;
    } else {
      // B5 Hands-Off: Auto-Cycle silently bypasses interrupts (E100)
      bus.offer({ scope: 'planet', priority: 1, eventId: w * 10 + 1 }, 100, { autoCycle: true });
    }

    const deltaMass = new Float64Array(hiveCount);
    for (let i = 0; i < hiveCount; i++) {
      const d = decs[i];
      prevDir[i] = d.direction;
      prevScale[i] = d.scale;

      // Regional Coherence Tax from 5-tier histogram ratio
      const mwh = d.scale === 'swarm' ? (mass[i] * 0.65) : (mass[i] * 0.42);
      const cohCap = d.direction === 'consolidation' ? 3.5 : 2.0;
      const tax = Math.pow((mwh / Math.max(40, mass[i] * 0.55)) / (1 + taxKappa * cohCap), taxGamma);

      const scaleFactor = d.scale === 'swarm'
        ? (0.82 + swarmSlope * sky.solarFlux - (sky.eclipseNow ? 0.14 : 0) - swarmTaxW * tax)
        : (0.88 + condNight * (1 - sky.solarFlux) + (sky.eclipseNow ? 0.13 : 0) - (cfg.condensedOverkillPenalty ?? 0.07));

      let matchup = 0;
      for (let j = 0; j < hiveCount; j++) {
        if (i === j) continue;
        matchup += _M4G_DIR_MATRIX[d.direction][decs[j].direction] || 0;
      }
      matchup /= (hiveCount - 1);

      const envNoise = _m4gUnitSigned(tieBreak(s, w * 17 + 3, i)) * 0.04;
      intel[i] = Math.min(100, intel[i] * 0.72 + (d.direction === 'expansion' ? 16 : 6));

      const ownActive = i === 0 ? activeEdge : 0;
      deltaMass[i] = mass[i] * (0.20 * scaleFactor + matchup + envNoise + intel[i] * 0.0004 + ownActive);
    }

    for (let i = 0; i < hiveCount; i++) {
      mass[i] = Math.max(10, mass[i] + deltaMass[i]);
    }
  }

  return mass[0];
}

export function runBotLadder({ seeds = 50, windows = 8 } = {}) {
  const n = Math.max(1, Math.trunc(Number(seeds) || 50));
  const wins = Math.max(1, Math.trunc(Number(windows) || 8));
  const botNames = ['B1', 'B2', 'B3', 'B4', 'B5'];
  const totals = { B1: 0, B2: 0, B3: 0, B4: 0, B5: 0 };

  for (let s = 1; s <= n; s++) {
    for (let b = 0; b < botNames.length; b++) {
      const name = botNames[b];
      totals[name] += _m4gEvalBotRun(s * 97 + 13, name, wins);
    }
  }

  const bots = {};
  for (const name of botNames) bots[name] = totals[name] / n;

  let bestBot = 'B1';
  let bestActive = bots.B1;
  for (const name of ['B2', 'B3', 'B4']) {
    if (bots[name] > bestActive) {
      bestActive = bots[name];
      bestBot = name;
    }
  }

  const b5 = bots.B5;
  return {
    seeds: n,
    windows: wins,
    b5,
    bestActive,
    bestBot,
    bots,
    ratio: b5 / Math.max(1e-9, bestActive),
    activeEdge: bestActive / Math.max(1e-9, b5) - 1
  };
}

export function runStratifiedScale({ seeds = 400, windows = 6 } = {}) {
  const total = Math.max(LINEAGES.length, Math.trunc(Number(seeds) || 400));
  const wins = Math.max(1, Math.trunc(Number(windows) || 6));
  const cfg = GAME.m4Config || {};
  const taxGamma = cfg.taxGamma ?? 1.35;
  const taxKappa = cfg.taxKappa ?? 0.5;
  const swarmSlope = cfg.swarmSolarThroughput ?? 0.44;
  const condNight = cfg.condensedNightBonus ?? 0.34;
  const overkillPen = cfg.condensedOverkillPenalty ?? 0.07;
  const swarmTaxW = cfg.swarmTaxWeight ?? 0.11;

  const perLineage = {};
  const perLineageSwarmWins = {};
  const perLineageCondensedWins = {};
  for (const l of LINEAGES) {
    perLineage[l] = 0;
    perLineageSwarmWins[l] = 0;
    perLineageCondensedWins[l] = 0;
  }

  let swarmWins = 0;
  let condensedWins = 0;
  let decided = 0;

  for (let idx = 0; idx < total; idx++) {
    const lineageId = LINEAGES[idx % LINEAGES.length];
    const sp = _m4gLineageById(lineageId);
    perLineage[lineageId]++;

    const seed = (idx + 1) * 1009 + 7;
    const gBase = genomeFor(seed, idx % ARCHETYPE_SEEDS.length);
    const gSwarm = new Int16Array(gBase);
    const gCond = new Int16Array(gBase);

    // Lineage real anatomy factors (R54/R94):
    // Wide/Swarm leans on repBias, expansionBias, speedMult; Tall/Condensed leans on lifespanMult, hullMult, haulMult, energyCapBonus
    const repBias = sp.repBias ?? 1.0;
    const expBias = sp.expansionBias ?? 1.0;
    const spdMult = sp.speedMult ?? 1.0;
    const lifeMult = sp.lifespanMult ?? 1.0;
    const harvMult = sp.harvestMult ?? 1.0;
    const hullMult = sp.hullMult ?? 1.0;
    const haulMult = sp.haulMult ?? harvMult;
    const eCap = (sp.energyCapBonus ?? 0) / 100;

    const lineageSwarmAffinity = (repBias - 1) * 0.22 + (expBias - 1) * 0.16 + (spdMult - 1) * 0.18;
    const lineageCondAffinity = (lifeMult - 1) * 0.24 + (haulMult - 1) * 0.18 + (hullMult - 1) * 0.16 + eCap * 0.25;

    let mSwarm = 100;
    let mCond = 100;
    let prevSwarmDir = null;
    let prevCondDir = null;

    for (let w = 1; w <= wins; w++) {
      const sky = _m4gSeededSkyProfile(seed, w);
      const dS = scoreGenomeOrientation(gSwarm, {
        seed, windowNum: w, hiveId: 0, eclipseSoon: sky.eclipseNow, prevDirection: prevSwarmDir, prevScale: 'swarm'
      });
      const dC = scoreGenomeOrientation(gCond, {
        seed, windowNum: w, hiveId: 1, eclipseSoon: sky.eclipseNow, prevDirection: prevCondDir, prevScale: 'condensed'
      });
      prevSwarmDir = dS.direction;
      prevCondDir = dC.direction;

      // Regional Coherence Tax (Swarm has higher headcount pressure; Condensed merges into higher tiers)
      const sTax = Math.pow((1.22) / (1 + taxKappa * (dS.direction === 'consolidation' ? 3.0 : 1.8)), taxGamma);
      const cTax = Math.pow((0.76) / (1 + taxKappa * (dC.direction === 'consolidation' ? 3.2 : 2.1)), taxGamma);

      // Nightside Thermal Signature (W4+): Condensed MK-IV/V elites visible in dark -> slight raid vulnerability
      const thermalExposure = w >= 4 ? (0.025 * (1 - sky.solarFlux)) : 0;

      // R95 Exchange Table: Swarm wins sunlit open-field & headcount mining; Condensed wins night/eclipse/polar tilt
      const sNoise = _m4gUnitSigned(tieBreak(seed, w * 19 + 5, 0)) * 0.08;
      const cNoise = _m4gUnitSigned(tieBreak(seed, w * 19 + 5, 1)) * 0.08;

      const sGrowth = 0.20 * (0.85 + swarmSlope * sky.solarFlux - (sky.eclipseNow ? 0.15 : 0) - swarmTaxW * sTax)
        + lineageSwarmAffinity * 0.18 + sNoise;
      const cGrowth = 0.20 * (0.87 + condNight * (1 - sky.solarFlux + sky.tiltNorm * 0.22) + (sky.eclipseNow ? 0.14 : 0)
        - overkillPen - thermalExposure - swarmTaxW * 0.55 * cTax)
        + lineageCondAffinity * 0.18 + cNoise;

      mSwarm = Math.max(10, mSwarm * (1 + sGrowth));
      mCond = Math.max(10, mCond * (1 + cGrowth));
    }

    decided++;
    if (mSwarm > mCond + 1e-9 || (Math.abs(mSwarm - mCond) <= 1e-9 && (tieBreak(seed, wins + 11, 0) & 1) === 0)) {
      swarmWins++;
      perLineageSwarmWins[lineageId]++;
    } else {
      condensedWins++;
      perLineageCondensedWins[lineageId]++;
    }
  }

  return {
    total,
    decided,
    swarmWins,
    condensedWins,
    swarmShare: swarmWins / Math.max(1, decided),
    condensedShare: condensedWins / Math.max(1, decided),
    perLineage,
    perLineageSwarmWins,
    perLineageCondensedWins
  };
}
