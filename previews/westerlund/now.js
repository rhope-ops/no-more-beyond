// The tab "Game now": the pages of the game as they are at this moment, open inside the shipyard. They are the real pages, not copies, so this tab is never behind them.
// The last button shows the list of the Administrator's requests (orders.js).
// Each page is a private artifact of its own. Only the chosen page runs, and it stops when the tab closes. Where the page cannot show another one (a local copy, an old browser), a link stays
import { AS_OF, ORDERS, STATES } from './orders.js';
export const PAGES = [
  ['guided', 'Guided play', 'Your first order for the Union: new game, the map, the hex, the wreck and the fight.', 'https://claude.ai/artifact/VaEWxECZNXGLxKDecdK584'],
  ['fight', 'The fight', 'The fight alone, without the way to it.', 'https://claude.ai/artifact/9yha9j3egBg8RuMM2b2pgY'],
  ['hexmaps', 'Two hex maps', 'The angled map in two versions. You picked map 1, the hybrid. It isn’t in the game yet.', 'https://claude.ai/artifact/KNjqKF2s7S6zAp46gNuU62'],
  ['hub', 'Ship hub', 'Your ship, cut open. Each room, with the cargo hold, and the crew at work.', 'https://claude.ai/artifact/7u7DV4a96mHCmChjsx6Byd'],
  ['talks', 'Talks, trade, map and fight', 'The chosen interface, In the place. Trade and talks with each faction.', 'https://claude.ai/artifact/DLL7CDzKPYhbZXZUzNiykW'],
  ['game', 'Play the game', 'The older game with the living world: trade, war, crew. The new fight and the guided play are not in it yet.', 'https://claude.ai/artifact/AXnMxaaCugbPHxWQK6x8s7'],
  ['list', 'Your requests', `Everything that you asked for, and where it stands. ${AS_OF}.`],
];
export class NowPage {
  constructor({ root, el, state, keep }) { Object.assign(this, { root, el, S: state, keep, job: 0 }); }
  open() {
    this.close(); const { el, S } = this, me = this.job, P = PAGES.find(([id]) => id === S.now) || PAGES[0], [id, name, line, href] = P, box = el('div', { className: 'nowbox', id: `now-${id}` }, !href ? this.list() : el('a', { href, target: '_blank', rel: 'noopener', textContent: `Open ${name} on its own page` }));
    this.root.replaceChildren(el('div', { className: 'nowbar' }, el('div', { className: 'showtabs', attr: { role: 'group', 'aria-label': 'Pages of the game' } }, ...PAGES.map(([k, n]) => el('button', { textContent: n, onclick: () => { S.now = k; this.keep(); this.open(); }, attr: { 'aria-pressed': k === id } }))), el('p', { textContent: line })), box);
    if (href) (async () => { let q = null; try { const embed = await window.claude?.use?.('embed'); if (me !== this.job) return; q = await embed?.render?.(box, { server: 'Artifacts', tool: 'render_artifact', input: { slug: href }, theme: 'dark' }); } catch (x) { console.warn('The page did not open here. The link stays.', x); } if (me !== this.job) q?.remove?.(); else this.live = q; })();
  }
  list() {
    const { el } = this, all = ORDERS.flatMap(([, l]) => l), n = (s) => all.filter((o) => o[1] === s).length;
    return el('div', { className: 'orders', tabIndex: 0, attr: { role: 'region', 'aria-label': 'Your requests' } }, el('p', { className: 'sum', textContent: Object.entries(STATES).map(([s, w]) => `${w}: ${n(s)}`).join('  ·  ') }),
      ...ORDERS.map(([g, l]) => el('section', {}, el('h2', { textContent: g }), el('table', {}, el('tbody', {}, ...[...l].sort((a, b) => Object.keys(STATES).indexOf(a[1]) - Object.keys(STATES).indexOf(b[1])).map(([what, s, where]) => el('tr', { className: `o-${s}` }, el('td', { textContent: STATES[s] }), el('td', {}, el('b', { textContent: what }), where ? el('p', { textContent: where }) : null))))))));
  }
  close() { this.job++; this.live?.remove?.(); this.live = null; this.root.replaceChildren(); }
}
