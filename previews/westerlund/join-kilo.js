// The kilo structures in the one world (contract: docs/tasks/westerlund-world.md; plan: docs/tasks/westerlund-kilo.md). No drawing. Numbers and words: kilo-data.js
// Each faction builds its own ear for the home world of the Demiurges, feeds it, and lets it think until it finds something. The Spacers Guild takes a side, the ASI takes the structure.
// It stands at a hex and is no place of the core. Its goods leave the store of the capital and are used: what is inside is a count here, so nobody can take them out again.
//   acts: bring { id, good, kg } · claim { id } a moon, a wreck or a field of rocks, ice or gas that you give to the builder · invest { id, credits } · guard { id, days } · spy { id } · sabotage { id } · steal { id } · sell { id } at the capital of the buyer · buy { id } at the capital of the holder · hijack { id } · check { lead } · urge { f }
//   asks: of { f } the structure that f holds · wants { f } kg that it lacks in this stage · words { f, what } · ally { } whom the Spacers go with · found { } who knows where · aims { f } hexes that f would strike
//         state { f } what the player may know of the structure that f began
//   says: f is always the faction that BEGAN it, holder who has it now. kilo.stage { f, stage } (0: gone) · kilo.run { f } · kilo.rumour { f, to, stage } · kilo.hit kilo.taken { f, by, known } · kilo.fall { f, stage } · kilo.lead { f, real } when its builder has checked it · kilo.find { f } · kilo.lacks { f, good, from, sells } · kilo.ally { b, was } · kilo.deed { deed, f, at, size } what the player did · kilo.report { to: 'me', all } a true lead that the player checked, or the find: for the search of the run
//   With the leaders in the world (x.ask('leaders', 'kilo')) they decide about quarrels, the standing of the player, how much is given and who is spared
import { SIZE, STAGES, DAYS, SHAPE, HEAVY, SECRET, KEEP, KEEPDAYS, NEED, READ, FALSE, STRIKE, RAIDED, MEND, MENDS, VOICE, WAIT, TAKES, KILO, ALLY, RULES, PRICE, ACT, HINT, CLAIM, WORDS } from './kilo-data.js';
import { BASE } from './eco-data.js';
import { HULLS, STYLE, HOPDAYS } from './intel-data.js';
import { fuel } from './intel.js';
import { gather } from './play-world.js';
import { forecast, NEVKG } from './game-war.js';
import { free, hexAt, fieldOf, parse, isHex, content } from './game-hex.js';
import { rel, pair } from './game-core.js';
import { welcome, FIRST } from './game-me.js';
export const WILL = .86;                                                  // what leaders give on average (measured by the leaders session, 20 seeds): the bills are made for it
export const STEP = 5, FAR = 30;                                         // days between two steps of the work, near the player and in other star systems
const EAGER = { retake: .8, break: .35, jam: .35, take: .05 };          // each 15 days: how likely a staff sends a strike when it can. The ASI waits: a structure that runs longer is worth more
const clip = (n, a, b) => Math.max(a, Math.min(b, n)), sum = (l, f) => l.reduce((n, q) => n + f(q), 0), round = (n) => Math.round(n * 1e6) / 1e6, no = (why) => ({ ok: false, why });
const home = (w, f) => { const p = w.sys.war?.home[f]; return w.places[p]?.own === f ? p : null; }, live = (my) => Object.values(my.ks).filter((k) => k.state === 'build' || k.state === 'run'), holds = (my, f) => live(my).find((k) => k.f === f) || null;
const worth = (k) => sum(Object.entries(KILO[k.by].bill), ([g, kg]) => kg * (BASE[g] || 0)) * SIZE * k.cost, loud = (k) => k.stage > SECRET || k.state !== 'build';
const part = (k, g) => { const s = (HEAVY.includes(g) ? SHAPE.heavy : SHAPE.fine)[k.stage - 1]; return g === 'people' && k.f !== 'mma' ? 0 : KILO[k.by].bill[g] * SIZE * k.cost * s; }; // only the Reach puts people into it
const rest = (k, g) => { let n = Math.max(0, part(k, g) - (k.got[g] || 0)); for (let s = k.stage + 1; s <= DAYS.length; s++) n += part({ ...k, stage: s }, g); return Math.max(0, n - (k.pre[g] || 0)); }; // what the player can still bring
const keep = (x, f, g) => KEEP[g] ?? (x.ask('trade', 'need', { f, good: g }) ?? 0) * KEEPDAYS;
const ready = (k) => k.state === 'run' || k.state === 'build' && k.stage === DAYS.length && k.days >= DAYS.at(-1) * .9, name = (k) => KILO[k.by].name;
const say = (x, k, kind, more = {}) => x.say(`kilo.${kind}`, { f: k.by, id: k.id, holder: k.f, ...more }), heads = (x, f) => x.ask('leaders', 'kilo', { f });
// what the player did for or against it. Without the leaders the standing follows at once
const DEED = { serve: 3, help: 6, rob: ACT.steal.hate, destroy: ACT.sabotage.hate, sell: -50 };
const deed = (w, x, k, what, size = 1, to = k.f) => { if (heads(x, to)) say(x, k, 'deed', { deed: what, at: w.me.at, size: clip(size, .4, 2) }); else x.stand('me', to, DEED[what] * size, 'kilo'); };
const news = (w, my, k, what, f = k.f) => { my.log.push({ day: w.day, id: k.id, f, what, secret: !loud(k) }); if (my.log.length > 60) my.log.splice(0, 20); };
const member = (w, my, k) => w.me.faction === k.f, voice = (k) => k.paid / worth(k) >= VOICE;
const access = (w, my, k) => member(w, my, k) || voice(k) || k.f === 'uic' || rel(w, 'me', k.f) === 'ally'; // who gets each result at once

