// Rescue: who is in the pods, how long they live, who hears the call, who comes, what it wants, and the way on. Pure: no drawing. Tests: rescue.test.mjs. Numbers: rescue-data.js
//   const g = boats(side, { seed })              after a fight: { boats: [pod..., hulk], dead }. side: Battle.sides[k]. Who is in which boat goes by the place in side.crew
//   const w = sky(seed, { site })                stand-in for the war: the place and the ears near it
//   const r = drift(w, g, P, { plan, choose })   what happens, day by day. plan: [{ day, mode: 'call' | 'quiet' | a faction, sleep }]. choose(offer) -> true: go with it
//   onward(P, r) -> [{ id, says, days, cr, sure }]   take(P, r, id) -> the player after it      start(P) and begin(P, id): from a station to a ship
//   calls(w, day), listen / scan(call), answer(P, call, how), fate(w, call)      the calls of others, by the same rules
// The player: { id, kind, faction, cr, stand: { faction: -1..1 }, debts: [], losses, lent, site, day, deeds: [] }. Every function gives a new one and leaves the old one alone
// A rule of the game, not a law: the boat of the player is always found before its limit. r.saved says when that rule was needed
import * as D from './rescue-data.js';
import { able } from './crew.js';
const { DAY, BODY, POD, HULK, SLEEP, RADIO, TRIP, COMES, rnd } = D, sum = (l, f) => l.reduce((n, x) => n + f(x), 0), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), round = (x) => Math.round(x * 100) / 100;

export const player = (o = {}) => ({ id: 'player', kind: 'xeno', faction: 'nmb', cr: 0, stand: {}, debts: [], losses: 0, lent: null, site: null, day: 0, deeds: [], answered: [], ...o });
export const stand = (P, f) => P.stand[f] ?? (P.faction === f ? .6 : 0);
export const sort = (s) => (s >= D.STAND.friend ? 0 : s <= D.STAND.foe ? 2 : 1); // friend, neutral, foe
const deed = (P, d) => ({ ...P, deeds: [...P.deeds, { day: P.day, site: P.site, ...d }] });

// ---- who gets out. leave: false = who can stay, stays on the ship. crew, ship: those of one ship in a joined group. Call it before wreckOf(): the hull model runs on until the pods are out
export function boats(S, { seed = 1, leave = true, crew = S.crew, me = true, ship = S.ship } = {}) {
  const r = rnd(seed, 'boats', ship.id), s = crew === S.crew ? S.sim : null /* the hull model of a joined group is not the one of this ship */, all = crew.map((m, i) => ({ m, i })), alive = all.filter(({ m }) => m.state !== 'dead' && !m.captive), up = alive.filter(({ m }) => able(m)), many = clamp(Math.round(ship.len / 28), 4, 32) * .7 | 0; let n = 0, lost = 0;
  if (leave && up.length) { // the hull model goes on until the crew is out: a fight ends before the first pod leaves
    if (s && s.crew !== 'down' && s.pods) { if (s.crew === 'fight') s.abandon(); for (let i = 0; i < 1800 && s.crew === 'leaving'; i++) s.step(); n = s.pods.filter((p) => p.ok).length; lost = s.podsLost; }
    else { const hurt = sum(S.P, (p) => (p.kind === 'none' ? 0 : p.ok ? p.hurt : 1)) / Math.max(1, S.P.filter((p) => p.kind !== 'none').length); for (let i = 0; i < Math.max(2, many); i++) r() < hurt * .6 ? lost++ : n++; } }
  const seats = Math.max(POD.least, Math.ceil(crew.length * POD.spare / Math.max(2, many))), out = [], dead = all.filter(({ m }) => m.state === 'dead').map((q) => q.i), body = ({ m, i }) => ({ i, kind: m.kind, hurt: m.state !== 'fit' });
  // who can walk goes first, and each of them can bring one who cannot. The ones in a lost pod die with it
  const helped = alive.filter(({ m }) => !able(m)).slice(0, up.length), go = leave ? [...up, ...helped] : [], stay = new Set(alive.map((q) => q.i)), total = n + lost; let k = 0;
  const pods = Array.from({ length: total }, (_, j) => ({ j, ok: j < n, who: [] })).sort((a, b) => rnd(seed, 'pod', a.j)() - rnd(seed, 'pod', b.j)()); for (const q of go) { const p = pods.slice(k).concat(pods.slice(0, k)).find((x) => x.who.length < seats); if (!p) break; p.who.push(body(q)); stay.delete(q.i); k = (pods.indexOf(p) + 1) % total; }
  for (const p of pods) if (p.who.length) { if (p.ok) out.push(pod(`pod${p.j}`, S.ship.fleet, seats, p.who)); else dead.push(...p.who.map((q) => q.i)); }
  if (me && leave) { const mine = out[0] || pod('mine', S.ship.fleet, 1, []); mine.me = true; if (!out.length) out.push(mine); } // the commander has a seat (the Administrator: the player escapes in a pod)
  const rest = [...stay].map((i) => body(all[i])), torn = s ? 1 - s.main.m / s.whole : 0;
  if (rest.length || (me && !leave)) out.push({ id: 'hulk', kind: 'hulk', fleet: S.ship.fleet, seats: crew.length, who: rest, o2: HULK.o2 * crew.length * (1 - torn), J: Math.max(1e9, S.batt), reactor: S.reactors.some((p) => p.ok) && s?.reactor?.state !== 'unstable' && rest.some((q) => !q.hurt), ice: HULK.ice * crew.length, area: HULK.area + HULK.each * crew.length, beacon: HULK.beacon, push: 5, dv: S.drives.some((p) => p.ok) ? S.dv : 0, me: me && !leave });
  return { fleet: S.ship.fleet, boats: out, dead: dead.sort((a, b) => a - b), n: crew.length };
}
export const pod = (id, fleet, seats, who) => ({ id, kind: 'pod', fleet, seats, who, o2: POD.o2 * seats, J: POD.J * seats, ice: POD.ice * seats, area: POD.area + POD.seat * seats, beacon: POD.beacon, push: POD.push, dv: POD.dv, reactor: false });

