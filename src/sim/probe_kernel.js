// Clean-room hyper-optimized probe simulation kernel (Stage M7b)
// Combines proven bit-exact techniques from docs/reviews/2026-12-11-cleanroom-probe-kernel/report.md:
// - Build A: bit-shifted grid/geo indexing, FACTION_BIT_LUT, wrap-around 3x3 neighbor LUT,
//   branchless 8-neighbor OR, reciprocal scaling, algebraic step clamp, 2048-probe chunking
// - Build B: staged integer eligibility guards, sqrt-free exact Float64 weave threshold,
//   cache-skipping chainPrev terrain guard
// - Build C: 48-bit row-occupancy skip bitmask & interleaved per-row [xAspect, 1/xAspect] LUT

const _PK_RAD_TO_LUT = 256 / (2 * Math.PI);
const _PK_MAX_STEP = 0.0039;
const _PK_CHUNK_SIZE = 2048;

// Exact IEEE-754 Float64 threshold where (dist2 < PK_WEAVE_DIST2_THRESH) === (Math.sqrt(dist2) < 0.018).
export const PK_WEAVE_DIST2_THRESH = 0.0003239999999999999;

// Active probe threshold where D72 parity-strided half-rate integration engages in NMBEngine.
export const PK_HIGH_DENSITY_THRESHOLD = 16384;

// Constant 256-entry faction-to-bitmask LUT (read-only, zero mutable state).
export const PK_FACTION_BIT_LUT = new Uint32Array(256);
for (let f = 0; f < 256; f++) {
  PK_FACTION_BIT_LUT[f] = (f === 255 ? 0x40000000 : (1 << (f & 31))) >>> 0;
}

// Read-only geometric 3x3 neighbor LUT cache keyed by (gridW, gridH).
const _pkNeighborLutCache = new Map();

export function pkGetNeighborLuts(gridW, gridH) {
  const canCache = gridW <= 4096 && gridH <= 4096;
  const key = canCache ? (gridW * 65536 + gridH) : -1;
  if (canCache) {
    const cached = _pkNeighborLutCache.get(key);
    if (cached !== undefined) return cached;
  }

  const xm1 = new Int32Array(gridW);
  const xp1 = new Int32Array(gridW);
  for (let gx = 0; gx < gridW; gx++) {
    xm1[gx] = gx > 0 ? gx - 1 : gridW - 1;
    xp1[gx] = gx + 1 < gridW ? gx + 1 : 0;
  }

  const y0Row = new Int32Array(gridH);
  const y1Row = new Int32Array(gridH);
  for (let gy = 0; gy < gridH; gy++) {
    y0Row[gy] = (gy > 0 ? gy - 1 : 0) * gridW;
    y1Row[gy] = (gy + 1 < gridH ? gy + 1 : gridH - 1) * gridW;
  }

  const entry = { xm1, xp1, y0Row, y1Row };
  if (canCache) {
    if (_pkNeighborLutCache.size >= 16) _pkNeighborLutCache.clear();
    _pkNeighborLutCache.set(key, entry);
  }
  return entry;
}

// Read-only interleaved [xAspect, 1.0 / xAspect] row LUT cache keyed by cosLatLut WeakMap.
const _pkAspectCache = new WeakMap();

export function pkGetAspectLut(cosLatLut, simXAspect, geoH) {
  let byAspect = _pkAspectCache.get(cosLatLut);
  if (byAspect !== undefined) {
    const cached = byAspect.get(simXAspect);
    if (cached !== undefined && cached.length >= (geoH << 1)) return cached;
  }
  const lut = new Float64Array(geoH << 1);
  for (let y = 0; y < geoH; y++) {
    const c = cosLatLut[y];
    const xa = simXAspect * (c > 0.25 ? c : 0.25);
    const off = y << 1;
    lut[off] = xa;
    lut[off + 1] = 1.0 / xa;
  }
  if (typeof cosLatLut === 'object' && cosLatLut !== null) {
    if (byAspect === undefined) {
      byAspect = new Map();
      _pkAspectCache.set(cosLatLut, byAspect);
    }
    if (byAspect.size >= 8) byAspect.clear();
    byAspect.set(simXAspect, lut);
  }
  return lut;
}

