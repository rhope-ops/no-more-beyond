// How fair is each small enemy for the first ship in a fight of the world? By hand: node world-odds.mjs [fights] [soft|true|both] [kind of hex]. Light model, 3 processes
// auto: the crew without its captain. hand: the scripted captain ('full'), who takes the shield down to cool it. keep: the same without that order, like a careful player. flee: the escape. In % of the fights
import { Worker, isMainThread, workerData as D, parentPort } from 'node:worker_threads';
import { HULLS } from './intel-data.js';
if (isMainThread) {
  const [,, n = '60', which = 'both', kind = 'quiet'] = process.argv, small = Object.keys(HULLS).filter((h) => HULLS[h].cls === 0 && HULLS[h].fleet !== 'any'), jobs = small.flatMap((h) => (which === 'both' ? [true, false] : [which === 'soft']).map((soft) => ({ h, soft, n: +n, kind }))), out = [];
  const next = () => { const j = jobs.shift(); if (!j) return; const w = new Worker(new URL(import.meta.url), { workerData: j }); w.on('message', (r) => { out.push(r); next(); }); w.on('error', (e) => { console.error(j.h, e.message); next(); }); }; for (let i = 0; i < 3; i++) next();
  process.on('exit', () => { console.log(`first ship against each small enemy, ${n} fights, ${kind}; auto / hand / keep / flee, %`); for (const h of small) { const f = (s) => { const r = out.find((q) => q.h === h && q.soft === s); return r ? [r.auto, r.hand, r.keep, r.flee].map((x) => String(Math.round(x / r.n * 100)).padStart(4)).join('') : '   -'; }; console.log(h.padEnd(14), 'weak', f(true), '   true', f(false)); } });
} else {
  const [{ fighter, ready }, { create }, { match }, C, { content, fields, grid }] = await Promise.all(['./play-world.js', './game-systems.js', './field-battle.js', './play-choice.js', './game-hex.js'].map((q) => import(q)));
  const g = create({ seed: 3 }), me = g.w.ships[g.w.me.ship], r = { h: D.h, soft: D.soft, n: D.n, auto: 0, hand: 0, keep: 0, flee: 0 }, hex = Object.keys(g.w.systems).flatMap((y) => fields(g.w, y)).flatMap((f) => grid(g.w, f)).filter((k) => content(g.w, k).kind === D.kind).slice(0, 12);
  for (let i = 0; i < D.n; i++) {
    const S = { seed: 5000 + i * 37, field: g.field(g.w, hex[i % hex.length]), rules: {}, sides: [[{ id: 'a', ship: fighter(me) }], [{ id: 'b', ship: fighter({ hull: D.h, own: 'pir', crew: HULLS[D.h].crew.length, wear: 0, mods: [] }, { soft: D.soft }) }]] }, { place, own, foe } = ready(S, { soft: D.soft }), P = { ...place, ready: [own, foe] }, o = { skill: [1.2, .6], sims: false, seed: S.seed };
    const run = (style, change) => { const m = match(P, [own, foe], { ...o, ...(style && { style }) }); for (let k = 0; k < 30 && !m.b.over; k++) { m.next(); m.b.turn([change ? m.own.filter(change) : m.own, m.enemy]); } return m.b.over?.winner === 0; };
    r.auto += C.turns(C.trial(P, [own, foe], 'auto', o)).good; r.flee += C.turns(C.trial(P, [own, foe], 'flee', o)).good; r.hand += run('full'); r.keep += run('full', (q) => q.do !== 'drop');
  } parentPort.postMessage(r);
}
