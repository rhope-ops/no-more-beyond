// The Congress: the tools that build its hulls — multi-bevel faceted diamonds, twin-kunai, star-diamonds and carriers.
// A hull is one closed body with flat faces and hard edges, seamlessly symmetrical left/right and front/back.
// Units: metres. x = the way the ship flies, y up, z across. A place on a face is [y, z], because each face looks to the front or to the back.
import { M, V, SKIN, BACK, CER, DK, COP, BD, EDGE } from './hull-cng.js';
// LIT: bronze in the weak light behind an open slit
const { min, max, abs, hypot, sign } = Math, LIT = [.6, .5, .12, 0], EPS = 1e-7;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), flips = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

// ---- legacy builders kept exported for stations, colonies, and external references
export function star(H, W, D, c = [.24, .24], o = {}) {
  const at = ([y, z]) => [y * H, z * W], Q = [[1, 0], ...(o.twin ? [o.twin[2], [o.twin[0], o.twin[1]], o.twin[3]] : [c]), [0, 1]].map(at), F = [];
  if (o.solid) { const b = o.solid, B = [b, ...c], S = B.reduce((a, v) => a + 1 / (2 * v - 1), 0) / (1 + B.reduce((a, v) => a + (1 - v) / (2 * v - 1), 0)), I = B.map((v) => v * (1 - (1 - v) * S) / (2 * v - 1)), X = [D, 0, 0], Y = [0, H, 0], Z = [0, 0, W], xy = [b * D, c[0] * H, 0], xz = [b * D, 0, c[1] * W], yz = [0, c[0] * H, c[1] * W], m = [I[0] * D, I[1] * H, I[2] * W]; F.push([X, xy, m, xz], [Y, yz, m, xy], [Z, xz, m, yz]); }
  else for (let i = 1; i < Q.length; i++) F.push([[D, 0, 0], [0, ...Q[i - 1]], [0, ...Q[i]]]);
  const ridges = [[[0, 0], ...(o.solid ? [[c[0] * H, 0]] : []), [H, 0]], [[0, 0], ...(o.solid ? [[0, c[1] * W]] : []), [0, W]], ...(o.twin ? [[[0, 0], Q[2]]] : [])];
  return form(H, W, D, Q, F, ridges);
}
export function diamond(H, W, D, o) {
  if (!o) return form(H, W, D, [[H, 0], [0, W]], [[[D, 0, 0], [0, H, 0], [0, 0, W]]], [[[0, 0], [H, 0]], [[0, 0], [0, W]]]);
  const y = o.at * H, { wide: a, mid: b } = o; return { ...form(H, W, D, [[H, 0], [y, a * W], [0, b * W]], [[[a * D, y, 0], [0, H, 0], [0, y, a * W]], [[b * D, 0, 0], [a * D, y, 0], [0, y, a * W], [0, 0, b * W]]], [[[0, 0], [y, 0], [H, 0]], ...(b > a ? [[[0, 0], [0, b * W]]] : [])]), belt: y };
}
// sculpted twin-kunai with a continuous concave multi-ring chamfered waist (never a skinny barbell stick)
export function kunai(H, W, D, o = {}) {
  const s = o.at ?? .48, m = o.mid ?? .52, dm = o.dmid ?? .64;
  const st = [
    [1, 0, 0, 0, 0],
    [s, 1.0, 1.0, .60, .62],
    [s * .68, m + (1 - m) * .68, dm + (1 - dm) * .70, (m + (1 - m) * .68) * .62, (dm + (1 - dm) * .70) * .64],
    [s * .34, m + (1 - m) * .20, dm + (1 - dm) * .24, (m + (1 - m) * .20) * .65, (dm + (1 - dm) * .24) * .66],
    [0, m, dm, m * .66, dm * .66],
    [-s * .34, m + (1 - m) * .20, dm + (1 - dm) * .24, (m + (1 - m) * .20) * .65, (dm + (1 - dm) * .24) * .66],
    [-s * .68, m + (1 - m) * .68, dm + (1 - dm) * .70, (m + (1 - m) * .68) * .62, (dm + (1 - dm) * .70) * .64],
    [-s, 1.0, 1.0, .60, .62],
    [-1, 0, 0, 0, 0],
  ];
  return faceted(H, W, D, st, {
    fuller: o.fuller === false ? null : (o.fuller || { yTop: .68, yBot: -.68, w: .12, d: .18, taper: .10, glow: true }),
    creases: [s, 0, -s],
    belt: s * H,
  });
}
// Plenary Sovereign: monumental elongated faceted diamond evoking a sword tip-down (ZERO literal crossguard, hilt, or pommel)
export function sword(H, W, D) {
  const st = [
    [1, 0, 0, 0, 0],
    [.80, .24, .26, .14, .16],
    [.56, .58, .60, .34, .37],
    [.40, .88, .90, .54, .56],
    [.28, 1.00, 1.00, .62, .63],
    [.06, .84, .86, .51, .54],
    [-.36, .58, .62, .35, .39],
    [-.76, .27, .31, .16, .19],
    [-1, 0, 0, 0, 0],
  ];
  return faceted(H, W, D, st, {
    fuller: { yTop: .52, yBot: -.72, w: .105, d: .24, taper: .10, glow: true },
    creases: [.80, .56, .40, .28, .06, -.36, -.76],
    belt: .28 * H,
  });
}
export function gem(H, W, D, L, t = .5, b = .66) {
  const Q = L.map(([y, z]) => [y * H, z * W]), F = [], I = Q.map((p) => p.map((v) => v * t));
  for (let i = 1; i < Q.length; i++) F.push([[D, 0, 0], [b * D, ...I[i - 1]], [b * D, ...I[i]]], [[b * D, ...I[i - 1]], [0, ...Q[i - 1]], [0, ...Q[i]], [b * D, ...I[i]]]);
  const tips = Q.filter((p, i) => { const q = Q[i - 1], r = Q[i + 1]; return !q || (r ? (p[1] - q[1]) * (r[0] - p[0]) - (p[0] - q[0]) * (r[1] - p[1]) < 0 : p[1] >= q[1]); });
  return { ...form(H, W, D, Q, F, tips.map((p) => [[0, 0], p.map((v) => v * t), p])), tips, belt: H * .5 };
}

