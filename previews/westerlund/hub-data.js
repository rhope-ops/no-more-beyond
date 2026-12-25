// The ship hub without drawing: which modules the ship has, what is done in each, and who is off watch. Pure. Who works at a station is the choice of the player and of assign() in work.js (crew system). Plan: docs/tasks/westerlund-hub.md. Test: hub.test.mjs
//   const mods = modulesOf(design)                       design: designOf(ship) of join-yard.js
//   const at = settle(mods, people, stations)            Map: person id -> key of a module. stations: { id: key } of assign(). The others go off watch
//   allowed(mods, people, at, id, key)                   '' or the reason why this person cannot go there. pairOf(...): the moves of a swap
// person: { id, name, kind, dept, role, level, mood, bed }. bed: days until well, 0 = fit. A key is '<part>.<x>.<t>' (keyOf in ship-rules.js), because a refit changes the numbers in the list
import { PARTS } from './parts.js';
import { SEATS, S, keyOf } from './ship-rules.js';

// each category in the order of the screen. depts: who works there first
export const CATEGORIES = {
  command: { name: 'Command', depts: ['command', 'helm'] }, weapons: { name: 'Weapons', depts: ['gunnery'] }, engines: { name: 'Engines', depts: ['engineering'] }, power: { name: 'Reactor and heat', depts: ['engineering', 'control'] },
  shields: { name: 'Shields and armor', depts: ['engineering', 'control'] }, sensors: { name: 'Sensors', depts: ['sensors'] }, stores: { name: 'Cargo and stores', depts: ['deck'] }, making: { name: 'Making', depts: ['deck', 'engineering'] },
  lab: { name: 'Laboratory', depts: ['sensors', 'medical'] }, medical: { name: 'Medical', depts: ['medical'] }, crew: { name: 'Crew space', depts: [] }, hangar: { name: 'Hangar', depts: ['deck', 'marines'] },
};
export const OF = { bridge: 'command', gun: 'weapons', missiles: 'weapons', flak: 'weapons', pd: 'weapons', drive: 'engines', tank: 'engines', folder: 'engines', reactor: 'power', battery: 'power', radiator: 'power', sink: 'power', cold: 'power', shield: 'shields', belt: 'shields', plate: 'shields', sand: 'shields', decoy: 'shields', sensor: 'sensors', cargo: 'stores', bay: 'stores', tool: 'stores', relay: 'stores', rig: 'weapons', crew: 'crew', maker: 'making', lab: 'lab', med: 'medical', hangar: 'hangar' };
// the word of work.js for what people do there, and the place: heat and hard from 0 to 1 (samples)
const WHAT = { bridge: 'command', gun: 'gun', missiles: 'missiles', flak: 'gun', pd: 'gun', drive: 'drive', tank: 'drive', folder: 'drive', reactor: 'reactor', battery: 'reactor', radiator: 'reactor', sink: 'reactor', cold: 'reactor', shield: 'shield', belt: 'shield', plate: 'shield', sand: 'shield', decoy: 'shield', sensor: 'sensor', cargo: 'cargo', tool: 'mine', rig: 'gun', relay: 'cargo', crew: 'rest', lab: 'lab', med: 'medical', hangar: 'hangar' }, MAKES = { refinery: 'refine', ice: 'refine', farm: 'farm', electronics: 'electronics', missiles: 'make', slugs: 'make' }, PLACE = { maker: { heat: .2, hard: .2 }, drive: { heat: .3, hard: .2 }, reactor: { heat: .3 }, folder: { strange: .3 }, cargo: { hard: .3 }, tool: { hard: .5 } };
const RUNS = new Set(['drive', 'reactor', 'bridge']), OPEN = new Set(['radiator', 'plate', 'belt']); // OPEN: outside in space, so nobody has a place there
// need: people that the module must have. room: people that find a place there (sample: 4 for each 12 m of a core part, 3 for a part on a face). hands: false when it works without people
export function modulesOf(d) {
  return d.parts.map((row, i) => { const [id, x, t = 0, op] = row, P = PARTS[id], D = SEATS[id], need = RUNS.has(P.kind) ? P.seats : op === 'person' ? P.seats || 1 : 0;
    return { key: keyOf(row), i, id, x, t, op: op || null, name: P.name, kind: P.kind, cat: OF[P.kind], what: MAKES[P.makes] || WHAT[P.kind] || 'cargo', makes: P.makes || '', place: PLACE[P.kind] || {}, seat: D.seat, len: D.len * S, beds: P.beds || 0, need, hands: need > 0 || P.run === 'inter' && op !== 'machine',  room: OPEN.has(P.kind) ? 0 : Math.max(need, P.seats || 0, P.beds || 0, (D.seat === 'side' ? 3 : 4) * D.len) }; });
}
export const groups = (mods) => Object.keys(CATEGORIES).map((id) => ({ id, name: CATEGORIES[id].name, mods: mods.filter((m) => m.cat === id) }));
const fit = (p) => !p.bed;
// who has no station is off watch: a bed, any free place in crew space, the bridge. Who is hurt comes first and lies in the sickbay (BEDS for each 12 m), else in a bed. A robot needs no bed: it waits in the stores or at the machines. Nobody is lost
const BEDS = 2, WAITS = ['stores', 'power', 'engines'];
export function settle(mods, people, stations = {}) {
  const at = new Map(), n = new Map(mods.map((m) => [m.key, 0])), put = (p, key) => { at.set(p.id, key); n.set(key, n.get(key) + 1); }, home = mods.filter((m) => m.cat === 'crew'), bridge = mods.find((m) => m.kind === 'bridge') || mods[0];
  for (const p of people) if (fit(p) && n.has(stations[p.id])) put(p, stations[p.id]);
  const ward = mods.filter((m) => m.cat === 'medical'), robot = (p) => p.kind === 'machine', space = WAITS.flatMap((c) => mods.filter((m) => m.cat === c && m.room)), rank = (p) => (fit(p) ? (robot(p) ? 2 : 1) : 0), lying = new Map();
  for (const p of [...people].sort((a, b) => rank(a) - rank(b))) if (!at.has(p.id)) { const m = (!fit(p) && !robot(p) && ward.find((q) => (lying.get(q.key) || 0) < BEDS * q.len / S)) || (robot(p) ? space.find((q) => n.get(q.key) < q.room) : home.find((q) => n.get(q.key) < q.beds)) || home.find((q) => n.get(q.key) < q.room) || bridge; if (m) { put(p, m.key); if (m.cat === 'medical') lying.set(m.key, (lying.get(m.key) || 0) + 1); } }
  return at;
}
export const teamAt = (at, people, key) => people.filter((p) => at.get(p.id) === key);
// stations without enough people: [{ key, name, short }]
export const gaps = (mods, at) => { const n = {}; for (const k of at.values()) n[k] = (n[k] || 0) + 1; return mods.filter((m) => (n[m.key] || 0) < m.need).map((m) => ({ key: m.key, name: m.name, short: m.need - (n[m.key] || 0) })); };
export function allowed(mods, people, at, id, key, swap = false) {
  const p = people.find((q) => q.id === id), m = mods.find((q) => q.key === key); if (!p) return 'This person is not on board.'; if (!m) return 'This module is not on the ship.'; if (!fit(p)) return `${p.name} is not well yet.`; if (!m.room) return 'Nobody can work there: it is outside, in space.'; if (at.get(id) === key) return `${p.name} is there already.`; // a new post for the same place would count half for two days
  return !swap && teamAt(at, people, key).length >= m.room ? `${m.name}: there is no free place. Swap two people.` : '';
}
// the two moves of a swap: [[id, key], [id, key]], or { why }
export function pairOf(mods, people, at, a, b) { const why = allowed(mods, people, at, a, at.get(b), true) || allowed(mods, people, at, b, at.get(a), true); return why ? { why } : [[a, at.get(b)], [b, at.get(a)]]; }
// down in a module: 'drive' (the stern is down), 'field', 'wheel' (outward, half weight) or 'none'
export const weight = (d, m, drive = false) => (m.id === 'wheel' ? 'wheel' : drive ? 'drive' : d.n * S > 400 ? 'field' : 'none');
// the parts for the pictures: those of the builder, and each other part that the yard can place, with a plain housing. mods: MODS of show-panels-build.js. known: the fleets whose colours are loaded
export const hulls = (mods, known) => ({ ...mods, ...Object.fromEntries(Object.keys(SEATS).filter((id) => !mods[id]).map((id) => { const P = PARTS[id]; return [id, { ...P, seat: SEATS[id].seat, len: SEATS[id].len, from: known.includes(P.from) ? P.from : 'exu' }]; })) });
// the way of a person in a room, as points: from where they are to the aisle, along it, and to the place. Near things are reached straight
const slant = (d, k) => Math.max(-.7, Math.min(.7, d * k)); // people walk a little ahead on the way to and from the aisle, but not far in a long room
export const wayOf = (aisle, at, to) => { const { abs, hypot } = Math, P = [[...at]]; if (abs(at[1] - aisle) > .3 && hypot(at[0] - to[0], at[1] - to[1]) > 1) P.push([at[0] + slant(to[0] - at[0], .12), aisle]); if (abs(to[1] - aisle) > .3 && (P.length > 1 || abs(at[0] - to[0]) > 1)) P.push([to[0] + slant(at[0] - to[0], .08), aisle]); P.push([...to]); return P; };
// the end of a way for who is called back: along the aisle, then to the place, always by the same corner
export const turnOf = (aisle, at, to) => [[...at], [to[0] + slant(at[0] - to[0], .08), aisle], [...to]];
export const doorOf = (room) => [room.door.x * (room.L / 2 + .75), room.door.z];
export const STILL = ['sit', 'ride', 'lie']; // tasks in a seat or a bed: people stand beside it first
// where a person stands before they go into a seat or a bed: in front of the seat (from: the side of it, in radians, where a table is in front), beside the bed
export const besideOf = (room, s) => { const a = s.yaw + (s.o?.from || 0); return !STILL.includes(s.do) ? s.p : s.do === 'lie' ? [s.p[0], s.p[1] + .78 * (Math.sign(room.aisle - s.p[1]) || 1)] : [s.p[0] + .56 * Math.cos(a), s.p[1] - .56 * Math.sin(a)]; };
const hypotOf = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// how near a way comes to a point
const nearTo = (P, [x, z]) => Math.min(...P.slice(1).map((b, i) => { const a = P[i], u = b[0] - a[0], v = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(a[0] + u * k - x, a[1] + v * k - z); }));
export const CLEAR = .7; // metres between a waiting place and each way that somebody can walk
// where people wait who have no work: pairs, face to face, beside the aisle. A pair keeps away from the eye of the room, from who is at work, from the walls, from the other pairs and from each way between two places or the door. A small room has fewer places, or none. A room that is full of things says where its pairs can stand (wait: [x, z, turn])
export const waitsOf = (room, most) => {
  const { L, F, aisle, eye = [0, 0, 99], posts, wait } = room, m = Math.max(1, Math.floor((L - 2.4) / 2.1) + 1), by = m > 1 ? Math.min(2.6, (L - 2.4) / (m - 1)) : 0, step = m % 3 ? 3 : m % 2 ? 2 : m > 1 ? m - 1 : 1, out = [], ends = [doorOf(room), ...posts.flatMap((q) => (STILL.includes(q.do) ? [besideOf(room, q), q.p] : [q.p]))], far = [-L / 2, 0, L / 2].map((x) => [x, aisle]), to = (a, b) => [wayOf(aisle, a, b), wayOf(aisle, b, a)], ways = ends.flatMap((a) => [...ends.flatMap((b) => (a === b ? [] : to(a, b))), ...far.map((b) => turnOf(aisle, b, a))]), clear = (W) => W.every((a) => [...far.map((b) => turnOf(aisle, b, a.p)), ...ends.flatMap((b) => to(a.p, b)), ...W.flatMap((b) => (a === b ? [] : to(a.p, b.p)))].every((w) => W.every((o) => o === a || hypotOf(w.at(-1), o.p) < .01 || hypotOf(w[0], o.p) < .01 || nearTo(w, o.p) >= CLEAR)));
  for (let k = 0; k < (wait ? wait.length : m * 3) && out.length < most; k++) { const [x, z, a] = wait ? wait[k] : [((k * step) % m - (m - 1) / 2) * by, aisle + .85 + Math.floor(k / m) * .8, .12 + ((k * 2.4) % 3) * .15], n = out.length, two = [-1, 1].map((side) => ({ p: [x + side * .5 * Math.cos(a), z - side * .5 * Math.sin(a) * .6], yaw: a * .7 + (side > 0 ? Math.PI : 0), do: 'talk', with: -1 - (n + (side > 0 ? 0 : 1)), o: { side } }));
    if (!two.every(({ p }) => p[1] < F - .25 && Math.hypot(p[0] - eye[0], p[1] - eye[2]) > 2.6 && posts.every((q) => q.do === 'lie' || Math.hypot(p[0] - q.p[0], p[1] - q.p[1]) > .75) && ways.every((w) => nearTo(w, p) >= CLEAR) && out.every((o) => Math.hypot(p[0] - o.p[0], p[1] - o.p[1]) >= CLEAR))) continue;
    if (clear([...out, ...two])) out.push(...two); }
  return out.slice(0, most); };
