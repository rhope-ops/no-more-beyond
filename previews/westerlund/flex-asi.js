// Aggregated Synthetic Intelligence, the flexible cruiser. A black spar with eight seats cut into it, and in the seats lie splinters. Every splinter has the same root and no two have the same body, because each was grown for one purpose and will be melted after it.
// It does not hide the seams. It calculated that a seam costs less than a wrong guess
import { M } from './kit.js';
import * as A from './shard-asi.js';
const { cos, sin } = Math, { add, sub, dot, cross, unit } = A.vec, X = [1, 0, 0];
export const asiFlex = (k) => { const r = .24, c = [2, 1];
  const S = A.hone(A.sliver(-318, 372, 33, 40, 39, 30, { tip: [4, -7], at: [.36, .27, .31, .42], st: .34 }), 7, 23);
  // a seat: [x of its rear end, angle, length, half width of the splinter, half thickness, what it is for]
  const SEAT = [[72, .35, 162, 15, 9, 'graser'], [40, 1.75, 158, 17, 10, 'traps'], [66, 3.35, 172, 14, 9, 'plain'], [22, 4.85, 176, 16, 10, 'ears'], [-150, 1.05, 172, 17, 10, null], [-128, 2.6, 142, 15, 9, 'graser'], [-172, 4.1, 196, 16, 11, 'traps'], [-140, 5.65, 150, 14, 9, 'ears']];
  const frame = (a) => { const R = [0, cos(a), sin(a)]; return [R, cross(X, R)]; }, at = (x, a, up, t = 0) => { const [R, T] = frame(a); return add(add([x, ...c], R, up), T, t); };
  const seats = SEAT.map(([x, a, L, w, h, kind], i) => { const [R] = frame(a), d = Math.min(A.depth(S, [x + L * .1, ...c], R), A.depth(S, [x + L * .62, ...c], R)), f = d - h * 1.25; const box = A.crystal([[-6, f + 1, w * .9], [L * .18, f, w * 1.22], [L * .7, f, w * 1.12], [L * 1.02, f + 5, w * .4]].flatMap(([u, up, t]) => [-1, 1].flatMap((e) => [at(x + u, a, up, e * t), at(x + u, a, d + 60, e * (t + 3))]))); return { x, a, L, w, h, kind, i, d, f, box, R }; });
  // the spar, in four pieces that break apart, with the seats cut out of it. The lance lies in its middle
  const bore = A.prism(-250, 420, A.rect(8, 8, ...c), A.rect(5, 5, ...c));
  A.split(k, S, [[unit([1, .15, -.3]), -96], [unit([1, -.25, .2]), 92], [unit([.12, .3, 1]), 3]], r, { pit: [bore, ...seats.map((s) => s.box)], name: 'Spar' });
  A.lance(k, -240, 256, ...c, 7, 3.6, { n: 34 }); A.mind(k, -266, 4, 2, 6); A.heart(k, -290, 3, 1, 6); A.slit(k, -318.4, [-9, -7], [12, 9], 1.9, 14); A.slit(k, -318.4, [12, -8], [-9, 8], 1.5, 12);
  for (const s of seats) { const { x, a, L, w, h, kind, i, d, f, R } = s, [, T] = frame(a);
    // the root of the seat: twin visible dark-steel collar rails anchoring every splinter to the spar
    for (const e of [-1, 1]) A.rod(k, at(x + L * .04, a, f + 1.4, e * w * .92), at(x + L * .92, a, f + 1.4, e * w * .84), 1.4, 2.2, 'mach3');
    for (const u of [.16, .52]) for (const e of [-1, 1]) A.rod(k, at(x + L * u, a, f - 2, e * w * .5), at(x + L * u + 7, a, f + 3.4, e * w * .42), 1.3, 3.2, 'mach2');
    // the empty seat: recessed bulkhead frame, two rails, three pairs of open claws, and a cold light at the root of each
    if (!kind) { for (const e of [-1, 1]) A.rod(k, at(x + L * .06, a, f + 1.2, e * w * .6), at(x + L * .82, a, f + 1.2, e * w * .5), 1.4, 1.8, 'mach3'); for (const u of [.06, .82]) k.strut(at(x + L * u, a, f + 1.4, -w * .88), at(x + L * u, a, f + 1.4, w * .88), 1.4, 'mach3', M.bare, 6); for (const u of [.14, .4, .66]) { for (const e of [-1, 1]) { A.rod(k, at(x + L * u, a, f, e * w * .98), at(x + L * u + 4, a, f + h * 1.5, e * w * 1.12), 1.6, 2.6, 'mach3'); A.rod(k, at(x + L * u + 4, a, f + h * 1.5, e * w * 1.12), at(x + L * u + 7, a, f + h * 1.95, e * w * .72), 1.1, 1.9, 'mach3'); } const p = at(x + L * u + 3, a, f + 1.3, -w * .34), q = at(x + L * u + 3, a, f + 1.3, w * .34); k.strut(p, q, .5, 'engine', M.glow, 4); } continue; }
    const p = at(x, a, f + h * .95), sh = [[.34, .24, .3, .4], [.55, .4, .46, .3], [.28, .5, .36, .6], [.48, .3, .26, .5]][i % 4], B = A.lay(A.hone(A.sliver(-L * .03, L, w * (.82 + .1 * (i % 3)), w * (1.02 - .08 * (i % 4)), h * (1.1 + .22 * ((i * 3) % 4)), h * .8, { tip: [h * (.2 + .3 * (i % 3)), w * .34 * (i % 2 ? 1 : -1)], at: sh, st: .36 }), 3.4, i + 5), p, a, .012 + .012 * (i % 3)), m = A.middle(B);
    k.sec('Splinter', m, [.3, R[1], R[2]], (q) => { const top = A.depth(B, m, R), g = (u, up, t = 0) => add(add(add(m, X, u), R, up), T, t);
      if (kind === 'graser') { const o = A.crystal([[-L * .2, -1, 4.4], [L * .24, -1, 4]].flatMap(([u, up, t]) => [-1, 1].flatMap((e) => [g(u, up, e * t), g(u, up + 40, e * t)]))); A.draw(q, A.hollow([B], o), r); const n = g(L * .23, top * .42 + h * 1.1); /* it stands high enough to clear the spar ahead of it */ for (const u of [.1, .2]) A.rod(q, g(L * u, top * .2), g(L * u + 3, top * .42 + h * .9), 2, 3, 'mach2'); A.graser(q, n[0], n[1], n[2], 4, L * .4, { turn: a, n: 11 }); }
      else if (kind === 'traps') { const U = [-.22, -.07, .08, .22].map((u) => u * L), o = U.map((u) => A.crystal([[u - 5.6, 5], [u + 5.6, 4.6]].flatMap(([v, t]) => [-1, 1].flatMap((e) => [g(v, -h * .3, e * t), g(v, 40, e * t)])))); A.draw(q, o.reduce((l, t) => A.hollow(l, t), [B]), r); for (const u of U) A.trap(q, ...g(u, top * .45), 3.4); }
      else if (kind === 'ears') { A.draw(q, B, r); const F = A.frame(A.faceTo(B, R)); A.ear(q, F, 0, 0, .6, 9, 3, 5.4); }
      else { const [f1, b1] = A.cut(B, unit([1, .3, .5]), dot(unit([1, .3, .5]), m), 3); for (const s1 of [f1, b1]) if (s1.length) A.draw(q, s1, r); A.rod(q, g(-9, 0), g(9, 0), 2.2, 3.4, 'mach2'); q.mod('drones', 'Fighter slot', ...m, 8); }
    }, { tear: 1, dist: 90 }); }
};
