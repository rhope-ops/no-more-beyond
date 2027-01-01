// The Congress. Minds that left the flesh and drive many bodies. Their ships stand: the long axis is upright, and the ship flies with a point or an edge forward. The engineering starts at three facts:
// 1. No crew, so there is no deck, no window and no door for people. The hull is one closed star of mineral metal, and the minds are in it. 2. All that must open, opens along the lines of the star: the front edge is the mouth of the gun, and the missiles and the fighters stand behind short slits.
// 3. The drive is a set of thin slits in the back of the points, and the back faces shed the heat: they glow dull when the ship works hard.
import { SKIN, skinOff } from './skin.js'; import { seats } from './draft-glass.js';
import { M, CER, DK, COP, BD } from './hull-cng.js';
import { star, kunai, sword, radiantStar, faceted, innerAt, hull, mini, proxy, trim, up, side, on, engine, row, put } from './star-cng.js';
export const pal = { arms: 'cng', hull: '#383f47', hullChamfer: '#525b66', hull3: '#23282e', bayBack: '#1d2d3f', ember: '#a2cde9', hull2: '#262c33', dark: '#030406', trim: '#5f6975', rad: '#15181c', tank: '#505862', truss: '#282e35', window: '#ccd8e2', engine: '#d8e8f4', fold: '#b8d6ea', beacon: '#dde6ee', lens: '#090c10', hot: '#181e26', cop: '#606b76', cer: '#10141a', cer2: '#07090d', rim: '#8b96a2', edge: '#d4dce4', body: '#58606a', body2: '#1b1f25' };
export const look = { wear: .004, haz: '#3a4048', iri: '#0c1015', plume: '#d4e6f4', panel: 9 };
const U = Math.PI * 2, { cos, sin, max, hypot } = Math, RIM = [.46, .8, 0, 0], MARGIN = [.42, .66, 0, 0];
const poly = (n, r = 0) => Array.from({ length: n }, (_, i) => [cos(r + i / n * U), sin(r + i / n * U)]), SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]], C8 = poly(8), C12 = poly(12);
const br = (k, x, y, z, l, h, w, col = 'hull2', mat = DK) => k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);

// ---- machine bodies: no head and no face. One mind drives a group, so a group moves as one. A body has no front and no back that matters: four equal limbs, each with a drum motor at every joint, and each hand is also a foot.
// near: the full machine, for a camera at 5 to 60 m. Without it, a body of few triangles for racks and swarms. Boarder 2 m (it must go through doors made for people), worker 3.4 m, loader 7 m
const HEX = [[1, .35], [.62, 1], [-.62, 1], [-1, .35], [-.75, -1], [.75, -1]];
const seg = (k, a, b, fn) => { const d = b.map((v, i) => v - a[i]), l = hypot(...d); k.at(...a, (q) => fn(q, l), 0, -Math.atan2(d[2], d[0]), Math.asin(d[1] / l)); };
// one limb through the points P. r: size of the shoulder. Drum motors lie across the limb; the shell is on the outer side, the bare rod and the cable on the inner side
function limb(k, P, r, near) { const n = P.length - 1; for (let i = 0; i < n; i++) { const R = r * (1 - i * .2); seg(k, P[i], P[i + 1], (q, l) => { if (!near) { q.loft([[0, R, R], [l, R * .7, R * .7]], SQ, i % 2 ? 'body2' : 'body', BD); return; }
    q.loft([[-R * .1, R * .34, R * .34], [l, R * .3, R * .3]], C8, 'rim', RIM, { smooth: true }); q.loft([[R * 1.25, R * .5, R * .5, R * .1], [R * 1.7, R * .86, R * .8, R * .16], [l * .62, R * .7, R * .62, R * .14], [l - R * 1.2, R * .42, R * .4, R * .1]], HEX, i % 2 ? 'body2' : 'body', BD, { smooth: false });
    q.strut([R * .9, -R * .62, R * .3], [l * .5, -R * .86, R * .3], R * .13, 'dark', DK, 5); q.strut([l * .5, -R * .86, R * .3], [l - R * .5, -R * .5, R * .3], R * .13, 'dark', DK, 5); q.strut([l * .24, -R * .7, -R * .3], [l * .74, -R * .52, -R * .3], R * .2, 'body2', BD, 6);
    q.at(0, 0, 0, (w) => { w.loft([[-R * 1.02, R * .78, R * .78], [R * 1.02, R * .78, R * .78]], C12, 'body2', BD); for (const e of [-1, 1]) w.loft([[e * R * 1.02, R * .52, R * .52], [e * R * 1.14, R * .46, R * .46]], C8, 'rim', RIM); }, 0, U / 4); }); }
  const e = P[n], o = P[n - 1], R = r * .62; seg(k, e, e.map((v, i) => v + (v - o[i])), (q) => { if (!near) { q.loft([[0, R, R], [R * 2, R * 1.4, R * .5]], SQ, 'body2', BD); return; } q.loft([[-R * .5, R, R], [R * .9, R * .9, R * .9]], C8, 'body2', BD); q.radial(3, (w) => { w.strut([R * .7, R * .7, 0], [R * 2, R * 1.35, 0], R * .3, 'rim', RIM, 5); w.strut([R * 2, R * 1.35, 0], [R * 3.2, R * .6, 0], R * .24, 'body2', BD, 5); }); }); }
