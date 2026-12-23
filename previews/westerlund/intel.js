// What a faction knows about the fleets of the others, where it comes from, and what it does with it. Pure: no drawing, no page. Tests: intel.test.mjs. A war that uses it: intel-run.js.
//
//   clash(A, B, seed)            a fight of two fleets, as two groups in one real fight of battle.js -> what is left of both, and the bout
//   witness(bout, k, last)       what the ship of side k really saw until second `last`
//   bring(K, report, day)        a report comes home into the knowledge K of one faction
//   believed(K, foe, day, r)     a ship of the enemy as this faction thinks it is
//   answer(K, ship, day, r)      what the yard makes of it: a refit or a new ship
//   chance(mine, theirs)         the odds of two fleets, from a memory of real fights and the worth of both
//   spot(site, fleet, eye, r)    what a watcher sees by the rules of sensors
//
// Fleet: { id, f, ships: [ship] }. Ship: { id, hull, packs: [one doctrine of PACKS, or none], wear: null | what the last fight left }. A fight always uses the true ships, a decision always the believed ones.
// All fights run without the hull model (sims: false), in the odds and in the war, so both mean the same thing.
import { Battle, plan, look, habit, STYLES, jet, power, LONG } from './battle.js';
import { armed, staff, join } from './shipdata.js'; import { ranked, levelOf, STRENGTH, MATCH } from './strength.js';
import { able } from './crew.js';
import { PARTS, FIT, better } from './parts.js';
import { block, field } from './field.js';
import { ODDS, TWOS, TILTS, GROUPS } from './intel-odds.js';
import { HABIT, HULLS, PACKS, STYLE, HALF, HOPDAYS, FOLLOW, COST, LOOK } from './intel-data.js';

export const dice = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const draw = (l, w, r) => { const all = l.reduce((n, x) => n + w(x), 0); let x = r() * all; for (const q of l) if ((x -= w(q)) <= 0) return q; return l.at(-1); };
const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), pick = (l, r) => l[Math.floor(r() * l.length)];

// ---- a ship from its bare hull and its packs. Always one call of armed(), so nothing stacks
const made = new Map();
// level: another technology than that of its faction: for strength.mjs, which looks for the right one, and for even() below
// foe: the faction that it meets. The ASI builds for its enemy
export function dress(hull, packs = [], r = null, level = null, foe = null) {
  const h = HULLS[hull], H = HABIT[h.fleet]; if (h.fleet === 'any') return { ...ranked(h), ...(level && { level }) }; if (H.any && !H.against) return { ...ranked(armed(h, H, r || (() => 0)), h.fleet), ...(level && { level }) }; // nobody refits a Xenoform ship, and it is another one in each fight
  const key = `${hull}|${[...packs].sort()}|${level ?? ''}|${H.against ? foe : ''}`; if (made.has(key)) return made.get(key);
  const P = PACKS[packs[0]], D = P?.add && !H.add?.includes(P.add) ? { ...H, add: [...(H.add || []), P.add] } : H, a = armed(h, D, undefined, foe); let s = a, added = 0;
  if (P) { const parts = a.parts.map((q, i) => { const b = h.parts[i], m = b && (P.more[b.arm] ?? P.more[b.kind]); if (!m) return q; const share = Math.max(q.share || 0, b.share * .7) * m; added += (PARTS[b.part].mass || 0) * (share - (q.share || 0)); return q.kind === 'none' ? { ...b, share } : { ...q, share }; }); s = { ...a, parts, added, tonnes: a.tonnes + Math.round(added), fit: { ...a.fit, ...(P.decoy && { decoy: P.decoy }) } }; if (H.staff) s = { ...staff(s, H.staff), added }; } // new guns bring their hands with them
  s = level ? { ...s, level } : ranked(s, h.fleet); made.set(key, s); return s;
}
export const size = (ship) => HULLS[ship.hull].cls;
export const tonnes = (ship) => dress(ship.hull, ship.packs).tonnes;
// which packs a hull can take in this style. A pack is not offered where the part is not there to grow
export const offers = (f, hull, S = STYLE[f]) => Object.keys(PACKS).filter((p) => !S.never.includes(p) && HULLS[hull].cls >= (PACKS[p].least || 0) && !(PACKS[p].add && HABIT[f].add?.includes(PACKS[p].add)) && !(p === 'cold' && HABIT[f].cold) && Object.keys(PACKS[p].more).filter((k) => k !== 'radiator').every((k) => [hull, type(hull)].every((h) => HULLS[h].parts.some((q) => q.arm === k || q.kind === k)))); // also not where the type that the staff tests has no such part

