// The player of the last form belongs to that faction and gives it ground (act claim). Without a faction nobody helps
// node kilo-long.mjs [seeds] [years] [seeds to skip] [faction]   The war for 20 years without a player: who finishes a structure (first light), who finds, and when.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { create } from './game-systems.js';
import { play } from './game-bot.js';
import { fieldOf } from './game-hex.js';
import { pair } from './game-core.js';
import { lacks } from './join-kilo.js';

// a player who helps: it flies in the field of its capital, meets who is there, and gives moons and rocks to its builder. Only acts, as the screen does
export function helper(f) {
  let n = 0; return (g, until) => { const r = () => { const t = Math.sin(g.w.day * 12.9898 + ++n * 78.233 + g.w.seed) * 43758.5453; return t - Math.floor(t); };
    for (let i = 0; g.w.day < until && i < 60; i++) {
      const v = g.view(), k = v.kilo.structures.find((q) => q.by === f && q.f === f && q.state === 'build'), s = v.me.ship; if (v.crew?.secrets || v.fight || v.rescue.call || v.me.meet || !k || !s || !v.me.at) { const say = !v.fight && v.pirates?.talk?.answers || []; if (say.length) say.some((q) => g.act('pirates', 'answer', { do: q.do, claim: q.claim }).ok); /* the simple player has no words for pirates */ else play(g, g.w.day + 1, { r }); continue; }
      const here = g.act('kilo', 'claim', { id: k.id }); if (here.ok) { o_claims.n++; continue; } if (/no more miners/.test(here.why) || s.wear > .3) { const H = g.w.sys.war.home[f]; if (v.me.at !== H && g.act('me', 'go', { to: H }).ok) continue; play(g, Math.min(until, g.w.day + 10), { r }); continue; }
      const F = fieldOf(g.w.places[g.w.sys.war.home[f]].hex), l = g.ask('map', 'field', { f: F }).hexes.filter(([h, q]) => WANT.includes(q) && !g.w.hexes[h]?.done).sort((a, b) => WANT.indexOf(a[1]) - WANT.indexOf(b[1])); if (!l.length || !g.act('me', 'go', { to: l[0][0] }).ok) play(g, Math.min(until, g.w.day + 5), { r });
    } };
}
const WANT = ['wreck', 'moon', 'rocks'], o_claims = { n: 0 };
// a fleet of the war that waits for a ship that does not come: one check now and one later must find the same
export const stuck = (w) => Object.values(w.sys.war.fleets).filter((m) => m.next && m.ships.some((s) => w.ships[s]?.at != null && w.ships[s].at !== m.next)).map((m) => `${m.id}/${m.next}`);
// how long each fleet of the war had a ship that is away with a strike, in days: a fleet that never comes back is lost for the war
export const frozen = (w, m, dt) => { const now = {}; for (const q of Object.values(w.sys.war.fleets)) if (q.ships.some((s) => w.ships[s]?.state === 'away')) now[q.id] = (m[q.id] || 0) + dt; return now; };
export function run(seed, years, f = null) {
  const g = create({ seed }), help = f && helper(f), o = { seed, first: [], found: [], hits: 0, falls: 0, taken: 0, strikes: {} }; g.time = () => performance.now(); g.hear = (e) => { const y = Math.round(e.day / 36.5) / 10; if (e.kind === 'kilo.run' && !o.first.some((q) => q[0] === e.holder)) o.first.push([e.holder, y]); if (e.kind === 'kilo.find') o.found.push([e.holder, y, e.f]); if (e.kind === 'kilo.hit') { o.hits++; o.strikes[e.by] = (o.strikes[e.by] || 0) + 1; } if (e.kind === 'kilo.fall') o.falls++; if (e.kind === 'kilo.taken') o.taken++; };
  let was = [], ice = {}; for (let d = STEP; d <= years * 365; d += STEP) { if (help) { if (d === STEP) { g.w.me.faction = f; const H = g.w.sys.war.home[f]; g.w.me.at = g.w.ships[g.w.me.ship].at = H; g.w.standing[pair('me', f)] = 40; } help(g, d); } while (g.w.day < d) { g.days(d - g.w.day); if (g.w.fight) g.end({ won: null }); } if (d % 25 === 0) { const s = stuck(g.w); const l = s.filter((q) => was.includes(q)); if (l.length > (o.stuck ??= 0)) { o.stuck = l.length; o.who = `day ${d} ${l.map((q) => { const m = g.w.sys.war.fleets[q.split('/')[0]]; return `${m.f} ${m.task} ${m.next}: ${m.ships.map((s) => `${g.w.ships[s].at ?? 'way'} ${g.w.ships[s].state}`).join(', ')}`; })}`; } was = s; ice = frozen(g.w, ice, 25); o.ice = Math.max(o.ice || 0, ...Object.values(ice)); } }
  const c = g.cost.kilo; o.ms = c.sum / g.w.day; o.max = c.max; o.claims = o_claims.n; o_claims.n = 0; o.kb = JSON.stringify(g.w.sys.kilo).length / 1024; o.bad = g.balance(); o.away = Object.values(g.w.ships).filter((s) => s.state === 'away').length - g.w.sys.kilo.strikes.reduce((n, s) => n + s.ships.length, 0); o.ks = Object.values(g.w.sys.kilo.ks).map((k) => `${k.by}${k.f !== k.by ? '>' + k.f : ''}:${k.state[0]}${k.stage}${k.state === 'build' ? '(' + (Object.keys(k.got).length || k.days > 400 ? lacks(k) : '') + ')' : ' ' + Math.round(k.t / k.need * 100) + '%'}`).join(' '); o.alive = g.w.sys.war.fs.filter((f) => Object.values(g.w.ships).some((s) => s.own === f && s.state !== 'wreck' && s.tags.includes('can:fight'))).length; return o;
}
const STEP = 5;
if (!isMainThread) { for (const s of workerData.seeds) parentPort.postMessage(run(s, workerData.years, workerData.f)); }
else if (process.argv[1]?.endsWith('kilo-long.mjs')) {
  const S = +process.argv[2] || 20, years = +process.argv[3] || 20, skip = +process.argv[4] || 0, N = Math.min(4, availableParallelism()), all = [];
  await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { years, f: process.argv[5] || null, seeds: Array.from({ length: S }, (_, s) => s + 1 + skip).filter((s) => s % N === i) } }); w.on('message', (m) => all.push(m)); w.on('error', no); w.on('exit', ok); }))); all.sort((a, b) => a.seed - b.seed);
  for (const o of all) console.log(String(o.seed).padStart(2), 'light', o.first.map((q) => q.join(' ')).join(', ') || '-', '| found', o.found.map((q) => q.slice(0, 2).join(' ')).join(', ') || '-', `| hits ${JSON.stringify(o.strikes)} falls ${o.falls} taken ${o.taken} alive ${o.alive}${o.claims ? ` claims ${o.claims}` : ''}${o.stuck ? ` STUCK ${o.who}` : ''} |`, o.ks);
  const tab = (k) => all.filter((o) => o[k].length).reduce((m, o) => ({ ...m, [o[k][0][0]]: (m[o[k][0][0]] || 0) + 1 }), {}), low = (k) => Math.min(...all.flatMap((o) => o[k].map((q) => q[1])));
  console.log(`first light in ${all.filter((o) => o.first.length).length} of ${S} seeds, first: ${JSON.stringify(tab('first'))}, earliest year ${low('first')}\nfound in ${all.filter((o) => o.found.length).length} of ${S}, first: ${JSON.stringify(tab('found'))}, earliest year ${low('found')}\n${(all.reduce((n, o) => n + o.ms, 0) / S).toFixed(3)} ms a day, most ${Math.max(...all.map((o) => o.max)).toFixed(1)} ms, save ${Math.round(Math.max(...all.map((o) => o.kb)))} KB, books ${Math.max(...all.map((o) => o.bad)).toExponential(1)}, stuck ships ${all.reduce((n, o) => n + o.away, 0)}, stuck fleets ${all.reduce((n, o) => n + o.stuck, 0)}, a fleet away for at most ${Math.max(...all.map((o) => o.ice))} days`);
}