// the trunk: two plates of armour over a dark core, a pack with cold gas jets, and one flat link plate on a short mast, by which the mind is in it. L: length
function trunk(k, L, W, H, near) { if (!near) { k.loft([[-L * .5, W * .6, H * .5], [-L * .3, W, H], [L * .3, W, H], [L * .5, W * .6, H * .5]], HEX, 'body', BD, { smooth: false }); br(k, 0, H * 1.1, 0, L * .5, H * .5, W, 'body2', BD); return; }
  k.loft([[-L * .5, W * .55, H * .5], [-L * .42, W * .82, H * .8], [L * .42, W * .82, H * .8], [L * .5, W * .55, H * .5]], HEX, 'body2', BD, { smooth: false }); for (const [a, b] of [[-.4, -.1], [-.07, .37]]) k.loft([[a * L, W * .94, H * .96, H * .06], [a * L + L * .03, W, H * 1.04, H * .06], [b * L - L * .03, W, H * 1.04, H * .06], [b * L, W * .94, H * .96, H * .06]], HEX, 'body', BD, { smooth: false });
  br(k, -L * .16, H * 1.28, 0, L * .36, H * .56, W * 1.1, 'body2', BD); for (const e of [-1, 1]) { k.loft([[-L * .38, H * .24, H * .24, H * 1.3, e * W * .34], [L * .06, H * .24, H * .24, H * 1.3, e * W * .34]], C8, 'tank', RIM, { smooth: true }); for (const x of [-.33, .3]) k.strut([L * x, H * .4, e * W * .9], [L * x, H * .55, e * W * 1.3], H * .16, 'dark', DK, 6); k.strut([-L * .3, H * 1.0, e * W * .5], [-L * .42, -H * .2, e * W * .86], H * .09, 'dark', DK, 5); k.strut([L * .1, H * 1.2, e * W * .3], [L * .4, H * .7, e * W * .5], H * .08, 'cop', COP, 5); }
  k.strut([L * .2, H * .9, 0], [L * .16, H * 2.1, 0], H * .12, 'rim', RIM, 5); k.at(L * .16, H * 2.2, 0, (q) => { q.box(0, 0, 0, L * .2, H * .12, W * .9, 'cer', CER, { bevel: H * .03 }); q.box(0, H * .075, 0, L * .17, H * .03, W * .78, 'hull', MARGIN, { bevel: .004 }); }, 0, 0, .3); for (const z of [-.4, 0, .4]) br(k, L * .5, -H * .05, z * W, L * .04, H * .34, W * .22, 'lens', [.2, .2, 0, 0]); }
export const bodies = {
  // go: legs drawn in and arms forward, as it flies. Else it holds on to a surface at y = 0
  boarder(q, near, go) { q.at(0, go ? 0 : .62, 0, (p) => { trunk(p, 1.05, .25, .15, near); for (const e of [-1, 1]) { if (go) { limb(p, [[.38, 0, e * .24], [.62, .2, e * .56], [1.02, -.02, e * .34]], .085, near); limb(p, [[-.38, 0, e * .24], [-.74, -.22, e * .42], [-1.2, -.06, e * .3]], .085, near); } else { limb(p, [[.38, 0, e * .24], [.66, .28, e * .6], [.84, -.42, e * .66]], .085, near); limb(p, [[-.38, 0, e * .24], [-.66, .28, e * .6], [-.84, -.42, e * .66]], .085, near); } }
    if (near) { p.loft([[-.3, .05, .07, -.25, 0], [.5, .05, .06, -.25, 0]], SQ, 'body2', BD); p.loft([[.5, .03, .03, -.25, 0], [.86, .024, .024, -.25, 0]], C8, 'rim', RIM); p.strut([-.2, -.1, 0], [-.2, -.26, 0], .04, 'dark', DK, 5); p.strut([.2, -.1, 0], [.2, -.26, 0], .04, 'dark', DK, 5); } }); },
  worker(q, near, go) { q.at(0, go ? 0 : 1, 0, (p) => { trunk(p, 1.9, .46, .26, near); for (const e of [-1, 1]) for (const x of [-.7, 0, .7]) limb(p, go ? [[x, 0, e * .44], [x * 1.3 - .1, .35, e * 1], [x * 1.4 - .5, -.12, e * 1.2]] : [[x, 0, e * .44], [x * 1.35, .5, e * 1.1], [x * 1.55, -.72, e * 1.25]], .13, near); for (const e of [-1, 1]) limb(p, [[.92, -.06, e * .2], [1.4, .22, e * .34], [1.85, -.34, e * .2]], .1, near); }); },
  loader(q, near) { q.at(0, 2.3, 0, (p) => { trunk(p, 4, 1.15, .6, near); for (const e of [-1, 1]) { for (const x of [-1.4, 1.2]) limb(p, [[x, 0, e * 1.1], [x * 1.4, 1.1, e * 2.3], [x * 1.7, -1.5, e * 2.7]], .3, near); limb(p, [[1.9, -.1, e * .6], [3, .7, e * 1], [4, -.4, e * .7]], .26, near); } }); },
};

const gun = (a, b, w, deep, name, more) => ({ kind: 'gun', a: Array.isArray(a) ? a : [a, 0], b: Array.isArray(b) ? b : [b, 0], w, deep, name, ...more });
const pd = (a, b, w, deep, barrels = 2, more) => ({ kind: 'pd', a, b, w, deep, barrels, ...more });
export const langs = { O: ['The Blade', 'Razor-faceted hollow-ground obsidian-silver monoliths and predatory cruciform flagships, culminating in Plenary.'], A: ['The Cruciform', 'Towering tiered double-blade monoliths and unequal twin-dagger darts, culminating in Plenary.'], C: ['The Cruciform', 'More ships of the same lineage.'] };

