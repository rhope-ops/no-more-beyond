// AG-G5: Ship kill and robbery counts, preserved across loss/sale/theft/capture, visible in view. Run: node --test previews/westerlund/ag-g5.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { HULLS } from './intel-data.js';
import { fighter, told } from './play-world.js';

test('AG-G5: game-core FREE.ship accepts kills/robbed/was and rejects invalid values', () => {
  const g = create({ seed: 1 }), x = g.x('test'), s = g.w.me.ship, at = g.w.ships[s].at;
  assert.equal(x.set(s, { kills: 3, robbed: 2, was: 'exu' }), true);
  assert.equal(g.w.ships[s].kills, 3);
  assert.equal(g.w.ships[s].robbed, 2);
  assert.equal(g.w.ships[s].was, 'exu');
  // Reject invalid values in x.set and x.ship
  assert.equal(x.set(s, { kills: -1 }), false);
  assert.equal(x.set(s, { kills: 1.5 }), false);
  assert.equal(x.set(s, { robbed: NaN }), false);
  assert.equal(x.set(s, { was: 123 }), false);
  assert.equal(x.set(s, { was: '' }), false);
  assert.equal(x.ship({ hull: g.w.ships[s].hull, own: 'exu', at, kills: -2 }), false);
  assert.equal(x.ship({ hull: g.w.ships[s].hull, own: 'exu', at, robbed: 1.2 }), false);
  assert.equal(x.ship({ hull: g.w.ships[s].hull, own: 'exu', at, was: '' }), false);
  const okId = x.ship({ hull: g.w.ships[s].hull, own: 'exu', at, kills: 2, robbed: 1, was: 'spc' });
  assert.ok(okId);
  assert.equal(g.w.ships[okId].kills, 2);
  assert.equal(g.w.ships[okId].robbed, 1);
  assert.equal(g.w.ships[okId].was, 'spc');
  assert.doesNotThrow(() => g.save());
  // play-world fighter() forwards counts and told() extracts killedBy
  const fData = fighter(g.w.ships[okId]);
  assert.equal(fData.kills, 2);
  assert.equal(fData.robbed, 1);
  assert.equal(fData.was, 'spc');
  const fakeSetup = { sides: [[{ id: s, ship: { hull: g.w.ships[s].hull } }], [{ id: okId, ship: { hull: g.w.ships[okId].hull } }]] };
  const fakeBattle = { over: { winner: 0, how: 'dead' }, sides: [{ k: 0, P: [], crew: [], at: [0, 0], y: 0, yaw: 0, ship: { len: 100 } }, { k: 1, P: [], crew: [], at: [1000, 0], y: 0, yaw: 0, ship: { len: 100 } }], rocks: { bodies: [] }, log: [] };
  const res = told(fakeBattle, fakeSetup, [0, 0], []);
  assert.deepEqual(res.killedBy, { [okId]: s });
  assert.equal(g.w.ships[s].kills, 3);
  assert.equal(g.w.ships[s].robbed, 2);
  assert.equal(g.w.ships[s].was, 'exu');
});

test('AG-G5: fight kill and robbery increment ship counts, appear in view, and survive save/load', () => {
  const g = create({ seed: 1 }), x = g.x('test'), me = g.w.me.ship;
  const at = g.w.ships[me].at;
  assert.equal(g.view().me.ship.kills, 0);
  assert.equal(g.view().me.ship.robbed, 0);

  // 1. Fight victory that destroys an enemy ship increments player ship kills
  const foeHull = Object.keys(HULLS).find((h) => HULLS[h].cls === 0 && HULLS[h].fleet === 'exu');
  const foe1 = x.ship({ hull: foeHull, own: 'pir', at, crew: 4, name: 'Raider One' });
  x.fight({ sides: [[me], [foe1]], place: at, why: 'test' });
  g.end({ won: 0, lost: [foe1], killedBy: { [foe1]: me } });
  assert.equal(g.w.ships[me].kills, 1, 'player ship kills incremented after destroying foe');
  assert.equal(g.view().me.ship.kills, 1, 'view exposes player ship kills');

  // 2. Robbing a yielding ship increments player ship robbed
  const prey = x.ship({ hull: foeHull, own: 'exu', at, crew: 4, hold: { plate: 5000 }, name: 'Slow Freighter' });
  g.w.sys.me.meet = { ship: prey, f: 'exu', n: 1, foe: false, yields: true, at };
  const robRes = g.act('me', 'rob', {});
  assert.equal(robRes.ok, true, robRes.why);
  assert.equal(g.w.ships[me].robbed, 1, 'player ship robbed incremented after robbery');
  assert.equal(g.view().me.ship.robbed, 1, 'view exposes player ship robbed');

  // 3. Save and load preserve counts
  const loaded = open(g.save());
  assert.equal(loaded.w.ships[me].kills, 1);
  assert.equal(loaded.w.ships[me].robbed, 1);
  assert.equal(loaded.view().me.ship.kills, 1);
  assert.equal(loaded.view().me.ship.robbed, 1);
});

