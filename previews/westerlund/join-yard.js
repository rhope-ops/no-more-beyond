// The yards for the player in the one world. The rules are in ship-rules.js and ship-yard.js, the contract in docs/tasks/westerlund-world.md. No drawing
// The design of a ship is one line of text in w.ships[id].mods[0]. dataOf(ship) makes the ship for battle.js from it, designOf(ship) the design, screenOf(ship) the state for the pictures of the builder
// Asked by others: design { ship }, check { design }. Two acts change nothing and answer the screen: price { design, fresh } (a refit, or a new ship when fresh) and parts { } (what this place sells to the player)
// Every number is a sample
import { save, load, check, sheet, toShip } from './ship-rules.js';
import { build, refit, sells, prize, NEED, PRICE } from './ship-yard.js';
import { PARTS, cls } from './parts.js';
import { termsOf } from './backgrounds.js';
import { MAKERS, TOP, priceOf, sayOf, familyOf } from './makers.js';
import * as M from './yard-modules.js'; // whole modules from beaten ships
import { welcome, room, TANK } from './game-me.js';
import { named } from './ship-names.js';
import { cls as sizeOf } from './game-map.js';
import { whole, plain as object, list, num, own, purse, economy } from './join-safe.js';
export const FIRST = 'W1;Second%20Shift;14;drive2.0.0,reactor1.2.0,rad2.2.0,rad2.4.0,tank.4.2,tank.4.0,folder1.6.0,berths.8.0,cargo.7.2,sensor.11.0,bridge1.12.0,laser.10.2,shield0.9.1;1.s.20,10.f.50;;j3u26t'; // START of the builder screen (a test compares them)
export const HULL = 'yard:small', LARGEST = 2;                   // the name of the hull says only that a yard built it: its size is in cls and t of the ship. LARGEST: the last class that the map of the world knows
export const isOurs = (s) => !!s?.hull?.startsWith('yard:');
// a line that is damaged counts as the start ship, so that a bad save never stops the game. step() writes the good line back
export const sound = (t) => { try { load(t); return true; } catch { return false; } };
export const designOf = (s) => (isOurs(s) ? load(sound(s.mods?.[0]) ? s.mods[0] : FIRST) : null), 
// the ship for the fight, with the people that are on board (the first stations first). wear slows it
  dataOf = (s) => { const d = designOf(s); if (!d) return null; const q = toShip(d, { name: s.name || d.name, hurt: s.wear ? d.parts.map(() => s.wear) : null }); if (Number.isFinite(s.crew) && s.crew < q.crew.length) q.crew = q.crew.slice(0, Math.max(0, s.crew)); return q; };
