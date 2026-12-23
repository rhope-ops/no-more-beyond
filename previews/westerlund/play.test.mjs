// node --test previews/westerlund/play.test.mjs   What a player knows and orders (play-plan.js). No drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FieldBattle } from './field-battle.js';
import { sight, forecast } from './sight.js';
import { Eyes, orders, strikes, split, join, budget, guess, scans, best } from './play-plan.js';
import { SHIPS } from './battle-ships.js';
import { armed } from './shipdata.js';
import { HABITS } from './doctrine.js';
const base = SHIPS[2], A = { ...armed(base, { ...HABITS.nmb, mass: 1, fit: { rail: 1, laser: 1, beam: 1, missiles: 1, flak: 1, shield: 1 } }), fleet: 'nmb' }, B = { ...armed(base, HABITS.exu), fleet: 'exu' }, quiet = { sims: false, yaw: [Math.PI / 2, Math.PI / 2 + .3], roll: [0, 0], skill: [.7, .6], d: 20000 };
const fight = (seed, o = {}) => new FieldBattle([A, B], { ...quiet, seed, ...o }), part = (b, f) => b.sides[1].P.filter((p) => p.ok && f(p)).map((p) => p.i), scan = (b) => { b.turn([[{ t: 0, do: 'scan' }], []]); };

test('a view holds no part that nobody saw, and a scan shows it', () => {
  const b = fight(1), e = new Eyes(), v = e.see(sight(b, 0), b), kinds = new Set(v.foe.parts.map((p) => p.kind)); for (const k of ['reactor', 'bridge', 'battery', 'folder']) assert.ok(!kinds.has(k), k); assert.ok(kinds.has('gun') && v.unseen); assert.equal(v.foe.citadel, null);
  scan(b); assert.ok(scans(b)); const w = e.see(sight(b, 0), b); assert.ok(w.foe.parts.some((p) => p.kind === 'reactor')); assert.equal(w.unseen, false); assert.ok(w.foe.citadel > 0); });

test('when only an unknown part changes, the view does not change', () => {
  const see = (hit) => { const b = fight(3), e = new Eyes(); e.see(sight(b, 0), b); const F = b.sides[1], n = F.P.filter((p) => p.ok && !e.parts.has(p.i)); assert.ok(n.length > 2); if (hit) for (const p of n) { p.ok = false; p.hurt = 1; } const { own, ...v } = e.see(sight(b, 0), b); return JSON.stringify(v); }; assert.equal(see(true), see(false)); });

test('a part out of sight keeps its last look', () => { const b = fight(4), e = new Eyes(); scan(b); e.see(sight(b, 0), b); b.turn([[], []]); assert.ok(!scans(b)); const r = part(b, (p) => p.kind === 'reactor')[0]; b.sides[1].P[r].hurt = .8; const p = e.see(sight(b, 0), b).foe.parts.find((q) => q.i === r); assert.ok(p.old && p.hurt < .5); });

test('orders: one for a kind, one for each gun after a split, none without a change, and take() keeps all', () => {
  const b = fight(5), S = b.sides[0], at = part(b, (p) => p.arm === 'rail'); let P = strikes(S); assert.equal(orders(S, P).length, 0); P[0].on = true; P[0].at = at; assert.deepEqual(orders(S, P).map((o) => o.arm), ['rail']); const n = P[0].guns.length; assert.ok(n > 1);
  P = split(P, 0); P[1].t = 5; assert.equal(orders(S, P).length, n); assert.equal(join(P, 0)[0].guns.length, n); P = join(P, 0); const l = orders(S, P); b.take(0, l); assert.equal(S.orders.length, l.length); b.begin([l, []]); while (b.tock()); b.end(); assert.equal(orders(S, P).length, 0);
  b.take(0, Array.from({ length: 30 }, () => ({ t: 0, do: 'scan' }))); assert.equal(S.orders.length, budget(b)); });

test('the forecast says when the shield goes off, for each mix of weapons', () => {
  for (const mix of [['rail'], ['rail', 'laser'], ['rail', 'laser', 'beam']]) { let good = 0; for (let i = 0; i < 40; i++) { const b = fight(i + 1), S = b.sides[0], v = new Eyes().see(sight(b, 0), b), at = part(b, (p) => p.arm === 'rail'), P = strikes(S).filter((s) => mix.includes(s.arm)).map((s) => ({ ...s, on: true, at })); assert.equal(P.length, mix.length); const l = orders(S, P), f = forecast(v, l, { secs: 60 }).off[0]?.[0]; b.turn([l, []]); for (let n = 0; n < 5; n++) b.turn([[], []]); const real = b.log.find((e) => e.kind === 'shield' && e.side === 1 && !e.on)?.t; if (f != null && real != null ? Math.abs(f - real) <= 1.5 : f == null && real == null) good++; } assert.ok(good >= 32, `${mix}: ${good} of 40`); } });

test('the range of hits holds the true number', () => {
  for (const [name, f] of [['gun', (p) => p.arm === 'rail'], ['bridge', (p) => p.kind === 'bridge'], ['reactor', (p) => p.kind === 'reactor']]) { let good = 0; const wide = []; for (let i = 0; i < 40; i++) { const b = fight(i + 1), S = b.sides[0], e = new Eyes(); scan(b); const F = b.sides[1]; F.on = false; F.why = 'order'; F.Q = 0; const v = e.see(sight(b, 0), b), at = [part(b, f)[0]], s = { ...strikes(S)[0], on: true, t: 0, at }, g = guess(b, v, s); wide.push(g.hi - g.lo); let hits = 0, n = 0; const from = b.log.length; b.turn([orders(S, [s]), []]); while (n++ < 14 && F.P[at[0]].ok) b.turn([[], []]); const end = b.log.findIndex((q, j) => j >= from && q.kind === 'lost' && q.part === at[0]); hits = b.log.slice(from, end < 0 ? undefined : end).filter((q) => q.kind === 'impact' && q.side === 1).length; if (end >= 0 ? hits >= g.lo && hits <= g.hi : hits <= g.hi) good++; else if (process.env.SAY) console.log(name, i, g, hits); } assert.ok(good >= 28, `${name}: ${good} of 40, mean width ${wide.reduce((a, c) => a + c) / 40}`); } });

test('a salvo at the best second meets a shield that is off', () => {
  const run = (wait) => { let open = 0, all = 0; for (let i = 0; i < 40; i++) { const b = fight(i + 1), S = b.sides[0], at = part(b, (p) => p.arm === 'rail'), P = strikes(S).filter((s) => s.arm === 'rail' || s.arm === 'laser').map((s) => ({ ...s, on: true, at })); let sent = false; for (let n = 0; n < 4; n++) { const v = new Eyes().see(sight(b, 0), b), l = orders(S, P), f = forecast(v, l, { secs: 40 }), t = wait ? best(f) : 0; if (!sent && t != null) { l.push({ t, do: 'missiles', at }); sent = true; } b.turn([l, []]); } for (const e of b.log) if (e.side === 1 && e.what === 'missile' && (e.kind === 'impact' || e.kind === 'stopped')) { all++; if (e.kind === 'impact') open++; } } return open / Math.max(1, all); };
  const a = run(true), z = run(false); assert.ok(a - z >= .2, `best ${a.toFixed(2)}, at once ${z.toFixed(2)}`); });
