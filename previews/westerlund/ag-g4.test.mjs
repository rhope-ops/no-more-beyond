// AG-G4: Demiurge surplus makers (with own book source), Xenoform research improving human makers (never installed), and no endless trade-circle profit. Run: node --test previews/westerlund/ag-g4.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { DEMIURGE, TECH, yieldOf } from './eco-supply.js';
import { PARTS } from './parts.js';
import { WAGE } from './game-me.js';
import { load as design, save, put } from './ship-rules.js';

const sum = (o) => Object.entries(o || {}).filter(([g]) => g !== 'slag').reduce((n, [, v]) => n + v, 0);

function addMaker(g, partId = 'refine') {
  const s = g.w.ships[g.w.me.ship];
  let d = design(s.mods[0]);
  d = { ...d, parts: d.parts.filter(([id]) => id !== 'cargo') };
  const next = put(d, partId, 'person');
  assert.ok(next, `could fit ${partId}`);
  const mods = [save(next), ...s.mods.slice(1)];
  g.x('test').fit(g.w.me.ship, mods);
  return next;
}

function staffMakers(g) {
  const makers = g.ask('supply', 'makers', {});
  const ids = g.view().crew.crew.people.id;
  makers.forEach((m, i) => {
    if (ids[i] != null) g.act('crew', 'post', { id: ids[i], to: m.id });
  });
}

test('AG-G4: Demiurge piece boosts maker to 1.25x (max 500 kg/day per ship), names extra goods in book, and enforces 1 piece per ship', () => {
  const g = create({ seed: 1 }), x = g.x('test'), id = g.w.me.ship;
  addMaker(g, 'refine');
  // Put a second maker on board to verify 500 kg/day cap per ship
  const s = g.w.ships[id];
  let d = design(s.mods[0]);
  const d2 = put(d, 'farm', 'person');
  if (d2) x.fit(id, [save(d2)]);

  x.make(id, 'ore', 5000, 'test');
  x.make(id, 'supplies', 5000, 'test');
  x.make(id, 'gas', 500, 'test');
  staffMakers(g);

  // Before Demiurge piece: normal mass-conserving output
  const beforeMakers = g.ask('supply', 'makers', {});
  assert.ok(beforeMakers.length >= 1, 'at least one maker on board');
  const m0 = beforeMakers.find((m) => m.step === 'refinery');
  assert.ok(m0 && !m0.why, JSON.stringify(m0));
  assert.ok(sum(m0.out) < sum(m0.in), 'normal maker loses mass to slag');
  assert.equal(!!m0.demiurge, false);

  // Give ship one Demiurge piece via real ruin search -> study -> take
  while (!Object.keys(g.w.sys.demis.ruins).length) {
    const sr = g.act('demis', 'search', {});
    if (!sr.ok) break;
  }
  const ruinId = Object.keys(g.w.sys.demis.ruins).find((r) => g.w.sys.demis.ruins[r].piece);
  assert.ok(ruinId, 'found a ruin with a piece');
  g.w.ships[id].at = ruinId; g.w.me.at = ruinId;
  assert.equal(g.act('demis', 'study', {}).ok, true);
  assert.equal(g.act('demis', 'take', {}).ok, true);
  assert.equal(g.ask('demis', 'holds', {}).ship, id);

  // Enforce 1 Demiurge piece per ship: cannot take a second piece even if ruin has one
  g.w.sys.demis.ruins[ruinId].piece = 'lee';
  assert.equal(g.act('demis', 'take', {}).ok, false, 'refuses a second Demiurge piece');

  // After Demiurge piece: maker reports demiurge: true and 1.25x output <= 500 kg/day
  const afterMakers = g.ask('supply', 'makers', {});
  const dm = afterMakers.find((m) => m.step === 'refinery');
  assert.equal(dm.demiurge, true, 'maker uses Demiurge rule');
  const ratio = sum(dm.out) / sum(dm.in);
  assert.ok(Math.abs(ratio - DEMIURGE.gives) < 1e-6, `expected ${DEMIURGE.gives}, got ${ratio}`);
  assert.ok(sum(dm.out) <= DEMIURGE.most + 1e-6, `output ${sum(dm.out)} <= ${DEMIURGE.most}`);

  // Start all makers and run 1 day
  for (const m of afterMakers) assert.equal(g.act('supply', 'work', { id: m.id, on: true }).ok, true);
  const plate0 = g.w.ships[id].hold.plate || 0, parts0 = g.w.ships[id].hold.parts || 0;
  const food0 = g.w.ships[id].hold.food || 0;
  g.days(1);
  if (g.w.fight) g.end({ won: null });
  const totalDemiBook = Object.values(g.w.book).reduce((n, b) => n + (b.demiurge || 0), 0);
  assert.ok(totalDemiBook > 0, 'books name Demiurge extra goods as their own source');
  assert.ok(totalDemiBook <= DEMIURGE.most * (1 - 1 / DEMIURGE.gives) + 1e-3, `surplus ${totalDemiBook} capped by 1 piece/ship`);
  assert.ok((g.w.book.plate?.demiurge || 0) > 0, 'plate book has demiurge source');
  assert.ok((g.w.ships[id].hold.plate || 0) > plate0 || (g.w.ships[id].hold.parts || 0) > parts0 || (g.w.ships[id].hold.food || 0) > food0);
  assert.ok(g.balance() < 1e-9, `balance ${g.balance()}`);

  // Save/load preserves demiurge book line
  const loaded = open(g.save());
  assert.equal(loaded.w.book.plate.demiurge, g.w.book.plate.demiurge);
  assert.ok(loaded.balance() < 1e-9);
});

