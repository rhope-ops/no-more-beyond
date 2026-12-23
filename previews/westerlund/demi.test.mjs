// The Demiurges: are the forms exact, different from each other and inside their limits? No three.js. Run: node --test demi.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { TECH, KEEPER, KNOWN, BELIEFS, line, hint } from './demi-lore.js';
import { PARTS } from './parts.js';
import { KINDS, press, stun, radiate, pace } from './crew.js';
import { FLEETS } from './data.js';
import { QUESTS, cast, make, play, offers, REWARDS } from './quests.js';
import { sampleWorld } from './quest-world.js';
import { known, fits } from './tags.js';
import { work, workTags, volume, overlap, put, radii, clear, signature, describe, STATES, SIZES, MASS } from './demi-form.js';
const LIST = Array.from({ length: 2000 }, (_, i) => work(i)), near = (a, b, e, t) => assert.ok(Math.abs(a - b) <= e * Math.abs(b), `${t}: ${a} and ${b}`);

test('2,000 works: shut, the blocks fill the mass exactly', () => { for (const w of LIST) { const all = work(w.seed, { state: 'awake' }); assert.equal(all.lost, 0); near(all.blocks.reduce((s, b) => s + volume(b.S0), 0), volume(all.S), 1e-6, w.seed); } });
test('no two blocks go through each other: shut, on the way and open', () => { let deep = 0; for (const w of LIST.slice(0, 500)) for (const k of [0, .4, 1]) { const R = radii(w, k), B = w.blocks.map((b) => [put(b, w, R[b.j]), b]); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { if (Math.abs(B[i][1].j - B[j][1].j) > 1 && !B[i][1].drift && !B[j][1].drift) continue; deep = Math.max(deep, overlap(B[i][0], B[j][0], w.len * 1e-8) / w.len); } } assert.ok(deep < 1e-6, `${deep}`); });
test('an open work is free on its middle line', () => { for (const w of LIST) { if (w.state !== 'awake') continue; assert.ok(clear(w), w.seed); for (const r of radii(w, 1)) assert.ok(r > w.thick * .2); /* a bar opens .22 to .42 of its half width, the other shapes more */ } });
test('limits of the form: few blocks, thick, blunt', () => { for (const w of LIST) { assert.ok(w.blocks.length <= 72 && w.blocks.length + w.lost >= 2, `${w.seed}: ${w.blocks.length}`); assert.ok(w.thick > w.len * .035, `${w.seed}: thin`); assert.ok(w.len >= SIZES[w.size][0] && w.len <= SIZES[w.size][1] * 1.0001); } });
test('many different works, and the same seed gives the same one', () => { const n = new Set(LIST.map(signature)).size; assert.ok(n > 1300, `${n} of 2,000`); for (const m of Object.keys(MASS)) assert.ok(LIST.filter((w) => w.mass === m).length > 250); for (const s of STATES) assert.ok(LIST.filter((w) => w.state === s).length > 500); assert.deepEqual(work(77), work(77)); for (const w of LIST) assert.ok(!/undefined|NaN/.test(describe(w))); });

test('tags of a work are known, and no search for ships or stations finds one', () => { for (const w of LIST) { const x = { tags: workTags(w) }; for (const g of x.tags) assert.ok(known(g), g); for (const q of ['kind:ship', 'kind:station', 'kind:suit', 'kind:gate', 'can:trade', 'can:fight']) assert.ok(!fits(x, q)); } });
test('old quests keep their cast in 200 systems', () => { let n = 0; for (let i = 0; i < 200; i++) { const w = sampleWorld(i), bare = { ...w, things: w.things.filter((t) => t.faction !== 'dem') }; n += w.things.length - bare.things.length; for (const q of QUESTS.filter((x) => x.faction !== 'dem')) { const a = cast(q, w), b = cast(q, bare); assert.equal(a.ok, b.ok, q.id); if (a.ok) assert.deepEqual(Object.values(a.cast).map((t) => t.id), Object.values(b.cast).map((t) => t.id), q.id); } } assert.ok(n > 50, `${n} works`); });
test('twelve technologies: the fields of parts.js, one strength, one price, one risk, and a weaker human copy', () => {
  const kinds = new Set(Object.values(PARTS).map((p) => p.kind)), fields = new Set([...Object.values(PARTS).flatMap(Object.keys), 'side', 'late', 'reach']); assert.equal(TECH.length, 12); assert.equal(new Set(TECH.map((t) => t.id)).size, 12);
  for (const t of TECH) { assert.ok(kinds.has(t.part.kind), `${t.id}: ${t.part.kind}`); assert.ok(kinds.has(t.slot), `${t.id}: ${t.slot}`); for (const k of Object.keys(t.part)) assert.ok(fields.has(k), `${t.id}: ${k}`); for (const k of ['gives', 'price', 'risk', 'study']) assert.ok(t[k].length > 20, `${t.id}: ${k}`); assert.ok(t.part.mass > 0, t.id); } });
test('the Keeper comes only as a reward, and the rules of a crew can carry it', () => {
  for (const q of QUESTS) if (q.reward) { assert.equal(q.faction, 'dem'); assert.ok(KEEPER.forms.includes(q.reward.crew)); assert.ok(q.steps.some((s) => s.do === 'choose')); } assert.ok(QUESTS.filter((q) => q.reward).length >= 2); assert.deepEqual(REWARDS.crew, KEEPER.forms); assert.ok(!KINDS.keeper, 'nobody can hire one');
  let n = 0; for (let i = 0; i < 400; i++) for (const m of offers(sampleWorld(i))) if (m.reward) { n++; const e = play(m); assert.deepEqual(e.reward, m.reward); assert.ok(Number.isFinite(e.pay)); assert.equal(play(m, { lost: () => 'work' }).reward && m.lost.work.then === 'fail', m.lost.work.then === 'fail' ? undefined : false); } assert.ok(n > 5, `${n}`);
  KINDS.keeper = KEEPER.row; try { const k = { kind: 'keeper', state: 'fit', at: 1, job: 1, dose: 0 }; press(k, 500, 0, 60, 'x', () => {}); stun(k, 0, 30, 'x', () => {}); radiate([k], [[k, 0]], 1e9, 10, 'x'); assert.equal(k.state, 'fit'); assert.ok(pace(k, 1) > pace({ kind: 'xeno', at: 1, job: 1 })); } finally { delete KINDS.keeper; } });
test('every faction has a view, the three ideas have the same weight, and no line settles them', () => {
  const F = FLEETS.map((r) => r[3]).filter((f) => f !== 'xft' && f !== 'dem'), n = { legacy: 0, seeker: 0, other: 0 }; assert.deepEqual(Object.keys(BELIEFS).sort(), [...F].sort());
  for (const f of F) { const l = BELIEFS[f].lines, x = l.filter((q) => q.about === 'xeno'); for (const a of ['maker', 'use', 'xeno']) assert.ok(l.some((q) => q.about === a), `${f}: ${a}`); assert.ok(new Set(x.map((q) => q.idea)).size >= 2, `${f} has only one idea`); for (const q of x) n[q.idea]++; for (const q of l) { assert.ok(/^“.*”$/.test(q.text), `${f}: a line needs a speaker`); assert.ok(q.text.length < 150, q.text); } assert.ok(line(f, 3, 'xeno').about === 'xeno'); }
  assert.ok(Math.max(...Object.values(n)) - Math.min(...Object.values(n)) <= 1, JSON.stringify(n)); for (const t of KNOWN) assert.ok(!/because|in order to|so that/.test(t), t); assert.equal(new Set(Array.from({ length: 60 }, (_, i) => hint(i))).size, 3); });
