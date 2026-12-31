// Tests for Part 5 (war-join.js): plain-data export of standing hex battles,
// playing 20 real battles through fleet-fight.js and handing results back,
// and mid-fight player exit resolved from that moment's state.
// Run: node --test previews/westerlund/war-join.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { create, open } from './game-systems.js';
import { exportFight, joinBattle, applyResult } from './war-join.js';
import { RULES_2 } from './fleet-rules.js';
import { fight as fleetFight, standardShipData } from './fleet-fight.js';
import { SHIPS } from './gun-list.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const BY_HULL = Object.fromEntries(SHIPS.map((s) => [s.id, s]));
const CLS_NAME = ['Corvette', 'Frigate', 'Cruiser', 'Sovereign'];

function toFleetShip(s) {
  const raw = BY_HULL[s.hull];
  if (raw) return { rawData: raw };
  return { rawData: standardShipData(CLS_NAME[s.cls] || 'Frigate', { fleet: s.own }) };
}

function playWithFleetFight(data, seed) {
  const side0 = data.sides[0].map(toFleetShip);
  const side1 = data.sides[1].map(toFleetShip);
  const out = fleetFight(side0, side1, {
    rules: RULES_2,
    seed,
    recordPositions: true,
    maxSeconds: 600,
  });
  const lost = [];
  const hurt = {};
  const fled = [];
  for (let k = 0; k < 2; k++) {
    const pos = out.sides[k].positions || [];
    const hullLeft = out.sides[k].hullLeft;
    data.sides[k].forEach((ship, i) => {
      const p = pos[i];
      if (p && !p.alive) {
        lost.push(ship.id);
      } else {
        const extraWear = Math.max(0, Math.min(.7, (1 - hullLeft) * .6));
        if (extraWear > .01) hurt[ship.id] = Number(extraWear.toFixed(3));
        if (out.winner != null && out.winner !== k) fled.push(ship.id);
      }
    });
  }
  return { won: out.winner, lost, hurt, fled, taken: [] };
}

test('war-join.js is pure plain-data and loads no fight page or fleet-fight.js', () => {
  const src = readFileSync(resolve(HERE, 'war-join.js'), 'utf8');
  for (const bad of ['battle.js', 'game-fight.js', 'big.html', 'big-page.js', 'fleet-fight.js', 'gun-list.js']) {
    assert.ok(!src.includes(bad), `war-join.js must not reference ${bad}`);
  }
});

test('play 20 real standing hex battles with fleet-fight.js and hand plain-data results back to the war', () => {
  let played = 0;
  let enRouteCount = 0;
  let stationCount = 0;

  for (let seed = 1; seed <= 6 && played < 20; seed++) {
    const g = create({ seed, guard: true });
    for (let h = 0; h < 200 * 24 && played < 20; h++) {
      g.hour();
      if (g.w.fight) g.end({ won: null });
      const active = g.ask('war', 'battles', {});
      for (const b of active) {
        if (played >= 20) break;
        const snap = joinBattle(g, b.id);
        assert.ok(snap, `joinBattle returned null for ${b.id}`);
        // Must be 100% plain JSON-serializable data
        const roundTrip = JSON.parse(JSON.stringify(snap));
        assert.deepEqual(roundTrip, snap);
        assert.equal(snap.sides.length, 2);
        assert.ok(snap.sides[0].length > 0 && snap.sides[1].length > 0);
        assert.ok(snap.field && typeof snap.field.hex === 'string' && Array.isArray(snap.field.point));
        for (const side of snap.sides) {
          for (const ship of side) {
            assert.ok(typeof ship.id === 'string' && typeof ship.hull === 'string');
            assert.ok(Array.isArray(ship.modules) && Array.isArray(ship.damaged) && Array.isArray(ship.place));
            assert.ok(Number.isFinite(ship.crew) && Number.isFinite(ship.wear) && Number.isFinite(ship.heading));
          }
        }

        // Play the fight in fleet-fight.js and hand plain result back
        const res = playWithFleetFight(snap, seed * 1000 + played + 1);
        const applied = applyResult(g, b.id, res);
        assert.equal(applied.ok, true, `applyResult failed for ${b.id}: ${applied.why}`);
        assert.ok(!g.ask('war', 'battles', {}).some((q) => q.id === b.id), 'resolved battle must leave standing list');
        if (snap.enRoute) enRouteCount++; else stationCount++;
        played++;
      }
    }
    // War continues cleanly after joined fights and books remain closed
    g.days(10);
    if (g.w.fight) g.end({ won: null });
    assert.ok(g.balance() < 1e-9, `seed ${seed} balance drift ${g.balance()}`);
  }

  assert.equal(played, 20, `expected 20 played battles, got ${played}`);
  assert.ok(stationCount > 0 || enRouteCount > 0);
});