// Shared brutalist hollow-ground hull definitions for Sets A / C (exported as `stars` for external compatibility)
const A_SHIP1 = () => kunai(160, 26, 14, {
  at: .42, atBot: -.26, botW: .66, mid: .24, dmid: .36,
  fuller: { yTop: .66, yBot: -.60, w: .18, d: .26, taper: .08, glow: true },
  blades: [
    { yTop: .58, yMid: .42, yBot: .16, yTip: .20, zTip: 1.0, rootIn: .40, thick: 9, collar: false },
    { yTop: -.12, yMid: -.26, yBot: -.48, yTip: -.38, zTip: .66, rootIn: .40, thick: 7.5, collar: false },
  ],
});
// Casting Vote (A): high-swept single razor blade cruiser (600 × 196 × 106 m — 3.06:1, distinct from Second Reading & Joint Session!)
const A_SHIP2 = () => faceted(300, 98, 53, [
  [1, 0, 0, 0, 0], [.66, .11, .16, .05, .07], [.36, .24, .44, .11, .19], [.18, .50, 1.0, .23, .42],
  [-.10, .28, .56, .13, .23], [-.44, .14, .30, .065, .13], [-.74, .05, .10, .023, .042], [-1, 0, 0, 0, 0],
], {
  fuller: { yTop: .61, yBot: -.66, w: .18, d: .28, taper: .08, glow: true },
  creases: [.66, .36, .18, -.10, -.44, -.74],
  belt: .18 * 300,
  blades: [{ yTop: .36, yMid: .18, yBot: -.08, yTip: .12, zTip: 1.0, rootIn: .38, thick: 13, collarFrac: .38 }],
  shells: [{ yTop: .44, yMid: .16, yBot: -.34, zIn: .62, zOut: .96, xOff: .08, thick: .065, tipTop: .50, tipBot: -.42, col: 'hull3', ribStep: .26 }],
  ribs: { yTop: .56, yBot: -.60, step: 14, depth: .26, wFrac: .78, thick: 1.4 },
});
// Second Reading (C): low-swept heavy halberd monolith (1,100 × 384 × 178 m — 2.86:1, distinct low down-swept blades!)
const C_HEAVY = () => faceted(550, 192, 89, [
  [1, 0, 0, 0, 0], [.62, .08, .19, .037, .08], [.30, .18, .44, .083, .185], [-.06, .44, 1.0, .202, .42],
  [-.26, .26, .58, .12, .24], [-.52, .12, .28, .055, .12], [-.78, .045, .10, .021, .042], [-1, 0, 0, 0, 0],
], {
  fuller: { yTop: .59, yBot: -.68, w: .15, d: .28, taper: .08, glow: true },
  creases: [.62, .30, -.06, -.26, -.52, -.78],
  belt: -.06 * 550,
  blades: [{ yTop: .16, yMid: -.08, yBot: -.38, yTip: -.24, zTip: 1.0, rootIn: .40, thick: 18, collarFrac: .34 }],
  shells: [{ yTop: .42, yMid: .04, yBot: -.40, zIn: .62, zOut: .96, xOff: .08, thick: .065, tipTop: .48, tipBot: -.48, col: 'hull3', ribStep: .22 }],
  ribs: { yTop: .55, yBot: -.62, step: 18, depth: .26, wFrac: .76, thick: 2.2 },
});
// Joint Session (A): towering 2.97:1 predatory double-blade monolith (1,900 × 640 × 310 m) — dominant cross-blade + steeply swept, varied-length dark diagonal spikes!
const A_SHIP3 = () => faceted(950, 320, 155, [
  [1, 0, 0, 0, 0], [.64, .085, .18, .039, .076], [.32, .21, .45, .097, .189], [.10, .46, 1.0, .212, .42],
  [-.16, .28, .61, .129, .256], [-.46, .14, .30, .064, .126], [-.76, .05, .10, .023, .042], [-1, 0, 0, 0, 0],
], {
  fuller: { yTop: .63, yBot: -.70, w: .14, d: .28, taper: .08, glow: true },
  creases: [.64, .32, .10, -.16, -.46, -.76],
  belt: .10 * 950,
  blades: [{ yTop: .22, yMid: .02, yBot: -.24, yTip: -.02, zTip: 1.0, rootIn: .40, thick: 30, collarFrac: .34 }],
  // Distinct upper (shorter, steeper) and lower (longer, wider) dark recessed diagonal spikes with thick stepped roots
  diagSpikes: [
    { ys: [1], yRoot: .26, rootHalfY: .09, yTip: .62, zTip: .38, thick: 24 },
    { ys: [-1], yRoot: .18, rootHalfY: .10, yTip: .46, zTip: .54, thick: 24 },
  ],
  shells: [
    { yTop: .44, yMid: .12, yBot: -.38, zIn: .62, zOut: .96, xOff: .08, thick: .065, tipTop: .52, tipBot: -.48, col: 'hull3', ribStep: .18 },
    { yTop: .56, yMid: .34, yBot: -.12, zIn: .72, zOut: 1.02, xOff: .045, thick: .045, tipTop: .62, tipBot: -.20, col: 'hull', ribStep: .24 },
  ],
  ribs: { yTop: .58, yBot: -.64, step: 26, depth: .24, wFrac: .76, thick: 3.8 },
});
// Delegation (C): ultra-sleek razor-thin sweeping twin-blade dreadnought carrier (580 m tall × 1,926 m span × ~160 m deep = 3.32:1!) — ZERO spinning-top slab, ZERO stray seams!
const C_CARRIER = () => faceted(290, 963, 78, [
  [1, 0, 0, 0, 0], [.58, .06, .18, .028, .076], [.26, .20, .54, .092, .23], [.04, 1.0, 1.0, .44, .40],
  [-.14, .56, .66, .25, .28], [-.44, .18, .26, .082, .11], [-.74, .06, .08, .028, .034], [-1, 0, 0, 0, 0],
], {
  fuller: { yTop: .58, yBot: -.58, w: .042, d: .24, taper: .08, glow: true },
  creases: [.58, .26, .04, -.14, -.44, -.74],
  belt: .04 * 290,
  ribs: { yTop: .50, yBot: -.50, step: 20, depth: .26, wFrac: .74, thick: 2.2 },
});
export const stars = { ship1: A_SHIP1(), ship2: A_SHIP2(), ship3: A_SHIP3(), heavy: C_HEAVY(), carrier: C_CARRIER() };

