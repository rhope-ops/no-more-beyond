// How each faction throws heat away (and, for the Spacers, how it takes sunlight in). Every module works the same; the shape, the surface and the joint to the hull belong to the faction.
// PANELS[fleet](k, root, tip, w, o): the yard k stands at the root, +z leads away from the hull, y is the normal. root and tip = [x aft, x front] at z = 0 and z = w: the room that the model gives it.
// Draws only: no module, no moving part and no k.r() in here (jsn has covers that slide), so the ids and the random numbers of a model stay as they were. pal.arms names the fleet. Xenoform have none: the skin does it.
// Heat shows as dull amber next to the root. Red is for danger only.
import { M } from './kit.js';
const U = Math.PI * 2, AMBER = '#7a5526', WARM = [.85, 0, .1, 1], CLOTH = [.5, .25, 0, 0];
const mix = (a, b, t) => a + (b - a) * t, lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const strip = (k, a, b, wa, wb, th, col, mat) => k.plate([[a[0] - wa, a[1]], [a[0] + wa, a[1]], [b[0] + wb, b[1]], [b[0] - wb, b[1]]], th, col, mat); // from a to b, both [x, z]
const dice = (k, l, w) => { const e = k.m.elements; let s = Math.abs(Math.sin(e[12] * 1.3 + e[13] * 2.7 + e[14] * 4.1 + l * 7.7 + w * 3.3) * 1e4) * 1e5 % 2147483646 | 0; return () => (s = (s * 48271 + 11) % 2147483647) / 2147483647; }; // own dice, from the place on the ship

