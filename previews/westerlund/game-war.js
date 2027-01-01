// The one war: the fleets and staffs of intel.js, and the mines, yards, stations and forts that pay for them. Pure, and all its state is plain data.
// It takes the place of two wars. From intel-run.js come the staffs, the reports on their way, the hunts and the raids: the functions of intel.js do the thinking. From build-war.js and build.js come the goods: everything that flies was rock before, and rock ends.
// What it does not keep: single sections, gangs and craft of a site (build.js does that for a picture), and the battle of a fight that nobody sees (chance() of intel.js decides it. Measured on 402 real fights: the side with a chance of 0.8 or more held the field in 94% of them, and the winner lost no ship)
import { chance, might, mind, bring, answer, hunt, spot, rocks, fuel, think, tonnes, size, pick, draw, price, work } from './intel.js';
import { STYLE, HULLS, WAR, PROVOKED, TURN, HOPDAYS, COST } from './intel-data.js';
import { PARTS } from './parts.js';
import { rel, pair } from './game-core.js';
import { EDGE } from './game-stars.js';
import { linked } from './game-gates.js';
import { fieldOf, hexAt, apart as hexApart, content, parse, centre } from './game-hex.js';
import { pace } from './game-map.js';
import { stow } from './space.js';
import { gather } from './play-world.js';
import { where, swept } from './war-way.js';
import { FOOD } from './war-supply.js';
import { MINDS, carelessOf, spotLines, assignEscorts, distressCalls, chooseAction, evacuateSigned, recordBlow, blowLoad, placeBlowLoad, supportCap, slipFactor, throttled, inTruce, systemWorth, prioritySystem } from './war-minds.js';
import { exportFight, resolveJoinedBattle } from './war-join.js';
// every number is a sample. KG: kg of plate for one unit of metal of intel-data.js: a ship of 60,000 t costs 60 units, so 60,000 t. NEVKG: kg of nevenite for one unit of a hop there (2.4 kg for 1,000 t, parts.js, and one unit for 60,000 t)
export const KG = 1e6, NEVKG = 144, SHARE = { plate: .85, parts: .1, supplies: .05 };
export const MINE = { plate: 1.2e6, parts: 2.8e5, fuel: 5e5, supplies: 2.5e5, nevenite: 520, most: 8, full: { plate: 1.2e9, parts: 1.6e8, fuel: 2e8, supplies: 1e8, nevenite: 4e5 } }; // kg in a day for one miner that works 1 day in 10 for the war (the rest of what build.js lets it dig feeds the towns). nevenite: for each unit of the place, by the whole station. full: a store that takes no more
export const CARRY = 1.68e6 * 12;                                            // kg that one freight convoy brings home in one trip (CRAFT.freighter.load, 12 ships)
export const OUTPOST = 2.5e7, FORT = 8e7, SHIPYARD = { days: 1 };         // kg of plate. The catalog of build-war.js: a station has 18,000 to 81,000 t, a small fort 64,000 to 205,000 t
export const AIMED = .75, HOLD = 24;                                      // samples: the share of the sorties that are raids when the leaders have named an aim (.45 without), and the days that a fleet holds a gate
export const DEAD = .25, SCARS = .004;                                    // share of a structure at which it is given up (build-war.js). SCARS: share that crews mend in a day, for .004 of its plate
export const GREAT_WAR = { slips: 2, lead: 3.5, defend: 3.5, maxHost: 35, maxBattle: 70, spot: 9, nev: 10, sup: 1e4, fuel: 2e4, siegeDay: 548, siegeLow: .015, siegeHigh: .03, desert: 1 / 3 }; // samples: campaign muster, visibility, battle cap, daily burn (kg), siege start day (year 1.5), siege hp/day, desertion on fall
export const SOVEREIGN = { nev: 120, sup: 8e4, fuel: 1.6e5, wearMax: .25 }; // samples: daily campaign nevenite/supplies/fuel burn (kg) for a Sovereign away from home, and max wear to sail
export const XENO = { gapMin: 14, gapMax: 72, signLeadMin: 2, signLeadMax: 10, safeDays: 15, stayWatch: 5, stayHarvest: 4, stayStrike: 5, bigShare: .55, sealDays: 18, traceTTL: 60, maxSigns: 24, maxTraces: 24, shiftChance: .12, raidMinForecast: .35, raidRest: 150, harvestDrain: .25, traceTech: .05, crowd: 5, hopMin: 1, hopMax: 2, falseSignChance: .28, coreDraw: 2.2, lureBonus: 3.5 }; // crowd: how much a strike is drawn to a place with many ships. raidRest: days until somebody dares a raid on one of them again. traceTech: how often a harvest leaves a piece in a wreck
export const FIRM = { all: 30, asi: 15, minds: 30 }; // samples: days that a war or a peace holds at least, unless somebody attacks. minds: days from one changed mind of the ASI to the next one, so it never turns to all others on one day
export const LOOK = 5; // sample: days between two reports of the own ships that lie somewhere else
// Samples: meetings on the way and standing hex battles (Part 2)
export const MEET = {
  spotField: .11,      // base hourly chance to spot an enemy within 1 hex in a body field
  spotOpen: .012,      // base hourly chance in open space (much wider hex)
  sameHexBoost: 1.6,   // multiplier when both occupy the exact same hex
  maskCut: .5,         // multiplier when the target fleet is masked
  dustCut: .6,         // max sight reduction from hex dust
  attackOdds: .5,      // baseline odds needed for a stronger force to attack
  fleeOdds: .44,       // below these odds a weaker force tries to run
  catchBase: .34,      // catch chance at equal speed
  catchSlope: .08,     // catch chance shift per hex/day speed advantage
  catchMin: .08,
  catchMax: .78,
  freighterHours: 1,   // hours a battle against a lone freighter stands on its hex
  fleetMinHours: 2,    // minimum hours a fleet battle stands on its hex
  fleetMaxHours: 6,    // maximum hours a fleet battle stands on its hex
  joinChance: .45,     // hourly chance a nearby fleet within 1 hex joins a standing battle
  coolHours: 36,       // hours before two groups that broke contact can meet again
  raidLoot: .5,        // share of a caught freighter's cargo a winning raider takes home
  joinedTimeoutH: 48,  // hours past endH before a joined battle without applyResult auto-resolves
};
const xenoStat = new WeakMap();
const ROAD_CACHE = new WeakMap();
const addXenoMs = (my, ms, step = false) => { const st = xenoStat.get(my) || { ms: 0, steps: 0 }; st.ms += ms; if (step) st.steps++; xenoStat.set(my, st); };
const XENO_SIGN = {
  dropout: (name) => `Sensors went dark for a minute near ${name}, then returned with no contact.`,
  cold: (name) => `Background noise dropped near ${name}; thermal bands read abnormally cold.`,
  beacon: (name) => `A relay buoy near ${name} fell silent without a fault signal.`,
};
const XENO_TRACE = {
  sealed: (name) => `Nevenite seams near ${name} will not yield; instruments read flat.`,
  scar: (name) => `Clean thermal cuts remain on structures near ${name}; no debris matches known weapons.`,
  wake: (name) => `A faint gravimetric wake lingered near ${name} after the unknown contact vanished.`,
};
function ensureXeno(w, my, r) {
  if (my.xeno) { my.xeno.lure ??= {}; return my.xeno; }
  const w0 = .25 + r('xeno/w0') * .75, w1 = .25 + r('xeno/w1') * .75, w2 = .2 + r('xeno/w2') * .7, tot = w0 + w1 + w2;
  my.xeno = {
    weights: { watch: Math.round(w0 / tot * 1e4) / 1e4, harvest: Math.round(w1 / tot * 1e4) / 1e4, strike: Math.round(w2 / tot * 1e4) / 1e4 },
    nextDay: Math.max(w.day + 4, 16 + Math.floor(r('xeno/d0') * 22)),
    pending: [],
    sealed: {},
    signs: [],
    traces: [],
    spotted: {},
    lure: {},
    raids: 0,
  };
  return my.xeno;
}
const sum = (l, f) => l.reduce((n, q) => n + f(q), 0), clip = (n, a, b) => Math.max(a, Math.min(b, n));
const sovHull = (f) => Object.keys(HULLS).find((h) => HULLS[h].fleet === f && HULLS[h].cls === 3) || null;
const isSov = (w, s) => !!(w.ships[s] && HULLS[w.ships[s].hull]?.cls === 3);

const fields = new Map(), sea = (w, p) => { const k = `${w.seed}:${p.site}`; if (!fields.has(k)) fields.set(k, rocks(p.tags.includes('hide:place') ? 7 : 2, w.seed * 20 + (p.site ?? 77))); return fields.get(k); }; // the rocks of a place follow from the seed
// the knowledge of a staff is plain in the save. The functions of intel.js want a Map and a Set
const wake = (K) => ({ ...K, fleets: new Map(K.fleets), heard: new Set(K.heard) });
const sleep = (K, day, live = null) => ({ f: K.f, about: Object.fromEntries(Object.entries(K.about).map(([g, l]) => [g, l.slice(-16)])), missing: [], fleets: [...K.fleets].filter(([id, q]) => day - q.d < 20 && (!live || live[id])), heard: [...K.heard].slice(-80), last: K.last ?? 0 });
const ship = (w, id) => ({ id, hull: w.ships[id].hull, packs: w.ships[id].mods, wear: w.ships[id].wear });
const crewOf = (hull) => HULLS[hull].crew?.length || 0;

export const ROT = 60; // days until a wreck falls apart
class Staff { // what one step needs. It lives for one day and is never saved
  constructor(w, my, x) { Object.assign(this, { w, my, x, r: x.r }); this.fs = my.fs; this.K = {}; }
  // what the leaders of a faction order (join-leaders.js, leaders-aims.js): peace: no raids · likes: what the yards build · watch: whom to build against with no enemy · aims: places and factions that raids go for · block: gates to hold · led: the player decides about war and peace. No leaders in the game: nothing of this
  order(f) { return (this.O ??= {})[f] ??= this.x.ask('leaders', 'orders', { f }) || {}; }
  style(f) { const o = this.order(f), S = STYLE[f]; return { ...S, ...(o.peace != null && { peace: o.peace }), ...(o.likes && { likes: { ...S.likes, ...o.likes } }) }; }
  bound(a, b) { return !!this.order(a).led || !!this.order(b).led || !!this.x.ask('leaders', 'treaty', { a, b }); } // chance starts no war here: the leaders do
  mind(f) { return this.K[f] ??= wake(this.my.K[f]); }
  done() { for (const f in this.K) this.my.K[f] = sleep(this.K[f], this.w.day, this.my.fleets); }
  clash(sides, place, extra = null) { return clash(this.w, sides, place, this.x, 0, extra); }
  foes(f) { return this.fs.filter((g) => g !== f && rel(this.w, f, g) === 'war'); }
  enemy(a, b) { return a !== b && (a === 'xft' || b === 'xft' || rel(this.w, a, b) === 'war'); }
  of(f) { const out = [], F = this.my.fleets; for (const id in F) if (F[id].f === f) out.push(F[id]); return out; }
  // the Sovereigns of the world, looked up one time for a day of the staffs
  sovs() { if (!this.big) { this.big = []; for (const s in this.w.ships) if (isSov(this.w, s)) this.big.push(s); } return this.big; }
  sovLive(f) { return this.sovs().filter((s) => this.w.ships[s]?.own === f && this.w.ships[s].state !== 'wreck'); }
  // what the player knows of each Sovereign: the last known state and its day. All hear of a loss and of a launch. Else somebody must see it
  sovSeen() {
    const { w, my } = this, me = w.me.faction, all = w.day % LOOK === 0;
    for (const f of my.fs) {
      const H = my.home[f], m = this.sovFleet(f), s = m?.ships[0], S = s && w.ships[s], atHome = !!S && S.at === H;
      if (S && (f === me || S.at != null && this.sees(S.at, all))) my.sov[f] = { state: atHome ? 'home' : m.task === 'campaign' ? 'war' : 'away', day: w.day, ...(S.at != null && { at: S.at }), ...((f === me || S.at === w.me.at) && { wear: Math.round((S.wear || 0) * 100) }) };
      else if (f === me || H && this.sees(H, all)) { const job = (my.jobs[f] || []).some((q) => q.what === 'sovereign'), was = my.sov[f]?.state; if (S) { if (was === 'home') my.sov[f] = { state: 'away', day: w.day }; } else if (job) my.sov[f] = { state: 'building', day: w.day }; }
    }
  }
  sovFleet(f) {
    const { my } = this, big = this.sovs(); for (const id in my.fleets) { const m = my.fleets[id]; if (m.f === f && (m.sov || m.ships.some((s) => big.includes(s)))) return m; } return null;
  }
  force(m) { return { f: m.f, ships: m.ships.map((s) => ship(this.w, s)), id: m.id, at: m.at }; }
  home(f) { return this.my.home[f] ?? null; }
  alive(f) { const H = this.home(f); return !this.my.ended?.[f] && !!H && !this.my.guest?.[f] && this.w.places[H]?.own === f; }
  store(f) { const H = this.home(f); return H && !this.my.guest?.[f] ? this.w.places[H]?.store || {} : {}; }
  purse(f) { const s = this.store(f); return { metal: Math.min(...Object.entries(SHARE).map(([g, q]) => (s[g] || 0) / q)) / KG, nev: (s.nevenite || 0) / 1000 }; }
  spend(f, metal, nev, why) { const { x } = this, H = this.home(f), s = this.store(f); if (!this.alive(f) || Object.entries(SHARE).some(([g, q]) => (s[g] || 0) < metal * KG * q) || (s.nevenite || 0) < nev * 1000) return false; for (const g in SHARE) x.use(H, g, metal * KG * SHARE[g], why); if (nev) x.use(H, 'nevenite', nev * 1000, why); return true; }
  held(f) { return Object.keys(this.w.places).filter((p) => { const P = this.w.places[p]; return P.own === f && (P.site != null || P.kind === 'gate'); }); } // places of others (a camp, a holding) pay no tax and fill no limit

  // ---- the roads of the fleets: from place to place, never through a gate (a fleet does not trust them)
  // places at one body are neighbours, and so are those of two bodies that one hop joins. A body that is too far from all others is joined to the next one: there the fleet makes more hops. From one star to another only through a gate. A fleet can force a gate that is held against it: then it fights at the far end
  roadCache() {
    const P = this.w.places;
    let sig = '';
    for (const p in P) { const Q = P[p]; if (Q.site != null || linked(Q)) sig += `${p}|${Q.system}|${Q.pos[0]}|${Q.pos[2]}|${Q.link || ''};`; }
    let c = ROAD_CACHE.get(this.w);
    if (!c || c.sig !== sig) {
      const net = this.roads();
      c = { sig, net, ways: new Map() };
      ROAD_CACHE.set(this.w, c);
    }
    this.net = c.net; this.ways = c.ways;
    return c;
  }
  near(p) { return (this.net ?? this.roadCache().net)[p]; }
  roads() { const L = this.sites(), N = Object.fromEntries(L.map((a) => [a, []])), on = (a, b) => this.w.places[a].system === this.w.places[b].system, join = (a, b) => { N[a].push(b); N[b].push(a); }; L.forEach((a, i) => { for (const b of L.slice(i + 1)) if (on(a, b) && this.gap(a, b) < .72 * EDGE) join(a, b); }); for (const y of new Set(L.map((p) => this.w.places[p].system))) for (;;) { const all = L.filter((p) => this.w.places[p].system === y), seen = new Set([all[0]]); for (const a of seen) for (const b of N[a]) seen.add(b); const rest = all.filter((p) => !seen.has(p)); if (!rest.length) break; let best = null; for (const a of seen) for (const b of rest) if (!best || this.gap(a, b) < best[0]) best = [this.gap(a, b), a, b]; join(best[1], best[2]); } for (const p of L) { const q = this.w.places[p].link; if (q && N[q] && p < q) join(p, q); /* the other end can be gone */ } return N; }
  sites() { return Object.keys(this.w.places).filter((p) => this.w.places[p].site != null || linked(this.w.places[p])); } // a gate is a stop too: there a fleet can hold the way between two stars
  gap(a, b) { if (this.w.places[a].system !== this.w.places[b].system) return .5 * EDGE; const p = this.w.places[a].pos, q = this.w.places[b].pos; return Math.hypot(p[0] - q[0], p[2] - q[2]); }
  path(a, b) { const c = this.ways ? this : this.roadCache(), k = `${a}|${b}`, l = c.ways.has(k) ? c.ways.get(k) : this.search(a, b); c.ways.set(k, l); return l && [...l]; } // cached per world topology
  search(a, b) { if (a === b) return [a]; if (!this.near(a) || !this.near(b)) return null; /* a port that somebody built later is on no road */ const D = { [a]: 0 }, P = {}, open = [a]; while (open.length) { let bi = 0, bd = D[open[0]]; for (let i = 1; i < open.length; i++) { const d = D[open[i]]; if (d < bd) { bd = d; bi = i; } } const c = open.splice(bi, 1)[0]; if (c === b) break; for (const n of this.near(c)) { const g = this.gap(c, n), d = D[c] + Math.max(1, Math.ceil(g / (.72 * EDGE))) + g / 4.5e14; if (d < (D[n] ?? Infinity)) { D[n] = d; P[n] = c; open.push(n); } } } const l = [b]; while (l[0] !== a) { if (!P[l[0]]) return null; l.unshift(P[l[0]]); } return l; } // null: no road
  hops(a, b) { const l = this.path(a, b); return l ? l.length - 1 : Infinity; }