// ---------- the work
function begin(w, my, x, f) {
  const id = `k${++my.n}`, k = my.ks[id] = { id, by: f, f, state: 'build', stage: 1, days: 0, got: {}, pre: {}, cost: 1, hp: 1, noise: 0, t: 0, base: 0, need: Math.round(NEED[0] + (NEED[1] - NEED[0]) * x.r(`need/${id}`)), read: 0, fed: 1, good: 0, ran: 0, hint: 0, hex: null, system: w.places[home(w, f)].system, rest: 0, jam: 0, raid: 0, falls: 0, door: 0, paid: 0, owe: 0, checks: [], lost: null, leads: [], claims: [] };
  k.last = w.day; const old = w.day === 0 && w.options?.kilo?.[f]; if (old) older(w, x, k, old); say(x, k, 'stage', { stage: k.stage }); news(w, my, k, 'start');
}
// a world that starts with older structures: options.kilo = { exu: { stage: 3, done: .4 } }. Their goods are booked as a part of the first stock
function older(w, x, k, { stage = 1, done = 0 }) {
  const H = home(w, k.f), book = (g, kg) => { if (kg > 0 && g !== 'people') { x.make(H, g, kg, 'first stock'); x.use(H, g, kg, 'kilo'); } }; for (; k.stage < clip(Math.floor(stage), 1, DAYS.length); k.stage++) for (const g in KILO[k.by].bill) book(g, part(k, g));
  const n = clip(done, 0, 1); for (const g in KILO[k.by].bill) { k.got[g] = round(part(k, g) * n); book(g, k.got[g]); } k.days = Math.floor(DAYS[k.stage - 1] * n); if (k.stage > SECRET) k.hex = free(w, w.places[H].hex) ?? w.places[H].hex;
}
function dig(w, my, x, k, dt) { // what the claims of the player give goes straight into the structure
  const H = home(w, k.f); for (const c of [...k.claims]) { const n = Math.min(dt, c.days); c.days -= n; if (c.days <= 0) k.claims.splice(k.claims.indexOf(c), 1); const G = CLAIM.gives[c.kind]; for (const g in G) { const kg = Math.min(G[g] * n / CLAIM.days, rest(k, g)); if (kg > 0 && x.make(H, g, kg, 'claim') && x.use(H, g, kg, 'kilo')) k.pre[g] = round((k.pre[g] || 0) + kg); } }
}
function build(w, my, x, k, dt) {
  const H = home(w, k.f); if (!H) return; dig(w, my, x, k, dt); k.days += dt; const D = DAYS[k.stage - 1], help = (my.ally === k.f ? ALLY.help : 1) * (heads(x, k.f)?.will ?? WILL) / WILL; let full = true;
  for (const g in KILO[k.by].bill) {
    const all = part(k, g); let left = all - (k.got[g] || 0); if (left <= 1e-3) continue; const own = Math.min(left, k.pre[g] || 0); if (own > 0) { k.pre[g] -= own; left -= own; k.got[g] = (k.got[g] || 0) + own; }
    if (left > 1e-3) { let kg; if (g === 'people') { kg = Math.min(left, my.people); my.people -= kg; } else { kg = Math.min(left, all / D * dt * help, Math.max(0, (w.places[H].store[g] || 0) - keep(x, k.f, g)) * .25); if (!(kg > 0) || !x.use(H, g, kg, 'kilo')) kg = 0; } k.got[g] = round((k.got[g] || 0) + kg); left -= kg; } if (left > 1e-3) full = false;
  }
  if (!full || k.days < D) return; k.got = {}; k.days = 0;
  if (k.stage < DAYS.length) { k.stage++; if (k.stage > SECRET && !k.hex) k.hex = free(w, w.places[H].hex) ?? w.places[H].hex; say(x, k, 'stage', { stage: k.stage }); news(w, my, k, 'stage'); }
  else { k.state = 'run'; k.first ??= w.day; k.base = k.t; say(x, k, 'run'); news(w, my, k, 'run'); }
}
// it thinks. A good day needs a whole hull, power and cooling and minds, and quiet
export const quality = (k, day) => (day < k.jam ? 0 : k.hp * k.fed * (1 - clip(k.noise * KILO[k.by].noise, 0, .9)));
function think(w, my, x, k, dt) {
  const H = home(w, k.f), R = KILO[k.by].run; let fed = H ? 1 : 0; if (H) for (const g in R) { const want = R[g] * dt, own = Math.min(want, k.pre[g] || 0), kg = Math.min(want - own, w.places[H].store[g] || 0); if (own) k.pre[g] -= own; if (kg > 0) x.use(H, g, kg, 'kilo'); fed = Math.min(fed, (own + Math.max(0, kg)) / want); }
  k.fed = round(k.fed + (fed - k.fed) * .5); const q = quality(k, w.day) * dt; k.t = round(k.t + q); k.good += q; k.ran += dt;
  if (k.read < READ.length && k.t >= READ[k.read] * k.need) report(w, my, x, k); if (k.t >= k.need) find(w, my, x, k);
}
function report(w, my, x, k) {
  const sure = clip(.35 + .5 * k.good / Math.max(1, k.ran), .3, .9), L = Object.keys(w.places).filter((p) => w.places[p].system === k.system && w.places[p].kind !== 'gate'), lead = { n: k.read++, sure: Math.round(sure * 100) / 100, real: x.r(`real/${k.id}/${k.read}`) < sure, at: L[Math.floor(x.r(`at/${k.id}/${k.read}`) * L.length)] ?? null, day: w.day }; if (!lead.at) return; k.leads.push(lead);
  news(w, my, k, 'lead'); if (access(w, my, k)) pass(my, k); k.checks.push({ due: w.day + 30, real: lead.real }); // its people fly there too
  if (k.f === 'uic') for (const o of live(my)) if (o !== k && o.state === 'run' && lead.real) o.t = Math.min(o.need, o.t + FALSE); // the UIC tells all
}
const pass = (my, k) => { for (const l of k.leads) if (!my.leads.some((q) => q.id === k.id && q.n === l.n)) my.leads.push({ id: k.id, n: l.n, at: l.at, sure: l.sure, day: l.day, state: 'new' }); };
const whole = (my, x) => { if (!my.all) { my.all = true; x.say('kilo.report', { to: 'me', all: true }); } };
function find(w, my, x, k) { k.state = 'done'; my.found.push({ f: k.f, by: k.by, id: k.id, day: w.day }); say(x, k, 'find'); news(w, my, k, 'found'); for (const s of my.strikes.filter((q) => q.k === k.id)) back(w, my, x, s); if (access(w, my, k)) whole(my, x); }

