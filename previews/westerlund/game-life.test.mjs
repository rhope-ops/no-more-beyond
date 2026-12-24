// node --test previews/westerlund/game-life.test.mjs   Contacts, secrets, save/load determinism, and layered finds (sign -> what -> inside -> who)
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { sitesOf, SITE_KINDS, LAYERS } from './game-life.js';
import { fields, apart, hexAt } from './game-hex.js';
import { GROUND } from './game-stars.js';
import { deep } from './game-hex.js';
import { load, put, save } from './ship-rules.js';

test('layered finds: all 6 kinds from seed, in far hexes, independent of w.places changes', () => {
  const g = create({ seed: 1 }), w = g.w;
  const all = fields(w, 'y1').flatMap((f) => sitesOf(w, f));
  const kinds = new Set(all.map((s) => s.kind));
  for (const k of SITE_KINDS) assert.ok(kinds.has(k), `missing kind ${k}`);
  for (const s of all) {
    const [, b] = s.hex.split(':')[0].split('.');
    assert.ok(deep(s.hex) > GROUND[w.systems.y1.bodies[b].class], s.hex);
  }
  const snap = JSON.stringify(all);
  g.x('test').place({ name: 'Extra', kind: 'station', near: w.me.at });
  const after = fields(w, 'y1').flatMap((f) => sitesOf(w, f));
  assert.equal(JSON.stringify(after), snap);
});

test('layered finds: secrets gated by depth, no unrevealed layer in view, and lab speeds study', () => {
  const g = create({ seed: 2 }), w = g.w;
  const site = fields(w, 'y1').flatMap((f) => sitesOf(w, f)).find((s) => s.who.length > 0) || fields(w, 'y1').flatMap((f) => sitesOf(w, f))[0];
  assert.ok(site);
  assert.equal(g.view().life.sites.length, 0, 'unseen sites must not appear in view');
  // move ship directly to site hex and trigger arrive so depth 0 is noted
  w.ships[w.me.ship].at = w.me.at = site.hex;
  g.x('test').say('arrive', { ship: w.me.ship, at: site.hex });
  g.drain();
  const v0 = g.view().life.sites.find((s) => s.id === site.id);
  assert.ok(v0 && v0.depth === 0);
  for (const forbidden of ['kind', 'name', 'what', 'inside', 'who', 'reward']) assert.equal(v0[forbidden], undefined, `depth 0 leaked ${forbidden}`);
  assert.equal(g.act('life', 'take', { id: site.id }).ok, false);
  assert.equal(g.act('life', 'share', { id: site.id, faction: 'exu' }).ok, false);
  // depth 0 -> 1 (what)
  const r1 = g.act('life', 'study', { id: site.id });
  assert.ok(r1.ok && r1.depth === 1);
  const v1 = g.view().life.sites.find((s) => s.id === site.id);
  assert.equal(v1.kind, site.kind);
  assert.equal(v1.inside, undefined, 'depth 1 leaked inside');
  assert.equal(v1.who, undefined, 'depth 1 leaked who');
  // depth 1 -> 2 (inside)
  const r2 = g.act('life', 'study', { id: site.id });
  assert.ok(r2.ok && r2.depth === 2);
  const v2 = g.view().life.sites.find((s) => s.id === site.id);
  assert.ok(v2.inside);
  assert.equal(v2.who, undefined, 'depth 2 leaked who');
  // save and load preserves exact depth and state
  const h = open(g.save());
  assert.deepEqual(h.view().life.sites, g.view().life.sites);
  // depth 2 -> 3 (who)
  const r3 = g.act('life', 'study', { id: site.id });
  assert.ok(r3.ok && r3.depth === 3);
  const v3 = g.view().life.sites.find((s) => s.id === site.id);
  assert.deepEqual(v3.who, site.who);
  assert.equal(g.act('life', 'study', { id: site.id }).ok, false);
  // verify lab module cuts study days when base > 1
  const ruin = fields(w, 'y1').flatMap((f) => sitesOf(w, f)).find((s) => LAYERS[s.kind].days[1] > 1 && s.id !== site.id);
  if (ruin) {
    const noLab = create({ seed: 2 }), withLab = create({ seed: 2 });
    const d0 = load(withLab.w.ships[withLab.w.me.ship].mods[0]), d1 = put(d0, 'lab', 'person');
    if (d1) {
      withLab.x('test').fit(withLab.w.me.ship, [save(d1), ...withLab.w.ships[withLab.w.me.ship].mods.slice(1)]);
      for (const q of [noLab, withLab]) {
        q.w.ships[q.w.me.ship].at = q.w.me.at = ruin.hex;
        q.x('test').say('arrive', { ship: q.w.me.ship, at: ruin.hex });
        q.drain();
        q.w.sys.life.ask = null; q.w.sys.me.meet = null;
        assert.ok(q.act('life', 'study', { id: ruin.id }).ok);
        q.w.sys.life.ask = null; q.w.sys.me.meet = null;
      }
      const a = noLab.act('life', 'study', { id: ruin.id });
      const b = withLab.act('life', 'study', { id: ruin.id });
      assert.ok(a.ok && b.ok, `study failed: ${a.why} / ${b.why}`);
      assert.ok(b.days < a.days, `lab ${b.days} vs ${a.days}`);
    }
  }
});

