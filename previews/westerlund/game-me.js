// The player: fly, meet, fight or talk, dock, repair, wait. Pure. The screen calls the acts, and reads view()
import { STYLE, HULLS, NAMES } from './intel-data.js';
import { way, burn, cls, mass } from './game-map.js';
import { might } from './intel.js';
import { rel } from './game-core.js';
import { pass, linked, SHUT, SLIP } from './game-gates.js';
import { hexAt, apart, content, seenAs, centre } from './game-hex.js';
import { field } from './game-sight.js';
import { load, toShip } from './ship-rules.js';
import { ROT } from './game-war.js';
import { tankOf } from './join-supply.js';
import { gather } from './play-world.js';
import { enemyProfile, strengthSign, startDistance } from './danger.js';
import { left } from './space.js';
// every number is a sample
export const HOLD = [3e5, 3e6, 2e7, 5e7], TANK = [260, 1500, 6000, 9000];  // kg by size of the ship: goods, and nevenite in its own vault
export const REPAIR = { credits: 14000, days: 16 }, SHIP = 'yard:small';                    // for a small ship that is broken completely. The larger sizes cost 4 times more each
export const WAGE = 2500;                                       // credits for 10 days of work with your ship at a port
export const CREW = 14, HIRE = 300;                             // people on the first ship, and credits for a new one, until the crew session joins
// an attack of the player. FORCE: a small ship from the builder, as the factions count strength. STRONG, WEAK: the target against the player: above it, it stands its ground; under it, it gives up. APART: days in which it keeps away after it ran. SOON: a ship that arrives here in so many days can be met on its way.  PATROL: credits and days of a watch for a port, the chance that its reports lead to an enemy that is really there, and the days of the way to it
export const FORCE = .5, STRONG = 1.25, WEAK = .5, APART = 5, SOON = 3, PATROL = { credits: 4500, days: 10, found: .6, way: 3 };
export const force = (s) => (HULLS[s.hull] ? might(HULLS[s.hull].fleet, s) : FORCE * 3 ** cls(s)) * (1 - .6 * Math.min(1, s.wear || 0));
export const FIRST = { ok: false, why: 'First answer the ship in front of you.' };
export const START = { credits: 40000, nevenite: 200 };
const CAP = { yard: 'Second Shift' }, clip = (n, a, b) => Math.max(a, Math.min(b, n));
export const nameOf = (s) => s.name || HULLS[s.hull]?.name || CAP[s.hull.split(':')[0]] || 'A ship';
// what fits into the tanks and magazines (join-supply.js) takes no space of the cargo
export const room = (s, good = null) => {
  const H = s.hold;
  if (!H) return left(s, good);
  let any = false; for (const g in H) if (g !== 'nevenite' && H[g] > 0) { any = true; break; }
  if (!any) return left(s, good);
  const T = tankOf(s), h = {};
  for (const g in H) if (g !== 'nevenite' && H[g] > 0) { const k = H[g] - (T[g] || 0); if (k > 0) h[g] = k; }
  return left({ ...s, hold: h }, good);
};
export const fieldOf = (w, at) => { const hex = hexAt(w, at); return hex ? field(w, hex, !!w.places[at]?.tags.includes('war:front')) : null; };
export const newShip = (x, at, hull = SHIP) => x.ship({ hull, own: 'me', at, crew: CREW, name: 'Second Shift', tags: ['can:fight', 'can:carry'] });
export const welcome = (w, at) => { const own = w.places[at]?.kind === 'gate' ? null : w.places[at]?.own; return !!own && (own === 'free' || own === w.me.faction || !['war', 'cold'].includes(rel(w, 'me', own))); }; // the employer always deals with you
// ship.gone: places of parts that are missing (join-salvage.js). A repair takes the wear away, but it brings no part back for hulls (yard ships recover lost bays on repair)
export const missing = (s) => (s.gone?.length && HULLS[s.hull] ? Math.min(.9, .7 * s.gone.length / Math.max(1, HULLS[s.hull]?.parts.filter((p) => p.kind !== 'none').length || 1)) : 0);
// how many people a ship needs: a ship from the yards by its design, else those of the first ship
const seats = new Map(), full = (s) => { const t = s.mods?.[0]; if (!t?.startsWith?.('W1;')) return CREW; let n = seats.get(t); if (n == null) { try { n = toShip(load(t)).crew.length; } catch { n = CREW; } if (seats.size > 50) seats.clear(); seats.set(t, n); } return n; };
const mine = (w) => w.ships[w.me.ship], fixed = (w) => { const s = mine(w); return { credits: Math.ceil(REPAIR.credits * 4 ** cls(s) * Math.max(0, s.wear - missing(s))) + HIRE * Math.max(0, full(s) - s.crew), days: Math.ceil(REPAIR.days * Math.max(0, s.wear - missing(s))) }; };

