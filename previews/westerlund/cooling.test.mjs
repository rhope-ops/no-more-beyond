// Cooling tests for class-0 ships without radiators (Part B): new builds, dressed hulls, and old saves with kind 'sink'.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, plan, look } from './battle.js';
import { shipFrom, armed, join } from './shipdata.js';
import { dress, bout } from './intel.js';
import { HULLS, HABIT } from './intel-data.js';
import { FIT } from './parts.js';

const runFight = (a, b, seed = 1, turns = 40) => {
  const B = new Battle([a, b], { seed, sims: false, d: 24000 });
  while (!B.over && B.turns < turns) B.turn([plan(look(B, 0), 'full', B.mind[0]), plan(look(B, 1), 'full', B.mind[1])]);
  return B;
};

test('small Navy and ASI ships get a cold store from kind sink (dressed and old save)', () => {
  const foe = dress('exu-P-role1', [], null, null, 'jsn');
  for (const [id, fleet] of [['jsn-A-ship1', 'jsn'], ['asi-A-ship1', 'asi']]) {
    const raw = HULLS[id];
    assert.equal(raw.cls, 0, id);
    assert.ok(raw.parts.some((p) => p.kind === 'sink'), `${id} raw hull holds kind sink`);
    assert.ok(!raw.parts.some((p) => p.kind === 'radiator'), `${id} raw hull has no radiators`);

    // 1. Old save loaded directly into Battle without re-running armed() or shipFrom()
    const saved = structuredClone(raw);
    const bSaved = runFight(saved, foe, 3, 25);
    const sSaved = bSaved.sides[0];
    assert.ok(sSaved.cold, `${id} old save gets S.cold in Battle`);
    assert.ok(sSaved.cold.full > 0, `${id} old save cold store has capacity`);
    assert.ok(sSaved.cold.left < sSaved.cold.full, `${id} old save absorbs battle heat into cold store`);

    // 2. Dressed through intel.js / armed()
    const fit = dress(id, [], null, null, 'exu');
    const coldPart = fit.parts.find((p) => p.kind === 'cold');
    assert.ok(coldPart, `${id} dressed ship has kind cold`);
    assert.equal(coldPart.part, 'sink', `${id} dressed cold store uses part sink`);
    assert.equal(coldPart.share, Math.round(FIT[0].cold[1] * HABIT[fleet].cold * 1000) / 1000, `${id} cold share matches HABIT.cold`);
    const bFit = runFight(fit, foe, 3, 25);
    assert.ok(bFit.sides[0].cold && bFit.sides[0].cold.left < bFit.sides[0].cold.full, `${id} dressed ship cools into S.cold`);
  }
});

test('shipFrom and join normalize class-0 radiatorless cold store without touching radiator ships', () => {
  const built = shipFrom({
    id: 'test-jsn-0',
    name: 'Test Picket',
    fleet: 'jsn',
    len: 160,
    mods: [
      { name: 'Bridge', p: [20, 0, 0], r: 5 },
      { name: 'Reactor', p: [-20, 0, 0], r: 6 },
      { name: 'Railgun', p: [10, 4, 0], r: 3 },
      { name: 'Drive', p: [-50, 0, 0], r: 5 },
    ],
  });
  const cold = built.parts.find((p) => p.part === 'sink');
  assert.ok(cold, 'class-0 radiatorless shipFrom adds sink');
  assert.equal(cold.kind, 'cold', 'shipFrom tags class-0 cold slot as kind cold');

  // join() merges two old-save class-0 ships that still carry kind 'sink'
  const a = structuredClone(HULLS['jsn-A-ship1']);
  const b = structuredClone(HULLS['asi-A-ship1']);
  const merged = join([a, b]);
  const colds = merged.parts.filter((p) => p.kind === 'cold');
  assert.equal(colds.length, 1, 'join combines two old-save sink stores into one cold store');
  assert.equal(colds[0].share, 10, 'combined sink share equals sum of both ships');

  // A ship WITH radiators and an auxiliary sink stays on radiators (S.cold === null)
  const radShip = structuredClone(HULLS['exu-P-role1']);
  radShip.parts.push({ part: 'sink', kind: 'sink', name: 'Aux sink', p: [0, 0, 0], r: 3, share: 1, run: '', seats: 0, plate: null });
  const armedRad = armed(radShip, HABIT.exu);
  assert.ok(armedRad.parts.some((p) => p.kind === 'sink'), 'radiator ship keeps auxiliary sink as kind sink');
  const bRad = new Battle([armedRad, dress('spc-R-role1', [], null, null, 'exu')], { seed: 1, sims: false });
  assert.equal(bRad.sides[0].cold, null, 'radiator ship with auxiliary sink does not switch to S.cold');
});

