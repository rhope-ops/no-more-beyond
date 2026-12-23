// The economy of a system, and the war for the places that feed it. Pure: no drawing, no page, no clock of its own. The same seed gives the same story, and one jump gives the same as many small steps.
//   const e = new Economy({ seed: 1 }); e.run(200)      days. e.F.jsn: one faction. e.places: who holds which source. e.log: what happened
//   e.price('jsn', 'gas')                               cr for 1 kg there, now. e.need('jsn', 'gas'): kg for each day. e.cover('jsn', 'gas'): days that the stock lasts
//   const p = e.trader(5000); e.buy(p, 'exu', 'food', 1000); e.sell(p, 'jsn', 'food', 1000)   the player, or anybody with a purse and a hold. e.quote(f, good, kg): kg > 0 the trader buys, < 0 it sells
//   e.part('exu', 'laser')                              what a finished part costs there today. e.scrap(id): the kg that come out of it
//   e.take(place, by), e.block(f, by, days), e.sink(f, cls)   what a battle outside decides. e.short('jsn'): what it lacks, 0 to 1. habit(f, short): how it fights then, in the words of doctrine.js
//   e.own(p, 'Tern/gas')      a trader can own places too (e.found(...) makes a new one): the yield goes into its hold. e.pay(from, to, cr): pay, tribute, a prize. from, to: a faction or a trader
// Laws that the tests hold: each kg has a place, for each good (in a linked war: the old goods in the two ledgers together). The credits of all purses together never change. Mass in a recipe = mass out.
// Price = BASE x (wanted / stock)^k x h(purse). A deal moves the stock and the purse, and pays the integral along that way: H(purse) + V(stock) stays the same. So one large deal equals many small ones, and who brings all stocks back to where they were has lost the fees.
import { GOODS, OLD, NAMES, BASE, RECIPE, FACTION, PLACES, HEART, CORE, PAYS, NOTRADE, MARKET, PURSE, WAY, ARMY, PLAIN, LEVEL, XFT, RAID, LAB, STUDY, SPARE, CREWS, LOAD, HOMEPOWER, EAT, HEAT, inside, shipGoods, gasFor, gives } from './eco-data.js';
import { SITES, WAR, STYLE, COST, NAMES as WHO } from './intel-data.js';
import { HABITS } from './doctrine.js';
import { STRENGTH, MATCH } from './strength.js';
import { PARTS, FIT } from './parts.js';
import { CUT } from './build-data.js';
export { GOODS, NAMES, FACTION };
const MADE = ['plate', 'parts', 'supplies', 'fuel', 'electronics'];
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sum = (l, f) => l.reduce((n, x, i) => n + f(x, i), 0), none = () => Object.fromEntries(GOODS.map((g) => [g, 0]));
// ---------- the two curves. x = stock / wanted, m = purse / first purse. PHI and H are the integrals of phi and of 1 / h
const { k: K, least: LO, most: HI } = MARKET, X0 = HI ** (-1 / K), X1 = LO ** (-1 / K), I = (x) => x ** (1 - K) / (1 - K);
export const phi = (x) => (x <= X0 ? HI : x >= X1 ? LO : x ** -K), PHI = (x) => (x <= X0 ? HI * x : HI * X0 + (x >= X1 ? I(X1) - I(X0) + LO * (x - X1) : I(x) - I(X0)));
const { least: A, most: B } = PURSE, M0 = A * A, M1 = B * B, H0 = M0 / A, H1 = H0 + 2 * (B - A);
export const h = (m) => clamp(Math.sqrt(Math.max(0, m)), A, B), H = (m) => (m <= M0 ? m / A : m <= M1 ? H0 + 2 * (Math.sqrt(m) - A) : H1 + (m - M1) / B), back = (v) => (v <= H0 ? v * A : v <= H1 ? (A + (v - H0) / 2) ** 2 : M1 + (v - H1) * B);
// ---------- how a faction fights with what it lacks. short: { gas, arms (electronics and rare metals), nevenite }, each 0 (enough) to 1 (nothing). The answer is a line of HABITS that armed() in shipdata.js understands
// what each tonne of its ship still gives: times the level of strength.js. A reactor on low fire feeds everything less
// SOFT: how much of a shortage reaches the ship. Real fights are steep: with all of it a ship without gas won 1 to 3% against its equal, and the coordinator wants about 15 to 25%: half power, not a wreck
const SOFT = { gas: .55, arms: .45 };
export const vigour = (short = {}) => (1 - .06 * SOFT.gas * (short.gas || 0)) * (1 - .05 * SOFT.arms * (short.arms || 0));
export function habit(f, short = {}) {
  const D = HABITS[f], g = (short.gas || 0) * SOFT.gas, a = (short.arms || 0) * SOFT.arms, n = short.nevenite || 0; if (!(g > .05 || a > .05 || n > .05)) return D; const light = (1 - .35 * a) * (1 - .25 * g), coil = (1 - .1 * a) * (1 - .07 * g), iron = 1 + .15 * Math.max(a, g), fit = (F) => { const o = { ...F }, set = (k, was, x) => { o[k] = +(((o[k] ?? was) || 0) * x).toFixed(3); }; set('laser', 1, light); set('beam', 1, light ** .25); set('shield', 1, coil); if (o.emp != null) set('emp', 1, light); for (const k of ['rail', 'missiles']) set(k, 1, iron); return o; }; // a hull without guns or cells (The Congress) only gets weaker, its beams less than its light
  const o = { ...D, mass: +((D.mass || 1) * (1 - .06 * a) * (1 - .03 * g)).toFixed(3), plan: { ...D.plan } }; if (D.any) o.any = { ...D.any, fit: D.any.fit.map(fit) }; if (D.fit) o.fit = fit(D.fit); if (a > .5) o.add = (D.add || []).filter((id) => PARTS[id]?.tier === 'basic'); if (g > .5) { o.thrust = (D.thrust || 1) * .85; delete o.plan.fast; o.leaves = Math.max(.3, D.leaves || 0); } return o;
}

