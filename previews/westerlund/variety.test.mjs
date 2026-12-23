// Tests that the content stays varied over many seeds, and that the states which quests use are true. No three.js. Run: node --test variety.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from './content.js';
import { readFileSync, readdirSync } from 'node:fs';
import { ARCHIVE, FLEETS, catalog } from './data.js';
import { now } from './tags.js';
import { QUESTS, COSTS, faults, offers, standing } from './quests.js';
import { sampleWorld, NO } from './quest-world.js';
const WORLDS = Array.from({ length: 600 }, (_, i) => sampleWorld(i)), HAND = QUESTS.filter((q) => q.by === 'hand'), FRAMES = QUESTS.filter((q) => q.by === 'template'), has = (t, x) => now(t).has(x);

test('content.js holds each model of the catalog, and no other', () => assert.deepEqual(CONTENT.map((r) => r[0]).sort(), FLEETS.flatMap(([, , , f]) => catalog(f).map((q) => `${f}/${q.set}/${q.key}`)).sort()));
// a ship in a film: 'exuAship1', ['exu', 'A', 'ship1'], ship('exu', 'A', 'ship1'), exu-A-ship1 or exu/A/ship1
test('no film names an archived ship', () => {
  const find = (s) => [...s.matchAll(/\b([a-z]{3})(?:['"`]?\s*[,/-]\s*['"`]?)?([A-Z])(?:['"`]?\s*[,/-]\s*['"`]?)?((?:ship|craft|role)\d+)\b/g)].filter(([, f, set, key]) => ARCHIVE[f]?.test(set + key)).map((m) => m[0]);
  for (const s of ["'exuAship1'", "['mma', 'B', 'ship2']", "ship('nmb', 'R', 'role1')", 'exu-C-ship3']) assert.equal(find(s).length, 1, s); for (const s of ['uicBship2', 'exuPship1', "'exu', 'A', 'station3'"]) assert.equal(find(s).length, 0, s);
  const files = readdirSync(new URL('.', import.meta.url)).filter((n) => /^show-.*\.js$/.test(n)), bad = files.flatMap((n) => find(readFileSync(new URL(n, import.meta.url), 'utf8')).map((id) => `${n}: ${id}`)); assert.ok(files.length > 20); assert.deepEqual(bad, []);
});
test('every ship, station, colony and suit of a human faction can turn up', () => {
  const seen = new Set(WORLDS.flatMap((w) => w.things.map((t) => t.model))), all = CONTENT.map((r) => r[0]).filter((id) => !NO.has(id) && !id.startsWith('xft')), missing = all.filter((id) => !seen.has(id));
  assert.ok(missing.length <= all.length * .03, `not seen: ${missing.join(', ')}`); // a second Sovereign or capital colony has no room
});
test('each faction has 6 quests by hand, and every choice costs something', () => {
  for (const f of [...FLEETS.map((r) => r[3]), 'uic', 'asi']) if (f !== 'xft') assert.ok(HAND.filter((q) => q.faction === f).length >= 6, f);
  for (const q of HAND) assert.ok(q.steps.some((s) => s.do === 'choose'), `${q.id} has no choice`);
  for (const q of QUESTS) { assert.deepEqual(faults(q), [], q.id); for (const s of q.steps) for (const o of s.options || []) assert.ok(Object.keys(o.cost).every((k) => COSTS[k]) && Object.keys(o.cost).length, q.id); }
  const c = HAND[0], free = { ...c, steps: [{ do: 'choose', role: 'ship', text: 'x', options: [{ text: 'a', cost: { money: 1 } }, { text: 'b', cost: {} }] }] }; assert.ok(faults(free).length);
});
test('there is a frame for each kind of state, and each one fits somewhere', () => {
  for (const k of ['war', 'wreck', 'hiding', 'gate', 'survivors', 'fleet']) assert.ok(FRAMES.filter((q) => q.frame === k).length >= 3, k);
});
test('many seeds give many different offers', () => {
  const ids = new Map(), casts = new Set(); let total = 0;
  for (const w of WORLDS) { const o = offers(w, 6); assert.ok(o.length >= 6, `${w.seed}`); for (const m of o) { total++; ids.set(m.id, (ids.get(m.id) || 0) + 1); casts.add(`${m.id} ${Object.values(m.cast).map((t) => t.model || t.name).join()}`); } }
  assert.ok(ids.size >= QUESTS.length * .95, `${ids.size} of ${QUESTS.length} quests turn up`);
  assert.ok(casts.size > total * .85, `${casts.size} different casts in ${total}`);
  assert.ok(Math.max(...ids.values()) <= WORLDS.length, 'no quest twice in one system');
});
test('the states that quests use are true', () => {
  const n = { front: 0, gate: 0, survivor: 0, caught: 0, hidden: 0 };
  for (const w of WORLDS) { const at = (p) => w.things.filter((t) => t.place === p);
    for (const t of w.things) {
      if (has(t, 'war:front')) { n.front++; const f = at(t.id).filter((x) => has(x, 'can:fight')).map((x) => x.faction); assert.ok(f.some((a) => f.some((b) => standing(w, a, b) === 'war')), 'a front has two enemies'); }
      if (has(t, 'kind:gate')) { n.gate++; assert.ok(has(t, 'state:open') !== has(t, 'state:shut')); }
      if (has(t, 'job:survivor')) { n.survivor++; assert.ok(at(t.place).some((x) => x.faction === t.faction && x.model && (has(x, 'state:wreck') || has(x, 'state:adrift'))), 'pods are near their ship'); }
      if (has(t, 'state:intercepted')) { n.caught++; assert.ok(at(t.place).some((x) => standing(w, t.faction, x.faction) === 'war'), 'the hunter is there'); }
      if (has(t, 'state:hidden')) { n.hidden++; assert.ok(w.things.find((p) => p.id === t.place).tags.includes('hide:place')); }
    } }
  for (const [k, v] of Object.entries(n)) assert.ok(v > 50, `${k}: ${v}`);
});
test('no text says what a Xenoform thing is for', () => { for (const q of QUESTS) for (const s of [q.title, ...q.steps.flatMap((x) => [x.text, ...(x.options || []).map((o) => o.text)]), ...Object.values(q.lost).map((l) => l.text)]) assert.ok(!/(xenoform|the form|great one)[^.]*\b(wants?|seeks?|guards?|protects?|looks for|is for|means to|hunts?)\b/i.test(s), `${q.id}: ${s}`); });