test('AG-G4: studied Xenoform piece opens better human makers (tech xeno), and no Xenoform piece can be installed', () => {
  // No Xenoform part is installable
  assert.equal(Object.values(PARTS).some((p) => p.from === 'xft'), false, 'no xft part in PARTS');

  const g = create({ seed: 2 }), x = g.x('test'), id = g.w.me.ship;
  x.set('me', { faction: 'exu' }); // usual tech (not uic/nmb)
  addMaker(g, 'refine');
  x.make(id, 'ore', 5000, 'test');
  x.make(id, 'gas', 500, 'test');
  staffMakers(g);

  assert.equal(g.ask('research', 'xeno', { f: 'me' }), 0);
  const mBefore = g.ask('supply', 'makers', {}).find((m) => m.step === 'refinery');
  assert.ok(mBefore && !mBefore.why, JSON.stringify(mBefore));
  const outBefore = sum(mBefore.out);

  // Open own lab, bring a xenotech piece, finish a xeno:* topic
  x.pay(null, 'me', 1e6, 'test');
  assert.equal(g.act('research', 'open', {}).ok, true);
  x.make(id, 'xenotech', 1000, 'test');
  assert.equal(g.act('research', 'bring', { good: 'xenotech', to: 'lab' }).ok, true);
  // Hire researchers and supply salvage, finish prerequisite topic, then study the xeno:* topic cleanly
  assert.equal(g.act('research', 'hire', { people: 180 }).ok, true);
  x.make(id, 'salvage', 5000, 'test');
  assert.equal(g.act('research', 'bring', { good: 'salvage', to: 'lab' }).ok, true);
  const xTopic = Object.keys(g.w.sys.research.own.lab.proof).find((k) => k.startsWith('xft:'))?.slice(4);
  assert.ok(xTopic, 'lab received xeno sample');
  const topicId = `xeno:${xTopic}`;
  // Study any open prerequisite until xeno:* becomes open, then pick and finish it
  for (let round = 0; round < 6 && !g.view().research.own.open.some((t) => t.id === topicId); round++) {
    const firstOpen = g.view().research.own.open.sort((a, b) => a.days - b.days)[0];
    assert.ok(firstOpen, 'has an open prerequisite topic');
    assert.equal(g.act('research', 'pick', { topic: firstOpen.id }).ok, true);
    for (let d = 0; d < firstOpen.days + 5 && g.view().research.own.now; d++) {
      g.days(1);
      if (g.w.fight) g.end({ won: null });
    }
  }
  assert.equal(g.act('research', 'pick', { topic: topicId }).ok, true, `could pick ${topicId}`);
  for (let d = 0; d < 200 && g.ask('research', 'xeno', { f: 'me' }) === 0; d++) {
    g.days(1);
    if (g.w.fight) g.end({ won: null });
  }

  assert.ok(g.ask('research', 'xeno', { f: 'me' }) >= 1, 'research reports studied xeno piece');
  const mAfter = g.ask('supply', 'makers', {}).find((m) => m.step === 'refinery');
  assert.equal(mAfter.tech, 'xeno', 'maker uses human xeno-derived tech');
  assert.ok(sum(mAfter.out) > outBefore * 1.2, `expected higher yield (${sum(mAfter.out)} vs ${outBefore})`);
  assert.ok(sum(mAfter.out) <= sum(mAfter.in) + 1e-6, 'human xeno-derived maker still conserves mass');
  assert.ok(TECH.xeno < 1 && yieldOf({ step: 'refinery', form: 0, tech: 'xeno' }) > yieldOf({ step: 'refinery', form: 0, tech: 'usual' }));
  assert.equal(g.w.book.plate?.demiurge, undefined, 'xeno study does not create Demiurge surplus');
  assert.ok(g.balance() < 1e-9);
});

