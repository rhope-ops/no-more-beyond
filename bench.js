/* Repeatable performance benchmark. Inert unless the URL hash starts with #bench.
   #bench            run every scenario
   #bench=bmr-4000   run one scenario (ids below)
   #bench=layers     baseline + six compositor layer A/B rows
   &off=hudfx        disable one presentation layer (bench only)
   &zoom=0.42        optional camera zoom override (default: the game's own zoom ladder for the scenario's population)
   Shift+B opens ALL SCENARIOS / LAYERS; Shift+1..5 runs one scenario directly.
   Results: on-screen panel (COPY RESULTS button), console table, and window.NMB_BENCH (JSON).
   Seeded randomness keeps runs comparable. Absolute FPS depends on the device;
   compare runs on the same machine and browser only. */
(function () {
  const hash = typeof location !== 'undefined' ? location.hash : '';
  // Keyboard entry (works where the page address can't be edited, e.g. inside claude.ai):
  // Shift+B chooses all scenarios or layers; Shift+1..5 runs one directly.
  const BENCH_KEYS = { B: '#bench', '!': '#bench=swarm-1500', '@': '#bench=swarm-4000', '#': '#bench=bmr-4000', '$': '#bench=arsenal-4000', '%': '#bench=mixed-4000' };
  addEventListener('keydown', e => {
    const target = e.shiftKey && (BENCH_KEYS[e.key] || BENCH_KEYS[{ Digit1: '!', Digit2: '@', Digit3: '#', Digit4: '$', Digit5: '%' }[e.code]]);
    if (!target) return;
    e.preventDefault();
    if (target === '#bench') {
      if (document.getElementById('bench-chooser')) return;
      const chooser = document.createElement('div');
      chooser.id = 'bench-chooser';
      chooser.style.cssText = 'position:fixed;inset:30% 20%;z-index:10000;background:#06131a;color:#bfe9df;padding:24px;border:1px solid #41e6ff';
      for (const [label, hash] of [['ALL SCENARIOS', '#bench'], ['LAYERS', '#bench=layers']]) {
        const button = document.createElement('button'); button.textContent = label;
        button.onclick = () => { location.hash = hash; location.reload(); };
        chooser.append(button);
      }
      const cancel = document.createElement('button'); cancel.textContent = 'CANCEL';
      cancel.onclick = () => chooser.remove(); chooser.append(cancel); document.body.append(chooser);
      return;
    }
    location.hash = target; location.reload();
  }, true);
  addEventListener('hashchange', () => { if (location.hash.startsWith('#bench')) location.reload(); });
  if (!hash.startsWith('#bench')) return;

  // 1. Deterministic randomness, installed before any game script runs.
  let seed = 0x4e4d42; // "NMB"
  Math.random = function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const SCENARIOS = [
    { id: 'swarm-1500', enemies: 1500, fire: false, arsenal: false, label: '1,500 probes, idle' },
    { id: 'swarm-4000', enemies: 4000, fire: false, arsenal: false, label: '4,000 probes, idle' },
    { id: 'bmr-4000', enemies: 4000, fire: true, arsenal: false, label: '4,000 probes, BMR firing' },
    { id: 'arsenal-4000', enemies: 4000, fire: true, arsenal: true, label: '4,000 probes, BMR firing, all weapons owned' },
    // Every runtime family (no bosses), ~3% elites and ~0.5% primes, so Hierarch links, external NVN and overlays are in the frame.
    { id: 'mixed-4000', enemies: 4000, fire: true, arsenal: true, mixed: true, label: '4,000 mixed families + elites, all weapons owned' },
  ];
  for(const code of ['BLK','SLC','SWP','NAM','DRN','CLR'])SCENARIOS.push({id:'arsenal-no-'+code.toLowerCase(),enemies:4000,fire:true,arsenal:true,excluded:code,label:'4,000 probes, all weapons minus '+(code==='BLK'?'BMR':code)});
  SCENARIOS.push({id:'swp-4000',enemies:4000,fire:false,arsenal:true,swp:true,diagnostic:true,label:'4,000 probes, conventional SWP on readiness'},
    {id:'swp-stress-4000',enemies:4000,fire:false,arsenal:true,swp:true,swpStress:true,diagnostic:true,label:'Diagnostic: 4,000 probes, SWP payload every frame, cooldown bypassed'});
  const WARMUP = 3, MEASURE = 15; // seconds
  // Measuring starts after WARMUP and once terrain has gone SETTLE seconds without a chunk bake (a zoomed-out view needs
  // more chunks than the load-time warm-up bakes; bakes inside the window inflate draw). Gives up waiting after SETTLE_MAX.
  const SETTLE = 1, SETTLE_MAX = 15;
  const bakes = () => (typeof TERRAIN !== 'undefined' && TERRAIN.stats?.()?.bakes) || 0;
  const params = new URLSearchParams(hash.slice(1));
  const wanted = (params.get('bench') || '').trim();
  const zoomOverride = +params.get('zoom') || 0;
  // nodes=all (explicit URL/CLI only, T25b): every permanent node owned for the run, so capstone and node effects are
  // measured. Diagnostic; it replaces meta.skills in memory for the page's lifetime (the bench never ends a run or saves).
  const allNodes = params.get('nodes') === 'all';
  // Diagnostic saturated field: freeze representative shimmer ages, never normal play.
  const pickupLoad = Math.min(384, Math.max(0, Math.floor(+params.get('pickups') || 0)));
  // CSS only: leave simulation, drawing, GPU submission and HUD updates running.
  // Important overrides also cover nodes created later and inline Chrono filter writes.
  const LAYER_CSS = {
    hudfx: '#native-hud, #native-hud * { filter: none !important; }',
    hud: '#native-hud, #hud { display: none !important; }',
    floor: '#floor { visibility: hidden !important; }',
    c: '#c { visibility: hidden !important; }',
    chrono: '#floor, #swarm { filter: none !important; }',
    artillery: '#artillery { visibility: hidden !important; }',
  };
  const off = (params.get('off') || '').trim();
  if (off && !Object.hasOwn(LAYER_CSS, off)) throw new Error('Unknown bench off flag: ' + off);
  let layerStyle;
  function applyLayer(flag) {
    if (!layerStyle) {
      layerStyle = document.createElement('style'); layerStyle.id = 'bench-layer-style';
      document.head.append(layerStyle);
    }
    layerStyle.textContent = flag ? LAYER_CSS[flag] : '';
  }
  // Camera: the zoom the game itself reaches at this population (relic.js ladder, time gate ignored), so the bench
  // draws what a player sees with that many probes. Before v54 the bench stayed at the start zoom (2.35).
  function zoomFor(s) {
    if (zoomOverride > 0) return zoomOverride;
    if (typeof relicZoomCounts === 'undefined') return 1;
    let z = relicZoomLevels[0];
    for (let i = 1; i < relicZoomCounts.length; i++) if (s.enemies >= relicZoomCounts[i]) z = relicZoomLevels[i];
    return z;
  }
  function holdZoom(z) {
    if (cameraZoom !== z) floorDirty = true;
    cameraZoom = cameraTarget = z;
    if (typeof pressureCamera !== 'undefined') pressureCamera = z;
  }
  const regular = SCENARIOS.filter(s=>!s.diagnostic);
  const queue = wanted === 'layers'
    ? ['', ...Object.keys(LAYER_CSS)].map(flag => ({ ...SCENARIOS[0], id: 'layers-' + (flag || 'baseline'), off: flag, label: '1,500 probes, off=' + (flag || 'none') }))
    : (wanted ? SCENARIOS.filter(s => s.id === wanted) : regular).map(s => ({ ...s, off }));
  if (!queue.length) queue.push(...regular.map(s => ({ ...s, off }))); // unknown id: run them all rather than nothing
  const results = [];
  const attempts = [];
  let measuring = false, lostFocus = false;
  addEventListener('blur', () => { if(measuring) lostFocus = true; });
  document.addEventListener('visibilitychange', () => { if(measuring && document.hidden) lostFocus = true; });
  let panel, panelText;

  function show(text) {
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'bench-panel';
      panel.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;padding:10px 12px;background:#06131acc;color:#bfe9df;font:12px/1.45 monospace;border:1px solid #3c6b66;max-width:92vw;pointer-events:none';
      panelText = document.createElement('pre');
      panelText.style.cssText = 'margin:0;white-space:pre-wrap;font:inherit';
      panel.append(panelText);
      document.body.append(panel);
    }
    panelText.textContent = text;
  }

  // Copy: Clipboard API first; hosts that block it (e.g. some iframes) fall back to a selected textarea + execCommand.
  function copyText(text) {
    const fallback = () => {
      const t = document.createElement('textarea');
      t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.append(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch {}
      t.remove(); return ok;
    };
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).then(() => true, fallback);
    return Promise.resolve(fallback());
  }

  function addCopyButton(text) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = 'COPY RESULTS';
    b.style.cssText = 'margin-top:8px;padding:5px 10px;background:transparent;color:#41e6ff;border:1px solid #41e6ff;font:600 11px/1 monospace;letter-spacing:.12em;cursor:pointer;pointer-events:auto';
    b.onclick = e => { e.stopPropagation(); copyText(text).then(ok => { b.textContent = ok ? 'COPIED' : 'COPY FAILED · SELECT THE TEXT'; if (!ok) panelText.style.userSelect = 'text'; setTimeout(() => { b.textContent = 'COPY RESULTS'; }, 1800); }); };
    panel.style.pointerEvents = 'auto'; panelText.style.userSelect = 'text';
    panel.append(b);
  }

  function percentile(sorted, q) { return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]; }

  // Refresh estimate is the median rAF interval, not the capped game-frame clock.
  // A predominantly missed-vsync sample can therefore underestimate the display Hz.
  function frameStats(frames, qualityChanged, lostFocus, bakesInWindow, worstCallbackMs=0) {
    const sorted = frames.slice().sort((a,b) => a-b);
    const mean = frames.reduce((a,b) => a+b,0)/frames.length;
    const median = percentile(sorted,.5), p95 = percentile(sorted,.95);
    const bins = [0,0,0];
    for(const ms of frames) bins[Math.min(2,Math.max(0,Math.round(ms/median)-1))]++;
    const reasons = [];
    if(mean > 1.5*p95) reasons.push('mean frame > 1.5 × p95');
    // A single scheduling stall is material even when it also raises p95 in a short sample.
    if(Math.max(sorted.at(-1),worstCallbackMs) >= 500) reasons.push('frame stall >= 500 ms');
    if(qualityChanged) reasons.push('quality changed');
    if(lostFocus) reasons.push('hidden or blur');
    if(bakesInWindow > 0) reasons.push('terrain bakes in window');
    return {meanMs:mean, worstCallbackMs, frameCount:frames.length, rafOver20:frames.filter(ms=>ms>20).length,
      refreshMs:median, refreshHz:1000/median,
      refreshIntervalPct:{one:100*bins[0]/frames.length,two:100*bins[1]/frames.length,threePlus:100*bins[2]/frames.length},
      valid:!reasons.length, invalidReasons:reasons, status:reasons.length?'INVALID ('+reasons.join('; ')+')':'VALID'};
  }

  function setup(s) {
    seed = 0x4e4d42; // identical scene randomness for every layer and retry
    applyLayer(s.off);
    sound = false;s.swpCasts=0;s.swpPeak=0;
    swarmGpuTimer.enabled=true;resetSwarmGpuSamples();
    if (typeof developerPaused !== 'undefined' && developerPaused) toggleDeveloperPause();
    if (allNodes) meta.skills = Object.fromEntries(SKILLS.map(n => [n.id, n.max]));
    start();
    drop = 0;
    if (typeof openingDraftPending !== 'undefined') openingDraftPending = false;
    need = Infinity;                       // no level-up drafts mid-measurement
    p.inv = 1e9; p.hp = p.max;             // player cannot die
    if (s.arsenal && typeof RING_WEAPONS !== 'undefined') { for (const k of RING_WEAPONS) if(k!==s.excluded)acquireWeapon(k); if(s.excluded)p.unlocked[s.excluded]=false; p.loadoutChosen = true; }
    for (let i = 0; i < s.enemies; i++) {
      makeEnemy();
      const e = enemies.at(-1), a = i * 2.399, r = 260 + Math.sqrt(i / s.enemies) * 900;
      Object.assign(e, { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, emerge: 0 });
      if (s.mixed && typeof configureProbe === 'function') {
        const ids = GAME.probes.filter(d => d.id !== 3).map(d => d.id), q = Math.random();
        configureProbe(e, ids[i % ids.length], q < 0.03, q > 0.995);
      }
      Object.assign(e, { hp: 1e9, maxHp: 1e9 });
    }
    if (typeof rebuildEnemyGrid === 'function') rebuildEnemyGrid();
    s.zoom = zoomFor(s); holdZoom(s.zoom);
    if(pickupLoad){
      nvnLoot.length=0;nvnCells.clear();
      for(let i=0;i<Math.min(pickupLoad,NVN.limit);i++){
        const x=p.x+((i%24)-11.5)*8,y=p.y+(Math.floor(i/24)-7.5)*8;
        nvnLoot.push({x,y,dropX:x,dropY:y,value:1,key:i,age:4+5.5*i/pickupLoad,serial:i+1,attract:false,flySpeed:0});
      }
    }
    mouse.down = s.fire && s.excluded!=='BLK';
  }

  function hold(s) {
    // Keep conditions constant: population capped at the scenario size, player alive, no drafts.
    if (typeof SWARM_LIMIT !== 'undefined') SWARM_LIMIT = s.enemies;
    if (typeof swarmGovernor !== 'undefined') swarmGovernor.ceiling = s.enemies;
    p.inv = 1e9; p.hp = p.max; need = Infinity;
    lastQualityChange = performance.now();                       // freeze adaptive resolution
    if (typeof swarmGovernor !== 'undefined') swarmGovernor.cosmeticsTried = true; // and cosmetic shedding
    if (state !== 'play') state = 'play';
    holdZoom(s.zoom);                      // camera fixed at the scenario zoom
    if(pickupLoad){p.nvn=NVN.capacity;for(let i=0;i<nvnLoot.length;i++)nvnLoot[i].age=4+5.5*i/pickupLoad;}
    const t = performance.now() / 1000;    // sweep aim in a slow circle so shots hit varied targets
    mouse.x = W / 2 + Math.cos(t * 0.8) * 220; mouse.y = H / 2 + Math.sin(t * 0.8) * 160;
    mouse.down = s.fire && s.excluded!=='BLK';
    if(s.swp){if(s.swpStress)laserEnergy=swpCapacity();if(laserEnergy>=swpCapacity()){const e={clientX:mouse.x,clientY:mouse.y};rightDown(e);if(laser){swpAim.radius=GAME.abilities.sweep.footMax;if(convergenceSweepVolley(true))s.swpCasts++;}}s.swpPeak=Math.max(s.swpPeak,swpMissiles.length);}
  }

  function run(s, done) {
    setup(s);
    perfSpikes.externalClock = true;
    measuring = lostFocus = false;
    const frames = [], sim = [], draw = [], pop = [];
    // This callback follows the game's callback. Keep the CPU sample from the
    // preceding bench callback, before the current game callback replaces it.
    const spikeWork = {};
    function captureWork() {
      spikeWork.ready = perfSpikes.ready;
      spikeWork.previousSim = perfSpikes.previousSim;
      spikeWork.previousDraw = perfSpikes.previousDraw;
      spikeWork.previousTop = perfSpikes.previousTop;
      spikeWork.previousTopMs = perfSpikes.previousTopMs;
    }
    let last = performance.now(), begun = last, measureAt = 0, lastBakes = bakes(), lastBakeAt = last, bakesAtStart = 0, qualityAtStart = qualityScale, qualityChanged = false;
    let lastCallback = performance.now(), worstCallbackMs = 0;
    function tick(now) {
      const callbackNow = performance.now(), callbackGap = callbackNow - lastCallback; lastCallback = callbackNow;
      const elapsedS = (now - begun) / 1000, dt = now - last; last = now;
      hold(s);
      if (!measureAt) {
        const b = bakes(); if (b !== lastBakes) { lastBakes = b; lastBakeAt = now; }
        if (elapsedS >= WARMUP && ((now - lastBakeAt) / 1000 >= SETTLE || elapsedS >= WARMUP + SETTLE_MAX)) { captureWork(); resetFrameSpikes(); resetSwarmGpuSamples(); measureAt = now; bakesAtStart = b; qualityAtStart = qualityScale; qualityChanged = false; lostFocus = document.hidden; measuring = true; }
        show(`NMB BENCH  ${s.label}\nwarming up ${elapsedS.toFixed(1)}s (terrain bakes ${b})`);
        return requestAnimationFrame(tick);
      }
      const measuredS = (now - measureAt) / 1000;
      worstCallbackMs = Math.max(worstCallbackMs,callbackGap);
      qualityChanged ||= qualityScale !== qualityAtStart;
      lostFocus ||= document.hidden;
      perfSpikeInterval(dt, spikeWork);
      captureWork();
      frames.push(dt); sim.push(perf.simMs); draw.push(perf.drawMs); pop.push(enemies.length);
      show(`NMB BENCH  ${s.label}\nmeasuring ${Math.min(measuredS, MEASURE).toFixed(1)} / ${MEASURE}s`);
      if (measuredS < MEASURE) return requestAnimationFrame(tick);
      const sorted = frames.slice().sort((a, b) => a - b), total = frames.reduce((a, b) => a + b, 0), avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
      measuring = false;
      done({
        ...frameStats(frames, qualityChanged, lostFocus, bakes() - bakesAtStart, worstCallbackMs),
        id: s.id, scenario: s.label, off: s.off || null,
        avgFps: +(1000 * frames.length / total).toFixed(1),
        p50Ms: +percentile(sorted, .5).toFixed(2), p95Ms: +percentile(sorted, .95).toFixed(2), p99Ms: +percentile(sorted, .99).toFixed(2), worstMs: +sorted.at(-1).toFixed(2),
        slowFramePct: +(100 * frames.filter(f => f > 25).length / frames.length).toFixed(1),
        simMs: +avg(sim).toFixed(2), drawMs: +avg(draw).toFixed(2),
        spikes: frameSpikeSnapshot(),
        gpuMs: swarmGpuSnapshot().ms, gpuTimer: swarmGpuSnapshot(),
        hudMs: typeof NMBHUD!=='undefined'&&NMBHUD.model?NMBHUD.model().ms:null,
        swpCasts:s.swpCasts,swpPeak:s.swpPeak,swpStress:!!s.swpStress,
        pickupLoad, pickups:nvnLoot.length,
        weapons: RING_WEAPONS.filter(k=>hasWeapon(k)), excluded: s.excluded||null,
        probes: Math.round(avg(pop)), projectiles: bullets.length + hostile.length,
        renderer: typeof gpuSwarm !== 'undefined' && gpuSwarm && !gpuSwarm.isContextLost() ? 'WebGL2' : 'Canvas',
        quality: Math.round(qualityScale * 100), zoom: s.zoom,
        warmupS: +((measureAt - begun) / 1000).toFixed(1), bakesInWindow: bakes() - bakesAtStart,
      });
    }
    requestAnimationFrame(tick);
  }

  function next() {
    const s = queue.shift();
    if (!s) return finish();
    function attempt(number) {
      run(s, r => {
        r.attempt = number; attempts.push(r);
        if(!r.valid && number === 1) return attempt(2);
        results.push(r); next();
      });
    }
    attempt(1);
  }

  function finish() {
    mouse.down = false;swarmGpuTimer.enabled=false;perfSpikes.externalClock=false;
    if (state === 'play') togglePause?.();
    const meta = { version: GAME.version, ui: GAME.uiVersion, userAgent: navigator.userAgent, viewport: innerWidth + 'x' + innerHeight, dpr: devicePixelRatio, date: new Date().toISOString() };
    window.NMB_BENCH = { meta, results, attempts };
    console.table(results);
    const rows = attempts.map(r => `${r.id.padEnd(13)} off=${r.off || 'none'} attempt ${r.attempt} ${r.status} ${String(r.avgFps).padStart(6)} fps  p95 ${String(r.p95Ms).padStart(6)} ms  p99 ${String(r.p99Ms).padStart(6)} ms  worst ${r.worstMs} ms (callback ${r.worstCallbackMs.toFixed(2)} ms)  refresh ~${r.refreshHz.toFixed(1)} Hz  1/2/3+ intervals ${r.refreshIntervalPct.one.toFixed(1)}/${r.refreshIntervalPct.two.toFixed(1)}/${r.refreshIntervalPct.threePlus.toFixed(1)}%  sim ${r.simMs} / draw ${r.drawMs} ms  ${r.probes} probes  ${r.renderer} ${r.quality}%  GPU ${r.gpuMs==null?'n/a':r.gpuMs.toFixed(2)+' ms'}  HUD ${r.hudMs==null?'n/a':r.hudMs.toFixed(2)+' ms'}  zoom ${r.zoom}${r.bakesInWindow ? `  ${r.bakesInWindow} TERRAIN BAKES IN WINDOW` : ''}  spikes ${r.spikes.total} (sim ${r.spikes.counts.sim}, draw ${r.spikes.counts.draw}, none ${r.spikes.counts.none})`);
    const text = `NMB BENCH  v${meta.version}  ${meta.viewport} @${meta.dpr}x\n${rows.join('\n')}\n\nCompare only against runs on this device and browser.`;
    show(text); addCopyButton(text);
  }

  // Start only after probes and terrain warm-up finish; otherwise chunk bakes land inside the measurement (v52/Block 0 finding).
  addEventListener('load', () => { const go = () => setTimeout(next, 500); if (window.NMBLoad && NMBLoad.after) NMBLoad.after(['probes', 'terrain', 'terrain-detail']).then(go); else go(); });
})();
