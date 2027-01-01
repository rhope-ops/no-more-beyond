// Unit & integration tests for Job 6 (war-play.js, war-view-world.js join/resolve, sandbox game-fight.js).
// Run: node --test previews/westerlund/war-play.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { create, open } from './game-systems.js';
import { HULLS } from './intel-data.js';
import { fighter } from './play-world.js';
import { joinBattle, applyResult } from './war-join.js';
import { world } from './war-view-world.js';
import { Fight } from './lock.js';
import { fleetInfo } from './lock-fleets.js';
import { hullToSpec, buildWarFight, extractWarResult, buildSandboxFight, extractSandboxResult } from './war-play.js';

const HERE = dirname(fileURLToPath(import.meta.url));

test('hullToSpec maps every world hull (all 9 factions, xft, any, yard:small) into a runnable lock.js Fight', () => {
  const all = [...Object.keys(HULLS), 'yard:small'];
  for (const h of all) {
    const own = HULLS[h]?.fleet || 'exu';
    const sp = hullToSpec(h, { own, cls: HULLS[h]?.cls ?? 0, name: `Test ${h}` });
    assert.ok(sp.model && sp.model.length >= 6, `invalid model for ${h}: ${sp.model}`);
    assert.ok(fleetInfo(sp.fleet)?.light?.beam?.length === 3, `missing light profile for ${sp.fleet}`);
    const spMe = hullToSpec(h, { own, cls: HULLS[h]?.cls ?? 0, name: `Me ${h}`, forPlayer: true });
    assert.ok(['small', 'own', 'capital'].includes(spMe.kind), `bad player kind for ${h}: ${spMe.kind}`);
  }
  // Construct and step a Fight with Xenoform + yard:small player ship
  const f = new Fight({
    fight: 2,
    seed: 11,
    fleet: 'exu',
    ship: 'small',
    foe: 'gfd',
    list: [
      ['cruiser', 'Xeno Vessel', { model: 'xftBship2', fleet: 'xft', len: 640, hull: 200, shield: 80, worldId: 'x1' }],
    ],
    how: {
      realGuns: true,
      flies: true,
      few: true,
      ownName: 'Second Shift',
      ownWorldId: 'me1',
      wing: [['watch', 'Allied Frigate', -36, { model: 'spcRrole1', fleet: 'spc', worldId: 'a1', hullShare: 0.7 }]],
    },
  });
  assert.equal(f.me.name, 'Second Shift');
  assert.equal(f.s[1].fleet, 'xft');
  assert.equal(f.s[1].model, 'xftBship2');
  assert.equal(f.s[2].name, 'Allied Frigate');
  assert.ok(f.s[2].hull < f.s[2].full, 'initial hullShare must carry over to ally');
  for (let i = 0; i < 60; i++) f.step(1 / 60, { on: { k: 1, err: 0.1 } });
  assert.ok(Number.isFinite(f.me.hull) && Number.isFinite(f.s[1].hull));
});

