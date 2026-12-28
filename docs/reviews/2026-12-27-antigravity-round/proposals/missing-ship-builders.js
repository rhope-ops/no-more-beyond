// Source code for all 15 redesigned missing-ship 3D builders (14 ships; Congress Quorum in Star + Diamond).
// Uses each faction's existing Westerlund Yard helper modules (relative imports to previews/westerlund/).
// Proposal reference only — not wired into live fleet files yet.
// Shared Westerlund helper bindings for all 15 redesigned missing-ship builders.
import * as THREE from 'three';
import { M } from '../../../../previews/westerlund/kit.js';
import {
  CH, PRONG, CHEEK, chisel, prong, cheek, drives, gyro, lid, louvre, eye, citadel,
  SQ, hull, seat, spot, vane, slot, conn, jets, bar, warren, sect, ports, tripod,
} from '../../../../previews/westerlund/hull-exu.js';
import {
  C, GB, wedge, blade, cell, can, lookout, cabin, wheelhouse, motor, wing, garden,
} from '../../../../previews/westerlund/spc-hulls.js';
import {
  slab as cgSlab, pipe as cgPipe, tank as cgTank, bay as cgBay, load as cgLoad,
} from '../../../../previews/westerlund/craft-gear.js';
import { cut as jsnCut } from '../../../../previews/westerlund/slab-jsn.js';
import * as F_NMB from '../../../../previews/westerlund/scale-form.js';
import {
  CER as NMB_CER, SM as NMB_SM, NEV as NMB_NEV, XEN as NMB_XEN,
  bar as nmbBar, beams as nmbBeams, waist as nmbWaist, pan as nmbPan,
  slit as nmbSlit, free as nmbFree, cowl as nmbCowl, sink as nmbSink,
} from '../../../../previews/westerlund/parts-nmb.js';
import {
  BLADE as GFD_BLADE, B as GFD_B, E as GFD_E,
  edge as gfdEdge, spineBeam as gfdSpineBeam, buttress as gfdButtress,
  web as gfdWeb, wings as gfdWings,
} from '../../../../previews/westerlund/hull-gfd.js';
import {
  fineness as reachFineness, rng as reachRng, line as reachLine, body as reachBody,
  under as reachUnder, coat as reachCoat, plate as reachPlate, keel as reachKeel,
  sinew as reachSinew, duct as reachDuct, wound as reachWound, cradle as reachCradle,
  gun as reachGun, lance as reachLance, scales as reachScales, eye as reachEye,
  turn as reachTurn, hood as reachHood, drive as reachDrive, fin as reachFin,
  THICK as REACH_THICK, BONE as REACH_BONE, BONES as REACH_BONES, OLDB as REACH_OLDB,
  FLESH as REACH_FLESH, PALE as REACH_PALE, SLICK as REACH_SLICK, STEEL as REACH_STEEL,
} from '../../../../previews/westerlund/reach-kit.js';
import {
  star as cngStar, diamond as cngDiamond, gem as cngGem, hull as cngHull,
  engine as cngEngine, row as cngRow, up as cngUp, side as cngSide,
  on as cngOn, trim as cngTrim, mini as cngMini, put as cngPut,
} from '../../../../previews/westerlund/star-cng.js';
import {
  vec as asiVec, sliver as asiSliver, hone as asiHone, cut as asiCut,
  split as asiSplit, hollow as asiHollow, prism as asiPrism, rect as asiRect,
  draw as asiDraw, jaw as asiJaw, trap as asiTrap, lance as asiLance,
  graser as asiGraser, rod as asiRod, mind as asiMind, heart as asiHeart,
  slit as asiSlit, flank as asiFlank, splinters as asiSplinters, shoal as asiShoal,
} from '../../../../previews/westerlund/shard-asi.js';

const U = Math.PI * 2;
const OCT = Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * U / 8), Math.sin((i + 0.5) * U / 8)]);
const ROUND = Array.from({ length: 14 }, (_, i) => [
  Math.sign(Math.cos(i / 7 * Math.PI)) * Math.abs(Math.cos(i / 7 * Math.PI)) ** 0.7,
  Math.sign(Math.sin(i / 7 * Math.PI)) * Math.abs(Math.sin(i / 7 * Math.PI)) ** 0.7,
]);

