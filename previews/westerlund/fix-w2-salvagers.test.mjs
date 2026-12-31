// W2 (docs/tasks/westerlund-takeover.md): salvage ships of the factions bring their plate home, go again, and a new one is not free. Run: node --test fix-w2-salvagers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { space } from './space.js';
const calm = (g) => { if (g.w.fight) g.auto(); g.w.sys.me.meet = null; g.w.sys.pirates.talk = null; if (g.w.sys.life?.ask) g.w.sys.life.ask = null; };
test('salvage ships: plate comes home into the stock of the faction, the same ship goes again, and a new ship costs plate and credits', () => {
  let again = 0, homeKg = 0, made = 0; for (const seed of [1, 2]) {
    const g = create({ seed }), w = g.w, T = g.tools.get('salvage') || g.x('salvage'), books = {}, born = {}, cut = {}, home = {}, robbed = {}, trips = {}, maker = {}, taken = new Set() /* pirates sell the load of a ship that they took: it is not a ship of the faction any more */; const { make, move, ship, use, pay } = T; let plate = 0, credits = 0;
    T.make = (at, good, kg, why) => { const ok = make(at, good, kg, why); if (ok && why === 'wreck' && w.ships[at]?.own !== 'me') { cut[at] = (cut[at] || 0) + kg; maker[at] ??= w.ships[at].own; } return ok; };
    T.move = (a, b, good, kg) => { const own = w.ships[a]?.own, was = w.places[b]?.store[good] || 0, ok = move(a, b, good, kg); if (ok && cut[a] && w.places[b]) { assert.equal(w.places[b].own, own, 'it is the port of the own faction'); assert.ok(w.places[b].store[good] >= was + kg - 1e-3); if (good === 'plate') { home[a] = (home[a] || 0) + kg; trips[a] = (trips[a] || 0) + 1; } } return ok; };
    const P = g.tools.get('pirates') || g.x('pirates'), rob = P.move; P.move = (a, b, good, kg) => { const ok = rob(a, b, good, kg); if (ok && good === 'plate' && cut[a]) robbed[a] = (robbed[a] || 0) + kg; return ok; }; // pirates can rob it on its way, and it flies on
    T.use = (at, good, kg, why) => { const ok = use(at, good, kg, why); if (ok && w.places[at] && good === 'plate') plate += kg; return ok; }; T.pay = (a, b, cr, why) => { const ok = pay(a, b, cr, why); if (ok && a !== 'me') credits += cr; return ok; };
    T.ship = (o) => { const s = ship(o); if (o.tags?.includes('role:salvage')) { made++; assert.ok(plate >= 1e6 && credits > 0, `seed ${seed}, day ${w.day}: the ship was free`); plate = 0; credits = 0; for (const d of (born[o.own] ??= [])) assert.ok(w.day - d >= 60, `${o.own}: day ${d} and day ${w.day}`); born[o.own].push(w.day); } return s; };
    for (let d = 0; d < 500; d++) { g.day(); calm(g); for (const id in cut) if (w.ships[id]) { if (w.ships[id].own !== maker[id]) taken.add(id); const on = w.ships[id].hold.plate || 0; assert.ok(on <= space(w.ships[id]).t * 1000 + 1); } }
    for (const id in cut) if (w.ships[id]?.state === 'fit' && !taken.has(id)) { books[id] = (home[id] || 0) + (robbed[id] || 0) + (w.ships[id].hold.plate || 0); assert.ok(Math.abs(books[id] - cut[id]) < 1 + cut[id] * 1e-6, `seed ${seed} ${id}: cut ${cut[id]}, home, robbed and on board ${books[id]}`); } homeKg += Object.values(home).reduce((a, b) => a + b, 0); again += Object.values(trips).filter((n) => n > 1).length; assert.ok(g.balance() < 1e-9);
  } assert.ok(made > 5, `${made}`); assert.ok(homeKg > 1e6, `home ${homeKg}`); assert.ok(again > 1, `${again} ships went twice`);
});
test('Wrecks page: a wreck that the player looked at is on the page, also where a battle left many', () => {
  const g = create({ seed: 2 }); g.days(1); const w = g.w, x = g.x('test'); for (let i = 0; i < 12; i++) { x.lose(x.ship({ hull: 'exu-P-role1', own: 'exu', at: w.me.at, crew: 0 }), 'test'); g.drain(); w.sys.me.meet = null; }
  const s = Object.keys(w.ships).filter((q) => w.ships[q].state === 'wreck' && w.ships[q].at === w.me.at).at(-1); g.act('salvage', 'survey', { ship: s }); assert.ok(g.view().salvage.here.some((q) => q.id === s), 'the known wreck is not on the page');
});
