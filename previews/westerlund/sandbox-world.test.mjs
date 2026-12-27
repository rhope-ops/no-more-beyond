// Tests for sandbox-world.js: round-trip, conservation, determinism, save/load, 200 seeds through fight + 30 world days, and live 25-system checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open, SYSTEMS } from './game-systems.js';
import { fresh, person, GOOD, BAD, PERSON, SKILLS, opposite, LIVES } from './start-union.js';
import { start as startMission } from './union-mission.js';
import { fromSandbox, toWorld, fromWorld, toFightSetup, fromFightResult, BRIDGE } from './sandbox-world.js';
import { captain as duelMind, flee as duelFlee } from './duel-mind.js';
import { advise } from './pass.js';
import { HULLS } from './intel-data.js';

const SHIPS = [
  ['custom', 'fight'],
  ['custom', 'haul'],
  ['custom', 'explore'],
  ...['officer', 'volunteer'].flatMap((l) => Object.keys(LIVES[l].ships).map((s) => [l, s])),
];

function makeCaptain(n) {
  const [life, ship] = SHIPS[n % SHIPS.length];
  const a = PERSON[n % 6].id;
  const b = PERSON.map((p) => p.id).filter((id) => id !== a && id !== opposite(a))[n % 4];
  const c = { ...fresh(), life, ship, person: [a, b] };
  if (life === 'custom') {
    c.good = [GOOD[n % 12].id, GOOD[(n + 5) % 12].id];
    c.bad = BAD[n % 7 === 5 ? 6 : n % 8].id;
    if (c.good.includes('academy') && c.bad === 'left') c.bad = 'wound';
    for (let i = 0; i < 8; i++) c.points[SKILLS[(n + i) % 6]]++;
  }
  const q = person(c);
  assert.ok(q.ok, JSON.stringify(q.faults));
  return q;
}

// Run a Pass fight deterministically using pass.js's own advise().
function runPassFight(battle, maxTurns = 12) {
  while (!battle.over && battle.turns < maxTurns) {
    const plan = advise(battle, { skill: 0.7 });
    battle.run(plan, { mine: () => 0.75, save: () => 0.65 });
  }
  return battle;
}

// Run a Duel fight deterministically using duel-mind.js.
function runDuelFight(battle, maxTurns = 20) {
  while (!battle.over && battle.turns < maxTurns) {
    battle.turn([duelMind(battle, 0), duelMind(battle, 1)]);
  }
  return battle;
}

// Advance world 30 days, handling stops/meetings/auto-fights deterministically.
function advanceWorld(game, targetDays = 30) {
  let daysLeft = targetDays;
  let guard = 0;
  while (daysLeft > 0 && guard++ < 80) {
    if (game.w.fight) {
      game.auto();
      continue;
    }
    const r = game.days(daysLeft);
    daysLeft -= r.ran;
    if (game.w.fight) {
      game.auto();
      continue;
    }
    if (r.why && r.ran === 0) {
      // Clear common interactive stops deterministically if the world asks the player something.
      const v = game.view();
      if (v.me?.meet) {
        const pay = game.act('me', 'leave');
        if (!pay.ok) game.act('me', 'fight');
        continue;
      }
      if (v.life?.ask) {
        game.act('life', 'answer', { id: v.life.ask.choices?.[0]?.id });
      }
      const step = game.days(1);
      if (step.ran > 0) daysLeft -= step.ran;
      else break;
    }
  }
}

test('sandbox-world: round-trip toWorld -> fromWorld preserves all player fields exactly', () => {
  for (let n = 0; n < SHIPS.length; n++) {
    const cap = makeCaptain(n);
    const m = startMission(cap, 500 + n);
    m.state.cargo = { food: 4000, fuel: 12000, nevenite: 180, missiles: BRIDGE.heavyMissileKg * 6, slugs: 800, ore: 2500 };
    m.state.standing = { exu: 22, cng: -18, spc: 10, gfd: -5, nmb: 4 };
    const expected = fromSandbox(m);

    const g = create({ seed: 1000 + n });
    const res = toWorld(g, m);
    assert.ok(res.ok, res.reason);
    assert.ok(g.balance() < 1e-12, `balance drift after toWorld (ship ${n}): ${g.balance()}`);

    const back = fromWorld(g);
    assert.deepEqual(back.captain, expected.captain);
    assert.equal(back.ship.name, expected.ship.name);
    assert.equal(back.ship.hull, expected.ship.hull);
    assert.equal(back.ship.people, expected.ship.people);
    assert.equal(back.ship.wear, expected.ship.wear);
    assert.deepEqual(back.ship.mods, expected.ship.mods);
    assert.deepEqual(back.crew, expected.crew);
    assert.equal(back.faction, expected.faction);
    assert.equal(back.credits, expected.credits);
    assert.equal(back.debt, expected.debt);
    assert.deepEqual(back.cargo, expected.cargo);
    for (const [f, val] of Object.entries(expected.standing)) {
      assert.equal(back.standing[f], val, `standing mismatch for ${f}`);
    }
    assert.ok(Array.isArray(back.nearbyShips));
    assert.ok(back.place && back.place.hex && back.place.content);
  }
});