// Authentic internal JSN helpers copied verbatim from previews/westerlund/new-jsn.js & slab-jsn.js (no repo edits).
const JSN_B = [0.4, 0.45, 0, 1];
const JSN_EDGE = [0.18, 0.92, 0, 0];
const jsnBlock = (k, x0, x1, y0, y1, z0, z1, col = 'hull', mat = JSN_B) => k.loft(
  [[x0, (z1 - z0) / 2, (y1 - y0) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
   [x1, (z1 - z0) / 2, (y1 - y0) / 2, (y0 + y1) / 2, (z0 + z1) / 2]],
  SQ, col, mat, { smooth: false },
);
const jsnMove = (k, o, fn) => {
  if (!k.moves) return k.open(o, fn);
  const v = new k.V(...o.slide).applyMatrix4(k.m).sub(new k.V().applyMatrix4(k.m));
  const id = [v.x, v.y, v.z, o.from * 10, o.to * 10].map((n) => Math.round(n * 10) || 0).join();
  if (!k.moves.has(id)) k.moves.set(id, []);
  k.moves.get(id).push({ m: k.m.clone(), o, fn });
};
const jsnMerged = (k, fn) => {
  k.moves = new Map();
  fn();
  const all = k.moves, m = k.m;
  k.moves = null;
  for (const L of all.values()) {
    k.m = L[0].m;
    k.open(L[0].o, () => { for (const q of L) { k.m = q.m; q.fn(k); } });
  }
  k.m = m;
};
const jsnHatch = (k, x, y, z, l, w, d, fn, o = {}) => k.at(x, y, z, (q) => {
  const t = Math.max(0.25, l * 0.008), f = o.from ?? 0;
  q.box(0, t * 0.4, 0, l * 0.98, t * 0.5, w * 0.98, 'void', M.void, { bevel: 0.01 });
  q.mir((p) => {
    p.box(0, t * 0.9, w * 0.47, l * 0.94, t * 0.3, w * 0.012, 'fold', [1, 0, 0.8, 0], { bevel: 0.01 });
    jsnMove(p, { slide: [0, 0, w * 0.52], from: f, to: f + 0.4 }, (g) => g.box(0, t * 1.4, w * 0.25, l * 1.02, t, w * 0.505, 'hull', JSN_B, { bevel: t * 0.2 }));
  });
  const r = k.moves ? Math.max(d + t, o.reach ?? 0) : d + t;
  jsnMove(q, { slide: [0, r, 0], from: f + 0.35, to: Math.min(1, f + 0.85) }, (g) => {
    if (!o.bare) g.box(0, t - r - d * 0.42, 0, l * 0.3, d * 0.9, w * 0.4, 'hull2', JSN_B);
    g.at(0, t - r, 0, fn);
  });
}, o.rx || 0, 0, o.rz || 0);
const jsnSide = (k, w, x, l, h, d, fn, from, reach) => k.mir((q) => jsnHatch(q, x, 0, w / 2, l, h, d, fn, { rx: U / 4, from, reach }));
const jsnSlit = (k, x, w, h) => {
  k.box(x + h * 0.4, 0, 0, h * 1.4, h * 1.7, w * 1.06, 'dark', M.dark, { bevel: h * 0.1 });
  k.box(x - h * 0.32, 0, 0, h * 0.1, h * 0.8, w * 0.96, 'engine', M.glow, { bevel: 0.02 });
  const n = Math.max(1, Math.round(w / h / 2));
  for (let i = 0; i < n; i++) k.exhaust(x - h * 0.3, 0, (i - (n - 1) / 2) * w / n, h * 0.75, w / n / h * 0.6);
};
const jsnPins = (k, x, y, z, l, n) => {
  const p = (a, b, w, h, c, m) => k.quad(
    new k.V(a - w / 2, b - h / 2, z + 0.06), new k.V(a + w / 2, b - h / 2, z + 0.06),
    new k.V(a + w / 2, b + h / 2, z + 0.06), new k.V(a - w / 2, b + h / 2, z + 0.06),
    k.c(c), m,
  );
  const c = Math.max(2, Math.min(40, Math.round(l / 14)));
  let q = Math.round(l * 7 + x * x) % 9973 + 1;
  const r = () => (q = (q * 16807 + 11) % 2147483647) / 2147483647;
  for (let j = 0; j < n; j++) for (let i = 0; i < c; i++) {
    const a = x + (i + 0.5 - c / 2) * l / c + r() * 4, b = y - j * 3, d = r();
    if (d < 0.35) {
      for (const e of [-1, 1]) { p(a + e * 0.6, b, 0.1, 2.1, 'fold', [1, 0, 0.7, 0]); p(a, b + e, 1.3, 0.1, 'fold', [1, 0, 0.7, 0]); }
      p(a + 1.4, b + 0.8, 0.4, 0.4, 'fold', M.glow);
    } else if (d < 0.75) for (let e = 0; e < 3; e++) p(a + e * 2.2, b, 0.8, 0.5, 'window', [0.2, 0, 0.8, 0]);
  }
};
const jsnSlab = (k, l, h, w) => {
  const b = h * 0.035;
  k.box(0, 0, 0, l, h, w, 'hull', JSN_B, { bevel: b });
  for (const y of [-1, 1]) {
    for (const z of [-1, 1]) k.box(0, y * (h / 2 - b * 0.55), z * (w / 2 - b * 0.55), l - b * 2, b * 0.8, b * 0.8, '#6a7480', JSN_EDGE, { bevel: b * 0.2 });
    for (const x of [-1, 1]) k.box(x * (l / 2 - b * 0.55), y * (h / 2 - b * 0.55), 0, b * 0.8, b * 0.8, w - b * 2, '#6a7480', JSN_EDGE, { bevel: b * 0.2 });
  }
  for (const z of [-1, 1]) for (const x of [-1, 1]) k.box(x * (l / 2 - b * 0.55), 0, z * (w / 2 - b * 0.55), b * 0.8, h - b * 2, b * 0.8, '#6a7480', JSN_EDGE, { bevel: b * 0.2 });
};
const jsnStack = (k, o, arm) => {
  const A = o.at, n = A.length, y0 = A[0][2], y1 = A[n - 1][2];
  k.box(0, (y0 + y1) / 2, 0, o.core * 2, Math.abs(y0 - y1), o.core * 2, 'hull2', JSN_B);
  k.marks.folder = [0, A[o.fold ?? 0][2], 0];
  for (let i = 0; i + 1 < n; i++) {
    const [, xa, ya, ha, , la] = A[i], [, xb, yb, hb, , lb] = A[i + 1];
    const f = Math.max(xa - la / 2, xb - lb / 2), e = Math.min(xa + la / 2, xb + lb / 2);
    const top = ya - ha / 2, bot = yb + hb / 2, y = (top + bot) / 2, H = Math.max(0.5, top - bot + o.sink * 2), m = H * 0.5 + 4;
    const a = f + m, b = e - m;
    if (b > a) {
      k.box((a + b) / 2, y, 0, b - a, H, o.w * 0.42, 'dark', M.dark, { bevel: 1 });
      const c = Math.max(2, Math.round((b - a) / (o.w * 0.11)));
      for (let j = 0; j < c; j++) k.box(a + (b - a) * (j + 0.5) / c, y, 0, (b - a) / c * 0.34, H, o.w * 0.84, 'hull2', JSN_B, { bevel: 0.3 });
    }
  }
  A.forEach(([name, x, y, h, up, l], i) => k.sec(name, [0, y, 0], [0.1, Math.sign(y) || 0.2, 0.1], (q) => q.open({ slide: [0, up, 0], from: 0, to: 0.35 }, (g) => g.at(x, y, 0, (p) => {
    jsnSlab(p, l, h, o.w);
    p.mir((v) => { for (const e of [-1, 1]) jsnPins(v, e * l * 0.02, h * (e > 0 ? 0.44 : -0.4), o.w / 2, l * 0.86, Math.max(1, Math.round(h / 60))); });
    arm(p, i, h, l);
  })), { dist: o.dist }));
};

// exu-monitor31 (target 165 m, measured 165 m, dims 165x22x80 m, 11340 tris)
export function buildExuMonitor31(k) {
  const body = [[-76, 27, 6.5], [-58, 33, 9], [-18, 30, 9.5], [14, 24, 7.5]];
  const bow = [[4, 25, 7.2], [36, 20, 5.6], [64, 14, 3.6], [82.5, 8.5, 1.2]];
  chisel(k, body, { n: [9, 7, 7], band: 'mars', at: [1, 1] });
  k.mir((q) => prong(q, bow, 5, { n: 6 }));

  // Warren frames above and below the gun tie the two prongs together
  warren(k, [[10, 4.6, -5.4], [58, 3, -5.4]], [[10, 4.6, 5.4], [58, 3, 5.4]], 7, 0.32, 'hull2');
  warren(k, [[10, -4.6, -5.4], [58, -3, -5.4]], [[10, -4.6, 5.4], [58, -3, 5.4]], 7, 0.32, 'hull2');

  // Centreline railgun: two rails, cradles keyed into the prongs, muzzle frame
  for (const e of [-1, 1]) bar(k, 10, 74, e * 1.1, 0, 0.9, 2.2, 'dark', M.bare);
  for (const x of [18, 30, 42, 54, 66]) {
    bar(k, x - 0.8, x + 0.8, 0, 0, 3.4, 3.2, 'hull2', M.bare);
    for (const s of [-1, 1]) k.strut([x, 0, s * 1.4], [x, 0, s * 5.5], 0.45, 'hull2', M.bare);
  }
  for (const e of [-1, 1]) bar(k, 72, 74.4, 0, e * 1.4, 3.2, 0.7, 'hull2', M.bare);
  k.mod('gun', 'Monitor railgun', 42, 0, 0, 7);

  // Citadel sunk into the top land between low armour coamings
  citadel(k, -30, 8.7, 0, 4, {});
  for (const s of [-1, 1]) bar(k, -40, -20, 9.3, s * 7.4, 1.2, 1.4, 'hull2', M.hull);
  k.cells(-54, 9, 0, 4, 3, 1.6);
  eye(k, 10, 7.7, 1.5);

  // Secondary guns stay on the flat land, clear of the horizon edge
  k.mir((q) => {
    q.rail(0, 8.3, 5.6, 1.8);
    q.guard(-64, 8.1, 7, 1.3);
    jets(q, -70, 7.3, 6, 1.1);
    jets(q, 44, 5, 7.2, 0.9);
  });
  k.at(0, 0, 0, (q) => {
    q.guard(-46, 9.1, 8, 1.3);
    q.guard(-10, 8.9, -8, 1.3);
  }, U / 2);

  // Swept radiator slats, rooted inside the side edge
  k.mir((q) => {
    for (let i = 0; i < 6; i++) {
      const x = -20 - i * 6;
      q.plate([[x, 28], [x - 4, 28], [x - 11, 40], [x - 7, 40]], i ? 0.5 : 1.1, i ? 'dark' : 'hull', i ? M.dark : M.hull, 0);
    }
    q.strut([-26, 0, 39.6], [-61, 0, 39.6], 0.55, 'hull2', M.bare);
    q.strut([-23, 0, 34.5], [-58, 0, 34.5], 0.4, 'hull2', M.bare);
  });

  // Stern thrust frame and one flat drive row
  k.box(-76.4, 0, 0, 2.2, 6.2, 37, 'hull2', M.bare, { bevel: 0.3 });
  drives(k, -76, 17, 3, 4, 6.5);

  k.marks.reactor = [-54, 0, 0];
  k.marks.bridge = [-30, 7, 0];
}

// exu-signalmast (target 540 m, measured 540 m, dims 540x78x249 m, 26124 tris)
export function buildExuSignalMast(k) {
  const aft = [[-252, 66, 22], [-214, 82, 30], [-150, 84, 36], [-112, 74, 35]];
  const shoulder = [[-20, 74, 35], [6, 71, 31], [32, 62, 24.5]];
  const bow = [[12, 66, 27], [90, 60, 22], [170, 44, 15], [232, 30, 8], [270, 22, 3]];
  const gap = 14;
  const topAt = (x) => {
    const i = bow.findIndex((p) => p[0] >= x), a = bow[i - 1], b = bow[i];
    return a[2] + (b[2] - a[2]) * (x - a[0]) / (b[0] - a[0]);
  };
  chisel(k, aft, { n: [11, 9, 9] });
  chisel(k, shoulder, { n: [9, 7, 7], band: 'earth', at: [0, 1] });
  k.mir((q) => {
    prong(q, bow, gap, { n: 8 });
    cheek(q, [[-128, 78, 0], [-66, 84, 0], [-6, 76, 0]], 34, 20, { n: 7 });
  });

  // Crew drum on a fixed axle, with load frames passing over and under it
  k.cyl(-116, -16, 9, 9, 0, 0, 'hull2', M.bare);
  gyro(k, -66, 84, 30, 0.35, 1, 'earth');
  for (const e of [-1, 1]) warren(k, [[-118, e * 33, -20], [-14, e * 33, -20]], [[-118, e * 33, 20], [-14, e * 33, 20]], 6, 1, 'hull2');

  // Emitter deck and the open warren keel below it
  k.loft([[28, 14.6, 3, -2.5], [90, 14.6, 2.6, -2.2], [170, 14.6, 1.8, -1.5], [236, 14.6, 0.9, -0.8]], 'box', 'dark', M.dark, { smooth: false });
  warren(k, [[30, -17, -14.6], [236, -5, -14.6]], [[30, -17, 14.6], [236, -5, 14.6]], 12, 0.9, 'hull2');

  // Bulkheads isolate the six bays
  for (let i = 0; i < 7; i++) {
    const x = 34 + i * 32, h = topAt(x);
    k.box(x, (h - 1) / 2, 0, 2.2, h - 1, 29, 'hull2', M.bare, { bevel: 0.2 });
  }

  // Emitters under six pairs of hinged armour shutters
  for (let i = 0; i < 6; i++) {
    const x = 50 + i * 32, h = topAt(x), tilt = Math.atan((topAt(x + 14) - topAt(x - 14)) / 28);
    k.box(x, h * 0.18, 0, 23, h * 0.4, 21, 'dark', M.dark, { bevel: 0.3, taper: [0.75, 0.85] });
    for (const e of [-1, 1]) k.sensor(x + e * 6, h * 0.37, 0, h * 0.1);
    for (const s of [-1, 1]) {
      k.at(x, h - 1, s * gap, (q) => {
        q.open({ at: [0, 0, 0], axis: [1, 0, 0], ang: s * 1.85, from: i * 0.08, to: 0.6 + i * 0.08 }, (g) => {
          g.box(0, 0, -s * 6.9, 28.6, 1.4, 13.6, i === 2 ? 'earth' : 'hull', M.hull, { bevel: 0.25 });
          for (const e of [-1, 0, 1]) g.box(e * 10, -0.9, -s * 6.7, 1, 0.7, 11.5, 'hull2', M.bare, { bevel: 0.1 });
        });
        q.strut([-14, -0.5, 0], [14, -0.5, 0], 0.8, 'hull2', M.bare, 6);
      }, 0, 0, tilt);
    }
  }

  // Bridge citadel sunk between coamings on the aft land
  citadel(k, -136, 34.6, 0, 8, {});
  for (const s of [-1, 1]) bar(k, -150, -121, 35.7, s * 17, 2.6, 3, 'hull2', M.hull);
  eye(k, 20, 27.4, 4.5);

  // Close defence and attitude jets on the flat lands
  k.mir((q) => {
    q.guard(-184, 32.8, 19, 3.4);
    q.laser(-4, 32.4, 16, 3.6);
    jets(q, -230, 26.2, 16, 3.2);
    jets(q, 200, 11.6, 19, 2.4);
  });
  k.at(0, 0, 0, (q) => {
    for (const s of [-1, 1]) q.guard(-170, 34.1, s * 19, 3.4);
  }, U / 2);

  // Slatted radiators for emitter and reactor heat
  k.mir((q) => {
    for (let i = 0; i < 9; i++) {
      const x = -132 - i * 11;
      q.plate([[x, 72], [x - 7, 72], [x - 33, 124], [x - 26, 124]], i ? 0.9 : 3, i ? 'dark' : 'hull', i ? M.dark : M.hull, 0);
    }
    q.strut([-145, 0, 98], [-240, 0, 98], 1.3, 'hull2', M.bare);
    q.strut([-158, 0, 123], [-253, 0, 123], 1.6, 'hull2', M.bare);
  });

  // Stern thrust frame and flat six-slot row
  k.box(-253, 0, 0, 5, 21, 90, 'hull2', M.bare, { bevel: 0.8 });
  drives(k, -252, 42, 9.5, 6, 18);

  k.marks.reactor = [-196, 0, 0];
  k.marks.bridge = [-136, 30, 0];
}

// spc-paydirt (target 148 m, measured 150 m, dims 150x23x50 m, 35464 tris)
export function buildSpcPaydirt(k) {
  // Three-chord spine with warren diagonals on all three faces
  const T = [[-51, 6, 0], [-3, 6, 0]];
  const R = [[-51, -4, 6], [-3, -4, 6]];
  const L = [[-51, -4, -6], [-3, -4, -6]];
  for (const c of [T, R, L]) k.strut(c[0], c[1], 0.75, 'hull2', M.bare, 6);
  warren(k, T, R, 8, 0.34, 'hull2');
  warren(k, T, L, 8, 0.34, 'hull2');
  warren(k, R, L, 8, 0.34, 'hull2');
  k.cyl(-4, -2, 7.6, 7.6, 0, 0, 'hull2', M.bare, 'hex');
  k.cyl(-53, -50, 9.6, 9.6, 0, 0, 'hull2', M.bare, 'hex');

  // Family cabin: salvaged cans behind a patched wedge
  can(k, 5, 0, 0, 16, 5.6, 'teal');
  can(k, 5, -1, 8.6, 13, 3.4, 'ochre');
  cell(k, 4.5, -1, -8.6, 12, 3.4, 'bone');
  wedge(k, [[10, 8, 6], [18, 12, 8], [30, 11, 7], [38, 6, 3.5]], { own: 'rust', two: 'teal', n: [5, 4, 4] });
  wheelhouse(k, 23, 7.2, 2.6, 'bone');
  lookout(k, 37.5, 2.8, 4, {});
  k.sensor(14, 6.8, 0, 0.9);

  // Open machinery bay inside the spine, reachable from every side
  cgSlab(k, -27, -4.2, 0, 44, 0.5, 9, 'hull2', M.bare);
  can(k, -12, -0.6, 0, 9, 2.5, 'navy');
  can(k, -25, -0.6, 0, 11, 2.6, 'olive');
  cgTank(k, -41, -0.6, 0, 2.6, 11, 'hull2', M.bare);
  cgPipe(k, [[-36, 1, 1.2], [-31, 2, 1], [-20, 1.6, 1]], 0.35, 'ochre', M.bare);
  cgPipe(k, [[-36, -2.6, -1.6], [-24, -3, -2], [-8, -2.4, -1.4]], 0.4, 'rust', M.bare);

  // Ore tanks strapped to strut cradles
  const paint = { '1': ['rust', 'bone'], '-1': ['ochre', 'teal'] };
  for (const s of [-1, 1]) [-14, -35].forEach((x, i) => {
    cgTank(k, x, -1, s * 14, 5.5, 18, paint[s][i], M.hull);
    for (const e of [-5.5, 5.5]) {
      k.cyl(x + e - 0.4, x + e + 0.4, 5.75, 5.75, -1, s * 14, 'hull2', M.bare);
      k.strut([x + e, 6, 0], [x + e, 2, s * 10], 0.45, 'hull2', M.bare);
      k.strut([x + e, -4, s * 6], [x + e, -3, s * 10], 0.55, 'hull2', M.bare);
    }
  });

  // Cutter booms: yoke, trussed upper arm, forearm, ram and cutter head
  for (const s of [-1, 1]) {
    const own = s > 0 ? 'ochre' : 'rust', lo = [[-3, -0.5, s * 19], [32, 7.8, s * 23]], hi = [[-3, 3.5, s * 19], [32, 10.4, s * 23]];
    k.strut([-3, -4, s * 5], [-3, -0.5, s * 19], 0.95, 'hull2', M.bare, 6);
    k.strut([-3, 6, 0], [-3, 3.5, s * 19], 0.8, 'hull2', M.bare, 6);
    k.strut([-3, 1.5, s * 17], [-3, 1.5, s * 21], 2.5, 'hull2', M.bare, 8);
    for (const c of [lo, hi]) k.strut(c[0], c[1], 0.6, own, M.hull, 6);
    warren(k, lo, hi, 7, 0.28, 'hull2');
    k.strut([32, 9, s * 20.8], [32, 9, s * 25.2], 2.1, 'hull2', M.bare, 8);
    k.strut([32, 9, s * 23], [61, -2, s * 17], 1.1, own, M.hull, 6);
    k.strut([22, 5.4, s * 21.9], [36, 2.8, s * 22.1], 0.65, 'dark', M.bare, 6);
    k.strut([36, 2.8, s * 22.1], [47, 3.2, s * 19.9], 0.38, 'bone', M.bare, 6);
    k.strut([61, -2, s * 15], [61, -2, s * 19], 1.7, 'hull2', M.bare, 8);
    k.cyl(61, 66, 1.4, 3, -2, s * 17, 'hull2', M.bare, 'oct');
    k.cyl(66, 72, 3.1, 2, -2, s * 17, 'dark', M.bare, 'oct');
    for (let i = 0; i < 8; i++) {
      const a = U * i / 8, c = Math.cos(a), d = Math.sin(a);
      k.strut([68, -2 + c * 2.4, s * 17 + d * 2.4], [73.8, -2 + c * 2.9, s * 17 + d * 2.9], 0.42, 'hull2', M.bare);
    }
    // Slurry line follows the arm from the elbow back to the forward ore tank
    cgPipe(k, [[60, -3.2, s * 17], [32, 6.2, s * 23], [2, -1.8, s * 19], [-6, -1, s * 14]], 0.45, 'dark', M.bare);
  }

  // Dorsal heat slats and one bolted-on defence gun
  for (const x of [-48, -43, -38]) k.fin([[x, 5.6], [x + 3.4, 5.6], [x + 1.4, 14], [x - 2, 14]], 0.4, 'dark', M.dark, 0);
  cgSlab(k, -24, 6.6, 0, 6, 0.8, 4, 'bone', M.hull);
  k.guard(-24, 7, 0, 1);

  // Three family drives, each on its own thrust stub
  k.cyl(-61, -52, 2.8, 3.4, -2, 7, 'hull2', M.bare, 'oct');
  k.cyl(-61, -52, 2.4, 3, -2, -7, 'hull2', M.bare, 'oct');
  k.box(-56.5, 5, 0, 9, 3, 6.4, 'hull2', M.bare, { bevel: 0.25 });
  motor(k, -60, -2, 7, 13, 4, 'rust');
  motor(k, -60, -2, -7, 11, 3.4, 'teal');
  slot(k, -60, 5, 0, 3.6, 1.8, 9);

  k.marks.reactor = [-41, -0.6, 0];
  k.marks.bridge = [23, 7.5, 0];
}

// jsn-silentwatch (target 42 m, measured 42 m, dims 42x9x14 m, 12976 tris)
export function buildJsnSilentWatch(k) {
  const B = [.4, .45, 0, 1], EDGE = [.3, .6, 0, 0];
  // Trenched strongback: x -19..21, y -3.4..0.5
  jsnCut(k, 1, -1.45, 0, 40, 3.9, 14, {});
  // Recessed core that ties both slabs together inside the shadow trench
  jsnBlock(k, -18.9, 20.2, .3, 1, -6.3, 6.3, 'dark', M.dark);
  // Cargo slab with polished edges: y 0.8..3.4
  k.at(1, 2.1, 0, (q) => jsnSlab(q, 40, 2.6, 14));
  // Stern frame around a real drive notch
  jsnBlock(k, -21, -19, .8, 3.4, -7, 7, 'hull', B);
  jsnBlock(k, -21, -19, -3.4, -.8, -7, 7, 'hull', B);
  jsnBlock(k, -21, -19, -.8, .8, 5.6, 7, 'hull', B);
  jsnBlock(k, -21, -19, -.8, .8, -7, -5.6, 'hull', B);
  jsnSlit(k, -19.4, 10.4, .9);
  // Flush dorsal bays; all cargo is inside the slab when closed
  jsnMerged(k, () => {
    jsnHatch(k, 8, 3.4, 0, 12, 6.6, 2.2, (g) => {
      for (const z of [-1.6, 1.6]) g.box(0, .12, z, 11, .24, .3, 'gun', B, { bevel: .04 });
      for (const x of [-3.8, 0, 3.8]) {
        g.box(x, 1.02, 0, 3.3, 1.5, 4.2, 'hull2', B, { bevel: .12 });
        for (const e of [-1.3, 1.3]) {
          g.strut([x + e, .2, -2.2], [x + e, 1.88, -2.2], .09, 'gun', M.bare);
          g.strut([x + e, 1.88, -2.2], [x + e, 1.88, 2.2], .09, 'gun', M.bare);
          g.strut([x + e, 1.88, 2.2], [x + e, .2, 2.2], .09, 'gun', M.bare);
        }
      }
    }, { from: 0, reach: 2.5 });
    jsnHatch(k, -7, 3.4, 0, 9, 6.6, 2.2, (g) => {
      for (const z of [-1.3, 1.3]) {
        g.cyl(-3.3, 3.3, .82, .82, 1.02, z, 'hull2', B, 'round');
        g.cyl(-3.8, -3.3, .4, .82, 1.02, z, 'gun', M.bare, 'round');
        g.cyl(3.3, 3.8, .82, .4, 1.02, z, 'gun', M.bare, 'round');
      }
      for (const x of [-2.4, 0, 2.4]) g.box(x, .4, 0, .4, .8, 4.6, 'gun', B, { bevel: .06 });
      g.strut([-3.6, 1.02, 0], [3.6, 1.02, 0], .12, 'gun', M.bare);
    }, { from: 0, reach: 2.5 });
  });
  // True-size lamps on the plain upper flank only
  k.mir((q, s) => jsnPins(q, 8, 2.1, 7, 14, 1));
  k.mod('reactor', 'Reactor', -13, -1.4, 0, 1.5);
  k.mod('tank', 'Tank', 0, -1.4, 0, 1.3);
  k.marks.reactor = [-13, -1.4, 0];
  k.marks.bridge = [17, 2.1, 0];
}

// jsn-blindeye (target 480 m, measured 479 m, dims 491x149x133 m, 56784 tris)
export function buildJsnBlindEye(k) {
  const B = [.4, .45, 0, 1], COLD = [1, 0, .8, 0];
  // Fixed middle slabs: the pressure hull and weapon hosts
  k.at(29.5, 17.5, 0, (q) => jsnSlab(q, 419, 30, 110));
  k.at(-10, -17.5, 0, (q) => jsnSlab(q, 420, 30, 110));
  k.at(0, 17.5, 0, (q) => jsnSlit(q, -180, 84, 5));
  k.at(0, -17.5, 0, (q) => jsnSlit(q, -220, 84, 5));
  // Keel core and recessed cold plates in the three trenches
  jsnBlock(k, -174, 194, -4, 4, -45, 45, 'dark', M.dark);
  jsnBlock(k, -172, 96, 31, 35.4, -45, 45, 'dark', M.dark);
  jsnBlock(k, -212, 92, -35.4, -31, -45, 45, 'dark', M.dark);
  for (let i = 0; i < 12; i++) {
    k.box(-160 + i * 22, 35.9, 0, 3, 1.4, 88, 'fold', COLD, { bevel: .2 });
    k.box(-200 + i * 25, -35.9, 0, 3, 1.4, 88, 'fold', COLD, { bevel: .2 });
  }
  // Guide posts, parallel to the slab travel and still seated when open
  k.mir((q, s) => {
    for (const x of [-160, -60, 50]) q.strut([x, 28, 30], [x - 26.25, 58, 30], 3, 'hull2', M.bare, 8);
    for (const x of [-190, -90, 10]) q.strut([x, -28, 30], [x + 27, -55, 30], 3, 'hull2', M.bare, 8);
  });
  // Moving armour: dorsal goes aft and up, ventral goes forward and down
  k.open({ slide: [-14, 16, 0], from: 0, to: .35 }, (g) => {
    jsnCut(g, -60, 49.5, 0, 330, 24, 110, {});
    g.at(0, 49.5, 0, (q) => jsnSlit(q, -225, 84, 5));
  });
  k.open({ slide: [14, -14, 0], from: 0, to: .35 }, (g) => {
    jsnCut(g, -69, -47.5, 0, 338, 20, 110, {});
    g.at(0, -47.5, 0, (q) => jsnSlit(q, -238, 84, 5));
  });
  // One machined emitter: base, waveguide neck, coil collars, dark horn throat
  const emitter = (g, x, z) => g.at(x, 0, z, (e) => {
    e.loft([[0, 3.6, 3.6], [2, 3.6, 3.6], [3.2, 2, 2], [7, 2, 2], [10.8, 4.4, 4.4]], 'oct', 'hull2', B);
    for (const c of [3.8, 5, 6.2]) e.cyl(c, c + .6, 2.9, 2.9, 0, 0, 'fold', COLD, 'oct');
    e.cyl(10.7, 10.95, 3.7, 3.7, 0, 0, 'dark', M.dark, 'oct');
  }, 0, 0, U / 4);
  // Doors start as the slabs finish parting
  jsnMerged(k, () => {
    k.at(0, 17.5, 0, (q) => {
      for (const x of [150, 60, -30]) jsnSide(q, 110, x, 62, 14, 12, (g) => {
        g.box(0, .6, 0, 58, 1.2, 9, 'hull2', B, { bevel: .25 });
        for (let i = -2; i <= 2; i++) emitter(g, i * 11, 0);
        for (const z of [-3.2, 3.2]) g.strut([-27, 2.2, z], [27, 2.2, z], .5, 'hull2', M.bare);
      }, .3, 12.6);
    });
    k.at(0, -17.5, 0, (q) => {
      for (const x of [70, -20, -110]) jsnSide(q, 110, x, 40, 14, 12, (g) => {
        g.box(0, .6, 0, 37, 1.2, 9, 'hull2', B, { bevel: .25 });
        for (const u of [-12, 0, 12]) g.guard(u, 1.2, 0, 3.2);
      }, .3, 12.6);
      jsnSide(q, 110, 150, 40, 14, 12, (g) => {
        g.box(0, .6, 0, 37, 1.2, 9, 'hull2', B, { bevel: .25 });
        g.shield(-9, 1.2, 0, 3.2);
        g.sensor(9, 1.2, 0, 3.2);
      }, .3, 12.6);
    });
    // Forward interdiction array behind flush bow doors
    jsnHatch(k, 239, 17.5, 0, 18, 42, 12, (g) => {
      g.box(0, .6, 0, 12, 1.2, 37, 'hull2', B, { bevel: .25 });
      for (const z of [-13, 0, 13]) emitter(g, 0, z);
    }, { rz: -U / 4, from: .3 });
  });
  // True-size deck lamps, clear of every door
  k.mir((q, s) => {
    jsnPins(q, -125, 17.5, 55, 60, 4);
    jsnPins(q, -175, -17.5, 55, 50, 3);
  });
  k.mod('reactor', 'Reactor', -120, -17.5, 0, 11);
  k.mod('reactor', 'Jammer reactor', -70, 17.5, 0, 10);
  k.marks.reactor = [-120, -17.5, 0];
  k.marks.bridge = [60, 17.5, 0];
}

// nmb-bondedcourier (target 38 m, measured 40 m, dims 40x13x13 m, 12312 tris)
export function buildNmbBondedCourier(k) {
  const B = [.4, .45, 0, 1], T = F_NMB.TRI;
  const H = [[2.2, 3.4, 0], [9, 2.7, .06], [14.5, 1.35, .25], [19, .25, .35]];
  const D = [[-17.5, 3, 0], [-9, 4, 0], [-2.2, 3.3, 0]];
  const sc = { d: 1.5, w: 1.35, t: .13, glow: .1, mat: NMB_SM };
  const rg = { d: 2.2, t: .1, w: 1 };
  // Waist: continuous keel tube, jaws and corner beams take the thrust load
  k.cyl(-4.5, 4.5, .65, .65, 0, 0, 'dark', M.bare, 'oct');
  nmbWaist(k, 0, 4.4, 2.5);
  for (const x of [-1.7, 1.7]) F_NMB.jaw(k, x, 1, 3, .45);
  nmbBeams(k, -2.8, 2.8, 3.1, 3.1, .5);
  // Violet joints lie inside the waist, between the jaws
  for (let i = 0; i < 3; i++) k.at(0, 0, 0, (q) => nmbBar(q, 0, .8, 0, 2.6, .1, .2, 'nev', NMB_NEV), i * U / 3);
  // Ceramic hulls
  F_NMB.hull(k, H, T);
  F_NMB.hull(k, D, T);
  // Scales leave clean openings for the sensor slits and the vault
  for (const j of [1, 3, 5]) {
    const bowMask = j === 3 ? [] : [nmbFree(H, T, j, 8.5, .5, 2.6, .5)];
    const aftMask = j === 3 ? [nmbFree(D, T, 3, -9, .5, 7.4, 3)] : [];
    F_NMB.scales(k, H, T, j, 2.5, 18.5, { ...sc, mask: bowMask });
    F_NMB.scales(k, D, T, j, -17, -2.5, { ...sc, mask: aftMask });
  }
  for (const e of [0, 2, 4]) {
    F_NMB.ridge(k, H, T, e, 2.5, 18.3, rg);
    F_NMB.ridge(k, D, T, e, -17, -2.5, rg);
  }
  F_NMB.beak(k, H, T, 16.5, .13);
  // Recessed navigation slits on both upper faces
  for (const j of [1, 5]) nmbSlit(k, H, T, j, 8.5, .5, 2.4, .36, .12);
  // Thin saffron corporate line, seated on the scale surface
  const pal0 = k.pal;
  k.pal = { ...pal0, saffron: '#d9921e' };
  for (const j of [1, 5]) F_NMB.seat(k, D, T, j, -8, .5, (w) => nmbBar(w, 0, 0, 0, 4.2, .05, .09, 'saffron', [.3, .6, 0, 0]), .2);
  k.pal = pal0;
  // Bonded vault: +y is outward from the ventral face here
  nmbPan(k, D, T, 3, -9, .5, 7, 2.8, .16, (w) => {
    w.open({ slide: [0, 1.5, 0], from: .4, to: 1 }, (g) => {
      g.box(0, -.85, 0, 5.8, 1.1, 1.9, 'hull2', B, { bevel: .14 });
      for (const x of [-2.2, 0, 2.2]) {
        g.box(x, -.85, 0, .28, 1.24, 2.06, 'hull2', B, { bevel: .05 });
        g.strut([x, -1.4, 0], [x, -2.1, 0], .12, 'hull2', M.bare);
      }
    });
    w.mir((p, s) => p.open({ slide: [0, 0, 1.28], from: 0, to: .4 }, (g) => {
      g.box(0, .08, .65, 6.6, .14, 1.29, 'hull', NMB_CER, { bevel: .04 });
      g.box(0, .17, .12, 6.2, .05, .1, 'hull2', B, { bevel: .01 });
    }));
  });
  // Drive nested in the aft shroud
  nmbCowl(k, -17.5, 0, 1.9);
  k.bell(-17.4, 0, 0, .9, { len: 1.5, prof: 'hex' });
  k.mod('reactor', 'Reactor', -13.5, .4, 0, 1.1);
  k.mod('core', 'Autonomy core', 7, .2, 0, .8);
  k.marks.reactor = [-13.5, .4, 0];
  k.marks.bridge = [7, .2, 0];
}

// uic-peerguard (target 19 m, measured 19 m, dims 19x4x15 m, 10480 tris)
export function buildUicPeerGuard(k) {
  const GLASS = [.14, .1, 0, 1];
  const F = [[.5, -1], [1, -.3], [.92, .25], [.5, 1], [-.5, 1], [-.92, .25], [-1, -.3], [-.5, -1]];
  const C = [[1, -1], [.55, 1], [-.55, 1], [-1, -1]];
  const flat = { smooth: false };
  // pressure fuselage, wing-carry frames, dorsal spine
  k.loft([[-7.2, 1.35, .95, 0], [-4.5, 1.6, 1.1, 0], [-.5, 1.5, 1.15, 0], [2.6, 1.2, 1.05, 0], [5.6, .78, .74, -.1], [8.2, .34, .34, -.22], [9.5, .08, .1, -.28]], F, 'hull', M.hull, flat);
  for (const [x, w, h] of [[-4.5, 1.63, 1.12], [-.5, 1.53, 1.17]]) k.loft([[x - .08, w, h], [x + .08, w, h]], F, 'trim', M.hull, flat);
  k.loft([[-7, .22, .14, .94], [-3, .42, .28, 1.14], [.92, .62, .34, 1.12]], C, 'hull', M.hull, flat);
  // crewed cockpit: glazing, canopy bows, sill longerons
  k.loft([[.9, .62, .33, 1.11], [2, .64, .4, 1.07], [3.4, .54, .32, .94], [5.2, .24, .08, .68]], C, 'window', GLASS, flat);
  for (const [x, w, h, y] of [[2, .66, .415, 1.07], [3.4, .56, .335, .94]]) k.loft([[x - .04, w, h, y], [x + .04, w, h, y]], C, 'trim', M.hull, flat);
  const sill = [[.9, 1.11, .49], [2, 1.07, .5], [3.4, .94, .42], [5.2, .7, .19]];
  // wing stations: [span z, half chord, half thickness, y, mid-chord x]
  const W = [[.9, 4.3, .6, -.15, -1.9], [2.1, 3.6, .42, -.18, -2.5], [4.8, 2.5, .28, -.32, -4.1], [7.2, 1.45, .15, -.46, -5.6]];
  const foil = [[-.9, -.45], [-.3, -1], [.4, -.6], [1, -.08], [1, .08], [.4, .7], [-.3, 1], [-.9, .5], [-1, 0]];
  const tail = [[.3, -.9], [1, -.3], [.7, .4], [.15, 1], [-.15, 1], [-.7, .4], [-1, -.3], [-.3, -.9]];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.strut([sill[i][0], sill[i][1], s * sill[i][2]], [sill[i + 1][0], sill[i + 1][1], s * sill[i + 1][2]], .035, 'trim', M.hull);
    const prof = s > 0 ? foil : foil.map(([z, y]) => [-z, y]).reverse();
    k.at(0, 0, 0, (q) => q.loft(W.map(([z, c, t, y, x]) => [z, c, t, y, -s * x]), prof, 'hull', M.hull, flat), 0, -s * U / 4, 0);
    // spar caps on both skins, then the leading-edge projector conductor
    const P = (w, c, e) => [w[4] - c * w[1], w[3] + e * w[2], s * w[0]];
    for (const [c, e, r] of [[-.3, 1, .06], [.4, .7, .05], [-.3, -1, .06], [.4, -.6, .05], [-1, 0, .05]])
      for (let i = 0; i < 3; i++) k.strut(P(W[i], c, e), P(W[i + 1], c, e), r, 'trim', M.hull);
    k.loft([[-7.4, .1, .12, -.46, s * 7.2], [-6.6, .26, .24, -.46, s * 7.2], [-4.6, .24, .22, -.46, s * 7.2], [-3.6, .05, .06, -.46, s * 7.2]], F, 'hull', M.hull, flat);
    k.shield(-4.1, -.06, s * 4.8, .5);
    // root intake: trunk, dark throat, overhanging lip and outer cheek
    k.loft([[-5.6, .4, .36, -.62, s * 1.1], [-1, .46, .44, -.66, s * 1.15], [2, .4, .4, -.62, s * 1.12]], F, 'hull', M.hull, flat);
    k.loft([[1.9, .33, .33, -.62, s * 1.12], [2.04, .33, .33, -.62, s * 1.12]], F, 'hull2', M.hull, flat);
    k.loft([[1.95, .4, .05, -.25, s * 1.12], [2.6, .36, .03, -.24, s * 1.1]], 'box', 'hull', M.hull, flat);
    k.loft([[1.95, .04, .38, -.62, s * 1.48], [2.4, .03, .3, -.55, s * 1.44]], 'box', 'hull', M.hull, flat);
    // EMP arc disabler: chin fairing, collar, short emitter
    k.loft([[3.6, .1, .1, -.7, s * .5], [5.2, .2, .18, -.7, s * .5], [6.1, .17, .15, -.68, s * .5]], F, 'hull', M.hull, flat);
    k.cyl(6.02, 6.16, .13, .13, -.68, s * .5, 'trim', M.hull);
    k.cyl(6, 6.3, .08, .08, -.68, s * .5, 'hull2', M.hull);
    // canted airfoil tail
    k.at(-6.6, .7, s, (q) => q.loft([[0, .13, 1.8, .4], [2.2, .05, .65, 2.25]], tail, 'hull', M.hull, flat), s * .45, 0, U / 4);
    // side armour of the drive bay and vectoring bell
    k.loft([[-9, .07, .5, 0, s * 1.18], [-7, .12, .7, 0, s * 1.28]], 'box', 'hull', M.hull, flat);
    k.bell(-7.2, 0, s * .62, .46, { len: 1.4, prof: 'round' });
    k.loft([[-9.1, 1.15, .07, s * .72], [-7, 1.3, .1, s * .82]], 'box', 'hull', M.hull, flat);
  }
  k.loft([[-7.28, 1.2, .8], [-7.12, 1.25, .84]], F, 'hull2', M.hull, flat);
  k.loft([[-8.8, .05, .6], [-7, .08, .72]], 'box', 'trim', M.hull, flat);
  k.sensor(6.6, .42, 0, .25);
  k.marks.reactor = [-5, 0, 0];
  k.marks.bridge = [2.6, 1.05, 0];
}

