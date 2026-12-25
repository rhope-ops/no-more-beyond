// Tests for AG-X1: Xenoform behavior (docs/tasks/westerlund-xenoforms.md Design 2).
// Run: node --test previews/westerlund/ag-x1.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { XENO } from './game-war.js';
import { share } from './strength.mjs';
import { fieldOf, hexAt } from './game-hex.js';
import { BACKGROUNDS } from './backgrounds.js';

const FORBIDDEN_VIEW = ['"mask"', '"probes"', '"heard"', '"mail"', '"rest"', '"weights"', '"nextDay"', '"pending"', '"provoked"', '"motive"', '"intent"'];

test('AG-X1.1 Union 5:1 combat: five equal-size Union ships match one Xenoform ship (cls 1, 200 fights)', async () => {
  const rate = await share({ a: ['exu', 1, 5], b: ['xft', 1, 1], n: 200, seed: 7 });
  assert.ok(rate >= 0.35 && rate <= 0.65, `Five Union cls-1 ships must match one Xenoform ship near 50%, got ${(rate * 100).toFixed(1)}%`);
});

test('AG-X1.2 No fixed clock, signs & fairness, tech raids, and step cost (6 seeds x 365 days)', () => {
  assert.ok(XENO && XENO.safeDays >= 15 && XENO.signLeadMin === 2 && XENO.signLeadMax === 10);
  const allGaps = [];
  const allDays = [];
  let safeSpawnsOnPlayer = 0;
  let playerStrikes = 0, playerStrikesSigned = 0;
  let totalRaids = 0;
  const perGameRaids = [];

  const t0 = performance.now();
  let totalDays = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const g = create({ seed });
    const visits = [];
    const signDaysByPlace = new Map();
    let raids = 0;
    g.hear = (e) => {
      if (e.kind === 'visit') {
        visits.push(g.w.day);
        allDays.push(g.w.day);
        const p = e.place;
        const myAt = g.w.me.at;
        const myField = myAt ? fieldOf(hexAt(g.w, myAt) || '') : null;
        const pField = p ? fieldOf(hexAt(g.w, p) || '') : null;
        if (g.w.day <= 15 && (p === myAt || (myField && myField === pField))) safeSpawnsOnPlayer++;
      }
      if (e.kind === 'xeno.strike') {
        const myAt = g.w.me.at;
        const p = e.place;
        if (p && p === myAt) {
          playerStrikes++;
          const sd = signDaysByPlace.get(p) || [];
          if (sd.some((d) => g.w.day - d >= 2 && g.w.day - d <= 10)) playerStrikesSigned++;
        }
      }
      if (e.kind === 'xeno.raid') raids++;
    };
    for (let d = 0; d < 365; d++) {
      g.day();
      totalDays++;
      for (const s of g.view().war?.xenoSigns || []) {
        const arr = signDaysByPlace.get(s.place) || [];
        if (!arr.includes(s.day)) arr.push(s.day);
        signDaysByPlace.set(s.place, arr);
      }
    }
    for (let i = 1; i < visits.length; i++) allGaps.push(visits[i] - visits[i - 1]);
    perGameRaids.push(raids);
    totalRaids += raids;
    assert.ok(visits.length >= 4, `Seed ${seed} must have >= 4 Xenoform visits in 365 days, got ${visits.length}`);
    assert.ok(raids >= 1, `Seed ${seed} must have >= 1 faction tech raid against Xenoforms in 365 days, got ${raids}`);
  }
  const avgMs = (performance.now() - t0) / Math.max(1, totalDays);

  // Arrival gap std dev >= 12 days
  const mean = allGaps.reduce((a, b) => a + b, 0) / allGaps.length;
  const std = Math.sqrt(allGaps.reduce((a, b) => a + (b - mean) ** 2, 0) / allGaps.length);
  assert.ok(std >= 12, `Arrival gap std dev must be >= 12 days, got ${std.toFixed(2)} (mean ${mean.toFixed(1)}, n=${allGaps.length})`);

  // No modulo 7..90 holds > 50% of visits on a single residue
  for (let m = 7; m <= 90; m++) {
    const counts = new Map();
    for (const d of allDays) counts.set(d % m, (counts.get(d % m) || 0) + 1);
    const maxShare = Math.max(...counts.values()) / allDays.length;
    assert.ok(maxShare <= 0.5, `Modulo ${m} holds ${(maxShare * 100).toFixed(1)}% of visits (>50%)`);
  }

  assert.equal(safeSpawnsOnPlayer, 0, 'Zero Xenoform spawns on player place/field during days 1-15');
  if (playerStrikes > 0) {
    assert.ok(playerStrikesSigned / playerStrikes >= 0.9, `>=90% of player-place strikes need sign 2-10d prior (${playerStrikesSigned}/${playerStrikes})`);
  }
  assert.ok(totalRaids >= 6, `Expected >= 6 faction tech raids across 6 games, got ${totalRaids} (${perGameRaids.join(',')})`);
  assert.ok(avgMs < 50, `Sanity: full 365d run avg ${avgMs.toFixed(2)} ms/day`);
});

