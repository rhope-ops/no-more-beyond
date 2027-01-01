// Anti-drift contract and Job 18 checks between big.html and lock.html:
// one shared source for combat rules, HUD, sound, faction visuals, reinforcements, and moving distant fights.
// node --test previews/westerlund/big-shared.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { War } from './big.js';
import { Melee } from './big-melee.js';
import { initShipDefenses, sideHit } from './big-law.js';
import { Fight, HOW } from './lock.js';
import { needs, foe } from './lock-ears.js';
import { len, sub } from './duel-law.js';
import { line } from './big-words.js';

const DIR = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(DIR, f), 'utf8');

// Shared drift checker: returns list of drift errors between big.* and lock.* sources.
export function findDrift({ bigHtml, lockHtml, bigPage, lockPage, bigStage, bigMelee, bigLaw }) {
  const errs = [];
  const getImportMap = (html) => html.match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1]?.trim() || '';
  if (getImportMap(bigHtml) !== getImportMap(lockHtml)) errs.push('importmap mismatch between big.html and lock.html');
  if (!bigHtml.includes('href="./lock.css"') || !lockHtml.includes('href="./lock.css"')) errs.push('lock.css not shared by both pages');

  const requiredPageModules = ['./lock.js', './lock-hud.js', './lock-ears.js', './lock-cursor.js', './lock-ships.js'];
  for (const mod of requiredPageModules) {
    if (!lockPage.includes(mod)) errs.push(`lock-page.js missing shared module ${mod}`);
    if (!bigPage.includes(mod)) errs.push(`big-page.js drifted: missing shared module ${mod}`);
  }
  for (const call of ['ears.needs(', 'ears.step(', 'ears.hear(', 'ears.tick(', 'ears.wake(', 'ears.knob(', 'hud.hear(', 'hud.draw(', 'ghost:', 'menu:', 'hull:', 'pointed(']) {
    if (!bigPage.includes(call)) errs.push(`big-page.js drifted: missing shared wiring ${call}`);
  }
  if (/\b\w+\.wave\b/.test(bigPage)) errs.push('big-page.js references removed .wave missile API');

  for (const mod of ['./lock-ends.js', './lock-strands.js', './lock-fleets.js', './lock-neven.js', './fx-nova.js']) {
    if (!bigStage.includes(mod)) errs.push(`big-stage.js drifted: missing shared visual module ${mod}`);
  }
  if (!bigStage.includes('FORMS[') || !bigStage.includes('wants(')) {
    errs.push('big-stage.js drifted: Nova explosion forms not pre-warmed in warm()');
  }
  if (!bigMelee.includes('extends Fight')) errs.push('big-melee.js does not extend Fight');
  if (/\bthis\.free\s*=/.test(bigMelee)) errs.push('big-melee.js shadows Fight.prototype.free');
  for (const mod of ['./lock-fleets.js', './lock-walls.js', './lock-bone.js', './lock-neven.js']) {
    if (!bigLaw.includes(mod)) errs.push(`big-law.js drifted: missing shared defense module ${mod}`);
  }
  return errs;
}

const realFiles = () => ({
  bigHtml: read('big.html'),
  lockHtml: read('lock.html'),
  bigPage: read('big-page.js'),
  lockPage: read('lock-page.js'),
  bigStage: read('big-stage.js'),
  bigMelee: read('big-melee.js'),
  bigLaw: read('big-law.js'),
});

test('big.html and lock.html share one source for combat, HUD, sound, and faction visuals', () => {
  const errs = findDrift(realFiles());
  assert.deepEqual(errs, [], `Drift detected:\n${errs.join('\n')}`);
});

