// The economy in the one world (contract: docs/tasks/westerlund-world.md). It takes the place of game-trade.js. Plain data only: goods lie in the stores of the places, credits in w.money, loads in the holds of real ships.
// The war digs and spends ore, ice, plate, parts, supplies, fuel and nevenite. This part adds rare metals, gas, food, electronics and salvage, the price of everything, the trade between the factions, and what a faction lacks. Laws and numbers: eco.js, eco-data.js.
//   acts: buy { good, kg }, sell { good, kg }, contact { }: somebody at this place writes to you about its prices
//   asks: price { at, good } cr for 1 kg · quote { at, good, kg } cr, kg > 0: buy there · need { f, good } kg a day · short { f } { gas, arms, food } 0 to 1 · worth { f, place } cr a day: what the place would give to f, so the war can choose its goals
//         traffic { at } the loads that are there or leave from there · known { at, good } { price, day, age, how } or null: what the player has heard
//   says: dry { place, good }: a source has ended · vein { place, good }: a new one was found somewhere else · convoy { ship, from, to, good, kg, credits } · hungry { own } · dark { own }
import { phi, PHI, H, back, vigour } from './eco.js';
import { BASE, NAMES, PLACES, FACTION, PAYS, RECIPE, CORE, STUDY, SPARE, LOAD, HOMEPOWER, EAT, HEAT, MARKET, NEW, OLD, shipGoods, gasFor } from './eco-data.js';
import { SITES, HULLS, STYLE, COST } from './intel-data.js';
import { HABITS } from './doctrine.js';
import { STRENGTH } from './strength.js';
import { rel } from './game-core.js';
import { welcome, room, TANK } from './game-me.js';
import { cls } from './game-map.js';
export const GOODS = [...OLD, ...NEW];
export const CONVOY = { each: 3, kg: 1.2e7, plate: 4e6, hop: 2, fuel: .01, days: 40 };   // sample: convoys of each faction, load, plate for a new one, days and kg of fuel for each kg and hop, days until a lost one is replaced
const LINE = 1e-6, STATION = .2;                                         // STATION: share of the wanted stock of a faction that a place beside its capital wants
const SHIP = 25;                                                         // days between two counts of what a faction needs
const sum = (l, f) => l.reduce((n, q) => n + f(q), 0), clip = (n, a, b) => Math.max(a, Math.min(b, n)), key = (p, g) => `${p}/${g}`;
const factions = (w) => Object.keys(FACTION).filter((f) => w.money[f] != null), seat = (w, f) => Object.keys(w.places).find((p) => w.places[p].kind === 'capital' && w.places[p].own === f) || null;
const NONE = (a, b) => (a === 'mma' || b === 'mma' || [a, b].sort().join() === 'exu,gfd'); // decisions, "Who the factions are"
export const deals = (w, a, b) => { const r = rel(w, a, b); return a !== b && r !== 'war' && r !== 'cold' && (!NONE(a, b) || r === 'ally'); };
const kind = new Map(), cost = (f, c) => { const k = f + c; if (!kind.has(k)) kind.set(k, shipGoods(c, HABITS[f].fit || HABITS[f].any?.fit[0] || {})); return kind.get(k); };

