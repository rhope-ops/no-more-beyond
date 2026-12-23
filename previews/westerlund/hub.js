// The page to try the ship hub alone: a new world with the yard and the crew, and the start ship. In the game, game.js opens hubView() with the views of its worker. Moves are kept in this page only, until the crew system has posts (docs/tasks/westerlund-crew-4.md on claude/westerlund-crew)
// hub.html?seed=7
import { Show } from './show.js';
import { SYSTEMS, create } from './game-systems.js';
import yard, { designOf, screenOf } from './join-yard.js';
import crew from './join-crew.js';
import { Crew } from './people.js';
import { peopleOf } from './hub-crew.js';
import { hubView } from './hub-view.js';
const face = document.querySelector('#face'), load = document.querySelector('#load'), el = (tag, o = {}, ...kids) => { const { attr, ...p } = o, e = Object.assign(document.createElement(tag), p); for (const k in attr) e.setAttribute(k, attr[k]); e.append(...kids.filter((k) => k != null)); return e; };
// the same small stage as in game.js, without the page round it
class Stage extends Show {
  constructor() { super({ root: face, el, rate: () => null, note: () => null, ship: null, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, state: {}, keep() {} }); this.on = this.play = true; this.group = 'game'; this.e = { id: 'game' }; this.face = face; }
  build() {} fail(k, x) { console.error(k, x); this.drop(); load.textContent = 'This view stopped. Load the page again.'; }
  async show(make) { this.drop(); const me = ++this.job; this.mood(); const v = await this.start(make, false); v.changed = () => { this.dirty = true; }; await this.prepare(v, face, me); this.view = v; this.t = 0; face.replaceChildren(this.gl().domElement, v.el); this.fit(v.el, face); this.settle(); v.step(0, 0); load.textContent = ''; return v; }
}
// the columns that view().crew.people will have
const columns = (c) => { const n = [...c.id.keys()], f = (g) => n.map(g); return { id: [...c.id], name: f((i) => c.name(i)), kind: f((i) => c.who(i).kind), dept: f((i) => c.who(i).dept), rank: [...c.rank], role: [...c.role], level: f((i) => c.level(i)), skill: f((i) => c.skill(i)), mood: [...c.mood], bed: f((i) => Math.max(0, c.out[i])) }; };
const g = create({ seed: +new URLSearchParams(location.search).get('seed') || 7, systems: [...SYSTEMS, yard, crew] }), w = g.w, s = w.ships[w.me.ship], c = Crew.load(w.sys.crew.crews[w.me.ship]), stage = new Stage();
let hold = null; face.addEventListener('pointerdown', (q) => { if (!q.target.closest('button')) hold = [q.clientX, q.clientY]; }); addEventListener('pointermove', (q) => { if (!hold || !q.buttons) { hold = null; return; } stage.view?.drag((q.clientX - hold[0]) / face.clientWidth, (q.clientY - hold[1]) / face.clientHeight); hold = [q.clientX, q.clientY]; }); face.addEventListener('wheel', (q) => { q.preventDefault(); stage.view?.zoom(Math.exp(q.deltaY * .001)); }, { passive: false });
window.hub = stage; try { await stage.show((ctx) => hubView(ctx, { ship: { name: s.name || designOf(s).name, state: s.state, screen: screenOf(s), design: designOf(s), hold: { ore: 7e4, ...s.hold } }, people: peopleOf(columns(c)), posts: {}, act: () => true, note: 'Test page: the load is a sample, and a move is not saved.' })); window.ready = true; } catch (x) { console.error(x); load.textContent = 'This view did not start. Load the page again.'; }
let was = performance.now(); const turn = (now) => { const ms = now - was; was = now; stage.frame(ms); requestAnimationFrame(turn); }; requestAnimationFrame(turn);
