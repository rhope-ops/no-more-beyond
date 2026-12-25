// The free second version of the interface: one idea, the log line.
//   const unmount = await mount(el, 5);   el: an empty box with a size. The screen follows its size. unmount() stops everything and leaves el as it was
// All 32 screens. Live 3D stands only behind 29 and 31; the others are one stored picture and two canvases
import { image, rope, mix, ease, clamp } from './free-kit.js';
const battle = (k) => () => import('./free-battle.js').then((m) => m[k]);
const stars = (k) => () => import('./free-stars.js').then((m) => m[k]);
const port = (k) => () => import('./free-port.js').then((m) => m[k]);
const town = (k) => () => import('./free-town.js').then((m) => m[k]);
const trip = (k) => () => import('./free-way.js').then((m) => m[k]);
const talk = (k) => () => import('./free-people.js').then((m) => m[k]);
const find = (k) => () => import('./free-find.js').then((m) => m[k]);
const start = (k) => () => import('./free-start.js').then((m) => m[k]);
const SCREENS = { 1: start('Title'), 2: start('Fresh'), 3: start('Kept'), 20: find('Search'), 21: find('Salvage'), 22: find('Works'), 23: find('Voice'), 24: talk('Deal'), 25: talk('Mute'), 26: talk('Hub'), 27: talk('Room'), 8: trip('Passage'), 9: trip('Way'), 10: trip('Stop'), 16: town('Lab'), 17: town('Work'), 18: town('Powers'), 19: town('Holdings'), 12: port('Stores'), 13: port('Crew'), 14: port('Law'), 15: port('Yard'), 4: stars('Stars'), 6: stars('World'), 7: stars('Deep'), 5: () => import('./free-map.js').then((m) => m.Chart), 11: () => import('./free-trade.js').then((m) => m.Trade), 28: battle('Before'), 29: () => import('./free-fight.js').then((m) => m.Fight), 30: battle('Many'), 31: () => import('./free-fight.js').then((m) => m.Film), 32: battle('After') };
export const NUMBERS = Object.keys(SCREENS).map(Number);
let css; const style = () => (css ??= new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./free.css', import.meta.url).href; l.onload = l.onerror = ok; document.head.append(l); }));

// one box holds one mount: a new one ends the one before it, also when that one is still on its way
const LIVE = new WeakMap();
export async function mount(el, n = 5) {
  LIVE.get(el)?.(); const off = () => { if (gone) return; gone = true; if (LIVE.get(el) === off) LIVE.delete(el); see?.disconnect(); root.removeEventListener('keydown', key); old?.free(); now?.free(); old = now = null; root.remove(); }; LIVE.set(el, off);
  let now = null, gone = false, busy = false, see = null, old = null; const root = document.createElement('div'); root.className = 'fl'; root.tabIndex = 0; el.append(root);
  const key = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || !now || busy) return; if (now.key(e)) { e.preventDefault(); e.stopPropagation(); } }; root.addEventListener('keydown', key);
  await style(); await Promise.all(['500 17px "FL Work"', '600 17px "FL Work"', 'italic 17px "FL Chart"'].map((f) => document.fonts.load(f))).catch(() => {});
  const make = async (k) => { const C = await SCREENS[k](), s = new C(root, go); s.el.style.pointerEvents = 'none'; await image(s.bg.src.split('/').pop()).catch(() => {}); if (gone) { s.free(); return null; } s.fit(); s.el.style.pointerEvents = ''; return s; }; // no pointer before the first fit()
  // from one screen to the next: the old one falls towards the point that you chose, the new one comes up out of it, and the rope stays and only runs to its new length
  async function go(k, at) { if (busy || !SCREENS[k]) return; busy = true; const was = now, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, s = await make(k); if (!s) return; s.el.style.opacity = was ? 0 : ''; const near = was && !calm && await was.leave?.(k).catch(() => false); if (gone) { s.free(); return; } old = was; now = s; if (was) { const a = was.line(), b = s.line(), still = calm, c = document.createElement('canvas'); c.width = root.clientWidth; c.height = root.clientHeight; root.append(c); const g = c.getContext('2d'), back = k < (was.n || 0), from = at ? `${at[0]}px ${at[1]}px` : '50% 45%'; was.el.style.transformOrigin = from; s.el.style.opacity = 0;
      await new Promise((done) => s.run(still ? 1 : near ? 420 : 760, (p) => { const q = ease(p), y = mix(a.y * was.u, b.y * s.u, q), y1 = mix((a.y1 ?? a.y) * was.u, (b.y1 ?? b.y) * s.u, q); was.el.style.opacity = 1 - clamp(p * 1.5); was.el.style.transform = near ? '' : `scale(${back ? 1 - .3 * q : 1 + 1.9 * q * q})`; s.el.style.opacity = clamp(p * 1.9 - .5); s.el.style.transform = near ? '' : `scale(${mix(back ? 1.12 : .94, 1, q)})`; g.clearRect(0, 0, c.width, c.height); rope(g, [[mix(a.x0 * was.u, b.x0 * s.u, q), y], [mix(a.x1 * was.u, b.x1 * s.u, q), y1]], { w: 4.4 }); }, done)); c.remove(); was.free(); old = null; s.el.style.transform = ''; s.el.style.opacity = ''; } s.n = k; busy = false; if (gone) s.free(); else if (was) root.dispatchEvent(new CustomEvent('free-screen', { detail: k, bubbles: true })); }
  root.go = go; if (!gone) await go(n); if (gone) return off; see = new ResizeObserver(() => { if (now && !busy && !gone) now.fit(); }); see.observe(root); document.fonts.ready.then(() => { if (now && !gone) now.fit(); }); root.focus({ preventScroll: true }); root.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) root.focus({ preventScroll: true }); });
  return off;
}