function harm(w, my, x, k, hull, by, more = 1) { // more: how much of what it thought since the last strike is gone, times one half
  k.hp = round(Math.max(0, k.hp - hull)); const gone = Math.max(0, k.t - k.base) * .5 * more; k.t = round(k.t - gone); k.base = k.t; k.rest = w.day + STRIKE.rest; say(x, k, 'hit', { by, known: by != null, hull: k.hp }); news(w, my, k, 'hit'); if (k.hp < STRIKE.dead) fall(w, my, x, k, by);
}
function fall(w, my, x, k, by) {
  k.claims = []; k.falls++; const last = k.falls >= STRIKE.falls || k.f !== k.by; say(x, k, 'fall', { by, stage: last ? 0 : SECRET }); news(w, my, k, 'fall'); for (const s of my.strikes.filter((q) => q.k === k.id)) back(w, my, x, s);
  if (last) { k.state = 'gone'; say(x, k, 'stage', { stage: 0 }); my.next[k.by] = k.falls >= STRIKE.falls ? null : Math.max(my.next[k.by] ?? 0, w.day + WAIT); return; } // a thief does not build it again
  Object.assign(k, { state: 'build', stage: SECRET, days: 0, got: {}, hp: 1, cost: round(k.cost * STRIKE.again), t: round(k.t * STRIKE.records), hex: null, noise: 0, jam: 0 }); k.base = k.t;
}

// ---------- strikes: real ships that wait at home. While they are away their state is `away`, so the war does not use them
const able = (w, f, at) => Object.keys(w.ships).filter((s) => { const q = w.ships[s]; return q.own === f && q.at === at && q.state === 'fit' && q.wear < .15 && q.tags.includes('can:fight') && HULLS[q.hull] && HULLS[q.hull].cls < 3; }); // a Sovereign strikes no structure and guards none: it stays at the capital
const force = (w, f, l) => ({ f, ships: l.map((s) => ({ id: s, hull: w.ships[s].hull, packs: w.ships[s].mods.slice(-1), wear: w.ships[s].wear })) });
const garrison = (w, my, k) => { const s = my.strikes.find((q) => q.k === k.id && q.phase === 'stay'), l = s ? s.ships.filter((q) => w.ships[q]?.at === k.hex && w.ships[q].own === k.f && w.ships[q].state !== 'wreck') : []; return k.f === k.by ? able(w, k.f, home(w, k.f)) : l; };
const aim = (k, f) => (k.by === f && k.f !== f ? 'retake' : RULES[f] || null);
const would = (w, my, f, k) => { const a = aim(k, f); return a && k.f !== f && k.hex && k.rest <= w.day && !my.strikes.some((s) => s.k === k.id && s.phase !== 'back' && s.phase !== 'stay') && (a === 'retake' || (a === 'take' ? ready(k) && !holds(my, f) : rel(w, f, k.f) === 'war')); };
// whole fleets that wait at home, never a part of one and never one with orders: the war waits for each ship of a fleet
function crew(w, f, H) { const ok = new Set(able(w, f, H)), out = []; for (const m of Object.values(w.sys.war?.fleets || {})) if (m.f === f && m.task === 'home' && m.at === H && m.ships.length && m.ships.every((s) => ok.has(s)) && out.length + m.ships.length <= STRIKE.most) out.push(...m.ships); return out; }
function launch(w, my, x, f, k, bold = 0) {
  const H = home(w, f); if (!H || my.strikes.some((s) => s.f === f)) return false; const ships = crew(w, f, H), G = garrison(w, my, k), S = x.ask('war', 'works', { at: home(w, k.f) }), door = k.door > w.day; if (ships.length < STRIKE.least) return false;
  const p = (G.length ? forecast(force(w, f, ships), force(w, k.f, G)) : 1) * (door || k.f !== k.by ? 1 : 1 - .08 * (S?.fort || 0) * (S?.hp ?? 1)); if (p + bold < (STYLE[f].courage ?? .6) - .1) return false;
  const hops = Math.max(1, x.ask('war', 'hops', { from: H, to: home(w, k.by) ?? H }) ?? 3), kg = fuel(force(w, f, ships), hops) * NEVKG * 2; if (!x.use(H, 'nevenite', kg, 'strike')) return false;
  const days = Math.max(2, hops * HOPDAYS), go = ships.filter((s) => x.set(s, { state: 'away' }) && x.go(s, k.hex, days)); my.strikes.push({ f, k: k.id, aim: aim(k, f), ships: go, phase: 'out', due: w.day + days, days }); return true;
}
function back(w, my, x, s) { s.phase = 'back'; s.due = 0; void w; void my; void x; }
const mineToo = (w, s) => s.ships.filter((q) => w.ships[q] && w.ships[q].state === 'away' && w.ships[q].own === s.f);
function strikes(w, my, x) {
  for (const s of [...my.strikes]) {
    for (const q of s.ships) if (w.ships[q]?.state === 'away' && w.ships[q].own !== s.f) x.set(q, { state: 'fit' }); // somebody took it
    s.ships = mineToo(w, s); const k = my.ks[s.k], end = () => my.strikes.splice(my.strikes.indexOf(s), 1); if (!s.ships.length) { end(); continue; }
    if (s.phase === 'back') { const H = home(w, s.f); if (s.ships.every((q) => w.ships[q].at != null && w.ships[q].at === H) || !H) { for (const q of s.ships) x.set(q, { state: 'fit' }); end(); } else for (const q of s.ships) if (w.ships[q].at != null && w.ships[q].at !== H) x.go(q, H, s.days); continue; }
    if (s.phase === 'stay') { if (k.f !== s.f || k.state === 'done' || k.state === 'gone' || w.day >= s.until) back(w, my, x, s); continue; }
    if (s.due > w.day || s.ships.some((q) => w.ships[q].at == null)) continue;
    if (!k.hex || k.state === 'done' || k.state === 'gone' || k.f === s.f) { back(w, my, x, s); continue; }
    const me = w.me.ship; if (s.phase === 'out' && my.guard === k.id && me && w.me.at === k.hex) { s.phase = 'duel'; const foe = [...s.ships].sort((a, b) => HULLS[w.ships[a].hull].cls - HULLS[w.ships[b].hull].cls || (a < b ? -1 : 1))[0]; if (x.fight({ ...gather(w, [[me], [foe]], k.hex), why: `They attack ${name(k)}. You are in front of it.` })) { deed(w, x, k, 'help'); break; } }
    hit(w, my, x, s, k);
  }
}
function hit(w, my, x, s, k) {
  const G = garrison(w, my, k), door = k.door > w.day, stand = door ? G.slice(0, Math.floor(G.length / 2)) : G, e = stand.length ? x.clash([s.ships, stand], k.hex) : { won: 0 }, foe = k.f; k.noise = round(Math.min(1.5, k.noise + .5)); s.ships = mineToo(w, s);
  if (!e || e.won !== 0 || !s.ships.length) { k.rest = w.day + STRIKE.rest / 2; back(w, my, x, s); return; } const W = x.ask('war', 'works', { at: home(w, k.f) }); if (W?.fort && !door && k.f === k.by) for (const q of s.ships) x.harm(q, .12 * W.fort * W.hp * x.r());
  if (s.aim === 'jam') { k.jam = w.day + STRIKE.jam; harm(w, my, x, k, STRIKE.hull / 3, s.f, .5); back(w, my, x, s); } else if (s.aim === 'break') { harm(w, my, x, k, STRIKE.hull * (.6 + .4 * x.r()), s.f); back(w, my, x, s); } else taken(w, my, x, s, k, foe);
  const n = w.standing[pair(s.f, foe)] || 0; if (s.aim !== 'retake' && n > -60 && !heads(x, s.f)) x.stand(s.f, foe, -60 - n, 'kilo');
}
function taken(w, my, x, s, k, was) {
  for (const o of my.strikes) if (o !== s && o.k === k.id && o.phase === 'stay') back(w, my, x, o); k.hp = round(Math.max(STRIKE.dead, k.hp - .1)); k.base = k.t; k.f = s.f; k.claims = []; k.door = 0; k.rest = w.day + STRIKE.rest / 2;
  if (s.aim === 'take') { s.phase = 'stay'; s.until = w.day + STRIKE.stay; k.lost = w.day; my.next[was] = w.day + WAIT; } else { back(w, my, x, s); k.lost = null; my.next[k.by] = 0; } say(x, k, 'taken', { by: s.f, known: true, was }); news(w, my, k, 'taken', was); one(w, my, x, k);
}

