// The Congress, flexible cruiser: lean razor-faceted hollow-ground keystone blade with eight flush dark-recessed keystone sockets.
// Everything lies flush in the hull. Zero side pyramids, zero puffy lantern belly, exact X/Z bilateral symmetry.
import { M } from './kit.js';
import { V, SKIN, CER, DK, COP, EDGE } from './hull-cng.js';
import { faceted, innerAt, hull, trim, engine, put } from './star-cng.js';
const L = 44, W = 9.0, IN = 1.3;
export const cngFlex = (k) => {
  const C = faceted(306, 86, 52, [
    [1, 0, 0, 0, 0], [.66, .15, .17, .069, .071], [.38, .42, .45, .193, .189], [.16, 1.0, 1.0, .46, .42],
    [-.12, .62, .64, .285, .269], [-.46, .28, .30, .129, .126], [-.76, .09, .10, .041, .042], [-1, 0, 0, 0, 0],
  ], {
    // Machined flat spine land (d=0) so center keystones sit 100% flat inside a true planar seat
    fuller: { yTop: .64, yBot: -.66, w: .18, d: 0, taper: .08 },
    creases: [.66, .38, .16, -.12, -.46, -.76],
    belt: .16 * 306,
    shells: [{ yTop: .38, yMid: .14, yBot: -.40, zIn: .66, zOut: 1.0, xOff: .11, thick: .085, tipTop: .46, tipBot: -.48, col: 'hull3', ribStep: .24 }],
  });
  const t = trim(C, 1.1, .84), Y = [54, 108];
  // Station peak is at y = 0.16 * 306 = 49 m: center keystones sit wholly above y=49 (54..98, 108..152);
  // upper flank keystones sit wholly below y=49 (6..44, LU=38, lip=15.5, bevel=32.1..37.2 -> ZF=25.0, WF=6.4);
  // lower flank keystones sit inside y=-26..-2 (lip=15.5, bevel=26.4..30.6 -> ZFL=21.0, WFL=4.8, LL=24) — ZERO crease straddling!
  const bay = (a, b, w = W) => ({ kind: 'bay', bare: 1, a, b, w, deep: 13, taper: .49, name: 'Sealed vault' });
  const ZF = 25.0, WF = 6.4, LU = 38, ZFL = 21.0, WFL = 4.8, LL = 24;
  hull(k, C, .68, {
    front: [
      ...Y.flatMap((y) => [bay([y, 0], [y + L, 0]), bay([-y - L, 0], [-y, 0])]),
      bay([6, ZF], [6 + LU, ZF], WF),
      bay([-2 - LL, ZFL], [-2, ZFL], WFL),
      ...t.jets,
    ],
    back: [
      engine(innerAt(C, .42, 200), innerAt(C, .42, 58), 2.8, 14, 115),
      engine(innerAt(C, .42, -58), innerAt(C, .42, -200), 2.8, 14, 115),
      engine(innerAt(C, .52, 42), innerAt(C, .52, -42), 2.4, 11, 90),
      ...t.jets,
    ],
  });
  const stone = (zOff, s, u0, kind, wLoc = W, lLoc = L) => {
    const at = (u, v) => [s * (u0 + u * lLoc), zOff + v];
    const P = (u, v, d) => { const [y, z] = at(u, v); return V(k, C.X(y, z) - d, y, z); };
    const wide = (u) => wLoc * Math.min(u, 1 - u) * 2;
    let q = k;
    const flat = (A, col, mat, n) => { const c = q.c(col); for (let i = 2; i < A.length; i++) { const N = A[i - 1].clone().sub(A[0]).cross(A[i].clone().sub(A[0])); (n ? N.dot(n) : N.x) > 0 ? q.tri(A[0], A[i - 1], A[i], c, mat) : q.tri(A[0], A[i], A[i - 1], c, mat); } };
    const rails = (deep) => { for (const e of [-1, 1]) for (const u of [.34, .66]) { const v = e * (wide(u) - .7); k.strut(P(u, v, 1.8).toArray(), P(u, v * .56, deep).toArray(), .6, 'cop', COP, 4); } for (const e of [-1, 1]) for (const u of [.36, .5]) k.strut(P(u, e * wide(u) * .2, deep - .3).toArray(), P(u + .14, e * wide(u + .14) * .2, deep - .3).toArray(), .5, 'cop', COP, 4); };
    for (const [u, e] of [[.27, 1], [.73, 1], [.27, -1], [.73, -1]]) { const w = wide(u); k.strut(P(u, e * (w - IN - .5), 1.8).toArray(), P(u, e * (w - .2), 1.4).toArray(), .55, 'cop', COP, 4); }
    const a = IN / wLoc, lo = a * .5 + .012, hi = 1 - lo;
    if (!kind) { for (const e of [-1, 1]) for (const u of [.3, .5, .7]) k.strut(P(u, e * wide(u) * .45, 11).toArray(), P(u, e * wide(u) * .45, 8).toArray(), .8, 'cop', COP, 6); rails(10); for (const e of [-1, 1]) flat([P(.03, 0, 10.5), P(.5, 0, 10.5), P(.97, 0, 10.5), P(.5, e * wLoc * .97, 10.5)], 'dark', M.dark); return; }
    const mid = P(.5, 0, 4);
    k.sec('Keystone', mid.toArray(), [1, at(.5, 0)[0] * .002, at(.5, 0)[1] * .002], (g) => {
      q = g;
      const rays = (list, w, col, mat, d) => { for (const [u, v, z] of list) flat([P(u - w, v, d), P(u + w, v, d), P(u + w, z, d), P(u - w, z, d)], col, mat); };
      const slot = kind === 'blade' ? 1.8 : 0;
      for (const e of [-1, 1]) {
        const O = [lo, .5, hi];
        const Fp = () => [P(lo, 0, 1.5), P(.5, 0, 1.5), P(hi, 0, 1.5), P(.5, e * (wLoc - IN), 1.5)];
        if (!slot) flat(Fp(), kind === 'cold' ? 'hull3' : 'hull', SKIN);
        else { const uu = (v) => v / (2 * wLoc); flat([P(lo + uu(slot), e * slot, 1.5), P(.5, e * slot, 1.5), P(hi - uu(slot), e * slot, 1.5), P(.5, e * (wLoc - IN), 1.5)], 'hull', SKIN); flat([P(lo + uu(slot), e * slot, 1.5), P(hi - uu(slot), e * slot, 1.5), P(hi - uu(slot), e * slot, 7), P(lo + uu(slot), e * slot, 7)], 'cer2', CER, V(k, .1, ...at(0, -e).map((x, i) => x - at(0, 0)[i]))); }
        for (let i = 1; i < 3; i++) { const A = [O[i - 1], O[i]].map((x) => [x, e * Math.max(0, wide(x) - IN)]); flat([P(...A[0], 1.5), P(...A[1], 1.5), P(...A[1], 9), P(...A[0], 9)], 'cer2', CER, P(...A[0], 0).add(P(...A[1], 0)).multiplyScalar(.5).sub(P(.5, 0, 0))); g.strut(P(...A[0], 1.5).toArray(), P(...A[1], 1.5).toArray(), .25, 'edge', EDGE, 4); }
        g.strut(P(.5, 0, 1.5).toArray(), P(.5, e * (wLoc - IN), 1.45).toArray(), .16, 'dark', DK, 4);
      }
      const c = P(.5, 0, 2.8).toArray(), [y, z] = at(.5, 0);
      if (kind === 'blade') { g.strut(P(.16, 0, 4.0).toArray(), P(.84, 0, 4.0).toArray(), .6, 'fold', M.glow, 4); g.strut(P(.14, 0, 6.2).toArray(), P(.86, 0, 6.2).toArray(), 1.1, 'cop', COP, 4); g.mod('gun', 'Blade gun', c[0] - 3, y, z, 6).mouth('beam', c[0] + .8, y, z, 1.0, { in: 0, d: [1, 0, 0] }); }
      if (kind === 'cells') { const R = [.28, .39, .5, .61, .72]; for (const e of [-1, 1]) { rays(R.map((u) => [u, e * 1.0, e * Math.max(1.2, wide(u) - IN - 1.2)]), .022, 'dark', M.dark, 1.4); for (const u of R) { const v = e * (1.0 + Math.max(.2, (wide(u) - IN - 2.2) / 2)); g.strut(P(u, v, 1.6).toArray(), P(u, v, 1.2).toArray(), .55, 'cop', COP, 6); const p = P(u, v, 0); g.mouth('cell', p.x, p.y, p.z, .8, { d: [1, 0, 0], in: 4 }); } } g.mod('missiles', 'Missile slits', c[0] - 4, y, z, 8); g.mods.at(-1).n = 10; }
      if (kind === 'cold') { for (const e of [-1, 1]) rays(Array.from({ length: 15 }, (_, i) => .15 + i * .05).map((u) => [u, e * .6, e * Math.max(.8, wide(u) - IN - 1.0)]), .013, 'rad', [.6, .5, 0, 0], 1.4); g.mod('radiator', 'Radiator', ...c, 10); }
      if (kind === 'ray') { for (const e of [-1, 1]) for (const u of [.34, .5, .66]) { const v = e * (wide(u) - IN) * .5; g.strut(P(u - .055, v, 1.4).toArray(), P(u + .055, v, 1.4).toArray(), 1.0, 'dark', M.dark, 6); g.strut(P(u - .04, v, 1.1).toArray(), P(u + .04, v, 1.1).toArray(), .36, 'fold', M.glow, 4); const p = P(u, v, 0); g.mod('gun', 'X-ray slits', p.x - 1.5, p.y, p.z, 3).mouth('laser', p.x + .5, p.y, p.z, .6, { in: 0, d: [1, 0, 0] }); } }
      if (kind === 'shield') { for (let i = 1; i < 5; i++) { const f = 1 - i * .19; for (const e of [-1, 1]) for (const [u] of [[lo, 0], [hi, 0]]) g.strut(P(.5 + (u - .5) * f, 0, 1.4).toArray(), P(.5, e * (wLoc - IN) * f, 1.4).toArray(), .35, 'cop', COP, 4); } g.mod('gun', 'Shield emitter', ...c, 7); }
    }, { tear: 1, dist: 60 });
  };
  stone(0, 1, Y[0], 'cells'); stone(0, 1, Y[1], 'blade'); stone(0, -1, Y[0], 'cold'); stone(0, -1, Y[1], 'blade');
  stone(ZF, 1, 6, null, WF, LU); stone(ZFL, -1, 2, 'ray', WFL, LL); stone(-ZF, 1, 6, 'shield', WF, LU); stone(-ZFL, -1, 2, 'cells', WFL, LL);
  put(k, [['bridge', 'Mind core', 12, 48, 16], ['reactor', 'Reactor', -16, 48, 18]]);
};
