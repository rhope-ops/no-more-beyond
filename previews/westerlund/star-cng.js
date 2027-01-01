// The Congress: hull geometry tools — brutalist hollow-ground monoliths, razor twin-daggers, predatory cruciform blades, and split-monolith carriers.
// Hard planar faces and split normals only. Seamless, exact X/Z bilateral symmetry, no bolted rounded parts, cold obsidian-gunmetal & brushed titanium-silver.
// Units: metres. x = forward, y = up, z = across. A place on a face is [y, z], because each face looks front (+X) or back (-X).
import { M, V, SKIN, BACK, CER, DK, COP, BD, EDGE } from './hull-cng.js';
const { min, max, abs, hypot, sign } = Math;
// LIT: cold recessed steel inside an open weapon canyon
const LIT = [.32, .48, .08, 0], EPS = 1e-7;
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
export function gem(H, W, D, L, t = .5, b = .66) {
  const Q = L.map(([y, z]) => [y * H, z * W]), F = [], I = Q.map((p) => p.map((v) => v * t));
  for (let i = 1; i < Q.length; i++) F.push([[D, 0, 0], [b * D, ...I[i - 1]], [b * D, ...I[i]]], [[b * D, ...I[i - 1]], [0, ...Q[i - 1]], [0, ...Q[i]], [b * D, ...I[i]]]);
  const tips = Q.filter((p, i) => { const q = Q[i - 1], r = Q[i + 1]; return !q || (r ? (p[1] - q[1]) * (r[0] - p[0]) - (p[0] - q[0]) * (r[1] - p[1]) < 0 : p[1] >= q[1]); });
  return { ...form(H, W, D, Q, F, tips.map((p) => [[0, 0], p.map((v) => v * t), p])), tips, belt: H * .5 };
}

// ---- v2 brutalist razor twin-dagger dart (ZERO bowling-pin bulge / ZERO tubular column: continuous knife-straight & concave double-blade taper)
export function kunai(H, W, D, o = {}) {
  const s = o.at ?? .42, sBot = o.atBot ?? -.26, botW = o.botW ?? .68, m = o.mid ?? .26, dm = o.dmid ?? .38;
  const st = [
    [1, 0, 0, 0, 0],
    [.68, .28, .32, .12, .13],
    [s, 1.0, 1.0, .44, .40],
    [.24, .56, .66, .24, .27],
    [.02, m, dm, m * .44, dm * .40],
    [sBot, botW, min(1, botW + .08), botW * .44, min(1, botW + .08) * .40],
    [-.60, .22, .26, .095, .11],
    [-1, 0, 0, 0, 0],
  ];
  return faceted(H, W, D, st, {
    fuller: o.fuller === false ? null : (o.fuller || { yTop: .66, yBot: -.60, w: .18, d: .26, taper: .08, glow: true }),
    creases: [s, .02, sBot],
    belt: s * H,
    shells: o.shells ?? null,
    ribs: o.ribs ?? null,
    blades: o.blades ?? [
      { yTop: .56, yMid: .40, yBot: .18, yTip: .24, zTip: 1.0, rootIn: .42, thick: D * .52, collar: false },
      { yTop: -.14, yMid: -.26, yBot: -.44, yTip: -.36, zTip: botW, rootIn: .42, thick: D * .42, collar: false },
    ],
    collarFins: o.collarFins ?? null,
  });
}

// ---- v2 Plenary Sovereign: razor-slender 5,200 m obsidian-steel blade monolith (width ~21% H, depth ~12.4% H, < 10° needle tips, hollow-ground concave taper)
export function sword(H, W, D) {
  const st = [
    [1, 0, 0, 0, 0],
    [.72, .105, .14, .048, .059],
    [.58, .27, .32, .124, .134],
    [.38, 1.00, 1.00, .46, .42],
    [0, .50, .56, .23, .235],
    [-.40, .25, .30, .115, .126],
    [-.75, .082, .10, .038, .042],
    [-1, 0, 0, 0, 0],
  ];
  return faceted(H, W, D, st, {
    fuller: { yTop: .60, yBot: -.76, w: .16, d: .30, taper: .09, glow: true },
    creases: [.72, .58, .38, 0, -.40, -.75],
    belt: .38 * H,
    // Overhanging outer obsidian armor sheaths flanking the recessed centerline weapon canyon (depth ~12.4% D/H!)
    shells: [
      { yTop: .38, yMid: .12, yBot: -.38, zIn: .54, zOut: .98, xOff: .038, thick: .038, tipTop: .44, tipBot: -.48, col: 'hull3', ribStep: .14 },
      { yTop: .52, yMid: .34, yBot: -.18, zIn: .68, zOut: 1.03, xOff: .024, thick: .028, tipTop: .58, tipBot: -.26, col: 'hull', ribStep: .18 },
    ],
    // Fine monumental rib-bulkheads seated deep inside the centerline canyon (~44 m cadence)
    ribs: { yTop: .56, yBot: -.72, step: 44, depth: .22, wFrac: .72, thick: 7.5 },
    // Knife-thin lower stabilizing shroud fins hugging the concave lower bevels
    shroudFins: [
      { yTop: -.04, yBot: -.62, zFrac: .88, outFrac: .04, xFrac: .18, thick: 9 },
    ],
  });
}