test('anti-drift checker fails when big.html and lock.html drift apart', () => {
  const base = realFiles();
  assert.ok(findDrift({ ...base, bigPage: base.bigPage.replace('./lock-ears.js', './fork-ears.js') }).some((e) => e.includes('lock-ears.js')));
  assert.ok(findDrift({ ...base, bigPage: base.bigPage.replace('ears.step(', 'ears.noop(') }).some((e) => e.includes('ears.step(')));
  assert.ok(findDrift({ ...base, bigPage: base.bigPage.replace('hud.draw(', 'otherHud.draw(') }).some((e) => e.includes('hud.draw(')));
  assert.ok(findDrift({ ...base, bigStage: base.bigStage.replace('./lock-ends.js', './old-ends.js') }).some((e) => e.includes('lock-ends.js')));
  assert.ok(findDrift({ ...base, bigStage: base.bigStage.replace('./lock-strands.js', './old-strands.js') }).some((e) => e.includes('lock-strands.js')));
  assert.ok(findDrift({ ...base, bigHtml: base.bigHtml.replace('0.187.0', '0.160.0') }).some((e) => e.includes('importmap')));
  assert.ok(findDrift({ ...base, bigMelee: base.bigMelee + '\nthis.free = true;' }).some((e) => e.includes('shadows')));
  assert.ok(findDrift({ ...base, bigLaw: base.bigLaw.replace('./lock-bone.js', './none.js') }).some((e) => e.includes('lock-bone.js')));
});

test('Melee extends Fight, preserves HOW defaults, does not shadow Fight.free, and shares defenses/realGuns with War', () => {
  const w = new War({ battle: 'fleet', seed: 5, hand: true });
  const m = new Melee(w);
  assert.ok(m instanceof Fight);
  assert.equal(m.roam, true);
  assert.equal(typeof m.free, 'boolean', 'Fight.prototype.free getter still works for emergency burn cooldown');
  assert.equal(m.how.realGuns, HOW.realGuns);
  assert.equal(m.how.counter, HOW.counter);
  assert.equal(m.how.paint, 'off');
  assert.equal(m.me.layers, w.me.layers);
  assert.equal(m.me.real, w.me.real);
  if (m.me.walls) {
    assert.ok(m.me.hits4 && m.me.hits4 === w.me.hits4, 'walled capital ship shares hits4');
  }
  const foeShip = w.ships.find((s) => s.side === 1 && !s.gone);
  const foeEnt = m.take1(foeShip, false);
  assert.equal(m.roam, false);
  assert.doesNotThrow(() => m.step(1 / 30, {}), 'engaged capital ship tick must not throw');
  assert.ok(Number.isFinite(foeEnt.far), `foeEnt.far must be finite, got ${foeEnt.far}`);
  assert.ok(Number.isFinite(foeEnt.T), `foeEnt.T must be finite, got ${foeEnt.T}`);
  assert.equal(foe(m), 'cng');
  const sounds = needs(m);
  assert.ok(sounds.includes('death-cng') && sounds.includes('shield-cng'), 'needs(melee) preloads faction sounds from war.ships');
});

