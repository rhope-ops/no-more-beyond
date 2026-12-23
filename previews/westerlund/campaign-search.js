// Joins a campaign to the other rules: the search of a run (run.js), the hunt (hunt.js) and the leaders (leaders-rise.js). Pure.
import { steps } from './run.js';
import { hold, give, holding } from './hunt.js';
import { questStep, seat } from './leaders-rise.js';
// run: newRun(). state(): the state of the search now. 'arrive' waits for the whole search: only then has the home world a place
export const searchLinks = (run, state) => ({ thread: (t) => steps(run).every((s) => (t !== 'arrive' && s.thread !== t) || state().done.includes(s.id)) });
// what the player did with the work of the last trail mission. of: the faction that the player serves. Give it back when it is not kept
export const settle = (H, s, thing, day = 0) => { if (!s.work || s.work === 'leave' || holding(H)) return H; hold(H, thing); if (s.work === 'give') give(H, s.of, thing, { day }); return H; };
// the last step to leadership, in the state C of the leaders. campaign.js has checked the claim and the body; this reports the four binding choices that seat() wants to see
const KIND = { baseline: 'person', xeno: 'xeno', cyber: 'cyborg', meta: 'tissue', digital: 'body', machine: 'machine' };
export const seatLink = (C, war) => ({ seat: ({ faction, how, body }) => { C.me.body = KIND[body]; for (const b of ['oath', 'price', 'rival', 'seat']) questStep(C, faction, { line: `${faction}.campaign`, step: b, binds: b, choice: b === 'seat' && how !== 'campaign' ? how : 'yes' }); return seat(C, war, faction); } });
