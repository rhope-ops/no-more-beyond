// The ship hub as a screen that any page can open. It needs no page of its own: a host element with a size, the views of the world, and one function for orders. hub.html is a page that does it, with a new world
//   const h = await open(host, data, order)
//     host    an element with a size (position: relative or absolute). The hub fills it, with a 16:9 picture in the middle. It loads its own style
//     data    the view of the world: { hub: view.hub (join-hub.js), crew: view.crew (join-crew.js), me: view.me, radar: shipRadar() of radar-data.js }. More fields do no harm, so the whole view() is right. Also: drive: true when the drive is on (else the hub reads it from the trip in me), note: a sentence under the name
//     order   async (what, ...): order('ask', 'hub', 'plan', { moves })   -> the answer of the world's ask()
//                                order('act', 'crew', 'post', { id, to }) -> the answer of the world's act(): { ok, why }. Also 'assign'
//                                order('view')                            -> the view after it, in the form of data
//                                order('close')                           -> the player wants to leave (Escape on the whole ship, or the button)
//     In the address, ?style=nmb (or spc, mma): the bridge in the style of that faction, and the hub opens in it. For the choice of the Maintainer (docs/tasks/westerlund-hub-styles.md)
//     h.set(data)   the world has changed. The hub opens again by itself when the ship was built in another way or is gone
//     h.close()     stops the drawing, gives the memory back and empties the host. h.view: the view of hub-view.js, or null. h.stage: the drawing
import { Show } from './show.js';
import { screenOf } from './join-yard.js';
import { moveAll } from './join-hub.js';
import { hubView } from './hub-view.js';
import { shipOn } from './radar.js';
import { styleOf } from './hub-room.js';
const el = (tag, o = {}, ...kids) => { const { attr, ...p } = o, e = Object.assign(document.createElement(tag), p); for (const k in attr) e.setAttribute(k, attr[k]); e.append(...kids.filter((k) => k != null)); return e; };
// the same small stage as in game.js, without the page round it
class Stage extends Show {
  constructor(face) { super({ root: face, el, rate: () => null, note: () => null, ship: null, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, state: {}, keep() {} }); this.on = this.play = true; this.group = 'game'; this.e = { id: 'game' }; this.face = face; }
  build() {} fail(k, x) { console.error(k, x); this.drop(); this.broke?.(x); }
  async show(make) { this.drop(); const me = ++this.job; this.mood(); const v = await this.start(make, false); v.changed = () => { this.dirty = true; }; try { await this.prepare(v, this.face, me); } catch (x) { v.dispose(); throw x; } if (me !== this.job) { v.dispose(); return null; } this.view = v; this.t = 0; this.face.replaceChildren(this.gl().domElement, v.el); this.fit(v.el, this.face); this.settle(); v.step(0, 0); return v; }
}
const styles = () => Promise.all(['show.css', 'show-charts.css', 'hub.css', 'radar.css'].map((f) => { const href = new URL(f, import.meta.url).href; return [...document.styleSheets].some((s) => s.href === href) || document.querySelector(`link[href="${href}"]`) ? null : new Promise((ok) => { const l = el('link', { rel: 'stylesheet', href, onload: ok, onerror: ok }); document.head.append(l); }); }));
// the drive is on when the next stop of the trip is a flight with the drive
export const burns = (d) => d.drive ?? (d.me?.trip?.stops?.[d.me.trip.n]?.what === 'fly');
export async function open(host, data, order) {
  await styles(); const face = el('div', { className: 'hubface' }), stage = new Stage(face), off = new AbortController(), on = { signal: off.signal }; host.replaceChildren(face); let hold = null, shut = false, now = data, turn = 0, run = null, old = false, chart = null; // run: the start that goes on now. old: it is for another ship
  const words = (t) => face.replaceChildren(el('div', { className: 'hubnone' }, el('p', { textContent: t }), el('button', { type: 'button', textContent: 'Back', onclick: () => order('close') })));
  const h = { stage, get view() { return stage.view; },
    async set(d) { const was = now; now = d; if (shut) return; if (run) { if (!fits(d)) none(d); if (!fits(d) || d.hub.design !== was.hub?.design || burns(d) !== burns(was)) { old = true; stage.job++; } return run; } if (!stage.view || !fits(d) || !give(d)) await show(); },
    close() { if (shut) return; shut = true; off.abort(); cancelAnimationFrame(turn); stage.close(); stage.R?.dispose(); stage.R?.forceContextLoss?.(); face.remove(); } };
  const after = async () => { now = await order('view'); return now.hub ? { ok: true, hub: now.hub, people: now.crew.crew.people } : { ok: false, why: 'You have no ship now.' }; };
  const fits = (d) => !!d.hub && !!d.crew?.crew, give = (d) => { chart?.set(d.radar); return stage.view.set({ hub: d.hub, people: d.crew.crew.people, drive: burns(d) }); }, none = (d) => { stage.job++; stage.drop(); words(d.me?.ship ? 'The rooms of this ship are not in your plans. Its people are on the crew list.' : 'You have no ship now.'); };
  // one start at a time. News that come in the middle wait for its end; news of another ship end it, and the next start has the last news
  const show = () => run ||= (async () => { while (!shut) { const d = now; old = false; if (!fits(d)) return none(d); if (await start(d)) { if (now === d || fits(now) && give(now)) return; } else if (!old) return; } })().finally(() => { run = null; });
  async function start(d) { try { const style = await styleOf(new URLSearchParams(location.search).get('style')), v = await stage.show((ctx) => hubView(ctx, { style, hub: d.hub, people: d.crew.crew.people, drive: burns(d), screen: screenOf({ hull: 'yard:small', mods: [d.hub.design], name: d.hub.ship.name }), plan: (moves) => order('ask', 'hub', 'plan', { moves }), move: async (moves) => { const r = await moveAll((...q) => order('ask', ...q), (...q) => order('act', ...q), moves); return r.ok ? after() : r; }, auto: async () => { const r = await order('act', 'crew', 'assign', {}); return r.ok ? after() : r; }, again: () => h.set(now), leave: () => order('close'), note: d.hub.ship.state === 'yard' ? 'Your ship is in the yard. People can move when the work is done.' : d.note || '' })); if (v) { chart = shipOn(v); chart.set(d.radar); const b = style && Object.keys(d.hub.work).find((k) => k.startsWith('bridge')); if (b) v.go(b); } return v; } catch (x) { if (shut || old) return null; console.error(x); words('This view did not start.'); return null; } }
  stage.broke = () => words('This view stopped.');
  face.addEventListener('pointerdown', (q) => { if (!q.target.closest('button')) hold = [q.clientX, q.clientY]; }, on); addEventListener('pointermove', (q) => { if (!hold || !q.buttons) { hold = null; return; } stage.view?.drag((q.clientX - hold[0]) / face.clientWidth, (q.clientY - hold[1]) / face.clientHeight); hold = [q.clientX, q.clientY]; }, on); face.addEventListener('wheel', (q) => { if (q.target.closest('nav,.crew')) return; q.preventDefault(); stage.view?.zoom(Math.exp(q.deltaY * .001)); }, { ...on, passive: false });
  await show(); let was = performance.now(); const loop = (t) => { if (shut) return; const ms = t - was; was = t; stage.frame(ms); turn = requestAnimationFrame(loop); }; turn = requestAnimationFrame(loop); return h;
}
