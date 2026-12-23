// Where new people come from (the Maintainer, 2026-12-23): stations of factions that like the player, rescue pods, prisoners who are won over, quests. Pure.
//   candidates('jsn', 'port-3', day, { like: .4, run })  ->  [{ name, kind, dept, rank, rare, traits, wage, fee, person }]     the same list all week, also after a reload
//   sign(crew, c, run)                                                                                                         when the fee is paid
// run: { legends: [ids that are taken] } is kept by the run: a legend exists one time. Nobody here makes, hires or replaces a mind of the Demiurges: the run hands it over with crew.join({ special ... })
// Every number is a sample
import { Crew, CALM, DEPT, KIND, RARE, hash, dice, need, capOf, nameOf } from './people.js';
import { STAFF } from './doctrine.js';
import { TRAITS, rareOf, known, storyOf } from './traits.js';
import { LEGEND, EXPERT, ALL, expertOf, effects } from './perks.js';
import { NEEDS, perksOf } from './staff.js';
import { wage } from './mood.js';
export const WEEK = 7, MOST = 12, MIN = -.2;                                               // like: -1 to 1, what the faction thinks of the player. Under MIN nobody signs on
export const FEE = .15, LEVELS = [[1, 3], [5, 9], [10, 14], [14, 99]], WISH = { gunnery: 4, engineering: 4, control: 3, marines: 3, deck: 3, command: 1, helm: 1, sensors: 1, medical: 1.5 }; // FEE: share of a year's pay, at once. LEVELS: by rarity. WISH: how many of each department look for work
const text = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }, draw = (r, o) => { let x = r() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) if ((x -= o[k]) < 0) return k; return Object.keys(o).at(-1); };
// somebody new. rare: a number to choose it, else by chance (luck: times)
export function born(faction, id, { rare = null, luck = 1, dept = null, kind = null, run = null } = {}) {
  const r = dice(hash(id, 41)); let k = rare ?? rareOf(id, luck); const kin = kind || draw(r, STAFF[faction]?.crew || { person: 1 }); if (kin === 'machine') k = 0; const more = {}; let d = dept || draw(r, WISH);
  if (k === 3) { const free = Object.keys(LEGEND).filter((p) => !run?.legends?.includes(p) && (!dept || LEGEND[p].dept === dept)); if (!free.length) k = 2; else { more.perk = free[Math.floor(r() * free.length)]; more.story = storyOf(id); d = LEGEND[more.perk].dept; } }
  const [a, z] = LEVELS[k], cap = capOf(kin, faction), level = Math.min(cap, a + Math.floor(r() * (Math.min(z, cap) - a + 1))), rank = k === 0 ? 0 : Math.max(0, NEEDS.findLastIndex((l) => level >= l) - (r() < .4 ? 1 : 0)); if (k === 2) more.perk = expertOf(d, id);
  return { id, home: faction, kind: kin, dept: d, xp: need(level), rank, rare: RARE[k], mood: 60, days: 0, more: Object.keys(more).length ? more : null };
}
const show = (p, player, price = 1) => { const c = new Crew(p.home, 1), i = c.join(p), seen = p.kind === 'machine' ? [] : known(p.id, p.days), w = Math.round(wage(c, i) * seen.reduce((n, t) => n * (TRAITS[t].wage ?? 1), 1)); /* what the player can know: a hidden trait does not show in the price */ return { name: c.name(i), kind: p.kind, dept: p.dept, rank: p.rank, rare: p.rare, level: c.level(i), traits: seen, story: p.more?.story || null, perk: p.more?.perk ? { id: p.more.perk, ...ALL[p.more.perk] } : null, wage: w, fee: p.kind === 'machine' ? Math.round(w * 4 * price) : Math.round(w * FEE * (1 + RARE.indexOf(p.rare)) * price), person: p }; }; // a robot is bought
// hunted: the player has something of the Demiurges, and every faction wants it (the Maintainer): nobody signs on at a station
export function candidates(faction, place, day, { like = 0, hunted = false, run = null, crew = null, player = null } = {}) {
  if (hunted || like < MIN || !STAFF[faction]) return []; const week = Math.floor(day / WEEK), key = text(`${faction}/${place}/${week}/${run?.seed ?? 0}`), n = Math.min(MOST, Math.round(3 + 7 * Math.max(0, like) + 2 * dice(key)())) /* who likes the player shows more people, never other people: so waiting for a better mood is no new throw of the dice */, P = effects([...(player?.perks || []), ...(crew ? perksOf(crew, null) : [])]), taken = { legends: [...(run?.legends || [])] };
  return Array.from({ length: n }, (_, j) => { const p = born(faction, hash(key, j + 1), { run: taken }); if (p.rare === 'legendary') taken.legends.push(p.more.perk); return p; }).filter((p) => !run?.signed?.includes(p.id)).map((p) => show(p, player, P.hire));
}
export function sign(crew, c, run = null) { const p = c.person; if (crew.id.includes(p.id) || run?.signed?.includes(p.id)) return -1; if (p.rare === 'legendary' && run) { run.legends ??= []; if (run.legends.includes(p.more.perk)) return -1; run.legends.push(p.more.perk); } if (run) (run.signed ??= []).push(p.id); return crew.join({ ...p, out: Math.max(0, p.out || 0), days: 0, earned: 0, mood: CALM }); } // a new start, also for a prisoner
// ---- pods and prisoners. people: from crew.who(i) of a ship that was lost (after() in staff.js says who got out)
export const WAYS = { exu: .35, gfd: .3, jsn: .5, spc: .8, nmb: .5, uic: .6, cng: .3, mma: .05, asi: 0 }; // chance that somebody of this faction wants to stay with the ship that pulled the pod in. The Reach does not change its mind, and the ASI has nobody
export const stays = (p, { like = 0, seed = 1 } = {}) => dice(hash(p.id, seed + 71))() < Math.min(.95, Math.max(0, (WAYS[p.home] ?? .4) * (1 + like)));
// somebody in a pod of another ship (branch westerlund-rescue). thanks: the player saved them, so they ask no fee
export function fromPod({ kind = null, faction = 'exu', thanks = false }, key, { run = null, player = null } = {}) { const c = show(born(faction, hash(text(`pod/${faction}/${key}`), 3), { kind, run }), player); return { ...c, fee: thanks ? 0 : c.fee }; }
// a prisoner: { person, days, fair: 0..1 }. Good treatment and time win people over, a hard cell never does
export function hold(H, days, fair = 1) { H.fair = (H.fair * H.days + fair * days) / Math.max(1, H.days + days); H.days += days; return H; }
export const won = (H) => H.fair >= .5 && H.days >= 60 && dice(hash(H.person.id, 83))() < (WAYS[H.person.home] ?? .4) * H.fair * Math.min(1.5, H.days / 120);
export { EXPERT, DEPT, KIND, nameOf };
