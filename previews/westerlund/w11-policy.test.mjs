// node --test previews/westerlund/w11-policy.test.mjs   W11: own group policy (prey, captives) is read in each robbery of the own group
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { rob, newPirates } from './pirates.js';
import { newLaw } from './law.js';

test('W11: own group policy prey and captives affect robberies ("release" vs "take")', () => {
  const runCase = (captives, prey = 'any', pSeed = 1) => {
    const g = create({ seed: 11 }), my = g.w.sys.pirates;
    const grp = my.P.groups.find((q) => !q.over);
    assert.ok(grp);
    my.me.group = grp.id;
    grp.boss = 'player';
    grp.with ??= { id: 'player', ships: 1, power: 0.2 };
    const rPol = g.act('pirates', 'prey', { who: prey, captives });
    assert.ok(rPol.ok, rPol.why);
    g.day();
    // Run a direct robbery with the synced group using a fixed load
    const P = newPirates(pSeed), L = newLaw(pSeed);
    const W = {
      day: 1,
      sites: { [grp.at]: { i: grp.at, own: 'exu', hide: 0.2 } },
      near: { [grp.at]: [] },
      fleets: () => [],
      worn: () => 0,
      goods: { parts: 1000 },
      rob: () => 5000,
      pay: () => 0,
      harm: () => {},
      way: () => 1,
    };
    const gCopy = structuredClone(grp);
    gCopy.held = [];
    const out = rob(P, W, L, gCopy, { id: 'load1', f: 'exu', worth: 10000, guard: 0, kind: 'trader' }, { demand: false, must: true });
    return { policy: grp.policy, out, held: gCopy.held.length, letGo: P.count['let people go'] || 0, taken: P.count['people taken'] || 0 };
  };
  let rel = null, tak = null;
  for (let s = 1; s <= 20; s++) {
    const a = runCase('release', 'trader', s);
    const b = runCase('take', 'kilo', s);
    if (a.out.how === 'robbed' && b.out.how === 'robbed') { rel = a; tak = b; break; }
  }
  assert.ok(rel && tak, 'expected at least one successful robbery in seeds 1..20');
  assert.deepEqual(rel.policy, { prey: 'trader', captives: 'release' }, 'policy must sync to own group');
  assert.deepEqual(tak.policy, { prey: 'kilo', captives: 'take' }, 'policy must sync to own group');
  assert.equal(rel.out.took, false, 'release policy must not take captives');
  assert.equal(rel.held, 0, 'release policy must hold 0 captives');
  assert.equal(tak.out.took, true, 'take policy must take captives');
  assert.ok(tak.held > 0, 'take policy must add captives to g.held');
  assert.notEqual(rel.out.took, tak.out.took, 'release and take must give different results');
});
