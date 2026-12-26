// The page of the ship count test: one click, then it measures alone. What it does and why: docs/tasks/westerlund-ship-count.md
// globalThis.countTest (only for the browser test): { ms(ships, far, mode, res), dt, screen, calm, skip, most, fights } gives the time of a picture in place of the clock
import { limits, ladder, confirm, judge, marks, at, mean, SPAN } from './count-search.js';
import { Battle, LEAD } from './count-scene.js';
import { TURN } from './count-rules.js';
import { Card, screenTime } from './fleet-govern.js';
const $ = (s) => document.getElementById(s), TEST = globalThis.countTest, wait = (ms) => new Promise((r) => setTimeout(r, ms)), num = (x) => x.toLocaleString('en-US'), VERSION = 2, FULL = 26, FROZEN = 1500, HELD = 17.6; // ms between two pictures of a screen that is too slow, or held, for 60 pictures a second
const PARTS = ['The battle that the game wants', 'More full ships', 'The limits again, now warm'], FAR = 1008; // far ships: 84 groups of 12
// the pictures, from the best to the cheapest. res: the share of the points in each direction
const LOOKS = [['full', 1, 'Full picture'], ['middle', 1, 'Middle picture'], ['middle', .75, 'Middle picture, fewer points'], ['simple', 1, 'Simple picture'], ['simple', .75, 'Simple picture, fewer points'], ['simple', .5, 'Simple picture, fewest points']].map(([mode, res, name]) => ({ mode, res, name }));
if (TEST) TEST.see = () => S && ({ clock: S.clock, tick: S.tick, part, n: probes.length, prog: S.R.info.programs.length });
let machine = '', S = null, line = null, run = null, part = 0, awake = null, stamp = 0, want = ['p60', 'p30'], told = false, busy = false; const probes = [];

for (const id of ['laptop', 'pc']) $(id).onclick = () => { machine = id; for (const k of ['laptop', 'pc']) $(k).setAttribute('aria-pressed', k === id); $('go').disabled = false; };
if (matchMedia('(pointer:coarse)').matches && innerWidth < 900) { $('which').hidden = $('go').hidden = true; $('note').textContent = 'This test is for a laptop or a desktop computer. Open it there.'; }
// the store of the artifact. null: this view has none, then the Copy button gives the result
const store = (async () => { try { return await Promise.race([globalThis.claude?.use?.('db') ?? null, wait(60000).then(() => null)]); } catch { return null; } })();
const lock = async () => { try { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => { awake = null; }); } catch { awake = null; } };
document.addEventListener('visibilitychange', () => { if (S && !document.hidden && !awake) lock(); });