// Multi-bevel concentric radiating star-crystal: all points radiate cleanly from one shared center [D, 0, 0]
// through 3 stepped architectural bevel rings (exact mathematically coplanar quads — zero stuck-on spikes, zero pagoda tiers, zero diagonal shading split!).
export function radiantStar(H, W, D, L, o = {}) {
  const t1 = o.t1 ?? .44, d1 = o.d1 ?? .74, t2 = o.t2 ?? .74, d2 = o.d2 ?? .36;
  const Q = L.map(([y, z]) => [y * H, z * W]);
  const R1 = Q.map((p) => [d1 * D, p[0] * t1, p[1] * t1]);
  const R2 = Q.map((p) => [d2 * D, p[0] * t2, p[1] * t2]);
  const R3 = Q.map((p) => [0, p[0], p[1]]);
  const C0 = [D, 0, 0], F = [];
  const push = (P, tag) => { P.tag = tag; F.push(P); };
  for (let i = 1; i < Q.length; i++) {
    push([C0, R1[i - 1], R1[i]], 'inner');
    push([R1[i - 1], R2[i - 1], R2[i], R1[i]], 'inner');
    push([R2[i - 1], R3[i - 1], R3[i], R2[i]], 'chamfer');
  }
  const ridges = [];
  for (let i = 0; i < Q.length; i++) ridges.push([[0, 0], [R1[i][1], R1[i][2]], [R2[i][1], R2[i][2]], Q[i]]);
  const C = form(H, W, D, Q, F, ridges);
  C.radiant = true;
  return C;
}

// ---- multi-bevel faceted diamond architectural hull builder
// stations: ordered from y=+1 down to y=-1, each [y_frac, z_edge, x_spine, z_bevel, x_bevel].
// Generates an 8-to-10-sided chamfered diamond section (fuller floor -> fuller lip -> inner facet -> chamfer -> razor edge),
// mirrored in X and Z, with optional welded tapered diamond wing-fins (`o.wings`) and recessed axial fuller (`o.fuller`).
export function faceted(H, W, D, rawStations, o = {}) {
  const interp = (list, y) => {
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      if (y <= a[0] + 1e-6 && y >= b[0] - 1e-6) {
        const t = abs(a[0] - b[0]) < 1e-7 ? 0 : (a[0] - y) / (a[0] - b[0]);
        return a.map((v, j) => v + (b[j] - v) * t);
      }
    }
    return list[0];
  };
  // Collect all required Y break stations (raw + fuller endpoints + wing roots)
  const ys = rawStations.map((s) => s[0]);
  const ful = o.fuller || null;
  if (ful) {
    const tp = ful.taper ?? .08;
    ys.push(ful.yTop, ful.yTop - tp, ful.yBot + tp, ful.yBot);
  }
  const wings = o.wings || [];
  for (const w of wings) ys.push(w.yTop, w.yMid, w.yBot);
  ys.sort((a, b) => b - a);
  const uniqY = [];
  for (const y of ys) if (!uniqY.length || abs(uniqY.at(-1) - y) > 1e-4) uniqY.push(y);
  const S = uniqY.map((y) => {
    const ex = rawStations.find((r) => abs(r[0] - y) <= 1e-4);
    return ex ? [...ex] : interp(rawStations, y);
  });

  const fullerAt = (y) => {
    if (!ful || y >= ful.yTop - 1e-5 || y <= ful.yBot + 1e-5) return [0, 0];
    const tp = ful.taper ?? .08;
    const f = min(1, (ful.yTop - y) / tp, (y - ful.yBot) / tp);
    return [f * ful.w, f * ful.d];
  };

  // Compute 4 cross-section vertices per station in +X/+Z half-space: F (fuller floor), L (fuller lip), B (bevel ridge), E (razor edge)
  const pts = S.map(([yf, ze, xs, zb, xb]) => {
    const y = yf * H;
    const [fw, fd] = fullerAt(yf);
    const zf = min(fw * W, zb * W * .62);
    const df = min(fd * D, xs * D * .62);
    const fPt = [max(0, xs * D - df), y, 0];
    const lPt = [xs * D, y, zf];
    const bPt = [xb * D, y, zb * W];
    const ePt = [0, y, ze * W];
    return { yf, y, fPt, lPt, bPt, ePt, zf, df };
  });

  const F = [];
  const pushTri = (a, b, c, tag, qn = null) => {
    // Reject degenerate triangles in (y, z) projection
    const ar = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    if (abs(ar) < 1e-4 * max(1, H * W * 1e-6)) return;
    const t = [a, b, c];
    t.tag = tag;
    if (qn) t.qn = qn;
    F.push(t);
  };
  const same3 = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-4;
  const triN = (a, b, c) => {
    const u = b.map((v, i) => v - a[i]), v = c.map((v, i) => v - a[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] < 0) return n.map((x) => -x);
    return n;
  };
  const pushStrip = (a0, a1, b0, b1, tag) => {
    const dTop = same3(a0, a1), dBot = same3(b0, b1);
    if (dTop && dBot) return;
    if (dTop) { pushTri(a0, b0, b1, tag); return; }
    if (dBot) { pushTri(a0, b0, a1, tag); return; }
    // Share ONE unified flat-panel normal across both triangles of each quad so flat facets never split diagonally in specular light
    const n1 = triN(a0, b0, b1), n2 = triN(a0, b1, a1);
    const n = [n1[0] + n2[0], n1[1] + n2[1], n1[2] + n2[2]];
    const l = hypot(...n) || 1;
    const qn = n.map((x) => x / l);
    pushTri(a0, b0, b1, tag, qn);
    pushTri(a0, b1, a1, tag, qn);
  };

  // Precompute welded tapered diamond wing-fins and give interior root stations REAL positive thickness
  // BEFORE emitting core strips, so core chamfers and wing faces share the exact same thick welded edge (zero knife-edge pinch!).
  const wingRidges = [];
  const wingBands = [];
  for (const w of wings) {
    const idx = [];
    for (let i = 0; i < pts.length; i++) if (pts[i].yf <= w.yTop + 1e-4 && pts[i].yf >= w.yBot - 1e-4) idx.push(i);
    if (idx.length < 2) continue;
    const midPt = pts.find((p) => abs(p.yf - w.yMid) <= 1e-4) || pts[idx[idx.length >> 1]];
    for (let k = 1; k + 1 < idx.length; k++) {
      const p = pts[idx[k]];
      const t = p.yf >= midPt.yf
        ? (abs(pts[idx[0]].yf - midPt.yf) < EPS ? 1 : (pts[idx[0]].yf - p.yf) / (pts[idx[0]].yf - midPt.yf))
        : (abs(midPt.yf - pts[idx.at(-1)].yf) < EPS ? 1 : (p.yf - pts[idx.at(-1)].yf) / (midPt.yf - pts[idx.at(-1)].yf));
      const rootX = max(0, min(p.bPt[0] * .76, w.xRoot * D * .78 * max(.25, t)));
      if (rootX > p.ePt[0]) p.ePt = [rootX, p.ePt[1], p.ePt[2]];
    }
    wingBands.push({ i0: idx[0], i1: idx.at(-1), tip: [w.yTip * H, w.zTip * W], idx, w, midPt });
  }

  for (let i = 1; i < pts.length; i++) {
    const A = pts[i - 1], B = pts[i];
    if (A.zf > EPS || B.zf > EPS) pushStrip(A.fPt, A.lPt, B.fPt, B.lPt, 'fuller');
    pushStrip(A.lPt, A.bPt, B.lPt, B.bPt, 'inner');
    pushStrip(A.bPt, A.ePt, B.bPt, B.ePt, 'chamfer');
  }

  for (const wb of wingBands) {
    const { idx, w, midPt } = wb;
    const topE = pts[idx[0]].ePt, botE = pts[idx.at(-1)].ePt;
    const zMid = midPt.ePt[2], zTip = w.zTip * W, yTip = w.yTip * H;
    const zR = zMid + (zTip - zMid) * (w.ridgeFrac ?? .18);
    const R = [w.xRoot * D, midPt.y, zR];
    const T = [0, yTip, zTip];
    for (let k = 0; k + 1 < idx.length; k++) {
      pushTri(pts[idx[k]].ePt, R, pts[idx[k + 1]].ePt, 'chamfer');
    }
    pushTri(topE, T, R, 'inner');
    pushTri(R, T, botE, 'chamfer');
    wingRidges.push([[midPt.y, zMid], [R[1], R[2]], [T[1], T[2]]]);
  }

  // Build silhouette outline Q (following wing tips where wings attach)
  const Q = [];
  for (let i = 0; i < pts.length; i++) {
    const wb = wingBands.find((b) => i > b.i0 && i < b.i1);
    if (wb) {
      if (!wb.emitted) { Q.push(wb.tip); wb.emitted = true; }
      continue;
    }
    Q.push([pts[i].y, pts[i].ePt[2]]);
  }

  // Crisp architectural ridge lines: vertical bevel ridge, fuller lips, spine above/below fuller, horizontal shoulder creases, wing ridges
  const ridges = [];
  // Primary vertical bevel ridge B (top to bottom)
  ridges.push(pts.map((p) => [p.y, p.bPt[2]]));
  // Fuller lip ridge (or central spine where no fuller)
  if (ful) {
    const upper = pts.filter((p) => p.yf >= ful.yTop - 1e-4).map((p) => [p.y, 0]);
    const lower = pts.filter((p) => p.yf <= ful.yBot + 1e-4).map((p) => [p.y, 0]);
    const lips = pts.filter((p) => p.yf <= ful.yTop + 1e-4 && p.yf >= ful.yBot - 1e-4).map((p) => [p.y, p.lPt[2]]);
    if (upper.length > 1) ridges.push(upper);
    if (lower.length > 1) ridges.push(lower);
    if (lips.length > 1) ridges.push(lips);
  } else {
    ridges.push(pts.map((p) => [p.y, 0]));
  }
  // Subtle horizontal architectural creases across shoulder/girdle breaks
  const creases = o.creases || [];
  for (const cy of creases) {
    const p = pts.find((q) => abs(q.yf - cy) <= 1e-4);
    if (!p || p.ePt[2] < 1e-4) continue;
    const line = [[p.y, p.lPt[2]], [p.y, p.bPt[2]], [p.y, p.ePt[2]]];
    line.soft = true;
    ridges.push(line);
  }
  for (const wr of wingRidges) ridges.push(wr);

  const belt = o.belt ?? (pts.reduce((best, p) => (p.ePt[2] > best.ePt[2] ? p : best), pts[0]).y);
  const C = asymForm(H, W, D, Q, F, ridges, belt);
  C.faceted = true;
  if (ful && ful.glow) C.fullerGlow = { yTop: (ful.yTop - (ful.taper ?? .08) * .55) * H, yBot: (ful.yBot + (ful.taper ?? .08) * .55) * H };
  C.bevel = (y) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (y <= a.y + EPS && y >= b.y - EPS) {
        const t = abs(a.y - b.y) < EPS ? 0 : (a.y - y) / (a.y - b.y);
        return a.bPt[2] + (b.bPt[2] - a.bPt[2]) * t;
      }
    }
    return 0;
  };
  C.lip = (y) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (y <= a.y + EPS && y >= b.y - EPS) {
        const t = abs(a.y - b.y) < EPS ? 0 : (a.y - y) / (a.y - b.y);
        return a.lPt[2] + (b.lPt[2] - a.lPt[2]) * t;
      }
    }
    return 0;
  };
  return C;
}

