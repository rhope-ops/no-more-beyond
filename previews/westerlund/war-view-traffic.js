// The ships of one star system for the page that shows the war (war-view.js), and the point where each one is at every hour. Pure: it reads the world and changes nothing.
//   shot(w, day before, events)   what the page needs of one day: places, ships, fights. Plain data
//   traffic(s, { system, hour })  every ship of that day and every fight, with hex, point, heading. The shape is that of asks.traffic, so that it can take its place
// The true world moves in whole days: a ship has a start, a goal, a first and a last day. The way between them is that of whereabouts() in game-map.js: a quarter of the time to the edge of the field, half of it over open space, a quarter to the goal. Here it is without steps, and it goes round the world in the middle
import { hexAt, parse, flat, fieldOf, bodyOf, sun, centre, round, deep, open } from './game-hex.js';
import { GROUND, radius as wide } from './game-stars.js';
import { HULLS } from './intel-data.js';
import { named, sort } from './ship-names.js';

export const HOURS = 24;
const job = (S) => (S.tags.includes('role:trader') ? 'freighter' : S.tags.includes('role:salvage') ? 'salvage' : 'warship');
const card = (w, id) => { const S = w.ships[id]; return { id, own: S.own, hull: S.hull, cls: HULLS[S.hull]?.cls ?? S.cls ?? 0, job: job(S), name: named(w, id), sort: sort(S), load: Object.entries(S.hold).filter(([, kg]) => kg >= 1000).sort((a, b) => b[1] - a[1]).slice(0, 3) }; };

export function shot(w, y, events = [], before = null) {
  const inside = (at) => { const k = at && hexAt(w, at); return !!k && parse(k).y === y; }, ships = {}, fights = [], gone = [];
  for (const id in w.ships) { const S = w.ships[id]; if (S.state === 'wreck' || !(S.at != null ? inside(S.at) : inside(S.from) || inside(S.to))) continue; ships[id] = { ...card(w, id), ...(S.at != null ? { at: S.at, hex: hexAt(w, S.at) } : { from: S.from, to: S.to, since: S.since, due: S.due, a: hexAt(w, S.from), b: hexAt(w, S.to) }) }; }
  const dead = new Set(), old = (id) => before?.ships[id] || (w.ships[id] && card(w, id));
  for (const e of events) if (e.kind === 'fight.end' && inside(e.place)) { const sides = e.sides.map((l) => l.map(old).filter(Boolean)); if (!sides[0].length || !sides[1].length) continue; for (const id of e.lost) dead.add(id); fights.push({ at: e.place, hex: hexAt(w, e.place), sides, lost: [...e.lost], fled: [...e.fled], won: e.won }); }
  for (const e of events) if (e.kind === 'ship.lost' && !dead.has(e.ship) && inside(e.at) && old(e.ship)) gone.push({ ...old(e.ship), at: e.at, hex: hexAt(w, e.at) });
  return { day: w.day, system: y, systems: { [y]: w.systems[y] }, places: Object.fromEntries(Object.entries(w.places).filter(([, p]) => p.system === y && !p.tags.includes('state:hidden')).map(([id, p]) => [id, { name: p.name, kind: p.kind, own: p.own, hex: p.hex, tags: p.tags }])), ships, fights, gone };
}

// ---- the way
// the hex at the edge of a field that faces a point of the system, as in game-map.js
export const edge = (w, f, pos) => { const B = bodyOf(w, `${f}:0,0`), s = sun(B), a = Math.atan2(pos[2] - s[2], pos[0] - s[0]); let R = wide(B), k; do { k = round(f, Math.cos(a) * R * .95, Math.sin(a) * R * .95); R -= .5; } while (deep(k) > wide(B)); return k; };
// from p to q in hexes, round a circle of radius r at the middle: a line, an arc, a line. u: 0 to 1, by length
export function bend(p, q, r, u) {
  const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), P = Math.hypot(...p), Q = Math.hypot(...q), line = [p[0] + dx * u, p[1] + dz * u]; r = Math.min(r, P * .999, Q * .999); if (L < 1e-9) return line;
  const t = -(p[0] * dx + p[1] * dz) / (L * L); if (t <= 0 || t >= 1 || Math.hypot(p[0] + dx * t, p[1] + dz * t) >= r) return line;
  const a = Math.atan2(p[1], p[0]), turn = Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]), way = turn < 0 ? -1 : 1, a1 = a + way * Math.acos(r / P), arc = Math.max(0, Math.abs(turn) - Math.acos(r / P) - Math.acos(r / Q)), l1 = Math.sqrt(P * P - r * r), l3 = Math.sqrt(Q * Q - r * r), l2 = arc * r; let s = u * (l1 + l2 + l3);
  const on = (b) => [Math.cos(b) * r, Math.sin(b) * r], mix = (m, n, v) => [m[0] + (n[0] - m[0]) * v, m[1] + (n[1] - m[1]) * v];
  if (s <= l1) return mix(p, on(a1), l1 ? s / l1 : 0); s -= l1; if (s <= l2) return on(a1 + way * s / r); s -= l2; return mix(on(a1 + way * arc), q, l3 ? Math.min(1, s / l3) : 1);
}
// where a ship is under way at a day with its hours. { f, x, z } in hexes of a field, or { out, land, u } over open space, or { gate } when it goes to another star
export function where(w, S, time) {
  const A = parse(S.a), B = parse(S.b), t = Math.max(0, Math.min(1, (time - S.since) / Math.max(1, S.due - S.since))); if (A.y !== B.y) return { gate: w.places[S.from] ? S.a : S.b, comes: !w.places[S.from], t };
  const on = (p, q, u) => { const m = flat(p), n = flat(q), f = fieldOf(p); if (parse(p).b === 'o') return { f, x: m[0] + (n[0] - m[0]) * u, z: m[1] + (n[1] - m[1]) * u }; const [x, z] = bend(m, n, GROUND[bodyOf(w, p).class] + .9, u); return { f, x, z }; };
  if (A.f === B.f) return on(S.a, S.b, t); const out = A.b === 'o' ? S.a : edge(w, A.f, centre(w, S.b)), land = B.b === 'o' ? S.b : edge(w, B.f, centre(w, S.a));
  if (t < .25 && A.b !== 'o') return on(S.a, out, t * 4); if (t > .75 && B.b !== 'o') return on(land, S.b, t * 4 - 3); return { out, land, u: Math.max(0, Math.min(1, (t - .25) * 2)) };
}
// the hex of such a point
export const hexOf = (w, q) => { if (q.gate) return q.gate; if (q.f) return round(q.f, q.x, q.z); const P = centre(w, q.out), Q = centre(w, q.land); return open(parse(q.out).y, P.map((v, i) => v + (Q[i] - v) * q.u)); };

export function traffic(s, { hour = 0 } = {}) { const time = s.day + hour / HOURS, ships = []; for (const id in s.ships) { const S = s.ships[id]; if (S.at != null) { ships.push({ ...S, moves: false }); continue; } const point = where(s, S, time); ships.push({ ...S, moves: true, point, hex: hexOf(s, point), fleet: `${S.own}/${S.from}/${S.to}/${S.since}/${S.due}` }); } return { day: s.day, hour, ships, fights: s.fights, gone: s.gone }; }
