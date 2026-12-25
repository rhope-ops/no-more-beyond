// The world behind the screens, away from the thread that draws (as game-worker.js does for the game). in: { id, acts: [[system, act, data]], asks: [[system, what, data]] }. A new game each time; out: { id, r: what the last act said, v: the view after it, a: the answers }
import { game } from './screens-world.js';
let next = game();
onmessage = ({ data: { id, acts, asks = [] } }) => { const g = next || game(); next = null; let r = null; for (const [s, n, d] of acts) { r = g.act(s, n, d); if (n === 'go') for (let i = 0; i < 9 && d.all && g.view().me.trip; i++) g.act('me', 'on', {}); } postMessage({ id, r, v: g.view(), a: asks.map(([s, n, d]) => g.ask(s, n, d)) }); next = game(); };
