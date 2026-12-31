// The star system in the world: its places, and the laws of travel in it. Pure
//   way(w, ship, to)      { stops, hops, days, kg, danger } or { no: why }. A stop: { at, hex, pos, near, day, what: 'fly' | 'hop' }
//   range(ship), burn(ship), pace(ship)   m of one Folder hop, kg of nevenite for it, hexes in a day inside a field
// Every number is a sample, if the line does not say who decided it
import { SITES, HULLS, HOPDAYS } from './intel-data.js';
import { NEV } from './play-choice.js';
import { starSystem, radius, nature, hexes, CLASS, share } from './game-stars.js';
import { sight, facts } from './game-sight.js';
import supply from './join-supply.js';
import { EDGE, hexAt, centre, content, scene, seenAs, chart, isHex, real, WORD, fieldOf, bodyOf, apart, hidden, flat, round, open, outside, deep, free, sun, placesAt, parse } from './game-hex.js';
import { looksOf, skyAt, skyOf } from './sky-of.js';
import { rel } from './game-core.js';
import { linked } from './game-gates.js';
export { EDGE };
const NEW = ['Thin Ice', 'Second Try', 'Hollow', 'Long Shadow'];
export const GATES = ['West Gate', 'East Gate', 'South Gate']; // the Administrator: only a few in each system
// the Administrator, 2026-12-22: smaller engines are less efficient and need several hops. By size of the ship: share of the system in one hop, how much more nevenite for each tonne, hexes in a day with the drive
export const HOP = [.26, .42, .72, .9], WASTE = [2, 1.4, 1, 1], PACE = [12, 10, 8, 8];
export const ROCK = { ore: 1e9, ice: 4e9, nevenite: 1e6 };   // kg in the ground for each unit of metal (ore), for each place (ice) and for each unit of nevenite
const far = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const cls = (s) => HULLS[s.hull]?.cls ?? s.cls ?? 0;                                                            // a ship from the builder has its own size (x.ship, x.set: cls, t), else it is a small one
export const mass = (s) => (HULLS[s.hull]?.tonnes ?? s.t ?? 4000) + Object.values(s.hold || {}).reduce((a, b) => a + b, 0) / 1000; // t, with its load
export const range = (s) => HOP[cls(s)] * EDGE * (1 - .5 * (s.wear || 0));
export const pace = (s) => PACE[cls(s)] * (1 - .5 * (s.wear || 0));
export const burn = (s) => NEV * mass(s) / 1000 * WASTE[cls(s)];                                               // law of parts.js (folder2), times WASTE
export const byName = (w, name) => Object.keys(w.places).find((p) => w.places[p].name === name);
// the place that watches a hex: the next one in the same field
export const nearest = (w, k) => { let best = null, low = Infinity; const f = fieldOf(k); for (const id in w.places) { if (fieldOf(w.places[id].hex) !== f || w.places[id].tags.includes('state:hidden')) continue; const d = apart(w.places[id].hex, k); if (d < low) { low = d; best = id; } } return best; };

// how bad a field is, 0 to 1: enemies of the player that hold places there, fights, dust, and nobody to help
export function danger(w, f, me = 'me') { const L = []; for (const id in w.places) { const p = w.places[id]; if (fieldOf(p.hex) === f && !p.tags.includes('state:hidden')) L.push([id, p]); } const front = w.sys.war?.front || {}; let n = L.some(([, p]) => p.own) ? 0 : .12; for (const [id, p] of L) { const s = w.standing[p.own < me ? `${p.own}|${me}` : `${me}|${p.own}`] || 0; if (p.own && s < -40) n += .4; else if (p.own && s > 15) n -= .12; if (front[id]) n += .2; n += (p.dust || 0) * .1; } return Math.max(0, Math.min(1, n)); }