// ---- how long a boat keeps its people alive, in days: { air, power, heat, fall, days, why }. at: the place. people: with the player, who is not in who. on: 'call' or any other word for a beacon that is off
export function limits(b, at, { mode = 'call', sleep = false, mind = null } = {}) {
  const l = [...b.who.map((q) => BODY[q.kind]), ...(b.me && mind ? [BODY[mind]] : [])], k = sleep ? SLEEP.share : 1, air = sum(l, (q) => q.air) * D.O2 * k, watts = l.length * POD.life * k + (mode === 'quiet' ? 0 : sleep ? SLEEP.beacon : b.beacon), T = sleep ? D.COLD - 15 : D.COLD;
  const inner = sum(l, (q) => q.heat) * k + watts, light = at.sun * b.area / 4 * POD.takes, least = POD.shut * D.SIGMA * b.area * T ** 4, most = POD.open * D.SIGMA * b.area * D.WARM ** 4, heater = Math.max(0, least - inner - light * .05), over = inner + light - most; // law: what comes in goes out, or the ice melts
  const o = { air: air ? b.o2 / air : Infinity, power: b.reactor ? Infinity : b.J / ((watts + heater) * DAY || 1), heat: over > 0 ? b.ice * D.ICE / over / DAY : Infinity, fall: at.fall && b.dv < at.climb ? at.fall : Infinity }, why = Object.keys(o).reduce((a, q) => (o[q] < o[a] ? q : a), 'air');
  return { ...o, days: o[why], why, glow: inner + heater };
}
// law: a sensor that sees LOOK.warm W at its range sees less heat from nearer, by the root
export const seen = (glow, sees) => sees * 1000 * Math.sqrt(glow / 3e8);

