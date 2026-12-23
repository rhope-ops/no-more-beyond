// Jovian Systems Navy: three forms for the fort Light Sleeper, to choose from. One black stone stands in space. In peace it is shut and tells you nothing; in a fight the plates move and the weapons are there.
// Inside upright(), +x is up, +z is the side of the enemy. Only the form and the opening are worked out here: sections, crew marks and the exact places of the guns come with the full version of the form that is chosen.
import { M } from './kit.js';
import { pal, look } from './fleet-jsn.js';
import { bar, upright } from './works-exu.js';
export { pal, look };
const U = Math.PI * 2, B = [.4, .45, 0, 1], EDGE = [.3, .6, 0, 0], GLOSS = [.2, .6, 0, 0], LINE = [.24, .85, 0, 0], STEEL = '#59626d';
const G = (fn) => (k) => { const h = k.pal; k.pal = { ...h, hull: h.gun, hull2: '#33373d' }; fn(k); k.pal = h; }; // what lies behind a plate is grey, so that it can be read
// a block of black armour. Its long edges carry a thin strip of polished metal: the outline that you see against black space
const stone = (k, x0, x1, y0, y1, z0, z1, e = 1.6) => { const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2, l = x1 - x0, h = y1 - y0, w = z1 - z0; k.box(x, y, z, l, h, w, 'hull', B, { bevel: e }); for (const a of [-1, 1]) for (const b of [-1, 1]) bar(k, x, y + a * (h / 2 - e * .5), z + b * (w / 2 - e * .5), l - e * 2, e * .9, e * .9, '#6a7480', EDGE); };
// the inlay. It lies flush in a face that looks along +y: a square ring of metal, polished black or dull black. a, b: middle; l along x, w along z; t: width of the line
const ring = (k, a, y, b, l, w, t, col = STEEL, mat = LINE) => { for (const e of [-1, 1]) { bar(k, a + e * (l - t) / 2, y, b, t, .5, w, col, mat); bar(k, a, y, b + e * (w - t) / 2, l - t * 2, .5, t, col, mat); } };
// The figure of a face. One cut after the other parts it at the golden section, from edge to edge, so that it reads as the joints of a stone and not as a picture on it. One field is polished, and one holds a figure in a figure. All else is the same black
const figure = (k, x0, x1, z0, z1, y, seed, n = 5, t = 1.8) => { let s = seed * 7919 % 2147483647; const r = () => (s = s * 16807 % 2147483647) / 2147483647; r(); let nest = true, shine = true;
  const go = (a, b, c, d, n) => { const l = b - a, w = d - c, G = r() < .5 ? .382 : .618; if (n > 0 && Math.max(l, w) > 70 && (n > 2 || r() < .8)) { if (l > w * 1.15) { const m = a + l * G; bar(k, m, y + .2, (c + d) / 2, t, .5, w, STEEL, LINE); go(a, m, c, d, n - 1); go(m, b, c, d, n - 1); } else { const m = c + w * G; bar(k, (a + b) / 2, y + .2, m, l, .5, t, STEEL, LINE); go(a, b, c, m, n - 1); go(a, b, m, d, n - 1); } return; }
    const big = Math.min(l, w) > 34; if (shine && big && r() < .4) { shine = false; bar(k, (a + b) / 2, y, (c + d) / 2, l - t, .4, w - t, '#0d0f13', GLOSS); } else if (nest && big && r() < .5) { nest = false; for (const f of [.72, .44, .2]) ring(k, (a + b) / 2, y + .2, (c + d) / 2, l * f, w * f, t * .8); } };
  go(x0, x1, z0, z1, n); };
// fn draws on a face that looks along +y. f: which side, 0 = +y, 1 = +z, 2 = -y, 3 = -z
const on = (k, f, fn) => k.at(0, 0, 0, fn, f * U / 4);

// A. The slab parts down the middle. Its two leaves are hollow at the seam, and in that hollow stands a wall with six fixed railguns, one above the other. All of them look the same way
const slab = (k) => upright(k, (k) => {
  const H = 700, W = 220, D = 80, C = 50, T = 12, GAP = 84, N = 6, step = 218;
  for (const e of [-1, 1]) k.open({ slide: [0, e * GAP, 0], from: 0, to: .55 }, (g) => { const y = (a, b) => e > 0 ? [a, b] : [-b, -a];
    stone(g, -H, H, ...y(C, W), -D, D); for (const z of [-1, 1]) { const [a, b] = z > 0 ? [D - T, D] : [-D, T - D]; g.box(0, e * (C + .4) / 2, (a + b) / 2, H * 2, C - .4, b - a, 'hull', B, { bevel: .4 }); }
    for (const x of [-1, 1]) g.box(x * (H - 9), e * (C + .4) / 2, 0, 18, C - .4, D * 2 - T * 2, 'hull', B, { bevel: .4 });
    for (let i = 0; i < 14; i++) bar(g, -624 + i * 96, e * (C - 1), 0, 84, 3, D * 2 - T * 2 - 8, '#3b4047', B); // the inner wall of a leaf
    for (const f of [1, 3]) on(g, f, (q) => { const s = f === 1 ? -e : e; figure(q, 3 - H, H - 3, ...(s > 0 ? [1, W - 3] : [3 - W, -1]), D + .1, f * 5 + e + 2, 3, 2.2); }); on(g, e > 0 ? 0 : 2, (q) => figure(q, 3 - H, H - 3, 3 - D, D - 3, W + .1, 9 + e, 2, 2.2)); });
  G((q) => { bar(q, 0, 0, -22, H * 2 - 40, 78, 76, '#3b4047', B); for (const x of [-560, -120, 330]) bar(q, x, 0, -30, 60, 300, 50, 'hull2', B); // the spine of the fort, and three beams that carry the leaves when it is open
    for (let i = 0; i < N; i++) { const x = -(N - 1) / 2 * step + i * step - 40; q.open({ slide: [0, 0, 74], from: .5, to: 1 }, (g) => { bar(g, x, 0, -10, 86, 80, 60, 'hull2', B); g.spine(x, 0, -40, 102, 35, { ry: -U / 4 }); }); } })(k);
});

