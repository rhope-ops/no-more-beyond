// node --test previews/westerlund/rooms.test.mjs   Parts for making goods, laboratory, sickbay and hangar: size, limits, price, research. The plan: docs/tasks/westerlund-rooms.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { PARTS } from './parts.js';
import { SEATS, check, sheet, put, load, save, fromScreen, toShip } from './ship-rules.js';
import { build } from './ship-yard.js';
import { World, FACTIONS, START, web } from './research.js';
import { START as FIRST, LARGE } from './show-panels-build.js';
import { Battle } from './battle.js';
import { create } from './game-systems.js';
import { PLAIN } from './join-test-kit.js';
import { FIRST as TEXT } from './join-yard.js';
const civil = Object.keys(PARTS).filter((id) => PARTS[id].civil), base = fromScreen(FIRST), big = fromScreen(LARGE), man = (d, id, op = 'person') => { const b = put(d, id); return b && { ...b, parts: b.parts.map((p) => (p[0] === id ? [p[0], p[1], p[2] ?? 0, op] : p)) }; }, less = (d, ...off) => ({ ...d, armor: [], parts: d.parts.filter(([id]) => !off.includes(id)) }), keys = (d) => check(sheet(d)).faults.map((f) => f.key), n = (d) => check(sheet(d)).n;