// Shared Sovereign builder: Plenary — terrifyingly slender 5,200 m obsidian-steel blade monolith (1,092 m wide = 21% H, ~640 m deep = 12.3% H),
// acute needle apexes (< 10°), high sharp angular shoulders (ZERO crossguard!), hollow-ground concave blade, stepped outer armor sheaths, deep shadowed canyon with 44 m ribs.
export const plenarySword = (k) => {
  const C = sword(2600, 546, 252);
  const front = [
    // 12 main blade guns: central axial fuller + upper spire + 5 paired inner-facet blade batteries (strictly clear of outer shells!)
    gun([-1680, 0], [1160, 0], 20, 86, 'Center blade', { n: 16 }),
    gun([1540, 0], [2160, 0], 12, 42, 'Upper and lower blade', { n: 6 }),
    gun(innerAt(C, .30, 980), innerAt(C, .30, 440), 14, 64, 'Upper and lower blade', { n: 8 }),
    gun(innerAt(C, .34, 300), innerAt(C, .34, -280), 13, 58, 'Blade gun', { n: 8 }),
    gun(innerAt(C, .34, -420), innerAt(C, .34, -1000), 11, 50, 'Upper and lower blade', { n: 8 }),
    gun(innerAt(C, .34, -1140), innerAt(C, .34, -1660), 8.5, 38, 'Upper and lower blade', { n: 6 }),
    gun(innerAt(C, .72, 920), innerAt(C, .72, 340), 12, 54, 'Blade gun', { n: 6 }),
    // 6 paired missile cells strictly inside upper shoulder inner facets (12 total)
    { kind: 'cell', w: 6.0, deep: 34, taper: .14, row: row(6, (i) => { const y = 1480 - i * 74; return [innerAt(C, .52, y), innerAt(C, .52, y - 46)]; }) },
    // 16 front paired PD slits (8 definitions x 2 L/R x 2 barrels = 32 front PD barrels)
    pd(innerAt(C, .68, 1780), innerAt(C, .68, 1680), 4.6, 20, 2),
    pd(innerAt(C, .72, 1260), innerAt(C, .72, 1160), 5.0, 22, 2),
    pd(innerAt(C, .72, 180), innerAt(C, .72, 80), 5.0, 22, 2),
    pd(innerAt(C, .72, -160), innerAt(C, .72, -260), 4.8, 20, 2),
    pd(innerAt(C, .72, -520), innerAt(C, .72, -620), 4.6, 20, 2),
    pd(innerAt(C, .72, -880), innerAt(C, .72, -980), 4.4, 18, 2),
    pd(innerAt(C, .72, -1260), innerAt(C, .72, -1360), 4.0, 16, 2),
    pd(innerAt(C, .68, -1780), innerAt(C, .68, -1880), 3.6, 14, 2),
    // Crisp recessed architectural detail seams inside outer bevel terrace
    { kind: 'pane', a: innerAt(C, .56, 200), b: innerAt(C, .56, -860), w: 4.0, t: 7, n: 12 },
    { kind: 'pane', a: innerAt(C, .56, -1040), b: innerAt(C, .56, -1680), w: 3.2, t: 6, n: 8 },
    { kind: 'jet', w: 7, deep: 20, a: [2320, 26], b: [2420, 14] },
    { kind: 'jet', w: 7, deep: 20, a: [-2260, 26], b: [-2380, 14] },
  ];
  const back = [
    engine(innerAt(C, .32, 1140), innerAt(C, .32, 420), 12, 54, 620),
    engine(innerAt(C, .36, 280), innerAt(C, .36, -460), 12, 54, 660),
    engine(innerAt(C, .36, -600), innerAt(C, .36, -1480), 10, 48, 560),
    engine(innerAt(C, .70, 900), innerAt(C, .70, 300), 10, 48, 560),
    engine([1560, 28], [2080, 16], 8, 38, 420),
    // 4 rear paired PD slits (2 definitions x 2 L/R x 2 barrels = 8 rear PD -> 40 PD barrels total)
    pd(innerAt(C, .70, -60), innerAt(C, .70, -160), 4.8, 20, 2),
    pd(innerAt(C, .70, -960), innerAt(C, .70, -1060), 4.4, 18, 2),
    { kind: 'jet', w: 7, deep: 20, a: [2320, 26], b: [2420, 14] },
    { kind: 'jet', w: 7, deep: 20, a: [-2260, 26], b: [-2380, 14] },
  ];
  hull(k, C, 3.6, { front, back });
  // Seated solidly inside the slender ~640 m deep spine
  put(k, [['bridge', 'Mind core', 62, 780, 74], ['bridge', 'Second mind core', 58, 220, 66], ['reactor', 'Reactor', -66, 620, 82]]);
};

