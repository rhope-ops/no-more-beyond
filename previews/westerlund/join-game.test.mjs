// The two joins in the real core of the world (game-core.js, game-systems.js). Run: node --test join-game.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from './game-core.js';
import { SYSTEMS } from './game-systems.js';
import run from './join-run.js';
import quests from './join-quests.js';

const eco = await import('./join-economy.js').then((m) => m.default, () => null); // the economy, when its branch is merged
const BASE = eco ? [...SYSTEMS.filter((s) => s.id !== 'trade'), eco] : SYSTEMS;

// a stand-in for the story system and for the things that a test has to make happen
const story = { id: 'story', v: 1, up: {}, after: ['run'], every: 0, start: () => ({}), asks: { mode: (w, my) => my.mode || 'campaign' }, acts: { end: (w, my, x, q) => { if (q.end === 'stay') my.mode = 'sandbox'; return { ok: x.say('story.end', { end: q.end }) }; }, wreck: (w, my, x) => ({ ok: x.lose(w.me.ship, 'test') }), say: (w, my, x, q) => ({ ok: x.say(q.kind, q.data) }) } };
const game = (seed, more = [story]) => { const g = new Game({ seed, systems: [...BASE, run, quests, ...more], guard: true }); g.days(12); return g; };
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
  g.w.me.at = g.view().run.home.at; assert.ok(!g.act('run', 'stay').ok && !g.act('run', 'leave').ok, 'the story decides while it is open'); g.act('story', 'end', { end: 'stay' }); g.days(2); assert.equal(g.view().run.mode, 'sandbox');
  g.w.me.at = g.view().run.home.at; assert.ok(g.act('run', 'leave').ok); assert.ok(!g.act('run', 'leave').ok); assert.ok(!g.act('run', 'lose', { step: 'nothing' }).ok);
});
const ship = (g) => g.w.ships[g.w.me.ship];
// a place that stocks this now, and another one of another owner: no test makes its own goods
const route = (g, good, kg) => { const l = Object.keys(g.w.places), from = l.find((p) => g.w.places[p].own && (g.w.places[p].store[good] || 0) >= kg); assert.ok(from, `nobody stocks ${kg} kg of ${good}`); return [from, l.find((p) => g.w.places[p].own && g.w.places[p].own !== g.w.places[from].own)]; };
test('a delivery whose giver is gone before the load is aboard fails, and nothing is paid', () => {
  const g = game(1), before = g.w.money.me, { cast } = put(g, [{ do: 'carry', role: 'from', to: 'to', goods: 'supplies', count: 1, text: 'x' }], { from: { then: 'skip', text: 'gone' } });
  g.act('story', 'say', { kind: 'person.gone', data: { person: cast.from.id } }); assert.equal(my(g).run.length, 0); assert.ok(!('test' in my(g).done)); assert.equal(g.w.money.me, before);
});
test('a load that is sold and then dropped costs its full worth, and the rest is a debt', () => {
  const g = game(3); g.x('map').use(g.w.me.ship, 'nevenite', ship(g).hold.nevenite || 0, 'the tank of the start'); const { at } = put(g, [{ do: 'carry', role: 'from', to: 'to', goods: 'nevenite', count: 2, text: 'x' }], {}, route(g, 'nevenite', 20)); g.w.me.at = at[0];
  assert.ok(g.act('quests', 'do', { key: 'k' }).ok); g.x('map').use(g.w.me.ship, 'nevenite', ship(g).hold.nevenite, 'sold'); const money = g.w.money.me; assert.ok(g.act('quests', 'drop', { key: 'k' }).ok);
  const lost = money - g.w.money.me + my(g).debts.reduce((n, d) => n + d.cr, 0); assert.ok(lost >= 4000 && lost >= (g.ask('trade', 'price', { at: at[0], good: 'nevenite' }) ?? 0) * 20, `${lost}`);
});
test('each freight on offer can be loaded when it is offered', () => {
  for (let seed = 1; seed <= 8; seed++) { const g = game(seed); for (const o of my(g).offers) for (const s of o.steps) if (s.do === 'carry' && s.to) { const c = o.cast[s.role], store = g.w.ships[c.id]?.hold || g.w.places[c.at].store; assert.ok(Object.values(store).some((kg) => kg > 0), `${o.id}: ${s.goods}`); } }
});
test('a ship that has moved is followed: the last place says where it went', () => {
  const g = game(2), ids = Object.keys(g.w.places), s = Object.keys(g.w.ships).find((k) => k !== g.w.me.ship && g.w.places[g.w.ships[k].at]), was = g.w.ships[s].at, to = ids.find((p) => p !== was);
  my(g).offers.push({ key: 'm', id: 'test', title: 't', pay: 100, cast: { target: { id: s, name: 'T', at: was, seen: g.w.day, faction: g.w.ships[s].own } }, steps: [{ do: 'board', role: 'target', text: 'x' }], lost: {} }); g.act('quests', 'take', { key: 'm' });
  g.w.ships[s].at = to; g.w.me.at = was; assert.match(g.act('quests', 'do', { key: 'm' }).why, /has left/); assert.equal(g.view().quests.running[0].at, to); g.w.me.at = to; assert.ok(g.act('quests', 'do', { key: 'm' }).ok);
});
test('a delivery has a last day, and a loaded freight is still delivered when its giver is gone', () => {
  const late = game(4), a = put(late, [{ do: 'carry', role: 'to', goods: 'supplies', count: 1, days: 3, text: 'x' }]); late.days(5); assert.equal(my(late).run.length, 0); assert.ok(!my(late).done.test); void a;
  const g = game(4), { cast, at } = put(g, [{ do: 'carry', role: 'from', to: 'to', goods: 'supplies', count: 1, days: 30, text: 'x' }], { from: { then: 'skip', text: 'gone' } }, route(g, 'supplies', 1000));
  g.w.me.at = at[0]; assert.ok(g.act('quests', 'do', { key: 'k' }).ok);
  g.act('story', 'say', { kind: 'person.gone', data: { person: cast.from.id } }); assert.equal(my(g).run.length, 1); assert.ok(!my(g).done.test, 'not done without the delivery');
  g.w.me.at = at[1]; assert.ok(g.act('quests', 'do', { key: 'k' }).ok); assert.ok('test' in my(g).done);
});
test('the pod cannot search', () => { const g = game(5); g.act('story', 'wreck'); assert.equal(g.act('run', 'search').why, 'You have no ship.'); });
test('in the pod no order of a quest throws, and a later cost waits', () => {
  const g = game(5); put(g, [{ do: 'carry', role: 'to', goods: 'supplies', count: 1, text: 'x' }]); g.act('story', 'wreck'); assert.equal(g.w.me.ship, null); assert.equal(g.act('quests', 'do', { key: 'k' }).why, 'You have no ship.');
  my(g).later.push({ due: g.w.day, text: 'y', cost: { crew: 1 }, cast: {} }); g.days(2); assert.equal(my(g).later.length, 1); g.save();
});
test('five years: offers, a delivery, a wreck and a stay, and the same save after load', () => {
  const g = game(1); let delivered = 0, offered = 0, wrecked = false, stayed = false;
  for (let day = 0; day < 5 * 365; day += 30) {
    g.w.fight = null; g.days(30); g.w.fight = null; offered += g.view().quests.offers.length;
    if (g.w.me.ship) for (const o of g.view().quests.offers) if (o.first.startsWith('Take ')) g.act('quests', 'take', { key: o.key });
    for (const q of g.view().quests.running) for (let i = 0; i < 3; i++) { const now = g.view().quests.running.find((r) => r.key === q.key); if (!now || !g.w.me.ship) break; g.w.me.at = now.at; const done = Object.keys(my(g).done).length, verb = now.verb; g.act('quests', 'do', { key: q.key, option: 0 }); if (verb === 'carry' && Object.keys(my(g).done).length > done) delivered++; g.w.fight = null; }
    if (day === 300) { wrecked = g.act('story', 'wreck').ok; g.act('rescue', 'wait'); g.days(60); }
    for (let i = 0; i < 4 && !stayed; i++) { const v = g.view().run; if (v.home) { g.w.me.at = v.home.at; g.act('story', 'end', { end: 'stay' }); stayed = g.view().run.mode === 'sandbox'; } else { g.w.me.at = v.leads[0].at; g.act('run', 'search'); } g.w.fight = null; }
  }
  assert.ok(offered > 100 && delivered > 0 && wrecked && stayed, `${offered} ${delivered} ${wrecked} ${stayed}`);
  const text = g.save(); assert.equal(Game.load(text, { systems: [...BASE, run, quests, story] }).save(), text);
});
const freight = (g, lost, good = 'supplies', count = 1) => { const r = put(g, [{ do: 'carry', role: 'from', to: 'to', goods: good, count, text: 'x' }, { do: 'talk', role: 'to', text: 'y' }], lost, route(g, good, count * 1000)); g.w.me.at = r.at[0]; assert.ok(g.act('quests', 'do', { key: 'k' }).ok); return r; };
test('a loaded freight is never free: the giver is razed and the quest fails, and the load goes back or is paid', () => {
  const g = game(4), { cast, at } = freight(g, { from: { then: 'fail', text: 'gone' } }), aboard = ship(g).hold.supplies || 0, money = g.w.money.me;
  g.x('map').raze(at[0], 'test'); g.act('story', 'say', { kind: 'person.gone', data: { person: cast.from.id } }); assert.equal(my(g).run.length, 0);
  const paid = money - g.w.money.me + my(g).debts.reduce((n, d) => n + d.cr, 0); assert.ok((ship(g).hold.supplies || 0) <= aboard - 1000 || paid > 0, `${aboard} ${paid}`);
});
test('a lost role that leads past a delivery pays nothing', () => {
  const g = game(4), { cast } = freight(g, { from: { then: 2, text: 'gone' } }); g.act('story', 'say', { kind: 'person.gone', data: { person: cast.from.id } });
  g.w.me.at = g.w.places[cast.to.at] ? cast.to.at : g.w.me.at; g.act('quests', 'do', { key: 'k' }); assert.ok(!('test' in my(g).done)); assert.equal(my(g).run.length, 0);
});
test('when the world gets more star systems, the leads move one time and then stay', () => {
  const g = game(2); const y = g.x('map').system({ name: 'Second', seed: 1, pos: [0, 0, 0] }); g.days(1); const before = JSON.stringify(g.w.sys.run.at); for (let i = 0; i < 12; i++) assert.ok(g.x('map').place({ name: `Far ${i}`, kind: 'rock', hex: `${y}.o:${i * 3},0` }), 'a place in the new system'); g.days(1); assert.notEqual(JSON.stringify(g.w.sys.run.at), before, 'the new places get leads'); const was = JSON.stringify(g.w.sys.run.at); g.days(10); assert.equal(JSON.stringify(g.w.sys.run.at), was);
});
test('a system that asks the run while the game starts gets an answer', () => {
  const early = { id: 'leaders', v: 1, up: {}, after: ['map'], every: 0, start: (w, x) => ({ holds: x.ask('run', 'holds', {}) }) }; assert.doesNotThrow(() => game(1, [story, early]));
});
test('an order with a wrong argument is refused and does not throw', () => {
  const g = game(1); put(g, [{ do: 'choose', role: 'from', text: 'x', options: [{ text: 'a', cost: { days: 1 } }, { text: 'b', cost: { days: 2 } }] }]); g.w.me.at = my(g).run[0].cast.from.at;
  for (const option of ['length', 'map', 1.5, -1, null]) assert.equal(g.act('quests', 'do', { key: 'k', option }).ok, false, `${option}`);
  for (const [sys, name] of [['quests', 'take'], ['quests', 'do'], ['quests', 'drop'], ['run', 'give'], ['run', 'refuse'], ['run', 'lose']]) assert.doesNotThrow(() => g.act(sys, name, null), `${sys} ${name}`);
});
test('a load that is partly gone costs only the missing part', () => {
  const g = game(4), { at } = freight(g, {}); g.x('map').use(g.w.me.ship, 'supplies', 100, 'sold'); ship(g).hold.supplies = Math.min(ship(g).hold.supplies, 900);
  const money = g.w.money.me, aboard = ship(g).hold.supplies; assert.ok(g.act('quests', 'drop', { key: 'k' }).ok); const paid = money - g.w.money.me + my(g).debts.reduce((n, d) => n + d.cr, 0);
  assert.equal(aboard - (ship(g).hold.supplies || 0), 900); assert.ok(paid > 0 && paid < 2000, `${paid}`); assert.ok(at.length);
});
test('a fight step starts a fight, and a beaten target ends the step', () => {
  const g = game(2), s = Object.keys(g.w.ships).find((k) => k !== g.w.me.ship && g.w.ships[k].state !== 'wreck' && g.w.places[g.w.ships[k].at]), at = g.w.ships[s].at;
  my(g).offers.push({ key: 'f', id: 'test', title: 't', pay: 100, cast: { target: { id: s, name: 'T', at, seen: g.w.day, faction: g.w.ships[s].own } }, steps: [{ do: 'destroy', role: 'target', text: 'x' }], lost: { target: { then: 'fail', text: 'gone' } } });
  g.act('quests', 'take', { key: 'f' }); g.w.me.at = at; assert.ok(g.act('quests', 'do', { key: 'f' }).fight && g.w.fight); g.end({ won: 0, lost: [s] }); assert.ok('test' in my(g).done);
});
test('a word reaches a ship by radio where it was seen last; a tow needs the ship', () => {
  for (const [verb, ok] of [['talk', true], ['salvage', false]]) {
    const g = game(2), s = Object.keys(g.w.ships).find((k) => k !== g.w.me.ship && g.w.places[g.w.ships[k].at]), was = g.w.ships[s].at, to = Object.keys(g.w.places).find((p) => p !== was && g.w.places[p].system === g.w.places[was].system);
    my(g).offers.push({ key: 'r', id: 'test', title: 't', pay: 100, cast: { a: { id: s, name: 'T', at: was, seen: g.w.day, faction: g.w.ships[s].own } }, steps: [{ do: verb, role: 'a', text: 'x' }], lost: {} });
    g.act('quests', 'take', { key: 'r' }); g.w.ships[s].at = to; g.w.me.at = was; assert.equal(g.act('quests', 'do', { key: 'r' }).ok, ok, verb);
  }
});
