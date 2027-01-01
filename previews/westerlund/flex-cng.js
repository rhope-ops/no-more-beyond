// The Congress, the flexible cruiser: sculpted multi-bevel faceted diamond-star hull with eight flush copper-keyed keystone sockets.
// Everything lies flush in the hull. Nothing hangs at the sides, and an empty place is only a deep, clean cut.
import { M } from './kit.js';
import { V, SKIN, CER, DK, COP, EDGE } from './hull-cng.js';
import { faceted, innerAt, hull, trim, engine, put } from './star-cng.js';
const L = 58, W = 14, IN = 1.8;
export const cngFlex = (k) => {
  const C = faceted(306, 240, 126, [
    [1, 0, 0, 0, 0], [.74, .22, .34, .14, .22], [.46, .58, .74, .38, .48], [.22, .84, .96, .58, .66], [.08, .88, 1.0, .64, .70],
    [-.08, .88, 1.0, .64, .70], [-.22, .84, .96, .58, .66], [-.46, .58, .74, .38, .48], [-.74, .22, .34, .14, .22], [-1, 0, 0, 0, 0],
  ], {
    // Machined flat spine land (d=0) so vertical keystones sit 100% flat inside a true planar seat (zero ridge straddling/floating!)
    fuller: { yTop: .76, yBot: -.76, w: .09, d: 0, taper: .08 },
    wings: [{ yTop: .22, yMid: 0, yBot: -.22, yTip: 0, zTip: 1.0, xRoot: .28, ridgeFrac: .18 }],
    creases: [.74, .46, .22, .08, -.08, -.22, -.46, -.74],
    belt: 0,
  });
  const t = trim(C, 1.5, .86), Y = [44, 118], Z = [34, 104], bay = (a, b) => ({ kind: 'bay', bare: 1, a, b, w: W, deep: 24, taper: .49, name: 'Sealed vault' });
  hull(k, C, .9, {
    front: [
      ...Y.flatMap((y) => [bay([y, 0], [y + L, 0]), bay([-y - L, 0], [-y, 0])]),
      ...Z.map((z) => bay([0, z], [0, z + L])),
      ...t.jets,
    ],
    back: [
      engine(innerAt(C, .46, 224), innerAt(C, .46, 62), 3.6, 22, 160),
      engine(innerAt(C, .46, -62), innerAt(C, .46, -224), 3.6, 22, 160),
      engine([0, 74], [0, 186], 3.4, 20, 130),
      ...t.jets,
    ],
  });
  const stone = (axis, s, u0, kind) => {
    const at = (u, v) => (axis === 'y' ? [s * (u0 + u * L), v] : [v, s * (u0 + u * L)]), P = (u, v, d) => { const [y, z] = at(u, v); return V(k, C.X(y, z) - d, y, z); }, wide = (u) => W * Math.min(u, 1 - u) * 2;
    let q = k;
    const flat = (A, col, mat, n) => { const c = q.c(col); for (let i = 2; i < A.length; i++) { const N = A[i - 1].clone().sub(A[0]).cross(A[i].clone().sub(A[0])); (n ? N.dot(n) : N.x) > 0 ? q.tri(A[0], A[i - 1], A[i], c, mat) : q.tri(A[0], A[i], A[i - 1], c, mat); } };
    const rails = (deep) => { for (const e of [-1, 1]) for (const u of [.34, .66]) { const v = e * (wide(u) - 1); k.strut(P(u, v, 2.2).toArray(), P(u, v * .56, deep).toArray(), .9, 'cop', COP, 4); } for (const e of [-1, 1]) for (const u of [.36, .5]) k.strut(P(u, e * wide(u) * .2, deep - .4).toArray(), P(u + .14, e * wide(u + .14) * .2, deep - .4).toArray(), .75, 'cop', COP, 4); };
    // Flush recessed bevelled rim + copper locking keys seated INSIDE the socket lip (never proud above skin)
    for (const [u, e] of [[.27, 1], [.73, 1], [.27, -1], [.73, -1]]) { const w = wide(u); k.strut(P(u, e * (w - IN - .8), 2.4).toArray(), P(u, e * (w - .2), 1.8).toArray(), .85, 'cop', COP, 4); }
    const a = IN / W, lo = a * .5 + .012, hi = 1 - lo;
    if (!kind) { for (const e of [-1, 1]) for (const u of [.3, .5, .7]) k.strut(P(u, e * wide(u) * .45, 16).toArray(), P(u, e * wide(u) * .45, 11).toArray(), 1.2, 'cop', COP, 6); rails(15); for (const e of [-1, 1]) flat([P(.03, 0, 15.5), P(.5, 0, 15.5), P(.97, 0, 15.5), P(.5, e * W * .97, 15.5)], 'dark', M.dark); return; }
    const mid = P(.5, 0, 6);
    k.sec('Keystone', mid.toArray(), [1, at(.5, 0)[0] * .002, at(.5, 0)[1] * .002], (g) => {
      q = g;
      const rays = (list, w, col, mat, d) => { for (const [u, v, z] of list) flat([P(u - w, v, d), P(u + w, v, d), P(u + w, z, d), P(u - w, z, d)], col, mat); };
      const slot = kind === 'blade' ? 2.4 : 0;
      for (const e of [-1, 1]) {
        const O = [lo, .5, hi];
        const Fp = () => [P(lo, 0, 2.0), P(.5, 0, 2.0), P(hi, 0, 2.0), P(.5, e * (W - IN), 2.0)];
        if (!slot) flat(Fp(), kind === 'cold' ? 'hull3' : 'hull', SKIN);
        else { const uu = (v) => v / (2 * W); flat([P(lo + uu(slot), e * slot, 2.0), P(.5, e * slot, 2.0), P(hi - uu(slot), e * slot, 2.0), P(.5, e * (W - IN), 2.0)], 'hull', SKIN); flat([P(lo + uu(slot), e * slot, 2.0), P(hi - uu(slot), e * slot, 2.0), P(hi - uu(slot), e * slot, 9), P(lo + uu(slot), e * slot, 9)], 'cer2', CER, V(k, .1, ...at(0, -e).map((x, i) => x - at(0, 0)[i]))); }
        for (let i = 1; i < 3; i++) { const A = [O[i - 1], O[i]].map((x) => [x, e * Math.max(0, wide(x) - IN)]); flat([P(...A[0], 2.0), P(...A[1], 2.0), P(...A[1], 12), P(...A[0], 12)], 'cer2', CER, P(...A[0], 0).add(P(...A[1], 0)).multiplyScalar(.5).sub(P(.5, 0, 0))); g.strut(P(...A[0], 2.0).toArray(), P(...A[1], 2.0).toArray(), .34, 'edge', EDGE, 4); }
        g.strut(P(.5, 0, 2.0).toArray(), P(.5, e * (W - IN), 1.95).toArray(), .20, 'dark', DK, 4);
      }
      const c = P(.5, 0, 3.6).toArray(), [y, z] = at(.5, 0);
      if (kind === 'blade') { g.strut(P(.16, 0, 5.5).toArray(), P(.84, 0, 5.5).toArray(), .85, 'fold', M.glow, 4); g.strut(P(.14, 0, 8.2).toArray(), P(.86, 0, 8.2).toArray(), 1.6, 'cop', COP, 4); g.mod('gun', 'Blade gun', c[0] - 4, y, z, 9).mouth('beam', c[0] + 1, y, z, 1.4, { in: 0, d: [1, 0, 0] }); }
      if (kind === 'cells') { const R = [.28, .39, .5, .61, .72]; for (const e of [-1, 1]) { rays(R.map((u) => [u, e * 1.4, e * (wide(u) - IN - 2.0)]), .022, 'dark', M.dark, 1.85); for (const u of R) { const v = e * (1.4 + (wide(u) - IN - 3.4) / 2); g.strut(P(u, v, 2.0).toArray(), P(u, v, 1.5).toArray(), .8, 'cop', COP, 6); const p = P(u, v, 0); g.mouth('cell', p.x, p.y, p.z, 1.2, { d: [1, 0, 0], in: 6 }); } } g.mod('missiles', 'Missile slits', c[0] - 5, y, z, 11); g.mods.at(-1).n = 10; }
      if (kind === 'cold') { for (const e of [-1, 1]) rays(Array.from({ length: 15 }, (_, i) => .15 + i * .05).map((u) => [u, e * .8, e * Math.max(1, wide(u) - IN - 1.4)]), .013, 'rad', [.6, .5, 0, 0], 1.85); g.mod('radiator', 'Radiator', ...c, 14); }
      if (kind === 'ray') { for (const e of [-1, 1]) for (const u of [.34, .5, .66]) { const v = e * (wide(u) - IN) * .5; g.strut(P(u - .055, v, 1.9).toArray(), P(u + .055, v, 1.9).toArray(), 1.5, 'dark', M.dark, 6); g.strut(P(u - .04, v, 1.4).toArray(), P(u + .04, v, 1.4).toArray(), .50, 'fold', M.glow, 4); const p = P(u, v, 0); g.mod('gun', 'X-ray slits', p.x - 2, p.y, p.z, 4).mouth('laser', p.x + .6, p.y, p.z, .8, { in: 0, d: [1, 0, 0] }); } }
      if (kind === 'shield') { for (let i = 1; i < 5; i++) { const f = 1 - i * .19; for (const e of [-1, 1]) for (const [u] of [[lo, 0], [hi, 0]]) g.strut(P(.5 + (u - .5) * f, 0, 1.85).toArray(), P(.5, e * (W - IN) * f, 1.85).toArray(), .45, 'cop', COP, 4); } g.mod('gun', 'Shield emitter', ...c, 10); }
    }, { tear: 1, dist: 90 });
  };
  stone('y', 1, Y[0], 'cells'); stone('y', 1, Y[1], 'blade'); stone('y', -1, Y[0], 'cold'); stone('y', -1, Y[1], 'blade'); stone('z', 1, Z[0], null); stone('z', 1, Z[1], 'ray'); stone('z', -1, Z[0], 'shield'); stone('z', -1, Z[1], 'cells');
  put(k, [['bridge', 'Mind core', 22, 14, 26], ['reactor', 'Reactor', -34, 0, 32]]);
};
