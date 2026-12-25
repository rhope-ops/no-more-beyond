// g.paid: what the player paid for a kg. The world behind the screens of screens.html: the real rules, a new game (seed 7) on its fourth day for each screen. The ship flew to Sable, bought rare metals and machine parts there, and came home to South Shoal. Nothing is saved
import { create } from './game-systems.js';
export const game = () => { const g = create({ seed: 7 }); const ride = (to) => { g.act('me', 'go', { to, toll: true }); for (let i = 0; i < 9 && g.view().me.trip; i++) g.act('me', 'on', {}); }; ride('p12'); g.paid = {}; for (const [good, kg] of [['rare', 9000], ['parts', 120000]]) { g.paid[good] = g.ask('trade', 'quote', { at: 'p12', good, kg }) / kg; g.act('trade', 'buy', { good, kg }); } ride('p3'); return g; };
// the same world in a worker: far(acts, asks) gives { r, v, a } (screens-worker.js). For acts that move the days, because a day is work
let worker = null, n = 0; const waits = new Map();
export const far = (acts, asks) => new Promise((ok) => { if (!worker) { worker = new Worker(new URL('./screens-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { waits.get(data.id)?.(data); waits.delete(data.id); }; } waits.set(++n, ok); if (acts) worker.postMessage({ id: n, acts, asks }); });
// work that can wait, in pieces: each step of the generator runs when nothing else does. It gives back what stops it
export const later = (steps) => { let on = true; const go = () => { if (!on) return; const t = performance.now(); let q; do q = steps.next(); while (!q.done && performance.now() - t < 6); if (!q.done) setTimeout(go, 12); }; setTimeout(go, 120); return () => { on = false; }; };
// what the player did on a trip, for the next screen of the same trip (8, 9, 10). It is taken one time
export const trip = { acts: null, take() { const l = this.acts; this.acts = null; return l; } };