// ---- legacy radiantStar kept compatible if ever imported, upgraded with hard razor facets and steeper hollow profile
export function radiantStar(H, W, D, L, o = {}) {
  const t1 = o.t1 ?? .42, d1 = o.d1 ?? .72, t2 = o.t2 ?? .74, d2 = o.d2 ?? .34;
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

// ---- multi-bevel hollow-ground brutalist faceted architectural hull builder
// stations: ordered from y=+1 down to y=-1, each [y_frac, z_edge, x_spine, z_bevel, x_bevel].
// Straight segments only between stations (ZERO splines, ZERO convex bulges).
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

  // Hollow-ground 4-vertex cross-section in +X/+Z half-space: F (canyon floor), L (canyon lip), B (concave bevel crease), E (razor lateral edge)
  const pts = S.map(([yf, ze, xs, zb, xb]) => {
    const y = yf * H;
    const [fw, fd] = fullerAt(yf);
    const zf = min(fw * W, zb * W * .72);
    const df = min(fd * D, xs * D * .72);
    const fPt = [max(0, xs * D - df), y, 0];
    const lPt = [xs * D, y, zf];
    const bPt = [xb * D, y, zb * W];
    const ePt = [0, y, ze * W];
    return { yf, y, fPt, lPt, bPt, ePt, zf, df };
  });

  const F = [];
  const pushTri = (a, b, c, tag, qn = null) => {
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
    const n1 = triN(a0, b0, b1), n2 = triN(a0, b1, a1);
    const n = [n1[0] + n2[0], n1[1] + n2[1], n1[2] + n2[2]];
    const l = hypot(...n) || 1;
    const qn = n.map((x) => x / l);
    pushTri(a0, b0, b1, tag, qn);
    pushTri(a0, b1, a1, tag, qn);
  };

  // Precompute optional welded razor wings (kept for smooth topology compatibility)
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

  const Q = [];
  for (let i = 0; i < pts.length; i++) {
    const wb = wingBands.find((b) => i > b.i0 && i < b.i1);
    if (wb) {
      if (!wb.emitted) { Q.push(wb.tip); wb.emitted = true; }
      continue;
    }
    Q.push([pts[i].y, pts[i].ePt[2]]);
  }

  // Razor vertical dihedral ridge lines (soft creases kept subtle so panels read as monolith planes, not wireframes)
  const ridges = [];
  ridges.push(pts.map((p) => [p.y, p.bPt[2]]));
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
  C.shells = o.shells || null;
  C.ribs = o.ribs || null;
  C.blades = o.blades || null;
  C.shroudFins = o.shroudFins || null;
  C.collarFins = o.collarFins || null;
  C.diagSpikes = o.diagSpikes || null;
  C.splitCanyon = o.splitCanyon || null;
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
  C.spineX = (y) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (y <= a.y + EPS && y >= b.y - EPS) {
        const t = abs(a.y - b.y) < EPS ? 0 : (a.y - y) / (a.y - b.y);
        return a.lPt[0] + (b.lPt[0] - a.lPt[0]) * t;
      }
    }
    return 0;
  };
  return C;
}

