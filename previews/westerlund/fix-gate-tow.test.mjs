// A tow meets the gates as each flight does: the same toll, the same refusal, the same question. Run: node --test fix-gate-tow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { hexAt, parse } from './game-hex.js';
import { way } from './game-map.js';
import { welcome } from './game-me.js';
import * as panels from './game-panels.js';
const calm = (g) => { if (g.w.fight) g.auto(); g.w.sys.me.meet = null; g.w.sys.pirates.talk = null; if (g.w.sys.life?.ask) g.w.sys.life.ask = null; };
// the player and a small wreck are in the second star, and a port of the first star is the goal: the way leads through a gate that a power holds. how: what the gate says
function scene(seed, how) {
  const g = create({ seed }), w = g.w, x = g.x('test'), me = w.me.ship; x.pay(null, 'me', 1e6); x.make(me, 'nevenite', 5000); const far = Object.keys(w.places).find((p) => parse(w.places[p].hex).y !== parse(hexAt(w, me)).y && w.places[p].kind !== 'gate'), to = w.me.at; if (!far) return null;
  x.halt(me, far); const s = x.ship({ hull: 'exu-P-role1', own: 'exu', at: far, crew: 0 }); x.lose(s, 'test', { pods: false }); g.drain(); calm(g); const q = way(w, w.ships[me], to); if (q.no || q.gates?.length !== 1 || !welcome(w, to)) return null; const [from, at] = q.gates[0], f = w.places[at].own; if (!f || !w.sys.leaders.C.fs.includes(f)) return null;
  const C = w.sys.leaders.C; if (how === 'shut') C.shut[f] = [...(C.shut[f] || []), 'me']; const p = g.ask('gates', 'pass', { from, to: at, who: 'me' }); if (how === 'shut' ? p.ok : !p.ok || !p.toll) return null; return { g, w, x, s, to, from, at, f, p, q };
}
const go = (g, until, n = 80) => { for (let i = 0; i < n && !until(); i++) { calm(g); g.day(); } }, some = (how, n = 3) => { const l = []; for (let seed = 1; seed <= 12 && l.length < n; seed++) { const q = scene(seed, how); if (q) l.push(q); } assert.ok(l.length >= 2, `${l.length} worlds`); return l; };
const gateOf = (g) => { const { from, to, ok, toll, by, why } = g.w.sys.me.gate || {}; return { from, to, ok, toll, by, why }; };
test('own tow: it stops at the gate with the question of a flight, and the answer brings it home on the same line', () => {
  for (const how of ['toll', 'shut']) for (const { g, w, s, to, f, from } of some(how)) {
    const twin = open(g.save()), T = twin.w; assert.ok(twin.act('me', 'go', { to }).ok); go(twin, () => T.sys.me.gate); assert.ok(T.sys.me.gate);
    const a = g.act('salvage', 'tow', { ship: s, to }); assert.ok(a.ok, a.why); go(g, () => w.sys.me.gate || !w.sys.salvage.hauls.length); assert.ok(w.sys.me.gate, `${how}: the tow flew through the gate without a word`); assert.equal(w.me.at, from); assert.equal(w.ships[s].at, from); { const { by, from: a1, to: b1, ok } = gateOf(twin); const q = gateOf(g); assert.deepEqual([q.by, q.from, q.to, q.ok], [by, a1, b1, ok]); }
    const now = g.ask('gates', 'pass', { from, to: w.sys.me.gate.to, who: 'me' }); assert.equal(w.sys.me.gate.toll, now.toll); calm(g);
    const day = w.day; g.days(3); calm(g); assert.equal(w.day, day + 3); assert.equal(w.ships[s].at, from, 'it waits for the answer'); const no = g.act('salvage', 'onward', {}); assert.ok(!no.ok && /gate/.test(no.why), no.why); calm(g);
    const html = panels.gate(g.view()); assert.match(html, /gate\|pay/); assert.match(html, /salvage\|cast/); assert.doesNotMatch(html, /data-do="stop"/);
    const h = open(g.save()), W = h.w, toll = W.sys.me.gate.toll; let paid = 0, got = 0; h.hear = (e) => { if (e.kind === 'pay' && e.why === 'gate toll') { paid += e.credits; got += e.to === f ? e.credits : 0; } }; const b = h.act('me', 'gate', { how: 'pay' }); assert.ok(b.ok, b.why); assert.ok(b.days > 0); assert.deepEqual([paid, got], [toll, toll], 'one toll, to who holds the gate'); go(h, () => !W.sys.salvage.hauls.length); assert.equal(W.ships[s].at, to); assert.equal(W.me.at, to); assert.equal(W.sys.me.gate, null); assert.equal(paid, toll); assert.ok(h.balance() < 1e-9);
    assert.ok(g.act('salvage', 'cast', { ship: s }).ok); assert.equal(w.sys.me.gate, null, 'no line, no question'); assert.equal(w.ships[s].at, from); assert.equal(w.ships[s].state, 'wreck'); assert.equal(panels.gate(g.view()), ''); }
});
test('own tow: who may pass free is not asked', () => { for (const { g, w, s, to, f } of some('toll', 2)) { w.sys.leaders.C.passage[`me>${f}`] = 1e9; assert.ok(g.act('salvage', 'tow', { ship: s, to }).ok); let asked = false; go(g, () => { asked ||= !!w.sys.me.gate; return !w.sys.salvage.hauls.length; }); assert.ok(!asked); assert.equal(w.ships[s].at, to); } });
test('tug: the toll is in its price and goes to who holds the gate, and the table says the same', () => {
  for (const { g, w, s, to, f } of some('toll')) { g.act('salvage', 'port', { to }); g.act('salvage', 'survey', { ship: s }); calm(g); const row = g.view().salvage.here.find((q) => q.id === s).hauls.find((q) => q.way === 'tug'), pay = {}; g.hear = (e) => { if (e.kind === 'pay' && e.from === 'me') pay[e.why] = (pay[e.why] || 0) + e.credits, e.why === 'gate toll' && assert.equal(e.to, f); };
    const a = g.act('salvage', 'tow', { ship: s, to, tug: true }); assert.ok(a.ok, a.why); assert.ok(pay['gate toll'] > 0, 'the tug flew through the gate without a toll'); assert.equal(pay.tug + pay['gate toll'], -a.credits); assert.equal(row.credits, -a.credits); go(g, () => !w.sys.salvage.hauls.length); assert.equal(w.ships[s].at, to); assert.ok(g.balance() < 1e-9); }
});
test('tug: a shut gate refuses the order with the reason, and nothing is paid', () => {
  for (const { g, w, s, to, p } of some('shut')) { g.act('salvage', 'port', { to }); g.act('salvage', 'survey', { ship: s }); calm(g); const cr = w.money.me, a = g.act('salvage', 'tow', { ship: s, to, tug: true }); assert.ok(!a.ok, 'a tug flew through a shut gate'); assert.ok(a.why.includes(p.why), a.why); assert.equal(w.money.me, cr); assert.equal(w.ships[s].state, 'wreck'); const row = g.view().salvage.here.find((q) => q.id === s).hauls.find((q) => q.way === 'tug'); assert.ok(!row.ok && row.why === a.why); }
});
