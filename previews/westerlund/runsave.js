// What stays between two runs, in one small form. Pure. Tests: run.test.mjs
// Ships, crew and money are not in the form, so they cannot stay. A run that is in progress is saved by the world, not here.
// run: 1 + the campaigns that have ended. Only they raise New Game+
import { random } from './quests.js';

export const VERSION = 1, SHARE = .5; // the share of the points is a sample
export const fresh = () => ({ v: VERSION, run: 1, points: 0, unlocked: [] });
export function read(text) {
  let s; try { s = JSON.parse(text); } catch { return { ok: false, why: 'The save is not readable.' }; }
  if (!s || typeof s !== 'object' || !Number.isInteger(s.v)) return { ok: false, why: 'This is not a save of a run.' };
  if (s.v > VERSION) return { ok: false, why: 'The save is from a newer version of the game.' };
  if (s.v !== VERSION || !Number.isInteger(s.run) || s.run < 1 || !Number.isInteger(s.points) || s.points < 0 || !Array.isArray(s.unlocked) || !s.unlocked.every((x) => typeof x === 'string')) return { ok: false, why: 'The save is damaged.' };
  return { ok: true, save: { v: s.v, run: s.run, points: s.points, unlocked: [...s.unlocked] } };
}
export const write = (save) => JSON.stringify({ v: save.v, run: save.run, points: save.points, unlocked: save.unlocked });
// the end of a run -> the start of the next one. points: all that the player earned, with those brought in (player.points of deeds.js, the crew work)
// campaign: the run that ended was a campaign (ofCampaign in run.js). Points that are not a number above 0 count as 0, so the save stays readable
export const next = (save, { points = save.points, unlocked = [], campaign = false } = {}) => ({ v: VERSION, run: save.run + (campaign ? 1 : 0), points: Number.isFinite(points) && points > 0 ? Math.floor(points * SHARE) : 0, unlocked: [...new Set([...save.unlocked, ...unlocked.filter((x) => typeof x === 'string')])].sort() });

// no pair of intel-data.js WAR: those fight in every game
// New Game+ of the campaign: the same missions, a harder world. A screen of the campaign reads this; none does yet
export const WARS = [['jsn', 'gfd'], ['exu', 'jsn'], ['spc', 'gfd'], ['asi', 'uic'], ['cng', 'exu'], ['nmb', 'asi'], ['spc', 'exu'], ['cng', 'gfd']];
export const EVENTS = ['A faction loses its capital colony.', 'A gate that was shut opens.', 'Food fails in the outer colonies.', 'A fleet goes dark, and nobody answers.', 'Xenoforms stay near one world.', 'Two old enemies sign a truce.', 'A plague shuts the largest port.', 'Nevenite becomes scarce.'];
export function ngPlus(run, seed) {
  const r = random(`ng/${seed}/${run}`), take = (l, n) => { const rest = [...l]; return Array.from({ length: n }, () => rest.splice(Math.floor(r() * rest.length), 1)[0]); };
  if (run <= 1) return { strength: 1, wars: [], events: [] };
  return { strength: Math.min(1.6, +(1 + .15 * (run - 1)).toFixed(2)), wars: take(WARS, 3), events: take(EVENTS, 3) };
}
