// What the game page gets of the hexagons and of the word before a choice. It hangs on the page from the outside: game.js calls look(page) after each drawing, and nothing else
//   the faction hexagon   at a port that lets the player in, at the right of the panel
//   the enemy's hexagon   in a meeting, when the host sends a guess (view.me.meet.chart, made by foeChart of radar.js). Without it nothing is drawn
//   the word              on each button that carries an act (data-do of game-panels.js): hover, keyboard focus, or the first touch. The second touch does it
import { faction, ship, mount } from './radar.js';
import { factionRadar } from './radar-powers.js';
import { judged } from './foresee-acts.js';
import { named } from './foresee-names.js';
import { data } from './game-panels.js';
const WAIT = 140, MOST = 3; // ms before the world is asked, and lines at most
const left = (l) => l.slice(MOST).reduce((n, q) => n + 1 + (q.more?.length || 0), 0); // powers without a line
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
// the act behind a button: [system, act, data], or null
export function actOf(text, form = {}) {
  const [k, a, b, c] = (text || '').split('|'); if (k === 'x') { try { return judged(a, b) ? [a, b, data(a, b, c, form)] : null; } catch { return null; } }
  if (k === 'buy') return ['trade', 'buy', { good: a, kg: +b }]; if (k === 'sell') return ['trade', 'sell', { good: a, kg: 1e12 }]; if (k === 'gate') return a === 'slip' ? ['me', 'gate', { how: a }] : null; return k === 'me' && a !== 'gate' && judged('me', a) ? ['me', a, {}] : null;
}
export function onPage(page, hud) {
  if (!document.querySelector('link[href="radar.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'radar.css' }));
  const box = document.createElement('section'), tip = document.createElement('div'), foe = document.createElement('section'); box.className = 'radar powers'; foe.className = 'radar foe'; foe.setAttribute('aria-label', 'Your ship and the other ship'); tip.className = 'before'; tip.id = 'before'; tip.setAttribute('role', 'status'); hud.append(box, foe, tip);
  let pick = null, on = null, timer = 0, turn = 0, cache = new Map(), view = null, armed = null; const chart = mount(box, faction, { go: (_, f) => { pick = f; look(); } });
  const both = mount(foe, (d, o) => (d ? ship(d.r, { ...o, other: d.chart }) : '')), own = new WeakMap(), form = () => Object.fromEntries([...page.sheet.querySelectorAll('input[name],select[name]')].map((q) => [q.name, q.value])), off = () => { clearTimeout(timer); turn++; on?.removeAttribute('aria-describedby'); on = null; tip.className = 'before'; tip.replaceChildren(); };
  const ask = async (a) => { const key = JSON.stringify(a); if (!cache.has(key)) cache.set(key, page.host.call('foresee', { id: a[0], name: a[1], o: a[2] }).catch(() => [])); return cache.get(key); };
  // under the button, or over it when there is no room. The sheet is 1920 x 1080
  function put(b, l) {
    tip.innerHTML = l.slice(0, MOST).map((q) => `<p class="${q.sign > 0 ? 'good' : q.sign ? 'bad' : 'both'}"><i aria-hidden="true">${q.sign > 0 ? '+' : q.sign ? '−' : '±'}</i><span>${q.who ? `<b>${esc(q.who)}, from ${esc(named(q.faction))}</b><br>` : ''}${esc(q.text)}</span></p>`).join('') + (l.length > MOST ? `<p class="low">${left(l)} more ${left(l) === 1 ? 'power has' : 'powers have'} a view on it.</p>` : '');
    const H = hud.getBoundingClientRect(), k = H.width / 1920, B = b.getBoundingClientRect(); tip.className = 'before on'; const h = tip.offsetHeight, y = (B.bottom - H.top) / k + 8; tip.style.left = `${Math.max(24, Math.min(1920 - 24 - tip.offsetWidth, (B.left - H.left) / k))}px`; tip.style.top = `${y + h > 1064 ? Math.max(8, (B.top - H.top) / k - h - 8) : y}px`; b.setAttribute('aria-describedby', 'before');
  }
  const show = (b, now = false) => { if (b === on && !now) return; off(); const a = b && !b.disabled && actOf(b.dataset.do, form()); if (!a) return; on = b; const me = turn; timer = setTimeout(async () => { const l = await ask(a); if (me === turn && b.isConnected && l.length) put(b, l); }, now ? 0 : WAIT); }, of = (e) => e.target.closest?.('[data-do]');
  page.sheet.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') show(of(e)); }); page.sheet.addEventListener('pointerleave', off); page.sheet.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) show(of(e)); }); page.sheet.addEventListener('focusout', off);
  page.sheet.addEventListener('click', async (e) => { const b = of(e), a = b && e.pointerType === 'touch' && b !== armed && !b.disabled && actOf(b.dataset.do, form()); armed = null; if (!a) { off(); return; } e.stopPropagation(); e.preventDefault(); const l = await ask(a); if (!b.isConnected) return; armed = b; if (!l.length) { b.click(); return; } off(); on = b; put(b, l); }, true);
  function look() {
    const v = page.v, open = page.mode === 'here' && v?.me?.here?.welcome && v.moods?.here && !v.me.meet && !v.rescue?.call && !v.crew?.revolt && !v.life?.ask && !v.me.gate; if (v !== view) { view = v; cache = new Map(); off(); } else if (on && !on.isConnected) off();
    const meet = v?.me?.meet, chart2 = page.mode === 'here' && !v?.pirates?.talk && meet?.chart || null; if (!chart2) { foe.hidden = true; both.set(null); } else if (own.has(v)) { foe.hidden = false; both.set({ r: own.get(v), chart: chart2 }); } else page.host.call('radar').then((r) => { if (r) { own.set(v, r); if (page.v === v) look(); } }, () => { /* no chart, the panel is enough */ });
    box.hidden = !open; if (!open) { pick = null; return; } if (pick && !v.moods.seen[pick]) pick = null; chart.set(factionRadar(v, pick));
  }
  return { look };
}
