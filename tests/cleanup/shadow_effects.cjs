// Completing an SLC shadow must retire it and emit a radial volley only for Vector Ballet.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../ring.js'), 'utf8');
const effect = source.slice(source.indexOf('function processRingEffects('), source.indexOf('\nfunction updateRing('));
assert.ok(effect.startsWith('function processRingEffects('));
for (const vectorBallet of [false, true]) {
  const calls = {segments: [], circles: [], aftermath: [], volleys: []};
  const shadow = {x: 0, y: 0, a: {x: 0, y: 0}, b: {x: 10, y: 20}, t: 0, duration: 1, damage: 2};
  const context = {
    p: {radius: 4, dashWidth: 5, slicePower: 3, blastRadius: 7, count: 12, vectorBallet},
    GAME: {abilities: {slice: {damage: 10, blastDamage: 20}}},
    ringShadows: [shadow], ringAftershocks: [], ringPulses: [], numberPool: [],
    ringStop: () => ({blocked: false}), combatScale: () => 1,
    hitSegment: (...args) => calls.segments.push(args),
    hitCircle: (...args) => calls.circles.push(args),
    addAftermath: (...args) => calls.aftermath.push(args),
    emitRingBullets: (...args) => calls.volleys.push(args),
  };
  vm.runInNewContext(effect + '\nprocessRingEffects(1); processRingEffects(1);', context);
  assert.equal(context.ringShadows.length, 0, 'completed shadow retires exactly once');
  assert.equal(calls.segments.length, 1);
  assert.equal(calls.circles.length, 1);
  assert.equal(calls.aftermath.length, 1);
  assert.deepEqual(calls.circles[0], [10, 20, 7, 120, 'slice']);
  assert.equal(calls.volleys.length, Number(vectorBallet), 'only Vector Ballet emits a volley');
  if (vectorBallet) {
    assert.deepEqual(calls.volleys[0].slice(0, 3), [10, 20, 6]);
    assert.deepEqual(calls.volleys[0].slice(4), [Math.PI * 2, .65]);
  }
}
console.log('SHADOW EFFECTS PASS (ordinary + Vector Ballet, single completion)');