export const on = (C, u, y) => [y, u * C.half(y)];
// Place strictly on the flat inner facet between fuller lip and bevel ridge (u in 0..1)
export const innerAt = (C, u, y) => {
  const z0 = C.lip ? C.lip(y) : 0, z1 = C.bevel ? C.bevel(y) : C.half(y) * .6;
  return [y, z0 + (z1 - z0) * u];
};

function form(H, W, D, Q, F, ridges) {
  const faces = F.map((P) => { const [a, b, d] = P.map(([x, y, z]) => [x, y, z]), u = b.map((v, i) => v - a[i]), v = d.map((t, i) => t - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], gy = -n[1] / n[0], gz = -n[2] / n[0]; return { P: P.map((p) => [p[1], p[2]]), gy, gz, x0: a[0] - gy * a[1] - gz * a[2], tag: P.tag || 'inner' }; });
  const inside = (f, y, z) => { let s = 0; for (let i = 0; i < f.P.length; i++) { const a = f.P[i], b = f.P[(i + 1) % f.P.length], t = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (y - a[0]); if (abs(t) < 1e-5 * H * W) continue; if (s && sign(t) !== s) return false; s = sign(t); } return true; };
  const face = (y, z) => faces.find((f) => inside(f, abs(y), abs(z))), X = (y, z) => { const f = face(y, z); return f ? max(0, f.x0 + f.gy * abs(y) + f.gz * abs(z)) : 0; };
  const line = (i, j) => (v) => { v = abs(v); let m = 0; for (let n = 1; n < Q.length; n++) { const a = Q[n - 1], b = Q[n], lo = min(a[i], b[i]), hi = max(a[i], b[i]); if (v < lo || v > hi || hi - lo < EPS) continue; m = max(m, a[j] + (b[j] - a[j]) * (v - a[i]) / (b[i] - a[i])); } return m; };
  return { H, W, D, Q, faces, face, X, half: line(0, 1), tall: line(1, 0), ridges, y0: -H, y1: H };
}

