// The tab Hulls of the shipyard: a hull of a faction, its fixed places on the real model, its variants, and the hulls that are still missing. By the FF rules (docs/tasks/westerlund-screens-ff.md): the ship is the screen, and words are tied to it by thin lines
// The data is hull-data.js, which the yard of the game can use later too. Everything over the class is pure, so node can test it (hull-view.test.mjs). app.js draws the ship and gives: { root, canvas, el, rate, note, state, keep, names, ship, form, orbit, touch }
// A look and a proposal only: no fight and no ship of the game reads this
import { HULLS, GAPS, GOAL } from './hull-data.js';
import { JOIN, NEW } from './hull-ideas.js';
import { PARTS } from './parts.js';
import { spread } from './one-place.js';

export const SIZES = ['Craft', 'Small', 'Large', 'Capital', 'Sovereign'], SPAN = { Craft: 'under 60 m', Small: '60 to 300 m', Large: '300 to 1,000 m', Capital: '1,000 to 2,500 m', Sovereign: 'over 2,500 m' };
// every hull with its proposals in one list. idea: nobody said Yes to this ship yet
export const ALL = [...HULLS.map((h) => ({ ...h, ships: [...h.ships, ...(JOIN[h.id] || []).map((q) => ({ ...q, idea: true }))] })), ...NEW.map((h) => ({ ...h, idea: true, ships: h.ships.map((q) => ({ ...q, idea: true })) }))];
export const of = (f, size) => ALL.filter((h) => h.faction === f && (!size || h.size === size)), gaps = (f, size) => GAPS.map((g, i) => ({ id: `gap-${i}`, f: g[0], size: g[1], what: g[2], why: g[3] })).filter((g) => g.f === f && g.size === size);

// [one, more]
const WORD = { railgun: ['railgun', 'railguns'], beam: ['beam gun', 'beam guns'], missiles: ['missile place', 'missile places'], 'point defence': ['point defence gun', 'point defence guns'], shield: ['shield', 'shields'], reactor: ['reactor', 'reactors'], radiator: ['radiator', 'radiators'], engine: ['engine', 'engines'], 'swivel engine': ['swivel engine', 'swivel engines'], folder: ['Folder engine', 'Folder engines'], sensor: ['sensor', 'sensors'], tank: ['tank', 'tanks'], garden: ['garden', 'gardens'], hold: ['hold', 'holds'], arm: ['crane or tether', 'cranes or tethers'], cutter: ['mining laser', 'mining lasers'], relay: ['relay', 'relays'], thrower: ['rock thrower', 'rock throwers'], battery: ['battery', 'batteries'], fighters: ['fighter berth', 'fighter berths'], jammer: ['jammer', 'jammers'], boarding: ['boarding gear', 'pieces of boarding gear'], cabin: ['cabin', 'cabins'], unknown: ['unknown thing', 'unknown things'], 'any weapon': ['free weapon place', 'free weapon places'], 'any part': ['free place', 'free places'] };
const WAY = { ahead: 'fixed, ahead', astern: 'looks back', side: 'at the side', top: 'on top', belly: 'below', bow: 'near the bow', stern: 'near the stern', 'turns, side': 'turns, at the side', 'turns, top': 'turns, on top', 'turns, belly': 'turns, below', '-': '' };
export const LIFE = new Set(['engine', 'swivel engine', 'reactor', 'radiator', 'tank', 'folder', 'sensor', 'battery']); // what every ship needs to live: quiet on the picture
export const many = (kind, n) => `${n} ${WORD[kind][n === 1 ? 0 : 1]}`, big = (t) => t[0].toUpperCase() + t.slice(1), way = (d) => WAY[d] ?? d;
export const sub = ([, size, d]) => [size === '?' ? 'size not drawn' : `size ${size}`, way(d)].filter(Boolean).join(', ');