export class Economy {
  // factions: a list. wild: that many more places out of space-gen.js that nobody owns: pass descriptions of place(seed). war: false = nobody attacks. trade: false = no convoys. link: the stores of the building war (eco-war.js)
  constructor({ seed = 1, factions = Object.keys(FACTION), wild = [], war = true, trade = true, link = null, foes = null, start = MARKET.days, ties = null, favour = null, lab = null } = {}) {
    this.lab = lab; /* research.js in place of the simple laboratories: step(f, eat) each day, level(f) 1 to 3, lead(f) 1 to 1.05 with the level in it. eat(good, kg) takes goods and gives the share that was there */
    this.ties = ties; this.favour = favour; /* from the leaders. ties(a, b): null | 'peace' | 'alliance' | 'vassal'. favour(trader, f): 1 = as everybody, .85 embraced, 1.4 cold */ this.T = {};
    this.seed = seed; this.r = dice(seed * 7331 + 29); this.day = 0; this.log = []; this.fs = factions; this.war = war; this.trade = trade; this.link = link; this.n = 0; this.moving = []; this.others = [];
    this.at = Object.fromEntries(SITES.map((s) => [s[0], [s[1], s[2]]])); this.owner = Object.fromEntries(SITES.map((s) => [s[0], factions.includes(s[3]) ? s[3] : null])); this.home = {}; for (const s of SITES) if (this.owner[s[0]]) this.home[s[3]] ??= s[0];
    this.places = PLACES.flatMap(([site, body, ...l]) => l.map(([good, rate, days, how]) => this.place(site, good, rate, days, { body, how: how || null, by: this.owner[site] }))); wild.forEach((p, i) => { const a = this.r() * 6.283, d = .35 + this.r() * .5, site = `${p.name} ${i + 1}`; this.at[site] = [Math.cos(a) * d, Math.sin(a) * d]; for (const q of gives(p)) this.place(site, q.good, q.rate, q.days, { body: p.what, by: null, add: true }); });
    if (link) for (const p of this.places) if (p.good === 'ore' || p.good === 'ice') p.dug = true; // the miners of build.js dig these for real. The small mines for nevenite under guard stay here
    const names = Object.keys(this.at), near = (a, b) => Math.hypot(this.at[a][0] - this.at[b][0], this.at[a][1] - this.at[b][1]); this.hop = {}; for (const a of names) { const D = this.hop[a] = { [a]: 0 }, q = [a]; while (q.length) { const c = q.shift(); for (const b of names) if (D[b] == null && near(b, c) < .72) { D[b] = D[c] + 1; q.push(b); } } } // the jumps of intel-run.js
    this.foes = Object.fromEntries(factions.map((f) => [f, new Set()])); for (const [a, b] of foes || WAR) this.enemy(a, b); if (!foes) { const calm = factions.filter((f) => f !== 'mma' && !STYLE[f].peace && !STYLE[f].fickle); for (let i = 0; i < 3 && calm.length > 1; i++) this.enemy(calm[Math.floor(this.r() * calm.length)], calm[Math.floor(this.r() * calm.length)]); }
    this.no = new Set(NOTRADE.flatMap(([a, b]) => [`${a}${b}`, `${b}${a}`])); this.book = Object.fromEntries(GOODS.map((g) => [g, { had: 0, dug: 0, made: 0, used: 0, lost: 0, kit: 0 }]));
    this.F = Object.fromEntries(factions.map((f) => [f, { f, ...FACTION[f], full: FACTION[f].people, cr: FACTION[f].purse, s: none(), come: none(), ships: [], jobs: [], fed: 1, lit: 1, study: 0, lead: 0, level: 1, blocked: null, rest: 4 + Math.floor(this.r() * 8), hit: new Map(), wages: 0, built: 0, plain: 0, lost: 0, took: 0, flow: none() }])); // wages: the pay of the crews comes with their system. Until then it is 0
    for (const f of factions) { const P = this.F[f], n = STYLE[f].fleet[1] * 2; for (let i = 0; i < n; i++) P.ships.push(this.ship(f, this.size(f, (i + .5) / n))); } this.wants(); for (const f of factions) for (const g of GOODS) { if (this.old(g)) continue; const kg = this.F[f].want[g] * start / MARKET.days * (.6 + .8 * this.r()); this.F[f].s[g] = kg; this.book[g].had += kg; }
    for (const f of factions) { const P = this.F[f]; P.heart = { ...HEART, gas: P.needs.gas * CORE.gas, food: P.needs.food * CORE.food }; } for (const p of this.places) if (p.by) this.watch(p);
  }
  place(site, good, rate, days, o) { const q = { id: `${site}/${good}`, site, good, rate, left: days ? rate * days : Infinity, by: null, was: o.by || null, works: 1, how: null, guard: [], ...o }; if (o.add) { delete q.add; this.places.push(q); } return q; }
  enemy(a, b) { if (a !== b && this.foes[a] && this.foes[b]) { this.foes[a].add(b); this.foes[b].add(a); } }
  say(kind, o) { const e = { day: this.day, kind, ...o }; this.log.push(e); if (this.log.length > 4000) { let n = 2000; this.log = this.log.filter((l) => l.kind !== 'trade' || --n < 0); if (this.log.length > 3000) this.log.splice(0, 1000); } return e; }
  old(g) { return !!this.link && OLD.includes(g); }
  // ---------- stores. In a linked war the old goods lie in the store of build.js, and only what nobody there waits for can be sold
  have(f, g) { return this.old(g) ? this.link.have(f, g) : this.F[f].s[g]; }
  add(f, g, kg, why) { if (this.old(g)) { if (this.link.add(f, g, kg) < Math.abs(kg) * (1 - 1e-9) - 1e-3) throw new Error(`${f} cannot give ${kg} of ${g}`); if (why) this.book[g][why] += Math.abs(kg); return; } const s = this.F[f].s; s[g] += kg; if (s[g] < 0) { if (s[g] < -1e-3) throw new Error(`${f} has no ${g}: ${s[g]}`); this.book[g].had -= s[g]; s[g] = 0; } if (why) this.book[g][why] += Math.abs(kg); }
  stock(f, g) { return this.have(f, g) + this.F[f].come[g]; } // what the market of f looks at: also what is on its way
  // ---------- need: kg for each day, from people, reactors, ships, slips and workshops. It never looks at a stock or a purse, so nobody can move it with a deal
  size(f, x) { const z = STYLE[f].sizes; return x < z[0] ? 0 : x < z[0] + z[1] ? 1 : 2; }
  goods(f, cls, plain) { const m = (this.memo ??= new Map()), k = `${f}${cls}${plain ? 1 : 0}`; if (!m.has(k)) { const D = HABITS[f]; m.set(k, shipGoods(cls, D.fit || D.any?.fit[0] || {}, plain)); } return m.get(k); }
  wants() {
    for (const f of this.fs) { const P = this.F[f], S = STYLE[f], o = none(), mass = sum(P.ships, (s) => FIT[s.c].tonnes * 1000), slips = S.slips * .7; S.sizes.forEach((w, c) => { const q = this.goods(f, c, false), day = slips * w / sum(S.sizes, (x, i) => x * COST.build[i]) * S.fast; for (const g in q) o[g] += q[g] * day; }); const farm = sum(this.places, (p) => (p.by === f && p.how === 'farm' ? p.rate : 0));
      o.electronics += mass * SPARE; o.supplies += mass * CREWS + farm * RECIPE.food.in.supplies; o.fuel += mass * .001; o.food = P.full * EAT; o.gas = gasFor(sum(P.ships, (s) => HEAT[s.c]) * LOAD + P.full * HOMEPOWER + P.shops / 1e5); o.rare += P.shops * RECIPE.electronics.in.rare; o.parts += P.shops * RECIPE.electronics.in.parts; o.salvage = P.labs; o.ore = Math.max(o.plate / .5, o.parts / .12) * .5; o.ice = Math.max(o.supplies / .3, o.fuel / .6) * .5; P.needs = o; P.want = {}; for (const g of GOODS) P.want[g] = Math.max(MARKET.floor / BASE[g], o[g] * MARKET.days); }
  }
  need(f, g) { return this.F[f].needs[g]; }
  cover(f, g) { const n = this.need(f, g); return n ? this.have(f, g) / n : Infinity; }
  // ---------- price and deals
  base(f, g) { return BASE[g] * (PAYS[f]?.[g] || 1); }
  price(f, g) { const P = this.F[f]; return this.base(f, g) * phi(this.stock(f, g) / P.want[g]) * h(P.cr / P.purse); }
  // credits that move when the stock of f changes by kg. kg > 0: f takes the goods and pays (Infinity when its purse is too small). kg < 0: f gives them and gets the credits. No fee in it
  value(f, g, kg) { const P = this.F[f], w = P.want[g], x = this.stock(f, g) / w, v = this.base(f, g) * w / P.purse * (PHI(x + kg / w) - PHI(x)), to = H(P.cr / P.purse) - v; return to < 0 ? Infinity : Math.abs(P.cr - back(to) * P.purse); }
  // for a trader. kg > 0: it buys from f. kg < 0: it sells to f. What it pays (+) or gets (-), with the fee
  quote(f, g, kg, p = null) { const fee = this.fee(p, f); return kg > 0 ? this.value(f, g, -kg) * (1 + fee) : -this.value(f, g, -kg) * (1 - fee); }
  trader(cr = 0, name = 'player') { if (!Number.isFinite(cr) || cr < 0) throw new Error(`A purse of ${cr} cr.`); if (this.F[name]) throw new Error(`${name} is a faction.`); if (this.T[name]) { let i = 2; while (this.T[`${name}-${i}`]) i++; name = `${name}-${i}`; } const p = { name, cr, hold: none(), hot: {} }; /* hot: { good: { owner: kg } }, what was stolen. It lies in the hold too */ this.others.push(p); this.T[name] = p; this.foes[name] ??= new Set(); return p; }
  // the fee for a trader: 1% where the leaders embrace it, 3% as a rule, up to 15% where they are cold. Never a better price for the good itself: that would be a money pump
  fee(p, f) { return clamp(MARKET.fee + ((p && this.favour?.(p, f)) ?? 1) * .3 - .3, .01, .15); }
  known(x) { return this.F[x.f] === x || this.T[x.name] === x; }
  pay(from, to, cr) { const [a, b] = [from, to].map((x) => (typeof x === 'string' ? this.F[x] || this.T[x] : x)); if (!a || !b || !this.known(a) || !this.known(b) || !Number.isFinite(cr) || cr < 0 || a.cr < cr) return false; a.cr -= cr; b.cr += cr; return true; }
  // a trader takes over a place, or builds a new one: found(p, { site: 'Tern', good: 'electronics', rate: 2e4, make: 'electronics' }). make: a recipe, its inputs come out of the hold of the trader. What it costs to build is not here: the building war knows it
  // who takes a place of a faction makes an enemy of it, and nobody takes one from an owner with a treaty. The price of a place, or the fight for it, is outside
  own(p, place) { const q = typeof place === 'string' ? this.places.find((x) => x.id === place) : place; if (!p || this.T[p.name] !== p || !this.places.includes(q) || (q.by && this.tie(q.by, p.name))) return false; const was = q.by, ok = this.take(q, p.name); if (ok && was && was !== p.name) this.enemy(was, p.name); return ok; }
  found(p, { site, good, rate, days = 0, make = null, name = make || good }) { if (!p || this.T[p.name] !== p || !Object.hasOwn(this.at, site) || this.places.some((q) => q.id === `${site}/${p.name}/${name}`)) return null; if (!GOODS.includes(good) || !(rate > 0) || !Number.isFinite(rate) || !(days >= 0) || !Number.isFinite(days) || (make ? !Object.hasOwn(RECIPE, make) || !RECIPE[make].out[good] : MADE.includes(good))) return null; /* nobody digs plate or electronics out of nothing */ const q = this.place(site, good, rate, days, { by: p.name, make, body: 'built' }); q.id = `${site}/${p.name}/${name}`; this.places.push(q); return q; }
  // room: kg that the hold takes, no limit when it is not set
  free4(p) { return Math.max(0, (p.room ?? Infinity) - sum(GOODS, (g) => p.hold[g])); }
  buy(p, f, g, kg) { if (!(kg > 0) || kg > this.free4(p) || this.F[f].blocked || kg > this.have(f, g)) return null; const c = this.quote(f, g, kg, p); if (!(c <= p.cr)) return null; this.add(f, g, -kg); p.hold[g] += kg; p.cr -= c; this.F[f].cr += c; this.say('deal', { by: p.name, f, good: g, kg, cr: c }); return c; }
  // kg of a good in the hold that nobody misses. Stolen goods go only to fence(). A workshop takes the clean ones first
  clean(p, g) { const h = p.hot[g]; if (!h) return p.hold[g]; const all = sum(Object.values(h), (x) => x); if (all > p.hold[g]) { for (const o in h) h[o] *= p.hold[g] / all; return 0; } return p.hold[g] - all; }
  sell(p, f, g, kg) { if (!(kg > 0) || this.F[f].blocked || kg > this.clean(p, g)) return null; const c = this.quote(f, g, -kg, p); if (!Number.isFinite(c)) return null; p.hold[g] -= kg; this.add(f, g, kg); p.cr -= c; this.F[f].cr += c; this.say('deal', { by: p.name, f, good: g, kg: -kg, cr: -c }); return -c; }
  // a finished part: its list price, or more when the goods in it became dear. So nobody buys parts to cut them up for their goods. The prices of ships will build on this
  part(f, id) { let c = 0; const q = this.scrap(id, 1); for (const g in q) c += q[g] * this.price(f, g); return Math.max(PARTS[id].cost * h(this.F[f].cr / this.F[f].purse), c * 1.1); }
  // a trader buys a part. The goods in it leave the stock of the seller, so parts get dearer and end like goods do. The part itself then belongs to whoever builds ships: null = no deal
  buyPart(p, f, id) { const q = this.scrap(id, 1); if (this.F[f].blocked) return null; let v = 0; for (const g in q) { if (q[g] > this.have(f, g)) return null; v += this.value(f, g, -q[g]); } const c = Math.max(this.part(f, id), v * 1.1) * (((this.favour?.(p, f)) ?? 1) > 1 ? this.favour(p, f) : 1); if (!(c <= p.cr)) return null; for (const g in q) this.add(f, g, -q[g], 'kit'); p.cr -= c; this.F[f].cr += c; return c; }
  scrap(id, share = null) { const q = inside(id), o = {}; for (const g in q) o[g] = q[g] * (share ?? (g === 'electronics' || g === 'rare' ? .5 : CUT.back[g])); return o; }
  // ---------- the clock
  run(days) { const to = this.day + days; while (this.day < to - 1e-9) this.step(); return this; }
  step() { this.day++; if (this.ties) for (const a of this.fs) for (const b of [...this.foes[a]]) if (this.tie(a, b)) { this.foes[a].delete(b); this.foes[b].delete(a); } this.wants(); this.arrive(); this.dig(); this.work(); this.live(); if (this.trade) this.deals(); this.yards(); if (this.war) { this.guests(); this.fs.forEach((f, i) => { if (STYLE[f].fickle && this.day % 15 === 1) this.choose(f); if ((this.day + i) % 2 === 0) this.strike(f); }); } for (const f of this.fs) { const P = this.F[f]; if (P.blocked && P.blocked.until <= this.day) { this.say('open', { f }); P.blocked = null; } } }
  dig() {
    for (const f of this.fs) { const P = this.F[f]; for (const g in P.heart) { if (this.old(g)) continue; const kg = P.heart[g] * (g === 'gas' || g === 'food' ? this.pace(f, g) : 1); if (kg) { this.add(f, g, kg, 'dug'); P.flow[g] += kg; } } }
    for (const p of [...this.places]) {
      p.works = Math.min(1, p.works + ARMY.back); const P = this.F[p.by], own = P ? null : this.T[p.by]; if (p.dug || !P && !own || P?.blocked && p.site !== this.home[p.by]) continue;
      const has = (g) => (P ? this.have(p.by, g) : own.hold[g]), put = (g, kg, why) => { if (P) { this.add(p.by, g, kg, why); return; } own.hold[g] += kg; this.book[g][why] += Math.abs(kg); }, room = P ? Infinity : this.free4(own), R = this.made(p); let kg = Math.min(p.left, R ? Infinity : room, /* a recipe never makes the hold fuller */ p.rate * p.works * (P ? this.pace(p.by, p.good) * (p.good === 'food' ? 1 : .5 + .5 * P.fed) : 1));
      if (R) { const out = R.out[p.good]; for (const g in R.in) kg = Math.min(kg, has(g) / R.in[g] * out); for (const g in R.in) put(g, -kg * R.in[g] / out, 'used'); for (const g in R.out) if (g !== 'slag') put(g, kg * R.out[g] / out, 'made'); } else put(p.good, kg, 'dug');
      if (P) P.flow[p.good] += kg; p.left -= kg; if (p.left < 1) { this.places.splice(this.places.indexOf(p), 1); this.free(p); this.say('empty', { f: p.by, place: p.id, good: p.good }); }
    }
  }
  // a farm, a workshop or a refinery: a place that makes a good out of others
  made(p) { return p.how === 'farm' ? RECIPE.food : p.make ? RECIPE[p.make] : null; }
  // nobody digs for a full store: at three times the wanted stock a place works at a tenth
  pace(f, g) { return clamp(1.45 - .45 * this.stock(f, g) / this.F[f].want[g], .1, 1); }
  work() {
    for (const f of this.fs) { const P = this.F[f]; if (!this.link) for (const k of ['ore', 'ice']) { const kg = this.have(f, k), out = RECIPE[k].out, full = Object.keys(out).every((g) => g === 'slag' || this.have(f, g) > P.want[g] * 3), n = full ? 0 : Math.max(0, kg - P.want[k] * .1); if (n > 0) { this.add(f, k, -n, 'used'); for (const g in out) if (g !== 'slag') this.add(f, g, n * out[g], 'made'); } }
      const R = RECIPE.electronics.in, n = Math.min(P.shops * P.fed * (.3 + .7 * P.lit), this.have(f, 'rare') / R.rare, this.have(f, 'parts') / R.parts, Math.max(0, P.want.electronics * 3 - this.have(f, 'electronics'))); if (n > 0) { this.add(f, 'rare', -n * R.rare, 'used'); this.add(f, 'parts', -n * R.parts, 'used'); this.add(f, 'electronics', n, 'made'); P.flow.electronics += n; } }
  }
  live() {
    for (const f of this.fs) { const P = this.F[f], eat = (g, kg) => { const q = Math.min(kg, this.have(f, g)); if (q > 0) this.add(f, g, -q, 'used'); return kg > 0 ? q / kg : 1; }, slow = (a, b, k) => a + (b - a) * k, mass = sum(P.ships, (s) => FIT[s.c].tonnes * 1000);
      P.fed = slow(P.fed, eat('food', P.people * EAT), .15); if (P.fed < .7) P.people *= .995; else if (P.people < P.full) P.people = Math.min(P.full, P.people * 1.002); // hungry people leave, and they come back slowly
      P.lit = slow(P.lit, eat('gas', P.needs.gas), .1); if (!this.link) { eat('supplies', mass * CREWS); eat('fuel', mass * .001); } P.spare = slow(P.spare ?? 1, eat('electronics', mass * SPARE), .1); if (this.lab) { this.lab.step(f, eat); const n = Math.round(this.lab.level(f)), v = Number.isFinite(n) ? clamp(n, 1, 3) : P.level; if (v !== P.level) { P.level = v; this.say('level', { f, level: v }); this.link?.level(f, v); } continue; } const s = P.labs * eat('salvage', P.labs), up = LAB.level[P.level]; if (P.level < 3) { P.study += s; if (P.study >= up) { P.level++; P.study = 0; this.say('level', { f, level: P.level }); this.link?.level(f, P.level); } } else P.lead = (P.lead + s) * (1 - LAB.fade); }
  }
  short(f) { const P = this.F[f], few = (g) => clamp(1 - this.stock(f, g) / (this.need(f, g) * 8 + 1e-9), 0, 1); return { gas: clamp((1 - P.lit) * 1.2, 0, 1), arms: Math.max(few('electronics'), few('rare') * .6), nevenite: few('nevenite'), food: 1 - P.fed }; }
  habit(f) { return habit(f, this.short(f)); }