function asymForm(H, W, D, Q, F, ridges, belt) {
  const faces = F.map((P) => { const [a, b, d] = P.map(([x, y, z]) => [x, y, z]), u = b.map((v, i) => v - a[i]), v = d.map((t, i) => t - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], gy = -n[1] / n[0], gz = -n[2] / n[0]; return { P: P.map((p) => [p[1], p[2]]), gy, gz, x0: a[0] - gy * a[1] - gz * a[2], tag: P.tag || 'inner', qn: P.qn || null }; });
  const inside = (f, y, z) => { let s = 0; for (let i = 0; i < f.P.length; i++) { const a = f.P[i], b = f.P[(i + 1) % f.P.length], t = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (y - a[0]); if (abs(t) < 1e-5 * H * W) continue; if (s && sign(t) !== s) return false; s = sign(t); } return true; };
  const face = (y, z) => faces.find((f) => inside(f, y, abs(z))), X = (y, z) => { const f = face(y, z); return f ? max(0, f.x0 + f.gy * y + f.gz * abs(z)) : 0; };
  const half = (y) => { let m = 0; for (let n = 1; n < Q.length; n++) { const a = Q[n - 1], b = Q[n], lo = min(a[0], b[0]), hi = max(a[0], b[0]); if (y < lo - EPS || y > hi + EPS || hi - lo < EPS) continue; m = max(m, a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0])); } return m; };
  return { H, W, D, Q, faces, face, X, half, tall: () => H, ridges, y0: -H, y1: H, belt, asym: true };
}

export const outline = (C) => {
  if (C.asym) return C.Q.map(([y, z]) => [z, y]);
  const P = C.Q.map(([y, z]) => [z, y]), top = [], m = C.H * .006;
  P.forEach((p, i) => { const n = P[i + 1]; if (n && n[1] > p[1]) { const a = P[i - 1], t = (a[1] - n[1]) / (a[1] - p[1]); top.push([a[0] + (p[0] - a[0]) * t, n[1] + m + 1], [n[0], n[1] + m]); } else top.push(p); });
  top.splice(-1, 1, [top.at(-1)[0], m]);
  return [...top, ...[...top].reverse().map(([z, y]) => [z, -y])];
};
export const up = (C, u, y) => {
  if (C.faceted) return [y, u * C.half(y)];
  const q = C.Q[1]; return [y, u * q[1] * (C.H - y) / (C.H - q[0])];
};
export const side = (C, u, z) => {
  if (C.faceted) return [0, z];
  const q = C.Q.at(-2); return [u * q[0] * (C.W - z) / (C.W - q[1]), z];
};

// ---- slits
const needle = (q, n = 5, C) => {
  const fl = C.asym ? [[1, 1], [1, -1]] : flips, t = q.taper ?? .2, T = [0, t, 1 - t, 1], L = hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), u = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L], v = [-u[1], u[0]];
  for (let i = 1; i < n; i++) T.push(i / n);
  for (const i of [0, 1]) if (q.a[i] * q.b[i] < -EPS) T.push(q.a[i] / (q.a[i] - q.b[i]));
  for (const f of C.faces) f.P.forEach((a, i) => {
    const b = f.P[(i + 1) % f.P.length];
    for (const [e, g] of fl) {
      const A = [a[0] * e, a[1] * g], B = [b[0] * e, b[1] * g], d = [B[0] - A[0], B[1] - A[1]];
      for (const s of [-1, 0, 1]) {
        const o = q.a.map((c, j) => c + v[j] * s * q.w), det = L * (u[0] * d[1] - u[1] * d[0]);
        if (abs(det) < 1e-9) continue;
        const x = ((A[0] - o[0]) * d[1] - (A[1] - o[1]) * d[0]) / det, y = ((A[0] - o[0]) * u[1] - (A[1] - o[1]) * u[0]) * L / det;
        if (x > t && x < 1 - t && y > 0 && y < 1) T.push(x);
      }
    }
  });
  T.sort((a, b) => a - b);
  const ts = T.filter((x, i) => !i || x - T[i - 1] > 1e-4), wide = (x) => q.w * min(1, x / t, (1 - x) / t);
  return { ts, L, u, v, wide, p: (x, s) => mix(q.a, q.b, x).map((c, i) => c + v[i] * s * wide(x)), poly: [q.a, ...[t, 1 - t].map((x) => mix(q.a, q.b, x).map((c, i) => c + v[i] * q.w)), q.b, ...[1 - t, t].map((x) => mix(q.a, q.b, x).map((c, i) => c - v[i] * q.w))] };
};

const spread = (q, C) => {
  const fl = (C?.asym && !q.mirrorY) ? [[1, 1], [1, -1]] : flips, seen = new Map();
  for (const [e, f] of fl) {
    const L = q.row || [[q.a, q.b]], R = L.map((l) => l.map((p) => [p[0] * e, p[1] * f])), n = R.map((l) => l.map((p) => p.map((v) => Math.round(v * 100) + 0).join()).sort().join('/')).sort().join();
    if (!seen.has(n)) seen.set(n, R.map(([a, b], i) => ({ ...q, a, b, first: i ? 0 : R.length })));
  }
  return [...seen.values()].flat();
};
const cutBy = (P, a, b, keep) => { const s = (p) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * keep, out = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = s(p), v = s(q); if (u >= 0) out.push(p); if (u * v < 0) out.push(mix(p, q, u / (u - v))); } return out; };
const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const without = (P, N) => { const lo = [0, 1].map((i) => min(...N.map((p) => p[i]))), hi = [0, 1].map((i) => max(...N.map((p) => p[i]))); if ([0, 1].some((i) => max(...P.map((p) => p[i])) <= lo[i] || min(...P.map((p) => p[i])) >= hi[i])) return [P]; const k = sign(area(N)), out = [], small = abs(area(N)) * 1e-6; let rest = P; for (let i = 0; i < N.length && rest.length > 2; i++) { const a = N[i], b = N[(i + 1) % N.length], piece = cutBy(rest, a, b, -k); if (piece.length > 2 && abs(area(piece)) > small) out.push(piece); rest = cutBy(rest, a, b, k); } return rest.length > 2 && abs(area(rest)) > small ? out : [P]; };
const strip = (k, A, B, n, col, mat) => { const c = k.c(col); for (let i = 1; i < A.length; i++) for (const [p, q, r] of [[A[i - 1], A[i], B[i]], [A[i - 1], B[i], B[i - 1]]]) { const g = q.clone().sub(p).cross(r.clone().sub(p)); if (g.lengthSq() < 1e-12) continue; g.dot(typeof n === 'function' ? n(p) : n) > 0 ? k.tri(p, q, r, c, mat) : k.tri(p, r, q, c, mat); } };

