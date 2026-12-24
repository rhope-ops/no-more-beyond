// AG-B4 tests: world-in/world-out (gather, escorts, late arrival, adrift aftermath wiring, test 5 in whole game).
// Run: node --test previews/westerlund/melee-world.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { create } from './game-systems.js';
import { fields, grid, content, fieldOf, hexAt } from './game-hex.js';
import { gather, ready, told, fighter } from './play-world.js';
import { aftermath } from './adrift.js';
import { result as arenaResult, share } from './game-arena.js';
import { Melee } from './melee.js';
import { HULLS } from './intel-data.js';

const pickHex = (g, kind = 'quiet') => Object.keys(g.w.systems).flatMap((y) => fields(g.w, y)).flatMap((f) => grid(g.w, f)).find((k) => content(g.w, k).kind === kind) || g.w.places[g.w.me.at].hex;
const pickFoes = (g, n) => Object.keys(g.w.ships).filter((s) => g.w.ships[s].own !== 'me' && g.w.ships[s].state !== 'wreck' && HULLS[g.w.ships[s].hull]).slice(0, n);

test('gather() includes own second ship, hired escort, meeting group, and nearby late friend', () => {
  const g = create({ seed: 5 });
  const w = g.w, me = w.me.ship, at = w.me.at, myHex = hexAt(w, me), myField = fieldOf(myHex);
  const pool = pickFoes(g, 6);
  // Make pool[0] own second ship at same place, pool[1] hired escort beside the player, pool[5] an escort in another hex
  w.ships[pool[0]].own = 'me'; w.ships[pool[0]].at = at;
  w.ships[pool[1]].own = 'me'; w.ships[pool[1]].at = at;
  w.sys.crew.captains[pool[1]] = { do: 'escort', name: 'Escort' };
  const far = Object.keys(w.places).find((p) => hexAt(w, p) !== myHex);
  w.ships[pool[5]].own = 'me'; w.ships[pool[5]].at = far;
  w.sys.crew.captains[pool[5]] = { do: 'escort', name: 'Far escort' };
  // Make pool[2] an extra pirate ship at same place for meeting n=2
  const foe0 = pool[2];
  w.ships[foe0].own = 'pir'; w.ships[foe0].at = at;
  w.ships[pool[3]].own = 'pir'; w.ships[pool[3]].at = at;
  w.sys.me.meet = { ship: foe0, f: 'pir', n: 2, foe: true, at };
  // Make pool[4] a nearby same-faction friend in same field (different hex)
  const otherPlace = Object.keys(w.places).find((p) => p !== at && fieldOf(w.places[p].hex) === myField);
  if (otherPlace) { w.ships[pool[4]].own = w.me.faction; w.ships[pool[4]].at = otherPlace; }

  const out = gather(w, [[me], [foe0]], at);
  assert.ok(out.sides[0].includes(me), 'player included');
  assert.ok(out.sides[0].includes(pool[0]), 'own second ship at same place included');
  assert.ok(out.sides[0].includes(pool[1]), 'hired escort beside the player joins');
  assert.ok(far && !out.sides[0].includes(pool[5]) && !(out.late || []).some((q) => q.id === pool[5]), 'an escort in another hex does not join');
  assert.ok(out.sides[1].includes(foe0) && out.sides[1].includes(pool[3]), 'meeting group joins');
  if (otherPlace) assert.ok(out.late.some((q) => q.id === pool[4] && q.come.turn === 2), 'nearby friend arrives late on turn 2');
});