// ---------- need: from people, reactors, ships, slips and workshops. Never from a stock or a purse, so nobody moves it with a deal
function count(w, my) {
  for (const f of my.fs) {
    const F = FACTION[f], S = STYLE[f], o = Object.fromEntries(GOODS.map((g) => [g, 0])), mine = Object.values(w.ships).filter((s) => s.own === f && s.state !== 'wreck' && HULLS[s.hull]), mass = sum(mine, (s) => HULLS[s.hull].tonnes * 1000), all = S.sizes.reduce((a, q, i) => a + q * COST.build[i], 0);
    S.sizes.forEach((q, c) => { const G = cost(f, c), day = S.slips * .7 * q / all * S.fast; for (const g in G) o[g] += G[g] * day; }); o.electronics += mass * SPARE; o.food = F.people * EAT; o.gas = gasFor(sum(mine, (s) => HEAT[HULLS[s.hull].cls]) * LOAD + F.people * HOMEPOWER + F.shops / 1e5); o.rare += F.shops * RECIPE.electronics.in.rare; o.parts += F.shops * RECIPE.electronics.in.parts; o.supplies += sum(my.src, (q) => (q.farm && w.places[q.p]?.own === f ? q.rate * RECIPE.food.in.supplies : 0)); o.salvage = F.labs; o.ore = o.ice = 1e6;
    my.need[f] = Object.fromEntries(GOODS.map((g) => [g, Math.round(o[g] * 1000) / 1000]));
  }
}

// ---------- price. x: stock / wanted, with what is on its way. m: purse / first purse
const want = (w, my, p, g) => { const f = w.places[p].own, n = my.need[f]?.[g] || 0; return Math.max(MARKET.floor / BASE[g], n * MARKET.days) * (w.places[p].kind === 'capital' ? 1 : STATION); };
const coming = (w, my, p, g) => sum(my.way, (q) => (q.to === p && w.ships[q.s] ? w.ships[q.s].hold[g] || 0 : 0));
const stock = (w, my, p, g) => (w.places[p].store[g] || 0) + coming(w, my, p, g), base = (f, g) => BASE[g] * (PAYS[f]?.[g] || 1), purse = (w, my, f) => (w.money[f] || 0) / my.first[f];
export const price = (w, my, p, g) => { const f = w.places[p]?.own; return my.need[f] && BASE[g] ? base(f, g) * phi(stock(w, my, p, g) / want(w, my, p, g)) * clip(Math.sqrt(purse(w, my, f)), .5, 1.5) : null; };
// credits that the owner of p pays (kg > 0: it takes the goods) or gets (kg < 0). null: it cannot pay
function value(w, my, p, g, kg) { const f = w.places[p].own, W = want(w, my, p, g), X = stock(w, my, p, g) / W, m = purse(w, my, f), to = H(m) - base(f, g) * W / my.first[f] * (PHI(X + kg / W) - PHI(X)); return to < 0 ? null : Math.abs(m - back(to)) * my.first[f]; }
const fee = (x) => clip(MARKET.fee + ((x.ask('leaders', 'favour', { at: 'me' }) ?? 1) - 1) * .3, .01, .15);
// what a trader pays (kg > 0) or gets (kg < 0), whole credits, never to its favour. null: no deal
export function quote(w, my, x, p, g, kg) { if (!my.need[w.places[p]?.own] || !BASE[g] || !Number.isFinite(kg)) return null; const v = value(w, my, p, g, -kg); if (v == null) return null; return kg > 0 ? Math.ceil(v * (1 + fee(x))) : Math.floor(v * (1 - fee(x))); }

