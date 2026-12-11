// Phase A.5 (M2.5) Wave A5.0b: True 65,535-Probe (64k) Real-Swarm Sim Core (R62/P1/P2/D72)
// & Rotating Day/Night Terminator Sim Half (R68/E64).
// Zero circular imports; zero per-tick GC allocations.

import { M25_FLOW_W, M25_FLOW_H, M25_FLOW_CELLS, M25_NULL_PROBE } from './m25.js';

export const SWARM64K_MAX = 65535; // Uint16 live indices 0..65534; 0xFFFF = null sentinel (P1/B2)
export const SWARM64K_MAX_FACTIONS = 16;

// Frozen 32-bit packedRoleTierFactionState bit layout (0 spare; lineage via uLineageOfFaction[16]; P1/B1)
// Bits  0-2 : role (0..5, 6=Avatar, 7=cluster glyph)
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

export function createSwarm64kPool() {
  const N = SWARM64K_MAX;
  // Zero-pack GPU-ready VBO: 16 B float + 4 B packed = 20 B/probe = 1,310,700 B (~1.25 MiB)
  const vboFloat = new Float32Array(N * 4); // [px, py, vx, vy] (or [px, py, alt, phase] if airborne/CHAIN)
  const vboPacked = new Uint32Array(N);
  const alive = new Uint8Array(N);
  const hp = new Float32Array(N);
  const goalSlot = new Uint8Array(N);
  const probeCell = new Uint16Array(N);
  const freeStack = new Uint16Array(N);
  for (let i = 0; i < N; i++) freeStack[i] = N - 1 - i;

  return {
    maxProbes: N,
    activeCount: 0,
    highWater: 0,
    freeTop: N,
    freeStack,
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
    // Per-cell faction counts (Int32Array(3072*16) never overflows even if all 65,535 pile in 1 cell; P1)
    cellFactionCounts: new Int32Array(M25_FLOW_CELLS * SWARM64K_MAX_FACTIONS),
    cellTotalCounts: new Int32Array(M25_FLOW_CELLS),
    cellGradX: new Float32Array(M25_FLOW_CELLS),
    cellGradY: new Float32Array(M25_FLOW_CELLS),
    cellCasualtyQuota: new Uint16Array(M25_FLOW_CELLS * SWARM64K_MAX_FACTIONS),
    contestedCells: new Uint16Array(M25_FLOW_CELLS),
    contestedCount: 0,
    // Pre-authorized D72 half-rate index-parity integration toggle (default false; auto-engages only if needed)
    halfRateParity: false,
    tick: 0,
    // Render-only E59 governor stride (never mutates sim state; P2)
    renderStride: 1,
    // Subsystem perf timings (ms)
    lastIntegrateMs: 0,
    lastCombatMs: 0,
    lastDecisionMs: 0,
    totalCasualties: 0
  };
}

export function getFactionSlotQuota(pool) {
  const hives = pool.activeHives > 0 ? pool.activeHives : 1;
  return (pool.maxProbes / hives) | 0;
}

