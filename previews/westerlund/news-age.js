// How old the news of a faction is at each dock. Pure. A dock holds one number for each faction: the last day of its home whose files somebody brought. Tests: ships-log.test.mjs. Plan: docs/tasks/westerlund-names-and-news.md, part 4
//   bring(A, p, f, day)       somebody brings the files that the home of f had on that day. An older day changes nothing
//   freight(A, p, f, today, days)    a freighter from home comes to an own place. days: its way, null: the road is cut, so nobody comes
//   guild(A, p, f, today, days)      the Spacers Guild brings the news of f to a free port or a place of its own
//   due(p, today, each)       true on the days on which such a ship comes to p
//   price(o)                  credits for news. o: { gain: days that the buyer is behind, or null: it knows nothing yet, age, rel, own: the seller speaks of its own ships, free: a free port }. null: no deal
//   fade(age)                 how strong a mark on the map still is, 1 to 0
// A: { place: { faction: day } }
import { word } from './game-core.js';
// every number is a sample. each: days between two ships that bring news. late: freight: days to load and to unload; the Guild: it first sells to who pays most
export const ROAD = { each: 24, late: 8 }, GUILD = { each: 18, late: 16 };
export const PRICE = { base: 1800, full: 45, half: 60, least: 100, own: 1.5, free: 1.4, by: { own: 0, ally: .5, trade: .8, none: 1.2 } }; // full: days behind that cost the whole price. half: news that is so old costs half. by: the standing. Nobody sells to an enemy, nor when it is cold between you
export const FADE = 120;                                                    // days until a mark is gone
export function bring(A, p, f, day) { if (!Number.isFinite(day)) return false; const P = (A[p] ??= {}); if ((P[f] ?? -Infinity) >= day) return false; P[f] = day; return true; }
export const freight = (A, p, f, today, days) => days != null && bring(A, p, f, Math.max(0, today - days - ROAD.late));
export const guild = (A, p, f, today, days) => days != null && bring(A, p, f, Math.max(0, today - days - GUILD.late));
export const due = (p, today, each) => (today + word(p)) % each === 0;
export function price({ gain = null, age, rel, own = false, free = false }) { const k = free ? PRICE.by.none : PRICE.by[rel]; if (k == null) return null; const n = PRICE.base * (gain == null ? 1 : Math.min(1, Math.max(.15, gain / PRICE.full))) * .5 ** (age / PRICE.half) * k * (own ? PRICE.own : 1) * (free ? PRICE.free : 1); return k ? Math.max(PRICE.least, Math.round(n / 50) * 50) : 0; }
export const fade = (age) => Math.round(Math.max(0, 1 - age / FADE) * 100) / 100;
