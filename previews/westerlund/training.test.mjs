// Tests of the training missions. No three.js. Run: node --test training.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, OUTCOMES, PLAY, MEASURES, VERBS, start, tick, moments, judge, outcome, holds } from './training.js';
import { CONTENT } from './content.js';
import { find } from './tags.js';
import { sampleWorld } from './quest-world.js';
const things = [...CONTENT.map(([model, name, t]) => ({ model, name, tags: t.replace(/\?/g, '').split(' ') })), ...sampleWorld(1).things, ...sampleWorld(2).things];
const good = ([m, op, v]) => ({ [m]: op === '<' ? v - .5 : op === '>' ? v + 1 : v });
const teaching = MISSIONS.filter((m) => m.id !== 'fight');

test('every mission can be played, and every word in it is known', () => {
  assert.deepEqual(Object.keys(PLAY), MISSIONS.map((m) => m.id));
  for (const [id, p] of Object.entries(PLAY)) { for (const a of Object.values(p.actors)) assert.ok(find(things, a.is).length, `${id}: nothing is ${a.is}`); assert.ok(['craft4', 'craft5', 'craft6'].includes(p.craft), id);
    for (const s of p.steps) { assert.ok(VERBS.includes(s.do) && p.actors[s.at] && s.say && s.until.length, `${id}: ${s.say}`); for (const [m] of s.until) assert.ok(MEASURES[m], `${id}: ${m}`); }
    for (const f of p.fail) assert.ok(MEASURES[f.when[0]] && f.say && f.back >= 0 && f.back < p.steps.length, `${id}: ${f.say}`); }
});
test('a good pilot finishes each mission, and a mistake sends the pilot back', () => {
  for (const m of teaching) { let run = start(m.id); for (const s of PLAY[m.id].steps) { assert.equal(tick(run, {}), run, 'no sample, no step'); run = tick(run, Object.assign({}, ...s.until.map(good))); } assert.ok(run.done, m.id);
    for (const f of PLAY[m.id].fail) { const at = { id: m.id, step: PLAY[m.id].steps.length - 1, done: false, said: '' }, back = tick(at, good(f.when)); assert.ok(back.step === f.back && back.said === f.say, `${m.id}: ${f.say}`); } }
});
test('the fight asks only for what a mission taught', () => {
  const taught = new Set(teaching.map((m) => m.id)); assert.equal(moments().length, 9);
  for (const x of moments()) { assert.ok(taught.has(x.uses) && x.well && x.badly && MEASURES[x.test[0]], x.moment); }
  for (const m of teaching) assert.ok(moments().some((x) => x.uses === m.id), `the fight does not use ${m.id}`);
});
test('a bad pilot is promoted too, and pays for it', () => {
  const all = moments().map((x, i) => judge(i, good(x.test))), none = moments().map((_, i) => judge(i, {}));
  assert.ok(all.every(Boolean) && !none.some(Boolean));
  for (let score = 0; score <= 9; score++) { const o = outcome(all.map((_, i) => i < score)); assert.equal(o.score, score); assert.ok(o.ships.length && o.crew > 0, `${score}`); }
  const [best, poor] = [outcome(all), outcome(none)]; assert.ok(best.debt < poor.debt && best.crew > poor.crew && poor.title === 'Promoted'); assert.equal(OUTCOMES.at(-1).from, 0);
  assert.ok(holds(['speed', '<', 1], { 'speed:carrier': .5 }, 'carrier'));
});
test('the first mission explains the small shield in two short sentences, and the film says the same', async () => { const { readFileSync } = await import('node:fs'), two = 'tops the first hits. When it is full, it is off for 8 seconds.'; assert.ok(MISSIONS[0].goal.includes(two)); assert.ok(PLAY.clamp.steps.some((s) => s.say.endsWith(two))); assert.ok(readFileSync(new URL('show-world-campaign.js', import.meta.url), 'utf8').includes(`'Small shield', 'It s${two}'`)); });
test('the relay is a live small station, and each text gives the number of people that the port gives it', async () => { const { TOWN } = await import('./port.js'), { readFileSync } = await import('node:fs'), n = `${TOWN[0][1]} people`, { hold } = PLAY;
  assert.ok(CONTENT.some(([id, , t]) => hold.actors.relay.is === `model:${id}` && t.includes('size:outpost'))); for (const s of [MISSIONS.find((m) => m.id === 'hold').place, hold.steps[0].say, readFileSync(new URL('story-nmb.js', import.meta.url), 'utf8').match(/The relay is broken\. (.*?) come back/)[1]]) assert.ok(s.includes(n), s); });