  // ---- goods
  dig() {
    const { w, x, my } = this; for (const p in my.works) { const W = my.works[p], P = w.places[p], s = P.store; if (!P.own) continue; const pf = x.ask('trade', 'placeFood', { at: p }), hMine = (pf?.hungry ? (p === this.home(P.own) ? FOOD.hungryCapMine : FOOD.hungryMine) : 1) * (throttled(my, w.day, p) ? MINDS.throttleCut : 1), hRep = (pf?.hungry ? FOOD.hungryRepair : 1) / (pf?.dockSlow || 1) * slipFactor(my, w.day, P.own, p); if (P.kind === 'gate') { if (W.hp < 1 && W.last + 5 < w.day && this.alive(P.own) && x.use(this.home(P.own), 'plate', OUTPOST * SCARS, 'repair')) W.hp = Math.min(1, W.hp + SCARS * 2 * hRep); continue; } const k = W.miners * clip(W.hp * 1.4, 0, 1) * (P.metal / 14) * hMine;
      const take = (rock, l) => { const want = l.filter(([g]) => (s[g] || 0) < MINE.full[g]), kg = sum(want, ([g, q]) => MINE[g] * q); if (!kg) return; const got = x.dig(p, rock, kg / .62) * .62 / kg; if (got > 0) for (const [g, q] of want) x.make(p, g, MINE[g] * q * got, 'mine'); }; take('ore', [['plate', k], ['parts', k]]); take('ice', [['fuel', W.miners * W.hp * hMine], ['supplies', W.miners * W.hp * hMine]]);
      if ((s.nevenite || 0) < MINE.full.nevenite && !(my.xeno?.sealed?.[p] > w.day)) { const n = x.dig(p, 'nevenite', P.nev * MINE.nevenite * W.hp * hMine); if (n) x.make(p, 'nevenite', n, 'mine'); }
      if (W.hp < 1 && W.last + 5 < w.day && !my.sieges?.[p]) { const plate = OUTPOST * SCARS; if (x.use(p, 'plate', plate, 'repair')) W.hp = Math.min(1, W.hp + SCARS * (STYLE[P.own]?.fast || 1) * hRep); } if (W.hp >= .999) W.hp = 1; }
    // convoys bring what an outpost has to the capital, one trip for each 4 days and hop. Enemies on the road or a siege stop them
    if (w.day % 4 === 0) for (const p in my.works) { const f = w.places[p].own, H = f && this.home(f); if (!f || !this.alive(f) || p === H || my.sieges?.[p] || my.sieges?.[H]) continue; const route = this.path(p, H); if (!route) continue; let shut = false; for (let i = 1; i < route.length; i++) { const q = route[i]; if (w.places[q].link === route[i - 1] && w.places[q].own && rel(w, f, w.places[q].own) === 'war') { shut = true; break; } if (i < route.length - 1 && this.block(q, f)) { shut = true; break; } } if (shut) continue; const isFarm = !!x.ask('trade', 'foodWorld', { at: p }); let room = CARRY / Math.max(1, route.length - 1); /* plate would fill the convoy for years: a capital with less than one load of supplies, which its farms need, gets them first */ for (const g of (w.places[H].store.supplies || 0) < CARRY ? ['nevenite', 'supplies', 'parts', 'plate', 'fuel'] : ['nevenite', 'parts', 'plate', 'supplies', 'fuel']) { const keep = g === 'supplies' && isFarm ? FOOD.farmSupKeep : 0; const kg = Math.min(room, Math.max(0, (w.places[p].store[g] || 0) - keep) * .8); if (kg > 1) { x.move(p, H, g, kg); room -= kg; } } }
  }
  // does the player, or somebody who tells the player, see this place now? The same field, an own place or ship there, and the stations of the own faction
  sees(p, ships = true) { // ships: also look where the own ships are, which goes through all ships of the world
    const { w } = this, P = w.places[p]; if (!P) return false;
    if (P.own === 'me' || P.own && P.own === w.me.faction) return true;
    if (this.field === undefined) { const h = w.me.at && hexAt(w, w.me.at); this.field = h ? fieldOf(h) : null; } if (this.field && P.hex && P.hex.startsWith(this.field) && fieldOf(P.hex) === this.field) return true;
    if (!ships) return false;
    if (!this.mineAt) { this.mineAt = new Set(); for (const s in w.ships) if (w.ships[s].own === 'me' && w.ships[s].state !== 'wreck') this.mineAt.add(w.ships[s].at); }
    return this.mineAt.has(p);
  }
  observersAt(p) {
    const { w, my } = this, P = w.places[p], out = new Set();
    if (!P) return [];
    if (P.own && my.fs.includes(P.own)) out.add(P.own);
    const fKey = P.hex ? fieldOf(P.hex) : null;
    for (const pr of my.probes || []) if (pr.site === p && my.fs.includes(pr.f)) out.add(pr.f);
    for (const fm of Object.values(my.fleets || {})) {
      if (!fm.ships.length || fm.f === 'xft' || !my.fs.includes(fm.f)) continue;
      if (fm.at === p) { out.add(fm.f); continue; }
      if (fKey) { const h = hexAt(w, fm.ships[0]); if (h && fieldOf(h) === fKey) out.add(fm.f); }
    }
    return [...out].sort();
  }
  findTraces() { for (const t of this.my.xeno.traces) if (t.seen == null && this.sees(t.place)) t.seen = this.w.day; }
  isPassiveXeno(m) { return m.f === 'xft' && m.intent === 'watch' && !m.provoked; }
  block(p, f) { const F = this.my.fleets; for (const id in F) { const m = F[id]; if (m.at === p && this.enemy(m.f, f) && !this.isPassiveXeno(m)) return true; } return false; }

  // ---- the yards: ships, refits, miners, outposts, forts. All take days, and all cost goods on the day of the order
  yards() {
    const { w, x, my } = this; for (const f of this.fs) { if (!this.alive(f)) continue; const S = STYLE[f], H = this.home(f), W = my.works[H];
      for (const j of my.jobs[f].filter((q) => q.what === 'sovereign')) {
        if (this.sovLive(f).length) { my.jobs[f].splice(my.jobs[f].indexOf(j), 1); continue; }
        const dm = Math.max(0, Math.min(j.metal - j.paidMetal, j.metal / j.days)), dn = Math.max(0, Math.min(j.nev - j.paidNev, j.nev / j.days));
        if ((dm <= 1e-6 && dn <= 1e-6) || this.spend(f, dm, dn, 'sovereign')) { j.paidMetal += dm; j.paidNev += dn; j.done++; }
        if (j.done >= j.days && j.paidMetal >= j.metal - 1e-4 && j.paidNev >= j.nev - 1e-4) {
          my.jobs[f].splice(my.jobs[f].indexOf(j), 1);
          const s = x.ship({ hull: j.hull, own: f, at: H, crew: crewOf(j.hull), mods: [], tags: ['can:fight', 'sovereign'] });
          this.big = null; const sm = this.fleet(f, [s], H); sm.sov = true; my.built[f]++;
          my.sov[f] = { state: 'home', day: w.day, at: H }; x.say('sovereign.built', { f, ship: s, at: H, metal: Math.round(j.paidMetal * 1000) / 1000, nev: Math.round(j.paidNev * 1000) / 1000, days: w.day - j.start });
        }
      }
      for (const j of my.jobs[f].filter((q) => q.what !== 'sovereign' && q.end <= w.day)) { my.jobs[f].splice(my.jobs[f].indexOf(j), 1); if (j.what === 'ship') { const s = x.ship({ hull: j.hull, own: f, at: H, crew: crewOf(j.hull), mods: j.mods, tags: ['can:fight'] }), m = this.of(f).find((q) => q.task === 'home' && !q.sov && q.ships.length < S.fleet[1]); if (m) m.ships.push(s); else this.fleet(f, [s]); my.built[f]++; } else if (j.what === 'refit') { if (w.ships[j.ship]) { x.fit(j.ship, j.mods); x.set(j.ship, { state: 'fit' }); x.mend(j.ship, 1); } } else if (j.what === 'miner') { if (my.works[j.at] && w.places[j.at].own === f) my.works[j.at].miners++; } else if (j.what === 'fort') { if (my.works[j.at] && w.places[j.at].own === f) my.works[j.at].fort++; } else if (j.what === 'outpost') { if (w.places[j.at].own) { x.make(H, 'plate', OUTPOST * .5, 'the goods came back'); continue; } x.give(j.at, f); my.works[j.at] = { miners: w.places[j.at].kind === 'gate' ? 0 : 2, fort: 0, hp: .6, last: w.day }; } }
      for (const m of this.of(f)) if (m.task === 'home') for (const s of m.ships) { const q = w.ships[s]; if (q.wear && q.state === 'fit' && x.use(H, 'plate', tonnes(ship(w, s)) * 1000 * .3 * Math.min(q.wear, .03), 'repair')) x.mend(s, .03 / (1 + size(ship(w, s)) * .5)); }
      { const busy = new Set(this.of(f).flatMap((m) => m.ships)); for (const s in w.ships) { const q = w.ships[s]; if (q.own !== f || q.at !== H || q.state !== 'fit' || busy.has(s) || !q.tags.includes('can:fight') || !HULLS[q.hull]) continue; if (isSov(w, s)) { if (!this.sovFleet(f)) { const sm = this.fleet(f, [s], H); sm.sov = true; } continue; } const m = this.of(f).find((o) => o.task === 'home' && !o.sov && o.ships.length < S.fleet[1]); if (m) m.ships.push(s); else this.fleet(f, [s]); } } // a ship that came home from somewhere else (an amnesty, a prize) serves again
      const small = this.of(f).filter((m) => m.task === 'home' && !m.sov).sort((a, b) => b.ships.length - a.ships.length); if (small.length > 1) { const a = small[0], b = small.at(-1); while (a.ships.length < S.fleet[1] && b.ships.length && b.ships.length < S.fleet[0]) a.ships.push(b.ships.pop()); if (!b.ships.length) delete my.fleets[b.id]; } void W; }
  }
  fleet(f, ships, at = this.home(f)) { const id = `f${++this.my.n}`; return this.my.fleets[id] = { id, f, ships, at, spot: [20000, 0], route: [], until: 0, task: 'home', mask: null, goal: null, prey: null, ready: 0, met: false, seen: [], fresh: false, next: null, fought: 0 }; }
  grow(f) { // more of everything that makes a faction strong: miners, then outposts at high-worth core/mid places, then forts
    if (!this.alive(f)) return; const { w, x, my, r } = this, J = my.jobs[f], home = this.home(f); if (J.filter((j) => !/ship|refit|sovereign/.test(j.what)).length > 1) return; const held = this.held(f), s = this.store(f), days = (to, kg) => Math.ceil((4 + 2 * HOPDAYS * this.hops(home, to) * Math.ceil(kg / CARRY)) / STYLE[f].fast + 3);
    const poor = held.filter((p) => my.works[p]?.miners < MINE.most && w.places[p].rock.ore > 1e8); if (poor.length && r() < .45 && (s.plate || 0) > 6e6) { const at = pick(poor, r); if (x.use(home, 'plate', 9e5, 'miner')) J.push({ what: 'miner', at, end: w.day + days(at, 9e5) }); return; }
    const free = this.sites().filter((p) => !w.places[p].own && this.hops(home, p) < 6 && !this.block(p, f) && !Object.values(my.jobs).flat().some((j) => j.what === 'outpost' && j.at === p));
    const doors = free.filter((p) => w.places[p].kind === 'gate');
    const pool = doors.length ? doors : free;
    if (pool.length && (doors.length || held.filter((p) => w.places[p].kind !== 'gate').length < 6) && (s.plate || 0) > OUTPOST * 2.5) {
      const worthOf = (p) => { const P = w.places[p], h = Math.max(1, this.hops(home, p)); return (systemWorth(w, my, P.system, f) + (P.nev || 0) * 35 + (P.metal || 0) * .8 + (P.kind === 'gate' ? 18 : 0)) / (1 + h * .45); };
      const at = pool.sort((a, b) => worthOf(b) - worthOf(a) || (a < b ? -1 : 1))[0];
      if (x.use(home, 'plate', OUTPOST, 'outpost')) J.push({ what: 'outpost', at, end: w.day + days(at, OUTPOST) });
      return;
    }
    const weak = held.filter((p) => my.works[p] && my.works[p].fort < 2); if (weak.length && (s.plate || 0) > FORT * 1.8) { const at = pick(weak, r); if (x.use(home, 'plate', FORT, 'fort')) J.push({ what: 'fort', at, end: w.day + days(at, FORT) }); }
  }

