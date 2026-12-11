// M2.5 M4 (Wave A5.3d) HUD logic: R80 Theater Mode (E79), Spatial Threat Ticker, glass-HUD coverage,
// R58 progressive disclosure, 3-tier zoom LOD, prefers-reduced-motion policy and E55 First-Avatar Birth Focus.
// Pure module: no DOM. The DOM layer (src/m25_hud.js) reads these results.
import { GAME } from '../catalog.js';
import { worldToFlowCell, M25_FLOW_CELLS } from '../sim/m25.js';
import { ASM_SLOTS_PER_FAC, ASM_GATHER } from '../sim/m25_coop_avatar.js';
import { flowCellCenter } from './chase_cam.js';

// --- R80 Theater Mode (H) with E79 modal restore and E95 PiP hide ---
export function createTheater() {
  return { on: false };
}

export function toggleTheater(th) {
  th.on = !th.on;
  return th.on;
}

// A blocking modal always restores the chrome (E79); the player's Theater choice returns when it closes.
export function theaterView(th, modalOpen, criticalAlert = false) {
  const hidden = Boolean(th && th.on && !modalOpen);
  return {
    chromeHidden: hidden,
    pipHidden: hidden, // E95
    tickerHidden: hidden,
    alertDot: hidden,
    alertCritical: hidden && Boolean(criticalAlert)
  };
}

// --- R80 Spatial Threat Ticker (<= 3 clickable chips) ---
export const THREAT_KINDS = Object.freeze({
  bolide: Object.freeze({ sev: 4, label: 'BOLIDE INCOMING' }),
  chain: Object.freeze({ sev: 3, label: 'CHAIN UNDER ATTACK' }),
  schism: Object.freeze({ sev: 2, label: 'SCHISM RISK' }),
  phage: Object.freeze({ sev: 2, label: 'PHAGE DETECTED' }),
  choir: Object.freeze({ sev: 1, label: 'CHOIR STALLED' })
});

const TICK_HZ = 10;

// Read live M2.5 state into plain threat candidates { kind, key, x, y, sev, label }.
export function snapshotThreats(engine) {
  const out = [];
  const m = engine && engine.m25;
  if (!m || !m.enabled) return out;
  const tick = m.tick | 0;
  const hold = Math.round(GAME.m25Ux.hud.tickerHoldSec * TICK_HZ);
  const coop = m.coop;
  const push = (kind, key, x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    out.push({ kind, key, x, y, sev: THREAT_KINDS[kind].sev, label: THREAT_KINDS[kind].label });
  };
  if (coop) {
    if (Array.isArray(coop.pendingBolides)) {
      for (let i = 0; i < coop.pendingBolides.length; i++) {
        const b = coop.pendingBolides[i];
        if (b) push('bolide', `bolide:${b.id ?? i}`, b.x, b.y);
      }
    }
    if (coop.lastBolideCell >= 0 && (tick - (coop.lastBolideTick | 0)) <= hold) {
      const p = flowCellCenter(coop.lastBolideCell);
      push('bolide', `bolide:c${coop.lastBolideCell}`, p.x, p.y);
    }
    // Phage: a fresh CRISPR window on the player means a phage strike just landed.
    const crispr = coop.crisprUntil ? coop.crisprUntil[0] : 0;
    if (crispr > tick && (crispr - tick) >= 1800 - hold) {
      const core = engine.bivouacs && engine.bivouacs[0];
      if (core) push('phage', 'phage:0', core.x, core.y);
    }
    for (let s = 0; s < ASM_SLOTS_PER_FAC; s++) {
      if (coop.asmState[s] !== ASM_GATHER) continue;
      if (coop.asmHave[s] >= coop.asmNeed[s]) continue;
      if ((coop.asmDeadline[s] - tick) > 100) continue;
      const p = flowCellCenter(coop.asmCell[s]);
      push('choir', `choir:${s}`, p.x, p.y);
    }
  }
  // R91 / E93: telegraphed Rogue Schism (player hive drifting toward a split).
  const eng = m.engines;
  if (eng && eng.schismTimer && eng.schismTimer[0] > 0 && eng.schismTimer[0] < 600) {
    const core = engine.bivouacs && engine.bivouacs[0];
    if (core) push('schism', 'schism:0', core.x >= 0 ? core.x - 1 : core.x + 1, core.y); // far hemisphere
  }
  const ch = m.chains;
  const cfc = m.swarm64k && m.swarm64k.cellFactionCounts;
  if (ch && cfc) {
    for (let s = 0; s < ch.active.length; s++) {
      if (!ch.active[s] || ch.faction[s] !== 0) continue;
      const c = worldToFlowCell(ch.anchorX[s], ch.anchorY[s]);
      let hostile = 0;
      for (let f = 1; f < 16; f++) hostile += cfc[f * M25_FLOW_CELLS + c] | 0;
      if (hostile > 0) push('chain', `chain:${s}`, ch.anchorX[s], ch.anchorY[s]);
    }
  }
  return out;
}

