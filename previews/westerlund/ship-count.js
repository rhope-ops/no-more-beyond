// The page of the ship count test: one click, then it measures alone. What it does and why: docs/tasks/westerlund-ship-count.md
// globalThis.countTest (only for the browser test): { ms(ships, far, mode, res), dt, screen, calm, skip, most, farMost, start, fights } gives the time of a picture in place of the clock
import { limits, confirm, judge, marks, at, mean, SPAN } from './count-search.js';
import { Battle, LEAD } from './count-scene.js';
import { TURN } from './count-rules.js';
import { Card, screenTime } from './fleet-govern.js';
const $ = (s) => document.getElementById(s), TEST = globalThis.countTest, wait = (ms) => new Promise((r) => setTimeout(r, ms)), num = (x) => x.toLocaleString('en-US'), VERSION = 1, FULL = 26, FROZEN = 1500, even = (x) => Math.floor(x / 2) * 2;
const PARTS = ['Full ships, simple picture', 'Full ships, full picture', 'Many far ships', 'The limits again, now warm'];
if (TEST) TEST.see = () => S && ({ clock: S.clock, tick: S.tick, part, n: probes.length, prog: S.R.info.programs.length });
let machine = '', S = null, line = null, run = null, part = 0, awake = null, stamp = 0; const probes = [];

for (const id of ['laptop', 'pc']) $(id).onclick = () => { machine = id; for (const k of ['laptop', 'pc']) $(k).setAttribute('aria-pressed', k === id); $('go').disabled = false; };
if (matchMedia('(pointer:coarse)').matches && innerWidth < 900) { $('which').hidden = $('go').hidden = true; $('note').textContent = 'This test is for a laptop or a desktop computer. Open it there.'; }
// the store of the artifact. null: this view has none, then the Copy button gives the result
const store = (async () => { try { return await Promise.race([globalThis.claude?.use?.('db') ?? null, wait(60000).then(() => null)]); } catch { return null; } })();
const lock = async () => { try { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => { awake = null; }); } catch { awake = null; } };
document.addEventListener('visibilitychange', () => { if (S && !document.hidden && !awake) lock(); });

