// Phase C (M4) Wave C2: Solar Ecology & Flux-Coupled World.
// Spec: docs/specs/von-neumann-phase-c-spec.md (R97, R98, E97, E98, E99, E101, E102).
// All runtime behavior is strictly gated behind GAME.m4 / config.m4 (default false until Wave C6).
import { GAME } from '../catalog.js';
import { createRng } from './rng.js';

const _M4S_FLUX_COLS = 64;
const _M4S_FLUX_ROWS = 48;
const _M4S_SECTOR_COUNT = _M4S_FLUX_COLS * _M4S_FLUX_ROWS;
const _M4S_FLAG_WRECK = 1;
const _M4S_FLAG_FROST = 4;
const _M4S_COPRIME_DAYS = Object.freeze([137, 149, 157, 163, 173, 191, 197, 211, 223, 227]);
const _M4S_REGION_COLS = 8;
const _M4S_REGION_ROWS = 8;
const _M4S_REGION_COUNT = _M4S_REGION_COLS * _M4S_REGION_ROWS;
const _M4S_EMPTY_ARR = Object.freeze([]);

// Precomputed unit-sphere & world coordinates for the 64x48 Flux grid (zero per-tick trig/GC)
const _M4S_UX = new Float32Array(_M4S_SECTOR_COUNT);
const _M4S_UY = new Float32Array(_M4S_SECTOR_COUNT);
const _M4S_UZ = new Float32Array(_M4S_SECTOR_COUNT);
const _M4S_WX = new Float32Array(_M4S_FLUX_COLS);
const _M4S_WY = new Float32Array(_M4S_FLUX_ROWS);
for (let cx = 0; cx < _M4S_FLUX_COLS; cx++) {
  _M4S_WX[cx] = ((cx + 0.5) / _M4S_FLUX_COLS) * 2.0 - 1.0;
}
for (let cy = 0; cy < _M4S_FLUX_ROWS; cy++) {
  const wy = ((cy + 0.5) / _M4S_FLUX_ROWS) * 1.70 - 0.85;
  _M4S_WY[cy] = wy;
  const lat = wy * 1.626245;
  const cLat = Math.cos(lat);
  const py = Math.sin(lat);
  const rowOff = cy * _M4S_FLUX_COLS;
  for (let cx = 0; cx < _M4S_FLUX_COLS; cx++) {
    const lon = _M4S_WX[cx] * Math.PI;
    const idx = rowOff + cx;
    _M4S_UX[idx] = Math.sin(lon) * cLat;
    _M4S_UY[idx] = py;
    _M4S_UZ[idx] = Math.cos(lon) * cLat;
  }
}

function _m4sClamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function _m4sLonLatToUnit(lonRad, latRad, out) {
  const cLat = Math.cos(latRad);
  const res = out || [0, 0, 0];
  res[0] = Math.sin(lonRad) * cLat;
  res[1] = Math.sin(latRad);
  res[2] = Math.cos(lonRad) * cLat;
  return res;
}

export function worldToFluxSector(x, y) {
  let nx = (x + 1.0) * 0.5;
  nx = nx - Math.floor(nx);
  const cx = Math.max(0, Math.min(_M4S_FLUX_COLS - 1, Math.floor(nx * _M4S_FLUX_COLS)));
  const ny = _m4sClamp((y + 0.85) / 1.70, 0, 0.999999);
  const cy = Math.max(0, Math.min(_M4S_FLUX_ROWS - 1, Math.floor(ny * _M4S_FLUX_ROWS)));
  return cy * _M4S_FLUX_COLS + cx;
}

export function fluxSectorToWorld(sector) {
  const s = Math.max(0, Math.min(_M4S_SECTOR_COUNT - 1, Math.trunc(sector) || 0));
  const cx = s % _M4S_FLUX_COLS;
  const cy = Math.floor(s / _M4S_FLUX_COLS);
  const x = ((cx + 0.5) / _M4S_FLUX_COLS) * 2.0 - 1.0;
  const y = ((cy + 0.5) / _M4S_FLUX_ROWS) * 1.70 - 0.85;
  return { x, y, cx, cy };
}

function _m4sWorldToRegion(x, y) {
  let nx = (x + 1.0) * 0.5;
  nx = nx - Math.floor(nx);
  const gx = Math.max(0, Math.min(_M4S_REGION_COLS - 1, Math.floor(nx * _M4S_REGION_COLS)));
  const ny = _m4sClamp((y + 0.85) / 1.70, 0, 0.999999);
  const gy = Math.max(0, Math.min(_M4S_REGION_ROWS - 1, Math.floor(ny * _M4S_REGION_ROWS)));
  return gy * _M4S_REGION_COLS + gx;
}

function _m4sPushDeposit(pool, x, y, mass, xp, flags, owner) {
  if (!pool || mass <= 0) return -1;
  const f = flags & 0x0f;
  if (pool.count >= pool.capacity) {
    const idx = pool.capacity - 1;
    pool.mass[idx] += mass;
    pool.xp[idx] += xp;
    if ((f & _M4S_FLAG_FROST) && !(pool.flags[idx] & _M4S_FLAG_FROST)) {
      pool.frostCount = (pool.frostCount || 0) + 1;
    }
    pool.flags[idx] |= f;
    return idx;
  }
  const idx = pool.count++;
  pool.x[idx] = x;
  pool.y[idx] = y;
  pool.mass[idx] = mass;
  pool.xp[idx] = xp;
  pool.flags[idx] = f;
  pool.owner[idx] = owner;
  if (f & _M4S_FLAG_FROST) {
    pool.frostCount = (pool.frostCount || 0) + 1;
  }
  return idx;
}

