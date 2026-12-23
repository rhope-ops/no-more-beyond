// The economy in the one world (contract: docs/tasks/westerlund-world.md). It takes the place of game-trade.js and keeps its id, trade. Plain data only: goods lie in the stores of the places, credits in w.money, loads in the holds of real ships.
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
import { welcome, room, TANK, FIRST } from './game-me.js';
import { cls } from './game-map.js';
export const GOODS = [...OLD, ...NEW];
export const CONVOY = { each: 3, kg: 1.2e7, plate: 4e6, hop: 2, fuel: .01, days: 40 };   // sample: convoys of each faction, load, plate for a new one, days and kg of fuel for each kg and hop, days until a lost one is replaced
const LINE = 1e-6;
const LOT = 2, CREDIT = { rich: 1.25, poor: .75, share: .015, step: .02, wait: 60 };  // sample. LOT: days of its need that a faction buys from the player, and sells, in one day. CREDIT: each day a purse above 1.25 times the first one lends 1.5% of what is over it to those below .75 that it trades with, and nobody gets more than step of its first purse in a day: so no price moves in one day by more than the lowest fee of a buy and a sale. Who waits for weeks at a poor owner can earn: that is trade. Who is poor for more than 60 days gets it from the Shipping Union, which keeps the money of all and asks for no flag (the choice of the builder): else a faction whose enemies are the rich ones stays poor for years. Without it the money ends with two factions, and the others can buy nothing for years
const SHIP = 25;                                                         // days between two counts of what a faction needs
const sum = (l, f) => l.reduce((n, q) => n + f(q), 0), clip = (n, a, b) => Math.max(a, Math.min(b, n)), key = (p, g) => `${p}/${g}`;
const factions = (w) => Object.keys(FACTION).filter((f) => w.money[f] != null), seat = (w, f) => Object.keys(w.places).find((p) => w.places[p].kind === 'capital' && w.places[p].own === f) || null;
const NONE = (a, b) => (a === 'mma' || b === 'mma' || [a, b].sort().join() === 'exu,gfd'); // decisions, "Who the factions are"
export const deals = (w, a, b) => { const r = rel(w, a, b); return a !== b && r !== 'war' && r !== 'cold' && (!NONE(a, b) || r === 'ally'); };
const kind = new Map(), cost = (f, c) => { const k = f + c; if (!kind.has(k)) kind.set(k, shipGoods(c, HABITS[f].fit || HABITS[f].any?.fit[0] || {})); return kind.get(k); };

