// The Congress, Set R role ships: brutalist hollow-ground obsidian-silver monoliths and predatory razor blades.
// Hard planar faces and split normals only. Seamless exact X/Z bilateral symmetry.
import { kunai, faceted, innerAt, hull, mini, trim, engine, row, put } from './star-cng.js';

export const roles = {
  // Radiation blade: hyper-slender needle-kunai with stepped armor sheaths (584 × 80 × 52 m, 24 X-ray slits, 0 blind)
  role2: ['Filibuster', 'Radiation ship: two minds. A hyper-slender needle-kunai radiation blade', (k) => {
    const C = faceted(292, 40, 26, [
      [1, 0, 0, 0, 0], [.60, .20, .24, .092, .101], [.36, .42, .50, .193, .21], [.20, .86, 1.0, .40, .42],
      [-.10, .54, .62, .25, .26], [-.44, .28, .34, .13, .143], [-.74, .11, .14, .051, .059], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .58, yBot: -.70, w: .18, d: .24, taper: .08, glow: true },
      creases: [.60, .36, .20, -.10, -.44, -.74],
      belt: .20 * 292,
      blades: [{ yTop: .32, yMid: .18, yBot: -.08, yTip: .06, zTip: 1.0, rootIn: .42, thick: 6, collarFrac: .34 }],
      shells: [{ yTop: .36, yMid: .12, yBot: -.42, zIn: .56, zOut: .96, xOff: .11, thick: .08, tipTop: .44, tipBot: -.50, col: 'hull3', ribStep: .26 }],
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

  // Tender: brutalist stepped monolith with twin swept blade shoulders (950 × 268 × 190 m)
  role6: ['Cooling-Off Period', 'Tender: one mind. Brutalist stepped monolith carrying cold mass, metal and new bodies', (k) => {
    const C = faceted(475, 134, 95, [
      [1, 0, 0, 0, 0], [.74, .10, .13, .046, .055], [.50, .28, .36, .13, .151], [.30, .86, 1.0, .40, .42],
      [-.04, .58, .66, .27, .277], [-.42, .30, .36, .14, .151], [-.76, .09, .11, .041, .046], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .52, yBot: -.56, w: .14, d: .22, taper: .08, glow: true },
      creases: [.74, .50, .30, -.04, -.42, -.76],
      belt: .30 * 475,
      blades: [{ yTop: .42, yMid: .22, yBot: -.08, yTip: .12, zTip: 1.0, rootIn: .42, thick: 16, collarFrac: .34 }],
      shells: [
        { yTop: .44, yMid: .24, yBot: -.18, zIn: .56, zOut: .96, xOff: .11, thick: .085, tipTop: .52, tipBot: -.26, col: 'hull3', ribStep: .20 },
        { yTop: .04, yMid: -.20, yBot: -.52, zIn: .58, zOut: .94, xOff: .09, thick: .07, tipTop: .12, tipBot: -.60, col: 'hull', ribStep: .22 },
      ],
      ribs: { yTop: .48, yBot: -.50, step: 14, depth: .26, wFrac: .78, thick: 2.2 },
    }), t = trim(C, 1.6);
    hull(k, C, .95, {
      front: [
        { kind: 'bay', w: 6.2, deep: 20, t: 2.0, name: 'Cold stores', row: [[innerAt(C, .36, 138), innerAt(C, .36, 22)], [innerAt(C, .36, -22), innerAt(C, .36, -138)], [innerAt(C, .68, 128), innerAt(C, .68, -60)]], load: (q) => mini(q, 16, 4.8, 6.2, [.5, .5], 'tank') },
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 290), innerAt(C, .42, 90), 3.6, 18, 145),
        engine(innerAt(C, .42, -90), innerAt(C, .42, -290), 3.6, 18, 145),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 18, 120, 24], ['reactor', 'Reactor', -26, 95, 28]]);
  }],

  // Siege monolith: ultra-narrow split-halberd with lower keel blades (2,410 × 476 × 300 m)
  role8: ['Last Word', 'Siege ship: three minds. An ultra-narrow split-halberd monolith whose spine opens from end to end', (k) => {
    const C = faceted(1205, 238, 150, [
      [1, 0, 0, 0, 0], [.74, .11, .15, .051, .063], [.50, .28, .37, .13, .155], [.34, .82, 1.0, .38, .42],
      [.02, .44, .53, .20, .223], [-.36, .20, .26, .092, .109], [-.74, .065, .08, .03, .034], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .70, yBot: -.64, w: .20, d: .32, taper: .09, glow: true },
      creases: [.74, .50, .34, .02, -.36, -.74],
      belt: .34 * 1205,
      blades: [{ yTop: .46, yMid: .30, yBot: .08, yTip: .24, zTip: 1.0, rootIn: .42, thick: 26, collarFrac: .34 }],
      shells: [{ yTop: .42, yMid: .24, yBot: -.34, zIn: .54, zOut: .98, xOff: .11, thick: .09, tipTop: .52, tipBot: -.44, col: 'hull3', ribStep: .18 }],
      ribs: { yTop: .64, yBot: -.58, step: 28, depth: .26, wFrac: .76, thick: 4.5 },
      shroudFins: [{ yTop: -.10, yBot: -.68, zFrac: .86, outFrac: .06, xFrac: .22, thick: 8 }],
    }), t = trim(C, 3.2, .78);
    hull(k, C, 1.9, {
      front: [{ kind: 'gun', a: [-640, 0], b: [820, 0], w: 14, deep: 84, taper: .20, n: 16, name: 'Hull blade' }, ...t.jets],
      back: [engine(innerAt(C, .44, 720), innerAt(C, .44, 140), 6.2, 34, 340), engine(innerAt(C, .44, -80), innerAt(C, .44, -660), 6.2, 34, 320), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 28, 380, 34], ['reactor', 'Reactor', -38, 200, 38], ['reactor', 'Second reactor', -38, 420, 36]]);
  }],

  // Boarding ram-shield monolith with swept razor flank blades (1,216 × 356 × 170 m, 24 dart bays)
  role9: ['Good Offices', 'Boarding ship: four minds, 900 bodies in 24 darts. An angular ram-shield blade monolith', (k) => {
    const C = faceted(608, 178, 85, [
      [1, 0, 0, 0, 0], [.72, .09, .12, .041, .05], [.48, .30, .40, .14, .168], [.22, .84, 1.0, .39, .42],
      [-.12, .54, .64, .25, .269], [-.46, .28, .34, .13, .143], [-.76, .08, .10, .037, .042], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .55, yBot: -.62, w: .14, d: .24, taper: .08, glow: true },
      creases: [.72, .48, .22, -.12, -.46, -.76],
      belt: .22 * 608,
      blades: [{ yTop: .34, yMid: .16, yBot: -.12, yTip: .06, zTip: 1.0, rootIn: .42, thick: 18, collarFrac: .34 }],
      shells: [
        { yTop: .44, yMid: .18, yBot: -.22, zIn: .56, zOut: .98, xOff: .11, thick: .085, tipTop: .52, tipBot: -.30, col: 'hull3', ribStep: .20 },
        { yTop: .12, yMid: -.16, yBot: -.52, zIn: .58, zOut: .94, xOff: .09, thick: .07, tipTop: .20, tipBot: -.60, col: 'hull', ribStep: .22 },
      ],
      ribs: { yTop: .50, yBot: -.56, step: 18, depth: .26, wFrac: .78, thick: 2.6 },
    }), t = trim(C, 2.0);
    hull(k, C, 1.1, {
      front: [
        { kind: 'bay', w: 3.8, deep: 16, t: 1.4, n: 3, name: 'Dart slits', row: row(6, (i) => { const y = 240 - i * 44; return [innerAt(C, .34, y), innerAt(C, .34, y - 28)]; }), load: (q) => mini(q, 9.5, 2.2, 4.0) },
        { kind: 'bay', w: 3.8, deep: 16, t: 1.4, n: 3, name: 'Dart slits', row: row(6, (i) => { const y = 180 - i * 44; return [innerAt(C, .66, y), innerAt(C, .66, y - 28)]; }), load: (q) => mini(q, 9.5, 2.2, 4.0) },
        ...t.jets,
      ],
      back: [engine(innerAt(C, .42, 360), innerAt(C, .42, 40), 4.2, 20, 180), engine(innerAt(C, .42, -40), innerAt(C, .42, -360), 4.2, 20, 180), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 16, 120, 24], ['reactor', 'Reactor', -22, 90, 26]]);
  }],

  // Drone swarm: seven razor twin-dagger splinters
  role11: ['Whips', 'Drones: seven, and one mind is in all of them. Razor twin-dagger intercept drones', (k) => {
    const L = [[0, 0, 0], [-5, 9, 6], [-5, 9, -6], [-5, -9, 6], [-5, -9, -6], [-9, 0, 12], [-9, 0, -12]];
    const C = kunai(4, .75, .55, { at: .46, atBot: -.30, botW: .74, mid: .32, dmid: .38, fuller: false });
    for (const p of L) k.at(...p, (g) => hull(g, C, .01, { back: [engine(innerAt(C, .42, 2.6), innerAt(C, .42, .6), .06, .16, 2.0), engine(innerAt(C, .42, -.6), innerAt(C, .42, -2.6), .06, .16, 2.0)], front: [{ kind: 'pane', a: [-1.7, 0], b: [1.7, 0], w: .04, t: .08, n: 2 }] }));
    k.info.free = L.length; k.mod('bridge', 'Shared mind', 0, 0, 0, .35); k.mod('reactor', 'Power cell', -5, 9, 6, .3); k.marks.bridge = [0, 0, 0]; k.marks.reactor = [-5, 9, 6];
  }],

  // Probe: hyper-slender twin-dagger spire (41 m)
  role13: ['Open Letter', 'Probe: for the Xenoforms. One mind, no weapon, and one question', (k) => {
    const C = kunai(20.5, 2.4, 1.8, { at: .46, atBot: -.30, botW: .74, mid: .32, dmid: .38, fuller: { yTop: .62, yBot: -.58, w: .16, d: .20, taper: .08 } }), t = trim(C, .04);
    hull(k, C, .025, { front: [{ kind: 'pane', a: [-11, 0], b: [11, 0], w: .10, t: .3, n: 8 }, ...t.jets], back: [engine(innerAt(C, .44, 12), innerAt(C, .44, 3), .12, .45, 5), engine(innerAt(C, .44, -3), innerAt(C, .44, -12), .12, .45, 5), ...t.jets] });
    put(k, [['sensor', 'Voice', .7, 0, .9], ['bridge', 'Mind core', .1, 6, .5], ['reactor', 'Reactor', -.3, -5, .5]]);
  }],

  // Small craft: lean hollow-ground lancet / angular blade variants
  craft1: ['Visitors’ Pass', 'Guest shuttle: one mind, and eight people of flesh in a cabin with air. With guests it turns softly', (k) => {
    const C = faceted(22, 5.5, 5.0, [
      [1, 0, 0, 0, 0], [.54, .36, .38, .17, .17], [.16, 1.0, 1.0, .46, .42], [-.18, .64, .66, .29, .28], [-.54, .28, .30, .13, .13], [-1, 0, 0, 0, 0],
    ], { creases: [.54, .16, -.18, -.54], belt: .16 * 22 }), t = trim(C, .08);
    hull(k, C, .045, { front: [{ kind: 'pane', a: [0, -2.6], b: [0, 2.6], w: .28, t: .35, taper: .3 }, ...t.jets], back: [engine(innerAt(C, .44, 13), innerAt(C, .44, 3), .24, 1.1, 6.5), engine(innerAt(C, .44, -3), innerAt(C, .44, -13), .24, 1.1, 6.5), ...t.jets] });
    k.mod('crew', 'Guest cabin', 1.8, 0, 0, 1.4); k.marks.crew = [1.8, 0, 0];
    put(k, [['bridge', 'Mind core', .6, 3.6, .9], ['reactor', 'Reactor', -1.8, 0, 1.1]]);
  }],

  craft2: ['Line Item', 'Mining ship: one mind. Angular twin-jaw cutting blade', (k) => {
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
      front: [{ kind: 'gun', a: [-36, 0], b: [36, 0], w: 1.4, deep: 6, name: 'Cutting blade', n: 8 }, { kind: 'bay', w: 1.5, deep: 5, t: .4, name: 'Ore', row: [[innerAt(C, .48, 48), innerAt(C, .48, 28)], [innerAt(C, .48, -28), innerAt(C, .48, -48)]], load: (q) => mini(q, 5.5, 1.1, 1.6, [.5, .5], 'hull2') }, ...t.jets],
      back: [engine(innerAt(C, .44, 56), innerAt(C, .44, 24), 1.0, 5, 32), engine(innerAt(C, .44, -24), innerAt(C, .44, -56), 1.0, 5, 32), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 2.5, 22, 4.5], ['reactor', 'Reactor', -3.5, 16, 5.0]]);
  }],

  craft3: ['Seconder', 'Tug: one mind. Razor armored shoulders take the load, and the rest is drive', (k) => {
    const C = faceted(23, 9.0, 7.0, [
      [1, 0, 0, 0, 0], [.58, .38, .40, .18, .18], [.20, 1.0, 1.0, .46, .42], [-.18, .66, .68, .30, .29], [-.58, .30, .32, .14, .14], [-1, 0, 0, 0, 0],
    ], { creases: [.58, .20, -.18, -.58], belt: .20 * 23 }), t = trim(C, .10);
    hull(k, C, .055, { front: t.jets, back: [engine(innerAt(C, .38, 13), innerAt(C, .38, 2.5), .30, 1.4, 11), engine(innerAt(C, .38, -2.5), innerAt(C, .38, -13), .30, 1.4, 11), engine(innerAt(C, .72, 9), innerAt(C, .72, -9), .28, 1.2, 11), ...t.jets] });
    put(k, [['bridge', 'Mind core', 1.8, 3, 1.6], ['reactor', 'Reactor', -2.4, 2, 2.0]]);
  }],
};