test('each work has forms by size: heavier, more people, dearer; every one has a seat, a name, a price and a maker', () => { assert.equal(civil.length, 24); for (const id of civil) { const P = PARTS[id]; assert.ok(SEATS[id]?.seat === 'core' && P.name && P.cost > 0 && P.from && P.tier && P.mass && P.seats, id); if (P.kind === 'maker') assert.ok(P.mass >= 110 && P.makes, id); if (P.small) { const Q = PARTS[P.small]; assert.equal(Q.big, id); assert.equal(Q.makes, P.makes); assert.ok(P.mass > Q.mass && P.seats > Q.seats && P.cost > Q.cost && P.over > (Q.over || 0) && SEATS[id].len > SEATS[Q.big && P.small].len, id); } else assert.ok(!P.over, `${id} goes into any frame`); } });
test('no size is forbidden: a small ship can carry a small one, a large frame a medium one, and the check names the limit', () => {
  for (const id of civil.filter((q) => PARTS[q].form === 0)) { const d = man(less(base, 'cargo', 'tank'), id, 'machine'); assert.ok(d, `${id} finds a place`); assert.deepEqual(keys(d), [], `${id}: ${keys(d)}`); }
  for (const id of civil.filter((q) => PARTS[q].form === 1)) { assert.ok(keys({ ...base, parts: [...base.parts, [id, 0, 0]] }).includes('form'), id); const d = man({ ...big, n: 44 }, id, 'machine') || man({ ...big, n: 60 }, id, 'machine'); assert.ok(d, id); assert.ok(!keys(d).includes('form')); }
  let d = less(base, 'cargo', 'tank'), k = 0; for (; k < 7; k++) { const b = man(d, 'refine'); if (!b || keys(b).length) break; d = b; } assert.ok(k >= 1 && k < 7, `${k} small ones fit with people`);
});
test('power and heat of a workshop count when somebody works there, and a machine uses power at each seat', () => {
  const d = less(base, 'cargo', 'tank'), a = n(d), b = n(man(d, 'refine')), c = n(man(d, 'refine', 'machine')), idle = n(put(d, 'refine')); assert.ok(Math.abs(b.rest - a.rest - PARTS.refine.heat) < 1, `${b.rest - a.rest}`); assert.ok(idle.rest < b.rest); assert.ok(Math.abs(b.steady - a.steady - PARTS.refine.mw) < 1e-6); assert.ok(Math.abs(c.steady - b.steady - PARTS.refine.seats) < 1e-6); assert.equal(b.crew - a.crew, PARTS.refine.seats); assert.equal(c.crew, a.crew);
});
test('two ships of one frame: the one full of workshops loses to its sister with guns', () => {
  let a = less(base, 'cargo', 'tank', 'laser', 'berths'), b = less(base, 'cargo', 'tank', 'laser', 'berths'); for (const id of ['refine', 'icer']) a = man(a, id, 'machine') || a; a = put(a, 'laser'); for (const id of ['laser', 'laser', 'rail', 'cells']) { const q = id === 'rail' ? man(b, id, 'machine') : put(b, id); if (q) b = q; } let lost = 0; const N = 20; for (let s = 1; s <= N; s++) { const f = new Battle([toShip(a), toShip(b)], { seed: s, sims: false, d: 20000 }); f.run?.(300); for (let i = 0; !f.over && i < 60; i++) f.turn(); if (f.over?.winner === 1) lost++; } assert.ok(lost >= N * .9, `${lost} of ${N}`);
});
test('the research of the factions is as it was before these parts, and the player can reach each of them', () => {
  const was = { 1: ['ab33a62e9c8e', '8aa97cad682f'], 2: ['fbca95b065b8', 'e2acf2817393'], 3: ['7b142d79657f', '48a4fd431707'] }, sha = (t) => createHash('sha1').update(t).digest('hex').slice(0, 12); for (const s of [1, 2, 3]) { const w = new World({ seed: s, own: {} }); for (let i = 0; i < 1500; i++) w.day(); assert.deepEqual([sha(w.save()), sha(JSON.stringify(FACTIONS.map((f) => web(f, s))))], was[s]); } // the numbers of the commit before
  for (const id of civil) { for (const f of FACTIONS) assert.ok(START[f].has(id)); assert.equal(START.own.has(id), PARTS[id].tier === 'basic'); assert.equal(!!web('own', 5, 'nmb').topics[`part:${id}`], PARTS[id].tier !== 'basic'); }
});
test('a yard builds a medium form for a friend and not for a stranger; the ship says who works where', () => {
  const g = create({ seed: 1, systems: PLAIN }), key = (f) => (f < 'me' ? `${f}|me` : `me|${f}`), T = g.x('test'); T.pay(null, 'me', 1e9, 'test'); for (const k of ['parts', 'plate', 'nevenite', 'electronics', 'rare']) T.make(g.w.me.at, k, 1e9, 'test'); const f = g.w.places[g.w.me.at].own, B = less(big, 'cargo', 'berths', 'bank', 'tank'), d = man(B, 'refine2', 'machine'); for (const q of g.w.sys.war.fs) g.w.standing[key(q)] = 0; assert.equal(g.act('yard', 'price', { design: save(d), fresh: true }).ok, false); assert.deepEqual(keys(d), []); assert.match(g.act('yard', 'price', { design: save(d), fresh: true }).why, /standing/); g.w.standing[key(f)] = 100; const yes = g.act('yard', 'price', { design: save(d), fresh: true }); assert.ok(yes.ok, yes.why); assert.ok(build(d, { knows: START.exu }).ok);
  const t = save(man(less(load(TEXT), 'cargo', 'tank'), 'lab', 'machine')), s = T.ship({ hull: 'yard:small', own: 'me', at: g.w.me.at, mods: [t] }); g.drain(); assert.deepEqual(g.ask('yard', 'rooms', { ship: s }), []); const l = g.ask('yard', 'rooms', { ship: s, kind: 'lab' }); assert.equal(l.length, 1); assert.equal(l[0].op, 'machine'); T.fit(s, [save(put(less(load(TEXT), 'cargo', 'tank'), 'lab'))]); assert.equal(g.ask('yard', 'rooms', { ship: s, kind: 'lab' }).length, 0);
  assert.equal(g.ask('research', 'teaches', { part: 'shield', from: 'w', share: 1 }).days, 5); T.fit(g.w.me.ship, [t]); assert.equal(g.ask('research', 'teaches', { part: 'shield', from: 'w', share: 1 }).days, 2);
});