test('10+ real standing war battles run through lock.js Fight and return exact losses, captures, damage, and partial exits via war-join.js', () => {
  let played = 0;
  let partialCount = 0;
  let captureCount = 0;
  let lossCount = 0;

  for (let seed = 1; seed <= 5 && played < 12; seed++) {
    const g = create({ seed, guard: true });
    for (let h = 0; h < 140 * 24 && played < 12; h++) {
      g.hour();
      if (g.w.fight) g.end({ won: null });
      const active = g.ask('war', 'battles', {});
      for (const b of active) {
        if (played >= 12) break;
        const snap = joinBattle(g, b.id);
        assert.ok(snap, `joinBattle failed for ${b.id}`);
        const mySide = played % 2;
        const meS = g.w.ships[g.w.me.ship];
        const player = meS && meS.state !== 'wreck' ? { ...meS, id: g.w.me.ship, faction: g.w.me.faction } : null;
        const { config, meta } = buildWarFight(snap, { side: mySide, player });
        const f = new Fight(config);
        // Step real combat briefly
        for (let t = 0; t < 45; t++) f.step(1 / 30, { on: { k: f.cur, err: 0.1 } });

        const mode = played % 4;
        let res;
        if (mode === 0) {
          // Player destroys all active foes
          for (const foe of [...f.foes]) f.ends(foe, 'hull');
          assert.equal(f.over?.won, true);
          res = extractWarResult(f, meta, { partial: false });
          assert.equal(res.won, mySide);
          for (const id of meta.activeFoes) assert.ok(res.lost.includes(id), `expected ${id} in lost`);
          lossCount++;
        } else if (mode === 1) {
          // Player disables first foe for salvage (adrift -> taken) and destroys the rest
          const foes = [...f.foes];
          f.ends(foes[0], 'adrift');
          for (const foe of foes.slice(1)) f.ends(foe, 'hull');
          assert.equal(f.over?.won, true);
          res = extractWarResult(f, meta, { partial: false });
          assert.ok(res.taken.includes(foes[0].worldId), 'adrift foe must become taken');
          captureCount++;
        } else if (mode === 2) {
          // Mid-fight exit (partial: true): one foe damaged/lost, rest decided from that moment
          const foes = [...f.foes];
          if (foes.length > 1) {
            f.ends(foes[0], 'hull');
            foes[1].hull = Math.max(1, foes[1].full * 0.45);
          } else {
            foes[0].hull = Math.max(1, foes[0].full * 0.5);
          }
          res = extractWarResult(f, meta, { partial: true });
          assert.equal(res.partial, true);
          partialCount++;
        } else {
          // Player ship destroyed (defeat)
          f.me.hull = 0;
          f.dead('hull');
          assert.equal(f.over?.won, false);
          res = extractWarResult(f, meta, { partial: false });
          assert.equal(res.won, 1 - mySide);
        }

        // Plain JSON round-trip check
        assert.deepEqual(JSON.parse(JSON.stringify(res)), res);

        const applied = applyResult(g, b.id, res);
        assert.equal(applied.ok, true, `applyResult failed for ${b.id}: ${applied.why}`);
        assert.ok(!g.ask('war', 'battles', {}).some((q) => q.id === b.id), 'resolved battle must leave standing list');
        for (const id of res.lost) {
          assert.equal(g.w.ships[id].state, 'wreck', `ship ${id} should be wreck after battle`);
        }
        for (const id of res.taken) {
          assert.equal(g.w.ships[id].own, snap.factions[mySide], `captured ship ${id} should belong to winner`);
        }
        played++;
      }
    }
    g.days(5);
    if (g.w.fight) g.end({ won: null });
    assert.ok(g.balance() < 1e-9, `seed ${seed} conservation drift ${g.balance()}`);
  }

  assert.equal(played, 12);
  assert.ok(lossCount >= 3 && captureCount >= 3 && partialCount >= 3);
});

test('war-view-world worker checkpoints rewind accurately past prefetched days, join, cancel, and resolve', () => {
  const run = world();
  const boot = run({ seed: 7, skip: 5, system: 'y1', all: true });
  const days = [boot.pack];
  // Prefetch 3 more days ahead so the worker clock is far past day 5
  for (let i = 0; i < 3; i++) days.push(run({}).pack);

  // Find a standing battle in an earlier prefetched day
  let found = null;
  for (const pack of days.slice(0, 3)) {
    for (const h of pack.hours) {
      if (h.traffic.battles.length) {
        found = { day: h.day, hour: h.hour, battle: h.traffic.battles[0] };
        break;
      }
    }
    if (found) break;
  }
  assert.ok(found, 'expected a standing battle in y1 days 5..7');

  // Rewind to that exact hour and join
  const j1 = run({ cmd: 'join', battleId: found.battle.id, day: found.day, hour: found.hour });
  assert.equal(j1.ok, true, j1.why);
  assert.equal(j1.day, found.day);
  assert.equal(j1.hour, found.hour);
  assert.equal(j1.fight.id, found.battle.id);

  // Cancel restores battle un-joined
  const c1 = run({ cmd: 'cancel', battleId: found.battle.id });
  assert.equal(c1.ok, true);
  assert.ok(c1.pack.hours[0].traffic.battles.some((b) => b.id === found.battle.id), 'cancelled battle should still stand');

  // Re-join and resolve with real lock.js fight
  const j2 = run({ cmd: 'join', battleId: found.battle.id, day: found.day, hour: found.hour });
  assert.equal(j2.ok, true);
  const { config, meta } = buildWarFight(j2.fight, { side: 0, player: j2.player });
  const f = new Fight(config);
  for (const foe of [...f.foes]) f.ends(foe, 'hull');
  const res = extractWarResult(f, meta, { partial: false });
  const r2 = run({
    cmd: 'resolve',
    battleId: found.battle.id,
    res,
    playerWear: res.playerWear,
    battleShipIds: meta.allBattleIds,
  });
  assert.equal(r2.ok, true, r2.why);
  assert.ok(r2.balance < 1e-9, `conservation drift ${r2.balance}`);
  assert.ok(!r2.pack.hours[0].traffic.battles.some((b) => b.id === found.battle.id), 'resolved battle must disappear immediately');
  for (const id of meta.activeFoes) {
    assert.equal(r2.shipsAfter[id]?.state, 'wreck', `foe ${id} must be wreck in world`);
  }
});

