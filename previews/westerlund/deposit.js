// Resources that run out. A deposit is a body with a mass, and the hold gains exactly what the body loses. No drawing, no library.
// All in kg, m, J. A body: { id, kg, was, density, parts: { good: share of the mass }, cut }. was: kg at the start. cut: kg taken since it last broke
export const ROCK = 2000;                      // sample: J to break 1 kg of rock into pieces that a collector can swallow. Boiling it would take about 5 MJ (law), so nobody boils it
export const BIG = 20, FAULT = .15;            // sample: a body over 20 m in radius breaks in two after 15% of it is cut away
export const EFFECT = .3;                      // sample: share of the laser energy that breaks rock. The rest is heat and dust
const DUST = 1;                                // kg: the last bit is taken whole, so that a body really ends
const round = (n) => Math.max(0, n);
export const deposit = (kg, density = 2700, parts = { stone: 1 }, id = 'a') => { const sum = Object.values(parts).reduce((a, b) => a + b, 0); if (!(kg > 0) || !(density > 0) || !(sum > 0)) throw new Error('A deposit needs mass, density and parts.'); return { id, kg, was: kg, density, parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v / sum])), cut: 0, kids: 0 }; };
export const ball = (r, density, parts, id) => deposit(4 / 3 * Math.PI * r ** 3 * density, density, parts, id);
export const radius = (b) => Math.cbrt(3 * b.kg / (4 * Math.PI * b.density)); // law: volume of a ball. A film scales its rock by radius(b) / radius of { ...b, kg: b.was }
export const size = (b) => Math.cbrt(b.kg / b.was);
// Mines a body with laser energy. room: kg that the hold can still take. Gives { kg, goods, joules (used), done }
export function mine(b, joules, { effect = EFFECT, room = Infinity } = {}) {
  let kg = Math.min(round(joules) * effect / ROCK, b.kg, round(room)); if (b.kg - kg < DUST && room >= b.kg) kg = b.kg; const goods = {}; for (const k in b.parts) goods[k] = kg * b.parts[k];
  b.kg -= kg; b.cut += kg; return { kg, goods, joules: Math.min(round(joules), kg * ROCK / effect), done: b.kg <= 0 };
}
// A large body breaks when the cut is deep: null, or two bodies that hold the same mass and have the same parts. r: a random source, 0 to 1
export function split(b, r = () => .5) {
  if (radius(b) < BIG || b.cut < b.was * FAULT) return null; const k = .3 + .2 * r(), half = (q, n) => ({ ...b, parts: { ...b.parts }, id: `${b.id}.${n}`, kg: b.kg * q, was: b.kg * q, cut: 0, kids: 0 }); return [half(1 - k, 1), half(k, 2)];
}
// Work on a field for some seconds: the laser stays on the nearest body in the list until it is gone. watts: light at the rock. The list changes, and the hold { kg, goods } fills
export function work(field, hold, watts, seconds, { effect, room = Infinity, r } = {}) {
  let left = watts * seconds; const from = hold.kg || 0; hold.goods ??= {}; hold.kg = from;
  while (left > 1e-6 && field.length && room > hold.kg) { const b = field[0], step = Math.min(left, b.was * .05 * ROCK / (effect ?? EFFECT)), m = mine(b, step, { effect, room: room - hold.kg }); hold.kg += m.kg; for (const k in m.goods) hold.goods[k] = (hold.goods[k] || 0) + m.goods[k]; left -= Math.max(m.joules, 1e-6); if (m.done) field.shift(); else { const two = split(b, r); if (two) field.splice(0, 1, ...two); } if (!m.kg) break; }
  return { kg: hold.kg - from, left: Math.max(0, left) };
}
// Who eats. kg for each person and day. law: about 0.8 kg of food (NASA planning value, packed, about 1.8). sample: water is used again, and colonies lose more of it than stations
const NEED = { colony: { food: .8, water: 12 }, station: { food: .1, water: .5 } }; // a station grows most of its own. Ships need none: the Administrator's rule
export const demand = (kind, people, days = 1) => { const n = NEED[kind] || { food: 0, water: 0 }; return { food: n.food * people * days, water: n.water * people * days }; };
