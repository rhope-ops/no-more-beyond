// The leaders in the one world: the adapter between leaders*.js and the core. The contract: docs/tasks/westerlund-world.md. No rule of the leaders is here.
// The part of the save: { C, people, fights }. C: the state of leaders.js. people: leader -> id in w.people. fights: the last battles, until their report is home.
// Dice: the leaders use a hash of the seed and a key of their own (rnd() in leaders.js), like x.r(key), because some draws must stay the same on every day.
import { STRENGTH, MATCH } from './strength.js';
import { HULLS } from './intel-data.js';
import { rocks } from './intel.js';
import { rel, pair } from './game-core.js';
import { court, leaders, head, isMe } from './leaders.js';
import { deed, report, stance, opinion, open, priceOf, fits, bounty } from './leaders-know.js';
import { reach, audience, ask, weigh, gift, repay, buyOff, give, visitors, capital } from './leaders-talk.js';
import { ways, next, take, questStep, seat, could, stay, bindings, trades } from './leaders-rise.js';
import { begin, step, sign, rule, accept, offers, hunts, treaties, turn } from './leaders-war.js';
import { CAMPAIGN, DEEDS } from './leaders-data.js';
import { pass, buy, charge } from './leaders-gates.js';
import { wish, heard as built } from './leaders-kilo.js';
import { sides, back, dig, expose, incite } from './leaders-sides.js';
const FAR = 10, KG = 1e6, PART = 1000, FLOOR = { peace: 0, vassal: 20, alliance: 62 }, WAR = -60, CALM = 5; // FAR: hops of the news where no road is (another star system), a sample. kg of plate for one unit of metal (game-war.js). kg of one Xenoform part (sample). The least standing that a treaty keeps, and what a new war or peace sets
const worth = (s) => { const h = HULLS[s.hull]; return (STRENGTH[h?.fleet]?.worth ?? 1) * MATCH ** ((h?.cls ?? 0) - 1) * (1 - (s.wear || 0)); }, mine = (w) => Object.entries(w.ships).filter(([, s]) => s.own === 'me' && s.state !== 'wreck'), round = (n) => Math.round(n * 1000) / 1000;

