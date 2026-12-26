// The page of the ship count test: one click, then it measures alone. What it does and why: docs/tasks/westerlund-ship-count.md
// globalThis.countTest (only for the browser test): { ms(ships, far, mode, res), dt, screen, calm, skip, most, farMost, start, fights } gives the time of a picture in place of the clock
import { limits, confirm, judge, marks, at, mean, SPAN } from './count-search.js';
import { Battle, LEAD } from './count-scene.js';
import { TURN } from './count-rules.js';
import { Card, screenTime } from './fleet-govern.js';
const $ = (s) => document.getElementById(s), TEST = globalThis.countTest, wait = (ms) => new Promise((r) => setTimeout(r, ms)), num = (x) => x.toLocaleString('en-US'), VERSION = 1, FULL = 26, FROZEN = 1500, even = (x) => Math.floor(x / 2) * 2, HELD = 17.6; // ms between two pictures of a screen that is too slow, or held, for 60 pictures a second
const PARTS = ['Full ships, simple picture', 'Full ships, full picture', 'Many far ships', 'The limits again, now warm'];
if (TEST) TEST.see = () => S && ({ clock: S.clock, tick: S.tick, part, n: probes.length, prog: S.R.info.programs.length });
let machine = '', S = null, line = null, run = null, part = 0, awake = null, stamp = 0, want = ['p60', 'p30'], told = false; const probes = [];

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
  const frames = [], script = [], move = [], card = new Card(S.R), cards = [], calls = [], tris = [], gl = S.R.getContext(); let hidden = document.hidden, hopeless = false, was = 0, lead = [], began = false, made = 0, shown = 0; const see = () => { if (document.hidden) hidden = true; }; document.addEventListener('visibilitychange', see);
  try {
    await new Promise((ok, no) => { const go = (now) => { try {
      if (S.broken) throw Error(S.broken); const real = was ? now - was : 0, ms = TEST ? TEST.ms(ships, far, mode, res) : real; was = now; if (hidden) return ok(); if (real > FROZEN && !TEST && (script.at(-1) || 0) < FROZEN / 2 && began) { hidden = true; return ok(); }
      if (!began && S.clock >= 0) { began = true; S.stats(); S.lag = S.late = 0; S.fired = 0; made = S.R.info.programs.length; if (!TEST && at(lead, .5) > 200) { hopeless = true; return ok(); } } if (began && S.clock >= SPAN) return ok();
      if (!began) lead.push(ms); else { frames.push({ t: S.clock, ms }); if (!TEST && S.clock > 5 && at(frames.map((f) => f.ms), .5) > 66) { hopeless = true; return ok(); } }
      S.R.info.reset(); const a = performance.now(); S.step(TEST ? TEST.dt : Math.min(.1, ms / 1000)); const b = performance.now(); if (!TEST?.skip || S.tick % TEST.skip === 0) { card.begin(); S.draw(); card.end(); } const c = performance.now(); if (began) { script.push(c - a); move.push(b - a); if (card.ms != null) cards.push(card.ms); calls.push(S.R.info.render.calls); tris.push(S.R.info.render.triangles); if (frames.length % 30 === 0) shown = Math.max(shown, S.shown()); }
      requestAnimationFrame(go); } catch (e) { no(e); } }; requestAnimationFrame(go); });
  } finally { document.removeEventListener('visibilitychange', see); }
  const rules = await S.stats(), n = S.R.info.programs.length, late = TEST ? 0 : S.late, fired = S.fired, r2 = (x) => +x.toFixed(2); if (hidden) return { again: 'hidden' }; if (S.broken || gl.isContextLost()) throw Error(S.broken || 'The graphics card stopped the page'); if (began && n > made && !hopeless && turn < 6) { S.pin(); return { again: 'program' }; } S.pin(); if (!TEST && !hopeless && !at(calls, .5)) throw Error('The page drew nothing');
  const j = judge(frames, line, late); if (hopeless) Object.assign(j, { p60: false, p30: false, p60why: 'picture', p30why: 'picture', hopeless: true }); for (const k of ['mean', 'mid', 'p95', 'p99', 'worst', 'wave95', 'rest95', 'late']) j[k] = r2(j[k]);
  return { ...j, part, ships, far, mode, res, frames: frames.length, script: r2(at(script, .5)), script95: r2(at(script, .95)), move: r2(at(move, .5)), card: cards.length ? r2(at(cards, .5)) : null, calls: at(calls, .5), tris: Math.round(at(tris, .5)), shown, lag: r2(S.lag), shots: r2(fired / ships / Math.max(1, S.clock)), plan: r2(mean(rules.plans)), plans: rules.plans.length, latePlans: rules.late, busy: r2(rules.busy / 1000 / Math.max(1, S.clock)), farTick: r2(rules.far / Math.max(1, rules.ticks)), sec: Math.round((performance.now() - stamp) / 1000) };
}

