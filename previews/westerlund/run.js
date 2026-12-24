// The frame of a sandbox run: the search for the home world of the Demiurges. Pure: no drawing, no page. Tests: run.test.mjs
//
//   newRun(seed)                  the same seed gives the same Westerlund and the same search
//   open(run, state)              the steps that can be worked on now, each with its source
//   found(run, state, id, n)      the source gave what it had         failed(run, state, id, n)   it did not: the next source
//   lose(run, state, id)          a carried key is gone, however     wrecked(run, state)         the ship is gone, the pod is not
//   home(run, state)              where the home world is, or null    leave(run, state)           through its gate: the run ends
//   stay(run, state)              at the home world of a campaign: the same world goes on as a sandbox, and the gate stays
//
// Three threads: where it is, how to open its gate, how to arrive. A step is one act at one place of one star system.
// Sources have no end, so no loss ends a run. What the player knows stays; a key that is carried can be lost.
// All names and texts are stand-ins until the Demiurge work gives its own (NAMES and STEPS).
import { place } from './space-gen.js';
import { random } from './quests.js';

export const SYSTEMS = 24, LEAST = 7, MOST = 10, POD_DAYS = 30;
export const NAMES = { home: 'Hearth', gate: 'the Last Door' }; // the names of demi-lore.js (Demiurge branch)
// the three ideas about the makers. Each clue points to one and proves none; each run gives all three
export const IDEAS = {
  legacy: 'Some read it as a sign that the Xenoforms are what the makers left. It proves nothing.',
  seeker: 'Some read it as a sign that the Xenoforms came from outside to learn about the makers. It proves nothing.',
  other: 'Some read it as a sign of something else, which made both. It proves nothing.',
};
export const THREADS = { where: 'Where it is', open: 'How to open its gate', arrive: 'How to arrive' };
// id, verb, the families of place that it can be at, days, carried (a thing on the ship), text ({place})
const S = (id, verb, families, days, carried, text) => ({ id, verb, families, days, carried, text });
export const STEPS = {
  where: [
    S('bearing', 'scan', ['pulsar', 'quiet'], 6, false, 'An old beacon at {place} gives a bearing. It is one bearing of several.'),
    S('record', 'salvage', ['belt', 'ring'], 9, false, 'A dead survey ship at {place} holds a record of a flight that did not come back.'),
    S('witness', 'talk', ['rogue', 'quiet'], 12, false, 'At {place} there is a pilot who says that the sky was wrong there.'),
    S('shadow', 'scan', ['hole', 'tide'], 8, false, 'Light bends at {place} round something that is not on any chart.'),
    S('dust', 'mine', ['comet', 'belt'], 5, false, 'The ice at {place} holds dust from a world that was worked by hand.'),
  ],
  open: [
    S('latch', 'salvage', ['belt', 'tide'], 10, true, 'A block with a mirror face drifts at {place}. It fits nothing yet.'),
    S('core', 'board', ['ring', 'pair'], 14, true, 'A wreck at {place} still carries a part that answers the gates.'),
    S('word', 'talk', ['quiet', 'storm'], 7, false, 'A scholar at {place} can read a part of the marks.'),
    S('wake', 'guard', ['storm', 'rogue'], 16, false, 'A ruin at {place} opens for a few days. Stay until it shuts.'),
    S('lens', 'mine', ['comet', 'ring'], 9, true, 'Under the ice of {place} lies a clear stone with one straight hole.'),
  ],
  arrive: [
    S('drive', 'salvage', ['pair', 'belt'], 12, true, 'An engine part at {place} folds space in a way that no yard can copy.'),
    S('path', 'scan', ['hole', 'pulsar'], 11, false, 'The gates open in an order. {place} shows one part of it.'),
    S('shelter', 'go', ['tide', 'pulsar'], 8, false, 'Learn at {place} how a hull lives through such a place.'),
    S('guide', 'talk', ['rogue', 'storm'], 13, false, 'Somebody at {place} has been near, and will tell you once.'),
  ],
};
// how a source is met: only the words change
const HOW = ['the first trace', 'a second trace', 'a rumor that you bought', 'a log from a pod', 'a signal that repeats'];
const mix = (l, r) => { const out = [...l]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };

