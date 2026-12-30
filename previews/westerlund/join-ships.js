// The ships of the world with their names and deeds, and the news of them at the docks. The system `log`. Rules: ships-log.js (the register), news-age.js (how old news is), ship-names.js. Tests: ships-log.test.mjs
// On a day it only listens: no dice, no event, nothing shared changes, so the world is the same with it and without it. The orders of the player pay credits, and fight() gives each ship of a fight its name and its true marks.
//   my: { L: the register, at: { place: { faction: day } }: whose files lie at a dock, out: { ship: day }: what a ship of a faction carries, know: { faction: { h: day of the files, d: the day you got them, from } }, way: { 'a|b': [days, gates] | 0 }, links, rob: { ship: loads it had taken } }
//   acts (ORDERS): get { about, from }: your own people tell you, free. buy { about, from }: for credits. swap { about, from }: for newer news that you hold about somebody else. from: 'dock', or a ship that lies here
//   view: { offers: [{ how, about, from, who, day, age, price, gives }], files: { faction: { day, age, from } }, ships: [{ id, name, by, sort, f, dead, deeds: [{ day, text }], last }], marks: [{ id, name, f, at, day, age, fade, sort }] }. Only what the player has heard or seen
//   asks: page { ship }: one of view().ships, or null · age { at, f }: days, or null: nobody ever brought it
// When does a home learn a deed? The report of game-war.js says it (its mail of that day). Ships that belong to no fleet tell it at home after their way. Who has no home, or sends no report, tells nobody
import { HULLS, STYLE } from './intel-data.js';
import { rel } from './game-core.js';
import { way } from './game-map.js';
import { welcome, FIRST } from './game-me.js';
import { hexAt } from './game-hex.js';
import { named, token, said, called, given, styleOf, sort, whose } from './ship-names.js';
import { fresh, rec, alive, add, note, hear, news, look, prune, known, byname, line, LOG } from './ships-log.js';
import { ROAD, GUILD, bring, freight, guild, due, price, fade } from './news-age.js';
const the = (f) => { const n = whose(f); return /^(The |Perdition)/.test(n) ? n : `the ${n}`; }, no = (why) => ({ ok: false, why }), home = (w, f) => { const H = w.sys.war?.home?.[f]; return H && w.places[H]?.own === f ? H : null; }; // a government in the house of a friend sends no news
const SHOW = 40, NOSALE = new Set(['mma', 'xft', 'pir', 'me', 'free']); // SHOW: ships on the page. NOSALE: with them nobody talks about news
const GROUP = 3; // so many ships and more: who comes home alone has survived something

// ---------- the roads. The way of a freighter of f, kept in the save because the map gives another answer when the player has other friends. Days, or null: an enemy holds a gate, or stands at one end
const LIGHT = Object.fromEntries(Object.keys(STYLE).map((f) => [f, Object.keys(HULLS).filter((h) => HULLS[h].fleet === f && HULLS[h].cls === 1).sort()[0]]));
const span = (w, my, f, a, b) => { if (a === b) return [0, []]; const k = `${a}|${b}`; if (my.way[k] !== undefined) return my.way[k]; const q = hexAt(w, a) === hexAt(w, b) ? { days: 0 } : way(w, { hull: LIGHT[f], at: a, wear: 0, hold: {}, state: 'fit' }, b), v = q.no ? 0 : [q.days, (q.gates || []).map(([g, h]) => h)]; if (w.places[a] && w.places[b]) my.way[k] = v; return v; };
const foes = (w, x, f, p) => { const s = x.ask('war', 'siege', { at: p }); return !!s && rel(w, f, s.by) === 'war' || (x.ask('war', 'fleets', { at: p }) || []).some((m) => m.f === 'xft' || rel(w, m.f, f) === 'war'); };
export function road(w, my, x, f, a, b, ends = true) { const q = span(w, my, f, a, b); if (!q || q[1].some((g) => rel(w, f, w.places[g]?.own) === 'war') || ends && (foes(w, x, f, a) || foes(w, x, f, b))) return null; return q[0]; }

