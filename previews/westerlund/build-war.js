// The building of a whole system: every faction digs, carries, builds and loses structures at the same time. The laws are those of build.js: one Works for each faction, on one clock, over the same rocks. No drawing.
//   const war = new War({ seed: 1, factions: { exu: { at: [0, 0, 0] }, gfd: { at: [4e6, 0, 1e6] } }, plans: await plansOf(['exu', 'gfd']) })
//   war.catalog('exu')                                  what this faction can order: [{ plan, kind, name, kg, needs, days }]. days: the least time of the crews
//   war.order({ by: 'exu', what: 'station', place })    what: a kind (station, yard, def, ship) or the id of a plan. A ship takes no place: it waits for the next free slip. Gives { ok, id } or { ok: false, why }
//   war.cancel(id, { scrap })                           goods go home. scrap: what stands is cut up too, else it stays as a hulk
//   war.attack(id, { hits, joules, from })              gives { lost, broken, share, dead }, kg. war.strike(by): a freighter of that faction is lost on its way
//   war.run(t)                                          seconds. war.run(t, 200) does at most 200 events and gives false when there is more to do: for a page
//   war.state(id)                                       everything that a picture or a decision needs (see there). war.list({ by, kind, phase }), war.stock(by), war.craft(by), war.rocks(), war.wrecks()
//   war.on = (event) => {}                              order, part, wait, attack, done, dead, ship, cancel, empty, find: { t, by, id, kind, text }
// A ship that is complete leaves the slip and is no longer here: the event is ship, with its plan. Who decides what to build stays outside.
import { Works, BUILD, NAMES, DAY, legAt } from './build.js';
import { deposit, radius } from './deposit.js';
import { rough } from './blueprint.js';
import { STYLE, FIELD, NEVENITE, START, GANG, SITE, YARD, bill, kindOf, MIX } from './build-data.js';
export const FACTIONS = Object.keys(STYLE);
// The Ultramarine Interstellar Combine flies the old white designs of No More Beyond (set A). The Aggregate Super Intelligence has no models yet: it is in the war, but it has nothing to order until plan-asi.js exists
const FROM = { uic: 'nmb' }, OLD = /-A-(ship|station)/, NO_PLAN = ['asi'];
export const plansOf = async (list = FACTIONS) => Object.fromEntries(await Promise.all(list.map(async (f) => { if (NO_PLAN.includes(f)) return [f, []]; let l = (await import(`./plan-${FROM[f] || f}.js`)).PLANS; if (FROM[f]) l = l.filter((p) => OLD.test(p.id)); if (f === 'nmb') l = l.filter((p) => !/-A-ship/.test(p.id)); if (f === 'spc') l = [...(await import('./plan-sample.js')).PLANS, ...l]; return [f, l]; })));
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const LETTER = { none: '.', jig: 'j', ready: 'r', fly: 'f', back: 'b', weld: 'w', hand: 'h', stands: '#', repair: 'x' };
export const DEAD = .25;                       // sample: a finished structure that keeps less than this share of its mass is given up
const HOME = { slips: 2, d: 2e5 };             // sample: slips at the capital of each faction, m from its store. Nobody builds a capital, so they are there from the start
const FLEET = { miner: 8, freighter: 6 };      // sample
export const ROCKS = { ore: 60, ice: 24, nevenite: 1, kg: [2e7, 4e8], wide: 3e6 }; // sample: bodies in the system, their mass, and how far from the bases they lie (m). nevenite: deposits that everybody knows, at the far edge. The first stock (kg) is enough for a few Folder engines
const STOCK = { nevenite: 2000 };
const CELLS = 7;                               // blocks for the heaviest section. The damage of a place that nobody looks at needs no more