export const PANELS = {
  // Union: a stack of thick slats between two cheeks of armour. The front cheek takes the hit; from ahead you see no radiator. Short, so that it stays in the shadow of the shoulder
  exu(k, R, T, w, o) {
    const l = R[1] - R[0], W = Math.min(w * .7, l * .55), n = o.n || 5, h = Math.min(l, W) * .19, c = l * .075, A = (z) => mix(R[0] + l * .1, mix(R[0], T[0], .5) + l * .1, z / W), F = (z) => mix(R[1] - c, Math.min(T[1], R[1] - l * .3), z / W), p = W * .92 / n;
    for (const [e, C] of [[1, F], [-1, A]]) { k.plate([[C(0), -h], [C(0) + e * c, -h], [C(W) + e * c * .7, W], [C(W), W]], h * 2.1, 'hull', M.hull); k.plate([[C(0) + e * c, -h], [C(0) + e * c * 2.1, -h], [C(W) + e * c * 1.3, W * .96], [C(W) + e * c * .7, W * .96]], h * .9, 'hull2', M.hull); }
    for (let i = 0; i < n; i++) { const z = W * .06 + p * (i + .5), x0 = A(z) - (i % 2 ? l * .1 : l * .06), x1 = F(z); k.at(0, 0, z, (q) => q.plate([[x0, -p * .44], [x1, -p * .44], [x1, p * .44], [x0, p * .44]], p * .3, i ? '#33373b' : AMBER, i ? M.bare : WARM), -.5); }
    const m = (A(W / 2) + F(W / 2)) / 2; for (const y of [-h * .62, h * .62]) k.strut([m, y, -h], [m - l * .04, y * .8, W * .97], h * .17, 'hull2', M.bare, 4); // coolant mains
  },
  // Federation: tall narrow vanes that stand upright, side by side, on one header beam. Upright and in pairs above and below, they stay out of the arcs of the broadside and the forces cancel. A bronze spar takes the front edge of each vane;
  // the ceramic strips have gaps, so one hole loses one strip. Raked to the rear, so that the front vane shades the others from fire ahead
  gfd(k, R, T, w, o) {
    const e = k.m.elements, L = Math.hypot(e[8], e[9], e[10]) || 1, uy = e[5] / L, uz = e[9] / L, l = R[1] - R[0], side = Math.abs(uz) < .7, out = side ? Math.min(w * .2, l * .3) : 0, way = side && Math.abs(uz) < .13 ? [1, -1] : [Math.sign(uz)], r = Math.max(.1, w * .01);
    const n = o.n || Math.max(3, Math.min(5, Math.round(l / w * 3.4))), g = l * .86 / n, H = w * .97, rake = Math.min(l * .3, w * .28);
    if (side) k.plate([[R[0] + l * .3, -out * .3], [R[1] - l * .06, -out * .3], [R[1] - l * .22, out], [R[0] + l * .36, out]], r * 4, 'hull', M.hull); // web that carries the header
    for (const s of way) k.at(0, 0, out, (q) => { q.plate([[R[0] + l * .06, 0], [R[1] - l * .03, 0], [R[1] - l * .05, H * .07], [R[0] + l * .08, H * .07]], r * 4.6, 'hull2', M.hull);
      for (let i = 0; i < n; i++) { const x = R[0] + l * .1 + g * (i + .5), hh = H * (1 - (n - 1 - i) * .09), a = [x, H * .07], b = [x - rake, hh], wa = g * .4, wb = g * .3, at = (v) => lerp(a, b, v); // the front vane is the tallest
        for (const [u, v] of [[0, .08], [.11, .39], [.42, .7], [.73, 1]]) strip(q, at(u), at(v), mix(wa, wb, u), mix(wa, wb, v), r * .5, u ? '#131b2e' : AMBER, u ? [.35, .15, 0, 1] : WARM);
        q.strut([a[0] + wa, 0, a[1]], [b[0] + wb, 0, b[1]], r * .8, 'brass', M.bare, 4); q.strut([b[0] - wb, 0, b[1]], [b[0] + wb, 0, b[1]], r * .6, 'brass', M.bare, 4); } }, Math.atan2(uz * s, uy * s) - U / 4);
  },
  // Corporation: three very thin plates, each one lapped under the next, as heat shields are laid. Pale on both sides, because a pale face takes up less sunlight. No frame: a plate is stiff by its folded front edge
  nmb(k, R, T, w, o) {
    const l = R[1] - R[0], n = o.n && o.n < 4 ? 2 : 3, th = Math.max(.08, w * .007), d = w / (n - (n - 1) * .22), F = (z) => mix(R[1], Math.min(T[1], R[1] - l * .34), z / w);
    for (let i = 0; i < n; i++) { const z0 = i * d * .78, z1 = z0 + d, y = (n - 1 - i) * th * 3, a = R[0] + l * i * .05, P = [[F(z0), z0], [F(z1), z1], [a + l * .2, z1], [a, z1 - d * .3], [a, z0]];
      k.plate(P, th, ['#a9b1b5', '#bcc3c4', '#cfd3d1'][i + 3 - n], [.3, .3, 0, 1], y); k.strut([F(z0) - l * .012, y, z0], [F(z1) - l * .012, y, z1], th * 1.5, '#8d979c', M.bare, 4); if (!i) k.plate([[F(0) - l * .05, 0], [F(d * .12) - l * .05, d * .12], [R[0] + l * .04, d * .12], [R[0] + l * .04, 0]], th * 1.6, AMBER, WARM, y); }
  },
  // Navy: nothing outside. Slots across the hull with covers that slide back when the ship is hot. The light is a cold line at one edge. Here y leads out of the hull, z runs along the slots
  jsn(k, R, T, w, o) {
    const n = o.n || 6, p = (R[1] - R[0]) / n, t = p * .05; for (let i = 0; i < n; i++) { const x = R[0] + p * (i + .5); const bar = (q, x0, x1, z0, z1, y, h, c, m) => q.plate([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h, c, m, y); bar(k, x - p * .25, x + p * .25, 0, w, t * .1, t * .3, 'void', M.void); bar(k, x + p * .2, x + p * .24, w * .015, w * .985, t * .28, t * .12, '#7f9fc4', [.4, 0, .35, 1]);
      for (const u of [.25, .5, .75]) bar(k, x - p * .25, x + p * .25, w * u - p * .03, w * u + p * .03, t * .3, t * .3, 'dark', M.dark); k.open({ slide: [-p * .48, 0, 0], from: .3 + i * .03, to: .6 + i * .03 }, (q) => bar(q, x - p * .235, x + p * .235, 0, w, t * .9, t * .6, 'hull', M.hull)); }
  },
  // Spacers: sunlight costs nothing. Roll-out blankets on a mast, bought, traded and mended over many years; two small plates at the foot take the heat of the reactor
  spc(k, R, T, w, o) {
    const d = dice(k, R[1] - R[0], w), l = R[1] - R[0], x = (R[0] + R[1]) / 2, m = w > l * 1.3 ? 4 : 3, r = Math.max(.07, w * .009), CELL = ['#1c2a4a', '#2b2438', '#40301f', '#1f343d', '#22335c', '#3a3a3c'], bad = Math.floor(d() * m * 2); let c = Math.floor(d() * 6), z = w * .16;
    k.strut([x, 0, 0], [x, 0, w], r * 1.5, 'truss', M.bare, 4); for (const e of [-1, 1]) { k.strut([x + e * l * .13, 0, 0], [x, 0, w * .16], r, 'truss', M.bare, 4); k.plate([[x + e * r * 2, w * .02], [x + e * l * .2, w * .02], [x + e * l * .15, w * .12], [x + e * r * 2, w * .12]], r, AMBER, WARM); }
    const B = Array.from({ length: m }, () => .7 + d() * .6), sum = B.reduce((a, b) => a + b, 0);
    for (let i = 0; i < m; i++) { const b = B[i] / sum * w * .83, zc = z + b / 2, hh = b * .42; z += b; k.strut([x - l * .05, 0, zc - hh], [x - l * .05, 0, zc + hh], r * 1.5, 'hull2', M.bare, 5); k.strut([x + l * .05, 0, zc - hh], [x + l * .05, 0, zc + hh], r * 1.5, 'hull2', M.bare, 5);
      [-1, 1].forEach((e, j) => { const id = i * 2 + j, L = l * .45 * (id === bad ? .3 : .66 + d() * .34), a = l * .05, h = hh * (.8 + d() * .2), col = CELL[(c += 1 + Math.floor(d() * 3)) % 6], tilt = (d() - .5) * .1, fix = id === (bad + 3) % (m * 2);
        k.at(x, 0, zc, (q) => { q.plate([[e * a, -h], [e * (a + L), -h], [e * (a + L), h], [e * a, h]], r * .3, col, CLOTH); for (const s of [-1, 1]) q.strut([e * a, 0, s * h], [e * (a + L), 0, s * h], r * .5, '#a79f8c', M.bare, 3); q.strut([e * (a + L), 0, -h * 1.06], [e * (a + L), 0, h * 1.06], r * (id === bad ? 2.4 : .9), '#a79f8c', M.bare, 5);
          for (const u of id === bad ? [] : [.34, .67]) q.box(e * (a + L * u), 0, 0, r * .7, r * .5, h * 1.96, '#8d8674', M.bare, { bevel: .001 }); if (fix) q.plate([[e * (a + L * .38), -h * .1], [e * (a + L * .64), -h * .16], [e * (a + L * .63), h * .9], [e * (a + L * .4), h * .86]], r * .9, '#8a5a34', M.cloth || M.plain); }, 0, 0, e * tilt); }); }
  },
  // Reach: a plain finned plate for now. The bodies of the Reach have their own design, which replaces this function
  mma(k, R, T, w, o) {
    const l = R[1] - R[0], F = (z) => R[1] - l * .4 * z / w, n = 4, r = Math.max(.1, w * .012); for (let i = 0; i < n; i++) { const a = w * (i + .06) / n, b = w * (i + .94) / n; k.plate([[R[0], a], [F(a), a], [F(b), b], [R[0], b]], r * .8, i ? 'rad' : AMBER, i ? M.plain : WARM); } for (const u of [0, .5, 1]) k.strut([mix(R[0], R[1], u), 0, 0], [mix(R[0], F(w), u), 0, w], r, 'dark', M.bare, 4);
  },
  xft() {},
};
export const panel = (k, R, T, w, o = {}) => (PANELS[k.pal.arms || 'exu'] || PANELS.xft)(k, R, T, w, o); // a faction that is not in the table yet shows no panel
