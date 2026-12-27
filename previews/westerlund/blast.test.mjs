// Tests of the front of an explosion (blast.js). Run: node --test blast.test.mjs (no library, no browser)
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, STEP } from './sim.js'; import { World, ball } from './collide.js'; import { FRONT, Front } from './blast.js';
const S = 5, len = (a) => Math.hypot(...a), run = (s, t = 2) => { for (let i = 0; i < t / STEP; i++) s.step(); };
// a solid block of n cells in each direction with its middle at p. Many of them in one Sim, all loose and at rest
const block = (p, [a, b, c]) => { const at = [], id = new Map(), k = (x, y, z) => `${x},${y},${z}`; for (let x = 0; x < a; x++) for (let y = 0; y < b; y++) for (let z = 0; z < c; z++) { id.set(k(x, y, z), at.length); at.push([p[0] + (x - (a - 1) / 2) * S, p[1] + (y - (b - 1) / 2) * S, p[2] + (z - (c - 1) / 2) * S]); } const near = []; for (const n of id.keys()) { const [x, y, z] = n.split(',').map(Number), l = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let h = -1; h < 2; h++) { const q = id.get(k(x + i, y + j, z + h)); if (q != null && (i || j || h)) l.push(q); } near.push(l); } return { cells: at, near, s: S, n: at.length }; };
const field = (list, seed = 1) => { const s = new Sim({ fleet: 'spc', station: false, len: 200, units: list.map(([p, n], i) => ({ ...block(p, n), name: `B${i}`, kind: i ? 'section' : 'root', hold: 'weak', parent: i ? 0 : null, at: p, r: 5, mods: [], crew: false })) }, seed); for (const j of s.joints) { j.ok = false; j.torn = true; } s.held = true; s.split([0, 0, 0], { r: 1, e: 0 }); for (const b of s.bodies) { b.v = [0, 0, 0]; b.o = [0, 0, 0]; b.vent = 0; } s.of = (i) => s.chunks[i].body; return s; };
const FAR = [[0, -4000, 0], [2, 2, 2]], mean = (n, f) => { let a = 0; for (let i = 1; i <= n; i++) a += f(i); return a / n; };

test('a piece that the blast did not hurt gets a push away from it, later when it is farther, and keeps that speed', () => { const s = field([FAR, [[90, 0, 0], [2, 2, 2]], [[0, 0, 200], [2, 2, 2]]]); s.hit([0, 0, 0], { r: 20, e: 3 }); s.step(); assert.equal(len(s.of(1).v), 0); let first = 0, second = 0; for (let i = 0; i < 90; i++) { s.step(); if (!first && len(s.of(1).v)) first = s.t; if (!second && len(s.of(2).v)) second = s.t; } assert.ok(first > 0 && second > first, `${first} ${second}`);
  const v = [...s.of(1).v]; assert.ok(v[0] > .3 && v[0] > 5 * Math.hypot(v[1], v[2]), v.join()); assert.ok(s.of(2).v[2] > 0); run(s, 20); assert.deepEqual(s.of(1).v, v); });
