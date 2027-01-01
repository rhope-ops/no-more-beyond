// The Congress, version A (Set O): sculpted multi-bevel twin-kunai, faceted diamonds, architectural star-gems, and the monumental elongated diamond Sovereign (Plenary).
// Hard faces only. Seamless, exactly symmetrical left/right and front/back, no bolted side parts, darker brushed silver.
import { kunai, radiantStar, faceted, innerAt, up, side, hull, mini, proxy, trim, engine, row, put } from './star-cng.js';
import { plenarySword } from './fleet-cng.js';
import { withHeads } from './draft-heads.js';
const gun = (a, b, w, deep, name, more) => ({ kind: 'gun', a: Array.isArray(a) ? a : [a, 0], b: Array.isArray(b) ? b : [b, 0], w, deep, name, ...more });
const pd = (a, b, w, deep, barrels = 2, more) => ({ kind: 'pd', a, b, w, deep, barrels, ...more });

export const models = { O: {
  // Sculpted twin-kunai with broad continuous chamfered diamond waist (320 m tall, 92 m wide, 60 m deep — ZERO stick)
  ship1: ['Point of Order', 'Escort: one mind. Sculpted twin kunai with a chamfered central spine, 320 m tall', (k) => {
    const C = kunai(160, 46, 30, { at: .46, grip: .12, mid: .50, dmid: .62 }), t = trim(C, .55);
    hull(k, C, .28, {
      front: [gun(-104, 104, 2.4, 11, 'Blade gun', { n: 10 }), ...t.jets],
      back: [engine(innerAt(C, .46, 112), innerAt(C, .46, 26), 1.6, 8, 62), engine(innerAt(C, .46, -26), innerAt(C, .46, -112), 1.6, 8, 62), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 6, 46, 9], ['reactor', 'Reactor', -8, -46, 9]]);
  }],

  // Sculpted multi-bevel faceted diamond cruiser with crisp elongated tapers (600 m tall, 300 m wide, 210 m deep — NEVER a bare octahedron)
  ship2: ['Casting Vote', 'Cruiser: three minds, 700 bodies. A multi-bevel faceted diamond cruiser, 600 m tall', (k) => {
    const C = faceted(300, 150, 106, [
      [1, 0, 0, 0, 0], [.62, .36, .40, .22, .25], [.22, .92, .94, .56, .58], [.08, 1.0, 1.0, .62, .63],
      [-.08, 1.0, 1.0, .62, .63], [-.22, .92, .94, .56, .58], [-.62, .36, .40, .22, .25], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .68, yBot: -.68, w: .092, d: .22, taper: .10, glow: true },
      creases: [.62, .22, .08, -.08, -.22, -.62],
      belt: 0,
    }), t = trim(C, 1.5);
    hull(k, C, .85, {
      front: [
        gun(42, 188, 6.2, 46, 'Upper and lower blade', { n: 6 }),
        gun(-188, -42, 6.2, 46, 'Upper and lower blade', { n: 6 }),
        gun(innerAt(C, .46, 86), innerAt(C, .46, -86), 5.2, 36, 'Blade gun', { n: 6 }),
        { kind: 'pane', a: innerAt(C, .76, 150), b: innerAt(C, .76, 68), w: 3.0, t: 6, n: 6 },
        { kind: 'pane', a: innerAt(C, .76, -68), b: innerAt(C, .76, -150), w: 3.0, t: 6, n: 6 },
        pd(innerAt(C, .74, 34), innerAt(C, .74, 6), 2.2, 12, 1),
        pd(innerAt(C, .74, -6), innerAt(C, .74, -34), 2.2, 12, 1),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .44, 192), innerAt(C, .44, 48), 4.0, 26, 180),
        engine(innerAt(C, .44, -48), innerAt(C, .44, -192), 4.0, 26, 180),
        engine(innerAt(C, .76, 98), innerAt(C, .76, -98), 3.6, 22, 160),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 30, 20, 32], ['reactor', 'Reactor', -38, 0, 36]]);
  }],

  // Monumental 4-point sculpted cathedral star-diamond capital (1,900 m tall, 1,240 m wide, 760 m deep — distinct from Set A's 8-point double-star; 9 blade guns + cells + 20 PD, 0 blind guns)
  ship3: ['Joint Session', 'Capital ship: five minds, 4,000 bodies. A four-point sculpted cathedral star-diamond capital, 1,900 m tall', (k) => {
    const C = radiantStar(950, 620, 380, [[1, 0], [.28, .28], [0, 1]], { t1: .46, d1: .76, t2: .76, d2: .38 }), t = trim(C, 3.6);
    hull(k, C, 2.0, {
      front: [
        gun(-380, 380, 16, 120, 'Center blade', { n: 12 }),
        gun(450, 770, 10, 74, 'Upper and lower blade', { n: 6 }),
        gun([0, 190], [0, 485], 10, 68, 'Blade gun', { n: 6 }),
        gun(up(C, .44, 210), up(C, .44, 460), 8.5, 58, 'Blade gun', { n: 6 }),
        { kind: 'cell', w: 6, deep: 34, row: row(4, (i) => [up(C, .48, 495 + i * 52), up(C, .48, 530 + i * 52)]) },
        pd([155, 86], [215, 86], 4.0, 22, 2),
        pd([62, 185], [62, 245], 4.0, 22, 2),
        ...t.jets,
      ],
      back: [
        engine(up(C, .46, 260), up(C, .46, 710), 7, 48, 420),
        engine(side(C, .46, 180), side(C, .46, 470), 7.5, 48, 360),
        pd([155, 86], [215, 86], 4.0, 22, 1),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 70, 170, 56], ['bridge', 'Second mind core', 70, -170, 56], ['reactor', 'Reactor', -95, 0, 72]]);
  }],

  // Sovereign: monumental elongated narrow-top/narrow-bottom diamond evoking a sword tip down (5,200 m)
  ship4: ['Plenary', 'Sovereign: nine minds, 20,000 bodies. A monumental elongated faceted diamond evoking a sword tip down, 5,200 m tall', plenarySword],

  // Heavy cruiser: tall faceted diamond with swept welded lateral wing-facets (1,100 m tall, 620 m wide, 360 m deep — 5 blade guns + cells + 12 PD, 0 blind guns)
  ship5: ['Second Reading', 'Heavy cruiser: four minds, 1,500 bodies. A sculpted faceted diamond with swept lateral wings, 1,100 m tall', (k) => {
    const C = faceted(550, 310, 180, [
      [1, 0, 0, 0, 0], [.66, .22, .42, .13, .26], [.30, .50, .86, .31, .53], [.08, .60, 1.0, .38, .64],
      [-.16, .56, .94, .35, .60], [-.58, .30, .50, .18, .31], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .69, yBot: -.72, w: .075, d: .22, taper: .09, glow: true },
      wings: [{ yTop: .30, yMid: -.02, yBot: -.33, yTip: -.12, zTip: 1.0, xRoot: .26, ridgeFrac: .18 }],
      creases: [.66, .30, .08, -.16, -.58],
      belt: -.02 * 550,
    }), t = trim(C, 1.7);
    hull(k, C, 1.1, {
      front: [
        gun(-280, 280, 7.2, 62, 'Long blade', { n: 12 }),
        gun(320, 468, 5.4, 42, 'Upper and lower blade', { n: 6 }),
        gun(-468, -320, 5.4, 42, 'Upper and lower blade', { n: 6 }),
        gun([-22, 198], [-54, 268], 5.6, 36, 'Blade gun', { n: 6 }),
        { kind: 'cell', w: 3.6, deep: 22, row: row(3, (i) => [innerAt(C, .54, 150 + i * 44), innerAt(C, .54, 180 + i * 44)]) },
        { kind: 'cell', w: 3.6, deep: 22, row: row(3, (i) => [innerAt(C, .54, -150 - i * 44), innerAt(C, .54, -180 - i * 44)]) },
        pd(innerAt(C, .68, 118), innerAt(C, .68, 78), 2.8, 16, 2),
        pd(innerAt(C, .68, -78), innerAt(C, .68, -118), 2.8, 16, 2),
        pd(innerAt(C, .74, 260), innerAt(C, .74, 224), 2.8, 16, 1),
        pd(innerAt(C, .74, -224), innerAt(C, .74, -260), 2.8, 16, 1),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .48, 420), innerAt(C, .48, 130), 4.6, 28, 230),
        engine(innerAt(C, .48, -130), innerAt(C, .48, -420), 4.6, 28, 230),
        engine([-22, 198], [-54, 264], 4.8, 26, 190),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 28, 60, 26], ['reactor', 'Reactor', -40, -30, 30]]);
  }],

  // Sculpted twin-kunai fighter (16 m)
  fighter1: ['Proxy', 'Fighter: one body of one mind. Sculpted twin kunai with a chamfered waist', (k) => {
    const C = kunai(8, 2.6, 1.8, { at: .44, grip: .14, mid: .54, dmid: .64, fuller: { yTop: .56, yBot: -.56, w: .12, d: .18, taper: .10, glow: true } }), t = trim(C, .05);
    hull(k, C, .022, { front: [gun(-4.4, 4.4, .16, .7, 'Blade gun', { n: 4 }), ...t.jets], back: [engine(innerAt(C, .45, 4.8), innerAt(C, .45, 1.0), .13, .45, 4.6), engine(innerAt(C, .45, -1.0), innerAt(C, .45, -4.8), .13, .45, 4.6), ...t.jets] });
    put(k, [['bridge', 'Mind core', .3, 1.2, .5], ['reactor', 'Reactor', -.4, -1.2, .5]]);
  }],

  // Architectural diamond-wing carrier with 12 horizontal lit launch galleries (6 front + 6 back x 7 = 84 visible Proxy fighters)
  carrier1: ['Delegation', 'Carrier: six minds, 84 Proxy fighters. Lit recessed launch galleries in sculpted diamond aprons', (k) => {
    const C = faceted(963, 590, 320, [
      [1, 0, 0, 0, 0], [.62, .17, .34, .10, .21], [.34, .38, .60, .23, .37], [.16, .86, .92, .58, .62],
      [0, 1.0, 1.0, .68, .66], [-.16, .86, .92, .58, .62], [-.34, .38, .60, .23, .37], [-.62, .17, .34, .10, .21], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .70, yBot: -.70, w: .052, d: .16, taper: .08, glow: true },
      creases: [.62, .34, .16, 0, -.16, -.34, -.62],
      belt: 0,
    }), t = trim(C, 3.2);
    const galleries = [112, 0, -112].map((y) => ({ kind: 'gallery', hold: 1, bare: 1, count: 7, a: [y, 56], b: [y, 336], w: 24, deep: 42, t: 2.2, taper: .04, n: 6, name: 'Fighter slits', load: (q) => proxy(q) }));
    hull(k, C, 1.6, {
      front: [
        gun(380, 770, 9.5, 66, 'Upper and lower blade', { n: 6 }),
        gun(-770, -380, 9.5, 66, 'Upper and lower blade', { n: 6 }),
        gun([0, 398], [0, 524], 9.0, 58, 'Blade gun', { n: 6 }),
        ...galleries,
        pd(innerAt(C, .66, 490), innerAt(C, .66, 430), 4.0, 20, 2),
        pd(innerAt(C, .66, -430), innerAt(C, .66, -490), 4.0, 20, 2),
        pd([56, 400], [56, 456], 4.0, 20, 2),
        pd([-56, 400], [-56, 456], 4.0, 20, 2),
        ...t.jets,
      ],
      back: [
        ...galleries,
        engine(innerAt(C, .46, 740), innerAt(C, .46, 340), 6.2, 38, 330),
        engine(innerAt(C, .46, -340), innerAt(C, .46, -740), 6.2, 38, 330),
        engine([0, 398], [0, 520], 6.8, 36, 300),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 52, 220, 48], ['bridge', 'Second mind core', 52, -220, 48], ['reactor', 'Reactor', -72, 0, 58]]);
  }],

  // Radiation ship: sleek twin-kunai faceted blade with broad continuous waist (584 m tall, 24 X-ray slits, 0 blind)
  role2: ['Filibuster', 'Radiation ship: two minds. A sleek twin-kunai blade that shines through an enemy hull', (k) => {
    const C = faceted(292, 65, 48, [
      [1, 0, 0, 0, 0], [.40, 1.0, 1.0, .60, .62], [.22, .74, .80, .46, .52], [.02, .50, .60, .33, .41],
      [-.16, .54, .64, .35, .43], [-.36, .82, .86, .50, .54], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .74, yBot: -.78, w: .11, d: .20, taper: .09, glow: true },
      creases: [.40, .22, .02, -.16, -.36],
      belt: .40 * 292,
    }), t = trim(C, 1.2);
    const rays = [
      { kind: 'ray', w: 2.2, deep: 14, t: .8, name: 'X-ray slits', row: row(6, (i) => { const y = 175 - i * 32; return [innerAt(C, .42, y), innerAt(C, .42, y - 20)]; }) },
      { kind: 'ray', w: 2.2, deep: 14, t: .8, name: 'X-ray slits', row: row(6, (i) => { const y = -35 - i * 32; return [innerAt(C, .42, y), innerAt(C, .42, y - 20)]; }) },
    ];
    hull(k, C, .65, {
      front: [...rays, ...t.jets],
      back: [engine(innerAt(C, .46, 200), innerAt(C, .46, 40), 2.6, 15, 140), engine(innerAt(C, .46, -40), innerAt(C, .46, -210), 2.6, 15, 140), ...t.jets],
    });
    put(k, [['bridge', 'Mind core', 10, 82, 18], ['reactor', 'Reactor', -12, -82, 20]]);
  }],

  // Siege ship: razor-tall split-diamond blade pointing UP with deep axial siege channel (2,410 m tall, 760 m wide, 500 m deep)
  role8: ['Last Word', 'Siege ship: three minds. A split diamond blade pointing up, and the whole ship is the gun', (k) => {
    const C = faceted(1205, 380, 250, [
      [1, 0, 0, 0, 0], [.56, .48, .52, .29, .32], [.14, .86, .88, .53, .55], [-.16, 1.0, 1.0, .63, .63],
      [-.36, .80, .84, .50, .53], [-.74, .36, .40, .22, .25], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .74, yBot: -.56, w: .15, d: .32, taper: .10, glow: true },
      creases: [.56, .14, -.16, -.36, -.74],
      belt: -.16 * 1205,
    }), t = trim(C, 4.4, .78);
    hull(k, C, 2.2, {
      front: [
        { kind: 'gun', a: [-660, 0], b: [860, 0], w: 22, deep: 170, taper: .24, n: 16, name: 'Hull blade' },
        pd(innerAt(C, .66, 360), innerAt(C, .66, 280), 4.2, 22, 2),
        pd(innerAt(C, .66, -340), innerAt(C, .66, -420), 4.2, 22, 2),
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .46, 740), innerAt(C, .46, 120), 8.5, 56, 560),
        engine(innerAt(C, .46, -80), innerAt(C, .46, -680), 8.5, 56, 540),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 52, 160, 56], ['reactor', 'Reactor', -72, -180, 66], ['reactor', 'Second reactor', -72, 60, 64]]);
  }],

  // Boarding ship: broad sculpted shield-diamond with recessed chevron boarding dart bays (1,216 m tall, 900 m wide, 420 m deep)
  role9: ['Good Offices', 'Boarding ship: four minds, 900 bodies in 24 darts. A broad faceted shield-diamond', (k) => {
    k.info.fine = [1.3, 8, .5];
    const C = faceted(608, 450, 210, [
      [1, 0, 0, 0, 0], [.70, .46, .44, .28, .28], [.38, .90, .86, .57, .55], [.18, 1.0, 1.0, .65, .64],
      [-.22, .80, .84, .50, .53], [-.66, .38, .44, .23, .28], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .44, yBot: -.52, w: .065, d: .18, taper: .08, glow: true },
      creases: [.70, .38, .18, -.22, -.66],
      belt: .18 * 608,
    }), t = trim(C, 2.8);
    hull(k, C, 1.4, {
      front: [
        { kind: 'bay', w: 5.4, deep: 26, t: 1.8, n: 3, name: 'Dart slits', row: row(6, (i) => { const y = 260 - i * 48; return [innerAt(C, .34, y), innerAt(C, .34, y - 34)]; }), load: (q) => mini(q, 11.5, 3, 5.5) },
        { kind: 'bay', w: 5.4, deep: 26, t: 1.8, n: 3, name: 'Dart slits', row: row(6, (i) => { const y = 200 - i * 48; return [innerAt(C, .68, y), innerAt(C, .68, y - 34)]; }), load: (q) => mini(q, 11.5, 3, 5.5) },
        { kind: 'pane', a: innerAt(C, .50, 340), b: innerAt(C, .50, 275), w: 5.5, t: 8, n: 4 },
        { kind: 'pane', a: innerAt(C, .50, -140), b: innerAt(C, .50, -340), w: 5.5, t: 8, n: 6 },
        { kind: 'pane', a: innerAt(C, .86, 200), b: innerAt(C, .86, -120), w: 4.8, t: 8, n: 6 },
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 380), innerAt(C, .42, 40), 6.2, 34, 270),
        engine(innerAt(C, .42, -40), innerAt(C, .42, -380), 6.2, 34, 270),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 36, 120, 48], ['reactor', 'Reactor', -48, -90, 52]]);
  }],

  // Tender: heaviest deep faceted diamond bulk hull with flush cold-store service bays (950 m tall, 560 m wide, 460 m deep)
  role6: ['Cooling-Off Period', 'Tender: one mind. Cold mass, metal and new bodies inside a deep faceted diamond hull', (k) => {
    k.info.fine = [1.3, 9, .4, 133, 42];
    const C = faceted(475, 280, 230, [
      [1, 0, 0, 0, 0], [.68, .48, .50, .30, .32], [.34, .90, .90, .58, .58], [.14, 1.0, 1.0, .68, .68],
      [-.14, 1.0, 1.0, .68, .68], [-.34, .90, .90, .58, .58], [-.68, .48, .50, .30, .32], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .52, yBot: -.52, w: .06, d: .14, taper: .08, glow: true },
      creases: [.68, .34, .14, -.14, -.34, -.68],
      belt: 0,
    }), t = trim(C, 2.2);
    hull(k, C, 1.2, {
      front: [
        { kind: 'bay', w: 9.5, deep: 36, t: 2.6, name: 'Cold stores', row: [[innerAt(C, .36, 128), innerAt(C, .36, 18)], [innerAt(C, .36, -18), innerAt(C, .36, -128)], [innerAt(C, .72, 108), innerAt(C, .72, -108)]], load: (q) => mini(q, 22, 7.5, 10, [.5, .5], 'tank') },
        { kind: 'pane', a: innerAt(C, .52, 260), b: innerAt(C, .52, 160), w: 5.0, t: 8, n: 5 },
        { kind: 'pane', a: innerAt(C, .52, -160), b: innerAt(C, .52, -260), w: 5.0, t: 8, n: 5 },
        { kind: 'pane', a: innerAt(C, .88, 120), b: innerAt(C, .88, -120), w: 4.2, t: 7, n: 6 },
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .42, 310), innerAt(C, .42, 90), 5.2, 34, 210),
        engine(innerAt(C, .42, -90), innerAt(C, .42, -310), 5.2, 34, 210),
        engine(innerAt(C, .72, 130), innerAt(C, .72, -130), 5.0, 32, 200),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 38, 60, 36], ['reactor', 'Reactor', -58, -40, 42]]);
  }],

  // Drone swarm: seven sculpted miniature twin-kunai drones sharing one mind
  role11: ['Whips', 'Drones: seven, and one mind is in all of them. Sculpted twin-kunai intercept drones', (k) => {
    const L = [[0, 0, 0], [-5, 9, 6], [-5, 9, -6], [-5, -9, 6], [-5, -9, -6], [-9, 0, 12], [-9, 0, -12]];
    const C = kunai(4, 1.2, 1.0, { at: .44, grip: .14, mid: .54, dmid: .64, fuller: false });
    for (const p of L) k.at(...p, (g) => hull(g, C, .012, { back: [engine(innerAt(C, .42, 2.6), innerAt(C, .42, .6), .08, .24, 2.6), engine(innerAt(C, .42, -.6), innerAt(C, .42, -2.6), .08, .24, 2.6)], front: [{ kind: 'pane', a: [-1.7, 0], b: [1.7, 0], w: .05, t: .1, n: 2 }] }));
    k.info.free = L.length; k.mod('bridge', 'Shared mind', 0, 0, 0, .5); k.mod('reactor', 'Power cell', -5, 9, 6, .4); k.marks.bridge = [0, 0, 0]; k.marks.reactor = [-5, 9, 6];
  }],

  // Mining ship: stout sculpted twin-diamond with 60% chamfered waist (198 m tall, 84 m wide, 66 m deep)
  craft2: ['Line Item', 'Mining ship: one mind. Stout twin diamonds that take a rock into their waist and cut it in slices', (k) => {
    k.info.fine = [.9, 5, .72, 49.5];
    const C = faceted(99, 42, 33, [
      [1, 0, 0, 0, 0], [.56, .84, .86, .52, .54], [.40, 1.0, 1.0, .63, .63], [.10, .60, .66, .40, .45],
      [-.10, .60, .66, .40, .45], [-.40, 1.0, 1.0, .63, .63], [-.56, .84, .86, .52, .54], [-1, 0, 0, 0, 0],
    ], {
      fuller: { yTop: .52, yBot: -.52, w: .09, d: .18, taper: .08, glow: true },
      creases: [.56, .40, .10, -.10, -.40, -.56],
      belt: .40 * 99,
    }), t = trim(C, .5);
    hull(k, C, .28, {
      front: [
        { kind: 'gun', a: [-34, 0], b: [34, 0], w: 1.8, deep: 8, name: 'Cutting blade', n: 8 },
        { kind: 'bay', w: 2.0, deep: 7, t: .5, name: 'Ore', row: [[innerAt(C, .48, 64), innerAt(C, .48, 42)], [innerAt(C, .48, -42), innerAt(C, .48, -64)]], load: (q) => mini(q, 7, 1.4, 2, [.5, .5], 'hull2') },
        ...t.jets,
      ],
      back: [
        engine(innerAt(C, .46, 74), innerAt(C, .46, 40), 1.3, 8, 48),
        engine(innerAt(C, .46, -40), innerAt(C, .46, -74), 1.3, 8, 48),
        engine(innerAt(C, .46, 22), innerAt(C, .46, -22), 1.3, 7, 44),
        ...t.jets,
      ],
    });
    put(k, [['bridge', 'Mind core', 4, 44, 7], ['reactor', 'Reactor', -6, -44, 8]]);
  }],

  // Probe: sleek sculpted twin-kunai spire (41 m tall)
  role13: ['Open Letter', 'Probe: for the Xenoforms. One mind, no weapon, and one question', (k) => {
    const C = kunai(20.5, 3.6, 2.6, { at: .44, grip: .14, mid: .54, dmid: .64, fuller: { yTop: .66, yBot: -.66, w: .12, d: .18, taper: .08 } }), t = trim(C, .06);
    hull(k, C, .035, { front: [{ kind: 'pane', a: [-13, 0], b: [13, 0], w: .14, t: .4, n: 8 }, ...t.jets], back: [engine(innerAt(C, .45, 13), innerAt(C, .45, 3), .15, .6, 7), engine(innerAt(C, .45, -3), innerAt(C, .45, -13), .15, .6, 7), ...t.jets] });
    put(k, [['sensor', 'Voice', 1.0, 0, 1.4], ['bridge', 'Mind core', .2, 3, .8], ['reactor', 'Reactor', -.6, -3, .7]]);
  }],

  // Guest shuttle: sculpted multi-bevel faceted diamond (44 m tall)
  craft1: ['Visitors’ Pass', 'Guest shuttle: one mind, and eight people of flesh in a cabin with air. With guests it turns softly', (k) => {
    const C = faceted(22, 8.2, 8.6, [
      [1, 0, 0, 0, 0], [.54, .52, .54, .32, .34], [.18, 1.0, 1.0, .64, .64], [-.18, 1.0, 1.0, .64, .64], [-.54, .52, .54, .32, .34], [-1, 0, 0, 0, 0],
    ], { creases: [.54, .18, -.18, -.54], belt: 0 }), t = trim(C, .12);
    hull(k, C, .06, { front: [{ kind: 'pane', a: [0, -4.4], b: [0, 4.4], w: .42, t: .5, taper: .3 }, ...t.jets], back: [engine(innerAt(C, .44, 15), innerAt(C, .44, 3), .34, 1.6, 9), engine(innerAt(C, .44, -3), innerAt(C, .44, -15), .34, 1.6, 9), ...t.jets] });
    k.mod('crew', 'Guest cabin', 3.0, 0, 0, 2.4); k.marks.crew = [3.0, 0, 0];
    put(k, [['bridge', 'Mind core', 1, 4.4, 1.4], ['reactor', 'Reactor', -3, -3.4, 1.6]]);
  }],

  // Tug: heavy-shouldered multi-bevel faceted diamond (46 m tall)
  craft3: ['Seconder', 'Tug: one mind. The front edges take the load, and the rest is drive', (k) => {
    k.info.fine = [.7, 4, .6];
    const C = faceted(23, 16, 15, [
      [1, 0, 0, 0, 0], [.58, .58, .58, .36, .36], [.18, 1.0, 1.0, .66, .66], [-.18, 1.0, 1.0, .66, .66], [-.58, .58, .58, .36, .36], [-1, 0, 0, 0, 0],
    ], { creases: [.58, .18, -.18, -.58], belt: 0 }), t = trim(C, .14);
    hull(k, C, .07, { front: t.jets, back: [engine(innerAt(C, .34, 15), innerAt(C, .34, 2.5), .4, 1.9, 17), engine(innerAt(C, .34, -2.5), innerAt(C, .34, -15), .4, 1.9, 17), engine(innerAt(C, .72, 12), innerAt(C, .72, -12), .4, 1.8, 17), ...t.jets] });
    put(k, [['bridge', 'Mind core', 3, 3, 2.4], ['reactor', 'Reactor', -4, 0, 3.4]]);
  }],
} };
withHeads(models, ['cng-O-ship2']);
