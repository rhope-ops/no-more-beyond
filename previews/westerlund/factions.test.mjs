// Tests of the two new factions. No three.js. Run: node --test factions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { STORIES, LINES, deal, asiKeeps, asiTurn, uicWill } from './factions.js';
import { CONTENT } from './content.js';
import { QUESTS, COSTS, standing } from './quests.js';
import { sampleWorld } from './quest-world.js';
const PURPOSE = /(xenoform|the form|great one)[^.]*\b(wants?|seeks?|guards?|protects?|looks for|is for|means to|hunts?)\b/i, both = ['uic', 'asi'];

test('each new faction has stories, lines for each mood, and 6 quests by hand', () => {
  for (const f of both) { assert.ok(STORIES[f].length >= 5 && QUESTS.filter((q) => q.faction === f).length >= 6, f);
    for (const s of STORIES[f]) { assert.ok(s.beats.length >= 3 && s.options.length >= 2 && s.ask, s.id); for (const o of s.options) assert.ok(o.text && Object.keys(o.cost).length && Object.keys(o.cost).every((k) => COSTS[k]), `${s.id}: every choice costs something`); }
    for (const m of ['war', 'trade', 'none']) for (const k of ['greet', 'accept', 'refuse', 'warn']) assert.ok(LINES[f][m][k].length >= 2, `${f} ${m} ${k}`); }
});
test('many seeds give many different deals, and each is a full sentence', () => {
  for (const f of both) { const offers = new Set(), refusals = new Set(); for (let i = 0; i < 300; i++) { const d = deal(f, i); for (const s of [d.offer, d.refusal]) assert.ok(/^[A-Z0-9].*\.$/.test(s) && !/[{}]|undefined/.test(s), s); offers.add(d.offer); refusals.add(d.refusal); } assert.ok(offers.size > 30 && refusals.size > 20, `${f}: ${offers.size}, ${refusals.size}`); assert.deepEqual(deal(f, 7), deal(f, 7)); }
  assert.throws(() => deal('spc'));
});
test('ASI keeps its word only while that pays; UIC fights only when fired on', () => {
  const weak = { strength: 1, asiStrength: 5 }; assert.ok(!asiKeeps(weak) && asiKeeps({ ...weak, has: true }) && asiKeeps({ strength: 9, asiStrength: 5 }));
  assert.equal(asiTurn(weak), 'attack'); assert.equal(asiTurn({ ...weak, enemyOfEnemy: true }), 'ally-for-now'); assert.equal(uicWill({}), 'talk'); assert.equal(uicWill({ machine: true }), 'refuse'); assert.equal(uicWill({ machine: true, firedOn: true }), 'fight');
});
test('the white ships are UIC, the black pearl ships are No More Beyond', () => {
  for (const [id, , t] of CONTENT.filter((r) => r[0].startsWith('nmb/'))) { const white = /^nmb\/[ABR]\/(?!station|colony)/.test(id); assert.ok(t.includes(white ? 'faction:uic' : 'faction:nmb'), `${id}: ${t}`); }
});
test('in a system, UIC never holds a fleet, and ASI ships are there to be found', () => {
  let asi = 0, hidden = 0; for (let i = 0; i < 600; i++) { const w = sampleWorld(i); for (const t of w.things) { if (t.faction === 'asi' && t.tags.includes('kind:ship')) { asi++; if (t.tags.includes('state:hidden')) hidden++; }
      if (t.live?.add.includes('state:intercepted')) assert.ok(w.things.some((x) => x.place === t.place && x.faction !== 'uic' && standing(w, x.faction, t.faction) === 'war'), t.name); } }
  assert.ok(asi > 500 && hidden > 50, `${asi}, ${hidden}`);
});
test('no new text says what a Xenoform thing is for', () => { for (const f of both) for (const s of [...STORIES[f].flatMap((x) => [...x.beats, x.ask, ...x.options.map((o) => o.text)]), ...Object.values(LINES[f]).flatMap((m) => Object.values(m).flat()), ...Array.from({ length: 100 }, (_, i) => deal(f, i).offer)]) assert.ok(!PURPOSE.test(s), s); });
