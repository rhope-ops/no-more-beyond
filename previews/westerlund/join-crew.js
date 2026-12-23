// The crew system in the one world (contract: docs/tasks/westerlund-world.md): the people on the ships of the player, their pay and mood, the level of the player. The rules stay in people.js, staff.js, mood.js, hire.js and deeds.js.
// my: { crews: { ship: text of Crew.save() }, player: plain Player, run: { legends, signed }, sits: { ship: who sits where in the open fight }, pods: people who lost their ship and wait for a new one, auto: pay by itself, rebels: { ship, day } | null, news: [] }
// It says: crew.mood { ship, kind, n }, crew.payday { ship, due }, crew.left { ship, n, unpaid }, crew.back { n }
import { Crew } from './people.js';
import { recruit, aboard, after, perksOf, succeed } from './staff.js';
import { worked, payday, due, dock, mutiny, talk, settle, price, fight, yield_, chance, payroll, pulse } from './mood.js';
import { Player, fought, earn, danger, power, JOBS } from './deeds.js';
import { candidates, sign } from './hire.js';
import { effects, PERKS } from './perks.js'; import { traitsOf, known } from './traits.js'; import { title } from './deeds.js';
import { muster } from './crew.js'; import { staff } from './shipdata.js'; import { STAFF } from './doctrine.js'; import { cls } from './game-map.js';
export const EVERY = 5; // days in one step
// the places on a ship for so many people, when nobody has its plan: only a fight brings the true ship, and aboard() then gives everybody a place there
const part = (kind, seats, id) => ({ part: id, kind, name: kind, p: [0, 0, 0], r: 5, share: 1, run: 'inter', seats, plate: null, ...(kind === 'gun' && { arm: 'rail' }) });
export function plan(S, faction) { const c = cls(S), n = Math.max(3, S.crew || 8), few = (x) => Math.max(1, Math.round(n * x)), s = staff({ id: 'plan', name: '', fleet: faction, cls: c, tonnes: 1, citadel: [0, 0, 0], fit: { pods: 2 * 3 ** c }, crew: [], parts: [part('bridge', Math.min(8, few(.15)), 'bridge1'), part('reactor', few(.08), 'reactor1'), part('drive', few(.08), 'drive2'), part('gun', few(.25), 'rail'), ...(c ? [part('sensor', 1, 'array')] : [])] }, STAFF[faction]); return { ...s, crew: Array.from({ length: n }, (_, i) => s.crew[i % s.crew.length]).map((q, i) => (i < s.crew.length ? q : { ...q, at: -1 })) }; }
const read = (my, s) => (my.crews[s] ? Crew.load(my.crews[s]) : null), player = (my) => new Player(structuredClone(my.player)), plain = (p) => JSON.parse(JSON.stringify(p)), tell = (w, my, e) => { my.news.unshift({ day: w.day, ...e }); my.news.length = Math.min(my.news.length, 12); };
const keep = (w, my, x, s, c) => { my.crews[s] = c.save(); const n = c.out.filter((d) => d >= 0).length; if (w.ships[s] && w.ships[s].crew !== n) x.set(s, { crew: n }); };
const payee = (w, s) => w.places[w.ships[s]?.at]?.own || w.me.faction, like = (w, f) => (f === w.me.faction ? .4 : 0) + (w.standing[f < 'me' ? `${f}|me` : `me|${f}`] || 0) / 100;
function board(w, my, x, s) { // a ship of the player gets its people: first those who wait in the pods, then an average crew
  const S = w.ships[s]; if (!S || S.own !== 'me' || my.crews[s] || S.state === 'wreck') return; const f = w.me.faction in STAFF ? w.me.faction : 'nmb', ship = plan(S, f); let c = recruit(ship, Math.floor(x.r() * 4e9)); c.own = true;
  if (my.pods) { const old = Crew.load(my.pods), n = old.n; my.pods = null; while (old.n < ship.crew.length && c.n) { const k = c.role.lastIndexOf(0); c.move(k < 0 ? 0 : k, old); } succeed(old); c = old; /* the old crew keeps its leaders, new hands fill the empty places */ x.say('crew.back', { ship: s, n }); tell(w, my, { say: `${n} of your old crew came back.` }); } keep(w, my, x, s, c);
}
const lostShip = (my, s, c) => { c.bury(); delete my.crews[s]; delete my.sits[s]; if (my.rebels?.ship === s) my.rebels = null; if (!c.n) return; if (my.pods) { const p = Crew.load(my.pods); p.debt += c.debt; while (c.n) c.move(0, p); my.pods = p.save(); } else my.pods = c.save(); };
const pay = (w, my, x, s, c, most = Infinity) => { const P = player(my), all = due(c, P), cr = Math.min(all, most, Math.max(0, Math.floor(w.money.me || 0))); if (cr > 0 && !x.pay('me', payee(w, s), cr, 'crew')) return 0; payday(c, cr, P); return cr; };
// the end of a mutiny. how: talk | pay | fight | give
function answer(w, my, x, how) {
  const s = my.rebels?.ship, c = s && read(my, s), P = player(my), M = c && mutiny(c); if (!M) { my.rebels = null; return { ok: false, why: 'Nobody is in revolt.' }; } M.r = x.r; // the dice of the world
  if (how === 'talk') { if (M.talked) return { ok: false, why: 'They do not listen again so soon.' }; const ok = talk(c, M, P); keep(w, my, x, s, c); if (ok) my.rebels = null; return { ok: true, calm: ok, said: ok ? 'They go back to work. The reasons stay.' : 'They do not listen.' }; }
  if (how === 'pay') { const cr = Math.round(price(c, M)); if (!x.pay('me', payee(w, s), cr, 'mutiny')) return { ok: false, why: `They want ${cr.toLocaleString('en-US')} credits.` }; settle(c, M); my.rebels = null; keep(w, my, x, s, c); return { ok: true, calm: true, credits: cr }; }
  if (how === 'fight') { const F = fight(c, M, P); my.rebels = null; if (F.won) { c.bury(); if (c.n < 1) { lostShip(my, s, c); x.lose(s, 'a mutiny', { pods: true }); return { ok: true, won: false, said: 'Nobody is left on board.' }; } keep(w, my, x, s, c); return { ok: true, won: true, dead: F.dead.length, said: 'The ship is yours again.' }; } lostShip(my, s, c); x.lose(s, 'a mutiny', { pods: true }); return { ok: true, won: false, said: 'You leave in a pod.' }; }
  yield_(c, M); lostShip(my, s, c); x.lose(s, 'a mutiny', { pods: true }); return { ok: true, won: false, said: 'You and the loyal leave in the pods.' };
}
export default {
  id: 'crew', v: 1, up: {}, after: ['me', 'war'], every: EVERY,
  start(w, x) { const my = { crews: {}, player: plain(new Player({ faction: w.me.faction, kind: Object.keys(STAFF[w.me.faction]?.crew || { person: 1 })[0] })), run: { seed: w.seed, legends: [], signed: [] }, sits: {}, pods: null, auto: true, rebels: null, news: [] }; for (const s in w.ships) board(w, my, x, s); return my; },
  step(w, my, x) {
    for (const s in w.ships) if (w.ships[s].own === 'me') board(w, my, x, s); if (my.rebels && w.day > my.rebels.day) answer(w, my, x, 'fight'); // who does not decide has to fight
    for (const s in my.crews) { const S = w.ships[s], c = read(my, s); if (!S || S.own !== 'me' || S.state === 'wreck') { lostShip(my, s, c); continue; }
      const news = worked(c, { cls: cls(S), parts: [], crew: { length: S.crew }, home: S.home }, EVERY, { fits: 0, player: player(my) }); for (const e of news) { if (e.kind === 'payday') { x.say('crew.payday', { ship: s, due: e.due }); if (my.auto) { const cr = pay(w, my, x, s, c); tell(w, my, { say: `Payday: ${cr.toLocaleString('en-US')} of ${e.due.toLocaleString('en-US')} credits paid.` }); } else { tell(w, my, { say: e.say }); x.stop('payday'); } } else if (e.kind === 'mutiny') { my.rebels = { ship: s, day: w.day }; x.say('crew.mood', { ship: s, kind: 'mutiny', n: 0 }); tell(w, my, { say: e.say }); x.stop('mutiny'); } else if (e.kind !== 'lost' && my.last !== `${s}${e.kind}`) { my.last = `${s}${e.kind}`; x.say('crew.mood', { ship: s, kind: e.kind, n: e.n || 0 }); tell(w, my, { say: e.say }); } } keep(w, my, x, s, c); } },
  on: {
    'ship.made'(w, my, x, e) { if (e.own === 'me') board(w, my, x, e.ship); },
    arrive(w, my, x, e) { const c = read(my, e.ship); if (!c || !w.places[e.at]?.own) return; const q = dock(c); if (q.left.length) { x.say('crew.left', { ship: e.ship, n: q.left.length, unpaid: q.unpaid }); tell(w, my, { say: `${q.left.length} left the ship: ${q.left.slice(0, 3).map((p) => p.name).join(', ')}${q.left.length > 3 ? ' and others' : ''}.` }); if (q.unpaid > 0 && w.places[e.at].own !== 'me') x.stand('me', w.places[e.at].own, -Math.min(5, 1 + q.left.length / 10), 'unpaid crew'); } keep(w, my, x, e.ship, c);
      const P = player(my); P.earn({ helm: 25 }, { key: `way ${e.at}`, danger: .5 }); my.player = plain(P); },
    trade(w, my, x, e) { if (e.who !== 'me') return; const P = player(my); P.earn(JOBS.deal, { key: `deal ${e.at} ${e.good}`, danger: Math.min(1, (e.credits || 0) / 20000) }); my.player = plain(P); },
    'fight.end'(w, my, x, e) {
      for (const s in e.ships || {}) { const c = read(my, s), b = my.sits[s]; if (!c || !b) continue; const S = w.ships[s], P = player(my), side = e.sides.findIndex((l) => l.includes(s)), foe = e.sides[1 - side].map((q) => w.ships[q]).filter(Boolean), q = e.ships[s], E = effects(perksOf(c, P)); if (q.members) { const lost = e.lost?.includes(s) ? 'destroyed' : e.taken?.includes(s) ? 'taken' : '', fate = q.fate || null; after(c, q.members, { ...b, E, ship: { fit: { pods: b.pods } } }, { lost, fate });
          const did = q.did || {}, own = sumPower(e.sides[side].map((k) => w.ships[k])), all = sumPower(foe), key = foe[0] ? `fight ${foe[0].own} ${cls(foe[0])}` : 'fight', dg = danger(own, all), won = e.won === side; earn(c, { ...b, E }, did, { key, danger: dg, won }); P.earn(did, { key, danger: dg }); my.player = plain(P); if (lost) lostShip(my, s, c); else { keep(w, my, x, s, c); } void S; } }
      my.sits = {}; },
    'ship.lost'(w, my, x, e) { const c = read(my, e.ship); if (!c) return; const b = aboard(plan({ hull: w.ships[e.ship]?.hull || '', crew: c.n }, w.me.faction in STAFF ? w.me.faction : 'nmb'), c, player(my)); after(c, muster(b.ship), b, { lost: e.pods ? 'left' : 'destroyed' }); lostShip(my, e.ship, c); }, // lost without a fight of the player
  },
  acts: {
    pay(w, my, x, { ship = w.me.ship, credits = Infinity } = {}) { const c = read(my, ship); if (!c) return { ok: false, why: 'You have no crew.' }; const cr = pay(w, my, x, ship, c, Number.isFinite(credits) ? Math.max(0, credits) : Infinity); keep(w, my, x, ship, c); return cr > 0 ? { ok: true, credits: cr } : { ok: false, why: 'You have no money, or nobody waits for pay.' }; },
    auto(w, my, x, { on = true } = {}) { my.auto = !!on; return { ok: true }; },
    hire(w, my, x, { n = 0 } = {}) { const s = w.me.ship, S = w.ships[s], c = read(my, s); if (!c || !S?.at || !w.places[S.at].own) return { ok: false, why: 'Nobody looks for work here.' }; const q = offers(w, my, c)[n]; if (!q) return { ok: false, why: 'This person is gone.' }; if (c.n >= room(S)) return { ok: false, why: 'There is no bed left.' }; if ((w.money.me || 0) < q.fee) return { ok: false, why: `${q.name} wants ${q.fee.toLocaleString('en-US')} credits first.` }; if (sign(c, q, my.run) < 0) return { ok: false, why: 'This person serves already.' }; x.pay('me', w.places[S.at].own, q.fee, 'new hand'); keep(w, my, x, s, c); return { ok: true, name: q.name }; },
    answer: (w, my, x, { how } = {}) => (['talk', 'pay', 'fight', 'give'].includes(how) ? answer(w, my, x, how) : { ok: false, why: 'Talk, pay, fight or give up the ship.' }),
    skill(w, my, x, { line } = {}) { const P = player(my), ok = P.spend(line); my.player = plain(P); return ok ? { ok } : { ok, why: 'You have no free point.' }; },
    perk(w, my, x, { id } = {}) { const P = player(my), ok = P.buy(id); my.player = plain(P); return ok ? { ok } : { ok, why: PERKS[id] && P.free > 0 ? `This needs ${PERKS[id].need} in ${PERKS[id].line}.` : 'You have no free point.' }; },
    lead(w, my, x, { dept = null } = {}) { my.player.leads = dept; return { ok: true }; },
  },
  asks: { skill: (w, my, q) => player(my).skill(q.line), hulls: (w, my) => player(my).hulls, points: (w, my) => player(my).points, pulse: (w, my, q) => { const c = read(my, q.ship); return c ? pulse(c) : null; } },
  fight(w, my, x, setup) { my.sits = {}; const P = player(my); for (const side of setup.sides) for (const q of side) { const c = read(my, q.id); if (!c) continue; const b = aboard(q.ship, c, P); q.ship = b.ship; my.sits[q.id] = { who: b.who, dept: b.dept, team: b.team, plain: b.plain, pods: b.ship.fit?.pods || 0 }; } },
  view(w, my) {
    const s = w.me.ship, c = s && read(my, s), P = player(my), o = { player: { level: P.level, points: P.points, free: P.free, hulls: P.hulls, skills: Object.fromEntries(['gunnery', 'helm', 'engineering', 'command', 'trade', 'science', 'diplomacy'].map((l) => [l, Math.round(P.skill(l) * 10) / 10])), perks: [...P.perks], leads: P.leads, title: title(Object.values(w.ships).filter((q) => q.own === 'me' && q.state !== 'wreck').map((q) => ({ cls: cls(q) }))) }, auto: my.auto, news: my.news, crew: null, offers: [], revolt: null, waiting: my.pods ? Crew.load(my.pods).n : 0 };
    if (c) { o.crew = { n: c.n, ...pulse(c), due: due(c, P), year: payroll(c, P), debt: c.debt, days: 365 - c.since, people: c.id.map((id, i) => { const p = c.who(i); return { name: c.name(i), kind: p.kind, dept: p.dept, rank: p.rank, role: c.role[i], level: c.level(i), rare: p.rare, mood: Math.round(p.mood), bed: Math.max(0, Math.ceil(p.out)), traits: p.kind === 'machine' ? [] : known(id, p.days), secret: p.kind !== 'machine' && traitsOf(id).all.length > known(id, p.days).length }; }) }; if (w.ships[s].at && w.places[w.ships[s].at].own) o.offers = offers(w, my, c).map(({ person, ...q }) => q); }
    if (my.rebels) { const r = read(my, my.rebels.ship), M = r && mutiny(r); if (M) o.revolt = { ship: my.rebels.ship, name: M.name, rebels: M.rebels.length, loyal: M.loyal.length, price: Math.round(price(r, M)), chance: M.talked ? 0 : chance(r, M, P) }; } return o;
  },
};
const sumPower = (l) => l.filter(Boolean).reduce((n, S) => n + power({ fleet: S.own === 'me' || S.own === 'pir' ? 'exu' : S.own, cls: cls(S) }), 0);
const room = (S) => [20, 80, 320, 1280][cls(S)]; // beds by size (sample)
const offers = (w, my, c) => { const f = w.places[w.ships[w.me.ship].at].own; return candidates(f, w.ships[w.me.ship].at, w.day, { like: like(w, f), run: my.run, crew: c, player: player(my), hunted: false }); };
