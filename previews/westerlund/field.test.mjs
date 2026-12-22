// node --test previews/westerlund/field.test.mjs   Rules of a fight with cover: places, rocks, sight. No drawing. It uses the plain ship data of battle-ships.js; the page builds the same kind of data from its models.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, look, plan, TICK } from './battle.js';
import { FieldBattle, captain } from './field-battle.js';
import { field, rock, block, world, centre, hide, step, shown } from './field.js';
import { sight, signs } from './sight.js';
import { SHIPS } from './battle-ships.js';
import { armed } from './shipdata.js';
import { HABITS } from './doctrine.js';

const R = SHIPS[2], near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b}`), arm = (f) => ({ ...armed(R, HABITS[f]), fleet: f });
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const same = (l) => l.map((e) => JSON.stringify(e, (_, v) => (typeof v === 'number' ? +v.toPrecision(8) : v))); // places give the distance with other rounding than Battle, in the 12th digit
const WALL = [{ balls: [[6000, 0, 0, 900]] }], quiet = { sims: false, yaw: [.1, Math.PI], roll: [0, 0] };

test('an empty place gives the same log as Battle, for 20 seeds with burns', () => {
  const styles = ['full', 'closein', 'away', 'flank', 'careful', 'stop']; let moved = 0; for (let i = 0; i < 20; i++) { const st = [styles[i % 6], styles[(i * 5 + 1) % 6]], o = { seed: i + 1, sims: false, d: 12000 + i * 1500 }, A = new Battle([R, R], o), B = new FieldBattle([R, R], o);
    for (let t = 0; t < 6 && !A.over; t++) { A.turn([0, 1].map((k) => plan(look(A, k), st[k], A.mind[k]))); B.turn([0, 1].map((k) => captain(B, k, { style: st[k] }).orders)); } assert.deepEqual(same(B.log), same(A.log), `seed ${i + 1}`); near(B.sides[1].at[0] - B.sides[0].at[0], A.d, 1e-4, 'the places give the distance'); if (Math.abs(A.d - o.d) > 100) moved++; } assert.ok(moved > 8, 'the ships must move in many of these fights');
});

test('a burn to the side: half a t squared, and the other ship is not nearer', () => {
  const b = new FieldBattle([R, R], { ...quiet, at: [[0, 0], [15000, 0]], exact: true }), S = b.sides[0], a = b.push(S), dv = S.dv; b.turn([[{ t: 0, do: 'burn', dir: [0, 1], dur: 10 }], []]); near(S.at[1], .5 * a * 100, a * 10 * TICK, 'way'); near(S.at[0], 0, 1e-9); near(S.vel[1], a * 10, 1e-6, 'speed'); near(dv - S.dv, a * 10, 1e-6, 'propellant'); near(b.d, Math.hypot(15000, S.at[1]), 1e-6);
  const c = new FieldBattle([R, R], { ...quiet, at: [[0, 0], [15000, 0]] }); for (let i = 0; i < 3; i++) c.turn([i ? [] : [{ t: 0, do: 'go', to: [0, 300] }], []]); near(c.sides[0].at[1], 300, 1.5, 'it stops at its goal'); assert.deepEqual(c.sides[0].vel, [0, 0]);
});

test('block(): by hand, and against 10,000 lines that are walked in small steps', () => {
  const F = { bodies: [rock(1, 'A', [[100, 0, 0, 10]]), rock(2, 'B', [[200, 0, 0, 30], [220, 20, 0, 25]])], at: 0 }; assert.equal(block(F, [0, 0, 0], [300, 0, 0]).id, 1); near(F.at, 90, 1e-9); assert.equal(block(F, [0, 10.01, 0], [150, 10.01, 0]), null); assert.equal(block(F, [0, 9.99, 0], [150, 9.99, 0]).id, 1); assert.equal(block(F, [0, 0, 0], [89, 0, 0]), null, 'the rock is behind the goal'); assert.equal(block(F, [111, 0, 0], [150, 0, 0]), null, 'the rock is behind the gun'); assert.equal(block(F, [130, 0, 0], [300, 0, 0]).id, 2);
  const r = dice(5), G = { bodies: [1, 2, 3, 4].map((i) => rock(i, `${i}`, [0, 1].map(() => [r() * 100, r() * 100, r() * 100, 6 + r() * 10]))), at: 0 }, P = () => [r() * 100, r() * 100, r() * 100]; let hits = 0, bad = 0;
  for (let n = 0; n < 10000; n++) { const a = P(), b = P(), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), N = 200; let deep = -Infinity; for (let i = 0; i <= N; i++) { const k = i / N, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k; for (const q of G.bodies) for (const { c, r: R1 } of q.balls) deep = Math.max(deep, R1 - Math.hypot(x - c[0], y - c[1], z - c[2])); } const is = !!block(G, a, b); if (is) hits++; if (is !== deep > 0 && Math.abs(deep) > L / N) bad++; } assert.equal(bad, 0); assert.ok(hits > 1500 && hits < 8500, `${hits} lines meet a rock`);
});

test('the sign on the screen is what the fight does: a gun with "Blocked" sends nothing, a free gun shoots', () => {
  let shut = 0, free = 0; for (let n = 0; n < 24; n++) { const b = new FieldBattle([R, R], { ...quiet, seed: n + 1, at: [[0, -260 + n * 22], [12000, 0]], rocks: [{ balls: [[900, 0, 0, 150]] }] }), S = b.sides[0]; for (const p of S.guns) if (p.arm === 'rail') p.cap = p.need; const at = b.sides[1].guns[0].i; if (!S.sees) continue; const sign = new Map(S.guns.filter((p) => p.arm === 'rail' && p.ok).map((p) => [p.i, !!b.line3(0, p.i, at).body])); b.turn([[{ t: 0, do: 'fire', arm: 'rail', at: [at] }], []]); const shot = new Set(b.log.filter((e) => e.kind === 'launch' && e.side === 0).map((e) => e.from)); for (const [i, s] of sign) { assert.equal(shot.has(i), !s, `place ${n}, gun ${i}`); if (s) near(S.P[i].cap, S.P[i].need, 1, 'a blocked gun keeps its charge'); s ? shut++ : free++; } } assert.ok(shut > 5 && free > 5, `${shut} blocked, ${free} free`);
});

test('a side without sight does no aimed damage, whatever it orders', () => {
  const b = new FieldBattle([R, R], { ...quiet, at: [[0, 0], [12000, 0]], rocks: WALL }), F = b.sides[1], all = [{ t: 0, do: 'fire', arm: 'rail', at: [] }, { t: 0, do: 'fire', arm: 'laser', at: [0] }, { t: .1, do: 'missiles', at: [] }, { t: .2, do: 'fire', arm: 'beam', at: -1 }]; assert.equal(b.sides[0].sees, false); for (let i = 0; i < 4; i++) b.turn([all, []]); assert.equal(b.log.filter((e) => e.kind === 'launch' || e.kind === 'beam').length, 0); assert.ok(F.P.every((p) => p.hurt === 0) && F.Q === 0);
  const c = new FieldBattle([R, R], { ...quiet, at: [[0, 0], [12000, 0]], rocks: WALL }), G = c.sides[0]; G.guns.forEach((p) => { p.aim = [0]; }); for (let i = 0; i < 3; i++) c.turn([[], []]); assert.equal(c.log.filter((e) => e.kind === 'launch' || e.kind === 'beam').length, 0, 'guns that already had an aim'); for (const p of G.guns) if (p.need) near(p.cap, p.need, 1, 'they keep their charge');
});

test('a slug flies to where the ship was going to be: a burn to the side makes it miss, and a rock on its way takes it', () => {
  const go = (burn) => { const b = new FieldBattle([R, R], { ...quiet, at: [[0, 0], [42000, 0]] }), S = b.sides[0]; for (const p of S.guns) if (p.need) p.cap = p.need; b.sides[1].on = false; b.sides[1].why = 'order'; b.turn([[{ t: 0, do: 'fire', arm: 'rail', at: [-1] }], burn ? [{ t: .2, do: 'burn', dir: [0, 1], dur: 10 }] : []]); return b.log.filter((e) => e.kind === 'miss' && e.by === 'move').length; }; assert.equal(go(false), 0); assert.ok(go(true) > 0);
  const b = new FieldBattle([R, R], { ...quiet, at: [[0, 0], [12000, 0]] }), S = b.sides[0]; for (const p of S.guns) if (p.need) p.cap = p.need; b.begin([[{ t: 0, do: 'fire', arm: 'rail', at: [-1] }], []]); while (!b.fly.length) b.tock(); b.rocks = field(WALL); while (b.tock()); assert.ok(b.log.some((e) => e.kind === 'rock')); assert.equal(b.log.filter((e) => e.side === 1 && (e.kind === 'impact' || e.kind === 'stopped')).length, 0); assert.ok(b.rocks.bodies[0].balls[0].r < 900, 'the rock loses mass');
});

test('energy: what goes in stays or goes out, with burns, rocks and a hidden ship', () => {
  const b = new FieldBattle([arm('nmb'), arm('jsn')], { ...quiet, at: [[0, 0], [12600, -235]], rocks: [{ balls: [[11950, 0, -340, 225]] }], knows: [1], seed: 4 }); for (let i = 0; i < 6 && !b.over; i++) b.turn([0, 1].map((k) => captain(b, k, { style: 'full', cover: k ? 'ambush' : 'peek', wait: 1 }).orders)); assert.ok(b.log.some((e) => e.kind === 'launch'), 'they must fight'); for (const S of b.sides) near(b.energy(S) - b.first[S.k], S.ins - S.outs, 1e-6 * Math.max(1, S.ins), S.ship.fleet);
});

test('the same seed gives the same fight, and small steps give the same fight as whole turns', () => {
  const run = (small) => { const b = new FieldBattle([arm('nmb'), arm('spc')], { ...quiet, at: [[0, 60], [12600, 130]], rocks: [{ balls: [[760, 0, -250, 180]] }, { balls: [[12000, 0, 430, 200]] }], seed: 9 }); for (let i = 0; i < 5 && !b.over; i++) { const o = [0, 1].map((k) => captain(b, k, { style: 'full', cover: 'peek' }).orders); if (small) { b.begin(o); while (b.tock()); b.end(); } else b.turn(o); } return b.log; }; const a = run(false); assert.deepEqual(run(false), a); assert.deepEqual(run(true), a);
});

test('the plan of a captain does not change when only a hidden fact changes', () => {
  const see = (change) => { const b = new FieldBattle([arm('nmb'), arm('jsn')], { ...quiet, at: [[0, 0], [12600, 0]], rocks: WALL, seed: 3, knows: [1] }), F = b.sides[0]; assert.equal(b.sides[1].sees, false); change(F, b); const v = sight(b, 1); return JSON.stringify([captain(b, 1, { style: 'full', cover: 'peek' }).orders, v.seen, v.age, v.place, v.d, v.drift, v.c, v.leaks, v.foe, v.missiles]); }, base = see(() => {});
  for (const [name, f] of Object.entries({ place: (F) => { F.at = [-700, 90]; }, speed: (F) => { F.vel = [30, 5]; }, damage: (F) => { F.P[2].ok = false; F.P[4].hurt = .7; }, shield: (F) => { F.Q = 9e9; F.on = false; }, heat: (F) => { F.hot = true; F.T += 200; }, crew: (F) => { F.crew.length = 3; }, yaw: (F) => { F.yaw = 2; }, flak: (F, b) => { F.barrage = b.t + 6; } })) assert.equal(see(f), base, name); assert.notEqual(see((F, b) => { F.at = [0, 2600]; b.sides[1].sees = true; }), base, 'in sight, the plan does change');
});

const AMBUSH = { at: [[0, 0], [12600, 90]], rocks: [{ balls: [[740, 0, 330, 200]] }, { balls: [[11950, 0, 0, 225]] }, { balls: [[12700, 0, -900, 260]] }] };
// Not a claim that to hide wins: over whole fights a ship that hides first and then steps out loses more parts (2026-12-22: about 8 against 3). While it stays hidden it loses none; guns that wait on the warm rock shoot sooner
test('the ambush: a warm rock is the sign, the Jovian ship shoots first from cover, nothing hits a ship while it hides, and guns that wait on the rock answer sooner', () => {
  const run = (counter, seed) => { const b = new FieldBattle([arm('nmb'), arm('jsn')], { ...quiet, ...AMBUSH, knows: [1], seed, skill: [.7, .6] }), S = b.sides[0], warm = signs(b, 0); assert.ok(!S.sees && warm.length, 'nobody in sight, but a sign'); const first = [null, null]; for (let i = 0; i < 5 && !b.over; i++) { let own = captain(b, 0, { style: 'full' }).orders; if (counter === 'hide' && i < 3) own = [{ t: 0, do: 'go', to: hide(b.rocks, S, [12600, 0, 90]) }]; if (counter === 'watch' && !S.sees && signs(b, 0)[0]) own = [{ t: 0, do: 'watch', body: signs(b, 0)[0].body }]; b.turn([own, captain(b, 1, { style: HABITS.jsn.plan, cover: 'ambush', wait: 1 }).orders]); } for (const e of b.log) if (e.kind === 'launch' || e.kind === 'beam') first[e.side] ??= e.t; return { first, Q: S.P.reduce((n, p) => n + p.hurt, 0) }; };
  let open = 0, safe = 0, late = 0, ready = 0; for (let s = 1; s <= 4; s++) { const a = run(false, s), c = run('hide', s), w = run('watch', s); assert.ok(a.first[1] != null && (a.first[0] == null || a.first[1] < a.first[0]), `seed ${s}: the first shot`); open += a.Q; safe += c.Q; late += a.first[0] - a.first[1]; ready += w.first[0] - w.first[1]; } assert.ok(open >= 3, `parts lost in the open: ${open}`); assert.ok(safe < open * .3, `parts lost behind the rock: ${safe}, in the open: ${open}`); assert.ok(late > 0 && ready < late * .5, `the player answers after ${ready / 4} s with waiting guns, ${late / 4} s without`);
});

test('to hide and to step out are places where the rule agrees', () => { const b = new FieldBattle([R, R], { ...quiet, at: [[0, 0], [12000, 0]], rocks: [{ balls: [[760, 0, 300, 220]] }] }), S = b.sides[0], from = centre(b.sides[1]), h = hide(b.rocks, S, from); assert.ok(h && shown(b.rocks, S, from, h) === 0); S.at = h; const o = step(b.rocks, S, from); assert.ok(shown(b.rocks, S, from, o) >= .7); near(world(S, [0, 0, 0])[2], h[1], 1e-9); });