// ---- one duel, or a group against a group. battle.js knows two sides, so ships that fight side by side are one side: all their real parts, crews, shields and drives together, 350 m apart. So two ships that shoot at one moment overload a shield, as in space
// The wear of an earlier duel is set before the first turn; heat and batteries recover between two rounds
// what belongs to ship n of a side: [first part, end, first member of the crew, end]
const range = (G, n) => { const d = G.map((x) => x.data), p = sum(d.slice(0, n), (s) => s.parts.length), c = sum(d.slice(0, n), (s) => s.crew.length); return [p, p + d[n].parts.length, c, c + d[n].crew.length]; };
const wearOf = (S, [p0, p1, c0, c1], n, was) => ({ parts: S.P.slice(p0, p1).map((p, i) => (p.kind === 'none' ? was?.parts[i] ?? [true, 0, p.stock] : [p.ok, p.hurt, p.stock, p.tiles && [...p.tiles]])) /* a group has one cold store: the second ship keeps its own, as it was before this fight */, crew: S.crew.slice(c0, c1).map((m) => (m.state === 'dead' ? 2 : m.state === 'hurt' || m.state === 'down' && m.wake === Infinity ? 1 : 0)), pods: Math.floor(S.pods / n) });
function putOn(S, w, [p0, , c0]) { w.parts.forEach(([ok, hurt, stock, tiles], i) => { const p = S.P[p0 + i]; if (p.kind === 'none') return; if (!ok) { p.ok = false; p.hurt = 1; p.cap = p.store = p.stock = 0; } else { p.hurt = hurt; p.stock = stock; } if (tiles) p.tiles = new Map(tiles); }); w.crew.forEach((x, i) => { if (x) S.crew[c0 + i].state = x === 2 ? 'dead' : 'hurt'; }); }
// how a ship fights: by the plan of its doctrine, or by the habit of its people. What it calls a victory and when it leaves stays with its people
export function ways(x, r) { if (HULLS[x.hull].fleet === 'any') return STYLES.full; const H = HABIT[HULLS[x.hull].fleet], P = PACKS[x.packs?.[0]]; return P && r() < FOLLOW ? { board: H.wants === 'ship', ...P.plan, wants: H.wants, leaves: H.leaves } : habit(H, r); }
// battle.js reads the first cold store of a side, and join() in shipdata.js puts all of them there. So a ship that lost its store in an earlier fight brings none, as long as another ship of its group still has one
const gone = ({ ship, data }) => data.parts.some((q, i) => q.kind === 'cold' && ship.wear && !ship.wear.parts[i][0]), stores = (g) => (g.some((x) => x.data.parts.some((q) => q.kind === 'cold') && !gone(x)) ? g.map((x) => (gone(x) ? { ...x, data: { ...x.data, parts: x.data.parts.map((q) => (q.kind === 'cold' ? { ...q, kind: 'none', share: 0 } : q)) } } : x)) : g);
// a, b: a ship, or a list of ships that stay together. A damaged ship keeps the fit that it had: the ASI builds for its next enemy only in a yard (wear.foe)
export function bout(a, b, seed, { log = false, turns = LONG, d } = {}) {
  const r = dice(seed * 31 + 7), G = [a, b].map((x, k) => stores([x].flat().map((ship) => ({ ship, data: dress(ship.hull, ship.packs, r, ship.level, ship.wear?.foe ?? HULLS[[[a, b][1 - k]].flat()[0].hull].fleet) })))), styles = G.map((g) => ways(g[0].ship, r)), B = new Battle(G.map((g) => join(g.map((x) => x.data))), { seed, sims: false, record: log, d: d ?? 12000 + r() * 40000 }), D = [B.d];
  G.forEach((g, k) => { const S = B.sides[k]; if (!g.some((x) => x.ship.wear)) return; g.forEach((x, n) => x.ship.wear && putOn(S, x.ship.wear, range(g, n))); S.pods = sum(g, (x) => x.ship.wear?.pods ?? x.data.fit.pods); S.on = S.P.some((p) => p.kind === 'shield' && p.ok); S.batt = sum(S.P, (p) => (p.ok && p.kind === 'battery' ? p.T.hold * p.share : 0)) * 1e6; }); B.first = B.sides.map((S) => B.energy(S));
  while (!B.over && B.turns < turns) { B.turn([0, 1].map((k) => plan(look(B, k), styles[k], B.mind[k]))); D.push(B.d); } return { B, D, G, how: B.over?.how || 'time', winner: B.over?.winner ?? null, t: B.t };
}
// of a bout: the side of a ship, the ships that it met, its own parts and crew
export const sideOf = (q, ship) => (q.G[0].some((x) => x.ship === ship) ? 0 : 1), foesOf = (q, ship) => q.G[1 - sideOf(q, ship)].map((x) => x.ship);
const place = (q, ship) => { const k = sideOf(q, ship), n = q.G[k].findIndex((x) => x.ship === ship); return [k, n, range(q.G[k], n)]; };
export const crewOf = (q, ship) => { const [k, , [, , c0, c1]] = place(q, ship); return q.B.sides[k].crew.slice(c0, c1); };
export const partsOf = (q, ship) => { const [k, , [p0, p1]] = place(q, ship); return [q.B.sides[k].P.slice(p0, p1), crewOf(q, ship)]; };
const harm = (q, ship) => { const [k, , [p0, p1]] = place(q, ship), l = q.B.sides[k].P.slice(p0, p1).filter((p) => p.kind !== 'none'); return sum(l, (p) => p.hurt) / l.length; };

