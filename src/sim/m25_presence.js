// Phase A.5 (M2.5) Wave A5.0c:
// - R65 Contact Mining & Dynamic Quarry Excavation Pockets (P5/E60/E61)
// - R45 3x3 Doctrine Cognitive Propagation Wave (E50)
// - R46-R47 Override Pruning, Unified Bandwidth & Spatial Focal Coherence (E53)
// - R52 Biofilm Plates, Zero-Click Quorum Lockdown & Logistic Archive Interest A in [0, 0.20]
// - R53 Horizontal Plasmid Transfer (E40/E48, 0 new neighbor scans)
// Zero circular imports; zero hot-loop GC allocations.

import { GAME } from '../catalog.js';
import {
  M25_FLOW_W, M25_FLOW_H, M25_FLOW_CELLS, M25_SEA_LEVEL, M25_QUARRY_FLOOR_MIN,
  worldToFlowCell, m25TelemetryRoll, TEL
} from './m25.js';

export const M25_CONTACT_HARVEST_R = 0.0045; // Flush contact mining (R65)
export const M25_MAX_FACTIONS = 16;
export const M25_WAVE_RING_SLOTS = 4;
export const M25_DOC_T_MIN = 50; // R45: wave crosses the planet in 5..8 s at 10 Hz
export const M25_DOC_T_MAX = 80;
export const M25_DOC_SLICE_CELLS = 512; // R45: distance-field rebuild slice per tick
export const M25_DOC_CORE_MOVE_TICKS = 50; // R45: nomadic Core moves rebuild at most every 5 s
export const M25_ACTIVE_OVERRIDES = Object.freeze(['cannibalize', 'decapitation']);
export const M25_RETIRED_OVERRIDES = Object.freeze(['overclock_rep', 'unfiltered_mut', 'volatile_compress']);

// Cell FX bitmask (R47: baked on FC/Avatar move -> O(1) per-probe lookup, 0 per-probe sqrt)
export const CELLFX_FC = 1;
export const CELLFX_AVATAR = 2;
export const CELLFX_QUARRY_COVER = 4; // R65 depth >= 4/15 (+15% cover + R19 Dust shelter)
export const CELLFX_DRIFT = 8;

// Plasmid bit packing in Uint8: bits 0-3 = id (0..11 beneficial/del, 12..15 phage), 4-5 = gen (0..3), 6-7 = transfers (0..3)
export function packPlasmid(id, gen, transfers) {
  return ((id & 15) | ((gen & 3) << 4) | ((transfers & 3) << 6)) & 0xFF;
}
export function unpackPlasmid(b) {
  return { id: b & 15, gen: (b >>> 4) & 3, transfers: (b >>> 6) & 3 };
}

