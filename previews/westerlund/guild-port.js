// Market Street, a station of the Spacers Guild: the rules of one visit. Pure: no drawing, no page, no dice.
//   const g = new Visit();  g.run(minutes)    ships come, unload and go; stock and prices move
//   berth:   g.queue()  g.skip()  g.dock()
//   deal:    g.put(good, kg)  > 0: you give, < 0: you take.  g.sum(tab) says who gives what.  g.shake(tab) closes it. tab: the difference is written down, no money moves
//   favors:  g.tab[family] in credits: above 0 they owe you. Each FAVOR of it is one favor, and g.use(family) spends one
//   yard:    g.bill(id)  g.repair(ids)  g.night(id)      (new parts: guild-dock.js)      hall: g.hire(id, favor)      office: g.take()  g.ask()  g.settle(family)
// Prices: the base of eco-data.js, the curve of eco.js and FAVOUR of leaders-data.js. The tab and the favors are new and an idea: the Maintainer has not judged them
import { BASE, MARKET } from './eco-data.js';
import { FAVOUR } from './leaders-data.js';
import { PARTS } from './parts.js';
import { GOODS, HANDS, JOB, PEOPLE, PLACES, ROUND, START, STOCK, VISITS } from './guild-data.js';
import { COME, LEAVE } from './guild-ways.js'; // a second of the page is a minute here

export const HELP = .75; // share of the price of a repair that is left when your own people do half of the work
export const FAVOR = 2500, TRUST = 3, FEE = 40;                      // cr in one favor. Favors that a family lets you owe. The cheap berth of the Guild (decision 11 of the ports), cr
const { k: K, least: LO, most: HI, fee: SHARE } = MARKET, X0 = HI ** (-1 / K), X1 = LO ** (-1 / K);
export { SHARE };                                                     // 3 %: the share of the Guild in each trade that is paid in money
// what a good costs when the station has x of what it wants: the same curve as phi() in eco.js. area(): the sum under it, so one big deal costs the same as many small ones
export const curve = (x) => (x <= X0 ? HI : x >= X1 ? LO : x ** -K);
const part = (x) => x ** (1 - K) / (1 - K), area = (x) => (x <= X0 ? HI * x : HI * X0 + (x >= X1 ? part(X1) - part(X0) + LO * (x - X1) : part(x) - part(X0)));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const family = (good) => FAVOUR.care[good];
export const liking = (f) => { const v = PEOPLE[f].like; return 1 - (v > 0 ? FAVOUR.friend : FAVOUR.cold) * clamp(v / FAVOUR.full, -1, 1); }; // what you pay there, times this
export const plural = (f) => (f === 'Castellane' ? 'Castellanes' : `${f}s`);
const flat = (l) => l.map((v) => ({ ...v }));

