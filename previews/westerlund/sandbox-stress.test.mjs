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

function checkFiniteJson(obj, label, faults) {
  let txt;
  try {
    txt = JSON.stringify(obj);
  } catch (e) {
    faults.push({ label, kind: 'serialize', msg: String(e) });
    return;
  }
  if (/\bNaN\b|\bInfinity\b|undefined/.test(txt)) {
    faults.push({ label, kind: 'non-finite', msg: txt.slice(0, 160) });
  }
}

test('sandbox-stress: 360 seeded runs across all lives, ships, traits, careless choices, and fault probes', () => {
  const faults = [];
  const strategies = ['optimal', 'careless', 'leave_crew', 'repeat_and_noop'];
  const livesSeen = new Set();
  const shipsSeen = new Set();
  const goodsSeen = new Set();
  const badsSeen = new Set();
  const personsSeen = new Set();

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
    let m = start(cap, seed);

    // Phase 1: relay -> crew -> way -> hex
    let stepGuard = 0;
    while (m.state.at !== 'hex' && stepGuard++ < 30) {
      const v = m.view();
      checkFiniteJson(v, `${tag} view(${m.state.at})`, faults);
      if (!v.choices.length) {
        faults.push({ label: tag, kind: 'dead-end', msg: `no choices at ${m.state.at}` });
        break;
      }
      if (m.state.at === 'way' && v.choices.some((c) => c.id === 'enter')) {
        m.act('enter');
      } else if (m.state.at === 'way' && strat === 'careless') {
        const before = JSON.stringify(m.state);
        const res = m.act(rng() < 0.4 ? 'scan' : 'listen');
        if (!res) faults.push({ label: tag, kind: 'act-fail', msg: `way act failed` });
        if (JSON.stringify(m.state) === before) faults.push({ label: tag, kind: 'no-op', msg: `way act changed nothing` });
      } else if (m.state.at === 'way') {
        m.act(rng() < 0.25 ? 'scan' : 'listen');
      } else {
        const pick = strat === 'careless' ? v.choices[0].id : v.choices.at(-1).id;
        m.act(pick);
      }
      // Mid-run save/load check.
      if (stepGuard % 3 === 0) {
        const loaded = load(JSON.parse(JSON.stringify(m.state)));
        if (!loaded) faults.push({ label: tag, kind: 'save-load', msg: `load() returned null at ${m.state.at}` });
        else m = loaded;
      }
    }
    if (m.state.at !== 'hex') {
      faults.push({ label: tag, kind: 'loop', msg: `did not reach hex in 30 steps (at=${m.state.at})` });
      continue;
    }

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
      const f = runDuel(u, 7000 + n, { ambush: s.over.ambush, early: u.early });
      s.settle(f);
      got.dead += f.dead || 0;
    };
    const go = (id) => {
      for (let k = 0; k < 40; k++) {
        const c = s.choices(id).find((q) => q.id === 'go');
        if (!c || c.why) return;
        s.act(id, 'go');
        settle();
      }
    };
    const act = (id, what) => {
      const c = s.choices(id).find((q) => q.id === what);
      if (c && !c.why) {
        const before = JSON.stringify({ t: s.t, tally: s.tally, things: s.things.map((x) => [x.id, x.done, x.looked, x.hailed, x.worked]) });
        const out = s.act(id, what);
        if (out?.ok && JSON.stringify({ t: s.t, tally: s.tally, things: s.things.map((x) => [x.id, x.done, x.looked, x.hailed, x.worked]) }) === before && what !== 'board' && what !== 'attack' && what !== 'trap' && what !== 'accept') {
          faults.push({ label: tag, kind: 'no-op', msg: `hex s.act(${id}, ${what}) returned ok with no state change` });
        }
        settle();
        return out;
      }
      return null;
    };

    if (strat === 'careless') {
      // Spam scans, hail raider and accept trap if offered, skip wreck.
      for (let k = 0; k < 3; k++) { s.scan(); settle(); }
      act('raider', 'hail');
      act('raider', 'accept');
    } else {
      go('buoy');
      act('buoy', 'log');
      if (strat === 'repeat_and_noop') {
        const rep = s.act('buoy', 'log');
        if (rep?.ok) faults.push({ label: tag, kind: 'repeat', msg: 'buoy log succeeded twice' });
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
            faults.push({ label: tag, kind: 'repeat', msg: `rock ${q.id} sample succeeded twice` });
          }
        }
      }
      go('wreck');
      act('wreck', 'look');
      act('wreck', 'call');
      act('wreck', 'board');
      if (strat === 'repeat_and_noop') {
        if (s.act('wreck', 'look')?.ok) faults.push({ label: tag, kind: 'repeat', msg: 'wreck look succeeded twice' });
        if (s.act('wreck', 'call')?.ok) faults.push({ label: tag, kind: 'repeat', msg: 'wreck call succeeded twice' });
      }
    }

    // Phase 3: wreck-work.js + visit.js
    if (s.get('wreck').worked) {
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
      for (let k = 0; k < 20 && !S.coming(); k++) S.hour();
      const tot1 = wreckTotal(S.w);
      if (Math.abs(tot1 - tot0) > 1e-3) {
        faults.push({ label: tag, kind: 'mass-drift', msg: `wreck-work total drifted ${tot0} -> ${tot1}` });
      }
      if (S.coming()) {
        v = new Visit({ min: S.coming().min, person: u.person });
        if (strat === 'leave_crew') {
          // Intentionally do NOT wait for crew; call leave() immediately!
          const left1 = S.leave();
          const left2 = S.leave();
          if (left2.left.length || left2.hidden.length || left2.waits.length) {
            faults.push({ label: tag, kind: 'repeat', msg: 'Site.leave() reported crew left twice' });
          }
          got.left = left1.left.length;
          got.hidden = left1.hidden.length;
          got.saved = S.got.length;
        } else {
          S.call();
          v.act('jump');
          for (const id of ['listen', ...(n % 2 ? ['scan'] : [])]) {
            const rv = v.act(id);
            if (rv) S.back(rv.min);
          }
          let wg = 0;
          while (v.min > 0 && S.outside().length && wg++ < 30) {
            S.back(1);
            v.spend(1);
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
      if (v.act('listen') != null) faults.push({ label: tag, kind: 'visit-min0', msg: 'Visit allowed listen at min=0' });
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
    if (!d1) faults.push({ label: tag, kind: 'done-fail', msg: 'first m.done() returned false' });
    if (strat === 'repeat_and_noop' && m.done(donePayload)) {
      faults.push({ label: tag, kind: 'repeat', msg: 'm.done() succeeded twice' });
    }

    // Phase 4: tug -> ask -> pay -> end -> open
    if (m.state.at === 'tug') m.act('home');
    let qGuard = 0;
    while (m.state.at === 'ask' && qGuard++ < 10) {
      const av = m.view();
      m.act(strat === 'careless' ? av.choices.at(-1).id : av.choices[0].id);
    }
    if (m.state.at !== 'pay') {
      faults.push({ label: tag, kind: 'dead-end', msg: `expected pay after ask, got ${m.state.at}` });
      continue;
    }

    const r = m.stars();
    if (!(r.all >= 0 && r.all <= 9)) {
      faults.push({ label: tag, kind: 'range', msg: `stars out of range: ${r.all}` });
    }
    const rewardId = ['module', 'veteran', 'right'][n % 3];
    const moneyBefore = m.state.money;
    assert.ok(m.act(rewardId), `${tag}: reward ${rewardId} failed`);
    if (strat === 'repeat_and_noop') {
      // Try claiming every reward again while at 'end'.
      const moneyAfter = m.state.money;
      for (const rid of ['module', 'veteran', 'right']) {
        if (m.act(rid)) faults.push({ label: tag, kind: 'repeat', msg: `reward ${rid} claimed again at end` });
      }
      if (m.state.money !== moneyAfter) faults.push({ label: tag, kind: 'repeat', msg: 'money changed on repeat reward attempt' });
      if (m.act('other')) {
        if (m.act('other')) faults.push({ label: tag, kind: 'repeat', msg: 'other order swap succeeded twice' });
      }
    }
    assert.ok(moneyBefore >= 0 && m.state.money >= moneyBefore, `${tag}: money dropped on pay`);

    const endV = m.view();
    checkFiniteJson(endV, `${tag} endView`, faults);
    checkFiniteJson(m.state, `${tag} endState`, faults);
    const reloaded = load(JSON.parse(JSON.stringify(m.state)));
    if (!reloaded) faults.push({ label: tag, kind: 'save-load', msg: 'load() failed at end' });

    const finalPick = strat === 'careless' ? 'refuse' : 'take';
    assert.ok(m.act(finalPick), `${tag}: ${finalPick} failed at end`);
    assert.equal(m.state.at, 'open');
  }

  // AG-fixed edge probes (must pass cleanly).
  const wEdge = wreckOf(new FieldBattle([HULLS['exu-P-role3'], HULLS['exu-P-role1']], { seed: 44 }).sides[0], { seed: 44, crew: [] });
  const sEdge = new Site(wEdge, { seed: 44, room: 1e6, speed: 1, names: [], crew: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }] });
  const tStart = wreckTotal(sEdge.w);
  if (sEdge.w.mods[0]) {
    const modId = sEdge.w.mods[0].i;
    assert.equal(sEdge.scrap(modId), true);
    assert.ok(Math.abs(wreckTotal(sEdge.w) - tStart) <= 1e-3, 'scrap() broke mass conservation');
    assert.equal(sEdge.scrap(modId), false, 'scrap() allowed scrapping same module twice');
  }
  const wNev = wreckOf({ ship: HULLS['exu-P-role3'], P: HULLS['exu-P-role3'].parts.map((p) => ({ ...p, ok: true, hurt: 0.25 })), crew: [] }, { seed: 45 });
  const nevMod = wNev.mods.find((m) => m.kind === 'folder' || m.kind === 'reactor') || wNev.mods[0];
  if (nevMod) {
    // Set hold just above 0.5*kg so old (m.kg > free*2) guard would have allowed it, while nevenite yield overflows.
    const sTight = new Site(wNev, { seed: 45, room: Math.floor(nevMod.kg * 0.51), speed: 1, names: [], crew: [{ id: 0, name: 'A' }] });
    const didScrap = sTight.scrap(nevMod.i);
    assert.ok(!didScrap || sTight.held() <= sTight.room + 1e-6, `scrap() overfilled hold (${Math.round(sTight.held())} > ${sTight.room})`);
    // Non-main module must also be refused.
    const sDrift = new Site({ ...wNev, mods: [{ ...nevMod, i: 999, at: 'adrift' }] }, { seed: 45, room: 1e9, speed: 1, names: [], crew: [{ id: 0, name: 'A' }] });
    assert.equal(sDrift.scrap(999), false, 'scrap() allowed scrapping adrift module');
  }
  const sCrew = new Site(wreckOf({ ship: HULLS['exu-P-role3'], P: HULLS['exu-P-role3'].parts.map((p) => ({ ...p, ok: true, hurt: 0.25 })), crew: [] }, { seed: 46 }), {
    seed: 46, room: 1e6, speed: 1, names: [], crew: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }, { id: 2, name: 'C' }],
  });
  sCrew.put(0, 'search');
  sCrew.put(1, 'search');
  sCrew.put(2, 'search');
  sCrew.fewer(1);
  assert.equal(sCrew.crew.filter((m) => !m.left).length, 1, 'wreck-work.js fewer(1) must reduce assigned human crew down to 1');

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
  if (scHide.over) {
    assert.equal(scHide.me.drive, true, 'interrupted hide must not disable drive after combat opens');
    assert.ok(!/Nobody you can see/.test(hideOut.text), 'interrupted hide claimed undetected');
  }

  // Claude-owned fault probes (reported under Needed from Claude; do NOT edit Claude-owned files).
  const claudeFaults = [];
  const { q: capE } = makeCaptain(0);
  const mNeg = start(capE, 9999);
  const peopleBeforeEdge = mNeg.who.ship.people;
  mNeg.state.at = 'hex';
  mNeg.done({ dead: -5, left: -3, credits: -500 });
  if (mNeg.state.hex.credits < 0 || mNeg.who.ship.people > peopleBeforeEdge) {
    claudeFaults.push(`union-mission.js:72 done() accepts negative credits (${mNeg.state.hex.credits}) and negative dead/left (crew ${peopleBeforeEdge} -> ${mNeg.who.ship.people})`);
  }

  // Surveyor chart exploit: bouncing between 2 adjacent hexes scanning yields unlimited credits.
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
    claudeFaults.push(`union-mission.js:42,54 surveyor earns unlimited chart pay by re-scanning visited hexes (scans=${mSurv.state.scans}, charts=${mSurv.state.scans * 2500} cr)`);
  }

  // Pressed crew payday text bug when losses hit the 4-person floor.
  const pressCap = person({ ...fresh(), life: 'custom', ship: 'fight', person: ['bold', 'disciplined'], good: ['intel', 'prize'], bad: 'pressed', points: { captain: 2, gunnery: 2, engineering: 1, trade: 1, science: 1, diplomacy: 1 } });
  assert.ok(pressCap.ok);
  const mPress = start(pressCap, 502);
  mPress.state.at = 'hex';
  mPress.done({ raider: 'beaten', dead: 8, left: 0, saved: 0, xeno: { listened: true, scanned: true, stayed: false, turns: 6, how: 'went' } });
  mPress.state.at = 'pay';
  mPress.act('right');
  if (mPress.state.extra?.some((t) => /You brought everybody home/.test(t))) {
    claudeFaults.push('union-mission.js:56 pressed payday() prints "You brought everybody home." when crew dropped to floor of 4');
  }

  // Veteran reward silently wastes skill bonus at cap 5.
  const vetCap = person({ ...fresh(), life: 'custom', ship: 'fight', person: ['bold', 'disciplined'], good: ['spine', 'marine'], bad: 'wound', points: { captain: 1, gunnery: 4, engineering: 1, trade: 1, science: 1, diplomacy: 0 } });
  assert.ok(vetCap.ok && vetCap.skills.gunnery === 5);
  const mVet = start(vetCap, 503);
  mVet.state.at = 'hex';
  mVet.done({ raider: 'beaten', dead: 0, left: 0, saved: 0, xeno: { listened: true, scanned: true, stayed: false, turns: 6, how: 'went' } });
  mVet.state.at = 'pay';
  mVet.act('veteran');
  if (/goes up to 5\./.test(mVet.state.reward?.now || '')) {
    claudeFaults.push('union-mission.js:61 give("veteran") wastes skill point at cap 5 while announcing "goes up to 5."');
  }

  // visit.js:11 act('jump') succeeds at min === 0.
  const vZero = new Visit({ min: 0, person: [] });
  if (vZero.act('jump') !== null) {
    claudeFaults.push('visit.js:11 act("jump") succeeds when min === 0 (no time left to charge folder)');
  }

  // Print findings clearly so AG fixes editable files and logs Claude-owned files under Needed from Claude.
  console.log(`# sandbox-stress summary: seeds=360 lives=${livesSeen.size} ships=${shipsSeen.size} goods=${goodsSeen.size} bads=${badsSeen.size} persons=${personsSeen.size} faults=${faults.length} claudeFaults=${claudeFaults.length}`);
  if (faults.length) {
    console.log('# FAULTS:', JSON.stringify(faults.slice(0, 20), null, 2));
  }
  if (claudeFaults.length) {
    console.log('# CLAUDE_FAULTS:', JSON.stringify(claudeFaults, null, 2));
  }

  assert.ok(livesSeen.size === 3, `expected 3 lives, got ${livesSeen.size}`);
  assert.ok(shipsSeen.size >= SHIPS.length, `expected >= ${SHIPS.length} ships, got ${shipsSeen.size}`);
  assert.ok(goodsSeen.size === GOOD.length, `expected all ${GOOD.length} GOOD traits, got ${goodsSeen.size}`);
  assert.ok(badsSeen.size === BAD.length, `expected all ${BAD.length} BAD traits, got ${badsSeen.size}`);
  assert.ok(personsSeen.size === PERSON.length, `expected all ${PERSON.length} PERSON traits, got ${personsSeen.size}`);
  assert.equal(faults.length, 0, `sandbox-stress found ${faults.length} fault(s): ${JSON.stringify(faults.slice(0, 5))}`);
});
