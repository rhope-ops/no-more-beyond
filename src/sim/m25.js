// Phase A.5 (M2.5) Foundation, Multi-Goal Geodesic Flow Field (R60),
// Finite Mass Ledgers (R44/R50/R51) & m25Version:1 Save Migration (R58/E54).
// Zero circular imports (imports only GAME from ../catalog.js).

import { GAME } from '../catalog.js';

export const M25_VERSION = 1;
export const M25_FLOW_W = 64;
export const M25_FLOW_H = 48;
export const M25_FLOW_CELLS = M25_FLOW_W * M25_FLOW_H; // 3072
export const M25_FLOW_MAX_GOALS = 64; // 16 Hive Cores + 48 LRU (Relays, Pings, vein clusters)
export const M25_FLOW_CORE_SLOTS = 16;
export const M25_FLOW_BFS_BUDGET = 256;
export const M25_FLOW_MAX_SEEDS = 16; // extra BFS sources per multi-source goal (4A Autonomy veins)
export const M25_UNREACHABLE = 0xFFFF;
export const M25_NULL_PROBE = 0xFFFF;

export const M25_SEA_LEVEL = -0.02;
export const M25_FORD_MIN = -0.14;
export const M25_FORD_MAX = -0.05;
export const M25_QUARRY_FLOOR_MIN = -0.015; // strictly above SEA_LEVEL (-0.02)

const PASS_GROUND = 1;
const PASS_BRIDGE = 2;
const PASS_MARINE = 4;

// 8-neighbor offsets (dx, dy, cost in fixed-point tenths: 10 cardinal, 14 diagonal)
const NBR_DX = new Int8Array([-1, 1, 0, 0, -1, 1, -1, 1]);
const NBR_DY = new Int8Array([0, 0, -1, 1, -1, -1, 1, 1]);
const NBR_COST = new Uint8Array([10, 10, 10, 10, 14, 14, 14, 14]);
// Quantized unit direction vectors pointing FROM neighbor TO parent (i.e. -dx, -dy)
const DIR_QX = new Int8Array([127, -127, 0, 0, 90, -90, 90, -90]);
const DIR_QY = new Int8Array([0, 0, 127, -127, 90, 90, -90, -90]);

const TRACE_CARVE_FRAC = [0.10, 0.08, 0.05]; // Rare (tier 2), Exotic (tier 3), Nevenite (tier 4)

export function worldToFlowCell(wx, wy) {
  let nx = (wx + 1.0) * 0.5;
  nx = nx - Math.floor(nx);
  const gx = Math.max(0, Math.min(M25_FLOW_W - 1, (nx * M25_FLOW_W) | 0));
  const ny = Math.max(0, Math.min(0.999999, (wy + 0.85) / 1.70));
  const gy = Math.max(0, Math.min(M25_FLOW_H - 1, (ny * M25_FLOW_H) | 0));
  return gy * M25_FLOW_W + gx;
}

function createFlowSlot() {
  return {
    key: '',
    goalCell: -1,
    marine: false,
    dirty: false,
    ready: false,
    lastUsedTick: 0,
    seeds: null, // Uint16Array(M25_FLOW_MAX_SEEDS) of extra source cells, allocated on first multi-source use
    seedCount: 0,
    qHead: 0,
    qTail: 0,
    dirs: new Int8Array(M25_FLOW_CELLS * 2),
    dists: new Uint16Array(M25_FLOW_CELLS),
    queue: new Uint16Array(M25_FLOW_CELLS)
  };
}

// R44: GAME.m25 is the default; an explicit boolean config.m25 wins (config.m25 === false keeps a world flag-off).
export function isM25On(config) {
  return (config && typeof config.m25 === 'boolean') ? config.m25 : Boolean(GAME.m25);
}

export function initM25State(seed, config = {}) {
  const enabled = isM25On(config);
  return {
    version: M25_VERSION,
    enabled,
    tick: 0,
    // Focal Coherence integer Charge Q in [0, 600] (R47/E54)
    focalChargeQ: 300,
    // R62: fractional carry of player overflow replications paid as real swarm probes
    swarmRepAcc: 0,
    // Finite Crust Trace Reservoirs (16x12 = 192 blocks x 3 tiers: Rare/Exotic/Nevenite)
    traceMu: new Int32Array(192 * 3),
    trace0Mu: new Int32Array(192 * 3),
    traceCarved: false,
    // Finite Orbital Rock Reservoirs (8 rocks x 3 tiers: Rare/Exotic/Nevenite)
    rockMassMu: new Int32Array(8 * 3),
    rockDiscretized: false,
    // Finite Abyssal Vent & Geothermal Rift ledgers (P6)
    ventMu: new Int32Array(64),
    thermalMu: new Int32Array(64),
    // R60 Multi-Goal Geodesic Flow Field (<= 64 goals, lazy slot allocation, zero per-tick GC)
    flow: {
      passMask: new Uint8Array(M25_FLOW_CELLS),
      passBuilt: false,
      slots: new Array(M25_FLOW_MAX_GOALS).fill(null),
      keyToSlot: Object.create(null),
      rrCursor: 0,
      lastTickCells: 0
    },
    // R88 Perf ratchet & F9 profiler telemetry (updated zero-GC)
    perf: {
      simMs: 0,
      flowMs: 0,
      lastBfsCells: 0,
      drawCalls: 0,
      drawAssertViolations: 0
    },
    presence: null,
    coop: null,
    player: null, // S2 player core (initM25PlayerState; created on first use)
    world: null, // S5 world events (initM25WorldState; created by _initM25Subsystems)
    engines: null,
    chains: null,
    swarm64k: null,
    sunVec: { x: 0.9, y: 0.27, z: 0.34, angle: 0.45 },
    terrTex: null,
    terrTimer: 0,
    mutators: [],
    replay: null,
    ngPlus: { cycle: 0, starType: 'G', binarySun: false },
    mods: {
      plasmidProbAdd: 0,
      plasmidTtlMult: 1.0,
      plasmidMaxTransfers: 3,
      fixationCarriers: 30,
      delProbMult: 1.0,
      benProbAdd: 0,
      sporeHullMult: 1.0,
      sporeWakeAddSec: 0,
      sporeWakeSpeedBonus: 0,
      unlocksPhage: false,
      crisprSec: 180,
      myceliaFrag: 0.12,
      slingCountAdd: 0,
      slingCdSec: 60,
      minChainLinks: 96,
      retractBothHalves: false,
      chainUpkeepMult: 1.0,
      conversionDeposit: 6,
      shelterGainMult: 1.0,
      volatileDecayMult: 1.0,
      sporeWakeFidDelta: 0,
      aberrMult: 1.0,
      phageTtlMult: 1.0,
      edgeUpkeepMult: 1.0,
      speedMult: 1.0
    }
  };
}

// S2 player core (R47-R49, R55): the player's input-side state that the M2.5 modules do not hold.
// One record per world; the 16 assembly fields match the player's 16 slots of m25.coop (faction 0).
export function initM25PlayerState() {
  return {
    fcX: 0, // Focal Coherence centre (world units)
    fcY: 0,
    fcBaked: 0, // 1 while CELLFX_FC bits are baked into presence.cellFx
    fcBonus: 0, // last effBonus = kappa * s * g from stepFocalCoherenceTick
    asmX: new Float32Array(16), // assembly centre per player slot
    asmY: new Float32Array(16),
    asmKind: new Uint8Array(16), // 0 = Quorum Call probe, 2 = Avatar
    asmAspect: new Uint8Array(16), // Avatar aspect locked when the assembly opened
    avX: 0, // living Avatar position (world units)
    avY: 0,
    chainCursor: 0, // rotating swarm64k scan window start (R55)
    rebake: 0 // 1 after a load: the next tick bakes cellFx again from the restored state
  };
}