// ---- a fight of two fleets: all ships of the one fleet against all ships of the other, as two groups, for one fight of normal length. The numbers of the Maintainer (strength.js) are measured in the same way; split into small fights, the larger number would win each of them
// what happens to the beaten ships: they left (free), were boarded (taken), their people left them or are down (lost), or they have no weapon (they stay, and belong to whoever holds the field). Of a beaten group only the ship with the most damage and those that are badly hurt (WRECK) are taken or lost; the others get away
const OUT = { leaves: 'free', robbed: 'free', 'breaks off': 'free', capture: 'taken', abandoned: 'lost', crew: 'lost', arms: 'silent', both: 'silent' }, CLEAR = 1.3, WRECK = .5; // sample: a side with CLEAR times the worth of the other one keeps the field when nobody has won. WRECK: share of the damage of all its parts
// q: how the fight went -> { winner, how, down: the ships of the beaten side that do not get away }. The odds and the war use the same rule
function result(A, B, q) {
  const F = [A, B], st = new Map(); if (q.how === 'both') { for (const s of [...A.ships, ...B.ships]) st.set(s, 'silent'); } else if (q.winner != null) { const o = OUT[q.how] || 'free'; for (const s of F[1 - q.winner].ships) st.set(s, o === 'silent' || q.down.includes(s) ? o : 'free'); }
  const left = F.map((m) => sum(m.ships.filter((s) => !st.has(s)), (s) => might(m.f, s))), hold = left[0] > left[1] * CLEAR ? 0 : left[1] > left[0] * CLEAR ? 1 : null; // what is still there, in Union ships and not in heads
  F.forEach((m, k) => { for (const s of m.ships) if (st.get(s) === 'silent') st.set(s, hold === k || hold == null ? 'free' : 'taken'); }); return { st, hold, left };
}
export function clash(A, B, seed) {
  const l = [A.ships, B.ships], q = bout(...l, seed * 101, { log: true }), last = new Map(l.flat().map((s) => [s, q])), w = q.G.map((g, k) => g.map((_, n) => wearOf(q.B.sides[k], range(g, n), g.length, g[n].ship.wear)));
  if (q.winner != null) { const bad = l[1 - q.winner], worst = bad.reduce((m, s) => (harm(q, s) > harm(q, m) ? s : m)); q.down = bad.filter((s) => s === worst || harm(q, s) > WRECK); }
  q.G.forEach((g, k) => g.forEach((x, n) => { x.ship.wear = { ...w[k][n], foe: x.ship.wear?.foe ?? HULLS[q.G[1 - k][0].ship.hull].fleet }; }));
  const R = result(A, B, q); return { ...R, bouts: [q], last, of: (s) => (last.has(s) ? [q] : []), fate: (s) => R.st.get(s) || 'free' };
}

