// M2.5 M4 (Wave A5.3d) DOM / camera / audio glue for the M2.5 UX layer.
// Owns: glass HUD + Theater Mode (R80), Threat Ticker, Corner PiP mini-globe (R92), Field Codex drawer (R86),
// Probe-Eye Chase Cam (R72), planetary time-lapse + phylogeny in Introspection (R72/R91), Mission Chronicle (R84),
// replay export / isolated playback bar (R87), R62-HW tier selector, spatial acoustics feed (R73), birth focus (E55).
// All game logic lives in the pure src/ux/ modules; this file only reads state and writes DOM.
// Nothing here runs unless GAME.m25x.ux && engine.m25.enabled (flag-off DOM and behavior are unchanged).
import { GAME } from './catalog.js';
import { HW_TIERS } from './hw_probe.js';
import { isM25On } from './sim/m25.js';
import { formatMutatorSeed } from './sim/m25_engines.js';
import * as TL from './ux/timelapse.js';
import * as CC from './ux/chase_cam.js';
import * as HS from './ux/hud_state.js';
import * as CH from './ux/chronicle.js';
import * as CX from './ux/codex.js';
import * as RP from './ux/replay.js';
import * as HT from './ux/hw_tier_pref.js';
import * as AC from './ux/acoustics.js';
import * as SJ from './ux/surface_juice.js';
import { buildIntroTelemetryLines } from './ux/intro_telemetry.js';
import { buildThinkingOverlayLines } from './sim/m4.js';

const LAT_K = (Math.PI * 0.44) / 0.85; // renderer world-y -> latitude scale

