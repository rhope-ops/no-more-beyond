// Tests of the two joins, with a stand-in for the core of the world (the real one is not there yet). Run: node --test join-campaign.test.mjs
// The shared part of the world is frozen: a join that writes there, and not through a tool, throws.
import test from 'node:test';
import assert from 'node:assert/strict';
import run from './join-run.js';
import quests from './join-quests.js';
import { sampleWorld } from './quest-world.js';
import { random } from './quests.js';
import { HULLS } from './intel-data.js';
const BIG = Object.keys(HULLS).find((h) => HULLS[h].cls === 3);

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
function core(seed, mine, hold = {}) {
  const s = sampleWorld(seed), places = {}, ships = { me: { hull: BIG, own: 'me', crew: 8, hold, state: 'ok' } }, log = [], events = [];
  for (const t of s.things) { if (t.tags.includes('kind:place')) places[t.id] = { name: t.name, tags: t.tags }; else if (t.tags.includes('kind:ship')) ships[t.id] = { own: t.faction, at: t.place, state: 'ok' }; }
  const w = { seed, day: 0, me: { ship: 'me', at: 'place/0', faction: 'nmb' }, places: freeze(places), ships, standing: {}, sys: { ...mine } };
  const r = random(`core/${seed}`), tool = (name) => (...a) => { log.push([name, ...a]); return true; };
  const x = { r, things: () => structuredClone(s.things), rel: (a, b) => s.standing[`${a}|${b}`] || s.standing[`${b}|${a}`] || 'none', say: (kind, data) => events.push([kind, data]), ask: () => null };
  for (const n of ['move', 'make', 'use', 'pay', 'harm', 'set', 'stand']) x[n] = tool(n);
  freeze(w.ships); freeze(w.standing);
  return { w, x, log, events };
}
const plain = (o) => assert.deepEqual(JSON.parse(JSON.stringify(o)), o);
const days = (c, sys, my, n) => { for (let i = 0; i < n; i++) { sys.step(c.w, my, c.x); c.w.day++; } };
// flies to the place and acts, until the run has its end
function search(c, my, seed) {
  const r = random(`t/${seed}`);
  for (let i = 0; i < 400 && !my.state.ended; i++) {
    const v = run.view(c.w, my); if (v.home) { c.w.me.at = v.home.at; assert.ok(run.acts.leave(c.w, my, c.x).ok); break; }
    const l = v.leads[Math.floor(r() * v.leads.length)]; c.w.me.at = l.at; assert.ok(run.acts.search(c.w, my, c.x).ok);
  }
}
test('the run goes to its end in the world, also after save and load, and one seed gives one result', () => {
  for (let seed = 0; seed < 40; seed++) {
    const once = (load) => { const c = core(seed), my = run.start(c.w, c.x); c.w.me.at = run.view(c.w, my).leads[0].at; run.acts.search(c.w, my, c.x); const kept = load ? JSON.parse(JSON.stringify(my)) : my; plain(kept); search(c, kept, seed); assert.ok(kept.state.ended, `seed ${seed}`); plain(kept); return kept; };
    assert.deepEqual(once(true), once(false));
  }
});
test('the hunt starts when word comes home, and stops after a gift', () => {
  const c = core(3), my = run.start(c.w, c.x); run.on['demi.taken'](c.w, my, c.x, { id: 'latch' });
  run.on['demi.seen'](c.w, my, c.x, { how: 'use', by: 'exu', away: true }); days(c, run, my, 1); assert.deepEqual(run.view(c.w, my).hunters, []);
  days(c, run, my, 9); assert.deepEqual(run.view(c.w, my).hunters, ['exu']); assert.ok(c.log.some((e) => e[0] === 'stand' && e[1] === 'exu'));
  assert.ok(run.acts.give(c.w, my, c.x, { to: 'gfd', thing: 'latch' }).ok); days(c, run, my, 20); assert.deepEqual(run.view(c.w, my).hunters, []); plain(my);
});
// a ship with some of each good, and places that have all of them, so the stand-in never refuses a load
const ALL = ['food', 'ore', 'supplies', 'fuel', 'parts', 'rare', 'gas', 'electronics', 'salvage', 'nevenite', 'xenotech'];
const stub = (seed) => { const c = core(seed, {}, Object.fromEntries(ALL.map((g) => [g, g === 'nevenite' ? 4000 : 2e6]))), stock = Object.fromEntries(ALL.map((g) => [g, 1e9])); c.w.places = Object.fromEntries(Object.entries(c.w.places).map(([k, p]) => [k, { ...p, store: stock }])); return c; };
test('quests of the world can be taken and played to their end through the tools, and defeating the target finishes the task', () => {
  let done = 0, taken = 0;
  for (let seed = 0; seed < 30; seed++) {
    const c = stub(seed), my = quests.start(c.w, c.x); days(c, quests, my, 1); assert.ok(my.offers.length, `seed ${seed}`);
    for (const o of quests.view(c.w, my).offers) { assert.ok(quests.acts.take(c.w, my, c.x, { key: o.key }).ok); taken++; }
    for (let i = 0; i < 40 && my.run.length; i++) for (const q of [...quests.view(c.w, my).running]) {
      const m = my.run.find((r) => r.key === q.key); if (!m) continue; c.w.me.at = q.at;
      if (q.verb === 'destroy' || q.verb === 'disable') quests.on['ship.lost'](c.w, my, c.x, { ship: m.cast[m.steps[m.i].role].id, by: 'me' });
      else assert.ok(quests.acts.do(c.w, my, c.x, { key: q.key, option: 0 }).ok, `${m.id}, step ${m.i + 1}: ${q.step}`);
    }
    assert.equal(my.run.length, 0, `seed ${seed}`); done += Object.keys(my.done).length; plain(my);
  }
  assert.ok(done > 30, `${done} of ${taken}`);
});
test('a dropped freight gives the load back, and a role that is gone does not leave its step open', () => {
  const c = stub(2), my = quests.start(c.w, c.x), cast = { from: { id: 'a', name: 'A', at: 'place/0', faction: 'spc' }, to: { id: 'b', name: 'B', at: 'place/1' } };
  my.run.push({ key: 'k', id: 'freight', pay: 0, cast, i: 0, gone: [], loaded: 0, said: '', lost: { from: { then: 'skip', text: 'gone' } }, steps: [{ do: 'carry', role: 'from', to: 'to', goods: 'ore', count: 5 }] });
  assert.ok(quests.acts.do(c.w, my, c.x, { key: 'k' }).ok); assert.ok(quests.acts.drop(c.w, my, c.x, { key: 'k' }).ok); assert.equal(c.log.filter((e) => e[0] === 'move').length, 2);
  my.run.push({ key: 's', id: 's', pay: 0, cast, i: 0, gone: [], loaded: 0, said: '', lost: { from: { then: 'skip', text: 'gone' } }, steps: [{ do: 'talk', role: 'from' }, { do: 'go', role: 'to' }] });
  quests.on['person.gone'](c.w, my, c.x, { person: 'a' }); assert.equal(my.run.at(-1).i, 1);
});
test('the view of a quest shows the price of a choice and nothing that comes later', () => {
  const c = core(1), my = quests.start(c.w, c.x); days(c, quests, my, 1); assert.ok(!JSON.stringify(quests.view(c.w, my)).includes('later'));
});
test('a place that is gone does not end the run, many star systems get one step each, and a Xenoform is not a hunter in the view', () => {
  const c = core(5), my = run.start(c.w, c.x), lead = run.view(c.w, my).leads[0]; c.w.places = { ...c.w.places }; delete c.w.places[lead.at]; run.on['place.lost'](c.w, my, c.x, { place: lead.at }); assert.notEqual(run.view(c.w, my).leads[0].at, lead.at);
  const many = { seed: 9, sys: {}, places: Object.fromEntries(Array.from({ length: 72 }, (_, i) => [`p${i}`, { system: i % 24 }])) }, m = run.start(many, c.x), at = Object.values(m.at); assert.equal(new Set(at.map((id) => many.places[id].system)).size, at.length);
  run.on['demi.taken'](c.w, my, c.x, { id: 'piece' }); run.on['demi.seen'](c.w, my, c.x, { how: 'use', by: 'xft', away: true }); days(c, run, my, 2); assert.deepEqual(run.view(c.w, my).hunters, []);
});
test('when the leaders say who knows, their list is the truth and the rung of a faction that is away stays', () => {
  const c = core(3); let list = [{ f: 'exu' }]; c.x.ask = (to, what) => (to === 'leaders' && what === 'hunts' ? list : null);
  const my = run.start(c.w, c.x); run.on['demi.taken'](c.w, my, c.x, { id: 'piece' }); days(c, run, my, 1); assert.deepEqual(run.view(c.w, my).hunters, ['exu']);
  run.acts.refuse(c.w, my, c.x, { f: 'exu' }); list = []; days(c, run, my, 1); assert.deepEqual(run.view(c.w, my).hunters, []); list = [{ f: 'exu' }]; days(c, run, my, 1); assert.equal(run.asks.acts(c.w, my, { f: 'exu' })[0], 'line');
});
test('the campaign hands over a work, and its last choice ends or keeps the run', () => {
  const c = core(3), my = run.start(c.w, c.x); run.on['story.work'](c.w, my, c.x, { work: 'give', faction: 'gfd' }); assert.deepEqual(my.hunt.holds, []); assert.equal(my.hunt.friend, 'gfd');
  run.on['story.work'](c.w, my, c.x, { work: 'leave' }); assert.deepEqual(my.hunt.holds, []); run.on['story.work'](c.w, my, c.x, { work: 'keep' }); assert.equal(my.hunt.holds.length, 1);
  my.state.mode = 'campaign'; run.on['story.end'](c.w, my, c.x, { end: 'leave' }); assert.ok(!my.state.ended, 'no end before the home world is found');
  for (let i = 0; i < 400 && !run.view(c.w, my).home; i++) { c.w.me.at = run.view(c.w, my).leads[0].at; run.acts.search(c.w, my, c.x); }
  const other = JSON.parse(JSON.stringify(my)); run.on['story.end'](c.w, my, c.x, { end: 'stay' }); assert.equal(my.state.mode, 'sandbox'); run.on['story.end'](c.w, other, c.x, { end: 'leave' }); assert.ok(other.state.ended);
});
test('a question before the start gets an empty answer and does not throw', () => {
  for (const sys of [run, quests]) for (const [name, ask] of Object.entries(sys.asks)) for (const my of [undefined, {}]) assert.doesNotThrow(() => ask({}, my, { f: 'exu' }), `${sys.id} ${name}`);
  assert.deepEqual(run.asks.holds({}, undefined), []);
});
test('a finished quest names its giver, a taken target is a defeated one, and a ship on its way has a port and a day', () => {
  const c = stub(2), my = quests.start(c.w, c.x), id = Object.keys(c.w.ships).find((s) => s !== c.w.me.ship), cast = { foe: { id, name: 'F', at: 'place/0', faction: 'gfd' } }, q = (key, how) => ({ key, id: key, pay: 0, cast, i: 0, gone: [], loaded: 0, said: '', lost: {}, steps: [{ do: how, role: 'foe', text: '' }] });
  my.run.push(q('t', 'disable')); quests.on['ship.taken'](c.w, my, c.x, { ship: id, own: 'gfd', was: 'exu' }); assert.equal(my.run.length, 1); quests.on['ship.taken'](c.w, my, c.x, { ship: id, own: 'me', was: 'gfd' }); assert.equal(my.run.length, 0);
  const e = [...c.log, ...c.events].findLast((l) => JSON.stringify(l).includes('quest.done')); assert.ok(e, 'said'); assert.ok(JSON.stringify(e).includes('"faction":"gfd"') && JSON.stringify(e).includes('"how":"done"'));
  my.run.push(q('w', 'scan')); const w = { ...c.w, ships: { ...c.w.ships, [id]: { ...c.w.ships[id], at: null, to: 'place/1', due: 9 } } }, v = quests.view(w, my).running[0]; assert.equal(v.at, 'place/1'); assert.equal(v.due, 9);
});
test('a report of a kilo structure does knowledge steps only, and never ends the search alone', () => {
  for (let seed = 0; seed < 20; seed++) {
    const c = core(seed), my = run.start(c.w, c.x); run.on['kilo.report'](c.w, my, c.x, { to: 'exu', all: true }); assert.deepEqual(my.state.done, []);
    run.on['kilo.report'](c.w, my, c.x, { to: 'me', all: true }); for (let i = 0; i < 40; i++) run.on['kilo.report'](c.w, my, c.x, { to: 'me', all: false });
    const carried = Object.values(my.run.threads).flat().filter((s) => s.carried); assert.ok(carried.length && carried.every((s) => !my.state.done.includes(s.id)));
    assert.equal(run.view(c.w, my).home, null, `seed ${seed}`);
    for (let i = 0; i < 200 && !run.view(c.w, my).home; i++) { c.w.me.at = run.view(c.w, my).leads[0].at; run.acts.search(c.w, my, c.x); days(c, run, my, 1); }
    assert.ok(run.view(c.w, my).home, `seed ${seed}: the reports that wait are used and the search still ends`); plain(my);
  }
});
test('at the home world of a campaign without an open story, stay works and the gate stays', () => {
  const c = core(3), my = run.start(c.w, c.x); my.state.mode = 'campaign';
  for (let i = 0; i < 400 && !run.view(c.w, my).home; i++) { c.w.me.at = run.view(c.w, my).leads[0].at; run.acts.search(c.w, my, c.x); }
  c.w.me.at = run.view(c.w, my).home.at; assert.ok(run.acts.stay(c.w, my, c.x).ok); assert.equal(my.state.mode, 'sandbox'); assert.ok(my.state.stayed && run.view(c.w, my).home);
});