// ---- the odds of two ships: the share that a wins against b in N real duels. The staff tests a type, not one hull. Hulls of one faction and size have the same mass of parts and still are not equal, because they split it in other ways, so the duels take all hulls of the type in turn
// All the usual questions are fought once by intel-odds.mjs and kept in intel-odds.js. A question that is not in the table is fought at once
const first = {}; for (const h of Object.values(HULLS)) first[h.fleet + h.cls] ??= h.id; export const type = (h) => first[HULLS[h].fleet + HULLS[h].cls];
const memo = new Map(); export const SPENT = { duels: 0 }, N = 24; // 12 were too few: the small ship of the ASI won 12 of 12 even fights against the Federation in the table, and 75% of fresh ones, so its yard saw no better refit
const name = (x) => `${type(x.hull)}|${(x.packs || [])[0] || ''}`;
// The table holds the odds of an EVEN fight: for each pair of factions and each size the two get such levels that their bare ships win half each (tilt), so only the refit counts. With the real levels a refit would not show: No More Beyond wins nearly each duel. What technology and size add is might(), from the numbers of the Maintainer in strength.js, and chance() puts both together
const tilts = new Map(), side = (x) => HULLS[x.hull].fleet + size(x), tuned = (a, b, x) => { const c = size(a), L = [a, b].map((s) => HULLS[s.hull].fleet).filter((f) => f !== 'any').map((f) => levelOf(f, c)), mid = L.length ? Math.exp(sum(L, Math.log) / L.length) : 1; return [{ ...a, level: mid * Math.exp(x / 2) }, { ...b, level: mid * Math.exp(-x / 2) }]; };
const rows = {}, turns = (x, i) => { const l = (rows[side(x)] ??= Object.keys(HULLS).filter((h) => side({ hull: h }) === side(x))); return { ...x, hull: l[i % l.length] }; }, mixed = (a, b, i) => { const p = i >> 1, q = turns(a, p); return [q, turns(b, p + Math.floor(p / rows[side(a)].length))]; }; // duel i: each hull of a meets each hull of b, each time from both sides
const duel = (l, seed, turn) => { const X = bout(...(turn ? [l[1], l[0]] : l), seed); SPENT.duels++; return { ...X, won: X.winner == null ? null : (X.winner ^ turn) === 0 ? 0 : 1 }; };
// the logarithm of (level of a / level of b) in an even fight, by halving: 7 steps with 16 fights each
const STEP = 48; // fights for each of the 7 steps of the search
export function balance(a, b) { const S = (x) => ({ hull: type(x.hull), packs: [] }), p = S(a), q = S(b), base = hash(`${side(a)}~${side(b)}`) % 9973; let lo = -3, hi = 3; for (let i = 0; i < 7; i++) { const x = (lo + hi) / 2; let w = 0; for (let k = 0; k < STEP; k++) { const { won } = duel(tuned(...mixed(p, q, k), x), base + i * STEP + k, k % 2); w += won == null ? .5 : won === 0 ? 1 : 0; } if (w < STEP / 2) lo = x; else hi = x; } return Math.round((lo + hi) * 50) / 100; }
export const tilt = (a, b) => { const p = side(a), q = side(b); if (p === q) return 0; if (p > q) return -tilt(b, a); const k = `${p}#${q}`; if (!tilts.has(k)) tilts.set(k, balance(a, b)); return tilts.get(k); };
export const setTilts = (l) => questions3().forEach(([a, b], i) => tilts.set(`${side(a)}#${side(b)}`, l[i]));
export const even = (a, b) => tuned(a, b, tilt(a, b));
// how much a ship of faction f is worth, in large Union ships. Everybody knows it: it is the name that a faction has
export const might = (f, ship) => (STRENGTH[f]?.worth ?? 1) * MATCH ** (size(ship) - 1);
export function wins(a, b, n = N) { const base = hash(`${name(a)}#${name(b)}`) % 99991; const w = [0, 0]; for (let i = 0; i < n; i++) { const s = i % 2, l = even(...mixed(...[a, b].map((z) => ({ hull: type(z.hull), packs: z.packs })), i)), X = bout(...(s ? [l[1], l[0]] : l), base + i); SPENT.duels++; if (X.winner != null) w[(X.winner ^ s) === 0 ? 0 : 1]++; } return w; } // fights that a won, and that b won
export function record(a, b) { const p = name(a), q = name(b); let w = memo.get(`${p}#${q}`); if (!w) { const back = memo.get(`${q}#${p}`); const flip = ([x, y]) => [y, x]; w = back ? flip(back) : p === q ? [N / 2, N / 2] : p < q ? wins(a, b) : flip(wins(b, a)); /* one order, so the answer does not depend on who asks first */ memo.set(`${p}#${q}`, w); } return w; }
export const odds = (a, b) => { const [w, l] = record(a, b); return (w + (N - w - l) / 2) / N; };
// the questions of the table, always in the same order: each type with each pack against each type of the others
export function questions() { const l = [], F = Object.keys(STYLE).filter((f) => f !== 'xft'), T = (f, c) => { const h = first[f + c]; if (!h) return []; /* The Congress has no small ship */ return [[], ...offers(f, h).map((p) => [p])].map((packs) => ({ hull: h, packs })); }; for (const c of [0, 1, 2]) for (let i = 0; i < F.length; i++) for (let j = 0; j < F.length; j++) { if (i === j) continue; if (i < j) for (const a of T(F[i], c)) for (const b of T(F[j], c)) l.push([a, b]); } for (const c of [0, 1, 2]) for (const f of F) for (const a of T(f, c)) l.push([a, { hull: `any-${c}`, packs: [] }]); return l; }
// two ships of a type against one of another, no doctrine, 8 real fights for each pair: how much numbers count is different for each pair, so it is measured and not worked out
const M2 = 16 /* with 8, one lost fight moved the forecast of a hunt from 95% to 57% */, M3 = 24 /* with 12, two of The Congress won 8 to 3 against five Union ships; 192 fights give 51% */, twos = new Map(); export function questions2() { const l = [], F = Object.keys(STYLE).filter((f) => f !== 'xft'); for (const c of [0, 1, 2]) for (const f of F) for (const g of F) if (f !== g && first[f + c] && first[g + c]) l.push([first[f + c], first[g + c]]); return l; }
export function wins2(a, b) { const S = (h) => ({ hull: h, packs: [] }), w = [0, 0]; for (let i = 0; i < M2; i++) { const s = i % 2, [p, q] = even(...mixed(S(a), S(b), i)), l = [[p, turns(p, i + 1)], [q]], x = bout(...(s ? [l[1], l[0]] : l), hash(a + b) % 9973 + i * 7); if (x.winner != null) w[(x.winner ^ s) === 0 ? 0 : 1]++; } return w; }
// each pair of factions and each size, one order for both: the questions of balance()
export function questions3() { const l = [], F = [...Object.keys(STYLE).filter((f) => f !== 'xft'), 'any'].sort(); for (const c of [0, 1, 2]) F.forEach((f, i) => { for (const g of F.slice(i + 1)) if (first[f + c] && first[g + c]) l.push([f, g].map((x) => ({ hull: first[x + c], packs: [] }))); }); return l; }
// real groups, real levels, no doctrine: as many ships of each as are worth the same (at most 6). The numbers of the Maintainer compare each faction with the Union; this shows who is good against whom
const sides = new Map(), few = (x) => { let m = null; for (let p = 1; p < 7; p++) for (let q = 1; q < 7; q++) { const e = Math.abs(Math.log(p / q * x)) + (p + q) * .01; if (!m || e < m[0]) m = [e, p, q]; } return m.slice(1); };
export const matched = (a, b) => few(might(HULLS[a.hull].fleet, a) / might(HULLS[b.hull].fleet, b));
export function wins3(a, b) { const [p, q] = matched(a, b), w = [0, 0]; for (let i = 0; i < M3; i++) { const l = [Array.from({ length: p }, (_, k) => turns(a, k + (i >> 1))), Array.from({ length: q }, (_, k) => turns(b, k + (i >> 2)))]; const { won } = duel(l, hash(a.hull + b.hull) % 9973 + i * 5, i % 2); if (won != null) w[won]++; } return w; }
const logit = (u, v) => Math.log((u + .5) / (v + .5));
export const real3 = ([a, b]) => ![a, b].some((x) => HULLS[x.hull].fleet === 'any');
// what a second ship of type a adds against type b, in the logarithm of the odds. 3 (20 times) when nobody has measured it
const second = (a, b) => { const p = type(a), q = type(b), w = twos.get(`${p}#${q}`); if (!w) return 3; const [u, v] = record({ hull: p, packs: [] }, { hull: q, packs: [] }); return Math.max(.7, logit(...w.map((x) => x * N / M2)) - logit(u, v)); };
// how good the people of a are against those of b when both sides are worth the same, in the logarithm of the odds
const edge = (a, b) => { const p = type(a), q = type(b), one = (x, y) => { const w = sides.get(`${x}#${y}`); if (!w) return null; const X = { hull: x }, Y = { hull: y }, [n, m] = matched(X, Y), ratio = Math.log2(n * might(HULLS[x].fleet, X) / (m * might(HULLS[y].fleet, Y))); return clamp(logit(...w), -2.5, 2.5) - ratio * second(ratio > 0 ? x : y, ratio > 0 ? y : x); }, u = one(p, q); return u ?? -(one(q, p) ?? 0); };
{ const Q = ODDS ? questions() : []; if (Q.length * 2 === ODDS.length) Q.forEach(([a, b], i) => memo.set(`${name(a)}#${name(b)}`, [0, 1].map((k) => parseInt(ODDS[i * 2 + k], 36)))); if (TILTS.length === questions3().length) setTilts(TILTS); const Z = GROUPS ? questions3().filter(real3) : []; if (Z.length * 2 === GROUPS.length) Z.forEach(([p, q], i) => sides.set(`${p.hull}#${q.hull}`, [0, 1].map((k) => parseInt(GROUPS[i * 2 + k], 36)))); const R = TWOS ? questions2() : []; if (R.length * 2 === TWOS.length) R.forEach(([a, b], i) => twos.set(`${a}#${b}`, [0, 1].map((k) => parseInt(TWOS[i * 2 + k], 36)))); }
// the odds of two fleets, with the memory in place of the fight: what the refits do in an even fight (record), how good the one people is against the other (edge), and the worth of both sides (might), which counts as second() for twice the strength and in proportion to the logarithm for other numbers. An open fight goes to the side that is worth CLEAR times the other one, as in result()
// how much a small sample counts: record() has 12 fights and edge() 24, so both are too sure when they stand alone. Found with 160 pairs of fleets, 16 real fights each: with 1 and 1 the square error is .053 and .049 in the two halves of the pairs, with these .040 and .042
export const SURE = { record: .6, group: .75 };
export function chance(A, B) {
  let o = 0, m = 0, open = 0, more = 0; const worth = (F) => sum(F.ships, (x) => might(F.f, x)), a = worth(A), b = worth(B), ratio = Math.log2(a / b), heavy = ratio > 0; // by the faction of the fleet: a staff knows whose ship it is, also when it does not know the ship
  for (const x of A.ships) for (const y of B.ships) if (size(x) === size(y)) { const [u, v] = record(x, y), k = might(A.f, x) * might(B.f, y); m += k; o += k * (SURE.record * logit(u, v) + SURE.group * edge(x.hull, y.hull)); more += k * (heavy ? second(x.hull, y.hull) : second(y.hull, x.hull)); open += k * (N - u - v) / N; } if (m) { o /= m; open /= m; more /= m; } else more = 3; // no two ships of one size: only the worth decides
  const k = Math.exp(o + more * ratio), none = open / (1 + Math.abs(Math.log(k))), field = a > b * CLEAR ? 1 : b > a * CLEAR ? 0 : .5; return none * field + (1 - none) * k / (1 + k);
}