// uic-samplereturn (target 36 m, measured 36 m, dims 36x8x9 m, 11272 tris)
export function buildUicSampleReturn(k) {
  const GLASS = [.14, .1, 0, 1], flat = { smooth: false };
  const F = [[.5, -1], [1, -.3], [.92, .25], [.5, 1], [-.5, 1], [-.92, .25], [-1, -.3], [-.5, -1]];
  const V = [[.55, -1], [1, -.55], [1, .55], [.55, 1], [-.55, 1], [-1, .55], [-1, -.55], [-.55, -1]];
  // laboratory cabin: pressure drum, lower prow, upper brow, frame
  k.loft([[6.5, 2.4, 2.3], [7.6, 3, 2.8], [12.6, 3, 2.8]], F, 'hull', M.hull, flat);
  k.loft([[12.5, 3, 1.45, -1.35], [15.8, 2.2, 1.15, -1.2], [18, 1, .6, -.9]], [[.5, -1], [1, .35], [.95, 1], [-.95, 1], [-1, .35], [-.5, -1]], 'hull', M.hull, flat);
  k.loft([[12.5, 3, .7, 2.1], [15.2, 2.3, .4, 1.85], [16.6, 1.7, .15, 1.6]], [[.78, -1], [.5, 1], [-.5, 1], [-.78, -1]], 'hull', M.hull, flat);
  for (const x of [7.7, 12.45]) k.loft([[x, 3.05, 2.85], [x + .28, 3.05, 2.85]], F, 'trim', M.hull, flat);
  // observation gallery, inset behind the ledge and brow
  k.loft([[12.5, 2.5, .95, .7], [14.9, 1.95, .95, .65], [16, 1.3, .9, .6]], [[1, -1], [.9, 1], [-.9, 1], [-1, -1]], 'window', GLASS, flat);
  for (const z of [-1.27, -.64, 0, .64, 1.27]) k.strut([16.02, -.25, z], [16.02, 1.5, z * .9], .06, 'hull2', M.hull, 4);
  // keel core and box truss, landed in the cabin adapter and the drive block
  k.loft([[5.8, 1.3, 1.3], [6.8, 2.2, 2.1]], F, 'hull2', M.hull, flat);
  k.loft([[-9.6, .45, .6], [6.4, .45, .6]], V, 'hull2', M.hull, flat);
  const x0 = -9.5, n = 7, dx = 15.8 / n;
  for (const s of [-1, 1]) {
    for (const y of [-1, 1]) k.strut([x0, y, s * .9], [x0 + n * dx, y, s * .9], .16, 'hull2', M.hull, 6);
    for (let i = 0; i < n; i++) {
      const a = x0 + i * dx, e = i % 2 ? 1 : -1;
      k.strut([a, -e, s * .9], [a + dx, e, s * .9], .1, 'hull2', M.hull);
      k.strut([a, -1, s * .9], [a, 1, s * .9], .1, 'hull2', M.hull);
      k.strut([a, s, -.9], [a, s, .9], .1, 'hull2', M.hull);
    }
    for (const [x, w] of [[13.3, 2.33], [14.1, 2.14], [14.9, 1.96]]) k.strut([x, -.25, s * w], [x, 1.55, s * w * .9], .06, 'hull2', M.hull, 4);
  }
  // four containment vaults: two stations, port and starboard, canted up
  for (const x of [2.6, -4.6]) for (const s of [-1, 1]) k.at(x, 0, 0, (q) => {
    q.loft([[-3, 1.05, 1.05, 0, 2.9], [-2.6, 1.35, 1.35, 0, 2.9], [2.6, 1.35, 1.35, 0, 2.9], [3, 1.05, 1.05, 0, 2.9]], V, 'hull', M.hull, flat);
    for (const e of [-1, 1]) {
      q.box(e * 2.2, 0, 1.1, .5, .9, 1.5, 'hull2', M.hull, { bevel: .06 });
      q.loft([[e * 2.2 - .15, 1.46, 1.46, 0, 2.9], [e * 2.2 + .15, 1.46, 1.46, 0, 2.9]], V, 'trim', M.hull, flat);
      for (const [z, y] of [[1.4, .77], [.77, 1.4], [-.77, 1.4]]) q.strut([-2.2, e * y, 2.9 + z], [2.2, e * y, 2.9 + z], .09, 'trim', M.hull);
      q.box(0, e * .6, 4.31, 4.2, .1, .16, 'trim', M.hull);
      q.open({ slide: [e * .95, 0, 0], from: .1, to: .6 }, (g) => {
        g.box(e * .475, 0, 4.32, .94, 1.08, .09, 'hull', M.hull, { bevel: .02 });
        g.box(e * .12, 0, 4.375, .07, .5, .04, 'hull2', M.hull);
      });
    }
    q.box(0, 0, 4.24, 1.8, 1, .06, 'window', GLASS);
  }, s > 0 ? -.5 : U / 2 + .5, 0, 0);
  // drive block
  k.loft([[-13.5, 3.4, 1.7], [-10.5, 3.4, 1.7], [-9, 1.6, 1.5]], F, 'hull', M.hull, flat);
  k.loft([[-10.7, 3.45, 1.74], [-10.45, 3.45, 1.74]], F, 'trim', M.hull, flat);
  k.loft([[-13.62, 3.1, 1.45], [-13.45, 3.2, 1.55]], F, 'hull2', M.hull, flat);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) k.loft([[-16.2, 1.05, .07, e * 1.15, s * 2.2], [-13.4, 1.2, .12, e * 1.4, s * 2.2]], 'box', 'hull', M.hull, flat);
    for (const z of [1.15, 3.25]) k.loft([[-16.2, .07, 1.15, 0, s * z], [-13.4, .1, 1.4, 0, s * z]], 'box', 'hull', M.hull, flat);
    k.bell(-13.5, 0, s * 2.2, .82, { len: 2.4, prof: 'round' });
    // ventral radiator: root spar, panel, coolant headers
    k.at(-11.5, -1.5, s * 1.6, (q) => {
      q.box(-.1, -.1, 0, 4.2, .4, .4, 'trim', M.hull, { bevel: .05 });
      q.fin([[2, 0], [1, -4.2], [-2.2, -4.2], [-2.2, 0]], .14, 'hull', M.hull);
      for (const a of [-1.6, -.5, .6]) q.strut([a, 0, 0], [a, -4.2, 0], .11, 'hull2', M.hull);
      q.strut([1, -4.2, 0], [-2.2, -4.2, 0], .11, 'trim', M.hull);
    }, -s * .7, 0, 0);
  }
  // centreline docking collar
  k.cyl(-17.2, -13.4, .85, .85, 0, 0, 'hull', M.hull);
  k.cyl(-17.9, -17.2, .95, .95, 0, 0, 'trim', M.hull);
  k.cyl(-18, -17.85, .62, .62, 0, 0, 'hull2', M.hull);
  k.sensor(10, 2.8, 0, .6);
  k.marks.reactor = [-12, 0, 0];
  k.marks.bridge = [14.5, .7, 0];
}

