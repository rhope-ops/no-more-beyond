// The world behind the screens, away from the thread that draws (as game-worker.js does for the game). in: { id, acts: [[system, act, data]], asks: [[system, what, data]] }. A new game each time; out: { id, r: what the last act said, v: the view after it, a: the answers }
// Three acts of its own: ['later'] the late world of screen 22, ['won'] the player calls the pirates near South Shoal and wins the fight, ['fly', place] a whole trip. ['new', { seed, bg, family }]: a new game with a background
import { regionOf } from './game-regions.js';
import { game, fly, hold } from './screens-world.js';
import { sentence } from './law.js'; // what a faction wants from the player: [['law', 'sentence', faction]]; the people and places of the work on offer: [['cast']]; the ways to places, or to those of the leads: [['ways', places or nothing]]; the days that each source of the search takes: [['leads']]; the names of the places of the leads: [['names']]
import { open as steps } from './run.js';
import { open, create, SYSTEMS } from './game-systems.js';
let next = game(), late = null;
const old = async () => open(late ??= await new Response(new Blob([Uint8Array.from(atob((await import('./screens-later.js')).default), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
const win = (g) => { g.act('life', 'choose', { do: 'call' }); g.act('me', 'fight', {}); const F = g.w.fight; g.end({ won: 0, lost: [F.sides[1][0]], fled: [], hurt: {}, absent: [] }); return { ok: true }; };
const begin = async ({ seed, bg, family }) => { const { default: story } = await import('./join-story.js'), g = create({ seed, systems: [...SYSTEMS, story] }); return [g, g.act('story', 'begin', { bg, family })]; };
// the way to a place or a hex, with what the plan of a trip says about it: [['road', place or hex]]. What the ship can take: [['hold']]
const road = (g, to) => { const W = g.ask('map', 'way', { ship: g.w.me.ship, to }), p = g.w.places[to]; return W?.stops ? { ...W, names: W.stops.map((q) => regionOf(g.w, q.hex)?.name || ''), name: p?.name, own: p?.own, field: g.ask('map', 'field', { f: (p?.hex || to).split(':')[0] })?.name } : null; };
onmessage = async ({ data }) => { try { await answer(data); } catch (e) { postMessage({ broke: e.stack || String(e) }); } };
async function answer({ id, acts, asks = [] }) {
  let g = next || game(), r = null; next = null;
  for (const [s, n, d] of acts) { if (s === 'later') g = await old(); else if (s === 'new') [g, r] = await begin(n); else if (s === 'won') r = win(g); else if (s === 'fly') r = fly(g, n); else { r = g.act(s, n, d); if (n === 'go') for (let i = 0; i < 9 && d.all && g.view().me.trip; i++) g.act('me', 'on', {}); } }
  const v = g.view(); postMessage({ id, r, v, a: asks.map(([s, n, d]) => (s === 'road' ? road(g, n) : s === 'hold' ? hold(g.w.ships[g.w.me.ship]) : s === 'cast' ? [...g.w.sys.quests.run, ...g.w.sys.quests.offers].map(({ key, cast, steps, i }) => ({ key, cast, steps, i })) : s === 'ways' ? Object.fromEntries((n || v.run.leads.map((q) => q.at)).map((to) => [to, v.me.ship ? g.ask('map', 'way', { ship: v.me.ship.id, to }) : null])) : s === 'names' ? Object.fromEntries(v.run.leads.map((q) => q.at).map((q) => [q, g.w.places[q]?.name])) : s === 'leads' ? Object.fromEntries(steps(g.w.sys.run.run, g.w.sys.run.state).map((q) => [q.id, q.source.days])) : s === 'law' ? sentence(g.w.sys.pirates.L, d, { name: 'player' }, g.w.day) : g.ask(s, n, d))) }); next = game();
}
