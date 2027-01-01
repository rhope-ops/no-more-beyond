// Reusable live ag/combat battle session host for both war-view.html and game.html.
// Runs the exact settled combat engine (lock.js, lock-stage.js, lock-hud.js, lock-ears.js, lock-cursor.js).
// No pointer lock ever; full cleanup on exit so consecutive battles leak nothing.
import { Fight, pointed } from './lock.js';
import { MARK, Hud } from './lock-hud.js';
import { FINER, LockStage, OWN_END, SKY, castOf } from './lock-stage.js';
import { WORLD } from './lock-near.js';
import { Ears } from './lock-ears.js';
import { Hand } from './lock-cursor.js';
import { STRONG, FEW, countOf, loadOf, strong, takes } from './lock-few.js';
import { fleetInfo } from './lock-fleets.js';
import { DEFAULT_KIT, extractWarResult, extractSandboxResult } from './war-play.js';

const PICKED_KEY = 'nmb-missiles';
const KEYS_SECS = 10;
const ENDS_WAIT = 3.2;

const STYLE_ID = 'lock-play-style';
const CSS = `
.lp-root{position:fixed;inset:0;z-index:25;background:#04070b;color:#eef0f1;font:400 calc(18*var(--lp,1px))/1.35 "Saira Condensed","Barlow Semi Condensed",system-ui,sans-serif;overflow:hidden;user-select:none;--lp:max(1px,min(.1111vh,.0625vw))}
.lp-root *{box-sizing:border-box;min-width:0}
.lp-root [hidden]{display:none!important}
.lp-root canvas{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none}
.lp-marks.live{cursor:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='33' height='33'%3E%3Cg fill='none' stroke-linecap='round'%3E%3Cpath d='M16.5 3v8M16.5 22v8M3 16.5h8M22 16.5h8' stroke='%23000' stroke-opacity='.65' stroke-width='4.5'/%3E%3Cpath d='M16.5 3v8M16.5 22v8M3 16.5h8M22 16.5h8' stroke='%23fff' stroke-width='2'/%3E%3C/g%3E%3C/svg%3E") 16 16,crosshair}
.lp-where{position:fixed;left:50%;top:48%;transform:translate(-50%,-50%);z-index:4;margin:0;font-size:calc(24*var(--lp));color:#c3ccd2;text-shadow:0 0 8px #000}
.lp-keys{position:fixed;right:calc(20*var(--lp));bottom:calc(14*var(--lp));z-index:3;margin:0;padding:calc(4*var(--lp)) calc(12*var(--lp));border-radius:calc(5*var(--lp));background:rgba(5,8,14,.72);color:#dfe6e9;font-size:calc(16*var(--lp));text-shadow:0 0 4px #000;pointer-events:none;display:flex;flex-wrap:wrap;gap:calc(16*var(--lp))}
.lp-keys span{color:rgba(223,230,233,.8)}.lp-keys b{font-weight:500;color:#fff}.lp-keys i{font-style:normal}.lp-keys .torn b{color:#ff6854}.lp-keys .on b{border-bottom:2px solid #fff}
.lp-panel{position:fixed;inset:0;z-index:5;overflow:auto;padding:min(6vh,calc(56*var(--lp))) max(calc(28*var(--lp)),8vw);background:linear-gradient(95deg,#04070bf5 0,#04070be0 58%,#04070b88 100%);display:flex;flex-direction:column;justify-content:center;align-items:center;gap:calc(14*var(--lp));user-select:text;text-align:left}
.lp-panel>*{width:min(100%,calc(780*var(--lp)))}
.lp-panel h1{margin:0;font-size:calc(44*var(--lp));font-weight:500;line-height:1.04;color:#fff}
.lp-panel h2{margin:calc(10*var(--lp)) 0 calc(2*var(--lp));font-size:calc(20*var(--lp));font-weight:500;color:#fff}
.lp-panel p{margin:0;max-width:calc(680*var(--lp));font-size:calc(19*var(--lp));color:#c3ccd2}
.lp-panel .lp-dim{color:#97a3ab;font-size:calc(17*var(--lp))}
.lp-forces{display:grid;grid-template-columns:repeat(2,minmax(calc(220*var(--lp)),calc(340*var(--lp))));gap:calc(12*var(--lp)) calc(28*var(--lp));max-width:100%}
.lp-col{padding:calc(10*var(--lp)) calc(14*var(--lp));background:#0a1018d4;border-left:2px solid #38b6ff}
.lp-col.foe{border-left-color:#ff6854}
.lp-col b{display:block;font-size:calc(16*var(--lp));letter-spacing:.04em;text-transform:uppercase;color:#9fd6ff;margin-bottom:calc(4*var(--lp))}
.lp-col.foe b{color:#ff8d7d}
.lp-col ul{margin:0;padding:0;list-style:none;display:grid;gap:calc(3*var(--lp));font-size:calc(17*var(--lp));color:#e6ecef}
.lp-col li span{color:#97a3ab;font-size:calc(15*var(--lp));margin-left:calc(6*var(--lp))}
.lp-kit{display:grid;gap:calc(8*var(--lp));max-width:calc(740*var(--lp))}
.lp-four{display:flex;flex-wrap:wrap;align-items:center;gap:calc(8*var(--lp));font-size:calc(17*var(--lp));color:#97a3ab}
.lp-four b{color:#ffe2a0;font-weight:500;padding:calc(2*var(--lp)) calc(8*var(--lp));background:#ffffff12;border-radius:2px}
.lp-kinds{display:grid;grid-template-columns:repeat(4,minmax(calc(150*var(--lp)),1fr));gap:calc(10*var(--lp))}
.lp-root button{height:auto;text-shadow:none;letter-spacing:0}
.lp-kinds button{height:auto;min-height:calc(88*var(--lp));align-content:start;font:500 calc(17*var(--lp))/1.25 "Saira Condensed","Barlow Semi Condensed",sans-serif;color:#eef0f1;background:#0a1018d8;border:1px solid #ffffff26;padding:calc(10*var(--lp)) calc(12*var(--lp));cursor:pointer;text-align:left;display:grid;gap:calc(4*var(--lp));user-select:none}
.lp-kinds button:hover{border-color:#ffffff70;background:#111b28e6}
.lp-kinds button.on{border-color:#ffe2a0;background:#1a1710e6}
.lp-kinds kbd{display:inline-block;font:600 calc(14*var(--lp))/1 monospace;color:#97a3ab;margin-right:calc(6*var(--lp))}
.lp-kinds i{font-style:normal;color:#ffe2a0;margin-left:calc(6*var(--lp))}
.lp-kinds small{font-size:calc(14*var(--lp));line-height:1.28;font-weight:400;color:#97a3ab}
.lp-acts{display:flex;flex-wrap:wrap;align-items:center;gap:calc(12*var(--lp)) calc(22*var(--lp));margin-top:calc(8*var(--lp))}
.lp-root button.lp-btn{height:auto;font:500 calc(20*var(--lp))/1.2 "Saira Condensed","Barlow Semi Condensed",sans-serif;color:#eef0f1;background:none;border:0;border-bottom:2px solid #ffffff44;padding:calc(8*var(--lp)) calc(4*var(--lp));min-height:calc(38*var(--lp));cursor:pointer;user-select:none}
.lp-root button.lp-btn:hover{background:#ffffff18;color:#fff}
.lp-root button.lp-btn.main{height:auto;font-size:calc(25*var(--lp));line-height:1.15;border-color:#ffe2a0;background:#ffe2a0;color:#0a0d10;padding:calc(10*var(--lp)) calc(22*var(--lp));border-bottom-width:0}
.lp-root button.lp-btn.main:hover{background:#fff;color:#0a0d10}
.lp-root button.lp-btn.warn{color:#ff8d7d;border-color:#ff685488}
.lp-root button.lp-btn.warn:hover{background:#3a1212cc;color:#fff}
.lp-root button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.lp-root .row.sound{display:flex;align-items:center;gap:calc(12*var(--lp));margin-top:calc(4*var(--lp))}
.lp-root .row.sound button{font:500 calc(16*var(--lp))/1 "Saira Condensed",sans-serif;color:#c3ccd2;background:none;border:0;border-bottom:1px solid #ffffff38;padding:calc(4*var(--lp)) calc(2*var(--lp));cursor:pointer}
.lp-root .row.sound input{width:calc(110*var(--lp));accent-color:#eef0f1;cursor:pointer}
@media (max-width:760px){.lp-forces,.lp-kinds{grid-template-columns:1fr}}
`;

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = CSS;
  document.head.append(s);
}