// nobody runs two: the one that is further on stays, the other one is given up
function one(w, my, x, k) { const L = live(my).filter((q) => q.f === k.f), far = (q) => (q.state === 'run' ? 10 + q.t / q.need : q.stage + q.days / 1000), best = L.reduce((a, b) => (far(b) > far(a) ? b : a), k); for (const q of L) if (q !== best) { q.state = 'gone'; if (my.next[q.by] != null) my.next[q.by] = Math.max(my.next[q.by], w.day + WAIT); for (const s of my.strikes) if (s.k === q.id) back(w, my, x, s); say(x, q, 'stage', { stage: 0 }); } }
// who holds the capital holds what stands beside it
function fallen(w, my, x, e) { if (!my.fs.includes(e.own) || w.sys.war?.home[e.was] !== e.place) return; for (const k of live(my)) if (k.f === e.was && k.by === e.was) { k.f = e.own; k.claims = []; k.lost = w.day; my.next[k.by] = w.day + WAIT; say(x, k, 'taken', { by: e.own, known: true, was: e.was }); news(w, my, k, 'taken', e.was); one(w, my, x, k); break; } }

// ---------- what the factions want
const makes = { plate: 'ore', parts: 'ore', supplies: 'ice', fuel: 'ice', nevenite: 'nevenite' };
export function lacks(k) { if (k.state !== 'build') return null; let best = null, low = 1; for (const g in KILO[k.by].bill) { const all = part(k, g); if (!all || g === 'people') continue; const n = (k.got[g] || 0) / all; if (n < low) { low = n; best = g; } } return best; }
function quarrel(w, my, x, k) { // who holds what it lacks, and does not sell it
  const g = lacks(k), f = k.f; if (!g || STYLE[f]?.fickle || STYLE[f]?.peace) return; const by = {}; for (const p in w.places) { const P = w.places[p]; if (!P.own || P.own === f || !STYLE[P.own] || STYLE[P.own].fickle) continue; const n = makes[g] ? (P.rock?.[makes[g]] || 0) : sum((x.ask('trade', 'left', { at: p }) || []).filter((q) => q.good === g), (q) => q.rate); if (n > 0) by[P.own] = (by[P.own] || 0) + n; }
  const L = Object.keys(by).sort((a, b) => by[b] - by[a] || (a < b ? -1 : 1)), o = L[0]; if (heads(x, f)) { const sells = L.filter((q) => ['none', 'trade', 'ally'].includes(rel(w, f, q))); say(x, k, 'lacks', { good: g, from: L, sells }); return; } if (!o || f === 'mma' || o === 'mma') return; const r = rel(w, f, o); if (r === 'trade' || r === 'ally' || r === 'none') { x.stand(f, o, 2, 'kilo'); return; } if (r === 'cold') x.stand(f, o, -6 - 10 * x.r(), 'kilo');
}
function envy(w, my, x) { for (const k of live(my)) if (ready(k) && !heads(x, k.f)) for (const f of my.fs) { if (f === k.f || f === 'mma' || k.f === 'mma' || STYLE[f].peace || STYLE[f].fickle || STYLE[k.f].fickle || f === 'spc' || (w.standing[pair(f, k.f)] || 0) >= 15) continue; x.stand(f, k.f, -4, 'kilo'); } }
function side(w, my, x) { // the Spacers Guild: who gets there first, among those who do not hate them
  if (!my.fs.includes('spc') || !home(w, 'spc')) return; const likes = heads(x, 'spc')?.likes, L = live(my).filter((k) => loud(k) && k.f !== 'asi' && rel(w, 'spc', k.f) !== 'war'), push = my.push && my.push.until > w.day ? my.push.f : null, score = (k) => (k.state === 'run' ? 6 + 2 * k.t / k.need : k.stage) + (likes?.[k.f] ?? (w.standing[pair('spc', k.f)] || 0)) / 25 + (k.f === push ? 1.5 : 0) + (k.f === my.ally ? .8 : 0), best = L.sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1))[0]?.f ?? null;
  if (best === my.ally || my.ally && holds(my, my.ally) && rel(w, 'spc', my.ally) !== 'war' && w.day - my.allied < ALLY.stay) return; const was = my.ally; my.ally = best; my.allied = w.day; x.say('kilo.ally', { b: best, was }); if (best && !heads(x, 'spc')) x.stand('spc', best, 10, 'kilo');
}
// what the Guild has too much of goes to its ally in the hold of one of its own freighters. The economy calls the empty ship home
function haul(w, my, x) {
  const k = my.ally && holds(my, my.ally), S = home(w, 'spc'), H = my.ally && home(w, my.ally); if (!k || !S || !H) return; const s = Object.keys(w.ships).find((q) => { const Q = w.ships[q]; return Q.own === 'spc' && Q.at === S && Q.state === 'fit' && Q.tags.includes('role:trader') && !Object.keys(Q.hold).length; }); if (!s) return;
  const spare = (g) => (g === 'people' ? 0 : Math.min(ALLY.load, Math.max(0, (w.places[S].store[g] || 0) - 3 * keep(x, 'spc', g)) * ALLY.share)), g = Object.keys(k.state === 'run' ? KILO[k.by].run : KILO[k.by].bill).filter((q) => (w.places[H].store[q] || 0) < (k.state === 'run' ? KILO[k.by].run[q] * 100 : part(k, q)) + 2 * keep(x, k.f, q)).sort((a, b) => spare(b) * (BASE[b] || 0) - spare(a) * (BASE[a] || 0))[0], kg = g ? spare(g) : 0; if (kg < 1 || !x.move(S, s, g, kg)) return;
  my.freight[s] = H; x.go(s, H, Math.max(1, (x.ask('war', 'hops', { from: S, to: H }) ?? 3) * HOPDAYS));
}
function rumours(w, my, x) { for (const k of live(my)) for (const f of my.fs) { if (f === k.f) continue; const S = (my.seen[f] ??= {}); if ((loud(k) || k.by === 'uic' || x.r() < (f === 'spc' ? .4 : .1)) && S[k.id] !== k.stage) { S[k.id] = k.stage; if (!loud(k)) say(x, k, 'rumour', { to: f, stage: k.stage }); } } }