// ---------- sources. How much there is of a good in the usual system: the sum of PLACES. Where it lies follows the bodies of the star system: a scoop needs a gas giant, a fishing fleet an ocean, a mine for rare metals dry ground, and hot ground has the most. Farms and old wrecks stay where their people are, and the 3 million of the Union grow most of their food under glass (DOME) when their capital has no ocean: people live where they can eat
const SUM = {}; for (const [, , ...l] of PLACES) for (const [g, rate, days, how] of l) if (NEW.includes(g) && !how && g !== 'salvage') { const q = (SUM[g] ??= { rate: 0, days: 0, n: 0 }); q.rate += rate; q.days += days; q.n++; }
const LEAST = .8;                                                       // sample: gas and food never fall under this share of the usual sum, also in a poor system, because people and reactors need the same everywhere
const DOME = .65;                                                        // sample: share of the food of an ocean capital that glass gives when the body has no sea. The oceans of the system then give the rest
export const body = (w, p) => { const P = w.places[p]; return w.systems[P.system]?.bodies?.[P.body] || null; };
// how well a body gives a good. 0: not at all
export const fits = (B, g) => (!B ? 0 : g === 'gas' ? (B.kind === 'gas' ? B.class : 0) : g === 'food' ? (B.kind === 'sea' ? B.class : 0) : g === 'rare' ? ({ lava: 3, rock: 1, ice: .3 }[B.kind] || 0) * (B.metal || 0) : g === 'salvage' ? 1 : 0);
function sources(w, x, y) {
  const at = Object.keys(w.places).filter((p) => w.places[p].system === y && w.places[p].kind !== 'gate' && !w.places[p].tags.includes('state:hidden')), out = [], B = Object.values(w.systems[y].bodies || {}), lot = B.length ? clip(sum(B, (b) => b.metal + b.ice) / B.length / 3.6, .15, 2.5) : 1; // 3.6: a system like Westerlund
  for (const p of at) { const P = w.places[p], row = P.site != null && PLACES.find((q) => q[0] === SITES[P.site]?.[0]); for (const [g, rate, days, how] of row ? row.slice(2) : P.gives || []) if (NEW.includes(g) && (how === 'farm' || g === 'salvage' || !B.length)) out.push({ p, g, rate, left: days ? rate * days : null, ...(how === 'farm' && { farm: true }) }); else if (g === 'food' && P.own && fits(body(w, p), g) === 0) out.push({ p, g, rate: Math.round(rate * DOME), left: null, dome: true }); }
  if (B.length) for (const g in SUM) { let l = at.map((p) => [p, fits(body(w, p), g)]).filter((q) => q[1] > 0), poor = 1; if (!l.length) { if (g !== 'gas') continue; /* no gas giant: some of it is in old ice */ l = at.map((p) => [p, body(w, p)?.ice || 0]).filter((q) => q[1] > 0); poor = .4; } const same = (p) => at.filter((q) => w.places[q].body === w.places[p].body).length; l = l.map(([p, k]) => [p, k / same(p)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5); const all = sum(l, (q) => q[1]); for (const [p, k] of l) { const rate = Math.round(SUM[g].rate * (g === 'rare' ? lot : Math.max(LEAST, lot * poor)) * k / all), days = g === 'rare' ? 260 + Math.round(200 * x.r()) : 0; if (rate > 0) out.push({ p, g, rate, left: days ? rate * days : null }); } }
  return out;
}

// ---------- need: from people, reactors, ships, slips and workshops. Never from a stock or a purse, so nobody moves it with a deal
function count(w, my) {
  for (const f of my.fs) {
    const F = FACTION[f], S = STYLE[f], o = Object.fromEntries(GOODS.map((g) => [g, 0])), mine = Object.values(w.ships).filter((s) => s.own === f && s.state !== 'wreck' && HULLS[s.hull]), mass = sum(mine, (s) => HULLS[s.hull].tonnes * 1000), all = S.sizes.reduce((a, q, i) => a + q * COST.build[i], 0);
    S.sizes.forEach((q, c) => { const G = cost(f, c), day = S.slips * .7 * q / all * S.fast; for (const g in G) o[g] += G[g] * day; }); o.electronics += mass * SPARE; o.food = F.people * EAT; o.gas = gasFor(sum(mine, (s) => HEAT[HULLS[s.hull].cls]) * LOAD + F.people * HOMEPOWER + F.shops / 1e5); o.rare += F.shops * RECIPE.electronics.in.rare; o.parts += F.shops * RECIPE.electronics.in.parts; o.supplies += sum(my.src, (q) => (q.farm && w.places[q.p]?.own === f ? q.rate * RECIPE.food.in.supplies : 0)); o.salvage = F.labs; o.ore = o.ice = 1e6;
    my.need[f] = Object.fromEntries(GOODS.map((g) => [g, Math.round(o[g] * 1000) / 1000]));
  }
}

const has = (w, p, g) => w.places[p].store[g] || 0;
const on = (my) => my.fs.filter((f) => my.home[f]); // factions that hold a seat. Without one a faction has no store, so it makes, eats and trades nothing
// the seat is the capital. When it is lost, the place with the most plate takes over, until the faction has a capital again
function seats(w, my) { my.cap ??= { ...my.home }; for (const f of my.fs) { const own = (p) => w.places[p]?.own === f, H = my.home[f]; my.home[f] = own(my.cap[f]) ? my.cap[f] : own(H) ? H : seat(w, f) || Object.keys(w.places).filter(own).sort((a, b) => has(w, b, 'plate') - has(w, a, 'plate') || (a < b ? -1 : 1))[0] || null; } }
// ---------- price. All places of one owner are one market: goods move between them for nothing, so two prices would be a money pump. x: stock / wanted, with what is on its way. m: purse / first purse
const want = (w, my, p, g) => Math.max(MARKET.floor / BASE[g], (my.need[w.places[p].own]?.[g] || 0) * MARKET.days);
const stock = (w, my, p, g) => { const f = w.places[p].own; let n = 0; for (const q in w.places) if (w.places[q].own === f) n += w.places[q].store[g] || 0; for (const q of my.way) if (w.places[q.to].own === f && w.ships[q.s]) n += w.ships[q.s].hold[g] || 0; return n; }, base = (f, g) => BASE[g] * (PAYS[f]?.[g] || 1), purse = (w, my, f) => (w.money[f] || 0) / my.first[f];
export const price = (w, my, p, g) => { const f = w.places[p]?.own; return my.need[f] && BASE[g] ? base(f, g) * phi(stock(w, my, p, g) / want(w, my, p, g)) * clip(Math.sqrt(purse(w, my, f)), .5, 1.5) : null; };
// credits that the owner of p pays (kg > 0: it takes the goods) or gets (kg < 0). null: it cannot pay
function value(w, my, p, g, kg) { const f = w.places[p].own, W = want(w, my, p, g), X = stock(w, my, p, g) / W, m = purse(w, my, f), to = H(m) - base(f, g) * W / my.first[f] * (PHI(X + kg / W) - PHI(X)); return to < 0 ? null : Math.abs(m - back(to)) * my.first[f]; }
const fee = (x) => clip(MARKET.fee + ((x.ask('leaders', 'favour', { at: 'me' }) ?? 1) - 1) * .3, .02, .15); // 2% where the leaders embrace the player, 3% as a rule, up to 15%
// what a trader pays (kg > 0) or gets (kg < 0), whole credits, never to its favour. null: no deal
export function quote(w, my, p, g, kg) { if (!my.need[w.places[p]?.own] || !BASE[g] || !Number.isFinite(kg)) return null; const v = value(w, my, p, g, -kg); if (v == null) return null; return kg > 0 ? Math.ceil(v * (1 + my.fee)) : Math.floor(v * (1 - my.fee)); }

// ---------- one day
const pace = (w, my, p, g) => { const f = w.places[p].own, H = my.home[f]; return clip(1.45 - .45 * stock(w, my, H, g) / want(w, my, H, g), .1, 1); }; // nobody digs for a full store
function dig(w, my, x) {
  for (const q of [...my.src]) { const P = w.places[q.p]; if (!P?.own || !my.need[P.own]) continue; const hp = x.ask('war', 'works', { at: q.p })?.hp ?? 1; let kg = Math.min(q.left ?? Infinity, q.rate * hp * pace(w, my, q.p, q.g)); if (q.farm) { const s = RECIPE.food.in.supplies; kg = Math.min(kg, has(w, q.p, 'supplies') / s); if (kg <= LINE || !x.use(q.p, 'supplies', kg * s, 'farm')) continue; } if (!(kg > LINE)) continue; x.make(q.p, q.g, kg, q.wreck ? 'wreck' : 'source'); if (q.left != null) { q.left -= kg; if (q.left < 1) { my.src.splice(my.src.indexOf(q), 1); if (!q.wreck) { x.say('dry', { place: q.p, good: q.g }); my.seek.push({ g: q.g, rate: q.rate, from: q.p, due: w.day + 20 + Math.floor(70 * x.r()) }); } } } }
  // a region that ran dry: the ships of all look for the next vein, and it lies somewhere else. So who needs it must move there or fight for it
  for (const q of my.seek.filter((k) => k.due <= w.day)) { const all = Object.keys(w.places).filter((p) => w.places[p].kind !== 'gate' && w.places[p].rock && (fits(body(w, p), q.g) > 0 || !body(w, p))), other = all.filter((p) => p !== q.from && !my.src.some((k) => k.p === p && k.g === q.g)), l = (other.length ? other : all /* every good place is in use: the old ground, deeper */).flatMap((p) => (w.places[p].own ? [p] : [p, p, p])); if (!l.length) { q.due = w.day + 30; continue; } my.seek.splice(my.seek.indexOf(q), 1); const p = l[Math.floor(x.r() * l.length)], rate = Math.round(q.rate * (.8 + .4 * x.r())); my.src.push({ p, g: q.g, rate, left: rate * Math.round(300 + 400 * x.r()) }); x.say('vein', { place: p, good: q.g }); }
  // the rocks of the war end too: say it one time
  if (w.day % 10 === 0) for (const p in w.places) for (const g of ['ore', 'ice', 'nevenite']) { const k = key(p, g), left = w.places[p].rock?.[g]; if (left == null || my.dry[k] || !my.rock[k]) continue; if (left < my.rock[k] * .01) { my.dry[k] = 1; x.say('dry', { place: p, good: g }); } }
  for (const f of on(my)) { const H = my.home[f]; for (const g in CORE) { const kg = my.core[f][g] * pace(w, my, H, g); if (kg > LINE) x.make(H, g, kg, 'capital'); } }
}
function live(w, my, x) {
  for (const f of on(my)) {
    const H = my.home[f], n = my.need[f], S = my.state[f], F = FACTION[f], eat = (g, kg) => { const q = Math.min(kg, has(w, H, g)); if (q > LINE) x.use(H, g, q, 'use'); return kg > LINE ? clip(q / kg, 0, 1) : 1; }, slow = (a, b, k) => Math.round((a + (b - a) * k) * 1e6) / 1e6, was = { ...S };
    const R = RECIPE.electronics.in, kg = Math.min(F.shops * S.fed * (.3 + .7 * S.lit), has(w, H, 'rare') / R.rare, has(w, H, 'parts') / R.parts, Math.max(0, want(w, my, H, 'electronics') * 3 - has(w, H, 'electronics'))); if (kg > LINE && x.use(H, 'rare', kg * R.rare, 'workshop') && x.use(H, 'parts', kg * R.parts, 'workshop')) x.make(H, 'electronics', kg, 'workshop');
    S.fed = slow(S.fed, eat('food', n.food), .15); S.lit = slow(S.lit, eat('gas', n.gas), .1); S.spare = slow(S.spare, eat('electronics', n.electronics * .5), .1); /* what ships and yards take: half of the count, because the yards of the war do not ask for it */ S.study = Math.round((S.study + F.labs * eat('salvage', F.labs)) * 1000) / 1000; if (S.fed < .5 && was.fed >= .5) x.say('hungry', { own: f }); if (S.lit < .5 && was.lit >= .5) x.say('dark', { own: f });
  }
  // places beside the capital send what they have too much of, as the war does with plate
  if (w.day % 4 === 0) for (const p in w.places) { const P = w.places[p], H = my.home[P.own]; if (!H || p === H || blocked(w, my, x, H, P.own)) continue; for (const g of NEW) { const kg = has(w, p, g) - want(w, my, p, g) * .02; if (kg > 1) x.move(p, H, g, kg); } }
}
const blocked = (w, my, x, p, f) => (x.ask('war', 'fleets', { at: p }) || []).some((m) => m.f === 'xft' || rel(w, m.f, f) === 'war');
const jumps = (w, my, x, a, b) => (my.hops[`${a}|${b}`] ??= Math.max(1, Math.ceil((x.ask('map', 'days', { from: a, to: b }) ?? 4) / 2)));

// ---------- trade between the factions. A convoy takes a quarter of what evens two stores out, and flies there for real
function trade(w, my, x) {
  const fs = on(my);
  const free = Object.fromEntries(fs.map((f) => [f, my.convoys[f].filter((s) => w.ships[s]?.at === my.home[f] && w.ships[s].state === 'fit' && w.ships[s].own === f && !my.way.some((q) => q.s === s))])), shut = Object.fromEntries(fs.map((f) => [f, blocked(w, my, x, my.home[f], f)])), l = [];
  for (const g of GOODS) { if (g === 'ore' || g === 'ice') continue; const bid = Object.fromEntries(fs.map((f) => [f, price(w, my, my.home[f], g)])); for (const a of fs) { if (!free[a].length || shut[a] || has(w, my.home[a], g) < want(w, my, my.home[a], g) * .3) continue; for (const b of fs) { if (shut[b] || !deals(w, a, b) || (purse(w, my, b) < .25 && g !== 'food' && g !== 'gas')) continue; /* the poor buy only what they live on */ const n = jumps(w, my, x, my.home[a], my.home[b]), win = bid[b] - bid[a] - n * 8e-4; if (win > bid[a] * .1) l.push([win * Math.min(CONVOY.kg, want(w, my, my.home[b], g) * .3), a, b, g, n]); } } }
  l.sort((p, q) => q[0] - p[0] || (p[1] + p[2] + p[3] < q[1] + q[2] + q[3] ? -1 : 1)); const done = new Set();
  for (const [, a, b, g, n] of l) { if (!free[a].length || done.has(b + g)) continue; const A = my.home[a], B = my.home[b]; let kg = Math.min(CONVOY.kg, (has(w, A, g) - want(w, my, A, g) * .2) * .5, Math.max(want(w, my, B, g) * 1.1 - stock(w, my, B, g), 0) * .4 + my.need[b][g] * n); for (let i = 0; i < 5 && kg > 1; i++, kg /= 2) { const pay = value(w, my, B, g, kg), get = value(w, my, A, g, -kg), way = kg * n * 8e-4; if (pay == null || get == null || pay < get + way) continue; const c = Math.round((pay + get + way) / 2); if (c < 1 || (w.money[b] || 0) < c) continue; const s = free[a][0], fuel = kg * CONVOY.fuel * n; if (has(w, A, 'fuel') < fuel + (g === 'fuel' ? kg : 0)) break; if (!x.pay(b, a, c, 'goods')) break; x.use(A, 'fuel', fuel, 'convoy'); x.move(A, s, g, kg); free[a].shift(); my.way.push({ s, from: A, to: B, g, home: false }); x.say('convoy', { ship: s, from: A, to: B, good: g, kg, credits: c }); x.go(s, B, Math.max(1, n * CONVOY.hop)); done.add(b + g); break; } }
}
function convoys(w, my, x) { for (const f of on(my)) { const H = my.home[f], l = my.convoys[f] = my.convoys[f].filter((s) => w.ships[s] && w.ships[s].state !== 'wreck' && w.ships[s].own === f); if (l.length < CONVOY.each && w.day >= my.next[f] && x.use(H, 'plate', CONVOY.plate, 'convoy')) { l.push(build(w, x, f, H)); my.next[f] = w.day + CONVOY.days; }
  for (const s of l) { const S = w.ships[s]; if (S.at && S.at !== H && w.places[S.at] && !my.way.some((q) => q.s === s)) x.go(s, H, Math.max(1, jumps(w, my, x, S.at, H) * CONVOY.hop)); else if (S.at === H && !my.way.some((q) => q.s === s)) { for (const g of Object.keys(S.hold)) x.move(s, H, g, S.hold[g]); /* what nobody took at the other end comes home */ if (S.wear > 0) x.mend(s, .05); } } } }
// who has much money lends to who has little: the sum stays
function credit(w, my, x) { for (const f of on(my)) { const S = my.state[f]; S.poor = purse(w, my, f) < .25 ? Math.min(CREDIT.wait * 2, (S.poor || 0) + 1) : Math.max(0, (S.poor || 0) - 1); /* it falls slowly, else the credit stops on the first good day */ } const l = on(my), poor = l.map((f) => [f, Math.min(CREDIT.step, CREDIT.poor - purse(w, my, f)) * my.first[f]]).filter((q) => q[1] > 0).sort((a, b) => b[1] / my.first[b[0]] - a[1] / my.first[a[0]] || (a[0] < b[0] ? -1 : 1)), pot = Object.fromEntries(l.map((f) => [f, Math.max(0, purse(w, my, f) - CREDIT.rich) * my.first[f] * CREDIT.share])); for (const [b, need] of poor) { const from = l.filter((a) => pot[a] >= 1 && a !== 'mma' && b !== 'mma' && (deals(w, a, b) || my.state[b].poor > CREDIT.wait)), all = sum(from, (a) => pot[a]), k = Math.min(1, need / (all || 1)); for (const a of from) { const c = Math.floor(pot[a] * k); if (c > 0 && x.pay(a, b, c, 'credit')) pot[a] -= c; } } }
const build = (w, x, f, at) => x.ship({ hull: Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === 1).sort()[0], own: f, at, crew: 12, name: 'Convoy', tags: ['role:trader', 'can:carry'] });

