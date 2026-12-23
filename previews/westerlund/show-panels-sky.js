// A quiet instrument panel on top of a real place: the photoreal stages of the World tab (show-sky-kit.js) with one HTML layer of 1920 x 1080.
// Buttons carry data-do="verb:value". A label with data-at="name" follows the point that pin(name) gives.
import { rests } from './show-rest.js';
import './show-panels-kit.js';
import { THREE, V, clamp, mix } from './show-sky-kit.js';
export * from './show-sky-kit.js';

// a direction or a point of the scene, on the sheet: [x, y, in front of the eye]
const T = V(); export const onSheet = (cam, p, far) => { T.copy(p); if (far) T.multiplyScalar(5e4).add(cam.position); T.project(cam); return [(T.x + 1) * 960, (1 - T.y) * 540, T.z < 1]; };
// o: { cls, state, html(s, view), act(s, verb, value, view), scene, cam, step(t, dt, s, view), pin(name, view) -> [x, y], drag, zoom, free, loop, still, after(view), hold, busy: see show-rest.js }
export function over(o) {
  const root = Object.assign(document.createElement('div'), { className: `sp sk ${o.cls}`, tabIndex: -1 }), S = structuredClone(o.state || {}); let marks = [], last = 0;
  const v = { heard: [], el: root, S, scene: o.scene, cam: o.cam, loop: o.loop || 0, still: o.still ?? 2, drag: o.drag, zoom: o.zoom, now: 0,
    paint() { const h = root.contains(document.activeElement) ? document.activeElement.dataset.do : null; root.innerHTML = o.html(S, v); marks = [...root.querySelectorAll('[data-at]')]; if (h) (root.querySelector(`[data-do="${CSS.escape(h)}"]`) || root.querySelector('button') || root).focus({ preventScroll: true }); o.after?.(v); v.pin(); },
    pin() { for (const m of marks) { const p = o.pin(m.dataset.at, v); if (!p) continue; const z = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)${p[3] ? ` rotate(${p[3].toFixed(2)}deg)` : ''}`; if (m._z !== z) m.style.transform = m._z = z; const h = p[2] === false ? 'hidden' : ''; if (m.style.visibility !== h) m.style.visibility = h; } },
    step(t, dt) { if (t < last - .001) o.restart?.(v); last = v.now = t; o.step?.(t, dt, S, v); v.pin(); }, dispose() { root.remove(); o.free?.(); } };
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; const [k, ...r] = b.dataset.do.split(':'); o.act(S, k, r.join(':'), v); v.paint(); }); v.paint(); return o.hold ? rests(v, o) : v;
}
// a value that goes softly to its goal. In a still (dt 0 or the first moment) it is there at once
export const glide = (x, to, dt, t, k = 3) => (!dt || t < .06 ? to : mix(x, to, 1 - Math.exp(-dt * k)));
export { THREE, V, clamp, mix };
