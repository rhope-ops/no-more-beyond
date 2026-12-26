// The firing window on the picture: one crescent for each weapon that can fire. They turn toward one mark; where they lie on each other is the best moment. It draws what the page gives it and holds no rules
import { LEAD, LATE, share } from './volley.js';
const FONT = '"Barlow Semi Condensed",Barlow,sans-serif', BLUE = [159, 214, 255], GREEN = [150, 236, 205], MINT = [214, 255, 238], GOLD = [255, 226, 160], RED = [255, 141, 125], TURN = [1, -1.25, .8, -.65], TOP = -Math.PI / 2, rgb = (c, a) => `rgba(${c.join()},${a})`, blend = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k)), sat = (x) => Math.max(0, Math.min(1, x));
// how far (radians) crescent i still is from the mark: at the edge of the window 26 degrees
export const away = (i, dt, half) => TURN[i % 4] * 26 * Math.PI / 180 * dt / half;
// a crescent about the angle a: thick in the middle, two sharp ends
function crescent(g, r, a, span, thick) { g.beginPath(); for (let i = 0; i <= 28; i++) { const q = a - span + span * i / 14; g[i ? 'lineTo' : 'moveTo'](Math.cos(q) * r, Math.sin(q) * r); } for (let i = 28; i >= 0; i--) { const x = i / 14 - 1, q = a + span * x, k = r - thick * (1 - x * x); g.lineTo(Math.cos(q) * k, Math.sin(q) * k); } g.closePath(); }
export function hud(canvas, { still = false } = {}) {
  const g = canvas.getContext('2d'); let W = 0, H = 0;
  return {
    // w: { dt, half, n, hint, save } while a window is open; save: it is the moment of the defense, in green. hit: { share, word, line, save, age } after the trigger. names: [{ x, y, text, on, off }] at the enemies; off: the ship is not in the picture, and an arrow shows the way
    draw({ w = null, hit = null, names = [], low = 0 } = {}) {
      const r = Math.min(2, devicePixelRatio || 1); if (canvas.clientWidth !== W || canvas.clientHeight !== H) { W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * r; canvas.height = H * r; } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
      const put = []; if (!w && !hit) for (const q of [...names].sort((a, z) => z.on - a.on)) { const x = Math.max(80, Math.min(W - 80, q.x)); let y = Math.max(150, Math.min(H - low - 22, q.y)); for (const p of put) if (Math.abs(p.x - x) < 120 && Math.abs(p.y - y) < 20) y = p.y + (p.y > H * .7 ? -20 : 20); put.push({ x, y }); g.font = `600 ${q.on ? 17 : 15}px ${FONT}`; g.fillStyle = q.on ? '#ffcfae' : '#e6b3a0'; g.shadowColor = '#000'; g.shadowBlur = 6; g.fillText(q.text, x, y); if (q.on && !q.off) { const w2 = g.measureText(q.text).width / 2 + 9; g.strokeStyle = g.fillStyle; g.lineWidth = 1.5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * (w2 + 7), y - 7); g.lineTo(x + s * w2, y - 7); g.lineTo(x + s * w2, y + 7); g.lineTo(x + s * (w2 + 7), y + 7); g.stroke(); } } if (q.off) { g.beginPath(); const s = q.off, w2 = g.measureText(q.text).width / 2 + 12; g.moveTo(x + s * w2, y - 6); g.lineTo(x + s * (w2 + 9), y); g.lineTo(x + s * w2, y + 6); g.fill(); } g.shadowBlur = 0; }
      const R = Math.max(84, Math.min(W * .27, H * .235)), cx = W / 2, cy = H * .43; if (!w && !hit) return; g.save(); g.translate(cx, cy);
      if (w) {
        const { dt, half, n } = w, [COOL, WARM] = w.save ? [GREEN, MINT] : [BLUE, GOLD], inside = Math.abs(dt) <= half, near = sat(1 - Math.abs(dt) / LEAD), late = dt > half ? sat((dt - half) / LATE) : 0, col = late ? blend(WARM, RED, sat(late * 1.6)) : blend(COOL, WARM, inside ? 1 : near ** 3), in0 = sat((dt + LEAD + .25) / .35), out = 1 - late * .75;
        // the mark: where the crescents meet
        g.lineWidth = 1.5; g.strokeStyle = rgb([255, 255, 255], .55 * in0 * out); crescent(g, R + 7, TOP, .62, 0); g.stroke(); for (const s of [-1, 1]) { const a = TOP + s * .62; g.beginPath(); g.moveTo(Math.cos(a) * (R - 40), Math.sin(a) * (R - 40)); g.lineTo(Math.cos(a) * (R + 14), Math.sin(a) * (R + 14)); g.stroke(); }
        // a ring that closes on the best moment
        if (dt < 0 && !still) { g.lineWidth = 1.2; g.strokeStyle = rgb(COOL, .5 * in0 * near); g.beginPath(); g.arc(0, 0, R * (1 + .75 * -dt / LEAD) + 7, 0, 7); g.stroke(); }
        g.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const a = TOP + (still ? 0 : Math.max(-3.4, Math.min(3.4, away(i, dt, half)))), k = still ? sat(1 - Math.abs(dt) / LEAD) ** 1.5 : 1; crescent(g, R - i * 9, a, .56, 15); g.fillStyle = rgb(col, (inside ? .62 : .42) * in0 * out * k); g.shadowColor = rgb(col, .9); g.shadowBlur = inside ? 22 : 8; g.fill(); } g.shadowBlur = 0; g.globalCompositeOperation = 'source-over';
        if (inside) { g.strokeStyle = rgb(WARM, .8 * share(dt, half)); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R - n * 9 - 14, 0, 7); g.stroke(); }
        if (w.hint) { g.font = `600 19px ${FONT}`; g.fillStyle = rgb([238, 240, 241], in0); g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText(w.hint, 0, -R - 34); g.shadowBlur = 0; }
      }
      if (hit) { const a = hit.age, k = sat(1 - (a - .9) / .6), c = hit.save ? (hit.share > .7 ? MINT : hit.share > .5 ? GREEN : RED) : hit.share > .85 ? GOLD : hit.share > .55 ? BLUE : RED; g.strokeStyle = rgb(c, .8 * sat(1 - a / .5)); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R * (1 + (still ? 0 : a * 1.1)), 0, 7); g.stroke(); g.fillStyle = rgb(c, k); g.shadowColor = '#000'; g.shadowBlur = 10; g.font = `600 ${W < 600 ? 30 : 38}px ${FONT}`; g.fillText(hit.word, 0, -R - 4); { g.font = `500 19px ${FONT}`; if (hit.line) g.fillText(hit.line, 0, -R + 26); } g.shadowBlur = 0; }
      g.restore();
    },
  };
}
