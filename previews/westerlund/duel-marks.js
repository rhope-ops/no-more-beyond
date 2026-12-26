// The marks over the picture of the fight: the way to the place, the last angle with its white dot, the enemy and where it will be if it goes on. It reads and changes nothing
import { SECS, add, len, sub, burnTo } from './duel-law.js';
const OWN = '#9fd6ff', FOE = '#ff9c7a', INK = '#f3f1ec', FONT = '"Barlow Semi Condensed",Barlow,sans-serif';
export function marks(canvas) {
  const g = canvas.getContext('2d'); let W = 0, H = 0, grips = []; const ring = (x, y, r, c, w = 2.5, a = 1) => { g.save(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.shadowColor = '#000'; g.shadowBlur = 5; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.stroke(); g.restore(); }, dot = (x, y, r, c, a = 1) => { g.save(); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); g.restore(); }, line = (p, q, c, w, dash = []) => { g.save(); g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.shadowColor = '#000'; g.shadowBlur = 4; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); g.restore(); }, text = (t, x, y, c = INK, px = 16, align = 'center') => { g.save(); g.font = `600 ${px}px ${FONT}`; g.textAlign = align; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#04070bd0'; const w = g.measureText(t).width / 2, u = align === 'center' ? Math.max(w + 6, Math.min(W - w - 6, x)) : x; g.strokeText(t, u, y); g.fillStyle = c; g.fillText(t, u, y); g.restore(); };
  return {
    hit(x, y) { let best = null, at = 30; for (const q of grips) { const r = Math.hypot(q.x - x, q.y - y); if (r < at) { at = r; best = q.id; } } return best; },
    draw(s, b, d, busy) {
      const k = Math.min(2, globalThis.devicePixelRatio || 1); W = s.W; H = s.H; if (canvas.width !== Math.round(W * k) || canvas.height !== Math.round(H * k)) { canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); } g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); grips = []; const F = b.s[1], S = b.s[0], p = s.plan; const off = busy || !p || b.over || !d; canvas.style.visibility = off ? 'hidden' : ''; if (off) return;
      // the enemy: its name, its distance, and the place that it drifts to
      const e = s.spot(F.p), z = s.spot(add(F.p, F.v, SECS)); if (e[2]) { const out = e[0] < 8 || e[0] > W - 8; text(`${F.name}, ${Math.round(len(sub(F.p, S.p)))} km`, e[0], Math.max(110, e[1] - (out ? 0 : 46)), FOE); if (z[2] && Math.hypot(z[0] - e[0], z[1] - e[1]) > 26) { line(e, z, FOE + 'aa', 2, [3, 8]); ring(z[0], z[1], 9, FOE, 2, .9); text('it drifts to here', z[0], z[1] + 27, FOE, 15); } }
      // the own way, second by second, as the ship will fly it
      const q = burnTo(S, d.move.fold ? null : d.move.to, { share: b.drive(S) || .01 }); if (!d.move.fold) for (let t = 3; t < SECS - 1; t += 3) { let at = add(S.p, S.v, t); if (q.hard) { const on = Math.max(0, Math.min(t, q.t2) - q.t1), off = Math.max(0, t - q.t2); at = add(at, q.u, q.a * (on * on / 2 + on * off)); } else at = add(at, q.u, q.a * t * t / 2); const m = s.spot(at); if (m[2]) dot(m[0], m[1], 2.8, OWN, .9); }
      const m = s.spot(p.end), n = s.spot(add(p.end, p.face, 15)); if (m[2]) { ring(m[0], m[1], 15, OWN, 3); text(d.move.fold ? 'you land here' : 'you, in 60 seconds', m[0], m[1] + 36, OWN, 15); if (n[2]) { line(m, n, OWN, 3); dot(n[0], n[1], 8, '#fff'); ring(n[0], n[1], 15, '#fff', 2.5, .9); grips.push({ id: 'nose', x: n[0], y: n[1] }); } }
    },
  };
}
