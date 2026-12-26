// 1. The player picks a place, then the final angle. The ship flies a graceful arc
import { V, film, ease, ramp, mix, sat, pose, ghost, jets, dust, WORLD, quat, way as along } from './tools.js';
const L = 11.6, GO = 3.4, END = 10.4, rad = Math.PI / 180, dir = (a, y = 0) => V(Math.cos(a * rad), y, Math.sin(a * rad)).normalize(), TAN = dir(94, .03), FACE = dir(152), TURN = 58 * rad, D = V(570, 60, 560);
const P = [V(0, 0, 0), V(330, 6, -6), D.clone().addScaledVector(TAN, -320), D];
// the way in 400 steps of time: a soft start, a long soft stop. The nose turns a little more than the way from the first second on, so that the final angle is there when the ship is
const N = 400, WAY = (() => { const at = [], len = [0], cum = [0], out = []; for (let i = 0; i <= 1000; i++) { at.push(along(P, i / 1000, V())); if (i) len.push(len[i - 1] + at[i].distanceTo(at[i - 1])); }
  for (let i = 1; i <= N; i++) { const k = (i - .5) / N; cum.push(cum[i - 1] + ease(k / .3) * ease((1 - k) / .42)); }
  for (let i = 0, j = 0; i <= N; i++) { const l = cum[i] / cum[N] * len[1000]; while (j < 999 && len[j + 1] < l) j++; const k = sat((j + (l - len[j]) / (len[j + 1] - len[j])) / 1000), d = V(); along(P, k, V(), d); out.push({ k, p: along(P, k, V()), a: Math.atan2(d.z, d.x) + TURN * ease(i / N), y: d.y / d.length() }); } return out; })();
const look = (t, key) => { const x = sat((t - GO) / (END - GO)) * N, i = Math.min(N - 1, Math.floor(x)); return key === 'p' ? WAY[i].p.clone().lerp(WAY[i + 1].p, x - i) : mix(WAY[i][key], WAY[i + 1][key], x - i); };
const soft = (t, key, h = .8) => { let s = 0; for (let i = -6; i <= 6; i++) s += look(t + i * h / 6, key); return s / 13; };
const pace = (t) => look(t, 'k'), rate = (t) => (soft(t + .1, 'a') - soft(t - .1, 'a')) / .2, UP = V(0, 1, 0);
const go = (t, A) => { const a = soft(t, 'a'), f = V(Math.cos(a), soft(t, 'y'), Math.sin(a)).normalize(), side = V().crossVectors(f, UP).normalize(), lean = Math.tan(rate(t) * 1.0), p = look(t, 'p'), u = UP.clone().addScaledVector(side, lean).normalize(); if (A) pose(A, p, f, u); return { p, f, u }; };
export const arc = { length: L, words: [[.2, 1.75, 'Pick a place'], [1.75, 3.4, 'Pick the final angle'], [3.4, 6.4, 'The ship flies the arc'], [6.4, 9.6, 'It tilts, rolls and turns on the way'], [9.6, L, 'In place, nose where you want it']],
  make: film({ loop: L, sky: { a: '#05070b', b: '#2a3a4c', c: '#4a3020', dust: .5 }, sun: 900, sunAt: [330, 0, 200], light: [1.05, .6, .6], ships: [['A', 'exuProle1', 0, 0, 0], ['G', 'exuProle1', 570, 60, 560]], shots: [[0, { p: [-150, 520, 640], l: [300, -40, 230], f: 46 }]] }, (api) => {
    const { A, G, fx, scene, ctx } = api; ctx.cam = api.cam; WORLD(scene, { p: [9500, -6200, -13500], r: 6800 }); const show = ghost(G), q0 = quat(TAN, V(0, 1, 0)), q1 = quat(FACE, V(0, 1, 0)), way = [V(-150, 520, 640), V(-90, 430, 830), V(120, 270, 930), V(345, 165, 885)], l0 = V(300, -60, 220), p = V(), vel = V(); ctx.D = D; ctx.P = P;
    return (t, from, look) => { const s = go(t, A), s2 = go(t + .1), moving = ramp(t, GO, GO + .7) * (1 - ramp(t, 8.2, 10)); A.step(t, .12 + 1.05 * moving);
      const turn = -rate(t), on = sat(Math.abs(turn) * 1.5) * ramp(t, GO, GO + .4) * .7; jets(fx, A, -turn, on);
      G.g.quaternion.copy(q0).slerp(q1, ease((t - 2) / 1.25)); G.g.position.copy(D); G.g.updateMatrixWorld(true); show(ramp(t, 1.75, 2) * (1 - ramp(t, 8, 9.6)) * 1.15);
      const k = ease((t - 3.2) / 7.4) * .6 + sat((t - 3.2) / 8.4) * .4; along(way, k, from); api.cam.fov = mix(56, 42, ramp(t, 3.4, 10)); look.copy(l0).lerp(p.copy(s.p).addScaledVector(s.f, 14), ramp(t, 3.6, 9.4)); vel.copy(s2.p).sub(s.p).multiplyScalar(5); dust(fx, s.p, V(), t, 60, 900, .4); };
  }),
  over(pen, t, { P, D }) { const { at, ring, dot, line, sat: S } = pen, d = at(D); const tap = S((t - 1.05) * 3), off = 1 - S((t - 8.4) * 1.2), here = pace(t);
    // the way, as points of light
    if (t > 1.2 && off > 0) for (let i = 1; i < 34; i++) { const k = i / 34, u = 1 - k, q = V(0, 0, 0); for (const [j, w] of [u * u * u, 3 * u * u * k, 3 * u * k * k, k * k * k].entries()) q.addScaledVector(P[j], w); const a = at(q), s = S((t - 1.2) * 3.2 - k); if (a && k > Math.max(.12, here + .13)) dot(a[0], a[1], 2.8, s * off * .85); }
    if (d && t > .25 && t < 8.5) { const k = ease(S((t - .25) / .8)), x = mix(pen.W * .36, d[0], k), y = mix(pen.H * .74, d[1], k), a = 1 - S((t - 7.4)); if (t < 1.05) { ring(x, y, 13, .95, 3, '#fff'); dot(x, y, 4, .95, '#fff'); } else { ring(d[0], d[1], 17, a, 3); if (t < 1.6) ring(d[0], d[1], 17 + 60 * tap, 1 - tap, 3, '#fff'); } }
    // the hand that turns the ship: a line from the place along the nose
    if (d && t > 1.9 && t < 5.2) { const f = TAN.clone().lerp(FACE, ease((t - 2) / 1.25)).normalize(), e = at(V().copy(D).addScaledVector(f, 190)); if (e) { const a = S((t - 1.9) * 4) * (1 - S((t - 4.2))); line(d, e, 3, a); dot(e[0], e[1], 7, a, '#fff'); if (t < 3.4) ring(e[0], e[1], 15, a * .9, 2.5, '#fff'); } } } };