  // ---- fleets on their way
  send(m, to, task, more = {}) { if (task !== 'home') { const sail = this.x.ask('trade', 'sail', { f: m.f }) ?? 1; if (sail < 1 && this.r() > sail) return false; } /* a faction without gas or arms sends fewer ships, each at full strength */ const go = this.path(m.at, to); if (!go || go.length < 2 && to !== m.at) return false; const jumps = go.filter((q, i) => i && this.w.places[q].link !== go[i - 1]).length /* the way through a gate burns nothing (the Administrator) */, kg = fuel(this.force(m), jumps) * NEVKG * 2; if (kg > 0 && !this.x.use(this.home(m.f), 'nevenite', kg, 'jump')) return false; m.route = go.slice(1); m.task = task; m.until = this.w.day; m.goal = to; m.met = false; Object.assign(m, more); const S = STYLE[m.f]; m.mask = this.r() < S.mask ? (sum(m.ships, (s) => tonnes(ship(this.w, s))) > 9e4 && this.r() < .5 ? 'less' : 'more') : null; return true; }
  finishCamp(id, f, won) {
    if (!id) return;
    const done = (this.my.doneCamp ??= {});
    if (done[id]) return;
    done[id] = this.w.day;
    this.x.say('great.done', { id, f, won });
  }
  returnGuests() {
    const { w, x, my } = this;
    if (!my.guest) return;
    for (const [f, host] of Object.entries(my.guest)) {
      const own = this.sites().find((q) => w.places[q].own === f && w.places[q].kind !== 'gate');
      if (own) { my.home[f] = own; delete my.guest[f]; x.say('seat.moved', { f, home: own, guest: null, mode: 'returned' }); continue; }
      const free = this.sites().find((q) => !w.places[q].own && w.places[q].kind !== 'gate');
      if (free) { x.give(free, f); my.works[free] = { miners: 2, fort: 0, hp: .5, last: w.day }; my.home[f] = free; delete my.guest[f]; x.say('seat.moved', { f, home: free, guest: null, mode: 'returned' }); continue; }
      if (!this.alive(host)) {
        const alt = this.fs.find((g) => g !== f && this.alive(g) && rel(w, f, g) === 'ally');
        if (alt) { my.guest[f] = alt; my.home[f] = my.home[alt]; continue; }
        const homes = new Set(Object.values(my.home).filter(Boolean));
        const by = my.victor?.[f], back = by && this.sites().find((q) => w.places[q].own === by && w.places[q].kind !== 'gate' && !homes.has(q)) /* only who drove them out pays. No free place and none of the victor: they wait */;
        if (back) { x.give(back, f); my.works[back] = { miners: 2, fort: 0, hp: .4, last: w.day }; my.home[f] = back; delete my.guest?.[f]; x.say('seat.moved', { f, home: back, guest: null, mode: 'returned' }); }
      }
    }
    for (const f in my.victor) if (!my.guest[f]) delete my.victor[f];
    if (!Object.keys(my.guest).length) { delete my.guest; delete my.victor; }
  }
  move(m) {
    const { w, x, my, r } = this;
    if (this.inBattle(m.id)) return;
    if (m.next) {
      if (!m.ships.every((s) => w.ships[s]?.at === m.next)) return;
      m.at = m.next; m.next = null; m.fresh = true; m.seen = [];
      if (m.f === 'xft') {
        const stay = m.intent === 'harvest' ? XENO.stayHarvest : m.intent === 'strike' ? XENO.stayStrike : XENO.stayWatch;
        m.until = w.day + stay; m.acted = false;
        (m.visited ??= []).push(m.at);
        x.say('visit', { place: m.at });
        return;
      }
      if (m.fetch && m.at === m.goal && m.ships.length) {
        delete m.fetch;
        for (const ws of Object.keys(w.ships)) {
          const W = w.ships[ws];
          if (W.state !== 'wreck' || W.at !== m.at) continue;
          for (const g of ['xenotech', 'salvage']) {
            const avail = W.hold?.[g] || 0;
            if (avail > 0) { stow(w, x, ws, m.ships, g, avail); break; }
          }
        }
      }
      m.until = w.day + HOPDAYS - 1;
      const a = r() * 6.283, d = 5000 + r() * 65000; m.spot = [Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d)];
      return;
    }
    if (m.task === 'reserve' && m.until <= w.day) { m.task = 'home'; m.ready = w.day; }
    if (m.task === 'hold' && m.held && m.orderedHold && !this.order(m.f).block?.includes(m.at)) m.until = w.day; /* the order has ended: it goes home */
    if (m.task === 'muster' || m.task === 'defend') { const G = this.order(m.f).great; if (!G || G.id !== m.camp) { delete m.camp; const H = this.home(m.f); if (m.at === H) { m.task = 'home'; m.until = w.day; } else { m.route = (this.path(m.at, H) || [H]).slice(1); m.task = 'back'; m.goal = H; m.until = w.day; } return; } if (!m.route.length) return; }
    if (m.camp && m.task === 'raid' && this.order(m.f).great?.id !== m.camp) delete m.camp;
    if (m.task === 'campaign') { const G = this.order(m.f).great, H = this.home(m.f); if (!G || G.id !== m.camp) { delete m.camp; if (m.at === H) { m.task = 'home'; m.until = w.day; } else { m.route = (this.path(m.at, H) || [H]).slice(1); m.task = 'back'; m.goal = H; m.until = w.day; } return; } if (m.at !== H && H) { const nevNeed = sum(m.ships, (s) => (isSov(w, s) ? SOVEREIGN.nev : GREAT_WAR.nev)), supNeed = sum(m.ships, (s) => (isSov(w, s) ? SOVEREIGN.sup : GREAT_WAR.sup)), fuelNeed = sum(m.ships, (s) => (isSov(w, s) ? SOVEREIGN.fuel : GREAT_WAR.fuel)), S = this.store(m.f), ok = (S.nevenite || 0) >= nevNeed && (S.supplies || 0) >= supNeed && (S.fuel || 0) >= fuelNeed; if (!ok) { const cid = m.camp; delete m.camp; const lastCamp = !this.of(m.f).some((q) => q !== m && q.camp === cid && q.task === 'campaign' && q.ships.length); if (lastCamp) { if (my.sieges?.[m.at]?.by === m.f) delete my.sieges[m.at]; if (G.role === 'lead') this.finishCamp(cid, m.f, false); } m.route = (this.path(m.at, H) || [H]).slice(1); m.task = 'back'; m.goal = H; m.until = w.day; return; } x.use(H, 'nevenite', nevNeed, 'campaign'); x.use(H, 'supplies', supNeed, 'campaign'); x.use(H, 'fuel', fuelNeed, 'campaign'); } }
    if (m.f === 'xft') { if (m.until <= w.day) this.xenoLeave(m); return; }
    if (m.task === 'home' || m.until > w.day) return;
    if (m.route.length) { m.next = m.route.shift(); for (const s of m.ships) x.go(s, m.next, 1); this.along(m); m.at = null; return; }
    const H = this.home(m.f); if (m.at === H && m.task !== 'campaign') { m.task = 'home'; m.mask = null; m.prey = null; delete m.protect; delete m.stayUntil; delete m.stayDays; delete m.guardLine; delete m.orderedHold; delete m.camp; m.ready = w.day + 3; return; }
    if (m.task === 'escort') {
      delete m.protect;
      const fw = x.ask('trade', 'foodWorld', { f: m.f });
      if (fw && m.at === fw && fw !== H) { m.task = 'guard_line'; m.goal = fw; m.stayUntil = w.day + MINDS.guardPatrolDays; m.until = w.day + 1; return; }
      m.route = (this.path(m.at, H) || [H]).slice(1); m.task = 'back'; m.goal = H; return;
    }
    if ((m.task === 'guard_line' || m.task === 'hunt_line') && m.at === m.goal) {
      if (m.stayDays > 0) { m.stayUntil = w.day + m.stayDays; delete m.stayDays; }
      if ((m.stayUntil || 0) > w.day) { m.until = w.day + 1; return; }
    }
    if (m.task === 'aid' && m.at === m.goal && this.block(m.at, m.f)) { m.until = w.day + 1; return; }
    if (m.task === 'hold' && m.at === m.goal && !m.held) { m.held = true; m.until = w.day + (this.order(m.f).block?.includes(m.at) ? HOLD : Math.ceil(HOLD / 2)); return; } // a blockade: it waits at the gate, fights who comes and stops the convoys
    const own = w.places[m.at].own; if (m.task === 'raid' && own && this.enemy(m.f, own) && this.raid(m, own)) { m.until = w.day + 2; return; } // it stays as long as there is something to break
    if (m.task === 'campaign') {
      if (own && this.enemy(m.f, own)) {
        const seat = m.at === this.home(own) && !my.guest?.[own];
        if (seat && w.day >= GREAT_WAR.siegeDay && my.works[m.at]?.hp <= .35) { if (this.siege(m, own)) return; }
        else if (this.raid(m, own)) { m.until = w.day + 2; return; }
        else if (seat && w.day >= GREAT_WAR.siegeDay) { if (this.siege(m, own)) return; }
        if (m.camp && this.order(m.f).great?.role === 'lead') this.finishCamp(m.camp, m.f, true);
      } else if (m.camp && this.order(m.f).great?.role === 'lead') this.finishCamp(m.camp, m.f, false);
      delete m.camp;
    }
    m.route = (this.path(m.at, H) || [H]).slice(1); m.task = 'back'; m.goal = H; delete m.camp;
  }
  xenoAct(m) {
    const t0 = performance.now(), { w, x, my, r } = this, p = m.at, P = p && w.places[p];
    if (!P) { addXenoMs(my, performance.now() - t0); return; }
    const X = ensureXeno(w, my, r);
    const quiet = throttled(my, w.day, p);
    if (m.intent === 'watch' && !m.provoked && w.me.at) {
      const mh = hexAt(w, w.me.at), ph = P.hex;
      if (mh && ph && fieldOf(mh) === fieldOf(ph)) {
        const holds = x.ask('demis', 'holds', {});
        if (holds?.piece || holds?.mind) { m.provoked = true; m.intent = 'strike'; }
      }
    }
    if (m.intent === 'watch' && !m.provoked) { addXenoMs(my, performance.now() - t0); return; }
    if (m.intent === 'harvest' && !m.acted) {
      m.acted = true;
      const drain = quiet ? XENO.harvestDrain * .4 : XENO.harvestDrain;
      const nev = P.store?.nevenite || 0;
      if (nev > 10) x.use(p, 'nevenite', Math.floor(nev * drain), 'xeno harvest');
      X.sealed[p] = w.day + (quiet ? Math.round(XENO.sealDays * .5) : XENO.sealDays);
      const wr = Object.keys(w.ships).find((s) => w.ships[s].state === 'wreck' && w.ships[s].at === p && !(w.ships[s].hold?.xenotech > 0));
      if (wr && r('xeno/tech') < XENO.traceTech) x.make(wr, 'xenotech', 1000, 'xeno trace');
      X.traces.push({ day: w.day, place: p, what: 'sealed', by: this.observersAt(p), text: XENO_TRACE.sealed(P.name), ...(this.sees(p) && { seen: w.day }) });
      if (X.traces.length > XENO.maxTraces) X.traces.shift();
    } else if ((m.intent === 'strike' || m.provoked) && !m.acted) {
      m.acted = true;
      x.say('xeno.strike', { place: p, hex: P.hex, by: 'xft', ship: m.ships[0] });
      const W = my.works[p];
      const dmg = quiet ? .07 : .15;
      const blowAmt = quiet ? MINDS.blowXeno * .45 : MINDS.blowXeno;
      if (W && P.kind !== 'capital' && P.kind !== 'gate' && P.own && P.own !== 'me' && p !== this.home(P.own)) { W.hp = Math.max(.35, W.hp - dmg); W.last = w.day; recordBlow(my, w.day, P.own, blowAmt, 'xeno', p); }
      else if (W && P.kind === 'capital' && P.own !== 'me') { if (!quiet) { if (W.fort > 1) W.fort--; else if (W.miners > 1) W.miners--; } W.last = w.day; recordBlow(my, w.day, P.own, blowAmt, 'xeno', p); } // a capital loses one fort or one miner, never the last one
      X.traces.push({ day: w.day, place: p, what: 'scar', by: this.observersAt(p), text: XENO_TRACE.scar(P.name), ...(this.sees(p) && { seen: w.day }) });
      if (X.traces.length > XENO.maxTraces) X.traces.shift();
    }
    addXenoMs(my, performance.now() - t0);
  }
  xenoLeave(m) {
    const t0 = performance.now(), { w, x, my, r } = this, X = ensureXeno(w, my, r), p = m.at, P = p && w.places[p];
    if (!m.acted && P) {
      X.traces.push({ day: w.day, place: p, what: 'wake', by: this.observersAt(p), text: XENO_TRACE.wake(P.name), ...(this.sees(p) && { seen: w.day }) });
      if (X.traces.length > XENO.maxTraces) X.traces.shift();
    }
    // Roam neighbor-to-neighbor before vanishing (biased toward core richness, Nevenite, ships, and lures)
    if ((m.hopsLeft || 0) > 0 && p && m.ships.length) {
      const vis = new Set(m.visited || [p]);
      const adj = (this.near(p) || []).filter((q) => w.places[q] && w.places[q].kind !== 'gate' && !vis.has(q));
      const pool = adj.length ? adj : [...new Set((this.near(p) || []).flatMap((g) => this.near(g) || []))].filter((q) => q !== p && w.places[q] && w.places[q].kind !== 'gate' && !vis.has(q));
      const safePool = w.day <= XENO.safeDays ? pool.filter((q) => q !== w.me.at) : pool;
      if (safePool.length) {
        const shipsAt = {}; for (const fm of Object.values(my.fleets)) if (fm.at && fm.f !== 'xft') shipsAt[fm.at] = (shipsAt[fm.at] || 0) + fm.ships.length;
        const wts = safePool.map((q) => {
          const Q = w.places[q], depth = w.systems[Q.system]?.coreDepth || .2;
          return (1 + depth * XENO.coreDraw + (Q.nev || 0) * 1.4 + (shipsAt[q] || 0) * .8 + ((X.lure?.[q] || 0) > w.day ? XENO.lureBonus : 0)) * (throttled(my, w.day, q) ? .6 : 1);
        });
        let pick = r(`xeno/hop/${m.id}/${m.hopsLeft}`) * wts.reduce((a, b) => a + b, 0), dest = safePool[0];
        for (let i = 0; i < safePool.length; i++) { pick -= wts[i]; if (pick <= 0) { dest = safePool[i]; break; } }
        X.signs.push({ day: w.day, place: dest, what: 'dropout', by: this.observersAt(dest), text: XENO_SIGN.dropout(w.places[dest].name), ...(this.sees(dest) && { seen: w.day }) });
        if (X.signs.length > XENO.maxSigns) X.signs.shift();
        m.hopsLeft--; m.next = dest; m.at = null; m.acted = false; delete X.spotted[m.id];
        for (const s of m.ships) x.go(s, dest, 1);
        addXenoMs(my, performance.now() - t0);
        return;
      }
    }
    delete X.spotted[m.id];
    for (const s of m.ships) x.scrap(s);
    delete my.fleets[m.id];
    addXenoMs(my, performance.now() - t0);
  }
  // the player who joined flies with the host, from place to place. Each jump takes 1 day, as for the fleets of the host (an own trip can take longer: the fleet chooses the way), and the nevenite of an own trip
  along(m) {
    const { w, x, my } = this, J = my.joined, s = w.me.ship, S = w.ships[s];
    if (!J || J.role === 'defend' /* who defends stays at the place under attack */ || S?.at !== m.at || m.task !== 'campaign' || m.camp !== J.id || !hostOf(J).includes(m.f)) return;
    if (J.fleet !== m.id && my.fleets[J.fleet]?.camp === J.id && my.fleets[J.fleet].at === m.at) return; // its own fleet of the host is still here
    const q = x.ask('map', 'way', { ship: s, to: m.next }), why = S.state !== 'fit' ? 'Your ship cannot fly now. ' : w.sys.me?.meet || w.sys.me?.trip ? 'Something else holds you. ' : !q || q.no ? 'Your ship cannot follow. ' : (S.hold.nevenite || 0) < q.kg ? `The next jump of the host needs ${q.kg} kg of nevenite. ` : '';
    if (why) { apart(my, x, why); return; }
    if (q.kg) x.use(s, 'nevenite', q.kg, 'jump');
    const k = q.stops?.at(-1); x.say('host.leg', { ship: s, host: J.id, from: m.at, to: m.next, kg: q.kg || 0, stop: { at: m.next, pos: k?.pos, hex: k?.hex, what: q.kg ? 'hop' : k?.what || 'fly', gate: null, day: w.day + 1 } }); // before the departure: game-me.js makes a trip of it, and the escorts read that trip
    J.fleet = m.id; J.to = m.next; x.go(s, m.next, 1);
  }
  // is a fleet of f in the battle that waits for the fight of the player?
  waits(f) { return !!this.my.campBattle?.groupIds.flat().some((id) => this.my.fleets[id]?.f === f); }
  // A campaign host can besiege an enemy capital past .35 (only from year 1.5 onward).
  siege(m, own) {
    const { w, my } = this, p = m.at, W = my.works[p]; if (!W) return false;
    const prev = my.sieges?.[p];
    if (prev && prev.hit === w.day && prev.own === own) { m.until = w.day; return true; }
    (my.sieges ??= {})[p] = { by: m.f, own, camp: m.camp, since: prev?.since ?? w.day, hit: w.day };
    W.last = w.day;
    const host = Object.values(my.fleets).filter((q) => q.at === p && q.task === 'campaign' && (q.f === m.f || (!this.enemy(q.f, m.f) && this.enemy(q.f, own))));
    const strong = sum(host.length ? host : [m], (q) => sum(q.ships, (s) => might(q.f, ship(w, s)) * (1 - w.ships[s].wear)));
    const drop = clip((GREAT_WAR.siegeLow + (GREAT_WAR.siegeHigh - GREAT_WAR.siegeLow) * Math.min(1, strong / 10)) / (1 + (W.fort || 0) * .35), .008, GREAT_WAR.siegeHigh);
    W.hp = Math.max(0, W.hp - drop);
    if (W.hp > 0) { m.until = w.day; return true; }
    this.fallSeat(p, m, own);
    return false;
  }
  // Capital fall: half looted, quarter burned, quarter stays; 1/3 ships desert; government continues (a)-(d) or ends.
  fallSeat(p, m, own) {
    const { w, x, my } = this, P = w.places[p], by = m.f, camp = m.camp;
    if (my.sieges) delete my.sieges[p];
    if (my.sieges && !Object.keys(my.sieges).length) delete my.sieges;
    x.say('seat.fall', { f: own, by, at: p });
    for (const g of Object.keys(P.store)) {
      const kg = P.store[g] || 0; if (kg <= 1) continue;
      const loot = Math.floor(kg * .5), burn = Math.floor(kg * .25);
      if (m.ships.length && loot > 0) stow(w, x, p, m.ships, g, loot);
      if (burn > 0) x.use(p, g, burn, 'seat fall');
    }
    x.give(p, by);
    my.works[p] = { miners: 3, fort: 1, hp: .4, last: w.day };
    // One in three surviving ships of the fallen faction deserts to pirates.
    for (const fm of this.of(own)) {
      const keep = [];
      for (const s of fm.ships) {
        if (w.ships[s] && w.ships[s].state !== 'wreck' && !isSov(w, s) && this.r() < GREAT_WAR.desert) x.give(s, 'pir');
        else if (w.ships[s]) keep.push(s);
      }
      fm.ships = keep;
      if (!keep.length) delete my.fleets[fm.id];
    }
    const prot = !!this.order(own).led || !!x.ask('leaders', 'protected', { f: own }) || w.me.faction === own;
    const score = (q) => (my.works[q]?.hp || .5) * ((my.works[q]?.miners || 1) + (my.works[q]?.fort || 0) * 2) + (w.places[q].store?.plate || 0) / 1e7;
    const others = this.sites().filter((q) => q !== p && w.places[q].own === own && w.places[q].kind !== 'gate').sort((a, b) => score(b) - score(a) || (a < b ? -1 : 1));
    const free = this.sites().filter((q) => q !== p && !w.places[q].own && w.places[q].kind !== 'gate');
    const canSign = own !== 'mma' && by !== 'mma' && own !== 'asi' && by !== 'asi';
    const host = this.fs.find((g) => g !== own && g !== by && this.alive(g) && rel(w, own, g) === 'ally');
    let mode = 'end';
    const homes = new Set(Object.values(my.home).filter(Boolean));
    const victorBack = this.sites().find((q) => q !== p && w.places[q].own === by && w.places[q].kind !== 'gate' && q !== my.home[by] && !homes.has(q));
    if (others.length) {
      my.home[own] = others[0]; delete my.guest?.[own]; mode = 'moved';
    } else if (free.length) {
      const q = free[0]; x.give(q, own); my.works[q] = { miners: 2, fort: 0, hp: .5, last: w.day };
      let room = OUTPOST;
      for (const fm of this.of(own)) for (const s of fm.ships) for (const g of Object.keys(w.ships[s]?.hold || {})) {
        const kg = Math.min(room, w.ships[s].hold[g] || 0); if (kg > 0) { x.move(s, q, g, kg); room -= kg; }
      }
      my.home[own] = q; delete my.guest?.[own]; mode = 'outpost';
    } else if (prot) {
      const back = victorBack || this.sites().find((q) => {
        const o = w.places[q].own;
        return q !== p && o && o !== own && o !== 'me' && w.places[q].kind !== 'gate' && !homes.has(q) && !x.ask('leaders', 'protected', { f: o });
      });
      if (back) { x.give(back, own); my.works[back] = { miners: 2, fort: 0, hp: .4, last: w.day }; my.home[own] = back; delete my.guest?.[own]; mode = 'hidden'; }
      else if (canSign) { x.give(p, own); my.works[p] = { miners: 3, fort: 0, hp: .35, last: w.day }; my.home[own] = p; delete my.guest?.[own]; mode = 'vassal'; x.say('seat.vassal', { f: own, lord: by, at: p }); }
      else if (host) { (my.guest ??= {})[own] = host; (my.victor ??= {})[own] = by; my.home[own] = my.home[host]; mode = 'guest'; }
      else { x.give(p, own); my.works[p] = { miners: 2, fort: 0, hp: .35, last: w.day }; my.home[own] = p; delete my.guest?.[own]; mode = 'hidden'; }
    } else if (canSign) {
      x.give(p, own); my.works[p] = { miners: 3, fort: 0, hp: .35, last: w.day }; my.home[own] = p; delete my.guest?.[own]; mode = 'vassal';
      x.say('seat.vassal', { f: own, lord: by, at: p });
    } else if (host) {
      (my.guest ??= {})[own] = host; (my.victor ??= {})[own] = by; my.home[own] = my.home[host]; mode = 'guest';
    } else if (victorBack) {
      x.give(victorBack, own); my.works[victorBack] = { miners: 2, fort: 0, hp: .4, last: w.day }; my.home[own] = victorBack; delete my.guest?.[own]; mode = 'reclaimed';
    } else {
      my.home[own] = null; (my.ended ??= {})[own] = w.day; my.jobs[own] = [];
      for (const fm of this.of(own)) { for (const s of fm.ships) if (w.ships[s]) { if (isSov(w, s)) x.lose(s, 'scuttled', { by, pods: false }); else x.give(s, 'pir'); } delete my.fleets[fm.id]; }
      x.say('faction.end', { f: own, by, at: p });
    }
    if (my.home[own] && my.home[own] !== p) {
      my.jobs[own] = (my.jobs[own] || []).filter((j) => j.what !== 'sovereign');
      for (const fm of this.of(own)) if (fm.at === p && fm.task === 'home') { fm.route = (this.path(p, my.home[own]) || [my.home[own]]).slice(1); fm.task = 'back'; fm.goal = my.home[own]; fm.until = w.day; }
    }
    x.say('seat.moved', { f: own, home: my.home[own] ?? null, guest: my.guest?.[own] ?? null, mode });
    if (camp) this.finishCamp(camp, by, true);
    delete m.camp;
  }
  // a raid with nobody in the way: the fort answers first, then the raiders break the station and take what they can carry
  raid(m, own) {
    const { w, x, my } = this, p = m.at, W = my.works[p], P = w.places[p]; if (!W) return false; const strong = sum(m.ships, (s) => might(m.f, ship(w, s)) * (1 - w.ships[s].wear)), fort = W.fort * 1.2 * W.hp, seat = p === this.home(own); my.hit[own] = { ...my.hit[own], [m.f]: w.day }; W.last = w.day; m.rounds = (m.rounds || 0) + 1;
    for (const s of m.ships) if (fort) x.harm(s, clip(.25 * fort / Math.max(.3, strong) * this.r(), 0, .5)); for (const s of m.ships.filter((q) => w.ships[q].wear > .85)) { x.lose(s, 'a fort', { by: own, pods: this.r() < .5 }); m.ships.splice(m.ships.indexOf(s), 1); } if (!m.ships.length) { delete my.fleets[m.id]; if (m.camp && this.order(m.f).great?.role === 'lead' && !this.of(m.f).some((q) => q.camp === m.camp)) this.finishCamp(m.camp, m.f, false); /* the fort broke the last of the host */ return true; }
    W.hp = clip(W.hp - .12 * strong / (1 + fort * 1.5), seat ? .35 : 0, 1); for (const g of ['nevenite', 'parts', 'plate']) { const kg = Math.min((P.store[g] || 0) * (g === 'nevenite' ? .04 : .15), (g === 'nevenite' ? 1e3 : 2e6) * m.ships.length); if (kg > 1) { if (g === 'nevenite') x.move(p, m.ships[0], g, kg); else stow(w, x, p, m.ships, g, kg); } /* only what fits into the ships */ } if (W.miners > 1 && this.r() < .5) W.miners--; recordBlow(my, w.day, own, MINDS.blowStation * .35, 'raid', p); x.stand(m.f, own, -2, 'raid'); x.say('raid', { place: p, by: m.f, own, left: Math.round(W.hp * 100) / 100 });
    if (P.kind === 'gate') { if (W.hp >= DEAD) return m.rounds < 4 && m.ships.every((s) => w.ships[s].wear < .5); x.give(p, m.f); my.works[p] = { miners: 0, fort: 0, hp: .5, last: w.day }; my.count.gates = (my.count.gates || 0) + 1; return false; } // nobody can break a gate. Who takes the fort has it
    if (!seat && W.hp < DEAD) { recordBlow(my, w.day, own, MINDS.blowStation, 'razed', p); delete my.works[p]; x.raze(p, 'raid'); for (const g in P.store) if (P.store[g]) x.use(p, g, P.store[g] * .7, 'lost with the station'); return false; } return m.rounds < 4 && m.ships.every((s) => w.ships[s].wear < .5);
  }
  inBattle(fleetId) {
    const B = this.my.battles;
    if (!B?.length) return false;
    for (let i = 0; i < B.length; i++) if (B[i].groups[0].includes(fleetId) || B[i].groups[1].includes(fleetId)) return true;
    return false;
  }
  battleShips() {
    const set = new Set();
    for (const b of this.my.battles || []) for (const l of b.sides) for (const s of l) set.add(s);
    return set;
  }
  isFreighter(S) {
    return !!(S?.tags && (S.tags.includes('role:trader') || S.tags.includes('role:food')));
  }
  speedOf(ships) {
    let low = Infinity;
    for (const s of ships) {
      const S = this.w.ships[s];
      if (!S) continue;
      const v = pace(S) * (this.isFreighter(S) ? .85 : 1);
      if (v < low) low = v;
    }
    return Number.isFinite(low) ? low : 8;
  }
  battleHours(sides) {
    const traderOnly = (l) => l.length === 1 && this.isFreighter(this.w.ships[l[0]]);
    if (traderOnly(sides[0]) || traderOnly(sides[1])) return MEET.freighterHours;
    const total = sides[0].length + sides[1].length;
    return clip(Math.round(MEET.fleetMinHours + Math.sqrt(Math.max(1, total)) * .7), MEET.fleetMinHours, MEET.fleetMaxHours);
  }
  openBattle(p, groups, sides, { enRoute = false } = {}) {
    const { w, x, my } = this;
    my.battles ??= [];
    const id = `b${++my.n}`;
    const hex = hexAt(w, p);
    const dur = this.battleHours(sides);
    const nowH = w.day * 24 + (w.hour || 0);
    const resume = {};
    for (const s of sides.flat()) {
      const S = w.ships[s];
      if (S && S.at == null) {
        const dueH = (S.due ?? w.day) * 24 + (S.h1 || 0);
        resume[s] = { to: S.to, leftH: Math.max(1, dueH - nowH) };
        x.halt(s, p);
      }
    }
    const was = sides.map((l) => l.map((s) => ({ ...ship(w, s), packs: [...w.ships[s].mods] })));
    const b = {
      id,
      hex,
      place: w.places[p] ? p : null,
      at: p,
      sides: sides.map((l) => [...l]),
      factions: sides.map((l) => w.ships[l[0]]?.own || null),
      groups: groups.map((g) => g.map((m) => m.id)),
      was,
      startDay: w.day,
      startHour: w.hour || 0,
      endH: nowH + dur,
      dur,
      enRoute: !!enRoute,
      resume,
    };
    my.battles.push(b);
    for (const g of groups) for (const m of g) { m.fought = w.day; m.met = true; }
    x.say('battle.start', { id, hex, place: b.place, at: p, sides: b.sides.map((l) => [...l]), dur, enRoute: !!enRoute });
    return b;
  }
  meet() {
    const { w, my } = this, anyGreat = this.fs.some((f) => this.order(f).great), by = new Map();
    for (const id in my.fleets) { const m = my.fleets[id]; if (m.at && !this.inBattle(id)) (by.get(m.at) || by.set(m.at, []).get(m.at)).push(m); }
    const willFight = (a, b) => {
      if (!this.enemy(a.f, b.f)) return false;
      const X = a.f === 'xft' ? a : b.f === 'xft' ? b : null;
      if (!X) return a.sov || b.sov ? a.task === 'campaign' || b.task === 'campaign' /* a Sovereign answers a campaign. It does not leave its berth for a raid */ : a.fresh || b.fresh || a.task === 'campaign' || b.task === 'campaign';
      const m = X === a ? b : a;
      return !m.sov /* a Sovereign guards the capital against people. It does not leave its berth for a thing that nobody can read */ && (!this.isPassiveXeno(X) || m.task === 'xeno_raid');
    };
    for (const p of this.sites()) { const all = by.get(p); if (!all || all.length < 2) continue; for (let n = 0; n < 4; n++) {
      const here = all.filter((m) => my.fleets[m.id] === m && m.at === p && !this.inBattle(m.id) && m.ships.length && m.fought !== w.day && m.ships.some((s) => w.ships[s].state === 'fit'));
      let two = null; for (let i = 0; i < here.length && !two; i++) for (let k = i + 1; k < here.length; k++) if (willFight(here[i], here[k])) { two = [here[i], here[k]]; break; }
      if (!two) break;
      if (two[0].f === 'xft' && two[1].task === 'xeno_raid') two[0].provoked = true;
      if (two[1].f === 'xft' && two[0].task === 'xeno_raid') two[1].provoked = true;
      const capFight = !two.some((m) => m.f === 'xft') /* nobody gathers in time against a Xenoform: one fleet meets it, then the next */ && (anyGreat || two.some((m) => m.task === 'campaign'));
      if (!capFight) { this.fight(p, ...two); continue; }
      const [a, b] = two, sideA = [a], sideB = [b]; let total = a.ships.length + b.ships.length;
      const canJoin = (m, mine, foe) => m !== a && m !== b && m.f !== 'xft' && (!m.sov || foe.task === 'campaign' || m.task === 'campaign') && (m.f === mine.f || (anyGreat && !this.enemy(m.f, mine.f) && this.enemy(m.f, foe.f))) && total + m.ships.length <= GREAT_WAR.maxBattle;
      for (const m of here) {
        if (canJoin(m, a, b)) { sideA.push(m); total += m.ships.length; }
        else if (canJoin(m, b, a)) { sideB.push(m); total += m.ships.length; }
      }
      this.fight(p, sideA, sideB);
    } }
    for (const m of Object.values(this.my.fleets)) m.fresh = false;
  }
  fight(p, A, B) {
    const { w, x, my } = this, groups = [Array.isArray(A) ? A : [A], Array.isArray(B) ? B : [B]];
    const sides = groups.map((g) => g.flatMap((m) => m.ships.filter((s) => w.ships[s].state === 'fit')));
    if (!sides[0].length || !sides[1].length) return;
    const was = groups.map((g, k) => sides[k].map((s) => ({ ...ship(w, s), packs: [...w.ships[s].mods] })));
    // The player is here with a host of this campaign: the own fight comes first, and settle() ends the battle after it. From now on both sides count as fought
    const J = my.joined, S = w.ships[w.me.ship];
    if (J && !w.fight && !my.campBattle && S?.own === 'me' && S.state === 'fit' && S.at === p && groups.some((g) => g.some((m) => m.camp === J.id))) {
      const sideIdx = groups.findIndex((g) => g.some((m) => hostOf(J).includes(m.f)));
      const foePick = sideIdx >= 0 ? sides[1 - sideIdx].find((s) => w.ships[s].own !== 'xft') : null; // the playable fight has no data for a Xenoform
      if (foePick && x.fight({ sides: [gather(w, [[w.me.ship], [foePick]], p).sides[0] /* the own ships here fight beside the player. The rest of both sides is the battle that waits */, [foePick]], place: p, why: 'campaign' })) {
        if (w.sys.me?.meet) x.say('meet.end', { ship: w.sys.me.meet.ship });
        my.campBattle = { id: J.id, place: p, sideIdx, groupIds: groups.map((g) => g.map((m) => m.id)), sides, was };
        for (const g of groups) for (const m of g) { m.fought = w.day; m.met = true; }
        return;
      }
    }
    this.openBattle(p, groups, sides, { enRoute: false });
  }
  // the one result of a battle that waited for the player. e: the fight of the player, or null when nobody fought it
  settle(e) {
    const { w, x, my } = this, B = my.campBattle;
    delete my.campBattle;
    const groups = B.groupIds.map((ids) => ids.map((id) => my.fleets[id]).filter(Boolean));
    const f = Object.fromEntries(groups.flat().flatMap((m) => m.ships.map((s) => [s, m.f])));
    const gone = B.sides.flat().filter((s) => !w.ships[s] || w.ships[s].state === 'wreck' || f[s] && w.ships[s].own !== f[s]); // what the player broke or took
    const live = B.sides.map((l) => l.filter((s) => !gone.includes(s) && w.ships[s].state === 'fit'));
    const shift = (e?.won === 0 ? .1 : e?.won === 1 ? -.1 : 0) * (B.sideIdx === 0 ? 1 : -1);
    let res;
    if (live[0].length && live[1].length) res = clash(w, live, B.place, x, shift);
    else { res = { place: B.place, sides: B.sides, won: live[0].length ? 0 : live[1].length ? 1 : null, lost: gone, hurt: {}, fled: [], taken: [], dead: {} }; x.say('fight.end', res); } // nobody is left on one side
    if (groups[0].length && groups[1].length) this.applyFight(B.place, groups, B.sides, B.was, res, gone);
  }
  joinBattles() {
    const { w, x, my } = this, B = my.battles;
    if (!B?.length) return;
    const nowH = w.day * 24 + (w.hour || 0);
    const busyShips = this.battleShips();
    for (const b of B) {
      if (nowH >= b.endH) continue;
      if (b.factions.includes('xft')) continue;
      let total = b.sides[0].length + b.sides[1].length;
      if (total >= GREAT_WAR.maxBattle) continue;
      const bf = fieldOf(b.hex);
      for (const id in my.fleets) {
        if (total >= GREAT_WAR.maxBattle) break;
        const m = my.fleets[id];
        if (!m.ships.length || m.f === 'xft' || m.task === 'home' || this.inBattle(id)) continue;
        if (m.sov && m.task !== 'campaign') continue;
        const lead = m.ships.find((s) => w.ships[s]?.state === 'fit' && !busyShips.has(s));
        if (!lead) continue;
        const h = hexAt(w, lead);
        if (!h || fieldOf(h) !== bf || hexApart(h, b.hex) > 1) continue;
        let side = -1;
        for (let k = 0; k < 2; k++) {
          const mineF = b.factions[k], foeF = b.factions[1 - k];
          if (mineF && foeF && (m.f === mineF || (!this.enemy(m.f, mineF) && this.enemy(m.f, foeF)))) { side = k; break; }
        }
        if (side < 0 || this.r() >= MEET.joinChance) continue;
        const fit = m.ships.filter((s) => w.ships[s]?.state === 'fit' && !busyShips.has(s));
        if (!fit.length || total + fit.length > GREAT_WAR.maxBattle) continue;
        for (const s of fit) {
          const S = w.ships[s];
          if (S.at == null) {
            const dueH = (S.due ?? w.day) * 24 + (S.h1 || 0);
            b.resume[s] = { to: S.to, leftH: Math.max(1, dueH - nowH) };
            x.halt(s, b.at);
          } else if (S.at !== b.at) {
            b.resume[s] = { to: S.at, leftH: 1 };
            x.halt(s, b.at);
          }
          busyShips.add(s);
          b.sides[side].push(s);
          b.was[side].push({ ...ship(w, s), packs: [...S.mods] });
        }
        if (b.place && m.at && m.at !== b.at) m.at = b.at;
        b.groups[side].push(id);
        m.fought = w.day; m.met = true;
        total += fit.length;
      }
    }
  }
  resolveBattles() {
    const { w, x, my } = this, B = my.battles;
    if (!B?.length) return;
    const nowH = w.day * 24 + (w.hour || 0);
    const keep = [];
    for (const b of B) {
      if (nowH < b.endH || (b.joined && nowH < b.endH + MEET.joinedTimeoutH)) { keep.push(b); continue; }
      const groups = b.groups.map((ids) => ids.map((id) => my.fleets[id]).filter(Boolean));
      const live = b.sides.map((l) => l.filter((s) => {
        const S = w.ships[s];
        return S && S.state === 'fit' && (S.at === b.at || hexAt(w, s) === b.hex);
      }));
      let e = null;
      if (live[0].length && live[1].length) {
        e = x.clash(live, b.at);
        my.count.battles = (my.count.battles || 0) + 1;
        if (b.enRoute) my.count.enRoute = (my.count.enRoute || 0) + 1;
        else my.count.station = (my.count.station || 0) + 1;
        this.applyFight(b.at, groups, live, b.was, e, [], b);
      }
      this.resumeAfterBattle(b, groups, e);
    }
    my.battles = keep;
  }
  resumeAfterBattle(b, groups, e) {
    const { w, x, my } = this;
    const nowH = w.day * 24 + (w.hour || 0);
    const takenSet = new Set(e?.taken || []);
    const lostGroups = new Set();
    if (e && e.won != null) for (const m of groups[1 - e.won]) lostGroups.add(m.id);
    // Attach captured ships to a surviving winning fleet of their new owner (or a new fleet)
    if (takenSet.size) {
      for (const s of takenSet) {
        const S = w.ships[s];
        if (!S || S.state !== 'fit' || S.own === 'me' || !STYLE[S.own]) continue;
        const winFleet = e?.won != null ? groups[e.won].find((q) => q.f === S.own && q.ships.length) : null;
        if (winFleet) {
          if (!winFleet.ships.includes(s)) winFleet.ships.push(s);
        } else {
          const nf = this.fleet(S.own, [s], b.place || b.at);
          const H = this.home(S.own);
          if (H && H !== b.at) {
            nf.task = 'back'; nf.goal = H; nf.at = null; nf.next = H; nf.route = [];
            const daysBack = Math.max(1, this.hopsNear(b.at, H));
            x.go(s, H, Math.max(1 / 24, ((w.day + daysBack) * 24 - nowH) / 24));
          }
        }
      }
    }
    for (const s in b.resume || {}) {
      if (takenSet.has(s)) continue;
      const S = w.ships[s], r = b.resume[s];
      if (!S || S.state !== 'fit' || S.at !== b.at) continue;
      const m = Object.values(my.fleets).find((q) => q.ships.includes(s));
      if (m && lostGroups.has(m.id) && m.f !== 'xft') {
        if (b.place) { m.next = null; m.at = b.place; continue; }
        const H = this.home(m.f);
        if (H && H !== b.at) {
          m.route = []; m.next = H; m.at = null; m.task = 'back'; m.goal = H; delete m.camp;
          const daysBack = Math.max(1, this.hopsNear(b.at, H));
          const targetH = (w.day + daysBack) * 24;
          x.go(s, H, Math.max(1 / 24, (targetH - nowH) / 24));
          continue;
        }
      }
      if (r?.to) {
        const targetH = Math.max(w.day + 1, Math.ceil((nowH + Math.max(1, r.leftH || 1)) / 24)) * 24;
        x.go(s, r.to, Math.max(1 / 24, (targetH - nowH) / 24));
      }
    }
  }
  meetOnWay() {
    const { w, my } = this;
    const nowH = w.day * 24 + (w.hour || 0);
    my.cool ??= {};
    if ((w.hour || 0) === 0) for (const k in my.cool) if (nowH - my.cool[k] >= MEET.coolHours) delete my.cool[k];
    const hasBattles = !!my.battles?.length;
    const busyShips = hasBattles ? this.battleShips() : null;
    const byField = new Map();
    let fleetCount = 0;
    const escortByFreighter = new Map();
    for (const id in my.fleets) {
      const m = my.fleets[id];
      if (!m.ships.length || m.f === 'xft' || m.task === 'home' || (hasBattles && this.inBattle(id))) continue;
      if (m.sov && m.task !== 'campaign') continue;
      if (m.task === 'escort' && m.protect && w.ships[m.protect]?.at == null && w.ships[m.protect]?.state === 'fit') {
        escortByFreighter.set(m.protect, m);
        continue;
      }
      const fit = busyShips ? m.ships.filter((s) => w.ships[s]?.state === 'fit' && !busyShips.has(s)) : m.ships.filter((s) => w.ships[s]?.state === 'fit');
      if (!fit.length) continue;
      const lead = w.ships[fit[0]];
      const h = hexAt(w, fit[0]);
      if (!h) continue;
      const f = fieldOf(h);
      let l = byField.get(f);
      if (!l) byField.set(f, l = []);
      l.push({ id, f: m.f, m, ships: fit, hex: h, field: f, moving: lead.at == null, trader: false, mask: m.mask });
      fleetCount++;
    }
    if (!fleetCount) return;
    const activeFactions = new Set();
    for (const l of byField.values()) for (const q of l) activeFactions.add(q.f);
    const foeOfActive = new Set();
    for (const f of my.fs) {
      for (const a of activeFactions) if (this.enemy(f, a)) { foeOfActive.add(f); break; }
    }
    if (foeOfActive.size) {
      for (const s in w.ships) {
        const S = w.ships[s];
        if (!S || S.at != null || S.state !== 'fit' || !foeOfActive.has(S.own) || !this.isFreighter(S) || !HULLS[S.hull]) continue;
        if (busyShips?.has(s)) continue;
        const h = hexAt(w, s);
        if (!h) continue;
        const f = fieldOf(h);
        const l = byField.get(f);
        if (!l) continue;
        const em = escortByFreighter.get(s);
        let escShips = null;
        if (em && em.f === S.own) {
          const fit = em.ships.filter((id) => w.ships[id]?.state === 'fit');
          const eh = fit.length ? hexAt(w, fit[0]) : null;
          if (eh && fieldOf(eh) === f && hexApart(eh, h) <= 1) escShips = fit;
        }
        if (escShips) {
          l.push({ id: s, f: S.own, m: em, ships: [s, ...escShips], hex: h, field: f, moving: true, trader: false, escorted: true, mask: em.mask });
        } else {
          l.push({ id: s, f: S.own, m: null, ships: [s], hex: h, field: f, moving: true, trader: true, mask: null });
        }
      }
    }
    let taken = null;
    for (const list of byField.values()) {
      if (list.length < 2) continue;
      for (let i = 0; i < list.length; i++) {
        const A = list[i];
        if (taken?.has(A.id)) continue;
        for (let j = i + 1; j < list.length; j++) {
          const B = list[j];
          if (taken?.has(B.id)) continue;
          if (A.trader && B.trader) continue;
          if (!A.moving && !B.moving) continue; // stationary vs stationary is handled at stations by meet()
          if (!this.enemy(A.f, B.f)) continue;
          let d = hexApart(A.hex, B.hex);
          if (d > 1 && d <= 8 && nowH > 0) {
            const pA = A.moving ? (A.sw ??= swept(w, A.ships[0], nowH - 1, nowH)) : [A.hex];
            const pB = B.moving ? (B.sw ??= swept(w, B.ships[0], nowH - 1, nowH)) : [B.hex];
            const n = Math.max(pA.length, pB.length);
            if (n > 1) {
              for (let k = 0; k < n; k++) {
                const ha = pA[Math.min(pA.length - 1, Math.floor((k * pA.length) / n))];
                const hb = pB[Math.min(pB.length - 1, Math.floor((k * pB.length) / n))];
                const dk = hexApart(ha, hb);
                if (dk < d) d = dk;
                if (d <= 1) break;
              }
            }
          }
          if (d > 1) continue;
          const pk = pair(A.id, B.id);
          if (my.cool[pk] != null && nowH - my.cool[pk] < MEET.coolHours) continue;
          // Sight check using existing dust, open-space width, ship class, and mask rules
          const isOpen = parse(A.hex).b === 'o';
          const dust = isOpen ? 0 : content(w, A.hex).dust;
          const maxCls = Math.max(...A.ships.map((s) => HULLS[w.ships[s]?.hull]?.cls || 0), ...B.ships.map((s) => HULLS[w.ships[s]?.hull]?.cls || 0));
          const sizeBoost = 1 + .12 * Math.min(4, maxCls + Math.log2(Math.max(1, A.ships.length + B.ships.length)));
          const spotP = clip(
            (isOpen ? MEET.spotOpen : MEET.spotField)
            * (d === 0 ? MEET.sameHexBoost : 1)
            * sizeBoost
            * (1 - dust * MEET.dustCut)
            * (A.mask || B.mask ? MEET.maskCut : 1),
            .005, .85
          );
          if (this.r() >= spotP) continue;
          // Evaluate odds and orders: stronger attacks, weaker may run (escorted freighters do not initiate attacks)
          const pA = chanceOf(w, [A.ships, B.ships]);
          let [strong, weak, pS] = pA >= .5 ? [A, B, pA] : [B, A, 1 - pA];
          if (strong.trader || strong.escorted) {
            // Only the other side attacks an escorted freighter if its odds (or recklessness) justify it
            if (weak.trader || weak.escorted) { my.cool[pk] = nowH; continue; }
            const careW = carelessOf(w, weak.f);
            const needW = careW.odds ? MINDS.carelessAttack : clip(MEET.attackOdds + (.5 - (STYLE[weak.f]?.courage ?? .5)) * .25, .32, .72);
            if ((1 - pS) < needW) { my.cool[pk] = nowH; continue; }
            [strong, weak, pS] = [weak, strong, 1 - pS];
          }
          const careS = carelessOf(w, strong.f), careW = carelessOf(w, weak.f);
          const hunting = (strong.m?.task === 'hunt' && strong.m.prey === weak.id) || (strong.m?.task === 'hunt_line' && (weak.trader || weak.escorted));
          const courage = STYLE[strong.f]?.courage ?? .5;
          const needOdds = careS.odds ? MINDS.carelessAttack : clip(MEET.attackOdds + (.5 - courage) * .25, .32, .72);
          const wantsAttack = hunting || careS.odds || (strong.m?.task !== 'back' ? pS >= needOdds : pS >= .72);
          if (!wantsAttack) { my.cool[pk] = nowH; continue; }
          const pW = 1 - pS;
          const wantsRun = !careW.odds && (weak.trader || weak.escorted || pW < MEET.fleeOdds || (weak.m?.task === 'back' && pW < .5));
          if (wantsRun) {
            const spdS = this.speedOf(strong.ships), spdW = this.speedOf(weak.ships);
            const catchP = clip(MEET.catchBase + (spdS - spdW) * MEET.catchSlope, MEET.catchMin, MEET.catchMax);
            if (this.r() >= catchP) {
              my.cool[pk] = nowH;
              my.count.escaped = (my.count.escaped || 0) + 1;
              continue;
            }
          }
          const battleAt = !weak.moving && w.ships[weak.ships[0]]?.at ? w.ships[weak.ships[0]].at : (!strong.moving && w.ships[strong.ships[0]]?.at ? w.ships[strong.ships[0]].at : strong.hex);
          const groups = [strong.m ? [strong.m] : [], weak.m ? [weak.m] : []];
          this.openBattle(battleAt, groups, [strong.ships, weak.ships], { enRoute: true });
          (taken ??= new Set()).add(A.id); taken.add(B.id);
          break;
        }
      }
    }
  }
  hopsNear(at, to) {
    if (!to) return 1;
    if (this.w.places[at]) { const h = this.hops(at, to); return Number.isFinite(h) ? h : 1; }
    const p = this.x.near(at, 'place', (q) => q.site != null);
    if (!p) return 1;
    const h = this.hops(p, to);
    return Number.isFinite(h) ? Math.max(1, h) : 1;
  }
  applyFight(p, groups, sides, was, e, gone = [], battle = null) {
    const { w, x, my } = this;
    for (const g of groups) for (const m of g) { m.fought = w.day; m.met = true; }
    if (!e) return;
    const T = w.places[p]?.tags; if (T && !T.includes('war:front')) my.front[p] = w.day + 40;
    groups.forEach((g, k) => {
      const foeF = groups[1 - k][0]?.f ?? battle?.factions?.[1 - k] ?? w.ships[sides[1 - k]?.[0]]?.own;
      const foeLead = groups[1 - k][0] || { id: sides[1 - k]?.[0] || 'ship', f: foeF };
      for (const m of g) {
        const out = (s) => e.lost.includes(s) || gone.includes(s) || (e.taken && e.taken.includes(s)), lost = m.ships.filter(out), keep = m.ships.filter((s) => !out(s));
        m.ships = keep;
        if (m.f !== 'xft' && foeF) { my.hit[m.f] = { ...my.hit[m.f], [foeF]: w.day }; this.report(m, foeLead, p, was[1 - k], keep.length, lost); }
        if (!keep.length) {
          if (m.camp && m.task === 'campaign' && this.order(m.f).great?.role === 'lead' && !this.of(m.f).some((q) => q !== m && q.camp === m.camp && q.task === 'campaign' && q.ships.length)) { this.finishCamp(m.camp, m.f, false); if (my.sieges?.[p]?.by === m.f) delete my.sieges[p]; }
          delete my.fleets[m.id]; continue;
        }
        if (m.f !== 'xft' && e.won !== k && p !== this.home(m.f)) {
          if (my.sieges?.[p]?.by === m.f) delete my.sieges[p];
          if (m.task === 'campaign' && this.order(m.f).great?.role === 'lead' && !this.of(m.f).some((q) => q !== m && q.camp === m.camp && q.task === 'campaign' && q.ships.length)) this.finishCamp(m.camp, m.f, false);
          delete m.camp;
          if (w.places[p]) {
            m.route = (this.path(p, this.home(m.f)) || [p]).slice(1); m.task = 'back'; m.until = w.day + 1; m.goal = this.home(m.f);
          }
        }
      }
    });
    // the side that holds the field cuts up the wrecks of the other one (keep xft wrecks intact for salvage) and loots defeated freighters
    if (e.won != null) {
      const m = groups[e.won].find((q) => q.ships.length), H = !m || m.f === 'xft' ? null : m.ships[0];
      if (H) {
        for (const s of sides[1 - e.won]) {
          const S = w.ships[s];
          if (this.isFreighter(S) && S.hold) {
            for (const g of Object.keys(S.hold)) {
              const kg = (S.hold[g] || 0) * MEET.raidLoot;
              if (kg > 1) stow(w, x, s, m.ships, g, kg);
            }
          }
        }
        for (const s of e.lost.filter((q) => sides[1 - e.won].includes(q) && !gone.includes(q) && w.ships[q]?.own !== 'xft' /* keep player and xft wrecks */)) {
          if (this.r() < .6) { stow(w, x, null, m.ships, 'plate', Math.min(4e6, tonnes(ship(w, s)) * 100), 'wreck'); my.cut.push(s); }
        }
      }
    }
  }
  // who comes home tells what the enemy flew. A ship needs the days of its way, a message one day, a pod longer; the picture is not exact
  report(m, foe, p, ships, alive, lost) { const { w, my, r } = this, S = STYLE[m.f], hops = this.hopsNear(p, this.home(m.f)), post = (src, conf, days) => my.mail.push({ id: `r${++my.n}`, to: m.f, about: foe.f, src, d: w.day, conf, due: w.day + days, own: ships.map((s) => ({ hull: s.hull, packs: s.packs.filter(() => r() < conf) })), from: p, fleet: { id: foe.id, site: p, to: null, ships: ships.map((s) => ({ hull: s.hull, packs: HULLS[s.hull]?.cls === 3 ? [] : null })) } }); if (alive) post('ship', .95, HOPDAYS * hops); else if (lost.length && r() < S.relay) post('message', .55, 1); else if (lost.length && r() < .35) post('pod', .7, 8 + HOPDAYS * hops); }
  post() { const { w, my } = this; for (const q of my.mail.filter((m) => m.due <= w.day)) { bring(this.mind(q.to), q, w.day); this.x.say('report', { to: q.to, about: q.about, src: q.src, at: q.from }); } my.mail = my.mail.filter((m) => m.due > w.day); }
  watch() {
    const { w, x, my, r } = this, eyes = {}; for (const p in my.works) if (w.places[p].own) (eyes[p] ??= []).push({ f: w.places[p].own, sees: PARTS.array.sees * my.works[p].hp, at: [0, 0] }); for (const q of my.probes) (eyes[q.site] ??= []).push(q);
    for (const m of Object.values(my.fleets)) {
      if (m.f === 'xft' && m.at) {
        const X = ensureXeno(w, my, r), py = w.places[m.at]?.system;
        const local = [...(eyes[m.at] || []).map((e) => e.f), ...Object.values(my.fleets).filter((q) => q.f !== 'xft' && q.at === m.at).map((q) => q.f), ...this.fs.filter((f) => this.alive(f) && w.places[this.home(f)]?.system === py)].filter((f) => my.K[f]);
        if (local.length) {
          const prev = X.spotted[m.id];
          X.spotted[m.id] = { id: m.id, place: m.at, day: prev?.day ?? w.day, by: [...new Set([...(prev?.by || []), ...local])], raidedBy: prev?.raidedBy || [] };
        }
        continue;
      }
      if (m.task === 'home' || !m.at) continue;
      for (const e of eyes[m.at] || []) { if (e.f === m.f || !my.K[e.f] || m.seen.includes(e.f)) continue; const P = w.places[m.at], q = spot({ rocks: sea(w, P), dust: P.dust }, { ...this.force(m), mask: m.mask }, e, m.spot, r); if (!q) continue; m.seen.push(e.f); const seenShips = q.ships.map((s) => (HULLS[s.hull]?.cls === 3 ? { hull: s.hull, packs: [] } : s)); const to = q.near || q.conf > .5 ? m.route[0] ?? null : null, look = (f, conf, src) => bring(this.mind(f), { id: `l${++my.n}`, about: m.f, src, d: w.day, conf, seen: [], fleet: { id: m.id, site: m.at, to, ships: seenShips } }, w.day); look(e.f, q.conf, 'look'); if (STYLE[e.f]?.shares) for (const g of this.fs) if (g !== e.f && g !== m.f && rel(w, e.f, g) !== 'war' && this.enemy(g, m.f)) look(g, q.conf * .9, 'shared'); }
    }
    // A muster of more than GREAT_WAR.spot ships waiting together is visible to any other faction's eye at that place.
    const musters = {}; for (const m of Object.values(my.fleets)) if (m.task === 'muster' && m.camp && m.at) { const k = `${m.camp}|${m.at}`; (musters[k] ??= { camp: m.camp, at: m.at, n: 0, lead: this.order(m.f).great?.lead || m.f }).n += m.ships.length; }
    for (const q of Object.values(musters)) if (q.n > GREAT_WAR.spot) { for (const e of eyes[q.at] || []) { if (e.f === q.lead) continue; const key = `${q.camp}:${e.f}`; if ((my.seenCamp ??= {})[key]) continue; my.seenCamp[key] = w.day; x.say('great.seen', { id: q.camp, place: q.at, f: q.lead, by: e.f, ships: q.n }); } if (w.me.at === q.at) { const key = `${q.camp}:me`; if (!(my.seenCamp ??= {})[key]) { my.seenCamp[key] = w.day; x.say('great.seen', { id: q.camp, place: q.at, f: q.lead, by: 'me', ships: q.n }); } } }
    if (my.seenCamp) for (const k in my.seenCamp) if (w.day - my.seenCamp[k] > 180) delete my.seenCamp[k];
    spotLines(this);
  }
  // Xenoforms: seeded hidden motives, pre-arrival quiet signs, non-gate irregular visits, and lasting traces
  visit() {
    const t0 = performance.now(), { w, x, my, r } = this, X = ensureXeno(w, my, r), xr = (k) => r(`xeno/${k}`);
    for (const p in X.sealed) if (X.sealed[p] <= w.day) delete X.sealed[p];
    for (const id in X.spotted) if (!my.fleets[id] || my.fleets[id].f !== 'xft' || !my.fleets[id].ships.length || w.day - X.spotted[id].day > 12) delete X.spotted[id];
    if (X.signs.length > XENO.maxSigns) X.signs = X.signs.slice(-XENO.maxSigns);
    X.traces = X.traces.filter((t) => w.day - t.day <= XENO.traceTTL).slice(-XENO.maxTraces);

    // Phase 1: schedule next irregular visit with 2-10 day pre-arrival sign window
    if (!X.pending.length && w.day + XENO.signLeadMax >= X.nextDay) {
      if (xr('shift') < XENO.shiftChance) {
        const w0 = .2 + xr('sw0') * .8, w1 = .2 + xr('sw1') * .8, w2 = .2 + xr('sw2') * .8, tot = w0 + w1 + w2;
        X.weights = { watch: Math.round(w0 / tot * 1e4) / 1e4, harvest: Math.round(w1 / tot * 1e4) / 1e4, strike: Math.round(w2 / tot * 1e4) / 1e4 };
      }
      const u = xr('intent'), intent = u < X.weights.watch ? 'watch' : u < X.weights.watch + X.weights.harvest ? 'harvest' : 'strike';
      const lead = XENO.signLeadMin + Math.floor(xr('lead') * (XENO.signLeadMax - XENO.signLeadMin + 1));
      const arriveDay = Math.max(w.day + lead, X.nextDay), signDay = arriveDay - lead;
      const myAt = w.me.at, myHex = myAt ? hexAt(w, myAt) : null, myField = myHex ? fieldOf(myHex) : null;
      const kilos = x.ask('kilo', 'running', {}) || [], kiloFields = new Set(kilos.map((k) => k.hex && fieldOf(k.hex)).filter(Boolean));
      const loudH = x.ask('holdings', 'loud', {}) || [], loudSet = new Set(loudH.map((q) => q.place).filter(Boolean));
      const demi = x.ask('demis', 'holds', {}), hasDemi = !!(demi?.piece || demi?.mind);
      const baseSites = this.sites().filter((p) => w.places[p] && w.places[p].kind !== 'gate');
      const candSet = new Set(baseSites);
      if (arriveDay > XENO.safeDays) for (const q of loudH) if (q.place && w.places[q.place] && w.places[q.place].kind !== 'gate') candSet.add(q.place);
      let cands = [...candSet];
      if (arriveDay <= XENO.safeDays && (myAt || myField)) {
        const safe = cands.filter((p) => p !== myAt && (!myField || fieldOf(w.places[p].hex) !== myField));
        if (safe.length) cands = safe;
      }
      if (cands.length) {
        const shipsAt = {}; for (const m of Object.values(my.fleets)) if (m.at && m.f !== 'xft') shipsAt[m.at] = (shipsAt[m.at] || 0) + m.ships.length;
        const weights = cands.map((p) => {
          const P = w.places[p], pf = P.hex ? fieldOf(P.hex) : null;
          const depth = w.systems[P.system]?.coreDepth || .15;
          let wt = (1 + (shipsAt[p] || 0) * (intent === 'strike' ? XENO.crowd : .7)) * (1 + depth * XENO.coreDraw);
          const nevBonus = (P.nev >= .4 ? 2.2 : 0) + ((P.store?.nevenite || 0) > 200 ? 1.4 : 0);
          wt += nevBonus * (intent === 'harvest' ? 1.8 : 1);
          if (pf && kiloFields.has(pf)) wt += 1.8 * (intent === 'strike' ? 1.5 : 1);
          if (arriveDay > XENO.safeDays && loudSet.has(p)) wt += 2.5 * (intent === 'strike' ? 1.8 : 1);
          if (arriveDay > XENO.safeDays && hasDemi && myField && pf === myField) wt += 3;
          if ((X.lure?.[p] || 0) > w.day) wt += XENO.lureBonus;
          if (throttled(my, w.day, p)) wt *= .55;
          return wt;
        });
        const totalW = weights.reduce((a, b) => a + b, 0);
        let pickR = xr('pick') * totalW, chosen = cands[0];
        for (let i = 0; i < cands.length; i++) { pickR -= weights[i]; if (pickR <= 0) { chosen = cands[i]; break; } }
        const signsAll = ['dropout', 'cold', 'beacon'], pref = intent === 'harvest' ? 'cold' : intent === 'strike' ? 'beacon' : 'dropout';
        const signWhat = xr('sp') < .6 ? pref : signsAll[Math.floor(xr('sw') * 3)];
        X.pending.push({ place: chosen, intent, signDay, arriveDay, signWhat, signed: false });
        // Occasional false quiet sign at another place so factions must weigh uncertainty
        if (xr('false') < XENO.falseSignChance && cands.length > 1) {
          const fakePool = cands.filter((p) => p !== chosen);
          const fakeP = fakePool[Math.floor(xr('fpick') * fakePool.length)];
          if (fakeP && w.places[fakeP]) {
            const fw = signsAll[Math.floor(xr('fwhat') * 3)];
            X.signs.push({ day: w.day, place: fakeP, what: fw, real: false, by: this.observersAt(fakeP), text: (XENO_SIGN[fw] || XENO_SIGN.dropout)(w.places[fakeP].name), ...(this.sees(fakeP) && { seen: w.day }) });
            if (X.signs.length > XENO.maxSigns) X.signs.shift();
          }
        }
        X.nextDay = arriveDay + XENO.gapMin + Math.floor(xr('gap') * (XENO.gapMax - XENO.gapMin + 1));
      }
    }
    if (X.lure) for (const p in X.lure) if (X.lure[p] <= w.day) delete X.lure[p];

    // Phase 2a: emit observable quiet signs before arrival (and silently drop 1 local probe if present)
    for (const q of X.pending) {
      if (q.signed || w.day < q.signDay) continue;
      q.signed = true;
      const P = w.places[q.place]; if (!P) continue;
      X.signs.push({ day: w.day, place: q.place, what: q.signWhat, by: this.observersAt(q.place), text: (XENO_SIGN[q.signWhat] || XENO_SIGN.dropout)(P.name), ...(this.sees(q.place) && { seen: w.day }) });
      if (X.signs.length > XENO.maxSigns) X.signs.shift();
      const pi = my.probes.findIndex((pr) => pr.site === q.place);
      if (pi >= 0) my.probes.splice(pi, 1);
    }

    // Phase 2b: arrive on schedule
    const due = X.pending.filter((q) => w.day >= q.arriveDay);
    if (due.length) {
      X.pending = X.pending.filter((q) => w.day < q.arriveDay);
      const myAt = w.me.at, myHex = myAt ? hexAt(w, myAt) : null, myField = myHex ? fieldOf(myHex) : null;
      for (let di = 0; di < due.length; di++) {
        const q = due[di];
        let p = q.place;
        if (!w.places[p] || w.places[p].kind === 'gate') p = this.sites().find((s) => w.places[s] && w.places[s].kind !== 'gate') || null;
        if (p && w.day <= XENO.safeDays && (p === myAt || (myField && fieldOf(w.places[p].hex) === myField))) {
          p = this.sites().find((s) => w.places[s] && w.places[s].kind !== 'gate' && s !== myAt && (!myField || fieldOf(w.places[s].hex) !== myField)) || p;
        }
        if (!p) continue;
        const big = xr(`big/${di}`) < XENO.bigShare ? 2 : 1;
        const hull = Object.keys(HULLS).find((h) => HULLS[h].fleet === 'xft' && HULLS[h].cls === big);
        const s = x.ship({ hull, own: 'xft', at: p, tags: ['can:fight'] });
        const m = this.fleet('xft', [s], p);
        const stay = q.intent === 'watch' ? XENO.stayWatch : q.intent === 'harvest' ? XENO.stayHarvest : XENO.stayStrike;
        m.until = w.day + stay; m.task = 'visit'; m.intent = q.intent; m.provoked = q.intent === 'strike'; m.acted = false;
        m.hopsLeft = XENO.hopMin + Math.floor(xr(`hops/${di}`) * (XENO.hopMax - XENO.hopMin + 1));
        m.visited = [p];
        x.say('visit', { place: p });
        const meSys = myAt ? (w.places[myAt]?.system ?? (myHex ? myHex.split('.')[0] : null)) : null;
        if (meSys && meSys === w.places[p].system) x.say('news.new', { what: 'xeno', about: 'xft', ref: `xeno:${p}:${w.day}`, place: p, size: 1 });
      }
    }
    addXenoMs(my, performance.now() - t0, true);
  }

  // ---- the staffs
  choose(f) { if (this.order(f).led) return; const { w, x, my, r } = this, K = this.mind(f), mine = sum(this.of(f), (m) => sum(m.ships, (s) => might(f, ship(w, s)))); const T = (my.turns ??= {}), at = Math.floor(r() * this.fs.length); let still = w.day - (T.mind?.d ?? -999) < FIRM.minds; for (const g of [...this.fs.slice(at), ...this.fs.slice(0, at)]) { if (g === f || g === 'mma') continue; const l = [...K.fleets.values()].filter((q) => q.about === g && w.day - q.d < 40), seen = l.length ? sum(l, (q) => sum(q.ships, (s) => might(g, s))) : mine * .8, has = this.held(g).some((p) => w.places[p].nev >= .6), good = (has ? .45 : 0) + (seen > mine ? .5 : 0) + (this.foes(g).some((e) => e !== f && rel(w, f, e) === 'war') ? .15 : 0), struck = my.hit[f]?.[g] ?? -999, hit = w.day - struck < TURN && struck >= (T[pair(f, g)]?.d ?? -999) /* an attack from before the last war or peace of these two is settled by it */, last = my.knew?.[g], now = `${this.held(g).filter((p) => w.places[p].nev >= .6).length}${+(seen > mine)}${this.foes(g).some((e) => e !== f && e !== 'mma' && rel(w, f, e) === 'war') ? 2 : +this.foes(g).some((e) => e !== f && e !== 'mma')}`; /* what it knows: they have nevenite, they are strong, they have a war of their own, or one against an enemy of it. The Reach fights all, so it does not count */ if (this.bound(f, g) || !hit && (still || this.firm(f, g) || last === now)) continue; /* it decides again only when something is new. What it then does, nobody can say */ (my.knew ??= {})[g] = now; const war = r() > good; if (war === (rel(w, f, g) === 'war')) continue; still = true; T.mind = { d: w.day }; x.stand(f, g, (war ? -55 : 0) - (w.standing[pair(f, g)] || 0), war ? 'it changed its mind' : 'a friend, for now'); } }
  // is the war or the peace of these two too young to end? turns: the day of the last change of each pair, kept by turned()
  firm(a, b) { const d = this.my.turns?.[pair(a, b)]?.d; return d != null && this.w.day - d < (STYLE[a]?.fickle || STYLE[b]?.fickle ? FIRM.asi : FIRM.all); }
  turned() { const { w, my } = this, T = my.turns ??= {}; for (let i = 0; i < my.fs.length; i++) for (let j = i + 1; j < my.fs.length; j++) { const k = pair(my.fs[i], my.fs[j]), war = rel(w, my.fs[i], my.fs[j]) === 'war'; if (T[k] ? T[k].war !== war : w.day > 0) T[k] = { war, ...(T[k] && { d: w.day }) }; } }
  guards(f, p) { const { w } = this, own = w.places[p].own, l = [...this.mind(f).fleets.values()].filter((q) => q.about === own && w.day - q.d < 40), q = l.find((o) => o.site === p) || l.sort((a, b) => b.ships.length - a.ships.length)[0]; return { f: own, ships: think(q ? q.ships : [0, 1, 1].map((c) => ({ hull: Object.keys(HULLS).find((h) => HULLS[h].fleet === own && HULLS[h].cls >= c), packs: null })), this.mind(f), own, w.day, this.r) }; }
  idle(f) { return this.of(f).filter((m) => !m.sov && m.task === 'home' && m.ships.length && m.ready <= this.w.day && m.ships.every((s) => this.w.ships[s].state === 'fit' && this.w.ships[s].wear < .15 && !isSov(this.w, s))); }
  xenoRaid(f, idle) {
    const { w, x, my } = this, X = my.xeno;
    const care = carelessOf(w, f);
    if (!X || !idle.length || (!care.xft && w.day < (X.raidDay || 0))) return;
    for (const sp of Object.values(X.spotted)) {
      const xf = my.fleets[sp.id];
      if (!xf || !xf.ships.length || xf.at !== sp.place || !sp.by.includes(f) || sp.raidedBy.includes(f) || sp.raidedBy.length >= 2) continue;
      const xForce = this.force(xf), leftDays = xf.until - w.day;
      const minOdds = care.xft ? 0 : XENO.raidMinForecast;
      const idx = idle.findIndex((m) => { const h = this.hops(m.at, sp.place); return (care.xft || h * HOPDAYS < leftDays) && forecast(this.force(m), xForce) >= minOdds; });
      if (idx < 0) continue;
      const m = idle[idx], h = this.hops(m.at, sp.place);
      if (h === 0) {
        if (!this.isPassiveXeno(xf)) continue;
        xf.provoked = true; m.fresh = true;
        idle.splice(idx, 1);
        sp.raidedBy.push(f);
        X.raids = (X.raids || 0) + 1; X.raidDay = w.day + XENO.raidRest;
        x.say('xeno.raid', { f, place: sp.place, target: sp.id });
        break;
      }
      if (this.send(m, sp.place, 'xeno_raid', { prey: sp.id })) {
        idle.splice(idx, 1);
        sp.raidedBy.push(f);
        X.raids = (X.raids || 0) + 1; X.raidDay = w.day + XENO.raidRest;
        x.say('xeno.raid', { f, place: sp.place, target: sp.id });
        break;
      }
    }
  }
  hunts(f) {
    const { w, my, r } = this, G = this.order(f).great; if (G && (G.stage === 'muster' || G.stage === 'march') && ['lead', 'muster', 'defend'].includes(G.role)) return;
    const K = this.mind(f), idle = this.idle(f); if (!idle.length) return;
    this.xenoRaid(f, idle);
    if (!idle.length) return;
    for (const it of [...K.fleets.values()].sort((a, b) => b.d - a.d || (a.id < b.id ? -1 : 1))) { if (w.day - it.d > 5 || it.done || it.to == null || !this.enemy(f, it.about) || inTruce(my, w.day, f, it.about) || this.style(f).peace && !(w.day - (my.hit[f]?.[it.about] ?? -999) < PROVOKED)) continue; const m = idle.shift(); if (!m) break; const go = this.hops(m.at, it.to), come = it.d + HOPDAYS, there = w.day + 1 + HOPDAYS * (go - 1) < come + HOPDAYS ? come : null; it.done = true; if (!go) { idle.unshift(m); continue; } const q = hunt(K, this.force(m), it, { hops: go, back: this.hops(it.to, this.home(f)), there, day: w.day, nev: (this.store(f).nevenite || 0) / NEVKG, r }); if (q.go && this.send(m, it.to, 'hunt', { prey: it.id })) my.count.hunts++; else idle.unshift(m); }
  }
  staff(f) {
    const { w, x, my, r } = this, S = this.style(f), O = this.order(f), G = O.great, foes = this.foes(f), J = my.jobs[f];
    const mustering = G && G.stage === 'muster' && (G.role === 'lead' || G.role === 'muster');
    const H = this.home(f);
    const slips = Math.max(1, Math.round(S.slips * (mustering ? GREAT_WAR.slips : 1) * clip(my.works[H].hp * 1.3, 0, 1) * slipFactor(my, w.day, f, H)));
    this.grow(f);
    let ships = J.filter((j) => /ship|refit|sovereign/.test(j.what)).length;
    const sh = sovHull(f);
    if (sh && !this.sovLive(f).length && !J.some((j) => j.what === 'sovereign') && ships < slips) {
      const p = price({ hull: sh, packs: [] }), days = work(f, { hull: sh, packs: [] }, true), purse = this.purse(f);
      if (purse.metal >= p.metal / days && purse.nev >= p.nev / days) {
        J.push({ what: 'sovereign', hull: sh, mods: [], metal: p.metal, nev: p.nev, paidMetal: 0, paidNev: 0, days, done: 0, start: w.day });
        ships++;
      }
    }
    const slots = mustering ? Math.max(0, slips - ships) : (ships < slips ? 1 : 0);
    const cap = supportCap(this, f);
    for (let k = 0; k < slots; k++) { const home = this.of(f).filter((m) => m.task === 'home' && !m.sov), have = sum(this.of(f).filter((m) => !m.sov), (m) => m.ships.length) + J.filter((j) => j.what === 'ship').length, want = mustering ? Math.min(G.maxHost || GREAT_WAR.maxHost, Math.ceil(S.fleet[1] * (G.role === 'lead' ? GREAT_WAR.lead : GREAT_WAR.defend))) : cap, open = home.flatMap((m) => m.ships.filter((s) => w.ships[s].state === 'fit' && !isSov(w, s)).map((s) => [m, s])), fresh = have < want && (mustering || r() < .7 || !open.length), busy = open.filter(([m]) => m.ships.some((s) => w.ships[s].state !== 'fit')), old = !fresh && open.length && r() < .35 ? pick(busy.length ? busy : open, r) : null;
      if (fresh || old) { const a = answer(this.mind(f), { ship: old && ship(w, old[1]), cls: fresh ? draw([0, 1, 2], (i) => S.sizes[i], r) : null, foes: foes.length ? foes : O.watch?.length ? O.watch : ['mma'].filter((g) => g !== f).concat(f === 'mma' ? ['exu'] : []), day: w.day, purse: this.purse(f), r, style: S, tries: S.tries }); if (a && this.spend(f, Math.max(a.metal, 0), Math.max(a.nev, 0), fresh ? 'ship' : 'refit')) { if (old) x.set(old[1], { state: 'yard' }); J.push({ what: fresh ? 'ship' : 'refit', hull: a.hull, mods: [...a.packs], ship: old ? old[1] : null, end: w.day + a.days, foe: a.foe }); } else break; } else break; }
    if (G) {
      const idle = this.idle(f), sm = this.sovFleet(f), sovFit = sm && sm.ships.length && sm.ships.every((s) => w.ships[s]?.state === 'fit' && w.ships[s].wear < SOVEREIGN.wearMax);
      if (G.stage === 'muster' && G.role === 'lead') {
        for (const m of idle) this.send(m, G.rally, 'muster', { camp: G.id });
        if (sovFit && sm.task === 'home' && sm.ready <= w.day) { if (sm.at === G.rally) { sm.task = 'muster'; sm.camp = G.id; } else this.send(sm, G.rally, 'muster', { camp: G.id }); }
        return;
      }
      if (G.stage === 'muster' && G.role === 'ally' && !this.of(f).some((m) => m.camp === G.id) && idle[0]) { this.send(idle[0], G.rally, 'muster', { camp: G.id }); return; }
      if (['defend', 'muster'].includes(G.role) && G.aim) {
        for (const m of idle) if (m.at !== G.aim) this.send(m, G.aim, 'defend', { camp: G.id }); else { m.task = 'defend'; m.camp = G.id; }
        if (sovFit && G.aim === this.home(f) && sm.task === 'home') { if (sm.at === G.aim) { sm.task = 'defend'; sm.camp = G.id; } else this.send(sm, G.aim, 'defend', { camp: G.id }); }
        return;
      }
      if (G.role === 'strike' && G.aim && idle[0]) { this.send(idle[0], G.aim, 'raid', { rounds: 0, camp: G.id }); return; }
      if (G.stage === 'march' && (G.role === 'lead' || G.role === 'ally')) {
        for (const m of this.of(f)) {
          if (m.sov && G.role !== 'lead') continue;
          const go = (m.task === 'muster' && m.camp === G.id) || (G.role === 'lead' && m.task === 'home' && m.ships.length && m.ships.every((s) => w.ships[s].state === 'fit' && (!m.sov || w.ships[s].wear < SOVEREIGN.wearMax)));
          if (go && m.at) {
            const fromAt = m.at;
            if (this.send(m, G.aim, 'campaign', { camp: G.id, rounds: 0 }) && m.sov) x.say('sovereign.sail', { f, ship: m.ships[0], at: fromAt, to: G.aim, camp: G.id });
          }
        }
        return;
      }
    }
    evacuateSigned(this, f);
    const m = this.idle(f)[0];
    if (m && w.day >= my.rest[f] && m.ships.length >= Math.min(2, S.fleet[0])) {
      my.rest[f] = w.day + 7 + Math.floor(r() * 7);
      chooseAction(this, f, m);
    }
  }
  // the Spacers sell what they know about a buyer's enemies
  sell() { const { w, x, my } = this; if (!this.fs.includes('spc') || w.day % 9) return; const K = this.mind('spc'); for (const f of this.fs) { const cost = STYLE.spc.price * 500 * (STYLE[f].fickle ? 3 : 1); if (!STYLE[f].pays || rel(w, 'spc', f) === 'war') continue; for (const g of this.foes(f)) { const n = (K.about[g] || []).findLast((q) => w.day - q.d < 20 && q.src !== 'bought'); if (n && x.pay(f, 'spc', cost, 'news')) bring(this.mind(f), { id: `s${++my.n}`, about: g, src: 'bought', d: n.d, conf: n.conf * .8, seen: [], own: [{ hull: n.hull, packs: n.packs }] }, w.day); } } }
  // wars tire over time (faster when reeling from blows); new conflicts ignite over contested high-worth core/mid systems, never random coin-flip quarrels. Nobody makes peace with the Reach.
  mood() {
    const { w, my, x, r } = this;
    if (w.day % 30) return;
    for (let i = 0; i < this.fs.length; i++) for (let j = i + 1; j < this.fs.length; j++) {
      const a = this.fs[i], b = this.fs[j], n = w.standing[pair(a, b)] || 0;
      if (a === 'mma' || b === 'mma' || STYLE[a].fickle || STYLE[b].fickle || this.bound(a, b)) continue;
      const weary = Math.min(6, (blowLoad(my, w.day, a) + blowLoad(my, w.day, b)) * 3.5);
      x.stand(a, b, n < -40 ? 2 + weary + 2 * r() : 3 * (r() - .5) - n * .01, weary > 1 ? 'war weariness' : 'time');
    }
    // Strategic friction over valuable shared/contested systems (replaces random quarrels)
    const calm = this.fs.filter((f) => f !== 'mma' && !STYLE[f].peace && !STYLE[f].fickle);
    const sysIds = Object.keys(w.systems);
    const sysData = sysIds.map((y) => {
      const sys = w.systems[y];
      const owners = new Set();
      for (const p in w.places) { const P = w.places[p]; if (P.system === y && P.kind !== 'gate' && P.own) owners.add(P.own); }
      return { y, depth: sys.coreDepth || 0, worth: systemWorth(w, my, y), owners };
    });
    const reaches = (fromY, toY) => {
      const n1 = w.systems[fromY]?.near || [];
      if (n1.includes(toY)) return true;
      return n1.some((mid) => (w.systems[mid]?.near || []).includes(toY));
    };
    const homeSys = Object.fromEntries(calm.map((f) => [f, this.home(f) ? w.places[this.home(f)]?.system : '']));
    let bestPair = null, bestVal = 0;
    for (let i = 0; i < calm.length; i++) for (let j = i + 1; j < calm.length; j++) {
      const a = calm[i], b = calm[j];
      if (rel(w, a, b) === 'war' || this.bound(a, b) || this.firm(a, b) || inTruce(my, w.day, a, b)) continue;
      let shared = 0;
      for (const s of sysData) {
        const hasA = s.owners.has(a), hasB = s.owners.has(b);
        const bothNear = s.depth >= .85 && reaches(homeSys[a], s.y) && reaches(homeSys[b], s.y);
        if (hasA && hasB) shared = Math.max(shared, s.worth * 1.15);
        else if (bothNear) shared = Math.max(shared, s.worth * .85);
      }
      if (shared > bestVal) { bestVal = shared; bestPair = [a, b]; }
    }
    if (bestPair && bestVal >= 72 && r() < Math.min(.45, (bestVal - 55) / 140)) {
      const [a, b] = bestPair;
      x.stand(a, b, -65 - (w.standing[pair(a, b)] || 0) * .5, 'competing for rich system');
    }
  }
}

