// The two joins in the real core of the world (game-core.js, game-systems.js). Run: node --test join-game.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from './game-core.js';
import { SYSTEMS } from './game-systems.js';
import run from './join-run.js';
import quests from './join-quests.js';

// a stand-in for the story system and for the things that a test has to make happen
const story = { id: 'story', v: 1, up: {}, after: ['run'], every: 0, start: () => ({}), asks: { mode: () => 'campaign' }, acts: { wreck: (w, my, x) => ({ ok: x.lose(w.me.ship, 'test') }), say: (w, my, x, q) => ({ ok: x.say(q.kind, q.data) }) } };
const game = (seed, more = [story]) => { const g = new Game({ seed, systems: [...SYSTEMS, run, quests, ...more], guard: true }); g.days(12); return g; };
const my = (g) => g.w.sys.quests;
// a quest made by hand, so that one rule is tried alone
const put = (g, steps, lost = {}, at = Object.keys(g.w.places)) => { const own = g.w.places[at[0]].own || 'spc', cast = { from: { id: `${at[0]}#s`, name: 'A', at: at[0], faction: own }, to: { id: `${at[1]}#s`, name: 'B', at: at[1], faction: own } }; my(g).offers.push({ key: 'k', id: 'test', title: 't', pay: 500, cast, steps, lost }); assert.ok(g.act('quests', 'take', { key: 'k' }).ok); return { cast, at }; };
test('the world offers quests of each kind that it can fill', () => { for (let seed = 1; seed <= 4; seed++) assert.ok(game(seed).view().quests.offers.length >= 3, `seed ${seed}`); });
test('a wreck reaches the run, and the Demiurge piece is lost with the ship', () => {
  const g = game(2); g.act('story', 'say', { kind: 'demi.taken', data: { id: 'piece' } }); g.act('story', 'say', { kind: 'demi.found', data: { place: 'p1' } }); assert.deepEqual(g.view().run.holds, ['piece']); g.save();
  assert.ok(g.act('story', 'wreck').ok); assert.equal(g.w.sys.run.state.wrecks, 1); assert.deepEqual(g.view().run.holds, []);
});
test('the mode comes from the story, the lead names its place, and the campaign can stay', () => {
  const g = game(3); assert.equal(g.view().run.mode, 'campaign');
  for (const l of g.view().run.leads) assert.ok(l.text.includes(g.w.places[l.at].name), l.text);
  for (let i = 0; i < 300 && !g.view().run.home; i++) { g.w.me.at = g.view().run.leads[0].at; g.act('run', 'search'); g.w.fight = null; }
  g.w.me.at = g.view().run.home.at; assert.ok(g.act('run', 'stay').ok); g.days(2); assert.equal(g.view().run.mode, 'sandbox');
  g.w.me.at = g.view().run.home.at; assert.ok(g.act('run', 'leave').ok); assert.ok(!g.act('run', 'leave').ok); assert.ok(!g.act('run', 'lose', { step: 'nothing' }).ok);
});
test('a delivery has a last day, and a loaded freight is still delivered when its giver is gone', () => {
  const late = game(4), a = put(late, [{ do: 'carry', role: 'to', goods: 'supplies', count: 1, days: 3, text: 'x' }]); late.days(5); assert.equal(my(late).run.length, 0); assert.ok(!my(late).done.test); void a;
  const g = game(4), { cast, at } = put(g, [{ do: 'carry', role: 'from', to: 'to', goods: 'supplies', count: 1, days: 30, text: 'x' }], { from: { then: 'skip', text: 'gone' } });
  g.x('map').make(at[0], 'supplies', 5000, 'test'); g.w.me.at = at[0]; assert.ok(g.act('quests', 'do', { key: 'k' }).ok);
  g.act('story', 'say', { kind: 'person.gone', data: { person: cast.from.id } }); assert.equal(my(g).run.length, 1); assert.ok(!my(g).done.test, 'not done without the delivery');
  g.w.me.at = at[1]; assert.ok(g.act('quests', 'do', { key: 'k' }).ok); assert.ok('test' in my(g).done);
});
test('in the pod no order of a quest throws, and a later cost waits', () => {
  const g = game(5); put(g, [{ do: 'carry', role: 'to', goods: 'supplies', count: 1, text: 'x' }]); g.act('story', 'wreck'); assert.equal(g.w.me.ship, null); assert.equal(g.act('quests', 'do', { key: 'k' }).why, 'You have no ship.');
  my(g).later.push({ due: g.w.day, text: 'y', cost: { crew: 1 }, cast: {} }); g.days(2); assert.equal(my(g).later.length, 1); g.save();
});
test('five years: offers, a delivery, a wreck and a stay, and the same save after load', () => {
  const g = game(1); let delivered = 0, offered = 0, wrecked = false, stayed = false;
  for (let day = 0; day < 5 * 365; day += 30) {
    g.w.fight = null; g.days(30); g.w.fight = null; offered += g.view().quests.offers.length;
    if (g.w.me.ship) for (const o of g.view().quests.offers) if (o.first.startsWith('Take ')) g.act('quests', 'take', { key: o.key });
    for (const q of g.view().quests.running) for (let i = 0; i < 2; i++) { const now = g.view().quests.running.find((r) => r.key === q.key); if (!now || !g.w.me.ship) break; g.w.me.at = now.at; const s = my(g).run.find((r) => r.key === q.key), c = s.steps[s.i]; if (c.do === 'carry') g.x('map').make(s.loaded || !c.to ? g.w.me.ship : now.at, c.goods === 'water' ? 'supplies' : c.goods === 'raremetal' ? 'rare' : c.goods, (c.count || 0) * 1000, 'test'); const done = Object.keys(my(g).done).length; g.act('quests', 'do', { key: q.key, option: 0 }); if (c.do === 'carry' && Object.keys(my(g).done).length > done) delivered++; g.w.fight = null; }
    if (day === 300) { wrecked = g.act('story', 'wreck').ok; g.act('rescue', 'wait'); g.days(60); }
    for (let i = 0; i < 4 && !stayed; i++) { const v = g.view().run; if (v.home) { g.w.me.at = v.home.at; stayed = g.act('run', 'stay').ok; } else { g.w.me.at = v.leads[0].at; g.act('run', 'search'); } g.w.fight = null; }
  }
  assert.ok(offered > 100 && delivered > 0 && wrecked && stayed, `${offered} ${delivered} ${wrecked} ${stayed}`);
  const text = g.save(); assert.equal(Game.load(text, { systems: [...SYSTEMS, run, quests, story] }).save(), text);
});