// ---------- the whole run
async function measure() {
  stamp = performance.now(); const most = Math.min(TEST?.most || 800, S.fit()), start = TEST?.start || FULL, full = (mode, res) => (n) => probe({ ships: n, mode, res }), into = (o) => (x) => Object.assign(o, x), row = async (o, test, how) => { const r = await limits(test, { want, ...how, note: into(o) }); for (const k of how.want || want) { o[k] = r[k]; o[`${k}fail`] = r[`${k}fail`]; o[`${k}end`] = true; } }; run.most = most;
  await begin(0); const a = run.simple = {}; await row(a, full('simple'), { start, most }); const f = a[`${want[0]}fail`]; if (f) { const h = await probe({ ships: f, res: .5 }); run.half = { ships: f, passes: h[want[0]] }; }
  await begin(1); await row(run.full = {}, full('full'), { start, most });
  await begin(2); const base = (n) => (n >= FULL ? FULL : even((n || 0) / 2)), b60 = base(a.p60), b30 = base(a.p30), o = { start: 96, up: 2, unit: 24, low: [48, 24], most: TEST?.farMost || 12288 }, far = (ships) => (n) => probe({ ships, far: n }), q = run.far = { base60: b60, base30: b30 };
  if (b60 === b30 && b30) await row(q, far(b30), o); else for (const [k, n] of [['p60', b60], ['p30', b30]]) if (n && want.includes(k)) await row(q, far(n), { ...o, want: [k] });
  await begin(3); run.warm = {}; const again = async (o, name, test, unit) => { for (const k of want) if (o[k]) { const cold = o[k], was = probes.find((p) => p.part < 3 && p.res === 1 && p.mode === 'simple' && (name === 'far' ? p.far === cold && p.ships === q[`base${k.slice(1)}`] : !p.far && p.ships === cold) && p[k]), c = await confirm(test(k), cold, k, unit), more = (x) => (was?.[x] && c.first[x] ? Math.round((c.first[x] / was[x] - 1) * 100) : null); run.warm[`${name}${k.slice(1)}`] = { cold, warm: c.n, fail: c.fail, script: more('script'), card: more('card') }; if (c.n) o[k] = c.n; if (c.fail) o[`${k}fail`] = Math.min(c.fail, o[`${k}fail`] ?? Infinity); } };
  await again(a, 'full', () => full('simple'), 2); await again(q, 'far', (k) => far(q[`base${k.slice(1)}`]), 24); await rate();
  // the captains: how many ships one thread can plan for in 70 % of a turn, and the threads that are free beside the picture and the damage
  const plan = mean(probes.filter((p) => p.plans > 3).map((p) => p.plan)), one = plan ? Math.floor(.7 * TURN * 1000 / plan) : null; run.rules = { plan: +plan.toFixed(1), one, spare: one && one * Math.max(1, run.cores - 1 - run.threads), farTick: Math.max(0, ...probes.map((p) => p.farTick || 0)) }; run.done = true;
}
// a browser can hold the page at 30 pictures a second in the middle of the run, to save power. Then what follows is not the computer
async function rate() { if (TEST) return; $('veil').classList.remove('off'); await wait(600); const x = await screenTime(); if (x) { run.screens.push(+x.toFixed(2)); if (x > HELD && x > run.screen * 1.25) run.held = true; } }
async function begin(n) { part = n; if (n) await rate(); }
// ---------- the store: after each count, without a wait, and at the end with one. No call may hold the page
let writing = null; const soon = (p, ms = 12000) => Promise.race([p, wait(ms).then(() => { throw Error('no answer'); })]);
async function write() { run.probes = probes.map((q) => ({ ...q })); run.seconds = Math.round((performance.now() - stamp) / 1000); const text = JSON.stringify(run), db = await soon(store).catch(() => null); if (!db) return false; for (let i = 0; i < 2; i++) { try { const d = db.doc(`runs/${run.id}`), o = JSON.parse(text); await soon(d.set(o)); const back = await soon(d.get()); return !!back.exists && back.data().probes.length === o.probes.length && !!back.data().done === !!o.done; } catch (e) { console.warn('save', e?.code || e); await wait(1500); } } return false; }
const save = () => (writing ??= write().catch(() => false).finally(() => { writing = null; }));

