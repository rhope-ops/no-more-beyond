// The Demiurges in the one world (contract: docs/tasks/westerlund-world.md). Ruins are places, a piece is a module of a ship, the mind is a person. No drawing.
// Not here: who knows about it and who hunts for it (the hunt), and the search for the home world (the run). They hear the events: demi.found { place }, demi.taken { ship, id, place }, demi.used { ship, id }, demi.woke { person, ship, place }, demi.gone { id, why }
// A ruin that nobody has found is not a place of the world yet: it is only in `hidden`, so no list, quest or map can name it.
// The mind has one way in: the quest 'asleep-in-the-wall' (quests-demi.js). Its quest.done must carry { reward: { crew: 'demi-mind' } }, as play() gives it.
// my: { hidden: [{ spec, piece }], ruins: { place: { piece, study } }, tries, piece: { id, ship, rest } | null, mind: { person, ship } | null, woken }
import { TECH, KEEPER, RULE } from './demi-lore.js';
import { ruin } from './demi-form.js';
import { PARTS } from './parts.js';

export const SEARCH = 6, STUDY = 4, DEEP = 5, REST = 10; // samples: days of a search, days of a study, studies until a crew knows all, days until a piece works again
const tech = (id) => TECH.find((t) => t.id === id), mod = (id) => `demi-${id}`, no = (why) => ({ ok: false, why }), here = (w) => w.ships[w.me.ship]?.at ?? null;
// what a piece does to the ship data of battle.js, only with fields that a fight reads. The others work outside a fight, or not yet (NOT_YET)
const more = (ship, kind, field, add) => { const q = ship.parts.find((p) => p.kind === kind && p.share > 0 && PARTS[p.part]?.[field]); if (q) q.share += add(PARTS[q.part][field], q.share); return !!q; };
export const IN_FIGHT = {
  lee: (s) => more(s, 'shield', 'store', (store, share) => Math.min(tech('lee').part.store / store, share)),        // at most two times the shield that the ship has
  weight: (s) => { if (!(s.tonnes > 0)) return false; s.doors ??= (s.tonnes / 60000) ** (2 / 3); s.tonnes /= 2; return true; }, // half of the mass, and the ship is not smaller
  // no heat of its own: a fight takes one waste for all reactors, so the radiators throw away what it would add
  spring: (s) => { const T = PARTS[s.parts.find((p) => p.kind === 'reactor' && p.share > 0)?.part], out = tech('spring').part.out; if (!T?.out || !more(s, 'reactor', 'out', (o) => out / o)) return false; more(s, 'radiator', 'shed', (shed) => out * T.heat / T.out / shed); return true; },
};
export const OUTSIDE = ['door', 'mend'], NOT_YET = TECH.map((t) => t.id).filter((id) => !IN_FIGHT[id] && !OUTSIDE.includes(id));

const systemOf = (w, at) => w.places[at]?.system ?? (typeof at === 'string' && at.includes('.') ? at.split('.')[0] : null); // at: a place, or a hex 'y1.b3:4,-2' (game-hex.js)
const lose = (w, my, x, what, why) => { if (what === 'piece' && my.piece) { const { id } = my.piece; my.piece = null; x.say('demi.gone', { id, why }); return true; } if (what === 'mind' && my.mind) { x.gone(my.mind.person, why); my.mind = null; x.say('demi.gone', { id: KEEPER.id, why }); return true; } return false; };
// the piece and the mind stay with their ship: a ship that is gone, a wreck or not yours any more has them, not you
const mine = (w, q) => !!q && w.ships[q.ship]?.own === 'me' && w.ships[q.ship].state !== 'wreck';
const check = (w, my, x) => { for (const what of ['piece', 'mind']) if (my[what] && !mine(w, my[what])) lose(w, my, x, what, 'the ship is not yours any more'); if (my.piece && !w.ships[my.piece.ship].mods.includes(mod(my.piece.id))) lose(w, my, x, 'piece', 'it was taken off the ship'); if (my.mind && !w.people[my.mind.person]) my.mind = null; };
const act = (f) => (w, my, x, q = {}) => { check(w, my, x); return f(w, my, x, q); };