// What fits. A proposal: a place takes a part of its own kind, a weapon place takes any weapon, and always of its size or smaller. The three forms of a part (small, large, great) are those of parts.js
const STEP = { S: 0, M: 1, L: 2, XL: 2, '?': 2 }, formOf = (id, P = PARTS[id]) => (P.kind === 'bay' ? +(/\d$/.exec(id)?.[0] || 1) - 1 : !P.over ? 0 : P.over < 1000 ? 1 : 2), OUT = new Set(['lancex', 'scales', 'spine']); // two that nobody can buy, and the gun that a hull is built round
const ARMS = ['gun', 'missiles'], TAKES = { railgun: ARMS, beam: ARMS, missiles: ARMS, 'any weapon': ARMS, 'point defence': ['flak', 'pd', 'sand', 'decoy'], shield: ['shield'], reactor: ['reactor'], radiator: ['radiator'], engine: ['drive'], folder: ['folder'], sensor: ['sensor'], tank: ['tank'], battery: ['battery', 'sink', 'cold'], hold: ['bay', 'cargo', 'maker'], cabin: ['crew', 'med', 'lab'], fighters: ['hangar'] };
const NAMED = { garden: ['green'], arm: ['crane', 'well'], cutter: ['cutter'], relay: ['relay'], thrower: ['rocks'], jammer: ['jammer'], boarding: ['anchors'], fighters: ['wing'] };
export function fits([kind, size]) { // the largest form of each part that goes in
  if (NAMED[kind] && !TAKES[kind]) return NAMED[kind].map((id) => PARTS[id].name); const l = Object.entries(PARTS).filter(([id, P]) => TAKES[kind]?.includes(P.kind) && !OUT.has(id) && P.kind !== 'maker' && formOf(id) <= STEP[size]), best = new Map(); for (const [id, P] of l) { const k = P.arm || (['crew', 'bay', 'flak', 'pd', 'sand', 'decoy', 'cargo', 'med', 'lab', 'hangar', 'sink', 'cold', 'battery'].includes(P.kind) ? id.replace(/\d$/, '') : P.kind); if (!best.has(k) || formOf(best.get(k)) <= formOf(id)) best.set(k, id); } return [...best.values()].map((id) => PARTS[id].name).concat((NAMED[kind] || []).map((id) => PARTS[id].name));
}
const LIST = new Intl.ListFormat('en', { type: 'disjunction' });
export function fitText(p) { const [kind] = p, l = fits(p).map((n) => (/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n).replace('folder', 'Folder').replace(/, (?!\d).*/, '')); return kind === 'any part' ? 'Any part of this size or smaller: a shield, a battery, a cabin, a hold.' : l.length ? `${big(LIST.format([...new Set(l)]))}.` : kind === 'swivel engine' ? 'Only a swivel engine.' : 'Nobody knows what could go in here.'; }

// how a variant differs from the first ship of its hull, by the number of things of each kind. The weapons and the special things first
export function differ(a, b) {
  const n = (q) => { const o = {}; for (const [k, , , c] of q.places) o[k] = (o[k] || 0) + c; return o; }, A = n(a), B = n(b), out = [], more = [...new Set([...Object.keys(A), ...Object.keys(B)])].sort((x, y) => LIFE.has(x) - LIFE.has(y)); for (const k of more) { const d = (B[k] || 0) - (A[k] || 0); if (d) out.push(!B[k] ? `no ${WORD[k][1]}` : d > 0 ? `${d} more ${WORD[k][d === 1 ? 0 : 1]}` : `${-d} fewer ${WORD[k][d === -1 ? 0 : 1]}`); } const m = b.len - a.len; if (Math.abs(m) > a.len * .02) out.push(`${Math.abs(m).toLocaleString('en-US')} m ${m > 0 ? 'longer' : 'shorter'}`);
  return out;
}
// the places of the ship in view: with a special class, its new empty places come first. The spots in front of the cut move with the hull
export const placesOf = (ship, longer) => (longer ? [...longer.more, ...ship.places.map((p) => [...p.slice(0, 4), p[4]?.map((s) => [s[0] > longer.at ? s[0] + longer.by : s[0], ...s.slice(1)]) ?? null])] : ship.places);
export const markKey = (id) => `hull-${id}`;