export const screenOf = (s) => { const d = designOf(s); return d && { frame: d.n * 12 > 400 ? 'large' : 'small', name: d.name, n: d.n, next: d.parts.length + 1, list: d.parts.map(([id, x, t, op], i) => ({ uid: i + 1, id, x, t, ...(op && { op }) })), armor: d.armor.map(([i, side, mm]) => ({ uid: i + 1, side, mm })) }; };
// the steps of ship-yard.js (0 enemy to 5 one of them) from -100 to 100
export const trust = (n) => (n < -10 ? 0 : n < 10 ? 1 : n < 30 ? 2 : n < 50 ? 3 : n < 75 ? 4 : 5);
const steel = (d) => prize(d, d.parts.map(() => 1)).worth; // only its armor
const YARDS = { capital: ['home'], station: ['yard1'] }, SLIPS = { capital: 2, station: 1 }; // SLIPS: new ships of the player at one time
const mine = (w) => { const s = w.ships[w.me.ship]; return s?.own === 'me' ? s : null; }, here = (w) => { const at = mine(w)?.at, P = w.places[at]; return P && P.own !== 'me' /* a place of the player has no yard of this kind */ && welcome(w, at) && YARDS[P.kind] ? { at, P, f: P.own } : null; }, stands = (w, f) => w.standing[f < 'me' ? `${f}|me` : `me|${f}`] || 0;
const read = (text) => { try { return { d: load(text) }; } catch (e) { return { why: e.message }; } };
// a place sells what its faction makes, and the basic parts of everybody. What another faction makes, but this one can build too, asks for one more step of trust. A part that your own laboratory knows needs no seller
export function offer(w, x, id, f) {
  const P = PARTS[id], n = trust(stands(w, f)), knows = new Set(x.ask('research', 'knows', { f }) || []); if (P.tier !== 'basic' && (x.ask('research', 'knows', { f: 'me' }) || []).includes(id)) return { ok: true, own: true };
  if (P.from === f || P.needs === 'research') return sells(f, id, { standing: n, knows }); if (P.tier === 'basic') return n >= 1 ? { ok: true } : { ok: false, why: 'They sell nothing to you.' }; if (!knows.has(id)) return { ok: false, why: 'This faction does not make it.' };
  const need = NEED[P.tier] + 1; return n >= need ? { ok: true } : { ok: false, why: `It is a part of another maker. Your standing is ${n}, and it asks for ${need}.` };
}
const known = (x, f) => new Set([...(x.ask('research', 'knows', { f: 'me' }) || []), ...(x.ask('research', 'knows', { f }) || [])]);
const goods = (w, g) => { const o = { ...g }; if (!economy(w)) { o.parts = (o.parts || 0) + (o.electronics || 0) + (o.rare || 0); delete o.electronics; delete o.rare; } for (const k in o) if (!(o[k] > 0)) delete o[k]; return o; }; // without the economy nobody makes electronics or rare metals
const WORD = { parts: 'machine parts', plate: 'plate', nevenite: 'nevenite', electronics: 'electronics', rare: 'rare metals' };
const made = (part, seat, maker, grade, fleet) => ({ part, share: 1, level: 1, maker, grade, built: true, hurt: 0, kg: PARTS[part].mass * 1000, fleet, from: 'own', mine: true, seat });
// own building of researched grades and learned maker shapes: force is always 1, built: true keeps them out of saved salvage
function builtOf(w, x, d, built) {
  if (!Array.isArray(built) || !built.length) return { list: [], extra: 0 };
  const seats = new Map(d.parts.map(([id, sx, t = 0]) => [`${id}.${sx}.${t}`, id])), learned = new Set(x.ask('research', 'makers', { f: 'me' }) || []), out = [], seen = new Set(); let extra = 0;
  for (const b of built) {
    const part = seats.get(b?.seat); if (!part || seen.has(b.seat)) return { why: 'Invalid module seat for own grade.' };
    seen.add(b.seat); const maker = b.maker || null; if (maker && (!MAKERS[maker] || maker !== w.me.faction && !learned.has(maker))) return { why: 'You have not learned this maker yet.' };
    const grade = Number.isInteger(b.grade) ? b.grade : 1, maxG = x.ask('research', 'grade', { f: 'me', part }) || 1;
    if (grade < 1 || grade > TOP) return { why: 'Invalid module grade.' };
    if (grade > maxG) return { why: `Research unlocks grade ${maxG} for ${PARTS[part].name}.` };
    const perk = grade >= 3 ? (b.perk === 'b' ? 'b' : 'a') : undefined;
    extra += Math.max(0, Math.round(PARTS[part].cost * (priceOf({ part, maker, grade, perk, level: 1 }) - 1)));
    out.push({ ...made(part, b.seat, maker, grade, w.me.faction), ...(perk && { perk }) });
  }
  return { list: out, extra };
}
// price of a new ship, or of a refit of the ship of the player. { ok, why } or { ok, credits, goods, days, ... }
function quote(w, my, x, H, d, old, loan = false, use = [], built = []) {
  const B = builtOf(w, x, d, built); if (B.why) return { ok: false, why: B.why };
  const m = M.plan(w, my, w.me.ship, old, d, use); if (m.why) return { ok: false, why: m.why };
  for (const bm of B.list) { if (m.take.some((q) => q.seat === bm.seat)) return { ok: false, why: 'Do not fit a saved module and a built grade on the same seat.' }; const hit = m.stay.find((q) => q.seat === bm.seat); if (hit && !hit.built) return { ok: false, why: 'A saved module occupies that seat. Remove it before building an own grade there.' }; m.marks.set(bm.seat, { maker: bm.maker, grade: bm.grade, perk: bm.perk, level: 1 }); m.stay = m.stay.filter((q) => q.seat !== bm.seat); }
  const o = { stock: m.stock, marked: m.marked, swaps: m.swaps, marks: m.marks, by: H.f, yards: YARDS[H.P.kind], level: x.ask('research', 'level', { f: H.f }) || 1, knows: known(x, H.f), gives: !loan }, q = old ? refit(old, d, o) : build(d, o); if (!q.ok) return q; if (cls(d.n * 12) > LARGEST) return { ok: false, why: 'No yard builds a ship of this length for you.' };
  for (const id of new Set(q.fresh)) { const s = offer(w, x, id, H.f); if (!s.ok) return { ok: false, why: `${PARTS[id].name}: ${s.why}` }; } q.goods = goods(w, q.goods); for (const g in q.goods) if ((H.P.store[g] || 0) < q.goods[g]) return { ok: false, why: `The yard has too little: ${WORD[g] || g}.` }; q.credits += B.extra; if (q.credits > 0) q.credits = Math.round(q.credits * termsOf(w).price); q.mods = m; q.built = B.list; return q;
}
const pay = (w, x, H, q, why) => { if (q.credits > 0 && !x.pay('me', H.f, q.credits, why)) return `That costs ${q.credits} credits.`; /* money back for old parts comes when the work is done */ for (const g in q.goods) x.use(H.at, g, q.goods[g], why); return ''; };
// class, tonnes without load, and living conditions, for the world. They follow the design
export const size = (d) => { const q = toShip(d); return { cls: q.cls, t: q.tonnes, home: q.home }; }, fit = (x, id, text) => { x.fit(id, [text]); x.set(id, size(load(text))); };
export const LOAN = 'loan'; // a tag of the ship
const lent = (s) => !!s?.tags?.includes(LOAN);
const hands = (w, x, id) => { if (w.sys.crew == null) x.set(id, { crew: toShip(designOf(w.ships[id])).crew.length }); }; // the crew system counts them when it is there
export const DUE = 5e7; // credits: no ship has old parts for more
// what the old parts of this ship can be worth at most
const most = (S) => { const d = S && designOf(S); return d ? Math.round(d.parts.reduce((n, [id]) => n + PARTS[id].cost, 0) * PRICE.back + 50000) : 0; };
// the complete part, put right: orders that nobody can finish go, sums have a limit, and only an owner with a purse owes something
function repair(w, my) {
  delete my.held; delete my.n; M.repair(w, my, designOf); my.due = list(my.due).filter((d) => purse(w, d.by) && num(d.cr, 1, DUE, 0)).map((d) => ({ by: d.by, cr: Math.round(d.cr) }));
  my.jobs = list(my.jobs).filter((j) => ['build', 'refit'].includes(j.what) && own(w.places, j.at) && Number.isFinite(j.end) && (j.what === 'build' || isOurs(own(w.ships, j.ship)) && w.ships[j.ship].own === 'me')).map((j) => { const by = purse(w, j.by) ? j.by : w.places[j.at].own; return { what: j.what, ship: j.what === 'refit' ? j.ship : null, at: j.at, design: sound(j.design) ? j.design : FIRST, end: num(j.end, 0, w.day + 400, w.day + 1), by, back: j.what === 'refit' && by === w.places[j.at].own && !lent(w.ships[j.ship]) ? num(j.back, 0, most(w.ships[j.ship]), 0) : 0, ...orders(w, my, j) }; });
}
export default whole({
  id: 'yard', v: 2, up: { 1: (my) => (object(my) ? my : {}) }, after: ['me'], every: 1, // repair() brings an older part up
  start(w, x) { for (const s in w.ships) if (isOurs(w.ships[s]) && !w.ships[s].mods.length) { fit(x, s, FIRST); hands(w, x, s); } return { jobs: [], due: [], mods: [], last: 0, fitted: {}, sunk: [], sold: {} }; },
  step(w, my, x) {
    M.tally(w, my, x);
    for (const id in w.ships) if (isOurs(w.ships[id]) && !sound(w.ships[id].mods?.[0])) { fit(x, id, FIRST); x.say('design.lost', { ship: id }); }
    for (const id in w.ships) if (isOurs(w.ships[id]) && (w.ships[id].t == null || w.ships[id].home == null)) x.set(id, size(designOf(w.ships[id]))); // an older save
    for (const id in w.ships) if (w.ships[id].own === 'me' && w.ships[id].state === 'yard' && !my.jobs.some((q) => q.ship === id)) x.set(id, { state: 'fit' }); // no order holds it
    for (const j of my.jobs.filter((q) => q.end <= w.day && w.places[q.at]?.own !== q.by)) stop(w, my, x, j); // the yard was lost today, and nobody has said it yet
    for (const d of my.due.filter((q) => x.pay(q.by, 'me', q.cr, 'old parts'))) my.due.splice(my.due.indexOf(d), 1);
    const s = mine(w); if (w.sys.crew == null && isOurs(s) && s.state === 'fit' && w.places[s.at] && welcome(w, s.at)) { const n = dataOf({ ...s, crew: null }).crew.length; if (s.crew < n) x.set(w.me.ship, { crew: n }); } // new people come on board in a port that lets you in
    for (const j of my.jobs.filter((q) => q.end <= w.day)) { my.jobs.splice(my.jobs.indexOf(j), 1); if (j.what === 'build') { const d = load(j.design), s = x.ship({ hull: HULL, own: 'me', at: j.at, crew: toShip(d).crew.length, mods: [j.design], ...size(d), name: Object.values(w.ships).some((o) => o.own === 'me' && o.name === d.name) ? undefined : d.name /* none: ship-names.js gives one, so two builds of one design are two names */, tags: ['can:fight', 'can:carry'] }); x.stop('yard'); if (s) { if (j.set?.length) my.fitted[s] = j.set; x.say('yard.done', { ship: s, at: j.at }); } continue; } const S = w.ships[j.ship]; if (!S || S.state !== 'yard') continue; fit(x, j.ship, j.design); M.loose(w, my, x, j.ship, j.out || []); my.fitted[j.ship] = [...(j.stay || my.fitted[j.ship] || []), ...(j.set || [])]; x.set(j.ship, { state: 'fit' }); hands(w, x, j.ship); if (j.back && !x.pay(j.by, 'me', j.back, 'old parts')) { my.due.push({ by: j.by, cr: j.back }); x.say('unpaid', { who: j.by, what: 'old parts' }); } x.say('ship.fixed', { ship: j.ship, at: S.at }); x.stop('yard'); }
  },
  on: {
    'ship.made'(w, my, x, e) { const S = w.ships[e.ship]; if (!isOurs(S) || S.mods.length) return; fit(x, e.ship, FIRST); hands(w, x, e.ship); x.set(e.ship, { tags: [...S.tags, LOAN] }); }, // a ship without a design comes from the employer after a loss: it is a loan
    'story.begin'(w, my, x, e) { const id = w.me.ship, S = w.ships[id]; if (isOurs(S) && MAKERS[e.maker]) my.fitted[id] = designOf(S).parts.filter(([part]) => familyOf(PARTS[part])).map(([part, sx, t = 0]) => made(part, `${part}.${sx}.${t}`, e.maker, 1, e.maker)); }, // the faction that made the first ship also made its weapons, shield, reactor and drive
    'salvage.fixed'(w, my, x, e) { strip(w, my, x, e.ship, e.gone || []); }, 'ship.lost'(w, my, x, e) { for (const j of my.jobs) if (j.ship === e.ship) M.undo(w, my, x, j, true); my.jobs = my.jobs.filter((q) => q.ship !== e.ship); if (e.own === 'me' && isOurs(w.ships[e.ship]) && !my.sunk.includes(e.ship)) my.sunk.push(e.ship); }, 'module.saved'(w, my, x, e) { M.saved(w, my, x, e); },
    // a yard that is lost takes the new ship with it. A ship in the slip is free again
    'place.lost'(w, my, x, e) { gone(w, my, x, e.place); M.shut(w, my, x, e.place); }, 'place.taken'(w, my, x, e) { gone(w, my, x, e.place); M.shut(w, my, x, e.place); },
  },
  acts: {
    ...M.acts,
    price(w, my, x, { design, fresh = false, use = [], built = [] } = {}) { const H = here(w), s = mine(w); if (!H) return { ok: false, why: 'No yard here works for you.' }; const r = read(design); if (r.why) return { ok: false, why: r.why }; const old = fresh ? null : designOf(s); if (!fresh && !old) return { ok: false, why: 'The yards here do not know this hull.' }; const q = quote(w, my, x, H, r.d, old, lent(s), use, built); return q.ok ? { ok: true, cost: q.credits, work: Math.ceil(q.days), goods: q.goods, used: Object.fromEntries(q.mods.take.reduce((o, k) => o.set(k.seat.split('.')[0], (o.get(k.seat.split('.')[0]) || 0) + 1), new Map())), out: Object.fromEntries(q.mods.out.reduce((o, k) => o.set(k.part, (o.get(k.part) || 0) + 1), new Map())) } : { ok: false, why: q.why }; },
    parts(w, my, x) { const H = here(w); return H ? { ok: true, parts: Object.fromEntries(Object.keys(PARTS).filter((id) => id !== 'plate').map((id) => { const o = offer(w, x, id, H.f); return [id, o.ok ? '' : o.why]; })) } : { ok: false, why: 'No yard here works for you.' }; },
    refit(w, my, x, { design, use = [], built = [] } = {}) {
      const H = here(w), s = mine(w); if (!H) return { ok: false, why: 'No yard here works for you.' }; if (!isOurs(s)) return { ok: false, why: 'The yards here do not know this hull.' }; if (s.state === 'yard') return { ok: false, why: 'Your ship is in the slip already.' }; if (w.sys.me?.meet) return { ok: false, why: 'First answer the ship in front of you.' }; if (s.wear > .05) return { ok: false, why: 'First repair the ship.' }; const r = read(design); if (r.why) return { ok: false, why: r.why }; const was = designOf(s), text = save(was.prize ? { ...r.d, prize: true } : r.d); if (text === save(was) && !(Array.isArray(use) && use.length) && !(Array.isArray(built) && built.length)) return { ok: false, why: 'Nothing changes.' }; const q = quote(w, my, x, H, r.d, designOf(s), lent(s), use, built); if (!q.ok) return { ok: false, why: q.why }; const back = Math.max(0, -q.credits); if (back > (w.money[H.f] || 0)) return { ok: false, why: 'They have no money to pay for your old parts.' }; const no = pay(w, x, H, q, 'refit'); if (no) return { ok: false, why: no };
      const days = Math.ceil(q.days), set = [...M.take(w, my, x, q.mods), ...q.built]; if (!days) { fit(x, w.me.ship, text); my.fitted[w.me.ship] = [...q.mods.stay, ...set]; hands(w, x, w.me.ship); return { ok: true, credits: -q.credits }; } my.jobs.push({ what: 'refit', ship: w.me.ship, at: H.at, design: text, end: w.day + days, by: H.f, back, set, stay: q.mods.stay, out: q.mods.out }); x.set(w.me.ship, { state: 'yard' }); return { ok: true, credits: -q.credits, days }; },
    build(w, my, x, { design, use = [], built = [] } = {}) { const H = here(w); if (!H) return { ok: false, why: 'No yard here works for you.' }; if (my.jobs.filter((j) => j.what === 'build' && j.at === H.at).length >= SLIPS[H.P.kind]) return { ok: false, why: 'All slips here are full.' }; const r = read(design); if (r.why) return { ok: false, why: r.why }; const q = quote(w, my, x, H, r.d, null, false, use, built); if (!q.ok) return { ok: false, why: q.why }; const no = pay(w, x, H, q, 'ship'); if (no) return { ok: false, why: no }; const end = w.day + Math.ceil(q.days); my.jobs.push({ what: 'build', ship: null, at: H.at, design: save(r.d), end, by: H.f, back: 0, set: [...M.take(w, my, x, q.mods), ...q.built], stay: [], out: [] }); return { ok: true, credits: -q.credits, end }; },
    // a second ship is sold for its parts. Its load stays here with the buyer only when you leave it: so first it must be empty
    sell(w, my, x, { ship } = {}) { const H = here(w), S = w.ships[ship]; if (!H) return { ok: false, why: 'Nobody buys a ship here.' }; if (!S || S.own !== 'me' || S.at !== H.at || S.state !== 'fit') return { ok: false, why: 'This ship is not here, or not ready.' }; if (!isOurs(S)) return { ok: false, why: 'The yards here do not know this hull.' }; if (lent(S)) return { ok: false, why: 'This ship is a loan of your employer.' }; if (ship === w.me.ship) return { ok: false, why: 'You are on board.' }; if (M.holds(my, ship) || Object.keys(S.hold).length) return { ok: false, why: 'First unload it.' }; const d = designOf(S), q = M.worthOf(w, my, x, H.at, d.parts, S.wear), cr = q.cr + steel(d); if (!x.pay(H.f, 'me', cr, 'ship')) return { ok: false, why: 'They have no money now.' }; q.done(); x.scrap(ship); return { ok: true, credits: cr }; },
    move(w, my, x, { ship, good, kg = Infinity } = {}) { const S = w.ships[ship], s = mine(w); if (!S || S.own !== 'me' || !s?.at || S.at !== s.at || ship === w.me.ship) return { ok: false, why: 'This ship is not here.' }; if (typeof good !== 'string') return { ok: false, why: 'Say which good.' }; if (good === 'modules') return { ok: false, why: 'A module moves only as a whole.' }; const n = Math.min(kg, S.hold[good] || 0, good === 'nevenite' ? Math.max(0, TANK[sizeOf(s)] - (s.hold.nevenite || 0)) : Math.max(0, room(s))); if (!(n > 0)) return { ok: false, why: 'Nothing can be moved.' }; x.move(ship, w.me.ship, good, n); return { ok: true, kg: n }; },
  },
  asks: {
    // the workshops and rooms of a ship where somebody works: { id, kind, step, form, tonnes, seat, op }. For join-supply.js (kind: maker), the crew and the hub
    rooms: (w, my, { ship, kind = 'maker' }) => { const d = designOf(w.ships[ship]); return d ? d.parts.filter(([id, , , op]) => PARTS[id].civil && PARTS[id].kind === kind && op).map(([id, x, t = 0, op]) => ({ id, kind, step: PARTS[id].makes ?? null, form: PARTS[id].form, tonnes: PARTS[id].mass, seat: `${id}.${x}.${t}`, op })) : null; },
    // where goods can lie: { id, seat, carries: t, room: m3, door: m or null (open) }. Only ships from a yard; null for a hull of a faction
    bays: (w, my, { ship }) => { const d = designOf(w.ships[ship]); return d ? d.parts.filter(([id]) => PARTS[id].carries).map(([id, x, t = 0]) => ({ id, seat: `${id}.${x}.${t}`, carries: PARTS[id].carries, room: PARTS[id].room, door: PARTS[id].door })) : null; },
    choices: M.choices, design: (w, my, { ship }) => { const d = designOf(w.ships[ship]); return d && save(d); }, plan: (w, my, { ship }) => { const S = w.ships[ship], q = S && dataOf(S); return q && { id: ship, name: q.name, fleet: q.fleet, cls: q.cls, len: q.len, tonnes: q.tonnes, parts: q.parts.map(({ part, kind, share }) => ({ part, kind, share })) }; }, /* for the wreck of such a ship */ module: M.line, check: (w, my, { design, ship }) => { const r = read(design); if (r.why) return { ok: false, faults: [{ key: 'text', say: r.why }], notes: [] }; const c = check(sheet(r.d, M.marksOf(my.fitted[ship]))); return { ok: c.ok, faults: c.faults, notes: c.notes, n: plain(c.n) }; } },
  fight(w, my, x, setup) { for (const l of setup.sides) for (const q of l) { const S = w.ships[q.id]; if (isOurs(S)) q.ship = M.lift(my, q.id, q.ship?.parts ? q.ship /* made already, with its people (play-world.js) */ : dataOf(S), designOf(S)); } },
  view(w, my) { const s = mine(w), H = here(w), o = { design: null, check: null, price: termsOf(w).price, jobs: my.jobs.map((j) => ({ ...j })), ships: Object.keys(w.ships).filter((k) => w.ships[k].own === 'me' && w.ships[k].state !== 'wreck').map((k) => ({ id: k, name: named(w, k), at: w.ships[k].at, active: k === w.me.ship, state: w.ships[k].state, kills: w.ships[k].kills || 0, robbed: w.ships[k].robbed || 0, ...(w.ships[k].was && { was: w.ships[k].was }) })), modules: M.view(w, my), fitted: (my.fitted[w.me.ship] || []).map((m) => ({ ...m, name: PARTS[m.part]?.name || m.part, ...sayOf(m) })), here: !!H, trust: H ? trust(stands(w, H.f)) : 0 }; if (isOurs(s)) { const d = designOf(s), c = check(sheet(d, M.marksOf(my.fitted[w.me.ship]))); o.design = save(d); o.check = { ok: c.ok, faults: c.faults, notes: c.notes, n: plain(c.n) }; } return o; },
}, repair);
// numbers for the screen: JSON knows no Infinity
const plain = (n) => Object.fromEntries(Object.entries(n).filter(([, v]) => typeof v === 'number' || typeof v === 'boolean').map(([k, v]) => [k, v === Infinity ? null : v]));
// a wreck of an own ship flies again: what is not there any more goes out of the design. gone: places in the plan (asks plan), which has the parts of the design first, in their order
function strip(w, my, x, ship, gone) { const S = w.ships[ship], d = isOurs(S) && designOf(S), away = new Set(gone.filter((i) => d && i < d.parts.length)); if (!away.size) return; const at = new Map(); let n = 0; d.parts.forEach((p, i) => { if (!away.has(i)) at.set(i, n++); }); fit(x, ship, save({ ...d, parts: d.parts.filter((p, i) => at.has(i)), armor: (d.armor || []).filter(([i]) => at.has(i)).map(([i, ...r]) => [at.get(i), ...r]) })); const gone0 = new Set([...away].map((i) => { const [id, x0, t = 0] = d.parts[i]; return `${id}.${x0}.${t}`; })); my.fitted[ship] = (my.fitted[ship] || []).filter((m) => { if (gone0.has(m.seat)) x.say('module.gone', { id: 0, part: m.part, how: 'lost', to: null, worth: 0 }); return !gone0.has(m.seat); }); }
// the modules of an open order in a loaded save. An older order has only counts: what stays follows from the two designs
function orders(w, my, j) { const d = sound(j.design) ? load(j.design) : null, set = M.marks(j.set, d), a = j.ship && designOf(own(w.ships, j.ship)), had = M.marks(my.fitted[j.ship], a); if (Array.isArray(j.stay)) return { set, stay: M.marks(j.stay, d).filter((m) => !set.some((q) => q.seat === m.seat)), out: M.marks(j.out).slice(0, had.length) }; const stay = M.marks(had, d).filter((m) => !set.some((q) => q.seat === m.seat)); return { set, stay, out: had.filter((m) => !stay.some((q) => q.part === m.part && q.from === m.from)) }; }
function stop(w, my, x, j) { my.jobs.splice(my.jobs.indexOf(j), 1); M.undo(w, my, x, j); if (j.ship && w.ships[j.ship]?.state === 'yard') x.set(j.ship, { state: 'fit' }); x.say('yard.lost', { place: j.at, ship: j.ship }); x.stop('yard'); }
function gone(w, my, x, p) { for (const j of my.jobs.filter((q) => q.at === p)) stop(w, my, x, j); }
