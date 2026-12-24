// The word before a choice: whom an act of the player pleases or displeases, before it is done. Pure: the game that it gets stays as it is. No drawing. Tests: foresee.test.mjs
//   foresee(g, system, act, args) -> [{ faction, sign: 1 or -1, size: 1 a little, 2 clearly, 3 much, why, if }]     the faction of the player first. An empty list: nobody judges it, or it is not possible
//   say(list, people)             -> [{ faction, sign, who, text }]     the words for the screen. people: the crew list of join-crew.js. Somebody on board who comes from that faction says it, by name. When nobody does, it is only a guess, and small things are left out, but not the risk to be caught
// Acts that nobody judges today: docs/tasks/westerlund-radar.md
// How: the act is really done in copies of the world, by the same code as in the game, and its deeds are told there to those who can hear them. Then the leaders are asked what they think. No number of the leaders is here, so the word cannot differ from what happens.
// What the player must not know stays out. Luck: each copy has its own dice, never those of the game, and each fight is played to each of its ends. A sign in all copies has no condition. One that hangs on the end says so ("if you win"), with both halves when it turns. One that only luck brings: "this can". One that turns by luck: no word. Witnesses: `if` says when somebody must see it. What they know already: a report counts as new, and `if` says so.
import { open } from './game-systems.js';
import { arrive, stance, worth, frozen } from './leaders-know.js';
import { head, isMe, renew } from './leaders.js';
import { ACTS, judged, CAUGHT } from './foresee-acts.js';
import { DEEDS } from './leaders-data.js';
import { counts } from './law.js';
import { rel } from './game-core.js';
import { named } from './foresee-names.js';
const DICE = [.04, .36, .68, .97], MANY = Array.from({ length: 10 }, (_, i) => i / 10 + .04), /* for acts with a risk: every chance of 1 in 10 and more shows in one of them */ LATER = 40, LEAST = .5, SIZE = [4, 12]; // DICE: the first roll of each copy. LATER: days, so that the slow offices have heard it too. LEAST: a smaller change moves no standing (run() in join-leaders.js). SIZE: from here on "clearly" and "much"
const SEEN = 'if they hear of it', NEW = 'if it is news to them', WIN = 'if you win', LOSE = 'if you do not win', FIGHT = 'if you fight and do not win'; // a win: the other ship is destroyed or taken, as game.js says it. When it gets away, or both are silent, nobody won
const ENDS = [(a, b) => ({ won: 0, lost: [b] }), (a, b) => ({ won: 0, taken: [b] }), (a) => ({ won: 1, fled: [a], hurt: { [a]: .2 } }), (a) => ({ won: 1, lost: [a] })], WINS = 2; // the first WINS of them are wins