// ---------- the player
const mine = (w) => w.ships[w.me.ship], at = (w, k) => !!k.hex && hexAt(w, w.me.at) === k.hex, seat = (w, f) => { const H = home(w, f); return !!H && w.me.at === H && welcome(w, H); };
const knows = (w, my, k) => loud(k) || member(w, my, k) || k.by === 'uic' || my.known[k.id] != null;
const pick = (w, my, o) => { const k = my.ks[o?.id]; return !w.me.ship ? no('You have no ship.') : !k || k.state === 'gone' || !knows(w, my, k) ? no('You do not know such a structure.') : k; };
const busy = (w, my, k, what) => (my.tries[`${what}/${k.id}`] ?? -1) > w.day;
const caught = (w, x, k, what) => { if (x.r() >= ACT[what].seen) return false; deed(w, x, k, what === 'sabotage' ? 'destroy' : 'rob', what === 'spy' ? .4 : 1); return true; };
const give = (w, my, x, k, cr) => { k.paid = round(k.paid + cr); k.owe += cr; if (k.owe >= CLAIM.word) { deed(w, x, k, 'serve', Math.min(2, k.owe / CLAIM.word * .4)); k.owe = 0; } /* many small gifts are one good word */ if (access(w, my, k)) pass(my, k); };
const ACTS = {
  bring(w, my, x, o) {
    const k = pick(w, my, o); if (k.ok === false) return k; const g = o.good, s = mine(w), R = KILO[k.by].run; if (k.state === 'done') return no('It has found what it looked for.'); if (!seat(w, k.f) && !(at(w, k) && x.rel('me', k.f) !== 'war')) return no('Go to the structure, or to its capital.'); if (!Number.isFinite(o.kg) || !(o.kg > 0)) return no('How much?');
    if (g === 'xenotech') { if (k.state !== 'run') return no('It can use this only when it thinks.'); const kg = Math.min(o.kg, s.hold.xenotech || 0, Math.max(0, HINT.most - k.hint) / HINT.xeno * 1000); if (kg < 1 || !x.use(w.me.ship, g, kg, 'kilo')) return no('It takes no more of this.'); hint(k, kg / 1000 * HINT.xeno); give(w, my, x, k, kg * 40); return { ok: true, kg }; }
    const can = k.state === 'run' ? (R[g] ? Math.max(0, R[g] * 200 - (k.pre[g] || 0)) : 0) : KILO[k.by].bill[g] && g !== 'people' ? rest(k, g) : 0, kg = Math.floor(Math.min(o.kg, s.hold[g] || 0, can)); if (can < 1) return no('It does not need this.'); if (kg < 1 || !x.use(w.me.ship, g, kg, 'kilo')) return no('You have none.'); k.pre[g] = round((k.pre[g] || 0) + kg); give(w, my, x, k, kg * BASE[g]); return { ok: true, kg };
  },
  claim(w, my, x, o) {
    const k = pick(w, my, o), h = w.me.at; if (k.ok === false) return k; if (k.state !== 'build') return no('It is built. It needs no more ground.'); if (!member(w, my, k) && ['war', 'cold'].includes(x.rel('me', k.f))) return no('They take nothing from you.'); if (!isHex(h)) return no('Fly to a moon, a wreck, or a field of rocks, ice or gas.'); const c = content(w, h).find, G = CLAIM.gives[c]; if (!G) return no('There is nothing here that they can dig.'); if (parse(h).y !== k.system) return no('This is too far away from the structure.'); if (!Object.keys(G).some((g) => rest(k, g) > 0)) return no('It does not need this.'); if (k.claims.length >= CLAIM.most) return no('They have no more miners for new ground now.');
    x.mark(h, { done: true }); k.claims.push({ at: h, kind: c, days: CLAIM.days }); give(w, my, x, k, sum(Object.entries(G), ([g, kg]) => kg * (BASE[g] || 0)) * CLAIM.share); return { ok: true, days: CLAIM.look };
  },
  invest(w, my, x, o) { const k = pick(w, my, o); if (k.ok === false) return k; if (!seat(w, k.f)) return no('They sell shares only at their capital.'); if (k.state === 'done') return no('It has found what it looked for.'); if (!Number.isFinite(o.credits) || o.credits < 1000) return no('A share costs 1,000 credits or more.'); const c = Math.floor(o.credits); if (!x.pay('me', k.f, c, 'kilo')) return no('You do not have so much.'); give(w, my, x, k, c); return { ok: true, credits: -c }; },
  guard(w, my, x, o) { const k = pick(w, my, o); if (k.ok === false) return k; if (!at(w, k)) return no('Go to the structure.'); if (x.rel('me', k.f) === 'war') return no('They do not want you here.'); my.guard = k.id; return { ok: true, days: clip(Math.floor(o.days) || 5, 1, 30) }; },
  spy(w, my, x, o) { const own = w.places[w.me.at]?.own, k = my.ks[o.id] || holds(my, o.f ?? own); if (!w.me.ship) return no('You have no ship.'); if (!(k && at(w, k)) && !(own && KILO[own] && w.me.at === home(w, own) && (!k || k.f === own) && (o.f == null || o.f === own))) return no('Go to the structure, or to a capital.'); if ((k?.f ?? own) === w.me.faction) return no('Your own people tell you this.'); const f = k?.f ?? own, key = `spy/${f}`; if ((my.tries[key] ?? -1) > w.day) return no('They still look for a spy. Wait.'); my.tries[key] = w.day + ACT.wait; const real = k && k.state !== 'gone', ok = x.r() < ACT.spy.ok, bad = caught(w, x, real ? k : { id: null, by: f, f }, 'spy'); // a failed spy never tells whether there is something
    if (ok && real) my.known[k.id] = { day: w.day, stage: k.stage, state: k.state, way: k.state === 'run' ? Math.round(quality(k, w.day) * 100) / 100 : null, lacks: lacks(k), hull: k.hp, from: 'you' }; return { ok: true, days: ACT.spy.days, learned: ok, ...(ok && { none: !real }), caught: bad }; },
  sabotage(w, my, x, o) { const k = pick(w, my, o); if (k.ok === false) return k; if (!at(w, k)) return no('Go to the structure.'); if (!live(my).includes(k)) return no('It has found what it looked for.'); if (k.rest > w.day) return no('It is under strong guard after the last attack.'); if (busy(w, my, k, 'sabotage')) return no('They look for you. Wait.'); my.tries[`sabotage/${k.id}`] = w.day + ACT.wait; const ok = x.r() < ACT.sabotage.ok, bad = caught(w, x, k, 'sabotage'); if (ok) harm(w, my, x, k, STRIKE.hull / 2, bad ? 'me' : null); return { ok: true, days: ACT.sabotage.days, done: ok, caught: bad }; },
  steal(w, my, x, o) { const k = pick(w, my, o); if (k.ok === false) return k; if (!at(w, k)) return no('Go to the structure.'); if (!k.leads.length && k.state !== 'done') return no('It has no result yet.'); if (busy(w, my, k, 'steal')) return no('They look for you. Wait.'); my.tries[`steal/${k.id}`] = w.day + ACT.wait; const ok = x.r() < ACT.steal.ok, bad = caught(w, x, k, 'steal'); if (ok) have(my, x, k); return { ok: true, days: ACT.steal.days, done: ok, caught: bad }; },
  buy(w, my, x, o) { const k = pick(w, my, o); if (k.ok === false) return k; if (!seat(w, k.f)) return no('They sell results only at their capital.'); if (!k.leads.length && k.state !== 'done') return no('It has no result yet.'); if (!['trade', 'ally', 'own'].includes(x.rel('me', k.f)) && !member(w, my, k)) return no('They sell results only to friends.'); if (access(w, my, k)) return no('You get its results already.'); const more = k.leads.filter((l) => !my.leads.some((q) => q.id === k.id && q.n === l.n)).length + (k.state === 'done' && !my.all ? 6 : 0); if (!more) return no('You have all its results.'); const c = PRICE.buy * more; if (!x.pay('me', k.f, c, 'kilo')) return no(`They want ${c.toLocaleString('en-US')} credits.`); have(my, x, k, more); return { ok: true, credits: -c }; },
  // a rival that hears the results of another one thinks faster. Each buyer takes the same results one time
  sell(w, my, x, o) { const k = pick(w, my, o); if (k.ok === false) return k; const to = w.places[w.me.at]?.own, b = to && holds(my, to), n = my.notes[k.id]; if (!to || !seat(w, to)) return no('Go to the capital of a buyer.'); if (!n) return no('You have no results of it.'); if (to === k.f || to === k.by || !b) return no('They do not need this.'); if (k.f === 'uic') return no('Everybody can read this.'); const key = `${to}/${k.id}`, more = n - (my.sold[key] || 0); if (more <= 0) return no('They have bought this already.'); let c = 0; for (let i = n - more + 1; i <= n; i++) c += PRICE.notes * .5 ** Object.keys(my.sold).filter((q) => q !== key && q.endsWith(`/${k.id}`) && my.sold[q] >= i).length; /* news gets old: each buyer of one result pays half of the one before, so all together pay less than it costs */ c = Math.floor(c); if (c < 1) return no('Everybody knows this already.'); if (!x.pay(to, 'me', c, 'kilo')) return no('They have no money for it.'); my.sold[key] = n; hint(b, HINT.sold * Math.min(4, more)); if (!heads(x, to)) x.stand('me', to, 4, 'kilo'); return { ok: true, credits: c }; },
  hijack(w, my, x, o) { const k = pick(w, my, o); if (k.ok === false) return k; if (!at(w, k)) return no('Go to the structure.'); if (!my.fs.includes('asi') || x.rel('me', 'asi') === 'war') return no('The ASI does not answer you.'); if (k.f === 'asi') return no('The ASI has it already.'); if (!live(my).includes(k) || !ready(k)) return no('The ASI wants it only when it is nearly ready.'); if (holds(my, 'asi')) return no('The ASI has one already.'); if (busy(w, my, k, 'hijack')) return no('Wait. They have changed the locks.'); if (k.rest > w.day) return no('It is under strong guard after the last attack.'); k.door = w.day + 40; if (!would(w, my, 'asi', k) || !launch(w, my, x, 'asi', k, .4)) { k.door = 0; return no('The ASI has no ships for it now.'); } my.tries[`hijack/${k.id}`] = w.day + STRIKE.rest; my.deal = { id: k.id, until: w.day + 60 }; if (x.r() < .6) deed(w, x, k, 'sell'); return { ok: true }; },
  check(w, my, x, o) { const l = my.leads.find((q) => q.state === 'new' && (o?.lead ? `${q.id}/${q.n}` === o.lead : q.at === w.me.at)); if (!w.me.ship) return no('You have no ship.'); if (!l) return no('There is no such lead.'); if (w.me.at !== l.at) return no('Go to the place that it names.'); const real = my.ks[l.id]?.leads.find((q) => q.n === l.n)?.real; l.state = real ? 'true' : 'echo'; if (real) x.say('kilo.report', { to: 'me', all: false }); return { ok: true, days: 3, found: !!real, why: real ? undefined : 'It was an echo. There is nothing here.' }; },
  urge(w, my, x, o) { if (!my.fs.includes('spc')) return no('The Spacers Guild is not here.'); if (w.me.faction !== 'spc' && x.rel('me', 'spc') !== 'ally') return no('The families do not listen to you yet.'); const k = holds(my, o.f); if (!k || !loud(k) || o.f === 'asi') return no('Nobody has seen a structure of theirs.'); my.push = { f: o.f, until: w.day + 2 * ALLY.each }; return { ok: true }; },
};
const notes = (k) => k.leads.length + (k.state === 'done' ? 6 : 0), have = (my, x, k, more = null) => { my.notes[k.id] = more == null ? notes(k) : Math.min(notes(k), (my.notes[k.id] || 0) + more); /* bought: only what was paid for can be sold again */ pass(my, k); if (k.state === 'done') whole(my, x); };
const hint = (k, share) => { const n = Math.min(share, HINT.most - k.hint); if (n <= 0) return; k.hint = round(k.hint + n); k.need = Math.max(Math.ceil(k.t) + 1, Math.round(k.need * (1 - n))); };

