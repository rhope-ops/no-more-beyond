// Phase A.5 (M2.5) Wave A5.0b: True 65,535-Probe (64k) Real-Swarm Sim Core (R62/P1/P2/D72)
// & Rotating Day/Night Terminator Sim Half (R68/E64).
// Zero circular imports; zero per-tick GC allocations.

import { GAME } from '../catalog.js';
import { M25_FLOW_W, M25_FLOW_H, M25_FLOW_CELLS, M25_NULL_PROBE, M25_FLOW_MAX_SEEDS, requestM25FlowGoal, requestM25FlowGoalMulti } from './m25.js';

export const SWARM64K_MAX = 262144;         // Default 262,144 real probes (4x 64k spec; stretch up to 524,288)
export const SWARM64K_NULL = 0xFFFFFFFF;    // Uint32 null sentinel for pools > 65,535
export const SWARM64K_BLOCK_TARGET = 32768; // Max contiguous probes integrated per tick (D72-K)
export const SWARM64K_MAX_FACTIONS = 16;

// Zero-branch 32x32 L1-normalized 16-sector heading LUT (1 KB, L1d-resident; matches PROBE_VS atan(-vx, vy))
const _SWARM_H16_LUT = new Uint8Array(1024);
for (let iy = 0; iy < 32; iy++) {
  const dy = iy - 16;
  for (let ix = 0; ix < 32; ix++) {
    const dx = ix - 16;
    _SWARM_H16_LUT[(iy << 5) | ix] = Math.round(Math.atan2(-dx, dy) * (8 / Math.PI)) & 15;
  }
}

// Frozen 32-bit packedRoleTierFactionState bit layout (0 spare; lineage via uLineageOfFaction[16]; P1/B1)
// Bits  0-2 : role (0..5, 6=Avatar; 7 unused since the per-cell cluster glyphs were removed, PR #114)
// Bits  3-5 : tier (0..4)
// Bits  6-9 : faction (0..15)
// Bits 10-13: state (0..15)
// Bits 14-15: ecotype (0..3)
// Bits 16-18: cargo class (0..7)
// Bits 19-22: repChannel morph (0..15)
// Bit  23   : airborne
// Bit  24   : marine
// Bit  25   : plasmid
// Bit  26   : phage
// Bit  27   : CHAIN
// Bits 28-31: heading (0..15 in 22.5 deg steps when vel = 0)
export function packProbeWord(
  role, tier, faction, state, ecotype, cargo, repMorph,
  airborne, marine, plasmid, phage, isChain, heading16
) {
  return (
    ((role & 7)) |
    ((tier & 7) << 3) |
    ((faction & 15) << 6) |
    ((state & 15) << 10) |
    ((ecotype & 3) << 14) |
    ((cargo & 7) << 16) |
    ((repMorph & 15) << 19) |
    ((airborne ? 1 : 0) << 23) |
    ((marine ? 1 : 0) << 24) |
    ((plasmid ? 1 : 0) << 25) |
    ((phage ? 1 : 0) << 26) |
    ((isChain ? 1 : 0) << 27) |
    ((heading16 & 15) << 28)
  ) >>> 0;
}

export function unpackProbeWord(w) {
  return {
    role: w & 7,
    tier: (w >>> 3) & 7,
    faction: (w >>> 6) & 15,
    state: (w >>> 10) & 15,
    ecotype: (w >>> 14) & 3,
    cargo: (w >>> 16) & 7,
    repMorph: (w >>> 19) & 15,
    airborne: (w >>> 23) & 1,
    marine: (w >>> 24) & 1,
    plasmid: (w >>> 25) & 1,
    phage: (w >>> 26) & 1,
    isChain: (w >>> 27) & 1,
    heading16: (w >>> 28) & 15
  };
}

