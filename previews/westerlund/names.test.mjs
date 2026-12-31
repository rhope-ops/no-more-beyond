// node --test previews/westerlund/names.test.mjs   Each ship has a name of its own, and it keeps it
import test from 'node:test';
import assert from 'node:assert/strict';
import { SAID, FIRST, LAST, STYLES, BEFORE as SHIP_BEFORE, twice, shared, spare, all, called, named, token, said, sort } from './ship-names.js';
import { HULLS, NAMES } from './intel-data.js';
import { HULLS as REAL_HULLS } from './intel-hulls.js';
import { CONTENT } from './content.js';
import { NAMES as PORT_NAMES, MINER_NAMES, BEFORE as PORT_BEFORE } from './port-data.js';
import { VTOL_POD_SPECS } from './agf-pods.js';
import { KILO } from './kilo-data.js';
import { MODEL_BEFORE, NAME_BEFORE, beforeOf, findByBefore } from './before-names.js';
import { create, open } from './game-systems.js';
const LEAST = 150, LIVING = 5000; // names for each style. LIVING: numbers of the world in more than 20 years
const calm = (g, days) => { while (g.w.day < days) { g.w.sys.me.meet = null; if (g.w.fight) g.auto(); g.days(10); } return g; };

test('a style for each faction and for pirates, at least 150 names in it, and none two times', () => { for (const f of [...Object.keys(NAMES).filter((k) => k !== 'xft'), 'pir']) { assert.ok(STYLES.includes(f), f); const l = all(f); assert.ok(l.length >= LEAST, `${f} ${l.length}`); assert.equal(new Set(l).size, l.length, f); for (const n of [...SAID[f], ...FIRST[f], ...LAST[f]]) assert.ok(n && n === n.trim() && n[0] === n[0].toUpperCase(), n); } });
test('no word stands two times in a list', () => { for (const f of STYLES) for (const T of [SAID, FIRST, LAST]) assert.equal(new Set(T[f]).size, T[f].length, `${f}: ${T[f].filter((n, i) => T[f].indexOf(n) !== i)}`); });
test('no pair says one word two times', () => { assert.ok(twice('Recorded Record') && !twice('Open Record')); for (const f of STYLES) assert.deepEqual(all(f).filter(twice), [], f); });
test('names that are in use for the ships of a faction stay, and only a Sovereign has the name of its class', () => { for (const h of Object.values(HULLS)) { if (!SAID[h.fleet]) continue; assert.equal(all(h.fleet).includes(h.name), h.cls !== 3, `${h.fleet} ${h.name}`); } assert.equal(called(1, 's9', 'gfd', true), 'Throne of Saturn'); for (const f of STYLES) assert.ok(!all(f).includes('Second Shift'), 'the ship of the player'); });
test('two numbers of one faction never share a name, in any world', () => { for (const seed of [1, 2, 77]) for (const f of STYLES) { const s = new Set(); for (let i = 0; i < LIVING; i++) s.add(called(seed, `s${i}`, f)); assert.equal(s.size, LIVING, `${seed} ${f}`); } });
test('the same world gives the same name, another world another one', () => { for (const f of STYLES) { assert.equal(called(5, 's40', f), called(5, 's40', f)); let n = 0; for (let i = 0; i < 100; i++) n += called(5, `s${i}`, f) === called(6, `s${i}`, f); assert.ok(n < 25, `${f} ${n}`); } });
test('in worlds of 300 days: no name two times among the living ships of a faction, nobody is called Convoy, and the names cost nothing of the world', () => { for (const seed of [1, 2, 3]) { const g = calm(create({ seed }), 300), was = g.save(), by = {}; for (const id in g.w.ships) { const S = g.w.ships[id]; if (S.state === 'wreck') continue; const n = named(g.w, id); assert.ok(!['Convoy', 'Salvager', 'Charter', 'A ship'].includes(n), n); assert.ok(!(by[S.own] ??= new Set()).has(n), `${S.own} ${n}`); by[S.own].add(n); assert.match(sort(S), /class/); } assert.equal(g.save(), was); } });
test('a name stays: when others die, after a load, when the ship is gone; and a ship that is taken gets a new one', () => {
  const g = calm(create({ seed: 1 }), 60), w = g.w, id = Object.keys(w.ships).find((s) => w.ships[s].own === 'gfd' && !w.ships[s].name), n = named(w, id), t = token(w, id); assert.equal(named(open(g.save()).w, id), n); for (const s in w.ships) if (s !== id) delete w.ships[s]; assert.equal(named(w, id), n); g.x('test').give(id, 'pir'); assert.notEqual(named(w, id), n); assert.ok(all('pir').includes(named(w, id))); delete w.ships[id]; assert.equal(said(w, t), n);
});
test('a ship of the player keeps the name of the people it came from, and the first ship is the Second Shift', () => { const g = create({ seed: 2 }), w = g.w; assert.equal(named(w, w.me.ship), 'Second Shift'); const id = Object.keys(w.ships).find((s) => w.ships[s].own === 'exu'), n = named(w, id); g.x('test').give(id, 'me'); assert.equal(named(w, id), n); assert.equal(said(w, token(w, id)), n); });
test('no two styles share a name in one world; the names of SAID stay with their people; a Sovereign shares its name with nobody', () => {
  const lists = STYLES.map((f) => [f, new Set(all(f))]), every = new Set(STYLES.flatMap(all)), extra = STYLES.flatMap(spare); assert.equal(new Set(extra).size, extra.length); for (const n of extra) assert.ok(!every.has(n) && !twice(n), n); for (const f of STYLES) assert.ok([...shared().values()].filter((q) => f in q.in).length <= spare(f).length, f);
  for (const seed of [1, 2, 3]) { const who = new Map(); for (const h of Object.values(HULLS)) if (h.cls === 3 && SAID[h.fleet]) who.set(h.name, h.fleet); for (const [f, l] of lists) for (let i = 0; i < l.size; i++) { const n = called(seed, `s${i}`, f); assert.ok(!who.has(n) || who.get(n) === f, `${seed} ${n}: ${who.get(n)} and ${f}`); who.set(n, f); } for (const [n, q] of shared()) { const l = q.of.filter((f) => SAID[f].includes(n)); if (l.length === 1 && !Object.values(HULLS).some((h) => h.cls === 3 && h.name === n)) assert.equal(who.get(n), l[0], n); } }
});
test('the page shows names: ships at a port are not two times the same, none is called Convoy, and a lent ship has a name of its own', () => { let seen = 0;
  for (const seed of [1, 2, 3]) { const g = create({ seed }), w = g.w; for (let i = 0; i < 6; i++) { calm(g, w.day + 10); const l = g.view().me.here?.ships || [], k = l.map((s) => `${s.f}|${s.name}`); seen += l.length; assert.equal(new Set(k).size, k.length, k.join(', ')); assert.ok(!l.some((s) => s.name === 'Convoy')); } }
  assert.ok(seen > 0, 'no ship seen at a port');
  const g = create({ seed: 1 }), w = g.w, first = w.me.ship, foe = Object.keys(w.ships).find((s) => w.ships[s].own === 'pir'); g.x('test').fight({ sides: [[first], [foe]], place: w.me.at }); g.end({ won: 1, lost: [first] }); assert.ok(g.act('rescue', 'wait').ok); assert.notEqual(w.me.ship, first); assert.equal(named(w, w.me.ship), called(w.seed, w.me.ship, w.me.faction)); assert.notEqual(named(w, w.me.ship), 'Second Shift');
});
test('no name appears twice across content, intel hulls, ports, kilo structures and SAID, and kept names stay unchanged', () => {
  // 1. All 390 CONTENT models have globally unique names
  const cSeen = new Map();
  for (const [id, name] of CONTENT) { assert.ok(!cSeen.has(name), `duplicate in content.js: ${name} (${cSeen.get(name)} and ${id})`); cSeen.set(name, id); }
  // 2. All 55 real intel HULLS have globally unique names
  const hSeen = new Map();
  for (const h of REAL_HULLS) { assert.ok(!hSeen.has(h.name), `duplicate in intel-hulls.js: ${h.name} (${hSeen.get(h.name)} and ${h.id})`); hSeen.set(h.name, h.id); }
  // 3. All port freighters, miners, and kilo structures are globally unique and never collide with CONTENT, HULLS, or ship-names banks
  const pSeen = new Map();
  const bankAll = new Set(STYLES.flatMap(all));
  for (const [f, list] of Object.entries(PORT_NAMES)) for (const n of list) { assert.ok(!pSeen.has(n), `dup port freighter ${n}`); assert.ok(!cSeen.has(n), `port freighter ${n} collides with content`); assert.ok(!hSeen.has(n), `port freighter ${n} collides with hull`); assert.ok(!bankAll.has(n), `port freighter ${n} collides with ship-names`); pSeen.set(n, `port:${f}`); }
  for (const [f, list] of Object.entries(MINER_NAMES)) for (const n of list) { assert.ok(!pSeen.has(n), `dup port miner ${n}`); assert.ok(!cSeen.has(n), `port miner ${n} collides with content`); assert.ok(!hSeen.has(n), `port miner ${n} collides with hull`); assert.ok(!bankAll.has(n), `port miner ${n} collides with ship-names`); pSeen.set(n, `miner:${f}`); }
  for (const [f, q] of Object.entries(KILO)) { assert.ok(!pSeen.has(q.name), `dup kilo ${q.name}`); assert.ok(!cSeen.has(q.name), `kilo ${q.name} collides with content`); assert.ok(!hSeen.has(q.name), `kilo ${q.name} collides with hull`); assert.ok(!bankAll.has(q.name), `kilo ${q.name} collides with ship-names`); pSeen.set(q.name, `kilo:${f}`); }
  // 4. Kept names stay unchanged; numbers only appear in Extrasolar Union ship names
  assert.equal(CONTENT.find(([id]) => id === 'jsn/A/ship4')?.[1], 'Zeus');
  assert.ok(SAID.exu.includes('Monitor 44'));
  assert.ok(SAID.jsn.includes('Pasithee'));
  for (const f of STYLES) if (f !== 'exu') for (const n of all(f)) assert.doesNotMatch(n, /\d/, `number outside exu: ${f} ${n}`);
  for (const [id, name] of CONTENT) if (!id.startsWith('exu/') && !id.startsWith('xft/')) assert.doesNotMatch(name, /\d/, `number in content outside exu: ${id} ${name}`);
});
test('every old joke name is gone from active names and stays findable as before', () => {
  const BANNED = ['Cash Only', 'Tea at Four', 'Due Diligence', 'Hostile Takeover', 'Unpaid Intern', 'Loud Uncle', 'Not Today', 'Big Ask', 'Petty Sessions', 'First Impression', 'Full Disclosure', 'Almost Perfect', 'Paid in Teeth', 'The Old Captain’s Fault', 'Second Mortgage', 'Synergy', 'Pay Dirt', 'Rust Bucket', 'The Crown', 'The Due Date'];
  const active = new Set([...CONTENT.map((c) => c[1]), ...Object.values(HULLS).map((h) => h.name), ...STYLES.flatMap(all), ...Object.values(PORT_NAMES).flat(), ...Object.values(MINER_NAMES).flat(), ...Object.values(KILO).map((k) => k.name), ...VTOL_POD_SPECS.map((v) => v.name)]);
  for (const b of BANNED) {
    assert.ok(!active.has(b), `banned joke name still active: ${b}`);
    assert.ok(findByBefore(b).length > 0, `old name not findable via before: ${b}`);
  }
  assert.equal(beforeOf('nmb-P-ship1'), 'Due Diligence');
  assert.equal(beforeOf('fleet2-nmb-P-ship1'), 'Due Diligence');
  assert.equal(beforeOf('Zanzibar'), 'Cash Only');
  assert.equal(beforeOf('Mendeleev'), 'Tea at Four');
  assert.equal(PORT_BEFORE.Zanzibar, 'Cash Only');
  assert.equal(SHIP_BEFORE.Zirconium, 'Due Diligence');
  for (const v of VTOL_POD_SPECS) assert.ok(v.before && v.before !== v.name, `agf-pods ${v.id} missing before`);
  for (const [f, q] of Object.entries(KILO)) if (f !== 'cng') assert.ok(q.before, `kilo ${f} missing before`);
  assert.ok(Object.keys(MODEL_BEFORE).length >= 400);
  assert.ok(Object.keys(NAME_BEFORE).length >= 540);
  // Archived fleet renames from fleet-mma, fleet-nmb, fleet-exu are all findable as before
  for (const old of ['Sincerest Form', 'Borrowed Teeth', 'Apprentice', 'Glove', 'Branch Office', 'Regional Headquarters', 'The Atrium', 'Business Class', 'Net Extraction', 'Retainer', 'Field Office', 'Clearing House', 'Head Office', 'Swallow', 'Regolith', 'Sherpa']) {
    assert.ok(findByBefore(old).length > 0, `archived old name not findable: ${old}`);
  }
  assert.equal(beforeOf('Subdeacon'), 'Soft Hands');
  assert.equal(beforeOf('Abbess, first drawing'), 'First Mother');
  assert.equal(beforeOf('agf-A-p1'), 'First Mother');
});
test('shipyard grid filters null before-lines and dock-cng names match diamond vs star forms', async () => {
  const { readFileSync } = await import('node:fs');
  const appSrc = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(appSrc, /c\.append\(\.\.\.\[[^\n]*was\(key\)[^\n]*\]\.filter\(Boolean\)\)/, 'grid cards must filter out null was(key)');
  assert.equal(beforeOf('fleet2-jsn-A-ship4'), null, 'Zeus has no old name');
  const { Dock } = await import('./dock-cng.js');
  const d = new Dock([{ ship: 'ship1A', path: 20 }, { ship: 'ship1B', path: 20 }, { ship: 'ship4A', path: 20 }, { ship: 'ship4B', path: 20 }], 1);
  for (const q of d.seats) d.set(q, 'open');
  const texts = d.log.map((e) => e.text);
  assert.ok(texts.some((t) => t.startsWith('Amendment:')), texts.join(' | '));
  assert.ok(texts.some((t) => t.startsWith('Motion:')), texts.join(' | '));
  assert.ok(texts.some((t) => t.startsWith('Plenary:')), texts.join(' | '));
  assert.ok(texts.some((t) => t.startsWith('Parliament:')), texts.join(' | '));
});