export class War {
  constructor({ seed = 1, factions, plans, rocks = ROCKS, on = null } = {}) {
    this.seed = seed; this.t = 0; this.plans = plans; this.on = on; this.items = new Map(); this.n = 0; this.log = []; this.w = {}; this.free = {}; this.wait = {}; this.look = new Map(); this.todo = [];
    const r = dice(seed * 6151 + 17), at = Object.values(factions).map((f) => f.at); this.sea = { ore: [], ice: [], nevenite: [] };
    // rocks lie in one belt round the bases. Each has a place and a mass, all factions dig the same ones, and no new ones come
    for (const k of ['ore', 'ice']) for (let i = 0; i < rocks[k]; i++) { const c = at[i % at.length], a = r() * Math.PI * 2, d = rocks.wide * (.1 + .9 * r()), b = deposit(rocks.kg[0] * (rocks.kg[1] / rocks.kg[0]) ** r(), FIELD[k].density, FIELD[k].parts, `${k}-${i}`); b.pos = [c[0] + Math.cos(a) * d, c[1] + (r() - .5) * d * .2, c[2] + Math.sin(a) * d]; this.sea[k].push(b); }
    for (let i = 0; i < (rocks.nevenite || 0); i++) { const m = [0, 1, 2].map((k) => at.reduce((s, p) => s + p[k], 0) / at.length), a = r() * Math.PI * 2, d = rocks.wide * 1.2, b = deposit(NEVENITE.kg[0] + (NEVENITE.kg[1] - NEVENITE.kg[0]) * r(), NEVENITE.density, NEVENITE.parts, `nevenite-${i}`); b.pos = [m[0] + Math.cos(a) * d, m[1], m[2] + Math.sin(a) * d]; this.sea.nevenite.push(b); }
    this.began = Object.fromEntries(Object.keys(this.sea).map((k) => [k, this.sea[k].reduce((s, b) => s + b.kg, 0)]));
    Object.entries(factions).forEach(([by, f], i) => { const w = this.w[by] = new Works({ seed: seed * 31 + i, faction: by, sea: this.sea, at: f.at, start: { ...START, ...STOCK, ...f.start }, fleet: { ...FLEET, ...f.fleet }, tell: (q, l) => this.hear(by, l) }); this.free[by] = Array.from({ length: f.slips ?? HOME.slips }, (_, n) => ({ kind: 'yard', home: n + 1, slip: null, ver: 0, d: HOME.d, store: w.base.store })); this.wait[by] = []; });
  }
  hear(by, l) { const it = l.site == null ? null : this.of?.get(`${by}:${l.site}`), kind = l.kind === 'done' && it?.kind === 'ship' ? 'ship' : l.kind, e = { t: l.t, by, id: it?.id ?? null, kind, text: l.text, ...(kind === 'ship' ? { plan: it.plan.id, name: it.name } : {}) }; if (kind === 'ship' || kind === 'done' || kind === 'cancel') this.todo.push(by); this.log.push(e); if (this.log.length > 600) this.log.splice(0, 200); this.on?.(e); }
  // ---------- the clock: always the faction whose next event comes first, so that two miners at one rock take turns in the right order
  run(t, most = Infinity) { const W = Object.values(this.w); for (;;) { let b = null, m = Infinity; for (const w of W) { const n = w.next(); if (n < m) { m = n; b = w; } } if (m > t) break; if (most-- <= 0) return false; b.run(m); this.t = Math.max(this.t, m); if (this.todo.length) this.slips(m); } for (const w of W) w.run(t); this.t = Math.max(this.t, t); return true; }
  sync() { for (const w of Object.values(this.w)) if (w.t < this.t) w.run(this.t); }