export function createSwarm64kPool(maxProbes = SWARM64K_MAX) {
  const N = (Number.isFinite(maxProbes) && maxProbes > 0) ? Math.min(524288, maxProbes | 0) : SWARM64K_MAX;
  // Zero-pack GPU-ready VBO: 16 B float + 4 B packed = 20 B/probe (5.0 MiB @ 262,144 probes)
  const vboFloat = new Float32Array(N * 4); // [px, py, vx, vy] (or [px, py, alt, phase] if airborne/CHAIN)
  const vboPacked = new Uint32Array(N);
  const alive = new Uint8Array(N);
  const hp = new Float32Array(N);
  const goalSlot = new Uint8Array(N);
  const probeCell = new Uint16Array(N);
  const nullSentinel = N <= 65535 ? M25_NULL_PROBE : SWARM64K_NULL;

  return {
    maxProbes: N,
    nullSentinel,
    activeCount: 0,
    highWater: 0,
    get freeTop() { return this.maxProbes - this.activeCount; },
    vboFloat,
    vboPacked,
    alive,
    hp,
    goalSlot,
    probeCell,
    // Per-faction live counts & lineage map (uLineageOfFaction[16])
    factionCounts: new Int32Array(SWARM64K_MAX_FACTIONS),
    lineageOfFaction: new Uint8Array(SWARM64K_MAX_FACTIONS),
    activeHives: 1,
    // Faction-major L1d-friendly per-cell tables: [fac * M25_FLOW_CELLS + cell] (12 KB/faction)
    cellFactionCounts: new Int32Array(SWARM64K_MAX_FACTIONS * M25_FLOW_CELLS),
    cellTotalCounts: new Int32Array(M25_FLOW_CELLS),
    cellGradX: new Float32Array(M25_FLOW_CELLS),
    cellGradY: new Float32Array(M25_FLOW_CELLS),
    cellCasualtyQuota: new Uint16Array(SWARM64K_MAX_FACTIONS * M25_FLOW_CELLS),
    dirtyCells: new Uint16Array(M25_FLOW_CELLS),
    dirtyCellCount: 0,
    dirtyFacMask: 0,
    contestedCells: new Uint16Array(M25_FLOW_CELLS),
    contestedCount: 0,
    // Adaptive Contiguous K-Block Multi-Rate Integration (D72-K) & Dirty-Slice GPU upload metadata
    kBlocks: 1,
    blockSize: 0,
    dirtySliceStart: 0,
    dirtySliceCount: 0,
    sliceAge: new Float32Array(16),
    // Pre-authorized D72 half-rate toggle (forces K >= 2 when activeCount <= 32,768)
    halfRateParity: false,
    tick: 0,
    // Render-only E59 governor stride (never mutates sim state; P2)
    renderStride: 1,
    // Subsystem perf timings (ms)
    lastIntegrateMs: 0,
    lastCombatMs: 0,
    lastDecisionMs: 0,
    totalCasualties: 0,
    pendingCasualties: 0,
    // R44/R62 economy link: legacy-pool deaths owed by the mirrored swarm (per faction), settled at the next step
    killDebt: new Int32Array(SWARM64K_MAX_FACTIONS),
    killDebtTotal: 0
  };
}

// R44/R62: a legacy (physical SoA) probe of `faction` died; the swarm owes one probe of that faction.
export function debitSwarm64kProbe(pool, faction) {
  const f = faction & 15;
  if (pool.killDebt[f] < pool.factionCounts[f]) {
    pool.killDebt[f]++;
    pool.killDebtTotal++;
  }
}

// Settle owed deaths from the tail of the pool (tail kills need no swap). Bounded scan; 0 GC.
export function settleSwarm64kDebt(pool, onSwap = null, maxScan = 4096) {
  if (pool.killDebtTotal <= 0) return 0;
  const vboP = pool.vboPacked;
  const debt = pool.killDebt;
  let killed = 0;
  let i = pool.activeCount - 1;
  let scanned = 0;
  for (; i >= 0 && pool.killDebtTotal > 0 && scanned < maxScan; i--, scanned++) {
    if (i >= pool.activeCount) continue;
    const w = vboP[i];
    if (w & 0x08800000) continue; // CHAIN & AIRBORNE probes are owned by m25_chains.js
    const f = (w >>> 6) & 15;
    if (debt[f] <= 0) continue;
    if (killSwarm64kProbe(pool, i, onSwap)) {
      debt[f]--;
      pool.killDebtTotal--;
      killed++;
    }
  }
  if (i < 0 && pool.killDebtTotal > 0) {
    // Full pass found no settleable probe (only CHAIN/AIRBORNE left): drop the rest of the debt.
    debt.fill(0);
    pool.killDebtTotal = 0;
  }
  return killed;
}

// R44/R62: live swarm probes of `faction` above its legacy physical count (0 when the pool trails it).
export function getSwarm64kExtraCount(pool, faction, legacyCount) {
  const n = pool.factionCounts[faction & 15] - legacyCount;
  return n > 0 ? n : 0;
}

export function getFactionSlotQuota(pool) {
  const hives = pool.activeHives > 0 ? pool.activeHives : 1;
  return (pool.maxProbes / hives) | 0;
}

