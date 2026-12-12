import { GAME } from '../catalog.js';
import { createRng } from './rng.js';
import {
  SIM_GEO_W, SIM_GEO_H,
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL
} from './state.js';

export const SIM_SIN_LON = new Float64Array(SIM_GEO_W);
export const SIM_COS_LON = new Float64Array(SIM_GEO_W);
for (let _sgx = 0; _sgx < SIM_GEO_W; _sgx++) {
  const _lon = (((_sgx + 0.5) / SIM_GEO_W) * 2.0 - 1.0) * Math.PI;
  SIM_SIN_LON[_sgx] = Math.sin(_lon);
  SIM_COS_LON[_sgx] = Math.cos(_lon);
}
export const SIM_SIN_LAT = new Float64Array(SIM_GEO_H);
export const SIM_COS_LAT = new Float64Array(SIM_GEO_H);
for (let _sgy = 0; _sgy < SIM_GEO_H; _sgy++) {
  const _lat = (((_sgy + 0.5) / SIM_GEO_H) * 1.70 - 0.85) * ((Math.PI * 0.44) / 0.85);
  SIM_SIN_LAT[_sgy] = Math.sin(_lat);
  SIM_COS_LAT[_sgy] = Math.cos(_lat);
}
export const SIM_LAT_SCALE = 1.626245;
export const SIM_X_ASPECT = Math.PI / SIM_LAT_SCALE;

export function _simGeoDist2(x1, y1, x2, y2) {
  let dLon = x2 - x1;
  if (dLon > 1.0) dLon -= 2.0;
  else if (dLon < -1.0) dLon += 2.0;
  const u = (y1 + y2) * (0.5 * SIM_LAT_SCALE);
  const u2 = u * u;
  const c = 1.0 - 0.5 * u2 + 0.0416667 * u2 * u2;
  const cosLat = c > 0.28 ? c : 0.28;
  const dx = dLon * cosLat * SIM_X_ASPECT;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

function _fract(x) { return x - Math.floor(x); }
function _hash31(x, y, z) {
  let px = x * 0.1031; px -= Math.floor(px);
  let py = y * 0.1031; py -= Math.floor(py);
  let pz = z * 0.1031; pz -= Math.floor(pz);
  const d = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33);
  px += d; py += d; pz += d;
  const v = (px + py) * pz;
  return v - Math.floor(v);
}
function _noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const ix1 = ix + 1, iy1 = iy + 1, iz1 = iz + 1;
  let px0 = ix * 0.1031; px0 -= Math.floor(px0);
  let px1 = ix1 * 0.1031; px1 -= Math.floor(px1);
  let py0 = iy * 0.1031; py0 -= Math.floor(py0);
  let py1 = iy1 * 0.1031; py1 -= Math.floor(py1);
  let pz0 = iz * 0.1031; pz0 -= Math.floor(pz0);
  let pz1 = iz1 * 0.1031; pz1 -= Math.floor(pz1);

  let d, a, b, c, v;
  d = px0 * (py0 + 33.33) + py0 * (pz0 + 33.33) + pz0 * (px0 + 33.33);
  a = px0 + d; b = py0 + d; c = pz0 + d; v = (a + b) * c; const n000 = v - Math.floor(v);
  d = px1 * (py0 + 33.33) + py0 * (pz0 + 33.33) + pz0 * (px1 + 33.33);
  a = px1 + d; b = py0 + d; c = pz0 + d; v = (a + b) * c; const n100 = v - Math.floor(v);
  d = px0 * (py1 + 33.33) + py1 * (pz0 + 33.33) + pz0 * (px0 + 33.33);
  a = px0 + d; b = py1 + d; c = pz0 + d; v = (a + b) * c; const n010 = v - Math.floor(v);
  d = px1 * (py1 + 33.33) + py1 * (pz0 + 33.33) + pz0 * (px1 + 33.33);
  a = px1 + d; b = py1 + d; c = pz0 + d; v = (a + b) * c; const n110 = v - Math.floor(v);
  d = px0 * (py0 + 33.33) + py0 * (pz1 + 33.33) + pz1 * (px0 + 33.33);
  a = px0 + d; b = py0 + d; c = pz1 + d; v = (a + b) * c; const n001 = v - Math.floor(v);
  d = px1 * (py0 + 33.33) + py0 * (pz1 + 33.33) + pz1 * (px1 + 33.33);
  a = px1 + d; b = py0 + d; c = pz1 + d; v = (a + b) * c; const n101 = v - Math.floor(v);
  d = px0 * (py1 + 33.33) + py1 * (pz1 + 33.33) + pz1 * (px0 + 33.33);
  a = px0 + d; b = py1 + d; c = pz1 + d; v = (a + b) * c; const n011 = v - Math.floor(v);
  d = px1 * (py1 + 33.33) + py1 * (pz1 + 33.33) + pz1 * (px1 + 33.33);
  a = px1 + d; b = py1 + d; c = pz1 + d; v = (a + b) * c; const n111 = v - Math.floor(v);

  const nx00 = n000 + (n100 - n000) * fx, nx10 = n010 + (n110 - n010) * fx;
  const nx01 = n001 + (n101 - n001) * fx, nx11 = n011 + (n111 - n011) * fx;
  const nxy0 = nx00 + (nx10 - nx00) * fy, nxy1 = nx01 + (nx11 - nx01) * fy;
  return nxy0 + (nxy1 - nxy0) * fz;
}
function _ridged2(x, y, z) {
  const n1 = 1 - Math.abs(_noise3(x, y, z) * 2 - 1);
  const n2 = 1 - Math.abs(_noise3(x * 2.13 + 11.3, y * 2.13 + 7.1, z * 2.13 + 17.9) * 2 - 1);
  return n1 * n1 * 0.62 + n2 * n2 * 0.38;
}
function _smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function _simSampleGeoUnit(sx, sy, sz) {
  const cont = _noise3(sx * 4.2, sy * 4.2, sz * 4.2) * 0.65 + _noise3(sx * 8.6, sy * 8.6, sz * 8.6) * 0.35 - 0.48;
  const mtnChain = Math.pow(_ridged2(sx * 9.5, sy * 9.5, sz * 9.5), 1.65) * 0.68;
  const rWave = Math.abs(_noise3(sx * 18.0 + 3.1, sy * 18.0 - 2.4, sz * 18.0 + 5.7) - 0.5);
  const river = 1 - _smoothstep(0.012, 0.052, rWave);
  return cont + mtnChain * _smoothstep(-0.12, 0.22, cont) - river * 0.14;
}
export function samplePlanetGeography(wx, wy, seedPhase) {
  const lon = wx * Math.PI;
  const lat = wy * ((Math.PI * 0.44) / 0.85);
  const cLat = Math.cos(lat);
  const sx = cLat * Math.sin(lon) + seedPhase * 0.13;
  const sy = Math.sin(lat) - seedPhase * 0.09;
  const sz = cLat * Math.cos(lon) + seedPhase * 0.17;
  return _simSampleGeoUnit(sx, sy, sz);
}


