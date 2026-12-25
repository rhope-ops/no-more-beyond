// Rivals who remember in the one world (contract: docs/tasks/westerlund-world.md, plan: docs/tasks/westerlund-rivals.md).
// Ties named captains to real ships that existed before the deed. Up to 12 live; <=1 scene every 20 days; no numeric feel leaked in view().
import { hexAt, apart } from './game-hex.js';
import { HULLS } from './intel-data.js';
import { STAFF } from './doctrine.js';
import { room } from './game-me.js';
import { RIVAL, REACH_MIND, nameFor, pickTraits, applyDeed, moodOf, wordOf, whySentence, skillMod, feelingPower, pickScene, reachReturn, returnLine } from './rivals.js';

const no = (why) => ({ ok: false, why });
const placeLabel = (w, at) => {
  if (!at) return 'open space';
  if (w.places?.[at]?.name) return w.places[at].name;
  if (/^y\d+\./.test(at)) {
    const sys = w.systems?.[at.split('.')[0]];
    return sys?.name ? `deep space in ${sys.name}` : 'open space';
  }
  return at;
};
const kindFor = (w, ship, deed) => {
  if (deed === 'former') return 'former';
  const S = w.ships[ship];
  if (!S) return 'trader';
  if (S.own === 'pir') return 'pirate';
  if (S.tags?.includes('role:trader')) return 'trader';
  return 'war';
};
const dropBody = (w, x, r, why) => { if (r.person && w.people[r.person]) x.gone(r.person, why); r.person = null; };
const returnBody = (w, x, r, why) => {
  const had = !!(r.person && w.people[r.person]);
  dropBody(w, x, r, why);
  if (had && r.fromCrew && r.ship && w.ships[r.ship]?.state === 'fit') x.set(r.ship, { crew: (w.ships[r.ship].crew || 0) + 1 });
  r.fromCrew = false;
};
const prune = (my) => { my.list = my.list.filter((q) => q.state === 'live' || q.state === 'returning'); };
function evict(w, my, x, day) {
  prune(my);
  if (my.list.length < RIVAL.max) return true;
  const old = my.list.filter((q) => !q.due && q.state === 'live' && day - q.last >= RIVAL.dropDays).sort((a, b) => feelingPower(a) - feelingPower(b))[0];
  if (old) { returnBody(w, x, old, 'forgotten'); my.list = my.list.filter((q) => q.id !== old.id); my.log.push({ id: old.id, name: old.name, end: 'forgotten', day, why: 'Not seen for a year.' }); if (my.log.length > RIVAL.maxLog) my.log.shift(); return true; }
  const weak = my.list.filter((q) => !q.due && q.state === 'live').sort((a, b) => feelingPower(a) - feelingPower(b) || a.last - b.last)[0];
  if (!weak) return false;
  returnBody(w, x, weak, 'forgotten');
  my.list = my.list.filter((q) => q.id !== weak.id);
  my.log.push({ id: weak.id, name: weak.name, end: 'forgotten', day, why: 'Replaced by stronger scores.' });
  if (my.log.length > RIVAL.maxLog) my.log.shift();
  return true;
}
function recordDeed(w, my, x, { what, ship, with: from, at, trick = null, allowWreck = false }) {
  const S = ship ? w.ships[ship] : null;
  if (!S || (!allowWreck && S.state === 'wreck') || ship === w.me.ship) return;
  let r = my.list.find((q) => q.ship === ship && q.state === 'live');
  if (!r) {
    if (!evict(w, my, x, w.day)) return;
    const name = nameFor(x.r), own = S.own;
    let fromCrew = false, person = null;
    if (S.state !== 'wreck') {
      if ((S.crew || 0) >= 1) { x.set(ship, { crew: S.crew - 1 }); fromCrew = true; }
      person = x.person({ name, kind: own === 'mma' ? 'tissue' : 'person', job: 'captain', at: S.at || w.me.at, own }) || null;
    }
    r = {
      id: `rv${++my.n}`, person, fromCrew, name, ship,
      kind: kindFor(w, ship, what), from: from || own,
      traits: pickTraits(x.r), feel: { debt: 0, grudge: 0, respect: 0 },
      past: [], trick: trick || what, returns: 0,
      level: 0, scar: 0, due: null, last: w.day, first: w.day, state: 'live',
    };
    my.list.push(r);
  }
  applyDeed(r, what, w.day, at || hexAt(w, S.at || w.me.at));
  if (trick) r.trick = trick;
  else if (!r.trick) r.trick = what;
  if (what === 'beat') r.scar = Math.min(3, (r.scar || 0) + 1);
}
function openScene(w, my, x, r, inPerson) {
  const s = pickScene(r, x.r);
  if (!s) return false;
  const p = r.past?.[0], why = whySentence(r, placeLabel(w, p?.at));
  const line = r.returns > 0 ? `${returnLine(r)} ${s.line}` : s.line;
  my.lastScene = w.day;
  my.scene = { id: `sc${++my.n}`, rival: r.id, name: r.name, ship: r.ship, mood: s.mood, kind: s.kind, line, why, choices: s.choices, face: !!inPerson, day: w.day, ...(r.returns > 0 && { returns: r.returns, trick: r.trick || p?.what || null }) };
  r.last = w.day;
  x.say('rival.scene', { rival: r.id, scene: s.kind, mood: s.mood, face: !!inPerson });
  return true;
}

