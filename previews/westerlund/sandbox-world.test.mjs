// Tests for sandbox-world.js: round-trip, idempotence, ammo conservation, destruction/flee, opponent selection,
// multi-ship/side mapping, named crew casualties, determinism, mid-fight save/load, 200 seeds through fight + 30 full days, and 25 SYSTEMS probe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open, SYSTEMS } from './game-systems.js';
import { fresh, person, GOOD, BAD, PERSON, SKILLS, opposite, LIVES } from './start-union.js';
import { start as startMission } from './union-mission.js';
import { fromSandbox, toWorld, fromWorld, toFightSetup, fromFightResult, saveFight, loadFight, BRIDGE } from './sandbox-world.js';
import { captain as duelMind } from './duel-mind.js';
import { advise } from './pass.js';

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

// Run a Pass fight to completion (battle.over) deterministically using pass.js advise().
function runPassFight(battle, maxTurns = 40) {
  while (!battle.over && battle.turns < maxTurns) {
    const plan = advise(battle, { skill: 0.7 });
    battle.run(plan, { mine: () => 0.75, save: () => 0.65 });
  }
  assert.ok(battle.over, `Pass fight did not finish in ${maxTurns} turns`);
  return battle;
}

// Run a Duel fight to completion (battle.over) deterministically using duel-mind.js.
function runDuelFight(battle, maxTurns = 60) {
  while (!battle.over && battle.turns < maxTurns) {
    battle.turn([duelMind(battle, 0), duelMind(battle, 1)]);
  }
  assert.ok(battle.over, `Duel fight did not finish in ${maxTurns} turns`);
  return battle;
}

// Stock a ship with generous missiles/slugs/nevenite via core tool for real-stock tests.
function stockShip(game, shipId, hold) {
  const x = game.x('core');
  for (const [k, v] of Object.entries(hold)) {
    if (v > 0) x.make(shipId, k, v, 'test-stock');
  }
  game.drain();
}

// Ensure there is a hostile enemy ship at the player's place (picking an existing war-faction ship or spawning one via x.ship).
function pickOrPlaceHostileFoe(game, ownId) {
  const w = game.w;
  const myAt = w.ships[ownId].at ?? w.me.at;
  const warShip = Object.entries(w.ships).find(([id, s]) => id !== ownId && s.own !== 'me' && s.state !== 'wreck' && s.at === myAt && game.x('core').rel('me', s.own) === 'war');
  if (warShip) return warShip[0];
  const anyOther = Object.entries(w.ships).find(([id, s]) => id !== ownId && s.own !== 'me' && s.state !== 'wreck' && game.x('core').rel('me', s.own) === 'war');
  if (anyOther) {
    const id = game.x('core').ship({ hull: anyOther[1].hull, own: anyOther[1].own, at: myAt, crew: anyOther[1].crew || 18, name: anyOther[1].name || 'Raider' });
    game.drain();
    return id;
  }
  const id = game.x('core').ship({ hull: 'mma-P-ship3', own: 'mma', at: myAt, crew: 24, name: 'Reach Patrol' });
  game.drain();
  return id;
}

// Advance world exactly targetDays days, handling stops/meetings/auto-fights deterministically.
function advanceWorld(game, targetDays = 30) {
  const startDay = game.w.day;
  let guard = 0;
  while (game.w.day - startDay < targetDays && guard++ < 120) {
    if (game.w.fight) {
      game.auto();
      continue;
    }
    const left = targetDays - (game.w.day - startDay);
    const r = game.days(left);
    if (game.w.fight) {
      game.auto();
      continue;
    }
    if (r.ran === 0 && game.w.day - startDay < targetDays) {
      const v = game.view();
      if (v.me?.meet) {
        const pay = game.act('me', 'leave');
        if (!pay.ok) game.act('me', 'fight');
        continue;
      }
      if (v.life?.ask) {
        game.act('life', 'answer', { id: v.life.ask.choices?.[0]?.id });
        continue;
      }
      const step = game.days(1);
      if (step.ran === 0 && !game.w.fight) break;
    }
  }
  return game.w.day - startDay;
}

function assertAllFinite(val, path = 'w') {
  if (typeof val === 'number') {
    assert.ok(Number.isFinite(val), `${path} is non-finite: ${val}`);
    return;
  }
  if (val && typeof val === 'object') {
    for (const [k, v] of Object.entries(val)) assertAllFinite(v, `${path}.${k}`);
  }
}