// nobody has measured the Xenoforms: for them only the worth counts (STRENGTH, the Administrator: 5 Union ships of the same size)
export function forecast(A, B) { const made = (q) => q.ships.map((s) => HULLS[s.hull]?.fleet); if (A.f !== 'xft' && B.f !== 'xft' && A.f !== B.f && !made(A).some((f) => made(B).includes(f))) return chance(A, B); /* two ships of one faction: a deserter and its old fleet, also as the second ship of a mixed group. Not in the table either: to play these fights here takes a second */ const by = (q, s) => (q.f !== 'xft' && STYLE[HULLS[s.hull]?.fleet] ? HULLS[s.hull].fleet : q.f), [a, b] = [A, B].map((q) => sum(q.ships, (s) => might(by(q, s), s))); /* each ship by its own makers, so the order in a group does not count */ return a * a / (a * a + b * b); }
const sidesOf = (w, sides) => sides.map((l) => ({
  f: STYLE[w.ships[l[0]].own] ? w.ships[l[0]].own : (HULLS[w.ships[l[0]].hull]?.fleet || w.me?.faction || 'exu'),
  ships: l.map((s) => {
    const q = ship(w, s);
    return { ...q, hull: HULLS[q.hull] ? q.hull : `any-${w.ships[s].cls ?? 0}`, packs: w.ships[s].mods.slice(-1) };
  }),
}));
// how often the first side wins, with the wear of both
export function chanceOf(w, sides, shift = 0) {
  const S = sidesOf(w, sides), fit = (l) => Math.max(.1, sum(l, (s) => 1 - w.ships[s].wear * .7) / l.length), p0 = clip(forecast(S[0], S[1]), .02, .98), k0 = p0 / (1 - p0) * (fit(sides[0]) / fit(sides[1])) ** 3;
  return clip(k0 / (1 + k0) + clip(shift, -.1, .1), .02, .98);
}
// a fight that nobody sees. The odds are those of the staffs; the losses were measured on the same 402 fights: the winner loses no ship, the loser about half of them when it was hopeless and a fifth when it was even
export function clash(w, sides, place, x, shift = 0, extra = null) {
  const S = sidesOf(w, sides);
  const p = chanceOf(w, sides, shift), roll = x.r(), won = roll < p ? 0 : 1, sure = Math.abs(2 * p - 1), even = sure < .25 && x.r() < .15, lost = [], hurt = {}, fled = [];
  sides.forEach((l, k) => { const wins = won === k; for (const s of l) { if (!wins && !even && x.r() < .2 + .35 * sure) { lost.push(s); continue; } const wear = Math.round((wins ? .3 * (1 - sure) : .15 + .3 * sure) * x.r() * 1000) / 1000; if (wear) hurt[s] = wear; if (!wins) fled.push(s); } });
  for (const s in hurt) x.harm(s, hurt[s]); for (const s of lost) x.lose(s, 'a fight', { by: S[won].f, pods: x.r() < .6 });
  if (!even && lost.length) { const win = sides[won].filter((id) => w.ships[id] && !lost.includes(id)), pool = win.length ? win : sides[won].filter((id) => w.ships[id]); if (pool.length) lost.forEach((s, i) => { const k = pool[i % pool.length]; x.set(k, { kills: (w.ships[k].kills || 0) + 1 }); }); }
  const e = { place, sides, won: even ? null : won, lost, hurt, fled, taken: [], dead: {}, ...(extra?.ships ? { ships: extra.ships } : {}) }; x.say('fight.end', e); return e;
}

