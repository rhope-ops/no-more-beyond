// The Congress. Minds that left the flesh and drive many bodies. Their ships stand: the long axis is upright, and the ship flies with a point or an edge forward. The engineering starts at three facts:
// 1. No crew, so there is no deck, no window and no door for people. The hull is one closed star of mineral metal, and the minds are in it. 2. All that must open, opens along the lines of the star: the front edge is the mouth of the gun, and the missiles and the fighters stand behind short slits.
// 3. The drive is a set of thin slits in the back of the points, and the back faces shed the heat: they glow dull when the ship works hard.
import { SKIN, skinOff } from './skin.js'; import { seats } from './draft-glass.js';
import { M, CER, DK, COP, BD } from './hull-cng.js';
import { star, kunai, sword, radiantStar, faceted, innerAt, hull, mini, proxy, trim, up, side, on, engine, row, put } from './star-cng.js';
export const pal = { arms: 'cng', hull: '#68737b', hullChamfer: '#748088', hull3: '#4c555d', bayBack: '#e2a35a', ember: '#e07a32', hull2: '#464e54', dark: '#0d1014', trim: '#8a6a4a', rad: '#242628', tank: '#747a7f', truss: '#3f4347', window: '#c9c4b4', engine: '#a8d4ff', fold: '#ffae5c', beacon: '#c9c4b4', lens: '#14191e', hot: '#3a2a20', cop: '#a98156', cer: '#20242a', cer2: '#15191e', rim: '#8d9398', edge: '#a8b4bd', body: '#666b6f', body2: '#24272a' };
export const look = { wear: .01, haz: '#4d5054', iri: '#1a1e22', plume: '#fff0d2', panel: 9 };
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

// ---- the Congress hulls: multi-bevel sculpted faceted diamonds and twin-kunai evolving into architectural star-diamonds, culminating in Plenary (a monumental elongated narrow-top/narrow-bottom diamond evoking a sword tip-down). Seamless, symmetrical, darker brushed silver.
const gun = (a, b, w, deep, name, more) => ({ kind: 'gun', a: Array.isArray(a) ? a : [a, 0], b: Array.isArray(b) ? b : [b, 0], w, deep, name, ...more });
const pd = (a, b, w, deep, barrels = 2, more) => ({ kind: 'pd', a, b, w, deep, barrels, ...more });
export const langs = { O: ['The Diamond', 'Sculpted multi-bevel kunai-diamonds and star-gems, culminating in the elongated diamond Sovereign. Nobody sees a door until it opens.'], A: ['The Star', 'Sculpted multi-bevel kunai and star-diamonds, culminating in the elongated diamond Sovereign. Nobody sees a door until it opens.'], C: ['The Star', 'More ships of the same family.'] };

// Shared faceted hull curves for Set A / C (stations also exported as `stars` for station-cng.js compatibility)
const A_SHIP1 = () => kunai(160, 52, 28, { at: .52, mid: .46, dmid: .58 });
const A_SHIP2 = () => radiantStar(300, 210, 108, [[1, 0], [.28, .28], [0, 1]], { t1: .48, d1: .76, t2: .76, d2: .38 });
const C_HEAVY = () => radiantStar(550, 340, 152, [[1, 0], [.22, .22], [0, 1]], { t1: .46, d1: .74, t2: .74, d2: .36 });
const A_SHIP3 = () => radiantStar(950, 640, 360, [[1, 0], [.30, .15], [.54, .60], [.16, .30], [0, 1]], { t1: .44, d1: .74, t2: .74, d2: .36 });
const C_CARRIER = () => faceted(540, 963, 280, [
  [1, 0, 0, 0, 0], [.64, .18, .36, .11, .22], [.36, .52, .78, .35, .52], [.16, .86, .95, .62, .67],
  [0, 1.0, 1.0, .72, .70], [-.16, .86, .95, .62, .67], [-.36, .52, .78, .35, .52], [-.64, .18, .36, .11, .22], [-1, 0, 0, 0, 0],
], {
  fuller: { yTop: .52, yBot: -.52, w: .042, d: .16, taper: .09, glow: true },
  creases: [.64, .36, .16, 0, -.16, -.36, -.64],
  belt: 0,
});
export const stars = { ship1: A_SHIP1(), ship2: A_SHIP2(), ship3: A_SHIP3(), heavy: C_HEAVY(), carrier: C_CARRIER() };