test('sandbox-world: round-trip and snapshot idempotence preserve all player fields exactly', () => {
  for (let n = 0; n < SHIPS.length; n++) {
    const cap = makeCaptain(n);
    const m = startMission(cap, 500 + n);
    m.state.cargo = { food: 4000, fuel: 12000, nevenite: 180, missiles: BRIDGE.heavyMissileKg * 6, slugs: 800, ore: 2500 };
    m.state.standing = { exu: 22, cng: -18, spc: 10, gfd: -5, nmb: 4 };
    const expected = fromSandbox(m);
    assert.deepEqual(fromSandbox(expected), expected, `fromSandbox not idempotent on ship ${n}`);

    const g = create({ seed: 1000 + n });
    const startFaction = g.w.me.faction;
    const res = toWorld(g, m);
    assert.ok(res.ok, res.reason);
    assert.ok(g.balance() < 1e-12, `balance drift after toWorld (ship ${n}): ${g.balance()}`);

    const back = fromWorld(g);
    assert.deepEqual(back.captain, expected.captain);
    const { worldId: _wid, ...backShip } = back.ship;
    assert.ok(_wid);
    const expectedShipMerged = {
      ...expected.ship,
      people: expected.ship.people ?? 12,
      wear: expected.ship.wear ?? 0,
      mods: expected.ship.mods ?? [...(g.w.ships[_wid].mods || [])],
      tags: expected.ship.tags ?? [...(g.w.ships[_wid].tags || [])],
      state: expected.ship.state ?? 'fit',
    };
    assert.deepEqual(backShip, expectedShipMerged, `ship round-trip mismatch on ship ${n}`);
    assert.deepEqual(back.crew, expected.crew);
    assert.equal(back.faction, expected.faction ?? startFaction);
    assert.equal(back.credits, expected.credits);
    assert.equal(back.debt, expected.debt);
    assert.deepEqual(back.cargo, expected.cargo);
    for (const [f, val] of Object.entries(expected.standing)) {
      assert.equal(back.standing[f], val, `standing mismatch for ${f}`);
    }

    // Same-world round-trip MUST be a byte-for-byte no-op (zero person/event churn).
    const beforeSame = g.save();
    assert.ok(toWorld(g, back).ok);
    assert.equal(g.save(), beforeSame, `same-world toWorld(fromWorld) mutated state on ship ${n}`);

    // Round-trip fromWorld -> toWorld -> fromWorld into fresh world preserves all player fields.
    const g2 = create({ seed: 1200 + n });
    const res2 = toWorld(g2, back);
    assert.ok(res2.ok, res2.reason);
    const back2 = fromWorld(g2);
    assert.deepEqual(back2.captain, back.captain);
    const { worldId: _w2, ...back2Ship } = back2.ship;
    assert.ok(_w2);
    assert.deepEqual(back2Ship, backShip, `second-leg ship mismatch on ship ${n}`);
    assert.deepEqual(back2.crew, back.crew);
    assert.equal(back2.credits, back.credits);
    assert.equal(back2.debt, back.debt);
    assert.deepEqual(back2.cargo, back.cargo);
    assert.deepEqual(back2.standing, back.standing);
    assert.equal(back2.faction, back.faction);
    assert.ok(Array.isArray(back.nearbyShips));
    assert.ok(back.place && back.place.hex && back.place.content);
  }

  // state.ship === null takes priority over who.ship.
  assert.equal(fromSandbox({ ship: null, who: { ship: { name: 'Ghost' } } }).ship, null);

  // Rejects xft, negative/fractional/NaN/Infinity credits, invalid cargo, and late write failures without mutating world state.
  const gx = create({ seed: 55 });
  const m0 = startMission(makeCaptain(0), 55);
  assert.ok(toWorld(gx, m0).ok);
  const before = gx.save();
  assert.equal(toWorld(gx, { ...fromSandbox(m0), faction: 'xft' }).ok, false);
  assert.equal(toWorld(gx, { ...fromSandbox(m0), credits: -10 }).ok, false);
  assert.equal(toWorld(gx, { ...fromSandbox(m0), credits: 10.5 }).ok, false);
  assert.equal(toWorld(gx, { ...fromSandbox(m0), credits: NaN }).ok, false);
  assert.equal(toWorld(gx, { ...fromSandbox(m0), credits: Infinity }).ok, false);
  assert.equal(toWorld(gx, { ...fromSandbox(m0), cargo: { food: NaN } }).ok, false);
  assert.equal(toWorld(gx, { ...fromSandbox(m0), cargo: { food: -5 } }).ok, false);
  assert.equal(gx.save(), before, 'failed toWorld mutated world');

  // Partial Mission re-sync after world wear/crew/cargo/credit changes MUST NOT repair wear or wipe omitted fields.
  const gp = create({ seed: 57 });
  const mp = startMission(makeCaptain(0), 57);
  mp.state.cargo = { food: 3000, fuel: 9000 };
  assert.ok(toWorld(gp, mp).ok);
  const pid = gp.w.me.ship;
  gp.x('core').harm(pid, 0.4);
  gp.x('core').set(pid, { crew: 5 });
  gp.x('core').use(pid, 'food', 1200, 'test-eat');
  gp.x('core').pay(null, 'me', 750, 'test-earn');
  gp.drain();
  const partial = {
    state: {
      who: { ...mp.state.who, ship: { ...mp.state.who.ship } },
      faction: mp.state.faction || undefined,
    },
  };
  delete partial.state.who.money;
  delete partial.state.who.ship.people;
  delete partial.state.who.ship.wear;
  delete partial.state.who.ship.state;
  delete partial.state.who.ship.tags;
  const wearBefore = gp.w.ships[pid].wear;
  const crewBefore = gp.w.ships[pid].crew;
  const foodBefore = gp.w.ships[pid].hold.food;
  const moneyBefore = gp.w.money.me;
  assert.ok(toWorld(gp, partial).ok);
  assert.equal(gp.w.ships[pid].wear, wearBefore, 'partial re-sync repaired ship wear for free');
  assert.equal(gp.w.ships[pid].crew, crewBefore, 'partial re-sync overwrote ship crew');
  assert.equal(gp.w.ships[pid].hold.food, foodBefore, 'partial re-sync wiped cargo hold');
  assert.equal(gp.w.money.me, moneyBefore, 'partial re-sync overwrote credits');

  // Late failure after ship replacement and cargo writes rolls back game.save() byte-for-byte.
  const coreX = gx.x('core');
  const origPay = coreX.pay;
  coreX.pay = () => false;
  try {
    const changed = {
      ...fromSandbox(m0),
      ship: { ...fromSandbox(m0).ship, name: 'Different Hull Name' },
      cargo: { food: 9000 },
      credits: 123456,
    };
    const rLate = toWorld(gx, changed);
    assert.equal(rLate.ok, false);
    assert.equal(gx.save(), before, 'late failure left half-synced world');
  } finally {
    coreX.pay = origPay;
  }

  // Wreck <-> fit state transitions, repeated wreck sync idempotence, and ship: null / non-empty cargo guards.
  const gw = create({ seed: 56 });
  const baseSnap = fromSandbox(startMission(makeCaptain(0), 56));
  assert.ok(toWorld(gw, baseSnap).ok);
  const gwBeforeLive = gw.save();
  assert.equal(toWorld(gw, { ...baseSnap, ship: null, cargo: {} }).ok, false, 'ship: null must not silently keep live world ship');
  assert.equal(toWorld(gw, { ...baseSnap, ship: null, cargo: { food: 50 } }).ok, false, 'non-empty cargo with ship: null must fail');
  assert.equal(gw.save(), gwBeforeLive);
  const liveId = gw.w.me.ship;
  const wreckSnap = { ...baseSnap, ship: { ...baseSnap.ship, state: 'wreck' } };
  assert.ok(toWorld(gw, wreckSnap).ok);
  assert.equal(gw.w.ships[liveId].state, 'wreck', 'fit -> wreck transition did not wreck ship');
  assert.equal(fromWorld(gw).ship, null, 'game-me clears me.ship after ship.lost');
  const shipCountAfterWreck = Object.keys(gw.w.ships).length;
  const wreckSave = gw.save();
  // Syncing the exact same wreck again MUST reuse the wreck record and never mint a duplicate wreck/cargo.
  assert.ok(toWorld(gw, wreckSnap).ok);
  assert.equal(Object.keys(gw.w.ships).length, shipCountAfterWreck, 'repeated wreck sync minted duplicate wreck');
  assert.equal(gw.save(), wreckSave, 'repeated wreck sync mutated world');
  // Post-defeat toWorld(g, fromWorld(g)) MUST also be a byte-for-byte no-op preserving shipMeta.
  assert.ok(toWorld(gw, fromWorld(gw)).ok);
  assert.equal(gw.save(), wreckSave, 'post-defeat toWorld(fromWorld) mutated world');
  // Unrelated wreck input without opts.createWreck must refuse cleanly.
  assert.equal(toWorld(gw, { ...wreckSnap, ship: { ...wreckSnap.ship, name: 'Other Wreck' } }).ok, false);
  // Pin me.ship directly to the wreck record (bypassing game-me drain) to verify the wreck -> fit guard.
  gw.w.me.ship = liveId;
  const gwWreck = gw.save();
  assert.equal(toWorld(gw, { ...baseSnap, ship: { ...baseSnap.ship, state: 'fit' } }).ok, false, 'wreck -> fit without replaceWreck must fail');
  assert.equal(gw.save(), gwWreck);
  assert.ok(toWorld(gw, { ...baseSnap, ship: { ...baseSnap.ship, state: 'fit' } }, { replaceWreck: true }).ok);
  assert.equal(fromWorld(gw).ship.state, 'fit');
  assert.ok(toWorld(gw, { ...baseSnap, ship: null, cargo: {} }, { clearShip: true }).ok);
  assert.equal(fromWorld(gw).ship, null);

  // R6 MAJOR 1: toWorld(g, fromWorld(g)) stays a byte-for-byte no-op AFTER harm, new standing key, and 30 days.
  const gn = create({ seed: 58 });
  const mn = startMission(makeCaptain(0), 58);
  mn.state.cargo = { food: 4000, fuel: 12000 };
  assert.ok(toWorld(gn, mn).ok);
  const nid = gn.w.me.ship;
  gn.x('core').harm(nid, 0.3);
  gn.x(gn.keeper || 'core').stand('me', 'spc', 12, 'test-stand');
  gn.drain();
  const afterMutSave = gn.save();
  assert.ok(toWorld(gn, fromWorld(gn)).ok);
  assert.equal(gn.save(), afterMutSave, 'toWorld(fromWorld) mutated captain after harm/standing change');
  assert.equal(advanceWorld(gn, 30), 30);
  const after30Save = gn.save();
  assert.ok(toWorld(gn, fromWorld(gn)).ok);
  assert.equal(gn.save(), after30Save, 'toWorld(fromWorld) mutated world after 30 days');

  // R6 MAJOR 2: partial ship replacement (rename with cargo/wear/people/crew omitted) preserves cargo, wear, crew, and named crew.
  const gr = create({ seed: 59 });
  const mr = startMission(makeCaptain(0), 59);
  mr.state.cargo = { food: 2500, fuel: 7000 };
  assert.ok(toWorld(gr, mr).ok);
  const oldId = gr.w.me.ship;
  gr.x('core').harm(oldId, 0.35);
  gr.x('core').set(oldId, { crew: 6 });
  gr.drain();
  const crewCount0 = Object.values(gr.w.people).filter((p) => p.own === 'me' && p.sandboxRole === 'crew' && p.at === oldId).length;
  assert.ok(crewCount0 > 0);
  const renamedPartial = {
    state: {
      who: { ...mr.state.who, ship: { id: mr.state.who.ship.id, name: 'Renamed Hull', hull: gr.w.ships[oldId].hull, mods: [...(gr.w.ships[oldId].mods || [])] } },
    },
  };
  delete renamedPartial.state.who.money;
  const rRep = toWorld(gr, renamedPartial);
  assert.ok(rRep.ok, rRep.reason);
  const newShip = gr.w.ships[gr.w.me.ship];
  assert.notEqual(gr.w.me.ship, oldId);
  assert.equal(newShip.hold.food, 2500, 'partial replacement lost food cargo');
  assert.equal(newShip.hold.fuel, 7000, 'partial replacement lost fuel cargo');
  assert.equal(newShip.wear, 0.35, 'partial replacement repaired wear for free');
  assert.equal(newShip.crew, 6, 'partial replacement overwrote crew count');
  const crewRehomed = Object.values(gr.w.people).filter((p) => p.own === 'me' && p.sandboxRole === 'crew' && p.at === gr.w.me.ship).length;
  assert.equal(crewRehomed, crewCount0, 'partial replacement stranded named crew on scrapped ship');

  // R6 MAJOR 3: never-synced world (including unnamed player ship) round-trips as a byte-for-byte no-op.
  const gu = create({ seed: 60 });
  if (gu.w.me.ship && gu.w.ships[gu.w.me.ship]) delete gu.w.ships[gu.w.me.ship].name;
  const guBefore = gu.save();
  assert.ok(toWorld(gu, fromWorld(gu)).ok);
  assert.equal(gu.save(), guBefore, 'never-synced world round-trip mutated state');
});