export function hull(k, C, r, o = {}) {
  const fl = C.asym ? [[1, 1], [1, -1]] : flips;
  const lines = [], all = [[1, o.front || []], [-1, o.back || []]].map(([s, L]) => [s, L.flatMap((q) => spread(q, C)).map((q) => ({ ...q, n: needle(q, q.n, C) }))]);
  const colChamfer = k.pal.hullChamfer ? 'hullChamfer' : 'hull';
  for (const [s, L] of all) {
    const bands = o.bands || 1;
    for (const f of C.faces) {
      const isFuller = f.tag === 'fuller';
      const isChamfer = f.tag === 'chamfer';
      const mat = isFuller ? CER : (s > 0 ? SKIN : BACK);
      const col = k.c(isFuller ? 'cer2' : (isChamfer ? colChamfer : 'hull'));
      for (const [e, g] of fl) {
        let pieces = [f.P.map(([y, z]) => [y * e, z * g])];
        for (let i = 1; i < bands; i++) { const y = -C.H + 2 * C.H * i / bands; if (abs(y) < EPS) continue; pieces = pieces.flatMap((P) => [cutBy(P, [y, 0], [y, 1], 1), cutBy(P, [y, 0], [y, 1], -1)].filter((q) => q.length > 2 && abs(area(q)) > EPS)); }
        for (const q of L) pieces = pieces.flatMap((P) => without(P, q.n.poly));
        const n = f.qn ? V(k, f.qn[0] * s, f.qn[1] * e, f.qn[2] * g).normalize() : V(k, s, -f.gy * e, -f.gz * g).normalize();
        for (const P of pieces) {
          const v = P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * (C.asym ? y : abs(y)) + f.gz * abs(z)), y, z)), t = area(P) * s > 0;
          for (let i = 2; i < v.length; i++) t ? k.tri(v[0], v[i - 1], v[i], col, mat, n, n, n) : k.tri(v[0], v[i], v[i - 1], col, mat, n, n, n);
        }
      }
    }
    for (const q of L) slit(k, C, q, s, r);
    // Subtle recessed glowing spine line deep inside the axial fuller (clipped cleanly against on-axis AND z=0 crossing slits)
    if (C.fullerGlow && r) {
      const lo = min(C.fullerGlow.yTop, C.fullerGlow.yBot), hi = max(C.fullerGlow.yTop, C.fullerGlow.yBot);
      const cuts = [];
      for (const q of L) {
        if (abs(q.a[1]) < q.w * 1.5 && abs(q.b[1]) < q.w * 1.5) {
          cuts.push([min(q.a[0], q.b[0]), max(q.a[0], q.b[0])]);
        } else if (q.a[1] * q.b[1] <= 0 && abs(q.b[1] - q.a[1]) > EPS) {
          const t = -q.a[1] / (q.b[1] - q.a[1]);
          const yc = q.a[0] + (q.b[0] - q.a[0]) * t;
          cuts.push([yc - q.w * 1.4, yc + q.w * 1.4]);
        }
      }
      const clipped = cuts.filter(([a, b]) => b > lo && a < hi).map(([a, b]) => [max(lo, a), min(hi, b)]).sort((x, y) => x[0] - y[0]);
      const span = max(1, hi - lo);
      let from = lo;
      for (const [c0, c1] of [...clipped, [hi, hi]]) {
        if (c0 - from > span * .01) {
          const nSeg = max(1, Math.round((c0 - from) / (span / 18)));
          for (let i = 0; i < nSeg; i++) {
            const ya = from + (c0 - from) * i / nSeg, yb = from + (c0 - from) * (i + 1) / nSeg;
            const xa = s * (C.X(ya, 0) + r * .35), xb = s * (C.X(yb, 0) + r * .35);
            k.strut([xa, ya, 0], [xb, yb, 0], r * (s > 0 ? .58 : .42), s > 0 ? 'fold' : 'engine', M.glow, 4);
          }
        }
        from = max(from, c1);
      }
    }
    // Crisp architectural ridges, clipped wherever a slit opens
    if (r) for (const R of C.ridges) {
      const rw = R.soft ? r * .42 : r * .62;
      if (C.asym) {
        const seen = new Set();
        for (const [e, g] of fl) {
          const pts = R.map(([y, z]) => [y * e, z * g]), id = pts.map((p) => p.map((v) => Math.round(v)).join()).join('/');
          if (seen.has(id)) continue; seen.add(id);
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i], dy = b[0] - a[0], dz = b[1] - a[1], segL = hypot(dy, dz);
            if (segL < EPS) continue;
            const uy = dy / segL, uz = dz / segL;
            const onSeg = (c) => abs((c[0] - a[0]) * uz - (c[1] - a[1]) * uy) < max(2, segL * .005);
            const proj = (c) => (c[0] - a[0]) * uy + (c[1] - a[1]) * uz;
            const cut = L.filter((q) => onSeg(q.a) && onSeg(q.b)).map((q) => [proj(q.a), proj(q.b)].sort((x, y) => x - y)).filter((q) => q[1] > 0 && q[0] < segL).map(([x, y]) => [max(0, x), min(segL, y)]).sort((x, y) => x[0] - y[0]);
            let from = 0;
            for (const [t0, t1] of [...cut, [segL, segL]]) {
              if (t0 - from > segL * .004) {
                const p0 = [a[0] + uy * from, a[1] + uz * from], p1 = [a[0] + uy * t0, a[1] + uz * t0];
                lines.push([[s * C.X(p0[0], p0[1]), p0[0], p0[1]], [s * C.X(p1[0], p1[1]), p1[0], p1[1]], rw]);
              }
              from = max(from, t1);
            }
          }
        }
        continue;
      }
      const end = R.at(-1), l = hypot(...end), d = end.map((v) => v / l), seen = new Set();
      for (const [e, g] of fl) {
        const u = [d[0] * e, d[1] * g], id = u.map((v) => v.toFixed(4).replace('-0.0000', '0.0000')).join();
        if (seen.has(id)) continue; seen.add(id);
        const onR = (c) => abs(c[0] * u[1] - c[1] * u[0]) < 1e-4 * l, far = (c) => c[0] * u[0] + c[1] * u[1], cut = L.filter((q) => onR(q.a) && onR(q.b)).map((q) => [far(q.a), far(q.b)].sort((a, b) => a - b)).filter((q) => q[1] > 0).sort((a, b) => a[0] - b[0]);
        let from = 0;
        const to = (a, b) => { const T = [a, ...R.map((v) => hypot(...v)).filter((v) => v > a && v < b), b].map((v) => [s * C.X(u[0] * v, u[1] * v), u[0] * v, u[1] * v]); for (let i = 1; i < T.length; i++) lines.push([T[i - 1], T[i], rw]); };
        for (const [a, b] of [...cut, [l, l]]) { if (a - from > l * .004) to(from, a); from = max(from, b); }
      }
    }
  }
  if (r) {
    for (const [e, g] of fl) for (let i = 1; i < C.Q.length; i++) lines.push([[0, C.Q[i - 1][0] * e, C.Q[i - 1][1] * g], [0, C.Q[i][0] * e, C.Q[i][1] * g], r * .85]);
    for (const [a, b, w] of lines) k.strut(a, b, w, 'edge', EDGE, 4);
  }
}

