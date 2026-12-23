// node --test previews/westerlund/makers.test.mjs   Makers and grades of modules: guns and shields. The plan: docs/tasks/westerlund-makers.md. The order of strength: strength.test.mjs and node strength.mjs check
import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, better } from './parts.js';
import { MAKERS, GRADES, TOP, crafted, usual, signed, sayOf, priceOf, forceOf, familyOf } from './makers.js';
import { dress } from './intel.js';
import { HULLS } from './intel-data.js';
import { join } from './shipdata.js';
import { Battle, duel, SHIELD } from './battle.js';
import { SHIPS } from './battle-ships.js';
const log = (a, b, o = {}) => duel(a, b, ['full', 'full'], { seed: 4, sims: false, turns: 12, ...o }), all = Object.keys(PARTS), fam = (k) => all.filter((id) => familyOf(PARTS[id]) === k);

test('a part without a maker has exactly the numbers of parts.js, and a fight without makers is the same', () => { for (const id of all) for (const f of [1, 2.3]) { assert.deepEqual(crafted(PARTS[id], {}, f), better(PARTS[id], f)); assert.deepEqual(crafted(PARTS[id], { maker: null, grade: 1 }, f), better(PARTS[id], f)); } const [a, b] = SHIPS, plain = (s) => ({ ...s, parts: s.parts.map((p) => ({ ...p, maker: null, grade: 1 })) }); assert.equal(JSON.stringify(log(a, b).log), JSON.stringify(log(plain(a), plain(b)).log)); });
test('each maker is good at something and poor at something, and no maker is the best in all; each has a reason', () => {
  const best = {}; for (const k of ['rail', 'light', 'shield']) { const v = Object.keys(MAKERS).map((f) => { const S = MAKERS[f][k] || {}; return [f, k === 'shield' ? (S.store || 1) * (S.cool || 1) ** .5 / (S.wear ? 1.2 : 1) : (S.beam || 1) / (S.spread || 1) ** .5 / (k === 'light' ? (S.mw || 1) ** .5 : 1) * (k === 'rail' ? (S.mw || 1) * (S.quick || 1) : 1)]; }).sort((a, b) => b[1] - a[1]); best[k] = v[0][0]; assert.ok(v[0][1] >= v[4][1] * 1.15, `${k}: ${v[0]} against ${v[4]}`); } assert.equal(new Set(Object.values(best)).size, 3, JSON.stringify(best)); for (const f in MAKERS) assert.ok(MAKERS[f].say.length < 90 && MAKERS[f].name, f);
});
test('each grade changes what the player can see: one short sentence, a choice at the third, and a number or an event of the fight', () => {
  for (const [k, G] of Object.entries(GRADES)) { const id = fam(k)[0], T = PARTS[id]; for (let g = 2; g <= TOP; g++) for (const perk of g === 3 ? ['a', 'b'] : [undefined]) { const s = g === 3 ? G[3][perk] : G[g]; assert.ok(s.text.length < 90 && /\.$/.test(s.text)); assert.notDeepEqual(crafted(T, { grade: g, perk }), crafted(T, { grade: g - 1, perk })); } } });
