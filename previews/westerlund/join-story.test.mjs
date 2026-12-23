// Tests of the campaigns in the one world, with a stand-in for its core (the real one is not there yet). Run: node --test join-story.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import story from './join-story.js';
import { BACKGROUNDS } from './backgrounds.js';
import { newRun, start, open, found } from './run.js';
import { sampleWorld } from './quest-world.js';
import { random } from './quests.js';

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
// money in balance, ids that the core makes, and a shared part that nobody can write without a tool
function core(seed) {
  const s = sampleWorld(seed), run = newRun(seed), w = { seed, day: 0, me: { ship: null, at: null, faction: null }, places: {}, ships: {}, people: {}, money: Object.fromEntries(['spc', 'exu', 'jsn', 'nmb', 'gfd', 'mma', 'cng', 'uic', 'asi'].map((f) => [f, 5e6]).concat([['me', 0]])), standing: {}, sys: { run: { run, state: start('campaign') } } }, things = structuredClone(s.things), events = []; let n = 0;
  for (const t of things) { if (t.tags.includes('kind:person')) w.people[t.id] = { name: t.name, at: t.place, own: t.faction }; else if (t.tags.includes('kind:ship') || t.tags.includes('kind:suit')) w.ships[t.id] = { own: t.faction, at: t.place, state: 'ok', wear: 0, crew: 5 }; else w.places[t.id] = { name: t.name, tags: t.tags }; }
  const id = (k) => `${k}-new-${++n}`, add = (table, k, q, tags) => { const i = id(k); w[table][i] = q; things.push({ id: i, name: q.name || q.hull, model: q.hull, faction: q.own || undefined, place: q.at, tags }); return i; };
  const x = { r: random(`c/${seed}`), things: () => structuredClone(things), rel: (a, b) => s.standing[`${a}|${b}`] || s.standing[`${b}|${a}`] || 'none', say: (k, d) => events.push([k, JSON.parse(JSON.stringify(d))]), ask: () => null,
    pay: (a, b, c) => { assert.ok(Number.isInteger(c) && c > 0 && a in w.money && b in w.money, `${a} ${b} ${c}`); if (w.money[a] < c) return false; w.money[a] -= c; w.money[b] += c; return true; }, stand: (a, b, c) => { const k = [a, b].sort().join('|'); assert.ok(Number.isFinite(c)); w.standing[k] = Math.max(-100, Math.min(100, (w.standing[k] || 0) + c)); return true; },
    ship: (q) => { assert.ok(q.hull && (q.at === null || w.places[q.at]), JSON.stringify(q)); return add('ships', 'ship', { wear: 0, state: 'ok', ...q }, q.tags || ['kind:ship']); }, person: (q) => add('people', 'person', q, ['kind:person', `faction:${q.own}`, `job:${q.job}`]), place: (q) => add('places', 'place', q, q.tags),
    set: (i, q) => { Object.assign(i === 'me' ? w.me : w.ships[i], q); if (q.ship) w.me.at ??= w.ships[q.ship].at; return true; }, give: (i, o) => { w.ships[i].own = o; return true; }, harm: (i, h) => { w.ships[i].wear = Math.min(1, w.ships[i].wear + h); return true; } };
  return { w, x, events, things, total: () => Object.values(w.money).reduce((a, b) => a + b, 0) };
}
const plain = (o) => assert.deepEqual(JSON.parse(JSON.stringify(o)), o);
const only = (c, fn) => { const keep = JSON.stringify(c.w.sys.run); const r = fn(); assert.equal(JSON.stringify(c.w.sys.run), keep, 'it writes only its own part'); return r; };
function go(bg, seed, { load = false, lose = false } = {}) {
  const c = core(seed), r = random(`go/${bg}/${seed}`); let my = story.start(c.w, c.x), slow = 0; const total = c.total(); assert.ok(story.view(c.w, my).begin.length === 20); assert.ok(only(c, () => story.acts.begin(c.w, my, c.x, { bg })).ok); assert.equal(story.acts.begin(c.w, my, c.x, { bg }).ok, false);
  for (let i = 0; i < 400 && !my.state.end && my.state.mode === 'campaign'; i++) {
    if (load) my = JSON.parse(JSON.stringify(my)); plain(my); const t = performance.now(); story.step(c.w, my, c.x); slow = Math.max(slow, performance.now() - t); c.w.day++; freeze(JSON.parse(JSON.stringify(c.w)));
    const v = story.view(c.w, my); if (!v.mission) { assert.ok(v.waits, `${bg}: nothing to do`); assert.equal(story.acts.end(c.w, my, c.x, { choice: 0 }).ok, false); const S = c.w.sys.run, l = open(S.run, S.state), q = l.find((y) => y.thread === v.waits) || l[0]; S.state = found(S.run, S.state, q.id, q.source.n); continue; }
    assert.ok(!/[{}]|undefined|null/.test([v.mission.title, ...v.mission.also, ...v.mission.steps.map((q) => q.text), ...v.mission.options.map((o) => o.text)].join(' ')), v.mission.id);
    if (lose && i % 7 === 3) { const p = Object.values(my.cast).find((q) => q.id && (c.w.ships[q.id] || c.w.people[q.id])); if (p) { c.things.splice(c.things.findIndex((q) => q.id === p.id), 1); const kind = c.w.ships[p.id] ? ['ship.lost', { ship: p.id }] : ['person.gone', { person: p.id }]; delete c.w.ships[p.id]; delete c.w.people[p.id]; story.on[kind[0]](c.w, my, c.x, kind[1]); continue; } }
    if (v.mission.at && c.w.me.at !== v.mission.at) { assert.match(story.acts.end(c.w, my, c.x, { choice: 0 }).why, /^Fly to /); c.w.me.at = v.mission.at; }
    const o = v.mission.options.filter((q) => q.open), shut = v.mission.options.find((q) => !q.open); if (shut) assert.equal(story.acts.end(c.w, my, c.x, { choice: shut.i }).why, shut.why);
    const a = only(c, () => story.acts.end(c.w, my, c.x, v.mission.battle ? { moments: v.mission.battle.map(() => r() < .6) } : r() < .1 ? { ok: false } : { choice: o[Math.floor(r() * o.length)]?.i })); assert.ok(a.ok, `${v.mission.id}: ${a.why}`); assert.ok(c.w.ships[c.w.me.ship], v.mission.id); assert.ok(c.w.money.me >= 0); assert.equal(c.w.me.faction, my.state.of);
  }
  assert.equal(c.total(), total, 'no credit comes from nothing'); if (BACKGROUNDS[bg].faction) assert.ok(my.state.end, `${bg}/${seed}: ${my.state.at}`); return { c, my, slow };
}
test('each background plays its campaign to the end in the world, and the money stays in balance', () => { let slow = 0; for (const bg of Object.keys(BACKGROUNDS)) for (let seed = 0; seed < 4; seed++) { const g = go(bg, seed); if (seed) slow = Math.max(slow, g.slow); assert.ok(JSON.stringify(g.my).length < 20000); } console.log(`# slowest step after the first game: ${slow.toFixed(1)} ms`); });
test('one seed gives one result, also with a save and a load before each day', () => { for (const bg of ['nmb.pilot', 'spc.born', 'asi.splinter', 'mma.taken']) assert.deepEqual(go(bg, 5, { load: true }).my, go(bg, 5).my); });
test('ships that are lost and people who die do not stop the story', () => { for (const bg of Object.keys(BACKGROUNDS)) { const g = go(bg, 9, { lose: true }); if (BACKGROUNDS[bg].faction) assert.ok(g.my.state.end); } });
test('the events that other systems need are said', () => { const all = new Set(); for (const bg of Object.keys(BACKGROUNDS)) for (let s = 20; s < 24; s++) for (const [k] of go(bg, s).c.events) all.add(k); for (const k of ['begin', 'mission', 'war', 'peace', 'turn', 'seat', 'work', 'end']) assert.ok(all.has(`story.${k}`), k); });
test('a new game with the save of an old one is harder, and a fight gets the numbers of the background', () => { const c = core(1), my = story.start(c.w, c.x), setup = {}; story.acts.begin(c.w, my, c.x, { bg: 'jsn.cadet', save: { v: 1, run: 3, points: 9, unlocked: [] } }); story.fight(c.w, my, c.x, setup); assert.ok(setup.story.strength > 1 && setup.story.orders === 2 && my.state.points === 9); });