// S5 world events (R69 Bolides and Precursor Spire, R71 Truce and Apex pivot, R78 Rogue Visitor,
// R89 Abyssal vents, R90 Rift quakes and Storm steering): the run state the drivers in m25_world.js keep.
export const M25_WORLD_BOLIDE_MAX = 8;
export const M25_WORLD_RIFT_MAX = 16;
export function initM25WorldState() {
  return {
    // R69 bolides: schedule planned on the first driver pass (mutators are known then)
    planned: 0,
    bolTotal: 0, // impacts in this run
    bolNext: 0, // next schedule entry
    bolWin: new Uint8Array(M25_WORLD_BOLIDE_MAX), // window of each impact
    bolAtSec: new Uint16Array(M25_WORLD_BOLIDE_MAX), // impact time in that window (phaseTime seconds)
    bolPhase: 0, // 0 = idle, 1 = telegraph (renderer/ticker read bolCell, bolX, bolY, bolEtaTick)
    bolCell: -1,
    bolX: 0,
    bolY: 0,
    bolEtaTick: 0,
    bolTry: 0, // candidate cursor of the current entry (deterministic next site)
    bolFizzled: 0, // impacts with no orbital mass left (nothing moved)
    rockInMu: 0, // mass moved from orbital rocks into planet seams (the rockIn term of the P6 identity)
    lastSeamNvnMu: 0,
    lastSeamExoMu: 0,
    lastCraterDepth: 0,
    // R69 Precursor Spire (coop.spireCell holds the cell)
    spireX: 0,
    spireY: 0,
    spireRevealed: 0,
    spireAcc: 0, // fractional decode progress carry
    spireTouched: 0, // 1 when a choir or a contest held the Spire this window (E66 decay skips it)
    spireContested: 0,
    relicSeed: 0, // seed-unique Relic Schema record (0 = none yet)
    relicFac: -1,
    // R71 truce frontier (faction ids 1..15) and apex pivot
    hostileWin: new Uint8Array(16),
    crowdWin: new Uint8Array(16),
    peaceWin: new Uint8Array(16),
    domFac: -1, // leader of the last window-end dominance share (0 = player)
    domShare: 0,
    apexFac: -1,
    apexRetargets: 0,
    // R90 rifts and storms
    riftCount: 0,
    riftCell: new Uint16Array(M25_WORLD_RIFT_MAX),
    quakes: 0,
    thermalTapMu: 0,
    stormSeq: 0,
    stormRef: null, // not saved: the weather.localStorm object last seen
    stormPinSec: 0,
    steers: 0,
    // R89 vents
    ventCursor: 0,
    ventHarvestMu: 0,
    // R78 Rogue Visitor
    visitorAtSec: 0,
    spaceSec: 0,
    visitorSpawned: 0
  };
}

export function initM25MassLedgers(engine, force = false) {
  const m = engine.m25;
  if (!m) return;
  // Carve finite crust trace reservoirs from existing seeded veins (R50, zero minted mass)
  if (!m.traceCarved || force) {
    m.traceMu.fill(0);
    m.trace0Mu.fill(0);
    const nodes = engine.nodes || [];
    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
      if (!nd || nd.amount <= 0) continue;
      // Only Rare (2), Exotic (3), Nevenite (4); Uncommon (1) untouched (R30 guarantee)
      if (nd.tier < 2 || nd.tier > 4) continue;
      const tIdx = nd.tier - 2;
      const frac = TRACE_CARVE_FRAC[tIdx];
      const carve = nd.amount * frac;
      const mu = Math.floor(carve * 1000);
      if (mu <= 0) continue;
      nd.amount = Math.max(0, nd.amount - mu / 1000);
      let nx = (nd.x + 1.0) * 0.5;
      nx = nx - Math.floor(nx);
      const bx = Math.max(0, Math.min(15, (nx * 16) | 0));
      const by = Math.max(0, Math.min(11, (((nd.y + 0.85) / 1.70) * 12) | 0));
      const off = (by * 16 + bx) * 3 + tIdx;
      m.traceMu[off] += mu;
      m.trace0Mu[off] += mu;
    }
    m.traceCarved = true;
  }
  // Discretize orbital rock mass into rockMassMu (R51, zero minted mass)
  if (!m.rockDiscretized || force) {
    m.rockMassMu.fill(0);
    const orbs = engine.orbitalNodes || [];
    const k = Math.min(8, orbs.length);
    for (let o = 0; o < k; o++) {
      const on = orbs[o];
      if (!on || on.amount <= 0) continue;
      const tIdx = Math.max(0, Math.min(2, (on.tier || 2) - 2));
      m.rockMassMu[o * 3 + tIdx] = Math.max(0, Math.round(on.amount * 1000));
    }
    m.rockDiscretized = true;
  }
}

export function buildM25Passability(engine) {
  const m = engine.m25;
  if (!m || !engine._geoGrid) return false;
  const geo = engine._geoGrid;
  const geoW = engine._geoW || 256;
  const geoH = engine._geoH || 192;
  const mask = m.flow.passMask;
  const landThresh = GAME.geography?.waterThreshold ?? -0.05;
  const mtnThresh = GAME.geography?.mountainThreshold ?? 0.52;
  let changed = !m.flow.passBuilt;

  for (let fy = 0; fy < M25_FLOW_H; fy++) {
    const gy = Math.min(geoH - 1, fy * 4 + 2);
    const gRow = gy * geoW;
    const fRow = fy * M25_FLOW_W;
    for (let fx = 0; fx < M25_FLOW_W; fx++) {
      const gx = Math.min(geoW - 1, fx * 4 + 2);
      const h = geo[gRow + gx];
      let bits = 0;
      if (h >= landThresh && h <= mtnThresh) bits |= PASS_GROUND;
      if (h < M25_SEA_LEVEL) bits |= PASS_MARINE;
      const idx = fRow + fx;
      if (mask[idx] !== bits) {
        mask[idx] = bits;
        changed = true;
      }
    }
  }

  // Mark Living Bridges as weighted passable strait cells (R60)
  const bridges = engine.bridges || [];
  for (let b = 0; b < bridges.length; b++) {
    const br = bridges[b];
    if (!br) continue;
    const c = worldToFlowCell(br.x ?? 0, br.y ?? 0);
    if ((mask[c] & PASS_BRIDGE) === 0) {
      mask[c] |= PASS_BRIDGE;
      changed = true;
    }
  }

  m.flow.passBuilt = true;
  if (changed) {
    markAllM25FlowDirty(engine);
  }
  return changed;
}

export function markAllM25FlowDirty(engine) {
  const fl = engine.m25?.flow;
  if (!fl) return;
  for (let i = 0; i < M25_FLOW_MAX_GOALS; i++) {
    const sl = fl.slots[i];
    if (sl && sl.key) {
      sl.dirty = true;
      sl.ready = false;
      sl.qHead = 0;
      sl.qTail = 0;
    }
  }
}

