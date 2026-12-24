// G8: fallen-seat loot uses stow(); no ship is over its cargo room after a fall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { pair } from './game-core.js';
import { GREAT_WAR } from './game-war.js';
import { space, used } from './space.js';

test('G8: fallSeat() stows loot within ship room and leaves the rest at the fallen place', () => {
  const g = create({ seed: 3, guard: true });
  g.days(5);
  const w = g.w, V = w.sys.war, H = V.home, target = H.exu;
  g.x('test').stand('gfd', 'exu', -100 - (w.standing[pair('gfd', 'exu')] || 0), 'test');
  const m = Object.values(V.fleets).find((f) => f.f === 'gfd' && f.at);
  assert.ok(m);
  const ship = g.x('test').ship({ hull: 'gfd-A-ship1', own: 'gfd', at: target, crew: 10, tags: ['can:fight'] });
  m.ships = [ship];
  m.at = target; m.goal = target; m.route = []; m.task = 'campaign'; m.camp = 'c8';
  for (const fm of Object.values(V.fleets)) if (fm.id !== m.id && fm.at === target) delete V.fleets[fm.id];
  // Stock huge plate store at target (> ship cargo room)
  g.x('test').make(target, 'plate', 2e8, 'test');
  const storeBefore = w.places[target].store.plate;
  V.works[target].hp = 0.005;
  V.works[target].fort = 0;
  V.works[target].last = GREAT_WAR.siegeDay + 1;
  g.x('test').make(H.gfd, 'nevenite', 1e5, 'test');
  g.x('test').make(H.gfd, 'supplies', 1e8, 'test');
  g.x('test').make(H.gfd, 'fuel', 1e8, 'test');
  w.day = GREAT_WAR.siegeDay + 1; m.until = w.day;
  w.sys.leaders.orders.gfd = { ...(w.sys.leaders.orders.gfd || {}), great: { id: 'c8', role: 'lead', foe: 'exu', aim: target, rally: H.gfd, stage: 'march' } };
  const falls = [];
  g.hear = (e) => { if (e.kind === 'seat.fall') falls.push(e); };
  g.days(1);
  assert.equal(falls.length, 1, 'seat should fall');
  const S = w.ships[ship];
  const cap = space(S), use = used(S);
  assert.ok(use.t <= cap.t + 1e-6, `ship overloaded by tonnes: ${use.t} > ${cap.t}`);
  assert.ok(use.m3 <= cap.m3 + 1e-6, `ship overloaded by volume: ${use.m3} > ${cap.m3}`);
  assert.equal(w.places[target].own, 'gfd', 'victor holds the fallen seat');
  assert.ok(w.places[target].store.plate > storeBefore * 0.25, 'unloaded loot stays at the fallen seat');
  assert.ok(g.balance() < 1e-9);
});
