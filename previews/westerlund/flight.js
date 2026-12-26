// The helm: from the orders of both ships it makes one smooth way for each of them for a turn of 60 s. Pure. Places in km, seconds of the rules.
//   const f = fly([a, b, …], [{ face, range }, …], { seed, pair })   f.at(k, t) → { p, v, n, up }   f.d(t, k): km from the own ship to ship k   f.end: the distance that both orders come to
// Ship 0 and the ship that it matches (pair) fly about each other. Every other ship keeps a place beside that line: its order has `by`, the degrees between the two as the own ship sees them
// a ship: { p, v, n, up, hard: how quick it is, tips: true for a star that fires from every point and may spin about its nose }
// Both ways are found together, because the distance belongs to both: the quicker ship gets more of what it wants. Damage changes a way only in the next turn.
import { SECS, add, sub, mul, dot, cross, len, unit } from './duel-law.js';
export const RANGES = { off: 150, gun: 80, close: 35 }, SIDES = { bow: 0, port: -1, star: 1 };
const MOST = 95, DRIFT = 45, ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); }, rad = Math.PI / 180;
// the distance at the end of the turn. d: now
export const meets = (ships, orders, d) => { const w = ships.map((s) => s.hard), k = Math.min(.8, 1.5 * w[0] / (w[0] + w[1])) /* who matches the other has more of the say, as long as the engines work */, mine = RANGES[orders[0].range], want = ships[1].keeps && mine < d && orders[1].range === 'off' ? d + (mine - d) * w[0] / (w[0] + ships[1].keeps * w[1]) /* it runs before you: each turn brings you a part of the way, and a bigger part when its engines are hit */ : mine * k + RANGES[orders[1].range] * (1 - k); return d + Math.max(-MOST, Math.min(MOST, want - d)); };
// v turned by an angle about the unit way u
const about = (v, u, w) => { const c = Math.cos(w), s = Math.sin(w), x = cross(u, v), q = dot(u, v) * (1 - c); return [0, 1, 2].map((i) => v[i] * c + x[i] * s + u[i] * q); };
const square = (v, u) => unit(sub(v, mul(u, dot(v, u))), Math.abs(u[1]) < .9 ? [0, 1, 0] : [1, 0, 0]); // the part of v across u
// ---- how a ship lies: a nose and an up, as a turn in four numbers, so that one can flow into the other
const quatOf = (n, up) => { const y = square(up, n), z = cross(n, y), m = [n[0], y[0], z[0], n[1], y[1], z[1], n[2], y[2], z[2]], t = m[0] + m[4] + m[8]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [s / 4, (m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s]; } if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; return [(m[7] - m[5]) / s, s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s]; } if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[2] - m[6]) / s, (m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s]; } const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; return [(m[3] - m[1]) / s, (m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4]; };
const axes = ([w, x, y, z]) => ({ n: [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], up: [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)] });
// from a to z. A turn has two sets of numbers, z and -z: the one is the short way, the other the long way. Who calls it picks one and keeps to it, or the ship would jump
const dot4 = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0), like = (q, r) => (dot4(q, r) < 0 ? q.map((x) => -x) : q), flow = (a, z, k) => { const c = dot4(a, z); if (c > .9995) { const q = a.map((x, i) => x + (z[i] - x) * k), l = Math.hypot(...q); return q.map((x) => x / l); } const w = Math.acos(c), s = Math.sin(w), p = Math.sin((1 - k) * w) / s, q = Math.sin(k * w) / s; return a.map((x, i) => x * p + z[i] * q); };
// where the nose and the up are when the ship holds this side to the other. u: the way to it, U: up across u
const lies = (face, u, U) => { const s = SIDES[face]; return s ? { n: s < 0 ? cross(u, U) : cross(U, u), up: U } : { n: u, up: U }; };