function slit(k, C, q, s, r) {
  const fl = C.asym ? [[1, 1], [1, -1]] : flips;
  const { ts, v, p, wide } = q.n, F = V(k, s, 0, 0), mid = mix(q.a, q.b, .5), Z = C.X(...mid), deep = min(q.deep, max(q.w * .6, Z * .82)), t = q.t ?? q.w * .3, skin = { gun: 1, pd: 1, cell: 1, bay: 1, ray: 1 }[q.kind];
  const P = (e, h) => ts.map((x) => { const c = p(x, e); return V(k, s * max(0, C.X(...c) - h), ...c); });
  const bed = (e, d = 1) => ts.map((x) => { const c = p(x, e), m = C.X(...p(x, 0)); return V(k, s * max(m * .16, m - max(t * 1.7, deep * d * min(1, wide(x) / q.w * 1.6))), ...c); });
  const axis = mix(q.a, q.b, .5), to = (c) => { const d = V(k, 0, axis[0] - c.y, axis[1] - c.z), l = V(k, 0, ...q.n.u); return d.addScaledVector(l, -d.dot(l)).addScaledVector(F, .02); };
  const vanes = (step, most, half, a, b, col, hole = 0, mat = CER) => {
    const n = min(most, max(2, Math.round(q.n.L * .8 / step))), c = k.c(col), l = V(k, 0, ...q.n.u);
    for (let i = 0; i < n; i++) {
      const x = .1 + .8 * (i + .5) / n, w = wide(x) / q.w * half; if (w < half * .35) continue;
      const m = C.X(...p(x, 0)), dp = max(t * 1.7, deep * min(1, wide(x) / q.w * 1.6));
      const at = (e, d) => { const o = p(x, e * w / max(1e-6, wide(x) / q.w)); return V(k, s * max(m * .18, min(m, C.X(...o)) - max(dp * d, t * 1.8)), ...o); };
      for (const [u, z] of hole ? [[1, hole], [-hole, -1]] : [[1, -1]]) {
        const Qp = [at(u, a), at(z, a), at(z * .72, b), at(u * .72, b)];
        for (const [g, h, j] of [[0, 1, 2], [0, 2, 3]]) { k.tri(Qp[g], Qp[h], Qp[j], c, mat, l, l, l); const o = l.clone().negate(); k.tri(Qp[g], Qp[j], Qp[h], c, mat, o, o, o); }
      }
    }
  };
  // Wide horizontal recessed lit carrier launch gallery (Delegation): holds q.count Proxy fighters clearly silhouetted against a warm backlit hangar wall
  if (q.kind === 'gallery') {
    for (const e of [1, -1]) {
      strip(k, P(e, 0), P(e, t * .9), to, 'cer2', CER);
      strip(k, P(e, t * .9), bed(e * .88, 1), to, 'dark', DK);
    }
    strip(k, bed(.88, 1), bed(-.88, 1), F, 'dark', DK);
    // Warm softly backlit hangar bulkhead strip behind the fighters so every dark-silver twin-kunai Proxy silhouette pops cleanly
    strip(k, bed(.52, .96), bed(-.52, .96), F, 'bayBack', [.4, .1, .72, 0]);
    // Warm amber continuous overhead & floor guide strips recessed inside the gallery lip
    const topSign = v[0] >= 0 ? 1 : -1;
    for (const e of [topSign * .78, -topSign * .78]) {
      const g0 = p(.07, e), g1 = p(.93, e);
      const x0 = s * max(C.X(...g0) * .25, C.X(...g0) - deep * .35);
      const x1 = s * max(C.X(...g1) * .25, C.X(...g1) - deep * .35);
      k.strut([x0, g0[0], g0[1]], [x1, g1[0], g1[1]], q.w * .08, 'fold', M.glow, 4);
    }
    // Crisp dark architectural bay stall ribs between fighters
    const cnt = q.count || 7;
    for (let i = 1; i < cnt; i++) {
      const xf = .07 + .86 * i / cnt;
      const cA = p(xf, -.86), cB = p(xf, .86), mX = C.X(...p(xf, 0));
      const dX = s * max(mX * .2, mX - deep * .88), fX = s * max(mX * .2, mX - t * 1.4);
      k.strut([dX, cA[0], cA[1]], [dX, cB[0], cB[1]], q.w * .05, 'dark', DK, 4);
      k.strut([fX, cA[0], cA[1]], [dX, cA[0], cA[1]], q.w * .045, 'cer', CER, 4);
      k.strut([fX, cB[0], cB[1]], [dX, cB[0], cB[1]], q.w * .045, 'cer', CER, 4);
    }
    // Berth real sculpted twin-kunai Proxy fighters upright in the forward half of the recessed gallery, sharply silhouetted against the lit back wall
    for (let i = 0; i < cnt; i++) {
      const xf = .07 + .86 * (i + .5) / cnt;
      const [fy, fz] = p(xf, 0);
      const mX = C.X(fy, fz);
      const bx = s * max(mX * .25, mX - deep * .36);
      k.at(bx, fy, fz, (g) => {
        if (q.hold) k.info.fighters = (k.info.fighters || 0) + 1;
        q.hold && g.berth ? g.berth('fighter1', [s, 0, 0], (c) => q.load(c, q)) : q.load(g, q);
      });
    }
    if (q.first) k.mod('store', q.name || 'Fighter slits', s * max(Z * .25, Z - deep * .5), mid[0], mid[1], max(deep * .5, q.w));
    return;
  }
  if (q.kind === 'pane') { strip(k, P(1, 0), P(1, t), to, 'dark', DK); strip(k, P(-1, 0), P(-1, t), to, 'dark', DK); strip(k, P(1, t), P(-1, t), F, 'lens', [.12, .3, 0, 0]); return; }
  if (!skin) {
    for (const e of [1, -1]) { strip(k, P(e, 0), bed(e * .8, .6), to, 'dark', DK); strip(k, bed(e * .8, .6), bed(e * .62, .84), to, 'cop', COP); strip(k, bed(e * .62, .84), bed(e * .5), to, 'ember', q.kind === 'drive' ? [.6, .4, .5, 0] : COP); }
    strip(k, bed(.5), bed(-.5), F, q.kind === 'drive' ? 'engine' : 'ember', M.glow);
    if (q.kind === 'drive') vanes(q.w * 3.4, 26, .82, .3, .72, 'dark');
    if (q.kind === 'drive' && s < 0) (k.info.slits ??= []).push({ p: Array.from({ length: 21 }, (_, i) => { const x = i / 20, c = p(x, 0), m = C.X(...c); return V(k, -max(m * .3, m - deep * .8), ...c).applyMatrix4(k.m); }), d: V(k, -1, 0, 0).transformDirection(k.m).multiplyScalar((q.jet || q.w * 40) * k.m.getMaxScaleOnAxis()) });
    return;
  }
  const two = q.kind === 'gun', away = two ? 1.12 : 2.2, over = (c, e, m) => c.map((a, i) => a + v[i] * e * m), go = two || C.X(...over(mid, -1, q.w * 2.3)) >= C.X(...over(mid, 1, q.w * 2.3)) ? -1 : 1, F8 = [.125, .25, .375, .5, .625, .75, .875, 1];
  const patch = (A, h, n, col, m) => {
    const c = k.c(col);
    for (const w of C.faces) for (const [i, j] of fl) {
      const E = w.P.map(([y, z]) => [y * i, z * j]), o = sign(area(E));
      let Ps = A;
      for (let x = 0; x < E.length && Ps.length > 2; x++) Ps = cutBy(Ps, E[x], E[(x + 1) % E.length], o);
      if (Ps.length < 3 || abs(area(Ps)) < 1e-6 * q.w * q.w) continue;
      const vs = Ps.map(([y, z]) => V(k, s * max(0, w.x0 + w.gy * (C.asym ? y : abs(y)) + w.gz * abs(z) - h), y, z)), N = V(k, s, -w.gy * i, -w.gz * j).normalize().multiplyScalar(n), upN = area(Ps) * s * n > 0;
      for (let x = 2; x < vs.length; x++) upN ? k.tri(vs[0], vs[x - 1], vs[x], c, m, N, N, N) : k.tri(vs[0], vs[x], vs[x - 1], c, m, N, N, N);
    }
  };
  const cut = q.taper ?? .2, K = [0, cut, 1 - cut, 1].filter((x, i, a) => !i || x > a[i - 1]), far = (e) => { for (let i = 1; i < K.length; i++) { const w = (x) => over(p(x, e), e, wide(x) * (two ? 1.15 : 2.3)); patch([p(K[i - 1], e), w(K[i - 1]), w(K[i]), p(K[i], e)], t * 1.65, 1, 'dark', DK); } };
  const sink = (from, e, a = 0, b = 1) => { let d = 0; for (const x of [a, ...ts.filter((x) => x > a && x < b), b]) for (const h of [0, .5, 1]) { const c = p(x, from + (e - from) * h), aX = C.X(...c); for (const f of F8) d = max(d, (aX - C.X(...over(c, e, q.w * away * f))) / f); } return d + t * 1.1; };
  for (const e of [1, -1]) {
    strip(k, P(e, t * 1.6), bed(e * .8), to, 'cer2', CER);
    if (two || e === go) far(e);
    else strip(k, P(e, t * .3), P(e, t * 1.6), to, 'dark', DK);
  }
  strip(k, bed(.8), bed(-.8), F, 'trim', LIT);
  const leaf = (from, e, a = 0, b = 1) => {
    const m = q.w * away, J = [a, ...K.filter((x) => x > a + 1e-6 && x < b - 1e-6), b], A = [...J.map((x) => p(x, from)), ...[...J].reverse().map((x) => p(x, e))].filter((c, i, L) => !i || hypot(c[0] - L[i - 1][0], c[1] - L[i - 1][1]) > 1e-6);
    return k.lid({ slide: [-s * sink(from, e, a, b), v[0] * e * m, v[1] * e * m] }, () => {
      patch(A, 0, 1, 'hull3', SKIN);
      patch(A, t, -1, 'cer', CER);
      if (!from) {
        const I = [...new Set([a, ...ts.filter((x) => x > a && x < b), b])], E = (h) => I.map((x) => { const c = p(x, 0); return V(k, s * max(0, C.X(...c) - h), ...c); });
        strip(k, E(0), E(t), V(k, 0, -v[0] * e, -v[1] * e), 'cer', CER);
      }
    });
  };
  const x0 = s * C.X(...mid), dir = [s, 0, 0];
  if (q.kind === 'gun') {
    const n = max(1, min(9, Math.round(q.n.L / (q.w * 7)))) | 1, mean = (n - 1) / 2, wave = [];
    for (let i = 0; i < n; i++) for (const e of [1, -1]) wave.push([leaf(0, e, i / n, (i + 1) / n), mean ? abs(i - mean) / mean : 0]);
    (k.info.waves ??= []).push(wave);
    vanes(q.w * 1.5, 40, .8, .1, .98, 'trim', .42, LIT);
    const I = ts.map((x, i) => [x, i]).filter(([x]) => wide(x) > q.w * .6), base = I.map(([, i]) => i), B = bed(0), tip = base.map((i) => { const b = B[i]; return V(k, b.x + s * deep * .45, b.y, b.z); });
    for (const e of [1, -1]) strip(k, base.map((i) => bed(e * .3)[i]), tip, V(k, s * .02, v[0] * e, v[1] * e), 'cer', CER);
    const c = tip.map((a) => a.toArray());
    for (let i = 1; i < c.length; i++) k.strut(c[i - 1], c[i], max(q.w * .07, r * .3), 'fold', M.glow, 4);
    const m = c[c.length >> 1];
    const lean = abs(c.at(-1)[0] - m[0]) / max(1e-6, hypot(c.at(-1)[1] - m[1], c.at(-1)[2] - m[2]));
    k.mod('gun', q.name || 'Blade gun', m[0], m[1], m[2], min(deep * .5, q.w * 3)).mouth('beam', s * (C.X(m[1], m[2]) + q.w * (.26 + .24 * lean)), m[1], m[2], q.w * .3, { in: 0, d: dir, lid: wave[mean * 2][0] });
    return;
  }
  const l = q.n.L, y = mid[0], z = mid[1], w = q.w, X = bed(0)[ts.length >> 1].x, a = [y - q.n.u[0] * l * .27, z - q.n.u[1] * l * .27], b = [y + q.n.u[0] * l * .27, z + q.n.u[1] * l * .27];
  if (q.kind === 'pd') {
    k.strut([X, y, z], [X + s * deep * .35, y, z], w * .45, 'cop', COP, 5);
    k.strut([X + s * deep * .35, ...a], [X + s * deep * .35, ...b], w * .34, 'cer', CER, 4);
    k.strut([X + s * (deep * .35 + w * .3), ...a], [X + s * (deep * .35 + w * .3), ...b], w * .12, 'fold', M.glow, 4);
    const lid = leaf(-go, go);
    const cnt = q.barrels || 2;
    k.mod('gun', 'Point defence', x0, y, z, max(deep * .3, w * 1.4));
    for (let i = 0; i < cnt; i++) {
      const f = cnt > 1 ? (i / (cnt - 1) - .5) * .46 : 0;
      const py = y + q.n.u[0] * l * f, pz = z + q.n.u[1] * l * f;
      k.mouth('guard', s * (C.X(py, pz) + w * .25), py, pz, w * .28, { in: 0, d: dir, lid });
    }
    return;
  }
  if (q.first) { k.mod({ cell: 'missiles', ray: 'gun' }[q.kind] || 'store', q.name || 'Missile slits', X + s * deep * .4, y, z, max(deep / 2, w)); if (q.kind === 'cell') k.mods.at(-1).n = q.first; }
  if (q.kind === 'cell') { k.strut([X, y, z], [X + s * deep * .5, y, z], w * .5, 'body', BD, 5); k.strut([X + s * deep * .5, y, z], [X + s * deep * .58, y, z], w * .28, 'cop', COP, 5); }
  else if (q.kind === 'ray') { k.strut([X, y, z], [X + s * deep * .3, y, z], w * .5, 'cop', COP, 5); k.strut([X + s * deep * .3, ...a], [X + s * deep * .3, ...b], w * .45, 'cer', CER, 5); k.strut([X + s * (deep * .3 + w * .4), ...a], [X + s * (deep * .3 + w * .4), ...b], w * .13, 'fold', M.glow, 4); }
  else if (q.load) k.at(X + s * deep * .4, y, z, (g) => { if (q.hold) k.info.fighters = (k.info.fighters || 0) + 1; q.hold && g.berth ? g.berth('fighter1', [s, 0, 0], (c) => q.load(c, q)) : q.load(g, q); });
  if (q.bare) return;
  const lid = leaf(-go, go);
  k.mouth({ cell: 'cell', ray: 'laser', bay: 'bay' }[q.kind], q.kind === 'ray' ? s * (C.X(y, z) + w * .2) : x0, y, z, w * .6, { in: q.kind === 'ray' ? 0 : deep * .4, d: dir, lid });
}

