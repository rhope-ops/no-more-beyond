// A talk with pirates: they ask before they shoot. Pure. Tests: pirates-talk.test.mjs. The world gives the facts S, this file changes only the talk T
//   const T = open(S)             T.ask: { what: 'goods' | 'fuel' | 'credits', good, kg, cr }, or null: they want nothing
//   answers(T, S)                 [{ do, claim, ok, price: { cr, good, kg, nev }, odds: word, why }]: the price of each answer BEFORE it is given
//   answer(T, S, { do, claim })   -> { says, pay, nev, end: null | 'paid' | 'free' | 'away' | 'fight', at, first }
// S: { id, day, roll(key) 0..1, lead: { power, wear, size, dare, greed, cold, careful, knows }, all: strength of the group, n: ships, food, worn, hired,
//      me: { power, size, wear, full 0..1, cr, goods: { good: kg }, price: { good: cr }, nev, need (kg to the nearest port, null when none is in reach), burn }, friends, flag: true when a fleet or station of them is near, seen: the same from what the player knows, head (cr that is paid for this ship when it is beaten), cover 0..1, sense 0..1, skill 0..1 }
import { SHARE, PURSE, LEAST, LOW, FUEL, HAGGLE, BLUFF, RUN, REFUSE, FAKE, AT, CLAIMS, WORDS, ODDS } from './pirates-talk-data.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), word = (p) => ODDS.find(([n]) => p < n)[1], fill = (t, a) => t.replace('{kg}', a.what === 'goods' ? Math.max(1, Math.round(a.kg / 1000)) : Math.round(a.kg)).replace('{good}', a.good).replace('{cr}', Math.round(a.cr).toLocaleString('en-US'));
export const dares = (S) => !S.hired && S.lead.knows < 2 && S.all > S.me.power * (1.1 - S.lead.dare);
export const fuelOf = (S) => S.me.burn * RUN.fuel; // kg for an escape
const spare = (S) => (S.me.need == null || S.me.nev < S.me.need ? 0 : S.me.nev - S.me.need); // who cannot reach a port keeps all of it
// what they ask for follows their need. They see how deep a ship flies, not what is in its account
function want(S, share, r) {
  const G = S.me.goods, worth = (k) => (G[k] || 0) * S.me.price[k], some = (good) => ({ what: 'goods', good, kg: G[good] * share, cr: worth(good) * share }), big = Object.keys(G).filter((k) => k !== 'nevenite').sort((a, b) => worth(b) - worth(a))[0], good = S.food < 22 && G.supplies ? 'supplies' : S.worn > .35 && G.parts ? 'parts' : big, fuel = spare(S) * Math.min(.6, share * 2);
  if (fuel >= LOW && r < FUEL) return { what: 'fuel', good: 'nevenite', kg: fuel, cr: fuel * S.me.price.nevenite }; if (good && worth(good) * share >= LEAST && (S.food < 22 || S.worn > .35 || r < .7)) return some(good); return { what: 'credits', good: null, kg: 0, cr: Math.max(LEAST, Math.round(PURSE[S.me.size] * (.5 + S.roll('purse')) * share / 100) * 100) };
}
export function open(S) {
  const real = dares(S), fake = !real && !S.hired && S.lead.knows < 1 && S.lead.careful <= 0 && S.roll('fake') < FAKE.chance, T = { group: S.id, day: S.day, ask: null, round: 0, ran: false, deaf: false, lied: [], fake, sign: null, says: WORDS.nothing, end: null }; if (!real && !fake) return { ...T, end: 'free' };
  T.ask = want(S, clamp((SHARE[0] + (SHARE[1] - SHARE[0]) * S.roll('share')) * (1 + S.lead.greed * .4), ...SHARE), S.roll('want')); T.says = fill(WORDS[T.ask.what], T.ask); T.sign = S.roll('sign') < (fake ? FAKE.sign * S.sense : FAKE.wrong) ? WORDS.sign : WORDS.fine; return T;
}
// ---- the chances. A screen gets them only as words, and only for what the player can judge
export const chance = {
  bargain: (T, S) => clamp(HAGGLE.chance + HAGGLE.skill * S.skill + HAGGLE.known * S.lead.knows - HAGGLE.greed * S.lead.greed - HAGGLE.again * T.round, .05, .9),
  bluff: (T, S, claim) => clamp(((claim === 'empty' ? S.me.full < .1 : S[CLAIMS[claim].fact]) ? BLUFF.facts : BLUFF.none) + (S.lead.careful > 0 ? BLUFF.careful : S.lead.dare > 0 ? BLUFF.bold : 0) + BLUFF.skill * S.skill, .03, .95) * (T.deaf ? BLUFF.deaf : 1),
  run: (T, S) => clamp(RUN.base - RUN.size * (S.me.size - S.lead.size) - RUN.load * S.me.full - RUN.wear * S.me.wear + RUN.theirs * S.lead.wear + RUN.cover * S.cover - RUN.more * (S.n - 1) + RUN.skill * S.skill, .05, .95),
  attack: (T, S) => (T.fake ? 0 : clamp(REFUSE.attack + REFUSE.dare * S.lead.dare + REFUSE.cold * Math.max(0, S.lead.cold), .1, .9)),
};
const has = (T, S) => (T.ask.what === 'credits' ? S.me.cr >= T.ask.cr : (T.ask.what === 'fuel' ? S.me.nev : S.me.goods[T.ask.good] || 0) >= T.ask.kg - 1e-6), price = (T) => (T.ask.what === 'credits' ? { cr: Math.round(T.ask.cr) } : { good: T.ask.good, kg: T.ask.kg });
// the odds on the screen leave out what the player cannot know: the nature of the leader, and ships that only the pirates see. S.seen: { friends, flag } from what everybody knows
export const shown = (S) => ({ ...S, ...S.seen, lead: { ...S.lead, dare: 0, greed: 0, careful: 0 } });
export function answers(T, S) {
  if (T.end || !T.ask) return []; const V = shown(S), l = [{ do: 'pay', ok: has(T, S), price: price(T), odds: 'surely', why: has(T, S) ? 'They keep their word.' : 'You do not have that much.' }];
  l.push({ do: 'bargain', ok: T.round < HAGGLE.rounds, price: { risk: 'a quarter more' }, odds: word(chance.bargain(T, V)), why: T.round < HAGGLE.rounds ? 'A quarter less, or a quarter more.' : 'They do not talk about it any more.' });
  for (const claim in CLAIMS) { const ok = !T.lied.includes(claim) && !(claim === 'empty' && T.ask.what === 'fuel'); l.push({ do: 'bluff', claim, ok, price: { risk: 'half as much again, or a fight' }, odds: word(chance.bluff(T, V, claim)), why: ok ? CLAIMS[claim].say : 'That does not help now.' }); }
  const go = !T.ran && S.me.nev >= fuelOf(S); l.push({ do: 'run', ok: go, price: { nev: Math.round(fuelOf(S) * 10) / 10, risk: S.me.need != null && S.me.nev - fuelOf(S) < S.me.need ? 'then the tank is too low for a port' : 'they may catch you' }, odds: word(chance.run(T, S)), why: go ? 'A short jump with a cold engine.' : T.ran ? 'They will not let you turn again.' : 'There is not enough nevenite for a jump.' });
  l.push({ do: 'shoot', ok: true, price: { risk: 'a fight' }, odds: null, why: 'You open the fight at this distance, not at theirs.' }, { do: 'refuse', ok: true, price: { risk: 'a fight' }, odds: null, why: 'They may attack, or go.' }); return l;
}
export function answer(T, S, { do: what, claim = null } = {}) {
  const a = answers(T, S).find((q) => q.do === what && (what !== 'bluff' || q.claim === claim)); if (!a) return { ok: false, says: 'They do not understand you.' }; if (!a.ok) return { ok: false, says: a.why }; const roll = S.roll(`${what}/${claim}/${T.round}`), out = (says, o = {}) => { T.says = o.end || !T.ask ? says : `${says} ${fill(WORDS[T.ask.what], T.ask)}`; if (o.end) T.end = o.end; return { ok: true, says: T.says, pay: null, nev: 0, end: null, ...o }; };
  // a demand can never be larger than what is there, and never takes the way to a port
  const grow = (k) => { const A = T.ask, top = A.what === 'goods' ? S.me.goods[A.good] || 0 : A.what === 'fuel' ? spare(S) : Infinity, was = A.what === 'credits' ? A.cr : A.kg || 0, n = Math.min(top, was * k); if (A.what !== 'credits' && !(n > 1)) { T.ask = { what: 'credits', good: null, kg: 0, cr: Math.max(LEAST, Math.round(A.cr * k / 10) * 10) || LEAST }; return; } /* what they wanted is not there any more */ A.cr = A.what === 'credits' ? Math.round(n / 10) * 10 : A.cr * n / was; if (A.what !== 'credits') A.kg = n; };
  if (what === 'pay') return out(WORDS.paid, { pay: { ...T.ask }, end: 'paid' });
  if (what === 'bargain') { const p = chance.bargain(T, S); T.round++; if (roll < p) { grow(HAGGLE.less); return out(WORDS.less); } grow(HAGGLE.more); return out(WORDS.more); }
  if (what === 'bluff') { const p = chance.bluff(T, S, claim); T.lied.push(claim); if (roll >= p) { T.deaf = true; if (!T.fake && S.roll(`liar/${T.lied.length}`) < BLUFF.shots) return out(WORDS.liar, { end: 'fight', at: AT.theirs }); grow(BLUFF.grow); return out(WORDS.lie); } if (claim !== 'empty') return out(WORDS.believed, { end: 'free' }); T.ask = { what: 'credits', good: null, kg: 0, cr: Math.max(Math.min(LEAST, T.ask.cr), Math.round(T.ask.cr * BLUFF.poor / 10) * 10) }; return out(WORDS.cheap); }
  if (what === 'run') { T.ran = true; if (roll < chance.run(T, S)) return out(WORDS.away, { nev: fuelOf(S), end: 'away' }); S.me.nev -= fuelOf(S); if (!T.fake && S.roll('caught') > RUN.caught) return out(WORDS.shots, { nev: fuelOf(S), end: 'fight', at: AT.caught }); if (T.ask.what === 'fuel' && spare(S) < LOW) T.ask.kg = 0; grow(RUN.grow); return out(WORDS.caught, { nev: fuelOf(S) }); }
  if (what === 'shoot') return out(WORDS.shots, { end: 'fight', at: AT.talk, first: true });
  return roll < chance.attack(T, S) ? out(WORDS.shots, { end: 'fight', at: AT.theirs }) : out(WORDS.go, { end: 'free' });
}