export const models = { A: {
  // Razor twin-dagger dart (320 × 52 × 28 m, ZERO bowling-pin bulge)
  ship1: ['Point of Order', 'Escort: one mind. Razor twin-dagger dart fused along a recessed obsidian spine, 320 m tall', (k) => {
    const C = stars.ship1, t = trim(C, .38);
    hull(k, C, .22, {
      front: [gun(-104, 104, 1.6, 6.2, 'Blade gun', { n: 10 }), ...t.jets],
      back: [engine(innerAt(C, .44, 112), innerAt(C, .44, 26), 1.1, 4.5, 36), engine(innerAt(C, .44, -26), innerAt(C, .44, -112), 1.1, 4.5, 36), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 3.0, 58, 4.5], ['reactor', 'Reactor', -3.8, -48, 4.5]]);
  }],
  // High-swept razor blade cruiser (600 × 196 × 106 m — 3.06:1, 4 blade guns + 4 PD, 0 blind)
  ship2: ['Casting Vote', 'Cruiser: three minds, 700 bodies. A tall predatory cruciform blade cruiser, 600 m tall', (k) => {
    const C = stars.ship2, t = trim(C, 1.1);
    hull(k, C, .72, {
      front: [
        gun(42, 198, 4.2, 22, 'Upper and lower blade', { mirrorY: 1 }),
        gun(innerAt(C, .38, 62), innerAt(C, .38, -62), 3.6, 16, 'Blade gun'),
        pd(innerAt(C, .54, 108), innerAt(C, .54, 80), 1.8, 8, 1),
        pd(innerAt(C, .44, -36), innerAt(C, .44, -64), 1.8, 8, 1),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 190), innerAt(C, .42, 66), 2.6, 13, 95, { mirrorY: 1 }),
        engine(innerAt(C, .42, 56), innerAt(C, .42, -56), 2.6, 11, 82),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 12, 32, 16], ['reactor', 'Reactor', -16, 10, 18]]);
  }],
  // Towering tiered double-blade monolith (1,900 × 640 × 310 m — 2.97:1, dominant cross-blade + varied-length steeped dark diagonal spikes, 9 blade guns + 16 cells + 20 PD, 0 blind)
  ship3: ['Joint Session', 'Capital ship: five minds, 4,000 bodies. A towering double-blade monolith, 1,900 m tall', (k) => {
    const C = stars.ship3, t = trim(C, 2.6);
    hull(k, C, 1.6, {
      front: [
        gun(-380, 380, 11, 62, 'Center blade', { n: 12 }),
        gun(450, 770, 7.0, 38, 'Upper and lower blade', { n: 6, mirrorY: 1 }),
        gun(innerAt(C, .34, 150), innerAt(C, .34, -150), 6.5, 32, 'Blade gun', { n: 6 }),
        gun(innerAt(C, .38, 220), innerAt(C, .38, 420), 6.0, 34, 'Blade gun', { n: 6, mirrorY: 1 }),
        { kind: 'cell', w: 4.2, deep: 20, mirrorY: 1, row: row(4, (i) => [innerAt(C, .52, 495 + i * 52), innerAt(C, .52, 530 + i * 52)]) },
        pd(innerAt(C, .70, 190), innerAt(C, .70, 130), 2.8, 15, 2, { mirrorY: 1 }),
        pd(innerAt(C, .70, 82), innerAt(C, .70, 26), 2.8, 15, 2, { mirrorY: 1 }),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 700), innerAt(C, .42, 260), 5.2, 28, 270, { mirrorY: 1 }),
        engine(innerAt(C, .42, 160), innerAt(C, .42, -160), 5.0, 22, 220),
        pd(innerAt(C, .70, 190), innerAt(C, .70, 130), 2.8, 15, 1, { mirrorY: 1 }),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 34, 120, 38], ['bridge', 'Second mind core', 34, -120, 36], ['reactor', 'Reactor', -42, 0, 44]]);
  }],
  ship4: ['Plenary', 'Sovereign: nine minds, 20,000 bodies. A razor-slender 5,200 m obsidian-steel blade monolith evoking a sword tip down', plenarySword],
}, C: {
  // Low-swept heavy halberd monolith (1,100 × 384 × 178 m — 2.86:1, 5 blade guns + 12 cells + 12 PD, 0 blind)
  ship1: ['Second Reading', 'Heavy cruiser: four minds, 1,500 bodies. A low-swept halberd blade cruiser, 1,100 m tall', (k) => {
    const C = stars.heavy, t = trim(C, 1.3);
    hull(k, C, .90, {
      front: [
        gun(-280, 280, 5.0, 32, 'Long blade', { n: 12 }),
        gun(320, 468, 3.8, 22, 'Upper and lower blade', { n: 6, mirrorY: 1 }),
        gun(innerAt(C, .36, 95), innerAt(C, .36, -95), 4.0, 18, 'Blade gun', { n: 6 }),
        { kind: 'cell', w: 2.6, deep: 13, mirrorY: 1, row: row(3, (i) => [innerAt(C, .54, 145 + i * 42), innerAt(C, .54, 174 + i * 42)]) },
        pd(innerAt(C, .70, 96), innerAt(C, .70, 62), 2.0, 10, 2, { mirrorY: 1 }),
        pd(innerAt(C, .72, 245), innerAt(C, .72, 212), 2.0, 10, 1, { mirrorY: 1 }),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 420), innerAt(C, .42, 130), 3.4, 16, 150, { mirrorY: 1 }),
        engine(innerAt(C, .42, 95), innerAt(C, .42, -95), 3.2, 14, 125),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 16, 56, 18], ['reactor', 'Reactor', -20, -24, 22]]);
  }],
  // Hyper-acute double-dagger splinter fighter (16 × 2.4 × 1.6 m)
  fighter1: ['Proxy', 'Fighter: one body of one mind. Hyper-acute twin-dagger splinter', (k) => {
    const C = kunai(8, 1.2, .80, { at: .42, atBot: -.26, botW: .66, mid: .24, dmid: .36, fuller: { yTop: .60, yBot: -.56, w: .18, d: .24, taper: .08, glow: true } }), t = trim(C, .035);
    hull(k, C, .018, { front: [gun(-4.4, 4.4, .10, .38, 'Blade gun', { n: 4 }), ...t.jets], back: [engine(innerAt(C, .44, 4.8), innerAt(C, .44, 1.0), .09, .26, 2.8), engine(innerAt(C, .44, -1.0), innerAt(C, .44, -4.8), .09, .26, 2.8), ...t.jets] });
    put(k, [['bridge', 'Mind core', .15, 1.4, .30], ['reactor', 'Reactor', -.2, -1.4, .30]]);
  }],
  // Razor twin-blade dreadnought carrier with shadowed horizontal launch canyons (12 galleries × 7 = 84 visible Proxy fighters)
  carrier1: ['Delegation', 'Carrier: six minds, 84 Proxy fighters. Deep shadowed launch canyons inside razor twin-blade sheaths', (k) => {
    const C = stars.carrier, t = trim(C, 2.0);
    const galleries = [32, 0, -32].map((y) => ({ kind: 'gallery', hold: 1, bare: 1, count: 7, a: [y, 110], b: [y, 490], w: 12.5, deep: 20, t: 1.6, taper: .02, n: 6, name: 'Fighter slits', load: (q) => proxy(q) }));
    hull(k, C, 1.2, {
      front: [
        gun(82, 200, 4.8, 20, 'Upper and lower blade', { n: 6 }),
        gun(-200, -82, 4.8, 20, 'Upper and lower blade', { n: 6 }),
        gun([0, 520], [0, 625], 4.6, 18, 'Blade gun', { n: 6 }),
        ...galleries,
        pd(innerAt(C, .34, 148), innerAt(C, .34, 118), 2.2, 10, 2),
        pd(innerAt(C, .34, -118), innerAt(C, .34, -148), 2.2, 10, 2),
        pd([22, 525], [22, 565], 2.2, 10, 2),
        pd([-22, 525], [-22, 565], 2.2, 10, 2),
        ...t.jets,
      ],
      back: [
        ...galleries,
        engine(innerAt(C, .42, 195), innerAt(C, .42, 82), 3.6, 14, 150),
        engine(innerAt(C, .42, -82), innerAt(C, .42, -195), 3.6, 14, 150),
        engine([0, 520], [0, 610], 3.8, 14, 150),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 14, 52, 20], ['bridge', 'Second mind core', 14, -52, 20], ['reactor', 'Reactor', -22, 0, 22]]);
  }],
} };

