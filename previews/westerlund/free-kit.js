// The tools of the free screens (free-main.js): the stage that follows its box, pictures with a mask, the rope with its knots, and the sea bed under it. No library.
// One unit is one px at 1859 wide. A screen draws in units; the stage keeps at least 1640 x 850 of them
export const INK = '#ece0cb', DIM = '#b9aa93', MINE = '#a9e4ff', HURT = '#ff7a4d', RED = '#ff4a2a', TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, out = (t) => 1 - (1 - clamp(t)) ** 3;
export const num = (n) => Math.round(n).toLocaleString('en-US');
export const cost = (n) => (n >= 1000 ? num(n) : n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)); // credits for a tonne
export const here = (f) => new URL(`./stills/free/${f}`, import.meta.url).href;
export const FLAG = { gfd: '#dcb45c', exu: '#8cc09a', jsn: '#6b9ce0', nmb: '#e8e6df', spc: '#cf8f5a', mma: '#b58ba6', uic: '#7f8cff', asi: '#cfd6da', cng: '#8fd0cc' };
export const alpha = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };

const kept = new Map();
export const image = (f) => { let p = kept.get(f); if (!p) kept.set(f, p = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { kept.delete(f); no(new Error(`${f} did not load`)); }; i.src = here(f); })); return p; };
// a sheet of cut-out pictures: the colours above, the mask below. Gives one canvas for each cell
export const cells = async (f, w, h, n, wide) => { const k = `${f}#`; if (kept.has(k)) return kept.get(k); const img = await image(f), c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const half = img.height / 2, a = g.getImageData(0, 0, img.width, half), m = g.getImageData(0, half, img.width, half); for (let i = 0; i < a.data.length; i += 4) a.data[i + 3] = clamp((m.data[i] - 14) * 1.12, 0, 255); g.clearRect(0, 0, c.width, c.height); g.putImageData(a, 0, 0);
  const l = Array.from({ length: n }, (_, i) => { const q = document.createElement('canvas'); q.width = w; q.height = h; q.getContext('2d').drawImage(c, (i % wide) * w, Math.floor(i / wide) * h, w, h, 0, 0, w, h); return q; }); kept.set(k, l); return l; };

export const html = (parent, cls, inner = '', tag = 'div') => { const e = document.createElement(tag); if (tag === 'button') e.type = 'button'; e.className = cls; e.innerHTML = inner; parent.append(e); return e; };
// what is not the game of the player says so, over the head of the screen
export const sample = (s, words) => html(s.ui, 'sample', `Sample ${words}`);
export const place = (e, x, y, w) => { e.style.left = `${Math.round(x * 10) / 10}px`; e.style.top = `${Math.round(y * 10) / 10}px`; if (w) e.style.width = `${w}px`; return e; };