  // ---------- trade between factions. Each day each good finds its best pairs, and a carrier takes a quarter of what evens it out
  tie(a, b) { return this.ties?.(a, b) || this.ties?.(b, a) || null; } // one word for both directions: a lord and its vassal are tied from both sides
  friends(a, b) { const t = this.tie(a, b); return a !== b && (!this.no.has(a + b) || t === 'alliance' || t === 'vassal') && !this.foes[a].has(b); } // they would trade if nobody stood in the way
  can(a, b) { return this.friends(a, b) && !this.F[a].blocked && !this.F[b].blocked; }
  carrier(a, b) { return a !== 'spc' && b !== 'spc' && this.F.spc && this.can('spc', a) && this.can('spc', b) ? 'spc' : a; }
  freight(a, b, g) { const n = this.hop[this.home[a]][this.home[b]] ?? 9, war = this.fs.some((x) => (this.foes[a].has(x) || this.foes[b].has(x)) && this.hop[this.home[x]][this.home[b]] <= 1); return { hops: n, risk: Math.min(.6, n * WAY.lost + (war ? WAY.war : 0)), cr: n * WAY.cr }; }
  deals() {
    const room = Object.fromEntries(this.fs.map((f) => [f, WAY.room])); for (const g of [...GOODS].sort((a, b) => BASE[b] - BASE[a])) { if (g === 'ore' || g === 'ice') continue; const bid = {}; for (const f of this.fs) bid[f] = this.price(f, g); const l = []; for (const a of this.fs) for (const b of this.fs) { if (!this.can(a, b) || this.have(a, g) < this.F[a].want[g] * .2) continue; const w = this.freight(a, b, g), win = bid[b] * (1 - w.risk) - bid[a] - w.cr; if (win > bid[a] * .05) l.push([win, a, b, w]); }
      l.sort((x, y) => y[0] - x[0] || (x[1] + x[2] < y[1] + y[2] ? -1 : 1)); const done = new Set(); for (const [, a, b, w] of l) { if (done.has(b) || done.has(a) || done.size > 7) continue; const c = this.carrier(a, b); let kg = Math.min((this.have(a, g) - this.F[a].want[g] * .15) * .5, Math.max(this.F[b].want[g] * 1.1 - this.stock(b, g), 0) * .25 + this.need(b, g), room[c], this.have(c, 'fuel') * .5 / (WAY.fuel * Math.max(1, w.hops))); for (let i = 0; i < 6 && kg > 0; i++, kg /= 2) { if (this.F[b].cr < this.F[b].purse * .2 && g !== 'food' && g !== 'gas') break; const pay = this.value(b, g, kg), get = this.value(a, g, -kg), fee = kg * w.cr; if (!(pay * (1 - w.risk) >= get + fee) || pay > this.F[b].cr) continue; const cost = (pay * (1 - w.risk) + get + fee) / 2, fuel = kg * WAY.fuel * w.hops;
          this.add(c, 'fuel', -fuel, 'used'); this.add(a, g, -kg); this.F[b].come[g] += kg; this.F[b].cr -= cost; this.F[a].cr += cost - (c === a ? 0 : fee); if (c !== a) this.F[c].cr += fee; room[c] -= kg; done.add(a); done.add(b); this.moving.push({ id: ++this.n, a, b, g, kg, cr: cost, by: c, risk: w.risk, from: this.day, to: this.day + Math.max(1, w.hops * WAY.days) }); this.say('trade', { a, b, good: g, kg, cr: cost, carrier: c }); break; } } }
  }
  arrive() {
    for (const o of [...this.moving]) { if (o.to > this.day) continue; this.moving.splice(this.moving.indexOf(o), 1); const { b, g, kg } = o; this.F[b].come[g] = Math.max(0, this.F[b].come[g] - kg); if (this.F[b].blocked || this.r() < o.risk) { const who = this.F[b].blocked?.by || this.pick(this.fs.filter((x) => this.foes[b].has(x) || this.foes[o.a].has(x)).flatMap((x) => (this.no.has(x + b) && x === 'mma' ? [x, x, x] : [x]))), n = who ? kg * RAID : 0; if (who) { this.book[g].lost += kg - n; this.add(who, g, n); this.F[b].hit.set(who, this.day); } else this.book[g].lost += kg; this.say('raid', { f: b, by: who || null, good: g, kg }); } else this.add(b, g, kg); }
  }
  // ---------- robbers. traffic(site): the loads that are there today: { id, f: the owner (it has paid), from, to, good, kg, cr: worth of the whole load, by: the carrier }. A convoy stops WAY.days at each jump
  path(a, b) { const l = [a]; while (l.at(-1) !== b && l.length < 20) { const c = l.at(-1), n = Object.keys(this.hop[c]).filter((x) => this.hop[c][x] === 1 && this.hop[x][b] === this.hop[c][b] - 1).sort()[0]; if (!n) break; l.push(n); } return l; }
  traffic(site = null) { const o = []; for (const m of this.moving) { const w = this.path(this.home[m.a], this.home[m.b]), at = w[Math.min(w.length - 1, Math.floor((this.day - m.from) / WAY.days))]; if (!site || at === site) o.push({ id: m.id, f: m.b, from: m.a, to: m.b, site: at, good: m.g, kg: m.kg, cr: m.kg * this.price(m.b, m.g), by: m.by }); } return o; }
  // a trader takes kg out of a load, as much as its hold can carry. What it takes never arrives. Gives the kg. The owner knows who it was when seen is true
  rob(p, id, kg, seen = true) { const m = this.moving.find((x) => x.id === id); if (!m || !p || this.T[p.name] !== p || !(kg > 0)) return 0; const q = Math.min(kg, m.kg, this.free4(p)); if (!(q > 0)) return 0; m.kg -= q; const hot = (p.hot[m.g] ??= {}); hot[m.b] = (hot[m.b] || 0) + q; this.F[m.b].come[m.g] = Math.max(0, this.F[m.b].come[m.g] - q); p.hold[m.g] += q; if (m.kg < 1e-6) { this.book[m.g].lost += m.kg; this.moving.splice(this.moving.indexOf(m), 1); } if (seen) this.enemy(m.b, p.name); this.say('rob', { by: p.name, f: m.b, good: m.g, kg: q, seen }); return q; }
  // stolen goods: who asks nothing, and what it pays. The owner and everybody who trades with it do not buy. The Spacers always do, if they are not the owner. Gives cr, or null. share: of the usual price
  fence(p, f, g, kg, from, share = .5) { if (!p || this.T[p.name] !== p || !this.F[f] || !this.F[from] || f === from || this.F[f].blocked || !(kg > 0) || !(share > 0 && share <= 1)) return null; this.clean(p, g); const had = p.hot[g]?.[from] || 0; if (kg > had * (1 + 1e-9) || (f !== 'spc' && this.friends(f, from))) return null; const c = -this.quote(f, g, -kg, p) * share; if (!Number.isFinite(c)) return null; p.hold[g] = Math.max(0, p.hold[g] - kg); p.hot[g][from] = Math.max(0, had - kg); if (p.hot[g][from] < 1e-6) delete p.hot[g][from]; this.add(f, g, kg); p.cr += c; this.F[f].cr -= c; this.say('fence', { by: p.name, f, good: g, kg, cr: c, from }); return c; }
  pick(l) { return l.length ? l[Math.floor(this.r() * l.length)] : null; }