export function requestM25FlowGoal(engine, goalKey, wx, wy, marine = false, coreSlot = -1) {
  const m = engine.m25;
  if (!m) return -1;
  const fl = m.flow;
  if (!fl.passBuilt) buildM25Passability(engine);

  const cell = worldToFlowCell(wx, wy);
  let idx = fl.keyToSlot[goalKey];
  if (idx !== undefined && fl.slots[idx]) {
    const sl = fl.slots[idx];
    sl.lastUsedTick = m.tick;
    if (sl.goalCell !== cell || sl.marine !== marine) {
      sl.goalCell = cell;
      sl.marine = marine;
      sl.dirty = true;
      sl.ready = false;
      sl.qHead = 0;
      sl.qTail = 0;
    }
    return idx;
  }

  // Pick slot: 0..15 reserved for Hive Cores, 16..63 LRU for Relays/Pings/veins
  if (coreSlot >= 0 && coreSlot < M25_FLOW_CORE_SLOTS) {
    idx = coreSlot;
  } else {
    let bestIdx = M25_FLOW_CORE_SLOTS;
    let oldestTick = Infinity;
    for (let i = M25_FLOW_CORE_SLOTS; i < M25_FLOW_MAX_GOALS; i++) {
      const cand = fl.slots[i];
      if (!cand) {
        bestIdx = i;
        break;
      }
      if (cand.lastUsedTick < oldestTick) {
        oldestTick = cand.lastUsedTick;
        bestIdx = i;
      }
    }
    idx = bestIdx;
  }

  if (fl.slots[idx] && fl.slots[idx].key) {
    delete fl.keyToSlot[fl.slots[idx].key];
  }
  if (!fl.slots[idx]) fl.slots[idx] = createFlowSlot();
  const sl = fl.slots[idx];
  sl.key = goalKey;
  sl.goalCell = cell;
  sl.seedCount = 0;
  sl.marine = marine;
  sl.dirty = true;
  sl.ready = false;
  sl.lastUsedTick = m.tick;
  sl.qHead = 0;
  sl.qTail = 0;
  fl.keyToSlot[goalKey] = idx;
  return idx;
}

// 4A: multi-source goal: cells flow toward the nearest of `count` points (xy = [x0, y0, x1, y1, ...]).
// The first point is the slot's goalCell; up to M25_FLOW_MAX_SEEDS more are extra BFS sources.
export function requestM25FlowGoalMulti(engine, goalKey, xy, count) {
  if (!engine.m25 || count <= 0) return -1;
  const idx = requestM25FlowGoal(engine, goalKey, xy[0], xy[1], false, -1);
  if (idx < 0) return idx;
  const sl = engine.m25.flow.slots[idx];
  if (!sl.seeds) sl.seeds = new Uint16Array(M25_FLOW_MAX_SEEDS);
  const n = Math.min(M25_FLOW_MAX_SEEDS, count - 1);
  let changed = n !== sl.seedCount;
  for (let k = 0; k < n; k++) {
    const c = worldToFlowCell(xy[(k + 1) * 2], xy[(k + 1) * 2 + 1]);
    if (sl.seeds[k] !== c) { sl.seeds[k] = c; changed = true; }
  }
  sl.seedCount = n;
  if (changed) {
    sl.dirty = true;
    sl.ready = false;
    sl.qHead = 0;
    sl.qTail = 0;
  }
  return idx;
}

export function stepM25FlowField(engine, budget = M25_FLOW_BFS_BUDGET) {
  const m = engine.m25;
  if (!m || !m.enabled) return 0;
  const fl = m.flow;
  if (!fl.passBuilt) buildM25Passability(engine);

  const mask = fl.passMask;
  let remaining = budget;
  let processed = 0;

  for (let tries = 0; tries < M25_FLOW_MAX_GOALS && remaining > 0; tries++) {
    const idx = (fl.rrCursor + tries) % M25_FLOW_MAX_GOALS;
    const sl = fl.slots[idx];
    if (!sl || !sl.dirty || sl.goalCell < 0) continue;

    // Initialize BFS if starting fresh
    if (sl.qHead === 0 && sl.qTail === 0) {
      sl.dists.fill(M25_UNREACHABLE);
      sl.dirs.fill(0);
      sl.dists[sl.goalCell] = 0;
      sl.queue[0] = sl.goalCell;
      sl.qTail = 1;
      for (let k = 0; k < sl.seedCount; k++) {
        const c = sl.seeds[k];
        if (sl.dists[c] !== 0) {
          sl.dists[c] = 0;
          sl.queue[sl.qTail++] = c;
        }
      }
    }

    const passReq = sl.marine ? (PASS_MARINE | PASS_GROUND | PASS_BRIDGE) : (PASS_GROUND | PASS_BRIDGE);
    const dists = sl.dists;
    const dirs = sl.dirs;
    const queue = sl.queue;

    while (sl.qHead < sl.qTail && remaining > 0) {
      const cur = queue[sl.qHead++];
      const curDist = dists[cur];
      const cx = cur % M25_FLOW_W;
      const cy = (cur / M25_FLOW_W) | 0;
      remaining--;
      processed++;

      for (let n = 0; n < 8; n++) {
        const ny = cy + NBR_DY[n];
        if (ny < 0 || ny >= M25_FLOW_H) continue;
        let nx = cx + NBR_DX[n];
        if (nx < 0) nx += M25_FLOW_W;
        else if (nx >= M25_FLOW_W) nx -= M25_FLOW_W;
        const nIdx = ny * M25_FLOW_W + nx;
        if ((mask[nIdx] & passReq) === 0) continue;
        const nd = curDist + NBR_COST[n];
        if (nd < dists[nIdx]) {
          dists[nIdx] = nd;
          dirs[nIdx * 2] = DIR_QX[n];
          dirs[nIdx * 2 + 1] = DIR_QY[n];
          if (sl.qTail < M25_FLOW_CELLS) {
            queue[sl.qTail++] = nIdx;
          }
        }
      }
    }

    if (sl.qHead >= sl.qTail) {
      sl.dirty = false;
      sl.ready = true;
      sl.qHead = 0;
      sl.qTail = 0;
    }
    fl.rrCursor = (idx + 1) % M25_FLOW_MAX_GOALS;
    break;
  }

  fl.lastTickCells = processed;
  m.perf.lastBfsCells = processed;
  return processed;
}

export function sampleM25Flow(engine, goalKey, wx, wy, out) {
  const fl = engine.m25?.flow;
  if (!fl) {
    out.dx = 0; out.dy = 0; out.dist = M25_UNREACHABLE;
    return out;
  }
  const idx = fl.keyToSlot[goalKey];
  if (idx === undefined || !fl.slots[idx]) {
    out.dx = 0; out.dy = 0; out.dist = M25_UNREACHABLE;
    return out;
  }
  const sl = fl.slots[idx];
  sl.lastUsedTick = engine.m25.tick;
  const c = worldToFlowCell(wx, wy);
  const d = sl.dists[c];
  out.dist = d;
  if (d === M25_UNREACHABLE || d === 0) {
    out.dx = 0;
    out.dy = 0;
  } else {
    out.dx = sl.dirs[c * 2] / 127;
    out.dy = sl.dirs[c * 2 + 1] / 127;
  }
  return out;
}

function clampInt(v, lo, hi, fallback) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  const iv = Math.trunc(v);
  return iv < lo ? lo : (iv > hi ? hi : iv);
}

