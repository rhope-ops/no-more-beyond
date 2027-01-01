// Tests for Job 7: lock.html settled combat, "any ship vs any ship" roster builder,
// per-hull guns/shields/bone/Nevenium/deaths across all 9 factions, and end-to-end/skippable lesson.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Fight } from './lock.js';
import { Lesson } from './lock-lesson.js';
import { gunDataOf } from './lock-real.js';
import {
  BY_FACTION, CUSTOM_PRESETS, FACTION_ORDER, ROSTER, SETTLED_HOW,
  buildFightSpec, defaultCustom, randomCustom, rosterOf, traitsOf,
} from './lock-roster.js';

const DT = 1 / 60;

test('1: full roster spans all 9 factions with real counted guns, shields, bone, and Nevenium traits', () => {
  assert.ok(ROSTER.length >= 150, `expected >= 150 armed hulls, got ${ROSTER.length}`);
  const endsSrc = readFileSync(new URL('./lock-ends.js', import.meta.url), 'utf8');
  for (const f of FACTION_ORDER) {
    assert.ok(BY_FACTION[f].length >= 8, `faction ${f} has ${BY_FACTION[f].length} armed hulls`);
    assert.match(endsSrc, new RegExp(`\\b${f}:`), `faction ${f} has its own explosion/death entry in lock-ends.js`);
  }
  const nmbSov = rosterOf('nmbProle10');
  assert.equal(nmbSov.fleet, 'nmb');
  assert.equal(nmbSov.layers, 2);
  assert.equal(nmbSov.shieldKind, 'encompassing');

  const reachCr = rosterOf('mmaPship2');
  assert.equal(reachCr.bone, true);
  assert.ok(traitsOf(reachCr).includes('Bone armor'));

  const uicDn = rosterOf('uicAship4');
  assert.equal(uicDn.layers, 2);
  assert.equal(uicDn.greatGun, 'nevenium_cannon');
});

test('2: buildFightSpec produces settled difficulty-test combat with custom own ship, escorts, mixed enemies, and levels', () => {
  const custom = {
    own: { model: 'exuPship3', level: 8, great: 'nevenium_lance' },
    escorts: [
      { model: 'uicAship1', level: 7 },
      { model: 'cngAship1', level: 6 },
    ],
    foes: [
      { model: 'gfdRrole8', level: 7, does: 'attack' },
      { model: 'mmaPship2', level: 6, does: 'runs' },
      { model: 'nmbPship2', level: 9, does: 'flanks' },
      { model: 'jsnPship1', level: 4, does: 'flanks' },
    ],
  };
  const spec = buildFightSpec({ mode: 'custom', settled: true, custom }, { seed: 7, practice: false });
  const f = new Fight(spec);

  // Settled difficulty-test combat systems are all active
  assert.equal(f.how.flies, true);
  assert.equal(f.how.few, true);
  assert.equal(f.how.crews, true);
  assert.equal(f.how.scars, true);
  assert.equal(f.how.realGuns, true);
  assert.equal(f.how.tough, 'crowd', '>3 foes switches to crowd toughness');
  assert.ok(f.wings, 'rules 41 wings flight active');
  assert.ok(f.few, '4 pre-battle strong missiles active');

  // Own ship uses its exact hull, level, real guns, and chosen Nevenium Lance
  assert.equal(f.me.model, 'exuPship3');
  assert.equal(f.me.crewLevel, 8);
  assert.equal(f.me.real.guns.length, gunDataOf('exuPship3').guns.length);
  assert.equal(f.me.greatGun, 'nevenium_lance');
  assert.ok(f.me.mount, 'Nevenium Lance mount initialized on player ship');

  // Own escorts keep their exact hulls, factions, real guns, and shields
  assert.equal(f.mates.length, 2);
  assert.equal(f.mates[0].model, 'uicAship1');
  assert.equal(f.mates[0].fleet, 'uic');
  assert.equal(f.mates[0].shieldKind, 'encompassing');
  assert.equal(f.mates[0].real.guns.length, gunDataOf('uicAship1').guns.length);
  assert.equal(f.mates[1].model, 'cngAship1');
  assert.equal(f.mates[1].fleet, 'cng');

  // Mixed-faction enemies each keep their own hull, guns, shields, bone armor, and faction
  assert.equal(f.foes.length, 4);
  const [gfd, mma, nmb, jsn] = f.foes;
  assert.equal(gfd.model, 'gfdRrole8');
  assert.equal(gfd.layers, 2);
  assert.equal(gfd.greatGun, 'nevenium_lance');
  assert.equal(gfd.real.guns.length, gunDataOf('gfdRrole8').guns.length);

  assert.equal(mma.model, 'mmaPship2');
  assert.ok(mma.bone, 'Reach enemy has cracking bone armor');
  assert.equal(mma.real.guns.length, gunDataOf('mmaPship2').guns.length);

  assert.equal(nmb.model, 'nmbPship2');
  assert.equal(nmb.shieldKind, 'encompassing');
  assert.equal(nmb.real.guns.length, gunDataOf('nmbPship2').guns.length);

  assert.equal(jsn.model, 'jsnPship1');
  assert.equal(jsn.fleet, 'jsn');
});

test('3: practice lesson matches live fight ships 1:1 and runs cleanly from step 1 to completion across custom presets', () => {
  for (const [key, preset] of Object.entries(CUSTOM_PRESETS)) {
    const set = { mode: 'custom', settled: true, custom: preset.spec() };
    const liveSpec = buildFightSpec(set, { seed: 5, practice: false });
    const pracSpec = buildFightSpec(set, { seed: 5, practice: true });
    const fLive = new Fight(liveSpec), fPrac = new Fight(pracSpec);

    // Exact 1:1 ship roster & model order so LockStage never mismatches on lesson -> live transition
    assert.deepEqual(
      fPrac.s.map((s) => s.model),
      fLive.s.map((s) => s.model),
      `${key}: practice and live fight share identical ships`,
    );

    // Step through every single lesson step to completion (step 0 -> step 1 -> ... -> over)
    const l = new Lesson(fPrac);
    assert.equal(l.now.id, 'solve', `${key}: starts at step 1 (solve)`);
    let ticks = 0, solvedStep0 = false;
    while (!l.over && ticks < 60 * 120) {
      ticks++;
      fPrac.step(DT, { on: { k: 1, err: 0.1 } });
      if (fPrac.painting) fPrac.resume();
      l.step(DT, fPrac.take());
      if (l.i >= 1) solvedStep0 = true;
      if (l.i >= 1 && l.t > 0.35 && !l.won) l.ask();
    }
    assert.ok(solvedStep0, `${key}: advances past step 1 (solve -> lock) by hovering`);
    assert.equal(l.over, true, `${key}: lesson reaches its end cleanly (${l.n} steps)`);
  }
});

test('4: randomCustom produces valid playable mixed-faction fights', () => {
  let z = 42;
  const rng = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 6; i++) {
    const custom = randomCustom(rng);
    const f = new Fight(buildFightSpec({ mode: 'custom', settled: true, custom }, { seed: i + 1, practice: false }));
    assert.ok(f.me.real.guns.length > 0);
    assert.ok(f.foes.length >= 1 && f.foes.length <= 8);
    assert.ok(f.mates.length <= 4);
    for (let k = 0; k < 30; k++) f.step(DT, { on: { k: 1, err: .1 } });
  }
});