test('the fight reads each field: first shot, loading, spread, depth of a slug, coming back, burned coils', () => {
  const R = SHIPS.find((s) => s.parts.some((p) => p.arm === 'rail') && s.parts.some((p) => p.kind === 'shield')), put = (k, q) => ({ ...R, parts: R.parts.map((p) => (familyOf(PARTS[p.part]) === k ? { ...p, ...q } : p)) }), first = (s) => { const b = new Battle([s, R], { seed: 2, sims: false }), l = b.sides[0].P.filter((p) => p.arm === 'rail'); return l.map((p) => p.cap / p.need); };
  assert.ok(first(put('rail', { grade: 2 })).every((x) => x === 1)); const b = (q) => new Battle([put('rail', q), R], { seed: 2, sims: false }).sides[0].P.find((p) => p.arm === 'rail'), p0 = b({ grade: 2 }), p1 = b({ grade: 3, perk: 'b' }); assert.ok(Math.abs(p1.shot.J - p0.shot.J) < 1e-6 * p0.shot.J, 'the same slug'); assert.ok(Math.abs(p1.mw / p0.mw - 1.3) < 1e-9, 'more power, so it loads faster'); const B = new Battle([put('rail', { grade: 3, perk: 'a' }), R], { seed: 2, sims: false }), C = new Battle([R, R], { seed: 2, sims: false }), sp = (q) => q.spread(q.sides[0], q.sides[0].P.find((p) => p.arm === 'rail')); assert.ok(Math.abs(sp(B) / sp(C) - .5) < 1e-9);
  const S = (q) => new Battle([put('shield', q), R], { seed: 2, sims: false }), s3 = S({ grade: 3, perk: 'a' }), s4 = S({ grade: 4, perk: 'a' }), s1 = S({}); assert.equal(s3.sides[0].back, .25); assert.equal(s1.sides[0].back, SHIELD.back); for (const q of [s4, s1]) q.fail(q.sides[0]); assert.ok(s1.sides[0].shields[0].hurt > .1); assert.equal(s4.sides[0].shields[0].hurt, 0); assert.equal(s4.sides[0].back, .25);
});
test('ships of factions carry the modules of their maker; a mixed group keeps the force of each part; Xenoforms and unknown hulls stay', () => {
  for (const h of Object.values(HULLS)) { const s = signed(dress(h.id), h.fleet, true), l = s.parts.filter((p) => familyOf(PARTS[p.part])); if (MAKERS[h.fleet]) assert.ok(l.every((p) => p.maker === h.fleet && p.grade >= 1), h.id); else assert.ok(l.every((p) => !p.maker), h.id); } const a = dress(Object.keys(HULLS).find((k) => k.startsWith('nmb') && HULLS[k].cls === 1)), one = { ...a, parts: a.parts.map((p, i) => (i ? p : { ...p, level: 7 })) }; assert.equal(join([one, a]).parts[0].level, 7); assert.equal(join([one, a]).parts[1].level, a.level); assert.equal(signed(a).parts.length, a.parts.length);
});
test('what the player reads: finished sentences with units, no multiplier; a better module is dearer, a poor one cheaper, and what it draws is said', () => {
  for (const f in MAKERS) for (const id of ['rail', 'laser', 'beam', 'emp', 'shield', 'rail2', 'score']) { const c = PARTS[id].over ? 1 : 0, q = { part: id, ...usual(f, c, PARTS[id]), level: forceOf(f, c) }, s = sayOf(q); for (const t of [s.gain, s.perk, s.cost]) if (t) assert.ok(/\.$/.test(t) && t.length < 90 && !/NaN|undefined|times|x\d/.test(t), `${f} ${id}: ${t}`); assert.ok(priceOf(q) > 0); }
  const nmb = { part: 'shield', ...usual('nmb', 0, PARTS.shield), level: forceOf('nmb', 0) }, poor = { part: 'rail', ...usual('spc', 0, PARTS.rail), level: forceOf('spc', 0) }; assert.ok(priceOf(nmb) > 3 && priceOf(poor) < 1); assert.match(sayOf(nmb).cost, /MW more/); assert.equal(sayOf(poor).gain, null); assert.deepEqual(sayOf({ part: 'rail' }), { gain: null, perk: null, cost: null });
});
test('damaged data of a module does no harm', () => { for (const q of [{ maker: 'nobody' }, { maker: 'constructor' }, { grade: 99 }, { grade: 3 }, { grade: 3, perk: 'zz' }, { maker: 'nmb' }]) for (const id of ['rail', 'laser', 'shield', 'berths']) for (const v of Object.values(crafted(PARTS[id], q, 1.5))) assert.ok(typeof v !== 'number' || Number.isFinite(v)); assert.doesNotThrow(() => sayOf({ part: 'nothing' })); });
test('reactors and drives: shapes, grades 2 to 4, sayOf, priceOf, and table (d) limit', async () => {
  for (const id of ['reactor1', 'drive2']) {
    const T = PARTS[id], base = crafted(T, {}, 1);
    assert.ok(crafted(T, { grade: 2 }).heat < base.heat, `${id} grade 2 lowers heat`);
    assert.notDeepEqual(crafted(T, { grade: 3, perk: 'a' }), crafted(T, { grade: 3, perk: 'b' }));
    if (id === 'reactor1') {
      assert.equal(crafted(T, { grade: 4 }).restart, true);
      assert.ok(crafted(T, { maker: 'gfd' }).heat > base.heat);
      assert.ok(crafted(T, { maker: 'jsn' }).glow < 1);
    } else {
      assert.equal(crafted(T, { grade: 4 }).jumpSoon, 5);
      assert.ok(crafted(T, { maker: 'nmb' }).thrust < base.thrust);
      assert.ok(crafted(T, { maker: 'asi' }).thrust > base.thrust);
    }
    for (const f in MAKERS) {
      const q = { part: id, ...usual(f, 0, T), level: forceOf(f, 0) }, s = sayOf(q);
      for (const t of [s.gain, s.perk, s.cost]) if (t) assert.ok(/\.$/.test(t) && t.length < 90 && !/NaN|undefined|times|x\d/.test(t), `${f} ${id}: ${t}`);
      assert.ok(priceOf(q) > 0);
    }
  }
  const score = {
    rail: (S) => (S.mw || 1) * (S.quick || 1) / (S.spread || 1) ** .5,
    light: (S) => (S.beam || 1) / (S.spread || 1) ** .5 / (S.mw || 1) ** .5,
    shield: (S) => (S.store || 1) * (S.cool || 1) ** .5 / (S.wear ? 1.2 : 1),
    reactor: (S) => (S.out || 1) / ((S.heat || 1) ** .5 * (S.glow || 1) ** .5),
    drive: (S) => (S.thrust || 1) * (S.propellant || 1) ** .5 / (S.heat || 1) ** .5,
  };
  const wins = {};
  for (const k of Object.keys(score)) {
    const best = Object.keys(MAKERS).map((f) => [f, score[k](MAKERS[f][k] || {})]).sort((a, b) => b[1] - a[1])[0][0];
    wins[best] = (wins[best] || 0) + 1;
  }
  assert.ok(Object.values(wins).every((n) => n <= 2), `table (d) violated: ${JSON.stringify(wins)}`);
  const { ON } = await import('./makers.js');
  assert.equal(ON, false, 'L7: ON must remain false in commit');
});
test('head 2: studying unlocks maker shapes, craft topics unlock grades, built grades use level 1 and stay out of salvage', async () => {
  const { create } = await import('./game-systems.js');
  const g = create({ seed: 3 }), w = g.w, x = g.x('test'), s = w.ships[w.me.ship], at = w.me.at;
  x.pay(null, 'me', 1e7);
  // Seed a foreign module in port and study it
  const added = g.w.sys.yard;
  x.say('module.saved', { ship: null, at, part: 'lance', share: 1, hurt: 0, kg: 4000, tier: 'complex', cls: 0, level: 4, maker: 'cng', grade: 3, perk: 'a', fleet: 'cng', from: 'test-wreck' });
  g.drain();
  const mod = added.mods.find((m) => m.from === 'test-wreck');
  assert.ok(mod);
  assert.equal(g.ask('research', 'makers', { f: 'me' }).includes('cng'), false);
  const st = g.act('yard', 'study', { id: mod.id });
  assert.equal(st.ok, true);
  assert.equal(g.ask('research', 'makers', { f: 'me' }).includes('cng'), true);
  // Before research, grade 2 is refused
  const design = s.mods[0];
  const bad = g.act('yard', 'price', { design, built: [{ seat: 'laser.10.2', maker: 'cng', grade: 2 }] });
  assert.equal(bad.ok, false);
  assert.match(bad.why, /grade 1/);
  // Unlock craft:light:1 in own lab -> grade 2 allowed, grade 3 still refused
  assert.equal(g.act('research', 'open').ok, true);
  w.sys.research.own.lab.done['craft:light:1'] = w.day;
  assert.equal(g.ask('research', 'grade', { f: 'me', part: 'laser' }), 2);
  const bad3 = g.act('yard', 'price', { design, built: [{ seat: 'laser.10.2', maker: 'cng', grade: 3 }] });
  assert.equal(bad3.ok, false);
  // Unlearned maker still refused
  const badM = g.act('yard', 'price', { design, built: [{ seat: 'laser.10.2', maker: 'asi', grade: 2 }] });
  assert.equal(badM.ok, false);
  // Valid own grade costs more than plain refit, forces level: 1 (never copies 4), and sets built: true
  const baseP = g.act('yard', 'price', { design });
  const upP = g.act('yard', 'price', { design, built: [{ seat: 'laser.10.2', maker: 'cng', grade: 2 }] });
  assert.equal(upP.ok, true);
  assert.ok(upP.cost > baseP.cost);
  const rf = g.act('yard', 'refit', { design, built: [{ seat: 'laser.10.2', maker: 'cng', grade: 2 }] });
  assert.equal(rf.ok, true, rf.why);
  const bm = (w.sys.yard.jobs[0]?.set || w.sys.yard.fitted[w.me.ship] || []).find((m) => m.seat === 'laser.10.2');
  assert.ok(bm);
  assert.equal(bm.level, 1);
  assert.equal(bm.built, true);
  assert.equal(bm.maker, 'cng');
  assert.equal(bm.grade, 2);
  // Removing a built mark via loose() never puts it into the saved module list
  const { loose } = await import('./yard-modules.js');
  const beforeN = w.sys.yard.mods.length;
  loose(w, w.sys.yard, x, w.me.ship, [bm]);
  assert.equal(w.sys.yard.mods.length, beforeN);
  // Regression: a non-built saved module occupying bm.seat must not be silently deleted by a built refit
  w.sys.yard.jobs = [];
  w.ships[w.me.ship].state = 'fit';
  const savedMark = { part: 'laser', share: 1, level: 3, maker: 'cng', grade: 3, perk: 'a', hurt: 0, kg: 60000, fleet: 'cng', from: 'keep-me', mine: false, seat: 'laser.10.2' };
  w.sys.yard.fitted[w.me.ship] = [savedMark];
  const clash = g.act('yard', 'refit', { design, built: [{ seat: 'laser.10.2', maker: 'cng', grade: 2 }] });
  assert.equal(clash.ok, false);
  assert.match(clash.why, /saved module/);
  assert.equal(w.sys.yard.fitted[w.me.ship][0].from, 'keep-me');
});