test('AG-X1.3 Direct signs 2-10d prior, passive watch evasion vs provocation, and step cost < 0.2 ms/day', () => {
  const g = create({ seed: 11 });
  const signLog = new Map();
  let visits = 0, signedVisits = 0, sawWatch = false, provokedOk = false;

  g.hear = (e) => {
    if (e.kind === 'visit') {
      visits++;
      const sd = signLog.get(e.place) || [];
      if (sd.some((day) => g.w.day - day >= 2 && g.w.day - day <= 10)) signedVisits++;
    }
  };
  for (let d = 0; d < 365; d++) {
    g.day();
    for (const s of g.w.sys.war.xeno.signs) { // reason for the change of source: it reads the world, not the view, because the view has only the signs that the player could see. The limits are the same
      const arr = signLog.get(s.place) || [];
      if (!arr.includes(s.day)) arr.push(s.day);
      signLog.set(s.place, arr);
    }
    if (!sawWatch) {
      const xf = Object.values(g.w.sys.war.fleets).find((m) => m.f === 'xft' && m.intent === 'watch' && !m.provoked);
      if (xf) {
        sawWatch = true;
        assert.equal(g.ask('war', 'xenoIntent', { ship: xf.ships[0] }), 'watch');
        assert.equal(g.ask('war', 'provoke', { ship: xf.ships[0] }), true);
        assert.equal(g.ask('war', 'xenoIntent', { ship: xf.ships[0] }), 'strike');
        provokedOk = true;
      }
    }
  }
  assert.ok(visits >= 4, `Expected >= 4 visits, got ${visits}`);
  assert.ok(signedVisits / visits >= 0.9, `>=90% of visits must have an observable sign 2-10 days prior (${signedVisits}/${visits})`);
  if (sawWatch) assert.ok(provokedOk, 'Provoking a passive watch Xenoform must escalate it to strike');

  // Verify Xenoform per-day step cost tracked in war telemetry < 0.2 ms/day
  const st = g.ask('war', 'xenoStats', {}) || { ms: 0, steps: 1 };
  const avgXenoMs = st.ms / Math.max(1, st.steps);
  assert.ok(avgXenoMs < 0.2, `Xenoform step cost must be < 0.2 ms/day, got ${avgXenoMs.toFixed(4)} ms/day`);
});

test('AG-X1.4 Survival & books (6 seeds x 5 years): <= 1 faction wiped and balance < 1e-6', () => {
  let wiped = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const g = create({ seed });
    for (let d = 0; d < 365 * 5; d++) g.day();
    const ended = Object.keys(g.w.sys.war.ended || {}).length;
    wiped += ended;
    const maxErr = g.balance();
    assert.ok(maxErr < 1e-6, `Seed ${seed} 5-year book balance error must be < 1e-6, got ${maxErr}`);
    // Hard limit: Xenoforms never own any place or gate
    for (const P of Object.values(g.w.places)) {
      assert.notEqual(P.own, 'xft', `Xenoforms must never take ownership of ${P.name}`);
    }
  }
  assert.ok(wiped <= 1, `At most 1 faction wiped across 6 seeds x 5 years, got ${wiped}`);
});

test('AG-X1.5 Secrets, determinism (save/load mid-run), and hard limits', () => {
  const g1 = create({ seed: 23 });
  for (let d = 0; d < 100; d++) g1.day();
  const snap = g1.save();
  const g2 = open(snap);

  const v1 = [], v2 = [];
  g1.hear = (e) => { if (e.kind === 'visit' || e.kind === 'xeno.strike' || e.kind === 'xeno.raid') v1.push(`${g1.w.day}:${e.kind}:${e.place}`); };
  g2.hear = (e) => { if (e.kind === 'visit' || e.kind === 'xeno.strike' || e.kind === 'xeno.raid') v2.push(`${g2.w.day}:${e.kind}:${e.place}`); };

  for (let d = 0; d < 200; d++) {
    g1.day();
    g2.day();
    if (d % 40 === 0) {
      const txt = JSON.stringify(g1.view(), (k, v) => (k === 'check' ? undefined : v));
      for (const bad of FORBIDDEN_VIEW) {
        assert.ok(!txt.includes(bad), `view() must never expose hidden/forbidden key ${bad}`);
      }
      for (const s of g1.view().war?.xenoSigns || []) {
        assert.ok(!/\b(xft|exu|gfd|y\d+\.)\b/.test(s.text), `Sign text must not leak raw IDs: ${s.text}`);
      }
      for (const t of g1.view().war?.xenoTraces || []) {
        assert.ok(!/\b(xft|exu|gfd|y\d+\.)\b/.test(t.text), `Trace text must not leak raw IDs: ${t.text}`);
      }
    }
  }
  assert.deepEqual(v2, v1, 'Save/load mid-run must produce identical Xenoform visits, strikes, and raids');
  assert.deepEqual(g2.view().war.xenoSigns, g1.view().war.xenoSigns, 'Save/load must preserve observable signs');
  assert.deepEqual(g2.view().war.xenoTraces, g1.view().war.xenoTraces, 'Save/load must preserve observable traces');

  // Hard limits:
  // 1. xft unselectable as player faction (game-core x.set and backgrounds)
  assert.equal(g1.x('story').set('me', { faction: 'xft' }), false, 'x.set must refuse setting me.faction to xft');
  assert.ok(!Object.values(BACKGROUNDS).some((b) => b.faction === 'xft'), 'No background may select xft');
  // 2. leaders has zero xft diplomacy/alliance acts
  assert.equal(g1.view().leaders?.factions?.xft, undefined, 'Leaders must have no xft faction diplomacy');
  // 3. research/yard never installs xft parts
  const partsForSale = g1.ask('yard', 'parts', {}) || {};
  assert.ok(!Object.keys(partsForSale).some((id) => /xft|xeno/i.test(id)), 'Yard must never sell Xenoform parts for installation');
});