export class Visit {
  constructor() {
    this.t = 0; this.credits = START.credits; this.hold = Object.fromEntries(Object.keys(GOODS).map((g) => [g, START.hold[g] || 0]));
    this.stock = Object.fromEntries(Object.keys(GOODS).map((g) => [g, STOCK[g] * GOODS[g].want])); this.was = [{ ...this.stock }];
    this.tab = Object.fromEntries(Object.keys(PEOPLE).map((f) => [f, 0])); this.plan = {}; this.here = {};    // here: what you bought on this visit, [kg, cr]
    this.state = 'asks'; this.first = false; this.places = flat(PLACES); this.crew = START.people; this.hired = []; this.job = null; this.told = false; this.log = [];
    this.bar = { feel: { tamune: 0, brenwyn: 0 }, truth: null, team: null, raein: null, koa: null }; // what you said in the bar, and what came of it (guild-bar.js)
    this.t = -60; this.run(60); this.t = 0; // the hour before you came, so that a price has a way behind it
  }
  get clock() { return this.when(this.t); }
  when(t) { const m = START.time + Math.floor(t); return { day: START.day + Math.floor(m / 1440), text: `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }; }

  // ---- the ships at the four berths. A ship is there from `in` to `out` of its round
  phase(v, t = this.t) { if (v.once) return t < v.in ? null : t < v.out ? (t - v.in) / (v.out - v.in) : null; const x = ((t - v.in) % ROUND + ROUND) % ROUND; return x < v.out - v.in ? x / (v.out - v.in) : null; }
  // once you go first, the ship that was before you waits until your berth is free again: it stays away on this visit
  there(v, t = this.t) { return this.first && v.once && v.in > this.cut ? null : this.phase(v, t); }
  berths() { return [1, 2, 3, 4].map((n) => { const v = VISITS.find((q) => q.berth === n && this.there(q) != null); return n === 1 && this.state === 'docked' ? { n, mine: true } : { n, ship: v || null, done: v ? this.there(v) : 0 }; }); }
  run(minutes) {
    for (let left = minutes; left > 1e-9;) { const dt = Math.min(1, left); left -= dt;
      for (const v of VISITS) { if (this.there(v) == null) continue; const k = dt / (v.out - v.in); for (const g in v.brings) this.stock[g] += v.brings[g] * k; for (const g in v.takes) this.stock[g] = Math.max(0, this.stock[g] - v.takes[g] * k); }
      // the people of the station use and make goods, so that a round of ships leaves the stores as they were
      for (const g in this.stock) { const goal = STOCK[g] * GOODS[g].want; this.stock[g] += (goal - this.stock[g]) * dt / 900; }
      const five = Math.floor(this.t / 5); this.t += dt; if (Math.floor(this.t / 5) !== five) { this.was.push({ ...this.stock }); if (this.was.length > 13) this.was.shift(); } }
  }

  // who comes and who goes right now: a visitor needs the first COME minutes of its stay to come in and the last LEAVE ones to go, so its berth is empty when it is `out`. s: minutes since it came into sight, or since it let go. left: minutes until it is done
  moves(t = this.t) { return VISITS.flatMap((v) => { const k = this.there(v, t); if (k == null) return []; const e = k * (v.out - v.in), left = v.out - v.in - e; return e < COME ? [{ v, comes: true, s: e, left: COME - e }] : left < LEAVE ? [{ v, comes: false, s: LEAVE - left, left }] : []; }); }
  // minutes until the next ship begins to come or to go
  next(t = this.t) { let n = 1e9; for (const v of VISITS) if (!(this.first && v.once && v.in > this.cut)) for (const a of [v.in, v.out - LEAVE]) { const d = v.once ? a - t : ((a - t) % ROUND + ROUND) % ROUND; if (d > 1e-6 && d < n) n = d; } return n; }
  // the ships that come or go in the next minutes
  soon(min) { return VISITS.filter((v) => [0, .25, .5, .75, 1].some((q) => this.moves(this.t + min * q).some((m) => m.v === v))); }

  // ---- the berth
  queue() { const now = VISITS.filter((v) => v.once && this.there(v) != null), next = VISITS.filter((v) => v.once && v.in > this.t && !(this.first && v.in > this.cut)), last = [...now, ...next].sort((a, b) => a.out - b.out).at(-1); return { ahead: [...now, ...next], wait: last ? Math.max(0, Math.ceil(last.out - this.t)) : 0 }; }
  // is anybody left whom you could pass? Who lies in the berth already stays there
  passes() { return !this.first && VISITS.some((v) => v.once && v.in > this.t); }
  skip() { if (!this.passes()) return no('You’re next already.'); const r = this.owe('Halloran'); if (!r.ok) return r; this.cut = this.t; this.first = true; return yes('You’re next. You owe the Hallorans one.'); }
  dock() { if (this.state === 'docked') return no('You’re docked already.'); if (this.queue().wait) return no('Somebody is still in your berth.'); if (this.credits < FEE) return no('You can’t pay for the berth.'); this.credits -= FEE; this.state = 'docked'; return yes('Docked.'); }

  // ---- prices. rate(): cr for 1 kg, now. trend: how it moved in the last hour
  rate(g) { return BASE[g] * curve(this.stock[g] / GOODS[g].want); }
  trend(g) { return curve(this.stock[g] / GOODS[g].want) / curve(this.was[0][g] / GOODS[g].want) - 1; }
  usual(g) { return this.rate(g) / BASE[g] - 1; }
  room() { let n = 0; for (const g in this.hold) if (g !== 'nevenite') n += this.hold[g]; return START.room - n; }
  // the most that you can give, and take, of one good beside the rest of the plan. A family sells at most half of what it has
  most(g) { let free = this.room(); for (const q in this.plan) if (q !== g && q !== 'nevenite') free += this.plan[q]; const all = g === 'nevenite' ? START.tank - this.hold[g] : Math.max(0, free); return { give: Math.floor(this.hold[g]), take: Math.floor(Math.max(0, Math.min(this.stock[g] / 2, all))) }; }
  // why a plan is too much, in a few words. m: most(g)
  over(g, kg, m) { return kg > m.give ? `You don’t have that much ${GOODS[g].name.toLowerCase()}.` : -kg > m.take ? (-kg > this.stock[g] / 2 ? `There isn’t that much ${GOODS[g].name.toLowerCase()} left.` : `You don’t have room for that much ${GOODS[g].name.toLowerCase()}.`) : ''; }
  // the station goes on while you think: a plan never holds more than there is
  trim() { for (const g in this.plan) this.put(g, this.plan[g]); }
  put(g, kg) { const m = this.most(g), n = Math.round(clamp(kg, -m.take, m.give)); if (n) this.plan[g] = n; else delete this.plan[g]; return n; }
  // cr for this many kg. What you bought here on this visit comes back for what you paid at the most: so nobody lives from standing at a table
  worth(g, kg) {
    const w = GOODS[g].want, s = this.stock[g], raw = Math.abs(area((s + kg) / w) - area(s / w)) * w * BASE[g]; if (kg < 0) return raw * liking(family(g));
    const [n, paid] = this.here[g] || [0, 0], back = Math.min(kg, n); return back ? Math.min(raw * back / kg, paid * back / n) + raw * (kg - back) / kg : raw;
  }
  // how the deal stands, family by family. net: above 0 they pay you. On the tab the Guild takes no share, because no money moves
  sum(tab = false) {
    const by = {}, lines = []; let all = 0, share = 0; for (const g in this.plan) { const kg = this.plan[g], v = this.worth(g, kg), f = family(g), cut = tab ? 0 : v * SHARE; share += cut; (by[f] ??= { net: 0 }).net += kg > 0 ? v - cut : -v - cut; lines.push({ good: g, kg, cr: v, family: f }); }
    for (const f in by) { by[f].net = Math.round(by[f].net); by[f].after = this.tab[f] + (tab ? by[f].net : 0); all += by[f].net; }
    const much = lines.map((l) => this.over(l.good, l.kg, this.most(l.good))).find(Boolean); const deep = tab && Object.keys(by).find((f) => by[f].after < -FAVOR * TRUST), rich = tab && Object.keys(by).find((f) => by[f].after > FAVOR * TRUST); // nobody wants to owe a stranger more than TRUST favors
    return { by, lines, net: all, share: Math.round(share), why: !lines.length ? 'Nothing is on the table.' : much ? much : deep ? `The ${plural(deep)} won’t let you owe them that much.` : rich ? `The ${plural(rich)} won’t owe a stranger that much.` : !tab && this.credits + all < 0 ? 'You don’t have that much money.' : '' };
  }
  // the goods change hands. cr: what they were worth in this deal
  move(g, kg, cr) { const h = this.here[g] ??= [0, 0]; if (kg < 0) { h[0] -= kg; h[1] += cr; } else { const back = Math.min(kg, h[0]); if (back) { h[1] *= 1 - back / h[0]; h[0] -= back; } } this.hold[g] -= kg; this.stock[g] += kg; }
  shake(tab = false) {
    const s = this.sum(tab); if (s.why) return no(s.why);
    for (const { good: g, kg, cr } of s.lines) this.move(g, kg, cr);
    if (tab) for (const f in s.by) this.tab[f] += s.by[f].net; else this.credits += s.net; this.plan = {}; this.log.push(s); return yes('Done.', { sum: s });
  }

  // ---- favors. The tab never turns into money; it can only be paid by you
  favors(f) { return Math.trunc(this.tab[f] / FAVOR); }
  owe(f) { if (this.tab[f] - FAVOR < -FAVOR * TRUST) return no(`You owe the ${plural(f)} enough already.`); this.tab[f] -= FAVOR; return yes(); }
  settle(f) { const n = -this.tab[f]; if (n <= 0) return no('You owe them nothing.'); if (this.credits < n) return no('You don’t have that much money.'); this.credits -= n; this.tab[f] = 0; return yes(`You’re even with the ${plural(f)}.`); }

  // ---- the yard. Money and hours for what is broken: half of the price of the part, times the broken share
  place(id) { return this.places.find((p) => p.id === id); }
  bill(id) { const p = this.place(id); return p.hurt ? { cr: Math.round(PARTS[p.part].cost * p.n * p.hurt * .5 * (this.bar.team === id ? HELP : 1) / 10) * 10, h: Math.max(1, Math.round(p.hurt * 12)) } : { cr: 0, h: 0 }; }
  // what the money covers: the cheapest first, so that most parts work again
  covers(money = this.credits, only = null) { const l = []; for (const p of this.places.filter((q) => q.hurt && (!only || only.includes(q.id))).sort((a, b) => this.bill(a.id).cr - this.bill(b.id).cr)) { const c = this.bill(p.id).cr; if (c <= money) { money -= c; l.push(p.id); } } return l; }
  // the crews work side by side, so the longest job counts. The hours pass
  repair(ids) { const l = ids.filter((id) => this.place(id).hurt), cr = l.reduce((n, id) => n + this.bill(id).cr, 0), h = Math.max(0, ...l.map((id) => this.bill(id).h)); if (!l.length) return no('Nothing there is broken.'); if (cr > this.credits) return no('You don’t have that much money.'); this.credits -= cr; for (const id of l) this.place(id).hurt = 0; this.run(h * 60); return yes(`Repaired. It took ${h} ${h === 1 ? 'hour' : 'hours'}.`, { cr, h }); }
  night(id) { if (!this.place(id).hurt) return no('Nothing there is broken.'); if (this.bill(id).cr > FAVOR * 1.2) return no('That’s more than one night of work.'); const r = this.owe('Castellane'); if (!r.ok) return r; const { h } = this.bill(id); this.place(id).hurt = 0; this.run(h * 60); return yes('Repaired by morning.'); }

  // ---- the crew hall. A family can vouch: then no fee is paid, and you owe them one
  beds() { return START.beds - this.crew; }
  hire(id, favor = false, fee = null) { const p = HANDS.find((q) => q.id === id), cost = fee ?? p.fee; if (this.hired.includes(id)) return no('They’re aboard already.'); if (this.crew >= START.beds) return no('You have no free bed.'); if (favor) { if (p.fee > FAVOR * 1.2) return no(`Nobody vouches for ${p.name.split(' ')[0]} at that price.`); const r = this.owe(p.by); if (!r.ok) return r; } else { if (cost > this.credits) return no('You don’t have that much money.'); this.credits -= cost; } this.hired.push(id); this.crew++; return yes(`${p.name} comes aboard.`); }

  // ---- the office: one mission, and what the Vargas know about it
  take() { if (this.job) return no('You took it already.'); this.job = 'open'; return yes('It’s yours.'); }
  ask() { if (this.told) return no('They told you.'); const r = this.owe('Varga'); if (!r.ok) return r; this.told = true; return yes(JOB.known); }
  // the one who ran away from there knows the way in, so with them the job is as hard as the Hallorans think
  rank() { return this.bar.koa === 'aboard' ? { rank: JOB.rank, sure: 1, guide: true } : this.told ? { rank: JOB.true, sure: 1 } : { rank: JOB.rank, sure: JOB.sure }; }
}
const yes = (say = '', more = {}) => ({ ok: true, say, ...more }), no = (say) => ({ ok: false, say });