test('sandbox-world: conservation, determinism, and mid-run save/load match exactly', () => {
  const runOnce = (seed, withSaveLoad) => {
    const cap = makeCaptain(0);
    const m = startMission(cap, seed);
    m.state.cargo = { food: 5000, fuel: 15000, nevenite: 200, missiles: BRIDGE.heavyMissileKg * 8, slugs: 1200 };
    m.state.standing = { exu: 15, cng: -25 };

    let g = create({ seed });
    const r0 = toWorld(g, m);
    assert.ok(r0.ok);
    assert.ok(g.balance() < 1e-12);

    if (withSaveLoad) g = open(g.save());
    const setup = toFightSetup(g, { seed: seed + 17, mode: 'pass' });
    assert.ok(setup.ok, setup.reason);
    const b = runPassFight(setup.createFight(), 6);
    const out = fromFightResult(g, b, setup);
    assert.ok(out.ok);
    assert.ok(g.balance() < 1e-12, `balance after Pass fight: ${g.balance()}`);

    advanceWorld(g, 15);
    if (withSaveLoad) g = open(g.save());
    advanceWorld(g, 15);
    assert.ok(g.balance() < 1e-9, `balance after 30 days: ${g.balance()}`);
    return { save: g.save(), view: fromWorld(g), fight: { won: out.won, how: out.how, used: out.used, lost: out.lost } };
  };

  const a = runOnce(42, false);
  const b = runOnce(42, false);
  const c = runOnce(42, true);
  assert.deepEqual(a.fight, b.fight);
  assert.deepEqual(a.fight, c.fight);
  assert.equal(a.save, b.save);
  assert.equal(a.save, c.save);
  assert.deepEqual(a.view, c.view);
});

test('sandbox-world: Duel fight mode also bridges cleanly with balanced books', () => {
  const cap = makeCaptain(3);
  const m = startMission(cap, 900);
  m.state.cargo = { food: 4000, fuel: 10000, nevenite: 150, missiles: BRIDGE.heavyMissileKg * 6, slugs: 800 };
  const g = create({ seed: 900 });
  assert.ok(toWorld(g, m).ok);
  const setup = toFightSetup(g, { seed: 901, mode: 'duel' });
  assert.ok(setup.ok, setup.reason);
  const b = runDuelFight(setup.createFight(), 15);
  const out = fromFightResult(g, b, setup);
  assert.ok(out.ok);
  assert.ok(g.balance() < 1e-12, `balance after Duel fight: ${g.balance()}`);
  assert.equal(g.w.fight, null);
});

test('sandbox-world: 200 seeds from new game through one fight into 30 days of the world without error', () => {
  let passCount = 0;
  let duelCount = 0;
  let maxBalance = 0;

  for (let i = 1; i <= 200; i++) {
    const cap = makeCaptain(i);
    const m = startMission(cap, 2000 + i);
    m.state.cargo = { food: 6000, fuel: 16000, nevenite: 220, missiles: BRIDGE.heavyMissileKg * 6, slugs: 1000 };
    const g = create({ seed: 2000 + i });
    const tw = toWorld(g, m);
    assert.ok(tw.ok, `seed ${i}: toWorld failed: ${tw.reason}`);

    const mode = i % 5 === 0 ? 'duel' : 'pass';
    const setup = toFightSetup(g, { seed: 5000 + i, mode });
    assert.ok(setup.ok, `seed ${i}: toFightSetup failed: ${setup.reason}`);
    const b = mode === 'duel' ? runDuelFight(setup.createFight(), 8) : runPassFight(setup.createFight(), 4);
    if (mode === 'duel') duelCount++; else passCount++;

    const fr = fromFightResult(g, b, setup);
    assert.ok(fr.ok, `seed ${i}: fromFightResult failed`);
    assert.equal(g.w.fight, null, `seed ${i}: fight stayed open`);

    advanceWorld(g, 30);
    const bal = g.balance();
    if (bal > maxBalance) maxBalance = bal;
    assert.ok(bal < 1e-6, `seed ${i}: balance drift ${bal}`);
    assert.ok(!/NaN|undefined/.test(g.save()), `seed ${i}: non-finite save`);
  }

  console.log(`# sandbox-world 200 seeds ok: pass=${passCount}, duel=${duelCount}, maxBalance=${maxBalance.toExponential(2)}`);
});

test('sandbox-world: live audit probe exercises all 25 SYSTEMS after bridge sync and fight', () => {
  assert.equal(SYSTEMS.length, 25);
  const g = create({ seed: 777 });
  const m = startMission(makeCaptain(0), 777);
  m.state.cargo = { food: 6000, fuel: 16000, nevenite: 250, missiles: BRIDGE.heavyMissileKg * 6, slugs: 1000 };
  assert.ok(toWorld(g, m).ok);
  const setup = toFightSetup(g, { seed: 778, mode: 'pass' });
  assert.ok(setup.ok);
  const b = runPassFight(setup.createFight(), 4);
  assert.ok(fromFightResult(g, b, setup).ok);
  advanceWorld(g, 30);

  const v = g.view();
  for (const s of SYSTEMS) {
    assert.ok(s.id in g.w.sys, `missing w.sys.${s.id}`);
    if (s.view) {
      assert.ok(s.id in v, `missing view.${s.id}`);
    }
  }
  assert.ok(g.balance() < 1e-6);
});