// ---------- what the player has heard. A letter needs the days of its way
const sheet = (w, my, p) => Object.fromEntries(GOODS.map((g) => [g, Number(price(w, my, p, g).toPrecision(5))]));
function hear(w, my, x) {
  const at = w.me.at, here = w.places[at]?.own && my.need[w.places[at].own] && welcome(w, at); if (here) my.news[at] = { day: w.day, how: 'visit', p: sheet(w, my, at) };
  for (const p of my.friends) { const P = w.places[p]; if (P?.own && my.need[P.own] && welcome(w, p) && !blocked(w, my, x, p, P.own) && w.day % 3 === 0) my.mail.push({ p, day: w.day, due: w.day + Math.max(1, (w.places[at] && w.places[at].site != null && P.site != null ? jumps(w, my, x, p, at) : 2) * 2), l: sheet(w, my, p) }); } if (my.mail.length > 60) my.mail.splice(0, my.mail.length - 60);
  for (const m of my.mail.filter((q) => q.due <= w.day)) if (!(my.news[m.p]?.day >= m.day)) my.news[m.p] = { day: m.day, how: 'contact', p: m.l }; my.mail = my.mail.filter((q) => q.due > w.day);
}
export const short = (w, my, f) => { const S = my.home[f] && my.state[f], few = (g) => clip(1 - stock(w, my, my.home[f], g) / (my.need[f][g] * 8 + LINE), 0, 1); return S ? { gas: clip((1 - S.lit) * 1.2, 0, 1), arms: Math.max(few('electronics'), few('rare') * .6), food: 1 - S.fed } : null; };
const mine = (w) => w.ships[w.me.ship], no = (why) => ({ ok: false, why });
function deal(w, my, x, good, kg, sign) {
  const s = mine(w), at = s?.at, own = w.places[at]?.own; if (w.sys.me?.meet) return FIRST; /* somebody is in front of the ship */ if (!own || !BASE[good] || !my.need[own]) return no(sign > 0 ? 'Nobody sells here.' : 'Nobody buys here.'); if (!welcome(w, at)) return no('They do not trade with you.'); if (!Number.isFinite(kg) || !(kg > 0)) return no('How much?');
  if (my.lot.day !== w.day) my.lot = { day: w.day, kg: {}, liked: {} }; const k = key(own, good), rest = Math.max(20, my.need[own][good] * LOT, MARKET.floor / BASE[good]) - (my.lot.kg[k] || 0); if (rest < 1) return no('They have dealt enough of it today.');
  const nev = good === 'nevenite', free = sign > 0 ? Math.max(0, nev ? TANK[cls(s)] - (s.hold.nevenite || 0) : room(s)) : s.hold[good] || 0, all = sign > 0 ? has(w, at, good) * .5 : Infinity; if (free < 1) return no(sign > 0 ? 'Your ship is full.' : 'You have none.'); if (all < 1) return no('They have none to sell.');
  kg = Math.floor(Math.min(kg, free, all, rest)); const can = (n) => { const c = quote(w, my, at, good, sign * n); return c != null && (sign > 0 ? c <= (w.money.me || 0) : c <= w.money[own]); }; if (!can(kg)) { let a = 0, b = kg; for (let i = 0; i < 40 && b - a > 1; i++) { const m = Math.floor((a + b) / 2); if (can(m)) a = m; else b = m; } kg = a; } if (kg < 1) return no(sign > 0 ? 'You have no money for it.' : 'They have no money now.');
  const c = quote(w, my, at, good, sign * kg); if (sign < 0 && Math.abs(c) < 1) return no('It is worth less than one credit.'); my.lot.kg[k] = (my.lot.kg[k] || 0) + kg; if (sign > 0) { if (!x.pay('me', own, c, 'goods')) return no('You have no money for it.'); x.move(at, w.me.ship, good, kg); } else { if (!x.pay(own, 'me', c, 'goods')) return no('They have no money now.'); x.move(w.me.ship, at, good, kg); const like = Math.min(1 - (my.lot.liked[own] || 0), c / 20000); if (like > 0) { my.lot.liked[own] = (my.lot.liked[own] || 0) + like; x.stand('me', own, like, 'trade'); } /* at most 1 for each day, else friends could be bought with one load */ } x.say('trade', { who: 'me', at, good, kg, credits: -sign * c }); my.news[at] = { day: w.day, how: 'visit', p: sheet(w, my, at) }; return { ok: true, kg, credits: -sign * c };
}

