// Signs of life: what the player can hear of the war, of pirates and of people near them, and what they can do about each. Pure. Its ears and its question are in game-life.js. Plan: docs/tasks/westerlund-life.md
// Nothing is made here. A sign is an event that happened (the book: life.signs), or a ship that flies now (read from the world when the player looks)
//   note(w, my, k, at, more)     writes an event in the book. k: a word of SIGN. No dice
//   signs(w, my, hex, at)        what the player can know at this hex, the most urgent first: { id, k, hex, place, day, says, far, foe, src }. at: the port where the ship lies, or null
//   offer(w, my, s, hex)      the question about one sign: at most three choices, the last one is always to leave it
// A choice uses only the words that the page has a button for (asked() in game-panels.js): aside (Look at it), wait (Watch it), call (Call them), on (Fly on)
// Every number is a sample
import { rel } from './game-core.js';
import { hexAt, fieldOf, apart, centre, parse, EDGE } from './game-hex.js';
import { cls, way } from './game-map.js';
import { welcome } from './game-me.js';
import { NAMES, HOPDAYS } from './intel-data.js';
import { NAMES as GOODS } from './eco-data.js';
// urge: what comes first. keep: days in the book. ask: it can become a question at a dock. news: what listening gives (a word of NEWS.base in leaders-data.js)
export const SIGN = {
  raid: { urge: 5, keep: 4, ask: true, news: 'fleet' }, fleet: { urge: 8 }, seen: { urge: 2.5 }, foe: { urge: 7, ask: true }, call: { urge: 6, ask: true }, battle: { urge: 5, keep: 14, ask: true, news: 'fleet' }, pirates: { urge: 5, keep: 10, ask: true, news: 'fleet' }, xeno: { urge: 5, keep: 8, ask: true, news: 'xeno' },
  wrecks: { urge: 4, ask: true }, fall: { urge: 4, keep: 12, ask: true, news: 'fleet' }, hurt: { urge: 3, keep: 8, ask: true, news: 'fleet' }, rival: { urge: 3 }, convoy: { urge: 2 },
};
export const HEAR = { most: 24, slow: 2, late: 4, cold: 6, port: 9, staff: 8, burnt: .3, soon: 5, gap: 7, fight: 20, again: 45, size: .1 }; // most: entries in the book. slow, late: days of delay for each width of a system, and at most. cold: days until a fight is only its wrecks. port: hexes that a port sees. staff: days that its knowledge of a fleet is good for. burnt: wear that everybody sees. soon: days. gap: days between two questions at docks. fight: after so many days without the offer of a fight, one does not wait for the gap. again: days until one sign asks again. size: of a piece of news
const SIZE = ['a small ship', 'a ship of middle size', 'a large ship', 'a very large ship'], who = (f) => (f === 'pir' ? 'pirates' : f === 'free' ? 'a free port' : !NAMES[f] ? 'people without a flag' : ['mma', 'cng'].includes(f) ? NAMES[f] : f === 'xft' ? 'the Xenoforms' : `the ${NAMES[f]}`), up = (t) => t[0].toUpperCase() + t.slice(1), many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, ago = (n) => (n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);
const FLAT = { battle: 1, pirates: 1, raid: 1, xeno: 1, fall: 1 }; // seen or told in the whole star system. The others only in the same port
export const lag = (w, a, b) => { if (fieldOf(a) === fieldOf(b)) return 0; const p = centre(w, a), q = centre(w, b); return Math.min(HEAR.late, 1 + Math.floor(Math.hypot(p[0] - q[0], p[2] - q[2]) / EDGE * HEAR.slow)); };
const nameAt = (w, hex, at) => { if (w.places[at] && !w.places[at].tags.includes('state:hidden')) return w.places[at].name; let best = null, low = Infinity; for (const p in w.places) { const P = w.places[p]; if (P.tags.includes('state:hidden')) continue; const d = apart(P.hex, hex); if (d < low) { low = d; best = P.name; } } return best ?? w.systems[parse(hex).y]?.bodies?.[parse(hex).b]?.name ?? 'open space'; };

