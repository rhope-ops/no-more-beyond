// The tab "Game now": the pages of the game as they are at this moment, open inside the shipyard. They are the real pages, not copies, so this tab is never behind them.
// The last button shows the list of the Administrator's requests (orders.js).
// Each page is a private artifact of its own. Only the chosen page runs, and it stops when the tab closes. Where the page cannot show another one (a local copy, an old browser), a link stays
import { AS_OF, ORDERS, STATES } from './orders.js';
// [heading, pages: [key, name, line, address]]. The newest work first
export const SHELVES = [
  ['The fight', [
    ['difficulty', 'Difficulty test', 'You played test 1 on December 30. Test 2 is in work: four ways in which the enemy attacks.', 'https://claude.ai/artifact/1S3vGTdisc9C1kBLuCPhHH'],
    ['firing', 'Firing Solution', 'The core of the game. This page is public and shows an older version than the difficulty test.', 'https://claude.ai/artifact/XpZ3EX37UPgYLu1GPZydjH'],
  ]],
  ['The sandbox', [
    ['guided', 'Guided play', 'The first mission for the Union, with the map, a wreck and the older fight. On hold: the Firing Solution comes first.', 'https://claude.ai/artifact/VaEWxECZNXGLxKDecdK584'],
    ['start', 'New game', 'The new start screen. Its question is in Pending Approval.', 'https://claude.ai/artifact/7EGJGdRAzGZEXLhH4H4WLM'],
    ['hexmaps', 'Two hex maps', 'The angled map in two versions. You chose map 1, the hybrid. It is not in the game yet.', 'https://claude.ai/artifact/KNjqKF2s7S6zAp46gNuU62'],
    ['market', 'Guild shipyard at work', 'Sofala Yard, before: Market Street. Ships dock and are repaired while you watch.', 'https://claude.ai/artifact/SR7skmnoW7t2QVKNu32Qto'],
    ['hub', 'Ship hub', 'A cutaway of your ship: each room, the cargo hold and the crew at work.', 'https://claude.ai/artifact/7u7DV4a96mHCmChjsx6Byd'],
    ['talks', 'Talks, trade, map and fight', 'The interface that you chose. Trade and talks with each faction.', 'https://claude.ai/artifact/DLL7CDzKPYhbZXZUzNiykW'],
  ]],
  ['Sounds and models', [
    ['big', 'Battle across a system', 'You lead 12 or 24 ships in one large battle. Its question is in Pending Approval.', 'https://claude.ai/artifact/WE2UELVs4BZ5u9bbAHy4cf'],
    ['board', 'Sound board', 'The sounds of the fight, each one on its own button.', 'https://claude.ai/artifact/AKe1HMqPZLLaXJwnZURe9J'],
    ['monitor', 'Monitor 44 in 3D', 'The old hull with proper engines and the new barrel. You approved it on December 30, and it now stands with the Union ships.', 'https://claude.ai/artifact/4CUS1qjaxETk8uYa1JawMC'],
  ]],
  ['Older', [
    ['fight', 'The older fight', 'The fight of the guided play on its own page. The Firing Solution replaces it.', 'https://claude.ai/artifact/9yha9j3egBg8RuMM2b2pgY'],
    ['game', 'The older game', 'Trade, war and crew in a world that runs by itself. Without the new fight.', 'https://claude.ai/artifact/AXnMxaaCugbPHxWQK6x8s7'],
  ]],
  ['The list', [['list', 'Your requests', `What you asked for, and where it stands. ${AS_OF}.`]]],
];
export const PAGES = SHELVES.flatMap(([, l]) => l);
export class NowPage {
  constructor({ root, el, state, keep }) { Object.assign(this, { root, el, S: state, keep, job: 0 }); }
  open() {
    this.close(); const { el, S } = this, me = this.job, P = PAGES.find(([id]) => id === S.now) || PAGES[0], [id, name, line, href] = P, box = el('div', { className: 'nowbox', id: `now-${id}` }, !href ? this.list() : el('a', { href, target: '_blank', rel: 'noopener', textContent: `Open ${name} on its own page` }));
    this.root.replaceChildren(el('div', { className: 'nowbar' }, el('div', { className: 'showheads' }, ...SHELVES.map(([h, l]) => el('div', { className: 'showhead', attr: { role: 'group', 'aria-label': h } }, el('h2', { textContent: h }), el('div', { className: 'showtabs' }, ...l.map(([k, n]) => el('button', { textContent: n, onclick: () => { S.now = k; this.keep(); this.open(); }, attr: { 'aria-pressed': k === id } })))))), el('p', { textContent: line })), box);
    if (href) (async () => { let q = null; try { const embed = await window.claude?.use?.('embed'); if (me !== this.job) return; q = await embed?.render?.(box, { server: 'Artifacts', tool: 'render_artifact', input: { slug: href }, theme: 'dark' }); } catch (x) { console.warn('The page did not open here. The link stays.', x); } if (me !== this.job) q?.remove?.(); else this.live = q; })();
  }
  list() {
    const { el } = this, all = ORDERS.flatMap(([, l]) => l), n = (s) => all.filter((o) => o[1] === s).length;
    return el('div', { className: 'orders', tabIndex: 0, attr: { role: 'region', 'aria-label': 'Your requests' } }, el('p', { className: 'sum', textContent: Object.entries(STATES).filter(([s]) => n(s)).map(([s, w]) => `${w}: ${n(s)}`).join('  ·  ') }),
      ...ORDERS.map(([g, l]) => el('section', {}, el('h2', { textContent: g }), el('ul', {}, ...[...l].sort((a, b) => Object.keys(STATES).indexOf(a[1]) - Object.keys(STATES).indexOf(b[1])).map(([what, s, where]) => el('li', { className: `o-${s}` }, el('span', { textContent: STATES[s] }), el('div', {}, el('b', { textContent: what }), where ? el('p', { textContent: where }) : null)))))));
  }
  close() { this.job++; this.live?.remove?.(); this.live = null; this.root.replaceChildren(); }
}
