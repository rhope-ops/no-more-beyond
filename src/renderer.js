// 100% Pure-Code WebGL2 3D Engine for No More Beyond (Milestone 1 — M2 Deep 3D Overhaul).
// Monolith obsidian-and-bioluminescence visual craft in true Z-buffered 3D (<= 19 WebGL2 draw calls):
// - Massive planetary scale (135x continuous zoom from 180m basin to deep-space Orbit)
// - Deep obsidian displaced 3D icosphere (20,480 tris) + true 3-State RG8 Collapsing Fog of War
// - 13 Z-buffered sculpted 3D monolith meshes (5 probe castes, 3-tier hex Core, counter-rotating
//   3D gyroscope rings & halos, tri-fin Relay, octagonal Cache, 5-spire Crystal/Orbital cluster,
//   volcanic Vent caldera, Salvage Wreck, octahedral Black-Box Beacon)
// - True 3D Replication Assembly (emerging child probe + rotating outcome-colored wireframe cage + tether)
// - Grounded contact AO shadows & permanent strip-mining scar craters
// - Volumetric 3D First Apex golden spotlight column, Priority Ping spires & fxPillars
// - Tactical Lenses (Territory, Attention, Resources), R17 Orbital Mining, R19 Quakes/FX, R20 Limb Pulses

import { TOKENS, VOICE } from './tokens.js';
import { GAME } from './catalog.js';
import {
  CAT_COLLECTOR, CAT_EXPLORER, CAT_LOGISTIC, CAT_SOLDIER, CAT_ARCHITECT, CAT_DIRECTOR,
  OUT_NORMAL, OUT_INSIGHT, OUT_REVELATION, OUT_ANOMALY, OUT_ABERRATION,
  ACT_HARVEST, ACT_SIPHON, ACT_HAUL, ACT_EXPLORE, ACT_FIGHT, ACT_REPLICATE,
  CARGO_ENERGY, CARGO_SALVAGE, createRng
} from './sim.js';
import { SpaceRenderer } from './space_renderer.js';
import { detectHardwareTier, resolveMaxProbes, HW_TIERS } from './hw_probe.js';
import { quantizeConquest, zoomLodTier, lodAllows, LOD_SURFACE, LOD_ORBIT } from './ux/hud_state.js';
import { railBuilt, railSegments, activeRipples, quarryDustMotes } from './ux/surface_juice.js';
import { renderStartScale, readScaleOverride, adaptRenderScaleState } from './ux/render_scale.js';
import { buildProfilerLines, percentilesOf, createSampleRing, pushSample } from './ux/profiler.js';

export const PLANET_DRAW_CAP = 20;
export const SHADER_BUDGET = Object.freeze({
  maxAddedAlu: 64,
  maxAddedFetches: 6,
  maxSunlitLuma: 0.34,
  maxDirtySliceBytes: 655360 // 32,768 probes * 20 B = 640 KB/tick
});

// R67 / E63: 6 Seeded Alien Biomes (8 vec3 slots each: deepWater, shoreSilt, plainCol, highland, alpineCol, accentTint, strataTint, ventGlow)
// Calibrated so sunlit terrain luma stays strictly <= 0.34 while maintaining strong inter-biome RGB delta.
export const BIOME_PALETTES = Object.freeze([
  Object.freeze({
    id: 0,
    name: 'Obsidian & Sulfur Caldera',
    colors: Object.freeze([
      [0.025, 0.024, 0.032], // deepWater
      [0.088, 0.072, 0.038], // shoreSilt
      [0.145, 0.112, 0.044], // plainCol
      [0.195, 0.132, 0.048], // highland
      [0.245, 0.215, 0.185], // alpineCol
      [0.240, 0.085, 0.055], // accentTint (crimson rift)
      [0.265, 0.205, 0.058], // strataTint (sulfur ochre)
      [0.950, 0.560, 0.160]  // ventGlow
    ])
  }),
  Object.freeze({
    id: 1,
    name: 'Rust-Iron Regolith',
    colors: Object.freeze([
      [0.042, 0.018, 0.020], // deepWater
      [0.115, 0.054, 0.038], // shoreSilt
      [0.185, 0.078, 0.048], // plainCol
      [0.235, 0.108, 0.062], // highland
      [0.265, 0.198, 0.155], // alpineCol
      [0.260, 0.115, 0.068], // accentTint
      [0.280, 0.142, 0.082], // strataTint
      [0.960, 0.440, 0.180]  // ventGlow
    ])
  }),
  Object.freeze({
    id: 2,
    name: 'Verdant Methane-Shale',
    colors: Object.freeze([
      [0.016, 0.078, 0.072], // deepWater
      [0.042, 0.105, 0.082], // shoreSilt
      [0.052, 0.135, 0.088], // plainCol
      [0.088, 0.175, 0.118], // highland
      [0.168, 0.228, 0.184], // alpineCol
      [0.095, 0.215, 0.155], // accentTint
      [0.125, 0.235, 0.145], // strataTint
      [0.240, 0.920, 0.680]  // ventGlow
    ])
  }),
  Object.freeze({
    id: 3,
    name: 'Cryo-Ammonia Tundra',
    colors: Object.freeze([
      [0.030, 0.042, 0.118], // deepWater
      [0.072, 0.096, 0.158], // shoreSilt
      [0.095, 0.132, 0.192], // plainCol
      [0.125, 0.192, 0.242], // highland
      [0.218, 0.198, 0.188], // alpineCol
      [0.145, 0.228, 0.285], // accentTint
      [0.235, 0.175, 0.145], // strataTint
      [0.360, 0.840, 0.980]  // ventGlow
    ])
  }),
  Object.freeze({
    id: 4,
    name: 'Void-Basalt & Amber Silica',
    colors: Object.freeze([
      [0.014, 0.014, 0.020], // deepWater
      [0.082, 0.056, 0.024], // shoreSilt
      [0.138, 0.092, 0.032], // plainCol
      [0.195, 0.138, 0.052], // highland
      [0.245, 0.222, 0.168], // alpineCol
      [0.245, 0.165, 0.055], // accentTint
      [0.268, 0.192, 0.072], // strataTint
      [0.980, 0.720, 0.220]  // ventGlow
    ])
  }),
  Object.freeze({
    id: 5,
    name: 'Bioluminescent Deep Slate',
    colors: Object.freeze([
      [0.020, 0.064, 0.114], // deepWater
      [0.072, 0.118, 0.152], // shoreSilt
      [0.054, 0.082, 0.124], // plainCol
      [0.105, 0.144, 0.194], // highland
      [0.210, 0.262, 0.322], // alpineCol
      [0.140, 0.210, 0.280], // accentTint
      [0.185, 0.245, 0.295], // strataTint
      [0.280, 0.880, 0.840]  // ventGlow
    ])
  })
]);

// R61: 16 WCAG-distinct per-hive base colors (Faction 0 reserved for Player ice-cyan)
export const HIVE_BASE_PALETTE = Object.freeze([
  [0.490, 0.827, 0.988], // 0: Player (#7dd3fc)
  [0.960, 0.360, 0.420], // 1: Crimson
  [0.980, 0.720, 0.240], // 2: Solar Amber
  [0.720, 0.480, 0.960], // 3: Violet
  [0.340, 0.920, 0.560], // 4: Emerald
  [0.980, 0.520, 0.220], // 5: Rust Orange
  [0.940, 0.440, 0.780], // 6: Magenta
  [0.640, 0.880, 0.280], // 7: Chartreuse
  [0.320, 0.860, 0.780], // 8: Sea Teal
  [0.960, 0.860, 0.420], // 9: Pale Gold
  [0.540, 0.640, 0.980], // 10: Periwinkle
  [0.920, 0.460, 0.480], // 11: Coral
  [0.460, 0.940, 0.860], // 12: Aqua
  [0.860, 0.620, 0.380], // 13: Bronze
  [0.820, 0.560, 0.940], // 14: Orchid
  [0.940, 0.680, 0.740]  // 15: Rose Quartz
]);

// R70: 7 Lineage facet proportion scales [sx, sy, sz] for PROBE_VS uLineageScale[7]
export const LINEAGE_SCALES = Object.freeze([
  [1.08, 1.00, 1.08], // 0: Myrmidon (heavy beveled octahedron)
  [0.82, 1.32, 0.92], // 1: Eciton (acute swept dart)
  [1.12, 1.06, 0.96], // 2: Melipona (hexagonal faceted jewel)
  [1.02, 1.22, 1.14], // 3: Polyergus (twin-horned hunter diamond)
  [1.22, 1.02, 0.86], // 4: Crematogaster (broad terraced crown)
  [0.76, 1.38, 1.20], // 5: Mycelia (elongated crystalline filament)
  [0.90, 1.16, 0.82]  // 6: Myxococcus (serrated micro-shard)
]);

const SPECIES_ID_TO_LINEAGE = Object.freeze({
  myrmidon: 0,
  eciton: 1,
  melipona: 2,
  polyergus: 3,
  crematogaster: 4,
  mycelia: 5,
  myxococcus: 6
});

// R85: CPU-side Colorblind-Safe 3x3 Daltonization/Contrast matrices (0 GPU ALU cost!)
export const COLORBLIND_MATRICES = Object.freeze({
  normal:       Object.freeze([1.00, 0.00, 0.00,  0.00, 1.00, 0.00,  0.00, 0.00, 1.00]),
  deuteranopia: Object.freeze([0.82, 0.18, 0.00,  0.14, 0.68, 0.18,  0.00, 0.24, 0.76]),
  protanopia:   Object.freeze([0.62, 0.38, 0.00,  0.18, 0.72, 0.10,  0.00, 0.22, 0.78]),
  tritanopia:   Object.freeze([0.92, 0.08, 0.00,  0.00, 0.84, 0.16,  0.18, 0.28, 0.54])
});

export function normalizeColorblindMode(mode) {
  if (mode === 1 || mode === 'deuteranopia') return 'deuteranopia';
  if (mode === 2 || mode === 'protanopia') return 'protanopia';
  if (mode === 3 || mode === 'tritanopia') return 'tritanopia';
  if (typeof mode === 'string') {
    const low = mode.trim().toLowerCase();
    if (low === 'deuteranopia' || low === 'protanopia' || low === 'tritanopia') return low;
  }
  return 'normal';
}

export function applyColorblindRGB(rgb, mode, out = null) {
  const key = normalizeColorblindMode(mode);
  const m = COLORBLIND_MATRICES[key] || COLORBLIND_MATRICES.normal;
  const r = rgb[0] > 0 ? (rgb[0] < 1 ? rgb[0] : 1) : 0;
  const g = rgb[1] > 0 ? (rgb[1] < 1 ? rgb[1] : 1) : 0;
  const b = rgb[2] > 0 ? (rgb[2] < 1 ? rgb[2] : 1) : 0;
  const nr = Math.max(0, Math.min(1, r * m[0] + g * m[1] + b * m[2]));
  const ng = Math.max(0, Math.min(1, r * m[3] + g * m[4] + b * m[5]));
  const nb = Math.max(0, Math.min(1, r * m[6] + g * m[7] + b * m[8]));
  if (out) { out[0] = nr; out[1] = ng; out[2] = nb; return out; }
  return [nr, ng, nb];
}

// A5.3b: Pack 256x192 RGBA8 uFogTex (R=explored, G=live, B=conversion 0..255, A[7:4]=shelter 0..15, A[3:0]=quarryDepth 0..15)
export function buildFogTexRGBA8(engine, outBuf = null) {
  const fW = (engine && engine.fogW) || 256;
  const fH = (engine && engine.fogH) || 192;
  const n = fW * fH;
  const px = (outBuf && outBuf.length === n * 4) ? outBuf : new Uint8Array(n * 4);
  const fog = engine && engine.fog;
  const live = engine && engine.liveVision;
  const m25 = engine && engine.m25;
  const presence = m25 && m25.presence;
  const quarryDepth = presence && presence.quarryDepth;
  const cellFx = presence && presence.cellFx;
  const cellTot = m25 && m25.swarm64k && m25.swarm64k.cellTotalCounts;
  const hasM25 = Boolean(m25 && m25.enabled);

  const isStd4x4 = (fW === 256 && fH === 192);
  const invW = 64 / fW;
  const invH = 48 / fH;

  for (let y = 0; y < fH; y++) {
    const gy = isStd4x4 ? (y >> 2) : Math.min(47, (y * invH) | 0);
    const rowOff = y * fW;
    const cellRow = gy << 6;
    for (let x = 0; x < fW; x++) {
      const i = rowOff + x;
      const o = i << 2;
      if (fog && live) {
        px[o] = fog[i] ? 255 : 0;
        const lv = live[i];
        px[o + 1] = lv <= 0 ? 0 : (lv >= 1 ? 255 : (lv * 255 + 0.5) | 0);
      } else if (fog) {
        const v = fog[i] ? 255 : 0;
        px[o] = v;
        px[o + 1] = v;
      } else {
        px[o] = 255;
        px[o + 1] = 255;
      }

      if (hasM25) {
        const gx = isStd4x4 ? (x >> 2) : Math.min(63, (x * invW) | 0);
        const cell = cellRow + gx;
        const rawQd = quarryDepth ? quarryDepth[cell] : 0;
        const qd = rawQd >= 15 ? 15 : (rawQd > 0 ? (rawQd | 0) : 0);
        const fx = cellFx ? cellFx[cell] : 0;
        const rawShelter = (fx & 4) ? 15 : (qd > 0 ? qd + 2 : 0);
        const shelter = rawShelter >= 15 ? 15 : (rawShelter > 0 ? (rawShelter | 0) : 0);
        let conv = px[o] ? ((qd << 4) + (cellTot && cellTot[cell] > 0 ? Math.min(160, cellTot[cell] * 8) : 0)) : 0;
        if (conv > 255) conv = 255;
        px[o + 2] = conv;
        px[o + 3] = (shelter << 4) | qd;
      } else {
        px[o + 2] = 0;
        px[o + 3] = 0;
      }
    }
  }
  return px;
}

// R61: Build 64x48 RG8 uTerrTex (6,144 B): R=owner 0..15 (255 neutral; bit 7 = Truce Frontier), G=EMA strength 0..255
export function buildTerrTexRG8(engine, outBuf = null, prevEma = null) {
  const CELLS = 64 * 48;
  const px = (outBuf && outBuf.length === CELLS * 2) ? outBuf : new Uint8Array(CELLS * 2);
  const ema = (prevEma && prevEma.length === CELLS) ? prevEma : null;
  const m25 = engine && engine.m25;
  const pool = m25 && m25.swarm64k;
  const cfc = pool && pool.cellFactionCounts;
  const truce = m25 && m25.coop && m25.coop.truceActive;

  if (!cfc) {
    for (let c = 0; c < CELLS; c++) {
      px[c << 1] = 255;
      px[(c << 1) + 1] = 0;
    }
    return px;
  }

  for (let c = 0; c < CELLS; c++) {
    let bestFac = 255;
    let bestCnt = 0;
    let secondCnt = 0;
    for (let f = 0; f < 16; f++) {
      const cnt = cfc[(f << 11) + (f << 10) + c];
      if (cnt > bestCnt) {
        secondCnt = bestCnt;
        bestCnt = cnt;
        bestFac = f;
      } else if (cnt > secondCnt) {
        secondCnt = cnt;
      }
    }
    const rawStrength = bestCnt > 0 ? Math.min(1.0, (bestCnt - secondCnt * 0.5) / 8.0) : 0.0;
    let smoothed = rawStrength;
    if (ema) {
      smoothed = ema[c] * 0.65 + rawStrength * 0.35;
      ema[c] = smoothed;
    }
    let ownerByte = bestFac;
    if (bestFac !== 255 && truce && truce[bestFac]) {
      ownerByte = bestFac | 0x80;
    }
    const o = c << 1;
    px[o] = ownerByte;
    px[o + 1] = Math.max(0, Math.min(255, (smoothed * 255 + 0.5) | 0));
  }
  return px;
}

// R81: Build 64x48 RGBA8 uLensTex (12,288 B) ONLY when uLensMode > 0
export function buildLensTexRGBA8(engine, lensMode, outBuf = null) {
  const CELLS = 64 * 48;
  const px = (outBuf && outBuf.length === CELLS * 4) ? outBuf : new Uint8Array(CELLS * 4);
  if (!lensMode || lensMode <= 0) return px;
  const m25 = engine && engine.m25;
  const pool = m25 && m25.swarm64k;
  const presence = m25 && m25.presence;
  const gradX = pool && pool.cellGradX;
  const gradY = pool && pool.cellGradY;
  const tot = pool && pool.cellTotalCounts;
  const qDepth = presence && presence.quarryDepth;
  const cellFx = presence && presence.cellFx;
  const traceMu = m25 && m25.traceMu;
  const ventMu = m25 && m25.ventMu;
  const ventCells = m25 && m25.engines && m25.engines.ventCells;
  const ventCount = (m25 && m25.engines && m25.engines.ventCount) || 0;

  if (lensMode === 1) {
    for (let c = 0; c < CELLS; c++) {
      const o = c << 2;
      const gx = gradX ? Math.max(0, Math.min(255, ((0.5 + gradX[c] * 0.45) * 255 + 0.5) | 0)) : 128;
      const gy = gradY ? Math.max(0, Math.min(255, ((0.5 + gradY[c] * 0.45) * 255 + 0.5) | 0)) : 128;
      const cnt = tot ? tot[c] : 0;
      const cong = Math.min(255, cnt * 10);
      px[o] = gx;
      px[o + 1] = gy;
      px[o + 2] = cong;
      px[o + 3] = cnt > 0 ? Math.min(255, 64 + cnt * 8) : 0;
    }
  } else if (lensMode === 2) {
    for (let c = 0; c < CELLS; c++) {
      const o = c << 2;
      const rawQd = qDepth ? qDepth[c] : 0;
      const qd = rawQd >= 15 ? 15 : (rawQd > 0 ? (rawQd | 0) : 0);
      const fx = cellFx ? cellFx[c] : 0;
      const gx = c & 63, gy = c >> 6;
      const blk = ((gy >> 2) << 4) + (gx >> 2);
      const tr = (traceMu && blk < traceMu.length) ? Math.min(255, (traceMu[blk] / 40) | 0) : 0;
      px[o] = qd * 17;
      px[o + 1] = tr;
      px[o + 2] = (fx & 4) ? 240 : 0;
      px[o + 3] = 0;
    }
    if (ventCells && ventMu) {
      for (let v = 0; v < ventCount && v < ventCells.length; v++) {
        const vc = ventCells[v];
        if (vc < CELLS && ventMu[v] > 0) {
          px[(vc << 2) + 3] = Math.min(255, 128 + ((ventMu[v] / 20) | 0));
        }
      }
    }
  } else {
    for (let c = 0; c < CELLS; c++) {
      const o = c << 2;
      const fx = cellFx ? cellFx[c] : 0;
      px[o] = (fx & 1) ? 220 : 28;
      px[o + 1] = (fx & 2) ? 230 : 0;
      px[o + 2] = 0;
      px[o + 3] = (fx & 3) ? 140 : 0;
    }
    if (pool && pool.contestedCells && pool.contestedCount > 0) {
      for (let k = 0; k < pool.contestedCount; k++) {
        const cc = pool.contestedCells[k];
        if (cc < CELLS) {
          px[(cc << 2) + 2] = 255;
          px[(cc << 2) + 3] = 255;
        }
      }
    }
  }
  return px;
}

// E59: Pure render-only hardware safety stride governor (NEVER mutates sim state!)
export function computeE59Stride(currentStride, frameMs, isSoftwareGL = false, lowStreak = 0) {
  let stride = currentStride >= 1 ? currentStride : 1;
  let streak = lowStreak || 0;
  if (isSoftwareGL) {
    return { stride: 1, lowStreak: 0 };
  }
  if (frameMs > 8.5) {
    streak = 0;
    if (stride < 8) stride = stride * 2;
  } else if (frameMs < 6.5) {
    streak++;
    if (streak >= 30 && stride > 1) {
      stride = Math.max(1, stride >> 1);
      streak = 0;
    }
  } else {
    streak = 0;
  }
  return { stride, lowStreak: streak };
}

// Probe rebuild (the Maintainer, 2026-12-12): each probe draws its own species silhouette, as in the approved scene
// preview (artifact WjPFZGToabyCUobbMwqupZ). Outlines from the preview, in lineage order (SPECIES_ID_TO_LINEAGE);
// preview units, y down, the foot near y = 0 and the facet centre M.
const PROBE_SILHOUETTES = Object.freeze([
  { pts: [[0, -2.4], [.78, -1.15], [0, -.1], [-.78, -1.15]], M: [0, -1.15] },                                   // 0 Myrmidon diamond
  { pts: [[0, -2.4], [.84, -1.0], [.52, -.12], [0, -.68], [-.52, -.12], [-.84, -1.0]], M: [0, -1.2] },          // 1 Eciton chevron
  { pts: [[0, -2.4], [.72, -1.78], [.72, -.72], [0, -.1], [-.72, -.72], [-.72, -1.78]], M: [0, -1.25] },        // 2 Melipona hex
  { pts: [[0, -2.95], [.4, -1.05], [0, -.1], [-.4, -1.05]], M: [0, -1.05] },                                    // 3 Polyergus needle
  { pts: [[-.36, -2.45], [0, -1.92], [.36, -2.45], [.8, -1.15], [0, -.1], [-.8, -1.15]], M: [0, -1.2] },        // 4 Crematogaster prong
  { pts: [[0, -2.45], [.42, -1.5], [1.02, -1.42], [.48, -1.0], [0, -.1], [-.48, -1.0], [-1.02, -1.42], [-.42, -1.5]], M: [0, -1.2] }, // 5 Mycelia filament
  { pts: [[.18, -2.5], [.86, -1.35], [.28, -.1], [-.24, -.58], [-.7, -.5], [-.62, -1.56]], M: [.05, -1.22] }   // 6 Myxococcus shard
]);
export const PROBE_SIL_POINTS = 8;
const PROBE_SIL_SCALE = 0.8; // preview units to probe units (the old diamond was about 1.8 long)

// Packs the outlines for PROBE_VS: pts = uSilPts[7 * 8] with the foot at the probe position and the nose up
// (+y), counter-clockwise seen from +z (front face), padded to 8 points by repeating the last one (the extra fan
// triangles have zero area); centre = uSilM[7], the facet centre M (the pyramid apex, spectrum and cross-line centre).
export function buildProbeSilhouetteTable() {
  const out = new Float32Array(PROBE_SILHOUETTES.length * PROBE_SIL_POINTS * 2);
  const centre = new Float32Array(PROBE_SILHOUETTES.length * 2);
  PROBE_SILHOUETTES.forEach((sp, l) => {
    centre[l * 2] = 0;
    centre[l * 2 + 1] = -sp.M[1] * PROBE_SIL_SCALE;
    let pts = sp.pts.map(([x, y]) => [(x - sp.M[0]) * PROBE_SIL_SCALE, -y * PROBE_SIL_SCALE]);
    let area = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) pts = pts.reverse();
    for (let i = 0; i < PROBE_SIL_POINTS; i++) {
      const q = pts[Math.min(i, pts.length - 1)];
      out[(l * PROBE_SIL_POINTS + i) * 2] = q[0];
      out[(l * PROBE_SIL_POINTS + i) * 2 + 1] = q[1];
    }
  });
  return { pts: out, centre };
}

// One shared silhouette mesh for every lineage: PROBE_VS takes the rim points from uSilPts by lineage.
// aPos.x = rim index (rim vertices), aPos.z = +1 top centre / -1 bottom centre; aMat 1 top centre, 2 rim, 0 bottom
// centre (PROBE_FS draws the outline where vMat nears 2). LOD0 = top + bottom fans (16 tris), LOD1 = top fan (8 tris).
function _rendBuildSilhouetteMesh() {
  const verts = [];
  const pushV = (x, y, z, nz, mat) => verts.push(x, y, z, 0, 0, nz, mat);
  pushV(0, 0, 1, 1, 1.0); // 0: top centre
  for (let i = 0; i < PROBE_SIL_POINTS; i++) pushV(i, 0, 0, 1, 2.0); // 1..8: rim
  pushV(0, 0, -1, -1, 0.0); // 9: bottom centre
  const top = [], bottom = [];
  for (let i = 0; i < PROBE_SIL_POINTS; i++) {
    const a = 1 + i, b = 1 + ((i + 1) % PROBE_SIL_POINTS);
    top.push(0, a, b);
    bottom.push(9, b, a);
  }
  const lod1Idx = top;
  const lod0Idx = top.concat(bottom);
  const indices = new Uint16Array(lod0Idx.length + lod1Idx.length);
  indices.set(lod0Idx, 0);
  indices.set(lod1Idx, lod0Idx.length);
  return { vertices: new Float32Array(verts), indices, lod0Count: lod0Idx.length, lod0Offset: 0, lod1Count: lod1Idx.length, lod1Offset: lod0Idx.length * 2 };
}

const LAT_SCALE = (Math.PI * 0.44) / 0.85;
const REND_TWO_PI = Math.PI * 2;
const REND_MAX_LAT = 1.48; // ~84.8 deg: covers full sim latitude (±1.382) with zero pole inversion

const REND_HEX_CACHE = new Map();

const REND_RES_RGB = [
  [0.58, 0.65, 0.74], // T1 Common ferrous basalt
  [0.24, 0.84, 0.74], // T2 Uncommon sea-glass teal
  [0.48, 0.76, 0.98], // T3 Rare pale ice-blue
  [0.76, 0.54, 0.94], // T4 Exotic muted violet
  [0.98, 0.78, 0.30]  // T5 Nevenite solar gold
];

const REND_OUTCOME_RGB = [
  [0.48, 0.90, 1.00], // OUT_NORMAL
  [0.22, 0.90, 0.78], // OUT_INSIGHT
  [0.98, 0.78, 0.30], // OUT_REVELATION
  [0.88, 0.64, 0.28], // OUT_ANOMALY
  [0.98, 0.34, 0.48]  // OUT_ABERRATION
];

const REND_INTENT_COL = [TOKENS.insight, TOKENS.insight, TOKENS.revelation, TOKENS.intentReturn, TOKENS.ionStorm, TOKENS.threat, TOKENS.normalOut];
const REND_ACT_NAMES = ['Idle', 'Harvesting', 'Siphoning energy', 'Returning', 'Charting', 'Engaging', 'Replicating'];
const REND_CARGO_NAMES = ['Common', 'Uncommon', 'Rare', 'Exotic', 'Nevenite', 'Energy', 'Salvage'];

// Sculpted 3D Mesh Bucket IDs (Draws #5..#17 -> 13 buckets; total frame ceiling <= 19 draws)
const REND_MESH_COLLECTOR = 0;
const REND_MESH_EXPLORER  = 1;
const REND_MESH_LOGISTIC  = 2;
const REND_MESH_SOLDIER   = 3;
const REND_MESH_DIRECTOR  = 4;
const REND_MESH_CORE      = 5;
const REND_MESH_RING      = 6;
const REND_MESH_RELAY     = 7;
const REND_MESH_CACHE     = 8;
const REND_MESH_CRYSTAL   = 9;
const REND_MESH_VENT      = 10;
const REND_MESH_WRECK     = 11;
const REND_MESH_BLACKBOX  = 12;
const REND_MESH_COUNT     = 13;
// Probe look "Blend": per-bucket uKite (1 = style A structure, 2 = style A mandala ring, 0 = own look)
const REND_MESH_KITE = Object.freeze([0, 0, 0, 0, 0, 1, 2, 1, 1, 0, 0, 0, 0]);

const REND_INST_STRIDE = 20; // 5 x vec4 = 80 bytes per sculpted 3D mesh instance
const REND_SHAD_STRIDE = 12; // 3 x vec4 = 48 bytes per shadow/scar quad instance
const REND_CONE_STRIDE = 16; // 4 x vec4 = 64 bytes per volumetric cone instance

// --- Minimal 4x4 Matrix & Vector Math ---
function mat4Perspective(out, fovy, aspect, near, far) {
  const f = 1.0 / Math.tan(fovy * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / Math.max(0.01, aspect);
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = (2 * far * near) * nf;
  return out;
}

function mat4LookAt(out, ex, ey, ez, tx, ty, tz, ux, uy, uz) {
  let zx = ex - tx, zy = ey - ty, zz = ez - tz;
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;
  let xx = uy * zz - uz * zy;
  let xy = uz * zx - ux * zz;
  let xz = ux * zy - uy * zx;
  len = Math.hypot(xx, xy, xz);
  if (len < 1e-6) { xx = 1; xy = 0; xz = 0; } else { xx /= len; xy /= len; xz /= len; }
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = -(zx * ex + zy * ey + zz * ez);
  out[15] = 1;
  return out;
}

function mat4Mul(out, a, b) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function _rendWrapAngle(a) {
  if (!Number.isFinite(a)) return 0;
  return (((a + Math.PI) % REND_TWO_PI) + REND_TWO_PI) % REND_TWO_PI - Math.PI;
}

function hexToRgb01(hex) {
  if (!hex || hex[0] !== '#') return [0.46, 0.85, 0.96];
  let cached = REND_HEX_CACHE.get(hex);
  if (cached) return cached;
  const h = hex.length === 4 ? hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3] : hex.slice(1, 7);
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [0.46, 0.85, 0.96];
  cached = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  REND_HEX_CACHE.set(hex, cached);
  return cached;
}

function worldToUnitSphere(wx, wy) {
  const lon = wx * Math.PI;
  const lat = wy * LAT_SCALE;
  const cLat = Math.cos(lat);
  return [cLat * Math.sin(lon), Math.sin(lat), cLat * Math.cos(lon)];
}

function _rendIsRevealed(engine, wx, wy) {
  if (!engine || typeof engine.isRevealed !== 'function') return true;
  return engine.isRevealed(wx, wy);
}

function _rendIsLive(engine, wx, wy) {
  if (!engine) return true;
  if (typeof engine.isLiveVisible === 'function') return engine.isLiveVisible(wx, wy);
  if (engine.liveVision && engine.fogW && engine.fogH) {
    const gx = Math.max(0, Math.min(engine.fogW - 1, Math.floor(((wx + 1.0) / 2.0) * engine.fogW)));
    const gy = Math.max(0, Math.min(engine.fogH - 1, Math.floor(((wy + 0.85) / 1.70) * engine.fogH)));
    return engine.liveVision[gy * engine.fogW + gx] > 0.08;
  }
  return typeof engine.isRevealed === 'function' ? engine.isRevealed(wx, wy) : true;
}

function _rendOrbitalPos(nd, driftTime, phiOverride = null) {
  const phi = phiOverride !== null
    ? phiOverride
    : ((nd.angle || 0) + driftTime * (nd.speed || (nd.isNearOrbit ? 0.045 : 0.085)));
  const inc = nd.inclination || 0;
  const subWx = _rendWrapAngle(phi - Math.PI) / Math.PI;
  const subWy = Math.max(-0.82, Math.min(0.82, Math.sin(phi) * inc * 0.85));
  const [ux, uy, uz] = worldToUnitSphere(subWx, subWy);
  const rawAlt = typeof nd.alt === 'number' ? nd.alt : (nd.isNearOrbit ? 0.34 : 0.16);
  const orbR = 1.0 + Math.max(0.08, Math.min(0.55, rawAlt));
  return [ux * orbR, uy * orbR, uz * orbR, ux, uy, uz, orbR];
}

// Draws an exact geodesic circle on the 3D planet sphere centered at (cx, cy) with world-space radius wRad.
function _rendPushGeodesicRing(renderer, pushLine, cx, cy, wRad, extraAlt, segs, dashed, r, g, b, a, phase = 0) {
  const [ux, uy, uz] = worldToUnitSphere(cx, cy);
  const rx = Math.abs(uy) < 0.92 ? 0 : 1, ry = Math.abs(uy) < 0.92 ? 1 : 0, rz = 0;
  let t1x = ry * uz - rz * uy, t1y = rz * ux - rx * uz, t1z = rx * uy - ry * ux;
  const l1 = Math.hypot(t1x, t1y, t1z) || 1;
  t1x /= l1; t1y /= l1; t1z /= l1;
  const t2x = uy * t1z - uz * t1y, t2y = uz * t1x - ux * t1z, t2z = ux * t1y - uy * t1x;

  const theta = Math.max(0.002, Math.min(1.25, wRad * LAT_SCALE));
  const cT = Math.cos(theta), sT = Math.sin(theta);
  const step = dashed ? 2 : 1;
  const arcSpan = dashed ? 1.25 : 1.0;

  let px0 = 0, py0 = 0, pz0 = 0, px1 = 0, py1 = 0, pz1 = 0;
  for (let k = 0; k < segs; k += step) {
    const a0 = phase + (k / segs) * REND_TWO_PI;
    const a1 = phase + ((k + arcSpan) / segs) * REND_TWO_PI;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    let nx0 = cT * ux + sT * (c0 * t1x + s0 * t2x);
    let ny0 = cT * uy + sT * (c0 * t1y + s0 * t2y);
    let nz0 = cT * uz + sT * (c0 * t1z + s0 * t2z);
    const h0 = renderer._builtSeed !== null ? renderer._sampleElevation(nx0, ny0, nz0) : 0;
    const r0 = 1.0 + h0 + extraAlt;
    px0 = nx0 * r0; py0 = ny0 * r0; pz0 = nz0 * r0;

    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    let nx1 = cT * ux + sT * (c1 * t1x + s1 * t2x);
    let ny1 = cT * uy + sT * (c1 * t1y + s1 * t2y);
    let nz1 = cT * uz + sT * (c1 * t1z + s1 * t2z);
    const h1 = renderer._builtSeed !== null ? renderer._sampleElevation(nx1, ny1, nz1) : 0;
    const r1 = 1.0 + h1 + extraAlt;
    px1 = nx1 * r1; py1 = ny1 * r1; pz1 = nz1 * r1;

    pushLine(px0, py0, pz0, px1, py1, pz1, r, g, b, a);
  }
}

// Draws a crisp tangent-plane ring directly around a 3D surface position (for close-up spotlights/markers)
function _rendPushTangentRing(renderer, pushLine, wx, wy, extraAlt, rad3D, segs, r, g, b, a, phase = 0) {
  const s = renderer._surfacePos(wx, wy, extraAlt);
  const cx = s[0], cy = s[1], cz = s[2], ux = s[3], uy = s[4], uz = s[5];
  const rx = Math.abs(uy) < 0.92 ? 0 : 1, ry = Math.abs(uy) < 0.92 ? 1 : 0, rz = 0;
  let t1x = ry * uz - rz * uy, t1y = rz * ux - rx * uz, t1z = rx * uy - ry * ux;
  const l1 = Math.hypot(t1x, t1y, t1z) || 1;
  t1x /= l1; t1y /= l1; t1z /= l1;
  const t2x = uy * t1z - uz * t1y, t2y = uz * t1x - ux * t1z, t2z = ux * t1y - uy * t1x;
  for (let k = 0; k < segs; k++) {
    const a0 = phase + (k / segs) * REND_TWO_PI;
    const a1 = phase + ((k + 1) / segs) * REND_TWO_PI;
    const c0 = Math.cos(a0) * rad3D, s0 = Math.sin(a0) * rad3D;
    const c1 = Math.cos(a1) * rad3D, s1 = Math.sin(a1) * rad3D;
    pushLine(
      cx + t1x * c0 + t2x * s0, cy + t1y * c0 + t2y * s0, cz + t1z * c0 + t2z * s0,
      cx + t1x * c1 + t2x * s1, cy + t1y * c1 + t2y * s1, cz + t1z * c1 + t2z * s1,
      r, g, b, a
    );
  }
}

// --- Procedural 3D Icosphere ---
function createIcosphere(subdivisions) {
  const t = (1 + Math.sqrt(5)) * 0.5;
  const verts = [
    -1, t, 0,  1, t, 0,  -1, -t, 0,  1, -t, 0,
    0, -1, t,  0, 1, t,  0, -1, -t,  0, 1, -t,
    t, 0, -1,  t, 0, 1,  -t, 0, -1,  -t, 0, 1
  ];
  for (let i = 0; i < verts.length; i += 3) {
    const l = Math.hypot(verts[i], verts[i + 1], verts[i + 2]);
    verts[i] /= l; verts[i + 1] /= l; verts[i + 2] /= l;
  }
  let idx = [
    0,11,5, 0,5,1, 0,1,7, 0,7,10, 0,10,11,
    1,5,9, 5,11,4, 11,10,2, 10,7,6, 7,1,8,
    3,9,4, 3,4,2, 3,2,6, 3,6,8, 3,8,9,
    4,9,5, 2,4,11, 6,2,10, 8,6,7, 9,8,1
  ];
  const midCache = new Map();
  const getMid = (a, b) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    let m = midCache.get(key);
    if (m !== undefined) return m;
    const x = (verts[a * 3] + verts[b * 3]) * 0.5;
    const y = (verts[a * 3 + 1] + verts[b * 3 + 1]) * 0.5;
    const z = (verts[a * 3 + 2] + verts[b * 3 + 2]) * 0.5;
    const l = Math.hypot(x, y, z) || 1;
    m = verts.length / 3;
    verts.push(x / l, y / l, z / l);
    midCache.set(key, m);
    return m;
  };
  for (let s = 0; s < subdivisions; s++) {
    const next = [];
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      const ab = getMid(a, b), bc = getMid(b, c), ca = getMid(c, a);
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    idx = next;
  }
  return { positions: new Float32Array(verts), indices: new Uint32Array(idx) };
}

// --- Outward-CCW Guaranteed Sculpted 3D Monolith Mesh Builder ---
// Vertex layout: [x, y, z, nx, ny, nz, matType] (7 floats = 28 bytes/vert)
// matType: 0 = obsidian hull, 1 = brushed metal bevel, 2 = emissive inlay, 3 = glassy crystal, 4 = volcanic magma
function _rendCreateMeshBuilder() {
  const verts = [];

  const pushTri = (ax, ay, az, bx, by, bz, cx, cy, cz, mat, refX, refY, refZ, isDir = false) => {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-7) return;
    nx /= len; ny /= len; nz /= len;

    if (refX !== undefined) {
      const ox = isDir ? refX : ((ax + bx + cx) / 3 - refX);
      const oy = isDir ? refY : ((ay + by + cy) / 3 - refY);
      const oz = isDir ? refZ : ((az + bz + cz) / 3 - refZ);
      if (nx * ox + ny * oy + nz * oz < 0) {
        const tx = bx, ty = by, tz = bz;
        bx = cx; by = cy; bz = cz;
        cx = tx; cy = ty; cz = tz;
        nx = -nx; ny = -ny; nz = -nz;
      }
    }
    verts.push(
      ax, ay, az, nx, ny, nz, mat,
      bx, by, bz, nx, ny, nz, mat,
      cx, cy, cz, nx, ny, nz, mat
    );
  };

  const pushQuad = (a, b, c, d, mat, refX, refY, refZ, isDir = false) => {
    pushTri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], mat, refX, refY, refZ, isDir);
    pushTri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], mat, refX, refY, refZ, isDir);
  };

  const pushFrustum = (botXY, topXY, zBot, zTop, matSide, matTop = -1, matBot = -1) => {
    const k = botXY.length;
    let cx = 0, cy = 0;
    for (let i = 0; i < k; i++) { cx += botXY[i][0] + topXY[i][0]; cy += botXY[i][1] + topXY[i][1]; }
    cx /= (2 * k); cy /= (2 * k);
    const cz = (zBot + zTop) * 0.5;
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      pushQuad(
        [botXY[i][0], botXY[i][1], zBot],
        [botXY[j][0], botXY[j][1], zBot],
        [topXY[j][0], topXY[j][1], zTop],
        [topXY[i][0], topXY[i][1], zTop],
        matSide, cx, cy, cz, false
      );
    }
    if (matTop >= 0) {
      let tx = 0, ty = 0;
      for (let i = 0; i < k; i++) { tx += topXY[i][0]; ty += topXY[i][1]; }
      tx /= k; ty /= k;
      for (let i = 0; i < k; i++) {
        const j = (i + 1) % k;
        pushTri(tx, ty, zTop, topXY[i][0], topXY[i][1], zTop, topXY[j][0], topXY[j][1], zTop, matTop, 0, 0, 1, true);
      }
    }
    if (matBot >= 0) {
      let bx = 0, by = 0;
      for (let i = 0; i < k; i++) { bx += botXY[i][0]; by += botXY[i][1]; }
      bx /= k; by /= k;
      for (let i = 0; i < k; i++) {
        const j = (i + 1) % k;
        pushTri(bx, by, zBot, botXY[j][0], botXY[j][1], zBot, botXY[i][0], botXY[i][1], zBot, matBot, 0, 0, -1, true);
      }
    }
  };

  const pushPyramid = (baseXY, zBase, apex, matSide, matBot = -1) => {
    const k = baseXY.length;
    let cx = 0, cy = 0;
    for (let i = 0; i < k; i++) { cx += baseXY[i][0]; cy += baseXY[i][1]; }
    cx /= k; cy /= k;
    const cz = zBase + (apex[2] - zBase) * 0.25;
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      pushTri(baseXY[i][0], baseXY[i][1], zBase, baseXY[j][0], baseXY[j][1], zBase, apex[0], apex[1], apex[2], matSide, cx, cy, cz, false);
    }
    if (matBot >= 0) {
      const dirZ = apex[2] >= zBase ? -1 : 1;
      for (let i = 0; i < k; i++) {
        const j = (i + 1) % k;
        pushTri(cx, cy, zBase, baseXY[j][0], baseXY[j][1], zBase, baseXY[i][0], baseXY[i][1], zBase, matBot, 0, 0, dirZ, true);
      }
    }
  };

  const regRing = (sides, rad, rotOff = 0, sx = 1, sy = 1) => {
    const out = [];
    for (let i = 0; i < sides; i++) {
      const a = rotOff + (i / sides) * REND_TWO_PI;
      out.push([Math.cos(a) * rad * sx, Math.sin(a) * rad * sy]);
    }
    return out;
  };

  const scaleRing = (ring, sx, sy = sx) => ring.map((p) => [p[0] * sx, p[1] * sy]);

  const pushRidgeBar = (x0, x1, y0, y1, zBase, zPeak, mat) => {
    const ym = (y0 + y1) * 0.5;
    const cx = (x0 + x1) * 0.5, cz = (zBase + zPeak) * 0.5;
    const a = [x0, y0, zBase], b = [x1, y0, zBase], c = [x1, y1, zBase], d = [x0, y1, zBase];
    const p0 = [x0, ym, zPeak], p1 = [x1, ym, zPeak];
    pushQuad(a, b, p1, p0, mat, cx, ym, cz, false);
    pushQuad(c, d, p0, p1, mat, cx, ym, cz, false);
    pushTri(a[0], a[1], a[2], p0[0], p0[1], p0[2], d[0], d[1], d[2], mat, cx, ym, cz, false);
    pushTri(b[0], b[1], b[2], c[0], c[1], c[2], p1[0], p1[1], p1[2], mat, cx, ym, cz, false);
  };

  return {
    pushTri, pushQuad, pushFrustum, pushPyramid, regRing, scaleRing, pushRidgeBar,
    build: () => ({ data: new Float32Array(verts), vertCount: verts.length / 7 })
  };
}

// Shared Tapered-Square Monolith Body (R4 / D6): clean restrained obsidian frustum, slightly narrower/sharper toward prow (+Y), zero protruding limbs.
function _rendPushMonolithBody(b, sx = 1.0, sy = 1.0, hTop = 0.52) {
  const base = [[0.56 * sx, -0.46 * sy], [0.38 * sx, 0.62 * sy], [-0.38 * sx, 0.62 * sy], [-0.56 * sx, -0.46 * sy]];
  const mid  = b.scaleRing(base, 0.88);
  const top  = b.scaleRing(base, 0.74);
  b.pushFrustum(base, mid, 0.0, hTop * 0.78, 0, -1, 0);
  b.pushFrustum(mid, top, hTop * 0.78, hTop, 1, 0, -1);
  return hTop + 0.012;
}

// Mesh 0: Collector — Tapered-Square Monolith + Flush Diamond Inlay
function _rendBuildCollectorMesh() {
  const b = _rendCreateMeshBuilder();
  const z = _rendPushMonolithBody(b, 1.0, 1.0, 0.50);
  b.pushQuad([0.0, 0.28, z], [-0.22, 0.04, z], [0.0, -0.20, z], [0.22, 0.04, z], 2, 0, 0, 1, true);
  return b.build();
}

// Mesh 1: Explorer & Sky-Scout — Tapered-Square Monolith + Flush Forward Sensor Keel Line
function _rendBuildExplorerMesh() {
  const b = _rendCreateMeshBuilder();
  const z = _rendPushMonolithBody(b, 0.90, 1.08, 0.44);
  b.pushQuad([0.052, -0.24, z], [0.036, 0.34, z], [-0.036, 0.34, z], [-0.052, -0.24, z], 2, 0, 0, 1, true);
  b.pushTri(-0.08, 0.26, z, 0.08, 0.26, z, 0.0, 0.42, z, 2, 0, 0, 1, true);
  return b.build();
}

// Mesh 2: Logistic & Architect — Tapered-Square Monolith + Twin Flush Containment/Drafting Bars
function _rendBuildLogisticMesh() {
  const b = _rendCreateMeshBuilder();
  const z = _rendPushMonolithBody(b, 1.04, 0.98, 0.50);
  b.pushQuad([-0.24, 0.08, z], [0.24, 0.08, z], [0.22, 0.21, z], [-0.22, 0.21, z], 2, 0, 0, 1, true);
  b.pushQuad([-0.26, -0.20, z], [0.26, -0.20, z], [0.25, -0.07, z], [-0.25, -0.07, z], 2, 0, 0, 1, true);
  return b.build();
}

// Mesh 3: Soldier — Tapered-Square Monolith + Flush Forward Combat Chevron
function _rendBuildSoldierMesh() {
  const b = _rendCreateMeshBuilder();
  const z = _rendPushMonolithBody(b, 1.04, 1.04, 0.54);
  // Crisp forward chevron (two flush angled bars meeting at prow)
  b.pushQuad([0.0, 0.36, z], [0.0, 0.20, z], [0.26, -0.10, z], [0.30, 0.02, z], 2, 0, 0, 1, true);
  b.pushQuad([0.0, 0.36, z], [-0.30, 0.02, z], [-0.26, -0.10, z], [0.0, 0.20, z], 2, 0, 0, 1, true);
  return b.build();
}

// Mesh 4: Director — Tapered-Square Command Monolith + Flush Hexagonal Crown Inlay
function _rendBuildDirectorMesh() {
  const b = _rendCreateMeshBuilder();
  const z = _rendPushMonolithBody(b, 1.08, 1.06, 0.60);
  const outer = b.regRing(6, 0.28, Math.PI / 6);
  const inner = b.regRing(6, 0.19, Math.PI / 6);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    b.pushQuad(
      [inner[i][0], inner[i][1] + 0.04, z],
      [outer[i][0], outer[i][1] + 0.04, z],
      [outer[j][0], outer[j][1] + 0.04, z],
      [inner[j][0], inner[j][1] + 0.04, z],
      2, 0, 0, 1, true
    );
  }
  const pip = b.regRing(6, 0.075, Math.PI / 6);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    b.pushTri(0, 0.04, z, pip[i][0], pip[i][1] + 0.04, z, pip[j][0], pip[j][1] + 0.04, z, 2, 0, 0, 1, true);
  }
  return b.build();
}

// Mesh 5: Hivemind Citadel Core — 3-Tier Sculpted Hexagonal Citadel + 6 Buttresses + Glowing Collars + Crystal Spire
function _rendBuildCoreMesh() {
  const b = _rendCreateMeshBuilder();
  // Iter 3 Exact Tapered Split-Obsidian Floating Twin-Monolith Core
  // Left & right chiseled obsidian shards flanking a central vertical slit (floats cleanly above z=0.22)
  const addShard = (side) => {
    const s = side; // -1 left, +1 right
    const inner = s * 0.12;
    const outer = s * 0.66;
    const midIn = s * 0.18;
    const tipX = s * 0.14;
    const baseTip = [tipX, 0, 0.22];
    const topTip  = [tipX, 0, 2.48];
    const mA = [inner, -0.22, 1.18], mB = [outer, -0.14, 1.24];
    const mC = [outer,  0.14, 1.24], mD = [inner,  0.22, 1.18];
    const uA = [midIn, -0.15, 1.88], uB = [s * 0.44, -0.10, 1.82];
    const uC = [s * 0.44,  0.10, 1.82], uD = [midIn,  0.15, 1.88];
    const lA = [midIn, -0.15, 0.68], lB = [s * 0.42, -0.10, 0.72];
    const lC = [s * 0.42,  0.10, 0.72], lD = [midIn,  0.15, 0.68];
    const cx = s * 0.34, cy = 0, cz = 1.30;
    // Middle chiseled prism walls
    b.pushQuad(lA, lB, mB, mA, 0, cx, cy, cz, false);
    b.pushQuad(lB, lC, mC, mB, 1, cx, cy, cz, false);
    b.pushQuad(lC, lD, mD, mC, 0, cx, cy, cz, false);
    b.pushQuad(lD, lA, mA, mD, 0, cx, cy, cz, false);
    b.pushQuad(mA, mB, uB, uA, 0, cx, cy, cz, false);
    b.pushQuad(mB, mC, uC, uB, 1, cx, cy, cz, false);
    b.pushQuad(mC, mD, uD, uC, 0, cx, cy, cz, false);
    b.pushQuad(mD, mA, uA, uD, 0, cx, cy, cz, false);
    // Upper & lower razor tapers
    b.pushTri(uA[0], uA[1], uA[2], uB[0], uB[1], uB[2], topTip[0], topTip[1], topTip[2], 1, cx, cy, cz, false);
    b.pushTri(uB[0], uB[1], uB[2], uC[0], uC[1], uC[2], topTip[0], topTip[1], topTip[2], 1, cx, cy, cz, false);
    b.pushTri(uC[0], uC[1], uC[2], uD[0], uD[1], uD[2], topTip[0], topTip[1], topTip[2], 0, cx, cy, cz, false);
    b.pushTri(uD[0], uD[1], uD[2], uA[0], uA[1], uA[2], topTip[0], topTip[1], topTip[2], 0, cx, cy, cz, false);
    b.pushTri(lB[0], lB[1], lB[2], lA[0], lA[1], lA[2], baseTip[0], baseTip[1], baseTip[2], 0, cx, cy, cz, false);
    b.pushTri(lC[0], lC[1], lC[2], lB[0], lB[1], lB[2], baseTip[0], baseTip[1], baseTip[2], 0, cx, cy, cz, false);
    b.pushTri(lD[0], lD[1], lD[2], lC[0], lC[1], lC[2], baseTip[0], baseTip[1], baseTip[2], 0, cx, cy, cz, false);
    b.pushTri(lA[0], lA[1], lA[2], lD[0], lD[1], lD[2], baseTip[0], baseTip[1], baseTip[2], 0, cx, cy, cz, false);
  };
  addShard(-1);
  addShard(1);
  // Subtle recessed luminous core seam inside the central vertical slit
  b.pushFrustum(b.regRing(4, 0.045), b.regRing(4, 0.032), 0.72, 1.88, 2, -1, -1);
  return b.build();
}

// Mesh 6: Counter-Rotating 3D Gyroscope Containment Ring & Elite Floating Halo (narrow hairline band: obsidian outer, emissive inner rail — M7)
function _rendBuildRingMesh() {
  const b = _rendCreateMeshBuilder();
  const segs = 32;
  const rInner = 0.985, rOuter = 1.000, rMid = 0.9925, halfH = 0.012;
  for (let k = 0; k < segs; k++) {
    const a0 = (k / segs) * REND_TWO_PI;
    const a1 = ((k + 1) / segs) * REND_TWO_PI;
    const aM = (a0 + a1) * 0.5;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const rx = rMid * Math.cos(aM), ry = rMid * Math.sin(aM), rz = 0.0;

    const o0 = [c0 * rOuter, s0 * rOuter, 0.0], o1 = [c1 * rOuter, s1 * rOuter, 0.0];
    const t0 = [c0 * rMid,   s0 * rMid,  halfH], t1 = [c1 * rMid,   s1 * rMid,  halfH];
    const i0 = [c0 * rInner, s0 * rInner, 0.0], i1 = [c1 * rInner, s1 * rInner, 0.0];
    const b0 = [c0 * rMid,   s0 * rMid, -halfH], b1 = [c1 * rMid,   s1 * rMid, -halfH];

    // Outer obsidian faces (mat 0)
    b.pushQuad(o0, o1, t1, t0, 0, rx, ry, rz, false);
    b.pushQuad(b0, b1, o1, o0, 0, rx, ry, rz, false);
    // Inner emissive hairline rail faces (mat 2)
    b.pushQuad(t0, t1, i1, i0, 2, rx, ry, rz, false);
    b.pushQuad(i0, i1, b1, b0, 2, rx, ry, rz, false);
  }
  return b.build();
}

// Mesh 7: Forward Relay Pylon — Hex Plinth + Obelisk + Glowing Beacon Collar/Spire + 3 Swept Buttress Fins
function _rendBuildRelayMesh() {
  const b = _rendCreateMeshBuilder();
  b.pushFrustum(b.regRing(6, 0.74), b.regRing(6, 0.62), 0.0, 0.26, 0, 1, -1);
  b.pushFrustum(b.regRing(6, 0.32), b.regRing(6, 0.20), 0.26, 1.24, 0, -1, -1);
  b.pushFrustum(b.regRing(6, 0.24), b.regRing(6, 0.21), 1.24, 1.44, 2, -1, -1);
  b.pushPyramid(b.regRing(6, 0.21), 1.44, [0, 0, 1.94], 2);
  // 3 Radial Swept Architectural Buttress Fins at 0, 120, 240 deg
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * REND_TWO_PI;
    const ca = Math.cos(a), sa = Math.sin(a);
    const tx = -sa, ty = ca;
    const hw = 0.085;
    const pt = (r, w, z) => [ca * r + tx * w, sa * r + ty * w, z];
    const o0 = pt(0.86, -hw, 0.04), o1 = pt(0.86, hw, 0.04);
    const i0 = pt(0.24, -hw, 0.04), i1 = pt(0.24, hw, 0.04);
    const t0 = pt(0.22, -hw * 0.7, 1.18), t1 = pt(0.22, hw * 0.7, 1.18);
    const cx = ca * 0.45, cy = sa * 0.45, cz = 0.36;
    b.pushQuad(o0, o1, t1, t0, 1, cx, cy, cz, false);
    b.pushTri(o0[0], o0[1], o0[2], t0[0], t0[1], t0[2], i0[0], i0[1], i0[2], 0, cx, cy, cz, false);
    b.pushTri(o1[0], o1[1], o1[2], i1[0], i1[1], i1[2], t1[0], t1[1], t1[2], 0, cx, cy, cz, false);
  }
  return b.build();
}

// Mesh 8: Octagonal Field Cache Vault — Armored Base + Chamfered Metallic Lid + Twin Glowing Containment Bars
function _rendBuildCacheMesh() {
  const b = _rendCreateMeshBuilder();
  const rot = Math.PI / 8;
  b.pushFrustum(b.regRing(8, 0.78, rot), b.regRing(8, 0.72, rot), 0.0, 0.36, 0, -1, -1);
  b.pushFrustum(b.regRing(8, 0.72, rot), b.regRing(8, 0.56, rot), 0.36, 0.52, 1, 0, -1);
  // Twin glowing containment bars + end metallic clasps
  b.pushRidgeBar(-0.34, 0.34,  0.10,  0.28, 0.52, 0.68, 2);
  b.pushRidgeBar(-0.34, 0.34, -0.28, -0.10, 0.52, 0.68, 2);
  b.pushRidgeBar(-0.44, -0.34, -0.30, 0.30, 0.52, 0.62, 1);
  b.pushRidgeBar( 0.34,  0.44, -0.30, 0.30, 0.52, 0.62, 1);
  return b.build();
}

// Mesh 9: 5-Spire Faceted 3D Crystal Cluster (+ Inverted Basalt Keel for Floating R17 Orbital Rocks)
function _rendBuildCrystalMesh() {
  const b = _rendCreateMeshBuilder();
  // Low 6-sided dark basalt anchor bed + inverted keel (underground on crust, solid body in orbit!)
  const bedBot = b.regRing(6, 0.72);
  const bedTop = b.regRing(6, 0.56);
  b.pushFrustum(bedBot, bedTop, 0.0, 0.14, 0, 0, -1);
  b.pushPyramid(bedBot, 0.0, [0, 0, -0.28], 0);

  // Helper to push a 4-sided faceted crystal spire tilted along azimuth `az` by angle `tilt`
  const pushShard = (bx, by, bz, az, tilt, rBot, rTop, hBody, hTip) => {
    const cA = Math.cos(az), sA = Math.sin(az);
    const cT = Math.cos(tilt), sT = Math.sin(tilt);
    // Axis of spire (u), radial outward orthogonal (v), tangential (w)
    const ux = cA * sT, uy = sA * sT, uz = cT;
    const vx = cA * cT, vy = sA * cT, vz = -sT;
    const wx = -sA,     wy = cA,      wz = 0.0;
    const ring3D = (rad, h, rotOff) => {
      const pts = [];
      for (let i = 0; i < 4; i++) {
        const a = rotOff + (i / 4) * REND_TWO_PI;
        const c = Math.cos(a) * rad, s = Math.sin(a) * rad;
        pts.push([
          bx + ux * h + vx * c + wx * s,
          by + uy * h + vy * c + wy * s,
          bz + uz * h + vz * c + wz * s
        ]);
      }
      return pts;
    };
    const r0 = ring3D(rBot, 0.0, 0.35);
    const r1 = ring3D(rTop, hBody, 0.35);
    const apex = [bx + ux * (hBody + hTip), by + uy * (hBody + hTip), bz + uz * (hBody + hTip)];
    const mCx = bx + ux * (hBody * 0.5), mCy = by + uy * (hBody * 0.5), mCz = bz + uz * (hBody * 0.5);
    const tCx = bx + ux * (hBody + hTip * 0.2), tCy = by + uy * (hBody + hTip * 0.2), tCz = bz + uz * (hBody + hTip * 0.2);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      b.pushQuad(r0[i], r0[j], r1[j], r1[i], 3, mCx, mCy, mCz, false);
      b.pushTri(r1[i][0], r1[i][1], r1[i][2], r1[j][0], r1[j][1], r1[j][2], apex[0], apex[1], apex[2], 3, tCx, tCy, tCz, false);
    }
  };

  // Central Tall Faceted Crystal Spire
  pushShard(0.0, 0.0, 0.06, 0.2, 0.06, 0.28, 0.19, 1.12, 0.48);
  // 4 Angled Secondary Crystal Shards
  const shards = [
    [0.44, 0.44, 0.18, 0.12, 0.62, 0.28, 0.22],
    [2.01, 0.54, 0.21, 0.14, 0.78, 0.34, 0.24],
    [3.58, 0.48, 0.16, 0.11, 0.54, 0.26, 0.20],
    [5.15, 0.56, 0.19, 0.13, 0.70, 0.32, 0.23]
  ];
  for (let i = 0; i < shards.length; i++) {
    const [az, tilt, rb, rt, hb, ht, offR] = shards[i];
    pushShard(Math.cos(az) * offR, Math.sin(az) * offR, 0.06, az, tilt, rb, rt, hb, ht);
  }
  return b.build();
}

// Mesh 10: Volcanic Thermal Vent Caldera — 8-Sided Cone + Lip + Recessed Inward Funnel + Glowing Magma Throat
function _rendBuildVentMesh() {
  const b = _rendCreateMeshBuilder();
  const sides = 8;
  const outerBot = [], outerTop = [], innerLip = [], throat = [], coreRidge = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * REND_TWO_PI;
    const und = 1.0 + (i % 2 === 0 ? 0.065 : -0.055);
    const ca = Math.cos(a), sa = Math.sin(a);
    outerBot.push([ca * 0.98 * und, sa * 0.98 * und]);
    outerTop.push([ca * 0.56, sa * 0.56]);
    innerLip.push([ca * 0.44, sa * 0.44]);
    throat.push([ca * 0.26, sa * 0.26]);
    coreRidge.push([ca * 0.13, sa * 0.13]);
  }
  // Outer volcanic basalt slope + heated metallic-slate crater lip
  b.pushFrustum(outerBot, outerTop, 0.0, 0.58, 0, -1, -1);
  b.pushFrustum(outerTop, innerLip, 0.58, 0.65, 1, -1, -1);

  // Recessed concave inner caldera funnel walls — EXPLICIT inward-upward normal direction!
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const midA = ((i + 0.5) / sides) * REND_TWO_PI;
    const inX = -Math.cos(midA), inY = -Math.sin(midA), inZ = 0.55;
    b.pushQuad(
      [innerLip[i][0], innerLip[i][1], 0.65],
      [throat[i][0],   throat[i][1],   0.28],
      [throat[j][0],   throat[j][1],   0.28],
      [innerLip[j][0], innerLip[j][1], 0.65],
      0, inX, inY, inZ, true
    );
  }
  // Domed incandescent magma throat pool + raised glowing central magma bubble
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    b.pushTri(0, 0, 0.39, throat[i][0], throat[i][1], 0.28, throat[j][0], throat[j][1], 0.28, 4, 0, 0, 1, true);
    b.pushTri(0, 0, 0.47, coreRidge[i][0], coreRidge[i][1], 0.34, coreRidge[j][0], coreRidge[j][1], 0.34, 4, 0, 0, 1, true);
  }
  return b.build();
}

// Mesh 11: Fractured Salvage Wreck — Sheared Half-Monolith + Glowing Fracture Face + Detached Armor Plate
function _rendBuildWreckMesh() {
  const b = _rendCreateMeshBuilder();
  const base = [[0.48, -0.08], [0.10, 0.60], [-0.46, 0.38], [-0.52, -0.44], [0.24, -0.52]];
  const top  = [[0.38, -0.06], [0.06, 0.48], [-0.38, 0.30], [-0.42, -0.36], [0.18, -0.42]];
  b.pushFrustum(base, top, 0.0, 0.38, 0, 0, -1);
  // Glowing exposed fracture face along sheared edge
  b.pushQuad(
    [base[0][0], base[0][1], 0.02],
    [base[1][0], base[1][1], 0.02],
    [top[1][0],  top[1][1],  0.38],
    [top[0][0],  top[0][1],  0.38],
    2, 0.45, 0.42, 0.25, true
  );
  // Detached tilted metallic armor shard resting beside hull
  const pBot = [[0.54, 0.06], [0.84, 0.16], [0.68, 0.56], [0.40, 0.44]];
  const pTop = [[0.52, 0.10], [0.76, 0.20], [0.64, 0.50], [0.42, 0.40]];
  b.pushFrustum(pBot, pTop, 0.02, 0.18, 1, 1, -1);
  return b.build();
}

// Mesh 12: Floating Spinning Octahedral Black-Box Archival Beacon
function _rendBuildBlackBoxMesh() {
  const b = _rendCreateMeshBuilder();
  const rMid = b.regRing(4, 0.56);
  const rSh  = b.regRing(4, 0.44);
  b.pushFrustum(rMid, rMid, -0.14, 0.14, 2, -1, -1);
  b.pushFrustum(rMid, rSh, 0.14, 0.24, 1, -1, -1);
  b.pushFrustum(rSh, rMid, -0.24, -0.14, 1, -1, -1);
  b.pushPyramid(rSh,  0.24, [0, 0,  0.88], 1);
  b.pushPyramid(rSh, -0.24, [0, 0, -0.88], 0);
  return b.build();
}

// Volumetric Cone Cylinder Mesh (Pass 18: Apex Spotlight, Ping Spires, fxPillars)
function _rendBuildConeMesh(segs = 16) {
  const verts = []; // [x, y, z, nx, ny, nz]
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * REND_TWO_PI;
    const a1 = ((i + 1) / segs) * REND_TWO_PI;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    verts.push(
      c0, s0, 0.0, c0, s0, 0.0,
      c1, s1, 0.0, c1, s1, 0.0,
      c1, s1, 1.0, c1, s1, 0.0,
      c0, s0, 0.0, c0, s0, 0.0,
      c1, s1, 1.0, c1, s1, 0.0,
      c0, s0, 1.0, c0, s0, 0.0
    );
  }
  return { data: new Float32Array(verts), vertCount: verts.length / 6 };
}

// --- WebGL2 Shaders ---
const PLANET_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec3 aColor;
uniform mat4 uViewProj;
out vec3 vPos;
out vec3 vNorm;
out vec3 vColor;
void main() {
  vPos = aPos;
  vNorm = aNorm;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

// A5.3b: Unified Planetary Surface Shader (<= 64 added ALU / <= 6 added fetches):
// - RGBA8 uFogTex (R=explored, G=live, B=conversion, A[7:4]=shelter, A[3:0]=quarryDepth)
// - R67 6 Seeded Alien Biomes (uBiomePal[8], sunlit luma <= 0.34, CPU R85 colorblind-transformed)
// - R68 Rotating Day/Night Terminator (uSun + optional uSun2 binary) + Nightside Bioluminescence
// - R56 Route-Specific Planetary Metamorphosis (uRouteStyle, uConquest) + R65 Quarry Terraces
// - R61/E58 4-texelFetch bilinear fwidth uTerrTex borders strictly masked by fog.r
// - R89 Abyssal Thermal Vent Glow + R66 Dust Storm Cyclone + R81 4 Uniform-Branched Lenses
const PLANET_FS = `#version 300 es
precision highp float;
in vec3 vPos;
in vec3 vNorm;
in vec3 vColor;
uniform vec3 uSun;
uniform vec4 uSun2;
uniform vec3 uCamPos;
uniform sampler2D uFogTex;
uniform sampler2D uGeoTex;
uniform sampler2D uTerrTex;
uniform sampler2D uLensTex;
uniform vec3 uBiomePal[8];
uniform vec3 uHivePal[16];
uniform vec4 uRouteStyle;
uniform float uConquest;
uniform vec4 uStormInfo;
uniform int uLensMode;
uniform float uFcDim;
uniform float uStormGlow;
uniform float uLensTerritory;
uniform float uSeedPhase;
uniform float uCamAlt;
uniform float uTime;
uniform float uRenderScale; // back-buffer pixels per device pixel (lag fix 2026-12-12); keeps screen-pixel line widths
uniform float uRecession;
uniform vec4 uQuakeInfo;
uniform vec4 uUmbra;
uniform vec4 uSolarFx;
out vec4 fragColor;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float ridged2(vec3 p) {
  float n1 = 1.0 - abs(noise3(p) * 2.0 - 1.0);
  float n2 = 1.0 - abs(noise3(p * 2.13 + vec3(11.3, 7.1, 17.9)) * 2.0 - 1.0);
  return n1 * n1 * 0.62 + n2 * n2 * 0.38;
}

float sampleMicroRelief(vec3 P, float detailWeight) {
  vec3 sP = P + vec3(uSeedPhase * 0.13, -uSeedPhase * 0.09, uSeedPhase * 0.17);
  float meso = ridged2(sP * 28.0) * 0.16;
  if (detailWeight > 0.02) {
    float grain = (noise3(sP * 190.0) - 0.5) * 0.14 + (ridged2(sP * 115.0) - 0.5) * 0.15;
    meso += grain * detailWeight;
  }
  return meso;
}

vec2 dirToSimUV(vec3 dir) {
  float lon = atan(dir.x, dir.z);
  float lat = asin(clamp(dir.y, -1.0, 1.0));
  float wx = lon / 3.14159265;
  float wy = lat / 1.626245;
  return vec2((wx + 1.0) * 0.5, clamp((wy + 0.85) / 1.70, 0.0, 1.0));
}

void main() {
  vec3 N = normalize(vNorm);
  vec3 P = normalize(vPos);
  vec3 V = normalize(uCamPos - vPos);
  vec3 L = normalize(uSun);

  float lon = atan(P.x, P.z);
  float lat = asin(clamp(P.y, -1.0, 1.0));
  float wx = lon / 3.14159265;
  float wy = lat / 1.626245;
  vec2 rawUV = vec2((wx + 1.0) * 0.5, clamp((wy + 0.85) / 1.70, 0.0, 1.0));

  float hGrid = texture(uGeoTex, rawUV).r * 1.50 - 0.50;
  vec3 refUp = abs(P.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 T = normalize(cross(refUp, P));
  vec3 B = cross(P, T);
  float detailWeight = 1.0 - smoothstep(0.06, 0.65, uCamAlt);
  float eps = clamp(uCamAlt * 0.0085, 0.00030, 0.0065);
  float h0 = hGrid + sampleMicroRelief(P, detailWeight) * 0.18;
  float hx = (texture(uGeoTex, dirToSimUV(normalize(P + T * eps))).r * 1.50 - 0.50) + sampleMicroRelief(normalize(P + T * eps), detailWeight) * 0.18;
  float hy = (texture(uGeoTex, dirToSimUV(normalize(P + B * eps))).r * 1.50 - 0.50) + sampleMicroRelief(normalize(P + B * eps), detailWeight) * 0.18;

  float isWater = 1.0 - smoothstep(-0.068, -0.038, hGrid);
  float shore = smoothstep(-0.082, -0.046, hGrid) * (1.0 - smoothstep(-0.046, 0.025, hGrid));
  float alpineWall = smoothstep(0.455, 0.505, hGrid) * (1.0 - isWater);
  float bumpStrength = mix(0.0062, 0.0016, detailWeight) * (1.0 - isWater * 0.90);
  float gradT = ((hx - h0) / eps) * bumpStrength;
  float gradB = ((hy - h0) / eps) * bumpStrength;
  N = normalize(N - T * gradT - B * gradB);

  // A5.3b: RGBA8 uFogTex (R=explored, G=liveVision, B=conversion, A[7:4]=shelter, A[3:0]=quarryDepth)
  vec4 fog = texture(uFogTex, rawUV);
  float fogExplored = fog.r;
  float fogLive = fog.g;
  float conv = fog.b;
  float qDepth = mod(floor(fog.a * 255.0 + 0.5), 16.0) / 15.0;

  float revealed = smoothstep(0.08, 0.42, max(fogExplored, fogLive));
  float liveMask = smoothstep(0.06, 0.24, fogLive);
  float abyssFrontier = smoothstep(0.04, 0.30, fogExplored) * (1.0 - smoothstep(0.36, 0.68, fogExplored));
  float liveScanRing = smoothstep(0.05, 0.14, fogLive) * (1.0 - smoothstep(0.15, 0.32, fogLive));

  vec2 hexScale = vec2(440.0, 254.0);
  vec2 hp = rawUV * hexScale;
  vec2 hr = vec2(1.0, 1.7320508);
  vec2 hh = hr * 0.5;
  vec2 ha = mod(hp, hr) - hh;
  vec2 hb = mod(hp - hh, hr) - hh;
  vec2 gv = dot(ha, ha) < dot(hb, hb) ? ha : hb;
  vec2 ag = abs(gv);
  float hexEdge = 0.5 - max(dot(ag, normalize(vec2(1.0, 1.7320508))), ag.x);
  float edgeLine = 1.0 - smoothstep(0.010, 0.042, hexEdge);

  // Iter 3 Style 3 Silver-Gelatin Volcanic Obsidian Caldera + Craggy Basalt Micro-Relief + Wet Puddles
  float rockMacro = noise3(P * 38.0);
  float rockMid   = noise3(P * 132.0);
  float rockFine  = noise3(P * 340.0);
  float rockMicro = noise3(P * 760.0);
  float rockRidge = 1.0 - abs(rockMacro * 2.0 - 1.0);
  float rockMidRidge = 1.0 - abs(rockMid * 2.0 - 1.0);
  float rockH = rockRidge * 0.40 + rockMidRidge * 0.30 + rockFine * 0.18 + rockMicro * 0.12;
  // View-independent craggy rock facet contrast + screen-space micro-slope (zero raymarching)
  float microSlope = clamp((dFdx(rockH) * 0.72 + dFdy(rockH) * 0.68) * (18.0 * detailWeight + 7.0), -0.45, 0.45) * (1.0 - isWater);
  float rockShade = clamp(0.58 + 0.72 * rockH + microSlope, 0.28, 1.55);
  float puddleNoise = noise3(P * 84.0 + vec3(1.7, -2.3, 0.9)) * 0.62 + noise3(P * 220.0) * 0.38;
  float puddleMask = smoothstep(0.55, 0.68, puddleNoise) * smoothstep(0.28, 0.00, hGrid) * (1.0 - isWater);
  float wetMask = clamp(max(isWater, max(puddleMask, shore * 0.90)), 0.0, 1.0);
  vec3 basaltLow  = vec3(0.105, 0.118, 0.134) * rockShade;
  vec3 basaltMid  = vec3(0.215, 0.236, 0.262) * rockShade;
  vec3 basaltPeak = vec3(0.410, 0.440, 0.478) * (0.76 + 0.42 * rockH);
  vec3 wetShoreCol = vec3(0.052, 0.064, 0.078);
  vec3 seaObsidian = vec3(0.024, 0.034, 0.048);
  vec3 landCol = mix(basaltLow, basaltMid, smoothstep(0.01, 0.26, hGrid));
  landCol = mix(landCol, basaltPeak, smoothstep(0.28, 0.56, hGrid));
  // Dark volcanic fissure veins between ridges
  float crevice = smoothstep(0.32, 0.08, rockH) * (1.0 - isWater) * (1.0 - puddleMask);
  landCol *= (1.0 - 0.52 * crevice);
  landCol = mix(landCol, wetShoreCol, clamp(shore * 0.76 + puddleMask * 0.72, 0.0, 1.0));
  vec3 baseCol = mix(landCol, seaObsidian, isWater);
  baseCol = mix(baseCol, uBiomePal[2] * 0.45, 0.03 * (1.0 - isWater));
  // R65: Dynamic Quarry Pocket darkening/terracing
  baseCol *= (1.0 - 0.42 * qDepth * (1.0 - isWater));

  float contourFreq = mix(10.0, 22.0, detailWeight);
  float cFrac = abs(fract(hGrid * contourFreq) - 0.5);
  float contourLine = (1.0 - smoothstep(0.0, 0.030, cFrac)) * 0.038 * revealed * (1.0 - isWater) * (0.35 + 0.65 * detailWeight);

  // R68: Rotating Day/Night Terminator + optional R83 Binary Twin-Sun (uSun2)
  float ndotl = dot(N, L) + microSlope * 0.45;
  float ndotl2 = (uSun2.w > 0.01) ? max(0.0, dot(N, normalize(uSun2.xyz))) * uSun2.w : 0.0;
  float day = smoothstep(-0.22, 0.38, dot(N, L));
  float nightM = smoothstep(0.10, -0.24, dot(N, L)) * (1.0 - clamp(ndotl2 * 0.8, 0.0, 1.0));
  float nightBoost = 1.0 + 0.45 * nightM;
  float recDim = (1.0 - 0.40 * clamp(uRecession, 0.0, 1.0)) * mix(1.0, 0.28, nightM);
  float diff = (max(0.0, ndotl) * 1.08 + ndotl2 * 0.60 + 0.28) * recDim;
  vec3 H = normalize(L + V);
  float specPow = mix(18.0, 96.0, wetMask);
  float specInt = mix(0.24, 0.88, wetMask) * recDim;
  float spec = pow(max(0.0, dot(N, H) + microSlope * 0.22 * (1.0 - wetMask)), specPow) * specInt * max(0.32, day);
  // Overcast silver-gelatin sky mirror reflection in wet shoreline & rain puddles
  float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.2);
  vec3 skyRefl = vec3(0.64, 0.72, 0.80) * (0.24 + 0.56 * fresnel) * wetMask * max(0.32, day) * recDim;
  // Crisp puddle rim highlight
  float puddleRim = smoothstep(0.50, 0.58, puddleNoise) * (1.0 - smoothstep(0.62, 0.72, puddleNoise)) * smoothstep(0.28, 0.00, hGrid) * (1.0 - isWater);

  vec3 litCol = baseCol * (0.30 + diff * 1.05) + vec3(0.80, 0.88, 0.96) * spec + skyRefl + vec3(0.34, 0.40, 0.46) * puddleRim * 0.45 * recDim;
  litCol += vec3(0.38, 0.44, 0.50) * contourLine;
  // R65: Quarry rim mineral seam glow
  litCol += uBiomePal[6] * smoothstep(0.20, 0.85, qDepth) * 0.14 * revealed * nightBoost;
  // R89: Geothermal / Abyssal Vent warm magma glow (only warm accent on dark basalt)
  float ventMask = smoothstep(-0.14, -0.34, hGrid) * isWater * revealed;
  litCol += vec3(0.95, 0.42, 0.16) * ventMask * (0.06 + 0.03 * sin(uTime * 2.2 + wx * 22.0 + wy * 18.0)) * nightBoost;

  // R56: Branch-free Route-Specific Planetary Metamorphosis (uRouteStyle + uConquest)
  float metaStr = clamp(conv * 0.65 + uConquest * 0.55, 0.0, 1.0) * uRouteStyle.w * revealed * (1.0 - isWater * 0.6);
  vec3 routeTint = uRouteStyle.x * vec3(0.92, 0.34, 0.26)
                 + uRouteStyle.y * vec3(0.94, 0.68, 0.22)
                 + uRouteStyle.z * vec3(0.28, 0.86, 0.98);
  litCol += routeTint * edgeLine * metaStr * 0.22 * nightBoost;

  float twi = exp(-pow((ndotl + 0.04) * 5.0, 2.0)) * (0.11 + 0.13 * uRecession);
  vec3 twiCol = mix(vec3(0.14, 0.42, 0.78), vec3(0.84, 0.48, 0.22), uRecession * 0.78);
  litCol += twiCol * twi;

  // Phase C (M4) R98: Umbra Track Eclipse Disc (vec4 uUmbra: xyz=sphere dir, w=angular radius, 0 new draws)
  if (uUmbra.w > 0.001) {
    float uAng = acos(clamp(dot(P, normalize(uUmbra.xyz)), -1.0, 1.0));
    float umbraCore = 1.0 - smoothstep(uUmbra.w * 0.52, uUmbra.w, uAng);
    float penumbra = smoothstep(uUmbra.w * 0.48, uUmbra.w * 0.88, uAng) * (1.0 - smoothstep(uUmbra.w * 0.88, uUmbra.w * 1.24, uAng));
    litCol *= (1.0 - 0.76 * umbraCore);
    litCol += vec3(0.98, 0.46, 0.18) * penumbra * 0.34 * max(0.25, day);
  }
  // Phase C (M4) R97/R98: 3-beam Solar Burning scorch (uSolarFx.xyz) + Rolling Terminator Frost glint (uSolarFx.w)
  if (uSolarFx.z > 0.01) {
    vec2 bd = vec2(wx - uSolarFx.x, wy - uSolarFx.y);
    bd.x -= 2.0 * round(bd.x * 0.5);
    float bDist = length(bd);
    float burnCore = (1.0 - smoothstep(0.012, 0.068, bDist)) * uSolarFx.z;
    float burnRing = smoothstep(0.040, 0.068, bDist) * (1.0 - smoothstep(0.068, 0.105, bDist)) * uSolarFx.z;
    litCol += vec3(1.0, 0.76, 0.28) * burnCore * 0.72 + vec3(1.0, 0.36, 0.12) * burnRing * 0.40;
  }
  if (uSolarFx.w > 0.01) {
    float frostBand = smoothstep(0.18, -0.22, ndotl) * (1.0 - isWater * 0.65) * revealed;
    float crystal = pow(max(0.0, noise3(P * 92.0)), 2.8);
    litCol += vec3(0.48, 0.84, 1.0) * frostBand * (0.12 + 0.28 * crystal) * uSolarFx.w;
  }

  if (uLensTerritory > 0.01 && revealed > 0.05) {
    float gLon = 1.0 - smoothstep(0.0, 0.030, abs(fract(wx * 9.0) - 0.5));
    float gLat = 1.0 - smoothstep(0.0, 0.030, abs(fract(wy * 7.5) - 0.5));
    float sectorGrid = clamp(gLon + gLat, 0.0, 1.0);
    litCol += vec3(0.24, 0.68, 0.88) * sectorGrid * 0.14 * revealed * uLensTerritory;
    litCol += vec3(0.84, 0.54, 0.26) * alpineWall * 0.24 * revealed * uLensTerritory;
    litCol += vec3(0.22, 0.78, 0.82) * shore * 0.16 * revealed * uLensTerritory;
  }

  vec3 abyssCol = litCol * 0.035;
  float luma = dot(litCol, vec3(0.299, 0.587, 0.114));
  vec3 dimMemCol = mix(vec3(luma), litCol, 0.28) * vec3(0.36, 0.46, 0.62) + vec3(0.008, 0.016, 0.028);
  float memLon = 1.0 - smoothstep(0.0, 0.032, abs(fract(wx * 24.0) - 0.5));
  float memLat = 1.0 - smoothstep(0.0, 0.032, abs(fract(wy * 20.0) - 0.5));
  float memGrid = clamp(memLon + memLat, 0.0, 1.0) * (1.0 - isWater);
  dimMemCol += vec3(0.14, 0.30, 0.48) * (contourLine * 1.40 + memGrid * 0.026);

  vec3 liveCol = litCol * (1.04 - 0.08 * clamp(uFcDim, 0.0, 1.0));
  vec3 chartedCol = mix(dimMemCol, liveCol, liveMask);
  vec3 finalCol = mix(abyssCol, chartedCol, revealed);

  // R61 / E58: 4-texelFetch bilinear fwidth territory borders STRICTLY masked by fog.r
  vec2 tc = rawUV * vec2(64.0, 48.0) - 0.5;
  ivec2 i0 = ivec2(floor(tc));
  vec2 tf = fract(tc);
  int tx0 = (i0.x & 63);
  int tx1 = ((i0.x + 1) & 63);
  int ty0 = clamp(i0.y, 0, 47);
  int ty1 = clamp(i0.y + 1, 0, 47);
  vec2 t00 = texelFetch(uTerrTex, ivec2(tx0, ty0), 0).rg;
  vec2 t10 = texelFetch(uTerrTex, ivec2(tx1, ty0), 0).rg;
  vec2 t01 = texelFetch(uTerrTex, ivec2(tx0, ty1), 0).rg;
  vec2 t11 = texelFetch(uTerrTex, ivec2(tx1, ty1), 0).rg;
  float terrMask = fog.r * revealed; // E58: territory is drawn only where the fog texture shows the ground
  // Probe look "Blend" (2026-12-12): style A (Spectrum Kite) borders. Each texel's owner (weak cells count as
  // neutral, id 255) gets a bilinear membership field; the owner with the largest field claims the pixel, and the
  // contour where the top two fields meet is the border, so regions are smooth shapes, not 64x48 squares.
  // Owner per texel; weak cells count as neutral (255). Branch-free and loop-free (FPS first): software GL runs
  // both sides of a branch, so the cost is in the op count.
  float o0 = (t00.g >= 0.08) ? floor(t00.r * 255.0 + 0.5) : 255.0;
  float o1 = (t10.g >= 0.08) ? floor(t10.r * 255.0 + 0.5) : 255.0;
  float o2 = (t01.g >= 0.08) ? floor(t01.r * 255.0 + 0.5) : 255.0;
  float o3 = (t11.g >= 0.08) ? floor(t11.r * 255.0 + 0.5) : 255.0;
  vec4 oId = vec4(o0, o1, o2, o3);
  vec4 oW = vec4((1.0 - tf.x) * (1.0 - tf.y), tf.x * (1.0 - tf.y), (1.0 - tf.x) * tf.y, tf.x * tf.y);
  // d(weight)/d(tf.x) and d(weight)/d(tf.y): the border gradient is analytic, because fwidth() of the V-shaped
  // difference drops to 0 on pixel quads that straddle the border and breaks the line into dashes.
  vec4 oGx = vec4(tf.y - 1.0, 1.0 - tf.y, -tf.y, tf.y);
  vec4 oGy = vec4(tf.x - 1.0, -tf.x, 1.0 - tf.x, tf.x);
  // Membership of each texel's owner: the summed weight of the texels with the same owner
  vec4 e0 = vec4(equal(oId, vec4(o0))), e1 = vec4(equal(oId, vec4(o1)));
  vec4 e2 = vec4(equal(oId, vec4(o2))), e3 = vec4(equal(oId, vec4(o3)));
  vec4 mem = vec4(dot(e0, oW), dot(e1, oW), dot(e2, oW), dot(e3, oW));
  // Top owner (largest membership), then the largest membership of a different owner
  float m1 = max(max(mem.x, mem.y), max(mem.z, mem.w));
  float own1 = mem.x >= m1 ? o0 : (mem.y >= m1 ? o1 : (mem.z >= m1 ? o2 : o3));
  vec4 e1st = vec4(equal(oId, vec4(own1)));
  vec4 memOther = mem * (1.0 - e1st) - e1st; // -1 where the texel is the top owner
  float m2 = max(max(memOther.x, memOther.y), max(memOther.z, memOther.w));
  float own2 = memOther.x >= m2 ? o0 : (memOther.y >= m2 ? o1 : (memOther.z >= m2 ? o2 : o3));
  bool hasSecond = m2 > -0.5;
  vec4 e2nd = vec4(equal(oId, vec4(own2)));
  vec2 bGrad = vec2(dot(e1st - e2nd, oGx), dot(e1st - e2nd, oGy));
  vec2 tcW = min(fwidth(tc), vec2(4.0)); // cap: tc jumps by 64 at the longitude seam
  // Pixel distance to the border in back-buffer pixels; widths are screen pixels times uRenderScale, with a floor in
  // back-buffer pixels, so the line stays solid (not jagged) at render scale 0.5.
  float bPx = hasSecond ? (m1 - m2) / max(abs(bGrad.x) * tcW.x + abs(bGrad.y) * tcW.y, 1e-4) : 1e4;
  bool owned1 = own1 < 249.5, owned2 = hasSecond && own2 < 249.5;
  float gOwn = mix(mix(t00.g, t10.g, tf.x), mix(t01.g, t11.g, tf.x), tf.y);
  vec3 tCol = uHivePal[int(own1) & 15];
  float edgeW = owned2 ? max(0.5, 0.8 * uRenderScale) : max(1.0, 1.6 * uRenderScale);
  float truceDash = (own1 >= 127.5) ? step(0.45, fract((wx + wy) * 32.0)) : 1.0;
  float bEdge = (1.0 - smoothstep(edgeW - 0.5, edgeW + 0.5, bPx)) * truceDash;
  float own1F = owned1 ? terrMask : 0.0;
  finalCol = mix(finalCol, mix(vec3(0.914, 0.933, 0.973), tCol, 0.6) * nightBoost, 0.11 * clamp(gOwn * 1.6, 0.5, 1.0) * own1F);
  finalCol = mix(finalCol, mix(vec3(0.969, 0.976, 1.0), tCol, 0.45), bEdge * 0.95 * own1F);
  float glow = (!owned1 && owned2) ? (1.0 - smoothstep(0.0, max(1.5, 3.0 * uRenderScale), bPx)) * terrMask : 0.0;
  finalCol = mix(finalCol, vec3(0.969, 0.976, 1.0), glow * 0.18);

  // R66: Dust Storm spiral cyclonic bands
  if (uStormInfo.w > 0.5 && uStormInfo.z > 0.001) {
    float sDx = wx - uStormInfo.x;
    if (sDx > 1.0) sDx -= 2.0; else if (sDx < -1.0) sDx += 2.0;
    vec2 sd = vec2(sDx * max(0.28, cos(uStormInfo.y * 1.626245)), wy - uStormInfo.y);
    float sr = length(sd) / uStormInfo.z;
    if (sr < 1.2) {
      float ang = atan(sd.y, sd.x) + sr * 5.0 - uTime * 2.1;
      float band = (0.5 + 0.5 * sin(ang * 3.0)) * (1.0 - smoothstep(0.15, 1.15, sr));
      finalCol = mix(finalCol, vec3(0.56, 0.42, 0.24), band * 0.42 * revealed);
    }
  }

  finalCol += vec3(0.18, 0.46, 0.66) * edgeLine * abyssFrontier * 0.10;
  finalCol += vec3(0.32, 0.86, 0.96) * liveScanRing * (0.14 + edgeLine * 0.22);

  // R19 Tectonic Quake volcanic fissure magma cracks
  if (uQuakeInfo.w > 0.005 && uQuakeInfo.z > 0.001) {
    float qDx = wx - uQuakeInfo.x;
    if (qDx > 1.0) qDx -= 2.0;
    else if (qDx < -1.0) qDx += 2.0;
    float qCosLat = max(0.28, cos(uQuakeInfo.y * 1.626245));
    float qDist = length(vec2(qDx * qCosLat, wy - uQuakeInfo.y));
    if (qDist < uQuakeInfo.z * 1.35) {
      float qNorm = qDist / uQuakeInfo.z;
      float crack = pow(ridged2(P * 58.0 + vec3(uSeedPhase * 0.2)), 4.0);
      float coreMask = (1.0 - smoothstep(0.0, 0.85, qNorm)) * uQuakeInfo.w;
      float pulse = 0.72 + 0.28 * sin(uTime * 7.5);
      float waveR = fract(uTime * 0.55);
      float ringBand = exp(-pow((qNorm - waveR) * 16.0, 2.0)) * (1.0 - waveR) * uQuakeInfo.w;
      float qVis = max(revealed, smoothstep(0.35, 0.75, uCamAlt));
      finalCol += vec3(1.0, 0.48, 0.16) * (crack * coreMask * 0.95 * pulse + ringBand * 0.55) * qVis;
    }
  }

  // R81: 4 Uniform-Branched Shader Diagnostic Lenses (0 extra fetches in Normal lens!)
  if (uLensMode > 0) {
    vec4 ld = texture(uLensTex, rawUV);
    vec3 lCol = (uLensMode == 1)
      ? vec3(ld.b * 0.85 + 0.10, ld.a * 0.72 + 0.15, 0.35 + ld.r * 0.55)
      : ((uLensMode == 2)
        ? vec3(ld.r * 0.92 + 0.14, ld.g * 0.78 + ld.a * 0.55, ld.b * 0.65 + 0.12)
        : vec3(ld.a * 0.95 + ld.b * 0.50, ld.r * 0.70 + 0.08, ld.g * 0.88 + 0.18));
    finalCol = mix(finalCol, lCol, 0.48 * max(0.28, revealed));
  }

  float fres = pow(1.0 - max(0.0, dot(P, V)), 3.4);
  vec3 limbCol = mix(vec3(0.20, 0.66, 0.96), vec3(0.42, 0.78, 0.92), uStormGlow * 0.40);
  limbCol = mix(limbCol, vec3(0.90, 0.54, 0.24), clamp(uRecession, 0.0, 1.0) * 0.65);
  finalCol += limbCol * fres * 0.44 * mix(0.22, mix(0.55, 1.0, liveMask), revealed);

  fragColor = vec4(finalCol, 1.0);
}`;

const ATMO_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uViewProj;
uniform float uRadius;
out vec3 vPos;
void main() {
  vPos = aPos * uRadius;
  gl_Position = uViewProj * vec4(vPos, 1.0);
}`;

const ATMO_FS = `#version 300 es
precision highp float;
in vec3 vPos;
uniform vec3 uCamPos;
uniform float uStormGlow;
uniform float uRecession;
uniform float uInvalidFlash;
uniform float uTime;
uniform float uConquest;
uniform float uStormKind;
uniform float uReducedMotion;
out vec4 fragColor;
void main() {
  vec3 N = normalize(vPos);
  vec3 V = normalize(uCamPos - vPos);
  float ndv = abs(dot(N, V));
  float fres = pow(clamp(1.0 - ndv, 0.0, 1.0), 3.6);
  float edgeSmooth = smoothstep(0.0, 0.12, ndv);
  vec3 col = mix(vec3(0.22, 0.68, 0.96), vec3(0.45, 0.74, 0.95), uStormGlow * 0.35);
  col = mix(col, vec3(0.36, 0.94, 0.82), clamp(uConquest, 0.0, 1.0) * 0.35);
  col = mix(col, vec3(0.92, 0.54, 0.24), clamp(uRecession, 0.0, 1.0) * 0.62);
  col = mix(col, vec3(0.96, 0.40, 0.46), clamp(uInvalidFlash, 0.0, 1.0) * 0.78);
  // R66: Polar Auroral Curtains during Ion/Solar Storms
  float polar = smoothstep(0.60, 0.86, abs(N.y)) * max(uStormGlow, step(1.5, uStormKind));
  float waveT = (uReducedMotion > 0.5) ? 0.0 : uTime * 1.6;
  float curtain = 0.5 + 0.5 * sin(atan(N.x, N.z) * 7.0 + waveT + N.y * 9.0);
  vec3 aurCol = (uStormKind > 1.5) ? vec3(0.42, 0.86, 1.0) : vec3(0.98, 0.74, 0.28);
  col += aurCol * polar * curtain * 0.55;
  float boost = 1.0 + clamp(uInvalidFlash, 0.0, 1.0) * 0.65;
  fragColor = vec4(col * fres * 0.72 * boost * edgeSmooth, fres * 0.62 * boost * edgeSmooth);
}`;

// R67: Procedural Cosmic-Dust Skybox (replaces STAR_VS/FS at 0 net draw delta)
const SKYBOX_VS = `#version 300 es
precision highp float;
out vec2 vNdc;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vNdc = p;
  gl_Position = vec4(p, 0.9999, 1.0);
}`;

const SKYBOX_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform vec2 uProjScale;
uniform float uTime;
uniform float uSeedPhase;
out vec4 fragColor;

float skyHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

void main() {
  vec3 dir = normalize(uCamFwd + uCamRight * (vNdc.x * uProjScale.x) + uCamUp * (vNdc.y * uProjScale.y));
  // Tilted galactic dust plane
  float galLat = dot(dir, normalize(vec3(0.28, 0.82, -0.50)));
  float band = exp(-galLat * galLat * 14.0);
  float wisp = sin(dir.x * 9.0 + uSeedPhase) * cos(dir.z * 7.0 - dir.y * 5.0);
  vec3 bg = vec3(0.010, 0.016, 0.030);
  bg += vec3(0.032, 0.048, 0.088) * band * (0.65 + 0.35 * wisp);
  bg += vec3(0.042, 0.022, 0.056) * band * max(0.0, -wisp) * 0.55;

  // Faint distant ring galaxy
  vec3 galDir = normalize(vec3(-0.62, 0.34, -0.71));
  float gAng = acos(clamp(dot(dir, galDir), -1.0, 1.0));
  float ring = exp(-pow((gAng - 0.055) * 48.0, 2.0)) * 0.12 + exp(-gAng * 55.0) * 0.18;
  bg += vec3(0.46, 0.62, 0.92) * ring;

  // Multi-spectral O/B/A/F/G/K/M procedural starfield
  vec3 cell = floor(dir * 165.0);
  float h = skyHash(cell);
  if (h > 0.982) {
    vec3 f = fract(dir * 165.0) - 0.5;
    float d2 = dot(f, f);
    float star = smoothstep(0.16, 0.008, d2);
    float tw = 0.78 + 0.22 * sin(uTime * 1.5 + h * 190.0);
    float sp = fract(h * 73.1);
    vec3 sCol = (sp < 0.25) ? vec3(0.68, 0.82, 1.0)
              : ((sp < 0.60) ? vec3(0.95, 0.96, 1.0)
              : ((sp < 0.85) ? vec3(1.0, 0.88, 0.66) : vec3(1.0, 0.64, 0.46)));
    bg += sCol * star * tw * (0.45 + 0.55 * fract(h * 19.7));
  }
  fragColor = vec4(bg, 1.0);
}`;

// A5.3a: Single-Draw WebGL2 Instanced 3D Morphing Diamond Probes (20 B/probe zero-pack, uSliceAge[16], 7 Lineages, Hemisphere Cull)
const PROBE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in float aMat;
layout(location=3) in vec4 aInstFloat;  // [px, py, vx, vy] or [px, py, alt, phase] when bit 23/27 set
layout(location=4) in uint aInstPacked; // frozen 32-bit packedRoleTierFactionState

uniform mat4 uViewProj;
uniform vec3 uCamDir;
uniform float uHorizonDot;
uniform vec3 uSun;
uniform float uTime;
uniform float uZoom;
uniform float uProbeScale;
uniform float uSubTickDt;
uniform int uBlockSize;
uniform int uRenderStride;
uniform float uSliceAge[16];
uniform vec3 uLineageScale[7];
uniform int uLineageOfFaction[16];
uniform vec2 uSilPts[56]; // probe rebuild: 7 lineage outlines x 8 rim points (buildProbeSilhouetteTable)
uniform vec2 uSilM[7];    // facet centre per lineage
uniform vec3 uCamRight;   // probes stand facing the camera, nose up, as in the approved preview
uniform vec3 uCamUp;
uniform vec3 uCamBack;
uniform vec3 uHivePal[16];
uniform sampler2D uFogTex;
uniform sampler2D uGeoTex;
uniform int uThermalMask; // R100 Wave C5: bitmask of Condensed factions emitting Nightside Thermal Signatures (W4+)

out vec3 vNorm;
out vec3 vColor;
out float vMat;
out float vEmissive;
out vec3 vLocal;  // unmorphed mesh position: spectrum angle and cross lines (probe look "Blend")
out vec3 vWorld;  // world position: flat facet normal in PROBE_FS
out float vDanger; // phage danger flash weight, applied after the style A spectrum (red stays the danger cue)
out float vThermal; // R100 Wave C5: Nightside Thermal Signature glow for MK-IV/MK-V Condensed elites

vec3 worldToSphere(vec2 w) {
  float lon = w.x * 3.14159265;
  float lat = clamp(w.y * 1.626245, -1.48, 1.48);
  float c = cos(lat);
  return vec3(c * sin(lon), sin(lat), c * cos(lon));
}

void main() {
  uint role      =  aInstPacked         & 7u;
  uint tier      = (aInstPacked >>  3u) & 7u;
  uint faction   = (aInstPacked >>  6u) & 15u;
  uint ecotype   = (aInstPacked >> 14u) & 3u;
  uint cargo     = (aInstPacked >> 16u) & 7u;
  uint repMorph  = (aInstPacked >> 19u) & 15u;
  uint airborne  = (aInstPacked >> 23u) & 1u;
  uint marine    = (aInstPacked >> 24u) & 1u;
  uint plasmid   = (aInstPacked >> 25u) & 1u;
  uint phage     = (aInstPacked >> 26u) & 1u;
  uint isChain   = (aInstPacked >> 27u) & 1u;
  uint heading16 = (aInstPacked >> 28u) & 15u;

  int instIdx = gl_InstanceID * max(1, uRenderStride);
  int sliceIdx = clamp(instIdx / max(1, uBlockSize), 0, 15);
  float age = clamp(uSliceAge[sliceIdx] + uSubTickDt, 0.0, 0.35);

  bool isElevated = (airborne != 0u) || (isChain != 0u);
  vec2 pWorld = aInstFloat.xy;
  float alt = 0.0022;
  float yaw = float(heading16) * 0.39269908;
  if (!isElevated) {
    pWorld += aInstFloat.zw * age;
    pWorld.x = mod(pWorld.x + 1.0, 2.0) - 1.0;
    pWorld.y = clamp(pWorld.y, -0.84, 0.84);
    if (abs(aInstFloat.z) + abs(aInstFloat.w) > 1e-5) {
      yaw = atan(-aInstFloat.z, aInstFloat.w);
    }
    if (marine != 0u) alt = 0.0014;
  } else {
    alt = max(0.0025, aInstFloat.z);
    yaw = aInstFloat.w;
  }

  vec3 sphereN = worldToSphere(pWorld);
  // Hemisphere Backface Cull (~50% of 262k probes clipped before rasterizer)
  if (dot(sphereN, uCamDir) < uHorizonDot) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec2 geoUV = vec2((pWorld.x + 1.0) * 0.5, clamp((pWorld.y + 0.85) / 1.70, 0.0, 1.0));
  float sunDot = dot(sphereN, normalize(uSun));
  bool thermalSig = (uThermalMask != 0) && (((uThermalMask >> int(faction)) & 1) != 0) && (tier >= 3u) && (sunDot < 0.05);
  if (faction != 0u && !thermalSig && texture(uFogTex, geoUV).g < 0.08) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  // Probe rebuild: the lineage's own silhouette (rim points from uSilPts; a low pyramid over the facet centre)
  int facIdx = int(faction);
  int linIdx = clamp(uLineageOfFaction[facIdx], 0, 6);
  vec2 silM = uSilM[linIdx];
  vec3 lp = (aMat > 1.5) ? vec3(uSilPts[linIdx * 8 + clamp(int(aPos.x + 0.5), 0, 7)], 0.0)
                         : vec3(silM, aPos.z > 0.0 ? 0.32 : -0.2);
  vec3 silLocal = lp - vec3(silM, 0.0);
  // Role morphing (R63) + repMorph seed emergence; lineage scale (R70) keeps only its thickness (z)
  float m = (repMorph > 0u) ? (float(repMorph) / 15.0) : 1.0;
  if (role == 0u) {
    lp.x *= mix(1.0, 1.18, m);
    if (lp.z > 0.3) lp.z *= 0.86; // flatter top apex (silhouette apex z is 0.32)
  } else if (role == 1u) {
    lp.y *= mix(1.0, 1.42, m);
    lp.x *= mix(1.0, 0.72, m);
    if (airborne != 0u && silLocal.y <= 0.001) lp.x *= 1.45; // wider tail at and below the facet centre (unscaled shape y)
  } else if (role == 2u) {
    lp.x *= 1.20; lp.z *= 0.88;
  } else if (role == 3u) {
    lp.y *= 1.28; lp.x *= 1.12; lp.z *= 1.10;
  } else if (role == 4u) {
    lp.z *= 1.38; lp.x *= 0.96;
  } else if (role == 5u) {
    lp.z *= 1.65; lp.x *= 1.15;
  } else if (role == 6u) {
    lp *= 2.35;
  }

  lp.z *= uLineageScale[linIdx].z;

  float tierSc = 1.0 + float(tier) * 0.11;
  float sc = uProbeScale * tierSc;
  if (repMorph > 0u) sc *= (0.35 + 0.65 * m);

  // Probe rebuild: the silhouette stands facing the camera with its foot on the ground and its nose up, as in the
  // approved preview; the heading only leans it a little (at most about 7 degrees), like the preview's small tilt.
  float lean = 0.12 * sin(yaw);
  float cl = cos(lean), sl = sin(lean);
  vec3 rp = vec3(lp.x * cl - lp.y * sl, lp.x * sl + lp.y * cl, lp.z) * sc;
  float hGeo = max(-0.05, texture(uGeoTex, geoUV).r * 1.50 - 0.50) * 0.024;
  vec3 worldPos = sphereN * (1.0015 + hGeo + alt) + uCamRight * rp.x + uCamUp * rp.y + uCamBack * rp.z;
  vNorm = uCamBack * sign(aNorm.z + 1e-4);

  vec3 baseCol = uHivePal[facIdx];
  // Distant cargo clamp (R61: <= 0.25 at zoom >= 0.35)
  if (cargo > 0u) {
    float cargoMix = mix(0.45, 0.22, smoothstep(0.28, 0.42, uZoom));
    vec3 cTint = (cargo >= 5u) ? vec3(0.98, 0.78, 0.30) : vec3(0.32, 0.90, 0.80);
    baseCol = mix(baseCol, cTint, cargoMix);
  }
  if (ecotype == 1u) baseCol = mix(baseCol, vec3(0.95, 0.68, 0.28), 0.22);
  else if (ecotype == 2u) baseCol = mix(baseCol, vec3(0.62, 0.90, 1.00), 0.22);
  else if (ecotype == 3u) baseCol = mix(baseCol, vec3(0.24, 0.82, 0.78), 0.24);
  if (phage != 0u) baseCol = mix(baseCol, vec3(0.98, 0.28, 0.44), 0.45 + 0.25 * sin(uTime * 8.0));
  else if (plasmid != 0u) baseCol = mix(baseCol, vec3(0.82, 0.56, 1.0), 0.35);

  float nightBoost = 1.0 + 0.45 * smoothstep(0.15, -0.25, sunDot);
  vColor = baseCol;
  vMat = aMat;
  vThermal = thermalSig ? (0.72 + 0.28 * sin(uTime * 5.0 + float(faction))) : 0.0;
  vEmissive = ((isChain != 0u || role == 6u || thermalSig) ? 1.45 : 1.0) * nightBoost;
  vLocal = silLocal;
  vWorld = worldPos;
  vDanger = (phage != 0u) ? (0.45 + 0.25 * sin(uTime * 8.0)) : 0.0;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}`;

// Probe look "Blend" (the Maintainer, 2026-12-12; docs/DECISIONS.md): style A (Spectrum Kite) at Surface and
// Region zoom: pastel spectrum facets tinted 45% to the faction colour, a light rim and, at Surface zoom, light cross
// lines; style E at Orbit zoom: a faction-colour outline only. Line widths are screen pixels (uRenderScale), min 1 px.
const PROBE_FS = `#version 300 es
precision highp float;
in vec3 vNorm;
in vec3 vColor;
in float vMat;
in float vEmissive;
in vec3 vLocal;
in vec3 vWorld;
in float vDanger;
in float vThermal;
uniform vec3 uSun;
uniform vec3 uKiteLight;    // probe rebuild: light from the screen's upper left, as in the preview's facet shade
uniform float uProbeLook;   // 0 = style A, 1 = style E (outline)
uniform float uProbeCross;  // 1 = draw the cross lines (Surface zoom)
uniform float uRenderScale;
out vec4 fragColor;
const vec3 KITE_LINE = vec3(0.969, 0.976, 1.0);
vec3 innateSpectrum(float t) {
  vec3 s0 = vec3(0.965, 0.635, 0.675), s1 = vec3(0.957, 0.831, 0.549), s2 = vec3(0.675, 0.894, 0.729);
  vec3 s3 = vec3(0.612, 0.863, 0.902), s4 = vec3(0.765, 0.690, 0.929);
  float f = fract(t) * 5.0;
  vec3 a = f < 1.0 ? s0 : (f < 2.0 ? s1 : (f < 3.0 ? s2 : (f < 4.0 ? s3 : s4)));
  vec3 b = f < 1.0 ? s1 : (f < 2.0 ? s2 : (f < 3.0 ? s3 : (f < 4.0 ? s4 : s0)));
  return mix(a, b, fract(f));
}
void main() {
  // Distance to the rim (the equator ring, vMat 2.0) in back-buffer pixels
  float rimPx = (2.0 - vMat) / max(fwidth(vMat), 1e-4);
  if (uProbeLook > 0.5) {
    if (rimPx > max(1.0, 0.9 * uRenderScale)) discard;
    vec3 outCol = vColor * 0.85;
    if (vThermal > 0.01) outCol = mix(outCol, vec3(1.0, 0.44, 0.14), vThermal * 0.82);
    fragColor = vec4(outCol, 1.0);
    return;
  }
  vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (dot(N, vNorm) < 0.0) N = -N;
  float v = clamp(dot(N, uKiteLight), 0.0, 1.0);
  // Iter 3 Hybrid Palette diamond probe: dark faceted obsidian hull + crisp luminous role/faction core inlay
  vec3 obsidianHull = mix(vec3(0.045, 0.056, 0.070), vec3(0.18, 0.21, 0.25), pow(v, 1.35));
  float coreMask = smoothstep(1.38, 0.42, vMat);
  vec3 col = mix(obsidianHull, vColor * (0.95 + 0.35 * vEmissive), coreMask * 0.88);
  col += vColor * (0.14 + 0.18 * v) * (1.0 - coreMask);
  // Derivatives stay outside the per-fragment branch (undefined in non-uniform control flow)
  float cx = abs(vLocal.x) / max(fwidth(vLocal.x), 1e-5), cy = abs(vLocal.y) / max(fwidth(vLocal.y), 1e-5);
  if (uProbeCross > 0.5 && vLocal.z > 0.001) {
    float crossA = 1.0 - smoothstep(0.3, 0.3 + max(1.0, 0.6 * uRenderScale), min(cx, cy));
    col = mix(col, mix(KITE_LINE, vColor, 0.45), crossA * 0.42);
  }
  col = mix(col, vec3(0.98, 0.28, 0.44), vDanger);
  if (vThermal > 0.01) col = mix(col, vec3(1.0, 0.44, 0.14), vThermal * 0.75);
  float rimW = max(0.85, 1.0 * uRenderScale);
  col = mix(col, mix(KITE_LINE, vColor, 0.55), (1.0 - smoothstep(rimW - 0.4, rimW + 0.4, rimPx)) * 0.82);
  fragColor = vec4(col, 1.0);
}`;

export const SHADER_SOURCES = Object.freeze({
  PLANET_VS,
  PLANET_FS,
  ATMO_VS,
  ATMO_FS,
  SKYBOX_VS,
  SKYBOX_FS,
  PROBE_VS,
  PROBE_FS
});

// Pass 4: Grounded Contact AO Shadows & Permanent Strip-Mining Scar Craters
const REND_SHADOW_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aQuad;
layout(location=1) in vec4 iPosScale;
layout(location=2) in vec4 iNormType;
layout(location=3) in vec4 iTintSeed;
uniform mat4 uViewProj;
out vec2 vUV;
out float vTypeAlpha;
out vec3 vTint;
out float vSeed;
void main() {
  vec3 up = normalize(iNormType.xyz);
  vec3 ref = abs(up.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(ref, up));
  vec3 t2 = cross(up, t1);
  float ca = cos(iTintSeed.a), sa = sin(iTintSeed.a);
  vec3 right = t1 * ca + t2 * sa;
  vec3 fwd   = -t1 * sa + t2 * ca;
  vec3 worldPos = iPosScale.xyz + (right * aQuad.x + fwd * aQuad.y) * iPosScale.w;
  vUV = aQuad;
  vTypeAlpha = iNormType.w;
  vTint = iTintSeed.rgb;
  vSeed = iTintSeed.a;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}`;

const REND_SHADOW_FS = `#version 300 es
precision highp float;
in vec2 vUV;
in float vTypeAlpha;
in vec3 vTint;
in float vSeed;
out vec4 fragColor;
void main() {
  if (vTypeAlpha <= 1.0) {
    float r = length(vUV - vec2(0.08, -0.08));
    float a = (1.0 - smoothstep(0.22, 0.92, r)) * vTypeAlpha;
    if (a < 0.015) discard;
    fragColor = vec4(0.008, 0.014, 0.024, a);
    return;
  }
  float intens = clamp(vTypeAlpha - 1.0, 0.0, 1.0);
  float ang = atan(vUV.y, vUV.x);
  float d = length(vUV) * (1.0 + 0.14 * sin(ang * 5.0 + vSeed) + 0.08 * cos(ang * 9.0 - vSeed * 2.0));
  if (d > 0.98) discard;
  float pit = 1.0 - smoothstep(0.24, 0.58, d);
  float rim1 = exp(-pow((d - 0.42) * 14.0, 2.0));
  float rim2 = exp(-pow((d - 0.68) * 12.0, 2.0));
  float halo = (1.0 - smoothstep(0.55, 0.96, d)) * 0.55;
  float alpha = clamp((pit * 0.88 + rim1 * 0.52 + rim2 * 0.36 + halo * 0.45) * intens, 0.0, 0.92);
  if (alpha < 0.02) discard;
  vec3 col = mix(vec3(0.012, 0.018, 0.028), vec3(0.075, 0.095, 0.125), rim1 * 0.72 + rim2 * 0.50);
  col += vTint * (rim1 * 0.34 + rim2 * 0.20 + pit * 0.08);
  fragColor = vec4(col, alpha);
}`;

// Passes 5..17: Unified Z-Buffered Sculpted 3D Monolith Shader (13 distinct 3D meshes, 1 shader bind!)
const REND_MESH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in float aMat;
layout(location=3) in vec4 iPosScale;
layout(location=4) in vec4 iNormYaw;
layout(location=5) in vec4 iRotHeight;
layout(location=6) in vec4 iHullState;
layout(location=7) in vec4 iAccentPhase;
uniform mat4 uViewProj;
out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vSurfUp;
out float vMat;
out vec3 vHull;
out vec3 vAccent;
out float vTier;
out float vState;
out float vPhase;
out float vLocalZ;
out vec2 vLocalXY;
void main() {
  vec3 up = normalize(iNormYaw.xyz);
  vec3 ref = abs(up.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(ref, up));
  vec3 t2 = cross(up, t1);
  float cy = cos(iNormYaw.w), sy = sin(iNormYaw.w);
  vec3 right = t1 * cy + t2 * sy;
  vec3 fwd   = -t1 * sy + t2 * cy;

  float hScale = max(0.05, iRotHeight.z);
  vec3 lp = vec3(aPos.x, aPos.y, aPos.z * hScale);
  vec3 ln = normalize(vec3(aNorm.x, aNorm.y, aNorm.z / hScale));

  float cp = cos(iRotHeight.x), sp = sin(iRotHeight.x);
  lp = vec3(lp.x, lp.y * cp - lp.z * sp, lp.y * sp + lp.z * cp);
  ln = vec3(ln.x, ln.y * cp - ln.z * sp, ln.y * sp + ln.z * cp);

  float cr = cos(iRotHeight.y), sr = sin(iRotHeight.y);
  lp = vec3(lp.x * cr + lp.z * sr, lp.y, -lp.x * sr + lp.z * cr);
  ln = vec3(ln.x * cr + ln.z * sr, ln.y, -ln.x * sr + ln.z * cr);

  vec3 worldPos = iPosScale.xyz + (right * lp.x + fwd * lp.y + up * lp.z) * iPosScale.w;
  vec3 worldNorm = normalize(right * ln.x + fwd * ln.y + up * ln.z);

  vWorldPos = worldPos;
  vWorldNorm = worldNorm;
  vSurfUp = up;
  vMat = aMat;
  vHull = iHullState.rgb;
  vAccent = iAccentPhase.rgb;
  vTier = iRotHeight.w;
  vState = iHullState.a;
  vPhase = iAccentPhase.a;
  vLocalZ = aPos.z;
  vLocalXY = aPos.xy;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}`;

const REND_MESH_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vSurfUp;
in float vMat;
in vec3 vHull;
in vec3 vAccent;
in float vTier;
in float vState;
in float vPhase;
in float vLocalZ;
in vec2 vLocalXY;
uniform vec3 uSunDir;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uStormGlow;
uniform float uKite; // probe look "Blend": 1 = style A structure (Core, Relay, Cache), 2 = style A mandala ring, 0 = off
out vec4 fragColor;
vec3 kiteSpectrum(float t) {
  vec3 s0 = vec3(0.965, 0.635, 0.675), s1 = vec3(0.957, 0.831, 0.549), s2 = vec3(0.675, 0.894, 0.729);
  vec3 s3 = vec3(0.612, 0.863, 0.902), s4 = vec3(0.765, 0.690, 0.929);
  float f = fract(t) * 5.0;
  vec3 a = f < 1.0 ? s0 : (f < 2.0 ? s1 : (f < 3.0 ? s2 : (f < 4.0 ? s3 : s4)));
  vec3 b = f < 1.0 ? s1 : (f < 2.0 ? s2 : (f < 3.0 ? s3 : (f < 4.0 ? s4 : s0)));
  return mix(a, b, fract(f));
}
void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uSunDir);
  vec3 U = normalize(vSurfUp);
  vec3 H = normalize(L + V);

  float ndotl = dot(N, L);
  float sunDiff = max(0.0, ndotl);
  float skyFill = 0.5 + 0.5 * dot(N, U);
  float bounce = max(0.0, dot(N, normalize(-L + U * 0.65))) * 0.24;
  float fres = pow(1.0 - max(0.0, dot(N, V)), 2.7);
  float baseAO = 0.62 + 0.38 * smoothstep(-0.04, 0.30, vLocalZ);

  int mt = int(vMat + 0.5);
  vec3 col;
  // Flat facet normal for the style A structure look; derivatives stay outside the per-fragment mt branches
  vec3 kNf = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));

  if (mt == 0) {
    // M7 / 90-10 restraint: deep matte obsidian hull, rim accent capped at 0.15
    vec3 skyTint = mix(vec3(0.025, 0.045, 0.078), vec3(0.085, 0.130, 0.190), skyFill);
    float spec = pow(max(0.0, dot(N, H)), 42.0) * (0.34 + vTier * 0.16) * smoothstep(-0.18, 0.25, ndotl);
    vec3 rimCol = mix(vec3(0.36, 0.54, 0.72), vAccent, 0.15);
    col = (vHull * (0.36 + sunDiff * 0.94 + bounce) + skyTint * 0.30) * baseAO;
    col += vec3(0.72, 0.84, 0.94) * spec + rimCol * fres * (0.18 + vTier * 0.12);
  } else if (mt == 1) {
    // M7 / 90-10 restraint: brushed dark gunmetal bevel, accent mix capped at 0.06 + vTier * 0.06
    vec3 metal = mix(vHull * 1.55 + vec3(0.11, 0.14, 0.19), vAccent, 0.06 + vTier * 0.06);
    float spec = pow(max(0.0, dot(N, H)), 64.0) * (0.58 + vTier * 0.20) * smoothstep(-0.20, 0.25, ndotl);
    vec3 rimCol = mix(vec3(0.64, 0.78, 0.90), vAccent, 0.15);
    col = (metal * (0.40 + sunDiff * 1.02 + bounce * 1.1)) * baseAO;
    col += vec3(0.88, 0.94, 0.99) * spec + rimCol * fres * (0.24 + vTier * 0.14);
  } else if (mt == 2) {
    float pulse = 0.92 + 0.12 * sin(uTime * 3.0 + vPhase);
    float boost = 1.08 + vTier * 0.20 + max(0.0, vState) * 0.52;
    float viewShade = 0.82 + 0.18 * max(0.0, dot(N, V));
    col = vAccent * boost * pulse * viewShade;
  } else if (mt == 3) {
    float facetLit = 0.42 + sunDiff * 0.92 + skyFill * 0.26 + bounce * 0.5;
    float spec = pow(max(0.0, dot(N, H)), 96.0) * 1.18 * smoothstep(-0.20, 0.25, ndotl);
    col = vAccent * facetLit;
    col += mix(vec3(0.88, 0.96, 1.0), vAccent * 1.35, 0.45) * fres * 0.72 + vec3(0.95, 0.99, 1.0) * spec;
  } else {
    float mp = 0.5 + 0.5 * sin(uTime * 3.6 + vPhase + vLocalZ * 8.0);
    vec3 hot = mix(vAccent, vec3(1.0, 0.92, 0.52), 0.55);
    col = mix(vec3(0.92, 0.26, 0.06), hot, 0.42 + 0.58 * mp) * (1.28 + 0.24 * mp);
  }

  // Probe look "Blend" (2026-12-12): style A (Spectrum Kite) on structures at every zoom. Pastel spectrum facets
  // tinted 45% to the owner colour, flat facet light from the sun, and a light silhouette rim. Rings: light lines with
  // a 50% owner tint. Magma (mt 4) keeps its look.
  if (uKite > 0.5 && mt != 4) {
    vec3 kLine = vec3(0.969, 0.976, 1.0);
    if (uKite > 1.5) {
      // Keep dark accents dark (locked-node ring cue) and the vState charge-up brightening
      float aMax = max(vAccent.r, max(vAccent.g, vAccent.b));
      // Charge-up (vState above its 0.5 rest level) adds accent colour and light; scale so no channel clips, so the hue
      // (the owner tint, the gold sling charge) survives.
      float charge = clamp(vState - 0.5, 0.0, 1.0);
      // Core mandala rings carry XP in vTier as 2 + xp (other rings: vTier <= 1, xp 0): brighter and lighter with XP
      float xp = vTier >= 2.0 ? clamp(vTier - 2.0, 0.0, 1.0) : 0.0;
      col = mix(kLine, vAccent, 0.5 + 0.35 * charge) * (mt == 2 ? 1.15 : 0.72 + 0.28 * sunDiff)
          * clamp(aMax * 1.6, 0.15, 1.0) * (1.0 + charge * 0.5) * (1.0 + 0.35 * xp);
      col /= max(1.0, max(col.r, max(col.g, col.b)));
      col = mix(col, kLine, 0.30 * xp);
    } else if (mt == 2) {
      float pulse = 0.92 + 0.12 * sin(uTime * 3.0 + vPhase);
      col = mix(vAccent, kLine, 0.5) * (1.05 + max(0.0, vState) * 0.4) * pulse;
    } else {
      // Iter 3 Monolithic Obsidian-Basalt Shading: dark chiseled stone + crisp silver bevel specular
      vec3 Nf = dot(kNf, N) < 0.0 ? -kNf : kNf;
      float kv = clamp(dot(Nf, L), 0.0, 1.0);
      vec3 obs = mix(vec3(0.042, 0.050, 0.060), vec3(0.20, 0.23, 0.27), pow(kv, 1.25));
      float sp = pow(max(0.0, dot(Nf, H)), 48.0) * 0.55;
      float rim = smoothstep(0.76, 0.94, 1.0 - max(0.0, dot(N, V)));
      col = (obs * (0.65 + 0.35 * skyFill) + vec3(0.72, 0.80, 0.88) * sp) * baseAO;
      col = mix(col, mix(kLine, vAccent, 0.25), rim * 0.45);
    }
  }

  // Senescence flicker (>78% age: vState < 0)
  if (vState < -0.005) {
    float sen = clamp(-vState, 0.0, 1.0);
    float flk = step(0.24 + sen * 0.34, fract(sin(floor(uTime * (8.0 + sen * 12.0)) * 127.1 + vPhase * 31.7) * 43758.5453));
    if (mt == 2) col *= mix(0.20, 1.0, flk);
    else col = mix(col, vec3(0.22, 0.18, 0.16), sen * 0.26);
  }

  // Hover / Followed / Apex / Emergence highlight pulse (vState > 0.75). Not on style A rings: their charge-up above
  // already brightens them with the hue kept, and this Fresnel add turned their grazing edges pale.
  if (vState > 0.75 && uKite < 1.5) {
    float sel = clamp((vState - 0.75) * 1.4, 0.0, 1.0);
    float sp = 0.65 + 0.35 * sin(uTime * 5.2);
    col += mix(vAccent, vec3(1.0, 0.92, 0.68), 0.45) * fres * sel * sp * 0.85;
  }

  col += vec3(0.95, 0.78, 0.38) * fres * uStormGlow * 0.20;
  fragColor = vec4(col, 1.0);
}`;

// Pass 18: Volumetric Translucent Spotlight / Ping Spire / Revelation Pillar Cones
const REND_CONE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec4 iPosBaseR;
layout(location=3) in vec4 iNormHeight;
layout(location=4) in vec4 iColorAlpha;
layout(location=5) in vec4 iParams;
uniform mat4 uViewProj;
out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vColor;
out float vAlpha;
out float vZ;
out float vPulse;
out float vPhase;
void main() {
  vec3 up = normalize(iNormHeight.xyz);
  vec3 ref = abs(up.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(ref, up));
  vec3 t2 = cross(up, t1);
  float rad = mix(1.0, iParams.x, aPos.z) * iPosBaseR.w;
  vec3 worldPos = iPosBaseR.xyz + (t1 * aPos.x + t2 * aPos.y) * rad + up * (aPos.z * iNormHeight.w);
  vec3 worldNorm = normalize(t1 * aNorm.x + t2 * aNorm.y);
  vWorldPos = worldPos;
  vWorldNorm = worldNorm;
  vColor = iColorAlpha.rgb;
  vAlpha = iColorAlpha.a;
  vZ = aPos.z;
  vPulse = iParams.y;
  vPhase = iParams.z;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}`;

const REND_CONE_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vColor;
in float vAlpha;
in float vZ;
in float vPulse;
in float vPhase;
uniform vec3 uCamPos;
uniform float uTime;
out vec4 fragColor;
void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  float edge = 0.28 + 0.72 * pow(abs(dot(N, V)), 1.25);
  float baseIn = smoothstep(0.0, 0.04, vZ);
  float vFade = pow(1.0 - clamp(vZ, 0.0, 1.0), 1.42);
  float baseHot = exp(-vZ * 7.5) * 0.55;
  float shimmer = 0.84 + 0.16 * sin(vZ * 20.0 - uTime * vPulse + vPhase);
  float a = vAlpha * edge * baseIn * (vFade + baseHot) * shimmer;
  if (a < 0.004) discard;
  fragColor = vec4(vColor * (1.0 + baseHot * 0.55), a);
}`;

const LINE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aColor;
uniform mat4 uViewProj;
out vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

const LINE_FS = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 fragColor;
void main() {
  fragColor = vColor;
}`;

// Wave A5 (R24): Batched Tapered Ribbon shader for Physarum Arterial Conduits (1 draw call -> total <= 20)
const RIBBON_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUv;
layout(location=2) in vec4 aColor;
uniform mat4 uViewProj;
out vec2 vUv;
out vec4 vColor;
void main() {
  vUv = aUv;
  vColor = aColor;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

const RIBBON_FS = `#version 300 es
precision highp float;
uniform float uTime;
in vec2 vUv;
in vec4 vColor;
out vec4 fragColor;
void main() {
  float edge = 1.0 - abs(vUv.y);
  float core = smoothstep(0.0, 0.65, edge);
  float pulse = 0.72 + 0.28 * sin(vUv.x * 18.0 - uTime * 2.4);
  float a = vColor.a * core * pulse;
  fragColor = vec4(vColor.rgb * (0.90 + 0.35 * core), a);
}`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error('WebGL2 shader compile error: ' + gl.getShaderInfoLog(s));
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('WebGL2 program link error: ' + gl.getProgramInfoLog(p));
  }
  return p;
}

export class NMBRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.hudCanvas = typeof document !== 'undefined' ? document.getElementById('hudCanvas') : null;
    this.hudCtx = this.hudCanvas ? this.hudCanvas.getContext('2d') : null;
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance' });
    if (!this.gl) {
      throw new Error('WebGL2 is required to render the 3D planet. Please enable WebGL2 in your browser.');
    }

    this.w = 1280;
    this.h = 720;
    this.dpr = 1; // GL back-buffer pixels per CSS pixel (device DPR x renderScale)
    this.hudDpr = 1; // 2D HUD canvas pixels per CSS pixel (device DPR; the HUD text stays sharp)
    // Lag fix 2026-12-12: adaptive render scale (src/ux/render_scale.js, GAME.render)
    this.renderScale = 1;
    this._scaleState = { scale: 1, cap: 1, ema: 0, slowT: 0, fastT: 0, bad: Infinity, badT: 0, key: false, kw: 0, kh: 0, kd: 0, fixed: null };

    // Massive planetary camera: 135x continuous zoom (0.022 surface basin -> 2.97 full planet orbit)
    this.zoom = 0.10;
    this.targetZoom = 0.10;
    this._coreX = -0.32;
    this._coreY = 0.08;
    this.camLon = this._coreX * Math.PI;
    this.camLat = this._coreY * LAT_SCALE;
    this.targetLon = this.camLon;
    this.targetLat = this.camLat;
    this.camYaw = 0.0;
    this.targetYaw = 0.0;
    this.camTilt = 0.82;
    this.targetTilt = 0.82;
    this._camInit = false;

    this.lensAttention = false;
    this.lensResources = false;
    this.lensTerritory = false;
    this._lensTerritoryFade = 0.0;
    this._lensAttentionFade = 0.0;
    this._lensResourcesFade = 0.0;
    this._invalidFlash = 0.0;
    this.hoverWorld = null;
    this.hoveredProbeIdx = -1;
    this.followedProbeIdx = -1;

    // M2.5 GPU Overhaul state & public telemetry/controls
    this.showProfiler = false;
    this.theaterMode = false;
    // M2.5 M4 (A5.3d): UI-only telemetry fed by main.js (active R62-HW tier, audio voices) + lazy GPU timer
    this.m25ux = {
      activeTier: null, // { tier, maxProbes, source } from src/ux/hw_tier_pref.js
      reducedMotion: false, // OS prefers-reduced-motion (visual only; sim uses config.reducedMotion)
      audioVoices: 0,
      simRing: createSampleRing(60),
      gpu: { supported: null, ext: null, query: null, ms: NaN }
    };
    this.lensMode = 0;
    this.colorblindMode = 'normal';
    this.biomePalettes = BIOME_PALETTES;
    this._biomeIdx = 5; // Classic Bioluminescent Deep Slate default; auto-seeded per engine.seed
    this._biomeExplicit = false;
    this.sunVec = [0.60, 0.38, 0.70];
    this._sunAngle = 0.0;
    this._sunAngleOverride = null;
    this._routeStyleOverride = null;
    this._conquestOverride = null;
    this.e59Stride = 1;
    this._e59FrameMs = 4.0;
    this._e59LowStreak = 0;
    this.lastFrameMs = 1.0;
    this.drawAssertViolations = 0;
    this._lastFogUploadMs = 0;
    this._lastTerrUploadMs = 0;
    this._lastTerrUploadT = -Infinity;
    this._lastLensUploadT = -Infinity;
    this._lastDirtySliceBytes = 0;

    // Zero-GC pre-allocated uniform & texture backing buffers
    this._uBiomePalBuf = new Float32Array(24);
    this._uHivePalBuf = new Float32Array(48);
    this._uLineageScaleBuf = new Float32Array(21);
    for (let l = 0; l < 7; l++) {
      this._uLineageScaleBuf[l * 3]     = LINEAGE_SCALES[l][0];
      this._uLineageScaleBuf[l * 3 + 1] = LINEAGE_SCALES[l][1];
      this._uLineageScaleBuf[l * 3 + 2] = LINEAGE_SCALES[l][2];
    }
    this._uLineageOfFacBuf = new Int32Array(16);
    this._uSliceAgeBuf = new Float32Array(16);
    this._terrPixels = new Uint8Array(64 * 48 * 2);
    this._terrEma = new Float32Array(64 * 48);
    this._lensPixels = new Uint8Array(64 * 48 * 4);
    this._probeUploadedCap = 0;
    this._lastSwarmTick = -1;
    this._lastSwarmActiveCount = 0;
    this._lastSwarmCasualties = 0;
    this._probeFullUploadNeeded = true;
    this._boundProbeStride = 1;

    this.lastDrawCalls = 0;
    this._lastEngine = null;
    this._focusBoost = 0;
    this._limbPulses = [];
    this.spaceRenderer = new SpaceRenderer(this.gl, this.hudCtx);
    this._conflictCells = new Map();
    this._conflictPool = [];
    this._intentClusters = new Map();
    this._intentPool = [];
    this._tmpSurf = new Float64Array(6);
    this._tmpSurf2 = new Float64Array(6);
    this._orbPrevAngle0 = null;
    this._orbDriftTime = 0;
    this._lastDrawT = -1;

    this._proj = new Float32Array(16);
    this._view = new Float32Array(16);
    this._vp = new Float32Array(16);
    this._eye = [0, 0, 2];
    this._camBasis = { right: [1, 0, 0], back: [0, 0, 1], up: [0, 1, 0], alt: 0.03 };

    this._builtSeed = null;
    this._builtWorldSize = null;
    this._geoGridRef = null;
    this._terrainCraters = [];
    this._terrainRidges = [];
    this._fogTick = 0;
    this._fogTexW = 0;
    this._fogTexH = 0;

    this.frameMs = 1.0;
    this._accumMs = 0;
    this._frames = 0;

    // R62-HW: Run fast <= 50ms startup hardware auto-detection probe
    this.hwProfile = detectHardwareTier(this.gl);

    this._rebuildColorPalettes(null);
    this._initGL();
  }

  get drawCalls() { return this.lastDrawCalls; }
  set drawCalls(v) { this.lastDrawCalls = v; }

  get biomeIdx() { return this._biomeIdx; }
  set biomeIdx(v) { this.setBiome(v); }

  setBiome(idx) {
    const n = BIOME_PALETTES.length;
    this._biomeIdx = (((idx | 0) % n) + n) % n;
    this._biomeExplicit = true;
    this._rebuildColorPalettes(this._lastEngine);
    return this._biomeIdx;
  }

  setSunAngle(rad) {
    if (Number.isFinite(rad)) {
      this._sunAngleOverride = rad;
      this._sunAngle = rad;
      this.sunVec[0] = Math.sin(rad) * 0.92;
      this.sunVec[1] = 0.36;
      this.sunVec[2] = Math.cos(rad) * 0.92;
    } else {
      this._sunAngleOverride = null;
    }
    return this.sunVec;
  }

  setLensMode(m) {
    this.lensMode = (((m | 0) % 4) + 4) % 4;
    this._lastLensUploadT = -Infinity;
    return this.lensMode;
  }

  cycleLensMode() {
    return this.setLensMode((this.lensMode + 1) % 4);
  }

  setColorblindMode(mode) {
    this.colorblindMode = normalizeColorblindMode(mode);
    this._rebuildColorPalettes(this._lastEngine);
    return this.colorblindMode;
  }

  applyColorblindPalette(mode) {
    if (mode !== undefined) this.setColorblindMode(mode);
    else this._rebuildColorPalettes(this._lastEngine);
    return { biomePal: this._uBiomePalBuf, hivePal: this._uHivePalBuf, mode: this.colorblindMode };
  }

  setRouteStyle(route, conquest = null) {
    if (route === null || route === undefined) {
      this._routeStyleOverride = null;
    } else if (route === 'hegemony' || route === 1) {
      this._routeStyleOverride = [1, 0, 0, 1];
    } else if (route === 'metabolic' || route === 2) {
      this._routeStyleOverride = [0, 1, 0, 1];
    } else if (route === 'cognitive' || route === 3) {
      this._routeStyleOverride = [0, 0, 1, 1];
    } else {
      this._routeStyleOverride = [0, 0, 0, 0];
    }
    this._conquestOverride = Number.isFinite(conquest) ? Math.max(0, Math.min(1, conquest)) : null;
  }

  getHardwareProfile() {
    return this.hwProfile;
  }

  _rebuildColorPalettes(engine) {
    const mode = this.colorblindMode;
    const pal = BIOME_PALETTES[this._biomeIdx] || BIOME_PALETTES[5];
    const tmp = [0, 0, 0];
    for (let i = 0; i < 8; i++) {
      applyColorblindRGB(pal.colors[i], mode, tmp);
      this._uBiomePalBuf[i * 3]     = tmp[0];
      this._uBiomePalBuf[i * 3 + 1] = tmp[1];
      this._uBiomePalBuf[i * 3 + 2] = tmp[2];
    }
    for (let f = 0; f < 16; f++) {
      let base = HIVE_BASE_PALETTE[f];
      if (f > 0 && engine && engine.rivals && engine.rivals[f - 1]?.species?.rivalColor) {
        base = hexToRgb01(engine.rivals[f - 1].species.rivalColor);
      }
      applyColorblindRGB(base, mode, tmp);
      this._uHivePalBuf[f * 3]     = tmp[0];
      this._uHivePalBuf[f * 3 + 1] = tmp[1];
      this._uHivePalBuf[f * 3 + 2] = tmp[2];
    }
  }

  _syncLineageOfFaction(engine) {
    const buf = this._uLineageOfFacBuf;
    const pool = engine && engine.m25 && engine.m25.swarm64k;
    if (pool && pool.lineageOfFaction) {
      for (let f = 0; f < 16; f++) buf[f] = pool.lineageOfFaction[f] & 7;
    }
    if (engine && engine.playerSpecies && engine.playerSpecies.id) {
      const lid = SPECIES_ID_TO_LINEAGE[engine.playerSpecies.id];
      if (lid !== undefined) buf[0] = lid;
    }
    if (engine && engine.rivals) {
      for (let r = 0; r < engine.rivals.length && r < 15; r++) {
        const spId = engine.rivals[r]?.species?.id;
        if (spId && SPECIES_ID_TO_LINEAGE[spId] !== undefined) {
          buf[r + 1] = SPECIES_ID_TO_LINEAGE[spId];
        }
      }
    }
  }

  _initMeshBucket(meshDef, initCap, maxCap) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const meshVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, meshVb);
    gl.bufferData(gl.ARRAY_BUFFER, meshDef.data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);

    const data = new Float32Array(initCap * REND_INST_STRIDE);
    const instVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instVb);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    const strideBytes = REND_INST_STRIDE * 4;
    for (let k = 0; k < 5; k++) {
      gl.enableVertexAttribArray(3 + k);
      gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, strideBytes, k * 16);
      gl.vertexAttribDivisor(3 + k, 1);
    }

    return { vao, vertCount: meshDef.vertCount, instVb, data, cap: initCap, maxCap, count: 0, gpuDirty: false };
  }

  _initGL() {
    const gl = this.gl;
    this._progPlanet = createProgram(gl, PLANET_VS, PLANET_FS);
    this._progAtmo   = createProgram(gl, ATMO_VS, ATMO_FS);
    this._progSkybox = createProgram(gl, SKYBOX_VS, SKYBOX_FS);
    this._progProbe  = createProgram(gl, PROBE_VS, PROBE_FS);
    this._progShadow = createProgram(gl, REND_SHADOW_VS, REND_SHADOW_FS);
    this._progMesh   = createProgram(gl, REND_MESH_VS, REND_MESH_FS);
    this._progCone   = createProgram(gl, REND_CONE_VS, REND_CONE_FS);
    this._progLine   = createProgram(gl, LINE_VS, LINE_FS);
    this._progRibbon = createProgram(gl, RIBBON_VS, RIBBON_FS);

    // Cache ALL WebGL2 uniform locations once (ZERO gl.getUniformLocation calls in draw()!)
    this._uSkybox = {
      uCamRight:  gl.getUniformLocation(this._progSkybox, 'uCamRight'),
      uCamUp:     gl.getUniformLocation(this._progSkybox, 'uCamUp'),
      uCamFwd:    gl.getUniformLocation(this._progSkybox, 'uCamFwd'),
      uProjScale: gl.getUniformLocation(this._progSkybox, 'uProjScale'),
      uTime:      gl.getUniformLocation(this._progSkybox, 'uTime'),
      uSeedPhase: gl.getUniformLocation(this._progSkybox, 'uSeedPhase')
    };
    this._uPlanet = {
      uViewProj:      gl.getUniformLocation(this._progPlanet, 'uViewProj'),
      uSun:           gl.getUniformLocation(this._progPlanet, 'uSun'),
      uSun2:          gl.getUniformLocation(this._progPlanet, 'uSun2'),
      uCamPos:        gl.getUniformLocation(this._progPlanet, 'uCamPos'),
      uFogTex:        gl.getUniformLocation(this._progPlanet, 'uFogTex'),
      uGeoTex:        gl.getUniformLocation(this._progPlanet, 'uGeoTex'),
      uTerrTex:       gl.getUniformLocation(this._progPlanet, 'uTerrTex'),
      uLensTex:       gl.getUniformLocation(this._progPlanet, 'uLensTex'),
      uBiomePal:      gl.getUniformLocation(this._progPlanet, 'uBiomePal'),
      uHivePal:       gl.getUniformLocation(this._progPlanet, 'uHivePal'),
      uRouteStyle:    gl.getUniformLocation(this._progPlanet, 'uRouteStyle'),
      uConquest:      gl.getUniformLocation(this._progPlanet, 'uConquest'),
      uStormInfo:     gl.getUniformLocation(this._progPlanet, 'uStormInfo'),
      uLensMode:      gl.getUniformLocation(this._progPlanet, 'uLensMode'),
      uFcDim:         gl.getUniformLocation(this._progPlanet, 'uFcDim'),
      uStormGlow:     gl.getUniformLocation(this._progPlanet, 'uStormGlow'),
      uLensTerritory: gl.getUniformLocation(this._progPlanet, 'uLensTerritory'),
      uSeedPhase:     gl.getUniformLocation(this._progPlanet, 'uSeedPhase'),
      uCamAlt:        gl.getUniformLocation(this._progPlanet, 'uCamAlt'),
      uTime:          gl.getUniformLocation(this._progPlanet, 'uTime'),
      uRenderScale:   gl.getUniformLocation(this._progPlanet, 'uRenderScale'),
      uRecession:     gl.getUniformLocation(this._progPlanet, 'uRecession'),
      uQuakeInfo:     gl.getUniformLocation(this._progPlanet, 'uQuakeInfo'),
      uUmbra:         gl.getUniformLocation(this._progPlanet, 'uUmbra'),
      uSolarFx:       gl.getUniformLocation(this._progPlanet, 'uSolarFx')
    };
    this._uSunLoc = this._uPlanet.uSun;
    this._uAtmo = {
      uViewProj:      gl.getUniformLocation(this._progAtmo, 'uViewProj'),
      uCamPos:        gl.getUniformLocation(this._progAtmo, 'uCamPos'),
      uRadius:        gl.getUniformLocation(this._progAtmo, 'uRadius'),
      uStormGlow:     gl.getUniformLocation(this._progAtmo, 'uStormGlow'),
      uRecession:     gl.getUniformLocation(this._progAtmo, 'uRecession'),
      uInvalidFlash:  gl.getUniformLocation(this._progAtmo, 'uInvalidFlash'),
      uTime:          gl.getUniformLocation(this._progAtmo, 'uTime'),
      uConquest:      gl.getUniformLocation(this._progAtmo, 'uConquest'),
      uStormKind:     gl.getUniformLocation(this._progAtmo, 'uStormKind'),
      uReducedMotion: gl.getUniformLocation(this._progAtmo, 'uReducedMotion')
    };
    this._uProbe = {
      uViewProj:         gl.getUniformLocation(this._progProbe, 'uViewProj'),
      uCamDir:           gl.getUniformLocation(this._progProbe, 'uCamDir'),
      uHorizonDot:       gl.getUniformLocation(this._progProbe, 'uHorizonDot'),
      uSun:              gl.getUniformLocation(this._progProbe, 'uSun'),
      uTime:             gl.getUniformLocation(this._progProbe, 'uTime'),
      uZoom:             gl.getUniformLocation(this._progProbe, 'uZoom'),
      uProbeScale:       gl.getUniformLocation(this._progProbe, 'uProbeScale'),
      uSubTickDt:        gl.getUniformLocation(this._progProbe, 'uSubTickDt'),
      uBlockSize:        gl.getUniformLocation(this._progProbe, 'uBlockSize'),
      uRenderStride:     gl.getUniformLocation(this._progProbe, 'uRenderStride'),
      uSliceAge:         gl.getUniformLocation(this._progProbe, 'uSliceAge'),
      uLineageScale:     gl.getUniformLocation(this._progProbe, 'uLineageScale'),
      uSilPts:           gl.getUniformLocation(this._progProbe, 'uSilPts'),
      uSilM:             gl.getUniformLocation(this._progProbe, 'uSilM'),
      uCamRight:         gl.getUniformLocation(this._progProbe, 'uCamRight'),
      uCamUp:            gl.getUniformLocation(this._progProbe, 'uCamUp'),
      uCamBack:          gl.getUniformLocation(this._progProbe, 'uCamBack'),
      uKiteLight:        gl.getUniformLocation(this._progProbe, 'uKiteLight'),
      uLineageOfFaction: gl.getUniformLocation(this._progProbe, 'uLineageOfFaction'),
      uHivePal:          gl.getUniformLocation(this._progProbe, 'uHivePal'),
      uFogTex:           gl.getUniformLocation(this._progProbe, 'uFogTex'),
      uGeoTex:           gl.getUniformLocation(this._progProbe, 'uGeoTex'),
      uProbeLook:        gl.getUniformLocation(this._progProbe, 'uProbeLook'),
      uProbeCross:       gl.getUniformLocation(this._progProbe, 'uProbeCross'),
      uRenderScale:      gl.getUniformLocation(this._progProbe, 'uRenderScale'),
      uThermalMask:      gl.getUniformLocation(this._progProbe, 'uThermalMask')
    };
    this._uShadow = {
      uViewProj: gl.getUniformLocation(this._progShadow, 'uViewProj')
    };
    this._uMesh = {
      uViewProj:  gl.getUniformLocation(this._progMesh, 'uViewProj'),
      uSunDir:    gl.getUniformLocation(this._progMesh, 'uSunDir'),
      uCamPos:    gl.getUniformLocation(this._progMesh, 'uCamPos'),
      uTime:      gl.getUniformLocation(this._progMesh, 'uTime'),
      uStormGlow: gl.getUniformLocation(this._progMesh, 'uStormGlow'),
      uKite:      gl.getUniformLocation(this._progMesh, 'uKite')
    };
    this._uCone = {
      uViewProj: gl.getUniformLocation(this._progCone, 'uViewProj'),
      uCamPos:   gl.getUniformLocation(this._progCone, 'uCamPos'),
      uTime:     gl.getUniformLocation(this._progCone, 'uTime')
    };
    this._uLine = {
      uViewProj: gl.getUniformLocation(this._progLine, 'uViewProj')
    };
    this._uRibbon = {
      uViewProj: gl.getUniformLocation(this._progRibbon, 'uViewProj'),
      uTime:     gl.getUniformLocation(this._progRibbon, 'uTime')
    };

    // Set static texture-unit sampler uniforms ONCE
    gl.useProgram(this._progPlanet);
    gl.uniform1i(this._uPlanet.uFogTex, 0);
    gl.uniform1i(this._uPlanet.uGeoTex, 1);
    gl.uniform1i(this._uPlanet.uTerrTex, 2);
    gl.uniform1i(this._uPlanet.uLensTex, 3);
    gl.useProgram(this._progProbe);
    gl.uniform1i(this._uProbe.uFogTex, 0);
    gl.uniform1i(this._uProbe.uGeoTex, 1);
    gl.uniform3fv(this._uProbe.uLineageScale, this._uLineageScaleBuf);
    const silTable = buildProbeSilhouetteTable();
    gl.uniform2fv(this._uProbe.uSilPts, silTable.pts);
    gl.uniform2fv(this._uProbe.uSilM, silTable.centre);
    gl.useProgram(null);

    // 1. Atmosphere shell
    const atmoSph = createIcosphere(4);
    this._atmoCount = atmoSph.indices.length;
    this._atmoVao = gl.createVertexArray();
    gl.bindVertexArray(this._atmoVao);
    const atmoVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, atmoVb);
    gl.bufferData(gl.ARRAY_BUFFER, atmoSph.positions, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const atmoIb = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, atmoIb);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, atmoSph.indices, gl.STATIC_DRAW);

    // 2. R67 Procedural Cosmic-Dust Skybox VAO (full-screen triangle, 0 vertex buffers needed)
    this._skyboxVao = gl.createVertexArray();

    // 2b. A5.3a Single-Draw Instanced 3D Morphing Diamond Probe VAO (2-LOD indexed mesh + 20 B/probe zero-pack VBOs)
    const dMesh = _rendBuildSilhouetteMesh();
    this._probeLod0Count = dMesh.lod0Count;
    this._probeLod0Offset = dMesh.lod0Offset;
    this._probeLod1Count = dMesh.lod1Count;
    this._probeLod1Offset = dMesh.lod1Offset;
    this._probeVao = gl.createVertexArray();
    gl.bindVertexArray(this._probeVao);
    const probeMeshVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, probeMeshVb);
    gl.bufferData(gl.ARRAY_BUFFER, dMesh.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
    const probeMeshIb = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, probeMeshIb);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, dMesh.indices, gl.STATIC_DRAW);

    const initProbeCap = Math.min(524288, Math.max(16384, (this.hwProfile && this.hwProfile.maxProbes) || 65535));
    this._probeUploadedCap = initProbeCap;
    this._probeFloatVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._probeFloatVb);
    gl.bufferData(gl.ARRAY_BUFFER, initProbeCap * 16, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 16, 0);
    gl.vertexAttribDivisor(3, 1);

    this._probePackedVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._probePackedVb);
    gl.bufferData(gl.ARRAY_BUFFER, initProbeCap * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_INT, 4, 0);
    gl.vertexAttribDivisor(4, 1);

    // 3. Pass 4: Grounded Contact AO Shadows & Strip-Mining Scar Craters Instanced Quad VAO
    this._shadowCap = 16384;
    this._shadowMaxCap = 131072;
    this._shadowData = new Float32Array(this._shadowCap * REND_SHAD_STRIDE);
    this._shadowCount = 0;
    this._shadowGpuDirty = false;
    this._shadowVao = gl.createVertexArray();
    gl.bindVertexArray(this._shadowVao);
    const shadQuad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
    const shadQuadVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, shadQuadVb);
    gl.bufferData(gl.ARRAY_BUFFER, shadQuad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this._shadowInstVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._shadowInstVb);
    gl.bufferData(gl.ARRAY_BUFFER, this._shadowData.byteLength, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 3; k++) {
      gl.enableVertexAttribArray(1 + k);
      gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, REND_SHAD_STRIDE * 4, k * 16);
      gl.vertexAttribDivisor(1 + k, 1);
    }

    // 4. Passes 5..17: 13 Distinct Z-Buffered Sculpted 3D Mesh VAOs w/ Dedicated Auto-Grow Instance VBOs (up to 131,072 probes, 0 new draws)
    this._meshBuckets = new Array(REND_MESH_COUNT);
    this._meshBuckets[REND_MESH_COLLECTOR] = this._initMeshBucket(_rendBuildCollectorMesh(), 4096, 131072);
    this._meshBuckets[REND_MESH_EXPLORER]  = this._initMeshBucket(_rendBuildExplorerMesh(),  2048, 131072);
    this._meshBuckets[REND_MESH_LOGISTIC]  = this._initMeshBucket(_rendBuildLogisticMesh(),  2048, 131072);
    this._meshBuckets[REND_MESH_SOLDIER]   = this._initMeshBucket(_rendBuildSoldierMesh(),   4096, 131072);
    this._meshBuckets[REND_MESH_DIRECTOR]  = this._initMeshBucket(_rendBuildDirectorMesh(),   512,  32768);
    this._meshBuckets[REND_MESH_CORE]      = this._initMeshBucket(_rendBuildCoreMesh(),        64,   256);
    this._meshBuckets[REND_MESH_RING]      = this._initMeshBucket(_rendBuildRingMesh(),      2048,  65536);
    this._meshBuckets[REND_MESH_RELAY]     = this._initMeshBucket(_rendBuildRelayMesh(),      256,  1024);
    this._meshBuckets[REND_MESH_CACHE]     = this._initMeshBucket(_rendBuildCacheMesh(),      512,  2048);
    this._meshBuckets[REND_MESH_CRYSTAL]   = this._initMeshBucket(_rendBuildCrystalMesh(),   2048,  4096);
    this._meshBuckets[REND_MESH_VENT]      = this._initMeshBucket(_rendBuildVentMesh(),       512,  1024);
    this._meshBuckets[REND_MESH_WRECK]     = this._initMeshBucket(_rendBuildWreckMesh(),      256,   512);
    this._meshBuckets[REND_MESH_BLACKBOX]  = this._initMeshBucket(_rendBuildBlackBoxMesh(),   256,   512);

    // 5. Pass 18: Volumetric Translucent Spotlight / Spire Cone VAO
    const coneMesh = _rendBuildConeMesh(16);
    this._coneVertCount = coneMesh.vertCount;
    this._coneCap = 256;
    this._coneMaxCap = 512;
    this._coneData = new Float32Array(this._coneCap * REND_CONE_STRIDE);
    this._coneCount = 0;
    this._coneGpuDirty = false;
    this._coneVao = gl.createVertexArray();
    gl.bindVertexArray(this._coneVao);
    const coneVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, coneVb);
    gl.bufferData(gl.ARRAY_BUFFER, coneMesh.data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    this._coneInstVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._coneInstVb);
    gl.bufferData(gl.ARRAY_BUFFER, this._coneData.byteLength, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 4; k++) {
      gl.enableVertexAttribArray(2 + k);
      gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, REND_CONE_STRIDE * 4, k * 16);
      gl.vertexAttribDivisor(2 + k, 1);
    }

    // 6. Pass 19: Dynamic 3D Lines Buffer (32,768 verts = 16,384 segments)
    this._maxLineVerts = 32768;
    this._lineData = new Float32Array(this._maxLineVerts * 7);
    this._lineVao = gl.createVertexArray();
    gl.bindVertexArray(this._lineVao);
    this._lineVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._lineVb);
    gl.bufferData(gl.ARRAY_BUFFER, this._lineData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);

    // 6b. Pass 20 (R24): Dynamic Tapered Ribbon Buffer (1,024 edges * 6 verts = 6,144 verts * 9 floats)
    this._maxRibbonVerts = 6144;
    this._ribbonData = new Float32Array(this._maxRibbonVerts * 9);
    this._ribbonVao = gl.createVertexArray();
    gl.bindVertexArray(this._ribbonVao);
    this._ribbonVb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._ribbonVb);
    gl.bufferData(gl.ARRAY_BUFFER, this._ribbonData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 20);

    // 7. A5.3b Unified Fog/Metamorphosis/Quarry Texture (256 x 192 RGBA8: R=explored, G=live, B=conv, A=shelter|quarry)
    this._fogTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this._fogTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this._fogPixels = new Uint8Array(256 * 192 * 4);
    this._fogTexW = 0;
    this._fogTexH = 0;

    // 7b. Unified Sim Height Grid Texture (256 x 192 R8, uploaded once per seed/worldSize — M8)
    this._geoTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this._geoTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this._geoPixels = new Uint8Array(256 * 192);
    this._geoPixels.fill(100);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 192, 0, gl.RED, gl.UNSIGNED_BYTE, this._geoPixels);

    // 7c. R61 Territory Grid Texture (64 x 48 RG8, NEAREST for 4-texelFetch fwidth borders)
    this._terrTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this._terrTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    for (let c = 0; c < 64 * 48; c++) { this._terrPixels[c << 1] = 255; this._terrPixels[(c << 1) + 1] = 0; }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 64, 48, 0, gl.RG, gl.UNSIGNED_BYTE, this._terrPixels);

    // 7d. R81 Shader Diagnostic Lens Texture (64 x 48 RGBA8, uploaded only when uLensMode > 0)
    this._lensTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this._lensTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 64, 48, 0, gl.RGBA, gl.UNSIGNED_BYTE, this._lensPixels);

    gl.activeTexture(gl.TEXTURE0);

    // 8. Planet Displaced Icosphere VAO
    this._planetVao = gl.createVertexArray();
    this._planetPosVb = gl.createBuffer();
    this._planetNormVb = gl.createBuffer();
    this._planetColVb = gl.createBuffer();
    this._planetIb = gl.createBuffer();
    this._planetIndexCount = 0;

    gl.bindVertexArray(null);
  }

  _pushMeshInst(bucketIdx, px, py, pz, scale, ux, uy, uz, yaw, pitch, roll, hScale, tierNorm, hr, hg, hb, state, ar, ag, ab, phase) {
    const b = this._meshBuckets[bucketIdx];
    if (b.count >= b.cap) {
      if (b.cap >= b.maxCap) return;
      const newCap = Math.min(b.maxCap, b.cap * 2);
      const next = new Float32Array(newCap * REND_INST_STRIDE);
      next.set(b.data);
      b.data = next;
      b.cap = newCap;
      b.gpuDirty = true;
    }
    const o = b.count * REND_INST_STRIDE;
    const d = b.data;
    d[o]      = px;    d[o + 1]  = py;    d[o + 2]  = pz;    d[o + 3]  = scale;
    d[o + 4]  = ux;    d[o + 5]  = uy;    d[o + 6]  = uz;    d[o + 7]  = yaw;
    d[o + 8]  = pitch; d[o + 9]  = roll;  d[o + 10] = hScale; d[o + 11] = tierNorm;
    d[o + 12] = hr;    d[o + 13] = hg;    d[o + 14] = hb;    d[o + 15] = state;
    d[o + 16] = ar;    d[o + 17] = ag;    d[o + 18] = ab;    d[o + 19] = phase;
    b.count++;
  }

  _pushShadowOrScar(px, py, pz, rad, ux, uy, uz, typeAlpha, tr, tg, tb, seedAngle) {
    if (this._shadowCount >= this._shadowCap) {
      if (this._shadowCap >= this._shadowMaxCap) return;
      const newCap = Math.min(this._shadowMaxCap, this._shadowCap * 2);
      const next = new Float32Array(newCap * REND_SHAD_STRIDE);
      next.set(this._shadowData);
      this._shadowData = next;
      this._shadowCap = newCap;
      this._shadowGpuDirty = true;
    }
    const o = this._shadowCount * REND_SHAD_STRIDE;
    const d = this._shadowData;
    d[o]     = px; d[o + 1] = py; d[o + 2]  = pz; d[o + 3]  = rad;
    d[o + 4] = ux; d[o + 5] = uy; d[o + 6]  = uz; d[o + 7]  = typeAlpha;
    d[o + 8] = tr; d[o + 9] = tg; d[o + 10] = tb; d[o + 11] = seedAngle;
    this._shadowCount++;
  }

  _pushCone(px, py, pz, baseR, ux, uy, uz, height, r, g, b, alpha, topRatio, pulseSpeed, phase) {
    if (this._coneCount >= this._coneCap) {
      if (this._coneCap >= this._coneMaxCap) return;
      const newCap = Math.min(this._coneMaxCap, this._coneCap * 2);
      const next = new Float32Array(newCap * REND_CONE_STRIDE);
      next.set(this._coneData);
      this._coneData = next;
      this._coneCap = newCap;
      this._coneGpuDirty = true;
    }
    const o = this._coneCount * REND_CONE_STRIDE;
    const d = this._coneData;
    d[o]     = px;       d[o + 1]  = py;         d[o + 2]  = pz;    d[o + 3]  = baseR;
    d[o + 4] = ux;       d[o + 5]  = uy;         d[o + 6]  = uz;    d[o + 7]  = height;
    d[o + 8] = r;        d[o + 9]  = g;          d[o + 10] = b;     d[o + 11] = alpha;
    d[o + 12] = topRatio; d[o + 13] = pulseSpeed; d[o + 14] = phase; d[o + 15] = 0.0;
    this._coneCount++;
  }

  _sampleElevation(ux, uy, uz) {
    const grid = this._geoGridRef;
    if (!grid) return 0;
    const lon = Math.atan2(ux, uz);
    const lat = Math.asin(Math.max(-1, Math.min(1, uy)));
    const wx = lon / Math.PI;
    const wy = lat / LAT_SCALE;
    const fx = (wx + 1.0) * 128.0 - 0.5;
    const fy = Math.max(0, Math.min(191, ((wy + 0.85) / 1.70) * 192.0 - 0.5));
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const gx0 = ((ix % 256) + 256) % 256;
    const gx1 = (gx0 + 1) & 255;
    const gy0 = Math.max(0, Math.min(191, iy));
    const gy1 = Math.max(0, Math.min(191, gy0 + 1));
    const r0 = gy0 << 8;
    const r1 = gy1 << 8;
    const h00 = grid[r0 + gx0], h10 = grid[r0 + gx1];
    const h01 = grid[r1 + gx0], h11 = grid[r1 + gx1];
    const h = (h00 + (h10 - h00) * tx) * (1 - ty) + (h01 + (h11 - h01) * tx) * ty;
    // Clamp ocean surface flat at -0.05 so water reads as a crisp basin while hills/mountains rise smoothly (M8)
    return (h < -0.05 ? -0.05 : h) * 0.024;
  }

  _buildPlanetMesh(engine) {
    const gl = this.gl;
    this._builtSeed = engine.seed;
    this._builtWorldSize = engine.config?.worldSize ?? 1.0;
    this._geoGridRef = engine._geoGrid || null;
    const rng = createRng((engine.seed ^ 0x51a7c3) >>> 0);
    this._seedPhase = rng() * 100.0;

    // Upload authoritative 256x192 sim height grid into uGeoTex (R8, texture unit 1 — M8)
    if (this._geoGridRef && this._geoTex && this._geoPixels) {
      const grid = this._geoGridRef;
      const px = this._geoPixels;
      const len = Math.min(px.length, grid.length);
      for (let i = 0; i < len; i++) {
        const norm = (grid[i] + 0.50) / 1.50;
        px[i] = norm <= 0 ? 0 : (norm >= 1 ? 255 : (norm * 255 + 0.5) | 0);
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this._geoTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 192, gl.RED, gl.UNSIGNED_BYTE, px);
      gl.activeTexture(gl.TEXTURE0);
    }

    // Level-6 icosphere (81,920 tris, ~0.017 rad edge) displaced strictly from unified sim height grid (M8)
    const sph = createIcosphere(6);
    const vCount = sph.positions.length / 3;
    const pos = new Float32Array(sph.positions.length);
    const col = new Float32Array(sph.positions.length);
    const norm = new Float32Array(sph.positions.length);

    for (let i = 0; i < vCount; i++) {
      const ux = sph.positions[i * 3];
      const uy = sph.positions[i * 3 + 1];
      const uz = sph.positions[i * 3 + 2];
      const h = this._sampleElevation(ux, uy, uz);
      const R = 1.0 + h;
      pos[i * 3] = ux * R;
      pos[i * 3 + 1] = uy * R;
      pos[i * 3 + 2] = uz * R;

      const t = Math.max(0, Math.min(1, (h + 0.004) / 0.022));
      col[i * 3]     = 0.042 + t * 0.095;
      col[i * 3 + 1] = 0.072 + t * 0.130;
      col[i * 3 + 2] = 0.125 + t * 0.175;
    }

    const indices = sph.indices;
    for (let i = 0; i < indices.length; i += 3) {
      const ia = indices[i] * 3, ib = indices[i + 1] * 3, ic = indices[i + 2] * 3;
      const ax = pos[ia], ay = pos[ia + 1], az = pos[ia + 2];
      const ux = pos[ib] - ax, uy = pos[ib + 1] - ay, uz = pos[ib + 2] - az;
      const vx = pos[ic] - ax, vy = pos[ic + 1] - ay, vz = pos[ic + 2] - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      norm[ia] += nx; norm[ia + 1] += ny; norm[ia + 2] += nz;
      norm[ib] += nx; norm[ib + 1] += ny; norm[ib + 2] += nz;
      norm[ic] += nx; norm[ic + 1] += ny; norm[ic + 2] += nz;
    }
    for (let i = 0; i < vCount; i++) {
      const l = Math.hypot(norm[i * 3], norm[i * 3 + 1], norm[i * 3 + 2]) || 1;
      norm[i * 3] /= l; norm[i * 3 + 1] /= l; norm[i * 3 + 2] /= l;
    }

    gl.bindVertexArray(this._planetVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._planetPosVb);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this._planetNormVb);
    gl.bufferData(gl.ARRAY_BUFFER, norm, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this._planetColVb);
    gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this._planetIb);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this._planetIndexCount = indices.length;
    gl.bindVertexArray(null);
  }

  _uploadFogTexture(engine) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const gl = this.gl;
    const fW = engine.fogW || 256;
    const fH = engine.fogH || 192;
    const n = fW * fH;
    const needAlloc = (this._fogTexW !== fW || this._fogTexH !== fH);
    if (this._fogPixels.length !== n * 4) {
      this._fogPixels = new Uint8Array(n * 4);
    }
    const px = buildFogTexRGBA8(engine, this._fogPixels);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this._fogTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (needAlloc) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fW, fH, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
      this._fogTexW = fW;
      this._fogTexH = fH;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, fW, fH, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
    if (t0) this._lastFogUploadMs = performance.now() - t0;
  }

  _uploadTerrTexture(engine) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const gl = this.gl;
    const px = buildTerrTexRG8(engine, this._terrPixels, this._terrEma);
    if (engine.m25 && engine.m25.terrTex && engine.m25.terrTex.length === px.length) {
      engine.m25.terrTex.set(px);
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this._terrTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 48, gl.RG, gl.UNSIGNED_BYTE, px);
    gl.activeTexture(gl.TEXTURE0);
    if (t0) this._lastTerrUploadMs = performance.now() - t0;
  }

  _uploadLensTexture(engine) {
    if (this.lensMode <= 0) return;
    const gl = this.gl;
    const px = buildLensTexRGBA8(engine, this.lensMode, this._lensPixels);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this._lensTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 48, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.activeTexture(gl.TEXTURE0);
  }

  // A5.3a: Single-Draw WebGL2 Instanced 3D Morphing Diamond Probes (or <= 4,096 Cluster Icons at zoom >= 0.45)
  _drawSwarmProbes(engine, t, sunX, sunY, sunZ, probeScale) {
    const gl = this.gl;
    const pool = engine.m25 && engine.m25.swarm64k;
    if (!pool || !Number.isFinite(pool.activeCount) || pool.activeCount <= 0) return 0;

    const poolMax = Number.isFinite(pool.maxProbes) && pool.maxProbes > 0 ? Math.min(524288, Math.trunc(pool.maxProbes)) : 524288;
    const bufCap = Math.min(
      524288,
      pool.vboPacked ? pool.vboPacked.length : 0,
      pool.vboFloat ? (pool.vboFloat.length >> 2) : 0,
      poolMax
    );
    const active = Math.min(bufCap, Math.max(0, Math.trunc(pool.activeCount)));
    if (active <= 0) return 0;

    this._syncLineageOfFaction(engine);

    const desiredCap = Math.min(bufCap, Math.max(active, Number.isFinite(pool.maxProbes) && pool.maxProbes > 0 ? poolMax : 65535));
    if (desiredCap > this._probeUploadedCap) {
      this._probeUploadedCap = desiredCap;
      gl.bindVertexArray(this._probeVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._probeFloatVb);
      gl.bufferData(gl.ARRAY_BUFFER, desiredCap * 16, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._probePackedVb);
      gl.bufferData(gl.ARRAY_BUFFER, desiredCap * 4, gl.DYNAMIC_DRAW);
      this._probeFullUploadNeeded = true;
    }

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);

    gl.useProgram(this._progProbe);
    gl.bindVertexArray(this._probeVao);

    // Camera unit direction & horizon backface cull threshold
    const ex = this._eye[0], ey = this._eye[1], ez = this._eye[2];
    const eyeR = Math.hypot(ex, ey, ez) || 1.5;
    const horizonDot = (1.0 / eyeR) - 0.16;

    gl.uniformMatrix4fv(this._uProbe.uViewProj, false, this._vp);
    gl.uniform3f(this._uProbe.uCamDir, ex / eyeR, ey / eyeR, ez / eyeR);
    gl.uniform1f(this._uProbe.uHorizonDot, horizonDot);
    gl.uniform3f(this._uProbe.uSun, sunX, sunY, sunZ);
    gl.uniform1f(this._uProbe.uTime, t);
    gl.uniform1f(this._uProbe.uZoom, this.zoom);
    const szKnee = GAME.m25Config?.swarmSizeKnee ?? 16384;
    const szFloor = GAME.m25Config?.swarmSizeFloor ?? 0.55;
    const szExp = GAME.m25Config?.swarmSizeExp ?? 0.16;
    const densityScale = active > szKnee ? Math.max(szFloor, Math.pow(szKnee / active, szExp)) : 1.0;
    gl.uniform1f(this._uProbe.uProbeScale, probeScale * densityScale);
    // Probe rebuild: camera basis for the standing silhouettes, and the preview's upper-left facet light in world space
    const vM = this._view;
    const rx = vM[0], ry = vM[4], rz = vM[8], ux = vM[1], uy = vM[5], uz = vM[9], bx = vM[2], by = vM[6], bz = vM[10];
    gl.uniform3f(this._uProbe.uCamRight, rx, ry, rz);
    gl.uniform3f(this._uProbe.uCamUp, ux, uy, uz);
    gl.uniform3f(this._uProbe.uCamBack, bx, by, bz);
    const lx = -0.3 * rx + 0.95 * ux + 0.55 * bx, ly = -0.3 * ry + 0.95 * uy + 0.55 * by, lz = -0.3 * rz + 0.95 * uz + 0.55 * bz;
    const ll = Math.hypot(lx, ly, lz) || 1;
    gl.uniform3f(this._uProbe.uKiteLight, lx / ll, ly / ll, lz / ll);
    // Probe look "Blend": style E outlines at Orbit zoom, style A below it; cross lines only at Surface zoom
    const lodTier = zoomLodTier(this.zoom);
    gl.uniform1f(this._uProbe.uProbeLook, lodTier === LOD_ORBIT ? 1 : 0);
    gl.uniform1f(this._uProbe.uProbeCross, lodTier === LOD_SURFACE ? 1 : 0);
    gl.uniform1f(this._uProbe.uRenderScale, this.renderScale || 1);
    gl.uniform1iv(this._uProbe.uLineageOfFaction, this._uLineageOfFacBuf);
    gl.uniform3fv(this._uProbe.uHivePal, this._uHivePalBuf);
    let thermalMask = 0;
    if (engine.m4 && engine.m4.enabled && (engine.windowNum || 1) >= 4 && Array.isArray(engine.m4.factionScales)) {
      for (let f = 0; f < engine.m4.factionScales.length && f < 16; f++) {
        if (engine.m4.factionScales[f] === 'condensed') thermalMask |= (1 << f);
      }
    }
    gl.uniform1i(this._uProbe.uThermalMask, thermalMask);

    // Probe rebuild (2026-12-12): every probe draws on its own at every zoom; the per-cell cluster icons (R61) are gone.

    // Dirty-Slice Zero-Pack Upload (<= 640 KB/tick on normal K-block steps!)
    const poolTick = pool.tick || 0;
    const poolCas = pool.totalCasualties || 0;
    const needFull = this._probeFullUploadNeeded
      || (poolTick !== this._lastSwarmTick + 1 && poolTick !== this._lastSwarmTick)
      || (active > this._lastSwarmActiveCount)
      || (active < this._lastSwarmActiveCount)
      || (poolCas !== this._lastSwarmCasualties);

    if (needFull) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this._probeFloatVb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pool.vboFloat.subarray(0, active * 4));
      gl.bindBuffer(gl.ARRAY_BUFFER, this._probePackedVb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pool.vboPacked.subarray(0, active));
      this._probeFullUploadNeeded = false;
      this._lastDirtySliceBytes = active * 20;
    } else if (poolTick !== this._lastSwarmTick && pool.dirtySliceCount > 0) {
      const start = Math.max(0, Math.min(active, pool.dirtySliceStart | 0));
      const count = Math.min(32768, Math.min(active - start, pool.dirtySliceCount | 0));
      if (count > 0) {
        const end = start + count;
        gl.bindBuffer(gl.ARRAY_BUFFER, this._probeFloatVb);
        gl.bufferSubData(gl.ARRAY_BUFFER, start * 16, pool.vboFloat.subarray(start * 4, end * 4));
        gl.bindBuffer(gl.ARRAY_BUFFER, this._probePackedVb);
        gl.bufferSubData(gl.ARRAY_BUFFER, start * 4, pool.vboPacked.subarray(start, end));
        this._lastDirtySliceBytes = count * 20;
      } else {
        this._lastDirtySliceBytes = 0;
      }
    } else {
      this._lastDirtySliceBytes = 0;
    }
    this._lastSwarmTick = poolTick;
    this._lastSwarmActiveCount = active;
    this._lastSwarmCasualties = poolCas;

    // E59 Render-Only Stride Decimation (strictly GPU draw stride, NEVER mutates sim state!)
    const stride = Math.max(1, this.e59Stride | 0);
    if (pool.renderStride !== undefined) pool.renderStride = stride;
    if (this._boundProbeStride !== stride) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this._probeFloatVb);
      gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 16 * stride, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._probePackedVb);
      gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_INT, 4 * stride, 0);
      this._boundProbeStride = stride;
    }

    if (pool.sliceAge) {
      for (let s = 0; s < 16; s++) this._uSliceAgeBuf[s] = pool.sliceAge[s] || 0;
    } else {
      this._uSliceAgeBuf.fill(0);
    }
    gl.uniform1fv(this._uProbe.uSliceAge, this._uSliceAgeBuf);
    gl.uniform1i(this._uProbe.uBlockSize, Math.max(1, pool.blockSize || active));
    gl.uniform1i(this._uProbe.uRenderStride, stride);
    gl.uniform1f(this._uProbe.uSubTickDt, (this.simInterp && this.simInterp.engine === engine) ? this.simInterp.subTick : 0.0);

    const drawCount = Math.ceil(active / stride);
    const useLod1 = this.zoom >= 0.28 || stride > 1;
    const idxCount = useLod1 ? this._probeLod1Count : this._probeLod0Count;
    const idxOffset = useLod1 ? this._probeLod1Offset : this._probeLod0Offset;
    gl.drawElementsInstanced(gl.TRIANGLES, idxCount, gl.UNSIGNED_SHORT, idxOffset, drawCount);
    return 1;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawDpr = window.devicePixelRatio || 1;
    const devDpr = Math.min(rawDpr, 1.0);
    this.w = rect.width;
    this.h = rect.height;
    const st = this._scaleState;
    if (st.kw !== this.w || st.kh !== this.h || st.kd !== devDpr) {
      // New size: a fixed override wins; else start at the scale that fits GAME.render.maxPixels
      st.kw = this.w; st.kh = this.h; st.kd = devDpr; st.key = true;
      st.fixed = readScaleOverride(typeof localStorage !== 'undefined' ? localStorage : null);
      st.cap = st.fixed ?? renderStartScale(this.w, this.h, devDpr, GAME.render);
      st.scale = st.fixed ?? (this._scaleInit ? Math.min(st.cap, st.scale) : st.cap);
      this._scaleInit = true;
      st.ema = 0; st.slowT = 0; st.fastT = 0; st.bad = Infinity; st.badT = 0;
    }
    this.renderScale = st.scale;
    this.dpr = devDpr * st.scale;
    this.hudDpr = Math.min(rawDpr, 2);
    const tw = Math.max(1, Math.round(this.w * this.dpr));
    const th = Math.max(1, Math.round(this.h * this.dpr));
    if (this.canvas.width !== tw || this.canvas.height !== th) {
      this.canvas.width = tw;
      this.canvas.height = th;
    }
    const hw = Math.round(this.w * this.hudDpr);
    const hh = Math.round(this.h * this.hudDpr);
    if (this.hudCanvas && (this.hudCanvas.width !== hw || this.hudCanvas.height !== hh)) {
      this.hudCanvas.width = hw;
      this.hudCanvas.height = hh;
    }
  }

  // Lag fix 2026-12-12: main.js calls this once per screen frame with the frame interval (ms).
  // The new scale takes effect at the next resize() (start of the next draw).
  adaptRenderScale(frameMs) {
    const st = this._scaleState;
    if (st.fixed !== null || !st.key) return false;
    return adaptRenderScaleState(st, frameMs, GAME.render);
  }

  _worldToLonLat(wx, wy) {
    return { lon: wx * Math.PI, lat: wy * LAT_SCALE };
  }

  _lonLatToWorld(lon, lat) {
    const nLon = _rendWrapAngle(lon);
    const cLat = Number.isFinite(lat) ? Math.max(-Math.PI * 0.5, Math.min(Math.PI * 0.5, lat)) : 0;
    return {
      x: Math.max(-0.99, Math.min(0.99, nLon / Math.PI)),
      y: Math.max(-0.85, Math.min(0.85, cLat / LAT_SCALE)),
      lon: nLon,
      lat: cLat
    };
  }

  _updateCameraMatrices() {
    const zClamped = Number.isFinite(this.zoom) ? Math.max(0, Math.min(1, this.zoom)) : 0.10;
    const alt = 0.022 * Math.pow(135.0, zClamped);
    const orbitEase = Math.max(0, 1 - Math.max(0, (zClamped - 0.64) / 0.28));
    const rawTilt = Number.isFinite(this.camTilt) ? Math.max(0.0, Math.min(1.30, this.camTilt)) : 0.82;
    const effPitch = rawTilt * orbitEase + 0.04 * (1 - orbitEase);

    const cLat = Math.cos(this.camLat), sLat = Math.sin(this.camLat);
    const cLon = Math.cos(this.camLon), sLon = Math.sin(this.camLon);
    const ux = cLat * sLon, uy = sLat, uz = cLat * cLon;
    const hSurf = this._builtSeed !== null ? this._sampleElevation(ux, uy, uz) : 0;
    const rC = 1.0 + hSurf;
    const tx = ux * rC, ty = uy * rC, tz = uz * rC;

    // Orthonormal tangent frame (e0, s0, u) — valid and unit-length even at camLat = ±PI/2!
    const e0x = cLon, e0y = 0, e0z = -sLon;
    const s0x = -sLat * sLon, s0y = cLat, s0z = -sLat * cLon;
    const cy = Math.cos(this.camYaw), sy = Math.sin(this.camYaw);
    const rightX = e0x * cy + s0x * sy;
    const rightY = e0y * cy + s0y * sy;
    const rightZ = e0z * cy + s0z * sy;
    const backX = -e0x * sy + s0x * cy;
    const backY = -e0y * sy + s0y * cy;
    const backZ = -e0z * sy + s0z * cy;

    const cP = Math.cos(effPitch), sP = Math.sin(effPitch);
    const ex = tx + ux * (alt * cP) + backX * (alt * sP);
    const ey = ty + uy * (alt * cP) + backY * (alt * sP);
    const ez = tz + uz * (alt * cP) + backZ * (alt * sP);

    // Exact singularity-free camera-up axis: strictly orthogonal to (eye - target) for ALL effPitch ∈ [0, 1.30] and ±90° poles
    const upX = ux * sP - backX * cP;
    const upY = uy * sP - backY * cP;
    const upZ = uz * sP - backZ * cP;

    this._eye[0] = ex; this._eye[1] = ey; this._eye[2] = ez;
    const cb = this._camBasis;
    cb.right[0] = rightX; cb.right[1] = rightY; cb.right[2] = rightZ;
    cb.back[0]  = backX;  cb.back[1]  = backY;  cb.back[2]  = backZ;
    cb.up[0]    = ux;     cb.up[1]    = uy;     cb.up[2]    = uz;
    cb.alt = alt;

    // M8: Dynamic near/far depth bounds eliminate orbit z-buffer shimmer while preserving 180m surface precision
    const aspect = Math.max(0.1, this.w / Math.max(1, this.h));
    const near = Math.max(0.0025, alt * 0.05);
    const far = alt + 3.0;
    mat4Perspective(this._proj, 46 * Math.PI / 180, aspect, near, far);
    mat4LookAt(this._view, ex, ey, ez, tx, ty, tz, upX, upY, upZ);
    mat4Mul(this._vp, this._proj, this._view);
  }

  _surfacePosInto(wx, wy, extraAlt, out) {
    const lon = wx * Math.PI;
    const lat = wy * LAT_SCALE;
    const cLat = Math.cos(lat);
    const ux = cLat * Math.sin(lon);
    const uy = Math.sin(lat);
    const uz = cLat * Math.cos(lon);
    const h = this._builtSeed !== null ? this._sampleElevation(ux, uy, uz) : 0;
    const r = 1.0 + h + extraAlt;
    out[0] = ux * r; out[1] = uy * r; out[2] = uz * r;
    out[3] = ux;     out[4] = uy;     out[5] = uz;
    return out;
  }

  _surfacePos(wx, wy, extraAlt = 0) {
    const [ux, uy, uz] = worldToUnitSphere(wx, wy);
    const h = this._builtSeed !== null ? this._sampleElevation(ux, uy, uz) : 0;
    const r = 1.0 + h + extraAlt;
    return [ux * r, uy * r, uz * r, ux, uy, uz];
  }

  _project3D(px, py, pz) {
    const m = this._vp;
    const cx = m[0] * px + m[4] * py + m[8]  * pz + m[12];
    const cy = m[1] * px + m[5] * py + m[9]  * pz + m[13];
    const cw = m[3] * px + m[7] * py + m[11] * pz + m[15];
    if (cw <= 0.002) return { x: -9999, y: -9999, visible: false, cw: 0 };
    const sx = (cx / cw * 0.5 + 0.5) * this.w;
    const sy = (0.5 - cy / cw * 0.5) * this.h;
    return {
      x: sx,
      y: sy,
      cw,
      visible: sx >= -80 && sx <= this.w + 80 && sy >= -80 && sy <= this.h + 80
    };
  }

  _isOccludedByPlanet(px, py, pz) {
    const ex = this._eye[0], ey = this._eye[1], ez = this._eye[2];
    const dx = px - ex, dy = py - ey, dz = pz - ez;
    const len2 = dx * dx + dy * dy + dz * dz || 1e-6;
    const u = Math.max(0, Math.min(1, -(ex * dx + ey * dy + ez * dz) / len2));
    const cx = ex + dx * u, cy = ey + dy * u, cz = ez + dz * u;
    return (cx * cx + cy * cy + cz * cz) < 0.98;
  }

  worldToScreen(wx, wy, extraAlt = 0.0015) {
    const s = this._surfacePosInto(wx, wy, extraAlt, this._tmpSurf);
    const px = s[0], py = s[1], pz = s[2], ux = s[3], uy = s[4], uz = s[5];
    const ex = this._eye[0], ey = this._eye[1], ez = this._eye[2];
    const dotPE = ux * ex + uy * ey + uz * ez;
    const m = this._vp;
    const cx = m[0] * px + m[4] * py + m[8]  * pz + m[12];
    const cy = m[1] * px + m[5] * py + m[9]  * pz + m[13];
    const cw = m[3] * px + m[7] * py + m[11] * pz + m[15];
    if (cw <= 0.002) return { x: -9999, y: -9999, visible: false, cw: 0 };
    const sx = (cx / cw * 0.5 + 0.5) * this.w;
    const sy = (0.5 - cy / cw * 0.5) * this.h;
    // m6: Exact spherical horizon test (u · eye >= 1 - extraAlt) prevents past-the-limb label & pick leaks at low altitude
    const minHorizonDot = 1.0 - Math.max(0.0, extraAlt);
    return {
      x: sx,
      y: sy,
      visible: dotPE >= minHorizonDot && cw > 0.002 && sx >= -80 && sx <= this.w + 80 && sy >= -80 && sy <= this.h + 80,
      cw
    };
  }

  screenToWorld(sx, sy) {
    const ndcX = (sx / Math.max(1, this.w)) * 2 - 1;
    const ndcY = 1 - (sy / Math.max(1, this.h)) * 2;
    const tanHalf = Math.tan(23 * Math.PI / 180);
    const aspect = this.w / Math.max(1, this.h);
    const vx = ndcX * aspect * tanHalf;
    const vy = ndcY * tanHalf;
    const vz = -1.0;
    const v = this._view;
    let rx = v[0] * vx + v[1] * vy + v[2] * vz;
    let ry = v[4] * vx + v[5] * vy + v[6] * vz;
    let rz = v[8] * vx + v[9] * vy + v[10] * vz;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    rx /= rLen; ry /= rLen; rz /= rLen;

    const ex = this._eye[0], ey = this._eye[1], ez = this._eye[2];
    const eyeR2 = ex * ex + ey * ey + ez * ez;
    const eyeR = Math.sqrt(eyeR2) || 1.0;
    const rHit = Math.min(1.0, Math.max(0.95, eyeR - 0.004));
    const b = ex * rx + ey * ry + ez * rz;
    const c = eyeR2 - rHit * rHit;
    const disc = b * b - c;
    let hx, hy, hz, hit = false;
    if (disc >= 0) {
      const t = -b - Math.sqrt(disc);
      hx = ex + rx * t; hy = ey + ry * t; hz = ez + rz * t;
      const hLen = Math.hypot(hx, hy, hz) || 1;
      hx /= hLen; hy /= hLen; hz /= hLen;
      hit = t > 0;
    } else {
      const t = -b;
      hx = ex + rx * t; hy = ey + ry * t; hz = ez + rz * t;
      const hLen = Math.hypot(hx, hy, hz) || 1;
      hx /= hLen; hy /= hLen; hz /= hLen;
    }
    const lon = Math.atan2(hx, hz);
    const lat = Math.asin(Math.max(-1, Math.min(1, hy)));
    const out = this._lonLatToWorld(lon, lat);
    out.hit = hit;
    return out;
  }

  flashInvalidPing() {
    this._invalidFlash = 1.0;
  }

  panToWorld(wx, wy, wantZoom = null) {
    if (!Number.isFinite(wx) || !Number.isFinite(wy)) return;
    this.followedProbeIdx = -1;
    const ll = this._worldToLonLat(wx, wy);
    this.targetLon = _rendWrapAngle(ll.lon);
    this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, ll.lat));
    if (wantZoom !== null && Number.isFinite(wantZoom)) {
      this.targetZoom = Math.max(0, Math.min(1, wantZoom));
    }
  }

  easeToHome(wx, wy, wantZoom = 0.10, wantTilt = 0.72) {
    if (!Number.isFinite(wx) || !Number.isFinite(wy)) return;
    this.followedProbeIdx = -1;
    const ll = this._worldToLonLat(wx, wy);
    this.targetLon = _rendWrapAngle(ll.lon);
    this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, ll.lat));
    this.targetYaw = 0.0;
    if (Number.isFinite(wantZoom)) this.targetZoom = Math.max(0, Math.min(1, wantZoom));
    if (Number.isFinite(wantTilt)) this.targetTilt = Math.max(0.0, Math.min(1.28, wantTilt));
    this._focusBoost = 0.65;
  }

  focusWorld(wx, wy, wantZoom = 0.14, wantTilt = 0.68) {
    if (!Number.isFinite(wx) || !Number.isFinite(wy)) return;
    this.followedProbeIdx = -1;
    const ll = this._worldToLonLat(wx, wy);
    this.targetLon = _rendWrapAngle(ll.lon);
    this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, ll.lat));
    if (Number.isFinite(wantZoom)) this.targetZoom = Math.max(0, Math.min(1, wantZoom));
    if (Number.isFinite(wantTilt)) this.targetTilt = Math.max(0.0, Math.min(1.28, wantTilt));
    this._focusBoost = 1.0;
  }

  focusProbe(probeIdx, wantZoom = 0.045, wantTilt = 0.72, engine = null) {
    if (typeof probeIdx !== 'number' || !Number.isInteger(probeIdx) || probeIdx < 0) {
      return false;
    }
    const eng = engine || this._lastEngine;
    if (eng) {
      if (!eng.alive || probeIdx >= eng.alive.length || !eng.alive[probeIdx]) {
        return false;
      }
      const wx = eng.px[probeIdx], wy = eng.py[probeIdx];
      if (!Number.isFinite(wx) || !Number.isFinite(wy)) return false;
      const ll = this._worldToLonLat(wx, wy);
      this.targetLon = _rendWrapAngle(ll.lon);
      this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, ll.lat));
    } else if (probeIdx >= GAME.maxRenderedProbes) {
      return false;
    }
    this.followedProbeIdx = probeIdx;
    if (Number.isFinite(wantZoom)) this.targetZoom = Math.max(0, Math.min(1, wantZoom));
    if (Number.isFinite(wantTilt)) this.targetTilt = Math.max(0.0, Math.min(1.28, wantTilt));
    this._focusBoost = 1.0;
    return true;
  }

  panByScreenDrag(x0, y0, x1, y1) {
    if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) return;
    const w0 = this.screenToWorld(x0, y0);
    const w1 = this.screenToWorld(x1, y1);
    const maxStep = Math.min(0.45, Math.max(0.03, 0.30 * this._camBasis.alt));

    if (w0.hit && w1.hit && Math.abs(this.camLat) < 1.12 && Math.abs(w0.lat) < 1.28 && Math.abs(w1.lat) < 1.28) {
      const dLon = _rendWrapAngle(w1.lon - w0.lon);
      const dLat = w1.lat - w0.lat;
      this.targetLon = _rendWrapAngle(this.targetLon - Math.max(-maxStep, Math.min(maxStep, dLon)));
      this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, this.targetLat - Math.max(-maxStep, Math.min(maxStep, dLat))));
    } else {
      const dx = x1 - x0, dy = y1 - y0;
      const sens = Math.min(0.0042, (this._camBasis.alt * 0.85) / Math.max(240, this.h));
      const stepR = Math.max(-maxStep, Math.min(maxStep, dx * sens));
      const stepB = Math.max(-maxStep, Math.min(maxStep, dy * sens));
      // Singularity-free tangent decomposition onto local (East, North) — clamps cleanly at ±REND_MAX_LAT without meridian ±PI flip
      const cy = Math.cos(this.camYaw), sy = Math.sin(this.camYaw);
      const vEast = stepR * cy + stepB * sy;
      const vNorth = stepR * sy - stepB * cy;
      const cosLatSafe = Math.max(0.28, Math.cos(this.targetLat));
      const dLon = Math.max(-maxStep, Math.min(maxStep, vEast / cosLatSafe));
      const dLat = Math.max(-maxStep, Math.min(maxStep, vNorth));
      this.targetLon = _rendWrapAngle(this.targetLon + dLon);
      this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, this.targetLat + dLat));
    }
  }

  orbitByScreenDrag(dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    this.targetYaw = _rendWrapAngle(this.targetYaw + dx * 0.0065);
    this.targetTilt = Math.max(0.0, Math.min(1.28, this.targetTilt + dy * 0.0055));
  }

  tiltBy(deltaRad) {
    if (!Number.isFinite(deltaRad)) return;
    this.targetTilt = Math.max(0.0, Math.min(1.28, this.targetTilt + deltaRad));
  }

  zoomAtScreenPoint(sx, sy, deltaZoom) {
    if (!Number.isFinite(deltaZoom)) return;
    const prevZoom = this.targetZoom;
    const before = this.screenToWorld(sx, sy);
    const maxZoom = (this._lastEngine && this._lastEngine.space && this._lastEngine.space.unlocked)
      ? (GAME.space?.zoomSystemMax ?? 2.0)
      : 1.0;
    const nextZoom = Math.max(0, Math.min(maxZoom, prevZoom + deltaZoom));
    const dz = nextZoom - prevZoom;
    this.targetZoom = nextZoom;
    // Polish #3: Anchor proportional zoom toward the world coordinate under the cursor
    if (before.hit && Math.abs(dz) > 1e-5 && nextZoom < 0.85) {
      const pull = Math.max(-0.22, Math.min(0.28, -dz * 2.8));
      if (pull > 0) {
        const dLon = _rendWrapAngle(before.lon - this.targetLon);
        this.targetLon = _rendWrapAngle(this.targetLon + dLon * pull);
        this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, this.targetLat + (before.lat - this.targetLat) * pull));
      }
    }
  }

  pickSpaceBodyAt(sx, sy, engine) {
    if (!this.spaceRenderer || !engine || !engine.space || !engine.space.unlocked) return null;
    return this.spaceRenderer.pickBodyAt(sx, sy, engine, this.w, this.h, this.zoom);
  }

  screenToSpaceWorld(sx, sy) {
    if (!this.spaceRenderer) return null;
    return this.spaceRenderer.screenToWorld(sx, sy);
  }

  _getMiracleWorldPos(engine) {
    const mp = engine && engine.miraclePrompt;
    if (!mp) return null;
    const idx = mp.probeIdx;
    if (typeof idx === 'number' && idx >= 0 && engine.alive && idx < engine.alive.length && engine.alive[idx]) {
      const wx = engine.px[idx], wy = engine.py[idx];
      if (Number.isFinite(wx) && Number.isFinite(wy)) {
        const isSky = engine.isAerial && engine.isAerial[idx] === 1;
        return { wx, wy, alt: isSky ? 0.014 : 0.0008, alive: true, idx, tier: mp.tier || 2, cat: mp.cat || 0 };
      }
    }
    if (Number.isFinite(mp.x) && Number.isFinite(mp.y)) {
      return { wx: mp.x, wy: mp.y, alt: 0.0008, alive: false, idx: -1, tier: mp.tier || 2, cat: mp.cat || 0 };
    }
    return null;
  }

  _getQuakeState(engine) {
    const w = engine && engine.weather;
    if (!w) return null;
    const q = w.quake;
    if (q && q.active && Number.isFinite(q.x) && Number.isFinite(q.y)) {
      const maxT = Math.max(0.1, q.maxTimer || 12.0);
      const tmr = typeof q.timer === 'number' ? q.timer : maxT;
      return { x: q.x, y: q.y, r: q.r || 0.14, intensity: Math.max(0, Math.min(1, tmr / maxT)) };
    }
    if (w.quakeTimer > 0 && Number.isFinite(w.quakeX) && Number.isFinite(w.quakeY)) {
      return { x: w.quakeX, y: w.quakeY, r: w.quakeR || 0.14, intensity: Math.max(0, Math.min(1, w.quakeTimer / 12.0)) };
    }
    return null;
  }

  // E89 (M2.5 M4): lazy WebGL2 timer query, used only while F9 is open. No extension -> "GPU: N/A".
  _m25GpuTimerBegin() {
    const g = this.m25ux.gpu;
    const gl = this.gl;
    if (!gl || typeof gl.getExtension !== 'function') { g.supported = false; return false; }
    if (g.supported === null) {
      g.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      g.supported = Boolean(g.ext && typeof gl.createQuery === 'function');
    }
    if (!g.supported) return false;
    if (g.query) {
      const ready = gl.getQueryParameter(g.query, gl.QUERY_RESULT_AVAILABLE);
      const disjoint = gl.getParameter(g.ext.GPU_DISJOINT_EXT);
      if (!ready && !disjoint) return false;
      if (ready && !disjoint) g.ms = gl.getQueryParameter(g.query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(g.query);
      g.query = null;
    }
    g.query = gl.createQuery();
    gl.beginQuery(g.ext.TIME_ELAPSED_EXT, g.query);
    return true;
  }

  _m25GpuTimerEnd() {
    const g = this.m25ux.gpu;
    if (g.ext && this.gl) this.gl.endQuery(g.ext.TIME_ELAPSED_EXT);
  }

  draw(engine, t) {
    const t0 = performance.now();
    this._lastEngine = engine;
    let drawCalls = 0;
    const gpuTimed = this.showProfiler && engine.m25?.enabled ? this._m25GpuTimerBegin() : false;

    // R17 Orbital fallback drift detection (zero double-speed or pause-jump when M1 sim advances angle directly)
    const dtRender = this._lastDrawT >= 0 ? Math.min(0.1, Math.max(0, t - this._lastDrawT)) : 0.016;
    this._lastDrawT = t;
    const orb0 = engine.orbitalNodes && engine.orbitalNodes[0];
    if (orb0) {
      if (this._orbPrevAngle0 !== null && Math.abs(orb0.angle - this._orbPrevAngle0) >= 1e-7) {
        this._orbSimTicksAngle = true;
        this._orbDriftTime = 0;
      } else if (!this._orbSimTicksAngle && this._orbPrevAngle0 !== null && engine.phase === 'accumulation') {
        this._orbDriftTime += dtRender;
      }
      this._orbPrevAngle0 = orb0.angle;
    }

    this.resize();
    const curWorldSize = engine.config?.worldSize ?? 1.0;
    if (this._builtSeed !== engine.seed || this._builtWorldSize !== curWorldSize || this._geoGridRef !== engine._geoGrid) {
      this._buildPlanetMesh(engine);
    }

    // Smooth 150ms lens cross-fades & invalid-ping limb flash decay (Polish #2 & Visuals checklist)
    const fadeStep = Math.min(1.0, dtRender / 0.15);
    this._lensTerritoryFade += ((this.lensTerritory ? 1.0 : 0.0) - this._lensTerritoryFade) * fadeStep;
    this._lensAttentionFade += ((this.lensAttention ? 1.0 : 0.0) - this._lensAttentionFade) * fadeStep;
    this._lensResourcesFade += ((this.lensResources ? 1.0 : 0.0) - this._lensResourcesFade) * fadeStep;
    if (this._invalidFlash > 0) this._invalidFlash = Math.max(0.0, this._invalidFlash - dtRender * 2.8);

    if (engine.bivouacs && engine.bivouacs[0]) {
      this._coreX = engine.bivouacs[0].x;
      this._coreY = engine.bivouacs[0].y;
      if (!this._camInit) {
        const ll = this._worldToLonLat(this._coreX, this._coreY);
        this.camLon = this.targetLon = _rendWrapAngle(ll.lon);
        this.camLat = this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, ll.lat));
        this._camInit = true;
      }
    }

    // Track live followed probe (graceful fallback if probe dies mid-tracking)
    if (this.followedProbeIdx >= 0) {
      const fIdx = this.followedProbeIdx;
      if (engine.alive && fIdx < engine.alive.length && engine.alive[fIdx]) {
        const ipF = this.simInterp ? this.simInterp.at(engine, fIdx) : null;
        const pwx = ipF ? ipF[0] : engine.px[fIdx], pwy = ipF ? ipF[1] : engine.py[fIdx];
        if (Number.isFinite(pwx) && Number.isFinite(pwy)) {
          const ll = this._worldToLonLat(pwx, pwy);
          this.targetLon = _rendWrapAngle(ll.lon);
          this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, ll.lat));
        }
      } else {
        if (engine.miraclePrompt && engine.miraclePrompt.probeIdx === fIdx &&
            Number.isFinite(engine.miraclePrompt.x) && Number.isFinite(engine.miraclePrompt.y)) {
          const ll = this._worldToLonLat(engine.miraclePrompt.x, engine.miraclePrompt.y);
          this.targetLon = _rendWrapAngle(ll.lon);
          this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, ll.lat));
        }
        this.followedProbeIdx = -1;
      }
    }

    // NaN firewall
    if (!Number.isFinite(this.camLon) || !Number.isFinite(this.targetLon)) this.camLon = this.targetLon = _rendWrapAngle(this._coreX * Math.PI);
    if (!Number.isFinite(this.camLat) || !Number.isFinite(this.targetLat)) this.camLat = this.targetLat = Math.max(-REND_MAX_LAT, Math.min(REND_MAX_LAT, this._coreY * LAT_SCALE));
    if (!Number.isFinite(this.zoom) || !Number.isFinite(this.targetZoom)) this.zoom = this.targetZoom = 0.10;
    if (!Number.isFinite(this.camTilt) || !Number.isFinite(this.targetTilt)) this.camTilt = this.targetTilt = 0.82;
    if (!Number.isFinite(this.camYaw) || !Number.isFinite(this.targetYaw)) this.camYaw = this.targetYaw = 0.0;

    // Focus-boosted smooth easing with shortest-arc longitude & yaw wrap
    const boost = this._focusBoost > 0.001 ? this._focusBoost : 0;
    if (boost > 0) this._focusBoost = Math.max(0, this._focusBoost - 0.025);
    // A42 (M2.5): prefers-reduced-motion snaps the camera (zero camera animation > 600 ms)
    const rmSnap = Boolean(engine.m25?.enabled && (engine.config?.reducedMotion || this.m25ux.reducedMotion));
    const posEase = rmSnap ? 1 : 0.24 + boost * 0.42;
    const zoomEase = rmSnap ? 1 : 0.20 + boost * 0.32;
    const tiltEase = rmSnap ? 1 : 0.18 + boost * 0.12;

    this.zoom += (this.targetZoom - this.zoom) * zoomEase;
    const dLon = _rendWrapAngle(this.targetLon - this.camLon);
    this.camLon = _rendWrapAngle(this.camLon + dLon * posEase);
    this.camLat += (this.targetLat - this.camLat) * posEase;
    const dYaw = _rendWrapAngle(this.targetYaw - this.camYaw);
    this.camYaw = _rendWrapAngle(this.camYaw + dYaw * 0.20);
    this.camTilt += (this.targetTilt - this.camTilt) * tiltEase;

    if (engine.phase === 'intro') {
      const p = Math.min(1, engine.phaseTime / GAME.pacing.introDuration);
      const ease = 1 - Math.pow(1 - p, 3);
      this.zoom = 0.40 * (1 - ease) + 0.10 * ease;
      this.camTilt = 0.72 + ease * 0.10;
      this.camYaw = 0.0;
    }

    // Phase B Wave B0: Full Star System view delegation when zoom >= zoomSystemFull (1.15)
    const spaceUnlocked = Boolean(engine.space && engine.space.unlocked);
    const fullSystemZ = GAME.space?.zoomSystemFull ?? 1.15;
    if (spaceUnlocked && this.zoom >= fullSystemZ && this.spaceRenderer) {
      engine.space.activeView = 'system';
      this.lastDrawCalls = this.spaceRenderer.draw(engine, t, this.w, this.h, this.dpr, this.zoom, true, this.hudDpr);
      if (gpuTimed) this._m25GpuTimerEnd();
      const dtMs = performance.now() - t0;
      this._accumMs += dtMs;
      this._frames++;
      if (this._frames >= 20) {
        this.frameMs = this._accumMs / this._frames;
        this._accumMs = 0;
        this._frames = 0;
      }
      return;
    }
    if (spaceUnlocked) engine.space.activeView = 'planet';

    this._updateCameraMatrices();

    // Auto-seed alien biome once per seed unless explicitly overridden via setBiome()
    if (!this._biomeExplicit && engine.seed !== undefined && this._biomeSeededFor !== engine.seed) {
      const cfgBiome = engine.config && Number.isFinite(engine.config.biome) ? engine.config.biome : (Math.abs(engine.seed | 0) % 6);
      this._biomeIdx = ((cfgBiome | 0) % 6 + 6) % 6;
      this._biomeSeededFor = engine.seed;
      this._rebuildColorPalettes(engine);
    }

    // Fix frame-0 uninitialized _fogTex: always upload on dimension mismatch OR _fogTick === 0
    const fogNeedsInit = (this._fogTexW !== (engine.fogW || 256) || this._fogTexH !== (engine.fogH || 192));
    if (fogNeedsInit || this._fogTick === 0) this._uploadFogTexture(engine);
    this._fogTick = (this._fogTick + 1) % 3;

    // R61: Upload 64x48 RG8 uTerrTex every 0.5s when M2.5 is active
    if (engine.m25?.enabled && (t < this._lastTerrUploadT || (t - this._lastTerrUploadT) >= 0.5)) {
      this._lastTerrUploadT = t;
      this._uploadTerrTexture(engine);
    }

    // R81: Upload 64x48 RGBA8 uLensTex at 4Hz ONLY when uLensMode > 0
    if (this.lensMode > 0 && (t < this._lastLensUploadT || (t - this._lastLensUploadT) >= 0.25)) {
      this._lastLensUploadT = t;
      this._uploadLensTexture(engine);
    }

    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.012, 0.020, 0.036, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // R68: Rotating Day/Night Terminator (honors setSunAngle override, else engine.m25.sunVec, else legacy coreLon)
    const winDur = Math.max(1, engine.getWindowDuration());
    const winProg = engine.phase === 'accumulation' ? Math.min(1, engine.phaseTime / winDur) : 0.25;
    const coreLon = (this._coreX || -0.32) * Math.PI;
    let sunX, sunY, sunZ;
    if (this._sunAngleOverride !== null) {
      const a = this._sunAngleOverride;
      sunX = Math.sin(a) * 0.92; sunY = 0.36; sunZ = Math.cos(a) * 0.92;
      this._sunAngle = a;
    } else if (engine.m4?.enabled && engine.m4._sunDirTmp) {
      sunX = engine.m4._sunDirTmp[0]; sunY = engine.m4._sunDirTmp[1]; sunZ = engine.m4._sunDirTmp[2];
      this._sunAngle = Math.atan2(sunX, sunZ);
    } else if (engine.m25?.enabled && engine.m25.sunVec) {
      sunX = engine.m25.sunVec.x; sunY = engine.m25.sunVec.y; sunZ = engine.m25.sunVec.z;
      this._sunAngle = engine.m25.sunVec.angle || 0;
    } else {
      const sunAng = coreLon - 0.85 + winProg * 1.9;
      sunX = Math.sin(sunAng) * 0.88; sunY = 0.38; sunZ = Math.cos(sunAng) * 0.88;
      this._sunAngle = sunAng;
    }
    this.sunVec[0] = sunX; this.sunVec[1] = sunY; this.sunVec[2] = sunZ;

    // R83: Optional binary twin-sun (NG+)
    const hasBinarySun = Boolean(engine.m25?.ngPlus?.binarySun);
    const sun2X = hasBinarySun ? -sunZ : 0.0;
    const sun2Y = hasBinarySun ? -0.28 : 0.0;
    const sun2Z = hasBinarySun ? sunX : 0.0;
    const sun2W = hasBinarySun ? 0.55 : 0.0;

    // R56: Route-Specific Planetary Metamorphosis uniforms
    let rsX = 0, rsY = 0, rsZ = 0, rsW = 0;
    if (this._routeStyleOverride) {
      rsX = this._routeStyleOverride[0]; rsY = this._routeStyleOverride[1];
      rsZ = this._routeStyleOverride[2]; rsW = this._routeStyleOverride[3];
    } else if (engine.m25?.enabled) {
      const rRoute = engine.convergenceRoute;
      if (rRoute === 'hegemony') { rsX = 1; rsW = 1; }
      else if (rRoute === 'metabolic') { rsY = 1; rsW = 1; }
      else if (rRoute === 'cognitive') { rsZ = 1; rsW = 1; }
    }
    let conquest = 0.0;
    if (this._conquestOverride !== null) {
      conquest = this._conquestOverride;
    } else if (engine.convergenceState === 'converged') {
      conquest = 1.0;
    } else if (engine.m2?.convergence) {
      conquest = Math.max(0, Math.min(1, engine.m2.convergence.lastConsolidatedShare || 0));
    }
    // A42 (M2.5): uConquest moves in 0.25 steps under prefers-reduced-motion
    if (engine.m25?.enabled && (engine.config?.reducedMotion || this.m25ux.reducedMotion)) conquest = quantizeConquest(conquest, true);

    const remWin = engine.phase === 'accumulation' ? Math.max(0, winDur - engine.phaseTime) : 99;
    const twiDur = Math.max(1, GAME.pacing.twilightDuration || 15);
    const recession = engine.phase === 'accumulation'
      ? Math.max(0, Math.min(1, 1.0 - remWin / twiDur))
      : (engine.phase === 'introspection' ? 1.0 : 0.0);
    const stormGlow = (engine.weather && engine.weather.solarStormTimer > 0) ? 1.0 : 0.0;
    const lStormInfo = engine.weather && engine.weather.localStorm;
    const stormKind = (lStormInfo && lStormInfo.active) ? (lStormInfo.kind === 'ion' ? 2.0 : 1.0) : 0.0;
    const reducedMotion = (engine.config && engine.config.reducedMotion) ? 1.0 : 0.0;
    const quake = this._getQuakeState(engine);
    const fcDim = (engine.m25?.presence && engine.m25.presence.fcDim) ? engine.m25.presence.fcDim : 0.0;

    // === DRAW #1: R67 Procedural Cosmic-Dust Skybox (Full-Screen Triangle, 0 net draw delta) ===
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.useProgram(this._progSkybox);
    const vM = this._view;
    gl.uniform3f(this._uSkybox.uCamRight, vM[0], vM[4], vM[8]);
    gl.uniform3f(this._uSkybox.uCamUp,    vM[1], vM[5], vM[9]);
    gl.uniform3f(this._uSkybox.uCamFwd,  -vM[2], -vM[6], -vM[10]);
    const pScaleX = this._proj[0] ? (1.0 / this._proj[0]) : 1.0;
    const pScaleY = this._proj[5] ? (1.0 / this._proj[5]) : 1.0;
    gl.uniform2f(this._uSkybox.uProjScale, pScaleX, pScaleY);
    gl.uniform1f(this._uSkybox.uTime, t);
    gl.uniform1f(this._uSkybox.uSeedPhase, this._seedPhase || 0.0);
    gl.bindVertexArray(this._skyboxVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawCalls++;

    // === DRAW #2: A5.3b Unified 3D Planet Surface (RGBA8 Fog, 6 Biomes, Day/Night, Metamorphosis, Terr Borders, 4 Lenses) ===
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this._fogTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this._geoTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this._terrTex);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this._lensTex);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(this._progPlanet);
    gl.uniformMatrix4fv(this._uPlanet.uViewProj, false, this._vp);
    gl.uniform3f(this._uPlanet.uSun, sunX, sunY, sunZ);
    gl.uniform4f(this._uPlanet.uSun2, sun2X, sun2Y, sun2Z, sun2W);
    gl.uniform3f(this._uPlanet.uCamPos, this._eye[0], this._eye[1], this._eye[2]);
    gl.uniform3fv(this._uPlanet.uBiomePal, this._uBiomePalBuf);
    gl.uniform3fv(this._uPlanet.uHivePal, this._uHivePalBuf);
    gl.uniform4f(this._uPlanet.uRouteStyle, rsX, rsY, rsZ, rsW);
    gl.uniform1f(this._uPlanet.uConquest, conquest);
    if (lStormInfo && lStormInfo.active) {
      gl.uniform4f(this._uPlanet.uStormInfo, lStormInfo.x || 0, lStormInfo.y || 0, lStormInfo.r || 0.12, stormKind);
    } else {
      gl.uniform4f(this._uPlanet.uStormInfo, 0, 0, 0, 0);
    }
    gl.uniform1i(this._uPlanet.uLensMode, this.lensMode | 0);
    gl.uniform1f(this._uPlanet.uFcDim, fcDim);
    gl.uniform1f(this._uPlanet.uStormGlow, stormGlow);
    gl.uniform1f(this._uPlanet.uLensTerritory, this._lensTerritoryFade);
    gl.uniform1f(this._uPlanet.uSeedPhase, this._seedPhase || 0.0);
    gl.uniform1f(this._uPlanet.uCamAlt, this._camBasis.alt || 0.03);
    gl.uniform1f(this._uPlanet.uTime, t);
    gl.uniform1f(this._uPlanet.uRenderScale, this.renderScale || 1);
    gl.uniform1f(this._uPlanet.uRecession, recession);
    if (quake) {
      gl.uniform4f(this._uPlanet.uQuakeInfo, quake.x, quake.y, quake.r, quake.intensity);
    } else {
      gl.uniform4f(this._uPlanet.uQuakeInfo, 0.0, 0.0, 0.0, 0.0);
    }
    const m4Umbra = (engine.m4 && engine.m4.enabled && engine.m4.umbraDisc) ? engine.m4.umbraDisc : null;
    if (m4Umbra && m4Umbra[3] > 0.001) {
      gl.uniform4f(this._uPlanet.uUmbra, m4Umbra[0], m4Umbra[1], m4Umbra[2], m4Umbra[3]);
    } else {
      gl.uniform4f(this._uPlanet.uUmbra, 0.0, 0.0, 1.0, 0.0);
    }
    const m4Fx = (engine.m4 && engine.m4.enabled && engine.m4.solarFx) ? engine.m4.solarFx : null;
    if (m4Fx) {
      gl.uniform4f(this._uPlanet.uSolarFx, m4Fx[0], m4Fx[1], m4Fx[2], m4Fx[3]);
    } else {
      gl.uniform4f(this._uPlanet.uSolarFx, 0.0, 0.0, 0.0, 0.0);
    }
    gl.bindVertexArray(this._planetVao);
    gl.drawElements(gl.TRIANGLES, this._planetIndexCount, gl.UNSIGNED_INT, 0);
    drawCalls++;

    // === DRAW #3: 3D Atmospheric Fresnel Limb Shell & Polar Auroral Veil ===
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.cullFace(gl.FRONT);
    gl.useProgram(this._progAtmo);
    gl.uniformMatrix4fv(this._uAtmo.uViewProj, false, this._vp);
    gl.uniform3f(this._uAtmo.uCamPos, this._eye[0], this._eye[1], this._eye[2]);
    gl.uniform1f(this._uAtmo.uRadius, 1.042);
    gl.uniform1f(this._uAtmo.uStormGlow, stormGlow);
    gl.uniform1f(this._uAtmo.uRecession, recession);
    gl.uniform1f(this._uAtmo.uInvalidFlash, this._invalidFlash);
    gl.uniform1f(this._uAtmo.uTime, t);
    gl.uniform1f(this._uAtmo.uConquest, conquest);
    gl.uniform1f(this._uAtmo.uStormKind, stormKind);
    gl.uniform1f(this._uAtmo.uReducedMotion, reducedMotion);
    gl.bindVertexArray(this._atmoVao);
    gl.drawElements(gl.TRIANGLES, this._atmoCount, gl.UNSIGNED_INT, 0);
    drawCalls++;
    gl.cullFace(gl.BACK);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // === Gather All Sculpted 3D Instances, Shadows/Scars, Volumetric Cones & Priority-Ordered 3D Lines ===
    for (let m = 0; m < REND_MESH_COUNT; m++) this._meshBuckets[m].count = 0;
    this._shadowCount = 0;
    this._coneCount = 0;

    let lVerts = 0;
    const lineData = this._lineData;
    const maxLineVerts = this._maxLineVerts;
    const pushLine = (x1, y1, z1, x2, y2, z2, r, g, b, a) => {
      if (lVerts + 2 > maxLineVerts) return;
      const o = lVerts * 7;
      lineData[o] = x1; lineData[o + 1] = y1; lineData[o + 2] = z1;
      lineData[o + 3] = r; lineData[o + 4] = g; lineData[o + 5] = b; lineData[o + 6] = a;
      lineData[o + 7] = x2; lineData[o + 8] = y2; lineData[o + 9] = z2;
      lineData[o + 10] = r; lineData[o + 11] = g; lineData[o + 12] = b; lineData[o + 13] = a;
      lVerts += 2;
    };

    // M7: Restrained coreScale (0.0022 base -> <= 25% viewport height at 180m so surrounding probes frame clearly!)
    const coreScale  = 0.0022 + Math.pow(this.zoom, 1.28) * 0.015;
    const resScale   = 0.0024 + Math.pow(this.zoom, 1.28) * 0.0068;
    const probeScale = 0.00062 + Math.pow(this.zoom, 1.25) * 0.0022;
    const sA = this._tmpSurf;
    const sB = this._tmpSurf2;

    const pushConduitArc = (x1, y1, x2, y2, r, g, b, alpha, phaseOff) => {
      const a3 = this._surfacePos(x1, y1, 0.0018);
      const b3 = this._surfacePos(x2, y2, 0.0018);
      const segs = 4;
      let px = a3[0], py = a3[1], pz = a3[2];
      for (let k = 1; k <= segs; k++) {
        const f = k / segs;
        let mx = a3[0] * (1 - f) + b3[0] * f;
        let my = a3[1] * (1 - f) + b3[1] * f;
        let mz = a3[2] * (1 - f) + b3[2] * f;
        const mLen = Math.hypot(mx, my, mz) || 1;
        const ux = mx / mLen, uy = my / mLen, uz = mz / mLen;
        const h = this._builtSeed !== null ? this._sampleElevation(ux, uy, uz) : 0;
        const lift = 0.0018 + Math.sin(f * Math.PI) * 0.0024;
        const rad = 1.0 + h + lift;
        mx = ux * rad; my = uy * rad; mz = uz * rad;
        const pulse = 0.72 + 0.28 * Math.sin(t * 3.8 - f * 5.0 + phaseOff);
        pushLine(px, py, pz, mx, my, mz, r, g, b, alpha * pulse);
        px = mx; py = my; pz = mz;
      }
    };

    // --- Priority 1 Lines & Cones: Active Miracle Apex Spotlight + Priority Pings + fxPillars ---
    const mpPos = this._getMiracleWorldPos(engine);
    if (mpPos) {
      this._surfacePosInto(mpPos.wx, mpPos.wy, mpPos.alt, sA);
      const colH = Math.max(0.038, this._camBasis.alt * 0.96);
      // Inner starlight-gold shaft + outer volumetric atmospheric spotlight cone (balanced so 3D Apex monolith gleams clearly inside beam)
      this._pushCone(sA[0], sA[1], sA[2], probeScale * 1.10, sA[3], sA[4], sA[5], colH * 1.18, 1.0, 0.92, 0.62, 0.23 + 0.06 * Math.sin(t * 5.5), 1.35, 5.0, 0.0);
      this._pushCone(sA[0], sA[1], sA[2], probeScale * 2.75, sA[3], sA[4], sA[5], colH,        1.0, 0.78, 0.28, 0.15 + 0.04 * Math.sin(t * 3.8), 2.05, 3.0, 1.2);
      // Pulsing 3D golden ground rings directly beneath the live Apex probe
      _rendPushTangentRing(this, pushLine, mpPos.wx, mpPos.wy, mpPos.alt + 0.0005, probeScale * (2.5 + 0.32 * Math.sin(t * 4.5)), 28, 1.0, 0.84, 0.36, 0.95, t * 0.3);
      const uRing = (t * 0.65) % 1.0;
      _rendPushTangentRing(this, pushLine, mpPos.wx, mpPos.wy, mpPos.alt + 0.0005, probeScale * (2.5 + uRing * 5.4), 28, 0.98, 0.78, 0.30, (1.0 - uRing) * 0.72, -t * 0.2);
    }

    const core0 = engine.bivouacs && engine.bivouacs[0];
    const core3 = core0 ? this._surfacePos(core0.x, core0.y, coreScale * 2.15) : [0, 0, 1.01, 0, 0, 1];
    if (engine.pings) {
      for (let pi = 0; pi < engine.pings.length; pi++) {
        const p = engine.pings[pi];
        const rgb = hexToRgb01(p.color || TOKENS.nevenite);
        const pH = 0.024 + (p.tierIdx || 0) * 0.014;
        this._surfacePosInto(p.x, p.y, 0.0008, sA);
        this._pushCone(sA[0], sA[1], sA[2], coreScale * 0.44, sA[3], sA[4], sA[5], pH, rgb[0], rgb[1], rgb[2], 0.48, 0.20, 4.0, pi * 1.1);
        const top = this._surfacePos(p.x, p.y, pH);
        pushLine(sA[0], sA[1], sA[2], top[0], top[1], top[2], rgb[0], rgb[1], rgb[2], 0.95);
        const midX = (core3[0] + top[0]) * 0.515, midY = (core3[1] + top[1]) * 0.515, midZ = (core3[2] + top[2]) * 0.515;
        pushLine(core3[0], core3[1], core3[2], midX, midY, midZ, rgb[0], rgb[1], rgb[2], 0.45);
        pushLine(midX, midY, midZ, top[0], top[1], top[2], rgb[0], rgb[1], rgb[2], 0.45);
      }
    }

    // R92 (M2.5 M4): Equatorial Mass-Driver Rail, ping shock-ripples and quarry dust motes.
    // All of it goes into the existing Line batch #19 (0 new WebGL draws), culled by the 3-tier zoom LOD.
    if (engine.m25?.enabled && GAME.m25x?.ux) {
      const lod = lodAllows(zoomLodTier(this.zoom));
      if (lod.rail && railBuilt(engine)) {
        const segs = railSegments();
        const glow = (engine.config?.reducedMotion || this.m25ux.reducedMotion) ? 0.8 : 0.65 + 0.25 * Math.sin(t * 2.4);
        for (let k = 0; k < segs.length; k++) {
          const sg = segs[k];
          const a3 = this._surfacePos(sg[0], sg[1], 0.0026);
          const b3 = this._surfacePos(sg[2], sg[3], 0.0026);
          pushLine(a3[0], a3[1], a3[2], b3[0], b3[1], b3[2], 0.55, 0.92, 1.0, glow);
        }
      }
      if (lod.ripples && engine.pings) {
        const rips = activeRipples(engine.pings, engine.totalTime);
        for (let k = 0; k < rips.length; k++) {
          const rp = rips[k];
          _rendPushGeodesicRing(this, pushLine, rp.x, rp.y, rp.r, 0.0012, 24, false, 0.95, 0.80, 0.45, rp.alpha, 0);
        }
      }
      if (lod.dust && engine.m25.presence?.quarryDepth) {
        const motes = quarryDustMotes(engine.m25.presence.quarryDepth, (engine.config?.reducedMotion || this.m25ux.reducedMotion) ? 0 : t);
        for (let k = 0; k < motes.length; k++) {
          const dm = motes[k];
          const p0 = this._surfacePos(dm.x, dm.y, dm.alt);
          const p1 = this._surfacePos(dm.x, dm.y, dm.alt + 0.0012);
          pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.86, 0.74, 0.55, dm.alpha);
        }
      }
    }

    // Phase C (M4) Wave C2: Heliostat beams, 3-beam Solar Burning rings & FLAG_FROST Deposit markers (existing Line batch -> 0 new draws)
    if (engine.m4 && engine.m4.enabled) {
      const m4Relays = engine.m4.modularRelays;
      if (Array.isArray(m4Relays) && m4Relays.length > 0) {
        for (let k = 0; k < m4Relays.length; k++) {
          const r = m4Relays[k];
          if (!r || r.destroyed || r.module !== 'heliostat mirror' || !r.sourceSunlit) continue;
          const tx = r.targetX ?? r.x ?? 0;
          const ty = r.targetY ?? r.y ?? 0;
          pushConduitArc(r.x || 0, r.y || 0, tx, ty, 1.0, 0.84, 0.34, 0.92, k * 1.1);
          _rendPushGeodesicRing(this, pushLine, r.x || 0, r.y || 0, 0.014, 0.0020, 16, false, 1.0, 0.88, 0.42, 0.85, 0);
        }
        if (engine.m4.solarFx && engine.m4.solarFx[2] > 0.01) {
          _rendPushGeodesicRing(this, pushLine, engine.m4.solarFx[0], engine.m4.solarFx[1], 0.042, 0.0024, 24, false, 1.0, 0.48, 0.14, 0.95, 0);
          _rendPushGeodesicRing(this, pushLine, engine.m4.solarFx[0], engine.m4.solarFx[1], 0.022, 0.0032, 16, false, 1.0, 0.86, 0.32, 0.95, 0);
        }
      }
      const dPool = engine.m4.depositPool;
      if (dPool && dPool.count > 0) {
        const capFrost = Math.min(dPool.count, 128);
        for (let d = 0; d < capFrost; d++) {
          if ((dPool.flags[d] & 4) === 0) continue; // FLAG_FROST
          const fx = dPool.x[d], fy = dPool.y[d];
          const p0 = this._surfacePos(fx, fy, 0.0012);
          const p1 = this._surfacePos(fx, fy, 0.012);
          pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.56, 0.92, 1.0, 0.92);
          _rendPushGeodesicRing(this, pushLine, fx, fy, 0.012, 0.0016, 12, false, 0.48, 0.86, 1.0, 0.85, 0);
        }
      }
    }

    if (engine.fxPillars) {
      for (let k = 0; k < engine.fxPillars.length; k++) {
        const pl = engine.fxPillars[k];
        if (!_rendIsRevealed(engine, pl.x, pl.y)) continue;
        const fade = Math.max(0, Math.min(1, pl.ttl / Math.max(0.01, pl.maxTtl || 2.0)));
        const rgb = hexToRgb01(pl.color || TOKENS.revelation);
        const pH = 0.044 + this.zoom * 0.075;
        this._surfacePosInto(pl.x, pl.y, 0.0008, sA);
        this._pushCone(sA[0], sA[1], sA[2], (0.0038 + this.zoom * 0.012) * (0.6 + 0.4 * fade), sA[3], sA[4], sA[5], pH, rgb[0], rgb[1], rgb[2], 0.55 * fade, 1.25, 5.5, k);
        const top = this._surfacePos(pl.x, pl.y, pH);
        pushLine(sA[0], sA[1], sA[2], top[0], top[1], top[2], rgb[0], rgb[1], rgb[2], 0.85 * fade);
      }
    }

    // --- Thermal Vents (Mesh 10) + Rising Glowing Embers ---
    if (engine.vents) {
      for (let v = 0; v < engine.vents.length; v++) {
        const vt = engine.vents[v];
        if (!_rendIsRevealed(engine, vt.x, vt.y)) continue;
        const isLive = _rendIsLive(engine, vt.x, vt.y);
        const dim = isLive ? 1.0 : 0.62;
        this._surfacePosInto(vt.x, vt.y, 0.0002, sA);
        this._pushShadowOrScar(sA[0], sA[1], sA[2], resScale * 1.45, sA[3], sA[4], sA[5], 0.44, 0, 0, 0, v * 0.9);
        this._pushMeshInst(
          REND_MESH_VENT,
          sA[0], sA[1], sA[2], resScale * 1.18,
          sA[3], sA[4], sA[5], v * 0.83,
          0, 0, 0.92, 0.3,
          0.045 * dim, 0.048 * dim, 0.060 * dim, 0.0,
          0.98 * dim, 0.64 * dim, 0.20 * dim, v * 1.7
        );
        // Rising volcanic ember streaks when reasonably zoomed in
        if (this.zoom < 0.55) {
          const eAlpha = isLive ? 0.82 : 0.36;
          for (let ek = 0; ek < 3; ek++) {
            const u = (t * 0.42 + v * 0.31 + ek * 0.333) % 1.0;
            const ang = ek * 2.094 + v * 1.3 + u * 2.4;
            const jR = 0.0014 * (0.4 + u * 0.9);
            const ex = vt.x + Math.cos(ang) * jR;
            const ey = vt.y + Math.sin(ang) * jR;
            const p0 = this._surfacePos(ex, ey, 0.0010 + u * 0.0068);
            const p1 = this._surfacePos(ex, ey, 0.0024 + u * 0.0076);
            const env = Math.sin(u * Math.PI) * eAlpha;
            pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 1.0, 0.64, 0.18, env);
          }
        }
      }
    }

    // --- Resource Crystal Clusters (Mesh 9) + Permanent Depleted Strip-Mining Scar Craters (Pass 4) ---
    if (engine.nodes) {
      for (let i = 0; i < engine.nodes.length; i++) {
        const nd = engine.nodes[i];
        if (!_rendIsRevealed(engine, nd.x, nd.y)) continue;
        const maxAmt = Math.max(1, nd.maxAmount || 1);
        const ratio = Math.max(0, Math.min(1, nd.amount / maxAmt));
        const rgb = REND_RES_RGB[nd.tier] || REND_RES_RGB[0];
        const sz = nd.size || 1.0;
        const isLive = _rendIsLive(engine, nd.x, nd.y);
        const dim = isLive ? 1.0 : 0.64;

        // Render permanent strip-mining scar crater for ALL revealed veins with ratio < 0.25 (INCLUDING depleted amount <= 0.1!)
        if (ratio < 0.25) {
          this._surfacePosInto(nd.x, nd.y, 0.00024, sA);
          const scarInt = 1.0 + Math.min(1.0, (0.25 - ratio) / 0.25 * 0.85 + 0.15);
          this._pushShadowOrScar(sA[0], sA[1], sA[2], resScale * sz * 1.65, sA[3], sA[4], sA[5], scarInt, rgb[0] * dim, rgb[1] * dim, rgb[2] * dim, (nd.id || i) * 1.7);
        }

        if (nd.amount > 0.1) {
          this._surfacePosInto(nd.x, nd.y, 0.00022, sA);
          const sc = resScale * sz * (0.46 + 0.54 * Math.sqrt(ratio));
          const hSc = 0.36 + 0.64 * ratio;
          if (ratio >= 0.25) {
            this._pushShadowOrScar(sA[0], sA[1], sA[2], sc * 1.25, sA[3], sA[4], sA[5], 0.38, 0, 0, 0, (nd.id || i) * 1.1);
          }
          this._pushMeshInst(
            REND_MESH_CRYSTAL,
            sA[0], sA[1], sA[2], sc,
            sA[3], sA[4], sA[5], (nd.id || i) * 1.13,
            0, 0, hSc, (nd.tier || 0) / 4.0,
            0.042 * dim, 0.056 * dim, 0.082 * dim, 0.0,
            rgb[0] * dim, rgb[1] * dim, rgb[2] * dim, (nd.id || i) * 0.7
          );
        }
      }
    }

    // --- R17/R59 Orbital Mining Rocks (Mesh 9) + Overhead Pass Cone Beams ---
    if (engine.orbitalNodes && engine.orbitalNodes.length > 0) {
      const m25Orb = Boolean(engine.m25 && engine.m25.enabled && GAME.m25x.orbitalCone);
      for (let oi = 0; oi < engine.orbitalNodes.length; oi++) {
        const nd = engine.orbitalNodes[oi];
        if ((nd.amount !== undefined ? nd.amount : 1) <= 0.1) continue;
        const unlocked = (!nd.isNearOrbit && Boolean(engine.lowOrbitUnlocked)) ||
                         (nd.isNearOrbit && Boolean(engine.nearOrbitUnlocked));
        if (m25Orb && !unlocked) {
          // R59/E62: Before 1c/Space unlock, show only 3 seldom-passing dark silicate silhouettes (0 resource tint)
          if (oi >= 3 || this.zoom < 0.35) continue;
        } else if (!unlocked && this.zoom < 0.55) {
          continue;
        }

        const op = _rendOrbitalPos(nd, this._orbDriftTime);
        const ox = op[0], oy = op[1], oz = op[2], ux = op[3], uy = op[4], uz = op[5], orbR = op[6];
        const rgb = (m25Orb && !unlocked) ? [0.16, 0.18, 0.22] : (REND_RES_RGB[nd.tier] || REND_RES_RGB[4]);
        const maxAmt = Math.max(1, nd.maxAmount || (nd.isNearOrbit ? 950 : 650));
        const amtRatio = Math.max(0.25, Math.min(1, (nd.amount !== undefined ? nd.amount : maxAmt) / maxAmt));
        const oScale = (0.011 + this.zoom * 0.020) * (nd.isNearOrbit ? 1.22 : 0.95) * (0.65 + 0.35 * amtRatio);
        const oDim = unlocked ? 1.0 : (m25Orb ? 0.28 : 0.36);
        const oId = nd.id || oi;

        this._pushMeshInst(
          REND_MESH_CRYSTAL,
          ox, oy, oz, oScale,
          ux, uy, uz, t * (0.35 + (oId % 3) * 0.14) + oId,
          t * 0.22 + oId * 1.7, t * 0.15, 0.92, (nd.tier || 3) / 4.0,
          0.055 * oDim, 0.072 * oDim, 0.098 * oDim, unlocked ? 0.35 : 0.0,
          rgb[0] * oDim, rgb[1] * oDim, rgb[2] * oDim, oId * 1.1
        );

        if (unlocked) {
          // Resolve surface anchor (nd.anchorX/Y or closest player Core/Relay)
          let ax = null, ay = null, bestDot = -2;
          if (Number.isFinite(nd.anchorX) && Number.isFinite(nd.anchorY)) {
            ax = nd.anchorX; ay = nd.anchorY;
            const au = worldToUnitSphere(ax, ay);
            bestDot = au[0] * ux + au[1] * uy + au[2] * uz;
          } else if (engine.bivouacs) {
            for (let b = 0; b < engine.bivouacs.length; b++) {
              const bv = engine.bivouacs[b];
              const au = worldToUnitSphere(bv.x, bv.y);
              const d = au[0] * ux + au[1] * uy + au[2] * uz;
              if (d > bestDot) { bestDot = d; ax = bv.x; ay = bv.y; }
            }
          }
          const minBeamDot = m25Orb
            ? (nd.isNearOrbit ? GAME.m25Config.orbitalNearDetachDot : GAME.m25Config.orbitalLowDetachDot)
            : -0.05;
          const isTethered = nd.tethered !== undefined ? Boolean(nd.tethered) : (bestDot > 0.18);
          if (m25Orb && nd.acquiring && !isTethered) {
            // R59: Faint pre-lock acquisition targeting ring (zero tether beam)
            this._pushMeshInst(
              REND_MESH_RING,
              ox, oy, oz, oScale * 1.9,
              ux, uy, uz, t * 0.9, 0, 0, 1.0, 0.5,
              rgb[0] * 0.45, rgb[1] * 0.45, rgb[2] * 0.45, 0.42,
              rgb[0] * 0.55, rgb[1] * 0.55, rgb[2] * 0.55, oId
            );
          }
          if (isTethered && ax !== null && bestDot >= minBeamDot) {
            const A = this._surfacePos(ax, ay, 0.004);
            let mx = (A[0] + ox) * 0.5, my = (A[1] + oy) * 0.5, mz = (A[2] + oz) * 0.5;
            const mLen = Math.hypot(mx, my, mz) || 1;
            const midR = Math.max(1.06, (1.0 + orbR) * 0.53);
            mx = (mx / mLen) * midR; my = (my / mLen) * midR; mz = (mz / mLen) * midR;
            const bAl = 0.60 + 0.28 * Math.sin(t * 6.0 + oId);
            pushLine(A[0], A[1], A[2], mx, my, mz, rgb[0], rgb[1], rgb[2], bAl);
            pushLine(mx, my, mz, ox, oy, oz, rgb[0], rgb[1], rgb[2], bAl);
            // 2 animated energy-packet ticks descending from orbital rock to surface anchor
            for (let pk = 0; pk < 2; pk++) {
              const u = (t * 0.85 + oId * 0.37 + pk * 0.5) % 1.0;
              const u2 = Math.min(1.0, u + 0.09);
              const evalArc = (s) => {
                const a0 = (1 - s) * (1 - s), a1 = 2 * (1 - s) * s, a2 = s * s;
                return [a0 * ox + a1 * mx + a2 * A[0], a0 * oy + a1 * my + a2 * A[1], a0 * oz + a1 * mz + a2 * A[2]];
              };
              const q0 = evalArc(u), q1 = evalArc(u2);
              pushLine(q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], 0.78, 0.96, 1.0, 0.95);
            }
          }
        }
      }
    }

    // --- Player & Revealed Rival Structures: Cores (Mesh 5) + XP-Driven 3D Mandala Rings (Mesh 6) + Relays (Mesh 7) + Caches (Mesh 8) ---
    const gyroSpd = engine.phase === 'contemplation' ? 1.35 : 0.42;
    if (core0) {
      const cumXp = (engine.schemaXp || 0) + (engine.appliedXp || 0);
      const xpBoost = Math.min(1.0, Math.log10(1 + Math.max(0, cumXp)) / 4.2);
      const mandalaCount = Math.min(4, 1 + Math.floor((engine.hivemindLevel || 1) / 2));
      this._surfacePosInto(core0.x, core0.y, 0.00025, sA);
      this._pushShadowOrScar(sA[0], sA[1], sA[2], coreScale * 1.42, sA[3], sA[4], sA[5], 0.52, 0, 0, 0, 0);
      this._pushMeshInst(
        REND_MESH_CORE,
        sA[0], sA[1], sA[2], coreScale * 0.82,
        sA[3], sA[4], sA[5], t * 0.06,
        0, 0, 1.0, 0.55,
        0.044, 0.062, 0.092, 0.12 + xpBoost * 0.65,
        0.42, 0.86, 0.96, 0.0
      );
      // M7 / R4: State-driven Core Mandala (1..4 narrow astrolabe rings scaling with hivemindLevel)
      const ringSpecs = [
        { altM: 0.96, scM: 1.06, spdM:  1.00, p:  0.42, r:  0.22, col: [0.42, 0.88, 0.98] },
        { altM: 1.04, scM: 1.24, spdM: -0.76, p: -0.38, r:  0.46, col: [0.92, 0.74, 0.34] },
        { altM: 1.12, scM: 1.44, spdM:  0.54, p:  0.64, r: -0.32, col: [0.34, 0.88, 0.80] },
        { altM: 1.20, scM: 1.66, spdM: -0.38, p: -0.22, r: -0.58, col: [0.76, 0.62, 0.94] }
      ];
      for (let rk = 0; rk < mandalaCount; rk++) {
        const rs = ringSpecs[rk];
        this._surfacePosInto(core0.x, core0.y, 0.00025 + coreScale * rs.altM, sB);
        this._pushMeshInst(
          REND_MESH_RING,
          sB[0], sB[1], sB[2], coreScale * rs.scM,
          sB[3], sB[4], sB[5], t * gyroSpd * rs.spdM,
          rs.p, rs.r, 1.0, 2.0 + xpBoost, // tierNorm 2 + xp: the ring shader's XP channel (REND_MESH_FS, uKite 2)
          0.048, 0.068, 0.102, 0.18 + xpBoost * 0.42,
          rs.col[0], rs.col[1], rs.col[2], 0.5 + rk * 1.7
        );
      }
    }

    // Player Forward Relays + 3D Supply Conduits to Core
    if (engine.bivouacs) {
      for (let b = 1; b < engine.bivouacs.length; b++) {
        const rl = engine.bivouacs[b];
        this._surfacePosInto(rl.x, rl.y, 0.00025, sA);
        this._pushShadowOrScar(sA[0], sA[1], sA[2], coreScale * 0.95, sA[3], sA[4], sA[5], 0.42, 0, 0, 0, b * 0.7);
        this._pushMeshInst(
          REND_MESH_RELAY,
          sA[0], sA[1], sA[2], coreScale * 0.58,
          sA[3], sA[4], sA[5], t * 0.18 + b,
          0, 0, 1.0, 0.65,
          0.048, 0.074, 0.116, 0.20,
          0.34, 0.90, 0.82, b * 1.3
        );
        if (core0) {
          pushConduitArc(rl.x, rl.y, core0.x, core0.y, 0.30, 0.88, 0.82, 0.44, b * 0.9);
        }
      }
    }

    // R49: Living Player Avatar — scaled monolith + aspect-tinted mandala ring (0 new draw calls)
    if (engine.m25 && engine.m25.enabled && engine.m25.coop && engine.m25.coop.avAlive[0] === 1 && engine.m25.player) {
      const pl = engine.m25.player;
      const asp = Math.max(0, Math.min(4, engine.m25.coop.avAspect[0] | 0));
      const avCols = [
        [0.92, 0.74, 0.34], // 0: Quarry Sovereign
        [0.96, 0.42, 0.48], // 1: Vanguard Monolith
        [0.34, 0.88, 0.80], // 2: Wayfinder Engine
        [0.42, 0.86, 0.96], // 3: Nexus Loom
        [0.76, 0.62, 0.94]  // 4: Oracle Catalyst
      ];
      const ac = avCols[asp];
      this._surfacePosInto(pl.avX, pl.avY, 0.0003, sA);
      this._pushShadowOrScar(sA[0], sA[1], sA[2], coreScale * 1.12, sA[3], sA[4], sA[5], 0.48, 0, 0, 0, 3.1);
      this._pushMeshInst(
        REND_MESH_CORE,
        sA[0], sA[1], sA[2], coreScale * 0.68,
        sA[3], sA[4], sA[5], t * 0.14,
        0, 0, 1.0, 0.78,
        0.052, 0.068, 0.104, 0.36,
        ac[0], ac[1], ac[2], 1.7 + asp
      );
      this._surfacePosInto(pl.avX, pl.avY, 0.0003 + coreScale * 0.88, sB);
      this._pushMeshInst(
        REND_MESH_RING,
        sB[0], sB[1], sB[2], coreScale * 1.15,
        sB[3], sB[4], sB[5], t * gyroSpd * 1.15,
        0.34, -0.26, 1.0, 2.35,
        0.048, 0.068, 0.102, 0.38,
        ac[0], ac[1], ac[2], 2.1 + asp
      );
    }

    // R45: Visible Cognitive Propagation Waves radiating from Core + live Forward Relays (<= 16 ring instances, spherical-cap placement, 0 new draw calls)
    if (engine.m25 && engine.m25.enabled && engine.m25.presence && engine.bivouacs && engine.bivouacs.length > 0) {
      const pr = engine.m25.presence;
      const curTick = engine.m25.tick | 0;
      const wCnt = pr.wvCount[0] | 0;
      const reduced = Boolean(this.reducedMotion || engine.config?.reducedMotion);
      const maxEmitters = Math.min(4, engine.bivouacs.length);
      const dMaxSpan = Math.max(0.28, Math.min(1.25, (pr.docDMax[0] || 18) * 0.028));
      const rSurf = 1.012;
      let waveInstances = 0;
      for (let s = 0; s < wCnt && waveInstances < 16; s++) {
        const emitT = pr.wvEmit[s];
        const wT = pr.wvT[s] || 60;
        const age = curTick - emitT;
        if (age < 0 || age > wT) continue;
        let u = age / Math.max(1, wT);
        if (reduced) u = Math.round(u * 4) * 0.25;
        const theta = Math.min(1.35, 0.045 + u * dMaxSpan);
        const cTh = Math.cos(theta);
        const sTh = Math.sin(theta);
        const fade = Math.max(0.08, 1.0 - u * 0.88);
        const docRisk = ((pr.wvDoc[s] || 0) / 3) | 0;
        const wCol = docRisk === 2 ? [0.95, 0.56, 0.38] : (docRisk === 0 ? [0.38, 0.88, 0.82] : [0.46, 0.86, 0.98]);
        for (let b = 0; b < maxEmitters && waveInstances < 16; b++) {
          const em = engine.bivouacs[b];
          if (!em) continue;
          this._surfacePosInto(em.x, em.y, 0, sA);
          const ux = sA[3], uy = sA[4], uz = sA[5];
          const cr = rSurf * cTh;
          const ringRad = rSurf * sTh;
          this._pushMeshInst(
            REND_MESH_RING,
            ux * cr, uy * cr, uz * cr, ringRad,
            ux, uy, uz, 0,
            0, 0, 1.0, 2.0 + fade,
            0.04, 0.07, 0.11, fade * 0.65,
            wCol[0], wCol[1], wCol[2], s * 1.1 + b * 0.4
          );
          waveInstances++;
        }
      }
    }

    // Player Field Caches + 3D Supply Conduits to Nearest Relay/Core
    if (engine.caches) {
      for (let c = 0; c < engine.caches.length; c++) {
        const ca = engine.caches[c];
        const fill = Math.min(1, (ca.stored || 0) / Math.max(1, ca.cap || 120));
        this._surfacePosInto(ca.x, ca.y, 0.00025, sA);
        this._pushShadowOrScar(sA[0], sA[1], sA[2], coreScale * 0.78, sA[3], sA[4], sA[5], 0.38, 0, 0, 0, c * 0.9);
        this._pushMeshInst(
          REND_MESH_CACHE,
          sA[0], sA[1], sA[2], coreScale * 0.48,
          sA[3], sA[4], sA[5], c * 0.9,
          0, 0, 1.0, 0.45,
          0.048, 0.074, 0.116, fill * 0.70,
          0.94, 0.74, 0.30, c * 1.1
        );
        if (engine.bivouacs && engine.bivouacs.length > 0) {
          let bestB = engine.bivouacs[0], bestD = 1e9;
          for (let b = 0; b < engine.bivouacs.length; b++) {
            const bv = engine.bivouacs[b];
            const d = Math.hypot(bv.x - ca.x, bv.y - ca.y);
            if (d < bestD) { bestD = d; bestB = bv; }
          }
          if (bestD < 0.48) {
            pushConduitArc(ca.x, ca.y, bestB.x, bestB.y, 0.92, 0.74, 0.30, 0.34 + fill * 0.22, c * 1.4);
          }
        }
        // R26: Quarantine Smelter ring fill (0 new draw calls)
        if (ca.isQuarantine) {
          const qFrac = Math.min(1, (ca.qQueue || 0) / 64);
          _rendPushGeodesicRing(this, pushLine, ca.x, ca.y, 0.015, 0.0026, 18, false, 0.22, 0.92, 0.78, 0.55 + qFrac * 0.40, t * 0.6);
          if (qFrac > 0.01) {
            _rendPushGeodesicRing(this, pushLine, ca.x, ca.y, 0.015 * (0.55 + 0.45 * qFrac), 0.0030, 12, true, 0.88, 0.34, 0.82, 0.75, -t * 1.1);
          }
        }
      }
    }

    // Revealed Rival Cores, 3D Gyro Rings, Rival Relays & Rival Field Caches + Conduits
    if (engine.rivals) {
      for (let ri = 0; ri < engine.rivals.length; ri++) {
        const rv = engine.rivals[ri];
        if (!rv.alive) continue;
        const rRgb = hexToRgb01(rv.species?.rivalColor || TOKENS.rivalA);
        const coreRev = _rendIsRevealed(engine, rv.x, rv.y);
        const coreLive = coreRev && _rendIsLive(engine, rv.x, rv.y);

        if (coreRev) {
          const dim = coreLive ? 1.0 : 0.55;
          this._surfacePosInto(rv.x, rv.y, 0.00025, sA);
          this._pushShadowOrScar(sA[0], sA[1], sA[2], coreScale * 1.32, sA[3], sA[4], sA[5], 0.48 * dim, 0, 0, 0, rv.id || ri);
          this._pushMeshInst(
            REND_MESH_CORE,
            sA[0], sA[1], sA[2], coreScale * 0.76,
            sA[3], sA[4], sA[5], t * 0.06 + (rv.id || ri),
            0, 0, 1.0, 0.75,
            0.052 * dim, 0.068 * dim, 0.098 * dim, 0.15,
            rRgb[0] * dim, rRgb[1] * dim, rRgb[2] * dim, (rv.id || ri) * 1.3
          );
          // 2 Counter-Rotating 3D Gyroscope Rings on revealed Rival Core
          const rSpd = coreLive ? gyroSpd : 0.12;
          this._surfacePosInto(rv.x, rv.y, 0.00025 + coreScale * 0.88, sB);
          this._pushMeshInst(
            REND_MESH_RING,
            sB[0], sB[1], sB[2], coreScale * 1.00,
            sB[3], sB[4], sB[5], t * rSpd + ri,
            0.42, 0.22, 1.0, 0.7,
            0.06 * dim, 0.08 * dim, 0.12 * dim, 0.25,
            rRgb[0] * dim, rRgb[1] * dim, rRgb[2] * dim, ri * 1.7
          );
          this._surfacePosInto(rv.x, rv.y, 0.00025 + coreScale * 0.96, sB);
          this._pushMeshInst(
            REND_MESH_RING,
            sB[0], sB[1], sB[2], coreScale * 1.15,
            sB[3], sB[4], sB[5], -t * rSpd * 0.74 - ri,
            -0.36, 0.46, 1.0, 0.7,
            0.06 * dim, 0.08 * dim, 0.12 * dim, 0.25,
            Math.min(1, rRgb[0] * 1.15) * dim, Math.min(1, rRgb[1] * 1.15) * dim, Math.min(1, rRgb[2] * 1.15) * dim, ri * 2.5
          );
        }

        if (rv.relays) {
          for (let rb = 0; rb < rv.relays.length; rb++) {
            const rl = rv.relays[rb];
            if (!_rendIsRevealed(engine, rl.x, rl.y)) continue;
            const live = _rendIsLive(engine, rl.x, rl.y);
            const dim = live ? 1.0 : 0.55;
            this._surfacePosInto(rl.x, rl.y, 0.00025, sA);
            this._pushShadowOrScar(sA[0], sA[1], sA[2], coreScale * 0.88, sA[3], sA[4], sA[5], 0.38 * dim, 0, 0, 0, rb);
            this._pushMeshInst(
              REND_MESH_RELAY,
              sA[0], sA[1], sA[2], coreScale * 0.54,
              sA[3], sA[4], sA[5], (live ? t * 0.16 : 0.0) + rb,
              0, 0, 1.0, 0.55,
              0.052 * dim, 0.068 * dim, 0.098 * dim, 0.15,
              rRgb[0] * dim, rRgb[1] * dim, rRgb[2] * dim, rb * 1.5
            );
            if (coreRev) {
              pushConduitArc(rl.x, rl.y, rv.x, rv.y, rRgb[0], rRgb[1], rRgb[2], live ? 0.38 : 0.18, rb + ri);
            }
          }
        }

        if (rv.caches) {
          for (let rc = 0; rc < rv.caches.length; rc++) {
            const ca = rv.caches[rc];
            if (!_rendIsRevealed(engine, ca.x, ca.y)) continue;
            const live = _rendIsLive(engine, ca.x, ca.y);
            const dim = live ? 1.0 : 0.55;
            const fill = Math.min(1, (ca.stored || 0) / Math.max(1, ca.cap || 120));
            const cr = (rRgb[0] * 0.65 + 0.94 * 0.35) * dim;
            const cg = (rRgb[1] * 0.65 + 0.74 * 0.35) * dim;
            const cb = (rRgb[2] * 0.65 + 0.30 * 0.35) * dim;
            this._surfacePosInto(ca.x, ca.y, 0.00025, sA);
            this._pushShadowOrScar(sA[0], sA[1], sA[2], coreScale * 0.74, sA[3], sA[4], sA[5], 0.34 * dim, 0, 0, 0, rc);
            this._pushMeshInst(
              REND_MESH_CACHE,
              sA[0], sA[1], sA[2], coreScale * 0.46,
              sA[3], sA[4], sA[5], rc * 0.9 + ri,
              0, 0, 1.0, 0.40,
              0.052 * dim, 0.068 * dim, 0.098 * dim, fill * 0.60,
              cr, cg, cb, rc * 1.2
            );
            // Supply conduit to nearest revealed rival Relay or Core
            let tx = coreRev ? rv.x : null, ty = coreRev ? rv.y : null;
            let bestD = coreRev ? Math.hypot(rv.x - ca.x, rv.y - ca.y) : 1e9;
            if (rv.relays) {
              for (let rb = 0; rb < rv.relays.length; rb++) {
                const rl = rv.relays[rb];
                if (!_rendIsRevealed(engine, rl.x, rl.y)) continue;
                const d = Math.hypot(rl.x - ca.x, rl.y - ca.y);
                if (d < bestD) { bestD = d; tx = rl.x; ty = rl.y; }
              }
            }
            if (tx !== null && bestD < 0.48) {
              pushConduitArc(ca.x, ca.y, tx, ty, cr, cg, cb, live ? 0.32 : 0.16, rc + ri * 2);
            }
          }
        }
      }
    }

    // --- Probes: A5.3a single-draw PROBE_VS replaces 5 legacy probe buckets when m25SwarmActive (NEVER both!) ---
    const m25SwarmActive = Boolean(
      engine.m25 && engine.m25.enabled && GAME.m25x && GAME.m25x.realSwarm64k
      && engine.m25.swarm64k && engine.m25.swarm64k.activeCount > 0
    );
    const activeIds = engine._activeIds;
    const activeLen = engine._internal ? engine._internal.activeLen : (activeIds ? activeIds.length : 0);
    const useActiveIds = activeIds && activeLen > 0;
    const loopLen = m25SwarmActive ? 0 : (useActiveIds ? activeLen : engine.maxProbes);
    let repScaffoldsDrawn = 0;

    for (let idx = 0; idx < loopLen; idx++) {
      const i = useActiveIds ? activeIds[idx] : idx;
      if (!engine.alive[i]) continue;
      const fac = engine.faction[i];
      const isPlayer = fac === 0;
      const ipW = this.simInterp ? this.simInterp.at(engine, i) : null; // S1 render interpolation (src/live_loop.js)
      const pxW = ipW ? ipW[0] : engine.px[i], pyW = ipW ? ipW[1] : engine.py[i];
      // STRICT 3-state Fog gating: live enemy probes & Aberrations hidden in Collapsed Dim Memory!
      if (!isPlayer && !_rendIsLive(engine, pxW, pyW)) continue;

      const cat = engine.cat[i];
      const tier = Math.max(1, Math.min(5, engine.tier[i] || 1));
      const tierNorm = (tier - 1) * 0.25;
      const isSky = engine.isAerial && engine.isAerial[i] === 1;
      const isRep = engine.isReplete && engine.isReplete[i] === 1;
      const isAberr = engine.outcome[i] === OUT_ABERRATION || fac === 255;
      const isRev = engine.outcome[i] === OUT_REVELATION;
      const isMiracleProbe = mpPos && mpPos.idx === i;

      const altOff = isSky ? 0.014 : 0.00028 + (i % 7) * 0.00002;
      const tierScale = 1.0 + (tier - 1) * 0.10;
      const tierHeight = 1.0 + (tier - 1) * 0.08;

      let meshId = REND_MESH_COLLECTOR;
      let sMult = tierScale;
      let hScale = tierHeight;
      let hr = 0.048, hg = 0.074, hb = 0.116;

      if (cat === CAT_EXPLORER) {
        meshId = REND_MESH_EXPLORER;
        if (isSky) { sMult *= 1.15; hScale *= 0.72; }
      } else if (cat === CAT_LOGISTIC) {
        meshId = REND_MESH_LOGISTIC;
        sMult *= isRep ? 1.16 : 1.05;
        hScale *= 0.90;
      } else if (cat === CAT_ARCHITECT) {
        meshId = REND_MESH_LOGISTIC;
        sMult *= 1.02;
        hScale *= 1.34;
        hr = 0.056; hg = 0.088; hb = 0.140;
      } else if (cat === CAT_SOLDIER) {
        meshId = REND_MESH_SOLDIER;
        sMult *= 1.22;
      } else if (cat === CAT_DIRECTOR) {
        meshId = REND_MESH_DIRECTOR;
        sMult *= 1.40;
      }

      // Zero-allocation scalar RGB packing (eliminates 100k+ temporary array allocations per frame)
      let ar, ag, ab;
      if (isAberr) { ar = 0.98; ag = 0.28; ab = 0.44; }
      else if (isRev || isMiracleProbe) { ar = 0.98; ag = 0.80; ab = 0.30; }
      else if (!isPlayer) {
        const rRgb = hexToRgb01(engine.rivals && engine.rivals[fac - 1]?.species?.rivalColor || TOKENS.rivalA);
        ar = rRgb[0]; ag = rRgb[1]; ab = rRgb[2];
      }
      else if (isSky) { ar = 0.56; ag = 0.88; ab = 1.0; }
      else if (isRep) { ar = 0.98; ag = 0.78; ab = 0.30; }
      else if (cat === CAT_DIRECTOR) { ar = 0.96; ag = 0.78; ab = 0.36; }
      else if (cat === CAT_SOLDIER) { ar = 0.76; ag = 0.90; ab = 1.0; }
      else if (cat === CAT_EXPLORER) { ar = 0.40; ag = 0.92; ab = 1.0; }
      else if (cat === CAT_ARCHITECT) { ar = 0.26; ag = 0.96; ab = 0.80; }
      else { ar = 0.46; ag = 0.86; ab = 0.98; }

      let state = 0.0;

      // Cargo glow & Replete / Improvisation state boost (zero-alloc)
      if (engine.cargo && engine.cargo[i] > 0.4) {
        const ct = engine.cargoType ? engine.cargoType[i] : 0;
        let cr, cg, cb;
        if (ct === CARGO_ENERGY) { cr = 0.98; cg = 0.78; cb = 0.30; }
        else if (ct === CARGO_SALVAGE) { cr = 0.90; cg = 0.68; cb = 0.34; }
        else {
          const cRgb = REND_RES_RGB[ct] || REND_RES_RGB[0];
          cr = cRgb[0]; cg = cRgb[1]; cb = cRgb[2];
        }
        ar = ar * 0.42 + cr * 0.58;
        ag = ag * 0.42 + cg * 0.58;
        ab = ab * 0.42 + cb * 0.58;
        state = Math.max(state, 0.48);
      }
      if (engine.improvTimer && engine.improvTimer[i] > 0) {
        state = Math.max(state, 0.52);
      }
      // R25: Giant-Honeybee Shimmering Defense Wave brightness pulse (0 new draw calls)
      if (engine.m2 && engine.m2.swarm && engine.m2.swarm.shimT && (engine.totalTime - engine.m2.swarm.shimT[i]) <= 0.4) {
        ar = ar * 0.30 + 0.85 * 0.70;
        ag = ag * 0.30 + 0.98 * 0.70;
        ab = ab * 0.30 + 1.00 * 0.70;
        state = Math.max(state, 0.85);
      }

      // Senescence flicker (>78% lifespan -> negative state in -1..-0.01)
      if (engine.age && engine.maxAge && engine.maxAge[i] > 1) {
        const ageRatio = engine.age[i] / engine.maxAge[i];
        if (ageRatio > 0.78) {
          state = -Math.min(1.0, (ageRatio - 0.78) / 0.22);
        }
      }

      // Hover / Followed / Active Apex highlight overrides senescence rim
      if (isMiracleProbe) {
        state = 1.45;
      } else if (i === this.hoveredProbeIdx || i === this.followedProbeIdx) {
        state = 1.15;
      }

      const vx = engine.vx[i] || 0, vy = engine.vy[i] || 0;
      const yaw = (Math.abs(vx) + Math.abs(vy) > 1e-6) ? Math.atan2(-vx, vy) : (i * 0.7);
      const pitch = isSky ? 0.10 : 0.0;
      const roll = isSky ? Math.sin(t * 2.2 + i) * 0.24 : 0.0;
      const finalScale = probeScale * sMult;

      // Wave F2 (Fable 5.2): render-only smooth kinematic melee lunge/recoil arc (0 hash drift, 0 new draws)
      let drawPx = pxW, drawPy = pyW, drawPitch = pitch;
      if (engine.action && engine.action[i] === ACT_FIGHT && !this.reducedMotion) {
        const mPh = (t * 2.4 + i * 1.618034) % 6.283185;
        const sPh = Math.sin(mPh);
        const lunge = sPh > 0 ? (sPh * sPh * sPh * 0.0022) : -(sPh * sPh * 0.0007);
        drawPx = pxW + Math.sin(yaw) * lunge;
        drawPy = pyW + Math.cos(yaw) * lunge * 0.68;
        drawPitch = pitch + lunge * 52.0;
      }

      // Contact AO shadow (Sky-Scouts cast a wider softer elevated ground shadow)
      this._surfacePosInto(drawPx, drawPy, 0.00022, sB);
      this._pushShadowOrScar(
        sB[0], sB[1], sB[2],
        isSky ? finalScale * 1.55 : finalScale * 1.15,
        sB[3], sB[4], sB[5],
        isSky ? 0.24 : 0.44,
        0, 0, 0, yaw
      );

      this._surfacePosInto(drawPx, drawPy, altOff, sA);
      this._pushMeshInst(
        meshId,
        sA[0], sA[1], sA[2], finalScale,
        sA[3], sA[4], sA[5], yaw,
        drawPitch, roll, hScale, tierNorm,
        hr, hg, hb, state,
        ar, ag, ab, i * 0.73
      );

      // Floating 3D Containment Halo (Mesh 6) for MK-V, Apex (OUT_REVELATION), Director, or active Miracle probe
      if (tier >= 5 || isRev || cat === CAT_DIRECTOR || isMiracleProbe) {
        this._surfacePosInto(pxW, pyW, altOff + finalScale * 0.90, sB);
        const hr2 = (isMiracleProbe || isRev) ? 1.0 : ar;
        const hg2 = (isMiracleProbe || isRev) ? 0.84 : ag;
        const hb2 = (isMiracleProbe || isRev) ? 0.36 : ab;
        this._pushMeshInst(
          REND_MESH_RING,
          sB[0], sB[1], sB[2], finalScale * (isMiracleProbe ? 1.35 : 0.96),
          sB[3], sB[4], sB[5], t * (isMiracleProbe ? 2.4 : 1.1) + i,
          0.32, Math.sin(t * 1.3 + i) * 0.22, 0.85, 1.0,
          0.08, 0.10, 0.14, isMiracleProbe ? 1.25 : 0.45,
          hr2, hg2, hb2, i * 0.9
        );
      }

      // === TRUE 3D REPLICATION ASSEMBLY (BOTH Player AND Live-Visible Rivals!) ===
      if (engine.repChannel && engine.repChannel[i] > 0) {
        const u = Math.max(0.02, Math.min(1.0, engine.repChannel[i] / Math.max(0.4, (engine.repDuration && engine.repDuration[i]) || 2.2)));
        const cx = engine.repChildX ? engine.repChildX[i] : pxW;
        const cy = engine.repChildY ? engine.repChildY[i] : pyW;
        const pOut = engine.repPendingOut ? engine.repPendingOut[i] : OUT_NORMAL;
        const pCat = engine.repPendingCat ? engine.repPendingCat[i] : cat;
        const pTier = engine.repPendingTier ? Math.max(1, Math.min(5, engine.repPendingTier[i] || 1)) : tier;
        const rc = REND_OUTCOME_RGB[pOut] || REND_OUTCOME_RGB[0];

        const childMesh = pCat === CAT_EXPLORER ? REND_MESH_EXPLORER
          : (pCat === CAT_LOGISTIC || pCat === CAT_ARCHITECT) ? REND_MESH_LOGISTIC
          : pCat === CAT_SOLDIER ? REND_MESH_SOLDIER
          : pCat === CAT_DIRECTOR ? REND_MESH_DIRECTOR : REND_MESH_COLLECTOR;
        const childSMult = (pCat === CAT_DIRECTOR ? 1.40 : (pCat === CAT_SOLDIER ? 1.22 : (pCat === CAT_LOGISTIC ? 1.05 : 1.0))) * (1.0 + (pTier - 1) * 0.10);
        const childHBase = (pCat === CAT_ARCHITECT ? 1.34 : (pCat === CAT_LOGISTIC ? 0.90 : 1.0)) * (1.0 + (pTier - 1) * 0.08);
        const emergeScale = (0.10 + 0.90 * u) * probeScale * childSMult;
        const emergeH = (0.16 + 0.84 * u) * childHBase;

        // Growing grounded shadow + emerging 3D child probe mesh scaling 10% -> 100%
        this._surfacePosInto(cx, cy, 0.00024, sB);
        this._pushShadowOrScar(sB[0], sB[1], sB[2], emergeScale * 1.15, sB[3], sB[4], sB[5], 0.16 + 0.28 * u, 0, 0, 0, i);
        this._surfacePosInto(cx, cy, altOff, sB);
        this._pushMeshInst(
          childMesh,
          sB[0], sB[1], sB[2], emergeScale,
          sB[3], sB[4], sB[5], t * 1.6 + i,
          0, 0, emergeH, (pTier - 1) * 0.25,
          0.048, 0.074, 0.116, 0.72 + 0.50 * (1.0 - u),
          rc[0], rc[1], rc[2], i * 1.1
        );

        // Rotating 3D octahedral wireframe assembly scaffold + pulsing parent-to-child energy tether
        if (this.zoom < 0.48 && repScaffoldsDrawn < 220) {
          repScaffoldsDrawn++;
          const cux = sB[3], cuy = sB[4], cuz = sB[5];
          const rfx = Math.abs(cuy) < 0.92 ? 0 : 1, rfy = Math.abs(cuy) < 0.92 ? 1 : 0;
          let t1x = rfy * cuz, t1y = -rfx * cuz, t1z = rfx * cuy - rfy * cux;
          const l1 = Math.hypot(t1x, t1y, t1z) || 1;
          t1x /= l1; t1y /= l1; t1z /= l1;
          const t2x = cuy * t1z - cuz * t1y, t2y = cuz * t1x - cux * t1z, t2z = cux * t1y - cuy * t1x;

          const cageR = probeScale * childSMult * (1.30 - 0.18 * u);
          const cageH = probeScale * childSMult * 1.32;
          const rotSpd = pOut === OUT_ABERRATION ? 5.4 : (pOut === OUT_REVELATION ? 3.6 : (pOut === OUT_INSIGHT ? 2.6 : (pOut === OUT_ANOMALY ? 2.2 : 1.6)));
          const baseAng = t * rotSpd + i;
          const jitter = pOut === OUT_ABERRATION ? Math.sin(t * 29.0 + i) * cageR * 0.14 : 0.0;
          const cAl = 0.78 + 0.20 * Math.sin(t * 7.0 + i);

          const topX = sB[0] + cux * cageH, topY = sB[1] + cuy * cageH, topZ = sB[2] + cuz * cageH;
          const botX = sB[0] + cux * (cageH * 0.04), botY = sB[1] + cuy * (cageH * 0.04), botZ = sB[2] + cuz * (cageH * 0.04);
          const midH = cageH * 0.46;
          const eX = [0, 0, 0, 0], eY = [0, 0, 0, 0], eZ = [0, 0, 0, 0];
          for (let k = 0; k < 4; k++) {
            const a = baseAng + k * (Math.PI * 0.5);
            const ca = Math.cos(a) * (cageR + jitter), sa = Math.sin(a) * (cageR - jitter);
            eX[k] = sB[0] + cux * midH + t1x * ca + t2x * sa;
            eY[k] = sB[1] + cuy * midH + t1y * ca + t2y * sa;
            eZ[k] = sB[2] + cuz * midH + t1z * ca + t2z * sa;
          }
          for (let k = 0; k < 4; k++) {
            const kn = (k + 1) & 3;
            pushLine(eX[k], eY[k], eZ[k], eX[kn], eY[kn], eZ[kn], rc[0], rc[1], rc[2], cAl);
            pushLine(eX[k], eY[k], eZ[k], topX, topY, topZ, rc[0], rc[1], rc[2], cAl * 0.88);
            pushLine(eX[k], eY[k], eZ[k], botX, botY, botZ, rc[0], rc[1], rc[2], cAl * 0.75);
          }
          // Rising scan-plane square for Revelation / Insight outcomes
          if (pOut === OUT_REVELATION || pOut === OUT_INSIGHT) {
            const scanH = cageH * (0.12 + 0.78 * u);
            const scanR = cageR * (1.0 - Math.abs(u - 0.5) * 0.85);
            let px0 = 0, py0 = 0, pz0 = 0, fx0 = 0, fy0 = 0, fz0 = 0;
            for (let k = 0; k < 4; k++) {
              const a = -baseAng * 1.4 + k * (Math.PI * 0.5);
              const ca = Math.cos(a) * scanR, sa = Math.sin(a) * scanR;
              const sx = sB[0] + cux * scanH + t1x * ca + t2x * sa;
              const sy = sB[1] + cuy * scanH + t1y * ca + t2y * sa;
              const sz = sB[2] + cuz * scanH + t1z * ca + t2z * sa;
              if (k === 0) { fx0 = sx; fy0 = sy; fz0 = sz; }
              else pushLine(px0, py0, pz0, sx, sy, sz, rc[0], rc[1], rc[2], 0.95);
              px0 = sx; py0 = sy; pz0 = sz;
            }
            pushLine(px0, py0, pz0, fx0, fy0, fz0, rc[0], rc[1], rc[2], 0.95);
          }

          // Pulsing arched parent -> child energy tether
          const pH = probeScale * 0.58;
          const parX = sA[0] + sA[3] * pH, parY = sA[1] + sA[4] * pH, parZ = sA[2] + sA[5] * pH;
          const chX  = sB[0] + cux * (cageH * 0.62), chY = sB[1] + cuy * (cageH * 0.62), chZ = sB[2] + cuz * (cageH * 0.62);
          const midX = (parX + chX) * 0.5 + cux * (probeScale * 0.55);
          const midY = (parY + chY) * 0.5 + cuy * (probeScale * 0.55);
          const midZ = (parZ + chZ) * 0.5 + cuz * (probeScale * 0.55);
          const tAl = 0.62 + 0.36 * Math.sin(t * 9.0 + i);
          pushLine(parX, parY, parZ, midX, midY, midZ, rc[0], rc[1], rc[2], tAl);
          pushLine(midX, midY, midZ, chX, chY, chZ, rc[0], rc[1], rc[2], tAl);
        }
      }

      // Per-probe Harvest, Siphon, Living Chains & Tandem Filaments (gated inside live loop!)
      if (engine.phase === 'accumulation' && this.zoom < 0.48) {
        const act = engine.action ? engine.action[i] : 0;
        const contactMaxD = (engine.m25 && engine.m25.enabled) ? 0.0045 : 0.014;
        if (act === ACT_HARVEST && engine.targetNode && engine.targetNode[i] >= 0) {
          const nd = engine.nodes[engine.targetNode[i]];
          if (nd && nd.amount > 0.1 && Math.hypot(nd.x - pxW, nd.y - pyW) <= contactMaxD) {
            const p1 = this._surfacePos(pxW, pyW, altOff + probeScale * 0.45);
            const p2 = this._surfacePos(nd.x, nd.y, 0.0012);
            pushLine(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], 0.28, 0.86, 0.76, 0.75);
          }
        } else if (act === ACT_SIPHON && engine.targetVent && engine.targetVent[i] >= 0) {
          const vt = engine.vents[engine.targetVent[i]];
          if (vt && Math.hypot(vt.x - pxW, vt.y - pyW) <= contactMaxD) {
            const p1 = this._surfacePos(pxW, pyW, altOff + probeScale * 0.45);
            const p2 = this._surfacePos(vt.x, vt.y, 0.0012);
            pushLine(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], 0.98, 0.78, 0.28, 0.80);
          }
        }
        if (isPlayer && engine.chainPrev && engine.chainPrev[i] >= 0) {
          const cpIdx = engine.chainPrev[i];
          if (engine.alive[cpIdx]) {
            const p1 = this._surfacePos(pxW, pyW, altOff + probeScale * 0.32);
            const q2 = this.simInterp ? this.simInterp.at(engine, cpIdx) : null;
            const p2 = this._surfacePos(q2 ? q2[0] : engine.px[cpIdx], q2 ? q2[1] : engine.py[cpIdx], altOff + probeScale * 0.32);
            pushLine(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], 0.24, 0.88, 0.78, 0.72);
          }
        }
        if (isPlayer && engine.tandemLeader && engine.tandemLeader[i] >= 0) {
          const tlIdx = engine.tandemLeader[i];
          if (engine.alive[tlIdx]) {
            const p1 = this._surfacePos(pxW, pyW, altOff + probeScale * 0.32);
            const q2 = this.simInterp ? this.simInterp.at(engine, tlIdx) : null;
            const p2 = this._surfacePos(q2 ? q2[0] : engine.px[tlIdx], q2 ? q2[1] : engine.py[tlIdx], altOff + probeScale * 0.32);
            pushLine(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], 0.50, 0.82, 0.98, 0.42);
          }
        }
      }
    }

    // --- A5.3c Visual: R55 Living Probe Chains + Orbital Trophallaxis + Pilobolus Whip-Sling (0 new draws!) ---
    if (engine.m25 && engine.m25.enabled && engine.m25.chains && engine.m25.swarm64k) {
      const ch = engine.m25.chains;
      const pool = engine.m25.swarm64k;
      const vf = pool.vboFloat;
      const maxChains = ch.active ? ch.active.length : 0;
      const maxLinks = 192;
      for (let c = 0; c < maxChains; c++) {
        if (!ch.active[c]) continue;
        const cnt = ch.linkCount[c] || 0;
        if (cnt <= 0) continue;
        const fac = ch.faction[c] & 15;
        const hO = fac * 3;
        const cr = this._uHivePalBuf[hO] || 0.49;
        const cg = this._uHivePalBuf[hO + 1] || 0.83;
        const cb = this._uHivePalBuf[hO + 2] || 0.99;

        // Anchor collar ring at surface anchor (Mesh 6: REND_MESH_RING)
        this._surfacePosInto(ch.anchorX[c], ch.anchorY[c], 0.0022, sA);
        this._pushMeshInst(
          REND_MESH_RING,
          sA[0], sA[1], sA[2], probeScale * 1.9,
          sA[3], sA[4], sA[5], t * 0.9 + c,
          0.0, 0.0, 0.9, 0.8,
          0.06, 0.09, 0.14, 0.55,
          cr, cg, cb, c * 1.1
        );

        // Helical tether filaments + Orbital Trophallaxis packet highlight in Line batch #19
        const base = c * maxLinks;
        const pLink = ch.packetLink ? ch.packetLink[c] : -1;
        const pTier = ch.packetTier ? ch.packetTier[c] : 0;
        const pRgb = pTier >= 2 ? [0.98, 0.80, 0.30] : (pTier === 1 ? [0.76, 0.54, 0.94] : [0.46, 0.92, 1.0]);
        let prevX = 0, prevY = 0, prevZ = 0, hasPrev = false;
        let topIdx = -1;
        for (let k = 0; k < cnt && k < maxLinks; k++) {
          const pIdx = ch.linkProbes[base + k];
          if (pIdx < 0 || pIdx >= pool.activeCount) { hasPrev = false; continue; }
          const po = pIdx << 2;
          const lx = vf[po], ly = vf[po + 1], lAlt = Math.max(0.0025, vf[po + 2]);
          this._surfacePosInto(lx, ly, lAlt, sB);
          topIdx = pIdx;
          if (hasPrev) {
            const isPkt = (k === pLink || k - 1 === pLink);
            pushLine(
              prevX, prevY, prevZ, sB[0], sB[1], sB[2],
              isPkt ? pRgb[0] : cr, isPkt ? pRgb[1] : cg, isPkt ? pRgb[2] : cb,
              isPkt ? 0.98 : 0.72
            );
          }
          prevX = sB[0]; prevY = sB[1]; prevZ = sB[2];
          hasPrev = true;
        }

        // Top counterweight astrolabe & Pilobolus Whip-Sling golden charge halo
        if (topIdx >= 0) {
          const to = topIdx << 2;
          const tx = vf[to], ty = vf[to + 1], tAlt = Math.max(0.004, vf[to + 2]);
          this._surfacePosInto(tx, ty, tAlt, sA);
          const charging = ch.slingCharging && ch.slingCharging[c] === 1;
          const chargeU = charging ? Math.min(1.0, (ch.slingChargeT[c] || 0) / 3.0) : 0.0;
          this._pushMeshInst(
            REND_MESH_RING,
            sA[0], sA[1], sA[2], probeScale * (charging ? (2.2 + chargeU * 1.4) : 1.5),
            sA[3], sA[4], sA[5], ((engine.config?.reducedMotion || this.m25ux.reducedMotion) ? 0 : -t * (charging ? 4.2 : 1.4)) + c, // A42: static sling ring
            0.35, 0.20, 0.9, 1.0,
            0.08, 0.10, 0.14, charging ? (0.85 + 0.55 * chargeU) : 0.48,
            charging ? 1.0 : cr, charging ? 0.84 : cg, charging ? 0.34 : cb, c * 2.3
          );
        }
      }

      // Pilobolus Whip-Sling ballistic launch wake streaks in Line batch #19
      const balCnt = ch.balCount || 0;
      for (let b = 0; b < balCnt; b++) {
        const bp = ch.balProbe[b];
        if (bp < 0 || bp >= pool.activeCount) continue;
        const bo = bp << 2;
        const bx = vf[bo], by = vf[bo + 1], bAlt = Math.max(0.004, ch.balAlt ? ch.balAlt[b] : vf[bo + 2]);
        const pHead = this._surfacePos(bx, by, bAlt);
        const pTail = this._surfacePos(bx, by, Math.max(0.002, bAlt - 0.012));
        pushLine(pTail[0], pTail[1], pTail[2], pHead[0], pHead[1], pHead[2], 1.0, 0.86, 0.42, 0.92);
      }
    }

    // --- Salvage Wrecks (Mesh 11) & Floating Spinning Octahedral Black-Box Beacons (Mesh 12) ---
    if (engine.wrecks && engine.wrecks.length > 0 && this.zoom < 0.65) {
      for (let wi = 0; wi < engine.wrecks.length; wi++) {
        const wr = engine.wrecks[wi];
        if (!_rendIsRevealed(engine, wr.x, wr.y)) continue;
        const dim = _rendIsLive(engine, wr.x, wr.y) ? 1.0 : 0.62;
        this._surfacePosInto(wr.x, wr.y, 0.00024, sA);
        this._pushShadowOrScar(sA[0], sA[1], sA[2], probeScale * 1.35, sA[3], sA[4], sA[5], 0.36 * dim, 0, 0, 0, wi);
        const corrF = Math.min(1, (wr.corrupt || 0) / 255);
        const wrR = (0.88 * (1 - corrF) + 0.92 * corrF) * dim;
        const wrG = (0.68 * (1 - corrF) + 0.26 * corrF) * dim;
        const wrB = (0.34 * (1 - corrF) + 0.78 * corrF) * dim;
        this._pushMeshInst(
          REND_MESH_WRECK,
          sA[0], sA[1], sA[2], probeScale * 1.18,
          sA[3], sA[4], sA[5], (wr.id || wi) * 1.1,
          0.32, -0.26, 0.90, 0.2,
          0.052 * dim, 0.062 * dim, 0.078 * dim, corrF * 0.65,
          wrR, wrG, wrB, wi * 1.5
        );
      }
    }

    if (engine.blackBoxes && engine.blackBoxes.length > 0) {
      for (let bi = 0; bi < engine.blackBoxes.length; bi++) {
        const bb = engine.blackBoxes[bi];
        if (!_rendIsRevealed(engine, bb.x, bb.y)) continue;
        const bobAlt = 0.0032 + Math.sin(t * 3.0 + bi) * 0.0007;
        this._surfacePosInto(bb.x, bb.y, 0.00024, sB);
        this._pushShadowOrScar(sB[0], sB[1], sB[2], probeScale * 1.25, sB[3], sB[4], sB[5], 0.30, 0, 0, 0, bi);
        this._surfacePosInto(bb.x, bb.y, bobAlt, sA);
        this._pushMeshInst(
          REND_MESH_BLACKBOX,
          sA[0], sA[1], sA[2], probeScale * 1.40,
          sA[3], sA[4], sA[5], t * 1.4 + bi,
          0.22, 0.12, 1.0, 0.85,
          0.055, 0.082, 0.125, 0.55,
          0.98, 0.78, 0.30, bi * 1.3
        );
        // Subtle pulsing archival halo ring around Black-Box Beacon
        this._pushMeshInst(
          REND_MESH_RING,
          sA[0], sA[1], sA[2], probeScale * 1.65,
          sA[3], sA[4], sA[5], -t * 1.2 + bi,
          0.48, -0.28, 0.75, 0.85,
          0.06, 0.09, 0.14, 0.45,
          0.36, 0.90, 0.82, bi * 2.1
        );
      }
    }

    // --- R19 Weather: Tectonic Quake Shockwaves + Local Ion/Dust Storms ---
    if (quake && (_rendIsRevealed(engine, quake.x, quake.y) || this.zoom >= 0.48)) {
      const w1 = ((t * 0.55) % 1.0) * quake.r;
      const w2 = (((t * 0.55) + 0.5) % 1.0) * quake.r;
      _rendPushGeodesicRing(this, pushLine, quake.x, quake.y, Math.max(0.006, w1), 0.0026, 28, false, 0.98, 0.56, 0.22, (1.0 - w1 / quake.r) * 0.88 * quake.intensity, t * 0.2);
      _rendPushGeodesicRing(this, pushLine, quake.x, quake.y, Math.max(0.006, w2), 0.0026, 28, false, 1.0, 0.44, 0.16, (1.0 - w2 / quake.r) * 0.78 * quake.intensity, -t * 0.2);
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047 + quake.x * 11.0;
        const rLen = quake.r * (0.45 + 0.35 * Math.sin(k * 2.3 + t * 3.0));
        const p0 = this._surfacePos(quake.x, quake.y, 0.0022);
        const p1 = this._surfacePos(quake.x + Math.cos(a) * rLen, quake.y + Math.sin(a) * rLen * 0.86, 0.0022);
        pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 1.0, 0.62, 0.24, 0.80 * quake.intensity);
      }
      for (let k = 0; k < 4; k++) {
        const u = (t * 0.62 + k * 0.25) % 1.0;
        const a = k * 1.57 + t;
        const ex = quake.x + Math.cos(a) * quake.r * 0.22;
        const ey = quake.y + Math.sin(a) * quake.r * 0.18;
        const p0 = this._surfacePos(ex, ey, 0.002 + u * 0.014);
        const p1 = this._surfacePos(ex, ey, 0.006 + u * 0.016);
        pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 1.0, 0.68, 0.24, Math.sin(u * Math.PI) * 0.90 * quake.intensity);
      }
    }

    const lStorm = engine.weather && engine.weather.localStorm;
    if (lStorm && lStorm.active && (_rendIsRevealed(engine, lStorm.x, lStorm.y) || this.zoom >= 0.45)) {
      const isIon = lStorm.kind === 'ion';
      const sRgb = isIon ? [0.46, 0.80, 1.0] : [0.84, 0.66, 0.42];
      const sr = lStorm.r || 0.12;
      _rendPushGeodesicRing(this, pushLine, lStorm.x, lStorm.y, sr * 0.95, 0.008, 28, true, sRgb[0], sRgb[1], sRgb[2], 0.62, t * 0.65);
      _rendPushGeodesicRing(this, pushLine, lStorm.x, lStorm.y, sr * 0.56, 0.014, 22, true, sRgb[0], sRgb[1], sRgb[2], 0.48, -t * 0.45);
      for (let k = 0; k < 10; k++) {
        const a0 = t * 1.4 + k * (REND_TWO_PI / 10);
        const a1 = a0 + 0.34;
        const rad = sr * (0.35 + (k % 3) * 0.24);
        const p0 = this._surfacePos(lStorm.x + Math.cos(a0) * rad, lStorm.y + Math.sin(a0) * rad * 0.86, 0.011);
        const p1 = this._surfacePos(lStorm.x + Math.cos(a1) * rad, lStorm.y + Math.sin(a1) * rad * 0.86, 0.011);
        pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], sRgb[0], sRgb[1], sRgb[2], 0.52);
      }
      if (isIon && Math.sin(t * 17.0 + lStorm.x * 30.0) > 0.72) {
        for (let k = 0; k < 2; k++) {
          const a = t * 3.1 + k * 2.6;
          const bx = lStorm.x + Math.cos(a) * sr * 0.35;
          const by = lStorm.y + Math.sin(a) * sr * 0.30;
          const p0 = this._surfacePos(bx, by, 0.015);
          const p1 = this._surfacePos(bx, by, 0.001);
          pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.75, 0.94, 1.0, 0.92);
        }
      }
    }

    // Wave A4: Planetary Mass-Driver Ring orbital ring (reuses existing 3D line batch -> 0 new GPU draw calls)
    const mdRing = engine.m2?.convergence?.massDriverRing;
    if (mdRing && mdRing.built && !mdRing.destroyed) {
      const ringSab = engine.convergenceState === 'sabotage' && engine.convergenceRoute === 'metabolic';
      const pulse = ringSab ? (0.55 + 0.45 * Math.sin(t * 7.0)) : 1.0;
      _rendPushGeodesicRing(
        this, pushLine, mdRing.x, mdRing.y, 0.068, 0.0065, 36, false,
        ringSab ? 0.96 : 0.88, ringSab ? 0.34 : 0.76, ringSab ? 0.38 : 0.36, 0.82 * pulse, t * 0.22
      );
    }

    // --- Tactical Lenses in 3D Lines: Territory (`T`), Attention (`A`), Resources (`R`) ---
    if (this._lensTerritoryFade > 0.01 && core0) {
      const tF = this._lensTerritoryFade;
      const pRad = typeof engine.getTerritoryRadius === 'function'
        ? engine.getTerritoryRadius(0, false)
        : Math.min(0.42, 0.075 + Math.sqrt(Math.max(1, engine.playerProbeCount || 1)) * 0.0085);
      _rendPushGeodesicRing(this, pushLine, core0.x, core0.y, pRad, 0.0022, 36, true, 0.35, 0.84, 0.96, 0.78 * tF, t * 0.08);
      const cogSab = engine.convergenceState === 'sabotage' && engine.convergenceRoute === 'cognitive';
      const cogPulse = cogSab ? (0.55 + 0.45 * Math.sin(t * 7.0)) : 1.0;
      for (let b = 1; b < engine.bivouacs.length; b++) {
        _rendPushGeodesicRing(
          this, pushLine, engine.bivouacs[b].x, engine.bivouacs[b].y, 0.048, 0.0020, 20, false,
          cogSab ? 0.96 : 0.34, cogSab ? 0.34 : 0.90, cogSab ? 0.38 : 0.82, (cogSab ? 0.78 * cogPulse : 0.48) * tF, 0
        );
      }
      if (engine.rivals) {
        for (let ri = 0; ri < engine.rivals.length; ri++) {
          const rv = engine.rivals[ri];
          if (!rv.alive || !_rendIsRevealed(engine, rv.x, rv.y)) continue;
          const isLive = _rendIsLive(engine, rv.x, rv.y);
          // M9: Use lastSeen snapshot radius when in Dim Memory (zero live-state leak!)
          const rRad = typeof engine.getTerritoryRadius === 'function'
            ? engine.getTerritoryRadius(rv.id, !isLive)
            : 0.085;
          const rRgb = hexToRgb01(rv.species?.rivalColor || TOKENS.rivalA);
          _rendPushGeodesicRing(this, pushLine, rv.x, rv.y, rRad, 0.0022, 32, true, rRgb[0], rRgb[1], rRgb[2], (isLive ? 0.74 : 0.38) * tF, -t * 0.06);
          if (rv.relays) {
            for (let rb = 0; rb < rv.relays.length; rb++) {
              const rl = rv.relays[rb];
              if (!_rendIsRevealed(engine, rl.x, rl.y)) continue;
              _rendPushGeodesicRing(this, pushLine, rl.x, rl.y, 0.042, 0.0020, 16, false, rRgb[0], rRgb[1], rRgb[2], (isLive ? 0.46 : 0.24) * tF, 0);
            }
          }
          // M9: Contested frontline bar drawn ONLY at centroid of active live-visible conflicts between the two factions
          if (engine.conflicts && engine.conflicts.length > 0) {
            let fxSum = 0, fySum = 0, fCnt = 0;
            const midX = (rv.x + core0.x) * 0.5, midY = (rv.y + core0.y) * 0.5;
            for (let ci = 0; ci < engine.conflicts.length; ci++) {
              const cf = engine.conflicts[ci];
              if (!_rendIsLive(engine, cf.x, cf.y)) continue;
              const matchFac = (cf.facA === 0 && cf.facB === rv.id) || (cf.facB === 0 && cf.facA === rv.id);
              const nearCorridor = cf.facA === undefined && Math.hypot(cf.x - midX, cf.y - midY) < 0.22;
              if (matchFac || nearCorridor) {
                fxSum += cf.x; fySum += cf.y; fCnt++;
              }
            }
            if (fCnt > 0) {
              const cx = fxSum / fCnt, cy = fySum / fCnt;
              const dx = rv.x - core0.x, dy = rv.y - core0.y;
              const dl = Math.hypot(dx, dy) || 1;
              const px = -dy / dl * 0.048, py = dx / dl * 0.048;
              const f0 = this._surfacePos(cx - px, cy - py, 0.0045);
              const f1 = this._surfacePos(cx + px, cy + py, 0.0045);
              pushLine(f0[0], f0[1], f0[2], f1[0], f1[1], f1[2], 0.98, 0.46, 0.42, (0.70 + 0.25 * Math.sin(t * 5.0)) * tF);
            }
          }
        }
      }
      // Revealed Basalt Ridges / Choke Walls
      if (engine.ridges) {
        for (let rgi = 0; rgi < engine.ridges.length; rgi++) {
          const rg = engine.ridges[rgi];
          const rxM = (rg.x1 + rg.x2) * 0.5, ryM = (rg.y1 + rg.y2) * 0.5;
          if (!_rendIsRevealed(engine, rxM, ryM)) continue;
          const p0 = this._surfacePos(rg.x1, rg.y1, 0.0055);
          const p1 = this._surfacePos(rg.x2, rg.y2, 0.0055);
          pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.88, 0.64, 0.34, 0.68 * tF);
          const dx = rg.x2 - rg.x1, dy = rg.y2 - rg.y1;
          const dl = Math.hypot(dx, dy) || 1;
          const w = (rg.width || 0.02) * 0.7;
          const nx = -dy / dl * w, ny = dx / dl * w;
          for (let tk = 1; tk <= 3; tk++) {
            const f = tk * 0.25;
            const tx = rg.x1 + dx * f, ty = rg.y1 + dy * f;
            const c0 = this._surfacePos(tx - nx, ty - ny, 0.0045);
            const c1 = this._surfacePos(tx + nx, ty + ny, 0.0045);
            pushLine(c0[0], c0[1], c0[2], c1[0], c1[1], c1[2], 0.88, 0.64, 0.34, 0.48 * tF);
          }
        }
      }
    }

    if (this._lensAttentionFade > 0.01) {
      const aF = this._lensAttentionFade;
      if (engine.pings) {
        for (let pi = 0; pi < engine.pings.length; pi++) {
          const p = engine.pings[pi];
          const rgb = hexToRgb01(p.color || TOKENS.nevenite);
          // M9: Authoritative sim pull radius (matches geodesic sim check 1:1!)
          const pullR = typeof engine.getPingPullRadius === 'function'
            ? engine.getPingPullRadius(p)
            : ((GAME.delegation && GAME.delegation.pingRadius) || 0.22);
          const focus = Math.max(0.05, 1.0 - (p.delegation || 0));
          _rendPushGeodesicRing(this, pushLine, p.x, p.y, pullR, 0.0024, 32, true, rgb[0], rgb[1], rgb[2], 0.72 * aF, t * 0.25);
          _rendPushGeodesicRing(this, pushLine, p.x, p.y, pullR * focus, 0.0032, 24, false, rgb[0], rgb[1], rgb[2], 0.92 * aF, -t * 0.35);
          const pTop = this._surfacePos(p.x, p.y, 0.024 + (p.tierIdx || 0) * 0.014);
          for (let pk = 0; pk < 3; pk++) {
            const u = (t * 0.9 + pk * 0.333 + pi * 0.2) % 1.0;
            const u2 = Math.min(1.0, u + 0.08);
            const ax0 = core3[0] * (1 - u) + pTop[0] * u;
            const ay0 = core3[1] * (1 - u) + pTop[1] * u;
            const az0 = core3[2] * (1 - u) + pTop[2] * u;
            const ax1 = core3[0] * (1 - u2) + pTop[0] * u2;
            const ay1 = core3[1] * (1 - u2) + pTop[1] * u2;
            const az1 = core3[2] * (1 - u2) + pTop[2] * u2;
            pushLine(ax0, ay0, az0, ax1, ay1, az1, rgb[0], rgb[1], rgb[2], 0.92 * aF);
          }
        }
      }
      // Director Stabilization Auras
      const dIds = engine._directorIds || [];
      const dRad = Math.min(0.45, (engine.mods && engine.mods.directorRadius) || (GAME.synergy && GAME.synergy.directorAuraRadius) || 0.18);
      let dShown = 0;
      for (let k = 0; k < dIds.length && dShown < 12; k++) {
        const di = dIds[k];
        if (!engine.alive[di] || engine.faction[di] !== 0) continue;
        dShown++;
        const dip = this.simInterp ? this.simInterp.at(engine, di) : null;
        const dx = dip ? dip[0] : engine.px[di];
        const dy = dip ? dip[1] : engine.py[di];
        _rendPushGeodesicRing(this, pushLine, dx, dy, dRad, 0.0022, 20, true, 0.96, 0.78, 0.36, 0.44 * aF, t * 0.3);
        _rendPushGeodesicRing(this, pushLine, dx, dy, 0.024, 0.0028, 12, false, 0.35, 0.90, 0.84, 0.78 * aF, -t * 0.4);
      }
    }

    // R23 Probe Mills, Vortex Lures & R25 Thermal Sink Ball rings (0 new draw calls, reusing gl.LINES ring batch)
    const swRend = engine.m2 && engine.m2.swarm;
    let drewAnyMill = false;
    if (swRend) {
      const mul = this.lensAttention ? 1.0 : 0.76;
      for (let m = 0; m < swRend.millPoolSize; m++) {
        if (!swRend.millActive[m]) continue;
        const mcx = swRend.millCx[m], mcy = swRend.millCy[m], mr = swRend.millR[m] || 0.016;
        if (!_rendIsRevealed(engine, mcx, mcy)) continue;
        drewAnyMill = true;
        if (swRend.millLureOwner[m] >= 0) {
          // Vortex Lure: counter-rotating cyan/violet ring
          _rendPushGeodesicRing(this, pushLine, mcx, mcy, mr, 0.0032, 24, true, 0.28, 0.90, 0.98, 0.85 * mul, t * 2.4);
          _rendPushGeodesicRing(this, pushLine, mcx, mcy, mr * 0.58, 0.0036, 16, true, 0.68, 0.45, 0.96, 0.72 * mul, -t * 3.1);
        } else {
          // Natural Probe Mill: counter-rotating crimson/amber ring
          _rendPushGeodesicRing(this, pushLine, mcx, mcy, mr, 0.0032, 20, true, 0.98, 0.38, 0.48, 0.85 * mul, t * 2.8);
          _rendPushGeodesicRing(this, pushLine, mcx, mcy, mr * 0.58, 0.0036, 14, true, 0.98, 0.62, 0.32, 0.75 * mul, -t * 3.4);
        }
      }
      for (let s = 0; s < swRend.sinkPoolSize; s++) {
        if (!swRend.sinkActive[s]) continue;
        const scx = swRend.sinkCx[s], scy = swRend.sinkCy[s];
        if (!_rendIsRevealed(engine, scx, scy)) continue;
        const h = Math.max(0, Math.min(1, swRend.sinkHeat[s]));
        _rendPushGeodesicRing(this, pushLine, scx, scy, 0.018 + 0.006 * h, 0.0034, 18, false, 1.0, 0.48 + 0.48 * h, 0.14 + 0.70 * h, 0.88, t * 4.0);
      }
    }
    if (!drewAnyMill && engine.antMill && ((engine.antMill.ttl ?? engine.antMill.timer ?? 0) > 0)) {
      const am = engine.antMill;
      const mul = this.lensAttention ? 1.0 : 0.72;
      _rendPushGeodesicRing(this, pushLine, am.x, am.y, am.r || 0.05, 0.0032, 24, true, 0.98, 0.38, 0.48, 0.85 * mul, t * 2.8);
      _rendPushGeodesicRing(this, pushLine, am.x, am.y, (am.r || 0.05) * 0.58, 0.0036, 16, true, 0.98, 0.62, 0.32, 0.75 * mul, -t * 3.4);
    }
    if (engine.quorumBeacon && ((engine.quorumBeacon.timer ?? engine.quorumBeacon.ttl ?? 0) > 0)) {
      const qb = engine.quorumBeacon;
      const mul = this.lensAttention ? 1.0 : 0.75;
      _rendPushGeodesicRing(this, pushLine, qb.x, qb.y, 0.022, 0.0032, 16, false, 0.46, 0.86, 0.98, 0.88 * mul, t * 1.4);
      const qNode = qb.targetNode >= 0 && engine.nodes ? engine.nodes[qb.targetNode] : null;
      if (qNode) {
        const p0 = this._surfacePos(qb.x, qb.y, 0.0034);
        const p1 = this._surfacePos(qNode.x, qNode.y, 0.0034);
        pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.46, 0.86, 0.98, 0.70 * mul);
      }
    }

    if (this._lensResourcesFade > 0.01) {
      const rF = this._lensResourcesFade;
      if (engine.nodes) {
        for (let i = 0; i < engine.nodes.length; i++) {
          const nd = engine.nodes[i];
          if (nd.amount <= 0.1 || !_rendIsRevealed(engine, nd.x, nd.y)) continue;
          const rgb = REND_RES_RGB[nd.tier] || REND_RES_RGB[0];
          const p0 = this._surfacePos(nd.x, nd.y, 0.001);
          const p1 = this._surfacePos(nd.x, nd.y, 0.008 + (nd.tier || 0) * 0.0055);
          pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], rgb[0], rgb[1], rgb[2], (0.72 + (nd.tier || 0) * 0.06) * rF);
          if ((nd.tier || 0) >= 2) {
            _rendPushGeodesicRing(this, pushLine, nd.x, nd.y, 0.014 + nd.tier * 0.004, 0.0018, 12, false, rgb[0], rgb[1], rgb[2], 0.80 * rF, 0);
          }
        }
      }
      if (engine.vents) {
        for (let v = 0; v < engine.vents.length; v++) {
          const vt = engine.vents[v];
          if (!_rendIsRevealed(engine, vt.x, vt.y)) continue;
          const p0 = this._surfacePos(vt.x, vt.y, 0.001);
          const p1 = this._surfacePos(vt.x, vt.y, 0.014);
          pushLine(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], 0.98, 0.78, 0.28, 0.85 * rF);
          _rendPushGeodesicRing(this, pushLine, vt.x, vt.y, 0.015, 0.0018, 6, false, 0.98, 0.78, 0.28, 0.78 * rF, 0);
        }
      }
      if (engine.orbitalNodes && engine.orbitalNodes.length > 0) {
        const m25OrbL = Boolean(engine.m25 && engine.m25.enabled && GAME.m25x && GAME.m25x.orbitalCone);
        for (let oi = 0; oi < engine.orbitalNodes.length; oi++) {
          const nd = engine.orbitalNodes[oi];
          if ((nd.amount !== undefined ? nd.amount : 1) <= 0.1) continue;
          const unlocked = (!nd.isNearOrbit && Boolean(engine.lowOrbitUnlocked)) ||
                           (nd.isNearOrbit && Boolean(engine.nearOrbitUnlocked));
          if (m25OrbL && !unlocked) continue; // R59/E62: zero orbital track lines before unlock
          if (!unlocked && this.zoom < 0.55) continue;
          const rgb = REND_RES_RGB[nd.tier] || REND_RES_RGB[4];
          const basePhi = (nd.angle || 0) + this._orbDriftTime * (nd.speed || (nd.isNearOrbit ? 0.045 : 0.085));
          for (let s = -4; s < 4; s++) {
            const pA = _rendOrbitalPos(nd, 0, basePhi + s * 0.12);
            const pB = _rendOrbitalPos(nd, 0, basePhi + (s + 1) * 0.12);
            pushLine(
              pA[0], pA[1], pA[2],
              pB[0], pB[1], pB[2],
              rgb[0], rgb[1], rgb[2], (unlocked ? 0.56 : 0.24) * rF
            );
          }
        }
      }
    }

    // --- Combat & FX Queues (STRICT 3-State Fog Gating + R64 Clean FX when M2.5 enabled!) ---
    const cleanFx = Boolean(engine.m25 && engine.m25.enabled);
    if (engine.fxShots) {
      for (let k = 0; k < engine.fxShots.length; k++) {
        const sh = engine.fxShots[k];
        if (!_rendIsLive(engine, sh.x1, sh.y1) && !_rendIsLive(engine, sh.x2, sh.y2)) continue;
        const rgb = hexToRgb01(sh.color || TOKENS.threat);
        if (cleanFx) {
          // R64: Animated tapered tracer bolts clamped to <= 0.018 max length
          let dx = sh.x2 - sh.x1, dy = sh.y2 - sh.y1;
          const dist = Math.hypot(dx, dy);
          const u = 1.0 - Math.max(0, Math.min(1, (sh.ttl ?? 0.1) / Math.max(0.01, sh.maxTtl || 0.22)));
          const segFrac = dist > 1e-5 ? Math.min(1.0, 0.018 / dist) : 1.0;
          const u0 = Math.max(0, u - segFrac);
          const p1 = this._surfacePos(sh.x1 + dx * u0, sh.y1 + dy * u0, 0.0022);
          const p2 = this._surfacePos(sh.x1 + dx * u,  sh.y1 + dy * u,  0.0022);
          pushLine(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], rgb[0], rgb[1], rgb[2], 0.92);
        } else {
          const p1 = this._surfacePos(sh.x1, sh.y1, 0.0022);
          const p2 = this._surfacePos(sh.x2, sh.y2, 0.0022);
          pushLine(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], rgb[0], rgb[1], rgb[2], 0.92);
        }
      }
    }
    if (engine.fxBursts) {
      for (let k = 0; k < engine.fxBursts.length; k++) {
        const bu = engine.fxBursts[k];
        if (!_rendIsLive(engine, bu.x, bu.y)) continue;
        const rgb = hexToRgb01(bu.color || TOKENS.vent);
        const fade = Math.max(0, Math.min(1, bu.ttl / Math.max(0.01, bu.maxTtl || 0.4)));
        if (cleanFx) {
          // R64: Compact geodesic impact ring replacing 3-spoke sticks
          _rendPushGeodesicRing(this, pushLine, bu.x, bu.y, Math.max(0.0012, 0.0045 * (1.0 - fade * 0.65)), 0.0024, 10, false, rgb[0], rgb[1], rgb[2], fade * 0.90, 0);
        } else {
          const c = this._surfacePos(bu.x, bu.y, 0.0022);
          const spk = 0.0032 * (0.4 + 0.6 * fade);
          for (let j = 0; j < 3; j++) {
            const ang = j * 2.094 + bu.x * 17.0;
            const p2 = this._surfacePos(bu.x + Math.cos(ang) * spk, bu.y + Math.sin(ang) * spk, 0.0038);
            pushLine(c[0], c[1], c[2], p2[0], p2[1], p2[2], rgb[0], rgb[1], rgb[2], 0.92);
          }
        }
      }
    }
    if (engine.conflicts && !cleanFx) {
      for (let k = 0; k < engine.conflicts.length; k++) {
        const cf = engine.conflicts[k];
        if (!_rendIsLive(engine, cf.x, cf.y)) continue;
        const span = 0.005 + this.zoom * 0.012;
        const colA = hexToRgb01(cf.colA || TOKENS.rare);
        const colB = hexToRgb01(cf.colB || TOKENS.threat);
        const p1 = this._surfacePos(cf.x - span, cf.y - span * 0.85, 0.0045);
        const p2 = this._surfacePos(cf.x + span, cf.y + span * 0.85, 0.0045);
        const p3 = this._surfacePos(cf.x - span, cf.y + span * 0.85, 0.0045);
        const p4 = this._surfacePos(cf.x + span, cf.y - span * 0.85, 0.0045);
        const al = 0.72 + 0.26 * Math.sin(t * 7.0 + k);
        pushLine(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], colA[0], colA[1], colA[2], al);
        pushLine(p3[0], p3[1], p3[2], p4[0], p4[1], p4[2], colB[0], colB[1], colB[2], al);
      }
    }
    if (engine.fxWaves) {
      for (let k = 0; k < engine.fxWaves.length; k++) {
        const w = engine.fxWaves[k];
        const u = 1.0 - Math.max(0, Math.min(1, w.ttl / Math.max(0.01, w.maxTtl || 1.5)));
        const rgb = hexToRgb01(w.color || TOKENS.insight);
        if (w.x1 !== undefined && w.x2 !== undefined) {
          if (!_rendIsRevealed(engine, w.x1, w.y1) && !_rendIsRevealed(engine, w.x2, w.y2)) continue;
          const a = worldToUnitSphere(w.x1, w.y1);
          const b = worldToUnitSphere(w.x2, w.y2);
          const dist = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
          const archH = 0.014 + Math.min(0.18, dist * 0.14);
          const segs = 12;
          let prev = null;
          for (let s = 0; s <= segs; s++) {
            const f = s / segs;
            let mx = a[0] * (1 - f) + b[0] * f;
            let my = a[1] * (1 - f) + b[1] * f;
            let mz = a[2] * (1 - f) + b[2] * f;
            const ml = Math.hypot(mx, my, mz) || 1;
            const ux = mx / ml, uy = my / ml, uz = mz / ml;
            const h = this._builtSeed !== null ? this._sampleElevation(ux, uy, uz) : 0;
            const rad = 1.0 + h + 0.002 + Math.sin(f * Math.PI) * archH;
            const cur = [ux * rad, uy * rad, uz * rad];
            if (prev) {
              const sMid = (s - 0.5) / segs;
              const waveGlow = 0.22 + 0.78 * Math.exp(-Math.pow((sMid - u) * 7.0, 2));
              const al = waveGlow * (1.0 - u * 0.35);
              pushLine(prev[0], prev[1], prev[2], cur[0], cur[1], cur[2], rgb[0], rgb[1], rgb[2], al);
            }
            prev = cur;
          }
        } else if (w.x !== undefined && _rendIsRevealed(engine, w.x, w.y)) {
          _rendPushGeodesicRing(this, pushLine, w.x, w.y, Math.max(0.004, (w.maxR || 0.08) * u), 0.0024, 20, false, rgb[0], rgb[1], rgb[2], (1.0 - u) * 0.85, 0);
        }
      }
    }
    if (engine.fxRipples) {
      for (let k = 0; k < engine.fxRipples.length; k++) {
        const rp = engine.fxRipples[k];
        if (!_rendIsLive(engine, rp.x, rp.y)) continue;
        const fade = Math.max(0, Math.min(1, rp.ttl / Math.max(0.01, rp.maxTtl || 1.0)));
        const rad = Math.max(0.002, rp.r || (rp.maxR || 0.03) * (1.0 - fade));
        const rgb = hexToRgb01(rp.color || TOKENS.insight);
        _rendPushGeodesicRing(this, pushLine, rp.x, rp.y, rad, 0.0022, 16, false, rgb[0], rgb[1], rgb[2], fade * 0.85, 0);
        if (rad > 0.012) {
          _rendPushGeodesicRing(this, pushLine, rp.x, rp.y, rad * 0.65, 0.0022, 12, false, rgb[0], rgb[1], rgb[2], fade * 0.38, 0.3);
        }
      }
    }
    if (engine.fxPulses) {
      for (let k = 0; k < engine.fxPulses.length; k++) {
        const pl = engine.fxPulses[k];
        if (!_rendIsLive(engine, pl.x1, pl.y1)) continue;
        const p1 = this._surfacePos(pl.x1, pl.y1, 0.0024);
        const p2 = this._surfacePos(pl.x2, pl.y2, 0.0024);
        const rgb = hexToRgb01(pl.color || TOKENS.vein);
        const al = Math.min(1, (pl.ttl / Math.max(0.01, pl.maxTtl || 0.6)) * 1.1);
        pushLine(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], rgb[0], rgb[1], rgb[2], al);
      }
    }

    // --- Ambient / Boosted Stigmergic Trails (R64: skipped when M2.5 enabled; Physarum ribbons supersede) ---
    if (engine.trails && !cleanFx) {
      const trAlt = this.lensAttention ? 0.0022 : 0.0010;
      for (let k = 0; k < engine.trails.length; k++) {
        const tr = engine.trails[k];
        if (!_rendIsRevealed(engine, tr.x1, tr.y1)) continue;
        const p1 = this._surfacePos(tr.x1, tr.y1, trAlt);
        const p2 = this._surfacePos(tr.x2, tr.y2, trAlt);
        const rgb = tr.kind === 'energy' ? [0.95, 0.74, 0.25] : [0.22, 0.85, 0.75];
        const al = this.lensAttention
          ? Math.min(0.92, 0.38 + tr.strength * 0.62)
          : Math.min(0.32, tr.strength * 0.24);
        pushLine(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], rgb[0], rgb[1], rgb[2], al);
        // Direction chevron barb under Attention lens
        if (this.lensAttention && tr.strength > 0.32) {
          const dx = tr.x2 - tr.x1, dy = tr.y2 - tr.y1;
          const dl = Math.hypot(dx, dy);
          if (dl > 0.004) {
            const mx = (tr.x1 + tr.x2) * 0.5, my = (tr.y1 + tr.y2) * 0.5;
            const ux = dx / dl, uy = dy / dl;
            const sz = 0.0035;
            const tip = this._surfacePos(mx + ux * sz, my + uy * sz, trAlt + 0.0005);
            const wL  = this._surfacePos(mx - ux * sz * 0.6 - uy * sz * 0.7, my - uy * sz * 0.6 + ux * sz * 0.7, trAlt + 0.0005);
            const wR  = this._surfacePos(mx - ux * sz * 0.6 + uy * sz * 0.7, my - uy * sz * 0.6 - ux * sz * 0.7, trAlt + 0.0005);
            pushLine(tip[0], tip[1], tip[2], wL[0], wL[1], wL[2], rgb[0], rgb[1], rgb[2], al);
            pushLine(tip[0], tip[1], tip[2], wR[0], wR[1], wR[2], rgb[0], rgb[1], rgb[2], al);
          }
        }
      }
    }

    // === DRAW #4: Grounded Contact AO Shadows & Permanent Strip-Mining Scar Craters ===
    if (this._shadowCount > 0) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-1.0, -2.0);
      gl.useProgram(this._progShadow);
      gl.uniformMatrix4fv(this._uShadow.uViewProj, false, this._vp);
      gl.bindVertexArray(this._shadowVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._shadowInstVb);
      if (this._shadowGpuDirty) {
        gl.bufferData(gl.ARRAY_BUFFER, this._shadowData.byteLength, gl.DYNAMIC_DRAW);
        this._shadowGpuDirty = false;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._shadowData.subarray(0, this._shadowCount * REND_SHAD_STRIDE));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this._shadowCount);
      drawCalls++;
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // === DRAW #5 (A5.3a): Single-Draw Instanced 3D Morphing Diamond Probes (replaces 5 legacy probe buckets!) ===
    if (m25SwarmActive) {
      drawCalls += this._drawSwarmProbes(engine, t, sunX, sunY, sunZ, probeScale);
    }

    // === DRAWS #5..#17: 13 Z-Buffered Sculpted 3D Monolith Meshes (gl.depthMask(true), CULL_FACE BACK, 1 Shader Bind!) ===
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    gl.useProgram(this._progMesh);
    gl.uniformMatrix4fv(this._uMesh.uViewProj, false, this._vp);
    gl.uniform3f(this._uMesh.uSunDir, sunX, sunY, sunZ);
    gl.uniform3f(this._uMesh.uCamPos, this._eye[0], this._eye[1], this._eye[2]);
    gl.uniform1f(this._uMesh.uTime, t);
    gl.uniform1f(this._uMesh.uStormGlow, stormGlow);

    for (let m = 0; m < REND_MESH_COUNT; m++) {
      const b = this._meshBuckets[m];
      if (b.count <= 0) continue;
      gl.bindVertexArray(b.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.instVb);
      if (b.gpuDirty) {
        gl.bufferData(gl.ARRAY_BUFFER, b.data.byteLength, gl.DYNAMIC_DRAW);
        b.gpuDirty = false;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.data.subarray(0, b.count * REND_INST_STRIDE));
      gl.uniform1f(this._uMesh.uKite, REND_MESH_KITE[m]);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, b.vertCount, b.count);
      drawCalls++;
    }

    // === DRAW #18: Volumetric Translucent Cones (Apex Golden Spotlight, Ping Spires, fxPillars) ===
    if (this._coneCount > 0) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(this._progCone);
      gl.uniformMatrix4fv(this._uCone.uViewProj, false, this._vp);
      gl.uniform3f(this._uCone.uCamPos, this._eye[0], this._eye[1], this._eye[2]);
      gl.uniform1f(this._uCone.uTime, t);
      gl.bindVertexArray(this._coneVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._coneInstVb);
      if (this._coneGpuDirty) {
        gl.bufferData(gl.ARRAY_BUFFER, this._coneData.byteLength, gl.DYNAMIC_DRAW);
        this._coneGpuDirty = false;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._coneData.subarray(0, this._coneCount * REND_CONE_STRIDE));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, this._coneVertCount, this._coneCount);
      drawCalls++;
    }

    // === DRAW #19: Dynamic 3D Lines (Replication Scaffolds/Tethers, Orbital Beams, Conduits, Embers, Lenses, FX) ===
    if (lVerts > 0) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(this._progLine);
      gl.uniformMatrix4fv(this._uLine.uViewProj, false, this._vp);
      gl.bindVertexArray(this._lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._lineVb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, lineData.subarray(0, lVerts * 7));
      gl.drawArrays(gl.LINES, 0, lVerts);
      drawCalls++;
    }

    // === DRAW #20 (R24): Batched Tapered 3D Ribbons for Physarum Arterial Conduits (<= 20 draw calls total) ===
    if (swRend && swRend.arteryActiveCount > 0 && this._ribbonData) {
      const rData = this._ribbonData;
      const maxRV = this._maxRibbonVerts;
      let rVerts = 0;
      const aeCnt = swRend.aeCount;
      for (let e = 0; e < aeCnt && rVerts + 6 <= maxRV; e++) {
        if (swRend.aeState[e] !== 1) continue;
        const a = swRend.aeA[e], b = swRend.aeB[e];
        const ax = swRend.anX[a], ay = swRend.anY[a];
        const bx = swRend.anX[b], by = swRend.anY[b];
        if (!_rendIsRevealed(engine, ax, ay) && !_rendIsRevealed(engine, bx, by)) continue;
        const D = Math.max(0.45, Math.min(1.0, swRend.aeD[e]));
        this._surfacePosInto(ax, ay, 0.0014, sA);
        this._surfacePosInto(bx, by, 0.0014, sB);
        const txR = sB[0] - sA[0], tyR = sB[1] - sA[1], tzR = sB[2] - sA[2];
        const tLen = Math.hypot(txR, tyR, tzR);
        if (tLen < 1e-5) continue;
        const invT = 1 / tLen;
        const dxR = txR * invT, dyR = tyR * invT, dzR = tzR * invT;
        let nxR = sA[0] + sB[0], nyR = sA[1] + sB[1], nzR = sA[2] + sB[2];
        const nLen = Math.hypot(nxR, nyR, nzR) || 1;
        nxR /= nLen; nyR /= nLen; nzR /= nLen;
        // Binormal B = N x T
        const bxR = nyR * dzR - nzR * dyR;
        const byR = nzR * dxR - nxR * dzR;
        const bzR = nxR * dyR - nyR * dxR;
        const hwR = 0.00035 + 0.00075 * D;
        const oxR = bxR * hwR, oyR = byR * hwR, ozR = bzR * hwR;
        const cr = 0.66, cg = 0.76, cb = 0.84, ca = 0.08 + 0.14 * D;
        const base = rVerts * 9;
        // Tri 1: A-, A+, B+
        rData[base]      = sA[0] - oxR; rData[base + 1]  = sA[1] - oyR; rData[base + 2]  = sA[2] - ozR;
        rData[base + 3]  = 0;           rData[base + 4]  = -1;
        rData[base + 5]  = cr;          rData[base + 6]  = cg;          rData[base + 7]  = cb;          rData[base + 8]  = ca;
        rData[base + 9]  = sA[0] + oxR; rData[base + 10] = sA[1] + oyR; rData[base + 11] = sA[2] + ozR;
        rData[base + 12] = 0;           rData[base + 13] = 1;
        rData[base + 14] = cr;          rData[base + 15] = cg;          rData[base + 16] = cb;          rData[base + 17] = ca;
        rData[base + 18] = sB[0] + oxR; rData[base + 19] = sB[1] + oyR; rData[base + 20] = sB[2] + ozR;
        rData[base + 21] = 1;           rData[base + 22] = 1;
        rData[base + 23] = cr;          rData[base + 24] = cg;          rData[base + 25] = cb;          rData[base + 26] = ca;
        // Tri 2: A-, B+, B-
        rData[base + 27] = sA[0] - oxR; rData[base + 28] = sA[1] - oyR; rData[base + 29] = sA[2] - ozR;
        rData[base + 30] = 0;           rData[base + 31] = -1;
        rData[base + 32] = cr;          rData[base + 33] = cg;          rData[base + 34] = cb;          rData[base + 35] = ca;
        rData[base + 36] = sB[0] + oxR; rData[base + 37] = sB[1] + oyR; rData[base + 38] = sB[2] + ozR;
        rData[base + 39] = 1;           rData[base + 40] = 1;
        rData[base + 41] = cr;          rData[base + 42] = cg;          rData[base + 43] = cb;          rData[base + 44] = ca;
        rData[base + 45] = sB[0] - oxR; rData[base + 46] = sB[1] - oyR; rData[base + 47] = sB[2] - ozR;
        rData[base + 48] = 1;           rData[base + 49] = -1;
        rData[base + 50] = cr;          rData[base + 51] = cg;          rData[base + 52] = cb;          rData[base + 53] = ca;
        rVerts += 6;
      }
      if (rVerts > 0) {
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.useProgram(this._progRibbon);
        gl.uniformMatrix4fv(this._uRibbon.uViewProj, false, this._vp);
        gl.uniform1f(this._uRibbon.uTime, t);
        gl.bindVertexArray(this._ribbonVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._ribbonVb);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, rData.subarray(0, rVerts * 9));
        gl.drawArrays(gl.TRIANGLES, 0, rVerts);
        drawCalls++;
      }
    }

    // Restore clean baseline WebGL2 state & record honest frame draw-call count
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);

    // 2D Diegetic Overlay (Clean Telemetry, Apex Target Bracket, Lenses, R20 Limb Pulses)
    this._drawHudOverlay(engine, t);

    // Phase B Wave B0: Cross-fade Star System overlay in zoom (0.92, 1.15)
    const blendStartZ = GAME.space?.zoomBlendStart ?? 0.92;
    if (spaceUnlocked && this.zoom > blendStartZ && this.spaceRenderer) {
      drawCalls += this.spaceRenderer.draw(engine, t, this.w, this.h, this.dpr, this.zoom, false, this.hudDpr);
    }
    this.lastDrawCalls = drawCalls;

    const dtMs = performance.now() - t0;
    this.lastFrameMs = dtMs;
    this._e59FrameMs = this._e59FrameMs * 0.85 + dtMs * 0.15;
    const e59Res = computeE59Stride(
      this.e59Stride,
      this._e59FrameMs,
      Boolean(this.hwProfile && this.hwProfile.isSoftwareGL),
      this._e59LowStreak
    );
    this.e59Stride = e59Res.stride;
    this._e59LowStreak = e59Res.lowStreak;

    if (!this._profBuf) {
      this._profBuf = new Float32Array(60);
      this._profIdx = 0;
      this._profCount = 0;
    }
    this._profBuf[this._profIdx] = dtMs;
    this._profIdx = (this._profIdx + 1) % 60;
    if (this._profCount < 60) this._profCount++;

    const maxDraws = (spaceUnlocked && this.zoom > blendStartZ)
      ? (GAME.m25Config?.spaceMaxDraws ?? 24)
      : (GAME.m25Config?.planetMaxDraws ?? PLANET_DRAW_CAP);
    if (drawCalls > maxDraws) this.drawAssertViolations++;
    if (engine.m25 && engine.m25.perf) {
      engine.m25.perf.drawCalls = drawCalls;
      if (drawCalls > maxDraws) engine.m25.perf.drawAssertViolations++;
    }
    if (engine.m25?.enabled) pushSample(this.m25ux.simRing, engine.m25.perf?.simMs || 0);
    if (gpuTimed) this._m25GpuTimerEnd();
    if (this.showProfiler && this.hudCtx && engine.m25?.enabled && GAME.m25x?.ux) {
      // R88 / A77 (M2.5 M4): F9 profiler with active R62-HW tier, sim percentiles, audio voices, E89 GPU fallback
      const ctxP = this.hudCtx;
      const act = this.m25ux.activeTier;
      const lines = buildProfilerLines({
        drawCalls,
        maxDraws: maxDraws,
        probes: (m25SwarmActive && engine.m25?.swarm64k?.activeCount) ? engine.m25.swarm64k.activeCount : (engine.activeCount || engine.playerProbeCount || 0),
        frame: percentilesOf(this._profBuf, this._profCount),
        sim: percentilesOf(this.m25ux.simRing.buf, this.m25ux.simRing.count),
        tier: act ? act.tier : (this.hwProfile ? this.hwProfile.tier : 'Mid'),
        tierSource: act ? act.source : 'auto',
        cap: act ? act.maxProbes : (this.hwProfile ? this.hwProfile.maxProbes : HW_TIERS.Mid),
        voices: this.m25ux.audioVoices,
        maxVoices: 14,
        gpu: this.m25ux.gpu,
        fogMs: this._lastFogUploadMs,
        terrMs: this._lastTerrUploadMs,
        lens: this.lensMode,
        violations: engine.m25?.perf?.drawAssertViolations || 0,
        stride: this.e59Stride
      });
      const boxH = 14 + lines.length * 16;
      ctxP.save();
      ctxP.setTransform(this.hudDpr, 0, 0, this.hudDpr, 0, 0);
      ctxP.fillStyle = 'rgba(6, 10, 18, 0.86)';
      ctxP.fillRect(10, this.h - boxH - 46, 330, boxH);
      ctxP.strokeStyle = drawCalls > maxDraws ? TOKENS.alertRed : 'rgba(125, 211, 252, 0.45)';
      ctxP.strokeRect(10.5, this.h - boxH - 45.5, 329, boxH - 1);
      ctxP.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      const cols = [TOKENS.intentReturn, TOKENS.ionStorm, TOKENS.insight, TOKENS.storm, TOKENS.exotic, TOKENS.swarm];
      for (let li = 0; li < lines.length; li++) {
        ctxP.fillStyle = cols[li % cols.length];
        ctxP.fillText(lines[li], 18, this.h - boxH - 46 + 18 + li * 16);
      }
      ctxP.restore();
    } else if (this.showProfiler && this.hudCtx) {
      const ctxP = this.hudCtx;
      const n = this._profCount;
      const sorted = Array.from(this._profBuf.subarray(0, n)).sort((a, b) => a - b);
      const p50 = sorted[Math.min(n - 1, Math.floor(n * 0.50))] || 0;
      const p95 = sorted[Math.min(n - 1, Math.floor(n * 0.95))] || 0;
      const p99 = sorted[Math.min(n - 1, Math.floor(n * 0.99))] || 0;
      const maxD = (spaceUnlocked && this.zoom > blendStartZ) ? 24 : PLANET_DRAW_CAP;
      const probes = (m25SwarmActive && engine.m25?.swarm64k?.activeCount)
        ? engine.m25.swarm64k.activeCount
        : (engine.activeCount || engine.playerProbeCount || 0);
      const simMs = engine.m25?.perf?.simMs || 0;
      const hwTier = this.hwProfile ? this.hwProfile.tier : 'Mid';
      const hwCap = this.hwProfile ? this.hwProfile.maxProbes : HW_TIERS.Mid;
      ctxP.save();
      ctxP.setTransform(this.hudDpr, 0, 0, this.hudDpr, 0, 0);
      ctxP.fillStyle = 'rgba(6, 10, 18, 0.86)';
      ctxP.fillRect(10, this.h - 104, 296, 94);
      ctxP.strokeStyle = drawCalls > maxD ? TOKENS.alertRed : 'rgba(125, 211, 252, 0.45)';
      ctxP.strokeRect(10.5, this.h - 103.5, 295, 93);
      ctxP.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctxP.fillStyle = TOKENS.intentReturn;
      ctxP.fillText(`F9 PROFILER · DRAWS ${drawCalls}/${maxD} · PROBES ${probes}`, 18, this.h - 86);
      ctxP.fillStyle = TOKENS.ionStorm;
      ctxP.fillText(`FRAME p50 ${p50.toFixed(2)}  p95 ${p95.toFixed(2)}  p99 ${p99.toFixed(2)} ms`, 18, this.h - 70);
      ctxP.fillStyle = TOKENS.insight;
      ctxP.fillText(`SIM ${simMs.toFixed(2)} ms · STRIDE ${this.e59Stride}x · BFS ${engine.m25?.perf?.lastBfsCells || 0}`, 18, this.h - 54);
      ctxP.fillStyle = TOKENS.storm;
      ctxP.fillText(`HW ${hwTier} (CAP ${hwCap}) · FOG ${this._lastFogUploadMs.toFixed(2)}ms · TERR ${this._lastTerrUploadMs.toFixed(2)}ms`, 18, this.h - 38);
      ctxP.fillStyle = TOKENS.swarm;
      ctxP.fillText(`M2.5 ${engine.m25?.enabled ? 'ON' : 'OFF'} · LENS ${this.lensMode} · VIOLATIONS ${engine.m25?.perf?.drawAssertViolations || 0}`, 18, this.h - 22);
      ctxP.restore();
    }

    this._accumMs += dtMs;
    this._frames++;
    if (this._frames >= 20) {
      this.frameMs = this._accumMs / this._frames;
      this._accumMs = 0;
      this._frames = 0;
    }
  }

  _drawHudOverlay(engine, t) {
    const ctx = this.hudCtx;
    this._limbPulses.length = 0;
    if (!ctx) return;
    ctx.setTransform(this.hudDpr, 0, 0, this.hudDpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    if (engine.phase === 'intro') {
      const p = Math.min(1, engine.phaseTime / GAME.pacing.introDuration);
      const seg = p * VOICE.introLines.length;
      const lineIdx = Math.min(VOICE.introLines.length - 1, Math.floor(seg));
      ctx.save();

      if (p < 0.48) {
        const vp = Math.min(1, p / 0.44);
        const vx = this.w * (0.14 + vp * 0.74);
        const vy = this.h * (0.19 - Math.sin(vp * Math.PI) * 0.04);
        const vAlpha = Math.sin(Math.min(1, vp / 0.15) * Math.PI * 0.5) * (1 - Math.max(0, (p - 0.36) / 0.12));
        ctx.save();
        ctx.globalAlpha = Math.max(0, vAlpha * 0.92);
        const wakeGrad = ctx.createLinearGradient(vx - 190, vy, vx, vy);
        wakeGrad.addColorStop(0, 'rgba(125, 211, 252, 0)');
        wakeGrad.addColorStop(1, 'rgba(148, 197, 232, 0.52)');
        ctx.strokeStyle = wakeGrad;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(vx - 190, vy);
        ctx.lineTo(vx - 16, vy);
        ctx.stroke();
        ctx.fillStyle = TOKENS.crustDark;
        ctx.strokeStyle = TOKENS.limbBright;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(vx + 22, vy);
        ctx.lineTo(vx - 14, vy - 5.5);
        ctx.lineTo(vx - 8, vy);
        ctx.lineTo(vx - 14, vy + 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (p >= 0.18 && p <= 0.66) {
        const fp = (p - 0.18) / 0.48;
        ctx.save();
        for (let k = 0; k < 10; k++) {
          const delay = k * 0.045;
          const u = Math.max(0, Math.min(1, (fp - delay) / 0.55));
          if (u <= 0 || u >= 1) continue;
          const sx = this.w * (0.32 + k * 0.042) + u * (k - 4.5) * 16;
          const sy = this.h * (0.18 + u * u * 0.44);
          const al = Math.sin(u * Math.PI) * 0.85;
          ctx.strokeStyle = k === 4 ? `rgba(125, 211, 252, ${al})` : `rgba(216, 166, 87, ${al * 0.72})`;
          ctx.lineWidth = k === 4 ? 1.5 : 1.0;
          ctx.beginPath();
          ctx.moveTo(sx - (k - 4.5) * 2.2, sy - 18 * u);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (p >= 0.48 && p <= 0.94) {
        const tp = (p - 0.48) / 0.46;
        const env = Math.sin(tp * Math.PI);
        ctx.save();
        const sweepX = ((tp * 3.5) % 1) * (this.w + 360) - 180;
        const band = ctx.createLinearGradient(sweepX - 140, 0, sweepX + 140, 0);
        band.addColorStop(0, 'rgba(125, 211, 252, 0)');
        band.addColorStop(0.5, `rgba(148, 197, 232, ${env * 0.11})`);
        band.addColorStop(1, 'rgba(125, 211, 252, 0)');
        ctx.fillStyle = band;
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.strokeStyle = `rgba(148, 197, 232, ${env * 0.14})`;
        ctx.lineWidth = 1;
        for (let k = 0; k < 5; k++) {
          const ly = this.h * (0.28 + k * 0.11);
          const lx = ((tp * (240 + k * 90) + k * 170) % (this.w + 220)) - 110;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + 95, ly);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = TOKENS.hudText;
      ctx.textAlign = 'center';
      ctx.fillText(VOICE.introLines[lineIdx], this.w * 0.5, this.h * 0.36);
      if (engine.phaseTime >= GAME.pacing.introSkipAfter) {
        ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = 'rgba(148, 179, 209, 0.85)';
        ctx.fillText('PRESS SPACE OR CLICK TO SKIP', this.w * 0.5, this.h - 26);
      }
      ctx.restore();
      return;
    }

    ctx.save();
    const hudFade = engine.windowNum === 1 ? Math.min(1, Math.max(0.05, engine.phaseTime / 1.4)) : 1.0;
    ctx.globalAlpha = hudFade;
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';

    // Restrained Solar Storm horizon veil
    if (engine.weather && engine.weather.solarStormTimer > 0) {
      const pulse = 0.06 + 0.04 * Math.sin(t * 2.8);
      const sg = ctx.createLinearGradient(0, 0, 0, this.h * 0.34);
      sg.addColorStop(0, `rgba(216, 166, 87, ${pulse * 1.45})`);
      sg.addColorStop(0.55, `rgba(92, 168, 214, ${pulse * 0.55})`);
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, this.w, this.h * 0.34);
    }

    // Diegetic Hivemind Core Gauge Arcs ONLY (Energy amber/rose + Archive Memory teal — fake 2D gyro ellipses removed in favor of real 3D gyro rings!)
    const core0 = engine.bivouacs && engine.bivouacs[0];
    if (core0) {
      const cp = this.worldToScreen(core0.x, core0.y, 0.002);
      if (cp.visible && this.zoom < 0.35) {
        const ringR = Math.max(24, 52 * (1 - this.zoom * 1.35));
        const eRatio = Math.max(0.02, Math.min(1, engine.energy / Math.max(1, engine.energyCap)));
        const capRatio = Math.max(0.02, Math.min(1, engine.getArchiveUsed() / Math.max(1, engine.getEffectiveCapacity())));
        ctx.save();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = engine.energyBrownout ? TOKENS.threat : TOKENS.nevenite;
        ctx.globalAlpha = 0.52 * hudFade;
        ctx.beginPath();
        ctx.ellipse(cp.x, cp.y, ringR, ringR * 0.54, 0, -Math.PI / 2, -Math.PI / 2 + REND_TWO_PI * eRatio);
        ctx.stroke();
        ctx.strokeStyle = TOKENS.insight;
        ctx.globalAlpha = 0.40 * hudFade;
        ctx.beginPath();
        ctx.ellipse(cp.x, cp.y, ringR * 1.16, ringR * 0.63, 0, -Math.PI / 2, -Math.PI / 2 + REND_TWO_PI * capRatio);
        ctx.stroke();
        ctx.restore();
      }
      const hudCoreScale = 0.0022 + Math.pow(this.zoom, 1.28) * 0.015;
      const cpTop = this.worldToScreen(core0.x, core0.y, hudCoreScale * 2.25);
      if (cpTop.visible && this.zoom < 0.70) {
        ctx.fillStyle = TOKENS.limbBright;
        ctx.fillText(`${(engine.playerSpecies?.name || 'MYRMIDON').toUpperCase()} CORE`, cpTop.x, cpTop.y - 16);
        if (this.lensAttention) {
          const attnUsed = typeof engine.getGlobalAttentionUsed === 'function' ? engine.getGlobalAttentionUsed() : 0;
          ctx.save();
          ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = TOKENS.nevenite;
          ctx.fillText(`ATTENTION ${Math.round(attnUsed * 100)}% · AUTONOMY +${Math.round((1 - attnUsed) * 35)}%`, cpTop.x, cpTop.y - 4);
          ctx.restore();
        }
      }
    }

    // Revealed Rival Core Telemetry Labels (NEVER leak live state under Dim Memory — read rv.lastSeen only!)
    if (engine.rivals) {
      const rvCoreScale = 0.0022 + Math.pow(this.zoom, 1.28) * 0.015;
      for (let ri = 0; ri < engine.rivals.length; ri++) {
        const rv = engine.rivals[ri];
        if (!rv.alive || !_rendIsRevealed(engine, rv.x, rv.y)) continue;
        const rp = this.worldToScreen(rv.x, rv.y, rvCoreScale * 2.05);
        if (!rp.visible) continue;
        const isLive = _rendIsLive(engine, rv.x, rv.y);
        const ls = rv.lastSeen || null;
        const hpPct = isLive
          ? Math.max(0, Math.min(100, Math.round((rv.hp / Math.max(1, rv.maxHp || 100)) * 100)))
          : (ls ? ls.hpPct : Math.max(0, Math.min(100, Math.round((rv.hp / Math.max(1, rv.maxHp || 100)) * 100))));
        ctx.save();
        ctx.globalAlpha = (isLive ? 0.96 : 0.62) * hudFade;
        ctx.fillStyle = rv.species?.rivalColor || TOKENS.rivalA;
        const rvExh = isLive ? (rv.exhaustion || 0) : (ls ? (ls.exhaustion || 0) : 0);
        const exhTag = rvExh >= 0.05 ? ` · Exh ${Math.round(rvExh * 100)}%` : '';
        const dispTag = (rv.disposition && rv.disposition !== 'hostile') ? ` [${rv.disposition.toUpperCase()}]` : '';
        const text = isLive
          ? `${rv.name}${dispTag} · ${hpPct}% Core · ${Math.round(rv.probes || 0).toLocaleString()} probes${exhTag}`
          : `${rv.name}${dispTag} · ${hpPct}% Core${exhTag}${ls ? ` · last seen W${ls.windowNum}` : ''}`;
        ctx.fillText(text, rp.x, rp.y - 12);
        if (this.lensTerritory) {
          ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.globalAlpha = (isLive ? 0.78 : 0.48) * hudFade;
          const sub = isLive
            ? `${(rv.personality || '').toUpperCase()} · ${(rv.relays ? rv.relays.length : 0)}R ${(rv.caches ? rv.caches.length : 0)}C`
            : (ls ? `${(ls.personality || '').toUpperCase()} · ${ls.relays || 0}R ${ls.caches || 0}C (W${ls.windowNum})` : 'LAST KNOWN POSITION');
          ctx.fillText(sub, rp.x, rp.y - 1);
        }
        ctx.restore();
      }
    }

    // Active Locked Priority Pings (+ Attention lens focus ring & % FOCUS telemetry)
    if (engine.pings) {
      for (let i = 0; i < engine.pings.length; i++) {
        const p = engine.pings[i];
        const sp = this.worldToScreen(p.x, p.y, 0.004);
        if (!sp.visible) continue;
        const col = p.color || TOKENS.nevenite;
        const r = 18 + (p.tierIdx || 0) * 6 + Math.sin(t * 4 + i) * 2;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r, t * 0.6, t * 0.6 + REND_TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.fillText(`${p.label || 'HIGH'} PRIORITY`, sp.x, sp.y - r - 6);
        if (this.lensAttention) {
          const focus = Math.max(0, 1 - (p.delegation || 0));
          ctx.save();
          ctx.lineWidth = 2.0;
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r - 4, -Math.PI / 2, -Math.PI / 2 + REND_TWO_PI * focus);
          ctx.stroke();
          ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(`${Math.round(focus * 100)}% FOCUS`, sp.x, sp.y + r + 11);
          ctx.restore();
        }
      }
    }

    // Attention Lens Director Aura Micro-Tags (<= 6 visible Directors)
    if (this.lensAttention && this.zoom < 0.40 && engine._directorIds) {
      let dTag = 0;
      ctx.save();
      ctx.font = '600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = TOKENS.revelation;
      for (let k = 0; k < engine._directorIds.length && dTag < 6; k++) {
        const di = engine._directorIds[k];
        if (!engine.alive[di] || engine.faction[di] !== 0) continue;
        const dip = this.simInterp ? this.simInterp.at(engine, di) : null;
        const dp = this.worldToScreen(dip ? dip[0] : engine.px[di], dip ? dip[1] : engine.py[di], 0.004);
        if (!dp.visible) continue;
        dTag++;
        ctx.fillText('DIR AURA', dp.x, dp.y - 14);
      }
      ctx.restore();
    }

    // R19 Weather Badges: Tectonic Quake & Local Storm
    const quake = this._getQuakeState(engine);
    if (quake && (_rendIsRevealed(engine, quake.x, quake.y) || this.zoom >= 0.48)) {
      const qp = this.worldToScreen(quake.x, quake.y, 0.005);
      if (qp.visible) {
        const pr = 11 + Math.sin(t * 6.0) * 2.5;
        ctx.save();
        ctx.strokeStyle = TOKENS.quake;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(qp.x, qp.y - pr); ctx.lineTo(qp.x + pr, qp.y);
        ctx.lineTo(qp.x, qp.y + pr); ctx.lineTo(qp.x - pr, qp.y);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = TOKENS.quakeText;
        ctx.fillText('TECTONIC QUAKE', qp.x, qp.y - pr - 6);
        ctx.restore();
      }
    }
    const lStorm = engine.weather && engine.weather.localStorm;
    if (lStorm && lStorm.active && this.zoom >= 0.22 && (_rendIsRevealed(engine, lStorm.x, lStorm.y) || this.zoom >= 0.45)) {
      const sp = this.worldToScreen(lStorm.x, lStorm.y, 0.012);
      if (sp.visible) {
        ctx.save();
        ctx.fillStyle = lStorm.kind === 'ion' ? TOKENS.ionStorm : TOKENS.nevenite;
        ctx.globalAlpha = 0.78 * hudFade;
        ctx.fillText(lStorm.kind === 'ion' ? 'ION STORM' : 'DUST STORM', sp.x, sp.y - 10);
        ctx.restore();
      }
    }

    // Zoomed-Out Conflict Beacons (STRICT _rendIsLive gating — zero Dim Memory leak! Pooled zero-GC cells!)
    if (this.zoom >= 0.18 && ((engine.fxBursts && engine.fxBursts.length > 0) || (engine.conflicts && engine.conflicts.length > 0))) {
      this._conflictCells.clear();
      let poolUsed = 0;
      const addConflictPt = (wx, wy) => {
        if (!_rendIsLive(engine, wx, wy)) return;
        const bp = this.worldToScreen(wx, wy, 0.004);
        if (!bp.visible) return;
        const cxCell = Math.floor(bp.x / 92) & 511;
        const cyCell = Math.floor(bp.y / 92) & 511;
        const key = (cxCell << 9) | cyCell;
        let entry = this._conflictCells.get(key);
        if (entry) {
          entry.x += bp.x; entry.y += bp.y; entry.n++;
        } else if (this._conflictCells.size < 24) {
          entry = this._conflictPool[poolUsed];
          if (!entry) { entry = { x: 0, y: 0, n: 0 }; this._conflictPool.push(entry); }
          poolUsed++;
          entry.x = bp.x; entry.y = bp.y; entry.n = 1;
          this._conflictCells.set(key, entry);
        }
      };
      if (engine.fxBursts) {
        for (let k = 0; k < engine.fxBursts.length; k++) addConflictPt(engine.fxBursts[k].x, engine.fxBursts[k].y);
      }
      if (engine.conflicts) {
        for (let k = 0; k < engine.conflicts.length; k++) addConflictPt(engine.conflicts[k].x, engine.conflicts[k].y);
      }
      const pulseR = 11 + Math.sin(t * 5.2) * 2.5;
      for (const c of this._conflictCells.values()) {
        const cx = c.x / c.n, cy = c.y / c.n;
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.86)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(cx, cy - pulseR); ctx.lineTo(cx + pulseR, cy);
        ctx.lineTo(cx, cy + pulseR); ctx.lineTo(cx - pulseR, cy);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 3.5, cy - 3.5); ctx.lineTo(cx + 3.5, cy + 3.5);
        ctx.moveTo(cx + 3.5, cy - 3.5); ctx.lineTo(cx - 3.5, cy + 3.5);
        ctx.stroke();
      }
    }

    // Visible Replication Arcs + Collective ? / Intent Thought Bubbles (Surface, Basin & Region zoom < 0.62)
    if (this.zoom < 0.62 && engine.phase === 'accumulation') {
      const activeIds = engine._activeIds;
      const activeLen = engine._internal ? engine._internal.activeLen : (activeIds ? activeIds.length : 0);
      const useActiveIds = activeIds && activeLen > 0;
      const loopLen = useActiveIds ? activeLen : engine.maxProbes;
      const stride = Math.max(1, Math.floor(loopLen / 220));
      this._intentClusters.clear();
      let ipUsed = 0;

      for (let idx = 0; idx < loopLen; idx += stride) {
        const i = useActiveIds ? activeIds[idx] : idx;
        if (!engine.alive[i] || engine.faction[i] !== 0) continue;
        const ip = this.simInterp ? this.simInterp.at(engine, i) : null;
        const sp = this.worldToScreen(ip ? ip[0] : engine.px[i], ip ? ip[1] : engine.py[i], 0.003);
        if (!sp.visible) continue;
        const repProg = (engine.repChannel && engine.repDuration) ? (engine.repChannel[i] / Math.max(0.5, engine.repDuration[i] || 2.5)) : 0;
        if (repProg > 0.02) {
          const pOut = engine.repPendingOut ? engine.repPendingOut[i] : OUT_NORMAL;
          if (this.zoom < 0.45 || pOut !== OUT_NORMAL) {
            const repCol = pOut === OUT_REVELATION ? TOKENS.revelation
              : pOut === OUT_INSIGHT ? TOKENS.insight
              : pOut === OUT_ABERRATION ? TOKENS.aberration
              : pOut === OUT_ANOMALY ? TOKENS.anomaly : TOKENS.normalOut;
            const pulseSpd = pOut === OUT_REVELATION ? 8.5 : (pOut === OUT_ABERRATION ? 11.0 : (pOut === OUT_INSIGHT ? 6.0 : 2.5));
            const rad = 16 + (pOut !== OUT_NORMAL ? Math.sin(t * pulseSpd + i) * 1.8 : 0);
            ctx.strokeStyle = repCol;
            ctx.lineWidth = pOut === OUT_REVELATION ? 1.8 : 1.35;
            if (pOut === OUT_ANOMALY || pOut === OUT_ABERRATION) ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, rad, -Math.PI / 2, -Math.PI / 2 + REND_TWO_PI * Math.min(1, repProg));
            ctx.stroke();
            ctx.setLineDash([]);
            if (pOut === OUT_REVELATION || pOut === OUT_INSIGHT) {
              ctx.globalAlpha = 0.48 * hudFade;
              ctx.lineWidth = 1.0;
              ctx.beginPath();
              ctx.arc(sp.x, sp.y, rad + 4.5, 0, REND_TWO_PI);
              ctx.stroke();
              ctx.globalAlpha = hudFade;
            }
          }
        }
        const act = repProg > 0.02 ? 6 : (engine.action ? (engine.action[i] || 0) : 0);
        if (act > 0) {
          const cellPx = this.zoom > 0.32 ? 84 : 58;
          const cxCell = Math.floor(sp.x / cellPx) & 511;
          const cyCell = Math.floor(sp.y / cellPx) & 511;
          const key = (act << 18) | (cxCell << 9) | cyCell;
          let cl = this._intentClusters.get(key);
          if (cl) {
            cl.x += sp.x; cl.y += sp.y; cl.n += stride; cl.s++;
          } else {
            cl = this._intentPool[ipUsed];
            if (!cl) { cl = { act: 0, x: 0, y: 0, n: 0, s: 0 }; this._intentPool.push(cl); }
            ipUsed++;
            cl.act = act; cl.x = sp.x; cl.y = sp.y; cl.n = stride; cl.s = 1;
            this._intentClusters.set(key, cl);
          }
        }
      }

      const ACT_NAMES = ['', 'HARVEST', 'SIPHON', 'HAUL', 'EXPLORE', 'FIGHT', 'REPLICATE'];
      ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (const cl of this._intentClusters.values()) {
        if (this.zoom > 0.38 && cl.n < 2) continue;
        const gx = cl.x / cl.s;
        const gy = (cl.y / cl.s) - 20;
        const col = REND_INTENT_COL[cl.act] || TOKENS.insight;
        const actLbl = ACT_NAMES[cl.act] || 'TASK';
        const txt = cl.n >= 2 ? `×${cl.n} ${actLbl}` : `? ${actLbl}`;
        const tw = Math.max(44, txt.length * 6.0 + 12);
        const th = 16;
        // Crisp obsidian thought bubble + downward stem
        ctx.fillStyle = 'rgba(11, 15, 20, 0.82)';
        ctx.strokeStyle = col;
        ctx.lineWidth = cl.n >= 2 ? 1.25 : 0.95;
        ctx.beginPath();
        ctx.roundRect(gx - tw * 0.5, gy - th * 0.5, tw, th, 3);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx, gy + th * 0.5);
        ctx.lineTo(gx, gy + th * 0.5 + 5);
        ctx.stroke();
        ctx.fillStyle = '#e8f0f8';
        ctx.textAlign = 'center';
        ctx.fillText(txt, gx, gy + 3.2);
      }
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    }

    // Resource Lens (`R`): Tier-Prioritized Vein Badges (T5->T1) + 28x3 Remaining Bars + Scars + Vents + Unlocked Orbitals
    if (this.lensResources) {
      ctx.save();
      ctx.textAlign = 'left';
      const tierCols = [TOKENS.common, TOKENS.uncommon, TOKENS.rare, TOKENS.exotic, TOKENS.nevenite];
      let drawnVeins = 0;
      const placedLbls = [];
      const minGap2 = this.zoom > 0.52 ? (26 * 26) : (18 * 18);
      const canPlaceLbl = (lx, ly) => {
        for (let k = 0; k < placedLbls.length; k += 2) {
          const dx = placedLbls[k] - lx, dy = placedLbls[k + 1] - ly;
          if (dx * dx + dy * dy < minGap2) return false;
        }
        placedLbls.push(lx, ly);
        return true;
      };
      if (engine.nodes) {
        const minTier = this.zoom > 0.65 ? 2 : (this.zoom > 0.45 ? 1 : 0);
        const maxVeins = this.zoom > 0.65 ? 24 : 48;
        for (let wantTier = 4; wantTier >= minTier && drawnVeins < maxVeins; wantTier--) {
          for (let i = 0; i < engine.nodes.length && drawnVeins < maxVeins; i++) {
            const nd = engine.nodes[i];
            if ((nd.tier || 0) !== wantTier || nd.amount <= 0.1 || !_rendIsRevealed(engine, nd.x, nd.y)) continue;
            const np = this.worldToScreen(nd.x, nd.y, 0.003);
            if (!np.visible || !canPlaceLbl(np.x, np.y)) continue;
            drawnVeins++;
            const col = tierCols[wantTier] || TOKENS.common;
            // Diamond tier pip
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(np.x + 5, np.y - 3); ctx.lineTo(np.x + 8, np.y);
            ctx.lineTo(np.x + 5, np.y + 3); ctx.lineTo(np.x + 2, np.y);
            ctx.closePath();
            ctx.fill();
            const shortCode = GAME.resources[wantTier]?.short || 'RES';
            ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.fillStyle = 'rgba(226, 236, 248, 0.90)';
            ctx.fillText(`T${wantTier + 1} ${shortCode} ${Math.round(nd.amount)}${nd.contested ? ' !' : ''}`, np.x + 11, np.y + 2);
            // 28x3 remaining ratio bar
            const pct = Math.max(0, Math.min(1, nd.amount / Math.max(1, nd.maxAmount || nd.amount)));
            ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
            ctx.fillRect(np.x + 11, np.y + 5, 28, 3);
            ctx.fillStyle = col;
            ctx.fillRect(np.x + 11, np.y + 5, Math.max(1, 28 * pct), 3);
          }
        }
        // Subtle depleted scar tags at close zoom
        if (this.zoom < 0.26) {
          ctx.font = '500 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          let scarsShown = 0;
          for (let i = 0; i < engine.nodes.length && scarsShown < 16; i++) {
            const nd = engine.nodes[i];
            if (nd.amount > 0.1 || !_rendIsRevealed(engine, nd.x, nd.y)) continue;
            const np = this.worldToScreen(nd.x, nd.y, 0.002);
            if (!np.visible) continue;
            scarsShown++;
            ctx.fillStyle = 'rgba(154, 164, 178, 0.48)';
            ctx.fillText('SCAR · 0%', np.x + 8, np.y + 2);
          }
        }
      }
      if (engine.vents) {
        ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        let drawnVents = 0;
        const maxVents = this.zoom > 0.65 ? 8 : 32;
        for (let v = 0; v < engine.vents.length && drawnVents < maxVents; v++) {
          const vt = engine.vents[v];
          if (!_rendIsRevealed(engine, vt.x, vt.y)) continue;
          const vp = this.worldToScreen(vt.x, vt.y, 0.003);
          if (!vp.visible || !canPlaceLbl(vp.x, vp.y)) continue;
          drawnVents++;
          ctx.fillStyle = TOKENS.vent;
          ctx.fillText(`VENT +${vt.output.toFixed(1)}E/s`, vp.x + 10, vp.y + 3);
        }
      }
      if (engine.orbitalNodes) {
        ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        for (let oi = 0; oi < engine.orbitalNodes.length; oi++) {
          const nd = engine.orbitalNodes[oi];
          if ((nd.amount !== undefined ? nd.amount : 1) <= 0.1) continue;
          const unlocked = (!nd.isNearOrbit && Boolean(engine.lowOrbitUnlocked)) ||
                           (nd.isNearOrbit && Boolean(engine.nearOrbitUnlocked));
          if (!unlocked) continue;
          const op = _rendOrbitalPos(nd, this._orbDriftTime);
          if (this._isOccludedByPlanet(op[0], op[1], op[2])) continue;
          const sp = this._project3D(op[0], op[1], op[2]);
          if (!sp.visible) continue;
          const col = tierCols[nd.tier] || TOKENS.nevenite;
          const maxAmt = Math.max(1, nd.maxAmount || (nd.isNearOrbit ? 950 : 650));
          const pct = Math.max(0, Math.min(1, (nd.amount !== undefined ? nd.amount : maxAmt) / maxAmt));
          let beamActive = Boolean(nd.tethered);
          if (beamActive && Number.isFinite(nd.anchorX) && Number.isFinite(nd.anchorY)) {
            const au = worldToUnitSphere(nd.anchorX, nd.anchorY);
            if (au[0] * op[3] + au[1] * op[4] + au[2] * op[5] <= -0.05) beamActive = false;
          }
          ctx.fillStyle = col;
          ctx.fillText(`ORB T${(nd.tier || 0) + 1} · ${Math.round(nd.amount || 0)}${beamActive ? ' · TETHER' : ''}`, sp.x + 10, sp.y + 2);
          ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
          ctx.fillRect(sp.x + 10, sp.y + 5, 28, 3);
          ctx.fillStyle = col;
          ctx.fillRect(sp.x + 10, sp.y + 5, Math.max(1, 28 * pct), 3);
        }
      }
      ctx.restore();
    }

    // Floating temperament shift labels (gated on _rendIsRevealed)
    if (engine.fxFloaters) {
      ctx.textAlign = 'center';
      for (let k = 0; k < engine.fxFloaters.length; k++) {
        const fl = engine.fxFloaters[k];
        if (fl.liveOnly ? !_rendIsLive(engine, fl.x, fl.y) : !_rendIsRevealed(engine, fl.x, fl.y)) continue;
        const fp = this.worldToScreen(fl.x, fl.y, 0.010);
        if (!fp.visible) continue;
        const u = 1 - Math.max(0, fl.ttl / Math.max(0.01, fl.maxTtl || 1.5));
        ctx.globalAlpha = Math.min(1, (1 - u) * 1.4);
        ctx.fillStyle = fl.color || TOKENS.hudText;
        ctx.fillText(fl.text, fp.x, fp.y - 18 - u * 26);
      }
      ctx.globalAlpha = hudFade;
    }

    // === First Apex 3D Target Bracket & Callout Badge (Centered directly on live miraclePrompt probe!) ===
    const mpPos = this._getMiracleWorldPos(engine);
    if (mpPos) {
      const sp = this.worldToScreen(mpPos.wx, mpPos.wy, mpPos.alt + 0.0012);
      if (sp.visible) {
        const catName = (GAME.categories[mpPos.cat]?.name || 'PROBE').toUpperCase();
        const mk = GAME.specTiers[(mpPos.tier || 1) - 1]?.label || `MK-${mpPos.tier || 1}`;
        const pulse = Math.sin(t * 4.2);
        const bR = 26 + pulse * 2.4;
        const arm = 9;

        ctx.save();
        ctx.globalAlpha = 1.0;

        // 1. Slow-rotating outer dashed gold reticle ring
        ctx.strokeStyle = 'rgba(245, 190, 65, 0.56)';
        ctx.lineWidth = 1.15;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, bR + 12, t * 0.45, t * 0.45 + REND_TWO_PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // 2. Crisp rotating 4-corner L-bracket directly centered on the live Apex probe
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(t * 0.22);
        ctx.strokeStyle = TOKENS.revelation;
        ctx.lineWidth = 1.85;
        ctx.shadowColor = 'rgba(5, 8, 13, 0.88)';
        ctx.shadowBlur = 4;
        ctx.beginPath();
        for (let c = 0; c < 4; c++) {
          ctx.rotate(Math.PI * 0.5);
          ctx.moveTo(bR - arm, -bR); ctx.lineTo(bR, -bR); ctx.lineTo(bR, -bR + arm);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();

        // 3. Callout badge + hairline leader directly above bracket
        const badgeText = `APEX ${catName} · ${mk}`;
        ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        const tw = ctx.measureText(badgeText).width;
        const bw = tw + 16, bh = 20;
        const bx = sp.x - bw * 0.5;
        const by = Math.max(54, sp.y - bR - 36);
        ctx.strokeStyle = 'rgba(245, 190, 65, 0.72)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(sp.x, by + bh);
        ctx.lineTo(sp.x, sp.y - bR - 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(6, 10, 16, 0.86)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
        ctx.fillStyle = TOKENS.neveniteHot;
        ctx.textAlign = 'center';
        ctx.fillText(badgeText, sp.x, by + 13.5);
        ctx.restore();
      }
    }

    // === R20 Equatorial Limb Pulses (Off-Hemisphere Directional Beacons, Clickable via pickLimbPulseAt) ===
    this._drawEquatorialLimbPulses(ctx, engine, t, mpPos, quake);

    ctx.restore();
  }

  _drawEquatorialLimbPulses(ctx, engine, t, mpPos, quake) {
    const candidates = [];
    const pushCand = (prio, x, y, color, label, kind) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const u = worldToUnitSphere(x, y);
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (c.u[0] * u[0] + c.u[1] * u[1] + c.u[2] * u[2] > 0.96) {
          if (prio > c.prio) {
            c.prio = prio; c.x = x; c.y = y; c.u = u; c.color = color; c.label = label; c.kind = kind;
          }
          return;
        }
      }
      candidates.push({ prio, x, y, u, color, label, kind });
    };

    if (mpPos) {
      pushCand(100, mpPos.wx, mpPos.wy, TOKENS.revelation, 'APEX', 'apex');
    }
    if (engine.collapsePrompt && Number.isFinite(engine.collapsePrompt.x) && Number.isFinite(engine.collapsePrompt.y)) {
      pushCand(95, engine.collapsePrompt.x, engine.collapsePrompt.y, TOKENS.threat, (engine.collapsePrompt.name || 'COLLAPSE').toUpperCase(), 'collapse');
    }
    if (quake) {
      pushCand(85, quake.x, quake.y, TOKENS.quake, 'QUAKE', 'quake');
    }
    if (engine.limbAlerts) {
      for (let i = 0; i < engine.limbAlerts.length; i++) {
        const al = engine.limbAlerts[i];
        if ((al.ttl !== undefined ? al.ttl : 1) <= 0) continue;
        pushCand(75, al.x, al.y, al.color || TOKENS.nevenite, (al.label || al.kind || 'ALERT').toUpperCase(), al.kind || 'alert');
      }
    }
    if (engine.conflicts) {
      let cAdded = 0;
      for (let i = 0; i < engine.conflicts.length && cAdded < 3; i++) {
        const cf = engine.conflicts[i];
        if (!_rendIsLive(engine, cf.x, cf.y)) continue;
        cAdded++;
        pushCand(65, cf.x, cf.y, TOKENS.threat, 'SKIRMISH', 'conflict');
      }
    }
    if (engine.blackBoxes) {
      for (let i = 0; i < engine.blackBoxes.length && i < 2; i++) {
        const bb = engine.blackBoxes[i];
        if (!_rendIsRevealed(engine, bb.x, bb.y)) continue;
        pushCand(60, bb.x, bb.y, TOKENS.revelation, 'BLACK BOX', 'blackbox');
      }
    }
    if (engine.pings) {
      for (let i = 0; i < engine.pings.length; i++) {
        const p = engine.pings[i];
        pushCand(50, p.x, p.y, p.color || TOKENS.nevenite, `${(p.label || 'PING').toUpperCase()} PING`, 'ping');
      }
    }
    if (this.zoom >= 0.45 && engine.rivals) {
      for (let i = 0; i < engine.rivals.length; i++) {
        const rv = engine.rivals[i];
        if (!rv.alive || !_rendIsLive(engine, rv.x, rv.y)) continue;
        if (rv.hp < (rv.maxHp || 100) * 0.85) {
          pushCand(40, rv.x, rv.y, rv.species?.rivalColor || TOKENS.rivalA, (rv.name || 'RIVAL').toUpperCase(), 'rival');
        }
      }
    }

    if (candidates.length === 0) return;
    candidates.sort((a, b) => b.prio - a.prio);

    const E = this._eye;
    const dE = Math.hypot(E[0], E[1], E[2]) || 1.05;
    const cxAxis = E[0] / dE, cyAxis = E[1] / dE, czAxis = E[2] / dE;
    const rHorizon = Math.min(1.0, dE * 0.992);
    const horizonCos = rHorizon / dE;
    const rLimb = 1.036;
    const cosH = Math.min(0.995, rLimb / Math.max(rLimb + 0.005, dE));
    const sinH = Math.sqrt(Math.max(0, 1 - cosH * cosH));
    const vMat = this._view;

    const minPrio = this.zoom < 0.45 ? 65 : 0;
    let placed = 0;

    ctx.save();
    ctx.globalAlpha = 1.0;

    for (let idx = 0; idx < candidates.length && placed < 8; idx++) {
      const ev = candidates[idx];
      if (ev.prio < minPrio) continue;
      const U = ev.u;
      const dotUC = U[0] * cxAxis + U[1] * cyAxis + U[2] * czAxis;

      const sp = this.worldToScreen(ev.x, ev.y, 0.004);
      const onScreen = sp.visible && dotUC >= horizonCos &&
        sp.x >= 32 && sp.x <= this.w - 32 && sp.y >= 48 && sp.y <= this.h - 48;
      if (onScreen) continue;

      // Project U onto limb plane orthogonal to C (with exact antipode guard!)
      let tx = U[0] - dotUC * cxAxis;
      let ty = U[1] - dotUC * cyAxis;
      let tz = U[2] - dotUC * czAxis;
      let tLen = Math.hypot(tx, ty, tz);
      if (tLen < 1e-5) {
        tx = this._camBasis.right[0];
        ty = this._camBasis.right[1];
        tz = this._camBasis.right[2];
        tLen = Math.hypot(tx, ty, tz) || 1;
      }
      tx /= tLen; ty /= tLen; tz /= tLen;

      // Exact 3D tangent limb point L on glowing atmosphere silhouette
      const lx = rLimb * (cosH * cxAxis + sinH * tx);
      const ly = rLimb * (cosH * cyAxis + sinH * ty);
      const lz = rLimb * (cosH * czAxis + sinH * tz);
      const lp = this._project3D(lx, ly, lz);
      const lpOut = this._project3D(lx + tx * 0.05, ly + ty * 0.05, lz + tz * 0.05);

      let sx, sy, dirX, dirY;
      if (lp.visible && lp.x >= 44 && lp.x <= this.w - 44 && lp.y >= 64 && lp.y <= this.h - 86) {
        sx = lp.x; sy = lp.y;
        const ox = lpOut.x - lp.x, oy = lpOut.y - lp.y;
        const oLen = Math.hypot(ox, oy) || 1;
        dirX = ox / oLen; dirY = oy / oLen;
      } else {
        const vx = vMat[0] * tx + vMat[4] * ty + vMat[8]  * tz;
        const vy = vMat[1] * tx + vMat[5] * ty + vMat[9]  * tz;
        const vLen = Math.hypot(vx, vy) || 1;
        dirX = vx / vLen; dirY = -vy / vLen;
        const halfW = Math.max(80, this.w * 0.5 - 52);
        const halfH = Math.max(80, this.h * 0.5 - 92);
        const scaleX = Math.abs(dirX) > 1e-4 ? halfW / Math.abs(dirX) : 1e9;
        const scaleY = Math.abs(dirY) > 1e-4 ? halfH / Math.abs(dirY) : 1e9;
        const edgeT = Math.min(scaleX, scaleY);
        sx = this.w * 0.5 + dirX * edgeT;
        sy = this.h * 0.5 + dirY * edgeT;
      }

      if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;

      // Bounded multi-pass relaxation ensuring >= 30px clearance (> 24px pick radius) even along clamped viewport corners
      const minX = 40, maxX = Math.max(41, this.w - 40);
      const minY = 64, maxY = Math.max(65, this.h - 86);
      const minSep = 30;
      for (let pass = 0; pass < 10; pass++) {
        let movedAny = false;
        for (let p = 0; p < this._limbPulses.length; p++) {
          const prev = this._limbPulses[p];
          let ddx = sx - prev.sx, ddy = sy - prev.sy;
          let dd = Math.hypot(ddx, ddy);
          if (dd < minSep) {
            movedAny = true;
            const need = (minSep - dd) + 2;
            let uxP, uyP;
            if (dd > 1.0) {
              uxP = ddx / dd; uyP = ddy / dd;
            } else {
              uxP = -dirY; uyP = dirX;
            }
            let candX = Math.max(minX, Math.min(maxX, sx + uxP * need));
            let candY = Math.max(minY, Math.min(maxY, sy + uyP * need));
            // If clamping against a viewport edge collapsed the push, slide along the free edge tangent instead
            if (Math.hypot(candX - prev.sx, candY - prev.sy) < minSep - 0.5) {
              const onHorizEdge = (sy <= minY + 4 || sy >= maxY - 4);
              const onVertEdge = (sx <= minX + 4 || sx >= maxX - 4);
              const sign = (p & 1) === 0 ? 1 : -1;
              if (onHorizEdge && !onVertEdge) {
                const sDir = sx >= this.w * 0.5 ? -1 : 1;
                candX = Math.max(minX, Math.min(maxX, prev.sx + sDir * (minSep + 2)));
                if (Math.hypot(candX - prev.sx, candY - prev.sy) < minSep - 0.5) {
                  candX = Math.max(minX, Math.min(maxX, prev.sx - sDir * (minSep + 2)));
                }
              } else if (onVertEdge && !onHorizEdge) {
                const sDir = sy >= this.h * 0.5 ? -1 : 1;
                candY = Math.max(minY, Math.min(maxY, prev.sy + sDir * (minSep + 2)));
              } else {
                const invX = sx < this.w * 0.5 ? 1 : -1;
                const invY = sy < this.h * 0.5 ? 1 : -1;
                candX = Math.max(minX, Math.min(maxX, sx + invX * (minSep * 0.85)));
                candY = Math.max(minY, Math.min(maxY, sy + invY * (minSep * 0.85) * sign));
              }
            }
            sx = candX; sy = candY;
          }
        }
        if (!movedAny) break;
      }

      this._limbPulses.push({
        sx, sy,
        wx: ev.x, wy: ev.y,
        x: ev.x,  y: ev.y,
        label: ev.label,
        color: ev.color,
        kind: ev.kind,
        r: 24
      });
      placed++;

      // Draw crisp glowing limb pulse arc, directional chevron, diamond core & dark-glass pill
      const uPulse = (t * 1.4 + idx * 0.37) % 1.0;
      const pRad = 9 + uPulse * 11;
      ctx.save();
      ctx.strokeStyle = ev.color;
      ctx.globalAlpha = (1.0 - uPulse) * 0.72;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(sx, sy, pRad, 0, REND_TWO_PI);
      ctx.stroke();

      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 1.8;
      const perpX = -dirY, perpY = dirX;
      ctx.beginPath();
      ctx.moveTo(sx + dirX * 3 + perpX * 6, sy + dirY * 3 + perpY * 6);
      ctx.lineTo(sx + dirX * 11,            sy + dirY * 11);
      ctx.lineTo(sx + dirX * 3 - perpX * 6, sy + dirY * 3 - perpY * 6);
      ctx.stroke();

      // Bright center diamond
      ctx.fillStyle = ev.color;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 3.6); ctx.lineTo(sx + 3.6, sy);
      ctx.lineTo(sx, sy + 3.6); ctx.lineTo(sx - 3.6, sy);
      ctx.closePath();
      ctx.fill();

      // Compact dark-glass label pill (clear of top/bottom HUD chrome)
      ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      const tw = ctx.measureText(ev.label).width;
      const bw = tw + 12, bh = 16;
      const lxPill = Math.max(bw * 0.5 + 10, Math.min(this.w - bw * 0.5 - 10, sx + dirX * 22));
      const lyPill = Math.max(66, Math.min(this.h - 82, sy + dirY * 18));
      ctx.fillStyle = 'rgba(6, 9, 14, 0.84)';
      ctx.fillRect(lxPill - bw * 0.5, lyPill - bh * 0.5, bw, bh);
      ctx.strokeStyle = ev.color;
      ctx.lineWidth = 1.0;
      ctx.strokeRect(lxPill - bw * 0.5 + 0.5, lyPill - bh * 0.5 + 0.5, bw - 1, bh - 1);
      ctx.fillStyle = TOKENS.hudText;
      ctx.textAlign = 'center';
      ctx.fillText(ev.label, lxPill, lyPill + 3.2);
      ctx.restore();
    }

    ctx.restore();
  }

  pickLimbPulseAt(sx, sy) {
    if (!this._limbPulses || this._limbPulses.length === 0) return null;
    let best = null;
    let bestD = 26;
    for (let i = 0; i < this._limbPulses.length; i++) {
      const lp = this._limbPulses[i];
      const hitR = lp.r || 24;
      const d = Math.hypot(lp.sx - sx, lp.sy - sy);
      if (d <= hitR && d < bestD) {
        bestD = d;
        best = lp;
      }
    }
    return best
      ? { wx: best.wx, wy: best.wy, x: best.x, y: best.y, label: best.label, color: best.color }
      : null;
  }

  pickHivemindAt(sx, sy, engine) {
    if (engine.phase === 'intro') return null;
    if (engine.bivouacs && engine.bivouacs[0]) {
      const cp = this.worldToScreen(engine.bivouacs[0].x, engine.bivouacs[0].y, 0.004);
      if (cp.visible && Math.hypot(cp.x - sx, cp.y - sy) < 40) return { type: 'player' };
    }
    if (engine.rivals) {
      for (const rv of engine.rivals) {
        if (!rv.alive || !_rendIsRevealed(engine, rv.x, rv.y)) continue;
        const rp = this.worldToScreen(rv.x, rv.y, 0.004);
        if (rp.visible && Math.hypot(rp.x - sx, rp.y - sy) < 34) return { type: 'rival', rival: rv };
      }
    }
    return null;
  }

  pickProbeAt(sx, sy, engine) {
    if (this.zoom > 0.55 || engine.phase === 'intro') return -1;
    let bestD = 18, bestIdx = -1;
    const activeIds = engine._activeIds;
    const activeLen = engine._internal ? engine._internal.activeLen : (activeIds ? activeIds.length : 0);
    const useActiveIds = activeIds && activeLen > 0;
    const loopLen = useActiveIds ? activeLen : engine.maxProbes;
    for (let idx = 0; idx < loopLen; idx++) {
      const i = useActiveIds ? activeIds[idx] : idx;
      if (!engine.alive[i]) continue;
      // STRICT 3-state Fog gating: never reveal or hover invisible enemies in Collapsed Dim Memory!
      if (engine.faction[i] !== 0 && !_rendIsLive(engine, engine.px[i], engine.py[i])) continue;
      const pAlt = (engine.isAerial && engine.isAerial[i] === 1) ? 0.014 : 0.002;
      const ip = this.simInterp ? this.simInterp.at(engine, i) : null;
      const p = this.worldToScreen(ip ? ip[0] : engine.px[i], ip ? ip[1] : engine.py[i], pAlt);
      if (!p.visible) continue;
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    return bestIdx;
  }

  pickEntityAt(sx, sy, engine) {
    if (engine.phase === 'intro') {
      this.hoveredProbeIdx = -1;
      return null;
    }

    const limbHit = this.pickLimbPulseAt(sx, sy);
    if (limbHit) {
      this.hoveredProbeIdx = -1;
      return `${limbHit.label} (Far Hemisphere) · Click to spin globe`;
    }

    const pIdx = this.pickProbeAt(sx, sy, engine);
    this.hoveredProbeIdx = pIdx;
    if (pIdx >= 0) {
      const catName = (engine.isAerial && engine.isAerial[pIdx]) ? 'Sky-Scout' : (GAME.categories[engine.cat[pIdx]]?.name || 'Probe');
      const mk = GAME.specTiers[(engine.tier[pIdx] || 1) - 1]?.label || 'MK-I';
      const actName = REND_ACT_NAMES[engine.action ? engine.action[pIdx] : 0] || 'Active';
      const facTag = engine.faction[pIdx] === 0 ? '' : (engine.faction[pIdx] === 255 ? 'Aberrant · ' : 'Rival · ');
      const ct = engine.cargoType ? engine.cargoType[pIdx] : 0;
      const cargoTag = engine.cargo && engine.cargo[pIdx] > 0.4 ? ` · ${REND_CARGO_NAMES[ct] || 'Mass'}` : '';
      return `${facTag}${catName} ${mk} · ${actName}${cargoTag}`;
    }

    if (engine.bivouacs && engine.bivouacs[0]) {
      const coreP = this.worldToScreen(engine.bivouacs[0].x, engine.bivouacs[0].y, 0.004);
      if (coreP.visible && Math.hypot(coreP.x - sx, coreP.y - sy) < 40) {
        const net = Number.isFinite(engine.energyNet) ? engine.energyNet : 0;
        const sign = net >= 0 ? '+' : '';
        const pExh = Math.round((engine.exhaustion || 0) * 100);
        return `${engine.playerSpecies?.name || 'Myrmidon'} Core · Energy ${Math.round(engine.energy || 0)}/${Math.round(engine.energyCap || 100)} (${sign}${net.toFixed(1)}/s) · Exhaustion ${pExh}% · Click for Chronicle`;
      }
    }

    if (engine.rivals) {
      for (const rv of engine.rivals) {
        if (!rv.alive || !_rendIsRevealed(engine, rv.x, rv.y)) continue;
        const rp = this.worldToScreen(rv.x, rv.y, 0.004);
        if (rp.visible && Math.hypot(rp.x - sx, rp.y - sy) < 34) {
          const isLive = _rendIsLive(engine, rv.x, rv.y);
          const ls = rv.lastSeen || null;
          const hpPct = isLive
            ? Math.max(0, Math.min(100, Math.round((rv.hp / Math.max(1, rv.maxHp || 100)) * 100)))
            : (ls ? ls.hpPct : Math.max(0, Math.min(100, Math.round((rv.hp / Math.max(1, rv.maxHp || 100)) * 100))));
          const rvExh = Math.round((isLive ? (rv.exhaustion || 0) : (ls ? (ls.exhaustion || 0) : 0)) * 100);
          return isLive
            ? `${rv.name} · ${hpPct}% Core · ${Math.round(rv.probes || 0).toLocaleString()} probes · Exhaustion ${rvExh}% · Click for Chronicle`
            : `${rv.name} · ${hpPct}% Core · Exhaustion ${rvExh}% (${ls ? `last seen W${ls.windowNum}` : 'Last Known'}) · Click for Chronicle`;
        }
      }
    }

    if (engine.vents) {
      for (const vt of engine.vents) {
        if (!_rendIsRevealed(engine, vt.x, vt.y)) continue;
        const vp = this.worldToScreen(vt.x, vt.y, 0.002);
        if (vp.visible && Math.hypot(vp.x - sx, vp.y - sy) < 26) {
          return `Thermal Vent · +${vt.output.toFixed(1)} Energy/s`;
        }
      }
    }

    if (engine.nodes) {
      for (const nd of engine.nodes) {
        if (!_rendIsRevealed(engine, nd.x, nd.y)) continue;
        const np = this.worldToScreen(nd.x, nd.y, 0.002);
        if (np.visible && Math.hypot(np.x - sx, np.y - sy) < 26) {
          if (nd.amount <= 0.1) {
            return `${GAME.resources[nd.tier].name} · Depleted Strip-Mining Scar`;
          }
          return `${GAME.resources[nd.tier].name} · ${Math.round(nd.amount).toLocaleString()} remaining`;
        }
      }
    }

    return null;
  }
}
