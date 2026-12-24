// Multi-ship battle tests (AG-B1 Step A). Plan: docs/tasks/westerlund-group.md.
// Run: node --test previews/westerlund/melee-group.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle, look } from './battle.js';
import { dress } from './intel.js';
import { HULLS } from './intel-data.js';
import { Melee, part, contacts, sight, shipOrders } from './melee.js';

const pickSmall = (fleet) => Object.keys(HULLS).find((h) => HULLS[h].fleet === fleet && HULLS[h].cls === 0);
const makeShip = (hull, name, id = name) => ({ ...dress(hull), name, id });

test('test 2: two guns at two sister ships hit the right target, also after switching targets', () => {
  const hull = pickSmall('exu');
  const A = makeShip(hull, 'Shooter', 'a0');
  const B1 = makeShip(hull, 'Sister 1', 'b1');
  const B2 = makeShip(hull, 'Sister 2', 'b2');
  const b = new Melee([A, B1, B2], {
    teams: [0, 1, 1],
    at: [[0, 0, 0], [8000, -1000, 0], [8000, 1000, 0]],
    seed: 11,
    sims: false,
  });
  // Disable shields on both sisters so weapon hits damage parts right away
  b.sides[1].on = false; b.sides[1].why = 'order';
  b.sides[2].on = false; b.sides[2].why = 'order';
  const guns = b.sides[0].guns.filter((p) => p.ok && (p.arm === 'rail' || p.arm === 'laser'));
  assert.ok(guns.length >= 2, `need >=2 guns, got ${guns.length}`);
  const p1 = b.sides[1].P.find((p) => p.ok && p.kind !== 'none').i;
  const p2 = b.sides[2].P.find((p) => p.ok && p.kind !== 'none').i;

  // Gun 0 fires at ship 1, gun 1 fires at ship 2
  const r1 = b.turn([
    [
      { t: 0, do: 'fire', gun: guns[0].i, on: 1, at: [p1] },
      { t: 0, do: 'fire', gun: guns[1].i, on: 2, at: [p2] },
    ],
    [],
    [],
  ]);
  const hit1 = r1.events.filter((e) => e.kind === 'hit' && e.side === 1 && e.by === guns[0].i);
  const hit2 = r1.events.filter((e) => e.kind === 'hit' && e.side === 2 && e.by === guns[1].i);
  const cross = r1.events.filter((e) => e.kind === 'hit' && ((e.side === 1 && e.by === guns[1].i) || (e.side === 2 && e.by === guns[0].i)));
  assert.equal(cross.length, 0, 'no shot crossed onto the wrong sister ship');
  assert.ok(hit1.length > 0 || hit2.length > 0 || b.fly.some((m) => m.to === 1 && m.from === guns[0].i) || b.fly.some((m) => m.to === 2 && m.from === guns[1].i), 'shots targeted distinct ships');

  // Run one more turn so in-flight slugs land, then swap targets
  const r2 = b.turn([[], [], []]);
  const all1 = [...r1.events, ...r2.events];
  const crossAll = all1.filter((e) => (e.kind === 'hit' || e.kind === 'impact') && ((e.side === 1 && e.by === guns[1].i) || (e.side === 2 && e.by === guns[0].i)));
  assert.equal(crossAll.length, 0, 'all landed shots hit their assigned sister');

  const r3 = b.turn([
    [
      { t: 0, do: 'fire', gun: guns[0].i, on: 2, at: [p2] },
      { t: 0, do: 'fire', gun: guns[1].i, on: 1, at: [p1] },
    ],
    [],
    [],
  ]);
  const r4 = b.turn([[], [], []]);
  const swapped = [...r3.events, ...r4.events];
  const badSwap = swapped.filter((e) => e.kind === 'hit' && ((e.side === 1 && e.by === guns[0].i) || (e.side === 2 && e.by === guns[1].i)));
  const goodSwap = swapped.filter((e) => e.kind === 'hit' && ((e.side === 1 && e.by === guns[1].i) || (e.side === 2 && e.by === guns[0].i)));
  assert.equal(badSwap.length, 0, 'after swap, guns no longer hit old ships');
  assert.ok(goodSwap.length > 0, 'after swap, guns hit the new ships');
});

