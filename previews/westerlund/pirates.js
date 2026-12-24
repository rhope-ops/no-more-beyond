// Pirates: crews that took their ship and left. They come from real fleets, live in small groups and end. Pure. Tests: pirates.test.mjs. Rules of the crimes: law.js. The player: pirates-player.js
//   const P = newPirates(seed), L = newLaw(seed)     plain data, a run saves both as JSON
//   step(P, W, L)                                    one day, after the world made its own day
// W is the world. A light one: pirates-try.mjs. The real war: pirates-war.js. All that the pirates know and change goes through it:
//   day, sites [{ i, name, own, hide 0..1, calm: nobody fights or robs here }], near[i], fleets() [{ id, f, at, ships }], way(site, f)
//   mood(fleet, ship) -> { low, backer, forced, why }    take(fleet id, ship id) -> ship | null    calm(fleet id, ship id)
//   loads(site) [{ id, f, worth, guard }]   rob(id, worth) -> worth   pay(id, cr) -> cr   ransom(f, cr) -> cr   sells(site, f) -> share   sees(F, group, hidden) -> bool
//   worn(ship) 0..1   harm(ship, x)   mend(ship, x, floor)   arm(ship) -> pack | null   fight(group, F, seed) -> { won, lost: [ids] }
//   optional: back(f, site): this faction has a port that a ship can reach from here, full(site): no more pirates fit into this star system, goods { good: kg } of the last rob(), sale(group, hold line, share) -> cr, spend(site, cr)
//   give(f, ship) -> bool   scrap(site, ship) -> cr   wreck(site, ship, why)   short(f) 0..1
// Ship: the same object that flew in the fleet. ship.stolen: { f, from, day, why, paint, look, gun }
// Group: { id, ships, caps: { ship id: captain }, lead: ship id, at, to, until, food (days), cr, hold: [{ f, worth }], held: [{ f, n, day }], lie (day until it hides), dry (last good day), sore: { site: day }, with (ships of the player), boss, hired, order, did (the last robbery) }
import { dice, hash, might, dress } from './intel.js';
import { HULLS } from './intel-data.js';
import { nameOf, hash as mix } from './people.js';
import { FIRM, MOST, LOW, RATE, BIG, RISE, CREW, TRAITS, FOOD, SUPPLY, HOPS, FIND, AMBUSH, ASK, BOLDNESS, SPARE, ROOM, LIE, MEND, AGE, GUN, PAINT, QUARREL, MERGE, PAYS, SORE, RUN, PURSE } from './pirates-data.js';
import { tell, arrive, guilt, reward, sentence, mercy, forgiven } from './law.js';