// ---- stand-in for the war: one place and who is near it. An ear: { id, f, what, cls, sees km, d m, flag: what it says it is, pirate }
export function sky(seed, { site, n, winner = null, war = D.foes } = {}) {
  const r = rnd(seed, 'sky'), S = site ? D.site(site) : D.SITES[Math.floor(r() * D.SITES.length)], [name, , , owner, , , rocks, dust] = S, ears = [], many = n ?? 1 + Math.floor(r() * 6), near = D.FLEETS.map((f) => [f, (f === owner ? 5 : 0) + (f === 'spc' ? 2.5 : 0) + 1.6 / Math.max(1, Math.min(...D.bases(f).map((b) => D.hops(name, b))))]), all = sum(near, (q) => q[1]);
  if (owner) ears.push({ id: 'station', f: owner, what: 'station', cls: 2, sees: 1400000, d: 1e9 * 40 ** r() });
  for (let i = 0; i < many; i++) { let x = r() * all; const f = near.find((q) => (x -= q[1]) <= 0)?.[0] || 'spc', pirate = r() < D.PIRATE.share, cls = r() < .6 ? 0 : r() < .8 ? 1 : 2; ears.push({ id: `ship${i}`, f, what: 'ship', cls, sees: cls ? 1400000 : 90000, d: 1e9 * 100 ** r(), pirate }); }
  if (winner) ears.push({ id: 'winner', f: winner, what: 'ship', cls: 1, sees: 1400000, d: 3e4, winner: true });
  const sun = 1361 / Math.max(.05, Math.hypot(S[1], S[2]) * 5) ** 2; return { seed, at: { site: name, owner, rocks, dust, sun, fall: r() < .08 ? 4 + r() * 40 : 0, climb: 100 + r() * 400 }, ears, war };
}
// who hears it, and after how many days. mode: call | quiet | a faction. glow: W of the boat
export function hears(w, ear, b, mode, glow = 500) {
  const r = rnd(w.seed, ear.id, mode), a = w.at, clear = 1 - RADIO.dust * a.dust, eye = seen(glow, ear.sees) * clear; if (ear.d < eye) return 0; if (mode === 'quiet' || !b.beacon) return null;
  const far = RADIO.m * Math.sqrt(b.beacon / RADIO.watts) * (ear.sees > 1e6 ? RADIO.array : 1) * clear; if (ear.d > far * (mode === ear.f ? 2 : 1) || (mode !== 'call' && mode !== ear.f && r() > RADIO.leak)) return null; return r() < 1 - (1 - RADIO.shadow) ** a.rocks ? r() : .01;
}
// what a faction wants from this person. from: the ear. people: how many are in the boats
// real: what the ship will really do. shown: what the person in the pod hears. They differ only for a stolen ship, which says exactly what a real ship of that flag would say
export function terms(w, P, ear, people) {
  const s = sort(stand(P, ear.f)), C = COMES[ear.f], t = P.faction === ear.f && s !== 2 ? { ...C.terms[0], end: 'free' } : C.terms[s], hops = w.hops || D.hops /* the one world has its own places */, own = (w.bases || D.bases)(ear.f), plan = (q) => { const to = q.end === 'robbed' || !own.length ? w.refuge || D.REFUGE : own.reduce((a, b) => (hops(w.at.site, b) < hops(w.at.site, a) ? b : a)), n = hops(w.at.site, to); return { end: q.end, to, way: D.HOPDAYS * n + .5, cr: q.end === 'fee' ? Math.round((D.FEE.base + D.FEE.seat * people + D.FEE.hop * n) * q.x / 100) * 100 : 0 }; };
  return { ...plan(ear.pirate ? D.PIRATE.terms : t), by: ear.f, ear: ear.id, says: C.says[s], sort: s, ask: t.ask, pirate: !!ear.pirate, shown: { ...plan(t), by: ear.f, says: C.says[s], days: t.days || 0 } };
}
export const willing = (w, P, ear) => { const C = COMES[ear.f], s = P.faction === ear.f && stand(P, ear.f) > D.STAND.foe ? 0 : sort(stand(P, ear.f)), foe = w.ears.some((e) => e !== ear && w.war(e.f, ear.f)); return (ear.pirate ? .9 : C.go[s]) * (foe && !['jsn', 'uic'].includes(ear.f) ? .8 : 1); }; // the Navy and the UIC come also when an enemy is near