// ---------- who learns it, and when
const lies = (w, my, p, f) => (home(w, f) === p ? w.day : my.at[p]?.[f] ?? null); // the day of the files of f at this dock
// alive: somebody of them flies home
function learns(w, my, x, f, place, alive) { if (f === 'me') return w.day; const H = home(w, f); if (!H) return null; if (H === place) return w.day; const l = (w.sys.war.mail || []).filter((q) => q.to === f && q.from === place && q.d === w.day); if (l.length) return Math.min(...l.map((q) => q.due)); if (!alive) return null; const n = road(w, my, x, f, place, H, false); return n == null ? null : w.day + n; }
// on which side a ship was: other systems may have given it away since (a deserter after a lost fight)
const flag = (w, my, s, taken = []) => { const S = w.ships[s]; if (my.L.ships[s]) return my.L.ships[s].f; if (!S) return null; if (taken.includes(s)) return S.was || S.own; if (S.was && S.own !== S.was && Object.values(w.sys.war?.fleets || {}).some((m) => m.f === S.was && m.ships.includes(s))) return S.was; return S.own; };
const WORK = ['job:great', 'role:trader', 'role:salvage'];
// what the page needs of the ship itself, written one time
const keep = (w, R, S) => { if (R.j != null || !S) return R; R.j = WORK.find((t) => S.tags?.includes(t)) || ''; if (given(S)) R.n = given(S); if (R.f === 'me') R.p = styleOf(w, S, 'me'); return R; };
const READ = new WeakSet();
const enter = (w, my, s, f) => keep(w, rec(my.L, s, { f, h: w.ships[s]?.hull ?? null }), w.ships[s]);
const mine = (w) => w.ships[w.me.ship];
const as = (S) => ({ wear: Math.round((S?.wear || 0) * 100) / 100, crew: S?.crew || 0 }); // how it looks today, for the hexagon of a later meeting
function met(w, my, s) { const S = w.ships[s]; if (!S || S.own === 'me') return; const R = enter(w, my, s, S.own); R.m = 1; if (S.at != null) look(my.L, s, w.day, S.at, as(S)); }
// the ships of the register that lie where the player is
function watch(w, my) { const at = mine(w)?.at; if (at == null) return; for (const id in my.L.ships) { const S = w.ships[id]; if (S && S.at === at && S.own !== 'me' && S.state !== 'wreck' && (w.places[at] || S.own !== 'pir')) { if (my.L.ships[id].f === S.own) look(my.L, id, w.day, at, as(S)); } } }
const steady = (w) => { const r = new Set((w.sys.rivals?.list || []).map((q) => q.ship)); return (id, R) => !!R.m || r.has(id) || HULLS[R.h]?.cls === 3 || R.f === 'me'; };

