// The economy on top of the building war: one clock, two ledgers. War (build-war.js) digs, refines, carries and builds; Economy (eco.js) adds the five new goods, prices, trade and the war for places.
//   const w = new EcoWar({ seed: 1, list: ['exu', 'gfd', 'jsn'], plans: await plansOf(list) }); w.run(40 * DAY)     w.war: the building war. w.eco: the economy
//   w.order({ by, what, place })     as War.order(), but the electronics and rare metals that the plan needs must be in stock. They are put aside until the work ends: { ok, id, kit } or { ok: false, why, lacks }
//   new EcoWar({ ..., owners: { player: { at: [x, y, z], style: 'nmb', slips: 0, credits: 1e6 } } })     somebody who is no faction and builds too. w.eco.T.player: its purse and hold. w.move('player', 'plate', kg): out of the hold into its store in War, or back (kg < 0)
//   w.kit(plan, by)                  what a ship or a structure needs of the new goods, kg
// The old goods lie in the store of War. Only what no site there waits for is for sale (spare() in build.js), and miners dig for the store as well (goal).
// A kit takes the place of machine parts: when the work ends, the same kg of ordinary parts go back to the store. So each kg is counted one time. Repairs use ordinary parts only.
// A small ship may leave the slip without its kit: then it has basic modules only (plain). Its frame in War is the same; what it does in a fight is less (PLAIN in eco-data.js).
import { War } from './build-war.js';
import { DAY } from './build.js';
import { START, STYLE as BUILDS, MIX, SOVYARD, bill, kindOf } from './build-data.js';
import { Economy } from './eco.js';
import { inside, WIRE, OLD } from './eco-data.js';
import { SITES, STYLE } from './intel-data.js';
import { PARTS } from './parts.js';
export const WIDE = 1.5e7;                                              // sample: m for 1 on the map of SITES
const GOAL = { plate: .5, parts: .5, supplies: .5, fuel: .5 };          // share of the wanted stock of the economy that the miners keep in the store
export class EcoWar {
  constructor({ seed = 1, list = Object.keys(BUILDS), plans, factions = {}, owners = {}, build = true, ...o } = {}) {
    const home = (f) => SITES.find((s) => s[3] === f), at = Object.fromEntries(list.map((f) => [f, { at: [home(f)[1] * WIDE, 0, home(f)[2] * WIDE], sovereign: false, ...factions[f] }])); for (const f in owners) if (!BUILDS[owners[f].style || f]) throw new Error(`${f} needs a style: the faction whose plans it uses.`); for (const f in owners) at[f] = { sovereign: false, slips: 0, start: { fuel: START.fuel, supplies: 0, plate: 0, parts: 0, nevenite: 0 }, ...owners[f] };
    this.war = new War({ seed, factions: at, plans }); this.kits = new Map(); this.memo = new Map(); this.build = build; this.day = 0; this.back4 = 0; /* kg of parts that kits have given back */ const war = this.war;
    this.eco = new Economy({ seed, factions: list, ...o, link: { have: (f, g) => war.w[f].spare(g), add: (f, g, kg) => { war.sync(); return war.w[f].give(g, kg); }, level: (f, l) => war.tech(f, l), fell: (id) => war.fell(id), block: (f) => war.strike(f), yards: (f) => this.yards(f) } });
    for (const f in owners) this.eco.trader(owners[f].credits ?? 0, f);
    war.on = (e) => { if (e.id && ['ship', 'craft', 'done', 'cancel', 'dead'].includes(e.kind) && this.kits.has(e.id)) (this.ended ??= []).push(e); }; this.goals();
  }
  // miners dig for the market only when there is one
  goals() { if (this.eco.trade) for (const f of this.eco.fs) { const P = this.eco.F[f]; this.war.w[f].goal = Object.fromEntries(Object.entries(GOAL).map(([g, k]) => [g, P.want[g] * k])); } }
  run(t) { while ((this.day + 1) * DAY <= t + 1e-6) { this.war.run((this.day + 1) * DAY); this.settle(); this.day++; this.eco.step(); this.goals(); } this.war.run(t); this.settle(); return this; }
  kit(plan, by) { const k = `${by}:${plan.id}`; if (!this.memo.has(k)) { const mix = { ...MIX[kindOf(plan.id)] }; for (const g in BUILDS[this.war.of4[by]].mix) mix[g] *= BUILDS[this.war.of4[by]].mix[g]; const b = bill(plan, mix), o = { electronics: b.all.plate * (WIRE[kindOf(plan.id)] || WIRE.ship), rare: 0 }; for (const m of b.mods) if (m.id && PARTS[m.id].mass) { const q = inside(m.id), n = m.kg / (PARTS[m.id].mass * 1000); o.electronics += q.electronics * n; o.rare += q.rare * n; } this.memo.set(k, o); } return this.memo.get(k); }
  // the new goods of an owner: the store of a faction, or the hold of a trader
  has(by, g) { return this.eco.F[by] ? this.eco.have(by, g) : this.eco.T[by].hold[g]; }
  put(by, g, kg) { if (this.eco.F[by]) this.eco.add(by, g, kg); else this.eco.T[by].hold[g] += kg; }
  move(by, g, kg) { const p = this.eco.T[by], w = this.war.w[by]; if (!p || !w || !OLD.includes(g) || !Number.isFinite(kg) || (kg > 0 ? kg > this.eco.clean(p, g) : -kg > w.spare(g) || -kg > this.eco.free4(p))) return false; this.war.sync(); w.give(g, kg); p.hold[g] -= kg; return true; }
  find(by, what) { const c = this.war.catalog(by), q = c.find((x) => x.plan === what) || c.find((x) => (x.kind === what && !SOVYARD.test(x.plan)) || x.plan.split('-')[2] === what); return q && this.war.own[by].find((p) => p.id === q.plan); }
  order({ plain = false, ...o }) {
    const p = this.find(o.by, o.what), E = this.eco; if (!p) return this.war.order(o); if (!E.F[o.by] && !E.T[o.by]) return this.war.order(o); const kit = plain ? { electronics: 0, rare: 0 } : this.kit(p, o.by); if (plain && !(p.tonnes < 2e4)) return { ok: false, why: 'Only a ship under 20,000 t can do with basic modules.' };
    for (const g in kit) if (this.has(o.by, g) < kit[g]) return { ok: false, lacks: g, why: `It needs ${Math.ceil(kit[g] / 1000)} t of ${g === 'rare' ? 'rare metals' : g}, and the store has ${Math.floor(this.has(o.by, g) / 1000)} t.` };
    const r = this.war.order(o); if (!r.ok) return r; for (const g in kit) if (kit[g]) { this.put(o.by, g, -kit[g]); E.book[g].kit += kit[g]; } this.kits.set(r.id, { by: o.by, kit, plain, tonnes: p.tonnes || 0 }); return { ...r, kit };
  }
  cancel(id, o) { const r = this.war.cancel(id, o); if (r) { this.settle(); if (this.kits.has(id)) this.back(id); } return r; }
  // the work ended before its time. What never went in comes back. What was built stays in the hulk, and what was shot away is lost
  back(id) { const S = this.war.state(id)?.site, top = S?.top || 0, k = this.kits.get(id); if (!k) return; this.kits.delete(id); for (const g in k.kit) if (k.kit[g]) { this.put(k.by, g, k.kit[g] * (1 - top)); this.eco.book[g].kit -= k.kit[g] * (1 - top); } this.parts(k, S?.kept || 0); }
  parts(k, share) { const kg = (k.kit.electronics + k.kit.rare) * share; if (kg > 0) { this.war.w[k.by].give('parts', kg); this.back4 += kg; } }
  settle() { const l = this.ended; if (!l) return; this.ended = null; const dead = new Set(l.filter((e) => e.kind === 'dead').map((e) => e.id)); /* a kill says cancel first, then dead */ for (const e of l) { const k = this.kits.get(e.id); if (!k) continue; if (dead.has(e.id) || (e.kind === 'cancel' && this.war.items.get(e.id)?.at?.dead != null)) { this.kits.delete(e.id); continue; } /* lost with the structure, or with the yard round it */ if (e.kind === 'cancel') { this.back(e.id); continue; } this.kits.delete(e.id); this.parts(k, 1); if (e.kind === 'ship' && this.eco.F[k.by]) { const s = this.eco.ship(k.by, k.tonnes < 2e4 ? 0 : k.tonnes < 2e5 ? 1 : k.tonnes < 1.5e6 ? 2 : 3, k.plain); s.war = e.id; const P = this.eco.F[k.by]; P.ships.push(s); P.built++; if (k.plain) P.plain++; } } }
  // the yards of a faction keep its fleet whole. Without electronics they build the simple ship
  yards(f) { if (!this.build) return; const P = this.eco.F[f], n = STYLE[f].fleet[1] * 2, open = [...this.kits.values()].filter((k) => k.by === f && k.tonnes).length; if (P.ships.length + open >= n || this.war.stock(f).queue) return; const r = this.order({ by: f, what: 'ship' }); P.lack = r.ok ? null : r.lacks || null; if (!r.ok && r.lacks && P.ships.length < n / 2) this.order({ by: f, what: 'ship', plain: true }); }
}
