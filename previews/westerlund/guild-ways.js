// Where things are at the pier of Market Street, and how a ship comes and goes there. Pure: no three.js, so the drawing tool (guild-scenes.js), the live ships (guild-live.js), the gear (moor-gear.js) and the test share one way. A second here is a minute at the station
//   come(n, s)    the ship of berth n, s seconds after it came into sight, 0 to COME. It lies at the fenders from TOUCH on; then the gear takes hold of it
//   leave(n, s)   s seconds after the hoses let go, 0 to LEAVE
//     -> { p: its middle, nose: where it points, roll: bank to its right, rad, gear: 0 … 1 (moor-gear.js), burn: main engine 0 … 1, push: { side, ahead, up, turn }: what its small thrusters do, -1 … 1, side: away from the pier, solid: 0 … 1 }
export const COME = 21.5, TOUCH = 17, LEAVE = 17.5, STAND = 62 /* m that it stops beside its place */, GONE = 5600 /* m */;
const FLY = 10.6, SLIDE = [10.7, TOUCH], GRIP = [TOUCH + .5, COME], FREE = 2.6, PUSH = [2.2, 7.6], TURN = [4.2, 14.2], BURN = 13.2;
// The street is an arc: the same numbers as in spcMarket() of works-four.js. The pier is the only one of its nine that has no ship
export const R = 8600, on = (a, r, y = 0) => [Math.sin(a) * (R + r), y, -Math.cos(a) * (R + r) + R], A = .16, LONG = 2050, OUT = [-Math.sin(A), 0, Math.cos(A)], SIDE = [Math.cos(A), 0, Math.sin(A)], FROM = on(A, -330, -430);
export const pier = (t, s, y = 0) => [0, 1, 2].map((i) => FROM[i] + OUT[i] * LONG * t + SIDE[i] * s + (i === 1 ? y : 0)), BERTH = { 1: .86, 2: .70, 3: .54, 4: .38 }, OFF = 222;
export const EYE = pier(1.10, 560, 90); // the camera of the pier (VIEWS in guild-scenes.js)
// the dark between the pier and the words at the lower right: a direction from the camera, so each ship that leaves ends at the same place of the picture
const AWAY = (() => { const d = [0, 1, 2].map((i) => -OUT[i] - SIDE[i] * .07 + (i === 1 ? -.15 : 0)), l = Math.hypot(...d); return d.map((x) => x / l); })();
const clip = (x) => Math.max(0, Math.min(1, x)), mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
export const soft = (x) => { x = clip(x); return x * x * x * (x * (x * 6 - 15) + 10); }; // no speed and no push at both ends
const part = (s, [a, b]) => (s - a) / (b - a), flat = (d) => Math.atan2(dot(d, SIDE), dot(d, OUT)); // the heading: 0 out from the street, a quarter turn is away from the pier
const nose = (a, up) => { const c = Math.sqrt(1 - up * up); return [0, 1, 2].map((i) => (OUT[i] * Math.cos(a) + SIDE[i] * Math.sin(a)) * c + (i === 1 ? up : 0)); };
// the curve of an arrival: out of the dark at the right, wide of the other berths, and along the pier at its end. Four points of a Bezier curve
const curve = (n) => { const b = BERTH[n], end = pier(b, OFF + STAND, 6); return [pier(b - 2.6, OFF + 1130, -900), pier(b - 1.35, OFF + 930, -430), pier(b - .30, OFF + STAND + 120, -28), end]; };
const bez = (c, t) => { const u = 1 - t; return [0, 1, 2].map((i) => u * u * u * c[0][i] + 3 * u * u * t * c[1][i] + 3 * u * t * t * c[2][i] + t * t * t * c[3][i]); }, run = (c, t) => { const u = 1 - t; return unit([0, 1, 2].map((i) => u * u * (c[1][i] - c[0][i]) + 2 * u * t * (c[2][i] - c[1][i]) + t * t * (c[3][i] - c[2][i]))); };
const pose = { come(n, s) {
  const c = curve(n), t = 1 - (1 - clip(s / FLY)) ** 2.2 /* it only gets slower */, d = run(c, Math.min(t, .999)), k = soft((t - .55) / .45), home = pier(BERTH[n], OFF, 14), at = bez(c, t), z = soft(part(s, SLIDE));
  // it touches the fenders, gives in a little and comes to rest
  const y = Math.max(0, s - TOUCH), give = y ? -.55 * Math.sin(y * 4.4) * Math.exp(-y * 2.3) : 0;
  return { p: mix(at, home, z).map((x, i) => x + SIDE[i] * give), a: flat(d) * (1 - k), up: d[1] * (1 - k), gear: clip(part(s, GRIP)), burn: .8 * (1 - soft(s / (FLY * .62))), solid: clip(s / .9), rock: y ? .012 * Math.sin(y * 3.1) * Math.exp(-y * 1.7) : 0 };
}, leave(n, s) {
  const home = pier(BERTH[n], OFF, 14), q = pier(BERTH[n], OFF + 104, 2), end = EYE.map((x, i) => x + AWAY[i] * GONE), d = unit(sub(end, q)), full = flat(d) < 0 ? flat(d) + 2 * Math.PI : flat(d), k = soft(part(s, TURN)), x = clip(part(s, [BURN, LEAVE])) ** 2.6;
  return { p: mix(mix(home, q, soft(part(s, PUSH))), end, x), a: full * k, up: d[1] * k, gear: 1 - clip(s / FREE), burn: soft(part(s, [BURN - .5, BURN + .9])), solid: clip((LEAVE - s) / .8), rock: 0 };
} };
// the thrusters follow from the way itself: how much it wants to go faster, to which side, and how much it turns
function fly(kind, n, s) {
  const e = .06, f = pose[kind], [a, b, c] = [f(n, s - e), f(n, s), f(n, s + e)], v = (q, r) => sub(r.p, q.p).map((x) => x / e), acc = sub(v(b, c), v(a, b)).map((x) => x / e), N = nose(b.a, b.up), right = unit([N[2], 0, -N[0]].map((x) => -x)), w = (c.a - a.a) / (2 * e), dw = (c.a - 2 * b.a + a.a) / (e * e), small = (x, k) => x / Math.sqrt(x * x + k * k);
  const calm = kind === 'come' ? clip((s - FLY * .45) / 2) : clip((LEAVE - s) / 2); // far away nobody sees them
  return { p: b.p, nose: N, roll: b.rock - .20 * small(w, .5) * (kind === 'come' ? 1 - soft((s - FLY + 2) / 2) : 1), gear: b.gear, burn: b.burn, solid: b.solid, push: { side: small(dot(acc, right), 6) * calm, ahead: small(dot(acc, N), 18) * calm, up: small(acc[1], 6) * calm, turn: small(dw, .25) * calm } };
}
export const come = (n, s) => fly('come', n, clip(s / COME) * COME), leave = (n, s) => fly('leave', n, clip(s / LEAVE) * LEAVE), way = (n, s, comes) => (comes ? come : leave)(n, s);
// [x, y, w] of a point: shares of the picture, and its distance
export const seen = (m, [x, y, z]) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2, w]; };