// a small closed faceted diamond for darts/cargo in bays
export const mini = (k, H, W, D, c = [.2, .24], col = 'hull3') => {
  const C = faceted(H, W, D, [[1, 0, 0, 0, 0], [.35, 1, 1, .6, .62], [-.35, 1, 1, .6, .62], [-1, 0, 0, 0, 0]]);
  for (const s of [1, -1]) for (const f of C.faces) for (const [e, g] of [[1, 1], [1, -1]]) {
    const vs = f.P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * y + f.gz * z), y * e, z * g));
    const n = V(k, s, -f.gy * e, -f.gz * g).normalize();
    const upN = area(f.P.map(([y, z]) => [y * e, z * g])) * s > 0;
    for (let i = 2; i < vs.length; i++) upN ? k.tri(vs[0], vs[i - 1], vs[i], k.c(col), BD, n, n, n) : k.tri(vs[0], vs[i], vs[i - 1], k.c(col), BD, n, n, n);
  }
};

// the real Congress fighter (Proxy) in a carrier gallery: exact fighter1 dimensions (16 m tall: H=8, W=2.6, D=1.8), silhouetted against lit gallery back wall
export const proxy = (k, H = 8, W = 2.6, D = 1.8) => {
  const C = kunai(H, W, D, { at: .44, mid: .54, dmid: .64, fuller: false });
  for (const s of [1, -1]) for (const f of C.faces) for (const [e, g] of [[1, 1], [1, -1]]) {
    const vs = f.P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * y + f.gz * z), y * e, z * g));
    const n = V(k, s, -f.gy * e, -f.gz * g).normalize();
    const upN = area(f.P.map(([y, z]) => [y * e, z * g])) * s > 0;
    const col = f.tag === 'chamfer' ? 'cer' : 'dark';
    for (let i = 2; i < vs.length; i++) upN ? k.tri(vs[0], vs[i - 1], vs[i], k.c(col), BD, n, n, n) : k.tri(vs[0], vs[i], vs[i - 1], k.c(col), BD, n, n, n);
  }
  const ys = [-H * .60, -H * .44, -H * .22, 0, H * .22, H * .44, H * .60];
  for (let i = 1; i < ys.length; i++) {
    k.strut([C.X(ys[i - 1], 0) + .08, ys[i - 1], 0], [C.X(ys[i], 0) + .08, ys[i], 0], .18, 'fold', M.glow, 4);
  }
};