export function isMarineCapableProbe(cat, tier, speciesId = '') {
  // R89 Hydro-Gliders: MK-III+ Explorers/Collectors, or MK-II+ for Mycelia/Crematogaster
  if (cat !== 0 && cat !== 1) return false;
  const t = tier | 0;
  if (t >= 3) return true;
  if (t >= 2 && (speciesId === 'mycelia' || speciesId === 'crematogaster')) return true;
  return false;
}

export function spawnSwarm64kProbe(pool, px, py, faction, role = 0, tier = 0, goalIdx = 0, marine = false, repMorph = 0) {
  const freeSlots = pool.maxProbes - pool.activeCount;
  if (freeSlots <= 0) return pool.nullSentinel;
  const fac = faction & 15;
  const quota = getFactionSlotQuota(pool);
  // P2: Prevent MK-I pool starvation by reserving floor(maxProbes / activeHives) per hive
  if (pool.activeHives > 1 && pool.factionCounts[fac] >= quota) {
    const neededOther = (pool.activeHives - 1) * quota;
    const usedOther = pool.activeCount - pool.factionCounts[fac];
    const reserveOther = neededOther > usedOther ? (neededOther - usedOther) : 0;
    if (freeSlots <= reserveOther) return pool.nullSentinel;
  }
  const idx = pool.activeCount++;
  pool.highWater = pool.activeCount;
  pool.alive[idx] = 1;
  pool.hp[idx] = 10 + tier * 6;
  pool.goalSlot[idx] = goalIdx & 63;
  pool.probeCell[idx] = 0;
  let sx = Number.isFinite(px) ? px : 0;
  let sy = Number.isFinite(py) ? py : 0;
  if (sx >= 1.0 || sx < -1.0) {
    sx = ((((sx + 1.0) % 2.0) + 2.0) % 2.0) - 1.0;
  }
  if (sy > 0.84) sy = 0.84;
  else if (sy < -0.84) sy = -0.84;
  const off = idx << 2;
  pool.vboFloat[off] = sx;
  pool.vboFloat[off + 1] = sy;
  pool.vboFloat[off + 2] = 0;
  pool.vboFloat[off + 3] = 0;
  pool.vboPacked[idx] = packProbeWord(role, tier, fac, 0, 0, 0, repMorph & 15, 0, marine ? 1 : 0, 0, 0, 0, 0);
  pool.factionCounts[fac]++;
  return idx;
}

export function killSwarm64kProbe(pool, idx, onSwap = null) {
  if (!Number.isInteger(idx) || idx < 0 || idx >= pool.activeCount) return false;
  const killedPacked = pool.vboPacked[idx];
  const fac = (killedPacked >>> 6) & 15;
  if (pool.factionCounts[fac] > 0) pool.factionCounts[fac]--;
  const last = --pool.activeCount;
  pool.highWater = pool.activeCount;
  if (onSwap && (killedPacked & 0x08800000)) {
    onSwap(idx, -1);
  }
  if (idx !== last) {
    const dOff = idx << 2;
    const sOff = last << 2;
    const vboF = pool.vboFloat;
    vboF[dOff] = vboF[sOff];
    vboF[dOff + 1] = vboF[sOff + 1];
    vboF[dOff + 2] = vboF[sOff + 2];
    vboF[dOff + 3] = vboF[sOff + 3];
    const movedPacked = pool.vboPacked[last];
    pool.vboPacked[idx] = movedPacked;
    pool.hp[idx] = pool.hp[last];
    pool.goalSlot[idx] = pool.goalSlot[last];
    pool.probeCell[idx] = pool.probeCell[last];
    if (onSwap && (movedPacked & 0x08800000)) {
      onSwap(last, idx);
    }
  }
  pool.alive[last] = 0;
  return true;
}

// 4A: per-doctrine (d = risk * 3 + priority) steering of faction-0 swarm probes by their cell's docCell.
// goal[d] = flow slot of the priority's goal (0 = Core); speed[d] / loss[d] = risk multipliers.
export function createSwarmDocSteer() {
  const cfg = GAME.m25Config;
  const risks = GAME.doctrine.risks;
  const ds = {
    docCell: null, // presence.docCell (faction 0 = first M25_FLOW_CELLS entries); null = steering off
    goal: new Uint8Array(9),
    speed: new Float32Array(9),
    loss: new Float32Array(9),
    refreshTick: -1
  };
  for (let d = 0; d < 9; d++) {
    const r = (d / 3) | 0;
    ds.speed[d] = cfg.swarmRiskSpeedMult[r];
    ds.loss[d] = risks[r].aberrMod; // same risk -> loss scaling as regular probes (aberration chance)
  }
  return ds;
}