// ---------- one count: the same 17 seconds of battle. Not judged: a window that was hidden or frozen, or a picture in which a new shader program was made
async function probe(o) { for (let i = 0; ; i++) { const r = await once(o, i); if (r.again) { while (document.hidden) await wait(500); if (r.again === 'hidden') { if (++run.hidden > 40) throw Error('The window was hidden too often'); await lock(); } continue; } probes.push(r); save(); return r; } }
async function once({ ships, far = 0, mode = 'simple', res = 1 }, turn = 0) {
  $('now').textContent = `Part ${part + 1} of ${PARTS.length}. ${PARTS[part]}: ${num(ships)}${far ? ` and ${num(far)} far ships` : ''}${awake ? '' : '. Move the mouse every few minutes, so the screen stays on'}`; $('veil').classList.remove('off'); await wait(TEST ? 0 : 450);
  if (S.mode !== mode) S.look(mode); if (S.res !== res) { S.res = res; S.size(res); } await S.set({ ships, far }); if (TEST?.calm) S.waves = []; if (S.broken) throw Error(S.broken); $('veil').classList.add('off');
  const frames = [], script = [], move = [], card = new Card(S.R), cards = [], calls = [], tris = [], gl = S.R.getContext(); let hidden = document.hidden, frozen = false, hopeless = false, was = 0, lead = [], began = false, made = 0, shown = 0; const see = () => { if (document.hidden) hidden = true; }; document.addEventListener('visibilitychange', see);
  try {
    await new Promise((ok, no) => { const go = (now) => { try {
      if (S.broken) throw Error(S.broken); const real = was ? now - was : 0, ms = TEST ? TEST.ms(ships, far, mode, res) : real; was = now; if (hidden) return ok(); if (real > FROZEN && !TEST && (script.at(-1) || 0) < FROZEN / 2 && began) { frozen = true; return ok(); }
      if (!began && S.clock >= 0) { began = true; S.stats().catch(() => {}); S.lag = S.late = 0; S.fired = 0; made = S.R.info.programs.length; if (!TEST && at(lead, .5) > 200) { hopeless = true; return ok(); } } if (began && S.clock >= SPAN) return ok();
      if (!began) { lead.push(ms); if (!TEST && lead.length > 12 && at(lead, .5) > 400) { hopeless = true; return ok(); } } else { frames.push({ t: S.clock, ms }); if (!TEST && S.clock > 5 && at(frames.map((f) => f.ms), .5) > 66) { hopeless = true; return ok(); } }
      S.R.info.reset(); const a = performance.now(); S.step(TEST ? TEST.dt : Math.min(.1, ms / 1000)); const b = performance.now(); if (!TEST?.skip || S.tick % TEST.skip === 0) { card.begin(); S.draw(); card.end(); } const c = performance.now(); if (began) { script.push(c - a); move.push(b - a); if (card.ms != null) cards.push(card.ms); calls.push(S.R.info.render.calls); tris.push(S.R.info.render.triangles); if (frames.length % 30 === 0) shown = Math.max(shown, S.shown()); }
      requestAnimationFrame(go); } catch (e) { no(e); } }; requestAnimationFrame(go); });
  } finally { document.removeEventListener('visibilitychange', see); }
  const rules = await S.stats(), n = S.R.info.programs.length, late = TEST ? 0 : S.late, fired = S.fired, r2 = (x) => +x.toFixed(2); if (hidden) return { again: 'hidden' }; /* a long stop in a window that was in front: twice can be another program, the third time it is this count */ if (frozen && turn < 2) return { again: 'frozen' }; if (frozen) hopeless = true; if (S.broken || gl.isContextLost()) throw Error(S.broken || 'The graphics card stopped the page'); if (began && n > made && !hopeless && turn < 6) { S.pin(); return { again: 'program' }; } S.pin(); if (!TEST && !hopeless && !at(calls, .5)) throw Error('The page drew nothing');
  const j = judge(frames, line, late); if (hopeless) Object.assign(j, { p60: false, p30: false, p60why: 'picture', p30why: 'picture', hopeless: true }); for (const k of ['mean', 'mid', 'p95', 'p99', 'worst', 'wave95', 'rest95', 'late']) j[k] = r2(j[k]);
  return { ...j, part, ships, far, mode, res, frames: frames.length, script: r2(at(script, .5)), script95: r2(at(script, .95)), move: r2(at(move, .5)), card: cards.length ? r2(at(cards, .5)) : null, calls: at(calls, .5), tris: Math.round(at(tris, .5)), shown, lag: r2(S.lag), shots: r2(fired / ships / Math.max(1, S.clock)), plan: r2(mean(rules.plans)), plans: rules.plans.length, latePlans: rules.late, busy: r2(rules.busy / 1000 / Math.max(1, S.clock)), farTick: r2(rules.far / Math.max(1, rules.ticks)), sec: Math.round((performance.now() - stamp) / 1000) };
}