export const on = (C, u, y) => [y, u * C.half(y)];
// Place strictly on the flat inner facet between canyon lip and bevel ridge (u in 0..1)
export const innerAt = (C, u, y) => {
  const z0 = C.lip ? C.lip(y) : 0, z1 = C.bevel ? C.bevel(y) : C.half(y) * .46;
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

// ---- razor-faceted closed prism/plate helper (hard split normals on every face, exact winding)
function flatQuad(k, a, b, c, d, col, mat, outHint) {
  const colv = k.c(col);
  const A = V(k, ...a), B = V(k, ...b), C = V(k, ...c), D = V(k, ...d);
  const n = B.clone().sub(A).cross(C.clone().sub(A));
  if (n.lengthSq() < 1e-10) return;
  n.normalize();
  if (outHint) {
    const oh = V(k, ...outHint);
    if (n.dot(oh) < 0) n.negate();
  }
  const orig = B.clone().sub(A).cross(C.clone().sub(A));
  if (orig.dot(n) >= 0) {
    k.tri(A, B, C, colv, mat, n, n, n);
    k.tri(A, C, D, colv, mat, n, n, n);
  } else {
    k.tri(A, C, B, colv, mat, n, n, n);
    k.tri(A, D, C, colv, mat, n, n, n);
  }
}
function flatTri(k, a, b, c, col, mat, outHint) {
  const colv = k.c(col);
  const A = V(k, ...a), B = V(k, ...b), C = V(k, ...c);
  const n = B.clone().sub(A).cross(C.clone().sub(A));
  if (n.lengthSq() < 1e-10) return;
  n.normalize();
  if (outHint) {
    const oh = V(k, ...outHint);
    if (n.dot(oh) < 0) n.negate();
  }
  const orig = B.clone().sub(A).cross(C.clone().sub(A));
  if (orig.dot(n) >= 0) k.tri(A, B, C, colv, mat, n, n, n);
  else k.tri(A, C, B, colv, mat, n, n, n);
}

// Solid closed razor-edged blade fin mirrored symmetrically across X=0 and Z=0.
// Root penetrates deep inside the core hull spine (zRoot <= 0.42 * half(y)) so there is ZERO gap or floating look.
function emitBlade(k, C, b, r) {
  const yTop = b.yTop * C.H, yMid = b.yMid * C.H, yBot = b.yBot * C.H;
  const yTip = b.yTip * C.H, zTip = b.zTip * C.W;
  const zRootTop = max(0, C.half(yTop) * (b.rootIn ?? .42));
  const zRootMid = max(0, C.half(yMid) * (b.rootIn ?? .38));
  const zRootBot = max(0, C.half(yBot) * (b.rootIn ?? .42));
  const xBase = b.thick * .5;
  // Optional stepped armor shoulder midway out the blade for brutalist multi-tier menacing silhouette
  const hasCollar = b.collar !== false && zTip > C.half(yMid) * 1.15;
  const zCol = zRootMid + (zTip - zRootMid) * (b.collarFrac ?? .36);
  const xCol = xBase * (b.collarThick ?? .78);
  const yColTop = yMid + (yTop - yMid) * .48;
  const yColBot = yMid + (yBot - yMid) * .48;
  const colFace = b.col || 'hull';
  const colDark = 'cer';
  const colEdge = 'edge';

  for (const ez of [1, -1]) {
    // Tip point (razor thin X=0!)
    const T = [0, yTip, ez * zTip];
    for (const sx of [1, -1]) {
      const mat = sx > 0 ? SKIN : BACK;
      // Core ridge points on the hull-penetrating blade root
      const rT = [sx * xBase * .35, yTop, ez * zRootTop];
      const rM = [sx * xBase, yMid, ez * zRootMid];
      const rB = [sx * xBase * .35, yBot, ez * zRootBot];
      // Razor edge spine points at X=0
      const eT = [0, yTop, ez * max(zRootTop, C.half(yTop) * .96)];
      const eB = [0, yBot, ez * max(zRootBot, C.half(yBot) * .96)];
      // Upper sweeping blade facet
      const cM = [sx * xCol, yMid, ez * zCol];
      flatTri(k, rM, rT, cM, colFace, mat, [sx, .2, 0]);
      flatTri(k, rT, T, cM, colFace, mat, [sx, .35, ez * .2]);
      flatTri(k, rT, eT, T, 'hull3', mat, [sx, .45, ez * .2]);
      // Lower hollow-ground blade facet
      flatTri(k, rM, cM, rB, colDark, mat, [sx, -.2, 0]);
      flatTri(k, rB, cM, T, colFace, mat, [sx, -.35, ez * .2]);
      flatTri(k, rB, T, eB, 'hull3', mat, [sx, -.45, ez * .2]);
      // Optional dark recessed blade root cleave collar plate overhanging the inner root for shadow contrast
      if (hasCollar && r > 0) {
        const xS = xBase * 1.32;
        const s0 = [sx * xS, yColTop, ez * (zRootMid * .95)];
        const s1 = [sx * xS * .82, yMid, ez * (zRootMid + (zTip - zRootMid) * .28)];
        const s2 = [sx * xS, yColBot, ez * (zRootMid * .95)];
        const s0b = [sx * xBase * .6, yColTop, ez * (zRootMid * .95)];
        const s1b = [sx * xBase * .4, yMid, ez * (zRootMid + (zTip - zRootMid) * .28)];
        const s2b = [sx * xBase * .6, yColBot, ez * (zRootMid * .95)];
        flatTri(k, s0, s1, s2, 'hull3', mat, [sx, 0, ez * .15]);
        flatQuad(k, s0, s0b, s1b, s1, colDark, CER, [0, 1, ez * .3]);
        flatQuad(k, s1, s1b, s2b, s2, colDark, CER, [0, -1, ez * .3]);
        k.strut(s0, s1, r * .48, colEdge, EDGE, 4);
        k.strut(s1, s2, r * .48, colEdge, EDGE, 4);
      }
      // Razor highlight creases along blade spine and leading/trailing edges
      if (r > 0) {
        k.strut(rM, cM, r * .52, colEdge, EDGE, 4);
        k.strut(cM, T, r * .48, colEdge, EDGE, 4);
      }
    }
    if (r > 0) {
      const eT = [0, yTop, ez * max(zRootTop, C.half(yTop) * .96)];
      const eB = [0, yBot, ez * max(zRootBot, C.half(yBot) * .96)];
      k.strut(eT, T, r * .72, colEdge, EDGE, 4);
      k.strut(T, eB, r * .72, colEdge, EDGE, 4);
    }
  }
}

// Recessed dark steel diagonal spike (Joint Session Set A double-blade — steeply swept, varied length, thick stepped obsidian roots)
function emitDiagSpike(k, C, s, r) {
  const zRoot = max(0, C.half(s.yRoot * C.H) * .45);
  const yRoot = s.yRoot * C.H;
  const tipY = s.yTip * C.H, tipZ = s.zTip * C.W;
  const xBase = s.thick * .5;
  for (const ey of (s.ys || [1, -1])) for (const ez of [1, -1]) {
    const T = [0, ey * tipY, ez * tipZ];
    const spreadY = s.rootHalfY * C.H;
    const pA = [0, ey * (yRoot + spreadY), ez * max(0, C.half(ey * (yRoot + spreadY)) * .52)];
    const pB = [0, ey * (yRoot - spreadY), ez * max(0, C.half(ey * (yRoot - spreadY)) * .52)];
    for (const sx of [1, -1]) {
      const mat = sx > 0 ? SKIN : BACK;
      const R = [sx * xBase, ey * yRoot, ez * zRoot];
      flatTri(k, R, pA, T, 'cer', mat, [sx, ey * .2, ez * .2]);
      flatTri(k, R, T, pB, 'hull3', mat, [sx, -ey * .2, ez * .2]);
      if (r > 0) k.strut(R, T, r * .40, 'edge', EDGE, 4);
    }
    if (r > 0) {
      k.strut(pA, T, r * .55, 'edge', EDGE, 4);
      k.strut(T, pB, r * .55, 'edge', EDGE, 4);
    }
  }
}

// Nested stepped obsidian-steel armor sheath hovering slightly outside the core hull bevel over a deep pitch-black shadow gap,
// physically anchored inside the core hull with dark spacer bulkheads (ZERO floating parts, ZERO gun occlusion!).
function emitShell(k, C, sh, r) {
  const yT = sh.yTop * C.H, yM = sh.yMid * C.H, yB = sh.yBot * C.H;
  const ys = [yT, yM, yB];
  const xGap = sh.xOff * C.D * .48, xTh = sh.thick * C.D * .78;
  const mat = sh.col === 'hull' ? SKIN : CER;
  const colFront = sh.col || 'hull3';
  const zAt = (y, f) => max(0, C.half(y) * f);
  const xSurf = (y, z) => max(0, C.X(y, z));
  for (const ez of [1, -1]) for (const sx of [1, -1]) {
    // Inner lip (facing canyon) & outer razor edge (overhanging lateral edge)
    const inPts = ys.map((y, i) => {
      const z = zAt(y, sh.zIn);
      const t = i === 1 ? 1 : .28;
      return [sx * (xSurf(y, z) + xGap * t + xTh * t), y, ez * z];
    });
    const outPts = ys.map((y, i) => {
      const z = zAt(y, i === 1 ? sh.zOut : (sh.zIn + (sh.zOut - sh.zIn) * .55));
      const base = xSurf(y, min(C.half(y) * .96, z));
      const t = i === 1 ? 1 : .22;
      return [sx * (base + xGap * t * .45 + xTh * t * .55), y, ez * z];
    });
    // Back face embedded solidly into the core hull so side profile reads as a continuous solid terraced armor step (zero detached hook shards!)
    const inBack = inPts.map(([x, y, z]) => [sx * max(0, xSurf(y, abs(z)) - max(2, xTh * .55)), y, z]);
    const outBack = outPts.map(([x, y, z]) => [sx * max(0, xSurf(y, min(C.half(y) * .96, abs(z))) - max(2, xTh * .55)), y, z]);
    // Raked needle top & bottom extensions
    const zTipTop = zAt(yT, sh.zIn + (sh.zOut - sh.zIn) * .28);
    const zTipBot = zAt(yB, sh.zIn + (sh.zOut - sh.zIn) * .28);
    const tipTop = [sx * (xSurf(sh.tipTop * C.H, zTipTop) + xTh * .12), sh.tipTop * C.H, ez * zTipTop];
    const tipBot = [sx * (xSurf(sh.tipBot * C.H, zTipBot) + xTh * .12), sh.tipBot * C.H, ez * zTipBot];
    // Outer armored plate face (faceted across yM)
    flatQuad(k, inPts[0], outPts[0], outPts[1], inPts[1], colFront, sx > 0 ? SKIN : BACK, [sx, .15, ez * .25]);
    flatQuad(k, inPts[1], outPts[1], outPts[2], inPts[2], colFront, sx > 0 ? SKIN : BACK, [sx, -.15, ez * .25]);
    flatTri(k, tipTop, outPts[0], inPts[0], 'hull3', sx > 0 ? SKIN : BACK, [sx, .4, ez * .2]);
    flatTri(k, inPts[2], outPts[2], tipBot, 'hull3', sx > 0 ? SKIN : BACK, [sx, -.4, ez * .2]);
    // Solid terraced gunmetal inner & outer side walls returning cleanly into the spine (visible connection from EVERY angle!)
    flatQuad(k, inPts[0], inPts[1], inBack[1], inBack[0], 'hull2', CER, [0, 0, -ez]);
    flatQuad(k, inPts[1], inPts[2], inBack[2], inBack[1], 'hull2', CER, [0, 0, -ez]);
    flatTri(k, tipTop, inPts[0], inBack[0], 'hull2', CER, [0, 0, -ez]);
    flatTri(k, inPts[2], tipBot, inBack[2], 'hull2', CER, [0, 0, -ez]);
    flatQuad(k, outPts[0], outBack[0], outBack[1], outPts[1], 'hull2', sx > 0 ? SKIN : BACK, [0, 0, ez]);
    flatQuad(k, outPts[1], outBack[1], outBack[2], outPts[2], 'hull2', sx > 0 ? SKIN : BACK, [0, 0, ez]);
    flatTri(k, tipTop, outBack[0], outPts[0], 'hull2', sx > 0 ? SKIN : BACK, [0, 0, ez]);
    flatTri(k, outPts[2], outBack[2], tipBot, 'hull2', sx > 0 ? SKIN : BACK, [0, 0, ez]);
    // Razor silver edge glints along inner canyon lip and outer blade edge
    if (r > 0) {
      k.strut(tipTop, inPts[0], r * .46, 'edge', EDGE, 4);
      k.strut(inPts[0], inPts[1], r * .55, 'edge', EDGE, 4);
      k.strut(inPts[1], inPts[2], r * .55, 'edge', EDGE, 4);
      k.strut(inPts[2], tipBot, r * .46, 'edge', EDGE, 4);
      k.strut(tipTop, outPts[0], r * .48, 'edge', EDGE, 4);
      k.strut(outPts[0], outPts[1], r * .62, 'edge', EDGE, 4);
      k.strut(outPts[1], outPts[2], r * .62, 'edge', EDGE, 4);
      k.strut(outPts[2], tipBot, r * .48, 'edge', EDGE, 4);
    }
    // Structural dark spacer bulkheads anchoring the shell deep inside the black shadow gap (every step)
    const step = sh.ribStep ?? .22;
    for (let f = step; f < 1 - step * .5; f += step) {
      const y = yB + (yT - yB) * f;
      const zI = zAt(y, sh.zIn * 1.03);
      const zO = zAt(y, sh.zIn + (sh.zOut - sh.zIn) * .5);
      const xB = xSurf(y, zI);
      k.strut([sx * max(0, xB - 1), y, ez * zI], [sx * (xB + xGap * .85), y, ez * zI], max(.6, xTh * .22), 'cer', CER, 4);
      k.strut([sx * (xB + xGap * .5), y, ez * zI], [sx * (xSurf(y, zO) + xGap * .35), y, ez * zO], max(.6, xTh * .18), 'cer2', CER, 4);
    }
  }
  void mat;
}

// Knife-thin stabilizing shroud fins hugging concave bevels inside overall hull width
function emitShroudFin(k, C, f, r) {
  const yT = f.yTop * C.H, yB = f.yBot * C.H, yM = (yT + yB) * .5;
  const xBase = f.thick * .5;
  for (const ez of [1, -1]) {
    const zT = max(0, C.half(yT) * f.zFrac), zM = max(0, C.half(yM) * (f.zFrac + f.outFrac)), zB = max(0, C.half(yB) * f.zFrac);
    const zIn = max(0, C.half(yM) * (f.zFrac * .52));
    for (const sx of [1, -1]) {
      const xM = max(0, C.X(yM, zIn) * (f.xFrac ?? .35));
      const pT = [sx * max(0, C.X(yT, zT) * .4), yT, ez * zT];
      const pM = [sx * (xM + xBase), yM, ez * zIn];
      const pO = [0, yM, ez * zM];
      const pB = [sx * max(0, C.X(yB, zB) * .4), yB, ez * zB];
      flatTri(k, pT, pO, pM, 'hull3', sx > 0 ? SKIN : BACK, [sx, .2, ez * .2]);
      flatTri(k, pM, pO, pB, 'cer', sx > 0 ? SKIN : BACK, [sx, -.2, ez * .2]);
      if (r > 0) {
        k.strut(pT, pO, r * .46, 'edge', EDGE, 4);
        k.strut(pO, pB, r * .46, 'edge', EDGE, 4);
      }
    }
  }
}

// Swept angular collar fins on Point of Order (zero hourglass, strictly inside hull width)
function emitCollarFin(k, C, f, r) {
  const yT = f.yTop * C.H, yB = f.yBot * C.H;
  const xTh = f.thick * .5;
  for (const ez of [1, -1]) {
    const zRoot = C.half(yT) * .88;
    const zTip = zRoot + f.outFrac * C.W;
    for (const sx of [1, -1]) {
      const xT = max(0, C.X(yT, zRoot * .7) * .65);
      const p0 = [sx * xT, yT, ez * zRoot * .62];
      const p1 = [sx * (xT * .5), yT - (yT - yB) * .18, ez * zRoot];
      const p2 = [0, yB, ez * zTip];
      const p3 = [sx * xTh, yB + (yT - yB) * .32, ez * (C.half(yB) * .85)];
      flatTri(k, p0, p1, p2, 'hull3', sx > 0 ? SKIN : BACK, [sx, .1, ez * .3]);
      flatTri(k, p0, p2, p3, 'cer', sx > 0 ? SKIN : BACK, [sx, -.1, ez * .2]);
      if (r > 0) {
        k.strut(p1, p2, r * .48, 'edge', EDGE, 4);
        k.strut(p2, p3, r * .40, 'edge', EDGE, 4);
      }
    }
  }
}

// Fine structural rib-bulkheads inside the recessed axial canyon (for monumental 5 km scale!).
// Strictly recessed inside the canyon floor (never obstructs weapon slit muzzles!).
function emitCanyonRibs(k, C, rb) {
  const y0 = rb.yBot * C.H, y1 = rb.yTop * C.H;
  const step = rb.step;
  const count = min(140, max(4, Math.floor((y1 - y0) / step)));
  for (const sx of [1, -1]) {
    for (let i = 1; i < count; i++) {
      const y = y0 + (y1 - y0) * i / count;
      const lipZ = C.lip ? C.lip(y) : 0;
      if (lipZ < rb.thick * 1.4) continue;
      const xFloor = C.X(y, 0);
      const xLip = C.spineX ? C.spineX(y) : C.X(y, lipZ);
      const d = xLip - xFloor;
      if (d < rb.thick * .6) continue;
      const rx = xFloor + min(d * (rb.depth ?? .32), d - rb.thick * .6);
      const rz = lipZ * (rb.wFrac ?? .94);
      k.strut([sx * rx, y, -rz], [sx * rx, y, rz], rb.thick * .5, 'cer', CER, 4);
      // Small side buttress struts climbing slightly up the dark canyon walls
      k.strut([sx * rx, y, rz], [sx * (xFloor + d * .78), y, lipZ * .98], rb.thick * .38, 'cer2', CER, 4);
      k.strut([sx * rx, y, -rz], [sx * (xFloor + d * .78), y, -lipZ * .98], rb.thick * .38, 'cer2', CER, 4);
    }
  }
}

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
    // Razor-thin cold icy-silver spine sliver recessed deep inside the axial canyon (clipped cleanly against on-axis AND z=0 crossing slits)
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
            const xa = s * (C.X(ya, 0) + r * .18), xb = s * (C.X(yb, 0) + r * .18);
            k.strut([xa, ya, 0], [xb, yb, 0], r * (s > 0 ? .26 : .20), s > 0 ? 'fold' : 'engine', M.glow, 4);
          }
        }
        from = max(from, c1);
      }
    }
    // Crisp razor edge glints along primary vertical bevel ridges (soft horizontal creases very subtle)
    if (r) for (const R of C.ridges) {
      const rw = R.soft ? r * .24 : r * .60;
      if (C.asym) {
        const seen = new Set();
        for (const [e, g] of fl) {
          const pts = R.map(([y, z]) => [y * e, z * g]), id = pts.map((p) => p.map((v) => Math.round(v)).join()).join('/');
          if (seen.has(id)) continue; seen.add(id);
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i], dy = b[0] - a[0], dz = b[1] - a[1], segL = hypot(dy, dz);
            if (segL < EPS) continue;
            const uy = dy / segL, uz = dz / segL;
            const cut = [];
            for (const q of L) {
              const P = q.n.poly, o = sign(area(P));
              let t0 = 0, t1 = segL;
              let hit = true;
              for (let j = 0; j < P.length; j++) {
                const p0 = P[j], p1 = P[(j + 1) % P.length];
                const ex = p1[0] - p0[0], ez = p1[1] - p0[1];
                // Half-plane inward normal * o
                const nx = -ez * o, nz = ex * o;
                const d0 = (a[0] - p0[0]) * nx + (a[1] - p0[1]) * nz;
                const dd = dy * nx + dz * nz;
                if (abs(dd) < 1e-9) { if (d0 < 0) { hit = false; break; } }
                else {
                  const t = -d0 / dd * segL;
                  if (dd > 0) t0 = max(t0, t);
                  else t1 = min(t1, t);
                  if (t0 >= t1) { hit = false; break; }
                }
              }
              if (hit && t1 - t0 > 1e-3) cut.push([max(0, t0), min(segL, t1)]);
            }
            cut.sort((x, y) => x[0] - y[0]);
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
    for (const [e, g] of fl) for (let i = 1; i < C.Q.length; i++) lines.push([[0, C.Q[i - 1][0] * e, C.Q[i - 1][1] * g], [0, C.Q[i][0] * e, C.Q[i][1] * g], r * .88]);
    for (const [a, b, w] of lines) k.strut(a, b, w, 'edge', EDGE, 4);
  }
  // Emit brutalist v2 layered architecture (stepped obsidian shells, canyon rib-bulkheads, swept razor blades, shroud/collar fins)
  if (C.shells) for (const sh of C.shells) emitShell(k, C, sh, r);
  if (C.ribs) emitCanyonRibs(k, C, C.ribs);
  if (C.blades) for (const b of C.blades) emitBlade(k, C, b, r);
  if (C.diagSpikes) for (const ds of C.diagSpikes) emitDiagSpike(k, C, ds, r);
  if (C.shroudFins) for (const sf of C.shroudFins) emitShroudFin(k, C, sf, r);
  if (C.collarFins) for (const cf of C.collarFins) emitCollarFin(k, C, cf, r);
}

