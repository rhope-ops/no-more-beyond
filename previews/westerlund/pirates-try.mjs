// A light world for the tests of pirates.js: fleets that fight, pay, eat and build, loads that fly between places. Not the war of the game (that is pirates-war.js). Every ship is in one list, and a ship is built only from metal.
import { dice, hash, might } from './intel.js'; import { SITES, STYLE, HULLS, HOPDAYS, WAR } from './intel-data.js'; import { MATCH } from './strength.js';
import { moodOf, FENCE } from './pirates-data.js'; import { newPirates, step, pirateShips } from './pirates.js'; import { newLaw } from './law.js';
export const FS = ['gfd', 'exu', 'jsn', 'nmb', 'spc', 'mma', 'cng', 'uic', 'asi'];
const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), clamp = (x) => Math.min(1, Math.max(0, x)), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), HULL = {}; for (const h of Object.values(HULLS)) (HULL[h.fleet + h.cls] ??= []).push(h.id);
export class Light {
  // war: how often fleets fight. pay, food: share of the wages and of the food that arrives. Each 0 to 1
  constructor({ seed = 1, war = .5, pay = .6, food = .75 } = {}) {
    Object.assign(this, { seed, war, pay0: pay, food0: food, day: 0, ids: 0, wrecks: [], scrapped: [], built: 0, start: 0, all: [], moved: { robbed: 0, paid: 0, scrap: 0 } }); const r = this.r = dice(seed * 7919 + 5);
    this.sites = SITES.map(([name, x, y, own, metal, , rocks, dust], i) => ({ i, name, x, y, own, metal, hide: Math.min(1, rocks / 12 + dust * .6) })); this.near = this.sites.map((a) => this.sites.filter((b) => b !== a && far(a, b) < .72).map((b) => b.i)); this.hop = this.sites.map((s) => { const D = [], l = [s.i]; D[s.i] = 0; while (l.length) { const c = l.shift(); for (const n of this.near[c]) if (D[n] == null) { D[n] = D[c] + 1; l.push(n); } } return D; });
    this.F = Object.fromEntries(FS.map((f) => [f, { f, home: this.sites.find((s) => s.own === f).i, metal: 60, cr: 60000, off: r() * 6.28 }])); this.foes = Object.fromEntries(FS.map((f) => [f, new Set()])); const foe = (a, b) => { if (a !== b) { this.foes[a].add(b); this.foes[b].add(a); } }; for (const [a, b] of WAR) foe(a, b); const calm = FS.filter((f) => f !== 'mma'); for (let i = 0; i < 3; i++) foe(calm[Math.floor(r() * 8)], calm[Math.floor(r() * 8)]);
    this.list = []; this.cargo = []; for (const f of FS) for (let k = 0; k < 2; k++) this.list.push({ id: ++this.ids, f, at: this.F[f].home, until: 0, away: 0, lost: 0, ships: Array.from({ length: Math.round(sum(STYLE[f].fleet, (x) => x) / 2) }, () => this.ship(f)) }); this.start = this.all.length;
  }
  ship(f) { let x = this.r(), c = 0; while (c < 2 && (x -= STYLE[f].sizes[c]) > 0) c++; const l = HULL[f + c] || HULL[`${f}1`], s = { id: ++this.ids, hull: l[Math.floor(this.r() * l.length)], packs: [], wear: null }; this.all.push(s.id); return s; }
  short = (f) => { const n = sum(this.list.filter((m) => m.f === f), (m) => m.ships.length); return clamp(1 - n / (sum(STYLE[f].fleet, (x) => x))); };
  // pay and food of a faction change slowly with the year, round what the test asks for. War costs both: the wages go into ships, and the haulers stay at home
  state(f) { const P = this.F[f], w = (n) => Math.sin(this.day / n + P.off) * .22; return { pay: clamp(1 - this.pay0 + (this.pay0 < 1 ? w(70) : 0) + (this.war - .5) * .3), food: clamp(1 - this.food0 + (this.food0 < 1 ? w(110) : 0) + (this.war - .5) * .2) }; }
  next() {
    this.day++; const { r } = this;
    for (const m of [...this.list]) { m.lost = Math.max(0, m.lost - 1 / 100); for (const s of m.ships) if (s.wear) { s.wear.share -= .01; if (s.wear.share <= 0) s.wear = null; } m.away = m.at === this.F[m.f].home ? 0 : m.away + 1; if (m.until <= this.day) { const h = this.F[m.f].home, to = m.order ?? (m.at === h ? this.near[h][Math.floor(r() * this.near[h].length)] : h); m.order = null; m.at = to; m.until = this.day + 5 + Math.floor(r() * 6); } }
    if (r() < this.war * .2) { const a = this.list[Math.floor(r() * this.list.length)], l = this.list.filter((b) => this.foes[a.f].has(b.f)), b = l[Math.floor(r() * l.length)]; if (b) { const p = this.power(a), q = this.power(b), win = r() < p / (p + q), L = win ? b : a; L.lost = Math.min(1, L.lost + .65); for (const m of [a, b]) for (const s of m.ships) s.wear = { share: Math.min(.6, (s.wear?.share || 0) + r() * .3) }; for (let i = Math.ceil(L.ships.length * .3); i > 0; i--) this.wrecks.push(L.ships.splice(Math.floor(r() * L.ships.length), 1)[0]); this.list = this.list.filter((m) => m.ships.length); } }
    for (const f of FS) { const P = this.F[f]; P.metal += .28 * STYLE[f].fast; if (P.metal > 8 && this.short(f) > 0) { P.metal -= 8; const s = this.ship(f); this.built++; this.give(f, s); } }
    this.cargo = this.cargo.filter((c) => { if (c.end > this.day) return true; this.F[c.f].cr += c.worth; return false; }); for (const s of this.sites) if (s.own && r() < .12) this.cargo.push({ id: `c${++this.ids}`, f: s.own, at: r() < .5 ? s.i : this.near[s.i][Math.floor(r() * this.near[s.i].length)], worth: Math.round(5000 + r() * r() * 70000), guard: .08 + r() * r() * 2.2, end: this.day + 5 });
  }
  power = (m) => sum(m.ships, (s) => might(m.f, s) * (1 - .6 * this.worn(s)));
  // ---- the interface of pirates.js
  fleets = () => this.list;
  way(site, f) { const h = this.F[f] ? this.hop[site][this.F[f].home] ?? 4 : 4; return h ? HOPDAYS * (h - 1) + 1 : 0; }
  mood(m, s) { const q = this.state(m.f), x = { ...q, lost: m.lost, away: Math.min(1, m.away / 40) }, calm = s.calm > this.day; return { low: calm ? 0 : moodOf(x), backer: hash(`${this.seed}/${s.id}/${Math.floor(this.day / 90)}`) % 100 < 35, forced: m.f === 'mma' && hash(`${s.id}/${this.seed}/taken`) % 100 < 20, why: m.f === 'mma' ? 'conversion' : Object.entries({ pay: x.pay * .7, food: x.food * .7, lost: x.lost * .75 }).sort((a, b) => b[1] - a[1])[0][0] }; }
  take(fid, sid) { const m = this.list.find((q) => q.id === fid), i = m?.ships.findIndex((s) => s.id === sid) ?? -1; if (i < 0) return null; const [s] = m.ships.splice(i, 1); if (!m.ships.length) this.list = this.list.filter((q) => q !== m); return s; }
  calm(fid, sid) { const s = this.list.find((q) => q.id === fid)?.ships.find((q) => q.id === sid); if (s) s.calm = this.day + 120; }
  loads = (i) => this.cargo.filter((c) => c.at === i && c.worth > 0); flow = (i) => (this.sites[i].own ? .5 : 0) + this.near[i].filter((n) => this.sites[n].own).length * .08;
  rob(id, x) { const c = this.cargo.find((q) => q.id === id), n = Math.max(0, Math.min(x, c?.worth || 0)); if (c) c.worth -= n; this.moved.robbed += n; return n; }
  pay(id, x) { const c = this.cargo.find((q) => q.id === id); return c ? this.ransom(c.f, x) : 0; }
  ransom(f, x) { const P = this.F[f], n = Math.max(0, Math.min(x, P.cr)); P.cr -= n; this.moved.paid += n; return n; }
  sells(i, f) { const o = this.sites[i].own; return o && o === f ? 0 : FENCE[o ?? 'none'] || 0; }
  sees(m, g, hidden) { return dice(hash(`${this.seed}/${this.day}/see/${m.id}/${g.id}`))() < (hidden ? .08 + .15 * (1 - this.sites[g.at].hide) : .45); }
  worn = (s) => s.wear?.share || 0; harm(s, x) { s.wear = { share: Math.min(.95, this.worn(s) + x) }; } mend(s, x, floor) { const n = Math.max(floor, this.worn(s) - x); s.wear = n > 0 ? { share: n } : null; }
  arm(s) { if (s.packs.length || HULLS[s.hull].fleet === 'spc') return null; s.packs = ['screen']; return 'screen'; }
  fight(g, m, seed) { const r = dice(seed + 3), a = sum(g.ships, (s) => might(HULLS[s.hull].fleet, s) * (1 - .6 * this.worn(s))), b = this.power(m), won = r() < a ** 2 / (a ** 2 + b ** 2), lost = []; for (const s of g.ships) { this.harm(s, r() * .4); if (r() < (won ? .1 : .65)) lost.push(s.id); } if (won) { for (const s of [...m.ships]) if (r() < .4) this.wrecks.push(m.ships.splice(m.ships.indexOf(s), 1)[0]); m.lost = Math.min(1, m.lost + .5); this.list = this.list.filter((q) => q.ships.length); } return { won, lost }; }
  give(f, s) { if (!this.F[f]) return false; const l = this.list.filter((m) => m.f === f && m.ships.length < STYLE[f].fleet[1]).sort((a, b) => a.ships.length - b.ships.length); if (l[0]) l[0].ships.push(s); else this.list.push({ id: ++this.ids, f, at: this.F[f].home, until: this.day + 5, away: 0, lost: 0, ships: [s] }); s.calm = this.day + 200; return true; }
  scrap(i, s, f = null) { this.scrapped.push(s); const cr = 9000 * MATCH ** HULLS[s.hull].cls * (1 - this.worn(s)); if (f && this.F[f]) this.F[f].metal += 2; if (!f) this.moved.scrap += cr; return f ? 0 : cr; }
  wreck(i, s, why) { this.wrecks.push(s); s.why = why; }
  send(f, i) { const m = this.list.find((q) => q.f === f && q.at === this.F[f].home && !q.order); if (!m || (this.hop[m.at][i] ?? 9) > 3) return false; m.order = i; m.until = Math.min(m.until, this.day + HOPDAYS * this.hop[m.at][i]); return true; }
}
// every ship that ever was: in one list and only one
export function ledger(W, P) { const l = [...W.list.flatMap((m) => m.ships), ...pirateShips(P), ...W.wrecks, ...W.scrapped].map((s) => s.id); return { n: l.length, one: new Set(l).size === l.length, whole: l.length === W.start + W.built && W.all.length === l.length }; }
export function run(o, days, each = () => {}) { const W = new Light(o), P = newPirates(o.seed), L = newLaw(o.seed); for (let i = 0; i < days; i++) { W.next(); step(P, W, L); each(W, P, L); } return { W, P, L }; }
