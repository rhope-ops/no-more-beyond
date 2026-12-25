// The kit of the FF screens (screens.html): a stored picture, and marks and text that lie on it in the perspective of its camera. No three.js here
//   const k = new Kit(el, shot, draw)     shot: a name in screens-shots.js; draw(k): gives the HTML of the screen and draws its marks. It runs again after k.draw() and after a new size
//   k.p([x, y, z])                        px of a point of the scene: [x, y, seen]. k.px([x, y, z]): px of one unit at that point. k.at(name): a stored point
//   k.ground(x, y)                        the point [x, z] of the plane under a point of the screen
//   k.html(text)                          the HTML of the screen. Then the marks:
//   k.ring(c, r, o), k.gauge(c, r, a, b)  a circle in the plane of the scene with its degrees; a part of it as a measure
//   k.path(points, o), k.arc(a, b, h)     a way in space. k.crosses(step, n): the grid of space. k.svg(text): anything else
//   labels: <button class="lb" data-pin="name" data-rank="2">. Each finds its own free place and a thin line to its thing. data-r: size of the thing in px; data-must: it is never hidden
//   k.no(x, y, text)                      a small number at a line. It stands there only when nothing else does
//   keys: each circle or path with the class "hit" is a stop of Tab, and Enter chooses it (its aria-label is its name). Not when a label with data-must does the same. Arrow keys go through a radiogroup
//   k.wall(selector)                      labels keep off these parts of the screen
import { SHOTS } from './screens-shots.js';
import { spread } from './one-place.js';
import { NAMES } from './intel-data.js';
import { clear } from './clear.js';
import { by } from './screens-list.js';
import { feeling } from './radar-powers.js';
export const num = (n) => Math.round(n).toLocaleString('en-US'), esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), clip = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), tons = (kg) => (Math.abs(kg) >= 1e5 ? num(kg / 1000) : (kg / 1000).toFixed(1)), many = (n, w, l = `${w}s`) => `${num(n)} ${n === 1 ? w : l}`, pc = (x) => `${Math.round(x * 100)} %`;
// days. The world counts from 0 and has years of 365 days. date(day of the world), onDay(v, n): the text for n days from now. The stops of ask('map', 'way') are days from now; those of v.me.trip are days of the world
export const date = (day) => day % 365 + 1, onDay = (v, n) => `Day ${date(v.day + n)}`;
// a faction is its colour and its name; the colours are those of FAC in show-charts-kit.js
export const FLAG = { gfd: '#dcb45c', exu: '#8cc09a', jsn: '#6b9ce0', nmb: '#e8e6df', spc: '#cf8f5a', mma: '#b58ba6', uic: '#7f8cff', asi: '#cfd6da', cng: '#8fd0cc', pir: '#a39a8c', free: '#a39a8c' }, who = (f, t = { ...NAMES, pir: 'Pirates', free: 'Free port' }[f]) => `<span class="who" style="--c:${FLAG[f] || '#a4b9ba'}">${esc(t)}</span>`, war = (v, f) => (v.me.standing[f]?.rel === 'war' ? ' <span class="war">at war</span>' : '');
const f1 = (x) => x.toFixed(1), TAU = Math.PI * 2, PIC = [1920, 1000];
export class Kit {
  constructor(el, shot, draw, act) {
    this.el = document.createElement('div'); this.el.className = 'ffs'; el.append(this.el); this.shot = SHOTS[shot]; this.make = draw; this.el.innerHTML = `<img class="pic" alt="" src="stills/screens/${shot}.jpg"><svg></svg><div class="on"></div>`; [this.pic, this.lines, this.on] = this.el.children;
    this.el.addEventListener('click', (q) => { const b = q.target.closest('[data-do]'); if (!b || b.disabled) return; const [n, ...a] = b.dataset.do.split('|'); if (n === 'to' && by(a[0])) { location.hash = `#${by(a[0]).n}/ff`; return; } if (n === 'needs') { this.sheet = !this.sheet; this.draw(); return; } act(n, ...a); });
    this.el.addEventListener('keydown', (q) => { if (q.key === 'Escape' && this.sheet) { this.sheet = false; this.draw(); q.preventDefault(); return; } const t = q.target; if ((q.key === 'Enter' || q.key === ' ') && t.matches?.('svg [data-do]')) { q.preventDefault(); t.dispatchEvent(new MouseEvent('click', { bubbles: true })); return; } const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[q.key], g = d && t.closest?.('[role=radio]')?.closest('[role=radiogroup]'); if (!g) return; q.preventDefault(); const l = [...g.querySelectorAll('[role=radio]:not(:disabled)')], id = l[(l.indexOf(t.closest('[role=radio]')) + d + l.length) % l.length].dataset.do, to = () => this.on.querySelector(`[role=radio][data-do="${CSS.escape(id)}"]`); to().focus(); to().click(); });
    this.el.addEventListener('pointerover', (q) => this.touch(q.target.closest?.('[data-over]')?.dataset.over ?? null)); this.el.addEventListener('focusin', (q) => { if (q.target.matches(':focus-visible')) this.touch(q.target.closest('[data-over]')?.dataset.over ?? null); });
    this.see = new ResizeObserver(() => this.draw()); this.see.observe(el); this.over = null; document.fonts.ready.then(() => this.on && this.draw()); /* the kit draws one time after the module has its own k */
  }
  touch(id) { if (id === this.over || this.busy /* the focus that draw() gives back is no new choice */) return; this.over = id; this.draw(); }
  close() { this.see.disconnect(); this.el.remove(); this.on = null; }
  size() { const { clientWidth: w, clientHeight: h } = this.el; Object.assign(this, { w, h, u: clip(Math.min(h / 895, w / 1700), .74, 2.4), z: Math.max(w / PIC[0], h / PIC[1]) }); this.dx = (w - PIC[0] * this.z) / 2; this.dy = (h - PIC[1] * this.z) / 2; this.el.style.setProperty('--u', this.u.toFixed(3)); Object.assign(this.pic.style, { width: `${PIC[0] * this.z}px`, height: `${PIC[1] * this.z}px`, left: `${this.dx}px`, top: `${this.dy}px` }); }
  at(n) { return this.shot.at[n]; }
  p([x, y, z]) { const m = this.shot.m, w = m[3] * x + m[7] * y + m[11] * z + m[15], a = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, b = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w; return [this.dx + (a + 1) / 2 * PIC[0] * this.z, this.dy + (1 - b) / 2 * PIC[1] * this.z, w > 0]; }
  // the point of the plane y = 0 under a point of the screen, or null
  ground(sx, sy) { const m = this.shot.m, a = ((sx - this.dx) / (PIC[0] * this.z)) * 2 - 1, b = 1 - (sy - this.dy) / (PIC[1] * this.z) * 2, A = m[0] - a * m[3], B = m[8] - a * m[11], C = a * m[15] - m[12], D = m[1] - b * m[3], E = m[9] - b * m[11], F = b * m[15] - m[13], q = A * E - B * D; if (Math.abs(q) < 1e-12) return null; const x = (C * E - B * F) / q, z = (A * F - C * D) / q; return m[3] * x + m[11] * z + m[15] > 0 ? [x, z] : null; }
  px([x, y, z]) { const m = this.shot.m; return Math.hypot(m[1], m[5], m[9]) * PIC[1] * this.z / 2 / Math.abs(m[3] * x + m[7] * y + m[11] * z + m[15]); }
  draw() {
    if (!this.on || this.busy || !this.el.clientWidth /* it was left before it was ready */) return; this.busy = true; this.size(); const f = document.activeElement, id = this.el.contains(f) && (f.dataset.do || f.dataset.key || f.dataset.pull), mark = this.lines.contains(f), same = (e) => [...e.querySelectorAll(`[data-do="${CSS.escape(id)}"],[data-key="${CSS.escape(id)}"]`)], nth = id && !mark ? same(this.on).indexOf(f) : 0 /* two controls can do the same */; this.out = []; this.nums = []; this.walls = ['.top']; this.soft = []; this.solid = []; this.on.innerHTML = ''; this.make(this); this.el.classList.toggle('sheeted', !!this.sheet); if (this.sheet) { this.on.firstElementChild.insertAdjacentHTML('beforeend', needs(this.v)); }
    if (id && !mark) { const l = same(this.on); (l[nth] || l[0])?.focus({ preventScroll: true }); } if (!this.sheet) this.place(); this.lines.innerHTML = this.out.join(''); if (!this.sheet) this.keys(mark && id); if (mark) same(this.lines)[0]?.focus({ preventScroll: true }); this.busy = false;
  }
  // the marks that a pointer can choose, for the keys too. now: the mark that has the focus
  keys(now) { const must = new Set([...this.on.querySelectorAll('button.lb[data-must]:not(.gone):not(:disabled)')].map((e) => e.dataset.do)); for (const e of this.lines.querySelectorAll('[data-do]')) { const id = e.dataset.do; if (must.has(id) && id !== now) continue; e.setAttribute('tabindex', 0); e.setAttribute('role', 'button'); if (!e.hasAttribute('aria-label')) e.setAttribute('aria-label', this.on.querySelector(`[data-do="${CSS.escape(id)}"]`)?.innerText.replace(/\s*\n\s*/g, ', ') || 'Choose'); } }
  html(t) { this.on.innerHTML = t; }
  svg(t) { this.out.push(t); }
  wall(q) { this.walls.push(q); }
  // a line through points of the scene; breaks where a point is behind the eye
  line(l) { let on = false, d = ''; for (const q of l) { const [x, y, ok] = this.p(q); if (!ok) { on = false; continue; } d += `${on ? 'L' : 'M'}${f1(x)} ${f1(y)}`; on = true; } return d; }
  path(l, { cls = 'way', soft = true, attr = '' } = {}) { const d = this.line(l); this.svg(`<path class="${cls}" ${cls.includes('run') ? 'pathLength="1"' : ''} ${attr} d="${d}"/>`); if (soft) this.soft.push({ l: this.thin(l), w: 5 }); return d; }
  // a line for the labels to keep off: few points are enough, and the search is much faster
  thin(l, n = 14) { const s = Math.max(1, Math.floor(l.length / n)); return l.filter((_, i) => i % s === 0 || i === l.length - 1).map((q) => this.p(q)).filter((q) => q[2] && q[0] > -200 && q[0] < this.w + 200 && q[1] > -200 && q[1] < this.h + 200); }
  // a way that rises over the plane, so that it reads as a way and not as a line on paper
  arc(a, b, h = .16, n = 40, side = [0, 1, 0]) { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * h; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = 4 * t * (1 - t) * d; return a.map((v, j) => v + (b[j] - v) * t + side[j] * s); }); }
  round(c, r, a = 0, b = TAU, y = 0) { const n = Math.max(8, Math.ceil(Math.abs(b - a) / TAU * 180)); return Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [c[0] + Math.cos(t) * r, c[1] + y, c[2] + Math.sin(t) * r]; }); }
  // o: { cls, ticks: degrees between two, long: each n-th is long, nums: degrees between two numbers, out: 1 or -1 }
  ring(c, r, { cls = 'hair', ticks = 0, long = 3, nums = 0, len = .035, word = (d) => `${String(d).padStart(3, '0')}` } = {}) {
    const l = this.round(c, r); this.path(l, { cls, soft: false }); if (cls !== 'hair') this.soft.push({ l: this.thin(l, 24), w: 2 }); /* a label may lie on a faint ring */ if (!ticks) return; let d = ''; for (let a = 0, i = 0; a < 360 - 1e-6; a += ticks, i++) { const t = (a - 90) / 360 * TAU, L = 1 + len * (i % long ? .5 : 1), [x, y, ok] = this.p([c[0] + Math.cos(t) * r, c[1], c[2] + Math.sin(t) * r]), [p, q, o2] = this.p([c[0] + Math.cos(t) * r * L, c[1], c[2] + Math.sin(t) * r * L]); if (ok && o2) d += `M${f1(x)} ${f1(y)}L${f1(p)} ${f1(q)}`; if (nums && a % nums === 0 && ok) { const [s, v] = this.p([c[0] + Math.cos(t) * r * (1 + len * 2.4), c[1], c[2] + Math.sin(t) * r * (1 + len * 2.4)]); this.no(s, v, word(a), true); } } this.svg(`<path class="${cls} hi" d="${d}"/>`);
  }
  // a measure on a ring: from a to b, 0 to 1 of the circle, beginning at the top of the picture. w: px
  gauge(c, r, a, b, w = 5, cls = 'band') { if (b - a < .001) return; this.svg(`<path class="${cls}" stroke-width="${f1(w * this.u)}" d="${this.line(this.round(c, r, (a - .25) * TAU, (b - .25) * TAU))}"/>`); }
  crosses(step, n, y = 0, mid = [0, 0], s = 4) { let d = ''; s *= this.u; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const [x, z, ok] = this.p([mid[0] + i * step, y, mid[1] + j * step]); if (ok && x > 0 && x < this.w && z > 0 && z < this.h) d += `M${f1(x - s)} ${f1(z)}h${f1(s * 2)}M${f1(x)} ${f1(z - s)}v${f1(s * 2)}`; } this.svg(`<path class="cross" d="${d}"/>`); }
  // corners round a chosen thing
  eye(x, y, r, cls = '', h = r) { const g = Math.max(4, Math.min(r, h) * .5); this.svg(`<path class="eye ${cls}" d="${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => `M${f1(x + a * r)} ${f1(y + b * (h - g))}V${f1(y + b * h)}H${f1(x + a * (r - g))}`).join('')}"/>`); }
  dot(x, y, r = 3, cls = '') { this.svg(`<circle class="dot ${cls}" cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * this.u)}"/>`); }
  no(x, y, t, mid = false, cls = '') { this.nums.push([x, y, t, mid, cls]); }
  ball(x, y, r) { this.solid.push([x, y, r]); }
  // the labels: first those that must stand, then the others, at last the small numbers where nothing is
  place() {
    const B = this.el.getBoundingClientRect(), box = (e) => { const b = e.getBoundingClientRect(); return [b.left - B.left, b.top - B.top, b.right - B.left, b.bottom - B.top]; }, walls = this.walls.flatMap((q) => [...this.on.querySelectorAll(q)]).map(box), pins = [...this.on.querySelectorAll('.lb[data-pin]')], where = this.pins || {}, words = [];
    for (const e of pins) { const q = where[e.dataset.pin]; if (!q) { e.classList.add('gone'); continue; } words.push({ id: e.dataset.pin, x: q[0], y: q[1], r: (q[2] || 4) + 2, box: [0, 0, e.offsetWidth + 2, e.offsetHeight], must: 'must' in e.dataset, rank: +e.dataset.rank || 0, e }); }
    const spots = spread(words, { free: [10, 10, this.w - 10, this.h - 10], walls, balls: this.solid, lines: this.soft, air: 5 * this.u }), taken = [...walls]; this.hidden = [];
    for (const q of words) { const s = spots.get(q.id); if (!s || s.hide || s.edge && !q.must) { q.e.classList.add('gone'); this.hidden.push(q.id); continue; } const R = s.rect; taken.push(R); q.e.style.transform = `translate(${f1(R[0])}px,${f1(R[1])}px)`;
      const left = R[0] > q.x, right = R[2] < q.x, X = left ? R[0] - 4 : right ? R[2] + 4 : clip(q.x, R[0] + 6, R[2] - 6), Y = left || right ? R[1] + Math.min(12 * this.u, (R[3] - R[1]) / 2) : R[1] > q.y ? R[1] - 2 : R[3] + 2, t = Math.atan2(Y - q.y, X - q.x), d = Math.hypot(X - q.x, Y - q.y); if (d > q.r + 20 * this.u) { const a = [q.x + Math.cos(t) * q.r, q.y + Math.sin(t) * q.r], bend = left ? X - Math.min(10, (X - a[0]) / 2) : right ? X + Math.min(10, (a[0] - X) / 2) : X; this.svg(`<path class="tie ${q.e.dataset.tie || ''}" d="M${f1(a[0])} ${f1(a[1])}L${f1(bend)} ${f1(Y)}H${f1(X)}"/>`); } }
    for (const [x, y, t, mid, cls] of this.nums) { const e = document.createElement('span'); e.className = `no ${cls}`; e.textContent = t; this.on.append(e); const w = e.offsetWidth, h = e.offsetHeight, a = mid ? x - w / 2 : x, b = y - h / 2, R = [a - 3, b, a + w + 3, b + h]; if (a < 6 || a + w > this.w - 6 || b < 4 || b + h > this.h - 4 || taken.some((k) => R[0] < k[2] && R[2] > k[0] && R[1] < k[3] && R[3] > k[1])) { e.remove(); continue; } taken.push(R); e.style.transform = `translate(${f1(a)}px,${f1(b)}px)`; }
  }
}
// the bar: where you are, what you have, where you can go. The same on each screen. at: the screen itself. What needs you is a sheet over the screen
const link = (id, name, at) => `<button data-do="to|${id}"${id === at ? ' class="on" aria-current="page"' : by(id)?.file ? '' : ' disabled'}>${name}</button>`;
export function bar(k, v, place, at) {
  k.v = v; const s = v.me.ship, st = v.supply?.stores?.length ? Math.min(...v.supply.stores.map((q) => q.days)) : null, n = clear(v).length;
  return `<header class="top"><b>${esc(place)}</b><span>Year ${2499 + Math.floor(v.day / 365)}, day ${date(v.day)}</span><span><b>${num(v.me.credits)}</b><span class="grey">credits</span></span>${s ? `<span><b>${num(s.hold.nevenite || 0)} kg</b><span class="grey">nevenite</span></span>` : ''}${st != null ? `<span${st < 10 ? ' class="bad"' : ''}><b>${many(st, 'day')}</b><span class="grey">of stores</span></span>` : ''}<nav class="end"><button data-do="needs" aria-expanded="${!!k.sheet}"${k.sheet ? ' class="on"' : ''}>What needs you <b>${n}</b></button>${link('system', 'Map', at)}${link('hub', 'Your ship', at)}${link('powers', 'Factions', at)}</nav></header>`;
}
// the row of a port: all that you can do there
export const foot = (at) => `<nav class="foot">${[['trade', 'Trade'], ['stores', 'Ship'], ['crew', 'Crew'], ['law', 'Law'], ['yard', 'Yard'], ['lab', 'Laboratory'], ['work', 'Work'], ['powers', 'Leaders'], ['holdings', 'Holdings']].map(([id, n]) => link(id, n, at)).join('')}</nav>`;
export const feel = (f, n, t, name) => `<div class="feel" style="--c:${FLAG[f]}">${who(f, name)}<i><u style="left:${50 + clip(n, -100, 100) / 2}%"></u></i><span class="r">${t}</span></div>`;
function needs(v) {
  const P = v.map.places[v.me.at], f = P?.own, l = clear(v), to = v.moods?.seen?.[f]?.to;
  return `<section class="sheet"><h2>What needs you</h2><div class="rows">${l.map((q) => `<div><span><b>${esc(q.says)}</b><br><span class="s">${esc(q.cause)}</span></span><span>${q.until != null ? `until day ${date(q.until)}` : ''}</span></div>`).join('') || '<div>Nothing.</div>'}</div>${f && f !== 'free' ? `<h2>What the ${esc(NAMES[f].replace(/^The /, ''))} feels</h2>${feel(f, v.me.standing[f].n, `<b>${feeling(clip(Math.round(v.me.standing[f].n / 25), -4, 4))}</b>`, 'You')}${Object.entries(to || {}).map(([q, n]) => feel(q, n * 25, v.war.wars.some((w) => w.includes(f) && w.includes(q)) ? '<span class="war">at war</span>' : feeling(clip(n, -4, 4)))).join('')}` : ''}</section>`;
}
