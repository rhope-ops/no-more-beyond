// Playable opening mission page host embedded in game.html.
// Runs: faction pick -> Mercury gate (OpeningScene) -> live firefight on the settled ag/combat
// engine (Fight + LockStage + Hud + Ears, No Quarter, un-winnable XFT, crippled-not-killed) ->
// XFT fold -> brief unexplained Demi homeworld glimpse -> blackout -> wake beep & faction hail ->
// hands off cleanly to the living 3D new-game screens (new-game.html?faction=<id>&lock=1).
import { Fight, pointed } from './lock.js';
import { MARK, Hud } from './lock-hud.js';
import { FINER, LockStage, SKY, castOf } from './lock-stage.js';
import { WORLD } from './lock-near.js';
import { Ears } from './lock-ears.js';
import { Hand } from './lock-cursor.js';
import { STRONG } from './lock-few.js';
import {
  JOINT_FORCE,
  WAKE_AT_FACTION_PORT,
  OPENING_FACTIONS,
  OPENING_MUSIC,
  TIMING,
  OpeningMission,
  buildOpeningFightConfig,
} from './opening.js';
import { OpeningScene, playWakeBeep } from './opening-scene.js';

const STYLE_ID = 'opening-mission-style';
const CSS = `
.op-root{position:fixed;inset:0;z-index:30;background:#03050a;color:#eef0f1;font:400 calc(18*var(--op,1px))/1.35 "Saira Condensed","Barlow Semi Condensed",system-ui,sans-serif;overflow:hidden;--op:max(1px,min(.1111vh,.0625vw))}
.op-root *{box-sizing:border-box}
.op-root [hidden]{display:none!important}
.op-gl,.op-fight-gl,.op-marks{position:fixed;inset:0;width:100%;height:100%;display:block}
.op-marks{z-index:4;pointer-events:auto;touch-action:none}
.op-marks.live{cursor:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='33' height='33'%3E%3Cg fill='none' stroke-linecap='round'%3E%3Cpath d='M16.5 3v8M16.5 22v8M3 16.5h8M22 16.5h8' stroke='%23000' stroke-opacity='.65' stroke-width='4.5'/%3E%3Cpath d='M16.5 3v8M16.5 22v8M3 16.5h8M22 16.5h8' stroke='%23fff' stroke-width='2'/%3E%3C/g%3E%3C/svg%3E") 16 16,crosshair}
.op-fight-gl{z-index:3}
.op-gl{z-index:2}

/* Faction selection screen before the opening begins */
.op-fac{position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:min(5vh,calc(44*var(--op))) max(calc(28*var(--op)),6vw);background:radial-gradient(ellipse at 72% 28%,#18203244 0,#04070cf2 60%,#020408 100%);gap:calc(18*var(--op))}
.op-fac-inner{width:min(100%,calc(780*var(--op)));display:flex;flex-direction:column;gap:calc(16*var(--op))}
.op-fac h1{margin:0;font-size:calc(52*var(--op));font-weight:500;letter-spacing:.02em;line-height:1.02;color:#fff}
.op-fac-sub{margin:0;font-size:calc(19*var(--op));color:#aeb9c2}
.op-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:calc(10*var(--op))}
.op-grid button{appearance:none;border:1px solid #ffffff24;background:#0a1018cc;color:#dde5ea;padding:calc(12*var(--op)) calc(14*var(--op));text-align:left;cursor:pointer;font:500 calc(19*var(--op))/1.2 "Saira Condensed","Barlow Semi Condensed",sans-serif;transition:border-color .15s,background .15s}
.op-grid button:hover{border-color:#ffffff70;background:#121d2be6}
.op-grid button[aria-checked=true]{border-color:#70bcff;background:#112238e6;color:#fff}
.op-grid button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.op-acts{display:flex;flex-wrap:wrap;align-items:center;gap:calc(14*var(--op)) calc(22*var(--op));margin-top:calc(6*var(--op))}
.op-btn{appearance:none;border:0;border-bottom:2px solid #ffffff44;background:none;color:#eef0f1;padding:calc(8*var(--op)) calc(4*var(--op));font:500 calc(20*var(--op))/1.2 "Saira Condensed","Barlow Semi Condensed",sans-serif;cursor:pointer}
.op-btn:hover{color:#fff;background:#ffffff14}
.op-btn.main{background:#eef0f1;color:#080c12;border-bottom:0;padding:calc(10*var(--op)) calc(26*var(--op));font-size:calc(23*var(--op))}
.op-btn.main:hover{background:#fff;color:#080c12}
.op-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}

/* Subtle gate caption + skip */
.op-cap{position:fixed;left:calc(32*var(--op));bottom:calc(26*var(--op));z-index:8;margin:0;color:#dce4ea;font-size:calc(20*var(--op));text-shadow:0 0 10px #000,0 1px 3px #000;pointer-events:none}
.op-cap b{font-weight:500;color:#fff}
.op-skip{position:fixed;right:calc(24*var(--op));top:calc(20*var(--op));z-index:9;appearance:none;background:rgba(5,8,14,.55);border:1px solid #ffffff28;color:#c3ccd2;padding:calc(5*var(--op)) calc(12*var(--op));font:500 calc(15*var(--op))/1.2 "Saira Condensed","Barlow Semi Condensed",sans-serif;cursor:pointer}
.op-skip:hover{color:#fff;border-color:#ffffff70}

/* Single short fleet order strip during firefight (top-left, clear of ring and bottom notices) */
.op-fac-kicker{margin:0;font-size:calc(14*var(--op));letter-spacing:.14em;text-transform:uppercase;color:#8fa1b2}
.op-fac-desc{margin:0;min-height:1.4em;font-size:calc(18*var(--op));color:#c8d3dc}
.op-order{position:fixed;left:calc(24*var(--op));top:calc(20*var(--op));z-index:8;max-width:min(calc(540*var(--op)),68vw);padding:calc(8*var(--op)) calc(16*var(--op));background:rgba(5,8,14,.92);border:1px solid #ffffff1c;border-left:2px solid #70bcff;color:#eef0f1;font-size:calc(18*var(--op));line-height:1.28;text-shadow:0 0 6px #000;pointer-events:none;white-space:normal;text-align:left}
.op-order b{color:#9fd6ff;font-weight:500;margin-right:calc(8*var(--op));text-transform:uppercase;font-size:calc(15*var(--op));letter-spacing:.05em}
.op-order.warn{border-left-color:#ff6854}
.op-order.warn b{color:#ff8d7d}

/* Crippled power-down veil */
.op-veil{position:fixed;inset:0;z-index:7;pointer-events:none;background:#000;opacity:0;transition:opacity .7s ease}
.op-veil.on{opacity:.68}

/* Wake to a beep & rescuing faction hail */
.op-wake{position:fixed;inset:0;z-index:11;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:calc(32*var(--op));background:radial-gradient(ellipse at 50% 50%,#0a1220 0,#020408 72%);gap:calc(18*var(--op));text-align:center}
.op-sig{display:flex;align-items:center;gap:calc(6*var(--op));height:calc(24*var(--op))}
.op-sig i{display:block;width:calc(4*var(--op));height:calc(8*var(--op));background:#70bcff;animation:opPulse 1.1s ease-in-out infinite}
.op-sig i:nth-child(2){height:calc(18*var(--op));animation-delay:.12s}
.op-sig i:nth-child(3){height:calc(12*var(--op));animation-delay:.24s}
.op-sig i:nth-child(4){height:calc(22*var(--op));animation-delay:.36s}
.op-sig i:nth-child(5){height:calc(10*var(--op));animation-delay:.48s}
@keyframes opPulse{0%,100%{opacity:.28;transform:scaleY(.5)}50%{opacity:1;transform:scaleY(1)}}
.op-wake .op-from{margin:0;color:#9fd6ff;font-size:calc(17*var(--op));letter-spacing:.08em;text-transform:uppercase}
.op-wake .op-msg{margin:0;max-width:min(calc(620*var(--op)),86vw);color:#eef0f1;font-size:calc(28*var(--op));line-height:1.25;font-weight:400}
@media (max-width:700px){.op-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = CSS;
  document.head.append(s);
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

export function openOpening(container, {
  initialFaction = 'exu',
  hasSave = false,
  joint = JOINT_FORCE,
  wakeAtFactionPort = WAKE_AT_FACTION_PORT,
  onContinue = null,
  onDone,
} = {}) {
  ensureStyles();
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ac = new AbortController();
  const sig = ac.signal;

  const mission = new OpeningMission({ faction: initialFaction, joint, wakeAtFactionPort });
  const ears = new Ears();
  const hand = new Hand();

  const root = el('div', 'op-root');
  const veil = el('div', 'op-veil');
  veil.setAttribute('aria-hidden', 'true');
  const capEl = el('p', 'op-cap');
  capEl.hidden = true;
  const skipBtn = el('button', 'op-skip', 'Skip');
  skipBtn.type = 'button';
  skipBtn.hidden = true;
  const orderEl = el('div', 'op-order');
  orderEl.setAttribute('role', 'status');
  orderEl.hidden = true;

  const facEl = el('section', 'op-fac');
  const wakeEl = el('section', 'op-wake');
  wakeEl.hidden = true;

  let fightCanvas = null;
  let marks = null;
  let ctx2d = null;
  let cine = null;
  let stage = null;
  let fight = null;
  let hud = null;
  let cur = { x: innerWidth / 2, y: innerHeight / 2 };
  let right = false;
  let weave = false;
  let tapAt = null;
  let lastNow = 0;
  let rafId = 0;
  let totalT = 0;
  let lastPhase = '';
  let lastOrderId = '';
  let fightStarted = false;
  let fightStarting = false;
  let disposed = false;
  let doneSent = false;
  let fightSec = 0;
  let gateWait = 0;

  root.append(veil, capEl, skipBtn, orderEl, facEl, wakeEl);
  container.replaceChildren(root);

  function buildFactionUI() {
    const descEl = el('p', 'op-fac-desc', OPENING_FACTIONS.find((f) => f.id === mission.faction)?.summary || '');
    const grid = el('div', 'op-grid');
    grid.setAttribute('role', 'radiogroup');
    grid.setAttribute('aria-label', 'Choose faction');
    const btns = OPENING_FACTIONS.map((f) => {
      const b = el('button', '', f.name);
      b.type = 'button';
      b.dataset.faction = f.id;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(f.id === mission.faction));
      b.onclick = () => {
        mission.chooseFaction(f.id);
        for (const x of btns) x.setAttribute('aria-checked', String(x.dataset.faction === mission.faction));
        descEl.textContent = f.summary || '';
      };
      grid.append(b);
      return b;
    });

    const launchBtn = el('button', 'op-btn main', 'Launch');
    launchBtn.type = 'button';
    launchBtn.dataset.opAct = 'launch';
    launchBtn.onclick = () => {
      ears.wake();
      mission.begin();
      syncPhase();
    };
    const acts = [launchBtn];
    if (hasSave && onContinue) {
      const contBtn = el('button', 'op-btn', 'Continue');
      contBtn.type = 'button';
      contBtn.dataset.opAct = 'continue';
      contBtn.onclick = () => {
        dispose();
        onContinue();
      };
      acts.push(contBtn);
    }

    facEl.replaceChildren(
      el('div', 'op-fac-inner', '',
        el('p', 'op-fac-kicker', 'Westerlund · Expeditionary Force'),
        el('h1', '', 'No More Beyond'),
        el('p', 'op-fac-sub', 'Choose your rescuing faction before launch.'),
        grid,
        descEl,
        el('div', 'op-acts', '', ...acts),
      ),
    );
    launchBtn.focus({ preventScroll: true });
  }

  function buildWakeUI() {
    const h = mission.rescueHail;
    const sigBars = el('div', 'op-sig', '', el('i'), el('i'), el('i'), el('i'), el('i'));
    sigBars.setAttribute('aria-hidden', 'true');
    const btn = el('button', 'op-btn main', 'Respond');
    btn.type = 'button';
    btn.dataset.opAct = 'respond';
    btn.onclick = finishHandoff;
    wakeEl.replaceChildren(
      sigBars,
      el('p', 'op-from', `${h.factionName} · ${h.sender}`),
      el('p', 'op-msg', h.text),
      el('div', 'op-acts', '', btn),
    );
    btn.focus({ preventScroll: true });
  }

  function ensureCine() {
    if (!cine && !disposed) {
      cine = new OpeningScene(root);
    }
    return cine;
  }

  function disposeCine() {
    if (cine) { cine.dispose(); cine = null; }
  }

  function tearDownFight() {
    if (stage) { stage.free(); stage = null; }
    fight = null;
    hud = null;
    if (fightCanvas) { fightCanvas.remove(); fightCanvas = null; }
    if (marks) { marks.remove(); marks = null; ctx2d = null; }
    try {
      for (const v of [...(ears.voices || [])]) ears.end?.(v, 0.05);
      ears.want = null;
      ears.mood = null;
      ears.playing = false;
      ears.coming = false;
    } catch { /* ignore */ }
  }

  async function startFight() {
    if (fightStarting || fightStarted || disposed) return;
    fightStarting = true;
    fightSec = 0;

    let myFightCanvas = null;
    let myMarks = null;
    try {
      const { config } = buildOpeningFightConfig({ faction: mission.faction, joint: mission.joint });
      const f = new Fight(config);
      ears.needs(f);

      disposeCine();
      myFightCanvas = fightCanvas = el('canvas', 'op-fight-gl');
      fightCanvas.setAttribute('role', 'img');
      fightCanvas.setAttribute('aria-label', 'Opening engagement');
      myMarks = marks = el('canvas', 'op-marks');
      marks.classList.add('live');
      marks.setAttribute('aria-hidden', 'true');
      ctx2d = marks.getContext('2d');
      root.append(fightCanvas, marks);

      marks.addEventListener('contextmenu', (e) => e.preventDefault(), { signal: sig });
      marks.addEventListener('mousedown', (e) => {
        if (!fight || mission.phase !== 'fight') return;
        hand.move(e, innerWidth, innerHeight);
        cur = hand.at;
        ears.wake();
        if (e.button === 0) fight.fire(0.016);
        if (e.button === 2) {
          right = true;
          weave = true;
          const now = performance.now();
          if (now - (tapAt ?? -1e9) < 280) { tapAt = null; fight.burn(); }
          else { fight.dodge(); tapAt = now; }
        }
      }, { signal: sig });

      const soft = isSoftwareGL();
      const s = await LockStage.open(fightCanvas, {
        b: { s: f.s },
        cast: castOf(f),
        small: false,
        soft,
        look: { sky: soft ? SKY : FINER, world: WORLD },
        say: () => {},
        closed: () => disposed || !['arrive', 'fight', 'crippled'].includes(mission.phase),
      });
      if (!s || disposed) {
        s?.free();
        myFightCanvas?.remove();
        myMarks?.remove();
        if (fightCanvas === myFightCanvas) fightCanvas = null;
        if (marks === myMarks) { marks = null; ctx2d = null; }
        if (!disposed && (mission.phase === 'arrive' || mission.phase === 'fight')) {
          mission.setPhase('crippled');
          syncPhase();
        }
        return;
      }
      stage = s;
      stage.start(f);
      if (soft) {
        stage.warming = 0;
        stage.was = performance.now();
        stage.draw();
        stage.warming = null;
        stage.jump = true;
      } else {
        await stage.warm(() => {});
      }
      if (disposed || stage !== s || mission.phase !== 'fight') {
        if (stage === s) { s.free(); stage = null; }
        myFightCanvas?.remove();
        myMarks?.remove();
        if (fightCanvas === myFightCanvas) fightCanvas = null;
        if (marks === myMarks) { marks = null; ctx2d = null; }
        return;
      }

      hand.starts(innerWidth / 2, innerHeight / 2);
      cur = hand.at;
      hud = new Hud();
      fight = f;
      fightStarted = true;
      lastNow = performance.now();
    } catch (e) {
      console.error('opening fight failed to open:', e);
      myFightCanvas?.remove();
      myMarks?.remove();
      if (fightCanvas === myFightCanvas) fightCanvas = null;
      if (marks === myMarks) { marks = null; ctx2d = null; }
      if (!disposed && (mission.phase === 'arrive' || mission.phase === 'fight')) {
        mission.setPhase('crippled');
        syncPhase();
      }
    } finally {
      fightStarting = false;
    }
  }

  function onTarget() {
    if (!fight || !stage?.W) return null;
    const list = [];
    for (const s of fight.foes) {
      const m = stage.see(fight.mark(s.k));
      if (!m.front) continue;
      const err = Math.hypot(m.x - cur.x, m.y - cur.y) / (MARK * innerHeight / 810 * fight.me.x.mark);
      list.push({ k: s.k, err });
    }
    return pointed(list, fight.cur);
  }

  function syncPhase() {
    const p = mission.phase;
    if (p === lastPhase) return;
    lastPhase = p;
    root.dataset.phase = p;

    facEl.hidden = p !== 'faction';
    wakeEl.hidden = p !== 'wake';
    veil.classList.toggle('on', p === 'crippled');
    skipBtn.hidden = !(p === 'gate' || p === 'arrive' || p === 'fight');
    orderEl.hidden = p !== 'fight';

    if (p === 'faction') {
      capEl.hidden = true;
      tearDownFight();
    } else if (p === 'gate') {
      gateWait = 0;
      capEl.hidden = false;
      capEl.replaceChildren(el('b', '', 'Mercury Gate'), document.createTextNode(' — Joint expeditionary force'));
      ensureCine().setMode('gate');
    } else if (p === 'arrive') {
      capEl.hidden = false;
      capEl.replaceChildren(el('b', '', 'Fold exit'), document.createTextNode(' — Late arrival. Contact ahead.'));
      ensureCine().setMode('arrive');
    } else if (p === 'fight') {
      capEl.hidden = true;
      disposeCine();
      if (!fightStarted && !fightStarting) void startFight();
      lastOrderId = '';
      renderOrder();
    } else if (p === 'crippled') {
      capEl.hidden = true;
      orderEl.hidden = true;
      if (fight && !fight.over) fight.crippleNow('crippled');
    } else if (p === 'fold') {
      capEl.hidden = true;
      orderEl.hidden = true;
      veil.classList.remove('on');
      tearDownFight();
      ensureCine().setMode('fold');
    } else if (p === 'glimpse') {
      // STRICTLY NO text, NO label, NO explanation during the Demi homeworld glimpse!
      capEl.hidden = true;
      orderEl.hidden = true;
      ensureCine().setMode('glimpse');
    } else if (p === 'blackout') {
      capEl.hidden = true;
      orderEl.hidden = true;
      ensureCine().setMode('blackout');
    } else if (p === 'wake') {
      capEl.hidden = true;
      orderEl.hidden = true;
      disposeCine();
      playWakeBeep();
      buildWakeUI();
    } else if (p === 'handoff') {
      finishHandoff();
    }
  }

  function renderOrder() {
    const o = mission.currentOrder;
    if (!o || o.id === lastOrderId) return;
    lastOrderId = o.id;
    orderEl.classList.toggle('warn', o.id === 'dodge' || o.id === 'burn' || o.id === 'hold');
    orderEl.replaceChildren(
      el('b', '', o.who),
      document.createTextNode(o.text),
    );
  }

  function finishHandoff() {
    if (doneSent || disposed) return;
    doneSent = true;
    mission.handoff();
    const snap = mission.snapshot();
    dispose();
    onDone?.(snap);
  }

  skipBtn.onclick = () => {
    if (mission.phase === 'gate' || mission.phase === 'arrive') mission.setPhase('fight');
    else if (mission.phase === 'fight') { if (fight && !fight.over) fight.crippleNow('crippled'); mission.setPhase('crippled'); }
    syncPhase();
  };

  addEventListener('mousemove', (e) => {
    hand.move(e, innerWidth, innerHeight);
    cur = hand.at;
  }, { capture: true, signal: sig });
  addEventListener('mouseup', (e) => { if (e.button === 2) { right = false; weave = false; } }, { signal: sig });
  addEventListener('keydown', (e) => {
    if (disposed) return;
    if (mission.phase === 'wake' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault(); finishHandoff(); return;
    }
    if (!fight || mission.phase !== 'fight' || e.repeat) return;
    ears.wake();
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') fight.face('port');
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') fight.face('star');
    else if (e.code === 'KeyW' || e.code === 'ArrowUp') fight.face('bow');
    else if (e.code === 'KeyX') fight.burn();
    else {
      const m = /^(Digit|Numpad)([1-4])$/.exec(e.code);
      if (m && fight.few && STRONG[Number(m[2]) - 1]) {
        fight.few.fires(STRONG[Number(m[2]) - 1].id);
      }
    }
  }, { signal: sig });

  function loop(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    const dt = lastNow ? Math.min(0.1, Math.max(0, (now - lastNow) / 1000)) : 1 / 60;
    lastNow = now;
    totalT += dt;

    if (mission.phase === 'gate' && cine && !cine.gateReady && gateWait < 4.0) {
      gateWait += dt;
      mission.step(0, { fightReady: fightStarted });
    } else {
      mission.step(dt, { fightReady: fightStarted });
    }
    syncPhase();

    if (cine && ['gate', 'arrive', 'fold', 'glimpse', 'blackout'].includes(mission.phase)) {
      cine.render(mission.phase, mission.phaseTime, totalT);
    }

    if ((mission.phase === 'fight' || mission.phase === 'crippled') && fight && stage && hud && marks && ctx2d) {
      ears.step({ f: fight, stage, lesson: false, over: !!fight.over, paused: false });
      if (mission.phase === 'fight') {
        fightSec += dt;
        const tgt = stage.W ? onTarget() : null;
        if (tgt && tgt.err < 1.2) mission.recordControl('aim');
        fight.step(dt, { on: tgt, weave });
        for (const ev of fight.take()) {
          hud.hear(ev);
          stage.hear(ev);
          ears.hear(ev);
          mission.onFightEvent(ev);
        }
        renderOrder();
        if (fightSec >= TIMING.maxFightSec && !fight.over) fight.crippleNow('crippled');
        if (fight.over?.crippled && mission.phase === 'fight') mission.setPhase('crippled');
      }
      stage.frame(fight, dt, now);

      const r = Math.min(2, devicePixelRatio || 1);
      const W = innerWidth;
      const H = innerHeight;
      if (marks.width !== Math.round(W * r) || marks.height !== Math.round(H * r)) {
        marks.width = Math.round(W * r);
        marks.height = Math.round(H * r);
      }
      ctx2d.setTransform(r, 0, 0, r, 0, 0);
      ctx2d.clearRect(0, 0, W, H);
      hud.draw(ctx2d, fight, {
        W, H,
        see: (p) => stage.see(p),
        px: (m, p) => stage.px(m, p),
        cur: mission.phase === 'fight' ? cur : null,
        ghost: hand.ghost,
        menu: null,
        work: null,
        dt,
        still,
        hint: null,
        hull: stage.outline(),
        plain: false,
      });
      stage.ghosts(hud.behind || 0, dt);
      syncPhase();
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);
    ac.abort();
    tearDownFight();
    disposeCine();
    try {
      ears.bufs?.clear?.();
      ears.wait?.clear?.();
      ears.lost?.clear?.();
      ears.c?.close?.()?.catch?.(() => {});
      ears.c = null;
    } catch { /* ignore */ }
    root.remove();
    if (window.openingMission === api) delete window.openingMission;
  }

  const api = {
    mission,
    get fight() { return fight; },
    get state() {
      return {
        ...mission.snapshot(),
        musicRequested: OPENING_MUSIC,
        fightLive: !!fightStarted,
        hasStage: !!stage,
        playerHull: fight ? Math.round(fight.me.hull) : null,
        playerFull: fight ? Math.round(fight.me.full) : null,
        xftHull: fight?.s?.[1] ? Math.round(fight.s[1].hull) : null,
        xftFull: fight?.s?.[1] ? Math.round(fight.s[1].full) : null,
        xftGone: fight?.s?.[1] ? !!fight.s[1].gone : false,
        matesAlive: fight ? fight.mates.length : null,
        glimpseTextVisible: mission.phase === 'glimpse' ? (!capEl.hidden || !orderEl.hidden || !facEl.hidden || !wakeEl.hidden || !skipBtn.hidden) : false,
      };
    },
    chooseFaction(id) {
      const ok = mission.chooseFaction(id);
      if (ok) {
        for (const b of facEl.querySelectorAll('button[data-faction]')) {
          b.setAttribute('aria-checked', String(b.dataset.faction === mission.faction));
        }
      }
      return ok;
    },
    begin() {
      ears.wake();
      const ok = mission.begin();
      syncPhase();
      return ok;
    },
    setPhase(p) {
      const ok = mission.setPhase(p);
      syncPhase();
      return ok;
    },
    cripple() {
      if (fight && !fight.over) fight.crippleNow('crippled');
      mission.setPhase('crippled');
      syncPhase();
    },
    respond: finishHandoff,
    dispose,
  };
  window.openingMission = api;

  buildFactionUI();
  syncPhase();
  rafId = requestAnimationFrame(loop);
  return api;
}
