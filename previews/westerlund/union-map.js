// The small map of the first order: 20 hexes between Relay Nine and the place. The player clicks a hex to fly there; what stands in a hex shows by listening or by scanning. Pure: rules and words. Used by union-mission.js; drawn by far-union.js
//   new Map20(seed, saved) .near() -> the hexes one flight away, .go(key, scan) -> { text, minutes }, .shows(key) -> null (nothing known) or { word, sure }, .others() -> ships that everybody sees or that a scan found
export const COLS = 5, ROWS = 4, HOME = '0,1', GOAL = '4,1', FLIGHT = 180; // FLIGHT: minutes for one hex, sample
const at = (k) => k.split(',').map(Number), key = (c, r) => `${c},${r}`, inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
// the hexes stand on a point, and each second column is half a hex lower
export const near = (k) => { const [c, r] = at(k), d = c % 2 ? [[1, 0], [1, 1], [-1, 0], [-1, 1], [0, 1], [0, -1]] : [[1, -1], [1, 0], [-1, -1], [-1, 0], [0, 1], [0, -1]]; return d.map(([x, y]) => [c + x, r + y]).filter(([x, y]) => inside(x, y)).map(([x, y]) => key(x, y)); };
export function far(a, b) { const seen = new Set([a]); let l = [a], n = 0; while (!l.includes(b)) { n++; l = [...new Set(l.flatMap(near))].filter((k) => !seen.has(k)); for (const k of l) seen.add(k); if (!l.length) return Infinity; } return n; }
// what a hex holds. heard: what a silent ear gets of it, found: what a scan shows, here: what the crew says when the ship is in it
export const THINGS = {
  quiet: { heard: 'quiet', found: 'empty', here: ['Nothing out here. The crew eats together for once.', 'Three hours of nothing. Somebody’s humming on the open channel.', 'Empty. Osei does the math on the fuel, twice.', 'Nothing. You can hear the pumps.', 'Still nothing. Brandt cleans the gun again.'] },
  road: { heard: 'voices', found: 'the liner road', here: 'Two liners are arguing about the price of water. Nothing else on the road.' },
  dust: { heard: 'quiet', found: 'dust', here: 'Dust ticks against the hull for an hour. Nobody’d see you in here, either.' },
  buoy: { heard: 'a beacon', found: 'an old beacon', here: 'An old picket line beacon is still reading out its number. It’s been at it for eleven years.' },
  rocks: { heard: 'quiet', found: 'rocks', here: 'Rocks. Big, slow, dark ones. Lindqvist counts to forty and gives up.' },
  tug: { heard: 'an engine', found: 'a tug', here: 'A tug with a busted light. The captain waves and keeps going.' },
  hulk: { heard: 'quiet', found: 'a hulk', here: 'Half a freighter, cold for years. Somebody painted a name on it. Somebody else scratched it off.' },
  goal: { heard: 'nothing at all', found: 'a dot that won’t answer', here: '' },
};
const SPREAD = ['road', 'road', 'dust', 'dust', 'buoy', 'rocks', 'rocks', 'tug', 'hulk', ...Array(9).fill('quiet')];
export class Map20 {
  constructor(seed, saved = null) {
    let x = seed * 48271 % 2147483647 || 1; const r = () => (x = x * 48271 % 2147483647) / 2147483647, l = [...SPREAD]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    this.what = new Map([[HOME, 'quiet'], [GOAL, 'goal']]); for (let c = 0; c < COLS; c++) for (let q = 0; q < ROWS; q++) { const k = key(c, q); if (!this.what.has(k)) this.what.set(k, l.pop()); } this.s = saved || { at: HOME, steps: 0, seen: { [HOME]: 2 } }; if (!saved) this.sense(1);
  }
  near() { return near(this.s.at); }
  sense(reach, level = 1) { for (const k of this.what.keys()) if (far(this.s.at, k) <= reach) this.s.seen[k] = Math.max(this.s.seen[k] || 0, level); }
  // the hex on the straight way to the goal
  next() { return this.near().sort((a, b) => far(a, GOAL) - far(b, GOAL) || (a < b ? -1 : 1))[0]; }
  go(k, scan) { const s = this.s; if (!this.near().includes(k)) return null; const first = (s.seen[k] || 0) < 3, id = this.what.get(k); s.at = k; s.steps++; s.seen[k] = 3; this.sense(1); if (scan) this.sense(2, 2); s.seen[k] = 3; return { minutes: FLIGHT, first, id, text: first ? [THINGS[id].here].flat()[(s.steps - 1) % [THINGS[id].here].flat().length] : 'You’ve been here before.' }; }
  shows(k) { const n = this.s.seen[k] || 0, t = THINGS[this.what.get(k)]; return !n ? null : { word: n === 1 ? t.heard : t.found, sure: n > 1 }; }
  left() { return far(this.s.at, GOAL); }
  // the liner and the tug move each time that you move: everybody uses the same hours
  others() { const n = this.s.steps, line = [key(0, 3), key(1, 2), key(2, 2), key(3, 1), key(3, 0), key(4, 0)], back = [key(4, 3), key(3, 2), key(2, 3), key(1, 3), key(0, 2)]; return [{ name: 'liner', k: line[n % line.length] }, { name: 'liner', k: back[n % back.length] }].filter((o) => (this.s.seen[o.k] || 0) >= 1); }
}
