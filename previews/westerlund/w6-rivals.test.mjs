// W6 proof test: every rival scene kind and choice changes the world; rivalSkill affects battle.js spread().
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { SCENES } from './rivals.js';
import { Battle } from './battle.js';
import { ready, fighter } from './play-world.js';

function runChoice(mood, kind, how) {
  const g = create({ seed: 2 }), w = g.w, x = g.x('test');
  const s = x.ship({ hull: 'exu-P-role1', own: 'exu', at: w.me.at, crew: 4 });
  x.make(s, 'parts', 3000);
  g.drain();
  x.say('met.deed', { what: 'spared', ship: s, with: 'exu', at: w.me.at });
  g.drain();
  const L = w.sys.rivals.list[0];
  assert.ok(L, 'rival created');
  w.sys.rivals.scene = { id: 'z', rival: L.id, name: L.name, ship: s, mood, kind, line: '', why: '', choices: [how, 'end'] };
  const snap = () => JSON.stringify([w.money, w.standing, Object.keys(w.people), w.ships[w.me.ship], w.ships[s], w.sys.crew, w.sys.leaders, g.log.filter((e) => e.kind === 'deed' || e.kind === 'news.new' || e.kind === 'confront').length]);
  const was = snap();
  const a = g.act('rivals', 'answer', { do: how });
  assert.ok(a.ok, `${mood}/${kind}/${how}: ${a.why}`);
  return { changed: snap() !== was, g, w, s, L, a };
}

test('W6: every scene kind and choice in SCENES changes the world', () => {
  for (const [mood, list] of Object.entries(SCENES)) {
    for (const tpl of list) {
      for (const ch of tpl.choices) {
        const res = runChoice(mood, tpl.kind, ch);
        assert.ok(res.changed, `${mood}/${tpl.kind}/${ch} did not change the world`);
      }
    }
  }
});

test('W6: specific effects for hire (person joins), gift take (kg moves), share/warn (news known), report/spoil (standing deed)', () => {
  const h = runChoice('respect', 'serve', 'hire');
  assert.ok(Object.keys(h.w.people).length > 0 && h.a.person, 'hire must add a person');

  const gt = runChoice('debt', 'gift', 'take');
  assert.ok((gt.w.ships[gt.w.me.ship].hold.parts || 0) >= 3000, 'gift/take must move kg onto player ship');

  const sh = runChoice('respect', 'news', 'share');
  assert.ok(sh.g.log.some((e) => e.kind === 'news.new'), 'share must record a news item');

  const wn = runChoice('debt', 'warn', 'take');
  assert.ok(wn.g.log.some((e) => e.kind === 'news.new'), 'warn/take must record a news item');

  const rp = runChoice('grudge', 'report', 'sorry');
  assert.ok(rp.g.log.some((e) => e.kind === 'deed' && e.change < 0), 'report must lower standing via deed');

  const sp = runChoice('grudge', 'spoil', 'sorry');
  assert.ok(sp.g.log.some((e) => e.kind === 'deed' && e.change < 0), 'spoil must lower standing via deed');

  const ds = runChoice('debt', 'distract', 'take');
  assert.ok(ds.g.log.some((e) => e.kind === 'deed' && e.change > 0), 'distract must improve standing via deed');
});

test('W6: rivalSkill modifies shot spread in battle.js', () => {
  const g = create({ seed: 2 }), w = g.w, x = g.x('test');
  const s = x.ship({ hull: 'exu-P-role1', own: 'exu', at: w.me.at, crew: 4 });
  g.drain();
  assert.ok(x.fight({ sides: [[w.me.ship], [s]], place: w.me.at }));
  const q1 = ready(g.setup(fighter)), q2 = ready(g.setup(fighter));
  q1.own.rivalSkill = 0.1;
  q2.own.rivalSkill = -0.1;
  const ba = new Battle([q1.own, q1.foe], { seed: 1, sims: false });
  const bb = new Battle([q2.own, q2.foe], { seed: 1, sims: false });
  const sa = ba.spread(ba.sides[0], ba.sides[0].guns[0] || null);
  const sb = bb.spread(bb.sides[0], bb.sides[0].guns[0] || null);
  assert.ok(sa < sb, `expected skilled rival spread (${sa}) < scarred rival spread (${sb})`);
});