const seen = (w, k) => placesAt(w, k).filter((p) => !hidden(w.places[p]));
const lets = (w, p) => !!p?.own && (p.own === 'free' || p.own === w.me.faction || !['war', 'cold'].includes(rel(w, 'me', p.own))); // a station that lets the player in has a beacon: the Folder engine can end its jump there
// inside a field: one stop for each day. Nobody flies through the body
function fly(w, s, a, b, day, to) { const d = apart(a, b), n = Math.max(1, Math.ceil(d / pace(s) - 1e-9)), p = flat(a), q = flat(b), f = fieldOf(a), out = []; for (let i = 1; i <= n; i++) { const k = i === n ? b : outside(w, round(f, p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)); out.push({ at: i === n ? to : seen(w, k)[0] || k, hex: k, day: day + i, what: 'fly' }); } return out; }
// the hex at the edge of a field, on the side of a point of the system
const edge = (w, f, pos) => { const B = bodyOf(w, `${f}:0,0`), s = sun(B), a = Math.atan2(pos[2] - s[2], pos[0] - s[0]); let R = radius(B), k; do { k = round(f, Math.cos(a) * R * .95, Math.sin(a) * R * .95); R -= .5; } while (deep(k) > radius(B)); return k; };
// between stars: from gate to gate. First which systems, then for each step the gate that is reached first
const stars = (w, a, b) => { const from = { [a]: null }, open = [a]; for (const y of open) { if (y === b) break; for (const p of Object.values(w.places)) if (p.system === y && linked(p)) { const n = w.places[p.link].system; if (!(n in from)) { from[n] = y; open.push(n); } } } if (!(b in from)) return null; const l = [b]; while (l[0] !== a) l.unshift(from[l[0]]); return l; };
export const GATE = 1;                                                                                            // days for the way through a gate
// a ship of the player with empty tanks needs longer (join-supply.js)
const slowly = (w, s, q) => { const k = !q.no && w.sys?.supply?.ships && s === w.ships[w.me.ship] ? supply.asks.state(w, w.sys.supply, {})?.slow || 1 : 1; return k === 1 ? q : { ...q, days: Math.ceil(q.days * k), stops: q.stops.map((t) => ({ ...t, day: Math.ceil(t.day * k) })) }; };
export const way = (w, s, to) => slowly(w, s, road(w, s, to));
function road(w, s, to) {
  if (!w.places[to] && !(isHex(to) && real(w, to) && parse(to).b !== 'o') || s.at == null) return local(w, s, to); const a = parse(hexAt(w, s.at)).y, b = parse(hexAt(w, to)).y; if (a === b) return local(w, s, to); const Y = stars(w, a, b); if (!Y) return { no: 'No gate leads there.' }; const all = { to, stops: [], hops: 0, days: 0, kg: 0, danger: 0, gates: [] }; let at = s.at, safe = 1;
  const add = (q) => { all.stops.push(...q.stops.map((k) => ({ ...k, day: k.day + all.days }))); all.hops += q.hops; all.kg = Math.round((all.kg + q.kg) * 10) / 10; all.days += q.days; safe *= 1 - q.danger; };
  for (let i = 1; i < Y.length; i++) { let best = null; for (const g in w.places) { const P = w.places[g]; if (P.system !== Y[i - 1] || !linked(P) || w.places[P.link].system !== Y[i]) continue; const q = g === at ? { stops: [], hops: 0, days: 0, kg: 0, danger: 0 } : local(w, { ...s, at }, g); if (q.no) return q; if (!best || q.days < best.q.days) best = { g, q }; } add(best.q); const h = w.places[best.g].link; all.days += GATE; all.stops.push({ at: h, hex: w.places[h].hex, pos: w.places[h].pos, day: all.days, what: 'gate', gate: best.g }); all.gates.push([best.g, h]); at = h; }
  if (at !== to && hexAt(w, at) !== hexAt(w, to)) { const q = local(w, { ...s, at }, to); if (q.no) return q; add(q); } all.danger = Math.round((1 - safe) * 100) / 100; return all;
}
function local(w, s, to) {
  if (!w.places[to] && !(isHex(to) && real(w, to) && parse(to).b !== 'o')) return { no: 'This place is not on the map.' }; if (s.at == null) return { no: 'Your ship is on its way already.' }; const h0 = hexAt(w, s.at), h1 = hexAt(w, to); if (h0 === h1) return { no: 'You are here.' }; if (parse(h1).y !== parse(h0).y) return { no: 'This place is in another star system.' }; if (content(w, h1).kind === 'body') return { no: 'Your ship cannot land there.' }; if (s.state === 'wreck' || s.wear >= .95) return { no: 'This ship cannot fly any more.' };
  const f0 = fieldOf(h0), f1 = fieldOf(h1), y = parse(h0).y; let l = [], hops = 0;
  if (f0 === f1) l = fly(w, s, h0, h1, 0, to);
  else { const A = centre(w, h0), B = sun(bodyOf(w, h1)), out = parse(h0).b === 'o' ? h0 : edge(w, f0, B); if (out !== h0) l = fly(w, s, h0, out, 0, seen(w, out)[0] || out); const beacon = lets(w, w.places[to]), land = beacon ? h1 : edge(w, f1, A), P = centre(w, out), Q = centre(w, land), n = Math.max(1, Math.ceil(far(P, Q) / range(s) - 1e-9)), day = l.at(-1)?.day || 0; hops = n; for (let i = 1; i <= n; i++) { const k = i === n ? land : open(y, P.map((v, j) => v + (Q[j] - v) * i / n)); l.push({ at: i === n ? (beacon ? to : seen(w, k)[0] || k) : k, hex: k, day: day + i * HOPDAYS, what: 'hop' }); } if (land !== h1) l.push(...fly(w, s, land, h1, l.at(-1).day, to)); }
  for (const q of l) q.pos = centre(w, q.hex); const risk = f0 === f1 ? danger(w, f0) * .6 : 1 - (1 - danger(w, f0) * .4) * (1 - danger(w, f1) * .7); return { to, stops: l, hops, days: l.at(-1).day, kg: Math.round(hops * burn(s) * 10) / 10, danger: Math.round(risk * 100) / 100 };
}

