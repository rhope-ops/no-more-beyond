// AG-G3: Sandbox start with all 20 backgrounds, runsave/NG+ integration, one first tank of nevenite, and 60-day survival. Run: node --test previews/westerlund/ag-g3.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open, SYSTEMS } from './game-systems.js';
import { serve } from './game-serve.js';
import { BACKGROUNDS } from './backgrounds.js';
import { fresh as freshRun } from './runsave.js';
import { leave, stay } from './run.js';
import { play } from './game-bot.js';
import { CONTENT } from './content.js';

const dice = (g) => { let n = 0; return () => { const t = Math.sin(g.w.day * 12.9898 + ++n * 78.233 + g.w.seed) * 43758.5453; return t - Math.floor(t); }; };

test('AG-G3: story is in SYSTEMS, serve("new") applies any background in sandbox mode, and the first tank of nevenite is given one time', () => {
  assert.ok(SYSTEMS.some((s) => s.id === 'story'), 'story is in SYSTEMS');

  const r1 = serve('new', { seed: 1, bg: 'exu.officer', sandbox: true });
  assert.equal(r1.a?.ok, true, r1.a?.why);
  assert.equal(r1.view.story.bg, 'exu.officer');
  assert.equal(r1.view.story.mode, 'sandbox');
  assert.equal(r1.view.me.credits, 12000);
  assert.equal(r1.view.me.ship.crew, 24);
  assert.equal(r1.view.me.faction, 'exu');
  assert.ok(r1.view.me.standing.exu.n > 0 && r1.view.me.standing.gfd.n < 0);

  // The coordinator, 2026-12-24: the first tank belongs to the player, as the ship does, so there is no loan that can turn into money. It is given exactly one time
  const g = create({ seed: 1 });
  assert.equal(g.act('story', 'begin', { bg: 'none.trader', sandbox: true }).ok, true);
  assert.equal(g.w.me.faction, null);
  assert.equal(g.w.money.me, 4000);
  const s = g.w.ships[g.w.me.ship], nev = s.hold.nevenite || 0;
  assert.ok(nev > 0, 'starting ship has nevenite');
  assert.equal(g.w.sys.story.state.debt, BACKGROUNDS['none.trader'].debt, 'the tank is in no debt');
  // Dock at a welcoming port that buys nevenite and try selling the starting tank
  const port = Object.keys(g.w.places).find((p) => g.w.places[p].own === 'spc' && g.w.places[p].kind !== 'gate');
  g.w.ships[g.w.me.ship].at = port; g.w.me.at = port;
  const crBefore = Math.floor(g.w.money.me);
  const sold = g.act('trade', 'sell', { good: 'nevenite', kg: nev });
  assert.equal(sold.ok, true, sold.why);
  assert.equal(Math.floor(g.w.money.me), crBefore + sold.credits);
  const left = () => g.w.ships[g.w.me.ship].hold.nevenite || 0, dry = left(); assert.ok(dry < 1); assert.equal(g.act('story', 'begin', { bg: 'exu.officer', sandbox: true }).ok, false, 'no change of background'); const again = open(g.save()); again.days(3); assert.ok((again.w.ships[again.w.me.ship].hold.nevenite || 0) <= dry, 'a save and a load give no second tank');
  assert.ok(g.balance() < 1e-9);
});

