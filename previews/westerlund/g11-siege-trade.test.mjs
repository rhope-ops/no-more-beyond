// G11: siege stops trade in port; economy seats() and talk.js home() follow moved seats.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { room } from './talk.js';

test('G11: siege stops player trading in the besieged port', () => {
  const g = create({ seed: 1, guard: true });
  g.days(5);
  const w = g.w, H = w.sys.war.home.nmb;
  w.me.at = w.ships[w.me.ship].at = H;
  g.x('test').make(w.me.ship, 'supplies', 5000, 'test');
  // Before siege, trade view shows goods
  assert.ok(g.view().trade.goods, 'trade open before siege');
  // Under siege, trade stops
  w.sys.war.sieges = { [H]: { by: 'mma', own: 'nmb', camp: 'c1', since: w.day, hit: w.day } };
  assert.equal(g.view().trade.goods, null, 'trade view closed during siege');
  const r = g.act('trade', 'sell', { good: 'supplies', kg: 1000 });
  assert.equal(r.ok, false, 'sell refused during siege');
  assert.match(r.why, /siege/i);
});

test('G11: economy seats() follows war home after a seat moved off the original capital', () => {
  const g = create({ seed: 1, guard: true });
  g.days(5);
  const w = g.w, oldH = w.sys.war.home.exu;
  const alt = Object.keys(w.places).find((p) => p !== oldH && w.places[p].own === 'exu' && w.places[p].kind !== 'gate');
  assert.ok(alt, 'exu has another non-gate station');
  w.places[oldH].own = 'gfd';
  w.sys.war.home.exu = alt;
  g.days(1);
  assert.equal(w.sys.trade.home.exu, alt, 'economy home tracks moved war home');
});

test('G11: talk.js uses war home after a seat moved', () => {
  const R = room({ seed: 7, days: 10 });
  const w = R.g.w, oldH = w.sys.war.home.exu;
  const alt = Object.keys(w.places).find((p) => p !== oldH && w.places[p].own === 'exu' && w.places[p].kind !== 'gate');
  assert.ok(alt, 'exu has another non-gate station');
  w.places[oldH].own = 'gfd';
  w.sys.war.home.exu = alt;
  // Confirm talk.js reads moved home via visit
  return import('./talk.js').then(({ visit }) => {
    visit(R, 'exu');
    assert.equal(w.me.at, alt, 'talk.js visit() goes to moved home');
  });
});
