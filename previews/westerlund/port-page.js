// The living port on the page: opens a port for a station, runs the clock, gives the panel. Rules: port.js. Drawing: port-view.js.
import { Port, TICK } from './port.js';
import { PortView, STATE } from './port-view.js';
import { berthing, fitted, measuring, racks } from './port-site.js';
import { CLASSES, GOODS, GUESTS, SIZES, WORKERS } from './port-data.js';

const VIEWS = [['all', 'Station'], ['berth', 'Berth'], ['work', 'Work'], ['ship', 'Ship'], ['crew', 'Shuttle']], SPEEDS = [1, 4, 16];
const WARM = 420;                                                   // seconds that a new port has already lived when it opens
const SLICE = 9;                                                    // milliseconds of work before the page may draw again
const cr = (n) => `${Math.round(n).toLocaleString()} cr`;

// the present ships of a fleet whose first sets are not in use any more: two small ones, the freighter and one capital ship. The hulls for war between them have no free way over the hold
const NOW = { exu: [['role1', 'role3'], ['role6'], ['role7']] };
const hulls = (f, n, both) => { const q = NOW[f.slice(3)]; return q ? q[n - 1].slice(0, both ? 2 : 1).map((key) => ({ lang: 'P', key })) : (both ? ['A', 'B'] : ['A']).map((lang) => ({ lang, key: `ship${n}` })); }, sets = (f) => (NOW[f.slice(3)] ? ['P'] : ['A', 'B']);

export class PortPage {
  constructor({ el, change, aim }) { this.el = el; this.change = change; this.aim = aim; this.kept = new Map(); this.look = 'berth'; this.index = 0; this.speed = 1; this.acc = 0; }
  get on() { return !!this.view; }

  // which ships come here: both languages of the home fleet, and two fleets that trade with it
  static guests(home, size) { if (home === 'f2-nmb') return [...PortPage.guests('f2-uic', size).filter((q) => !q.ride && !q.mines), { f: home, lang: 'P', key: 'craft1', ride: true }, { f: home, lang: 'P', key: 'craft2', cls: 0, mines: true }, ...(SIZES[size].classes[1] ? [{ f: home, lang: 'P', key: 'role6', cls: 1 }] : [])]; /* its own ships are for war: the UIC brings the goods */
    const all = [home.slice(3), ...GUESTS[home.slice(3)]].map((f) => `f2-${f}`), need = SIZES[size].classes; return [...[1, 2, 3].filter((n) => need[n - 1]).flatMap((n) => all.flatMap((f) => (f === home || n < 3 ? hulls(f, n, f === home) : []).map((q) => ({ f, ...q, cls: n - 1 })))), ...sets(home).flatMap((lang) => [{ f: home, lang, key: 'craft1', ride: true }, { f: home, lang, key: 'craft2', cls: 0, mines: true }]), ...all.filter((f) => !NOW[f.slice(3)] && need[f === 'f2-spc' ? 2 : 1] && (size > 2 || f === home)).map((f) => ({ f, lang: 'R', key: 'role6', cls: f === 'f2-spc' ? 2 : 1 }))]; } // role6: the freighters. The one of the Spacers is as long as a capital ship