function slit(k, C, q, s, r) {
  const fl = C.asym ? [[1, 1], [1, -1]] : flips;
  const { ts, v, p, wide } = q.n, F = V(k, s, 0, 0), mid = mix(q.a, q.b, .5), Z = C.X(...mid), deep = min(q.deep, max(q.w * .6, Z * .82)), t = q.t ?? q.w * .3, skin = { gun: 1, pd: 1, cell: 1, bay: 1, ray: 1 }[q.kind];
  const P = (e, h) => ts.map((x) => { const c = p(x, e); return V(k, s * max(0, C.X(...c) - h), ...c); });
  const bed = (e, d = 1) => ts.map((x) => { const c = p(x, e), m = C.X(...p(x, 0)); return V(k, s * max(m * .14, m - max(t * 1.7, deep * d * min(1, wide(x) / q.w * 1.6))), ...c); });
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
  // Deep shadowed obsidian carrier launch canyon (Delegation v2): NO yellow plates! Subtle cold icy-silver guidance strips illuminating crisp metallic Proxy fighters!
  if (q.kind === 'gallery') {
    for (const e of [1, -1]) {
      strip(k, P(e, 0), P(e, t * 1.1), to, 'cer2', CER);
      strip(k, P(e, t * 1.1), bed(e * .88, 1), to, 'dark', DK);
    }
    strip(k, bed(.88, 1), bed(-.88, 1), F, 'dark', DK);
    // Cool rimlit deep steel strip behind fighters so every 16 m metallic Proxy twin-dagger silhouette pops clearly inside the dark shadowed canyon
    strip(k, bed(.62, .94), bed(-.62, .94), F, 'bayBack', [.38, .50, .34, 0]);
    // Thin cold icy-silver recessed runway guidance rails along both canyon lips
    const topSign = v[0] >= 0 ? 1 : -1;
    for (const e of [topSign * .78, -topSign * .78]) {
      const g0 = p(.03, e), g1 = p(.97, e);
      const x0 = s * max(C.X(...g0) * .20, C.X(...g0) - deep * .22);
      const x1 = s * max(C.X(...g1) * .20, C.X(...g1) - deep * .22);
      k.strut([x0, g0[0], g0[1]], [x1, g1[0], g1[1]], max(.48, q.w * .045), 'fold', M.glow, 4);
    }
    // Fine dark structural stall ribs between berthed fighters
    const cnt = q.count || 7;
    for (let i = 1; i < cnt; i++) {
      const xf = .04 + .92 * i / cnt;
      const cA = p(xf, -.88), cB = p(xf, .88), mX = C.X(...p(xf, 0));
      const dX = s * max(mX * .18, mX - deep * .90), fX = s * max(mX * .18, mX - t * 1.2);
      k.strut([dX, cA[0], cA[1]], [dX, cB[0], cB[1]], max(.4, q.w * .038), 'cer', CER, 4);
      k.strut([fX, cA[0], cA[1]], [dX, cA[0], cA[1]], max(.4, q.w * .038), 'cer2', CER, 4);
      k.strut([fX, cB[0], cB[1]], [dX, cB[0], cB[1]], max(.4, q.w * .038), 'cer2', CER, 4);
    }
    // Berth real sculpted metallic silver Proxy fighters cleanly in the recessed shadowed canyon, facing outward
    for (let i = 0; i < cnt; i++) {
      const xf = .04 + .92 * (i + .5) / cnt;
      const [fy, fz] = p(xf, 0);
      const mX = C.X(fy, fz);
      const bx = s * max(mX * .28, mX - deep * .20);
      k.at(bx, fy, fz, (g) => {
        if (q.hold) k.info.fighters = (k.info.fighters || 0) + 1;
        q.hold && g.berth ? g.berth('fighter1', [s, 0, 0], (c) => q.load(c, q)) : q.load(g, q);
      });
    }
    if (q.first) k.mod('store', q.name || 'Fighter slits', s * max(Z * .25, Z - deep * .5), mid[0], mid[1], max(deep * .5, q.w));
    return;
  }
  if (q.kind === 'pane') { strip(k, P(1, 0), P(1, t), to, 'dark', DK); strip(k, P(-1, 0), P(-1, t), to, 'dark', DK); strip(k, P(1, t), P(-1, t), F, 'lens', [.10, .42, 0, 0]); return; }
  if (!skin) {
    for (const e of [1, -1]) { strip(k, P(e, 0), bed(e * .8, .6), to, 'dark', DK); strip(k, bed(e * .8, .6), bed(e * .62, .84), to, 'cer', CER); strip(k, bed(e * .62, .84), bed(e * .5), to, 'ember', q.kind === 'drive' ? [.5, .3, .45, 0] : COP); }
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
    for (let i = 1; i < c.length; i++) k.strut(c[i - 1], c[i], max(q.w * .06, r * .28), 'fold', M.glow, 4);
    const m = c[c.length >> 1];
    const lean = abs(c.at(-1)[0] - m[0]) / max(1e-6, hypot(c.at(-1)[1] - m[1], c.at(-1)[2] - m[2]));
    k.mod('gun', q.name || 'Blade gun', m[0], m[1], m[2], min(deep * .5, q.w * 3)).mouth('beam', s * (C.X(m[1], m[2]) + q.w * (.26 + .24 * lean)), m[1], m[2], q.w * .3, { in: 0, d: dir, lid: wave[mean * 2][0] });
    return;
  }
  const l = q.n.L, y = mid[0], z = mid[1], w = q.w, X = bed(0)[ts.length >> 1].x, a = [y - q.n.u[0] * l * .27, z - q.n.u[1] * l * .27], b = [y + q.n.u[0] * l * .27, z + q.n.u[1] * l * .27];
  if (q.kind === 'pd') {
    k.strut([X, y, z], [X + s * deep * .35, y, z], w * .45, 'cop', COP, 5);
    k.strut([X + s * deep * .35, ...a], [X + s * deep * .35, ...b], w * .34, 'cer', CER, 4);
    k.strut([X + s * (deep * .35 + w * .3), ...a], [X + s * (deep * .35 + w * .3), ...b], w * .10, 'fold', M.glow, 4);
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
  else if (q.kind === 'ray') { k.strut([X, y, z], [X + s * deep * .3, y, z], w * .5, 'cop', COP, 5); k.strut([X + s * deep * .3, ...a], [X + s * deep * .3, ...b], w * .45, 'cer', CER, 5); k.strut([X + s * (deep * .3 + w * .4), ...a], [X + s * (deep * .3 + w * .4), ...b], w * .11, 'fold', M.glow, 4); }
  else if (q.load) k.at(X + s * deep * .4, y, z, (g) => { if (q.hold) k.info.fighters = (k.info.fighters || 0) + 1; q.hold && g.berth ? g.berth('fighter1', [s, 0, 0], (c) => q.load(c, q)) : q.load(g, q); });
  if (q.bare) return;
  const lid = leaf(-go, go);
  k.mouth({ cell: 'cell', ray: 'laser', bay: 'bay' }[q.kind], q.kind === 'ray' ? s * (C.X(y, z) + w * .2) : x0, y, z, w * .6, { in: q.kind === 'ray' ? 0 : deep * .4, d: dir, lid });
}

// a small closed razor faceted diamond for darts/cargo in bays
export const mini = (k, H, W, D, c = [.2, .24], col = 'hull') => {
  const C = faceted(H, W, D, [[1, 0, 0, 0, 0], [.35, 1, 1, .46, .42], [-.35, 1, 1, .46, .42], [-1, 0, 0, 0, 0]]);
  for (const s of [1, -1]) for (const f of C.faces) for (const [e, g] of [[1, 1], [1, -1]]) {
    const vs = f.P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * y + f.gz * z), y * e, z * g));
    const n = V(k, s, -f.gy * e, -f.gz * g).normalize();
    const upN = area(f.P.map(([y, z]) => [y * e, z * g])) * s > 0;
    for (let i = 2; i < vs.length; i++) upN ? k.tri(vs[0], vs[i - 1], vs[i], k.c(col), BD, n, n, n) : k.tri(vs[0], vs[i], vs[i - 1], k.c(col), BD, n, n, n);
  }
};