// ---------- one day
const has = (w, p, g) => w.places[p].store[g] || 0;
const pace = (w, my, p, g) => { const f = w.places[p].own, H = my.home[f]; return clip(1.45 - .45 * stock(w, my, H, g) / want(w, my, H, g), .1, 1); }; // nobody digs for a full store
function dig(w, my, x) {
  for (const q of [...my.src]) { const P = w.places[q.p]; if (!P?.own || !my.need[P.own]) continue; const hp = x.ask('war', 'works', { at: q.p })?.hp ?? 1; let kg = Math.min(q.left ?? Infinity, q.rate * hp * pace(w, my, q.p, q.g)); if (q.farm) { const s = RECIPE.food.in.supplies; kg = Math.min(kg, has(w, q.p, 'supplies') / s); if (kg <= LINE || !x.use(q.p, 'supplies', kg * s, 'farm')) continue; } if (!(kg > LINE)) continue; x.make(q.p, q.g, kg, q.wreck ? 'wreck' : 'source'); if (q.left != null) { q.left -= kg; if (q.left < 1) { my.src.splice(my.src.indexOf(q), 1); if (!q.wreck) { x.say('dry', { place: q.p, good: q.g }); my.seek.push({ g: q.g, rate: q.rate, from: q.p, due: w.day + 20 + Math.floor(70 * x.r()) }); } } } }
  // a region that ran dry: the ships of all look for the next vein, and it lies somewhere else. So who needs it must move there or fight for it
  for (const q of my.seek.filter((k) => k.due <= w.day)) { my.seek.splice(my.seek.indexOf(q), 1); const l = Object.keys(w.places).filter((p) => p !== q.from && w.places[p].kind !== 'gate' && w.places[p].rock && !my.src.some((k) => k.p === p && k.g === q.g)).flatMap((p) => (w.places[p].own ? [p] : [p, p, p])); if (!l.length) continue; const p = l[Math.floor(x.r() * l.length)], rate = Math.round(q.rate * (.8 + .4 * x.r())); my.src.push({ p, g: q.g, rate, left: rate * Math.round(300 + 400 * x.r()) }); x.say('vein', { place: p, good: q.g }); }
  // the rocks of the war end too: say it one time
  if (w.day % 10 === 0) for (const p in w.places) for (const g of ['ore', 'ice', 'nevenite']) { const k = key(p, g), left = w.places[p].rock?.[g]; if (left == null || my.dry[k] || !my.rock[k]) continue; if (left < my.rock[k] * .01) { my.dry[k] = 1; x.say('dry', { place: p, good: g }); } }
  for (const f of my.fs) { const H = my.home[f]; for (const g in CORE) { const kg = my.core[f][g] * pace(w, my, H, g); if (kg > LINE) x.make(H, g, kg, 'capital'); } }
}
function live(w, my, x) {
  for (const f of my.fs) {
    const H = my.home[f], n = my.need[f], S = my.state[f], F = FACTION[f], eat = (g, kg) => { const q = Math.min(kg, has(w, H, g)); if (q > LINE) x.use(H, g, q, 'use'); return kg > LINE ? clip(q / kg, 0, 1) : 1; }, slow = (a, b, k) => Math.round((a + (b - a) * k) * 1e6) / 1e6, was = { ...S };
    const R = RECIPE.electronics.in, kg = Math.min(F.shops * S.fed * (.3 + .7 * S.lit), has(w, H, 'rare') / R.rare, has(w, H, 'parts') / R.parts, Math.max(0, want(w, my, H, 'electronics') * 3 - has(w, H, 'electronics'))); if (kg > LINE && x.use(H, 'rare', kg * R.rare, 'workshop') && x.use(H, 'parts', kg * R.parts, 'workshop')) x.make(H, 'electronics', kg, 'workshop');
    S.fed = slow(S.fed, eat('food', n.food), .15); S.lit = slow(S.lit, eat('gas', n.gas), .1); S.spare = slow(S.spare, eat('electronics', n.electronics * .5), .1); /* what ships and yards take: half of the count, because the yards of the war do not ask for it */ S.study = Math.round((S.study + F.labs * eat('salvage', F.labs)) * 1000) / 1000; if (S.fed < .5 && was.fed >= .5) x.say('hungry', { own: f }); if (S.lit < .5 && was.lit >= .5) x.say('dark', { own: f });
  }
  // places beside the capital send what they have too much of, as the war does with plate
  if (w.day % 4 === 0) for (const p in w.places) { const P = w.places[p], H = my.home[P.own]; if (!H || p === H || blocked(w, my, x, H, P.own)) continue; for (const g of NEW) { const kg = has(w, p, g) - want(w, my, p, g) * .5; if (kg > 1) x.move(p, H, g, kg); } }
}
const blocked = (w, my, x, p, f) => (x.ask('war', 'fleets', { at: p }) || []).some((m) => m.f === 'xft' || rel(w, m.f, f) === 'war');
const jumps = (w, my, x, a, b) => (my.hops[`${a}|${b}`] ??= x.ask('war', 'hops', { from: a, to: b }) ?? 2);

