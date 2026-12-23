// Tests of the tags and the quests. No three.js, no browser. Run: node --test tags.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { VOCAB, known, find, fits, parse, now, change, wreck, describe } from './tags.js';
import { CONTENT, SOURCE } from './content.js';
import { fingerprint } from './tag-models.mjs';
import { QUESTS, RELATIONS, cast, make, offers, faults, gone, random } from './quests.js';
import { sampleWorld, NO } from './quest-world.js';
const T = Object.fromEntries(CONTENT.map(([id, , t]) => [id, new Set(t.replace(/\?/g, '').split(' '))])), raw = Object.fromEntries(CONTENT.map(([id, , t]) => [id, t])), WORLDS = Array.from({ length: 2000 }, (_, i) => sampleWorld(i));
const the = (t, g) => [...t].filter((x) => x.startsWith(`${g}:`));

test('content.js was written from the present models', () => assert.equal(SOURCE, fingerprint(), 'A model changed. Run: node tag-models.mjs <three folder>'));
test('every model has one kind, faction, size and role, and only known tags', () => { for (const [id, t] of Object.entries(T)) { for (const x of t) assert.ok(known(x), `${id}: ${x}`); for (const g of ['kind', 'faction', 'size', 'role']) assert.equal(the(t, g).length, 1, `${id}: ${g}`); } assert.equal(Object.keys(T).length, CONTENT.length, 'ids are unique'); });
test('tags are true', () => {
  const has = (id, ...l) => l.forEach((x) => assert.ok(T[id].has(x), `${id} must have ${x}`)), not = (id, ...l) => l.forEach((x) => assert.ok(!T[id].has(x), `${id} must not have ${x}`));
  has('spc/A/craft2', 'can:mine', 'has:cutter'); not('spc/A/craft1', 'can:fight', 'can:mine', 'can:carry'); not('spc/A/craft3', 'can:fight'); has('exu/R/role9', 'can:salvage'); not('exu/R/role9', 'can:mine'); has('jsn/A/ship3', 'has:folder'); has('spc/R/role6', 'cargo:containers', 'can:carry');
  for (const [id, t] of Object.entries(T)) { if (t.has('role:sovereign')) assert.ok(t.has('can:fight') && !t.has('can:carry') && !t.has('cargo:containers'), `${id} is only for war`); if (t.has('faction:jsn') || t.has('faction:mma') || t.has('faction:xft')) assert.ok(!t.has('cargo:containers'), `${id} shows no containers`); if (t.has('role:miner')) assert.ok(t.has('has:cutter') && (t.has('has:bay') || ((t.has('faction:mma') || t.has('faction:cng')) && t.has('cargo:hold'))), id); /* the Reach and The Congress keep ore in a hold: no processing bay */ if (t.has('faction:xft')) assert.ok(t.has('role:unknown') && !t.has('has:habitat') && !t.has('can:mine'), id); }
});
test('the player does not see what is hidden', () => { for (const [id, t] of Object.entries(raw)) for (const x of t.split(' ')) { if (id.startsWith('xft') && /^(can|has|arms):/.test(x)) assert.ok(x.endsWith('?'), `${id}: ${x}`); if (id.startsWith('jsn') && x.startsWith('arms:')) assert.ok(x.endsWith('?'), `${id}: ${x}`); if (/^(spc|exu|gfd|nmb|mma)/.test(id)) assert.ok(!x.endsWith('?'), `${id}: ${x}`); }
  const ship = { tags: ['kind:ship', 'arms:rail'], hidden: ['arms:*'] }; assert.deepEqual(describe(ship), ['kind:ship']); assert.ok(fits(ship, 'arms:rail')); });
