// The economy in the one world (contract: docs/tasks/westerlund-world.md). It takes the place of game-trade.js and keeps its id, trade. Plain data only: goods lie in the stores of the places, credits in w.money, loads in the holds of real ships.
// The war digs and spends ore, ice, plate, parts, supplies, fuel and nevenite. This part adds rare metals, gas, food, electronics and salvage, the price of everything, the trade between the factions, and what a faction lacks. Laws and numbers: eco.js, eco-data.js.
//   acts: buy { good, kg }, sell { good, kg }, contact { }: somebody at this place writes to you about its prices
//         ship { ship }: sells a ship that the player took and that flies (in a port), or a wreck: in a port, or where it lies, quickly and for less
//   asks: ship { ship } { credits, pieces, to, days, spot, whole } or { no }: pieces: what its modules bring one by one
//         price { at, good } cr for 1 kg · quote { at, good, kg } cr, kg > 0: buy there · need { f, good } kg a day · short { f } { gas, arms, food } 0 to 1 · sail { f } the share of its ships that can leave home. Each one that sails has its full strength · worth { f, place } cr a day: what the place would give to f, so the war can choose its goals
//         traffic { at } the loads that are there or leave from there · known { at, good } { price, day, age, how } or null: what the player has heard
//         lot { at, good } kg that this port still deals today
//   hears: dealt { at, good, kg }: another trader sold (kg > 0) or bought there, at the price of quote · want { own, place, goods: { good: kg } }: a faction saves for a great work. goods: what shall lie in the store of that place. {} ends it, and so does the loss of the place. The place is its own or that of an ally, never its seat. Only what is over KEEP of its own stock goes there, in convoys that can be seen and robbed
//         saved { f } { place, missing: { good: kg }, share } or null
//   says: dry { place, good }: a source has ended · vein { place, good }: a new one was found somewhere else · convoy { ship, from, to, good, kg, credits } · hungry { own } · dark { own }
import { goodsCost } from './backgrounds.js';
import { phi, PHI, H, back, sail } from './eco.js';
import { BASE, NAMES, PLACES, FACTION, PAYS, RECIPE, CORE, STUDY, SPARE, LOAD, BERTH, HOMEPOWER, EAT, HEAT, MARKET, NEW, OLD, shipGoods, gasFor } from './eco-data.js';
import { SITES, HULLS, STYLE, COST } from './intel-data.js';
import { HABITS } from './doctrine.js';
import { STRENGTH } from './strength.js';
import { rel } from './game-core.js';
import { welcome, room, TANK, FIRST } from './game-me.js';
import { stow } from './space.js';
import { cls, way } from './game-map.js';
import { tank } from './join-supply.js';
import { shipPrice } from './eco-ship.js';
import { guess } from './join-salvage.js';
import { hexAt } from './game-hex.js';
import { harbour } from './join-rescue.js';
import { Market } from './salvage.js';
import { STOCK, pass } from './game-gates.js';
import { initFood, stepFood, onFoodArrive, onFoodShipLost, onFoodShipTaken, onPlaceDestroyed, foodReserve, foodSpotMult, foodSaleMult, inboundFood, placeFoodInfo } from './war-supply.js';
export const GOODS = [...OLD, ...NEW];
export const URGENT = 8; // sample: days of food, gas or farm supplies in store under which convoys bring that first
export const CONVOY = { each: 3, kg: 1.2e7, plate: 4e6, hop: 2, fuel: .01, days: 40 };   // sample: convoys of each faction, load, plate for a new one, days and kg of fuel for each kg and hop, days until a lost one is replaced
export const GREAT = { each: 2, all: 12, kg: 3e7, keep: .6, days: 400, more: .5, slow: .02, least: 2e4 }; // sample: a great work. Convoys for it, and of all factions together, load, share of the wanted stock that stays at home, days in which it wants to be ready, how much its daily need may grow, how fast its prices follow, the smallest load (kg, or the last rest)
const LINE = 1e-6;
const LOT = 2, CREDIT = { rich: 1.25, poor: .75, share: .015, step: .05, wait: 60, fade: .005 };  // sample. LOT: days of its need that a faction buys from the player, and sells, in one day. CREDIT: each day a purse above 1.25 times the first one lends 1.5% of what is over it to those below .75 that it trades with, and nobody gets more than step of its first purse in a day: and a credit moves no price on its day: it counts for the prices by fade of the rest each day. Who is poor for more than 60 days gets it from the Shipping Union, which keeps the money of all and asks for no flag (the choice of the builder): else a faction whose enemies are the rich ones stays poor for years. Without it the money ends with two factions, and the others can buy nothing for years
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
  const at = Object.keys(w.places).filter((p) => w.places[p].system === y && w.places[p].kind !== 'gate' && w.places[p].own !== 'free' && !w.places[p].tags.includes('state:hidden')), out = [], B = Object.values(w.systems[y].bodies || {}), lot = B.length ? clip(sum(B, (b) => b.metal + b.ice) / B.length / 3.6, .15, 2.5) : 1; // 3.6: a system like Westerlund
  for (const p of at) { const P = w.places[p], row = P.site != null && PLACES.find((q) => q[0] === SITES[P.site]?.[0]); for (const [g, rate, days, how] of row ? row.slice(2) : P.gives || []) if (NEW.includes(g) && (how === 'farm' || g === 'salvage' || !B.length)) out.push({ p, g, rate, left: days ? rate * days : null, ...(how === 'farm' && { farm: true }) }); else if (g === 'food' && P.own && fits(body(w, p), g) === 0) out.push({ p, g, rate: Math.round(rate * DOME), left: null, dome: true }); }
  if (B.length) for (const g in SUM) { let l = at.map((p) => [p, fits(body(w, p), g)]).filter((q) => q[1] > 0), poor = 1; if (!l.length) { if (g !== 'gas') continue; /* no gas giant: some of it is in old ice */ l = at.map((p) => [p, body(w, p)?.ice || 0]).filter((q) => q[1] > 0); poor = .4; } const same = (p) => at.filter((q) => w.places[q].body === w.places[p].body).length; l = l.map(([p, k]) => [p, k / same(p)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5); const all = sum(l, (q) => q[1]); for (const [p, k] of l) { const rate = Math.round(SUM[g].rate * (g === 'rare' ? lot : Math.max(LEAST, lot * poor)) * k / all), days = g === 'rare' ? 260 + Math.round(200 * x.r()) : 0; if (rate > 0) out.push({ p, g, rate, left: days ? rate * days : null }); } }
  return out;
}

// ---------- need: from people, reactors, ships, slips and workshops. Never from a stock or a purse, so nobody moves it with a deal
function count(w, my) {
  for (const f of my.fs) {
    const F = FACTION[f], S = STYLE[f], o = Object.fromEntries(GOODS.map((g) => [g, 0])), mine = Object.values(w.ships).filter((s) => s.own === f && s.state !== 'wreck' && HULLS[s.hull]), mass = sum(mine, (s) => HULLS[s.hull].tonnes * 1000), all = S.sizes.reduce((a, q, i) => a + q * COST.build[i], 0);
    const fly = sum(mine, (s) => HEAT[HULLS[s.hull].cls] * (HULLS[s.hull].cls === 3 && s.at != null && s.at === my.home[f] ? BERTH : 1)) * LOAD; (my.fly ??= {})[f] = gasFor(fly); // the ships' part of the gas
    S.sizes.forEach((q, c) => { const G = cost(f, c), day = S.slips * .7 * q / all * S.fast; for (const g in G) o[g] += G[g] * day; }); o.electronics += mass * SPARE; o.food = F.people * EAT; o.gas = gasFor(fly + F.people * HOMEPOWER + F.shops / 1e5); o.rare += F.shops * RECIPE.electronics.in.rare; o.parts += F.shops * RECIPE.electronics.in.parts; o.supplies += sum(my.src, (q) => (q.farm && w.places[q.p]?.own === f ? q.rate * RECIPE.food.in.supplies : 0)); o.salvage = F.labs; o.ore = o.ice = 1e6;
    my.need[f] = Object.fromEntries(GOODS.map((g) => [g, Math.round(o[g] * 1000) / 1000]));
  }
}