// gfd-privypurse (target 44 m, measured 44 m, dims 44x11x16 m, 12344 tris)
export function buildGfdPrivyPurse(k) {
  const GLASS = [.14, .1, 0, 1], flat = { smooth: false };
  const P = [...GFD_BLADE, ...GFD_BLADE.slice().reverse().map(([a, b]) => [-a, b])];
  const D = [[1, -1], [.8, 1], [-.8, 1], [-1, -1]];
  const S = [[-17, 2.6, 3.6], [-12, 3.4, 4.6], [-5, 3.8, 5], [6, 3, 4.9]];
  // blade hull, obsidian keel shell, raked stem
  k.loft(S, P, 'hull', M.hull, flat);
  k.loft(S, [[.13, -1.015], [.65, -.53], [-.65, -.53], [-.13, -1.015]], 'hull2', M.hull, flat);
  gfdEdge(k, 6, 2.857, 4.9, 0, 16, { n: 4, fall: .82, rise: .06, band: 0 });
  // backbone and the webs that feed drive thrust into it
  gfdSpineBeam(k, -11, 6, 5, .5, .9, 6, 'hull');
  for (const e of [-1, 1]) gfdWeb(k, [[-16.2, e * 3.6], [-10.8, e * 4.5], [-10.8, e * 5.4]], .25, 0, 'brass2');
  // slit bridge: sill, inset glazing, brow continuing the spine
  k.loft([[5.6, .92, .2, 4.75], [8.5, .58, .14, 4.36]], D, 'hull', M.hull, flat);
  k.loft([[5.6, .74, .3, 5], [7.9, .5, .26, 4.66]], D, 'window', GLASS, flat);
  k.loft([[5, .9, .16, 5.36], [8.5, .55, .07, 4.9]], D, 'hull', M.hull, flat);
  for (const s of [-1, 1]) {
    // steel strake along the widest line
    for (let i = 0; i < 3; i++) k.strut([S[i][0], -.12 * S[i][2], s * S[i][1]], [S[i + 1][0], -.12 * S[i + 1][2], s * S[i + 1][1]], .16, 'hull3', M.hull, 4);
    // logistics bays: [station x, centre z]
    for (const [x, c] of [[-7, 4.6], [1.5, 4.2]]) {
      const y = -.6;
      k.box(x, y, s * (c - .45), 4.8, 2.3, 1.5, 'hull2', M.hull);
      for (const e of [-1, 1]) {
        k.box(x, y + e * 1.15, s * c, 4.8, .8, 2.4, 'hull', M.hull, { bevel: .08 });
        const cap = [[x + e * 2.3, 1.2, 1.55, y, s * c], [x + e * 3.3, .6, .85, y, s * (c - .55)]];
        k.loft(e > 0 ? cap : cap.reverse(), 'oct', 'hull', M.hull, flat);
        k.open({ slide: [0, e * .75, 0], from: .1, to: .6 }, (g) => {
          g.box(x, y + e * .375, s * (c + 1.08), 4.5, .74, .1, 'hull3', M.hull, { bevel: .02 });
          for (const a of [-1.5, 0, 1.5]) g.box(x + a, y + e * .375, s * (c + 1.14), .1, .6, .05, 'hull2', M.hull);
        });
      }
      for (const a of [-1.5, 0, 1.5]) k.box(x + a, y, s * (c + .55), 1.3, 1.2, .6, 'hull3', M.hull, { bevel: .06 });
      gfdButtress(k, [x, 2.3, s * 2.4], [x, .85, s * (c + .2)], 1.8, .18, 'hull');
      gfdButtress(k, [x, -2.6, s * 2], [x, -2.05, s * (c + .2)], 1.8, .18, 'hull');
    }
    // swept radiator vane: panel, brass leading edge, steel headers
    k.plate([[-11, s * 2.2], [-17.5, s * 8], [-22, s * 8], [-16.5, s * 2.1]], .16, 'hull3', M.hull, 1.2);
    k.strut([-11, 1.2, s * 2.2], [-17.5, 1.2, s * 8], .14, 'brass2', GFD_B, 4);
    for (const t of [.25, .5, .75]) k.strut([-11 - 5.5 * t, 1.2, s * 2.15], [-17.5 - 4.5 * t, 1.2, s * 8], .13, 'hull2', M.hull, 4);
    // stern armour: side cheeks, then upper and lower caps
    k.loft([[-20.5, .1, 1.3, 0, s * 1.75], [-17, .18, 1.5, 0, s * 1.85]], 'box', 'hull', M.hull, flat);
    k.loft([[-20.2, s > 0 ? .8 : .5, .1, s * 2.9], [-16.9, s > 0 ? 1 : .7, .2, s * 3.1]], 'box', s > 0 ? 'hull' : 'hull2', M.hull, flat);
  }
  // drive bulkhead and three stacked bells
  k.loft([[-17.3, 2.35, 3.3], [-16.95, 2.45, 3.4]], P, 'hull2', M.hull, flat);
  for (const [y, r, len] of [[0, 1.05, 2.9], [2, .65, 2.4], [-2.1, .6, 2.4]]) {
    k.cyl(-17.5, -17.2, r * .72, r * .8, y, 0, 'brass2', GFD_B);
    k.bell(-17.3, y, 0, r, { len, prof: 'round' });
  }
  k.sensor(9.5, 4.1, 0, .5);
  k.marks.reactor = [-12, 0, 0];
  k.marks.bridge = [7, 4.8, 0];
}

