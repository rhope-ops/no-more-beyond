// 1. The player picks a place, then the final angle. The ship flies a graceful arc
import { V, film, ease, ramp, mix, sat, flight, ghost, jets, dust, WORLD, quat, way as along } from './tools.js';
const L = 10.4, GO = 3.5, END = 9.3, D = V(660, 70, 430), TAN = V(-.28, .02, .96).normalize(), FACE = V(-.97, -.02, -.24).normalize();
const P = [V(0, 0, 0), V(400, 10, -20), D.clone().addScaledVector(TAN, -330), D];
const pace = (t) => { const k = sat((t - GO) / (END - GO)); return k * k * (1.6 - .6 * k) * .55 + ease(k) * .45; };
export const arc = { length: L, words: [[.2, 1.75, 'Pick a place'], [1.75, 3.5, 'Pick the final angle'], [3.5, 6.6, 'The ship flies the arc'], [6.6, 9, 'It tilts, rolls and turns on the way'], [9, L, 'In place, nose where you want it']],
  make: film({ loop: L, sky: { a: '#05070b', b: '#2a3a4c', c: '#4a3020', dust: .5 }, sun: 900, sunAt: [330, 0, 200], light: [1.05, .6, .6], ships: [['A', 'exuProle1', 0, 0, 0], ['G', 'exuProle1', 660, 70, 430]], shots: [[0, { p: [-250, 560, -170], l: [300, -40, 190], f: 42 }]] }, (api) => {
    const { A, G, fx, scene, ctx } = api; ctx.cam = api.cam; WORLD(scene, { p: [9000, -5200, 15000], r: 6800 }); const go = flight(P, pace, { end: FACE, t1: 6.9, t2: 9.2, lean: 1.7 }), show = ghost(G), q0 = quat(TAN, V(0, 1, 0)), q1 = quat(FACE, V(0, 1, 0)), c0 = V(-250, 560, -170), way = [c0, V(120, 300, -480), V(560, 60, -360), V(520, 200, 110)], l0 = V(262, -84, 162), p = V(), vel = V(); let last = go(0).p; ctx.D = D; ctx.P = P;
    return (t, from, look) => { const s = go(t, A), s2 = go(t + .1), moving = ramp(t, GO, GO + .5) * (1 - ramp(t, 8.4, 9.2)); A.step(t, .12 + 1.05 * moving);
      const turn = V().crossVectors(s.f, s2.f).y / .1, on = sat(Math.abs(turn) * 1.8) * ramp(t, 6.8, 7.2) * (1 - ramp(t, 9.2, 9.6)); jets(fx, A, -turn, on);
      G.g.quaternion.copy(q0).slerp(q1, ease((t - 2) / 1.25)); G.g.position.copy(D); G.g.updateMatrixWorld(true); show(ramp(t, 1.75, 2) * (1 - ramp(t, 7.6, 9)) * 1.15);
      const k = ease((t - 3.3) / 6.4) * .55 + sat((t - 3.3) / 7.1) * .45; along(way, k, from); api.cam.fov = mix(56, 42, ramp(t, 3.4, 8)); look.copy(l0).lerp(p.copy(s.p).addScaledVector(s.f, 14), ramp(t, 3.4, 6) * .8 + .2 * ramp(t, 6, 8)); vel.copy(s2.p).sub(s.p).multiplyScalar(5); dust(fx, s.p, V(), t, 60, 900, .4); last = s.p; };
  }),
  over(pen, t, { P, D }) { const { at, ring, dot, line, sat: S } = pen, d = at(D); const tap = S((t - 1.05) * 3), off = 1 - S((t - 7.4) * 1.4), here = pace(t);
    // the way, as points of light
    if (t > 1.2 && off > 0) for (let i = 1; i < 34; i++) { const k = i / 34, u = 1 - k, q = V(0, 0, 0); for (const [j, w] of [u * u * u, 3 * u * u * k, 3 * u * k * k, k * k * k].entries()) q.addScaledVector(P[j], w); const a = at(q), s = S((t - 1.2) * 3.2 - k); if (a && k > Math.max(.12, here + .13)) dot(a[0], a[1], 2.8, s * off * .85); }
    if (d && t > .25 && t < 7.5) { const k = ease(S((t - .25) / .8)), x = mix(pen.W * .36, d[0], k), y = mix(pen.H * .74, d[1], k), a = 1 - S((t - 6.4)); if (t < 1.05) { ring(x, y, 13, .95, 3, '#fff'); dot(x, y, 4, .95, '#fff'); } else { ring(d[0], d[1], 17, a, 3); if (t < 1.6) ring(d[0], d[1], 17 + 60 * tap, 1 - tap, 3, '#fff'); } }
    // the hand that turns the ship: a line from the place along the nose
    if (d && t > 1.9 && t < 5.2) { const f = V(-.28, .02, .96).normalize().lerp(V(-.97, -.02, -.24).normalize(), ease((t - 2) / 1.25)).normalize(), e = at(V().copy(D).addScaledVector(f, 190)); if (e) { const a = S((t - 1.9) * 4) * (1 - S((t - 4.2))); line(d, e, 3, a); dot(e[0], e[1], 7, a, '#fff'); if (t < 3.4) ring(e[0], e[1], 15, a * .9, 2.5, '#fff'); } } } };
