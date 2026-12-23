// The Demiurges in the one world (contract: docs/tasks/westerlund-world.md). Ruins are places, a piece is a module of a ship, the mind is a person. No drawing.
// Not here: who knows about it and who hunts for it (the hunt), and the search for the home world (the run). They hear the events: demi.found { place }, demi.taken { ship, id, place }, demi.used { ship, id }, demi.woke { person, ship, place }, demi.gone { id, why }
// my: { ruins: { place: { piece, mind, seen, study } }, tries, piece: { id, ship, rest } | null, mind: { person, ship } | null, woken }
import { TECH, KEEPER, RULE } from './demi-lore.js';
import { work, workTags } from './demi-form.js';
import { PARTS } from './parts.js';

export const SEARCH = 6, STUDY = 4, DEEP = 5, REST = 10; // samples: days of a search, days of a study, studies before the mind wakes, days until a piece works again
const tech = (id) => TECH.find((t) => t.id === id), mod = (id) => `demi-${id}`, no = (why) => ({ ok: false, why }), here = (w) => w.ships[w.me.ship]?.at ?? null;
// what a piece does to the ship data of battle.js, only with fields that a fight reads. The others work outside a fight, or not yet (NOT_YET)
const more = (ship, kind, field, add) => { const q = ship.parts.find((p) => p.kind === kind && p.share > 0 && PARTS[p.part]?.[field]); if (q) q.share += add(PARTS[q.part][field], q.share); return !!q; };
export const IN_FIGHT = {
  lee: (s) => more(s, 'shield', 'store', (store, share) => Math.min(tech('lee').part.store / store, share)),        // at most two times the shield that the ship has
  weight: (s) => s.parts.filter((p) => p.kind === 'drive' && p.share > 0).map((p) => { p.share *= 2; }).length > 0,   // half of the mass while it burns: the same drive pushes twice as hard
  spring: (s) => more(s, 'reactor', 'out', (out) => tech('spring').part.out / out),
};
export const OUTSIDE = ['door', 'mend'], NOT_YET = TECH.map((t) => t.id).filter((id) => !IN_FIGHT[id] && !OUTSIDE.includes(id));

const lose = (w, my, x, what, why) => { if (what === 'piece' && my.piece) { const { id } = my.piece; my.piece = null; x.say('demi.gone', { id, why }); return true; } if (what === 'mind' && my.mind) { x.gone(my.mind.person, why); my.mind = null; x.say('demi.gone', { id: KEEPER.id, why }); return true; } return false; };
const find = (w, my, x, id) => { const R = my.ruins[id]; if (!R || R.seen) return false; R.seen = true; x.say('demi.found', { place: id }); return true; };