// who can meet the player here: ships of the war at a place in this hex or beside it, and pirates in the same range. Never an invented ship
function around(w, x, hex, wide) { const out = []; for (const p in w.places) { if (w.places[p].site == null && !linked(w.places[p]) || apart(hexAt(w, p), hex) > wide) continue; for (const m of x.ask('war', 'fleets', { at: p }) || []) { if (m.f === 'xft') continue; /* the playable fight has no data for a Xenoform yet (shipdata.js), so it passes by */ const l = m.ships.filter((s) => w.ships[s]?.state === 'fit' && w.ships[s].at === p).sort((a, b) => cls(w.ships[a]) - cls(w.ships[b])); if (l.length) out.push({ ship: l[0], f: m.f, n: l.length }); } } for (const s in w.ships) { const S = w.ships[s]; if (S.own === 'pir' && S.at && S.state === 'fit' && !x.ask('pirates', 'rests', { ship: s }) && apart(hexAt(w, s), hex) <= Math.min(3, wide)) out.push({ ship: s, f: 'pir', n: 1 }); } return out; }
const face = (w, my, x, q, at, more = {}) => { my.meet = { ship: q.ship, f: q.f, n: q.n, foe: rel(w, 'me', q.f) === 'war', at, size: cls(w.ships[q.ship]), ...more }; x.say('meet', { ship: q.ship, at }); x.stop('meet'); return true; };
// fly: a day inside a field. A ship that comes out of a jump is easy to see, so a patrol from farther away reaches it, and more often
function meet(w, my, x, at, fly) { const hex = hexAt(w, at), l = around(w, x, hex, fly ? 3 : 8); if (!l.length) return false; const q = l[Math.floor(x.r() * l.length)], foe = rel(w, 'me', q.f) === 'war', hide = content(w, hex).dust * .5; return x.r() < (foe ? .75 : .3) * (fly ? .5 : 1) - hide && face(w, my, x, q, at); }
// the player comes into a hex: it is known from now on. Somebody may be there, or something. Most hexes are quiet
function enter(w, my, x, at, fly = false) { const hex = hexAt(w, at); if (w.hexes[hex]?.seen == null) x.mark(hex, { seen: w.day }); const c = seenAs(w, hex); /* a hidden place gives no sign */ my.find = c.find; if (meet(w, my, x, at, fly)) return true; if (c.find && FIND[c.find].act !== 'mine') { x.say('find', { ship: w.me.ship, at: hex, what: c.find }); x.stop('find'); return true; } return false; }
function moveEscorts(w, x, fromHex, stop, days) {
  if (!fromHex || !stop?.at) return;
  const captains = w.sys?.crew?.captains || {};
  const esc = w.sys?.pirates?.deals?.escort;
  const pirGroup = esc && !esc.turned && esc.until >= w.day ? w.sys?.pirates?.P?.groups?.find((g) => g.id === esc.group && !g.over) : null;
  const pirIds = new Set(pirGroup ? pirGroup.ships.map((k) => (typeof k === 'string' ? k : k.id)) : []);
  for (const id of Object.keys(w.ships)) {
    if (id === w.me.ship) continue;
    const S = w.ships[id];
    if (!S || S.state !== 'fit' || S.at == null || hexAt(w, id) !== fromHex) continue;
    const ownEsc = S.own === 'me' && captains[id]?.do === 'escort';
    const pirEsc = pirIds.has(id);
    if (!ownEsc && !pirEsc) continue;
    const kg = stop.what === 'hop' ? Math.round(burn(S) * 10) / 10 : 0;
    if (ownEsc) {
      if (kg > 0 && (S.hold.nevenite || 0) < kg) continue;
      if (kg > 0) x.use(id, 'nevenite', kg, 'escort jump');
    } else if (kg > 0 && (S.hold.nevenite || 0) > 0) {
      x.use(id, 'nevenite', Math.min(kg, S.hold.nevenite), 'escort jump');
    }
    x.go(id, stop.at, days);
  }
}
function hop(w, my, x, free = false) { my.find = null; const t = my.trip, q = t.stops[t.n]; if (!q) { my.trip = null; return false; }
  if (q.gate && !free) { const p = pass(w, x, q.gate, q.at); if (!p.ok || p.toll && !(t.toll && x.pay('me', p.by, p.toll, 'gate toll'))) { my.gate = { from: q.gate, to: q.at, ...p }; x.stop('gate'); return false; } } my.gate = null; const fromHex = mine(w)?.at != null ? hexAt(w, w.me.ship) : null, days = Math.max(0, q.day - w.day), ok = x.go(w.me.ship, q.at, days); if (ok) moveEscorts(w, x, fromHex, q, days); return ok; }
// a trip that waited goes on: all later days move
function resume(w, my, x, free) { const t = my.trip, late = w.day - (t.n ? t.stops[t.n - 1].day : t.day0); for (const q of t.stops.slice(t.n)) q.day += late; t.due += late; return hop(w, my, x, free); }
// what each find takes, and what it can give. trace: a dear good in the same rock, and kg of it at most: a miner lives from that. Samples
export const FIND = { wreck: { act: 'search', days: 2 }, cache: { act: 'search', days: 1 }, signal: { act: 'help', days: 1 }, rocks: { act: 'mine', days: 6, good: 'plate', nev: 60, trace: ['rare', 2400] }, ice: { act: 'mine', days: 5, good: 'supplies', trace: ['gas', 36] }, gas: { act: 'mine', days: 4, good: 'fuel', trace: ['gas', 42] }, ring: { act: 'mine', days: 5, good: 'supplies', trace: ['rare', 1900] }, moon: { act: 'mine', days: 8, good: 'plate', nev: 90, trace: ['rare', 3400] } };