// ---------- the result
const row60 = (o, k) => o?.[k] || 0, why = () => {
  const s = run.simple || {}, k = s.p60fail ? 'p60' : 'p30', f = probes.filter((q) => q.part === 0 && q.ships === s[`${k}fail`] && q.res === 1).at(-1), goal = k === 'p60' ? 1000 / 60 : 1000 / 30, l = []; if (run.held) l.push('The browser slowed the screen during the test, so the numbers can be too low. Turn off the energy saver and run the test again.');
  if (!f) { if (s[k] && s[k] === run.most) l.push('The page itself holds no more ships than this.'); } else if (f[`${k}why`] === 'damage') l.push('The damage of the hulls stops first: it comes too late.'); else { const cpu = f.script95 > goal * .7, card = f.card != null ? f.card > goal * .7 : !cpu && run.half?.passes === true; l.push(cpu && card ? 'The processor and the graphics card stop at about the same count.' : cpu ? 'The processor stops first.' : card ? 'The graphics card stops first.' : 'It is not clear which part stops first.'); }
  if (run.rules?.one) l.push(`One thread can plan for ${num(run.rules.one)} ships with a captain each.`); return l.join(' '); };
function result(bad) {
  const s = run.simple || {}, f = run.full, q = run.far, make = (tag, t, ...kids) => { const e = Object.assign(document.createElement(tag), { textContent: t }); e.append(...kids); return e; };
  // a run that stopped shows what it knows: at least this count, and under the first one that failed
  const cell = (o, k) => { const n = o?.[k], x = o?.[`${k}fail`]; return n == null || !want.includes(k) ? 'not measured' : !n && !x ? 'not measured' : x == null ? `${num(n)} or more` : o[`${k}end`] ? num(n) : `${num(n)} to ${num(x)}`; };
  $('now').hidden = true; $('veil').classList.add('black'); $('veil').classList.remove('off'); $('load').hidden = true; $('end').hidden = false; const head = row60(s, 'p60') ? ['p60', 60] : ['p30', 30];
  $('big').textContent = bad ? 'The test stopped early' : s[head[0]] ? `${num(s[head[0]])} full ships at ${head[1]} pictures a second` : 'This computer is too slow for the battle'; $('lead').textContent = bad ? `${bad}. ${probes.length ? 'The page shows what it found before.' : 'Close this window, open the page again and start it again.'}` : run.software ? 'This browser draws without the graphics card, so the numbers are not valid. Open the page in another browser.' : 'The slow moments count, not only the average.';
  const same = q?.base60 === q?.base30, far = !q ? '' : want.length === 1 ? `Far ships, beside ${q.base30} full ships` : same ? `Far ships, beside ${q.base60} full ships` : `Far ships, beside ${q.base60 || 'no'} (60) and ${q.base30 || 'no'} (30) full ships`;
  if (probes.length) $('table').replaceChildren(make('tr', '', make('th', ''), make('th', '60 pictures a second'), make('th', '30 pictures a second')), ...[['Full ships, simple picture', s], ['Full ships, full picture', f], [far, q]].filter(([t, o]) => o && t).map(([t, o]) => make('tr', '', make('td', t), make('td', cell(o, 'p60')), make('td', cell(o, 'p30'))))); $('why').textContent = why();
  const w = run.warm?.[`full${head[1]}`], seen = probes.find((p) => p.part === 0 && p.res === 1 && p.ships === s[head[0]]) || probes.filter((p) => p.part === 3 && !p.far).at(-1); $('more').replaceChildren(...[['Computer', machine === 'pc' ? 'PC' : 'Laptop'], ['Picture', `${run.px.join(' x ')}, screen of ${run.hz} Hz`], ['When warm', !w ? 'not measured' : w.warm === w.cold ? 'the same count holds' : w.warm ? `${num(w.warm)} ships, ${num(w.cold)} before` : `under ${num(w.fail)} ships, ${num(w.cold)} before`], ['In the picture at once', seen?.shown ? `${num(seen.shown)} of ${num(seen.ships)} full ships` : 'not measured'], ['Time', `${Math.round((run.seconds || 0) / 60)} minutes`]].flatMap(([a, b]) => [make('dt', a), make('dd', b)]));
}
const short = () => { const n = (o, k) => `${o[k] ?? '-'}${o[`${k}fail`] == null ? '+' : o[`${k}end`] ? '' : `..${o[`${k}fail`]}`}`, p = (o) => (o ? `${n(o, 'p60')}/${n(o, 'p30')}` : '-'), w = (k) => { const x = run.warm?.[k]; return x ? `${x.cold}>${x.warm ?? `under${x.fail}`}(${x.script ?? '-'}%,${x.card ?? '-'}%)` : '-'; }; return `NMB ships v${VERSION} ${machine} ${run.px.join('x')}@${run.hz} simple ${p(run.simple)} full ${p(run.full)} far ${p(run.far)} beside ${run.far?.base60 ?? '-'}/${run.far?.base30 ?? '-'} most ${run.most ?? '-'} captain ${run.rules?.plan ?? '-'}ms half ${run.half ? +!!run.half.passes : '-'} warm ${w('full60')} ${w('full30')} ${w('far60')} ${w('far30')} cores ${run.cores} soft ${+!!run.software} held ${+!!run.held} hidden ${run.hidden} ${run.browser} [${run.card || '-'}] ${run.done ? 'done' : `stopped: ${run.bad}`}`; };