export const engine = (a, b, w, deep, jet, more) => ({ kind: 'drive', a, b, w, deep, jet, ...more }), row = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export function trim(C, w, at = .8) {
  const j = { kind: 'jet', w, deep: w * 3 };
  if (C.faceted) {
    const yt = C.H * at, yb = -C.H * at;
    const j1 = { ...j, a: [yt - C.H * .035, C.half(yt - C.H * .035) * .36], b: [yt + C.H * .035, C.half(yt + C.H * .035) * .36] };
    const j2 = { ...j, a: [yb + C.H * .035, C.half(yb + C.H * .035) * .36], b: [yb - C.H * .035, C.half(yb - C.H * .035) * .36] };
    return { jets: [j1, j2] };
  }
  const jets = [{ ...j, a: up(C, .45, C.H * (at - .035)), b: up(C, .45, C.H * (at + .035)) }, C.belt ? { ...j, a: [C.belt * .3, .84 * C.half(C.belt * .3)], b: [C.belt * .62, .84 * C.half(C.belt * .62)] } : { ...j, a: side(C, .45, C.W * (at - .05)), b: side(C, .45, C.W * (at + .05)) }];
  return { jets };
}
export const put = (k, L) => { for (const [kind, name, x, y, r] of L) { k.mod(kind, name, x, y, 0, r); k.marks[kind] ??= [x, y, 0]; } k.marks.folder = [0, 0, 0]; };
