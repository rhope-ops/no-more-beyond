// Salvage, towing and refit in the one world (contract: docs/tasks/westerlund-world.md). The rules stay in salvage.js and tow.js. No drawing. Tests: join-salvage.test.mjs
// my: { wrecks: { ship: its ledger }, job: { ship, until } | null, hauls: [ships on the line], news: what the last day of work brought }
// A wreck is a ship of the world with the state 'wreck'. Its hold is the hold in the world; hull and parts are in the ledger. Out of it come plate, machine parts and nevenite
// It says: confront { ship, at, asks, claim } when somebody stops the work · rescue.fact for the leaders · salvage.demi { thing } · salvage.fixed { ship }
import * as R from './salvage.js';
import * as T from './tow.js';
import * as D from './rescue-data.js';
import { player } from './rescue.js';
import { feel } from './join-rescue.js';
import { hexAt, apart } from './game-hex.js';
import { way, burn, cls, mass } from './game-map.js';
import { TANK, room, welcome, nameOf, FIRST } from './game-me.js';
import { HULLS } from './intel-data.js';
export const SEE = 3, COMES = { claim: .3, pir: .15 }, MOST = 9e4, PRIZE = 4; // samples. SEE: hexes at which somebody sees the work. COMES: chance for each day that such a ship comes. MOST: bytes of all ledgers in the save. PRIZE: people who bring a ship home
const KIND = { nmb: 'xeno', jsn: 'cyborg', cng: 'body', mma: 'tissue', asi: 'machine' }, plain = (o) => JSON.parse(JSON.stringify(o)), sum = (l, f) => l.reduce((n, q) => n + f(q), 0);
const me = (w) => w.ships[w.me.ship], who = (w) => player({ kind: KIND[w.me.faction] || 'person', faction: w.me.faction, cr: Math.floor(w.money.me || 0), stand: Object.fromEntries(D.FLEETS.map((f) => [f, (w.standing[f < 'me' ? `${f}|me` : `me|${f}`] || 0) / 100])), day: w.day });
const model = (S) => HULLS[S.hull] || HULLS[`any-${Math.min(2, cls(S))}`]; // a ship from the builder has no plan here: the usual one of its size
// what the rules need of the plan of a ship. The places of the parts stay in the models
const design = (H) => ({ id: H.id, name: H.name, fleet: H.fleet, cls: H.cls, len: H.len, tonnes: H.tonnes, parts: H.parts.map((p) => ({ part: p.part, kind: p.kind, share: p.share })), crew: [] });
const slim = (rec) => { const { sim, people, lost, ...o } = rec; o.mods = o.mods.map(({ name, ...m }) => ({ ...m, kg: Math.round(m.kg * 10) / 10, hurt: Math.round(m.hurt * 1000) / 1000 })); /* the names are in the models */ void sim; void lost; return plain({ ...o, people: people.map(({ i, kind, hurt }) => ({ i, kind, hurt })), ship: design(rec.ship), goods: {} }); };
// nobody saw the fight: the ledger follows from the hull, its wear and the dice of this wreck
export function guess(w, s) {
  const S = w.ships[s], H = model(S), r = D.rnd(w.seed, s, 'wreck'), P = H.parts.map((p) => { const x = Math.min(1, S.wear * .5 + r() ** 1.3 * 1.15); return { ...p, ok: p.kind !== 'none' && x < .75, hurt: p.kind === 'none' ? 1 : Math.min(1, x), stock: p.kind === 'missiles' && x < .5 ? 6 : 0 }; });
  const n = Math.round((H.crew?.length || 8) * .4), rec = R.wreckOf({ ship: H, P, crew: Array.from({ length: n }, () => ({ kind: 'person', state: 'dead' })), sim: null }, { site: S.at, day: S.since ?? w.day, seed: `${w.seed}/${s}`, fleet: D.LAW[H.fleet] ? H.fleet : D.LAW[S.own] ? S.own : w.me.faction }); return slim(rec);
}
const near = (w, s, test) => { const k = hexAt(w, s); return Object.keys(w.ships).filter((q) => q !== s && q !== w.me.ship && w.ships[q].at != null && w.ships[q].state === 'fit' && test(w.ships[q]) && apart(hexAt(w, q), k) <= SEE).sort((a, b) => apart(hexAt(w, a), k) - apart(hexAt(w, b), k))[0]; };
export const owners = (w, my, s) => { const rec = my.wrecks[s], S = w.ships[s]; if (!rec || S.own === 'me') return []; const at = w.places[S.at]?.own, l = R.claims({ ...rec, site: null }, w.day).map(({ f, why }) => ({ f, why })); if (at && !l.some((c) => c.f === at)) l.push({ f: at, why: 'it lies in their space' }); return l.filter((c) => c.f !== 'me' && c.f !== w.me.faction && !rec.paid.includes(c.f)); };
const open = (w, my, s) => { const S = w.ships[s]; if (!S || S.state !== 'wreck') return null; const m = me(w); return m?.at != null && hexAt(w, s) === hexAt(w, w.me.ship) ? S : null; };
// a ledger more: the oldest ones go when all together are too large. First those of others
const stub = (r) => ({ hull: Math.round(r.hull), left: r.mods.map((m) => m.i), bodies: r.bodies, judged: r.judged, paid: r.paid, towed: !!r.towed, known: !!r.known, rooms: !!r.rooms }), size = (o) => JSON.stringify(o).length, room4 = (w, my, rec) => { for (;;) { const l = Object.keys(my.wrecks).filter((q) => q !== my.job?.ship); if (!l.length || size(my.wrecks) + size(rec) < MOST) return rec; const q = l.find((k) => w.ships[k]?.own !== 'me') ?? l[0]; my.old[q] = stub(my.wrecks[q]); delete my.wrecks[q]; } }, ledger = (w, my, s) => { if (my.wrecks[s]) return my.wrecks[s]; const rec = guess(w, s), o = my.old[s]; if (o) { /* somebody worked on it before: what is gone stays gone */ const { hull, left, ...q } = o; rec.hull = Math.min(rec.hull, hull); rec.mods = rec.mods.filter((m) => left.includes(m.i)); rec.pieces = []; Object.assign(rec, q, { ammo: 0, reactor: rec.reactor === 'unstable' ? 'off' : rec.reactor }); delete my.old[s]; } return my.wrecks[s] = room4(w, my, rec); };
// what the builder's people think of it, when they know it, and the others who say that it is theirs
function act(w, my, x, s, what) {
  if (w.ships[s].own === 'me' && !['back', 'home', 'robbed'].includes(what)) return null; // the own ship
  const rec = my.wrecks[s], P = who(w), f = rec.fleet, seen = !!near(w, s, (S) => S.own === f) || w.places[w.ships[s].at]?.own === f || D.rnd(w.seed, s, what, 'heard')() < .3 /* one time for each deed, not each day */ || ['home', 'back'].includes(what), Q = what === 'home' || what === 'robbed' || what === 'left' ? R.bodies(rec, P, what, seen) : R.judge(P, { ...rec, site: null, judged: rec.judged }, what, seen);
  if (Q === P) return Q; const d = Q.deeds.at(-1); for (const g in Q.stand) if (Q.stand[g] !== P.stand[g]) feel(w, x, g, Math.round((Q.stand[g] - P.stand[g]) * 100), 'a wreck', { ...d, of: g, site: hexAt(w, s), seen: [g] }); return Q;
}
const wearOf = (rec) => { const l = rec.ship.parts.map((p, i) => [p, i]).filter(([p]) => p.kind !== 'none'); return Math.min(.9, Math.max(0, Math.round((sum(l, ([p, i]) => { const m = rec.mods.find((q) => q.i === i && q.at === 'main' && R.whole(rec, q)); void p; return m && !m.off ? Math.max(m.hurt, m.patch || 0) : 1; }) / l.length * .7 + (1 - Math.min(1, rec.hull / rec.frame)) * .3) * 1000) / 1000)); };
function launch(w, my, x, s) { const S = w.ships[s], M = me(w), n = Math.min(PRIZE * 2 ** cls(S), Math.floor(M.crew / 2)); x.give(s, 'me'); x.set(s, { state: 'fit', crew: n }); x.set(w.me.ship, { crew: M.crew - n }); x.mend(s, 1); const wear = wearOf(my.wrecks[s]); if (wear) x.harm(s, wear); delete my.wrecks[s]; if (my.job?.ship === s) my.job = null; x.say('salvage.fixed', { ship: s, wear }); return wear; }
// one day of work. What does not fit into the hold is lost
function day(w, my, x) {
  const { ship: s } = my.job, S = open(w, my, s), rec = my.wrecks[s], M = me(w), stop = (why) => { my.news = { ...my.news, why }; my.job = null; x.stop('salvage'); }; if (!S || !rec) return stop('The wreck is gone.'); if (w.sys.me.meet) { my.job = null; return; }
  for (const c of owners(w, my, s)) { const q = near(w, s, (o) => o.own === c.f); if (q && x.r(`${s}/${c.f}`) < COMES.claim) { my.job = null; my.news = { ...my.news, why: `${nameOf(w.ships[q])} comes: ${c.why}.` }; x.say('confront', { ship: q, at: hexAt(w, s), asks: Math.min(6e4, R.wreckWorth(rec) * (c.f === rec.fleet ? .5 : .3)), claim: s }); return; } }
  const wolf = near(w, s, (o) => o.own === 'pir'); if (wolf && x.r(`${s}/pir`) < COMES.pir) { my.job = null; x.say('confront', { ship: wolf, at: hexAt(w, s) }); return; }
  for (const g of Object.keys(S.hold)) { const kg = Math.floor(Math.min(S.hold[g], g === 'nevenite' ? TANK[cls(M)] - (M.hold.nevenite || 0) : room(M))); if (kg > 0 && x.move(s, w.me.ship, g, kg)) my.news.kg += kg; }
  const crew = R.crewOf({ people: M.crew, cutters: 1 + 2 * cls(M), room: 1e12, careful: my.job.careful, day: w.day, want: my.job.want }), a = R.work(rec, crew, { days: 1, seed: w.seed }), out = { ...crew.goods }; for (const m of crew.items) { const g = D.scrap(m.part, m.kg); for (const k in g) out[k] = (out[k] || 0) + g[k] * (1 - m.hurt * .5); } delete rec.lost; rec.lost = [];
  for (const g in out) { if (!(out[g] > 1)) continue; const kg = Math.floor(Math.min(out[g], g === 'nevenite' ? TANK[cls(M)] - (M.hold.nevenite || 0) : room(M))); if (kg > 0) { x.make(w.me.ship, g, kg, 'wreck'); my.news.kg += kg; } }
  if (crew.dead) { x.set(w.me.ship, { crew: Math.max(1, M.crew - crew.dead) }); my.news.dead += crew.dead; } if (crew.hurt > 0) x.harm(w.me.ship, Math.min(.4, crew.hurt)); for (const t of crew.demi || []) x.say('salvage.demi', { thing: t });
  act(w, my, x, s, 'cut'); if (a.stop === 'blast') return stop('Something in the wreck exploded.'); if (a.stop === 'nobody' || me(w).crew <= 1) return stop('Nobody can work any more.'); if (rec.hull < 1 && !rec.mods.length || a.stop === 'done') { x.scrap(s); delete my.wrecks[s]; return stop('Nothing is left of it.'); } if (room(M) < 1) return stop('Your hold is full.'); if (w.day >= my.job.until) stop('');
}
const guard = (w, my, s) => { const M = me(w); if (w.sys.me.meet) return FIRST; if (!M || M.at == null || M.state !== 'fit' || w.sys.me.trip) return { ok: false, why: 'You are not at the wreck.' }; return open(w, my, s) ? null : { ok: false, why: 'There is no such wreck here.' }; };
// can this ship pull it to that port, and what does it take
export function line(w, my, s, to, hired = false) {
  const M = me(w), S = w.ships[s], rec = my.wrecks[s] || guess(w, s); if (!w.places[to] || !welcome(w, to)) return { ok: false, why: 'This port does not take you.' }; if (rec.odd) return { ok: false, why: 'No port lets a dead Xenoform in.' }; const q = way(w, M, to); if (q.no) return { ok: false, why: q.no };
  const extra = sum(Object.values(S.hold), (k) => k) / 1000, h = T.haul(rec, { ...model(M), tonnes: mass(M) + extra }, { from: S.at, to, n: q.hops, tug: hired }); if (!h.ok) return h; const all = (mass(M) + extra + h.load) / mass(M); return { ...h, days: Math.ceil(h.days), nevenite: hired ? 0 : Math.ceil(h.hops * burn(M) * all) };
}
const bill = (w, my, s, full) => { const S = w.ships[s], own = w.places[S.at]?.own, kind = w.places[S.at]?.kind; if (!own || !['capital', 'station'].includes(kind)) return { ok: false, why: 'There is no yard here.' }; if (!welcome(w, S.at)) return { ok: false, why: 'This yard is shut for you.' }; const rec = my.wrecks[s]; rec.site = S.at; return T.quote(rec, T.yard(own, S.at, kind === 'capital' ? 2 : 1), who(w), { full }); };
const needs = (q) => ({ plate: q.hull, parts: sum(q.list, (l) => l.kg) });