const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), best = (l, f) => l.reduce((a, b) => (a == null || f(b) > f(a) ? b : a), null);
export const newPirates = (seed = 1, firm = FIRM) => ({ v: 1, seed, day: 0, ids: 0, groups: [], count: {}, log: [], caught: [], ended: [], firm });
export const roll = (P, ...k) => dice(hash(`${P.seed}/pir/${P.day}/${k.join('/')}`));
export const say = (P, kind, o = {}) => { P.count[kind] = (P.count[kind] || 0) + 1; P.log.push({ d: P.day, kind, ...o }); if (P.log.length > 400) P.log.splice(0, 100); };
const cls = (s) => HULLS[s.hull].cls, builder = (s) => HULLS[s.hull].fleet;
export const lead = (g) => g.caps[g.lead];
export const trait = (c, k) => sum(c?.traits || [], (t) => TRAITS[t]?.[k] || 0);
const often = (c) => (c?.traits || []).reduce((n, t) => n * (TRAITS[t]?.quarrel ?? 1), 1);
export const heads = (g) => g.ships.length + (g.with?.ships || 0);
export const strength = (W, g) => sum(g.ships, (s) => might(builder(s), s) * (1 - .6 * W.worn(s)) * (s.stolen?.gun ? 1.15 : 1)) + (g.with?.power || 0); // in large Union ships, each by the faction that built it
export const looks = (g) => g.ships.map((s) => s.stolen.look);
export const worthOf = (g) => sum(g.hold, (h) => h.worth);
const lookOf = (s) => `${s.hull}#${mix(hash(`${s.id}`), s.stolen.paint).toString(36)}`; // an eye sees a hull and its paint, nothing else
// money that two kinds of owners move: goods with the faction from which they come
// goods: { good: kg }, only when the world counts them (join-pirates.js)
const put = (g, f, worth, goods = null) => { let h = g.hold.find((x) => x.f === f); if (!h) g.hold.push(h = { f, worth: 0 }); h.worth += worth; if (goods) { h.goods ??= {}; for (const k in goods) h.goods[k] = (h.goods[k] || 0) + goods[k]; } };
export const cut = (goods, k) => goods && Object.fromEntries(Object.entries(goods).map(([g, n]) => [g, n * k]));
// a deed becomes known only by tell(). The leader is known by name to a crew that served under them, or when the group shows its face
const deed = (P, W, L, g, crime, victim, o = {}) => tell(L, W, { id: `p${++P.ids}`, crime, victim, site: g.at, look: o.look ?? g.ships[0]?.stolen.look, name: o.name ?? null, worth: o.worth, left: o.left });

export function captain(P, f, id) { const r = dice(hash(`${P.seed}/captain/${id}`)), kind = CREW[f] || 'person', all = Object.keys(TRAITS), a = all[Math.floor(r() * all.length)], left = all.filter((t) => t !== a && !(TRAITS[a].harsh && TRAITS[t].harsh) && !(TRAITS[a].dare && TRAITS[t].dare) && !(TRAITS[a].greed && TRAITS[t].greed)); return { id: `cap-${id}`, name: nameOf(f, kind, mix(P.seed, hash(String(id)))), f, kind, skill: 1 + Math.round(r() * r() * 5), traits: [a, left[Math.floor(r() * left.length)]] }; }

// ---- the one place where a ship leaves a group. to: 'home' | 'wreck' | 'scrap' | 'taken' | 'split'
export function part(P, W, g, ship, to, o = {}) {
  g.ships = g.ships.filter((s) => s !== ship); const cap = g.caps[ship.id]; delete g.caps[ship.id]; const was = ship.stolen; let got = 0;
  if (to === 'split') return cap; delete ship.stolen; // 'gone': the world did it already
  if (to === 'home' && !W.give(o.f ?? was.f, ship)) W.wreck(g.at, ship, 'nobody took it'); if (to === 'wreck') W.wreck(g.at, ship, o.why || 'destroyed'); if (to === 'scrap') got = W.scrap(g.at, ship);
  if (to === 'taken') { if (o.f === builder(ship)) W.give(o.f, ship) || W.wreck(g.at, ship, 'nobody took it'); else W.scrap(g.at, ship, o.f); } // who did not build it cuts it up
  if (g.lead === ship.id) g.lead = best(g.ships, (s) => g.caps[s.id].skill)?.id ?? null; if (!g.ships.length) end(P, g, o.end || to); return to === 'scrap' ? got : cap;
}
// ended: how the last groups ended, so that a promise about one of them can be kept. into: the group that it joined
const note = (P, g, how, into = null) => { P.ended.push({ id: g.id, how, into, day: P.day }); if (P.ended.length > 60) P.ended.shift(); };
export const fate = (P, id) => { for (let k = 0; k < 20; k++) { if (P.groups.some((g) => g.id === id)) return { id, how: null }; const e = P.ended.findLast((x) => x.id === id); if (!e?.into) return { id, how: e?.how ?? 'gone' }; id = e.into; } return { id, how: 'gone' }; };
export const end = (P, g, how) => { P.groups = P.groups.filter((x) => x !== g); g.over = how; note(P, g, how); say(P, `end:${how}`, { g: g.id, days: P.day - g.born }); };
const group = (P, W, at, ships, caps, o = {}) => { const g = { id: `g${++P.ids}`, ships, caps, lead: ships[0].id, at, to: null, until: 0, food: FOOD.start, empty: 0, cr: 0, hold: [], held: [], lie: 0, dry: P.day, sore: {}, born: P.day, with: null, boss: null, hired: null, order: null, known: false, not: null, knows: {}, gave: null, told: null, shared: null, talk: null, rests: 0, ...o }; P.groups.push(g); return g; };

