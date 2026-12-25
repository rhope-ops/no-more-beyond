// g.paid: what the player paid for a kg. The world behind the screens of screens.html: the real rules, a new game (seed 7) on its fourth day for each screen. The ship flew to Sable, bought rare metals and machine parts there, and came home to South Shoal. Nothing is saved
import { by } from './screens-list.js';
import { create } from './game-systems.js';
import { room } from './game-me.js';
// t of goods that a ship can take, and what is still free, in kg. The stores in its tanks take no space. The same on each screen
export const hold = (S) => ({ all: room({ ...S, hold: {} }), left: room(S) });
export const game = () => { const g = create({ seed: 7 }); const ride = (to) => { g.act('me', 'go', { to, toll: true }); for (let i = 0; i < 9 && g.view().me.trip; i++) g.act('me', 'on', {}); }; ride('p12'); g.paid = {}; for (const [good, kg] of [['rare', 9000], ['parts', 120000]]) { g.paid[good] = g.ask('trade', 'quote', { at: 'p12', good, kg }) / kg; g.act('trade', 'buy', { good, kg }); } ride('p3'); return g; };
// a trip that this screen does not show: round each ship that is no friend, and on
export const calm = (g) => { for (let i = 0; i < 6; i++) { const v = g.view(); if (v.life?.ask) g.act('life', 'choose', { do: v.life.ask.choices.some((c) => c.do === 'round' && c.ok) ? 'round' : 'on' }); else if (v.me.meet) { if (!g.act('me', 'pay', {}).ok) g.act('me', 'leave', {}); } else return; } };
export const fly = (g, to) => { let r = null; calm(g); for (let i = 0; i < 30 && g.view().me.at !== to; i++) { r = g.view().me.trip ? g.act('me', 'on', {}) : g.act('me', 'go', { to, toll: true }); if (!r.ok) break; calm(g); } return g.view().me.at === to ? { ok: true } : g.view().me.gate ? { ok: true, held: true } : r; };
// the same world in a worker: far(acts, asks) gives { r, v, a } (screens-worker.js). For acts that move the days, because a day is work
// A worker that stops never answers: the page takes the screen away and says so (screens.js)
export const broke = (why) => { console.error(why); dispatchEvent(new Event('ffs-broke')); };
export const helper = (url, take) => { const w = new Worker(url, { type: 'module' }); w.onmessage = ({ data }) => (data.broke ? broke(data.broke) : take(data)); w.onerror = (e) => { e.preventDefault(); broke(e.message || 'A worker did not start.'); }; w.onmessageerror = () => broke('A worker sent no answer.'); return w; };
let worker = null, n = 0; const waits = new Map(); globalThis.addEventListener?.('ffs-broke', () => { worker?.terminate(); worker = null; waits.clear(); });
export const far = (acts, asks) => new Promise((ok) => { worker ??= helper(new URL('./screens-worker.js', import.meta.url), (data) => { waits.get(data.id)?.(data); waits.delete(data.id); }); waits.set(++n, ok); if (acts) worker.postMessage({ id: n, acts, asks }); });
// a screen whose world moves on in the worker: q is its answer now; go(act, tell) does one act more after those before it and says what came of it; back() starts again
export async function past(base, asks = []) { const P = { base, acts: base, q: await far(base, asks), busy: false, said: '', bad: false, async go(k, one, tell, keep = true) { if (P.busy) return false; P.busy = true; P.said = ''; k.draw(); const next = [...P.acts, one], z = await far(next, asks); P.busy = false; if (!k.on) return false; P.bad = !z.r.ok; P.said = z.r.ok ? `${tell(z.r, z.v, P.q.v) || ''}${z.r.why === 'sign' ? ` ${z.r.ran ? `After ${z.r.ran} ${z.r.ran === 1 ? 'day' : 'days'} something` : 'Something'} needs you.` : ''}` : z.r.why; if (z.r.ok && keep) { P.acts = next; P.q = z; } k.draw(); return z.r.ok; }, async back(k) { P.busy = true; k.draw(); const z = await far(base, asks); Object.assign(P, { acts: base, q: z, busy: false, said: '' }); if (k.on) k.draw(); } }; return P; }
// what the player chose on the first screens: the number of the world
export const fresh = { seed: '' };
// work that can wait, in pieces: each step of the generator runs when nothing else does. It gives back what stops it
export const later = (steps) => { let on = true; const go = () => { if (!on) return; const t = performance.now(); let q; do q = steps.next(); while (!q.done && performance.now() - t < 6); if (!q.done) setTimeout(go, 12); }; setTimeout(go, 120); return () => { on = false; }; };
// what the player did on a trip, for the next screen of the same trip (8, 9, 10). It is taken one time
export const trip = { acts: null, take() { const l = this.acts; this.acts = null; return l; }, goal: null, aim() { const q = this.goal; this.goal = null; return q; } };
// opens screen 8 with this place or hex as its goal. name: what the button called it. base: the acts that made the world of the button
export const plan = (to, name, base = []) => { trip.goal = { to, name, base }; location.hash = `#${by('trip').n}/ff`; };
