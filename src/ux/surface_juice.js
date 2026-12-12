// M2.5 M4 (Wave A5.3d) R92 Pre-Space Surface Wonders, Corner PiP Mini-Globe & Micro-Juice.
// Pure geometry: the renderer pushes the rail, ripples and dust into its existing Line batch #19
// (0 new WebGL draws). The PiP mini-globe and the time-lapse use the Canvas 2D projection below.
import { GAME } from '../catalog.js';
import { M25_FLOW_W, M25_FLOW_H, M25_FLOW_CELLS } from '../sim/m25.js';
import { unpackTerrCell, TL_NONE } from './timelapse.js';
import { flowCellCenter } from './chase_cam.js';

const SJ_LAT_SCALE = (Math.PI * 0.44) / 0.85; // matches renderer worldToUnitSphere latitude scale

// --- Equatorial Mass-Driver Rail (30 deg - 90 deg east) ---
export function railBuilt(engine) {
  const c = engine && engine.m2 && engine.m2.convergence;
  const r = c && c.massDriverRing;
  return Boolean(r && r.built && !r.destroyed && r.hp > 0);
}

// World-space segments [x0, y0, x1, y1] along the equator. World x = lon / 180 deg.
export function railSegments() {
  const j = GAME.m25Ux.juice;
  const lon0 = j.railLonDeg[0] / 180;
  const lon1 = j.railLonDeg[1] / 180;
  const n = Math.max(1, j.railSegs | 0);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push([lon0 + (lon1 - lon0) * (i / n), 0, lon0 + (lon1 - lon0) * ((i + 1) / n), 0]);
  }
  return out;
}

// --- Ping shock-ripples (from ping.placedAt, sim time) ---
export function activeRipples(pings, simTime) {
  const out = [];
  const life = GAME.m25Ux.juice.rippleSec;
  if (!Array.isArray(pings) || !Number.isFinite(simTime)) return out;
  for (let i = 0; i < pings.length && out.length < 8; i++) {
    const p = pings[i];
    if (!p || !Number.isFinite(p.placedAt) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const age = simTime - p.placedAt;
    if (age < 0 || age > life) continue;
    const u = age / life;
    out.push({ x: p.x, y: p.y, r: GAME.m25Ux.juice.rippleMaxR * (0.15 + 0.85 * u), alpha: 0.7 * (1 - u) });
  }
  return out;
}

// --- Quarry dust motes: deterministic, deepest pockets first, <= dustMax ---
function hash32(n) {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function quarryDustMotes(quarryDepth, phaseSec = 0, maxN = GAME.m25Ux.juice.dustMax) {
  const out = [];
  if (!quarryDepth || quarryDepth.length < M25_FLOW_CELLS) return out;
  const cells = [];
  for (let c = 0; c < M25_FLOW_CELLS; c++) if (quarryDepth[c] > 0) cells.push(c);
  cells.sort((a, b) => (quarryDepth[b] - quarryDepth[a]) || (a - b));
  const cap = Math.max(0, Math.min(GAME.m25Ux.juice.dustMax, maxN | 0));
  const ph = Number.isFinite(phaseSec) ? phaseSec : 0;
  for (let i = 0; i < cells.length && out.length < cap; i++) {
    const c = cells[i];
    const h = hash32(c);
    const p = flowCellCenter(c);
    const rise = ((ph * 0.35 + (h & 0xff) / 255) % 1);
    out.push({
      x: p.x + (((h >>> 8) & 0xff) / 255 - 0.5) * (2 / M25_FLOW_W) * 0.6,
      y: p.y + (((h >>> 16) & 0xff) / 255 - 0.5) * (1.7 / M25_FLOW_H) * 0.6,
      alt: 0.002 + rise * 0.006,
      alpha: 0.55 * (1 - rise) * Math.min(1, quarryDepth[c] / 6)
    });
  }
  return out;
}

// --- Orthographic globe projection for Canvas 2D (PiP mini-globe and time-lapse) ---
export function projectGlobe(wx, wy, centerWx, cx, cy, radius) {
  const lon = (wx - centerWx) * Math.PI;
  const lat = wy * SJ_LAT_SCALE;
  const cl = Math.cos(lat);
  const z = cl * Math.cos(lon);
  return { x: cx + radius * cl * Math.sin(lon), y: cy - radius * Math.sin(lat), visible: z > 0, z };
}

export const FACTION_RGB = Object.freeze([
  [56, 189, 248], [248, 113, 113], [251, 191, 36], [167, 139, 250],
  [52, 211, 153], [244, 114, 182], [251, 146, 60], [148, 163, 184],
  [45, 212, 191], [217, 70, 239], [132, 204, 22], [234, 179, 8],
  [96, 165, 250], [239, 68, 68], [16, 185, 129], [203, 213, 225]
]);

// Visible dots for one packed frame (64x48 bytes from timelapse.packTerrTex), with a stride for speed.
export function globeDots(packed, centerWx, cx, cy, radius, stride = 2) {
  const out = [];
  if (!packed || packed.length < M25_FLOW_CELLS) return out;
  const st = Math.max(1, stride | 0);
  for (let gy = 0; gy < M25_FLOW_H; gy += st) {
    for (let gx = 0; gx < M25_FLOW_W; gx += st) {
      const c = gy * M25_FLOW_W + gx;
      const b = packed[c];
      if (b === TL_NONE) continue;
      const cell = unpackTerrCell(b);
      const p = flowCellCenter(c);
      const pr = projectGlobe(p.x, p.y, centerWx, cx, cy, radius);
      if (!pr.visible) continue;
      out.push({ x: pr.x, y: pr.y, rgb: FACTION_RGB[cell.owner & 15], a: 0.35 + 0.2 * cell.level });
    }
  }
  return out;
}

// PiP shows when the camera is close in, and never in Theater Mode (E95).
export function pipVisible(zoom, theaterHidden, userPref = 'auto') {
  if (theaterHidden) return false;
  if (userPref === 'off') return false;
  if (userPref === 'on') return true;
  return Number.isFinite(zoom) && zoom < GAME.m25Ux.pip.autoBelowZoom;
}