// ---- mutiny. The crew that wins keeps the ship as it is: its damage, its people, its fit
// one ship goes. old: a group that left the same fleet today
export function desert(P, W, L, F, s, why, old = null) {
  const at = F.at, ship = W.take(F.id, s.id); if (!ship) return null; ship.stolen = { f: F.f, from: F.id, day: P.day, why, paint: 0, look: '', gun: null }; ship.stolen.look = lookOf(ship); const c = captain(P, F.f, ship.id); let g = old;
  if (g && g.ships.length < MOST) { g.ships.push(ship); g.caps[ship.id] = c; } else g = group(P, W, at, [ship], { [ship.id]: c }); say(P, 'mutiny', { f: F.f, why, ship: ship.id }); deed(P, W, L, g, 'desertion', F.f, { look: ship.stolen.look, name: c.name }); return g; // the loyal ones went into the boats
}
function mutinies(P, W, L) {
  const fresh = new Map(); for (const F of [...W.fleets()]) { if (!RISE[F.f]) continue; for (const s of [...F.ships]) {
    if (!BIG[cls(s)] || builder(s) !== F.f) continue; const m = W.mood(F, s); if (m.low < LOW || !m.backer || F.f === 'mma' && !m.forced || W.full?.(F.at)) continue; const deep = (m.low - LOW) / (1 - LOW), r = roll(P, 'rise', s.id); if (r() >= RATE * RISE[F.f] * BIG[cls(s)] * (.15 + deep)) continue;
    if (.42 + .4 * deep + (r() - .5) * .4 < .5) { W.calm(F.id, s.id); say(P, 'mutiny failed', { f: F.f, why: m.why }); continue; } // too many stayed loyal
    const g = desert(P, W, L, F, s, m.why, fresh.get(F.id)); if (g) fresh.set(F.id, g); } }
}

// ---- where to go. Everybody can know where loads fly and where one can hide. That a place is hot, a group knows only from its own days there
const hot = (P, g, i) => (P.day - (g.sore[i] ?? -999) < SORE ? 1 : 0);
export const hideout = (P, W, g) => best([g.at, ...W.near[g.at]].map((i) => W.sites[i]), (s) => s.hide * 1.5 - hot(P, g, s.i) - (s.own ? .5 : 0) - (s.i === g.at ? 0 : .1))?.i ?? g.at;
const go = (P, g, i) => { if (i === g.at || i == null) return false; g.to = i; g.until = P.day + HOPS; return true; };
const hopTo = (P, W, g, want) => { const seen = new Map([[g.at, null]]), l = [g.at]; let hit = null; while (l.length && hit == null) { const c = l.shift(); if (c !== g.at && want(W.sites[c])) { hit = c; break; } for (const n of W.near[c]) if (!seen.has(n)) { seen.set(n, c); l.push(n); } } if (hit == null) return false; while (seen.get(hit) !== g.at) hit = seen.get(hit); return go(P, g, hit); };
const buys = (W, i, hold) => sum(hold, (h) => h.worth * W.sells(i, h.f)), port = (W, i) => W.sells(i, null) > 0;
const daily = (g) => sum(g.ships, (s) => SUPPLY[cls(s)]);
function shop(P, W, g) { // sell, eat, repair, guns, paint
  const r = roll(P, 'shop', g.id); let got = 0; g.hold = g.hold.filter((h) => { const k = W.sells(g.at, h.f), cr = k && (W.sale ? W.sale(g, h, k) : h.worth * k); if (!cr) return true; got += cr; return false; }); if (got) { g.cr += got; say(P, 'sold', { g: g.id, cr: Math.round(got), site: g.at }); }
  const had = g.cr, need = Math.max(0, FOOD.full - g.food), buy = Math.min(need, g.cr / daily(g)); g.food += buy; g.cr -= buy * daily(g); if (buy) g.empty = 0;
  for (const s of g.ships) { const floor = MEND.floor + AGE.floor * (P.day - s.stolen.day) / 365; if (W.worn(s) > floor && g.cr > MEND.cr * 2) { g.cr -= MEND.cr; W.mend(s, MEND.less, floor); } if (!s.stolen.paint && g.cr > PAINT) { g.cr -= PAINT; repaint(s); } if (!s.stolen.gun && g.cr > GUN * 1.3 && r() < .5) { const p = W.arm(s); if (p) { g.cr -= GUN; s.stolen.gun = p; say(P, 'gun', { g: g.id, pack: p }); } } }
  g.cr = Math.min(g.cr, PURSE * g.ships.length); W.spend?.(g.at, had - g.cr); // the port has the money now
}
export const repaint = (s) => { s.stolen.paint++; s.stolen.look = lookOf(s); };

