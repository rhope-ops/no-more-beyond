// The frames inside a hull that is not closed. Run: node --test build-frames.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { frames } from './build-frames.js';
// a box of 60 x 20 x 20 m without its end at +x. Each long side is its own cell and section
const quad = (q) => { const [a, b, c, d] = q, u = b.map((x, k) => x - a[k]), v = c.map((x, k) => x - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], out = n[1] * (a[1] + c[1]) + n[2] * (a[2] + c[2]) > 0; return out ? [...a, ...b, ...c, ...a, ...c, ...d] : [...a, ...c, ...b, ...a, ...d, ...c]; };
const S = [-1, 1].flatMap((e) => [[[-30, e * 10, -10], [30, e * 10, -10], [30, e * 10, 10], [-30, e * 10, 10]], [[-30, -10, e * 10], [30, -10, e * 10], [30, 10, e * 10], [-30, 10, e * 10]]]);
const C = () => { const pos = Float32Array.from(S.flatMap((q) => quad(q))); return { pos, mat: new Float32Array(pos.length / 3 * 4), start: [0, 2, 4, 6, 8], cells: [0, 1, 2, 3].map((sec) => ({ sec })) }; };
test('frames lie inside the hull, each triangle belongs to a cell, and the number has a limit', () => { const f = frames(C(), { step: 5, depth: 1 }); assert.ok(f.tris > 40); assert.equal(f.pos.length, f.tris * 9); assert.ok(f.cell.every((c) => c >= 0 && c < 4)); assert.ok([...f.pos].every(Number.isFinite)); for (let i = 0; i < f.pos.length; i += 3) assert.ok(Math.abs(f.pos[i + 1]) <= 10.001 && Math.abs(f.pos[i + 2]) <= 10.001, 'a frame sticks out'); const few = frames(C(), { most: 10, edges: 4 }); assert.equal(few.tris, 10 * 4 + 4 * 2); });
test('a thin pipe gets no frames', () => { const c = C(); for (let i = 0; i < c.pos.length; i++) if (i % 3) c.pos[i] *= .05; assert.equal(frames(c, { depth: 1 }).tris, 0); });