// ---- what one ship saw. From each kind of event only what an eye outside or a sailor inside can know. No damage of the enemy, no crew, no name of a part
// obs: { cls, len, tonnes, missiles, cutters, slug (MJ), guns, light, dose, pulse (MW), lance, flak, store (MJ), boards, tactic, left, own: { arm: [sent, worked] }, broke: { arm: parts that we lost to it }, t } ; a value that nobody saw is null
// me: the ship that looks, or the number of its side. it: which ship of the other side it describes
export function witness(q, me, last = Infinity, it = 0) {
  const k = typeof me === 'number' ? me : sideOf(q, me), { B, D } = q, S = B.sides[k], F = B.sides[1 - k], X = q.G[1 - k][it].data, [p0, p1] = range(q.G[1 - k], it), here = (i) => i >= p0 && i < p1, log = B.log.filter((e) => e.t <= last), foe = (kind, f = () => true) => log.filter((e) => e.side === 1 - k && e.kind === kind && f(e)), mine = (kind, f = () => true) => log.filter((e) => e.side === k && e.kind === kind && f(e)), r = dice(B.seed * 17 + k), blur = (x, e) => x * (1 + (r() - .5) * 2 * e), end = Math.min(last, B.t), wit = S.sensors.some((p) => p.ok) ? .1 : .3;
  const shot = foe('launch', (e) => e.what === 'slug' && here(e.from)), lit = (arm) => { const g = new Set(foe('beam', (e) => e.on && e.arm === arm && here(e.gun)).map((e) => e.gun)); return g.size ? blur(sum([...g], (i) => F.P[i].light), wit) : null; }, many = (what) => foe('launch', (e) => e.what === what && (e.from == null ? it === 0 : here(e.from))).length;
  const slugs = new Set(shot.map((e) => e.from)), hit = shot.length ? blur(Math.max(...[...slugs].map((i) => F.P[i].shot.J)) / 1e6, wit) : null; // the flash of a slug on the shield or the plate gives its energy
  const own = {}, note = (arm, ok) => { const o = (own[arm] ??= [0, 0]); o[0]++; if (ok) o[1]++; }; for (const e of foe('impact')) note(e.what, true); for (const e of [...foe('stopped'), ...foe('flak'), ...foe('miss'), ...foe('decoyed')]) note(e.what, false);
  const broke = {}; for (const e of mine('lost', (e) => e.by == null || e.by < 0 || here(e.by))) { const p = F.P[e.by], a = p ? p.arm || (p.kind === 'missiles' ? 'missile' : null) : e.by === -1 ? 'boarders' : null; if (a) broke[a] = (broke[a] || 0) + 1; } // what flew at us, and what broke
  const down = foe('shield', (e) => !e.on && e.why === 'full')[0], stopped = foe('stopped', (e) => e.by === 'shield' && (!down || e.t <= down.t)), store = down && stopped.length ? blur(sum(stopped, (e) => e.J || 0) / 1e6 / q.G[1 - k].length, wit * 2) : null;
  const turns = clamp(Math.floor(end / 10), 0, D.length - 1), way = turns ? (D[0] - D[turns]) / (turns * 10) : 0, came = many('missile') + many('cutter'), killed = foe('flak').length, sent = mine('launch', (e) => e.what !== 'slug').length;
  return { by: HULLS[q.G[k][0].ship.hull].fleet /* who saw it: the ASI builds for its enemy */, cls: X.cls, len: X.len, hull: X.id, tonnes: blur(X.tonnes, wit * 1.5), missiles: came || null, cutters: many('cutter') > 0, slug: hit, guns: slugs.size || null, light: lit('laser'), dose: lit('beam'), pulse: lit('emp'), lance: lit('lance'), flak: sent > 5 ? killed / sent : null, store, boards: many('ram') + many('pod') + many('miner'), tactic: way > 120 ? 'close' : way < -80 ? 'away' : 'stand', left: q.winner === k && /leaves|breaks/.test(q.how) && end >= q.t, own, broke, t: end };
}
// The staff at home compares what was seen with what the ships of this enemy can carry. It takes the pack that fits best. What was not seen says nothing, so the staff can be wrong
const traits = new Map();
// foe: who has met it. The ASI builds for its enemy, so its next ship against us carries what is made against us
export function trait(hull, packs, foe = null) { const key = `${hull}|${[...packs].sort()}|${HABIT[HULLS[hull].fleet].against ? foe : ''}`; if (traits.has(key)) return traits.get(key); const s = dress(hull, packs, null, null, foe), its = (p) => better(PARTS[p.part], s.level), of = (arm) => sum(s.parts.filter((p) => p.arm === arm), (p) => (its(p).beam || 0) * p.share), rails = s.parts.filter((p) => p.arm === 'rail'), T = { tonnes: s.tonnes, missiles: sum(s.parts.filter((p) => p.kind === 'missiles'), (p) => Math.round(its(p).load * p.share)), slug: rails.length ? Math.max(...rails.map((p) => its(p).mw * p.share * 5)) : 0, light: of('laser'), dose: of('beam'), pulse: of('emp'), store: sum(s.parts.filter((p) => p.kind === 'shield'), (p) => its(p).store * p.share), rate: sum(s.parts.filter((p) => p.kind === 'flak'), (p) => p.share * s.level) }; traits.set(key, T); return T; }
export function guess(f, o, me = null) {
  if (HABIT[f].any && !HABIT[f].against) return []; const near = (a, b) => Math.abs(Math.log((a + 1) / (b + 1))), sets = [[], ...offers(f, o.hull).map((p) => [p])]; let best = null, low = Infinity;
  for (const s of sets) { const T = trait(o.hull, s, me); let e = .12 * s.length; e += near(o.tonnes, T.tonnes) * 2; for (const k of ['slug', 'light', 'dose', 'pulse', 'store']) if (o[k] != null) e += near(o[k], T[k]); if (o.missiles != null) e += o.missiles > T.missiles ? near(o.missiles, T.missiles) * 2 : near(o.missiles, T.missiles) * (o.t > 40 ? .8 : .3); else if (o.t > 40 && T.missiles) e += .3; if (o.t > 40) for (const k of ['light', 'dose']) if (o[k] == null && T[k] > 1) e += .15; /* a long look that shows no missile says something too */ if (o.flak != null) e += Math.abs(o.flak - clamp(T.rate * .35, 0, .9)) * .6; const P = PACKS[s[0]]?.plan || HABIT[f].plan; if (o.tactic !== 'stand' || P.near || P.away) e += (P.near ? 'close' : P.away ? 'away' : 'stand') === o.tactic ? 0 : .5; if (e < low) { low = e; best = s; } } return best;
}

