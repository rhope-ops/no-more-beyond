// W7 (docs/tasks/westerlund-takeover.md): hide, fly around, fly on: each is the best choice in a part of the cases, by a price that the player sees. Run: node --test fix-w7-hide.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { hexAt } from './game-hex.js';
import { asked } from './game-panels.js';
import * as life from './game-life.js';
// a pirate at d hexes from the player, through the real question of the game
function ask(d, hunts, seed = 1) { const g = create({ seed }), w = g.w, my = w.sys.life, start = w.places[w.me.at].hex, [f, c] = start.split(':'), [a, b] = c.split(',').map(Number), P = Object.keys(w.ships).find((s) => w.ships[s].own === 'pir' && w.ships[s].state === 'fit'); w.ships[w.me.ship].at = w.me.at = start; Object.assign(w.ships[P], { at: `${f}:${a + d},${b}`, to: null, due: null, from: null }); w.sys.me.meet = null; my.ask = null; my.heard = {}; if (hunts) my.prey = { hex: start, until: 99, worth: 1 }; g.x('test').say('contact.now', { hex: start }); g.drain(); return { g, w, my, q: my.ask, start }; }
test('hide, round, on: in 342 cases each is the cheapest in 20 to 60 of 100', async () => {
  const { table, prices, CASES } = await import('./hide-grid.mjs'); assert.equal(CASES.length, 342); for (const cr of [20000, 30000, 40000, 60000, 100000, 200000]) { const T = table(prices(cr)); for (const k in T) assert.ok(T[k] >= .2 && T[k] <= .6, `${cr} credits: ${JSON.stringify(T)}`); }
});
test('hide, round, on: with a find near the way each is still the cheapest in at least 10 of 100, as soon as there is more to lose than the find is worth', async () => {
  const { table, prices } = await import('./hide-grid.mjs'); for (const cr of [30000, 40000, 60000, 100000, 200000]) { const T = table(prices(cr), true); for (const k in T) assert.ok(T[k] >= .1, `${cr} credits: ${JSON.stringify(T)}`); }
  const P = prices(20000), T = table(P, true); assert.ok(P.loss < P.find + 3 * P.day, 'at 20,000 credits the way around with a find costs as much as they take'); assert.ok(T.hide >= .1 && T.on >= .1);
});
test('hide, round, on: the page shows days, stores, what they want, the find that is lost and the hunter that waits', () => {
  let n = 0, finds = 0; for (const hunts of [false, true]) for (const seed of [1, 2, 3]) for (let d = 1; d <= 6; d++) { const { g, q } = ask(d, hunts, seed); if (!q?.foe) continue; n++; const of = (k) => q.choices.find((c) => c.do === k), html = asked(g.view()); assert.ok(of('hide').loss > 0 && of('hide').kg > 0, 'the price is told'); assert.equal(of('hide').days, hunts ? 2 : 1, 'a hunter searches one more day'); assert.equal(!!of('on').waits, hunts); assert.match(html, /credits/); assert.match(html, /t of stores/); assert.equal(/stays on your way/.test(html), hunts); if (of('round').find) { finds++; assert.match(html, /You pass by/); } } assert.ok(n >= 4, `${n}`); assert.ok(finds > 0, 'a sign was near');
});
test('fly around: the signs near the way are passed by for this trip, and a lucky way past a hunter does not end the hunt', () => {
  let ran = 0; for (let seed = 1; seed <= 12; seed++) { const { g, w, my, q } = ask(2, true, seed); if (!q?.foe || !q.choices.find((c) => c.do === 'round').find) continue; const k0 = Object.keys(my.heard).length; const n = q.choices.find((c) => c.do === 'round').find; g.act('life', 'choose', { do: 'round' }); assert.equal(Object.keys(my.heard).length, k0 + n); ran++; } assert.ok(ran > 0);
  for (let seed = 1; seed <= 6; seed++) { const { g, my, q } = ask(2, true, seed); if (!q?.foe) continue; q.choices.find((c) => c.do === 'on').chance = 1; const a = g.act('life', 'choose', { do: 'on' }); assert.ok(a.ok); assert.ok(my.prey, 'it still looks for the ship'); assert.match(a.said, /stay on your way/); }
});