// Shared Sovereign builder: Plenary — monumental elongated vertical faceted diamond (5,200 m tall, 1,680 m wide, 1,040 m deep),
// narrower on top and bottom with bevelled upper-mid shoulders and recessed axial fuller evoking a sword tip-down (ZERO crossguard/hilt/pommel).
export const plenarySword = (k) => {
  const C = sword(2600, 840, 520);
  const front = [
    // 12 main blade guns: central axial fuller + upper spire + 5 paired inner-facet blade batteries parallel to the bevel ridge
    gun([-1680, 0], [1160, 0], 28, 170, 'Center blade', { n: 16 }),
    gun([1540, 0], [2160, 0], 18, 86, 'Upper and lower blade', { n: 6 }),
    gun(innerAt(C, .34, 960), innerAt(C, .34, 440), 18, 128, 'Upper and lower blade', { n: 8 }),
    gun(innerAt(C, .40, 300), innerAt(C, .40, -280), 18, 128, 'Blade gun', { n: 8 }),
    gun(innerAt(C, .40, -420), innerAt(C, .40, -1000), 16, 112, 'Upper and lower blade', { n: 8 }),
    gun(innerAt(C, .40, -1140), innerAt(C, .40, -1660), 14, 90, 'Upper and lower blade', { n: 6 }),
    gun(innerAt(C, .76, 860), innerAt(C, .76, 300), 16, 108, 'Blade gun', { n: 6 }),
    // 6 paired missile cells strictly inside the upper shoulder inner facets (crisp narrow slits, zero oval smudge)
    { kind: 'cell', w: 7.5, deep: 56, taper: .14, row: row(6, (i) => { const y = 1480 - i * 74; return [innerAt(C, .54, y), innerAt(C, .54, y - 46)]; }) },
    // 16 front paired PD slits (8 definitions x 2 L/R = 16 slits x 2 barrels = 32 front PD barrels)
    pd(innerAt(C, .76, 1780), innerAt(C, .76, 1680), 6.5, 34, 2),
    pd(innerAt(C, .80, 1240), innerAt(C, .80, 1140), 6.5, 34, 2),
    pd(innerAt(C, .80, 180), innerAt(C, .80, 80), 6.5, 34, 2),
    pd(innerAt(C, .80, -160), innerAt(C, .80, -260), 6.5, 34, 2),
    pd(innerAt(C, .80, -520), innerAt(C, .80, -620), 6.5, 34, 2),
    pd(innerAt(C, .80, -880), innerAt(C, .80, -980), 6.5, 34, 2),
    pd(innerAt(C, .80, -1260), innerAt(C, .80, -1360), 6.5, 34, 2),
    pd(innerAt(C, .76, -1780), innerAt(C, .76, -1880), 6.5, 34, 2),
    // Recessed architectural detail slits along the outer bevel terrace
    { kind: 'pane', a: innerAt(C, .56, 200), b: innerAt(C, .56, -860), w: 5.5, t: 9, n: 12 },
    { kind: 'pane', a: innerAt(C, .56, -1040), b: innerAt(C, .56, -1680), w: 4.5, t: 8, n: 8 },
    { kind: 'jet', w: 10, deep: 30, a: [2320, 42], b: [2420, 22] },
    { kind: 'jet', w: 10, deep: 30, a: [-2260, 42], b: [-2380, 22] },
  ];
  const back = [
    // Matching parallel drive slits in the -X inner facets
    engine(innerAt(C, .36, 1140), innerAt(C, .36, 420), 16, 108, 1020),
    engine(innerAt(C, .42, 280), innerAt(C, .42, -460), 16, 108, 1080),
    engine(innerAt(C, .42, -600), innerAt(C, .42, -1480), 14, 96, 980),
    engine(innerAt(C, .74, 860), innerAt(C, .74, 260), 14, 96, 960),
    engine([1560, 48], [2080, 26], 11, 74, 720),
    // 4 rear paired PD slits (2 definitions x 2 L/R = 4 slits x 2 barrels = 8 rear PD -> 40 PD barrels total)
    pd(innerAt(C, .78, -60), innerAt(C, .78, -160), 6.5, 34, 2),
    pd(innerAt(C, .78, -960), innerAt(C, .78, -1060), 6.5, 34, 2),
    { kind: 'jet', w: 10, deep: 30, a: [2320, 42], b: [2420, 22] },
    { kind: 'jet', w: 10, deep: 30, a: [-2260, 42], b: [-2380, 22] },
  ];
  hull(k, C, 4.2, { front, back });
  // Internal glowing structural core ribs visible deep inside Plenary's central axial fuller
  for (let y = -1560; y <= 1040; y += 260) {
    const xF = C.X(y, 0) + 10;
    k.strut([xF, y, -16], [xF, y, 16], 3.2, 'cop', COP, 4);
  }
  put(k, [['bridge', 'Mind core', 110, 720, 150], ['bridge', 'Second mind core', 110, 40, 140], ['reactor', 'Reactor', -120, 560, 165]]);
};

