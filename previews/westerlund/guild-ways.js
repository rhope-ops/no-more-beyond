// Where things are at the pier of Market Street, and how a ship comes and goes there. Pure: no three.js, so the pictures (guild-scenes.js), the page (ff-ways.js) and the test share one way
//   way(n, s)   the ship of berth n, s seconds after it cast off, 0 to SECS -> { p: its middle, nose: where it points, turn: 0 nose out from the street … 1 nose to the dark, slide: m that the gangway went back, burn: 0 to 1, far: m from the berth }
//   An arrival is the same way backward: it comes in tail first, brakes with its engine, turns and slides to the pier
//   steps(n, m, N)   N moments of this way, closer together where the picture changes fast. m: camera of the picture (projection x inverse world)
export const SECS = 9, TURNS = [1.7, 6.1], BURNS = 5, SIDEWAYS = 118 /* m to the side before it turns: its own half length and some air */, GONE = 5600 /* m */;
// The street is an arc: the same numbers as in spcMarket() of works-four.js. The pier is the only one of its nine that has no ship
export const R = 8600, on = (a, r, y = 0) => [Math.sin(a) * (R + r), y, -Math.cos(a) * (R + r) + R], A = .16, LONG = 2050, OUT = [-Math.sin(A), 0, Math.cos(A)], SIDE = [Math.cos(A), 0, Math.sin(A)], FROM = on(A, -330, -430);
export const pier = (t, s, y = 0) => [0, 1, 2].map((i) => FROM[i] + OUT[i] * LONG * t + SIDE[i] * s + (i === 1 ? y : 0)), BERTH = { 1: .86, 2: .70, 3: .54, 4: .38 }, OFF = 222;
export const EYE = pier(1.10, 560, 90); // the camera of the pier (VIEWS in guild-scenes.js)
// the dark between the pier and the words at the lower right: a direction from the camera, so each ship ends at the same place of the picture
const AWAY = (() => { const d = [0, 1, 2].map((i) => -OUT[i] - SIDE[i] * .18 + (i === 1 ? -.16 : 0)), l = Math.hypot(...d); return d.map((x) => x / l); })();
const clip = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { x = clip(x); return x * x * x * (x * (x * 6 - 15) + 10); }, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), sub = (a, b) => a.map((x, i) => x - b[i]), unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
const flat = (d) => { const a = Math.atan2(d.reduce((n, x, i) => n + x * SIDE[i], 0), d.reduce((n, x, i) => n + x * OUT[i], 0)); return a < 0 ? a + 2 * Math.PI : a; }; // the heading: 0 out from the street, a quarter turn is away from the pier. It always turns that way, never over the pier
export function way(n, s) {
  const p0 = pier(BERTH[n], OFF, 14), q = pier(BERTH[n], OFF + SIDEWAYS, 4), end = EYE.map((x, i) => x + AWAY[i] * GONE), d = unit(sub(end, q)), x = clip((s - BURNS) / (SECS - BURNS)) ** 2.5, turn = smooth((s - TURNS[0]) / (TURNS[1] - TURNS[0])), a = flat(d) * turn, up = d[1] * turn, c = Math.sqrt(1 - up * up);
  return { p: mix(mix(p0, q, smooth((s - .7) / 5)), end, x), nose: [0, 1, 2].map((i) => (OUT[i] * Math.cos(a) + SIDE[i] * Math.sin(a)) * c + (i === 1 ? up : 0)), turn, slide: 74 * smooth(s / 1.5), burn: smooth((s - BURNS + .25) / .8), far: x * Math.hypot(...sub(end, q)) };
}
// how far it turns, in degrees
export const angle = (n) => flat(way(n, SECS).nose) * 180 / Math.PI;
// [x, y, w] of a point: shares of the picture, and its distance
export const seen = (m, [x, y, z]) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2, w]; };
export function steps(n, m, N) {
  const M = 900, a = angle(n), at = (i) => { const w = way(n, SECS * i / M), q = seen(m, w.p); return [q[0] / .012, q[1] / .012 * 9 / 16, Math.log(q[2]) / .075, w.turn * a / 3.4, w.slide / 9, w.burn / .25]; }, sum = [0]; let was = at(0);
  for (let i = 1; i <= M; i++) { const q = at(i); sum.push(sum[i - 1] + Math.hypot(...q.map((x, j) => x - was[j]))); was = q; }
  const out = []; for (let k = 0, i = 0; k < N; k++) { const goal = sum[M] * k / (N - 1); while (i < M && sum[i] < goal - 1e-9) i++; out.push(+(SECS * i / M).toFixed(3)); } return out;
}