$('go').onclick = async () => {
  $('go').disabled = true; try { await soon(document.documentElement.requestFullscreen({ navigationUI: 'hide' }), 2500); await wait(700); } catch { /* the window is then the size of the test */ } let screen = (await screenTime()) || 16.67; if (screen > HELD) screen = Math.min(screen, (await screenTime()) || screen);
  if (screen > HELD && !told && !TEST) { told = true; $('note').textContent = `This browser shows only ${Math.round(1000 / screen)} pictures a second now, so the test cannot measure 60. Plug in the charger, turn off the energy saver, then click Start again. If nothing helps, click Start again and it measures 30 alone.`; $('go').disabled = false; leave(); return; } if (screen > HELD) want = ['p30'];
  $('start').hidden = true; $('load').hidden = false; lock(); const dpr = Math.min(devicePixelRatio || 1, Math.sqrt(3840 * 2160 / (innerWidth * innerHeight))), px = [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
  line = marks(TEST?.screen || screen); run = { id: `${machine}-${new Date().toISOString().replace(/[:.]/g, '-')}`, v: VERSION, code: '__COMMIT__', machine, at: new Date().toISOString(), win: [innerWidth, innerHeight], full: !!document.fullscreenElement, whole: [Math.round(globalThis.screen.width * devicePixelRatio), Math.round(globalThis.screen.height * devicePixelRatio)], px, dpr, screen: +screen.toFixed(2), hz: Math.round(1000 / screen), cores: navigator.hardwareConcurrency || 4, browser: (navigator.userAgent.match(/(Edg|Firefox|Chrome)\/[\d.]+/) || ['other'])[0], hidden: 0, screens: [], held: false, done: false, test: !!TEST }; let bad = '';
  try {
    S = await Battle.open($('gl'), { w: px[0], h: px[1], fights: TEST?.fights || 20, told: (x) => { $('bar').value = x; } }); S.res = 1; const g = S.R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); run.card = String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); run.software = /SwiftShader|llvmpipe|Basic Render/i.test(run.card);
    $('what').textContent = 'The page gets the pictures ready'; await S.rehearse(FULL, TEST ? 8 : 40); run.threads = S.live; if (!run.threads) throw Error('This browser gives the page no threads'); $('load').hidden = true; $('veil').classList.add('black'); $('now').hidden = false; await measure();
  } catch (e) { console.error(e); bad = String(e?.message || e).replace(/\.$/, ''); run.bad = bad; run.stopped = probes.length ? { after: probes.at(-1).ships, part } : null; }
  await finish(bad);
};
const leave = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
async function finish(bad) {
  leave(); run.seconds = Math.round((performance.now() - stamp) / 1000); result(bad); globalThis.countRun = run; $('saved').textContent = 'The page saves the result now.';
  $('copy').onclick = async () => { const t = short(); try { await navigator.clipboard.writeText(t); $('copy').textContent = 'Copied'; } catch { $('saved').textContent = t; const r = document.createRange(); r.selectNodeContents($('saved')); getSelection().removeAllRanges(); getSelection().addRange(r); $('copy').textContent = 'Press Ctrl+C now'; } };
  await writing; const ok = await save(); globalThis.countRun = run; $('saved').textContent = ok ? 'The result is saved. You can close this page.' : 'The result is not saved here. Click Copy the result, then paste it in the chat with Claude.'; S?.R.setAnimationLoop(null);
}
export { LEAD };