// One screen: a picture, a canvas that is still (world), a canvas that moves (live), and the text layer. fit() runs again when the box changes
export class Screen {
  constructor(root, picture) { this.root = root; this.el = html(root, 'scr'); this.dead = false; this.jobs = new Set(); this.offs = []; if (picture) { this.bg = html(this.el, 'bg', '', 'img'); this.bg.alt = ''; this.bg.src = here(picture); } this.a = html(this.el, '', '', 'canvas'); this.b = html(this.el, '', '', 'canvas'); this.g = this.a.getContext('2d'); this.f = this.b.getContext('2d'); this.ui = html(this.el, 'ui'); }
  size() { const w = this.root.clientWidth || 1859, h = this.root.clientHeight || 895, u = this.u = Math.max(.6, Math.min(w / 1859, h / 895), Math.min(1, w / 1640, h / 850)); this.W = w / u; this.H = h / u; const k = Math.min(2, (devicePixelRatio || 1)) * u; for (const c of [this.a, this.b]) { c.width = Math.round(this.W * k); c.height = Math.round(this.H * k); c.style.width = `${w}px`; c.style.height = `${h}px`; c.getContext('2d').setTransform(k, 0, 0, k, 0, 0); } Object.assign(this.ui.style, { width: `${this.W}px`, height: `${this.H}px`, transform: `scale(${u})` });
    const s = this.k = Math.max(this.W / 1960, this.H / 1000); this.ox = (this.W - 1960 * s) / 2; this.oy = (this.H - 1000 * s) / 2; if (this.bg) Object.assign(this.bg.style, { left: `${this.ox * u}px`, top: `${this.oy * u}px`, width: `${1960 * s * u}px`, height: `${1000 * s * u}px` }); }
  // a pixel of the picture (1960 x 1000) in units of the screen
  at([x, y]) { return [this.ox + x * this.k, this.oy + y * this.k]; }
  on(e, k, fn, o) { e.addEventListener(k, fn, o); this.offs.push(() => e.removeEventListener(k, fn, o)); }
  point(e) { const r = this.root.getBoundingClientRect(); return [(e.clientX - r.left) / this.u, (e.clientY - r.top) / this.u]; }
  // a movement of ms, one step for each picture. It ends by itself, so a still screen costs nothing
  // With less motion a change is there at once; only what is itself a film (2.5 s and more) still runs
  run(ms, step, end) { if (ms < 2500 && matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1; const t0 = performance.now(), job = { stop: false }; this.jobs.add(job); const go = (t) => { if (job.stop || this.dead) return; const p = clamp((t - t0) / ms); step(p, t - t0); if (p < 1) requestAnimationFrame(go); else { this.jobs.delete(job); end?.(); } }; requestAnimationFrame(go); return job; }
  later(ms, fn) { const id = setTimeout(() => { if (!this.dead) fn(); }, ms); this.offs.push(() => clearTimeout(id)); return id; }
  free() { this.dead = true; for (const j of this.jobs) j.stop = true; this.jobs.clear(); for (const f of this.offs.splice(0)) f(); this.el.remove(); }
}

// ---------- the rope. pts: [x, y] in units. It is a thing: light round it, a core, and the turns of its strands
const path = (g, P) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
export function rope(g, P, { w = 3, c = MINE, a = 1, slack = false } = {}) { if (P.length < 2) return; g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = a; path(g, P);
  if (slack) { g.strokeStyle = alpha(c, .16); g.lineWidth = w * 2.4; g.stroke(); g.setLineDash([w * 2.6, w * 2.2]); g.lineCap = 'butt'; g.strokeStyle = alpha(c, .85); g.lineWidth = w * .62; g.stroke(); g.restore(); return; }
  g.strokeStyle = alpha(c, .07); g.lineWidth = w * 6; g.stroke(); g.strokeStyle = alpha(c, .16); g.lineWidth = w * 2.8; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); if (w >= 2.6) { g.lineCap = 'butt'; g.setLineDash([1.3, w * 1.25]); g.strokeStyle = 'rgba(14,52,74,.62)'; g.lineWidth = w; g.stroke(); } g.restore(); }
