// G7: great.join opens a playable fight at the campaign battle and shifts odds by at most 0.1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { pair } from './game-core.js';
import { clash } from './game-war.js';

test('G7: the player who joins the host where it stands gets a fight in the campaign battle, and fight.end resolves the remainder', () => {
  const g = create({ seed: 2, guard: true });
  g.days(5);
  const w = g.w, V = w.sys.war, H = V.home, C = w.sys.leaders.C;
  const att = 'exu', def = 'gfd', target = H[def];
  g.x('test').stand(att, def, -100 - (w.standing[pair(att, def)] || 0), 'test');
  const fA = Object.values(V.fleets).find((m) => m.f === att && m.at);
  const fB = Object.values(V.fleets).find((m) => m.f === def && m.at);
  assert.ok(fA && fB);
  fA.at = target; fA.route = []; fA.task = 'campaign'; fA.camp = 'c7'; fA.fresh = true; fA.fought = -1;
  fB.at = target; fB.route = []; fB.task = 'defend'; fB.camp = 'c7'; fB.fresh = true; fB.fought = -1;
  for (const m of [fA, fB]) { m.goal = target; m.until = w.day + 3; }
  for (const s of [...fA.ships, ...fB.ships]) w.ships[s].at = target;
  // the orders of the campaign, as the leaders write them, and stores for the host
  const L = w.sys.leaders, o = { id: 'c7', aim: target, rally: H[att], stage: 'march', sys: 'y1' };
  L.orders[att] = { ...L.orders[att], great: { ...o, role: 'lead', foe: def } };
  L.orders[def] = { ...L.orders[def], great: { ...o, role: 'defend', foe: att, rally: target } };
  for (const [good, kg] of [['nevenite', 1e5], ['supplies', 1e8], ['fuel', 1e8]]) g.x('test').make(H[att], good, kg, 'test');
  C.great = {
    scars: {}, last: {}, lastSys: {}, lastAll: w.day, n: 7, count: 1,
    plans: { y1: { id: 'c7', f: att, foe: def, aim: target, rally: H[att], sys: 'y1', allies: [], stage: 'march', day: w.day, march: w.day, marchDay: w.day, sure: 0.7, seen: ['me'], aimKnown: ['me'], answer: 'defend' } },
  };
  assert.notEqual(w.me.at, target, 'player starts elsewhere');
  const no = g.act('leaders', 'join', { side: att });
  assert.equal(no.ok, false, 'nobody jumps to a host that is far away');
  assert.match(no.why, /host is not here/);
  assert.equal(V.joined, undefined);
  g.x('test').halt(w.me.ship, target); g.drain(); // the ship has flown there
  const jr = g.act('leaders', 'join', { side: att });
  assert.ok(jr.ok, jr.why);
  assert.ok(V.joined, 'war should record great.join');
  const fights = [];
  g.hear = (e) => { if (e.kind === 'fight.end' && !e.mine) fights.push(e); };
  g.days(1);
  assert.ok(w.fight, 'campaign battle should open a playable fight');
  assert.equal(w.fight.why, 'campaign');
  assert.equal(w.fight.place, target);
  assert.equal(w.me.at, target, 'the player ship is where the battle is'); // the flight with the host: great-host.test.mjs
  assert.equal(w.fight.sides[0][0], w.me.ship);
  assert.ok(V.campBattle, 'remainder of campaign battle is queued');
  // End the player fight as a win and verify the main battle resolves cleanly
  g.end({ won: 0, lost: [w.fight.sides[1][0]] });
  assert.equal(V.campBattle, undefined, 'campBattle cleared after resolution');
  assert.ok(g.balance() < 1e-9);
});

test('G7: clash() clamps odds shift to [-0.1, +0.1]', () => {
  const mk = (seed, shift) => {
    const g = create({ seed });
    const w = g.w, x = g.x('test');
    const a = x.ship({ hull: 'exu-P-role1', own: 'exu', at: w.me.at, crew: 4 });
    const b = x.ship({ hull: 'gfd-A-ship1', own: 'gfd', at: w.me.at, crew: 4 });
    return clash(w, [[a], [b]], w.me.at, x, shift).won;
  };
  let wBig = 0, wCap = 0;
  for (let s = 1; s <= 40; s++) {
    if (mk(s, 0.9) === 0) wBig++;
    if (mk(s, 0.1) === 0) wCap++;
  }
  assert.equal(wBig, wCap, 'shift 0.9 must behave identically to capped shift 0.1');
});