  // ---------- ships. A ship keeps the fit of the day on which it was built
  ship(f, c, plain = false) { const P = this.F?.[f]; return { id: ++this.n, c, plain, q: (plain ? PLAIN : 1) * (this.lab ? 1 : 1 + LEVEL * ((P?.level || 1) - 1)), at: null }; }
  might(f, l) { const P = this.F[f]; return sum(l, (s) => STRENGTH[f].worth * MATCH ** (s.c - 1) * s.q) * (.45 + .55 * P.lit) * (.8 + .2 * (P.spare ?? 1)) * (this.lab ? clamp(this.lab.lead(f) || 1, 1, 1.05) : 1 + LAB.edge * P.lead / (P.lead + LAB.half)); } // in large ships of the Union (strength.js). Without gas shields and guns are weak
  pool(f) { return this.F[f].ships.filter((s) => !s.at); }
  free(p) { for (const s of p.guard) s.at = null; p.guard = []; }
  watch(p) { if (p.guard.length || !this.F[p.by]) return; const l = this.pool(p.by), out = this.F[p.by].ships.length - l.length; if (l.length < 2 || out >= this.F[p.by].ships.length * ARMY.guard) return; const s = l.sort((a, b) => a.c - b.c || a.id - b.id)[0]; s.at = p.id; p.guard.push(s); }
  yards() {
    for (const f of this.fs) { const P = this.F[f], S = STYLE[f]; for (const j of P.jobs.filter((q) => q.end <= this.day)) { P.jobs.splice(P.jobs.indexOf(j), 1); P.ships.push(j.ship); P.built++; if (j.ship.plain) P.plain++; this.say('ship', { f, cls: j.ship.c, plain: j.ship.plain }); }
      if (this.link) { this.link.yards(f); } else if (P.jobs.length < S.slips && P.ships.length + P.jobs.length < S.fleet[1] * 2) { const x = this.r(), c = this.size(f, x), few = P.ships.length < S.fleet[1], ok = (q) => { for (const g in q) if (q[g] > this.have(f, g)) return g; return null; }; let q = this.goods(f, c, false), plain = false, lack = ok(q), cls = c; if (lack && ['electronics', 'rare', 'nevenite'].includes(lack) && (few || this.r() < .3)) { q = this.goods(f, cls = 0, plain = true); lack = ok(q); } if (lack) P.lack = lack; else { P.lack = null; for (const g in q) this.add(f, g, -q[g], 'kit'); P.jobs.push({ ship: this.ship(f, cls, plain), end: this.day + Math.max(1, Math.round(COST.build[cls] / S.fast * (P.blocked ? 1.5 : 1))) }); } } }
    for (const p of this.places) if (p.by) this.watch(p);
  }
  // a ship is lost: some of it is wreck that somebody can study, and that lies at a site until it is used up
  sink(f, s, site, by = null) { const P = this.F[f], i = P.ships.indexOf(s); if (i < 0) return; P.ships.splice(i, 1); P.lost++; if (s.war) this.link?.fell(s.war); for (const p of this.places) { const k = p.guard.indexOf(s); if (k >= 0) p.guard.splice(k, 1); } this.wreck(site, FIT[s.c].tonnes * 1000 * STUDY.wreck * STRENGTH[f].worth, by); }
  wreck(site, kg, by) { const who = by || (this.F.spc ? 'spc' : this.owner[site] || this.fs[0]); let p = this.places.find((q) => q.site === site && q.how === 'wreck'); if (!p) { p = this.place(site, 'salvage', 0, 1, { how: 'wreck', by: who, body: 'wrecks of a battle' }); p.id = `${site}/wreck`; p.left = 0; p.was = null; this.places.push(p); } p.left += kg; p.rate = Math.max(20, p.left / 20); if (p.by !== who) this.free(p); p.by = who; }

