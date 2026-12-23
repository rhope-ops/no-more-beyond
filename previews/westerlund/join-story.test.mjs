// Tests of the campaigns in the one world, with the real core and its guard: a write outside the own part throws. Run: node --test join-story.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import story, { after } from './join-story.js';
import run from './join-run.js';
import { create, open, SYSTEMS } from './game-systems.js';
import { finite } from './game-core.js';
import { BACKGROUNDS } from './backgrounds.js';
import { mission } from './campaign.js';
import { random } from './quests.js';
import { ofCampaign } from './run.js';

const ends = new Set(), ALL = [...SYSTEMS, run, story], my = (g) => g.w.sys.story, KEYS = Object.keys(BACKGROUNDS);
// to a place in one day, without the dangers of the way: those belong to other systems
function fly(g, to) { const x = g.x('test'), s = g.w.me.ship; g.w.sys.me.trip = null; if (g.w.me.at !== to) { assert.ok(x.go(s, to, 1), `${s} to ${to}`); g.days(1); } g.w.sys.me.meet = null; assert.equal(g.w.me.at, to); }
function go(bg, seed, { load = false, lose = null, guard = true } = {}) {
  let g = create({ seed, systems: ALL, guard }); const r = random(`go/${bg}/${seed}`), said = new Set(); g.hear = (e) => said.add(e.kind); g.time = () => performance.now(); assert.equal(g.view().story.begin.length, 20); assert.ok(g.act('story', 'begin', { bg }).ok); assert.equal(g.act('story', 'begin', { bg }).ok, false); if (!BACKGROUNDS[bg].faction) { g.days(20); assert.equal(g.ask('story', 'mode', {}), 'sandbox'); assert.equal(g.view().run.mode, 'sandbox'); return { g, said }; }
  let n = 0; for (; n < 300 && !my(g).state.end; n++) {
    if (load) { g = open(g.save(), { systems: ALL, guard }); g.hear = (e) => said.add(e.kind); } if (!g.w.me.ship || g.w.ships[g.w.me.ship].state === 'wreck') assert.fail('the ship is lost in this test'); g.day(); const v = g.view().story;
    if (!v.mission) { assert.ok(v.waits, `${bg}: nothing to do at ${my(g).state.at}`); const q = g.view().run.leads.find((l) => l.thread === v.waits) || g.view().run.leads[0]; fly(g, q.at); assert.ok(g.act('run', 'search').ok); continue; }
    const m = v.mission, text = [m.title, ...m.also, ...m.steps.map((q) => q.text), ...m.options.map((o) => o.text)].join(' '); assert.ok(!/[{}]|undefined|null/.test(text), `${m.id}: ${text}`);
    const foe = lose && n % 3 === 0 && Object.values(my(g).cast).find((q) => g.w.ships[q.id]); if (foe && lose === 'before') { g.x('test').lose(foe.id, 'test'); g.drain(); g.day(); }
    const at = g.view().story.mission.at; if (at) { if (g.w.me.at !== at) assert.match(g.act('story', 'end', { choice: 0 }).why, /^Fly to /); fly(g, at); }
    if (foe && lose === 'there') { g.x('test').lose(foe.id, 'by the player'); g.drain(); g.day(); assert.equal(g.view().story.mission.at, at, `${m.id}: the mission moved`); }
    const o = m.options.filter((q) => q.open), shut = m.options.find((q) => !q.open), i = o[Math.floor(r() * o.length)]?.i; if (shut) assert.equal(g.act('story', 'end', { choice: shut.i }).why, shut.why); if (i !== undefined) assert.ok(!/[{}]|undefined/.test(after(g.w, my(g), i)));
    const cr = g.w.money.me, a = g.act('story', 'end', m.battle ? { moments: m.battle.map(() => r() < .6) } : r() < .1 ? { ok: false } : { choice: i }); assert.ok(a.ok, `${m.id}: ${a.why}`); assert.ok(g.w.money.me >= 0 && Number.isFinite(cr)); assert.equal(g.w.me.faction, my(g).state.of); assert.equal(my(g).state.own, BACKGROUNDS[bg].faction);
  }
  assert.ok(my(g).state.end, `${bg}/${seed}: ${my(g).state.at} after ${n}`); const end = my(g).state.end, was = g.view().run.mode; assert.equal(was, 'campaign'); assert.equal(g.w.me.at, g.view().run.home.at, 'the last mission is at the home world of the run'); g.w.fight = null; g.w.sys.me.meet = null;
  assert.equal(g.ask('story', 'mode', {}), end === 'stay' ? 'sandbox' : 'campaign'); assert.ok(g.act('run', end).ok, `${bg}: ${end}`); assert.equal(ofCampaign(g.w.sys.run.state), true, 'New Game+ counts it'); g.day(); if (end === 'stay') assert.equal(g.view().run.mode, 'sandbox'); else assert.ok(g.w.sys.run.state.ended); ends.add(end); finite(g.w); assert.ok(g.balance() < 1e-9, 'kg and credits are in balance'); assert.ok(JSON.stringify(my(g)).length < 2e4); return { g, said };
}
const heard = new Set();
test('each background plays its campaign to the end in the one world', () => { let n = 0, sum = 0, max = 0; for (const bg of KEYS) { const { g, said } = go(bg, 1, { guard: KEYS.indexOf(bg) % 4 === 0 }); said.forEach((k) => heard.add(k)); const c = g.cost.story; n += c.n; sum += c.sum; max = Math.max(max, c.max); } console.log(`# one call of the story: ${(sum / n).toFixed(2)} ms on average, ${max.toFixed(0)} ms at most`); assert.ok(sum / n < 2); assert.deepEqual([...ends].sort(), ['leave', 'stay']); });
test('a foe that is destroyed on the spot does not move the mission, and one that is lost before gets another one', () => { ['nmb.salvager', 'gfd.heir', 'mma.volunteer', 'exu.officer'].forEach((bg, i) => go(bg, 2, { lose: i % 2 ? 'before' : 'there' }).said.forEach((k) => heard.add(k))); });
test('one seed gives one game, also with a save and a load before each day', () => { for (const bg of ['spc.born']) assert.equal(go(bg, 5, { load: true }).g.save(), go(bg, 5).g.save()); });
test('the events that other systems need are said', () => { const g = create({ seed: 2, systems: ALL, guard: true }); g.hear = (e) => heard.add(e.kind); g.act('story', 'begin', { bg: 'uic.researcher' }); Object.assign(my(g).state, { at: 'uic.two-anthems', skills: { ...my(g).state.skills, diplomacy: 3 } }); my(g).cast = null; g.day(); fly(g, g.view().story.mission.at); assert.ok(g.act('story', 'end', { choice: 1 }).ok); assert.ok(g.ask('story', 'peace', { a: 'gfd', b: 'exu' })); for (const k of ['begin', 'mission', 'war', 'peace', 'turn', 'seat', 'work', 'end']) assert.ok(heard.has(`story.${k}`), k); });
test('money that is not whole, a poor player and a poor faction keep state and world equal', () => {
  const g = create({ seed: 3, systems: ALL, guard: true }), x = g.x('test'); g.act('story', 'begin', { bg: 'nmb.pilot' }); x.pay('me', null, g.w.money.me); g.w.money.me = 1000.6; Object.assign(my(g).state, { at: 'nmb.terms' }); my(g).cast = null; g.day(); fly(g, g.view().story.mission.at); g.w.money.me = 1000.6; const debt = my(g).state.debt; assert.ok(g.act('story', 'end', { choice: 1 }).ok); assert.ok(g.w.money.me < 1); assert.equal(my(g).state.debt, debt + 21000);
  Object.assign(my(g).state, { at: 'nmb.both-sides' }); my(g).cast = null; g.w.money.nmb = 0; g.day(); fly(g, g.view().story.mission.at); g.w.money.nmb = 0; g.act('story', 'end', { choice: 0 }); assert.ok(my(g).owed.length || g.w.money.me > 0); g.w.money.nmb = 1e6; g.day(); assert.equal(my(g).owed.length, 0); assert.ok(g.w.money.me > 50000);
});
test('a leader who refuses the seat costs nothing', () => { const no = { id: 'leaders', v: 1, asks: { seat: () => ({ ok: false, why: 'Not today.' }) } }, g = create({ seed: 1, systems: [...ALL, no], guard: true }); g.act('story', 'begin', { bg: 'nmb.pilot' }); Object.assign(my(g).state, { at: 'nmb.general-meeting', claim: 9 }); my(g).cast = null; g.day(); const cr = g.w.money.me; assert.equal(g.act('story', 'end', { choice: 0 }).why, 'Not today.'); assert.equal(g.w.money.me, cr); assert.equal(my(g).state.at, 'nmb.general-meeting'); assert.equal(g.view().story.mission.options[0].open, false); assert.ok(g.act('story', 'end', { choice: 1 }).ok); });
test('a new game with the save of an old one is harder, and a fight gets the numbers of the background', () => { const g = create({ seed: 1, systems: ALL, guard: true }), setup = {}; g.act('story', 'begin', { bg: 'jsn.cadet', save: { v: 1, run: 3, points: 9, unlocked: [] } }); story.fight(g.w, my(g), null, setup); assert.ok(setup.story.strength > 1 && setup.story.orders === 2 && my(g).state.points === 9); });
test('a port that the story makes sells fuel, and the player leaves it with the real way of travel', () => {
  const g = create({ seed: 1, systems: ALL, guard: true }), x = g.x('test'), old = new Set(Object.keys(g.w.places)); g.act('story', 'begin', { bg: 'nmb.pilot' }); let port = null;
  for (const id of ['nmb.both-sides', 'nmb.nine-names', 'nmb.proxy-fight', 'uic.the-ward', 'nmb.hold', 'uic.eight-came-back']) { Object.assign(my(g).state, { at: id }); my(g).cast = null; g.day(); }
  const made = Object.keys(g.w.places).filter((p) => !old.has(p) && g.w.places[p].kind !== 'field'); assert.ok(made.length, 'the story made a port'); for (const p of made) assert.ok(g.w.places[p].store.nevenite > 1000, p);
  port = made.find((p) => g.w.places[p].own === 'nmb') || made[0]; x.stand('me', g.w.places[port].own, 50, 'test'); fly(g, port); const s = g.w.ships[g.w.me.ship]; x.use(g.w.me.ship, 'nevenite', s.hold.nevenite, 'test'); x.pay(null, 'me', 1e7); const b = g.act('trade', 'buy', { good: 'nevenite', kg: 200 }); assert.ok(b.ok, b.why); const to = Object.keys(g.view().me.ways).find((p) => !g.view().me.ways[p].no); const a = g.act('me', 'go', { to }); assert.ok(a.ok, a.why);
});
test('after a rescue with a borrowed ship the mission gives the promised ship, and the screen shows the true one', () => {
  const g = create({ seed: 1, systems: ALL, guard: true }), x = g.x('test'); g.act('story', 'begin', { bg: 'uic.researcher' }); Object.assign(my(g).state, { at: 'uic.the-question', ship: 'uic/R/role5' }); my(g).cast = null; const loan = x.ship({ hull: 'yard:small', own: 'me', at: g.w.me.at, crew: 3, wear: .5 }); x.set('me', { ship: loan }); g.day(); assert.equal(g.view().story.mission.play.craft, 'yard:small'); fly(g, g.view().story.mission.at); assert.ok(g.act('story', 'end', { choice: 0 }).ok); const s = g.w.ships[g.w.me.ship]; assert.equal(s.hull, 'uic-R-role5'); assert.ok(!s.wear && s.hold.nevenite > 0);
});