export function fly(all, wants, { seed = 1, pair = 1 } = {}) {
  const list = [0, pair, ...all.map((_, i) => i).filter((i) => i && i !== pair)], ships = list.map((i) => all[i]), orders = list.map((i) => wants[i] || {}), slot = list.reduce((m, i, j) => ((m[i] = j), m), []); // inside, the own ship is 0 and the ship that it matches is 1
  const rnd = (i) => { const x = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453; return x - Math.floor(x); }, D0 = len(sub(ships[1].p, ships[0].p)), end = meets(ships.slice(0, 2), orders, D0), e = unit(sub(ships[1].p, ships[0].p)), C = mul(add(ships[0].p, ships[1].p), .5);
  // the pair turns about its middle in a tilted plane, so that both climb and dive. A side to the enemy means a wide curve ahead, a bow a narrow one
  const N = about(square([0, 1, 0], e), e, (rnd(1) < .5 ? -1 : 1) * (18 + 26 * rnd(2)) * rad), side = SIDES[orders[0].face], sweep = side ? -side * (78 + 24 * rnd(3)) * rad : (rnd(4) < .5 ? -1 : 1) * (30 + 14 * rnd(5)) * rad, dir = (x) => about(e, N, sweep * x), gone = (x) => D0 + (end - D0) * ease(x * 1.75) /* there when the moment comes */;
  const nose = lies(orders[0].face, dir(.5), N).n, drift = mul(unit([nose[0], nose[1] * .4, nose[2]]), DRIFT), weave = [7 * (rnd(6) < .5 ? -1 : 1), 0], spin = [(rnd(7) < .5 ? -1 : 1) * (40 + 25 * rnd(11)) * rad, (rnd(8) < .5 ? -1 : 1) * (1 + (rnd(9) < .5 ? 0 : .5)) * 2 * Math.PI];
  // the others: how far each goes from the line in this turn, and to which distance
  const beside = ships.map((s, k) => { if (k < 2) return null; const w = sub(s.p, ships[0].p), d = len(w), u = unit(w), side = dot(u, cross(N, e)) < 0 ? -1 : 1, now = Math.acos(Math.max(-1, Math.min(1, dot(u, e)))) / rad, to = now + Math.max(-70, Math.min(70, (orders[k].by ?? 60) - now)), h = s.hard / (s.hard + ships[0].hard); return { by: side * to * rad, up: (rnd(20 + k) - .5) * 30 * rad, from: d, end: d + Math.max(-MOST, Math.min(MOST, (RANGES[orders[k].range] ?? 80) * (.4 + .6 * h) + d * .6 * (1 - h) - d)) }; });
  const raw = (k, t) => {
    if (k > 1) { const x = t / SECS, q = beside[k], u = dir(x), z = about(about(u, N, q.by), unit(cross(N, u)), q.up), R = q.from + (q.end - q.from) * ease(x * 1.15), w = 2 * Math.PI * (1.2 + .5 * rnd(30 + k)) * x + 6 * rnd(40 + k), a = Math.min(9, R * .13) * Math.sin(Math.PI * Math.max(0, Math.min(1, x))) ** 2; return add(add(add(raw(0, t), z, R), N, a * Math.cos(w)), cross(z, N), a * Math.sin(w)); }
    const x = t / SECS, u = dir(x), R = gone(x), s = k ? .5 : -.5, hump = Math.sin(Math.PI * Math.max(0, Math.min(1, x))) ** 2; let p = add(add(C, drift, x), u, R * s);
    if (ships[k].tips) { const w = 2 * Math.PI * 1.5 * x + 6 * rnd(10), r = Math.min(9, R * .13) * hump; p = add(add(p, N, r * Math.cos(w)), cross(u, N), r * Math.sin(w)); } else p = add(p, N, Math.min(Math.abs(weave[0]), R * .1) * Math.sign(weave[0]) * hump); // the ship of machines flies a corkscrew that no crew could stand
    return p;
  };
  // the way begins where the ship is and as fast as it is, and flows into the new one within T seconds
  const T = 26, H = .02, off = ships.map((s, k) => sub(s.p, raw(k, 0))), offV = ships.map((s, k) => sub(s.v, mul(sub(raw(k, H), raw(k, -H)), 1 / (2 * H)))), place = (k, t) => { const x = Math.max(0, Math.min(1, t / T)), a = 1 - ease(x), b = t * (1 - x) ** 3 * (1 + 3 * x) * (t < T ? 1 : 0); return add(add(raw(k, t), off[k], a), offV[k], b); };
  const start = ships.map((s) => quatOf(unit(s.n), s.up || [0, 1, 0])), turn = ships.map((s, k) => { const u = k ? unit(sub(ships[0].p, s.p)) : e, want = lies(s.tips ? 'bow' : orders[k].face, u, square(N, u)).n, w = Math.acos(Math.max(-1, Math.min(1, dot(unit(s.n), want)))) / rad; return (s.tips ? 14 : 9) + w / (s.tips ? 9 : 6.8); });
  const lie = (k, t) => { const u = unit(sub(place(k ? 0 : 1, t), place(k, t))), x = t / SECS, U = about(square(N, u), u, ships[k].tips ? spin[1] * ease(x * 1.1 - .05) : spin[0] * Math.sin(2 * Math.PI * x) * Math.min(1, Math.max(0, x) * 4)), L = lies(ships[k].tips ? 'bow' : orders[k].face, u, U); return quatOf(L.n, L.up); };
  // the sign of each second, one after the other, begun so that the ship takes the short way
  const signs = ships.map((s, k) => { const l = [lie(k, 0)]; for (let t = 1; t <= SECS; t++) l.push(like(lie(k, t), l[t - 1])); const m = Math.round(Math.min(SECS, turn[k] * .55)); return dot4(start[k], l[m]) < 0 ? l.map((q) => q.map((x) => -x)) : l; });
  const at = (i, t) => {
    const k = slot[i], p = place(k, t), h = .25, v = mul(sub(place(k, t + h), place(k, t - h)), 1 / (2 * h)), q = axes(flow(start[k], like(lie(k, t), signs[k][Math.round(Math.max(0, Math.min(SECS, t)))]), ease(t / turn[k])));
    return { p, v, ...q };
  };
  return { at, end, d: (t, k = pair) => len(sub(place(slot[k], t), place(0, t))), turn: all.map((_, i) => turn[slot[i]]) };
}
