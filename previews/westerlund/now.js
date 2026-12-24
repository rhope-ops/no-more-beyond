// The tab "Game now": the pages of the game as they are at this moment, open inside the shipyard. They are the real pages, not copies, so this tab is never behind them.
// Each page is a private artifact of its own. Only the chosen page runs, and it stops when the tab closes. Where the page cannot show another one (a local copy, an old browser), a link stays
export const PAGES = [
  ['hub', 'Ship hub', 'Your ship, cut open. Each room, with the cargo hold, and the crew at work.', 'https://claude.ai/artifact/7u7DV4a96mHCmChjsx6Byd'],
  ['talks', 'Talks, trade, map and fight', 'The chosen interface, In the place. Trade and talks with each faction.', 'https://claude.ai/artifact/DLL7CDzKPYhbZXZUzNiykW'],
  ['game', 'Play the game', 'The game as it runs now.', 'https://claude.ai/artifact/AXnMxaaCugbPHxWQK6x8s7'],
];
export class NowPage {
  constructor({ root, el, state, keep }) { Object.assign(this, { root, el, S: state, keep, job: 0 }); }
  open() {
    this.close(); const { el, S } = this, me = this.job, P = PAGES.find(([id]) => id === S.now) || PAGES[0], [id, name, line, href] = P, box = el('div', { className: 'nowbox', id: `now-${id}`, title: name }, el('a', { href, target: '_blank', rel: 'noopener', textContent: `Open ${name} on its own page` }));
    this.root.replaceChildren(el('div', { className: 'nowbar' }, el('div', { className: 'showtabs', attr: { role: 'group', 'aria-label': 'Pages of the game' } }, ...PAGES.map(([k, n]) => el('button', { textContent: n, onclick: () => { S.now = k; this.keep(); this.open(); }, attr: { 'aria-pressed': k === id } }))), el('p', { textContent: line })), box);
    (async () => { let q = null; try { const embed = await window.claude?.use?.('embed'); if (me !== this.job) return; q = await embed?.render?.(box, { server: 'Artifacts', tool: 'render_artifact', input: { slug: href }, theme: 'dark' }); } catch (x) { console.warn('The page did not open here. The link stays.', x); } if (me !== this.job) q?.remove?.(); else this.live = q; })();
  }
  close() { this.job++; this.live?.remove?.(); this.live = null; this.root.replaceChildren(); }
}