// B. A square needle. In a fight it grows: it parts into three blocks on one mast, and the middle block turns by an eighth. A gun house with four fixed railguns stands in each gap, so it has no blind side
const needle = (k) => upright(k, (k) => {
  const R = 66, L = [600, 320, 620], GAP = 190, n = L.length, mid = (n - 1) / 2, all = L.reduce((a, b) => a + b, 0); let x = -all / 2; const at = L.map((l) => { const a = x; x += l; return [a, a + l]; });
  G((q) => { bar(q, 0, 0, 0, all - 40, 58, 58, 'hull2', B); for (const e of [-1, 1]) q.open({ slide: [e * GAP * mid, 0, 0], from: 0, to: .5 }, (g) => bar(g, e * 200, 0, 0, all - 440, 54, 54, '#454b53', B)); })(k);
  at.forEach(([a, b], i) => { const up = (i - mid) * GAP; k.open({ slide: [up, 0, 0], axis: [1, 0, 0], at: [0, 0, 0], ang: i % 2 ? U / 8 : 0, from: 0, to: .55 }, (g) => { stone(g, a + .3, b - .3, -R, R, -R, R, 1.4); for (let f = 0; f < 4; f++) on(g, f, (q) => figure(q, a + 3, b - 3, 3 - R, R - 3, R + .1, i * 4 + f + 3, 2, 1.8)); });
    if (i < n - 1) G((q) => { q.open({ slide: [up + GAP / 2 + 62, 0, 0], from: 0, to: .55 }, (g) => bar(g, b - 62, 0, 0, 122, R * 1.72, R * 1.72, '#3b4047', B)); q.radial(4, (p) => p.open({ slide: [up + GAP / 2 + 62, 60, 0], from: .55, to: 1 }, (g) => g.spine(b - 62, 0, 0, 52, 26, { rz: U / 4 }))); })(k); });
});

// C. A square pillar of four walls, and each wall ends a step higher than the one before it. In a fight the walls fold out from the foot, and the beam that the pillar was built round stands free. The whole fort is the gun
const pillar = (k) => upright(k, (k) => {
  const R = 78, T = 25, FOOT = -300, LOW = -720, TOP = [560, 640, 720, 800];
  stone(k, LOW, FOOT - 1, -R, R, -R, R, 1.8); for (let f = 0; f < 4; f++) on(k, f, (q) => figure(q, LOW + 3, FOOT - 3, 3 - R, R - 3, R + .1, f + 21, 2, 2));
  G((q) => { bar(q, FOOT + 6, 0, 0, 14, 96, 96, 'hull', B); q.spine(FOOT + 10, 0, 0, 800, 33, { beam: 1 }); })(k);
  for (let i = 0; i < 4; i++) on(k, i, (w) => w.open({ axis: [0, 0, 1], at: [FOOT, R - T / 2, 0], ang: .32, from: 0, to: .7 }, (g) => { const t = TOP[i], z0 = -R, z1 = R - T - .3; // each wall covers the end of the next one, like the leaves of a box
    stone(g, FOOT, t, R - T, R, z0, z1, 1.5); const zc = (z0 + z1) / 2; figure(g, FOOT + 3, t - 3, z0 + 3, z1 - 3, R + .1, i + 31, 3, 2);
    G((q) => { for (let j = 0; j < 4; j++) { const x = -150 + j * 170; bar(q, x, R - T - 1, zc, 150, 3, 92, '#3b4047', B); q.at(x, R - T - 2, zc, (p) => p.cells(0, 0, 0, 9, 5, 14), U / 2); } })(g); }));
});
export const forms = {
  formA: ['The slab', 'It parts down the middle. Six heavy guns stand in the gap', slab],
  formB: ['The needle', 'It grows. It parts into three blocks, and four railguns look out of each gap', needle],
  formC: ['The pillar', 'Its four walls fold out. The beam in the middle is as long as the fort', pillar],
};