export function newRun(seed) {
  const r = random(`run/${seed}`), key = Math.floor(random(`run-places/${seed}`)() * 2 ** 32).toString(36), systems = Array.from({ length: SYSTEMS }, (_, i) => ({ i, seed: `${key}.${i}` })) /* short: space-gen cuts a long seed */;
  const total = LEAST + Math.floor(r() * (MOST - LEAST + 1)), size = { where: 2, open: 2, arrive: 2 }, names = Object.keys(size);
  for (let n = 6; n < total;) { const k = names[Math.floor(r() * names.length)]; if (size[k] < 4) { size[k]++; n++; } }
  const where = mix(systems, r), at = (s, families) => { const family = families[Math.floor(r() * families.length)], p = place(s.seed, family); return { system: s.i, family, seed: s.seed, place: p.name }; };
  // the gate always needs a key that is carried: what only looks and listens (a kilo structure) can never do the whole search
  const pick = (t, n) => { const l = mix(STEPS[t], r), out = l.slice(0, n); if (t === 'open' && !out.some((s) => s.carried)) out[n - 1] = l.find((s) => s.carried); return out; };
  let k = 0, c = 0; const ideas = mix(Object.keys(IDEAS), r);
  const threads = Object.fromEntries(names.map((t) => [t, pick(t, size[t]).map((s) => ({ ...s, thread: t, idea: ideas[c++ % ideas.length], ...at(where[k++], s.families) }))]));
  return { seed, systems, threads, home: at(where[k], ['hole', 'rogue', 'tide']) };
}
export const steps = (run) => Object.values(run.threads).flat();
// mode: 'sandbox' | 'campaign'. The campaign and the sandbox share the search and its end
export const start = (mode = 'sandbox') => ({ mode, done: [], tries: {}, day: 0, wrecks: 0, finds: 0, ended: false });
const step = (run, id) => { const s = steps(run).find((x) => x.id === id); if (!s) throw new Error(`No step "${id}" in this run.`); return s; };
export const source = (run, s, n) => ({ n, how: HOW[(n + Math.floor(random(`${run.seed}/${s.id}`)() * HOW.length)) % HOW.length], days: s.days + Math.floor(random(`${run.seed}/${s.id}/${n}`)() * 6) });
// in each thread the first step that is not done
export const open = (run, state) => (state.ended ? [] : Object.values(run.threads).map((l) => l.find((s) => !state.done.includes(s.id))).filter(Boolean).map((s) => ({ ...s, text: `${s.text.replace('{place}', s.place)} ${IDEAS[s.idea]}`, source: source(run, s, state.tries[s.id] || 0) })));
const current = (run, state, id, n) => { const s = open(run, state).find((x) => x.id === id); return s && s.source.n === n ? s : null; };
export function found(run, state, id, n) { const s = current(run, state, id, n); return s ? { ...state, done: [...state.done, id], day: state.day + s.source.days, finds: state.finds + 1 } : state; }
export function failed(run, state, id, n) { const s = current(run, state, id, n); return s ? { ...state, tries: { ...state.tries, [id]: n + 1 }, day: state.day + s.source.days } : state; }
// every way to lose a carried key comes here: a wreck, a boarding, a gift, a sale, a mutiny
export function lose(run, state, id) {
  if (!step(run, id).carried || !state.done.includes(id) || state.ended) return state;
  return { ...state, done: state.done.filter((x) => x !== id), tries: { ...state.tries, [id]: (state.tries[id] || 0) + 1 } };
}
export function wrecked(run, state, days = POD_DAYS) { // days: what the rescue really took
  if (state.ended) return state;
  const s = steps(run).reduce((a, x) => lose(run, a, x.id), state);
  return { ...s, day: s.day + days, wrecks: s.wrecks + 1 };
}
// once the player has stayed, the gate stays: a key that is lost later does not hide it
export const home = (run, state) => (state.stayed || steps(run).every((s) => state.done.includes(s.id)) ? { ...run.home, name: NAMES.home } : null);
// at the home world: leave ends the run (in the campaign: New Game+, runsave.js). stay keeps the same world as a sandbox, and the gate stays there
export const leave = (run, state) => (home(run, state) && !state.ended ? { ...state, ended: true } : state);
export const stay = (run, state) => (home(run, state) && !state.ended && state.mode === 'campaign' ? { ...state, mode: 'sandbox', stayed: true } : state);
// did this run belong to a campaign? A campaign that stayed and left later still counts (New Game+, runsave.js)
export const ofCampaign = (state) => state.mode === 'campaign' || !!state.stayed;
