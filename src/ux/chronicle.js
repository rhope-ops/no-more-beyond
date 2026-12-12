// M2.5 M4 (Wave A5.3d) R84 Mission Chronicle + R91 Phylogeny SVG.
// Pure module: samples, pure-SVG sparklines and a downloadable JSON card with no personal data.
import { GAME } from '../catalog.js';
import { M25_VERSION, M25_FLOW_CELLS } from '../sim/m25.js';

export const CHRONICLE_MAX_SAMPLES = 480;
export const CHRONICLE_SERIES = Object.freeze(['probes', 'planetMass', 'territory']);

export function createChronicle(everySec = GAME.m25Ux.timelapse.snapshotEverySec) {
  return { everySec, nextT: 0, samples: [], milestones: [] };
}

function finiteOr(v, fb = 0) {
  return Number.isFinite(v) ? v : fb;
}

// Territory share from the M2.5 RG8 territory texture (R = owner | 0x80 truce, 255 = none).
export function territoryShareFromTex(terrTex, faction = 0) {
  if (!terrTex || terrTex.length < M25_FLOW_CELLS * 2) return 0;
  let mine = 0;
  for (let c = 0; c < M25_FLOW_CELLS; c++) {
    const r = terrTex[c * 2];
    if (r !== 255 && (r & 0x0F) === faction && terrTex[c * 2 + 1] > 0) mine++;
  }
  return mine / M25_FLOW_CELLS;
}

export function sampleChronicleFromEngine(engine) {
  const probes = engine && typeof engine.getLogicalPlayerProbes === 'function'
    ? engine.getLogicalPlayerProbes()
    : (engine ? engine.playerProbeCount : 0);
  return {
    t: finiteOr(engine ? engine.totalTime : 0),
    probes: Math.max(0, finiteOr(probes)),
    planetMass: Math.max(0, finiteOr(engine ? engine.remainingPlanetMass : 0)),
    territory: engine && engine.m25 ? territoryShareFromTex(engine.m25.terrTex, 0) : 0
  };
}

// Adds a sample every `everySec` of sim time; halves the list (keep first/last) at the cap.
export function maybeSampleChronicle(ch, simTime, sampleFn) {
  if (!ch || !Number.isFinite(simTime) || simTime < ch.nextT) return false;
  const s = sampleFn();
  ch.samples.push({
    t: finiteOr(s.t, simTime),
    probes: finiteOr(s.probes),
    planetMass: finiteOr(s.planetMass),
    territory: finiteOr(s.territory)
  });
  if (ch.samples.length > CHRONICLE_MAX_SAMPLES) {
    const last = ch.samples[ch.samples.length - 1];
    ch.samples = ch.samples.filter((_, i) => i === 0 || i % 2 === 0);
    if (ch.samples[ch.samples.length - 1] !== last) ch.samples.push(last);
  }
  ch.nextT = simTime + ch.everySec;
  return true;
}

export function addChronicleMilestone(ch, t, label) {
  if (!ch || typeof label !== 'string' || !label) return;
  if (ch.milestones.length >= 64) return;
  ch.milestones.push({ t: finiteOr(t), label: label.toUpperCase().slice(0, 48) });
}

// Polyline points for one series. Short runs (< 2 points) get a flat baseline; never NaN (E71 / A73).
export function buildSparklinePoints(values, w, h, pad = 2) {
  const W = Math.max(4, finiteOr(w, 120));
  const H = Math.max(4, finiteOr(h, 28));
  const vals = (Array.isArray(values) ? values : []).map((v) => finiteOr(v));
  if (vals.length === 0) vals.push(0);
  if (vals.length === 1) vals.push(vals[0]);
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of vals) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = hi - lo;
  const n = vals.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const x = pad + (W - 2 * pad) * (i / (n - 1));
    const y = span > 0 ? (H - pad) - (H - 2 * pad) * ((vals[i] - lo) / span) : H / 2;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const SERIES_LABEL = Object.freeze({ probes: 'PROBES', planetMass: 'PLANET MASS', territory: 'TERRITORY' });
const SERIES_COLOR = Object.freeze({ probes: '#7fe3ff', planetMass: '#ffc46b', territory: '#9dff9a' });

