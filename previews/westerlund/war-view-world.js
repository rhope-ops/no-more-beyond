// The true world of the game (game-core.js with all its systems), in its own thread, so that a slow day never stops the picture. in: { n, seed, skip } starts a world and lets `skip` days pass, { n } runs the next day. out: { n, s: the day as war-view-traffic.js gives it. The first one also has looks (the colours of the worlds) and lies (what is in each hex) }
import { create } from './game-systems.js';
import { shot } from './war-view-traffic.js';
import { looksOf } from './sky-of.js';
import { base, grid, fields } from './game-hex.js';
export function world() {
  let g = null, last = null, events = [];
  const day = () => { events = []; g.days(1); if (g.w.fight) g.auto(); /* somebody attacked the ship of the player, who only watches here: the odds of the game decide */ return last = shot(g.w, 'y1', events, last); };
  return ({ seed, skip }) => { if (seed == null) return day(); g = create({ seed }); g.hear = (e) => { events.push(e); }; last = shot(g.w, 'y1'); for (let i = 0; i < skip; i++) day(); return { ...last, looks: looksOf(g.w, 'y1'), lies: Object.fromEntries(fields(g.w, 'y1').map((f) => [f, grid(g.w, f).map((k) => [k, base(g.w, k).kind])])) }; };
}
if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof self.postMessage === 'function') { const run = world(); self.onmessage = ({ data }) => { try { self.postMessage({ n: data.n, s: run(data) }); } catch (e) { self.postMessage({ n: data.n, bad: String(e?.message || e) }); } }; self.postMessage({ n: 0 }); }