// ---- a robbery. A demand first, nearly always; then the engines; then as much as fits into the ships. Many are glad to get away with a payment
const matchesPrey = (g, l) => { const p = g.policy?.prey; return !p || p === 'any' || (p === 'kilo' ? l.kind === 'kilo' : l.kind !== 'kilo'); };
export function rob(P, W, L, g, load, { demand = true, must = false } = {}) {
  const c = lead(g), r = roll(P, 'rob', g.id, load.id), own = strength(W, g), hid = W.sites[g.at].hide > .3 && g.lie <= P.day, ratio = own / Math.max(.05, load.guard), ask = clamp(ASK * (1 + trait(c, 'greed')), .1, .5) * load.worth, name = g.known ? c.name : null, tellIt = (crime, o = {}) => deed(P, W, L, g, crime, load.f, { name, ...o });
  const capPol = g.policy?.captives;
  const done = (o) => { g.lie = P.day + LIE[0] + Math.floor(r() * (LIE[1] - LIE[0])); g.did = { ...o, f: load.f, day: P.day }; return o; };
  if (demand && r() < clamp(ratio / (ratio + .8) + (capPol === 'release' ? .1 : 0)) * (PAYS[load.f] ?? .6) * (1 - ask / load.worth * .5)) { const cr = W.pay(load.id, ask); if (cr > 0) { g.cr += cr; g.dry = P.day; tellIt('demand', { worth: cr }); say(P, 'paid', { g: g.id, f: load.f, cr: Math.round(cr) }); return done({ how: 'paid', cr }); } }
  if (!must && load.guard > own * BOLDNESS * (1 + trait(c, 'dare'))) { say(P, 'let go', { g: g.id }); return done({ how: 'let go' }); }
  const hurt = (k) => { const s = g.ships[Math.floor(r() * g.ships.length)]; if (s) W.harm(s, k * load.guard / (load.guard + own)); }; if (r() > ratio / (ratio + .5) + (hid ? .15 : 0)) { hurt(.6); tellIt('attack'); say(P, 'beaten off', { g: g.id, f: load.f }); return done({ how: 'beaten off' }); }
  hurt(.15); const got = W.rob(load.id, Math.max(0, Math.min(load.worth, sum(g.ships, (s) => ROOM[cls(s)]) - worthOf(g))), g); put(g, load.f, got, W.goods); if (got > 0) g.dry = P.day; const harsh = trait(c, 'harsh');
  const dead = capPol === 'release' ? false : capPol === 'take' ? r() < (harsh > 0 ? .5 : .2) : r() < (harsh > 0 ? .4 : harsh < 0 ? .02 : .1);
  const took = capPol === 'release' ? false : capPol === 'take' ? true : capPol === 'ransom' ? r() < (harsh > 0 ? .5 : .25) : harsh >= 0 && r() < (harsh > 0 ? .35 : .06);
  tellIt('robbery', { worth: got, left: !(dead && r() < .5) }); if (dead) tellIt('killing');
  if (took) { g.held.push({ f: load.f, n: 2 + Math.floor(r() * 8), day: P.day }); tellIt('slavery'); say(P, 'people taken', { g: g.id, f: load.f }); }
  else if (capPol === 'release') say(P, 'let people go', { g: g.id, f: load.f });
  say(P, 'robbed', { g: g.id, f: load.f, worth: Math.round(got) });
  return done({ how: 'robbed', worth: got, dead, took, ...(capPol && { captives: capPol }) });
}
// people who are held are sold back to their own faction, or let go. They are never goods
export const HELD = 12; // days from the robbery until they are sold back or let go, also when the group is on its way
function captives(P, W, g) { for (const h of [...g.held]) { if (P.day - h.day < HELD) continue; g.held.splice(g.held.indexOf(h), 1); const cr = W.ransom(h.f, h.n * 1500); g.cr += cr; say(P, cr ? 'ransom' : 'let people go', { g: g.id, f: h.f, n: h.n }); } }