// ---------- trade between the factions. A convoy takes a quarter of what evens two stores out, and flies there for real
function trade(w, my, x) {
  const free = Object.fromEntries(my.fs.map((f) => [f, my.convoys[f].filter((s) => w.ships[s]?.at === my.home[f] && w.ships[s].state === 'fit' && w.ships[s].own === f && !my.way.some((q) => q.s === s))])), shut = Object.fromEntries(my.fs.map((f) => [f, blocked(w, my, x, my.home[f], f)])), l = [];
  for (const g of GOODS) { if (g === 'ore' || g === 'ice') continue; const bid = Object.fromEntries(my.fs.map((f) => [f, price(w, my, my.home[f], g)])); for (const a of my.fs) { if (!free[a].length || shut[a] || has(w, my.home[a], g) < want(w, my, my.home[a], g) * .3) continue; for (const b of my.fs) { if (shut[b] || !deals(w, a, b) || (purse(w, my, b) < .25 && g !== 'food' && g !== 'gas')) continue; /* the poor buy only what they live on */ const n = jumps(w, my, x, my.home[a], my.home[b]), win = bid[b] - bid[a] - n * 8e-4; if (win > bid[a] * .1) l.push([win * Math.min(CONVOY.kg, want(w, my, my.home[b], g) * .3), a, b, g, n]); } } }
  l.sort((p, q) => q[0] - p[0] || (p[1] + p[2] + p[3] < q[1] + q[2] + q[3] ? -1 : 1)); const done = new Set();
  for (const [, a, b, g, n] of l) { if (!free[a].length || done.has(b + g)) continue; const A = my.home[a], B = my.home[b]; let kg = Math.min(CONVOY.kg, (has(w, A, g) - want(w, my, A, g) * .2) * .5, Math.max(want(w, my, B, g) * 1.1 - stock(w, my, B, g), 0) * .4 + my.need[b][g] * n); for (let i = 0; i < 5 && kg > 1; i++, kg /= 2) { const pay = value(w, my, B, g, kg), get = value(w, my, A, g, -kg), way = kg * n * 8e-4; if (pay == null || get == null || pay < get + way) continue; const c = Math.round((pay + get + way) / 2); if (c < 1 || (w.money[b] || 0) < c) continue; const s = free[a][0], fuel = kg * CONVOY.fuel * n; if (has(w, A, 'fuel') < fuel + (g === 'fuel' ? kg : 0)) break; if (!x.pay(b, a, c, 'goods')) break; x.use(A, 'fuel', fuel, 'convoy'); x.move(A, s, g, kg); free[a].shift(); my.way.push({ s, from: A, to: B, g, home: false }); x.say('convoy', { ship: s, from: A, to: B, good: g, kg, credits: c }); x.go(s, B, Math.max(1, n * CONVOY.hop)); done.add(b + g); break; } }
}
function convoys(w, my, x) { for (const f of my.fs) { const H = my.home[f], l = my.convoys[f] = my.convoys[f].filter((s) => w.ships[s] && w.ships[s].state !== 'wreck' && w.ships[s].own === f); if (l.length < CONVOY.each && w.day >= my.next[f] && x.use(H, 'plate', CONVOY.plate, 'convoy')) { l.push(build(w, x, f, H)); my.next[f] = w.day + CONVOY.days; }
  for (const s of l) { const S = w.ships[s]; if (S.at && S.at !== H && w.places[S.at] && !my.way.some((q) => q.s === s)) x.go(s, H, Math.max(1, jumps(w, my, x, S.at, H) * CONVOY.hop)); else if (S.at === H && S.wear > 0) x.mend(s, .05); } } }
