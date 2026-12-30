// The leaders of the factions as people, and how each form of rule replaces them. Pure: one state C of plain data, which a run can save as JSON. Numbers and tables: leaders-data.js.
//   const C = court({ seed, of: 'nmb', mode: 'sandbox' })      all leaders of a new game. of: the faction of the player, or null
//   step(C, war)                                               one day (leaders-war.js calls everything in the right order; this file only knows elections, deaths and heirs)
//   leaders(C, f), head(C, f)                                  who sits where. say(C, f): [[leader, weight]] who counts in a decision
//   policy(C, f)                                               { toward: { g }, values, honour }: what the leaders of today want together
// No shared dice: each draw has its own key, so an event that nobody saw cannot move the luck of anything else.
import { random } from './quests.js';
import { start } from './leaders-sides.js';
import { old } from './leaders-news.js';
import { FS, AXES, FACTION, TOWARD, KEEP, SIDES } from './leaders-data.js';
export const rnd = (C, ...key) => random(`${C.seed}/${key.join('/')}`)();
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0), best = (l, f) => l.reduce((m, x) => (m == null || f(x) > f(m) ? x : m), null);
const bell = (C, ...k) => rnd(C, ...k, 'a') + rnd(C, ...k, 'b') + rnd(C, ...k, 'c') - 1.5; // about -1 to 1, mostly near 0

// ---- what other sessions own: source.person (crew), source.wanted(f) and source.pardon(f) (law of the pirates session)
// ---- names and traits. The crew session owns people: source.person(faction, key, { family }) -> { name, kind, traits }. This stand-in has the same call
const SOUND = { exu: ['Al Ber Cor Dan El Hal Mar Nor Ros Ther', 'an en is or a ine', 'Ash Brad Cald Farn Hol Lang Pres Whit', 'er ley den more well by'], gfd: ['Aur Cass Dom Luc Oct Reg Val Ver', 'ian ius ora elia anus ina', 'Bel Cor Mont Sant Tor Vald', 'aris ovan ellion erra ano'], any: ['An Bao Di Ese Ika Jo Ka Li Mi Na Oru Ra Sa Te Yu', 'ra no la shi mi ne ko ven', 'Ade Bar Chi Dro Ishi Kor Mal Ngu Okon Per Sol Tam', 'va ren ko dai mos li ner'] };
export const TRAIT = { kind: { mercy: .35 }, cold: { mercy: -.35 }, greedy: { profit: .4 }, frugal: { profit: .15 }, curious: { open: .3 }, proud: { might: .35 }, hot: { might: .2, honour: -.1 }, bold: { might: .2 }, careful: { might: -.2 }, loyal: { kin: .3, honour: .3 }, honest: { law: .2, honour: .4 }, schemer: { honour: -.5 }, devout: { xeno: .15, kin: .1 }, stubborn: { law: .1 }, steady: { honour: .1 } }, TRAITS = Object.keys(TRAIT); // what a trait does to the values of a leader. Unknown traits do nothing
export const source = { person(f, key, { family } = {}) { const r = random(`person/${key}`), of = (s) => { const l = s.split(' '); return l[Math.floor(r() * l.length)]; }, S = SOUND[f] || SOUND.any; return { name: `${of(S[0])}${of(S[1])} ${family || of(S[2]) + of(S[3])}`, kind: FACTION[f].kind, traits: [TRAITS[Math.floor(r() * TRAITS.length)]] }; } };