test('AG-G3: sandbox can be left and continued, and only an ended campaign raises New Game+', () => {
  const meta0 = freshRun();
  assert.equal(meta0.run, 1);

  // 1. Start a sandbox, play 10 days, save, close, continue
  const g = create({ seed: 2 });
  assert.equal(g.act('story', 'begin', { bg: 'gfd.heir', sandbox: true }).ok, true);
  g.days(10);
  if (g.w.fight) g.end({ won: null });
  const saved = g.save();
  const resumed = open(saved);
  assert.equal(resumed.w.day, g.w.day);
  assert.equal(resumed.view().story.bg, 'gfd.heir');
  assert.equal(resumed.view().story.mode, 'sandbox');
  assert.equal(resumed.w.money.me, g.w.money.me);
  assert.equal(resumed.w.me.ship, g.w.me.ship);

  // Leaving an unended sandbox does NOT raise NG+
  const mUnended = resumed.ask('story', 'runSave', { save: meta0 });
  assert.ok(mUnended, 'story.runSave returns runsave object');
  assert.equal(mUnended.run, 1, 'leaving unended sandbox keeps run = 1');

  // Save/load determinism: continuing from a save gives identical state to running straight through
  const gDet = create({ seed: 2 });
  assert.equal(gDet.act('story', 'begin', { bg: 'gfd.heir', sandbox: true }).ok, true);
  gDet.days(10);
  if (gDet.w.fight) gDet.end({ won: null });
  gDet.days(5);
  resumed.days(5);
  assert.equal(resumed.save(), gDet.save(), 'save/load determinism matches uninterrupted run');

  // Ending a sandbox at the home world does NOT raise NG+, and preserves carried-in points when crew.points is 0
  const metaPts = { ...meta0, points: 10 };
  const R = resumed.w.sys.run;
  R.state = { ...R.state, done: Object.values(R.run.threads).flat().map((s) => s.id) };
  R.state = leave(R.run, R.state);
  assert.equal(resumed.ask('run', 'ended', {}), true);
  assert.equal(resumed.ask('run', 'campaign', {}), false);
  const mSandEnd = resumed.ask('story', 'runSave', { save: metaPts });
  assert.equal(mSandEnd.run, 1, 'ended sandbox does NOT raise New Game+');
  assert.ok(mSandEnd.points > 0, `carried-in points preserved on run end (got ${mSandEnd.points})`);

  // 2. Ending a campaign DOES raise NG+ from 1 to 2
  const c = create({ seed: 3 });
  assert.equal(c.act('story', 'begin', { bg: 'exu.officer', sandbox: false, save: metaPts }).ok, true);
  c.days(1);
  if (c.w.fight) c.end({ won: null });
  const Rc = c.w.sys.run;
  Rc.state = { ...Rc.state, done: Object.values(Rc.run.threads).flat().map((s) => s.id) };
  // Stay keeps campaign origin; leaving later raises NG+
  Rc.state = stay(Rc.run, Rc.state);
  assert.equal(c.ask('story', 'runSave', { save: metaPts }).run, 1, 'staying (not ended) keeps run = 1');
  Rc.state = leave(Rc.run, Rc.state);
  const mCampEnd = c.ask('story', 'runSave', { save: metaPts });
  assert.equal(mCampEnd.run, 2, 'ended campaign raises New Game+ to 2');
  assert.ok(mCampEnd.points >= 5, `campaign NG+ keeps carried-in share (${mCampEnd.points})`);

  // 3. All 4 Spacers Guild families apply their family ship & start cleanly
  for (const [fam, info] of Object.entries(BACKGROUNDS['spc.born'].families)) {
    const rf = serve('new', { seed: 2, bg: 'spc.born', family: fam, sandbox: true });
    assert.equal(rf.a?.ok, true, `${fam}: ${rf.a?.why}`);
    // the coordinator, 2026-12-24: a background starts with a builder design that stands for the hull of the family, so the Yard and the hub know it (it was the hull itself)
    assert.equal(rf.view.me.ship.hull, 'yard:small', `${fam} hull`); assert.equal(rf.view.me.ship.name, CONTENT.find(([id]) => id === info.ship)[1], `${fam} name`); assert.ok(rf.view.yard.design && rf.view.hub, `${fam}: no Yard or hub`);
  }
});

test('AG-G3: all 20 backgrounds start with one full tank of their own and live 60 days in sandbox mode', () => {
  const keys = Object.keys(BACKGROUNDS);
  assert.equal(keys.length, 20, '20 backgrounds');
  for (const bg of keys) {
    const g = create({ seed: 1 });
    const a = g.act('story', 'begin', { bg, sandbox: true });
    assert.equal(a.ok, true, `${bg}: ${a.why}`);
    const s0 = g.w.ships[g.w.me.ship], nev0 = s0.hold.nevenite || 0;
    assert.equal(nev0, 260, `${bg}: a full tank`); assert.equal(g.w.sys.story.state.debt, BACKGROUNDS[bg].debt, `${bg}: no debt for it`);
    const r = play(g, 60, { r: dice(g) });
    const s = g.w.ships[g.w.me.ship];
    assert.ok(g.w.day >= 60, `${bg}: day ${g.w.day}`);
    assert.equal(r.stuck, 0, `${bg}: stuck ${r.stuck}`);
    assert.ok(s && s.state === 'fit', `${bg}: ship state ${s?.state}`);
    assert.ok(g.balance() < 1e-9, `${bg}: balance ${g.balance()}`);
  }
});