/**
 * Mark contested occupied cells using precomputed wrap-around neighbor LUTs,
 * branchless 8-neighbor OR, and row-occupancy skip (for empty neighbor rows).
 */
export function pkMarkContestedFast(gridW, gridH, gridMask, gridContested, occCells, occCount, occRowLo = -1, occRowHi = -1) {
  if (occCount <= 0) return;
  const luts = pkGetNeighborLuts(gridW, gridH);
  const xm1Lut = luts.xm1;
  const xp1Lut = luts.xp1;
  const y0Row = luts.y0Row;
  const y1Row = luts.y1Row;
  const useRowSkip = gridH <= 64 && (occRowLo !== -1 || occRowHi !== -1);

  if (gridW === 64) {
    for (let k = 0; k < occCount; k++) {
      const cell = occCells[k];
      const m = gridMask[cell];
      if ((m & (m - 1)) !== 0) {
        gridContested[cell] = 1;
        continue;
      }
      const gy = cell >> 6;
      const gx = cell & 63;
      const xm1 = xm1Lut[gx];
      const xp1 = xp1Lut[gx];
      const r1 = gy << 6;
      let neighMask = gridMask[r1 | xm1] | gridMask[r1 | xp1];

      if (gy > 0) {
        const py = gy - 1;
        const hasAbove = !useRowSkip || (py < 32 ? ((occRowLo & (1 << py)) !== 0) : ((occRowHi & (1 << (py - 32))) !== 0));
        if (hasAbove) {
          const r0 = y0Row[gy];
          neighMask |= gridMask[r0 | xm1] | gridMask[r0 | gx] | gridMask[r0 | xp1];
        }
      }
      if (gy + 1 < gridH) {
        const ny = gy + 1;
        const hasBelow = !useRowSkip || (ny < 32 ? ((occRowLo & (1 << ny)) !== 0) : ((occRowHi & (1 << (ny - 32))) !== 0));
        if (hasBelow) {
          const r2 = y1Row[gy];
          neighMask |= gridMask[r2 | xm1] | gridMask[r2 | gx] | gridMask[r2 | xp1];
        }
      }

      if ((neighMask & ~m) !== 0) {
        gridContested[cell] = 1;
      }
    }
    return;
  }

  for (let k = 0; k < occCount; k++) {
    const cell = occCells[k];
    const m = gridMask[cell];
    if ((m & (m - 1)) !== 0) {
      gridContested[cell] = 1;
      continue;
    }
    const gy = (cell / gridW) | 0;
    const gx = cell - gy * gridW;
    const xm1 = xm1Lut[gx];
    const xp1 = xp1Lut[gx];
    const r0 = y0Row[gy];
    const r1 = cell - gx;
    const r2 = y1Row[gy];

    const neighMask =
      gridMask[r0 + xm1] | gridMask[r0 + gx] | gridMask[r0 + xp1] |
      gridMask[r1 + xm1] |                     gridMask[r1 + xp1] |
      gridMask[r2 + xm1] | gridMask[r2 + gx] | gridMask[r2 + xp1];

    if ((neighMask & ~m) !== 0) {
      gridContested[cell] = 1;
    }
  }
}

