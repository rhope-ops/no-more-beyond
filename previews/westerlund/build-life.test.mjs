// The states of one structure. Run: node --test build-life.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { life, LIFE } from './build-life.js';
import { plansOf } from './build-war.js';
const plans = Object.values(await plansOf()).flat().filter((p) => p.kg < 1e9);
test('every plan goes through every state in the right order, and each state looks like its name', () => {
  for (const p of plans) { const l = life(p), m = l.marks, order = LIFE.map(([id]) => m[id]); assert.ok(order.every((t, i) => t != null && (!i || t >= order[i - 1])), `${p.id}: ${JSON.stringify(m)}`); const share = (id) => { const s = l.at(id); return s.works.share(s.site); }, half = share('half'), whole = share('whole'), hit = share('hit'), dead = share('dead'); assert.ok(half >= .5 && half < .9, `${p.id} half ${half}`); assert.ok(whole > .999, p.id); assert.ok(hit < .99 && hit > .55, `${p.id} hit ${hit}`); assert.ok(dead < .25, `${p.id} dead ${dead}`); } });
test('the same state twice is the same', () => { const l = life(plans[0]), a = l.at('repair'), b = l.at('repair'); assert.equal(JSON.stringify([a.t, a.site.secs, [...a.site.up]].map((x) => (Array.isArray(x) && x[0]?.job !== undefined ? x.map((q) => [q.s, q.t0, q.t1]) : x))), JSON.stringify([b.t, b.site.secs, [...b.site.up]].map((x) => (Array.isArray(x) && x[0]?.job !== undefined ? x.map((q) => [q.s, q.t0, q.t1]) : x)))); });