test('leaving in the middle (partial: true) decides the rest from that moment, and taken/damaged/save-load work', () => {
  const g = create({ seed: 2, guard: true });
  let target = null;
  for (let h = 0; h < 200 * 24 && !target; h++) {
    g.hour();
    if (g.w.fight) g.end({ won: null });
    target = g.ask('war', 'battles', {}).find((b) => b.sides[0].length >= 2 && b.sides[1].length >= 2);
  }
  assert.ok(target, 'expected a multi-ship standing battle');

  // Verify exportFight works read-only and joinBattle pauses auto-resolution across hours
  const ro = exportFight(g.w, target.id);
  assert.ok(ro && ro.id === target.id);
  const snap = joinBattle(g, target.id);
  assert.ok(snap);
  // Step past endH while joined: battle must stay open until applyResult arrives
  for (let k = 0; k < target.dur + 2; k++) {
    g.hour();
    if (g.w.fight) g.end({ won: null });
  }
  assert.ok(g.ask('war', 'battles', {}).some((q) => q.id === target.id), 'joined battle must wait for applyResult');

  // Player leaves in the middle: include player ship on side 0 so join-fight.js records part damage in w.sys.damage.ships
  const myShip = g.w.me.ship;
  const rawBattle = g.w.sys.war.battles.find((q) => q.id === target.id);
  rawBattle.sides[0].push(myShip);
  g.w.ships[myShip].at = target.at;
  const s0a = snap.sides[0][0].id;
  const s1a = snap.sides[1][0].id;
  const s1b = snap.sides[1][1].id;
  const out = applyResult(g, target.id, {
    partial: true,
    lost: [s1a],
    taken: [s1b],
    state: { wear: { [s0a]: .65, [myShip]: .2 } },
    dead: { [s0a]: 3 },
    damaged: { [myShip]: [[0, .4]] },
  });
  assert.equal(out.ok, true);
  assert.equal(out.partial, true);
  assert.equal(g.w.ships[s1a].state, 'wreck');
  assert.equal(g.w.ships[s1b].own, snap.factions[0]);
  for (const m of Object.values(g.w.sys.war.fleets)) {
    if (m.f !== snap.factions[0]) assert.ok(!m.ships.includes(s1b), 'captured ship must be removed from old owner fleet');
  }
  assert.ok(g.w.ships[s0a].wear >= .64 || g.w.ships[s0a].state === 'wreck');
  if (g.w.ships[myShip].state !== 'wreck') {
    const rec = g.w.sys.damage?.ships?.[myShip];
    assert.ok(rec && Array.isArray(rec.parts) && rec.parts.some(([i, h]) => i === 0 && h >= .4), `expected part 0 damage recorded in w.sys.damage.ships[${myShip}], got ${JSON.stringify(rec)}`);
  }
  assert.ok(!g.ask('war', 'battles', {}).some((q) => q.id === target.id));

  // Save/load determinism after partial exit
  const h = open(g.save());
  g.days(10);
  h.days(10);
  assert.equal(g.save(), h.save());
  assert.ok(g.balance() < 1e-9);
});
