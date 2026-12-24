// Cohesion: how many of the pairs on board know each other. Pure, no dice, plain numbers. Law 7: docs/tasks/westerlund-mines-and-minds.md, section 3. Lines for the other files: docs/tasks/westerlund-people-lines.md
//   grow(crew, { days, danger, won })      time, and a fight that they had together
//   joined(crew, id, past), forget(crew, id), past(crew, id)     people.js calls them when somebody comes, goes or changes the ship
//   cohesion(crew, ids)                    0 strangers to 1 all know each other: a module (ids), or the whole ship (no ids)
// The Maintainer, 2026-12-24: "yes mixed crews build up cohesion over time [...] mass replacing crew can be really bad then"
// No table of pairs: crew.bond = { s: what the crew has lived through together, in days; at: { person: s on the day when they came }, was: { person: [an earlier crew, days there] } }. A pair has served together since the later one came. No bond (an old save, a crew that is not the player's): nothing yet
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), tidy = (x) => Math.round(x * 100) / 100;
// samples. days: until a pair knows each other in full; eight months, so half a new crew costs months. fight: a fight at full danger counts as so many days, because people learn in it what the others do. won: so many more after a victory. An easy target has danger 0 and teaches nothing (the Maintainer, 2026-12-23: easy targets give almost nothing)
export const BOND = { days: 240, fight: 12, won: 12 };
export const start = (crew) => (crew.bond ??= { s: 0, at: {}, was: {} });
export function grow(crew, { days = 0, danger = 0, won = false } = {}) { if (crew.own) { const B = start(crew); B.s = tidy(B.s + days + clamp(danger, 0, 1) * (BOND.fight + (won ? BOND.won : 0))); } }
const since = (B, id) => B.at[id] ?? 0;
// what goes along with a person: the crew in which they had the most time, and how much
export function past(crew, id) { const B = crew.bond; if (!B) return null; const age = tidy(B.s - since(B, id)), w = B.was[id]; return w && w[1] > age ? { band: w[0], age: w[1] } : age > 0 ? { band: crew.seed, age } : null; }
export function joined(crew, id, p = null) { if (!crew.bond && !p) return; const B = start(crew); B.at[id] = p?.band === crew.seed ? tidy(B.s - p.age) : B.s; if (p && p.band !== crew.seed) B.was[id] = [p.band, p.age]; else delete B.was[id]; } // who comes back to the old crew finds the old friends
export function forget(crew, id) { if (crew.bond) { delete crew.bond.at[id]; delete crew.bond.was[id]; } }
// all pairs without a look at each pair: sorted by the day they came, the later one of a pair decides. Only those with a common earlier crew are counted one by one
export function cohesion(crew, ids = null) {
  const B = crew.bond, l = ids ?? [...crew.id.keys()].filter((i) => crew.out[i] >= 0), n = l.length; if (!B || n < 2) return 0; const f = (d) => Math.min(1, d / BOND.days), at = new Float64Array(n), old = []; l.forEach((i, k) => { const id = crew.id[i], w = B.was[id]; at[k] = since(B, id); if (w) old.push([w[0], w[1], at[k]]); }); at.sort(); let sum = 0; for (let k = 1; k < n; k++) sum += k * f(B.s - at[k]);
  for (let a = 0; a < old.length; a++) { const [p, x, u] = old[a]; for (let b = a + 1; b < old.length; b++) { const q = old[b]; if (q[0] !== p) continue; const d = B.s - Math.max(u, q[2]); sum += f(d + Math.min(x, q[1])) - f(d); } } return clamp(sum / (n * (n - 1) / 2), 0, 1);
}