export function initM25PresenceState(maxProbes = 65535) {
  return {
    // R65 Quarry Excavation Pockets (monotone max() low nibble 0..15, synced with _geoGrid)
    quarryDepth: new Uint8Array(M25_FLOW_CELLS),
    quarryFloorH: new Float32Array(M25_FLOW_CELLS),
    quarryBaseH: new Float32Array(M25_FLOW_CELLS),
    quarryInit: false,
    // R45 Doctrine Propagation Wave (zero per-probe state)
    docBase: new Uint8Array(M25_MAX_FACTIONS).fill(4), // center Measured/Autonomy = 4
    docPending: new Uint8Array(M25_MAX_FACTIONS).fill(255),
    docLockout: new Uint32Array(M25_MAX_FACTIONS),
    wvHead: new Uint8Array(M25_MAX_FACTIONS),
    wvCount: new Uint8Array(M25_MAX_FACTIONS),
    wvEmit: new Uint32Array(M25_MAX_FACTIONS * M25_WAVE_RING_SLOTS),
    wvDoc: new Uint8Array(M25_MAX_FACTIONS * M25_WAVE_RING_SLOTS),
    wvT: new Uint16Array(M25_MAX_FACTIONS * M25_WAVE_RING_SLOTS),
    docQ: new Uint8Array(M25_MAX_FACTIONS * M25_FLOW_CELLS),
    docDMax: new Float32Array(M25_MAX_FACTIONS), // dMax_f of the committed docQ field (world units)
    docFloor: new Uint8Array(M25_MAX_FACTIONS).fill(4), // doctrine in force before the oldest ring wave
    // Resolved per-cell doctrine (0..8) that probes read in O(1); refreshed only while a wave is in flight
    docCell: new Uint8Array(M25_MAX_FACTIONS * M25_FLOW_CELLS).fill(4),
    docSettle: new Uint32Array(M25_MAX_FACTIONS), // last tick any in-flight wave can still arrive
    // Sliced docQBack rebuild (one faction at a time; scratch holds raw distances until commit)
    docQBack: new Float32Array(M25_FLOW_CELLS),
    docOrder: new Uint16Array(M25_MAX_FACTIONS * M25_FLOW_CELLS), // cells sorted by q (counting sort on commit)
    docQStart: new Uint16Array(M25_MAX_FACTIONS * 257), // first docOrder index per q (257 = end sentinel)
    wvDone: new Int32Array(M25_MAX_FACTIONS * M25_WAVE_RING_SLOTS), // last tick each ring wave was applied
    wvSeen: new Uint8Array(M25_MAX_FACTIONS), // per-step scratch bitmask
    docRbFac: -1,
    docRbCursor: 0,
    docRbMax: 0,
    docEmitSig: new Int32Array(M25_MAX_FACTIONS).fill(-1),
    docEmitTick: new Uint32Array(M25_MAX_FACTIONS),
    // R46-R47 Unified Bandwidth & Spatial Focal Coherence ("Gaze")
    fcActive: new Uint8Array(M25_MAX_FACTIONS),
    fcCell: new Uint16Array(M25_MAX_FACTIONS),
    fcRadius: new Float32Array(M25_MAX_FACTIONS).fill(0.11),
    fcKappaQ: new Uint16Array(M25_MAX_FACTIONS), // 0..4000 (+100/tick up, -200/tick down)
    fcQ: new Uint16Array(M25_MAX_FACTIONS).fill(300), // integer Focal Charge Q in [0, 600]
    fcTailTicks: new Uint8Array(M25_MAX_FACTIONS), // 6 s = 60 ticks linear b_FC release tail
    avAlive: new Uint8Array(M25_MAX_FACTIONS),
    avIsVanguard: new Uint8Array(M25_MAX_FACTIONS),
    avCell: new Uint16Array(M25_MAX_FACTIONS),
    cellFx: new Uint8Array(M25_FLOW_CELLS),
    lastU: 0,
    lastA: 1,
    lastLambda: 0,
    // R52 Biofilm Plates, Quorum Lockdown & Logistic Archive Interest
    anPlate: new Uint8Array(256), // 0..100 integrity
    anQuorum: new Uint8Array(256), // remaining lockdown ticks (<= 200 at 10Hz = 20 s)
    anQuorumRefract: new Uint16Array(256), // remaining refractory ticks (450 = 45 s)
    archiveInterest: new Float32Array(M25_MAX_FACTIONS), // A in [0, 0.20] (0.25 Preserved, 0.10 Consumed)
    // R53 Horizontal Plasmid Transfer (2 per-probe Uint8 arrays only; 0 new neighbor scans)
    plas: new Uint8Array(maxProbes),
    plasTTL: new Uint8Array(maxProbes), // 0.5 s ticks
    plasWindowXp: new Float32Array(M25_MAX_FACTIONS),
    plasCarrierCount: new Int32Array(M25_MAX_FACTIONS),
    plasDelCount: new Int32Array(M25_MAX_FACTIONS)
  };
}

// --- R65: Contact Mining & Dynamic Quarry Excavation Pockets (P5/E60/E61) ---
export function getQuarryRimAngle(probeIdx) {
  // P5/E61: Deterministic hash rim angle with 0 neighbor scans
  const h = Math.imul(probeIdx | 0, 0x9E3779B1) >>> 0;
  return (h / 4294967296) * Math.PI * 2;
}