export function selectTickerChips(candidates, max = GAME.m25Ux.hud.tickerMax) {
  const cap = Math.max(0, Math.min(3, max | 0));
  const seen = new Set();
  const list = [];
  const src = Array.isArray(candidates) ? candidates.slice() : [];
  src.sort((a, b) => (b.sev - a.sev) || (a.key < b.key ? -1 : (a.key > b.key ? 1 : 0)));
  for (let i = 0; i < src.length && list.length < cap; i++) {
    const c = src[i];
    if (!c || seen.has(c.key) || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
    seen.add(c.key);
    list.push(c);
  }
  return list;
}

// Camera snap target for a clicked chip.
export function tickerCameraTarget(chip) {
  if (!chip || !Number.isFinite(chip.x) || !Number.isFinite(chip.y)) return null;
  return { x: chip.x, y: chip.y, zoom: GAME.m25Ux.hud.tickerZoom, tilt: GAME.m25Ux.hud.tickerTilt };
}

// --- R80 Glass-Instrument HUD coverage ---
// Rects the glass HUD may cover: two edge strips, ticker chips inside the top strip, optional PiP.
export function glassHudRects(vw, vh, opts = {}) {
  const hud = GAME.m25Ux.hud;
  const pip = GAME.m25Ux.pip;
  const rects = [
    { name: 'top', x: 0, y: 0, w: vw, h: hud.topStripPx },
    { name: 'bottom', x: 0, y: vh - hud.bottomStripPx, w: vw, h: hud.bottomStripPx }
  ];
  const chips = Math.max(0, Math.min(3, opts.tickerChips | 0));
  for (let i = 0; i < chips; i++) {
    rects.push({ name: `chip${i}`, x: vw / 2 - 240 + i * 160, y: 7, w: 152, h: 22 });
  }
  if (opts.codexButton) {
    rects.push({ name: 'codexBtn', x: vw - pip.marginPx - 32, y: vh - pip.bottomPx - pip.sizePx - 40, w: 32, h: 32 });
  }
  if (opts.pip) {
    rects.push({ name: 'pip', x: vw - pip.marginPx - pip.sizePx, y: vh - pip.bottomPx - pip.sizePx, w: pip.sizePx, h: pip.sizePx });
  }
  return rects;
}

// Exact union area of axis-aligned rects (coordinate compression), clipped to the viewport.
export function unobstructedFraction(vw, vh, rects) {
  if (!(vw > 0) || !(vh > 0)) return 0;
  const rs = [];
  for (const r of rects || []) {
    if (!r) continue;
    const x0 = Math.max(0, Math.min(vw, r.x));
    const y0 = Math.max(0, Math.min(vh, r.y));
    const x1 = Math.max(0, Math.min(vw, r.x + r.w));
    const y1 = Math.max(0, Math.min(vh, r.y + r.h));
    if (x1 > x0 && y1 > y0 && [x0, y0, x1, y1].every(Number.isFinite)) rs.push([x0, y0, x1, y1]);
  }
  const xs = [...new Set(rs.flatMap((r) => [r[0], r[2]]))].sort((a, b) => a - b);
  const ys = [...new Set(rs.flatMap((r) => [r[1], r[3]]))].sort((a, b) => a - b);
  let covered = 0;
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let j = 0; j + 1 < ys.length; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cy = (ys[j] + ys[j + 1]) / 2;
      if (rs.some((r) => cx > r[0] && cx < r[2] && cy > r[1] && cy < r[3])) {
        covered += (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]);
      }
    }
  }
  return 1 - covered / (vw * vh);
}