export const models = { A: {
  // Sculpted twin-kunai with broad continuous chamfered diamond waist (320 m tall)
  ship1: ['Point of Order', 'Escort: one mind. Sculpted twin kunai joined by a chamfered spine, 320 m tall', (k) => {
    const C = stars.ship1, t = trim(C, .55);
    hull(k, C, .28, {
      front: [gun(-104, 104, 2.4, 11, 'Blade gun', { n: 10 }), ...t.jets],
      back: [engine(innerAt(C, .46, 112), innerAt(C, .46, 26), 1.6, 8, 62), engine(innerAt(C, .46, -26), innerAt(C, .46, -112), 1.6, 8, 62), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 6, 46, 9], ['reactor', 'Reactor', -8, -46, 9]]);
  }],
  // Sculpted radiating 4-point star-diamond cruiser (600 m tall, 4 blade guns + 4 PD, 0 blind guns)
  ship2: ['Casting Vote', 'Cruiser: three minds, 700 bodies. A sculpted four-point star-diamond cruiser, 600 m tall', (k) => {
    const C = stars.ship2, t = trim(C, 1.5);
    hull(k, C, .85, {
      front: [
        gun(42, 206, 6.2, 42, 'Upper and lower blade'),
        gun([0, 48], [0, 152], 5.2, 34, 'Blade gun'),
        pd([82, 38], [108, 38], 2.2, 12, 1),
        ...t.jets,
      ],
      back: [
        engine(up(C, .34, 72), up(C, .34, 218), 3.6, 20, 155),
        engine(side(C, .46, 62), side(C, .46, 162), 3.4, 20, 130),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 24, 18, 28], ['reactor', 'Reactor', -32, 0, 32]]);
  }],
  // Sculpted radiating 8-point double-star capital (1,900 m tall, 9 blade guns + cells + 20 PD, 0 blind guns)
  ship3: ['Joint Session', 'Capital ship: five minds, 4,000 bodies. A sculpted eight-point radiating double-star, 1,900 m tall', (k) => {
    const C = stars.ship3, t = trim(C, 3.6), d = C.Q[2];
    hull(k, C, 2.0, {
      front: [
        gun(-380, 380, 16, 120, 'Center blade', { n: 12 }),
        gun(460, 770, 10, 72, 'Upper and lower blade', { n: 6 }),
        gun([0, 210], [0, 495], 10, 68, 'Blade gun', { n: 6 }),
        gun([d[0] * .34, d[1] * .34], [d[0] * .76, d[1] * .76], 8.5, 56, 'Blade gun', { n: 6 }),
        { kind: 'cell', w: 6, deep: 34, row: row(4, (i) => [up(C, .42, 310 + i * 62), up(C, .42, 352 + i * 62)]) },
        pd([155, 62], [215, 62], 4.0, 22, 2),
        pd([55, 195], [55, 255], 4.0, 22, 2),
        ...t.jets,
      ],
      back: [
        engine(up(C, .44, 290), up(C, .44, 710), 7, 48, 420),
        engine(side(C, .46, 190), side(C, .46, 480), 7.5, 44, 360),
        engine([d[0] * .34, d[1] * .34], [d[0] * .78, d[1] * .78], 7.5, 44, 360),
        pd([155, 62], [215, 62], 4.0, 22, 1),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 70, 170, 56], ['bridge', 'Second mind core', 70, -170, 56], ['reactor', 'Reactor', -95, 0, 72]]);
  }],
  ship4: ['Plenary', 'Sovereign: nine minds, 20,000 bodies. A monumental elongated faceted diamond evoking a sword tip down, 5,200 m tall', plenarySword],
}, C: {
  // Sculpted radiating 4-point heavy cruiser (1,100 m tall, 5 blade guns + cells + 12 PD, 0 blind guns)
  ship1: ['Second Reading', 'Heavy cruiser: four minds, 1,500 bodies. A sculpted four-point radiating star cruiser, 1,100 m tall', (k) => {
    const C = stars.heavy, t = trim(C, 1.7);
    hull(k, C, 1.1, {
      front: [
        gun(-280, 280, 7.2, 60, 'Long blade', { n: 12 }),
        gun(320, 468, 5.4, 42, 'Upper and lower blade', { n: 6 }),
        gun([0, 98], [0, 260], 5.6, 40, 'Blade gun', { n: 6 }),
        { kind: 'cell', w: 3.6, deep: 22, row: row(3, (i) => [side(C, .46, 74 + i * 44), side(C, .46, 104 + i * 44)]) },
        pd([126, 40], [166, 40], 2.8, 16, 2),
        pd([34, 146], [34, 186], 2.8, 16, 1),
        ...t.jets,
      ],
      back: [
        engine(up(C, .46, 140), up(C, .46, 430), 4.6, 28, 230),
        engine(side(C, .46, 86), side(C, .46, 255), 4.8, 26, 190),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 26, 60, 24], ['reactor', 'Reactor', -38, -28, 28]]);
  }],
  // Sculpted twin-kunai fighter (16 m)
  fighter1: ['Proxy', 'Fighter: one body of one mind. Sculpted twin kunai with a chamfered waist', (k) => {
    const C = kunai(8, 2.6, 1.8, { at: .44, grip: .14, mid: .54, dmid: .64, fuller: { yTop: .56, yBot: -.56, w: .12, d: .18, taper: .10, glow: true } }), t = trim(C, .05);
    hull(k, C, .022, { front: [gun(-4.4, 4.4, .16, .7, 'Blade gun', { n: 4 }), t.jets[0]], back: [engine(innerAt(C, .45, 4.8), innerAt(C, .45, 1.0), .13, .45, 4.6), engine(innerAt(C, .45, -1.0), innerAt(C, .45, -4.8), .13, .45, 4.6)] });
    put(k, [['bridge', 'Mind core', .3, 1.2, .5], ['reactor', 'Reactor', -.4, -1.2, .5]]);
  }],
  // Broad faceted diamond-wing carrier with 12 horizontal lit launch galleries (6 front + 6 back x 7 = 84 visible Proxy fighters)
  carrier1: ['Delegation', 'Carrier: six minds, 84 Proxy fighters. Lit recessed launch galleries along broad diamond aprons', (k) => {
    const C = stars.carrier, t = trim(C, 3.0);
    const galleries = [74, 0, -74].map((y) => ({ kind: 'gallery', hold: 1, bare: 1, count: 7, a: [y, 82], b: [y, 500], w: 22, deep: 42, t: 2.2, taper: .04, n: 6, name: 'Fighter slits', load: (q) => proxy(q) }));
    hull(k, C, 1.6, {
      front: [
        gun(190, 425, 9.5, 68, 'Upper and lower blade', { n: 6 }),
        gun(-425, -190, 9.5, 68, 'Upper and lower blade', { n: 6 }),
        gun([0, 565], [0, 815], 9.0, 60, 'Blade gun', { n: 6 }),
        ...galleries,
        pd(innerAt(C, .66, 265), innerAt(C, .66, 205), 4.0, 20, 2),
        pd(innerAt(C, .66, -205), innerAt(C, .66, -265), 4.0, 20, 2),
        pd([56, 600], [56, 655], 4.0, 20, 2),
        pd([-56, 600], [-56, 655], 4.0, 20, 2),
        ...t.jets,
      ],
      back: [
        ...galleries,
        engine(innerAt(C, .46, 405), innerAt(C, .46, 185), 6.5, 38, 320),
        engine(innerAt(C, .46, -185), innerAt(C, .46, -405), 6.5, 38, 320),
        engine([0, 570], [0, 800], 7.0, 38, 320),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 44, 130, 44], ['bridge', 'Second mind core', 44, -130, 44], ['reactor', 'Reactor', -65, 0, 56]]);
  }],
} };