export function canContactHarvest(dist, quarryDepth = 0) {
  // Flush contact distance <= 0.0045 (rim radius expands smoothly with quarry depth 0..15)
  const rimExpand = (quarryDepth > 0 ? Math.min(15, quarryDepth) * 0.00025 : 0);
  return dist <= (M25_CONTACT_HARVEST_R + rimExpand);
}

export function excavateQuarryCell(engine, wx, wy, deltaDepth = 1) {
  const m = engine.m25;
  const pr = m?.presence;
  if (!pr) return { depth: 0, floorH: 0, traceExtractedMu: 0 };
  const c = worldToFlowCell(wx, wy);
  const geo = engine._geoGrid;
  const geoW = engine._geoW || 256;
  const geoH = engine._geoH || 192;
  const fx = c % M25_FLOW_W;
  const fy = (c / M25_FLOW_W) | 0;
  const gIdx = Math.min(geoH - 1, fy * 4 + 2) * geoW + Math.min(geoW - 1, fx * 4 + 2);
  if (pr.quarryDepth[c] === 0 && geo) {
    pr.quarryBaseH[c] = geo[gIdx];
  }
  const h0 = pr.quarryBaseH[c];
  // Monotone max() low nibble 0..15 (never decreases; P5)
  const nextD = Math.min(15, Math.max(pr.quarryDepth[c], pr.quarryDepth[c] + (deltaDepth | 0)));
  pr.quarryDepth[c] = nextD;

  // P5/E60: Clamp quarry floor strictly above SEA_LEVEL (-0.02) at max(h0 - 0.12, -0.015)
  const rawFloor = h0 - 0.12 * (nextD / 15);
  const clampedFloor = Math.max(rawFloor, M25_QUARRY_FLOOR_MIN);
  pr.quarryFloorH[c] = clampedFloor;
  if (geo && h0 >= M25_SEA_LEVEL) {
    geo[gIdx] = clampedFloor;
  }

  // Depth >= 4 grants +15% cover & R19 Dust shelter (per-cell flag; P5)
  if (nextD >= 4) pr.cellFx[c] |= CELLFX_QUARRY_COVER;

  // Depth >= 8 debits concentrated Rare/Exotic trace directly from finite cell traceMu (0 minted mass; P6)
  let traceExtractedMu = 0;
  if (nextD >= 8 && m.traceMu) {
    const bx = Math.min(15, (fx >> 2));
    const by = Math.min(11, (fy >> 2));
    const off = (by * 16 + bx) * 3; // Rare=0, Exotic=1
    for (let t = 0; t < 2; t++) {
      const avail = m.traceMu[off + t];
      if (avail > 0) {
        const take = Math.min(avail, 150); // 0.15 units per deep-strata step
        m.traceMu[off + t] = avail - take;
        traceExtractedMu += take;
        break;
      }
    }
  }
  return { depth: nextD, floorH: clampedFloor, traceExtractedMu };
}

// --- R45: 3x3 Doctrine Matrix & Cognitive Propagation Wave (E50) ---
// R45: nearest-emitter chord distance for cells [c0, c1) into docQBack; returns the slice max.
function scanDoctrineCells(pr, emitters, c0, c1) {
  let dMax = 0;
  const back = pr.docQBack;
  const nE = emitters.length;
  for (let c = c0; c < c1; c++) {
    const gx = c % M25_FLOW_W;
    const gy = (c / M25_FLOW_W) | 0;
    const wx = ((gx + 0.5) / M25_FLOW_W) * 2.0 - 1.0;
    const wy = ((gy + 0.5) / M25_FLOW_H) * 1.70 - 0.85;
    let best = 1e9;
    for (let e = 0; e < nE; e++) {
      let dx = wx - emitters[e].x;
      if (dx > 1.0) dx -= 2.0;
      else if (dx < -1.0) dx += 2.0;
      const dy = wy - emitters[e].y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < best) best = d;
    }
    back[c] = best;
    if (best > dMax) dMax = best;
  }
  return dMax;
}

