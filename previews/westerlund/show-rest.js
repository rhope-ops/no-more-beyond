// A live picture that comes to rest. When nobody touches a screen for some seconds and nothing happens on it, its time slows down and stops, and the page draws no new picture (v.rest, show.js).
// The next touch starts it again from the same moment. o: { hold: seconds after a touch, busy(): true while something happens that must come to its end, hover: true when the mouse alone changes the 3D picture }
export function rests(v, { hold = 8, busy = () => false, hover = false } = {}) {
  let lag = 0, last = 0, until = hold, slow = 1; const step = v.step.bind(v), wake = (s) => { until = Math.max(until, last + s); slow = 1; if (v.rest) { v.rest = false; v.changed?.(); } }, touch = () => wake(hold);
  for (const k of ['pointerdown', 'click', 'keydown', 'wheel', 'focusin']) v.el.addEventListener(k, touch, { capture: true, passive: true }); if (hover) v.el.addEventListener('pointermove', () => wake(1), { passive: true });
  for (const k of ['drag', 'zoom']) if (v[k]) { const f = v[k].bind(v); v[k] = (...q) => { touch(); f(...q); }; }
  v.step = (t, dt) => { if (t < last - .001) { lag = 0; until = hold; slow = 1; } last = t; v.rest = false; if (dt) { slow = t < until || busy() ? 1 : Math.max(0, slow - dt / 1.5); lag += dt * (1 - slow); if (!slow) { v.rest = true; return; } } step(t - lag, dt * slow); };
  return v;
}