// Inline pure-SVG sparkline panel (no external assets, no script).
export function buildChronicleSvg(ch, w = 240, rowH = 30) {
  const samples = ch && Array.isArray(ch.samples) ? ch.samples : [];
  const W = Math.max(60, finiteOr(w, 240));
  const RH = Math.max(16, finiteOr(rowH, 30));
  const labelW = 86;
  const lineW = W - labelW;
  const rows = CHRONICLE_SERIES.map((key, r) => {
    const vals = samples.map((s) => s[key]);
    const pts = buildSparklinePoints(vals, lineW, RH - 6);
    const y = r * RH;
    return `<g transform="translate(0 ${y})"><text x="0" y="${(RH / 2 + 4).toFixed(0)}" fill="#9fb3c8" font-size="10" font-family="monospace">${SERIES_LABEL[key]}</text>`
      + `<g transform="translate(${labelW} 3)"><polyline fill="none" stroke="${SERIES_COLOR[key]}" stroke-width="1.5" points="${pts}"/></g></g>`;
  }).join('');
  const H = RH * CHRONICLE_SERIES.length;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="m25-chronicle-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="MISSION CHRONICLE">${rows}</svg>`;
}

// Downloadable card. Contains only run data: no name, no wall clock, no device data.
export function buildChronicleCard(ch, engine) {
  const samples = ch && Array.isArray(ch.samples) ? ch.samples : [];
  const last = samples[samples.length - 1] || { t: 0, probes: 0, planetMass: 0, territory: 0 };
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, finiteOr(s.probes));
  return {
    kind: 'nmb-mission-chronicle',
    m25Version: M25_VERSION,
    seed: engine && Number.isFinite(engine.seed) ? engine.seed >>> 0 : 0,
    mutators: engine && engine.m25 && Array.isArray(engine.m25.mutators) ? engine.m25.mutators.slice(0, 8) : [],
    windows: engine ? (engine.windowNum | 0) : 0,
    simSeconds: Math.round(finiteOr(last.t)),
    peakProbes: Math.round(peak),
    finalTerritory: Math.round(finiteOr(last.territory) * 1000) / 1000,
    samples: samples.map((s) => [Math.round(finiteOr(s.t)), Math.round(finiteOr(s.probes)), Math.round(finiteOr(s.planetMass)), Math.round(finiteOr(s.territory) * 1000) / 1000]),
    milestones: (ch && Array.isArray(ch.milestones) ? ch.milestones : []).map((m) => ({ t: Math.round(finiteOr(m.t)), label: m.label }))
  };
}

// --- R91 Phylogeny: ecotype counts for one faction from the packed swarm pool ---
export const ECOTYPE_NAMES = Object.freeze(['BASELINE', 'DEEP-EXCAVATOR', 'CRYO-HARDENED', 'ABYSSAL-SKIMMER']);

export function countEcotypes(pool, faction = 0) {
  const out = [0, 0, 0, 0];
  if (!pool || !pool.vboPacked) return out;
  const n = Math.min(pool.activeCount | 0, pool.vboPacked.length);
  for (let i = 0; i < n; i++) {
    const p = pool.vboPacked[i];
    if (((p >>> 6) & 0x0F) !== faction) continue;
    out[(p >>> 14) & 0x03]++;
  }
  return out;
}

// Pure-SVG tree: trunk, one branch per ecotype, branch width by share.
export function buildPhylogenySvg(counts, w = 220, h = 96) {
  const c = (Array.isArray(counts) ? counts : [0, 0, 0, 0]).slice(0, 4).map((v) => Math.max(0, finiteOr(v)));
  while (c.length < 4) c.push(0);
  const total = c.reduce((a, b) => a + b, 0);
  const W = Math.max(80, finiteOr(w, 220));
  const H = Math.max(48, finiteOr(h, 96));
  const rootX = 10;
  const midY = H / 2;
  const forkX = W * 0.28;
  let body = `<line x1="${rootX}" y1="${midY}" x2="${forkX.toFixed(1)}" y2="${midY}" stroke="#9fb3c8" stroke-width="2"/>`;
  for (let i = 0; i < 4; i++) {
    const share = total > 0 ? c[i] / total : 0;
    const y = (H * (i + 0.5)) / 4;
    const sw = (0.75 + share * 5).toFixed(2);
    const endX = forkX + (W * 0.40) * (0.25 + 0.75 * share);
    body += `<polyline fill="none" stroke="${['#7fe3ff', '#ffc46b', '#9dff9a', '#ff8fa3'][i]}" stroke-width="${sw}" points="${forkX.toFixed(1)},${midY} ${(forkX + 12).toFixed(1)},${y.toFixed(1)} ${endX.toFixed(1)},${y.toFixed(1)}"/>`;
    body += `<text x="${(W * 0.70).toFixed(1)}" y="${(y + 3).toFixed(1)}" fill="#c9d6e3" font-size="9" font-family="monospace">${esc(ECOTYPE_NAMES[i])} ${Math.round(share * 100)}%</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" class="m25-phylogeny-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="SWARM PHYLOGENY">${body}</svg>`;
}
