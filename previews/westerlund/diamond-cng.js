// The Congress, Set O: brutalist hollow-ground obsidian-silver monoliths, unequal twin-dagger darts,
// predatory cruciform flagships, split-monolith carrier (Delegation), and the razor-slender 5,200 m Sovereign (Plenary).
// Hard planar faces and split normals only. Seamless exact X/Z bilateral symmetry, zero puffy convex curves.
import { kunai, faceted, innerAt, hull, mini, proxy, trim, engine, row, put } from './star-cng.js';
import { plenarySword } from './fleet-cng.js';
import { withHeads } from './draft-heads.js';
const gun = (a, b, w, deep, name, more) => ({ kind: 'gun', a: Array.isArray(a) ? a : [a, 0], b: Array.isArray(b) ? b : [b, 0], w, deep, name, ...more });
const pd = (a, b, w, deep, barrels = 2, more) => ({ kind: 'pd', a, b, w, deep, barrels, ...more });

export const models = { O: {
  // Razor twin-dagger dart (320 × 50 × 28 m, ZERO bowling-pin bulge)
  ship1: ['Point of Order', 'Escort: one mind. Razor twin-dagger dart fused along a recessed obsidian spine, 320 m tall', (k) => {
    const C = kunai(160, 25, 14, {
      at: .42, atBot: -.26, botW: .66, mid: .24, dmid: .36,
      fuller: { yTop: .66, yBot: -.60, w: .18, d: .26, taper: .08, glow: true },
      blades: [
        { yTop: .58, yMid: .42, yBot: .16, yTip: .20, zTip: 1.0, rootIn: .40, thick: 8.5, collar: false },
        { yTop: -.12, yMid: -.26, yBot: -.48, yTip: -.38, zTip: .66, rootIn: .40, thick: 7.0, collar: false },
      ],
    }), t = trim(C, .38);
    hull(k, C, .22, {
      front: [gun(-104, 104, 1.6, 6.2, 'Blade gun', { n: 10 }), ...t.jets],
      back: [engine(innerAt(C, .44, 112), innerAt(C, .44, 26), 1.1, 4.5, 36), engine(innerAt(C, .44, -26), innerAt(C, .44, -112), 1.1, 4.5, 36), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 3.0, 58, 4.5], ['reactor', 'Reactor', -3.8, -48, 4.5]]);
  }],

  // Narrow lethal hollow-ground diamond lancet (600 × 152 × 92 m — 25% W/H, ZERO onion/garlic bulb)
  ship2: ['Casting Vote', 'Cruiser: three minds, 700 bodies. A narrow lethal faceted diamond-lancet, 600 m tall', (k) => {
    const C = faceted(300, 76, 46, [
      [1, 0, 0, 0, 0], [.66, .13, .15, .06, .063], [.36, .40, .42, .184, .176], [.12, 1.0, 1.0, .46, .42],
      [-.14, .58, .60, .267, .252], [-.44, .27, .30, .124, .126], [-.74, .09, .10, .041, .042], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .61, yBot: -.66, w: .18, d: .28, taper: .08, glow: true },
      creases: [.66, .36, .12, -.14, -.44, -.74],
      belt: .12 * 300,
      shells: [{ yTop: .42, yMid: .12, yBot: -.38, zIn: .54, zOut: .98, xOff: .11, thick: .085, tipTop: .48, tipBot: -.46, col: 'hull3', ribStep: .24 }],
      ribs: { yTop: .56, yBot: -.60, step: 14, depth: .26, wFrac: .78, thick: 1.5 },
    }), t = trim(C, 1.1);
    hull(k, C, .72, {
      front: [
        gun(42, 188, 4.2, 22, 'Upper and lower blade', { n: 6 }),
        gun(-188, -42, 4.2, 22, 'Upper and lower blade', { n: 6 }),
        gun(innerAt(C, .38, 86), innerAt(C, .38, -86), 3.6, 16, 'Blade gun', { n: 6 }),
        { kind: 'pane', a: innerAt(C, .72, 150), b: innerAt(C, .72, 68), w: 2.0, t: 4.5, n: 6 },
        { kind: 'pane', a: innerAt(C, .72, -68), b: innerAt(C, .72, -150), w: 2.0, t: 4.5, n: 6 },
        pd(innerAt(C, .72, 34), innerAt(C, .72, 6), 1.6, 8, 1),
        pd(innerAt(C, .72, -6), innerAt(C, .72, -34), 1.6, 8, 1),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 192), innerAt(C, .42, 48), 2.8, 14, 110),
        engine(innerAt(C, .42, -48), innerAt(C, .42, -192), 2.8, 14, 110),
        engine(innerAt(C, .72, 98), innerAt(C, .72, -98), 2.4, 12, 96),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 12, 24, 15], ['reactor', 'Reactor', -15, 0, 17]]);
  }],

  // Towering 2.71:1 cruciform monolith flagship (1,900 × 700 × 340 m — 9 blade guns + 16 cells + 20 PD, 0 blind)
  ship3: ['Joint Session', 'Capital ship: five minds, 4,000 bodies. A towering cruciform monolith flagship, 1,900 m tall', (k) => {
    const C = faceted(950, 350, 170, [
      [1, 0, 0, 0, 0], [.64, .085, .18, .039, .076], [.32, .21, .45, .097, .189], [.10, .46, 1.0, .212, .42],
      [-.16, .28, .61, .129, .256], [-.46, .14, .30, .064, .126], [-.76, .05, .10, .023, .042], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .63, yBot: -.70, w: .14, d: .28, taper: .08, glow: true },
      creases: [.64, .32, .10, -.16, -.46, -.76],
      belt: .10 * 950,
      blades: [
        { yTop: .28, yMid: .10, yBot: -.18, yTip: .04, zTip: 1.0, rootIn: .40, thick: 34, collarFrac: .34 },
        { yTop: -.14, yMid: -.28, yBot: -.44, yTip: -.36, zTip: .70, rootIn: .42, thick: 20, collarFrac: .32, col: 'hull3' },
      ],
      shells: [
        { yTop: .44, yMid: .12, yBot: -.38, zIn: .62, zOut: .96, xOff: .09, thick: .075, tipTop: .52, tipBot: -.48, col: 'hull3', ribStep: .18 },
        { yTop: .56, yMid: .34, yBot: -.12, zIn: .72, zOut: 1.02, xOff: .05, thick: .05, tipTop: .62, tipBot: -.20, col: 'hull', ribStep: .24 },
      ],
      ribs: { yTop: .58, yBot: -.64, step: 26, depth: .24, wFrac: .76, thick: 4.0 },
    }), t = trim(C, 2.8);
    hull(k, C, 1.7, {
      front: [
        gun(-380, 380, 12, 68, 'Center blade', { n: 12 }),
        gun(450, 770, 7.5, 42, 'Upper and lower blade', { n: 6, mirrorY: 1 }),
        gun(innerAt(C, .34, 150), innerAt(C, .34, -150), 7.0, 34, 'Blade gun', { n: 6 }),
        gun(innerAt(C, .38, 220), innerAt(C, .38, 420), 6.5, 36, 'Blade gun', { n: 6, mirrorY: 1 }),
        { kind: 'cell', w: 4.5, deep: 22, mirrorY: 1, row: row(4, (i) => [innerAt(C, .52, 495 + i * 52), innerAt(C, .52, 530 + i * 52)]) },
        pd(innerAt(C, .70, 190), innerAt(C, .70, 130), 3.0, 16, 2, { mirrorY: 1 }),
        pd(innerAt(C, .70, 40), innerAt(C, .70, -20), 3.0, 16, 2, { mirrorY: 1 }),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 700), innerAt(C, .42, 260), 5.6, 30, 290, { mirrorY: 1 }),
        engine(innerAt(C, .42, 160), innerAt(C, .42, -160), 5.4, 24, 240),
        pd(innerAt(C, .70, 190), innerAt(C, .70, 130), 3.0, 16, 1, { mirrorY: 1 }),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 38, 120, 42], ['bridge', 'Second mind core', 38, -120, 40], ['reactor', 'Reactor', -48, 0, 48]]);
  }],

  // Sovereign: razor-slender 5,200 m obsidian-steel blade monolith evoking a sword tip down
  ship4: ['Plenary', 'Sovereign: nine minds, 20,000 bodies. A razor-slender 5,200 m obsidian-steel blade monolith evoking a sword tip down', plenarySword],

  // Heavy cruiser: tall 2.68:1 stepped halberd monolith with swept primary blades + secondary chevrons (1,100 × 410 × 200 m — 5 blade guns + 12 cells + 12 PD, 0 blind)
  ship5: ['Second Reading', 'Heavy cruiser: four minds, 1,500 bodies. A predatory stepped halberd monolith, 1,100 m tall', (k) => {
    const C = faceted(550, 205, 100, [
      [1, 0, 0, 0, 0], [.62, .08, .19, .037, .08], [.30, .20, .46, .092, .193], [.08, .44, 1.0, .202, .42],
      [-.16, .27, .62, .124, .26], [-.46, .13, .30, .06, .126], [-.76, .045, .10, .021, .042], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .59, yBot: -.68, w: .15, d: .28, taper: .08, glow: true },
      creases: [.62, .30, .08, -.16, -.46, -.76],
      belt: .08 * 550,
      blades: [
        { yTop: .22, yMid: -.02, yBot: -.30, yTip: -.16, zTip: 1.0, rootIn: .42, thick: 20, collarFrac: .36 },
        { yTop: -.18, yMid: -.32, yBot: -.48, yTip: -.42, zTip: .56, rootIn: .44, thick: 12, collarFrac: .30, col: 'hull3' },
      ],
      shells: [{ yTop: .42, yMid: .10, yBot: -.36, zIn: .62, zOut: .96, xOff: .09, thick: .07, tipTop: .48, tipBot: -.44, col: 'hull3', ribStep: .22 }],
      ribs: { yTop: .55, yBot: -.62, step: 18, depth: .26, wFrac: .76, thick: 2.2 },
    }), t = trim(C, 1.4);
    hull(k, C, .95, {
      front: [
        gun(-280, 280, 5.4, 34, 'Long blade', { n: 12 }),
        gun(320, 468, 4.0, 24, 'Upper and lower blade', { n: 6 }),
        gun(-468, -320, 4.0, 24, 'Upper and lower blade', { n: 6 }),
        gun(innerAt(C, .36, 95), innerAt(C, .36, -95), 4.2, 20, 'Blade gun', { n: 6 }),
        { kind: 'cell', w: 2.8, deep: 14, row: row(3, (i) => [innerAt(C, .54, 145 + i * 42), innerAt(C, .54, 174 + i * 42)]) },
        { kind: 'cell', w: 2.8, deep: 14, row: row(3, (i) => [innerAt(C, .54, -145 - i * 42), innerAt(C, .54, -174 - i * 42)]) },
        pd(innerAt(C, .70, 96), innerAt(C, .70, 62), 2.2, 11, 2),
        pd(innerAt(C, .70, -62), innerAt(C, .70, -96), 2.2, 11, 2),
        pd(innerAt(C, .72, 245), innerAt(C, .72, 212), 2.2, 11, 1),
        pd(innerAt(C, .72, -212), innerAt(C, .72, -245), 2.2, 11, 1),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 420), innerAt(C, .42, 130), 3.6, 18, 160),
        engine(innerAt(C, .42, -130), innerAt(C, .42, -420), 3.6, 18, 160),
        engine(innerAt(C, .42, 95), innerAt(C, .42, -95), 3.4, 15, 135),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 18, 56, 20], ['reactor', 'Reactor', -24, -24, 24]]);
  }],

  // Hyper-acute double-dagger splinter fighter (16 × 2.4 × 1.6 m)
  fighter1: ['Proxy', 'Fighter: one body of one mind. Hyper-acute twin-dagger splinter', (k) => {
    const C = kunai(8, 1.2, .80, { at: .42, atBot: -.26, botW: .66, mid: .24, dmid: .36, fuller: { yTop: .60, yBot: -.56, w: .18, d: .24, taper: .08, glow: true } }), t = trim(C, .035);
    hull(k, C, .018, { front: [gun(-4.4, 4.4, .10, .38, 'Blade gun', { n: 4 }), ...t.jets], back: [engine(innerAt(C, .44, 4.8), innerAt(C, .44, 1.0), .09, .26, 2.8), engine(innerAt(C, .44, -1.0), innerAt(C, .44, -4.8), .09, .26, 2.8), ...t.jets] });
    put(k, [['bridge', 'Mind core', .15, 1.4, .30], ['reactor', 'Reactor', -.2, -1.4, .30]]);
  }],

  // Split-monolith dreadnought carrier (1,926 × 520 × 320 m — twin vertical shadowed obsidian launch canyons holding 21×2×2 = 84 visible Proxy fighters!)
  carrier1: ['Delegation', 'Carrier: six minds, 84 Proxy fighters. Split-monolith dreadnought with shadowed vertical launch canyons', (k) => {
    const C = faceted(963, 260, 160, [
      [1, 0, 0, 0, 0], [.70, .10, .12, .046, .05], [.44, .34, .38, .156, .16], [.24, 1.0, 1.0, .46, .42],
      [-.10, .66, .68, .304, .286], [-.46, .35, .36, .161, .151], [-.78, .08, .09, .037, .038], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .58, yBot: -.64, w: .09, d: .24, taper: .08, glow: true },
      creases: [.70, .44, .24, -.10, -.46, -.78],
      belt: .24 * 963,
      shells: [
        { yTop: .44, yMid: .20, yBot: -.42, zIn: .68, zOut: 1.0, xOff: .09, thick: .075, tipTop: .54, tipBot: -.52, col: 'hull3', ribStep: .16 },
      ],
      ribs: { yTop: .54, yBot: -.58, step: 30, depth: .26, wFrac: .76, thick: 3.4 },
    }), t = trim(C, 2.4);
    // Two colossal shadowed vertical launch canyons per face (left + right), 21 metallic Proxy fighters each -> 21 × 2 × 2 = 84 fighters!
    const galleries = [{ kind: 'gallery', hold: 1, bare: 1, count: 21, a: [265, 62], b: [-295, 52], w: 15, deep: 26, t: 2.0, taper: .02, n: 8, name: 'Fighter slits', load: (q) => proxy(q) }];
    hull(k, C, 1.4, {
      front: [
        gun(380, 740, 6.2, 34, 'Upper and lower blade', { n: 6 }),
        gun(-740, -380, 6.2, 34, 'Upper and lower blade', { n: 6 }),
        gun(innerAt(C, .86, 220), innerAt(C, .86, 40), 5.6, 24, 'Blade gun', { n: 6 }),
        ...galleries,
        pd(innerAt(C, .70, 505), innerAt(C, .70, 445), 2.8, 14, 2),
        pd(innerAt(C, .70, -445), innerAt(C, .70, -505), 2.8, 14, 2),
        pd(innerAt(C, .86, 360), innerAt(C, .86, 300), 2.8, 14, 2),
        pd(innerAt(C, .86, -240), innerAt(C, .86, -300), 2.8, 14, 2),
        ...t.jets,
      ],
      back: [
        ...galleries,
        engine(innerAt(C, .44, 710), innerAt(C, .44, 340), 4.6, 22, 240),
        engine(innerAt(C, .44, -340), innerAt(C, .44, -710), 4.6, 22, 240),
        engine(innerAt(C, .86, 220), innerAt(C, .86, 40), 4.8, 22, 220),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 32, 220, 32], ['bridge', 'Second mind core', 32, -140, 30], ['reactor', 'Reactor', -40, 140, 38]]);
  }],

  // Radiation blade: hyper-slender needle-kunai (584 × 74 × 52 m, 24 X-ray slits, 0 blind)
  role2: ['Filibuster', 'Radiation ship: two minds. A hyper-slender needle-kunai radiation blade', (k) => {
    const C = faceted(292, 37, 26, [
      [1, 0, 0, 0, 0], [.60, .22, .24, .101, .101], [.36, .46, .50, .212, .21], [.20, 1.0, 1.0, .46, .42],
      [-.10, .60, .62, .276, .26], [-.44, .32, .34, .147, .143], [-.74, .13, .14, .06, .059], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .58, yBot: -.70, w: .18, d: .24, taper: .08, glow: true },
      creases: [.60, .36, .20, -.10, -.44, -.74],
      belt: .20 * 292,
      shells: [{ yTop: .34, yMid: .12, yBot: -.42, zIn: .56, zOut: .98, xOff: .11, thick: .08, tipTop: .42, tipBot: -.50, col: 'hull3', ribStep: .26 }],
      ribs: { yTop: .54, yBot: -.64, step: 14, depth: .28, wFrac: .78, thick: .9 },
    }), t = trim(C, .9);
    const rays = [
      { kind: 'ray', w: 1.5, deep: 8, t: .6, name: 'X-ray slits', row: row(6, (i) => { const y = 165 - i * 28; return [innerAt(C, .44, y), innerAt(C, .44, y - 16)]; }) },
      { kind: 'ray', w: 1.5, deep: 8, t: .6, name: 'X-ray slits', row: row(6, (i) => { const y = -35 - i * 28; return [innerAt(C, .44, y), innerAt(C, .44, y - 16)]; }) },
    ];
    hull(k, C, .52, {
      front: [...rays, ...t.jets],
      back: [engine(innerAt(C, .44, 185), innerAt(C, .44, 40), 1.8, 9, 95), engine(innerAt(C, .44, -40), innerAt(C, .44, -185), 1.8, 9, 95), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 6, 56, 9], ['reactor', 'Reactor', -7, -28, 9]]);
  }],

  // Siege monolith: ultra-narrow split-halberd (2,410 × 450 × 300 m, 5.9° lower needle, breech ribs, 1 hull blade + 8 PD, 0 blind)
  role8: ['Last Word', 'Siege ship: three minds. An ultra-narrow split-halberd monolith whose spine opens from end to end', (k) => {
    const C = faceted(1205, 225, 150, [
      [1, 0, 0, 0, 0], [.74, .13, .15, .06, .063], [.50, .34, .37, .156, .155], [.34, 1.0, 1.0, .46, .42],
      [.02, .50, .53, .23, .223], [-.36, .24, .26, .11, .109], [-.74, .075, .08, .035, .034], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .70, yBot: -.64, w: .20, d: .32, taper: .09, glow: true },
      creases: [.74, .50, .34, .02, -.36, -.74],
      belt: .34 * 1205,
      shells: [
        { yTop: .42, yMid: .24, yBot: -.34, zIn: .54, zOut: 1.0, xOff: .11, thick: .09, tipTop: .52, tipBot: -.44, col: 'hull3', ribStep: .18 },
      ],
      ribs: { yTop: .64, yBot: -.58, step: 28, depth: .26, wFrac: .76, thick: 4.5 },
      shroudFins: [{ yTop: -.10, yBot: -.68, zFrac: .86, outFrac: .06, xFrac: .22, thick: 8 }],
    }), t = trim(C, 3.2, .78);
    hull(k, C, 1.9, {
      front: [
        { kind: 'gun', a: [-640, 0], b: [820, 0], w: 14, deep: 84, taper: .20, n: 16, name: 'Hull blade' },
        pd(innerAt(C, .66, 380), innerAt(C, .66, 310), 3.4, 16, 2),
        pd(innerAt(C, .66, -240), innerAt(C, .66, -310), 3.4, 16, 2),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .44, 720), innerAt(C, .44, 140), 6.2, 34, 340),
        engine(innerAt(C, .44, -80), innerAt(C, .44, -660), 6.2, 34, 320),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 28, 380, 34], ['reactor', 'Reactor', -38, 200, 38], ['reactor', 'Second reactor', -38, 420, 36]]);
  }],

  // Boarding ram-shield monolith (1,216 × 336 × 170 m, stepped guillotine armor plates, 24 dart bays)
  role9: ['Good Offices', 'Boarding ship: four minds, 900 bodies in 24 darts. An angular armored ram-shield monolith', (k) => {
    k.info.fine = [1.3, 8, .5];
    const C = faceted(608, 168, 85, [
      [1, 0, 0, 0, 0], [.72, .10, .12, .046, .05], [.48, .36, .40, .166, .168], [.22, 1.0, 1.0, .46, .42],
      [-.12, .62, .64, .285, .269], [-.46, .32, .34, .147, .143], [-.76, .09, .10, .041, .042], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .55, yBot: -.62, w: .14, d: .24, taper: .08, glow: true },
      creases: [.72, .48, .22, -.12, -.46, -.76],
      belt: .22 * 608,
      shells: [
        { yTop: .44, yMid: .18, yBot: -.22, zIn: .56, zOut: 1.0, xOff: .11, thick: .085, tipTop: .52, tipBot: -.30, col: 'hull3', ribStep: .20 },
        { yTop: .12, yMid: -.16, yBot: -.52, zIn: .58, zOut: .96, xOff: .09, thick: .07, tipTop: .20, tipBot: -.60, col: 'hull', ribStep: .22 },
      ],
      ribs: { yTop: .50, yBot: -.56, step: 18, depth: .26, wFrac: .78, thick: 2.6 },
    }), t = trim(C, 2.0);
    hull(k, C, 1.1, {
      front: [
        { kind: 'bay', w: 3.8, deep: 16, t: 1.4, n: 3, name: 'Dart slits', row: row(6, (i) => { const y = 240 - i * 44; return [innerAt(C, .34, y), innerAt(C, .34, y - 28)]; }), load: (q) => mini(q, 9.5, 2.2, 4.0) },
        { kind: 'bay', w: 3.8, deep: 16, t: 1.4, n: 3, name: 'Dart slits', row: row(6, (i) => { const y = 180 - i * 44; return [innerAt(C, .66, y), innerAt(C, .66, y - 28)]; }), load: (q) => mini(q, 9.5, 2.2, 4.0) },
        { kind: 'pane', a: innerAt(C, .50, 320), b: innerAt(C, .50, 265), w: 3.5, t: 6, n: 4 },
        { kind: 'pane', a: innerAt(C, .50, -140), b: innerAt(C, .50, -320), w: 3.5, t: 6, n: 6 },
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 360), innerAt(C, .42, 40), 4.2, 20, 180),
        engine(innerAt(C, .42, -40), innerAt(C, .42, -360), 4.2, 20, 180),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 16, 120, 24], ['reactor', 'Reactor', -22, 90, 26]]);
  }],

  // Tender: brutalist stepped monolith (950 × 250 × 190 m — zero fat ovoid!)
  role6: ['Cooling-Off Period', 'Tender: one mind. Brutalist stepped monolith carrying cold mass, metal and new bodies', (k) => {
    k.info.fine = [1.3, 9, .4, 133, 42];
    const C = faceted(475, 125, 95, [
      [1, 0, 0, 0, 0], [.74, .11, .13, .051, .055], [.50, .32, .36, .147, .151], [.30, 1.0, 1.0, .46, .42],
      [-.04, .64, .66, .294, .277], [-.42, .34, .36, .156, .151], [-.76, .10, .11, .046, .046], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .52, yBot: -.56, w: .14, d: .22, taper: .08, glow: true },
      creases: [.74, .50, .30, -.04, -.42, -.76],
      belt: .30 * 475,
      shells: [
        { yTop: .44, yMid: .24, yBot: -.18, zIn: .56, zOut: .98, xOff: .11, thick: .085, tipTop: .52, tipBot: -.26, col: 'hull3', ribStep: .20 },
        { yTop: .04, yMid: -.20, yBot: -.52, zIn: .58, zOut: .94, xOff: .09, thick: .07, tipTop: .12, tipBot: -.60, col: 'hull', ribStep: .22 },
      ],
      ribs: { yTop: .48, yBot: -.50, step: 14, depth: .26, wFrac: .78, thick: 2.2 },
    }), t = trim(C, 1.6);
    hull(k, C, .95, {
      front: [
        { kind: 'bay', w: 6.2, deep: 20, t: 2.0, name: 'Cold stores', row: [[innerAt(C, .36, 138), innerAt(C, .36, 22)], [innerAt(C, .36, -22), innerAt(C, .36, -138)], [innerAt(C, .68, 128), innerAt(C, .68, -60)]], load: (q) => mini(q, 16, 4.8, 6.2, [.5, .5], 'tank') },
        { kind: 'pane', a: innerAt(C, .52, 240), b: innerAt(C, .52, 165), w: 3.4, t: 5.5, n: 5 },
        { kind: 'pane', a: innerAt(C, .52, -165), b: innerAt(C, .52, -240), w: 3.4, t: 5.5, n: 5 },
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 290), innerAt(C, .42, 90), 3.6, 18, 145),
        engine(innerAt(C, .42, -90), innerAt(C, .42, -290), 3.6, 18, 145),
        engine(innerAt(C, .70, 120), innerAt(C, .70, -100), 3.4, 16, 135),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 18, 120, 24], ['reactor', 'Reactor', -26, 95, 28]]);
  }],

  // Drone swarm: seven razor twin-dagger splinters sharing one mind
  role11: ['Whips', 'Drones: seven, and one mind is in all of them. Razor twin-dagger intercept drones', (k) => {
    const L = [[0, 0, 0], [-5, 9, 6], [-5, 9, -6], [-5, -9, 6], [-5, -9, -6], [-9, 0, 12], [-9, 0, -12]];
    const C = kunai(4, .75, .55, { at: .46, atBot: -.30, botW: .74, mid: .32, dmid: .38, fuller: false });
    for (const p of L) k.at(...p, (g) => hull(g, C, .01, { back: [engine(innerAt(C, .42, 2.6), innerAt(C, .42, .6), .06, .16, 2.0), engine(innerAt(C, .42, -.6), innerAt(C, .42, -2.6), .06, .16, 2.0)], front: [{ kind: 'pane', a: [-1.7, 0], b: [1.7, 0], w: .04, t: .08, n: 2 }] }));
    k.info.free = L.length; k.mod('bridge', 'Shared mind', 0, 0, 0, .35); k.mod('reactor', 'Power cell', -5, 9, 6, .3); k.marks.bridge = [0, 0, 0]; k.marks.reactor = [-5, 9, 6];
  }],

  // Mining blade: angular twin-jaw cutter (198 × 50 × 34 m)
  craft2: ['Line Item', 'Mining ship: one mind. Angular twin-jaw cutting blade', (k) => {
    k.info.fine = [.9, 5, .72, 49.5];
    const C = faceted(99, 25, 17, [
      [1, 0, 0, 0, 0], [.68, .14, .16, .064, .067], [.42, .40, .43, .184, .181], [.20, 1.0, 1.0, .46, .42],
      [-.10, .66, .68, .304, .286], [-.44, .34, .36, .156, .151], [-.76, .11, .12, .051, .05], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .52, yBot: -.64, w: .18, d: .24, taper: .08, glow: true },
      creases: [.68, .42, .20, -.10, -.44, -.76],
      belt: .20 * 99,
      shells: [{ yTop: .38, yMid: .14, yBot: -.44, zIn: .56, zOut: .98, xOff: .11, thick: .08, tipTop: .46, tipBot: -.54, col: 'hull3', ribStep: .26 }],
    }), t = trim(C, .38);
    hull(k, C, .22, {
      front: [
        { kind: 'gun', a: [-36, 0], b: [36, 0], w: 1.4, deep: 6, name: 'Cutting blade', n: 8 },
        { kind: 'bay', w: 1.5, deep: 5, t: .4, name: 'Ore', row: [[innerAt(C, .48, 48), innerAt(C, .48, 28)], [innerAt(C, .48, -28), innerAt(C, .48, -48)]], load: (q) => mini(q, 5.5, 1.1, 1.6, [.5, .5], 'hull2') },
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .44, 56), innerAt(C, .44, 24), 1.0, 5, 32),
        engine(innerAt(C, .44, -24), innerAt(C, .44, -56), 1.0, 5, 32),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 2.5, 22, 4.5], ['reactor', 'Reactor', -3.5, 16, 5.0]]);
  }],

  // Probe: hyper-slender twin-dagger spire (41 m)
  role13: ['Open Letter', 'Probe: for the Xenoforms. One mind, no weapon, and one question', (k) => {
    const C = kunai(20.5, 2.4, 1.8, { at: .46, atBot: -.30, botW: .74, mid: .32, dmid: .38, fuller: { yTop: .62, yBot: -.58, w: .16, d: .20, taper: .08 } }), t = trim(C, .04);
    hull(k, C, .025, { front: [{ kind: 'pane', a: [-11, 0], b: [11, 0], w: .10, t: .3, n: 8 }, ...t.jets], back: [engine(innerAt(C, .44, 12), innerAt(C, .44, 3), .12, .45, 5), engine(innerAt(C, .44, -3), innerAt(C, .44, -12), .12, .45, 5), ...t.jets] });
    put(k, [['sensor', 'Voice', .7, 0, .9], ['bridge', 'Mind core', .1, 6, .5], ['reactor', 'Reactor', -.3, -5, .5]]);
  }],

  // Guest shuttle: slender hollow-ground lancet (44 × 11 × 10 m)
  craft1: ['Visitors’ Pass', 'Guest shuttle: one mind, and eight people of flesh in a cabin with air. With guests it turns softly', (k) => {
    const C = faceted(22, 5.5, 5.0, [
      [1, 0, 0, 0, 0], [.54, .36, .38, .17, .17], [.16, 1.0, 1.0, .46, .42], [-.18, .64, .66, .29, .28], [-.54, .28, .30, .13, .13], [-1, 0, 0, 0, 0],
    ], { creases: [.54, .16, -.18, -.54], belt: .16 * 22 }), t = trim(C, .08);
    hull(k, C, .045, { front: [{ kind: 'pane', a: [0, -2.6], b: [0, 2.6], w: .28, t: .35, taper: .3 }, ...t.jets], back: [engine(innerAt(C, .44, 13), innerAt(C, .44, 3), .24, 1.1, 6.5), engine(innerAt(C, .44, -3), innerAt(C, .44, -13), .24, 1.1, 6.5), ...t.jets] });
    k.mod('crew', 'Guest cabin', 1.8, 0, 0, 1.4); k.marks.crew = [1.8, 0, 0];
    put(k, [['bridge', 'Mind core', .6, 3.6, .9], ['reactor', 'Reactor', -1.8, 0, 1.1]]);
  }],

  // Tug: heavy-shouldered angular lancet (46 × 18 × 14 m)
  craft3: ['Seconder', 'Tug: one mind. Razor armored shoulders take the load, and the rest is drive', (k) => {
    k.info.fine = [.7, 4, .6];
    const C = faceted(23, 9.0, 7.0, [
      [1, 0, 0, 0, 0], [.58, .38, .40, .18, .18], [.20, 1.0, 1.0, .46, .42], [-.18, .66, .68, .30, .29], [-.58, .30, .32, .14, .14], [-1, 0, 0, 0, 0],
    ], { creases: [.58, .20, -.18, -.58], belt: .20 * 23 }), t = trim(C, .10);
    hull(k, C, .055, { front: t.jets, back: [engine(innerAt(C, .38, 13), innerAt(C, .38, 2.5), .30, 1.4, 11), engine(innerAt(C, .38, -2.5), innerAt(C, .38, -13), .30, 1.4, 11), engine(innerAt(C, .72, 9), innerAt(C, .72, -9), .28, 1.2, 11), ...t.jets] });
    put(k, [['bridge', 'Mind core', 1.8, 3, 1.6], ['reactor', 'Reactor', -2.4, 2, 2.0]]);
  }],
} };
withHeads(models, ['cng-O-ship2']);