// ---------- the whole run
async function measure() {
  stamp = performance.now(); const most = Math.min(TEST?.most || 800, S.fit()), into = (o) => (x) => Object.assign(o, x), one = want[0]; run.most = most; run.far = FAR;
  // 1. the goal: 13 ships against 13 in full, and 1,000 far ones. Which picture holds it?
  await begin(0); run.goal = {}; await ladder(({ mode, res }) => probe({ ships: FULL, far: FAR, mode, res }), LOOKS, want, into(run.goal)); const { l } = run.goal, step = LOOKS[run.goal[one] ?? run.goal.p30 ?? l.length - 1], holds = run.goal[one] != null || run.goal.p30 != null; run.look = step.name; run.mode = step.mode; run.res = step.res;
  // 2. in that picture: how many ships more?
  const test = (n) => probe({ ships: n, far: FAR, mode: step.mode, res: step.res }), a = run.count = {}; await begin(1); const r = await limits(test, { want, start: holds ? 40 : 18, most, low: holds ? [FULL, 18, 12, 8, 4] : [12, 8, 4], note: into(a) }); for (const k of want) { a[k] = r[k]; a[`${k}fail`] = r[`${k}fail`]; a[`${k}end`] = true; }
  // 3. the same counts again, now warm
  await begin(2); run.warm = {}; a.coldfail = { p60: a.p60fail, p30: a.p30fail }; for (const k of want) if (a[k]) { const cold = a[k], was = probes.find((p) => p.part === 1 && p.ships === cold && p[k]), c = await confirm(test, cold, k), more = (x) => (was?.[x] && c.first[x] ? Math.round((c.first[x] / was[x] - 1) * 100) : null); run.warm[k] = { cold, warm: c.n, fail: c.fail, script: more('script'), card: more('card') }; a[k] = c.n; if (!c.n) a[`${k}under`] = c.fail; if (c.fail) a[`${k}fail`] = Math.min(c.fail, a[`${k}fail`] ?? Infinity); } await rate();
  // the captains: how many ships one thread can plan for in 70 % of a turn, and the threads that are free beside the picture and the damage
  const plan = mean(probes.filter((p) => p.plans > 3).map((p) => p.plan)), can = plan ? Math.floor(.7 * TURN * 1000 / plan) : null; run.rules = { plan: +plan.toFixed(1), one: can, spare: can && can * Math.max(1, run.cores - 1 - run.threads), farTick: Math.max(0, ...probes.map((p) => p.farTick || 0)) }; run.done = true;
}
// a browser can hold the page at 30 pictures a second in the middle of the run, to save power. Then what follows is not the computer
async function rate() { if (TEST) return; $('veil').classList.remove('off'); await wait(600); const x = await screenTime(); if (x) { run.screens.push(+x.toFixed(2)); if (x > HELD && x > run.screen * 1.25) run.held = true; } }
async function begin(n) { part = n; if (n) await rate(); }
// ---------- the store: after each count, without a wait, and at the end with one. No call may hold the page
let writing = null; const soon = (p, ms = 12000) => Promise.race([p, wait(ms).then(() => { throw Error('no answer'); })]);
async function write() { run.probes = probes.map((q) => ({ ...q })); run.seconds = Math.round((performance.now() - stamp) / 1000); const text = JSON.stringify(run), db = await soon(store).catch(() => null); if (!db) return false; for (let i = 0; i < 2; i++) { try { const d = db.doc(`runs/${run.id}`), o = JSON.parse(text); await soon(d.set(o)); const back = await soon(d.get()); return !!back.exists && back.data().probes.length === o.probes.length && !!back.data().done === !!o.done; } catch (e) { console.warn('save', e?.code || e); await wait(1500); } } return false; }
const save = () => (writing ??= write().catch(() => false).finally(() => { writing = null; }));

// ---------- the result
const why = () => {
  const s = run.count || {}, x = s.coldfail || { p60: s.p60fail, p30: s.p30fail }, k = x.p60 ? 'p60' : 'p30', f = probes.filter((q) => q.part === 1 && q.ships === x[k]).at(-1), goal = k === 'p60' ? 1000 / 60 : 1000 / 30, l = []; if (run.held) l.push('The browser slowed the screen during the test, so the numbers can be too low. Turn off the energy saver and run the test again.');
  if (!f) { if (s.p30 && s.p30 === run.most) l.push('The page itself holds no more ships than this.'); } else if (f[`${k}why`] === 'damage') l.push('With more ships, the damage of the hulls comes too late first.'); else l.push(f.script95 > goal * .7 ? 'With more ships, the processor stops first.' : 'With more ships, the drawing stops first.');
  return l.join(' '); };
