// Ultramarine Interstellar Combine (UIC): Field Season (uic-R-role7), Battlecruiser Probe Carrier (~1,200 m).
// Streamlined white-ceramic central hull flanked by twin faired sponsons housing recessed axial launch/recovery flight corridors,
// electromagnetic launch rails, 28 visible docked remote craft, integrated dorsal flight-control overlook, swept telemetry mast,
// four shrouded stern fusion drives, drooped dark ceramic radiators, and flush unobstructed defensive batteries.
import { M } from './kit.js';
import './arms-nmb.js';

const U = Math.PI * 2;
const CER = [.34, .08, 0, 1], CW = [.34, .08, 0, 2], SM = [.3, .08, 0, 0], CARB = [.5, .35, 0, 1], LIT = [.2, 0, .8, 0], G = M.glass, RAD = [.55, .3, 0, 0];
const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

// Superellipse cross-section profile (n=28, exponent p=2.5) for smooth UIC ceramic fairings
const SUPER = Array.from({ length: 28 }, (_, i) => {
  const a = i / 28 * U, c = Math.cos(a), s = Math.sin(a), e = 2 / 2.5;
  return [Math.sign(c) * Math.pow(Math.abs(c), e), Math.sign(s) * Math.pow(Math.abs(s), e)];
});

const bar = (k, x, y, z, l, h, w, col, mat = M.plain) =>
  k.loft([[x - l / 2, w / 2, h / 2, y, z], [x + l / 2, w / 2, h / 2, y, z]], SQ, col, mat);

// Cut/interpolate a [x, w, h, y, z] station list at x
const cut = (S, x) => {
  let i = 0;
  while (i < S.length - 2 && x > S[i + 1][0]) i++;
  const a = S[i], b = S[i + 1];
  const t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)));
  return [x, ...[1, 2, 3, 4].map((j) => (a[j] || 0) + ((b[j] || 0) - (a[j] || 0)) * t)];
};

// Paneled ceramic shell with clean dark expansion seams
const shell = (k, S, splits, o = {}) => {
  const x0 = S[0][0], x1 = S.at(-1)[0], g = o.gap ?? 2.2, prof = o.prof || SUPER;
  k.loft(S.map(([x, w, h, y, z], i) => [i ? (i === S.length - 1 ? x - g : x) : x + g, w * .97, h * .97, y || 0, z || 0]), 'oct', 'dark', M.dark);
  const E = [x0, ...splits, x1];
  for (let i = 0; i < E.length - 1; i++) {
    const a = E[i] + (i ? g / 2 : 0), b = E[i + 1] - (i < E.length - 2 ? g / 2 : 0);
    k.loft([cut(S, a), ...S.filter((s) => s[0] > a + g && s[0] < b - g).map((s) => cut(S, s[0])), cut(S, b)], prof, 'hull', o.win?.includes(i) ? CW : CER);
  }
};

// Streamlined UIC remote probe / light strike craft (22 x 12 x 6 m) parked on staging cradles
const uicCraft = (k) => {
  k.loft([[-10, 1.8, 1.2], [-6, 4.4, 2.5], [3, 5.2, 2.4], [9, 2.4, 1.3], [11.5, .5, .4]], SUPER, 'hull', SM);
  k.loft([[4, 2.6, 1.4, 1.1], [8.5, 1.4, .8, .8]], SUPER, 'glassy', G);
  k.mir((q) => {
    q.box(-1, 0, 5.2, 11, 1.1, 4.2, 'hull', SM, { bevel: .3, taper: [.7, .6] });
    bar(q, -1, .6, 5.2, 8, .25, 1.2, 'trim', M.plain);
    q.cyl(-11.4, -9.2, .95, .7, 0, 2.1, 'dark', M.bare);
    bar(q, -11.4, 0, 2.1, .3, .7, .7, 'engine', M.glow);
  });
};