// R45: quantize docQBack into docQ (q = min(255, round(255 * d / dMax_f))) and keep dMax_f for T_ticks.
// Each emitter's own cell gets q = 0 so the Core / Relay cell switches on the emission tick.
function commitDoctrineField(pr, f, dMaxRaw, emitters, curTick) {
  const dMax = dMaxRaw > 1e-4 ? dMaxRaw : 1e-4;
  const invMax = 255.0 / dMax;
  const baseOff = f * M25_FLOW_CELLS;
  const back = pr.docQBack;
  for (let c = 0; c < M25_FLOW_CELLS; c++) {
    const q = Math.round(back[c] * invMax);
    pr.docQ[baseOff + c] = q > 255 ? 255 : (q < 0 ? 0 : q);
  }
  for (let e = 0; e < emitters.length; e++) {
    pr.docQ[baseOff + worldToFlowCell(emitters[e].x, emitters[e].y)] = 0;
  }
  pr.docDMax[f] = dMax;
  // Counting sort of cells by q for the incremental wave front
  const qBase = f * 257;
  const qStart = pr.docQStart;
  qStart.fill(0, qBase, qBase + 257);
  for (let c = 0; c < M25_FLOW_CELLS; c++) qStart[qBase + pr.docQ[baseOff + c] + 1]++;
  for (let q = 0; q < 256; q++) qStart[qBase + q + 1] += qStart[qBase + q];
  for (let c = 0; c < M25_FLOW_CELLS; c++) {
    const q = pr.docQ[baseOff + c];
    pr.docOrder[baseOff + qStart[qBase + q]++] = c;
  }
  for (let q = 255; q >= 0; q--) qStart[qBase + q + 1] = qStart[qBase + q];
  qStart[qBase] = 0;
  // New field mid-wave: re-resolve every cell once, then continue incrementally from this tick
  if (pr.wvCount[f] > 0 && curTick <= pr.docSettle[f] + 1) {
    resolveDoctrineCells(pr, f, curTick);
    const ringOff = f * M25_WAVE_RING_SLOTS;
    for (let s = 0; s < M25_WAVE_RING_SLOTS; s++) {
      if (pr.wvDone[ringOff + s] < curTick) pr.wvDone[ringOff + s] = curTick;
    }
  }
}

// Full (one-call) rebuild; the live loop uses the sliced stepDoctrineFieldRebuild instead.
export function rebuildDoctrineDistanceField(engine, faction, emitters) {
  const pr = engine.m25?.presence;
  if (!pr || !emitters || emitters.length === 0) return;
  const f = faction & 15;
  if (pr.docRbFac === f) pr.docRbFac = -1;
  commitDoctrineField(pr, f, scanDoctrineCells(pr, emitters, 0, M25_FLOW_CELLS), emitters, engine.m25.tick | 0);
}

// R45: rebuild <= 512 cells per call into docQBack; commits to docQ on the last slice. Returns true when committed.
export function stepDoctrineFieldRebuild(engine, faction, emitters) {
  const pr = engine.m25?.presence;
  if (!pr || !emitters || emitters.length === 0) return false;
  const f = faction & 15;
  if (pr.docRbFac !== f) {
    if (pr.docRbFac >= 0) return false; // another faction holds the shared scratch
    pr.docRbFac = f;
    pr.docRbCursor = 0;
    pr.docRbMax = 0;
  }
  const c0 = pr.docRbCursor;
  const c1 = Math.min(M25_FLOW_CELLS, c0 + M25_DOC_SLICE_CELLS);
  const m = scanDoctrineCells(pr, emitters, c0, c1);
  if (m > pr.docRbMax) pr.docRbMax = m;
  pr.docRbCursor = c1;
  if (c1 < M25_FLOW_CELLS) return false;
  commitDoctrineField(pr, f, pr.docRbMax, emitters, engine.m25.tick | 0);
  pr.docRbFac = -1;
  return true;
}