// ---- the knowledge of one faction. K: { f, about: { foe: [note] }, missing: [], fleets: Map(id -> last look) }
// note: { d (day it was seen), conf, src, by, hull, packs, tactic, obs }
export const mind = (f) => ({ f, about: {}, missing: [], fleets: new Map(), heard: new Set() });
export const weight = (n, day) => n.conf * 2 ** (-(day - n.d) / HALF);
// report: { id, about, src: ship | pod | message | mind | look | bought | trail | caught, d, conf, seen: [obs], fleet: { id, site, to, ships, shape } }
export function bring(K, R, day) {
  if (K.heard.has(R.id)) return false; K.heard.add(R.id); const l = (K.about[R.about] ??= []);
  for (const o of R.seen || []) l.push({ d: R.d, conf: R.conf, src: R.src, hull: o.hull, packs: guess(R.about, o, o.by ?? K.f), tactic: o.tactic, obs: o, id: R.id });
  for (const o of R.own || []) l.push({ d: R.d, conf: R.conf, src: R.src, hull: o.hull, packs: [...o.packs], tactic: 'stand', obs: null, id: R.id }); // prisoners tell what they flew
  if (R.fleet) { const was = K.fleets.get(R.fleet.id), clear = was && Math.abs(was.d - R.d) < HOPDAYS && was.site !== R.fleet.site && was.to !== R.fleet.site && R.fleet.to !== was.site; let conf = R.conf; if (clear) { conf *= .5; was.conf *= .5; } /* one fleet cannot be at two places: one of them is a trick, and nobody knows which */ if (!was || R.d >= was.d) K.fleets.set(R.fleet.id, { ...R.fleet, about: R.about, d: R.d, conf, src: R.src }); }
  if (l.length > 60) l.splice(0, l.length - 60); K.last = day; return true;
}
export const lose = (K, m) => K.missing.push(m); // { d, fleet, site, foe: null }: a fleet that does not answer. Nobody knows why
// One ship of the enemy as K thinks it is. An unknown average ship stands against the reports; trust says how fast the reports win
const usual = (f, cls) => Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === cls);
export function believed(K, foe, day, r, cls = null) {
  const l = (K.about[foe] || []).filter((n) => (cls == null || HULLS[n.hull].cls === cls)), all = sum(l, (n) => weight(n, day)) * (STYLE[K.f]?.trust ?? 1), base = 1; if (l.length && r() < all / (all + base)) { const n = draw(l, (x) => weight(x, day), r); return { hull: n.hull, packs: n.packs, from: n.id }; }
  return { hull: `any-${cls ?? 1}`, packs: [], from: null };
}
// for the page: the shares of packs that K sees in this enemy, with the weight behind them
export function picture(K, foe, day) { const l = K.about[foe] || [], all = sum(l, (n) => weight(n, day)), has = {}, way = {}; for (const n of l) { const w = weight(n, day) / (all || 1); for (const p of n.packs) has[p] = (has[p] || 0) + w; way[n.tactic] = (way[n.tactic] || 0) + w; } return { foe, weight: all, notes: l.length, last: l.length ? Math.max(...l.map((n) => n.d)) : null, packs: has, tactics: way }; }