function battle(w, my, x, e) {
  if (!Array.isArray(e.sides) || e.sides.length !== 2) return; const L = my.L, lost = (e.lost || []).filter((s) => my.L.ships[s]?.d == null), gone = new Set(e.lost || []), taken = e.taken || [], fled = e.fled || [], out = e.absent || [], F = e.sides.map((l) => l.map((s) => flag(w, my, s, taken))), T = {}; e.sides.forEach((l, k) => l.forEach((s, i) => { if (F[k][i]) T[s] = token(w, s, F[k][i]); }));
  const day = w.day, place = e.place, when = {}, tells = (f, k) => (when[`${f}|${k}`] ??= [learns(w, my, x, f, place, e.sides[k].some((s, i) => F[k][i] === f && !gone.has(s) && !taken.includes(s)))])[0], told = e.mine ? 1 : 0;
  const put = (s, k, what, other) => { const i = e.sides[k].indexOf(s), f = F[k][i]; if (!f || !w.ships[s]) return; const R = enter(w, my, s, f), by = f === 'pir' ? F[1 - k].find((q) => q && q !== 'pir') : f, h = by ? tells(by, f === 'pir' ? 1 - k : k) : null; add(L, s, [day, place, what, other, h, told || f === 'me' ? 1 : 0]) /* the ships of the player tell it at once */; if (e.mine) R.m = 1; };
  // who broke whom: the page says it. A fight that nobody saw shares the wrecks out among the ships that won, one after the other, as clash() of game-war.js counts them
  const win = e.won == null ? [] : e.sides[e.won].filter((s) => w.ships[s] && !gone.has(s)), kill = (s) => { const k = e.sides[0].includes(s) ? 0 : 1; if (e.mine) return e.killedBy?.[s] || e.sides[1 - k][0]; const l = e.lost || [], pool = win.length ? win : e.sides[1 - k]; return k === e.won ? null : pool[l.indexOf(s) % pool.length]; }, busy = new Set();
  for (const s of lost) { const k = e.sides[0].includes(s) ? 0 : e.sides[1].includes(s) ? 1 : -1; if (k < 0) continue; const by = kill(s); if (by && w.ships[by]) { put(by, 1 - k, 'beat', T[s] ?? null); busy.add(by); } put(s, k, 'lost', by ? T[by] ?? null : null); if (L.ships[s]) L.ships[s].d = day; }
  e.sides.forEach((l, k) => { const left = l.filter((s) => !gone.has(s) && !taken.includes(s) && !out.includes(s)), lead = T[e.sides[1 - k].find((s) => T[s])] ?? null; if (l.length >= GROUP && left.length === 1) { put(left[0], k, 'alone', lead); return; } for (const s of left) if (fled.includes(s) && !busy.has(s)) put(s, k, 'fled', lead); if (e.won === k && w.places[place]?.own && left.length) { const s = left.find((q) => !busy.has(q) && F[k][l.indexOf(q)] === w.places[place].own); if (s) put(s, k, 'held', F[1 - k][0] ? `@${F[1 - k][0]}` : null); } });
  // each side has seen the other one
  e.sides.forEach((l, k) => l.forEach((s) => { if (!L.ships[s]) return; if (e.mine) { if (F[k][l.indexOf(s)] !== 'me') look(L, s, day, place, as(w.ships[s])); return; } for (const f of new Set(F[1 - k])) if (f && STYLE[f] && f !== 'xft') { const h = tells(f, 1 - k); if (h != null) note(L, s, f, day, place, h, as(w.ships[s])); } }));
}