// ---------- one count: the same 17 seconds of battle. Not judged: a window that was hidden or frozen, or a picture in which a new shader program was made
async function probe(o) { for (let i = 0; ; i++) { const r = await once(o); if (r.again && i < 6) { while (document.hidden) await wait(500); if (r.again === 'hidden') { run.hidden++; await lock(); } continue; } probes.push(r); return r; } }
async function once({ ships, far = 0, mode = 'simple', res = 1 }) {
  $('now').textContent = `Part ${part + 1} of ${PARTS.length}. ${PARTS[part]}: ${num(ships)}${far ? ` and ${num(far)} far ships` : ''}${awake ? '' : '. Move the mouse every few minutes, so the screen stays on'}`; $('veil').classList.remove('off'); await wait(TEST ? 0 : 450);
  if (S.mode !== mode) S.look(mode); if (S.res !== res) { S.res = res; S.size(res); } await S.set({ ships, far }); if (TEST?.calm) S.waves = []; if (S.broken) throw Error(S.broken); $('veil').classList.add('off');
  const frames = [], script = [], move = [], card = new Card(S.R), cards = [], calls = [], tris = []; let hidden = document.hidden, hopeless = false, was = 0, lead = [], began = false, made = 0, shown = 0; const see = () => { if (document.hidden) hidden = true; }; document.addEventListener('visibilitychange', see);
  try {
    await new Promise((ok, no) => { const go = (now) => { try {
      if (S.broken) throw Error(S.broken); const real = was ? now - was : 0, ms = TEST ? TEST.ms(ships, far, mode, res) : real; was = now; if (hidden) return ok(); if (real > FROZEN && !TEST && (script.at(-1) || 0) < FROZEN / 2 && began) { hidden = true; return ok(); }
      if (!began && S.clock >= 0) { began = true; S.stats(); S.lag = S.late = 0; S.fired = 0; made = S.R.info.programs.length; if (!TEST && at(lead, .5) > 200) { hopeless = true; return ok(); } } if (began && S.clock >= SPAN) return ok();
      if (!began) lead.push(ms); else { frames.push({ t: S.clock, ms }); if (!TEST && S.clock > 5 && at(frames.map((f) => f.ms), .5) > 66) { hopeless = true; return ok(); } }
      S.R.info.reset(); const a = performance.now(); S.step(TEST ? TEST.dt : Math.min(.1, ms / 1000)); const b = performance.now(); if (!TEST?.skip || S.tick % TEST.skip === 0) { card.begin(); S.draw(); card.end(); } const c = performance.now(); if (began) { script.push(c - a); move.push(b - a); if (card.ms != null) cards.push(card.ms); calls.push(S.R.info.render.calls); tris.push(S.R.info.render.triangles); if (frames.length % 30 === 0) shown = Math.max(shown, S.shown()); }
      requestAnimationFrame(go); } catch (e) { no(e); } }; requestAnimationFrame(go); });
  } finally { document.removeEventListener('visibilitychange', see); }
  const rules = await S.stats(), n = S.R.info.programs.length, late = TEST ? 0 : S.late, fired = S.fired, r2 = (x) => +x.toFixed(2); if (hidden) return { again: 'hidden' }; if (began && n > made && !hopeless) { S.pin(); return { again: 'program' }; } S.pin();
  const j = judge(frames, line, late); if (hopeless) Object.assign(j, { p60: false, p30: false, p60why: 'picture', p30why: 'picture', hopeless: true }); for (const k of ['mean', 'mid', 'p95', 'p99', 'worst', 'wave95', 'rest95', 'late']) j[k] = r2(j[k]);
  return { ...j, part, ships, far, mode, res, frames: frames.length, script: r2(at(script, .5)), script95: r2(at(script, .95)), move: r2(at(move, .5)), card: cards.length ? r2(at(cards, .5)) : null, calls: at(calls, .5), tris: Math.round(at(tris, .5)), shown, lag: r2(S.lag), shots: r2(fired / ships / Math.max(1, S.clock)), plan: r2(mean(rules.plans)), plans: rules.plans.length, latePlans: rules.late, busy: r2(rules.busy / 1000 / Math.max(1, S.clock)), farTick: r2(rules.far / Math.max(1, rules.ticks)), sec: Math.round((performance.now() - stamp) / 1000) };
}