// ---- what the shared files need for this fleet. Until they have it, dress(group) adds it from outside
// The skin of a ship is darker brushed silver (the Administrator, 2026-12-26..2027-01-01). Stations and colonies keep black glass (glass: true).
// SILVER: crisp multi-bevel darker brushed silver with neutral brushed highlights and lifted lower-hemisphere reflection floor.
const ship = { blocks: ['136.', '34.', '8.5', '1.7'], tall: '3.47', unit: '1.', rib: '26.', rough: '.36', lean: '.018', threads: '.30', mirror: '.88', step: '.18', fade: '5.,60.', place: '', lit: '', glint: 'vec3(0.)' };
const GLASS = `vec3 sky=vec3(.40,.57,.66)*up*up*1.9+vec3(.50,.60,.66)*hz*(.12+.88*smoothstep(-.35,.95,W.x+W.z*.55))+vec3(.42,.22,.12)*smoothstep(.1,-.9,W.y)*.16+vec3(.012,.02,.025);`;
const SILVER = `vec3 K=normalize(W+(T*q0.x+B*(q0.y-(uLo.y+m*.5)*B.y))/m*1.05+T*tilt.x*1.0+B*tilt.y*1.0);float hh=K.y,gs=max(dot(K,normalize(vec3(-.50,.74,.45))),0.),br=(texture(uN,vec3(q0.x*16.0/m,q0.y*.20/m,.3)).r-.5)*.11;
 vec3 sky=vec3(.88,.90,.92)*(.08+.44*exp(-pow((hh-.12)*3.0,2.))+.34*smoothstep(.12,.95,hh)*smoothstep(-.6,.9,K.z*.5-K.x*.6)+.28*pow(gs,5.))+vec3(.84,.86,.89)*.34*exp(-pow((hh+.44)*2.8,2.));sky*=1.+br*1.6;sky=sky/(vec3(1.)+sky*.68)*.32*vec3(.98,.99,1.00);`;
