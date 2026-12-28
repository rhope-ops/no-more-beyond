// It comes: what the player can still do, and when it is too late.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Visit, FOLDS } from './visit.js';
test('the folder charges only while there is time, and it is ready after its minutes', () => { const v = new Visit({ min: 10 }); assert.ok(v.act('jump')); v.spend(FOLDS); assert.equal(v.jump, FOLDS); assert.equal(v.act('jump'), null, 'once'); const late = new Visit({ min: 0 }); assert.equal(late.act('jump'), null); assert.equal(late.out().jump, null); assert.equal(late.choices()[0].why, 'Too late'); });
