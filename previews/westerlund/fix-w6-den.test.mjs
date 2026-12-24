// W6 (docs/tasks/westerlund-takeover.md): the store ship of a den is a real ship of the group, made one time, and only who is there defends it. Run: node --test fix-w6-den.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { hexAt } from './game-hex.js';
import { join, end } from './pirates.js';
import { classOf } from './danger.js';
const calm = (g) => { if (g.w.fight) g.auto(); g.w.sys.me.meet = null; g.w.sys.pirates.talk = null; }, own = (w) => Object.keys(w.ships).filter((s) => w.ships[s].own === 'pir' && w.ships[s].state !== 'wreck');
// two groups become one with two ships or more, old enough for a den
function scene(seed = 1, two = false) {
  const g = create({ seed }), w = g.w, P = w.sys.pirates.P; g.days(1); calm(g); let made = 0; const T = g.tools.get('pirates'), ship = T.ship; T.ship = (o) => { made++; return ship(o); };
  const l = P.groups.filter((q) => !q.over && w.ships[q.lead]), at = Object.keys(w.places).find((p) => w.places[p].system === 'y1' && w.places[p].own === 'free') || Object.keys(w.places)[0]; for (const q of l.slice(0, 3)) { q.at = at; q.to = null; q.food = 60; for (const s of q.ships) Object.assign(w.ships[s.id], { at, to: null, from: null, due: null }); }
  const [a, b, c] = l; join(P, a, b); if (c && !two) join(P, a, c); a.born = w.day - 100; a.cr = 0; a.hold = []; return { g, w, P, a, my: w.sys.pirates, made: () => made, D: () => w.sys.pirates.deals.dens };
}
// days until the den is there. The owner stays quiet
const found = (s) => { for (let i = 0; i < 12 && !Object.keys(s.D?.() || {}).length; i++) { s.g.day(); calm(s.g); } return s.D()[s.a.id]; };
test('den: the store ship is one of the ships of the group, in a group of its own, and there is only one', () => {
  const s = scene(), n = own(s.w).length, had = s.a.ships.map((q) => q.id), d = found(s); assert.ok(d, 'a den'); assert.equal(s.made(), 0, 'no ship out of nothing'); assert.ok(had.includes(d.ship), 'a real ship of the group'); assert.ok(own(s.w).length <= n); assert.ok(!s.a.ships.some((q) => q.id === d.ship)); assert.ok(s.P.groups.some((q) => q.ships.some((k) => k.id === d.ship)), 'every ship of pirates has a group'); if (s.a.ships.length === 1) assert.equal(classOf(s.w, s.a.lead), 'deserter');
  for (let i = 0; i < 30; i++) { s.g.day(); calm(s.g); } if (s.w.ships[d.ship]?.own === 'pir' && s.P.groups.includes(s.a)) assert.equal(hexAt(s.w, d.ship), d.hex, 'it lies in its hex'); s.g.x('test').scrap(d.ship); for (let i = 0; i < 30; i++) { s.g.day(); calm(s.g); } assert.ok(!s.D()[s.a.id], 'a lost store ship is not made again'); assert.equal(s.made(), 0); open(s.g.save());
});
test('den: only the ships of the group that are in the hex defend it', () => {
  for (const near of [false, true]) { const s = scene(), d = found(s), w = s.w; assert.ok(d); d.known = true; Object.assign(w.ships[d.ship], { at: d.hex, to: null, from: null, due: null }); const st = s.P.groups.find((q) => q.ships.some((k) => k.id === d.ship)); if (st) { st.at = d.hex; st.to = null; } w.ships[w.me.ship].at = w.me.at = d.hex; const far = Object.keys(w.places).find((p) => hexAt(w, p) !== d.hex); for (const q of s.a.ships) Object.assign(w.ships[q.id], { at: near ? d.hex : far, to: null, from: null, due: null }); calm(s.g); const r = s.g.act('pirates', 'den', { group: s.a.id, how: 'take' }); assert.ok(r.ok, r.why); const foes = w.fight.sides[1].map((e) => e.id ?? e); assert.deepEqual([...foes].sort(), near ? s.a.ships.map((q) => q.id).sort() : [d.ship]); s.g.end({ won: 0, lost: [], fled: foes }); assert.equal(w.ships[d.ship].own, 'me'); }
});
test('den: a group that ends takes its store with it: into the group that it joins, or the ship is an ordinary pirate again', () => {
  const s = scene(1, true), d = found(s); assert.ok(d); const other = s.P.groups.find((q) => q !== s.a && !q.over && !q.hired && !q.store && q.ships.every((k) => k.id !== d.ship)); assert.ok(other, 'another group'); other.at = s.a.at; other.to = null; const n = own(s.w).length; join(s.P, other, s.a); s.g.day(); calm(s.g); assert.equal(s.D()[other.id]?.ship, d.ship, 'the den belongs to the new group'); end(s.P, other, 'amnesty'); s.g.x('test'); for (const q of other.ships) s.g.x('test').scrap(q.id); s.g.day(); calm(s.g); assert.ok(!Object.values(s.D()).some((q) => q.ship === d.ship)); if (s.w.ships[d.ship]?.own === 'pir') { const q = s.P.groups.find((k) => k.ships.some((z) => z.id === d.ship)); assert.ok(q && !q.hired, 'an ordinary group'); } assert.ok(own(s.w).length <= n);
});