export function knot(g, x, y, r = 5, c = MINE, full = true, ang = 0) { g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = full ? c : '#0c0b0d'; g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, r * .78, r * 1.15, 0, 0, TAU); g.fill(); g.stroke(); if (full && r > 4) { g.strokeStyle = 'rgba(14,52,74,.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-r * .55, -r * .5); g.lineTo(r * .55, r * .5); g.moveTo(-r * .62, r * .1); g.lineTo(r * .2, r * .85); g.stroke(); } g.restore(); }
// a rope that hangs between two points. sag: units at its middle
export const hang = (a, b, sag, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [mix(a[0], b[0], t), mix(a[1], b[1], t) + sag * 4 * t * (1 - t)]; });
export const along = (P, t) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const d = clamp(t) * L.at(-1); let i = 1; while (i < P.length - 1 && L[i] < d) i++; const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [mix(P[i - 1][0], P[i][0], k), mix(P[i - 1][1], P[i][1], k), Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]), i, k]; };
export const part = (P, t0, t1) => { const a = along(P, t0), b = along(P, t1); return [[a[0], a[1]], ...P.slice(a[3], b[3]), [b[0], b[1]]]; };
export const dot = (g, x, y, r, c, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, alpha(c, a)); q.addColorStop(.25, alpha(c, a * .42)); q.addColorStop(1, alpha(c, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
export const text = (g, s, x, y, { size = 16, c = INK, a = 1, align = 'center', weight = 500, chart = false } = {}) => { g.save(); g.globalAlpha = a; g.fillStyle = c; g.textAlign = align; g.font = chart ? `italic ${size}px "FL Chart", Charter, "Bitstream Charter", "Palatino Linotype", Palatino, "Iowan Old Style", Georgia, serif` : `${weight} ${size}px "FL Work", "Barlow Semi Condensed", "Arial Narrow", sans-serif`; g.fillText(s, x, y); g.restore(); };

// ---------- the sounding: the bed under the rope. P: [x, depth 0 to 1], deep: units at depth 1. The land comes up as the margin goes; where it touches the rope you are aground
export function bed(g, P, y, deep, bottom, x1) { const L = P.map(([x, d]) => [x, y + d * deep]), low = P.findIndex(([, d]) => d < .16), land = () => { path(g, L); g.lineTo(x1, L.at(-1)[1]); g.lineTo(x1, bottom); g.lineTo(L[0][0], bottom); g.closePath(); };
  g.save(); land(); const q = g.createLinearGradient(0, y, 0, bottom); q.addColorStop(0, 'rgba(255,106,61,.50)'); q.addColorStop(.3, 'rgba(178,88,50,.34)'); q.addColorStop(1, 'rgba(70,38,28,.10)'); g.fillStyle = q; g.fill(); g.clip(); g.lineJoin = 'round'; for (let k = 1; k < 9; k++) { path(g, L.map(([x, v]) => [x, v + k * k * 1.15 + k * 5])); g.lineTo(x1, L.at(-1)[1] + k * k * 1.15 + k * 5); g.strokeStyle = `rgba(236,196,150,${.30 - k * .03})`; g.lineWidth = 1; g.stroke(); } g.restore();
  g.save(); path(g, L); g.lineTo(x1, L.at(-1)[1]); g.strokeStyle = 'rgba(240,204,160,.85)'; g.lineWidth = 1.6; g.stroke(); if (low >= 0) { path(g, L.slice(Math.max(0, low - 1))); g.lineTo(x1, L.at(-1)[1]); g.strokeStyle = HURT; g.lineWidth = 2.4; g.stroke(); } g.restore(); }
export const shade = (s, bottom, h, a = .86) => { const e = document.createElement('div'); e.className = 'shade'; s.el.insertBefore(e, s.a); e.style.cssText = `${bottom ? 'bottom' : 'top'}:0;height:${h / 9.35}%;background:linear-gradient(${bottom ? 'to top' : 'to bottom'},rgba(8,8,11,${a}),rgba(8,8,11,${a * .72}) 45%,rgba(8,8,11,0))`; return e; };
// names round a thing: each has its point, stands on the left or the right side of it, and moves up or down until no name covers another. list: [{ el, x, y, side }] -> hair lines are drawn by the screen from { lx, ly }
export const callouts = (list, { left, right, top, bottom, gap = 8 }) => { for (const s of [-1, 1]) { const l = list.filter((q) => q.side === s).sort((a, b) => a.y - b.y); let y = top; for (const q of l) { q.h = q.el.offsetHeight; q.w = q.el.offsetWidth; q.ly = Math.max(y, q.y - q.h / 2); y = q.ly + q.h + gap; } let over = Math.max(0, y - gap - bottom); for (let i = l.length - 1; i >= 0 && over > 0; i--) { l[i].ly -= over; if (i) over = Math.max(0, l[i - 1].ly + l[i - 1].h + gap - l[i].ly); } for (const q of l) { q.lx = s < 0 ? left - q.w : right; place(q.el, q.lx, q.ly); } } return list; };
export const hair = (g, a, b, c = 'rgba(236,224,203,.42)') => { g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