const has = (w, p, g) => w.places[p].store[g] || 0;
const on = (my) => my.fs.filter((f) => my.home[f]); // factions that hold a seat. Without one a faction has no store, so it makes, eats and trades nothing
// the seat is the capital. When it is lost, the place with the most plate takes over, until the faction has a capital again
function seats(w, my, x) { my.cap ??= {}; for (const f of my.fs) if (!my.cap[f] && w.places[my.home[f]]?.own === f && w.places[my.home[f]].kind === 'capital') my.cap[f] = my.home[f]; for (const f of my.fs) { const own = (p) => w.places[p]?.own === f, wh = x?.ask?.('war', 'home', { f }), H = my.home[f]; my.home[f] = wh && own(wh) ? wh : own(my.cap[f]) ? my.cap[f] : own(H) && w.places[H].kind === 'capital' ? H : seat(w, f) || (own(H) && my.save?.[f]?.p !== H ? H : null) || Object.keys(w.places).filter((p) => own(p) && w.places[p].kind !== 'gate').sort((a, b) => (my.save?.[f]?.p === a) - (my.save?.[f]?.p === b) || has(w, b, 'plate') - has(w, a, 'plate') || (a < b ? -1 : 1))[0] || null; } }
// ---------- price. All places of one owner are one market: goods move between them for nothing, so two prices would be a money pump. x: stock / wanted, with what is on its way. m: purse / first purse
const want = (w, my, p, g) => { const f = w.places[p].own; return Math.max(MARKET.floor / BASE[g], ((my.need[f]?.[g] || 0) + (my.more?.[f]?.[g] || 0)) * MARKET.days); };
const stock = (w, my, p, g) => { const f = w.places[p].own; let n = 0; for (const q in w.places) if (w.places[q].own === f && (my.save?.[f]?.p !== q || my.home[f] === q)) n += w.places[q].store[g] || 0; for (const q of my.way) if (!q.great && w.places[q.to].own === f && w.ships[q.s]) n += w.ships[q.s].hold[g] || 0; if (g === 'food') n += inboundFood(w, my, f); return n; }, base = (f, g) => BASE[g] * (PAYS[f]?.[g] || 1), purse = (w, my, f) => (w.money[f] || 0) / my.first[f], own4 = (w, my, f) => ((w.money[f] || 0) - (my.aid?.[f] || 0)) / my.first[f]; // own4: the money that moves its prices. Credit counts only slowly (AID), so nobody earns with a deal before and after a payment
// a free port (own 'free', the Administrator): it sells to everybody, dear, and pays badly. Each one is a market of its own, and only its own store moves its price: it has no people, no ships and no friends
export const FREE = { want: 2e4, sell: 1.5, nevenite: 2.2, pays: .5, lot: .5, more: { gas: 400, food: 4e4, electronics: 2e4 } };  // sample. want: cr of a good that its smugglers do not bring (STOCK in game-gates.js, and more: so a ship can fill its stores there). sell, pays: times the price. lot: share of that stock that it deals in one day
const port = (w, p) => w.places[p]?.own === 'free', likes = (g) => STOCK[g] || FREE.more[g] || FREE.want / BASE[g], deep = (w, p, g) => (w.places[p].store[g] || 0) / likes(g), bad = (x) => Math.min(1, phi(x)), BAD = (x) => (x <= 1 ? x : 1 + PHI(x) - PHI(1)), /* it never pays more than half of the usual price, also when it has nothing */ dear = (g) => (g === 'nevenite' ? FREE.nevenite : FREE.sell), market = (w, my, p) => !!my.need[w.places[p]?.own] || port(w, p);
export const PRESS = { k: 6, days: 40 };                                    // sample
const deep4 = (w, my, p, g) => (stock(w, my, p, g) + (my.press?.[key(w.places[p].own, g)] || 0)) / want(w, my, p, g), press = (my, f, g, kg) => { my.press ??= {}; const k = key(f, g), n = (my.press[k] || 0) + kg * (PRESS.k - 1); if (Math.abs(n) < 1e-3) delete my.press[k]; else my.press[k] = Number(n.toPrecision(12)); }, calm = (my) => { for (const k in my.press || {}) { const n = my.press[k] * (1 - 1 / PRESS.days); if (Math.abs(n) < 1) delete my.press[k]; else my.press[k] = Number(n.toPrecision(12)); } };
export const price = (w, my, p, g, rich = own4) => { const f = w.places[p]?.own; if (port(w, p)) return BASE[g] ? BASE[g] * dear(g) * phi(deep(w, p, g)) : null; if (!my.need[f] || !BASE[g]) return null; const v = base(f, g) * phi(rich === purse ? stock(w, my, p, g) / want(w, my, p, g) : deep4(w, my, p, g)) * /* between factions only the real store counts, else a trader who buys here makes others hungry */ clip(Math.sqrt(Math.max(0, rich(w, my, f))), .5, 1.5); return g === 'food' && rich !== purse ? v * foodSpotMult(w, my, p) : v; };
// credits that the owner of p pays (kg > 0: it takes the goods) or gets (kg < 0). null: it cannot pay
// k: a small trader moves a price more than its kg do, because the buyers here have heard what it brings: PRESS.k times. That pressure goes away with the days, always against the trader, so a loop loses
function value(w, my, p, g, kg, k = 1) { const f = w.places[p].own, W = want(w, my, p, g), X = k === 1 ? stock(w, my, p, g) / W : deep4(w, my, p, g), m = k === 1 ? purse(w, my, f) : own4(w, my, f), to = H(m) - base(f, g) * W / k / my.first[f] * (PHI(X + kg * k / W) - PHI(X)); const c = Math.abs(m - back(to)) * my.first[f]; return kg > 0 && c > (w.money[f] || 0) ? null : c; } // for a small trader credit moves no price, but the faction can spend it. Between factions (k = 1) all money counts, else a poor one is outbid and starves
const fee = (x) => clip(MARKET.fee + ((x.ask('leaders', 'favour', { at: 'me' }) ?? 1) - 1) * .3, .02, .15); // 2% where the leaders embrace the player, 3% as a rule, up to 15%
// what a trader pays (kg > 0) or gets (kg < 0), whole credits, never to its favour. null: no deal
export function quote(w, my, p, g, kg) { if (!market(w, my, p) || !BASE[g] || !Number.isFinite(kg)) return null; if (port(w, p)) { const W = likes(g), X = deep(w, p, g), F = kg > 0 ? PHI : BAD, v = BASE[g] * W * Math.abs(F(X - kg / W) - F(X)); return kg > 0 ? Math.ceil(v * dear(g)) : Math.floor(v * FREE.pays); } const v = value(w, my, p, g, -kg, PRESS.k); if (v == null) return null; const m = g === 'food' && kg < 0 ? foodSaleMult(w, my, p, -kg) : 1; const c = kg > 0 ? Math.ceil(v * (1 + my.fee)) : Math.floor(v * m * (1 - my.fee)); return kg < 0 && c > (w.money[w.places[p].own] || 0) ? null : c; }

