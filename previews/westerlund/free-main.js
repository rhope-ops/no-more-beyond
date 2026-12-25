// The free second version of the interface: one idea, the log line.
//   const unmount = await mount(el, 5);   el: an empty box with a size. The screen follows its size. unmount() stops everything and leaves el as it was
// Screens so far: 5 one star system, 11 trade in a port, 29 the plan of a fight
import { image, rope, mix, ease, clamp } from './free-kit.js';
const battle = (k) => () => import('./free-battle.js').then((m) => m[k]);
const SCREENS = { 5: () => import('./free-map.js').then((m) => m.Chart), 11: () => import('./free-trade.js').then((m) => m.Trade), 28: battle('Before'), 29: () => import('./free-fight.js').then((m) => m.Fight), 30: battle('Many'), 31: () => import('./free-fight.js').then((m) => m.Film), 32: battle('After') };
export const NUMBERS = Object.keys(SCREENS).map(Number);
let css; const style = () => (css ??= new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./free.css', import.meta.url).href; l.onload = l.onerror = ok; document.head.append(l); }));

export async function mount(el, n = 5) {
  let now = null, gone = false, busy = false; const root = document.createElement('div'); root.className = 'fl'; root.tabIndex = 0; el.append(root); await style(); await Promise.all(['500 17px "FL Work"', '600 17px "FL Work"', 'italic 17px "FL Chart"'].map((f) => document.fonts.load(f))).catch(() => {});
  const key = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || !now || busy) return; if (now.key(e)) { e.preventDefault(); e.stopPropagation(); } }; root.addEventListener('keydown', key);
  const make = async (k) => { const C = await SCREENS[k](), s = new C(root, go); await image(s.bg.src.split('/').pop()).catch(() => {}); if (gone) { s.free(); return null; } s.fit(); return s; };
  // from one screen to the next: the old one falls towards the point that you chose, the new one comes up out of it, and the rope stays and only runs to its new length
  async function go(k, at) { if (busy || !SCREENS[k]) return; busy = true; const was = now, s = await make(k); if (!s) return; now = s; if (was) { const a = was.line(), b = s.line(), still = matchMedia('(prefers-reduced-motion: reduce)').matches, c = document.createElement('canvas'); c.width = root.clientWidth; c.height = root.clientHeight; root.append(c); const g = c.getContext('2d'), back = k < (was.n || 0), from = at ? `${at[0]}px ${at[1]}px` : '50% 45%'; was.el.style.transformOrigin = from; s.el.style.opacity = 0;
      await new Promise((done) => s.run(still ? 1 : 760, (p) => { const q = ease(p), y = mix(a.y * was.u, b.y * s.u, q); was.el.style.opacity = 1 - clamp(p * 1.5); was.el.style.transform = `scale(${back ? 1 - .3 * q : 1 + 1.9 * q * q})`; s.el.style.opacity = clamp(p * 1.9 - .5); s.el.style.transform = `scale(${mix(back ? 1.12 : .94, 1, q)})`; g.clearRect(0, 0, c.width, c.height); rope(g, [[mix(a.x0 * was.u, b.x0 * s.u, q), y], [mix(a.x1 * was.u, b.x1 * s.u, q), y]], { w: 4.4 }); }, done)); c.remove(); was.free(); s.el.style.transform = ''; s.el.style.opacity = ''; } s.n = k; busy = false; if (gone) s.free(); else if (was) root.dispatchEvent(new CustomEvent('free-screen', { detail: k, bubbles: true })); }
  await go(n); const see = new ResizeObserver(() => { if (now && !busy && !gone) now.fit(); }); see.observe(root); document.fonts.ready.then(() => { if (now && !gone) now.fit(); }); root.focus({ preventScroll: true }); root.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) root.focus({ preventScroll: true }); });
  root.go = go; return () => { gone = true; see.disconnect(); root.removeEventListener('keydown', key); now?.free(); now = null; root.remove(); };
}