function result(bad) {
  const s = run.count || {}, g = run.goal || {}, make = (tag, t, ...kids) => { const e = Object.assign(document.createElement(tag), { textContent: t }); e.append(...kids); return e; }, ends = !!run.goal?.l?.length;
  // a run that stopped shows what it knows: at least this count, and under the first one that failed
  const cell = (o, k) => { const n = o?.[k], x = o?.[`${k}fail`]; if (o?.[`${k}under`]) return `under ${num(o[`${k}under`])}, warm`; return n == null || !want.includes(k) ? 'not measured' : !n && !x ? 'not measured' : x == null ? `${num(n)} or more` : o[`${k}end`] ? (n ? num(n) : 'none') : `${num(n)} to ${num(x)}`; }, yes = (q, k) => (!want.includes(k) ? 'not measured' : q[k] ? 'Yes' : 'No');
  $('now').hidden = true; $('veil').classList.add('black'); $('veil').classList.remove('off'); $('load').hidden = true; $('end').hidden = false; const head = g.p60 != null ? ['p60', 60] : ['p30', 30], look = LOOKS[g[head[0]]], w = run.warm?.[head[0]], cool = w && (!w.warm || w.warm < FULL);
  $('big').textContent = bad ? 'The test stopped early' : cool ? 'This computer gets too slow when it is warm' : look ? `26 ships and 1,000 far ones run at ${head[1]} pictures a second` : 'This computer is too slow for this battle'; $('lead').textContent = bad ? `${bad}. ${probes.length ? 'The page shows what it found before.' : 'Close this window, open the page again and start it again.'}` : run.software ? 'This browser draws without the graphics card, so the numbers are not valid. Open the page in another browser.' : `${look ? `${look.name}. ` : ''}The slow moments count, not only the average.`;
  if (ends) $('table').replaceChildren(make('tr', '', make('th', 'Does the battle run at'), make('th', '60 pictures a second'), make('th', '30 pictures a second')), ...g.l.map((q) => make('tr', '', make('td', q.name), make('td', yes(q, 'p60')), make('td', yes(q, 'p30')))), ...(run.count ? [make('tr', '', make('td', `Most full ships, ${run.look.toLowerCase()}`), make('td', cell(s, 'p60')), make('td', cell(s, 'p30')))] : [])); $('why').textContent = why();
  const seen = probes.find((p) => p.part === 0 && p.shown); $('more').replaceChildren(...[['Computer', machine === 'pc' ? 'PC' : 'Laptop'], ['Picture', `${run.px.join(' x ')}, screen of ${run.hz} Hz`], ['When warm', !w ? 'not measured' : w.warm === w.cold ? 'the same count holds' : w.warm ? `${num(w.warm)} ships, ${num(w.cold)} before` : `under ${num(w.fail)} ships, ${num(w.cold)} before`], ['In the picture at once', seen ? `${num(seen.shown)} of ${num(seen.ships)} full ships` : 'not measured'], ['Time', `${Math.round((run.seconds || 0) / 60)} minutes`]].flatMap(([a, b]) => [make('dt', a), make('dd', b)]));
}
const short = () => { const n = (o, k) => o[`${k}under`] ? `<${o[`${k}under`]}` : o[k] == null ? '-' : `${o[k]}${o[`${k}fail`] == null ? '+' : o[`${k}end`] ? '' : `..${o[`${k}fail`]}`}`, p = (o) => (o ? `${n(o, 'p60')}/${n(o, 'p30')}` : '-'), w = (k) => { const x = run.warm?.[k]; return x ? `${x.cold}>${x.warm ?? `under${x.fail}`}(${x.script ?? '-'}%,${x.card ?? '-'}%)` : '-'; }, l = (run.goal?.l || []).map((q) => `${q.mode}${q.res}:${+q.p60}${+q.p30}:${(1000 / (q.mean || 1)).toFixed(0)}`).join(' '); return `NMB ships v${VERSION} ${machine} ${run.px.join('x')}@${run.hz} 26+${FAR} ${l || '-'} most ${p(run.count)} in ${run.mode ?? '-'}${run.res ?? ''} page ${run.most ?? '-'} captain ${run.rules?.plan ?? '-'}ms warm ${w('p60')} ${w('p30')} cores ${run.cores} soft ${+!!run.software} held ${+!!run.held} hidden ${run.hidden} ${run.browser} [${run.card || '-'}] ${run.done ? 'done' : `stopped: ${run.bad}`}`; };