// the player and the host. J: my.joined { id, side, host: the factions that fly together, fleet, to }
const hostOf = (J) => J.host || [J.side];
const apart = (my, x, lost = '') => { const { id } = my.joined; delete my.joined; x.say('great.left', { id, lost }); };

export default {
  id: 'war', v: 1, up: {}, after: ['map'], every: 1,
  start(w, x) {
    const fs = Object.values(w.places).filter((p) => p.kind === 'capital').map((p) => p.own), my = { fs, n: 0, fleets: {}, battles: [], cool: {}, K: {}, jobs: {}, home: {}, works: {}, mail: [], cut: [], probes: [], hit: {}, rest: {}, built: {}, front: {}, count: { hunts: 0, battles: 0, station: 0, enRoute: 0, escaped: 0 } }, r = x.r;
    for (const p in w.places) { const P = w.places[p]; if (P.own && P.own !== 'free') my.works[p] = { miners: P.kind === 'capital' ? 5 : P.kind === 'gate' ? 0 : 3, fort: P.kind === 'capital' ? 2 : P.kind === 'gate' ? 1 : 0, hp: 1, last: -9 }; if (P.kind === 'capital') my.home[P.own] = p; }
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) { const a = fs[i], b = fs[j]; x.stand(a, b, WAR.some((q) => q.includes(a) && q.includes(b)) || a === 'mma' || b === 'mma' ? -80 : Math.round(-5 + 40 * r()), 'history'); } const calm = fs.filter((f) => f !== 'mma' && !STYLE[f].peace && !STYLE[f].fickle); for (let i = 0; i < 3 && calm.length > 1; i++) { const a = pick(calm, r), b = pick(calm, r); if (a !== b) x.stand(a, b, -70, 'history'); }
    const S = new Staff(w, my, x); for (const f of fs) { const H = my.home[f]; my.K[f] = sleep(mind(f), 0); my.jobs[f] = []; my.hit[f] = {}; my.built[f] = 0; my.rest[f] = 2 + Math.floor(r() * 6); for (const [g, kg] of [['parts', 2e7], ['supplies', 1e7], ['fuel', 2e7], ['nevenite', 3e4]]) x.make(H, g, kg, 'first stock'); x.pay(null, f, 3e6, 'first money');
      for (let k = 0; k < 2; k++) { const n = Math.max(STYLE[f].fleet[0], Math.round((STYLE[f].fleet[0] + STYLE[f].fleet[1]) / 2)); S.fleet(f, Array.from({ length: n }, () => { const c = draw([0, 1, 2], (i) => STYLE[f].sizes[i], r), hull = pick(Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === c), r); return x.ship({ hull, own: f, at: H, crew: crewOf(hull), tags: ['can:fight'] }); })); }
      const l = S.sites().filter((p) => w.places[p].own !== f); for (let k = 0; k < 3; k++) { const a = r() * 6.28, d = 15000 + r() * 30000; my.probes.push({ f, site: pick(l, r), sees: PARTS.sensor.sees, at: [Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d)] }); } }
    for (const f of fs) { const H = my.home[f], sh = sovHull(f); if (sh) { const s = x.ship({ hull: sh, own: f, at: H, crew: crewOf(sh), tags: ['can:fight', 'sovereign'] }), sm = S.fleet(f, [s], H); sm.sov = true; } } ensureXeno(w, my, r); return my;
  },
  hour(w, my, x) {
    const B = my.battles;
    const isDayStart = (w.hour || 0) === 0;
    let activeFleet = false;
    for (const id in my.fleets) {
      const m = my.fleets[id];
      if (m.ships.length && m.f !== 'xft' && m.task !== 'home') { activeFleet = true; break; }
    }
    if (!B?.length && !activeFleet && !isDayStart) return;
    const S = new Staff(w, my, x);
    if (isDayStart) {
      for (const f of my.fs) if (S.alive(f) && my.works[S.home(f)] && !S.waits(f)) assignEscorts(S, f);
      if (!activeFleet) {
        for (const id in my.fleets) {
          const m = my.fleets[id];
          if (m.ships.length && m.f !== 'xft' && m.task !== 'home') { activeFleet = true; break; }
        }
      }
    }
    if (B?.length) { S.joinBattles(); S.resolveBattles(); }
    if (activeFleet) S.meetOnWay();
  },
  step(w, my, x) {
    for (const p in w.places) { const P = w.places[p]; if (P.own && P.own !== 'free' && P.tags?.includes('food:world') && !my.works[p]) my.works[p] = { miners: 2, fort: 0, hp: 1, last: -9 }; }
    for (const s of (my.cut ??= []).splice(0)) if (w.ships[s]?.state === 'wreck' && w.ships[s].own !== 'me' && !x.ask('salvage', 'holds', { ship: s })) x.scrap(s); /* the player can have taken it */ /* cut up since yesterday */ const S = new Staff(w, my, x); for (const m of Object.values(my.fleets)) { m.ships = m.ships.filter((s) => w.ships[s] && w.ships[s].state !== 'wreck' && w.ships[s].own === m.f); if (!m.ships.length) delete my.fleets[m.id]; } // others may have taken or lost one
    if (my.joined && x.ask('leaders', 'plan', { id: my.joined.id }) === false) delete my.joined; // an old save: that campaign is long over
    if (my.campBattle && !w.fight) S.settle(null);
    my.sov ??= {}; S.dig(); S.yards(); S.visit(); for (const m of Object.values(my.fleets)) S.move(m); S.meet(); for (const m of Object.values(my.fleets)) if (m.f === 'xft' && m.ships.length && m.until > w.day && !S.inBattle(m.id)) S.xenoAct(m); S.watch(); S.post();
    if (my.sieges) { for (const p in my.sieges) { const q = my.sieges[p]; if (!w.places[p] || w.places[p].own !== q.own || !S.enemy(q.by, q.own) || !Object.values(my.fleets).some((m) => m.at === p && m.f === q.by && m.task === 'campaign')) delete my.sieges[p]; } if (!Object.keys(my.sieges).length) delete my.sieges; }
    if (my.doneCamp) { for (const id in my.doneCamp) if (w.day - my.doneCamp[id] > 365) delete my.doneCamp[id]; if (!Object.keys(my.doneCamp).length) delete my.doneCamp; }
    if (my.throttle) { for (const p in my.throttle) if (my.throttle[p] <= w.day) delete my.throttle[p]; if (!Object.keys(my.throttle).length) delete my.throttle; }
    if (my.truces) { for (const k in my.truces) if (my.truces[k] <= w.day) delete my.truces[k]; if (!Object.keys(my.truces).length) delete my.truces; }
    S.returnGuests();
    S.turned(); /* the leaders can have begun a war after the last step: the ASI must know how young it is */ my.fs.forEach((f, i) => { if (STYLE[f].fickle && w.day % TURN === 1 && S.alive(f)) S.choose(f); if (S.alive(f) && my.works[S.home(f)] && !S.waits(f)) { distressCalls(S, f); S.hunts(f); if ((w.day + i) % 3 === 0) S.staff(f); } }); S.turned(); S.sell(); S.mood(); S.sovSeen();
    // loot goes from the holds to the store at home, and old wrecks fall apart
    for (const f of my.fs) if (S.alive(f)) for (const m of S.of(f)) if (m.at === S.home(f)) for (const s of m.ships) for (const g of Object.keys(w.ships[s].hold)) x.move(s, m.at, g, w.ships[s].hold[g]); for (const s in w.ships) if (w.ships[s].state === 'wreck' && w.day - w.ships[s].since > ROT && w.ships[s].own !== 'me' && w.sys.salvage?.job?.ship !== s && !x.ask('salvage', 'holds', { ship: s })) x.scrap(s); /* work of the player holds it together */ for (const p in my.front) if (my.front[p] <= w.day) delete my.front[p]; if (w.day % 30 === 0) for (const f of my.fs) if (!my.ended?.[f]) x.pay(null, f, 6e4 * S.held(f).length, 'taxes'); void COST; S.done();
  },
  on: {
    // a trace waits for who comes later. A sign does not
    arrive(w, my, x, e) { if (w.ships[e.ship]?.own === 'me' && my.xeno?.traces.some((t) => t.seen == null)) new Staff(w, my, x).findTraces(); },
    // the player learns that it sails only when the player knows of the campaign
    'sovereign.sail'(w, my, x, e) { if (x.ask('leaders', 'sees', { id: e.camp })) (my.sov ??= {})[e.f] = { state: 'war', day: w.day }; },
    'great.join'(w, my, x, e) { my.joined = { id: e.id, side: e.side, role: e.role, ...(e.host && { host: [...e.host] }), place: e.place, day: w.day }; },
    // the player flies another way, or has no ship any more
    leave(w, my, x, e) { if (my.joined && e.ship === w.me.ship && e.to !== my.joined.to) apart(my, x); },
    'ship.lost'(w, my, x, e) {
      if (my.joined && e.ship === w.me.ship) apart(my, x);
      const S = w.ships[e.ship];
      if (my.fs.includes(e.own)) {
        const isFood = !!S?.tags?.includes('role:food');
        const amt = isFood ? MINDS.blowFreighter : (HULLS[e.hull]?.cls === 3 ? MINDS.blowStation * 1.4 : MINDS.blowShip * (1 + (HULLS[e.hull]?.cls || 0) * .25));
        const atOwn = w.places[e.at]?.own === e.own ? e.at : null;
        recordBlow(my, w.day, e.own, amt, isFood ? 'freighter' : 'ship', atOwn);
      }
      if (HULLS[e.hull]?.cls === 3 && my.fs.includes(e.own)) { (my.sov ??= {})[e.own] = { state: 'lost', day: w.day }; } if (HULLS[e.hull]?.cls === 3 && my.fs.includes(e.own)) x.say('sovereign.lost', { f: e.own, ship: e.ship, at: e.at, by: e.by ?? null });
    },
    'ship.taken'(w, my, x, e) {
      if (my.joined && e.ship === w.me.ship && e.own !== 'me') apart(my, x);
      for (const m of Object.values(my.fleets)) if (m.f !== e.own && m.ships.includes(e.ship)) { m.ships = m.ships.filter((s) => s !== e.ship); if (!m.ships.length) delete my.fleets[m.id]; }
      if (isSov(w, e.ship) && w.ships[e.ship]?.state !== 'wreck') {
        if (my.fs.includes(e.was) && e.own !== e.was) (my.sov ??= {})[e.was] = { state: 'lost', day: w.day }; if (my.fs.includes(e.was) && e.own !== e.was) x.say('sovereign.lost', { f: e.was, ship: e.ship, at: w.ships[e.ship]?.at ?? null, by: e.own ?? null });
        if (my.fs.includes(e.own)) {
          const dup = !sovHull(e.own) || Object.keys(w.ships).some((s) => s !== e.ship && w.ships[s].own === e.own && w.ships[s].state !== 'wreck' && isSov(w, s));
          if (dup) x.scrap(e.ship);
          else if (my.jobs[e.own]) my.jobs[e.own] = my.jobs[e.own].filter((j) => j.what !== 'sovereign');
        }
      }
    },
    // who comes near while the battle waits is no meeting
    meet(w, my, x, e) { if (my.campBattle && w.fight) x.say('meet.end', { ship: e.ship }); },
    'great.leave'(w, my, x, e) { if (my.joined?.id === e.id) delete my.joined; },
    'great.done'(w, my, x, e) { if (my.joined?.id === e.id) delete my.joined; (my.doneCamp ??= {})[e.id] ??= w.day; /* whoever said it: the fleets do not say it again */ /* an open battle stays: settle() ends it when the fight of the player is over */ },
    'fight.end'(w, my, x, e) {
      if (e.mine && my.campBattle) new Staff(w, my, x).settle(e);
    },
  },
  // eyes: who sees what happens at a place. hops: jumps of a fleet between two places
  asks: { eyes: (w, my, { at }) => [...(my.works[at] && w.places[at].own ? [{ f: w.places[at].own, what: 'station', sees: PARTS.array.sees * my.works[at].hp, at: [0, 0] }] : []), ...my.probes.filter((q) => q.site === at).map((q) => ({ f: q.f, what: 'probe', sees: q.sees, at: q.at })), ...Object.values(my.fleets).filter((m) => m.at === at && m.f !== 'xft').map((m) => ({ f: m.f, what: 'fleet', sees: PARTS.sensor.sees, at: m.spot }))], hops: (w, my, { from, to }) => { const n = new Staff(w, my, { r: () => 0 }).hops(from, to); return Number.isFinite(n) ? n : null; },
    // a fleet of an enemy of the holder that goes through this gate now: who is with it gets in too
    push: (w, my, { from, to }) => Object.values(my.fleets).some((m) => m.at === from && m.route[0] === to && m.f !== 'xft' && rel(w, m.f, w.places[to].own) === 'war' && rel(w, 'me', m.f) !== 'war'),
    home: (w, my, { f }) => my.home[f] ?? null, siege: (w, my, { at }) => my.sieges?.[at] || null, fleets: (w, my, { at }) => Object.values(my.fleets).filter((m) => m.at === at && (m.task !== 'home' || at !== my.home[m.f])).map((m) => ({ id: m.id, f: m.f, ships: [...m.ships], task: m.task })), guard: (w, my, { at }) => Object.values(my.fleets).filter((m) => m.at === at && m.task === 'home').flatMap((m) => m.ships), works: (w, my, { at }) => my.works[at] || null, front: (w, my, { at }) => at in my.front,
    xenoIntent: (w, my, { ship: s, place } = {}) => { const m = Object.values(my.fleets).find((q) => q.f === 'xft' && ((s && q.ships.includes(s)) || (place && q.at === place))); return m ? (m.provoked ? 'strike' : m.intent || 'watch') : null; },
    provoke: (w, my, { ship: s, place } = {}) => { const m = Object.values(my.fleets).find((q) => q.f === 'xft' && ((s && q.ships.includes(s)) || (place && q.at === place))); if (!m) return false; m.provoked = true; m.intent = 'strike'; return true; },
    firm: (w, my, { a, b }) => new Staff(w, my, { r: () => 0 }).firm(a, b), // too young to end
    odds: (w, my, { sides }) => chanceOf(w, sides), // the odds of clash()
    drive: (w, my, { ship: s }) => { const m = Object.values(my.fleets).find((q) => q.f === 'xft' && q.ships.includes(s)); if (m) m.until = w.day; return !!m; }, // it was beaten off: it leaves
    berth: (w, my, { f }) => !!sovHull(f) && !Object.keys(w.ships).some((s) => w.ships[s].own === f && w.ships[s].state !== 'wreck' && isSov(w, s)) && !(my.jobs[f] || []).some((j) => j.what === 'sovereign'), // each faction has one Sovereign, so a second one finds no place
    battles: (w, my, { system = null, hex = null } = {}) => (my.battles || []).filter((b) => (!system || parse(b.hex).y === system) && (!hex || b.hex === hex)).map((b) => ({ id: b.id, hex: b.hex, place: b.place, at: b.at, sides: b.sides.map((l) => [...l]), factions: [...b.factions], startDay: b.startDay, startHour: b.startHour, endH: b.endH, dur: b.dur, enRoute: !!b.enRoute })),
    traffic: (w, my, q = {}) => trafficView(w, my, q),
    fight: (w, my, { id } = {}) => exportFight(w, id),
    staffLog: (w, my, { f = null } = {}) => (my.staffLog || []).filter((q) => !f || q.f === f),
    seenLines: (w, my, { f } = {}) => (f ? my.seenLines?.[f] || [] : my.seenLines || {}),
    priority: (w, my, { f = w.me.faction } = {}, x) => prioritySystem(new Staff(w, my, x), f),
    systemWorth: (w, my, { y, f = null } = {}) => systemWorth(w, my, y, f),
    blow: (w, my, { f = null, place = null } = {}) => (place ? placeBlowLoad(my, w.day, place, f || w.places[place]?.own || null) : blowLoad(my, w.day, f || w.me.faction)),
    xenoStats: (w, my) => xenoStat.get(my) || { ms: 0, steps: 0 },
  },
  // the player knows who holds what, where fights were, who fights whom, seen XFT signs/traces (with age), and faction priority system.
  view: (w, my, x) => {
    const S = new Staff(w, my, x);
    const meF = w.me.faction;
    const xenoActive = Object.values(my.fleets || {})
      .filter((m) => m.f === 'xft' && m.at && m.ships.length && S.sees(m.at))
      .map((m) => ({ place: m.at, name: w.places[m.at]?.name || m.at, system: w.places[m.at]?.system || null, day: w.day }));
    return {
      front: Object.keys(my.front),
      wars: my.fs.flatMap((a, i) => my.fs.slice(i + 1).filter((b) => rel(w, a, b) === 'war').map((b) => [a, b])),
      power: Object.fromEntries(my.fs.map((f) => [f, Object.keys(w.places).filter((p) => w.places[p].own === f).length])),
      blow: meF && my.fs.includes(meF) ? blowLoad(my, w.day, meF) : 0,
      priority: meF && my.fs.includes(meF) ? prioritySystem(S, meF) : null,
      xenoActive,
      xenoSigns: (my.xeno?.signs || []).filter((q) => q.seen != null).slice(-12).map((q) => ({ day: q.day, place: q.place, what: q.what, text: q.text })),
      xenoTraces: (my.xeno?.traces || []).filter((q) => q.seen != null).slice(-12).map((q) => ({ day: q.day, place: q.place, what: q.what, text: q.text })),
      sovereigns: Object.fromEntries(my.fs.map((f) => {
        const sh = sovHull(f), q = my.sov?.[f] || { state: 'home', day: 0 }; if (!sh) return null;
        return [f, my.ended?.[f] ? { name: HULLS[sh].name, state: 'lost', day: q.day, age: 0 } : { name: HULLS[sh].name, ...q, age: w.day - q.day }];
      }).filter(Boolean)),
    };
  },
  joinStanding,
  resolveStanding,
};