// The real Congress fighter (Proxy) in a carrier launch canyon: exact 16 m splinter twin-dagger scale (H=8, W=1.4, D=1.0).
// Bright cold titanium-silver inner faces + dark steel chamfers + icy-silver spine sliver so EVERY fighter silhouette pops cleanly inside dark bays!
export const proxy = (k, H = 8, W = 1.4, D = 1.0) => {
  const C = kunai(H, W, D, { at: .42, atBot: -.26, botW: .68, mid: .26, dmid: .38, fuller: false, blades: [] });
  for (const s of [1, -1]) for (const f of C.faces) for (const [e, g] of [[1, 1], [1, -1]]) {
    const vs = f.P.map(([y, z]) => V(k, s * max(0, f.x0 + f.gy * y + f.gz * z), y * e, z * g));
    const n = V(k, s, -f.gy * e, -f.gz * g).normalize();
    const upN = area(f.P.map(([y, z]) => [y * e, z * g])) * s > 0;
    const col = f.tag === 'chamfer' ? 'hullChamfer' : 'rim';
    for (let i = 2; i < vs.length; i++) upN ? k.tri(vs[0], vs[i - 1], vs[i], k.c(col), BD, n, n, n) : k.tri(vs[0], vs[i], vs[i - 1], k.c(col), BD, n, n, n);
  }
  const ys = [-H * .62, -H * .26, .02 * H, .42 * H, H * .70];
  for (let i = 1; i < ys.length; i++) {
    k.strut([C.X(ys[i - 1], 0) + .08, ys[i - 1], 0], [C.X(ys[i], 0) + .08, ys[i], 0], .14, 'fold', M.glow, 4);
  }
};

