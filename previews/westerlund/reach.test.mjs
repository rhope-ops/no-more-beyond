// Perdition's Reach: a body must be the same each time, also when a different body was built before it (alone() in reach-kit.js).
//   THREE_DIR=…/node_modules/three node --test reach.test.mjs      No THREE_DIR: the test is skipped, not passed
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto';
const DIR = process.env.THREE_DIR, SMALL = ['mma-P-craft1', 'mma-P-role13', 'mma-P-craft3', 'mma-P-fighter1', 'mma-P-role11'], BEFORE = ['mma-P-ship1', 'mma-P-ship4', 'mma-P-role6', 'mma-P-station1'];
if (!DIR) test('the order of the bodies', { skip: 'THREE_DIR is not set' }, () => {});
else {
  const { library, model } = await import('./plan-models.mjs'); await library(DIR);
  const print = async (id) => { const h = createHash('md5'), m = await model(id); for (const p of m.u.parts) if (p.geo) for (const a of ['position', 'normal', 'color', 'mat']) { const v = p.geo.attributes[a].array; h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); } return h.digest('hex'); };
  test('a small body is the same after each large body', async () => { const first = {}; for (const id of SMALL) { await print(id); first[id] = await print(id); } for (const big of BEFORE) for (const id of SMALL) { await print(big); assert.equal(await print(id), first[id], `${id} after ${big}`); } });
}