test('small Navy and ASI ships no longer overheat on turn 1 against Union gunboat', () => {
  for (const id of ['jsn-A-ship1', 'asi-A-ship1']) {
    let stops = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const q = bout({ hull: id, packs: [] }, { hull: 'exu-P-role1', packs: [] }, seed, { log: true });
      assert.ok(q.B.sides[0].cold && q.B.sides[0].cold.full > 0, `${id} seed ${seed} has S.cold`);
      stops += q.B.log.filter((e) => e.side === 0 && e.kind === 'heat' && e.hot).length;
    }
    assert.ok(stops <= 3, `${id} had ${stops} heat stops in 10 fights (expected <= 3)`);
  }
});

test('class 1-3 cold stores and radiator ships keep exact cooling properties', () => {
  const jsn1 = dress('jsn-A-ship2', [], null, null, 'exu');
  const b1 = new Battle([jsn1, dress('exu-P-role5', [], null, null, 'jsn')], { seed: 5, sims: false });
  assert.ok(b1.sides[0].cold && b1.sides[0].cold.p.part === 'cold');
  assert.equal(b1.sides[0].cold.full, b1.sides[0].cold.p.T.sink * jsn1.parts.find((p) => p.kind === 'cold').share * 1e6);
  assert.equal(b1.sides[1].cold, null);
  assert.ok(b1.sides[1].rads.length > 0);

  // Class 1+ ship without radiators that has a real cold store AND an extra leading sink stays untouched
  const raw1 = structuredClone(HULLS['jsn-A-ship2']);
  assert.equal(raw1.cls, 1);
  assert.ok(!raw1.parts.some((p) => p.kind === 'radiator'));
  const sinkPart = { part: 'sink', kind: 'sink', name: 'Aux sink', p: [0, 0, 0], r: 3, share: 1, run: '', seats: 0, plate: null };
  const withSink = { ...raw1, parts: [sinkPart, ...raw1.parts] };
  const armedBase = armed(structuredClone(raw1), HABIT.jsn);
  const bBase = new Battle([armedBase, dress('exu-P-role5', [], null, null, 'jsn')], { seed: 5, sims: false });
  const armedWithSink = armed(withSink, HABIT.jsn);
  assert.equal(armedWithSink.parts[0].kind, 'sink', 'armed() leaves extra sink untouched on class-1 cold-store ship');
  assert.equal(armedWithSink.parts[0].share, 1, 'armed() does not multiply extra sink by D.cold on class-1 ship');
  const bWithSink = new Battle([armedWithSink, dress('exu-P-role5', [], null, null, 'jsn')], { seed: 5, sims: false });
  assert.equal(bWithSink.sides[0].cold.p.part, 'cold', 'Battle uses the real cold store, not the leading sink');
  assert.equal(bWithSink.sides[0].cold.full, bBase.sides[0].cold.full, 'cold store capacity is identical');
  const joinedWithSink = join([armedWithSink, armedBase]);
  const bJoined = new Battle([joinedWithSink, dress('exu-P-role5', [], null, null, 'jsn')], { seed: 5, sims: false });
  assert.equal(bJoined.sides[0].cold.full, bBase.sides[0].cold.full * 2, 'join() does not add extra sink to class-1 cold store');
});