export const engine = (a, b, w, deep, jet, more) => ({ kind: 'drive', a, b, w, deep, jet, ...more }), row = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export function trim(C, w, at = .8) {
  const j = { kind: 'jet', w, deep: w * 3 };
  if (C.faceted) {
    const yt = C.H * at, yb = -C.H * at;
    const j1 = { ...j, a: [yt - C.H * .03, C.half(yt - C.H * .03) * .36], b: [yt + C.H * .03, C.half(yt + C.H * .03) * .36] };
    const j2 = { ...j, a: [yb + C.H * .03, C.half(yb + C.H * .03) * .36], b: [yb - C.H * .03, C.half(yb - C.H * .03) * .36] };
    return { jets: [j1, j2] };
  }
  const jets = [{ ...j, a: up(C, .45, C.H * (at - .035)), b: up(C, .45, C.H * (at + .035)) }, C.belt ? { ...j, a: [C.belt * .3, .84 * C.half(C.belt * .3)], b: [C.belt * .62, .84 * C.half(C.belt * .62)] } : { ...j, a: side(C, .45, C.W * (at - .05)), b: side(C, .45, C.W * (at + .05)) }];
  return { jets };
}
export const put = (k, L) => { for (const [kind, name, x, y, r] of L) { k.mod(kind, name, x, y, 0, r); k.marks[kind] ??= [x, y, 0]; } k.marks.folder = [0, 0, 0]; };
