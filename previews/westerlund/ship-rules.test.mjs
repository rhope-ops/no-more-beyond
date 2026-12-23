// node --test previews/westerlund/ship-rules.test.mjs   One check for the builder, the fight and the yards
import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, better, FIT } from './parts.js';
import { SEATS, ARMOR, sheet, ofShip, ofScreen, fromScreen, check, measure, save, load, put, toShip, swing, area } from './ship-rules.js';
import * as Screen from './show-panels-build.js';
import { Battle, look } from './battle.js';
import { HULLS } from './intel-data.js';
import { dress, dice } from './intel.js';
import { SHIPS } from './battle-ships.js';
const { MODS, START, LARGE, EXAMPLES, PRIZE } = Screen, keys = (r) => r.faults.map((f) => f.key), clone = (x) => JSON.parse(JSON.stringify(x)), base = () => fromScreen(clone(START)), real = Object.values(HULLS).filter((h) => !h.borrowed && h.fleet !== 'any');

test('the seats and the plate are those of the screen, and each part has a seat', () => {
  for (const [id, m] of Object.entries(MODS)) assert.deepEqual(SEATS[id], { seat: m.seat, len: m.len }, id); for (const id of Object.keys(PARTS)) assert.ok(SEATS[id] || id === 'plate', id);
  assert.deepEqual([ARMOR.kinds, ARMOR.steps, ARMOR.t], [Screen.ARMOR.kinds, Screen.ARMOR.steps, Screen.ARMOR.t]); for (const m of Object.values(MODS)) for (const side of ['front', 'sides', 'back']) assert.equal(area(m, side), Screen.area(m, side));
});
test('a ship of the screen is the same ship here: mass, crew, beds, time to turn', () => { for (const s of [START, LARGE, ...EXAMPLES]) { const T = Screen.totals(s), q = ofScreen(s); assert.equal(q.tonnes, T.mass[0]); assert.equal(q.crew, T.crew); assert.equal(q.beds, T.beds); assert.equal(swing(fromScreen(s)), T.turn); assert.deepEqual(check(sheet(fromScreen(s))).faults, []); } assert.ok(check(ofScreen(PRIZE)).faults.length); });
// The hulls of the factions. This list is the report: who fails, and why
test('the ships of the factions pass the same check, but for ten: small Union ships are too heavy for their Folder engine, the ASI has none, and small ships of the Navy and the ASI have heat sinks that the fight does not use', () => {
  const bad = {}; for (const h of real) { const r = check(ofShip(dress(h.id))); if (!r.ok) bad[h.id] = keys(r).join(); }
  assert.deepEqual(bad, { 'exu-P-role1': 'lift', 'exu-P-role3': 'lift', 'jsn-A-ship1': 'heat', 'jsn-R-role1': 'heat', 'asi-A-ship1': 'heat,lift', 'asi-R-role2': 'heat,lift', 'asi-A-ship2': 'lift', 'asi-R-role4': 'lift', 'asi-A-ship3': 'lift', 'asi-A-ship4': 'lift' });
});
test('each fault alone gives its own sentence', () => {
  const without = (kind) => { const d = base(), at = d.parts.findIndex(([id]) => PARTS[id].kind === kind); d.parts.splice(at, 1); d.armor = []; return d; }, more = (d, id, n = 1, op) => { for (let i = 0; i < n; i++) { d = put(d, id, op); assert.ok(d, `a place for ${id}`); } return d; }, only = (d, key, say) => { const r = check(sheet(d)); assert.deepEqual(keys(r), [key], JSON.stringify(r.faults)); assert.match(r.faults[0].say, say); };
  only(without('bridge'), 'bridge', /Nobody can fly/); only(without('drive'), 'drive', /stays here/); only(without('folder'), 'lift', /No Folder engine/); assert.ok(keys(check(sheet(without('reactor')))).includes('reactor'));
  { const d = base(); d.parts = d.parts.filter(([id]) => id !== 'berths'); d.armor = []; only(d, 'beds', /no bed/); } { const d = base(); d.armor = [[1, 'sides', 200]]; only(d, 'lift', /too heavy for its Folder/); } { const d = base(); d.parts = d.parts.filter(([id]) => id !== 'rad2'); d.armor = []; only(d, 'heat', /too hot in/); }
  { const d = { ...base(), n: 18 }; d.parts = d.parts.map((p) => (p[0] === 'bridge1' ? ['bridge1', 16, 0] : p)); only(d, 'size', /feeds 14 sections/); } { let d = base(); d = more(d, 'cells', 4); d.parts = d.parts.filter(([id]) => id !== 'cargo'); d.armor = []; d = more(d, 'cells', 8); assert.ok(keys(check(sheet(d))).includes('command')); }
  only({ ...base(), parts: [...base().parts, ['laser', 10, 2]] }, 'place', /one place/); only({ ...base(), parts: [...base().parts, ['rail', 13, 1, 'machine']] }, 'place', /end on the frame/); only({ ...base(), armor: [[2, 'sides', 50]] }, 'armor', /vital part/); only({ ...base(), armor: [[1, 'sides', 55]] }, 'armor', /no plate of 55/); only({ ...base(), armor: [[1, 'sides', 50], [1, 'sides', 0]] }, 'armor', /two plates/); for (const t of [-1, 1.5, 4]) only({ ...base(), parts: base().parts.map((p) => (p[0] === 'laser' ? ['laser', 10, t] : p)) }, 'place', /four faces/);
  { const d = more({ ...base(), parts: base().parts.filter(([id]) => id !== 'berths' && id !== 'laser'), armor: [] }, 'bank'); d.parts.push(['bank2', 8, 0]); assert.ok(keys(check(sheet(d))).includes('form')); }
  PARTS.testdemi = { kind: 'tool', mass: 10, demi: true, name: 'A work' }; SEATS.testdemi = { seat: 'side', len: 1 }; try { const one = more(base(), 'testdemi'), r = check(sheet(one)); assert.ok(r.ok); assert.ok(r.notes.some((n) => n.key === 'hunted')); only(more(one, 'testdemi'), 'demi', /at most/); } finally { delete PARTS.testdemi; delete SEATS.testdemi; }
});
test('save and load give the same design, and a wrong line gives a reason', () => { for (const s of [START, LARGE, ...EXAMPLES]) { const d = fromScreen({ ...s, name: 'A; b,c · ü' }), t = save(d); assert.deepEqual(load(t), d); assert.ok(t.length < 700, `${t.length}`); } for (const t of ['', 'W2;;14;;', 'W1;;14;gun9.0.0;', 'W1;;14;constructor.0.0;', 'W1;;-4;;', 'W1;;14;laser.a.0;', 'W1;;14;laser.1.0;4.s.20', 'W1;;14;reactor1.2.0;0.s.20,0.s.50', 'W1;%E0%A4%A;14;;']) assert.throws(() => load(t), /not a ship design/, t); });