function _pkBin64I32(
  hw, gridH, alive, faction, px, py,
  probeGx, probeGy, probeCell, gridHead, gridNext, gridMask, gridContested, occCells, activeIds
) {
  let activeCount = 0;
  let occCount = 0;
  let lastAlive = -1;
  let occRowLo = 0;
  let occRowHi = 0;
  const invH = gridH / 1.70;
  const gridHMax = gridH - 1;
  const fLut = PK_FACTION_BIT_LUT;

  for (let i = 0; i < hw; i++) {
    if (alive[i] === 0) continue;
    lastAlive = i;
    activeIds[activeCount++] = i;

    let gx = ((px[i] + 1.0) * 32.0) | 0;
    gx = gx < 0 ? 0 : (gx > 63 ? 63 : gx);

    let gy = ((py[i] + 0.85) * invH) | 0;
    gy = gy < 0 ? 0 : (gy > gridHMax ? gridHMax : gy);

    const cell = (gy << 6) | gx;
    probeGx[i] = gx;
    probeGy[i] = gy;
    probeCell[i] = cell;

    const prevMask = gridMask[cell];
    if (prevMask === 0) {
      occCells[occCount++] = cell;
      if (gy < 32) occRowLo |= (1 << gy);
      else occRowHi |= (1 << (gy - 32));
    }

    gridNext[i] = gridHead[cell];
    gridHead[cell] = i;
    gridMask[cell] = prevMask | fLut[faction[i]];
  }

  if (occCount > 0) {
    pkMarkContestedFast(64, gridH, gridMask, gridContested, occCells, occCount, occRowLo, occRowHi);
  }

  return { occCount, activeCount, highWaterSlot: lastAlive + 1 };
}

function _pkBinGeneric(
  hw, gridW, gridH, alive, faction, px, py,
  probeGx, probeGy, probeCell, gridHead, gridNext, gridMask, gridContested, occCells, activeIds
) {
  let activeCount = 0;
  let occCount = 0;
  let lastAlive = -1;
  const invW = 0.5 * gridW;
  const invH = gridH / 1.70;
  const gridWMax = gridW - 1;
  const gridHMax = gridH - 1;
  const fLut = PK_FACTION_BIT_LUT;

  for (let i = 0; i < hw; i++) {
    if (alive[i] === 0) continue;
    lastAlive = i;
    activeIds[activeCount++] = i;

    let gx = ((px[i] + 1.0) * invW) | 0;
    gx = gx < 0 ? 0 : (gx > gridWMax ? gridWMax : gx);

    let gy = ((py[i] + 0.85) * invH) | 0;
    gy = gy < 0 ? 0 : (gy > gridHMax ? gridHMax : gy);

    const cell = gy * gridW + gx;
    probeGx[i] = gx;
    probeGy[i] = gy;
    probeCell[i] = cell;

    const prevMask = gridMask[cell];
    if (prevMask === 0) {
      occCells[occCount++] = cell;
    }

    gridNext[i] = gridHead[cell];
    gridHead[cell] = i;
    gridMask[cell] = prevMask | fLut[faction[i]];
  }

  if (Array.isArray(activeIds)) {
    activeIds.length = activeCount;
  }

  if (occCount > 0) {
    pkMarkContestedFast(gridW, gridH, gridMask, gridContested, occCells, occCount);
  }

  return { occCount, activeCount, highWaterSlot: lastAlive + 1 };
}

