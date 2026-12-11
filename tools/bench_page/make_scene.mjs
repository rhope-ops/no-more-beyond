// Builds the benchmark scene: Window 10, Hostile, seed 20261211, Eco bot, Myrmidon, M2.5 on (the RG-10 scene).
// Usage: node tools/bench_page/make_scene.mjs <repo root> <gate copy .mjs> <out .json>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const [root, gateCopy, out] = process.argv.slice(2);
const { NMBEngine } = await import(pathToFileURL(`${root}/src/sim.js`).href);
const { GAME } = await import(pathToFileURL(`${root}/src/catalog.js`).href);
const G = await import(pathToFileURL(gateCopy).href);
const BOT = 'Eco', dt = 0.1, seed = 20261211;
const eng = new NMBEngine(seed, { ...GAME.presets.hostile, playerSpecies: 'myrmidon', m25: true, maxProbes: 524288 });
eng.skipIntro();
let lastActionSec = -10, lastWindowNum = 0;
function botTick() {
  let guard = 0;
  while (guard++ < 20) {
    if (eng.phase === 'contemplation') { G.applyDoctrineForBot(eng, BOT); eng.chooseDirective(G.chooseDirectiveForBot(eng, BOT)); return; }
    if (eng.phase === 'introspection') { G.handleIntrospectionForBot(eng, BOT, true); continue; }
    break;
  }
  if (eng.totalTime - lastActionSec >= 6.0 || eng.windowNum !== lastWindowNum) {
    lastActionSec = eng.totalTime; lastWindowNum = eng.windowNum;
    G.resolvePromptsForBot(eng, BOT); G.activePlayTick(eng, BOT, true);
  } else if (eng.collapsePrompt || eng.miraclePrompt) G.resolvePromptsForBot(eng, BOT);
}
let n = 0;
while (eng.windowNum < 10 && n < 40000) { botTick(); eng.step(dt); n++; }
for (let g = 0; g < 50 && (eng.phase !== 'accumulation' || eng.collapsePrompt || eng.miraclePrompt); g++) { botTick(); eng.step(dt); }
if (eng.windowNum < 10) throw new Error(`scene did not reach W10 (window ${eng.windowNum})`);
const raw = eng.serialize();
const s = typeof raw === 'string' ? raw : JSON.stringify(raw);
fs.writeFileSync(out, s);
console.log(JSON.stringify({ steps: n, window: eng.windowNum, phase: eng.phase, player: eng.playerProbeCount, swarm: eng.m25.swarm64k.activeCount, bytes: s.length }));