function clampNum(v, lo, hi, fallback) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return v < lo ? lo : (v > hi ? hi : v);
}

const VALID_MUTATORS_M25 = new Set(['TIDAL', 'ARCH', 'BOMB', 'PANTHEON', 'SANDBOX', 'ZEN']);
const VALID_STAR_TYPES = new Set(['G', 'K', 'M', 'F', 'B', 'BINARY']);

// R44/R62: per-faction count of live swarm probes above the legacy (physical SoA) pool. Save-time only.
function serializeSwarmExtra(engine, pool) {
  const legacy = new Int32Array(16);
  const hw = Math.min(engine.maxProbes | 0, engine._highWaterSlot | 0);
  for (let p = 0; p < hw; p++) {
    if (engine.alive[p] && engine.faction[p] < 16) legacy[engine.faction[p]]++;
  }
  const out = new Array(16);
  for (let f = 0; f < 16; f++) {
    const n = (pool.factionCounts[f] | 0) - legacy[f];
    out[f] = n > 0 ? n : 0;
  }
  return out;
}

// R45: the player's doctrine wave state (absolute m25 ticks), so a reload neither drops nor repeats a wave.
function serializeDoctrine(pr) {
  return {
    base: pr.docBase[0],
    pending: pr.docPending[0],
    floor: pr.docFloor[0],
    lockout: pr.docLockout[0],
    settle: pr.docSettle[0],
    emitTick: pr.docEmitTick[0],
    head: pr.wvHead[0],
    count: pr.wvCount[0],
    emit: Array.from(pr.wvEmit.subarray(0, 4)),
    done: Array.from(pr.wvDone.subarray(0, 4)),
    doc: Array.from(pr.wvDoc.subarray(0, 4)),
    T: Array.from(pr.wvT.subarray(0, 4))
  };
}

// R45/R58: restore the player's doctrine wave state; a save without it settles on the saved riskIdx/priorityIdx.
function restoreDoctrine(engine, pr, raw) {
  const saved = clampInt(engine.riskIdx, 0, 2, 1) * 3 + clampInt(engine.priorityIdx, 0, 2, 1);
  const tick = engine.m25.tick | 0;
  pr.docPending[0] = 255;
  pr.docLockout[0] = 0;
  pr.wvHead[0] = 0;
  pr.wvCount[0] = 0;
  pr.docSettle[0] = 0;
  pr.docEmitTick[0] = 0;
  pr.docRbFac = -1;
  pr.docEmitSig[0] = -1;
  pr.docBase[0] = saved;
  pr.docFloor[0] = saved;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const cnt = clampInt(raw.count, 0, 4, 0);
    const ok = ['emit', 'done', 'doc', 'T'].every(k => Array.isArray(raw[k]) && raw[k].length === 4);
    if (ok) {
      pr.docBase[0] = clampInt(raw.base, 0, 8, saved);
      const pend = clampInt(raw.pending, 0, 255, 255);
      pr.docPending[0] = pend <= 8 ? pend : 255;
      pr.docFloor[0] = clampInt(raw.floor, 0, 8, saved);
      pr.docLockout[0] = clampInt(raw.lockout, 0, tick + 160, 0);
      pr.docSettle[0] = clampInt(raw.settle, 0, tick + 120, 0);
      pr.docEmitTick[0] = clampInt(raw.emitTick, 0, tick, 0);
      pr.wvHead[0] = clampInt(raw.head, 0, 3, 0);
      pr.wvCount[0] = cnt;
      for (let s = 0; s < 4; s++) {
        pr.wvEmit[s] = clampInt(raw.emit[s], 0, tick, 0);
        pr.wvDone[s] = clampInt(raw.done[s], -1, tick, -1);
        pr.wvDoc[s] = clampInt(raw.doc[s], 0, 8, saved);
        pr.wvT[s] = clampInt(raw.T[s], 50, 120, 80);
      }
      // riskIdx/priorityIdx mirror the emitted doctrine (setDoctrine and _tickM25Doctrine keep them equal)
      engine.riskIdx = (pr.docBase[0] / 3) | 0;
      engine.priorityIdx = pr.docBase[0] % 3;
    }
  }
  // R45: resolve each cell directly from the restored wave ring (self-contained without circular imports).
  const cnt = pr.wvCount[0];
  if (cnt <= 0) {
    pr.docCell.fill(pr.docFloor[0], 0, M25_FLOW_CELLS);
  } else {
    for (let c = 0; c < M25_FLOW_CELLS; c++) {
      const q = pr.docQ[c];
      let bestTick = -1;
      let bestDoc = pr.docFloor[0];
      for (let s = 0; s < cnt; s++) {
        const emitT = pr.wvEmit[s];
        if (tick >= emitT + (((q * pr.wvT[s] + 254) / 255) | 0) && emitT >= bestTick) {
          bestTick = emitT;
          bestDoc = pr.wvDoc[s];
        }
      }
      pr.docCell[c] = bestDoc;
    }
  }
}

// S3 microbial state (R50-R53): typed arrays saved whole; per-probe plasmid arrays are not saved (see serializeMicrobial).
const S3_ENG_ARR = ['aeMat', 'leachWindowUsed', 'spX', 'spY', 'spTx', 'spTy', 'spT', 'spState', 'spOwner', 'spCaste', 'spWin',
  'rockOwner', 'rockClaimExpires', 'plateTimer', 'plateContested', 'phageDwell', 'quorumHostile', 'quorumFriendly'];
const S3_ENG_NUM = ['lastWindow', 'lastAnCount', 'lastSporeLaunchTick', 'lastSporeWakeTick', 'rockChannel', 'phageMillBudget',
  'leachedMu', 'sporesLaunched', 'sporesWoken', 'rocksClaimed', 'phageInjections', 'phageMillKills', 'plasmidTransfers'];
const S3_PR_ARR = ['anPlate', 'anQuorum', 'anQuorumRefract', 'plasWindowXp', 'plasCarrierCount', 'plasDelCount'];
const S3_CO_ARR = ['phageCdUntil', 'crisprUntil', 'phageWindowCount'];

function serializeMicrobial(m) {
  const out = { eng: {}, num: {}, pr: {}, coop: {} };
  if (m.engines) {
    for (const k of S3_ENG_ARR) out.eng[k] = Array.from(m.engines[k]);
    for (const k of S3_ENG_NUM) out.num[k] = Number.isFinite(m.engines[k]) ? m.engines[k] : 0;
  }
  if (m.presence) {
    // Per-probe plasmids are NOT saved: save.js respawns probes from a histogram, so slot numbers do not survive a load.
    for (const k of S3_PR_ARR) out.pr[k] = Array.from(m.presence[k]);
  }
  if (m.coop) for (const k of S3_CO_ARR) out.coop[k] = Array.from(m.coop[k]);
  return out;
}

function restoreArr(dst, src) {
  if (!Array.isArray(src) || src.length !== dst.length) return;
  for (let i = 0; i < dst.length; i++) {
    const v = Number(src[i]);
    dst[i] = Number.isFinite(v) ? v : 0;
  }
}

