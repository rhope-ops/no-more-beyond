// The player: fly, meet, fight or talk, dock, repair, wait. Pure. The screen calls the acts, and reads view()
import { STYLE, HULLS, NAMES } from './intel-data.js';
import { way, burn, cls, mass } from './game-map.js';
import { rel } from './game-core.js';
// every number is a sample
export const HOLD = [3e5, 3e6, 2e7, 5e7], TANK = [260, 1500, 6000, 9000];  // kg by size of the ship: goods, and nevenite in its own vault
export const REPAIR = { credits: 14000, days: 16 }, SHIP = 'yard:small';                    // for a small ship that is broken completely. The larger sizes cost 4 times more each
export const WAGE = 2500;                                       // credits for 10 days of work with your ship at a port
export const START = { credits: 40000, nevenite: 200 };
const CAP = { yard: 'Second Shift' }, clip = (n, a, b) => Math.max(a, Math.min(b, n));
export const nameOf = (s) => s.name || HULLS[s.hull]?.name || CAP[s.hull.split(':')[0]] || 'A ship';
export const room = (s) => HOLD[cls(s)] - Object.entries(s.hold).reduce((n, [g, kg]) => n + (g === 'nevenite' ? 0 : kg), 0);
export const newShip = (x, at, hull = SHIP) => x.ship({ hull, own: 'me', at, crew: 14, name: 'Second Shift', tags: ['can:fight', 'can:carry'] });
export const welcome = (w, at) => { const own = w.places[at]?.own; return !!own && (own === w.me.faction || !['war', 'cold'].includes(rel(w, 'me', own))); }; // the employer always deals with you
const mine = (w) => w.ships[w.me.ship], fixed = (w) => { const s = mine(w); return { credits: Math.ceil(REPAIR.credits * 4 ** cls(s) * s.wear), days: Math.ceil(REPAIR.days * s.wear) }; };

// who can meet the player near this place: ships of the war that are out there now, and pirates. Never an invented ship
function around(w, x, at) { const out = []; for (const m of x.ask('war', 'fleets', { at }) || []) { const l = m.ships.filter((s) => w.ships[s]?.state === 'fit' && w.ships[s].at === at).sort((a, b) => cls(w.ships[a]) - cls(w.ships[b])); if (l.length) out.push({ ship: l[0], f: m.f, n: l.length }); } for (const s in w.ships) if (w.ships[s].own === 'pir' && w.ships[s].at === at && w.ships[s].state === 'fit') out.push({ ship: s, f: 'pir', n: 1 }); return out; }
function meet(w, my, x, at) { const l = around(w, x, at); if (!l.length) return false; const q = l[Math.floor(x.r() * l.length)], foe = rel(w, 'me', q.f) === 'war', hide = w.places[at].dust * .5; if (x.r() > (foe ? .75 : .3) - hide) return false; my.meet = { ship: q.ship, f: q.f, n: q.n, foe, at, size: cls(w.ships[q.ship]) }; x.say('meet', { ship: q.ship, at }); x.stop('meet'); return true; }