export default {
  id: 'rivals', v: 1, up: {}, after: ['me', 'pirates', 'rescue', 'crew'], every: 5,
  start: () => ({ n: 0, list: [], lastScene: -30, scene: null, log: [] }),
  step(w, my, x) {
    // returning Perdition's Reach minds take a real body from a fit Reach ship once time has passed
    for (const r of my.list) {
      if (r.state !== 'returning' || w.day < (r.readyDay ?? Infinity)) continue;
      const taken = new Set(my.list.filter((q) => q.state === 'live' && q.ship).map((q) => q.ship));
      const cands = Object.entries(w.ships).filter(([id, S]) => S.own === 'mma' && S.state === 'fit' && (S.crew || 0) >= 1 && !taken.has(id));
      const books = w.money.mma != null, pickHost = !books /* a world without the war has no treasury */ || w.money.mma >= REACH_MIND.credits ? cands.find(([, S]) => S.crew >= 2) || cands[0] : null; // no money, no body: the mind waits
      if (pickHost) {
        const [hostId, S] = pickHost;
        x.set(hostId, { crew: S.crew - 1 });
        if (books) x.pay('mma', null, REACH_MIND.credits, 'reach body');
        r.person = x.person({ name: r.name, kind: 'tissue', job: 'captain', at: hostId, own: 'mma' }) || null;
        r.fromCrew = true;
        r.ship = hostId;
        r.state = 'live';
        r.returns = (r.returns || 0) + 1;
        r.level = Math.min(5, (r.level || 0) + 1);
        r.scar = 0;
        r.last = w.day;
        if (!moodOf(r.feel)) r.feel.grudge += 2;
        delete r.readyDay; delete r.diedDay; delete r.killedDay;
        my.log.push({ id: r.id, name: r.name, end: 'returned', day: w.day, why: 'Returned in a new body.' });
        if (my.log.length > RIVAL.maxLog) my.log.shift();
        x.say('reach.return', { rival: r.id, name: r.name, ship: hostId, returns: r.returns, trick: r.trick || r.past?.[0]?.what || 'beat' });
      } else if (w.day - r.readyDay > REACH_MIND.waitMax) {
        r.state = 'dead';
        delete r.readyDay; delete r.diedDay; delete r.killedDay;
        my.log.push({ id: r.id, name: r.name, end: 'dead', day: w.day, why: 'No body available for transfer.' });
        if (my.log.length > RIVAL.maxLog) my.log.shift();
      }
    }
    // prune lost ships (survivors wait ashore, dead otherwise)
    for (const r of my.list) {
      if (r.state !== 'live') continue;
      if (w.day - r.first >= 365 && Math.floor((w.day - r.first) / 365) > (r.years || 0)) { r.years = (r.years || 0) + 1; r.level = Math.min(5, r.level + 1); }
      const S = w.ships[r.ship];
      if (!S) { dropBody(w, x, r, 'ship scrapped'); r.state = 'ruined'; if (my.scene?.rival === r.id) my.scene = null; my.log.push({ id: r.id, name: r.name, end: 'ruined', day: w.day, why: 'Ship scrapped.' }); if (my.log.length > RIVAL.maxLog) my.log.shift(); }
    }
    prune(my);
    if (my.scene && !my.list.some((r) => r.id === my.scene.rival && r.state === 'live')) my.scene = null;
    if (my.scene || w.day - my.lastScene < RIVAL.gapDays || !w.me.ship || w.me.at == null) return;
    const meHex = hexAt(w, w.me.ship);
    if (!meHex) return;
    const ready = my.list.filter((r) => r.state === 'live' && (w.day - r.first >= RIVAL.firstDays || (r.returns || 0) > 0) && moodOf(r.feel));
    if (!ready.length) return;
    // prefer face-to-face within 3 hexes, else letter
    const near = ready.find((r) => { const hx = hexAt(w, r.ship); return hx && apart(hx, meHex) <= RIVAL.nearHex; });
    const pick = near || ready[Math.floor(x.r() * ready.length)];
    openScene(w, my, x, pick, !!near);
  },
  on: {
    'met.deed'(w, my, x, e) { recordDeed(w, my, x, e); },
    'call.done'(w, my, x, e) { if (e.ship && e.how !== 'leave') recordDeed(w, my, x, { what: e.how === 'rob' ? 'robbed' : 'rescued', ship: e.ship, with: e.f, at: e.at }); },
    'call.passed'(w, my, x, e) { if (e.ship) recordDeed(w, my, x, { what: 'passed', ship: e.ship, with: e.f, at: e.at }); },
    'ship.lost'(w, my, x, e) {
      const r = my.list.find((q) => q.ship === e.ship && q.state === 'live');
      if (!r) return;
      if (r.from === 'mma') {
        dropBody(w, x, r, 'died');
        r.fromCrew = false;
        if (my.scene?.rival === r.id) my.scene = null;
        r.ship = null;
        const res = reachReturn(r, w.day, x.r);
        if (res.ok) {
          r.state = 'returning'; r.readyDay = res.readyDay; r.diedDay = w.day;
          x.say('reach.upload', { rival: r.id, name: r.name, readyDay: res.readyDay });
        } else {
          r.state = 'dead';
          my.log.push({ id: r.id, name: r.name, end: 'dead', day: w.day, why: 'Mind upload failed.' });
          if (my.log.length > RIVAL.maxLog) my.log.shift();
          prune(my);
        }
        return;
      }
      if (e.pods) { r.scar = Math.min(3, r.scar + 1); r.last = w.day; }
      else { dropBody(w, x, r, 'lost with the ship'); r.fromCrew = false; r.state = 'dead'; if (my.scene?.rival === r.id) my.scene = null; my.log.push({ id: r.id, name: r.name, end: 'dead', day: w.day, why: 'Lost with the ship.' }); if (my.log.length > RIVAL.maxLog) my.log.shift(); prune(my); }
    },
    'fight.end'(w, my, x, e) {
      if (!e.mine) return;
      for (const foe of e.sides[1] || []) {
        let r = my.list.find((q) => q.ship === foe && q.state === 'live');
        const beat = e.won === 0 || !!e.lost?.includes(foe);
        const lost = !!e.lost?.includes(foe);
        if (!r && foe && beat && w.ships[foe]?.own === 'mma' && (lost || w.ships[foe].state !== 'wreck')) {
          recordDeed(w, my, x, { what: 'beat', ship: foe, with: 'mma', at: e.place, trick: e.trick || 'guns', allowWreck: lost });
          r = my.list.find((q) => q.ship === foe && q.state === 'live');
          if (r && lost) r.killedDay = w.day;
          continue;
        }
        if (!r) continue;
        if (e.trick) r.trick = e.trick;
        if (beat) applyDeed(r, 'beat', w.day, e.place || hexAt(w, w.ships[foe]?.at || w.me.at));
        if (e.won === 1) r.level = Math.min(5, r.level + 1);
        else if (e.won === 0) r.scar = Math.min(3, r.scar + 1);
        if (r.from === 'mma' && e.lost?.includes(foe)) r.killedDay = w.day;
      }
    },
  },
  acts: {
    answer(w, my, x, { do: how } = {}) {
      const sc = my.scene;
      if (!sc) return no('No rival calls you now.');
      if (!sc.choices.includes(how)) return no('That choice is not open here.');
      const r = my.list.find((q) => q.id === sc.rival);
      if (how === 'pay' && r) { const cr = RIVAL.payCost; if (!x.pay('me', r.from, cr, 'rival settlement')) return no(`Settling costs ${cr} credits.`); my.scene = null; r.feel.grudge = 0; return { ok: true, credits: -cr, said: `You paid ${r.name} to settle the grudge.` }; }
      my.scene = null;
      if (!r) return { ok: true, said: 'They are gone.' };
      if (how === 'friend') { returnBody(w, x, r, 'friend'); r.state = 'friend'; r.feel.grudge = 0; x.stand('me', r.from, 4, 'made peace with a captain'); my.log.push({ id: r.id, name: r.name, end: 'friend', day: w.day, why: sc.why }); if (my.log.length > RIVAL.maxLog) my.log.shift(); prune(my); return { ok: true, said: `${r.name} is now your friend.` }; }
      if (how === 'end') { returnBody(w, x, r, 'even'); r.state = 'even'; r.feel.debt = 0; r.feel.grudge = 0; x.stand('me', r.from, 1, 'settled an old score'); my.log.push({ id: r.id, name: r.name, end: 'even', day: w.day, why: sc.why }); if (my.log.length > RIVAL.maxLog) my.log.shift(); prune(my); return { ok: true, said: `You and ${r.name} are even.` }; }
      if (how === 'hire') {
        const f = r.from in STAFF ? r.from : HULLS[w.ships[r.ship]?.hull]?.fleet;
        if (w.sys.crew && !((x.ask('crew', 'beds', { ship: w.me.ship, f }) ?? 0) >= 1)) { my.scene = sc; return no(`You have no bed for ${r.name}.`); }
        const oldPerson = r.person;
        let person = oldPerson;
        if (w.sys.crew) {
          dropBody(w, x, r, 'hired');
          x.say('crew.join', { ship: w.me.ship, people: [f], names: [r.name], why: 'rival' });
        } else if (oldPerson && w.people[oldPerson]) {
          x.set(oldPerson, { at: w.me.ship, own: 'me', job: 'officer' });
          r.person = null;
        } else {
          person = x.person({ name: r.name, kind: r.from === 'mma' ? 'tissue' : 'person', job: 'officer', at: w.me.ship, own: 'me' });
        }
        r.fromCrew = false; r.state = 'hired';
        my.log.push({ id: r.id, name: r.name, end: 'hired', day: w.day, why: sc.why });
        if (my.log.length > RIVAL.maxLog) my.log.shift();
        prune(my);
        return { ok: true, person: person || r.id, said: `${r.name} agrees to serve with you.` };
      }
      if (how === 'take' || how === 'more') {
        // goods and money go from hand to hand: a letter only says where they wait
        const hx = hexAt(w, r.ship), meHex = hexAt(w, w.me.ship), near = !!hx && !!meHex && apart(hx, meHex) <= RIVAL.nearHex; if ((sc.kind === 'gift' || sc.kind === 'sell') && !near) return { ok: true, kg: 0, waits: true, said: `${r.name} keeps it for you. You get it when your ships meet.` };
        r.feel.debt = how === 'more' ? 0 : Math.max(0, r.feel.debt - 2);
        if (how === 'more') r.feel.respect -= 1;
        let movedKg = 0;
        if (sc.kind === 'gift' || sc.kind === 'sell') {
          const rs = w.ships[r.ship], ms = w.ships[w.me.ship], want = how === 'more' ? 5000 : 3000;
          if (rs && ms) {
            const g = Object.keys(rs.hold || {}).find((k) => k !== 'nevenite' && rs.hold[k] > 0);
            if (g) { const n = Math.floor(Math.min(want, rs.hold[g], room(ms, g))); if (n > 0 && x.move(r.ship, w.me.ship, g, n)) movedKg = n; }
          }
          if (!movedKg && (w.money[r.from] || 0) >= 500) x.pay(r.from, 'me', how === 'more' ? 750 : 500, 'rival gift');
        } else if (sc.kind === 'warn') {
          x.say('news.new', { what: 'fleet', about: r.from, ref: r.ship, place: w.me.at, size: 1 });
          if (how === 'more') x.stand('me', r.from, -1, 'pushed a rival for more');
        } else if (sc.kind === 'distract') {
          x.stand('me', r.from, how === 'more' ? 1 : 2, 'rival distracted a hunter');
        } else {
          x.stand('me', r.from, how === 'more' ? -1 : 1, 'rival debt answered');
        }
        return { ok: true, kg: movedKg, said: how === 'more' ? 'You pushed for more. The debt is gone.' : `You accepted help from ${r.name}.` };
      }
      if (how === 'sorry') { r.feel.grudge = Math.max(0, r.feel.grudge - 1); x.stand('me', r.from, sc.kind === 'report' ? -2 : sc.kind === 'spoil' ? -3 : -1, sc.kind === 'report' ? 'reported to local law' : sc.kind === 'spoil' ? 'rival spoiled standing' : 'apologized to a rival'); return { ok: true, said: 'You made amends.' }; }
      if (how === 'fight') { x.stand('me', r.from, sc.kind === 'report' ? -2 : sc.kind === 'spoil' ? -3 : -1, 'fought a rival'); if (w.ships[r.ship]?.state === 'fit') x.say('confront', { ship: r.ship, at: w.me.at, foe: true }); return { ok: true, said: `${r.name} brings guns around.` }; }
      if (how === 'share') { r.feel.respect += 1; x.say('news.new', { what: 'fleet', about: r.from, ref: r.ship, place: w.me.at, size: 1 }); x.stand('me', r.from, 1, 'shared news with a rival'); return { ok: true, said: 'You traded news.' }; }
      if (how === 'refuse') { x.stand('me', r.from, -1, 'refused a rival offer'); return { ok: true, said: 'You parted ways.' }; }
      x.stand('me', r.from, -1, 'rival parted');
      return { ok: true, said: 'You parted ways.' };
    },
  },
  asks: {
    list: (w, my) => my.list.filter((r) => r.state === 'live').map((r) => ({ id: r.id, name: r.name, ship: r.ship, kind: r.kind, mood: wordOf(r.feel), ...(r.returns ? { returns: r.returns } : {}) })),
    count: (w, my) => my.list.filter((r) => r.state === 'live').length,
  },
  fight(w, my, x, setup) {
    for (const q of [...setup.sides.flat(), ...(setup.late || [])]) {
      const r = my.list.find((k) => k.ship === q.id && k.state === 'live');
      if (r && q.ship) q.ship.rivalSkill = skillMod(r);
    }
  },
  // NO numeric feel in view() — only words!
  view(w, my) {
    return {
      list: my.list.filter((r) => r.state === 'live').map((r) => ({
        id: r.id, name: r.name, ship: r.ship, kind: r.kind, from: r.from,
        mood: wordOf(r.feel), level: r.level, scar: r.scar,
        ...(r.returns ? { returns: r.returns, trick: r.trick || r.past?.[0]?.what || null } : {}),
        why: whySentence(r, placeLabel(w, r.past?.[0]?.at)),
      })),
      scene: my.scene ? {
        id: my.scene.id, name: my.scene.name, kind: my.scene.kind,
        mood: my.scene.mood, line: my.scene.line, why: my.scene.why,
        choices: [...my.scene.choices], face: my.scene.face,
        ...(my.scene.returns ? { returns: my.scene.returns, trick: my.scene.trick } : {}),
      } : null,
      log: my.log.slice(-6).map((l) => ({ name: l.name, end: l.end, day: l.day })),
    };
  },
};