// 4A: point priority p (0 Archive, 1 Autonomy, 2 Field) at flow slot `slot` (0 = Core goal).
export function setSwarmDocGoal(ds, prio, slot) {
  const g = slot > 0 ? slot & 63 : 0;
  for (let r = 0; r < 3; r++) ds.goal[r * 3 + prio] = g;
}

function docDist2(ax, ay, bx, by) {
  let dx = ax - bx;
  if (dx > 1.0) dx -= 2.0;
  else if (dx < -1.0) dx += 2.0;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

const _docVeinXY = new Float32Array((M25_FLOW_MAX_SEEDS + 1) * 2);
const _docVeinD2 = new Float32Array(M25_FLOW_MAX_SEEDS + 1);

// 4A: re-aim the Field and Autonomy goals (Archive stays on the Core goal, slot 0). Bounded: O(bivouacs +
// rivals + nodes * seeds) once per refresh, never per probe. Field = the player relay nearest the front
// (the nearest hostile rival Core); with no relay, the front itself; with no hostile rival, the relay farthest
// from the Core. Autonomy = the nearest revealed veins to the Core (multi-source: each cell flows to its nearest).
export function refreshSwarmDocGoals(engine, ds) {
  const cfg = GAME.m25Config;
  const bv = engine.bivouacs;
  if (!bv || bv.length === 0) return;
  const cx = bv[0].x;
  const cy = bv[0].y;
  setSwarmDocGoal(ds, 0, 0);

  let front = null;
  let frontD = Infinity;
  const rivals = engine.rivals || [];
  for (let r = 0; r < rivals.length; r++) {
    const rv = rivals[r];
    if (!rv || !rv.alive || (typeof engine.isRivalHostile === 'function' && !engine.isRivalHostile(rv))) continue;
    const d = docDist2(rv.x, rv.y, cx, cy);
    if (d < frontD) { frontD = d; front = rv; }
  }
  let fx = cx;
  let fy = cy;
  let best = -1;
  let bestD = front ? Infinity : -1;
  for (let b = 1; b < bv.length; b++) {
    const d = front ? docDist2(bv[b].x, bv[b].y, front.x, front.y) : docDist2(bv[b].x, bv[b].y, cx, cy);
    if (front ? d < bestD : d > bestD) { bestD = d; best = b; }
  }
  if (best > 0) { fx = bv[best].x; fy = bv[best].y; }
  else if (front) { fx = front.x; fy = front.y; }
  setSwarmDocGoal(ds, 2, (fx === cx && fy === cy) ? 0 : requestM25FlowGoal(engine, 'doc:field', fx, fy, false, -1));

  const maxSeeds = Math.min(M25_FLOW_MAX_SEEDS + 1, cfg.swarmDocVeinSeeds | 0);
  const minAmt = cfg.swarmDocVeinMinAmount;
  const nodes = engine.nodes || [];
  let n = 0;
  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    // Fog test through the engine (nodes carry no revealed flag); once per refresh, never per probe.
    if (!nd || nd.amount <= minAmt || !engine.isRevealed(nd.x, nd.y)) continue;
    const d = docDist2(nd.x, nd.y, cx, cy);
    let k = n < maxSeeds ? n++ : n;
    if (k === maxSeeds) {
      if (d >= _docVeinD2[maxSeeds - 1]) continue;
      k = maxSeeds - 1;
    }
    while (k > 0 && _docVeinD2[k - 1] > d) {
      _docVeinD2[k] = _docVeinD2[k - 1];
      _docVeinXY[k * 2] = _docVeinXY[(k - 1) * 2];
      _docVeinXY[k * 2 + 1] = _docVeinXY[(k - 1) * 2 + 1];
      k--;
    }
    _docVeinD2[k] = d;
    _docVeinXY[k * 2] = nd.x;
    _docVeinXY[k * 2 + 1] = nd.y;
  }
  setSwarmDocGoal(ds, 1, n > 0 ? requestM25FlowGoalMulti(engine, 'doc:veins', _docVeinXY, n) : 0);

  // R89: Marine flow goal toward nearest active Abyssal Thermal Vent for Hydro-Glider probes
  const vents = engine.m25?.world?.abyssalVents;
  let mvIdx = 0;
  if (Array.isArray(vents) && vents.length > 0) {
    let bestV = null, bestVD = Infinity;
    for (let i = 0; i < vents.length; i++) {
      const vt = vents[i];
      if (!vt || (vt.amount !== undefined && vt.amount <= 0.1)) continue;
      const d = docDist2(vt.x, vt.y, cx, cy);
      if (d < bestVD) { bestVD = d; bestV = vt; }
    }
    if (bestV) mvIdx = requestM25FlowGoal(engine, 'marine:vent', bestV.x, bestV.y, true, -1);
  }
  ds.marineGoal = mvIdx > 0 ? mvIdx : 0;
}

