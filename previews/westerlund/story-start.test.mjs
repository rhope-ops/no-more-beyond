// The start with a background, as the player gets it: the loan, the crew, the ship, and what the start screen promises. Run: node --test previews/westerlund/story-start.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { TABS, said } from './game-panels.js';

const begin = (bg, more = {}) => { const g = create({ seed: 3, guard: true }), a = g.act('story', 'begin', { bg, sandbox: true, ...more }); assert.ok(a.ok, a.why); return g; };
const text = (g, id) => TABS.find((t) => t.id === id).html(g.view(), { form: {} }).replace(/<[^>]+>/g, ' ');

test('the lent nevenite goes with the player to a second ship: a sale there gives no free money', () => {
  const g = begin('gfd.heir'), x = g.x('test'), first = g.w.me.ship, lent = g.w.sys.story.loan.kg; assert.ok(lent > 100);
  const second = x.ship({ hull: 'gfd-A-craft3', name: 'Second', own: 'me', at: g.w.me.at, crew: 3, tags: ['can:fight', 'can:carry'] }); g.drain(); assert.ok(g.act('salvage', 'board', { ship: second }).ok); assert.equal(g.w.me.ship, second);
  const m = Math.floor(g.w.money.me); let all = 0; for (const ship of [second, first]) { if (g.w.me.ship !== ship) assert.ok(g.act('salvage', 'board', { ship }).ok); const kg = g.w.ships[ship].hold.nevenite || 0; if (kg >= 1) { const a = g.act('trade', 'sell', { good: 'nevenite', kg }); assert.ok(a.ok, a.why); all += a.kg; } }
  assert.ok(all > lent * .9, `${all} of ${lent} kg sold`); assert.ok(g.w.money.me <= m + 2, `${g.w.money.me - m} credits for lent nevenite`); assert.ok(g.balance() < 1e-9);
  // own nevenite on top of the loan is the player's: that part is paid
  const h = begin('gfd.heir'), y = h.x('test'); y.make(h.w.me.ship, 'nevenite', 200, 'test'); const n = h.w.money.me, a = h.act('trade', 'sell', { good: 'nevenite', kg: 200 }); assert.ok(a.ok && !a.kept && a.credits > 0); assert.equal(h.w.money.me, n + a.credits);
});
test('a sale of lent nevenite says what the employer keeps, and the Ship tab shows the loan', () => {
  const g = begin('none.trader'), m = g.w.money.me, lent = Math.floor(g.w.sys.story.loan.kg); assert.match(text(g, 'ship'), new RegExp(`Loan: ${lent.toLocaleString('en-US')} kg of nevenite`));
  const a = g.act('trade', 'sell', { good: 'nevenite', kg: 200 }); assert.ok(a.ok, a.why); assert.equal(g.w.money.me, m + a.credits, 'the answer says what the player got'); assert.ok(a.kept.credits > 0); assert.match(said('trade', 'sell', { ...a, good: 'nevenite' }), /Your employer keeps [\d,]+ credits, and you keep 0/);
  assert.equal(open(g.save()).w.sys.story.loan.kg, g.w.sys.story.loan.kg);
});