test('the push falls with distance, and a light piece goes faster than a heavy one', () => { const v = (d, n) => mean(12, (i) => { const s = field([FAR, [[d, 0, 0], n]], i); s.front = new Front(s); s.front.bursts = i; s.hit([0, 0, 0], { r: 20, e: 3 }); run(s); return len(s.of(1).v); }); const a = v(60, [2, 2, 2]), b = v(120, [2, 2, 2]), c = v(60, [8, 2, 2]); assert.ok(a > b * 2.5, `${a} ${b}`); assert.ok(a > c * 2.5, `${a} ${c}`); });
test('a large part between gives a shadow', () => { const v = (wall) => { const s = field([FAR, [[120, 0, 0], [2, 2, 2]], [[60, wall ? 0 : 900, 0], [1, 9, 9]]]); s.hit([0, 0, 0], { r: 20, e: 3 }); s.step(); s.step(); const l = s.front; let t = 0; for (let i = 0; i < l.n; i++) if (l.who[i].c === s.chunks[1]) t = Math.hypot(l.d[i * 9 + 2], l.d[i * 9 + 3], l.d[i * 9 + 4]); return t; }; const open = v(false), shut = v(true); assert.ok(open > 0 && shut < open * .25, `${open} ${shut}`); });
test('a long part that is hit beside its middle turns, and one that is hit in the middle hardly does', () => { const o = (x) => mean(12, (i) => { const s = field([FAR, [[x, 40, 0], [14, 1, 1]]], i); s.front = new Front(s); s.front.bursts = i; s.hit([0, 0, 0], { r: 15, e: 2 }); run(s); return len(s.of(1).o); }); const side = o(38), mid = o(0); assert.ok(side > .05 && side > mid * 1.5, `${side} ${mid}`); });
test('small pieces, pods, rocks and the wreck of a neighbour in the same space get it too', () => { const a = field([FAR, [[60, 0, 0], [1, 1, 1]]]), b = field([FAR, [[0, 80, 0], [3, 3, 3]]]), rock = ball(4, 300, [0, 0, 70], [0, 0, 0]); a.chunks[1].bit = true; a.pods.push({ p: [-60, 0, 0], v: [0, 0, 0], d: [1, 0, 0], burn: 0, ok: true, t: 0 }); new World([a, b, rock]); a.hit([0, 0, 0], { r: 20, e: 3 }); for (let i = 0; i < 40; i++) { a.step(); b.step(); a.world.step(STEP); } assert.ok(a.of(1).v[0] > 1); assert.ok(b.of(1).v[1] > .3); assert.ok(rock.v[2] > .3); assert.ok(a.pods[0].v[0] < -.3); });
test('a part on a bent junction can come off when a front shakes it, a whole one stays', () => { const off = (bent) => { let n = 0; for (let i = 1; i < 40; i++) { const s = field([[[0, 0, 0], [6, 2, 2]], [[25, 0, 0], [2, 2, 2]]], i), t = new Sim(s.spec, i); t.held = true; const j = t.joints[0]; j.stress = bent * j.hold; t.hit([75, 0, 0], { r: 14, e: 3 }); run(t, 1); if (!j.ok) n++; } return n; }; const a = off(.7), b = off(0); assert.ok(a > 4 && b < a, `${a} ${b}`); });
test('blasts of one step that are near each other are worked out as one, and a step without a blast does nothing', () => { const s = field([FAR, [[60, 0, 0], [2, 2, 2]]]); for (let i = 0; i < 9; i++) s.hit([i, 0, 0], { r: 10, e: 2 }); assert.equal(s.front.next.length, 1); let n = 0; const f = s.front.step; s.front.step = function () { n++; f.call(this); }; run(s, 6); assert.equal(s.front.bursts, 1); assert.ok(n > 0 && n < 40, `${n}`); assert.ok(!s.front.on); for (let i = 0; i < 90; i++) s.hit([i * 400, 5000, 0], { r: 10, e: 2 }); assert.ok(s.front.next.length <= 24); });
test('a hull that is blown up from inside is not pushed away as a whole more than its pieces are pushed apart', () => { const s = field([[[0, 0, 0], [20, 5, 5]]]); s.hit([0, 0, 0], { r: 24, e: 3 }); run(s, 3); const B = s.bodies.filter((b) => b.chunks.size), M = B.reduce((a, b) => a + b.m, 0), c = len([0, 1, 2].map((k) => B.reduce((a, b) => a + b.v[k] * b.m, 0) / M)), v = B.reduce((a, b) => a + len(b.v) * b.m, 0) / M; assert.ok(B.length > 3 && c < v * .6, `${c} ${v}`); assert.ok(B.every((b) => [...b.v, ...b.o].every(Number.isFinite))); assert.ok(FRONT.rows >= 512); });
test('hero capital blast above FRONT.hero uses N=24 cube-map tier with clean wall shadow and determinism', () => {
  const probe = (wall, seed = 7) => {
    const s = field([FAR, [[240, 0, 0], [2, 2, 2]], [[120, wall ? 0 : 900, 0], [1, 14, 14]]], seed);
    s.front = new Front(s);
    assert.equal(s.front.lit([240, 0, 0]), 1);
    s.hit([0, 0, 0], { r: 120, e: 3 });
    s.step();
    s.step();
    let push = 0;
    for (let i = 0; i < s.front.n; i++) if (s.front.who[i].c === s.chunks[1]) push = Math.hypot(s.front.d[i * 9 + 2], s.front.d[i * 9 + 3], s.front.d[i * 9 + 4]);
    return { res: s.front.res, push, litTarget: s.front.lit([240, 0, 0]) };
  };
  const open = probe(false, 7), shut = probe(true, 7), shutRepeat = probe(true, 7);
  assert.equal(FRONT.hero, 60);
  assert.equal(open.res, 24);
  assert.equal(shut.res, 24);
  assert.equal(shut.push, shutRepeat.push);
  assert.ok(open.push > 0 && shut.push < open.push * .25, `${open.push} ${shut.push}`);
  assert.equal(shut.litTarget, FRONT.leak);
});
test('switching from N=24 hero blast back to N=16 resets tier and clears stale occlusion', () => {
  const s = field([FAR, [[120, 0, 0], [1, 12, 12]], [[240, 0, 0], [2, 2, 2]]], 3);
  s.hit([0, 0, 0], { r: 120, e: 3 });
  s.step(); s.step();
  assert.equal(s.front.res, 24);
  assert.equal(s.front.lit([240, 0, 0]), FRONT.leak);
  run(s, 3);
  s.hit([0, 400, 0], { r: 20, e: 3 });
  s.step(); s.step();
  assert.equal(s.front.res, 16);
  assert.equal(s.front.lit([240, 0, 0]), 1);
  for (const b of s.bodies) assert.ok([...b.v, ...b.o].every(Number.isFinite));
});

