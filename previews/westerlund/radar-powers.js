// The numbers behind the faction hexagon, and what both charts share. Pure and small: the page loads it. Tests: radar.test.mjs
//   factionRadar(v, f)     only from the view, so it cannot tell what the player has not heard. f: which one, else the own or the one of the port
export const USUAL = .72; // where the line of a usual ship (or of "full") is, as a share of the way to the edge
export const SIDES = [['crew', 'Crew'], ['attack', 'Attack'], ['defence', 'Defence'], ['senses', 'Senses'], ['movement', 'Movement'], ['stores', 'Stores']]; // clockwise from the top
const clip = (n, a, b) => Math.max(a, Math.min(b, n));
const FS = ['exu', 'gfd', 'jsn', 'nmb', 'spc', 'uic', 'cng', 'asi', 'mma']; // one place for each, so that nobody moves between two charts
// who: { f, day, now, own, spokes: [{ f or 'me', feels -4..4 or null, back, day: of the news about back, war, tie }] }
export function factionRadar(v, f = null) {
  const m = v.moods; if (!m) return null; const own = v.me?.faction ?? null, L = v.leaders?.factions || {}, known = FS.filter((g) => m.seen[g]), pick = f && m.seen[f] ? f : m.here && own && m.seen[own] && m.here !== own && f == null ? own : m.here ?? (m.seen[own] ? own : known[0]); if (!pick || !m.seen[pick]) return { f: null, own, here: m.here, known: [], spokes: [] };
  const N = m.seen[pick], war = (a, b) => !!v.war?.wars?.some(([x, y]) => x === a && y === b || x === b && y === a), tie = (a, b) => m.ties.find((t) => t.a === a && t.b === b || t.a === b && t.b === a)?.kind ?? null, me = L[pick] ? clip(Math.round(L[pick].value / 25), -4, 4) : null;
  return { f: pick, own, here: m.here, now: pick === m.here, day: N.day, known: known.map((g) => ({ f: g, day: m.seen[g].day, now: g === m.here, on: g === pick, spokes: FS.filter((k) => k !== g && m.seen[g].to[k] != null).map((k) => m.seen[g].to[k]) })),
    spokes: [{ f: 'me', feels: me, back: null, day: null, war: v.me?.standing?.[pick]?.rel === 'war', tie: null }, ...FS.filter((g) => g !== pick && N.to[g] != null).map((g) => ({ f: g, feels: N.to[g], back: m.seen[g]?.to[pick] ?? null, day: m.seen[g]?.day ?? null, war: war(pick, g), tie: tie(pick, g) }))] };
}
export const STANCES = ['hate', 'strong dislike', 'dislike', 'a little dislike', 'no strong feeling', 'a little liking', 'liking', 'strong liking', 'trust'], feeling = (n) => STANCES[n + 4];