// ---------- the whole run
async function measure() {
  stamp = performance.now(); const most = TEST?.most || 800, start = TEST?.start || FULL, pick = (r) => ({ p60: r.p60, p30: r.p30, p60fail: r.p60fail, p30fail: r.p30fail }), full = (mode, res) => (n) => probe({ ships: n, mode, res });
  part = 0; const a = await limits(full('simple'), { start, most }); run.simple = pick(a); if (a.p60fail) { const h = await probe({ ships: a.p60fail, res: .5 }); run.half = { ships: a.p60fail, passes: h.p60 }; } await save();
  part = 1; run.full = pick(await limits(full('full'), { start, most })); await save();
  part = 2; const base = (n) => (n >= FULL ? FULL : even(n / 2)), b60 = base(a.p60), b30 = base(a.p30), o = { start: 96, up: 2, unit: 24, low: [48, 24], most: TEST?.farMost || 12288 }, far = (ships) => (n) => probe({ ships, far: n }); run.far = { base60: b60, base30: b30, p60: null, p30: null };
  if (b60 === b30 && b30) Object.assign(run.far, pick(await limits(far(b30), o))); else for (const [k, n] of [['p60', b60], ['p30', b30]]) if (n) { const r = await limits(far(n), { ...o, want: [k] }); run.far[k] = r[k]; run.far[`${k}fail`] = r[`${k}fail`]; } await save();
  part = 3; run.warm = {}; for (const k of ['p60', 'p30']) if (a[k]) { const cold = probes.find((q) => q.part === 0 && q.ships === a[k] && q.res === 1), c = await confirm(full('simple'), a[k], k); run.warm[k] = { n: c.n, slower: +((c.first.script / cold.script - 1) * 100).toFixed(0), mean: +((c.first.mean / cold.mean - 1) * 100).toFixed(0) }; run.simple[`${k}cold`] = a[k]; run.simple[k] = c.n; }
  for (const k of ['p60', 'p30']) if (run.far[k]) { const c = await confirm(far(run.far[`base${k.slice(1)}`]), run.far[k], k, 24); run.far[`${k}cold`] = run.far[k]; run.far[k] = c.n; }
  // the captains: how many ships one thread can plan for in 70 % of a turn, and the threads that are free beside the picture and the damage
  const plan = mean(probes.filter((q) => q.plans > 3).map((q) => q.plan)), one = plan ? Math.floor(.7 * TURN * 1000 / plan) : null; run.rules = { plan: +plan.toFixed(1), one, spare: one && one * Math.max(1, run.cores - 1 - run.threads), farTick: Math.max(0, ...probes.map((q) => q.farTick || 0)) }; run.done = true;
}
async function save() { run.probes = probes.map((q) => ({ ...q })); run.seconds = Math.round((performance.now() - stamp) / 1000); const db = await store; if (!db) return false; for (let i = 0; i < 2; i++) { try { const d = db.doc(`runs/${run.id}`); await d.set(JSON.parse(JSON.stringify(run))); const back = await d.get(); return back.exists && back.data().seconds === run.seconds && !!back.data().done === !!run.done; } catch (e) { console.warn('save', e?.code || e); await wait(1500); } } return false; }
const why = () => { const s = run.simple, f = probes.filter((q) => q.part === 0 && q.ships === s.p60fail && q.res === 1).at(-1), l = []; if (!f) return ''; if (f.p60why === 'damage') l.push('The damage of the hulls stops first: it comes too late.'); else if (run.half?.passes) l.push('The graphics card stops first: with half of the resolution the next count holds.'); else l.push(`The ${f.script95 > 12 ? 'processor' : 'graphics card, but not the number of its points,'} stops first.`); if (run.rules?.one) l.push(`One thread can plan for ${num(run.rules.one)} ships with a captain each.`); return l.join(' '); };
function result(bad) {
  const s = run.simple || {}, f = run.full || {}, q = run.far || {}, cell = (n, o, k) => (n == null ? 'not measured' : o[`${k}fail`] === null && n ? `${num(n)} or more` : num(n)), make = (tag, t, ...kids) => { const e = Object.assign(document.createElement(tag), { textContent: t }); e.append(...kids); return e; };
  $('now').hidden = true; $('veil').classList.add('black'); $('veil').classList.remove('off'); $('load').hidden = true; $('end').hidden = false; $('big').textContent = bad ? 'The test stopped' : s.p60 ? `${num(s.p60)} full ships at 60 pictures a second` : s.p30 ? `${num(s.p30)} full ships at 30 pictures a second` : 'This computer is too slow for the battle'; $('lead').textContent = bad ? `${bad}. Close this window, open the page again and start it again.` : run.software ? 'This browser draws without the graphics card, so the numbers are not valid. Open the page in another browser.' : 'The slow moments count, not only the average.';
  const far = q.base60 === q.base30 ? `Far ships, beside ${q.base60} full ships` : `Far ships, beside ${q.base60 || 'no'} (60) and ${q.base30 || 'no'} (30) full ships`; if (run.simple) $('table').replaceChildren(make('tr', '', make('th', ''), make('th', '60 pictures a second'), make('th', '30 pictures a second')), ...[['Full ships, simple picture', s], ['Full ships, full picture', f], [far, q]].map(([t, o]) => make('tr', '', make('td', t), make('td', cell(o.p60, o, 'p60')), make('td', cell(o.p30, o, 'p30'))))); $('why').textContent = bad ? '' : why();
  const warm = run.warm?.p60 || run.warm?.p30; $('more').replaceChildren(...[['Computer', machine === 'pc' ? 'PC' : 'Laptop'], ['Picture', `${run.px.join(' x ')}, screen of ${run.hz} Hz`], ['After the warm-up', warm ? `${warm.slower > 0 ? `${warm.slower} % slower` : 'not slower'}` : 'not measured'], ['Time', `${Math.round(run.seconds / 60)} minutes`]].flatMap(([a, b]) => [make('dt', a), make('dd', b)]));
}
const short = () => { const p = (o) => (o ? `${o.p60 ?? '-'}${o.p60fail === null ? '+' : ''}/${o.p30 ?? '-'}${o.p30fail === null ? '+' : ''}` : '-'); return `NMB ships v${VERSION} ${machine} ${run.px.join('x')}@${run.hz} simple ${p(run.simple)} full ${p(run.full)} far ${p(run.far)} beside ${run.far?.base60 ?? '-'}/${run.far?.base30 ?? '-'} captain ${run.rules?.plan ?? '-'}ms half ${run.half ? +run.half.passes : '-'} warm ${run.warm?.p60?.slower ?? '-'}/${run.warm?.p30?.slower ?? '-'}% cores ${run.cores} soft ${+run.software} hidden ${run.hidden} ${run.browser} ${run.done ? 'done' : 'part'}`; };