// R45: T_ticks = clamp(50, 80, ceil(dMax_f / v0)) in integer 10 Hz ticks.
export function computeDoctrineWaveTicks(dMax) {
  const v0 = GAME.m25Config.doctrineWaveV0;
  const t = Math.ceil(dMax / v0);
  return t < M25_DOC_T_MIN ? M25_DOC_T_MIN : (t > M25_DOC_T_MAX ? M25_DOC_T_MAX : t);
}

export function emitDoctrineWave(engine, faction, docCell, curTick) {
  const pr = engine.m25?.presence;
  if (!pr) return { emitted: false, pending: false };
  const f = faction & 15;
  const d = Math.max(0, Math.min(8, docCell | 0));
  const inShock = (f === 0 && (engine.integrationShock || 0) > 0);

  // Lockout check (E50: rapid clicks overwrite docPending; re-clicking active cancels pending)
  if (curTick < pr.docLockout[f]) {
    if (d === pr.docBase[f]) {
      pr.docPending[f] = 255;
      return { emitted: false, pending: false, cancelled: true };
    }
    pr.docPending[f] = d;
    return { emitted: false, pending: true };
  }

  // Compute T_ticks: clamp(50, 80, ceil(dMax_f / v0)), 80 flat during Integration Shock, x1.5 (<= 120) during Solar Storm
  let T = inShock ? M25_DOC_T_MAX : computeDoctrineWaveTicks(pr.docDMax[f]);
  if (engine.weather && engine.weather.solarStormTimer > 0) {
    T = Math.min(120, ((T * 3) / 2) | 0);
  }
  const lockoutTicks = inShock ? 160 : 80; // 16 s shock, 8 s normal
  pr.docLockout[f] = curTick + lockoutTicks;
  pr.docBase[f] = d;
  pr.docPending[f] = 255;

  const slot = pr.wvHead[f] & 3;
  const off = f * M25_WAVE_RING_SLOTS + slot;
  if (pr.wvCount[f] >= M25_WAVE_RING_SLOTS) pr.docFloor[f] = pr.wvDoc[off]; // oldest wave leaves the ring
  pr.wvEmit[off] = curTick >>> 0;
  pr.wvDone[off] = (curTick | 0) - 1;
  pr.wvDoc[off] = d;
  pr.wvT[off] = T;
  pr.wvHead[f] = (slot + 1) & 3;
  if (pr.wvCount[f] < M25_WAVE_RING_SLOTS) pr.wvCount[f]++;
  const settle = (curTick + T) >>> 0;
  if (settle > pr.docSettle[f]) pr.docSettle[f] = settle;
  return { emitted: true, T_ticks: T, lockoutUntil: pr.docLockout[f] };
}

// R45: resolve every cell of faction f from scratch (field commit, init and save restore; the live step is incremental).
export function resolveDoctrineCells(pr, f, curTick) {
  const base = f * M25_FLOW_CELLS;
  const ringOff = f * M25_WAVE_RING_SLOTS;
  const cnt = pr.wvCount[f];
  for (let c = 0; c < M25_FLOW_CELLS; c++) {
    const q = pr.docQ[base + c];
    let bestTick = -1;
    let bestDoc = pr.docFloor[f];
    for (let s = 0; s < cnt; s++) {
      const emitT = pr.wvEmit[ringOff + s];
      if (curTick >= emitT + (((q * pr.wvT[ringOff + s] + 254) / 255) | 0) && emitT >= bestTick) {
        bestTick = emitT;
        bestDoc = pr.wvDoc[ringOff + s];
      }
    }
    pr.docCell[base + c] = bestDoc;
  }
}

// Smallest q whose arrival offset floor((q * T + 254) / 255) is > a (256 = none).
function docQAfter(a, T) {
  if (a < 0) return 0;
  const q = Math.ceil((255 * (a + 1) - 254) / T);
  return q < 0 ? 0 : (q > 256 ? 256 : q);
}