// ---------- one day
// people whose first capital had a farm, and who hold no farm now, plant a new one where they sit. It is smaller, and it eats supplies like any farm. The Reach, which nobody sells to, has no other food. The source of the old farm stays in the list also when its place is lost, so a save from before this rule has it too. my.bare[f]: the first day without a farm
export const PLANT = { days: 30, part: .6 };                                 // sample
function plant(w, my, x) {
  delete my.farm; my.bare ??= {}; for (const f of on(my)) {
    const old = my.src.find((q) => q.farm && (q.p === my.cap?.[f] || q.p === my.food?.worlds?.[f])); if (!old || my.src.some((q) => q.g === 'food' && !q.wreck && w.places[q.p]?.own === f)) { delete my.bare[f]; continue; }
    my.bare[f] ??= w.day; if (w.day - my.bare[f] < PLANT.days) continue; delete my.bare[f]; my.src.push({ p: my.home[f], g: 'food', rate: Math.round(old.rate * PLANT.part), left: null, farm: true }); count(w, my); x.say('farm.new', { place: my.home[f], own: f });
  }
}
const pace = (w, my, p, g) => { const f = w.places[p].own, H = my.home[f]; if (g === 'food' && p === H && has(w, H, 'food') < want(w, my, H, 'food') * .5) return 1; return clip(1.45 - .45 * stock(w, my, H, g) / want(w, my, H, g), .1, 1); }; // nobody digs for a full store
function dig(w, my, x) {
  for (const q of [...my.src]) { const P = w.places[q.p]; if (!P?.own || !my.need[P.own]) continue; const hp = x.ask('war', 'works', { at: q.p })?.hp ?? 1; let kg = Math.min(q.left ?? Infinity, q.rate * hp * pace(w, my, q.p, q.g)); if (q.farm) { const s = RECIPE.food.in.supplies; kg = Math.min(kg, has(w, q.p, 'supplies') / s); if (kg <= LINE || !x.use(q.p, 'supplies', kg * s, 'farm')) continue; } if (!(kg > LINE)) continue; x.make(q.p, q.g, kg, q.wreck ? 'wreck' : 'source'); if (q.left != null) { q.left -= kg; if (q.left < 1) { my.src.splice(my.src.indexOf(q), 1); if (!q.wreck) { x.say('dry', { place: q.p, good: q.g }); my.seek.push({ g: q.g, rate: q.rate, from: q.p, due: w.day + 20 + Math.floor(70 * x.r()) }); } } } }
  // a region that ran dry: the ships of all look for the next vein, and it lies somewhere else. So who needs it must move there or fight for it
  for (const q of my.seek.filter((k) => k.due <= w.day)) { const all = Object.keys(w.places).filter((p) => w.places[p].kind !== 'gate' && w.places[p].own !== 'free' && w.places[p].site != null && w.places[p].rock && (fits(body(w, p), q.g) > 0 || !body(w, p))), other = all.filter((p) => p !== q.from && !my.src.some((k) => k.p === p && k.g === q.g)), l = (other.length ? other : all /* every good place is in use: the old ground, deeper */).flatMap((p) => (w.places[p].own ? [p] : [p, p, p])); if (!l.length) { q.due = w.day + 30; continue; } my.seek.splice(my.seek.indexOf(q), 1); const p = l[Math.floor(x.r() * l.length)], rate = Math.round(q.rate * (.8 + .4 * x.r())); my.src.push({ p, g: q.g, rate, left: rate * Math.round(300 + 400 * x.r()) }); x.say('vein', { place: p, good: q.g }); }
  // the rocks of the war end too: say it one time
  if (w.day % 10 === 0) for (const p in w.places) for (const g of ['ore', 'ice', 'nevenite']) { const k = key(p, g), left = w.places[p].rock?.[g]; if (left == null || my.dry[k] || !my.rock[k]) continue; if (left < my.rock[k] * .01) { my.dry[k] = 1; x.say('dry', { place: p, good: g }); } }
  for (const f of on(my)) { const H = my.home[f]; for (const g in CORE) { const kg = my.core[f][g] * pace(w, my, H, g); if (kg > LINE) x.make(H, g, kg, 'capital'); } }
}
function smuggle(w, x) { for (const p in w.places) if (port(w, p)) for (const g in FREE.more) { const n = FREE.more[g] - has(w, p, g); if (n > 0) x.make(p, g, n * .2, 'smugglers'); } }
function live(w, my, x) {
  for (const f of on(my)) {
    const H = my.home[f], n = my.need[f], S = my.state[f], F = FACTION[f], eat = (g, kg) => { const q = Math.min(kg, has(w, H, g)); if (q > LINE) x.use(H, g, q, 'use'); return kg > LINE ? clip(q / kg, 0, 1) : 1; }, slow = (a, b, k) => Math.round((a + (b - a) * k) * 1e6) / 1e6, was = { ...S };
    const R = RECIPE.electronics.in, kg = Math.min(F.shops * S.fed * (.3 + .7 * S.lit), has(w, H, 'rare') / R.rare, has(w, H, 'parts') / R.parts, Math.max(0, want(w, my, H, 'electronics') * 3 - has(w, H, 'electronics'))); if (kg > LINE && x.use(H, 'rare', kg * R.rare, 'workshop') && x.use(H, 'parts', kg * R.parts, 'workshop')) x.make(H, 'electronics', kg, 'workshop');
    S.fed = slow(S.fed, eat('food', n.food), .15); S.lit = slow(S.lit, eat('gas', n.gas - (my.fly?.[f] || 0) * (1 - sail(S.lit, 1)) /* a ship that has no gas to sail with lies in port and burns none */), .1); S.spare = slow(S.spare, eat('electronics', n.electronics * .5), .1); /* what ships and yards take: half of the count, because the yards of the war do not ask for it */ if (!w.sys.research) S.study = Math.round((S.study + F.labs * eat('salvage', F.labs)) * 1000) / 1000; /* the laboratories of research.js eat it themselves */ if (S.fed < .5 && was.fed >= .5) x.say('hungry', { own: f }); if (S.lit < .5 && was.lit >= .5) x.say('dark', { own: f });
  }
  // places beside the capital send what they have too much of, as the war does with plate (never food: food flies on real ships)
  if (w.day % 4 === 0) for (const p in w.places) { const P = w.places[p], H = my.home[P.own]; if (!H || p === H || my.save?.[P.own]?.p === p || blocked(w, my, x, H, P.own)) continue; for (const g of NEW) { if (g === 'food') continue; const kg = has(w, p, g) - want(w, my, p, g) * .02; if (kg > 1) x.move(p, H, g, kg); } }
}
const blocked = (w, my, x, p, f) => !!x.ask('war', 'siege', { at: p }) || (x.ask('war', 'fleets', { at: p }) || []).some((m) => m.f === 'xft' || rel(w, m.f, f) === 'war');
const jumps = (w, my, x, a, b) => (my.hops[`${a}|${b}`] ??= Math.max(1, Math.ceil((x.ask('map', 'days', { from: a, to: b }) ?? 4) / 2)));

// the gates on the way (the far side of each) and what they take. A gate costs no fuel (the Administrator), but who holds it may ask for a toll. null: an enemy holds one, so no goods go there
const GATE_CACHE = new WeakMap();
function gateSeq(w, a, b) {
  const A = w.places[a].system, B = w.places[b].system;
  if (A === B) return [];
  let sig = '';
  for (const p in w.places) { const P = w.places[p]; if (P.link) sig += `${p}:${P.link};`; }
  let c = GATE_CACHE.get(w);
  if (!c || c.sig !== sig) { c = { sig, map: new Map() }; GATE_CACHE.set(w, c); }
  const k = `${a}|${b}`;
  if (c.map.has(k)) return c.map.get(k);
  const l = way(w, { hull: Object.keys(HULLS).find((h) => HULLS[h].cls === 1), at: a, wear: 0, hold: {}, state: 'fit' }, b).gates || null;
  c.map.set(k, l);
  return l;
}
function doors(w, my, x, a, b, who, memo = null) {
  const A = w.places[a].system, B = w.places[b].system; if (A === B) return { n: 0, pay: [], sum: 0 };
  const ask = ([g, h]) => {
    const mk = memo ? `${g}|${h}|${who}` : null;
    if (mk && memo.has(mk)) return memo.get(mk);
    const q = pass(w, x, g, h, who);
    const res = q.ok ? [q.by && q.by !== who && w.money[q.by] != null ? Math.round(q.toll || 0) : 0, q.by] : null;
    if (mk) memo.set(mk, res);
    return res;
  };
  const near = Object.keys(w.places).filter((g) => w.places[g].system === A && w.places[g].link && w.places[w.places[g].link]?.system === B).map((g) => ask([g, w.places[g].link])).filter(Boolean).sort((p, q) => p[0] - q[0]); if (near.length) return { n: 1, pay: near[0][0] ? [[near[0][1], near[0][0]]] : [], sum: near[0][0] }; // the cheapest gate that is open
  const l = gateSeq(w, a, b); if (!l?.length) return null; const q = l.map(ask); return q.every(Boolean) ? { n: l.length, pay: q.filter((k) => k[0]).map(([c, by]) => [by, c]), sum: sum(q, (k) => k[0]) } : null;
}
const tolls = (x, f, D) => { for (const [by, c] of D.pay) x.pay(f, by, c, 'gate toll'); };