export default {
  id: 'me', v: 1, up: {}, after: ['map', 'war', 'pirates'], every: 1,
  start(w, x) { const f = w.me.faction, H = Object.keys(w.places).find((p) => w.places[p].kind === 'capital' && w.places[p].own === f) || Object.keys(w.places).find((p) => w.places[p].own), s = newShip(x, H); x.make(s, 'nevenite', START.nevenite, 'first tank'); x.pay(null, 'me', START.credits, 'first money'); x.set('me', { ship: s }); for (const g of [...new Set(Object.values(w.places).map((p) => p.own).filter(Boolean))]) x.stand('me', g, g === f ? 40 : g === 'mma' ? -80 : clip((w.standing[f < g ? `${f}|${g}` : `${g}|${f}`] || 0) * .4, -30, 20), 'your employer'); x.stand('me', 'xft', -60, 'nobody knows why'); x.stand('me', 'pir', -80, 'robbers'); return { trip: null, meet: null, log: [], won: 0, lost: 0 }; },
  step(w, my, x) { const t = my.trip, s = mine(w); if (!t || !s || s.at) return; const q = t.stops.find((k) => k.day === w.day); if (q && q.what === 'hop' && !my.meet) meet(w, my, x, q.near); },
  on: {
    arrive(w, my, x, e) { if (e.ship !== w.me.ship) return; my.trip = null; x.say('dock', { ship: e.ship, at: e.at }); if (!meet(w, my, x, e.at)) x.stop('arrive'); },
    'fight.end'(w, my, x, e) {
      if (!e.mine) return; const s = e.sides[0][0], foe = e.sides[1][0], F = w.ships[foe]; my.meet = null; const f = F?.own; my.log.unshift({ day: w.day, won: e.won, foe: F ? nameOf(F) : 'A ship', f: f ?? null, at: e.place }); my.log.length = Math.min(my.log.length, 20);
      if (f && f !== 'me') { x.stand('me', f, e.won === 0 ? -8 : -3, 'you fought them'); for (const g of Object.keys(STYLE)) if (g !== f && g !== 'xft' && rel(w, f, g) === 'war' && e.won === 0) x.stand('me', g, 3, 'the enemy of an enemy'); if (f === 'pir' && e.won === 0) for (const g of Object.keys(STYLE)) if (g !== 'mma' && g !== 'xft') x.stand('me', g, 1.5, 'the roads are safer'); }
      if (e.won === 0) my.won++; else if (e.lost.includes(s)) my.lost++;
      if (e.won === 0 && e.lost.includes(foe) && w.ships[s].state !== 'wreck') { const n = Math.min(room(w.ships[s]), 2e4 * 3 ** cls(F)); if (n > 0) x.make(s, 'parts', n, 'wreck'); x.pay(null, 'me', 2500 * 3 ** cls(F), 'prize'); } },
    'ship.lost'(w, my, x, e) { if (e.ship !== w.me.ship) return; my.trip = null; my.meet = null; x.set('me', { ship: null }); x.say('call', { who: 'me', at: e.at }); x.stop('lost'); },
  },
  acts: {
    go(w, my, x, { to }) { const s = mine(w); if (!s) return { ok: false, why: 'You have no ship.' }; if (my.meet) return { ok: false, why: 'First answer the ship in front of you.' }; const q = way(w, s, to); if (q.no) return { ok: false, why: q.no }; if ((s.hold.nevenite || 0) < q.kg) return { ok: false, why: `The jumps need ${q.kg} kg of nevenite. You have ${Math.floor(s.hold.nevenite || 0)} kg.` }; x.use(w.me.ship, 'nevenite', q.kg, 'jump'); x.go(w.me.ship, to, q.days); my.trip = { to, from: s.from, day0: w.day, due: w.day + q.days, kg: q.kg, stops: q.stops.map((k) => ({ ...k, day: w.day + k.day })) }; return { ok: true, days: q.days }; },
    on(w, my) { if (my.meet) return { ok: false, why: 'First answer the ship in front of you.' }; return my.trip ? { ok: true, days: my.trip.due - w.day } : { ok: false, why: 'You are not on your way.' }; },
    wait(w, my, x, { days = 1 }) { if (my.meet || my.trip) return { ok: false, why: 'Not here.' }; return { ok: true, days: clip(Math.round(days), 1, 90) }; },
    repair(w, my, x) { const s = mine(w); if (!s?.at || !welcome(w, s.at)) return { ok: false, why: 'Nobody repairs your ship here.' }; if (!s.wear) return { ok: false, why: 'Your ship is whole.' }; const c = fixed(w); if ((w.money.me || 0) < c.credits) return { ok: false, why: `The yard asks for ${c.credits} credits.` }; if (!x.use(s.at, 'parts', mass(s) * 100 * s.wear, 'repair')) return { ok: false, why: 'The yard has no machine parts now.' }; x.pay('me', w.places[s.at].own, c.credits, 'repair'); x.mend(w.me.ship, 1); return { ok: true, days: c.days }; },
    // work for the port: slow and safe, so a player without money is never stuck
    work(w, my, x) { const s = mine(w); if (!s?.at || !welcome(w, s.at)) return { ok: false, why: 'Nobody has work for you here.' }; if (!x.pay(w.places[s.at].own, 'me', WAGE, 'work')) x.pay(null, 'me', WAGE, 'work'); return { ok: true, days: 10, credits: WAGE }; },
    // ---- in front of another ship
    fight(w, my, x) { const m = my.meet; if (!m) return { ok: false, why: 'Nobody is there.' }; if (!w.ships[m.ship] || w.ships[m.ship].state === 'wreck') { my.meet = null; return { ok: false, why: 'It is gone.' }; } x.fight({ sides: [[w.me.ship], [m.ship]], place: m.at, why: 'fight' }); return { ok: true }; },
    leave(w, my, x) { const m = my.meet, s = mine(w); if (!m) return { ok: false, why: 'Nobody is there.' }; if (!m.foe) { my.meet = null; return { ok: true, said: 'You go on.' }; } const kg = Math.round(burn(s) * 10) / 10; if ((s.hold.nevenite || 0) < kg) return { ok: false, why: `An escape needs ${kg} kg of nevenite.` }; x.use(w.me.ship, 'nevenite', kg, 'escape'); if (x.r() < .65 - .1 * m.size) { my.meet = null; return { ok: true, said: 'You got away.' }; } x.fight({ sides: [[w.me.ship], [m.ship]], place: m.at, why: 'fight' }); return { ok: true, said: 'It was faster.' }; },
    talk(w, my, x) { const m = my.meet; if (!m) return { ok: false, why: 'Nobody is there.' }; if (!m.foe) { x.stand('me', m.f, .5, 'a friendly word'); my.meet = null; return { ok: true, said: 'They wish you a quiet way.' }; } if (m.f === 'xft' || m.f === 'mma') return { ok: false, why: 'They do not answer.' }; if (m.asks == null) { m.asks = Math.round(clip((w.money.me || 0) * (.1 + .15 * x.r()), 300, 60000)); return { ok: true, said: `They want ${m.asks} credits.` }; } return { ok: false, why: `They want ${m.asks} credits.` }; },
    pay(w, my, x) { const m = my.meet; if (!m?.asks) return { ok: false, why: 'Nobody asks for money.' }; if (!x.pay('me', m.f, m.asks, 'toll')) return { ok: false, why: 'You do not have that much.' }; my.meet = null; return { ok: true, said: 'They let you pass.' }; },
  },
  view(w, my) {
    const s = mine(w), at = s?.at ?? null, o = { at, credits: w.money.me || 0, faction: w.me.faction, trip: my.trip && { ...my.trip }, meet: null, ship: null, log: my.log, won: my.won, lost: my.lost, standing: Object.fromEntries(Object.keys(NAMES).map((f) => [f, { n: w.standing[f < 'me' ? `${f}|me` : `me|${f}`] || 0, rel: rel(w, 'me', f) }])) };
    if (s) o.ship = { id: w.me.ship, name: nameOf(s), hull: s.hull, size: cls(s), wear: s.wear, crew: s.crew, hold: { ...s.hold }, room: room(s), tank: TANK[cls(s)], burn: burn(s), repair: fixed(w) }; if (at) o.here = { welcome: welcome(w, at), own: w.places[at].own, ships: Object.values(w.ships).filter((q) => q.at === at && q.own !== 'me').slice(0, 24).map((q) => ({ hull: q.hull, own: q.own, wreck: q.state === 'wreck', name: nameOf(q) })) };
    if (my.meet) { const q = w.ships[my.meet.ship]; o.meet = { ...my.meet, name: q ? nameOf(q) : 'A ship', hull: q?.hull ?? null, who: NAMES[my.meet.f] || 'Pirates', leaves: burn(s) }; } if (at) o.ways = Object.fromEntries(Object.keys(w.places).filter((p) => p !== at).map((p) => { const q = way(w, s, p); return [p, q.no ? { no: q.no } : { hops: q.hops, days: q.days, kg: q.kg, gate: q.gate, danger: q.danger, can: q.kg <= (s.hold.nevenite || 0), stops: q.stops.map((k) => k.pos) }]; })); return o;
  },
};