// mma-firstmother (target 2400 m, measured 2758 m, dims 2758x538x652 m, 78168 tris)
export function buildReachMothership(k) {
  reachFineness(0, k);
  const F = Math.PI / 2;
  // Four full-beam ribs with three gestation valleys between them
  const W = reachLine([[-1120, 110], [-900, 230], [-660, 320], [-540, 225], [-320, 225], [-215, 335], [-110, 215], [110, 215], [215, 325], [320, 205], [540, 200], [650, 265], [850, 185], [1040, 95], [1200, 12]]);
  const Y = reachLine([[-1120, 90], [-900, 170], [-600, 205], [-300, 250], [0, 275], [300, 235], [560, 215], [800, 160], [1040, 80], [1200, 10]]);
  // The belly rises between x = -80 and 200 to recess the main womb
  const D = reachLine([[-1120, 85], [-850, 165], [-500, 205], [-160, 215], [-80, 150], [200, 150], [280, 205], [600, 170], [900, 105], [1200, 10]]);
  const H = reachBody(W, Y, D, 2.2, [
    [-640, 0.5, 210, 0.45, 24],
    [-215, 0.6, 190, 0.5, 30],
    [215, 0.6, 180, 0.5, 28],
    [660, 0.45, 200, 0.4, 20]
  ]);
  reachUnder(k, H, Array.from({ length: 40 }, (_, i) => -1120 + i * 59.4), 28);
  reachCoat(k, H, -1090, 1165, {
    r: reachRng(1226), S: 6, th: 13, gap: 9,
    pitch: (x) => 92 - 34 * Math.abs(x) / 1200,
    top: (x) => (x > -640 && x < 520 ? 0.24 : 0.06),
    slots: [
      [-590, -270, F, 0.42], [-160, 160, F, 0.42], [270, 590, F, 0.42],
      [-90, 210, Math.PI, 0.42]
    ]
  });

  // Vertebral armour, thickest above the womb
  [[-640, 0.36, 24], [-490, 0.44, 30], [-340, 0.52, 36], [-190, 0.58, 42], [-40, 0.6, 44], [110, 0.56, 40], [260, 0.48, 34], [410, 0.38, 26]].forEach(([x, a, th]) => {
    reachPlate(k, H, x, x + 168, -a, a, -38, th, REACH_THICK[0], { nu: 4, nv: 8 });
  });
  reachKeel(k, H, -1010, 960, 105, 26, 0.34, [[-110, 230]]);
  reachCradle(k, H, 'womb', { x: 60, y: -165, w: 150, ha: 0.9, l: 270, th: 14 });

  // Six sons: [valley x, side, length, growth 0..1, seed]
  [
    [430, 1, 292, 1, 31], [430, -1, 262, 0.84, 32],
    [0, 1, 236, 0.68, 33], [0, -1, 210, 0.52, 34],
    [-430, 1, 184, 0.38, 35], [-430, -1, 158, 0.24, 36]
  ].forEach(([x, s, L, g, seed]) => {
    const fat = 1.28 - 0.28 * g; // early growth is short and heavy
    const wall = Math.abs(H(x, s * F)[2]);
    const zc = s * (wall + 0.115 * L * fat);
    k.at(x, 0, zc, (q) => {
      const h = reachBody(
        reachLine([[-0.5 * L, 0.045 * L * fat], [-0.22 * L, 0.125 * L * fat], [0.08 * L, 0.105 * L * fat], [0.3 * L, 0.07 * L * fat], [0.5 * L, 0.01 * L]]),
        reachLine([[-0.5 * L, 0.04 * L * fat], [-0.18 * L, 0.115 * L * fat], [0.2 * L, 0.085 * L * fat], [0.5 * L, 0.01 * L]]),
        reachLine([[-0.5 * L, 0.04 * L * fat], [-0.1 * L, 0.09 * L * fat], [0.25 * L, 0.06 * L * fat], [0.5 * L, 0.01 * L]]),
        2.2, []);
      reachUnder(q, h, Array.from({ length: 13 }, (_, i) => L * (-0.5 + i / 12)), 14);
      // Bone closes from the drive toward the bow as the son matures
      reachCoat(q, h, -0.46 * L, L * (-0.12 + 0.58 * g), {
        r: reachRng(seed), S: 1.5, th: 1.5 + 2.5 * g, gap: 5 - 3 * g,
        pitch: () => L / 8, top: () => 0.12, slots: []
      });
      reachPlate(q, h, -0.3 * L, L * (-0.08 + 0.3 * g), -0.42, 0.42, -0.03 * L, 3 + 4 * g, REACH_THICK[0], { nu: 3, nv: 5 });
      if (g > 0.6) {
        reachKeel(q, h, -0.38 * L, 0.3 * L, 0.1 * L, 0.018 * L);
        reachDrive(q, h, -0.49 * L, L / 430, { n: 2, wy: 0, wz: 28 });
        [-0.55, 0.55].forEach((a) => reachEye(q, h, 0.34 * L, a, L / 400));
      }
    });
    // Paired ligaments from the valley lips into the daughter's shoulders and hips
    [-0.27, 0.25].forEach((f) => [1, -1].forEach((v) => {
      reachSinew(k, H(x + f * L * 1.35, s * (F - v * 0.5)), [x + f * L, v * 0.055 * L, zc], 6.5, 1);
    }));
    reachDuct(k, [
      [x - 0.24 * L, -62, s * wall * 0.88],
      [x - 0.18 * L, -58, s * (wall + 18)],
      [x - 0.08 * L, -0.13 * L, zc],
      [x, -0.04 * L, zc]
    ], 7, 7);
  });

  // Weapons on the rib masses, clear of the valleys
  [-1, 1].forEach((s) => {
    [[650, 20], [215, 24], [-215, 24], [-670, 22]].forEach(([x, z]) => reachGun(k, H, x, s * 0.88, z, {}));
    [[780, 12], [-820, 13]].forEach(([x, z]) => reachGun(k, H, x, s * 1.2, z, { small: true }));
    [[850, 0.42, 4.5], [905, 0.62, 3.6], [945, 0.34, 3.0], [985, 0.55, 2.5]].forEach(([x, a, z]) => reachEye(k, H, x, s * a, z));
    reachScales(k, H, -880, s * 1.05, 6.5, 5, 3);
  });
  reachWound(k, H, 735, 1.05, 95);
  reachWound(k, H, -750, -1.3, 120);
  reachTurn(k, H, 1010, 13, [0.8, 2.3, -0.8, -2.3]);
  reachTurn(k, H, -965, 16, [0.8, 2.3, -0.8, -2.3]);

  reachHood(k, H, -1020, 5.2);
  reachDrive(k, H, -1120, 4.6, { n: 5, wy: 24, wz: 34 });
  k.marks.reactor = [-760, 0, 0];
  k.marks.bridge = [700, 25, 0];
}

