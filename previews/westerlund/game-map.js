// The star system: its places, and the laws of travel in it. Pure. The places are those of the war of fleets (SITES in intel-data.js), so both wars and the player use one map.
//   way(w, ship, to)      { stops, hops, days, kg, gate, danger, far } or { no: why }. A stop: { pos, near, day, what: 'hop' | 'gate' | 'end' }
//   range(ship), burn(ship)   m of one Folder hop, and kg of nevenite for it
// Every number is a sample, if the line does not say who decided it
import { SITES, HULLS, HOPDAYS, LOOK } from './intel-data.js';
import { NEV } from './play-choice.js';
export const EDGE = 4.5e12;                                  // m: 1 on the map of the war, about the orbit of Neptune
export const GATES = [['West Gate', -.70, -.02], ['East Gate', .74, -.16], ['South Gate', -.36, .62]]; // the Maintainer: only a few in each system, free, very fast
// the Maintainer, 2026-12-22: smaller engines are less efficient and need several hops. By size of the ship: share of the map in one hop, and how much more nevenite for each tonne
export const HOP = [.26, .42, .72, .9], WASTE = [2, 1.4, 1, 1], GATE = 1;                                   // GATE: days for the way through a gate, wherever it leads
export const ROCK = { ore: 1e9, ice: 4e9, nevenite: 1e6 };   // kg in the ground for each unit of metal (ore), for each place (ice) and for each unit of nevenite
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const cls = (s) => HULLS[s.hull]?.cls ?? 0;                                                            // a ship from the builder (hull 'yard:small') is of the smallest size
export const mass = (s) => (HULLS[s.hull]?.tonnes ?? 4000) + Object.values(s.hold || {}).reduce((a, b) => a + b, 0) / 1000; // t, with its load
export const range = (s) => HOP[cls(s)] * EDGE * (1 - .5 * (s.wear || 0));
export const burn = (s) => NEV * mass(s) / 1000 * WASTE[cls(s)];                                               // law of parts.js (folder2), times WASTE
export const nearest = (w, pos, test = () => true) => { let best = null, low = Infinity; for (const id in w.places) { const d = far(w.places[id].pos, pos); if (d < low && test(w.places[id], id)) { low = d; best = id; } } return best; };
export const byName = (w, name) => Object.keys(w.places).find((p) => w.places[p].name === name);

// how bad a stop is, 0 to 1: ships of an enemy of the player that are known to be near, dust that hides them, and nobody to help
export function danger(w, near, me = 'me') { const P = w.places[near]; let n = P.dust * .3 + (P.own ? 0 : .1); const st = (a) => w.standing[a < me ? `${a}|${me}` : `${me}|${a}`] || 0; if (P.own && st(P.own) < -40) n += .5; else if (P.own && st(P.own) > 15) n -= .15; if (P.tags.includes('war:front')) n += .25; return Math.max(0, Math.min(1, n)); }

// one leg through empty space: the stops where the engine cools
function leg(w, s, a, b, day) { const d = far(a, b), n = Math.max(1, Math.ceil(d / range(s) - 1e-9)), out = []; for (let i = 1; i <= n; i++) { const pos = a.map((v, k) => v + (b[k] - v) * i / n); out.push({ pos, near: nearest(w, pos, (p) => p.kind !== 'gate') ?? nearest(w, pos), day: day + i * HOPDAYS, what: 'hop' }); } return out; }
export function way(w, s, to, { gates = true } = {}) {
  const from = w.places[s.at], goal = w.places[to]; if (!goal) return { no: 'This place is not on the map.' }; if (!from) return { no: 'Your ship is on its way already.' }; if (s.at === to) return { no: 'You are here.' }; if (s.state === 'wreck' || s.wear >= .95) return { no: 'This ship cannot fly any more.' };
  const close = (l, more = {}) => { const last = l.at(-1); last.what = 'end'; last.near = to; const hops = l.filter((q) => !q.gate).length; return { to, stops: l, hops, days: last.day, kg: Math.round(hops * burn(s) * 10) / 10, danger: Math.round(100 * (1 - l.reduce((q, h) => q * (1 - danger(w, h.near) * .5), 1))) / 100, gate: false, ...more }; };
  const best = [close(leg(w, s, from.pos, goal.pos, 0))]; if (gates) { const G = Object.keys(w.places).filter((p) => w.places[p].kind === 'gate'); for (const g of G) for (const h of G) { if (g === h) continue; const a = g === s.at ? [] : leg(w, s, from.pos, w.places[g].pos, 0), d = (a.at(-1)?.day || 0) + GATE, b = h === to ? [] : leg(w, s, w.places[h].pos, goal.pos, d); if (a.length) a.at(-1).near = g; best.push(close([...a, { pos: w.places[h].pos, near: h, day: d, what: 'gate', gate: true }, ...b], { gate: true })); } }
  return best.sort((a, b) => a.kg - b.kg || a.days - b.days)[0];
}

// ---- the part of the map in the world: it makes the places. They have no other home
export default {
  id: 'map', v: 1, every: 0, up: {},
  start(w, x) {
    const fs = w.options.factions || ['gfd', 'exu', 'jsn', 'nmb', 'spc', 'mma', 'cng', 'uic', 'asi'], seen = new Set();
    SITES.forEach(([name, X, Y, f, metal, nev, rocks, dust], site) => { const own = fs.includes(f) ? f : null, seat = own && !seen.has(f); if (own) seen.add(f); const p = x.place({ name, kind: !own ? 'field' : seat ? 'capital' : 'station', pos: [X * EDGE, 0, Y * EDGE], own, dust, site, metal: metal || 6, nev: nev || .1, tags: ['kind:place', 'body:rock', ...(rocks > 4 ? ['hide:place'] : [])], rock: { ore: (metal || 6) * ROCK.ore * (.7 + .6 * x.r()), ice: ROCK.ice * (.6 + .8 * x.r()), nevenite: (nev || .1) * ROCK.nevenite * (.4 + 1.2 * x.r()) } }); if (own) x.make(p, 'plate', seat ? 1.5e8 : 2e7, 'first stock'); });
    for (const [name, X, Y] of GATES) x.place({ name, kind: 'gate', pos: [X * EDGE, 0, Y * EDGE], dust: 0, tags: ['kind:gate', 'state:open'] }); void LOOK; return {};
  },
  asks: { way: (w, my, { ship, to }) => way(w, w.ships[ship], to) },
  view: (w) => Object.fromEntries(Object.entries(w.places).map(([id, p]) => [id, { name: p.name, kind: p.kind, pos: p.pos, own: p.own, dust: p.dust, danger: danger(w, id), front: p.tags.includes('war:front') }])),
};
