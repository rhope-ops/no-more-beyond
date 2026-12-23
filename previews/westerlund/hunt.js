// The hunt: whoever holds work of the Demiurges is the most hated in the game, and each faction wants it. Pure. Tests: run.test.mjs
// A faction acts only on what it knows. It knows by a report that came home, with the ways and the delays of the war (intel-run.js).
//
//   newHunt()                     hold(H, thing)                   thing: a piece of technology, or the mind
//   sight(H, how, by, o)          how: scan | use | witness        deliver(H, day, friends)     catchReport(H, id)
//   knows(H, f)   relation(H, f)  trail(H, f, day)                 act(H, f) -> what f does now  refuse(H, f)
//   give(H, f, thing, o)          drop(H, thing, o)                 lost by any other way
//
// Assumption of 2026-12-23 (confidence low): a gift ends the hunt by the others, once word of it reaches them.
import { weight } from './intel.js';
import { STYLE, HOPDAYS, TURN } from './intel-data.js';

export const GIVE_ENDS_HUNT = true;
export const HUNTERS = ['spc', 'exu', 'jsn', 'nmb', 'gfd', 'mma', 'cng', 'uic', 'asi', 'xft'];
export const MIND = 'demi-mind';
const rungs = (...list) => list; // each rung: [act, words]. The last rung repeats. Boarding follows the answers of 2026-12-23
export const LADDERS = {
  gfd: rungs(['demand', 'A formal demand: give it up under our flag.'], ['salvo', 'Missiles from many ships, to stop you.'], ['board', 'Ten boarding craft with military crews.']),
  exu: rungs(['demand', 'Surrender it to its rightful ruler.'], ['line', 'A line of ships closes the way.'], ['board', 'Armored craft with marines, straight to the bridge.']),
  jsn: rungs(['talk', 'A quiet offer of an alliance, for the piece.'], ['ambush', 'A strike in the first minute, to disable. They do not board.']),
  nmb: rungs(['offer', 'A contract for you and for the piece.'], ['board', 'Machines cut in and take exactly that.']),
  spc: rungs(['offer', 'A trader names a price.'], ['cut', 'Nets and tethers hold you. They cut the part off and flee.']),
  mma: rungs(['charge', 'They close in and are silent.'], ['seize', 'Boarding spears. The pilot and the people of value go with them.']),
  cng: rungs(['offer', 'They ask you, politely, to bring it and to join them.'], ['dose', 'Long beams, then the dose.'], ['board', 'Drones take the ship, if the bridge is dead.']),
  uic: rungs(['ask', 'They ask to study it and to publish all they find.'], ['shut', 'Their ports shut until you agree.']),
  asi: rungs(['offer', 'An offer that is too good.'], ['kill', 'Half of what it sends does not plan to return.'], ['cut', 'It cuts the thing out and leaves. It does not take the ship.']),
  xft: rungs(['come', 'A Xenoform comes. No reason is known.']),
};
const SELLS = ['spc']; // they sell what they know
export const newHunt = () => ({ holds: [], minds: Object.fromEntries(HUNTERS.map((f) => [f, { f, demi: null }])) /* plain data, so it can be saved */, mail: [], rung: {}, friend: null, ids: 0 });
export const holding = (H) => H.holds.length > 0;
export function hold(H, thing) {
  if (H.holds.includes(thing)) return false;
  if (thing !== MIND && H.holds.some((x) => x !== MIND)) return false; // one piece for each ship
  H.holds.push(thing); H.friend = null; H.mail = H.mail.filter((x) => !x.clear); return true;
}
const post = (H, x) => { H.mail.push({ id: `hunt-${++H.ids}`, about: 'player', ...x }); return H.mail.at(-1); };
// by: the faction whose eye saw it. o: { day, hops: to its home, away: the witness gets away, r: random }
export function sight(H, how, by, { day = 0, hops = 1, away = true, r = Math.random } = {}) {
  if (!['scan', 'use', 'witness'].includes(how)) throw new Error(`No sight "${how}".`);
  if (!holding(H) || !H.minds[by]) return null;
  if (by === 'xft') return post(H, { to: by, src: 'look', d: day, due: day, conf: 1 }); // what they see, they know
  const sure = how === 'use' ? 1 : how === 'scan' ? .9 : .8, send = (src, delay, conf) => post(H, { to: by, src, d: day, due: day + delay, conf: conf * sure });
  if (away) return send('ship', HOPDAYS * hops, .95);
  if (r() < STYLE[by].relay) return send('message', 1, .55);
  if (by === 'mma') return send('mind', 4, .9); // the core of the pilot goes home
  if (r() < .35) return send('pod', 8 + HOPDAYS * hops, .7);
  return null; // nobody came home
}
// another system says who knows (the leaders). The rung of a faction that is away stays where it was
export const told = (H, f, day) => { if (H.minds[f] && !H.minds[f].demi) H.minds[f].demi = { d: day, conf: 1, src: 'told' }; };
export const untold = (H, f) => { if (H.minds[f]) H.minds[f].demi = null; };
export const catchReport = (H, id) => { const n = H.mail.length; H.mail = H.mail.filter((x) => x.id !== id); return H.mail.length < n; };
// friends(a, b): a shares with b. r: random
export function deliver(H, day, friends = () => false, r = Math.random) {
  const due = H.mail.filter((x) => x.due <= day); H.mail = H.mail.filter((x) => x.due > day);
  for (const x of due) {
    const K = H.minds[x.to]; if (x.clear) { K.demi = null; K.cleared = x.d; delete H.rung[x.to]; continue; }
    if (x.d <= (K.cleared ?? -1)) continue; // a sight from before the word of the loss is old news
    const first = !K.demi; if (first || x.d >= K.demi.d) K.demi = { d: x.d, conf: x.conf, src: x.src };
    if (!first || x.to === 'xft') continue;
    if (STYLE[x.to].shares) for (const g of HUNTERS) if (g !== x.to && g !== 'xft' && friends(x.to, g)) post(H, { to: g, src: 'shared', d: x.d, due: day + HOPDAYS, conf: x.conf * .9 });
    if (SELLS.includes(x.to)) { const l = HUNTERS.filter((g) => g !== x.to && g !== 'xft' && !H.minds[g].demi); if (l.length) post(H, { to: l[Math.floor(r() * l.length)], src: 'bought', d: x.d, due: day + TURN, conf: x.conf * .8 }); }
  }
  return due.length;
}
export const knows = (H, f) => !!H.minds[f]?.demi;
export const relation = (H, f) => (knows(H, f) ? { war: true, ports: false, trade: false } : H.friend === f ? { war: false, ports: true, trade: true, friend: true } : null); // null: as before
export const trail = (H, f, day) => (knows(H, f) ? weight(H.minds[f].demi, day) : 0); // how fresh the last sighting is. The hate does not fade, this does
export function act(H, f, { firedOn = false, deadBridge = false } = {}) {
  if (!knows(H, f)) return null;
  if (f === 'uic' && firedOn) return ['fight', 'They were fired on. Now they answer, and no more than they must.'];
  const l = LADDERS[f].filter(([a]) => !(f === 'cng' && a === 'board' && !deadBridge)); return l[Math.min(H.rung[f] || 0, l.length - 1)]; // The Congress boards only a dead bridge
}
export const refuse = (H, f) => { if (knows(H, f)) H.rung[f] = (H.rung[f] || 0) + 1; };
// word that the thing is gone goes to all who know, or who are about to hear of it
const word = (H, day, hops, not) => { for (const f of HUNTERS) if (f !== not) post(H, { to: f, src: 'word', d: day, due: day + HOPDAYS * hops, conf: 1, clear: true }); };
export function drop(H, thing, { day = 0, hops = 3 } = {}) {
  if (!H.holds.includes(thing)) return false;
  H.holds = H.holds.filter((x) => x !== thing);
  if (!holding(H)) word(H, day, hops); // reports on their way still arrive
  return true;
}
export function give(H, f, thing, { day = 0, hops = 3, ends = GIVE_ENDS_HUNT } = {}) {
  if (!H.minds[f] || f === 'xft' || !H.holds.includes(thing)) return false;
  H.holds = H.holds.filter((x) => x !== thing);
  if (holding(H)) return true; // something is still aboard: nobody stops
  H.friend = f; H.mail = H.mail.filter((x) => x.to !== f || x.clear); H.minds[f].demi = null; delete H.rung[f];
  if (ends) word(H, day, hops, f);
  return true;
}
