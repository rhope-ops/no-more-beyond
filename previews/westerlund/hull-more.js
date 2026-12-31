// One more section in a ship, out of the same model: the prototype and the production version of a hull (hull-data.js, special). Only the shipyard draws them; no fight knows them
// more(k, { at, by, test }): k is a ship right after its builder ran, before assemble(). The hull is cut at x = at (units of the model); all that stands in front of the cut goes "by" forward, and what goes through the cut gets that much longer. So no plate is bent and nothing is drawn by hand. The cut must lie where no gun, tank or door stands: the caller chooses it
// test: the new section wears the marks of a test ship: raw plates in green primer between two black and white rings
import { M } from './kit.js';
const PRIMER = [.42, .5, .07], WHITE = [.86, .86, .84], BLACK = [.012, .012, .014], FIELDS = [['pos', 3], ['nor', 3], ['col', 3], ['mat', 4]];
export function more(k, { at, by, test = false }) {
  const go = (x) => (x > at ? x + by : x), num = (a, step = 3) => { if (a) for (let i = 0; i < a.length; i += step) a[i] = go(a[i]); }, vec = (v) => { if (v?.isVector3) v.x = go(v.x); else if (Array.isArray(v) || ArrayBuffer.isView(v)) v[0] = go(v[0]); }, box = (m) => { if (m?.isMatrix4) m.elements[12] = go(m.elements[12]); else if (m) m[12] = go(m[12]); };
  const once = new Set(), each = (v) => { if (v && !once.has(v)) { once.add(v); vec(v); } }; // a point that two things share moves once
  for (const p of k.all) { num(p.pos); each(p.at); for (const e of p.engines) each(e.p); }
  for (const q of k.lids || []) { num(q.pos); each(q.at); }
  for (const q of k.mods) each(q.p); for (const q of k.mouths || []) each(q.p); for (const n in k.marks) each(k.marks[n]);
  for (const b of k.bays || []) box(b.m); for (const b of k.info.berths || []) box(b.m);
  for (const h of k.info.holds || []) each(h.p); for (const u of k.info.units || []) each(u.p);
  if (test) paint(k, at, by); return k;
}
// cuts the triangles along the edges of the rings, then colours what lies in the section. Lamps, glass and dark insides stay as they are
function paint(k, at, by) {
  const ring = by * .05, X = []; for (let i = 0; i <= 4; i++) X.push(at + ring * i, at + by - ring * i); X.sort((a, b) => a - b);
  for (const p of k.all) { if (p.tex) throw new Error('A hull with a skin of its own cannot wear test paint yet.'); for (const x of X) cut(p, x); }
  for (const p of k.all) for (let t = 0; t < p.pos.length / 9; t++) { const x = (p.pos[t * 9] + p.pos[t * 9 + 3] + p.pos[t * 9 + 6]) / 3, m = p.mat[t * 12 + 3]; if (x <= at || x >= at + by || p.mat[t * 12 + 2] > .05 || ![1, 6, 0].includes(m)) continue; const c = [p.col[t * 9], p.col[t * 9 + 1], p.col[t * 9 + 2]]; if (Math.max(...c) < .03) continue; const i = Math.floor(Math.min(x - at, at + by - x) / ring), col = i < 4 ? (i % 2 ? WHITE : BLACK) : PRIMER; for (let v = 0; v < 3; v++) { for (let j = 0; j < 3; j++) p.col[t * 9 + v * 3 + j] = col[j]; for (let j = 0; j < 4; j++) p.mat[t * 12 + v * 4 + j] = M.dark[j]; } }
}
// The first piece takes the place of the triangle and the others go to the end: cargo doors know their triangles by number
function cut(p, x) {
  const n = p.pos.length / 9, get = (t, v) => FIELDS.map(([f, w]) => p[f].slice((t * 3 + v) * w, (t * 3 + v + 1) * w)), mix = (a, b, s) => a.map((l, f) => l.map((q, j) => (f === 0 && j === 0 ? x : q + (b[f][j] - q) * s)));
  for (let t = 0; t < n; t++) { const d = [0, 3, 6].map((i) => { const e = p.pos[t * 9 + i] - x; return Math.abs(e) < 1e-4 ? 0 : e; }); if (!(Math.min(...d) < 0 && Math.max(...d) > 0)) continue; const c = [0, 1, 2].map((v) => get(t, v)), out = [];
    for (const side of [-1, 1]) { const poly = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] * side >= 0) poly.push(c[i]); if (d[i] * d[j] < 0) poly.push(mix(c[i], c[j], d[i] / (d[i] - d[j]))); } for (let i = 1; i + 1 < poly.length; i++) out.push([poly[0], poly[i], poly[i + 1]]); }
    out.forEach((tri, k) => FIELDS.forEach(([f, w], i) => { const v = tri.flatMap((q) => q[i]); if (k) p[f].push(...v); else for (let j = 0; j < w * 3; j++) p[f][t * w * 3 + j] = v[j]; })); }
}
