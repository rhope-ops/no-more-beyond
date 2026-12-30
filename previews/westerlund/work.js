// Who works how well at a module, outside of a fight (in a fight: pace() in crew.js). Pure, no dice. Plan: docs/tasks/westerlund-crew-4.md
//   work(crew, ids, 'electronics', { need: 3, place: { heat: .2 }, player })   ->  { good, speed, waste, risk, mood }, 1 = an average crew at full number
//   assign(crew, places, { player, posts })                                       ->  { person id: key }, the automatic choice for everybody without a post
// The Administrator, 2026-12-23: "the nature of the crew interacting it with it affects how much is earned or used". Every number is a sample
// All of it reads only traits that show, so no number here tells a hidden one
import { DEPT, KIND } from './people.js';
import { nature, reach, factor, will, open, perksOf, DEPARTMENTS } from './staff.js';
import { effects } from './perks.js'; import { together, whole } from './crew-mix.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
// the department that does a work: its leader counts
export const DOES = { command: 'command', gun: 'gunnery', missiles: 'gunnery', reactor: 'engineering', drive: 'engineering', shield: 'engineering', refine: 'engineering', make: 'engineering', electronics: 'engineering', repair: 'control', sensor: 'sensors', lab: 'sensors', medical: 'medical', rest: 'medical', cargo: 'deck', farm: 'deck', mine: 'deck', wreck: 'deck', hangar: 'deck' };
// how well a kind fits a work. A word that is not here: 1
export const FIT = {
  person: { farm: 1.15, lab: 1.1 }, cyborg: { mine: 1.25, wreck: 1.25, refine: 1.15, repair: 1.1, lab: .9, farm: .8 }, xeno: { lab: 1.25, repair: 1.1, wreck: 1.1 },
  machine: { electronics: 1.3, refine: 1.2, farm: .8, repair: .8, wreck: .8, medical: .7, lab: .4 }, body: { lab: 1.2, electronics: 1.15, mine: 1.1, wreck: 1.1, farm: .6 }, tissue: { farm: 1.2, wreck: 1.2, mine: 1.1, refine: .9, repair: .8, lab: .8, electronics: .6 },
};
// what a kind loses at most in a hot place, at hard work, near strange matter (nevenite, Xenoform and Demiurge things)
export const BEARS = { person: { heat: .35, hard: .35, strange: .4 }, cyborg: { heat: .05, hard: .05, strange: .3 }, xeno: { heat: .15, hard: .1, strange: 0 }, machine: { heat: .1, hard: 0, strange: .3 }, body: { heat: .15, hard: 0, strange: .2 }, tissue: { heat: .1, hard: .1, strange: .1 } };
export const LOW = .4, HIGH = 1.8, FAST = 1.3, SETTLE = 2, LOST = .05, RISK = .0005; // limits of one person. FAST: more hands than that do not help. SETTLE: days until a new post counts in full. LOST: share of the material that an average crew loses. RISK: accidents for each person and day
const strain = (kind, place = {}) => sum(Object.keys(BEARS[kind]), (k) => BEARS[kind][k] * clamp(place[k] || 0, 0, 1));
// what counts for the whole ship: the team factor of each department and the perks. Work it out one time for many calls
export function frame(crew, { player = null, ship = null } = {}) {
  const O = open(ship || { parts: [], crew: { length: crew.n } }), E = effects(perksOf(crew, player)), inside = (d) => (O.includes(d) ? d : DEPARTMENTS[d].in), fit = [...crew.id.keys()].filter((i) => crew.fit(i)), team = {};
  for (const d of O) { const l = fit.filter((i) => inside(DEPT[crew.dept[i]]) === d), lead = player?.leads && inside(player.leads) === d ? player.lead(player.leads) : null; team[d] = factor(Math.max(0, l.length - (lead ? 0 : 1)), reach(crew, l, lead, (E.span[d] || 1) * (E.span.all || 1), true)); }
  return { E, team: (d) => team[inside(d)], mates: crew.own ? whole(crew) : null };
}
// one person at one work
export function one(crew, i, what, F, place) {
  const kind = KIND[crew.kind[i]], d = DOES[what] || 'deck', N = nature(crew, i, true), skill = Math.max(1, crew.skill(i) + (N ? N.all + (N.skill[d] || 0) : 0) + (kind === 'machine' ? 0 : F.E.skill[d] || 0));
  return clamp((FIT[kind][what] ?? 1) * (1 - strain(kind, place)) * (.7 + .1 * skill) * F.team(d) * will(crew, i), LOW, HIGH);
}
// ids: places in the columns of the crew. need: people for full work. hands: false = a machine runs it: people never make the work worse, but they can be hurt there. fresh: ids of persons whose post is new, they count half
export function work(crew, ids, what, { need = 1, place = {}, player = null, ship = null, hands = true, fresh = null, F = frame(crew, { player, ship }) } = {}) {
  const l = [...new Set(ids)].filter((i) => crew.fit(i)), base = hands ? 0 : 1, full = Math.max(1, Math.round(need)); if (!l.length) return { good: hands ? LOW : 1, speed: base, waste: hands ? 0 : 1, risk: hands ? 0 : 1, mood: 0 };
  const mix = F.mates ? together(crew, l, { seats: full, ship: F.mates }) : () => 1, q = l.map((i) => one(crew, i, what, F, place) * mix(i) * (fresh?.has(crew.id[i]) ? .5 : 1)).sort((a, b) => b - a), seats = q.slice(0, full), more = q.slice(full), humans = l.filter((i) => KIND[crew.kind[i]] !== 'machine').length / l.length;
  let good = clamp((sum(seats, (x) => x) + (hands ? LOW : 1) * (full - seats.length)) / full, hands ? LOW : 1, HIGH); if (what === 'lab') good = Math.min(good, LOW + 2 * (HIGH - LOW) * humans); // robots have no ideas
  const speed = Math.min(FAST, Math.max(base, (sum(seats, (x) => x) + (hands ? 0 : full - seats.length) + sum(more, (x) => x) * .25) / full)), medic = [...crew.id.keys()].some((i) => DEPT[crew.dept[i]] === 'medical' && crew.fit(i));
  const worn = (i) => strain(KIND[crew.kind[i]], place); return { good, speed: what === 'lab' ? Math.min(speed, good) : speed, waste: lost(good) / LOST, risk: sum(l, (i) => (1 + 3 * worn(i)) / one(crew, i, what, F, place)) / l.length * (medic ? .5 : 1), mood: (what === 'rest' ? 4 : 0) - 8 * sum(l, (i) => (KIND[crew.kind[i]] === 'machine' ? 0 : worn(i))) / l.length };
}
export const lost = (good) => clamp(1 - (.8 + .15 * good), .02, .14);            // share of the material that is gone. The rest comes out, so in = out + lost
export const discovers = (crew, ids) => ids.some((i) => crew.fit(i) && KIND[crew.kind[i]] !== 'machine'); // only who has ideas finds something new

