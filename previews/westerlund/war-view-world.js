// The true world of the game (game-core.js + all systems) in its own worker thread,
// serving real hourly asks.traffic({ system, hour, all }) day packs so rendering never stalls.
import { create } from './game-systems.js';
import { systemInfo, dayStep } from './war-view-traffic.js';

export function world() {
  let g = null;
  let sys = 'y1';
  let showAll = true;
  const seenMeta = new Map();

  return ({ seed, skip = 0, system = 'y1', all = true } = {}) => {
    if (seed != null) {
      sys = system;
      showAll = all;
      seenMeta.clear();
      g = create({ seed });
      for (let i = 0; i < skip; i++) {
        g.days(1);
        if (g.w.fight) g.auto();
      }
      const init = systemInfo(g.w, sys);
      const pack = dayStep(g, sys, { all: showAll, includeZero: true, seenMeta });
      return { init, pack };
    }
    if (!g) throw new Error('world not started');
    return { pack: dayStep(g, sys, { all: showAll, includeZero: false, seenMeta }) };
  };
}

if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  const run = world();
  self.onmessage = ({ data }) => {
    try {
      self.postMessage({ n: data.n, s: run(data) });
    } catch (e) {
      self.postMessage({ n: data.n, bad: String(e?.message || e) });
    }
  };
  self.postMessage({ n: 0 });
}