// ---- what the shared files need for this fleet. Until they have it, dress(group) adds it from outside
// The skin of a ship is darker brushed silver (the Administrator, 2026-12-26..2027-01-01). Stations and colonies keep black glass (glass: true).
// SILVER: cold high-contrast obsidian-gunmetal to brushed titanium-silver (dark troughs, crisp razor specular glint, vertical brushed grain, ZERO warm peach bands).
const ship = { blocks: ['136.', '34.', '8.5', '1.7'], tall: '3.47', unit: '1.', rib: '26.', rough: '.24', lean: '.012', threads: '.26', mirror: '.96', step: '.16', fade: '5.,60.', place: '', lit: '', glint: 'vec3(0.)' };
const GLASS = `vec3 sky=vec3(.40,.57,.66)*up*up*1.9+vec3(.50,.60,.66)*hz*(.12+.88*smoothstep(-.35,.95,W.x+W.z*.55))+vec3(.42,.22,.12)*smoothstep(.1,-.9,W.y)*.16+vec3(.012,.02,.025);`;
const SILVER = `vec3 K=normalize(W+(T*q0.x+B*(q0.y-(uLo.y+m*.5)*B.y))/m*1.08+T*tilt.x+B*tilt.y);float hh=K.y,gs=max(dot(K,normalize(vec3(-.48,.76,.44))),0.),gs2=max(dot(K,normalize(vec3(.62,-.18,-.76))),0.),br=(texture(uN,vec3(q0.x*22.0/m,q0.y*.16/m,.3)).r-.5)*.16,h1=(hh-.14)*3.4,h2=(hh+.42)*3.0;
 vec3 sky=vec3(.022,.026,.032)+vec3(.80,.84,.89)*(.60*exp(-h1*h1)+.48*smoothstep(.10,.96,hh)*smoothstep(-.5,.95,K.z*.55-K.x*.55)+.72*pow(gs,12.)+.40*pow(gs2,16.))+vec3(.38,.42,.47)*.28*exp(-h2*h2);sky*=1.+br*1.8;sky=sky/(vec3(1.)+sky*.50)*.52*vec3(.96,.98,1.00);`;
const mineral = (o) => `if(face){vec3 E=normalize(vE),N=normalize(vON);float c=clamp(abs(dot(N,E)),0.,1.),m=uSz.y,mm=m*${o.unit},hy=(vO.y-uLo.y)/m-.5;vec3 T=abs(N.y)>.98?vec3(0.,0.,1.):normalize(cross(vec3(0.,1.,0.),N)),B=cross(N,T);vec2 q0=vec2(dot(vO,T),dot(vO,B)),tilt=vec2(0.);${o.place}q0*=${o.unit};vec3 light=vec3(0.);float jo=0.,tone=0.;
 float pj=max(length(vec2(dFdx(q0.x),dFdy(q0.x))),length(vec2(dFdx(q0.y),dFdy(q0.y))));
 if(cell<2.5)for(int i=0;i<4;i++){float S=i==0?${o.blocks[0]}:i==1?${o.blocks[1]}:i==2?${o.blocks[2]}:${o.blocks[3]};if(i==0&&mm<2200.)continue;float see=i<2?smoothstep(${o.fade},S/pj):smoothstep(5.,24.,S/pj);if(see<=0.)continue;float fi=float(i);float has=i==0||i==1&&mm<2200.?1.:i==1?step(.62,h12(floor(q0/vec2(${o.blocks[0]},${o.blocks[0]}*${o.tall}))+uSeed)):step(i==2?.70:.82,h12(floor(q0/vec2(${o.blocks[1]},${o.blocks[1]}*${o.tall}))+fi*5.+uSeed));if(has<=0.)continue;float col=floor(q0.x/S);vec2 g=vec2(q0.x/S,q0.y/(S*${o.tall})+h12(vec2(col+311.,fi+uSeed))*7.),id=vec2(col,floor(g.y)),e=min(fract(g),1.-fract(g))*vec2(S,S*${o.tall});
  float h=h12(id+fi*13.+uSeed),w=S*(i==3?.012:i==2?.007:.005),k=min(1.,w*1.4/pj+.10);vec2 l=1.-smoothstep(vec2(w*.5),vec2(w*.5+pj),e);${o.lit}jo=max(jo,max(l.x,l.y)*see*k*(i<2?.9:.55));tilt+=(fract(h*vec2(37.31,91.77))-.5)*see*(i<2?${o.lean}:.004);tone+=(h-.5)*see*(i<2?.16:.05);}
 float r0=min(mm*.010,7.)/${o.unit},r1=min(mm*.034,26.)/${o.unit},dc=1./(c+.28);vec3 d1=vO-E*r0*dc,d2=vO-E*r1*dc,p=vO/m;float f=fbm(d2/m*vec3(5.,1.3,5.)+uSeed),g=texture(uN,(d1/m*vec3(17.,3.1,17.)+f*2.2+3.)/12.).b*1.12,s=vn(p*vec3(3.2,1.1,3.2)*1.7+7.)*.8+.1,v=smoothstep(.035,0.,abs(g-.5))*smoothstep(.47,.64,f);
 float R=mm<90.?2.6:${o.rib},pr=pj/R,ri=0.;if(cell<2.5&&pr<.35){float u=abs(fract(dot(d2,T)*${o.unit}/R)-.5);ri=(1.-smoothstep(.0,.10+pr*1.4,u))*smoothstep(.35,.08,pr)*smoothstep(.2,.85,c)*smoothstep(.34,.70,f);}
 gA=${o.glass ? 'mix(vec3(.010,.013,.0155),vec3(.052,.060,.064),f*f)*(1.+tone*.5)' : 'vColor.rgb*.60*(1.+tone*.16)'}*(cell>1.5?${o.glass ? '.84' : '.72'}:1.);gA*=1.-${o.glass ? '.72' : '.80'}*jo;gR=clamp(${o.rough}+.09*(s-.35)+.04*tone,.14,.85);gM=${o.glass ? '.12' : '.95'};gB=${o.glint};gOcc=mix(gOcc,1.,${o.glass ? '.55' : '.65'});
 vec3 Vv=normalize(vViewPosition),Rf=reflect(-Vv,normalize(vNormal)),W=(vec4(Rf,0.)*viewMatrix).xyz;W=normalize(W+T*tilt.x+B*tilt.y+vec3((s-.5)*.08,hy*.20+(f-.5)*.06,(g-.5)*.03));float fr=${o.glass ? '.10+.90*pow(max(0.,1.-c),4.)' : '.36+.64*pow(max(0.,1.-c),3.2)'},h0=(W.y-.06)*4.8,hz=exp(-h0*h0),up=smoothstep(-.05,1.,W.y);
 ${o.glass ? GLASS : SILVER}
 if(cell>2.5){gA=${o.glass ? 'vec3(.62,.67,.70)' : 'vec3(.64,.68,.73)'};gR=${o.glass ? '.22' : '.16'};gM=1.;gE+=sky*(${o.glass ? '.45+.95*hz' : '.90+1.40*hz'})+${o.glass ? 'vec3(1.,.30,.09)*uHeat*uHeat*(.7+.6*f)*1.6' : 'vec3(.16,.18,.21)*pow(max(0.,1.-c),2.0)'};}
 else{gE+=sky*fr*(1.-${o.glass ? '.8' : '.68'}*jo)*(1.+tone*${o.step})*${o.mirror}${o.glass ? `+vec3(.075,.115,.125)*v*${o.threads}+vec3(.020,.031,.036)*ri` : ''}+light+${o.glass ? 'vec3(1.,.28,.09)*uHeat*uHeat*(jo*.55+pow(max(0.,f),3.)*.12)' : 'vec3(.32,.68,1.)*uHeat*uHeat*(jo*.45+pow(max(0.,f),3.)*.12)'};}}`;