  // ---------- the war for places: worth = what the place gives, at the price that this faction would pay
  worth(f, p) { if (p.dug || p.left < p.rate * 10) return 0; let v = p.rate * Math.min(1, p.left / (p.rate * 60)) * this.price(f, p.good); const R = this.made(p); if (R) for (const g in R.in) v -= p.rate * R.in[g] / R.out[p.good] * this.price(f, g); return Math.max(0, v) * (p.was === f ? 1.5 : 1); }
  lack(f, g) { return phi(this.stock(f, g) / this.F[f].want[g]); } // 1: just enough. Nobody dies for a good that fills the store
  hops(f, site) { return this.hop[this.home[f]][site] ?? 9; }
  // what a faction would fight for now, best first: [{ p, score, odds }]
  goals(f, force = null) {
    const P = this.F[f], S = STYLE[f], l = this.pool(f), out = force || l.sort((a, b) => b.c - a.c || a.id - b.id).slice(0, Math.min(S.fleet[1], Math.floor(l.length * (1 - ARMY.keep)))), A = this.might(f, out), far = P.lit < .5 ? 1 : 9, o = []; if (!out.length) return o;
    for (const p of this.places) { if (p.by === f || (p.by && !this.foes[f].has(p.by)) || p.how === 'wreck' || (S.peace || f === 'spc') && p.by && p.was !== f && !(this.day - P.hit.get(p.by) < 30)) continue; const n = this.hops(f, p.site); if (n > far) continue; if (p.was !== f && this.lack(f, p.good) < ARMY.want) continue; const D = this.guards(p), odds = A * A / (A * A + D * D + 1e-9), v = this.worth(f, p) * odds / (1 + n * .4); if (odds >= S.courage && v > 0) o.push({ p, score: v, odds, out }); } return o.sort((a, b) => b.score - a.score || (a.p.id < b.p.id ? -1 : 1));
  }
  guards(p) { if (!p.by) return ARMY.fort * .5; if (!this.F[p.by]) return ARMY.fort * p.works + (p.guns || 0); /* a trader: what it put there, in large ships of the Union */ const f = p.by, n = this.hops(f, p.site); return this.might(f, p.guard) + this.might(f, this.pool(f)) * (n === 0 ? .7 : n === 1 ? .35 : .1) + (n === 0 ? ARMY.home : ARMY.fort) * p.works * Math.sqrt(STRENGTH[f].worth); } // the ships at the place, some of those at home, and its guns
  strike(f) {
    const P = this.F[f]; if (this.day < P.rest || P.ships.length < 3) return; const [g] = this.goals(f); if (!g) { this.siege(f); return; } P.rest = this.day + ARMY.rest + Math.floor(this.r() * ARMY.rest); this.clash(f, g.p, g.out);
  }
  // two forces: the law of squares for the strength that is left (Lanchester), with luck from the dice
  clash(f, p, out) {
    const d = p.by, A = this.might(f, out) * (.55 + .9 * this.r()), near = this.F[d] ? this.pool(d).slice(0, Math.ceil(this.pool(d).length * (this.hops(d, p.site) === 0 ? .7 : .35))) : [], D = this.guards(p) * (.55 + .9 * this.r()), win = A > D, keep = Math.sqrt(Math.abs(A * A - D * D)) / Math.max(A, D), [wl, ll] = win ? [1 - keep, .65] : [1 - keep, .55], hurt = (x, l, part) => { let n = 0; for (const s of [...l]) if (this.r() < part) { this.sink(x, s, p.site, win ? f : d); n++; } return n; }, a = hurt(f, out, win ? wl * .7 : ll), b = this.F[d] ? hurt(d, [...p.guard, ...near], win ? ll : wl * .7) : 0;
    if (this.F[d]) { this.F[d].hit.set(f, this.day); this.F[f].hit.set(d, this.day); } this.say('fight', { f, foe: d, lack: this.lack(f, p.good), again: p.was === f, place: p.id, good: p.good, win, lost: [a, b] }); if (win) this.take(p, f); else p.works *= .8; return win;
  }
  take(p, by) { if (typeof p === 'string') p = this.places.find((q) => q.id === p); if (!p || p.by === by) return false; const was = p.by; this.free(p); p.by = by; p.works = Math.min(p.works, was ? ARMY.take : .3); if (this.F[by]) { this.F[by].took++; this.watch(p); } this.say('take', { f: by, from: was, place: p.id, good: p.good }); return true; }
  // no place is worth it, but an enemy is weak: ships before its capital. Nothing goes in or out
  siege(f) { const S = STYLE[f]; if (S.peace || f === 'spc') return; const A = this.might(f, this.pool(f)) * (1 - ARMY.keep), foe = [...this.foes[f]].filter((x) => this.F[x] && !this.F[x].blocked && this.might(x, this.F[x].ships) * 1.3 < A && this.hops(f, this.home[x]) <= (this.F[f].lit < .5 ? 1 : 9)); if (!foe.length) return; const x = this.pick(foe); this.F[f].rest = this.day + ARMY.rest * 2; this.block(x, f, ARMY.hold); }
  block(f, by, days) { this.F[f].blocked = { by, until: this.day + days }; if (by) this.F[f].hit.set(by, this.day); this.say('block', { f, by, days }); this.link?.block?.(f); }
  // the Xenoforms: nobody knows why they come
  guests() { if (this.r() >= XFT.chance) return; const p = this.pick(this.places.filter((q) => q.how !== 'wreck')); if (!p) return; p.works *= XFT.works; let n = 0; if (this.F[p.by]) for (const s of [...p.guard, ...this.pool(p.by)].slice(0, XFT.ships)) { this.sink(p.by, s, p.site); n++; } const dead = this.r() < XFT.dies; if (dead) this.wreck(p.site, STUDY.xft, p.by); this.say('xeno', { f: p.by, place: p.id, lost: n, dead }); }
  // a fickle faction looks at the others again: a friend has what it wants to buy, or is stronger than it
  choose(f) { const mine = this.might(f, this.F[f].ships); for (const g of this.fs) { if (g === f || g === 'mma' || this.tie(f, g)) continue; const sells = this.places.some((p) => p.by === g && ['gas', 'salvage', 'nevenite'].includes(p.good)), good = (sells ? .4 : .1) + (this.might(g, this.F[g].ships) > mine ? .45 : 0), war = this.r() > good, was = this.foes[f].has(g); if (war === was) continue; if (war) this.enemy(f, g); else { this.foes[f].delete(g); this.foes[g].delete(f); } this.say('turn', { f, about: g, war }); } }