// --- R58 Progressive Disclosure Ladder ---
export function deriveDisclosureInputs(engine) {
  if (!engine) return { windowNum: 1, veinsHeld: 0, probes: 0, level: 1, exoticFound: false, lowOrbit: false, conquest: false };
  let veins = 0;
  let exotic = Boolean(engine.resources && engine.resources.exotic > 0);
  const nodes = engine.nodes || [];
  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    if (nd && nd.owner === 0 && nd.amount > 0) {
      veins++;
      if (nd.tier >= 3) exotic = true;
    }
  }
  const probes = typeof engine.getLogicalPlayerProbes === 'function' ? engine.getLogicalPlayerProbes() : (engine.playerProbeCount || 0);
  return {
    windowNum: engine.windowNum | 0,
    veinsHeld: veins,
    probes: Number.isFinite(probes) ? probes : 0,
    level: engine.hivemindLevel | 0,
    exoticFound: exotic,
    lowOrbit: Boolean(engine.lowOrbitUnlocked),
    conquest: engine.phase === 'victory' || engine.convergenceState === 'converged'
  };
}

export function computeM25Disclosure(inp) {
  const d = GAME.m25Ux.disclosure;
  const w = inp.windowNum | 0;
  const fc = w >= 2 && (inp.veinsHeld >= d.fcVeins || inp.probes >= d.fcProbes);
  return {
    quorum: true, // W1: first MK-II Quorum Call story beat only
    fc,
    avatar: w >= 3 && (inp.level >= d.avatarLevel || Boolean(inp.exoticFound)),
    engines: w >= d.enginesWindow || inp.level >= d.enginesLevel,
    chains: Boolean(inp.lowOrbit),
    sling: w >= 7 || Boolean(inp.conquest)
  };
}

// --- R58 3-Tier Zoom LOD ---
export const LOD_SURFACE = 0;
export const LOD_REGION = 1;
export const LOD_ORBIT = 2;

export function zoomLodTier(zoom) {
  const l = GAME.m25Ux.lod;
  const z = Number.isFinite(zoom) ? zoom : 0;
  return z >= l.orbitZoom ? LOD_ORBIT : (z >= l.regionZoom ? LOD_REGION : LOD_SURFACE);
}

// Which zero-draw micro-effects the tier keeps (fine rings are culled at Orbit zoom).
export function lodAllows(tier) {
  return {
    dust: tier === LOD_SURFACE,
    ripples: tier <= LOD_REGION,
    fineRings: tier <= LOD_REGION,
    rail: true
  };
}

// --- A42 prefers-reduced-motion policy ---
export function reducedMotionPolicy(on) {
  const rm = Boolean(on);
  return {
    reduced: rm,
    camSnap: rm, // zero camera animation > 600 ms
    maxCamAnimMs: rm ? 0 : 1200,
    chaseEaseSec: rm ? 0 : GAME.m25Ux.chaseCam.easeSec,
    conquestStep: rm ? 0.25 : 0,
    chainSway: rm ? 0 : 1,
    staticSlingRing: rm,
    staticToast: rm,
    staticStorms: rm
  };
}

export function quantizeConquest(v, reduced) {
  const x = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  return reduced ? Math.round(x * 4) / 4 : x;
}

// --- R58 / E55 First-Avatar 0.10x Birth Focus ---
export function createBirthFocus() {
  return { state: 'idle', t: 0, deferT: 0 };
}

export function requestBirthFocus(bf) {
  if (!bf || bf.state !== 'idle') return false;
  bf.state = 'pending';
  bf.t = 0;
  bf.deferT = 0;
  return true;
}

// Real-time step. Returns { scale, banner, deferred }. Never leaves the sim at 0.10x (E55).
export function stepBirthFocus(bf, dt, modalOpen) {
  const cfg = GAME.m25Ux.birthFocus;
  const d = Math.max(0, Math.min(0.25, Number.isFinite(dt) ? dt : 0));
  const res = { scale: 1, banner: false, deferred: false };
  if (!bf) return res;
  if (bf.state === 'pending' || bf.state === 'deferred') {
    if (modalOpen) {
      bf.state = 'deferred';
      bf.deferT += d;
      res.deferred = true;
      if (bf.deferT >= cfg.maxDeferSec) bf.state = 'done';
      return res;
    }
    bf.state = 'active';
    bf.t = 0;
  }
  if (bf.state === 'active') {
    if (modalOpen) {
      bf.state = 'done'; // a blocking modal ends the focus beat; the sim returns to 1.0x
      return res;
    }
    bf.t += d;
    if (bf.t >= cfg.holdSec) {
      bf.state = 'done';
      return res;
    }
    res.scale = cfg.scale;
    res.banner = true;
  }
  return res;
}