export function note(w, my, k, at, more = {}) {
  const hex = hexAt(w, at); if (!hex || hex.includes('.o:')) return null; const book = my.signs ??= {}, id = `${k}/${hex}`, was = book[id], same = was && w.day - was.day <= HEAR.cold; if (!same) { delete my.told?.[id]; } if (!same || more.a !== undefined && (was.a !== (more.a ?? null) || was.b !== (more.b ?? null))) delete my.knew?.[id]; /* another fight at an old place: nobody has told of it yet */
  // h: the same event as it stood on each of the last days. Far away one hears an older day of it, and a long raid is heard while it goes on. After a pause the last event stays until the new one can be heard
  const h = same ? was.h || [last(was)] : was ? [last(was)] : [], s = book[id] = { k, at, hex, day: w.day, first: same ? was.first : w.day, n: (same ? was.n : 0) + (more.n ?? 1), a: more.a ?? null, b: more.b ?? null, won: more.won ?? null, lost: (same ? was.lost : 0) + (more.lost || 0) }; s.h = [...h.filter((q) => q.day !== w.day), last(s)]; while (s.h[1] && w.day - s.h[1].day >= HEAR.late) s.h.shift();
  const all = Object.keys(book); if (all.length > HEAR.most) { const old = all.filter((q) => q !== id).sort((p, q) => book[p].day - book[q].day || (p < q ? -1 : 1))[0]; delete book[old]; delete my.knew?.[old]; } return s;
}
const last = ({ day, n, a, b, won, lost }) => ({ day, n, a, b, won, lost });
// what is known of it `wait` days later, or null: too early
const heard = (w, s, wait) => { const q = (s.h || [s]).findLast((k) => w.day - k.day >= wait); if (!q) return null; const { h, ...more } = s; return { ...more, ...last(q) }; };
export const forget = (w, my) => { for (const id in my.signs) if (w.day - my.signs[id].day > (SIGN[my.signs[id].k]?.keep ?? 0) + (my.signs[id].k === 'battle' ? 30 : HEAR.late)) { delete my.signs[id]; delete my.knew?.[id]; } for (const id in my.told) if (w.day - my.told[id] > HEAR.again) delete my.told[id]; };
// the ships that a player at this hex can hear of, in one pass: wrecks by the place where they lie, the nearest enemy of the player that nobody shelters, and the next convoy to this port
function ships(w, hex, at, P) {
  const wrecks = new Map(), f = fieldOf(hex), y = parse(hex).y, me = w.me.faction, war = {}, bad = (g) => (war[g] ??= g === 'pir' || g !== me && g !== 'xft' && rel(w, 'me', g) === 'war'), open = P && P.own !== 'free' && P.own !== 'me', trust = open && (P.own === me || ['trade', 'ally', 'own'].includes(rel(w, 'me', P.own))), rests = new Set((w.sys.pirates?.P?.groups || []).filter((g) => g.rests > w.day).flatMap((g) => g.ships.map((q) => q.id))); let foe = null, load = null;
  for (const s in w.ships) {
    const S = w.ships[s]; if (S.own === 'me') continue; if (S.state === 'wreck') { const k = w.places[S.at]?.hex || S.at; wrecks.set(k, (wrecks.get(k) || 0) + 1); continue; } if (!P || S.state !== 'fit') continue;
    if (S.at == null) { if (S.to === at && S.due - w.day <= HEAR.soon && S.tags.includes('role:trader') && (!load || S.due < w.ships[load].due)) load = s; continue; }
    if (!bad(S.own) || rests.has(s) || (S.own === 'pir' ? w.places[S.at]?.own === 'free' : w.places[S.at]?.own)) continue; /* pirates hide near stations, but a free port takes them in */ const h = hexAt(w, S.at); if (!h || h.includes('.o:') || parse(h).y !== y) continue; const d = fieldOf(h) === f ? apart(h, hex) : 99; if (d > HEAR.port && !(S.own === 'pir' ? open : trust)) continue; /* a faction says openly where it wants pirates hunted. Of its wars it speaks only to friends */ const q = [d > HEAR.port, cls(S), d, s]; if (!foe || less(q, foe)) foe = q;
  }
  return { wrecks, foe: foe?.[3] ?? null, load };
}
const less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
// does somebody here say who it was? Who fought there, or who listened
const plain = (w, my, s, at) => my.knew?.[s.id] != null || !!at && [s.a, s.b].includes(w.places[at]?.own);