test('shared per-ship defenses: encompassing, modular 2-layer, and Reach bone armor work with no shared shields', () => {
  // Encompassing Congress ship absorbs from stern
  const cng = initShipDefenses({ model: 'cngAship2', len: 500, n: [1, 0, 0], top: 50, hull: 100, hurt: [], has: { ship: 'cruiser' } });
  const hCng = sideHit(cng, 20, [-1, 0, 0], 1, () => 0.99);
  assert.equal(cng.round, true);
  assert.equal(cng.sharedShield, false);
  assert.ok(hCng.held > 0, 'encompassing shield covers stern');

  // 2-layer NMB capital ship breaks outer layer first without bleeding into inner layer
  const nmb1 = initShipDefenses({ model: 'nmbPship3', len: 1400, n: [1, 0, 0], top: 120, hull: 300, hurt: [], has: { ship: 'capital' } });
  const nmb2 = initShipDefenses({ model: 'nmbPship3', len: 1400, n: [1, 0, 0], top: 120, hull: 300, hurt: [], has: { ship: 'capital' } });
  assert.equal(nmb1.layers, 2);
  const innerBefore = nmb1.inner;
  const hOuter = sideHit(nmb1, 500, [1, 0, 0], 1, () => 0.99);
  assert.equal(hOuter.brokeLayer, true);
  assert.equal(nmb1.inner, innerBefore, 'ordinary breaking blow stops at outer layer');
  assert.ok(nmb2.outer > 0, 'shields are never shared between ships');

  // Reach ship cracks bone on first hit and opens on repeat hit
  const mma = initShipDefenses({ model: 'mmaPship2', len: 500, n: [1, 0, 0], top: 40, hull: 150, hurt: [], has: { ship: 'cruiser' } });
  mma.sh = 0;
  const h1 = sideHit(mma, 20, [0, 0, 1], 1, () => 0.99);
  assert.equal(h1.boneEvent, 'bonecrack');
  assert.ok(h1.through < 20, 'intact bone reduces damage');
  const h2 = sideHit(mma, 20, [0, 0, 1], 2, () => 0.99);
  assert.equal(h2.boneEvent, 'boneopen');
  const h3 = sideHit(mma, 20, [0, 0, 1], 3, () => 0.99);
  assert.ok(h3.through > h2.through, 'open bone amplifies follow-up hits');
});

test('friendly fleets reinforce the player during both squadron and fleet battles', () => {
  for (const battle of ['squadron', 'fleet']) {
    const w = new War({ battle, seed: 5, hand: true });
    const pending = w.groups.filter((g) => g.side === 0 && g.state === 'away');
    assert.ok(pending.length >= 1, `${battle} must have pending friendly reinforcements`);
    const ids = new Set(pending.map((g) => g.id));
    let arrived = [];
    for (let t = 1; t <= 60; t++) {
      w.run(t);
      for (const e of w.take()) {
        if (e.kind === 'reinforce' && e.side === 0) {
          arrived.push(e);
          const msg = line(e, w);
          assert.ok(msg?.text, 'reinforcement event produces callout');
        }
      }
    }
    assert.ok(arrived.length >= 1, `${battle} friendly reinforcement must arrive within 60 s`);
    for (const e of arrived) {
      assert.ok(ids.has(e.g));
      const g = w.group(e.g);
      assert.notEqual(g.state, 'away');
      assert.ok(g.ships.every((s) => !s.away));
    }
    if (battle === 'fleet') {
      assert.equal([...w.squad].reduce((n, id) => n + w.group(id).ships.length, 0), 24);
      assert.equal(w.ships.length, 204);
    }
  }
});

test('distant fights visibly move across the system over time', () => {
  const w = new War({ battle: 'fleet', seed: 5, hand: true });
  const m = new Melee(w);
  m.course({ hex: [-3, 3] }); // keep player far away from the front line
  const distant = () => w.groups.filter((g) => g.state === 'fight' && g !== w.mine && len(sub(g.p, w.mine.p)) > 20000);
  const start = new Map();
  for (const g of distant()) start.set(g.id, { p: [...g.p], ships: g.ships.map((s) => [...s.p]) });
  assert.ok(start.size >= 4, 'expected multiple distant fighting groups');

  for (let i = 0; i < 20 * 30; i++) m.step(1 / 30, {});
  let movedGroups = 0, movedShips = 0;
  for (const [id, s0] of start) {
    const g = w.group(id);
    if (!g || g.state === 'out') continue;
    const dGroup = len(sub(g.p, s0.p));
    if (dGroup > 200) movedGroups++;
    for (let i = 0; i < g.ships.length; i++) {
      const sh = g.ships[i];
      if (!sh.gone && len(sub(sh.p, s0.ships[i])) > 400) movedShips++;
    }
  }
  assert.ok(movedGroups >= 2, `expected distant fighting groups to drift >200 m, got ${movedGroups}`);
  assert.ok(movedShips >= 8, `expected distant fighting ships to move >400 m, got ${movedShips}`);
});