const WAVE = 1.4;
const faces = (src, o) => src.replace('uniform vec3 uRim;', 'uniform vec3 uRim;uniform float uHeat;varying vec3 vE;').replace('float det=vMat.w;', 'float det=vMat.w;bool face=det>9.;float cell=det-10.;if(face)det=0.;').replace(' if(vMat.z>0.){gE+=', mineral({ ...ship, ...o }) + '\n if(vMat.z>0.){gE+=');
// on: { key, uniforms, head, ...what `mineral` takes } for a hull that is not a ship
export function dress(THREE, G, on = {}) { const heat = { value: 0 }, done = new Set(), L = G.userData, u = L.info?.fine; if (u) on = { ...on, key: `${on.key || ''}-fine${u}`, lit: (on.lit || '') + seats(u) }; L.shard = shardForm; const skin = () => { G.traverse((o) => one(o.material)); for (const p of L.parts || []) one(p.home?.mat); }, one = (m) => { if (!m?.userData?.u || done.has(m)) return; done.add(m); const was = m.onBeforeCompile; m.onBeforeCompile = (s) => { was(s); s.uniforms.uHeat = heat; Object.assign(s.uniforms, on.uniforms); s.vertexShader = s.vertexShader.replace('varying vec4 vMat;', 'varying vec4 vMat;varying vec3 vE;').replace('vON=normal;', 'vON=normal;\n#ifdef USE_INSTANCING\nvE=(inverse(modelViewMatrix*instanceMatrix)*vec4(0.,0.,0.,1.)).xyz-position;\n#else\nvE=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position;\n#endif\n'); s.fragmentShader = faces(s.fragmentShader, on).replace('uniform float uHeat;', 'uniform float uHeat;' + (on.head || '')); }; m.customProgramCacheKey = () => 'burn-cng9' + (on.key || ''); m.needsUpdate = true; }; skin();
  const list = G.userData.info?.slits; let jet = null, tied = false, hot = null; for (const f of ['arm', 'step']) { const was = L[f]; if (was) L[f] = (...a) => { const v = was(...a); if (f === 'arm' || L.sim?.hits) { skin(); if (jet && !tied) tied = bind(THREE, jet, list, L); hot ??= shards(THREE, G); if (hot && L.sim) hot.value = Math.exp(-max(0, L.sim.t - (L.sim.struck ?? -99)) / 3.5); } return v; }; } // the damage model makes new materials: at arm() and when a piece breaks off
  if (list) { G.add(jet = drive(THREE, list)); tied = bind(THREE, jet, list, L); } L.heat = (v) => { heat.value = v; if (jet) jet.material.uniforms.uH.value = v; }; // the weapon slits: a long slit is a row of leaves in pairs, and it opens from its middle to both points (WAVE: how late the last pair starts); and "Weapons out" opens all of them. A shot opens only its own: Mouth.open(0 to 1). L.slits says that no part comes out, so nobody must wait for the others
  if (L.mouths?.length && L.lid && !L.slits) { const one = L.lid, step = L.step, want = new Map(), rows = new Map((L.info.waves || []).flatMap((w) => w.map(([i]) => [i, w]))), late = new Map((L.info.waves || []).flat()), row = (i) => rows.get(i)?.map(([j]) => j) || [i], all = [...new Set(L.mouths.filter((m) => m.lid != null).flatMap((m) => row(m.lid)))]; let last = 0; const put = (i) => { const e = max(want.get(i) || 0, last), d = late.get(i) || 0, x = Math.min(1, max(0, e * (1 + WAVE) - d * WAVE)); one(i, x * x * (3 - 2 * x)); }; L.slits = L.hides = true; if (L.info.fighters) L.kit = [`${L.info.fighters} fighters`, ...(L.kit || [])]; L.lid = (i, e) => { for (const j of row(i)) { want.set(j, e); put(j); } }; L.step = (...a) => { const v = step(...a), e = L.st.open; if (e !== last || a[2]) { last = e; all.forEach(put); } return v; }; }
  L.step?.(0, false, true); return { heat, jet }; } // the step gives an armed hull its first pose