  // ---------- orders
  catalog(by) { return (this.plans[by] || []).map((p) => { let c = this.look.get(p); if (!c) { const Z = STYLE[by], mix = { ...MIX[kindOf(p.id)] }; for (const g in Z.mix) mix[g] *= Z.mix[g]; const b = bill(p, mix), kind = kindOf(p.id), n = kind === 'ship' ? YARD.gangs * YARD.place : SITE.gangs * Math.max(1, Math.sqrt(b.kg / 3e7)); this.look.set(p, c = { plan: p.id, kind, name: p.name, kg: b.kg, needs: b.all, days: b.kg / (GANG.place * Z.place * n * Z.gangs) / DAY }); } return c; }); }
  order({ by, what, place = null, rank = 0, name } = {}) {
    const w = this.w[by]; if (!w) return { ok: false, why: `${by} does not build here.` }; const c = this.catalog(by).find((q) => q.plan === what) || this.catalog(by).find((q) => q.kind === what); if (!c) return { ok: false, why: `This faction has no plan for: ${what}.` }; const plan = this.plans[by].find((p) => p.id === c.plan);
    if (c.kind !== 'ship' && !(Array.isArray(place) && place.length === 3 && place.every(Number.isFinite))) return { ok: false, why: 'A structure needs a place: [x, y, z] in m.' }; if (c.kind !== 'ship') for (const o of this.items.values()) if (o.place && !['gone', 'left'].includes(this.phase(o)) && gap(o.place, place) < (o.plan.len + plan.len) * 1.5) return { ok: false, why: `${o.name} is too near.`, id: o.id };
    this.sync(); const it = { id: `${by}-${++this.n}`, by, kind: c.kind, plan, name: name || plan.name, place, rank, S: null, t: this.t }; this.items.set(it.id, it); if (c.kind === 'ship') { this.wait[by].push(it); this.wait[by].sort((a, b) => b.rank - a.rank || a.t - b.t || a.id.localeCompare(b.id, 'en', { numeric: true })); this.slips(); } else this.begin(it, null); return { ok: true, id: it.id };
  }
  begin(it, at) { const w = this.w[it.by]; it.cells = cellsOf(it.plan); (this.of ??= new Map()).set(`${it.by}:${w.sites.length}`, it); const S = w.order({ plan: it.plan, cells: it.cells, at, name: it.name, d: it.place ? gap(it.place, w.at0) : undefined, rank: it.rank }); if (!S.ok) { this.items.delete(it.id); return; } it.S = S; if (at) { it.at = at; } }
  // a free slip takes the next ship of the queue: first the slips at home, then each yard that works
  slips() { this.todo.length = 0; for (const by in this.w) { const w = this.w[by], q = this.wait[by]; if (!q.length) continue; const yards = [...this.free[by], ...w.sites.filter((S) => S.kind === 'yard' && S.done && !S.shut)]; for (const y of yards) if (q.length && !y.slip && w.gives(y).slip) this.begin(q.shift(), y); } }
  cancel(id, o = {}) { const it = this.items.get(id); if (!it) return false; this.sync(); if (!it.S) { this.wait[it.by] = this.wait[it.by].filter((q) => q !== it); it.left = true; return true; } const r = this.w[it.by].cancel(it.S, o); this.slips(); return r; }

  // ---------- war
  attack(id, { hits = 6, joules = 6e8, from = null } = {}) {
    const it = this.items.get(id), S = it?.S; if (!S || S.gone && it.kind === 'ship') return null; this.sync(); const w = this.w[it.by], had = !!S.done, sum = (o) => BUILD.reduce((s, g) => s + o[g], 0); w.attack(S, { hits, joules, from }); const share = w.share(S), dead = S.open && (had ? share < DEAD : !S.up.some((u) => u)); if (dead) { S.dead = this.t; w.cancel(S); w.say('dead', `${S.name} is lost`, { site: S.id }); } this.slips(); return { lost: sum(S.hit.lost), broken: sum(S.hit.broken), share, dead };
  }
  strike(by) { this.sync(); const w = this.w[by], c = w.craft.find((q) => q.kind === 'freighter' && q.state === 'out' && !q.fetch) || w.craft.find((q) => q.state !== 'idle' && q.state !== 'lost'); if (!c) return null; const cargo = { ...c.cargo }; w.lose(c); return { kind: c.kind, cargo }; }
  // metal in the wrecks of everybody. take: a ship of anybody cuts kg out of one, and the wreck gets smaller until it is gone
  wrecks() { const o = []; for (const it of this.items.values()) it.S?.wreck.forEach((p, n) => o.push({ id: it.id, n, kg: p.body.kg, place: it.place, parts: p.body.parts })); return o; }
  take(id, n, kg) { this.sync(); const it = this.items.get(id), p = it?.S?.wreck[n]; return p ? this.w[it.by].strip(it.S, p, kg) : null; }

