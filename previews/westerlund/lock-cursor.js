// The hand on the screen. The cursor of the fight is the mouse itself: the browser draws it, at its own speed, and never waits for a picture of the page. The page only reads its place, and never holds the mouse. Pure, no page
//   const h = new Hand()   h.move(e, W, H): a mouse event   h.at → { x, y }: the place that the fight counts   h.open(on, at): the menu on E opens, on: the ship that he holds, at: the middle of the menu   h.rides(on): that ship moves   h.close()   h.flick → { x, y } the way of the mouse since the menu opened: near an edge the menu stands beside the mouse, and only the direction of the hand counts
// While the menu is open the fight counts the place where he was, on the ship that he holds. When it closes, the place of the mouse counts again, at once: a page cannot move a mouse. h.ghost → where he was, until he is back there or some time went by, so that he finds it
export const STARTS = 6 /* px that the mouse has to move before the menu listens to it */, FINDS = 1.4 /* s that the ghost stays after the menu */, THERE = 24 /* px: he is back */;
const inside = (v, most) => Math.max(0, Math.min(most, v));
export class Hand {
  constructor() { this.mouse = { x: 0, y: 0 }; this.at = this.mouse; this.known = false; this.menu = null; this.was = null; this.W = this.H = 1e9; }
  // a fight begins, and the page has not heard of the mouse yet
  starts(x, y) { if (!this.known) this.at = this.mouse = { x, y }; }
  move(e, W, H) { this.W = W; this.H = H; this.known = true; this.mouse = { x: inside(e.clientX, W), y: inside(e.clientY, H) }; const M = this.menu; if (!M) this.at = this.mouse; else if (Math.hypot(this.mouse.x - M.from.x, this.mouse.y - M.from.y) > STARTS) M.moved = true; }
  open(on, at) { this.was = null; this.menu = { rel: { x: this.at.x - on.x, y: this.at.y - on.y }, at, from: this.mouse, moved: false }; }
  rides(on, dt = 0) { const put = (rel) => ({ x: inside(on.x + rel.x, this.W), y: inside(on.y + rel.y, this.H) }); if (this.menu) { if (on) this.at = put(this.menu.rel); return; } const G = this.was; if (!G) return; G.left -= dt; if (on) G.at = put(G.rel); if (G.left <= 0 || Math.hypot(G.at.x - this.mouse.x, G.at.y - this.mouse.y) < THERE) this.was = null; }
  close() { if (!this.menu) return null; const f = this.flick; this.was = { rel: this.menu.rel, at: this.at, left: FINDS }; this.menu = null; this.at = this.mouse; return f; }
  get ghost() { return this.was?.at || null; }
  get flick() { const M = this.menu; return !M ? null : M.moved ? { x: this.mouse.x - M.from.x, y: this.mouse.y - M.from.y } : { x: 0, y: 0 }; }
}
// the menu: a half on top, a half below, each with its choices from left to right. → the one that the flick points at, or null in the middle
export const HALF = .1 /* rad that stay empty at the left and at the right */, DEAD = 16 /* px of 810: so far from the middle it is a choice */;
export const places = (up, down) => { const l = [], put = (list, from, back) => { const w = (Math.PI - 2 * HALF) / list.length; list.forEach((q, i) => { const j = back ? list.length - 1 - i : i; l.push({ ...q, a0: from + HALF + j * w, a1: from + HALF + (j + 1) * w }); }); }; if (up.length) put(up, Math.PI, false); if (down.length) put(down, 0, true); return l; };
// what stands in it now: the missiles on top and the orders to the crew below, where the ship has a crew that repairs in a battle (lock-crew.js)
// without a crew that repairs, the missiles have the whole round: one direction for each kind, up, right, down and left
export const around = (l) => l.map((q, i) => { const w = 2 * Math.PI / l.length, a = (1.5 * Math.PI - w / 2 + i * w + 2 * Math.PI) % (2 * Math.PI); return { ...q, a0: a + HALF / 2, a1: a + w - HALF / 2 }; });
export const choices = (f) => { const rack = f.rack.map((m) => ({ id: m.id, name: m.name, n: m.left, good: m.left > 0, on: m.on, says: f.law?.lines && !f.practice ? '' /* in the difficulty test he learns the kinds by himself (the Maintainer, 2026-12-31) */ : m.short })); return f.crew ? places(rack, f.crew.rack.map((o) => ({ id: o.id, name: o.name, crew: true, good: o.good, on: o.on, says: o.says }))) : rack.length > 1 ? around(rack) : []; };
export const points = (l, flick, U) => { if (!flick || Math.hypot(flick.x, flick.y) < DEAD * U) return null; const a = (Math.atan2(flick.y, flick.x) + 2 * Math.PI) % (2 * Math.PI); return l.find((q) => a >= q.a0 && a < q.a1 || a + 2 * Math.PI >= q.a0 && a + 2 * Math.PI < q.a1) || null; };