// ---- the answer of the staff and the yard. Which enemy counts most: the one that hurt us last
export const threat = (K, foes, day) => Object.fromEntries(foes.map((f) => [f, .15 + sum(K.about[f] || [], (n) => weight(n, day) * (sum(Object.values(n.obs?.broke || {}), (x) => x) ? 1.5 : 1))]));
export const price = (ship) => { const s = dress(ship.hull, ship.packs); return { metal: COST.ship * might(HULLS[ship.hull].fleet, ship) * (1 + COST.arms * (s.added || 0) / s.tonnes), nev: sum(s.parts, (p) => (PARTS[p.part]?.nev || 0) * (p.share || 0)) / 1000 }; };
export const work = (f, ship, fresh) => Math.max(1, Math.round((fresh ? COST.build : COST.work)[size(ship)] / STYLE[f].fast));
// ship: the ship that gets a refit, or null for a new one of size cls. purse: { metal, nev }. style: another taste than that of the faction (a test). one: the whole drawing is made against one enemy, and not against a mix of all of them. Gives { hull, packs, metal, nev, days, says } or null: nothing is better, or nothing can be paid
export function answer(K, { ship = null, cls = null, foes, day, purse, r, style = STYLE[K.f], tries = 4, draws = 5, one = false }) {
  const f = K.f, T = threat(K, foes, day), c = ship ? size(ship) : cls, only = one ? draw(foes, (x) => T[x], r) : null, against = Array.from({ length: draws }, () => { const e = only || draw(foes, (x) => T[x], r); return { e, ...believed(K, e, day, r, c) }; }).filter((x) => HULLS[x.hull].cls === c); if (!against.length) return null;
  const hulls = ship ? [ship.hull] : usual(f, c), opts = []; for (const h of hulls) { const l = offers(f, h, style); opts.push({ hull: h, packs: ship ? ship.packs : [] }); for (const p of l) if (!ship?.packs.includes(p)) opts.push({ hull: h, packs: [p], p }); }
  const known = against.filter((e) => e.from != null).length / against.length, keep = opts.shift(), some = []; for (let i = 0; i < tries + Math.round(known * 3) && opts.length; i++) { const q = draw(opts, (o) => .15 + (style.likes[o.p] || 0), r); opts.splice(opts.indexOf(q), 1); some.push(q); } // the staff has time for a few drawings only. With good reports it wastes less of it: more drawings, and less guesswork below
  const full = price(keep), score = (o) => { const p = price(o), more = ship ? p.metal * COST.refit + Math.max(0, p.metal - full.metal) : p.metal; o.win = sum(against, (e) => odds(o, { hull: e.hull, packs: e.packs })) / against.length; o.metal = more; o.nev = ship ? Math.max(0, p.nev - full.nev) : p.nev; return o.win + .15 * (style.likes[o.p] || 0) + .1 * (1 - .8 * known) * r() - .06 * Math.max(0, p.metal / full.metal - 1); };
  const base = score(keep) + (ship ? .04 : 0), l = [...(ship ? [] : [[keep, base]]), ...some.map((o) => [o, score(o)])].filter(([o, s]) => o.metal <= purse.metal && o.nev <= purse.nev && (!ship || s > base)).sort((a, b) => b[1] - a[1]); if (!l.length) return null; const [best] = l[0], main = draw(against, () => 1, r).e;
  return { hull: best.hull, packs: best.packs, pack: best.p || null, metal: best.metal, nev: best.nev, days: work(f, best, !ship), win: best.win, was: keep.win, foe: main, from: [...new Set(against.map((x) => x.from).filter(Boolean))] };
}
// ---- sensors. eye: { sees: m of its sensor (parts.js), at: [x, z] m from the middle of the site }. The range holds for a ship that gives off LOOK.warm; law: it goes with the root of the heat. A ship with ice in place of radiators keeps its heat, so it is seen from much nearer
export const glow = (ship) => { const s = dress(ship.hull, ship.packs), ice = s.parts.some((p) => p.kind === 'cold'); return sum(s.parts.filter((p) => p.kind === 'reactor'), (p) => PARTS[p.part].heat * p.share) * s.level * 1e6 * (ice ? .04 : 1); };
// site: { rocks: field, dust 0..1 }. at: where the fleet stands. Gives null or { ships: [obs-like], conf, near, shape }
export function spot(site, fleet, eye, at, r) {
  const d = Math.hypot(at[0] - eye.at[0], at[1] - eye.at[1]); if (block(site.rocks, [eye.at[0], 0, eye.at[1]], [at[0], 0, at[1]])) return null; const thin = 1 - .8 * site.dust, seen = fleet.ships.filter((s) => d < eye.sees * thin * Math.sqrt(glow(s) / LOOK.warm)); if (!seen.length) return null; const near = d < LOOK.near * thin * (eye.sees > 5e5 ? 6 : 1), conf = clamp(.9 - .5 * d / (eye.sees * thin), .25, .9);
  let ships = seen.map((s) => (near ? { hull: s.hull, packs: s.packs.filter(() => r() < .8) } : { hull: s.hull, packs: null })), trick = false; if (fleet.mask && !(near && r() < .5)) { ships = fleet.mask === 'more' ? [...ships, ...ships.map((s) => ({ ...s }))].slice(0, 8) : ships.slice(0, Math.max(1, Math.floor(ships.length / 2))); trick = true; } return { ships, conf, near, trick };
}
export const rocks = (n, seed) => { const r = dice(seed * 77 + 3); return field(Array.from({ length: n }, () => { const a = r() * 6.283, d = 9000 + r() * 60000, R = 2500 + r() * 5500; return { balls: [[Math.cos(a) * d, 0, Math.sin(a) * d, R]] }; })); };
// ---- shall we go? me: our fleet. it: the last look in K. Only believed ships go in
export function think(ships, K, foe, day, r) { return ships.map((s) => { if (s.packs) return { id: s.id, hull: s.hull, packs: s.packs }; const b = believed(K, foe, day, r, HULLS[s.hull].cls); return { id: s.id, hull: b.from ? s.hull : b.hull, packs: b.packs }; }); }
export const fuel = (fleet, hops) => sum(fleet.ships, (s) => tonnes(s)) * COST.nev * COST.hop * hops / 8;
export function hunt(K, me, it, { hops, back, there, day, nev, r }) {
  const S = STYLE[K.f], need = fuel(me, hops + back), no = (why) => ({ go: false, why, need }); if (it.conf < .2) return no('The picture is too weak'); if (there == null) return no('We cannot be there in time'); if (need > nev) return no('Not enough nevenite');
  const foe = { f: it.about, ships: think(it.ships, K, it.about, day, r) }, p = chance(me, foe), prize = COST.ship * sum(foe.ships, (s) => might(it.about, s)) / 100, dare = S.courage - Math.min(.12, prize * .02) + (1 - it.conf) * .1; return p >= dare ? { go: true, p, need, prize, dare } : { ...no('The odds are bad'), p, dare };
}
export { FIT, power, jet, able, pick };