const mineral = (o) => `if(face){vec3 E=normalize(vE),N=normalize(vON);float c=clamp(abs(dot(N,E)),0.,1.),m=uSz.y,mm=m*${o.unit},hy=(vO.y-uLo.y)/m-.5;vec3 T=abs(N.y)>.98?vec3(0.,0.,1.):normalize(cross(vec3(0.,1.,0.),N)),B=cross(N,T);vec2 q0=vec2(dot(vO,T),dot(vO,B)),tilt=vec2(0.);${o.place}q0*=${o.unit};vec3 light=vec3(0.);float jo=0.,tone=0.;
 float pj=max(length(vec2(dFdx(q0.x),dFdy(q0.x))),length(vec2(dFdx(q0.y),dFdy(q0.y))));
 if(cell<2.5)for(int i=0;i<4;i++){float S=i==0?${o.blocks[0]}:i==1?${o.blocks[1]}:i==2?${o.blocks[2]}:${o.blocks[3]};if(i==0&&mm<2200.)continue;float see=i<2?smoothstep(${o.fade},S/pj):smoothstep(5.,24.,S/pj);if(see<=0.)continue;float fi=float(i);float has=i==0||i==1&&mm<2200.?1.:i==1?step(.62,h12(floor(q0/vec2(${o.blocks[0]},${o.blocks[0]}*${o.tall}))+uSeed)):step(i==2?.70:.82,h12(floor(q0/vec2(${o.blocks[1]},${o.blocks[1]}*${o.tall}))+fi*5.+uSeed));if(has<=0.)continue;float col=floor(q0.x/S);vec2 g=vec2(q0.x/S,q0.y/(S*${o.tall})+h12(vec2(col+311.,fi+uSeed))*7.),id=vec2(col,floor(g.y)),e=min(fract(g),1.-fract(g))*vec2(S,S*${o.tall});
  float h=h12(id+fi*13.+uSeed),w=S*(i==3?.012:i==2?.007:.005),k=min(1.,w*1.4/pj+.10);vec2 l=1.-smoothstep(vec2(w*.5),vec2(w*.5+pj),e);${o.lit}jo=max(jo,max(l.x,l.y)*see*k*(i<2?.9:.55));tilt+=(fract(h*vec2(37.31,91.77))-.5)*see*(i<2?${o.lean}:.004);tone+=(h-.5)*see*(i<2?.18:.05);}
 float r0=min(mm*.010,7.)/${o.unit},r1=min(mm*.034,26.)/${o.unit},dc=1./(c+.28);vec3 d1=vO-E*r0*dc,d2=vO-E*r1*dc,p=vO/m;float f=fbm(d2/m*vec3(5.,1.3,5.)+uSeed),g=texture(uN,(d1/m*vec3(17.,3.1,17.)+f*2.2+3.)/12.).b*1.12,s=vn(p*vec3(3.2,1.1,3.2)*1.7+7.)*.8+.1,v=smoothstep(.035,0.,abs(g-.5))*smoothstep(.47,.64,f);
 float R=mm<90.?2.6:${o.rib},pr=pj/R,ri=0.;if(cell<2.5&&pr<.35){float u=abs(fract(dot(d2,T)*${o.unit}/R)-.5);ri=(1.-smoothstep(.0,.10+pr*1.4,u))*smoothstep(.35,.08,pr)*smoothstep(.2,.85,c)*smoothstep(.34,.70,f);}
 gA=${o.glass ? 'mix(vec3(.010,.013,.0155),vec3(.052,.060,.064),f*f)*(1.+tone*.5)' : 'vColor.rgb*.54*(1.+tone*.18)'}*(cell>1.5?.84:1.);gA*=1.-.72*jo;gR=clamp(${o.rough}+.10*(s-.35)+.04*tone,.14,.85);gM=${o.glass ? '.12' : '.94'};gB=${o.glint};gOcc=mix(gOcc,1.,.55);
 vec3 Vv=normalize(vViewPosition),Rf=reflect(-Vv,normalize(vNormal)),W=(vec4(Rf,0.)*viewMatrix).xyz;W=normalize(W+T*tilt.x+B*tilt.y+vec3((s-.5)*.10,hy*.24+(f-.5)*.08,(g-.5)*.04));float fr=${o.glass ? '.10+.90*pow(1.-c,4.)' : '.52+.48*pow(1.-c,3.)'},hz=exp(-pow((W.y-.06)*4.6,2.)),up=smoothstep(-.05,1.,W.y);
 ${o.glass ? GLASS : SILVER}
 if(cell>2.5){gA=${o.glass ? 'vec3(.62,.67,.70)' : 'vec3(.38,.42,.46)'};gR=.22;gM=1.;gE+=sky*(.45+.95*hz);gE+=vec3(1.,.30,.09)*uHeat*uHeat*(.7+.6*f)*1.6;}
 else{gE+=sky*fr*(1.-${o.glass ? '.8' : '.52'}*jo)*(1.+tone*${o.step})*${o.mirror}${o.glass ? `+vec3(.075,.115,.125)*v*${o.threads}+vec3(.020,.031,.036)*ri` : ''}+light+vec3(1.,.28,.09)*uHeat*uHeat*(jo*.55+pow(f,3.)*.12);}}`;