test('test 3: no target behind a rock, and a team contact leaks no parts', () => {
  const hull = pickSmall('exu');
  const A0 = makeShip(hull, 'Me', 'a0');
  const A1 = makeShip(hull, 'Scout', 'a1');
  const E2 = makeShip(hull, 'Hidden', 'e2');
  const b = new Melee([A0, A1, E2], {
    teams: [0, 0, 1],
    at: [[0, 0, 0], [0, 12000, 0], [12000, 0, 0]],
    rocks: [{ id: 1, name: 'Big Rock', balls: [[6000, 0, 0, 1200]] }],
    seed: 22,
    sims: false,
  });
  assert.equal(b.seesPair(0, 2), false, 'rock blocks ship 0 from seeing ship 2');
  assert.equal(b.seesPair(1, 2), true, 'scout ship 1 sees ship 2 around the rock');
  assert.equal(b.teamSees(0, 2), true, 'team shares ship 2 position as a contact');

  const v = sight(b, 0, null, 2);
  assert.equal(v.seen, 'contact', 'hidden ship is contact only');
  assert.deepEqual(v.foe.parts, [], 'contact view has NO parts');
  const list = contacts(b, 0);
  const c2 = list.find((c) => c.k === 2);
  assert.ok(c2, 'ship 2 appears in contacts list');
  assert.equal(c2.seen, 'contact');
  assert.deepEqual(c2.parts, [], 'contacts() entry for unseen ship has NO parts');

  const g = b.sides[0].guns.find((p) => p.ok);
  const r = b.turn([[{ t: 0, do: 'fire', gun: g.i, on: 2, at: [0] }], [], []]);
  const refused = r.events.find((e) => e.kind === 'order' && e.side === 0 && e.failed);
  assert.ok(refused, 'order to fire at hidden contact is refused');
  const hitsOn2 = r.events.filter((e) => e.kind === 'hit' && e.side === 2);
  assert.equal(hitsOn2.length, 0, 'no hit on hidden ship behind rock');
});

test('test 4: three teams — nobody fires at a friend, including flak', () => {
  const hull = pickSmall('gfd');
  const A0 = makeShip(hull, 'Alpha 1', 'a0');
  const A1 = makeShip(hull, 'Alpha 2', 'a1');
  const B2 = makeShip(hull, 'Bravo', 'b2');
  const C3 = makeShip(hull, 'Charlie', 'c3');
  const b = new Melee([A0, A1, B2, C3], {
    teams: [0, 0, 1, 2],
    at: [[0, 0, 0], [0, 4000, 0], [10000, 0, 0], [10000, 8000, 0]],
    seed: 33,
    sims: false,
  });
  assert.equal(b.hostile(b.sides[0], b.sides[1]), false, 'same team not hostile');
  assert.equal(b.hostile(b.sides[0], b.sides[2]), true, 'team 0 vs 1 hostile');
  assert.equal(b.hostile(b.sides[0], b.sides[3]), true, 'team 0 vs 2 hostile');
  assert.equal(b.hostile(b.sides[2], b.sides[3]), true, 'team 1 vs 2 hostile');

  // Attempt friendly fire (gun + missiles + board)
  const g0 = b.sides[0].guns.find((p) => p.ok);
  const r = b.turn([
    [
      { t: 0, do: 'fire', gun: g0.i, on: 1, at: [0] },
      { t: 0, do: 'missiles', on: 1, n: 2, at: [0] },
      { t: 0, do: 'board', on: 1, n: 1 },
    ],
    [{ t: 0, do: 'missiles', on: 2, n: 4, at: [0] }],
    [],
    [],
  ]);
  const failed = r.events.filter((e) => e.kind === 'order' && e.side === 0 && e.failed);
  assert.ok(failed.length >= 2, 'friendly fire orders are refused');
  const ffFlak = r.events.filter((e) => e.kind === 'flak' && e.side === 0);
  assert.equal(ffFlak.length, 0, 'flak never shoots friendly missiles');
  assert.equal(b.against(b.sides[0], { side: 1 }), false, 'against() returns false for ally missile');
  assert.equal(b.against(b.sides[0], { side: 2 }), true, 'against() returns true for enemy missile');
});