const build = (w, x, f, at) => x.ship({ hull: Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === 1).sort()[0], own: f, at, crew: 12, name: 'Convoy', tags: ['role:trader', 'can:carry'] });

// ---------- what the player has heard. A letter needs the days of its way
const sheet = (w, my, p) => Object.fromEntries(GOODS.map((g) => [g, Number(price(w, my, p, g).toPrecision(5))]));
function hear(w, my, x) {
  const at = w.me.at, here = w.places[at]?.own && my.need[w.places[at].own] && welcome(w, at); if (here) my.news[at] = { day: w.day, how: 'visit', p: sheet(w, my, at) };
  for (const p of my.friends) { const P = w.places[p]; if (P?.own && my.need[P.own] && !blocked(w, my, x, p, P.own) && w.day % 3 === 0) my.mail.push({ p, day: w.day, due: w.day + Math.max(1, (w.places[at] && w.places[at].site != null && P.site != null ? jumps(w, my, x, p, at) : 2) * 2), l: sheet(w, my, p) }); } if (my.mail.length > 60) my.mail.splice(0, my.mail.length - 60);
  for (const m of my.mail.filter((q) => q.due <= w.day)) if (!(my.news[m.p]?.day >= m.day)) my.news[m.p] = { day: m.day, how: 'contact', p: m.l }; my.mail = my.mail.filter((q) => q.due > w.day);
}
export const short = (w, my, f) => { const S = my.state[f], few = (g) => clip(1 - stock(w, my, my.home[f], g) / (my.need[f][g] * 8 + LINE), 0, 1); return S ? { gas: clip((1 - S.lit) * 1.2, 0, 1), arms: Math.max(few('electronics'), few('rare') * .6), food: 1 - S.fed } : null; };
const mine = (w) => w.ships[w.me.ship], no = (why) => ({ ok: false, why });
function deal(w, my, x, good, kg, sign) {
  const s = mine(w), at = s?.at, own = w.places[at]?.own; if (!own || !BASE[good] || !my.need[own]) return no(sign > 0 ? 'Nobody sells here.' : 'Nobody buys here.'); if (!welcome(w, at)) return no('They do not trade with you.'); if (!(kg > 0)) return no('How much?');
  const nev = good === 'nevenite', free = sign > 0 ? Math.max(0, nev ? TANK[cls(s)] - (s.hold.nevenite || 0) : room(s)) : s.hold[good] || 0, all = sign > 0 ? has(w, at, good) * .5 : Infinity; if (free < 1) return no(sign > 0 ? 'Your ship is full.' : 'You have none.'); if (all < 1) return no('They have none to sell.');
  kg = Math.floor(Math.min(kg, free, all)); const can = (n) => { const c = quote(w, my, x, at, good, sign * n); return c != null && (sign > 0 ? c <= (w.money.me || 0) : c <= w.money[own]); }; if (!can(kg)) { let a = 0, b = kg; for (let i = 0; i < 40 && b - a > 1; i++) { const m = Math.floor((a + b) / 2); if (can(m)) a = m; else b = m; } kg = a; } if (kg < 1) return no(sign > 0 ? 'You have no money for it.' : 'They have no money now.');
  const c = quote(w, my, x, at, good, sign * kg); if (sign > 0) { if (!x.pay('me', own, c, 'goods')) return no('You have no money for it.'); x.move(at, w.me.ship, good, kg); } else { if (!x.pay(own, 'me', c, 'goods')) return no('They have no money now.'); x.move(w.me.ship, at, good, kg); x.stand('me', own, Math.min(1, c / 20000), 'trade'); } x.say('trade', { who: 'me', at, good, kg, credits: -sign * c }); my.news[at] = { day: w.day, how: 'visit', p: sheet(w, my, at) }; return { ok: true, kg, credits: -sign * c };
}