export function signs(w, my, hex, at = null) {
  if (!hex) return []; const y = parse(hex).y, f = fieldOf(hex), P = at && w.places[at]?.own ? w.places[at] : null, out = [], { wrecks, foe, load } = ships(w, hex, at, P);
  const add = (id, k, h, q) => out.push({ id, k, hex: h, place: nameAt(w, h, q.at), far: fieldOf(h) === f ? apart(h, hex) : null, day: w.day, foe: false, src: null, ...q });
  for (const id in my.signs) { const S = my.signs[id]; if (parse(S.hex).y !== y || !FLAT[S.k] && S.hex !== hex) continue; const s = heard(w, S, FLAT[S.k] ? lag(w, hex, S.hex) : 0); if (!s) continue; const age = w.day - s.day; let k = s.k; const L = k === 'battle' && age > HEAR.cold ? wrecks.get(s.hex) || 0 : null; if (L != null) { if (!L) continue; k = 'wrecks'; } else if (age > SIGN[k].keep) continue; add(id, k, s.hex, { ...s, k, id, ...(L && { n: L }), open: plain(w, my, { ...s, id }, at), foe: k === 'raid' && s.hex === hex && stays(w, s) }); /* foe: they are over this port now. From afar nobody knows if they stayed */ }
  if (P) {
    // only what the staff of this port saw (q): when, where, how many, and the next place if they saw that. The true fleet is never read. It waits at a stop and flies on: HOPDAYS for one way
    let news = null; for (const [id, q] of w.sys.war?.K?.[P.own]?.fleets || []) {
      if (w.day - q.d > HEAR.staff || q.site === at || q.site == null || rel(w, q.about, P.own) !== 'war') continue; const h = hexAt(w, q.site), days = q.d + HOPDAYS - w.day; if (!h) continue; const s = { day: q.d, a: q.about, b: P.own, n: q.ships?.length || 0 };
      if (q.to === at && days > 0) add(`fleet/${id}`, 'fleet', hex, { ...s, at, days, foe: true }); else if (parse(h).y === y && (!news || q.d > news[1].day || q.d === news[1].day && id < news[0])) news = [id, { ...s, at: q.site, to: q.to != null && hexAt(w, q.to) ? nameAt(w, hexAt(w, q.to), q.to) : null }, h];
    } if (news) add(`seen/${news[0]}`, 'seen', news[2], news[1]);
    if (foe) add(`foe/${foe}`, 'foe', hexAt(w, foe), { a: w.ships[foe].own, size: cls(w.ships[foe]), src: foe, foe: true, n: 1 });
    if (load) { const H = w.ships[load].hold, g = Object.keys(H).filter((q) => q !== 'nevenite' && H[q] > 1).sort((a, b) => H[b] - H[a])[0]; if (g) add(`convoy/${load}`, 'convoy', hex, { at, a: w.ships[load].own, good: g, days: Math.max(1, w.ships[load].due - w.day), src: load }); }
  }
  for (const c of w.sys.rescue?.calls || []) if (fieldOf(c.hex) === f && w.day <= c.until) add(`call/${c.hex}`, 'call', c.hex, { day: c.day, a: c.f, n: c.n, days: c.until - w.day });
  for (const r of w.sys.rivals?.list || []) { const S = w.ships[r.ship]; if (r.state === 'live' && S?.state === 'fit' && S.at != null && hexAt(w, S.at) === hex) add(`rival/${r.id}`, 'rival', hex, { at, a: S.own, name: r.name, src: r.ship }); }
  return out.map((s) => ({ ...s, says: says(w, s) })).sort((a, b) => (b.k === 'raid' && b.foe) - (a.k === 'raid' && a.foe) || SIGN[b.k].urge - SIGN[a.k].urge || (a.far ?? 99) - (b.far ?? 99) || b.day - a.day || (a.id < b.id ? -1 : 1));
}
// one plain sentence. It says who only when the player can know it (s.open)
const crowd = (s) => `${s.n ? many(s.n, 'ship') : 'warships'} of ${who(s.a)}`;
const TEXT = {
  raid: (s, t) => (s.foe ? `ships of ${who(s.a)} fire on this port` : s.far === 0 ? `ships of ${who(s.a)} fired on this port, the last time ${t}` : `smoke over ${s.place}, seen ${t}: ${s.open ? `${who(s.a)} fired on it` : 'somebody fired on it'}`),
  fleet: (s, t) => `the staff here saw ${crowd(s)} fly towards this port, ${t}. They can be here in about ${many(s.days, 'day')}`,
  seen: (s, t) => `the staff here knows of ${crowd(s)} at ${s.place}, ${t}. ${s.to ? `They flew on towards ${s.to}` : 'Their course is not known'}`,
  foe: (s) => (s.far == null ? `reports of ${SIZE[s.size]} of ${who(s.a)} near ${s.place}` : !s.far ? `${SIZE[s.size]} of ${who(s.a)} hides near this port and waits for ships` : `${SIZE[s.size]} of ${who(s.a)} waits ${many(s.far, 'hex', 'hexes')} from this port`),
  call: (s) => `${many(s.n, 'person', 'people')} in a pod ${s.n === 1 ? 'calls' : 'call'} for help, ${many(s.far, 'hex', 'hexes')} from you. Their air lasts ${many(s.days, 'day')}`,
  battle: (s, t) => `the light of a fight at ${s.place}, ${t}${s.open ? `: ${who(s.a)} against ${who(s.b)}${s.lost ? `, ${many(s.lost, 'ship')} lost` : ''}` : ''}`,
  wrecks: (s) => `${many(s.n, 'wreck')} ${s.n === 1 ? 'drifts' : 'drift'} at ${s.place} after the fight there`,
  pirates: (s, t) => `pirates took goods or a ship near ${s.place}, ${t}`,
  xeno: (s, t) => `something of the Xenoforms was at ${s.place}, ${t}`,
  fall: (s, t) => `${s.place} fell ${t}. It belongs to ${who(s.a)} now`,
  hurt: (s, t) => `${many(s.n, 'ship')} of ${who(s.a)} came into this port with burnt hulls, the last one ${t}`,
  rival: (s) => `${s.name} is here. You two have a past`,
  convoy: (s) => `a convoy of ${who(s.a)} brings ${(GOODS[s.good] || s.good).toLowerCase()} here in ${many(s.days, 'day')}`,
};
const says = (w, s) => TEXT[s.k](s, ago(w.day - s.day));