// ---------- trade between the factions. A convoy takes a quarter of what evens two stores out, and flies there for real
function trade(w, my, x) {
  const fs = on(my);
  const free = Object.fromEntries(fs.map((f) => [f, my.convoys[f].filter((s) => w.ships[s]?.at === my.home[f] && w.ships[s].state === 'fit' && w.ships[s].own === f && !my.way.some((q) => q.s === s))])), shut = Object.fromEntries(fs.map((f) => [f, blocked(w, my, x, my.home[f], f)])), l = [], few = (b, g) => stock(w, my, my.home[b], g) < my.need[b][g] * URGENT,
    // who is cold to a faction sells it nothing, but does not let it starve: food and gas, when it has less than URGENT days of them, and for all that they are worth to the hungry one. An enemy sells nothing
    mercy = (a, b, g) => a !== b && (g === 'food' || g === 'gas') && rel(w, a, b) === 'cold' && few(b, g);
  const doorMemo = new Map(), passMemo = new Map();
  const getDoors = (a, b) => { const k = `${a}|${b}`; if (doorMemo.has(k)) return doorMemo.get(k); const d = doors(w, my, x, my.home[a], my.home[b], a, passMemo); doorMemo.set(k, d); return d; };
  for (const g of GOODS) { if (g === 'ore' || g === 'ice') continue; const bid = Object.fromEntries(fs.map((f) => [f, price(w, my, my.home[f], g, purse)])); for (const a of fs) { if (!free[a].length || shut[a] || has(w, my.home[a], g) < want(w, my, my.home[a], g) * .3) continue; for (const b of fs) { if (shut[b] || !deals(w, a, b) && !mercy(a, b, g) || (purse(w, my, b) < .25 && g !== 'food' && g !== 'gas')) continue; /* the poor buy only what they live on */ const n = jumps(w, my, x, my.home[a], my.home[b]), D = getDoors(a, b); if (!D) continue; const win = bid[b] - bid[a] - (n - D.n) * 8e-4; if (win > bid[a] * .1) l.push([win * Math.min(CONVOY.kg, want(w, my, my.home[b], g) * .3) - D.sum, a, b, g, n, D]); } } }
  // what people live on goes first, before what pays best: food, gas, and the supplies of a farm, for who has less than URGENT days of it
  const farms = new Set(my.src.filter((q) => q.farm && my.home[w.places[q.p]?.own] === q.p).map((q) => w.places[q.p].own)), urgent = Object.fromEntries(fs.map((b) => [b, ['food', 'gas', 'supplies'].filter((g) => (g !== 'supplies' || farms.has(b)) && few(b, g))])), first = (q) => +urgent[q[2]].includes(q[3]);
  l.sort((p, q) => first(q) - first(p) || q[0] - p[0] || (p[1] + p[2] + p[3] < q[1] + q[2] + q[3] ? -1 : 1)); const done = new Set();
  for (const [, a, b, g, n, D] of l) { if (!free[a].length || done.has(b + g)) continue; const A = my.home[a], B = my.home[b]; let kg = Math.min(CONVOY.kg, room(w.ships[free[a][0]], g), (has(w, A, g) - want(w, my, A, g) * .2) * .5, Math.max(want(w, my, B, g) * 1.1 - stock(w, my, B, g), 0) * .4 + my.need[b][g] * n); for (let i = 0; i < 5 && kg > 1; i++, kg /= 2) { const pay = value(w, my, B, g, kg), get = value(w, my, A, g, -kg), way = kg * (n - D.n) * 8e-4 + D.sum; if (pay == null || get == null || pay < get + way) continue; const c = deals(w, a, b) ? Math.round((pay + get + way) / 2) : Math.floor(pay); if (c < 1 || (w.money[b] || 0) < c) continue; const s = free[a][0], fuel = kg * CONVOY.fuel * (n - D.n); if (has(w, A, 'fuel') < fuel + (g === 'fuel' ? kg : 0)) break; if (!x.pay(b, a, c, 'goods')) break; tolls(x, a, D); if (fuel > LINE) x.use(A, 'fuel', fuel, 'convoy'); x.move(A, s, g, kg); free[a].shift(); my.way.push({ s, from: A, to: B, g, home: false }); x.say('convoy', { ship: s, from: A, to: B, good: g, kg, credits: c }); x.go(s, B, Math.max(1, n * CONVOY.hop)); done.add(b + g); break; } }
}
function convoys(w, my, x) { for (const f of on(my)) { const H = my.home[f], l = my.convoys[f] = my.convoys[f].filter((s) => w.ships[s] && w.ships[s].state !== 'wreck' && w.ships[s].own === f); if (l.length < CONVOY.each && w.day >= my.next[f] && x.use(H, 'plate', CONVOY.plate, 'convoy')) { l.push(build(w, x, f, H)); my.next[f] = w.day + CONVOY.days; }
  for (const s of l) { const S = w.ships[s]; if (S.at && S.at !== H && w.places[S.at] && !my.way.some((q) => q.s === s)) x.go(s, H, Math.max(1, jumps(w, my, x, S.at, H) * CONVOY.hop)); else if (S.at === H && !my.way.some((q) => q.s === s)) { for (const g of Object.keys(S.hold)) x.move(s, H, g, S.hold[g]); /* what nobody took at the other end comes home */ if (S.wear > 0) x.mend(s, .05); } } } }