export default {
  id: 'salvage', v: 1, up: {}, after: ['me', 'rescue', 'war'], every: 1, start: () => ({ wrecks: {}, old: {}, job: null, hauls: [], news: null }),
  step(w, my, x) { for (const s in my.wrecks) if (!w.ships[s] || !['wreck', 'towed'].includes(w.ships[s].state)) delete my.wrecks[s]; for (const s in my.old) if (w.ships[s]?.state !== 'wreck') delete my.old[s]; my.hauls = my.hauls.filter((s) => w.ships[s]?.state === 'towed'); if (my.job) day(w, my, x); },
  on: {
    'fight.end'(w, my, x, e) { if (!e.mine) return; for (const s of e.lost) { const rec = e.ships?.[s]?.salvage; if (rec && w.ships[s]?.state === 'wreck') my.wrecks[s] = room4(w, my, { ...rec, day: w.day, winner: e.won === 0 ? null : w.ships[e.sides[1][0]]?.own ?? null }); } },
    pay(w, my, x, e) { if (e.from !== 'me' || e.why !== 'toll') return; for (const s in my.wrecks) if (w.ships[s] && w.me.at != null && hexAt(w, s) === hexAt(w, w.me.ship) && !my.wrecks[s].paid.includes(e.to)) my.wrecks[s].paid.push(e.to); }, // who was paid lets the player work
    leave(w, my, x, e) { if (e.ship === w.me.ship) my.job = null; },
    arrive(w, my, x, e) { if (!my.hauls.includes(e.ship)) return; x.set(e.ship, { state: 'wreck' }); my.hauls = my.hauls.filter((s) => s !== e.ship); },
  },
  acts: {
    // a day to look at everything. Then the ledger is known
    survey(w, my, x, { ship: s }) { const no = guard(w, my, s); if (no) return no; if (my.wrecks[s]?.known) return { ok: false, why: 'You know this wreck already.' }; ledger(w, my, s).known = true; return { ok: true, days: 1 }; },
    // want: 'parts' (what sells best first) or 'hull'. careful: first the reactor and the ammunition are made safe
    cut(w, my, x, { ship: s, days = 10, careful = true, want = 'parts' }) { const no = guard(w, my, s); if (no) return no; if (room(me(w)) < 1) return { ok: false, why: 'Your hold is full.' }; if (!['parts', 'hull'].includes(want)) want = 'parts'; const n = Math.max(1, Math.min(60, Math.round(days) || 1)); ledger(w, my, s).known = true; my.job = { ship: s, until: w.day + n, careful: !!careful, want }; my.news = { ship: s, kg: 0, dead: 0, why: '' }; return { ok: true, days: n }; },
    tow(w, my, x, { ship: s, to, tug = false }) {
      const no = guard(w, my, s); if (no) return no; const h = line(w, my, s, to, tug); if (!h.ok) return { ok: false, why: h.why }; const M = me(w); if (tug && (w.money.me || 0) < h.cr) return { ok: false, why: `The tug costs ${h.cr} credits.` }; if ((M.hold.nevenite || 0) < h.nevenite) return { ok: false, why: `The tow needs ${h.nevenite} kg of nevenite. You have ${Math.floor(M.hold.nevenite || 0)} kg.` };
      const rec = ledger(w, my, s); act(w, my, x, s, 'tow'); if (tug) x.pay('me', w.places[to].own, h.cr, 'tug'); else x.use(w.me.ship, 'nevenite', h.nevenite, 'tow'); T.tow(rec, { ...who(w), cr: h.cr }, h, { seed: `${w.seed}/${w.day}` }); rec.lost = []; rec.known = rec.towed = true; x.give(s, 'me'); x.set(s, { state: 'towed' }); my.hauls.push(s); my.job = null; x.go(s, to, h.days); if (!tug) x.go(w.me.ship, to, h.days); return { ok: true, days: tug ? 0 : h.days, there: w.day + h.days, credits: -h.cr, kg: h.nevenite };
    },
    // where it lies, with the machine parts in the own hold. It flies then, and it is as hurt as before
    repair(w, my, x, { ship: s }) { const no = guard(w, my, s); if (no) return no; const M = me(w), rec = ledger(w, my, s), can = R.ways(rec, { people: M.crew }).repair; if (!can.ok) return { ok: false, why: `Not possible: ${can.why}.` }; if (M.crew < 4) return { ok: false, why: 'You have too few people for two ships.' }; if (!D.lives(who(w), rec.fleet) && !rec.rooms) return { ok: false, why: 'It has no rooms for people like you.' }; const kit = { people: M.crew, spares: M.hold.parts || 0 }, had = kit.spares, q = T.spot(rec, kit); if (!q.ok) return { ok: false, why: `${q.why}.` }; x.use(w.me.ship, 'parts', had - kit.spares, 'repair'); act(w, my, x, s, 'take'); const wear = launch(w, my, x, s); return { ok: true, days: Math.ceil(q.days), wear }; },
    // in a yard, from the damage that it has now. full: everything, else only what it needs to fly
    refit(w, my, x, { ship: s, full = true }) { const no = guard(w, my, s); if (no) return no; const rec = ledger(w, my, s), q = bill(w, my, s, full); if (!q.ok) return { ok: false, why: q.why }; if ((w.money.me || 0) < q.cr) return { ok: false, why: `The yard asks for ${q.cr} credits.` }; if (me(w).crew < 4) return { ok: false, why: 'You have too few people for two ships.' }; const at = w.ships[s].at, n = needs(q); for (const g in n) if ((w.places[at].store[g] || 0) < n[g]) return { ok: false, why: `The yard has too little ${g === 'plate' ? 'plate' : 'machine parts'} now.` };
      if (w.ships[s].own !== 'me') act(w, my, x, s, 'take'); q.mark = T.mark(rec, who(w)); T.refit(rec, q, { ...who(w), cr: q.cr }); for (const g in n) x.use(at, g, n[g], 'refit'); x.pay('me', w.places[at].own, q.cr, 'refit'); const wear = launch(w, my, x, s); return { ok: true, days: q.days, credits: -q.cr, wear }; },
    // the player goes over to another own ship at the same place, with the crew and the nevenite
    board(w, my, x, { ship: s }) { const M = me(w), S = w.ships[s], a = w.me.ship; if (w.sys.me.meet) return FIRST; if (!M || M.at == null || M.state !== 'fit' || w.sys.me.trip || !S || s === a || S.own !== 'me' || S.state !== 'fit' || S.at == null || hexAt(w, s) !== hexAt(w, a)) return { ok: false, why: 'You have no other ship here.' }; const all = M.crew + S.crew, stay = Math.min(PRIZE, Math.floor(all / 2)); x.set(s, { crew: all - stay }); x.set(a, { crew: stay }); x.move(a, s, 'nevenite', Math.max(0, Math.min(M.hold.nevenite || 0, TANK[cls(S)] - (S.hold.nevenite || 0)))); x.set('me', { ship: s }); my.job = null; return { ok: true }; },
    // the dead of the wreck: home | left | robbed. back: the wreck itself, in a port of the people who built it
    bodies(w, my, x, { ship: s, how = 'home' }) { const no = guard(w, my, s); if (no) return no; if (!['home', 'robbed'].includes(how)) return { ok: false, why: 'This is not possible.' }; const rec = ledger(w, my, s); if (!rec.bodies) return { ok: false, why: 'Nobody is left there.' }; if (how === 'home' && w.places[w.ships[s].at]?.own === rec.fleet && !rec.towed) return { ok: false, why: 'Their own people bury them here.' }; const n = rec.bodies, was = who(w).cr, Q = act(w, my, x, s, how); if (Q.cr > was) x.pay(null, 'me', Q.cr - was, 'from the dead'); return { ok: true, days: 1, bodies: n, credits: Math.max(0, Q.cr - was) }; },
    back(w, my, x, { ship: s }) { const no = guard(w, my, s); if (no) return no; const rec = ledger(w, my, s); if (w.places[w.ships[s].at]?.own !== rec.fleet) return { ok: false, why: 'Its people are not here.' }; if (!rec.towed || w.ships[s].own !== 'me') return { ok: false, why: 'You did not bring it here.' }; act(w, my, x, s, 'back'); x.scrap(s); delete my.wrecks[s]; return { ok: true }; },
  },
  asks: { wreck: (w, my, { ship }) => (my.wrecks[ship] ? { worth: Math.round(R.wreckWorth(my.wrecks[ship])), hull: my.wrecks[ship].hull / my.wrecks[ship].frame } : null) },
  // after a fight that the player saw: the true state of a lost ship
  look(battle, side) { const o = battle.over, S = battle.sides[side]; return o && o.winner != null && o.winner !== side && !/leaves|breaks off|capture/.test(o.how) ? slim(R.wreckOf(S, { seed: S.ship.id })) : null; },
  view(w, my) {
    const M = me(w); if (!M || M.at == null) return { here: [], job: my.job, news: my.news, hauls: my.hauls }; const k = hexAt(w, w.me.ship), port = w.places[M.at] && welcome(w, M.at);
    const here = Object.keys(w.ships).filter((s) => w.ships[s].state === 'wreck' && hexAt(w, s) === k).slice(0, 8).map((s) => { const S = w.ships[s], rec = my.wrecks[s], o = { id: s, name: nameOf(S), hull: S.hull, own: S.own, known: !!rec?.known }; if (!rec?.known) return o; const ways = R.ways(rec, { people: M.crew }), q = port ? bill(w, { wrecks: { [s]: structuredClone(rec) } }, s, true) : null;
      return { ...o, whole: Math.round(rec.hull / rec.frame * 100) / 100, worth: Math.round(R.wreckWorth(rec)), bodies: rec.bodies, danger: [rec.reactor === 'unstable' ? 'reactor' : rec.reactor === 'open' ? 'radiation' : '', rec.ammo > 0 ? 'ammunition' : ''].filter(Boolean), claims: owners(w, my, s), ways, refit: q && (q.ok ? { credits: q.cr, days: q.days, needs: needs(q) } : { no: q.why }) }; });
    return { here, job: my.job && { ...my.job }, news: my.news, hauls: my.hauls };
  },
};