// ---- somebody found them. Most of them run; a few worn ships do not fight a fleet
function chase(P, W, L, g, F) {
  const c = lead(g), r = roll(P, 'chase', g.id, F.id), own = strength(W, g), foe = sum(F.ships, (s) => might(builder(s), s) * (1 - .6 * W.worn(s))); g.sore[g.at] = P.day; if (own < foe * (1.25 - trait(c, 'dare')) || g.ships.some((s) => W.worn(s) > .5)) { const p = RUN + .06 * c.skill - .05 * (g.ships.length - 1) + W.sites[g.at].hide * .15 - sum(g.ships, (s) => W.worn(s)) / g.ships.length * .4;
    if (r() < p) { say(P, 'got away', { g: g.id, f: F.f }); g.lie = P.day + HOPS + LIE[0]; const l = W.near[g.at].filter((i) => !hot(P, g, i)); go(P, g, (l.length ? l : W.near[g.at])[Math.floor(r() * (l.length || W.near[g.at].length))]); return; } }
  const R = W.fight(g, F, Math.floor(r() * 1e6)); say(P, 'fight', { g: g.id, f: F.f, won: R.won, lost: R.lost.length }); if (R.won) { deed(P, W, L, g, 'attack', F.f, { name: c.name }); g.known = true; }
  for (const id of R.lost) { const s = g.ships.find((x) => x.id === id); if (!s) continue; const cap = g.caps[id], taken = r() < .55; if (taken) { const q = sentence(L, F.f, { name: cap.name, looks: [s.stolen.look] }, P.day); P.caught.push({ name: cap.name, f: cap.f, by: F.f, day: P.day, jail: q?.jail || 0, what: q?.end || 'Let go' }); if (P.caught.length > 60) P.caught.shift(); } part(P, W, g, s, taken ? 'taken' : 'wreck', { f: F.f, end: taken ? 'caught' : 'destroyed' }); }
  if (g.ships.length && !R.won) go(P, g, hideout(P, W, g)); g.lie = P.day + LIE[1];
}
// who hunts them: a faction that holds enough against the look or that lost this ship, and everybody at war with a firm faction of pirates
const hunts = (P, L, F, g) => F.f !== 'xft' && !(g.hired?.by === F.f) && (reward(L, F.f, { looks: looks(g) }, P.day) > 0 || g.ships.some((s) => s.stolen.f === F.f && guilt(L, F.f, { looks: [s.stolen.look] }, P.day) > .5 && !forgiven(L, F.f, P.day)));

