// Construction, simulated. Rock is dug, refined and carried, crews put real sections together, and an attack takes real cells away. No drawing, no library, no clock of its own.
// Everything that lasts is one event at its end (a hold that fills, a flight, a seam). Nothing changes between events, so one jump and a thousand small steps give the same result. A picture reads t0 and t1 of each job.
// Mass is counted for each good: had + got + dug + made = stock + moving + work + standing + wreck + used + lost (see balance()). Kinds of standing: a cell of a section stands or it does not; what it holds is have[good][cell] of need[good][cell].
// const w = new Works({ seed }); const site = w.order({ plan, cells }); w.run(t); w.attack(site, {...}); w.send('plate', kg, site)
import { deposit, work, mine, EFFECT, ROCK } from './deposit.js';
import { Sim } from './sim.js';
import { gunShot, slugTime, GUN, SHIFT } from './battle.js';
import { PARTS } from './parts.js';
import { rough } from './blueprint.js';
import { DAY, GOODS, NAMES, RECIPE, FIELD, NEVENITE, LIGHT, PLACE, CRAFT, JET, DOCK, REFINE, GANG, TIER, LIFT, SITE, YARD, TEAM, LARGE, CUT, START, FLEET, REPLACE, TRADER, CRUISER, bill, kindOf } from './build-data.js';
export { DAY, GOODS, NAMES };
export const BUILD = ['plate', 'parts', 'supplies', 'fuel', 'nevenite'];
const dice = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const none = () => Object.fromEntries(GOODS.map((g) => [g, 0])), total = (o) => { let s = 0; for (const g in o) s += o[g]; return s; }, tonnes = (kg) => (kg < 1e4 ? `${Math.round(kg).toLocaleString('en-US')} kg` : `${Math.round(kg / 1000).toLocaleString('en-US')} t`), EPS = 1e-6;
// ---------- flight: speed up, coast, turn, brake (law). The same push all the way, so the time follows from the distance
export const legTime = (c, d) => { const { push: a, top: v } = CRAFT[c]; return d < v * v / a ? 2 * Math.sqrt(d / a) : d / v + v / a; };
export const legFuel = (c, d, kg) => { const { push: a, top: v } = CRAFT[c], dv = 2 * Math.min(v, Math.sqrt(d * a)); return kg * (Math.exp(dv / JET) - 1); }; // law: rocket equation. kg: mass at the end of the leg
// how far a craft is after s seconds of a leg, 0 to 1: for a picture
export const legAt = (c, d, s) => { const { push: a, top: v } = CRAFT[c], T = legTime(c, d), up = Math.min(v / a, T / 2); s = Math.max(0, Math.min(T, s)); const x = s < up ? a * s * s / 2 : s > T - up ? d - a * (T - s) ** 2 / 2 : a * up * up / 2 + a * up * (s - up); return x / d; };
// both ways: out with one load, back with another one. The tank for the way back counts as mass on the way out
export const tripFuel = (c, d, out, back) => { const m = CRAFT[c].dry, b = legFuel(c, d, m + back); return { out: legFuel(c, d, m + out + b), back: b }; };
// how far a section in flight is, 0 to 1. First the tug takes hold (HOLD of the time), then it speeds up, and it brakes to a stop at the seam. The simulation and the picture read the same line
export const HOLD = .2, legPart = (x) => { x = Math.max(0, (x - HOLD) / (1 - HOLD)); return x * x * (3 - 2 * x); };
export const RATE = LIGHT * EFFECT / ROCK; // kg/s of one miner