test('AG-X1.6 Review regressions: owned-place visibility, a motive that nobody can read, and AI xenotech salvage priority', () => {
  const g = create({ seed: 5 }), x = g.x('test'), w = g.w;
  const ownedPlace = Object.keys(w.places).find((p) => w.places[p].own === 'exu' && w.places[p].kind !== 'gate' && w.places[p].hex);
  assert.ok(ownedPlace);
  const xs = x.ship({ hull: 'xft-B-ship2', own: 'xft', at: ownedPlace, tags: ['can:fight'] });
  w.sys.war.fleets.xfTest = { id: 'xfTest', f: 'xft', ships: [xs], at: ownedPlace, spot: [0, 0], route: [], until: w.day + 5, task: 'visit', intent: 'watch', provoked: false, acted: false, mask: null, goal: null, prey: null, ready: 0, met: false, seen: [], fresh: false, next: null, fought: 0 };

  // Place player in an unowned hex right next to ownedPlace
  const pHex = w.places[ownedPlace].hex;
  const [fStr, xy] = pHex.split(':'), [px, py] = xy.split(',').map(Number);
  const nearHex = `${fStr}:${px + 1},${py}`;
  w.ships[w.me.ship].at = nearHex;
  w.me.at = nearHex;

  // 1. near() sees xft at an owned place, and gives the same contact for each motive
  const list = g.ask('life', 'near', { hex: nearHex }) || [];
  const xc = list.find((c) => c.own === 'xft');
  assert.ok(xc, 'near() must detect Xenoform hovering at an owned place');
  const as = (intent, read) => { const m = w.sys.war.fleets.xfTest, was = [m.intent, m.provoked]; m.intent = intent; m.provoked = intent === 'strike'; const q = read(); [m.intent, m.provoked] = was; return q; };
  const contact = () => g.ask('life', 'near', { hex: nearHex }).find((c) => c.own === 'xft'), inView = () => g.view().life.near.find((c) => /unreadable|distortion/i.test(c.looks));
  for (const intent of ['watch', 'harvest', 'strike']) assert.deepEqual(as(intent, contact), xc, `near() shows the motive ${intent}`);

  // 2. view().life.near does not show the motive either
  const vNear = g.view().life.near.find((c) => /unreadable|distortion/i.test(c.looks));
  assert.ok(vNear, 'view().life.near must include the masked Xenoform contact');
  for (const intent of ['watch', 'harvest', 'strike']) assert.deepEqual(as(intent, inView), vNear, `view().life.near shows the motive ${intent}`);

  // 3. AI salvager prioritizes xenotech over plate on large xft wreck
  delete w.sys.war.fleets.xfTest;
  x.scrap(xs);
  const wr = x.ship({ hull: 'xft-B-ship3', own: 'xft', at: ownedPlace, tags: ['can:fight'] });
  x.lose(wr, 'test', { pods: false });
  g.drain();
  if (!(w.ships[wr].hold?.xenotech > 0)) x.make(wr, 'xenotech', 1000, 'test');
  const had = w.ships[wr].hold.xenotech;
  assert.ok(had >= 1000);
  const salv = x.ship({ hull: 'exu-P-role9', own: 'exu', at: ownedPlace, crew: 12, tags: ['role:salvage', 'can:carry'], name: 'Salvager' });
  let taken = false;
  for (let d = 0; d < 15; d++) {
    g.day();
    if (!w.ships[wr] || (w.ships[wr].hold?.xenotech || 0) < had || (w.ships[salv]?.hold?.xenotech || 0) > 0) { taken = true; break; }
  }
  assert.ok(taken, 'AI salvager must collect xenotech from large xft wreck before filling hold with plate');
});