// R45 live step for one faction: fire a pending click once the lockout ends, then write the cells each
// in-flight wave reaches this tick (cells bucketed by q, so ~G / T_ticks cells per tick; 0 cost once settled).
// Returns the doctrine emitted this tick (0..8) or -1.
export function stepDoctrinePropagation(engine, faction, curTick) {
  const pr = engine.m25?.presence;
  if (!pr) return -1;
  const f = faction & 15;
  let emitted = -1;
  if (pr.docPending[f] !== 255 && curTick >= pr.docLockout[f]) {
    const d = pr.docPending[f];
    if (emitDoctrineWave(engine, f, d, curTick).emitted) emitted = d;
  }
  const cnt = pr.wvCount[f];
  if (cnt === 0 || curTick > pr.docSettle[f] + 1) return emitted;
  const base = f * M25_FLOW_CELLS;
  const ringOff = f * M25_WAVE_RING_SLOTS;
  const qBase = f * 257;
  const order = pr.docOrder;
  const qStart = pr.docQStart;
  const out = pr.docCell;
  // Oldest emission first so a newer wave wins a cell both reach on the same tick
  for (let pass = 0; pass < cnt; pass++) {
    let s = -1;
    let sEmit = 0;
    for (let k = 0; k < cnt; k++) {
      const e = pr.wvEmit[ringOff + k];
      if (pr.wvDone[ringOff + k] < curTick && (s < 0 || e < sEmit) && ((pr.wvSeen[f] >>> k) & 1) === 0) {
        s = k;
        sEmit = e;
      }
    }
    if (s < 0) break;
    pr.wvSeen[f] |= (1 << s);
    const T = pr.wvT[ringOff + s];
    const doc = pr.wvDoc[ringOff + s];
    const qLo = docQAfter(pr.wvDone[ringOff + s] - sEmit, T);
    const qHi = docQAfter(curTick - sEmit, T);
    pr.wvDone[ringOff + s] = curTick;
    for (let q = qLo; q < qHi && q < 256; q++) {
      // A newer wave that already reached this q owns these cells
      let newerHere = false;
      for (let k = 0; k < cnt; k++) {
        const e2 = pr.wvEmit[ringOff + k];
        if (k !== s && e2 > sEmit && curTick >= e2 + (((q * pr.wvT[ringOff + k] + 254) / 255) | 0)) { newerHere = true; break; }
      }
      if (newerHere) continue;
      const i1 = qStart[qBase + q + 1];
      for (let i = qStart[qBase + q]; i < i1; i++) out[base + order[base + i]] = doc;
    }
  }
  pr.wvSeen[f] = 0;
  return emitted;
}

export function getEffectiveDoctrineAtCell(engine, faction, cellIdx, curTick) {
  const pr = engine.m25?.presence;
  if (!pr) return 4;
  const f = faction & 15;
  const cnt = pr.wvCount[f];
  if (cnt === 0) return pr.docBase[f];
  const q = pr.docQ[f * M25_FLOW_CELLS + (cellIdx % M25_FLOW_CELLS)];
  let bestTick = -1;
  let bestDoc = pr.docFloor[f]; // cells the newest fronts have not reached keep the earlier doctrine
  for (let s = 0; s < cnt; s++) {
    const off = f * M25_WAVE_RING_SLOTS + s;
    const emitT = pr.wvEmit[off];
    const T = pr.wvT[off];
    // Exact integer arrival formula (R45)
    const arrival = emitT + (((q * T + 254) / 255) | 0);
    if (curTick >= arrival && emitT >= bestTick) {
      bestTick = emitT;
      bestDoc = pr.wvDoc[off];
    }
  }
  return bestDoc;
}

// --- R46-R47: Unified Cognitive Bandwidth & Spatial Focal Coherence ("Gaze") ---
export function isOverrideAllowedM25(overrideId) {
  return overrideId === 'cannibalize' || overrideId === 'decapitation';
}

export function computeFocalBandwidth(radius) {
  const r = Math.max(0.06, Math.min(0.22, radius));
  const norm = r / 0.22;
  return 0.20 + 0.60 * norm * norm; // 0.245 .. 0.80
}