// mma-wetnurse (target 48 m, measured 58 m, dims 58x13x14 m, 44508 tris)
export function buildReachWetNurse(k) {
  reachFineness(0.5, k);
  const F = Math.PI / 2;
  // Three bone masses with two sac chambers between them
  const W = reachLine([[-21.5, 2.2], [-16, 4.6], [-11, 6.2], [-8.5, 4.2], [-2.5, 4.1], [0.3, 6.4], [3, 4.1], [8.5, 3.8], [11, 5.2], [16, 3.4], [21, 1.5], [24, 0.25]]);
  const Y = reachLine([[-21.5, 2], [-16, 3.8], [-9, 4.9], [0, 5.3], [8, 4.6], [15, 3.1], [21, 1.3], [24, 0.2]]);
  const D = reachLine([[-21.5, 1.8], [-15, 3.4], [-7, 4.2], [2, 4.1], [10, 3.4], [17, 2.1], [24, 0.2]]);
  const H = reachBody(W, Y, D, 2.2, [
    [-11, 0.55, 5, 0.45, 0.45],
    [0.3, 0.6, 4.5, 0.5, 0.5],
    [12, 0.5, 5, 0.4, 0.35]
  ]);
  reachUnder(k, H, Array.from({ length: 33 }, (_, i) => -21.5 + i * 1.42), 22);
  reachCoat(k, H, -21, 23.2, {
    r: reachRng(48), S: 0.5, th: 0.3, gap: 0.2,
    pitch: (x) => 2.4 - 0.9 * Math.abs(x) / 24,
    top: (x) => (x > -14 && x < 11 ? 0.22 : 0.06),
    slots: [
      [-8.9, -2.1, F, 0.5], [2.4, 9.1, F, 0.5],
      [-3.4, -0.4, Math.PI, 0.3]
    ]
  });

  // Dorsal spine over the core and the sac chambers
  [[-14, 0.38, 0.5], [-10.2, 0.48, 0.65], [-6.4, 0.54, 0.75], [-2.6, 0.56, 0.8], [1.2, 0.52, 0.7], [5, 0.44, 0.58], [8.8, 0.34, 0.45]].forEach(([x, a, th]) => {
    reachPlate(k, H, x, x + 4.3, -a, a, -0.9, th, REACH_THICK[0], { nu: 4, nv: 8 });
  });
  reachKeel(k, H, -18, 18.5, 2.4, 0.5, 0.34, [[-3.6, -0.2]]);

  // Nutrient sacs: tapered fore and aft, heavier below the axis
  [[-5.5, 1], [5.75, 0.92]].forEach(([x, m]) => [-1, 1].forEach((s) => {
    const zc = s * (Math.abs(H(x, s * F)[2]) + 0.95 * m);
    k.at(x, -0.1, zc, (q) => {
      const h = reachBody(
        reachLine([[-2.8, 0.22], [-1.7, 1.0 * m], [0.2, 1.35 * m], [1.7, 0.92 * m], [2.8, 0.18]]),
        reachLine([[-2.8, 0.2], [-1.2, 1.25 * m], [0.6, 1.5 * m], [2, 0.8 * m], [2.8, 0.16]]),
        reachLine([[-2.8, 0.25], [-1.4, 1.75 * m], [0.1, 2.05 * m], [1.8, 1.05 * m], [2.8, 0.18]]),
        2.1, []);
      reachUnder(q, h, [-2.8, -2.4, -1.8, -1.1, -0.4, 0.3, 1, 1.7, 2.3, 2.8], 14);
    });
    // Swept ribs close the cage from the upper lip to the lower lip
    [-2.05, 0, 2.05].forEach((dx) => {
      k.tube([
        H(x + dx + 0.8, s * 0.95),
        [x + dx + 0.45, 1.75, zc + s * 1.25],
        [x + dx, 0, zc + s * 1.72],
        [x + dx - 0.45, -1.8, zc + s * 1.2],
        H(x + dx - 0.7, s * 2.2)
      ], 0.24, REACH_BONES[0], REACH_BONE, { n: 10, k: 6 });
    });
    // Suspension ligaments run from the chamber lips into the sac
    [-1.6, 1.5].forEach((dx) => {
      reachSinew(k, H(x + dx * 1.7, s * 1.02), [x + dx, 0.55, zc], 0.17, 1);
      reachSinew(k, H(x + dx * 1.7, s * 2.12), [x + dx, -0.75, zc], 0.15, 1);
    });
    // Each sac drains inboard to the feeder root
    reachDuct(k, [
      [x, -1.35, zc],
      [x * 0.75 - 0.4, -2.6, zc * 0.72],
      [x * 0.35 - 1.2, -3.5, zc * 0.35],
      [-1.8, -3.7, 0]
    ], 0.27, 7);
  }));

  // Ventral feeder, stowed forward beneath the keel
  reachDuct(k, [[-2, -3.2, 0], [-0.9, -4.8, 0], [2.2, -5.8, 0], [6.5, -5.9, 0], [10, -5.5, 0], [12.4, -5.2, 0]], 0.52, 9);
  k.loft([[11.6, 0.56, 0.56, -5.28], [12.1, 0.92, 0.84, -5.22], [12.7, 0.76, 0.7, -5.16], [13.3, 1.06, 0.96, -5.08], [13.55, 0.88, 0.8, -5.06]], 'round', REACH_BONES[0], REACH_BONE);
  [[2.4, -5.75], [6.4, -5.85], [10.4, -5.42]].forEach(([x, y]) => [-1, 1].forEach((s) => {
    reachSinew(k, H(x - 0.7, Math.PI - s * 0.42), [x, y, s * 0.28], 0.13, 1);
  }));

  [-1, 1].forEach((s) => {
    [[16.6, 0.55, 0.42], [18, 0.78, 0.3], [18.9, 0.45, 0.24]].forEach(([x, a, z]) => reachEye(k, H, x, s * a, z));
  });
  reachWound(k, H, -12.2, 1.15, 2.6);
  reachTurn(k, H, 19.2, 0.32, [0.8, 2.3, -0.8, -2.3]);
  reachTurn(k, H, -17.2, 0.4, [0.8, 2.3, -0.8, -2.3]);

  reachHood(k, H, -19, 0.14);
  reachDrive(k, H, -21.4, 0.13, { n: 2, wy: 0, wz: 22 });
  k.marks.reactor = [-13.5, 0, 0];
  k.marks.bridge = [13.5, 0.4, 0];
}