function el(tag, attrs = {}, html = '') {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  if (html) n.innerHTML = html;
  return n;
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function m25UxActive(engine) {
  return Boolean(GAME.m25x && GAME.m25x.ux && engine && engine.m25 && engine.m25.enabled);
}

// opts: { renderer, audio, getEngine, makeEngine(seed, cfg, mutators), openDialog, closeDialog,
//         isBlockingModalOpen(), modalWorld, modalIntro, modalEnd, storage }
export function createM25Hud(opts) {
  const { renderer, audio, getEngine, makeEngine, openDialog, closeDialog, isBlockingModalOpen } = opts;
  const storage = opts.storage || null;
  const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  const st = {
    active: false,
    built: false,
    boundEngine: null,
    freshEngine: null,
    theater: HS.createTheater(),
    chaseCam: CC.createChaseCam(),
    timeLapse: TL.createHistoryRing(),
    missionChronicle: CH.createChronicle(),
    codex: CX.createCodexTracker(),
    codexOpen: false,
    acoustic: AC.createAcousticTracker(),
    birth: HS.createBirthFocus(),
    prevAvAlive: 0,
    capture: null,
    player: null,
    replayEnd: 0,
    pipPref: 'auto',
    tierChoice: HT.loadTierChoice(storage),
    slowAccum: 0,
    pipAccum: 0,
    toastUntil: 0,
    tlStart: 0,
    threatTicker: [],
    threatKey: '',
    dom: {}
  };

  const reducedMotion = () => Boolean(mq && mq.matches);

  function activeTier() {
    return HT.resolveActiveTier(renderer.hwProfile || 'Mid', st.tierChoice);
  }
  renderer.m25ux.activeTier = activeTier();

  // ------------------------------------------------------------ DOM build (first activation only)
  function build() {
    if (st.built) return;
    st.built = true;
    const d = st.dom;
    d.ticker = el('div', { id: 'm25Ticker', class: 'm25-ticker', role: 'status', 'aria-label': 'THREAT TICKER' });
    d.alertDot = el('div', { id: 'm25AlertDot', class: 'm25-alert-dot', 'aria-hidden': 'true', hidden: true });
    d.pip = el('canvas', { id: 'pipCanvas', class: 'm25-pip', width: GAME.m25Ux.pip.sizePx * 2, height: GAME.m25Ux.pip.sizePx * 2, 'aria-label': 'MINI-GLOBE', role: 'img' });
    d.codexBtn = el('button', { type: 'button', id: 'btnCodex', class: 'm25-codex-btn', 'aria-expanded': 'false', 'aria-controls': 'm25Codex', title: 'FIELD CODEX (K)' },
      '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="2" y="1.5" width="10" height="11" stroke="currentColor"/><path d="M4.5 4.5H9.5M4.5 7H9.5M4.5 9.5H7.5" stroke="currentColor"/></svg><span class="m25-badge" hidden></span>');
    d.codex = el('aside', { id: 'm25Codex', class: 'm25-codex', 'aria-label': 'FIELD CODEX', hidden: true });
    d.toast = el('div', { id: 'm25Toast', class: 'm25-toast', role: 'status', 'aria-live': 'polite', hidden: true });
    d.replayBar = el('div', { id: 'm25ReplayBar', class: 'm25-replay-bar', role: 'group', 'aria-label': 'REPLAY CONTROLS', hidden: true });
    d.replayBar.innerHTML = '<span class="m25-replay-label">REPLAY</span>'
      + GAME.m25Ux.replay.speeds.map((s) => `<button type="button" class="m25-chip" data-replay-speed="${s}" aria-pressed="${s === 1}">${s}×</button>`).join('')
      + '<button type="button" class="m25-chip" data-replay-act="pause">PAUSE</button>'
      + '<button type="button" class="m25-chip" data-replay-act="exit">EXIT REPLAY</button>'
      + '<span class="m25-replay-time num" id="m25ReplayTime">0 S</span>';
    d.thinkingOverlay = el('div', { id: 'm4ThinkingOverlay', class: 'm4-thinking-overlay', role: 'status', 'aria-label': 'HIVEMIND THINKING OVERLAY', hidden: true });
    for (const n of [d.ticker, d.alertDot, d.pip, d.codexBtn, d.codex, d.toast, d.replayBar, d.thinkingOverlay]) document.body.appendChild(n);

    d.codexBtn.addEventListener('click', () => toggleCodex());
    d.pip.addEventListener('click', (e) => {
      const r = d.pip.getBoundingClientRect();
      const cx = r.width / 2;
      const cy = r.height / 2;
      const rad = r.width / 2 - 3;
      const nx = (e.clientX - r.left - cx) / rad;
      const ny = -(e.clientY - r.top - cy) / rad;
      if (nx * nx + ny * ny > 1) return;
      const lat = Math.asin(Math.max(-1, Math.min(1, ny)));
      const lon = Math.asin(Math.max(-1, Math.min(1, nx / Math.max(0.05, Math.cos(lat)))));
      const centerWx = (renderer.camLon || 0) / Math.PI;
      let wx = centerWx + lon / Math.PI;
      if (wx > 1) wx -= 2;
      if (wx < -1) wx += 2;
      renderer.panToWorld(wx, lat / LAT_K, null);
    });
    d.replayBar.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !st.player) return;
      if (b.hasAttribute('data-replay-speed')) {
        RP.setReplaySpeed(st.player, Number(b.getAttribute('data-replay-speed')));
        d.replayBar.querySelectorAll('[data-replay-speed]').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.getAttribute('data-replay-speed')) === st.player.speed)));
      } else if (b.getAttribute('data-replay-act') === 'pause') {
        st.player.paused = !st.player.paused;
        b.textContent = st.player.paused ? 'PLAY' : 'PAUSE';
      } else if (b.getAttribute('data-replay-act') === 'exit') {
        exitReplay();
      }
    });
    buildSettings();
  }

  // R62-HW selector + R87 replay export / load, inside the World Parameters sheet.
  function buildSettings() {
    const world = opts.modalWorld;
    const sheet = world && world.querySelector('.spatial-sheet');
    if (!sheet) return;
    const d = st.dom;
    const sec = el('div', { class: 'm25-settings', id: 'm25Settings' });
    const mutDefs = [
      { id: 'TIDAL', label: 'Tidal Lock' },
      { id: 'ARCH', label: 'Archipelago' },
      { id: 'BOMB', label: 'Bombardment' },
      { id: 'PANTHEON', label: 'Pantheon' },
      { id: 'SANDBOX', label: 'Sandbox' }
    ];
    const mutHtml = mutDefs.map(m => `<label class="m25-mut-chip" style="display:inline-flex;align-items:center;gap:4px;font-size:11px;margin-right:8px;cursor:pointer;"><input type="checkbox" id="cfgMut_${m.id}" data-mutator="${m.id}" /><span>${m.label}</span></label>`).join('');
    sec.innerHTML = '<div id="m25Mutators" style="margin-bottom:8px;"><span style="display:block;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:var(--mist-quiet);margin-bottom:4px;">WORLD MUTATORS</span>'
      + `<div style="display:flex;flex-wrap:wrap;gap:4px;">${mutHtml}</div>`
      + '<p class="m25-note" id="mutatorSeedPreview"></p></div>'
      + '<label class="field-lbl"><span>PROBE TIER</span><select id="cfgHwTier" class="field-select"></select></label>'
      + '<p class="m25-note" id="hwTierNote"></p>'
      + '<div class="m25-replay-row"><button type="button" class="btn-ghost" id="btnReplayExport">EXPORT REPLAY</button>'
      + '<label class="btn-ghost m25-file-btn">LOAD REPLAY<input type="file" id="replayFile" accept=".json,application/json" hidden></label></div>'
      + '<p class="m25-note" id="replayNotice" role="status" aria-live="polite"></p>';
    const foot = sheet.querySelector('.intro-foot');
    sheet.insertBefore(sec, foot || null);
    d.settings = sec;
    d.mutPreview = sec.querySelector('#mutatorSeedPreview');
    const syncMutPreview = () => {
      if (!d.mutPreview) return;
      const checked = Array.from(sec.querySelectorAll('input[data-mutator]:checked')).map(cb => cb.getAttribute('data-mutator'));
      const rawSeedEl = document.getElementById('cfgSeed');
      const rawStr = rawSeedEl ? String(rawSeedEl.value || '').trim() : '';
      const numMatch = rawStr.match(/\d+/);
      const baseNum = numMatch ? (Number(numMatch[0]) >>> 0) : 20261209;
      d.mutPreview.textContent = checked.length ? `SEED CODE: ${formatMutatorSeed(baseNum, checked)}` : '';
    };
    sec.querySelectorAll('input[data-mutator]').forEach(cb => cb.addEventListener('change', syncMutPreview));
    const cfgSeedEl = document.getElementById('cfgSeed');
    if (cfgSeedEl) cfgSeedEl.addEventListener('input', syncMutPreview);
    d.tierSel = sec.querySelector('#cfgHwTier');
    d.tierNote = sec.querySelector('#hwTierNote');
    d.replayNotice = sec.querySelector('#replayNotice');
    for (const o of HT.tierOptions()) d.tierSel.appendChild(el('option', { value: o.value, text: o.label }));
    d.tierSel.value = st.tierChoice;
    d.tierSel.addEventListener('change', () => {
      st.tierChoice = HT.saveTierChoice(storage, d.tierSel.value);
      renderer.m25ux.activeTier = activeTier();
      syncTierNote();
    });
    syncTierNote();
    sec.querySelector('#btnReplayExport').addEventListener('click', () => {
      if (!st.capture) {
        d.replayNotice.textContent = 'NO RECORDING. START A NEW WORLD TO RECORD A REPLAY.';
        return;
      }
      downloadText(`nmb-${st.capture.rec.seed}${RP.REPLAY_FILE_EXT}`, RP.exportReplayJson(st.capture));
      d.replayNotice.textContent = st.capture.full ? 'REPLAY EXPORTED. THE RECORDING IS FULL (25 KB).' : 'REPLAY EXPORTED.';
    });
    sec.querySelector('#replayFile').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      if (f.size > RP.REPLAY_BYTES_CAP) {
        d.replayNotice.textContent = RP.REPLAY_NOTICES.too_large;
        return;
      }
      f.text().then((txt) => startReplay(txt)).catch(() => { d.replayNotice.textContent = RP.REPLAY_NOTICES.parse_error; });
    });
  }

  function syncTierNote() {
    const d = st.dom;
    if (!d.tierNote) return;
    const a = activeTier();
    const det = renderer.hwProfile && renderer.hwProfile.tier ? String(renderer.hwProfile.tier).toUpperCase() : 'MID';
    d.tierNote.textContent = `ACTIVE: ${a.tier.toUpperCase()} (${HW_TIERS[a.tier].toLocaleString('en-US')} PROBES). DETECTED: ${det}. THE TIER APPLIES TO THE NEXT NEW WORLD.`;
  }

  // ------------------------------------------------------------ public: config + recording
  function newWorldConfig(cfg) {
    if (!isM25On(cfg)) return cfg; // flag-off worlds keep their exact config
    const out = HT.applyTierToConfig(cfg, activeTier());
    if (reducedMotion()) out.reducedMotion = true;
    return out;
  }

  function onEngineBound(engine) {
    st.boundEngine = engine;
    st.timeLapse = TL.createHistoryRing();
    st.missionChronicle = CH.createChronicle();
    st.acoustic = AC.createAcousticTracker();
    st.birth = HS.createBirthFocus();
    st.prevAvAlive = engine && engine.m25 && engine.m25.coop ? engine.m25.coop.avAlive[0] : 0;
    st.chaseCam = CC.createChaseCam();
    st.threatTicker = [];
    st.threatKey = '';
    st.toastUntil = 0;
    if (st.dom.toast) st.dom.toast.hidden = true;
    if (st.dom.ticker) st.dom.ticker.innerHTML = '';
    // Record only a world that started fresh through bindEngine (resetWorld(true)); the replay rebuilds it from the seed.
    st.capture = m25UxActive(engine) && engine === st.freshEngine
      ? RP.createReplayCapture(engine, { hwTier: engine.config && engine.config.hwTier, maxProbes: engine.config && engine.config.maxProbes })
      : null;
  }

  function markFreshWorld(engine, resetIntro) {
    st.freshEngine = resetIntro ? engine : null;
  }

  const KIND = {
    ping: RP.RI.PING, clearPing: RP.RI.CLEAR_PING, directive: RP.RI.DIRECTIVE, speed: RP.RI.SPEED,
    risk: RP.RI.RISK, priority: RP.RI.PRIORITY, pick: RP.RI.PICK_CARD, confirm: RP.RI.CONFIRM_POOLS,
    reroll: RP.RI.REROLL, dormancy: RP.RI.DORMANCY, collapse: RP.RI.COLLAPSE, miracle: RP.RI.MIRACLE, skipIntro: RP.RI.SKIP_INTRO,
    focal: RP.RI.FOCAL, quorum: RP.RI.QUORUM, manifestAvatar: RP.RI.AVATAR, reabsorbAvatar: RP.RI.REABSORB,
    livingChain: RP.RI.CHAIN, whipSling: RP.RI.SLING, gambit: RP.RI.GAMBIT
  };
  const XY_KINDS = new Set(['clearPing', 'focal', 'quorum', 'manifestAvatar', 'livingChain']);

  // Call BEFORE the engine action so the tick matches the state the action saw.
  function recordInput(kind, a = 0, b = 0, c = 0) {
    const engine = getEngine();
    if (!st.capture || st.player || engine !== st.boundEngine || !m25UxActive(engine)) return false;
    const type = KIND[kind];
    if (!type) return false;
    if (kind === 'ping') {
      const q = RP.encodeXY(a, b);
      return RP.captureInput(st.capture, engine, type, q.a, (q.b << 2) | ((c | 0) & 3));
    }
    if (XY_KINDS.has(kind)) {
      const q = RP.encodeXY(a, b);
      return RP.captureInput(st.capture, engine, type, q.a, q.b);
    }
    if (kind === 'directive') return RP.captureInput(st.capture, engine, type, RP.directiveIndex(a), 0);
    if (kind === 'pick' || kind === 'reroll') return RP.captureInput(st.capture, engine, type, RP.poolIndex(a), b | 0);
    if (kind === 'collapse') return RP.captureInput(st.capture, engine, type, RP.collapseIndex(a), 0);
    if (kind === 'miracle') return RP.captureInput(st.capture, engine, type, RP.miracleIndex(a), 0);
    if (kind === 'gambit') {
      const gi = RP.gambitIndex(a);
      return gi >= 0 ? RP.captureInput(st.capture, engine, type, gi, 0) : false;
    }
    return RP.captureInput(st.capture, engine, type, a | 0, b | 0);
  }

  // ------------------------------------------------------------ replay (E88: never touches the live save)
  function startReplay(text) {
    const d = st.dom;
    const imp = RP.importReplay(text);
    if (!imp.ok) {
      if (d.replayNotice) d.replayNotice.textContent = imp.notice; // E87
      return false;
    }
    st.player = RP.createReplayPlayer(imp.data, makeEngine);
    st.replayEnd = RP.replayEndTick(imp.data);
    if (d.replayNotice) d.replayNotice.textContent = '';
    if (opts.modalWorld) closeDialog(opts.modalWorld);
    st.theater.on = true;
    renderer.theaterMode = true;
    renderer._camInit = false;
    const core = st.player.engine.bivouacs && st.player.engine.bivouacs[0];
    if (core) renderer.panToWorld(core.x, core.y, 0.14);
    d.replayBar.hidden = false;
    return true;
  }

  function exitReplay() {
    if (!st.player) return;
    st.player = null;
    st.dom.replayBar.hidden = true;
    CC.releaseChaseCam(st.chaseCam);
    st.chaseCam = CC.createChaseCam();
    st.theater.on = false;
    renderer.theaterMode = false;
    renderer._camInit = false;
    const live = getEngine();
    const core = live && live.bivouacs && live.bivouacs[0];
    if (core) renderer.panToWorld(core.x, core.y, 0.10);
  }

  function replayActive() {
    return Boolean(st.player);
  }

  // One rendered frame of isolated playback. The caller skips its own live step, prompts and save.
  function replayFrame(now, rawDt) {
    const pl = st.player;
    if (!pl) return;
    RP.advanceReplay(pl, st.replayEnd);
    applyChase(pl.engine, rawDt);
    syncTheater();
    renderer.draw(pl.engine, now / 1000);
    const tEl = document.getElementById('m25ReplayTime');
    if (tEl) tEl.textContent = `${Math.round(pl.engine.totalTime)} S${pl.done ? ' · END' : ''}`;
  }

  // ------------------------------------------------------------ theater, chase cam, codex
  function syncTheater() {
    const crit = st.threatTicker.some((c) => c.sev >= 3);
    const v = HS.theaterView(st.theater, isBlockingModalOpen(), crit);
    document.body.classList.toggle('theater-mode', v.chromeHidden);
    renderer.theaterMode = st.theater.on;
    const d = st.dom;
    if (d.alertDot) {
      d.alertDot.hidden = !v.alertDot;
      d.alertDot.classList.toggle('critical', v.alertCritical);
    }
    if (d.pip && st.active && !st.player) {
      d.pip.hidden = !SJ.pipVisible(renderer.zoom, v.pipHidden, st.pipPref);
    }
    return v;
  }

  function toggleTheater(force) {
    if (typeof force === 'boolean') {
      if (st.theater.on !== force) HS.toggleTheater(st.theater);
    } else {
      HS.toggleTheater(st.theater);
    }
    syncTheater();
  }

  function toggleChase() {
    const engine = st.player ? st.player.engine : getEngine();
    if (st.chaseCam.mode !== CC.CHASE_OFF) {
      CC.releaseChaseCam(st.chaseCam);
      return;
    }
    const pref = renderer.followedProbeIdx >= 0 ? renderer.followedProbeIdx : renderer.hoveredProbeIdx;
    const target = CC.pickChaseTarget(engine, pref);
    if (!target) return;
    st.chaseCam.reducedMotion = reducedMotion();
    CC.engageChaseCam(st.chaseCam, target, CC.resolveChaseTarget(engine, target, renderer.simInterp), { zoom: renderer.targetZoom, tilt: renderer.targetTilt });
  }

  function applyChase(engine, rawDt) {
    if (st.chaseCam.mode === CC.CHASE_OFF) return;
    const res = st.chaseCam.mode === CC.CHASE_TRACK ? CC.resolveChaseTarget(engine, st.chaseCam.target, renderer.simInterp) : null;
    const out = CC.stepChaseCam(st.chaseCam, rawDt, res);
    if (!out) return;
    renderer.panToWorld(out.x, out.y, out.zoom);
    renderer.targetTilt = out.tilt;
  }

  function toggleCodex(force) {
    const d = st.dom;
    st.codexOpen = typeof force === 'boolean' ? force : !st.codexOpen;
    d.codex.hidden = !st.codexOpen;
    d.codexBtn.setAttribute('aria-expanded', String(st.codexOpen));
    if (st.codexOpen) {
      d.codex.innerHTML = `<h2 class="m25-codex-head">FIELD CODEX</h2>${CX.buildCodexHtml(st.codex)}`;
      CX.markCodexSeen(st.codex);
    }
    syncBadge();
  }

  function syncBadge() {
    const b = st.dom.codexBtn && st.dom.codexBtn.querySelector('.m25-badge');
    if (!b) return;
    b.hidden = st.codex.badge <= 0;
    b.textContent = String(st.codex.badge);
  }

  function showToast(text, now) {
    const d = st.dom;
    if (!d.toast || !text) return;
    d.toast.textContent = text;
    d.toast.hidden = false;
    d.toast.classList.toggle('static', reducedMotion());
    st.toastUntil = now + 4000;
  }

  // ------------------------------------------------------------ ticker + PiP
  function renderTicker(chips) {
    const key = chips.map((c) => c.key).join('|');
    if (key === st.threatKey) return;
    st.threatKey = key;
    const d = st.dom;
    d.ticker.innerHTML = '';
    for (const c of chips) {
      const b = el('button', { type: 'button', class: `m25-chip m25-threat sev${c.sev}`, text: c.label });
      b.addEventListener('click', () => {
        const tgt = HS.tickerCameraTarget(c);
        if (!tgt) return;
        if (st.chaseCam.mode !== CC.CHASE_OFF) st.chaseCam = CC.createChaseCam();
        renderer.focusWorld(tgt.x, tgt.y, tgt.zoom, tgt.tilt);
        audio.playUiClick?.();
      });
      d.ticker.appendChild(b);
    }
  }

  function drawPip(engine, theaterHidden) {
    const d = st.dom;
    const show = SJ.pipVisible(renderer.zoom, theaterHidden, st.pipPref);
    d.pip.hidden = !show;
    if (!show) return;
    const ctx = d.pip.getContext('2d');
    if (!ctx) return;
    const W = d.pip.width;
    const R = W / 2 - 4;
    const C = W / 2;
    const centerWx = (renderer.camLon || 0) / Math.PI;
    ctx.clearRect(0, 0, W, W);
    ctx.fillStyle = 'rgba(8, 14, 24, 0.9)';
    ctx.beginPath();
    ctx.arc(C, C, R, 0, Math.PI * 2);
    ctx.fill();
    const packed = TL.packTerrTex(engine.m25.terrTex, st.timeLapse.scratch);
    for (const p of SJ.globeDots(packed, centerWx, C, C, R, 2)) {
      ctx.fillStyle = `rgba(${p.rgb[0]},${p.rgb[1]},${p.rgb[2]},${p.a.toFixed(2)})`;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    const coop = engine.m25.coop;
    if (coop && coop.lastBolideCell >= 0) {
      const b = CC.flowCellCenter(coop.lastBolideCell);
      const pr = SJ.projectGlobe(b.x, b.y, centerWx, C, C, R);
      if (pr.visible) {
        ctx.strokeStyle = '#ff8fa3';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    const camY = (renderer.camLat || 0) / LAT_K;
    const cam = SJ.projectGlobe(centerWx, camY, centerWx, C, C, R);
    ctx.strokeStyle = 'rgba(240, 238, 233, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cam.x - 5, cam.y - 5, 10, 10);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.6)';
    ctx.beginPath();
    ctx.arc(C, C, R, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ------------------------------------------------------------ introspection / end sheets
  function onIntrospectionOpen() {
    const engine = getEngine();
    const modal = opts.modalIntro;
    if (!m25UxActive(engine) || !modal) return;
    let box = modal.querySelector('#m25IntroExtra');
    if (!box) {
      box = el('div', { id: 'm25IntroExtra', class: 'm25-intro-extra' });
      modal.insertBefore(box, modal.querySelector('.intro-foot'));
    }
    box.innerHTML = '<figure class="m25-fig"><canvas id="timeLapseCanvas" width="200" height="200" aria-label="PLANET HISTORY TIME-LAPSE" role="img"></canvas><figcaption>PLANET HISTORY</figcaption></figure>'
      + `<figure class="m25-fig">${CH.buildPhylogenySvg(CH.countEcotypes(engine.m25.swarm64k, 0))}<figcaption>SWARM PHYLOGENY</figcaption></figure>`;
    // R58 causal telemetry: 4 one-line rows, full width of the extras box; long rows wrap instead of overflowing.
    const rows = buildIntroTelemetryLines(engine.m25).map((l) => `<li data-tele="${l.id}">${l.text}</li>`).join('');
    box.insertAdjacentHTML('beforeend', `<ul id="m25IntroTele" aria-label="CAUSAL TELEMETRY" style="flex:1 1 100%;min-width:0;margin:0;padding:0;list-style:none;font:600 11px ui-monospace,monospace;letter-spacing:0.04em;color:var(--mist);overflow-wrap:anywhere">${rows}</ul>`);
    st.tlStart = performance.now();
  }

  function drawTimeLapse(now) {
    const c = document.getElementById('timeLapseCanvas');
    if (!c || c.closest('[hidden]')) return;
    const ctx = c.getContext('2d');
    const frames = st.timeLapse.frames;
    const playSec = GAME.m25Ux.timelapse.playSec;
    const elapsed = reducedMotion() ? playSec : ((now - st.tlStart) / 1000) % (playSec + 1.5);
    const idx = TL.timelapseFrameAt(frames.length, elapsed, playSec);
    const W = c.width;
    ctx.clearRect(0, 0, W, W);
    ctx.fillStyle = 'rgba(8, 14, 24, 0.95)';
    ctx.beginPath();
    ctx.arc(W / 2, W / 2, W / 2 - 4, 0, Math.PI * 2);
    ctx.fill();
    if (idx < 0) return;
    const packed = TL.rleDecode(frames[idx].rle);
    const core = getEngine().bivouacs && getEngine().bivouacs[0];
    for (const p of SJ.globeDots(packed, core ? core.x : 0, W / 2, W / 2, W / 2 - 6, 1)) {
      ctx.fillStyle = `rgba(${p.rgb[0]},${p.rgb[1]},${p.rgb[2]},${p.a.toFixed(2)})`;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.fillStyle = '#c9d6e3';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText(`T+${Math.round(frames[idx].t)} S`, 8, W - 8);
  }

  function onEndOpen() {
    const engine = getEngine();
    const modal = opts.modalEnd;
    if (!m25UxActive(engine) || !modal) return;
    CH.maybeSampleChronicle(st.missionChronicle, Infinity, () => CH.sampleChronicleFromEngine(engine));
    let box = modal.querySelector('#m25Chronicle');
    if (!box) {
      box = el('div', { id: 'm25Chronicle', class: 'm25-chronicle' });
      const sheet = modal.querySelector('.spatial-sheet') || modal;
      sheet.insertBefore(box, sheet.lastElementChild);
    }
    box.innerHTML = `<h3 class="m25-sub">MISSION CHRONICLE</h3>${CH.buildChronicleSvg(st.missionChronicle)}`
      + '<button type="button" class="btn-ghost" id="btnChronicleExport">DOWNLOAD CHRONICLE CARD</button>';
    box.querySelector('#btnChronicleExport').addEventListener('click', () => {
      downloadText(`nmb-chronicle-${engine.seed}.json`, JSON.stringify(CH.buildChronicleCard(st.missionChronicle, engine)));
    });
  }

  // ------------------------------------------------------------ per-frame (live)
  function setActive(on) {
    if (on && !st.built) build();
    st.active = on;
    document.body.classList.toggle('m25-glass', on);
    if (!on) {
      document.body.classList.remove('theater-mode');
      renderer.theaterMode = false;
    }
    const d = st.dom;
    if (st.built) {
      d.ticker.hidden = !on;
      d.codexBtn.hidden = !on;
      if (!on) {
        d.pip.hidden = true;
        d.alertDot.hidden = true;
        d.codex.hidden = true;
        d.toast.hidden = true;
        if (d.thinkingOverlay) d.thinkingOverlay.hidden = true;
      }
      if (d.settings) d.settings.hidden = !on;
    }
  }

  function renderM4ThinkingOverlay(engine = getEngine()) {
    if (!st.built) build();
    const box = st.dom.thinkingOverlay;
    if (!box) return 0;
    const m = engine && engine.m4 && engine.m4.enabled ? engine.m4 : null;
    if (!m) {
      box.hidden = true;
      box.innerHTML = '';
      return 0;
    }
    const lines = buildThinkingOverlayLines(engine).slice(0, 3);
    box.hidden = lines.length === 0;
    const key = lines.map((l) => `${l.tier}:${l.text}`).join('|');
    if (key !== st.m4ThinkKey) {
      st.m4ThinkKey = key;
      box.innerHTML = '';
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        box.appendChild(el('div', { class: `m4-think-line tier-${l.tier}`, text: l.text }));
      }
    }
    return lines.length;
  }

  // Sim-speed multiplier for E55 First-Avatar Birth Focus (1 when inactive).
  let birthScale = 1;
  function simScale() {
    return st.active ? birthScale : 1;
  }

  function frame(now, rawDt) {
    const engine = getEngine();
    const on = m25UxActive(engine);
    if (on !== st.active) setActive(on);
    if (!on) {
      birthScale = 1;
      if (renderer.m25ux) renderer.m25ux.audioVoices = 0;
      audio.updateSpatialAcoustics?.(null);
      if (engine && engine.m4 && engine.m4.enabled) renderM4ThinkingOverlay(engine);
      return;
    }
    if (engine !== st.boundEngine) onEngineBound(engine);
    renderer.m25ux.reducedMotion = reducedMotion();
    const modalOpen = isBlockingModalOpen();
    const view = syncTheater();
    applyChase(engine, rawDt);

    // E55: birth focus on the first own Avatar.
    const av = engine.m25.coop ? engine.m25.coop.avAlive[0] : 0;
    if (av && !st.prevAvAlive && HS.requestBirthFocus(st.birth)) {
      const p = CC.resolveChaseTarget(engine, { kind: 'avatar', faction: 0 });
      if (p.alive) {
        if (reducedMotion()) renderer.panToWorld(p.x, p.y, 0.10);
        else renderer.focusWorld(p.x, p.y, 0.10, 0.72);
      }
    }
    st.prevAvAlive = av;
    const bf = HS.stepBirthFocus(st.birth, rawDt, modalOpen);
    birthScale = bf.scale;
    if (bf.banner && st.toastUntil < now) showToast('FIRST AVATAR BORN', now);

    // R73 acoustics (every frame; cues are rate-limited in the pure module).
    if (GAME.m25x.acoustics) {
      const camWx = (renderer.camLon || 0) / Math.PI;
      const camWy = (renderer.camLat || 0) / LAT_K;
      audio.updateSpatialAcoustics?.(AC.stepAcoustics(st.acoustic, engine, { camX: camWx, camY: camWy, zoom: renderer.zoom }, rawDt));
    }
    renderer.m25ux.audioVoices = audio.activeSfxVoices || 0;

    // History + chronicle samples (sim time).
    TL.maybeSnapshot(st.timeLapse, engine.totalTime, engine.m25.terrTex);
    CH.maybeSampleChronicle(st.missionChronicle, engine.totalTime, () => CH.sampleChronicleFromEngine(engine));

    if (st.toastUntil && now > st.toastUntil) {
      st.toastUntil = 0;
      st.dom.toast.hidden = true;
    }

    // 4 Hz: ticker, codex unlocks, disclosure.
    st.slowAccum += rawDt;
    if (st.slowAccum >= 0.25) {
      st.slowAccum = 0;
      st.threatTicker = HS.selectTickerChips(HS.snapshotThreats(engine));
      if (engine && engine.m4 && engine.m4.enabled && engine.m4.interruptBus) {
        const bus = engine.m4.interruptBus;
        const m4Evt = bus.activeEvent || (bus.tickerFallbacks.length > 0 ? bus.tickerFallbacks[bus.tickerFallbacks.length - 1] : null);
        if (m4Evt) {
          const sev = m4Evt.priority <= 1 ? 3 : (m4Evt.priority <= 2 ? 2 : 1);
          const chip = {
            key: `m4int:${m4Evt.eventId}:${m4Evt.step}`,
            sev,
            label: bus.activeEvent ? `${m4Evt.label} · 0.1x` : m4Evt.label,
            x: Number.isFinite(m4Evt.coord) ? Math.max(-1, Math.min(1, m4Evt.coord)) : 0,
            y: Number.isFinite(m4Evt.coordY) ? Math.max(-0.85, Math.min(0.85, m4Evt.coordY)) : 0
          };
          st.threatTicker = [chip, ...st.threatTicker].slice(0, 4);
        }
      }
      renderTicker(view.tickerHidden ? [] : st.threatTicker);
      renderM4ThinkingOverlay(engine);
      const r = CX.updateCodexTracker(st.codex, CX.detectCodexEncounters(engine), modalOpen);
      if (r.toast) showToast(r.toast, now); // E86: null while a modal is open
      if (r.newIds.length && st.codexOpen) toggleCodex(true);
      syncBadge();
      const dis = HS.computeM25Disclosure(HS.deriveDisclosureInputs(engine));
      document.body.classList.toggle('m25-show-fc', dis.fc);
      document.body.classList.toggle('m25-show-avatar', dis.avatar);
      document.body.classList.toggle('m25-show-engines', dis.engines);
      document.body.classList.toggle('m25-show-chains', dis.chains);
      document.body.classList.toggle('m25-lod-orbit', HS.zoomLodTier(renderer.zoom) === HS.LOD_ORBIT);
    }
    // 8 Hz: PiP mini-globe.
    st.pipAccum += rawDt;
    if (st.pipAccum >= 0.125) {
      st.pipAccum = 0;
      drawPip(engine, view.pipHidden);
    }
    if (opts.modalIntro && !opts.modalIntro.hidden) drawTimeLapse(now);
  }

  // Keys while no blocking modal is open. Returns true when handled.
  function onKey(e) {
    if (!st.active) return false;
    const k = e.key;
    if (k === 'h' || k === 'H') {
      toggleTheater();
      return true;
    }
    if (k === 'v' || k === 'V') {
      toggleChase();
      return true;
    }
    if (k === 'p' || k === 'P') {
      const vis = SJ.pipVisible(renderer.zoom, false, st.pipPref);
      st.pipPref = vis ? 'off' : 'on';
      st.pipAccum = 1;
      return true;
    }
    if (k === 'k' || k === 'K') {
      toggleCodex();
      return true;
    }
    if (k === 'l' || k === 'L') {
      renderer.cycleLensMode();  // R81: Normal -> Flow -> Substrata -> Threat
      return true;
    }
    return false;
  }

  // Returns true when Escape closed something here (chase cam, codex), so main.js does not open the Esc menu too.
  function onEscape() {
    if (!st.active) return false;
    let handled = false;
    if (st.chaseCam.mode !== CC.CHASE_OFF) { CC.releaseChaseCam(st.chaseCam); handled = true; }
    if (st.codexOpen) { toggleCodex(false); handled = true; }
    return handled;
  }

  function getM4Attribution(engine = getEngine()) {
    const m = engine && engine.m4 && engine.m4.enabled ? engine.m4 : null;
    if (!m) return { drift: [], fidelity: [] };
    const drift = typeof m.getDriftAttribution === 'function' ? m.getDriftAttribution() : (m.hudDriftSources || []);
    const fidelity = typeof m.getFidelityAttribution === 'function' ? m.getFidelityAttribution() : (m.hudFidelitySources || []);
    return { drift: drift.slice(0, 3), fidelity: fidelity.slice(0, 3) };
  }

  return {
    frame, onKey, onEscape, simScale, replayActive, replayFrame, startReplay, exitReplay, recordInput,
    newWorldConfig, markFreshWorld, onIntrospectionOpen, onEndOpen, toggleTheater, getM4Attribution,
    renderM4ThinkingOverlay,
    isActive: () => st.active,
    state: st
  };
}
