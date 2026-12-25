// The search for the home world and the hunt, joined to the one world (contract: docs/tasks/westerlund-world.md). No drawing. Tests: join.test.mjs
// The rules are in run.js and hunt.js. Here: each step of the search gets one place of the world, and the events of the world feed the hunt.
import { newRun, start, steps, open, found, failed, wrecked, lose, home, leave, stay, ofCampaign } from './run.js';
import { newHunt, hold, sight, told, untold, deliver, drop, give, act, refuse, knows, holding, HUNTERS, MIND } from './hunt.js';

export const FIND = .7; const HATE = -100; // the chance that a source gives what it has (sample)
// each step and the home world at a place. A world with many star systems (place.system) gives each its own system.
// A world with one system, the first playable version, gives each its own place there, as far as there are enough
function picker(places, x) {
  const all = Object.keys(places).sort(); let rest = [...all];
  return () => { if (!all.length) return null; if (!rest.length) rest = [...all]; const id = rest[Math.floor(x.r() * rest.length)], sys = places[id].system; rest = rest.filter((p) => p !== id); const other = rest.filter((p) => places[p].system !== sys); if (sys !== undefined && other.length) rest = other; return id; };
}
function bind(w, run, x) { const take = picker(w.places, x); return { ...Object.fromEntries(steps(run).map((s) => [s.id, take()])), home: take() }; }
// star systems that the world has now. When it gets more, what is not yet found spreads over them
// the star systems that have places: a new system can be there some days before its places are
const count = (w) => new Set(Object.values(w.places).map((p) => p.system)).size;
function spread(w, my, x) {
  if (count(w) <= my.systems || home(my.run, my.state)) return; // a home world that is found stays where it is
  my.systems = count(w);
  const at = bind(w, my.run, x); for (const k of Object.keys(my.at)) if (!my.state.done.includes(k)) my.at[k] = at[k];
}
const here = (w) => w.me.at;
// while a campaign story is open, its last choice ends or keeps the run (story.end), so the two can never choose differently
const byStory = (my, x) => my.state.mode === 'campaign' && x.ask('story', 'mode', {}) === 'campaign';
const pair = (w, x) => (a, b) => x.rel(a, b) === 'ally';
// what a kilo structure saw and the player checked (the kilo work): one open step that is knowledge; all: the thread "where". A key that is
// carried is never done this way, so a structure cannot finish the search. What finds no open step waits
function seen(my, x) {
  for (;;) {
    const s = open(my.run, my.state).find((q) => !q.carried && (my.sky > 0 || (my.where && q.thread === 'where'))); if (!s) return;
    if (!(my.where && s.thread === 'where')) my.sky--;
    my.state = found(my.run, my.state, s.id, s.source.n); x.say('run.found', { step: s.id });
  }
}
// a faction that knows is at war with the player; when it stops, it gets back what this took
function hate(w, my, x) {
  for (const f of HUNTERS.filter((f) => f !== 'xft')) { // a Xenoform is not at war: it comes, and no reason is known
    const on = knows(my.hunt, f), was = my.hated[f];
    if (on && was === undefined) { const before = w.standing[[f, 'me'].sort().join('|')] ?? 0; my.hated[f] = x.stand(f, 'me', HATE - before, 'demiurge') ? HATE - before : 0; }
    else if (!on && was !== undefined) { if (x.stand(f, 'me', -was, 'demiurge')) delete my.hated[f]; }
  }
}
const names = (my, id) => (my.state.done.includes(id) ? 'done' : 'open');