// ---------- a great work: what is missing at its place, slowly wanted, and carried there
const site = (w, f, p) => { const own = w.places[p]?.own; return !!own && (own === f || rel(w, f, own) === 'ally'); }; // its own place, or that of an ally
const missing = (w, my, f) => { const S = my.save?.[f], o = {}; if (!S || !site(w, f, S.p)) return o; for (const g in S.goods) { const n = S.goods[g] - has(w, S.p, g) - sum(my.way.filter((q) => q.great && q.to === S.p && q.g === g && w.ships[q.s]), (q) => w.ships[q.s].hold[g] || 0); if (n > 1) o[g] = n; } return o; };
const drop = (w, my) => { for (const f in my.save || {}) if (!site(w, f, my.save[f].p)) delete my.save[f]; }; // the work is lost or taken: nobody saves for it any more
function great(w, my, x) {
  my.more ??= {}; my.save ??= {}; my.big ??= {}; my.way = my.way.filter((q) => w.ships[q.s]); for (const f of my.fs) { const m = missing(w, my, f), M = my.more[f] ??= {}; for (const g of new Set([...Object.keys(M), ...Object.keys(m)])) { const to = Math.min((m[g] || 0) / GREAT.days, my.need[f][g] * GREAT.more + MARKET.floor / BASE[g] / MARKET.days), n = (M[g] || 0) + (to - (M[g] || 0)) * GREAT.slow; if (n < LINE && !to) delete M[g]; else M[g] = Number(n.toPrecision(6)); } }
  for (const f of on(my)) { const S = my.save[f], H = my.home[f], l = my.big[f] = (my.big[f] || []).filter((s) => w.ships[s] && w.ships[s].state !== 'wreck' && w.ships[s].own === f); for (const s of l) { const q = w.ships[s]; if (my.way.some((k) => k.s === s)) continue; if (q.at && q.at !== H) x.go(s, H, Math.max(1, jumps(w, my, x, q.at, H) * CONVOY.hop)); else if (q.at === H) { for (const g of Object.keys(q.hold)) x.move(s, H, g, q.hold[g]); if (!S) { x.scrap(s); x.make(H, 'plate', CONVOY.plate * .5, 'a convoy is cut up'); } else if (q.wear > 0) x.mend(s, .05); } }
    if (!S || !site(w, f, S.p) || S.p === H || blocked(w, my, x, H, f)) continue; const m = missing(w, my, f); if (!Object.keys(m).length) continue; if (l.length < GREAT.each && sum(Object.values(my.big), (b) => b.length) < GREAT.all && w.day >= (S.next || 0) && has(w, H, 'plate') > want(w, my, H, 'plate') * GREAT.keep + CONVOY.plate && x.use(H, 'plate', CONVOY.plate, 'convoy')) { const s = build(w, x, f, H, ['job:great']); if (s) l.push(s); S.next = w.day + CONVOY.days; }
    for (const s of l) { if (w.ships[s]?.at !== H || w.ships[s].wear > .5 || my.way.some((k) => k.s === s)) continue; const load = Object.keys(m).map((g) => [g, Math.min(GREAT.kg, m[g], has(w, H, g) - want(w, my, H, g) * GREAT.keep)]).filter(([g, kg]) => kg >= Math.min(m[g], GREAT.least / Math.max(1, BASE[g] / BASE.plate))).sort((a, b) => b[1] / S.goods[b[0]] - a[1] / S.goods[a[0]] || (a[0] < b[0] ? -1 : 1))[0]; if (!load) break; const [g, kg] = load, n = jumps(w, my, x, H, S.p), D = doors(w, my, x, H, S.p, f), fuel = D && kg * CONVOY.fuel * (n - D.n); if (!D || (w.money[f] || 0) < D.sum) break; if (has(w, H, 'fuel') < fuel + (g === 'fuel' ? kg : 0)) break; tolls(x, f, D); if (fuel > LINE) x.use(H, 'fuel', fuel, 'convoy'); x.move(H, s, g, kg); m[g] -= kg; if (m[g] <= 1) delete m[g]; my.way.push({ s, from: H, to: S.p, g, great: true }); x.say('convoy', { ship: s, from: H, to: S.p, good: g, kg, credits: 0 }); x.go(s, S.p, Math.max(1, n * CONVOY.hop)); } }
}
// who has much money lends to who has little: the sum stays
function credit(w, my, x) {
  my.aid ??= {}; for (const f of my.fs) { const n = Math.min(w.money[f] || 0, (my.aid[f] || 0) * (1 - CREDIT.fade)); if (n >= 1) my.aid[f] = Math.round(n); else delete my.aid[f]; }
  for (const f of on(my)) { const S = my.state[f], m = purse(w, my, f); S.poor = m < .25 ? Math.min(CREDIT.wait * 2, (S.poor || 0) + 1) : Math.max(0, (S.poor || 0) - 1); if (S.poor > CREDIT.wait) S.help = 1; else if (m >= .5) delete S.help; } // help: also an enemy lends, until half of the first purse is there. Else the credit stops on the first good day
  const l = on(my), poor = l.map((f) => [f, Math.min(CREDIT.step, CREDIT.poor - purse(w, my, f)) * my.first[f]]).filter((q) => q[1] > 0).sort((a, b) => b[1] / my.first[b[0]] - a[1] / my.first[a[0]] || (a[0] < b[0] ? -1 : 1)), pot = Object.fromEntries(l.map((f) => [f, Math.max(0, purse(w, my, f) - CREDIT.rich) * my.first[f] * CREDIT.share]));
  for (const [b, need] of poor) { const from = l.filter((a) => pot[a] >= 1 && a !== 'mma' && b !== 'mma' && (deals(w, a, b) || my.state[b].help)), all = sum(from, (a) => pot[a]), k = Math.min(1, need / (all || 1)); for (const a of from) { const c = Math.floor(pot[a] * k); if (c > 0 && x.pay(a, b, c, 'credit')) { pot[a] -= c; my.aid[b] = (my.aid[b] || 0) + c; } } }
}
const build = (w, x, f, at, more = []) => x.ship({ hull: Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === 1).sort()[0], own: f, at, crew: 12, name: 'Convoy', tags: ['role:trader', 'can:carry', ...more] });