function restoreMicrobial(m, raw) {
  if (!raw || typeof raw !== 'object') return;
  if (m.engines) {
    for (const k of S3_ENG_ARR) restoreArr(m.engines[k], raw.eng && raw.eng[k]);
    for (const k of S3_ENG_NUM) {
      const v = Number(raw.num && raw.num[k]);
      if (Number.isFinite(v)) m.engines[k] = v;
    }
  }
  if (m.presence) {
    for (const k of S3_PR_ARR) restoreArr(m.presence[k], raw.pr && raw.pr[k]);
    // Probes respawn in new slots on load, so per-probe plasmids and their carrier counts start empty.
    m.presence.plas.fill(0); m.presence.plasTTL.fill(0);
    m.presence.plasCarrierCount.fill(0); m.presence.plasDelCount.fill(0);
  }
  if (m.coop) for (const k of S3_CO_ARR) restoreArr(m.coop[k], raw.coop && raw.coop[k]);
}

// S2 player core: Focal Coherence, the player's 16 assembly slots and the Avatar (faction 0 only).
const S2_ASM_ARR = ['asmCell', 'asmState', 'asmTier', 'asmNeed', 'asmHave', 'asmPosture', 'asmProgress', 'asmWork', 'asmDeadline', 'asmKappaMin', 'asmHasArchitect'];

function serializePlayerCore(m) {
  const pr = m.presence;
  const co = m.coop;
  if (!pr || !co) return null;
  const pl = m.player || initM25PlayerState();
  const asm = {};
  for (const k of S2_ASM_ARR) asm[k] = Array.from(co[k].subarray(0, 16));
  return {
    fcActive: pr.fcActive[0],
    fcCell: pr.fcCell[0],
    fcRadius: pr.fcRadius[0],
    fcKappaQ: pr.fcKappaQ[0],
    fcTailTicks: pr.fcTailTicks[0],
    fcX: pl.fcX,
    fcY: pl.fcY,
    asm,
    asmEscrow: Array.from(co.asmEscrow.subarray(0, 64)),
    asmX: Array.from(pl.asmX),
    asmY: Array.from(pl.asmY),
    asmKind: Array.from(pl.asmKind),
    asmAspect: Array.from(pl.asmAspect),
    seedCount: co.facSeedCount[0],
    avAlive: co.avAlive[0],
    avAspect: co.avAspect[0],
    avStance: co.avStance[0],
    avMemLock: co.avMemLock[0],
    avCell: co.avCell[0],
    avBornTick: co.avBornTick[0],
    avCooldownUntil: co.avCooldownUntil[0],
    avImprintRaw: Array.from(co.avImprintRaw.subarray(0, 5)),
    avX: pl.avX,
    avY: pl.avY
  };
}

