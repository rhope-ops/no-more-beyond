// The kit of the new FF screens, by the rules of December 2026: one frame for every place, and everything else lies on the picture itself. No three.js here
//   const k = new Kit(root, { shots, act, make })
//     shots: name -> { src, m?, at?, cuts? }   a stored picture of 16:9. m: its camera (projection x inverse world, 16 numbers). at: points of the scene. cuts: things that come and go on it: { src, box: [x, y, w, h] as shares, far, lazy: it is loaded when it is shown for the first time, still: it only fades, way: guild-live.js can move it, so it changes at once while that draws }. lays: HTML of the layers in it (ff-hold.js)
//     act(name, ...args)                       somebody pressed [data-do="name|arg"], or Esc ('back'), or a click on the bare picture ('bare')
//     keys: { i: 'hold' }                      more keys and what they press
//     make(k)                                  fills the frame and puts the labels and marks. It runs at each k.draw()
//   k.go(shot, [x, y])                         the next picture. The old one comes closer round the point x, y (px) while the new one appears
//   k.frame({ tl, tr, bl, br })                the four corners, HTML. tl: where you are and the way back. tr: day, money, fuel. bl: your ship. br: what you touched, and the one main act
//   k.live({ id: text })                       new text for the elements [data-live=id]. Nothing else is touched, so prices can move each second and no focus is lost
//   k.p([x, y, z]), k.f([x, y])                px of a point of the scene [x, y, seen], and of a point of the picture (0 to 1). k.at(name): p() of a stored point
//   k.label({ id, at: [x, y, r], html, act, must, rank, cls, on })   words at a thing. Each finds its own free place and a thin line to its thing
//     home: [x, y] px, with fast: true words that always stand there, dot: true, a dot at the thing. loose: true, no line
//   k.clear([[x0, y0, x1, y1]])               shares of the picture where something flies now: words there go softly until it has passed
//   k.eye(x, y, r, cls), k.svg(text)           corners round a chosen thing; any other mark. k.ball(x, y, r): words keep off this
//   k.over(element)                            something that lies over the whole picture for a while (class film). It comes softly over the one before. k.over(null): it goes softly
//   k.shows([ids])                             which of the cuts stand in the picture now
// Text is never under 15 px. The whole frame grows with the window: k.u is 1 at 1920 x 1080
import { spread } from './one-place.js';
export const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), num = (n) => Math.round(n).toLocaleString('en-US'), clip = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const act = (what, text, o = {}) => `<button class="${o.link ? 'link' : 'act'}" data-do="${esc(what)}"${o.off ? ' disabled' : ''}>${esc(text)}${o.sub ? `<small${o.live ? ` data-live="${o.live}"` : ''}>${esc(o.sub)}</small>` : ''}</button>`;
const f1 = (x) => x.toFixed(1), CORNERS = ['tl', 'tr', 'bl', 'br'], FILM = 620;

const CUT = ([id, c]) => `<img alt="" class="cut${c.still ? ' still' : ''}${c.way ? ' way' : ''}${c.lazy ? ' fit' : ''}" data-cut="${id}" src="${c.src}" style="left:${c.box[0] * 100}%;top:${c.box[1] * 100}%;width:${c.box[2] * 100}%;height:${c.box[3] * 100}%">`;

export class Kit {
  constructor(root, { shots, act: call, make, keys = {} }) {
    Object.assign(this, { root, shots, call, make, seen: {}, words: [], balls: [], marks: '', cutsOn: [] }); root.classList.add('ff'); root.innerHTML = `<div class="pics"></div><svg class="marks" aria-hidden="true"></svg><svg class="hands"></svg><div class="on"></div>${CORNERS.map((c) => `<section class="corner ${c}"></section>`).join('')}`;
    [this.pics, this.lines, this.hands, this.on] = root.children; this.corner = Object.fromEntries(CORNERS.map((c) => [c, root.querySelector(`.${c}`)]));
    root.addEventListener('click', (q) => { const b = q.target.closest('[data-do]'); if (b) { if (!b.disabled) this.call(...b.dataset.do.split('|')); } else if (!q.target.closest('.corner')) this.call('bare'); });
    addEventListener('keydown', this.key = (q) => { const what = q.key === 'Escape' ? 'back' : !q.ctrlKey && !q.metaKey && !q.altKey && keys[q.key.toLowerCase()]; if (what) { q.preventDefault(); if (!q.repeat) this.call(what); } });
    this.see = new ResizeObserver(() => this.draw()); this.see.observe(root); document.fonts.ready.then(() => this.draw()); document.fonts.addEventListener('loadingdone', () => this.draw()); /* words are measured again with their real letters */
  }
  close() { this.see.disconnect(); removeEventListener('keydown', this.key); this.root.innerHTML = ''; }
  size() { const w = this.root.clientWidth, h = this.root.clientHeight; Object.assign(this, { w, h, u: clip(Math.min(w / 1920, h / 1080), 2 / 3, 2), z: Math.max(w / 16, h / 9) }); this.dx = (w - 16 * this.z) / 2; this.dy = (h - 9 * this.z) / 2; this.root.style.setProperty('--u', this.u.toFixed(4)); for (const e of this.pics.children) Object.assign(e.style, { left: `${this.dx}px`, top: `${this.dy}px`, width: `${16 * this.z}px`, height: `${9 * this.z}px` }); }
  get shot() { return this.shots[this.name]; }

