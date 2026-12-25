// The page with all 32 screens of the game (screens.html): one stage, a switch with three states for each screen: "Now" (a stored picture of the present screen), "FF" (screens-<name>.js) and "FF free" (free-main.js)
//   a screen of FF: export default (el) => close()     it gets the empty stage and gives back what takes it away
//   a free screen: mount(el, number) => close(), from free-main.js. If it is missing or fails, the stage says so
// The list of the screens: screens-list.js. Keys: Left and Right for the screens, 1 2 3 for the switch, L for the list. The address keeps the place: #11/ff
import { GROUPS, ALL } from './screens-list.js';
// the game has no such screen, or shows it only in a state that a new game does not have
const NONE = new Set(['begin', 'saves', 'field', 'large', 'wrecks']);
export { ALL };
const WAYS = [['now', 'Now'], ['ff', 'FF'], ['free', 'FF free']], $ = (q) => document.querySelector(q);
let at = 4, way = 'ff', close = null, turn = 0;
// a screen that failed, or whose worker did: it goes away, and one button opens it again
function stopped() { turn++; try { close?.(); } catch (x) { console.error(x); } close = null; const p = document.createElement('p'), b = document.createElement('button'); p.className = 'ffs-none'; p.setAttribute('role', 'alert'); p.append('This screen stopped. ', b); b.textContent = 'Open it again'; b.onclick = () => show(); $('#stage').replaceChildren(p); }
addEventListener('ffs-broke', stopped);
async function show() {
  const me = ++turn, q = ALL[at], stage = $('#stage'); try { close?.(); } catch (x) { console.error(x); } close = null; const el = document.createElement('div'); Object.assign(el.style, { position: 'absolute', inset: '0' }); stage.replaceChildren(el); history.replaceState(null, '', `#${q.n}/${way}`); shell();
  const none = (t = 'Not built yet.') => { el.innerHTML = `<p class="ffs-none">${t}</p>`; el.firstChild.className = 'ffs-none'; stage.replaceChildren(...el.children); };
  try {
    if (way === 'now') { if (NONE.has(q.id)) return none(q.id === 'wrecks' ? 'The game shows this only at such a place. No picture yet.' : 'The game has no screen of its own for this now.'); const i = new Image(); i.className = 'ffs-now'; i.alt = `${q.name}, as it is now`; i.src = `stills/screens/now-${q.id}.jpg`; stage.replaceChildren(i); return; }
    let f; if (way === 'ff') { if (!q.file) return none(); f = (await import(`./screens-${q.file}.js`)).default; } else { const m = await import('./free-main.js'); f = (d) => m.mount(d, q.n); }
    if (me !== turn) return; const off = await f(el); if (me !== turn) { off?.(); return; } close = off || null;
  } catch (x) { if (way === 'ff') console.error(x); if (me === turn) (way === 'ff' ? stopped : none)(); }
}
function shell() {
  const q = ALL[at], f = document.activeElement?.closest('#shell button,#list button'), d = f?.dataset, same = f && (d.go ? `[data-go="${d.go}"]` : d.way ? `[data-way="${d.way}"]` : '[data-list]'); /* the button that was pressed keeps the focus */ $('#shell').innerHTML = `<button class="step" data-go="-1" aria-label="Previous screen">‹</button><button class="step" data-go="1" aria-label="Next screen">›</button><span class="name">${q.name}<span>${q.n} of ${ALL.length}</span></span><button data-list>All screens</button><span class="ways" role="group" aria-label="Version">${WAYS.map(([k, n]) => `<button data-way="${k}" aria-pressed="${k === way}">${n}</button>`).join('')}</span>`;
  $('#list').innerHTML = GROUPS.map(([n, l]) => `<section><h2>${n}</h2>${l.map((s) => `<button data-at="${s.n - 1}" class="${s.file ? '' : 'later'}"${s.n - 1 === at ? ' aria-current="true"' : ''}><i>${s.n}</i>${s.name}</button>`).join('')}</section>`).join('');
  if (same) $(`#shell ${same}`).focus();
}
const list = (on = $('#list').hidden) => { const was = $('#list').contains(document.activeElement); $('#list').hidden = !on; if (!on && was) $('#shell [data-list]').focus(); if (on) $('#list [aria-current]')?.focus(); };
const step = (d) => { at = (at + d + ALL.length) % ALL.length; show(); };
document.addEventListener('click', (e) => { const b = e.target.closest('#shell button,#list button'); if (!b) return; const d = b.dataset; if (d.go) step(+d.go); else if (d.way) { way = d.way; show(); } else if (d.at) { at = +d.at; list(false); show(); } else list(); });
document.addEventListener('keydown', (e) => { if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return; const k = e.key; if (k === 'ArrowRight') step(1); else if (k === 'ArrowLeft') step(-1); else if ('123'.includes(k)) { way = WAYS[k - 1][0]; show(); } else if (k === 'l' || k === 'L') list(); else if (k === 'Escape') list(false); else return; e.preventDefault(); });
const read = () => { const m = /^#(\d+)(?:\/(\w+))?/.exec(location.hash); if (!m) return false; at = Math.max(0, Math.min(ALL.length - 1, m[1] - 1)); if (WAYS.some(([k]) => k === m[2])) way = m[2]; return true; };
addEventListener('hashchange', () => { if (read()) show(); }); const had = read(); show(); if (!had) list(true);