function restorePlayerCore(m, raw) {
  const pr = m.presence;
  const co = m.coop;
  if (!pr || !co || !raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  const pl = m.player || (m.player = initM25PlayerState());
  const tick = m.tick | 0;
  pr.fcActive[0] = clampInt(raw.fcActive, 0, 1, 0);
  pr.fcCell[0] = clampInt(raw.fcCell, 0, M25_FLOW_CELLS - 1, 0);
  pr.fcRadius[0] = clampNum(raw.fcRadius, 0.06, 0.22, 0.11);
  pr.fcKappaQ[0] = clampInt(raw.fcKappaQ, 0, 4000, 0);
  pr.fcTailTicks[0] = clampInt(raw.fcTailTicks, 0, 60, 0);
  pl.fcX = clampNum(raw.fcX, -1, 1, 0);
  pl.fcY = clampNum(raw.fcY, -0.85, 0.85, 0);
  if (raw.asm && typeof raw.asm === 'object') {
    const lim = { asmCell: M25_FLOW_CELLS - 1, asmState: 3, asmTier: 7, asmNeed: 15, asmHave: 15, asmPosture: 2,
      asmProgress: 0x3FFFFFFF, asmWork: 0x3FFFFFFF, asmDeadline: tick + 1800, asmKappaMin: 4000, asmHasArchitect: 1 };
    for (const k of S2_ASM_ARR) {
      const src = raw.asm[k];
      if (!Array.isArray(src) || src.length !== 16) continue;
      for (let s = 0; s < 16; s++) co[k][s] = clampInt(src[s], 0, lim[k], 0);
    }
  }
  if (Array.isArray(raw.asmEscrow) && raw.asmEscrow.length === 64) {
    for (let i = 0; i < 64; i++) co.asmEscrow[i] = clampInt(raw.asmEscrow[i], 0, 0x3FFFFFFF, 0);
  }
  const f32 = (dst, src, lo, hi) => {
    if (!Array.isArray(src) || src.length !== dst.length) return;
    for (let i = 0; i < dst.length; i++) dst[i] = clampNum(src[i], lo, hi, 0);
  };
  f32(pl.asmX, raw.asmX, -1, 1);
  f32(pl.asmY, raw.asmY, -0.85, 0.85);
  if (Array.isArray(raw.asmKind) && raw.asmKind.length === 16) for (let s = 0; s < 16; s++) pl.asmKind[s] = clampInt(raw.asmKind[s], 0, 2, 0);
  if (Array.isArray(raw.asmAspect) && raw.asmAspect.length === 16) for (let s = 0; s < 16; s++) pl.asmAspect[s] = clampInt(raw.asmAspect[s], 0, 4, 0);
  let seeds = 0;
  for (let s = 0; s < 16; s++) if (co.asmState[s] === 3) seeds++;
  co.facSeedCount[0] = Math.min(seeds, clampInt(raw.seedCount, 0, 2, 0));
  co.avAlive[0] = clampInt(raw.avAlive, 0, 1, 0);
  co.avAspect[0] = clampInt(raw.avAspect, 0, 4, 0);
  co.avStance[0] = clampInt(raw.avStance, 0, 2, 0);
  co.avMemLock[0] = co.avAlive[0] ? clampInt(raw.avMemLock, 0, 50, 0) : 0;
  co.avCell[0] = clampInt(raw.avCell, 0, M25_FLOW_CELLS - 1, 0);
  co.avBornTick[0] = clampInt(raw.avBornTick, 0, tick, 0);
  co.avCooldownUntil[0] = clampInt(raw.avCooldownUntil, 0, 0x3FFFFFFF, 0);
  if (Array.isArray(raw.avImprintRaw) && raw.avImprintRaw.length === 5) {
    for (let a = 0; a < 5; a++) co.avImprintRaw[a] = clampNum(raw.avImprintRaw[a], 0, 0.40, 0);
  }
  pl.avX = clampNum(raw.avX, -1, 1, 0);
  pl.avY = clampNum(raw.avY, -0.85, 0.85, 0);
  pr.avAlive[0] = co.avAlive[0];
  pr.avIsVanguard[0] = co.avAlive[0] && co.avAspect[0] === 1 ? 1 : 0;
  pr.avCell[0] = co.avCell[0];
  pl.fcBaked = 0;
  pl.rebake = 1;
}

// S5 world events: m.world plus the coop fields the S5 drivers write. Space visitor state rides along
// (the save.js space block does not hold it).
const VISITOR_STATES = new Set(['dormant', 'transiting', 'escaped', 'hitchhiked']);
function serializeWorld(engine) {
  const m = engine.m25;
  const w = m.world;
  const co = m.coop;
  if (!w || !co) return null;
  const rv = engine.space && engine.space.unlocked ? engine.space.rogueVisitor : null;
  return {
    planned: w.planned,
    bolTotal: w.bolTotal,
    bolNext: w.bolNext,
    bolWin: Array.from(w.bolWin),
    bolAtSec: Array.from(w.bolAtSec),
    bolPhase: w.bolPhase,
    bolCell: w.bolCell,
    bolX: w.bolX,
    bolY: w.bolY,
    bolEtaTick: w.bolEtaTick,
    bolTry: w.bolTry,
    bolFizzled: w.bolFizzled,
    rockInMu: w.rockInMu,
    spireCell: co.spireCell,
    spireX: w.spireX,
    spireY: w.spireY,
    spireRevealed: w.spireRevealed,
    spireAcc: w.spireAcc,
    spireTouched: w.spireTouched,
    spireRelicGranted: co.spireRelicGranted ? 1 : 0,
    relicSeed: w.relicSeed,
    relicFac: w.relicFac,
    bolideCount: co.bolideCount,
    truceActive: Array.from(co.truceActive),
    truceHostileLock: Array.from(co.truceHostileLock),
    hostileWin: Array.from(w.hostileWin),
    crowdWin: Array.from(w.crowdWin),
    peaceWin: Array.from(w.peaceWin),
    domFac: w.domFac,
    domShare: w.domShare,
    apexFac: w.apexFac,
    apexActive: co.apexCoalitionActive ? 1 : 0,
    riftQuakeWindow: Array.from(co.riftQuakeWindow),
    stormSteerRefractUntil: Array.from(co.stormSteerRefractUntil),
    quakes: w.quakes,
    thermalTapMu: w.thermalTapMu,
    stormSeq: w.stormSeq,
    steers: w.steers,
    ventCursor: w.ventCursor,
    ventHarvestMu: w.ventHarvestMu,
    visitorAtSec: w.visitorAtSec,
    spaceSec: w.spaceSec,
    visitorSpawned: w.visitorSpawned,
    visitor: rv ? { state: rv.state, elapsedSec: rv.elapsedSec, spawnTimeSec: rv.spawnTimeSec } : null
  };
}

function restoreIntArr(dst, src, lo, hi, fb) {
  if (!Array.isArray(src) || src.length !== dst.length) return;
  for (let i = 0; i < dst.length; i++) dst[i] = clampInt(src[i], lo, hi, fb);
}

function restoreWorld(engine, raw) {
  const m = engine.m25;
  const w = m.world;
  const co = m.coop;
  if (!w || !co) return;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    // Pre-S5 save: thermalMu was never seeded; seed the rifts again from the world (finite, P6)
    if (typeof engine._m25WorldSeedThermal === 'function') engine._m25WorldSeedThermal();
    return;
  }
  const tick = m.tick | 0;
  w.planned = clampInt(raw.planned, 0, 1, 0);
  w.bolTotal = clampInt(raw.bolTotal, 0, M25_WORLD_BOLIDE_MAX, 0);
  w.bolNext = clampInt(raw.bolNext, 0, w.bolTotal, 0);
  restoreIntArr(w.bolWin, raw.bolWin, 0, 255, 0);
  restoreIntArr(w.bolAtSec, raw.bolAtSec, 0, 65535, 0);
  w.bolPhase = clampInt(raw.bolPhase, 0, 1, 0);
  w.bolCell = clampInt(raw.bolCell, -1, M25_FLOW_CELLS - 1, -1);
  if (w.bolCell < 0) w.bolPhase = 0;
  w.bolX = clampNum(raw.bolX, -1, 1, 0);
  w.bolY = clampNum(raw.bolY, -0.85, 0.85, 0);
  w.bolEtaTick = clampInt(raw.bolEtaTick, 0, tick + 3000, 0);
  w.bolTry = clampInt(raw.bolTry, 0, 0xFFFF, 0);
  w.bolFizzled = clampInt(raw.bolFizzled, 0, M25_WORLD_BOLIDE_MAX, 0);
  w.rockInMu = clampInt(raw.rockInMu, 0, 0x3FFFFFFF, 0);
  co.spireCell = clampInt(raw.spireCell, 0, M25_FLOW_CELLS - 1, co.spireCell);
  w.spireX = clampNum(raw.spireX, -1, 1, w.spireX);
  w.spireY = clampNum(raw.spireY, -0.85, 0.85, w.spireY);
  w.spireRevealed = clampInt(raw.spireRevealed, 0, 1, 0);
  w.spireAcc = clampNum(raw.spireAcc, 0, 1, 0);
  w.spireTouched = clampInt(raw.spireTouched, 0, 1, 0);
  co.spireRelicGranted = co.spireProgress >= 1000 && clampInt(raw.spireRelicGranted, 0, 1, 0) === 1;
  w.relicSeed = co.spireRelicGranted ? clampInt(raw.relicSeed, 0, 0x7FFFFFFF, 0) : 0;
  w.relicFac = co.spireRelicGranted ? clampInt(raw.relicFac, -1, 15, -1) : -1;
  co.bolideCount = clampInt(raw.bolideCount, 0, M25_WORLD_BOLIDE_MAX, 0);
  restoreIntArr(co.truceActive, raw.truceActive, 0, 1, 0);
  restoreIntArr(co.truceHostileLock, raw.truceHostileLock, 0, 2, 0);
  restoreIntArr(w.hostileWin, raw.hostileWin, 0, 1, 0);
  restoreIntArr(w.crowdWin, raw.crowdWin, 0, 1, 0);
  restoreIntArr(w.peaceWin, raw.peaceWin, 0, 255, 0);
  w.domFac = clampInt(raw.domFac, -1, 31, -1);
  w.domShare = clampNum(raw.domShare, 0, 1, 0);
  w.apexFac = clampInt(raw.apexFac, -1, 31, -1);
  co.apexCoalitionActive = w.apexFac >= 0 && clampInt(raw.apexActive, 0, 1, 0) === 1;
  restoreIntArr(co.riftQuakeWindow, raw.riftQuakeWindow, -1, 9999, -1);
  restoreIntArr(co.stormSteerRefractUntil, raw.stormSteerRefractUntil, 0, tick + 900, 0);
  w.quakes = clampInt(raw.quakes, 0, 0x3FFFFFFF, 0);
  w.thermalTapMu = clampInt(raw.thermalTapMu, 0, 0x3FFFFFFF, 0);
  w.stormSeq = clampInt(raw.stormSeq, 0, 0x3FFFFFFF, 0);
  w.steers = clampInt(raw.steers, 0, 0x3FFFFFFF, 0);
  w.ventCursor = clampInt(raw.ventCursor, 0, 63, 0);
  w.ventHarvestMu = clampInt(raw.ventHarvestMu, 0, 0x3FFFFFFF, 0);
  w.visitorAtSec = clampNum(raw.visitorAtSec, 0, 1e6, w.visitorAtSec);
  w.spaceSec = clampNum(raw.spaceSec, 0, 1e9, 0);
  w.visitorSpawned = clampInt(raw.visitorSpawned, 0, 1, 0);
  const rv = engine.space && engine.space.unlocked ? engine.space.rogueVisitor : null;
  const vs = raw.visitor;
  if (rv && vs && typeof vs === 'object' && VISITOR_STATES.has(vs.state)) {
    rv.state = vs.state;
    rv.active = vs.state === 'transiting';
    rv.elapsedSec = clampNum(vs.elapsedSec, 0, rv.durationSec || 600, 0);
    rv.spawnTimeSec = clampNum(vs.spawnTimeSec, 0, 1e9, 0);
  }
}