const WAVE = 1.4;
const faces = (src, o) => src.replace('uniform vec3 uRim;', 'uniform vec3 uRim;uniform float uHeat;varying vec3 vE;').replace('float det=vMat.w;', 'float det=vMat.w;bool face=det>9.;float cell=det-10.;if(face)det=0.;').replace(' if(vMat.z>0.){gE+=', mineral({ ...ship, ...o }) + '\n if(vMat.z>0.){gE+=');
// on: { key, uniforms, head, ...what `mineral` takes } for a hull that is not a ship
export function dress(THREE, G, on = {}) { const heat = { value: 0 }, done = new Set(), L = G.userData, u = L.info?.fine; if (u) on = { ...on, key: `${on.key || ''}-fine${u}`, lit: (on.lit || '') + seats(u) }; L.shard = shardForm; const skin = () => { G.traverse((o) => one(o.material)); for (const p of L.parts || []) one(p.home?.mat); }, one = (m) => { if (!m?.userData?.u || done.has(m)) return; done.add(m); const was = m.onBeforeCompile; m.onBeforeCompile = (s) => { was(s); s.uniforms.uHeat = heat; Object.assign(s.uniforms, on.uniforms); s.vertexShader = s.vertexShader.replace('varying vec4 vMat;', 'varying vec4 vMat;varying vec3 vE;').replace('vON=normal;', 'vON=normal;\n#ifdef USE_INSTANCING\nvE=(inverse(modelViewMatrix*instanceMatrix)*vec4(0.,0.,0.,1.)).xyz-position;\n#else\nvE=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position;\n#endif\n'); s.fragmentShader = faces(s.fragmentShader, on).replace('uniform float uHeat;', 'uniform float uHeat;' + (on.head || '')); }; m.customProgramCacheKey = () => 'burn-cng6' + (on.key || ''); m.needsUpdate = true; }; skin();
  const list = G.userData.info?.slits; let jet = null, tied = false, hot = null; for (const f of ['arm', 'step']) { const was = L[f]; if (was) L[f] = (...a) => { const v = was(...a); if (f === 'arm' || L.sim?.hits) { skin(); if (jet && !tied) tied = bind(THREE, jet, list, L); hot ??= shards(THREE, G); if (hot && L.sim) hot.value = Math.exp(-max(0, L.sim.t - (L.sim.struck ?? -99)) / 3.5); } return v; }; } // the damage model makes new materials: at arm() and when a piece breaks off
  if (list) { G.add(jet = drive(THREE, list)); tied = bind(THREE, jet, list, L); } L.heat = (v) => { heat.value = v; if (jet) jet.material.uniforms.uH.value = v; }; // the weapon slits: a long slit is a row of leaves in pairs, and it opens from its middle to both points (WAVE: how late the last pair starts); and "Weapons out" opens all of them. A shot opens only its own: Mouth.open(0 to 1). L.slits says that no part comes out, so nobody must wait for the others
  if (L.mouths?.length && L.lid && !L.slits) { const one = L.lid, step = L.step, want = new Map(), rows = new Map((L.info.waves || []).flatMap((w) => w.map(([i]) => [i, w]))), late = new Map((L.info.waves || []).flat()), row = (i) => rows.get(i)?.map(([j]) => j) || [i], all = [...new Set(L.mouths.filter((m) => m.lid != null).flatMap((m) => row(m.lid)))]; let last = 0; const put = (i) => { const e = max(want.get(i) || 0, last), d = late.get(i) || 0, x = Math.min(1, max(0, e * (1 + WAVE) - d * WAVE)); one(i, x * x * (3 - 2 * x)); }; L.slits = L.hides = true; if (L.info.fighters) L.kit = [`${L.info.fighters} fighters`, ...(L.kit || [])]; L.lid = (i, e) => { for (const j of row(i)) { want.set(j, e); put(j); } }; L.step = (...a) => { const v = step(...a), e = L.st.open; if (e !== last || a[2]) { last = e; all.forEach(put); } return v; }; }
  L.step?.(0, false, true); return { heat, jet }; } // the step gives an armed hull its first pose