test('late friendly ship with come:{turn:2} joins Melee on turn 2', () => {
  const g = create({ seed: 9 });
  const foes = pickFoes(g, 2);
  const me = g.w.me.ship;
  const allyShip = { ...fighter(g.w.ships[foes[1]]), name: 'Late Friend', id: 'late-1', come: { turn: 2, at: [-4000, 2000, 0] } };
  const b = new Melee([fighter(g.w.ships[me]), fighter(g.w.ships[foes[0]]), allyShip], {
    teams: [0, 1, 0],
    at: [[0, 0, 0], [12000, 0, 0], [-4000, 2000, 0]],
    seed: 19,
    sims: false,
  });
  assert.equal(b.here().length, 2, 'only 2 ships present before turn 2');
  b.turn([[], [], []]);
  assert.equal(b.here().length, 2, 'late friend still waiting on turn 1');
  const r2 = b.turn([[], [], []]);
  assert.equal(b.here().length, 3, 'late friend arrived on turn 2');
  assert.ok(r2.events.some((e) => e.kind === 'arrive' && e.side === 2), 'arrive event logged');
});

test('test 5 in whole game: 2v2 with ally fleeing and enemy lost updates every ship id accurately', () => {
  const g = create({ seed: 14 });
  const w = g.w, me = w.me.ship, at = w.me.at;
  const pool = pickFoes(g, 3);
  const mate = pool[0], f1 = pool[1], f2 = pool[2];
  w.ships[mate].own = 'me'; w.ships[mate].at = at;
  w.ships[f1].at = at; w.ships[f2].at = at;
  const k = pickHex(g, 'quiet');
  assert.ok(g.x('test').fight({ sides: [[me, mate], [f1, f2]], place: k }));
  const setup = g.setup(fighter);
  const q = ready(setup);
  const b = new Melee(q.all, { seed: setup.seed, at: q.place.at, teams: q.teams, rocks: q.place.rocks, sims: false });
  const was = b.sides.map(share);

  // Hurt player ship slightly, kill 1 crew member on ally mate, let mate flee, lose f1, keep f2 hurt
  const p0 = b.sides[0].P.find((p) => p.ok && p.kind !== 'none' && p.kind !== 'missiles');
  if (p0) p0.hurt = 0.5;
  if (b.sides[1].crew.length) b.sides[1].crew[0].state = 'dead';
  b.beat(b.sides[1], 'leaves', 'Mate jumped away', null);
  b.beat(b.sides[2], 'arms', 'Foe 1 disabled', 0);
  b.beat(b.sides[3], 'breaks off', 'Foe 2 broke off', null);

  // Verify game-fight.js result() first line calls aftermath(b, b.choice || [], { me: 0 })
  const gfSrc = readFileSync(new URL('./game-fight.js', import.meta.url), 'utf8');
  assert.match(gfSrc, /export function result\(b, setup, was\) \{\s*aftermath\(b, b\.choice \|\| \[\], \{ me: 0 \}\);/, 'game-fight result() first line calls aftermath');
  aftermath(b, b.choice || [], { me: 0 });
  const rDirect = arenaResult(b, setup, was);
  assert.ok(b.after, 'adrift aftermath() populated b.after');
  const r = told(b, setup, was, g.systems);
  assert.ok(r.after, 'told() attached aftermath summary');
  assert.deepEqual(r.lost, [f1]);
  assert.ok(r.fled.includes(mate) && r.fled.includes(f2));
  assert.equal(r.dead[mate], 1, 'mate crew loss tracked separately');
  assert.ok(r.hurt[me] > 0, 'player damage tracked separately');
  assert.deepEqual(rDirect.lost, [f1]);

  g.end(r);
  assert.equal(w.fight, null, 'fight cleared in world');
  assert.equal(w.ships[f1].state, 'wreck', 'lost enemy became wreck in world');
  assert.notEqual(w.ships[mate].state, 'wreck', 'fled ally stayed alive in world');
  assert.notEqual(w.ships[me].state, 'wreck', 'winning player stayed alive');
  assert.ok(w.ships[me].wear > 0, 'player ship wear updated');
  assert.equal(w.ships[f2].state, 'fit', 'enemy that broke off stayed alive');
  // Save & load check
  const snap = g.save();
  assert.ok(snap.length > 0 && JSON.parse(snap).ships[f1].state === 'wreck');
});
