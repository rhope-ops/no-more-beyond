// A small war that runs on the rules of intel.js: places, yards, fleets on their way, reports on their way. Pure. The same seed gives the same war.
//   const w = new War({ seed, focus }); while (w.day < 120) w.step();   w.log: what really happened.   view(w, f): only what f may know
// A place is a stop of the Folder engine. A fleet waits HOPDAYS there until the engine is cool, and only there it can be seen or caught.
import { dice, dress, clash, witness, mind, bring, lose, believed, picture, answer, hunt, spot, rocks, fuel, price, size, chance, think, tonnes, able, draw, pick, weight } from './intel.js';
import { SITES, STYLE, HULLS, WAR, HOPDAYS, COST, PACKS, NAMES } from './intel-data.js';
import { PARTS } from './parts.js';
const FS = ['gfd', 'exu', 'jsn', 'nmb', 'spc', 'mma', 'cng'], RANGE = .72, far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);

export class War {
  // trail: { day, by, site, to, foe }: a false picture of a weak fleet of `by`, shown at `site`, so that `foe` hunts it at `to`. deaf: factions that get no reports, plain: the builders like nothing more than another thing (two tests)
  constructor({ seed = 1, trail = null, deaf = [], plain = false, factions = FS } = {}) {
    this.seed = seed; this.r = dice(seed * 9973 + 11); this.day = 0; this.log = []; this.ids = 0; this.fs = factions; this.trail = trail; this.deaf = new Set(deaf); this.plain = plain; this.mail = [];
    this.sites = SITES.map(([name, x, y, own, metal, nev, n, dust], i) => ({ i, name, x, y, own: factions.includes(own) ? own : null, metal, nev, dust, rocks: rocks(n, seed * 20 + i) }));
    this.near = this.sites.map((a) => this.sites.filter((b) => b !== a && far(a, b) < RANGE).map((b) => b.i)); const r = this.r;
    this.foes = Object.fromEntries(factions.map((f) => [f, new Set()])); const war = (a, b) => { if (a !== b && this.foes[a] && this.foes[b]) { this.foes[a].add(b); this.foes[b].add(a); } }; for (const [a, b] of WAR) war(a, b); const calm = factions.filter((f) => f !== 'mma'); for (let i = 0; i < 3; i++) war(pick(calm, r), pick(calm, r)); // three more quarrels, other ones in each war
    this.F = Object.fromEntries(factions.map((f) => [f, { f, K: mind(f), metal: 120, nev: 100, credits: 300, jobs: [], home: this.sites.find((s) => s.own === f).i, probes: [], rest: 2 + Math.floor(r() * 6), built: 0, refits: 0 }]));
    this.fleets = []; for (const f of factions) { const [a, b] = STYLE[f].fleet; for (let k = 0; k < 2; k++) { const n = Math.max(a, Math.round((a + b) / 2)); this.fleets.push(this.fleet(f, Array.from({ length: n }, () => this.ship(f)))); } const P = this.F[f], l = this.sites.filter((s) => s.own !== f); for (let k = 0; k < 3; k++) { const s = pick(l, r), a = r() * 6.28, d = 15000 + r() * 30000; P.probes.push({ f, site: s.i, sees: PARTS.sensor.sees, at: [Math.cos(a) * d, Math.sin(a) * d], what: f === 'spc' ? 'trader' : 'probe' }); } }
    this.eyes = [...this.sites.filter((s) => s.own).map((s) => ({ f: s.own, site: s.i, sees: PARTS.array.sees, at: [0, 0], what: 'station' })), ...factions.flatMap((f) => this.F[f].probes)];
  }
  say(kind, o) { const e = { id: ++this.ids, d: this.day, kind, ...o }; this.log.push(e); return e; }
  ship(f, c = draw([0, 1, 2], (i) => STYLE[f].sizes[i], this.r), packs = []) { return { id: ++this.ids, hull: pick(Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === c), this.r), packs, wear: null, heal: 0 }; }
  fleet(f, ships) { return { id: ++this.ids, f, ships, at: this.F?.[f]?.home ?? 0, spot: [20000, 0], route: [], until: 0, task: 'home', mask: null }; }
  path(a, b) { if (a === b) return [a]; const D = new Map([[a, 0]]), P = new Map(), open = [a]; while (open.length) { open.sort((x, y) => D.get(x) - D.get(y)); const c = open.shift(); if (c === b) break; for (const n of this.near[c]) { const d = D.get(c) + 1 + far(this.sites[c], this.sites[n]) * .01; if (d < (D.get(n) ?? 1e9)) { D.set(n, d); P.set(n, c); open.push(n); } } } const l = [b]; while (l[0] !== a) { const p = P.get(l[0]); if (p == null) return [a]; l.unshift(p); } return l; }
  hops(a, b) { return this.path(a, b).length - 1; }

  // ---- one day
  step() {
    this.day++; const { r } = this;
    for (const s of this.sites) if (s.own) { this.F[s.own].metal += s.metal * .22; this.F[s.own].nev += s.nev * 1.8; }
    this.yards(); this.visit(); for (const m of [...this.fleets]) this.move(m); this.meet(); this.watch(); this.post(); if (this.trail && this.trail.day === this.day) this.plant(this.trail);
    this.fs.forEach((f, i) => { this.hunts(f); if ((this.day + i) % 3 === 0) this.staff(f); }); this.trade(); void r; return this;
  }
  yards() {
    for (const f of this.fs) { const P = this.F[f]; for (const j of P.jobs.filter((q) => q.end <= this.day)) { P.jobs.splice(P.jobs.indexOf(j), 1); const m = this.fleets.find((q) => q.id === j.fleet) || this.fleets.find((q) => q.f === f && q.ships.length < STYLE[f].fleet[1]); if (j.ship) { j.ship.packs = j.packs; j.ship.yard = false; if (j.ship.wear) j.ship.wear = null; P.refits++; } else { const s = { id: ++this.ids, hull: j.hull, packs: j.packs, wear: null, heal: 0 }; P.built++; if (m && m.task === 'home' && m.ships.length < STYLE[f].fleet[1]) m.ships.push(s); else { const n = this.fleet(f, [s]); n.at = P.home; this.fleets.push(n); } } this.say('done', { f, hull: j.hull, packs: j.packs, pack: j.pack, fresh: !j.ship, why: j.why }); }
      for (const m of this.fleets) if (m.f === f && m.task === 'home') for (const s of m.ships) if (s.wear && !(s.heal > this.day)) { if (!s.heal) { const bad = s.wear.parts.reduce((n, p) => n + (p[0] ? p[1] : 1), 0) / s.wear.parts.length; s.heal = this.day + Math.ceil(2 + (size(s) + 1) * 12 * bad * COST.heal); } else { s.wear = null; s.heal = 0; } }
      const small = this.fleets.filter((m) => m.f === f && m.task === 'home' && m.at === P.home); if (small.length > 1) { small.sort((a, b) => b.ships.length - a.ships.length); const a = small[0], b = small.at(-1); while (a.ships.length < STYLE[f].fleet[1] && b.ships.length && b.ships.length < STYLE[f].fleet[0]) a.ships.push(b.ships.pop()); if (!b.ships.length) this.fleets.splice(this.fleets.indexOf(b), 1); } }
  }
  // the Xenoforms come without a warning, at the place with the most ships, and go again
  visit() { if (this.day % 48 !== 30 || !this.sites.length) return; const n = (i) => sum(this.fleets.filter((m) => m.at === i && m.f !== 'xft'), (m) => m.ships.length), s = [...this.sites].sort((a, b) => n(b.i) - n(a.i))[0], m = { ...this.fleet('nmb', [this.ship('xft')]), f: 'xft', at: s.i, until: this.day + 2, task: 'visit' }; if (!this.fs.includes('nmb')) m.f = 'xft'; this.fleets.push(m); this.say('visit', { site: s.i }); }
  send(m, to, task, more = {}) { const go = this.path(m.at, to); m.route = go.slice(1); m.task = task; m.until = this.day; m.goal = to; Object.assign(m, more); const S = STYLE[m.f]; m.mask = this.r() < S.mask ? (sum(m.ships, tonnes) > 9e4 && this.r() < .5 ? 'less' : 'more') : null; const need = fuel(m, m.route.length); this.F[m.f].nev -= need * 2; }
  move(m) {
    if (m.task === 'home' || m.until > this.day) return; if (m.f === 'xft') { this.fleets.splice(this.fleets.indexOf(m), 1); this.say('gone', { site: m.at }); return; }
    if (m.route.length) { m.last = m.at; m.at = m.route.shift(); m.until = this.day + HOPDAYS; const a = this.r() * 6.283, d = 5000 + this.r() * 65000; m.spot = [Math.cos(a) * d, Math.sin(a) * d]; m.fresh = true; return; }
    if (m.at === this.F[m.f].home) { m.task = 'home'; m.mask = null; m.hunting = null; m.ready = this.day + 3; return; }
    if (m.task === 'hunt' && !m.met) this.say('empty', { f: m.f, fleet: m.id, site: m.at, foe: m.hunting }); if (m.task === 'raid' && this.sites[m.at].own && this.foes[m.f].has(this.sites[m.at].own)) { const V = this.F[this.sites[m.at].own], n = Math.min(V.metal, 10 * m.ships.length); V.metal -= n; this.F[m.f].metal += n; this.say('raid', { f: m.f, foe: V.f, site: m.at, metal: n }); }
    m.route = this.path(m.at, this.F[m.f].home).slice(1); m.task = 'back'; m.goal = this.F[m.f].home;
  }
  meet() {
    for (const s of this.sites) { let n = 0; for (;;) { const here = this.fleets.filter((m) => m.at === s.i && m.ships.length && m.fought !== this.day), pair = here.flatMap((a) => here.filter((b) => b.id > a.id && (a.f === 'xft' || b.f === 'xft' || this.foes[a.f].has(b.f)) && (a.fresh || b.fresh || a.f === 'xft' || b.f === 'xft')).map((b) => [a, b]))[0]; if (!pair || n++ > 3) break; this.fight(s, ...pair); } } for (const m of this.fleets) m.fresh = false;
  }
  fight(s, A, B) {
    const seed = this.seed * 1000 + this.ids % 9973, was = [A, B].map((m) => m.ships.map((q) => ({ hull: q.hull, packs: [...q.packs] }))), odds = [A, B].map((m) => m.p ?? null), R = clash(A, B, seed); A.fought = B.fought = this.day; A.met = B.met = true; const e = this.say('fight', { site: s.i, a: A.f, b: B.f, fleets: [A.id, B.id], hunt: [A, B].map((m) => m.task === 'hunt'), odds, was, hold: R.hold, bouts: R.bouts.map((q) => [q.how, q.winner]), lost: [0, 0], home: [[], []] });
    [A, B].forEach((m, k) => { const foe = [B, A][k], P = this.F[m.f], keep = m.ships.filter((q) => R.fate(q) === 'free'), gone = m.ships.filter((q) => R.fate(q) !== 'free'); e.lost[k] = gone.length; m.ships = keep; if (m.f !== 'xft') this.ways(s, m, foe, R, e, k, keep, gone); if (!keep.length) this.fleets.splice(this.fleets.indexOf(m), 1); else if (m.f !== 'xft' && R.hold !== k && m.at !== P.home) { m.route = this.path(m.at, P.home).slice(1); m.task = 'back'; m.until = this.day + 1; m.goal = P.home; } void foe; });
    for (const [k, m] of [[0, A], [1, B]]) if (R.hold === k && m.f !== 'xft') this.F[m.f].metal += 4 * e.lost[1 - k]; // wrecks
  }
  // who brings the news home, and how. Each way has its own day of arrival and its own way through the system
  ways(s, m, foe, R, e, k, keep, gone) {
    const P = this.F[m.f], S = STYLE[m.f], hops = this.path(s.i, P.home), all = (q, cut = 1) => R.bouts.filter((b) => b.pair.includes(q)).map((b) => witness(b, b.pair.indexOf(q), b.t * cut)), post = (src, seen, conf, days, route) => { if (!seen.length) return; const x = { id: ++this.ids, to: m.f, about: foe.f, src, d: this.day, conf, seen, due: this.day + days, route, from: s.i, fight: e.id, carrier: src === 'ship' ? m.id : null, fleet: { id: foe.id, site: s.i, to: null, ships: foe.ships.map((q) => ({ hull: q.hull, packs: null })) } }; this.mail.push(x); e.home[k].push(src); }; let any = false;
    if (keep.length) { any = true; post('ship', keep.flatMap((q) => all(q)), .95, m.at === P.home ? 0 : HOPDAYS * (hops.length - 1) + 1, hops); }
    for (const q of gone) { const b = R.last.get(q), i = b.pair.indexOf(q), U = b.B.sides[i], fate = R.fate(q); if (this.r() < S.relay && U.S !== 0) { any = true; post('message', all(q, .6), .55, 1, [s.i]); }
      if (m.f === 'mma') { if (U.crew.some((c) => c.at < 0 && c.state !== 'dead')) { any = true; post('mind', all(q), .9, 4, [s.i]); } } // its core goes home through nobody's hands: a small dark body with one mind
      else if (b.how !== 'capture' && U.crew.some(able) && R.hold !== k) { if (this.r() < .35) { any = true; post('pod', all(q), .7, 8 + HOPDAYS * (hops.length - 1), hops); } } }
    if (!any) { const l = { d: this.day + 6, fleet: m.id, site: s.i, foe: null }; lose(P.K, l); e.home[k].push('nothing'); this.say('silence', { f: m.f, fleet: m.id, site: s.i }); }
  }
  // ---- reports on their way. A ship or a pod can be caught at a stop where a fleet of the enemy really stands; a message can be heard by who holds the field
  post() {
    for (const x of [...this.mail]) { const way = x.route, i = Math.min(way.length - 1, Math.floor((this.day - x.d) / HOPDAYS)), at = way[i], foe = this.fleets.find((m) => m.at === at && this.foes[x.to]?.has(m.f) && m.task !== 'visit'); if (x.src === 'pod' && this.day > x.d && this.day < x.due && foe && this.r() < .35) { this.mail.splice(this.mail.indexOf(x), 1); this.say('caught', { f: x.to, by: foe.f, src: x.src, site: at, fight: x.fight }); continue; }
      if (x.carrier) { const m = this.fleets.find((q) => q.id === x.carrier); if (!m) { this.mail.splice(this.mail.indexOf(x), 1); const e = this.log.findLast((q) => q.kind === 'fight' && q.fleets.includes(x.carrier)); if (e.id !== x.fight) this.say('caught', { f: x.to, by: e.a === x.to ? e.b : e.a, src: 'ship', site: e.site, fight: x.fight }); continue; } if (m.task !== 'home') continue; x.due = this.day; } // the news is as safe as the fleet that carries it
      if (x.src === 'message' && !x.heard) { x.heard = true; if (foe && this.r() < .3) this.say('overheard', { f: x.to, by: foe.f, site: at, fight: x.fight }); }
      if (x.due > this.day) continue; this.mail.splice(this.mail.indexOf(x), 1); if (this.deaf.has(x.to)) continue; if (bring(this.F[x.to].K, x, this.day)) this.say('report', { f: x.to, about: x.about, src: x.src, seen: x.seen.length, conf: x.conf, from: x.from, made: x.d, report: x.id, fight: x.fight, packs: this.F[x.to].K.about[x.about].filter((n) => n.id === x.id).map((n) => n.packs) }); }
  }
  watch() {
    for (const m of this.fleets) { if (m.task === 'home' || m.f === 'xft') continue; for (const e of this.eyes) { if (e.site !== m.at || e.f === m.f) continue; const q = spot(this.sites[m.at], m, e, m.spot, this.r); if (!q) continue; const id = `${m.id}:${m.at}:${e.f}:${m.until}`; if (this.seen?.has(id)) continue; (this.seen ??= new Set()).add(id); const to = m.route[0] ?? null; /* the nose of a cooling fleet points to its next jump */ this.look(e.f, { about: m.f, id: m.id, site: m.at, to: q.near || q.conf > .5 ? to : null, ships: q.ships, conf: q.conf, near: q.near, what: e.what, trick: q.trick }); } }
  }
  look(f, o) { if (this.deaf.has(f)) return; const x = { id: ++this.ids, about: o.about, src: 'look', d: this.day, conf: o.conf, seen: [], fleet: { id: o.id, site: o.site, to: o.to, ships: o.ships } }; bring(this.F[f].K, x, this.day); this.say('look', { f, about: o.about, fleet: o.id, site: o.site, to: o.to, n: o.ships.length, conf: o.conf, near: o.near, what: o.what, trick: !!o.trick, report: x.id }); const S = STYLE[f]; if (f === 'jsn') for (const g of this.fs) if (g !== 'jsn' && !this.foes.jsn.has(g) && this.foes[g].has(o.about) && !this.deaf.has(g)) bring(this.F[g].K, { ...x, conf: x.conf * .9, src: 'shared', fleet: { ...x.fleet } }, this.day); void S; }
  // a false trail: a projector shows a weak convoy
  plant(t) { const h = Object.keys(HULLS).filter((k) => HULLS[k].fleet === t.by && HULLS[k].cls === 1); this.look(t.foe, { about: t.by, id: ++this.ids, site: t.site, to: t.to, ships: [{ hull: h[0], packs: [] }], conf: .8, near: true, what: 'probe', trick: true }); this.say('trail', { ...t }); }

  // ---- the staff of one faction: hunt, build, send
  idle(f) { return this.fleets.filter((m) => m.f === f && m.task === 'home' && m.ships.length && (m.ready || 0) <= this.day && !m.ships.some((q) => q.yard || q.wear)); }
  hunts(f) {
    const P = this.F[f], K = P.K, { r } = this, idle = this.idle(f);
    for (const it of [...K.fleets.values()].sort((a, b) => b.d - a.d)) { if (this.day - it.d > 5 || it.done || !this.foes[f].has(it.about) || it.to == null) continue; const me = idle.find((m) => m.task === 'home'); if (!me) break; const go = this.hops(me.at, it.to), come = it.d + HOPDAYS, there = this.day + 1 + HOPDAYS * (go - 1) <= come + HOPDAYS ? come : null, x = hunt(K, me, it, { hops: go, back: this.hops(it.to, P.home), there: go === 0 || there != null ? come : null, day: this.day, nev: P.nev, r }); it.done = true; if (x.go && go === 0) continue; // it comes to us anyway
      this.say('think', { f, about: it.about, fleet: it.id, site: it.to, go: x.go, p: x.p ?? null, dare: x.dare ?? null, need: x.need, why: x.why || null, believes: it.ships.length }); if (!x.go) continue; me.p = x.p; me.met = false; me.believes = it; this.send(me, it.to, 'hunt', { hunting: it.id }); this.say('hunt', { f, about: it.about, fleet: me.id, site: it.to, p: x.p, prey: it.id }); }
  }
  staff(f) {
    const P = this.F[f], K = P.K, S = STYLE[f], { r } = this, foes = [...this.foes[f]], idle = this.idle(f); if (!foes.length) return;
    if (P.jobs.length < S.slips) { const home = this.fleets.filter((m) => m.f === f && m.task === 'home'), have = sum(this.fleets.filter((m) => m.f === f), (m) => m.ships.length) + P.jobs.filter((j) => !j.ship).length, want = S.fleet[1] * 2, ships = home.flatMap((m) => m.ships.filter((q) => !q.yard && !q.wear).map((q) => [m, q])), fresh = have < want && (r() < .6 || !ships.length), pickd = !fresh && ships.length ? pick(ships, r) : null; if (fresh || pickd) { const a = answer(K, { ship: pickd?.[1], cls: fresh ? draw([0, 1, 2], (i) => S.sizes[i], r) : null, foes, day: this.day, purse: P, r, style: this.plain ? { ...S, likes: {} } : S }); if (a) { P.metal -= a.metal; P.nev -= a.nev; const j = { ...a, ship: pickd?.[1] || null, fleet: pickd?.[0].id, end: this.day + a.days, why: a.from }; if (j.ship) j.ship.yard = true; P.jobs.push(j); this.say('order', { f, hull: a.hull, pack: a.pack, packs: a.packs, fresh: !!fresh, foe: a.foe, win: a.win, was: a.was, end: j.end, from: a.from }); } } }
    const me = idle.find((m) => m.task === 'home'); if (me && this.day >= P.rest && me.ships.length >= Math.min(2, S.fleet[0])) { P.rest = this.day + 7 + Math.floor(r() * 7); const raid = r() < .45, goals = this.sites.filter((s) => (raid ? s.own && foes.includes(s.own) : s.own === f || !s.own) && s.i !== me.at && fuel(me, this.hops(me.at, s.i) * 2) < P.nev), s = goals.length && pick(goals, r); if (s) { this.send(me, s.i, raid ? 'raid' : 'patrol', { met: false, p: null }); this.say('leave', { f, fleet: me.id, site: s.i, task: me.task, n: me.ships.length }); } }
  }
  // the Spacers sell what they know. A buyer gets a copy, a little less sure, and only about its enemies
  trade() { if (!this.F.spc || this.day % 9) return; const K = this.F.spc.K; for (const f of this.fs) { const pay = STYLE[f].pays; if (!pay || this.foes.spc.has(f) || this.deaf.has(f)) continue; for (const g of this.foes[f]) { const n = (K.about[g] || []).filter((q) => this.day - q.d < 20 && !(q.sold ??= []).includes(f))[0]; if (!n || this.F[f].credits < STYLE.spc.price) continue; n.sold.push(f); this.F[f].credits -= STYLE.spc.price; this.F.spc.credits += STYLE.spc.price; bring(this.F[f].K, { id: `s${n.id}:${this.ids}`, about: g, src: 'bought', d: n.d, conf: n.conf * .8, seen: [n.obs] }, this.day); this.say('sold', { f, about: g, report: n.id }); } } }
}
// What f may know. Each field is written down here by name, so nothing of the truth leaks. Its own things are true; everything about others comes from its knowledge
const note = (n) => ({ d: n.d, conf: n.conf, src: n.src, hull: n.hull, packs: [...n.packs], tactic: n.tactic });
export function view(w, f) {
  const P = w.F[f], K = P.K; return { f, day: w.day, metal: P.metal, nev: P.nev, jobs: P.jobs.map((j) => ({ hull: j.hull, pack: j.pack, fresh: !j.ship, end: j.end, foe: j.foe, win: j.win, was: j.was })), own: w.fleets.filter((m) => m.f === f).map((m) => ({ id: m.id, at: m.at, task: m.task, goal: m.goal ?? null, ships: m.ships.map((s) => ({ hull: s.hull, packs: [...s.packs], hurt: !!s.wear })) })),
    foes: [...w.foes[f]].map((g) => picture(K, g, w.day)), notes: Object.fromEntries(Object.entries(K.about).map(([g, l]) => [g, l.slice(-12).map(note)])), looks: [...K.fleets.values()].filter((q) => w.day - q.d < 12).map((q) => ({ id: q.id, about: q.about, d: q.d, conf: q.conf, site: q.site, to: q.to, n: q.ships.length, hulls: q.ships.map((s) => s.hull) })), missing: K.missing.filter((m) => m.d <= w.day).map((m) => ({ d: m.d, fleet: m.fleet, site: m.site })) };
}
export { FS, NAMES, PACKS, weight, chance, think, price, dress, believed };
