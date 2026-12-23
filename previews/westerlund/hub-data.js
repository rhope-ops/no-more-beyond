// The ship hub without drawing: which modules the ship has, who works where, and what a move changes. Pure. Plan: docs/tasks/westerlund-hub.md. Test: hub.test.mjs
//   const mods = modulesOf(design)                       design: designOf(ship) of join-yard.js
//   const at = seat(mods, people, posts)                 Map: person id -> key of a module. posts: { id: key }, the choices of the player
//   move(mods, people, posts, id, key)                   new posts, or { why }. swap(mods, people, posts, a, b): two people change places
// person: { id, name, kind, dept, role, out, mood, skill }. out: days until well, 0 = fit. A key is '<part>.<x>.<t>', because a refit changes the numbers in the list
import { PARTS } from './parts.js';
import { SEATS, S } from './ship-rules.js';

// each category in the order of the screen. depts: who works there first
export const CATEGORIES = {
  command: { name: 'Command', depts: ['command', 'helm'] }, weapons: { name: 'Weapons', depts: ['gunnery'] }, engines: { name: 'Engines', depts: ['engineering'] }, power: { name: 'Reactor and heat', depts: ['engineering', 'control'] },
  shields: { name: 'Shields and armor', depts: ['engineering', 'control'] }, sensors: { name: 'Sensors', depts: ['sensors'] }, stores: { name: 'Cargo and stores', depts: ['deck'] }, making: { name: 'Making', depts: ['deck', 'engineering'] },
  lab: { name: 'Laboratory', depts: ['sensors', 'medical'] }, medical: { name: 'Medical', depts: ['medical'] }, crew: { name: 'Crew space', depts: [] }, hangar: { name: 'Hangar', depts: ['deck', 'marines'] },
};
export const OF = { bridge: 'command', gun: 'weapons', missiles: 'weapons', flak: 'weapons', pd: 'weapons', drive: 'engines', tank: 'engines', folder: 'engines', reactor: 'power', battery: 'power', radiator: 'power', sink: 'power', cold: 'power', shield: 'shields', belt: 'shields', plate: 'shields', sand: 'shields', decoy: 'shields', sensor: 'sensors', cargo: 'stores', tool: 'stores', relay: 'stores', crew: 'crew' };
const RUNS = new Set(['drive', 'reactor', 'bridge']), OPEN = new Set(['radiator', 'plate', 'belt']); // OPEN: outside in space, so nobody has a place there
export const keyOf = ([id, x, t = 0]) => `${id}.${x}.${t}`;
// need: people that the module must have. room: people that find a place there (sample: 4 for each 12 m of a core part, 3 for a part on a face)
export function modulesOf(d) {
  return d.parts.map((row, i) => { const [id, x, t = 0, op] = row, P = PARTS[id], D = SEATS[id], need = RUNS.has(P.kind) ? P.seats : op === 'person' ? P.seats || 1 : 0;
    return { key: keyOf(row), i, id, x, t, op: op || null, name: P.name, kind: P.kind, cat: OF[P.kind], seat: D.seat, len: D.len * S, beds: P.beds || 0, need, room: OPEN.has(P.kind) ? 0 : Math.max(need, P.beds || 0, (D.seat === 'side' ? 3 : 4) * D.len) }; });
}
export const groups = (mods) => Object.keys(CATEGORIES).map((id) => ({ id, name: CATEGORIES[id].name, mods: mods.filter((m) => m.cat === id) }));

const fit = (p) => p.out === 0;
// The player's posts first, then the stations that need somebody, then the others off watch: a bed, any free place in crew space, the bridge. Nobody is lost: without a free place a person is on the bridge
export function seat(mods, people, posts = {}) {
  const at = new Map(), by = new Map(mods.map((m) => [m.key, m])), n = new Map(mods.map((m) => [m.key, 0])), crew = people.filter((p) => p.out >= 0), put = (p, m) => { at.set(p.id, m.key); n.set(m.key, n.get(m.key) + 1); };
  for (const p of crew) { const m = by.get(posts[p.id]); if (m && fit(p) && n.get(m.key) < m.room) put(p, m); }
  const free = () => crew.filter((p) => fit(p) && !at.has(p.id)), order = [...mods].filter((m) => m.need).sort((a, b) => (b.kind === 'bridge') - (a.kind === 'bridge') || (b.kind === 'reactor') - (a.kind === 'reactor') || (b.kind === 'drive') - (a.kind === 'drive') || a.i - b.i);
  for (const m of order) while (n.get(m.key) < m.need) { const l = free(); if (!l.length) break; const like = CATEGORIES[m.cat].depts, rank = (p) => { const k = like.indexOf(p.dept); return k < 0 ? 9 : k; }; put(l.reduce((a, b) => (rank(b) - rank(a) || (b.skill || 0) * -1 + (a.skill || 0)) < 0 ? b : a), m); }
  const home = mods.filter((m) => m.cat === 'crew'), bridge = mods.find((m) => m.kind === 'bridge') || mods[0];
  for (const p of crew) if (!at.has(p.id)) { const m = home.find((q) => n.get(q.key) < q.beds) || home.find((q) => n.get(q.key) < q.room) || bridge; if (m) put(p, m); }
  return at;
}
export const teamAt = (at, people, key) => people.filter((p) => at.get(p.id) === key);
// stations without enough people: [{ key, name, short }]
export const gaps = (mods, at) => { const n = {}; for (const k of at.values()) n[k] = (n[k] || 0) + 1; return mods.filter((m) => (n[m.key] || 0) < m.need).map((m) => ({ key: m.key, name: m.name, short: m.need - (n[m.key] || 0) })); };

// Everybody who works at a station keeps it when one person moves: so the move does not send others round the ship. Who is off watch stays free, and so fills a station that becomes empty
const hold = (mods, people, posts, at) => { const work = new Set(mods.filter((m) => m.need).map((m) => m.key)), o = {}; for (const p of people) { const k = at.get(p.id); if (k && fit(p) && (posts[p.id] === k || work.has(k))) o[p.id] = k; } return o; };
export function move(mods, people, posts, id, key) {
  const p = people.find((q) => q.id === id), m = mods.find((q) => q.key === key); if (!p || p.out < 0) return { why: 'This person is not on board.' }; if (!m) return { why: 'This module is not on the ship.' }; if (!fit(p)) return { why: `${p.name} is not well yet.` }; if (!m.room) return { why: 'Nobody can work there: it is outside, in space.' };
  const at = seat(mods, people, posts); if (at.get(id) === key && posts[id] === key) return { posts }; const o = hold(mods, people, posts, at); delete o[id]; if (Object.values(o).filter((k) => k === key).length >= m.room) return { why: `${m.name}: there is no free place. Swap two people.` }; o[id] = key; return { posts: o };
}
export function swap(mods, people, posts, a, b) {
  const [p, q] = [a, b].map((id) => people.find((x) => x.id === id)); for (const x of [p, q]) if (!x || x.out < 0) return { why: 'This person is not on board.' }; else if (!fit(x)) return { why: `${x.name} is not well yet.` };
  const at = seat(mods, people, posts), o = hold(mods, people, posts, at); o[a] = at.get(b); o[b] = at.get(a); return { posts: o };
}
// down in a module: 'drive' (the stern is down), 'field', 'wheel' (outward, half weight) or 'none'
export const weight = (d, m, drive = false) => (m.id === 'wheel' ? 'wheel' : drive ? 'drive' : d.n * S > 400 ? 'field' : 'none');
