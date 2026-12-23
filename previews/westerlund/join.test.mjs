// Tests of the two joins, with a stand-in for the core of the world (the real one is not there yet). Run: node --test join.test.mjs
// The shared part of the world is frozen: a join that writes there, and not through a tool, throws.
import test from 'node:test';
import assert from 'node:assert/strict';
import run from './join-run.js';
import quests from './join-quests.js';
import { sampleWorld } from './quest-world.js';
import { random } from './quests.js';

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
function core(seed, mine) {
  const s = sampleWorld(seed), places = {}, ships = { me: { hull: 'x', own: 'me', crew: 8, hold: {}, state: 'ok' } }, log = [], events = [];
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
  const c = core(3), my = run.start(c.w, c.x); run.on['demi.found'](c.w, my, c.x, { thing: 'latch' });
  run.on['demi.seen'](c.w, my, c.x, { how: 'use', by: 'exu', away: true }); days(c, run, my, 1); assert.deepEqual(run.view(c.w, my).hunters, []);
  days(c, run, my, 9); assert.deepEqual(run.view(c.w, my).hunters, ['exu']); assert.ok(c.log.some((e) => e[0] === 'stand' && e[1] === 'exu'));
  assert.ok(run.acts.give(c.w, my, c.x, { to: 'gfd', thing: 'latch' }).ok); days(c, run, my, 20); assert.deepEqual(run.view(c.w, my).hunters, []); plain(my);
});
test('quests of the world can be taken and played to their end through the tools', () => {
  let done = 0, taken = 0;
  for (let seed = 0; seed < 30; seed++) {
    const c = core(seed), my = quests.start(c.w, c.x); days(c, quests, my, 1); assert.ok(my.offers.length, `seed ${seed}`);
    for (const o of quests.view(c.w, my).offers) { assert.ok(quests.acts.take(c.w, my, c.x, { key: o.key }).ok); taken++; }
    for (let i = 0; i < 40 && my.run.length; i++) for (const q of [...quests.view(c.w, my).running]) {
      c.w.me.at = q.at; const s = my.run.find((m) => m.key === q.key); if (!s) continue;
      if (q.verb === 'destroy' || q.verb === 'disable') quests.on['ship.lost'](c.w, my, c.x, { ship: s.cast[s.steps[s.i].role].id });
      if (my.run.includes(s)) { c.w.me.at = quests.view(c.w, my).running.find((m) => m.key === q.key).at; quests.acts.do(c.w, my, c.x, { key: q.key, option: 0 }); }
    }
    done += Object.keys(my.done).length; plain(my);
  }
  assert.ok(done > taken / 2, `${done} of ${taken}`);
});
test('the view of a quest shows no cost that comes later', () => {
  const c = core(1), my = quests.start(c.w, c.x); days(c, quests, my, 1); assert.ok(!JSON.stringify(quests.view(c.w, my)).includes('later'));
});
