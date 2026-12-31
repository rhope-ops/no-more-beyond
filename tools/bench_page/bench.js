// NMB frame benchmark: drives the real game (engine + WebGL renderer) at fixed probe counts.
(function () {
  'use strict';
  var QUICK = /quick/.test(location.hash);
  var WARM_S = QUICK ? 0.5 : 2;
  var RUN_S = QUICK ? 6 : 10;
  var STORE_KEY = 'nmb-bench-results-v3'; // gitleaks:allow (a storage key name, not a secret; the Administrator, 2026-12-21)
  var CASES = [
    { reg: 650, sw: 43000, kind: 'regular' },
    { reg: 1300, sw: 43000, kind: 'regular' },
    { reg: 2600, sw: 43000, kind: 'regular' },
    { reg: 5200, sw: 43000, kind: 'regular' },
    { reg: 650, sw: 65535, kind: 'swarm' },
    { reg: 650, sw: 131071, kind: 'swarm' },
    { reg: 650, sw: 262144, kind: 'swarm' },
    { reg: 650, sw: 524288, kind: 'swarm' }
  ];
  // Run order: swarm counts first (regular held at 650), then the regular counts.
  // Extra regular probes are not removed between cases, so the regular steps run last.
  var ORDER = [0, 4, 5, 6, 7, 1, 2, 3];

  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var ms2 = function (n) { return n.toFixed(2) + ' ms'; };
  var el = function (tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  };

  // ---------- Panel ----------
  var css = '' +
    '#nmbBench{position:fixed;left:12px;top:12px;z-index:2147483000;width:min(760px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;' +
    'background:rgba(8,12,20,.94);color:#e5e7eb;border:1px solid #334155;border-radius:10px;padding:14px 16px;font:13px/1.45 system-ui,sans-serif}' +
    '#nmbBench h1{font-size:15px;margin:0 0 6px}#nmbBench p{margin:4px 0}' +
    '#nmbBench .row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}' +
    '#nmbBench button{min-height:32px;min-width:32px;padding:6px 12px;border-radius:6px;border:1px solid #64748b;background:#1e293b;color:#f8fafc;font:inherit;cursor:pointer}' +
    '#nmbBench button:focus-visible{outline:2px solid #7dd3fc;outline-offset:2px}#nmbBench button:disabled{opacity:.5;cursor:default}' +
    '#nmbBench table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;font-size:12px}' +
    '#nmbBench th,#nmbBench td{border-bottom:1px solid #1f2937;padding:4px 6px;text-align:right;white-space:nowrap}' +
    '#nmbBench th:first-child,#nmbBench td:first-child{text-align:left}' +
    '#nmbBench .fit{color:#86efac}#nmbBench .over{color:#fca5a5}#nmbBench .muted{color:#94a3b8}' +
    '#nmbBench .status{font-weight:600}#nmbBench .err{color:#fca5a5;font-weight:600}' +
    '@media (prefers-reduced-motion: reduce){#nmbBench *{transition:none!important;animation:none!important}}';
  var style = el('style', {}, css);
  var panel = el('section', { id: 'nmbBench', 'aria-label': 'Probe benchmark' });
  var h = el('h1', {}, 'No More Beyond: probe benchmark');
  var info = el('p', { class: 'muted' }, 'Measures the real game (simulation and WebGL drawing) on this computer. Keep this tab visible while it runs.');
  var status = el('p', { class: 'status', role: 'status', 'aria-live': 'polite' }, 'Starting…');
  var meta = el('p', { class: 'muted' }, '');
  var btnRow = el('div', { class: 'row' });
  var bRun = el('button', { type: 'button' }, 'Run again');
  var bCopy = el('button', { type: 'button' }, 'Copy results');
  var copyMsg = el('span', { class: 'muted', role: 'status' }, '');
  var live = el('p', { class: 'status', 'aria-live': 'off' }, 'Live: —');
  btnRow.append(bRun, bCopy, copyMsg);
  var summary = el('div', {});
  var tableWrap = el('div', {});
  var note = el('p', { class: 'muted' }, 'Sim = one game step (the game runs one step each frame). Draw = the renderer call (CPU side). Work = sim + draw. ' +
    'Means come from totals, so a 1 ms browser timer still gives true averages. Work p95 is over 30-frame batches. ' +
    'Game s/s = game seconds per real second (1.00× = normal speed). "Fits" = work p95 (plus GPU time, where the browser reports it) is at most 80% of one refresh interval, dropped frames are at most 1%, the probe counts were reached, and the game logic ran at normal speed.');
  panel.append(h, info, status, live, meta, btnRow, summary, tableWrap, note);

  var results = null; // { meta, rows }
  function saveResults() { try { localStorage.setItem(STORE_KEY, JSON.stringify(results)); } catch (_) {} }
  function loadResults() { try { var r = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); return r && r.rows ? r : null; } catch (_) { return null; } }

  // ---------- Environment ----------
  function gpuName() {
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return 'WebGL not available';
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    } catch (e) { return 'unknown'; }
  }
  function browserName() {
    var ua = navigator.userAgent;
    var m = ua.match(/(Edg|OPR|Firefox|Chrome|Version)\/([\d.]+)/);
    var name = m ? ({ Edg: 'Edge', OPR: 'Opera', Version: 'Safari' }[m[1]] || m[1]) + ' ' + m[2].split('.')[0] : 'unknown';
    return name + ' (' + (navigator.platform || 'unknown OS') + ')';
  }
  function measureRefresh() {
    return new Promise(function (resolve) {
      var ts = [];
      var t0 = performance.now();
      (function tick(now) {
        ts.push(now);
        if (now - t0 < 1000) requestAnimationFrame(tick);
        else {
          var d = [];
          for (var i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]);
          d.sort(function (a, b) { return a - b; });
          var med = d[Math.floor(d.length / 2)] || 16.67;
          resolve(1000 / med);
        }
      })(t0);
    });
  }

  // ---------- Stats ----------
  function q(arr, p) {
    if (!arr.length) return NaN;
    var s = arr.slice().sort(function (a, b) { return a - b; });
    return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))];
  }
  // ---------- Render results ----------
  function f2(n) { return (n == null || !isFinite(n)) ? '—' : n.toFixed(2); }
  function rowStatus(r, m) {
    if (r.fail) return { cls: 'over', txt: 'FAIL: ' + r.fail };
    return r.fits ? { cls: 'fit', txt: 'fits' } : { cls: 'over', txt: 'over' };
  }
  function render() {
    tableWrap.textContent = '';
    summary.textContent = '';
    if (!results || !results.rows.length) {
      tableWrap.append(el('p', { class: 'muted' }, 'No results yet. The run starts by itself; it takes about 2 minutes.'));
      return;
    }
    var m = results.meta;
    meta.textContent = 'GPU: ' + m.gpu + ' · Browser: ' + m.browser + ' · Refresh: ' + m.hz.toFixed(1) + ' Hz (80% budget ' + m.budget.toFixed(2) + ' ms) · ' +
      'Timer step: ' + m.timerRes.toFixed(3) + ' ms · GPU timer: ' + (m.gpuTimer ? 'yes' : 'not available') + ' · Screen: ' + m.screen + ' · Measured: ' + m.when;
    var t = el('table', {});
    var hr = el('tr', {});
    ['Case', 'Live regular', 'Live swarm', 'Swarm drawn', 'Steps', 'Steps/s', 'Game s/s', 'Sim mean', 'Draw mean', 'Work mean', 'Work p95 (30-frame)', 'Work p99 (frame)', 'GPU mean', 'Dropped', 'FPS', 'Result']
      .forEach(function (c) { hr.append(el('th', { scope: 'col' }, c)); });
    var thead = el('thead', {}); thead.append(hr); t.append(thead);
    var tb = el('tbody', {});
    results.rows.forEach(function (r) {
      var tr = el('tr', {});
      var st = rowStatus(r, m);
      [r.label, fmt(r.regAvg), fmt(r.swAvg), Math.round(r.drawnPct) + '%', fmt(r.steps), r.stepsPerSec.toFixed(1), r.gameRate.toFixed(2) + '×', f2(r.simMean) + ' ms', f2(r.drawMean) + ' ms', f2(r.workMean) + ' ms',
        f2(r.workB95) + ' ms', (m.timerRes <= 0.1 ? f2(r.workP99) + ' ms' : '— (coarse timer)'), (r.gpuMean == null ? '—' : f2(r.gpuMean) + ' ms'),
        r.droppedPct.toFixed(1) + '%', r.fps.toFixed(1)]
        .forEach(function (v) { tr.append(el('td', {}, v)); });
      tr.append(el('td', { class: st.cls }, st.txt));
      tb.append(tr);
    });
    t.append(tb);
    tableWrap.append(t);
    summaryLines().forEach(function (l) { summary.append(el('p', {}, l)); });
  }
  function limitOn(rows, key, budget) {
    // No extrapolation: interpolate only between a case that fits and the next one that is over.
    rows = rows.filter(function (r) { return !r.fail; }).slice().sort(function (x, y) { return x[key] - y[key]; });
    if (!rows.length) return null;
    var cost = function (r) { return r.workB95 + (r.gpuMean || 0); };
    var lastFit = null;
    for (var i = 0; i < rows.length; i++) {
      if (cost(rows[i]) <= budget && rows[i].droppedPct <= 1) { lastFit = rows[i]; continue; }
      if (!lastFit) return 'over the budget already at ' + fmt(rows[i][key]);
      var a = cost(lastFit), b = cost(rows[i]);
      var c = b > a ? lastFit[key] + (budget - a) * (rows[i][key] - lastFit[key]) / (b - a) : lastFit[key];
      return 'about ' + fmt(Math.max(lastFit[key], Math.min(rows[i][key], c))) + ' (between the tested ' + fmt(lastFit[key]) + ' and ' + fmt(rows[i][key]) + ')';
    }
    return 'no limit found up to ' + fmt(rows[rows.length - 1][key]) + ' (the largest count tested)';
  }
  function summaryLines() {
    if (!results || !results.rows.length) return [];
    var m = results.meta, out = [];
    var reg = results.rows.filter(function (r) { return r.sw === 43000; });
    var sw = results.rows.filter(function (r) { return r.reg === 650; });
    var fr = limitOn(reg, 'regAvg', m.budget);
    var fs = limitOn(sw, 'swAvg', m.budget);
    if (fr) out.push('Regular probes that fit 80% of a frame at ' + m.hz.toFixed(0) + ' Hz (swarm at 43,000): ' + fr + '.');
    if (fs) out.push('Swarm probes that fit (regular at 650): ' + fs + '.');
    var fails = results.rows.filter(function (r) { return r.fail; }).length;
    if (fails) out.push(fails + ' case(s) failed a check (see Result). Do not use those rows.');
    return out;
  }
  function resultsText() {
    if (!results) return 'No results yet.';
    var m = results.meta;
    var lines = ['NMB probe benchmark v3 (' + m.build + ')', 'Measured: ' + m.when, 'GPU: ' + m.gpu, 'Browser: ' + m.browser,
      'Refresh: ' + m.hz.toFixed(1) + ' Hz; 80% budget ' + m.budget.toFixed(2) + ' ms; timer step ' + m.timerRes.toFixed(3) + ' ms; GPU timer ' + (m.gpuTimer ? 'yes' : 'no') + '; screen ' + m.screen,
      'Scene: Window 10, Hostile, seed 20261211, Eco bot, M2.5 on, Basin camera; ' + m.runS + ' s per case after ' + m.warmS + ' s warm-up',
      'Work = sim + draw (CPU). Fits = work p95 over 30-frame batches (+ GPU mean if measured) <= budget, dropped frames <= 1%, counts reached.', '',
      'case | live regular | live swarm | swarm drawn | steps | steps/s | game s/s | sim mean | draw mean | work mean | work p95 batch | work p99 frame | GPU mean | dropped | FPS | result'];
    results.rows.forEach(function (r) {
      lines.push([r.label, fmt(r.regAvg), fmt(r.swAvg), Math.round(r.drawnPct) + '%', r.steps, r.stepsPerSec.toFixed(1), r.gameRate.toFixed(2), f2(r.simMean), f2(r.drawMean), f2(r.workMean), f2(r.workB95),
        (m.timerRes <= 0.1 ? f2(r.workP99) : 'n/a'), (r.gpuMean == null ? 'n/a' : f2(r.gpuMean)), r.droppedPct.toFixed(1) + '%', r.fps.toFixed(1),
        rowStatus(r, m).txt].join(' | '));
    });
    lines.push('');
    return lines.concat(summaryLines()).join('\n');
  }
  bCopy.addEventListener('click', function () {
    var txt = resultsText();
    var done = function (ok) { copyMsg.textContent = ok ? 'Copied.' : 'Copy failed. Select the table and copy it by hand.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { done(fallbackCopy(txt)); });
    else done(fallbackCopy(txt));
  });
  function fallbackCopy(txt) {
    try { var ta = el('textarea', {}); ta.value = txt; document.body.append(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); return ok; } catch (_) { return false; }
  }

  // ---------- Game hooks ----------
  function waitForGame() {
    return new Promise(function (resolve, reject) {
      var t0 = performance.now();
      (function poll() {
        var n = window.__nmb;
        if (n && n.getEngine && n.getEngine() && n.renderer) return resolve(n);
        if (performance.now() - t0 > 30000) return reject(new Error('The game did not start within 30 s.'));
        setTimeout(poll, 100);
      })();
    });
  }
  function hideModals() {
    var list = document.querySelectorAll('[id^="modal"]');
    for (var i = 0; i < list.length; i++) if (!list[i].hidden) list[i].hidden = true;
  }

  var rs = 0x9e3779b9 ^ 20261211;
  function rnd() { rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5; return (rs >>> 0) / 4294967296; }
  function topUpRegular(eng, target) {
    var n = target - eng.playerProbeCount, guard = 0;
    if (n <= 0) return;
    var hw = Math.min(eng.maxProbes, eng._highWaterSlot), own = [];
    for (var i = 0; i < hw && own.length < 4096; i++) if (eng.alive[i] && eng.faction[i] === 0) own.push(i);
    while (n > 0 && guard++ < target * 2) {
      var x, y, cat, tier;
      if (own.length) { var s = own[(rnd() * own.length) | 0]; x = eng.px[s] + (rnd() - 0.5) * 0.02; y = eng.py[s] + (rnd() - 0.5) * 0.02; cat = eng.cat[s]; tier = eng.tier[s] || 1; }
      else { var b = eng.bivouacs[0]; x = b.x + (rnd() - 0.5) * 0.02; y = b.y + (rnd() - 0.5) * 0.02; cat = 0; tier = 1; }
      if (eng.spawnProbe(x, y, cat, tier, 0, 0, -1) >= 0) n--; else break;
    }
  }
  function holdSwarm(eng, target) {
    var pool = eng.m25 && eng.m25.swarm64k;
    if (!pool) return;
    var cap = pool.alive.length;
    target = Math.min(target, cap);
    while (pool.activeCount > target) killSwarm64kProbe(pool, pool.activeCount - 1, eng.m25._swapCb || null);
    var hives = Math.max(2, pool.activeHives), guard = 0;
    while (pool.activeCount < target && guard++ < target) {
      var f = 0, best = Infinity;
      for (var k = 0; k < hives; k++) if (pool.factionCounts[k] < best) { best = pool.factionCounts[k]; f = k; }
      if (spawnSwarm64kProbe(pool, rnd() * 2 - 1, rnd() * 1.68 - 0.84, f, 0, 0, 0) === pool.nullSentinel) break;
    }
  }

  function timerResolution() {
    var best = Infinity, last = performance.now();
    for (var i = 0; i < 200000 && best > 0.0005; i++) {
      var t = performance.now();
      if (t !== last) { if (t - last < best) best = t - last; last = t; }
    }
    return isFinite(best) ? best : 1;
  }
  var SOFT_RE = /SwiftShader|llvmpipe|softpipe|Basic Render|Microsoft Basic|Software Rasterizer|software/i;

  var running = false;
  async function run() {
    if (running) return;
    running = true;
    bRun.disabled = true;
    copyMsg.textContent = '';
    var tickOn = false;
    try {
      var gpu = gpuName();
      if (SOFT_RE.test(gpu) && !/allowsoft/.test(location.hash)) {
        throw new Error('This browser draws with a software renderer (' + gpu + '), not the graphics card, so the numbers would be wrong. ' +
          'Open the page in Chrome, Edge or Firefox with hardware acceleration on (browser Settings > System > "Use graphics acceleration"), then run again.');
      }
      status.textContent = 'Loading the game…';
      var nmb = await waitForGame();
      var eng = nmb.getEngine();
      var R = nmb.renderer;
      if (!eng.m25 || !eng.m25.enabled || !eng.m25.swarm64k) throw new Error('The benchmark scene did not load (M2.5 is off in the loaded engine).');
      if (eng.windowNum < 10) throw new Error('The benchmark scene did not load (window ' + eng.windowNum + ', expected 10).');
      eng._finalizeConvergence = function () {};
      // When a hidden tab comes back, the game runs its time-away catch-up, which can end the window and leave play.
      eng.simulateOffline = function () { return { fullCycles: 0, bankedIntrospections: eng.bankedIntrospections || 0 }; };
      var hiddenSeen = false;
      document.addEventListener('visibilitychange', function () { if (document.hidden) hiddenSeen = true; });
      eng.setSpeed(1);
      eng.autoCycle = true;
      eng.interactiveCollapse = false;
      R.targetZoom = 0.28; // "Basin" altitude: swarm probes draw as single diamonds (cluster icons start at 0.45)

      // The page runs each game step itself; the game's own loop only draws.
      var origStep = eng.step;
      eng.step = function () {};
      var origDraw = R.draw, origSwarm = R._drawSwarmProbes;
      var gl = R.gl, tq = gl && gl.getExtension && gl.getExtension('EXT_disjoint_timer_query_webgl2');
      var queries = [];

      status.textContent = 'Measuring the screen refresh rate (1 s, drawing paused)…';
      R.draw = function () {};
      await sleepFrames(0.3);
      var hz = await measureRefresh();
      R.draw = origDraw;
      var budget = 0.8 * 1000 / hz;
      var timerRes = timerResolution();
      results = { meta: { gpu: gpu, browser: browserName(), hz: hz, budget: budget, timerRes: timerRes, gpuTimer: !!tq,
        screen: screen.width + '×' + screen.height + ' @' + (window.devicePixelRatio || 1) + 'x',
        when: new Date().toLocaleString(), build: (typeof GAME !== 'undefined' && GAME.version) ? 'build ' + GAME.version : 'build unknown', runS: RUN_S, warmS: WARM_S }, rows: [] };
      render();

      var cur = null, rec = null, lastNow = 0, frameSim = 0;
      R._drawSwarmProbes = function () {
        var r = origSwarm.apply(R, arguments);
        if (rec && r > 0) rec.swDrawn++;
        return r;
      };
      R.draw = function (e, t) {
        var useQ = rec && tq && !R.showProfiler;
        var q = null;
        if (useQ) { q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); }
        var t0 = performance.now();
        var r = origDraw.call(R, e, t);
        var dms = performance.now() - t0;
        if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); queries.push(q); }
        if (rec) { rec.draws++; rec.drawTot += dms; rec.lastDraw = dms; }
        return r;
      };
      function pollQueries() {
        while (queries.length) {
          var q = queries[0];
          if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
          var disjoint = gl.getParameter(tq.GPU_DISJOINT_EXT);
          if (!disjoint && rec) { rec.gpuTot += gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; rec.gpuN++; }
          gl.deleteQuery(q); queries.shift();
        }
      }
      var liveTs = 0, fatal = null, simAcc = 0;
      var FIXED_STEP_DT = 0.1;
      if (eng.phase !== 'accumulation') throw new Error('The benchmark scene is not in play (phase ' + eng.phase + ').');
      var phase0 = eng.phaseTime;
      var holdLimit = Math.max(phase0 + 5, 0.8 * (typeof eng.getWindowDuration === 'function' ? eng.getWindowDuration() : phase0 + 60));
      tickOn = true;
      (function tick(now) {
        if (!tickOn) return;
        requestAnimationFrame(tick);
        try {
          if (nmb.getEngine() !== eng) { fatal = 'The game replaced the benchmark scene with another world. Run again and do not click the game while it runs.'; tickOn = false; return; }
          var dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 1 / 60;
          if (rec && lastNow) rec.frames.push(now - lastNow);
          lastNow = now;
          if (cur) { topUpRegular(eng, cur.reg); holdSwarm(eng, cur.sw); }
          eng.miraclePrompt = null; eng.collapsePrompt = null;
          // Keep Window 10 open: at full speed the window would end mid-run, and outside accumulation a step does no work.
          if (eng.phase === 'accumulation' && eng.phaseTime > holdLimit) eng.phaseTime = phase0;
          simAcc += dt;
          var sms = 0;
          var stepped = 0;
          while (simAcc >= FIXED_STEP_DT && stepped < 4) {
            simAcc -= FIXED_STEP_DT;
            var gt0 = eng.totalTime;
            var t0 = performance.now();
            origStep.call(eng, FIXED_STEP_DT, 0);
            var stepMs = performance.now() - t0;
            sms += stepMs;
            stepped++;
            if (rec) {
              rec.gameSec += eng.totalTime - gt0;
              if (eng.phase === 'accumulation') rec.accSteps++; else rec.lastOff = eng.phase;
              rec.steps++; rec.simTot += stepMs;
            }
          }
          if (rec) {
            rec.workFrame.push(sms + rec.lastDraw);
            rec.bSim += sms + rec.lastDraw; rec.bN++;
            if (rec.bN === 30) { rec.batches.push(rec.bSim / 30); rec.bSim = 0; rec.bN = 0; }
            rec.reg += eng.playerProbeCount; rec.sw += eng.m25.swarm64k.activeCount;
          }
          if (tq) pollQueries();
          if (now - liveTs > 250) {
            liveTs = now;
            live.textContent = 'Live: ' + fmt(eng.playerProbeCount) + ' regular · ' + fmt(eng.m25.swarm64k.activeCount) + ' swarm' +
              (rec ? ' · ' + rec.steps + ' steps' : '') + (rec && rec.draws ? ' · swarm drawn in ' + Math.round(100 * rec.swDrawn / rec.draws) + '% of frames' : '');
          }
        } catch (err) { fatal = 'Game step failed: ' + (err && err.message || err); tickOn = false; }
      })(performance.now());

      for (var i = 0; i < ORDER.length; i++) {
        var c = CASES[ORDER[i]];
        var label = c.kind === 'regular' ? fmt(c.reg) + ' regular' : fmt(c.sw) + ' swarm';
        if (eng.config) eng.config.playerRepPhysCap = Math.max(650, c.reg);
        cur = c;
        status.textContent = 'Running ' + (i + 1) + ' of ' + ORDER.length + ': ' + label + ' probes (warm-up)…';
        await sleepFrames(WARM_S);
        if (fatal) throw new Error(fatal);
        hiddenSeen = document.hidden;
        rec = { frames: [], workFrame: [], batches: [], bSim: 0, bN: 0, steps: 0, simTot: 0, draws: 0, drawTot: 0, lastDraw: 0,
          gpuTot: 0, gpuN: 0, reg: 0, sw: 0, swDrawn: 0, gameSec: 0, accSteps: 0, lastOff: '' };
        status.textContent = 'Running ' + (i + 1) + ' of ' + ORDER.length + ': ' + label + ' probes…';
        var tStart = performance.now();
        await sleepFrames(RUN_S);
        if (fatal) throw new Error(fatal);
        var el_s = (performance.now() - tStart) / 1000;
        var r = rec; rec = null;
        if (r.steps < (QUICK ? 3 : 10) || r.draws < (QUICK ? 3 : 10)) throw new Error('Too few frames in case ' + label + ' (' + r.steps + ' steps, ' + r.draws + ' draws). Keep this tab visible and run again.');
        var interval = 1000 / hz, dropped = 0;
        r.frames.forEach(function (f) { if (f > 1.5 * interval) dropped += Math.round(f / interval) - 1; });
        var regAvg = r.reg / r.steps, swAvg = r.sw / r.steps, drawnPct = 100 * r.swDrawn / r.draws;
        var stepsPerSec = r.steps / el_s, gameRate = r.gameSec / el_s, accPct = 100 * r.accSteps / r.steps;
        var fail = null;
        if (hiddenSeen) fail = 'the tab was hidden during this case';
        else if (accPct < 95) fail = 'game logic not running: ' + Math.round(100 - accPct) + '% of steps outside play (' + r.lastOff + ')';
        else if (gameRate < 0.9) fail = 'game time ran at ' + gameRate.toFixed(2) + '× (too few frames per second)';
        else if (regAvg < 0.95 * c.reg) fail = 'regular ' + fmt(regAvg) + ' < ' + fmt(c.reg);
        else if (swAvg < 0.95 * c.sw) fail = 'swarm ' + fmt(swAvg) + ' < ' + fmt(c.sw);
        else if (drawnPct < 90) fail = 'swarm drawn in ' + Math.round(drawnPct) + '% of frames';
        var row = { label: label, kind: c.kind, reg: c.reg, sw: c.sw, regAvg: regAvg, swAvg: swAvg, drawnPct: drawnPct,
          simMean: r.simTot / r.steps, drawMean: r.drawTot / r.draws, workMean: r.simTot / r.steps + r.drawTot / r.draws,
          workB95: r.batches.length ? q(r.batches, 0.95) : (r.simTot / r.steps + r.drawTot / r.draws), workP99: q(r.workFrame, 0.99),
          gpuMean: r.gpuN ? r.gpuTot / r.gpuN : null, droppedPct: 100 * dropped / Math.max(1, r.frames.length + dropped), fps: r.frames.length / el_s, stepsPerSec: stepsPerSec, steps: r.steps, gameRate: gameRate, accPct: accPct, fail: fail };
        row.fits = !fail && (row.workB95 + (row.gpuMean || 0)) <= budget && row.droppedPct <= 1;
        results.rows.push(row);
        saveResults();
        render();
      }
      cur = null;
      tickOn = false;
      eng.step = origStep;
      var nf = results.rows.filter(function (r) { return r.fail; }).length;
      status.textContent = 'Done. ' + results.rows.length + ' cases measured' + (nf ? ', ' + nf + ' failed a check' : '') + '. Select "Copy results" and paste the text into the chat.';
      window.__nmbBenchDone = true;
    } catch (e) {
      tickOn = false;
      status.textContent = '';
      status.append(el('span', { class: 'err' }, 'Benchmark stopped: ' + (e && e.message ? e.message : String(e)) + ' Select "Run again".'));
      window.__nmbBenchError = String(e && e.message || e);
    } finally {
      running = false;
      bRun.disabled = false;
    }
  }
  function sleepFrames(sec) {
    return new Promise(function (resolve) {
      var t0 = performance.now();
      (function tick() { hideModals(); if (performance.now() - t0 >= sec * 1000) resolve(); else requestAnimationFrame(tick); })();
    });
  }
  bRun.addEventListener('click', function () { location.reload(); });

  function start() {
    document.head.append(style);
    document.body.append(panel);
    var prev = loadResults();
    if (prev) { results = prev; render(); status.textContent = 'Earlier results are shown. A new run starts now…'; } else render();
    bCopy.focus();
    setTimeout(run, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