// ---- R97: Seeded Sky & Dedicated Eclipse RNG Substream ----
export function seedSky(seed = 20261209, eng = null) {
  const s = (seed >>> 0) || 1;
  // Always draw from dedicated eclipse substream seed — NEVER touches rng.world
  const r = createRng((s ^ 0xA5A5F00D) >>> 0);
  const axialTiltDeg = +(r() * 28.0).toFixed(4);
  const axialTiltRad = axialTiltDeg * (Math.PI / 180);
  const solarDaySec = _M4S_COPRIME_DAYS[Math.floor(r() * _M4S_COPRIME_DAYS.length)];
  const moonOrbitSec = +(310 + r() * 160).toFixed(2);
  const moonInclinationDeg = +(4 + r() * 20).toFixed(4);
  const moonPhase0 = +(r() * Math.PI * 2).toFixed(6);

  const eclipseCount = 1 + Math.floor(r() * 2); // 1-2 eclipses per run (R98)
  const eclipses = [];
  for (let i = 0; i < eclipseCount; i++) {
    const startSec = +(42 + i * 145 + r() * 55).toFixed(2);
    const transitSec = +(20 + r() * 10).toFixed(3); // 20-30 s transit (R98)
    const startLon = +((-Math.PI * 0.75) + r() * (Math.PI * 0.5)).toFixed(4);
    const endLon = +((Math.PI * 0.25) + r() * (Math.PI * 0.65)).toFixed(4);
    const latSign = r() < 0.5 ? -1 : 1;
    const startLat = +(latSign * (0.12 + r() * 0.42)).toFixed(4);
    const endLat = +((-latSign) * (0.14 + r() * 0.42)).toFixed(4);
    const radius = +(0.16 + r() * 0.08).toFixed(4);
    const midLon = (startLon + endLon) * 0.5;
    const midLat = (startLat + endLat) * 0.5;
    const u = _m4sLonLatToUnit(midLon, midLat);
    eclipses.push({
      id: i,
      startSec,
      transitSec,
      startLon,
      endLon,
      startLat,
      endLat,
      radius,
      disc: [u[0], u[1], u[2], radius]
    });
  }

  const sky = {
    seed: s,
    axialTiltDeg,
    axialTiltRad,
    solarDaySec,
    moonOrbitSec,
    moonInclinationDeg,
    moonPhase0,
    eclipses,
    usesEclipseSubstream: true
  };

  if (eng?.rng?.eclipse && typeof eng.rng.eclipse.setState === 'function') {
    eng.rng.eclipse.setState(r.getState());
  }
  if (eng?.m4) {
    eng.m4.seededSky = sky;
    eng.m4.sky = sky;
    eng.m4.usesEclipseSubstream = true;
  }
  return sky;
}

// ---- R97: General Flux Pipeline ----
export function fluxAt({
  lStar = 1,
  sysOcclusion = 0,
  sunGeom = 1,
  occluders = [],
  reflectors = []
} = {}) {
  const ls = Math.max(0, Number(lStar) || 0);
  const sysOcc = _m4sClamp(Number(sysOcclusion) || 0, 0, 1);
  const geom = _m4sClamp(Number(sunGeom) || 0, 0, 1);
  let occSum = 0;
  if (Array.isArray(occluders)) {
    for (let i = 0; i < occluders.length; i++) {
      const v = Number(occluders[i]) || 0;
      if (v > 0) occSum += v;
    }
  } else if (typeof occluders === 'number' && occluders > 0) {
    occSum = occluders;
  }
  let refSum = 0;
  if (Array.isArray(reflectors)) {
    for (let i = 0; i < reflectors.length; i++) {
      const v = Number(reflectors[i]) || 0;
      if (v > 0) refSum += v;
    }
  } else if (typeof reflectors === 'number' && reflectors > 0) {
    refSum = reflectors;
  }
  const direct = ls * (1 - sysOcc) * geom * Math.max(0, 1 - occSum);
  return Math.max(0, direct + refSum);
}

export function solarGeneration({ flux = 1, base = 1 } = {}) {
  const b = Math.max(0, Number(base) || 0);
  const f = Math.max(0, Number(flux) || 0);
  const drop = GAME.m4Config?.nightSolarDrop ?? 0.70;
  const floorShare = 1 - drop; // 0.30 (-70% at Flux = 0)
  return b * (floorShare + drop * f);
}

export function coreSolarFloor(tier = 1) {
  const t = Math.max(1, Math.trunc(Number(tier) || 1));
  return 1.0 + 0.5 * (t - 1);
}

// ---- R98: Cold-as-Cognition (Flux < 0.25) ----
export function coldCognitionAt(flux) {
  const f = Math.max(0, Number(flux) || 0);
  const thresh = GAME.m4Config?.coldFluxThreshold ?? 0.25;
  if (f < thresh) {
    return {
      cold: true,
      driftMult: GAME.m4Config?.coldDriftMult ?? 0.80,
      revelationBonus: GAME.m4Config?.coldCognitionBonus ?? 0.25,
      archiveBonus: GAME.m4Config?.coldCognitionBonus ?? 0.25
    };
  }
  return { cold: false, driftMult: 1.0, revelationBonus: 0, archiveBonus: 0 };
}

// ---- R98: Umbra Disc Evaluation (vec4) ----
export function evaluateUmbraDisc(sky, timeSec, outVec4 = null, forcedEclipse = null, outObj = null) {
  const out = outVec4 || new Float32Array(4);
  const res = outObj || { active: false, eclipse: null, u: 0, disc: out };
  res.disc = out;
  if (forcedEclipse && forcedEclipse.active) {
    out[0] = forcedEclipse.disc[0];
    out[1] = forcedEclipse.disc[1];
    out[2] = forcedEclipse.disc[2];
    out[3] = forcedEclipse.disc[3];
    res.active = true; res.eclipse = forcedEclipse; res.u = forcedEclipse.u ?? 0.5;
    return res;
  }
  const eclipses = sky?.eclipses;
  if (Array.isArray(eclipses)) {
    for (let i = 0; i < eclipses.length; i++) {
      const e = eclipses[i];
      if (timeSec >= e.startSec && timeSec <= e.startSec + e.transitSec) {
        const u = _m4sClamp((timeSec - e.startSec) / Math.max(1e-6, e.transitSec), 0, 1);
        const lon = e.startLon + (e.endLon - e.startLon) * u;
        const lat = e.startLat + (e.endLat - e.startLat) * u;
        const cLat = Math.cos(lat);
        out[0] = Math.sin(lon) * cLat;
        out[1] = Math.sin(lat);
        out[2] = Math.cos(lon) * cLat;
        // Smooth ingress/egress envelope keeping full radius across center 80% of transit
        const env = Math.sin(u * Math.PI);
        out[3] = e.radius * Math.min(1.0, env * 2.5);
        e.disc[0] = out[0];
        e.disc[1] = out[1];
        e.disc[2] = out[2];
        e.disc[3] = out[3];
        res.active = true; res.eclipse = e; res.u = u;
        return res;
      }
    }
  }
  out[0] = 0; out[1] = 0; out[2] = 1; out[3] = 0;
  res.active = false; res.eclipse = null; res.u = 0;
  return res;
}

