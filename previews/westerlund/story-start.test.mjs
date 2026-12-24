// The start with a background, as the player gets it: the loan, the crew, the ship, and what the start screen promises. Run: node --test previews/westerlund/story-start.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { TABS, said } from './game-panels.js';
import { BACKGROUNDS } from './backgrounds.js';

const begin = (bg, more = {}) => { const g = create({ seed: 3, guard: true }), a = g.act('story', 'begin', { bg, sandbox: true, ...more }); assert.ok(a.ok, a.why); return g; };
const begun = (g, bg) => { const a = g.act('story', 'begin', { bg, sandbox: true }); assert.ok(a.ok, a.why); };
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
const idle = (g, days) => { for (const end = g.w.day + days; g.w.day < end;) { if (g.w.fight) g.end({ won: null }); if (g.w.sys.me.meet) g.w.sys.me.meet = null; if (g.view().crew.revolt) g.act('crew', 'answer', { how: 'fight' }); g.days(end - g.w.day); } };
test('each background starts with its own number of people, and nobody comes on board without a hire', () => {
  for (const bg in BACKGROUNDS) { const g = create({ seed: 3 }), n = BACKGROUNDS[bg].crew; g.act('story', 'begin', { bg, sandbox: true }); const s = g.w.me.ship, now = () => [g.w.ships[s].crew, g.view().crew.crew.n];
    assert.deepEqual(now(), [n, n], `${bg} at the start`); assert.equal(g.view().crew.waiting, 0, bg); g.x('test').pay(null, 'me', 1e5, 'test'); let last = n; for (const d of [12, 48]) { idle(g, d); if (g.w.me.ship !== s) break; assert.ok(now()[0] <= last, `${bg}: ${last} people, ${now()[0]} on day ${g.w.day}`); last = now()[0]; } assert.ok(g.balance() < 1e-9); }
});
test('the player has the body and the faction of the background, and the crew of the ship before stays behind', () => {
  const kind = { baseline: 'person', xeno: 'xeno', cyber: 'cyborg', digital: 'body', meta: 'tissue', machine: 'machine' };
  for (const bg of ['nmb.pilot', 'exu.officer', 'jsn.cadet', 'cng.old', 'mma.volunteer', 'asi.splinter', 'none.trader']) { const g = create({ seed: 3 }), old = new Set(g.view().crew.crew.people.id); begun(g, bg); const P = g.w.sys.crew.player, B = BACKGROUNDS[bg]; assert.equal(P.kind, kind[B.body], bg); assert.equal(P.faction, B.faction || 'nmb', bg); g.days(6); assert.equal(g.w.sys.crew.pods, null, bg); void old;
    g.w.sys.me.meet = null; if (g.w.fight) g.end({ won: null }); const next = g.x('test').ship({ hull: 'yard:small', own: 'me', at: g.w.me.at, crew: 4 }); g.drain(); assert.ok(!g.view().crew.news.some((q) => /old crew/.test(q.say)), bg); assert.equal(g.w.ships[next].crew, 4, bg); }
});
test('each background starts with full stores', () => {
  for (const bg in BACKGROUNDS) { const g = begin(bg); for (const q of g.view().supply.stores) assert.ok(q.share > .999, `${bg}: ${q.id} ${Math.round(q.share * 100)}%`); assert.ok(g.balance() < 1e-9, bg); }
});
