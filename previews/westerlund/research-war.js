// Research in the two wars. Pure. Test: research-war.test.mjs
//   new LabWar({ seed, ... })      the war of intel-run.js with a laboratory for each faction (w.world). Fights, reports and wrecks feed it; it gives ships a small lead and faster yards
//   attach(war, world)             the building war (build-war.js): structures that stand count for the laboratory, and its level goes to war.tech(). Call the result once a day
// A war without this file is the same as before
import { War } from './intel-run.js';
import { World, FACTIONS } from './research.js';
import { FINDS } from './xeno-lab.js';
import { FIT } from './parts.js';
import { STRENGTH, levelOf } from './strength.js';
import { size } from './intel.js';
export const WRECK = 2e-5, FIRST = 600, SHIP = .2; // WRECK: kg worth a study in each kg of a wreck (STUDY in eco-data.js). FIRST: kg in each store at the start. SHIP: this war has no structures, so each new ship counts as so much of one (a stand-in)
const PIECES = Object.keys(FINDS);
export class LabWar extends War {
  constructor(o = {}) { super(o); this.store = Object.fromEntries(this.fs.map((f) => [f, FIRST])); this.world = new World({ seed: this.seed, factions: this.fs, foes: (a, b) => !!this.foes[a]?.has(b), pay: (a, b, cr) => { const A = this.F[a], B = this.F[b]; if (!A || !B || A.credits < cr / 1000) return false; A.credits -= cr / 1000; B.credits += cr / 1000; return true; } /* a credit of this war is a thousand of the price list */, eat: (f, g, kg) => { if (g !== 'salvage' || !(f in this.store)) return 0; const n = Math.min(kg, this.store[f]); this.store[f] -= n; return kg ? n / kg : 1; } }); this.grudge = new Set(); this.fit(); }
  // each ship keeps the technology of the day on which a yard last had it
  fit(ids = null) { for (const m of this.fleets) if (this.world.labs[m.f]) for (const s of m.ships) if (s.tech == null || ids?.has(s.id)) { s.tech = Math.round(this.world.lead(m.f) * 100) / 100; s.level = levelOf(m.f, size(s)) * s.tech; } }
  say(kind, o) { const e = super.say(kind, o), L = this.world?.labs; if (L) { if (kind === 'report') L[o.f]?.saw(o.about, o.src); if (kind === 'look' && o.near) L[o.f]?.saw(o.about, `${o.what}${o.site}`); if (kind === 'caught') L[o.by]?.saw(o.f, 'caught'); if (kind === 'done' && o.fresh) L[o.f]?.built(SHIP); } return e; }
  yards() { const from = this.log.length; super.yards(); const ids = new Set(this.log.slice(from).filter((e) => e.kind === 'done').map((e) => e.ship)); this.fit(ids); }
  staff(f) { const l = this.F[f].jobs, was = new Set(l); super.staff(f); for (const j of l) if (!was.has(j)) j.end = this.day + Math.max(1, Math.round((j.end - this.day) * this.world.labs[f].days())); }
  // who holds the field has the wrecks. A beaten Xenoform leaves one piece, sometimes two
  fight(s, A, B) { super.fight(s, A, B); const e = this.log.findLast((q) => q.kind === 'fight'), who = [e.a, e.b][e.hold]; if (e.hold == null || !this.world.labs[who]) return; [e.a, e.b].forEach((f, k) => { e.was[k].slice(0, e.lost[k]).forEach((q) => { this.store[who] += FIT[size(q)].tonnes * 1000 * WRECK * (STRENGTH[f]?.worth || 1); if (f === 'xft') { const id = PIECES[(this.seed + e.id) % PIECES.length]; this.world.labs[who].sample(id, `w${e.id}`); this.say('piece', { f: who, find: id, site: s.i }); } }); }); }
  // a work of the Demiurges makes its owner the enemy of all, until it is gone (the Maintainer, 2026-12-23)
  covet() { for (const f of this.fs) { const bad = this.world.labs[f].hated(); if (bad) for (const g of this.fs) { if (g === f || this.foes[f].has(g)) continue; this.foes[f].add(g); this.foes[g].add(f); this.grudge.add(`${f}|${g}`); this.say('covet', { f: g, about: f }); } else for (const k of [...this.grudge]) { const [a, b] = k.split('|'); if (a !== f || this.world.labs[b].hated()) continue; this.foes[a].delete(b); this.foes[b].delete(a); this.grudge.delete(k); } } }
  step() { this.covet(); super.step(); this.world.day(); return this; }
}
export function attach(war, world) { const was = war.on, told = {}, own = new Set(), stands = new Set(['whole', 'damaged', 'repair']); war.on = (e) => { was?.(e); const it = e.id && war.items.get(e.id); if (e.kind === 'done' && it && ['station', 'yard', 'def', 'refinery'].includes(it.kind)) own.add(e.id); }; return () => { for (const f of Object.keys(war.w)) { if (world.labs[f]) world.labs[f].proof.built = war.list({ by: f }).filter((q) => own.has(q.id) && stands.has(q.phase)).length; /* a repair is not a new structure, and a lost one does not teach */ const l = world.labs[f]?.level() ?? 1; if ((told[f] ?? 1) !== l) { told[f] = l; war.tech(f, l); } } }; }
export { FACTIONS };
