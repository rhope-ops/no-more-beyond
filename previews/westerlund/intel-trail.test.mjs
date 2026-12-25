// Test of the false trail. Apart from the other war tests, so that all run at the same time
import test from 'node:test'; import assert from 'node:assert/strict'; import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { run } from './intel-try.mjs';
// one part of the seeds: how many trails were followed, met a real fleet, did not win, and what they believed and got
function part(from, n) {
  let went = 0, met = 0, lost = 0, hope = 0, got = 0; for (let s = from; s < from + n; s++) { const w = run({ seed: s + 100, trail: { day: 12, by: 'gfd', site: 7, to: 5, foe: 'exu' } }, 34), h = w.log.find((e) => e.kind === 'hunt' && e.f === 'exu' && w.lies.includes(e.prey)); if (!h) continue; went++; const e = w.log.find((x) => x.kind === 'fight' && x.d >= h.d && x.d < h.d + 14 && x.fleets.includes(h.fleet)); if (e) { met++; hope += h.p; const k = [e.a, e.b].indexOf('exu'); got += e.hold === k ? 1 : e.hold == null ? .5 : 0; if (e.hold !== k) lost++; } }
  return { went, met, lost, hope, got };
}
if (process.send) process.once('message', ([from, n]) => process.send(part(from, n), () => process.exit(0)));
else test('a false trail brings a hunter to a place where a real fleet waits', async () => {
  // 120 seeds in 3 processes. The shares are those of 40 seeds: 8 followed, 5 met, 2 did not win
  const l = await Promise.all([1, 41, 81].map((from) => new Promise((ok, no) => { const p = fork(fileURLToPath(import.meta.url), [], { execArgv: [] }); p.once('message', ok); p.once('error', no); p.once('exit', (c) => c && no(new Error(`a part ended with ${c}`))); p.send([from, 40]); }))), sum = (k) => l.reduce((n, q) => n + q[k], 0), [went, met, lost, hope, got] = ['went', 'met', 'lost', 'hope', 'got'].map(sum);
  console.log(`# of 120 trails ${went} were followed (${l.map((q) => q.went)}), ${met} met a real fleet, ${lost} of these did not win. Believed ${(hope / met).toFixed(2)}, got ${(got / met).toFixed(2)}`); assert.ok(went >= 24 && met >= 15 && lost >= 6 && hope / met > got / met + .15);
});
