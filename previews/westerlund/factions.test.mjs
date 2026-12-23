// Tests of the two new factions. No three.js. Run: node --test factions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { STORIES, LINES, deal, settle, asiKeeps, asiTurn, uicWill } from './factions.js';
import { CONTENT } from './content.js';
import { QUESTS, COSTS, standing, make, play, faults } from './quests.js';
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
// what must be true of a thing so that the player can do the step with it
const CAN = { talk: (t) => !t.has('state:wreck'), destroy: (t) => t.has('kind:ship') && !t.has('state:wreck'), disable: (t) => t.has('kind:ship') && !t.has('state:wreck'), tow: (t) => t.has('kind:ship') || t.has('job:survivor'), guard: (t) => !t.has('state:wreck'), board: (t) => t.has('kind:ship') || t.has('kind:station'),
  salvage: (t) => t.has('kind:ship') || t.has('kind:place'), mine: (t) => t.has('kind:place'), scan: () => true, go: () => true, carry: () => true, wait: () => true, choose: () => true };
const NEW = QUESTS.filter((q) => both.includes(q.faction) || q.frame === 'faction'), WORLDS = Array.from({ length: 600 }, (_, i) => sampleWorld(i));
test('every UIC and ASI quest can be finished, by every choice and after every loss', () => {
  assert.ok(NEW.length >= 17);
  for (const q of NEW) { let played = 0;
    for (const w of WORLDS) { const m = make(q, w); if (!m.ok) continue; if (++played > 8) break;
      for (const s of m.steps) assert.ok(CAN[s.do](new Set(m.cast[s.role].tags.concat(m.cast[s.role].live?.add || []))), `${q.id}: cannot ${s.do} ${m.cast[s.role].name}`);
      const most = Math.max(2, ...m.steps.map((s) => s.options?.length || 0));
      for (let n = 0; n < most; n++) { const end = play(m, { choose: (s) => Math.min(n, s.options.length - 1) }); assert.ok(end.done && end.pay > 0, q.id); }
      for (const role of Object.keys(m.lost)) for (let at = 0; at < m.steps.length; at++) { const end = play(m, { lost: (i) => (i === at ? role : null) }); assert.equal(end.done, m.lost[role].then !== 'fail', `${q.id}: ${role} lost at step ${at + 1}`); assert.ok(end.seen.includes(m.lost[role].text), q.id); } }
    assert.ok(played >= 8, `${q.id} fits in only ${played} of 600 systems`); }
});
test('an ASI offer is absurd and tempting, and it costs later', () => {
  const gives = new Set(); for (let i = 0; i < 300; i++) { const d = deal('asi', i); gives.add(d.give); assert.ok(Object.values(d.gain).some((v) => v > 0) && d.later.days > 0 && Object.keys(d.later.cost).every((k) => COSTS[k]) && Object.keys(d.later.cost).length, d.give); assert.ok(!d.offer.includes(d.later.text), 'the catch is not said at the table');
    for (const state of [{ has: true }, { strength: 0, asiStrength: 9 }]) { const end = settle(d, state); assert.equal(end.paid, state.has === true); assert.deepEqual(end.cost, d.later.cost); assert.ok(!/[{}]/.test(end.text)); } }
  assert.ok(gives.size >= 6); assert.equal(deal('uic', 1).later, undefined); assert.ok(settle(deal('uic', 1)).paid);
  const late = QUESTS.filter((q) => both.includes(q.faction) || q.frame === 'faction').flatMap((q) => q.steps.flatMap((s) => s.options || [])).filter((o) => o.later);
  assert.ok(late.length >= 5); for (const o of late) assert.ok(o.gain.money >= 100000 && o.later.days >= 20, o.text);
  const c = QUESTS.find((q) => q.id === 'the-generous-offer'); assert.ok(faults({ ...c, steps: [{ do: 'choose', role: 'voice', text: 'x', options: [{ text: 'a', cost: { money: 1 }, later: { days: 0 } }, { text: 'b', cost: { money: 1 } }] }] }).length);
});
test('no new text says what a Xenoform thing is for', () => { for (const f of both) for (const s of [...STORIES[f].flatMap((x) => [...x.beats, x.ask, ...x.options.map((o) => o.text)]), ...Object.values(LINES[f]).flatMap((m) => Object.values(m).flat()), ...Array.from({ length: 100 }, (_, i) => deal(f, i).offer)]) assert.ok(!PURPOSE.test(s), s); });
test('a ship of the ASI is never cast where the text needs people aboard', () => {
  for (const q of QUESTS) for (const [role, need] of Object.entries(q.needs)) { if (!need.startsWith('kind:ship') || /faction:(?!xft)/.test(need.replace(/-faction:\S+/g, '')) || need.includes('-faction:asi')) continue;
    const said = (q.steps || []).flatMap((s) => [s.text, ...(s.options || []).map((o) => o.text)]).filter((x) => x?.includes(`{${role}}`)).join(' ');
    assert.ok(!/\b(crew|captain|people|air)\b/i.test(said), `${q.id}: the ${role} can be an ASI ship, and the text needs people: ${said}`); }
});