// ---- the drift. rule: the promise that the player is found. Tests switch it off
export function drift(w, g, P, { plan = [{ day: 0, mode: 'call' }], choose = () => true, rule = true } = {}) {
  const mine = g.boats.find((b) => b.me), people = sum(g.boats, (b) => b.who.length) + (mine ? 1 : 0), log = [], fates = new Array(g.n).fill('home'), use = new Map(g.boats.map((b) => [b, { left: 1, sleep: false, dead: false, why: '' }])), out = new Set(); for (const i of g.dead) fates[i] = 'dead'; for (const i of g.held || []) fates[i] = 'taken'; // held: prisoners of who won
  let t = 0, end = null, saved = false; const steps = plan.slice().sort((a, b) => a.day - b.day), modeAt = (day) => steps.findLast((p) => p.day <= day + 1e-9) || { mode: 'quiet' }, mind = mine ? P.kind : null;
  const lim = (b, p, u) => limits(b, w.at, { mode: p.mode, sleep: u.sleep, mind }), glow = Math.max(...g.boats.map((b) => limits(b, w.at, { mode: 'quiet', mind }).glow));
  // everybody who can come, for each part of the plan
  const come = []; for (const [k, p] of steps.entries()) for (const ear of w.ears) { if (come.some((c) => c.ear === ear)) continue; const b = mine || g.boats[0], near = ear.winner && p.day > .02 ? null : hears(w, ear, b, p.mode, glow), h = near ?? (p.mode === 'quiet' ? null : hears(w, { ...ear, d: ear.winner ? 1e6 : ear.d }, b, p.mode, glow)); if (h == null) continue; const r = rnd(w.seed, ear.id, 'comes'), day = p.day + h + r() * TRIP.late + TRIP.least * (ear.winner ? .2 : 1) + TRIP.far * ear.d / 1e11; if (k + 1 < steps.length && p.day + h > steps[k + 1].day) continue; log.push({ day: round(p.day + h), kind: 'heard', by: ear.f, ear: ear.id }); if (r() < willing(w, P, ear)) come.push({ ear, day }); else come.push({ ear, day: Infinity }); }
  // and who passes by accident, also when nobody called
  for (const ear of w.ears) { const r = rnd(w.seed, ear.id, 'pass'), day = -Math.log(1 - r()) / (D.PASS * (1 - .6 * w.at.dust)); if (day < D.SWEEP) come.push({ ear: { ...ear, id: `${ear.id}+` }, day, chance: true }); }
  come.sort((a, b) => a.day - b.day); const pass = (to) => { // the boats live or die until this day
    while (t < to - 1e-9) { const p = modeAt(t), dt = Math.min(1, to - t); for (const b of g.boats) { const u = use.get(b); if (u.dead) continue; u.sleep ||= !!p.sleep || (u.left < .35 && !u.sleep); /* the machine lets them sleep when a third is left */ const L = lim(b, p, u), step = dt / L.days; if (step >= u.left) { if (b.me && rule) { saved = true; u.why = L.why; return false; } u.dead = true; u.why = L.why; log.push({ day: round(t), kind: 'lost', boat: b.id, why: L.why }); for (const q of b.who) fates[q.i] = 'dead'; if (b.me) return false; continue; } u.left -= step; if (u.sleep) for (const q of b.who) if (fates[q.i] !== 'dead' && rnd(w.seed, b.id, q.i, Math.floor(t))() < SLEEP.risk * dt * (q.hurt ? 5 : 1)) fates[q.i] = 'dead'; } t += dt; if (!mine && g.boats.every((b) => use.get(b).dead)) return false; } return true; };
  for (const c of come) { if (c.day >= D.SWEEP) break; if (!pass(c.day)) break; const o = { ...terms(w, P, c.ear, people), day: round(c.day), left: mine ? round(lim(mine, modeAt(t), use.get(mine)).days * use.get(mine).left) : 0 }, awake = !mine || !use.get(mine).sleep; if (o.ask && awake && mine && !choose({ ...o.shown, day: o.day, left: o.left })) { log.push({ day: o.day, kind: 'refused', by: o.by }); continue; } end = o; break; }
  if (!end) { const lived = pass(D.SWEEP), alive = g.boats.some((b) => !use.get(b).dead); if (mine ? !use.get(mine).dead : lived && alive) { if (rule && mine) saved = true; end = { ...terms(w, P, last(), people), day: round(Math.min(t, D.SWEEP)), asleep: true, says: 'You wake up in a strange bed' }; } } // nobody came, or every offer was refused: the last finder comes at the limit
  if (!end) { for (const b of g.boats) for (const q of b.who) if (fates[q.i] !== 'dead') fates[q.i] = 'dead'; return { end: 'dead', by: null, days: round(t), day: P.day + t, to: null, fates, log, saved: false, why: mine ? use.get(mine).why : 'time', people }; }
  // the people who came with the player
  const C = COMES[end.by], alive = fates.map((f, i) => i).filter((i) => fates[i] === 'home'); for (const i of alive) { const r = rnd(w.seed, 'fate', i)(); if (end.pirate) continue; if (end.end === 'convert' && end.by === 'mma') fates[i] = 'taken'; else if (end.end === 'convert') { if (r < (C.joins || 0)) fates[i] = 'taken'; } else if (end.end === 'prison' && r < C.holds) fates[i] = 'taken'; }
  log.push({ day: end.day, kind: 'found', by: end.by, end: end.end }); return { ...end, refuge: w.refuge || D.REFUGE, days: round(end.day + end.way), fates, log, saved, people, become: end.by === 'mma' && end.end === 'convert' ? Object.fromEntries(alive.map((i) => [i, pilot(w, g, i) ? 'pilot' : 'biomass'])) : null };
}
// whom the Reach makes a pilot: xenohumans, metahumans, and a few people of promise. The others become biomass (the Administrator, 2026-12-23)
const pilot = (w, g, i) => { const k = g.boats.flatMap((b) => b.who).find((q) => q.i === i)?.kind; return k === 'xeno' || k === 'tissue' || rnd(w.seed, 'promise', i)() < .08; };
// the last finder: scavengers. Only when even they are enemies it is a robbery, and life goes on after that too
const last = () => ({ id: 'sweep', f: 'spc', what: 'ship', cls: 0, sees: 90000, d: 1e9 });