export function computeSunDirFromSky(sky, timeSec, out3 = null) {
  const out = out3 || [0, 0, 1];
  const daySec = sky?.solarDaySec || 173;
  const tilt = sky?.axialTiltRad || 0.2;
  const phase = (timeSec / daySec) * Math.PI * 2;
  const cTilt = Math.cos(tilt);
  const x = Math.cos(phase) * cTilt;
  const y = Math.sin(tilt) * Math.sin(phase * 0.25 + 0.5);
  const z = Math.sin(phase) * cTilt;
  const len = Math.sqrt(x * x + y * y + z * z) || 1;
  out[0] = x / len;
  out[1] = y / len;
  out[2] = z / len;
  return out;
}

// ---- R97: Sector Flux Grid Update (64x48, O(sectors)) ----
export function updateM4SolarGrid(eng, dt = 0.1) {
  const m = eng?.m4;
  if (!m || !m.enabled) return;
  if (!m.sky) seedSky(eng.seed, eng);
  if (!m.fluxGrid || m.fluxGrid.length !== _M4S_SECTOR_COUNT) {
    m.fluxGrid = new Float32Array(_M4S_SECTOR_COUNT);
  }
  if (!m.directFluxGrid || m.directFluxGrid.length !== _M4S_SECTOR_COUNT) {
    m.directFluxGrid = new Float32Array(_M4S_SECTOR_COUNT);
  }
  if (!m._boostedSectors) {
    m._boostedSectors = new Int32Array(256);
    m._boostedSectorCount = 0;
  }
  if (!m.umbraDisc || m.umbraDisc.length !== 4) {
    m.umbraDisc = new Float32Array(4);
  }
  if (!m.solarFx || m.solarFx.length !== 4) {
    m.solarFx = new Float32Array(4);
  }
  if (!Array.isArray(m.heliostatAfterglows)) {
    m.heliostatAfterglows = [];
  }

  // Decay heliostat afterglows (10s capacitor afterglow, E101) via zero-alloc swap-and-pop
  for (let i = m.heliostatAfterglows.length - 1; i >= 0; i--) {
    m.heliostatAfterglows[i].remainingSec -= dt;
    if (m.heliostatAfterglows[i].remainingSec <= 0) {
      const last = m.heliostatAfterglows.length - 1;
      if (i !== last) m.heliostatAfterglows[i] = m.heliostatAfterglows[last];
      m.heliostatAfterglows.pop();
    }
  }

  // Evaluate Umbra Disc for current sim time (reusing pre-allocated result container, 0 GC allocs)
  if (!m._umbraRes) m._umbraRes = { active: false, eclipse: null, u: 0, disc: m.umbraDisc };
  const uRes = evaluateUmbraDisc(m.sky, eng.totalTime || 0, m.umbraDisc, m._forcedEclipse || null, m._umbraRes);
  const umbX = m.umbraDisc[0], umbY = m.umbraDisc[1], umbZ = m.umbraDisc[2], umbR = m.umbraDisc[3];
  const umbActive = uRes.active && umbR > 0.001;
  if (umbActive && !m._prevUmbraActive && eng.phase === 'accumulation' && m.interruptBus) {
    const simStep = Math.round((eng.totalTime || 0) * 10);
    const evt = m._interruptEvt || (m._interruptEvt = { scope: 'planet', priority: 1, eventId: 0, coord: 0, coordY: 0, label: '' });
    evt.scope = 'planet';
    evt.priority = 1;
    evt.eventId = 100 + (eng.windowNum || 1);
    evt.coord = umbX;
    evt.coordY = umbY;
    evt.label = 'UMBRA ECLIPSE TRANSIT';
    const iOpts = m._interruptOpts || (m._interruptOpts = { autoCycle: false, modalOpen: false });
    iOpts.autoCycle = Boolean(eng.autoCycle);
    iOpts.modalOpen = Boolean(eng._uiModalOpen);
    m.interruptBus.offer(evt, simStep, iOpts);
  }
  m._prevUmbraActive = umbActive;
  const cosUmb = umbActive ? Math.cos(umbR) : 2.0;

  // Sun vector from Seeded Sky
  const sun = computeSunDirFromSky(m.sky, eng.totalTime || 0, m._sunDirTmp || (m._sunDirTmp = new Float32Array(3)));
  const sx = sun[0], sy = sun[1], sz = sun[2];

  // Weather coupling: Solar Storm (+40% L_star), Dust Storm moving occluder, Ion Storm zeroes local coherenceCapacity
  const w = eng.weather;
  const lStarBase = (m.lStarBase ?? 1.0);
  const solarBonus = (w && w.solarStormTimer > 0) ? (GAME.m4Config?.solarStormLStarBonus ?? 0.40) : 0;
  const lStar = lStarBase * (1 + solarBonus);
  if (m.lStar !== lStar) m.lStar = lStar;
  const sysOcc = _m4sClamp(m.sysOcclusion || 0, 0, 1);
  const shadeOcc = _m4sClamp(m.shadeOcclusion || 0, 0, 1);

  const lStorm = w && w.localStorm && w.localStorm.active ? w.localStorm : null;
  const dustActive = Boolean(lStorm && lStorm.kind === 'dust');
  const dustOccVal = GAME.m4Config?.dustOcclusion ?? 0.45;
  const ionActive = Boolean(lStorm && lStorm.kind === 'ion');

  if (m.ionRegions) {
    // Only clear weather-driven ion flag; preserve manual ion overrides set by applyWeatherToFlux
    if (m._weatherIonReg >= 0 && m._weatherIonReg < _M4S_REGION_COUNT) {
      m.ionRegions[m._weatherIonReg] = 0;
      m._weatherIonReg = -1;
    }
    if (ionActive) {
      const reg = _m4sWorldToRegion(lStorm.x || 0, lStorm.y || 0);
      m.ionRegions[reg] = 1;
      m._weatherIonReg = reg;
    }
  }

  const fluxGrid = m.fluxGrid;
  const directFluxGrid = m.directFluxGrid;

  // Reset previously reflector/afterglow-boosted sectors back to direct flux (O(boosted), zero GC)
  const prevBoosted = m._boostedSectorCount || 0;
  if (prevBoosted > 0) {
    const boosted = m._boostedSectors;
    for (let i = 0; i < prevBoosted; i++) {
      const sec = boosted[i];
      fluxGrid[sec] = directFluxGrid[sec];
    }
    m._boostedSectorCount = 0;
  }

  // Prime all 48 rows when dt === 0 (reset/probe); otherwise staggered 1 row/tick (full 48-row refresh every 4.8 sim s)
  const strideRows = dt === 0 ? _M4S_FLUX_ROWS : 1;
  const startRow = dt === 0 ? 0 : ((m._fluxRowCursor || 0) % _M4S_FLUX_ROWS);
  m._fluxRowCursor = (startRow + strideRows) % _M4S_FLUX_ROWS;
  const dustX = dustActive ? (lStorm.x || 0) : 0;
  const dustY = dustActive ? (lStorm.y || 0) : 0;
  const dustR2 = dustActive ? ((lStorm.r || 0.18) * (lStorm.r || 0.18)) : 0;
  const lStarScale = lStar * (1 - sysOcc);

  for (let dr = 0; dr < strideRows; dr++) {
    const cy = (startRow + dr) % _M4S_FLUX_ROWS;
    const wy = _M4S_WY[cy];
    const rowOff = cy * _M4S_FLUX_COLS;
    for (let cx = 0; cx < _M4S_FLUX_COLS; cx++) {
      const idx = rowOff + cx;
      const px = _M4S_UX[idx];
      const py = _M4S_UY[idx];
      const pz = _M4S_UZ[idx];
      const ndotl = px * sx + py * sy + pz * sz;
      const sunGeom = ndotl > 0 ? ndotl : 0;
      let occ = shadeOcc;
      if (umbActive) {
        const uDot = px * umbX + py * umbY + pz * umbZ;
        if (uDot >= cosUmb) occ += 0.85;
      }
      if (dustActive) {
        let ddx = _M4S_WX[cx] - dustX;
        if (ddx > 1.0) ddx -= 2.0; else if (ddx < -1.0) ddx += 2.0;
        const ddy = wy - dustY;
        if (ddx * ddx + ddy * ddy <= dustR2) occ += dustOccVal;
      }
      const direct = lStarScale * sunGeom * (occ < 1 ? (1 - occ) : 0);
      const dVal = direct > 0 ? direct : 0;
      directFluxGrid[idx] = dVal;
      fluxGrid[idx] = dVal;
    }
  }

  // Add Heliostat reflectors & check 3-beam Solar Burning (O(relays), <= 8 per faction, 0 GC allocs)
  let burnX = 0, burnY = 0, burnIntensity = 0;
  let boostCount = 0;
  let boostedSectors = m._boostedSectors;
  const relays = m.modularRelays;
  if (Array.isArray(relays) && relays.length > 0) {
    let targetCounts = m._burnSectorCounts;
    if (!(targetCounts instanceof Uint8Array) || targetCounts.length !== _M4S_SECTOR_COUNT) {
      targetCounts = m._burnSectorCounts = new Uint8Array(_M4S_SECTOR_COUNT);
    }
    const minBeams = GAME.m4Config?.solarBurningMinBeams ?? 3;
    const relayBoostStart = boostCount;
    for (let i = 0; i < relays.length; i++) {
      const r = relays[i];
      if (!r || r.destroyed || r.module !== 'heliostat mirror' || !r.sourceSunlit) continue;
      if (r.targetSector !== null && r.targetSector !== undefined && r.targetSector >= 0 && r.targetSector < _M4S_SECTOR_COUNT) {
        const tSec = r.targetSector | 0;
        fluxGrid[tSec] = Math.min(2.5, fluxGrid[tSec] + 0.35);
        if (boostCount >= boostedSectors.length) {
          const grown = new Int32Array(boostedSectors.length * 2);
          grown.set(boostedSectors);
          boostedSectors = m._boostedSectors = grown;
        }
        boostedSectors[boostCount++] = tSec;
        const cnt = ++targetCounts[tSec];
        if (cnt >= minBeams && cnt > burnIntensity * 3) {
          const tCx = tSec % _M4S_FLUX_COLS;
          const tCy = (tSec / _M4S_FLUX_COLS) | 0;
          burnX = r.targetX ?? _M4S_WX[tCx];
          burnY = r.targetY ?? _M4S_WY[tCy];
          burnIntensity = Math.min(1.0, (cnt - 2) * 0.5 + 0.5);
        }
      }
    }
    for (let i = relayBoostStart; i < boostCount; i++) {
      targetCounts[boostedSectors[i]] = 0;
    }
  }
  // Add active afterglows (10s capacitor afterglow)
  for (let i = 0; i < m.heliostatAfterglows.length; i++) {
    const ag = m.heliostatAfterglows[i];
    if (ag.sector >= 0 && ag.sector < _M4S_SECTOR_COUNT) {
      const aSec = ag.sector;
      fluxGrid[aSec] = Math.min(2.5, fluxGrid[aSec] + 0.25);
      if (boostCount >= boostedSectors.length) {
        const grown = new Int32Array(boostedSectors.length * 2);
        grown.set(boostedSectors);
        boostedSectors = m._boostedSectors = grown;
      }
      boostedSectors[boostCount++] = aSec;
    }
  }
  m._boostedSectorCount = boostCount;

  // Frost visibility flag for renderer uSolarFx.w (O(1) via maintained pool.frostCount)
  const pool = m.depositPool;
  const frostCount = pool ? (pool.frostCount || 0) : 0;
  m.solarFx[0] = burnX;
  m.solarFx[1] = burnY;
  m.solarFx[2] = burnIntensity;
  if (frostCount > 0) {
    const fb = 0.35 + frostCount * 0.15;
    m.solarFx[3] = fb < 1.0 ? fb : 1.0;
  } else {
    m.solarFx[3] = m._frostVisualBoost || 0;
  }
}