export function computeUnifiedBandwidth(pingFocusSum, fcActive, fcRadius, fcTailTicks, avAlive, avIsVanguard) {
  let bFC = 0;
  if (fcActive) {
    bFC = computeFocalBandwidth(fcRadius);
  } else if (fcTailTicks > 0) {
    bFC = computeFocalBandwidth(fcRadius) * (fcTailTicks / 60);
  }
  const bAV = avAlive ? (avIsVanguard ? 0.15 : 0.10) : 0;
  const U = pingFocusSum + bFC + bAV;
  const s = U > 1.0 ? (1.0 / U) : 1.0;
  const A = 1.0 - Math.min(1.0, U);
  const lambda = U <= 0.50 ? 0.0 : Math.min(1.0, (U - 0.50) / 0.50);
  return { U, s, A, lambda, bFC, bAV };
}

export function stepFocalCoherenceTick(engine, faction, pingFocusSum, coreDist = 1.0, coreBesieged = false) {
  const pr = engine.m25?.presence;
  if (!pr) return null;
  const f = faction & 15;
  const active = pr.fcActive[f] === 1;
  const radius = pr.fcRadius[f];
  const bw = computeUnifiedBandwidth(
    pingFocusSum, active, radius, pr.fcTailTicks[f], pr.avAlive[f] === 1, pr.avIsVanguard[f] === 1
  );

  if (active) {
    // Peaceful Core overlap penalty omega (0 when besieged; prevents Core-parking exploit!)
    const rCore = 0.08;
    const omega = coreBesieged ? 0 : Math.max(0, Math.min(1, 1 - (coreDist - rCore) / Math.max(0.06, radius)));
    const drain = Math.round(1 + 2 * omega);
    const nextQ = pr.fcQ[f] > drain ? (pr.fcQ[f] - drain) : 0;
    pr.fcQ[f] = nextQ;
    pr.fcKappaQ[f] = Math.min(4000, pr.fcKappaQ[f] + 100); // 4 s ramp up
    if (nextQ === 0) {
      // E53: Forced release with 6 s (60-tick) bandwidth tail
      pr.fcActive[f] = 0;
      pr.fcTailTicks[f] = 60;
    }
  } else {
    pr.fcKappaQ[f] = pr.fcKappaQ[f] > 200 ? (pr.fcKappaQ[f] - 200) : 0; // 2 s ramp down
    if (pr.fcTailTicks[f] > 0) {
      pr.fcTailTicks[f]--;
    } else if (bw.A > 0.50) {
      // Charges ONLY when FC is off (after tail) and Delegation A > 0.50
      const gain = Math.round(Math.max(0, Math.min(1, (bw.A - 0.50) / 0.50)));
      pr.fcQ[f] = Math.min(600, pr.fcQ[f] + gain);
    }
  }

  const kappa = pr.fcKappaQ[f] / 4000;
  const g = Math.min(1.0, pr.fcQ[f] / 100);
  const effBonus = kappa * bw.s * g;
  if (f === 0) {
    const tv = m25TelemetryRoll(engine); // R58 telemetry: window ticks, FC duty, Low-Bandwidth Drift (lambda > 0), Avatar presence
    if (tv) {
      tv[TEL.TICKS]++;
      if (pr.fcActive[0] === 1) tv[TEL.FC_ACTIVE]++;
      if (bw.lambda > 0) tv[TEL.DRIFT]++;
      if (pr.avAlive[0] === 1 || (engine.m25.coop && engine.m25.coop.avAlive[0] === 1)) tv[TEL.AV_TICKS]++;
    }
    pr.lastU = bw.U;
    pr.lastA = bw.A;
    pr.lastLambda = bw.lambda;
  }
  return {
    ...bw,
    Q: pr.fcQ[f],
    kappa,
    g,
    effBonus,
    // Split off-caste cap (R47/Blocking #1): combat stays strictly 0.30; non-combat lifts <= 0.60
    combatOffCasteCap: 0.30,
    nonCombatOffCasteCap: 0.30 + 0.30 * effBonus
  };
}

const _QL_LOCKED = Object.freeze({ locked: true, defMult: 1.25, haulMult: 0.50, repPaused: true });
const _QL_FREE = Object.freeze({ locked: false, defMult: 1.0, haulMult: 1.0, repPaused: false });

