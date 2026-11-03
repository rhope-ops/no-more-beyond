/* Repeatable performance benchmark. Inert unless the URL hash starts with #bench.
   #bench            run every scenario
   #bench=bmr-4000   run one scenario (ids below)
   Shift+B / Shift+1..4  same, from the keyboard (for hosts where the address can't be edited)
   Results: on-screen panel, console table, and window.NMB_BENCH (JSON).
   Seeded randomness keeps runs comparable. Absolute FPS depends on the device;
   compare runs on the same machine and browser only. */
(function () {
  const hash = typeof location !== 'undefined' ? location.hash : '';
  // Keyboard entry (works where the page address can't be edited, e.g. inside claude.ai):
  // Shift+B runs every scenario; Shift+1..4 runs one. The page reloads into the benchmark.
  const BENCH_KEYS = { B: '#bench', '!': '#bench=swarm-1500', '@': '#bench=swarm-4000', '#': '#bench=bmr-4000', '$': '#bench=arsenal-4000', '%': '#bench=mixed-4000' };
  addEventListener('keydown', e => {
    const target = e.shiftKey && (BENCH_KEYS[e.key] || BENCH_KEYS[{ Digit1: '!', Digit2: '@', Digit3: '#', Digit4: '$', Digit5: '%' }[e.code]]);
    if (!target) return;
    e.preventDefault(); location.hash = target; location.reload();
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
  const WARMUP = 3, MEASURE = 15; // seconds
  const pick = hash.split('=')[1];
  const wanted = pick ? decodeURIComponent(pick).trim() : '';
  const queue = wanted ? SCENARIOS.filter(s => s.id === wanted) : SCENARIOS.slice();
  if (!queue.length) queue.push(...SCENARIOS); // unknown id: run them all rather than nothing
  const results = [];
  let panel;

  function show(text) {
    if (!panel) {
      panel = document.createElement('pre');
      panel.id = 'bench-panel';
      panel.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;margin:0;padding:10px 12px;background:#06131acc;color:#bfe9df;font:12px/1.45 monospace;border:1px solid #3c6b66;max-width:92vw;white-space:pre-wrap;pointer-events:none';
      document.body.append(panel);
    }
    panel.textContent = text;
  }

  function percentile(sorted, q) { return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]; }

  function setup(s) {
    sound = false;
    swarmGpuTimer.enabled=true;resetSwarmGpuSamples();
    if (typeof developerPaused !== 'undefined' && developerPaused) toggleDeveloperPause();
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
    const t = performance.now() / 1000;    // sweep aim in a slow circle so shots hit varied targets
    mouse.x = W / 2 + Math.cos(t * 0.8) * 220; mouse.y = H / 2 + Math.sin(t * 0.8) * 160;
    mouse.down = s.fire && s.excluded!=='BLK';
  }

  function run(s, done) {
    setup(s);
    const frames = [], sim = [], draw = [], pop = [];
    let measuring=false;
    let last = performance.now(), begun = last;
    function tick(now) {
      const elapsedS = (now - begun) / 1000, dt = now - last; last = now;
      hold(s);
      if (elapsedS > WARMUP && !measuring) { resetFrameSpikes();resetSwarmGpuSamples(); measuring=true; }
      if (elapsedS > WARMUP) { frames.push(dt); sim.push(perf.simMs); draw.push(perf.drawMs); pop.push(enemies.length); }
      show(`NMB BENCH  ${s.label}\n${elapsedS < WARMUP ? 'warming up' : 'measuring'} ${Math.min(elapsedS, WARMUP + MEASURE).toFixed(1)} / ${WARMUP + MEASURE}s`);
      if (elapsedS < WARMUP + MEASURE) return requestAnimationFrame(tick);
      const sorted = frames.slice().sort((a, b) => a - b), total = frames.reduce((a, b) => a + b, 0), avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
      done({
        id: s.id, scenario: s.label,
        avgFps: +(1000 * frames.length / total).toFixed(1),
        p50Ms: +percentile(sorted, .5).toFixed(2), p95Ms: +percentile(sorted, .95).toFixed(2), p99Ms: +percentile(sorted, .99).toFixed(2), worstMs: +sorted.at(-1).toFixed(2),
        slowFramePct: +(100 * frames.filter(f => f > 25).length / frames.length).toFixed(1),
        simMs: +avg(sim).toFixed(2), drawMs: +avg(draw).toFixed(2),
        spikes: frameSpikeSnapshot(),
        gpuMs: swarmGpuSnapshot().ms, gpuTimer: swarmGpuSnapshot(),
        hudMs: typeof NMBHUD!=='undefined'&&NMBHUD.model?NMBHUD.model().ms:null,
        weapons: RING_WEAPONS.filter(k=>hasWeapon(k)), excluded: s.excluded||null,
        probes: Math.round(avg(pop)), projectiles: bullets.length + hostile.length,
        renderer: typeof gpuSwarm !== 'undefined' && gpuSwarm && !gpuSwarm.isContextLost() ? 'WebGL2' : 'Canvas',
        quality: Math.round(qualityScale * 100),
      });
    }
    requestAnimationFrame(tick);
  }

  function next() {
    const s = queue.shift();
    if (!s) return finish();
    run(s, r => { results.push(r); next(); });
  }

  function finish() {
    mouse.down = false;swarmGpuTimer.enabled=false;
    if (state === 'play') togglePause?.();
    const meta = { version: GAME.version, ui: GAME.uiVersion, userAgent: navigator.userAgent, viewport: innerWidth + 'x' + innerHeight, dpr: devicePixelRatio, date: new Date().toISOString() };
    window.NMB_BENCH = { meta, results };
    console.table(results);
    const rows = results.map(r => `${r.id.padEnd(13)} ${String(r.avgFps).padStart(6)} fps  p95 ${String(r.p95Ms).padStart(6)} ms  p99 ${String(r.p99Ms).padStart(6)} ms  sim ${r.simMs} / draw ${r.drawMs} ms  ${r.probes} probes  ${r.renderer} ${r.quality}%  GPU ${r.gpuMs==null?'n/a':r.gpuMs.toFixed(2)+' ms'}  HUD ${r.hudMs==null?'n/a':r.hudMs.toFixed(2)+' ms'}  spikes ${r.spikes.total} (sim ${r.spikes.counts.sim}, draw ${r.spikes.counts.draw}, none ${r.spikes.counts.none})`);
    show(`NMB BENCH  v${meta.version}  ${meta.viewport} @${meta.dpr}x\n${rows.join('\n')}\n\nCompare only against runs on this device and browser.`);
  }

  // Start only after probes and terrain warm-up finish; otherwise chunk bakes land inside the measurement (v52/Block 0 finding).
  addEventListener('load', () => { const go = () => setTimeout(next, 500); if (window.NMBLoad && NMBLoad.after) NMBLoad.after(['probes', 'terrain', 'terrain-detail']).then(go); else go(); });
})();