// a copy of the world with dice of its own. The rolls follow each other evenly, so the copies go different ways
function copy(text, first) {
  const g = open(text); let n = 0; const roll = () => (first + n++ * .6180339887) % 1; for (const s of g.systems) g.x(s.id).r = roll;
  const C = g.w.sys.leaders.C; C.seed = `foresee/${first}`; return g;
}
const tried = (g, id, name, o) => { const s = g.by.get(id), a = g.run(s, s.acts[name], o) || { ok: true }; g.drain(); return a; }; // act() without its days: what comes on the way is luck
// a fight, a ship that waits for an answer: to one of its ENDS
function finish(g, end) {
  for (let i = 0; i < 3; i++) {
    if (g.w.fight) { const [a, b] = g.w.fight.sides.map((l) => l[0]); g.end(ENDS[end](a, b)); continue; }
    const m = g.w.sys.me.meet; if (m?.yields) tried(g, 'me', 'leave', {}); else if (m?.began) tried(g, 'me', 'fight', {}); else return;
  }
}
// who hears what. The rule is news() of leaders-know.js, without its dice: the one to whom it was done hears it from its own people, all others need a witness
const hears = (D, t, f) => (D.open_to_all ? 'sure' : t.to === f && !D.hush && t.left !== false ? 'sure' : (D.seen && t.site != null) || (t.to === f && !D.hush) ? 'seen' : null);
// one copy after the act. It gives { f: { d: change when all is known, sure: change by what they surely hear, note } }
function after(g, base, crimes) {
  const w = g.w, my = w.sys.leaders, x = g.x('pirates'); // the law first: what it can write down, by its own table (law.js)
  for (const e of crimes) for (const f of my.C.fs) { const m = { crime: e.crime, victim: e.victim, owner: w.places[e.at]?.own ?? null }, n = counts(f, m); if (n) x.say('crime.known', { f, who: 'player', crime: e.crime, grave: n / 3, victim: e.victim, site: e.at, known: w.day, on: w.day, sure: .9 }); }
  g.drain(); const C = renew(my.C), old = base.C, had = new Set(old.truth.map((t) => t.key)), post = new Set(old.mail.map((m) => `${m.f}/${m.note.key}`)), told = [];
  for (const t of C.truth) if (!had.has(t.key)) for (const f of C.fs) { const how = hears(DEEDS[t.kind], t, f); if (how) told.push([how, { f, src: 'ship', conf: .9, note: t }]); }
  for (const m of C.mail) if (!C.truth.some((t) => t.key === m.note.key) && !post.has(`${m.f}/${m.note.key}`)) told.push([m.note.law && m.note.to !== m.f ? 'seen' : 'sure', { f: m.f, src: 'report', conf: m.conf, note: m.note }]);
  const read = (all) => { const c = structuredClone(C); for (const [how, m] of told) if (all || how === 'sure') arrive(c, null, structuredClone(m)); c.day += LATER; return [c, frozen(c, () => Object.fromEntries(c.fs.map((f) => [f, stance(c, f).value])))]; };
  const [c, full] = read(true), [, sure] = read(false), o = {}, met = structuredClone(old); met.day += LATER; met.sees = structuredClone(c.sees); // met: they learn only who the player was before the act and whom it served, and nothing of the act
  for (const f of C.fs) if (c.sees[f].d !== old.sees[f].d) for (const k of ['power', 'body', 'robots', 'sworn']) met.sees[f][k] = old.me[k];
  const plain = frozen(renew(met), () => Object.fromEntries(met.fs.map((f) => [f, stance(met, f).value])));
  for (const f of C.fs) {
    if (C.office?.f === f && C.office.how !== 'apart') continue; // the player leads it: it follows
    const fresh = Object.values(c.news[f]).filter((n) => !old.news[f]?.[n.key]), L = head(c, f), d = full[f] - base.v[f]; if (Math.abs(d) < LEAST) continue;
    const own = full[f] - plain[f], learns = Math.sign(own) !== Math.sign(d) || Math.abs(own) < LEAST; if (learns && !fresh.some((n) => n.to === f)) { o[f] = { d, sure: sure[f] - base.v[f], quiet: true }; continue; } // a stranger who only learns that the player is there: not a word about this act, but it counts when the sign turns
    const by = learns ? { kind: 'known' } : L && !isMe(L) ? fresh.map((n) => [worth(L, n, 0) * Math.sign(d), n]).sort((a, b) => b[0] - a[0])[0]?.[1] : fresh[0]; o[f] = { d, by: learns ? d : own, sure: sure[f] - base.v[f], note: by ? { kind: by.kind, to: by.to ?? null, for: by.for ?? null } : null };
  }
  for (const k in w.standing) { const f = k.startsWith('me|') ? k.slice(3) : k.endsWith('|me') ? k.slice(0, -3) : null; if (!f || C.fs.includes(f) || f === 'xft' || f === 'free') continue; const d = w.standing[k] - (base.w[k] || 0); if (Math.abs(d) >= LEAST) o[f] = { d, by: d, sure: d, note: null }; } // the pirates have no leaders: their standing is all
  return o;
}
const SAY = { // why, in a few words. First: it was done to them. Second: to somebody else
  help: ['you help them', 'you help {X}'], save: ['you save their people', 'you save people of {X}'], food: ['you bring them food', 'you bring food to {X}'], trade: ['you trade with them', 'you trade with {X}'], serve: ['you work for them', 'you work for {X}'], gift: ['a gift to them', 'a gift to {X}'],
  spare: ['you let their ship go', 'you let a ship of {X} go'], attack: ['you attack them', 'you attack {X}'], destroy: ['you destroy their ship', 'you destroy a ship of {X}'], rob: ['you rob them', 'you rob {X}'], kill: ['you kill their people', 'you kill people of {X}'], smuggle: ['you smuggle past them', 'you smuggle'], sell: ['you give what they need to others', 'you sell what {X} needs'], publish: ['you tell it to everybody', 'you tell it to everybody'], discover: ['you find something new', 'you find something new'],
  xenokill: ['you kill a Xenoform', 'you kill a Xenoform'], xenospare: ['you spare a Xenoform', 'you spare a Xenoform'], salvage: ['you use Xenoform parts', 'you use Xenoform parts'], robots: ['you use robots', 'you use robots'], demi: ['you keep a thing of the Demiurges', 'you keep a thing of the Demiurges'], hand: ['they get the thing of the Demiurges', '{X} gets the thing of the Demiurges'], oath: ['you swear to serve them', 'you swear to serve {X}'], betray: ['you break your oath to them', 'you break your oath to {X}'], office: ['your new office', 'your new office'],
  praised: ['you tell them first', 'you tell {X} first'], withheld: ['you kept it from them', 'you kept it from {X}'], backed: ['you take a side', 'you take a side'], kept: ['you keep your word', 'you keep your word to {X}'], broke: ['you break your word', 'you break your word to {X}'], abandon: ['you leave their people alone', 'you leave people of {X} alone'], strip: ['you take what is theirs', 'you take what belongs to {X}'],
  known: ['they learn whom you serve', 'they learn whom you serve'],
};
const reason = (w, f, n) => { if (!n) return ''; const [us, them] = SAY[n.kind] || ['', '']; const g = n.to ?? n.for; return g === f || !g ? us : them.replace('{X}', named(g)) + (rel(w, f, g) === 'war' ? ', their enemy' : rel(w, f, g) === 'ally' ? ', their friend' : ''); }; // who is at war stands on the page Powers, so it is no secret
// a mission that starts with a ship to stop: the player reads whose ship it is, so its owner is asked too. What a later step asks for stays hidden, as in the view of join-quests.js
function duel(h, m) {
  const s = m.steps[0], id = ['destroy', 'disable'].includes(s.do) ? m.cast[s.role]?.id : null, S = h.w.ships[id], me = h.w.ships[h.w.me.ship]; if (!S || S.state === 'wreck' || S.at == null || !me) return;
  me.at = h.w.me.at = S.at; h.w.sys.me.trip = null; h.w.sys.me.meet = { ship: id, f: S.own, n: 1, foe: true, began: true, at: S.at }; tried(h, 'me', 'fight', {}); finish(h, 0);
}
const patron = (m) => Object.values(m.cast).find((c) => c.faction)?.faction;