export function spawnSwarm64kProbe(pool, px, py, faction, role = 0, tier = 0, goalIdx = 0) {
  if (pool.freeTop <= 0) return M25_NULL_PROBE;
  const fac = faction & 15;
  const quota = getFactionSlotQuota(pool);
  // P2: Prevent MK-I pool starvation by reserving floor(65,535 / activeHives) per hive
  if (pool.activeHives > 1 && pool.factionCounts[fac] >= quota) {
    // Allow borrowing spare global slots only when remaining free slots exceed other hives' guaranteed reserve
    const neededOther = (pool.activeHives - 1) * quota;
    const usedOther = pool.activeCount - pool.factionCounts[fac];
    const reserveOther = neededOther > usedOther ? (neededOther - usedOther) : 0;
    if (pool.freeTop <= reserveOther) return M25_NULL_PROBE;
  }
  const idx = pool.freeStack[--pool.freeTop];
  pool.alive[idx] = 1;
  pool.hp[idx] = 10 + tier * 6;
  pool.goalSlot[idx] = goalIdx & 63;
  const off = idx << 2;
  pool.vboFloat[off] = px;
  pool.vboFloat[off + 1] = py;
  pool.vboFloat[off + 2] = 0;
  pool.vboFloat[off + 3] = 0;
  pool.vboPacked[idx] = packProbeWord(role, tier, fac, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  pool.factionCounts[fac]++;
  pool.activeCount++;
  if (idx + 1 > pool.highWater) pool.highWater = idx + 1;
  return idx;
}

export function killSwarm64kProbe(pool, idx) {
  if (idx >= pool.maxProbes || !pool.alive[idx]) return false;
  pool.alive[idx] = 0;
  const fac = (pool.vboPacked[idx] >>> 6) & 15;
  if (pool.factionCounts[fac] > 0) pool.factionCounts[fac]--;
  pool.activeCount--;
  pool.freeStack[pool.freeTop++] = idx;
  return true;
}

// Pillar 1 + 2 + 3: Branchless O(1) Flow-Field + Density-Gradient Integration, O(cells) Lanchester Combat, 8-Slice Decisions
export function stepSwarm64k(pool, flowSlots, dt) {
  const t0 = performance.now();
  const tick = (pool.tick + 1) | 0;
  pool.tick = tick;
  const hw = pool.highWater;
  if (hw === 0 || pool.activeCount === 0) return 0;

  const vboF = pool.vboFloat;
  const vboP = pool.vboPacked;
  const alive = pool.alive;
  const goalSlot = pool.goalSlot;
  const probeCell = pool.probeCell;
  const cellFac = pool.cellFactionCounts;
  const cellTot = pool.cellTotalCounts;
  const cellGradX = pool.cellGradX;
  const cellGradY = pool.cellGradY;
  const cellCas = pool.cellCasualtyQuota;

  const useParity = pool.halfRateParity;
  const stepStride = useParity ? 2 : 1;
  const startIdx = useParity ? (tick & 1) : 0;
  const effDt = useParity ? (dt * 2.0) : dt;

  const speedBase = 0.042;
  const flowScale = (0.78 / 127) * speedBase;
  const repulseScale = 0.00045 * speedBase;
  const drag = 0.86;

  // Hoist primary flow-field TypedArray & bake flow+gradient ONCE over 3,072 cells (~0.015 ms)
  const dirs0 = (flowSlots && flowSlots[0] && flowSlots[0].ready) ? flowSlots[0].dirs : null;
  const activeF = pool.activeHives > 1 ? Math.min(SWARM64K_MAX_FACTIONS, pool.activeHives) : 1;
  if (!useParity || startIdx === 0) {
    for (let gy = 0; gy < 48; gy++) {
      const row = gy << 6;
      const rowN = (gy > 0 ? gy - 1 : 0) << 6;
      const rowS = (gy < 47 ? gy + 1 : 47) << 6;
      for (let gx = 0; gx < 64; gx++) {
        const c = row + gx;
        let ax = (cellTot[row + ((gx - 1) & 63)] - cellTot[row + ((gx + 1) & 63)]) * repulseScale;
        let ay = (cellTot[rowN + gx] - cellTot[rowS + gx]) * repulseScale;
        if (dirs0) {
          const dOff = c << 1;
          ax += dirs0[dOff] * flowScale;
          ay += dirs0[dOff + 1] * flowScale;
        }
        cellGradX[c] = ax;
        cellGradY[c] = ay;
      }
    }
    // Zero only occupied cell faction counts instead of 196 KB full memset
    for (let c = 0; c < M25_FLOW_CELLS; c++) {
      if (cellTot[c] > 0) {
        cellTot[c] = 0;
        const base = c << 4;
        for (let f = 0; f < activeF; f++) cellFac[base + f] = 0;
      }
    }
  }

  const yScale = 48.0 / 1.70;

  // Pillar 1: Tight branchless TypedArray integration + cell binning (0 sqrt, 0 Math calls, 0 neighbor scans)
  for (let i = startIdx; i < hw; i += stepStride) {
    if (!alive[i]) continue;
    const w = vboP[i];
    if (w & 0x08000000) continue; // skip locked CHAIN probes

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
    const gId = goalSlot[i];
    if (gId !== 0 && flowSlots) {
      const gs = flowSlots[gId];
      if (gs && gs.ready) {
        const dOff = cell << 1;
        ax += (gs.dirs[dOff] - (dirs0 ? dirs0[dOff] : 0)) * flowScale;
        ay += (gs.dirs[dOff + 1] - (dirs0 ? dirs0[dOff + 1] : 0)) * flowScale;
      }
    }

    vx = vx * drag + ax;
    vy = vy * drag + ay;
    px += vx * effDt;
    py += vy * effDt;
    if (px > 1.0) px -= 2.0;
    else if (px < -1.0) px += 2.0;
    if (py > 0.84) { py = 0.84; vy = -vy * 0.5; }
    else if (py < -0.84) { py = -0.84; vy = -vy * 0.5; }

    vboF[off] = px;
    vboF[off + 1] = py;
    vboF[off + 2] = vx;
    vboF[off + 3] = vy;

    const fac = (w >>> 6) & 15;
    cellTot[cell]++;
    cellFac[(cell << 4) + fac]++;
  }
  const t1 = performance.now();
  pool.lastIntegrateMs = t1 - t0;

  // Pillar 2: O(cells) Cell-Level Lanchester Combat (<= 3,072 cells, independent of probe count)
  let contestedCnt = 0;
  const contested = pool.contestedCells;
  if (activeF > 1) {
    for (let c = 0; c < M25_FLOW_CELLS; c++) {
      if (cellTot[c] < 2) continue;
      const base = c << 4;
      let present = 0;
      let totalPow = 0;
      for (let f = 0; f < activeF; f++) {
        const cnt = cellFac[base + f];
        if (cnt > 0) {
          present++;
          totalPow += cnt;
        }
      }
      if (present < 2) continue;
      contested[contestedCnt++] = c;
      for (let f = 0; f < activeF; f++) {
        const mine = cellFac[base + f];
        if (mine <= 0) continue;
        const foe = totalPow - mine;
        const loss = (foe * 0.08 * dt + (foe > (mine << 1) ? 1 : 0)) | 0;
        if (loss > 0) {
          const capped = loss < mine ? loss : mine;
          const next = cellCas[base + f] + capped;
          cellCas[base + f] = next < 65535 ? next : 65535;
        }
      }
    }
  }
  pool.contestedCount = contestedCnt;
  const t2 = performance.now();
  pool.lastCombatMs = t2 - t1;

  // Pillar 3: 8-Slice Staggered Decision & Casualty Application Tick (tick & 7 -> ~8,192 probes/tick)
  const slice = tick & 7;
  let killedThisTick = 0;
  const facCounts = pool.factionCounts;
  const freeStack = pool.freeStack;
  for (let i = slice; i < hw; i += 8) {
    if (!alive[i]) continue;
    const fac = (vboP[i] >>> 6) & 15;
    const cOff = (probeCell[i] << 4) + fac;
    if (cellCas[cOff] > 0) {
      cellCas[cOff]--;
      alive[i] = 0;
      if (facCounts[fac] > 0) facCounts[fac]--;
      pool.activeCount--;
      freeStack[pool.freeTop++] = i;
      killedThisTick++;
    }
  }
  pool.totalCasualties += killedThisTick;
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
export function computeSunVector(totalTimeSec, reducedMotion = false, tidallyLocked = false) {
  const angle = (reducedMotion || tidallyLocked)
    ? 0.45
    : ((totalTimeSec / 360.0) * Math.PI * 2.0);
  const tilt = 0.28; // ~16 deg planetary axial tilt
  const cT = Math.cos(tilt);
  return {
    x: cT * Math.cos(angle),
    y: Math.sin(tilt),
    z: cT * Math.sin(angle),
    angle
  };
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