// Shrouded UIC fusion drive bell
const shroudedDrive = (k, x, y, z, r) => {
  const S = (a) => a.map(([q, f]) => [x - q * r, r * f, r * f, y, z]);
  k.loft(S([[-.4, .82], [0, 1.0], [1.4, 1.04], [1.8, .96]]), 'round', 'hull', CER, { open: true });
  k.cyl(x - r * 1.45, x - r * 1.32, r * 1.05, r * 1.05, y, z, 'trim', M.plain, 'round', { open: true });
  k.loft(S([[1.8, .92], [1.5, .94], [2.4, 1.18], [2.7, 1.16]]), 'round', 'dark', M.bare, { open: true });
  k.loft(S([[2.65, 1.10], [1.9, .86], [.5, .54], [.1, .34]]), 'round', 'dark', M.hot, { open: true });
  k.cyl(x - r * .55, x - r * .46, r * .48, r * .48, y, z, 'engine', M.glow);
  k.exhaust(x - r * 2.1, y, z, r * .92);
};

// Warm illuminated crew window strip
const ribbon = (k, x0, x1, y, z, h) => {
  const L = x1 - x0;
  k.box((x0 + x1) / 2, y, z, L, h, h * .34, 'glassy', G, { bevel: h * .08 });
  const n = Math.max(4, Math.min(18, Math.round(L / (h * 2.1))));
  for (let i = 0; i < n; i++) if (k.r() < .68) bar(k, x0 + L * (i + .5) / n, y, z + h * .18, L / n * k.rand(.4, .8), h * .46, h * .04, 'window', LIT);
};