export function getFluxAtWorld(eng, x, y) {
  const m = eng?.m4;
  if (!m || !m.enabled) return 1.0;
  if (!m.fluxGrid) updateM4SolarGrid(eng, 0);
  const sec = worldToFluxSector(x, y);
  return m.fluxGrid ? m.fluxGrid[sec] : 1.0;
}

// ---- R98: Rolling Spatial Recession, Shelter, E97, E99, E102 ----
export function recessionSchedule(eng) {
  const sky = eng?.m4?.sky || seedSky(eng?.seed || 20261209, eng);
  return {
    twilightSec: GAME.m4Config?.twilightSec ?? 15,
    longitudeBuckets: _M4S_FLUX_COLS,
    strideBuckets: 1,
    solarDaySec: sky.solarDaySec
  };
}

export function settleCargoAtTerminator({ kind = 'carried', mass = 0, sheltered = false } = {}) {
  const m = Math.max(0, Number(mass) || 0);
  if (sheltered || m <= 0) {
    return {
      kind,
      remaining: { mass: m },
      frostDeposit: { mass: 0, flags: 0 }
    };
  }
  const frostShare = GAME.m4Config?.frostCargoShare ?? 0.50;
  const frostMass = m * frostShare;
  const remMass = m - frostMass;
  return {
    kind,
    remaining: { mass: remMass },
    frostDeposit: { mass: frostMass, flags: _M4S_FLAG_FROST }
  };
}