export function binAndMarkContested(ctx) {
  const gridW = ctx.gridW | 0;
  const gridH = ctx.gridH | 0;
  const gridCells = gridW * gridH;
  const maxProbes = ctx.maxProbes | 0;
  const highWaterSlot = ctx.highWaterSlot | 0;
  let hw = highWaterSlot < maxProbes ? highWaterSlot : maxProbes;
  if (hw < 0) hw = 0;

  const gridHead = ctx.gridHead;
  const gridMask = ctx.gridMask;
  const gridContested = ctx.gridContested;
  const activeIds = ctx.activeIds;

  gridHead.fill(-1, 0, gridCells);
  gridMask.fill(0, 0, gridCells);
  gridContested.fill(0, 0, gridCells);

  if (hw === 0) {
    if (Array.isArray(activeIds)) activeIds.length = 0;
    return { occCount: 0, activeCount: 0, highWaterSlot: 0 };
  }

  if (
    gridW === 64 &&
    gridH <= 64 &&
    activeIds instanceof Int32Array &&
    ctx.probeCell instanceof Int32Array &&
    gridHead instanceof Int32Array &&
    ctx.gridNext instanceof Int32Array &&
    ctx.occCells instanceof Int32Array
  ) {
    return _pkBin64I32(
      hw, gridH, ctx.alive, ctx.faction, ctx.px, ctx.py,
      ctx.probeGx, ctx.probeGy, ctx.probeCell, gridHead, ctx.gridNext,
      gridMask, gridContested, ctx.occCells, activeIds
    );
  }

  return _pkBinGeneric(
    hw, gridW, gridH, ctx.alive, ctx.faction, ctx.px, ctx.py,
    ctx.probeGx, ctx.probeGy, ctx.probeCell, gridHead, ctx.gridNext,
    gridMask, gridContested, ctx.occCells, activeIds
  );
}