// where a ship is today, also on its way: from the field where it began, over open space, into the field of its goal. Pure. null: between two stars
export function whereabouts(w, s) { const S = w.ships[s]; if (!S) return null; if (S.at != null) return hexAt(w, S.at); const a = hexAt(w, S.from), b = hexAt(w, S.to); if (!a || !b) return null; const A = parse(a), B = parse(b), t = Math.max(0, Math.min(1, (w.day - (S.since ?? S.due)) / Math.max(1, S.due - (S.since ?? S.due)))); if (A.y !== B.y) return null; const on = (p, q, u) => { const [x, z] = flat(p), [i, j] = flat(q), f = fieldOf(p), k = round(f, x + (i - x) * u, z + (j - z) * u); return A.b === 'o' && B.b === 'o' ? k : outside(w, k); }; if (A.f === B.f) return on(a, b, t);
  const P = centre(w, a), Q = centre(w, b), out = A.b === 'o' ? a : edge(w, A.f, Q), land = B.b === 'o' ? b : edge(w, B.f, P); if (t < .25 && A.b !== 'o') return on(a, out, t * 4); if (t > .75 && B.b !== 'o') return on(land, b, t * 4 - 3); const u = Math.max(0, Math.min(1, (t - .25) * 2)); return open(A.y, P.map((v, i) => v + (Q[i] - v) * u)); }