const ECO = {
  id: 'trade', v: 2, up: { 1: () => ({}) }, // version 1 was the stand-in, which kept nothing: awake() below starts this one in its place
  after: ['map', 'war', 'me'], every: 1,
  start(w, x) {
    const fs = factions(w).filter((f) => seat(w, f)); for (const f of fs) if (w.day === 0 && w.money[f] < FACTION[f].purse) x.pay(null, f, FACTION[f].purse - w.money[f], 'first money'); const my = { fs, home: Object.fromEntries(fs.map((f) => [f, seat(w, f)])), first: Object.fromEntries(fs.map((f) => [f, Math.max(1e6, w.money[f])])), need: {}, src: [], core: {}, state: {}, convoys: {}, next: {}, way: [], hops: {}, rock: {}, dry: {}, news: {}, friends: [], mail: [], seek: [], fee: MARKET.fee, lot: { day: -1, kg: {}, liked: {} } };
    for (const p in w.places) { const P = w.places[p]; for (const g of ['ore', 'ice', 'nevenite']) if (P.rock?.[g] > 0) my.rock[key(p, g)] = Math.round(P.rock[g]); }
    for (const y in w.systems) my.src.push(...sources(w, x, y)); count(w, my); for (const f of fs) { const H = my.home[f], n = my.need[f]; my.core[f] = Object.fromEntries(Object.entries(CORE).map(([g, k]) => [g, n[g] * k])); my.state[f] = { fed: 1, lit: 1, spare: 1, study: 0 }; for (const g of NEW) { const kg = n[g] * 30 * (.6 + .8 * x.r()); if (kg > LINE) x.make(H, g, kg, 'first stock'); } my.next[f] = 0; my.convoys[f] = Array.from({ length: CONVOY.each }, () => build(w, x, f, H)); } hear(w, my, x); return my;
  },
  step(w, my, x) { seats(w, my); my.fee = fee(x); if (w.day % SHIP === 0) count(w, my); credit(w, my, x); dig(w, my, x); live(w, my, x); convoys(w, my, x); if (w.day % 2 === 0) trade(w, my, x); hear(w, my, x); },
  on: {
    arrive(w, my, x, e) { const i = my.way.findIndex((q) => q.s === e.ship); if (i < 0 || e.at !== my.way[i].to) return; const q = my.way[i], S = w.ships[q.s], P = w.places[e.at]; my.way.splice(i, 1); if (!P.own) return;
      const f = P.own, foe = (x.ask('war', 'fleets', { at: e.at }) || []).find((m) => m.f !== 'xft' && rel(w, m.f, f) === 'war' && m.ships.some((s) => w.ships[s])); for (const g of Object.keys(S.hold)) { if (foe) x.move(q.s, foe.ships.find((s) => w.ships[s]), g, S.hold[g] * .5); /* a blockade: half goes to the enemy, half gets through */ if (S.hold[g]) x.move(q.s, e.at, g, S.hold[g]); } if (foe) x.harm(q.s, .3); },
    // a wreck teaches: whoever holds the nearest place takes it apart
    'ship.lost'(w, my, x, e) { const i = my.way.findIndex((q) => q.s === e.ship); if (i >= 0) my.way.splice(i, 1); const S = w.ships[e.ship], T = HULLS[S?.hull]; if (!T) return; const p = w.places[e.at]?.own ? e.at : x.near(e.at, 'place', (q) => !!q.own); if (!p) return; const kg = e.own === 'xft' ? STUDY.xft : T.tonnes * 1000 * STUDY.wreck * (STRENGTH[e.own]?.worth || 1), q = my.src.find((k) => k.wreck && k.p === p); if (q) { q.left += kg; q.rate = Math.max(20, q.left / 20); } else my.src.push({ p, g: 'salvage', rate: Math.max(20, kg / 20), left: kg, wreck: true }); },
    // raiders take the new goods as they take plate
    raid(w, my, x, e) { const m = (x.ask('war', 'fleets', { at: e.place }) || []).find((q) => q.f === e.by && q.ships.some((s) => w.ships[s])); if (!m || !w.places[e.place]) return; const s = m.ships.find((q) => w.ships[q]); for (const g of NEW) { const kg = has(w, e.place, g) * .15; if (kg > 1) x.move(e.place, s, g, kg); } },
    'ship.taken'(w, my, x, e) { my.way = my.way.filter((q) => q.s !== e.ship); }, // the new owner decides about the load
    'place.taken'(w, my, x, e) { my.friends = my.friends.filter((p) => p !== e.place); }, // the people there are other ones now
    'place.lost'(w, my, x, e) { my.friends = my.friends.filter((p) => p !== e.place); },
  },
  acts: {
    buy: (w, my, x, { good, kg }) => deal(w, my, x, good, kg, 1), sell: (w, my, x, { good, kg }) => deal(w, my, x, good, kg, -1),
    contact(w, my, x) { if (w.sys.me?.meet) return FIRST; const at = mine(w)?.at, own = w.places[at]?.own; if (!own || !my.need[own] || !welcome(w, at)) return no('Nobody here writes to you.'); if (my.friends.includes(at)) return no('Somebody here writes to you already.'); if (!x.pay('me', own, 2000, 'contact')) return no('A contact costs 2,000 credits.'); my.friends.push(at); return { ok: true, credits: -2000 }; },
  },
  asks: {
    price: (w, my, { at, good }) => (w.places[at] ? price(w, my, at, good) : null), quote: (w, my, { at, good, kg }) => (w.places[at] ? quote(w, my, at, good, kg) : null), need: (w, my, { f, good }) => my.need[f]?.[good] ?? null, short: (w, my, { f }) => short(w, my, f),
    worth: (w, my, { f, place }) => { const P = w.places[place], H0 = w.places[my.home[f]]?.own === f ? my.home[f] : null; if (!P || !H0) return null; let v = sum(my.src.filter((q) => q.p === place && !q.wreck), (q) => q.rate * (q.left == null ? 1 : Math.min(1, q.left / (q.rate * 60))) * Math.max(0, price(w, my, H0, q.g) - (q.farm ? 1.1 * price(w, my, H0, 'supplies') : 0))); if (P.rock?.ore > 1e8) v += 3e6 * price(w, my, H0, 'plate'); if (P.rock?.nevenite > 1e3) v += (P.nev || 0) * 520 * price(w, my, H0, 'nevenite'); return Math.round(v); },
    traffic: (w, my, { at }) => my.way.filter((q) => w.ships[q.s] && (!at || q.from === at || q.to === at || w.ships[q.s].at === at)).map((q) => ({ ship: q.s, own: w.ships[q.s].own, from: q.from, to: q.to, good: q.g, kg: w.ships[q.s].hold[q.g] || 0, due: w.ships[q.s].due ?? null })), known: (w, my, { at, good }) => { const n = my.news[at]; return n && good in n.p ? { price: n.p[good], day: n.day, age: w.day - n.day, how: n.how } : null; },
    left: (w, my, { at }) => my.src.filter((q) => q.p === at).map((q) => ({ good: q.g, rate: q.rate, days: q.left == null ? null : Math.round(q.left / q.rate) })),
  },
  // a faction without gas or rare metals has weaker ships (vigour), whoever flies them for it. The other mix of arms (habit) is for new ships
  fight(w, my, x, setup) { for (const l of setup.sides) for (const q of l) { const f = w.ships[q.id]?.own, s = my.need[f] && short(w, my, f); if (s && q.ship) q.ship = { ...q.ship, level: (q.ship.level || 1) * vigour(s) }; } },
  view(w, my) { const at = mine(w)?.at, own = w.places[at]?.own, ok = own && my.need[own] && welcome(w, at); return { goods: ok ? GOODS.map((g) => ({ id: g, name: NAMES[g], price: price(w, my, at, g) * 1000, usual: BASE[g] * 1000, stock: has(w, at, g) })) : null, contact: ok ? my.friends.includes(at) : null, news: Object.fromEntries(Object.entries(my.news).map(([p, n]) => [p, { age: w.day - n.day, how: n.how, price: Object.fromEntries(Object.entries(n.p).map(([g, v]) => [g, v * 1000])) }])) }; },
};
// an old save has an empty part: start it at the first step or act. Until then nobody gets an answer
const awake = (w, my, x) => { if (!my.fs) Object.assign(my, ECO.start(w, x)); }, wake = (f) => (w, my, x, o) => { awake(w, my, x); return f(w, my, x, o); }, each = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
export default { ...ECO, step: wake(ECO.step), fight: wake(ECO.fight), on: each(ECO.on, wake), acts: each(ECO.acts, wake), asks: each(ECO.asks, (f) => (w, my, q) => (my.fs ? f(w, my, q || {}) : null)), view: (w, my) => (my.fs ? ECO.view(w, my) : { goods: null, contact: null, news: {} }) };