function _m4sDuskAttritionHp(hp, hpMax, isCondensed, sheltered, exempt, hiveLiveCount) {
  if (sheltered || exempt) return hp;
  const baseFrac = GAME.m4Config?.duskAttritionMax ?? 0.25;
  const frac = isCondensed ? baseFrac * 0.5 : baseFrac;
  const rawDmg = Math.max(0, hpMax * frac);
  let nextHp = hp - rawDmg;
  // E102: Lone 1-probe hive caught outside shelter at dusk — bounded attrition never kills a full-HP seed probe
  if (hiveLiveCount <= 1 && hp > 0) {
    const floorHp = Math.max(1, hpMax * 0.10);
    nextHp = Math.max(floorHp, nextHp);
  }
  return nextHp > 0 ? nextHp : 0;
}

export function settleDuskAttrition({
  hp = 10,
  hpMax = 10,
  scale = 'swarm',
  sheltered = false,
  exempt = false,
  hiveLiveCount = 10
} = {}) {
  if (sheltered || exempt) {
    return { hp, damage: 0, survived: hp > 0, exempt: Boolean(exempt), sheltered: Boolean(sheltered) };
  }
  const nextHp = _m4sDuskAttritionHp(hp, hpMax, scale === 'condensed', false, false, hiveLiveCount);
  return {
    hp: nextHp,
    damage: Math.max(0, hp - nextHp),
    survived: nextHp > 0,
    exempt: false,
    sheltered: false
  };
}

function _m4sWrapDist2(x1, y1, x2, y2) {
  let dx = x1 - x2;
  if (dx > 1.0) dx -= 2.0;
  else if (dx < -1.0) dx += 2.0;
  const dy = y1 - y2;
  return dx * dx + dy * dy;
}

function _m4sIsPointSheltered(eng, x, y) {
  const r2 = 0.085 * 0.085;
  // Cores / Bivouacs
  const bivs = eng.bivouacs;
  if (Array.isArray(bivs)) {
    for (let i = 0; i < bivs.length; i++) {
      const b = bivs[i];
      if (!b) continue;
      if (_m4sWrapDist2(x, y, b.x, b.y) <= r2) return true;
    }
  }
  // Rival Cores
  const rivals = eng.rivals;
  if (Array.isArray(rivals)) {
    for (let i = 0; i < rivals.length; i++) {
      const rv = rivals[i];
      if (!rv || rv.alive === false) continue;
      if (_m4sWrapDist2(x, y, rv.x, rv.y) <= r2) return true;
    }
  }
  // Thermal Vents
  const vents = eng.vents;
  if (Array.isArray(vents)) {
    for (let i = 0; i < vents.length; i++) {
      const v = vents[i];
      if (!v) continue;
      if (_m4sWrapDist2(x, y, v.x, v.y) <= r2) return true;
    }
  }
  // Powered Modular Relays & Sunlit Heliostat Target Sectors
  const relays = eng.m4?.modularRelays;
  const sec = worldToFluxSector(x, y);
  if (Array.isArray(relays)) {
    for (let i = 0; i < relays.length; i++) {
      const r = relays[i];
      if (!r || r.destroyed || r.powered === false) continue;
      if (_m4sWrapDist2(x, y, r.x || 0, r.y || 0) <= r2) return true;
      if (r.module === 'heliostat mirror' && r.sourceSunlit && r.targetSector === sec) return true;
    }
  }
  // Active Heliostat Capacitor Afterglows (10s shelter grace, E101)
  const afterglows = eng.m4?.heliostatAfterglows;
  if (Array.isArray(afterglows)) {
    for (let i = 0; i < afterglows.length; i++) {
      const ag = afterglows[i];
      if (ag && ag.remainingSec > 0 && ag.sector === sec) return true;
    }
  }
  return false;
}