// --- R52: Zero-Click Quorum Lockdown & Logistic Archive Interest A in [0, 0.20] ---
export function stepQuorumLockdownNode(pr, nodeIdx, hostileCount, friendlyCount) {
  if (!pr || nodeIdx < 0 || nodeIdx >= 256) return _QL_FREE;
  if (pr.anQuorum[nodeIdx] > 0) {
    pr.anQuorum[nodeIdx]--;
    if (pr.anQuorum[nodeIdx] === 0) {
      pr.anQuorumRefract[nodeIdx] = 450; // 45 s refractory -> <= 31% duty cycle
    }
    return _QL_LOCKED;
  }
  if (pr.anQuorumRefract[nodeIdx] > 0) {
    pr.anQuorumRefract[nodeIdx]--;
    return _QL_FREE;
  }
  const thresh = Math.max(8, Math.ceil(0.5 * friendlyCount));
  if (hostileCount >= thresh) {
    pr.anQuorum[nodeIdx] = 200; // <= 20 s active lockdown
    return _QL_LOCKED;
  }
  return _QL_FREE;
}

export function stepArchiveInterestWindow(pr, faction, freeCapRatio, cradleState = 'none') {
  const f = faction & 15;
  const cap = cradleState === 'preserved' ? 0.25 : (cradleState === 'consumed' ? 0.10 : 0.20);
  const A = pr.archiveInterest[f];
  let nextA;
  if (freeCapRatio >= 0.10) {
    nextA = Math.min(cap, A + 0.35 * A * (1 - A / cap) + 0.02 * Math.min(1, freeCapRatio / 0.30));
  } else {
    nextA = 0.5 * A;
  }
  pr.archiveInterest[f] = Math.max(0, Math.min(cap, nextA));
  return pr.archiveInterest[f];
}

// --- R53: Horizontal Plasmid Transfer (on Trophallaxis contact only, 0 new neighbor scans) ---
export function tryTransferPlasmid(pr, srcIdx, dstIdx, faction, isChainSrc, isChainDst, isMyxococcus, rngVal, isImprovDir = false) {
  if (!pr || isChainSrc || isChainDst) return false; // E40: CHAIN carriers do not transfer
  const srcB = pr.plas[srcIdx];
  if (srcB === 0 || pr.plasTTL[srcIdx] === 0) return false;
  const src = unpackPlasmid(srcB);
  if (src.gen >= 3 || src.transfers >= 3) return false;

  const f = faction & 15;
  const isPhage = src.id >= 12;
  const isDel = src.id >= 8 && src.id <= 11;
  const dstB = pr.plas[dstIdx];
  if (dstB !== 0 && pr.plasTTL[dstIdx] > 0) {
    const dst = unpackPlasmid(dstB);
    // Strictly lower gen overwrites
    if (src.gen + 1 >= dst.gen) return false;
  }

  let p = 0.35 * Math.pow(0.5, src.gen);
  if (isImprovDir) p *= 1.45;
  if (isMyxococcus) p = Math.min(0.65, p * 1.25);
  if (rngVal >= p) return false;

  const nextGen = src.gen + 1;
  pr.plas[dstIdx] = packPlasmid(src.id, nextGen, 0);
  pr.plasTTL[dstIdx] = Math.max(1, Math.round(90 * Math.pow(0.7, nextGen))); // 45s * 0.7^g in 0.5s ticks
  pr.plas[srcIdx] = packPlasmid(src.id, src.gen, src.transfers + 1);
  if (!isPhage && pr.plasWindowXp[f] < 15) {
    pr.plasWindowXp[f] = Math.min(15, pr.plasWindowXp[f] + 0.2);
  }
  if (isDel) pr.plasDelCount[f]++;
  else if (!isPhage) pr.plasCarrierCount[f]++;
  return true;
}

export function clearPlasmidsOnRecession(pr) {
  if (!pr) return;
  pr.plas.fill(0);
  pr.plasTTL.fill(0);
  pr.plasCarrierCount.fill(0);
  pr.plasDelCount.fill(0);
  pr.plasWindowXp.fill(0);
}
