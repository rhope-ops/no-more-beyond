// Tests of the frame of a run: the search, the hunt, the save and the new quests. No three.js. Run: node --test run.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, start, steps, open, found, failed, lose, wrecked, home, leave, stay, ofCampaign, IDEAS as CLUES, LEAST, MOST, SYSTEMS } from './run.js';
import { newHunt, hold, sight, deliver, catchReport, knows, relation, trail, act, refuse, give, drop, HUNTERS, LADDERS, MIND } from './hunt.js';
import { fresh, read, write, next, ngPlus } from './runsave.js';
import { place, placeTags } from './space-gen.js';
import { make, play, random, QUESTS } from './quests.js';
import { RUN_FRAMES, NEW_GOODS, IDEAS } from './quests-run.js';
import { sampleWorld } from './quest-world.js';
import { WAR } from './intel-data.js';

const RUNS = Array.from({ length: 200 }, (_, i) => newRun(i));
// plays a run with bad luck: sources that fail, losses of keys and three wrecks, one of them when all is found
function walk(run, seed) {
  const r = random(`walk/${seed}`); let s = start(), wrecks = 3, losses = 3;
  for (let i = 0; i < 2000 && !s.ended; i++) {
    if (home(run, s)) { if (wrecks) { wrecks--; const before = s; s = wrecked(run, s); assert.ok(s.day > before.day); continue; } s = leave(run, s); continue; }
    assert.equal(leave(run, s), s, 'no end without the home world');
    if (wrecks && r() < .05) { wrecks--; s = wrecked(run, s); continue; }
    if (losses && s.done.length && r() < .1) { losses--; s = lose(run, s, s.done[Math.floor(r() * s.done.length)]); continue; }
    const l = open(run, s), x = l[Math.floor(r() * l.length)]; assert.ok(x, 'there is always a step to work on');
    s = r() < .4 ? failed(run, s, x.id, x.source.n) : found(run, s, x.id, x.source.n);
  }
  return s;
}
test('200 seeds can all be finished, also with failures, losses and wrecks', () => { RUNS.forEach((run, i) => { const s = walk(run, i); assert.ok(s.ended, `seed ${i}`); assert.ok(s.finds >= steps(run).length); }); });
test('no run is finished too early: at least 7 finds, each in another star system, and no single find is enough', () => {
  for (const run of RUNS) {
    const l = steps(run); assert.ok(l.length >= LEAST && l.length <= MOST, `${l.length}`); assert.equal(new Set(l.map((x) => x.system)).size, l.length); assert.ok(!l.some((x) => x.system === run.home.system) && run.systems.length === SYSTEMS);
    let s = start(), n = 0; while (!home(run, s)) { const x = open(run, s)[0]; s = found(run, s, x.id, x.source.n); n++; } assert.equal(n, l.length); assert.ok(s.day >= 35, `${s.day} days`);
  }
});
test('each place of a run exists, and runs differ', () => {
  for (const run of RUNS) for (const x of [...steps(run), run.home]) { const p = place(x.seed, x.family); assert.equal(p.family, x.family); assert.ok(placeTags(p).includes('kind:place')); }
  assert.equal(new Set(RUNS.map((r) => steps(r).map((x) => x.id).join())).size > 180, true); assert.deepEqual(newRun(5), RUNS[5]);
});
test('at the home world the campaign can go on as a sandbox, and the gate stays as its end; the clues give each idea', () => {
  for (const run of RUNS) assert.deepEqual([...new Set(steps(run).map((x) => x.idea))].sort(), Object.keys(CLUES).sort());
  const run = RUNS[0], all = { ...start('campaign'), done: steps(run).map((z) => z.id) }; assert.equal(stay(run, start('campaign')).mode, 'campaign');
  const s = stay(run, all); assert.equal(s.mode, 'sandbox'); assert.ok(!s.ended && leave(run, s).ended); assert.equal(stay(run, leave(run, all)).mode, 'campaign');
});
test('after stay the gate stays through wrecks, lost keys and a saved copy, and the run still counts as a campaign', () => {
  for (const run of RUNS) {
    const all = { ...start('campaign'), done: steps(run).map((z) => z.id) }; let s = JSON.parse(JSON.stringify(wrecked(run, stay(run, all))));
    for (const x of steps(run)) s = lose(run, s, x.id); assert.ok(home(run, s) && ofCampaign(s) && leave(run, s).ended);
  }
  assert.ok(!ofCampaign(start()) && ofCampaign(start('campaign')));
});
test('only ended campaigns raise New Game+, and bad points never break the save', () => {
  const s = next(fresh(), { points: 8, unlocked: ['lance'] }); assert.equal(s.run, 1); assert.equal(ngPlus(s.run, 'x').strength, 1); assert.equal(next(s, { campaign: true }).run, 2);
  assert.equal(next({ ...s, points: 9 }).points, 4, 'without points, those of the save');
  for (const points of [NaN, Infinity, -3, '7']) { const x = next(s, { points }); assert.equal(x.points, 0); assert.deepEqual(read(write(x)).save, x); }
  assert.match(read('{"v":2,"run":1,"points":0,"unlocked":[]}').why, /newer version/); assert.match(read('{"v":1,"run":1,"points":-1,"unlocked":[]}').why, /damaged/);
});
test('an old source does nothing, and only a carried key can be lost', () => {
  const run = RUNS[0], x = open(run, start())[0], s = failed(run, start(), x.id, 0); assert.equal(found(run, s, x.id, 0), s); assert.equal(open(run, s).find((y) => y.id === x.id).source.n, 1);
  for (const y of steps(run)) { const all = { ...start(), done: steps(run).map((z) => z.id) }; assert.equal(lose(run, all, y.id).done.includes(y.id), !y.carried, y.id); }
  assert.throws(() => lose(run, start(), 'nothing'));
});
const none = () => .99, holding = (thing = 'latch') => { const H = newHunt(); assert.ok(hold(H, thing)); return H; };
test('no faction acts before it knows, and each faction reaches the player by its own way', () => {
  const H = holding();
  for (const f of HUNTERS) { assert.equal(act(H, f), null, f); assert.equal(relation(H, f), null); assert.equal(trail(H, f, 0), 0); }
  const acts = new Set();
  for (const f of HUNTERS) { const G = holding(); assert.ok(sight(G, 'scan', f, { day: 1, hops: 2 }), f); if (f !== 'xft') { deliver(G, 1); assert.ok(!knows(G, f), 'the report is on its way'); } deliver(G, 30, () => false, none);
    assert.ok(knows(G, f) && relation(G, f).war && !relation(G, f).ports, f); assert.equal(act(G, f)[0], LADDERS[f][0][0]); for (let i = 0; i < 9; i++) refuse(G, f); assert.equal(act(G, f, { deadBridge: true })[0], LADDERS[f].at(-1)[0]); acts.add(LADDERS[f].map((x) => x[0]).join()); }
  assert.equal(acts.size, HUNTERS.length);
  for (const f of ['uic', 'jsn']) assert.ok(!LADDERS[f].some(([a]) => a === 'board'), f);
});
test('a witness must get home, and a report can be caught', () => {
  const lost = holding(); assert.equal(sight(lost, 'witness', 'exu', { away: false, r: none }), null); assert.ok(sight(lost, 'witness', 'mma', { away: false, r: none }), 'the mind of the pilot goes home');
  const G = holding(), x = sight(G, 'use', 'exu'); assert.ok(catchReport(G, x.id)); deliver(G, 99); assert.ok(!knows(G, 'exu'));
  assert.equal(sight(newHunt(), 'use', 'exu'), null, 'nothing to see'); assert.throws(() => sight(G, 'dream', 'exu'));
});
test('the hate stays while the player holds the thing, the trail fades, and friends and traders pass it on', () => {
  const H = holding(); sight(H, 'use', 'jsn', { day: 0 }); deliver(H, 10, (a, b) => b === 'gfd'); deliver(H, 20); assert.ok(knows(H, 'gfd'));
  assert.ok(trail(H, 'jsn', 300) < trail(H, 'jsn', 10) && relation(H, 'jsn').war);
  const G = holding(); sight(G, 'scan', 'spc', { day: 0 }); deliver(G, 10, () => false, () => 0); deliver(G, 60); assert.ok(HUNTERS.filter((f) => knows(G, f)).length >= 2);
  assert.ok(!hold(G, 'drive'), 'one piece for each ship'); assert.ok(hold(G, MIND));
});
test('a gift ends the hunt by the others when word reaches them, on one switch', () => {
  const made = (ends) => { const H = holding(); for (const f of ['exu', 'gfd']) sight(H, 'use', f); deliver(H, 9); assert.ok(give(H, 'gfd', 'latch', { day: 9, ...(ends !== undefined && { ends }) })); return H; };
  const H = made(); assert.ok(relation(H, 'gfd').friend && knows(H, 'exu'), 'the word is still on its way'); deliver(H, 99); assert.ok(!knows(H, 'exu') && act(H, 'exu') === null);
  const K = made(false); deliver(K, 99); assert.ok(knows(K, 'exu'));
  const two = holding(); hold(two, MIND); sight(two, 'use', 'exu'); deliver(two, 9); give(two, 'gfd', 'latch', { day: 9 }); deliver(two, 99); assert.ok(knows(two, 'exu'), 'the mind is still aboard');
  assert.ok(drop(two, MIND, { day: 99 })); deliver(two, 200); assert.ok(!knows(two, 'exu'));
  assert.ok(!give(holding(), 'xft', 'latch'));
});
test('a gift or a loss does not stop a report that is on its way, and old news does not start the hunt again', () => {
  for (const ends of [true, false]) { const H = holding(); sight(H, 'use', 'exu', { day: 0, hops: 5 }); give(H, 'gfd', 'latch', { day: 8, ends }); deliver(H, 10, () => false, none); assert.ok(knows(H, 'exu'), 'the report arrives'); deliver(H, 99); assert.equal(knows(H, 'exu'), !ends); }
  const L = holding(); sight(L, 'use', 'exu', { day: 0, hops: 20 }); drop(L, 'latch', { day: 1 }); deliver(L, 30); deliver(L, 90); assert.ok(!knows(L, 'exu'), 'the sight is older than the word');
  const C = holding(); sight(C, 'use', 'cng'); deliver(C, 9); refuse(C, 'cng'); refuse(C, 'cng'); assert.notEqual(act(C, 'cng')[0], 'board'); assert.equal(act(C, 'cng', { deadBridge: true })[0], 'board');
  for (const w of ngPlus(9, 'x').wars) assert.ok(!WAR.some((p) => p.includes(w[0]) && p.includes(w[1])), `${w}`);
  const long = newRun('a-very-long-name-of-a-campaign-seed-one'); assert.equal(new Set(long.systems.map((x) => x.seed)).size, SYSTEMS); assert.ok(long.systems.every((x) => x.seed.length <= 24));
});
test('the save keeps half the points and the unlocks, and refuses what it cannot read', () => {
  const a = next(fresh(), { campaign: true, points: 41, unlocked: ['lance'] }), b = next(a, { campaign: true, points: 30, unlocked: ['lance', 'sail'] });
  assert.deepEqual([a.run, a.points, b.run, b.points, b.unlocked], [2, 20, 3, 15, ['lance', 'sail']]); assert.deepEqual(read(write(b)), { ok: true, save: b });
  assert.deepEqual(Object.keys(JSON.parse(write(b))), ['v', 'run', 'points', 'unlocked']);
  for (const t of ['', '{}', 'null', '{"v":2}', '{"v":1,"run":0,"points":1,"unlocked":[]}', '{"v":1,"run":1,"points":-1,"unlocked":[]}', '{"v":1,"run":1,"points":1,"unlocked":[1]}']) { const x = read(t); assert.ok(!x.ok && x.why, t); }
});
test('New Game+ is stronger, with other wars and events', () => {
  assert.deepEqual(ngPlus(1, 's'), { strength: 1, wars: [], events: [] }); assert.ok(ngPlus(3, 's').strength > ngPlus(2, 's').strength); assert.equal(ngPlus(40, 's').strength, 1.6);
  assert.ok(new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(ngPlus(2, i)))).size > 20); for (const x of ngPlus(2, 's').wars) assert.ok(x[0] !== x[1]);
});
const WORLDS = Array.from({ length: 600 }, (_, i) => sampleWorld(i));
test('each new quest fits in a system and can be finished by every choice', () => {
  for (const q of RUN_FRAMES) { let played = 0;
    for (const w of WORLDS) { const m = make(q, w); if (!m.ok) continue; if (++played > 8) break; const most = Math.max(1, ...m.steps.map((s) => s.options?.length || 0)); for (let n = 0; n < most; n++) { const end = play(m, { choose: (s) => Math.min(n, s.options.length - 1) }); assert.ok(end.done && end.pay > 0, q.id); } }
    assert.ok(played >= 8, `${q.id} fits in only ${played} of 600 systems`); }
});
test('each of the 5 goods has a delivery, and the ruins give the three ideas equally, none as proof', () => {
  for (const g of NEW_GOODS) assert.ok(RUN_FRAMES.some((q) => q.frame === 'goods' && q.steps.some((s) => s.goods.includes(g))), g);
  const ruins = QUESTS.filter((q) => q.frame === 'ruins'); assert.deepEqual(ruins.map((q) => q.idea).sort(), [...IDEAS].sort()); assert.equal(new Set(ruins.map((q) => JSON.stringify([q.needs, q.pay, q.steps.map((s) => s.do)]))).size, 1);
  for (const q of ruins) { const said = q.steps.at(-1).text; assert.ok(/\{scholar\} (says|believes|thinks)/.test(said) && /(Nobody can prove|no record|cannot say)/.test(said), said); }
});
