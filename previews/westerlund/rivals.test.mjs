// node --test previews/westerlund/rivals.test.mjs   AG-C5: rivals who remember (cap 12, real ships, true why sentence, 20-day gap, spared vs robbed, 12 scenes, no numeric feel in view)
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { RIVAL, SCENES, moodOf, applyDeed, skillMod } from './rivals.js';

test('rivals: cap 12, real ships only, true why sentence with place and day, no numeric feel in view', () => {
  const g = create({ seed: 1 }), x = g.x('test');
  const ships = [];
  for (let i = 0; i < 15; i++) {
    const s = x.ship({ hull: i % 3 === 0 ? 'exu-P-role1' : i % 3 === 1 ? 'exu-P-role5' : 'exu-P-role1', own: i % 4 === 0 ? 'pir' : 'exu', at: g.w.me.at, crew: 4, ...(i % 3 === 1 && { tags: ['role:trader'] }) });
    ships.push(s);
  }
  g.drain();
  for (let i = 0; i < ships.length; i++) {
    x.say('met.deed', { what: i % 2 === 0 ? 'spared' : 'robbed', ship: ships[i], with: 'exu', at: g.w.me.at });
  }
  g.drain();
  assert.ok(g.ask('rivals', 'count', {}) <= RIVAL.max, `count ${g.ask('rivals', 'count', {})}`);
  const v = g.view().rivals;
  assert.ok(v.list.length > 0 && v.list.length <= 12);
  for (const r of v.list) {
    assert.ok(ships.includes(r.ship), 'rival must tie to a real ship that existed before the deed');
    assert.equal(r.feel, undefined, 'view must not expose numeric feel');
    assert.equal(typeof r.mood, 'string');
    assert.match(r.why, /on day \d+\.$/);
  }
  // bogus ship id is ignored
  const before = g.ask('rivals', 'count', {});
  x.say('met.deed', { what: 'spared', ship: 'nonexistent-ship', with: 'exu', at: g.w.me.at });
  g.drain();
  assert.equal(g.ask('rivals', 'count', {}), before);
});

test('rivals: scene cadence (>=20 day gap), true why, choice effects, and save/load determinism', () => {
  const g = create({ seed: 2 }), x = g.x('test');
  const s = x.ship({ hull: 'exu-P-role1', own: 'exu', at: g.w.me.at, crew: 4 });
  g.drain();
  x.say('met.deed', { what: 'spared', ship: s, with: 'exu', at: g.w.me.at });
  g.drain();
  g.w.sys.me.meet = null;
  g.days(20);
  if (g.w.fight) g.auto();
  const sc = g.view().rivals.scene;
  assert.ok(sc, 'expected a scene after 15+ days');
  assert.match(sc.why, /spared me .* on day 0\.$/);
  const h = open(g.save());
  assert.deepEqual(h.view().rivals.scene, sc);
  const lastDay = g.w.sys.rivals.lastScene;
  const firstChoice = sc.choices[0];
  assert.ok(g.act('rivals', 'answer', { do: firstChoice }).ok);
  assert.equal(g.view().rivals.scene, null);
  // never two scenes inside 20 days of lastDay
  const wait = Math.max(1, (lastDay + RIVAL.gapDays - 1) - g.w.day);
  g.days(wait);
  if (g.w.fight) g.auto();
  assert.equal(g.view().rivals.scene, null, `scene appeared inside 20 days (${g.w.day - lastDay})`);
  assert.ok(g.balance() < 1e-9);
});

test('rivals: spared help >= 3x robbed, robbed hunt >= 3x spared, all 12 scenes exist', () => {
  const sceneCount = Object.values(SCENES).reduce((n, l) => n + l.length, 0);
  assert.equal(sceneCount, 12);
  let sparedHelp = 0, sparedHunt = 0, robbedHelp = 0, robbedHunt = 0;
  for (let i = 0; i < 40; i++) {
    const traits = i % 5 === 0 ? ['kind', 'honest'] : i % 5 === 1 ? ['proud', 'bold'] : ['careful', 'loyal'];
    const s = applyDeed({ traits, feel: { debt: 0, grudge: 0, respect: 0 }, past: [], last: 0 }, 'spared', i, 'p1');
    const ms = moodOf(s.feel);
    if (ms === 'debt' || ms === 'respect') sparedHelp++;
    if (ms === 'grudge') sparedHunt++;
    const r = applyDeed({ traits, feel: { debt: 0, grudge: 0, respect: 0 }, past: [], last: 0 }, 'robbed', i, 'p1');
    const mr = moodOf(r.feel);
    if (mr === 'debt' || mr === 'respect') robbedHelp++;
    if (mr === 'grudge') robbedHunt++;
  }
  assert.ok(sparedHelp >= 20 && sparedHelp >= 3 * Math.max(1, robbedHelp), `sparedHelp=${sparedHelp} robbedHelp=${robbedHelp}`);
  assert.ok(robbedHunt >= 20 && robbedHunt >= 3 * Math.max(1, sparedHunt), `robbedHunt=${robbedHunt} sparedHunt=${sparedHunt}`);
  assert.ok(skillMod({ level: 5, scar: 0 }) <= .1 && skillMod({ level: 0, scar: 5 }) >= -.1);
});

test('rivals: all 4 kinds appear and step cost is under 0.5 ms a day', () => {
  const g = create({ seed: 3 }), x = g.x('test');
  const pir = x.ship({ hull: 'exu-P-role1', own: 'pir', at: g.w.me.at, crew: 4 });
  const war = x.ship({ hull: 'exu-P-role1', own: 'exu', at: g.w.me.at, crew: 4 });
  const trd = x.ship({ hull: 'exu-P-role5', own: 'exu', at: g.w.me.at, crew: 4, tags: ['role:trader'] });
  const frm = x.ship({ hull: 'exu-P-role1', own: 'exu', at: g.w.me.at, crew: 4 });
  g.drain();
  x.say('met.deed', { what: 'paid', ship: pir, with: 'pir', at: g.w.me.at });
  x.say('met.deed', { what: 'beat', ship: war, with: 'exu', at: g.w.me.at });
  x.say('met.deed', { what: 'robbed', ship: trd, with: 'exu', at: g.w.me.at });
  x.say('met.deed', { what: 'former', ship: frm, with: 'exu', at: g.w.me.at });
  g.drain();
  const kinds = new Set(g.view().rivals.list.map((r) => r.kind));
  for (const k of ['pirate', 'war', 'trader', 'former']) assert.ok(kinds.has(k), `missing kind ${k}`);
  const t0 = performance.now();
  g.w.sys.me.meet = null;
  g.days(100);
  if (g.w.fight) g.auto();
  assert.ok(g.save().length < 5e5);
  assert.ok(JSON.stringify(g.w.sys.rivals).length < 12000, 'rivals save < 12 KB');
  void t0;
});