// the exhaust: one flat sheet out of each slit, as tall as the slit. It starts at the bottom of the slit. One mesh and one draw call for a ship. Each sheet is a row of short strips, and bind() ties each strip to the cell of the hull behind it (skin.js):
// so the light goes with a piece that breaks off, it goes out when the piece has no power, and it is gone when the cell is gone
export function drive(THREE, list) { const P = [], T = [], I = [], m = 6; list.forEach(({ p, d }, j) => { const n = p.length - 1, at = (i) => { for (let q = 0; q <= m; q++) { const x = q / m, c = p[n >> 1], v = p[i].clone().addScaledVector(d, x); v.lerp(c.clone().addScaledVector(d, x), x * .16); P.push(v.x, v.y, v.z); T.push(x, i / n + j * 2); } }; for (let i = 0; i < n; i++) { const o = P.length / 3; at(i); at(i + 1); for (let q = 0; q < m; q++) I.push(o + q, o + q + m + 1, o + q + 1, o + q + 1, o + q + m + 1, o + q + m + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  const w = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uG: { value: 1 }, uH: { value: 0 }, ...skinOff() }, vertexShader: SKIN + 'varying vec2 vU;varying float vF,vOn;void main(){skin();vOn=kL;vU=uv;vF=abs(normalize((inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(skinP(position),1.);}', fragmentShader: 'varying vec2 vU;varying float vF,vOn;uniform float uG,uH;void main(){float x=clamp(vU.x,0.,1.),y=fract(vU.y*.5)*2.,e=smoothstep(0.,.16,y)*smoothstep(1.,.84,y),k=.72+.28*sin(y*163.)*sin(vU.y*23.+1.),a=(exp(-x*22.)*2.1+exp(-x*(2.9-1.2*uH))*(.20+.3*uH)*k)*(1.-x)*e*uG*vOn*smoothstep(.03,.16,vF);gl_FragColor=vec4(mix(vec3(1.,.52-.22*uH,.22-.12*uH),vec3(1.,.93,.78),exp(-x*3.5))*a,1.);}' })); w.renderOrder = 2; w.frustumCulled = false; return w; }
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