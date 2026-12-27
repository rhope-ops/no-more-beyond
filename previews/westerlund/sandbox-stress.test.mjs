// Task 4 stress test: plays the Union sandbox from new game to end across 360+ seeds, every life, ship, trait,
// and careless/adversarial choice sequence. Probes for errors, dead ends, loops, repeat rewards, no-op choices,
// NaN/undefined values, save/load bugs, and wreck mass-conservation drift.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, person, GOOD, BAD, PERSON, SKILLS, opposite, LIVES, design, add, stipend, priceOf } from './start-union.js';
import { start, load } from './union-mission.js';
import { Scene } from './hex-scene.js';
import { Site } from './wreck-work.js';
import { Visit } from './visit.js';
import { wreckOf, total as wreckTotal } from './salvage.js';
import { HULLS } from './intel-data.js';
import { FieldBattle } from './field-battle.js';
import { Duel } from './duel.js';
import { captain as mind, flee } from './duel-mind.js';
import { fightOf, startOf, result, close } from './duel-ships.js';

const SHIPS = [
  ['custom', 'fight'],
  ['custom', 'haul'],
  ['custom', 'explore'],
  ['custom', 'blank'],
  ...['officer', 'volunteer'].flatMap((l) => Object.keys(LIVES[l].ships).map((s) => [l, s])),
];

const BLANK_CORE = ['drive2', 'reactor1', 'bridge1', 'folder1', 'berths', 'berths', 'berths', 'rad2', 'tank', 'sensor'];
const BLANK_OPT = ['rad2', 'laser', 'shield0', 'flak'];
function getBlankDesign(budget) {
  let d = BLANK_CORE.reduce((acc, p) => {
    const next = add(acc, p);
    assert.ok(next, `could not fit ${p} on blank design`);
    return next;
  }, design('blank'));
  for (const p of BLANK_OPT) {
    const next = add(d, p);
    if (next && priceOf(next) <= budget) d = next;
  }
  return d;
}

function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCaptain(n) {
  const [life, ship] = SHIPS[n % SHIPS.length];
  const k = Math.floor(n / SHIPS.length);
  const a = PERSON[(k + n) % PERSON.length].id;
  const bCandidates = PERSON.map((p) => p.id).filter((id) => id !== a && id !== opposite(a));
  const b = bCandidates[(k + n) % bCandidates.length];
  const c = { ...fresh(), life, ship, person: [a, b] };
  if (life === 'custom') {
    const g1 = GOOD[k % GOOD.length].id;
    let g2 = GOOD[(k + 5) % GOOD.length].id;
    if (g2 === g1) g2 = GOOD[(k + 1) % GOOD.length].id;
    c.good = [g1, g2];
    c.bad = BAD[k % BAD.length].id;
    if (c.good.includes('academy') && c.bad === 'left') c.bad = 'wound';
    if (c.good.includes('navy') && c.bad === 'discharged') c.bad = 'wound';
    if (ship === 'blank') c.design = getBlankDesign(stipend(c));
    for (let i = 0; i < 8; i++) c.points[SKILLS[(k + n + i) % 6]]++;
  }
  let q = person(c);
  if (!q.ok && ship === 'blank') {
    // If academy/papers reduced stipend below even the minimum core blank hull, replace the penalty trait for this test captain.
    c.bad = 'wound';
    c.good = c.good.map((g) => (g === 'academy' ? 'engineer' : g));
    c.design = getBlankDesign(stipend(c));
    q = person(c);
  }
  if (!q.ok) {
    c.bad = 'wound';
    q = person(c);
  }
  assert.ok(q.ok, `captain ${n} failed: ${JSON.stringify(q.faults)}`);
  return { q, rawGood: c.good || [], rawBad: c.bad || null };
}

function runDuel(u, seed, more = {}) {
  const f = fightOf({ ship: u.ship, seed, captain: u.captain, gunnery: u.gunnery, nododge: u.nododge, how: 'manual', ...more });
  const b = new Duel(f.ships, { seed, at: startOf(seed, more.ambush) });
  if (f.spool) b.s[0].spool = f.spool;
  let guard = 0;
  while (!b.over && b.turns < 40 && guard++ < 50) {
    b.turn([f.flee ? flee(b, 0) : mind(b, 0), f.foe(b, 1)]);
    close(b, f);
  }
  return result(b);
}