// ---------- random designs of all sizes
const KIT = [{ n: [8, 14], reactor: 'reactor1', bridge: 'bridge1', drive: ['drive2', 'drive4'], folder: 'folder1', rad: 'rad2', guns: ['rail', 'laser', 'beam', 'emp', 'cells'], more: ['shield', 'shield0', 'flak', 'sand', 'decoy', 'sensor', 'tank', 'bank', 'sink', 'cargo', 'green', 'wheel'] },
  { n: [34, 40], reactor: 'reactor3', bridge: 'bridge3', drive: ['drive8'], folder: 'folder2', rad: 'rad3', guns: ['rail2', 'laser2', 'lance', 'beam2', 'emp2', 'cells'], more: ['score', 'belt', 'flak', 'array', 'tank', 'bank2', 'cold', 'cargo', 'green', 'wheel', 'sand'] },
  { n: [90, 125], reactor: 'reactor4', bridge: 'bridge3', drive: ['drive8'], folder: 'folder2', rad: 'rad3', guns: ['rail3', 'laser3', 'lance3', 'beam3', 'emp3', 'cells'], more: ['score3', 'belt3', 'flak', 'array', 'bank3', 'cold3', 'wheel', 'green', 'tank'] }];
function draw(seed) { const r = dice(seed * 7919 + 1), K = KIT[seed % 3], pick = (l) => l[Math.floor(r() * l.length)], b = seed % 3; let d = { v: 1, name: `R${seed}`, n: K.n[0] + Math.floor(r() * (K.n[1] - K.n[0] + 1)), parts: [], armor: [] }; const add = (id, op) => { d = put(d, id, op) || d; }; add(pick(K.drive)); add(K.reactor); add(K.bridge); for (let i = 0; i <= r() * [1, 2, 3][b]; i++) add(K.folder); for (let i = 0; i <= r() * [3, 3, 9][b]; i++) add(K.rad); for (let i = 0; i <= r() * [3, 5, 6][b]; i++) add('berths'); for (let i = 0; i <= r() * [4, 8, 14][b]; i++) add(pick(K.guns), r() < .8 ? 'machine' : 'person'); for (let i = 0; i <= r() * [6, 10, 14][b]; i++) add(pick(K.more), r() < .5 ? 'person' : 'machine'); if (r() < .5) d.armor.push([1, pick(['front', 'sides', 'back']), pick([20, 50, 100])]); return d; }
test('each random design that the check allows works in the fight: it moves, it shoots, its stations run, and no energy comes from nowhere', () => {
  const N = 300, seen = [0, 0, 0], why = {}; for (let seed = 1; seed <= N; seed++) { const d = draw(seed), c = check(sheet(d)); assert.deepEqual(load(save(d)), d); if (!c.ok) { for (const k of keys(c)) why[k] = (why[k] || 0) + 1; continue; } if (!c.n.armed) { assert.ok(c.notes.some((n) => n.key === 'arms')); continue; } seen[seed % 3]++;
    const b = new Battle([toShip(d), SHIPS[[0, 2, 4][seed % 3]]], { seed, sims: false, d: 14000, laws: { limit: true } }), S = b.sides[0]; assert.ok(b.push(S) > 0, `${d.name} moves`); assert.equal(S.crew.filter((m) => m.kind === 'person').length, c.n.crew, `${d.name} crew`); for (const p of S.P) if (p.run === 'inter') assert.ok(b.runs(S, p), `${d.name}: ${p.name}`); assert.equal(S.on, c.n.store > 0, `${d.name} shield`);
    const F = look(b, 0), arms = [...new Set(S.guns.map((p) => p.arm))]; void F; for (let n = 0; n < 3 && !b.over; n++) b.turn([[...arms.map((arm) => ({ t: 0, do: 'fire', arm, at: -1 })), { t: 0, do: 'missiles', n: 9, at: -1 }], []]); assert.ok(b.log.some((e) => e.side === 0 && (e.kind === 'launch' || e.kind === 'beam')), `${d.name} shoots: ${arms}`); assert.ok(Math.abs(b.leak(0)) < .02, `${d.name} leak ${b.leak(0)}`); }
  assert.ok(seen.every((n) => n >= 15), `allowed: ${seen}, refused: ${JSON.stringify(why)}`);
});
test('the seconds until a ship is too hot are those of the fight', () => {
  let n = 0; for (const h of real) { const s = dress(h.id); if (s.parts.some((p) => p.kind === 'cold')) continue; const m = measure(ofShip(s)), b = new Battle([s, s], { seed: 3, sims: false, exact: true, d: 9e6 }), S = b.sides[0]; S.dv = 1e9; for (let i = 0; i < 12; i++) { b.turn([[{ t: 0, do: 'burn', way: -1 }], []]); } assert.equal(S.hot, m.restFor < 120, `${h.id}: ${m.restFor}`); n++; } assert.ok(n > 25);
});
test('ice: the fight uses the first cold store only, and the seconds with silent guns are those of the fight', () => {
  const big = fromScreen(clone(LARGE)); big.parts = big.parts.filter(([id]) => id !== 'tank' && id !== 'cargo' && id !== 'wheel'); const one = put(big, 'cold'), two = put(one, 'cold'); assert.ok(two); const t = [one, two].map((d) => measure(sheet(d)).restFor); assert.equal(t[0], t[1]); assert.match(check(sheet(two)).notes.find((n) => n.key === 'ice').say, /drives.*do not work beside it/);
  const s = toShip(one), b = new Battle([s, s], { seed: 1, sims: false, exact: true, d: 9e6 }), S = b.sides[0]; S.dv = 1e9; for (let i = 0; i < 15; i++) b.turn([[{ t: 0, do: 'burn', way: -1 }], []]); const used = 1 - S.cold.left / S.cold.full; assert.ok(Math.abs(used - b.t / t[0]) < .03, `fight ${used}, check ${b.t / t[0]}`); // a fight ends after 200 s
});
test('the screen keeps its stop for heat and power', () => { const p = clone(PRIZE); for (const i of p.list) if (i.id === 'berths') delete i.hp; const T = Screen.totals(p); assert.ok(T.heat[0] > T.shed[1]); assert.ok(Screen.trouble(T).some((s) => /of heat has no way out/.test(s))); });