// ---- one group, one day
function live(P, W, L, g) {
  const r = roll(P, 'day', g.id), c = lead(g); if (g.hired && g.hired.until <= P.day) { g.hired = null; say(P, 'hire over', { g: g.id }); } if (g.food > 0) g.food--; else g.empty++;
  if ((P.day - g.born) % 10 === 9) for (const s of g.ships) W.harm(s, AGE.each * 10);
  captives(P, W, g); if (g.talk) return; // they talk with the player: the group stays where it is
  if (g.to != null) { if (g.until > P.day) return; g.at = g.to; g.to = null; } const here = W.sites[g.at], quiet = g.lie > P.day && here.hide > 0;
  if (!here.calm) for (const F of W.fleets()) if (F.at === g.at && F.ships.length && hunts(P, L, F, g) && W.sees(F, g, quiet)) { chase(P, W, L, g, F); return; }
  if (home(P, W, L, g, r)) return; if (quarrel(P, W, g, r)) return;
  if (port(W, g.at) && (g.food < FOOD.full * .6 && g.cr > daily(g) || buys(W, g.at, g.hold) > 0)) shop(P, W, g);
  if (g.boss || g.hired && g.order) return command(P, W, L, g); // the player leads or pays: they do what they are told
  if (port(W, g.at)) for (const s of [...g.ships]) if (W.worn(s) > AGE.scrap) { const cr = part(P, W, g, s, 'scrap', { end: 'scrap' }); g.cr += cr; say(P, 'ship too old', { g: g.id }); if (!g.ships.length) return; }
  if (g.empty > FOOD.hopeless) return give(P, W, g); if (g.empty > 4 && port(W, g.at) && g.cr < daily(g) && g.ships.length > 1 && r() < .15) { g.cr += part(P, W, g, best(g.ships, (s) => W.worn(s) - might(builder(s), s) * .1 - (s.id === g.lead ? 9 : 0)), 'scrap'); return; }
  const load = worthOf(g), poor = g.food < FOOD.low; if (load > 0 && (poor || load > sum(g.ships, (s) => ROOM[cls(s)]) * .4 || r() < .1) && !buys(W, g.at, g.hold)) { if (hopTo(P, W, g, (s) => buys(W, s.i, g.hold) > 0 && !hot(P, g, s.i))) return; } if (poor && g.cr > daily(g) * 10 && !port(W, g.at)) { if (hopTo(P, W, g, (s) => port(W, s.i))) return; }
  if (g.lie > P.day && !poor) { if (!here.hide) go(P, g, hideout(P, W, g)); return; } if (g.hired) return;
  const prey = here.calm ? [] : W.loads(g.at).filter((l) => l.worth > 1000 && !(P.firm && l.f === P.firm.f) && matchesPrey(g, l)), dare = BOLDNESS * (1 + trait(c, 'dare') + (g.food < 5 ? .3 : 0)), own = strength(W, g);
  if (prey.length && r() < FIND + (here.hide > .3 ? AMBUSH : 0)) { const l = best(prey.filter((l) => l.guard * (.7 + .6 * r()) < own * dare * 1.6), (l) => l.worth * (trait(c, 'grudge') && l.f === c.f ? 2 : 1) / (.3 + l.guard / own)); if (l) { rob(P, W, L, g, l, { demand: r() > SPARE + (trait(c, 'harsh') > 0 ? .3 : 0) }); return; } }
  if (r() < (trait(c, 'wait') ? .06 : .16)) { const l = W.near[g.at].filter((i) => !hot(P, g, i)); go(P, g, best(l.length ? l : W.near[g.at], (i) => W.flow(i) + W.sites[i].hide * .4 + r() * .8)); }
}
const give = (P, W, g) => { say(P, 'gave up', { g: g.id }); for (const s of [...g.ships]) part(P, W, g, s, 'wreck', { why: 'left', end: 'starved' }); }; // the boats call for help: work for the rescue session
// ---- the way home. An amnesty is public. Who is hungry, homesick or decent goes; who is proud does not
function home(P, W, L, g, r) { let n = 0; for (const s of [...g.ships]) { const f = s.stolen.f, c = g.caps[s.id]; if (!forgiven(L, f, P.day) || W.back && !W.back(f, g.at) || g.boss && s.id !== g.lead && r() < .5) continue; const p = .012 * clamp(1 + trait(c, 'home') + (g.food < FOOD.low ? 1.5 : 0) + W.worn(s) - (P.day - g.dry < 20 ? .5 : 0), 0, 4); if (r() < p) { say(P, 'amnesty', { f, g: g.id }); part(P, W, g, s, 'home', { end: 'amnesty' }); n++; } } return n > 0 && !g.ships.length; }
// ---- a quarrel: shares, a bad month, two who both want to lead
function quarrel(P, W, g, r) {
  if (g.ships.length < 2) return false; const c = lead(g), dry = P.day - g.dry; if (r() >= QUARREL * (g.ships.length - 1) * often(c) * (1 + dry / 30)) return false; const rest = g.ships.filter((s) => s.id !== g.lead), s = rest[Math.floor(r() * rest.length)], x = r();
  if (x < .6) { split(P, W, g, s); return true; } if (x < .88 && !g.boss) { g.lead = s.id; say(P, 'new leader', { g: g.id }); return true; } const who = g.caps[s.id]; g.caps[s.id] = { ...captain(P, s.stolen.f, `${s.id}/${P.day}`) }; say(P, 'captain put off', { g: g.id, who: who.name }); return true; // the mate takes the ship, the captain goes into a boat
}
export function split(P, W, g, s) { const n = g.ships.length, share = 1 / n, cap = part(P, W, g, s, 'split'), q = group(P, W, g.at, [s], { [s.id]: cap }, { food: g.food, cr: g.cr * share, sore: { ...g.sore }, dry: g.dry, not: g.id, known: g.known, knows: { ...g.knows }, gave: g.gave, told: g.told, shared: g.shared }); g.cr -= q.cr; g.not = q.id; if (g.lead === s.id) g.lead = g.ships[0].id; g.hold.forEach((h) => { put(q, h.f, h.worth * share, cut(h.goods, share)); h.worth *= 1 - share; if (h.goods) h.goods = cut(h.goods, 1 - share); }); say(P, 'split', { g: g.id, to: q.id }); go(P, q, W.near[q.at][Math.floor(roll(P, 'off', q.id)() * W.near[q.at].length)]); return q; }
function meet(P, W) { for (const a of [...P.groups]) { if (a.over || a.to != null || a.hired || a.talk) continue; const b = P.groups.find((x) => x !== a && !x.over && x.to == null && x.at === a.at && x.id > a.id && heads(x) + heads(a) <= MOST && a.not !== x.id && x.not !== a.id && !x.boss && !x.with && !x.hired && !x.talk); if (!b || roll(P, 'meet', a.id, b.id)() >= MERGE * (P.firm ? 3 : 1)) continue; join(P, a, b); } }
export function join(P, a, b) { const first = lead(a).skill >= lead(b).skill || a.boss ? a.lead : b.lead; a.ships.push(...b.ships); Object.assign(a.caps, b.caps); a.lead = first; const n = a.ships.length, m = b.ships.length; a.food = (a.food * (n - m) + b.food * m) / n; a.empty = Math.min(a.empty, b.empty); a.cr += b.cr; b.hold.forEach((h) => put(a, h.f, h.worth, h.goods)); a.held.push(...b.held); for (const i in b.sore) a.sore[i] = Math.max(a.sore[i] ?? 0, b.sore[i]); a.dry = Math.max(a.dry, b.dry); P.groups = P.groups.filter((x) => x !== b); b.over = 'joined'; note(P, b, 'joined', a.id); for (const k in b.knows) (a.knows ??= {})[k] = Math.min(a.knows[k] ?? b.knows[k], b.knows[k]); if (b.told) a.told = b.told; say(P, 'joined', { g: a.id, b: b.id }); }
// orders of the player who leads. order: { do: 'go' | 'hide' | 'hunt', site, spare }
function command(P, W, L, g) { const o = g.order; if (!o) return; if (o.site != null && o.site !== g.at) { hopTo(P, W, g, (s) => s.i === o.site); return; } if (o.do === 'hide') { g.lie = P.day + 2; return; } if (o.do === 'hunt' && !W.sites[g.at].calm) { const l = best(W.loads(g.at).filter((x) => x.guard < strength(W, g) * 1.2 && matchesPrey(g, x)), (x) => x.worth); if (l && roll(P, 'hunt', g.id)() < FIND) rob(P, W, L, g, l, { demand: o.demand !== false }); } }