function _pkIntegrateChunkGeo256(ctx, aspectLut, start, end, dt, tick, res) {
  const activeIds = ctx.activeIds;
  const geoHMax = (ctx.geoH | 0) - 1;
  const timeWeaveBase = ctx.timeWeaveBase;
  const pBridgeDepth = ctx.pBridgeDepth;
  const maxMinPassH = pBridgeDepth > -0.05 ? pBridgeDepth : -0.05;

  const sinLut = ctx.sinLut;
  const alive = ctx.alive;
  const faction = ctx.faction;
  const isReplete = ctx.isReplete;
  const repChannel = ctx.repChannel;
  const isAerial = ctx.isAerial;
  const chainPrev = ctx.chainPrev;
  const probeCell = ctx.probeCell;
  const goalX = ctx.goalX;
  const goalY = ctx.goalY;
  const goalR = ctx.goalR;
  const goalF = ctx.goalF;
  const boidX = ctx.boidX;
  const boidY = ctx.boidY;
  const baseSpeed = ctx.baseSpeed;
  const stuckTimer = ctx.stuckTimer;
  const gridContested = ctx.gridContested;
  const geoGrid = ctx.geoGrid;
  const geoRidgeFactor = ctx.geoRidgeFactor;
  const geoRidgeNX = ctx.geoRidgeNX;
  const geoRidgeNY = ctx.geoRidgeNY;
  const px = ctx.px;
  const py = ctx.py;
  const vx = ctx.vx;
  const vy = ctx.vy;
  const ang = ctx.ang;
  const stuckCheckAge = ctx.stuckCheckAge;
  const deferredIds = ctx.deferredIds;

  let fastCount = res.fastCount | 0;
  let deferredCount = res.deferredCount | 0;

  for (let ai = start; ai < end; ai++) {
    const i = activeIds[ai];
    if (alive[i] === 0) continue;

    // Staged integer eligibility guards (reject before touching Float32 arrays).
    if (((i + tick) & 7) === 0) {
      deferredIds[deferredCount++] = i;
      continue;
    }

    const f = faction[i];
    if (
      f === 255 ||
      (f === 0 && isReplete[i] !== 0) ||
      (goalF[i] & 1) !== 0 ||
      gridContested[probeCell[i]] === 1
    ) {
      deferredIds[deferredCount++] = i;
      continue;
    }

    const scaNext = stuckCheckAge[i] + dt;
    if (scaNext >= 0.6 || repChannel[i] > 0 || stuckTimer[i] >= 0.8) {
      deferredIds[deferredCount++] = i;
      continue;
    }

    const pxI = px[i];
    const pyI = py[i];
    const dx = goalX[i] - pxI;
    const dy = goalY[i] - pyI;
    const dist2 = dx * dx + dy * dy;
    const r = goalR[i];
    if (dist2 <= r * r) {
      deferredIds[deferredCount++] = i;
      continue;
    }

    let ggy = ((pyI + 0.85) * 112.94) | 0;
    ggy = ggy < 0 ? 0 : (ggy > geoHMax ? geoHMax : ggy);

    const lutOff = ggy << 1;
    const xAspect = aspectLut[lutOff];
    const invXAspect = aspectLut[lutOff + 1];

    const gDx = dx * xAspect;
    const gDistRaw = Math.sqrt(gDx * gDx + dy * dy);
    const invGDist = gDistRaw === 0 ? 1e6 : (1.0 / gDistRaw);
    let dirX = gDx * invGDist;
    let dirY = dy * invGDist;

    const aerial = isAerial[i] === 1;
    if (!aerial) {
      let ggx = ((pxI + 1.0) * 128) | 0;
      ggx = ggx < 0 ? 0 : (ggx > 255 ? 255 : ggx);
      const pGeoIdx = (ggy << 8) | ggx;
      if (geoRidgeFactor[pGeoIdx] > 0.15) {
        const rnx = geoRidgeNX[pGeoIdx];
        const rny = geoRidgeNY[pGeoIdx];
        const s = (dirX * rnx + dirY * rny) >= 0 ? 0.28 : -0.28;
        dirX = dirX * 0.72 + rnx * s;
        dirY = dirY * 0.72 + rny * s;
      }
    }

    const weaveAmp = dist2 < PK_WEAVE_DIST2_THRESH ? 0.04 : 0.10;
    const lutIdx = (((timeWeaveBase + i * 1.73) * _PK_RAD_TO_LUT) | 0) & 255;
    const weave = sinLut[lutIdx] * weaveAmp;

    const wx = dirX - dirY * weave + boidX[i];
    const wy = dirY + dirX * weave + boidY[i];
    const normRaw = Math.sqrt(wx * wx + wy * wy);
    const invNorm = normRaw === 0 ? 1.0 : (1.0 / normRaw);
    dirX = wx * invNorm;
    dirY = wy * invNorm;

    const spd = baseSpeed[i];
    const spdDt = spd * dt;
    const step = spdDt < _PK_MAX_STEP ? spdDt : _PK_MAX_STEP;

    const wDirX = dirX * invXAspect;
    let nextX = pxI + wDirX * step;
    nextX = nextX < -0.95 ? -0.95 : (nextX > 0.95 ? 0.95 : nextX);
    let nextY = pyI + dirY * step;
    nextY = nextY < -0.85 ? -0.85 : (nextY > 0.85 ? 0.85 : nextY);

    if (!aerial) {
      let ngx = ((nextX + 1.0) * 128) | 0;
      ngx = ngx < 0 ? 0 : (ngx > 255 ? 255 : ngx);
      let ngy = ((nextY + 0.85) * 112.94) | 0;
      ngy = ngy < 0 ? 0 : (ngy > geoHMax ? geoHMax : ngy);
      const ngh = geoGrid[(ngy << 8) | ngx];
      if (
        ngh > 0.48 ||
        (ngh < maxMinPassH &&
          ngh < (chainPrev[i] >= 0 ? (f === 0 ? pBridgeDepth : -0.14) : -0.05))
      ) {
        deferredIds[deferredCount++] = i;
        continue;
      }
    }

    const vxi = wDirX * spd;
    vx[i] = vxi;
    vy[i] = dirY * spd;
    px[i] = nextX;
    py[i] = nextY;

    let a = vxi * xAspect * 8.5;
    a = a < -0.12 ? -0.12 : (a > 0.12 ? 0.12 : a);
    ang[i] = a;
    stuckCheckAge[i] = scaNext;
    fastCount++;
  }

  res.fastCount = fastCount;
  res.deferredCount = deferredCount;
}