const CLASS = { prototype: ['Prototype', 'One ship, the first with a new weapon, and with one real flaw. It’s the same model with one more section.'], production: ['Production version', 'The flaw is gone. It’s a little tamer, and you earn it.'] }, FREE = { spc: 'The Guild welds what it finds, so its places can take anything. The Folder engine has to carry the mass.', mma: 'The Reach grows a ship to order. A hull here is a body plan.' };
const SHORT = { spc: 'Guild', exu: 'Union', jsn: 'Navy', nmb: 'No More Beyond', uic: 'UIC', gfd: 'Federation', mma: 'Reach', cng: 'Congress', asi: 'ASI' }, f1 = (x) => x.toFixed(1), clip = (x, a, b) => Math.max(a, Math.min(b, x));

export class HullView {
  constructor(o) {
    Object.assign(this, o); const { el } = this, box = (c) => el('div', { className: c }); this.root.append(this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), this.words = box('hw'), this.top = box('ht'), this.title = box('hn'), this.side = box('hs'), this.low = box('hl')); this.svg.setAttribute('aria-hidden', 'true'); this.on = false; this.place = null; this.spots = null;
    addEventListener('keydown', (e) => this.key(e)); new ResizeObserver(() => { if (this.on) this.touch(); }).observe(this.root);
  }
  get S() { return this.state.hull ??= { f: 'exu', size: 'Small', id: 'exu-P-role1' }; }
  get hull() { return ALL.find((h) => h.id === this.S.id); }
  get gap() { return gaps(this.S.f, this.S.size).find((g) => g.id === this.S.id); }
  row() { return [...of(this.S.f, this.S.size), ...gaps(this.S.f, this.S.size)]; }
  async open() { this.on = true; const s = this.S; if (!SHORT[s.f]) s.f = 'exu'; if (!this.row().length) s.size = SIZES.find((z) => of(s.f, z).length); if (!this.hull && !this.gap) s.id = this.row()[0].id; if (this.hull && (this.hull.faction !== s.f || this.hull.size !== s.size)) Object.assign(s, { f: this.hull.faction, size: this.hull.size }); await this.load(); }
  close() { this.on = false; this.g = null; this.spots = null; this.words.replaceChildren(); this.svg.replaceChildren(); }
  go(ch) { const s = this.S; if ((ch.f && ch.f !== s.f) || (ch.size && ch.size !== s.size)) { Object.assign(s, ch); if (!of(s.f, s.size).length) s.size = SIZES.find((z) => of(s.f, z).length); ch = { ...ch, size: s.size, id: this.row()[0].id }; } if (ch.id) ch = { ship: 0, special: '', ...ch }; Object.assign(s, ch); this.keep(); return this.load(); }
  // the ship in view: a variant, or the special class of the first one
  get ship3() { const h = this.hull, s = this.S; return h && (h.ships[s.ship || 0] || h.ships[0]); }
  get longer() { return this.hull?.special?.[this.S.special] || null; }
  async load() { this.place = null; this.g = null; this.spots = null; this.dom(); const h = this.hull, q = this.ship3, g = await this.ship(h ? { f: h.faction, set: q.set, key: q.key, idea: q.idea } : null, h ? this.longer : null); if (!this.on || (h && !g)) return; this.g = g; this.labels(); this.touch(); }
  name(q) { return q.name + (q.idea ? '' : this.form(`f2-${this.S.f}`, q.set)); }

  // ---- words at the edges
  dom() {
    const { el, S: s, hull: h, gap } = this, foc = document.activeElement?.dataset?.hv, btn = (id, on, fn, ...kids) => { const b = el('button', { onclick: fn, attr: { 'aria-pressed': !!on } }, ...kids); b.dataset.hv = id; return b; };
    this.top.replaceChildren(el('div', { attr: { role: 'group', 'aria-label': 'Faction' } }, ...this.names.filter((x) => SHORT[x[3]]).map(([, long, , f]) => { const b = btn(`f-${f}`, f === s.f, () => this.go({ f }), SHORT[f], el('small', { textContent: of(f).length })); b.title = long; return b; })),
      el('div', { attr: { role: 'group', 'aria-label': 'Size' } }, ...SIZES.map((z) => { const n = of(s.f, z).length, g = gaps(s.f, z).length, b = btn(`z-${z}`, z === s.size, () => this.go({ size: z }), z, el('small', { textContent: g ? `${n}, ${g} missing` : n })); b.title = SPAN[z]; b.disabled = !n; return b; })));
    const l = of(s.f), now = l.filter((x) => !x.idea).length; this.top.append(el('p', { textContent: `${SHORT[s.f]}: ${now} hulls today${l.length > now ? `, ${l.length} if you say Yes to the new ships` : ''}. My aim is ${GOAL[s.f]}.` }));
    if (gap) { this.title.replaceChildren(el('h2', { textContent: gap.what }), el('p', { textContent: gap.why }), el('p', { className: 'warm', textContent: 'Missing. Nobody has drawn this hull.' })); this.side.replaceChildren(); this.low.replaceChildren(); }
    if (h) {
      const q = this.ship3, more = this.longer, len = q.len + (more ? more.by * (q.unit || 1) : 0), first = h.ships[0], d = q === first ? [] : differ(first, q);
      this.title.replaceChildren(el('h2', { textContent: more ? `${first.name}, ${CLASS[s.special][0].toLowerCase()}` : this.name(q) }), el('p', { textContent: `${len.toLocaleString('en-US')} m. ${FREE[s.f] ? 'Most of them are' : 'Main use'}: ${h.use}.${q.idea ? ' A new ship, not approved yet.' : ''}` }),
        more ? el('p', { textContent: `${CLASS[s.special][1]} ${more.by} m longer, ${more.more.reduce((n, p) => n + p[3], 0)} more places.` }) : q.doubt && h.ships.length > 1 ? el('p', { className: 'warm', textContent: `Maybe a hull of its own. ${q.doubt}` }) : FREE[s.f] ? el('p', { textContent: FREE[s.f] }) : null, el('p', {}, btn('all', s.all, () => { s.all = !s.all; this.keep(); this.dom(); this.labels(); this.touch(); }, s.all ? 'Only weapons and special places' : 'Name all places')));
      const real = h.ships.filter((x) => !x.again).length; this.low.replaceChildren(el('h3', { textContent: h.ships.length > 1 ? `${real > 1 ? `${real} variants` : 'Two drawings'} of one hull` : 'One ship, no variant yet' }),
        el('div', { className: 'vars', attr: { role: 'group', 'aria-label': 'Variants' } }, ...h.ships.map((x, i) => { const b = btn(`v-${i}`, !more && x === q, () => this.go({ ship: i, special: '' }), this.name(x)); if (x.doubt && h.ships.length > 1) b.classList.add('warm'); if (x.idea) b.append(el('small', { textContent: 'new' })); return b; }), ...Object.keys(CLASS).filter((c) => h.special?.[c]).map((c) => btn(`c-${c}`, s.special === c, () => this.go({ ship: 0, special: c }), CLASS[c][0]))),
        q !== first ? el('p', { textContent: d.length ? `Beside ${this.name(first)}: ${d.slice(0, 5).join(', ')}${d.length > 5 ? `, and ${d.length - 5} more differences` : ''}.` : `The same places as ${this.name(first)}.` }) : null, h.special ? null : el('p', { className: 'dim', textContent: 'Its prototype and its production version aren’t drawn yet. The Union’s Jackal shows how they could look.' }),
        el('div', { className: 'ask' }, el('span', { textContent: h.ships.length > 1 ? 'Is this one hull?' : 'Keep this hull?' }), this.rate(markKey(h.id), `the hull ${first.name}`)), this.note(markKey(h.id), 'Note'));
    }
    this.dock ??= this.root.appendChild(el('div', { className: 'hd', attr: { role: 'group', 'aria-label': 'Hulls' } })); this.dock.replaceChildren(...this.row().map((x) => { const g = !x.ships, n = g ? 0 : x.ships.filter((y) => !y.again).length, b = btn(`h-${x.id}`, x.id === s.id, () => this.go({ id: x.id }), el('b', { textContent: g ? x.what : x.ships[0].name }), el('small', { textContent: g ? 'missing' : `${x.use}${n > 1 ? `, ${n} ships` : ''}${x.idea ? ', new' : ''}` })); if (g) b.classList.add('void'); return b; }));
    this.detail(); if (foc) this.root.querySelector(`[data-hv="${CSS.escape(foc)}"]`)?.focus({ preventScroll: true }); this.look?.();
  }
  // the chosen place
  detail() { const p = this.place; this.side.replaceChildren(...(p ? [this.el('h3', { textContent: big(many(p[0], p[3])) }), this.el('p', { textContent: `${big(sub(p))}${{ S: '. S is under 6 m wide', M: '. M is 6 to 18 m wide', L: '. L is 18 to 48 m wide', XL: '. XL is over 48 m wide' }[p[1]] || ''}.` }), this.el('p', { textContent: `Could take: ${fitText(p)}` }), this.el('p', { className: 'dim', textContent: 'My proposal: a weapon place takes any weapon, every other place takes its own kind, always of its size or smaller.' })] : [])); }
  choose(p) { this.place = this.place === p ? null : p; this.detail(); for (const b of this.words.children) b.setAttribute('aria-pressed', this.list[b.dataset.i] === this.place); this.touch(); }

  // ---- words on the ship
  labels() {
    const q = this.ship3; if (!q || !this.g) { this.list = []; this.words.replaceChildren(); this.svg.replaceChildren(); return; }
    this.list = placesOf(q, this.longer); const said = (p) => this.S.all || !LIFE.has(p[0]);
    this.words.replaceChildren(...this.list.flatMap((p, i) => { if (!said(p)) return []; const b = this.el('button', { className: `${LIFE.has(p[0]) ? 'life' : ''}${p[0].startsWith('any') ? ' free' : ''}`, onclick: () => this.choose(p), attr: { 'aria-pressed': false } }, this.el('b', { textContent: big(many(p[0], p[3])) }), this.el('small', { textContent: `${sub(p)}${p[4] ? '' : '. Counted by hand'}` })); b.dataset.i = i; return [b]; })); this.at = null;
  }
  // where a spot is now: a module rides on its part, which can turn or slide
  spot(s, cam, w, h) { const u = this.g.userData, V = this.V ??= cam.position.clone(), m = s[4] >= 0 && u.mods?.[s[4]]; if (m?.p) V.copy(m.p); else V.set(s[0], s[1], s[2]); const node = m?.part?.node; V.applyMatrix4(node ? node.matrixWorld : this.g.matrixWorld); const far = V.distanceTo(cam.position); V.project(cam); return [(V.x + 1) / 2 * w, (1 - V.y) / 2 * h, clip((s[3] || 2) / far / Math.tan(cam.fov * Math.PI / 360) * h / 2, 5, h * .07)]; }
  free(h) { const a = this.title.offsetTop + this.title.offsetHeight, b = this.dock ? this.dock.offsetTop : h; return [a, Math.min(b, this.low.childElementCount ? this.low.offsetTop + 60 : b)]; }
  lift(h) { const [a, b] = this.free(h); return clip((h / 2 - (Math.min(a, h * .3) + Math.max(b, h * .62)) / 2) / h, -.12, .12); }
  draw(cam, w, h, rest) {
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`); if (this.gap) { const W = Math.min(w * .42, 620), H = h * .24, x = (w - W) / 2, y = h * .5 - H / 2; this.svg.innerHTML = `<rect class="void" x="${f1(x)}" y="${f1(y)}" width="${f1(W)}" height="${f1(H)}"/>`; return; } if (!this.g || !this.list) return;
    const pts = this.list.map((p) => p[4]?.map((s) => this.spot(s, cam, w, h)) || []); this.pts = pts; let art = ''; const some = (p) => this.S.all || !LIFE.has(p[0]);
    this.list.forEach((p, i) => { const mine = p === this.place, cls = mine ? 'eye mine' : p[0].startsWith('any') ? 'eye free' : some(p) ? 'eye' : 'eye dim', small = pts[i].length > 16; for (const [x, y, r] of pts[i]) { if (small && !mine) { art += `<circle class="${cls}" cx="${f1(x)}" cy="${f1(y)}" r="2.5"/>`; continue; } const g = Math.max(3, r * .5); art += `<path class="${cls}" d="${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => `M${f1(x + a * r)} ${f1(y + b * (r - g))}V${f1(y + b * r)}H${f1(x + a * (r - g))}`).join('')}"/>`; } });
    if (rest || !this.at) this.lay(pts, w, h); for (const b of this.words.children) { const i = +b.dataset.i, R = this.at.get(i)?.rect; b.classList.toggle('hid', !R); if (!R) continue; b.style.transform = `translate(${f1(R[0])}px,${f1(R[1])}px)`; const q = this.near(pts[i], R); if (q) art += this.tie(q, R, this.list[i] === this.place); }
    this.svg.innerHTML = art;
  }
  near(l, R) { const cx = (R[0] + R[2]) / 2, cy = (R[1] + R[3]) / 2; let best = null, d = 1e9; for (const q of l) { const e = Math.hypot(clip(q[0], R[0], R[2]) - q[0], clip(q[1], R[1], R[3]) - q[1]) + Math.hypot(q[0] - cx, q[1] - cy) * .05; if (e < d) { d = e; best = q; } } return best; }
  tie([x, y, r], R, mine) { const left = R[0] > x, right = R[2] < x, X = left ? R[0] - 5 : right ? R[2] + 5 : clip(x, R[0] + 8, R[2] - 8), Y = left || right ? R[1] + 11 : R[1] > y ? R[1] - 2 : R[3] + 2, t = Math.atan2(Y - y, X - x), d = Math.hypot(X - x, Y - y); if (d < r + 6) return ''; const bend = left ? X - Math.min(12, (X - x) / 2) : right ? X + Math.min(12, (x - X) / 2) : X; return `<path class="tie${mine ? ' mine' : ''}" d="M${f1(x + Math.cos(t) * r)} ${f1(y + Math.sin(t) * r)}L${f1(bend)} ${f1(Y)}H${f1(X)}"/>`; }
  // a place for each word, when the camera rests: weapons first. A word with no free place goes to the edge of the picture, so none is lost
  lay(pts, w, h) {
    const B = this.root.getBoundingClientRect(), walls = this.walls?.() ?? [this.top, this.title, this.side, this.low, this.dock].filter((e) => e?.childElementCount).map((e) => { const b = e.getBoundingClientRect(); return [b.left - B.left - 6, b.top - B.top - 4, b.right - B.left + 6, b.bottom - B.top + 4]; }); const all = pts.flat(), cx = all.reduce((n, q) => n + q[0], 0) / (all.length || 1), cy = all.reduce((n, q) => n + q[1], 0) / (all.length || 1);
    const words = [...this.words.children].map((b) => { const i = +b.dataset.i, l = pts[i], q = l.length ? l.reduce((a, c) => (Math.hypot(c[0] - cx, (c[1] - cy) * 2) > Math.hypot(a[0] - cx, (a[1] - cy) * 2) ? c : a)) : [cx, cy, 4]; return { id: i, x: q[0], y: q[1], r: q[2] + 2, box: [0, 0, b.offsetWidth + 2, b.offsetHeight + 2], must: true, rank: (LIFE.has(this.list[i][0]) ? 10 : 0) + (this.list[i][0].startsWith('any') ? -5 : 0) }; });
    this.at = spread(words, { free: [12, 8, w - 12, h - 8], walls, air: 6 });
  }
  hit(e) { if (!this.pts || !this.list) return; const b = this.canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, low = 22; this.pts.forEach((l, i) => { for (const q of l) { const d = Math.hypot(q[0] - x, q[1] - y) - q[2]; if (d < low) { low = d; best = this.list[i]; } } }); if (best) this.choose(best); else if (this.place) this.choose(this.place); }
  key(e) {
    if (!this.on || /TEXTAREA|INPUT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; const o = this.orbit; if (e.key === 'Escape' && this.place) { this.choose(this.place); return; } const z = { '+': .88, '=': .88, '-': 1.14 }[e.key]; if (z) { o.zoom = clip(o.zoom * z, .16, 3); this.touch(); return; }
    if (e.target === this.canvas) { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k) { e.preventDefault(); o.yaw += k[0]; o.pit = clip(o.pit + k[1], -1.35, 1.35); this.touch(); } return; }
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const l = this.row(), i = l.findIndex((x) => x.id === this.S.id); this.go({ id: l[(i + d + l.length) % l.length].id }); }
  }
}