  // station: the built model. ships: Map id -> { userData, fleet, cls }. survey: the slow part, in steps of some tens of milliseconds. ready() rests between the steps, so that the page still draws; open() does what is left at once
  *survey(key, station, fleet, size, ships) {
    if (this.kept.has(key)) return; const guests = [...ships].filter(([, s]) => !s.ride), S = fitted(size, guests.map(([, s]) => s), fleet), models = [];
    for (const [id, s] of guests) { const m = yield* measuring(s.u, size, CLASSES[s.cls].hold, S); if (m) models.push({ id, fleet: s.fleet, cls: s.cls, mines: s.mines, ...m }); yield; } S.fit = Math.max(S.fit, ...models.map((m) => m.wide)); const site = yield* berthing(station, size, S); yield;
    const port = new Port({ size, fitted: S, fleet, front: site.front, models, berths: site.list, open: racks(station) }, [...key].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, size)); for (let t = 0; t < WARM; t += 5) { this.run(port, 5); yield; } this.kept.set(key, { site, port });
  }
  // ready() does the survey and makes the picture of the port, a few milliseconds at a time. compile: gives the shaders to the graphics card and waits for them. A newer call stops an older one
  async ready(key, station, fleet, size, ships, paint, compile) {
    this.next?.view.dispose(); this.next = null; const me = this.turn = (this.turn || 0) + 1, slow = async (steps) => { let t = performance.now(); for (const _ of steps) if (performance.now() - t > SLICE) { await new Promise((r) => setTimeout(r)); if (me !== this.turn) return false; t = performance.now(); } return true; };
    if (!await slow(this.survey(key, station, fleet, size, ships))) return; const view = this.draft(key, station, ships, paint); if (await slow(view.steps)) await compile?.(view.g); if (me === this.turn) this.next = { key, view }; else view.dispose();
  }
  draft(key, station, ships, paint) { const k = this.kept.get(key); return new PortView(k.port, { ...paint, model: (id) => ships.get(id).u, pier: k.site.pier, home: station.box, rides: [...ships].filter(([, s]) => s.ride).map(([id]) => id) }, true); }
  open(key, station, fleet, size, ships, paint) {
    this.close(); let view = this.next?.key === key ? this.next.view : null; if (this.next && !view) this.next.view.dispose(); this.next = null; if (!view) { for (const _ of this.survey(key, station, fleet, size, ships)); view = this.draft(key, station, ships, paint); for (const _ of view.steps); }
    this.port = this.kept.get(key).port; this.ships = ships; this.view = view; const i = this.port.berths.findIndex((b) => b.ship?.state === 'work'); this.index = Math.max(0, i); this.view.update(9); if (this.look === 'work') this.aim(this.view.side(this.index)); return this.view.g;
  }
  close() { this.view?.dispose(); this.view = null; }
  run(port, seconds) { for (let i = 0; i < seconds / TICK; i++) port.step(); port.fx.length = 0; }

  // sec: time on the screen. Returns the box to look at
  step(sec, height) { this.port.pace = this.speed; this.acc = Math.min(this.acc + sec * this.speed, 6); while (this.acc >= TICK) { this.port.step(); this.acc -= TICK; } for (const s of this.ships.values()) if (s.u !== this.station) s.u.step(sec, true); this.view.f = this.acc / TICK; this.view.update(sec, height); }
  skip(seconds, height) { this.view.f = 1; this.run(this.port, seconds); this.view.update(9, height); }
  draw(height) { this.view.f = 1; this.view.update(9, height); } // no motion: doors, gates and turns are at their end
  box() { return this.view.focus(this.look, this.index); }
  labels() { return this.look === 'work' ? [] : this.view.labels(); }
  see(what) { const n = { ship: this.port.here, crew: this.port.shuttles }[what]?.length ?? this.port.berths.length; this.index = this.look === what && n ? (this.index + 1) % n : what === 'all' ? this.index : Math.min(this.index, Math.max(0, n - 1)); this.look = what; if (what === 'work') this.aim(this.view.side(this.index)); }

  // ---------- panel
  panel() {
    const { el } = this, S = this.port.size, hand = this.port.spec.fleet === 'uic' /* no robots there */, people = this.port.berths.length, crew = S.workers.map(([k, n]) => `${n * people} ${n * people > 1 ? { pair: 'pairs of crew', hand: 'single crew', crane: 'cranes', drone: hand ? 'cargo pods with a driver' : 'drones' }[k] : k === 'drone' && hand ? 'cargo pod with a driver' : WORKERS[k].name.toLowerCase()}`).join(', ');
    const press = (text, on, fn, id) => el('button', { id: id || '', textContent: text, onclick: () => { fn(); this.change(); }, attr: { 'aria-pressed': on } });
    return el('div', { id: 'port' }, el('p', { className: 'facts', textContent: `${people} berths. ${crew}. The deck moves along each ship to the place where its cargo is.` }),
      el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Camera' } }, ...VIEWS.map(([k, n]) => press(n, this.look === k, () => this.see(k), `p-${k}`))),
      el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Speed' } }, ...SPEEDS.map((x) => press(`${x}×`, this.speed === x, () => { this.speed = x; })), el('button', { id: 'p-skip', textContent: 'Skip 1 minute', onclick: () => { this.skip(60); this.change(); } })),
      el('p', { className: 'facts', textContent: 'Press a camera again to see the next one.' }), el('div', { id: 'p-berths' }), el('div', { id: 'p-stock' }), el('ol', { id: 'p-log', attr: { 'aria-label': 'What happens in the port' } }));
  }
  refresh(root) {
    const { el, port } = this, B = root.querySelector('#p-berths'); if (!B) return; const L = root.querySelector('#p-log'), T = root.querySelector('#p-stock');
    const waits = port.here.filter((s) => s.state === 'hold').length, rows = port.berths.map((b, i) => [`${i === this.index && !['ship', 'crew'].includes(this.look) ? '› ' : ''}Berth ${i + 1}`, b.ship ? `${b.ship.name}, ${STATE[b.ship.state]}` : 'free']); rows.push(['Shuttles', port.shuttles.map((s) => ({ rest: 'boarding', out: 'flying', meet: 'at a ship', board: 'at a ship', part: 'at a ship', land: 'landing' }[s.state])).join(', ')], ['Crew ashore', String(port.ashore)]); if (waits) rows.push(['Waiting', `${waits} ship${waits > 1 ? 's' : ''}`]);
    const key = rows.flat().join(); if (B.dataset.k !== key) { B.dataset.k = key; B.replaceChildren(...rows.map(([a, b]) => el('p', {}, a, el('span', { textContent: b })))); }
    const goods = Object.entries(GOODS).map(([g, d]) => [d.name, Math.round(port.stock[g] / port.cap * 100), cr(port.price(g))]), k2 = goods.flat().join(); if (T.dataset.k !== k2) { T.dataset.k = k2; T.replaceChildren(el('h3', { textContent: 'Stores and prices' }), ...goods.map(([n, full, price]) => { const bar = el('i'); bar.style.width = `${full}%`; return el('p', {}, n, el('b', {}, bar), el('span', { textContent: `${full}% full, ${price}` })); })); }
    const k3 = `${port.log.length}${port.log.at(-1)?.t}`; if (L.dataset.k !== k3) { L.dataset.k = k3; L.replaceChildren(...port.log.slice(-4).map((x) => el('li', { textContent: `${Math.floor(x.t / 60)}:${String(Math.floor(x.t % 60)).padStart(2, '0')}  ${x.text}` }))); }
  }
}