export default {
  id: 'run', v: 1, up: {}, after: ['war'], every: 1,
  start: (w, x) => { const run = newRun(w.seed); return { run, state: start(), hunt: newHunt(), at: bind(w, run, x), systems: count(w), hated: {} }; },
  step(w, my, x) {
    // the story system runs after this one, so the mode is asked for and not read at the start. After a stay it remains a sandbox
    if (!my.state.stayed && x.ask('story', 'mode', {}) === 'campaign') my.state.mode = 'campaign';
    spread(w, my, x);
    seen(my, x);
    // the leaders decide who knows (their list is the truth). Without them, the reports of hunt.js run
    const list = x.ask('leaders', 'hunts', {});
    if (list) for (const f of HUNTERS) { if (holding(my.hunt) && list.some((h) => h.f === f)) told(my.hunt, f, w.day); else untold(my.hunt, f); }
    else deliver(my.hunt, w.day, pair(w, x), x.r);
    hate(w, my, x);
  },
  on: {
    'kilo.report'(w, my, x, e) { if (e.to !== 'me') return; if (e.all) my.where = true; else my.sky = (my.sky || 0) + 1; seen(my, x); },
    meet(w, my, x, e) { const s = w.ships[e.ship], f = s?.own; if (!x.ask('leaders', 'hunts', {}) && s?.at === here(w) && holding(my.hunt) && HUNTERS.includes(f)) sight(my.hunt, 'scan', f, { day: w.day, r: x.r }); },
    'ship.lost'(w, my, x, e) {
      if (e.own !== 'me' || (w.me.ship && w.me.ship !== e.ship)) return; // `me` hears it first and takes the ship away
      my.state = wrecked(my.run, my.state, x.ask('rescue', 'days', {}) ?? 0); // the days of the world pass in the world
      for (const t of my.hunt.holds.filter((t) => t !== MIND)) drop(my.hunt, t, { day: w.day }); // the piece stays with the ship; the mind goes with the pod (assumption)
    },
    // a place that is gone: what was there shows itself at another one
    'place.lost'(w, my, x, e) {
      if (w.places[e.place]) return; // the rocks stay, so what hides there stays
      const left = Object.fromEntries(Object.entries(w.places).filter(([id]) => id !== e.place && !Object.values(my.at).includes(id)));
      const spare = Object.keys(left).length ? left : Object.fromEntries(Object.entries(w.places).filter(([id]) => id !== e.place));
      for (const [k, id] of Object.entries(my.at)) if (id === e.place && Object.keys(spare).length) my.at[k] = picker(spare, x)();
    },
    // the campaign (join-story.js). work: what the last trail mission left with the player. end: the choice at the home world
    'story.work'(w, my, x, e) {
      if (e.work !== 'keep' && e.work !== 'give') return;
      const thing = `demi-piece-${w.seed}`; if (hold(my.hunt, thing) && e.work === 'give' && give(my.hunt, e.faction, thing, { day: w.day })) x.say('hunt.given', { to: e.faction, thing });
    },
    'story.end'(w, my, x, e) { if (e.end === 'leave') my.state = leave(my.run, my.state); else if (e.end === 'stay') my.state = stay(my.run, my.state); },
    // the Demiurge work says demi.found { place } for a ruin, and demi.taken / demi.gone { id } for a thing aboard
    'demi.taken'(w, my, x, e) { if (e.id) hold(my.hunt, e.id); },
    'demi.gone'(w, my, x, e) { if (e.id) drop(my.hunt, e.id, { day: w.day }); },
    'demi.seen'(w, my, x, e) { if (!x.ask('leaders', 'hunts', {})) sight(my.hunt, e.how, e.by, { day: w.day, away: e.away, r: x.r }); },
  },
  acts: {
    search(w, my, x) {
      if (!w.me.ship) return { ok: false, why: 'You have no ship.' };
      const s = open(my.run, my.state).find((s) => my.at[s.id] === here(w)); if (!s) return { ok: false, why: 'There is nothing to find here now.' };
      const got = x.r() < FIND; my.state = (got ? found : failed)(my.run, my.state, s.id, s.source.n);
      if (got) x.say('run.found', { step: s.id }); return got ? { ok: true, days: s.source.days } : { ok: true, days: s.source.days, why: 'This source gave nothing. Another one will show itself.' };
    },
    lose(w, my, x, q) { if (!steps(my.run).some((s) => s.id === q?.step)) return { ok: false, why: 'There is no such key.' }; my.state = lose(my.run, my.state, q.step); return { ok: true }; },
    give(w, my, x, q) { if (!give(my.hunt, q?.to, q?.thing, { day: w.day })) return { ok: false, why: 'This cannot be given to them.' }; x.say('hunt.given', { to: q.to, thing: q.thing }); hate(w, my, x); return { ok: true }; },
    refuse(w, my, x, q) { refuse(my.hunt, q?.f); return { ok: true }; },
    leave(w, my, x) { if (byStory(my, x)) return { ok: false, why: 'Your campaign decides this.' }; if (my.state.ended || !home(my.run, my.state) || here(w) !== my.at.home) return { ok: false, why: 'The gate is not here.' }; my.state = leave(my.run, my.state); return { ok: true }; },
    stay(w, my, x) { if (byStory(my, x)) return { ok: false, why: 'Your campaign decides this.' }; if (here(w) !== my.at.home) return { ok: false, why: 'The gate is not here.' }; const s = stay(my.run, my.state); if (s === my.state) return { ok: false, why: 'There is no choice to make now.' }; my.state = s; return { ok: true }; },
  },
  // another system can ask while the core still starts, before this part exists
  asks: {
    acts: (w, my, q) => (my?.hunt ? act(my.hunt, q.f, q) : null), knows: (w, my, q) => !!my?.hunt && knows(my.hunt, q.f), holds: (w, my) => my?.hunt?.holds ?? [],
    ended: (w, my) => !!my?.state?.ended, campaign: (w, my) => !!my?.state && ofCampaign(my.state),
  },
  fight() {},
  view(w, my) { // only what the player may know: not who has heard what
    const at = home(my.run, my.state);
    return { mode: my.state.mode, ended: my.state.ended, leads: open(my.run, my.state).map((s) => ({ step: s.id, thread: s.thread, verb: s.verb, text: s.text.replace(s.place, w.places[my.at[s.id]]?.name || s.place), source: s.source.how, at: my.at[s.id] })), steps: steps(my.run).map((s) => ({ step: s.id, state: names(my, s.id) })), home: at && { name: at.name, at: my.at.home }, holds: [...my.hunt.holds], hunters: Object.keys(my.hated) };
  },
};
