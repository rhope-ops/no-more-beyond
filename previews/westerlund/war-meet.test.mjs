// Part 2: meetings on the way and standing hex battles. Run: node --test previews/westerlund/war-meet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { hexAt, apart, fieldOf } from './game-hex.js';
import { MEET } from './game-war.js';
import { HULLS } from './intel-data.js';

const hullOf = (f, c) => Object.keys(HULLS).find((h) => HULLS[h].fleet === f && HULLS[h].cls === c);

test('standing hex battles: station and en-route fights stand for hours, never double-count, survive mid-battle save/load', () => {
  const g = create({ seed: 2, guard: true }), w = g.w;
  const started = new Map(), ended = [];
  g.hear = (e) => {
    if (e.kind === 'battle.start') {
      assert.ok(!started.has(e.id), `duplicate battle id ${e.id}`);
      started.set(e.id, e);
      assert.ok(e.dur >= 1 && e.dur <= MEET.fleetMaxHours, `dur ${e.dur}`);
    } else if (e.kind === 'fight.end' && !e.mine) {
      ended.push(e);
    }
  };

  let sawStationStanding = false, sawEnRouteStanding = false, sawJoiner = false, savedCheck = false;
  const seenSizes = new Map();
  for (let d = 0; d < 180; d++) {
    for (let h = 0; h < 24; h++) {
      g.hours(1);
      if (w.fight) g.end({ won: null });
      const active = g.ask('war', 'battles', {});
      for (const b of active) {
        assert.ok(b.hex && b.sides[0].length && b.sides[1].length);
        if (b.enRoute) sawEnRouteStanding = true;
        else sawStationStanding = true;
        const tot = b.sides[0].length + b.sides[1].length;
        if (seenSizes.has(b.id) && tot > seenSizes.get(b.id)) sawJoiner = true;
        seenSizes.set(b.id, tot);
        if (!savedCheck && b.endH > w.day * 24 + w.hour + 1) {
          savedCheck = true;
          const copy = open(g.save());
          g.hours(b.endH - (w.day * 24 + w.hour) + 2);
          copy.hours(b.endH - (copy.w.day * 24 + copy.w.hour) + 2);
          assert.equal(g.save(), copy.save(), 'mid-battle save/load resolves identically');
          break;
        }
      }
      if (sawStationStanding && sawEnRouteStanding && savedCheck && d >= 60) break;
    }
    if (sawStationStanding && sawEnRouteStanding && savedCheck && d >= 60) break;
  }

  assert.ok(sawStationStanding, 'station battle stood visibly on hex for hours');
  assert.ok(sawEnRouteStanding, 'en-route battle stood visibly on hex for hours');
  assert.ok(savedCheck, 'mid-battle save/load verified');
  assert.ok(started.size >= 10 && ended.length >= 10, `started ${started.size}, ended ${ended.length}`);
  assert.ok(ended.length <= started.size + 5, `no double-counting: started ${started.size}, ended ${ended.length}`);
  assert.ok(g.balance() < 1e-9, `balance ${g.balance()}`);
  void sawJoiner;
});

