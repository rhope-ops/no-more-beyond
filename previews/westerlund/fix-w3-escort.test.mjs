// W3 (docs/tasks/westerlund-takeover.md): a hired escort is a friend in the fight, and it is only where its ships are. Run: node --test fix-w3-escort.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { hexAt } from './game-hex.js';
const calm = (g) => { if (g.w.fight) g.auto(); g.w.sys.me.meet = null; g.w.sys.pirates.talk = null; if (g.w.sys.life?.ask) g.w.sys.life.ask = null; };
const put = (g, at) => { g.w.ships[g.w.me.ship].at = g.w.me.at = at; };
// a group that lies somewhere in space, and the player with money
function scene(seed) { const g = create({ seed }), w = g.w, my = w.sys.pirates; let q = null; for (let i = 0; i < 60 && !q; i++) { g.day(); calm(g); if (i > 4) q = my.P.groups.find((k) => !k.over && !k.to && w.ships[k.lead]?.at && w.places[w.ships[k.lead].at]?.own !== 'free') || null; } g.x('test').pay(null, 'me', 1e5); return { g, w, my, q, x: g.x('test') }; }
// the player and the escort beat one pirate of nobody's group
function battle({ g, w, x }, end) { const foe = x.ship({ hull: 'exu-P-role1', own: 'pir', at: w.me.at, crew: 4 }); g.drain(); w.sys.me.meet = { ship: foe, f: 'pir', n: 1, foe: true, at: w.me.at, size: 0 }; g.act('me', 'fight', {}); assert.ok(w.fight, 'the fight opens'); const sides = w.fight.sides; g.end(end(foe)); return sides; }
test('escort: after a won fight the group trusts the player as before', () => {
  let n = 0; for (const seed of [3, 5, 8, 9]) { const s = scene(seed), { g, w, my, q } = s; if (!q) continue; put(g, w.ships[q.lead].at); assert.ok(g.act('pirates', 'escort', { group: q.id, days: 20 }).ok); q.knows.player = 0; const sides = battle(s, (foe) => ({ won: 0, lost: [foe] })); if (!sides[0].includes(q.lead)) continue; n++; assert.equal(q.knows.player, 0, `seed ${seed}: they are no beaten enemies`); assert.ok(my.deals.escort); } assert.ok(n > 1, `${n}`);
});
test('escort: when it dies beside the player there is no gain, and the contract ends', () => {
  let n = 0; for (const seed of [3, 5, 8, 9]) { const s = scene(seed), { g, w, my, q } = s; if (!q) continue; put(g, w.ships[q.lead].at); g.act('pirates', 'escort', { group: q.id, days: 20 }); q.cr = Math.floor(w.money.pir / 2); const ids = q.ships.map((k) => k.id), from = g.log.length, had = w.money.me, sides = battle(s, (foe) => ({ won: 0, lost: [foe, ...ids] })); if (!ids.every((i) => sides[0].includes(i))) continue; n++;
    assert.equal(w.money.me, had, `seed ${seed}: their purse is no booty`); assert.equal(my.deals.escort, null, 'the contract is over'); const L = g.log.slice(from); assert.ok(!L.some((e) => ids.includes(e.ref) && e.kind === 'news.new'), 'no reward is asked for them'); assert.ok(!L.some((e) => e.kind === 'met.deed' && ids.includes(e.ship)), 'the player beat nobody of them'); assert.ok(!(my.owed || []).some((o) => ids.includes(o.ref))); assert.ok(g.balance() < 1e-9); } assert.ok(n > 1, `${n}`);
});
test('escort: ships far away do not jump to the player, they fly, and until then they do not count', () => {
  let n = 0; for (const seed of [3, 5, 8, 9]) { const { g, w, q } = scene(seed); if (!q) continue; const y = hexAt(w, q.lead).split('.')[0], port = Object.keys(w.places).find((p) => w.places[p].system === y && w.places[p].own && hexAt(w, p).split(':')[0] !== hexAt(w, q.lead).split(':')[0]); if (!port) continue; put(g, port); const way = g.ask('map', 'days', { from: w.ships[q.lead].at, to: port }); if (!(way > 3)) continue; const a = g.act('pirates', 'escort', { group: q.id, days: 30 }); assert.ok(a.ok); calm(g); g.day(); calm(g);
    if (!w.me.at) continue; const near = () => q.ships.filter((s) => w.ships[s.id]?.at != null && hexAt(w, s.id) === hexAt(w, w.me.ship)).length; assert.equal(near(), 0, `seed ${seed}: nobody jumps over the star system in a day`); let d = 1; for (; d < 25 && !near(); d++) { calm(g); g.day(); } if (q.over) continue; n++; assert.ok(near() > 0, `seed ${seed}: they arrive`); assert.ok(d >= Math.min(way, a.far ?? way) - 1, `they came in ${d} days over a way of ${way}`); } assert.ok(n > 1, `${n}`);
});
import * as panels from './game-panels.js';
const { ESCORT } = panels;
test('escort: when it turns, it stands in front of the player only at the same hex. Else it goes away, and the player hears of it in the next port', () => {
  const n = { beside: 0, far: 0 }; for (const how of ['beside', 'far']) for (const seed of [3, 5, 8, 9]) {
    const { g, w, my, q, x } = scene(seed); if (!q) continue; const spot = w.ships[q.lead].at, home = Object.keys(w.places).find((p) => w.places[p].own === w.me.faction && w.places[p].kind === 'capital'); put(g, how === 'beside' ? spot : home); assert.ok(g.act('pirates', 'escort', { group: q.id, days: 40 }).ok); const e = my.deals.escort; e.turnAt = w.day; for (const s of q.ships) x.halt(s.id, spot); q.to = null; q.at = spot; calm(g);
    const log = [], said = () => log.filter((k) => k.kind === 'confront'); g.hear = (k) => log.push(k); if (how === 'far') for (const s of q.ships) x.go(s.id, spot, 300); for (let i = 0; i < 5 && !said().length; i++) { if (how === 'beside') { w.sys.me.meet = null; w.sys.pirates.talk = null; } g.day(); }
    if (how === 'beside' && !said().length && !q.ships.some((s) => w.ships[s.id].at != null)) continue; /* they had flown away already */ if (how === 'beside') { assert.equal(said().length, 1); assert.ok(q.ships.some((s) => s.id === said()[0].ship)); assert.equal(hexAt(w, said()[0].ship), hexAt(w, w.me.ship)); assert.equal(my.deals.escort, null); }
    else { assert.equal(said().length, 0, 'a ship that is far away stands in front of the player'); assert.notEqual(q.hired?.by, 'player', 'they are free again'); assert.ok(g.view().pirates.deals.escort, 'the player does not know it yet'); const told = () => log.some((k) => k.kind === 'escort.left'); assert.ok(!told()); x.say('dock', { ship: w.me.ship, at: home }); g.drain(); assert.ok(told()); assert.equal(g.view().pirates.deals.escort, null); assert.match(ESCORT['escort.left'](log.find((k) => k.kind === 'escort.left')), /broke its word on day \d+/); }
    n[how]++; } assert.ok(n.beside > 1 && n.far > 1, JSON.stringify(n));
});