function walkFinite(val, path, label, faults, seen = new Set()) {
  if (val === undefined) {
    faults.push({ label, kind: 'undefined', msg: `${path} is undefined` });
    return;
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) faults.push({ label, kind: 'non-finite', msg: `${path} is ${val}` });
    return;
  }
  if (!val || typeof val !== 'object') return;
  if (seen.has(val)) return;
  seen.add(val);
  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i++) walkFinite(val[i], `${path}[${i}]`, label, faults, seen);
    return;
  }
  for (const k of Object.keys(val)) {
    walkFinite(val[k], `${path}.${k}`, label, faults, seen);
  }
}

function checkFinite(obj, label, faults) {
  walkFinite(obj, 'root', label, faults);
  try {
    const txt = JSON.stringify(obj);
    if (/\bNaN\b|\bInfinity\b/.test(txt)) {
      faults.push({ label, kind: 'non-finite-text', msg: txt.slice(0, 160) });
    }
  } catch (e) {
    faults.push({ label, kind: 'serialize', msg: String(e) });
  }
}

test('sandbox-stress: 360 seeded runs across all lives, ships, traits, careless choices, and fault probes', () => {
  // Self-test: recursive finiteness check must catch numeric NaN/Infinity and undefined.
  const selfFaults = [];
  checkFinite({ a: NaN, b: Infinity, c: undefined }, 'self-test', selfFaults);
  assert.ok(selfFaults.length >= 3, `checkFinite failed self-test: ${JSON.stringify(selfFaults)}`);

  const faults = [];
  const strategies = ['optimal', 'careless', 'leave_crew', 'repeat_and_noop'];
  const livesSeen = new Set();
  const shipsSeen = new Set();
  const goodsSeen = new Set();
  const badsSeen = new Set();
  const personsSeen = new Set();
  const reach = { hex: 0, boarded: 0, guestCame: 0, leftCrew: 0, paid: 0 };

  for (let n = 0; n < 360; n++) {
    const strat = strategies[Math.floor(n / 90)];
    const seed = 1000 + n;
    const rng = makeRng(seed * 2654435761);
    const { q: cap, rawGood, rawBad } = makeCaptain(n);
    livesSeen.add(cap.life);
    shipsSeen.add(`${cap.life}:${cap.ship.id}`);
    for (const g of rawGood) goodsSeen.add(g);
    if (rawBad) badsSeen.add(rawBad);
    for (const p of cap.person) personsSeen.add(p);

    const tag = `seed=${seed} strat=${strat} ${cap.life}:${cap.ship.id}`;
    const trace = [];
    try {
      let m = start(cap, seed);

      // Phase 1: relay -> crew -> way -> hex
      let stepGuard = 0;
      while (m.state.at !== 'hex' && stepGuard++ < 30) {
        const v = m.view();
        checkFinite(v, `${tag} view(${m.state.at})`, faults);
        if (!v.choices.length) {
          faults.push({ label: tag, kind: 'dead-end', steps: trace.slice(-6), msg: `no choices at ${m.state.at}` });
          break;
        }
        const beforeState = JSON.stringify(m.state);
        let picked = null;
        if (m.state.at === 'way' && v.choices.some((c) => c.id === 'enter')) {
          picked = 'enter';
        } else if (m.state.at === 'way') {
          picked = rng() < (strat === 'careless' ? 0.4 : 0.25) ? 'scan' : 'listen';
        } else {
          picked = strat === 'careless' ? v.choices[0].id : v.choices.at(-1).id;
        }
        trace.push(`${m.state.at}:${picked}`);
        const res = m.act(picked);
        if (!res) faults.push({ label: tag, kind: 'act-fail', steps: trace.slice(-6), msg: `m.act(${picked}) failed` });
        else if (JSON.stringify(m.state) === beforeState) {
          faults.push({ label: tag, kind: 'no-op', steps: trace.slice(-6), msg: `m.act(${picked}) changed nothing` });
        }
        // Mid-run save/load check.
        if (stepGuard % 3 === 0) {
          const snapText = JSON.stringify(m.state);
          const loaded = load(JSON.parse(snapText));
          if (!loaded) faults.push({ label: tag, kind: 'save-load', steps: trace.slice(-6), msg: `load() returned null at ${m.state.at}` });
          else {
            if (JSON.stringify(loaded.state) !== snapText) {
              faults.push({ label: tag, kind: 'save-load', steps: trace.slice(-6), msg: `load() altered state at ${m.state.at}` });
            }
            m = loaded;
          }
        }
      }
      if (m.state.at !== 'hex') {
        faults.push({ label: tag, kind: 'loop', steps: trace.slice(-8), msg: `did not reach hex in 30 steps (at=${m.state.at})` });
        continue;
      }
      reach.hex++;

      // Phase 2: inside hex-scene.js
      const u = m.hex();
      const s = new Scene({
        seed: u.seed,
        sensor: u.sensor,
        skill: u.skill,
        gain: u.gain,
        far: u.scan,
        person: u.person,
        diplomacy: u.diplomacy,
        always: u.loud,
        metal: u.job === 'secure' ? 3 : 0,
      });
      const got = { dead: 0 };
      let v = null;

      const settle = () => {
        if (!s.over) return;
        trace.push(`fight:${s.over.with}`);
        const f = runDuel(u, 7000 + n, { ambush: s.over.ambush, early: u.early });
        s.settle(f);
        got.dead += f.dead || 0;
      };
      const go = (id) => {
        let moves = 0;
        for (; moves < 40; moves++) {
          const c = s.choices(id).find((q) => q.id === 'go');
          if (!c || c.why) return;
          trace.push(`hex:go:${id}`);
          s.act(id, 'go');
          settle();
        }
        faults.push({ label: tag, kind: 'loop', steps: trace.slice(-8), msg: `go(${id}) did not arrive within 40 steps` });
      };
      const act = (id, what) => {
        const c = s.choices(id).find((q) => q.id === what);
        if (c && !c.why) {
          const before = JSON.stringify({ t: s.t, tally: s.tally, things: s.things.map((x) => [x.id, x.done, x.looked, x.hailed, x.worked]) });
          trace.push(`hex:${id}:${what}`);
          const out = s.act(id, what);
          if (out?.ok && JSON.stringify({ t: s.t, tally: s.tally, things: s.things.map((x) => [x.id, x.done, x.looked, x.hailed, x.worked]) }) === before && what !== 'board' && what !== 'attack' && what !== 'trap' && what !== 'accept') {
            faults.push({ label: tag, kind: 'no-op', steps: trace.slice(-6), msg: `hex s.act(${id}, ${what}) returned ok with no state change` });
          }
          settle();
          return out;
        }
        return null;
      };

      if (strat === 'careless') {
        for (let k = 0; k < 3; k++) { trace.push('hex:scan'); s.scan(); settle(); }
        act('raider', 'hail');
        act('raider', 'accept');
      } else {
        go('buoy');
        act('buoy', 'log');
        if (strat === 'repeat_and_noop') {
          const rep = s.act('buoy', 'log');
          if (rep?.ok) faults.push({ label: tag, kind: 'repeat', steps: trace.slice(-6), msg: 'buoy log succeeded twice' });
        }
        if (n % 3 === 1) {
          act('raider', 'hail');
          for (const w of ['trap', 'threat', 'talk']) act('raider', w);
        }
        if (u.job === 'secure') {
          for (const q of s.rocks.filter((r) => r.stuff === 'metal').slice(0, 1)) {
            for (let k = 0; k < 20 && !s.best.get(q.id); k++) {
              s.scan(); settle(); s.fly(q.p, { near: 3000 }); settle();
            }
            go(q.id);
            act(q.id, 'sample');
            if (strat === 'repeat_and_noop' && s.act(q.id, 'sample')?.ok) {
              faults.push({ label: tag, kind: 'repeat', steps: trace.slice(-6), msg: `rock ${q.id} sample succeeded twice` });
            }
          }
        }
        go('wreck');
        act('wreck', 'look');
        act('wreck', 'call');
        act('wreck', 'board');
        if (strat === 'repeat_and_noop') {
          if (s.act('wreck', 'look')?.ok) faults.push({ label: tag, kind: 'repeat', steps: trace.slice(-6), msg: 'wreck look succeeded twice' });
          if (s.act('wreck', 'call')?.ok) faults.push({ label: tag, kind: 'repeat', steps: trace.slice(-6), msg: 'wreck call succeeded twice' });
        }
      }

      // Phase 3: wreck-work.js + visit.js
      if (s.get('wreck').worked) {
        reach.boarded++;
        const hull = HULLS['exu-P-role3'];
        const w = n < 40
          ? wreckOf(new FieldBattle([hull, HULLS['exu-P-role1']], { seed: u.seed }).sides[0], { seed: u.seed, crew: [] })
          : wreckOf({ ship: hull, P: hull.parts.map((p) => ({ ...p, ok: true, hurt: 0.25 })), crew: [] }, { seed: u.seed });
        const S = new Site(w, {
          seed: u.seed,
          room: u.room,
          speed: u.work,
          names: Array(9).fill('x'),
          crew: Array.from({ length: u.ship.people }, (_, id) => ({ id, name: `P${id}` })),
          guests: [{ id: 'cold', name: 'It', hour: 5 + (u.seed % 4) * 0.7, warn: 10 }],
        });
        const tot0 = wreckTotal(S.w);
        for (let i = 0; i < Math.max(1, u.ship.people - 4); i++) {
          S.put(i, i < 4 ? 'search' : 'salvage');
        }
        let h = 0;
        for (; h < 20 && !S.coming(); h++) S.hour();
        const tot1 = wreckTotal(S.w);
        if (Math.abs(tot1 - tot0) > 1e-3) {
          faults.push({ label: tag, kind: 'mass-drift', steps: trace.slice(-6), msg: `wreck-work total drifted ${tot0} -> ${tot1}` });
        }
        if (!S.coming()) {
          faults.push({ label: tag, kind: 'loop', steps: trace.slice(-6), msg: 'guest did not arrive within 20 hours' });
        } else {
          reach.guestCame++;
          v = new Visit({ min: S.coming().min, person: u.person });
          if (strat === 'leave_crew') {
            const left1 = S.leave();
            const left2 = S.leave();
            if (left2.left.length || left2.hidden.length || left2.waits.length) {
              faults.push({ label: tag, kind: 'repeat', steps: trace.slice(-6), msg: 'Site.leave() reported crew left twice' });
            }
            got.left = left1.left.length;
            got.hidden = left1.hidden.length;
            got.saved = S.got.length;
            if (got.left > 0) reach.leftCrew++;
          } else {
            S.call();
            v.act('jump');
            for (const id of ['listen', ...(n % 2 ? ['scan'] : [])]) {
              const rv = v.act(id);
              if (rv) S.back(rv.min);
            }
            let wg = 0;
            while (v.min > 0 && S.outside().length && wg < 30) {
              S.back(1);
              v.spend(1);
              wg++;
            }
            if (v.min > 0 && S.outside().length) {
              faults.push({ label: tag, kind: 'loop', steps: trace.slice(-6), msg: 'crew return did not finish within 30 minutes' });
            }
            got.left = S.leave().left.length;
            got.saved = S.got.length;
          }
        }
      }

      v ??= new Visit({ min: 10, person: u.person });
      if (strat === 'repeat_and_noop') {
        v.act('jump');
        v.spend(v.min);
        if (v.act('listen') != null) faults.push({ label: tag, kind: 'visit-min0', steps: trace.slice(-6), msg: 'Visit allowed listen at min=0' });
      } else {
        if (v.jump == null) v.act('jump');
        v.spend(v.min);
      }

      const f2 = runDuel(u, 8000 + n, { it: true, early2: v.jump });
      const donePayload = {
        ...s.tally,
        ...got,
        t: s.t,
        xeno: { ...v.out(), how: f2.gone ? 'left' : f2.won === false ? 'broken' : 'went', hits: 0, shots: false, turns: f2.turns },
      };
      const d1 = m.done(donePayload);
      if (!d1) faults.push({ label: tag, kind: 'done-fail', steps: trace.slice(-6), msg: 'first m.done() returned false' });
      if (strat === 'repeat_and_noop' && m.done(donePayload)) {
        faults.push({ label: tag, kind: 'repeat', steps: trace.slice(-6), msg: 'm.done() succeeded twice' });
      }

      // Phase 4: tug -> ask -> pay -> end -> open
      if (m.state.at === 'tug') {
        const beforeTug = JSON.stringify(m.state);
        trace.push('tug:home');
        if (!m.act('home') || JSON.stringify(m.state) === beforeTug) {
          faults.push({ label: tag, kind: 'no-op', steps: trace.slice(-6), msg: 'tug home failed or changed nothing' });
        }
      }
      let qGuard = 0;
      while (m.state.at === 'ask' && qGuard++ < 10) {
        const av = m.view();
        const beforeAsk = JSON.stringify(m.state);
        const pickAsk = strat === 'careless' ? av.choices.at(-1).id : av.choices[0].id;
        trace.push(`ask:${pickAsk}`);
        if (!m.act(pickAsk) || JSON.stringify(m.state) === beforeAsk) {
          faults.push({ label: tag, kind: 'no-op', steps: trace.slice(-6), msg: `ask ${pickAsk} failed or changed nothing` });
        }
      }
      if (m.state.at !== 'pay') {
        faults.push({ label: tag, kind: 'dead-end', steps: trace.slice(-8), msg: `expected pay after ask, got ${m.state.at}` });
        continue;
      }
      reach.paid++;

      const r = m.stars();
      if (!(r.all >= 0 && r.all <= 9)) {
        faults.push({ label: tag, kind: 'range', steps: trace.slice(-6), msg: `stars out of range: ${r.all}` });
      }
      const rewardId = ['module', 'veteran', 'right'][n % 3];
      const moneyBefore = m.state.money;
      trace.push(`pay:${rewardId}`);
      assert.ok(m.act(rewardId), `${tag}: reward ${rewardId} failed`);
      if (strat === 'repeat_and_noop') {
        const moneyAfter = m.state.money;
        for (const rid of ['module', 'veteran', 'right']) {
          if (m.act(rid)) faults.push({ label: tag, kind: 'repeat', steps: trace.slice(-6), msg: `reward ${rid} claimed again at end` });
        }
        if (m.state.money !== moneyAfter) faults.push({ label: tag, kind: 'repeat', steps: trace.slice(-6), msg: 'money changed on repeat reward attempt' });
        if (m.act('other')) {
          if (m.act('other')) faults.push({ label: tag, kind: 'repeat', steps: trace.slice(-6), msg: 'other order swap succeeded twice' });
        }
      }
      assert.ok(moneyBefore >= 0 && m.state.money >= moneyBefore, `${tag}: money dropped on pay`);

      const endV = m.view();
      checkFinite(endV, `${tag} endView`, faults);
      checkFinite(m.state, `${tag} endState`, faults);
      const endSnap = JSON.stringify(m.state);
      const reloaded = load(JSON.parse(endSnap));
      if (!reloaded || JSON.stringify(reloaded.state) !== endSnap) {
        faults.push({ label: tag, kind: 'save-load', steps: trace.slice(-6), msg: 'load() failed or altered state at end' });
      }

      const finalPick = strat === 'careless' ? 'refuse' : 'take';
      trace.push(`end:${finalPick}`);
      assert.ok(m.act(finalPick), `${tag}: ${finalPick} failed at end`);
      assert.equal(m.state.at, 'open');
    } catch (err) {
      faults.push({ label: tag, kind: 'exception', steps: trace.slice(-10), msg: String(err?.stack || err).slice(0, 400) });
    }
  }

  // Targeted regression probes for editable files (unconditional assertions).
  const wEdge = wreckOf(new FieldBattle([HULLS['exu-P-role3'], HULLS['exu-P-role1']], { seed: 44 }).sides[0], { seed: 44, crew: [] });
  const mainEdgeMod = wEdge.mods.find((m) => m.at === 'main');
  assert.ok(mainEdgeMod, 'fixture must contain a main-hull module');
  const sEdge = new Site(wEdge, { seed: 44, room: 1e6, speed: 1, names: [], crew: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }] });
  const tStart = wreckTotal(sEdge.w);
  assert.equal(sEdge.scrap(mainEdgeMod.i), true);
  assert.ok(Math.abs(wreckTotal(sEdge.w) - tStart) <= 1e-3, 'scrap() broke mass conservation');
  assert.equal(sEdge.scrap(mainEdgeMod.i), false, 'scrap() allowed scrapping same module twice');

  const wNev = wreckOf({ ship: HULLS['exu-P-role3'], P: HULLS['exu-P-role3'].parts.map((p) => ({ ...p, ok: true, hurt: 0.25 })), crew: [] }, { seed: 45 });
  const nevMod = wNev.mods.find((m) => m.at === 'main' && (m.kind === 'folder' || m.kind === 'reactor'));
  assert.ok(nevMod, 'fixture must contain a main-hull folder or reactor module');
  const tightRoom = Math.floor(nevMod.kg * 0.45);
  const sTight = new Site(wNev, { seed: 45, room: tightRoom, speed: 1, names: [], crew: [{ id: 0, name: 'A' }] });
  const totalBeforeRefuse = wreckTotal(sTight.w);
  assert.equal(sTight.scrap(nevMod.i), false, 'scrap() must refuse module whose yield exceeds free hold');
  assert.equal(sTight.held(), 0, 'refused scrap() must not add goods');
  assert.equal(wreckTotal(sTight.w), totalBeforeRefuse, 'refused scrap() must leave wreck mass unchanged');
  const sDrift = new Site({ ...wNev, mods: [{ ...nevMod, i: 999, at: 'adrift' }] }, { seed: 45, room: 1e9, speed: 1, names: [], crew: [{ id: 0, name: 'A' }] });
  assert.equal(sDrift.scrap(999), false, 'scrap() must refuse adrift module');

  // fewer(1) removes assigned human crew and clears active recall when nobody remains outside.
  const sCrew = new Site(wreckOf({ ship: HULLS['exu-P-role3'], P: HULLS['exu-P-role3'].parts.map((p) => ({ ...p, ok: true, hurt: 0.25 })), crew: [] }, { seed: 46 }), {
    seed: 46, room: 1e6, speed: 1, names: [], crew: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }, { id: 2, name: 'C' }],
  });
  sCrew.put(0, 'search');
  sCrew.put(1, 'search');
  sCrew.put(2, 'search');
  sCrew.fewer(1);
  assert.equal(sCrew.crew.filter((m) => !m.left).length, 1, 'fewer(1) must reduce assigned human crew to 1');
  sCrew.hour();
  sCrew.call();
  assert.equal(sCrew.calls, true);
  sCrew.fewer(1);
  assert.equal(sCrew.crew[0].job, 'search');

  const sRecall = new Site(wreckOf({ ship: HULLS['exu-P-role3'], P: HULLS['exu-P-role3'].parts.map((p) => ({ ...p, ok: true, hurt: 0.25 })), crew: [] }, { seed: 47 }), {
    seed: 47, room: 1e6, speed: 1, names: [], crew: [{ id: 0, name: 'M', kind: 'machine' }, { id: 1, name: 'H', kind: 'person' }],
  });
  sRecall.put(1, 'search');
  sRecall.hour();
  sRecall.call();
  assert.equal(sRecall.calls, true);
  sRecall.fewer(1);
  assert.equal(sRecall.calls, false, 'fewer() must clear calls when no outside crew remain');

  // hex-scene.js:86 hide interrupted by combat must not disable drive or claim undetected.
  const scHide = new Scene({ seed: 12, sensor: 3, always: true });
  const rHide = scHide.get('raider');
  const rockHide = scHide.rocks[0];
  rHide.mind = 'comes';
  rHide.drive = true;
  rHide.p = [rockHide.p[0] + rockHide.r + 900, rockHide.p[1], rockHide.p[2]];
  scHide.me.p = [rockHide.p[0] - rockHide.r - 3, rockHide.p[1], rockHide.p[2]];
  scHide.best.set(rockHide.id, { step: 3, now: 3, t: 0, p: [...rockHide.p], way: [1, 0, 0] });
  const hideOut = scHide.act(rockHide.id, 'hide');
  assert.equal(hideOut?.ok, true, 'hide action fixture must execute');
  assert.ok(scHide.over, 'hide action fixture must trigger combat during the 3-minute maneuver');
  assert.equal(scHide.me.drive, true, 'interrupted hide must not disable drive after combat opens');
  assert.ok(!/Nobody you can see/.test(hideOut.text), 'interrupted hide claimed undetected');

  // Out-of-scope fault probes (logged for the owner of union-mission.js and visit.js; not edited here).
  const reportedFaults = [];
  const { q: capE } = makeCaptain(0);
  const mNeg = start(capE, 9999);
  const peopleBeforeEdge = mNeg.who.ship.people;
  mNeg.state.at = 'hex';
  mNeg.done({ dead: -5, left: -3, credits: -500 });
  if (mNeg.state.hex.credits < 0 || mNeg.who.ship.people > peopleBeforeEdge) {
    reportedFaults.push(`seed=9999 union-mission.js:72 done() accepts negative credits (${mNeg.state.hex.credits}) and negative dead/left (crew ${peopleBeforeEdge} -> ${mNeg.who.ship.people})`);
  }

  const survCap = person({ ...fresh(), life: 'custom', ship: 'explore', person: ['curious', 'careful'], good: ['surveyor', 'intel'], bad: 'wound', points: { captain: 2, gunnery: 1, engineering: 1, trade: 1, science: 2, diplomacy: 1 } });
  assert.ok(survCap.ok);
  const mSurv = start(survCap, 501);
  mSurv.act('crew');
  mSurv.act('undock');
  const homeHex = mSurv.map.s.at;
  const nbrHex = mSurv.map.near()[0];
  for (let i = 0; i < 6; i++) {
    mSurv.act(`hex:${i % 2 === 0 ? nbrHex : homeHex}`);
    mSurv.act('scan');
  }
  if (mSurv.state.scans >= 6) {
    reportedFaults.push(`seed=501 union-mission.js:42,54 surveyor earns unlimited chart pay by re-scanning visited hexes (scans=${mSurv.state.scans}, charts=${mSurv.state.scans * 2500} cr)`);
  }

  const pressCap = person({ ...fresh(), life: 'custom', ship: 'fight', person: ['bold', 'disciplined'], good: ['intel', 'prize'], bad: 'pressed', points: { captain: 2, gunnery: 2, engineering: 1, trade: 1, science: 1, diplomacy: 1 } });
  assert.ok(pressCap.ok);
  const mPress = start(pressCap, 502);
  mPress.state.at = 'hex';
  mPress.done({ raider: 'beaten', dead: 8, left: 0, saved: 0, xeno: { listened: true, scanned: true, stayed: false, turns: 6, how: 'went' } });
  mPress.state.at = 'pay';
  mPress.act('right');
  if (mPress.state.extra?.some((t) => /You brought everybody home/.test(t))) {
    reportedFaults.push('seed=502 union-mission.js:56 pressed payday() prints "You brought everybody home." when crew dropped to floor of 4');
  }

  const vetCap = person({ ...fresh(), life: 'custom', ship: 'fight', person: ['bold', 'disciplined'], good: ['spine', 'marine'], bad: 'wound', points: { captain: 1, gunnery: 4, engineering: 1, trade: 1, science: 1, diplomacy: 0 } });
  assert.ok(vetCap.ok && vetCap.skills.gunnery === 5);
  const mVet = start(vetCap, 503);
  mVet.state.at = 'hex';
  mVet.done({ raider: 'beaten', dead: 0, left: 0, saved: 0, xeno: { listened: true, scanned: true, stayed: false, turns: 6, how: 'went' } });
  mVet.state.at = 'pay';
  mVet.act('veteran');
  if (/goes up to 5\./.test(mVet.state.reward?.now || '')) {
    reportedFaults.push('seed=503 union-mission.js:61 give("veteran") wastes skill point at cap 5 while announcing "goes up to 5."');
  }

  const vZero = new Visit({ min: 0, person: [] });
  if (vZero.act('jump') !== null) {
    reportedFaults.push('seed=none visit.js:11 act("jump") succeeds when min === 0 (no time left to charge folder)');
  }

  console.log(`# sandbox-stress summary: seeds=360 lives=${livesSeen.size} ships=${shipsSeen.size} goods=${goodsSeen.size} bads=${badsSeen.size} persons=${personsSeen.size} reach=${JSON.stringify(reach)} faults=${faults.length} reportedFaults=${reportedFaults.length}`);
  if (faults.length) console.log('# FAULTS:', JSON.stringify(faults.slice(0, 20), null, 2));
  if (reportedFaults.length) console.log('# REPORTED_FAULTS:', JSON.stringify(reportedFaults, null, 2));

  assert.equal(livesSeen.size, 3);
  assert.ok(shipsSeen.size >= SHIPS.length, `expected >= ${SHIPS.length} ships, got ${shipsSeen.size}`);
  assert.equal(goodsSeen.size, GOOD.length);
  assert.equal(badsSeen.size, BAD.length);
  assert.equal(personsSeen.size, PERSON.length);
  assert.equal(reach.hex, 360, 'every seed must reach the hex');
  assert.equal(reach.paid, 360, 'every seed must reach payment');
  assert.ok(reach.boarded >= 200, `expected >= 200 runs to board the wreck, got ${reach.boarded}`);
  assert.ok(reach.guestCame >= 200, `expected >= 200 runs to trigger wreck guest, got ${reach.guestCame}`);
  assert.ok(reach.leftCrew >= 50, `expected >= 50 leave_crew runs to leave crew behind, got ${reach.leftCrew}`);
  assert.equal(faults.length, 0, `sandbox-stress found ${faults.length} fault(s): ${JSON.stringify(faults.slice(0, 5))}`);
});