test('AG-G4: 100 turns of any circle of trades make no endless profit', () => {
  const g = create({ seed: 3 }), x = g.x('test'), id = g.w.me.ship, at = g.w.ships[id].at;
  x.pay(null, 'me', 500000, 'test');
  const goods = ['ore', 'ice', 'plate', 'parts', 'supplies', 'fuel', 'food', 'rare', 'electronics'];
  // 1. 100 turns of buy -> sell circle at the same port
  for (const good of goods) {
    const startCr = g.w.money.me;
    for (let i = 0; i < 100; i++) {
      const b = g.act('trade', 'buy', { good, kg: 5000 });
      if (b.ok) g.act('trade', 'sell', { good, kg: 5000 });
    }
    assert.ok(g.w.money.me <= startCr, `same-port circle on ${good} gained ${g.w.money.me - startCr} cr`);
  }
  // 2. 100 days of buy raw -> Demiurge maker -> sell output (bounded, not endless profit)
  addMaker(g, 'fab'); // highest value step: electronics
  staffMakers(g);
  g.w.sys.demis.piece = { id: 'spring', ship: id, rest: 0 };
  x.fit(id, [...g.w.ships[id].mods, 'demi-spring']);
  x.make(id, 'gas', 2000, 'test');
  const m = g.ask('supply', 'makers', {}).find((q) => q.step === 'electronics');
  assert.ok(m, 'electronics maker present');
  assert.equal(g.act('supply', 'work', { id: m.id, on: true }).ok, true);
  // Ensure port has raw inputs for 100 days
  x.make(at, 'rare', 5e4, 'test');
  x.make(at, 'parts', 5e5, 'test');
  const cr0 = g.w.money.me;
  for (let d = 0; d < 100; d++) {
    g.w.ships[id].at = at; g.w.me.at = at; g.w.sys.me.meet = null;
    const needRare = Math.max(0, 40 - (g.w.ships[id].hold.rare || 0));
    const needParts = Math.max(0, 365 - (g.w.ships[id].hold.parts || 0));
    if (needRare > 1) g.act('trade', 'buy', { good: 'rare', kg: needRare });
    if (needParts > 1) g.act('trade', 'buy', { good: 'parts', kg: needParts });
    g.days(1);
    if (g.w.fight) g.end({ won: null });
    g.w.ships[id].at = at; g.w.me.at = at; g.w.sys.me.meet = null;
    if ((g.w.ships[id].hold.electronics || 0) > 0) g.act('trade', 'sell', { good: 'electronics', kg: 1e9 });
  }
  assert.ok((g.w.book.electronics?.demiurge || 0) > 0, 'Demiurge electronics surplus recorded in book');
  const perDay = (g.w.money.me - cr0) / 100;
  assert.ok(perDay < WAGE / 10, `Demiurge maker circle earned ${perDay.toFixed(1)} cr/day (must be < ${WAGE / 10})`);
  assert.ok(g.balance() < 1e-9, `balance ${g.balance()}`);
});

// what a module makes in a day at full speed, with and without the piece
const daily = (g, parts, { piece = false, fill = false, on = 1 } = {}) => {
  const x = g.x('test'), id = g.w.me.ship; let d = design(g.w.ships[id].mods[0]); d = { ...d, n: 60, parts: d.parts.filter(([p]) => p !== 'cargo') };
  for (const p of parts) { d = put(d, p, 'person'); assert.ok(d, `could fit ${p}`); }
  x.fit(id, [save(d), ...(piece ? ['demi-spring'] : [])]); if (piece) g.w.sys.demis.piece = { id: 'spring', ship: id, rest: 0 };
  for (const [k, kg] of Object.entries({ ore: 40000, ice: 40000, gas: 300, supplies: 4000 })) x.make(id, k, kg, 'test'); g.drain();
  if (fill) { const r = g.view().me.ship.room; if (r > 0) x.make(id, 'salvage', r, 'test'); }
  const m = g.ask('supply', 'makers', {}), ids = g.view().crew.crew.people.id; ids.forEach((q, i) => g.act('crew', 'post', { id: q, to: m[i % m.length].id }));
  for (const q of m.slice(0, on)) assert.equal(g.act('supply', 'work', { id: q.id, on: true }).ok, true); return g.ask('supply', 'makers', {});
};
test('AG-G4: a Demiurge piece never makes a maker worse: a large one, a second one, and one with a full hold keep their normal output', () => {
  for (const o of [{ parts: ['refine'] }, { parts: ['refine2'] }, { parts: ['icer'] }, { parts: ['refine', 'icer'], on: 2 }, { parts: ['refine2', 'icer'], on: 2 }, { parts: ['refine'], fill: true }]) {
    const a = daily(create({ seed: 1 }), o.parts, o), b = daily(create({ seed: 1 }), o.parts, { ...o, piece: true }); let ran = 0;
    b.forEach((m, i) => { if (a[i].why) return; ran++; assert.equal(m.why, undefined, `${JSON.stringify(o)} ${m.step}: ${m.why}`); assert.ok(sum(m.out) >= sum(a[i].out) - 1e-6, `${JSON.stringify(o)} ${m.step}: ${sum(a[i].out)} kg without the piece, ${sum(m.out)} with it`); }); assert.ok(ran, JSON.stringify(a));
    assert.ok(b.filter((m) => m.demiurge).reduce((n, m) => n + sum(m.out), 0) <= DEMIURGE.most + 1e-6);
  }
});
