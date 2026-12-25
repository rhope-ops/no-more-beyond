// Salvage, towing and refit in the one world (contract: docs/tasks/westerlund-world.md). The rules stay in salvage.js and tow.js. No drawing. Tests: join-salvage.test.mjs
// my: { wrecks: { ship: its ledger }, job: { ship, until } | null, hauls: [ships on the line], news: what the last day of work brought, ai: [trips of the salvage ships of the factions], built: { faction: day of its last new one } }
// A wreck is a ship of the world with the state 'wreck'. Its hold is the hold in the world; hull and parts are in the ledger. Out of it come plate, machine parts and nevenite
// It hears: module.filled { ship, place, part, share, hurt, kg } from join-yard.js. It says: module.saved { ship or at, part, share, hurt, kg, tier, cls, level, fleet, from } for join-yard.js, which keeps the list · module.broken { part, from } · confront { ship, at, asks, claim } when somebody stops the work · rescue.fact for the leaders · salvage.demi { thing } · salvage.fixed { ship }
import { costs } from './backgrounds.js';
import * as R from './salvage.js';
import * as T from './tow.js';
import * as D from './rescue-data.js';
import { feel, tugOf, who as whose } from './join-rescue.js';
import { hexAt, apart } from './game-hex.js';
import { way, burn, cls, mass } from './game-map.js';
import { pass } from './game-gates.js';
import { TANK, HIRE, room, welcome, nameOf, missing, FIRST } from './game-me.js';
import { CONVOY } from './join-economy.js';
import { HULLS } from './intel-data.js';
import { PARTS } from './parts.js';
import { payee } from './join-safe.js';
import { usual, sayOf } from './makers.js';
import { levelOf } from './strength.js';
import { space, left, hauler, role, wide, REST } from './space.js';
import { BASE } from './eco-data.js';
export const SEE = 3, COMES = { claim: .3, pir: .15 }, MOST = 8e4, PRIZE = 4, AGAIN = 20, HOLDS = 60; // samples. SEE: hexes at which somebody sees the work. COMES: chance for each day that such a ship comes. MOST: bytes of all ledgers in the save. PRIZE: people who bring a ship home. AGAIN: days until a ship of the same owner comes to this wreck again. HOLDS: days that a wreck holds together after the last work on it
const plain = (o) => JSON.parse(JSON.stringify(o)), sum = (l, f) => l.reduce((n, q) => n + f(q), 0);
const me = (w) => w.ships[w.me.ship], who = (w) => whose(w, w.sys.rescue);
const model = (S) => HULLS[S.hull] || HULLS[`any-${Math.min(2, cls(S))}`]; // a ship from the builder has no plan here: the usual one of its size
// what the rules need of the plan of a ship. An armor plate keeps its place in the list, but it is no module: its steel is in the hull. The places of the parts stay in the models
const design = (H) => ({ id: H.id, name: H.name, fleet: H.fleet, cls: H.cls, len: H.len, tonnes: H.tonnes, parts: H.parts.map((p) => ({ part: p.part, kind: p.kind === 'plate' ? 'none' : p.kind, share: p.share })), crew: [] });
// the plan of a ship from the builder: join-yard.js knows it, as plain data { id, name, fleet, cls, len, tonnes, parts: [{ part, kind, share }] }. Without an answer: the usual ship of its size
const learn = (w, my, x, s) => { const S = w.ships[s]; if (!S || HULLS[S.hull] || my.plans[s]) return; const H = x.ask('yard', 'plan', { ship: s }); if (H?.parts?.length && H.parts.every((p) => PARTS[p.part])) my.plans[s] = plain(design(H)); };
const slim = (rec) => { const { sim, people, lost, ...o } = rec; o.mods = o.mods.map(({ name, ...m }) => ({ ...m, kg: Math.round(m.kg * 10) / 10, hurt: Math.round(m.hurt * 1000) / 1000 })); /* the names are in the models */ void sim; void lost; return plain({ ...o, people: people.map(({ i, kind, hurt }) => ({ i, kind, hurt })), ship: design(rec.ship), goods: {} }); };
// nobody saw the fight: the ledger follows from the hull, its wear and the dice of this wreck
// flies: a ship that was taken and still flies is only as hurt as it is worn
export function guess(w, s, flies = false) {
  const S = w.ships[s], H = w.sys.salvage?.plans?.[s] || model(S), r = D.rnd(w.seed, s, 'wreck'), away = new Set(S.gone || []), P = H.parts.map((p, i) => { if (away.has(i)) return { ...p, kind: 'none', ok: false, hurt: 1, stock: 0 }; const x = flies ? Math.min(.7, S.wear * (.4 + 1.2 * r())) : Math.min(1, S.wear * .5 + r() ** 1.3 * 1.15); return { ...p, ok: p.kind !== 'none' && x < .75, hurt: p.kind === 'none' ? 1 : Math.min(1, x), stock: p.kind === 'missiles' && x < .5 ? 6 : 0 }; });
  const n = Math.round((H.crew?.length || 8) * .4), rec = R.wreckOf({ ship: H, P, crew: Array.from({ length: n }, () => ({ kind: 'person', state: 'dead' })), sim: null }, { site: S.at, day: S.since ?? w.day, seed: `${w.seed}/${s}`, fleet: D.LAW[H.fleet] ? H.fleet : D.LAW[S.own] ? S.own : w.me.faction }); return slim(rec);
}
const near = (w, s, test) => { const k = hexAt(w, s); return Object.keys(w.ships).filter((q) => q !== s && q !== w.me.ship && w.ships[q].at != null && w.ships[q].state === 'fit' && test(w.ships[q]) && apart(hexAt(w, q), k) <= SEE).sort((a, b) => apart(hexAt(w, a), k) - apart(hexAt(w, b), k))[0]; };
export const owners = (w, my, s) => { const rec = my.wrecks[s], S = w.ships[s]; if (!rec || S.own === 'me') return []; const at = w.places[S.at]?.own, l = R.claims({ ...rec, site: null }, w.day).map(({ f, why }) => ({ f, why })); if (at && !l.some((c) => c.f === at)) l.push({ f: at, why: 'it lies in their space' }); return l.filter((c) => c.f !== 'me' && c.f !== w.me.faction && !rec.paid.includes(c.f)); };
const open = (w, my, s) => { const S = w.ships[s]; if (!S || S.state !== 'wreck') return null; const m = me(w); return m?.at != null && hexAt(w, s) === hexAt(w, w.me.ship) ? S : null; };
// a ledger more: the oldest ones go when all together are too large. First those of others
// a ship that the player took in a fight and still has. Whole modules come out of it too, in a port
const prize = (w, my, s) => { const S = w.ships[s], m = me(w); return my.wrecks[s]?.prize && S?.own === 'me' && S.state === 'fit' && s !== w.me.ship && m?.at != null && w.places[m.at] && welcome(w, m.at) && hexAt(w, s) === hexAt(w, w.me.ship) ? S : null; };
const MAIN = ['reactor', 'bridge', 'drive', 'folder'], has = (rec, k) => rec.mods.some((m) => m.kind === k && m.at === 'main' && m.hurt < 1);
const stub = (r) => ({ reactor: r.reactor, winner: r.winner, hull: Math.round(r.hull), left: r.mods.map((m) => m.i), bodies: r.bodies, judged: r.judged, paid: r.paid, towed: !!r.towed, known: !!r.known, rooms: !!r.rooms, ...(r.last != null && { last: r.last }), ...(r.buoy != null && { buoy: r.buoy }) }), size = (o) => JSON.stringify(o).length, room4 = (w, my, rec) => { for (;;) { const l = Object.keys(my.wrecks).filter((q) => q !== my.job?.ship && !(my.wrecks[q].buoy > w.day)); if (!l.length || size(my.wrecks) + size(my.old) + size(rec) < MOST) return rec; const q = l.find((k) => w.ships[k]?.own !== 'me') ?? l[0]; my.old[q] = stub(my.wrecks[q]); delete my.wrecks[q]; } }, peek = (w, my, s) => { if (my.wrecks[s]) return my.wrecks[s]; const rec = guess(w, s), o = my.old[s]; if (o) { /* somebody worked on it before: what is gone stays gone */ const { hull, left, ...q } = o; rec.hull = Math.min(rec.hull, hull); rec.mods = rec.mods.filter((m) => left.includes(m.i)); rec.pieces = []; Object.assign(rec, q, { ammo: 0 }); } if (my.lost[s] === 'abandoned') rec.bodies = 0; return rec; }, ledger = (w, my, s) => { if (my.wrecks[s]) return my.wrecks[s]; const rec = peek(w, my, s); delete my.old[s]; return my.wrecks[s] = room4(w, my, rec); };
// goods go with the bay that is shot away: the bays that the page saw, else a share by the damage. Saved modules stay: join-yard.js has a list of them
function hit(w, x, s, e) {
  const S = w.ships[s]; if (!S || S.state === 'wreck') return;
  const all = space(S).t, seen = e.ships?.[s]?.salvage?.bays, own = !HULLS[S.hull]; let part = 0;
  if (seen && own) { x.set(s, { gone: [...new Set([...(S.gone || []), ...seen])] }); part = 1 - space(S).t / all; }
  else if (!seen && (e.hurt?.[s] || 0) > .1 && all > REST[cls(S)] + 1) part = Math.min(.5, e.hurt[s] * .6);
  if (part > 0) for (const g of Object.keys(S.hold)) if (!['nevenite', 'modules'].includes(g)) x.use(s, g, S.hold[g] * part, 'lost with the bay');
}
// what the builder's people think of it, when they know it, and the others who say that it is theirs
function act(w, my, x, s, what) {
  if (my.lost[s] || (w.ships[s].own === 'me' && !['back', 'home', 'robbed'].includes(what))) return null; // the own ship: nobody thanks for it, and nobody is angry
  const rec = my.wrecks[s], P = who(w), f = rec.fleet, seen = !!near(w, s, (S) => S.own === f) || w.places[w.ships[s].at]?.own === f || D.rnd(w.seed, s, what, 'heard')() < .3 /* one time for each deed, not each day */ || ['home', 'back'].includes(what), Q = what === 'home' || what === 'robbed' || what === 'left' ? R.bodies(rec, P, what, seen) : R.judge(P, { ...rec, site: null, judged: rec.judged }, what, seen);
  if (Q === P) return Q; const d = Q.deeds.at(-1); for (const g in Q.stand) if (Q.stand[g] !== P.stand[g]) feel(w, x, g, Math.round((Q.stand[g] - P.stand[g]) * 100), 'a wreck', { ...d, of: g, site: hexAt(w, s), seen: [g] }); return Q;
}
// the places of the plan where no part is that works
const lacking = (rec) => rec.ship.parts.map((p, i) => i).filter((i) => rec.ship.parts[i].kind !== 'none' && !rec.mods.some((m) => m.i === i && m.at === 'main' && !m.off && m.hurt < 1 && R.whole(rec, m)));
// of a ship from the builder: what is really not there any more. A loose part is only fixed again
const away = (rec) => rec.ship.parts.map((p, i) => i).filter((i) => rec.ship.parts[i].kind !== 'none' && !rec.mods.some((m) => m.i === i && m.at === 'main' && m.hurt < 1));
const wearOf = (rec, not = []) => { const l = rec.ship.parts.map((p, i) => [p, i]).filter(([p, i]) => p.kind !== 'none' && !not.includes(i)); return Math.min(.9, Math.max(0, Math.round((sum(l, ([p, i]) => { const m = rec.mods.find((q) => q.i === i && q.at === 'main' && R.whole(rec, q)); void p; return m && !m.off ? Math.max(m.hurt, m.patch || 0) : 1; }) / Math.max(1, l.length) * .7 + (1 - Math.min(1, rec.hull / rec.frame)) * .3) * 1000) / 1000)); };
function launch(w, my, x, s) { const S = w.ships[s], M = me(w), n = Math.min(PRIZE * 2 ** cls(S), Math.floor(M.crew / 2)); x.give(s, 'me'); x.set(s, { state: 'fit', crew: n, gone: HULLS[S.hull] ? lacking(my.wrecks[s]) : [] }); x.set(w.me.ship, { crew: M.crew - n }); x.mend(s, 1); const gone = HULLS[S.hull] ? [] : away(my.wrecks[s]), wear = wearOf(my.wrecks[s], gone); if (wear) x.harm(s, wear); delete my.wrecks[s]; if (my.job?.ship === s) my.job = null; x.say('salvage.fixed', { ship: s, wear, gone }); /* gone: for a ship from the builder join-yard.js takes these parts out of the design */ return wear; }
// one day of work. What does not fit into the hold is lost
function day(w, my, x) {
  const { ship: s } = my.job, S = open(w, my, s) || (my.job.want === 'keep' ? prize(w, my, s) : null), rec = my.wrecks[s], M = me(w), stop = (why) => { my.news = { ...my.news, why }; my.job = null; x.stop('salvage'); }; if (!S || !rec) return stop('The wreck is gone.'); if (w.sys.me.meet) { my.job = null; return; }
  rec.last = w.day; const met = rec.met ??= {}; for (const f in met) if (w.day - met[f] > AGAIN) delete met[f]; const fresh = (f) => (f in met ? null : near(w, s, (o) => o.own === f)); // who was here already has said what there is to say
  for (const c of owners(w, my, s)) { const q = fresh(c.f); if (q && x.r(`${s}/${c.f}`) < COMES.claim) { met[c.f] = w.day; my.job = null; my.news = { ...my.news, why: `${nameOf(w.ships[q], w, q)} comes: ${c.why}.` }; x.say('confront', { ship: q, at: hexAt(w, s), asks: Math.min(6e4, R.wreckWorth(rec) * (c.f === rec.fleet ? .5 : .3)), claim: s }); return; } }
  const wolf = fresh('pir'); if (wolf && x.r(`${s}/pir`) < COMES.pir) { met.pir = w.day; my.job = null; x.say('confront', { ship: wolf, at: hexAt(w, s) }); return; }
  const keep = my.job.want === 'keep', port = keep && w.places[M.at] && welcome(w, M.at) ? M.at : null; /* in a port a module can lie on the quay */
  if (!keep) for (const g of Object.keys(S.hold)) { if (g === 'modules') continue; /* saved modules: join-yard.js moves them, each with its entry */ const kg = Math.floor(Math.min(S.hold[g], g === 'nevenite' ? TANK[cls(M)] - (M.hold.nevenite || 0) : room(M, g))); if (kg > 0 && x.move(s, w.me.ship, g, kg)) my.news.kg += kg; }
  const crew = R.crewOf({ people: M.crew, cutters: 1 + 2 * cls(M), room: keep && !port ? room(M, 'modules') : 1e12, careful: my.job.careful, day: w.day, want: my.job.want, keep: my.job.mods }), a = R.work(rec, crew, { days: 1, seed: w.seed }), out = { ...crew.goods }; let left = room(M, 'modules'); for (const m of crew.items) { if (keep) { const on = m.kg <= left && wide(m.kg) <= space(M).door; if (on) left -= m.kg; my.news.saved = [...(my.news.saved || []), { part: m.part, hurt: m.hurt }]; x.say('module.saved', { ship: on ? w.me.ship : null, at: on ? null : port, part: m.part, share: m.share, hurt: m.hurt, kg: m.kg, tier: PARTS[m.part].tier, cls: rec.cls, level: levelOf(rec.fleet, rec.cls), fleet: rec.fleet, from: s }); continue; } const g = D.scrap(m.part, m.kg); for (const k in g) out[k] = (out[k] || 0) + g[k] * (1 - m.hurt * .5); } delete rec.lost; rec.lost = [];
  for (const g in out) { if (!(out[g] > 1)) continue; const kg = Math.floor(Math.min(out[g], g === 'nevenite' ? TANK[cls(M)] - (M.hold.nevenite || 0) : room(M, g))); if (kg > 0) { x.make(w.me.ship, g, kg, 'wreck'); my.news.kg += kg; } }
  if (rec.prize && S.state === 'fit') { // each part that is gone makes the ship worse, and without a reactor, bridge, drive or Folder engine it is only a wreck. Its people come over
    if (HULLS[S.hull]) x.set(s, { gone: lacking(rec) }); const worse = wearOf(rec) - S.wear; if (worse > .001) x.harm(s, worse); if (rec.had.some((k) => !has(rec, k))) { x.set(w.me.ship, { crew: M.crew + S.crew }); x.lose(s, 'taken apart', { pods: true }); /* its people come over in the pods, nobody dies */ delete rec.prize; } }
  for (const e of a.log) if (e.kind === 'broken') { my.news.broken = [...(my.news.broken || []), e.part]; x.say('module.broken', { part: e.part, from: s }); }
  if (crew.dead) { x.set(w.me.ship, { crew: Math.max(1, M.crew - crew.dead) }); my.news.dead += crew.dead; } if (crew.hurt > 0) x.harm(w.me.ship, Math.min(.4, crew.hurt)); for (const t of crew.demi || []) x.say('salvage.demi', { thing: t });
  act(w, my, x, s, 'cut'); if (a.stop === 'blast') return stop('Something in the wreck exploded.'); if (a.stop === 'nobody' || me(w).crew <= 1) return stop('Nobody can work any more.'); if (keep && a.stop === 'full') return stop('There is no room for the next module in your hold.'); if (keep && !rec.mods.some((m) => my.job.mods.includes(m.i) && R.savable(rec, m))) return stop('The modules are out.'); if (!keep && (rec.hull < 1 && !rec.mods.length || a.stop === 'done')) { x.scrap(s); delete my.wrecks[s]; return stop('Nothing is left of it.'); } if (!port && room(M) < 1) return stop('Your hold is full.'); if (w.day >= my.job.until) stop('');
}
const guard = (w, my, s) => { const M = me(w); if (w.sys.me.meet) return FIRST; if (!M || M.at == null || M.state !== 'fit' || w.sys.me.trip) return { ok: false, why: 'You are not at the wreck.' }; return open(w, my, s) ? null : { ok: false, why: 'There is no such wreck here.' }; };
// can this ship pull it to that port, and what does it take
export function line(w, my, s, to, hired = false, x = null) {
  const M = me(w), S = w.ships[s], rec = peek(w, my, s); if (!w.places[to] || !welcome(w, to)) return { ok: false, why: 'This port does not take you.' }; if (rec.odd) return { ok: false, why: 'No port lets a dead Xenoform in.' }; const q = way(w, M, to); if (q.no) return { ok: false, why: q.no };
  const extra = sum(Object.values(S.hold), (k) => k) / 1000, h = T.haul(rec, { ...model(M), tonnes: mass(M) + extra }, { from: S.at, to, n: q.hops, tug: hired }); if (!h.ok) return h; const all = (mass(M) + extra + h.load) / mass(M), nevenite = hired ? 0 : Math.ceil(h.hops * burn(M) * all), legs = legsOf(q, Math.ceil(h.days), nevenite, { at: S.at, to }); const tolls = []; let toll = 0; for (const k of legs) if (k.gate) { const p = pass(w, x, k.gate, k.at); if (hired && !p.ok) return { ok: false, why: `The gate to ${w.places[k.gate]?.leads || 'another star'} is shut for you. ${p.why}` }; if (p.toll > 0) { toll += p.toll; tolls.push([p.by, p.toll]); } } /* the tug pays them out of its price. Who tows is asked at each gate (game-me.js) */
  return { ...h, cr: h.cr + (hired ? toll : 0), toll, tolls, days: legs.at(-1).day, nevenite, legs };
}
// a tow is one trip of several legs: each stop of the empty ship, later in the same measure as the whole way takes longer. Each Folder hop is paid when it begins, and the last one pays the rest
function legsOf(q, days, kg, { to }) {
  const L = q.stops.length ? q.stops : [{ at: to, hex: null, day: q.days, what: 'hop' }], hop = L.map((k) => k.what === 'hop'); if (!hop.includes(true)) hop[0] = true; const n = hop.filter(Boolean).length, last = hop.lastIndexOf(true), each = Math.floor(kg / n); let day = 0;
  return L.map((k, i) => { day = Math.max(day + 1, i === L.length - 1 ? days : Math.round(k.day / Math.max(1, q.days) * days)); return { at: k.at, hex: k.hex, day, ...(k.gate && { gate: k.gate }), kg: !hop[i] ? 0 : i === last ? kg - each * (n - 1) : each }; });
}
// ---- the tow on its way. t: { to, tug, by: the ship that pulls, from, stops: [{ at, hex, day, kg }], n: the next stop, since: day of the last stop passed, out: day of the last start, due: day of the next arrival, only on the way }
const passed = (w, s, t) => t.stops[t.n - 1]?.at || t.from || w.ships[s].from || w.ships[s].at; // the last stop that lies behind it, the start when there is none
const mayGo = (w, x) => !w.sys.me.meet && !w.sys.me.gate && !w.fight && !x.ask('life', 'open', {}); // first the player answers
// the line is off: the wreck stays at the last stop passed, and the player can work on it there or tow it again
function drop(w, my, x, s, why) { const t = my.tows?.[s], at = t ? passed(w, s, t) : w.ships[s].at ?? w.ships[s].from; x.halt(s, at); x.set(s, { state: 'wreck' }); my.hauls = my.hauls.filter((q) => q !== s); if (my.tows) delete my.tows[s]; if (my.wrecks[s]) my.wrecks[s].last = w.day; if (t && !t.tug) x.say('tow.off', { ship: s }); if (why) { my.news = { ship: s, kg: 0, dead: 0, why }; x.stop('salvage'); } return at; }
// the next leg. at once: the ship did not wait for the next morning
function pull(w, my, x, s, free = false) {
  const t = my.tows[s], q = t.stops[t.n], M = me(w), had = t.stops[t.n - 1]?.day ?? t.day0, long = Math.max(1, q.day - had), kg = q.kg || 0; if (!t.tug && kg > (M.hold.nevenite || 0)) { drop(w, my, x, s, `The next jump with the wreck needs ${kg} kg of nevenite. The wreck stays here.`); return 0; }
  if (q.gate && !t.tug && !free) { x.say('tow.gate', { stop: { gate: q.gate, at: q.at } }); return long; } /* the same question as for each flight. The answer is tow.on */
  const late = Math.max(0, w.day - (t.since ?? had) - 1), due = Math.max(w.day + 1, (t.since ?? had) + long + (late ? late + 1 : 0)), more = due - q.day; for (const k of t.stops.slice(t.n)) k.day += more; /* who had to wait comes later */
  if (kg > 0 && !t.tug) x.use(w.me.ship, 'nevenite', kg, 'tow'); t.out = w.day; t.due = due; const d = due - w.day; x.go(s, q.at, d); if (!t.tug) x.go(w.me.ship, q.at, d); return d;
}
const waits = (w, s) => { const M = me(w); return w.ships[s].at != null && M?.at != null && hexAt(w, s) === hexAt(w, w.me.ship); };
// each morning: a tow that lies at a stop goes on, when nobody is in front of the player
function towStep(w, my, x) {
  for (const s of [...my.hauls]) { const t = my.tows?.[s]; if (!t || t.tug) continue; const M = me(w); if (t.due === w.day) continue; /* it arrives today: the news of it comes after the steps of all */ if (!M || M.state !== 'fit' || t.by && t.by !== w.me.ship) { drop(w, my, x, s, 'Nobody pulls the wreck any more.'); continue; }
    if (w.ships[s].at == null) { if (M.at != null) drop(w, my, x, s, 'Your ship stopped, and the wreck is loose.'); continue; } if (!waits(w, s)) { drop(w, my, x, s, 'You flew away from the wreck. It stays where you left it.'); continue; } if (mayGo(w, x)) pull(w, my, x, s); }
}
const bill = (w, my, s, full) => { const S = w.ships[s], own = w.places[S.at]?.own, kind = w.places[S.at]?.kind; if (own === 'me') return { ok: false, why: 'Your own place has no yard for this. Fly to a port of others.' }; if (!own || !['capital', 'station'].includes(kind)) return { ok: false, why: 'There is no yard here.' }; if (!welcome(w, S.at)) return { ok: false, why: 'This yard is shut for you.' }; const rec = my.wrecks[s]; rec.site = S.at; const q = T.quote(rec, T.yard(own, S.at, kind === 'capital' ? 2 : 1), who(w), { full }); return q.ok ? { ...q, cr: costs(w, q.cr) } : q; };
// who made it, how good it is, and what it does better or costs (makers.js). A ship from the builder has plain parts
const signOf = (w, rec, s, m) => { const u = HULLS[w.ships[s]?.hull] ? usual(rec.fleet, rec.cls, PARTS[m.part]) : null, q = { part: m.part, maker: u ? u.maker : HULLS[w.ships[s]?.hull] ? rec.fleet : null, grade: u?.grade || 1, ...(u?.perk && { perk: u.perk }), level: u ? levelOf(rec.fleet, rec.cls) : 1 }; const say = sayOf(q); return { maker: q.maker, grade: q.grade, gain: say.gain, perk: say.perk, cost: say.cost }; };
// the modules that can still be saved, with the days for one try and the chance that it fails
const parts = (w, rec, s) => rec.mods.filter((m) => R.savable(rec, m)).map((m) => ({ ...signOf(w, rec, s, m), i: m.i, part: m.part, name: PARTS[m.part].name, share: m.share, hurt: m.hurt, kg: m.kg, tier: PARTS[m.part].tier, days: Math.max(1, Math.ceil(R.effort(m, me(w)?.crew || 1))), risk: Math.round(R.risk(m) * 100) / 100 }));
// new parts into a ship of the player that flies
const bare = (w, my, s) => { const rec = my.wrecks[s]?.prize ? structuredClone(my.wrecks[s]) : guess(w, s, true); rec.reactor = 'ok'; rec.hull = rec.frame; rec.pieces = []; rec.slag = 0; for (const m of rec.mods) if (m.hurt < 1) { m.hurt = 0; delete m.off; delete m.patch; } return rec; };
function refill(w, my, x, s) { const S = w.ships[s], M = me(w); if (w.sys.me.meet) return FIRST; if (!M || M.at == null || w.sys.me.trip || S.at !== M.at) return { ok: false, why: 'This ship is not here.' }; if (!S.gone?.length) return { ok: false, why: 'No part is missing.' }; const rec = bare(w, my, s), q = bill(w, { wrecks: { [s]: rec } }, s, true); if (!q.ok) return { ok: false, why: q.why }; if ((w.money.me || 0) < q.cr) return { ok: false, why: `The yard asks for ${q.cr} credits.` }; const n = needs(q); for (const g in n) if ((w.places[S.at].store[g] || 0) < n[g]) return { ok: false, why: `The yard has too little ${g === 'plate' ? 'plate' : 'machine parts'} now.` }; for (const g in n) x.use(S.at, g, n[g], 'refit'); x.pay('me', payee(w, S.at), q.cr, 'refit'); const was = missing(S); x.set(s, { gone: [] }); x.mend(s, was); if (my.wrecks[s]?.prize) delete my.wrecks[s]; return { ok: true, days: q.days, credits: -q.cr }; }
// can this module go into this empty place of a ship of the player? The same part, and all of it
const fits = (w, { ship: s, place, part, share }) => { const S = w.ships[s], p = HULLS[S?.hull]?.parts[place]; return !!p && S.own === 'me' && S.state === 'fit' && !!S.gone?.includes(place) && p.part === part && share >= p.share * .999; };
const needs = (q) => ({ plate: q.hull, parts: sum(q.list, (l) => l.kg) });