function loadSavedKit() {
  try {
    const l = loadOf(JSON.parse(localStorage.getItem(PICKED_KEY)));
    if (l.length === FEW.most) return l;
  } catch { /* ignore */ }
  return [...DEFAULT_KIT];
}

function saveKit(kit) {
  try { localStorage.setItem(PICKED_KEY, JSON.stringify(kit)); } catch { /* ignore */ }
}

function isSoftwareGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return true;
  }
}

const el = (tag, cls, text, ...kids) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null && text !== '') e.textContent = text;
  e.append(...kids.filter(Boolean));
  return e;
};

let sharedEars = null;
const getEars = () => (sharedEars ??= new Ears());

// Mount and run a real ag/combat battle inside `container`.
// opts: { buildConfig(kit) -> { config, meta }, title, subtitle, leaveLabel, returnLabel, autoLabel?, skipBrief?, onDone(result, meta), onCancel?(), onAuto?() }
export function openLockPlay(container, opts) {
  ensureStyles();
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ac = new AbortController();
  const sig = ac.signal;

  const root = el('div', 'lp-root');
  let glCanvas = el('canvas', 'lp-gl');
  glCanvas.setAttribute('role', 'img');
  glCanvas.setAttribute('aria-label', 'Space combat view');
  const marks = el('canvas', 'lp-marks');
  marks.setAttribute('aria-hidden', 'true');
  const ctx2d = marks.getContext('2d');
  const whereEl = el('p', 'lp-where');
  whereEl.setAttribute('role', 'status');
  whereEl.hidden = true;
  const keysEl = el('p', 'lp-keys');
  keysEl.hidden = true;
  const briefEl = el('section', 'lp-panel');
  briefEl.hidden = true;
  const pauseEl = el('section', 'lp-panel');
  pauseEl.hidden = true;
  const endEl = el('section', 'lp-panel');
  endEl.hidden = true;

  root.append(glCanvas, marks, whereEl, keysEl, briefEl, pauseEl, endEl);
  container.replaceChildren(root);

  const ears = getEars();
  const hand = new Hand();
  let kit = loadSavedKit();

  const S = {
    mode: 'brief', // 'brief' | 'loading' | 'live' | 'paused' | 'end' | 'disposed'
    f: null,
    meta: null,
    stage: null,
    hud: null,
    cur: { x: innerWidth / 2, y: innerHeight / 2 },
    weave: false,
    right: false,
    shift: false,
    space: false,
    tabLater: false,
    last: 0,
    drawn: 0,
    beat: 1 / 60,
    held: null,
    steer: null,
    wAt: null,
    tap: null,
    take: null,
    spot: null,
    chain: null,
    ticked: null,
    passes: [],
    tally: { strikes: 0, perfect: 0, dodges: 0, close: 0, struck: 0, chains: 0, taken: 0 },
    rafId: 0,
    busy: false,
    over: false,
    paused: false,
    disposed: false,
    resultSent: false,
  };

  const say = (t) => { whereEl.textContent = t || ''; whereEl.hidden = !t; };

  function buildNow() {
    return opts.buildConfig(kit);
  }

  // ---- Pre-battle brief & 4-missile picker
  function renderBrief() {
    const { config, meta } = buildNow();
    S.meta = meta;
    S.mode = 'brief';
    marks.classList.remove('live');
    ctx2d.clearRect(0, 0, marks.width, marks.height);
    keysEl.hidden = true;
    pauseEl.hidden = true;
    endEl.hidden = true;
    say('');

    const ownList = el('ul');
    const ownWearPct = Math.round(100 * (1 - (config.how.ownWear0 || 0)));
    ownList.append(el('li', '', `${meta.ownSpec.name}`, el('span', '', `You · ${meta.ownSpec.sort} · ${ownWearPct}% hull`)));
    for (const w of config.how.wing || []) {
      const m = w[3] || {};
      const hp = Math.round(100 * (m.hullShare ?? 1));
      ownList.append(el('li', '', `${w[1]}`, el('span', '', `${m.sort || 'Escort'} · ${hp}% hull`)));
    }
    if (meta.reserveAllies?.length) {
      ownList.append(el('li', '', `+ ${meta.reserveAllies.length} reserve ship${meta.reserveAllies.length === 1 ? '' : 's'}`, el('span', '', 'in sector')));
    }

    const foeList = el('ul');
    for (const e of config.list || []) {
      const m = e[2] || {};
      const hp = Math.round(100 * (m.hullShare ?? 1));
      const fac = fleetInfo(m.fleet || config.foe).short;
      foeList.append(el('li', '', `${e[1]}`, el('span', '', `${fac} ${m.sort || e[0]} · ${hp}% hull`)));
    }
    if (meta.reserveFoes?.length) {
      foeList.append(el('li', '', `+ ${meta.reserveFoes.length} reserve ship${meta.reserveFoes.length === 1 ? '' : 's'}`, el('span', '', 'in sector')));
    }

    const forces = el('div', 'lp-forces', '',
      el('div', 'lp-col', '', el('b', '', 'Your side'), ownList),
      el('div', 'lp-col foe', '', el('b', '', 'Opposing force'), foeList),
    );

    const fourEl = el('div', 'lp-four');
    const kindsEl = el('div', 'lp-kinds');
    const cards = STRONG.map((m) => {
      const cnt = el('i');
      const head = el('div', '', '', el('kbd', '', m.key), el('strong', '', m.name), cnt);
      const b = el('button', '', '', head, el('small', '', `${m.short}.`));
      b.type = 'button';
      b.onclick = () => {
        kit = takes(kit, m.id);
        saveKit(kit);
        refreshKit();
      };
      kindsEl.append(b);
      return { m, cnt, b };
    });

    function refreshKit() {
      const counts = countOf(kit);
      const total = kit.length;
      fourEl.replaceChildren(el('span', '', `Loadout (${total}/${FEW.most}) · click a card or press 1–4:`));
      for (const { m, cnt, b } of cards) {
        cnt.textContent = counts[m.id] ? `×${counts[m.id]}` : '';
        b.classList.toggle('on', counts[m.id] > 0);
      }
    }
    refreshKit();
    S.pickKey = (i) => {
      if (S.mode !== 'brief' || !STRONG[i]) return;
      kit = takes(kit, STRONG[i].id);
      saveKit(kit);
      refreshKit();
    };

    const launchBtn = el('button', 'lp-btn main', 'Take the bridge');
    launchBtn.type = 'button';
    launchBtn.dataset.lpAct = 'launch';
    launchBtn.onclick = () => void startBattle();

    const actKids = [launchBtn];
    if (opts.onAuto) {
      const autoBtn = el('button', 'lp-btn', opts.autoLabel || 'Let crew fight (auto)');
      autoBtn.type = 'button';
      autoBtn.dataset.lpAct = 'auto';
      autoBtn.onclick = () => {
        dispose();
        opts.onAuto();
      };
      actKids.push(autoBtn);
    }
    if (opts.onCancel) {
      const backBtn = el('button', 'lp-btn', 'Back to map');
      backBtn.type = 'button';
      backBtn.dataset.lpAct = 'cancel';
      backBtn.onclick = () => {
        dispose();
        opts.onCancel();
      };
      actKids.push(backBtn);
    }

    briefEl.replaceChildren(
      el('h1', '', opts.title || 'Battle'),
      opts.subtitle ? el('p', '', opts.subtitle) : null,
      forces,
      el('div', 'lp-kit', '', fourEl, kindsEl),
      el('div', 'lp-acts', '', ...actKids),
    );
    briefEl.hidden = false;
    launchBtn.focus({ preventScroll: true });
  }

  // ---- Start the live ag/combat Fight + LockStage
  async function startBattle() {
    if (S.busy || S.disposed) return;
    S.busy = true;
    S.mode = 'loading';
    ears.wake();
    briefEl.hidden = true;
    pauseEl.hidden = true;
    endEl.hidden = true;
    say('Preparing ships');

    try {
      const { config, meta } = buildNow();
      S.meta = meta;
      const f = new Fight(config);
      const heard = ears.needs(f);

      S.stage?.free();
      const freshCanvas = el('canvas', 'lp-gl');
      freshCanvas.setAttribute('role', 'img');
      freshCanvas.setAttribute('aria-label', 'Space combat view');
      glCanvas.replaceWith(freshCanvas);
      glCanvas = freshCanvas;

      const soft = isSoftwareGL();
      const stage = await LockStage.open(glCanvas, {
        b: { s: f.s },
        cast: castOf(f),
        small: false,
        soft,
        look: { sky: soft ? SKY : FINER, world: WORLD },
        say,
        closed: () => S.disposed,
      });
      if (!stage || S.disposed) {
        stage?.free();
        return;
      }

      S.stage = stage;
      stage.start(f);
      if (soft) {
        stage.warming = 0;
        stage.was = performance.now();
        stage.draw();
        stage.warming = null;
        stage.jump = true;
      } else {
        await stage.warm(() => say('Preparing ships'));
      }
      if (S.disposed) {
        stage.free();
        return;
      }

      await Promise.race([heard, new Promise((r) => setTimeout(r, 2500))]);
      if (S.disposed) return;

      hand.starts(innerWidth / 2, innerHeight / 2);
      S.cur = hand.at;
      S.hud = new Hud();
      S.f = f;
      f.order = across;
      S.over = false;
      S.paused = false;
      S.mode = 'live';
      S.last = 0;
      S.drawn = 0;
      S.weave = S.right = S.shift = S.space = S.tabLater = false;
      S.held = S.steer = S.wAt = S.tap = S.take = S.spot = S.chain = S.ticked = null;
      S.passes = [];
      S.tally = { strikes: 0, perfect: 0, dodges: 0, close: 0, struck: 0, chains: 0, taken: 0 };

      say('');
      marks.classList.add('live');
      marks.style.visibility = '';
      keysOf();
      document.activeElement?.blur?.();
    } catch (e) {
      console.error('lock-play startBattle error:', e);
      S.stage?.free();
      S.stage = null;
      S.f = null;
      if (!S.disposed) {
        say('');
        renderBrief();
        const err = el('p', '', `Could not open combat view: ${e?.message || e}`);
        err.style.color = '#ff8d7d';
        briefEl.prepend(err);
      }
    } finally {
      S.busy = false;
    }
  }

  // ---- Targeting, stepping, events (mirrors lock-page.js)
  const waits = (f) => (f.over?.won ? ENDS_WAIT : OWN_END.waits);
  const reads = (f) => f.over?.won || (S.stage ? S.stage.gone(f) > OWN_END.hand : true);

  function onTarget(all = false) {
    const { f, stage, cur } = S;
    if (!f || !stage?.W) return null;
    if (f.fixed && !all) {
      const m = stage.see(f.mark(f.fixed));
      return m.front ? { k: f.fixed, err: Math.hypot(m.x - cur.x, m.y - cur.y) / (MARK * innerHeight / 810 * f.me.x.mark) } : null;
    }
    const list = [];
    for (const s of f.foes) {
      const m = stage.see(f.mark(s.k));
      if (!m.front) continue;
      const err = Math.hypot(m.x - cur.x, m.y - cur.y) / (MARK * innerHeight / 810 * f.me.x.mark);
      list.push({ k: s.k, err });
    }
    return pointed(list, f.cur);
  }

  const across = () => {
    const { f, stage } = S;
    if (!f || !stage?.W) return [];
    return f.s.filter((s) => s.k && !s.mate && !s.absent).map((s) => {
      const m = stage.see(f.mark(s.k));
      const side = m.x < innerWidth / 2 ? -1 : 1;
      return [s.k, m.front ? m.x : side * 1e6 + s.k];
    });
  };

  function fixes() {
    const { f, stage, cur } = S;
    if (!f || !stage?.W || S.paused) return;
    if (f.frozen) { S.tabLater = true; return; }
    until(performance.now());
    const best = f.foes.map((s) => {
      const m = stage.see(f.mark(s.k));
      return { k: s.k, d: m.front ? Math.hypot(m.x - cur.x, m.y - cur.y) / (MARK * innerHeight / 810 * f.me.x.mark) : 1e9 };
    }).sort((a, b) => a.d - b.d)[0];
    f.tabs(across(), best?.d < 4 ? best.k : f.cur);
  }

  function toEar(e) {
    if (e.adrift && (e.kind === 'beaten' || e.kind === 'mate')) {
      ears.hear({ kind: 'part', k: e.k, t: e.t });
      return;
    }
    if (e.kind === 'shot' && e.miss && !e.to) {
      S.passes.push({ f: S.f, e: { ...e, t: e.go } });
      return;
    }
    ears.hear(e);
  }

  function passing() {
    if (!S.passes.length) return;
    S.passes = S.passes.filter((q) => {
      if (q.f !== S.f) return false;
      if (S.f.t < q.e.go) return true;
      ears.hear(q.e);
      return false;
    });
  }

  function countEvent(e) {
    const T = S.tally;
    if (['mark', 'primed', 'unmarked', 'spun', 'mate'].includes(e.kind)) keysOf();
    if (e.kind === 'fire' && e.n) { T.strikes++; if (e.perfect) T.perfect++; }
    if (e.kind === 'perfect') T.dodges++;
    if (e.kind === 'good') T.close++;
    if (e.kind === 'beaten' && e.adrift && !e.by) T.taken++;
    if (e.kind === 'struck' && e.share === 1) T.struck++;
    if (e.kind === 'chain') {
      S.take?.link();
      T.chains++;
      for (const o of S.stage?.run1?.guns || []) ears.hear({ kind: 'shot', what: o.what, gun: o.id, j: 0 });
    }
    if (e.kind === 'chained') S.take?.unlink(e.dies);
    if (e.kind === 'dying') {
      if (still) {
        if (S.stage) { S.stage.take = null; S.stage.zoom = 0; }
        S.f.resume();
      } else {
        S.take = S.stage?.take || null;
        S.held = S.tap = null;
        keysEl.style.opacity = '0';
      }
    }
    if (e.kind === 'aim') {
      S.take = S.stage?.take || null;
      S.held = S.tap = null;
      S.spot = null;
      keysEl.style.opacity = '0';
    }
  }

  function news() {
    if (!S.f) return;
    for (const e of S.f.take()) {
      S.hud?.hear(e);
      S.stage?.hear(e);
      toEar(e);
      countEvent(e);
    }
  }

  function until(now) {
    const { f } = S;
    if (!f || S.paused) return;
    if (!S.last) { S.last = now; return; }
    const dt = Math.min(0.25, Math.max(0, (now - S.last) / 1000));
    S.last = Math.max(S.last, now);
    f.step(dt, { on: S.stage?.W && !f.frozen ? onTarget() : null, weave: S.weave && !f.frozen && !f.threat });
    news();
  }

  function taking(dt) {
    const { take: K, f, stage } = S;
    if (!K || !f || !stage) return;
    if (K.great && f.painting) f.painting.speed = K.speed;
    if (!f.painting && !K.back) K.leave();
    if (K.picks && stage.W && !K.wants) S.spot = stage.pick(S.cur.x, S.cur.y);
    for (const w of K.step(dt)) {
      if (w === 'resume' && f.painting) f.painting.speed = null;
      if (w === 'gather') ears.hear({ kind: 'drinks' });
      if (w === 'land' && stage.run1?.great) ears.hear({ kind: 'shot', what: 'slug', gun: 'great', great: true, j: 0 });
      if (w === 'ride') {
        stage.launch(K.brief ? null : S.spot);
        for (const g of stage.run1?.guns || []) ears.hear({ kind: 'shot', what: g.what, gun: g.id, j: 0 });
      } else if (w === 'land') {
        const s = f.s[stage.run1.k];
        const h0 = s.hull;
        f.land(stage.run1.spot?.part);
        stage.lands((h0 - Math.max(0, s.hull)) / s.full);
        news();
        if (f.s[stage.run1.k].gone && !f.s[stage.run1.k].adrift && !K.linked) K.dies();
      } else if (w === 'resume') {
        keysEl.style.opacity = '';
        f.resume();
        if (S.space && f.spun) f.great();
        S.space = false;
        news();
        S.weave = !!(S.right || S.shift);
        S.last = performance.now();
      } else if (w === 'done' && S.take === K) {
        S.take = stage.take = null;
        stage.zoom = 0;
      }
    }
  }

  function aiming(dt) {
    const { take: K, stage, spot, cur, f, hud } = S;
    const q = stage?.run1;
    if (!q || !hud) return;
    const F = stage.reel.ships[q.k];
    const at = (p) => stage.see(F.g.localToWorld(p.clone()).toArray());
    const c = f.painting?.chain;
    if (c) S.chain = c;
    else if (S.chain && (S.chain.clock += S.paused ? 0 : dt) - S.chain.last > 0.9) S.chain = null;
    if (S.chain && q.spot) hud.chain(ctx2d, S.chain, at(q.spot.p), { dt: S.paused ? 0 : dt, still });
    if (K.picks && spot) {
      hud.picks(ctx2d, { l: stage.names(), spot: { ...at(spot.p), part: spot.part }, cur, left: K.left, k: Math.max(0, stage.zoom * 2 - 1), hurt: f.s[q.k].hurt });
    }
  }

  function keysOf() {
    const f = S.f;
    if (!f) { keysEl.hidden = true; return; }
    keysEl.hidden = S.over || !!f.over || !(S.paused || f.t < KEYS_SECS);
    keysEl.innerHTML =
      `<span><b>Left</b> Fire</span><span><b>Right</b> Dodge</span>` +
      `${f.set.foes.length > 1 ? '<span><b>Tab</b> Next</span>' : ''}` +
      `<span>${[['A', 'port'], ['W', 'bow'], ['D', 'star']].map(([k, sd]) => `<i class="${f.me.side === sd ? 'on' : ''}${f.how.sides && f.wounds[sd] >= 1 ? ' torn' : ''}"><b>${k}</b></i> `).join('')}Turn</span>` +
      `<span><b>W</b> Burn · <b>S</b> Brake</span>` +
      `${f.few ? '<span><b>1</b>–<b>4</b> Missiles</span>' : ''}` +
      `${f.spine ? `<span class="${f.woken ? 'on' : ''}"><b>Space</b> ${f.spine.g.name}</span>` : ''}` +
      `<span><b>F</b> Focus/Spread</span><span><b>Esc</b> Pause</span>`;
  }

  function hands(at) {
    const { f } = S;
    const twice = f.how.twice && at - (S.tap ?? -1e9) < 280;
    if (twice) { S.tap = null; f.burn(); }
    else { const a = f.threat ? f.dodge() : null; S.tap = a === 'perfect' || a === 'good' ? null : at; }
    S.weave = true;
  }

  function press(what, at = performance.now()) {
    const { f } = S;
    if (!f || S.over || S.paused) return;
    if (f.over && !f.painting && !S.take && what === 'fire') {
      if (reads(f)) finishBattle({ partial: false });
      return;
    }
    until(at);
    if (f !== S.f || f.painting) return;
    if (what === 'fire') f.fire(2 * (S.beat || 0));
    else if (what === 'dodge') hands(at);
    else if (what === 'burn') f.burn();
    else if (what === 'great') f.great();
    else if (what === 'chaff') f.mix?.drops();
    else f.face(what);
    until(at);
  }

  function tapped(at = performance.now()) {
    const K = S.take;
    if (S.paused || !K || !S.f) return;
    if (S.f.painting?.chain) { until(at); S.f.fire(); news(); return; }
    if (K.picks) { if (S.stage?.W) S.spot = S.stage.pick(S.cur.x, S.cur.y); K.choose(); }
    else K.skip();
  }

  function setPaused(yes) {
    if (!S.f || S.over || S.disposed) return;
    if (S.f.over) {
      finishBattle({ partial: false });
      return;
    }
    if (yes) until(performance.now());
    S.paused = S.f.paused = yes;
    S.mode = yes ? 'paused' : 'live';
    S.weave = !yes && !!(S.right || S.shift);
    S.held = S.steer = S.wAt = null;
    S.f.steers?.(null);
    marks.style.visibility = yes ? 'hidden' : '';
    if (yes) renderPause();
    pauseEl.hidden = !yes;
    keysOf();
    if (yes) pauseEl.querySelector('button')?.focus({ preventScroll: true });
    else { S.last = 0; S.drawn = 0; document.activeElement?.blur?.(); }
  }

  function renderPause() {
    const { f, meta } = S;
    const foesLeft = f.foes.length;
    const foesTotal = f.s.filter((s) => s.k && !s.mate).length;
    const ownPct = Math.round(100 * Math.max(0, f.me.hull) / Math.max(1, f.me.full));

    const resumeBtn = el('button', 'lp-btn main', 'Resume');
    resumeBtn.type = 'button';
    resumeBtn.dataset.lpAct = 'resume';
    resumeBtn.onclick = () => setPaused(false);

    const leaveBtn = el('button', 'lp-btn warn', opts.leaveLabel || (meta.kind === 'war' ? 'Leave fight (resolve rest)' : 'Break off and flee'));
    leaveBtn.type = 'button';
    leaveBtn.dataset.lpAct = 'leave';
    leaveBtn.onclick = () => {
      if (f.over) finishBattle({ partial: false });
      else finishBattle({ partial: true, fled: meta.kind === 'sandbox' });
    };

    const kids = [resumeBtn, leaveBtn];

    const note = meta.kind === 'war'
      ? 'Leaving now decides the rest of the battle from every ship’s current damage and losses.'
      : 'Breaking off ends the engagement and withdraws your ship from the hex.';

    pauseEl.replaceChildren(
      el('h1', '', 'Paused'),
      el('p', '', `${meta.ownSpec.name} at ${ownPct}% hull · ${foesLeft} of ${foesTotal} opposing ship${foesTotal === 1 ? '' : 's'} active.`),
      el('p', 'lp-dim', note),
      el('div', 'lp-acts', '', ...kids),
      (S.soundKnob ??= ears.knob()),
    );
  }

  function buildResult({ partial = false, fled = false } = {}) {
    if (S.meta.kind === 'war') {
      return extractWarResult(S.f, S.meta, { partial });
    }
    return extractSandboxResult(S.f, S.meta, { fled: fled || partial });
  }

  function finishBattle({ partial = false, fled = false, immediate = false } = {}) {
    if (S.over || S.disposed || !S.f) return;
    S.over = true;
    S.paused = true;
    S.f.paused = true;
    S.mode = 'end';
    marks.classList.remove('live');
    keysEl.hidden = true;
    pauseEl.hidden = true;

    const res = buildResult({ partial, fled });
    const send = () => {
      if (S.resultSent) return;
      S.resultSent = true;
      const m = S.meta;
      dispose();
      opts.onDone(res, m);
    };
    if (immediate) { send(); return; }

    const isWar = S.meta.kind === 'war';
    const headline = partial
      ? (isWar ? 'Left the battle' : 'Broke off')
      : S.f.over?.won ? 'Victory' : 'Ship lost';
    const ownPct = Math.round(100 * Math.max(0, S.f.me.hull) / Math.max(1, S.f.me.full));
    const lostN = res.lost?.length || 0;
    const takenN = res.taken?.length || 0;
    const dmgN = Object.keys(res.hurt || {}).length;

    const line1 = partial
      ? `${Math.round(S.f.t)} seconds fought · ${ownPct}% hull remaining.`
      : S.f.over?.won
        ? `${Math.round(S.f.t)} seconds · ${ownPct}% hull remaining · ${S.tally.perfect} perfect hit${S.tally.perfect === 1 ? '' : 's'}, ${S.tally.dodges} perfect dodge${S.tally.dodges === 1 ? '' : 's'}.`
        : `${Math.round(S.f.t)} seconds · ${S.f.me.name} lost.`;
    const line2 = isWar
      ? (partial
          ? `${lostN} ship${lostN === 1 ? '' : 's'} destroyed and ${takenN} disabled so far; the remaining ships will settle the battle from this state.`
          : `${lostN} ship${lostN === 1 ? '' : 's'} destroyed, ${takenN} disabled for capture, ${dmgN} damaged.`)
      : (fled
          ? 'Your ship withdrew from the engagement.'
          : `${lostN} ship${lostN === 1 ? '' : 's'} destroyed, ${takenN} disabled.`);

    const doneBtn = el('button', 'lp-btn main', opts.returnLabel || (isWar ? 'Return to map' : 'Continue'));
    doneBtn.type = 'button';
    doneBtn.dataset.lpAct = 'done';
    doneBtn.onclick = send;

    endEl.replaceChildren(
      el('h1', '', headline),
      el('p', '', line1),
      el('p', 'lp-dim', line2),
      el('div', 'lp-acts', '', doneBtn),
    );
    endEl.hidden = false;
    doneBtn.focus({ preventScroll: true });
  }

  // ---- Main rAF loop
  function loop(now) {
    if (S.disposed) return;
    S.rafId = requestAnimationFrame(loop);
    ears.step(S);
    const { f, stage, hud } = S;
    if (!f || !stage || document.hidden) return;
    if (!S.paused && !S.over) until(now);
    if (S.tabLater && !f.frozen && !S.paused) { S.tabLater = false; fixes(); }
    passing();

    const ms = S.drawn ? Math.max(0, now - S.drawn) : 0;
    const dt = Math.min(0.1, ms / 1000);
    S.drawn = now;
    if (ms > 2 && ms < 60) S.beat = S.beat * 0.95 + 0.05 * ms / 1000;
    if (S.take && !S.paused) taking(dt);
    if (!S.paused && (f.t >= KEYS_SECS || f.over) && !keysEl.hidden) keysOf();

    stage.frame(f, dt, now);

    const r = Math.min(2, devicePixelRatio || 1);
    const W = innerWidth;
    const H = innerHeight;
    if (marks.width !== Math.round(W * r) || marks.height !== Math.round(H * r)) {
      marks.width = Math.round(W * r);
      marks.height = Math.round(H * r);
    }
    ctx2d.setTransform(r, 0, 0, r, 0, 0);
    ctx2d.clearRect(0, 0, W, H);

    keysEl.style.visibility = hud.alerts?.now && !S.paused ? 'hidden' : '';
    hud.draw(ctx2d, f, {
      W, H,
      see: (p) => stage.see(p),
      px: (m, p) => stage.px(m, p),
      cur: S.over ? null : S.cur,
      ghost: hand.ghost,
      menu: null,
      work: null,
      dt,
      still,
      hint: null,
      hull: stage.outline(),
      plain: stage.zoom > 0.3 || !!S.take?.great,
    });
    stage.ghosts(hud.behind || 0, dt);
    if (S.take) aiming(dt);

    const p = f.pass;
    const near = f.line.length && p.mid - f.u < 0.02 && p.mid - f.u > -0.1;
    const tickKey = `${p.u0} ${p.at4 ?? ''}`;
    if (near && S.ticked !== tickKey) { S.ticked = tickKey; ears.tick(p.all); }

    if (f.over && !S.over && (f.t > f.over.t + 5 + waits(f) || (!S.take && !f.painting && stage.gone(f) > waits(f)))) {
      finishBattle({ partial: false });
    }
    if (S.held && !S.paused && now - S.held > 300) { S.held = null; press('burn'); }
    if (S.wAt && !S.paused && now - S.wAt > 220) { S.wAt = null; if (f.wings) f.steers('push'); }
  }

  // ---- Input bindings (strictly scoped via AbortController)
  const clockOf = (e) => (e.timeStamp > 0 && Math.abs(e.timeStamp - performance.now()) < 500 ? e.timeStamp : performance.now());
  const onMove = (e) => { hand.move(e, innerWidth, innerHeight); S.cur = hand.at; };
  const loose = () => { S.right = false; S.weave = false; };

  addEventListener('mousemove', onMove, { capture: true, signal: sig });
  marks.addEventListener('mousemove', (e) => {
    if (S.right && !(e.buttons & 2)) loose();
    if (S.shift && !e.shiftKey) { S.shift = false; if (!S.right) S.weave = false; }
  }, { signal: sig });
  root.addEventListener('contextmenu', (e) => e.preventDefault(), { signal: sig });
  marks.addEventListener('mousedown', (e) => {
    onMove(e);
    ears.wake();
    if (S.paused) { setPaused(false); return; }
    if (!S.f || S.over) return;
    if (S.f.frozen) {
      if (e.button === 0) tapped(clockOf(e));
      if (e.button === 2) S.right = true;
      return;
    }
    if (e.button === 0) press('fire', clockOf(e));
    if (e.button === 2) { S.right = true; press('dodge', clockOf(e)); }
  }, { signal: sig });
  addEventListener('mouseup', (e) => { if (e.button === 2) loose(); }, { signal: sig });
  marks.addEventListener('wheel', (e) => e.preventDefault(), { passive: false, signal: sig });

  const KEY_FACE = { KeyA: 'port', ArrowLeft: 'port', KeyD: 'star', ArrowRight: 'star', KeyW: 'bow', ArrowUp: 'bow' };
  addEventListener('keydown', (e) => {
    if (S.disposed) return;
    if (S.mode === 'brief') {
      const m = /^(Digit|Numpad)([1-4])$/.exec(e.code);
      if (m && !e.repeat) { e.preventDefault(); S.pickKey?.(Number(m[2]) - 1); return; }
      if (e.code === 'Escape' && opts.onCancel) { e.preventDefault(); dispose(); opts.onCancel(); return; }
      if (e.code === 'Enter' && !e.repeat && !e.target?.closest?.('button')) { e.preventDefault(); void startBattle(); return; }
      return;
    }
    if (S.mode === 'end') {
      if (e.code === 'Enter' && !e.repeat) { e.preventDefault(); endEl.querySelector('[data-lp-act="done"]')?.click(); }
      return;
    }
    if (!S.f || S.over) return;
    const isPauseKey = e.code === 'Escape' || e.code === 'KeyP';
    if (e.code === 'Tab' && !S.paused && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault(); ears.wake(); if (!e.repeat) fixes(); return;
    }
    const bankN = e.altKey && !e.ctrlKey && !e.metaKey && !e.repeat && !S.paused && /^(Digit|Numpad)([1-8])$/.exec(e.code);
    if (bankN && S.f.me?.real) { e.preventDefault(); S.f.toggleChoice(+bankN[2] - 1); return; }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    ears.wake();
    if (isPauseKey) { e.preventDefault(); setPaused(!S.paused); return; }
    if (S.paused) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (S.f.frozen) { if (S.f.painting?.great) tapped(clockOf(e)); else S.space = true; }
      else press('great', clockOf(e));
      return;
    }
    const num = /^(Digit|Numpad)([1-4])$/.exec(e.code);
    if (num && S.f.few) {
      const m = STRONG[Number(num[2]) - 1];
      if (m && !S.f.frozen) { e.preventDefault(); until(clockOf(e)); S.f.few.fires(m.id); news(); }
      return;
    }
    if (e.code === 'KeyR' && S.f.few) {
      const mId = S.f.few.asks || STRONG.find((m) => S.f.tubes.left[m.id] > 0)?.id;
      if (mId && !S.f.frozen) { e.preventDefault(); until(clockOf(e)); S.f.few.fires(mId); news(); }
      return;
    }
    if (e.code === 'KeyC' && !S.f.frozen) { press('chaff', clockOf(e)); return; }
    if (e.code === 'KeyF' || e.code === 'KeyV') { until(performance.now()); S.f.toggleSpread(); return; }
    if (e.key === 'Shift') { S.shift = true; if (!S.f.frozen) press('dodge', clockOf(e)); return; }
    if (e.code === 'KeyX') { S.held = performance.now(); return; }
    if (S.f.frozen) return;
    if (S.f.wings && (e.code === 'KeyS' || e.code === 'ArrowDown')) {
      e.preventDefault(); until(performance.now()); S.steer = e.code; S.f.steers('away'); return;
    }
    if (e.code === 'KeyW' || e.code === 'ArrowUp') { S.steer = e.code; S.wAt = performance.now(); }
    if (KEY_FACE[e.code]) { e.preventDefault(); press(KEY_FACE[e.code], clockOf(e)); }
  }, { signal: sig });

  addEventListener('keyup', (e) => {
    if (e.code === S.steer) { S.steer = S.wAt = null; if (S.f && !S.paused) { until(performance.now()); S.f.steers(null); } }
    if (e.key === 'Shift') { S.shift = false; if (!S.right) S.weave = false; }
    if (e.code === 'KeyX') S.held = null;
  }, { signal: sig });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && S.mode === 'live') setPaused(true);
  }, { signal: sig });

  function silenceEars() {
    try {
      for (const v of [...(ears.voices || [])]) ears.end?.(v, 0.04);
      if (ears.music) { try { ears.end?.(ears.music, 0.08); } catch { /* ignore */ } ears.music = null; }
      ears.want = null;
      ears.mood = null;
      ears.playing = false;
      ears.coming = false;
      ears.turns = (ears.turns || 0) + 1;
      ears.c?.suspend?.()?.catch?.(() => 0);
    } catch { /* ignore */ }
  }

  function dispose() {
    if (S.disposed) return;
    S.disposed = true;
    S.mode = 'disposed';
    if (S.rafId) cancelAnimationFrame(S.rafId);
    ac.abort();
    if (S.soundKnob && Array.isArray(ears.knobs)) {
      ears.knobs = ears.knobs.filter((q) => q.b?.closest?.('.row.sound') !== S.soundKnob);
      S.soundKnob = null;
    }
    silenceEars();
    S.stage?.free();
    S.stage = null;
    S.f = null;
    root.remove();
    if (window.warPlay === api) delete window.warPlay;
  }

  const api = {
    get state() { return S; },
    get fight() { return S.f; },
    get meta() { return S.meta; },
    get mode() { return S.mode; },
    startBattle,
    setPaused,
    finishBattle,
    press,
    dispose,
    aimAt(k) {
      if (!S.f || !S.stage?.W || !S.f.s[k]) return null;
      const m = S.stage.see(S.f.mark(k));
      if (m.front) { S.cur = { x: m.x, y: m.y }; }
      return m;
    },
  };
  window.warPlay = api;

  try {
    S.rafId = requestAnimationFrame(loop);
    if (opts.skipBrief) void startBattle();
    else renderBrief();
  } catch (err) {
    dispose();
    throw err;
  }

  return api;
}