// ---------- what a dock offers
const guests = (w, at) => { const o = {}; for (const id in w.ships) { const S = w.ships[id]; if (S.at === at && S.state === 'fit' && STYLE[S.own] && !NOSALE.has(S.own)) (o[S.own] ??= []).push(id); } return o; };
export function offers(w, my, x) {
  const s = mine(w), at = s?.at, P = at && w.places[at]; if (!P?.own || w.sys.me?.meet || w.fight) return []; const me = w.me.faction, G = guests(w, at), out = [], has = (f) => my.know[f]?.h ?? null, more = (f, day, ship) => (day != null && day > (has(f) ?? -1)) || news(my.L, f, day ?? -1, ship ? [ship] : G[f] || []);
  const one = (how, about, from, who, day, extra = {}) => out.push({ how, about, from, who, day, age: day == null ? null : w.day - day, price: 0, ...extra }), own = P.own === me || P.own === 'me', free = P.own === 'free', dock = own || welcome(w, at), gain = (f, day) => (has(f) == null ? null : day - has(f));
  if (dock) for (const f of Object.keys(STYLE)) { if (NOSALE.has(f) && f !== 'mma') continue; const day = lies(w, my, at, f); if (day == null || !more(f, day)) continue; if (own || f === me) { one('get', f, 'dock', P.own, day); continue; } const cr = price({ gain: gain(f, day), age: w.day - day, rel: rel(w, 'me', P.own), own: f === P.own, free }); if (cr != null) one('buy', f, 'dock', P.own, day, { price: cr }); }
  // ships of other factions that lie here, and of the own one. They speak only of their own people
  for (const g in G) { const l = G[g].filter((k) => my.out[k] != null || home(w, g) === at).sort((a, b) => (my.out[b] ?? w.day) - (my.out[a] ?? w.day) || (a < b ? -1 : 1)), k = l[0]; if (!k) continue; const day = home(w, g) === at ? w.day : my.out[k], r = rel(w, 'me', g); if (g === P.own && !(day > (lies(w, my, at, g) ?? -1)) || !more(g, day, k)) continue; if (g === me) { one('get', g, k, g, day); continue; } const cr = price({ gain: gain(g, day), age: w.day - day, rel: r, own: true }); if (cr == null) continue; if (!out.some((q) => q.how === 'buy' && q.about === g && q.day >= day)) one('buy', g, k, g, day, { price: cr }); const give = gives(w, my, at, g); if (give) one('swap', g, k, g, day, { gives: give }); }
  if (dock && !own && P.own !== 'free' && !NOSALE.has(P.own)) { const day = lies(w, my, at, P.own), give = gives(w, my, at, P.own); if (day != null && give && more(P.own, day) && price({ age: 0, rel: rel(w, 'me', P.own) }) != null) one('swap', P.own, 'dock', P.own, day, { gives: give }); }
  return out;
}
// what the player can tell in return: files that are newer than those of this dock, the newest first. Never those of the own people
function gives(w, my, at, g) { let best = null, n = 0; for (const f in my.know) { if (f === w.me.faction || f === g) continue; const d = my.know[f].h - (lies(w, my, at, f) ?? -1); if (d > n) { n = d; best = f; } } return best; }
function deal(w, my, x, how, { about, from = 'dock' } = {}) {
  if (w.sys.me?.meet) return FIRST; const q = offers(w, my, x).find((o) => o.how === how && o.about === about && o.from === from); if (!q) return no('Nobody here has such news for you.'); const at = mine(w).at, to = w.places[at].own, seller = from === 'dock' ? to : q.who;
  if (q.price && !x.pay('me', seller, q.price, 'news')) return no(`They want ${q.price} credits. You do not have that much.`); if (q.gives) bring(my.at, at, q.gives, my.know[q.gives].h);
  const here = from === 'dock' ? guests(w, at)[about] || [] : [from], n = hear(my.L, about, q.day ?? -1, here), K = my.know[about]; if (q.day != null && !(K?.h >= q.day)) my.know[about] = { h: q.day, d: w.day, from: from === 'dock' ? w.places[at].name : named(w, from) };
  const old = q.age == null ? '' : q.age < 1 ? ' It is from today.' : q.age === 1 ? ' It is 1 day old.' : ` It is ${q.age} days old.`; return { ok: true, ...(q.price && { credits: -q.price }), n, said: `You have the news of ${the(about)}.${old}${n ? '' : ' It says nothing new about the ships that you follow.'}` };
}
export const ORDERS = Object.fromEntries(['get', 'buy', 'swap'].map((how) => [how, (w, my, x, o) => deal(w, my, x, how, o)]));

// ---------- what the player may know
const words = (w) => ({ place: (p) => w.places[p]?.name || 'a point in open space', ship: (t) => said(w, t), who: whose });
function page(w, my, id) {
  const R = my.L.ships[id], K = known(R); if (!K) return null; const S = R.j == null ? w.ships[id] : null /* a register of an older save, on its first day */, at = K.last, g = K.f === 'me' ? R.p ?? (S ? styleOf(w, S, 'me') : w.me.faction) : K.f, sov = HULLS[R.h]?.cls === 3 && HULLS[R.h].fleet === g, say = words(w); // the ship itself can have another owner now, or be gone, and the player does not know
  return { id, name: R.n || (S && given(S)) || called(w.seed, id, g, sov), by: byname(id, K.by), sort: sort({ hull: R.h, tags: S ? S.tags : [R.j] }), f: K.f, dead: K.dead, met: !!R.m, deeds: K.deeds.map((d) => ({ day: d[0], what: d[2], text: line(d, w.day, say) })).reverse(), last: at && { at: at[1], place: say.place(at[1]), day: at[0], age: w.day - at[0] } };
}
const count = (w) => Object.values(w.places).filter((p) => p.link).length;

