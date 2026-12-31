// node --test big-log.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { Run, keeps } from './big-log.js';
test('the numbers of a run: middle, slow pictures, the worst with their second, and no picture for a time out of sight', () => {
  const r = new Run({ battle: 'squadron', load: { all: 9 } }); let t = 0; for (let i = 0; i < 1000; i++) { t += i % 50 === 49 ? 40 : 7.2; r.picture(t, { kind: i < 500 ? 'way' : 'fight', second: t / 1000, step: i < 900 ? 1 : 2 }); }
  r.rest(); t += 60000; r.picture(t, { kind: 'fight', second: 9, step: 2 }); const d = r.data({ over: 'won' });
  assert.equal(d.all.pictures, 999); assert.ok(d.all.middle >= 7.2 && d.all.middle <= 7.5); assert.ok(d.all.p95 <= 7.5); assert.ok(d.all.p99 >= 40); assert.equal(d.all.over33, 20); assert.equal(d.worst.length, 8); assert.equal(d.worst[0][1], 40); assert.equal(d.changes, 1); assert.equal(d.map, null); assert.equal(d.over, 'won');
  assert.deepEqual(Object.keys(d).sort(), ['all', 'battle', 'changes', 'fight', 'load', 'map', 'over', 'steps', 'v', 'way', 'when', 'worst'].sort());
});
test('one save after the other, the newest wins, and a page without a store goes on', async () => {
  const l = []; globalThis.claude = { use: async () => ({ doc: (p) => ({ set: async (d) => { await new Promise((r) => setTimeout(r, 5)); l.push([p, d.n]); } }) }) }; const a = keeps('x', { n: 1 }); keeps('x', { n: 2 }); keeps('x', { n: 3 }); await a; assert.equal(l[0][0], 'runs/x'); assert.equal(l.at(-1)[1], 3); assert.ok(l.length <= 2);
});