const work = (w, my, x, k, dt) => {
  for (const c of k.checks.filter((q) => q.due <= w.day)) { k.checks.splice(k.checks.indexOf(c), 1); say(x, k, 'lead', { real: c.real }); if (c.real) continue; k.t = round(Math.max(0, k.t - FALSE)); k.base = Math.min(k.base, k.t); news(w, my, k, 'echo'); } k.noise = round(k.noise * .85 ** (dt / STEP)); if (k.hp < 1 && k.hex && home(w, k.f) && x.use(home(w, k.f), 'plate', MENDS * dt, 'kilo')) k.hp = Math.min(1, round(k.hp + MEND * dt));
  if (k.state === 'run') think(w, my, x, k, dt); else build(w, my, x, k, dt); };
export default {
  id: 'kilo', v: 1, up: {}, after: ['war', 'trade', 'me', 'leaders'], every: 1,
  start(w, x) { const fs = [...(w.sys.war?.fs || [])]; const my = { fs, n: 0, ks: {}, next: Object.fromEntries(fs.filter((f) => KILO[f]).map((f) => [f, w.day + 30 + Math.floor(330 * x.r(`start/${f}`))])), seen: {}, people: 0, ally: null, allied: 0, push: null, strikes: [], found: [], log: [], known: {}, leads: [], notes: {}, sold: {}, tries: {}, guard: null, deal: null, all: false, freight: {} }, x0 = w.day === 0 && w.options?.kilo; if (x0) for (const f of fs) if (x0[f] && KILO[f] && home(w, f)) begin(w, my, x, f); return my; },
  step(w, my, x) {
    strikes(w, my, x); if (my.guard && (!my.ks[my.guard]?.hex || !w.me.ship || w.me.at !== my.ks[my.guard].hex)) my.guard = null;
    const y = parse(hexAt(w, w.me.at) ?? `${Object.keys(w.systems)[0]}.o:0,0`).y; for (const k of live(my)) { const dt = w.day - k.last; if (dt >= (k.system === y ? STEP : FAR)) { k.last = w.day; work(w, my, x, k, dt); } }
    if (w.day % STEP === 0) { for (const f of my.fs) if (KILO[f] && my.next[f] != null && my.next[f] <= w.day && home(w, f) && !holds(my, f) && !my.found.some((q) => q.f === f) && !Object.values(my.ks).some((k) => k.by === f && k.f === f && k.state !== 'gone')) begin(w, my, x, f); haul(w, my, x); }
    if (w.day % 15 === 0) for (const f of my.fs) { const D = heads(x, f), L = live(my).filter((k) => would(w, my, f, k) && !(D?.spare || []).includes(k.f)).sort((a, b) => (b.f === D?.aim) - (a.f === D?.aim) || ready(b) - ready(a) || b.t / b.need - a.t / a.need || (a.id < b.id ? -1 : 1)); if (L.length && x.r() < (EAGER[aim(L[0], f)])) launch(w, my, x, f, L[0]); }
    if (w.day % 30 === 0) { rumours(w, my, x); for (const k of live(my)) quarrel(w, my, x, k); envy(w, my, x); for (const k of live(my)) if (access(w, my, k)) pass(my, k); for (const q of my.found) if (access(w, my, my.ks[q.id])) whole(my, x); for (const t in my.tries) if (my.tries[t] <= w.day) delete my.tries[t]; } if (w.day % ALLY.each === 0) side(w, my, x);
  },
  on: {
    // noise and splinters: a raid or a fight in the field of a structure. The Reach takes people
    raid(w, my, x, e) { const P = w.places[e.place]; if (e.by === 'mma') my.people = round(my.people + TAKES[0] + Math.floor((TAKES[1] - TAKES[0]) * x.r())); for (const k of live(my)) if (k.hex && P && fieldOf(P.hex) === fieldOf(k.hex)) { k.noise = round(Math.min(1.5, k.noise + .3)); if (k.raid <= w.day && k.f === e.own && k.hp > RAIDED.floor) { k.raid = w.day + RAIDED.rest; k.hp = round(k.hp - RAIDED.hull); } } },
    'fight.end'(w, my, x, e) { const h = hexAt(w, e.place); if (h) for (const k of live(my)) if (k.hex && fieldOf(k.hex) === fieldOf(h)) k.noise = round(Math.min(1.5, k.noise + .3)); if (e.won == null) return; const own = w.ships[e.sides[e.won]?.[0]]?.own; if (own === 'mma' || own === 'me' && w.me.faction === 'mma') my.people += sum(e.lost.filter((s) => e.sides[1 - e.won].includes(s) && !['cng', 'asi', 'xft'].includes(HULLS[w.ships[s]?.hull]?.fleet)), (s) => 60 * 3 ** (HULLS[w.ships[s]?.hull]?.cls ?? 0)); },
    'place.taken'(w, my, x, e) { fallen(w, my, x, e); },
    arrive(w, my, x, e) { const H = my.freight[e.ship]; if (!H) return; delete my.freight[e.ship]; const S = w.ships[e.ship]; if (e.at === H && w.places[H].own && S?.own === 'spc') for (const g of Object.keys(S.hold)) x.move(e.ship, H, g, S.hold[g]); },
    'ship.lost'(w, my, x, e) { delete my.freight[e.ship]; }, 'ship.taken'(w, my, x, e) { delete my.freight[e.ship]; },
    'kilo.taken'(w, my, x, e) { if (e.holder === 'asi' && my.deal?.id === e.id && my.deal.until >= w.day) { x.pay('asi', 'me', Math.min(PRICE.hijack, w.money.asi || 0), 'kilo'); if (!heads(x, 'asi')) x.stand('me', 'asi', 15, 'kilo'); have(my, x, my.ks[e.id]); my.deal = null; } },
    dock(w, my, x, e) { const f = w.places[e.at]?.own; if (e.ship !== w.me.ship || !f || !welcome(w, e.at)) return; for (const k of live(my)) if (!loud(k) && my.known[k.id] == null && my.seen[f]?.[k.id] && x.r() < .3) { my.known[k.id] = { day: w.day, stage: my.seen[f][k.id], state: 'build', way: null, lacks: null, hull: null, from: f }; news(w, my, k, 'rumour'); } },
    'xeno.strike'(w, my, x, e) { const h = e.hex || (e.place && w.places[e.place]?.hex); if (!h) return; const fld = fieldOf(h); for (const k of live(my)) if (k.state === 'run' && k.hex && fieldOf(k.hex) === fld) harm(w, my, x, k, STRIKE.hull * .35, 'xft'); },
  },
  acts: Object.fromEntries(Object.entries(ACTS).map(([n, f]) => [n, (w, my, x, o) => (w.sys.me?.meet ? FIRST : f(w, my, x, o || {}))])),
  asks: {
    state: (w, my, { f }) => { const k = Object.values(my?.ks || {}).filter((q) => q.by === f && q.state !== 'gone').at(-1); if (!k || !knows(w, my, k)) return null; const open = loud(k) || member(w, my, k) || k.by === 'uic'; return { stage: open ? k.stage : my.known[k.id].stage, runs: open && k.state === 'run', fallen: open && k.falls > 0, holder: k.f, ally: !!my.ally && loud(k) && my.ally === k.f, found: k.state === 'done' }; },
    of: (w, my, { f }) => { const k = my.ks && (holds(my, f) || Object.values(my.ks).find((q) => q.f === f && q.state === 'done')); return k ? { id: k.id, by: k.by, f: k.f, state: k.state, stage: k.stage, hull: k.hp, hex: k.hex, way: k.state === 'done' ? 1 : round(k.t / k.need) } : null; },
    wants: (w, my, { f }) => { const k = holds(my, f); return k ? Object.fromEntries((k.state === 'run' ? Object.entries(KILO[k.by].run).map(([g, n]) => [g, n * STEP]) : Object.keys(KILO[k.by].bill).map((g) => [g, Math.max(0, part(k, g) - (k.got[g] || 0) - (k.pre[g] || 0))])).filter(([g, n]) => n > 0 && g !== 'people')) : null; },
    words: (w, my, { f, what }) => WORDS[f]?.[what] ?? null, ally: (w, my) => my.ally, found: (w, my) => my.found.map((q) => ({ ...q })), aims: (w, my, { f }) => live(my).filter((k) => would(w, my, f, k)).map((k) => ({ id: k.id, at: k.hex, aim: aim(k, f) })),
    running: (w, my) => live(my).filter((k) => k.state === 'run').map((k) => ({ id: k.id, f: k.f, hex: k.hex, place: home(w, k.f) })),
  },
  // only what the player may know: no need of the good days, no truth of a lead, no secret stage
  view(w, my) {
    const o = Object.values(my.ks).filter((k) => k.state !== 'gone' && knows(w, my, k)).map((k) => { const in_ = member(w, my, k) || voice(k) || k.by === 'uic', K = my.known[k.id], open = in_ || loud(k), more = k.leads.filter((l) => !my.leads.some((q) => q.id === k.id && q.n === l.n)).length + (k.state === 'done' && !my.all ? 6 : 0); return { id: k.id, by: k.by, f: k.f, name: name(k), kind: KILO[k.by].kind, stage: open ? k.stage : K?.stage ?? null, word: STAGES[(open ? k.stage : K?.stage ?? 1) - 1], state: open ? k.state : 'build', at: open ? k.hex : null, hull: open ? (k.hp > .85 ? 'whole' : k.hp > .5 ? 'hurt' : 'broken') : null, lacks: in_ ? lacks(k) : K?.lacks ?? null, good: in_ && k.state === 'run' ? Math.round(quality(k, w.day) * 100) / 100 : K?.way ?? null, fed: in_ ? k.fed : null, claims: in_ ? k.claims.map((c) => ({ at: c.at, days: c.days })) : [], share: round(k.paid / worth(k)), buyCost: more > 0 && (k.leads.length || k.state === 'done') ? PRICE.buy * more : null, seen: K ? { day: K.day, from: K.from } : null }; }), ids = new Set(o.map((k) => k.id));
    return { structures: o, leads: my.leads.map((l) => ({ lead: `${l.id}/${l.n}`, id: l.id, at: l.at, sure: l.sure, day: l.day, state: l.state })), ally: my.ally && ids.has(holds(my, my.ally)?.id) ? my.ally : null, found: my.found.map((q) => ({ f: q.f, day: q.day })), guard: my.guard, notes: Object.keys(my.notes), news: my.log.filter((n) => ids.has(n.id) && !(n.secret && !member(w, my, my.ks[n.id]) && my.ks[n.id].by !== 'uic' && n.what !== 'rumour') && !(['lead', 'echo'].includes(n.what) && !access(w, my, my.ks[n.id]))).slice(-20).map(({ day, id, f, what }) => ({ day, id, f, what, text: WORDS[f]?.[{ taken: 'lost', fall: 'hit' }[what] ?? what] ?? null })) };
  },
};
