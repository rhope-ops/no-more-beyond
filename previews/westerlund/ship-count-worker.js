// The thread of the rules (count-rules.js) for the ship count test. In: prep, set { pairs, far, seed }, t (s of the picture), stats. Out: ready, set, one packet for each second of the rules, stats.
// Captains think between two messages, one at a time, so places and shots go on while they plan
import { Pairs, Flights, RATE } from './count-rules.js';
const now = () => performance.now(), P = new Pairs(now), F = new Flights(), wait = new MessageChannel(); let done = 0, busy = 0, far = 0, on = false, prep = null, ticks = 0;
F.set(0); const next = () => { if (!on) { on = true; wait.port2.postMessage(0); } };
wait.port1.onmessage = () => { on = false; const a = now(); if (prep) { const s = prep.next(); if (s.done) { prep = null; postMessage({ k: 'ready', fights: P.pool.length }); } else postMessage({ k: 'prep', part: s.value }); next(); return; } if (P.think()) next(); busy += now() - a; };
onmessage = ({ data: m }) => {
  if (m.k === 'prep') { prep = P.prepare(m.n); next(); return; }
  if (m.k === 'set') { P.set(m.pairs, m.seed); F.set(m.far, m.seed); done = 0; const f = P.places(); postMessage({ k: 'set', f, G: F.G.slice(), live: F.live.slice() }, [f.buffer]); return; }
  if (m.k === 'stats') { postMessage({ k: 'stats', plans: P.plans, late: P.late, turns: P.turns, shots: P.shots, farShots: F.shots, busy, far, ticks }); P.fresh(); F.shots = 0; busy = far = ticks = 0; return; }
  const a = now(), to = Math.floor(m.t * RATE); if (to <= done) return; const ev = [], fs = []; for (; done < to; done++) { P.tick(ev); const b = now(); if (F.n) F.tick(1 / RATE, fs); far += now() - b; ticks++; }
  const f = P.places(), E = Float32Array.from(ev), S = Float32Array.from(fs); busy += now() - a; postMessage({ k: 's', at: done / RATE, f, ev: E, G: F.n ? F.G.slice() : null, live: F.n ? F.live.slice() : null, fs: S }, [f.buffer, E.buffer, S.buffer]); if (P.asks.length) next();
};
