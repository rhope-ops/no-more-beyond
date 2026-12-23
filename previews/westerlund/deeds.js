// Experience comes from what people did, and the player (the Maintainer, 2026-12-23). Pure.
//   const did = fought(battle.log, 0);                                    points of each department, 0 to 100. The fight must be made with record: true
//   earn(crew, b, did, { key: foeKey(foe), danger: danger(own, foe) });   b from aboard() in staff.js. Call it after after(): the dead learn nothing
//   player.earn(did, { key, danger })
// Every number is a sample, if the line does not say who decided it
import { DEPT, levelAt, capOf, rateOf, need } from './people.js';
import { NEEDS, DEPARTMENTS } from './staff.js';
import { STRENGTH, MATCH } from './strength.js';

export const PRESENT = 10, MOST = 100; // points for everybody who was there. The most that one department gets for one fight, so a long fight is no farm
export const TIMES = 3;                // so often one kind of order counts in a fight. An order that failed never counts
const POINTS = { // what an entry of the log is worth, for the side that did it. mine: it stands at my ship, foe: it stands at the other one
  mine: { 'order:dodge': { helm: 12 }, 'order:roll': { helm: 12 }, 'order:burn': { helm: 8 }, 'order:turn': { helm: 6 }, 'order:flee': { helm: 20 }, 'order:scan': { sensors: 25 }, 'order:decoy': { sensors: 12 }, 'order:barrage': { gunnery: 5, command: 4 }, 'order:overcharge': { engineering: 15, command: 6 }, 'order:vent': { engineering: 15 }, 'order:drop': { engineering: 8, command: 4 }, 'order:seal': { control: 10 }, 'order:board': { marines: 40, deck: 20 }, 'order:missiles': { deck: 6 }, flak: { gunnery: 1 }, hit: { control: 4, engineering: 2 }, lost: { control: 8, engineering: 4 }, arrive: { control: 5 }, 'crew:hurt': { medical: 6 }, 'crew:down': { medical: 6 }, 'crew:dead': { medical: 6 } },
  foe: { hit: { gunnery: 3, sensors: 1 }, lost: { gunnery: 12, command: 6, sensors: 3 } },
};
export function fought(log, k) {
  const did = Object.fromEntries(DEPT.map((d) => [d, PRESENT])), times = {}, put = (o) => { for (const d in o) did[d] += o[d]; };
  for (const e of log) if (!e.failed && !(e.do && e.side === k && (times[e.do] = (times[e.do] || 0) + 1) > TIMES)) put(POINTS[e.side === k ? 'mine' : 'foe'][e.do ? `${e.kind}:${e.do}` : e.kind === 'crew' ? `crew:${e.state}` : e.kind]);
  for (const e of log) if (e.kind === 'aboard' && e.lost && e.side === k) put({ marines: 60 }); const end = log.findLast((e) => e.kind === 'over'); if (end?.side === k) { put({ command: 40, helm: 10 }); if (end.how === 'capture') put({ marines: 40 }); }
  for (const d in did) did[d] = Math.min(MOST, did[d]); return did;
}
// work without a fight. More jobs come with the economy
export const JOBS = { mine: { deck: 40, sensors: 15, helm: 10, engineering: 10 }, haul: { deck: 30, helm: 15 }, tow: { helm: 40, deck: 20, engineering: 15 }, rescue: { medical: 50, helm: 20, deck: 20 }, refit: { engineering: 40, control: 25 }, survey: { sensors: 45, helm: 15 } };

// ---- what a deed is worth. Easy targets and repeated jobs give almost nothing (the Maintainer)
export const power = (ship) => (STRENGTH[ship.fleet]?.worth ?? 1) * MATCH ** ship.cls;                                                    // in small Union ships. A side with more ships: add them
export const danger = (own, foe) => Math.max(0, Math.min(2, (foe / own - .25) / .75));                                                 // a foe with a quarter of my strength teaches nothing, an even one 1
export const foeKey = (ship) => `fight ${ship.fleet} ${ship.cls}`;
export const STALE = .5, FADE = .8, LEAST = .05;                                                                                       // each repeat halves the worth. Each other thing that is done brings a fifth of it back
export function fresh(seen, key) { const n = seen[key] || 0; for (const k in seen) if (k !== key) { seen[k] = Math.round(seen[k] * FADE * 1000) / 1000; if (seen[k] < .05) delete seen[k]; } seen[key] = Math.min(9, Math.round((n + 1) * 1000) / 1000); return Math.max(LEAST, STALE ** n); }
export function earn(crew, b, did, { key, danger: d = 1 }) {
  if (b.paid) throw new Error('This deed is paid already.'); b.paid = true; const x = d * fresh(crew.seen, key), all = {}; for (const q of DEPT) { const to = b.team[q] ? q : DEPARTMENTS[q].in; all[to] = Math.min(MOST, Math.max(PRESENT, (all[to] || 0) + (to === q ? did[q] || 0 : Math.max(0, (did[q] || 0) - PRESENT)))); } // who does the work of a closed department learns from it
  b.who.forEach((i, k) => { if (crew.out[i] >= 0) crew.learn(i, all[b.dept[k]] * x); }); return x; }

// ---- the player: the commander, who can also lead one department (the Maintainer). Not part of the crew: when the ship is lost the player leaves in a pod and keeps all of this. A plain object in a save, so that a later rule can carry it into the next run
export const BONUS = 3;                                                                                                                 // a free point every 3 levels, to use anywhere (the Maintainer)
export class Player {
  constructor(o = {}) { Object.assign(this, { name: '', kind: 'xeno', faction: 'nmb', xp: 0, did: {}, spent: {}, seen: {}, leads: null }, o); }
  get cap() { return capOf(this.kind, this.faction); }
  get level() { return levelAt(this.xp, this.cap); }
  get free() { return Math.floor(this.level / BONUS) - Object.values(this.spent).reduce((a, b) => a + b, 0); }
  skill(d) { return 2 + 4 * (levelAt(this.did[d] || 0, this.cap) - 1) / Math.max(1, this.cap - 1) + (this.spent[d] || 0); } // it grows with what the player does, and each free point is one step
  spend(d) { if (!DEPT.includes(d) || this.free < 1) return false; this.spent[d] = (this.spent[d] || 0) + 1; return true; }
  lead(d) { return { rank: NEEDS.findLastIndex((l) => this.level >= l), skill: this.skill(d) }; }
  // did: the points of the ship. The department that the player leads counts double, so the way to play shows in the skills
  earn(did, { key, danger: d = 1 }) { const x = d * fresh(this.seen, key) * rateOf(this.kind, this.faction), top = need(this.cap); let all = 0; for (const q of DEPT) { const p = (did[q] || 0) * x * (q === this.leads ? 2 : 1); this.did[q] = Math.min(top, Math.round((this.did[q] || 0) + p)); all = Math.max(all, p); } this.xp = Math.min(top, this.xp + Math.round(all)); return x; }
}
// ships: what the player commands, each with cls 0 to 3
export const title = (ships) => (ships.length > 5 ? 'Admiral' : ships.length > 1 ? 'Commander' : ships[0]?.cls > 0 ? 'Captain' : 'Pilot');
