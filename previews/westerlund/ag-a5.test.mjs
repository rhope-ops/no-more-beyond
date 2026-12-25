// AG-A5 small faults: each test must fail before its repair. Run: node --test previews/westerlund/ag-a5.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { faults } from './quests.js';
import leaders from './join-leaders.js';
import story from './join-story.js';
import { hexAt } from './game-hex.js';

test('AG-A5 #1: a moon marked done (claimed by a structure) cannot be mined', () => {
  const g = create({ seed: 1 });
  const k = hexAt(g.w, g.w.me.at);
  g.w.sys.me.meet = null;
  g.w.sys.me.find = 'moon';
  g.x('test').mark(k, { done: true });
  const a = g.act('me', 'mine');
  assert.equal(a.ok, false, 'claimed moon must refuse mine');
  assert.equal(g.w.sys.me.find, null);
});

test('AG-A5 #2a: story gives the first tank of nevenite one time, full and with no debt' /* the coordinator, 2026-12-24: the first tank is the player's, as the ship is */, () => {
  const g = create({ seed: 1, systems: [...create({ seed: 1 }).systems, story] });
  g.days(2);
  g.w.sys.me.meet = null;
  const oldNev = g.w.ships[g.w.me.ship].hold.nevenite || 0;
  assert.ok(g.act('story', 'begin', { bg: 'gfd.heir' }).ok);
  const kg = () => g.w.ships[g.w.me.ship].hold.nevenite || 0; assert.ok(oldNev < 260); assert.equal(kg(), 260); assert.equal(g.w.sys.story.state.debt, 0); assert.ok(!g.act('story', 'begin', { bg: 'gfd.heir' }).ok); assert.equal(kg(), 260);
});

test('AG-A5 #2b: leaders acts omit quest, seat, and did', () => {
  for (const k of ['quest', 'seat', 'did']) assert.equal(k in leaders.acts, false, `${k} must not be in leaders.acts`);
});

test('AG-A5 #2c: story and leaders acts refuse null without throwing', () => {
  const g = create({ seed: 1, systems: [...create({ seed: 1 }).systems, story] });
  g.days(1);
  g.w.sys.me.meet = null;
  assert.doesNotThrow(() => g.act('story', 'begin', null));
  assert.doesNotThrow(() => g.act('story', 'end', null));
  for (const k of Object.keys(leaders.acts)) {
    const r = g.act('leaders', k, null);
    assert.equal(typeof r.ok, 'boolean', `leaders.${k}(null) must return { ok }`);
    assert.equal(r.ok, false, `leaders.${k}(null) must refuse`);
  }
});

test('AG-A5 #2d: story.begin refuses in the middle of a trip', () => {
  const g = create({ seed: 1, systems: [...create({ seed: 1 }).systems, story] });
  g.days(1);
  g.w.sys.me.meet = null;
  g.w.sys.me.trip = { to: 'p2', from: g.w.me.at, day0: g.w.day, due: g.w.day + 5, n: 0, stops: [] };
  const r = g.act('story', 'begin', { bg: 'gfd.heir' });
  assert.equal(r.ok, false, 'story.begin must refuse mid-trip');
  assert.match(r.why, /trip|port|way/i);
});

test('AG-A5 #3: quests faults() rejects a quest with two carry or tow steps', () => {
  const q = {
    id: 'two-moves',
    title: 'Two moves',
    needs: { a: 'kind:station', b: 'kind:station' },
    steps: [
      { do: 'carry', role: 'a', to: 'b', goods: 'parts', count: 1, text: 'Move {goods} from {a} to {b}.' },
      { do: 'tow', role: 'a', to: 'b', text: 'Tow {a} to {b}.' },
    ],
  };
  assert.ok(faults(q).some((s) => /carry|tow/i.test(s)), `expected carry/tow fault, got: ${JSON.stringify(faults(q))}`);
});
