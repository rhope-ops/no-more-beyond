// The Congress, Set R role ships: sculpted multi-bevel star-diamond variants matching the fleet's seamless darker brushed silver architecture.
import { kunai, faceted, innerAt, hull, mini, trim, engine, row, put } from './star-cng.js';

export const roles = {
  // Radiation ship: sculpted faceted twin-kunai blade with narrow star flanks (584 m tall, 24 X-ray slits, 0 blind)
  role2: ['Filibuster', 'Radiation ship: two minds. A sleek faceted blade that shines through an enemy hull', (k) => {
    const C = faceted(292, 96, 42, [
      [1, 0, 0, 0, 0], [.42, .68, 1.0, .42, .62], [.20, .52, .80, .34, .52], [0, .44, .68, .28, .44],
      [-.20, .52, .80, .34, .52], [-.42, .68, 1.0, .42, .62], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .74, yBot: -.74, w: .09, d: .20, taper: .09, glow: true },
      wings: [{ yTop: .22, yMid: 0, yBot: -.22, yTip: 0, zTip: 1.0, xRoot: .22, ridgeFrac: .18 }],
      creases: [.42, .20, 0, -.20, -.42],
      belt: 0,
    }), t = trim(C, 1.2);
    const rays = [
      { kind: 'ray', w: 2.2, deep: 13, t: .8, name: 'X-ray slits', row: row(6, (i) => { const y = 175 - i * 32; return [innerAt(C, .44, y), innerAt(C, .44, y - 20)]; }) },
      { kind: 'ray', w: 2.2, deep: 13, t: .8, name: 'X-ray slits', row: row(6, (i) => { const y = -35 - i * 32; return [innerAt(C, .44, y), innerAt(C, .44, y - 20)]; }) },
    ];
    hull(k, C, .65, {
      front: [...rays, ...t.jets],
      back: [engine(innerAt(C, .46, 200), innerAt(C, .46, 40), 2.4, 14, 130), engine(innerAt(C, .46, -40), innerAt(C, .46, -200), 2.4, 14, 130), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 8, 60, 14], ['reactor', 'Reactor', -10, -60, 14]]);
  }],

  // Tender: deep faceted star-diamond bulk carrier (950 m tall)
  role6: ['Cooling-Off Period', 'Tender: one mind. Cold mass, metal and new bodies inside a deep faceted star-diamond', (k) => {
    const C = faceted(475, 310, 220, [
      [1, 0, 0, 0, 0], [.66, .42, .48, .26, .30], [.32, .80, .88, .52, .56], [.12, .88, 1.0, .60, .66],
      [-.12, .88, 1.0, .60, .66], [-.32, .80, .88, .52, .56], [-.66, .42, .48, .26, .30], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .50, yBot: -.50, w: .06, d: .14, taper: .08 },
      wings: [{ yTop: .26, yMid: 0, yBot: -.26, yTip: 0, zTip: 1.0, xRoot: .26, ridgeFrac: .18 }],
      creases: [.66, .32, .12, -.12, -.32, -.66],
      belt: 0,
    }), t = trim(C, 2.2);
    hull(k, C, 1.2, {
      front: [
        { kind: 'bay', w: 9.5, deep: 36, t: 2.6, name: 'Cold stores', row: [[innerAt(C, .36, 128), innerAt(C, .36, 18)], [innerAt(C, .36, -18), innerAt(C, .36, -128)], [innerAt(C, .72, 108), innerAt(C, .72, -108)]], load: (q) => mini(q, 24, 8, 10, [.5, .5], 'tank') },
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .44, 310), innerAt(C, .44, 90), 5.2, 34, 210),
        engine(innerAt(C, .44, -90), innerAt(C, .44, -310), 5.2, 34, 210),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 34, 60, 34], ['reactor', 'Reactor', -56, -40, 40]]);
  }],

  // Siege ship: tall split-diamond blade with swept lower wings (2,410 m tall)
  role8: ['Last Word', 'Siege ship: three minds. A tall faceted siege blade whose front opens from end to end', (k) => {
    const C = faceted(1205, 430, 260, [
      [1, 0, 0, 0, 0], [.56, .40, .52, .25, .32], [.14, .72, .88, .45, .55], [-.16, .84, 1.0, .54, .63],
      [-.36, .68, .84, .44, .53], [-.74, .32, .40, .20, .25], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .74, yBot: -.56, w: .14, d: .32, taper: .10, glow: true },
      wings: [{ yTop: .08, yMid: -.16, yBot: -.42, yTip: -.20, zTip: 1.0, xRoot: .22, ridgeFrac: .18 }],
      creases: [.56, .14, -.16, -.36, -.74],
      belt: -.16 * 1205,
    }), t = trim(C, 4.4, .78);
    hull(k, C, 2.2, {
      front: [{ kind: 'gun', a: [-660, 0], b: [860, 0], w: 20, deep: 170, taper: .24, n: 16, name: 'Hull blade' }, ...t.jets],
      back: [engine(innerAt(C, .46, 740), innerAt(C, .46, 120), 8.5, 56, 560), engine(innerAt(C, .46, -80), innerAt(C, .46, -680), 8.5, 56, 540), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 48, 160, 52], ['reactor', 'Reactor', -72, -160, 62], ['reactor', 'Second reactor', -72, 60, 60]]);
  }],

  // Boarding ship: sculpted 8-point shield-star with 24 dart bays (1,216 m tall)
  role9: ['Good Offices', 'Boarding ship: four minds, 900 bodies in 24 darts. A faceted star-shield monolith', (k) => {
    const C = faceted(608, 450, 190, [
      [1, 0, 0, 0, 0], [.64, .34, .44, .21, .28], [.28, .66, .84, .42, .54], [0, .74, 1.0, .48, .64],
      [-.28, .66, .84, .42, .54], [-.64, .34, .44, .21, .28], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .46, yBot: -.46, w: .065, d: .18, taper: .08, glow: true },
      wings: [
        { yTop: .16, yMid: 0, yBot: -.16, yTip: 0, zTip: 1.0, xRoot: .22, ridgeFrac: .18 },
        { yTop: .52, yMid: .36, yBot: .22, yTip: .54, zTip: .78, xRoot: .16, ridgeFrac: .18 },
        { yTop: -.22, yMid: -.36, yBot: -.52, yTip: -.54, zTip: .78, xRoot: .16, ridgeFrac: .18 },
      ],
      creases: [.64, .28, 0, -.28, -.64],
      belt: 0,
    }), t = trim(C, 2.6);
    hull(k, C, 1.4, {
      front: [
        { kind: 'bay', w: 5.4, deep: 26, t: 1.8, n: 3, name: 'Dart slits', row: row(6, (i) => { const y = 260 - i * 48; return [innerAt(C, .38, y), innerAt(C, .38, y - 34)]; }), load: (q) => mini(q, 11.5, 3, 5.5) },
        { kind: 'bay', w: 5.4, deep: 26, t: 1.8, n: 3, name: 'Dart slits', row: row(6, (i) => { const y = 200 - i * 48; return [innerAt(C, .72, y), innerAt(C, .72, y - 34)]; }), load: (q) => mini(q, 11.5, 3, 5.5) },
        ...t.jets,
      ],
      back: [engine(innerAt(C, .44, 380), innerAt(C, .44, 50), 6.0, 34, 270), engine(innerAt(C, .44, -50), innerAt(C, .44, -380), 6.0, 34, 270), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 34, 60, 34], ['reactor', 'Reactor', -46, -30, 38]]);
  }],

  // Drone swarm: seven sculpted miniature star-kunai drones
  role11: ['Whips', 'Drones: seven, and one mind is in all of them. Sculpted faceted intercept drones', (k) => {
    const L = [[0, 0, 0], [-5, 9, 6], [-5, 9, -6], [-5, -9, 6], [-5, -9, -6], [-9, 0, 12], [-9, 0, -12]];
    const C = faceted(4, 2.2, 1.5, [[1, 0, 0, 0, 0], [.40, .54, .70, .34, .44], [0, .66, 1.0, .42, .64], [-.40, .54, .70, .34, .44], [-1, 0, 0, 0, 0]], { wings: [{ yTop: .28, yMid: 0, yBot: -.28, yTip: 0, zTip: 1.0, xRoot: .26 }] });
    for (const p of L) k.at(...p, (g) => hull(g, C, .014, { back: [engine(innerAt(C, .42, 2.6), innerAt(C, .42, .6), .08, .22, 2.4), engine(innerAt(C, .42, -.6), innerAt(C, .42, -2.6), .08, .22, 2.4)], front: [{ kind: 'pane', a: [-1.7, 0], b: [1.7, 0], w: .06, t: .1, n: 2 }] }));
    k.info.free = L.length; k.mod('bridge', 'Shared mind', 0, 0, 0, .5); k.mod('reactor', 'Power cell', -5, 9, 6, .4); k.marks.bridge = [0, 0, 0]; k.marks.reactor = [-5, 9, 6];
  }],

  // Probe: sculpted faceted spire (41 m)
  role13: ['Open Letter', 'Probe: for the Xenoforms. One mind, no weapon, and one question', (k) => {
    const C = faceted(20.5, 4.6, 2.6, [[1, 0, 0, 0, 0], [.45, .52, .72, .32, .45], [0, .64, 1.0, .40, .64], [-.45, .52, .72, .32, .45], [-1, 0, 0, 0, 0]], { wings: [{ yTop: .22, yMid: 0, yBot: -.22, yTip: 0, zTip: 1.0, xRoot: .24 }], fuller: { yTop: .66, yBot: -.66, w: .10, d: .18, taper: .08 } }), t = trim(C, .06);
    hull(k, C, .035, { front: [{ kind: 'pane', a: [-13, 0], b: [13, 0], w: .16, t: .45, n: 8 }, ...t.jets], back: [engine(innerAt(C, .45, 13), innerAt(C, .45, 2.6), .16, .6, 7), engine(innerAt(C, .45, -2.6), innerAt(C, .45, -13), .16, .6, 7), ...t.jets] });
    put(k, [['sensor', 'Voice', 1.2, 0, 1.4], ['bridge', 'Mind core', .2, 2, .8], ['reactor', 'Reactor', -.6, -2, .7]]);
  }],

  // Small craft: sculpted multi-bevel star-diamond variants
  craft1: ['Visitors’ Pass', 'Guest shuttle: one mind, and eight people of flesh in a cabin with air. With guests it turns softly', (k) => {
    const C = faceted(22, 11, 8.4, [[1, 0, 0, 0, 0], [.54, .46, .54, .28, .34], [.18, .76, 1.0, .48, .64], [-.18, .76, 1.0, .48, .64], [-.54, .46, .54, .28, .34], [-1, 0, 0, 0, 0]], { wings: [{ yTop: .24, yMid: 0, yBot: -.24, yTip: 0, zTip: 1.0, xRoot: .26 }], creases: [.54, .18, -.18, -.54], belt: 0 }), t = trim(C, .12);
    hull(k, C, .06, { front: [{ kind: 'pane', a: [0, -5.0], b: [0, 5.0], w: .48, t: .5, taper: .3 }, ...t.jets], back: [engine(innerAt(C, .44, 15), innerAt(C, .44, 3), .34, 1.6, 9), engine(innerAt(C, .44, -3), innerAt(C, .44, -15), .34, 1.6, 9), ...t.jets] });
    k.mod('crew', 'Guest cabin', 3.2, 0, 0, 2.4); k.marks.crew = [3.2, 0, 0];
    put(k, [['bridge', 'Mind core', 1, 4.4, 1.4], ['reactor', 'Reactor', -3, -3.4, 1.6]]);
  }],

  craft2: ['Line Item', 'Mining ship: one mind. The blade across its front takes a rock in slices', (k) => {
    const C = faceted(99, 64, 32, [[1, 0, 0, 0, 0], [.56, .52, .80, .32, .50], [.36, .66, 1.0, .42, .64], [.10, .46, .70, .30, .46], [-.10, .46, .70, .30, .46], [-.36, .66, 1.0, .42, .64], [-.56, .52, .80, .32, .50], [-1, 0, 0, 0, 0]], { wings: [{ yTop: .26, yMid: 0, yBot: -.26, yTip: 0, zTip: 1.0, xRoot: .26 }], fuller: { yTop: .52, yBot: -.52, w: .08, d: .18, taper: .08, glow: true }, creases: [.56, .36, .10, -.10, -.36, -.56], belt: 0 }), t = trim(C, .5);
    hull(k, C, .28, { front: [{ kind: 'gun', a: [0, -46], b: [0, 46], w: 2.2, deep: 14, name: 'Cutting blade', n: 8 }, { kind: 'bay', w: 2.0, deep: 7, t: .5, name: 'Ore', row: [[innerAt(C, .48, 62), innerAt(C, .48, 38)], [innerAt(C, .48, -38), innerAt(C, .48, -62)]], load: (q) => mini(q, 7, 1.4, 2, [.5, .5], 'hull2') }, ...t.jets], back: [engine(innerAt(C, .46, 72), innerAt(C, .46, 36), 1.4, 8, 48), engine(innerAt(C, .46, -36), innerAt(C, .46, -72), 1.4, 8, 48), ...t.jets] });
    put(k, [['bridge', 'Mind core', 4, 14, 7], ['reactor', 'Reactor', -10, 0, 8]]);
  }],

  craft3: ['Seconder', 'Tug: one mind. Four sculpted points take the load, and the rest is drive', (k) => {
    const C = faceted(23, 20, 14, [[1, 0, 0, 0, 0], [.54, .48, .58, .30, .36], [.18, .72, 1.0, .46, .66], [-.18, .72, 1.0, .46, .66], [-.54, .48, .58, .30, .36], [-1, 0, 0, 0, 0]], { wings: [{ yTop: .28, yMid: 0, yBot: -.28, yTip: 0, zTip: 1.0, xRoot: .28 }], creases: [.54, .18, -.18, -.54], belt: 0 }), t = trim(C, .14);
    hull(k, C, .07, { front: t.jets, back: [engine(innerAt(C, .34, 15), innerAt(C, .34, 3), .36, 1.8, 17), engine(innerAt(C, .34, -3), innerAt(C, .34, -15), .36, 1.8, 17), engine(innerAt(C, .72, 12), innerAt(C, .72, -12), .36, 1.8, 17), ...t.jets] });
    put(k, [['bridge', 'Mind core', 3, 3, 2.4], ['reactor', 'Reactor', -4, 0, 3.4]]);
  }],
};