// ---- the way on. Each list has a line with cr 0 and sure: true. days: what it costs
export function onward(P, r) {
  const f = r.by, l = [], add = (id, says, days, cr = 0, o = {}) => l.push({ id, says, days, cr, sure: true, ...o });
  if (r.end === 'free') add('thank', 'Thank them and go', 0);
  if (r.end === 'fee') { if (P.cr >= r.cr) add('pay', 'Pay the fee', 0, r.cr); add('owe', 'Owe it', 0, 0, { debt: Math.round(r.cr * D.FEE.debt) }); }
  if (r.end === 'favor') { add('favor', 'Do what they ask', COMES[f].terms[r.sort].days, 0, { good: .08 }); add('break', 'Say yes, and do not do it', 0, 0, { good: -.25 }); }
  if (r.end === 'prison') { const t = COMES[f].terms[r.sort]; if (t.ransom && P.cr >= t.ransom) add('ransom', 'Pay the ransom', 3, t.ransom); if (t.ransom && P.faction !== f && stand(P, P.faction) > 0) add('exchange', 'Your own people pay, and you owe them', Math.round(t.days * .4), 0, { debt: Math.round(t.ransom * D.FEE.debt), to: P.faction }); add('serve', 'Wait for the last day', t.days); add('escape', 'Try to get away', 5, 0, { sure: false, chance: D.OUT.ask, good: -.1 }); }
  if (r.end === 'convert') { if (f === 'mma') { add('become', 'Become a pilot of the Reach, for good', 20, 0, { kind: 'tissue', faction: 'mma', ship: true }); add('breakout', 'Break out on the way. It hurts: a month in bed', D.OUT.hurt, 0, { good: -.1 }); } else { add('decline', 'Say no, and go', COMES[f].terms[r.sort].days); add('become', 'Become a digital mind, for good', 15, 0, { kind: 'body', faction: 'cng', ship: true }); } }
  if (r.end === 'robbed') add('walk', 'They leave you at the anchorage with nothing', 0, 0, { all: true });
  return l;
}
export function take(P, r, id, { seed = 1 } = {}) {
  const o = onward(P, r).find((q) => q.id === id); if (!o) throw new Error(`No way on "${id}" after ${r.end}.`); const f = r.by, to = ['breakout', 'escape'].includes(o.id) ? r.refuge || D.REFUGE : r.to; let Q = { ...P, stand: { ...P.stand }, debts: [...P.debts], day: P.day + r.days + o.days, site: to, losses: P.losses + 1, lent: null, ship: null };
  if (o.sure === false && rnd(seed, 'escape', P.day)() >= o.chance) { Q.day += COMES[f].terms[r.sort].days + D.OUT.late; Q.site = r.to; return deed(Q, { do: 'escape-failed', of: f, seen: [f] }); } else if (o.all) Q.cr = P.cr - Math.min(D.PURSE, Math.round(P.cr * .5)); else Q.cr = P.cr - o.cr; // robbers get what the person carries, not what lies in a bank: half, and never more than PURSE
  if (o.debt) Q.debts.push({ to: o.to || f, cr: o.debt, day: Q.day }); if (o.good) Q.stand[f] = clamp(stand(P, f) + o.good, -1, 1); if (o.kind) { Q.kind = o.kind; Q.faction = o.faction; Q.stand[o.faction] = Math.max(.5, stand(P, o.faction)); Q.ship = { id: D.LENT[o.faction], lent: true }; Q.lent = o.faction; } if (o.id === 'breakout') Q.weak = Q.day + 60; /* the body is not well before this day */ return deed(Q, { do: o.id, of: f, seen: [f] });
}
export const owed = (P, day = P.day) => sum(P.debts, (d) => d.cr * (1 + D.FEE.year * Math.max(0, day - d.day) / 365));
export function settle(P, i = 0) { const d = P.debts[i], c = d && Math.ceil(owed({ ...P, debts: [d] })); if (!d || P.cr < c) return P; return deed({ ...P, cr: P.cr - c, debts: P.debts.filter((_, k) => k !== i) }, { do: 'debt-paid', of: d.to, seen: [d.to] }); }
// whose small ship it is: one in which this player can live
const host = (P) => { const h = D.home(P), f = D.site(P.site)?.[3] || 'spc'; return h !== 'human' ? h : D.OWNROOMS.includes(f) ? 'spc' : f; };
// from a station to a ship. Work is always there. A ship on loan cannot be sold, cut up or given away: put it on the ship with owned(), and salvage.js keeps to it
export function start(P, { price = D.priceOf(host(P)) } = {}) { if (P.ship) return [{ id: 'fly', says: 'Go on with this ship', days: 0, cr: 0, sure: true }]; const l = [{ id: 'work', says: 'Work here, and fly a small ship on loan after it', days: Math.min(D.WORK.most, D.WORK.days + D.WORK.more * Math.max(0, P.losses - 1)), cr: 0, sure: true }]; if (P.cr >= price) l.unshift({ id: 'buy', says: 'Buy a small ship', days: 2, cr: price, sure: true }); return l; }
export function begin(P, id, o) { const q = start(P, o).find((x) => x.id === id); if (!q) throw new Error(`No start "${id}".`); if (id === 'fly') return P; const f = host(P); return { ...P, day: P.day + q.days, cr: P.cr - q.cr, ship: { id: D.LENT[f], lent: id === 'work' }, lent: id === 'work' ? f : null }; }
export const mine = (P) => !!P.ship && !P.ship.lent, owned = (P, ship) => ({ ...ship, lent: !!P.ship?.lent });