test('sandbox fights use ag/combat (no show-field.js), apply losses/damage/flee cleanly, and old saves open', () => {
  const gfSrc = readFileSync(resolve(HERE, 'game-fight.js'), 'utf8');
  assert.ok(!gfSrc.includes('show-field.js'), 'game-fight.js must not import show-field.js');
  assert.ok(gfSrc.includes('lock-play.js') && gfSrc.includes('war-play.js'));

  // 1. Sandbox win + damage + wreck left in hex + save/load determinism
  const g = create({ seed: 3, guard: true });
  const me = g.w.me.ship;
  const foe = Object.keys(g.w.ships).find((id) => g.w.ships[id].own === 'pir' && g.w.ships[id].state === 'fit');
  assert.ok(me && foe);
  assert.ok(g.x('test').fight({ sides: [[me], [foe]], place: g.w.me.at }));

  // Save in the middle of an open fight (simulating an old save from before Job 6!)
  const midFightSave = g.save();
  const loaded = open(midFightSave);
  assert.deepEqual(loaded.w.fight, g.w.fight);

  const setup = loaded.setup(fighter);
  const { config, meta } = buildSandboxFight(setup);
  const f = new Fight(config);
  assert.equal(f.me.name, g.w.ships[me].name);
  for (let i = 0; i < 30; i++) f.step(1 / 30, { on: { k: 1, err: 0.1 } });
  // Simulate partial hull damage + engine wound on player, and enemy destroyed
  f.me.hull = Math.max(1, f.me.full * 0.72);
  f.me.hurt.push('engines');
  for (const e of [...f.foes]) f.ends(e, 'hull');
  const res = extractSandboxResult(f, meta, { fled: false });
  assert.deepEqual(JSON.parse(JSON.stringify(res)), res);
  assert.equal(res.won, 0);
  assert.ok(res.lost.includes(foe));
  assert.ok(res.hurt[me] > 0.2);

  loaded.end(res);
  assert.equal(loaded.w.fight, null);
  assert.equal(loaded.w.ships[foe].state, 'wreck');
  assert.ok(loaded.w.ships[me].wear > 0.2);
  assert.ok(loaded.balance() < 1e-9);

  // Save after fight and reload deterministically
  const afterSave = loaded.save();
  const reloaded = open(afterSave);
  reloaded.days(5);
  loaded.days(5);
  assert.equal(reloaded.save(), loaded.save());

  // 2. Sandbox mid-fight break-off (flee)
  const g2 = create({ seed: 4, guard: true });
  const me2 = g2.w.me.ship;
  const foe2 = Object.keys(g2.w.ships).find((id) => g2.w.ships[id].own === 'pir' && g2.w.ships[id].state === 'fit');
  assert.ok(g2.x('test').fight({ sides: [[me2], [foe2]], place: g2.w.me.at }));
  const s2 = g2.setup(fighter);
  const { config: c2, meta: m2 } = buildSandboxFight(s2);
  const f2 = new Fight(c2);
  const fleeRes = extractSandboxResult(f2, m2, { fled: true });
  assert.equal(fleeRes.won, 1);
  assert.ok(fleeRes.fled.includes(me2));
  g2.end(fleeRes);
  assert.equal(g2.w.ships[me2].state, 'fit');
  assert.ok(g2.balance() < 1e-9);
});

