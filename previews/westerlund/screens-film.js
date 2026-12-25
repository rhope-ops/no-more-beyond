// Screen 31, ten seconds of the real fight, live: both ships, the shots, the shields and what breaks (free-live.js draws what the rules say). Under it a line of time that you can pull: both shields for each tenth of a second, and each lost part. The same turn is worked out before (one-fight.js, film() and line()), so the line knows it all. Space: stop or go. Until the 3D scene is there, a stored picture of the first second stands
import { Kit, esc, clip, pc } from './screens-kit.js';
import { duel } from './one-fight.js';
import { VIEW } from './screens-view.js';
export default function (el) {
  const TURNS = duel({ seed: 11 }), F = TURNS, START = F.view(); F.run(); const l = F.film(), L10 = F.line(), END = 10, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let t = 0, go = false, raf = 0, last = 0, drag = false, live = null, seat = null, seen = 0 /* second that the 3D scene shows */, gone = false, want = null, more = true, rest = 0, dull = false;
  const lost = l.filter((e) => e.kind === 'lost'), off = l.find((e) => e.kind === 'shield' && e.side === 1 && !e.on)?.t ?? 99, now = () => L10[Math.min(L10.length - 1, Math.round(t * 10))], done = (s) => lost.filter((e) => e.side === s && e.t <= t);
  const act = (n) => { if (n === 'play') { if (t >= END) aim(0); go = !go; last = 0; if (go) wake(); } else if (n === 'end') { go = false; aim(END); } k.draw(); };
  const words = () => { const s = done(1).length, m = done(0).length, lose = (q) => (q === 1 ? 'one part' : `${q} parts`); return t < off ? 'Your shots fill its shield.' : `${s ? `Its shield is off, and it loses ${lose(s)}.` : 'Its shield goes off.'}${m ? ` You lose ${lose(m)}.` : ''}`; };
  const state = (me) => { const q = now(); return me ? `Shield ${q.me ? pc(q.me) : 'off'}, heat ${pc(q.heat)}` : q.foe ? `Shield ${pc(q.foe)}` : 'Shield off'; };
  const names = (s) => Object.entries(done(s).reduce((m, e) => { const g = e.name.replace(/ \d+$/, ''); m[g] = (m[g] || 0) + 1; return m; }, {})).map(([g, n]) => `${n} ${g.toLowerCase()}${n > 1 ? 's' : ''}`).join(', ');
  function draw(k) {
    const M = START.me, E = START.foe;
    k.html(`<div class="film"><div class="veil2"></div><header class="top"><b>Fight, turn ${START.turn}</b><span><b class="now"></b><span class="grey">of 10 s</span></span><span><b>${START.km.toFixed(1)} km</b></span></header><p class="tell">${words()}</p>
      <span class="lb own" data-pin="me" data-must data-tie="on"><b>${esc(M.name)}</b><small class="st0">Shield 100 %, heat 100 %</small>${done(0).length ? `<small class="foe">${esc(names(0))} lost</small>` : ''}</span>
      <span class="lb foe" data-pin="foe" data-must data-tie="foe"><b>${esc(E.name)}</b><small class="st1">Shield 100 %</small>${done(1).length ? `<small>${esc(names(1))} lost</small>` : ''}</span>
      <section class="reel"><button class="link" data-do="play">${go ? 'Stop' : t >= END ? 'Again' : 'Go on'}</button><div class="track" tabindex="0" role="slider" aria-label="Time" aria-valuemin="0" aria-valuemax="10" aria-valuenow="${t.toFixed(1)}" data-key="reel"><svg aria-hidden="true"></svg></div>${t >= END ? '<button class="act" data-do="to|plan">Plan the next ten seconds</button>' : '<button class="link" data-do="end">To the end</button>'}</section></div>`);
    k.wall('.reel'); k.wall('.tell'); k.pins = {}; for (const id of ['me', 'foe']) { const a = k.at(`${id}-a`), b = k.at(`${id}-b`); const box = [1e9, 1e9, -1e9]; for (let i = 0; i <= 8; i++) { const q = a.map((z, j) => z + (b[j] - z) * i / 8), [x, y] = k.p(q), r = k.px(q) * q[3]; k.ball(x, y, r); if (x - r < box[0]) box[0] = x - r, box[3] = y; if (x + r > box[2]) box[2] = x + r, box[4] = y + r; } k.pins[id] = id === 'me' ? [box[0] + 10, box[3], 6] : [box[2] - 60 * k.u, box[4] - 30 * k.u, 6]; }
    line(); move();
  }
  // the line of time. Two curves: your shield and theirs. A stroke up: they lose a part, a stroke down: you do
  function line() {
    const T = k.on.querySelector('.track'), W = T.clientWidth, H = T.clientHeight, x = (s) => s / END * W, top = 16, low = H - 22, y = (q) => low - q * (low - top), curve = (f) => L10.map((q, i) => `${i ? 'L' : 'M'}${x(q.t).toFixed(1)} ${y(q[f]).toFixed(1)}`).join(''); let d = `<path class="hair hi" d="M0 ${low}H${W}"/>`;
    for (let i = 0; i <= END; i++) d += `<path class="hair hi" d="M${x(i)} ${low}v5"/>${i % 5 ? '' : `<text x="${x(i)}" y="${H - 2}" text-anchor="${i === 0 ? 'start' : i === END ? 'end' : 'middle'}">${i} s</text>`}`;
    for (const e of lost) d += `<path class="${e.side ? 'way' : 'way foe'}" d="M${x(e.t)} ${e.side ? low - 12 : low}v12"/>`; d += `<path class="way" fill="none" d="${curve('me')}"/><path class="way foe" fill="none" d="${curve('foe')}"/><text x="${W + 8}" y="${y(L10.at(-1).me) - 3}" text-anchor="end" style="fill:var(--own)">Your shield</text><text x="${x(Math.min(off, 8)) + 10}" y="${low - (low - top) * .3}" style="fill:var(--foe)">Its shield is off</text>`;
    const s = T.firstElementChild; s.innerHTML = `${d}<path class="head" d="M0 0v${low + 5}"/>`; s.setAttribute('width', W); s.setAttribute('height', H);
  }
  const text = (q, v) => { const e = k.on.querySelector(q); if (e && e.textContent !== v) e.textContent = v; };
  function move() { const T = k.on?.querySelector('.track'); if (!T) return; T.querySelector('.head').setAttribute('transform', `translate(${t / END * T.clientWidth} 0)`); T.setAttribute('aria-valuenow', t.toFixed(1)); text('.now', t.toFixed(1)); text('.st0', state(true)); text('.st1', state(false)); }
  const marks = [off, ...lost.map((e) => e.t), END], phase = () => marks.filter((m) => m <= t).length; let ph = 0; const to = (x) => { t = clip(x, 0, END); const p = phase(); if (p !== ph) { ph = p; k.draw(); } else move(); }, aim = (x) => { to(x); want = t; wake(); };
  // ---------- the 3D scene
  const box = () => [k.el.clientWidth, k.el.clientHeight, 1], low = () => [Math.round(k.el.clientWidth * .55), Math.round(k.el.clientHeight * .55), 1] /* the hulls while the clock runs: fewer points, no long pause */, glass = document.createElement('canvas'), base = document.createElement('canvas'), wide = () => { live.fov = 2 * Math.atan(Math.tan(VIEW.fov * Math.PI / 360) * k.h / (1000 * k.z)) * 180 / Math.PI; }; for (const c of [base, glass]) c.className = 'live';
  const keep = () => { const g = base.getContext('2d'); base.width = glass.width; base.height = glass.height; g.drawImage(glass, 0, 0); };
  function begin() { seat = duel({ seed: 11 }).stage(); live.begin(seat.b); seat.t0 = seat.b.t; seen = 0; more = true; wide(); live.still(...box()); keep(); live.ready(...low(), base); seat.begin(); }
  async function raise() {
    try { const { Live } = await import('./free-live.js'); if (gone) return; const q = await Live.make(glass, VIEW.ships, { ...VIEW, closed: () => gone }); if (!q || gone) { q?.free(); return; } live = q; k.size(); wide(); live.begin(duel({ seed: 11 }).stage().b); live.probe(...box()); begin(); live.stage.warm(() => live.paint()); k.pic.after(base, glass); k.el.dataset.live = '1'; k.pic.src = 'stills/screens/film.jpg'; paint(); if (calm) aim(END); else if (!drag && want == null) { go = true; last = 0; k.draw(); wake(); } }
    catch (e) { if (!gone) { console.warn('No live scene here:', e.message); k.el.dataset.live = '0'; } }
  }
  const step = () => { more = live.tock(); seen = seat.b.t - seat.t0; if (!more) { seat.b.end(); live.old = true; } };
  const paint = () => { if (dull && (go || drag)) { dull = false; live.ready(...low(), base); } live.draw(clip(1 - (seen - t) / .1), seat.t0 + Math.min(t, seen)); };
  // each picture: the clock, then as many steps of the rules as it needs. A pull back begins the turn again and goes there in pieces, so that no picture waits
  function tick(at) {
    raf = 0; if (gone || !k.on) return; if (go) { const h = last ? Math.min(.25, (at - last) / 1000) : 0; last = at; to(t + h); if (t >= END) { go = false; k.draw(); } }
    if (live) { if (t < seen - .15) begin(); const s = performance.now(); while (more && seen < t && performance.now() - s < 24) step(); if (more && seen < t - .1) { wake(); if (!go) return; } want = null; if (!go && !more && t >= END) live.still(...box()), keep(), live.ready(...low(), base), k.el.dataset.rest = '1'; else paint(); }
    clearTimeout(rest); if (go) wake(); else if (live && !want && t < END) rest = setTimeout(sharp, 350);
  }
  // when the clock stands, the hulls come back with all their points
  const sharp = () => { if (go || drag || gone || !live) return; const was = live.split; live.split = false; live.size(...box()); if (t < .05) live.still(...box()); else paint(); live.split = was; dull = was; k.el.dataset.rest = '1'; };
  const wake = () => { delete k.el.dataset.rest; raf ||= requestAnimationFrame(tick); };
  const k = new Kit(el, 'film', draw, act), pull = (e) => { const b = k.on.querySelector('.track').getBoundingClientRect(); go = false; aim((e.clientX - b.left) / b.width * END); }; k.pic.src = 'stills/screens/film-start.jpg';
  k.el.addEventListener('pointerdown', (e) => { if (!e.target.closest('.track')) return; e.preventDefault(); drag = true; k.el.setPointerCapture(e.pointerId); pull(e); k.draw(); }); k.el.addEventListener('pointermove', (e) => { if (drag) pull(e); }); for (const n of ['pointerup', 'pointercancel']) k.el.addEventListener(n, () => { drag = false; });
  k.el.addEventListener('keydown', (e) => { const d = { ArrowRight: .5, ArrowUp: .5, ArrowLeft: -.5, ArrowDown: -.5 }[e.key]; if (!e.target.closest('.track') || !(d || e.key === ' ')) return; e.preventDefault(); if (d) { go = false; aim(t + d); k.draw(); } else act('play'); });
  const see = new ResizeObserver(() => { if (live && seen === 0) { k.size(); begin(); paint(); } else if (live) aim(t), begin(); }); see.observe(el); k.draw(); setTimeout(raise, 60);
  return () => { gone = true; go = false; cancelAnimationFrame(raf); clearTimeout(rest); see.disconnect(); live?.free(); k.close(); };
}