// ---------- what the player has heard. A letter needs the days of its way
const sheet = (w, my, p) => Object.fromEntries(GOODS.map((g) => [g, Number(price(w, my, p, g).toPrecision(5))]));
const foodSnap = (w, my, p) => {
  const P = w.places[p];
  if (!P?.own || !my.need[P.own] || P.kind === 'gate') return null;
  const pf = placeFoodInfo(w, my, p);
  if (!pf) return null;
  return { name: P.name, own: P.own, days: pf.days, hungry: pf.hungry, emptyDays: pf.emptyDays, refugees: pf.refugees, selfGrow: pf.selfGrow, spotMult: Number(foodSpotMult(w, my, p).toFixed(2)) };
};
function hear(w, my, x) {
  const at = w.me.at, here = market(w, my, at) && welcome(w, at); if (here) my.news[at] = { day: w.day, how: 'visit', p: sheet(w, my, at), f: foodSnap(w, my, at) };
  for (const p of my.friends) { const P = w.places[p]; if (P?.own && my.need[P.own] && welcome(w, p) && !blocked(w, my, x, p, P.own) && w.day % 3 === 0) my.mail.push({ p, day: w.day, due: w.day + Math.max(1, (w.places[at] && w.places[at].site != null && P.site != null ? jumps(w, my, x, p, at) : 2) * 2), l: sheet(w, my, p), f: foodSnap(w, my, p) }); } if (my.mail.length > 60) my.mail.splice(0, my.mail.length - 60);
  for (const m of my.mail.filter((q) => q.due <= w.day)) if (!(my.news[m.p]?.day >= m.day)) my.news[m.p] = { day: m.day, how: 'contact', p: m.l, f: m.f ?? null }; my.mail = my.mail.filter((q) => q.due > w.day);
}
export const short = (w, my, f) => { const S = my.home[f] && my.state[f], few = (g) => clip(1 - stock(w, my, my.home[f], g) / (my.need[f][g] * 8 + LINE), 0, 1); return S ? { gas: clip((1 - S.lit) * 1.2, 0, 1), arms: Math.max(few('electronics'), few('rare') * .6), food: 1 - S.fed } : null; };
const mine = (w) => w.ships[w.me.ship], no = (why) => ({ ok: false, why });
// kg that this market still deals with small traders today
export const lot = (w, my, at, g) => { if (!market(w, my, at) || !BASE[g]) return 0; const o = w.places[at].own, free = own4free(o), done = my.lot.day === w.day ? my.lot.kg[key(free ? at : o, g)] || 0 : 0; return Math.max(0, (free ? likes(g) * FREE.lot : Math.max(20, my.need[o][g] * LOT, MARKET.floor / BASE[g])) - done); }, own4free = (o) => o === 'free';
function deal(w, my, x, good, kg, sign) {
  const s = mine(w), at = s?.at, own = w.places[at]?.own; if (w.sys.me?.meet) return FIRST; /* somebody is in front of the ship */ if (!own || !BASE[good] || !market(w, my, at)) return no(sign > 0 ? 'Nobody sells here.' : 'Nobody buys here.'); if (x.ask('war', 'siege', { at })) return no('This port is under siege.'); if (!welcome(w, at)) return no('They do not trade with you.'); if (!Number.isFinite(kg) || !(kg > 0)) return no('How much?');
  if (my.lot.day !== w.day) my.lot = { day: w.day, kg: {}, liked: {} }; const free4 = port(w, at), k = key(free4 ? at : own, good), rest = lot(w, my, at, good); if (rest < 1) return no('They have dealt enough of it today.');
  const nev = good === 'nevenite', free = sign > 0 ? Math.max(0, nev ? TANK[cls(s)] - (s.hold.nevenite || 0) : room(s, good)) : (s.hold[good] || 0) - (w.sys.supply ? tank(w, w.me.ship)[good] || 0 : 0); /* a sale leaves the stores of the ship */
  const keepFood = sign > 0 && good === 'food' && !free4 ? foodReserve(w, my, at, x) : 0;
  if (sign > 0 && good === 'food' && !free4 && keepFood > 0 && has(w, at, 'food') <= keepFood) return no('They will not sell the food they live on.');
  const all = sign > 0 ? Math.max(0, has(w, at, good) - keepFood) * .5 : Infinity; const hot = sign < 0 ? Object.entries(x.ask('pirates', 'hot', { ship: w.me.ship, good })?.owners || {}).reduce((n, [f, k]) => n + (my.need[f] ? k : 0), 0) : 0, clean = Math.max(0, free - hot); if (sign < 0 && free >= 1 && clean < 1) return no('This cargo is stolen, and the port asks for papers. Use "Stolen cargo" on the Law page: give it back, sell it to a fence, or try the open market.'); if (free < 1) return no(sign > 0 ? 'Your ship is full.' : s.hold[good] > 0 ? 'Your ship needs what is left in its tanks.' : 'You have none.'); if (all < 1) return no('They have none to sell.');
  kg = Math.floor(Math.min(kg, sign < 0 ? clean : free, all, rest)); const can = (n) => { const c = quote(w, my, at, good, sign * n); return c != null && (sign > 0 ? goodsCost(w, c) <= (w.money.me || 0) : c <= (w.money[own] || 0)); }; if (!can(kg)) { let a = 0, b = kg; for (let i = 0; i < 40 && b - a > 1; i++) { const m = Math.floor((a + b) / 2); if (can(m)) a = m; else b = m; } kg = a; } if (kg < 1) return no(sign > 0 ? 'You have no money for it.' : 'They have no money now.');
  const c = quote(w, my, at, good, sign * kg), due = sign > 0 ? goodsCost(w, c) : c; if (sign < 0 && Math.abs(c) < 1) return no((w.money[own] || 0) < 1 ? 'They have no money now.' : 'It is worth less than one credit.'); my.lot.kg[k] = (my.lot.kg[k] || 0) + kg; if (sign > 0) { if (!x.pay('me', own, due, 'goods')) return no('You have no money for it.'); x.move(at, w.me.ship, good, kg); } else { if (!x.pay(own, 'me', c, 'goods')) return no('They have no money now.'); x.move(w.me.ship, at, good, kg); const like = free4 ? 0 : Math.min(1 - (my.lot.liked[own] || 0), c / 20000); if (like > 0) { my.lot.liked[own] = (my.lot.liked[own] || 0) + like; x.stand('me', own, like, 'trade'); } /* at most 1 for each day, else friends could be bought with one load */ } if (!free4) press(my, own, good, -sign * kg); x.say('trade', { who: 'me', at, good, kg, credits: -sign * due }); my.news[at] = { day: w.day, how: 'visit', p: sheet(w, my, at) }; return { ok: true, kg, credits: -sign * due };
}

// ---------- a used ship: one that the player took, or a wreck. rec: its ledger, or what everybody can see of it
const market4 = (sold) => Object.assign(new Market(), { sold: sold || {} }), old = (w, my, k) => market4(my.used).old(k, w.day);
function used(w, my, x, id) {
  const S = w.ships[id], M = mine(w), flies = S?.state === 'fit'; if (!M || M.at == null || w.sys.me?.trip) return no('You are not in a port, and not at a wreck.'); if (!S || S.at == null || id === w.me.ship || !(flies && S.own === 'me' || S.state === 'wreck' && (S.own === 'me' || S.own !== 'xft')) || hexAt(w, id) !== hexAt(w, w.me.ship)) return no('This ship is not here, or it is not yours to sell.'); if (S.own === 'xft' || HULLS[S.hull]?.fleet === 'xft') return no('Nobody buys a dead Xenoform.');
  if (S.tags?.includes('loan') || x.ask('rescue', 'lent', { ship: id })) return no('This ship is on loan. It is not yours.'); if (flies && !HULLS[S.hull]) return no('Sell a ship of your own yard at a yard.'); if (S.hold.modules > 0) return no('First take the saved modules out of it.');
  const spot = !w.places[M.at]?.own || !welcome(w, M.at) || w.places[M.at].kind === 'gate'; if (flies && spot) return no('A ship that flies is sold in a port.'); const to = spot ? harbour(w, M.at, (p) => welcome(w, p) && w.places[p].own !== 'me') : M.at, f = w.places[to]?.own; if (!f || f === 'me' || w.money[f] == null) return no('Nobody here buys a ship.');
  if (flies && HULLS[S.hull].cls === 3 && x.ask('war', 'berth', { f }) === false) return no('They have a Sovereign, or they build one. Nobody has the crews and the berth for two.');
  const L = w.sys.salvage?.wrecks?.[id], rec = L && (L.known || L.prize) ? L : guess(w, id, flies), sold = old(w, my, `ship${rec.cls}`), all = old(w, my, 'all') + market4(w.sys.yard?.sold).old('all', w.day), q = shipPrice(rec, { flies, spot, sold, all }); return { ok: q.credits >= 1, ...(q.credits < 1 && { why: 'Nobody pays for it.' }), credits: q.credits, pieces: q.pieces, to, f, spot, flies, days: spot ? 2 : 0, cls: rec.cls, x: q.x, hull: rec.hull };
}
function sellShip(w, my, x, { ship } = {}) {
  if (w.sys.me?.meet) return FIRST; const q = used(w, my, x, ship); if (!q.ok) return q; const S = w.ships[ship], M = mine(w); if (!x.pay(q.f, 'me', q.credits, 'ship')) return no('They have no money now.'); const m = market4(my.used); m.add(`ship${q.cls}`, w.day, 1); m.add('all', w.day, q.x); my.used = m.sold;
  if (q.flies) { for (const g of Object.keys(S.hold)) { const kg = Math.min(S.hold[g], g === 'nevenite' ? TANK[cls(M)] - (M.hold.nevenite || 0) : room(M, g)); if (kg > 0) x.move(ship, w.me.ship, g, kg); } x.set(w.me.ship, { crew: M.crew + S.crew }); x.set(ship, { crew: HULLS[S.hull].crew?.length || 8 }); if (S.at !== q.to) x.go(ship, q.to, 0); x.give(ship, q.f); } else { x.make(q.to, 'plate', q.hull * .5, 'a bought wreck'); x.scrap(ship); }
  x.say('ship.sold', { ship, to: q.f, at: q.to, credits: q.credits, wreck: !q.flies }); return { ok: true, credits: q.credits, to: q.f, days: q.days };
}