  // ---------- the books
  credits() { return sum(this.fs, (f) => this.F[f].cr) + sum(this.others, (p) => p.cr); }
  balance() { const o = {}; for (const g of GOODS) { if (this.old(g)) continue; const b = this.book[g], stock = sum(this.fs, (f) => this.F[f].s[g]), moving = sum(this.moving, (m) => (m.g === g ? m.kg : 0)), held = sum(this.others, (p) => p.hold[g]); o[g] = { in: b.had + b.dug + b.made, stock, moving, held, used: b.used, lost: b.lost, kit: b.kit }; o[g].off = o[g].in - stock - moving - held - b.used - b.lost - b.kit; } return o; }
  // what a page or a decision reads: for each good price, stock in days, and what comes in
  view(f) { const P = this.F[f]; return { f, name: WHO[f], day: this.day, credits: P.cr, people: P.people, level: P.level, ships: P.ships.length, might: this.might(f, P.ships), short: this.short(f), blocked: P.blocked, lacks: P.lack || null, goods: Object.fromEntries(GOODS.map((g) => [g, { name: NAMES[g], kg: this.have(f, g), need: P.needs[g], days: this.cover(f, g), price: this.price(f, g) }])), places: this.places.filter((p) => p.by === f).map((p) => ({ id: p.id, good: p.good, body: p.body, rate: p.rate * p.works, left: p.left })) }; }
}