// Pillar 1 + 2 + 3: Dense Contiguous K-Block Integration (D72-K), L1d Faction-Major Lanchester Combat, Backward Swap-Remove Casualties
export function stepSwarm64k(pool, flowSlots, dt, onSwap = null, docSteer = null) {
  const t0 = performance.now();
  const tick = (pool.tick + 1) | 0;
  pool.tick = tick;
  if (pool.killDebtTotal > 0) settleSwarm64kDebt(pool, onSwap);
  const active = pool.activeCount;
  if (active === 0) {
    if (pool.dirtyCellCount > 0) {
      const cellTot0 = pool.cellTotalCounts;
      const cellFac0 = pool.cellFactionCounts;
      const dirtyCells0 = pool.dirtyCells;
      const dirtyCnt0 = pool.dirtyCellCount;
      const dirtyMask0 = pool.dirtyFacMask | 0;
      for (let d = 0; d < dirtyCnt0; d++) {
        cellTot0[dirtyCells0[d]] = 0;
      }
      if (dirtyMask0 !== 0) {
        for (let f = 0; f < SWARM64K_MAX_FACTIONS; f++) {
          if ((dirtyMask0 & (1 << f)) === 0) continue;
          const fBase = (f << 11) + (f << 10);
          for (let d = 0; d < dirtyCnt0; d++) {
            cellFac0[fBase + dirtyCells0[d]] = 0;
          }
        }
      }
    }
    if (pool.pendingCasualties > 0 || pool.dirtyCellCount > 0) {
      pool.cellCasualtyQuota.fill(0);
    }
    pool.dirtyCellCount = 0;
    pool.dirtyFacMask = 0;
    pool.contestedCount = 0;
    pool.pendingCasualties = 0;
    pool.kBlocks = 1;
    pool.blockSize = 0;
    pool.dirtySliceStart = 0;
    pool.dirtySliceCount = 0;
    return 0;
  }

  const vboF = pool.vboFloat;
  const vboP = pool.vboPacked;
  const goalSlot = pool.goalSlot;
  const probeCell = pool.probeCell;
  const cellFac = pool.cellFactionCounts;
  const cellTot = pool.cellTotalCounts;
  const cellGradX = pool.cellGradX;
  const cellGradY = pool.cellGradY;
  const cellCas = pool.cellCasualtyQuota;
  const dirtyCells = pool.dirtyCells;

  // D72-K: Adaptive Contiguous K-Block Multi-Rate Integration (<= 32,768 probes/tick, K in {1,2,4,8,16})
  // Step down K=8->4 at 81,920 and K=4->2 at 40,960 (K=4 > 40,960, K=8 > 81,920, K=16 > 262,144) so slices stay <= 20,480 probes and K>2 staggers doGrad off slice 0.
  let K = 1;
  if (active > 262144) K = 16;
  else if (active > 81920) K = 8;
  else if (active > 40960) K = 4;
  else if (active > 32768 || pool.halfRateParity) K = 2;

  const blockSize = Math.ceil(active / K);
  const sliceIdx = tick & (K - 1);
  const sliceStart = sliceIdx * blockSize;
  const sliceEnd = sliceStart < active ? (sliceStart + blockSize < active ? sliceStart + blockSize : active) : sliceStart;
  const effDt = dt * K;

  pool.kBlocks = K;
  pool.blockSize = blockSize;
  pool.dirtySliceStart = sliceStart;
  pool.dirtySliceCount = sliceEnd > sliceStart ? (sliceEnd - sliceStart) : 0;
  for (let s = 0; s < K; s++) pool.sliceAge[s] += dt;
  pool.sliceAge[sliceIdx] = 0;

  const speedBase = 0.042;
  const flowScale = (0.78 / 127) * speedBase;
  const repulseScale = 0.00045 * speedBase;
  const drag = 0.86;

  // Hoist primary flow-field TypedArray; stagger cellGradX/Y onto sliceIdx===1 when K>2 so it never stacks with dirtyCells clear (sliceIdx===0) or Pillar 2 combat (sliceIdx===K-1)
  const dirs0 = (flowSlots && flowSlots[0] && flowSlots[0].ready) ? flowSlots[0].dirs : null;
  const activeF = pool.activeHives > 1 ? Math.min(SWARM64K_MAX_FACTIONS, pool.activeHives) : 1;
  let dirtyCount = pool.dirtyCellCount;
  let dirtyFacMask = pool.dirtyFacMask | 0;
  const doGrad = K > 2 ? (sliceIdx === 1) : (K === 2 ? (sliceIdx === 0 && (tick & 2) === 0) : (sliceIdx === 0));
  if (doGrad) {
    const gradRepulse = K > 2 ? repulseScale * K : repulseScale;
    if (dirs0) {
      for (let gy = 0; gy < 48; gy++) {
        const row = gy << 6;
        const rowN = (gy > 0 ? gy - 1 : 0) << 6;
        const rowS = (gy < 47 ? gy + 1 : 47) << 6;
        for (let gx = 0; gx < 64; gx++) {
          const c = row + gx;
          const dOff = c << 1;
          cellGradX[c] = (cellTot[row + ((gx - 1) & 63)] - cellTot[row + ((gx + 1) & 63)]) * gradRepulse + dirs0[dOff] * flowScale;
          cellGradY[c] = (cellTot[rowN + gx] - cellTot[rowS + gx]) * gradRepulse + dirs0[dOff + 1] * flowScale;
        }
      }
    } else {
      for (let gy = 0; gy < 48; gy++) {
        const row = gy << 6;
        const rowN = (gy > 0 ? gy - 1 : 0) << 6;
        const rowS = (gy < 47 ? gy + 1 : 47) << 6;
        for (let gx = 0; gx < 64; gx++) {
          const c = row + gx;
          cellGradX[c] = (cellTot[row + ((gx - 1) & 63)] - cellTot[row + ((gx + 1) & 63)]) * gradRepulse;
          cellGradY[c] = (cellTot[rowN + gx] - cellTot[rowS + gx]) * gradRepulse;
        }
      }
    }
  }
  if (sliceIdx === 0) {
    // Clear ONLY previously touched dirtyCells, faction-outer for set bits in dirtyFacMask (L1d sequential per 12 KB plane)
    if (dirtyCount > 0) {
      for (let d = 0; d < dirtyCount; d++) {
        cellTot[dirtyCells[d]] = 0;
      }
      if (dirtyFacMask !== 0) {
        for (let f = 0; f < SWARM64K_MAX_FACTIONS; f++) {
          if ((dirtyFacMask & (1 << f)) === 0) continue;
          const fBase = (f << 11) + (f << 10);
          for (let d = 0; d < dirtyCount; d++) {
            cellFac[fBase + dirtyCells[d]] = 0;
          }
        }
        dirtyFacMask = 0;
      }
      dirtyCount = 0;
    } else {
      dirtyFacMask = 0;
    }
  }

  const yScale = 48.0 / 1.70;
  // 4A: faction-0 probes with no explicit goal take their cell's doctrine goal and risk speed
  const docCell = (docSteer && docSteer.docCell) ? docSteer.docCell : null;
  const docGoal = docCell !== null ? docSteer.goal : null;
  const docSpeed = docCell !== null ? docSteer.speed : null;

  let hasMultiGoal = false;
  if (flowSlots) {
    const fLen = flowSlots.length;
    for (let g = 1; g < fLen; g++) {
      if (flowSlots[g] && flowSlots[g].ready) { hasMultiGoal = true; break; }
    }
  }

  // Pillar 1: Tight contiguous branchless integration + cell binning (0 dead-slot branches, 0 sqrt, 0 GC)
  for (let i = sliceStart; i < sliceEnd; i++) {
    const w = vboP[i] | 0;
    if (w & 0x08800000) continue; // skip locked CHAIN & AIRBORNE probes

    const off = i << 2;
    let px = vboF[off];
    let py = vboF[off + 1];
    let vx = vboF[off + 2];
    let vy = vboF[off + 3];

    let gx = ((px + 1.0) * 32.0) | 0;
    if (gx < 0) gx = 0;
    else if (gx > 63) gx = 63;
    let gy = ((py + 0.85) * yScale) | 0;
    if (gy < 0) gy = 0;
    else if (gy > 47) gy = 47;
    const cell = (gy << 6) + gx;
    probeCell[i] = cell;

    let ax = cellGradX[cell];
    let ay = cellGradY[cell];
    let gId = goalSlot[i];
    let spd = 1.0;
    if (docCell !== null && gId === 0 && (w & 0x3C0) === 0) {
      if ((w & 0x01000000) !== 0 && docSteer.marineGoal > 0) {
        gId = docSteer.marineGoal;
      } else {
        const dc = docCell[cell];
        gId = docGoal[dc];
        spd = docSpeed[dc];
      }
    }
    if (hasMultiGoal) {
      if (gId !== 0) {
        const gs = flowSlots[gId];
        if (gs && gs.ready) {
          const dOff = cell << 1;
          ax += (gs.dirs[dOff] - (dirs0 ? dirs0[dOff] : 0)) * flowScale;
          ay += (gs.dirs[dOff + 1] - (dirs0 ? dirs0[dOff + 1] : 0)) * flowScale;
        }
      }
    }

    vx = vx * drag + ax;
    vy = vy * drag + ay;
    px += vx * effDt * spd;
    py += vy * effDt * spd;
    if (px > 1.0) px -= 2.0;
    else if (px < -1.0) px += 2.0;
    if (py > 0.84) { py = 0.84; vy = -vy * 0.5; }
    else if (py < -0.84) { py = -0.84; vy = -vy * 0.5; }

    vboF[off] = px;
    vboF[off + 1] = py;
    vboF[off + 2] = vx;
    vboF[off + 3] = vy;

    // Zero-branch 16-sector heading via 1 KB L1-normalized LUT (matches PROBE_VS atan(-vx, vy)) + repMorph advance
    let wNext = w;
    const m = Math.abs(vx) + Math.abs(vy);
    if (m > 1e-5) {
      const inv = 15.0 / m;
      const h16 = _SWARM_H16_LUT[((((vy * inv) | 0) + 16) << 5) | (((vx * inv) | 0) + 16)];
      wNext = (wNext & 0x0FFFFFFF) | (h16 << 28);
    }
    if ((wNext & 0x00780000) !== 0) {
      const nextRm = ((wNext >>> 19) & 15) + K;
      wNext = (wNext & 0xFF87FFFF) | ((nextRm >= 16 ? 0 : nextRm) << 19);
    }
    vboP[i] = wNext;

    const fac = (w >>> 6) & 15;
    const prevTot = cellTot[cell];
    if (prevTot === 0) dirtyCells[dirtyCount++] = cell;
    cellTot[cell] = prevTot + 1;
    cellFac[(fac << 11) + (fac << 10) + cell]++;
    dirtyFacMask |= (1 << fac);
  }
  pool.dirtyCellCount = dirtyCount;
  pool.dirtyFacMask = dirtyFacMask;
  const t1 = performance.now();
  pool.lastIntegrateMs = t1 - t0;

  // Pillar 2: O(dirtyCells) Faction-Major Cell-Level Lanchester Combat (runs on sliceIdx === K - 1 when all K slices are binned)
  let contestedCnt = pool.contestedCount;
  let pendingCas = pool.pendingCasualties;
  const contested = pool.contestedCells;
  if (activeF > 1 && sliceIdx === K - 1) {
    const docLoss = docCell !== null ? docSteer.loss : null;
    const lanRate = GAME.m25Config?.swarmLanchesterRate ?? 0.04;
    contestedCnt = 0;
    for (let d = 0; d < dirtyCount; d++) {
      const c = dirtyCells[d];
      if (cellTot[c] < 2) continue;
      let present = 0;
      let totalPow = 0;
      for (let f = 0; f < activeF; f++) {
        const cnt = cellFac[(f << 11) + (f << 10) + c];
        if (cnt > 0) {
          present++;
          totalPow += cnt;
        }
      }
      if (present < 2) continue;
      contested[contestedCnt++] = c;
      for (let f = 0; f < activeF; f++) {
        const fOff = (f << 11) + (f << 10) + c;
        const mine = cellFac[fOff];
        if (mine <= 0) continue;
        const foe = totalPow - mine;
        const lossMul = (f === 0 && docLoss !== null) ? docLoss[docCell[c]] : 1.0;
        const outnum = (foe > (mine << 1) && lossMul >= 0.75) ? 1 : 0;
        const loss = (foe * lanRate * effDt * lossMul + outnum) | 0;
        if (loss > 0) {
          const capped = loss < mine ? loss : mine;
          const prevQ = cellCas[fOff];
          const next = prevQ + capped;
          const clamped = next < 65535 ? next : 65535;
          cellCas[fOff] = clamped;
          pendingCas += (clamped - prevQ);
        }
      }
    }
    pool.contestedCount = contestedCnt;
  } else if (activeF <= 1) {
    pool.contestedCount = 0;
  }
  const t2 = performance.now();
  pool.lastCombatMs = t2 - t1;

  // Pillar 3: Backward Casualty Application over active slice (swap-remove safe, hoisted TypedArrays, early-exit)
  let killedThisTick = 0;
  if (pendingCas > 0) {
    const hpArr = pool.hp;
    const aliveArr = pool.alive;
    const facCounts = pool.factionCounts;
    let curActive = pool.activeCount;
    const endIdx = sliceEnd < curActive ? sliceEnd : curActive;
    // 4-way staggered stride within active slice keeps casualty scan <= 8,192 probes/tick
    const subOff = tick & 3;
    let i = endIdx - 1 - subOff;
    for (; i >= sliceStart && pendingCas > 0; i -= 4) {
      if (i >= curActive) continue;
      const w = vboP[i];
      if (w & 0x08800000) continue; // CHAIN & AIRBORNE handled in m25_chains.js
      const fac = (w >>> 6) & 15;
      const cOff = (fac << 11) + (fac << 10) + probeCell[i];
      const remCas = cellCas[cOff];
      if (remCas > 0) {
        cellCas[cOff] = remCas - 1;
        pendingCas--;
        if (facCounts[fac] > 0) facCounts[fac]--;
        const last = --curActive;
        if (i !== last) {
          const dOff = i << 2;
          const sOff = last << 2;
          vboF[dOff] = vboF[sOff];
          vboF[dOff + 1] = vboF[sOff + 1];
          vboF[dOff + 2] = vboF[sOff + 2];
          vboF[dOff + 3] = vboF[sOff + 3];
          const movedPacked = vboP[last];
          vboP[i] = movedPacked;
          hpArr[i] = hpArr[last];
          goalSlot[i] = goalSlot[last];
          probeCell[i] = probeCell[last];
          if (onSwap && (movedPacked & 0x08800000)) {
            onSwap(last, i);
          }
        }
        aliveArr[last] = 0;
        killedThisTick++;
      }
    }
    pool.activeCount = curActive;
    pool.highWater = curActive;
  }
  pool.pendingCasualties = pendingCas > 0 ? pendingCas : 0;
  pool.totalCasualties += killedThisTick;
  // Clamp dirtySliceCount after casualties so renderer gl.bufferSubData never reads past activeCount
  if (pool.dirtySliceStart >= pool.activeCount) {
    pool.dirtySliceCount = 0;
  } else {
    const maxLen = pool.activeCount - pool.dirtySliceStart;
    if (pool.dirtySliceCount > maxLen) pool.dirtySliceCount = maxLen;
  }
  const t3 = performance.now();
  pool.lastDecisionMs = t3 - t2;

  return t3 - t0;
}