export function fieldSeason(k) {
  // 1. CENTRAL STREAMLINED WHITE-CERAMIC HULL (x = -552 .. +600, 1,152 m hull + drive bells = 1,200 m overall)
  // Stations: [x, halfWidthZ, halfHeightY, centerY, centerZ]
  const CORE = [
    [-552, 46, 43, -1, 0],
    [-460, 54, 58, -4, 0],
    [-300, 56, 67, -5, 0],
    [0, 56, 70, -8, 0],
    [240, 55, 68, -6, 0],
    [430, 54, 54, -2, 0],
    [515, 47, 42, -3, 0],
    [568, 30, 22, -4, 0],
    [600, 4, 4, -3, 0],
  ];
  shell(k, CORE, [-460, -340, -180, -20, 150, 300, 430, 515], { gap: 2.2, win: [2, 3, 4] });

  // Clean bow sensor dome & ultramarine nose collar (replaces blunt open pipe)
  k.loft([[578, 22, 16, -3], [596, 10, 8, -3], [602, 2.5, 2.5, -3]], 'round', 'hull', CER);
  k.cyl(538, 544, 38, 36, -3, 0, 'trim', M.plain, 'round', { open: true });
  k.sensor(552, 28, 0, 14);
  for (const x of [-385, -355]) k.folder(x, -4, 0, 44);
  // Continuous armored ceramic bridge collar across stern engineering section so stern never reads as gapped
  k.loft([[-402, 55, 62, -4], [-338, 56, 65, -5]], SUPER, 'hull', CER);

  const coreTop = (x) => { const s = cut(CORE, x); return s[3] + s[2]; };
  const coreZ = (x, y) => {
    const s = cut(CORE, x), ny = Math.min(.98, Math.abs(y - s[3]) / s[2]);
    return s[1] * Math.pow(Math.max(0, 1 - Math.pow(ny, 2.5)), 1 / 2.5);
  };

  // Flush dorsal runway spine deck plate only over the flat mid-body (x = -275..240) + ultramarine edge trim
  k.box(-17.5, 61.2, 0, 515, 3.2, 62, 'hull', CER, { bevel: 1.4 });
  k.mir((q) => {
    bar(q, -17.5, 63.0, 31.2, 505, 1.4, 1.4, 'trim', M.plain);
    // Surface-hugging ultramarine bow taper trim following exact CORE hull cross-section
    const bowPts = [430, 470, 515, 550].map((x) => { const y = 26; return [x, y, coreZ(x, y) + .4]; });
    for (let i = 1; i < bowPts.length; i++) q.strut(bowPts[i - 1], bowPts[i], 1.3, 'trim', M.plain, 4);
  });
  // Flush 32-cell defensive missile block seated cleanly on the real forward dorsal hull surface (x = 350)
  k.cells(350, coreTop(350) + .2, 0, 8, 4, 7.6);
  k.hold(190, 62.6, 2, 7.2);

  // 2. INTEGRATED DORSAL FLIGHT-CONTROL OVERLOOK BLISTER & SWEPT TELEMETRY MAST (NOT a bolted cab!)
  const BLISTER = [
    [-28, 18, 5, 64],
    [12, 28, 13, 64],
    [68, 29, 15, 64],
    [124, 24, 12, 64],
    [158, 12, 4, 63],
  ];
  k.loft(BLISTER, SUPER, 'hull', CER);
  // Continuous wrap-around flight-control overlook window band facing both flight corridors
  k.mir((q) => {
    q.box(66, 72, 26.2, 114, 6.2, 4.2, 'glassy', G, { bevel: .5 });
    for (let i = 0; i < 9; i++) bar(q, 18 + i * 12, 72, 28.4, 8.5, 3.2, .4, 'window', LIT);
    bar(q, 66, 76.2, 24.4, 120, 1.4, 1.4, 'trim', M.plain);
  });
  k.marks.bridge = [65, 68, 0];

  // Swept telemetry mast directly aft of the flight-control overlook (controls the 28 remote craft)
  k.sec('Telemetry mast', [-58, 82, 0], [0, 1, 0], (q) => {
    q.loft([[-74, 6.5, 1.6, 62], [-66, 9, 22, 76], [-56, 5.5, 16, 92], [-50, 2.8, 6, 106]], SQ, 'hull', CER);
    q.box(-60, 82, 0, 4.5, 2.6, 44, 'trim', M.plain, { bevel: .5 });
    q.box(-54, 94, 0, 3.6, 2.2, 28, 'hull', SM, { bevel: .4 });
    q.mir((p) => {
      p.box(-60, 82, 21, 9, 4.2, 1.8, 'hull2', M.bare, { bevel: .3 });
      bar(p, -54, 94, 14, 5, 1.2, 1.2, 'nev', LIT);
    });
    q.sensor(-50, 108, 0, 14);
  }, { tear: 1, dist: 140 });

  // 3. TWIN FAIRED SPONSONS & RECESSED AXIAL LAUNCH/RECOVERY FLIGHT CORRIDORS (BOTH PORT & STARBOARD)
  k.mir((q) => {
    // Lower pressurized hangar vault & streamlined belly fairing staying cleanly BELOW the open launch deck (max top y = 14.0 vs deck bottom 15.75)
    const BELLY = [
      [-335, 34, 19, -20, 92],
      [-230, 56, 29, -18, 104],
      [0, 60, 32, -18, 106],
      [280, 56, 30, -18, 104],
      [410, 48, 25, -16, 98],
      [500, 36, 18, -10, 86],
    ];
    q.loft(BELLY, SUPER, 'hull', CER);

    // Outer streamlined white-ceramic sponson wall (z = 114 .. 161, smooth aero hull with ultramarine sheer stripe)
    const WALL = [
      [-332, 12, 26, 22, 118],
      [-210, 24, 34, 18, 134],
      [0, 26, 36, 18, 138],
      [280, 22, 34, 18, 132],
      [405, 18, 30, 20, 122],
      [498, 10, 24, 24, 104],
    ];
    q.loft(WALL, SUPER, 'hull', CER);
    // Ultramarine sheer stripe running cleanly along the outer sponson flank
    for (let i = 1; i < WALL.length; i++) {
      const a = WALL[i - 1], b = WALL[i];
      q.strut([a[0], a[3] - 4, a[4] + a[1] * .98], [b[0], b[3] - 4, b[4] + b[1] * .98], 2.2, 'trim', M.plain, 4);
      q.strut([a[0], a[3] + 24, a[4] + a[1] * .78], [b[0], b[3] + 24, b[4] + b[1] * .78], 1.5, 'trim', M.plain, 4);
    }
    // Illuminated lab/operations window ribbons seated cleanly on the visible outer BELLY skin (superellipse p=2.5)
    const bellyZ = (x, y) => {
      const st = cut(BELLY, x), ny = Math.min(.98, Math.abs(y - st[3]) / st[2]);
      return st[4] + st[1] * Math.pow(Math.max(0, 1 - Math.pow(ny, 2.5)), 1 / 2.5);
    };
    for (const [x0, x1] of [[-210, -110], [-95, 0], [15, 115], [130, 230]]) {
      const xm = (x0 + x1) * .5;
      ribbon(q, x0, x1, -10, bellyZ(xm, -10) + .6, 5.2);
      ribbon(q, x0, x1, -24, bellyZ(xm, -24) + .6, 4.4);
    }

    // OPEN RECESSED FLIGHT DECK CORRIDOR (x = -330 .. +300, z = 56 .. 114)
    q.box(-15, 18, 74, 634, 4.5, 34, 'dark', CARB, { bevel: .8 });
    q.box(-15, 38, 56, 632, 38, 4, 'hull2', M.bare);
    bar(q, -15, 52, 58.3, 620, 2.6, .8, 'bay', LIT);
    for (let i = 0; i < 10; i++) {
      const bx = -280 + i * 60;
      q.box(bx, 31, 58.2, 26, 18, 1.2, 'dark', M.dark);
      bar(q, bx, 41.5, 58.6, 20, 1.4, .5, 'nev', LIT);
    }
    // Dual elevated electromagnetic catapult launch rails running unbroken all the way out to the bow launch lip (x = +502)
    bar(q, 92, 21.0, 69, 822, 1.8, 2.2, 'hull2', M.bare);
    bar(q, 92, 21.0, 79, 822, 1.8, 2.2, 'hull2', M.bare);
    // Glowing pale-blue approach & catapult guide-light strips + chevron bars running straight through the open mouth
    bar(q, 92, 20.6, 61.5, 818, .9, 1.4, 'nev', LIT);
    bar(q, 92, 20.6, 86.5, 818, .9, 1.4, 'nev', LIT);
    for (let x = -310; x <= 492; x += 26) {
      bar(q, x, 20.9, 74, 5.5, .6, 12, 'bay', LIT);
    }

    // Astern sloped recovery capture ramp (x = -335..-305)
    q.at(-322, 14, 74, (p) => {
      p.box(0, 0, 0, 36, 4.5, 34, 'dark', CARB, { bevel: .8 });
      bar(p, -12, 2.6, 0, 6, .7, 30, 'nev', LIT);
    }, 0, 0, .24);

    // Outboard elevated staging cradle shelf (z = 90..113, y = 31) holding 13 parked craft + 1 craft positioned directly on the active catapult rail (14 per side = 28 total!)
    q.box(-15, 29, 101, 612, 6, 24, 'hull2', CARB, { bevel: .9 });
    bar(q, -15, 32.3, 90, 608, 1.1, 1.2, 'trim', M.plain);
    for (let i = 0; i < 13; i++) {
      const cx = -260 + i * 42;
      q.box(cx, 32.5, 101, 28, 1.2, 18, 'dark', M.dark);
      bar(q, cx, 33.2, 92.5, 20, .6, .9, 'bay', LIT);
      q.at(cx, 36.2, 101, (g) => {
        k.info.fighters = (k.info.fighters || 0) + 1;
        g.berth ? g.berth('fighter1', [1, 0, 0], uicCraft) : uicCraft(g);
      });
    }
    // 14th craft per side poised on the active forward electromagnetic launch rail ready for launch!
    q.at(245, 24.4, 74, (g) => {
      k.info.fighters = (k.info.fighters || 0) + 1;
      g.berth ? g.berth('fighter1', [1, 0, 0], uicCraft) : uicCraft(g);
    });

    // COVERED FORWARD CATAPULT LAUNCH TUNNEL (x = +300 .. +502, z = 54 .. 114)
    // Sleek white ceramic roof fairing blended cleanly into the sponson nose with wide, 100% unobstructed launch mouth
    q.loft([
      [296, 32, 6.5, 48, 84],
      [410, 31, 6.0, 47, 82],
      [498, 25, 4.5, 45, 78],
    ], SUPER, 'hull', CER);
    q.box(400, 18, 76, 204, 4.5, 46, 'dark', CARB, { bevel: .8 });
    q.box(400, 32, 55, 204, 28, 3.5, 'dark', M.dark);
    // Clean ultramarine accent lips bordering the wide-open launch mouth (zero obstructing bars!)
    bar(q, 499, 43.2, 78, 3.0, 2.2, 46, 'trim', M.plain);
    bar(q, 499, 19.2, 78, 3.0, 2.2, 46, 'trim', M.plain);
    bar(q, 499, 31, 56.5, 3.0, 24, 2.2, 'trim', M.plain);
    bar(q, 499, 31, 100, 3.0, 24, 2.2, 'trim', M.plain);
  });

  // 4. ARMORED STERN ENGINEERING, REACTOR, FOUR SHROUDED FUSION DRIVE BELLS & DROOPED RADIATOR WINGS
  k.sec('Stern', [-440, 0, 0], [-1, 0, 0], (q) => {
    q.marks.reactor = [-440, -4, 0];
    q.mod('reactor', 'Reactor', -440, -4, 0, 32);
    q.loft([[-554, 48, 44, -1], [-534, 51, 48, -2]], SUPER, 'hull2', M.bare);
    q.cyl(-536, -528, 49, 49, -1, 0, 'trim', M.plain, 'round', { open: true });
    for (const ey of [-19, 19]) for (const ez of [-21, 21]) shroudedDrive(q, -552, ey - 1, ez, 16.5);
    q.mir((p, s) => {
      p.sec(s > 0 ? 'Starboard radiator' : 'Port radiator', [-455, -20, 112], [-.15, -.1, 1], (w) => {
        w.at(-458, -10, 56, (r) => {
          r.box(0, 0, 56, 152, 4.2, 112, 'rad', RAD, { bevel: .8 });
          r.box(74, 0, 56, 7, 5.4, 114, 'hull', CER, { bevel: .8 });
          r.box(-74, 0, 56, 7, 5.4, 114, 'hull', CER, { bevel: .8 });
          for (const rz of [28, 56, 84, 110]) r.box(0, 0, rz, 146, 5.0, 2.8, 'hull2', M.bare);
          for (let rx = -56; rx <= 56; rx += 22) bar(r, rx, 2.3, 56, 1.4, .5, 108, 'hot', [.5, .3, .15, 0]);
        }, .18, 0, 0);
      }, { tear: 1, dist: 160, ang: 1.5 });
    });
  }, { dist: 140 });

  // 5. UNOBSTRUCTED DEFENSIVE ARMAMENT (8 rail turrets, 6 flank laser turrets, 10 PD mounts = 24 guns, 0 blind!)
  // Thick solidly seated armored barbettes extending deep into the exact lofted hull surface so zero mounts float or overhang
  for (const [rx, ry, ang] of [[440, 50.5, 0], [250, 62.5, 0], [-175, 63.0, Math.PI], [-360, 61.0, Math.PI]]) {
    k.box(rx, ry - 6.0, 0, 30, 13, 24, 'hull', CER, { bevel: 1.4 });
    k.rail(rx, ry + .5, 0, 12.5, { ry: ang });
  }
  k.at(0, 0, 0, (q) => {
    for (const [rx, ry, ang] of [[360, 64, 0], [140, 76, 0], [-140, 76, Math.PI], [-340, 68, Math.PI]]) {
      q.box(rx, ry - 5.5, 0, 30, 12, 24, 'hull', CER, { bevel: 1.4 });
      q.rail(rx, ry + .5, 0, 12.5, { ry: ang });
    }
  }, Math.PI);

  k.mir((q) => {
    for (const [lx, lz] of [[315, 152], [0, 162], [-235, 154]]) {
      q.box(lx, 12, lz - 6, 26, 20, 14, 'hull', CER, { bevel: 1.4 });
      q.at(lx, 12, lz + 1, (p) => p.laser(0, 0, 0, 12.5), U / 4);
    }
    for (const [px, py, pz] of [[400, 49, 122], [-15, 53, 138], [-275, 49, 126]]) {
      q.box(px, py - 5, pz, 16, 11, 16, 'hull', CER, { bevel: 1.0 });
      q.guard(px, py + .4, pz, 6.8);
    }
    q.at(0, 0, 0, (p) => {
      for (const [px, py, pz] of [[210, 52, 102], [-210, 52, 102]]) {
        p.box(px, py - 5, pz, 16, 11, 16, 'hull', CER, { bevel: 1.0 });
        p.guard(px, py + .4, pz, 6.8);
      }
    }, Math.PI);
  });
}