// cng-quorum-star (target 240 m, measured 240 m, dims 52x240x144 m, 40652 tris)
export function buildCngQuorumStar(k) {
  const C = cngStar(120, 72, 26, [.24, .24]);
  const t = cngTrim(C, .45);
  // Quadrant slits: cngHull mirrors them across the vertical and lateral axes.
  const front = [
    { kind: 'gun', a: [-60, 0], b: [60, 0], w: 2.2, deep: 8, name: 'EM relay spine', n: 6 },
    { kind: 'gun', a: cngSide(C, 0, 21), b: cngSide(C, 0, 52), w: 1.8, deep: 5, name: 'Lateral shield slit', n: 3 },
    // Three relay tiers, following the taper of each vertical point.
    { kind: 'cell', w: 1.1, deep: 3.4, row: cngRow(3, (i) => [cngUp(C, .52, 34 + i * 15), cngUp(C, .52, 45 + i * 15)]) },
    ...t.jets
  ];
  const back = [
    // Main drive: long slits either side of the rear spine.
    cngEngine(cngUp(C, .34, 33), cngUp(C, .34, 82), 1.3, 4, 46),
    // Heat-sink channels, clear of the drive slits.
    { kind: 'cell', w: 1.2, deep: 2.8, row: cngRow(3, (i) => [cngSide(C, .4, 22 + i * 10), cngSide(C, .4, 29 + i * 10)]) },
    ...t.jets
  ];
  cngHull(k, C, .25, { front, back });
  cngPut(k, [
    ['bridge', 'Mind core', 5, 11, 6],
    ['reactor', 'Reactor', -6, -11, 6]
  ]);
  return k;
}

