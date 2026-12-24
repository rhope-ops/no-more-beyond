// W1 (docs/tasks/westerlund-takeover.md): a tow is one trip. It never leaves the player without a next step. Run: node --test fix-w1-tow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open, SYSTEMS } from './game-systems.js';
import { hexAt } from './game-hex.js';
import { TABS } from './game-panels.js';
import { line } from './join-salvage.js';
const calm = (g) => { if (g.w.fight) g.auto(); g.w.sys.me.meet = null; g.w.sys.pirates.talk = null; if (g.w.sys.life?.ask) g.w.sys.life.ask = null; };
// a pirate waits at every stop of the player, so the tow stands there until somebody answers
export const halter = { id: 'halter', v: 1, up: {}, after: ['me', 'salvage'], every: 0, start: () => ({}), step() {}, view: () => null, on: { arrive(w, my, x, e) { if (e.ship !== w.me.ship || w.sys.me.meet || !w.sys.salvage.hauls.length) return; const foe = x.ship({ hull: 'exu-P-role1', own: 'pir', at: e.at, crew: 4 }); w.sys.me.meet = { ship: foe, f: 'pir', n: 1, foe: true, at: e.at, size: 0 }; x.stop('a test'); } } };
// a small wreck beside the player at the first port, and a port to which the way has at least two legs
function scene(seed, { nev = 5000, tug = false, free = false } = {}) {
  const g = create({ seed, ...(!free && { systems: [...SYSTEMS, halter] }) }), w = g.w, x = g.x('test'), s = x.ship({ hull: 'exu-P-role1', own: 'exu', at: w.me.at, crew: 0 }); x.lose(s, 'test', { pods: false }); g.drain(); x.pay(null, 'me', 1e6); x.make(w.me.ship, 'nevenite', nev); g.drain(); calm(g);
  const to = Object.keys(w.places).filter((p) => p !== w.me.at && w.places[p].kind !== 'gate').map((p) => [p, line(w, w.sys.salvage, s, p, tug)]).filter(([, h]) => h.ok && (h.legs?.length ?? 2) > 1).sort((a, b) => a[1].days - b[1].days)[0]; return { g, w, x, s, to: to?.[0], h: to?.[1] };
}
test('tow: with nobody on the way, one order brings it home', () => {
  let whole = 0, ran = 0; for (let seed = 1; seed <= 6; seed++) { const { g, w, s, to, h } = scene(seed, { free: true }); if (!to) continue; ran++; const day = w.day; assert.ok(g.act('salvage', 'tow', { ship: s, to }).ok); if (w.sys.me.meet || w.sys.life.ask || w.fight) continue; whole++; assert.equal(w.ships[s].at, to, `seed ${seed}`); assert.equal(w.me.at, to); assert.deepEqual(w.sys.salvage.hauls, []); assert.ok(Math.abs(w.day - day - h.days) <= 1, `${w.day - day} ${h.days}`); } assert.ok(whole > 2, `${whole} of ${ran}`);
});
const wrecks = (g) => TABS.find((t) => t.id === 'wrecks').html(g.view(), { form: {} });
test('tow: it arrives, also when somebody stops it on the way, and at each stop the player has a next step', () => {
  let ran = 0, stops = 0; for (let seed = 1; seed <= 6; seed++) {
    const { g, w, x, s, to, h } = scene(seed); if (!to) continue; ran++; const had = w.ships[w.me.ship].hold.nevenite, a = g.act('salvage', 'tow', { ship: s, to }); assert.ok(a.ok, a.why); let foe = null;
    for (let i = 0; i < 30 && w.sys.salvage.hauls.includes(s); i++) {
      if (!foe && w.me.at) { foe = x.ship({ hull: 'exu-P-role1', own: 'pir', at: w.me.at, crew: 4 }); g.drain(); w.sys.me.meet = { ship: foe, f: 'pir', n: 1, foe: true, at: w.me.at, size: 0 }; const day = w.day; g.days(3); assert.ok(w.day === day || hexAt(w, s) === hexAt(w, w.me.ship), 'the meeting holds both ships'); assert.ok(!g.act('salvage', 'onward', {}).ok, 'first the answer'); calm(g); x.scrap(foe); }
      calm(g); assert.match(wrecks(g), /onward/, `seed ${seed}: the page has a button to go on`); const day = w.day, b = g.act('salvage', 'onward', {}); assert.ok(b.ok, `seed ${seed}: ${b.why}`); assert.ok(w.day > day || w.fight || w.sys.me.meet, 'time goes on'); stops++; }
    calm(g); assert.equal(w.ships[s].at, to, `seed ${seed}: the wreck is at the port`); assert.equal(w.ships[s].state, 'wreck'); assert.equal(w.me.at, to); assert.ok(Math.abs(had - h.nevenite - w.ships[w.me.ship].hold.nevenite) < 1e-6, 'each leg is paid, and all legs together are the price'); assert.ok(g.balance() < 1e-9);
  } assert.ok(ran > 3 && stops > 4, `${ran} ${stops}`);
});
test('tow: without an order the days alone bring it home, on the day that was promised, and also after a save', () => {
  let ran = 0; for (let seed = 1; seed <= 4; seed++) { const { w: w0, g: g0, s, to } = scene(seed); if (!to) continue; const a = g0.act('salvage', 'tow', { ship: s, to }); void w0; const g = open(g0.save(), { systems: [...SYSTEMS, halter] }), w = g.w; let met = false; for (let i = 0; i < 60 && w.sys.salvage.hauls.length; i++) { met ||= !!(w.sys.me.meet || w.sys.life.ask || w.fight); calm(g); g.day(); } assert.equal(w.ships[s].at, to); assert.ok(w.me.at === to); ran++; if (!met) assert.ok(Math.abs(w.day - a.there) <= 1, `${w.day} ${a.there}`); } assert.ok(ran > 2);
});
test('tow: the wreck stays at the last stop passed when the line is cut, at the start when none is passed', () => {
  for (const tug of [true, false]) for (let seed = 1; seed <= 3; seed++) { const { g, w, s, to } = scene(seed, { tug }); if (!to) continue; const from = w.me.at; assert.ok(g.act('salvage', 'tow', { ship: s, to, tug }).ok); calm(g);
    if (tug) { const c = g.act('salvage', 'cast', { ship: s }); assert.equal(c.at, from, `seed ${seed}: the start`); assert.equal(w.ships[s].at, from); w.ships[s].at = w.me.at; assert.ok(g.act('salvage', 'tow', { ship: s, to, tug }).ok); }
    const T = w.sys.salvage.tows[s], list = T.stops.map((k) => k.at); for (let i = 0; i < 40 && T.n < 1; i++) { calm(g); g.day(); } calm(g); if (!w.sys.salvage.hauls.length) continue; const n = T.n; g.act('salvage', 'cast', { ship: s }); assert.equal(w.ships[s].at, list[n - 1]); assert.equal(w.ships[s].state, 'wreck'); assert.ok(w.me.at, 'the player is somewhere'); }
});
test('tow: no nevenite for the next jump, or a player who flies away: the wreck lies still and the player is free', () => {
  let dry = 0, off = 0; for (let seed = 1; seed <= 6; seed++) for (const how of ['dry', 'away']) { const { g, w, x, s, to, h } = scene(seed); if (!to || h.legs.slice(1).every((k) => !k.kg)) continue; g.act('salvage', 'tow', { ship: s, to }); for (let i = 0; i < 20 && !w.me.at; i++) { calm(g); g.day(); } calm(g); const T = w.sys.salvage.tows[s]; if (!T) continue; const at = w.me.at;
    if (how === 'dry') { while (T.stops[T.n] && !T.stops[T.n].kg) { calm(g); g.act('salvage', 'onward', {}); } calm(g); x.use(w.me.ship, 'nevenite', w.ships[w.me.ship].hold.nevenite); const a = g.act('salvage', 'onward', {}); assert.ok(!a.ok && /nevenite/.test(a.why), a.why); dry++; } else { const go = Object.entries(g.view().me.ways).find(([, q]) => q.can)?.[0]; if (!go) continue; assert.ok(g.act('me', 'go', { to: go }).ok); assert.equal(w.ships[s].at, at); off++; }
    assert.equal(w.ships[s].state, 'wreck'); assert.ok(w.ships[s].at); assert.deepEqual(w.sys.salvage.hauls, []); } assert.ok(dry > 1 && off > 1, `${dry} ${off}`);
});