// the War that the leaders read, made from the world for one step. It is never saved
function warOf(w, my, x) {
  const V = w.sys.war, fs = my.C.fs, sites = Object.entries(w.places).filter(([, p]) => p.site != null).map(([i, p]) => ({ i, own: fs.includes(p.own) ? p.own : null, nev: p.nev, metal: p.metal, dust: p.dust, get rocks() { return rocks(p.tags.includes('hide:place') ? 7 : 2, w.seed * 20 + p.site); } })); for (const s of sites) sites[s.i] = s;
  const home = (f) => V?.home[f] ?? null, near = (at) => (at == null ? null : w.places[at]?.site != null ? at : x.near(at, 'place', (p) => p.site != null)), fleets = Object.values(V?.fleets || {}).map((m) => ({ f: m.f, at: m.at, task: m.task, ships: m.ships.filter((s) => HULLS[w.ships[s]?.hull]).map((s) => ({ hull: w.ships[s].hull, packs: [] })) }));
  return { day: w.day, fs, sites, eyes: [], eyesAt: (at) => (w.places[at] ? x.ask('war', 'eyes', { at }) || [] : []).filter((e) => e.what !== 'fleet').map((e) => ({ ...e, site: at })), fleets, gates: Object.entries(w.places).filter(([, p]) => p.kind === 'gate' && p.link).map(([id, p]) => ({ id, own: fs.includes(p.own) ? p.own : null, link: p.link })), hops: (a, b) => { const p = near(a), q = near(b); if (p && p === q) return 0; return (p && q ? x.ask('war', 'hops', { from: p, to: q }) : null) ?? (a == null || !V ? 0 : FAR); }, foes: Object.fromEntries(fs.map((f) => [f, new Set(fs.filter((g) => g !== f && rel(w, f, g) === 'war'))])), keeps: new Set(),
    F: Object.fromEntries(fs.map((f) => [f, { home: home(f), metal: 0, orders: my.orders[f], hit: new Map(Object.entries(V?.hit[f] || {})), K: { fleets: new Map(V?.K[f]?.fleets || []) } }])), log: my.news, ids: my.ids };
}
// what the player has: read before, written back after, always through x, so that no credit and no kg comes from nothing
function wallet(w, C, x) { const S = mine(w); C.me.money = w.money.me || 0; C.me.power = round(S.reduce((n, [, s]) => n + worth(s), 0)); C.me.ships = S.length; C.me.fleet = S.filter(([, s]) => HULLS[s.hull]).slice(0, 8).map(([, s]) => ({ hull: s.hull, packs: [] })); if (!C.me.fleet.length) C.me.fleet = [{ hull: 'nmb-P-role1', packs: [] }]; C.me.xenotech = Math.floor(S.reduce((n, [, s]) => n + (s.hold.xenotech || 0), 0) / PART); const h = w.sys.run && x.ask('run', 'holds', {}); /* at the start of a game the others may not be there yet */ if (Array.isArray(h)) C.me.holds = [...h]; return { money: C.me.money, power: C.me.power, tech: C.me.xenotech, S }; }
function settle(w, C, x, was, f) {
  const m = Math.round(C.me.money - was.money); if (m < 0) x.pay('me', f, -m, 'leaders'); if (m > 0 && !x.pay(f, 'me', m, 'leaders')) x.pay(null, 'me', m, 'leaders');
  let kg = (was.tech - C.me.xenotech) * PART; for (const [s] of was.S) { const n = Math.min(kg, w.ships[s].hold.xenotech || 0); if (n > 0 && x.use(s, 'xenotech', n, 'leaders')) kg -= n; } if (was.power && C.me.power < was.power) for (const [s, S] of was.S) x.harm(s, round((1 - C.me.power / was.power) * (1 - S.wear)));
}
const TELL = { treaty: (e) => ({ a: e.f, b: e.who, what: e.text.split('sign: ')[1]?.slice(0, -1) || (/vassal/.test(e.text) ? 'vassal' : 'end') }), war: (e) => ({ a: e.f, b: e.who, what: 'war' }), betrayal: (e) => ({ a: e.f, b: e.who }), hunt: (e, C) => ({ f: e.f, how: C.hunts[e.f]?.how ?? null, by: e.who ?? null, strength: C.hunts[e.f]?.strength ?? 0 }), office: (e, C) => ({ f: e.f, seat: C.office?.seat ?? null }), fall: (e) => ({ f: e.f, why: e.text }), invite: (e) => ({ f: e.f, by: e.who }) }, NAME = { fall: 'office.lost', war: 'treaty' };

