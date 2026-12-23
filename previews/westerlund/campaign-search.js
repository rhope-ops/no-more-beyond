// Joins the last part of a campaign to the search of a run (run.js) and to the hunt (hunt.js). Pure.
import { steps } from './run.js';
import { hold, give, holding } from './hunt.js';
// run: newRun(). state(): the state of the search now. 'arrive' waits for the whole search: only then has the home world a place
export const searchLinks = (run, state) => ({ thread: (t) => steps(run).every((s) => (t !== 'arrive' && s.thread !== t) || state().done.includes(s.id)) });
// what the player did with the work of the last trail mission. of: the faction that the player serves. Give it back when it is not kept
export const settle = (H, s, thing, day = 0) => { if (!s.work || s.work === 'leave' || holding(H)) return H; hold(H, thing); if (s.work === 'give') give(H, s.of, thing, { day }); return H; };