test('the search', () => {
  const a = { id: 'a', tags: ['kind:ship', 'size:small', 'can:mine', 'has:folder'], model: 'spc/A/craft2' }, b = { id: 'b', tags: ['kind:ship', 'size:large'] }, w = wreck(a);
  assert.deepEqual(find([a, b], 'kind:ship can:mine'), [a]); assert.deepEqual(find([a, b], 'size:small|large').length, 2); assert.deepEqual(find([a, b], '-can:mine'), [b]); assert.deepEqual(find([a, b], 'model:spc/A/craft2'), [a]);
  assert.ok(!fits(w, 'kind:ship') && fits(w, 'kind:ship state:wreck') && !fits(w, 'can:mine state:wreck') && fits(w, 'has:folder state:wreck')); assert.ok(!fits(change(a, [], ['has:folder']), 'has:folder')); assert.ok(fits(change(change(a, [], ['has:folder']), ['has:folder']), 'has:folder')); assert.ok(!fits(change(w, [], ['state:wreck']), 'state:wreck')); assert.deepEqual(a.live, undefined);
  for (const q of ['kind:shp', 'ship', 'colour:red', '']) assert.throws(() => parse(q)); assert.throws(() => change(a, ['state:broken']));
});
test('each quest is written without faults, and every fault is found', () => {
  for (const q of QUESTS) { assert.deepEqual(faults(q), [], q.id); for (const s of Object.values(q.needs)) for (const w of parse(s)) if (w.g === 'model') assert.ok(T[w.any[0]] && !NO.has(w.any[0]), `${q.id}: ${w.any[0]}`); } assert.equal(new Set(QUESTS.map((q) => q.id)).size, QUESTS.length);
  const q = QUESTS[0], bad = (x) => assert.ok(faults({ ...q, ...x }).length, JSON.stringify(x)); bad({ needs: { ship: 'kind:shp' } }); bad({ links: [['ship', 'besides', 'world']] }); bad({ steps: [{ do: 'dance', role: 'ship', text: 'x' }] }); bad({ steps: [{ do: 'go', role: 'nobody', text: 'x' }] }); bad({ steps: [{ do: 'go', role: 'ship', text: '{count}' }] }); bad({ steps: [{ do: 'go', role: 'ship', text: '{sheep}' }] }); bad({ lost: {} }); bad({ lost: { ...q.lost, ship: { text: 'x', then: 9 } } });
});
test('only colonies ask for food and water', () => { for (const q of QUESTS) for (const s of q.steps) if (s.do === 'carry' && [s.goods].flat().some((g) => g === 'food' || g === 'water') && q.id !== 'rock') assert.ok(/^kind:colony/.test(q.needs[s.to || s.role]), q.id); });
test('2,000 systems: every cast is right, and no text shows a gap or a secret', () => {
  const used = new Map(QUESTS.map((q) => [q.id, 0])); let none = 0;
  for (const w of WORLDS) { let any = 0; for (const q of QUESTS) { const m = make(q, w); if (!m.ok) { assert.ok(m.why, q.id); continue; } used.set(q.id, used.get(q.id) + 1); if (q.by === 'template') any++; const L = Object.values(m.cast); assert.equal(new Set(L).size, L.length, 'different things'); for (const [k, s] of Object.entries(q.needs)) assert.ok(fits(m.cast[k], s), `${q.id} ${k}`); for (const [a, rel, b] of q.links || []) assert.ok(RELATIONS[rel](w, m.cast[a], m.cast[b]), `${q.id} ${a} ${rel} ${b}`);
      const text = [m.title, ...m.steps.map((s) => s.text), ...Object.values(m.lost).map((l) => l.text)].join(' '); assert.ok(!/[{}]|undefined|NaN|\w+:\w+/.test(text), `${q.id}: ${text}`); for (const s of m.steps) for (const k of ['count', 'days']) if (k in s) assert.ok(Number.isInteger(s[k]) && s[k] > 0, q.id); } if (!any) none++; }
  console.log(`# systems where a quest fits: ${[...used].map(([k, n]) => `${k} ${(n / 20).toFixed(0)}%`).join(', ')}; systems without any generated quest: ${none}`);
  for (const [k, n] of used) assert.ok(n > 20, `${k} fits in only ${n} of 2,000 systems`); assert.equal(none, 0);
});
test('the same seed gives the same system and the same quests, another seed gives others', () => { const show = (w, s) => JSON.stringify(offers(w, 4, s)); for (let i = 0; i < 40; i++) assert.equal(show(sampleWorld(i), 1), show(WORLDS[i], 1)); assert.ok(new Set(WORLDS.slice(0, 200).map((w) => show(w, 0))).size > 198); assert.notEqual(show(WORLDS[3], 0), show(WORLDS[3], 5)); });
test('a "no" is true: cast() agrees with a search over every combination', () => {
  let yes = 0, no = 0; const tags = ['can:mine', 'can:fight', 'can:carry'], F = ['faction:spc', 'faction:exu', 'faction:gfd'], rel = Object.keys(RELATIONS), R = ['a', 'b', 'c'];
  for (let i = 0; i < 4000; i++) { const r = random(`small/${i}`), pick = (l) => l[Math.floor(r() * l.length)], things = [{ id: 'p0', tags: ['kind:place'] }, { id: 'p1', tags: ['kind:place'] }, ...Array.from({ length: 4 }, (_, k) => ({ id: `s${k}`, place: pick(['p0', 'p1']), tags: ['kind:ship', pick(F), pick(tags)] }))], w = { seed: i, things, standing: { 'spc|exu': pick(['war', 'trade', 'none']), 'gfd|exu': 'war' } };
    const q = { id: 'x', needs: Object.fromEntries(R.map((k) => [k, pick(['kind:ship', 'kind:ship', 'kind:place', `kind:ship ${pick(tags)}`])])), links: Array.from({ length: 1 + Math.floor(r() * 3) }, () => { const a = pick(R); return [a, pick(rel), pick(R.filter((x) => x !== a))]; }) };
    let can = false; for (const a of things) for (const b of things) for (const c of things) { if (a === b || b === c || a === c) continue; const g = { a, b, c }; if (R.every((k) => fits(g[k], q.needs[k])) && q.links.every(([x, y, z]) => RELATIONS[y](w, g[x], g[z]))) can = true; } assert.equal(cast(q, w).ok, can, JSON.stringify(q)); can ? yes++ : no++; } assert.ok(yes > 400 && no > 400, `${yes} yes, ${no} no`);
});
test('a quest knows what to do when somebody is gone', () => { for (const w of WORLDS.slice(0, 200)) for (const m of offers(w)) for (const [k, t] of Object.entries(m.cast)) { if (now(t).has('kind:place')) continue; const g = gone(m, t.id); assert.ok(g.role === k && g.text && g.then, `${m.id} ${k}`); } });
test('one Sovereign and one capital colony for each faction, and no model marked No', () => { for (const w of WORLDS) for (const f of VOCAB.faction) { for (const s of ['size:sovereign', 'size:seat']) assert.ok(w.things.filter((t) => t.faction === f && t.tags.includes(s)).length < 2); } assert.ok(!WORLDS.some((w) => w.things.some((t) => NO.has(t.model)))); });