export default {
  id: 'economy', v: 1, up: {}, after: ['map', 'war', 'me'], every: 1,
  start(w, x) {
    const fs = factions(w).filter((f) => seat(w, f)); for (const f of fs) if (w.day === 0 && w.money[f] < FACTION[f].purse) x.pay(null, f, FACTION[f].purse - w.money[f], 'first money'); const my = { fs, home: Object.fromEntries(fs.map((f) => [f, seat(w, f)])), first: Object.fromEntries(fs.map((f) => [f, Math.max(1e6, w.money[f])])), need: {}, src: [], core: {}, state: {}, convoys: {}, next: {}, way: [], hops: {}, rock: {}, dry: {}, news: {}, friends: [], mail: [], seek: [] };
    for (const p in w.places) { const P = w.places[p], row = P.site != null && PLACES.find((q) => q[0] === SITES[P.site]?.[0]); for (const [g, rate, days, how] of row ? row.slice(2) : P.gives || []) if (NEW.includes(g)) my.src.push({ p, g, rate, left: days ? rate * days : null, ...(how === 'farm' && { farm: true }) }); for (const g of ['ore', 'ice', 'nevenite']) if (P.rock?.[g] > 0) my.rock[key(p, g)] = Math.round(P.rock[g]); }
    count(w, my); for (const f of fs) { const H = my.home[f], n = my.need[f]; my.core[f] = Object.fromEntries(Object.entries(CORE).map(([g, k]) => [g, n[g] * k])); my.state[f] = { fed: 1, lit: 1, spare: 1, study: 0 }; for (const g of NEW) { const kg = n[g] * 30 * (.6 + .8 * x.r()); if (kg > LINE) x.make(H, g, kg, 'first stock'); } my.next[f] = 0; my.convoys[f] = Array.from({ length: CONVOY.each }, () => build(w, x, f, H)); } hear(w, my, x); return my;
  },
  step(w, my, x) { if (w.day % SHIP === 0) count(w, my); dig(w, my, x); live(w, my, x); convoys(w, my, x); if (w.day % 2 === 0) trade(w, my, x); hear(w, my, x); },
  on: {
    arrive(w, my, x, e) { const i = my.way.findIndex((q) => q.s === e.ship); if (i < 0 || e.at !== my.way[i].to) return; const q = my.way[i], S = w.ships[q.s], P = w.places[e.at]; my.way.splice(i, 1); if (!P.own) return;
      const f = my.fs.find((k) => my.home[k] === e.at) || P.own, foe = (x.ask('war', 'fleets', { at: e.at }) || []).find((m) => m.f !== 'xft' && rel(w, m.f, f) === 'war' && m.ships.some((s) => w.ships[s])); for (const g of Object.keys(S.hold)) { if (foe) x.move(q.s, foe.ships.find((s) => w.ships[s]), g, S.hold[g] * .5); /* a blockade: half goes to the enemy, half gets through */ if (S.hold[g]) x.move(q.s, e.at, g, S.hold[g]); } if (foe) x.harm(q.s, .3); },
    // a wreck teaches: whoever holds the nearest place takes it apart
    'ship.lost'(w, my, x, e) { const i = my.way.findIndex((q) => q.s === e.ship); if (i >= 0) my.way.splice(i, 1); const S = w.ships[e.ship], T = HULLS[S?.hull]; if (!T) return; const p = w.places[e.at]?.own ? e.at : x.near(e.at, 'place', (q) => !!q.own); if (!p) return; const kg = e.own === 'xft' ? STUDY.xft : T.tonnes * 1000 * STUDY.wreck * (STRENGTH[e.own]?.worth || 1), q = my.src.find((k) => k.wreck && k.p === p); if (q) { q.left += kg; q.rate = Math.max(20, q.left / 20); } else my.src.push({ p, g: 'salvage', rate: Math.max(20, kg / 20), left: kg, wreck: true }); },
    // raiders take the new goods as they take plate
    raid(w, my, x, e) { const m = (x.ask('war', 'fleets', { at: e.place }) || []).find((q) => q.f === e.by && q.ships.some((s) => w.ships[s])); if (!m || !w.places[e.place]) return; const s = m.ships.find((q) => w.ships[q]); for (const g of NEW) { const kg = has(w, e.place, g) * .15; if (kg > 1) x.move(e.place, s, g, kg); } },
    'place.lost'(w, my, x, e) { my.friends = my.friends.filter((p) => p !== e.place); },
  },
  acts: {
    buy: (w, my, x, { good, kg }) => deal(w, my, x, good, kg, 1), sell: (w, my, x, { good, kg }) => deal(w, my, x, good, kg, -1),
    contact(w, my, x) { const at = mine(w)?.at, own = w.places[at]?.own; if (!own || !my.need[own] || !welcome(w, at)) return no('Nobody here writes to you.'); if (my.friends.includes(at)) return no('Somebody here writes to you already.'); if (!x.pay('me', own, 2000, 'contact')) return no('A contact costs 2,000 credits.'); my.friends.push(at); return { ok: true, credits: -2000 }; },
  },
  asks: {
    price: (w, my, { at, good }) => (w.places[at] ? price(w, my, at, good) : null), quote: (w, my, { at, good, kg }) => (w.places[at] ? quote(w, my, { ask: () => null }, at, good, kg) : null), need: (w, my, { f, good }) => my.need[f]?.[good] ?? null, short: (w, my, { f }) => short(w, my, f),
    worth: (w, my, { f, place }) => { const P = w.places[place], H0 = my.home[f]; if (!P || !H0) return null; let v = sum(my.src.filter((q) => q.p === place && !q.wreck), (q) => q.rate * (q.left == null ? 1 : Math.min(1, q.left / (q.rate * 60))) * Math.max(0, price(w, my, H0, q.g) - (q.farm ? 1.1 * price(w, my, H0, 'supplies') : 0))); if (P.rock?.ore > 1e8) v += 3e6 * price(w, my, H0, 'plate'); if (P.rock?.nevenite > 1e3) v += (P.nev || 0) * 520 * price(w, my, H0, 'nevenite'); return Math.round(v); },
    traffic: (w, my, { at }) => my.way.filter((q) => w.ships[q.s] && (!at || q.from === at || q.to === at || w.ships[q.s].at === at)).map((q) => ({ ship: q.s, own: w.ships[q.s].own, from: q.from, to: q.to, good: q.g, kg: w.ships[q.s].hold[q.g] || 0, due: w.ships[q.s].due ?? null })), known: (w, my, { at, good }) => { const n = my.news[at]; return n && good in n.p ? { price: n.p[good], day: n.day, age: w.day - n.day, how: n.how } : null; },
    left: (w, my, { at }) => my.src.filter((q) => q.p === at).map((q) => ({ good: q.g, rate: q.rate, days: q.left == null ? null : Math.round(q.left / q.rate) })),
  },
  // a faction without gas or rare metals has weaker ships (vigour), whoever flies them for it. The other mix of arms (habit) is for new ships
  fight(w, my, x, setup) { for (const l of setup.sides) for (const q of l) { const f = w.ships[q.id]?.own, s = my.need[f] && short(w, my, f); if (s && q.ship) q.ship = { ...q.ship, level: (q.ship.level || 1) * vigour(s) }; } },
  view(w, my) { const at = mine(w)?.at, own = w.places[at]?.own, ok = own && my.need[own] && welcome(w, at); return { goods: ok ? GOODS.map((g) => ({ id: g, name: NAMES[g], price: price(w, my, at, g) * 1000, usual: BASE[g] * 1000, stock: has(w, at, g) })) : null, contact: ok ? my.friends.includes(at) : null, news: Object.fromEntries(Object.entries(my.news).map(([p, n]) => [p, { age: w.day - n.day, how: n.how, price: Object.fromEntries(Object.entries(n.p).map(([g, v]) => [g, v * 1000])) }])) }; },
};