test('test 5: one flees, one lost on winning side; part() keeps distinct results per ship id', () => {
  const hull = pickSmall('exu');
  const b = new Melee(
    [makeShip(hull, 'Flag', 'id-flag'), makeShip(hull, 'Runner', 'id-run'), makeShip(hull, 'Foe 1', 'id-foe1'), makeShip(hull, 'Foe 2', 'id-foe2')],
    { teams: [0, 0, 1, 1], at: [[0, 0, 0], [0, 4000, 0], [10000, 0, 0], [10000, 4000, 0]], seed: 44, sims: false },
  );
  // Make ally 1 flee and give it a few turns; damage ally 0's missiles slightly
  const startStock0 = b.sides[0].P.reduce((n, p) => n + p.stock, 0);
  b.turn([
    [{ t: 0, do: 'missiles', on: 2, n: 2, at: [0] }],
    [{ t: 0, do: 'flee' }],
    [],
    [],
  ]);
  for (let i = 0; i < 4 && !b.sides[1].end; i++) b.turn([[], [], [], []]);
  assert.equal(b.sides[1].end?.how, 'leaves', 'ally 1 fled on its own');
  assert.equal(b.sides[1].end?.gone, true);
  assert.equal(b.over, null, 'battle continues with ally 0 still fighting');

  // Knock out enemy 2 and enemy 3 so team 0 wins while keeping ally 0's end null
  b.beat(b.sides[2], 'arms', 'Foe 1 lost weapons', 0);
  b.beat(b.sides[3], 'crew', 'Foe 2 crew down', 0);
  assert.equal(b.over?.winner, 0, 'team 0 won');

  const pFlag = part(b, 0);
  const pRun = part(b, 1);
  const pFoe1 = part(b, 2);
  const pFoe2 = part(b, 3);
  assert.equal(pFlag.id, 'id-flag');
  assert.equal(pRun.id, 'id-run');
  assert.equal(pFoe1.id, 'id-foe1');
  assert.equal(pFoe2.id, 'id-foe2');
  assert.equal(pFlag.won, true);
  assert.equal(pRun.end.how, 'leaves');
  assert.equal(pFoe1.end.how, 'arms');
  assert.equal(pFoe2.end.how, 'crew');
  if (startStock0 > 0) assert.equal(pFlag.ammo.missiles, Math.max(0, startStock0 - 2), 'missile count tracked per ship id');
});

test('benchmark: turn time for 2, 8, and 60 ships (sims: false)', () => {
  const hull = pickSmall('exu');
  const results = {};
  for (const n of [2, 8, 60]) {
    const ships = Array.from({ length: n }, (_, k) => makeShip(hull, `S${k}`, `s-${k}`));
    const teams = ships.map((_, k) => (k < n / 2 ? 0 : 1));
    const at = ships.map((_, k) => {
      const side = teams[k], idx = k % Math.ceil(n / 2);
      return [side === 0 ? 0 : 14000, idx * 3500, 0];
    });
    const b = new Melee(ships, { teams, at, seed: 99, sims: false, record: false });
    const orders = ships.map((_, k) => shipOrders(b, k, { style: 'full' }).orders);
    const t0 = performance.now();
    b.turn(orders);
    const ms = performance.now() - t0;
    results[n] = Math.round(ms * 100) / 100;
    assert.ok(!Number.isNaN(ms) && ms >= 0);
  }
  console.log('MELEE_BENCH_MS (sims:false, 1 turn):', JSON.stringify(results));
});
