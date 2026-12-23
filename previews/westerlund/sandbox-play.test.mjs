// Each trade of the sandbox lives for some time in the joined world. Run: node --test sandbox-play.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { live, systems, ROLES } from './sandbox-play.mjs';
const list = await systems();
for (const role of ROLES) test(`a ${role} lives for 200 days: no error, no dead end, nothing from nothing`, () => { const q = live(role, 3, 200, list); assert.ok(q.day >= 200 && q.trips > 0, JSON.stringify(q.acts)); assert.deepEqual(q.dead, []); assert.ok(q.kg < 1e-9); assert.ok(Number.isFinite(q.money) && q.money >= 0); });
test('one seed gives one life', () => { const a = live('trader', 5, 120, list), b = live('trader', 5, 120, list); assert.deepEqual(a, b); });
