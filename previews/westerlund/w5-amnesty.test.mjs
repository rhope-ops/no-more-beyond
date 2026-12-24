// W5 proof test: true amnesty removes group from piracy; betray fights faction & spreads word; standing paid once per group.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { hexAt } from './game-hex.js';

function readyTwoGroups(seed) {
  const g = create({ seed }), w = g.w, my = w.sys.pirates;
  for (let i = 0; i < 40; i++) {
    g.day(); if (w.fight) g.auto(); w.sys.me.meet = null; my.talk = null;
    const live = my.P.groups.filter((k) => !k.over && !k.to && w.ships[k.lead]?.at);
    if (live.length >= 2 && i > 4) return { g, w, my, q1: live[0], q2: live[1] };
  }
  throw new Error('need two pirate groups');
}

test('W5a: true amnesty takes the group out of piracy and pays standing once per group', () => {
  const { g, w, my, q1 } = readyTwoGroups(3);
  const shipIds = q1.ships.map((s) => s.id);
  w.ships[w.me.ship].at = w.me.at = w.ships[q1.lead].at;
  const log0 = g.log.length;
  const stBefore = w.standing['exu|me'] || w.standing['me|exu'] || 0;
  const a = g.act('pirates', 'amnesty', { group: q1.id, faction: 'exu', how: 'true' });
  assert.ok(a.ok, a.why);
  assert.equal(q1.over, 'amnesty', 'group must leave piracy');
  assert.ok(!my.P.groups.includes(q1), 'group removed from active pirate list');
  assert.ok(shipIds.every((id) => w.ships[id]?.own !== 'pir'), 'ships leave pirate ownership');
  assert.ok(g.log.slice(log0).some((e) => (e.kind === 'deed' || e.kind === 'standing') && e.b === 'exu' && e.change === 3 && e.why === 'carried amnesty'), 'standing deed emitted once for true amnesty');
  g.days(5);
  const stAfter = w.standing['exu|me'] || w.standing['me|exu'] || 0;
  assert.ok(stAfter > stBefore, 'standing paid for true amnesty');
  // Calling amnesty again for a different faction on the same group must fail
  q1.over = undefined;
  my.P.groups.push(q1);
  const a2 = g.act('pirates', 'amnesty', { group: q1.id, faction: 'gfd', how: 'betray' });
  assert.equal(a2.ok, false, 'standing must be paid only once per group across all factions');
});

test('W5b: betray leads group into a fight with that faction and other groups hear of it', () => {
  const { g, w, my, q1, q2 } = readyTwoGroups(3);
  w.ships[w.me.ship].at = w.me.at = w.ships[q1.lead].at;
  q2.knows.player = 2;
  // nobody of that faction is here: there is nobody to betray the group to, and nothing changes
  const here = hexAt(w, q1.lead);
  for (const id in w.ships) if (w.ships[id].own === 'exu' && w.ships[id].at != null && hexAt(w, id) === here) w.ships[id].at = w.sys.war.home.exu;
  const none = g.act('pirates', 'amnesty', { group: q1.id, faction: 'exu', how: 'betray' });
  assert.equal(none.ok, false, 'a betrayal needs ships of that faction here');
  assert.ok(!q1.betrayed && q2.heardBetrayal == null && q2.knows.player === 2, 'a refusal changes nothing');
  g.x('test').ship({ hull: 'exu-P-role1', own: 'exu', at: w.ships[q1.lead].at, crew: 12 }); g.drain();
  const hadLog = g.log.length;
  const a = g.act('pirates', 'amnesty', { group: q1.id, faction: 'exu', how: 'betray' });
  assert.ok(a.ok, a.why);
  assert.ok(a.clashed && q1.betrayed, 'betray must lead group into a fight with the faction');
  const events = g.log.slice(hadLog);
  assert.ok(events.some((e) => e.kind === 'crime' && e.by === 'pir' && e.victim === 'exu') || events.some((e) => e.kind === 'fight.end'), 'fight/clash event recorded');
  assert.ok(q2.heardBetrayal != null, 'other pirate groups must hear of the betrayal');
  assert.ok((q2.knows.player || 0) < 2, 'other pirate groups trust player less after betrayal');
  // Standing only once per group
  const a2 = g.act('pirates', 'amnesty', { group: q1.id, faction: 'gfd', how: 'betray' });
  assert.equal(a2.ok, false, 'cannot betray same group again for standing');
});