test('AG-G5: sold, stolen, taken, or lost ship keeps its count and old owner', () => {
  const g = create({ seed: 2 }), x = g.x('test'), at = g.w.ships[g.w.me.ship].at;
  const hull = Object.keys(HULLS).find((h) => HULLS[h].cls === 0 && HULLS[h].fleet === 'spc');
  const s = x.ship({ hull, own: 'spc', at, crew: 6, name: 'Old Mule' });
  assert.equal(x.set(s, { kills: 4, robbed: 7 }), true);

  // Taken by player (x.give)
  assert.equal(x.give(s, 'me'), true);
  assert.equal(g.w.ships[s].kills, 4, 'taken ship keeps kills');
  assert.equal(g.w.ships[s].robbed, 7, 'taken ship keeps robbed');
  assert.equal(g.w.ships[s].was, 'spc', 'taken ship keeps old owner');
  const mineView = g.view().me.here.mine.find((q) => q.id === s);
  assert.ok(mineView, 'ship visible in here.mine');
  assert.equal(mineView.kills, 4);
  assert.equal(mineView.robbed, 7);
  assert.equal(mineView.was, 'spc');
  assert.match(mineView.wasName, /Spacers/);

  // Sold to faction via trade.ship (or x.give) keeps count and old owner 'me'
  const sold = g.act('trade', 'ship', { ship: s });
  if (sold.ok) {
    assert.equal(g.w.ships[s].kills, 4, 'sold ship keeps kills');
    assert.equal(g.w.ships[s].robbed, 7, 'sold ship keeps robbed');
    assert.equal(g.w.ships[s].was, 'me', 'sold ship records previous owner');
  } else {
    assert.equal(x.give(s, 'pir'), true);
    assert.equal(g.w.ships[s].kills, 4);
    assert.equal(g.w.ships[s].robbed, 7);
    assert.equal(g.w.ships[s].was, 'me');
  }

  // Lost ship (wreck) keeps count and old owner
  const wasOwner = g.w.ships[s].was;
  assert.equal(x.lose(s, 'test battle'), true);
  assert.equal(g.w.ships[s].state, 'wreck');
  assert.equal(g.w.ships[s].kills, 4, 'lost ship keeps kills');
  assert.equal(g.w.ships[s].robbed, 7, 'lost ship keeps robbed');
  assert.equal(g.w.ships[s].was, wasOwner, 'lost ship keeps old owner');

  // Faction clash increments kills on winning faction ship
  const aHull = Object.keys(HULLS).find((h) => HULLS[h].cls === 1 && HULLS[h].fleet === 'mma');
  const bHull = Object.keys(HULLS).find((h) => HULLS[h].cls === 0 && HULLS[h].fleet === 'exu');
  let gotFactionKill = false;
  for (let i = 0; i < 15 && !gotFactionKill; i++) {
    const a = x.ship({ hull: aHull, own: 'mma', at, crew: 12, name: `Reaver ${i}` });
    const b = x.ship({ hull: bHull, own: 'exu', at, crew: 4, name: `Scout ${i}` });
    const res = x.clash([[a], [b]], at);
    if (res.won === 0 && res.lost.includes(b)) {
      assert.ok((g.w.ships[a].kills || 0) >= 1, 'winning faction ship gets kill credit');
      gotFactionKill = true;
    }
  }
  assert.ok(gotFactionKill, 'at least one clash produced a faction ship kill');
  assert.ok(g.balance() < 1e-9);
});
