// Part 1: a hex on every step. Run: node --test previews/westerlund/war-way.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

if (!isMainThread) {
  const { create } = await import('./game-systems.js');
  const { hexAt, parse, deep, real, bodyOf } = await import('./game-hex.js');
  const { GROUND } = await import('./game-stars.js');
  const { route, isStep } = await import('./war-way.js');
  let checks = 0, movingChecks = 0, routesChecked = 0, hourlyChecked = 0;
  for (const seed of workerData) {
    const g = create({ seed }), w = g.w;
    const seenRoute = new Set(), prevHex = new Map(), prevTrip = new Map();
    for (let d = 0; d < 365; d++) {
      const stepH = seed <= 2 ? 1 : 4;
      for (let hh = 0; hh < 24; hh += stepH) {
        g.hours(stepH);
        if (w.fight) g.end({ won: null });
        for (const id in w.ships) {
          const S = w.ships[id];
          if (S.state === 'wreck') { prevHex.delete(id); prevTrip.delete(id); continue; }
          const h = hexAt(w, id);
          checks++;
          assert.ok(h && real(w, h), `seed ${seed} day ${w.day} h ${w.hour} ship ${id}: missing/invalid hex ${h}`);
          const P = parse(h);
          if (P.b !== 'o') {
            const B = bodyOf(w, h);
            assert.ok(deep(h) > GROUND[B.class], `seed ${seed} ship ${id} inside body at ${h}`);
          }
          if (S.at == null) {
            movingChecks++;
            const tk = `${S.from}|${S.to}`;
            if (!seenRoute.has(tk)) {
              seenRoute.add(tk);
              const r = route(w, S.from, S.to);
              routesChecked++;
              assert.ok(r.length >= 1);
              for (let i = 0; i < r.length; i++) {
                const Q = parse(r[i]);
                if (Q.b !== 'o') {
                  const B = bodyOf(w, r[i]);
                  assert.ok(deep(r[i]) > GROUND[B.class], `route ${tk} crosses body at ${r[i]}`);
                }
                if (i > 0) assert.ok(isStep(w, r[i - 1], r[i]), `route ${tk} illegal step ${r[i - 1]} -> ${r[i]}`);
              }
            }
            if (stepH === 1) {
              const spanH = Math.max(1, (S.due - S.since) * 24 + (S.h1 || 0) - (S.h0 || 0));
              const r = route(w, S.from, S.to);
              const tripSig = `${S.from}|${S.to}|${S.since}|${S.h0 || 0}`;
              if (r.length - 1 <= spanH && prevTrip.get(id) === tripSig && prevHex.has(id)) {
                hourlyChecked++;
                assert.ok(isStep(w, prevHex.get(id), h), `seed ${seed} ship ${id} hourly jump ${prevHex.get(id)} -> ${h}`);
              }
              prevTrip.set(id, tripSig);
            }
          } else {
            prevTrip.delete(id);
          }
          prevHex.set(id, h);
        }
      }
    }
  }
  parentPort.postMessage({ checks, movingChecks, routesChecked, hourlyChecked });
} else {
  const { create, open } = await import('./game-systems.js');
  const { hexAt, point, parse, deep, real, apart, fieldOf, centre, WIDE } = await import('./game-hex.js');
  const { GROUND, radius } = await import('./game-stars.js');
  const { where, route, isStep, swept } = await import('./war-way.js');

  test('where(): hex, point, heading, next, avoids central body, crosses open space and gates, fleet formation', () => {
    const g = create({ seed: 3 }), w = g.w, x = g.x('test');
    const y1 = w.systems.y1;
    const bigB = Object.keys(y1.bodies).find((b) => y1.bodies[b].class >= 4) || Object.keys(y1.bodies)[0];
    const B = y1.bodies[bigB], f = `y1.${bigB}`, R = radius(B), G = GROUND[B.class];
    const hA = `${f}:${R - 2},0`, hB = `${f}:${-(R - 2)},0`;
    const p = route(w, hA, hB);
    assert.ok(p.length > apart(hA, hB), 'path around central body is longer than straight line through it');
    for (let i = 0; i < p.length; i++) {
      assert.ok(real(w, p[i]), p[i]);
      assert.ok(deep(p[i]) > G, `hex ${p[i]} entered central body (G=${G})`);
      if (i > 0) assert.ok(isStep(w, p[i - 1], p[i]), `bad step ${p[i - 1]} -> ${p[i]}`);
    }

    const fields = Object.keys(y1.bodies).map((b) => `y1.${b}`);
    const pA = Object.keys(w.places).find((id) => fieldOf(w.places[id].hex) === fields[0]);
    const pB = Object.keys(w.places).find((id) => w.places[id].system === 'y1' && fieldOf(w.places[id].hex) !== fields[0]);
    assert.ok(pA && pB);
    const cross = route(w, pA, pB);
    assert.ok(cross.some((k) => parse(k).b === 'o'), 'cross-field route traverses open space');
    for (let i = 1; i < cross.length; i++) assert.ok(isStep(w, cross[i - 1], cross[i]), `cross step ${cross[i - 1]} -> ${cross[i]}`);

    const pY2 = Object.keys(w.places).find((id) => w.places[id].system !== 'y1' && w.places[id].kind !== 'gate');
    assert.ok(pY2);
    const starRoute = route(w, pA, pY2);
    let gateJumps = 0;
    for (let i = 1; i < starRoute.length; i++) {
      assert.ok(isStep(w, starRoute[i - 1], starRoute[i]), `star step ${starRoute[i - 1]} -> ${starRoute[i]}`);
      if (parse(starRoute[i - 1]).y !== parse(starRoute[i]).y) gateJumps++;
    }
    assert.equal(gateJumps, 1, 'exactly one linked gate jump between stars');

    const fl = Object.values(w.sys.war.fleets).find((m) => m.ships.length >= 3 && m.at);
    assert.ok(fl);
    const dest = Object.keys(w.places).find((id) => w.places[id].system === w.places[fl.at].system && id !== fl.at);
    for (const s of fl.ships) assert.ok(x.go(s, dest, 3));
    g.hours(10);
    const locs = fl.ships.map((s) => where(w, s));
    for (let i = 0; i < locs.length; i++) {
      const loc = locs[i];
      assert.ok(loc && real(w, loc.hex));
      assert.equal(hexAt(w, fl.ships[i]), loc.hex);
      assert.deepEqual(point(w, fl.ships[i]), loc.point);
      assert.equal(loc.hex, locs[0].hex, 'fleet stays in one hex');
      assert.equal(loc.fleet, fl.id);
      assert.ok(Number.isFinite(loc.heading));
      assert.ok(loc.next == null || isStep(w, loc.hex, loc.next));
      const c = centre(w, loc.hex);
      const maxD = i === 0 ? WIDE * 0.55 : WIDE * 0.9;
      assert.ok(Math.hypot(loc.point[0] - c[0], loc.point[2] - c[2]) <= maxD, `ship ${i} outside hex ${loc.hex}`);
    }
    const d01 = Math.hypot(locs[0].point[0] - locs[1].point[0], locs[0].point[2] - locs[1].point[2]);
    const d12 = Math.hypot(locs[1].point[0] - locs[2].point[0], locs[1].point[2] - locs[2].point[2]);
    assert.ok(d01 > 1e5 && d12 > 1e5, `formation offsets distinct: ${d01}, ${d12}`);
    const sw = swept(w, fl.ships[0], 0, 10);
    assert.ok(sw.length >= 1 && sw[sw.length - 1] === locs[0].hex);

    // Gate jump between stars: hexAt() must match where().hex on every hour 0..23
    const gA = Object.keys(w.places).find((id) => w.places[id].kind === 'gate' && w.places[id].link);
    const gB = gA && w.places[gA].link;
    assert.ok(gA && gB);
    const gs = x.ship({ hull: w.ships[fl.ships[0]].hull, own: 'exu', at: gA, crew: 5 });
    assert.ok(x.go(gs, gB, 1));
    for (let hh = 0; hh < 24; hh++) {
      assert.equal(hexAt(w, gs), where(w, gs).hex, `gate jump hour ${hh} hexAt !== where().hex`);
      g.hours(1);
    }
  });

  test('hourly clock: hours(n), days(n) = 24h, mid-day save/load determinism, legacy saves open', () => {
    const a = create({ seed: 7 }), b = create({ seed: 7 });
    assert.equal(a.w.hour, 0);
    assert.equal(a.view().hour, 0);
    a.hours(10);
    assert.equal(a.w.day, 0);
    assert.equal(a.w.hour, 10);
    b.hours(10);
    const loaded = open(b.save());
    assert.equal(loaded.w.day, 0);
    assert.equal(loaded.w.hour, 10);

    a.hours(14);
    loaded.hours(14);
    assert.equal(a.w.day, 1);
    assert.equal(a.w.hour, 0);
    assert.equal(a.save(), loaded.save(), 'mid-day save/load is deterministic byte-for-byte');

    a.days(15); a.hours(13);
    const c = open(a.save());
    a.hours(11); a.days(20);
    c.hours(11); c.days(20);
    assert.equal(a.save(), c.save(), 'mid-day save/load across 36 days matches byte-for-byte');

    const raw = JSON.parse(a.save());
    delete raw.hour;
    for (const s in raw.ships) { delete raw.ships[s].h0; delete raw.ships[s].h1; }
    const old = open(JSON.stringify(raw));
    assert.equal(old.w.hour, 0);
    old.days(5);
    for (const s in old.w.ships) {
      if (old.w.ships[s].state !== 'wreck') assert.ok(real(old.w, hexAt(old.w, s)), `legacy ship ${s}`);
    }
  });

  test('proof: 1 year across 8 worlds — every living ship has a hex, legal steps, no body crossings', async () => {
    const N = Math.min(4, availableParallelism()), all = [];
    await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, no) => {
      const w = new Worker(new URL(import.meta.url), { workerData: [1, 2, 3, 4, 5, 6, 7, 8].filter((s) => (s - 1) % N === i) });
      w.on('message', (m) => all.push(m));
      w.on('error', no);
      w.on('exit', (code) => (code ? no(new Error(`worker exit ${code}`)) : ok()));
    })));
    const tot = all.reduce((a, b) => ({ checks: a.checks + b.checks, movingChecks: a.movingChecks + b.movingChecks, routesChecked: a.routesChecked + b.routesChecked, hourlyChecked: a.hourlyChecked + b.hourlyChecked }), { checks: 0, movingChecks: 0, routesChecked: 0, hourlyChecked: 0 });
    assert.ok(tot.checks > 100000 && tot.movingChecks > 10000 && tot.routesChecked > 50 && tot.hourlyChecked > 2000, JSON.stringify(tot));
  });
}