test('layered finds: share and take close the books and refuse repeat pumping', () => {
  // a find that is studied to depth 2, with the player in its hex
  const found = () => {
  const g = create({ seed: 3 }), w = g.w;
  const site = fields(w, 'y1').flatMap((f) => sitesOf(w, f)).find((s) => s.kind === 'store' || s.kind === 'vein') || fields(w, 'y1').flatMap((f) => sitesOf(w, f))[0];
  w.ships[w.me.ship].at = w.me.at = site.hex;
  g.x('test').say('arrive', { ship: w.me.ship, at: site.hex });
  g.drain();
  assert.ok(g.act('life', 'study', { id: site.id }).ok);
  assert.ok(g.act('life', 'study', { id: site.id }).ok);
  return { g, w, site };
  };
  const { g, w, site } = found();
  // share to someone who already knows pays 0; share to someone who doesn't pays once and blocks repeat sale
  if (site.who.length) {
    const k0 = g.act('life', 'share', { id: site.id, faction: site.who[0] });
    assert.ok(k0.ok && k0.credits === 0);
  }
  const fresh = ['exu', 'gfd', 'jsn', 'nmb', 'spc', 'uic', 'cng'].find((f) => !site.who.includes(f));
  const c0 = w.money.me;
  const s1 = g.act('life', 'share', { id: site.id, faction: fresh });
  assert.ok(s1.ok && s1.credits > 0);
  assert.equal(w.money.me - c0, s1.credits);
  const other = ['exu', 'gfd', 'jsn', 'nmb', 'spc', 'uic', 'cng'].find((f) => f !== fresh && !site.who.includes(f));
  assert.equal(g.act('life', 'share', { id: site.id, faction: other }).ok, false, 'cannot sell twice');
  const t1 = g.act('life', 'take', { id: site.id });
  assert.ok(t1.ok && (t1.kg > 0 || t1.nev > 0));
  assert.equal(g.act('life', 'take', { id: site.id }).ok, false, 'cannot take twice');
  assert.ok(g.balance() < 1e-9, `balance ${g.balance()}`);
  // the other way round: a place that the player emptied is no news for anybody
  const o = found();
  assert.ok(o.g.act('life', 'take', { id: o.site.id }).ok);
  const c1 = o.w.money.me, s2 = o.g.act('life', 'share', { id: o.site.id, faction: fresh });
  assert.equal(s2.ok, false, 'cannot sell an empty place');
  assert.match(s2.why, /emptied/);
  assert.equal(o.w.money.me, c1);
  assert.ok(o.g.balance() < 1e-9);
});

test('contacts: at most 3 choices, no secrets in view, and save/load keeps open contact identical', () => {
  const g = create({ seed: 1 });
  g.act('life', 'watch', { level: 'all' });
  let k = 0;
  while (k++ < 200 && !g.w.sys.life.ask) {
    g.w.sys.me.meet = null;
    if (g.w.sys.pirates.talk) g.w.sys.pirates.talk = null;
    if (g.w.fight) g.auto();
    if (g.w.sys.me.trip) { if (!g.act('me', 'on').ok) g.act('me', 'stop'); continue; }
    const l = Object.entries(g.view().me.ways || {}).filter(([, q]) => q.can);
    if (!l.length || !g.act('me', 'go', { to: l[k % l.length][0] }).ok) g.act('me', 'work');
  }
  const ask = g.view().life.ask;
  assert.ok(ask, 'expected at least one contact');
  assert.ok(ask.choices.length >= 1 && ask.choices.length <= 3);
  for (const hidden of ['src', 'own', 'hex', 'at']) assert.equal(ask[hidden], undefined, `ask leaked ${hidden}`);
  const h = open(g.save());
  assert.deepEqual(h.view().life.ask, ask);
  const pick = ask.choices[0].do;
  assert.deepEqual(h.act('life', 'choose', { do: pick }), g.act('life', 'choose', { do: pick }));
});