// simulate real cutting rules (same loop as day()) on a cloned ledger so hauls match actual play
function simCut(w, rec, S, M, { maxDays = 60, singleLoad = true } = {}) {
  let clone = structuredClone(rec);
  const fake = { ...M, hold: { ...M.hold } };
  const sHold = { ...S.hold };
  let days = 0, kgTotal = 0, crTotal = 0;
  for (let d = 0; d < maxDays; d++) {
    days++;
    if (singleLoad) {
      for (const g of Object.keys(sHold)) {
        if (g === 'modules') continue;
        const can = Math.floor(Math.min(sHold[g], g === 'nevenite' ? TANK[cls(M)] - (fake.hold.nevenite || 0) : left(fake, g)));
        if (can > 0) { sHold[g] -= can; fake.hold[g] = (fake.hold[g] || 0) + can; kgTotal += can; crTotal += can * (BASE[g] || 0); }
      }
    }
    // an explosion is a risk (it has its own number), not a day in the plan: a day that ends with one is counted again without it. So the table also never tells that one will come
    const before = clone; let crew, a;
    for (let k = 0; k < 9; k++) { clone = structuredClone(before); crew = R.crewOf({ people: M.crew, cutters: 1 + 2 * cls(M), room: 1e12, careful: true, day: w.day + d, want: 'parts', keep: [] }); a = R.work(clone, crew, { days: 1, seed: w.seed + k * 7919 }); if (a.stop !== 'blast') break; }
    const out = { ...crew.goods };
    for (const m of crew.items) { const g = D.scrap(m.part, m.kg); for (const k in g) out[k] = (out[k] || 0) + g[k] * (1 - m.hurt * .5); }
    for (const g in out) {
      if (!(out[g] > 1)) continue;
      const can = singleLoad ? Math.floor(Math.min(out[g], g === 'nevenite' ? TANK[cls(M)] - (fake.hold.nevenite || 0) : left(fake, g))) : Math.floor(out[g]);
      if (can > 0) { if (singleLoad) fake.hold[g] = (fake.hold[g] || 0) + can; kgTotal += can; crTotal += can * (BASE[g] || 0); }
    }
    if (a.stop === 'blast' || a.stop === 'nobody' || a.stop === 'done' || (clone.hull < 1 && !clone.mods.length)) break;
    if (singleLoad && left(fake) < 1) break;
  }
  return { days, kg: kgTotal, worth: Math.round(crTotal), done: clone.hull < 1 && !clone.mods.length };
}
// options for bringing a wreck home: load best, cut small, tow, tug, come back (buoy)
function haulsOf(w, my, s, to, x) {
  const M = me(w), S = w.ships[s]; if (!M || !S || S.state !== 'wreck') return [];
  const rec = peek(w, my, s), capKg = Math.max(0, room(M, 'parts')), wreckKg = Math.max(0, rec.hull || 0) + sum(rec.mods || [], (m) => m.kg || 0);
  const fullWorth = Math.round(R.wreckWorth(rec)), trips = capKg > 0 ? Math.max(1, Math.ceil(wreckKg / capKg)) : 99;
  const tow = to ? line(w, my, s, to, false, x) : { ok: false, why: 'Choose a port.' };
  const tug = to ? line(w, my, s, to, true, x) : { ok: false, why: 'Choose a port.' };
  const sim = capKg > 0 ? simCut(w, rec, S, M, { maxDays: 60, singleLoad: true }) : { days: 0, kg: 0, worth: 0, done: false };
  const loadDays = sim.days, loadTonnes = Math.round(sim.kg / 1000), loadWorth = sim.worth;
  const cutTrips = sim.done ? 1 : (sim.kg > 0 ? Math.max(1, Math.ceil(wreckKg / sim.kg)) : trips);
  const cutDays = sim.done ? sim.days : (sim.kg > 0 ? Math.ceil(wreckKg / (sim.kg / Math.max(1, sim.days))) : Math.max(1, Math.ceil(wreckKg / 6e4)));
  const cutWorth = sim.done ? sim.worth : (sim.kg > 0 ? Math.round((sim.worth / sim.kg) * wreckKg) : fullWorth);
  return [
    { way: 'load', ok: capKg > 0, why: capKg > 0 ? '' : 'Your hold is full.', days: loadDays, credits: 0, nevenite: 0, tonnes: loadTonnes, worth: loadWorth, risk: .1, trips: 1, says: 'Load what fits and leave the rest.' },
    { way: 'cut', ok: capKg > 0, why: capKg > 0 ? '' : 'Your hold is full.', days: cutDays, credits: 0, nevenite: 0, tonnes: Math.round(wreckKg / 1000), worth: cutWorth, risk: .15, trips: cutTrips, says: cutTrips > 1 ? `Cut small across ${cutTrips} trips.` : 'Cut small in one load.' },
    { way: 'tow', ok: !!tow.ok, why: tow.ok ? '' : tow.why, days: tow.days || 0, credits: tow.toll || 0, nevenite: tow.nevenite || 0, tonnes: Math.round(wreckKg / 1000), worth: fullWorth, risk: .25, trips: 1, says: 'Tow the whole wreck yourself. Seen farther, slower.' },
    { way: 'tug', ok: !!tug.ok, why: tug.ok ? '' : tug.why, days: tug.days || 0, credits: tug.cr || 0, nevenite: 0, tonnes: Math.round(wreckKg / 1000), worth: fullWorth, risk: .05, trips: 1, says: 'Hire a tug to haul it to port.' },
    { way: 'back', ok: true, why: '', days: 0, credits: 0, nevenite: 0, tonnes: 0, worth: fullWorth, risk: .05, trips: 1, says: `Leave a buoy to hold it for ${HOLDS} days and come back.` },
  ];
}
const isHeld = (w, my, s) => { const r = my.wrecks[s] || my.old[s]; return !!r && (r.buoy > w.day || w.day - (r.last ?? -Infinity) <= HOLDS); };
// ---- salvage ships of the factions. One for each, two for the Spacers. A new one is built out of the plate of the capital, like a convoy ship of the same size, and its people are hired
export const FLEET = { days: 60, crew: 12, most: 8, work: 5 }; // samples. days: between two new ships of one faction. most: trips at one time. work: days at the wreck
const homeOf = (w, x, f) => { const l = Object.keys(w.places).filter((p) => w.places[p].own === f && w.places[p].kind !== 'gate'), h = x.ask('war', 'home', { f }); return l.includes(h) ? h : l.find((p) => w.places[p].kind === 'capital') ?? l[0] ?? null; };
const helpers = (w) => Object.keys(w.ships).filter((s) => { const S = w.ships[s]; return S.state === 'fit' && S.tags?.includes('role:salvage') && !['me', 'xft', 'pir'].includes(S.own); }), goods = (S) => Object.entries(S.hold).filter(([g, kg]) => g !== 'nevenite' && kg > 1);
function ensureSalvagers(w, my, x) {
  const fs = [...new Set(Object.values(w.places).map((p) => p.own))].filter((f) => f && D.LAW[f] && f !== 'me').sort(), have = {}; for (const s of helpers(w)) have[w.ships[s].own] = (have[w.ships[s].own] || 0) + 1; const B = my.built ??= {};
  for (const f of fs) {
    if ((have[f] || 0) >= (f === 'spc' ? 2 : 1) || w.day - (B[f] ?? 0) < FLEET.days) continue; const at = homeOf(w, x, f), l = Object.keys(HULLS).filter((h) => HULLS[h].fleet === f), hull = l.find((h) => h.includes('role9')) || l.find((h) => HULLS[h].cls === 1) || l.find((h) => HULLS[h].cls === 0), cr = FLEET.crew * HIRE;
    if (!at || !hull || (w.places[at].store.plate || 0) < CONVOY.plate || (w.money[f] || 0) < cr) continue; x.use(at, 'plate', CONVOY.plate, 'a salvage ship'); x.pay(f, null, cr, 'a salvage ship'); x.ship({ hull, own: f, at, crew: FLEET.crew, tags: ['role:salvage', 'can:carry'], name: 'Salvager' }); B[f] = w.day;
  }
}
// my.ai: { ship: the wreck, by, due: the day when the work there is done, left: kg of hull that are there }. A salvage ship flies there, cuts plate out of the hull as long as it has space, brings it home, and only then goes again
function aiStep(w, my, x) {
  ensureSalvagers(w, my, x); const days = (from, to) => x.ask('map', 'days', { from, to }), here = (a, b) => hexAt(w, a) === hexAt(w, b);
  my.ai = (my.ai || []).filter((j) => w.ships[j.ship]?.state === 'wreck' && w.ships[j.ship].own !== 'me' && w.ships[j.by]?.state === 'fit' && !isHeld(w, my, j.ship));
  for (const j of [...my.ai]) {
    const B = w.ships[j.by]; if (w.day < j.due || B.at == null) continue; my.ai.splice(my.ai.indexOf(j), 1); if (!here(j.by, j.ship)) continue;
    const xkg = w.ships[j.ship]?.hold?.xenotech || 0; if (xkg > 0) { const take = Math.min(xkg, left(B, 'xenotech')); if (take > 0) x.move(j.ship, j.by, 'xenotech', take); }
    const rec = my.wrecks[j.ship] || peek(w, my, j.ship), hull = Math.max(0, Math.min(rec.hull || 0, j.left ?? Infinity)), kg = Math.floor(Math.min(left(B, 'plate'), hull)); if (kg > 1) { x.make(j.by, 'plate', kg, 'wreck'); const L = ledger(w, my, j.ship); L.hull = Math.max(0, hull - kg); /* no `last`: the player and the war find it as before */ }
    if ((my.wrecks[j.ship]?.hull ?? rec.hull) <= 1 && !(w.ships[j.ship]?.hold?.xenotech > 0)) { x.scrap(j.ship); delete my.wrecks[j.ship]; }
  }
  const busy = new Set(my.ai.map((j) => j.by)), free = [];
  for (const s of helpers(w)) {
    const S = w.ships[s], H = homeOf(w, x, S.own); if (busy.has(s) || S.at == null || !H) continue; const load = goods(S);
    if (here(s, H)) { for (const [g, kg] of load) x.move(s, H, g, kg); if (S.at !== H) { x.go(s, H, 0); continue; } free.push(s); continue; }
    if (load.length || S.wear > .5) { const d = days(S.at, H); if (d != null) x.go(s, H, Math.max(1, d)); continue; } free.push(s);
  }
  const taken = new Set(my.ai.map((j) => j.ship)), wrecks = Object.keys(w.ships).filter((s) => { const S = w.ships[s]; return S.state === 'wreck' && S.own !== 'me' && S.at != null && !taken.has(s) && !isHeld(w, my, s) && hexAt(w, s); });
  for (const s of wrecks) {
    if (my.ai.length >= FLEET.most || !free.length) break; const k = hexAt(w, s), y = k.split('.')[0], l = free.filter((q) => hexAt(w, q).split('.')[0] === y); if (!l.length) continue; const rec = peek(w, my, s); if (!(rec.hull > 1) && !(w.ships[s].hold?.xenotech > 0)) continue;
    const q = l.sort((a, b) => apart(hexAt(w, a), k) - apart(hexAt(w, b), k) || (a < b ? -1 : 1))[0], d = here(q, s) ? 0 : days(w.ships[q].at, w.ships[s].at); if (d == null) continue; if (d) x.go(q, w.ships[s].at, d); free.splice(free.indexOf(q), 1); my.ai.push({ ship: s, by: q, due: w.day + d + FLEET.work, left: Math.round(rec.hull) });
  }
  for (const s of free) { const S = w.ships[s], H = homeOf(w, x, S.own), d = S.at != null && S.at !== H ? days(S.at, H) : 0; if (d) x.go(s, H, d); } // nothing to do: home
}

