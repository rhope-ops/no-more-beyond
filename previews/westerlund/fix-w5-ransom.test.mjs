// W5 (docs/tasks/westerlund-takeover.md): a ransom is paid, carried or fought for, and the day on the page is the day in the rules. Run: node --test fix-w5-ransom.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { hexAt } from './game-hex.js';
const F = 'exu', PEOPLE = 3, PRICE = 4500, port = (w) => Object.keys(w.places).filter((p) => w.places[p].kind === 'port' || w.places[p].own === 'exu')[0];
// a group with people that it holds. near: the player is at the same place
const scene = (near, o = {}) => { const g = create({ seed: 3 }), w = g.w; g.days(2); w.sys.me.meet = null; w.sys.pirates.talk = null; const my = w.sys.pirates, q = my.P.groups.find((k) => !k.over && k.id !== null), at = port(w); assert.ok(q, 'a group'); q.to = null; q.at = at; q.talk = null; q.lie = 0; for (const s of q.ships) Object.assign(w.ships[s.id], { at, from: null, to: null, due: null }); const M = w.ships[w.me.ship], other = Object.keys(w.places).find((p) => hexAt(w, p) !== hexAt(w, at) && w.places[p].system === w.places[at].system && w.places[p].own); M.at = w.me.at = near ? at : other; w.money.me = Math.max(w.money.me, 20000); if (o.own) my.me.group = q.id; q.held = [{ f: F, n: PEOPLE, day: w.day }]; g.x('test').say('arrive', { ship: 'none', at }); g.drain?.(); w.sys.pirates.deals ??= null; g.ask('pirates', 'wanted', { f: F }); return { g, w, my, q, at }; };
// what the pirates' rules tell the leaders: a deed of the player for this faction
const thanks = (g) => { const T = g.tools.get('pirates'), l = [], old = T.stand; T.stand = (a, b, n, why) => { if (a === 'me' && b === F) l.push(n); return old(a, b, n, why); }; return l; }, list = (g) => g.view().pirates.deals.ransoms.filter((r) => r.faction === F && r.people === PEOPLE);
const hold = (s) => { s.g.day(); s.w.sys.me.meet = null; s.w.sys.pirates.talk = null; return list(s.g)[0]; };
test('ransom: the last day on the page is the last day in the rules, also while the group flies', () => {
  for (const flies of [false, true]) { const s = scene(false); let r = hold(s); assert.ok(r, 'it is on the page'); if (flies) { s.q.to = s.q.at; s.q.until = s.w.day + 60; } const last = r.until; let held = s.w.day; for (let i = 0; i < 80; i++) { s.w.sys.me.meet = null; if (s.w.fight) s.g.auto(); if (s.my.P.groups.includes(s.q) && s.q.held.some((h) => h.f === F && h.n === PEOPLE)) held = s.w.day; else break; s.g.day(); } assert.equal(last, held, `the page says day ${last}, they are held until day ${held}`); }
});
test('ransom by force: a real fight with the group that holds them, and only who wins it frees them', () => {
  for (const won of [true, false]) { const s = scene(true), r = hold(s); s.q.at = s.at; for (const q of s.q.ships) if (s.w.ships[q.id].at == null) Object.assign(s.w.ships[q.id], { at: s.at, to: null, from: null, due: null }); s.w.ships[s.w.me.ship].at = s.w.me.at = s.at; const l = thanks(s.g), a = s.g.act('pirates', 'ransom', { id: r.id, how: 'force' }); assert.ok(a.ok, a.why); assert.deepEqual(l, [], 'no thanks before the fight'); assert.ok(s.w.fight, 'there is a fight'); assert.ok(s.w.fight.sides[1].every((e) => s.q.ships.some((q) => q.id === (e.id ?? e)))); const foes = s.w.fight.sides[1].map((e) => e.id ?? e); s.g.end(won ? { won: 0, lost: foes } : { won: 1, lost: [] }); assert.equal(list(s.g).length, won ? 0 : 1); assert.deepEqual(l, won ? [4] : []); }
});
test('ransom that the player carries: the faction pays the group when the player is there, not before', () => {
  const s = scene(false), r = hold(s), w = s.w, l = thanks(s.g), f0 = w.money[F]; const a = s.g.act('pirates', 'ransom', { id: r.id, how: 'carry' }); assert.ok(a.ok, a.why); assert.equal(w.money[F], f0); assert.equal(list(s.g).length, 1); assert.deepEqual(l, []);
  const c0 = s.q.cr; w.ships[w.me.ship].at = w.me.at = s.q.at; for (const q of s.q.ships) Object.assign(w.ships[q.id], { at: s.q.at, to: null, from: null, due: null }); s.g.x('test').say('arrive', { ship: w.me.ship, at: s.q.at }); s.g.drain(); assert.equal(list(s.g).length, 0, 'the people are free when the player arrives'); assert.equal(w.money[F], f0 - PRICE); assert.ok(s.q.cr >= c0 + PRICE - 1); assert.deepEqual(l, [4]); assert.ok(s.g.balance() < 1e-9);
});
test('ransom: nobody thanks the player for people whom the own group took', () => {
  const s = scene(true, { own: true }), r = hold(s), l = thanks(s.g); assert.equal(s.g.act('pirates', 'ransom', { id: r.id, how: 'force' }).ok, false); const a = s.g.act('pirates', 'ransom', { id: r.id, how: 'pay' }); assert.ok(a.ok, a.why); assert.deepEqual(l, []); assert.equal(s.q.held.length, 0);
});
