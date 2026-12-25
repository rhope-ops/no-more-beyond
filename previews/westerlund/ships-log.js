// The register of the ships: what a ship did, when its people at home learned it, where it was seen, and what of that the player has heard. Pure: plain data in, plain data out, no dice. join-ships.js fills it from the world. Tests: ships-log.test.mjs
//   fresh()                            an empty register: { ships: { id: ship } }
//   ship: { f: owner, h: hull, e: [deeds], s: { faction: [[day, place, home, as]] }, in s.me [day, place, flag, who told it ('me': own eyes), as]. as: { wear, crew } of the ship on that day, m: 1 it met the player, d: the day of its end, b: the kind of its by-name }
//         n: the name that somebody gave it, j: its work (a tag) or '', p: the style of its name while it flies for the player. The page reads these and never the ship itself, so nothing unseen changes it
//   deed: [day, place, what, other, home, told, old]   other: a ship (token() of ship-names.js), '@faction' or null. home: the day on which its people at home knew it, null: never. told: 1, the player knows it. old: at 'owner', who had the ship before; at 'lost' 1: it was repaired after that
//   rec(L, id, { f, h })               the ship, new when it is not there
//   add(L, id, deed)                   one deed more. note(L, id, by, day, place, home) somebody saw it. The files of by hold the last places
//   owns(R, i)                         whose people were on board at deed i
//   file(R, i)                         whose files hold it. Pirates have no home: what they do stands in the files of who suffered it
//   hear(L, f, day, here)              the player gets the files that the home of f had on that day. here: ships of f that lie here tell what they did themselves
//   alive(R)                           somebody repaired the ship that was lost
//   news(L, f, day, here)              true when hear() would bring something new
//   prune(L, day, stays)               the limits. stays(id, ship): this one goes last
//   known(R)                           what the player knows: { f, dead, deeds, last: [day, place, f] }
//   line(d, day, say)                  a deed as a sentence. say: { place(id), ship(token), who(f) }
// One fight stands two times, once for each side. When the player hears one side, the other side of the same fight is known too: it is the same news
export const LOG = { deeds: 8, ships: 100, all: 480, seen: 3, sights: 420, old: 150, dead: 60, by: 3, cut: .8 }; // samples. cut: too many places are cut to this share, so that the work comes seldom. deeds, seen: for each ship (seen: for each faction that saw it). all, sights: in the whole register, so that it stays under 40 KB. old: days until a place where it was seen is forgotten. dead: days that a lost ship is remembered. by: deeds of one kind until a by-name
export const KINDS = ['beat', 'lost', 'fled', 'robbed', 'alone', 'owner', 'took', 'held'];
const PAIR = { beat: 'lost', lost: 'beat' };
export const BYNAME = { beat: ['the Hammer', 'the Long Arm', 'the Reaper', 'Hard Winter'], fled: ['the Quick', 'the Unhit', 'Gone by Morning'], robbed: ['the Toll', 'Open Hand', 'the Lightener'], alone: ['the Last One Home', 'the Survivor', 'Sole Witness'], owner: ['Many Flags', 'the Turncoat'], took: ['First Ashore', 'the Key'], held: ['the Wall', 'the Shut Door', 'the Unmoved'] };
export const fresh = () => ({ ships: {} });
export function rec(L, id, { f, h }) { return (L.ships[id] ??= { f, h, e: [], s: {} }); }
export function add(L, id, d) { const R = L.ships[id]; R.e.push(d); if (R.e.length > LOG.deeds) R.e.shift(); if (d[5]) { d[5] = 0; tell(L, id, d); } return d; }
export function note(L, id, by, day, place, home, ...more) { const l = (L.ships[id].s[by] ??= []), k = l[0]; if (k && k[0] > day) return; if (k && k[0] === day) l.shift(); l.unshift([day, place, home, ...more]); if (l.length > LOG.seen) l.length = LOG.seen; }
export function alive(R) { delete R.d; for (const e of R.e) if (e[2] === 'lost') e[6] = 1; }
export const owns = (R, i) => { for (let k = i; k < R.e.length; k++) if (R.e[k][2] === 'owner') return R.e[k][6]; return R.f; };
const ownerOn = (R, day) => { const i = R.e.findIndex((e) => e[2] === 'owner' && e[0] > day); return i < 0 ? R.f : R.e[i][6]; };
const foe = (other) => (!other ? null : other[0] === '@' ? other.slice(1) : /\/(\w+)/.exec(other)?.[1] ?? null), idOf = (other) => (other && other[0] !== '@' ? other.slice(0, other.indexOf('/')) : null);
export const file = (R, i) => { const f = owns(R, i); return f === 'pir' ? foe(R.e[i][3]) : f; };
function tell(L, id, d) {
  if (d[5]) return false; d[5] = 1; const R = L.ships[id]; if (R.e.filter((q) => q[5] && q[2] === d[2]).length >= LOG.by && BYNAME[d[2]]) R.b = d[2];
  const to = PAIR[d[2]], X = to && L.ships[idOf(d[3])]; if (X) for (const q of X.e) if (q[0] === d[0] && q[1] === d[1] && q[2] === to && idOf(q[3]) === id) tell(L, idOf(d[3]), q); return true;
}
const open = (e, day) => !e[5] && e[4] != null && e[4] <= day;
export function news(L, f, day, here = []) { for (const id in L.ships) { const R = L.ships[id], own = here.includes(id); for (let i = 0; i < R.e.length; i++) if (!R.e[i][5] && (own && owns(R, i) === f || open(R.e[i], day) && file(R, i) === f)) return true; if (R.s[f]?.some((q) => q[2] != null && q[2] <= day && q[0] > (R.s.me?.[0]?.[0] ?? -1))) return true; } return false; }
export function hear(L, f, day, here = []) {
  let n = 0; for (const id in L.ships) { const R = L.ships[id], own = here.includes(id); R.e.forEach((e, i) => { if ((own && owns(R, i) === f || open(e, day) && file(R, i) === f) && tell(L, id, e)) n++; });
    const q = R.s[f]?.find((k) => k[2] != null && k[2] <= day); if (q && q[0] > (R.s.me?.[0]?.[0] ?? -1)) { note(L, id, 'me', q[0], q[1], ownerOn(R, q[0]), f, ...q.slice(3)); n++; } } return n;
}
// the player sees it with its own eyes
export const look = (L, id, day, place, as) => note(L, id, 'me', day, place, L.ships[id].f, 'me', ...(as ? [as] : []));
const sum = (l, f) => l.reduce((a, q) => a + f(q), 0);
export function prune(L, day, stays = () => false) {
  for (const id in L.ships) if (L.ships[id].d != null && day - L.ships[id].d > LOG.dead && !stays(id, L.ships[id])) delete L.ships[id];
  const last = (R) => Math.max(R.d ?? -1, R.e.at(-1)?.[0] ?? -1, R.s.me?.[0]?.[0] ?? -1); let ids = Object.keys(L.ships), all = 0, n = 0; for (const id of ids) { all += L.ships[id].e.length; const S = L.ships[id].s; for (const f in S) { const l = S[f]; while (l.length && day - l[l.length - 1][0] > LOG.old) l.pop(); if (l.length) n += l.length; else delete S[f]; } }
  if (ids.length > LOG.ships || all > LOG.all) { ids = ids.map((id) => [stays(id, L.ships[id]) ? 1 : 0, L.ships[id].d != null ? 0 : 1, last(L.ships[id]), id]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (a[3] < b[3] ? -1 : 1)).map((q) => q[3]); /* first the dead, then who did nothing for the longest time */ while (ids.length > LOG.ships || all > LOG.all) { const id = ids.shift(); all -= L.ships[id].e.length; n -= sum(Object.values(L.ships[id].s), (l) => l.length); delete L.ships[id]; } }
  if (n > LOG.sights) { const l = []; for (const id in L.ships) for (const f in L.ships[id].s) for (const q of L.ships[id].s[f]) l.push([f === 'me' && q === L.ships[id].s.me[0] ? 1 : 0, q[0], id, f, q]); l.sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : a[3] < b[3] ? -1 : 1)); for (const [, , id, f, q] of l.slice(0, n - Math.floor(LOG.sights * LOG.cut))) { const S = L.ships[id].s; S[f].splice(S[f].indexOf(q), 1); if (!S[f].length) delete S[f]; } }
}
export function known(R) {
  const deeds = R.e.filter((e) => e[5]), last = R.s.me?.[0] ?? null; if (!deeds.length && !last) return null; const e = deeds.at(-1), i = R.e.indexOf(e), then = e && (e[2] === 'owner' ? e[3].slice(1) : owns(R, i)); // the flag that the player knows: from the later of the two
  return { f: last && (!e || last[0] > e[0]) ? last[2] : then, dead: deeds.some((q, k) => q[2] === 'lost' && !q[6] && !deeds.slice(k + 1).some((o) => o[2] === 'owner')) /* who flies for somebody else after its loss is a ship again */, deeds, last, by: R.b ?? null };
}
export const byname = (id, kind) => { const l = BYNAME[kind]; return l ? l[(Number(id.slice(1)) || 0) % l.length] : null; };
export const ago = (n) => (n < 1 ? 'today' : n === 1 ? 'yesterday' : n < 60 ? `${n} days ago` : `${Math.round(n / 30)} months ago`);
export function line([day, place, what, other], today, say) {
  const at = say.place(place), o = other == null ? null : other[0] === '@' ? say.who(other.slice(1)) : `${say.ship(other)} (${say.who(foe(other))})`, t = { beat: `Destroyed ${o} at ${at}`, lost: o ? `Lost at ${at} to ${o}` : `Lost at ${at}`, fled: o ? `Broke off from ${o} at ${at} and got away` : `Got away at ${at}`, robbed: o ? `${other[0] === '@' ? 'Robbed' : 'Took the load of'} ${o} at ${at}` : `Took a load at ${at}`, alone: `The only ship of its group that came back from ${at}`, owner: `Changed its flag at ${at} and flies for ${o}`, took: o ? `Helped to take ${at} from ${o}` : `Helped to take ${at}`, held: o ? `Held ${at} against ${o}` : `Held ${at}` }[what]; return `${t}, ${ago(today - day)}.`;
}