export default {
  id: 'salvage', v: 2, up: { 1: (o) => ({ ...o, lead: null, ai: [] }) }, after: ['me', 'rescue', 'war'], every: 1,
  start: () => ({ wrecks: {}, old: {}, lost: {}, plans: {}, job: null, hauls: [], tows: {}, news: null, lead: null, ai: [] }),
  step(w, my, x) {
    for (const s in w.ships) { const S = w.ships[s]; if (S.own === 'me' && S.gone?.length && S.wear <= .01 && !HULLS[S.hull]) x.set(s, { gone: [] }); }
    for (const s in my.wrecks) if (!w.ships[s] || !(['wreck', 'towed'].includes(w.ships[s].state) || my.wrecks[s].prize && w.ships[s].own === 'me')) delete my.wrecks[s];
    for (const s in my.old) if (!['wreck', 'towed'].includes(w.ships[s]?.state)) delete my.old[s];
    for (const s in my.lost) if (!w.ships[s]) delete my.lost[s];
    for (const s in my.plans) if (!w.ships[s] || w.ships[s].state === 'fit') delete my.plans[s];
    my.hauls = my.hauls.filter((s) => w.ships[s]?.state === 'towed');
    if (my.tows) for (const s in my.tows) if (!my.hauls.includes(s)) delete my.tows[s];
    if (my.lead && (!w.ships[my.lead] || w.ships[my.lead].own !== 'me' || w.ships[my.lead].state !== 'fit' || my.lead === w.me.ship)) my.lead = null;
    towStep(w, my, x);
    if (my.job) day(w, my, x);
    if (w.day % 5 === 0) aiStep(w, my, x);
  },
  on: {
    'yard.done'(w, my, x, e) { if (w.ships[e.ship]?.gone?.length && !HULLS[w.ships[e.ship].hull]) x.set(e.ship, { gone: [] }); },
    'ship.lost'(w, my, x, e) { learn(w, my, x, e.ship); if (e.own === 'me') my.lost[e.ship] = e.why === 'abandoned' ? 'abandoned' : 'lost'; },
    'fight.end'(w, my, x, e) { if (!e.mine) return; for (const s of e.sides.flat()) hit(w, x, s, e); for (const s of e.lost) { const rec = e.ships?.[s]?.salvage; if (rec?.mods && w.ships[s]?.state === 'wreck') my.wrecks[s] = room4(w, my, { ...rec, day: w.day, winner: e.won === 0 ? null : w.ships[e.sides[1][0]]?.own ?? null }); }
      if (e.won === 0) for (const s of e.taken) if (w.ships[s]?.own === 'me' && HULLS[w.ships[s].hull]) { const seen = e.ships?.[s]?.salvage, rec = seen?.mods ? seen : guess(w, s, true); my.wrecks[s] = room4(w, my, { ...rec, day: w.day, winner: null, prize: true, known: true, people: [], bodies: 0, ammo: 0, reactor: 'ok', had: MAIN.filter((k) => has(rec, k)) }); } },
    pay(w, my, x, e) { if (e.from !== 'me' || e.why !== 'toll') return; for (const s in my.wrecks) if (w.ships[s] && w.me.at != null && hexAt(w, s) === hexAt(w, w.me.ship) && !my.wrecks[s].paid.includes(e.to)) my.wrecks[s].paid.push(e.to); }, // who was paid lets the player work
    // the yard put a saved module into an empty place. Only this file writes `gone` and the wear that comes from it
    'module.filled'(w, my, x, e) { if (!fits(w, e)) return; const S = w.ships[e.ship], was = missing(S), rec = my.wrecks[e.ship], p = HULLS[S.hull].parts[e.place], kg = e.kg > 0 ? e.kg : 0; if (rec) { const dead = rec.mods.findIndex((m) => m.i === e.place); if (dead >= 0) { rec.out += rec.mods[dead].kg; rec.mods.splice(dead, 1); } rec.mods.push({ i: e.place, part: p.part, kind: p.kind, share: p.share, kg, hurt: Math.max(0, Math.min(.99, e.hurt || 0)), at: 'main' }); rec.in += kg; if (rec.had && MAIN.includes(p.kind) && !rec.had.includes(p.kind)) rec.had.push(p.kind); } x.set(e.ship, { gone: S.gone.filter((i) => i !== e.place) }); x.mend(e.ship, Math.max(0, was - missing(S))); },
    leave(w, my, x, e) { if (e.ship !== w.me.ship) return; my.job = null; for (const s of [...my.hauls]) { const t = my.tows?.[s]; if (t && !t.tug && !(t.out === w.day && e.to === t.stops[t.n]?.at)) drop(w, my, x, s, 'You flew away from the wreck. It stays where you left it.'); } const L = my.lead && w.ships[my.lead]; if (L && L.own === 'me' && L.state === 'fit' && L.at != null && hexAt(w, my.lead) === hexAt(w, e.at)) x.go(my.lead, e.to, Math.max(0, (w.ships[w.me.ship]?.due ?? w.day) - w.day)); },
    arrive(w, my, x, e) {
      if (!my.hauls.includes(e.ship)) return; const t = my.tows?.[e.ship];
      if (t) { t.n++; t.since = w.day; delete t.due; if (e.at !== t.to && t.n < t.stops.length) { if (t.tug) pull(w, my, x, e.ship); return; } }
      x.set(e.ship, { state: 'wreck' }); my.hauls = my.hauls.filter((s) => s !== e.ship); if (my.tows) delete my.tows[e.ship]; if (my.wrecks[e.ship]) my.wrecks[e.ship].last = w.day;
    },
    // game-me.js: nobody is near at this stop, so the tow goes on the same day
    'tow.on'(w, my, x, e) { for (const s of [...my.hauls]) if (my.tows?.[s] && !my.tows[s].tug && waits(w, s) && mayGo(w, x)) pull(w, my, x, s, e.free); },
  },
  acts: {
    // a day to look at everything. Then the ledger is known
    survey(w, my, x, { ship: s }) { const no = guard(w, my, s); if (no) return no; if (my.wrecks[s]?.known) return { ok: false, why: 'You know this wreck already.' }; learn(w, my, x, s); const rec = ledger(w, my, s); rec.known = true; rec.last = w.day; return { ok: true, days: 1 }; },
    // want: 'parts' (what sells best first) or 'hull'. careful: first the reactor and the ammunition are made safe
    cut(w, my, x, { ship: s, days = 10, careful = true, want = 'parts', mods = [] }) { const no = guard(w, my, s); if (no && !(want === 'keep' && no !== FIRST && !w.sys.me.trip && me(w)?.state === 'fit' && prize(w, my, s))) return my.wrecks[s]?.prize ? (no === FIRST ? no : { ok: false, why: 'Only whole modules, and only in a port that lets both ships in.' }) : no; if (x.ask('rescue', 'lent', { ship: s })) return { ok: false, why: 'This ship is on loan. It is not yours to cut.' }; if (want === 'keep' && !(w.parts.yard >= 2)) return { ok: false, why: 'Nobody can keep a module for you yet.' }; /* join-yard.js holds the list of saved modules */ if (room(me(w)) < 1 && !(want === 'keep' && w.places[me(w).at] && welcome(w, me(w).at))) return { ok: false, why: 'Your hold is full.' }; if (want === 'keep') { const rec = my.wrecks[s]; if (!rec?.known) return { ok: false, why: 'First look at the wreck.' }; mods = Array.isArray(mods) ? rec.mods.filter((m) => mods.includes(m.i) && R.savable(rec, m)).map((m) => m.i) : []; if (!mods.length) return { ok: false, why: rec.odd ? 'Nobody can use a part of it. It is for research.' : 'This module cannot be saved.' }; const kg = rec.mods.find((m) => m.i === mods[0]).kg, t = (n) => Math.floor(n / 1000).toLocaleString('en-US'), atPort = w.places[me(w).at] && welcome(w, me(w).at); if (!atPort && (wide(kg) > space(me(w)).door || kg > room(me(w), 'modules'))) return { ok: false, why: `It is too heavy: ${t(kg + 999)} t (${wide(kg).toFixed(1)} m wide), and your hold has room for ${t(room(me(w), 'modules'))} t (door ${space(me(w)).door} m). Tow the wreck to a port first.` }; } else mods = []; if (!['parts', 'hull', 'keep'].includes(want)) want = 'parts'; const n = Math.max(1, Math.min(60, Math.round(days) || 1)); ledger(w, my, s).known = true; my.job = { ship: s, until: w.day + n, careful: !!careful, want, mods }; my.news = { ship: s, kg: 0, dead: 0, why: '' }; return { ok: true, days: n }; },
    // the port that the table of the ways home is made for
    port(w, my, x, { to } = {}) { if (!w.places[to]?.own || w.places[to].kind === 'gate' || !welcome(w, to)) return { ok: false, why: 'This port does not take you.' }; my.to = to; return { ok: true, said: `The table shows the ways to ${w.places[to].name}.` }; },
    tow(w, my, x, { ship: s, to, tug = false }) {
      const no = guard(w, my, s); if (no) return no; const h = line(w, my, s, to, tug, x); if (!h.ok) return { ok: false, why: h.why }; const M = me(w); if (tug && (w.money.me || 0) < h.cr) return { ok: false, why: `The tug costs ${h.cr} credits.` }; if ((M.hold.nevenite || 0) < h.nevenite) return { ok: false, why: `The tow needs ${h.nevenite} kg of nevenite. You have ${Math.floor(M.hold.nevenite || 0)} kg.` };
      const rec = ledger(w, my, s), home = w.places[w.ships[s].at]?.own === rec.fleet, stops = h.legs.map((k) => ({ ...k, day: w.day + k.day }));
      act(w, my, x, s, 'tow'); if (tug) { x.pay('me', tugOf(w, to), h.cr - h.toll, 'tug'); for (const [by, n] of h.tolls) x.pay('me', by, n, 'gate toll'); } T.tow(rec, { ...who(w), cr: h.cr }, h, { seed: `${w.seed}/${w.day}` }); rec.lost = []; rec.known = true; if (!home) rec.towed = true; /* a tow from one port of its people to another is no gift */ x.give(s, 'me'); x.set(s, { state: 'towed' }); my.hauls.push(s); my.job = null;
      (my.tows ??= {})[s] = { to, tug: !!tug, by: tug ? null : w.me.ship, from: w.ships[s].at, stops, n: 0, day0: w.day, since: w.day, days: h.days }; pull(w, my, x, s);
      return { ok: true, days: tug ? 0 : h.days, there: w.day + h.days, credits: -h.cr, kg: h.nevenite };
    },
    // the tow lies at a stop, or it is under way and the clock stopped: it goes on
    onward(w, my, x) {
      const s = my.hauls.find((q) => my.tows?.[q] && !my.tows[q].tug), t = s && my.tows[s]; if (!t) return { ok: false, why: 'Nothing is on your tow line.' }; if (w.sys.me.meet) return FIRST; if (w.sys.me.gate) return { ok: false, why: 'First settle the gate.' }; if (!mayGo(w, x)) return { ok: false, why: 'First answer what your sensors show.' };
      if (me(w)?.at == null) return { ok: true, days: Math.max(1, me(w).due - w.day) }; if (!waits(w, s)) return { ok: false, why: 'The wreck is not here.' }; const days = pull(w, my, x, s); return days ? { ok: true, days } : { ok: false, why: my.news.why };
    },
    // mark a wreck with a buoy so it holds for 60 days and no other system takes it
    buoy(w, my, x, { ship: s } = {}) { const no = guard(w, my, s); if (no) return no; const rec = ledger(w, my, s); rec.last = w.day; rec.buoy = w.day + HOLDS; return { ok: true, until: rec.buoy, said: `Buoy set. The wreck is held until day ${rec.buoy}.` }; },
    // cut the tow line: leave the wreck where the ship is now
    cast(w, my, x, { ship: s } = {}) {
      const id = s || my.hauls[0]; if (!id || !my.hauls.includes(id)) return { ok: false, why: 'Nothing is on your tow line.' };
      const t = my.tows?.[id], at = drop(w, my, x, id); if (t && !t.tug && me(w)?.at == null) x.halt(w.me.ship, at);
      return { ok: true, at, said: t?.tug ? 'You called the tug back. The wreck lies at its last stop.' : 'You cut the line. The wreck stays at the last stop.' };
    },
    // link a second own ship at the same hex to travel alongside
    lead(w, my, x, { ship: s } = {}) { if (!s || s === w.me.ship) { my.lead = null; return { ok: true, said: 'You fly alone now.' }; } const M = me(w), S = w.ships[s]; if (!M || !S || S.own !== 'me' || S.state !== 'fit' || M.at == null || S.at == null || hexAt(w, s) !== hexAt(w, w.me.ship)) return { ok: false, why: 'No own ship is here to fly with you.' }; my.lead = s; return { ok: true, said: `${nameOf(S)} flies alongside you.` }; },
    // where it lies, with the machine parts in the own hold. It flies then, and it is as hurt as before
    repair(w, my, x, { ship: s }) { const no = guard(w, my, s); if (no) return no; const M = me(w), rec = ledger(w, my, s), can = R.ways(rec, { people: M.crew }).repair; if (!can.ok) return { ok: false, why: `Not possible: ${can.why}.` }; if (M.crew < 4) return { ok: false, why: 'You have too few people for two ships.' }; if (!D.lives(who(w), rec.fleet) && !rec.rooms) return { ok: false, why: 'It has no rooms for people like you.' }; const kit = { people: M.crew, spares: M.hold.parts || 0 }, had = kit.spares, q = T.spot(rec, kit); if (!q.ok) return { ok: false, why: `${q.why}.` }; x.use(w.me.ship, 'parts', had - kit.spares, 'repair'); act(w, my, x, s, 'take'); const wear = launch(w, my, x, s); return { ok: true, days: Math.ceil(q.days), wear }; },
    // in a yard, from the damage that it has now. full: everything, else only what it needs to fly
    // also for a ship that flies and lacks parts: it pays for each new part
    refit(w, my, x, { ship: s, full = true }) { if (w.ships[s]?.own === 'me' && w.ships[s].state === 'fit') return refill(w, my, x, s); const no = guard(w, my, s); if (no) return no; const rec = ledger(w, my, s), q = bill(w, my, s, full); if (!q.ok) return { ok: false, why: q.why }; if ((w.money.me || 0) < q.cr) return { ok: false, why: `The yard asks for ${q.cr} credits.` }; if (me(w).crew < 4) return { ok: false, why: 'You have too few people for two ships.' }; const at = w.ships[s].at, n = needs(q); for (const g in n) if ((w.places[at].store[g] || 0) < n[g]) return { ok: false, why: `The yard has too little ${g === 'plate' ? 'plate' : 'machine parts'} now.` };
      if (w.ships[s].own !== 'me') act(w, my, x, s, 'take'); q.mark = T.mark(rec, who(w)); T.refit(rec, q, { ...who(w), cr: q.cr }); for (const g in n) x.use(at, g, n[g], 'refit'); x.pay('me', payee(w, at), q.cr, 'refit'); const wear = launch(w, my, x, s); return { ok: true, days: q.days, credits: -q.cr, wear }; },
    // the player goes over to another own ship at the same place, with the crew and the nevenite
    board(w, my, x, { ship: s }) { const M = me(w), S = w.ships[s], a = w.me.ship; if (w.sys.me.meet) return FIRST; if (!M || M.at == null || M.state !== 'fit' || w.sys.me.trip || !S || s === a || S.own !== 'me' || S.state !== 'fit' || S.at == null || hexAt(w, s) !== hexAt(w, a)) return { ok: false, why: 'You have no other ship here.' }; const all = M.crew + S.crew, stay = Math.min(PRIZE, Math.floor(all / 2)); x.set(s, { crew: all - stay }); x.set(a, { crew: stay }); x.move(a, s, 'nevenite', Math.max(0, Math.min(M.hold.nevenite || 0, TANK[cls(S)] - (S.hold.nevenite || 0)))); const dock = w.places[M.at] && S.at !== M.at ? M.at : null; x.set('me', { ship: s }); my.job = null; if (dock) x.go(s, dock, 0); /* it lay outside the port */ return { ok: true, days: dock ? 1 : 0 }; },
    // the dead of the wreck: home | left | robbed. back: the wreck itself, in a port of the people who built it
    bodies(w, my, x, { ship: s, how = 'home' }) { const no = guard(w, my, s); if (no) return no; if (!['home', 'robbed'].includes(how)) return { ok: false, why: 'This is not possible.' }; const rec = ledger(w, my, s); if (!rec.bodies) return { ok: false, why: 'Nobody is left there.' }; if (how === 'home' && w.places[w.ships[s].at]?.own === rec.fleet && !rec.towed) return { ok: false, why: 'Their own people bury them here.' }; const n = rec.bodies, was = who(w).cr, Q = act(w, my, x, s, how); if (Q.cr > was) x.pay(null, 'me', Q.cr - was, 'from the dead'); return { ok: true, days: 1, bodies: n, credits: Math.max(0, Q.cr - was) }; },
    back(w, my, x, { ship: s }) { const no = guard(w, my, s); if (no) return no; const rec = ledger(w, my, s); if (w.places[w.ships[s].at]?.own !== rec.fleet) return { ok: false, why: 'Its people are not here.' }; if (!rec.towed || my.lost[s] || w.ships[s].own !== 'me') return { ok: false, why: 'You did not bring it here.' }; act(w, my, x, s, 'back'); x.scrap(s); delete my.wrecks[s]; return { ok: true }; },
  },
  asks: {
    holds: (w, my, { ship }) => isHeld(w, my, ship), /* somebody works on it or buoyed it: the war leaves it */
    fits: (w, my, q) => fits(w, q),
    modules: (w, my, { ship }) => (my.wrecks[ship]?.known ? parts(w, my.wrecks[ship], ship) : null),
    wreck: (w, my, { ship }) => (my.wrecks[ship] ? { worth: Math.round(R.wreckWorth(my.wrecks[ship])), hull: my.wrecks[ship].hull / my.wrecks[ship].frame } : null),
    hauls: (w, my, { ship, to }) => haulsOf(w, my, ship, to),
    line: (w, my) => my.hauls.some((s) => !my.tows?.[s]?.tug), towing: (w, my) => my.hauls.some((s) => my.tows?.[s] && !my.tows[s].tug && my.tows[s].n < my.tows[s].stops.length - (w.ships[s].at == null ? 1 : 0)), // line: a wreck is behind the own ship. towing: and the way is not at its end
    left: (w, my) => { const t = my.hauls.map((s) => my.tows?.[s]).find((q) => q && !q.tug); return t ? Math.max(1, t.stops.at(-1).day - (t.stops[t.n - 1]?.day ?? t.day0)) : 0; }, // days of the rest of the way
    lead: (w, my) => (my.lead && w.ships[my.lead]?.state === 'fit' ? my.lead : null),
  },
  // after a fight that the player saw: the true state of a ship that was lost or taken; or lost bays of a surviving ship
  look(battle, side) { const o = battle.over, S = battle.sides[side], bays = S.P.map((p, i) => (['bay', 'cargo'].includes(p.kind) && !p.ok ? i : -1)).filter((i) => i >= 0), home = bays.length ? { bays } : null; return o && o.winner != null && o.winner !== side && !/leaves|breaks off/.test(o.how) ? slim(R.wreckOf(S, { seed: S.ship.id })) : home; },
  // a freighter has bays in place of its guns. ship: the data for battle.js, or only the ship of the world: then haul says it to the page
  fight(w, my, x, setup) { for (const q of setup.sides.flat()) { const r = role(w.ships[q.id]); if (r && q.ship) q.ship = Array.isArray(q.ship.parts) && Number.isInteger(q.ship.cls) ? hauler(q.ship, r) : { ...q.ship, haul: r }; } },
  view(w, my, x) {
    const tows = my.hauls.filter((s) => my.tows?.[s]).map((s) => { const t = my.tows[s]; return { ship: s, name: nameOf(w.ships[s], w, s), to: t.to, tug: t.tug, stop: t.n, stops: t.stops.length, there: t.stops.at(-1).day, kg: sum(t.stops.slice(t.n + (w.ships[s].at == null ? 1 : 0)), (k) => k.kg || 0), waits: w.ships[s].at != null }; });
    const M = me(w); if (!M || M.at == null) return { here: [], prizes: [], job: my.job, news: my.news, hauls: my.hauls, tows, lead: my.lead || null, line: my.hauls.length > 0 }; const k = hexAt(w, w.me.ship), port = w.places[M.at] && welcome(w, M.at);
    const good = Object.keys(w.places).filter((p) => p !== M.at && w.places[p].own && w.places[p].kind !== 'gate' && welcome(w, p)), toPort = good.includes(my.to) ? my.to : good.sort((a, b) => apart(w.places[a].hex, k) - apart(w.places[b].hex, k))[0] || (port ? M.at : null);
    const here = Object.keys(w.ships).filter((s) => w.ships[s].state === 'wreck' && hexAt(w, s) === k).sort((a, b) => !!my.wrecks[b]?.known - !!my.wrecks[a]?.known).slice(0, 8) /* what the player looked at comes first: a battle can leave more than the page shows */.map((s) => { const S = w.ships[s], rec = my.wrecks[s], o = { id: s, name: nameOf(S), hull: S.hull, own: S.own, known: !!rec?.known, buoy: rec?.buoy > w.day ? rec.buoy : null }; if (!rec?.known) return o; const ways = R.ways(rec, { people: M.crew }), q = port ? bill(w, { wrecks: { [s]: structuredClone(rec) } }, s, true) : null;
      return { ...o, whole: Math.round(rec.hull / rec.frame * 100) / 100, worth: Math.round(R.wreckWorth(rec)), bodies: rec.bodies, modules: parts(w, rec, s), danger: [rec.reactor === 'unstable' ? 'reactor' : rec.reactor === 'open' ? 'radiation' : '', rec.ammo > 0 ? 'ammunition' : ''].filter(Boolean), claims: owners(w, my, s), ways, hauls: haulsOf(w, my, s, toPort, x), refit: q && (q.ok ? { credits: q.cr, days: q.days, needs: needs(q) } : { no: q.why }) }; });
    const prizes = Object.keys(my.wrecks).filter((s) => prize(w, my, s)).map((s) => ({ id: s, name: nameOf(w.ships[s], w, s), hull: w.ships[s].hull, modules: parts(w, my.wrecks[s], s) }));
    return { here, prizes, to: toPort, job: my.job && { ...my.job }, news: my.news, hauls: my.hauls, tows, lead: my.lead || null, line: my.hauls.length > 0 };
  },
};