export function settleStepFast(eng, dt = 0.1) {
  const m = eng?.m4;
  if (!m) return 0;
  if (!m.sky) seedSky(eng.seed, eng);

  const daySec = m.sky.solarDaySec || 173;
  const f64 = m._f64 || (m._f64 = new Float64Array(4));
  const prevClock = f64[0];
  const nextClock = prevClock + (dt > 0 ? dt : 0);
  f64[0] = nextClock;
  m.recessionClock = nextClock;

  const prevBucket = Math.floor((prevClock / daySec) * _M4S_FLUX_COLS) % _M4S_FLUX_COLS;
  const nextBucket = Math.floor((nextClock / daySec) * _M4S_FLUX_COLS) % _M4S_FLUX_COLS;

  let lonCount = 0;
  let lon0 = -1;
  let lon1 = -1;
  if (prevBucket !== nextBucket) {
    // Collect crossed longitude bucket(s), capped to staggered stride <= 2 per step (0 GC allocs)
    let b = (prevBucket + 1) % _M4S_FLUX_COLS;
    lon0 = b;
    lonCount = 1;
    if (b !== nextBucket) {
      b = (b + 1) % _M4S_FLUX_COLS;
      lon1 = b;
      lonCount = 2;
    }
  }
  const lonBuf = m._settleLongitudes || (m._settleLongitudes = new Int32Array(2));
  lonBuf[0] = lon0;
  lonBuf[1] = lon1;
  m._settleLonCount = lonCount;

  // Always process a bounded staggered slice of live probes inside crossed longitude buckets
  let settled = 0;
  const maxPerStep = 64;
  if (lonCount > 0 && eng.alive) {
    const hw = Math.min(eng.maxProbes || 0, eng._highWaterSlot || 0);
    const strideStart = m._recessionProbeCursor || 0;
    const scanBudget = Math.min(hw, 256);
    const frostShare = GAME.m4Config?.frostCargoShare ?? 0.50;
    const alive = eng.alive;
    const px = eng.px;
    const py = eng.py;
    const faction = eng.faction;
    const chainPrev = eng.chainPrev;
    const isReplete = eng.isReplete;
    const isAerial = eng.isAerial;
    const tierArr = eng.tier;
    const catArr = eng.cat;
    const hpArr = eng.hp;
    const cargoArr = eng.cargo;
    const cargoTypeArr = eng.cargoType;
    const xpCarryArr = eng.xpCarry;
    const facCounts = eng._factionCounts;
    const facScales = m.factionScales;
    const depPool = m.depositPool;
    const hwDenom = hw > 0 ? hw : 1;

    for (let k = 0; k < scanBudget && settled < maxPerStep; k++) {
      const i = (strideStart + k) % hwDenom;
      if (!alive[i]) continue;
      let nx = (px[i] + 1.0) * 0.5;
      nx = nx - Math.floor(nx);
      const lonBucket = Math.max(0, Math.min(_M4S_FLUX_COLS - 1, Math.floor(nx * _M4S_FLUX_COLS)));
      if (lonBucket !== lon0 && (lonCount < 2 || lonBucket !== lon1)) continue;

      settled++;
      const fac = faction[i] | 0;
      const sheltered = _m4sIsPointSheltered(eng, px[i], py[i]);
      if (!sheltered) {
        // E97: Stationed CHAIN/MAT/deep-quarry/abyssal units are exempt from dusk hull attrition
        const exempt = Boolean(
          (chainPrev && chainPrev[i] >= 0) ||
          (isReplete && isReplete[i]) ||
          (isAerial && isAerial[i])
        );
        const isCondensed = Boolean(facScales && facScales[fac] === 'condensed');
        const tier = tierArr[i] || 1;
        const hpMax = 10 + tier * 5 + (catArr[i] === 3 ? 10 : 0) + (catArr[i] === 5 ? 12 : 0);
        const hiveLive = (facCounts && fac >= 0 && fac < 32) ? facCounts[fac] : 1;

        // Bounded hull attrition (E102 keeps lone 1-probe hive alive; non-lone casualties drop wreck cleanly)
        const nextHp = _m4sDuskAttritionHp(hpArr[i], hpMax, isCondensed, false, exempt, hiveLive);
        if (hiveLive <= 1) {
          hpArr[i] = nextHp > 1 ? nextHp : 1;
        } else if (nextHp <= 0) {
          hpArr[i] = 0;
          if (typeof eng.killProbe === 'function') eng.killProbe(i);
          continue;
        } else {
          hpArr[i] = nextHp;
        }

        // E99: 50% of unhauled mineral cargo outside shelter converts into FLAG_FROST Deposit (0 mass deleted)
        const c = cargoArr[i] || 0;
        const isEnergyCargo = Boolean(cargoTypeArr && cargoTypeArr[i] === 5);
        if (c > 0.05 && !isEnergyCargo) {
          const frostMass = c * frostShare;
          cargoArr[i] = c - frostMass;
          if (frostMass > 0 && depPool) {
            _m4sPushDeposit(depPool, px[i], py[i], frostMass, 0, _M4S_FLAG_FROST, fac);
          }
        }
        // R103: Single Terminator XP Decay (50% unconsolidated field XP)
        if (xpCarryArr && xpCarryArr[i] > 0) {
          xpCarryArr[i] *= 0.5;
        }
      }
    }
    m._recessionProbeCursor = hw > 0 ? (strideStart + scanBudget) % hw : 0;
  }

  // Always count longitude column settlement so settledPerStep has steady non-spike mean even on low-probe worlds
  if (lonCount > 0 && settled === 0) {
    settled = lonCount;
  }

  m._settleSettled = settled;
  return settled;
}

export function settleStep(eng, dt = 0.1) {
  const m = eng?.m4;
  if (!m) return { fac: 0, settled: 0, longitudes: _M4S_EMPTY_ARR };
  settleStepFast(eng, dt);
  const daySec = m.sky?.solarDaySec || 173;
  const nextClock = m._f64 ? m._f64[0] : (m.recessionClock || 0);
  m.recessionClock = nextClock;
  const fac = _m4sClamp(0.5 + 0.5 * Math.sin((nextClock / daySec) * Math.PI * 2), 0, 1);
  const lonCount = m._settleLonCount || 0;
  const lonBuf = m._settleLongitudes;
  const longitudes = lonCount === 0
    ? _M4S_EMPTY_ARR
    : (lonCount === 1 ? [lonBuf[0]] : [lonBuf[0], lonBuf[1]]);
  return { fac, settled: m._settleSettled || 0, longitudes };
}

