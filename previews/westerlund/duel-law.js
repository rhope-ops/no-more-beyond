// The laws of the fight: numbers, turning, reach, arcs, hits. Pure. Units: km, s, km/s, degrees, points of heat and damage. Plan: docs/tasks/westerlund-movement.md. Every number is a sample that the test fights have measured (duel.test.mjs)
export const G = .0098, SECS = 60;
export const BASE = { hull: 62, hard: 3, turn: 3, long: .56, wide: .12 }; // hard: g in a hard burn. turn: degrees a second. long, wide: km, so that a side is easier to hit than a nose
export const GIMBAL = 30, turnFor = (s, u) => Math.ceil(Math.max(0, angle(s.n, u) - GIMBAL) / s.turn); // the engines can push so many degrees beside the nose, so a burn starts before the ship has turned all the way
export const GENTLE = .5, UP_AGAIN = 4; // g with the crew at its stations · seconds until it is back there after a burn
export const HEAT = { limit: 100, open: 28, closed: 18, burn: 20, start: 4, gentle: 3, fold: 20, far: 10, spool: 6, arc: .85, bubble: 4, cold: 32, glow: 60, slow: .5 };
export const ARMS = { // speed: km/s. bite: damage. far: km at which half of it is left (slug, light: of the aim; beam: of the bite). load: seconds at stations
  slug: { speed: 8, bite: 34, far: 130, load: 32, heat: 24, aim: .95 }, beam: { bite: 28, far: 155, load: 32, heat: 40, aim: 1 }, light: { speed: 12, bite: 7, far: 90, load: 18, heat: 2.5, aim: .9 }, missile: { g: 10, bite: 9, load: 90, heat: 2, life: 95 },
};
export const MOUNT = { fixed: { half: 6, far: 1, hard: 1 }, side: { half: 30, far: .6, hard: .85, heat: .6 }, // side: a battery along one flank, yaw -90 or 90: many small guns, so they do more than the great gun when near, make less heat for it, and lose their aim sooner. No arc shield of the nose reaches that far round, so a broadside costs cover
  narrow: { half: 35, far: .75, hard: .75 }, wide: { half: 110, far: .6, hard: .5 } };
export const SHIELD = { bubble: { half: 180, holds: 36, back: 5 }, arc: { half: 50, holds: 60, back: 4 } };
export const PULSE = { secs: 12, heat: 8 };
export const WEAR = .6 /* armor that a point of damage takes away: who is hit at one place again and again gets thin there */, ARMOR = { nose: 36, side: 30, stern: 8 } /* each side has its own */, FOLD = { spool: 2, range: 200, most: 400, off: .05, bare: 20, at: 30 /* s: a jump beside the enemy waits, so that it has no time left to turn. Any other jump goes at once */ }, SEEN = { cold: 140, dim: 50, away: 3 };

// ---------- three numbers as a place or a way
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a, or = [1, 0, 0]) => { const l = len(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : or; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), angle = (a, b) => Math.acos(clamp(dot(a, b), -1, 1)) * 180 / Math.PI;
// from the way a to the way b, at most so many degrees
export function toward(a, b, most) { const w = angle(a, b); if (w <= most || w < 1e-6) return b; let s = sub(b, mul(a, dot(a, b))); if (len(s) < 1e-6) s = cross(a, Math.abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0]); s = unit(s); const r = most * Math.PI / 180; return unit(add(mul(a, Math.cos(r)), s, Math.sin(r))); }
// a way in the ship: yaw degrees to the right of the nose
export const axis = (n, yaw = 0) => { if (!yaw) return n; const r = unit(cross(n, [0, 1, 0]), [0, 0, 1]), w = yaw * Math.PI / 180; return add(mul(n, Math.cos(w)), r, Math.sin(w)); };

