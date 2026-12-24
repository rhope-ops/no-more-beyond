// What neven does to the people who load or guard it: a number for each person, slow to fall, and four steps of strange behavior. Pure; its dice come from the person and the day, never from the world. Law 9: docs/tasks/westerlund-mines-and-minds.md, section 3. Lines for the other files: docs/tasks/westerlund-people-lines.md
//   load(crew, ids, charges), guard(crew, ids, days), fade(crew, days)      exposure, 0 to 100. loader(crew): who should load, a machine first
//   step(crew, i), sign(crew, i), hands(crew, i), sense(crew, i), firm(crew, i)      what it does to one person: words, times work, 0..1 for danger, times obedience
//   warn(crew)      one message for each new step, never left to chance: [{ step, who: [i], say }]. Call it after load() and guard(). It writes down what it said
//   signs(crew, days)      what somebody saw in these days: [{ i, step, with, say }].   unease(crew): steps of mood of the others.   heard(crew): hexes from which the listeners hear them
// The Maintainer, 2026-12-24: "your idea for neven beginning to make crew act strange is good." (Small, wrong things, such as people who answer before you ask.)
import { KIND, DEPT, hash } from './people.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), here = (crew) => [...crew.id.keys()].filter((i) => crew.out[i] >= 0);
// samples. LOAD: for each charge that somebody loads; five full loads of a small ship (6 charges) bring one person to the last step. GUARD: for each day that one person guards it alone; more people share it. FADE: for each day, so a year and more from the last step to nothing. WARD: times that with a sickbay
export const LOAD = 3, GUARD = .5, FADE = .15, WARD = 2.5;
// how much of it each kind takes: baseline humans feel more than others (the Maintainer, 2026-12-22). Xenohumans have Xenoform blood already. Machines feel nothing
export const FEELS = { person: 1, cyborg: .75, xeno: .3, tissue: .3, body: .3, machine: 0 };
// from: exposure. hands: times work, the gain on the way. sense: 0..1, for danger. firm: times obedience. seen: chance for each day that others notice something
export const STEPS = [
  { from: 0, hands: 1, sense: 0, firm: 1, seen: 0, sign: '' },
  { from: 20, hands: 1.03, sense: .25, firm: 1, seen: .02, sign: 'answers before you ask' },
  { from: 45, hands: 1.06, sense: .5, firm: .97, seen: .03, sign: 'remembers what did not happen' },
  { from: 70, hands: 1.08, sense: .75, firm: .92, seen: .04, sign: 'moves as somebody else moves' },
  { from: 90, hands: 1.08, sense: 1, firm: .8, seen: .05, sign: 'does things at night that nobody ordered' },
];
export const UNEASE = 12, HEARS = [100, 2, 8]; // UNEASE: steps of mood when all are strange, at most half of it. HEARS: exposure on board for each 2 hexes, and never more than 8
export const neven = (crew, i) => crew.more[crew.id[i]]?.neven || 0;
const touched = (crew) => { const l = []; for (let i = 0; i < crew.id.length; i++) if (crew.out[i] >= 0 && neven(crew, i) > 0) l.push(i); return l; };
const put = (crew, i, x) => { const id = crew.id[i], m = crew.more[id], v = Math.round(clamp(x, 0, 100) * 100) / 100; if (v > 0) { if (m) m.neven = v; else crew.more[id] = { neven: v }; } else if (m) { delete m.neven; delete m.nevenTold; if (!Object.keys(m).length) delete crew.more[id]; } };
const more = (crew, ids, x) => { for (const i of ids) { const k = FEELS[KIND[crew.kind[i]]]; if (k) put(crew, i, neven(crew, i) + x * k); } };
export const load = (crew, ids, charges = 1) => more(crew, ids, LOAD * charges / Math.max(1, ids.length));
export const guard = (crew, ids, days) => more(crew, ids, (GUARD / Math.max(1, ids.length) + FADE) * days);       // who guards does not recover in these days
export function fade(crew, days) { const l = touched(crew); if (!l.length) return; const k = here(crew).some((i) => DEPT[crew.dept[i]] === 'medical' && crew.fit(i)) ? WARD : 1; for (const i of l) put(crew, i, neven(crew, i) - FADE * k * days); }
export function loader(crew, dept = 'gunnery') { const all = here(crew).filter((i) => crew.fit(i)), l = all.filter((i) => DEPT[crew.dept[i]] === dept), cost = (i) => (KIND[crew.kind[i]] === 'machine' ? -1 : neven(crew, i)); return (l.length ? l : all).reduce((b, i) => (b < 0 || cost(i) < cost(b) ? i : b), -1); }
export const step = (crew, i) => { const x = neven(crew, i); return x > 0 ? STEPS.findLastIndex((q) => x >= q.from) : 0; };
export const sign = (crew, i) => STEPS[step(crew, i)].sign, hands = (crew, i) => STEPS[step(crew, i)].hands, sense = (crew, i) => STEPS[step(crew, i)].sense, firm = (crew, i) => STEPS[step(crew, i)].firm;
// what others see, for each step. a, b: names. b only at the third
export const TELLS = [
  [(a) => `${a} answered a question before you asked it.`, (a) => `${a} opened the door before anybody knocked.`, (a) => `${a} had the right tool ready before the pump failed.`],
  [(a) => `${a} thanked you for a talk that you never had.`, (a) => `${a} asked for a crew member who was never on this ship.`, (a) => `${a} wrote a day into the log that did not happen.`],
  [(a, b) => `${a} and ${b} put down their cups at the same moment, in two different rooms.`, (a, b) => `${a} and ${b} turned their heads at the same time. There was nothing to see.`, (a, b) => `${a} said the end of a sentence that ${b} had begun on another deck.`],
  [(a) => `At night ${a} stood for three hours in front of a locked door. Nobody had ordered it.`, (a) => `At night ${a} took a clock apart and laid the pieces in a circle. Nobody had ordered it.`, (a) => `At night ${a} turned all the seats in the mess toward the same wall. Nobody had ordered it.`],
];
export function signs(crew, days = 1) {
  const out = [], l = []; for (const i of touched(crew)) { const s = step(crew, i); if (s) l.push([i, s, hash(crew.id[i], 7919)]); } if (!l.length) return out; const far = l.filter(([, s]) => s >= 3).map(([i]) => i), last = Math.floor(crew.clock); // a day is asked one time, for any size of the step
  for (let d = Math.floor(crew.clock - days) + 1; d <= last; d++) for (const [i, top, own] of l) { const h = hash(own, d); if (h / 4294967296 >= STEPS[top].seen) continue; const k = hash(h, 1), pals = far.filter((j) => j !== i); let s = 1 + k % top; if (s === 3 && !pals.length) s = top === 3 ? 2 : 4; const b = s === 3 ? pals[hash(h, 2) % pals.length] : null, T = TELLS[s - 1]; out.push({ i, step: s, with: b, day: d, get say() { return T[hash(h, 3) % T.length](crew.name(i), b == null ? '' : crew.name(b)); } }); /* a name costs time, so it is made when somebody reads it */ }
  return out;
}
// CURE: what the player can do. AGAIN: exposure has to fall so far under a step before the same step is news again
export const CURE = 'This comes from the neven. A sickbay heals it more than twice as fast. Give the work with neven to robots, or let people take turns.', AGAIN = 5;
export function warn(crew) {
  const by = {}; for (const i of touched(crew)) { const m = crew.more[crew.id[i]], s = step(crew, i); let was = m.nevenTold || 0; while (was > s && neven(crew, i) < STEPS[was].from - AGAIN) was--; if (s > was) { (by[s] ??= []).push(i); was = s; } if (was) m.nevenTold = was; else delete m.nevenTold; }
  return Object.entries(by).map(([s, who]) => ({ step: +s, who, say: `${crew.name(who[0])} ${STEPS[s].sign}.${who.length > 1 ? ` So ${who.length > 2 ? `do ${who.length - 1} others` : `does ${crew.name(who[1])}`}.` : ''} ${CURE}` }));
}
export const unease = (crew) => { const n = touched(crew).filter((i) => step(crew, i) >= 2).length; return n ? -UNEASE * Math.min(.5, n / here(crew).length) : 0; };
export const heard = (crew) => Math.min(HEARS[2], touched(crew).reduce((n, i) => n + (step(crew, i) ? neven(crew, i) : 0), 0) / HEARS[0] * HEARS[1]);