export default { id: 'demis', v: 1, up: {}, after: [], every: 1,
  start(w, x) {
    const far = Math.max(1, ...Object.values(w.places).map((p) => Math.hypot(...p.pos))), my = { ruins: {}, tries: 0, piece: null, mind: null, woken: false }, n = 2 + (x.r() < .5), ids = TECH.map((t) => t.id);
    for (let i = 0; i < n; i++) { const seed = Math.floor(x.r() * 1e6), a = x.r() * 6.2832, d = far * (.4 + 1.1 * x.r()), it = work(seed, { state: i ? undefined : 'half' }), id = x.place({ name: it.name, kind: 'ruin', pos: [Math.round(Math.cos(a) * d), Math.round((x.r() - .5) * .1 * d), Math.round(Math.sin(a) * d)], own: null, store: {}, tags: [...workTags(it), 'state:hidden'], seed }); if (!id) continue;
      my.ruins[id] = { piece: i < 2 ? ids.splice(Math.floor(x.r() * ids.length), 1)[0] : null, mind: i === n - 1, seen: false, study: 0 }; }
    return my; },
  step(w, my, x) {
    if (my.piece?.rest > 0) my.piece.rest--;
    // it moves with its ship: a sold or lost ship takes the piece with it
    if (my.piece && !w.ships[my.piece.ship]) lose(w, my, x, 'piece', 'the ship is gone'); if (my.mind && !w.people[my.mind.person]) my.mind = null; },
  on: {
    arrive(w, my, x, e) { if (e.ship === w.me.ship) find(w, my, x, e.to ?? e.at); },
    'ship.lost'(w, my, x, e) { if (my.piece?.ship === e.ship) lose(w, my, x, 'piece', 'it broke with the ship'); if (my.mind?.ship === e.ship) lose(w, my, x, 'mind', 'it was on the ship'); },
    'place.lost'(w, my, x, e) { delete my.ruins[e.place]; },
  },
  acts: {
    // looks for a ruin from the place where the ship is. Each search without a result makes the next one better
    search(w, my, x) { if (!here(w)) return no('Your ship must be at a place.'); const hid = Object.keys(my.ruins).filter((id) => !my.ruins[id].seen); if (!hid.length) return no('No instrument shows anything more in this system.'); my.tries++; if (x.r() < .2 + .1 * my.tries) { find(w, my, x, hid[Math.floor(x.r() * hid.length)]); my.tries = 0; } return { ok: true, days: SEARCH }; },
    study(w, my, x) { const R = my.ruins[here(w)]; if (!R?.seen) return no('There is no ruin here.'); if (R.study >= DEEP) return no('You know all that a crew can learn here.'); R.study++; return { ok: true, days: STUDY }; },
    take(w, my, x) { const at = here(w), R = my.ruins[at], s = w.ships[w.me.ship]; if (!R?.seen || !R.study) return no('Study the ruin first.'); if (!R.piece) return no('There is no piece that comes loose.'); if (my.piece) return no(`A ship carries only ${RULE.most === 1 ? 'one' : RULE.most} piece.`); if (!x.fit(s.id ?? w.me.ship, [...s.mods, mod(R.piece)])) return no('It does not fit on this ship.'); my.piece = { id: R.piece, ship: w.me.ship, rest: 0 }; R.piece = null; x.say('demi.taken', { ship: w.me.ship, id: my.piece.id, place: at }); return { ok: true, days: 1 }; },
    wake(w, my, x) { const at = here(w), R = my.ruins[at]; if (!R?.seen || R.study < DEEP) return no('You do not know this ruin well enough.'); if (!R.mind || my.woken) return no('Nothing sleeps here.'); const p = x.person({ name: KEEPER.name, kind: KEEPER.id, job: 'station', at: w.me.ship, own: 'me' }); if (!p) return no('It does not wake.'); R.mind = false; my.woken = true; my.mind = { person: p, ship: w.me.ship }; x.say('demi.woke', { person: p, ship: w.me.ship, place: at }); return { ok: true, days: 1 }; },
    drop(w, my, x, q = {}) { const s = my.piece && w.ships[my.piece.ship]; if (q.what === 'piece' && s) x.fit(my.piece.ship, s.mods.filter((m) => m !== mod(my.piece.id))); return lose(w, my, x, q.what, q.why || 'you let it go') ? { ok: true } : no('You do not have it.'); },
    // door: a jump without nevenite, one time in ten days, and sometimes to another place. mend: one damage is as it was
    use(w, my, x, q = {}) { const p = my.piece; if (!p) return no('You have no piece.'); if (p.ship !== w.me.ship) return no('The piece is on another ship.'); if (p.rest > 0) return no(`It stays shut for ${p.rest} days.`); if (!OUTSIDE.includes(p.id)) return no('It does nothing that you can order.');
      if (p.id === 'mend') { if (!x.mend(p.ship, .25)) return no('Nothing on the ship is damaged.'); }
      else { if (!w.places[q.to] || q.to === here(w)) return no('Name another place.'); if (my.ruins[q.to] && !my.ruins[q.to].seen) return no('Name another place.'); const l = Object.keys(w.places).filter((id) => id !== here(w) && (!my.ruins[id] || my.ruins[id].seen)), to = x.r() < RULE.chance ? l[Math.floor(x.r() * l.length)] : q.to; if (!x.go(p.ship, to, 1)) return no('The door does not open here.'); }
      p.rest = REST; x.say('demi.used', { ship: p.ship, id: p.id }); return { ok: true, days: 1 }; },
  },
  asks: { holds: (w, my) => ({ piece: my.piece?.id ?? null, mind: !!my.mind, ship: my.piece?.ship ?? my.mind?.ship ?? null }), ruins: (w, my) => Object.keys(my.ruins).filter((id) => my.ruins[id].seen) },
  fight(w, my, x, setup) { for (const side of setup.sides) for (const { id, ship } of side) {
    if (my.piece?.ship === id && IN_FIGHT[my.piece.id]?.(ship)) x.say('demi.used', { ship: id, id: my.piece.id });
    // the station where the mind stands needs nobody else: the reactor
    if (my.mind?.ship === id) { const q = ship.parts.find((p) => p.kind === 'reactor' && p.share > 0); if (q) q.run = 'ai'; } } },
  view: (w, my) => ({ ruins: Object.entries(my.ruins).filter(([, R]) => R.seen).map(([place, R]) => ({ place, study: R.study, of: DEEP, piece: R.study > 0 && !!R.piece, sleeper: R.study >= DEEP && R.mind })), piece: my.piece && { ...my.piece, name: tech(my.piece.id).name, strength: tech(my.piece.id).strength, price: tech(my.piece.id).price, risk: tech(my.piece.id).risk, works: !NOT_YET.includes(my.piece.id) }, mind: !!my.mind }) };