const round = (x) => Math.round(x * 100) / 100, short = (o) => { for (const k in o) o[k] = round(o[k]); return o; };
const AIMS = { war: 'wants a war with', calm: 'wants peace with', tech: 'wants Xenoform technology', wealth: 'wants a full treasury', name: 'wants to be remembered' };
export const aimText = (a) => `${AIMS[a.what]}${a.of ? ` ${a.of}` : ''}`;
// one new leader. seat: a seat of FACTION[f].seats. The key is the seat, its number and the day, so the same game always gives the same people
export function person(C, f, seat, n, o = {}) {
  const F = FACTION[f], nth = C.births[f] = (C.births[f] || 0) + 1, /* counted for each faction, so that one faction does not move the luck of another */ key = `${f}/${seat}/${n}/${nth}`, p = f === 'asi' ? { name: 'The Intelligence', kind: 'machine', traits: [] } : source.person(f, `${C.seed}/${key}`, { family: o.family }), values = {}, toward = {}; let honour = .6 + bell(C, key, 'honour') * .5;
  for (const a of AXES) values[a] = (F.values[a] || 0) + bell(C, key, a) * F.spread; for (const t of p.traits || []) for (const [a, x] of Object.entries(TRAIT[t] || {})) if (a === 'honour') honour += x; else values[a] += x; const side = o.side ?? sideOf(C, f, key, o.family); for (const [a, x] of Object.entries(SIDES[f]?.[side]?.values || {})) values[a] += x * .7; for (const a of AXES) values[a] = clamp(values[a], -1, 1);
  for (const g of FS) if (g !== f) toward[g] = clamp(TOWARD[f][g] + bell(C, key, 'to', g) * F.spread * .8 + (values.might > .6 ? -.08 : 0), -1, 1);
  const others = FS.filter((g) => g !== f && g !== 'mma'), what = Object.keys(AIMS)[Math.floor(rnd(C, key, 'aim') * 5)], of = what === 'war' ? best(others, (g) => -toward[g] + rnd(C, key, 'aim', g) * .3) : what === 'calm' ? best(others, (g) => -toward[g] + rnd(C, key, 'aim', g) * .6) : null; if (what === 'war') toward[of] = clamp(toward[of] - .25, -1, 1); if (what === 'calm') toward[of] = clamp(toward[of] + .4, -1, 1);
  const age = o.age ?? (F.age ? F.age[0] + rnd(C, key, 'age') * (F.age[1] - F.age[0]) : 0), id = `${f}-${seat}-${nth}`;
  return C.L[id] = { id, f, seat, n, name: p.name, kind: p.kind, traits: p.traits || [], born: C.day - age * 365, since: C.day, values: short(values), toward: short(toward), honour: round(clamp(honour, 0, 1)), aims: [{ what, of }], nature: Math.round(bell(C, key, 'nature') * 14), knows: {}, ...(side && { side }), ...(o.family && { family: o.family }), ...(o.more || {}) };
}
// a new leader comes from a side by chance, and a strong side has more of them. A head of a family is that side
function sideOf(C, f, key, family) { if (family) return family.toLowerCase(); let x = rnd(C, key, 'side'); const l = Object.entries(C.sides[f] || {}); for (const [id, s] of l) if ((x -= s) <= 0) return id; return l.at(-1)?.[0]; }
export const age = (C, L) => (C.day - L.born) / 365;
export function leaders(C, f, seat = null) { const l = []; for (const id in C.L) { const L = C.L[id]; if (L.f === f && (!seat || L.seat === seat)) l.push(L); } return l; }
export const isMe = (L) => !!L?.me;
// how two leaders of one faction get on: the nearer their values, the better, and a part that nobody can explain
export const relation = (C, a, b) => (a === b ? 1 : clamp(.5 - sum(AXES, (x) => Math.abs(a.values[x] - b.values[x])) / 5 + (rnd(C, 'rel', ...[a.id, b.id].sort()) - .5) * .8, -1, 1));
const LEAD = { exu: 'president', gfd: 'emperor', asi: 'mind' };
// the one who speaks for the faction. In a council: the longest in office, the chair, or the Speaker
export function head(C, f) { const l = leaders(C, f); if (LEAD[f]) return l.find((L) => L.seat === LEAD[f]) || null; return l.find((L) => L.id === C.chair[f]) || best(l.filter((L) => L.seat !== 'heir'), (L) => -L.since - L.n * .01); }
const share = (L) => L.share ?? 0;
export function say(C, f) { const F = FACTION[f]; if (!F) return []; const list = leaders(C, f); if (F.rule === 'shares') return list.map((L) => [L, share(L)]); if (F.rule === 'weight') return list.map((L) => [L, L.strength || 1]); if (f === 'spc') return list.map((L) => [L, 4 * (C.sides.spc[L.side] ?? .25)]); const w = {}; for (let i = 0; i < F.seats.length; i++) w[F.seats[i][0]] = F.seats[i][3]; return list.map((L) => [L, w[L.seat] ?? 1]); }
export function policy(C, f) { const l = say(C, f), toward = {}, values = {}; let all = 0, honour = 0; for (let i = 0; i < l.length; i++) all += l[i][1]; if (!all) all = 1; for (let j = 0; j < FS.length; j++) if (FS[j] !== f) toward[FS[j]] = 0; for (let j = 0; j < AXES.length; j++) values[AXES[j]] = 0; for (let i = 0; i < l.length; i++) { const L = l[i][0], w = l[i][1]; honour += L.honour * w; const lt = L.toward, lv = L.values; for (let j = 0; j < FS.length; j++) { const g = FS[j]; if (g !== f) toward[g] += (lt[g] ?? 0) * w; } for (let j = 0; j < AXES.length; j++) { const a = AXES[j]; values[a] += lv[a] * w; } } for (const g in toward) toward[g] /= all; for (const a in values) values[a] /= all; return { toward, values, honour: honour / all }; }