  // ---------- what others read
  // queued: no slip yet. ordered: nothing stands. building, waiting (a good is missing). whole. damaged, repair. dead: lost in an attack. shut: given up. gone: nothing is left. left: the ship has gone out
  phase(it) { const S = it.S; if (!S) return it.left ? 'gone' : 'queued'; if (it.kind === 'ship' && S.done && !S.shut) return 'left'; const any = S.up.some((u) => u); if (S.dead != null) return any || S.wreck.length ? 'dead' : 'gone'; if (S.shut) return any || S.wreck.length || S.gone == null ? 'shut' : 'gone'; if (S.whole) return 'whole'; if (S.done) return S.secs.some((q) => q.s === 'repair' || q.s === 'hand' || q.s === 'fly' || q.s === 'jig' || q.s === 'weld') ? 'repair' : 'damaged'; if (Object.keys(S.wait).length && !S.busy && !S.fly) return 'waiting'; return any ? 'building' : 'ordered'; }
  // sections: one letter for each section of the plan: . none  j in the jig  r ready  f in flight  b flies back  w is welded  h goes on by hand  # stands  x is repaired. works, site: for SiteView (build-view.js), which draws from exactly these two
  state(id) { const it = this.items.get(id); if (!it) return null; const w = this.w[it.by], S = it.S, o = { id, by: it.by, kind: it.kind, plan: it.plan.id, name: it.name, place: it.place, phase: this.phase(it), share: 0, sections: '', needs: {}, waits: [], store: {}, wreck: 0, gives: null, crew: 0, t: this.t, ordered: it.t, done: null, hit: null, works: w, site: S }; if (!S) return o; const m = S.open ? w.missing(S) : null; o.share = w.share(S); o.sections = S.secs.map((q) => LETTER[q.s]).join(''); if (m) for (const g of BUILD) if (m[g] > 0) o.needs[g] = m[g]; o.waits = Object.keys(S.wait).map((g) => (w.dry?.[SOURCE[g]] ? `${NAMES[g]}: the rocks are used up` : NAMES[g] || g)); for (const g of BUILD) o.store[g] = S.store[g]; o.wreck = S.wreck.reduce((s, p) => s + p.body.kg, 0); o.gives = w.gives(S); o.crew = S.busy * GANG.people; o.done = S.done || null; o.hit = S.hit?.t ?? null; return o; }
  list({ by, kind, phase } = {}) { const o = []; for (const it of this.items.values()) { if ((by && it.by !== by) || (kind && it.kind !== kind)) continue; const p = this.phase(it); if (!phase || p === phase) o.push({ id: it.id, by: it.by, kind: it.kind, name: it.name, place: it.place, phase: p, share: it.S ? this.w[it.by].share(it.S) : 0 }); } return o; }
  stock(by) { const w = this.w[by]; return { goods: { ...w.base.store }, dug: w.dug, miners: w.craft.filter((c) => c.kind === 'miner' && c.state !== 'lost').length, freighters: w.craft.filter((c) => c.kind === 'freighter' && c.state !== 'lost').length, slips: this.free[by].filter((y) => !y.slip).length, queue: this.wait[by].length }; }
  rocks() { const o = []; for (const good in this.sea) for (const b of this.sea[good]) o.push({ id: b.id, good, kg: b.kg, was: b.was, r: radius(b), pos: b.pos }); return o; }
  left(good) { return this.sea[good].reduce((s, b) => s + b.kg, 0) / this.began[good]; }
  // where each craft is now, for a map: out and back again with the same law as its time
  craft(by) { const w = this.w[by], o = []; for (const c of w.craft) { if (c.state === 'idle' || c.state === 'lost') continue; const it = this.of?.get(`${by}:${(c.site || c.last)?.id}`), far = c.kind === 'miner' ? c.body?.pos : it?.place || w.at0; if (!far) continue; const s = c.d ? legAt(c.kind, c.d, this.t - c.t0) : 0, x = c.state === 'out' ? s : c.state === 'back' ? 1 - s : c.state === 'mine' || c.site ? 1 : 0; o.push({ id: `${by}:${c.id}`, kind: c.kind, state: c.state, good: c.good || null, kg: BUILD.reduce((q, g) => q + c.cargo[g], c.cargo.ore + c.cargo.ice), p: w.at0.map((a, k) => a + (far[k] - a) * x) }); } return o; }
}
const SOURCE = { plate: 'ore', parts: 'ore', supplies: 'ice', fuel: 'ice', nevenite: 'nevenite' }, few = new WeakMap(), cellsOf = (p) => { let c = few.get(p); if (!c) few.set(p, c = rough(p, CELLS)); return c; };
