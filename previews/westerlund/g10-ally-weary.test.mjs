// G10: battle news records all factions and losses per faction; ally gets tired too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';

test('G10: ally in multi-faction battle receives its own losses in weary()', () => {
  const g = create({ seed: 1, guard: true });
  g.days(5);
  const w = g.w, x = g.x('test'), H = w.sys.war.home.exu;
  const sA1 = x.ship({ hull: 'exu-P-role1', own: 'exu', at: H, crew: 4 });
  const sA2 = x.ship({ hull: 'jsn-A-ship1', own: 'jsn', at: H, crew: 4 });
  const sA3 = x.ship({ hull: 'jsn-A-ship1', own: 'jsn', at: H, crew: 4 });
  const sB1 = x.ship({ hull: 'gfd-A-ship1', own: 'gfd', at: H, crew: 4 });
  const exuBefore = w.sys.leaders.C.weary.exu;
  const jsnBefore = w.sys.leaders.C.weary.jsn;
  // Simulate battle where exu leads side 0 (0 lost) and ally jsn loses 2 ships
  x.say('fight.end', { place: H, sides: [[sA1, sA2, sA3], [sB1]], won: 1, lost: [sA2, sA3], hurt: {}, fled: [], taken: [], dead: {} });
  g.drain();
  // Report arrives for ally jsn
  x.say('report', { to: 'jsn', about: 'gfd', src: 'ship', at: H });
  g.drain();
  const entry = w.sys.leaders.news.findLast((n) => n.kind === 'fight');
  assert.ok(entry, 'fight news entry created');
  assert.ok(Array.isArray(entry.all), 'fight news includes all factions');
  assert.ok(entry.lostBy, 'fight news includes lostBy per faction');
  g.days(1);
  // Ally jsn must have gotten tired from its 2 losses (PACTS.weary * 2 * PACTS.rest)
  assert.ok(w.sys.leaders.C.weary.jsn > jsnBefore + 0.01, `ally jsn should get tired: before=${jsnBefore}, after=${w.sys.leaders.C.weary.jsn}`);
  void exuBefore;
});