test('sandbox-world: strict ammo budgets, destruction before flee, crew casualties, foes and side mapping', () => {
  // 0 ammo player & NPC get zero missiles, zero pulse, no slug guns, no folder.
  const g0 = create({ seed: 101 });
  const m0 = startMission(makeCaptain(0), 101);
  m0.state.cargo = { food: 1000, fuel: 5000 };
  assert.ok(toWorld(g0, m0).ok);
  // Default opponent selection at home capital with no war ship must refuse cleanly.
  assert.equal(toFightSetup(g0, { mode: 'pass' }).ok, false);
  // Explicit invalid foes must refuse cleanly (never fall back).
  assert.equal(toFightSetup(g0, { mode: 'pass', foes: ['nonexistent-ship'] }).ok, false);
  assert.equal(toFightSetup(g0, { mode: 'pass', foes: [] }).ok, false);

  const foe0 = pickOrPlaceHostileFoe(g0, g0.w.me.ship);
  const foe0b = g0.x('core').ship({ hull: 'mma-P-ship3', own: 'mma', at: g0.w.ships[g0.w.me.ship].at, crew: 18, name: 'Second Reach' });
  g0.drain();
  // Rejected Duel setup with 2 foes MUST leave g.save() completely unchanged (no open w.fight).
  const beforeDuelReject = g0.save();
  assert.equal(toFightSetup(g0, { mode: 'duel', foes: [foe0, foe0b] }).ok, false);
  assert.equal(g0.save(), beforeDuelReject, 'rejected Duel setup mutated world state');

  // First verify default open-fight supply load stays booked (balance === 0).
  const sSupply = toFightSetup(g0, { seed: 102, mode: 'pass', foes: [foe0] });
  assert.ok(sSupply.ok, sSupply.reason);
  const myRec = g0.w.ships[g0.w.me.ship];
  assert.ok((sSupply.ships[0].missiles + sSupply.ships[0].pulse) * BRIDGE.heavyMissileKg <= (myRec.hold.missiles || 0));
  assert.ok(g0.balance() < 1e-12);
  // Drain missiles, slugs, and nevenite via x.use() on the open fight and verify zero-ammo enforcement.
  const x0 = g0.x('core');
  for (const sid of [g0.w.me.ship, foe0]) {
    const h = g0.w.ships[sid].hold;
    for (const k of ['missiles', 'slugs', 'nevenite']) {
      if (h[k] > 0) x0.use(sid, k, h[k], 'test-drain');
    }
  }
  const s0 = toFightSetup(g0, { seed: 102, mode: 'pass' });
  assert.ok(s0.ok, s0.reason);
  assert.equal(s0.ships[0].missiles, 0);
  assert.equal(s0.ships[0].pulse, 0);
  assert.equal(s0.ships[0].folder, 0);
  assert.equal(s0.ships[1].missiles, 0);
  assert.equal(s0.ships[1].pulse, 0);
  assert.ok(s0.fightId);
  assert.equal(toWorld(g0, m0).ok, false, 'toWorld must refuse during an open fight');

  // Calling fromFightResult on an unfinished battle or mismatched fightId must refuse without mutating.
  const bUnfinished = s0.createFight();
  assert.equal(fromFightResult(g0, bUnfinished, s0).ok, false);
  assert.equal(fromFightResult(g0, { over: { won: 0, how: 'vote', k: 1 }, turns: 1, log: [], s: bUnfinished.s }, { ...s0, fightId: 'stale:id' }).ok, false);
  assert.ok(g0.w.fight, 'unfinished fight should remain open');

  // Destruction takes priority over jumps/fold; named crew MUST be non-empty and removed when ship destroyed.
  const fakeDestroyed = {
    over: { won: 1, how: 'away', k: 0 },
    turns: 3,
    log: [{ k: 0, kind: 'fold' }],
    s: [
      { hull: 0, end: 'hull', jumps: 1, people: 0, missiles: 0, pulse: 0, p: [0, 0, 0], n: [1, 0, 0], mods: [], spec: s0.ships[0] },
      { hull: s0.ships[1].hull, end: null, jumps: 0, people: s0.ships[1].people, missiles: 0, pulse: 0, p: [50, 0, 0], n: [-1, 0, 0], mods: [], spec: s0.ships[1] },
    ],
  };
  const crewBefore = Object.values(g0.w.people).filter((p) => p.own === 'me' && p.sandboxRole === 'crew').length;
  assert.ok(crewBefore > 0, 'fixture must include named sandbox crew');
  const rDest = fromFightResult(g0, fakeDestroyed, s0);
  assert.ok(rDest.ok);
  assert.ok(rDest.lost.includes(s0.shipIds[0]), 'destroyed ship with jumps>0 must be lost');
  assert.equal(rDest.fled.includes(s0.shipIds[0]), false, 'destroyed ship must not be reported as fled');
  assert.equal(Object.values(g0.w.people).filter((p) => p.own === 'me' && p.sandboxRole === 'crew').length, 0, 'named crew should be removed when ship destroyed');

  // Round-trip after defeat must NOT resurrect the destroyed/wrecked ship!
  const afterDefeat = fromWorld(g0);
  assert.ok(afterDefeat.ship === null || afterDefeat.ship.state === 'wreck', `unexpected ship after defeat: ${JSON.stringify(afterDefeat.ship)}`);
  const resSync = toWorld(g0, afterDefeat);
  assert.ok(resSync.ok);
  const shipAfterSync = g0.w.me.ship ? g0.w.ships[g0.w.me.ship] : null;
  assert.ok(shipAfterSync === null || shipAfterSync.state === 'wreck', 'round-trip resurrected a destroyed ship');

  // Destroyed ship with hull > 0 (bridge with 0 battle casualties, fold with 1 battle casualty) removes all crew consistently.
  for (const [ending, battleLost] of [['bridge', 0], ['fold', 1]]) {
    const gc = create({ seed: ending === 'bridge' ? 321 : 322 });
    assert.ok(toWorld(gc, m0).ok);
    const cOwn = gc.w.me.ship;
    const cFoe = pickOrPlaceHostileFoe(gc, cOwn);
    const sc = toFightSetup(gc, { seed: 323, mode: 'duel', foes: [cFoe] });
    assert.ok(sc.ok);
    const crew0 = gc.w.ships[cOwn].crew;
    const fakeEnd = {
      over: { won: 1, how: ending, k: 0 },
      turns: 2,
      log: [],
      s: [
        { hull: sc.ships[0].hull * 0.5, end: ending, jumps: 0, people: sc.ships[0].people - battleLost, missiles: 0, pulse: 0, p: [0, 0, 0], n: [1, 0, 0], mods: [], spec: sc.ships[0] },
        { hull: sc.ships[1].hull, end: null, jumps: 0, people: sc.ships[1].people, missiles: 0, pulse: 0, p: [50, 0, 0], n: [-1, 0, 0], mods: [], spec: sc.ships[1] },
      ],
    };
    const rEnd = fromFightResult(gc, fakeEnd, sc);
    assert.ok(rEnd.ok);
    assert.equal(rEnd.dead[cOwn], crew0, `${ending}: dead count must equal full crew`);
    assert.equal(Object.values(gc.w.people).filter((p) => p.own === 'me' && p.sandboxRole === 'crew').length, 0, `${ending}: named crew must all be removed`);
  }

  // Refit / ship-swap invalidates stale sandbox ship metadata in fromWorld & toFightSetup.
  const gRefit = create({ seed: 303 });
  assert.ok(toWorld(gRefit, m0).ok);
  const swapId = gRefit.x('core').ship({ hull: 'exu-P-role3', own: 'me', at: gRefit.w.ships[gRefit.w.me.ship].at, crew: 20, name: 'New Hull', wear: 0.5 });
  assert.ok(gRefit.x('core').set('me', { ship: swapId }));
  gRefit.drain();
  const rw = fromWorld(gRefit);
  assert.equal(rw.ship.hull, 'exu-P-role3');
  assert.equal(rw.ship.design, undefined, 'stale design leaked onto new world ship');

  // opts.place mismatch with player ship location must be rejected unless allowRemote is set.
  const otherPlace = Object.keys(gRefit.w.places).find((p) => p !== gRefit.w.ships[swapId].at);
  assert.equal(toFightSetup(gRefit, { mode: 'duel', place: otherPlace }).ok, false);

  // Worn untouched ship reports ZERO new damaged parts!
  const foeW = pickOrPlaceHostileFoe(gRefit, swapId);
  const sw = toFightSetup(gRefit, { seed: 304, mode: 'duel', foes: [foeW] });
  assert.ok(sw.ok, sw.reason);
  const untouched = {
    over: { won: 0, how: 'vote', k: 1 },
    turns: 1,
    log: [],
    s: [
      { hull: sw.ships[0].hull, end: null, jumps: 0, people: sw.ships[0].people, missiles: sw.ships[0].missiles, pulse: sw.ships[0].pulse, p: [0, 0, 0], n: [1, 0, 0], mods: sw.ships[0].mods.map((m) => ({ ...m })), spec: sw.ships[0] },
      { hull: sw.ships[1].hull, end: 'vote', jumps: 0, people: sw.ships[1].people, missiles: sw.ships[1].missiles, pulse: sw.ships[1].pulse, p: [50, 0, 0], n: [-1, 0, 0], mods: sw.ships[1].mods.map((m) => ({ ...m })), spec: sw.ships[1] },
    ],
  };
  const rUntouched = fromFightResult(gRefit, untouched, sw);
  assert.ok(rUntouched.ok);
  assert.equal(gRefit.log.filter((e) => e.kind === 'fight.end').at(-1).ships[swapId]?.damage, undefined, 'worn untouched ship reported fake module damage');

  // Player on world side 1 + multi-foe Pass mixed endings (1 destroyed, 1 escaped, NOT both wrecked!).
  const gMix = create({ seed: 205 });
  assert.ok(toWorld(gMix, m0).ok);
  const mxOwn = gMix.w.me.ship;
  const mf1 = pickOrPlaceHostileFoe(gMix, mxOwn);
  const mf2 = gMix.x('core').ship({ hull: 'mma-P-ship3', own: 'mma', at: gMix.w.ships[mxOwn].at, crew: 18, name: 'Escaper' });
  gMix.drain();
  const sMix = toFightSetup(gMix, { seed: 206, mode: 'pass', foes: [mf1, mf2] });
  assert.ok(sMix.ok, sMix.reason);
  const fakeMix = {
    over: { won: 0, how: 'hull', k: 1 },
    turns: 3,
    log: [],
    s: [
      { hull: sMix.ships[0].hull, end: null, jumps: 0, people: sMix.ships[0].people, missiles: sMix.ships[0].missiles, pulse: sMix.ships[0].pulse, p: [0, 0, 0], n: [1, 0, 0], mods: [], spec: sMix.ships[0] },
      { hull: 0, end: 'hull', jumps: 0, people: 0, missiles: 0, pulse: 0, p: [20, 0, 0], n: [-1, 0, 0], mods: [], spec: sMix.ships[1] },
      { hull: sMix.ships[2].hull, end: 'away', jumps: 1, people: sMix.ships[2].people, missiles: 0, pulse: 0, p: [90, 0, 0], n: [1, 0, 0], mods: [], spec: sMix.ships[2] },
    ],
  };
  const rMix = fromFightResult(gMix, fakeMix, sMix);
  assert.ok(rMix.ok);
  assert.deepEqual(rMix.lost, [mf1], 'only destroyed foe should be lost');
  assert.deepEqual(rMix.fled, [mf2], 'second escaping foe should be fled, not lost');

  // Player on world side 1 + Duel >1 rejection + Pass ownSide >1 rejection.
  const g1 = create({ seed: 202 });
  const m1 = startMission(makeCaptain(0), 202);
  m1.state.cargo = { food: 2000, fuel: 10000, nevenite: 100, missiles: BRIDGE.heavyMissileKg * 4, slugs: 800 };
  assert.ok(toWorld(g1, m1).ok);
  const myShip = g1.w.me.ship;
  const foeA = pickOrPlaceHostileFoe(g1, myShip);
  const ally = g1.x('core').ship({ hull: 'exu-P-role1', own: 'exu', at: g1.w.ships[myShip].at, crew: 12, name: 'Ally' });
  g1.drain();
  assert.ok(g1.x('core').fight({ sides: [[foeA], [myShip, ally]], place: g1.w.ships[myShip].at, why: 'ambush' }));
  g1.drain();
  assert.equal(toFightSetup(g1, { mode: 'pass' }).ok, false, 'Pass must reject >1 ship on player side');
  assert.equal(toFightSetup(g1, { mode: 'duel' }).ok, false, 'Duel must reject >1 ship per side');

  // Player alone on world side 1: won maps back to world side 1 cleanly; exact 1-shot slug/fold stock enforced.
  const g2 = create({ seed: 203 });
  assert.ok(toWorld(g2, m1).ok);
  const s2Own = g2.w.me.ship;
  const foeB = pickOrPlaceHostileFoe(g2, s2Own);
  stockShip(g2, foeB, { fuel: 4000, slugs: 800 });
  assert.ok(g2.x('core').fight({ sides: [[foeB], [s2Own]], place: g2.w.ships[s2Own].at, why: 'side1' }));
  g2.drain();
  const s2 = toFightSetup(g2, { seed: 204, mode: 'duel' });
  assert.ok(s2.ok, s2.reason);
  assert.equal(s2.playerWorldSide, 1);
  assert.equal(s2.shipIds[0], s2Own);
  const fakeWinWithFold = {
    over: { won: 0, how: 'hull', k: 1 },
    turns: 4,
    log: [{ k: 0, kind: 'fold' }],
    s: [
      { hull: s2.ships[0].hull * 0.8, end: null, jumps: 1, people: Math.max(0, s2.ships[0].people - Math.ceil(s2.ships[0].people * 0.5)), missiles: s2.ships[0].missiles, pulse: s2.ships[0].pulse, p: [0, 0, 0], n: [1, 0, 0], mods: [], spec: s2.ships[0] },
      { hull: 0, end: 'hull', jumps: 0, people: 0, missiles: 0, pulse: 0, p: [20, 0, 0], n: [-1, 0, 0], mods: [], spec: s2.ships[1] },
    ],
  };
  const namedBefore = Object.values(g2.w.people).filter((p) => p.own === 'me' && p.sandboxRole === 'crew').length;
  assert.ok(namedBefore > 0);
  const rSide1 = fromFightResult(g2, fakeWinWithFold, s2);
  assert.ok(rSide1.ok);
  assert.equal(rSide1.won, 1, 'battle win by slot 0 on world side 1 must map to world won=1');
  assert.equal(rSide1.fled.length, 0, 'tactical fold then win must not count as fled');
  assert.equal(rSide1.used.nevenite, BRIDGE.nevenitePerFoldKg);
  const namedAfter = Object.values(g2.w.people).filter((p) => p.own === 'me' && p.sandboxRole === 'crew').length;
  assert.ok(namedAfter < namedBefore, `expected named crew casualties (${namedBefore} -> ${namedAfter})`);

  // Stock enforcement: exact 1-shot slug & 1-fold nevenite blocks firing/folding WITHOUT deleting s.mods, preserving damage!
  const gLim = create({ seed: 207 });
  const mLim = startMission(makeCaptain(0), 207);
  mLim.state.cargo = { food: 1000, fuel: 5000, nevenite: BRIDGE.nevenitePerFoldKg, slugs: BRIDGE.slugKgPerShot };
  assert.ok(toWorld(gLim, mLim).ok);
  const lOwn = gLim.w.me.ship;
  const lFoe = pickOrPlaceHostileFoe(gLim, lOwn);
  const sLim = toFightSetup(gLim, { seed: 208, mode: 'duel', foes: [lFoe] });
  assert.ok(sLim.ok);
  const xL = gLim.x('core');
  if ((gLim.w.ships[lOwn].hold.slugs || 0) > BRIDGE.slugKgPerShot) xL.use(lOwn, 'slugs', gLim.w.ships[lOwn].hold.slugs - BRIDGE.slugKgPerShot, 'trim');
  if ((gLim.w.ships[lOwn].hold.nevenite || 0) > BRIDGE.nevenitePerFoldKg) xL.use(lOwn, 'nevenite', gLim.w.ships[lOwn].hold.nevenite - BRIDGE.nevenitePerFoldKg, 'trim');
  const sLim2 = toFightSetup(gLim, { seed: 208, mode: 'duel' });
  const bLim = sLim2.createFight();
  const slugMod = bLim.s[0].mods.find((m) => m.kind === 'slug');
  assert.ok(slugMod, 'slug module must stay in s.mods');
  assert.ok(bLim.s[0].mods.some((m) => m.kind === 'folder'), 'folder module must stay in s.mods');
  slugMod.hp = slugMod.max * 0.4;
  bLim.log.push({ k: 0, kind: 'launch', what: 'slug' }, { k: 0, kind: 'fold' });
  const logLenBefore = bLim.log.length;
  bLim.shoot(bLim.s[0], slugMod, bLim.s[1], 100);
  bLim.s[0].jump = [50, 0, 0];
  bLim.fold(bLim.s[0]);
  assert.equal(bLim.log.length, logLenBefore, 'exhausted slug/folder must not fire or fold again');
  assert.equal(bLim.s[0].mods.some((m) => m.kind === 'slug'), true, 'exhausted slug module must not be deleted');
  assert.equal(bLim.s[0].mods.some((m) => m.kind === 'folder'), true, 'exhausted folder module must not be deleted');
  bLim.over = { won: 0, how: 'vote', k: 1 };
  const frDry = fromFightResult(gLim, bLim, sLim2);
  assert.ok(frDry.ok);
  const dmgEntry = gLim.log.filter((e) => e.kind === 'fight.end').at(-1).ships[lOwn];
  assert.ok(dmgEntry?.damage?.parts?.length > 0, 'damage to exhausted railgun must be reported');

  // Open-fight opts.place / opts.foes mismatch and battle.turns: NaN must be rejected cleanly.
  const gOpen = create({ seed: 305 });
  assert.ok(toWorld(gOpen, m0).ok);
  const oOwn = gOpen.w.me.ship;
  const oFoe = pickOrPlaceHostileFoe(gOpen, oOwn);
  const oOther = gOpen.x('core').ship({ hull: 'mma-P-ship3', own: 'mma', at: gOpen.w.ships[oOwn].at, crew: 18, name: 'Wrong Foe' });
  gOpen.drain();
  const sOpen = toFightSetup(gOpen, { seed: 306, mode: 'duel', foes: [oFoe] });
  assert.ok(sOpen.ok);
  const wrongPlace = Object.keys(gOpen.w.places).find((p) => p !== gOpen.w.fight.place);
  assert.equal(toFightSetup(gOpen, { mode: 'duel', place: wrongPlace }).ok, false);
  assert.equal(toFightSetup(gOpen, { mode: 'duel', foes: [oOther] }).ok, false);
  assert.equal(fromFightResult(gOpen, { over: { won: 0, how: 'vote', k: 1 }, turns: NaN, log: [], s: sOpen.createFight().s }, sOpen).ok, false);

  // Two consecutive fights: 50% hull loss gives ~0.5 wear and fight 2 starts at ~50% hull (no free 20% recovery).
  const gWear = create({ seed: 307 });
  const mWear = startMission(makeCaptain(0), 307);
  mWear.state.cargo = { food: 1000, fuel: 8000, missiles: BRIDGE.heavyMissileKg * 4, slugs: 800 };
  assert.ok(toWorld(gWear, mWear).ok);
  const wOwn = gWear.w.me.ship;
  const wFoe = pickOrPlaceHostileFoe(gWear, wOwn);
  const sw1 = toFightSetup(gWear, { seed: 308, mode: 'duel', foes: [wFoe] });
  assert.ok(sw1.ok);
  const hullMax = sw1.ships[0].hull;
  const bHalf = sw1.createFight();
  bHalf.s[0].hull = hullMax * 0.5;
  bHalf.turns = 2;
  bHalf.over = { won: 0, how: 'vote', k: 1 };
  assert.ok(fromFightResult(gWear, bHalf, sw1).ok);
  assert.ok(Math.abs((gWear.w.ships[wOwn].wear || 0) - 0.5) < 0.01, `expected ~0.5 wear, got ${gWear.w.ships[wOwn].wear}`);
  const sw2 = toFightSetup(gWear, { seed: 309, mode: 'duel', foes: [wFoe] });
  assert.ok(sw2.ok);
  assert.ok(Math.abs(sw2.ships[0].hull / hullMax - 0.5) < 0.01, `expected fight 2 hull ~50%, got ${sw2.ships[0].hull / hullMax}`);
});

