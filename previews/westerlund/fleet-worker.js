// The thread of the damage simulation (fleet-host.js). In: a list of messages, then { t }. Out: a packet whose lists move without a copy.
import { Host } from './fleet-host.js';
const H = Object.assign(new Host(), { thread: true }), PART = 6; let ask = null, on = false; // PART: ms for one packet, so a ship that breaks does not hold up the pieces of all others
const next = () => { const a = performance.now(), p = H.run(ask, PART), ms = performance.now() - a, end = !H.more, o = { t: ask, ms, late: H.late, end, ready: H.ready }; if (p) postMessage(Object.assign(o, { f: p.f, n: p.n, nn: p.nn, ev: p.ev }), [p.f.buffer, p.n.buffer]); else if (end) postMessage(o); on = !end; if (on) wait.port2.postMessage(0); };
const wait = new MessageChannel(); wait.port1.onmessage = next;
onmessage = ({ data }) => { for (const o of data.list || []) H.take(o); if (data.back) for (const b of data.back) H.give(b); if (data.t == null) return; ask = data.t; if (!on) next(); };