// ---------- where to go: the burn that brings a ship to a place in one turn. s: { p, v, n, turn, hard }, share: how good its engines still are
//   -> { hard, u, a, t1, t2, end, short }   burn along u with a (km/s²) from t1 to t2; end: where it is then. short: it does not get there
export function burnTo(s, go, { secs = SECS, share = 1 } = {}) {
  const free = add(s.p, s.v, secs); if (!go) return { hard: false, u: s.n, a: 0, t1: 0, t2: secs, end: free }; const need = sub(go, free), d = len(need), u = unit(need, s.n), soft = GENTLE * G * share; if (d <= soft * secs * secs / 2 + 1e-6) return { hard: false, u, a: 2 * d / secs / secs, t1: 0, t2: secs, end: go };
  const A = s.hard * G * share, t1 = turnFor(s, u), T = Math.max(0, secs - t1), all = A * T * T / 2, short = d > all + 1e-6; if (all <= soft * secs * secs / 2) return { hard: false, u, a: soft, t1: 0, t2: secs, end: add(free, u, soft * secs * secs / 2), short: true }; /* no time to turn and burn: gentle thrust gets farther */ const t = short ? T : T - Math.sqrt(Math.max(0, T * T - 2 * d / A)); return { hard: true, u, a: A, t1, t2: t1 + t, end: add(free, u, Math.min(d, all)), short }; // burn first, then turn
}
// how far a hard burn in the way u brings the ship from where it drifts to
export const reach = (s, u, share = 1) => { const T = Math.max(0, SECS - turnFor(s, u)); return Math.max(GENTLE * G * share * SECS * SECS / 2, s.hard * G * share * T * T / 2); };

// where a ship is and where its nose points at the second t of a turn, by its own plan. want(at, t): the way that it wants to face there
export function poseAt(s, q, t, want) {
  let p = add(s.p, s.v, t); if (q.hard) { const on = clamp(t - q.t1, 0, q.t2 - q.t1), off = Math.max(0, t - q.t2); p = add(p, q.u, q.a * (on * on / 2 + on * off)); } else p = add(p, q.u, q.a * t * t / 2);
  const n = !q.hard ? toward(s.n, want(p, t), s.turn * t) : t <= q.t2 ? toward(s.n, q.u, s.turn * t) : toward(q.u, want(p, t), s.turn * (t - q.t2)); return { p, n };
}
// a rock stands between two places
export const between = (a, b, rocks) => rocks.find((r) => { const w = sub(b, a), l = dot(w, w), t = l ? clamp(dot(sub(r.p, a), w) / l, 0, 1) : 0; return len(sub(add(a, w, t), r.p)) < r.r; });
// the nearest place that is not in a rock
export function clear(p, rocks, room = 8) { for (const r of rocks) { const d = sub(p, r.p), l = len(d); if (l < r.r + room) p = add(r.p, unit(d, [0, 1, 0]), r.r + room); } return p; }

// ---------- hits
export const aimAt = (kind, d, far) => clamp(ARMS[kind].aim * Math.pow(.5, (d / far) ** 2), 0, .97);
// how wide a ship looks from there, half of it in km. n: its nose, u: the way to the shooter
export const broad = (s, n, u) => { const c = Math.abs(dot(n, u)); return .5 * (s.long * Math.sqrt(1 - Math.min(1, c * c)) + s.wide * c + s.wide); };
// Dodging. A shell goes where the ship would be. miss: km that a change of its burn has brought it away from there. A ship that burns hard also weaves (a: km/s², T: s in flight), so far away it is hard to hit even when the burn was seen. Close by the shell is there before the ship has moved its own width
// so many missiles of a wave of n get through to a ship this hot: guns shoot one or two of them down, chaff draws others away
export const lands = (n, { heat, flak, chaff }) => Math.max(0, n - (flak ? 1.4 : 0)) * seek(heat) * (chaff && heat > 15 ? heat > HEAT.glow ? .75 : .4 : 1);
export const WEAVE = .4, dodged = (miss, a, T, r) => { const w = Math.max(miss, WEAVE * a * T * T / 2); return w <= r ? 1 : Math.exp(-(((w - r) / r) ** 2)); };
// km from which a hard burn of so many g makes shells miss a ship that shows a half width r
export const dodgeFrom = (g, r) => ARMS.slug.speed * Math.sqrt(2 * r * 1.8 / (g * G));
export const beamAt = (bite, d, far) => bite / (1 + (d / far) ** 2), seek = (heat) => clamp(.25 + heat * .0075, .25, .95), flight = (d) => Math.sqrt(2 * d / (ARMS.missile.g * G));
export const section = (n, from) => { const w = angle(n, from); return w < 50 ? 'nose' : w > 130 ? 'stern' : 'side'; }, through = (bite, armor) => bite * .76 * 20 / (20 + armor);
export const foldRange = (mass, most) => (mass > most ? 0 : Math.min(FOLD.most, FOLD.range * most / mass)), foldHeat = (d) => HEAT.fold + HEAT.far * d / 100;
