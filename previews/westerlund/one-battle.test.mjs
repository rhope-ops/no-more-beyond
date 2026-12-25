// The battle of six ships for the interface. Run: node --test previews/westerlund/one-battle.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { battle } from './one-battle.js';
import { duel } from './one-fight.js';
const end = (aim, all) => { const F = battle(); for (let n = 0; n < 40 && !F.view().over; n++) { if (!F.view().ships[aim].end) F.aim(aim); F.all(all); F.start(); while (F.step(10)); } return F.view(); };
test('the choice of the target decides the battle', () => { assert.equal(end(3, false).over?.won, true); assert.equal(end(5, true).over?.won, false); });
test('ten seconds in small steps are ten seconds; no order is taken while they run', () => { const F = battle(), t = F.view().turn; F.start(); F.step(4); F.aim(5); assert.equal(F.runs, true); while (F.step(4)); assert.equal(F.view().turn, t + 1); assert.equal(F.view().at, 3); });
test('no shot goes to a ship of its own side', () => { const F = battle(); for (let n = 0; n < 6; n++) { for (const [a, b] of F.view().fires) assert.notEqual(a < 3, b < 3); F.start(); while (F.step(20)); } });
test('few people on a wreck with a living crew die; many bring something back', () => { const F = duel({ seed: 11 }); for (let n = 0; n < 40 && !F.view().over; n++) F.run(); assert.equal(F.view().over.won, true); assert.equal(F.team(12).dead, 12); const q = F.team(36); assert.ok(q.dead < 18 && q.worth > 0); assert.equal(F.wreck().ways.repair.ok, false); });
test('film: each lost part of the turn has a second between 0 and 10', () => { const F = duel({ seed: 11 }); F.run(); const l = F.film().filter((e) => e.kind === 'lost'); assert.ok(l.length > 3); for (const e of l) assert.ok(e.t >= 0 && e.t <= 10.01); });