// ---- the automatic choice. places: [{ key, what, need, place, op: 'machine' | 'person' or nothing }]. posts: { person id: [key, day] } of the player, they stay
export const FIRST = ['command', 'reactor', 'drive', 'gun', 'shield', 'missiles', 'sensor', 'medical', 'repair', 'refine', 'make', 'electronics', 'mine', 'wreck', 'farm', 'lab', 'cargo', 'hangar', 'rest'];
export function assign(crew, places, { player = null, ship = null, posts = {} } = {}) {
  const F = frame(crew, { player, ship }), at = {}, had = {}, keys = new Set(places.map((p) => p.key)); for (const i of crew.id.keys()) { const key = posts[crew.id[i]]?.[0]; if (key == null || !keys.has(key) || !crew.fit(i)) continue; had[key] = (had[key] || 0) + 1; at[crew.id[i]] = key; } // a post at a part that is gone frees the person. Who is in bed keeps the post, and somebody else covers it until then
  const free = [...crew.id.keys()].filter((i) => crew.fit(i) && at[crew.id[i]] == null), rank = (p) => { const k = FIRST.indexOf(p.what); return k < 0 ? 99 : k; }, seats = [...places].sort((a, b) => rank(a) - rank(b)).flatMap((p) => Array(Math.max(0, Math.round(p.need || 0) - (had[p.key] || 0))).fill(p)).slice(0, free.length), types = new Map();
  const tables = seats.map((p) => { const k = `${p.what}/${p.op || ''}/${p.place?.heat || 0}/${p.place?.hard || 0}/${p.place?.strange || 0}`; let T = types.get(k); if (!T) { T = new Float64Array(crew.n); for (const i of free) T[i] = one(crew, i, p.what, F, p.place) * (p.op && (p.op === 'machine') !== (KIND[crew.kind[i]] === 'machine') ? .9 : 1); types.set(k, T); } return T; }); // op of the design is a wish, not an order
  const left = new Set(free), who = tables.map((T) => { let b = -1, best = -1; for (const i of left) if (T[i] > best + 1e-12) { best = T[i]; b = i; } left.delete(b); return b; });
  for (let round = 0, better = true; better && round < 8; round++) { better = false; for (let a = 0; a < seats.length; a++) { const A = tables[a]; for (let b = a + 1; b < seats.length; b++) { const B = tables[b], x = who[a], y = who[b]; if (A !== B && A[y] + B[x] > A[x] + B[y] + 1e-9) { who[a] = y; who[b] = x; better = true; } } for (const i of left) if (A[i] > A[who[a]] + 1e-9) { left.delete(i); left.add(who[a]); who[a] = i; better = true; } } }
  seats.forEach((p, k) => { at[crew.id[who[k]]] = p.key; }); return at;
}
