// The hand on the screen: where the cursor of the fight is, whether the browser holds the mouse or not, and what happens to it while the menu on E is open. The Maintainer, 2026-12-30: "let's leave a "ghost" cursor when the player brings up a radial so when they let go they can see where the cursor will snap back to, or so they can move it there manually". Pure, no page
//   const h = new Hand()   h.move(e, W, H): a mouse event   h.at → { x, y }: the cursor of the fight   h.holds(yes): the browser holds the mouse now, or it does not   h.open(at, R)   h.rides(at): the ship that he holds, in every picture   h.close()   h.flick → { x, y } from the ghost, while the menu is open   h.tip: where the cross of the menu stands
// Held (pointer lock): the page adds up the way of the mouse, so the cursor can really go back. Not held: a page cannot move the mouse. Then the cross goes back at once, and the way between it and the mouse shrinks while he moves
export const BACK = .3 /* px of that way that go with each px of the mouse */;
export class Hand {
  constructor() { this.at = { x: 0, y: 0 }; this.off = { x: 0, y: 0 }; this.held = false; this.menu = null; this.k = 1; this.seen = { px: 0, way: 0 }; this.last = null; this.W = this.H = 1e9; }
  holds(yes) { if (this.held === !!yes) return; this.held = !!yes; if (!this.held && this.last) this.off = { x: 0, y: 0 }; }
  // a fight begins: the cursor stands here until he moves (run 40: it stood in the upper left corner)
  starts(x, y) { this.at = { x, y }; this.off = { x: 0, y: 0 }; }
  // on some screens the browser counts the way of a held mouse in other px than its place. Measured while it is free, so that the hand feels the same
  gauge(e) { const L = this.last; if (L && e.movementX != null) { const px = Math.hypot(e.clientX - L.x, e.clientY - L.y), way = Math.hypot(e.movementX, e.movementY), S = this.seen; if (px > 1 && way > 1 && px < 300) { S.px += px; S.way += way; if (S.px > 250) { this.k = Math.max(.4, Math.min(2.5, S.px / S.way)); S.px *= .5; S.way *= .5; } } } }
  move(e, W, H) {
    this.W = W; this.H = H; let dx, dy; if (this.held) { dx = (e.movementX || 0) * this.k; dy = (e.movementY || 0) * this.k; } else { this.gauge(e); dx = this.last ? e.clientX - this.last.x : 0; dy = this.last ? e.clientY - this.last.y : 0; this.last = { x: e.clientX, y: e.clientY }; }
    if (this.menu) { const M = this.menu, f = M.flick; f.x += dx; f.y += dy; const l = Math.hypot(f.x, f.y); if (l > M.R) { f.x *= M.R / l; f.y *= M.R / l; } return; }
    if (this.held) { this.at = { x: Math.max(0, Math.min(W, this.at.x + dx)), y: Math.max(0, Math.min(H, this.at.y + dy)) }; return; }
    const o = this.off, l = Math.hypot(o.x, o.y), go = l && Math.max(0, l - BACK * Math.hypot(dx, dy)) / l; this.off = { x: o.x * go, y: o.y * go }; this.at = { x: Math.max(0, Math.min(W, e.clientX + this.off.x)), y: Math.max(0, Math.min(H, e.clientY + this.off.y)) };
  }
  // the menu opens. on: where the ship that he holds stands on the screen, R: so far the cross goes from the ghost
  open(on, R) { this.menu = { rel: { x: this.at.x - on.x, y: this.at.y - on.y }, R, flick: { x: 0, y: 0 } }; }
  rides(on) { const M = this.menu; if (M && on) this.at = { x: Math.max(0, Math.min(this.W, on.x + M.rel.x)), y: Math.max(0, Math.min(this.H, on.y + M.rel.y)) }; }
  close() { if (!this.menu) return null; const { flick } = this.menu; this.menu = null; if (!this.held && this.last) this.off = { x: this.at.x - this.last.x, y: this.at.y - this.last.y }; return flick; }
  get flick() { return this.menu?.flick || null; }
  get tip() { const f = this.menu?.flick; return f ? { x: this.at.x + f.x, y: this.at.y + f.y } : this.at; }
}
// the menu: a half on top, a half below, each with its choices from left to right. → the one that the flick points at, or null in the middle
export const HALF = .1 /* rad that stay empty at the left and at the right */, DEAD = 16 /* px of 810: so far from the middle it is a choice */;
export const places = (up, down) => { const l = [], put = (list, from, back) => { const w = (Math.PI - 2 * HALF) / list.length; list.forEach((q, i) => { const j = back ? list.length - 1 - i : i; l.push({ ...q, a0: from + HALF + j * w, a1: from + HALF + (j + 1) * w }); }); }; if (up.length) put(up, Math.PI, false); if (down.length) put(down, 0, true); return l; };
// what stands in it now: the missiles on top, the orders to the crew below, where the fight has a crew that takes orders
export const choices = (f) => places(f.rack.map((m) => ({ id: m.id, name: m.name, n: m.left, good: m.left > 0, on: m.on, says: m.short })), (f.crew?.rack || []).map((o) => ({ id: o.id, name: o.name, crew: true, good: o.good, on: o.on, says: o.says })));
export const points = (l, flick, U) => { if (!flick || Math.hypot(flick.x, flick.y) < DEAD * U) return null; const a = (Math.atan2(flick.y, flick.x) + 2 * Math.PI) % (2 * Math.PI); return l.find((q) => a >= q.a0 && a < q.a1) || null; };