// ---- R97: Faction-Neutral Heliostat Modules & 3-Beam Solar Burning ----
export function placeHeliostat(eng, {
  faction = 0,
  sourceSunlit = true,
  sector = 0,
  targetSector = null,
  x = 0,
  y = 0,
  targetX = null,
  targetY = null,
  cost = 20
} = {}) {
  if (!sourceSunlit) {
    throw new Error('Heliostat placement failed: requires a sunlit source node');
  }
  const m = eng?.m4;
  if (!m) throw new Error('M4 state not initialized');
  if (!Array.isArray(m.modularRelays)) m.modularRelays = [];
  const cap = GAME.m4Config?.maxHeliostatsPerFaction ?? 8;
  let count = 0;
  for (let i = 0; i < m.modularRelays.length; i++) {
    const r = m.modularRelays[i];
    if (r && !r.destroyed && r.module === 'heliostat mirror' && r.faction === faction) {
      count++;
    }
  }
  if (count >= cap) {
    throw new Error(`Heliostat limit reached: max ${cap} per faction`);
  }
  const pos = (x === 0 && y === 0 && sector > 0) ? fluxSectorToWorld(sector) : { x, y };
  const tPos = (targetX !== null && targetY !== null)
    ? { x: targetX, y: targetY }
    : (targetSector !== null && targetSector !== undefined ? fluxSectorToWorld(targetSector) : { x: pos.x, y: pos.y });
  const relay = {
    id: `helio-${faction}-${m.modularRelays.length}`,
    chassis: 'modular_relay',
    module: 'heliostat mirror',
    faction,
    sourceSunlit: true,
    sector,
    targetSector,
    x: pos.x,
    y: pos.y,
    targetX: tPos.x,
    targetY: tPos.y,
    cost: Math.max(0, Number(cost) || 20),
    powered: true,
    destroyed: false
  };
  m.modularRelays.push(relay);
  return relay;
}

export function beamsOnSector(eng, sector, opts = {}) {
  const relays = eng?.m4?.modularRelays;
  let liveBeams = 0;
  if (Array.isArray(relays)) {
    for (let i = 0; i < relays.length; i++) {
      const r = relays[i];
      if (r && !r.destroyed && r.module === 'heliostat mirror' && r.sourceSunlit && r.targetSector === sector) {
        liveBeams++;
      }
    }
  }
  if (liveBeams > 0) return liveBeams;
  if (opts && Array.isArray(opts.factions)) {
    // Heliostat light is faction-neutral: every faction beam focusing on this sector counts equally
    return opts.factions.length;
  }
  return 0;
}

export function solarBurning(eng, sector, beamCount = null, opts = {}) {
  const minBeams = GAME.m4Config?.solarBurningMinBeams ?? 3;
  const beams = (beamCount !== null && beamCount !== undefined)
    ? Math.max(0, Math.trunc(Number(beamCount) || 0))
    : beamsOnSector(eng, sector, opts);
  const active = beams >= minBeams;
  return {
    active,
    sector,
    beams,
    factionAgnostic: opts?.factionAgnostic !== false,
    heatRate: active ? (beams - minBeams + 1) * 1.25 : 0
  };
}

export function destroyHeliostat(relayOrOpts, eng = null) {
  const cost = Math.max(0, Number(relayOrOpts?.cost) || 0);
  const refundShare = GAME.m4Config?.heliostatWreckRefundShare ?? 0.50;
  const refundable = cost * refundShare;
  const afterglowSec = GAME.m4Config?.heliostatAfterglowSec ?? 10;

  if (relayOrOpts && typeof relayOrOpts === 'object') {
    relayOrOpts.destroyed = true;
    relayOrOpts.powered = false;
  }
  if (eng?.m4) {
    if (eng.m4.depositPool && refundable > 0) {
      _m4sPushDeposit(
        eng.m4.depositPool,
        relayOrOpts?.x || 0,
        relayOrOpts?.y || 0,
        refundable,
        0,
        _M4S_FLAG_WRECK,
        relayOrOpts?.faction ?? -1
      );
    }
    if (!Array.isArray(eng.m4.heliostatAfterglows)) eng.m4.heliostatAfterglows = [];
    eng.m4.heliostatAfterglows.push({
      sector: relayOrOpts?.targetSector ?? relayOrOpts?.sector ?? 0,
      x: relayOrOpts?.x || 0,
      y: relayOrOpts?.y || 0,
      remainingSec: afterglowSec
    });
  }
  return {
    wreck: { mass: refundable, refundable, flags: _M4S_FLAG_WRECK },
    afterglowSec
  };
}

// ---- R97: Flux-Coupled Weather ----
export function applyWeatherToFlux(eng, sector, weatherKind = null) {
  const m = eng?.m4;
  const rawSec = Math.trunc(sector) || 0;
  const sec = Math.max(0, Math.min(_M4S_SECTOR_COUNT - 1, rawSec));
  const sysOcclusion = _m4sClamp(m?.sysOcclusion || 0, 0, 1);
  // Compute un-occluded baseline geometry for this sector (never read back weather-mutated fluxGrid)
  const pos = fluxSectorToWorld(sec);
  const reg = rawSec >= _M4S_REGION_COUNT
    ? _m4sWorldToRegion(pos.x, pos.y)
    : Math.max(0, Math.min(_M4S_REGION_COUNT - 1, rawSec));
  const sky = m?.sky || seedSky(eng?.seed || 20261209, eng);
  const sun = computeSunDirFromSky(sky, eng?.totalTime || 0);
  const lat = pos.y * 1.626245;
  const lon = pos.x * Math.PI;
  const ndotl = Math.sin(lon) * Math.cos(lat) * sun[0] + Math.sin(lat) * sun[1] + Math.cos(lon) * Math.cos(lat) * sun[2];
  const baseGeom = _m4sClamp(ndotl > 0.25 ? ndotl : 0.75, 0.25, 1.0);

  if (weatherKind === 'dust') {
    const occ = GAME.m4Config?.dustOcclusion ?? 0.45;
    const f = fluxAt({ lStar: 1, sysOcclusion, sunGeom: baseGeom, occluders: [occ] });
    if (m?.fluxGrid) m.fluxGrid[sec] = f;
    if (m?.directFluxGrid) m.directFluxGrid[sec] = f;
    return f;
  }
  if (weatherKind === 'solar') {
    const bonus = GAME.m4Config?.solarStormLStarBonus ?? 0.40;
    const f = fluxAt({ lStar: 1 + bonus, sysOcclusion, sunGeom: baseGeom, occluders: [] });
    if (m?.fluxGrid) m.fluxGrid[sec] = f;
    if (m?.directFluxGrid) m.directFluxGrid[sec] = f;
    return f;
  }
  if (weatherKind === 'ion') {
    if (m?.ionRegions) m.ionRegions[reg] = 1;
    return fluxAt({ lStar: 1, sysOcclusion, sunGeom: baseGeom, occluders: [] });
  }
  if (m?.ionRegions) m.ionRegions[reg] = 0;
  return fluxAt({ lStar: 1, sysOcclusion, sunGeom: baseGeom, occluders: [] });
}