$('go').onclick = async () => {
  $('start').hidden = true; $('load').hidden = false; lock(); const screen = (await screenTime()) || 16.67, dpr = Math.min(devicePixelRatio || 1, Math.sqrt(3840 * 2160 / (innerWidth * innerHeight))), px = [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
  line = marks(TEST?.screen || screen); run = { id: `${machine}-${new Date().toISOString().replace(/[:.]/g, '-')}`, v: VERSION, code: '__COMMIT__', machine, at: new Date().toISOString(), win: [innerWidth, innerHeight], px, dpr, screen: +screen.toFixed(2), hz: Math.round(1000 / screen), cores: navigator.hardwareConcurrency || 4, browser: (navigator.userAgent.match(/(Edg|Firefox|Chrome)\/[\d.]+/) || ['other'])[0], hidden: 0, done: false, test: !!TEST }; let bad = '';
  try {
    S = await Battle.open($('gl'), { w: px[0], h: px[1], fights: TEST?.fights || 20, told: (x) => { $('bar').value = x; } }); S.res = 1; const g = S.R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); run.card = String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); run.software = /SwiftShader|llvmpipe|Basic Render/i.test(run.card);
    $('what').textContent = 'The page gets the pictures ready'; await S.rehearse(FULL, TEST ? 8 : 40); run.threads = S.live; if (!run.threads) throw Error('This browser gives the page no threads'); $('load').hidden = true; $('veil').classList.add('black'); $('now').hidden = false; await measure();
  } catch (e) { console.error(e); bad = String(e?.message || e); run.bad = bad; run.probes = probes; run.seconds ??= 0; }
  result(bad); const ok = await save(); $('saved').textContent = ok ? 'The result is saved. You can close this page.' : 'The result is not saved here. Click Copy the result, then paste it in the chat with Claude.'; globalThis.countRun = run;
  $('copy').onclick = async () => { const t = short(); try { await navigator.clipboard.writeText(t); $('copy').textContent = 'Copied'; } catch { $('saved').textContent = t; const r = document.createRange(); r.selectNodeContents($('saved')); getSelection().removeAllRanges(); getSelection().addRange(r); $('copy').textContent = 'Press Ctrl+C now'; } }; S?.R.setAnimationLoop(null);
};
export { LEAD };