// R58 Introspection causal telemetry: integer counters for the current Accumulation window (reset when windowNum changes).
// Lazily created by m25TelemetryRoll so a world that never steps M2.5 carries nothing (flag-off stays bit-identical).
export const TEL = Object.freeze({
  TICKS: 0, FC_ACTIVE: 1, DRIFT: 2, CHOIR_DONE: 3, CHOIR_TIMEOUT: 4, LEACH_MU: 5, SPORES_LAUNCHED: 6, SPORES_WOKEN: 7,
  AV_TICKS: 8, AV_IMPRINT_PM: 9, COUNT: 10
});

export function m25TelemetryRoll(engine) {
  const m = engine && engine.m25;
  if (!m) return null;
  let t = m.telemetry;
  if (!t) t = m.telemetry = { win: engine.windowNum | 0, v: new Int32Array(TEL.COUNT) };
  const w = engine.windowNum | 0;
  if (t.win !== w) { t.win = w; t.v.fill(0); }
  if (m.coop) m.coop.telV = t.v; // coop functions take no engine: they bump the shared array
  return t.v;
}

function serializeTelemetry(m) {
  const t = m.telemetry;
  if (!t) return null;
  return { win: t.win | 0, v: Array.from(t.v) };
}

function restoreTelemetry(m, raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.v)) return;
  const v = new Int32Array(TEL.COUNT);
  for (let i = 0; i < TEL.COUNT; i++) {
    const x = Number(raw.v[i]);
    v[i] = Number.isFinite(x) ? Math.max(0, Math.min(0x3FFFFFFF, Math.round(x))) : 0;
  }
  m.telemetry = { win: clampInt(raw.win, 0, 99999, 0), v };
  if (m.coop) m.coop.telV = v;
}

export function serializeM25(engine) {
  const m = engine.m25;
  if (!m) return null;
  return {
    m25Version: M25_VERSION,
    enabled: Boolean(m.enabled),
    tick: m.tick | 0,
    focalChargeQ: clampInt(m.focalChargeQ, 0, 600, 300),
    traceCarved: Boolean(m.traceCarved),
    rockDiscretized: Boolean(m.rockDiscretized),
    traceMu: Array.from(m.traceMu),
    trace0Mu: Array.from(m.trace0Mu),
    rockMassMu: Array.from(m.rockMassMu),
    ventMu: Array.from(m.ventMu),
    thermalMu: Array.from(m.thermalMu),
    quarryDepth: m.presence ? Array.from(m.presence.quarryDepth) : null,
    archiveInterest: m.presence ? Array.from(m.presence.archiveInterest) : null,
    myceliaMigrations: m.engines ? Array.from(m.engines.myceliaMigrations) : null,
    myceliaFrag: m.engines ? Array.from(m.engines.myceliaFrag) : null,
    spireProgress: m.coop ? clampInt(m.coop.spireProgress, 0, 1000, 0) : 0,
    spireDecodedBy: m.coop ? clampInt(m.coop.spireDecodedBy, -1, 15, -1) : -1,
    swarm64kStats: m.swarm64k ? {
      activeCount: m.swarm64k.activeCount | 0,
      totalCasualties: m.swarm64k.totalCasualties | 0,
      maxProbes: m.swarm64k.maxProbes | 0,
      // R44/R62: live swarm probes per faction above the legacy physical pool (rebuilt on load)
      extra: serializeSwarmExtra(engine, m.swarm64k),
      repAcc: clampNum(m.swarmRepAcc, 0, 1, 0)
    } : null,
    doctrine: m.presence ? serializeDoctrine(m.presence) : null,
    chainsStats: m.chains ? {
      totalDebitedMu: m.chains.totalDebitedMu | 0,
      totalCreditedMu: m.chains.totalCreditedMu | 0,
      totalRefundedMu: m.chains.totalRefundedMu | 0
    } : null,
    mutators: Array.isArray(m.mutators) ? m.mutators.slice(0, 8) : [],
    ngPlus: m.ngPlus ? {
      cycle: clampInt(m.ngPlus.cycle, 0, 999, 0),
      starType: VALID_STAR_TYPES.has(m.ngPlus.starType) ? m.ngPlus.starType : 'G',
      binarySun: Boolean(m.ngPlus.binarySun)
    } : { cycle: 0, starType: 'G', binarySun: false },
    mods: m.mods ? { ...m.mods } : null,
    microbial: serializeMicrobial(m),
    player: serializePlayerCore(m),
    world: serializeWorld(engine),
    telemetry: serializeTelemetry(m)
  };
}

