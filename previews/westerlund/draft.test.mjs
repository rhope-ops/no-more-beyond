// The drafts of draft.js. They wait for a yes, so: without the switch a model is the one of today, and with it each ship keeps its size and its hit places and has at most 10 % more triangles.
//   THREE_DIR=…/node_modules/three node --test draft.test.mjs      No THREE_DIR: the tests are skipped, not passed
import test from 'node:test'; import assert from 'node:assert/strict';
const DIR = process.env.THREE_DIR, TEN = ['spc-R-role6', 'xft-A-craft3', 'uic-R-role7', 'xft-R-role5', 'xft-A-ship2', 'spc-R-role3', 'uic-R-role6', 'uic-R-role2', 'jsn-A-craft3', 'nmb-P-drone1'], ALSO = ['nmb-P-carrier1', 'xft-A-craft1', 'xft-A-craft2', 'xft-A-ship1', 'xft-A-ship3', 'xft-A-ship4', 'xft-R-role1', 'xft-R-role3', 'xft-R-role4', 'xft-R-role6']; // ALSO: ships that share a part with one of the ten
const REST = ['nmb-P-ship2', 'uic-A-ship2', 'uic-R-role5', 'spc-A-ship2', 'spc-R-role4', 'jsn-B-craft3', 'xft-B-ship2']; // near relatives that no draft may touch
if (!DIR) test('drafts', { skip: 'THREE_DIR is not set' }, () => {});
else {
  const { DRAFT } = await import('./draft.js'), { library, model } = await import('./plan-models.mjs'); await library(DIR);
  const look = async (id, on) => { DRAFT.on = on; try { const m = await model(id), P = m.u.parts.filter((p) => p.geo), s = m.u.box.max.clone().sub(m.u.box.min).toArray(); return { n: P.reduce((q, p) => q + p.geo.attributes.position.count / 3, 0), s, mods: m.mods.map((q) => [q.kind, q.name, ...q.p.toArray().map((v) => +v.toFixed(3)), q.r]), data: P.map((p) => ['position', 'normal', 'color', 'mat'].map((a) => p.geo.attributes[a].array)), bad: P.some((p) => p.geo.attributes.position.array.some((v) => !Number.isFinite(v)) || p.geo.attributes.normal.array.some((v) => !Number.isFinite(v))) }; } finally { DRAFT.on = false; } };
  test('the switch is off when nobody asks for the drafts', () => assert.equal(DRAFT.on, false));
  for (const id of [...TEN, ...ALSO]) test(`draft: ${id}`, async () => { const a = await look(id, false), b = await look(id, true), c = await look(id, false); assert.notDeepEqual(b.data, a.data, 'the draft is not there'); assert.deepEqual(c.data, a.data, 'a draft left something behind'); assert.ok(b.n <= a.n * 1.1, `${b.n} triangles, today ${a.n}`); assert.deepEqual(b.mods, a.mods); assert.equal(b.bad, false); a.s.forEach((v, i) => assert.ok(Math.abs(b.s[i] / v - 1) < .06, `size ${b.s.map(Math.round)}, today ${a.s.map(Math.round)}`)); });
  for (const id of REST) test(`no draft: ${id}`, async () => assert.deepEqual((await look(id, true)).data, (await look(id, false)).data));
}