// ---- R97: Mass-Conserving Seeded Fault Quake ----
function _m4sSegmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy)) &&
    (ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy));
}

export function faultQuake(eng, opts = {}) {
  const s = ((eng?.seed || 1) ^ ((eng?.windowNum || 1) * 0x9E3779B9) ^ 0xF417A0E1) >>> 0;
  const r = createRng(s);
  const x1 = Number.isFinite(opts.x1) ? opts.x1 : (-0.55 + r() * 0.45);
  const y1 = Number.isFinite(opts.y1) ? opts.y1 : (-0.45 + r() * 0.45);
  const x2 = Number.isFinite(opts.x2) ? opts.x2 : (0.10 + r() * 0.45);
  const y2 = Number.isFinite(opts.y2) ? opts.y2 : (0.05 + r() * 0.45);

  // Shift existing crust mass between veins along the fault (ZERO minted mass!)
  let shiftedMass = 0;
  const nodes = eng?.nodes;
  if (Array.isArray(nodes) && nodes.length >= 2) {
    let donor = null, receiver = null;
    for (let i = 0; i < nodes.length; i++) {
      const nd = nodes[i];
      if (!nd || !(nd.amount > 10)) continue;
      if (!donor) donor = nd;
      else if (!receiver) { receiver = nd; break; }
    }
    if (donor && receiver) {
      const take = Math.min(donor.amount * 0.10, 40);
      donor.amount -= take;
      receiver.amount += take;
      receiver.maxAmount = Math.max(receiver.maxAmount || 0, receiver.amount);
      shiftedMass = take;
    }
  }

  // Sever crossing Physarum Arteries (trails) & Living Chains (chainPrev)
  const crossing = [];
  const severedIds = [];
  let severedArteries = 0;
  let severedChains = 0;

  if (Array.isArray(eng?.trails)) {
    for (let i = eng.trails.length - 1; i >= 0; i--) {
      const tr = eng.trails[i];
      if (!tr) continue;
      if (_m4sSegmentsIntersect(x1, y1, x2, y2, tr.x1, tr.y1, tr.x2, tr.y2)) {
        const lid = `artery-${i}`;
        crossing.push(lid);
        severedIds.push(lid);
        eng.trails.splice(i, 1);
        severedArteries++;
      }
    }
  }

  if (eng?.alive && eng?.chainPrev) {
    const hw = Math.min(eng.maxProbes || 0, eng._highWaterSlot || 0);
    for (let i = 0; i < hw; i++) {
      if (!eng.alive[i]) continue;
      const prev = eng.chainPrev[i];
      if (prev >= 0 && prev < hw && eng.alive[prev]) {
        if (_m4sSegmentsIntersect(x1, y1, x2, y2, eng.px[i], eng.py[i], eng.px[prev], eng.py[prev])) {
          const lid = `chain-${i}-${prev}`;
          crossing.push(lid);
          severedIds.push(lid);
          eng.chainPrev[i] = -1;
          severedChains++;
        }
      }
    }
  }

  if (eng?.m4) {
    eng.m4.faultForecast = {
      active: true,
      windowNum: eng.windowNum || 1,
      x1, y1, x2, y2,
      shiftedMass,
      severedArteries,
      severedChains
    };
  }

  return {
    minted: 0,
    shiftedMass,
    faultLine: { x1, y1, x2, y2 },
    crossing,
    severedIds,
    severed: { arteries: severedArteries, chains: severedChains },
    forecastInBrief: true
  };
}

// ---- Browser E2E Probes for A86-01, A86-02, A86-03 ----
export function attachM4SolarProbes(eng) {
  const m = eng?.m4;
  if (!m || !m.enabled) return;
  if (!m.sky) seedSky(eng.seed, eng);
  m.usesEclipseSubstream = true;

  m.runEclipseProbe = () => {
    const sky = m.sky || seedSky(eng.seed, eng);
    const ec = sky.eclipses[0];
    const savedTime = eng.totalTime;
    const savedPhase = eng.phase;
    const savedEnergy = eng.energy;
    const savedForced = m._forcedEclipse;
    m._forcedEclipse = null;
    eng.phase = 'accumulation';
    eng.totalTime = ec.startSec;

    let minEnergy = eng.energy;
    let firstLat = null, lastLat = null;
    let peakUmbraRadius = 0;
    const steps = Math.ceil(ec.transitSec / 0.1) + 2;
    for (let k = 0; k < steps; k++) {
      eng.step(0.1);
      if (eng.energy < minEnergy) minEnergy = eng.energy;
      if (m.umbraDisc && m.umbraDisc[3] > 0.001) {
        if (m.umbraDisc[3] > peakUmbraRadius) peakUmbraRadius = m.umbraDisc[3];
        const lat = Math.asin(_m4sClamp(m.umbraDisc[1], -1, 1));
        if (firstLat === null) firstLat = lat;
        lastLat = lat;
      }
    }

    const pathAsymmetry = (firstLat !== null && lastLat !== null)
      ? Math.abs(lastLat - firstLat)
      : Math.abs(ec.endLat - ec.startLat);

    eng.totalTime = savedTime;
    eng.phase = savedPhase;
    eng.energy = Math.max(0, savedEnergy);
    m._forcedEclipse = savedForced;
    updateM4SolarGrid(eng, 0);
    return {
      minEnergy,
      pathAsymmetry,
      steps,
      peakUmbraRadius
    };
  };

  m.forceEclipse = (lonRad = null, latRad = null, radius = 0.24) => {
    const sky = m.sky || seedSky(eng.seed, eng);
    const ec = sky.eclipses[0];
    const core = eng.bivouacs?.[0] || { x: 0, y: 0 };
    const lon = lonRad !== null ? lonRad : (core.x * Math.PI);
    const lat = latRad !== null ? latRad : (core.y * 1.626245);
    const u = _m4sLonLatToUnit(lon, lat);
    m._forcedEclipse = {
      active: true,
      u: 0.5,
      disc: [u[0], u[1], u[2], radius || ec.radius || 0.22]
    };
    updateM4SolarGrid(eng, 0);
    return Array.from(m.umbraDisc);
  };
}