// somebody else in the world changed the side of the player (a story): the old one is betrayed, the new one gets an oath
function turned(w, my, C, war) { const f = w.me.faction, old = C.me.sworn, at = capital(war, f); if (!C.fs.includes(f)) return; C.me.sworn = f; if (old && old !== f) deed(C, war, { kind: 'betray', size: 2.5, to: old, site: at }); deed(C, war, { kind: 'oath', to: f, site: at }); }
// everything that uses the rules goes through here: world -> rules -> world. f: the faction that gets or gives the money
function run(w, my, x, f, fn) {
  const C = my.C, war = warOf(w, my, x), was = wallet(w, C, x), mode = w.sys.story && x.ask('story', 'mode', {}); if (mode) C.mode = mode; for (const t of Object.values(C.ties)) if (w.sys.story && x.ask('story', 'peace', { a: t.a, b: t.b }) === true) t.fixed = true; else delete t.fixed; const last = C.log.at(-1), before = new Set(C.fs.flatMap((a) => [...war.foes[a]].map((b) => pair(a, b)))); C.day = w.day; if (w.me.faction !== my.side) turned(w, my, C, war); const out = fn(C, war); if (C.me.sworn && C.me.sworn !== w.me.faction && C.fs.includes(C.me.sworn)) x.set('me', { faction: C.me.sworn }); my.side = w.me.faction ?? null; settle(w, C, x, was, f);
  for (const a of C.fs) for (const b of C.fs) if (a < b) { const k = pair(a, b), n = w.standing[k] || 0, on = war.foes[a].has(b), tie = C.ties[k]?.kind, to = on && !before.has(k) ? Math.min(n, WAR) : !on && before.has(k) ? Math.max(n, tie ? FLOOR[tie] : CALM) : tie && !on && n < FLOOR[tie] ? FLOOR[tie] : n; if (to !== n) x.stand(a, b, to - n, tie || (on ? 'war' : 'peace')); }
  for (const a of C.fs) { const n = -war.F[a].metal; my.orders[a] = war.F[a].orders ?? null; if (n > 0) { const t = Object.values(C.ties).find((q) => q.kind === 'vassal' && q.b === a); if (t && war.F[a].home && war.F[t.a].home) x.move(war.F[a].home, war.F[t.a].home, 'plate', Math.min(n * KG, w.places[war.F[a].home].store.plate || 0)); } }
  for (const g of C.fs) { const k = pair('me', g), d = (C.office?.f === g && C.office.how !== 'apart' ? 100 : stance(C, g).value) - (w.standing[k] || 0); /* the own faction follows its leader, whatever the others at the table think */ if (Math.abs(d) >= .5) x.stand('me', g, d, 'leaders'); }
  for (const id in C.L) if (!my.people[id] && !isMe(C.L[id])) { const L = C.L[id]; my.people[id] = x.person({ name: L.name, kind: L.kind, job: 'leader', at: war.F[L.f].home, own: L.f }); if (w.day) x.say('leader.new', { f: L.f, person: my.people[id], seat: L.seat }); } for (const id in my.people) if (!C.L[id]) { x.gone(my.people[id], 'no longer a leader'); delete my.people[id]; }
  for (const e of C.log.slice(last ? C.log.lastIndexOf(last) + 1 : 0)) if (TELL[e.kind]) x.say(NAME[e.kind] || e.kind, TELL[e.kind](e, C)); my.C = JSON.parse(JSON.stringify(C)); return out; // plain data only: no undefined
}
const act = (fn, whose = (o) => o.f ?? null) => (w, my, x, o = {}) => { if (o.f != null && !my.C.fs.includes(o.f)) return { ok: false, why: 'There is no such faction here.' }; const L = my.C.L[o.id], held = my.C.me.holds.length, r = run(w, my, x, L?.f ?? whose(o, my.C), (C, war) => fn(C, war, { at: w.me.at, ...o }, x)); if (o.what === 'pardon' && r?.yes) x.say('leader.pardon', { f: L.f, by: L.id }); if (o.offer?.demi && r?.yes && held) x.say('hunt.given', { to: L.f, thing: null, by: 'leaders' }); return r === true ? { ok: true } : r === false || r == null ? { ok: false, why: 'That is not possible now.' } : { ok: r.ok ?? r.yes ?? true, ...r }; };
// a fact about the player, at the place where the player is
// only the news starts here, so nothing else has to be worked out: who hears it changes the standing on the next day
const fact = (w, my, x, d) => { const C = my.C; wallet(w, C, x); C.day = w.day; deed(C, warOf(w, my, x), { site: w.me.at ?? null, ...d }); }, knows = (my, f) => !!my?.C?.fs.includes(f); // nobody is there before start()
const SAID = ['you fought them', 'the enemy of an enemy', 'the roads are safer', 'trade', 'your employer', 'leaders'], KIND = { baseline: 'person', xeno: 'xeno', cyber: 'cyborg', meta: 'tissue', digital: 'body', machine: 'machine' }; // changes that others ask for, and that the leaders work out for themselves