export default {
  id: 'log', v: 1, up: {}, after: ['war', 'me', 'pirates', 'rivals', 'yard'], every: 1,
  // a new game, or an old save that has no register: today all docks know what their own home knows
  start(w) { const my = { L: fresh(), at: {}, out: {}, know: { [w.me.faction]: { h: w.day, d: w.day, from: 'home' } }, way: {}, links: count(w), rob: {} }; for (const p in w.places) if (STYLE[w.places[p].own]) bring(my.at, p, w.places[p].own, w.day); for (const s in w.ships) if (w.ships[s].robbed) my.rob[s] = w.ships[s].robbed; return my; },
  step(w, my, x) {
    if (w.day % 5 === 0) { const n = count(w); if (n !== my.links) { my.links = n; my.way = {}; } } // a new way between stars
    for (const p in w.places) {
      const own = w.places[p].own; if (own !== 'free' && !STYLE[own]) continue;
      if (own !== 'free' && due(p, w.day, ROAD.each)) { const H = home(w, own); if (H && H !== p) freight(my.at, p, own, w.day, road(w, my, x, own, H, p)); }
      if ((own === 'free' || own === 'spc') && due(p, w.day, GUILD.each) && home(w, 'spc')) for (const f of w.sys.war.fs) { const h = f === own ? null : home(w, f); if (h && rel(w, 'spc', f) !== 'war') guild(my.at, p, f, w.day, road(w, my, x, 'spc', h, p)); }
    }
    if (!READ.has(my)) { READ.add(my); for (const s in my.L.ships) keep(w, my.L.ships[s], w.ships[s]); } // for a register of an older save: one time after it is read, because enter() keeps each new ship
    // what the eyes of the factions saw today and yesterday (the staffs of game-war.js)
    const W = w.sys.war; if (w.day % 2 === 0) for (const f in W?.K || {}) if (home(w, f)) for (const [id, q] of W.K[f].fleets) if (q.site != null && w.day - q.d < 2 && W.fleets[id]?.at === q.site) for (const s of W.fleets[id].ships) if (my.L.ships[s] && my.L.ships[s].d == null) note(my.L, s, f, q.d, q.site, w.day, as(w.ships[s]));
    // a load that pirates took: join-pirates.js counts it on the ship of the leader and says nothing more
    for (const g of w.sys.pirates?.P?.groups || []) for (const { id: s } of g.ships) { const S = w.ships[s]; if (!S || !(S.robbed > (my.rob[s] || 0))) continue; my.rob[s] = S.robbed; const at = S.at ?? S.from, prey = STYLE[g.did?.f] ? g.did.f : w.places[at]?.own, who = STYLE[prey] ? prey : null; enter(w, my, s, S.own); add(my.L, s, [w.day, at, 'robbed', who && `@${who}`, who ? learns(w, my, x, who, at, true) : null, 0]); }
    if (Object.keys(my.L.ships).length > LOG.ships || w.day % 10 === 0) prune(my.L, w.day, steady(w)); if (w.day % 10 === 0) { for (const s in my.out) if (!w.ships[s] || w.ships[s].state === 'wreck') delete my.out[s]; for (const s in my.rob) if (!w.ships[s]) delete my.rob[s]; }
  },
  on: {
    leave(w, my, x, e) { const S = w.ships[e.ship]; if (!S || !STYLE[S.own]) return; const day = lies(w, my, e.at, S.own); if (day != null && !(my.out[e.ship] >= day)) my.out[e.ship] = day; },
    arrive(w, my, x, e) {
      const S = w.ships[e.ship], P = w.places[e.at]; if (!S) return; if (e.ship === w.me.ship) { watch(w, my); const f = w.me.faction; if (P?.own === f && my.know[f]) bring(my.at, e.at, f, my.know[f].h); return; } if (!P) return;
      if (STYLE[S.own] && P.own) { if (my.out[e.ship] != null && S.tags.includes('role:trader')) bring(my.at, e.at, S.own, my.out[e.ship]); /* a freighter brings the files to the dock. A warship keeps them on board: it tells who asks it */ const day = lies(w, my, e.at, S.own); if (day != null && !(my.out[e.ship] >= day)) my.out[e.ship] = day; }
      const by = P.own === 'free' ? 'spc' : P.own; if (my.L.ships[e.ship] && STYLE[by] && S.own !== 'me') { const H = home(w, by), n = H && road(w, my, x, by, e.at, H, false); if (n != null && H) note(my.L, e.ship, by, w.day, e.at, w.day + n, as(S)); }
    },
    meet(w, my, x, e) { met(w, my, e.ship); },
    'fight.end'(w, my, x, e) { battle(w, my, x, e); },
    'met.deed'(w, my, x, e) { if (e.what !== 'robbed' || !w.ships[e.ship] || !mine(w)) return; const s = w.me.ship; met(w, my, e.ship); enter(w, my, s, 'me'); add(my.L, s, [w.day, w.ships[s].at ?? e.at, 'robbed', token(w, e.ship), w.day, 1]); my.rob[s] = w.ships[s].robbed || 0; },
    'ship.taken'(w, my, x, e) { const S = w.ships[e.ship]; if (!S || !e.was) return; const at = S.at ?? S.from, R = enter(w, my, e.ship, e.was), was = e.was; R.f = was; add(my.L, e.ship, [w.day, at, 'owner', `@${e.own}`, was === 'pir' ? null : learns(w, my, x, was, at, true), was === 'me' || e.own === 'me' ? 1 : 0, was]); R.f = e.own; if (e.own === 'me') R.p = styleOf(w, S, 'me'); if (S.state !== 'wreck') alive(R); delete my.out[e.ship]; },
    'salvage.fixed'(w, my, x, e) { const R = my.L.ships[e.ship]; if (R && w.ships[e.ship]?.state !== 'wreck') alive(R); },
    'ship.lost'(w, my, x, e) { delete my.out[e.ship]; const R = my.L.ships[e.ship]; if (!R || R.d != null || e.why === 'a fight') return; /* the end of the fight tells more */ add(my.L, e.ship, [w.day, e.at, 'lost', e.by ? `@${e.by}` : null, R.f === 'pir' || !e.pods ? (home(w, R.f) === e.at ? w.day : null) : learns(w, my, x, R.f, e.at, true), R.f === 'me' ? 1 : 0]); R.d = w.day; },
    'place.taken'(w, my, x, e) { took(w, my, x, e); }, 'place.made'(w, my, x, e) { took(w, my, x, e); }, 'place.lost'(w, my, x, e) { delete my.at[e.place]; },
  },
  // each ship goes into the fight with its name and its true marks: the paint of show-field.js reads them
  fight(w, my, x, setup) { for (const q of [...setup.sides.flat(), ...(setup.late || [])]) { const S = w.ships[q.id]; if (S && q.ship) q.ship = { ...q.ship, name: named(w, q.id), kills: S.kills || 0, robbed: S.robbed || 0 }; } },
  asks: { page: (w, my, { ship }) => (my.L.ships[ship] ? page(w, my, ship) : null), age: (w, my, { at, f }) => { const d = lies(w, my, at, f); return d == null ? null : w.day - d; } },
  view(w, my, x) {
    const all = Object.keys(my.L.ships).map((id) => page(w, my, id)).filter(Boolean), when = (q) => Math.max(q.deeds[0]?.day ?? -1, q.last?.day ?? -1), ships = all.sort((a, b) => b.met - a.met || when(b) - when(a) || (a.id < b.id ? -1 : 1));
    return { offers: offers(w, my, x), files: Object.fromEntries(Object.entries(my.know).map(([f, q]) => [f, { day: q.h, age: w.day - q.h, from: q.from }])), ships: ships.slice(0, SHOW), marks: ships.filter((q) => q.last && !q.dead && q.f !== 'me' && fade(q.last.age) > 0).map((q) => ({ id: q.id, name: q.name, by: q.by, f: q.f, sort: q.sort, ...q.last, fade: fade(q.last.age) })) };
  },
};
// a place has new people. The old files are gone. Who came there brought what home knew when they left. The ships of the fleet that is there today took it
function took(w, my, x, e) {
  delete my.at[e.place]; const f = e.own; if (!STYLE[f]) return; const H = home(w, f), n = H && road(w, my, x, f, H, e.place, false); if (n != null && H) bring(my.at, e.place, f, Math.max(0, w.day - n)); if (!e.was || e.was === f) return;
  for (const m of x.ask('war', 'fleets', { at: e.place }) || []) if (m.f === f) for (const s of m.ships) if (w.ships[s]?.at === e.place && w.ships[s].own === f) { enter(w, my, s, f); add(my.L, s, [w.day, e.place, 'took', `@${e.was}`, learns(w, my, x, f, e.place, true), 0]); }
}
