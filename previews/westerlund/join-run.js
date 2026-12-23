// The search for the home world and the hunt, joined to the one world (contract: docs/tasks/westerlund-world.md). No drawing. Tests: join.test.mjs
// The rules are in run.js and hunt.js. Here: each step of the search gets one place of the world, and the events of the world feed the hunt.
import { newRun, start, steps, open, found, failed, wrecked, lose, home, leave, stay } from './run.js';
import { newHunt, hold, sight, deliver, drop, give, act, refuse, knows, holding, HUNTERS, MIND } from './hunt.js';

const HATE = -100, FIND = .7; // the chance that a source gives what it has (sample)
// each step and the home world at a different place of this system. A world with too few places shares them
function bind(w, run, x) {
  const rest = Object.keys(w.places).sort(), all = [...rest], take = () => (rest.length ? rest : [...all]).splice(Math.floor(x.r() * (rest.length || all.length)), 1)[0];
  return { ...Object.fromEntries(steps(run).map((s) => [s.id, take()])), home: take() };
}
const here = (w) => w.me.at;
const pair = (w, x) => (a, b) => x.rel(a, b) === 'ally';
// a faction that knows is at war with the player; when it stops, it gets back what this took
function hate(w, my, x) {
  for (const f of HUNTERS) {
    const on = knows(my.hunt, f), was = my.hated[f];
    if (on && was === undefined) { const before = w.standing[[f, 'me'].sort().join('|')] ?? 0; if (x.stand(f, 'me', HATE - before, 'demiurge')) { my.hated[f] = HATE - before; x.say('standing', { a: f, b: 'me', change: HATE - before, why: 'demiurge' }); } }
    else if (!on && was !== undefined) { if (x.stand(f, 'me', -was, 'demiurge')) delete my.hated[f]; }
  }
}
const names = (my, id) => (my.state.done.includes(id) ? 'done' : 'open');

export default {
  id: 'run', v: 1, up: {}, after: ['war'], every: 1,
  start: (w, x) => { const run = newRun(w.seed); return { run, state: start(w.sys.campaigns ? 'campaign' : 'sandbox'), hunt: newHunt(), at: bind(w, run, x), hated: {} }; },
  step(w, my, x) { deliver(my.hunt, w.day, pair(w, x), x.r); hate(w, my, x); },
  on: {
    meet(w, my, x, e) { const f = w.ships[e.ship]?.own; if (holding(my.hunt) && HUNTERS.includes(f)) sight(my.hunt, 'scan', f, { day: w.day, r: x.r }); },
    'ship.lost'(w, my, x, e) {
      if (e.ship !== w.me.ship) return;
      my.state = wrecked(my.run, my.state, x.ask('rescue', 'days', {}) ?? undefined);
      for (const t of my.hunt.holds.filter((t) => t !== MIND)) drop(my.hunt, t, { day: w.day }); // the piece stays with the ship; the mind goes with the pod (assumption)
    },
    'demi.found'(w, my, x, e) { hold(my.hunt, e.thing); },
    'demi.seen'(w, my, x, e) { sight(my.hunt, e.how, e.by, { day: w.day, away: e.away, r: x.r }); },
  },
  acts: {
    search(w, my, x) {
      const s = open(my.run, my.state).find((s) => my.at[s.id] === here(w)); if (!s) return { ok: false, why: 'There is nothing to find here now.' };
      const got = x.r() < FIND; my.state = (got ? found : failed)(my.run, my.state, s.id, s.source.n);
      if (got) x.say('run.found', { step: s.id }); return got ? { ok: true, days: s.source.days } : { ok: true, days: s.source.days, why: 'This source gave nothing. Another one will show itself.' };
    },
    lose(w, my, x, q) { my.state = lose(my.run, my.state, q.step); return { ok: true }; },
    give(w, my, x, q) { if (!give(my.hunt, q.to, q.thing, { day: w.day })) return { ok: false, why: 'This cannot be given to them.' }; hate(w, my, x); return { ok: true }; },
    refuse(w, my, x, q) { refuse(my.hunt, q.f); return { ok: true }; },
    leave(w, my) { if (!home(my.run, my.state) || here(w) !== my.at.home) return { ok: false, why: 'The gate is not here.' }; my.state = leave(my.run, my.state); return { ok: true }; },
    stay(w, my) { const s = stay(my.run, my.state); if (s === my.state) return { ok: false, why: 'There is no choice to make now.' }; my.state = s; return { ok: true }; },
  },
  asks: {
    acts: (w, my, q) => act(my.hunt, q.f, q), knows: (w, my, q) => knows(my.hunt, q.f), holds: (w, my) => my.hunt.holds, ended: (w, my) => my.state.ended,
  },
  fight() {},
  view(w, my) { // only what the player may know: not who has heard what
    const at = home(my.run, my.state);
    return { mode: my.state.mode, ended: my.state.ended, leads: open(my.run, my.state).map((s) => ({ step: s.id, thread: s.thread, verb: s.verb, text: s.text, source: s.source.how, at: my.at[s.id] })), steps: steps(my.run).map((s) => ({ step: s.id, state: names(my, s.id) })), home: at && { name: at.name, at: my.at.home }, holds: [...my.hunt.holds], hunters: Object.keys(my.hated) };
  },
};