// ---- the part of the map in the world: it makes the systems and their places. They have no other home
export default {
  id: 'map', v: 1, every: 0, up: {},
  start(w, x) {
    const S = starSystem(`${w.seed}.0`, { rank: w.options.rank || 'rich', name: 'Westerlund' }), y = x.system({ ...S, pos: [0, 0, 0] }), fs = w.options.factions || ['gfd', 'exu', 'jsn', 'nmb', 'spc', 'mma', 'cng', 'uic', 'asi'], seen = new Set(), F = Object.keys(S.bodies).map((b) => ({ f: `${y}.${b}`, B: S.bodies[b], at: sun(S.bodies[b]), own: [] })), most = Math.max(2, Math.ceil(SITES.length / F.length) + 1);
    // the places of the war (SITES) go to the body that is nearest to where they were, a small body takes fewer. Two capitals are at one body only when there is no other way
    const list = SITES.map((q, site) => ({ q, site, own: fs.includes(q[3]) ? q[3] : null })).map((q) => { const seat = q.own && !seen.has(q.own); if (seat) seen.add(q.own); return { ...q, seat }; }).sort((a, b) => b.seat - a.seat || a.site - b.site);
    for (const { q: [name, X, Y, , metal, nev, , dust], site, own, seat } of list) { const T = [X * EDGE, 0, Y * EDGE], score = (o) => far(o.at, T) / EDGE + o.own.length * .25 + (seat && o.own.some((v) => v.seat) ? 1.2 : 0) + (o.own.length >= Math.min(most, 1 + o.B.class) ? 9 : 0) + (o.own.some((v) => v.own && v.own === own) ? -.3 : 0), o = F.reduce((a, b) => (score(b) < score(a) ? b : a)); o.own.push({ own, seat }); const R = radius(o.B), a = 6.283 * share(`${S.seed}/${name}/a`), d = R * (.3 + .4 * share(`${S.seed}/${name}/d`)); let hex = outside(w, round(o.f, Math.cos(a) * d, Math.sin(a) * d)); const near = (k) => Object.values(w.places).some((p) => apart(p.hex, k) < 3); for (let i = 1; i < 60 && near(hex); i++) hex = outside(w, round(o.f, Math.cos(a + i) * d, Math.sin(a + i) * d)); if (placesAt(w, hex).length) hex = free(w, hex);
      const p = x.place({ name, hex, kind: !own ? 'field' : seat ? 'capital' : 'station', own, dust, site, metal: metal || 6, nev: nev || .1, tags: ['kind:place', `body:${{ sea: 'ocean', gas: 'gas', ice: 'ice', lava: 'lava' }[o.B.kind] || 'rock'}`, ...(o.B.moons ? ['body:moon'] : []), ...(o.B.ring ? ['body:ringed'] : []), ...(dust > .25 ? ['hide:place'] : [])], rock: { ore: (metal || 6) * ROCK.ore * (.7 + .6 * x.r()), ice: ROCK.ice * (.6 + .8 * x.r()), nevenite: (nev || .1) * ROCK.nevenite * (.4 + 1.2 * x.r()) } }); if (!p) throw new Error(`No room for ${name} at ${o.f}`); if (own) x.make(p, 'plate', seat ? 1.5e8 : 2e7, 'first stock'); }
    // the gates stand at the edge of a field, away from each other
    const gate = (o, y, name, i) => x.place({ name, hex: free(w, edge(w, o.f, [o.at[0] * 2 + i, 0, o.at[2] * 2])) || free(w, outside(w, `${o.f}:0,0`)), kind: 'gate', dust: 0, own: null, tags: ['kind:gate', 'state:shut'] }), put = (o, S2, n) => { const R = radius(o.B), a = 6.283 * share(`${S2.seed}/${n}/a`), d = R * (.35 + .4 * share(`${S2.seed}/${n}/d`)), h = outside(w, round(o.f, Math.cos(a) * d, Math.sin(a) * d)); return placesAt(w, h).length ? free(w, h) : h; }, port = (o, S2, name) => x.place({ name, hex: put(o, S2, name), kind: 'port', own: 'free', dust: .2, tags: ['kind:place', 'body:rock', 'hide:place'] });
    const G = [...F].sort((a, b) => b.B.orbit - a.B.orbit), mine = GATES.map((name, i) => gate(G[Math.floor(i * G.length / GATES.length)], y, name, i)); port([...F].sort((a, b) => a.own.length - b.own.length || b.B.class - a.B.class)[0], S, 'Loose End');
    // the second star: small and poor or fair, and nobody holds it yet. Its places have the numbers of their bodies. All 24 come later
    const S2 = starSystem(`${w.seed}.1`, { rank: x.r() < .5 ? 'poor' : 'fair' }), z = x.system({ ...S2, pos: [3e16, 0, 1e16] }), F2 = Object.keys(S2.bodies).map((b) => ({ f: `${z}.${b}`, B: S2.bodies[b], at: sun(S2.bodies[b]) })), rich = [...F2].sort((a, b) => b.B.metal + b.B.nev * 3 - a.B.metal - a.B.nev * 3); NEW.slice(0, Math.min(4, F2.length)).forEach((n, i) => { const o = rich[i], metal = Math.round(8 + 14 * o.B.metal), nev = Math.round((.1 + o.B.nev * .4) * 100) / 100; x.place({ name: n, hex: put(o, S2, n), kind: 'field', own: null, dust: .2, site: SITES.length + i, metal, nev, tags: ['kind:place', 'body:rock'], rock: { ore: metal * ROCK.ore, ice: ROCK.ice * (.5 + o.B.ice), nevenite: nev * ROCK.nevenite * (.4 + 1.2 * x.r()) } }); });
    port(rich.at(-1), S2, 'Last Light'); const far2 = [0, 1].map((i) => gate(F2[i ? F2.length - 1 : 0], z, `${S2.name} ${['Near', 'Far'][i]} Gate`, i)); x.link(mine[0], far2[0]); x.link(mine[1], far2[1]);
    // who lives nearest holds a gate at the start. On the far side nobody does
    for (const g of mine.slice(0, 2)) { const P = w.places[g], l = Object.values(w.places).filter((p) => p.own && p.own !== 'free' && p.system === y).sort((a, b) => far(a.pos, P.pos) - far(b.pos, P.pos)); x.give(g, l.find((p) => !mine.some((q) => w.places[q].own === p.own)).own); } return {};
  },
  // the screen asks for one hex, one way, or one field at a time
  asks: { hex: (w, my, { key }) => { const q = seenAs(w, key, hexAt(w, w.me.ship) ?? hexAt(w, w.me.at) ?? null), open = parse(key).b === 'o', P = seen(w, key); return { key, known: q.n, kind: q.kind, name: q.kind === 'unknown' ? 'Nobody knows' : q.kind === 'something' ? 'Something is there' : P.length ? w.places[P[0]].name : q.kind === 'body' ? bodyOf(w, key).name : open ? 'Open space' : WORD[q.kind], places: P, scene: q.n === 2 && !open ? scene(w, key, q.kind) : null }; },
    // what the player sees around a hex: the facts for the sky, the light and the words, without what is not known
    sight: (w, my, { key }) => sight(w, key, { from: hexAt(w, w.me.ship) ?? hexAt(w, w.me.at) ?? null }),
    way: (w, my, { ship, to }) => way(w, w.ships[ship], to), days: (w, my, { from, to }) => { const q = way(w, { hull: 'exu-P-role1', at: from }, to); return q.no ? (hexAt(w, from) === hexAt(w, to) ? 0 : null) : q.days; },
    // the same, with how all of it looks (sky-of.js). looks: of each body of one star system
    sky: (w, my, { key }) => skyAt(w, key, { from: hexAt(w, w.me.ship) ?? hexAt(w, w.me.at) ?? null }), looks: (w, my, { y }) => looksOf(w, y),
    system: (w, my, { y }) => (w.systems[y] ? look(w, y) : null),
    field: (w, my, { f }) => { const B = bodyOf(w, `${f}:0,0`); return { f, ...B, radius: radius(B), sky: { ...skyOf(w, `${f}:${radius(B)},0`), sight: null } /* the facts of that hex are not for the player */, hexes: chart(w, f, hexAt(w, w.me.ship) ?? hexAt(w, w.me.at)) }; } },
  view: (w) => look(w, parse(hexAt(w, w.me.ship) ?? hexAt(w, w.me.at) ?? `${Object.keys(w.systems)[0]}.o:0,0`).y),
};
// one star system for the screen. Its bodies and places everybody can read on a chart
function look(w, y) { const S = w.systems[y]; return { system: S.name, id: y, star: S.star, rank: S.rank, worth: nature(S), bodies: Object.fromEntries(Object.entries(S.bodies).map(([b, B]) => [`${y}.${b}`, { name: B.name, kind: B.kind, word: CLASS[B.class], class: B.class, moons: B.moons, ring: !!B.ring, tone: facts(S, B, `${y}.${b}`).tone, metal: B.metal, ice: B.ice, nev: B.nev, hexes: hexes(B), pos: sun(B), danger: danger(w, `${y}.${b}`) }])), places: Object.fromEntries(Object.entries(w.places).filter(([, p]) => p.system === y && !p.tags.includes('state:hidden')).map(([id, p]) => [id, { name: p.name, kind: p.kind, pos: p.pos, own: p.own, dust: p.dust, front: id in (w.sys.war?.front || {}), hex: p.hex, field: fieldOf(p.hex), ...(p.link && { link: p.link, leads: w.systems[w.places[p.link].system].name, star: w.places[p.link].system, far: w.places[p.link].own }) }])) }; }