// the exhaust: one sleek cold icy-blue/white slit sheet anchored flush inside each rear emitter slit (ZERO fuzzy peach haze, ZERO horizontal comb lines).
export function drive(THREE, list) { const P = [], T = [], I = [], m = 6; list.forEach(({ p, d }, j) => { const n = p.length - 1, dShort = d.clone().multiplyScalar(.36), at = (i) => { for (let q = 0; q <= m; q++) { const x = q / m, c = p[n >> 1], v = p[i].clone().addScaledVector(dShort, x); v.lerp(c.clone().addScaledVector(dShort, x), x * .24); P.push(v.x, v.y, v.z); T.push(x, i / n + j * 2); } }; for (let i = 0; i < n; i++) { const o = P.length / 3; at(i); at(i + 1); for (let q = 0; q < m; q++) I.push(o + q, o + q + m + 1, o + q + 1, o + q + 1, o + q + m + 1, o + q + m + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  const w = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uG: { value: 1 }, uH: { value: 0 }, ...skinOff() }, vertexShader: SKIN + 'varying vec2 vU;varying float vF,vOn;void main(){skin();vOn=kL;vU=uv;vF=abs(normalize((inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(skinP(position),1.);}', fragmentShader: 'varying vec2 vU;varying float vF,vOn;uniform float uG,uH;void main(){float x=clamp(vU.x,0.,1.),y=fract(vU.y*.5)*2.,e=smoothstep(0.,.22,y)*smoothstep(1.,.78,y),a=(exp(-x*20.)*1.05+exp(-x*(5.8-1.8*uH))*(.08+.14*uH))*(1.-x)*e*uG*vOn*smoothstep(.12,.30,vF);gl_FragColor=vec4(mix(vec3(.50,.68,.84),vec3(.92,.96,1.),exp(-x*4.4))*a,1.);}' })); w.renderOrder = 2; w.frustumCulled = false; return w; }
function bind(THREE, jet, list, L) { const hull = (L.parts || []).filter((p) => p.geo?.attributes.cid), u = hull.flatMap((p) => (p.mesh || []).map((x) => x.material?.userData.u)).find((q) => q?.uCell?.value); if (!u) return false; Object.assign(jet.material.uniforms, { uSkin: u.uSkin, uCell: u.uCell, uPiece: u.uPiece });
  const m = jet.geometry.attributes.position.count / list.reduce((s, q) => s + q.p.length - 1, 0), id = []; for (const { p } of list) for (let i = 0; i + 1 < p.length; i++) { const x = (p[i].x + p[i + 1].x) / 2, y = (p[i].y + p[i + 1].y) / 2, z = (p[i].z + p[i + 1].z) / 2; let best = Infinity, c = 0; for (const { geo } of hull) { const a = geo.attributes.position.array, ids = geo.attributes.cid.array; for (let j = 0; j < a.length; j += 9) { const d = (a[j] - x) ** 2 + (a[j + 1] - y) ** 2 + (a[j + 2] - z) ** 2; if (d < best) { best = d; c = ids[j / 3]; } } } for (let j = 0; j < m; j++) id.push(c); }
  jet.geometry.setAttribute('cid', new THREE.Float32BufferAttribute(id, 1)); return true; }
// the debris: long sharp pieces of the silver hull. The edge of each piece is hot after a hit and gets cold in some seconds. Each sixth piece is a bronze rod from the inside. The damage model has one pool of loose plates for each ship (boxes, effects() in yard.js); this gives the pool of this ship another form and another surface, so the draw calls stay the same
// the form of one piece: corners, and 1 for each corner on the rim. The effects of a fight (Scrap in fx-core.js) take it too
const shardForm = () => { const O = [[-1.35, 0, .34], [-.75, 0, .20], [-.35, 0, .44], [2.3, 0, -.22], [-.2, 0, -.30], [-1.05, 0, -.16]], P = [], E = []; for (const y of [.13, -.09]) O.forEach((a, i) => { const b = O[(i + 1) % O.length], c = [-.25, y, .06]; for (const v of y > 0 ? [a, b, c] : [b, a, c]) { P.push(...v); E.push(v === c ? 0 : 1); } }); return { P, E }; };
let splinter = null; function shards(THREE, G) { const pool = G.children.find((o) => o.isInstancedMesh && o.geometry.type === 'BoxGeometry'); if (!pool) return null;
  if (!splinter) { const { P, E } = shardForm(); splinter = new THREE.BufferGeometry(); splinter.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); splinter.setAttribute('rim', new THREE.Float32BufferAttribute(E, 1)); splinter.computeVertexNormals(); }
  const hot = { value: 0 }, m = new THREE.MeshStandardMaterial({ color: '#6a6e73', roughness: .3, metalness: .95, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uHot = hot;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rim;varying float vRim,vRod;varying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRim=rim;vRod=step(4.5,mod(float(gl_InstanceID),6.));if(vRod>.5)transformed=vec3(position.x*.6,position.y*.9,position.z*.2);vUp=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHot;varying float vRim,vRod;varying vec3 vUp;').replace('#include <color_fragment>', '#include <color_fragment>\nif(vRod>.5)diffuseColor.rgb=vec3(.40,.26,.15);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat up=clamp(vUp.y*(gl_FrontFacing?.5:-.5)+.5,0.,1.);totalEmissiveRadiance+=vec3(.13,.137,.145)*up*up*(1.-vRod)+vec3(1.,.30,.07)*uHot*(pow(vRim,7.)*3.2+vRod*.35);'); };
  m.customProgramCacheKey = () => 'cng-shards'; pool.material.dispose(); pool.geometry = splinter; pool.material = m; return hot; }
// the charge: light runs from the border of the mouth to the tip of the gun and gathers there. at: the tip, R: size of the mouth, rim: places it comes from. Give t from 0 (start) to 1 (the shot)
export function charge(THREE, at, R, rim, t = .8) { const G = new THREE.Group(), add = (g, f, u) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: t } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform float uT;' + f })); m.renderOrder = 4; m.frustumCulled = false; G.add(m); return m; };
  const core = add(new THREE.PlaneGeometry(R * 1.5, R * 3), 'void main(){vec2 q=abs(vU-.5)*2.;float d=q.x+q.y,a=exp(-d*7.)*2.2*uT+smoothstep(.13*uT,.07*uT,d)*3.+exp(-q.x*42.)*exp(-q.y*4.)*uT;a*=smoothstep(1.,.6,d);gl_FragColor=vec4(vec3(1.,.86,.62)*a,1.);}'); core.position.copy(at); core.onBeforeRender = (r, s, c) => { core.quaternion.copy(G.parent ? G.parent.getWorldQuaternion(new THREE.Quaternion()).invert() : new THREE.Quaternion()).multiply(c.quaternion); core.updateMatrixWorld(); };
  const P = [], T = []; for (const p of rim) { const d = at.clone().sub(p), n = new THREE.Vector3(1, 0, 0).cross(d).normalize().multiplyScalar(R * .012), a = p.clone().lerp(at, .06), z = at; for (const [q, e, u] of [[a, 1, 0], [a, -1, 0], [z, 0, 1]]) { P.push(q.x + n.x * e, q.y + n.y * e, q.z + n.z * e); T.push(u, e * .5 + .5); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); add(g, 'void main(){gl_FragColor=vec4(vec3(1.,.84,.58)*(.06+vU.x*vU.x*1.1)*uT,1.);}');
  const l = new THREE.PointLight('#ffe0ac', R * R * 13 * t, 0, 2); l.position.copy(at).x += R * .12; G.add(l); return G; }