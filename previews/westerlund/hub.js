// The page to try the ship hub alone: a new world and its start ship. In the game, game.js opens hubView() with the views and the acts of its worker. A move is a real act of the crew system, and the world is saved in this browser
// hub.html?seed=7      hub.html?new: forget the saved one
import { Show } from './show.js';
import { SYSTEMS, create, open } from './game-systems.js';
import hubPart from './join-hub.js';
import { screenOf } from './join-yard.js';
import { hubView } from './hub-view.js';
const face = document.querySelector('#face'), load = document.querySelector('#load'), el = (tag, o = {}, ...kids) => { const { attr, ...p } = o, e = Object.assign(document.createElement(tag), p); for (const k in attr) e.setAttribute(k, attr[k]); e.append(...kids.filter((k) => k != null)); return e; };
// the same small stage as in game.js, without the page round it
class Stage extends Show {
  constructor() { super({ root: face, el, rate: () => null, note: () => null, ship: null, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, state: {}, keep() {} }); this.on = this.play = true; this.group = 'game'; this.e = { id: 'game' }; this.face = face; }
  build() {} fail(k, x) { console.error(k, x); this.drop(); load.textContent = 'This view stopped. Load the page again.'; }
  async show(make) { this.drop(); const me = ++this.job; this.mood(); const v = await this.start(make, false); v.changed = () => { this.dirty = true; }; await this.prepare(v, face, me); this.view = v; this.t = 0; face.replaceChildren(this.gl().domElement, v.el); this.fit(v.el, face); this.settle(); v.step(0, 0); load.textContent = ''; return v; }
}
const SAVE = 'westerlund-hub', q = new URLSearchParams(location.search), systems = [...SYSTEMS.filter((p) => p.id !== 'hub'), hubPart], stage = new Stage(); let g = null; try { const t = !q.has('new') && !q.has('seed') && localStorage.getItem(SAVE); if (t) g = open(t, { systems }); } catch (x) { console.warn('The saved world does not open. A new one starts.', x); } g ??= create({ seed: +q.get('seed') || 7, systems });
const now = () => { const v = g.view(); try { localStorage.setItem(SAVE, g.save()); } catch { /* a browser without a store: the moves last until the page closes */ } return { ok: true, hub: v.hub, people: v.crew.crew.people }; }, act = (name, o) => { const a = g.act('crew', name, o); return a.ok ? null : { ok: false, why: a.why }; };
let hold = null; face.addEventListener('pointerdown', (q) => { if (!q.target.closest('button')) hold = [q.clientX, q.clientY]; }); addEventListener('pointermove', (q) => { if (!hold || !q.buttons) { hold = null; return; } stage.view?.drag((q.clientX - hold[0]) / face.clientWidth, (q.clientY - hold[1]) / face.clientHeight); hold = [q.clientX, q.clientY]; }); face.addEventListener('wheel', (q) => { if (q.target.closest('nav')) return; q.preventDefault(); stage.view?.zoom(Math.exp(q.deltaY * .001)); }, { passive: false });
window.hub = stage; window.world = g;
try { const { hub, people } = now(); if (!hub) throw new Error('no ship'); await stage.show((ctx) => hubView(ctx, { hub: { ...hub, ship: { ...hub.ship, hold: Object.keys(hub.ship.hold).length > 1 ? hub.ship.hold : { ...hub.ship.hold, ore: 7e4 } } }, people, screen: screenOf(g.w.ships[hub.ship.id]), plan: (moves) => g.ask('hub', 'plan', { moves }), move: (moves) => { for (const [id, to] of moves) { const no = act('post', { id, to }); if (no) return no; } return now(); }, auto: () => act('assign', {}) || now(), note: 'Test page: the load is a sample.' })); window.ready = true; } catch (x) { console.error(x); load.textContent = 'This view did not start. Load the page again.'; }
let was = performance.now(); const turn = (now) => { const ms = now - was; was = now; stage.frame(ms); requestAnimationFrame(turn); }; requestAnimationFrame(turn);