// ---- the calls of others. truth stays in the call: a page shows only what listen() and scan() give
export function calls(w, { n = 3, day } = {}) {
  if (!Number.isFinite(day)) throw new Error('A call needs its day.'); // it ends some days later
  return Array.from({ length: n }, (_, k) => { const r = rnd(w.seed, 'call', day, k), f = D.FLEETS[Math.floor(r() * D.FLEETS.length)], trap = r() < D.TRAP.chance * (D.TRAP.by[f] ?? 1), kind = { gfd: 'machine', jsn: 'cyborg', nmb: 'xeno', cng: 'body', mma: 'tissue', asi: 'machine' }[f] || 'person', n1 = 1 + Math.floor(r() * 5), b = { ...pod(`call${k}`, f, Math.max(2, n1), Array.from({ length: n1 }, (_, i) => ({ i, kind, hurt: r() < .35 }))) };
    b.o2 *= .3 + .7 * r(); b.J *= .3 + .7 * r(); return { id: `${w.seed}.${w.at.site}.${day}.${k}`, f, day, until: day + Math.min(D.SWEEP, limits(b, w.at).days), site: w.at.site, d: 1e9 * 100 ** r(), people: n1, boat: b, trap, by: trap ? (r() < .5 ? 'spc' : f) : null, pirates: trap && r() < .5, signs: [], odds: D.TRAP.chance * (D.TRAP.by[f] ?? 1) }; }); // odds: what an old hand would guess before any sign
}
const look = (call, what) => { if (call.signs.some((s) => s.of === what)) return call; let o = call.odds / (1 - call.odds); const signs = [...call.signs]; for (const [k, [text, real, trap]] of D.SIGNS[what].entries()) { const yes = rnd(call.id, what, k)() < (call.trap ? trap : real); o *= yes ? trap / real : (1 - trap) / (1 - real); signs.push({ of: what, text, yes }); } return { ...call, signs, odds: o / (1 + o) }; }; // law: Bayes. It never reaches 0 or 1, except for the UIC, which sets no traps
export const listen = (call) => look(call, 'listen'), scan = (call) => look(call, 'scan');
export const reach = (call) => TRIP.least + TRIP.far * call.d / 1e11;
// how: free | fee | rob | leave | hand:<faction>. Gives { P, days, cr, saved, dead, hire: [people who may want to join], trap: null or the fight that waits }
export function answer(P0, call, how, w = null) {
  const old = P0.day > call.until; if (old || P0.answered.some((a) => a[0] === call.id)) return { P: P0, days: 0, cr: 0, saved: 0, dead: 0, hire: [], trap: null, used: !old, old }; const P = { ...P0, answered: [...P0.answered.filter((a) => a[1] >= P0.day), [call.id, call.until]] }; // one call, one answer. After its last day a call is old, so its name can be forgotten
  if (how === 'leave') { const known = rnd(call.id, 'known')() < .3; return { P: known && !call.trap ? feel(deed(P, { do: 'left-to-die', of: call.f, who: call.people, seen: [call.f] }), call.f, D.FEEL.gone) : P, days: 0, cr: 0, saved: 0, dead: 0, hire: [], trap: null }; }
  if (!['free', 'fee', 'rob'].includes(how) && !/^hand:/.test(how)) throw new Error(`No answer "${how}".`); const days = reach(call), day = P.day + days; if (call.trap) return { P: { ...P, day }, days, cr: 0, saved: 0, dead: 0, hire: [], trap: { by: call.by, pirates: call.pirates, ships: 1 + Math.floor(rnd(call.id, 'trap')() * 3), first: call.signs.some((s) => s.of === 'scan') && call.odds > .4 ? 'even' : 'them' } };
  const L = limits(call.boat, w?.at || { sun: 50, fall: 0 }, { mode: 'call' }), late = days > L.days, live = late ? [] : call.boat.who.filter((q, i) => !q.hurt || rnd(call.id, 'live', i)() > days * .08), n = live.length; let Q = { ...P, day }, cr = 0, hire = [];
  if (!n) return { P: deed(Q, { do: 'bodies-home', of: call.f, who: call.people, seen: [call.f] }), days, cr: 0, saved: 0, dead: call.people, hire, trap: null, late: true };
  const own = P.faction === call.f; if (how === 'free') { Q = feel(deed(Q, { do: 'rescued', of: call.f, who: n, seen: [call.f] }), call.f, D.FEEL.rescued); hire = live.filter((q, i) => rnd(call.id, 'hire', i)() < .25).map((q) => ({ kind: q.kind, faction: call.f, state: q.hurt ? 'hurt' : 'fit', thanks: true })); }
  else if (how === 'fee') { cr = n * (own ? D.REWARD.own : D.REWARD.other); Q = feel(deed(Q, { do: 'rescued', of: call.f, who: n, paid: cr, seen: [call.f] }), call.f, D.FEEL.rescued / 3); }
  else if (how === 'rob') { cr = n * 250; Q = feel(deed(Q, { do: 'robbed-pod', of: call.f, who: n, seen: [call.f] }), call.f, D.FEEL.robbed); }
  else { const to = how.slice(5); if (!COMES[to] || to === call.f) throw new Error(`Nobody "${to}" to hand them to.`); cr = D.foes(to, call.f) || to === 'mma' ? n * D.REWARD.hand : 0; Q = feel(feel(deed(Q, { do: 'handed-over', of: call.f, to, who: n, seen: [call.f, to] }), call.f, D.FEEL.handed), to, .03); }
  return { P: { ...Q, cr: Q.cr + cr }, days, cr, saved: n, dead: call.people - n, hire, trap: null };
}
const feel = (P, f, x) => ({ ...P, stand: { ...P.stand, [f]: clamp(stand(P, f) + x, -1, 1) } });
// nobody of ours went: the same rules decide it
export const fate = (w, call) => (call.trap ? { end: 'trap' } : drift(w, { fleet: call.f, boats: [{ ...call.boat }], dead: [], n: call.people }, player({ id: call.id, kind: call.boat.who[0].kind, faction: call.f, stand: Object.fromEntries(D.FLEETS.map((f) => [f, f === call.f ? .8 : w.war(f, call.f) ? -.6 : 0])) }), { rule: false }));