export const gridMethods = {
  revealFog(wx, wy, rad) {
    const fogW = this.fogW, fogH = this.fogH;
    const latIdx = Math.max(0, Math.min(SIM_GEO_H - 1, Math.floor(((wy + 0.85) / 1.70) * SIM_GEO_H)));
    const cosLat = Math.max(0.28, SIM_COS_LAT[latIdx]);
    const lonScale = cosLat * SIM_X_ASPECT;
    const invLonScale = 1.0 / lonScale;
    const cy = ((wy + 0.85) / 1.70) * fogH;
    const ry = Math.ceil((rad / 1.70) * fogH) + 1;
    const y0 = Math.max(0, Math.floor(cy - ry));
    const y1 = Math.min(fogH - 1, Math.ceil(cy + ry));
    const r2 = rad * rad;
    const invH17 = 1.70 / fogH;
    const halfFogW = fogW * 0.5;
    const fog = this.fog;
    const lv = this.liveVision;
    const litFlag = this._litFlag;
    const litCells = this._litCells;
    let litCount = this._litCount;
    let newlyRevealed = 0;
    for (let gy = y0; gy <= y1; gy++) {
      const ny = (gy + 0.5) * invH17 - 0.85;
      const dy = ny - wy;
      const dy2 = dy * dy;
      if (dy2 > r2) continue;
      const spanLon = Math.sqrt(r2 - dy2) * invLonScale;
      const minGx = Math.ceil((wx - spanLon + 1.0) * halfFogW - 0.5);
      const maxGx = Math.floor((wx + spanLon + 1.0) * halfFogW - 0.5);
      if (maxGx < minGx) continue;
      const rowOff = gy * fogW;
      if (maxGx - minGx + 1 >= fogW) {
        const end = rowOff + fogW;
        for (let idx = rowOff; idx < end; idx++) {
          if (fog[idx] === 0) { fog[idx] = 1; newlyRevealed++; }
          if (lv) {
            lv[idx] = 1.0;
            if (litFlag[idx] === 0) { litFlag[idx] = 1; litCells[litCount++] = idx; }
          }
        }
      } else if (minGx >= 0 && maxGx < fogW) {
        const start = rowOff + minGx;
        const end = rowOff + maxGx;
        for (let idx = start; idx <= end; idx++) {
          if (fog[idx] === 0) { fog[idx] = 1; newlyRevealed++; }
          if (lv) {
            lv[idx] = 1.0;
            if (litFlag[idx] === 0) { litFlag[idx] = 1; litCells[litCount++] = idx; }
          }
        }
      } else {
        for (let gxr = minGx; gxr <= maxGx; gxr++) {
          let gx = gxr;
          if (gx < 0) gx = ((gx % fogW) + fogW) % fogW;
          else if (gx >= fogW) gx = gx % fogW;
          const idx = rowOff + gx;
          if (fog[idx] === 0) { fog[idx] = 1; newlyRevealed++; }
          if (lv) {
            lv[idx] = 1.0;
            if (litFlag[idx] === 0) { litFlag[idx] = 1; litCells[litCount++] = idx; }
          }
        }
      }
    }
    this._litCount = litCount;
    // Expansion Focus Reward: charting new sectors awards Mass & Applied XP!
    if (newlyRevealed > 0 && this.phase === 'accumulation') {
      const mult = this.windowDirective === 'expansion' ? 1.0 : 0.25;
      this.resources.common += newlyRevealed * 0.40 * mult;
      this.appliedXp += newlyRevealed * 0.30 * mult;
    }
    return newlyRevealed;
  },

  _probeFogRadius(i, dir) {
    // Contract A.1 exact radii: ground probes 0.018, ground Explorers 0.036, Sky-Scouts 0.054; card sensor bonuses scale up to 1.65x
    const baseRad = this.isAerial[i] ? 0.054 : (this.cat[i] === CAT_EXPLORER ? 0.036 : 0.018);
    const rawSensor = (dir.sensorMult + this.mods.sensorBonus) * this.statSensor[i];
    const sensorMult = Math.max(0.80, Math.min(1.65, 1.0 + (rawSensor - 1.0) * 0.85));
    return baseRad * sensorMult;
  },

  isRevealed(wx, wy) {
    const gx = Math.max(0, Math.min(this.fogW - 1, ((wx + 1.0) * 0.5 * this.fogW) | 0));
    const gy = Math.max(0, Math.min(this.fogH - 1, ((wy + 0.85) / 1.70 * this.fogH) | 0));
    return this.fog[gy * this.fogW + gx] === 1;
  },

  isLiveVisible(wx, wy) {
    const gx = Math.max(0, Math.min(this.fogW - 1, ((wx + 1.0) * 0.5 * this.fogW) | 0));
    const gy = Math.max(0, Math.min(this.fogH - 1, ((wy + 0.85) / 1.70 * this.fogH) | 0));
    return this.liveVision ? this.liveVision[gy * this.fogW + gx] > 0.08 : this.fog[gy * this.fogW + gx] === 1;
  },

  getExploredPct() {
    let n = 0;
    for (let i = 0; i < this.fog.length; i++) if (this.fog[i] === 1) n++;
    return (n / Math.max(1, this.fog.length)) * 100;
  },

  _geoIndex(wx, wy) {
    const gx = Math.max(0, Math.min(255, ((wx + 1.0) * 128) | 0));
    const gy = Math.max(0, Math.min(191, ((wy + 0.85) * 112.94) | 0));
    return gy * 256 + gx;
  },

  _isDryLandPos(wx, wy, minH = 0.02, maxH = 0.44) {
    if (wx < -0.95 || wx > 0.95 || wy < -0.82 || wy > 0.82) return false;
    const isArch = Boolean(this.m25 && this.m25.enabled && Array.isArray(this.m25.mutators) && this.m25.mutators.includes('ARCH'));
    if (!isArch) {
      const sp = this._terrainSeedPhase || 0;
      const hs = samplePlanetGeography(wx, wy, sp);
      if (hs < minH || hs > maxH) return false;
    }
    if (!this._geoGrid) return true;
    const hg = this._geoGrid[this._geoIndex(wx, wy)];
    return hg >= minH && hg <= maxH;
  },

  // Deterministic expanding grid spiral — ZERO RNG calls, guaranteed passable dry land!

  _findDryLandGridNearest(baseX, baseY, minH = 0.02, maxH = 0.44, maxCells = 32) {
    if (!this._geoGrid) return { x: Math.max(-0.95, Math.min(0.95, baseX)), y: Math.max(-0.82, Math.min(0.82, baseY)) };
    const cx = Math.max(0, Math.min(255, ((baseX + 1.0) * 128) | 0));
    const cy = Math.max(0, Math.min(191, ((baseY + 0.85) * 112.94) | 0));
    const h0 = this._geoGrid[cy * 256 + cx];
    if (h0 >= minH && h0 <= maxH) {
      const clampedX = Math.max(-0.95, Math.min(0.95, baseX));
      const clampedY = Math.max(-0.82, Math.min(0.82, baseY));
      const isArch = Boolean(this.m25 && this.m25.enabled && Array.isArray(this.m25.mutators) && this.m25.mutators.includes('ARCH'));
      if (isArch) return { x: clampedX, y: clampedY };
      const hs = samplePlanetGeography(clampedX, clampedY, this._terrainSeedPhase || 0);
      if (hs >= minH && hs <= maxH) return { x: clampedX, y: clampedY };
      const cellX = ((cx + 0.5) / 256) * 2.0 - 1.0;
      const cellY = ((cy + 0.5) / 192) * 1.70 - 0.85;
      return { x: cellX, y: cellY };
    }
    for (let r = 1; r <= maxCells; r++) {
      for (let oy = -r; oy <= r; oy++) {
        const gy = cy + oy;
        if (gy < 1 || gy >= 191) continue;
        for (let ox = -r; ox <= r; ox++) {
          if (Math.abs(ox) !== r && Math.abs(oy) !== r) continue;
          const gx = cx + ox;
          if (gx < 1 || gx >= 255) continue;
          const h = this._geoGrid[gy * 256 + gx];
          if (h >= minH && h <= maxH) {
            return { x: ((gx + 0.5) / 256) * 2.0 - 1.0, y: ((gy + 0.5) / 192) * 1.70 - 0.85 };
          }
        }
      }
    }
    const core = this.bivouacs && this.bivouacs[0];
    return core ? { x: core.x, y: core.y } : { x: 0, y: 0 };
  },

  _clampPassableScalar(x, y, fbX, fbY, allowBridge = false) {
    const cx = x < -0.95 ? -0.95 : (x > 0.95 ? 0.95 : x);
    const cy = y < -0.85 ? -0.85 : (y > 0.85 ? 0.85 : y);
    const minH = allowBridge ? (this.mods.bridgeSpan ? -0.20 : -0.14) : -0.05;
    const geo = this._geoGrid;
    if (!geo) { this._snapX = cx; this._snapY = cy; return; }
    const h = geo[this._geoIndex(cx, cy)];
    if (h >= minH && h <= 0.48) { this._snapX = cx; this._snapY = cy; return; }
    if (fbX !== undefined && fbY !== undefined) {
      const fh = geo[this._geoIndex(fbX, fbY)];
      if (fh >= minH && fh <= 0.48) { this._snapX = fbX; this._snapY = fbY; return; }
    }
    const dry = this._findDryLandGridNearest(cx, cy, 0.0, 0.44, 16);
    this._snapX = dry.x;
    this._snapY = dry.y;
  },

  _clampPassablePos(x, y, fbX, fbY, allowBridge = false) {
    this._clampPassableScalar(x, y, fbX, fbY, allowBridge);
    return { x: this._snapX, y: this._snapY };
  },

  _blockedMidpoints(x0, y0, x1, y1, minH = -0.05, maxH = 0.48) {
    const g = this._geoGrid;
    if (!g) return 0;
    let b = 0;
    let dx = x1 - x0;
    if (dx > 1.0) dx -= 2.0;
    else if (dx < -1.0) dx += 2.0;
    const dy = y1 - y0;
    let sx, gx, gy, h;
    sx = x0 + dx * 0.06; if (sx > 1.0) sx -= 2.0; else if (sx < -1.0) sx += 2.0;
    gx = ((sx + 1.0) * 128) | 0; if (gx < 0) gx = 0; else if (gx > 255) gx = 255;
    gy = (((y0 + dy * 0.06) + 0.85) * 112.94) | 0; if (gy < 0) gy = 0; else if (gy > 191) gy = 191;
    h = g[(gy << 8) + gx]; if (h < minH || h > maxH) b++;
    sx = x0 + dx * 0.15; if (sx > 1.0) sx -= 2.0; else if (sx < -1.0) sx += 2.0;
    gx = ((sx + 1.0) * 128) | 0; if (gx < 0) gx = 0; else if (gx > 255) gx = 255;
    gy = (((y0 + dy * 0.15) + 0.85) * 112.94) | 0; if (gy < 0) gy = 0; else if (gy > 191) gy = 191;
    h = g[(gy << 8) + gx]; if (h < minH || h > maxH) b++;
    sx = x0 + dx * 0.30; if (sx > 1.0) sx -= 2.0; else if (sx < -1.0) sx += 2.0;
    gx = ((sx + 1.0) * 128) | 0; if (gx < 0) gx = 0; else if (gx > 255) gx = 255;
    gy = (((y0 + dy * 0.30) + 0.85) * 112.94) | 0; if (gy < 0) gy = 0; else if (gy > 191) gy = 191;
    h = g[(gy << 8) + gx]; if (h < minH || h > maxH) b++;
    sx = x0 + dx * 0.50; if (sx > 1.0) sx -= 2.0; else if (sx < -1.0) sx += 2.0;
    gx = ((sx + 1.0) * 128) | 0; if (gx < 0) gx = 0; else if (gx > 255) gx = 255;
    gy = (((y0 + dy * 0.50) + 0.85) * 112.94) | 0; if (gy < 0) gy = 0; else if (gy > 191) gy = 191;
    h = g[(gy << 8) + gx]; if (h < minH || h > maxH) b++;
    sx = x0 + dx * 0.72; if (sx > 1.0) sx -= 2.0; else if (sx < -1.0) sx += 2.0;
    gx = ((sx + 1.0) * 128) | 0; if (gx < 0) gx = 0; else if (gx > 255) gx = 255;
    gy = (((y0 + dy * 0.72) + 0.85) * 112.94) | 0; if (gy < 0) gy = 0; else if (gy > 191) gy = 191;
    h = g[(gy << 8) + gx]; if (h < minH || h > maxH) b++;
    sx = x0 + dx * 0.88; if (sx > 1.0) sx -= 2.0; else if (sx < -1.0) sx += 2.0;
    gx = ((sx + 1.0) * 128) | 0; if (gx < 0) gx = 0; else if (gx > 255) gx = 255;
    gy = (((y0 + dy * 0.88) + 0.85) * 112.94) | 0; if (gy < 0) gy = 0; else if (gy > 191) gy = 191;
    h = g[(gy << 8) + gx]; if (h < minH || h > maxH) b++;
    return b;
  },

  _addNodeToGrid(nodeIdx) {
    if (!this._nodeGridHead || !this.nodes[nodeIdx]) return;
    if (!this._nodeGridNext || nodeIdx >= this._nodeGridNext.length) {
      const nextArr = new Int16Array(Math.max(nodeIdx + 64, this.nodes.length + 64)).fill(-1);
      if (this._nodeGridNext) nextArr.set(this._nodeGridNext);
      this._nodeGridNext = nextArr;
    }
    const nd = this.nodes[nodeIdx];
    const gx = Math.max(0, Math.min(this._nodeGridW - 1, ((nd.x + 1.0) * 0.5 * this._nodeGridW) | 0));
    const gy = Math.max(0, Math.min(this._nodeGridH - 1, ((nd.y + 0.85) / 1.70 * this._nodeGridH) | 0));
    const c = gy * this._nodeGridW + gx;
    this._nodeGridNext[nodeIdx] = this._nodeGridHead[c];
    this._nodeGridHead[c] = nodeIdx;
  },

  _generateWorld() {
    this._terrainSeedPhase = createRng((this.seed ^ 0x51a7c3) >>> 0)() * 100.0;
    const sp = this._terrainSeedPhase;

    // 1. Pre-bake 256 x 192 planetary geography lookup grid, wall-slide normals & choke map FIRST (0 RNG calls!)
    //    Reuses pre-allocated typed arrays & precomputed trig tables (bit-identical to samplePlanetGeography!)
    const gW = SIM_GEO_W, gH = SIM_GEO_H;
    this._geoW = gW;
    this._geoH = gH;
    const geoGrid = this._geoGrid;
    const geoGradX = this._geoGradX;
    const geoGradY = this._geoGradY;
    const geoChoke = this._geoChoke;
    geoGradX.fill(0);
    geoGradY.fill(0);
    geoChoke.fill(0);
    this._geoRidgeFactor.fill(0);
    this._geoRidgeNX.fill(0);
    this._geoRidgeNY.fill(0);

    const spX = sp * 0.13, spY = -sp * 0.09, spZ = sp * 0.17;
    const m25On = Boolean(this.m25 && this.m25.enabled);
    const isArch = Boolean(m25On && Array.isArray(this.m25.mutators) && this.m25.mutators.includes('ARCH'));
    for (let gy = 0; gy < gH; gy++) {
      const sLat = SIM_SIN_LAT[gy], cLat = SIM_COS_LAT[gy];
      const sy = sLat + spY;
      const rowOff = gy * gW;
      for (let gx = 0; gx < gW; gx++) {
        const sx = cLat * SIM_SIN_LON[gx] + spX;
        const sz = cLat * SIM_COS_LON[gx] + spZ;
        let h = _simSampleGeoUnit(sx, sy, sz);
        if (isArch) {
          // R82 ARCH: fracture continents and raise sea level into an archipelago
          const frac = (_noise3(sx * 14.5 + 7.3, sy * 14.5 - 4.1, sz * 14.5 + 9.2) - 0.5) * 0.28;
          h = h - 0.14 + frac;
        }
        geoGrid[rowOff + gx] = h;
      }
    }
    const recomputeGeoPatch = (yStart, yEnd) => {
      const y0 = Math.max(0, yStart), y1 = Math.min(gH - 1, yEnd);
      for (let gy = y0; gy <= y1; gy++) {
        const rowOff = gy * gW;
        const ym1 = (gy > 0 ? gy - 1 : 0) * gW;
        const yp1 = (gy < gH - 1 ? gy + 1 : gH - 1) * gW;
        const ym2 = (gy >= 2 ? gy - 2 : 0) * gW;
        const yp2 = (gy <= gH - 3 ? gy + 2 : gH - 1) * gW;
        for (let gx = 0; gx < gW; gx++) {
          const idx = rowOff + gx;
          const xm1 = (gx - 1) & 255;
          const xp1 = (gx + 1) & 255;
          const hr = geoGrid[rowOff + xp1], hl = geoGrid[rowOff + xm1];
          const hd = geoGrid[yp1 + gx], hu = geoGrid[ym1 + gx];
          const dx = ((hr >= -0.05 && hr <= 0.48) ? 1 : 0) - ((hl >= -0.05 && hl <= 0.48) ? 1 : 0);
          const dy = ((hd >= -0.05 && hd <= 0.48) ? 1 : 0) - ((hu >= -0.05 && hu <= 0.48) ? 1 : 0);
          if (dx !== 0 || dy !== 0) {
            const invM = (dx !== 0 && dy !== 0) ? 0.7071067811865476 : 1.0;
            geoGradX[idx] = dx * invM;
            geoGradY[idx] = dy * invM;
          } else {
            geoGradX[idx] = 0;
            geoGradY[idx] = 0;
          }
          const hc = geoGrid[idx];
          geoChoke[idx] = 0;
          if (hc >= -0.05 && hc <= 0.48) {
            const xm2 = (gx - 2) & 255;
            const xp2 = (gx + 2) & 255;
            let h;
            h = geoGrid[rowOff + xm2]; const w = (h < -0.05 || h > 0.48) ? 1 : 0;
            h = geoGrid[rowOff + xp2]; const e = (h < -0.05 || h > 0.48) ? 1 : 0;
            h = geoGrid[ym2 + gx]; const n = (h < -0.05 || h > 0.48) ? 1 : 0;
            h = geoGrid[yp2 + gx]; const s = (h < -0.05 || h > 0.48) ? 1 : 0;
            h = geoGrid[ym2 + xm2]; const nw = (h < -0.05 || h > 0.48) ? 1 : 0;
            h = geoGrid[ym2 + xp2]; const ne = (h < -0.05 || h > 0.48) ? 1 : 0;
            h = geoGrid[yp2 + xm2]; const sw = (h < -0.05 || h > 0.48) ? 1 : 0;
            h = geoGrid[yp2 + xp2]; const se = (h < -0.05 || h > 0.48) ? 1 : 0;
            if ((w && e) || (n && s) || (nw && se) || (ne && sw) || (w + e + n + s + nw + ne + sw + se >= 3)) {
              geoChoke[idx] = 1;
            }
          }
        }
      }
    };
    recomputeGeoPatch(0, gH - 1);

    // R82 / E81: guarantee a playable dry landmass radius around a Core under ARCH
    const sculptArchIsland = (wx, wy, rad) => {
      const cx = ((wx + 1.0) * 128) | 0;
      const cy = ((wy + 0.85) * 112.94) | 0;
      const rCellsX = Math.max(4, Math.ceil(rad * 128) + 2);
      const rCellsY = Math.max(4, Math.ceil(rad * 112.94) + 2);
      const r2 = rad * rad;
      const yMin = Math.max(1, cy - rCellsY);
      const yMax = Math.min(gH - 2, cy + rCellsY);
      for (let gy = yMin; gy <= yMax; gy++) {
        const ny = ((gy + 0.5) / gH) * 1.70 - 0.85;
        const dy = ny - wy;
        const rowOff = gy * gW;
        for (let ox = -rCellsX; ox <= rCellsX; ox++) {
          const gx = (cx + ox + gW) & 255;
          const nx = ((gx + 0.5) / gW) * 2.0 - 1.0;
          let dx = nx - wx;
          if (dx > 1.0) dx -= 2.0;
          else if (dx < -1.0) dx += 2.0;
          const d2 = dx * dx + dy * dy;
          if (d2 <= r2) {
            const t = 1.0 - Math.sqrt(d2) / rad;
            const floorH = 0.06 + t * 0.14;
            const idx = rowOff + gx;
            if (geoGrid[idx] < floorH) geoGrid[idx] = floorH;
            else if (geoGrid[idx] > 0.36) geoGrid[idx] = 0.36;
          }
        }
      }
      recomputeGeoPatch(yMin - 2, yMax + 2);
    };

    // 2. Ensure player Core starts on a walkable dry-land continental basin (0.04..0.36 + >= 6/8 walkable neighbors)
    const hasWalkableBasin = (wx, wy) => {
      if (!this._isDryLandPos(wx, wy, 0.04, 0.36)) return false;
      const gx0 = Math.max(2, Math.min(253, ((wx + 1.0) * 128) | 0));
      const gy0 = Math.max(2, Math.min(189, ((wy + 0.85) * 112.94) | 0));
      let ok = 0;
      for (let oy = -2; oy <= 2; oy += 2) {
        for (let ox = -2; ox <= 2; ox += 2) {
          if (ox === 0 && oy === 0) continue;
          const nh = geoGrid[(gy0 + oy) * 256 + (gx0 + ox)];
          if (nh >= 0.02 && nh <= 0.44) ok++;
        }
      }
      return ok >= 6;
    };
    let cx0 = this.bivouacs[0].x, cy0 = this.bivouacs[0].y;
    if (!hasWalkableBasin(cx0, cy0)) {
      let foundCore = false;
      for (let t = 0; t < 80; t++) {
        const tx = -0.60 + this.rng.world() * 1.20;
        const ty = -0.45 + this.rng.world() * 0.90;
        if (hasWalkableBasin(tx, ty)) { cx0 = tx; cy0 = ty; foundCore = true; break; }
      }
      if (!foundCore) {
        const fb = this._findDryLandGridNearest(0, 0, 0.04, 0.36, 96);
        cx0 = fb.x; cy0 = fb.y;
      }
    }
    this.bivouacs[0].x = cx0;
    this.bivouacs[0].y = cy0;
    if (isArch) sculptArchIsland(cx0, cy0, 0.075);
    const cairnPos = this._findNearbyDryLand(cx0, cy0, 0.012, 0.024, 0.02, 0.44);
    this.cairns[0].x = cairnPos.x;
    this.cairns[0].y = cairnPos.y;
    // Unconditionally reset 3-state Fog of War and reveal exact Core radius (0.052)
    this.fog.fill(0);
    this.liveVision.fill(0);
    this._litFlag.fill(0);
    this._litCount = 0;
    this.revealFog(cx0, cy0, 0.052);

    this.nodes = [];
    const totalNodes = Math.round(900 * this.config.worldSize);
    const makeNode = (id, x, y, tier, baseAmt, size, owner = -1, chokepoint = false) => ({
      id, x, y, tier,
      amount: baseAmt * size,
      maxAmount: baseAmt * size,
      size,
      maxSlots: Math.max(4, Math.round(3.5 + size * 5.0)),
      chokepoint,
      owner,
      contested: false,
      contestedWindows: 0
    });

    // Intimate starting basin on a vast 3x continental globe — strictly verified 0.02 <= h <= 0.44
    const a0 = this.rng.world() * Math.PI * 2;
    const d0 = 0.012 + this.rng.world() * 0.005;
    const a1 = a0 + 1.8 + this.rng.world() * 1.1;
    const d1 = 0.015 + this.rng.world() * 0.006;
    const a2 = a0 + 3.6 + this.rng.world() * 1.1;
    const d2 = 0.030 + this.rng.world() * 0.014;
    const a3 = a1 + 2.4 + this.rng.world() * 1.2;
    const d3 = 0.044 + this.rng.world() * 0.018;
    const pickBasinPos = (ang, dist, minR, maxR) => {
      const px = Math.max(-0.92, Math.min(0.92, cx0 + Math.cos(ang) * dist));
      const py = Math.max(-0.79, Math.min(0.79, cy0 + Math.sin(ang) * dist));
      if (this._isDryLandPos(px, py, 0.02, 0.44)) return { x: px, y: py };
      return this._findNearbyDryLand(cx0, cy0, minR, maxR, 0.02, 0.44);
    };
    const p0 = pickBasinPos(a0, d0, 0.010, 0.024);
    const p1 = pickBasinPos(a1, d1, 0.012, 0.028);
    const p2 = pickBasinPos(a2, d2, 0.024, 0.046);
    const p3 = pickBasinPos(a3, d3, 0.036, 0.064);
    this.nodes.push(makeNode(0, p0.x, p0.y, 0, 820 * this.config.richness, +(1.05 + this.rng.world() * 0.35).toFixed(2), 0, false));
    this.nodes.push(makeNode(1, p1.x, p1.y, 1, 680 * this.config.richness, +(1.00 + this.rng.world() * 0.30).toFixed(2), 0, false));
    this.nodes.push(makeNode(2, p2.x, p2.y, 0, 900 * this.config.richness, +(1.15 + this.rng.world() * 0.35).toFixed(2), -1, false));
    this.nodes.push(makeNode(3, p3.x, p3.y, 2, 950 * this.config.richness, +(1.25 + this.rng.world() * 0.35).toFixed(2), -1, false));

    // Mid-basin mineral belt strictly on passable dry land (0.02..0.44)
    for (let k = 0; k < 14; k++) {
      let nx = cx0, ny = cy0, foundMid = false;
      for (let tr = 0; tr < 16; tr++) {
        const ang = a0 + (k / 14) * Math.PI * 2 + (this.rng.world() - 0.5) * 0.45;
        const dist = 0.055 + this.rng.world() * 0.12;
        const tx = Math.max(-0.94, Math.min(0.94, cx0 + Math.cos(ang) * dist));
        const ty = Math.max(-0.80, Math.min(0.80, cy0 + Math.sin(ang) * dist));
        if (this._isDryLandPos(tx, ty, 0.02, 0.44)) { nx = tx; ny = ty; foundMid = true; break; }
      }
      if (!foundMid) {
        const fb = this._findNearbyDryLand(cx0, cy0, 0.055, 0.175, 0.02, 0.44);
        nx = fb.x; ny = fb.y;
      }
      const tier = k % 4 === 0 ? 2 : (k % 2 === 0 ? 1 : 0);
      const baseAmt = [820, 720, 960][tier] * this.config.richness;
      this.nodes.push(makeNode(4 + k, nx, ny, tier, baseAmt, +(0.95 + this.rng.world() * 0.65).toFixed(2), -1, tier >= 2));
    }

    // Global world mineral deposits strictly on passable dry land (0.02..0.44)
    // R17 Scarcity: exactly 2-4 Exotic per hemisphere (west/east) and 1-2 Nevenite per planet!
    const exoticWestCount = 2 + Math.floor(this.rng.world() * 3);
    const exoticEastCount = 2 + Math.floor(this.rng.world() * 3);
    const neveniteCount = 1 + Math.floor(this.rng.world() * 2);
    const scarceStart = totalNodes - (exoticWestCount + exoticEastCount + neveniteCount);
    const exoticEastStart = totalNodes - (exoticEastCount + neveniteCount);
    const neveniteStart = totalNodes - neveniteCount;
    for (let i = 18; i < totalNodes; i++) {
      const roll = this.rng.world();
      let tier = 0;
      let hemi = 0; // 0 = any, -1 = west (<0), 1 = east (>=0)
      if (i >= neveniteStart) tier = 4; // T5 Nevenite (1-2 singular planetary focal points)
      else if (i >= exoticEastStart) { tier = 3; hemi = 1; }
      else if (i >= scarceStart) { tier = 3; hemi = -1; }
      else if (roll > 0.72) tier = 2; // T3 Rare
      else if (roll > 0.36) tier = 1; // T2 Uncommon
      let x = hemi < 0 ? (-0.94 + this.rng.world() * 0.90) : (hemi > 0 ? (0.04 + this.rng.world() * 0.90) : (-0.94 + this.rng.world() * 1.88));
      let y = -0.80 + this.rng.world() * 1.60;
      let foundGlobal = false;
      // Place veins on dry land; concentrate Rare/Exotic/Nevenite near mountain passes & shorelines!
      for (let tr = 0; tr < 28; tr++) {
        const tx = hemi < 0 ? (-0.94 + this.rng.world() * 0.90) : (hemi > 0 ? (0.04 + this.rng.world() * 0.90) : (-0.94 + this.rng.world() * 1.88));
        const ty = -0.80 + this.rng.world() * 1.60;
        if (!this._isDryLandPos(tx, ty, 0.02, 0.44)) continue;
        if (tier >= 2 && tr < 14) {
          const hg = this._geoGrid[this._geoIndex(tx, ty)];
          if (hg > 0.09 && hg < 0.24) continue; // bias high-tier toward passes/shores
        }
        x = tx; y = ty; foundGlobal = true; break;
      }
      if (!foundGlobal) {
        const fb = this._findDryLandGridNearest(x, y, 0.02, 0.44, 48);
        x = fb.x; y = fb.y;
      }
      const baseAmt = [860, 780, 1050, 1450, 2200][tier] * this.config.richness;
      const size = +(0.90 + this.rng.world() * 1.05 + tier * 0.08).toFixed(2);
      this.nodes.push(makeNode(i, x, y, tier, baseAmt, size, -1, tier >= 2 && this.rng.world() > 0.35));
    }

    // Build 32 x 24 Spatial Vein Index (pre-sized with headroom for rival & R19 Quake veins!)
    this._nodeGridW = 32;
    this._nodeGridH = 24;
    this._nodeGridHead = new Int16Array(this._nodeGridW * this._nodeGridH).fill(-1);
    this._nodeGridNext = new Int16Array(this.nodes.length + 128).fill(-1);
    for (let i = 0; i < this.nodes.length; i++) this._addNodeToGrid(i);

    // Dynamic Thermal Vents (Vent 0 sits inside opening basin dry land; 120+ across the planet, all 0.02..0.44)
    const av0 = a0 - 1.9 - this.rng.world() * 0.9;
    const dv0 = 0.011 + this.rng.world() * 0.005;
    const v0Pos = pickBasinPos(av0, dv0, 0.011, 0.026);
    this.vents = [
      { id: 0, x: v0Pos.x, y: v0Pos.y, output: +(1.8 + this.rng.world() * 0.4).toFixed(1), activeRelay: false }
    ];
    const extraVents = Math.max(72, Math.round(120 * this.config.worldSize));
    for (let v = 1; v <= extraVents; v++) {
      let vx = -0.94 + this.rng.world() * 1.88, vy = -0.79 + this.rng.world() * 1.58;
      let foundV = false;
      for (let tr = 0; tr < 20; tr++) {
        const tx = -0.94 + this.rng.world() * 1.88, ty = -0.79 + this.rng.world() * 1.58;
        if (this._isDryLandPos(tx, ty, 0.02, 0.44)) { vx = tx; vy = ty; foundV = true; break; }
      }
      if (!foundV) {
        const fb = this._findDryLandGridNearest(vx, vy, 0.02, 0.44, 48);
        vx = fb.x; vy = fb.y;
      }
      this.vents.push({
        id: v,
        x: vx,
        y: vy,
        output: +(1.7 + this.rng.world() * 0.9).toFixed(1),
        activeRelay: false
      });
    }

    // True 3D spherical great-circle helper (local scope — never hoist LAT_SCALE to top level!)
    const LAT_SCALE = (Math.PI * 0.44) / 0.85;
    const toSphere = (wx, wy) => {
      const lon = wx * Math.PI;
      const lat = wy * LAT_SCALE;
      const cLat = Math.cos(lat);
      return [cLat * Math.sin(lon), Math.sin(lat), cLat * Math.cos(lon)];
    };
    const coreS = toSphere(cx0, cy0);
    const maxPlayerDot = Math.cos(58 * Math.PI / 180); // >= 58 degrees great-circle clearance from player Core
    const maxRivalDot = Math.cos(24 * Math.PI / 180);  // >= 24 degrees clearance between rival Hiveminds

    // 14+ Equal-Parity Rival Hiveminds spread across distant continents on passable dry land (0.02..0.44)
    const isPantheon = Boolean(m25On && Array.isArray(this.m25.mutators) && this.m25.mutators.includes('PANTHEON'));
    const hasM25Species = m25On && Array.isArray(GAME.m25Species) && GAME.m25Species.length > 0;
    const allM25Lineages = hasM25Species ? GAME.species.concat(GAME.m25Species) : GAME.species;
    let pantheonPool = null;
    if (isPantheon) {
      const pId = this.playerSpecies ? this.playerSpecies.id : '';
      pantheonPool = allM25Lineages.filter(s => s.id !== pId);
      if (pantheonPool.length < 6) pantheonPool = allM25Lineages.slice(0, 6);
    }
    const rivalCount = isPantheon ? 6 : Math.max(12, Math.min(24, Math.round(14 * this.config.worldSize)));
    const defaultPersonalities = ['curious', 'territorial', 'voracious', 'ascetic', 'erratic'];
    this.rivals = [];
    const rivalSpheres = [];
    for (let r = 0; r < rivalCount; r++) {
      let rSpObj;
      if (isPantheon) {
        rSpObj = pantheonPool[r % pantheonPool.length];
      } else if (hasM25Species) {
        rSpObj = allM25Lineages[Math.floor(this.rng.world() * allM25Lineages.length)];
      } else {
        rSpObj = GAME.species[Math.floor(this.rng.world() * GAME.species.length)];
      }
      const persId = defaultPersonalities[Math.floor(this.rng.world() * defaultPersonalities.length)];
      let rx = 0.5, ry = 0.0, bestS = toSphere(0.5, 0.0);
      let bestMinDist = -1;
      let placedRival = false;
      for (let tries = 0; tries < 90; tries++) {
        const cx = -0.94 + this.rng.world() * 1.88;
        const cy = -0.74 + this.rng.world() * 1.48;
        if (!this._isDryLandPos(cx, cy, 0.02, 0.44)) continue;
        const s = toSphere(cx, cy);
        const dotCore = s[0] * coreS[0] + s[1] * coreS[1] + s[2] * coreS[2];
        if (dotCore > maxPlayerDot) continue;
        let maxPeerDot = -1;
        for (let k = 0; k < rivalSpheres.length; k++) {
          const ps = rivalSpheres[k];
          const dPeer = s[0] * ps[0] + s[1] * ps[1] + s[2] * ps[2];
          if (dPeer > maxPeerDot) maxPeerDot = dPeer;
        }
        if (maxPeerDot <= maxRivalDot) {
          rx = cx; ry = cy; bestS = s; placedRival = true; break;
        }
        const sep = 1 - Math.max(dotCore, maxPeerDot);
        if (sep > bestMinDist) { bestMinDist = sep; rx = cx; ry = cy; bestS = s; placedRival = true; }
      }
      if (!placedRival || !this._isDryLandPos(rx, ry, 0.02, 0.44)) {
        const fb = this._findDryLandGridNearest(rx, ry, 0.02, 0.44, 64);
        rx = fb.x; ry = fb.y; bestS = toSphere(rx, ry);
      }
      if (isArch) sculptArchIsland(rx, ry, 0.065);
      rivalSpheres.push(bestS);
      const rivalMaxHp = Math.round(280 * this.config.rivalAggression);
      const rvObj = {
        id: r + 1,
        name: `${rSpObj.name}-${r + 1}`,
        species: rSpObj,
        archetype: rSpObj,
        personality: persId,
        directive: GAME.directives[r % GAME.directives.length].id,
        x: rx,
        y: ry,
        hp: rivalMaxHp + 0.5,
        maxHp: rivalMaxHp,
        probes: Math.round(8 * this.config.rivalAggression),
        logicalMultiplier: 1.5,
        senescenceAccum: 0.5,
        power: 1.0 * this.config.rivalAggression * rSpObj.combatBias + 0.0001,
        mass: 16.5,
        repAccum: 0.5,
        buildStructCd: 4 + this.rng.world() * 4,
        alive: true,
        dismantled: false,
        assimilatedBy: -1,
        relays: [],
        caches: [],
        mods: {
          harvestFlat: 0.5,
          combatMult: 1.5,
          speedBonus: 0.5,
          repMult: 1.5,
          haulCapFlat: 0.5,
          haulMult: 1.5,
          lifespanMult: 1.5,
          chokeBonus: 0.5
        },
        _repSpeed: 1.5,
        _speedMult: 1.5,
        _haulCapMult: 1.5,
        _dirHarvestMult: 1.5,
        _canBuild: false,
        raidTarget: null,
        raidTimer: 8 + this.rng.world() * 12,
        drives: {
          hunger: persId === 'voracious' ? 75.5 : 45.5,
          caution: persId === 'territorial' ? 70.5 : 30.5,
          plasticity: persId === 'erratic' ? 75.5 : 40.5,
          voracity: persId === 'voracious' ? 75.5 : 45.5,
          paranoia: persId === 'territorial' ? 70.5 : 30.5
        },
        chronicle: [{ w: 1, t: 0, delta: GAME.personalities[persId]?.label || persId, reason: `${rSpObj.name} awakened (${GAME.personalities[persId]?.label || persId})` }],
        lastSeen: null,
        res: { common: 18, uncommon: 0, rare: 0, exotic: 0, nevenite: 0 },
        energy: 43,
        energyCap: 60,
        energyIn: 1.6,
        energyOut: 1.0,
        supplyFactor: 1.0,
        exhaustion: 0,
        windowExhaustion: 0,
        aggressionStreak: 0,
        peakProbesThisWindow: Math.round(8 * this.config.rivalAggression),
        overshootIntegral: 0,
        windowElapsed: 0,
        coreBesieged: false,
        transmutedThisWindow: 0,
        coreHpLossThisWindow: 0,
        level: 1,
        lastExhaustPulse: null
      };
      rvObj.hp = rivalMaxHp;
      rvObj.logicalMultiplier = 1.0;
      rvObj.senescenceAccum = 0;
      rvObj.power = 1.0 * this.config.rivalAggression * rSpObj.combatBias;
      rvObj.mass = 18;
      rvObj.repAccum = 0;
      rvObj.mods.harvestFlat = 0;
      rvObj.mods.combatMult = 1.0;
      rvObj.mods.speedBonus = 0;
      rvObj.mods.repMult = 1.0;
      rvObj.mods.haulCapFlat = 0;
      rvObj.mods.haulMult = 1.0;
      rvObj.mods.lifespanMult = 1.0;
      rvObj.mods.chokeBonus = 0;
      rvObj._repSpeed = 1.0;
      rvObj._speedMult = 1.0;
      rvObj._haulCapMult = 1.0;
      rvObj._dirHarvestMult = 1.0;
      rvObj.drives.hunger = persId === 'voracious' ? 75 : 45;
      rvObj.drives.caution = persId === 'territorial' ? 70 : 30;
      rvObj.drives.plasticity = persId === 'erratic' ? 75 : 40;
      rvObj.drives.voracity = rvObj.drives.hunger;
      rvObj.drives.paranoia = rvObj.drives.caution;
      this.rivals.push(rvObj);
      // Guarantee a dry-land local deposit inside each rival's basin & register via _addNodeToGrid
      const rNodeId = this.nodes.length;
      const rvNodePos = this._findNearbyDryLand(rx, ry, 0.026, 0.052, 0.02, 0.44);
      this.nodes.push({
        id: rNodeId,
        x: rvNodePos.x,
        y: rvNodePos.y,
        tier: 0,
        amount: 720 * this.config.richness,
        maxAmount: 720 * this.config.richness,
        size: 1.25,
        maxSlots: 6,
        chokepoint: false,
        owner: r + 1,
        contested: false,
        contestedWindows: 0
      });
      this._addNodeToGrid(rNodeId);
      // Safety Valve 1 (R30): Guarantee >= 1 dry-land Uncommon vein (>= 40 units) within 1.5x starting territory radius
      const rvGuarR = 1.5 * this.getTerritoryRadius(r + 1);
      const rvGuarR2 = rvGuarR * rvGuarR;
      let hasRvUncommon = false;
      for (let n = 0; n < this.nodes.length; n++) {
        const nd = this.nodes[n];
        if (nd.tier === 1 && nd.amount >= 40 && _simGeoDist2(nd.x, nd.y, rx, ry) <= rvGuarR2) {
          hasRvUncommon = true;
          break;
        }
      }
      if (!hasRvUncommon) {
        const uNodeId = this.nodes.length;
        let uPos = this._findNearbyDryLand(rx, ry, 0.024, 0.056, 0.02, 0.44);
        if (_simGeoDist2(uPos.x, uPos.y, rx, ry) > rvGuarR2) {
          uPos = { x: Math.max(-0.92, Math.min(0.92, rx + 0.014)), y: Math.max(-0.79, Math.min(0.79, ry + 0.010)) };
        }
        const uAmt = Math.max(40, 480 * this.config.richness);
        this.nodes.push({
          id: uNodeId,
          x: uPos.x,
          y: uPos.y,
          tier: 1,
          amount: uAmt,
          maxAmount: uAmt,
          size: 1.15,
          maxSlots: 6,
          chokepoint: false,
          owner: r + 1,
          contested: false,
          contestedWindows: 0
        });
        this._addNodeToGrid(uNodeId);
      }
      // Seed equal-parity rival starter probes (Collector + Architect; expands organically across all 6 castes)
      const rCats = [CAT_COLLECTOR, CAT_ARCHITECT];
      for (let p = 0; p < rCats.length; p++) {
        this.spawnProbe(
          rx + (this.rng.world() - 0.5) * 0.02,
          ry + (this.rng.world() - 0.5) * 0.02,
          rCats[p], 1, r + 1, OUT_NORMAL
        );
      }
    }

    // Low-Orbit (1c) & Near-Orbit (1d) celestial mineral rocks for R17 orbital tether mining (Contract A.3)
    this.orbitalNodes = [];
    for (let o = 0; o < 10; o++) {
      const isNear = o >= 6;
      const amt = (isNear ? 950 : 650) * this.config.richness;
      this.orbitalNodes.push({
        id: o,
        angle: isNear ? ((o - 6) / 4) * Math.PI * 2 + 0.4 : (o / 6) * Math.PI * 2,
        inclination: (this.rng.world() - 0.5) * 0.85,
        speed: isNear ? 0.045 : 0.085,
        alt: isNear ? 0.34 : 0.16,
        tier: isNear ? (o === 9 ? 4 : 3) : (o % 2 === 0 ? 1 : 2),
        isNearOrbit: isNear,
        amount: amt,
        maxAmount: amt,
        tethered: false,
        anchorX: cx0,
        anchorY: cy0
      });
    }

    // Procedural basalt ridges & escarpments (exclude actual player Core (cx0, cy0), never hardcoded (-0.32, 0.08)!)
    this.ridges = [];
    const ridgeCount = Math.max(8, Math.round(14 * this.config.worldSize));
    for (let g = 0; g < ridgeCount; g++) {
      let cx = 0, cy = 0;
      for (let tTry = 0; tTry < 16; tTry++) {
        cx = -0.84 + this.rng.world() * 1.68;
        cy = -0.70 + this.rng.world() * 1.40;
        const dcx = cx - cx0, dcy = cy - cy0;
        if (dcx * dcx + dcy * dcy >= 0.0169) break;
      }
      const ang = this.rng.world() * Math.PI;
      const halfLen = 0.055 + this.rng.world() * 0.095;
      const width = 0.018 + this.rng.world() * 0.016;
      this.ridges.push({
        x1: cx - Math.cos(ang) * halfLen,
        y1: cy - Math.sin(ang) * halfLen,
        x2: cx + Math.cos(ang) * halfLen,
        y2: cy + Math.sin(ang) * halfLen,
        width,
        elev: 0.65 + this.rng.world() * 0.35
      });
    }

    // Pre-bake ridge field + choke zones into _geoRidgeFactor/_geoRidgeNX/_geoRidgeNY/_geoChoke (O(1) hot-loop lookup!)
    for (let k = 0; k < this.ridges.length; k++) {
      const rg = this.ridges[k];
      const dx = rg.x2 - rg.x1, dy = rg.y2 - rg.y1;
      const len2 = dx * dx + dy * dy || 0.0001;
      const invLen = 1 / Math.sqrt(len2);
      const rnx = dx * invLen, rny = dy * invLen;
      const minX = Math.min(rg.x1, rg.x2) - rg.width;
      const maxX = Math.max(rg.x1, rg.x2) + rg.width;
      const minY = Math.min(rg.y1, rg.y2) - rg.width;
      const maxY = Math.max(rg.y1, rg.y2) + rg.width;
      const gx0 = Math.max(0, ((minX + 1.0) * 128) | 0);
      const gx1 = Math.min(255, Math.ceil((maxX + 1.0) * 128));
      const gy0 = Math.max(0, ((minY + 0.85) * 112.94) | 0);
      const gy1 = Math.min(191, Math.ceil((maxY + 0.85) * 112.94));
      for (let gy = gy0; gy <= gy1; gy++) {
        const wy = ((gy + 0.5) / this._geoH) * 1.70 - 0.85;
        const rowOff = gy * this._geoW;
        for (let gx = gx0; gx <= gx1; gx++) {
          const wx = ((gx + 0.5) / this._geoW) * 2.0 - 1.0;
          const u = Math.max(0, Math.min(1, ((wx - rg.x1) * dx + (wy - rg.y1) * dy) / len2));
          const px = rg.x1 + u * dx, py = rg.y1 + u * dy;
          const d = Math.sqrt((wx - px) * (wx - px) + (wy - py) * (wy - py));
          if (d < rg.width) {
            const f = (1 - d / rg.width) * rg.elev;
            const idx = rowOff + gx;
            if (f > this._geoRidgeFactor[idx]) {
              this._geoRidgeFactor[idx] = f;
              this._geoRidgeNX[idx] = rnx;
              this._geoRidgeNY[idx] = rny;
            }
            if (f > 0.12) this._geoChoke[idx] = 1;
          }
        }
      }
    }
    // Stamp radius-4 choke zones around flagged chokepoint mineral nodes
    for (let n = 0; n < this.nodes.length; n++) {
      const nd = this.nodes[n];
      if (!nd.chokepoint) continue;
      const cgx = Math.max(0, Math.min(255, ((nd.x + 1.0) * 128) | 0));
      const cgy = Math.max(0, Math.min(191, ((nd.y + 0.85) * 112.94) | 0));
      for (let oy = -4; oy <= 4; oy++) {
        const gy = cgy + oy;
        if (gy < 0 || gy >= this._geoH) continue;
        const rowOff = gy * this._geoW;
        for (let ox = -4; ox <= 4; ox++) {
          if (ox * ox + oy * oy > 16) continue;
          const gx = cgx + ox;
          if (gx < 0 || gx >= this._geoW) continue;
          this._geoChoke[rowOff + gx] = 1;
        }
      }
    }

    // Post-generation Safety Valve 1 verifier (R30): Player Core & every Rival Core MUST have >= 1 Uncommon vein (>= 40) within 1.5x starting territory radius
    const verifyUncommonNear = (cx, cy, facId) => {
      const lim = 1.5 * this.getTerritoryRadius(facId);
      const lim2 = lim * lim;
      for (let n = 0; n < this.nodes.length; n++) {
        const nd = this.nodes[n];
        if (nd.tier === 1 && nd.amount >= 40 && _simGeoDist2(nd.x, nd.y, cx, cy) <= lim2) return;
      }
      const uId = this.nodes.length;
      let uPos = this._findNearbyDryLand(cx, cy, 0.018, Math.min(0.052, lim * 0.65), 0.02, 0.44);
      if (_simGeoDist2(uPos.x, uPos.y, cx, cy) > lim2) {
        uPos = { x: cx, y: cy };
      }
      const uAmt = Math.max(40, 480 * this.config.richness);
      this.nodes.push({
        id: uId,
        x: uPos.x,
        y: uPos.y,
        tier: 1,
        amount: uAmt,
        maxAmount: uAmt,
        size: 1.15,
        maxSlots: 6,
        chokepoint: false,
        owner: facId,
        contested: false,
        contestedWindows: 0
      });
      this._addNodeToGrid(uId);
    };
    if (this.bivouacs && this.bivouacs[0]) {
      verifyUncommonNear(this.bivouacs[0].x, this.bivouacs[0].y, 0);
    }
    for (let r = 0; r < this.rivals.length; r++) {
      const rv = this.rivals[r];
      verifyUncommonNear(rv.x, rv.y, rv.id);
    }
  },

  getRidgeFactor(wx, wy) {
    if (this._geoRidgeFactor) {
      const idx = this._geoIndex(wx, wy);
      return { factor: this._geoRidgeFactor[idx], nx: this._geoRidgeNX[idx], ny: this._geoRidgeNY[idx] };
    }
    return { factor: 0, nx: 0, ny: 0 };
  },

  _findNearbyDryLand(baseX, baseY, minR, maxR, minH = 0.02, maxH = 0.44) {
    for (let tries = 0; tries < 40; tries++) {
      const ang = this.rng.world() * Math.PI * 2;
      const dist = minR + this.rng.world() * (maxR - minR);
      const tx = Math.max(-0.92, Math.min(0.92, baseX + Math.cos(ang) * dist));
      const ty = Math.max(-0.79, Math.min(0.79, baseY + Math.sin(ang) * dist));
      if (this._isDryLandPos(tx, ty, minH, maxH)) return { x: tx, y: ty };
    }
    return this._findDryLandGridNearest(baseX, baseY, minH, maxH, 32);
  }
};