export default { id: 'demis', v: 1, up: {}, after: ['map', 'me'], every: 1,
  start(w, x) {
    // a ruin lies near a place that people know, and nobody has looked there: the first two in the system where the run starts, the third one anywhere
    const my = { hidden: [], ruins: {}, tries: 0, piece: null, mind: null, woken: false }, n = 2 + (x.r() < .5), ids = TECH.map((t) => t.id), all = Object.keys(w.places), home = systemOf(w, w.me.at ?? here(w)), in1 = all.filter((id) => systemOf(w, id) === home), pick = (l) => l[Math.floor(x.r() * l.length)];
    if (!all.length) return my;
    for (let i = 0; i < n; i++) { const seed = Math.floor(x.r() * 1e6), it = ruin(seed, i ? {} : { state: 'dormant' }); my.hidden.push({ spec: { name: it.name, kind: 'ruin', near: pick(i < 2 && in1.length ? in1 : all), own: null, tags: it.tags, seed }, piece: i < 2 ? ids.splice(Math.floor(x.r() * ids.length), 1)[0] : null }); }
    return my; },
  step(w, my, x) {
    if (my.piece?.rest > 0) my.piece.rest--;
    check(w, my, x); },
  on: {
    'quest.done'(w, my, x, e) { if (e.reward?.crew !== KEEPER.id || my.woken || w.ships[w.me.ship]?.own !== 'me') return; const ship = w.me.ship, p = x.person({ name: KEEPER.name, kind: KEEPER.id, job: 'station', at: ship, own: 'me' }); if (!p) return; my.woken = true; my.mind = { person: p, ship }; x.say('demi.woke', { person: p, ship, place: here(w) }); },
    'ship.lost'(w, my, x, e) { if (my.piece?.ship === e.ship) lose(w, my, x, 'piece', 'it broke with the ship'); if (my.mind?.ship === e.ship) lose(w, my, x, 'mind', 'it was on the ship'); },
    'place.lost'(w, my, x, e) { delete my.ruins[e.place]; },
  },
  acts: {
    // looks for a ruin from the place where the ship is. Each search without a result makes the next one better
    search: act((w, my, x) => { if (!here(w)) return no('Your ship must be at a place.'); const y = systemOf(w, here(w)), near = my.hidden.filter((h) => systemOf(w, h.spec.near) === y); if (!near.length) return no('No instrument shows anything more in this system.'); my.tries++; if (x.r() < .2 + .1 * my.tries) { const i = my.hidden.indexOf(near[Math.floor(x.r() * near.length)]), id = x.place(my.hidden[i].spec); if (id) { my.ruins[id] = { piece: my.hidden[i].piece, study: 0 }; my.hidden.splice(i, 1); my.tries = 0; x.say('demi.found', { place: id }); } } return { ok: true, days: SEARCH }; }),
    study: act((w, my, x) => { const R = my.ruins[here(w)]; if (!R) return no('There is no ruin here.'); if (R.study >= DEEP) return no('You know all that a crew can learn here.'); R.study++; return { ok: true, days: STUDY }; }),
    take: act((w, my, x) => { const at = here(w), R = my.ruins[at], s = w.ships[w.me.ship]; if (!R?.study) return no('Study the ruin first.'); if (!R.piece) return no('There is no piece that comes loose.'); if (my.piece || s?.mods?.some((m) => typeof m === 'string' && m.startsWith('demi-'))) return no(`A ship carries only ${RULE.most === 1 ? 'one' : RULE.most} piece.`); if (!x.fit(w.me.ship, [...s.mods, mod(R.piece)])) return no('It does not fit on this ship.'); my.piece = { id: R.piece, ship: w.me.ship, rest: 0 }; R.piece = null; x.say('demi.taken', { ship: w.me.ship, id: my.piece.id, place: at }); return { ok: true, days: 1 }; }),
    drop: act((w, my, x, q) => { if (q.what === 'piece' && my.piece && !x.fit(my.piece.ship, w.ships[my.piece.ship].mods.filter((m) => m !== mod(my.piece.id)))) return no('It does not come off here.'); return lose(w, my, x, q.what, q.why || 'you let it go') ? { ok: true } : no('You do not have it.'); }),
    // door: a jump without nevenite, one time in ten days, and sometimes to another place. mend: one damage is as it was
    use: act((w, my, x, q) => { const p = my.piece; if (!p) return no('You have no piece.'); if (p.ship !== w.me.ship) return no('The piece is on another ship.'); if (p.rest > 0) return no(`It stays shut for ${p.rest} days.`); if (!OUTSIDE.includes(p.id)) return no('It does nothing that you can order.');
      if (p.id === 'mend') { if (!(w.ships[p.ship]?.wear > 0) || !x.mend(p.ship, .25)) return no('Nothing on the ship is damaged.'); }
      else { if (!w.places[q.to] || q.to === here(w)) return no('Name another place.'); const l = Object.keys(w.places).filter((id) => id !== here(w)), to = x.r() < RULE.chance ? l[Math.floor(x.r() * l.length)] : q.to; if (!x.go(p.ship, to, 1)) return no('The door does not open here.'); }
      p.rest = REST; x.say('demi.used', { ship: p.ship, id: p.id }); return { ok: true, days: 1 }; }),
  },
  // open: the sleeper is still to be found, so its quest can be offered
  asks: { holds: (w, my) => { const p = mine(w, my.piece) ? my.piece : null, m = mine(w, my.mind) ? my.mind : null; return { piece: p?.id ?? null, mind: !!m, ship: p?.ship ?? m?.ship ?? null }; }, ruins: (w, my) => Object.keys(my.ruins), open: (w, my) => !my.woken },
  fight(w, my, x, setup) { for (const side of setup.sides) for (const { id, ship } of side) {
    if (mine(w, my.piece) && my.piece.ship === id && IN_FIGHT[my.piece.id]?.(ship)) x.say('demi.used', { ship: id, id: my.piece.id });
    // the station where the mind stands needs nobody else: the reactor
    if (mine(w, my.mind) && my.mind.ship === id) { const q = ship.parts.find((p) => p.kind === 'reactor' && p.share > 0); if (q) q.run = 'ai'; } } },
  view: (w, my) => ({ ruins: Object.entries(my.ruins).map(([place, R]) => ({ place, study: R.study, of: DEEP, piece: R.study > 0 && !!R.piece })), piece: mine(w, my.piece) ? { ...my.piece, name: tech(my.piece.id).name, strength: tech(my.piece.id).strength, price: tech(my.piece.id).price, risk: tech(my.piece.id).risk, works: !NOT_YET.includes(my.piece.id) } : null, mind: mine(w, my.mind) }) };