const ECO = {
  id: 'trade', v: 2, up: { 1: () => ({}) }, // version 1 was the stand-in, which kept nothing: awake() below starts this one in its place
  after: ['map', 'war', 'me'], every: 1,
  start(w, x) {
    const fs = factions(w).filter((f) => seat(w, f)); for (const f of fs) if (w.day === 0 && w.money[f] < FACTION[f].purse) x.pay(null, f, FACTION[f].purse - w.money[f], 'first money'); const my = { fs, home: Object.fromEntries(fs.map((f) => [f, seat(w, f)])), first: Object.fromEntries(fs.map((f) => [f, Math.max(1e6, w.money[f])])), need: {}, src: [], core: {}, state: {}, convoys: {}, next: {}, way: [], hops: {}, rock: {}, dry: {}, news: {}, friends: [], mail: [], seek: [], cap: Object.fromEntries(fs.map((f) => [f, seat(w, f)])), save: {}, more: {}, big: {}, fee: MARKET.fee, lot: { day: -1, kg: {}, liked: {} } };
    for (const p in w.places) { const P = w.places[p]; for (const g of ['ore', 'ice', 'nevenite']) if (P.rock?.[g] > 0) my.rock[key(p, g)] = Math.round(P.rock[g]); }
    for (const y in w.systems) my.src.push(...sources(w, x, y)); count(w, my); for (const f of fs) { const H = my.home[f], n = my.need[f]; my.core[f] = Object.fromEntries(Object.entries(CORE).map(([g, k]) => [g, n[g] * k])); my.state[f] = { fed: 1, lit: 1, spare: 1, study: 0 }; for (const g of NEW) { const kg = Math.max(n[g] * 30 * (.6 + .8 * x.r()), g === 'food' ? MARKET.floor / BASE.food / 2 : 0); /* machines keep some for guests */ if (kg > LINE) x.make(H, g, kg, 'first stock'); } my.next[f] = 0; my.convoys[f] = Array.from({ length: CONVOY.each }, () => build(w, x, f, H)); }
    initFood(w, my, x); count(w, my); hear(w, my, x); return my;
  },
  step(w, my, x) {
    seats(w, my, x); my.fee = fee(x); if (w.day % SHIP === 0) count(w, my); credit(w, my, x); calm(my); smuggle(w, x); plant(w, my, x); dig(w, my, x); live(w, my, x); stepFood(w, my, x, { blocked, doors }); convoys(w, my, x); if (w.day % 2 === 0) trade(w, my, x); great(w, my, x); hear(w, my, x);
    // Track newly hungry ports in bounded dock news (once per port per 20 days)
    my.foodNews ??= [];
    if (w.day % 3 === 0) {
      for (const p in w.places) {
        const P = w.places[p];
        if (!P.own || !my.need[P.own] || P.kind === 'gate') continue;
        const pf = placeFoodInfo(w, my, p, x);
        if (pf?.hungry && !my.foodNews.some((n) => n.kind === 'hungry' && n.place === p && w.day - n.day < 20)) {
          my.foodNews.push({ day: w.day, kind: 'hungry', place: p, own: P.own, text: `${P.name} is low on food (${pf.days.toFixed(1)}d left).` });
        }
      }
      if (my.foodNews.length > 14) my.foodNews.splice(0, my.foodNews.length - 14);
    }
  },
  on: {
    arrive(w, my, x, e) { onFoodArrive(w, my, x, e); const i = my.way.findIndex((q) => q.s === e.ship); if (i < 0 || e.at !== my.way[i].to) return; const q = my.way[i], S = w.ships[q.s], P = w.places[e.at]; my.way.splice(i, 1); if (q.great ? !site(w, S.own, e.at) : !P.own) return; /* a great load for a place that somebody else took goes home again */
      const f = q.great ? S.own : P.own, foe = (x.ask('war', 'fleets', { at: e.at }) || []).find((m) => m.f !== 'xft' && rel(w, m.f, f) === 'war' && m.ships.some((s) => w.ships[s])); for (const g of Object.keys(S.hold)) { if (foe) stow(w, x, q.s, foe.ships, g, S.hold[g] * .5); /* a blockade: up to half goes to the enemy, as far as it has room */ if (S.hold[g]) x.move(q.s, e.at, g, S.hold[g]); } if (foe) x.harm(q.s, .3); },
    // a wreck teaches: whoever holds the nearest place takes it apart
    'ship.lost'(w, my, x, e) {
      const S = w.ships[e.ship];
      if (S?.tags?.includes('role:food')) {
        my.foodNews ??= [];
        const atName = w.places[e.at]?.name || 'deep space';
        my.foodNews.push({ day: w.day, kind: 'convoy.lost', place: w.places[e.at] ? e.at : null, own: e.own, text: `Food freighter lost near ${atName}.` });
        if (my.foodNews.length > 14) my.foodNews.splice(0, my.foodNews.length - 14);
      }
      onFoodShipLost(w, my, e);
      const i = my.way.findIndex((q) => q.s === e.ship); if (i >= 0) my.way.splice(i, 1); const T = HULLS[e.hull]; if (!T) return; const p = w.places[e.at]?.own ? e.at : x.near(e.at, 'place', (q) => !!q.own); if (!p) return; const kg = e.own === 'xft' ? STUDY.xft : T.tonnes * 1000 * STUDY.wreck * (STRENGTH[e.own]?.worth || 1), q = my.src.find((k) => k.wreck && k.p === p); if (q) { q.left += kg; q.rate = Math.max(20, q.left / 20); } else my.src.push({ p, g: 'salvage', rate: Math.max(20, kg / 20), left: kg, wreck: true });
    },
    'place.starved'(w, my, x, e) {
      my.foodNews ??= [];
      my.foodNews.push({ day: w.day, kind: 'place.starved', place: e.place, own: e.to, text: `${w.places[e.place]?.name || e.place} ran out of food and joined ${e.to}.` });
      if (my.foodNews.length > 14) my.foodNews.splice(0, my.foodNews.length - 14);
    },
    'refugees.arrived'(w, my, x, e) {
      my.foodNews ??= [];
      my.foodNews.push({ day: w.day, kind: 'refugees', place: e.place, own: w.places[e.place]?.own || null, text: `${Math.round(e.people || 0).toLocaleString('en-US')} refugees reached ${w.places[e.place]?.name || e.place}.` });
      if (my.foodNews.length > 14) my.foodNews.splice(0, my.foodNews.length - 14);
    },
    // raiders take the new goods as they take plate
    raid(w, my, x, e) { const m = (x.ask('war', 'fleets', { at: e.place }) || []).find((q) => q.f === e.by && q.ships.some((s) => w.ships[s])); if (!m || !w.places[e.place]) return; for (const g of NEW) { const kg = has(w, e.place, g) * .15; if (kg > 1) stow(w, x, e.place, m.ships, g, kg); } },
    'ship.taken'(w, my, x, e) { onFoodShipTaken(w, my, e); my.way = my.way.filter((q) => q.s !== e.ship); }, // the new owner decides about the load
    // somebody else than the ship of the player sold (kg > 0) or bought here at quote(): the limit of the day and the price count it
    dealt(w, my, x, e) { const P = w.places[e.at]; if (!P || !market(w, my, e.at) || !BASE[e.good] || !Number.isFinite(e.kg)) return; if (my.lot.day !== w.day) my.lot = { day: w.day, kg: {}, liked: {} }; const free = P.own === 'free', k = key(free ? e.at : P.own, e.good); my.lot.kg[k] = (my.lot.kg[k] || 0) + Math.abs(e.kg); if (!free) press(my, P.own, e.good, e.kg); },
    want(w, my, x, e) { if (!my.need[e.own] || !e.goods || Object.keys(e.goods).length && (!site(w, e.own, e.place) || e.place === my.home[e.own])) return; const goods = Object.fromEntries(Object.entries(e.goods).filter(([g, kg]) => BASE[g] && Number.isFinite(kg) && kg > 0)); my.save ??= {}; if (Object.keys(goods).length) my.save[e.own] = { ...(my.save[e.own] || {}), p: e.place, goods }; else delete my.save[e.own]; },
    'place.taken'(w, my, x, e) { drop(w, my); my.friends = my.friends.filter((p) => p !== e.place); }, // the people there are other ones now
    'place.lost'(w, my, x, e) { onPlaceDestroyed(w, my, e); drop(w, my); my.friends = my.friends.filter((p) => p !== e.place); },
  },
  acts: {
    buy: (w, my, x, { good, kg }) => deal(w, my, x, good, kg, 1), sell: (w, my, x, { good, kg }) => deal(w, my, x, good, kg, -1), ship: sellShip,
    contact(w, my, x) { if (w.sys.me?.meet) return FIRST; const at = mine(w)?.at, own = w.places[at]?.own; if (!own || !my.need[own] || !welcome(w, at)) return no('Nobody here writes to you.'); if (my.friends.includes(at)) return no('Somebody here writes to you already.'); if (!x.pay('me', own, 2000, 'contact')) return no('A contact costs 2,000 credits.'); my.friends.push(at); return { ok: true, credits: -2000 }; },
  },
  asks: {
    ship: (w, my, { ship }, x) => { const q = used(w, my, x, ship); return q.ok ? { credits: q.credits, pieces: q.pieces, to: q.f, days: q.days, spot: q.spot, whole: q.flies } : { no: q.why }; },
    price: (w, my, { at, good }) => (w.places[at] ? price(w, my, at, good) : null), quote: (w, my, { at, good, kg }) => (w.places[at] ? quote(w, my, at, good, kg) : null), lot: (w, my, { at, good }) => (w.places[at] ? lot(w, my, at, good) : 0), need: (w, my, { f, good }) => my.need[f]?.[good] ?? null, short: (w, my, { f }) => short(w, my, f), sail: (w, my, { f }) => (my.state[f] && my.home[f] ? sail(my.state[f].lit, my.state[f].spare) : null),
    worth: (w, my, { f, place }) => { const P = w.places[place], H0 = w.places[my.home[f]]?.own === f ? my.home[f] : null; if (!P || !H0) return null; let v = sum(my.src.filter((q) => q.p === place && !q.wreck), (q) => q.rate * (q.left == null ? 1 : Math.min(1, q.left / (q.rate * 60))) * Math.max(0, price(w, my, H0, q.g) - (q.farm ? 1.1 * price(w, my, H0, 'supplies') : 0))); if (P.rock?.ore > 1e8) v += 3e6 * price(w, my, H0, 'plate'); if (P.rock?.nevenite > 1e3) v += (P.nev || 0) * 520 * price(w, my, H0, 'nevenite'); return Math.round(v); },
    traffic: (w, my, { at }) => my.way.filter((q) => w.ships[q.s] && (!at || q.from === at || q.to === at || w.ships[q.s].at === at)).map((q) => ({ ship: q.s, own: w.ships[q.s].own, from: q.from, to: q.to, good: q.g, kg: w.ships[q.s].hold[q.g] || 0, due: w.ships[q.s].due ?? null })), known: (w, my, { at, good }) => { const n = my.news[at]; return n && good in n.p ? { price: n.p[good], day: n.day, age: w.day - n.day, how: n.how } : null; },
    foodTraffic: (w, my, { at }) => (my.food?.way || []).filter((q) => w.ships[q.s] && (!at || q.from === at || q.to === at || w.ships[q.s].at === at)).map((q) => ({ ship: q.s, own: w.ships[q.s].own, from: q.from, to: q.to, good: q.back ? 'supplies' : 'food', kg: w.ships[q.s].hold[q.back ? 'supplies' : 'food'] || 0, due: w.ships[q.s].due ?? null, back: !!q.back })),
    foodWorld: (w, my, { f, at }) => (at ? Object.values(my.food?.worlds || {}).includes(at) : my.food?.worlds?.[f] ?? null),
    placeFood: (w, my, { at }, x) => (w.places[at] ? placeFoodInfo(w, my, at, x) : null),
    foodStats: (w, my) => my.food?.stats || null,
    saved: (w, my, { f }) => { const S = my.save?.[f]; if (!S) return null; const m = missing(w, my, f), all = Object.keys(S.goods); return { place: S.p, missing: m, share: sum(all, (g) => 1 - (m[g] || 0) / S.goods[g]) / all.length }; },
    left: (w, my, { at }) => my.src.filter((q) => q.p === at).map((q) => ({ good: q.g, rate: q.rate, days: q.left == null ? null : Math.round(q.left / q.rate) })),
  },
  view(w, my) {
    const x = { ask: (id, what, q) => (w.sys[id]?.lent || []).includes(q.ship) }, at = mine(w)?.at, own = w.places[at]?.own, ok = own && market(w, my, at) && welcome(w, at) && !w.sys.war?.sieges?.[at];
    const meF = w.me.faction;
    const hereFood = at && w.places[at]?.own && my.need[w.places[at].own] ? {
      ...placeFoodInfo(w, my, at, x),
      spotMult: Number(foodSpotMult(w, my, at, x).toFixed(2)),
      lot50Mult: Number(foodSaleMult(w, my, at, 5e4, x).toFixed(2)),
      lot200Mult: Number(foodSaleMult(w, my, at, 2e5, x).toFixed(2)),
      reserve: Math.round(foodReserve(w, my, at, x)),
    } : null;
    const knownFood = {};
    for (const p in w.places) {
      const P = w.places[p];
      if (!P.own || !my.need[P.own] || P.kind === 'gate') continue;
      if (p === at || P.own === meF) {
        const pf = placeFoodInfo(w, my, p, x);
        if (!pf) continue;
        knownFood[p] = {
          name: P.name, own: P.own, days: pf.days, hungry: pf.hungry, emptyDays: pf.emptyDays,
          refugees: pf.refugees, selfGrow: pf.selfGrow,
          spotMult: Number(foodSpotMult(w, my, p, x).toFixed(2)),
          day: w.day, age: 0, how: p === at ? 'visit' : 'faction',
        };
      } else {
        const n = my.news[p];
        if (!n?.f) continue;
        knownFood[p] = {
          ...n.f,
          day: n.day, age: Math.max(0, w.day - n.day), how: n.how || 'contact',
        };
      }
    }
    const foodNews = (my.foodNews || [])
      .filter((n) => {
        if (n.kind === 'hungry' && n.place !== at && w.places[n.place]?.own !== meF) {
          return (my.news[n.place]?.day ?? -1) >= n.day;
        }
        return !n.own || n.own === meF || n.place === at || n.place in knownFood || n.kind === 'place.starved';
      })
      .slice(-8)
      .reverse()
      .map((n) => ({ day: n.day, age: Math.max(0, w.day - n.day), kind: n.kind, place: n.place, text: n.text }));
    return {
      goods: ok ? GOODS.map((g) => ({ id: g, name: NAMES[g], price: price(w, my, at, g) * 1000, usual: BASE[g] * 1000, stock: has(w, at, g), ...(port(w, at) && { pays: BASE[g] * FREE.pays * bad(deep(w, at, g)) * 1000 }) })) : null,
      ships: at == null || w.sys.me?.meet ? [] : Object.keys(w.ships).filter((s) => w.ships[s].at != null && (w.ships[s].own === 'me' || w.ships[s].state === 'wreck')).map((s) => ({ ship: s, name: w.ships[s].name, ...used(w, my, x, s) })).filter((q) => q.ok).map(({ ship, name, credits, pieces, f, spot, flies }) => ({ ship, name, credits, pieces, to: f, spot, flies })),
      contact: ok ? my.friends.includes(at) : null,
      news: Object.fromEntries(Object.entries(my.news).map(([p, n]) => [p, { age: w.day - n.day, how: n.how, price: Object.fromEntries(Object.entries(n.p).map(([g, v]) => [g, v * 1000])) }])),
      food: hereFood,
      knownFood,
      foodNews,
    };
  },
};
// an old save has an empty part: start it at the first step or act. Until then nobody gets an answer
const awake = (w, my, x) => { if (!my.fs) Object.assign(my, ECO.start(w, x)); }, wake = (f) => (w, my, x, o) => { awake(w, my, x); return f(w, my, x, o); }, each = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
export default { ...ECO, step: wake(ECO.step), on: each(ECO.on, wake), acts: each(ECO.acts, wake), asks: each(ECO.asks, (f) => (w, my, q, x) => (my.fs ? f(w, my, q || {}, x) : null)), view: (w, my) => (my.fs ? ECO.view(w, my) : { goods: null, contact: null, news: {} }) };