$('go').onclick = async () => {
  if (busy) return; busy = true; $('go').disabled = true; try { await soon(document.documentElement.requestFullscreen({ navigationUI: 'hide' }), 2500); await wait(700); } catch { /* the window is then the size of the test */ } let screen = (await screenTime()) || 16.67; if (screen > HELD) screen = Math.min(screen, (await screenTime()) || screen);
  if (screen > HELD && !told && !TEST) { told = true; $('note').textContent = `This browser shows only ${Math.round(1000 / screen)} pictures a second now, so the test cannot measure 60. Plug in the charger, turn off the energy saver, then click Start again. If nothing helps, click Start again and it measures 30 alone.`; $('go').disabled = busy = false; leave(); return; } if (screen > HELD) want = ['p30'];
  $('start').hidden = true; $('load').hidden = false; lock(); const dpr = Math.min(devicePixelRatio || 1, Math.sqrt(3840 * 2160 / (innerWidth * innerHeight))), px = [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
  line = marks(TEST?.screen || screen); run = { id: `${machine}-${new Date().toISOString().replace(/[:.]/g, '-')}`, v: VERSION, code: '__COMMIT__', machine, at: new Date().toISOString(), win: [innerWidth, innerHeight], fills: !!document.fullscreenElement, whole: [Math.round(globalThis.screen.width * devicePixelRatio), Math.round(globalThis.screen.height * devicePixelRatio)], px, dpr, screen: +screen.toFixed(2), hz: Math.round(1000 / screen), cores: navigator.hardwareConcurrency || 4, browser: (navigator.userAgent.match(/(Edg|Firefox|Chrome)\/[\d.]+/) || ['other'])[0], hidden: 0, screens: [], held: false, done: false, test: !!TEST }; let bad = '';
  try {
    S = await Battle.open($('gl'), { w: px[0], h: px[1], fights: TEST?.fights || 20, told: (x) => { $('bar').value = x; } }); S.res = 1; const g = S.R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); run.card = String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); run.software = /SwiftShader|llvmpipe|Basic Render/i.test(run.card);
    $('what').textContent = 'The page gets the pictures ready'; await S.rehearse(FULL, TEST ? 8 : 40); run.threads = S.live; if (!run.threads) throw Error('This browser gives the page no threads'); $('load').hidden = true; $('veil').classList.add('black'); $('now').hidden = false; await measure();
  } catch (e) { console.error(e); bad = String(e?.message || e).replace(/\.$/, ''); run.bad = bad; run.stopped = probes.length ? { after: probes.at(-1).ships, part } : null; }
  await finish(bad);
};
const leave = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
async function finish(bad) {
  leave(); run.seconds = Math.round((performance.now() - stamp) / 1000); result(bad); globalThis.countRun = run; $('saved').textContent = 'The page saves the result now.';
  $('copy').onclick = async () => { const t = short(); try { await navigator.clipboard.writeText(t); $('copy').textContent = 'Copied'; } catch { $('text').textContent = t; $('text').hidden = false; const r = document.createRange(); r.selectNodeContents($('text')); getSelection().removeAllRanges(); getSelection().addRange(r); $('copy').textContent = 'Press Ctrl+C now'; } };
  await writing; const ok = await save(); globalThis.countRun = run; $('saved').textContent = ok ? 'The result is saved. You can close this page.' : 'The result is not saved here. Click Copy the result, then paste it in the chat with Claude.'; S?.R.setAnimationLoop(null);
}
export { LEAD };