// Pillar 5 (B5/P2): Tick-stamped message snapshot & file:// Blob-URL classic Worker helper
export function createSwarmMessageFrame(pool, tick) {
  return {
    type: 'SWARM64K_FRAME',
    tick: tick | 0,
    activeCount: pool.activeCount,
    highWater: pool.highWater,
    renderStride: pool.renderStride,
    contestedCount: pool.contestedCount
  };
}

export function createBlobWorkerUrl(workerSource) {
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }
  const blob = new Blob([workerSource], { type: 'application/javascript' });
  return URL.createObjectURL(blob);
}

// R68: Rotating Day/Night Terminator Sim Half (1 full rotation per 4 windows = ~360 s)
export function computeSunVector(totalTimeSec, reducedMotion = false, tidallyLocked = false, out = null) {
  const angle = (reducedMotion || tidallyLocked)
    ? 0.45
    : ((totalTimeSec / 360.0) * Math.PI * 2.0);
  const tilt = 0.28; // ~16 deg planetary axial tilt
  const cT = Math.cos(tilt);
  const x = cT * Math.cos(angle);
  const y = Math.sin(tilt);
  const z = cT * Math.sin(angle);
  if (out) {
    out.x = x;
    out.y = y;
    out.z = z;
    out.angle = angle;
    return out;
  }
  return { x, y, z, angle };
}

export function isPointNightside(wx, wy, sunVec) {
  const lon = wx * Math.PI;
  const lat = wy * ((Math.PI * 0.44) / 0.85);
  const cLat = Math.cos(lat);
  const dot = (cLat * Math.sin(lon)) * sunVec.x + Math.sin(lat) * sunVec.y + (cLat * Math.cos(lon)) * sunVec.z;
  return dot < 0.0;
}

// R68/E64: Apply -25% nightside Solar trim while clamping Core baseline strictly >= 1.0 E/s
export function applyNightsideSolarTrim(baseEnergyIn, isNight, nightImmune = false) {
  if (!isNight || nightImmune) return baseEnergyIn;
  const trimmed = baseEnergyIn * 0.75;
  return trimmed < 1.0 ? 1.0 : trimmed;
}