// what a game that began before a part was built does not have yet
export function renew(C) { C.spoke ??= {}; C.hand ??= []; C.had ??= []; C.visits ??= {}; C.bought ??= {}; C.thanks ??= []; C.wrecks ??= []; C.lies ??= []; C.claims ??= []; if (!C.tolls) { C.tolls = {}; for (const f in C.debts) if (!C.debts[f].loan) { C.tolls[f] = C.debts[f]; delete C.debts[f]; } } C.kilo ??= { all: {}, ally: null, shares: {}, lack: {}, works: {}, spare: {} }; if (typeof Object.values(C.bought)[0]?.[0] === 'number' || C.had[0]?.[0].includes('/')) old(C); return C; }

// ---- a new game
export function court({ seed = 1, of = null, mode = 'sandbox', me = {}, fs = FS } = {}) {
  const C = { seed, mode, day: 0, fs: [...fs], me: { of, sworn: of, body: of ? FACTION[of].kind : 'person', money: 100000, power: .25, ships: 1, xenotech: 0, shares: 0, holds: [], dirt: [], robots: false, fleet: [{ hull: 'nmb-P-role1', packs: [] }], ...me }, L: {}, births: {}, sides: {}, backs: [], funds: {}, shown: {}, decreed: {}, start: {}, chair: {}, news: {}, book: {}, past: {}, sees: {}, mail: [], truth: [], log: [], next: {}, ties: {}, weary: {}, gates: {}, shut: {}, passage: {}, push: {}, freed: {}, debts: {}, grants: {}, promises: [], ways: {}, quest: {}, harm: {}, office: null, unrest: 0, hunts: {}, orders: {}, talks: {}, invites: {}, float: null, bids: [], seen: 0 }; renew(C);
  for (const f of fs) { C.news[f] = {}; C.book[f] = {}; C.past[f] = []; C.sees[f] = {}; C.weary[f] = 0; C.harm[f] = 0; start(C, f); const F = FACTION[f], fam = Object.keys(F.families || {}); for (const [seat, , n] of F.seats) for (let i = 0; i < n; i++) place(C, f, seat, seat === 'member' ? i + 1 : i, { family: fam[i] }); /* the President has number 0 */ if (F.term) C.next[f] = Math.round(F.term * (.35 + .65 * rnd(C, 'term', f))); elect(C, f, true); }
  C.log.length = 0; return C;
}
const tell = (C, f, kind, text, who = null) => { C.log.push({ d: C.day, f, kind, text, who }); if (C.log.length > KEEP.log) C.log.splice(0, C.log.length - KEEP.log); };
export { tell };
// a broken word: b trusts a much less, and all others a little
export function distrust(C, a, b) { for (const g of C.fs) for (const L of leaders(C, g)) if (g !== a && !isMe(L)) L.toward[a] = clamp((L.toward[a] ?? 0) - (g === b ? .4 : .05), -1, 1); }
export function place(C, f, seat, i, o = {}) {
  const k = `${f}/${i}/${C.day}/${o.salt || ''}`, more = {};
  if (f === 'gfd' && seat === 'emperor') o.age ??= 58 + rnd(C, k, 'age') * 24; if (f === 'gfd' && seat === 'heir') { o.age ??= 20 + rnd(C, k, 'age') * 24; }
  if (f === 'jsn') more.leaves = C.day + Math.round(FACTION.jsn.service * (C.day ? .7 + .6 * rnd(C, k, 'serve') : (i + rnd(C, k, 'serve')) / 7)); // they left one after the other also before this game began
  if (f === 'nmb') more.share = o.share ?? .055 + rnd(C, k, 'share') * .08;
  const L = person(C, f, seat, i, { ...o, more }); if (f === 'cng') L.strength = Math.round((2 + 10 * rnd(C, k, 'mind') ** 2) * (.6 + .8 * C.sides.cng[L.side]) * 10) / 10; /* a strong side gives its minds more bodies */ if (f === 'nmb' && !C.day && i === 6) { const l = leaders(C, 'nmb'), all = sum(l, share); for (const q of l) q.share *= (1 - .34) / all; C.float = .34; } return L;
}
// a vote of the leaders for one of `l`. extra: (leader, candidate) -> more points
export function ballot(C, f, l, extra = () => 0, key = '') { const n = new Map(l.map((x) => [x, 0])); for (const [L, w] of say(C, f)) { const c = best(l, (x) => relation(C, L, x) + extra(L, x) + rnd(C, 'ballot', key, C.day, L.id, x.id) * .25); n.set(c, n.get(c) + w); } return [...n].sort((a, b) => b[1] - a[1])[0][0]; }
export const drop = (C, L) => { delete C.L[L.id]; if (C.chair[L.f] === L.id) delete C.chair[L.f]; };