export class Works {
  constructor({ seed = 1, faction = 'exu', start = START, fleet = FLEET, field = FIELD, reserve = null } = {}) {
    this.seed = seed; this.faction = faction; this.r = dice(seed * 7919 + 101); this.t = 0; this.n = 0; this.heap = []; this.log = []; this.sites = []; this.craft = []; this.events = 0; this.ver = 0; this.hold = {}; this.kind = field; this.dug = 0; this.mining = 0; this.trips = 0; this.memo = null;
    this.book = Object.fromEntries(GOODS.map((g) => [g, { had: 0, got: 0, dug: 0, made: 0, used: 0, lost: 0 }])); this.base = { store: none(), line: { ore: null, ice: null } }; for (const g in start) { this.base.store[g] = start[g]; this.book[g].had = start[g]; }
    this.field = { ore: [], ice: [], nevenite: [] }; for (const k of ['ore', 'ice']) for (let i = 0; i < field[k].bodies; i++) this.rock(k); for (const k in fleet) for (let i = 0; i < fleet[k]; i++) this.craft.push({ id: this.craft.length, kind: k, state: 'idle', cargo: none(), tank: 0, burn: 0, t0: 0, t1: 0, from: 'base', to: 'base', d: 0 });
    this.reserve = reserve ?? (() => { const f = tripFuel('miner', PLACE.rocks, 0, CRAFT.miner.load); return f.out + f.back; })(); // the fuel for one trip to the ice. Nothing else may take it, so the works can always start again
  }
  say(kind, text, o) { this.log.push({ t: this.t, kind, text, ...o }); }
  rock(k) { const F = this.kind[k], b = deposit(F.kg[0] + (F.kg[1] - F.kg[0]) * this.r(), F.density, F.parts, `${k}${this.n++}`); this.field[k].push(b); return b; }
  // ---------- the clock
  at(dt, act, o) { const e = { t: this.t + dt, n: this.n++, act, o }, h = this.heap; let i = h.push(e) - 1; const less = (a, b) => a.t < b.t || (a.t === b.t && a.n < b.n); while (i) { const p = (i - 1) >> 1; if (!less(h[i], h[p])) break; [h[i], h[p]] = [h[p], h[i]]; i = p; } return e; }
  pop() { const h = this.heap, top = h[0], z = h.pop(); if (h.length) { h[0] = z; const less = (a, b) => a.t < b.t || (a.t === b.t && a.n < b.n); for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < h.length && less(h[c], h[m])) m = c; if (m === i) break; [h[i], h[m]] = [h[m], h[i]]; i = m; } } return top; }
  // runs to the time t. after(w, event): for tests. most: a brake for a page, so that one frame never does too much; returns false when it stopped early
  run(t, after = null, most = Infinity) { if (!this.woke) { this.woke = true; this.plan(); } while (this.heap.length && this.heap[0].t <= t) { if (most-- <= 0) return false; const e = this.pop(); if (e.o?.dead) continue; this.t = e.t; this.events++; this[e.act](e.o); this.plan(); after?.(this, e); } this.t = Math.max(this.t, t); return true; }
  next() { if (!this.woke) this.run(this.t); return this.heap.length ? this.heap[0].t : Infinity; }

  // ---------- orders. plan: a blueprint. cells: from cells(plan, mesh) or nothing (then a rough stand-in). at: the yard that builds a ship
  order({ plan, cells, at = null, name = plan?.name, mix } = {}) {
    const kind = plan ? kindOf(plan.id) : '', what = plan?.id.split('-')[2] || ''; if (!plan) return { ok: false, why: 'There is no plan for this.' }; if (/^capital/.test(what) || (/^colony/.test(what) && plan.capital)) return { ok: false, why: 'Nobody can order a new capital. It is where the faction began.' };
    if (kind === 'ship') { if (!at || at.kind !== 'yard') return { ok: false, why: 'Only a yard builds a ship.' }; if (at.slip) return { ok: false, why: 'The slip of this yard is not free.' }; }
    const C = cells || rough(plan), B = bill(plan, mix), n = C.cells.length, big = Math.max(1, Math.sqrt(B.kg / LARGE)), S = { ok: true, id: this.sites.length, kind, name, plan, C, bill: B, at, need: {}, have: {}, up: new Uint8Array(n), of: plan.sec.map(() => []), secs: plan.sec.map((s, i) => ({ i, s: s.there ? 'stands' : 'none', t0: 0, t1: 0, pile: null, part: 0, tier: Math.max(1, ...s.mods.map((m) => TIER[B.mods[m].tier])), hand: !!s.hand || !!at })), store: none(), gangs: at ? YARD.gangs : Math.round(SITE.gangs * big), jigs: Math.round(SITE.jigs * big), busy: 0, fly: null, tug: null, frames: [], wreck: [], cut: null, wait: {}, open: true, done: 0, ver: 0, from: this.t, shots: 0 };
    C.cells.forEach((c, i) => S.of[c.sec].push(i)); for (const g of BUILD) { S.need[g] = new Float64Array(n); S.have[g] = new Float64Array(n); }
    // what each cell needs: plate and small goods by its share of the section, a module where it sits
    plan.sec.forEach((s, k) => { const sum = S.of[k].reduce((q, i) => q + C.cells[i].kg, 0) || 1, b = B.secs[k], own = { plate: 0, parts: 0, supplies: 0, fuel: 0, nevenite: 0 }; for (const m of s.mods) for (const g in B.mods[m].need) { own[g] += B.mods[m].need[g]; S.need[g][C.mods[m]] += B.mods[m].need[g]; } for (const i of S.of[k]) { const q = C.cells[i].kg / sum; for (const g of BUILD) S.need[g][i] += (b[g] - own[g]) * q; } if (s.there) for (const i of S.of[k]) S.up[i] = 1; });
    if (at) { at.slip = S; at.ver++; } this.sites.push(S); this.say('order', `Order: ${name}. It needs ${tonnes(B.all.plate)} of plate${B.all.nevenite ? ` and ${tonnes(B.all.nevenite)} of nevenite` : ''}`, { site: S.id }); if (this.woke) this.plan(); return S;
  }
  // a structure that is there from the start, whole. Its goods count as had
  given(S) { for (const g of BUILD) { S.have[g].set(S.need[g]); for (const x of S.need[g]) this.book[g].had += x; } S.up.fill(1); for (const q of S.secs) { q.s = 'stands'; q.lack = null; } S.done = S.whole = this.t || 1e-9; S.ver++; return S; }
  // goods from the outside world: a trader brings them after the time of one flight
  send(good, kg, site) { const o = { good, kg, site, t0: this.t, t1: this.t + legTime('freighter', PLACE.site) }; (this.traders ??= []).push(o); this.at(o.t1 - o.t0, 'trader', o); this.say('trade', `${TRADER[0].toUpperCase() + TRADER.slice(1)} sends ${tonnes(kg)} of ${NAMES[good].toLowerCase()}`); return o; }
  trader(o) { this.traders.splice(this.traders.indexOf(o), 1); this.book[o.good].got += o.kg; (o.site ? o.site.store : this.base.store)[o.good] += o.kg; this.say('trade', `${tonnes(o.kg)} of ${NAMES[o.good].toLowerCase()} from ${TRADER}`); }

  // ---------- what is missing. For a site: its need, less what stands, what is in work and what lies in its store
  open(S) { const o = none(); if (!S.open) return o; for (const q of S.secs) { if (S.plan.sec[q.i].there) continue; const own = q.s === 'none' || q.s === 'stands' ? this.lack(S, q.i) : null; // the rest has its goods with it
      if (own) for (const g of BUILD) o[g] += own[g]; if (q.s === 'none' && !q.hand) o.fuel += this.lift(S, q.i); } return o; }
  lack(S, k) { const q = S.secs[k]; if (q.lack) return q.lack; const o = q.lack = none(); for (const i of S.of[k]) for (const g of BUILD) { const d = S.need[g][i] - S.have[g][i]; if (d > 0) o[g] += d; } return o; }
  lift(S, k) { return total(S.bill.secs[k]) * LIFT.fuel; }
  missing(S) { const o = this.open(S); for (const g of BUILD) { let have = S.store[g]; for (const c of this.craft) if (c.site === S) have += c.cargo[g]; if (this.traders) for (const q of this.traders) if (q.site === S && q.good === g) have += q.kg; o[g] = Math.max(0, o[g] - have); if (o[g] < EPS) o[g] = 0; } return o; }

  // ---------- one look over everything that is idle. It runs after each event
  plan() {
    this.ver++; for (const S of this.sites) if (S.open) this.crews(S); const miss = this.sites.map((S) => (S.open ? this.missing(S) : none())), want = none(); for (const m of miss) for (const g of BUILD) want[g] += m[g];
    for (const k of ['ore', 'ice']) this.line(k);
    // rock that the miners still have to bring. The base keeps some fuel for its craft
    const B = this.base.store, coming = none(); for (const c of this.craft) if (c.kind === 'miner' && c.state !== 'idle') coming[c.good] += c.want; for (const k of ['ore', 'ice']) coming[k] += B[k] + (this.base.line[k]?.kg || 0); const lean = this.reserve * 6; // the store wants fuel for six trips
    const net = (g, o, k) => Math.max(0, (want[g] + o - B[g]) / RECIPE[k][g] - coming[k]), ore = Math.max(net('plate', 0, 'ore'), net('parts', 0, 'ore')), ice = Math.max(net('fuel', lean, 'ice'), net('supplies', 0, 'ice')), nev = Math.max(0, (want.nevenite - B.nevenite) / NEVENITE.parts.nevenite - coming.nevenite), left = { ore, ice, nevenite: this.field.nevenite.length ? nev : 0 };
    for (const c of this.craft) if (c.kind === 'miner' && c.state === 'idle') { const low = B.fuel < this.reserve * 3 && left.ice > 0, k = low ? 'ice' : left.nevenite > 1 ? 'nevenite' : left.ice > left.ore * .7 ? 'ice' : left.ore > 1 ? 'ore' : left.ice > 1 ? 'ice' : null; if (!k || left[k] <= 1) continue; /* never a trip for a few kg of ordinary rock */ if (this.dig(c, k, Math.min(CRAFT.miner.load, k === 'nevenite' ? left[k] + 1 : Math.max(left[k], CRAFT.miner.load * .25)))) left[k] -= c.want; }
    for (const c of this.craft) if (c.kind === 'freighter' && c.state === 'idle') this.load(c, miss, want); // last: only when the miners have their orders does a freighter know if more goods come, or if a part of a load must do
  }
  // takes fuel for the way out and back. Only a trip to the ice may use the reserve
  fuel(c, d, out, back, last, cargo = 0) { const f = tripFuel(c.kind, d, out, back), sum = f.out + f.back; if (this.base.store.fuel - sum - cargo < (last ? 0 : this.reserve) - EPS) return false; this.base.store.fuel -= sum; c.tank = sum; c.out = f.out; c.back = f.back; c.d = d; return true; }
  leg(c, state, act, o) { c.state = state; c.t0 = this.t; c.t1 = this.t + legTime(c.kind, c.d); c.job = { c, ...o }; this.at(c.t1 - c.t0, act, c.job); }
  burn(c, kg) { c.tank -= kg; if (c.tank < 1e-3) { kg += c.tank; c.tank = 0; } this.book.fuel.used += kg; }

  // ---------- miners
  dig(c, k, kg) { if (!this.fuel(c, k === 'nevenite' ? NEVENITE.far : PLACE.rocks, 0, kg, k === 'ice')) return false; c.good = k; c.want = kg; c.from = 'base'; c.to = k; this.leg(c, 'out', 'reach'); return true; }
  reach({ c }) { this.burn(c, c.out); if (c.kind === 'freighter') { c.state = 'dock'; c.t0 = this.t; c.t1 = this.t + DOCK; c.job = { c }; this.at(DOCK, 'unload', c.job); return; } c.state = 'mine'; c.t0 = this.t; let F = this.field[c.good]; if (!F.length) { this.rock(c.good); F = this.field[c.good]; } const b = F[0]; c.body = b; c.was = b.kg;
    if (!b.opened) { b.opened = true; if (c.good === 'ore' && this.r() < NEVENITE.chance) this.find(); } const s = c.want / RATE; c.t1 = this.t + s; c.job = { c, s }; this.at(s, 'full', c.job); }
  find(kg = NEVENITE.kg[0] + (NEVENITE.kg[1] - NEVENITE.kg[0]) * this.r()) { const b = deposit(kg, NEVENITE.density, NEVENITE.parts, `nevenite${this.n++}`); this.field.nevenite.push(b); this.say('find', `A miner finds nevenite: ${tonnes(b.kg * NEVENITE.parts.nevenite)} in one rock`); return b; }
  full({ c }) { const F = this.field[c.good], hold = { kg: 0, goods: {} }; let left = c.want; while (left > EPS) { if (!F.length) this.rock(c.good); const m = work(F, hold, LIGHT, left / RATE, { room: c.want, r: this.r }); if (!m.kg) break; left -= m.kg; } for (const g in hold.goods) { c.cargo[g] += hold.goods[g]; this.book[g].dug += hold.goods[g]; } this.dug += hold.kg; this.mining += hold.kg / RATE; c.from = c.good; c.to = 'base'; this.leg(c, 'back', 'home'); }
  home({ c }) { this.burn(c, c.back); if (c.tank) { this.base.store.fuel += c.tank; c.tank = 0; } c.state = 'dock'; c.from = c.to = 'base'; c.t0 = this.t; c.t1 = this.t + DOCK; c.job = { c }; this.at(DOCK, 'empty', c.job); }
  empty({ c }) { for (const g of GOODS) { this.base.store[g] += c.cargo[g]; c.cargo[g] = 0; } c.state = 'idle'; c.good = null; c.want = 0; }
  // ---------- refinery: one line for each rock
  line(k) { const L = this.base.line, B = this.base.store; if (L[k] || B[k] < 1) return; const kg = Math.min(B[k], REFINE.batch); B[k] -= kg; L[k] = { k, kg, t0: this.t, t1: this.t + kg / REFINE.rate }; this.at(kg / REFINE.rate, 'refined', L[k]); }
  refined(o) { this.book[o.k].used += o.kg; for (const g in RECIPE[o.k]) { const m = o.kg * RECIPE[o.k][g]; this.book[g].made += m; this.base.store[g] += m; } this.base.line[o.k] = null; }

  // ---------- freighters: they go full, or with the last load, or with exactly what an idle site waits for
  load(c, miss, want) {
    for (let s = 0; s < this.sites.length; s++) { const S = this.sites[s], m = miss[s], all = total(m); if (!S.open || all < EPS) continue; const B = this.base.store, cap = CRAFT.freighter.load, take = none(); let room = cap; const free = (g) => (this.hold[g] ? 0 : Math.max(0, B[g] - (g === 'fuel' ? this.reserve * 2 : 0))), put = (g, kg) => { const q = Math.min(kg, m[g] - take[g], free(g) - take[g], room); if (q > 0) { take[g] += q; room -= q; } };
      put('nevenite', Infinity); for (const g in S.wait) put(g, S.wait[g]); const r0 = room; for (const g of BUILD) put(g, r0 * m[g] / all); for (const g of BUILD) put(g, Infinity); const kg = cap - room, idle = !S.busy && !S.fly && !this.craft.some((q) => q.site === S), slow = !this.base.line.ore && !this.base.line.ice && !this.craft.some((q) => q.kind === 'miner' && q.state !== 'idle' && q.state !== 'lost'), helps = idle && slow && Object.keys(S.wait).length && Object.entries(S.wait).every(([g, x]) => take[g] >= x - EPS);
      if (kg < EPS || !(kg >= cap * .999 || kg >= all - (m.nevenite - take.nevenite) - EPS /* nobody knows when nevenite comes, so the rest does not wait for it */ || helps)) continue; if (!this.fuel(c, PLACE.site, kg, 0, false, take.fuel)) return; /* the fuel in the hold is not there for the trip */ for (const g of BUILD) { B[g] -= take[g]; c.cargo[g] = take[g]; m[g] -= take[g]; want[g] -= take[g]; } c.site = S; c.from = 'base'; c.to = 'site'; this.trips++; this.leg(c, 'out', 'reach'); return; } }
  unload({ c }) { const S = c.site; for (const g of GOODS) { S.store[g] += c.cargo[g]; c.cargo[g] = 0; } S.ver++; c.site = null; c.last = S; c.from = 'site'; c.to = 'base'; this.leg(c, 'back', 'home'); }
  // a craft that is lost takes its cargo and its fuel with it. A new one comes from outside
  lose(c) { if (c.job) c.job.dead = true; for (const g of GOODS) { this.book[g].lost += c.cargo[g]; c.cargo[g] = 0; } this.book.fuel.lost += c.tank; c.tank = 0; c.site = null; c.good = null; c.want = 0; c.state = 'lost'; c.t0 = this.t; c.t1 = this.t + REPLACE.days * DAY; c.job = { c }; this.at(REPLACE.days * DAY, 'replace', c.job); this.say('loss', `A ${CRAFT[c.kind].name.toLowerCase()} is lost. Another one comes from ${REPLACE.from}`); if (this.woke) this.plan(); }
  replace({ c }) { c.state = 'idle'; c.from = c.to = 'base'; }

  // ---------- the site
  stands(S, k) { const q = S.secs[k].s; return q === 'stands' || q === 'repair'; }
  held(S, k, soon) { const P = S.plan, on = (j) => this.stands(S, j) || (soon && S.secs[j].s !== 'none'); if (P.sec[k].touch.some((j) => j !== k && on(j) && (soon || this.meets(S, k, j)))) return true; return !S.secs.some((q, j) => j !== k && on(j)) && k === S.secs.findIndex((q) => !this.stands(S, q.i)); } // nothing stands: the first one may begin
  // is there still a cell of j that a cell of k can be welded to? After an attack the seam can be gone
  meets(S, k, j) { for (const i of S.of[k]) for (const q of S.C.near[i]) if (S.C.cells[q].sec === j && S.up[q]) return true; return false; }
  has(S, need) { for (const g of BUILD) if (need[g] > S.store[g] + EPS) return false; return true; }
  take(S, need) { const p = none(); for (const g of BUILD) { p[g] = Math.min(need[g], S.store[g]); S.store[g] -= p[g]; if (S.store[g] < EPS * .01) { p[g] += S.store[g]; S.store[g] = 0; } } return p; }
  short(S, need) { for (const g of BUILD) { const d = need[g] - S.store[g]; if (d > EPS) S.wait[g] = Math.min(S.wait[g] ?? Infinity, d); } }
  job(S, q, s, dt, act) { q.s = s; q.t0 = this.t; q.t1 = this.t + dt; q.job = { S, q }; this.at(dt, act, q.job); S.ver++; }
  crews(S) {
    const was = Object.keys(S.wait).join(), P = S.plan; S.wait = {}; if (S.kind === 'ship' && !this.gives(S.at).slip) { S.wait.yard = 1; return; }
    // 1. repair before new work. It costs exactly what was lost
    for (const q of S.secs) { if (q.s !== 'stands' || S.busy >= S.gangs || P.sec[q.i].there) continue; const l = this.lack(S, q.i), kg = total(l); if (kg < EPS) continue; if (!this.has(S, l)) { this.short(S, l); continue; } q.pile = this.take(S, l); S.busy++; this.job(S, q, 'repair', Math.max(60, kg / GANG.repair * q.tier / 2), 'repaired'); }
    // 2. what is ready flies in, one at a time. Without a free way it goes in as loose plates
    for (const q of S.secs) { if (q.s !== 'ready' || !this.held(S, q.i)) continue; const s = P.sec[q.i], shut = !s.way || q.hand || q.part > 0 || s.block.some((b) => this.stands(S, b) || S.secs[b].s === 'weld' || S.secs[b].s === 'hand'); if (shut) { if (S.busy < S.gangs) { S.busy++; q.crew = 1; q.by = 'hand'; q.dur ??= total(q.pile) / GANG.place * q.tier * .5 + s.seam / GANG.weld; this.job(S, q, 'hand', q.dur * (1 - (q.part || 0)), 'welded'); } continue; } if (S.fly || S.secs.some((b) => b.s === 'back')) continue; S.fly = q; q.by = 'tug'; q.prev = S.tug ?? null; S.tug = q.i; this.job(S, q, 'fly', LIFT.turn + s.gone / LIFT.speed, 'landed'); }
    // 3. new sections. The lowest number first, but a section that lacks one good does not stop the others
    let parked = 0, jigs = 0, low = Infinity; for (const q of S.secs) { if (q.s === 'ready' || q.s === 'back') { parked++; low = Math.min(low, q.i); } if (q.s === 'jig') jigs++; }
    // force: an attack left a part that the order of the plan does not start from, and nothing can go on. Then the next section that has a hold goes in, and what loses its way because of it goes in as loose plates
    const begin = (force) => { for (const q of S.secs) { if (q.s !== 'none' || P.sec[q.i].there) continue; if (S.busy >= S.gangs || (!S.at && (jigs >= S.jigs || (parked >= S.jigs && q.i > low && !force)))) break; if (!this.held(S, q.i, !S.at && !force)) continue; let closes = false; for (let m = 0; m < q.i && !closes && !force; m++) if (S.secs[m].s === 'none' || S.secs[m].s === 'jig' || S.secs[m].s === 'ready' || S.secs[m].s === 'back' || S.secs[m].s === 'fly') closes = !!P.sec[m].block?.includes(q.i) && !S.secs[m].hand; if (closes) continue;
      const l = this.lack(S, q.i), need = { ...l }; if (!q.hand) need.fuel += this.lift(S, q.i); if (!this.has(S, need)) { this.short(S, need); continue; } q.pile = this.take(S, need); q.crew = Math.min(S.gangs - S.busy, Math.max(1, Math.ceil(total(l) / TEAM))); S.busy += q.crew; jigs++; q.by = q.hand ? 'hand' : 'tug'; if (S.at) { /* in the slip the arms build it where it belongs */ jigs--; q.dur = total(l) / (GANG.place * YARD.place * q.crew) * q.tier + P.sec[q.i].seam / (GANG.weld * YARD.place); this.job(S, q, 'hand', q.dur, 'welded'); continue; } q.slot = 0; while (S.frames[q.slot] != null && S.secs[S.frames[q.slot]].s.match(/jig|ready|fly|back|weld/)) q.slot++; q.was = S.frames[q.slot] ?? null; S.frames[q.slot] = q.i; /* which jig, and where it stood before */ this.job(S, q, 'jig', Math.max(120, P.sec[q.i].whole ? 600 : total(l) / (GANG.place * q.crew) * q.tier), 'made'); if (force) return; } };
    begin(false); if (!S.busy && !S.fly && !Object.keys(S.wait).length && !S.secs.some((q) => q.s === 'back')) begin(true);
    // the cutter works on the wreck
    if (S.wreck.length && !S.cut) this.saw(S);
    const now = Object.keys(S.wait).join(); if (now !== was && now && !S.busy && !S.fly) this.say('wait', `${S.name} waits for ${Object.keys(S.wait).map((g) => NAMES[g].toLowerCase()).join(' and ')}`, { site: S.id });
  }
  made({ S, q }) { q.s = 'ready'; q.t0 = q.t1 = this.t; S.busy -= q.crew; S.ver++; }
  backed({ q, S }) { q.s = 'ready'; q.t0 = q.t1 = this.t; S.ver++; } // the tug has put it back in the jig
  landed({ S, q }) { const f = Math.min(q.pile.fuel, this.lift(S, q.i)); q.pile.fuel -= f; this.book.fuel.used += f; q.flown = f; S.fly = null; S.busy++; q.crew = 1; /* a gang holds the section and welds it */ this.job(S, q, 'weld', Math.max(120, S.plan.sec[q.i].seam / (GANG.weld * 2) * q.tier), 'welded'); }
  welded({ S, q }) { S.busy -= q.crew; this.fill(S, q); q.s = 'stands'; for (const i of S.of[q.i]) S.up[i] = 1; for (const m of S.plan.sec[q.i].mods) this.say('part', `${S.plan.mods[m].name} is in place`, { site: S.id }); this.end(S); }
  repaired({ S, q }) { S.busy--; this.fill(S, q); q.s = 'stands'; for (const i of S.of[q.i]) S.up[i] = 1; this.end(S); }
  // the goods of the section go into its cells: each cell gets what it lacks. What is left over (fuel of a lift that was not flown) goes back to the store
  fill(S, q) { for (const g of BUILD) { let left = q.pile[g]; for (const i of S.of[q.i]) { const d = Math.min(left, Math.max(0, S.need[g][i] - S.have[g][i])); S.have[g][i] += d; left -= d; } S.store[g] += left; } q.pile = q.lack = null; q.part = q.flown = 0; q.dur = undefined; }
  end(S) { S.ver++; if (S.secs.some((q) => q.s !== 'stands') || S.secs.some((q) => !S.plan.sec[q.i].there && total(this.lack(S, q.i)) > EPS)) return; const first = !S.done; S.done ||= this.t; S.whole = this.t; this.say('done', first ? `${S.name} is complete` : `${S.name} is repaired`, { site: S.id }); if (S.kind === 'ship' && first) { S.open = false; S.gone = this.t; S.at.slip = null; S.at.ver++; } }
  // share of the kg that stands, by good or in all
  share(S, g) { let a = 0, b = 0; for (const k of g ? [g] : BUILD) { for (const x of S.have[k]) a += x; for (const x of S.need[k]) b += x; } return b ? a / b : 0; }

  // ---------- what a structure gives to its faction. A module works when its cell stands, holds what it needs, and has power
  works(S, kind) { return S.bill.mods.filter((m, i) => { const c = S.C.mods[i]; return (m.kind === kind || PARTS[m.id]?.kind === kind) && S.up[c] && BUILD.every((g) => S.have[g][c] >= S.need[g][c] * .6 - EPS); }); }
  gives(S) { const o = { slip: false, km2: 0, km: 0, why: '' }; if (!S) return o; const crew = this.works(S, 'crew').length + this.works(S, 'bridge').length + S.secs.filter((q) => q.s === 'stands' && S.plan.units[S.plan.sec[q.i].unit].kind === 'hab').length /* a turning habitat holds the crew */, on = this.works(S, 'reactor').length > 0;
    if (S.kind === 'yard') { o.slip = !!S.done && this.share(S) > .7; if (!o.slip) o.why = S.done ? 'The yard is damaged.' : 'The yard is not finished.'; }
    if (S.kind === 'def') { const guns = this.works(S, 'gun').filter((m) => PARTS[m.id].arm === 'rail'); if (!guns.length) o.why = 'No gun works.'; else if (!on) o.why = 'It has no power.'; else if (!crew) o.why = 'It has no crew.'; else { const shot = gunShot(Math.max(...guns.map((m) => PARTS[m.id].mw))); if (S.store.plate < shot.kg) o.why = 'It has no slugs.'; else { // half of the shots hit when the cruiser slips away by as much as a slug can correct
        const t = Math.sqrt(2 * (SHIFT.divert + CRUISER.half) / CRUISER.push); o.km = t * GUN.speed / 1000; o.km2 = Math.PI * o.km ** 2; o.t = slugTime(o.km * 1000); } } }
    return o; }

  // ---------- an attack: { hits, joules for each, from: [x, y, z] or nothing }. The damage model of the battle (sim.js) gets only the cells that stand, with their real kg
  model(S) { if (S.spec) return S.spec; const { cells, near } = S.C, unit = S.plan.units.map(() => []), loc = new Int32Array(cells.length); cells.forEach((c, i) => { loc[i] = unit[c.unit].push(i) - 1; }); const link = unit.map(() => new Map()); near.forEach((l, i) => { for (const j of l) { const a = cells[i].unit, b = cells[j].unit; if (a !== b) { let q = link[a].get(b); if (!q) link[a].set(b, q = []); q.push(cells[i].at); } } });
    const parent = unit.map(() => null), at = unit.map(() => [0, 0, 0]), seen = new Set([0]), todo = [0]; while (todo.length) { const a = todo.shift(); for (const [b, l] of link[a]) if (!seen.has(b)) { seen.add(b); todo.push(b); parent[b] = a; at[b] = [0, 1, 2].map((k) => l.reduce((s, p) => s + p[k], 0) / l.length); } } const live = unit.map((l, i) => i).filter((i) => unit[i].length && seen.has(i)), no = new Map(live.map((u, i) => [u, i]));
    S.spec = { live, unit, loc, spec: { fleet: this.faction, name: S.name, station: S.kind !== 'ship', len: S.plan.len, units: live.map((u) => { const U = S.plan.units[u], l = unit[u]; return { name: U.name, kind: U.kind, hold: U.kind === 'hab' ? 'hab' : U.kind === 'loose' ? 'loose' : S.kind === 'ship' ? 'tear' : 'frame', parent: parent[u] == null ? null : no.get(parent[u]), at: U.at || at[u], axis: U.ax || [1, 0, 0], w: 0, s: l.reduce((s, i) => s + cells[i].s, 0) / l.length, cells: l.map((i) => cells[i].at), near: l.map((i) => near[i].filter((j) => cells[j].unit === u).map((j) => loc[j])), r: 8, mods: S.plan.mods.map((m, i) => ({ kind: m.kind === 'missiles' || m.kind === 'reactor' || m.kind === 'tank' ? m.kind : 'other', name: m.name, cell: loc[S.C.mods[i]], id: i, r: 6 })).filter((m) => cells[S.C.mods[m.id]].unit === u), cans: 0 }; }) } }; return S.spec; }
  attack(S, o = {}) { this.raid({ S, hits: 6, joules: 6e8, ...o }); this.plan(); }
  // the same, later. It is an event, so it falls at the same moment in every run
  threaten(S, dt, o = {}) { return this.at(dt, 'raid', { S, hits: 6, joules: 6e8, ...o }); }
  raid({ S, hits, joules, from }) {
    // the crews leave the open work first: seams and repairs stop, a tug flies an open section back to the jig, and plates that are placed stay (part: how much of the work is done)
    for (const q of S.secs) { const part = q.t1 > q.t0 ? Math.min(1, (this.t - q.t0) / (q.t1 - q.t0)) : 1; if (q.s === 'fly' || q.s === 'weld') { q.job.dead = true; if (q.s === 'fly') { S.fly = null; q.from = legPart(part); } else { S.busy -= q.crew; q.from = 1; const f = Math.min(q.flown || 0, S.store.fuel); S.store.fuel -= f; q.pile.fuel += f; q.flown = 0; } this.job(S, q, 'back', LIFT.turn * .5 + q.from * S.plan.sec[q.i].gone / LIFT.speed, 'backed'); }
      if (q.s === 'hand') { q.job.dead = true; S.busy -= q.crew; q.s = 'ready'; q.part = (q.part || 0) + (1 - (q.part || 0)) * part; } if (q.s === 'repair') { q.job.dead = true; S.busy--; for (const g of BUILD) S.store[g] += q.pile[g]; q.pile = null; q.s = 'stands'; } }
    const n = S.up.reduce((a, b) => a + b, 0), hit = { t: this.t, at: [], pieces: [], lost: none(), broken: none() }; S.hit = hit; S.ver++; if (!n) return; const { spec, live, unit, loc } = this.model(S), kg = live.map((u) => Float64Array.from(unit[u], (i) => { let m = 0; for (const g of BUILD) m += S.have[g][i]; return Math.max(m, 1); })), seed = 1 + Math.floor(this.r() * 1e6), key = `${S.id}|${this.t}|${hits}|${joules}|${seed}|${n}`, old = this.memo?.get(key), sim = old || new Sim({ ...spec, units: spec.units.map((u) => ({ ...u, mods: u.mods.map((m) => ({ ...m })) })) }, seed, { up: live.map((u) => Uint8Array.from(unit[u], (i) => S.up[i])), kg }); /* memo: a film that tells the same story again takes the result it has */ sim.held = true;
    const stand = []; S.up.forEach((u, i) => { if (u) stand.push(i); }); const dir = from || (() => { const a = this.r() * 6.283, h = this.r() * 1.2 - .6; return [Math.cos(a), h, Math.sin(a)]; })(), l = Math.hypot(...dir), F = dir.map((x) => -x / l);
    for (let k = 0; k < hits; k++) { const c = S.C.cells[stand[Math.floor(this.r() * stand.length)]].at, far = S.plan.len * 1.5, p = c.map((x, j) => x - F[j] * far); hit.at.push(c); if (!old) sim.strike({ from: p, dir: F, depth: Infinity }, joules); } hit.dir = F; for (let i = 0; !old && i < 900 && (i < 30 || sim.busy); i++) sim.step(); this.memo?.set(key, sim);
    for (const q of S.secs) q.lack = null;
    // what is left: a cell that is gone is debris, a cell in another body is wreck, and damage takes its share out of a cell that stands
    const wreck = [], gone = []; live.forEach((u, q) => { const U = sim.units[q]; unit[u].forEach((i, j) => { if (!S.up[i]) return; const o = U.own[j]; if (o < 0) gone.push(i); else if (sim.chunks[o].body !== sim.main) wreck.push([i, sim.chunks[o].body.id]); else if (U.dmg[j] > .02) for (const g of BUILD) { const d = S.have[g][i] * Math.min(1, U.dmg[j]); S.have[g][i] -= d; this.book[g].lost += d; hit.lost[g] += d; } }); });
    const drop = (i, to) => { S.up[i] = 0; for (const g of BUILD) { const d = S.have[g][i]; S.have[g][i] = 0; if (to) to[g] += d; else { this.book[g].lost += d; hit.lost[g] += d; } } }; for (const i of gone) drop(i, null); const by = new Map(), piece = (id) => { let p = by.get(id); if (!p) by.set(id, p = { cells: [], kg: none(), v: id >= 0 ? sim.bodies[id].v.map((x, k) => x - sim.main.v[k]) : [0, 0, 0], o: id >= 0 ? [...sim.bodies[id].o] : [0, 0, 0] }); return p; }; for (const [i, id] of wreck) { const p = piece(id); p.cells.push(i); drop(i, p.kg); }
    // what hangs together over real contact? The largest part is the structure (or the part with the standing unit), the rest is wreck
    const seen = new Int32Array(S.up.length).fill(-1), groups = []; for (let i = 0; i < seen.length; i++) if (S.up[i] && seen[i] < 0) { const g = [i]; seen[i] = groups.length; for (let k = 0; k < g.length; k++) for (const j of S.C.near[g[k]]) if (S.up[j] && seen[j] < 0) { seen[j] = groups.length; g.push(j); } groups.push(g); } const mass = (g) => g.reduce((s, i) => s + BUILD.reduce((q, b) => q + S.have[b][i], 0) + (S.plan.sec[S.C.cells[i].sec].there ? 1e15 : 0), 0); groups.sort((a, b) => mass(b) - mass(a)); groups.slice(1).forEach((g, k) => { const p = piece(-1 - k); for (const i of g) { p.cells.push(i); drop(i, p.kg); } });
    for (const p of by.values()) { const m = total(p.kg); if (m < EPS) continue; const parts = {}; for (const g of BUILD) if (p.kg[g] > 0) { parts[g] = p.kg[g]; hit.broken[g] += p.kg[g]; } const b = deposit(m, 7800, parts, `wreck${this.n++}`); p.body = b; p.t = this.t; S.wreck.push(p); hit.pieces.push(p); }
    for (const q of S.secs) if (this.stands(S, q.i) && !S.plan.sec[q.i].there && !S.of[q.i].some((i) => S.up[i])) q.s = 'none'; S.whole = 0; this.say('attack', `Attack on ${S.name}: ${tonnes(total(hit.lost))} destroyed, ${tonnes(total(hit.broken))} broken off`, { site: S.id });
  }
  // ---------- salvage: the cutter takes the wreck apart until it is gone. The rest of it is lost
  saw(S) { const p = S.wreck[0], kg = Math.min(p.body.kg, CUT.batch), dt = kg / (CUT.watts * EFFECT / ROCK); S.cut = { S, p, kg, t0: this.t, t1: this.t + dt, was: p.body.kg }; this.at(dt, 'sawn', S.cut); }
  sawn(o) { const { S, p, kg } = o, m = mine(p.body, CUT.watts * (o.t1 - o.t0) * 1.0000001, { room: kg }); for (const g in m.goods) { const back = m.goods[g] * CUT.back[g]; S.store[g] += back; this.book[g].lost += m.goods[g] - back; S.saved = (S.saved || 0) + back; } S.cut = null; S.ver++; if (m.done) { S.wreck.splice(S.wreck.indexOf(p), 1); p.end = this.t; if (!S.wreck.length) this.say('salvage', `The wreck of ${S.name} is gone. ${tonnes(S.saved)} came back`, { site: S.id }); } }

  // ---------- the books: for each good where every kg is
  balance() { const out = {}; for (const g of GOODS) { const b = this.book[g], o = { in: b.had + b.got + b.dug + b.made, stock: this.base.store[g], moving: 0, work: 0, standing: 0, wreck: 0, used: b.used, lost: b.lost }; for (const c of this.craft) o.moving += c.cargo[g] + (g === 'fuel' ? c.tank : 0); const L = this.base.line[g]; if (L) o.work += L.kg; for (const S of this.sites) { o.stock += S.store[g]; for (const q of S.secs) if (q.pile) o.work += q.pile[g]; if (S.have[g]) for (const x of S.have[g]) o.standing += x; for (const p of S.wreck) o.wreck += p.body.kg * (p.body.parts[g] || 0); } o.off = o.in - (o.stock + o.moving + o.work + o.standing + o.wreck + o.used + o.lost); out[g] = o; } return out; }
  // cells that stand without a way to the largest group: must always be 0
  floating(S) { const seen = new Uint8Array(S.up.length), n = S.up.reduce((a, b) => a + b, 0); let best = 0; for (let i = 0; i < seen.length; i++) if (S.up[i] && !seen[i]) { const g = [i]; seen[i] = 1; for (let k = 0; k < g.length; k++) for (const j of S.C.near[g[k]]) if (S.up[j] && !seen[j]) { seen[j] = 1; g.push(j); } best = Math.max(best, g.length); } return n - best; }
}
