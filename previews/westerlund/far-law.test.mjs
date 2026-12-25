// The laws of the long fight against numbers that were worked out in another way: the table of the plan in plain numbers, and a shell that flies step by step.
import test from 'node:test'; import assert from 'node:assert/strict';
import { FAR, shellTime, missileTime, chance, eye, cone, window, beats, close, thrust, large, meet, way } from './far-law.js';
const near = (a, b, by, say) => assert.ok(Math.abs(a - b) <= by, `${say}: ${a}, expected ${b}`);

test('flight times are those of the plan', () => {
  for (const [km, shell, missile] of [[1000, 125, 182], [300, 38, 65], [100, 13, 32]]) { near(shellTime(km * 1e3), shell, .6, `shell from ${km} km`); near(missileTime(km * 1e3), missile, .6, `missile from ${km} km`); }
});
test('the chance to hit is the table of the plan', () => {
  for (const [g, l] of [[0, [88, 99, 100]], [1, [28, 81, 98]], [1.5, [17, 69, 95]]]) [1000, 300, 100].forEach((km, i) => near(chance(km / 8, g) * 100, l[i], .6, `${g} g from ${km} km`));
  assert.equal(eye(), 1); assert.equal(eye({ level: 2, skill: 1 }), .5); assert.equal(eye({ level: 9, skill: 9 }), .5); assert.equal(eye({ blind: true }), 2); assert.ok(chance(125, 1, .5) > chance(125, 1));
});
test('the cone is that of the plan', () => { for (const [km, g, m] of [[1000, 1, 78], [1000, 1.5, 117], [300, 1, 7], [100, 1, .8]]) near(cone(km / 8, g * 10) / 1000, m, .5, `${km} km at ${g} g`); });
test('closing takes the turns and the propellant of the plan', () => {
  const both = close(1e6, 20, 10), one = close(1e6, 10); near(both.turns, 7.5, .1, 'both close'); near(both.spends, 4500, 50, 'both close'); near(one.turns, 10.5, .1, 'one closes'); near(one.spends, 6300, 50, 'one closes'); assert.ok(one.spends < FAR.dv);
});
// a shell with 2 g to the side and 2,500 m/s for it. It answers at once and knows the thrust of now. Gives m of miss for a ship that pushes to the side with ship(s left)
function miss(T, ship, DT = .02) { let x = 0, v = 0, y = 0, u = 0, dv = 2500; for (let t = 0; t < T; t += DT) { const left = T - t, acc = ship(left), zem = x + v * left + .5 * acc * left * left - y - u * left, a = dv > 0 ? Math.max(-20, Math.min(20, 2 * zem / (left * left || 1))) : 0; dv -= Math.abs(a) * DT; v += acc * DT; x += v * DT; u += a * DT; y += u * DT; } return Math.abs(x - y); }
const dodge = (lead, push, before) => (left) => (left <= lead && left > lead - 10 ? push : before), R = 86; // R: m from the middle of the ship that still count as a hit
test('the window of the dodge is what the flight of a shell gives', () => {
  for (const [g, T] of [[0, 125], [1, 125], [0, 60]]) for (let L = 2; L <= 45; L++) { const free = miss(T, dodge(L, 30, g * 10)) > R, [a, z] = window(g); if (Math.abs(L - a) <= 1 || Math.abs(L - z) <= 1) continue; assert.equal(beats(L, g), free, `${g} g, flight ${T} s, begun ${L} s before the impact`); }
  assert.ok(miss(125, () => 10) <= R && miss(125, () => 15) <= R, 'usual and hard thrust do not beat the shell itself, only the chance');
});
test('large ships have no dodge, and one dodge does not beat two shells that land 30 s apart', () => {
  assert.ok(large(60000) && !large(4000)); assert.equal(thrust(4000), 10); assert.equal(thrust(60000), 5); for (let L = 1; L <= 60; L++) assert.ok(miss(125, dodge(L, 15, 0)) <= R, `1.5 g begun ${L} s before`);
  for (let L = 1; L <= 60; L++) assert.ok(!(beats(L) && beats(L + 30)) && !(beats(L, 1) && beats(L + 30, 1)), `${L}`);
});
test('something in flight meets a target that moves', () => { // stepped, not solved
  for (const [w, v, a, b] of [[[-3000, 400, 0], 8000, 0, 0], [[500, -900, 200], 0, 200, 30], [[0, 0, 0], 1200, 200, 30]]) { const t = meet([8e5, 0, 0], w, v, a, b); let s = 0, u = v; for (let k = 0; k < t; k += .01) { s += u * .01; if (k < b) u += a * .01; } near(s, Math.hypot(8e5 + w[0] * t, w[1] * t, w[2] * t), 200, 'way'); near(way(t, v, a, b), s, 200, 'way()'); }
  assert.equal(meet([1e6, 0, 0], [9000, 0, 0], 8000), Infinity);
});
