// The bar of Market Street: every talk in every order. Run: node --test previews/westerlund/guild-bar.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { Bar, FOLK, SECTION } from './guild-bar.js'; import { FAVOR, HELP, Visit } from './guild-port.js'; import { HANDS, JOB, START } from './guild-data.js'; import { nameOf } from './people.js'; import { traitsOf } from './traits.js';
const docked = () => { const g = new Visit(); g.run(g.queue().wait); assert.ok(g.dock().ok); return g; }, bar = (g = docked()) => new Bar(g);
const say = (b, id, ...asks) => { for (const a of asks) assert.ok(b.answer(id, a), `${id}: ${a}`); return b; }, ids = (b, id) => b.hears(id).asks.map((q) => q.id), text = (b, id) => b.hears(id).says.map((q) => q[1]).join(' ');

test('names and traits are those of the crew rules, and the one for hire is the one of the crew hall', () => { for (const id in FOLK) { const f = FOLK[id]; if (f.pin) assert.equal(nameOf(f.home, 'person', f.pin), f.name); if (f.traits) assert.deepEqual([...traitsOf(f.pin).all].sort(), [...f.traits].sort()); } assert.equal(HANDS.find((h) => h.id === 'raein').name, FOLK.raein.name); });
test('every talk ends, whatever is said in whatever order, and nothing goes under zero', () => {
  // all ways through the bar: at each point any open answer of anybody. Some with a repair or an empty purse before
  let ends = 0; const seen = new Set(), walk = (path, way) => {
    const g = docked(); if (way === 1) g.repair(['guns']); if (way === 2) g.repair(['rads']); if (way === 3) g.credits = 100; if (way === 4) g.crew = START.beds; if (way === 5) g.told = true; const b = bar(g); for (const [id, a] of path) assert.ok(b.answer(id, a));
    const key = JSON.stringify([way, g.bar, b.step, g.crew, g.credits]); if (seen.has(key)) return; seen.add(key); assert.ok(path.length < 14, 'a talk that never ends'); assert.ok(g.credits >= 0 && g.crew <= START.beds); let open = 0;
    for (const id of b.here()) { b.turn(id); const h = b.hears(id); assert.ok(h.says.length && h.says.every(([n, t]) => n && t.length > 8 && t.length < 330 && !/undefined|NaN|'/.test(t)), text(b, id)); for (const q of h.asks) { assert.ok(!/undefined|NaN/.test(q.text + (q.sub || ''))); if (!q.off) { open++; walk([...path, [id, q.id]], way); } } if (h.asks.length) assert.ok(h.asks.some((q) => !q.off), 'no way on'); }
    if (!open) ends++;
  }; for (let way = 0; way < 6; way++) walk([], way); assert.ok(ends > 60, `${ends}`);
});
test('the gunners make the bow guns cheaper, the others the radiators, and only one crew goes', () => {
  const g = docked(), a = g.bill('guns').cr, r = g.bill('rads').cr, b = say(bar(g), 'tamune', 'wrong', 'send|guns'); assert.ok(Math.abs(g.bill('guns').cr - a * HELP) <= 10); assert.equal(g.bill('rads').cr, r); say(b, 'brenwyn', 'none'); assert.deepEqual(ids(b, 'brenwyn'), []); b.turn('brenwyn'); assert.match(text(b, 'brenwyn'), /radiators are still bad/);
  const h = docked(), c = say(bar(h), 'brenwyn', 'none', 'send|rads'); assert.equal(h.bill('guns').cr, a); assert.ok(h.bill('rads').cr < r); say(c, 'tamune', 'wrong'); assert.deepEqual(ids(c, 'tamune'), []); assert.deepEqual(Object.keys(SECTION), ['guns', 'rads']);
});
test('who hears that you were right sends nobody, and who is hurt offers nothing', () => { const b = say(bar(), 'tamune', 'saw', 'right'); assert.deepEqual(ids(b, 'tamune'), []); assert.equal(b.b.feel.tamune, -1); const c = say(bar(), 'brenwyn', 'lead'); assert.deepEqual(ids(c, 'brenwyn'), []); assert.equal(c.b.feel.brenwyn, -1); });
test('Raein: the full fee under Brenwyn, none as the head, and a no after you told the gunners that you were wrong', () => {
  const fee = HANDS.find((h) => h.id === 'raein').fee, g = docked(), cr = g.credits; say(bar(g), 'brenwyn', 'under'); assert.equal(g.credits, cr - fee); assert.ok(g.hired.includes('raein')); assert.equal(g.crew, START.people + 1);
  const h = docked(); say(bar(h), 'brenwyn', 'lead'); assert.equal(h.credits, cr); assert.ok(h.hired.includes('raein')); const i = docked(), b = say(bar(i), 'tamune', 'wrong'); say(b, 'brenwyn', 'under'); assert.equal(i.hired.length, 0); assert.deepEqual(ids(b, 'brenwyn'), ['lead', 'none']);
});
test('Koa: a guide makes the job easier, the Hallorans pay with a favor, and silence changes only what you know', () => {
  const g = docked(), b = say(bar(g), 'koa', 'how', 'take'); assert.equal(g.rank().rank, JOB.rank); assert.ok(g.rank().guide); assert.ok(!b.here().includes('koa')); assert.equal(g.crew, START.people + 1); assert.match(Bar.office(g), /^Koa/);
  const h = docked(), t = h.tab.Halloran; say(bar(h), 'koa', 'how', 'tell'); assert.equal(h.tab.Halloran, t + FAVOR); assert.equal(h.rank().sure, JOB.sure); const i = docked(); say(bar(i), 'koa', 'how', 'quiet'); assert.equal(i.rank().sure, JOB.sure); assert.ok(Bar.office(i)); assert.equal(Bar.office(docked()), '');
});
test('nothing can be said twice', () => { const b = say(bar(), 'tamune', 'wrong', 'send|guns'); for (const a of ['wrong', 'right', 'saw', 'send|guns']) assert.equal(b.answer('tamune', a), false); const c = say(bar(), 'koa', 'how', 'tell'); assert.equal(c.answer('koa', 'tell'), false); });
