// Ships that come and go on a stored picture: plays the sheets that guild-bake.js drew (guild-moves.js). One canvas on the picture, no three.js
//   const w = new Ways(kit, sheets)     sheets: id -> { src, steps: [[s, x, y, size, sx, sy, w, h, dx, dy]] }, px of a picture of 1920 x 1080
//   w.load(id) -> Promise<bool>         fetches a sheet once. w.ready(id)
//   w.draw([{ id, s, a }])              each ship s seconds after it cast off, a: how solid, 0 to 1. Between two steps it moves, grows and blends, so any number of pictures a second is smooth
export function between(steps, s) { // -> { i, f, x, y, size }: the step before s, the share of the way to the next, and where the ship is
  let i = 0; while (i < steps.length - 2 && steps[i + 1][0] <= s) i++; const a = steps[i], b = steps[i + 1] || a, f = b === a ? 0 : Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0]))); return { i, f, x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, size: a[3] * (b[3] / a[3]) ** f };
}
// two pictures of a ship that turns make a ghost, so they only mix for a short part of the way between them
export const blend = (f) => { const x = Math.max(0, Math.min(1, (f - .32) / .36)); return x * x * (3 - 2 * x); };
export class Ways {
  constructor(kit, sheets) { Object.assign(this, { kit, sheets, imgs: {}, last: 0 }); }
  load(id) { const s = this.sheets[id]; if (!s) return Promise.resolve(false); return (this.imgs[id] ??= (() => { const img = new Image(), q = { img, ok: false }; img.src = s.src; q.job = img.decode().then(() => (q.ok = true), () => false); return q; })()).job; }
  ready(id) { return !!this.imgs[id]?.ok; }
  draw(list) {
    const pic = this.kit.pics.lastElementChild; if (!pic) return; let c = pic.querySelector('canvas.ways'); if (!c) { if (!list.length) return; c = document.createElement('canvas'); c.className = 'ways'; pic.append(c); }
    const k = Math.min(1.35, this.kit.z / 120 * Math.min(devicePixelRatio || 1, 2)), W = Math.round(1920 * k), H = Math.round(1080 * k), g = c.getContext('2d'); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } else if (this.last || list.length) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); } this.last = list.length; g.setTransform(k, 0, 0, k, 0, 0);
    for (const { id, s, a = 1 } of list) { if (!this.ready(id) || a <= 0) continue; const l = this.sheets[id].steps, q = between(l, s), f = blend(q.f); for (const [st, w, how] of [[l[q.i], 1 - f, 'source-over'], [l[q.i + 1], f, 'lighter']]) { if (!st || w <= 0) continue; const z = q.size / st[3]; g.globalAlpha = w * a; g.globalCompositeOperation = how; g.drawImage(this.imgs[id].img, st[4], st[5], st[6], st[7], q.x + st[8] * z, q.y + st[9] * z, st[6] * z, st[7] * z); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
}