  // ---- the picture
  go(name, from) {
    if (name === this.name) return; const old = this.pics.lastElementChild, s = this.shots[name], e = document.createElement('div'); this.name = name; e.className = 'pic'; this.cutsOn = [];
    e.innerHTML = `<img alt="" src="${s.src}">${Object.entries(s.cuts || {}).filter((q) => !q[1].lazy).sort((a, b) => b[1].far - a[1].far).map(CUT).join('')}${s.lays || ''}`; this.full = {}; this.pics.append(e); this.size();
    if (!old) return; const [x, y] = from || [this.w / 2, this.h / 2]; old.style.transformOrigin = `${x - this.dx}px ${y - this.dy}px`; old.classList.add('gone'); e.classList.add('new'); const img = e.firstElementChild, on = () => { e.classList.remove('new'); setTimeout(() => old.remove(), FILM); }; img.decode().then(on, on);
  }
  shows(ids) {
    const key = ids.join(), pic = this.pics.lastElementChild, cuts = this.shot?.cuts || {}; if (key === this.cutsOn.join() && this.cutsOn.length) return; this.cutsOn = ids;
    for (const id of ids) if (cuts[id]?.lazy && !pic.querySelector(`[data-cut="${id}"]`)) { [...pic.querySelectorAll('.cut'), pic.querySelector('img')].find((e, i, l) => i === l.length - 2 || l.length === 1).insertAdjacentHTML('afterend', CUT([id, cuts[id]])); const e = pic.querySelector(`[data-cut="${id}"]`), on = () => { if (this.cutsOn.includes(id)) e.classList.add('here'); }; e.dataset.late = 1; e.decode().then(on, on).finally(() => delete e.dataset.late); }
    for (const e of pic?.querySelectorAll('.cut') || []) { const id = e.dataset.cut, yes = ids.includes(id); if (yes && e.dataset.late) continue; if (!yes && cuts[id]?.lazy && e.classList.contains('here')) setTimeout(() => { if (!this.cutsOn.includes(id)) e.classList.remove('here'); }, 550); /* it stays under the one that comes, so nothing shines through */ else e.classList.toggle('here', yes); }
  }
  over(e) { const pic = this.pics.lastElementChild; for (const o of this.root.querySelectorAll('.pic>.film')) { if (!e) o.classList.remove('on'); setTimeout(() => o.remove(), 900); } if (!e) return; pic.append(e); void e.offsetWidth; e.classList.add('on'); }
  // how many of its layers each bay shows, { bay: n } (ff-hold.js). from: { bay: [dx, dy] } px, where its containers come from and go to. last: they leave now, so the way is new
  fill(o, from, last) { const p = this.pics.lastElementChild; for (const b in o) if (this.full[b] !== o[b]) { const l = [...p.querySelectorAll(`[data-lay^="${b}."]`)]; if (from?.[b] && (!this.full[b] || last)) { for (const e of l) { e.style.setProperty('--fx', `${from[b][0].toFixed(0)}px`); e.style.setProperty('--fy', `${from[b][1].toFixed(0)}px`); } void p.offsetWidth; } this.full[b] = o[b]; for (const e of l) e.classList.toggle('here', +e.dataset.lay.split('.')[1] < o[b]); } }
  f([x, y]) { return [this.dx + x * 16 * this.z, this.dy + y * 9 * this.z, true]; }
  p([x, y, z]) { const m = this.shot.m, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [...this.f([((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2]).slice(0, 2), w > 0]; }
  at(n) { const q = this.shot.at?.[n]; return q ? this.p(q) : null; }
  px([x, y, z]) { const m = this.shot.m; return Math.hypot(m[1], m[5], m[9]) * 4.5 * this.z / Math.abs(m[3] * x + m[7] * y + m[11] * z + m[15]); }

  // ---- the frame and the words. An element is only written again when its text is new, so nothing blinks and the keys stay where they are
  put(e, id, html) { if (this.seen[id] === html) return; this.seen[id] = html; const f = document.activeElement, key = e.contains(f) && f.dataset.do; e.innerHTML = html; if (key) (e.querySelector(`button[data-do="${CSS.escape(key)}"]:not(:disabled)`) || e.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true }); }
  frame(o) { for (const c of CORNERS) { const t = o[c] || ''; this.corner[c].classList.toggle('void', !t); this.put(this.corner[c], c, t); } }
  live(o) { for (const id in o) for (const e of this.root.querySelectorAll(`[data-live="${id}"]`)) if (e.textContent !== o[id]) e.textContent = o[id]; }
  label(o) { this.words.push(o); }
  svg(t) { this.marks += t; }
  ball(x, y, r) { this.balls.push([x, y, r]); }
  eye(x, y, r, cls = '') { const g = Math.max(5, r * .45); this.svg(`<path class="eye ${cls}" d="${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => `M${f1(x + a * r)} ${f1(y + b * (r - g))}V${f1(y + b * r)}H${f1(x + a * (r - g))}`).join('')}"/>`); }
  draw() {
    if (this.busy || !this.root.clientWidth || !this.name) return; this.busy = true; this.size(); this.words = []; this.balls = []; this.marks = ''; this.make(this);
    this.put(this.on, 'on', this.words.map((q) => { const cls = `lb ${q.cls || ''}`, id = `data-id="${esc(q.id)}"`; return q.act ? `<button class="${cls}" ${id} data-do="${esc(q.act)}"${q.on == null ? '' : ` aria-pressed="${!!q.on}"`}>${q.html}</button>` : `<div class="${cls}" ${id}>${q.html}</div>`; }).join('') + (this.more || ''));
    this.place(); this.put(this.lines, 'marks', this.marks); for (const e of this.root.querySelectorAll('.away')) e.classList.remove('away'); this.off = new Set(); if (this.boxes?.length) this.clear(this.boxes); this.busy = false;
  }
  place() {
    const B = this.root.getBoundingClientRect(), box = (e, a = 6) => { const b = e.getBoundingClientRect(); return [b.left - B.left - a, b.top - B.top - a, b.right - B.left + a, b.bottom - B.top + a]; }, walls = [...this.root.querySelectorAll('.corner:not(.void)>*,.wall')].map((e) => box(e)), el = Object.fromEntries([...this.on.querySelectorAll('.lb')].map((e) => [e.dataset.id, e])), m = 14 * this.u, words = this.words.map((q) => ({ id: q.id, x: q.at[0], y: q.at[1], r: (q.at[2] || 4) + 2, box: [0, 0, el[q.id].offsetWidth + 2, el[q.id].offsetHeight + 2], must: !!q.must, rank: q.rank || 0, home: q.home, fast: !!q.fast }));
    const spots = spread(words, { free: [m, m, this.w - m, this.h - m], walls, balls: this.balls, air: 8 * this.u });
    this.rects = {}; for (const q of words) { const s = spots.get(q.id), e = el[q.id]; const off = !s || s.hide || (s.edge && !q.must); e.classList.toggle('hid', !!off); if (off) continue; const R = s.rect; this.rects[q.id] = R; e.style.transform = `translate(${f1(R[0])}px,${f1(R[1])}px)`; if (!q.loose) this.tie(q, R); }
  }
  // boxes: [x0, y0, x1, y1] as shares of the picture, where something flies right now. Words that stand there go softly until it has passed
  clear(boxes) {
    this.boxes = boxes; const a = 10 * this.u, l = boxes.map((b) => [this.dx + b[0] * 16 * this.z - a, this.dy + b[1] * 9 * this.z - a, this.dx + b[2] * 16 * this.z + a, this.dy + b[3] * 9 * this.z + a]);
    for (const id in this.rects) { const R = this.rects[id], away = l.some((b) => b[0] < R[2] && b[2] > R[0] && b[1] < R[3] && b[3] > R[1]); if (away === this.off.has(id)) continue; this.off[away ? 'add' : 'delete'](id); for (const e of this.root.querySelectorAll(`[data-id="${CSS.escape(id)}"],[data-of="${CSS.escape(id)}"]`)) e.classList.toggle('away', away); }
  }
  // a thin line from the words to their thing, when they do not stand right beside it
  tie(q, R) { if (q.dot) this.svg(`<circle class="spot" data-of="${esc(q.id)}" cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(5 * this.u)}"/>`); const u = this.u, left = R[0] > q.x, right = R[2] < q.x, X = left ? R[0] - 6 * u : right ? R[2] + 6 * u : clip(q.x, R[0] + 8, R[2] - 8), Y = left || right ? R[1] + Math.min(19 * u, (R[3] - R[1]) / 2) : R[1] > q.y ? R[1] - 3 * u : R[3] + 3 * u, t = Math.atan2(Y - q.y, X - q.x), d = Math.hypot(X - q.x, Y - q.y); if (d < q.r + 16 * u) return; const a = [q.x + Math.cos(t) * q.r, q.y + Math.sin(t) * q.r], bend = left ? X - Math.min(14 * u, (X - a[0]) / 2) : right ? X + Math.min(14 * u, (a[0] - X) / 2) : X; this.svg(`<path class="tie" data-of="${esc(q.id)}" d="M${f1(a[0])} ${f1(a[1])}L${f1(bend)} ${f1(Y)}H${f1(X)}"/>`); }
}
