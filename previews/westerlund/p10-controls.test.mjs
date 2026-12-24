// Red-before-fix test for P10: missing controls (protect inform/refuse, ransom force/carry, amnesty betray+faction, wish use/refuse) and real-world ransom creation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { TABS, gang, data } from './game-panels.js';

function controlsOf(html, form = {}) {
  return [...html.matchAll(/data-do="x\|([^|]+)\|([^|]+)\|([^"]*)"/g)].map(([, sys, act, t]) => ({ sys, act, o: data(sys, act, t, form) }));
}

test('P10: gang() and Law tab expose protect inform/refuse, ransom force/carry, amnesty betray+faction, wish use/refuse', () => {
  const g = create({ seed: 1 });
  const v = g.view();
  v.pirates = {
    ...(v.pirates || {}),
    met: { group: 'g1', leader: 'Ada', ships: [{}], choices: [] },
    deals: {
      hot: [], dens: [], protect: [], bait: null, escort: null,
      ransoms: [{ id: 'r1', faction: 'exu', people: 3, cr: 4500, until: 999 }],
      policy: { prey: 'any', captives: 'ransom', rep: 0 },
    },
    wanted: [],
  };
  const html = gang(v, { form: { pirAmnF: 'gfd' } }) + TABS.find((t) => t.id === 'law').html(v, { form: { pirAmnF: 'gfd' } });
  const c = controlsOf(html, { pirAmnF: 'gfd' });
  const has = (act, fn) => c.some((x) => x.sys === 'pirates' && x.act === act && fn(x.o));
  assert.ok(has('protect', (o) => o.how === 'inform'), 'missing protect inform');
  assert.ok(has('protect', (o) => o.how === 'refuse'), 'missing protect refuse');
  assert.ok(has('ransom', (o) => o.how === 'force'), 'missing ransom force');
  assert.ok(has('ransom', (o) => o.how === 'carry'), 'missing ransom carry');
  assert.ok(has('amnesty', (o) => o.how === 'betray' && o.faction === 'gfd'), 'missing amnesty betray + faction');
  assert.ok(has('amnesty', (o) => o.how === 'true' && o.faction === 'gfd'), 'missing amnesty true + faction');
  assert.ok(has('wish', (o) => o.how === 'use'), 'missing wish use');
  assert.ok(has('wish', (o) => o.how === 'refuse'), 'missing wish refuse');
});

test('P10/W9: pirate group holding captives creates a ransom entry in view().pirates.deals.ransoms', () => {
  const g = create({ seed: 1 });
  const my = g.w.sys.pirates;
  // Find or simulate a group that took people in a robbery (pirates.js:91 pushes onto g.held)
  const grp = my.P.groups.find((q) => !q.over);
  assert.ok(grp, 'expected at least one living pirate group');
  grp.held.push({ f: 'exu', n: 4, day: g.w.day });
  g.days(1);
  const rs = g.view().pirates.deals.ransoms;
  const hit = rs.find((q) => q.faction === 'exu' && q.people === 4 && q.cr === 6000);
  assert.ok(hit, `expected ransom from g.held, got ${JSON.stringify(rs)}`);
  assert.ok(Number.isFinite(hit.until) && hit.until > g.w.day, 'ransom must have a future last day');
});
