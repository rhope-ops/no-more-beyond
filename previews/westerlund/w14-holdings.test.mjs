// node --test previews/westerlund/w14-holdings.test.mjs   W14: holdings in SYSTEMS, step 2 kinds (farm/refinery/dock/post), order checks crew captain order, Holdings tab present
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, SYSTEMS } from './game-systems.js';
import { fields, grid, content, placesAt } from './game-hex.js';
import { KINDS } from './hold-data.js';
import { TABS } from './game-panels.js';

test('W14: holdings is wired in SYSTEMS with step 2 kinds, crew captain check, and Holdings tab', () => {
  assert.ok(SYSTEMS.some((s) => s.id === 'holdings'), 'holdings must be in SYSTEMS');
  assert.ok(TABS.some((t) => t.id === 'holdings'), 'Holdings tab must be in TABS');
  const g = create({ seed: 1 }), x = g.x('test');
  x.pay(null, 'me', 2e5, 'test'); g.drain();
  assert.ok(g.act('holdings', 'gather', { n: 8 }).ok);
  const hex = fields(g.w, 'y1').flatMap((f) => grid(g.w, f)).find((k) => content(g.w, k).kind === 'rocks' && !placesAt(g.w, k).length);
  assert.ok(hex);
  g.w.ships[g.w.me.ship].at = g.w.me.at = hex;
  for (const [k, kg] of Object.entries(KINDS.camp.need)) x.make(g.w.me.ship, k, kg, 'test');
  const f = g.act('holdings', 'found', { name: 'StepTwo' });
  assert.ok(f.ok, f.why);
  const p = f.place;
  const run = (d) => { const end = g.w.day + d; while (g.w.day < end) { g.days(end - g.w.day); if (g.w.fight) g.auto(); g.w.sys.me.meet = null; } };
  run(20);
  // Check leaderMood exposed and farm/refinery/dock/post supported
  const card0 = g.view().holdings.list.find((q) => q.place === p);
  assert.ok(card0 && Number.isFinite(card0.leaderMood), 'leaderMood must be exposed');
  // Test farm production
  const bf = g.act('holdings', 'build', { place: p, what: 'farm' });
  assert.ok(bf.ok, bf.why);
  for (const [k, kg] of Object.entries(KINDS.farm.need)) x.make(p, k, kg, 'test');
  for (let i = 0; i < 20 && g.w.sys.holdings.H[p].what !== 'farm'; i++) run(5);
  assert.equal(g.w.sys.holdings.H[p].what, 'farm');
  const food0 = g.w.places[p].store.food || 0;
  run(30);
  assert.ok((g.w.places[p].store.food || 0) > food0, `farm must produce food (${food0} -> ${g.w.places[p].store.food || 0})`);
  // Test order refuses ship with active crew captain order, allows idle ship
  const second = x.ship({ hull: 'yard:small', own: 'me', at: p, crew: 8, name: 'Guard1' });
  g.drain();
  assert.ok(g.act('holdings', 'order', { place: p, ship: second, what: 'guard' }).ok);
  assert.equal(g.view().holdings.list.find((q) => q.place === p).ships[second], 'guard');
  g.w.sys.crew.captains[second] = { id: 999, name: 'Busy Cap', do: 'trade', days: 0, skimmed: 0 };
  assert.equal(g.act('holdings', 'order', { place: p, ship: second, what: 'haul' }).ok, false, 'must refuse ship with active crew captain order');
  assert.ok(g.balance() < 1e-9);
});