test('sandbox-world: conservation, determinism, and mid-fight save/load match exactly', () => {
  const runOnce = (seed, withSaveLoad) => {
    const cap = makeCaptain(0);
    const m = startMission(cap, seed);
    m.state.cargo = { food: 5000, fuel: 15000, nevenite: 200, missiles: BRIDGE.heavyMissileKg * 8, slugs: 4000 };
    m.state.standing = { exu: 15, cng: -25 };

    let g = create({ seed });
    assert.ok(toWorld(g, m).ok);
    const foe = pickOrPlaceHostileFoe(g, g.w.me.ship);
    stockShip(g, foe, { fuel: 8000, nevenite: 100, missiles: BRIDGE.heavyMissileKg * 6, slugs: 4000 });
    assert.ok(g.balance() < 1e-12);

    if (withSaveLoad) g = open(g.save());
    let setup = toFightSetup(g, { seed: seed + 17, mode: 'pass', foes: [foe] });
    assert.ok(setup.ok, setup.reason);
    if (withSaveLoad) {
      // Save and reopen WHILE w.fight is open, rebuild setup, and finish deterministically.
      g = open(g.save());
      setup = toFightSetup(g, { seed: seed + 17, mode: 'pass' });
      assert.ok(setup.ok, setup.reason);
    }
    const goodsTracked = ['fuel', 'missiles', 'slugs', 'nevenite'];
    const sumBefore = {};
    for (const k of goodsTracked) {
      sumBefore[k] = setup.shipIds.reduce((n, id) => n + (g.w.ships[id].hold[k] || 0), 0);
    }
    const b = runPassFight(setup.createFight());
    const out = fromFightResult(g, b, setup);
    assert.ok(out.ok);
    assert.equal(out.overdrawn.missiles, 0);
    assert.equal(out.overdrawn.slugs, 0);
    assert.equal(out.overdrawn.nevenite, 0);
    for (const k of goodsTracked) {
      const sumAfter = setup.shipIds.reduce((n, id) => n + (g.w.ships[id]?.hold[k] || 0), 0);
      assert.ok(Math.abs((sumBefore[k] - out.used[k]) - sumAfter) < 1e-6, `direct hold conservation mismatch for ${k}`);
    }
    assert.ok(g.balance() < 1e-12, `balance after Pass fight: ${g.balance()}`);

    const d1 = advanceWorld(g, 15);
    assert.equal(d1, 15);
    if (withSaveLoad) g = open(g.save());
    const d2 = advanceWorld(g, 15);
    assert.equal(d2, 15);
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

test('sandbox-world: live Pass fight enforces exact 1-shot slug stock within a single turn', () => {
  const g = create({ seed: 311 });
  const m = startMission(makeCaptain(0), 311);
  m.state.cargo = { food: 2000, fuel: 8000, nevenite: BRIDGE.nevenitePerFoldKg, missiles: BRIDGE.heavyMissileKg * 4, slugs: BRIDGE.slugKgPerShot };
  assert.ok(toWorld(g, m).ok);
  const ownId = g.w.me.ship;
  const foeId = pickOrPlaceHostileFoe(g, ownId);
  stockShip(g, foeId, { fuel: 8000 });
  const sOpen = toFightSetup(g, { seed: 312, mode: 'pass', foes: [foeId] });
  assert.ok(sOpen.ok);
  // Trim any supply-system slug top-up to exact 1 shot.
  const xg = g.x('core');
  if ((g.w.ships[ownId].hold.slugs || 0) > BRIDGE.slugKgPerShot) {
    xg.use(ownId, 'slugs', g.w.ships[ownId].hold.slugs - BRIDGE.slugKgPerShot, 'trim');
  }
  const sTrim = toFightSetup(g, { seed: 312, mode: 'pass' });
  assert.ok(sTrim.ok);
  const battle = sTrim.createFight();
  const slugSpec = battle.s[0].mods.find((q) => q.kind === 'slug');
  assert.ok(slugSpec, 'slug module retained for Pass firing test');
  // Initialize flight plan so Pass.shoot can read distance, then fire twice directly: first succeeds, second is blocked.
  battle.flight = battle.plan(advise(battle, { skill: 0.7 }), false);
  const shot1 = battle.shoot(0, { id: slugSpec.id, kind: 'slug', arc: 60, to: 1 }, 5, 0.5, 0);
  const shot2 = battle.shoot(0, { id: slugSpec.id, kind: 'slug', arc: 60, to: 1 }, 5, 0.6, 1);
  assert.ok(shot1 !== null, 'first slug shot within budget should succeed');
  assert.equal(shot2, null, 'second slug shot past 1-shot budget must be blocked');
  runPassFight(battle);
  const fired = battle.log.filter((e) => e.k === 0 && e.kind === 'launch' && e.what === 'slug').length;
  assert.equal(fired, 1, `expected exactly 1 slug shot, fired ${fired}`);
  const fr = fromFightResult(g, battle, sTrim);
  assert.ok(fr.ok);
  assert.equal(fr.overdrawn.slugs, 0);
  assert.equal(fr.overdrawn.missiles, 0);
  assert.equal(fr.overdrawn.nevenite, 0);
  assert.equal(fr.overdrawn.fuel, 0);
});

test('sandbox-world: 200 seeds from new game through full fight into exactly 30 world days', () => {
  let passCount = 0;
  let duelCount = 0;
  let maxBalance = 0;
  const outcomes = new Set();

  for (let i = 1; i <= 200; i++) {
    const cap = makeCaptain(i);
    const m = startMission(cap, 2000 + i);
    m.state.cargo = { food: 6000, fuel: 16000, nevenite: 220, missiles: BRIDGE.heavyMissileKg * 6, slugs: 4000 };
    const g = create({ seed: 2000 + i });
    const tw = toWorld(g, m);
    assert.ok(tw.ok, `seed ${i}: toWorld failed: ${tw.reason}`);

    const foe = pickOrPlaceHostileFoe(g, g.w.me.ship);
    stockShip(g, foe, { fuel: 8000, nevenite: 100, missiles: BRIDGE.heavyMissileKg * 6, slugs: 4000 });
    const mode = i % 5 === 0 ? 'duel' : 'pass';
    const setup = toFightSetup(g, { seed: 5000 + i, mode, foes: [foe] });
    assert.ok(setup.ok, `seed ${i}: toFightSetup failed: ${setup.reason}`);
    const b = mode === 'duel' ? runDuelFight(setup.createFight()) : runPassFight(setup.createFight());
    if (mode === 'duel') duelCount++; else passCount++;

    const fr = fromFightResult(g, b, setup);
    assert.ok(fr.ok, `seed ${i}: fromFightResult failed`);
    assert.equal(g.w.fight, null, `seed ${i}: fight stayed open`);
    assert.equal(fr.overdrawn.missiles, 0, `seed ${i}: missiles overdrawn`);
    assert.equal(fr.overdrawn.slugs, 0, `seed ${i}: slugs overdrawn`);
    assert.equal(fr.overdrawn.nevenite, 0, `seed ${i}: nevenite overdrawn`);
    outcomes.add(fr.how);

    const ranDays = advanceWorld(g, 30);
    assert.equal(ranDays, 30, `seed ${i}: world advanced ${ranDays}/30 days`);
    const bal = g.balance();
    if (bal > maxBalance) maxBalance = bal;
    assert.ok(bal < 1e-6, `seed ${i}: balance drift ${bal}`);
    assertAllFinite(g.w, `seed${i}.w`);
  }

  console.log(`# sandbox-world 200 seeds ok: pass=${passCount}, duel=${duelCount}, outcomes=${[...outcomes].sort().join(',')}, maxBalance=${maxBalance.toExponential(2)}`);
});

test('sandbox-world: live audit probe exercises all 25 SYSTEMS after bridge sync and full fight', () => {
  assert.equal(SYSTEMS.length, 25);
  const g = create({ seed: 777 });
  const m = startMission(makeCaptain(0), 777);
  m.state.cargo = { food: 6000, fuel: 16000, nevenite: 250, missiles: BRIDGE.heavyMissileKg * 6, slugs: 4000 };
  assert.ok(toWorld(g, m).ok);
  const foe = pickOrPlaceHostileFoe(g, g.w.me.ship);
  stockShip(g, foe, { fuel: 8000, nevenite: 100, missiles: BRIDGE.heavyMissileKg * 6, slugs: 4000 });
  const setup = toFightSetup(g, { seed: 778, mode: 'pass', foes: [foe] });
  assert.ok(setup.ok);
  const b = runPassFight(setup.createFight());
  assert.ok(fromFightResult(g, b, setup).ok);
  assert.equal(advanceWorld(g, 30), 30);

  const v = g.view();
  for (const s of SYSTEMS) {
    assert.ok(s.id in g.w.sys, `missing w.sys.${s.id}`);
    if (s.view) {
      assert.ok(s.id in v, `missing view.${s.id}`);
    }
  }
  assert.ok(g.balance() < 1e-6);
});

test('sandbox-world: R8 partial patch preservation, malformed inputs, setup rollback, and mid-fight saveFight/loadFight', () => {
  // (a) Credits-only patch on a non-exu player with a real captain and refitted ship preserves everything else.
  const g = create({ seed: 801 });
  const m = startMission(makeCaptain(0), 801);
  m.state.faction = 'spc';
  m.state.cargo = { food: 3000, fuel: 9000 };
  assert.ok(toWorld(g, m).ok);
  const shipId0 = g.w.me.ship;
  const origCap = Object.values(g.w.people).find((p) => p.own === 'me' && p.sandboxRole === 'captain');
  assert.ok(origCap);
  const capSnap0 = JSON.stringify(origCap);
  const prevShip = g.w.ships[shipId0];
  const shipMods0 = ['refit-sensor'];
  const refitId = g.x('core').ship({
    hull: prevShip.hull,
    own: 'me',
    at: prevShip.at,
    crew: prevShip.crew,
    mods: shipMods0,
    name: prevShip.name,
  });
  assert.ok(refitId);
  assert.ok(g.x('core').set('me', { ship: refitId }));
  assert.ok(g.x('core').scrap(shipId0));
  g.drain();
  const shipBefore = JSON.stringify(g.w.ships[refitId]);
  const rCred = toWorld(g, { credits: 100 });
  assert.ok(rCred.ok, rCred.reason);
  assert.equal(g.w.money.me, 100);
  assert.equal(g.w.me.faction, 'spc', 'credits-only patch overwrote non-exu faction');
  assert.equal(g.w.me.ship, refitId, 'credits-only patch replaced player ship');
  assert.equal(JSON.stringify(g.w.ships[refitId]), shipBefore, 'credits-only patch modified player ship');
  const capAfter = Object.values(g.w.people).find((p) => p.own === 'me' && p.sandboxRole === 'captain');
  assert.equal(JSON.stringify(capAfter), capSnap0, 'credits-only patch overwrote captain');

  // (b) Re-syncing ship object omitting mods (and hull/name) after a world refit preserves refitted mods and ship ID.
  const rMods = toWorld(g, { ship: { people: g.w.ships[refitId].crew } });
  assert.ok(rMods.ok, rMods.reason);
  assert.equal(g.w.me.ship, refitId, 'omitted mods/hull/name replaced refitted ship');
  assert.deepEqual(g.w.ships[refitId].mods, shipMods0, 'omitted mods cleared refitted modules');
  assert.equal(g.w.me.faction, 'spc', 'omitted faction overwrote non-exu faction');

  // (b2) Partial { ship: { people } } on an un-refitted reused ship preserves id, model, and tonnes metadata.
  const gKeep = create({ seed: 804 });
  const mKeep = startMission(makeCaptain(0), 804);
  mKeep.state.cargo = { food: 1000, fuel: 5000 };
  assert.ok(toWorld(gKeep, mKeep).ok);
  const shipMetaBefore = fromWorld(gKeep).ship;
  assert.ok(shipMetaBefore.id && shipMetaBefore.tonnes);
  assert.ok(toWorld(gKeep, { ship: { people: Math.max(1, shipMetaBefore.people - 1) } }).ok);
  const shipMetaAfter = fromWorld(gKeep).ship;
  assert.equal(shipMetaAfter.id, shipMetaBefore.id, 'partial ship update lost ship id metadata');
  assert.deepEqual(shipMetaAfter.model, shipMetaBefore.model, 'partial ship update lost ship model metadata');
  assert.equal(shipMetaAfter.tonnes, shipMetaBefore.tonnes, 'partial ship update lost ship tonnes metadata');

  // (c) Malformed inputs return { ok: false } without throwing or mutating world state.
  const beforeBad = g.save();
  for (const bad of [null, undefined, 42, 'bad', [], { crew: [null] }, { crew: [123] }]) {
    const rb = toWorld(g, bad);
    assert.equal(rb.ok, false, `expected failure for malformed input ${JSON.stringify(bad)}`);
  }
  assert.equal(g.save(), beforeBad, 'malformed toWorld input mutated world');

  // (d) Throw during sheet construction after opening w.fight rolls back w.fight and game.save() byte-for-byte.
  const gRb = create({ seed: 802 });
  const mRb = startMission(makeCaptain(0), 802);
  mRb.state.cargo = { food: 1000, fuel: 5000 };
  assert.ok(toWorld(gRb, mRb).ok);
  const foeRb = pickOrPlaceHostileFoe(gRb, gRb.w.me.ship);
  const beforeRb = gRb.save();
  const origAsk = gRb.ask;
  gRb.ask = (...args) => {
    if (args[0] === 'crew' && args[1] === 'lead') throw new Error('injected sheet failure');
    return origAsk.apply(gRb, args);
  };
  try {
    const failSetup = toFightSetup(gRb, { seed: 803, mode: 'duel', foes: [foeRb] });
    assert.equal(failSetup.ok, false);
    assert.equal(gRb.w.fight, null, 'toFightSetup left w.fight open after throw');
    assert.equal(gRb.save(), beforeRb, 'toFightSetup did not roll back byte-for-byte after throw');
  } finally {
    gRb.ask = origAsk;
  }

  // (e) Real mid-fight saveFight/loadFight + open(g.save()) matches uninterrupted runs identically in both Pass and Duel.
  assert.throws(() => saveFight({}, { mode: 'pass' }), /createFight/);
  assert.throws(() => saveFight({ _rollWrapped: true }, { mode: 'other' }), /mode/);
  const baseSaved = { v: 1, mode: 'pass', rolls: 0, setup: { ships: [{}], shipIds: ['a'], baseline: [{}] }, state: { seed: 1, s: [{}] } };
  assert.equal(loadFight('not-json').ok, false);
  assert.equal(loadFight({ v: 99, mode: 'pass', setup: {}, state: {} }).ok, false);
  assert.equal(loadFight({ ...baseSaved, mode: 'other' }).ok, false);
  assert.equal(loadFight({ ...baseSaved, rolls: -1 }).ok, false);
  assert.equal(loadFight({ ...baseSaved, rolls: NaN }).ok, false);
  assert.equal(loadFight({ ...baseSaved, rolls: 1.5 }).ok, false);
  assert.equal(loadFight({ ...baseSaved, rolls: 1_000_001 }).ok, false);
  assert.equal(loadFight({ ...baseSaved, state: { seed: 1, s: [] } }).ok, false);
  assert.equal(loadFight({ ...baseSaved, state: { seed: 1, s: [{}], mid: true } }).ok, false);

  const runMidSave = (mode, seed, saveAfterTurns) => {
    const cap = makeCaptain(0);
    const ms = startMission(cap, seed);
    ms.state.cargo = { food: 4000, fuel: 14000, nevenite: 200, missiles: BRIDGE.heavyMissileKg * 8, slugs: 4000 };
    ms.state.standing = { exu: 15, cng: -25 };

    let gs = create({ seed });
    assert.ok(toWorld(gs, ms).ok);
    const foe = pickOrPlaceHostileFoe(gs, gs.w.me.ship);
    stockShip(gs, foe, { fuel: 8000, nevenite: 100, missiles: BRIDGE.heavyMissileKg * 6, slugs: 4000 });
    let setup = toFightSetup(gs, { seed: seed + 19, mode, foes: [foe] });
    assert.ok(setup.ok, setup.reason);
    let battle = setup.createFight();

    const stepTurn = (b) => {
      if (mode === 'duel') b.turn([duelMind(b, 0), duelMind(b, 1)]);
      else b.run(advise(b, { skill: 0.7 }), { mine: () => 0.75, save: () => 0.65 });
    };

    for (let t = 0; t < saveAfterTurns && !battle.over; t++) stepTurn(battle);
    if (saveAfterTurns > 0) {
      const savedFight = saveFight(battle, setup);
      const savedWorld = gs.save();
      gs = open(savedWorld);
      const loaded = loadFight(savedFight);
      assert.ok(loaded.ok, loaded.reason);
      battle = loaded.battle;
      setup = loaded.setup;
      assert.equal(battle.turns, saveAfterTurns, `${mode}: resumed fight did not keep turn count`);
    }

    if (mode === 'duel') runDuelFight(battle);
    else runPassFight(battle);

    const fr = fromFightResult(gs, battle, setup);
    assert.ok(fr.ok, fr.reason);
    assert.ok(gs.balance() < 1e-12);
    const view = fromWorld(gs);
    const openSave = open(gs.save()).save();
    assert.equal(advanceWorld(gs, 5), 5, `${mode}: failed to advance 5 days after fight`);
    return { log: battle.log, over: battle.over, result: fr, openSave, after5Save: gs.save(), view };
  };

  const stripDeadSupplyShips = (saveStr) => {
    const o = JSON.parse(saveStr);
    if (o?.sys?.supply?.ships) {
      for (const k of Object.keys(o.sys.supply.ships)) {
        if (!o.ships?.[k]) delete o.sys.supply.ships[k];
      }
    }
    return JSON.stringify(o);
  };

  for (const [mode, seed] of [['pass', 811], ['duel', 822]]) {
    const clean1 = runMidSave(mode, seed, 0);
    const clean2 = runMidSave(mode, seed, 0);
    const resumed = runMidSave(mode, seed, 2);
    assert.deepEqual(clean1.over, clean2.over, `${mode} non-deterministic over`);
    assert.deepEqual(clean1.log, clean2.log, `${mode} non-deterministic log`);
    assert.equal(clean1.openSave, clean2.openSave, `${mode} non-deterministic world openSave`);
    assert.equal(clean1.after5Save, clean2.after5Save, `${mode} non-deterministic world after5Save`);
    assert.deepEqual(resumed.over, clean1.over, `${mode} resumed over diverged`);
    // JSON serialization drops optional undefined id/gun keys from pre-save Duel log entries.
    assert.deepEqual(resumed.log, JSON.parse(JSON.stringify(clean1.log)), `${mode} resumed log diverged`);
    assert.deepEqual(resumed.result, clean1.result, `${mode} resumed result diverged`);
    // open() runs join-supply repair() on the scrapped starter ship key when loading mid-fight; after 5 days both match byte-for-byte.
    assert.equal(stripDeadSupplyShips(resumed.openSave), stripDeadSupplyShips(clean1.openSave), `${mode} resumed world openSave diverged`);
    assert.equal(resumed.after5Save, clean1.after5Save, `${mode} resumed world after5Save diverged`);
    assert.deepEqual(resumed.view, clean1.view, `${mode} resumed view diverged`);
  }

  // Also test Pass mid-turn save/load (after engage + 10 ticks, matching uninterrupted engage + tick identically).
  const runPassMidTurn = (withSave) => {
    const gm = create({ seed: 833 });
    const mm = startMission(makeCaptain(0), 833);
    mm.state.cargo = { food: 4000, fuel: 14000, nevenite: 200, missiles: BRIDGE.heavyMissileKg * 8, slugs: 4000 };
    assert.ok(toWorld(gm, mm).ok);
    const foe = pickOrPlaceHostileFoe(gm, gm.w.me.ship);
    stockShip(gm, foe, { fuel: 8000, nevenite: 100, missiles: BRIDGE.heavyMissileKg * 6, slugs: 4000 });
    const st = toFightSetup(gm, { seed: 852, mode: 'pass', foes: [foe] });
    assert.ok(st.ok, st.reason);
    let b = st.createFight();
    b.engage(advise(b, { skill: 0.7 }));
    for (let sec = 0; sec < 10 && b.tick(); sec++);
    if (withSave) {
      const loaded = loadFight(saveFight(b, st));
      assert.ok(loaded.ok, loaded.reason);
      b = loaded.battle;
    }
    while (b.tick());
    return { t: b.t, sec: b.sec, mid: b.mid, log: b.log, s: b.s, will: b.will };
  };
  assert.deepEqual(runPassMidTurn(true), runPassMidTurn(false), 'pass mid-turn save/load diverged');
});