// ---- the question. What each choice costs is shown before
export function offer(w, my, s, hex) {
  const l = [], o = (what, say, more = {}) => l.push({ do: what, ok: true, say, ...more }), me = w.ships[w.me.ship], mates = Object.keys(w.ships).some((q) => q !== w.me.ship && w.ships[q].own === 'me' && w.ships[q].at === me.at && w.ships[q].state === 'fit');
  const T = s.k === 'raid' && s.foe ? raider(w, s) : s.k === 'foe' && s.far != null ? s.src : null; if (T) o('call', `Fly out to them${s.k === 'raid' ? `. The smallest is ${SIZE[cls(w.ships[T])]}` : ''}. It can become a fight.`);
  if (s.hex !== hex && !T) { // only with the nevenite for the way back, or to a port that sells some
    const to = w.places[s.at] ? s.at : s.hex, q = way(w, me, to), need = q.kg * (welcome(w, to) && !w.sys.war?.sieges?.[to] ? 1 : 2);
    if (!q.no && !q.gates?.length && (q.kg ? need <= (me.hold.nevenite || 0) && !mates /* other own ships take their own nevenite: then the map is the way */ : true)) o('aside', `Fly there.${q.kg ? ` It takes ${q.kg} kg of nevenite.` : ''}`, { days: q.days, burn: q.kg }); }
  if (SIGN[s.k].news && l.length < 2 && my.knew?.[s.id] == null) o('wait', 'Listen to the radio and ask in the port. What you learn can be sold as news.', { days: 1 });
  o('on', 'Leave it. It costs nothing.'); return { l, T };
}
const stays = (w, s) => Object.keys(w.ships).some((q) => w.ships[q].own === s.a && w.ships[q].state === 'fit' && w.ships[q].at === s.at);
const raider = (w, s) => { if (s.a === w.me.faction || s.a === 'xft' || rel(w, 'me', s.a) === 'ally') return null; return Object.keys(w.ships).filter((q) => w.ships[q].own === s.a && w.ships[q].state === 'fit' && w.ships[q].at === s.at).sort((a, b) => cls(w.ships[a]) - cls(w.ships[b]) || (a < b ? -1 : 1))[0] ?? null; };
// what the player hears when they listen: true, and only of this sign
export const learned = (w, s) => ({
  raid: () => `${up(who(s.a))} attacked ${s.place}. It belongs to ${who(s.b)}.`,
  battle: () => `${up(who(s.a))} and ${who(s.b)} fought at ${s.place}. ${s.won ? `The field belongs to ${who(s.won)}.` : 'Nobody held the field.'} ${s.lost ? `${many(s.lost, 'ship')} ${s.lost === 1 ? 'was' : 'were'} lost.` : 'No ship was lost.'}`,
  pirates: () => `The victims were ${s.b ? `people of ${who(s.b)}` : 'people without a flag'}. The pirates flew away from ${s.place}.`,
  xeno: () => `Nobody at ${s.place} knows why the Xenoforms came, or why they left. But some days before, the sensors went dark there or a buoy fell silent. Who has seen it before says: after such a sign they come. A station that is loud draws them, and a quiet one draws less.`,
  fall: () => `${s.b ? `${up(who(s.b))} lost ${s.place}` : `Nobody held ${s.place} before`}. Now it belongs to ${who(s.a)}.`,
  hurt: () => `Their crews speak of a fight. ${s.b ? `It was against ${who(s.b)}.` : 'They do not say against whom.'}`,
})[s.k]?.() ?? '';