function _pkIntegrateGeneric(ctx, aspectLut, dt, tick) {
  const activeIds = ctx.activeIds;
  const activeCount = ctx.activeCount | 0;
  const geoW = ctx.geoW | 0;
  const geoWMax = geoW - 1;
  const geoHMax = (ctx.geoH | 0) - 1;
  const timeWeaveBase = ctx.timeWeaveBase;
  const pBridgeDepth = ctx.pBridgeDepth;
  const maxMinPassH = pBridgeDepth > -0.05 ? pBridgeDepth : -0.05;

  const sinLut = ctx.sinLut;
  const alive = ctx.alive;
  const faction = ctx.faction;
  const isReplete = ctx.isReplete;
  const repChannel = ctx.repChannel;
  const isAerial = ctx.isAerial;
  const chainPrev = ctx.chainPrev;
  const probeCell = ctx.probeCell;
  const goalX = ctx.goalX;
  const goalY = ctx.goalY;
  const goalR = ctx.goalR;
  const goalF = ctx.goalF;
  const boidX = ctx.boidX;
  const boidY = ctx.boidY;
  const baseSpeed = ctx.baseSpeed;
  const stuckTimer = ctx.stuckTimer;
  const gridContested = ctx.gridContested;
  const geoGrid = ctx.geoGrid;
  const geoRidgeFactor = ctx.geoRidgeFactor;
  const geoRidgeNX = ctx.geoRidgeNX;
  const geoRidgeNY = ctx.geoRidgeNY;
  const px = ctx.px;
  const py = ctx.py;
  const vx = ctx.vx;
  const vy = ctx.vy;
  const ang = ctx.ang;
  const stuckCheckAge = ctx.stuckCheckAge;
  const deferredIds = ctx.deferredIds;

  let fastCount = 0;
  let deferredCount = 0;

  for (let ai = 0; ai < activeCount; ai++) {
    const i = activeIds[ai];
    if (alive[i] === 0) continue;

    if (((i + tick) & 7) === 0) {
      deferredIds[deferredCount++] = i;
      continue;
    }

    const f = faction[i];
    if (
      f === 255 ||
      (f === 0 && isReplete[i] !== 0) ||
      (goalF[i] & 1) !== 0 ||
      gridContested[probeCell[i]] === 1
    ) {
      deferredIds[deferredCount++] = i;
      continue;
    }

    const scaNext = stuckCheckAge[i] + dt;
    if (scaNext >= 0.6 || repChannel[i] > 0 || stuckTimer[i] >= 0.8) {
      deferredIds[deferredCount++] = i;
      continue;
    }

    const pxI = px[i];
    const pyI = py[i];
    const dx = goalX[i] - pxI;
    const dy = goalY[i] - pyI;
    const dist2 = dx * dx + dy * dy;
    const r = goalR[i];
    if (dist2 <= r * r) {
      deferredIds[deferredCount++] = i;
      continue;
    }

    let ggy = ((pyI + 0.85) * 112.94) | 0;
    ggy = ggy < 0 ? 0 : (ggy > geoHMax ? geoHMax : ggy);

    const lutOff = ggy << 1;
    const xAspect = aspectLut[lutOff];
    const invXAspect = aspectLut[lutOff + 1];

    const gDx = dx * xAspect;
    const gDistRaw = Math.sqrt(gDx * gDx + dy * dy);
    const invGDist = gDistRaw === 0 ? 1e6 : (1.0 / gDistRaw);
    let dirX = gDx * invGDist;
    let dirY = dy * invGDist;

    const aerial = isAerial[i] === 1;
    if (!aerial) {
      let ggx = ((pxI + 1.0) * 128) | 0;
      ggx = ggx < 0 ? 0 : (ggx > geoWMax ? geoWMax : ggx);
      const pGeoIdx = ggy * geoW + ggx;
      if (geoRidgeFactor[pGeoIdx] > 0.15) {
        const rnx = geoRidgeNX[pGeoIdx];
        const rny = geoRidgeNY[pGeoIdx];
        const s = (dirX * rnx + dirY * rny) >= 0 ? 0.28 : -0.28;
        dirX = dirX * 0.72 + rnx * s;
        dirY = dirY * 0.72 + rny * s;
      }
    }

    const weaveAmp = dist2 < PK_WEAVE_DIST2_THRESH ? 0.04 : 0.10;
    const lutIdx = (((timeWeaveBase + i * 1.73) * _PK_RAD_TO_LUT) | 0) & 255;
    const weave = sinLut[lutIdx] * weaveAmp;

    const wx = dirX - dirY * weave + boidX[i];
    const wy = dirY + dirX * weave + boidY[i];
    const normRaw = Math.sqrt(wx * wx + wy * wy);
    const invNorm = normRaw === 0 ? 1.0 : (1.0 / normRaw);
    dirX = wx * invNorm;
    dirY = wy * invNorm;

    const spd = baseSpeed[i];
    const spdDt = spd * dt;
    const step = spdDt < _PK_MAX_STEP ? spdDt : _PK_MAX_STEP;

    const wDirX = dirX * invXAspect;
    let nextX = pxI + wDirX * step;
    nextX = nextX < -0.95 ? -0.95 : (nextX > 0.95 ? 0.95 : nextX);
    let nextY = pyI + dirY * step;
    nextY = nextY < -0.85 ? -0.85 : (nextY > 0.85 ? 0.85 : nextY);

    if (!aerial) {
      let ngx = ((nextX + 1.0) * 128) | 0;
      ngx = ngx < 0 ? 0 : (ngx > geoWMax ? geoWMax : ngx);
      let ngy = ((nextY + 0.85) * 112.94) | 0;
      ngy = ngy < 0 ? 0 : (ngy > geoHMax ? geoHMax : ngy);
      const ngh = geoGrid[ngy * geoW + ngx];
      if (
        ngh > 0.48 ||
        (ngh < maxMinPassH &&
          ngh < (chainPrev[i] >= 0 ? (f === 0 ? pBridgeDepth : -0.14) : -0.05))
      ) {
        deferredIds[deferredCount++] = i;
        continue;
      }
    }

    const vxi = wDirX * spd;
    vx[i] = vxi;
    vy[i] = dirY * spd;
    px[i] = nextX;
    py[i] = nextY;

    let a = vxi * xAspect * 8.5;
    a = a < -0.12 ? -0.12 : (a > 0.12 ? 0.12 : a);
    ang[i] = a;
    stuckCheckAge[i] = scaNext;
    fastCount++;
  }

  if (Array.isArray(deferredIds)) {
    deferredIds.length = deferredCount;
  }

  return { fastCount, deferredCount };
}

export function integrateOpenLandFast(ctx, dt, tickSeq) {
  const activeCount = ctx.activeCount | 0;
  const deferredIds = ctx.deferredIds;
  if (activeCount <= 0) {
    if (Array.isArray(deferredIds)) deferredIds.length = 0;
    return { fastCount: 0, deferredCount: 0 };
  }

  const aspectLut = pkGetAspectLut(ctx.cosLatLut, ctx.simXAspect, ctx.geoH | 0);
  const tick = tickSeq | 0;

  if (
    (ctx.geoW | 0) === 256 &&
    ctx.activeIds instanceof Int32Array &&
    deferredIds instanceof Int32Array &&
    ctx.probeCell instanceof Int32Array &&
    ctx.chainPrev instanceof Int32Array
  ) {
    const res = { fastCount: 0, deferredCount: 0 };
    for (let s = 0; s < activeCount; s += _PK_CHUNK_SIZE) {
      const e = s + _PK_CHUNK_SIZE;
      _pkIntegrateChunkGeo256(ctx, aspectLut, s, e < activeCount ? e : activeCount, dt, tick, res);
    }
    return res;
  }

  return _pkIntegrateGeneric(ctx, aspectLut, dt, tick);
}