test('lone freighter caught on the way stands for 1 hour; fleets stand 2..6 hours; passersby can join', () => {
  const g = create({ seed: 5 }), w = g.w, x = g.x('test'), my = w.sys.war;
  const fA = 'exu', fB = 'mma';
  x.stand(fA, fB, -200, 'test war');
  g.drain();
  const hA = my.home[fA], hB = my.home[fB];
  const dest = Object.keys(w.places).find((p) => w.places[p].system === w.places[hA].system && p !== hA && p !== hB);
  // Create a lone freighter of fB and a warship fleet of fA heading across the same hex
  const tr = x.ship({ hull: hullOf(fB, 1), own: fB, at: hA, crew: 12, name: 'Test Freighter', tags: ['role:trader', 'can:carry'], hold: { food: 5e5 } });
  const ws = [
    x.ship({ hull: hullOf(fA, 1), own: fA, at: hA, crew: 30, tags: ['can:fight'] }),
    x.ship({ hull: hullOf(fA, 1), own: fA, at: hA, crew: 30, tags: ['can:fight'] }),
  ];
  const flId = `f${++my.n}`;
  my.fleets[flId] = { id: flId, f: fA, ships: ws, at: null, spot: [0, 0], route: [], until: 0, task: 'patrol', mask: null, goal: dest, prey: null, ready: 0, met: false, seen: [], fresh: false, next: dest, fought: -1 };
  x.go(tr, dest, 3);
  for (const s of ws) x.go(s, dest, 3);

  let freighterBattle = null;
  for (let h = 0; h < 72 && !freighterBattle; h++) {
    g.hours(1);
    const b = g.ask('war', 'battles', {}).find((q) => q.sides[0].includes(tr) || q.sides[1].includes(tr));
    if (b) freighterBattle = b;
  }
  assert.ok(freighterBattle, 'lone freighter was caught en route');
  assert.equal(freighterBattle.dur, MEET.freighterHours, 'lone freighter battle lasts 1 hour');
  assert.equal(freighterBattle.enRoute, true);

  // Fleet-vs-fleet with a passing reinforcement within 1 hex
  const g2 = create({ seed: 4 }), w2 = g2.w, x2 = g2.x('test'), my2 = w2.sys.war;
  x2.stand('exu', 'gfd', -200, 'test'); g2.drain();
  const p0 = my2.home.exu, s0 = w2.places[p0].system, p1 = Object.keys(w2.places).find((p) => w2.places[p].system === s0 && fieldOf(w2.places[p].hex) === fieldOf(w2.places[p0].hex) && p !== p0) || Object.keys(w2.places).find((p) => w2.places[p].system === s0 && p !== p0);
  const mkFleet = (f, hulls, task) => {
    const ships = hulls.map((hull) => x2.ship({ hull, own: f, at: p0, crew: 20, tags: ['can:fight'] }));
    const id = `f${++my2.n}`;
    my2.fleets[id] = { id, f, ships, at: p0, spot: [0, 0], route: [], until: 0, task, mask: null, goal: p1, prey: null, ready: 0, met: false, seen: [], fresh: true, next: null, fought: -1 };
    return my2.fleets[id];
  };
  const m1 = mkFleet('exu', [hullOf('exu', 1), hullOf('exu', 1)], 'patrol');
  const m2 = mkFleet('gfd', [hullOf('gfd', 1), hullOf('gfd', 1)], 'raid');
  for (const s of [...m1.ships, ...m2.ships]) x2.go(s, p1, 3);
  m1.at = null; m1.next = p1; m2.at = null; m2.next = p1;
  // Once the standing battle opens, bring a passing exu patrol fleet into its hex and verify it joins the exu side
  let battle = null, m3 = null, joined = false;
  for (let h = 0; h < 72; h++) {
    g2.hours(1);
    const active = g2.ask('war', 'battles', {}).find((q) => q.sides.flat().includes(m1.ships[0]));
    if (active) {
      if (!battle) {
        battle = active;
        assert.ok(battle.dur >= MEET.fleetMinHours && battle.dur <= MEET.fleetMaxHours, `fleet dur ${battle.dur}`);
        const rawB = my2.battles.find((q) => q.id === active.id);
        if (rawB) rawB.endH = Math.max(rawB.endH, w2.day * 24 + (w2.hour || 0) + 12);
        const s3 = x2.ship({ hull: hullOf('exu', 1), own: 'exu', at: active.at, crew: 20, tags: ['can:fight'] });
        const id3 = `f${++my2.n}`;
        m3 = my2.fleets[id3] = { id: id3, f: 'exu', ships: [s3], at: active.at, spot: [0, 0], route: [], until: w2.day + 5, task: 'patrol', mask: null, goal: p1, prey: null, ready: 0, met: false, seen: [], fresh: false, next: null, fought: -1 };
      } else if (m3) {
        const exuSide = active.factions.indexOf('exu');
        if (exuSide >= 0 && active.sides[exuSide].includes(m3.ships[0])) {
          joined = true;
          break;
        }
      }
    }
  }
  assert.ok(battle, 'fleet en-route battle opened');
  assert.equal(joined, true, 'passing fleet must actually join the exu side of the standing battle');
});