// who can be attacked: a ship in this hex that the player sees, or a convoy that is about to arrive here (it has its load only on its way). Pirates in open space are not seen, and no fleet or pirate on its way is told
const near = (w, id) => { const S = w.ships[id], me = mine(w); if (!S || !me?.at || S.own === 'me') return false; const k = hexAt(w, w.me.ship); return S.at != null ? hexAt(w, id) === k && (S.own !== 'pir' || !!w.places[S.at]) : S.tags.includes('role:trader') && !!w.places[S.to] && S.due - w.day <= SOON && hexAt(w, S.to) === k; };
const wanted = (w, id) => ((w.sys.quests?.run || []).some((m) => m.cast?.[m.steps?.[m.i]?.role]?.id === id) ? 1 : 0); // the ship of a quest comes first in the list
// the guard of a place comes to help its own people: the next ship in front of the player
function help(w, my, x, f, at) { if (my.meet || !w.places[at] || mine(w)?.at !== at) return false; const l = (x.ask('war', 'guard', { at }) || []).filter((q) => w.ships[q]?.own === f && w.ships[q].state === 'fit' && w.ships[q].at === at).sort((a, b) => force(w.ships[b]) - force(w.ships[a])); return !!l.length && face(w, my, x, { ship: l[0], f, n: l.length }, at, { foe: true }); }
const crime = (w, x, what, f, at, worth = 0) => { if (STYLE[f] && rel(w, 'me', f) !== 'war') x.say('crime', { crime: what, by: 'me', victim: f, at, worth }); }; // only where no fight starts: a fight is judged by itself (join-pirates.js)
// what lies in one ship goes into the ship of the player, the dearest first, as far as there is room. Gives what it is worth
function plunder(w, x, from, at) { const me = w.ships[w.me.ship], S = w.ships[from], price = (g) => x.ask('trade', 'price', { at, good: g }) ?? 0; let worth = 0; const goods = {}; for (const g of Object.keys(S.hold).sort((a, b) => price(b) - price(a) || (a < b ? -1 : 1))) { const kg = Math.floor(Math.min(S.hold[g], g === 'nevenite' ? TANK[cls(me)] - (me.hold.nevenite || 0) : room(me, g))); if (kg > 0 && x.move(from, w.me.ship, g, kg)) { worth += kg * price(g); if (g !== 'nevenite') goods[g] = kg; } } return { worth: Math.round(worth), goods }; }

// pirates with a talk of their own answer there, not here
const talks = (x, m) => m.f === 'pir' && x.ask('pirates', 'talks', { ship: m.ship }) === true, THEIRS = { ok: false, why: 'Use the talk of the pirates.' };
// what the player owes for tolls: { faction: credits }. With the leaders in the game it stands in their book, beside their loans
const tolls = (w, my) => { const C = w.sys.leaders?.C, D = C?.tolls || C?.debts; return D ? Object.fromEntries(Object.entries(D).filter(([, d]) => !d.loan && d.sum > 0).map(([f, d]) => [f, d.sum])) : my.owe; };
// pays a share of the money for it. Gives the sum
function settle(w, my, x, share) { let n = 0; const D = tolls(w, my); for (const f in D) { const k = Math.floor(Math.min(D[f], (w.money.me || 0) * share)); if (!(k > 0) || !x.pay('me', f, k, 'gate debt')) continue; n += k; if (D !== my.owe) x.say('gate.paid', { faction: f, credits: k }); else if (!(my.owe[f] -= k)) delete my.owe[f]; } return n; }
// broken or in the hands of somebody else: the player is in a pod
function gone(w, my, x, ship, at) { if (ship !== w.me.ship) return; my.began = null; my.hunt = null; my.trip = null; my.meet = null; my.find = null; my.gate = null; x.set('me', { ship: null }); x.say('call', { who: 'me', at }); x.stop('lost'); }

