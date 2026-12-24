// Which kinds of people work together: tempo of a module, distrust, taste of a faction, and the weak effect on the whole ship. Pure, no dice. Law 7: docs/tasks/westerlund-mines-and-minds.md, section 3. Lines for the other files: docs/tasks/westerlund-people-lines.md
//   together(crew, ids, { seats, ship })(i)      times the work of person i in a module with these people. 1: humans of one kind who are new to each other. ship: whole(crew), when many modules are asked
//   seats(ship, crew, list)                      the same for a fight: Map person -> times, 1 for the crew with which the ship is tuned. list: [[i, { at }]]
//   feeling(crew)(i)                             steps of mood for person i, from the whole ship
//   causes(home, kind, G)                        what is in the number, each as a share: for the words of crew-read.js
// The Maintainer, 2026-12-24: "within a module not only is there the idea that efficiency scales based on crew type but also crew diversity matters across the module and entire ship", "the more of a ship and module's crew is machine, the more efficient it becomes, at the cost of human crew becoming worse from distrust"
// Only the crew of the player has all this: the crews of others are average ones, so the ranks of the factions stay as they are measured (strength.js)
import { KINDS } from './crew.js'; import { KIND, HOME } from './people.js'; import { cohesion } from './crew-bonds.js'; import { hands, unease } from './neven-mind.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// law 7: tempo of so many linked machines, times a new human. One is slower than a person, ten together are faster. Between two lines: by the logarithm
export const LINK = [[1, .8], [2, .95], [4, 1.1], [8, 1.25]];
// samples. HALF: how much of a machine is in a kind; a cybernetic person and a mind of The Congress have the link "to a degree". SMALL: a module with so few seats counts the machine share of the ship, because most modules are that small. NEAR: the link through the ship gives at most what 4 seats give, so a ship of robots does not have the best tempo in each small room
export const HALF = { machine: 1, cyborg: .5, body: .5 }, SMALL = 2, NEAR = LINK[2][1];
// FEAR: share of the work that a person loses among machines only. BRIDGE: how much of it cybernetic people take away when half of the module are such people. MIXED: share for many kinds and homes together (D = 1), good or bad. TIE: share that a person gains among people who all know each other, as much as one step of skill. SHIP: the whole ship has a quarter of the effect (law 7). STEPS: steps of mood for all of it, so the ship moves mood by about 5 at most. LIMIT: what one place in a fight can lose or win by it; the upper end leaves room for robots in the seats of humans
export const FEAR = .2, BRIDGE = .5, MIXED = .06, TIE = .1, SHIP = .25, STEPS = 100, LIMIT = [.7, 1.7];
const WARY = new Set(['person', 'xeno', 'tissue']); // who distrusts a machine. A cybernetic person and a machine body do not
// taste by home. fear: times FEAR (No More Beyond: half, law 7). mixed: +1 likes many kinds, -1 wants its own kind. Who they are: docs/specs/westerlund-decisions.md, "Who the factions are"
export const TASTE = {
  exu: { fear: 1, mixed: -1 }, // the rightful rulers, all others are pretenders
  gfd: { fear: .5, mixed: -1 }, // nine of ten on their ships are robots, and a foreigner is a foe
  jsn: { fear: .75, mixed: 1 }, // builders of alliances, cybernetic themselves
  spc: { fear: .75, mixed: .5 }, // traders who meet everybody
  cng: { fear: 0, mixed: 0 }, asi: { fear: 0, mixed: 0 }, xft: { fear: 0, mixed: 0 }, // no humans
  mma: { fear: 1, mixed: -1 }, // one faith, one flesh
  nmb: { fear: .5, mixed: 0 }, // only the work counts
  uic: { fear: 1.5, mixed: 1 }, // all kinds of humans, no robots
};
export function link(m) { if (m <= 1) return LINK[0][1]; for (let i = 1; i < LINK.length; i++) if (m <= LINK[i][0]) { const [a, x] = LINK[i - 1], [b, y] = LINK[i]; return x + (y - x) * Math.log(m / a) / Math.log(b / a); } return LINK.at(-1)[1]; }
// a group: list of [kind, home, how many]. n, m: machines in it, share: m of n, cyb: share of cybernetic people, D: chance that two of them are of another kind or home, coh: cohesion, link: tempo of its machines. S: the whole ship, for a small module
export function group(list, size = null, coh = 0, S = null) {
  let n = 0, m = 0, cyb = 0, pairs = 0; const by = {}; for (const [k, h, x = 1] of list) { n += x; m += x * (HALF[k] || 0); if (k === 'cyborg') cyb += x; const o = (by[k] ??= {}); o[h] = (o[h] || 0) + x; } for (const k in by) for (const h in by[k]) pairs += by[k][h] ** 2; const G = { n, m, share: n ? m / n : 0, cyb: n ? cyb / n : 0, D: n ? 1 - pairs / n ** 2 : 0, coh, link: link(m) }; size ??= n;
  return size > SMALL || !S ? G : { ...G, share: S.share, cyb: S.cyb, D: S.D, coh: S.coh, link: Math.min(NEAR, G.link + (LINK.at(-1)[1] - G.link) * S.share) }; // the machines of a small module are linked with those of the ship
}
export function causes(home, kind, G) {
  if (kind === 'machine') return { link: G.link - 1, fear: 0, mixed: 0, tie: 0 }; const T = TASTE[home] || { fear: 1, mixed: 0 }, d = T.mixed * G.D * MIXED;
  return { link: HALF[kind] ? HALF[kind] * Math.max(0, G.link - 1) : 0, fear: WARY.has(kind) ? -FEAR * T.fear * G.share * (1 - BRIDGE * Math.min(1, 2 * G.cyb)) * (1 - G.coh) : 0, mixed: d < 0 ? d * (1 - G.coh) : d, tie: TIE * G.coh }; // cohesion wears down what divides them
}
export const value = (kind, home, G) => { const c = causes(home, kind, G); return 1 + c.link + c.fear + c.mixed + c.tie; };
const like = (crew, i) => [KIND[crew.kind[i]], HOME[crew.home[i]]];
const code = (crew, i) => crew.kind[i] * HOME.length + crew.home[i];
export function whole(crew) { const l = [], N = Array(KIND.length * HOME.length).fill(0); for (let i = 0; i < crew.id.length; i++) if (crew.out[i] >= 0) { l.push(i); N[code(crew, i)]++; } return group(N.flatMap((x, k) => (x ? [[KIND[Math.floor(k / HOME.length)], HOME[k % HOME.length], x]] : [])), Infinity, cohesion(crew, l)); }
export const module_ = (crew, ids, size = ids.length, S = whole(crew)) => group(ids.map((i) => like(crew, i)), size, size > SMALL ? cohesion(crew, ids) : S.coh, S);
export function together(crew, ids, { seats = ids.length, ship = whole(crew) } = {}) { const G = module_(crew, ids, seats, ship); return (i) => value(...like(crew, i), G) * hands(crew, i); }
// The ship is tuned with the kinds of its design as strangers, so each kind is measured against that. pace() in crew.js makes a robot slower already: where the design has no robot, that is taken out, and the numbers of LINK are the whole truth
export function seats(ship, crew, list) {
  const out = new Map(), by = {}, plan = {}, S = whole(crew), S0 = group(ship.crew.map((c) => [c.kind, ship.fleet]), Infinity); for (const [i, c] of list) (by[c.at] ??= []).push(i); for (const c of ship.crew) (plan[c.at] ??= []).push([c.kind, ship.fleet]);
  for (const at in by) { const l = by[at], P = plan[at] || [], size = Math.max(l.length, P.length), G = module_(crew, l, size, S), G0 = group(P, size, 0, S0), robots = P.some(([k]) => k === 'machine'); for (const i of l) { const [k, home] = like(crew, i), usual = k === 'machine' && !robots ? KINDS.machine.work : value(k, ship.fleet, G0); out.set(i, clamp(value(k, home, G) / usual, ...LIMIT) * hands(crew, i)); } }
  return out;
}
export function feeling(crew) { const S = whole(crew), had = [], odd = unease(crew), of = (i) => { const [k, home] = like(crew, i); if (k === 'machine') return 0; const c = causes(home, k, S); return SHIP * STEPS * (c.fear + c.mixed + c.tie) + odd; }; return (i) => had[code(crew, i)] ??= of(i); } // one number for each kind and home