test('code-review R1 locks: flee ignored after over/death, playerLost wrecks player ship, no fake damaged indices', () => {
  // 1. Sandbox flee=true ignored when fight.over is set or player hull <= 0
  const g = create({ seed: 6, guard: true });
  const me = g.w.me.ship;
  const foe = Object.keys(g.w.ships).find((id) => g.w.ships[id].own === 'pir' && g.w.ships[id].state === 'fit');
  assert.ok(g.x('test').fight({ sides: [[me], [foe]], place: g.w.me.at }));
  const setup = g.setup(fighter);
  const { config, meta } = buildSandboxFight(setup);

  const fDead = new Fight(config);
  fDead.me.hull = 0;
  fDead.dead('hull');
  const rDead = extractSandboxResult(fDead, meta, { fled: true });
  assert.ok(rDead.lost.includes(me), 'destroyed ship must stay lost even when fled:true');
  assert.ok(!rDead.fled.includes(me));
  assert.equal(rDead.won, 1);

  const fWon = new Fight(config);
  for (const e of [...fWon.foes]) fWon.ends(e, 'hull');
  const rWon = extractSandboxResult(fWon, meta, { fled: true });
  assert.equal(rWon.won, 0, 'won fight must stay won even when fled:true');
  assert.ok(!rWon.fled.includes(me));

  // 2. playerLost wrecks player ship in war-view-world.js when player is outside b.sides
  const run = world();
  const boot = run({ seed: 7, skip: 5, system: 'y1', all: true });
  let found = null;
  for (let i = 0; i < 6 && !found; i++) {
    const pack = i === 0 ? boot.pack : run({}).pack;
    for (const h of pack.hours) {
      if (h.traffic.battles.length) {
        found = { day: h.day, hour: h.hour, battle: h.traffic.battles[0] };
        break;
      }
    }
  }
  assert.ok(found, 'expected a standing battle');
  const j = run({ cmd: 'join', battleId: found.battle.id, day: found.day, hour: found.hour });
  assert.equal(j.ok, true);
  assert.ok(j.player?.id, 'expected living player ship');
  const { config: wc, meta: wm } = buildWarFight(j.fight, { side: 0, player: j.player });
  const wf = new Fight(wc);
  wf.me.hurt.push('engines');
  wf.s[1].hurt.push('guns');
  wf.me.hull = 0;
  wf.dead('hull');
  const wr = extractWarResult(wf, wm, { partial: false });
  assert.equal(wr.playerLost, true);
  // Without partsById, damaged must NOT fabricate fake part index 0
  assert.deepEqual(wr.damaged, {});
  const res = run({ cmd: 'resolve', battleId: found.battle.id, res: wr, playerWear: wr.playerWear, playerLost: wr.playerLost, battleShipIds: wm.allBattleIds });
  assert.equal(res.ok, true, res.why);
  assert.equal(res.player, null, 'lost player ship must no longer be returned as active');
  assert.equal(res.shipsAfter[j.player.id]?.state, 'wreck', 'player ship must be wreck after playerLost');
  assert.ok(res.balance < 1e-9);
});

test('code-review R2 locks: fitted parts affect Fight config and setup.late ships stay absent at t=0', () => {
  const g = create({ seed: 5, guard: true });
  const me = g.w.me.ship;
  const foe = Object.keys(g.w.ships).find((id) => g.w.ships[id].own === 'pir' && g.w.ships[id].state === 'fit');
  assert.ok(g.x('test').fight({ sides: [[me], [foe]], place: g.w.me.at }));
  const baseSetup = g.setup(fighter);

  // Light stripped fitting (no shield, damaged drive) vs heavy upgraded fitting (shield2, armor, sensor2, drive3)
  const lightSetup = structuredClone(baseSetup);
  lightSetup.sides[0][0].ship.parts = [
    { kind: 'drive', part: 'drive1', share: 0.5 },
    { kind: 'gun', part: 'laser', share: 1 },
  ];
  const heavySetup = structuredClone(baseSetup);
  heavySetup.sides[0][0].ship.parts = [
    { kind: 'drive', part: 'drive3', share: 1 },
    { kind: 'sensor', part: 'sensor2', share: 1 },
    { kind: 'shield', part: 'shield2', share: 1 },
    { kind: 'armor', part: 'armor2', share: 1 },
    { kind: 'armor', part: 'armor2', share: 1 },
    { kind: 'gun', part: 'rail1', share: 1 },
    { kind: 'gun', part: 'laser1', share: 1 },
  ];
  const { config: cLight } = buildSandboxFight(lightSetup);
  const { config: cHeavy } = buildSandboxFight(heavySetup);
  assert.ok(cHeavy.how.ownHull > cLight.how.ownHull, 'heavier fitting must increase hull');
  assert.ok(cHeavy.how.ownShield > cLight.how.ownShield, 'shield fitting must increase shield');
  assert.equal(cLight.how.torn, 'engines', 'damaged drive must carry over as torn engines');
  assert.equal(cHeavy.sensors, 'good');
  assert.equal(cHeavy.jets, 'many');

  // Reinforcements in setup.late stay out of active battle list and are reported in meta.absent
  const lateSetup = structuredClone(baseSetup);
  lateSetup.late = [{ id: 'late-foe-1', team: 1, come: { turn: 2 }, ship: structuredClone(baseSetup.sides[1][0].ship) }];
  const { config: cLate, meta: mLate } = buildSandboxFight(lateSetup);
  assert.equal(cLate.list.length, baseSetup.sides[1].length, 'late reinforcement must not enter at t=0');
  assert.ok(mLate.absent.includes('late-foe-1'), 'late reinforcement must be reported in absent');
});