// ---- offices that change on a day of their own
export function elect(C, f, first = false) {
  if (C.great?.ended?.includes(f)) return;
  const l = leaders(C, f);
  if (f === 'exu') { if (!first) for (const L of l) { if (isMe(L)) continue; // the people keep who thinks as they do: tired of war, or ready for it
        const keeps = .55 + .25 * L.values.law - .5 * C.weary.exu * Math.max(0, L.values.might) + (rnd(C, 'poll', C.day, L.id) - .5) * .7 + (C.sides.exu[L.side] - 1 / 3) * .9; if (keeps < .42 || age(C, L) > 78) { drop(C, L); place(C, f, 'member', L.n, { salt: 'e' }); tell(C, f, 'election', `${L.name} loses the seat.`, L.id); } }
    const all = leaders(C, f).filter((L) => !isMe(L)), was = all.find((L) => L.seat === 'president'), mine = leaders(C, f).find(isMe), win = mine?.seat === 'president' && C.office?.f === f && C.me.again !== false ? mine : ballot(C, f, all, () => 0, 'president'); if (was && was !== win) was.seat = 'member'; if (mine && win !== mine && mine.seat === 'president') mine.seat = 'member'; win.seat = 'president'; if (win !== was) tell(C, f, 'president', `The Assembly elects ${win.name} as President.`, win.id); }
  if (f === 'nmb') { if (!first) { const l2 = l.filter((L) => !isMe(L)), low = best(l2, (L) => -share(L) - rnd(C, 'out', C.day, L.id) * .04 - C.sides.nmb[L.side] * .1); if (low && rnd(C, 'meeting', C.day) < .45) { const s = share(low); drop(C, low); place(C, f, 'director', low.n, { salt: 'm', share: s }); tell(C, f, 'board', `${low.name} leaves the board.`, low.id); } } C.chair.nmb = C.office?.f === f ? C.office.id : best(leaders(C, f).filter((L) => !isMe(L)), (L) => share(L) + (C.chair.nmb === L.id ? .03 : 0)).id; }
  if (f === 'cng') { const l2 = l.filter((L) => !isMe(L)), mine = l.find(isMe); C.chair.cng = mine && C.office?.f === f ? mine.id : ballot(C, f, l2, (L, x) => (x.id === C.chair.cng ? -.35 : 0), 'speaker').id; }
  if (f === 'uic' && !first) { const out = best(l.filter((L) => !isMe(L)), (L) => -L.since + rnd(C, 'peer', C.day, L.id) * 300 - C.sides.uic[L.side] * 300); if (out) { drop(C, out); place(C, f, 'fellow', out.n, { salt: 'p' }); tell(C, f, 'peers', `The researchers choose a new Fellow in the place of ${out.name}.`, out.id); } }
}
// the throne is empty: the heirs, and what the court thinks of each. The player counts too when named
export function crown(C, why, by = null) {
  const l = leaders(C, 'gfd'), old = l.find((L) => L.seat === 'emperor'), heirs = l.filter((L) => L.seat === 'heir'); if (old) drop(C, old); const win = by || ballot(C, 'gfd', heirs, (L, x) => (x.n === 0 ? .35 : 0) + C.sides.gfd[x.side] * .9 + (L.seat === 'marshal' ? .1 * x.values.might : 0), 'crown'), named = heirs.find((h) => h.n === 0); win.seat = 'emperor'; win.since = C.day; C.crowned = C.day; tell(C, 'gfd', 'crown', `${old?.name ?? 'The Emperor'} ${why}. ${win.name} takes the throne${win !== named && named ? `, not ${named.name}, who was named` : ''}.`, win.id);
  court2(C, win); return win;
}
// a new ruler brings own people: about half of the court, those who do not like the new one first
export function court2(C, win) { for (const L of leaders(C, 'gfd')) { if (L === win || isMe(L)) continue; if (L.seat !== 'heir') { if (relation(C, L, win) < .15) { drop(C, L); place(C, 'gfd', L.seat, 0, { salt: 'c' }); } } } const heirs = () => leaders(C, 'gfd', 'heir'); let i = 0; while (heirs().length < 3) { const n = [0, 1, 2].find((x) => !heirs().some((h) => h.n === x)); place(C, 'gfd', 'heir', n, { salt: `h${i++}`, age: 18 + rnd(C, 'young', C.day, n) * 14 }); } }
// one leader is gone, by death or by law
export function leave(C, L, why, by = null) {
  const f = L.f; if (isMe(L)) return null; if (L.seat === 'emperor') return crown(C, why, by); if (f === 'asi') return null; drop(C, L); tell(C, f, 'gone', `${L.name} ${why}.`, L.id);
  if (f === 'exu') { place(C, f, 'member', L.n, { salt: 'v' }); if (L.seat === 'president') { const l = leaders(C, f).filter((x) => !isMe(x)), win = ballot(C, f, l, () => 0, 'after'); win.seat = 'president'; tell(C, f, 'president', `${win.name} is President until the next election.`, win.id); } return null; }
  if (f === 'gfd') return L.seat === 'heir' ? (court2(C, head(C, 'gfd')), null) : place(C, f, L.seat, 0, { salt: 'n' }); if (f === 'nmb') { const n = place(C, f, 'director', L.n, { salt: 'n', share: L.share }); if (!C.chair.nmb) elect(C, f, true); return n; }
  const n = place(C, f, L.seat, L.n, { salt: 'n', family: L.family, ...(f === 'mma' ? { age: 60 } : {}) }); if (f === 'cng' && !C.chair.cng) elect(C, f, true); return n;
}
// law of nature, a sample: the risk of death doubles about each 8 years of life after 50. A digital mind has no age, only a core that can break. The old pilots die in fights
const risk = (C, L) => (L.f === 'asi' ? 0 : L.kind === 'body' ? .00006 : L.f === 'mma' ? .0005 : 3e-5 * 2 ** ((age(C, L) - 50) / 8));
export function lives(C) { if (C.day % 20 === 0) for (const L of Object.values(C.L)) { for (const g in L.toward) L.toward[g] = round(L.toward[g]); L.born = Math.round(L.born); } /* long numbers only make the save large */
  for (const L of Object.values(C.L)) { if (isMe(L) || !C.L[L.id]) continue; if (rnd(C, 'life', C.day, L.id) < risk(C, L)) leave(C, L, L.f === 'mma' ? 'did not come back, and the core is lost' : 'dies'); else if (L.leaves && L.leaves <= C.day) leave(C, L, 'retires from the Council'); else if (L.f === 'spc' && age(C, L) > 80) leave(C, L, 'gives the chair to a younger one'); }
  for (const f of C.fs) if (!C.great?.ended?.includes(f) && C.next[f] === C.day) { C.next[f] += FACTION[f].term; elect(C, f); }
}