const OWN = ['money', 'power', 'xenotech', 'shares', 'clean', 'since', 'found', 'home', 'peace']; // what the player knows about itself. How near an opinion is stays with the leader
const seen = (needs) => needs.map((q) => ({ what: q.what, want: q.want, ok: q.ok, ...(OWN.includes(q.what) && { have: q.have }) }));
// the system of the great structures says these. f: who began it, id: only when one faction has two
const KILO = ['stage', 'rumour', 'hit', 'taken', 'fall', 'lead', 'find', 'lacks', 'ally'], kilo = Object.fromEntries(KILO.map((what) => [`kilo.${what}`, (w, my, x, e) => { if (my) run(w, my, x, null, (C, war) => built(C, war, { ...e, what }, { sign, turn })); }]));
export default {
  id: 'leaders', v: 1, up: {}, after: ['war'], every: 1, keeps: 'standing',
  start(w, x) { const my = { C: null, people: {}, fights: [], news: [], ids: 0, orders: {}, side: w.me.faction ?? null, foe: null }, fs = w.sys.war?.fs || [...new Set(Object.values(w.places).map((p) => p.own).filter((f) => STRENGTH[f] && f !== 'xft'))]; my.C = court({ seed: w.seed, of: fs.includes(w.me.faction) ? w.me.faction : null, mode: w.options?.mode === 'campaign' ? 'campaign' : 'sandbox', fs }); my.C.day = w.day; for (const f in my.C.next) my.C.next[f] += w.day; for (const L of Object.values(my.C.L)) { L.since = w.day; L.born += w.day; if (L.leaves) L.leaves += w.day; } run(w, my, x, null, (C, war) => { begin(C, war); }); return my; },
  step(w, my, x) { run(w, my, x, null, (C, war) => { for (const t of Object.values(C.ties)) if (war.foes[t.a].has(t.b)) turn(C, war, t.a === 'asi' ? t.a : t.b === 'asi' ? t.b : t.a, t.a === 'asi' ? t.b : t.b === 'asi' ? t.a : t.b); /* somebody else in the world broke it */ step(C, war); }); my.news = my.news.filter((e) => e.d > w.day - 60).slice(-60); my.fights = my.fights.filter((q) => q.d > w.day - 60).slice(-20); },
  on: {
    ...kilo, 'kilo.deed'(w, my, x, e) { if (knows(my, e.f) && DEEDS[e.deed]) fact(w, my, x, { kind: e.deed, to: e.f, ...(e.at != null && { site: e.at }), size: Math.min(2, e.size ?? 1) }); }, // what the player did at a structure: said one time, and never as a trade too
    'fight.start'(w, my, x, e) { if (my) my.foe = w.ships[e.sides[1][0]]?.own ?? null; }, // whose ship it was: after the fight it can belong to the player
    'fight.end'(w, my, x, e) {
      if (e.mine) { const foe = e.sides[1][0], f = my.foe ?? (e.taken.includes(foe) ? null : w.ships[foe]?.own); my.foe = null; if (knows(my, f)) fact(w, my, x, { kind: e.lost.includes(foe) || e.taken.includes(foe) ? 'destroy' : 'attack', to: f, site: e.place, size: .8, left: !e.lost.includes(foe) || !!e.dead && !e.dead[foe] }); else if (f === 'xft') fact(w, my, x, { kind: 'xenokill', site: e.place }); return; }
      const own = e.sides.map((l) => w.ships[l[0]]?.own); if (own.some((f) => knows(my, f))) my.fights.push({ d: w.day, at: e.place, own, lost: e.sides.map((l) => l.filter((s) => e.lost.includes(s)).length) }); },
    report(w, my, x, e) { const q = my.fights.findLast((k) => k.at === e.at && k.own.includes(e.to) && k.own.includes(e.about) && !k.known?.includes(e.to)); if (!q || !['ship', 'message', 'pod', 'mind'].includes(e.src)) return; (q.known ??= []).push(e.to); const id = ++my.ids; my.news.push({ id, d: w.day, kind: 'fight', a: q.own[0], b: q.own[1], lost: q.lost }); my.news.push({ id: ++my.ids, d: w.day, kind: 'known', f: e.to, fight: id }); },
    deed(w, my, x, e) { const f = e.a === 'me' ? e.b : e.a; if (!knows(my, f) || SAID.includes(e.why)) return; if (e.why === 'start') { my.C.start[f] = (my.C.start[f] || 0) + e.change / 10; return; } fact(w, my, x, { kind: e.change > 0 ? 'help' : 'strip', to: f, size: Math.min(2, Math.abs(e.change) / 6) }); },
    // buying and selling are both trade. Food that is sold to them is help. A load of small worth is not worth a word
    trade(w, my, x, e) { const f = w.places[e.at]?.own, size = Math.min(1.5, Math.abs(e.credits || 0) / 60000); if (e.who === 'me' && knows(my, f) && size >= .05) fact(w, my, x, { kind: e.good === 'food' && e.credits > 0 ? 'food' : 'trade', to: f, site: e.at, size }); },
    'crime.known'(w, my, x, e) { run(w, my, x, null, (C, war) => report(C, war, { ...e, day: e.on ?? e.day })); }, 'rescue.fact'(w, my, x, e) { run(w, my, x, null, (C, war) => report(C, war, e)); },
    'hunt.given'(w, my, x, e) { if (e.by !== 'leaders' && knows(my, e.to)) run(w, my, x, e.to, (C, war) => { if (!C.me.holds.length) C.me.holds = [e.thing ?? 'thing']; give(C, war, e.to); }); },
    'gate.debt'(w, my, x, e) { if (knows(my, e.faction) && e.credits > 0) { my.C.me.money = 0; charge(my.C, e.faction, e.credits); } },
    // the campaigns
    'story.begin'(w, my, x, e) { const C = my.C; if (KIND[e.body]) C.me.body = KIND[e.body]; if (e.leaders) C.start = { ...C.start, ...e.leaders }; if (!C.fs.includes(e.faction)) { C.me.of = C.me.sworn = null; my.side = w.me.faction ?? null; return; } C.me.of = C.me.sworn = my.side = e.faction; },
    'story.end'(w, my, x, e) { if (e.end === 'stay') stay(my.C); }, // from here on the routes of the sandbox are open
    'story.war'(w, my, x, e) { if (knows(my, e.a) && knows(my, e.b)) run(w, my, x, null, (C, war) => sign(C, war, e.a, e.b, 'war')); }, 'story.peace'(w, my, x, e) { if (knows(my, e.a) && knows(my, e.b)) run(w, my, x, null, (C, war) => sign(C, war, e.a, e.b, 'peace')); },
    'story.work'(w, my, x, e) { if (e.work === 'give' && knows(my, e.faction)) run(w, my, x, e.faction, (C, war) => { if (!C.me.holds.length) C.me.holds = ['thing']; give(C, war, e.faction); }); },
    'story.seat'(w, my, x, e) { const f = e.faction; if (!knows(my, f)) return; run(w, my, x, null, (C, war) => { C.me.body = KIND[e.body] || C.me.body; const old = C.mode; C.mode = 'campaign'; for (const k of CAMPAIGN[f]) questStep(C, f, { line: 'story', step: k, binds: k, choice: k === 'seat' ? (['replace', 'apart'].includes(e.how) ? e.how : 'yes') : 'yes' }); const r = seat(C, war, f); C.mode = old; if (!r.ok) x.say('office.lost', { f, why: r.why }); }); },
  },
  acts: {
    passage: act((C, war, o) => buy(C, war, o.f, o)),
    call: act((C, war, o) => audience(C, war, o.id, o)), ask: act((C, war, o) => ask(C, war, o.id, o.what, o)), gift: act((C, war, o) => gift(C, war, o.f, o.money)), repay: act((C, war, o) => repay(C, o.f)), buyOff: act((C, war, o) => buyOff(C, o.f)),
    take: act((C, war, o) => { const r = take(C, war, o.f, o.route, o); return r.needs ? { ...r, needs: seen(r.needs) } : r; }), decree: act((C, war, o) => rule(C, war, o), (o, C) => C.office?.f ?? null), accept: act((C, war, o) => accept(C, war, o.i), (o, C) => C.office?.f ?? null), quest: act((C, war, o) => questStep(C, o.f, o)), seat: act((C, war, o) => seat(C, war, o.f)), stay: act((C) => { stay(C); return true; }),
    back: act((C, war, o) => back(C, o.f, o.side, o)), dig: act((C, war, o) => dig(C, o.f, o.side)), expose: act((C, war, o) => expose(C, o.f, o.side)), incite: act((C, war, o) => incite(C, o.f, o.a, o.b, o)), did: act((C, war, o) => (o.kind ? { ok: true, key: deed(C, war, { site: o.at, ...o }) } : false)),
  },
  asks: {
    // the great structures: { will, spare, aim, shares, by }, and likes for the Spacers. A wish of the leaders. null: they are not here
    kilo: (w, my, q) => wish(my.C, q.f),
    // how far a leader is from a yes, for a scale: { short: 0, 10, 20 … } or { short: null, why }. null: no audience now
    weigh: (w, my, q) => (my.C.day === w.day ? weigh(my.C, q.id, q.what, { with: q.with ?? null, offer: q.offer || {} }) : null),
    // may this one go from gate to gate? { ok, toll, why, by }. The world takes the toll with x.pay, or says gate.debt { faction, credits } when the player cannot pay
    // the short form: how the faction f treats this one at all its gates
    gate: (w, my, q) => { if (!knows(my, q.f)) return null; const p = pass(my.C, { ...warOf(w, my, { ask: () => null, near: () => null }), gates: [{ id: '*', own: q.f }] }, null, '*', q.who ?? 'me'); return !p.ok ? 'shut' : p.toll ? 'toll' : 'open'; },
    pass: (w, my, q) => pass(my.C, warOf(w, my, { ask: () => null, near: () => null }), q.from ?? null, q.to, q.who ?? 'me'),
    seat: (w, my, q) => (knows(my, q.faction) ? (q.own && my.C.me.of !== q.faction ? { ok: false, why: 'They are not your people.' } : could(my.C, q.faction, q)) : { ok: false, why: 'They are not here.' }),
    stance: (w, my, q) => (knows(my, q.f) ? stance(my.C, q.f) : null), open: (w, my, q) => open(my.C, q.f, q.what), price: (w, my, q) => (knows(my, q.f) ? priceOf(my.C, q.f) : null), hunts: (w, my) => hunts(my.C), orders: (w, my, q) => my.orders[q.f] ?? null, treaty: (w, my, q) => treaties(my.C, q.a, q.b), trades: (w, my, q) => trades(my.C, q.a, q.b), fits: (w, my, q) => fits(my.C, q.f, q.kind),
    leaders: (w, my, q) => leaders(my.C, q.f).map((L) => ({ id: L.id, person: my.people[L.id] ?? null, name: L.name, seat: L.seat, family: L.family ?? null, side: L.side ?? null, head: head(my.C, q.f) === L })), office: (w, my) => my.C.office, bounty: (w, my, q) => (knows(my, q.f) ? bounty(my.C, q.f) : null), build: (w, my) => my.C.orders,
  },
  // what the player may know: who leads, how a faction treats the player, and what the player did, was told or decides. Never the values or the plans of a leader
  view(w, my) {
    const C = my.C, H = Object.fromEntries(C.fs.map((f) => [f, w.sys.war?.home[f] ?? null])), war = { F: Object.fromEntries(C.fs.map((f) => [f, { home: H[f] }])) }, o = { at: w.me.at };
    return { day: w.day, office: bindings(C), kilo: C.office && C.office.how !== 'apart' ? wish(C, C.office.f) : null, offers: offers(C), hunts: hunts(C).map(({ f, how }) => ({ f, how })), promises: C.promises.filter((p) => !p.done).map(({ who, f, by, do: d, not, to }) => ({ who, f, by, do: d, not, to })), debts: C.debts, visitors: C.office ? [] : visitors(C), news: C.log.slice(-20).map(({ d, f, kind, text }) => ({ d, f, kind, text })),
      factions: Object.fromEntries(C.fs.map((f) => { const s = stance(C, f); return [f, { word: s.word, value: s.value, capital: capital(war, f), doors: Object.fromEntries(['dock', 'trade', 'missions', 'crew', 'modules', 'frames', 'protection'].map((g) => [g, open(C, f, g).ok])), sides: sides(C, f).map(({ id, name }) => ({ id, name })), leaders: leaders(C, f).map((L) => { const r = reach(C, war, L.id, o); return { id: L.id, name: L.name, seat: L.seat, family: L.family ?? null, me: isMe(L), likes: isMe(L) ? null : opinion(C, L).value > 25 ? 'yes' : opinion(C, L).value < -25 ? 'no' : 'not sure', call: r.ok, cost: r.cost ?? 0, why: r.why ?? null }; }), ways: ways(C, f).map((id) => { const n = next(C, war, f, id, o); return { id, ok: n.ok, step: n.step ?? null, text: n.text ?? null, price: n.price ?? null, needs: n.needs ? seen(n.needs) : null, why: n.why ?? null }; }) }]; })) };
  },
};