// cng-quorum-diamond (target 240 m, measured 240 m, dims 68x240x88 m, 43180 tris)
export function buildCngQuorumDiamond(k) {
  const C = cngDiamond(120, 44, 34);
  const t = cngTrim(C, .45);
  // Quadrant slits: cngHull mirrors them across the vertical and lateral axes.
  const front = [
    { kind: 'gun', a: [16, 0], b: [74, 0], w: 2.2, deep: 9, name: 'Dorsal and ventral EM relay', n: 4 },
    // Equatorial slit, separated from both relay slits by solid armour.
    { kind: 'gun', a: [0, -28], b: [0, 28], w: 2, deep: 8, name: 'Ceramic-baffled shield slit', n: 4 },
    { kind: 'cell', w: 1.2, deep: 4, row: cngRow(3, (i) => [cngUp(C, .5, 22 + i * 19), cngUp(C, .5, 36 + i * 19)]) },
    ...t.jets
  ];
  const back = [
    // Main drive column.
    cngEngine(cngUp(C, .2, 14), cngUp(C, .2, 84), 1.5, 6, 50),
    // Shorter auxiliary drives outboard.
    cngEngine(cngUp(C, .55, 14), cngUp(C, .55, 56), 1.1, 5, 30),
    ...t.jets
  ];
  cngHull(k, C, .25, { front, back });
  cngPut(k, [
    ['bridge', 'Mind core', 7, 13, 8],
    ['reactor', 'Reactor', -8, -13, 8]
  ]);
  return k;
}

// cng-heatledger (target 34 m, measured 34 m, dims 14x34x13 m, 43324 tris)
export function buildCngHeatLedger(k) {
  const C = cngDiamond(17, 6.4, 7.2);
  const t = cngTrim(C, .07);
  // Cold-sink steps: [start height, cell length, depth].
  const steps = [[1.5, .95, 2.2], [4.3, .85, 1.6], [6.9, .75, 1.1]];
  const sinks = steps.map(([y, l, deep]) => ({
    kind: 'cell', w: .5, deep,
    row: cngRow(2, (i) => [cngUp(C, .55, y + i * (l + .2)), cngUp(C, .55, y + i * (l + .2) + l)])
  }));
  const front = [
    { kind: 'gun', a: [4, 0], b: [11, 0], w: .16, deep: .9, name: 'Passive receiver', n: 1 },
    ...t.jets
  ];
  const back = [
    // Drive slits sit inboard of the cold cells.
    cngEngine(cngUp(C, .16, 1.2), cngUp(C, .16, 9.5), .34, 1.4, 8),
    ...sinks,
    ...t.jets
  ];
  cngHull(k, C, .05, { front, back });
  cngPut(k, [
    ['bridge', 'Mind core', 1.4, 2.4, 1.3],
    ['reactor', 'Reactor', -1.2, -2.2, 1.6]
  ]);
  return k;
}

// asi-sunktrap (target 390 m, measured 389 m, dims 392x92x97 m, 35176 tris)
export function buildAsiSunkTrap(k) {
  const unit = asiVec.unit, G = [1, 4], r = .1;
  const S = asiHone(asiSliver(-195, 195, 30, 46, 25, 20, { tip: [-4, 6], at: [.46, .3, .38, .56], st: .22 }), 3.4, 11);
  // A slanted transverse cut divides the jaws from the drive body.
  const [F, B] = asiCut(S, unit([1, .22, -.36]), -42, .3);
  // The flank slivers are sliced from the drive body, so they close flush.
  const [starboard, rest] = asiCut(B, unit([-.08, .25, 1]), 24, .3);
  const [port, core] = asiCut(rest, unit([-.05, -.3, -1]), 15.7, .3);
  const wide = asiRect(7, 8, G[0], G[1]);
  asiDraw(k, asiHollow([core], asiPrism(-84, -30, wide)), r);

  // Fixed interdiction machinery, buried along the cavity axis.
  asiHeart(k, -72, G[0], G[1], 4.6);
  asiMind(k, -52, G[0], G[1], 3.6);
  asiTrap(k, -24, G[0], G[1], 4.8, { name: 'Fold interdiction trap' });
  asiLance(k, -12, 88, G[0], G[1], 3.2, 1.6, { n: 28, name: 'Anchor lance' });
  asiSlit(k, -195.4, [1.4, -2.4], [.4, 5], .8, 9);

  // Three longerons, seated in the drive body, brace the trap and lance.
  [[1, 1], [1, -1], [-1, -1]].forEach(([sy, sz]) => {
    const p = (x, f) => {
      const u = (x + 85) / 145;
      return [x, G[0] + sy * (5.6 - 2.6 * u) * f, G[1] + sz * (6.4 - 2.9 * u) * f];
    };
    asiRod(k, p(-85, 1), p(60, 1), .7, .9);
    asiRod(k, p(-24, 1), p(-24, .68), .8, 1.2);
    asiRod(k, p(20, 1), p(20, .5), .6, .9, 'mach2');
  });

  // Flanks clear first. Their rods run parallel to the slide.
  const slideFlank = (poly, go, seats) => k.open({ slide: go, from: 0, to: .35 }, (g) => {
    asiDraw(g, poly, r);
    seats.forEach((p) => asiRod(g, p, p.map((v, i) => v - go[i] * 1.5), 1.2));
  });
  slideFlank(starboard, [-10, 3, 14], [[-104, 1, 20], [-126, 1, 18]]);
  slideFlank(port, [-12, -3, -9], [[-104, 0, -14], [-126, 0, -13]]);

  // Three skewed planes through the cavity axis divide the bow into four jaws.
  const through = (poly, N) => asiCut(poly, N, N[1] * G[0] + N[2] * G[1], .3);
  const [upper, lower] = through(F, unit([.03, .86, .5]));
  const [jawStarboard, jawDorsal] = through(upper, unit([-.04, -.42, .91]));
  const [jawVentral, jawPort] = through(lower, unit([.05, -.64, .77]));
  const bore = asiPrism(-60, 96, wide, asiRect(2.6, 3, G[0], G[1]));
  // Each jaw: [hull, outward direction, hinge radius, opening angle, start].
  [
    [jawStarboard, unit([0, .3, .95]), 18, .21, .25],
    [jawDorsal, unit([0, .95, -.3]), 18, .17, .32],
    [jawVentral, unit([0, -.98, .18]), 14, .24, .28],
    [jawPort, unit([0, -.17, -.98]), 18, .19, .36]
  ].forEach(([poly, d, h, ang, from]) => {
    const at = [-46, G[0] + d[1] * h, G[1] + d[2] * h];
    k.open({ at, axis: [0, -d[2], d[1]], ang, from, to: 1 }, (g) => {
      asiDraw(g, asiHollow([poly], bore), r);
    });
  });

  k.marks.reactor = [-72, G[0], G[1]];
  k.marks.bridge = [-52, G[0], G[1]];
  return k;
}

export const MISSING_SHIP_BUILDERS = {
  "exu-monitor31": buildExuMonitor31,
  "exu-signalmast": buildExuSignalMast,
  "spc-paydirt": buildSpcPaydirt,
  "jsn-silentwatch": buildJsnSilentWatch,
  "jsn-blindeye": buildJsnBlindEye,
  "nmb-bondedcourier": buildNmbBondedCourier,
  "uic-peerguard": buildUicPeerGuard,
  "uic-samplereturn": buildUicSampleReturn,
  "gfd-privypurse": buildGfdPrivyPurse,
  "mma-firstmother": buildReachMothership,
  "mma-wetnurse": buildReachWetNurse,
  "cng-quorum-star": buildCngQuorumStar,
  "cng-quorum-diamond": buildCngQuorumDiamond,
  "cng-heatledger": buildCngHeatLedger,
  "asi-sunktrap": buildAsiSunkTrap,
};