export default {
  id: 'me', v: 1, up: {}, after: ['map', 'war', 'pirates'], every: 0,
  start(w, x) { const f = w.me.faction, H = Object.keys(w.places).find((p) => w.places[p].kind === 'capital' && w.places[p].own === f) || Object.keys(w.places).find((p) => w.places[p].own), s = newShip(x, H); x.make(s, 'nevenite', START.nevenite, 'first tank'); x.pay(null, 'me', START.credits, 'first money'); x.set('me', { ship: s }); for (const g of [...new Set(Object.values(w.places).map((p) => p.own).filter(Boolean))]) x.stand('me', g, g === f ? 40 : g === 'mma' ? -80 : clip((w.standing[f < g ? `${f}|${g}` : `${g}|${f}`] || 0) * .4, -30, 20), 'your employer'); x.stand('me', 'xft', -60, 'nobody knows why'); x.stand('me', 'pir', -80, 'robbers'); x.mark(hexAt(w, H), { seen: 0 }); return { trip: null, meet: null, find: null, gate: null, owe: {}, log: [], won: 0, lost: 0 }; },
  on: {
    // the talk of the pirates is over (join-pirates.js)
    'meet.end'(w, my, x, e) { if (my.meet?.ship === e.ship) my.meet = null; },
    arrive(w, my, x, e) { if (e.ship !== w.me.ship) return; const hunt = my.hunt; my.hunt = null; if (hunt && !my.meet && w.ships[hunt]?.state === 'fit' && w.ships[hunt].at && hexAt(w, hunt) === hexAt(w, w.me.ship)) { my.trip = null; x.mark(hexAt(w, hunt), { seen: w.day }); face(w, my, x, { ship: hunt, f: w.ships[hunt].own, n: 1 }, w.ships[w.me.ship].at, { foe: true }); return; } // a watch finds the ship of the report, if it is still there
      const t = my.trip, fly = t?.stops[t.n]?.what === 'fly'; if (t) t.n++; const over = !t || t.n >= t.stops.length; if (over) my.trip = null; if (over && w.places[e.at]) x.say('dock', { ship: e.ship, at: e.at }); if (enter(w, my, x, e.at, fly)) return; /* somebody is near: the player answers before the ship flies on (game-life.js) */ const hex = hexAt(w, e.at); if (!w.places[e.at]?.own && x.ask('life', 'stops', { hex })) { x.say('contact.now', { hex }); return; } if (over) x.stop('arrive'); else hop(w, my, x); },
    // the player turns aside to a hex of the same field, and flies on from there later
    'contact.aside'(w, my, x, e) { const S = mine(w), at = Object.keys(w.places).find((p) => w.places[p].hex === e.hex && !w.places[p].tags.includes('state:hidden')) || e.hex, day = w.day + e.days, stop = { at, pos: centre(w, e.hex), hex: e.hex, what: 'fly', gate: null, day }; if (S?.at == null) return; my.find = null; if (my.trip) { const t = my.trip; for (const q of t.stops.slice(t.n)) q.day += e.days * 2; t.due += e.days * 2; t.stops.splice(t.n, 0, stop); resume(w, my, x); } else { my.trip = { to: at, from: S.at, toll: false, day0: w.day, due: day, kg: 0, n: 0, stops: [stop] }; hop(w, my, x); } },
    'contact.meet'(w, my, x, e) { const S = w.ships[e.ship]; if (!my.meet && S?.state === 'fit' && mine(w)?.at != null) face(w, my, x, { ship: e.ship, f: S.own, n: 1 }, mine(w).at); },
    // who has a debt at a gate pays at each port: half of the money goes there
    dock(w, my, x, e) { if (e.ship === w.me.ship && w.places[e.at]?.kind !== 'gate') settle(w, my, x, .5); },
    'fight.end'(w, my, x, e) {
      if (!e.mine) return; const s = e.sides[0][0], foe = e.sides[1][0], F = w.ships[foe], f = my.meet?.f ?? F?.own; my.meet = null; my.log.unshift({ day: w.day, won: e.won, foe: F ? nameOf(F) : 'A ship', f: f ?? null, at: e.place }); my.log.length = Math.min(my.log.length, 20); const began = my.began; my.began = null;
      if (f && f !== 'me') { x.stand('me', f, e.won === 0 ? -8 : -3, 'you fought them'); for (const g of Object.keys(STYLE)) if (g !== f && g !== 'xft' && rel(w, f, g) === 'war' && e.won === 0) x.stand('me', g, 3, 'the enemy of an enemy'); if (f === 'pir' && e.won === 0) for (const g of Object.keys(STYLE)) if (g !== 'mma' && g !== 'xft') x.stand('me', g, 1.5, 'the roads are safer'); }
      if (e.won === 0) my.won++; else if (e.lost.includes(s) || e.taken.includes(s)) my.lost++;
      if (e.won === 0 && w.ships[s].state !== 'wreck') { for (const fId of e.sides[1] || []) if (e.lost.includes(fId) || e.taken.includes(fId)) { const { goods } = plunder(w, x, fId, e.place); const owner = w.ships[fId]?.own && w.ships[fId].own !== 'me' ? w.ships[fId].own : f; if (owner === 'pir' && Object.keys(goods).length) x.say('goods.robbed', { ship: w.me.ship, goods, owner, from: fId }); }
        /* no money here: a kill is news in the hand of the player (join-leaders.js), and who is told pays for it */ }
      if (began && w.me.ship === s && w.ships[s].state !== 'wreck') help(w, my, x, began, w.ships[s].at); },
    'ship.taken'(w, my, x, e) { if (e.was !== 'me' || e.own === 'me' || e.ship !== w.me.ship) return; gone(w, my, x, e.ship, w.ships[e.ship].at); const S = w.ships[e.ship]; if (!HULLS[S.hull]) { const c = cls(S), t = S.t ?? 4000, l = Object.keys(HULLS).filter((h) => HULLS[h].cls === c && STYLE[HULLS[h].fleet] && (HULLS[h].fleet === e.own || !['asi', 'mma', 'cng'].includes(HULLS[h].fleet))), own = l.filter((h) => HULLS[h].fleet === e.own); x.set(e.ship, { hull: (own.length ? own : l).sort((a, b) => Math.abs(HULLS[a].tonnes - t) - Math.abs(HULLS[b].tonnes - t) || (a < b ? -1 : 1))[0] }); } /* the fight page has no model of a built ship as an enemy yet: the nearest hull of who took it */ },
    // another system stops the player: { ship, at, asks: credits, claim, foe, talk }. It becomes a meeting like all others
    confront(w, my, x, e) { const S = w.ships[e.ship]; if (!my.meet && S?.state === 'fit' && mine(w)?.at != null && e.ship !== w.me.ship) face(w, my, x, { ship: e.ship, f: S.own, n: 1 }, mine(w).at, { foe: e.foe !== false, ...(e.talk && { talk: e.talk }), ...(e.asks > 0 && { asks: Math.ceil(e.asks) }), ...(e.claim && { claim: e.claim }) }); },
    'call.done'(w, my) { my.find = null; }, // the rescue system answered the call that lay here
    'ship.lost'(w, my, x, e) { gone(w, my, x, e.ship, e.at); },
  },
  acts: {
    go(w, my, x, { to, toll = false }) { const s = mine(w); if (!s) return { ok: false, why: 'You have no ship.' }; if (my.meet) return FIRST; if (s.state === 'yard') return { ok: false, why: 'Your ship is in the yard. Wait until the work is done.' }; const q = way(w, s, to); if (q.no) return { ok: false, why: q.no }; if ((s.hold.nevenite || 0) < q.kg) return { ok: false, why: `The jumps need ${q.kg} kg of nevenite. You have ${Math.floor(s.hold.nevenite || 0)} kg.` }; x.use(w.me.ship, 'nevenite', q.kg, 'jump'); my.find = null; my.trip = { to, from: s.at, toll, day0: w.day, due: w.day + q.days, kg: q.kg, n: 0, stops: q.stops.map((k) => ({ at: k.at, pos: k.pos, hex: k.hex, what: k.what, gate: k.gate ?? null, day: w.day + k.day })) }; hop(w, my, x); return { ok: true, days: q.days }; },
    on(w, my, x) { if (my.meet) return FIRST; const t = my.trip, s = mine(w); if (!t || !s) return { ok: false, why: 'You are not on your way.' }; if (my.gate) return { ok: false, why: 'First settle the gate.' }; if (x.ask('life', 'open', {})) return { ok: false, why: 'First answer what your sensors show.' }; if (s.at != null) resume(w, my, x); return { ok: true, days: t.due - w.day }; },
    stop(w, my) { if (!my.trip || mine(w)?.at == null) return { ok: false, why: 'Not now.' }; my.trip = null; my.gate = null; return { ok: true }; },
    // a closed gate, or a toll: five ways. how: pay (also as a debt), ask, slip, join (a fleet that breaks through). The fifth, to take the gate, comes with own fleets
    gate(w, my, x, { how }) {
      let g = my.gate; if (g && w.places[g.to].own !== g.by) g = my.gate = { from: g.from, to: g.to, ...pass(w, x, g.from, g.to) }; /* somebody else holds it now */ if (my.meet) return FIRST; if (!g || !my.trip) return { ok: false, why: 'No gate stops you.' }; const go = (said) => { resume(w, my, x, true); return { ok: true, days: my.trip.due - w.day, said }; };
      if (how === 'pay') { const n = g.toll || 0, now = Math.min(n, Math.floor(w.money.me || 0)), rest = n - now; if (now > 0) x.pay('me', g.by, now, 'gate toll'); if (rest > 0) { if (x.ask('leaders', 'debt', {}) == null) { my.owe[g.by] = (my.owe[g.by] || 0) + rest; x.stand('me', g.by, -3, 'a debt at the gate'); } /* else the leaders keep the book: they hear gate.debt */ x.say('gate.debt', { faction: g.by, credits: rest }); return go(`They take what you have and write ${rest} credits on your debt.`); } return go('They let you in.'); }
      if (how === 'join') return x.ask('war', 'push', { from: g.from, to: g.to }) ? go('You fly in with the fleet.') : { ok: false, why: 'No fleet breaks through here now.' };
      if (how === 'ask') { const n = w.standing[g.by < 'me' ? `${g.by}|me` : `me|${g.by}`] || 0; if (x.r() < Math.max(.08, Math.min(.8, .35 + n / 100))) { my.gate = { ...g, ok: true, toll: 0, why: 'They let you in this one time.' }; return { ok: true, days: 4, said: 'They let you in this one time.' }; } return { ok: true, days: 4, said: 'They say no. You can ask again.' }; }
      if (how === 'slip') { if (x.r() < SLIP) return go('Nobody saw you.'); const s = (x.ask('war', 'fleets', { at: g.to }) || []).concat(x.ask('war', 'fleets', { at: g.from }) || []).filter((m) => m.f === g.by).flatMap((m) => m.ships).find((q) => w.ships[q]?.state === 'fit' && [g.from, g.to].includes(w.ships[q].at)); x.stand('me', g.by, -2, 'you tried to slip through'); if (s && w.ships[s].at === g.from) { face(w, my, x, { ship: s, f: g.by, n: 1 }, g.from, { foe: true }); return { ok: true, said: 'They saw you.' }; } return { ok: true, days: 2, said: 'They saw you and sent you back.' }; } return { ok: false, why: 'Not here.' };
    },
    settle(w, my, x) { const n = settle(w, my, x, 1); return n ? { ok: true, credits: -n } : { ok: false, why: 'You have no money or no debt.' }; },
    wait(w, my, x, { days = 1 }) { if (my.meet || !mine(w)?.at) return { ok: false, why: 'Not here.' }; return { ok: true, days: clip(Math.round(days), 1, 90) }; },
    repair(w, my, x) { const s = mine(w); if (my.meet) return FIRST; if (!s?.at || !welcome(w, s.at)) return { ok: false, why: 'Nobody repairs your ship here.' }; if (s.wear <= missing(s) + 1e-9 && s.crew >= full(s)) return { ok: false, why: s.gone?.length ? 'Parts are missing. Only a refit puts them back.' : 'Your ship is whole.' }; const c = fixed(w); if ((w.money.me || 0) < c.credits) return { ok: false, why: `The yard asks for ${c.credits} credits.` }; if (!x.use(s.at, 'parts', mass(s) * 100 * Math.max(0, s.wear - missing(s)), 'repair')) return { ok: false, why: 'The yard has no machine parts now.' }; x.pay('me', w.places[s.at].own, c.credits, 'repair'); x.mend(w.me.ship, Math.max(0, s.wear - missing(s))); x.set(w.me.ship, { crew: Math.max(s.crew, full(s)) }); return { ok: true, days: Math.max(1, c.days) }; },
    // work for the port: slow and safe, so a player without money is never stuck
    work(w, my, x) { const s = mine(w); if (my.meet) return FIRST; if (!s?.at || !welcome(w, s.at)) return { ok: false, why: 'Nobody has work for you here.' }; if (w.places[s.at].own === 'me') return { ok: false, why: 'This is your own place.' }; if (!x.pay(w.places[s.at].own, 'me', WAGE, 'work')) x.pay(null, 'me', WAGE, 'work'); return { ok: true, days: 10, credits: WAGE }; },
    // a watch for a port that trusts the player. Its reports can lead to a ship that is really there: a pirate, or a small ship of an enemy fleet that is away from home. For that ship the player is an enemy, so a fight is war and no crime. The port pays from its purse and gives the nevenite for the way home
    patrol(w, my, x) {
      const s = mine(w), P = s?.at && w.places[s.at], f = P?.own; if (my.meet) return FIRST; if (!P || !welcome(w, s.at) || !STYLE[f] || f !== w.me.faction && !['trade', 'ally', 'own'].includes(rel(w, 'me', f))) return { ok: false, why: 'Nobody here trusts you with a watch.' }; if (s.state !== 'fit' || s.wear > .5) return { ok: false, why: 'Your ship is not fit for a watch.' };
      const y = P.system, home = w.sys.war?.home || {}, l = Object.keys(w.ships).filter((q) => { const S = w.ships[q]; return S.at && S.state === 'fit' && cls(S) === 0 && S.at !== s.at && (S.own === 'pir' ? !x.ask('pirates', 'rests', { ship: q }) : STYLE[S.own] && rel(w, f, S.own) === 'war' && S.own !== w.me.faction && S.at !== home[S.own]) && hexAt(w, q)?.startsWith(`${y}.`); }).sort();
      if (!x.pay(f, 'me', PATROL.credits, 'patrol')) return { ok: false, why: 'They have no money for a watch now.' }; my.find = null; const t = l.length && x.r() < PATROL.found ? l[Math.floor(x.r() * l.length)] : null; if (!t) return { ok: true, days: PATROL.days, credits: PATROL.credits, said: 'A quiet watch.' };
      const to = hexAt(w, t), q = way(w, { ...s, at: to }, s.at), kg = Math.floor(Math.min(q.no ? 0 : q.kg * 1.1, TANK[cls(s)] - (s.hold.nevenite || 0), P.store.nevenite || 0)); if (kg > 0) x.move(s.at, w.me.ship, 'nevenite', kg); if (!x.go(w.me.ship, w.places[w.ships[t].at] ? w.ships[t].at : to, PATROL.way)) return { ok: true, days: PATROL.days, credits: PATROL.credits, said: 'A quiet watch.' };
      my.hunt = t; my.trip = { to, from: P.hex, toll: false, day0: w.day, due: w.day + PATROL.way, kg: 0, n: 0, stops: [{ at: w.places[w.ships[t].at] ? w.ships[t].at : to, pos: centre(w, to), hex: to, what: 'watch', gate: null, day: w.day + PATROL.way }] }; return { ok: true, days: PATROL.way, credits: PATROL.credits, said: 'Their reports speak of a ship. You fly there.' };
    },
    // ---- a thing in a hex. It is there one time
    search(w, my, x) { const s = mine(w), k = s?.at && hexAt(w, s.at); if (my.meet || !['wreck', 'cache'].includes(my.find)) return { ok: false, why: 'There is nothing to search.' }; const wreck = my.find === 'wreck', g = wreck ? (x.r() < .5 ? 'parts' : 'plate') : ['supplies', 'parts', 'fuel'][Math.floor(x.r() * 3)], kg = Math.floor(Math.min(room(s, g), (wreck ? 9e4 : 5e4) * (.4 + x.r()))), nev = wreck && x.r() < .4 ? Math.floor(Math.min(TANK[cls(s)] - (s.hold.nevenite || 0), 15 + 45 * x.r())) : 0, days = FIND[my.find].days; x.make(w.me.ship, g, kg, 'find'); if (nev > 0) x.make(w.me.ship, 'nevenite', nev, 'find'); const hurt = wreck && x.r() < .2; if (hurt) x.harm(w.me.ship, .05 + .15 * x.r()); x.mark(k, { done: true }); my.find = null; return { ok: true, days, good: g, kg, nev: Math.max(0, nev), said: hurt ? 'Something in it still exploded.' : '' }; },
    mine(w, my, x) { const s = mine(w), k = s?.at && hexAt(w, s.at); if (my.meet || FIND[my.find]?.act !== 'mine') return { ok: false, why: 'There is nothing to mine.' }; if (w.hexes[k]?.done) { my.find = null; return { ok: false, why: 'There is nothing left to mine.' }; } const T = FIND[my.find], kg = Math.floor(Math.min(room(s, T.good), 6e4 * (.5 + x.r()))), nev = Math.floor(Math.min(TANK[cls(s)] - (s.hold.nevenite || 0), (T.nev || 0) * x.r() ** 2)), days = T.days; x.make(w.me.ship, T.good, kg, 'mine'); const [dear, most] = T.trace || [], more = dear ? Math.floor(Math.min(room(s, dear), most * (.5 + .5 * x.r()))) : 0; if (more > 0) x.make(w.me.ship, dear, more, 'mine'); if (nev > 0) x.make(w.me.ship, 'nevenite', nev, 'mine'); x.mark(k, { done: true }); my.find = null; return { ok: true, days, good: T.good, kg, nev: Math.max(0, nev), ...(more > 0 && { dear, more }) }; },
    help(w, my, x) { const s = mine(w), k = s?.at && hexAt(w, s.at); if (my.meet || my.find !== 'signal') return { ok: false, why: 'Nobody calls.' }; x.mark(k, { done: true }); my.find = null; const near = Object.keys(w.ships).filter((q) => w.ships[q].own === 'pir' && w.ships[q].at && w.ships[q].state === 'fit' && apart(hexAt(w, q), k) <= 12)[0]; if (near && x.r() < .45) { face(w, my, x, { ship: near, f: 'pir', n: 1 }, s.at, { trap: true }); return { ok: true, said: 'It was a trap.' }; } const fs = [...new Set(Object.values(w.places).map((p) => p.own).filter((f) => f && f !== 'mma' && rel(w, 'me', f) !== 'war'))], f = fs[Math.floor(x.r() * fs.length)]; if (!f) return { ok: true, days: 1, said: 'Nobody is alive there.' }; const cr = 1500 + Math.floor(3500 * x.r()); if (!x.pay(f, 'me', cr, 'thanks')) x.pay(null, 'me', cr, 'thanks'); x.stand('me', f, 4, 'you saved their people'); x.say('rescued', { who: f, by: 'me', fee: cr }); return { ok: true, days: FIND.signal.days, f, credits: cr, said: 'You found people in a pod and brought them on board.' }; },
    // ---- in front of another ship
    // the player goes for a ship that did nothing. The people in it are no targets: the strong stand their ground, equals fight or run, the weak give up
    attack(w, my, x, { ship } = {}) {
      if (my.meet) return FIRST; const s = mine(w), S = w.ships[ship]; if (!s?.at) return { ok: false, why: 'Not now.' }; if (s.state !== 'fit') return { ok: false, why: 'Your ship cannot fight now.' }; if (!near(w, ship)) return { ok: false, why: 'This ship is not here.' }; if (S.state !== 'fit') return { ok: false, why: 'This ship does not fight any more.' }; if (S.own === 'xft') return { ok: false, why: 'Your crew refuses. Nobody knows how to fight it.' }; if (S.own === w.me.faction) return { ok: false, why: 'Your crew refuses. These are your own people.' };
      my.ran = Object.fromEntries(Object.entries(my.ran || {}).filter(([, d]) => d > w.day)); if (my.ran[ship] || S.own === 'pir' && x.ask('pirates', 'rests', { ship })) return { ok: false, why: 'It keeps away from you now.' }; const q = force(S) / force(s), f = S.own, at = s.at, it = { ship, f, n: 1 };
      if (q > STRONG) { face(w, my, x, it, at, { foe: true, began: true }); return { ok: true, said: 'It is stronger, and it does not run. It turns its guns on you and waits.' }; }
      if (q >= WEAK) { if (x.r() < .5) { my.began = f; x.fight({ ...gather(w, [[w.me.ship], [ship]], at), why: 'attack' }); return { ok: true, said: 'It fights.' }; } my.ran[ship] = w.day + APART; crime(w, x, 'attack', f, at); help(w, my, x, f, at); return { ok: true, said: 'It got away, and it will tell.' }; }
      face(w, my, x, it, at, { foe: false, yields: true }); return { ok: true, said: 'It gives up. Its people wait for what you do.' };
    },
    // who gave up: its load. To let it go: leave
    rob(w, my, x) { const m = my.meet; if (!m?.yields || !w.ships[m.ship]) return { ok: false, why: 'Nobody gives you anything here.' }; const { worth, goods } = plunder(w, x, m.ship, m.at); if (Object.keys(goods).length) x.say('goods.robbed', { ship: w.me.ship, goods, owner: m.f, from: m.ship }); my.meet = null; (my.ran ??= {})[m.ship] = w.day + APART; x.say('met.deed', { what: 'robbed', ship: m.ship, with: m.f, at: hexAt(w, m.at) }); crime(w, x, 'robbery', m.f, m.at, worth); help(w, my, x, m.f, m.at); return { ok: true, worth, said: worth ? 'You took what your ship can carry.' : 'It has nothing that you can use.' }; },
    fight(w, my, x) { const m = my.meet; if (!m) return { ok: false, why: 'Nobody is there.' }; if (!w.ships[m.ship] || w.ships[m.ship].state === 'wreck') { my.meet = null; return { ok: false, why: 'It is gone.' }; } my.began = m.began || m.yields ? m.f : null; x.fight({ ...gather(w, [[w.me.ship], [m.ship]], m.at), why: 'fight' }); return { ok: true }; },
    leave(w, my, x) { const m = my.meet, s = mine(w); if (!m) return { ok: false, why: 'Nobody is there.' }; if (talks(x, m)) return THEIRS; if (!m.foe) { my.meet = null; if (m.yields) { (my.ran ??= {})[m.ship] = w.day + APART; x.say('met.deed', { what: 'spared', ship: m.ship, with: m.f, at: hexAt(w, m.at) }); crime(w, x, 'attack', m.f, m.at); help(w, my, x, m.f, m.at); return { ok: true, said: 'You let it go.' }; } return { ok: true, said: 'You go on.' }; } const kg = Math.round(burn(s) * 10) / 10; if ((s.hold.nevenite || 0) < kg) return { ok: false, why: `An escape needs ${kg} kg of nevenite.` }; x.use(w.me.ship, 'nevenite', kg, 'escape'); if (x.r() < .65 - .1 * m.size) { my.meet = null; return { ok: true, said: 'You got away.' }; } my.began = m.began || m.yields ? m.f : null; x.fight({ ...gather(w, [[w.me.ship], [m.ship]], m.at), why: 'fight' }); return { ok: true, said: 'It was faster.' }; },
    talk(w, my, x) { const m = my.meet; if (!m) return { ok: false, why: 'Nobody is there.' }; if (talks(x, m)) return THEIRS; if (m.yields) return { ok: false, why: 'They gave up. Take the load, or let them go.' }; if (!m.foe) { x.stand('me', m.f, .5, 'a friendly word'); my.meet = null; return { ok: true, said: 'They wish you a quiet way.' }; } if (m.f === 'xft' || m.f === 'mma') return { ok: false, why: 'They do not answer.' }; if (m.asks == null) { m.asks = m.f === 'pir' && x.ask('pirates', 'toll', { ship: m.ship }) || Math.round(clip((w.money.me || 0) * (.1 + .15 * x.r()), 300, 60000)); return { ok: true, said: `They want ${m.asks} credits.` }; } return { ok: false, why: `They want ${m.asks} credits.` }; },
    pay(w, my, x) { const m = my.meet; if (m && talks(x, m)) return THEIRS; if (!m?.asks) return { ok: false, why: 'Nobody asks for money.' }; if (!x.pay('me', m.f, m.asks, 'toll')) return { ok: false, why: 'You do not have that much.' }; my.meet = null; return { ok: true, said: 'They let you pass.' }; },
  },
  view(w, my) {
    const s = mine(w), at = s?.at ?? null, o = { at, credits: w.money.me || 0, faction: w.me.faction, hex: s ? hexAt(w, w.me.ship) : null, space: !!s?.at && !w.places[s.at], find: my.find && { what: my.find, ...FIND[my.find] }, trip: my.trip && { ...my.trip }, gate: my.gate && { ...my.gate, high: my.gate.ok ? my.gate.toll : my.gate.toll || SHUT * 2500 }, owe: Object.values(tolls(w, my)).reduce((a, b) => a + b, 0), meet: null, ship: null, log: my.log, won: my.won, lost: my.lost, standing: Object.fromEntries([...Object.keys(NAMES), 'free'].map((f) => [f, { n: w.standing[f < 'me' ? `${f}|me` : `me|${f}`] || 0, rel: rel(w, 'me', f) }])) };
    if (s) o.ship = { id: w.me.ship, name: nameOf(s), hull: s.hull, size: cls(s), wear: s.wear, crew: s.crew, hold: { ...s.hold }, room: room(s), tank: TANK[cls(s)], burn: burn(s), repair: fixed(w), lack: Math.max(0, full(s) - s.crew), stuck: s.wear >= .95 || (s.hold.nevenite || 0) < burn(s) }; if (at) o.here = { welcome: welcome(w, at), mine: Object.entries(w.ships).filter(([id, q]) => q.own === 'me' && q.at === at && id !== w.me.ship && q.state !== 'wreck').map(([id, q]) => ({ id, name: nameOf(q), state: q.state, hull: q.hull, gone: q.gone || [], hold: { ...q.hold } })), rots: Object.fromEntries(Object.entries(w.ships).filter(([id, q]) => q.state === 'wreck' && q.own !== 'me' && q.at != null && hexAt(w, id) === o.hex).map(([id, q]) => [id, Math.max(0, ROT - (w.day - q.since))])), own: w.places[at]?.own ?? null, ships: Object.entries(w.ships).filter(([id, q]) => q.own !== 'me' && (q.at === at && (w.places[at] || q.own !== 'pir' || q.state === 'wreck') || q.at == null && near(w, id))).sort(([a, p], [b, q]) => wanted(w, b) - wanted(w, a) || (q.at == null) - (p.at == null)).slice(0, 24).map(([id, q]) => ({ id, comes: q.at == null ? q.due - w.day : 0, size: cls(q), hull: q.hull, own: q.own, wreck: q.state === 'wreck', name: nameOf(q) })) };
    if (my.meet) { const q = w.ships[my.meet.ship], prof = q ? enemyProfile(w, my.meet.ship, my.meet.at) : null, sg = q && prof ? strengthSign(s, q, prof) : null; o.meet = { ...my.meet, name: q ? nameOf(q) : 'A ship', hull: q?.hull ?? null, who: NAMES[my.meet.f] || 'Pirates', leaves: burn(s), ...(sg && { sign: sg.sign, signWhy: sg.why, zone: prof.zone }) }; } if (at) o.ways = Object.fromEntries(Object.keys(w.places).filter((p) => p !== at && !w.places[p].tags.includes('state:hidden')).map((p) => { const q = way(w, s, p); return [p, q.no ? { no: q.no } : { hops: q.hops, days: q.days, kg: q.kg, gate: q.gate, danger: q.danger, gates: q.gates?.length || 0, can: q.kg <= (s.hold.nevenite || 0), stops: q.stops.map((k) => k.pos) }]; })); return o;
  },
  fight(w, my, x, setup) {
    const foes = {};
    for (const q of [...(setup.sides[1] || []), ...(setup.late || []).filter((k) => k.team)]) foes[q.id] = enemyProfile(w, q.id, setup.place);
    const meShip = w.ships[setup.sides[0]?.[0]?.id];
    const foeShip = w.ships[setup.sides[1]?.[0]?.id];
    const firstProf = foeShip ? foes[setup.sides[1][0].id] : null;
    const h = hexAt(w, setup.place);
    const start = meShip && foeShip ? startDistance(meShip, foeShip, setup.place, { seed: setup.seed, dust: !!w.hexes?.[h]?.dust }) : null;
    const sign = meShip && foeShip && firstProf ? strengthSign(meShip, foeShip, firstProf) : null;
    setup.danger = { foes, start, sign };
  },
};