export function step(P, W, L) {
  P.day = W.day; const heard = arrive(L, W.day); mutinies(P, W, L); for (const F of new Set(W.fleets().map((x) => x.f))) if (W.day % 10 === 0 && mercy(L, F, W.short(F), W.day)) say(P, 'amnesty opens', { f: F });
  for (const g of [...P.groups]) if (!g.over && g.ships.length) live(P, W, L, g); meet(P, W);
  if (W.send && W.day % 5 === 0) for (const f in L.cases) { const c = best(L.cases[f].filter((x) => reward(L, f, { looks: x.looks }, W.day) > 0), (x) => x.acts.at(-1).day), a = c?.acts.at(-1); if (a && W.day - a.day < 25 && a.site != null && W.send(f, a.site, reward(L, f, { looks: c.looks }, W.day))) say(P, 'patrol sent', { f, site: a.site }); } // a hunt goes to the last known place, not to the true one
  return heard;
}

// ---- for others. How they fight by hand (words of STYLES in battle.js): the engines first, from cover, and away as soon as it goes badly
export const styleOf = (g) => { const c = lead(g); return { missiles: 'window', shots: 'drives', few: 4, rail: 'drives', laser: 'arms', guard: true, shed: true, ...(trait(c, 'harsh') > 0 ? { beam: true } : {}), take: true, board: true, wants: 'arms', leaves: clamp(.5 - trait(c, 'dare') * .6, .25, .65) }; };
export const fightShips = (g) => g.ships.map((s) => dress(s.hull, s.packs));
// for quests-*.js and tags.js: the stolen ships and their captains as things. name(ship): the name of the model
export const pirateThings = (P, W, name = (s) => HULLS[s.hull].name) => P.groups.flatMap((g) => g.ships.flatMap((s) => [{ id: `stolen/${s.id}`, name: name(s), ship: s.id, group: g.id, place: `place/${g.at}`, tags: ['kind:ship', 'state:stolen', 'can:fight', `size:${['small', 'large', 'capital', 'sovereign'][cls(s)]}`], hidden: g.lie > P.day ? ['state:stolen'] : [], ...(P.firm && { firm: P.firm.f }) }, { id: g.caps[s.id].id, name: g.caps[s.id].name, ship: s.id, group: g.id, place: `place/${g.at}`, tags: ['kind:person', 'job:captain'] }]));
// for the rescue: groups that lie at a place and call for help that they do not need
export const callers = (P, site) => P.groups.filter((g) => g.at === site && g.to == null && !g.hired && g.lie <= P.day && trait(lead(g), 'harsh') >= 0).map((g) => ({ group: g.id, ship: g.ships[0], says: g.ships[0].stolen.f, ships: g.ships.length }));
export const pirateShips = (P) => P.groups.flatMap((g) => g.ships);