export function restoreM25(engine, rawM25) {
  const m = engine.m25;
  if (!m) return;
  if (!rawM25 || typeof rawM25 !== 'object' || Array.isArray(rawM25)) {
    // E54: Pre-M2.5 Phase A v:2 save migration -> Q=300, carve traceMu & rockMassMu from remaining stocks
    m.focalChargeQ = 300;
    m.tick = 0;
    m.traceCarved = false;
    m.rockDiscretized = false;
    if (m.enabled) {
      if (typeof engine._initM25Subsystems === 'function' && !m.presence) {
        engine._initM25Subsystems();
      }
      initM25MassLedgers(engine, true);
    }
    if (m.presence && m.presence.fcQ) {
      m.presence.fcQ[0] = 300;
    }
    if (m.presence) restoreDoctrine(engine, m.presence, null);
    return;
  }
  m.version = M25_VERSION;
  m.enabled = engine.config?.m25 === false ? false : Boolean(isM25On(engine.config) || rawM25.enabled);
  m.tick = clampInt(rawM25.tick, 0, 0x3FFFFFFF, 0);
  m.focalChargeQ = clampInt(rawM25.focalChargeQ, 0, 600, 300);

  // Hydrate subsystems if m.enabled flipped true during restore before writing typed arrays
  if (m.enabled && typeof engine._initM25Subsystems === 'function' && !m.presence) {
    engine._initM25Subsystems();
  }

  if (Array.isArray(rawM25.traceMu) && rawM25.traceMu.length === m.traceMu.length) {
    for (let i = 0; i < m.traceMu.length; i++) {
      m.traceMu[i] = clampInt(rawM25.traceMu[i], 0, 0x3FFFFFFF, 0);
    }
    m.traceCarved = Boolean(rawM25.traceCarved);
  } else {
    m.traceCarved = false;
  }
  if (Array.isArray(rawM25.trace0Mu) && rawM25.trace0Mu.length === m.trace0Mu.length) {
    for (let i = 0; i < m.trace0Mu.length; i++) {
      m.trace0Mu[i] = Math.max(m.traceMu[i], clampInt(rawM25.trace0Mu[i], 0, 0x3FFFFFFF, 0));
    }
  }
  if (Array.isArray(rawM25.rockMassMu) && rawM25.rockMassMu.length === m.rockMassMu.length) {
    for (let i = 0; i < m.rockMassMu.length; i++) {
      m.rockMassMu[i] = clampInt(rawM25.rockMassMu[i], 0, 0x3FFFFFFF, 0);
    }
    m.rockDiscretized = Boolean(rawM25.rockDiscretized);
  } else {
    m.rockDiscretized = false;
  }
  if (Array.isArray(rawM25.ventMu) && rawM25.ventMu.length === m.ventMu.length) {
    for (let i = 0; i < m.ventMu.length; i++) {
      m.ventMu[i] = clampInt(rawM25.ventMu[i], 0, 0x3FFFFFFF, 0);
    }
  }
  if (Array.isArray(rawM25.thermalMu) && rawM25.thermalMu.length === m.thermalMu.length) {
    for (let i = 0; i < m.thermalMu.length; i++) {
      m.thermalMu[i] = clampInt(rawM25.thermalMu[i], 0, 0x3FFFFFFF, 0);
    }
  }

  // Restore presence arrays (clamped)
  if (m.presence) {
    m.presence.fcQ[0] = m.focalChargeQ;
    restoreDoctrine(engine, m.presence, rawM25.doctrine);
    if (Array.isArray(rawM25.quarryDepth) && rawM25.quarryDepth.length === m.presence.quarryDepth.length) {
      for (let i = 0; i < m.presence.quarryDepth.length; i++) {
        m.presence.quarryDepth[i] = clampInt(rawM25.quarryDepth[i], 0, 15, 0);
      }
    }
    if (Array.isArray(rawM25.archiveInterest) && rawM25.archiveInterest.length === m.presence.archiveInterest.length) {
      for (let i = 0; i < m.presence.archiveInterest.length; i++) {
        m.presence.archiveInterest[i] = clampNum(rawM25.archiveInterest[i], 0, 0.25, 0);
      }
    }
  }

  // Restore engines arrays (clamped)
  if (m.engines) {
    if (Array.isArray(rawM25.myceliaMigrations) && rawM25.myceliaMigrations.length === m.engines.myceliaMigrations.length) {
      for (let i = 0; i < m.engines.myceliaMigrations.length; i++) {
        m.engines.myceliaMigrations[i] = clampInt(rawM25.myceliaMigrations[i], 0, 2, 0);
      }
    }
    if (Array.isArray(rawM25.myceliaFrag) && rawM25.myceliaFrag.length === m.engines.myceliaFrag.length) {
      for (let i = 0; i < m.engines.myceliaFrag.length; i++) {
        m.engines.myceliaFrag[i] = clampNum(rawM25.myceliaFrag[i], 0, 0.24, 0);
      }
    }
  }

  restoreMicrobial(m, rawM25.microbial);
  restorePlayerCore(m, rawM25.player);

  // Restore coop spire state (clamped)
  if (m.coop) {
    m.coop.spireProgress = clampInt(rawM25.spireProgress, 0, 1000, 0);
    m.coop.spireDecodedBy = clampInt(rawM25.spireDecodedBy, -1, 15, -1);
  }
  restoreWorld(engine, rawM25.world);

  restoreTelemetry(m, rawM25.telemetry);

  // Restore swarm64k & chains summary stats
  if (m.swarm64k && rawM25.swarm64kStats && typeof rawM25.swarm64kStats === 'object') {
    m.swarm64k.totalCasualties = clampInt(rawM25.swarm64kStats.totalCasualties, 0, 0x3FFFFFFF, 0);
    m.swarmRepAcc = clampNum(rawM25.swarm64kStats.repAcc, 0, 1, 0);
  }
  if (m.chains && rawM25.chainsStats && typeof rawM25.chainsStats === 'object') {
    m.chains.totalDebitedMu = clampInt(rawM25.chainsStats.totalDebitedMu, 0, 0x3FFFFFFF, 0);
    m.chains.totalCreditedMu = clampInt(rawM25.chainsStats.totalCreditedMu, 0, 0x3FFFFFFF, 0);
    m.chains.totalRefundedMu = clampInt(rawM25.chainsStats.totalRefundedMu, 0, 0x3FFFFFFF, 0);
  }

  // Restore mutators, ngPlus, mods (clamped)
  if (Array.isArray(rawM25.mutators)) {
    const cleanMuts = [];
    for (let i = 0; i < Math.min(8, rawM25.mutators.length); i++) {
      const tok = String(rawM25.mutators[i] || '').toUpperCase();
      if (VALID_MUTATORS_M25.has(tok) && !cleanMuts.includes(tok)) cleanMuts.push(tok);
    }
    m.mutators = cleanMuts;
  }
  if (rawM25.ngPlus && typeof rawM25.ngPlus === 'object') {
    m.ngPlus = {
      cycle: clampInt(rawM25.ngPlus.cycle, 0, 999, 0),
      starType: VALID_STAR_TYPES.has(rawM25.ngPlus.starType) ? rawM25.ngPlus.starType : 'G',
      binarySun: Boolean(rawM25.ngPlus.binarySun)
    };
  }
  if (rawM25.mods && typeof rawM25.mods === 'object' && !Array.isArray(rawM25.mods)) {
    const rm = rawM25.mods;
    m.mods.plasmidProbAdd = clampNum(rm.plasmidProbAdd, -0.5, 0.5, 0);
    m.mods.plasmidTtlMult = clampNum(rm.plasmidTtlMult, 0.25, 3.0, 1.0);
    m.mods.plasmidMaxTransfers = clampInt(rm.plasmidMaxTransfers, 1, 6, 3);
    m.mods.fixationCarriers = clampInt(rm.fixationCarriers, 12, 60, 30);
    m.mods.delProbMult = clampNum(rm.delProbMult, 0.1, 2.0, 1.0);
    m.mods.benProbAdd = clampNum(rm.benProbAdd, -0.5, 0.5, 0);
    m.mods.sporeHullMult = clampNum(rm.sporeHullMult, 0.5, 3.0, 1.0);
    m.mods.sporeWakeAddSec = clampNum(rm.sporeWakeAddSec, 0, 10, 0);
    m.mods.sporeWakeSpeedBonus = clampNum(rm.sporeWakeSpeedBonus, 0, 1.0, 0);
    m.mods.unlocksPhage = Boolean(rm.unlocksPhage);
    m.mods.crisprSec = clampInt(rm.crisprSec, 60, 600, 180);
    m.mods.myceliaFrag = clampNum(rm.myceliaFrag, 0.04, 0.24, 0.12);
    m.mods.slingCountAdd = clampInt(rm.slingCountAdd, 0, 8, 0);
    m.mods.slingCdSec = clampInt(rm.slingCdSec, 15, 120, 60);
    m.mods.minChainLinks = clampInt(rm.minChainLinks, 48, 192, 96);
    m.mods.retractBothHalves = Boolean(rm.retractBothHalves);
    m.mods.chainUpkeepMult = clampNum(rm.chainUpkeepMult, 0.5, 2.0, 1.0);
    m.mods.conversionDeposit = clampInt(rm.conversionDeposit, 1, 16, 6);
    m.mods.shelterGainMult = clampNum(rm.shelterGainMult, 0.25, 2.0, 1.0);
    m.mods.volatileDecayMult = clampNum(rm.volatileDecayMult, 0.5, 2.0, 1.0);
    m.mods.sporeWakeFidDelta = clampNum(rm.sporeWakeFidDelta, -0.25, 0.25, 0);
    m.mods.aberrMult = clampNum(rm.aberrMult, 0.5, 2.0, 1.0);
    m.mods.phageTtlMult = clampNum(rm.phageTtlMult, 0.25, 2.0, 1.0);
    m.mods.edgeUpkeepMult = clampNum(rm.edgeUpkeepMult, 0.5, 2.0, 1.0);
    m.mods.speedMult = clampNum(rm.speedMult, 0.5, 2.0, 1.0);
  }

  if (m.enabled && (!m.traceCarved || !m.rockDiscretized)) {
    initM25MassLedgers(engine, false);
  }
}