function trafficView(w, my, { system = null, hour = null, all = false } = {}) {
  const sys = system || (w.me?.at && w.places[w.me.at]?.system) || 'y1';
  const fleetByShip = new Map();
  for (const id in my.fleets) {
    const m = my.fleets[id];
    const n = m.ships.length;
    for (let i = 0; i < n; i++) fleetByShip.set(m.ships[i], { fleet: id, slot: i, count: n, task: m.task, mask: m.mask || null });
  }

  let knownFields = null, myHexes = null;
  const meFac = w.me?.faction || null;
  const addKnownField = (h) => {
    if (!h) return;
    const p = parse(h);
    if (p.b === 'o') return; // open space is never revealed as a whole field
    if (sys && p.y !== sys) return;
    knownFields.add(p.f);
  };
  if (!all) {
    knownFields = new Set();
    myHexes = [];
    const meAt = w.me?.at && hexAt(w, w.me.at);
    if (meAt && (!sys || parse(meAt).y === sys)) { addKnownField(meAt); myHexes.push(meAt); }
    for (const p in w.places) {
      const P = w.places[p];
      if (sys && P.system !== sys) continue;
      if (P.hex && (P.own === 'me' || (meFac && P.own === meFac))) addKnownField(P.hex);
    }
    for (const id in w.ships) {
      const S = w.ships[id];
      if (S.state === 'wreck' || S.own !== 'me') continue;
      if (sys && S.at != null) {
        const atSys = w.places[S.at]?.system;
        if (atSys && atSys !== sys) continue;
      }
      const h = hexAt(w, id);
      if (h && (!sys || parse(h).y === sys)) { addKnownField(h); myHexes.push(h); }
    }
  }
  const canSeeHex = (h, own) => {
    if (all || own === 'me' || (meFac && own === meFac)) return true;
    const p = parse(h);
    if (p.b !== 'o' && knownFields.has(p.f)) return true;
    for (let i = 0; i < myHexes.length; i++) if (hexApart(myHexes[i], h) <= 1) return true;
    return false;
  };

  const ships = [];
  for (const id in w.ships) {
    const S = w.ships[id];
    if (!S || S.state === 'wreck') continue;
    if (sys) {
      if (S.at != null) {
        const atSys = w.places[S.at]?.system;
        if (atSys && atSys !== sys) continue;
      } else {
        const fromSys = w.places[S.from]?.system;
        const toSys = w.places[S.to]?.system;
        if (fromSys && toSys && fromSys === toSys && fromSys !== sys) continue;
      }
    }
    const fs = fleetByShip.get(id) || null;
    const loc = where(w, id, hour, fs);
    if (!loc || !loc.hex) continue;
    if (sys && parse(loc.hex).y !== sys) continue;
    if (!canSeeHex(loc.hex, S.own)) continue;
    const ownKnown = all || S.own === 'me' || (meFac && S.own === meFac);
    const carries = ownKnown ? Object.fromEntries(Object.entries(S.hold || {}).filter(([, v]) => v > 0)) : null;
    let order = null;
    if (ownKnown) {
      if (fs) order = fs.task;
      else if (S.tags?.includes('role:food')) order = 'food';
      else if (S.tags?.includes('role:trader')) order = 'trade';
      else if (S.tags?.includes('role:refugee')) order = 'refugee';
      else if (S.at == null) order = 'travel';
      else order = 'docked';
    }
    ships.push({
      id,
      owner: ownKnown ? S.own : (fs?.mask || S.own),
      class: HULLS[S.hull]?.cls ?? 0,
      hull: S.hull,
      carries,
      hex: loc.hex,
      point: [Math.round(loc.point[0]), 0, Math.round(loc.point[2])],
      heading: Math.round(loc.heading * 1000) / 1000,
      speed: loc.moving ? Math.round(pace(S) * 100) / 100 : 0,
      moving: loc.moving,
      fleet: ownKnown && fs ? fs.fleet : null,
      order,
    });
  }

  const battles = [];
  for (const b of my.battles || []) {
    if (sys && parse(b.hex).y !== sys) continue;
    if (!all && !b.factions.includes(meFac) && !canSeeHex(b.hex, null)) continue;
    const pt = centre(w, b.hex);
    battles.push({
      id: b.id,
      hex: b.hex,
      place: b.place || null,
      point: [Math.round(pt[0]), 0, Math.round(pt[2])],
      factions: [...b.factions],
      sides: b.sides.map((l) => l.length),
      shipIds: all ? b.sides.map((l) => [...l]) : undefined,
      dur: b.dur,
      endH: b.endH,
      enRoute: !!b.enRoute,
    });
  }

  return { system: sys, day: w.day, hour: hour == null ? (w.hour || 0) : hour, ships, battles };
}

export function joinStanding(w, my, x, battleId) {
  void x;
  const b = (my.battles || []).find((q) => q.id === battleId);
  if (!b) return null;
  b.joined = true;
  return exportFight(w, battleId);
}

export function resolveStanding(w, my, x, battleId, res) {
  const S = new Staff(w, my, x);
  const out = resolveJoinedBattle(S, battleId, res);
  S.done();
  return out;
}
