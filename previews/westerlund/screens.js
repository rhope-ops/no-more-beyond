// The page with all 32 screens of the game (screens.html): one stage, a switch with three states for each screen: "Now" (a stored picture of the present screen), "FF" (screens-<name>.js) and "FF free" (free-main.js)
//   a screen of FF: export default (el) => close()     it gets the empty stage and gives back what takes it away
//   a free screen: mount(el, number) => close(), from free-main.js. If it is missing or fails, the stage says so
// Keys: Left and Right for the screens, 1 2 3 for the switch, L for the list. The address keeps the place: #11/ff
const T = (id, name, file) => ({ id, name, file }), NOW = new Set(['system', 'trade', 'plan']);
export const GROUPS = [
  ['Start', [T('title', 'Title'), T('begin', 'New game'), T('saves', 'Saved games and settings')]],
  ['Maps', [T('systems', 'All star systems'), T('system', 'One star system', 'system'), T('world', 'A world and its hexes'), T('field', 'A field of rocks')]],
  ['Travel', [T('trip', 'Plan of a trip'), T('way', 'On the way'), T('stop', 'A stop on the way')]],
  ['Port', [T('trade', 'Trade', 'trade'), T('stores', 'Ship and stores'), T('crew', 'Crew'), T('law', 'Law'), T('yard', 'Yard and ship builder'), T('lab', 'Laboratory'), T('work', 'Work'), T('powers', 'Factions and leaders'), T('holdings', 'Holdings')]],
  ['Found', [T('search', 'Search'), T('wrecks', 'Wrecks and salvage'), T('works', 'Structures'), T('rescue', 'Pod, rescue and tow')]],
  ['Talk', [T('talk', 'A deal'), T('xeno', 'A Xenoform')]],
  ['Ship', [T('hub', 'Your ship'), T('room', 'One room')]],
  ['Fight', [T('before', 'Before the fight'), T('plan', 'Fight plan', 'plan'), T('large', 'A large battle'), T('film', 'Ten seconds run'), T('after', 'After the fight')]],
];
export const ALL = GROUPS.flatMap(([, l]) => l); ALL.forEach((q, i) => { q.n = i + 1; });
const WAYS = [['now', 'Now'], ['ff', 'FF'], ['free', 'FF free']], $ = (q) => document.querySelector(q);
let at = 4, way = 'ff', close = null, turn = 0;
async function show() {
  const me = ++turn, q = ALL[at], stage = $('#stage'); try { close?.(); } catch (x) { console.error(x); } close = null; const el = document.createElement('div'); Object.assign(el.style, { position: 'absolute', inset: '0' }); stage.replaceChildren(el); history.replaceState(null, '', `#${q.n}/${way}`); shell();
  const none = (t = 'Not built yet.') => { el.innerHTML = `<p class="ffs-none">${t}</p>`; el.firstChild.className = 'ffs-none'; stage.replaceChildren(...el.children); };
  try {
    if (way === 'now') { if (!NOW.has(q.id)) return none('No picture yet.'); const i = new Image(); i.className = 'ffs-now'; i.alt = `${q.name}, as it is now`; i.src = `stills/screens/now-${q.id}.jpg`; stage.replaceChildren(i); return; }
    let f; if (way === 'ff') { if (!q.file) return none(); f = (await import(`./screens-${q.file}.js`)).default; } else { const m = await import('./free-main.js'); f = (d) => m.mount(d, q.n); }
    if (me !== turn) return; const off = await f(el); if (me !== turn) { off?.(); return; } close = off || null;
  } catch (x) { if (way === 'ff') console.error(x); if (me === turn) none(); }
}
function shell() {
  const q = ALL[at]; $('#shell').innerHTML = `<button class="step" data-go="-1" aria-label="Previous screen">‹</button><button class="step" data-go="1" aria-label="Next screen">›</button><span class="name">${q.name}<span>${q.n} of ${ALL.length}</span></span><button data-list>All screens</button><span class="ways" role="group" aria-label="Version">${WAYS.map(([k, n]) => `<button data-way="${k}" aria-pressed="${k === way}">${n}</button>`).join('')}</span>`;
  $('#list').innerHTML = GROUPS.map(([n, l]) => `<section><h2>${n}</h2>${l.map((s) => `<button data-at="${s.n - 1}" class="${s.file ? '' : 'later'}"${s.n - 1 === at ? ' aria-current="true"' : ''}><i>${s.n}</i>${s.name}</button>`).join('')}</section>`).join('');
}
const list = (on = $('#list').hidden) => { $('#list').hidden = !on; if (on) $('#list [aria-current]')?.focus(); };
const step = (d) => { at = (at + d + ALL.length) % ALL.length; show(); };
document.addEventListener('click', (e) => { const b = e.target.closest('#shell button,#list button'); if (!b) return; const d = b.dataset; if (d.go) step(+d.go); else if (d.way) { way = d.way; show(); } else if (d.at) { at = +d.at; list(false); show(); } else list(); b.blur(); });
document.addEventListener('keydown', (e) => { if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return; const k = e.key; if (k === 'ArrowRight') step(1); else if (k === 'ArrowLeft') step(-1); else if ('123'.includes(k)) { way = WAYS[k - 1][0]; show(); } else if (k === 'l' || k === 'L') list(); else if (k === 'Escape') list(false); else return; e.preventDefault(); });
const read = () => { const m = /^#(\d+)(?:\/(\w+))?/.exec(location.hash); if (!m) return false; at = Math.max(0, Math.min(ALL.length - 1, m[1] - 1)); if (WAYS.some(([k]) => k === m[2])) way = m[2]; return true; };
addEventListener('hashchange', () => { if (read()) show(); }); const had = read(); show(); if (!had) list(true);