export function foresee(g, system, act, args = {}) {
  if (!judged(system, act) || g.w.fight || !g.w.sys.leaders?.C) return []; const A = ACTS[system][act], own = g.w.me.faction, text = g.save(), start = copy(text, DICE[0]), blank = (h) => { // what they know already is no matter here: the player does not know it
    if (!A.news) return; const to = args[A.news], C = h.w.sys.leaders.C, it = C.hand.find((q) => q.id === args.id); if (it && C.news[to]) { delete C.news[to][it.ref]; if (it.seen) it.seen = it.seen.filter((f) => f !== to); const R = h.by.get('research'); if (R) h.by.set('research', { ...R, asks: { ...R.asks, worth: () => null } }); } };
  blank(start); start.w.sys.leaders.C.day = start.w.day; const c = renew(structuredClone(start.w.sys.leaders.C)); c.day += LATER; const base = { C: start.w.sys.leaders.C, w: { ...start.w.standing }, v: frozen(c, () => Object.fromEntries(c.fs.map((f) => [f, stance(c, f).value]))) }, all = []; // all: { o, k }. k: won, not (a fight, and no win) or calm (no fight)
  if (A.end) { const m = g.w.sys.quests.offers.find((q) => q.key === args.key); if (!m) return []; const h = copy(text, DICE[0]); h.x('quests').say('quest.done', { quest: m.id, how: 'done', faction: patron(m) || null, pay: m.pay || 0 }); h.drain(); const crimes = []; h.hear = (e) => { if (e.kind === 'crime' && e.by === 'me') crimes.push(e); }; duel(h, m); all.push({ o: after(h, base, crimes), k: 'calm' }); }
  else for (const d of A.risk ? MANY : DICE) {
    let split = false; for (let end = 0; end < ENDS.length; end++) { if (end && !split) break; const h = copy(text, d), crimes = []; blank(h); h.hear = (e) => { if (e.kind === 'crime' && e.by === 'me') crimes.push(e); if (e.kind === 'fight.start') split = true; }; const a = tried(h, system, act, structuredClone(args)); if (!a.ok) { all.push({ o: {}, k: 'calm' }); break; } finish(h, end); all.push({ o: after(h, base, crimes), k: !split ? 'calm' : end < WINS ? 'won' : 'not' }); }
  }
  if (A.who) { const l = all.flatMap(({ o }) => Object.entries(o).filter(([, q]) => !q.quiet && q.d > 0 && q.sure > 0)); return l.length ? [{ faction: null, sign: 1, size: level(Math.min(...l.map(([, q]) => q.d))), why: 'you save their people', if: 'if the call is true' }] : []; }
  const out = []; for (const f of new Set(all.flatMap(({ o }) => Object.keys(o)))) {
    const read = (l) => { const n = l.filter(({ o }) => o[f]).map(({ o }) => o[f]), signs = new Set(n.map((q) => Math.sign(q.d))), loud = n.filter((q) => !q.quiet), sign = signs.size === 1 ? [...signs][0] : 0; return { none: !n.length, every: n.length === l.length, sign, loud, turns: signs.size > 1, sure: n.every((q) => Math.sign(q.sure) === sign && Math.abs(q.sure) >= LEAST), d: Math.min(...n.map((q) => Math.abs(q.by ?? q.d))) }; };
    const q = read(all), of = (k) => read(all.filter((e) => e.k === k)), won = of('won'), not = of('not'), calm = of('calm'), size = (n) => (A.small ? 1 : level(n)); if (!q.loud.length) continue; // an empty group is `none` and `every`
    if (q.turns) { // both halves, or no word
      if (won.sign && not.sign && won.every && not.every && (calm.none || calm.every && calm.sign === not.sign)) out.push({ faction: f, sign: 0, size: size(Math.max(won.d, not.d)), won: { sign: won.sign, size: size(won.d) }, not: { sign: not.sign, size: size(not.d), if: calm.none && all.some((e) => e.k === 'calm') ? FIGHT : LOSE }, why: '', if: won.sure && not.sure ? null : SEEN, d: Math.max(won.d, not.d) }); continue;
    }
    const fights = all.some((e) => e.k === 'won'), quiet = all.some((e) => e.k === 'calm'), when = q.every ? null : fights && won.every && not.none && calm.none ? WIN : fights && won.none && not.every && (calm.none || calm.every) ? (quiet && calm.none ? FIGHT : LOSE) : A.risk ?? null, can = !q.every && !when, note = q.loud.length < all.filter(({ o }) => o[f]).length ? null : q.loud.at(-1).note; // the reason only when it holds for each end
    const cond = when ? (q.sure ? when : `${when} and ${A.risk ? 'others' : 'they'} hear of it`) : A.if ? (q.sure ? A.if : `${A.if}, ${SEEN}`) : A.news && f === args[A.news] ? NEW : q.sure ? null : SEEN;
    out.push({ faction: f, sign: q.sign, size: size(q.d), ...(can && { can }), why: A.news && ['serve', 'praised'].includes(note?.kind) ? 'you bring them news' : reason(g.w, f, note), if: cond, d: q.d });
  }
  const rank = (q) => (q.faction === own ? 0 : 1); return out.sort((a, b) => rank(a) - rank(b) || !!a.if - !!b.if || b.d - a.d).map(({ d: _, ...q }) => q);
}
const level = (d) => 1 + SIZE.filter((n) => Math.abs(d) >= n).length;
const HOW = ['', ' a little', '', ' very much'];
// who can speak for a faction: the one with the highest place on board who comes from there and is not in bed. A machine has no loyalty
const from = (P, f) => (P?.id || []).map((_, i) => i).filter((i) => P.home[i] === f && P.kind[i] !== 'machine' && !(P.bed[i] > 0)).sort((a, b) => P.role[a] - P.role[b] || P.rank[b] - P.rank[a] || a - b)[0];
const verb = (sign) => (sign > 0 ? 'please' : 'displease'), JOIN = 3; // more powers than JOIN with the same condition stand in one line
export function say(list, people = null) {
  const l = list.flatMap((q) => {
    const i = q.faction && from(people, q.faction), who = i != null && i !== false ? people.name[i] : null; if (!who && q.size < 2 && q.if !== CAUGHT) return []; /* the plain risk of an act needs no expert */
    const X = who ? 'them' : q.faction ? named(q.faction) : 'the people that you save', what = q.won ? `will ${verb(q.won.sign)} ${X}${HOW[q.won.size]} ${WIN}, and ${verb(q.not.sign)} them${HOW[q.not.size]} ${q.not.if}` : `${q.can ? 'can' : 'will'} ${verb(q.sign)} ${X}${HOW[q.size]}`;
    const t = `this ${what}${q.if ? `, ${q.if}` : ''}${q.why ? `: ${q.why}` : ''}.`; return [{ faction: q.faction, sign: q.sign, who, text: who ? `T${t.slice(1)}` : `We think ${t}`, q }];
  }), key = ({ q }) => (q.if && !q.won ? `${q.sign}|${q.can}|${q.if}` : null), out = [];
  for (const e of l) {
    const k = key(e), all = k ? l.filter((o) => key(o) === k) : [], rest = all.filter((o) => !o.who); if (all.length <= JOIN || e.who || rest.length < 2) { out.push(e); continue; } if (rest[0] !== e) continue; // who speaks by name keeps the own line
    const names = rest.map((o) => named(o.faction)); out.push({ ...e, more: rest.slice(1).map((o) => o.faction), text: `We think this ${e.q.can ? 'can' : 'will'} ${verb(e.sign)} ${names.slice(0, -1).join(', ')} and ${names.at(-1)}, ${e.q.if}.` });
  }
  return out.map(({ q: _, ...e }) => e);
}
